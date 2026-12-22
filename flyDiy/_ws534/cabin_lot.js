// WS-534 (WIP, never lands): draft the trapper cabin's car park a79 into the island record, World's form (a23's): poly from a
// rect (27_premises rectPoly), props.wheels/draw/marks, a top-level name. Off r47's edge, touching it, on the cabin's side.
// node _ws534/cabin_lot.js [--dry]
'use strict';
require(require('path').join(__dirname, '..', 'tools', '_core_math_global.js'));   // (T41b: CORE_MATH before 27_premises alone)
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), FIX = path.join(ROOT, 'tools', 'fixtures', 'island_jolene.json');
const PG = require(path.join(ROOT, 'src', 'core', '27_premises.js'));
const raw = fs.readFileSync(FIX, 'utf8'), J = JSON.parse(raw), REC = J.rec || J, L = REC.layers;
const nl = raw.endsWith('\n') ? '\n' : '';
// (the record is not JSON.stringify's own form - the editor writes '-5180.0': the area goes in as TEXT, the rest of the file untouched)
if (L.areas.some(a => a.id === 'a79')) { console.log('ABORT: a79 exists'); process.exit(1); }
const s42 = L.sites.find(s => s.id === 's42'), r47 = L.roads.find(r => r.id === 'r47');
if (!s42 || !r47) { console.log('ABORT: s42 or r47 missing'); process.exit(1); }
const S = [s42.at.x, s42.at.z];
let best = null;
for (let k = 0; k + 1 < r47.pts.length; k++) {
  const a = r47.pts[k], b = r47.pts[k + 1], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1e-12;
  const f = Math.max(0, Math.min(1, ((S[0] - a[0]) * dx + (S[1] - a[1]) * dz) / l2)), px = a[0] + dx * f, pz = a[1] + dz * f, d = Math.hypot(S[0] - px, S[1] - pz);
  if (!best || d < best.d) { const l = Math.sqrt(l2); best = { d, px, pz, tx: dx / l, tz: dz / l, k }; }
}
// the side the cabin is on, the lot 18 x 12 m (hw 9 along the road, hd 6 deep), its near side on the road's edge + 0.3 m
let nx = -best.tz, nz = best.tx; if ((S[0] - best.px) * nx + (S[1] - best.pz) * nz < 0) { nx = -nx; nz = -nz; }
const hw = 9, hd = 6, w = r47.w || 3, off = w / 2 + 0.3 + hd;
const c = [+(best.px + nx * off).toFixed(2), +(best.pz + nz * off).toFixed(2)];
const yaw = +Math.atan2(best.tz, best.tx).toFixed(4);
const rect = { c, hw, hd, yaw, radius: 0 }, poly = PG.rectPoly(rect);
const area = { id: 'a79', name: 'trapper cabin', rect, poly,
  props: { wheels: { surface: 6 }, draw: { look: 'worn', z: 0, yaw: +(yaw + Math.PI / 2).toFixed(4) }, marks: { kind: 'parking', rows: 0, aisle: 4 }, zone: { type: 'car_park' } } };   // (WS-541: * World's zone)
// the checks: the cabin clear of the lot, no other road through it, no other area overlapping it
const inRect = (x, z, m) => { const dx = x - c[0], dz = z - c[1], u = dx * Math.cos(yaw) + dz * Math.sin(yaw), v = -dx * Math.sin(yaw) + dz * Math.cos(yaw); return Math.abs(u) < hw + m && Math.abs(v) < hd + m; };
const cabinIn = inRect(S[0], S[1], 2);
const roadsIn = L.roads.filter(r => r.id !== 'r47' && r.pts.some(q => inRect(q[0], q[1], (r.w || 4) / 2))).map(r => r.id);
const areasIn = L.areas.filter(a => Array.isArray(a.poly) && a.poly.some(q => inRect(q[0] ?? q.x, q[1] ?? q.z, 0))).map(a => a.id);
const sitesNear = L.sites.filter(s => s.at && inRect(s.at.x, s.at.z, 4)).map(s => s.id);
console.log('r47 (w ' + w + ') passes ' + best.d.toFixed(1) + ' m from s42; the lot a79 at ' + c.join(', ') + ', yaw ' + yaw + ', 18 x 12 m, its near side 0.3 m off the road edge');
console.log('cabin inside the lot (+2 m): ' + cabinIn + '; other roads through it: ' + (roadsIn.join(',') || 'none') + '; areas overlapping: ' + (areasIn.join(',') || 'none') + '; sites within 4 m: ' + (sitesNear.join(',') || 'none'));
if (cabinIn || roadsIn.length || areasIn.length || sitesNear.length) { console.log('ABORT: the lot is not clear'); process.exit(1); }
console.log(JSON.stringify(area));
if (process.argv.includes('--dry')) process.exit(0);
// the areas array's end: from its opening line, the bracket that closes it (strings skipped)
const k0 = raw.indexOf('\n  "areas": ['); if (k0 < 0 || raw.indexOf('\n  "areas": [', k0 + 1) >= 0) { console.log('ABORT: the areas array is not found once'); process.exit(1); }
let i = raw.indexOf('[', k0), depth = 0, inStr = false, end = -1;
for (; i < raw.length; i++) { const ch = raw[i]; if (inStr) { if (ch === '\\') i++; else if (ch === '"') inStr = false; continue; } if (ch === '"') inStr = true; else if (ch === '[' || ch === '{') depth++; else if (ch === ']' || ch === '}') { depth--; if (depth === 0) { end = i; break; } } }
if (end < 0) { console.log('ABORT: the areas array does not close'); process.exit(1); }
let j = end; while (j > 0 && /\s/.test(raw[j - 1])) j--;   // the last item's end
const txt = JSON.stringify(area, null, 1).split('\n').map(l => '   ' + l).join('\n');
const out = raw.slice(0, j) + ',\n' + txt + raw.slice(j);
// the proof: the new file parses to the old record plus a79, nothing else
const J2 = JSON.parse(out), A2 = (J2.rec || J2).layers.areas; L.areas.push(area);
if (JSON.stringify(J2) !== JSON.stringify(J) || A2[A2.length - 1].id !== 'a79') { console.log('ABORT: the written record is not the old one plus a79'); process.exit(1); }
fs.writeFileSync(FIX, out);
console.log('written: ' + FIX);
