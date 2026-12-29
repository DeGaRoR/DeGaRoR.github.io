#!/usr/bin/env node
// _bc7_check.js - GATE BC7 (HOUSE-BC7, Perf Lead 16 Dec 2026): THE HOUSES' WALLS COMPRESSED, AND THE SAME WALLS.
//
// Why: the 3 GB card's memory list. The town's wall and roof colours were raw RGBA8, 64 MB on Retro; bc7_enc.js makes them BC7 in
// the pack worker, a quarter. This gate reads the blocks back with a reader of its own (the format's published layout, not
// the compressor's code) and holds what the compressing may change.
//
//   1 every block is mode 6, the one the compressor writes, and reads back to its size
//   2 flat colours come back within 1 level (a paint: what shows as a tint on a plain wall)
//   3 smooth ramps within 2 levels on average, 8 at most (no banding steps)
//   4 a wall of boards (edges, grain): the colour's error, PSNR at least 38 dB, and an opaque map stays opaque
//   5 every mip to 1 x 1, each the 2 x 2 average of the one above
//   6 house_tarr.js's worker source, run as the worker runs it: the colours one buffer a mip, the layers in their order; the
//     normals and roughness raw, untouched
//   7 the stack packed again with new maps: only the new ones are compressed, and it is byte for byte the stack packed whole
//   8 the two-minute timer firing while a pack is in the worker (Perf Lead 21 Dec, joinBc7 threw on a soft Chrome): the join takes
//     the kept layers counted at the pack's start, so the stack is still whole; the old call (the live map, emptied) throws, the
//     row's control; and the page's packOff makes that snapshot before the worker and joins with it
//
//   node tools/_bc7_check.js
// Verdict contract: one final `GATE BC7: PASS|FAIL`, exit code to match.
'use strict';
const path = require('path'), fs = require('fs');
const { bc7Encode, bc7Chain } = require('../src/viewer/bc7_enc.js');
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok   ' : '  FAIL ') + m); if (!c) fails++; };

