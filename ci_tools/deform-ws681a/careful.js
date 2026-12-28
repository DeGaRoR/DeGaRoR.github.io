// [CLOUD] DEFORM deform-ws681a careful.js: SECONDS IN CAREFUL MODE (A0 27 Dec: "the player's measure", the user reads it).
// Run from flyDiy/; FLYDIY_CORE=<core> picks the core (the DMG gates' way). For the DC-3 (list:12), the T-RUEX (list:50) and
// the Cub (list:1), certificate attached:
//   spawn   parked from reset, 10 s
//   land    settled 4 s, then dropped at 7 m/s down and 18 m/s forward (GATE ARMLOAD's (b)), then 30 s at throttle 0.2
//   crash   settled 4 s, then 25 m/s along the strip and 6 m/s down from 1 m up (the eqv crash row), then 30 s at throttle 0
//   crash@S (the Cub only: S = 12, 15 m/s down, Deform 28 Dec - the 1060's heavy Cub crashes, careful 1796 of 1800 frames under H
//           with the guard failing on the tail wires): as crash with S m/s down. Every row also prints h, the FNV of p and v at the end
// Prints per case: the impact's yields / breaks, the seconds armed (careful) after the event, and when careful mode ends for good
// (the last armed frame after the event, in s; -1 = never armed).
'use strict';
const path = require('path'), fs = require('fs');
const ROOT = process.cwd(), T = path.join(ROOT, 'tools');
const L = require(path.join(T, '_treecrash_lib.js')), C = L.core(), { loadBuild } = require(path.join(T, '_load_build.js'));
const CARDS = [['DC-3', 'builds/candidates/dc3_2026-10.json'], ['T-RUEX', 'builds/cessna172r_2026-11-08.json'], ['Cub', 'builds/cub_2026-09-20_corrected.json']];
function mk(file) {
  const def = C.buildGen(C.genMigrateSpec(loadBuild(path.join(ROOT, file)).spec));
  if (!(C.genCertAttach(def) && def.cert)) throw new Error('no certificate: ' + file);
  def.params = Object.assign({}, def.params, { damage: true });
  const { W, strip } = L.flatWorld(0), sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
  C.placeAtAerodrome(sim, Object.assign({}, strip, { elev: 0, spawn: 0 }), null, () => 0, def.refs);
  return { sim, strip };
}
function watch(sim, frames) {
  let prev = sim.damage().armedN || 0, n = 0, last = -1;
  for (let f = 0; f < frames; f++) { sim.step(1 / 60); const a = sim.damage().armedN || 0; if (a > prev) { n++; last = f; } prev = a; }
  return { s: +(n / 60).toFixed(2), endsAt: last < 0 ? -1 : +((last + 1) / 60).toFixed(2) };
}
const rows = [];
const fnv = sim => { let h = 0x811c9dc5 >>> 0; for (const A of [sim.p, sim.v]) { const u = new Uint8Array(new Float64Array(A).buffer); for (let i = 0; i < u.length; i++) h = Math.imul(h ^ u[i], 0x01000193) >>> 0; } return h.toString(16); };
for (const [name, file] of CARDS) {
  for (const cs of ['spawn', 'land', 'crash'].concat(name === 'Cub' ? ['crash@12', 'crash@15'] : [])) {
    try {
      const { sim, strip } = mk(file);
      let r;
      if (cs === 'spawn') r = watch(sim, 600);
      else {
        for (let f = 0; f < 240; f++) sim.step(1 / 60);
        const fx = Math.cos(strip.hdg || 0), fz = Math.sin(strip.hdg || 0);
        if (cs === 'land') { for (let i = 0; i < sim.n; i++) { sim.p[i*3+1] += 0.02; sim.v[i*3] = 18 * fx; sim.v[i*3+1] = -7; sim.v[i*3+2] = 18 * fz; } Object.assign(sim.ctl, { thr: 0, brake: 0 }); }
        else { const SK = cs.indexOf('@') > 0 ? +cs.split('@')[1] : 6; for (let i = 0; i < sim.n; i++) { sim.p[i*3+1] += 1.0; sim.v[i*3] = 25 * fx; sim.v[i*3+1] = -SK; sim.v[i*3+2] = 25 * fz; } Object.assign(sim.ctl, { thr: 0, brake: 0 }); }
        const a = watch(sim, 300);                       // the event's first 5 s
        if (cs === 'land') { Object.assign(sim.ctl, { thr: 0.2, de: 0, da: 0, dr: 0, brake: 0 }); if (sim.setEngine && sim.eng) for (let i = 0; i < sim.eng.length; i++) sim.setEngine(i, { key: 'both', running: true }); }
        const b = watch(sim, 1500);                      // then 25 s more
        r = { s: +(a.s + b.s).toFixed(2), endsAt: b.endsAt >= 0 ? +(5 + b.endsAt).toFixed(2) : a.endsAt };
      }
      const D = sim.damage();
      rows.push({ plane: name, case: cs, y: D.yields, b: D.breaks, dents: D.dents || 0, careful_s: r.s, careful_ends_s: r.endsAt, guardN: D.guardN || 0, h: fnv(sim), fin: L.finite(sim) });
    } catch (e) { rows.push({ plane: name, case: cs, err: String(e && e.message || e).slice(0, 160) }); }
  }
}
for (const r of rows) console.log(JSON.stringify(r));
console.log(JSON.stringify({ done: true }));
