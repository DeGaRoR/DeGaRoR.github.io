#!/usr/bin/env node
// W26 SCRATCH: the WATER WALLS steps.js found - places where the water stops while its bed is still deep (the
// reference jumps metres between 2 m neighbours, the ground does not). Clusters on a 200 m grid: what kind of water
// (sea / LAKE_BED / cover +0.3 / lake-or-river), how deep the wall, the nearest aerodrome; then, per water lane, the
// nearest wall to the lane and to its approach corridors (3 km out each end, 300 m wide).
//   node tools/w26/walls.js [--min 1]
'use strict';
const path = require('path'), fs = require('fs');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] != null ? argv[i + 1] : d; };
const T = path.join(__dirname, '..'); process.chdir(T);
const C = require(path.join(T, 'flight_core.js')), IN = require(path.join(T, 'island_node.js')), TR = require(path.join(T, '_tour_lib.js'));
const W = TR.tourWorld(C, IN, fs).W, B = W.bounds, MIN = +opt('min', 1);
const LB0 = W.island && W.island.LAKE_BED, LB = LB0 && typeof LB0.levelAt === 'function' ? LB0 : null;
// --read waterH | waterHLive: the water the PHYSICS reads (BOX-LIVE split A: waterHLive = the live read, waterH = the old)
const READ = opt('read', 'waterH'), RF = W[READ]; if (typeof RF !== 'function') throw new Error('no world.' + READ);
console.log('READ world.' + READ);
const d = (x, z) => { const g = W.terrainH(x, z), w = RF(x, z); return [(w > g ? w : g) - g, g]; };
const kind = (x, z, lvl, g) => { if (Math.abs(lvl) < 1e-9 && g <= 0.05) return 'sea'; if (LB && LB.levelAt(x, z) > 0.05) return 'lakebed'; if (Math.abs(lvl - g - 0.3) < 1e-6) return 'cover'; return 'lake/river'; };
const S = 20, cl = new Map(); const t0 = Date.now();
const nx = Math.floor((B.x1 - B.x0) / S), nz = Math.floor((B.z1 - B.z0) / S);
let prev = new Uint8Array(nx + 1), cur = new Uint8Array(nx + 1);
for (let j = 0; j <= nz; j++) { for (let i = 0; i <= nx; i++) cur[i] = d(B.x0 + i * S, B.z0 + j * S)[0] > 0.001 ? 1 : 0;
  if (j) for (let i = 0; i < nx; i++) { const s = prev[i] + prev[i + 1] + cur[i] + cur[i + 1]; if (!(s > 0 && s < 4)) continue;
    const cx = B.x0 + i * S, cz = B.z0 + (j - 1) * S;
    for (let b = 0; b <= 10; b++) for (let a = 0; a <= 10; a++) { const x = cx + 2 * a, z = cz + 2 * b, p = d(x, z);
      for (const [dx, dz] of [[2, 0], [0, 2]]) { if (a === 10 && dx || b === 10 && dz) continue; const q = d(x + dx, z + dz);
        const jump = Math.abs(q[0] - p[0]), gj = Math.abs(q[1] - p[1]); if (jump < MIN || gj > 0.5 * jump) continue;
        const wetS = p[0] > q[0] ? [x, z, p] : [x + dx, z + dz, q], lvl = wetS[2][1] + wetS[2][0], k = kind(wetS[0], wetS[1], lvl, wetS[2][1]);
        const key = Math.floor(x / 200) + ',' + Math.floor(z / 200) + ',' + k; const c = cl.get(key) || { k, n: 0, max: 0, x, z, lvl: +lvl.toFixed(2) };
        c.n++; if (jump > c.max) { c.max = +jump.toFixed(2); c.x = x; c.z = z; c.lvl = +lvl.toFixed(2); } cl.set(key, c); } } }
  [prev, cur] = [cur, prev]; }
const all = [...cl.values()].sort((a, b) => b.max - a.max);
const near = (x, z) => { let b = null, bd = 1e9; for (const a of W.aerodromes) { const dd = Math.hypot(a.x - x, a.z - z); if (dd < bd) { bd = dd; b = a; } } return [b ? b.id : '-', bd]; };
const byK = {}; for (const c of all) { const o = byK[c.k] || (byK[c.k] = { clusters: 0, pairs: 0, max: 0 }); o.clusters++; o.pairs += c.n; o.max = Math.max(o.max, c.max); }
console.log('WALLS >= ' + MIN + ' m (ground step under half the jump), 200 m clusters:', JSON.stringify(byK), ((Date.now() - t0) / 1000).toFixed(0) + ' s');
for (const c of all.slice(0, 25)) { const [id, dd] = near(c.x, c.z); console.log('WALL', c.k.padEnd(10), 'max ' + c.max + ' m, ' + c.n + ' pairs, level ' + c.lvl + ' at ' + c.x + ',' + c.z + ', nearest ' + id + ' ' + dd.toFixed(0) + ' m'); }
const wetA = a => a && (typeof C.stripSurface === 'function' ? C.stripSurface(a).cls === 'water' : (a.water || a.kind === 'water'));
// per strip: water lanes - the lane and 3 km out each end; land strips - the strip and 500 m out each end; 150 m each side
for (const a of W.aerodromes) { if (!Number.isFinite(a.hdg)) continue;
  const F = TR.stripFrame(a), L = (a.len || 600) / 2, wl = wetA(a), out = wl ? 3000 : 500;
  let lane = 1e9, cw = null, cd = 1e9;
  for (const c of all) { const al = F.s(c.x, c.z), si = Math.abs(F.c(c.x, c.z)), dl = Math.hypot(Math.max(0, Math.abs(al) - L), si);
    if (dl < lane) lane = dl; if (Math.abs(al) <= L + out && si <= 150 && dl < cd) { cd = dl; cw = c; } }
  console.log('STRIP', (wl ? 'water ' : 'land  ') + String(a.id).padEnd(12), 'nearest wall ' + lane.toFixed(0) + ' m; inside its ' + (wl ? '3 km' : '500 m') + ' corridors: ' + (cw ? 'YES ' + cw.k + ' ' + cw.max + ' m at ' + cw.x + ',' + cw.z + ', ' + cd.toFixed(0) + ' m off the strip' : 'none'));
}
