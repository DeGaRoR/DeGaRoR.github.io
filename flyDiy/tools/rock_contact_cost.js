// WS-279 (rock hitbox): the solver's step time with many rock cylinder sets - node, no browser, no page.
// node tools/rock_contact_cost.js [rocksPerCell=288]   (a 640 m square of 32 m cell sets, 3 cylinders a rock; none / far = a
// 40 m lane clear round the track / wings = rocks from 1.6 m off the centreline, 0.30-0.75 m tall: under the wings / beside = rocks from
// 0.8 m past the wingtip, beside2 = from 2.5 m past it: the aeroplane taxiing by rocks without touching them, A0 13 Dec: the case the player
// lives in - its box takes them as candidates every frame)
'use strict';
const path = require('path'); const ROOT = path.join(__dirname, '..');
const C = require(path.join(ROOT, 'tools', 'flight_core.js'));
const W0 = C.makeWorld(0, {}); const STRIP = W0.aerodromes.find(a => a.id === 'HOME') || W0.aerodromes[0];
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const PER = +(process.argv[2] || 288), CYL = 3;   // rocks per 32 m cell (shingle ceiling), cylinders per rock
// the build's half span: the largest |lateral| of its nodes (body frame: the third coordinate), 5.5 m when the def has none
function halfSpan(def) { let m = 0; for (const nd of def.nodes || []) { const q = nd && (nd.p || nd.pos || nd); if (q && q.length >= 3 && isFinite(q[2])) m = Math.max(m, Math.abs(q[2])); } return m > 1 ? m : 5.5; }
// the build's own path with no rocks (13 Dec: the gen build, untrimmed at a third of throttle, drifts 9.2 m sideways over its 73 m: a lane
// round the straight centreline put the 'beside' rocks under its wing and stopped it) - the rocks are kept clear of THIS path
const PATHS = new Map();
function pathOf(name, plane) {
  if (PATHS.has(name)) return PATHS.get(name);
  const W = Object.assign({}, W0, { terrainH: () => 0, obstacles: C.OBSTACLES.make(), trees: [], treesNear: (x, z, q) => { q.length = 0; return q; }, treeHits: C.TREE_HITS.make() });
  const sim = C.makeSim(plane(), W); sim.reset(0); C.placeAtAerodrome(sim, Object.assign({}, STRIP, { elev: 0, spawnElev: 0 }));
  for (let f = 0; f < 120; f++) sim.step(1 / 60);
  sim.ctl.thr = 0.45; const P = [];
  for (let f = 0; f <= 900; f++) { if (f % 6 === 0) { const c = sim.cgPos(); P.push(c[0], c[2]); } sim.step(1 / 60); }
  PATHS.set(name, P); return P;
}
function offPath(P, x, z) { let m = Infinity; for (let i = 0; i < P.length; i += 2) { const dx = x - P[i], dz = z - P[i + 1]; const d = dx * dx + dz * dz; if (d < m) m = d; } return Math.sqrt(m); }
function run(mode, plane, name) {
  const TH = C.TREE_HITS.make();
  const W = Object.assign({}, W0, { terrainH: () => 0, obstacles: C.OBSTACLES.make(), trees: [], treesNear: (x, z, q) => { q.length = 0; return q; }, treeHits: TH });
  const def = plane(), sim = C.makeSim(def, W);
  sim.reset(0); C.placeAtAerodrome(sim, Object.assign({}, STRIP, { elev: 0, spawnElev: 0 }));
  for (let f = 0; f < 120; f++) sim.step(1 / 60);
  const fx = Math.cos(STRIP.hdg), fz = Math.sin(STRIP.hdg), c0 = sim.cgPos().slice();
  let nRock = 0, nSet = 0;
  if (mode !== 'none') {
    const lane = mode === 'far' ? 20 : mode === 'beside' ? halfSpan(def) + 0.8 : mode === 'beside2' ? halfSpan(def) + 2.5 : 1.6;   // half width kept clear of rocks round the track
    const P = pathOf(name, plane);
    for (let a = -10; a < 10; a++) for (let b = -10; b < 10; b++) {
      const A = [];
      for (let i = 0; i < PER; i++) {
        const u = (a + rnd()) * 32, w = (b + rnd()) * 32;          // u along the track, w across
        const x = c0[0] + fx * u - fz * w, z = c0[2] + fz * u + fx * w, r = 0.2 + rnd() * 0.3;
        if (Math.abs(w) < lane + 12 && offPath(P, x, z) - 2 * r < lane) continue;   // its whole footprint (3 cylinders: 2r from the centre) clear of the path's lane
        const top = 0.3 + rnd() * 0.45, yaw = rnd() * 6.28;
        for (let k = 0; k < CYL; k++) { const q = (k - 1) * r; A.push(x + Math.cos(yaw) * q, z + Math.sin(yaw) * q, 0, r, top); }
        nRock++;
      }
      TH.set('rock:' + a + ',' + b, A); nSet++;
    }
  }
  sim.ctl.thr = 0.45;
  const N = 900, t0 = process.hrtime.bigint();
  for (let f = 0; f < N; f++) sim.step(1 / 60);
  const ms = Number(process.hrtime.bigint() - t0) / 1e6 / N;
  const c = sim.cgPos(), along = (c[0] - c0[0]) * fx + (c[2] - c0[2]) * fz, v = sim.cgVel();
  // a set swapped (one cell in, one out) with all the others live
  const t1 = process.hrtime.bigint(); for (let i = 0; i < 50; i++) { const k = 'rock:0,0', S = TH.get(k); if (S) { TH.drop(k); TH.set(k, S); } }
  const swap = Number(process.hrtime.bigint() - t1) / 1e6 / 50;
  return { mode, lane: mode === 'none' ? 0 : +(mode === 'far' ? 20 : mode === 'beside' ? halfSpan(def) + 0.8 : mode === 'beside2' ? halfSpan(def) + 2.5 : 1.6).toFixed(2), rocks: nRock, sets: nSet, cyl: TH.count, msPerStep: +ms.toFixed(4), along: +along.toFixed(1), v: +Math.hypot(v[0], v[2]).toFixed(1), hits: sim.trunkHits(), bad: !!sim.stats().bad, swapMs: +swap.toFixed(3) };
}
for (const [name, plane] of [['gen', C.buildGen]]) for (let rep = 0; rep < 2; rep++) for (const m of ['none', 'far', 'beside', 'beside2', 'wings']) console.log(name, JSON.stringify(run(m, plane, name)));
