// SCRATCH, never for master. The Super Petrel's 5.7 g load test (GATE TREECRASH section 2): which members, and what the garage's check says.
// node tools/_scratch_petrel_load.js      (from flyDiy/)
'use strict';
process.env.FLYDIY_CERT = '1';
const L = require('./_treecrash_lib.js'), C = L.core();
L.BUILDS.petrel42 = { label: 'the player\'s Super Petrel (V4.2, list 41)', build: 'builds/candidates/superpetrel_V4_2.json' };
const f = (x, n) => (x == null || !isFinite(x) ? String(x) : (+x).toFixed(n == null ? 2 : n));
for (const k of ['petrel', 'petrel42']) {
  const d = L.defOf(k, {}), spec = d.spec;
  console.log('\n== ' + k + ' ' + L.BUILDS[k].label + ' [' + L.BUILDS[k].build + '] wing ' + JSON.stringify(spec.wing && { material: spec.wing.material, construction: spec.wing.construction, span: spec.wing.span }));
  const cfg = { material: spec.fuselage && spec.fuselage.material, wingMaterial: C.genSurfKey ? C.genSurfKey(spec, 'wing', 0) : undefined };
  // the members' own physics limits (no certificate), to say whether the certificate or the material sets the number
  const phys = C.makeSim(L.defOf(k, { cert: false }), null); phys.reset(0);
  for (const mode of ['cert', 'physics']) {
    const pr = L.loadTest(k, { probe: true, cert: mode === 'cert' ? undefined : false }), P = L.lastRun.sim.damagePeak(), pt = Array.from(P.t), pc = Array.from(P.c);
    const def = L.defOf(k, { cert: mode === 'cert' ? undefined : false }), sim = C.makeSim(def, null); sim.reset(0);
    const lim = sim.beams.map(b => [b.fy0, b.fc0]);
    const rig = C.makeLoadTest(sim, def, Object.assign({ surface: 'wing', limit: C.GEN_LOAD_LIMIT, ult: C.GEN_LOAD_ULT }, cfg));
    let seen = 0, log = [];
    for (let i = 0; i < 2400 && !rig.state.done; i++) { rig.step(1 / 60); const D = sim.damage();
      if (D.breaks > seen) { log.push('t ' + f(sim.t) + ' s, ' + rig.state.phase + ' g ' + f(rig.state.n != null ? rig.state.n : rig.state.nz) + ': breaks ' + D.breaks); seen = D.breaks; } }
    const D = sim.damage(), broken = [], set = [];
    sim.beams.forEach((b, i) => { if (b.broken) broken.push(i); else if (b.yielded) set.push(i); });
    console.log('-- ' + mode + ': ' + rig.state.verdict + ', damage().breaks ' + D.breaks + ', members ' + D.members + '; broken ' + broken.length + ', set and not broken ' + set.length
      + '; worst under the probe at limit ' + f(pr.limit && pr.limit.peak.max) + ', at ultimate ' + f(pr.ult.peak.max));
    console.log('   breaks: ' + (log.join(' | ') || 'none') + '; first ' + JSON.stringify(D.firstBreak));
    const order = pt.map((t, i) => [Math.max(t, pc[i]), i]).sort((a, b) => b[0] - a[0]).slice(0, 14).map(x => x[1]);
    for (const i of [...new Set([...broken, ...set, ...order])]) { const b = def.beams[i], s = sim.beams[i], A = def.nodes[b.a], B = def.nodes[b.b], q = phys.beams[i];
      console.log('   #' + i + (broken.includes(i) ? ' BROKEN' : set.includes(i) ? ' set' : '') + ' ' + (s.cls || '') + ' ' + (s.seam || '-') + ' ' + b.mat + ' A ' + f(b.A * 1e6, 0) + ' mm2 L ' + f(Math.hypot(A.p[0] - B.p[0], A.p[1] - B.p[1], A.p[2] - B.p[2]))
        + ' ' + (A.tag || '?') + '(' + A.p.map(v => f(v)).join(',') + ')-' + (B.tag || '?') + '(' + B.p.map(v => f(v)).join(',') + ')'
        + ' | peak/limit t ' + f(pt[i]) + ' c ' + f(pc[i]) + ' | limit t ' + f(lim[i][0], 0) + ' c ' + f(lim[i][1], 0) + ' N, material alone t ' + f(q.fy0, 0) + ' c ' + f(q.fc0, 0) + ' N, ecu ' + s.ecu); }
  }
  // the garage's bench check: app.js api.loadStatic
  const r = C.genLoadStatic(C.buildGen(JSON.parse(JSON.stringify(spec))), cfg);
  console.log('-- garage bench check (genLoadStatic, damage default ' + C.GEN_DAMAGE_DEFAULT + '): ' + r.verdict + ' | ' + (r.why || '') + ' | limit yield ' + f(r.limitYield, 0) + ' % ult ' + f(r.ultYield, 0) + ' % tip ' + f(r.ultPct) + ' % ' + JSON.stringify(r.breakFirst || null));
  const dd = C.buildGen(JSON.parse(JSON.stringify(spec))); dd.params = Object.assign({}, dd.params, { damage: true });
  const r2 = C.genLoadStatic(dd, cfg);
  console.log('-- the same with damage ON: ' + r2.verdict + ' | ' + (r2.why || '') + ' ' + JSON.stringify(r2.breakFirst || null));
}
console.log('JOB END petrelload');
