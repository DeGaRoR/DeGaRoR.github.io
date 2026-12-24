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
console.log('| aerodrome | stand | x | z | heading deg | surface | along % | across % | steepest % (dir) | > 8 % |');
console.log('|---|---|---|---|---|---|---|---|---|---|');
for (const r of rows) console.log(`| ${r.ad} | ${r.stand} | ${r.x} | ${r.z} | ${r.hdgDeg} | ${r.code} | ${r.alongPct} | ${r.acrossPct} | ${r.steepestPct} (${r.steepestDirDeg}) | ${r.over8 ? 'YES' : ''} |`);
console.log('SNOWSTANDS ' + JSON.stringify({ n: rows.length, over8: rows.filter(r => r.over8).map(r => r.ad + '#' + r.stand) }));