// ---- the reader: the block as one 128-bit number, low bit first
const WT = [0, 4, 9, 13, 17, 21, 26, 30, 34, 38, 43, 47, 51, 55, 60, 64];
function read(b, w, h, modes) {
  const out = new Uint8Array(w * h * 4), bw = Math.max(1, (w + 3) >> 2);
  for (let k = 0; k < b.length / 16; k++) {
    let v = 0n; for (let i = 15; i >= 0; i--) v = (v << 8n) | BigInt(b[k * 16 + i]);
    let at = 0; const bits = n => { const r = Number((v >> BigInt(at)) & ((1n << BigInt(n)) - 1n)); at += n; return r; };
    let mode = 0; while (mode < 8 && !bits(1)) mode++;
    modes[mode] = (modes[mode] || 0) + 1;
    const E = [[0, 0, 0, 0], [0, 0, 0, 0]], C = [], A = [];
    if (mode === 6) {
      for (let c = 0; c < 4; c++) for (let e = 0; e < 2; e++) E[e][c] = bits(7);
      for (let e = 0; e < 2; e++) { const p = bits(1); for (let c = 0; c < 4; c++) E[e][c] = E[e][c] * 2 + p; }
      for (let i = 0; i < 16; i++) C[i] = A[i] = WT[bits(i ? 4 : 3)];
    } else throw new Error('block ' + k + ' is mode ' + mode);
    if (at !== 128) throw new Error('block ' + k + ': ' + at + ' bits');
    for (let i = 0; i < 16; i++) { const x = (k % bw) * 4 + (i & 3), y = ((k / bw) | 0) * 4 + (i >> 2); if (x >= w || y >= h) continue;
      for (let c = 0; c < 4; c++) { const t = c < 3 ? C[i] : A[i]; out[(y * w + x) * 4 + c] = ((64 - t) * E[0][c] + t * E[1][c] + 32) >> 6; } }
  }
  return out;
}
const N = 128, make = f => { const p = new Uint8Array(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const c = f(x, y); for (let k = 0; k < 4; k++) p[(y * N + x) * 4 + k] = Math.max(0, Math.min(255, Math.round(c[k]))); } return p; };
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const psnr = (a, b, ch) => { let s = 0, n = 0; for (let i = 0; i < a.length; i += 4) for (const k of ch) { s += (a[i + k] - b[i + k]) ** 2; n++; } return s ? 10 * Math.log10(65025 * n / s) : 99; };
const modes = {}, trip = p => read(bc7Encode(p, N, N), N, N, modes);
try {
  { let worst = 0, cols = 0; for (let y = 0; y < 1; y++) { const p = make((x, y2) => { const b = (y2 >> 2) * 32 + (x >> 2); return [(b * 37) & 255, (b * 91 + 13) & 255, (b * 151 + 77) & 255, 255]; }), q = trip(p); cols = N * N / 16; for (let i = 0; i < p.length; i++) worst = Math.max(worst, Math.abs(p[i] - q[i])); }
    ok(worst <= 1, '2 ' + cols + ' flat blocks: at most ' + worst + ' level(s) off'); }
  { const p = make((x, y) => [x * 2, y * 2, (x + y), 255]), q = trip(p); let m = 0, s = 0; for (let i = 0; i < p.length; i++) { const d = Math.abs(p[i] - q[i]); m = Math.max(m, d); s += d; }
    ok(m <= 8 && s / p.length <= 2, '3 smooth ramps: ' + (s / p.length).toFixed(2) + ' levels off on average, ' + m + ' at most'); }
  { const p = make((x, y) => { const b = (y % 22) < 2 ? 0.45 : 1, g = 0.9 + 0.1 * Math.sin(x * 0.31 + Math.sin(y * 0.7) * 3) + (rnd() - 0.5) * 0.06, t = 1 + 0.12 * Math.sin(Math.floor(y / 22) * 2.4); return [178 * b * g * t, 152 * b * g, 121 * b * g, 255]; }), q = trip(p), d = psnr(p, q, [0, 1, 2]);
    ok(d >= 38 && q.every((v, i) => (i & 3) !== 3 || v === 255), '4 painted boards: ' + d.toFixed(1) + ' dB, no alpha lost'); }
  ok(Object.keys(modes).every(m => m === '6') && modes[6] > 0, '1 the blocks read back, ' + modes[6] + ' of mode 6');
  { const p = make((x, y) => [x * 2, 255 - x * 2, 90, 255]), L = bc7Chain(p, N, N).levels; let bad = 0, prev = p, w = N;
    L.forEach((l, i) => { const q = read(l.data, l.width, l.height, {}); if (l.width !== Math.max(1, N >> i) || l.data.length !== Math.max(1, (l.width + 3) >> 2) * Math.max(1, (l.height + 3) >> 2) * 16) bad++;
      if (i) { const d = new Uint8Array(l.width * l.height * 4); for (let y = 0; y < l.height; y++) for (let x = 0; x < l.width; x++) for (let k = 0; k < 4; k++) d[(y * l.width + x) * 4 + k] = (prev[(y * 2 * w + x * 2) * 4 + k] + prev[(y * 2 * w + x * 2 + 1) * 4 + k] + prev[((y * 2 + 1) * w + x * 2) * 4 + k] + prev[((y * 2 + 1) * w + x * 2 + 1) * 4 + k] + 2) >> 2;
        for (let j = 0; j < d.length; j++) if (Math.abs(d[j] - q[j]) > 6) bad++; prev = d; w = l.width; } });
    ok(L.length === Math.log2(N) + 1 && !bad, '5 ' + L.length + ' mips to ' + L[L.length - 1].width + ' x ' + L[L.length - 1].height + ', each the average of the one above (' + bad + ' off)'); }
  { global.window = { BC7: { bc7Encode, bc7Chain } }; const src = fs.readFileSync(path.join(__dirname, '../src/viewer/house_tarr.js'), 'utf8');
    const T = new Function('window', 'module', src + '\nreturn typeof HOUSE_TARR !== "undefined" ? HOUSE_TARR : module.exports;')(global.window, { exports: {} });
    const sent = [], cv = class { getContext() { return { setTransform() {}, clearRect() {}, drawImage() {}, getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) }; } };
    const g = { onmessage: null }, W = T.PACK_WORKER_SRC ? T.PACK_WORKER_SRC() : '';
    new Function('self', 'OffscreenCanvas', 'createImageBitmap', 'postMessage', 'performance', 'var onmessage;\n' + W + '\nself.onmessage = onmessage;')(g, cv, () => null, (m, t) => sent.push([m, t]), performance);
    { const P = 16, D = [[200, 100, 50], [10, 20, 30], [5, 5, 5], [90, 40, 250]].map(c => { const p = new Uint8Array(P * P * 4); for (let i = 0; i < p.length; i += 4) { p[i] = c[0] + (i % 7); p[i + 1] = c[1]; p[i + 2] = c[2]; p[i + 3] = 255; } return p; });
      const im = D.map((d, i) => ({ i })), cat = I => { const o = new Uint8Array(P * P * 4 * Math.max(1, I.length)); I.forEach((x, k) => o.set(D[x.i], k * P * P * 4)); return o; };
      let done = 0; const pk = I => { done += I.length; return T.packBc7(P, cat(I), Math.max(1, I.length), bc7Chain); }, keep = new Map(), step = A => { const fr = A.filter(x => !keep.has(x)); return T.joinBc7(A, keep, fr, pk(fr)); };
      const A1 = [im[0], im[1]], A2 = [im[0], im[1], im[2], im[3]], A3 = [im[3], im[0], im[2]], same = (a, A) => { const b = T.packBc7(P, cat(A), A.length, bc7Chain); return a.length === b.length && a.every((l, k) => l.width === b[k].width && Buffer.compare(Buffer.from(l.data), Buffer.from(b[k].data)) === 0); };
      const a1 = same(step(A1), A1), a2 = same(step(A2), A2), a3 = same(step(A3), A3);
      ok(a1 && a2 && a3 && done === 4, '7 packed three times over (2, 4 and 3 maps in another order): the whole stack each time, ' + done + ' layers compressed for ' + im.length + ' maps');
      { const KEEP = new Map(); step(A1); keep.forEach((v, x) => KEEP.set(x, v));   // KEEP after a first pack of im0, im1
        const A = [im[1], im[2], im[0]], kept = new Map(); A.forEach(x => { const v = KEEP.get(x); if (v) kept.set(x, v); });
        const fr = A.filter(x => !kept.has(x)), mips = pk(fr); KEEP.clear();   // the timer fires while the pack is in the worker
        let j = null, err = ''; try { j = T.joinBc7(A, kept, fr, mips); kept.forEach((v, x) => KEEP.set(x, v)); } catch (e) { err = e.message; }
        const K2 = new Map(); step(A1); keep.forEach((v, x) => K2.set(x, v)); const fr2 = A.filter(x => !K2.has(x)), m2 = pk(fr2); K2.clear();
        let old = ''; try { T.joinBc7(A, K2, fr2, m2); } catch (e) { old = e.message; }
        const src8 = src.slice(src.indexOf('function packOff'), src.indexOf('function packOff') + 12000), iS = src8.indexOf('kept.set(x, v)'), iP = src8.indexOf('w.postMessage'), iJ = src8.indexOf('joinBc7(A, kept, freshA');
        ok(!!j && !err && same(j, A) && KEEP.size === 3 && /map/.test(old) && iS > 0 && iS < iP && iJ > iP && src8.indexOf('joinBc7(A, KEEP') < 0,
          '8 the timer fires mid-pack: the stack ' + (j && same(j, A) ? 'whole, byte for byte' : 'WRONG (' + err + ')') + ', ' + KEEP.size + ' layers kept after; the old call on the emptied map: ' + (old || 'no throw (the control did not bite)') +
          '; packOff snapshots before the worker and joins with it: ' + (iS > 0 && iS < iP && iJ > iP && src8.indexOf('joinBc7(A, KEEP') < 0)); } }
    const run = g.onmessage({ data: { px: 16, bc7: true, A: [[200, 100, 50], [10, 20, 30], [5, 5, 5]], N: [[null, [90, 90, 90]]] } });
    run.then(() => { const m = sent[0] && sent[0][0] || {}, a = m.dA && m.dA.mips, n = m.dN;
      const L = a && read(a[0].data.subarray(256, 512), 16, 16, {}), R = n;
      ok(!!a && !!n && a.length === 5 && a[0].data.length === 3 * 256 && a[4].data.length === 3 * 16 && Math.abs(L[0] - 10) <= 1 && Math.abs(L[2] - 30) <= 1 && n.length === 1024 && R[3] === 90 && R[2] === 255 && sent[0][1].length === 6,
        '6 the worker\'s own source packs ' + (a ? a.length + ' mips of ' + a[0].data.length / 256 + ' layers, in their order, the normals raw' : 'nothing: ' + JSON.stringify(m).slice(0, 200))); end(); }, e => { ok(false, '6 the worker\'s source threw: ' + (e && e.message)); end(); }); }
} catch (e) { ok(false, 'threw: ' + (e && e.stack || e)); end(); }
function end() { console.log('GATE BC7: ' + (fails ? 'FAIL' : 'PASS')); process.exit(fails ? 1 : 0); }
