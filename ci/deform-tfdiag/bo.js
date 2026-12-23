// bo.js - deform-tfdiag (b): ONE unsized destroy run (the replica of genFicheDestroy's loop as sz2t.js: makeSim with the def's own certificate,
// makeLoadTest destroy, ult 3 U, rampS 12 unless --ramp), from flyDiy/ of the side:
//   node bo.js <build.json> [--rule=k=v] [--ramp=12] [--label=x]
// Records EVERY break up to the end (frame, g = rig state.n, beam, tags, cls, seam, how, broken group if any), the first member break and the break-off
// (state.breakAt / brokeAt / brokeKey), and the forces of the watched members when g first reaches 5.0, 5.5, 5.7 (and 6, 8, 10, 12, 13):
//   every wing member (incl. the root group: wing fittings at S0 / S1, and the WR|WB|WF - S1B* family) and the members tailRootFrame=1 adds (key not in the tailRootFrame=0 def).
// Force = k (L - Lr) with L = L0 (1 + strain / sK) - the elastic estimate from the sim's own strain (sign: + tension); also the strain and fu / fc0.
'use strict';
const fs = require('fs'), path = require('path');
const C = require(path.resolve('tools/flight_core.js')), LB = require(path.resolve('tools/_load_build.js'));
const args = process.argv.slice(2), opt = (k, d) => { const a = args.find(x => x.startsWith('--' + k + '=')); return a ? a.split('=').slice(1).join('=') : d; };
const FILE = args.find(a => !a.startsWith('--')), RAMP = +opt('ramp', 12);
const rules = args.filter(x => x.startsWith('--rule=')).map(a => a.slice(7).split('='));
const spec = LB.loadBuild(path.resolve(FILE)).spec;
const keyOf = b => (b.a < b.b ? b.a + ',' + b.b : b.b + ',' + b.a);
C.genSizeMapSet(null);
const R0 = C.GEN_RULES.tailRootFrame; C.GEN_RULES.tailRootFrame = 0; const d0 = C.buildGen(JSON.parse(JSON.stringify(spec))); C.GEN_RULES.tailRootFrame = R0;
const keys0 = new Set(d0.beams.map(keyOf));
for (const [k, v] of rules) C.GEN_RULES[k] = +v;
const def = C.buildGen(JSON.parse(JSON.stringify(spec)));
const tg = i => def.nodes[i].tag || String(i), tags = i => tg(def.beams[i].a) + '-' + tg(def.beams[i].b);
const world = def.parts && def.parts.floats && typeof C.makeWorld === 'function' ? C.makeWorld() : null;
C.genCertAttach(def, { world }); const cert = def.cert;
const S = def.spec || {}, U = C.GEN_LOAD_ULT, d2 = Object.assign({}, def, { params: Object.assign({}, def.params, { damage: true }), cert });
const sim = C.makeSim(d2, null); sim.reset(0);
const rig = C.makeLoadTest(sim, d2, { material: (S.fuselage && S.fuselage.material) || undefined, wingMaterial: C.genSurfKey(S, 'wing', 0), destroy: true, ult: 3 * U, rampS: RAMP });
const WR = /^(WR|WB|WF)-S1B[LR]$|^S1B[LR]-(WR|WB|WF)$/;
const watch = def.beams.map((b, i) => i).filter(i => WR.test(tags(i)) || def.beams[i].cls === 'wing' || !keys0.has(keyOf(def.beams[i])));   // every wing member (the root group wing0R:root is wing fittings at S0 / S1), the S1B family, the frame's new members
const isNew = i => !keys0.has(keyOf(def.beams[i]));
const force = i => { const b = sim.beams[i]; if (b.broken) return null; const L = b.L0 * (1 + b.strain / (b.sK || 1)), Lr = b.Lr || b.L0; return +((b.kF != null ? b.k : b.k) * (L - Lr) / 1e3).toFixed(3); };
const G = [5.0, 5.5, 5.7, 6, 8, 10, 12, 13], snaps = {}; let gi = 0;
const order = [], seen = new Uint8Array(sim.beams.length); let frames = 0;
const DM = sim.damage(), how = DM && DM.how ? DM.how : null;
if (rig.state.ok) while (!rig.state.done && frames < 60 * 160) {
  rig.step(1 / 60); frames++; const n = rig.state.n;
  while (gi < G.length && n >= G[gi]) { snaps[G[gi]] = { frame: frames, n: +n.toFixed(4), m: watch.map(i => ({ beam: i, tags: tags(i), isNew: isNew(i), F: force(i), strain: +sim.beams[i].strain.toExponential(3), fu: +(sim.beams[i].fu / 1e3).toFixed(2), fc0: sim.beams[i].fc0 == null ? null : +(sim.beams[i].fc0 / 1e3).toFixed(2), broken: !!sim.beams[i].broken })) }; gi++; }
  sim.beams.forEach((b, i) => { if (b.broken && !seen[i]) { seen[i] = 1; const db = def.beams[i]; order.push({ frame: frames, g: +n.toFixed(4), t: +(frames / 60).toFixed(3), beam: i, tags: tags(i), cls: db.cls, seam: db.seam || null, how: how ? how[i] : null, isNew: isNew(i) }); } });
}
const st = rig.state;
console.log(JSON.stringify({ file: FILE, label: opt('label', ''), rules: Object.fromEntries(rules), ramp: RAMP, tailRootFrame: C.GEN_RULES.tailRootFrame, ult: cert.ult, nBeams: def.beams.length,
  unconv: cert.unconv || null, verdict: st.verdict, breakAt: st.breakAt, brokeAt: st.brokeAt, brokeKey: st.brokeKey, brokeSeam: st.brokeSeam, breakFirst: st.breakFirst, frames,
  groups: (sim.damage().groups || []).map(g => ({ key: g.key, seam: g.seam, n: g.members ? g.members.length : undefined })), howCodes: '1 tension, 2 kink, 3 fold, 4 ragged, 5 group, 6 cluster cut, 7 core, 8 gate', order, snaps, watched: watch.map(i => ({ beam: i, tags: tags(i), isNew: isNew(i), cls: def.beams[i].cls, seam: def.beams[i].seam || null })) }));
