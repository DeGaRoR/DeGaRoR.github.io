#!/usr/bin/env node
// GATE RESTCAREFUL (A0 28 Dec, WS-733's guard; WS-681) - A WRECK LYING STILL IS NEVER FLOWN CAREFUL.   node tools/_restcareful_check.js
//   -> "GATE RESTCAREFUL: PASS|FAIL"
// Engines' crash-1 (28 Dec, W6): after a hard crash every step to the end of the run stayed careful - the frame armed and the guard
// failed on every one, 21-24 ms a step for a wreck on its belly against 5-7 in the air. The cause was the guard testing a slack wire as
// a strut (beamYield takes nothing from it); crash-2 / crash-2e proved the cure (rest careful 1237 -> 0 on the DC-3, 1535 -> 0 on the
// C172, the end state the same bits as the base's). This gate keeps it: three hard crashes on a flat strip,
//   C172R  the 60 m/s dive, 25 m/s down         DC-3  the same dive         Twin Otter v2  the same dive (a twin on its wing bearers)
// each 30 s from the hit, damage on with the certificate. The REST is the last 10 s: there,
//   1  the wreck is at rest: its CG moves under 0.3 m/s over the whole window (else the case proves nothing - red, named)
//   2  it broke and yielded (a hard crash, not a landing)
//   3  0 frames armed and 0 guard fallbacks in the window, and no yield nor break in it
//   4  THE MEASURE BITES (the mutant): with params.armOld (a yield arms every frame after it, the rule before WS-681) the same window
//      arms every frame - so 3 sees a careful wreck if one comes back
// Each case prints its frames armed over the impact, the slide and the rest, and the ms a step at rest (one run, a reading).
'use strict';
const path = require('path');
const TL = require(path.join(__dirname, '_treecrash_lib.js')), C = TL.core(), { loadBuild } = require(path.join(__dirname, '_load_build.js'));
let fails = 0; const t0 = Date.now();
const verdict = (ok, line) => { if (!ok) fails++; console.log((ok ? '  ok   ' : '  FAIL ') + line); };
const CASES = [['C172R', 'cessna172r_2026-11-08.json'], ['DC-3', 'candidates/dc3_2026-10.json'], ['Twin Otter v2', 'player/twin_otter_v2_2026-12-24.json']];
const V = 60, SINK = 25, UP = 30, FR = 1800, REST = 600;
function fly(file, extra) {
  const def = C.buildGen(C.genMigrateSpec(loadBuild(path.join(__dirname, '..', 'builds', file)).spec));
  if (!(C.genCertAttach(def) && def.cert)) throw new Error('no certificate: ' + file);
  def.params = Object.assign({}, def.params, { damage: true }, extra);
  const { W, strip } = TL.flatWorld(0), sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
  C.placeAtAerodrome(sim, Object.assign({}, strip, { elev: 0, spawn: 0 }), null, () => 0, def.refs);
  for (let f = 0; f < 240; f++) sim.step(1 / 60);
  const fx = Math.cos(strip.hdg || 0), fz = Math.sin(strip.hdg || 0);
  for (let i = 0; i < sim.n; i++) { sim.p[i*3+1] += UP; sim.v[i*3] = V * fx; sim.v[i*3+1] = -SINK; sim.v[i*3+2] = V * fz; }
  Object.assign(sim.ctl, { thr: 0, brake: 0 });
  const rd = () => { const D = sim.damage(); return { a: D.armedN || 0, g: D.guardN || 0, y: D.yields, b: D.breaks }; };
  let hit = -1; const D0 = rd();
  for (let f = 0; f < 600 && hit < 0; f++) { sim.step(1 / 60); const D = rd(); if (D.y > D0.y || D.b > D0.b || D.a > D0.a) hit = f; }
  if (hit < 0) throw new Error('no hit in 10 s: ' + file);
  const H = rd(); let I = null, vMax = 0, ms = 0;
  for (let f = 0; f < FR; f++) {
    if (f === 60) I = rd();                                       // the impact: the first second
    if (f === FR - REST) I.s = rd();                              // the slide ends where the rest window starts
    const t = f >= FR - REST ? process.hrtime.bigint() : null;
    sim.step(1 / 60);
    if (t !== null) { ms += Number(process.hrtime.bigint() - t) / 1e6; const cv = sim.cgVel ? sim.cgVel() : null; if (cv) vMax = Math.max(vMax, Math.hypot(cv[0], cv[1], cv[2])); }
  }
  const E = rd(), S = I.s;
  return { hit, y: E.y, b: E.b, imp: I.a - H.a, slide: S.a - I.a, rest: E.a - S.a, restG: E.g - S.g, restY: E.y - S.y, restB: E.b - S.b, vMax, ms: ms / REST };
}
for (const [name, file] of CASES) {
  try {
    const N = fly(file, {}), M = fly(file, { armOld: true });
    console.log(`  ${name}: the hit at ${N.hit} frames; y${N.y} b${N.b}; armed frames impact ${N.imp} / slide ${N.slide} / rest ${N.rest} (the old rule ${M.imp} / ${M.slide} / ${M.rest}); ms a step at rest ${N.ms.toFixed(2)} (old ${M.ms.toFixed(2)})`);
    verdict(N.vMax < 0.3, `${name}: at rest in the last ${REST / 60} s - the CG's fastest ${N.vMax.toFixed(3)} m/s (under 0.3)`);
    verdict(N.b > 0 && N.y > 0, `${name}: a hard crash - ${N.y} yields, ${N.b} breaks`);
    verdict(N.rest === 0 && N.restG === 0 && N.restY === 0 && N.restB === 0, `${name}: the wreck at rest is never careful - ${N.rest} frames armed, ${N.restG} guard fallbacks, ${N.restY} yields, ${N.restB} breaks in the window`);
    verdict(M.rest === REST, `${name}: the measure bites - the old rule (params.armOld) arms ${M.rest} of the ${REST} frames at rest`);
  } catch (e) { verdict(false, `${name}: ${String(e && e.message || e).slice(0, 200)}`); }
}
console.log(`(${((Date.now() - t0) / 1000).toFixed(1)} s)`);
console.log('GATE RESTCAREFUL: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);
