'use strict';
// census.js <flyDiy dir> <base|rule> <card.json>... (WS-631, not for merging): per card, the wing bearer's posts (ENG-MNT) and
// every member on an ENG node with its length, section, compression and tension caps; mass, CG, the certificate; PARKED 10 s
// on a flat strip (the first member to yield); the bench to destruction. 'rule' = the proposed rule simulated without code:
// GEN_RULES.mountHeavyKg = mountRefKg, so the fixed layouts scale the bearer above 59 kg as the free layout does. One process
// per variant (the certificate cache must not carry one variant's result into the other). One 'JSON ' line a card
const path = require('path');
const D = path.resolve(process.argv[2]), VAR = process.argv[3]; process.chdir(D);
if (VAR !== 'base' && VAR !== 'rule') throw new Error('variant: base | rule');
const L = require(path.join(D, 'tools', '_treecrash_lib.js')), C = L.core();
const LB = require(path.join(D, 'tools', '_load_build.js')), { attachCert } = require(path.join(D, 'tools', '_cert.js'));
const BW = require(path.join(D, 'src', 'viewer', 'bench_worker.js'));
if (VAR === 'rule') C.GEN_RULES.mountHeavyKg = C.GEN_RULES.mountRefKg || 59;
const r4 = v => v == null || !isFinite(v) ? v : +(+v).toFixed(4);
const tagOf = (def, i) => def.nodes[i].tag || '#' + i;
const beamInfo = (def, sim, bi) => { const b = sim.beams[bi];
  return { bi, tags: tagOf(def, b.a) + '-' + tagOf(def, b.b), cls: b.cls, mat: b.mat, L: r4(b.Lr), A: r4(def.beams[bi] && def.beams[bi].A), fy: r4(b.fyM), fc: r4(b.fc0) }; };
function mk(spec) { const def = C.buildGen(C.genMigrateSpec(JSON.parse(JSON.stringify(spec)))); attachCert(C, def); return def; }
console.log('VARIANT ' + VAR + ' mountHeavyKg ' + C.GEN_RULES.mountHeavyKg + ' mountRefKg ' + C.GEN_RULES.mountRefKg);
for (const f of process.argv.slice(4)) {
  const spec = LB.loadBuild(path.resolve(f)).spec, out = { card: path.basename(f), variant: VAR };
  try {
    const def = mk(spec), sh = C.genShakedown(def, { corners: false, slim: true });
    Object.assign(out, { mass: r4(sh.mass), cgX: r4(sh.cgX), Vs: r4(sh.Vs), engLayout: def.spec.engLayout,
      engMounts: (def.spec.engines || []).map(e => e.mount + (e.pylonAt ? '/' + e.pylonAt : '')).join(',') });
    const c = def.cert || def.certificate || null;
    out.cert = c ? Object.fromEntries(Object.entries(c).filter(([k, v]) => typeof v === 'string' || typeof v === 'boolean' || (typeof v === 'number' && isFinite(v))).map(([k, v]) => [k, typeof v === 'number' ? r4(v) : v])) : null;
    out.certKey = C.genCertKey(def);   // (the store's key: spec + GEN_CERT + PHYSICS_V - GEN_RULES is not in it)
    const sim0 = C.makeSim(def, null); sim0.reset(0);
    const eng = new Set(def.nodes.map((n, i) => /^ENG/.test(n.tag || '') ? i : -1).filter(i => i >= 0));
    out.engNodes = [...eng].map(i => ({ tag: tagOf(def, i), m: r4(def.nodes[i].m) }));
    out.posts = sim0.beams.map((b, bi) => (/^ENG/.test(tagOf(def, b.a)) && /^MNT/.test(tagOf(def, b.b))) || (/^MNT/.test(tagOf(def, b.a)) && /^ENG/.test(tagOf(def, b.b))) ? beamInfo(def, sim0, bi) : null).filter(Boolean);
    out.engMembers = sim0.beams.map((b, bi) => (eng.has(b.a) || eng.has(b.b)) ? beamInfo(def, sim0, bi) : null).filter(Boolean);
  } catch (e) { out.err = 'build ' + e.message; }
  try {   // PARKED: on a flat strip, 10 s
    const def = mk(spec), { W, strip } = L.flatWorld(0), sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
    C.placeAtAerodrome(sim, Object.assign({}, strip, { elev: 0, spawnElev: 0 }));
    for (let s = 0; s < 600; s++) sim.step(1 / 60);
    const Dm = sim.damage(); out.park = { yields: Dm.yields, members: Dm.members, setMax: r4(Dm.setMax), breaks: Dm.breaks,
      firstYield: Dm.firstYield ? Object.assign(beamInfo(def, sim, Dm.firstYield.beam), { t: r4(Dm.firstYield.t) }) : null,
      yielded: sim.beams.map((b, bi) => b.yielded ? beamInfo(def, sim, bi).tags : null).filter(Boolean).slice(0, 25) };
  } catch (e) { out.park = 'ERR ' + e.message; }
  try {   // THE BENCH to destruction (GATE DMGCERT's rig)
    const def = mk(spec), sim = C.makeSim(def, null); sim.reset(0);
    const cfg = BW.benchLoadCfg({ genSurfKey: C.genSurfKey }, def.spec, { destroy: true });
    cfg.ult = 3 * C.GEN_LOAD_ULT; cfg.rampS = 4 * cfg.ult / C.GEN_LOAD_ULT; cfg.surface = 'wing';
    const rig = C.makeLoadTest(sim, def, cfg);
    for (let k = 0; k < 60 * 120 && !rig.state.done; k++) rig.step(1 / 60);
    const Dm = sim.damage(), st = rig.state;
    out.bench = { verdict: st.verdict, yieldAt: r4(st.yieldAt), breakAt: r4(st.breakAt), brokeAt: r4(st.brokeAt), brokeKey: st.brokeKey || null,
      firstYield: Dm.firstYield ? beamInfo(def, sim, Dm.firstYield.beam).tags : null,
      firstBreak: Dm.firstBreak ? Object.assign(beamInfo(def, sim, Dm.firstBreak.beam), { how: Dm.firstBreak.how }) : null };
  } catch (e) { out.bench = 'ERR ' + e.message; }
  console.log('JSON ' + JSON.stringify(out));
}
