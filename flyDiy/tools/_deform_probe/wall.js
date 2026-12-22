#!/usr/bin/env node
// PROBE, never to land (* Deform, WS-189): GATE OBSTACLE's wall row (section 4) flown with prints. Which node is sim.v[0],
// what it does over the last 6 s (its speed into / off the wall each 0.25 s), the CG's, the contact count, the crush.
//   CORE=<path to flight_core.js> node tools/_deform_probe/wall.js
'use strict';
const path = require('path');
const C = require(process.env.CORE ? path.resolve(process.env.CORE) : path.join(__dirname, '..', 'flight_core.js'));
const OB = C.OBSTACLES;
const W0 = C.makeWorld(0, {});
const strip = W0.aerodromes.find(a => a.id === 'HOME') || W0.aerodromes[0];
const D = 70, reg = OB.make();
const W = Object.assign({}, W0, { terrainH: () => strip.elev, treesNear: (x, z, o) => { o.length = 0; return o; }, obstacles: reg });
const def = C.buildGen(), sim = C.makeSim(def, W);
console.log('node 0 = ' + (def.nodes[0].tag || '?') + ' m ' + def.nodes[0].m + ' kg; nodes ' + sim.n);
sim.reset(0); C.placeAtAerodrome(sim, strip);
for (let f = 0; f < 120; f++) sim.step(1 / 60);
const c0 = sim.cgPos(); sim.ctl.thr = 1;
let fx = 0, fz = 0, stood = false, M = 0, tHit = null;
for (let i = 0; i < sim.n; i++) M += sim.m[i];
const cgV = () => { let u = 0; for (let i = 0; i < sim.n; i++) u += sim.m[i] * (sim.v[i * 3] * fx + sim.v[i * 3 + 2] * fz); return u / M; };
let worst = { v: 0, i: -1 };
for (let f = 0; f < 14 * 60; f++) {
  sim.step(1 / 60);
  if (sim.stats().bad) { console.log('BAD at frame ' + f); break; }
  const c = sim.cgPos(), dx = c[0] - c0[0], dz = c[2] - c0[2], d = Math.hypot(dx, dz);
  if (!stood && d > 6) { fx = dx / d; fz = dz / d; stood = true;
    reg.add({ x: c0[0] + fx * (D + 4), z: c0[2] + fz * (D + 4), yaw: Math.atan2(fx, fz), y0: strip.elev, shape: OB.box(8, 30, 5, 1.0), tag: 'wall' });
    sim.ctl.thr = 0.35; }
  if (!stood) continue;
  if (tHit === null && sim.out.obst > 0) tHit = f / 60;
  const t = f / 60;
  if (t >= 8 && f % 15 === 0) {
    let mx = 0, mi = -1; for (let i = 0; i < sim.n; i++) { const vn = Math.abs(sim.v[i * 3] * fx + sim.v[i * 3 + 2] * fz); if (vn > mx) { mx = vn; mi = i; } }
    const v0 = sim.v[0] * fx + sim.v[2] * fz, vt = -sim.v[0] * fz + sim.v[2] * fx;
    const nose = ((sim.damage ? sim.damage().drive : null) || [])[0] || {};
    console.log('t ' + t.toFixed(2) + ' node0 vN ' + v0.toFixed(3) + ' vT ' + vt.toFixed(3) + ' | CG vN ' + cgV().toFixed(3) + ' | fastest node ' + (def.nodes[mi] ? def.nodes[mi].tag : mi) + ' ' + mx.toFixed(3) +
      ' | obst ' + (sim.out.obst || 0) + ' wheels ' + (sim.wheelsOnGround ? sim.wheelsOnGround() : '?') + ' crush ' + ((nose.crush || 0) * 100).toFixed(1) + ' cm on ' + nose.crushOn + ' rpm ' + (sim.out.rpm || 0).toFixed(0));
  }
}
console.log('first contact t ' + tHit + '; END node0 vN ' + Math.abs(sim.v[0] * fx + sim.v[2] * fz).toFixed(3) + ' (the row: < 1.5)');
