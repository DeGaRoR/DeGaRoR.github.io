'use strict';
// ws610_diag.js <flyDiy dir> <card.json>... : per card - mass, CG, Vs; the strut foot's members; PARKED 10 s on a flat strip with
// the certificate (the first member to yield, if any); the bench to destruction (the first yield and the first break, named);
// one circuit. One 'JSON ' line a card
const path = require('path');
const D = path.resolve(process.argv[2]); process.chdir(D);
const L = require(path.join(D, 'tools', '_treecrash_lib.js')), C = L.core();
const LB = require(path.join(D, 'tools', '_load_build.js')), { attachCert } = require(path.join(D, 'tools', '_cert.js'));
const BW = require(path.join(D, 'src', 'viewer', 'bench_worker.js'));
const r4 = v => v == null || !isFinite(v) ? v : +(+v).toFixed(4);
const beamInfo = (def, sim, bi) => { const b = sim.beams[bi], d = def.beams[bi] || {};
  return { bi, tags: def.nodes[b.a].tag + '-' + def.nodes[b.b].tag, cls: b.cls, vis: d.vis, mat: b.mat, L: r4(b.Lr), fy: r4(b.fyM), fc: r4(b.fc0), noMass: !!(d.noMass || (d.opt && d.opt.noMass)) }; };
function mk(spec, cert) { const def = C.buildGen(C.genMigrateSpec(JSON.parse(JSON.stringify(spec)))); if (cert) attachCert(C, def); return def; }
for (const f of process.argv.slice(3)) {
  const spec = LB.loadBuild(path.resolve(f)).spec, out = { card: path.basename(f), bracing: spec.bracing };
  try {
    const def = mk(spec, true), sh = C.genShakedown(def, { corners: false, slim: true });
    Object.assign(out, { mass: r4(sh.mass), cgX: r4(sh.cgX), Vs: r4(sh.Vs) });
    const sim0 = C.makeSim(def, null); sim0.reset(0);
    const feet = def.nodes.map((n, i) => [n, i]).filter(([n]) => /^SFT/.test(n.tag || '')).map(([n, i]) => i);
    out.feet = feet.map(i => ({ tag: def.nodes[i].tag, m: r4(def.nodes[i].m), p: def.nodes[i].p.map(r4),
      members: sim0.beams.map((b, bi) => (b.a === i || b.b === i) ? beamInfo(def, sim0, bi) : null).filter(Boolean) }));
  } catch (e) { out.err = 'build ' + e.message; }
  try {   // PARKED: on a flat strip, 10 s
    const def = mk(spec, true), { W, strip } = L.flatWorld(0), sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
    C.placeAtAerodrome(sim, Object.assign({}, strip, { elev: 0, spawnElev: 0 }));
    for (let s = 0; s < 600; s++) sim.step(1 / 60);
    const Dm = sim.damage(); out.park = { yields: Dm.yields, members: Dm.members, setMax: r4(Dm.setMax), breaks: Dm.breaks,
      firstYield: Dm.firstYield ? Object.assign(beamInfo(def, sim, Dm.firstYield.beam), { t: r4(Dm.firstYield.t) }) : null };
  } catch (e) { out.park = 'ERR ' + e.message; }
  try {   // THE BENCH to destruction (GATE DMGCERT's rig)
    const def = mk(spec, true), sim = C.makeSim(def, null); sim.reset(0);
    const cfg = BW.benchLoadCfg({ genSurfKey: C.genSurfKey }, def.spec, { destroy: true });
    cfg.ult = 3 * C.GEN_LOAD_ULT; cfg.rampS = 4 * cfg.ult / C.GEN_LOAD_ULT; cfg.surface = 'wing';
    const rig = C.makeLoadTest(sim, def, cfg);
    for (let f = 0; f < 60 * 120 && !rig.state.done; f++) rig.step(1 / 60);
    const Dm = sim.damage(), st = rig.state;
    out.bench = { verdict: st.verdict, yieldAt: r4(st.yieldAt), breakAt: r4(st.breakAt), brokeAt: r4(st.brokeAt), brokeKey: st.brokeKey || null, yields: Dm.yields, members: Dm.members,
      firstYield: Dm.firstYield ? Object.assign(beamInfo(def, sim, Dm.firstYield.beam), { t: r4(Dm.firstYield.t) }) : null,
      firstBreak: Dm.firstBreak ? Object.assign(beamInfo(def, sim, Dm.firstBreak.beam), { how: Dm.firstBreak.how }) : null,
      yielded: sim.beams.map((b, bi) => b.yielded ? beamInfo(def, sim, bi).tags + ' ' + b.cls : null).filter(Boolean).slice(0, 25) };
  } catch (e) { out.bench = 'ERR ' + e.message; }
  try {   // ONE CIRCUIT: _treecrash_lib.circuit's loop on this spec (the game's stance, HOME, 43's pilot), the certificate attached
    const def = mk(spec, true), world = C.makeWorld(), sim = C.makeSim(def, world); sim.reset(0);
    if (!sim.hydro && sim.stance) sim.stance();
    for (let i = 0; i < 600; i++) sim.step(1 / 60);
    const ap = C.makePilot(sim, def, world), phases = []; let last = null, nzMax = 0, s2 = 0;
    for (; s2 < 340 * 60; s2++) { ap.update(1 / 60); sim.step(1 / 60);
      if (ap.phase !== last) { phases.push(ap.phase + '@' + Math.round(s2 / 60)); last = ap.phase; }
      if (sim.t > 15) nzMax = Math.max(nzMax, sim.out.nz);
      if (ap.phase === 'STOPPED' && ap.t > 3) break; }
    const Dm = sim.damage();
    out.circuit = { phases, outcome: ap.report && ap.report.outcome, t: r4(s2 / 60), nzMax: r4(nzMax), breaks: Dm.breaks, yields: Dm.yields, crashed: !!Dm.crashed,
      firstBreak: Dm.firstBreak ? beamInfo(def, sim, Dm.firstBreak.beam).tags : null };
  } catch (e) { out.circuit = 'ERR ' + e.message; }
  console.log('JSON ' + JSON.stringify(out));
}
