// ===========================================================================
// TERRAIN CODEC — the asset format (futureDesigns/WORLD-V2.md §9).
// ===========================================================================
// Encode and decode live in ONE file because a format with a writer and no
// reader is a format nobody has verified. `roundTrip()` at the bottom is what
// GATE TERRAIN will grow out of.
//
// THE SHAPE
//
//   header      JSON — bounds, patch size, depth range, quantisation, counts
//   topology    one bit per node in PREORDER: 1 = internal, 0 = leaf.
//               40 000 nodes is 5 KB. The tree's shape is essentially free.
//   patches     preorder, same walk, EVERY node (leaves and ancestors — the
//               renderer needs ancestors for distance LOD, WORLD-V2 §3.1)
//
// WHY HEIGHTS COMPRESS THE WAY THEY DO. Raw int16 through gzip does badly:
// gzip matches byte strings and a height field has no repeated bytes, only
// smooth numeric structure. So each patch is quantised, then run through a
// 2D GRADIENT PREDICTOR (left + up − upleft, the plane through the three
// known neighbours), then zigzagged and varint-coded. On smooth ground the
// residual is almost always 0 or ±1, which varint writes in one byte and gzip
// then collapses. That is where the factor comes from — not from gzip.
//
// QUANTISATION FOLLOWS DEPTH, and this is not an optimisation — the first
// version was WRONG. One global scale over the whole asset stored every patch
// to the same 8.7 mm, including patches 47 m across that the baker had already
// declared may be 4 m out. That is nine bits of noise per sample, and the
// predictor then had to encode the noise.
//
//     step(d) = cell(d) / 256
//
// so a 47 m cell is kept to 18 cm and a 0.7 m runway cell to 3 mm. Precision
// tracks the detail the patch is actually carrying, automatically, and a strip
// zone gets its accuracy from its DEPTH rather than from a special case.
// Measured effect: see the baker's report.
//
// KNOWN NEXT LEVER, deliberately not taken: a child's even samples ARE its
// parent's, so a child could be predicted from the upsampled parent. Worth
// trying once this baseline is measured; an optimisation adopted before its
// baseline is a guess.
// ===========================================================================
'use strict';
// NODE AND BROWSER, one file. The baker gunzips with zlib; the bench uses the
// platform's own DecompressionStream. So the COMPRESSION is each environment's
// business and `decodeRaw` — which is the actual format — knows nothing about
// it. A codec that could only be read by the tool that wrote it would be a
// format nobody can look at.
// IN THE CORE (2026-09-14, W2): one global, TERRAIN_CODEC, wrapped so its
// names cannot collide with the bundle's (32_hydro's API/G/D2R once did).
// tools/terrain_codec.js is a shim that requires this file.
var TERRAIN_CODEC = (function () {
const zlib = (typeof require === 'function' && typeof window === 'undefined')
  ? require('zlib') : null;

const MAGIC = 'FDTQ1';                        // flyDiy terrain quadtree, v1

// ---- varint + zigzag ------------------------------------------------------
const zig = n => (n << 1) ^ (n >> 31);
const unzig = n => (n >>> 1) ^ -(n & 1);

class ByteOut {                                  // encode side: node only
  constructor() { this.b = Buffer.alloc(1 << 16); this.n = 0; }
  _room(k) {
    if (this.n + k <= this.b.length) return;
    const big = Buffer.alloc(Math.max(this.b.length * 2, this.n + k));
    this.b.copy(big, 0, 0, this.n); this.b = big;
  }
  varint(v) {
    this._room(5);
    while (v >= 0x80) { this.b[this.n++] = (v & 0x7f) | 0x80; v >>>= 7; }
    this.b[this.n++] = v;
  }
  bytes() { return this.b.subarray(0, this.n); }
}
class ByteIn {
  constructor(b) { this.b = b; this.n = 0; }
  varint() {
    let v = 0, s = 0, c;
    do { c = this.b[this.n++]; v |= (c & 0x7f) << s; s += 7; } while (c & 0x80);
    return v >>> 0;
  }
}

// ---- the 2D gradient predictor -------------------------------------------
// pred(i,j) = left + up - upleft, degenerating sensibly on the first row and
// column. It is the cheapest predictor that understands that terrain is a
// surface rather than a sequence.
function predict(q, N, i, j) {
  const at = (a, b) => q[b * N + a];
  if (i > 0 && j > 0) return at(i - 1, j) + at(i, j - 1) - at(i - 1, j - 1);
  if (i > 0) return at(i - 1, j);
  if (j > 0) return at(i, j - 1);
  return 0;
}

// ===========================================================================
// ENCODE
// ===========================================================================
function encode(root, meta) {
  const N = meta.patch + 1;

  // preorder walk, once, so topology and payload cannot disagree about order
  const nodes = [];
  (function walk(n) { nodes.push(n); if (n.kids) n.kids.forEach(walk); })(root);

  // quantisation over the WHOLE asset: one scale, so a patch's numbers mean
  // the same thing wherever it sits in the tree
  let hMin = Infinity, hMax = -Infinity;
  for (const n of nodes) {
    if (!n.h) continue;
    for (let k = 0; k < n.h.length; k++) {
      const v = n.h[k];
      if (v < hMin) hMin = v;
      if (v > hMax) hMax = v;
    }
  }
  // one BASE step, scaled per depth below
  const step0 = (meta.side / meta.patch) / 256;      // depth 0's cell / 256
  const stepAt = d => step0 / (1 << d);

  // topology: one bit per node, preorder, MSB-first within each byte
  const topo = Buffer.alloc((nodes.length + 7) >> 3);
  nodes.forEach((n, i) => { if (n.kids) topo[i >> 3] |= 0x80 >> (i & 7); });

  // payload
  const out = new ByteOut();
  const q = new Int32Array(N * N);
  for (const n of nodes) {
    if (!n.h) { // a node the balancer split without sampling — must not happen
      throw new Error(`node ${n.d}:${n.ix}:${n.iz} has no height grid`);
    }
    const sc = stepAt(n.d);
    for (let k = 0; k < N * N; k++) q[k] = Math.round((n.h[k] - hMin) / sc);
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++)
        out.varint(zig(q[j * N + i] - predict(q, N, i, j)));
  }

  const header = {
    magic: MAGIC,
    bounds: meta.bounds, side: meta.side,
    patch: meta.patch, minDepth: meta.minDepth, maxDepth: meta.maxDepth,
    eps: meta.eps, source: meta.source,
    hMin, step0, nodes: nodes.length,
    leaves: nodes.filter(n => !n.kids).length,
  };
  return {
    header,
    topology: topo,
    payload: zlib.gzipSync(out.bytes(), { level: 9 }),
    rawPayloadBytes: out.n,
  };
}

// ===========================================================================
// DECODE
// ===========================================================================
function decode(header, topology, payloadGz) {
  if (!zlib) throw new Error('decode() is node-only; the browser calls ' +
    'decodeRaw() after its own DecompressionStream');
  return decodeRaw(header, topology, zlib.gunzipSync(payloadGz));
}

// THE FORMAT ITSELF. Takes already-decompressed bytes, so it is identical in
// both environments and is what GATE TERRAIN exercises.
// A NODE KEEPS ITS QUANTISED SAMPLES (AS1, G905): { q: Int32Array, sc, h0 }, a
// height being h0 + q[k] * sc - the very expression the Float64Array held
// (hMin + q * step(d)), so every reader gets the SAME double, bit for bit, at
// half the bytes (238 -> 119 MiB for Jolene's two trees, internal nodes
// included). Read a node with hAt(n, k), or heights(n) for a transient
// Float64Array of the patch (the far terrain's mesher).
function decodeRaw(header, topology, raw) {
  const N = header.patch + 1;
  const inp = new ByteIn(raw);
  const bit = i => (topology[i >> 3] >> (7 - (i & 7))) & 1;
  const stepAt = d => header.step0 / (1 << d);
  const h0 = header.hMin;

  let idx = 0;
  const read = () => {
    const q = new Int32Array(N * N);        // the predictor reads only this patch's earlier samples
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++)
        q[j * N + i] = unzig(inp.varint()) + predict(q, N, i, j);
    return q;
  };
  const build = (d, ix, iz) => {
    const internal = bit(idx++);
    const q = read();                       // payload order is the walk order
    const n = { d, ix, iz, q, sc: stepAt(d), h0, kids: null };
    if (internal) n.kids = [
      build(d + 1, ix * 2,     iz * 2),
      build(d + 1, ix * 2 + 1, iz * 2),
      build(d + 1, ix * 2,     iz * 2 + 1),
      build(d + 1, ix * 2 + 1, iz * 2 + 1),
    ];
    return n;
  };
  return build(0, 0, 0);
}
// a node's height at sample k (row-major, (patch+1)^2), and the whole patch as
// doubles; a node from the baker (n.h, no q) reads as it is
const hAt = (n, k) => (n.q ? n.h0 + n.q[k] * n.sc : n.h[k]);
function heights(n) {
  if (!n.q) return n.h;
  const q = n.q, sc = n.sc, h0 = n.h0, h = new Float64Array(q.length);
  for (let k = 0; k < q.length; k++) h[k] = h0 + q[k] * sc;
  return h;
}

