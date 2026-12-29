#!/usr/bin/env node
// ceilgrid-10 (* Engines · heat, 29 Dec 2026; WS-791) - THE PETREL'S PATH IN GATE GROUNDCEIL 11e. Not a gate, not for merge.
// ceilgrid-8 / -9: at mk_sea the Petrel (thr 0.33, from rest) made 4.2 m/s and ended 6 m over the ground from 35 m AND from 20 m off
// the shore; at SEA it made 11-20 m/s and reached it. This builds the leg as 11e does (CEIL-GRID 7c: placeAtAerodrome, turned and
// moved `off` m off the shore) and prints every 25 frames: the cg's run along the shore bearing (+ = toward it) and across, the speed
// over the water, the nose's heading against the bearing (deg), the engines (running, drowned, rpm), out.propWet, the water's
// height and the ground's under the cg, the nodes' lowest over the ground.
//   node ci/ceilgrid10/path.js <aerodrome id> <card file> <thr> <v0> <off> [frames]
'use strict';
const path = require('path'), fs = require('fs');
const T = path.join(__dirname, '..', '..', 'flyDiy', 'tools');
const C = require(path.join(T, 'flight_core.js'));
const IN = require(path.join(T, 'island_node.js'));
const { loadBuild } = require(path.join(T, '_load_build.js'));
const [id, file, thrS, v0S, offS, framesS] = process.argv.slice(2), thr = +thrS, v0 = +v0S, off = +offS, FR = +(framesS || 900);
const PREM = fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8');
const W = IN.islandWorld('jolene', { premises: PREM, groundRaster: true });
const a = W.aerodromes.find(q => q.id === id);
let S = null;
for (let k = 0; k < 36; k++) { const ux = Math.cos(k * Math.PI / 18), uz = Math.sin(k * Math.PI / 18);
  for (let d = 20; d <= 800; d += 5) { const h = W.terrainH(a.x + ux * d, a.z + uz * d);
    if (h > 0.2) { if (!S || d < S.d) S = { d, ux, uz }; break; } } }
console.log(`${id} ${file} thr ${thr} v0 ${v0} off ${off}: lane (${a.x.toFixed(1)}, ${a.z.toFixed(1)}) hdg ${(a.hdg || 0).toFixed(3)} spawn ${JSON.stringify(a.spawn || null)} elev ${a.elev} spawnElev ${a.spawnElev}; shore ${S.d} m at bearing ${Math.atan2(S.uz, S.ux).toFixed(3)}`);
// the ground along the bearing, 40 m before the shore to 20 m past it: where the beach is
{ const prof = []; for (let d = S.d - 40; d <= S.d + 20; d += 5) prof.push(`${d}:${W.terrainH(a.x + S.ux * d, a.z + S.uz * d).toFixed(2)}`); console.log('ground along the bearing (m from the lane: height): ' + prof.join(' ')); }
const def = C.buildGen(C.genMigrateSpec(JSON.parse(JSON.stringify(loadBuild(path.join(T, '..', 'builds', file)).spec))));
const sim = C.makeSim(def, W); sim.reset(0);
C.placeAtAerodrome(sim, a);
const c0 = sim.cgPos(), hd = Math.atan2(S.uz, S.ux), h0 = a.hdg || 0, dth = hd - h0, cs = Math.cos(dth), sn = Math.sin(dth);
const tx = a.x + S.ux * (S.d - off), tz = a.z + S.uz * (S.d - off);
for (let i = 0; i < sim.n; i++) { const dx = sim.p[i*3] - c0[0], dz = sim.p[i*3+2] - c0[2];
  sim.p[i*3] = tx + dx * cs - dz * sn; sim.p[i*3+2] = tz + dx * sn + dz * cs; sim.v[i*3] = v0 * S.ux; sim.v[i*3+1] = 0; sim.v[i*3+2] = v0 * S.uz; }
Object.assign(sim.ctl, { thr, brake: 0 });
if (thr > 0 && sim.setEngine && sim.eng) for (let i = 0; i < sim.eng.length; i++) sim.setEngine(i, { key: 'both', running: true });
const avg = ids => { const o = [0, 0, 0]; for (const i of ids) { o[0] += sim.p[i*3]; o[1] += sim.p[i*3+1]; o[2] += sim.p[i*3+2]; } return o.map(v => v / ids.length); };
const R = def.refs || {}, nf = Array.isArray(R.noseFrame) && R.noseFrame.length ? R.noseFrame : null, tm = Array.isArray(R.tailMid) && R.tailMid.length ? R.tailMid : null;
const e0 = sim.cgPos();
const look = k => {
  const e = sim.cgPos(), dx = e[0] - e0[0], dz = e[2] - e0[2], along = dx * S.ux + dz * S.uz, across = -dx * S.uz + dz * S.ux;
  let vx = 0, vz = 0; for (let i = 0; i < sim.n; i++) { vx += sim.v[i*3]; vz += sim.v[i*3+2]; } vx /= sim.n; vz /= sim.n;
  let nose = '-'; if (nf && tm) { const N = avg(nf), Tt = avg(tm); nose = (((Math.atan2(N[2] - Tt[2], N[0] - Tt[0]) - hd) * 180 / Math.PI + 540) % 360 - 180).toFixed(0); }
  let low = Infinity; for (let i = 0; i < sim.n; i++) { const g = sim.p[i*3+1] - W.terrainH(sim.p[i*3], sim.p[i*3+2]); if (g < low) low = g; }
  const o = sim.out || {}, en = (sim.eng || []).map((q, i) => `${q.running ? 'run' : 'off'}${q.drown ? '/DROWN' : ''}${q.seized ? '/SEIZED' : ''} ${(o.rpm && o.rpm[i] || 0).toFixed(0)}rpm`).join(' ; ');
  const wl = typeof W.waterH === 'function' ? W.waterH(e[0], e[2]) : NaN;
  console.log(`f ${k} | along ${along.toFixed(2)} m (shore at ${off}) across ${across.toFixed(2)} | ${Math.hypot(vx, vz).toFixed(2)} m/s | nose ${nose} deg off the bearing | ${en} | propWet ${o.propWet || 0} | cg y ${e[1].toFixed(2)} water ${Number.isFinite(wl) ? wl.toFixed(2) : wl} ground ${W.terrainH(e[0], e[2]).toFixed(2)} | lowest node ${low.toFixed(2)} over the ground`);
};
look(0);
for (let k = 1; k <= FR; k++) { sim.step(1 / 60); if (k % 25 === 0) look(k); }
