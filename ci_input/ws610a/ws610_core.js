'use strict';
// ws610_core.js <flyDiy dir> <card.json>... : per card (the page's exported spec), the flown aeroplane: mass, CG, Vs, the
// strut foot's frame nodes and their mass, the certificate (limit / ult), the bench to destruction (the first break, as GATE
// DMGCERT's rig: bench_worker's own configuration) and one circuit (circuit_harness, the certificate attached)
const path = require('path');
const D = path.resolve(process.argv[2]); process.chdir(D);
const L = require(path.join(D, 'tools', '_treecrash_lib.js')), C = L.core();
const LB = require(path.join(D, 'tools', '_load_build.js')), { attachCert } = require(path.join(D, 'tools', '_cert.js'));
const { runCircuit } = require(path.join(D, 'tools', 'circuit_harness.js'));
const BW = require(path.join(D, 'src', 'viewer', 'bench_worker.js'));
function bench(def) {
  const spec = def.spec, sim = C.makeSim(def, null); sim.reset(0);
  const cfg = BW.benchLoadCfg({ genSurfKey: C.genSurfKey }, spec, { destroy: true });
  cfg.ult = 3 * C.GEN_LOAD_ULT; cfg.rampS = 4 * cfg.ult / C.GEN_LOAD_ULT; cfg.surface = 'wing';
  const rig = C.makeLoadTest(sim, def, cfg);
  for (let f = 0; f < 60 * 120 && !rig.state.done; f++) rig.step(1 / 60);
  const Dm = sim.damage(), st = rig.state, fb = Dm.firstBreak, b = fb ? sim.beams[fb.beam] : null;
  return { verdict: st.verdict, yieldAt: st.yieldAt, breakAt: st.breakAt, brokeAt: st.brokeAt, brokeKey: st.brokeKey || null,
    first: fb && { cls: fb.cls, seam: fb.seam, how: fb.how, mat: b.mat, tags: def.nodes[b.a].tag + '-' + def.nodes[b.b].tag } };
}
for (const f of process.argv.slice(3)) {
  const spec = LB.loadBuild(path.resolve(f)).spec;
  const mk = () => C.buildGen(C.genMigrateSpec(JSON.parse(JSON.stringify(spec))));
  const def = mk(), sh = C.genShakedown(def, { corners: false, slim: true });
  const feet = def.nodes.map((n, i) => ({ i, tag: n.tag, m: +(+n.m).toFixed(3), p: n.p.map(v => +(+v).toFixed(3)) })).filter(n => /^SFT/.test(n.tag || ''));
  const out = { card: path.basename(f), bracing: spec.bracing, mass: sh.mass, cgX: sh.cgX, Vs: sh.Vs, feet };
  try { const cert = attachCert(C, def); out.cert = cert ? { limit: cert.limit, ult: cert.ult, neg: cert.neg, m: cert.m } : null; } catch (e) { out.cert = 'ERR ' + e.message; }
  try { const d2 = mk(); attachCert(C, d2); out.bench = bench(d2); } catch (e) { out.bench = 'ERR ' + e.message; }
  try {
    const r = runCircuit({ id: path.basename(f), build: () => { const d3 = mk(); attachCert(C, d3); return d3; }, lines: ctx => [] });
    const c = r.ctx || {};
    out.circuit = { pass: r.pass, t: c.t != null ? +(+c.t).toFixed(1) : null, last: (c.log || []).slice(-3), td: c.td || null, smaxGr: c.smaxGr, smaxCh: c.smaxCh };
  } catch (e) { out.circuit = 'ERR ' + e.message; }
  console.log('JSON ' + JSON.stringify(out));
}
