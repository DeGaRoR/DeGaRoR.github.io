#!/usr/bin/env node
// ceilgrid-7 (* Engines · heat, 29 Dec 2026; WS-791) - WHERE GATE GROUNDCEIL ROW 11e HANGS. Not a gate, not for merge.
// ceilgrid-6 (and ceilgrid-4) printed every row to 11d, then nothing in row 11e for 8300 s. This runs ONE 11e leg, as the gate
// builds it (the shore along 36 bearings, the aeroplane set off it heading in), on a fresh Jolene world (raster on), and prints
// every 25 frames: the frame, the nodes' box (w x d m), the fastest node (m/s), the frame's ceiling cells (out.gcCells), the
// ground reads (out.gndSampled) and the wall ms. The mode comes from the environment the caller sets (run.sh):
// FLYDIY_CEILGRID=0 (CEIL-GRID off) or FLYDIY_EXACT_GROUND=1 (no skip at all).
//   node ci/ceilgrid7/diag.js <leg 0-3> <mode label>
'use strict';
const path = require('path'), fs = require('fs');
const T = path.join(__dirname, '..', '..', 'flyDiy', 'tools');
const C = require(path.join(T, 'flight_core.js'));
const IN = require(path.join(T, 'island_node.js'));
const { loadBuild } = require(path.join(T, '_load_build.js'));
const leg = +process.argv[2], mode = process.argv[3] || '?';
const t0 = Date.now(), ms = () => Date.now() - t0;
const boot = IN.islandBoot('jolene');
if (!boot) { console.log('no Jolene'); process.exit(2); }
const PREM = fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8');
const W = IN.islandWorld('jolene', { premises: PREM, groundRaster: true });
console.log(`world ${ms()} ms, raster ${W.premises.overlay.raster.on}`);
const cardOf = f => JSON.parse(JSON.stringify(loadBuild(path.join(T, '..', 'builds', f)).spec));
const LEGS = [['mk_sea', 'Petrel', 'candidates/superpetrel_V4_2.json', 0.33, 0, 35], ['mk_sea', 'float Cub', 'pa18_floats_2026-10-23.json', 0, 3, 20],
              ['SEA', 'Petrel', 'candidates/superpetrel_V4_2.json', 0.33, 0, 35], ['SEA', 'float Cub', 'pa18_floats_2026-10-23.json', 0, 3, 20]];
const [id, name, file, thr, v0, off] = LEGS[leg];
console.log(`leg ${leg}: ${id} ${name} (${mode}) thr ${thr} v0 ${v0} off ${off}`);
// the gate's shoreOf and shore(), word for word but for the prints
const a = W.aerodromes.find(q => q.id === id), st = C.siteOf(id);
let S = null;
for (let k = 0; k < 36; k++) { const ux = Math.cos(k * Math.PI / 18), uz = Math.sin(k * Math.PI / 18);
  for (let d = 20; d <= 800; d += 5) { const h = W.terrainH(a.x + ux * d, a.z + uz * d);
    if (h > 0.2) { if (!S || d < S.d) S = { d, ux, uz }; break; } } }
console.log(`shore ${S ? S.d + ' m, bearing ' + Math.atan2(S.uz, S.ux).toFixed(3) : 'NONE'} (${ms()} ms)`);
if (!S) process.exit(3);
const def = C.buildGen(C.genMigrateSpec(cardOf(file)));
const sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
C.placeStart(sim, a, st && st.stand ? st.stand : null, W.terrainH, def.refs);
const c0 = sim.cgPos(), hd = Math.atan2(S.uz, S.ux), h0 = a.hdg || 0, dth = hd - h0, cs = Math.cos(dth), sn = Math.sin(dth);
const tx = a.x + S.ux * (S.d - off), tz = a.z + S.uz * (S.d - off);
for (let i = 0; i < sim.n; i++) { const dx = sim.p[i*3] - c0[0], dz = sim.p[i*3+2] - c0[2];
  sim.p[i*3] = tx + dx * cs - dz * sn; sim.p[i*3+2] = tz + dx * sn + dz * cs; sim.v[i*3] = v0 * S.ux; sim.v[i*3+1] = 0; sim.v[i*3+2] = v0 * S.uz; }
Object.assign(sim.ctl, { thr, brake: 0 });
if (thr > 0 && sim.setEngine && sim.eng) for (let i = 0; i < sim.eng.length; i++) sim.setEngine(i, { key: 'both', running: true });
const look = k => {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, v2 = 0, bad = 0;
  for (let i = 0; i < sim.n; i++) { const x = sim.p[i*3], z = sim.p[i*3+2], y = sim.p[i*3+1];
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) { bad++; continue; }
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z;
    const s2 = sim.v[i*3]**2 + sim.v[i*3+1]**2 + sim.v[i*3+2]**2; if (s2 > v2) v2 = s2; }
  const e = sim.cgPos(), o = sim.out || {};
  console.log(`f ${k} | box ${(x1 - x0).toFixed(1)} x ${(z1 - z0).toFixed(1)} m | vmax ${Math.sqrt(v2).toFixed(2)} | bad ${bad} | cg ${e.map(q => q.toFixed(2)).join(',')} | cells ${o.gcCells} | reads ${o.gndSampled} | broken ${sim.dmg ? sim.dmg.breaks : (o.breaks ?? '-')} | ${ms()} ms`);
};
look(0);
let near = Infinity, tPrev = ms();
for (let k = 1; k <= 900; k++) {
  sim.step(1 / 60);
  if (k % 10 === 9) for (let i = 0; i < sim.n; i++) { const g = sim.p[i*3+1] - W.terrainH(sim.p[i*3], sim.p[i*3+2]); if (g < near) near = g; }
  const t = ms(); if (k % 25 === 0 || t - tPrev > 2000) look(k); tPrev = t;
}
console.log(`END leg ${leg} (${mode}): 900 frames, near ${near.toFixed(3)} m, ${ms()} ms`);
