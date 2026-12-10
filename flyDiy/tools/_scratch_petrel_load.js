// SCRATCH, never for master. The Super Petrel's 5.7 g load test (GATE TREECRASH section 2): which members, and what the garage's check says.
// node tools/_scratch_petrel_load.js      (from flyDiy/)
'use strict';
process.env.FLYDIY_CERT = '1';
const L = require('./_treecrash_lib.js'), C = L.core();
L.BUILDS.petrel42 = { label: 'the player\'s Super Petrel (V4.2, list 41)', build: 'builds/candidates/superpetrel_V4_2.json' };
const f = (x, n) => (x == null || !isFinite(x) ? String(x) : (+x).toFixed(n == null ? 2 : n));
const SEVEN = { ls4: ['LS4-alike', 'builds/candidates/ls4_2026-11.json'], etrainer: ['Electric trainer (list 61)', 'builds/candidates/electric_trainer.json'],
  mosquito: ['Mosquito', 'builds/candidates/mosquito.json'], touring: ['Garage Touring Prototype (list 108)', 'builds/player/garage_touring_prototype_2026-12-04.json'],
  petrel42: [L.BUILDS.petrel42.label, L.BUILDS.petrel42.build], stearman: ['Stearman', 'builds/candidates/stearman_2026-10.json'], tiger: ['Tiger Moth', 'builds/candidates/tigermoth_2026-10.json'] };
for (const k in SEVEN) L.BUILDS[k] = { label: SEVEN[k][0], build: SEVEN[k][1] };
// --nominal: every laminate member at its nominal strength, no seeded scatter (spruce's own scatter and the glue lines' spread stay)
if (process.argv.includes('--nominal')) { for (const m of ['carbon', 'glass']) C.GEN_CRASH[m].scat = 1e-12; console.log('NOMINAL: carbon and glass without their seeded scatter'); }
const only = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7);
for (const k of only ? only.split(',') : process.argv.includes('--seven') ? Object.keys(SEVEN) : ['petrel', 'petrel42']) {
  try {
  const d = L.defOf(k, {}), spec = d.spec;
  console.log('\n== ' + k + ' ' + L.BUILDS[k].label + ' [' + L.BUILDS[k].build + '] fuselage ' + ((spec.fuselage || {}).material) + ', wings set to ' + JSON.stringify((spec.wings || []).map(w => w.material == null ? null : w.material)) + ' = built as ' + (spec.wings || []).map((w, i) => C.genSurfKey(spec, 'wing', i)).join(' / '));
  // the pieces across the centreline: what each is made of, and the section it was billed to
  d.beams.forEach((b, i) => { const A = d.nodes[b.a], B = d.nodes[b.b]; if (b.cls === 'wing' && A.tag === B.tag && Math.abs(A.p[2] + B.p[2]) < 1e-6 && Math.abs(A.p[2]) > 1e-6 && /^W/.test(A.tag || '') && Math.abs(A.p[2]) < 1.2)
    console.log('   centre piece #' + i + ' ' + A.tag + '-' + B.tag + ' ' + f(2 * Math.abs(A.p[2])) + ' m: ' + b.mat + ', billed to ' + b.sec + ', A ' + f(b.A * 1e6, 0) + ' mm2'); });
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
      console.log('   #' + i + (broken.includes(i) ? ' BROKEN' : set.includes(i) ? ' set' : '') + ' ' + (s.cls || '') + ' ' + (s.seam || '-') + ' ' + b.mat + ' (' + b.sec + ') A ' + f(b.A * 1e6, 0) + ' mm2 L ' + f(Math.hypot(A.p[0] - B.p[0], A.p[1] - B.p[1], A.p[2] - B.p[2]))
        + ' ' + (A.tag || '?') + '(' + A.p.map(v => f(v)).join(',') + ')-' + (B.tag || '?') + '(' + B.p.map(v => f(v)).join(',') + ')'
        + ' | peak/limit t ' + f(pt[i]) + ' c ' + f(pc[i]) + ' | limit t ' + f(lim[i][0], 0) + ' c ' + f(lim[i][1], 0) + ' N, material alone t ' + f(q.fy0, 0) + ' c ' + f(q.fc0, 0) + ' N, before the seeded scatter c ' + f((C.GEN_CRASH[b.mat] || {}).cy * b.A, 0) + ' N, ecu ' + s.ecu); }
  }
  // the garage's bench check: app.js api.loadStatic
  const r = C.genLoadStatic(C.buildGen(JSON.parse(JSON.stringify(spec))), cfg);
  console.log('-- garage bench check (genLoadStatic, damage default ' + C.GEN_DAMAGE_DEFAULT + '): ' + r.verdict + ' | ' + (r.why || '') + ' | limit yield ' + f(r.limitYield, 0) + ' % ult ' + f(r.ultYield, 0) + ' % tip ' + f(r.ultPct) + ' % ' + JSON.stringify(r.breakFirst || null));
  const dd = C.buildGen(JSON.parse(JSON.stringify(spec))); dd.params = Object.assign({}, dd.params, { damage: true });
  const r2 = C.genLoadStatic(dd, cfg);
  console.log('-- the same with damage ON: ' + r2.verdict + ' | ' + (r2.why || '') + ' ' + JSON.stringify(r2.breakFirst || null));
  } catch (e) { console.log('!! ' + k + ': ' + (e.stack || e).toString().slice(0, 600)); }
}
console.log('JOB END petrelload');
