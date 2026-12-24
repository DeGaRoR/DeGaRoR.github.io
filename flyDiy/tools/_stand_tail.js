#!/usr/bin/env node
// _stand_tail.js (* World airfields, 24 Dec - a PROBE, never a gate): which surface holds a stand's p95 tail. TERRAIN MATCH's stand
// row for one aerodrome (its own points, its edge rule), the points split by the layer drawn on top, each layer's n / over the bar /
// p95 / worst, and the points over the bar listed (x, z, mm, layer, the pavement's dPre there).
//   node tools/_stand_tail.js <aerodrome id> [bar mm, 2.5] [--off]     (--off: ?pavliftcut=0)
'use strict';
const id = process.argv[2], BAR = +(process.argv[3] && !/^--/.test(process.argv[3]) ? process.argv[3] : 2.5);
if (process.argv.includes('--off')) global.location = { search: '?pavliftcut=0' };
const a = process.argv; a.splice(2, a.length - 2, '--site', id + ' stand', '--brief', '--nowheels');
const log = console.log; console.log = () => {}; let TM; try { TM = require('./terrain_match.js'); } finally { console.log = log; }
const S = TM.sites.find(s => s.id === id + ' stand'); if (!S) { log('no stand ' + id); process.exit(2); }
const row = TM.rows.find(r => r.id === id + ' stand'); log(id + ' stand (TERRAIN MATCH row): n ' + row.n + ' p95 ' + row.p95.toFixed(2) + ' worst ' + row.worst.toFixed(1));
const edgeIds = new Set(TM.rows.filter(r => r.id === id + ' stand (edges)').map(r => r.id));
const by = {}, over = [];
for (const [x, z] of S.P) {
  const d = TM.drawnUnder(x, z); if (!Number.isFinite(d.y)) continue;
  const q = TM.O.pavedAt(x, z); const v = 1000 * (d.y - TM.groundH(x, z));
  const k = d.kind + (q && q.dPre < 1.5 ? ' [edge band]' : ''); (by[k] = by[k] || []).push(v);
  if (Math.abs(v) > BAR) over.push({ x, z, v, k, dPre: q ? q.dPre : null, id: q ? q.id || q.kind : null });
}
const pct = (s, p) => s[Math.min(s.length - 1, Math.floor(p * s.length))];
for (const [k, e] of Object.entries(by).sort((p, q) => q[1].length - p[1].length)) { const s = e.map(Math.abs).sort((p, q) => p - q), w = e.reduce((m, v) => Math.abs(v) > Math.abs(m) ? v : m, 0);
  log('  ' + k.padEnd(34) + ' n ' + String(e.length).padStart(5) + '  over ' + BAR + ': ' + String(e.filter(v => Math.abs(v) > BAR).length).padStart(4) + '  p95 ' + pct(s, 0.95).toFixed(2).padStart(6) + '  worst ' + w.toFixed(1)); }
log('  points over ' + BAR + ' mm (' + over.length + '; edge-band ones are left out of the row by TERRAIN MATCH), the 40 worst:');
for (const o of over.sort((p, q) => Math.abs(q.v) - Math.abs(p.v)).slice(0, 40)) log('    ' + o.x.toFixed(1) + ',' + o.z.toFixed(1) + '  ' + o.v.toFixed(1).padStart(6) + ' mm  ' + o.k + (o.dPre !== null ? '  dPre ' + o.dPre.toFixed(2) + ' ' + o.id : ''));