// ===========================================================================
// SAMPLE — descend to the deepest leaf covering (x, z), bilinear within it.
// This is what `terrainH` becomes (WORLD-V2 §5), and it is the reason the
// codec is one file: the reader is not a debug tool, it is the runtime.
// ===========================================================================
function sampler(root, header) {
  const { x0, z0 } = header.bounds, S = header.side, P = header.patch, N = P + 1;
  return function terrainH(x, z) {
    let n = root;
    for (;;) {
      if (!n.kids) break;
      const s = S / (1 << (n.d + 1));
      const cx = (x - x0) >= (n.ix * 2 + 1) * s ? 1 : 0;
      const cz = (z - z0) >= (n.iz * 2 + 1) * s ? 1 : 0;
      n = n.kids[cz * 2 + cx];
    }
    const s = S / (1 << n.d);
    const u = ((x - x0) - n.ix * s) / s * P;
    const v = ((z - z0) - n.iz * s) / s * P;
    const i = Math.max(0, Math.min(P - 1, Math.floor(u)));
    const j = Math.max(0, Math.min(P - 1, Math.floor(v)));
    const fu = u - i, fv = v - j, k = j * N + i;
    let a, b, c, d;
    if (n.q) { const q = n.q, sc = n.sc, h0 = n.h0;
      a = h0 + q[k] * sc; b = h0 + q[k + 1] * sc; c = h0 + q[k + N] * sc; d = h0 + q[k + N + 1] * sc; }
    else { const h = n.h; a = h[k]; b = h[k + 1]; c = h[k + N]; d = h[k + N + 1]; }
    return (a * (1 - fu) + b * fu) * (1 - fv) + (c * (1 - fu) + d * fu) * fv;
  };
}

