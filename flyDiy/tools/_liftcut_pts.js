#!/usr/bin/env node
// _liftcut_pts.js (* World airfields, 24 Dec - a PROBE, never a gate): at given points of a paved polygon, the drawn triangle that holds each
// (its corners: x, z, drawn y, terrainH there, aPav dE), the drawn y and terrainH at the point, and terrainH on a 0.25 m grid +-1.5 m round it.
//   node tools/_liftcut_pts.js <mesh name> x,z [x,z ...] [--off]
'use strict';
const path = require('path'), T = __dirname;
if (process.argv.includes('--off')) global.location = { search: '?pavliftcut=0' };
const a = process.argv; a.push('--none'); let GD; try { GD = require(path.join(T, 'ground_drawn.js')); } finally { a.pop(); }
const W = GD.W, hB = W.terrainHBuild || W.terrainH, name = process.argv[2];
const M = GD.MESHES.find(m => m.name === name); if (!M) { console.log('no mesh ' + name); process.exit(1); }
console.log(name + (process.argv.includes('--off') ? ' (cut OFF)' : ' (cut ON)') + ': ' + M.idx.length / 3 + ' triangles');
for (const s of process.argv.slice(3).filter(q => /^-?[\d.]+,-?[\d.]+$/.test(q))) {
  const [x, z] = s.split(',').map(Number), P = M.pos, I = M.idx, A = M.pav;
  const L = M.cells.get(Math.floor(x / M.CELL) * 100003 + Math.floor(z / M.CELL)) || [];
  for (const t of L) {
    const v = [I[t], I[t + 1], I[t + 2]], ax = P[v[0] * 3], az = P[v[0] * 3 + 2], bx = P[v[1] * 3], bz = P[v[1] * 3 + 2], cx = P[v[2] * 3], cz = P[v[2] * 3 + 2];
    const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(d) < 1e-12) continue;
    const l1 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, l2 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, l3 = 1 - l1 - l2;
    if (l1 < -1e-7 || l2 < -1e-7 || l3 < -1e-7) continue;
    const y = l1 * P[v[0] * 3 + 1] + l2 * P[v[1] * 3 + 1] + l3 * P[v[2] * 3 + 1];
    console.log('  at ' + x + ',' + z + ': drawn ' + y.toFixed(3) + ' terrainH ' + hB(x, z).toFixed(3) + ' (drawn - terrainH ' + (1000 * (y - hB(x, z))).toFixed(1) + ' mm), weights ' + [l1, l2, l3].map(q => q.toFixed(3)).join(' '));
    for (const k of v) console.log('    corner #' + k + ' (' + P[k * 3].toFixed(3) + ', ' + P[k * 3 + 2].toFixed(3) + ') y ' + P[k * 3 + 1].toFixed(3) + ' terrainH ' + hB(P[k * 3], P[k * 3 + 2]).toFixed(3) + ' dE ' + (A ? A[k * 4 + 2].toFixed(3) : '?'));
    break;
  }
  const rows = []; for (let dz = -1.5; dz <= 1.5001; dz += 0.25) { const r = []; for (let dx = -1.5; dx <= 1.5001; dx += 0.25) r.push(hB(x + dx, z + dz).toFixed(2).padStart(7)); rows.push('    z' + (dz >= 0 ? '+' : '') + dz.toFixed(2) + ' ' + r.join('')); }
  console.log('  terrainH round it (x -1.5 .. +1.5 by 0.25, rows z):\n' + rows.join('\n'));
}
