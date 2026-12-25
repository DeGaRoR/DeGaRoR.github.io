#!/usr/bin/env node
// W26 SCRATCH: where the ground-effect reference STEPS. Over the whole island: a 20 m scan finds the cells where the water
// starts or stops (a corner with water over the ground, a corner without); inside each, a 2 m scan measures every jump of
// (reference - ground) between neighbours - the step a wing low over the edge would feel that the ground itself does not
// make. Counts by size, the 15 largest with where and what (the level, the ground, the nearest aerodrome).
//   node tools/w26/steps.js [--cap 120000]
'use strict';
const path = require('path'), fs = require('fs');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] != null ? argv[i + 1] : d; };
const T = path.join(__dirname, '..');
process.chdir(T);
const C = require(path.join(T, 'flight_core.js'));
const IN = require(path.join(T, 'island_node.js'));
const TR = require(path.join(T, '_tour_lib.js'));
const W = TR.tourWorld(C, IN, fs).W;
const B = W.bounds || {};
const x0 = B.x0 !== undefined ? B.x0 : B.minX !== undefined ? B.minX : -12000, x1 = B.x1 !== undefined ? B.x1 : B.maxX !== undefined ? B.maxX : 12000;
const z0 = B.z0 !== undefined ? B.z0 : B.minZ !== undefined ? B.minZ : -12000, z1 = B.z1 !== undefined ? B.z1 : B.maxZ !== undefined ? B.maxZ : 12000;
console.log('bounds', JSON.stringify(B).slice(0, 200), '->', x0, x1, z0, z1);
const d = (x, z) => { const g = W.terrainH(x, z); return [W.aeroSurfaceH(x, z, g) - g, g]; };
const wet = (x, z) => d(x, z)[0] > 0.001;
const S = 20, cells = []; const t0 = Date.now();
const nx = Math.floor((x1 - x0) / S), nz = Math.floor((z1 - z0) / S);
let prev = new Uint8Array(nx + 1), cur = new Uint8Array(nx + 1);
for (let j = 0; j <= nz; j++) { for (let i = 0; i <= nx; i++) cur[i] = wet(x0 + i * S, z0 + j * S) ? 1 : 0;
  if (j) for (let i = 0; i < nx; i++) { const s = prev[i] + prev[i + 1] + cur[i] + cur[i + 1]; if (s > 0 && s < 4) cells.push([x0 + i * S, z0 + (j - 1) * S]); }
  [prev, cur] = [cur, prev]; }
console.log('edge cells', cells.length, 'of', nx * nz, 'in', ((Date.now() - t0) / 1000).toFixed(0), 's');
const CAP = +opt('cap', 120000), use = cells.length > CAP ? cells.filter((_, k) => k % Math.ceil(cells.length / CAP) === 0) : cells;
const bins = [0.1, 0.25, 0.5, 1, 2, 5], cnt = bins.map(() => 0), top = [];
const s = 2, n = S / s;
for (const [cx, cz] of use) {
  const G = []; for (let b = 0; b <= n; b++) { const r = []; for (let a = 0; a <= n; a++) r.push(d(cx + a * s, cz + b * s)); G.push(r); }
  for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++) for (const [da, db] of [[1, 0], [0, 1]]) { if (a + da > n || b + db > n) continue;
    const p = G[b][a], q = G[b + db][a + da], jump = Math.abs(q[0] - p[0]), gj = Math.abs(q[1] - p[1]);
    if (jump < 0.1) continue;
    bins.forEach((v, k) => { if (jump >= v) cnt[k]++; });
    if (top.length < 15 || jump > top[top.length - 1].j) { const x = cx + a * s, z = cz + b * s;
      top.push({ j: +jump.toFixed(2), x, z, ground: +p[1].toFixed(2), groundJump: +gj.toFixed(2), level: +(p[1] + Math.max(p[0], q[0])).toFixed(2) }); top.sort((u, v) => v.j - u.j); if (top.length > 15) top.pop(); } }
}
console.log('fine-scanned', use.length, 'cells' + (use.length < cells.length ? ' (1 in ' + Math.ceil(cells.length / CAP) + ')' : '') + ', ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s');
console.log('STEPS (2 m neighbours, reference jump not made by the ground):', bins.map((v, k) => '>= ' + v + ' m: ' + cnt[k]).join(', '));
const near = (x, z) => { let b = null, bd = 1e9; for (const a of W.aerodromes) { const dd = Math.hypot(a.x - x, a.z - z); if (dd < bd) { bd = dd; b = a; } } return b ? b.id + ' ' + bd.toFixed(0) + ' m' : '-'; };
for (const t of top) console.log('TOP', JSON.stringify(t), 'near', near(t.x, t.z));
