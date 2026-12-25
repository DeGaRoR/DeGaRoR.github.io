#!/usr/bin/env node
// home_budget_trace.js - GATE TERRAINMATCH 5 (THE HOME BUDGET), BY NAME: the pavement within 3 km of FRAMECOST's two views (HOME's
// stand and the half-way point of its taxi), mesh by mesh (strip:<id>, pave:<id>, road:<id>), counted exactly as the gate counts
// it (tools/ground_drawn.js's meshes, a mesh's box centre within 3 km) - so a growth of the budget is named by the strip, apron or
// road that made it, measured, never guessed (REDS 25 Dec: the HOME rows +275 k since the pins; A0: "name the cost per strip").
// Run it on two trees and diff the json (--diff old.json prints the change by name, largest first).
//
//   node tools/home_budget_trace.js [--json out.json] [--diff old.json] [--top N]
'use strict';
process.env.FLYDIY_GROUND_RASTER = process.env.FLYDIY_GROUND_RASTER || '1';
const fs = require('fs');
const path = require('path');
const T = __dirname;
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const GD = (() => { const a = process.argv; a.push('--none'); try { return require(path.join(T, 'ground_drawn.js')); } finally { a.pop(); } })();
const C = require(path.join(T, 'flight_core.js')), home = C.siteOf('HOME'), tp = home.taxiOut, mid = tp[Math.floor(tp.length / 2)];
const views = { 'HOME stand': [home.stand.x, home.stand.z], 'HOME taxi': mid };
const out = {};
for (const [k, [x, z]] of Object.entries(views)) {
  const per = {}; let total = 0;
  for (const M of GD.MESHES) {
    const cx = (M.box[0] + M.box[2]) / 2, cz = (M.box[1] + M.box[3]) / 2;
    if (Math.hypot(cx - x, cz - z) < 3000) { const n = M.idx.length / 3; per[M.name] = (per[M.name] || 0) + n; total += n; }
  }
  out[k] = { total, per };
}
const top = +arg('--top', 25);
const old = arg('--diff', null) ? JSON.parse(fs.readFileSync(arg('--diff'), 'utf8')) : null;
for (const [k, v] of Object.entries(out)) {
  console.log(`${k}: the pavement within 3 km ${v.total} triangles` + (old && old[k] ? ` (was ${old[k].total}: ${v.total - old[k].total >= 0 ? '+' : ''}${v.total - old[k].total})` : ''));
  const rows = old && old[k]
    ? [...new Set(Object.keys(v.per).concat(Object.keys(old[k].per)))].map(n => [n, (v.per[n] || 0) - (old[k].per[n] || 0), v.per[n] || 0]).filter(r => r[1])
    : Object.entries(v.per).map(([n, t]) => [n, t, t]);
  rows.sort((p, q) => Math.abs(q[1]) - Math.abs(p[1]));
  for (const [n, d, now] of rows.slice(0, top)) console.log('  ' + n.padEnd(28) + (old ? (d >= 0 ? '+' : '') + d + ' (now ' + now + ')' : String(d)));
}
const jf = arg('--json', null);
if (jf) fs.writeFileSync(jf, JSON.stringify(out));
