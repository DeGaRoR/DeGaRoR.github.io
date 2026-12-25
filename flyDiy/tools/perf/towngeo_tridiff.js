// towngeo_tridiff.js <A.tri.bin> <B.tri.bin> <pos.bin>: two sides' triangles of one mesh (towngeo_ab --list dumps, Uint32 triples,
// each turned to start at its smallest index, winding kept) over the same vertex array (Float32 x,y,z - identical on both
// sides, fpdiff said so). Says: how many triangles each side has that the other lacks; how many of those pair into a QUAD
// whose diagonal flipped (A joins a-b, B joins c-d over the same four vertices), and the height difference each flip makes
// at the quad's centre, |mid(a,b) - mid(c,d)| (the largest, the median, how many over 1 / 5 / 10 mm); the rest unpaired.
const fs = require('fs');
const rd = (f, T) => { const b = fs.readFileSync(f); return new T(b.buffer, b.byteOffset, b.byteLength / T.BYTES_PER_ELEMENT); };
const A = rd(process.argv[2], Uint32Array), B = rd(process.argv[3], Uint32Array), P = rd(process.argv[4], Float32Array);
const key = (t, i) => t[i] + ',' + t[i + 1] + ',' + t[i + 2];
const count = t => { const m = new Map(); for (let i = 0; i < t.length; i += 3) { const k = key(t, i); m.set(k, (m.get(k) || 0) + 1); } return m; };
const ma = count(A), mb = count(B);
const only = (x, y) => { const out = []; for (const [k, n] of x) { const d = n - (y.get(k) || 0); for (let j = 0; j < d; j++) out.push(k.split(',').map(Number)); } return out; };
const oa = only(ma, mb), ob = only(mb, ma);
console.log('triangles A ' + A.length / 3 + ', B ' + B.length / 3 + '; only in A ' + oa.length + ', only in B ' + ob.length);
// quads: two A-only triangles sharing an edge a-b (opposites c, d), and B holding c-d as an edge of its own only-triangles
const ek = (u, v) => u < v ? u + '_' + v : v + '_' + u;
const edges = list => { const m = new Map(); list.forEach((t, i) => { for (let e = 0; e < 3; e++) { const k = ek(t[e], t[(e + 1) % 3]); (m.get(k) || m.set(k, []).get(k)).push(i); } }); return m; };
const EA = edges(oa), EB = edges(ob), used = new Set(), dh = [];
for (const [k, ts] of EA) {
  if (ts.length !== 2 || used.has(ts[0]) || used.has(ts[1])) continue;
  const [a, b] = k.split('_').map(Number), opp = t => t.find(v => v !== a && v !== b);
  const c = opp(oa[ts[0]]), d = opp(oa[ts[1]]);
  if (c == null || d == null || !EB.has(ek(c, d))) continue;
  used.add(ts[0]); used.add(ts[1]);
  const y = i => P[i * 3 + 1];
  dh.push(Math.abs((y(a) + y(b)) / 2 - (y(c) + y(d)) / 2));
}
dh.sort((x, y) => x - y);
const q = f => dh.length ? dh[Math.min(dh.length - 1, Math.floor(f * dh.length))] : 0;
console.log('flipped quads ' + dh.length + ' (' + 2 * dh.length + ' of A\'s ' + oa.length + ' A-only triangles); unpaired A-only ' + (oa.length - 2 * dh.length));
if (dh.length) console.log('height difference at a flipped quad\'s centre: max ' + (1000 * dh[dh.length - 1]).toFixed(2) + ' mm, median ' + (1000 * q(0.5)).toFixed(3) + ' mm, p99 ' + (1000 * q(0.99)).toFixed(2) + ' mm; over 1 mm ' + dh.filter(v => v > 0.001).length + ', over 5 mm ' + dh.filter(v => v > 0.005).length + ', over 10 mm ' + dh.filter(v => v > 0.01).length);
if (!oa.length && !ob.length) console.log('THE SAME TRIANGLES: only their order differs');
