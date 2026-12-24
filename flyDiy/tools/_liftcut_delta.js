#!/usr/bin/env node
// _liftcut_delta.js (* World airfields, 24 Dec - a PROBE for LIFT-CUT's reach, never a gate): every paved polygon of Jolene (tools/ground_drawn.js's
// 'pave:' meshes, the page's own builder) sampled on a 0.5 m grid, the cut off vs on, and per polygon the largest move up and down, where, the band
// it lies in (the polygon's own dE, interpolated from aPav), and whether a move goes AWAY from terrainH (the build read) past SINK.liftIn.
//   node tools/_liftcut_delta.js dump <file> [off]    one side (off: ?pavliftcut=0 before pavement.js loads)
//   node tools/_liftcut_delta.js cmp <off-file> <on-file>
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname, mode = process.argv[2];
if (mode === 'dump') {
  if (process.argv[4] === 'off') global.location = { search: '?pavliftcut=0' };
  const a = process.argv; a.push('--none'); let GD; try { GD = require(path.join(T, 'ground_drawn.js')); } finally { a.pop(); }
  const W = GD.W, hB = W.terrainHBuild || W.terrainH, out = { meshes: [] }, ys = [];
  for (const M of GD.MESHES) {
    if (!/^pave:/.test(M.name)) continue;
    const S = 0.5, x0 = Math.ceil(M.box[0] / S) * S, z0 = Math.ceil(M.box[1] / S) * S; let n = 0;
    for (let x = x0; x <= M.box[2]; x += S) for (let z = z0; z <= M.box[3]; z += S) { const r = GD.meshAt(M, x, z); if (!r) continue; ys.push(x, z, r.y, r.dE, hB(x, z)); n++; }
    out.meshes.push({ name: M.name, kind: M.kind, box: M.box, n, tris: M.idx.length / 3 });
  }
  out.aero = W.aerodromes.filter(q => q.len).map(q => ({ id: q.id, x: q.x, z: q.z, r: q.len / 2 + 120 }));
  fs.writeFileSync(process.argv[3] + '.json', JSON.stringify(out)); fs.writeFileSync(process.argv[3] + '.bin', Buffer.from(new Float64Array(ys).buffer));
  console.log('dumped ' + out.meshes.length + ' polygons, ' + ys.length / 5 + ' samples, ' + out.meshes.reduce((s, m) => s + m.tris, 0) + ' triangles');
} else if (mode === 'cmp') {
  const rd = f => ({ h: JSON.parse(fs.readFileSync(f + '.json', 'utf8')), v: new Float64Array(fs.readFileSync(f + '.bin').buffer.slice(0)) });
  const A = rd(process.argv[3]), B = rd(process.argv[4]), L = 1.5, REACH = 2 * Math.SQRT2 + 0.01;
  const bm = new Map(); let o = 0; for (const m of B.h.meshes) { bm.set(m.name, { m, o }); o += m.n * 5; }
  const rows = []; let oa = 0, tA = 0, tB = 0, viol = 0, away = 0;
  for (const m of A.h.meshes) {
    const b = bm.get(m.name); tA += m.tris; if (b) tB += b.m.tris;
    const r = { name: m.name, kind: m.kind, trisA: m.tris, trisB: b ? b.m.tris : -1, up: 0, upAt: null, dn: 0, dnAt: null, moved: 0, out: 0, away: 0, awayMax: 0, near: '' };
    const cx = (m.box[0] + m.box[2]) / 2, cz = (m.box[1] + m.box[3]) / 2; for (const q of A.h.aero) if (Math.hypot(cx - q.x, cz - q.z) < q.r) r.near += (r.near ? ',' : '') + q.id;
    if (!b || b.m.n !== m.n) { r.note = 'sample sets differ (' + m.n + ' vs ' + (b ? b.m.n : 'none') + ')'; rows.push(r); oa += m.n * 5; continue; }
    for (let i = 0; i < m.n; i++) {
      const p = oa + i * 5, q = b.o + i * 5, x = A.v[p], z = A.v[p + 1], ya = A.v[p + 2], yb = B.v[q + 2], dE = A.v[p + 3], h = A.v[p + 4], d = yb - ya;
      if (Math.abs(d) < 5e-5) continue; r.moved++;
      if (d > r.up) { r.up = d; r.upAt = [x, z, dE]; } if (d < r.dn) { r.dn = d; r.dnAt = [x, z, dE]; }
      if (dE < L - REACH || dE > L + REACH) r.out++;
      if (dE >= L && Math.abs(yb - h) > Math.abs(ya - h) + 5e-5) { r.away++; const e = Math.abs(yb - h) - Math.abs(ya - h); if (e > r.awayMax) { r.awayMax = e; r.awayAt = [x, z, dE, ya - h, yb - h]; } }
    }
    viol += r.out; away += r.away; rows.push(r); oa += m.n * 5;
  }
  const f = v => (1000 * v).toFixed(1), at = a => a ? '(' + a[0].toFixed(1) + ',' + a[1].toFixed(1) + ' dE ' + a[2].toFixed(2) + ')' : '';
  console.log('LIFT-CUT reach over Jolene: ' + rows.length + ' paved polygons, ' + rows.filter(r => r.moved).length + ' moved; triangles ' + tA + ' -> ' + tB + ' (+' + (tB - tA) + ')');
  console.log('  moves outside the band (dE outside ' + (L - REACH).toFixed(2) + '..' + (L + REACH).toFixed(2) + ' m): ' + viol + ' samples; moves AWAY from terrainH past liftIn: ' + away + ' samples');
  const big = rows.slice().sort((p, q) => Math.max(q.up, -q.dn) - Math.max(p.up, -p.dn));
  console.log('  the 10 biggest |moves| (mm; up = drawn higher after the cut):');
  for (const r of big.slice(0, 10)) console.log('    ' + r.name.padEnd(28) + r.kind.padEnd(16) + ' down ' + f(r.dn).padStart(6) + ' ' + at(r.dnAt).padEnd(34) + ' up ' + f(r.up).padStart(5) + ' ' + at(r.upAt).padEnd(34) + ' moved ' + r.moved + (r.out ? ' OUT ' + r.out : '') + (r.away ? ' AWAY ' + r.away + ' max ' + f(r.awayMax) : '') + ' tris ' + r.trisA + '->' + r.trisB + (r.near ? ' near ' + r.near : '') + (r.note ? ' ' + r.note : ''));
  console.log('  02/20 and xw_rough (w2, xw_rough) - every polygon near them:');
  for (const r of rows.filter(r => /(^|,)(w2|xw_rough)(,|$)/.test(r.near))) console.log('    ' + r.name.padEnd(28) + r.kind.padEnd(16) + ' down ' + f(r.dn).padStart(6) + ' up ' + f(r.up).padStart(5) + ' moved ' + r.moved + (r.out ? ' OUT ' + r.out : '') + (r.away ? ' AWAY ' + r.away : '') + ' tris ' + r.trisA + '->' + r.trisB + ' near ' + r.near);
  console.log('  every polygon (name kind down up moved out away awayMax-mm tris near note | the worst away: x,z dE, drawn-terrainH before -> after mm):');
  for (const r of rows) console.log('    ' + [r.name, r.kind, f(r.dn), f(r.up), r.moved, r.out, r.away, f(r.awayMax), r.trisA + '->' + r.trisB, r.near, r.note || ''].join(' | ') + (r.awayAt ? ' | ' + r.awayAt[0].toFixed(1) + ',' + r.awayAt[1].toFixed(1) + ' dE ' + r.awayAt[2].toFixed(2) + ' ' + f(r.awayAt[3]) + ' -> ' + f(r.awayAt[4]) : ''));
} else { console.log('usage: node tools/_liftcut_delta.js dump <file> [off] | cmp <off> <on>'); process.exit(2); }
