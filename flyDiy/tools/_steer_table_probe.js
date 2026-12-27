// STEER table probe (Pilot, 27 Dec): every listed plane with a file -> the built wheelbase (groundRmin's), the span
// (node extent across), today's twSteer, a candidate computed default and the kinematic yaw rate per 10 % of pedal.
// Candidate: the pedal-only turn radius = K x span  ->  delta = atan(Lwb / (K span)); K from the arg (default 0.8).
// Usage: node tools/_steer_table_probe.js <flyDiy dir> [K] [out.json]   (PROBE ONLY, never merged)
'use strict';
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(process.argv[2] || '.');
const K = +(process.argv[3] || 0.8);
process.chdir(ROOT);
const LB = require(path.join(ROOT, 'tools', '_load_build.js'));
const C = require(path.join(ROOT, 'tools', 'flight_core.js'));
const L = require(path.join(ROOT, 'builds', 'lists', 'plane_lists.json'));
const D = 180 / Math.PI;
const rows = [];
for (const p of L.planes) { process.stderr.write('[steer] ' + p.n + ' ' + (p.name || '') + '\n');
  if (!p.file) continue;
  let def;
  try { const S = LB.loadBuild(p.file); def = C.buildGen(JSON.parse(JSON.stringify(S.spec))); }
  catch (e) { rows.push({ n: p.n, name: p.name, err: String(e.message || e).slice(0, 80) }); continue; }
  const N = def.nodes, R = def.refs || {}, P = def.params || {};
  if (!R.mains || !R.mains.length || R.tw == null || R.tw < 0) { rows.push({ n: p.n, name: p.name, err: 'no mains/third' }); continue; }
  const mx = R.mains.reduce((s, i) => s + N[i].p[0], 0) / R.mains.length;
  const Lwb = Math.abs(N[R.tw].p[0] - mx);
  let zl = Infinity, zh = -Infinity; for (const n of N) { zl = Math.min(zl, n.p[2]); zh = Math.max(zh, n.p[2]); }
  const span = zh - zl;
  const tw = P.twSteer || 0.5, now = Math.abs(tw) * D;
  const cand = Math.atan(Lwb / (K * span)) * D;
  const yaw = (dDeg, V) => V * Math.tan(0.1 * dDeg / D) / Lwb * D;   // deg/s at 10 % pedal
  rows.push({ n: p.n, name: p.name, kind: tw < 0 ? 'nose' : 'tail', mode: P.twMode || 1, Lwb: +Lwb.toFixed(2), span: +span.toFixed(1),
    now: +now.toFixed(1), cand: +cand.toFixed(1), Rnow: +(Lwb / Math.tan(now / D)).toFixed(1), Rcand: +(Lwb / Math.tan(cand / D)).toFixed(1),
    y10now: [5, 10, 15, 20].map(V => +yaw(now, V).toFixed(1)).join('/'), y10cand: [5, 10, 15, 20].map(V => +yaw(cand, V).toFixed(1)).join('/') });
}
console.log('K ' + K + ' (pedal-only radius = K x span). y10 = yaw deg/s at 10 % pedal, 5/10/15/20 m/s, kinematic');
console.table(rows);
if (process.argv[4]) fs.writeFileSync(process.argv[4], JSON.stringify({ K, rows }, null, 1));
