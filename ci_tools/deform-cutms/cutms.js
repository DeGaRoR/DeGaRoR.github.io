// [CLOUD] DEFORM deform-cutms cutms.js (never a gate): WHERE THE CUT PASS'S 0.7-1.3 MS A STEP GOES (A0 28 Dec). Run from flyDiy/ with
// FLYDIY_CORE=<the diag core>; globalThis.__CT on: per substep cutX (the members across every live cut, at the substep's start),
// clCuts (each cut's moment and torque), and the substep itself split three ways - a MEASURED in-between substep (clMs, not the
// frame's last: the projection's report twin runs), the frame's LAST substep (measured on every frame), a QUIET substep (no measure).
// Cases on the flat strip as dmg_ms.js: dc3 / truex land (7 m/s down, 18 forward, then 25 s at 0.2), dc3 / truex crash (6 down), the
// 25 s after the first 5 s timed. Relative split only (a cloud worker): the 1060 gives the absolute ms.
'use strict';
const path = require('path');
const ROOT = process.cwd(), T = path.join(ROOT, 'tools');
const L = require(path.join(T, '_treecrash_lib.js')), C = L.core(), { loadBuild } = require(path.join(T, '_load_build.js'));
const CARDS = { dc3: 'builds/candidates/dc3_2026-10.json', truex: 'builds/cessna172r_2026-11-08.json' };
for (const run of ['dc3:land', 'truex:land', 'dc3:crash', 'truex:crash']) {
  const [key, cn] = run.split(':');
  try {
    const def = C.buildGen(C.genMigrateSpec(loadBuild(path.join(ROOT, CARDS[key])).spec));
    if (!(C.genCertAttach(def) && def.cert)) throw new Error('no certificate');
    def.params = Object.assign({}, def.params, { damage: true });
    const W0 = C.makeWorld(0, {}), TH = C.TREE_HITS.make();
    const W = Object.assign({}, W0, { terrainH: () => 0, obstacles: C.OBSTACLES.make(), trees: [], treesNear: (x, z, q) => { q.length = 0; return q; }, treeHits: TH });
    const strip = W0.aerodromes.find(s => s.id === 'HOME') || W0.aerodromes[0];
    const sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
    C.placeAtAerodrome(sim, Object.assign({}, strip, { elev: 0, spawn: 0 }), null, () => 0, def.refs);
    globalThis.__CT = null;
    for (let f = 0; f < 240; f++) sim.step(1 / 60);
    const fx = Math.cos(strip.hdg || 0), fz = Math.sin(strip.hdg || 0), Ld = cn === 'land';
    for (let i = 0; i < sim.n; i++) { sim.p[i*3+1] += Ld ? 0.02 : 1.0; sim.v[i*3] = (Ld ? 18 : 25) * fx; sim.v[i*3+1] = Ld ? -7 : -6; sim.v[i*3+2] = (Ld ? 18 : 25) * fz; }
    Object.assign(sim.ctl, { thr: 0, brake: 0 });
    for (let f = 0; f < 300; f++) sim.step(1 / 60);
    if (Ld) { Object.assign(sim.ctl, { thr: 0.2, de: 0, da: 0, dr: 0, brake: 0 }); if (sim.setEngine && sim.eng) for (let i = 0; i < sim.eng.length; i++) sim.setEngine(i, { key: 'both', running: true }); }
    const CT = globalThis.__CT = { cutX: 0, clCuts: 0, subM: 0, nM: 0, subL: 0, nL: 0, subQ: 0, nQ: 0, subs: 0 };
    const tA = performance.now(); for (let f = 0; f < 1500; f++) sim.step(1 / 60); const wall = performance.now() - tA;
    globalThis.__CT = null;
    const D = sim.damage(), pf = x => +(x / 1500).toFixed(4);   // ms per FRAME (step)
    console.log(JSON.stringify({ run, y: D.yields, b: D.breaks, cuts: (sim.damage().cl || []).length, stepMs: pf(wall), cutX: pf(CT.cutX), clCuts: pf(CT.clCuts),
      subMeasured: CT.nM ? +(CT.subM / CT.nM).toFixed(4) : null, subLast: CT.nL ? +(CT.subL / CT.nL).toFixed(4) : null, subQuiet: CT.nQ ? +(CT.subQ / CT.nQ).toFixed(4) : null,
      nM: CT.nM, nL: CT.nL, nQ: CT.nQ, subsPerFrame: +(CT.subs / 1500).toFixed(2) }));
  } catch (e) { console.log(JSON.stringify({ run, err: String(e && e.stack || e).slice(0, 300) })); }
}