// THE GROUND'S CEILING OVER A RECTANGLE (PHYSICS PERF, 2026-09-24) — an upper
// bound of sampler() over [ax, bx] x [az, bz], and an exact one up to a cell:
// a bilinear patch never exceeds its highest corner, so the ceiling is the
// highest vertex of every leaf cell the rectangle touches (one cell of slack
// each side for the sampler's own rounding at a cell edge). The mesh is NOT
// continuous - a coarse leaf beside a fine one steps by up to 2 m along their
// edge on Jolene - which is why the solver's ground skip reads a ceiling and
// not a slope bound. Outside the root the sampler extrapolates: Infinity.
// SURF-COST 2 (* Engines · heat, 28 Dec: the 1060's taxi at HOME s20-25, where the solver's skip let go of no node - half
// of every node read the ground each substep): THE CEILING TO THE CELL'S OWN SUB-RECTANGLE. On a coarse leaf (a 32 m cell
// on a slope) the highest vertex of every touched cell, a cell of slack each side, stood a metre and more over the box. A
// bilinear patch a + b u + c v + d u v is linear in u at a fixed v and in v at a fixed u, so over an axis-aligned
// sub-rectangle of its cell it never exceeds the highest of that sub-rectangle's four corners: the ceiling is that, cell
// by cell, over the rectangle grown by MR_GROW (a point the sampler's rounding sends to a neighbouring cell or leaf is in
// it), each corner's value plus MR_EPS (the sampler's own float rounding, ~1e-13 m, a million times over). Still a TRUE
// upper bound - never under the ground a point of the rectangle reads - so the skip still lets go only of nodes the
// ground pass would have let go (GROUND-CEIL): the flight is the same to the bit; it is only lower, never higher, than the
// old ceiling (the corners lie in the old one's cells). ?maxrect=old / FLYDIY_MAXRECT=old: the old ceiling (A/B checks).
const MR_GROW = 1e-6, MR_EPS = 1e-6;
// SURF-COST 2 (28 Dec, surfid-4c: a burst airframe's parts a kilometre apart - the solver's box over every node - cost the
// cell walk 20-250 ms a frame, the old walk's vertices too): A NODE THE RECTANGLE COVERS WHOLE answers its highest vertex,
// kept per node (a WeakMap: the decoded tree is never written after decode). Still a TRUE bound (a bilinear patch never
// exceeds its highest vertex; the sampler's rounding is MR_EPS's) and never over the old ceiling (which held every vertex of a
// covered leaf); over a covered leaf it is the cell walk's own answer (each cell whole: its corners are its vertices), but for
// the float rounding of a box edge laid exactly on the node's edge. GROUND-CEIL's skip on a true bound: the same flight
const MR_NODEMAX = new WeakMap();
function nodeMaxH(n, N) {
  let m = MR_NODEMAX.get(n); if (m !== undefined) return m;
  m = -Infinity;
  if (n.kids) { for (let k = 0; k < 4; k++) { const v = nodeMaxH(n.kids[k], N); if (v > m) m = v; } }
  else { const L = N * N; for (let k = 0; k < L; k++) { const v = hAt(n, k); if (v > m) m = v; } }
  MR_NODEMAX.set(n, m); return m;
}
const maxRectOld = (typeof location !== 'undefined' && /[?&]maxrect=old(?:&|$)/.test(location.search || ''))
  || (typeof process !== 'undefined' && !!process.env && process.env.FLYDIY_MAXRECT === 'old');
