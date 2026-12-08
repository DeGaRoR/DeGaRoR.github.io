#!/usr/bin/env node
// HULL EQ (GARAGE-STALLS (c), 8 Dec): src/core/29_obstacles.js OBSTACLES.hull with its early stop (a triple with points
// on both sides past eps is no face: the scan stops) gives the SAME planes in the SAME order as the hull before it (kept
// below, verbatim) - over random clouds, boxes with coplanar points, wheel drums, flat and degenerate sets, at scales
// from centimetres to a kilometre. And the time of both.
// node tools/perf/hull_eq.js
'use strict';
require('../_core_math_global.js');
const { OBSTACLES } = require('../../src/core/29_obstacles.js');
function hullOld(pts) {
  const n = pts.length;
  let sc = 1; for (const p of pts) sc = Math.max(sc, Math.abs(p[0]), Math.abs(p[1]), Math.abs(p[2]));
  const eps = 1e-7 * sc, P = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) {
    const a = pts[i], b = pts[j], c = pts[k];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const L = Math.hypot(nx, ny, nz);
    if (L < 1e-10 * sc * sc) continue;
    nx /= L; ny /= L; nz /= L;
    const d = nx * a[0] + ny * a[1] + nz * a[2];
    let mn = Infinity, mx = -Infinity;
    for (const p of pts) { const s = nx * p[0] + ny * p[1] + nz * p[2] - d; if (s < mn) mn = s; if (s > mx) mx = s; }
    if (mx - mn < eps) continue;
    let q = null;
    if (mx <= eps) q = [nx, ny, nz, d]; else if (mn >= -eps) q = [-nx, -ny, -nz, -d];
    if (!q) continue;
    let dup = false;
    for (let m = 0; m < P.length && !dup; m += 4) dup = P[m] * q[0] + P[m + 1] * q[1] + P[m + 2] * q[2] > 1 - 1e-9 && Math.abs(P[m + 3] - q[3]) < eps;
    if (!dup) P.push(q[0], q[1], q[2], q[3]);
  }
  return P.length >= 16 ? Float64Array.from(P) : null;
}
let seed = 12345; const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
const cases = [];
const S = [0.01, 1, 30, 1000];
for (const s of S) {
  for (let n = 3; n <= 60; n += 3) for (let r = 0; r < 4; r++) { const o = [rnd() * s * 5, rnd() * s, rnd() * s * 5]; cases.push(Array.from({ length: n }, () => [o[0] + rnd() * s, o[1] + rnd() * s, o[2] + rnd() * s])); }
  // boxes and frustums with points on their faces and edges (coplanar triples: the dedupe)
  for (let r = 0; r < 20; r++) { const p = []; const w = s * (0.2 + rnd()), h = s * (0.2 + rnd()), t = rnd() * 0.5;
    for (const x of [0, w]) for (const y of [0, h]) for (const z of [0, s]) p.push([x * (1 - t * (z / s)), y, z]);
    for (let k = 0; k < r; k++) p.push([rnd() * w, rnd() < 0.5 ? 0 : h, rnd() * s]);
    cases.push(p); }
  // wheel drums (12-gon rings, two faces)
  for (let r = 0; r < 10; r++) { const p = [], R = s * (0.1 + rnd()), w = R * 0.45, c = [rnd() * s, rnd() * s, rnd() * s];
    for (let i = 0; i < 12; i++) { const a = 2 * Math.PI * i / 12; for (const q of [-1, 1]) p.push([c[0] + R * Math.cos(a), c[1] + R * Math.sin(a), c[2] + q * w]); }
    cases.push(p); }
  // flat sets and repeated points
  cases.push(Array.from({ length: 12 }, () => [rnd() * s, 0, rnd() * s]));
  cases.push(Array.from({ length: 8 }, () => [s, s, s]));
  cases.push([[0, 0, 0], [s, 0, 0], [0, s, 0], [0, 0, s], [0, 0, 0], [s, 0, 0]]);
}
let bad = 0;
for (const p of cases) {
  const a = hullOld(p), b = OBSTACLES.hull(p);
  const same = (a === null && b === null) || (a && b && a.length === b.length && a.every((v, i) => Object.is(v, b[i])));
  if (!same) { bad++; if (bad < 4) console.log('MISMATCH n=' + p.length, a && a.length, b && b.length); }
}
const time = f => { const t0 = performance.now(); for (let r = 0; r < 3; r++) for (const p of cases) f(p); return (performance.now() - t0) / 3; };
const to = time(hullOld), tn = time(OBSTACLES.hull);
console.log((bad ? 'FAIL ' : 'PASS ') + cases.length + ' cases, ' + bad + ' mismatches (planes and order bit for bit); all cases once: old ' + to.toFixed(0) + ' ms, new ' + tn.toFixed(0) + ' ms');
process.exit(bad ? 1 : 0);
