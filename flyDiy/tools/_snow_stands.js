#!/usr/bin/env node
// _snow_stands.js (Deform, 24 Dec; a PROBE, never a gate): A0's list - every stand / apron on snow and its grade. For each
// aerodrome of the tour world with a site: its stand (the player's walked stand at HOME, the site's own elsewhere), the
// surface code under it (8 packed, 9 powder, 10 wet) and the ground's grade there along and across the stand's heading
// (W.terrainH, +-3 m), and the steepest grade on a 12 m ring round it (the aeroplane's footprint); FLAG past 8 % (the
// packed snow's breakout: a ski plane parked there slides - SKI-SLOPE).
//   node tools/_snow_stands.js [--all]   (--all: every stand, snow or not)
'use strict';
const fs = require('fs'), path = require('path'), T = __dirname;
const C = require(path.join(T, 'flight_core.js')), IN = require(path.join(T, 'island_node.js')), TR = require(path.join(T, '_tour_lib.js'));
const ALL = process.argv.includes('--all');
const W = TR.tourWorld(C, IN, fs).W, H = (x, z) => W.terrainH(x, z), S = (x, z) => W.surface(x, z);
const pct = g => +(100 * g).toFixed(1);
const rows = [];
for (const A of W.aerodromes) {
  const st = C.siteOf ? C.siteOf(A.id) : null;
  if (!st) continue;
  let stand = st.stand || null;
  if (A.id === 'HOME' && C.standFor && C.playerShedDims && C.playerDefault) { try { stand = C.standFor(st, C.playerShedDims(C.playerDefault(), 'HOME', st), H) || stand; } catch (e) {} }
  const list = Array.isArray(st.stands) ? st.stands.slice() : [];
  if (stand && !list.includes(stand)) list.unshift(stand);
  list.forEach((s, j) => {
    if (!s || !Number.isFinite(s.x) || !Number.isFinite(s.z)) return;
    const hd = Number.isFinite(s.hdg) ? s.hdg : (Number.isFinite(s.yaw) ? s.yaw : (A.hdg || 0));
    const cx = Math.cos(hd), sz = Math.sin(hd), d = 3;
    const gA = (H(s.x + cx * d, s.z + sz * d) - H(s.x - cx * d, s.z - sz * d)) / (2 * d);
    const gX = (H(s.x - sz * d, s.z + cx * d) - H(s.x + sz * d, s.z - cx * d)) / (2 * d);
    let gMax = 0, aMax = 0;
    for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, r = 6;
      const g = Math.abs(H(s.x + Math.cos(a) * r, s.z + Math.sin(a) * r) - H(s.x - Math.cos(a) * r, s.z - Math.sin(a) * r)) / (2 * r);
      if (g > gMax) { gMax = g; aMax = a; } }
    const code = S(s.x, s.z), snow = code >= 8 && code <= 10;
    if (!snow && !ALL) return;
    rows.push({ ad: A.id, stand: j, x: +s.x.toFixed(1), z: +s.z.toFixed(1), hdgDeg: +(hd * 57.2958).toFixed(0), code, alongPct: pct(gA), acrossPct: pct(gX), steepestPct: pct(gMax), steepestDirDeg: +(aMax * 57.2958).toFixed(0), over8: gMax > 0.08 });
  });
}
// --grid: EVERY SNOW CELL round each aerodrome (aprons, pads, taxiways, the strip: whatever W.surface lays as 8-10), a 4 m grid
// to R m (500) - its grade (the steepest of the two axes' central differences, +-2 m), frame-free; per aerodrome: the snow cells,
// how many past 8 %, the steepest and where
const GRID = process.argv.includes('--grid'), GR = 500, GS = 4, gridRows = [];
if (GRID) for (const A of W.aerodromes) { if (!Number.isFinite(A.x) || !Number.isFinite(A.z)) continue; let n = 0, n8 = 0, nB = 0, gM = 0, at = null, codes = {}, overB = {}, pts = [];
  for (let dx = -GR; dx <= GR; dx += GS) for (let dz = -GR; dz <= GR; dz += GS) { if (dx * dx + dz * dz > GR * GR) continue; const x = A.x + dx, z = A.z + dz, c = S(x, z); if (!(c >= 8 && c <= 10)) continue;
    n++; codes[c] = (codes[c] || 0) + 1; const gx = (H(x + 2, z) - H(x - 2, z)) / 4, gz = (H(x, z + 2) - H(x, z - 2)) / 4, g = Math.hypot(gx, gz); if (g > 0.08) n8++; const bo = C.GROUND_SKI_MU[c] ? C.GROUND_SKI_MU[c][1] : 0.08; if (g > bo) { nB++; overB[c] = (overB[c] || 0) + 1; pts.push([+x.toFixed(0), +z.toFixed(0), c, pct(g)]); } if (g > gM) { gM = g; at = [+x.toFixed(0), +z.toFixed(0), c]; } }
  if (n) gridRows.push({ ad: A.id, cells: n, codes, over8: n8, over8Pct: +(100 * n8 / n).toFixed(1), steepestPct: pct(gM), at, overBreakout: nB, overB, pts }); }
console.log('| aerodrome | stand | x | z | heading deg | surface | along % | across % | steepest % (dir) | > 8 % |');
console.log('|---|---|---|---|---|---|---|---|---|---|');
for (const r of rows) console.log(`| ${r.ad} | ${r.stand} | ${r.x} | ${r.z} | ${r.hdgDeg} | ${r.code} | ${r.alongPct} | ${r.acrossPct} | ${r.steepestPct} (${r.steepestDirDeg}) | ${r.over8 ? 'YES' : ''} |`);
if (GRID) { console.log('\n| aerodrome | snow cells (4 m) | codes | cells > 8 % | share | past their snow breakout (packed 8, powder 24, wet 20 %) | steepest % | at (x, z, code) |'); console.log('|---|---|---|---|---|---|---|---|');
  for (const r of gridRows) console.log('| ' + r.ad + ' | ' + r.cells + ' | ' + JSON.stringify(r.codes) + ' | ' + r.over8 + ' | ' + r.over8Pct + ' % | ' + r.overBreakout + ' ' + JSON.stringify(r.overB) + ' | ' + r.steepestPct + ' | ' + JSON.stringify(r.at) + ' |'); }
if (GRID) for (const r of gridRows) for (const q of r.pts) console.log('PAST BREAKOUT ' + r.ad + ' x ' + q[0] + ' z ' + q[1] + ' code ' + q[2] + ' grade ' + q[3] + ' %');
console.log('SNOWSTANDS ' + JSON.stringify({ n: rows.length, over8: rows.filter(r => r.over8).map(r => r.ad + '#' + r.stand) }));