function maxRect(root, header, ax, az, bx, bz) {
  const { x0, z0 } = header.bounds, S = header.side, P = header.patch, N = P + 1;
  if (!(ax >= x0 && az >= z0 && bx <= x0 + S && bz <= z0 + S)) return Infinity;
  let m = -Infinity;
  const cl = v => (v < 0 ? 0 : v > P - 1 ? P - 1 : v);
  if (maxRectOld) {
    (function walk(n) {
      const s = S / (1 << n.d), nx = x0 + n.ix * s, nz = z0 + n.iz * s;
      if (bx < nx || ax > nx + s || bz < nz || az > nz + s) return;
      if (n.kids) { for (let k = 0; k < 4; k++) walk(n.kids[k]); return; }
      const c = s / P;
      const i0 = cl(Math.floor((ax - nx) / c) - 1), i1 = cl(Math.floor((bx - nx) / c) + 1) + 1;
      const j0 = cl(Math.floor((az - nz) / c) - 1), j1 = cl(Math.floor((bz - nz) / c) + 1) + 1;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const v = hAt(n, j * N + i); if (v > m) m = v; }
    })(root);
    return m;
  }
  const gx0 = ax - MR_GROW, gx1 = bx + MR_GROW, gz0 = az - MR_GROW, gz1 = bz + MR_GROW;
  (function walk(n) {
    const s = S / (1 << n.d), nx = x0 + n.ix * s, nz = z0 + n.iz * s;
    if (gx1 < nx || gx0 > nx + s || gz1 < nz || gz0 > nz + s) return;
    if (gx0 <= nx && gx1 >= nx + s && gz0 <= nz && gz1 >= nz + s) { const v = nodeMaxH(n, N); if (v > m) m = v; return; }   // (covered whole)
    if (n.kids) { for (let k = 0; k < 4; k++) walk(n.kids[k]); return; }
    const c = s / P;
    // the rectangle clipped to the leaf, in the leaf's cell units (0..P)
    const u0 = Math.max(0, (gx0 - nx) / c), u1 = Math.min(P, (gx1 - nx) / c);
    const v0 = Math.max(0, (gz0 - nz) / c), v1 = Math.min(P, (gz1 - nz) / c);
    const i0 = cl(Math.floor(u0)), i1 = cl(Math.floor(u1)), j0 = cl(Math.floor(v0)), j1 = cl(Math.floor(v1));
    for (let j = j0; j <= j1; j++) {
      const fv0 = Math.max(0, Math.min(1, v0 - j)), fv1 = Math.max(0, Math.min(1, v1 - j));
      for (let i = i0; i <= i1; i++) {
        const k = j * N + i, a = hAt(n, k), b = hAt(n, k + 1), cc = hAt(n, k + N), d = hAt(n, k + N + 1);
        const fu0 = Math.max(0, Math.min(1, u0 - i)), fu1 = Math.max(0, Math.min(1, u1 - i));
        // (the four corners, unrolled: no array a cell)
        const e0 = a * (1 - fu0) + b * fu0, e1 = a * (1 - fu1) + b * fu1, f0 = cc * (1 - fu0) + d * fu0, f1 = cc * (1 - fu1) + d * fu1;
        let h = e0 * (1 - fv0) + f0 * fv0; if (h > m) m = h;
        h = e1 * (1 - fv0) + f1 * fv0; if (h > m) m = h;
        h = e0 * (1 - fv1) + f0 * fv1; if (h > m) m = h;
        h = e1 * (1 - fv1) + f1 * fv1; if (h > m) m = h;
      }
    }
  })(root);
  return m === -Infinity ? m : m + MR_EPS;
}

