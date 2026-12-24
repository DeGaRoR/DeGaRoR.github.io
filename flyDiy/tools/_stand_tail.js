#!/usr/bin/env node
// _stand_tail.js (* World airfields, 24 Dec - a PROBE, never a gate): which surface holds a stand's p95 tail. TERRAIN MATCH's stand
// row for one aerodrome (its own points, its edge rule), the points split by the layer drawn on top, each layer's n / over the bar /
// p95 / worst, and the points over the bar listed (x, z, mm, layer, the pavement's dPre there).
//   node tools/_stand_tail.js <aerodrome id> [bar mm, 2.5] [--off]     (--off: ?pavliftcut=0)
'use strict';
const id = process.argv[2], BAR = +(process.argv[3] && !/^--/.test(process.argv[3]) ? process.argv[3] : 2.5);
if (process.argv.includes('--off')) global.location = { search: '?pavliftcut=0' };
const a = process.argv; a.splice(2, a.length - 2, '--site', id + ' stand', '--brief', '--nowheels', '--keep-points');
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
// ---- THE ROW'S OWN POINTS (World 24 Dec: proved on the row, not on the probe's grid): TERRAIN MATCH's kept points for this stand - exactly
// the row's n - split by the layer drawn on top and by the polygon under them; the points at or over the row's p95, each named by
// TERRAIN MATCH's own causeOf (the 2 m lattice where terrainH curves in the cell, the tier, a crease ...), and whether the polygon is refined
{
  const K = S.kept || [], pp = new Map((TM.O.pavePolys || []).map(p => [p.id, p]));
  const s = K.map(k => Math.abs(k.v)).sort((p, q) => p - q), p95 = s.length ? pct(s, 0.95) : 0;
  log('  ROW POINTS: n ' + K.length + ' (the row says ' + row.n + '), p95 ' + p95.toFixed(2) + ' mm (the row says ' + row.p95.toFixed(2) + ')');
  const grp = {}; for (const k of K) { const g = k.kind + (k.q ? ' in ' + k.q.id : ' (no pavement)'); (grp[g] = grp[g] || []).push(Math.abs(k.v)); }
  for (const [g, e] of Object.entries(grp).sort((p, q) => q[1].length - p[1].length)) { const t = e.slice().sort((p, q) => p - q);
    log('    ' + g.padEnd(40) + ' n ' + String(e.length).padStart(5) + '  at/over p95: ' + String(e.filter(v => v >= p95).length).padStart(4) + '  p95 ' + pct(t, 0.95).toFixed(2).padStart(6) + '  max ' + t[t.length - 1].toFixed(2)); }
  const top = K.filter(k => Math.abs(k.v) >= p95), why = {};
  for (const k of top) { let c; try { c = TM.causeOf(k.x, k.z, k.d); } catch (e) { c = 'causeOf: ' + e.message; } const g = k.kind + (k.q ? ' in ' + k.q.id : '') + ' | ' + c; why[g] = (why[g] || 0) + 1; }
  log('  THE ' + top.length + ' POINTS AT OR OVER THE ROW\'S p95, by layer, polygon and TERRAIN MATCH\'s cause:');
  for (const [g, n] of Object.entries(why).sort((p, q) => q[1] - p[1])) log('    ' + String(n).padStart(4) + '  ' + g);
  for (const id of new Set(top.filter(k => k.q && pp.has(k.q.id)).map(k => k.q.id))) { const p = pp.get(id);
    log('  polygon ' + id + ': park ' + !!p.park + ', look ' + p.look + ', refined (polySpec: not grass and nearRunway) - see render_premises nearRunway; its points over p95 span ' +
      top.filter(k => k.q && k.q.id === id).length + ' of ' + K.filter(k => k.q && k.q.id === id).length); }
  log('  the 12 largest: ' + top.sort((p, q) => Math.abs(q.v) - Math.abs(p.v)).slice(0, 12).map(k => k.x.toFixed(1) + ',' + k.z.toFixed(1) + ' ' + k.v.toFixed(2) + ' ' + k.kind).join(' | '));
}