// ===========================================================================
// ROUND TRIP — the seed of GATE TERRAIN. Encode, decode, and compare the
// decoded sampler against the ORIGINAL tree at deterministic probe points.
// The error must not exceed the quantisation step; anything more is a codec
// bug wearing a rounding error's clothes.
// ===========================================================================
function roundTrip(root, meta, probes = 4096) {
  const enc = encode(root, meta);
  const dec = decode(enc.header, enc.topology, enc.payload);
  const fA = sampler(root, enc.header), fB = sampler(dec, enc.header);
  const { x0, z0 } = meta.bounds, S = meta.side;
  let worst = 0;
  let s = 12345;
  const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  for (let k = 0; k < probes; k++) {
    const x = x0 + rnd() * S, z = z0 + rnd() * S;
    const e = Math.abs(fA(x, z) - fB(x, z));
    if (e > worst) worst = e;
  }
  // the tolerance is the step of the SHALLOWEST leaf, because that is the
  // coarsest quantisation any probe can land in
  let shallowest = Infinity;
  (function w(n) { if (n.kids) n.kids.forEach(w); else shallowest = Math.min(shallowest, n.d); })(root);
  const step = enc.header.step0 / (1 << shallowest);
  return { worst, step, ok: worst <= step * 1.5, enc };
}

return { encode, decode, decodeRaw, hAt, heights, sampler, maxRect, roundTrip, MAGIC };
})();
if (typeof module !== 'undefined' && module.exports && !module.exports.makeWorld) module.exports = TERRAIN_CODEC;
