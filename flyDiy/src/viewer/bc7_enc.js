// bc7_enc.js - A SMALL BC7 COMPRESSOR FOR THE PACK WORKERS (Perf Lead, 16 Dec 2026: the 3 GB card's memory list).
// The town's wall and roof colours (house_tarr.js) were kept as raw RGBA8, 64 MB on Retro. BC7 is a byte a texel - a quarter -
// and every desktop GPU since 2010 samples it (EXT_texture_compression_bptc). The arrays are packed in the browser, in a
// worker, from maps chosen at run time, so the compressing has to happen there too: no new file, no download. ONE of BC7's
// eight modes: 6, a line through the block's RGBA in 16 steps. On the house maps the colours come back at 37-59 dB. NOT FOR
// NORMAL MAPS: a direction and a roughness do not lie on one line, and the same maps' normals came back 2-5 degrees off (boards,
// shingles, end grain; mode 5 tried as well), so house_tarr.js keeps those raw. GATE BC7 reads the blocks back.
//
//   bc7Encode(src, w, h)  -> Uint8Array(w/4 * h/4 * 16)    src: RGBA8, w and h multiples of 4 (or 1 / 2: padded by repeating)
//   bc7Chain(src, w, h)   -> { levels: [{ data, width, height }] }   every mip to 1 x 1: a 2 x 2 average of the bytes, as the GPU's own
// SELF-CONTAINED (no outside names): house_tarr.js pastes their text into its worker.
'use strict';
function bc7Encode(src, w, h) {
  const bw = Math.max(1, (w + 3) >> 2), bh = Math.max(1, (h + 3) >> 2), out = new Uint8Array(bw * bh * 16);
  const W4 = [0, 4, 9, 13, 17, 21, 26, 30, 34, 38, 43, 47, 51, 55, 60, 64];
  const px = new Float64Array(64), lo = new Float64Array(4), hi = new Float64Array(4), mean = new Float64Array(4), ax = new Float64Array(4), t = new Float64Array(4), cov = new Float64Array(16);
  const e0 = new Int32Array(4), e1 = new Int32Array(4), idx = new Uint8Array(16), bi = new Uint8Array(16), be0 = new Int32Array(4), be1 = new Int32Array(4);
  const pal = new Float64Array(64);
  let P = 0, O = 0;                                                    // the bit writer: the block's first byte, the bit
  const put = (v, n) => { for (let i = 0; i < n; i++, O++) if ((v >> i) & 1) out[P + (O >> 3)] |= 1 << (O & 7); };
  // the line through the block's first nc channels: mean + axis, the ends at the furthest texels' projections
  const line = nc => {
    for (let c = 0; c < nc; c++) { let s = 0; for (let i = 0; i < 16; i++) s += px[i * 4 + c]; mean[c] = s / 16; }
    cov.fill(0);
    for (let i = 0; i < 16; i++) for (let a = 0; a < nc; a++) { const da = px[i * 4 + a] - mean[a]; for (let b = a; b < nc; b++) cov[a * 4 + b] += da * (px[i * 4 + b] - mean[b]); }
    for (let a = 1; a < nc; a++) for (let b = 0; b < a; b++) cov[a * 4 + b] = cov[b * 4 + a];
    let m = 0; for (let a = 1; a < nc; a++) if (cov[a * 5] > cov[m * 5]) m = a;
    for (let a = 0; a < nc; a++) ax[a] = cov[m * 4 + a];
    for (let k = 0; k < 4; k++) { let n = 0; for (let a = 0; a < nc; a++) { let s = 0; for (let b = 0; b < nc; b++) s += cov[a * 4 + b] * ax[b]; t[a] = s; n = Math.max(n, Math.abs(s)); }
      if (n < 1e-9) { for (let a = 0; a < nc; a++) ax[a] = 0; break; } for (let a = 0; a < nc; a++) ax[a] = t[a] / n; }
    let n = 0; for (let a = 0; a < nc; a++) n += ax[a] * ax[a]; n = n > 0 ? 1 / Math.sqrt(n) : 0;
    let p0 = Infinity, p1 = -Infinity;
    for (let i = 0; i < 16; i++) { let s = 0; for (let a = 0; a < nc; a++) s += (px[i * 4 + a] - mean[a]) * ax[a] * n; if (s < p0) p0 = s; if (s > p1) p1 = s; }
    for (let a = 0; a < nc; a++) { lo[a] = mean[a] + ax[a] * n * p0; hi[a] = mean[a] + ax[a] * n * p1; }
  };
  // the ends again, by least squares over the steps chosen
  const refit = (nc, id, Wt) => {
    let aa = 0, ab = 0, bb = 0; for (let i = 0; i < 16; i++) { const f = Wt[id[i]] / 64, g = 1 - f; aa += g * g; ab += g * f; bb += f * f; }
    const det = aa * bb - ab * ab; if (det < 1e-6) return false;
    for (let c = 0; c < nc; c++) { let x = 0, y = 0; for (let i = 0; i < 16; i++) { const f = Wt[id[i]] / 64; x += (1 - f) * px[i * 4 + c]; y += f * px[i * 4 + c]; }
      lo[c] = Math.max(0, Math.min(255, (bb * x - ab * y) / det)); hi[c] = Math.max(0, Math.min(255, (aa * y - ab * x) / det)); }
    return true;
  };
  // the step nearest each texel along the palette's own line (walked one step either way: the rounding moves the ends)
  const pick = (nc, a, b, Wt, id) => {
    const N = Wt.length; let dd = 0; for (let c = 0; c < nc; c++) dd += (b[c] - a[c]) * (b[c] - a[c]);
    for (let k = 0; k < N; k++) for (let c = 0; c < nc; c++) pal[k * 4 + c] = ((64 - Wt[k]) * a[c] + Wt[k] * b[c] + 32) >> 6;
    let err = 0;
    for (let i = 0; i < 16; i++) {
      let s = 0; if (dd > 0) { for (let c = 0; c < nc; c++) s += (px[i * 4 + c] - a[c]) * (b[c] - a[c]); s /= dd; }
      let k = Math.round(s * (N - 1)); k = k < 0 ? 0 : k > N - 1 ? N - 1 : k;
      let bd = Infinity, bk = k;
      for (let q = k - 1; q <= k + 1; q++) { if (q < 0 || q >= N) continue; let d = 0; for (let c = 0; c < nc; c++) { const v = px[i * 4 + c] - pal[q * 4 + c]; d += v * v; } if (d < bd) { bd = d; bk = q; } }
      id[i] = bk; err += bd;
    }
    return err;
  };
  // mode 6's ends: 7 bits a channel and one shared low bit an end, the one that misses least (an opaque end
  // stays 255: the low bit 1)
  const snap7p = (v, e) => { let bd = Infinity, bp = 0; for (let p = v[3] >= 254.5 ? 1 : 0; p < 2; p++) { let d = 0; for (let c = 0; c < 4; c++) { let q = Math.round((v[c] - p) / 2); q = q < 0 ? 0 : q > 127 ? 127 : q; const x = q * 2 + p - v[c]; d += x * x; } if (d < bd) { bd = d; bp = p; } }
    for (let c = 0; c < 4; c++) { let q = Math.round((v[c] - bp) / 2); e[c] = (q < 0 ? 0 : q > 127 ? 127 : q) * 2 + bp; } };
  for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) {
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const o = (Math.min(h - 1, by * 4 + y) * w + Math.min(w - 1, bx * 4 + x)) * 4, p = (y * 4 + x) * 4;
      px[p] = src[o]; px[p + 1] = src[o + 1]; px[p + 2] = src[o + 2]; px[p + 3] = src[o + 3]; }
    P = (by * bw + bx) * 16; O = 0;
    line(4); let best = Infinity;
    for (let k = 0; k < 2; k++) { snap7p(lo, e0); snap7p(hi, e1); const er = pick(4, e0, e1, W4, idx); if (er < best) { best = er; bi.set(idx); be0.set(e0); be1.set(e1); }
      if (k || er < 1 || !refit(4, idx, W4)) break; }
    {   // the first index has its top bit out of the block: the ends swapped when it would be 1
      let A = be0, B = be1, f = 0; if (bi[0] > 7) { A = be1; B = be0; f = 15; }
      put(64, 7); for (let c = 0; c < 4; c++) { put(A[c] >> 1, 7); put(B[c] >> 1, 7); } put(A[0] & 1, 1); put(B[0] & 1, 1);
      put(f ? 15 - bi[0] : bi[0], 3); for (let i = 1; i < 16; i++) put(f ? 15 - bi[i] : bi[i], 4);
    }
  }
  return out;
}
function bc7Chain(src, w, h) {
  const levels = [];
  for (;;) {
    levels.push({ data: bc7Encode(src, w, h), width: w, height: h });
    if (w === 1 && h === 1) return { levels };
    const nw = Math.max(1, w >> 1), nh = Math.max(1, h >> 1), d = new Uint8Array(nw * nh * 4), sx = w > 1 ? 1 : 0, sy = h > 1 ? 1 : 0;
    for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) { const a = ((y << sy) * w + (x << sx)) * 4, b = a + sx * 4, c = a + sy * w * 4, e = c + sx * 4, o = (y * nw + x) * 4;
      for (let k = 0; k < 4; k++) d[o + k] = (src[a + k] + src[b + k] + src[c + k] + src[e + k] + 2) >> 2; }
    src = d; w = nw; h = nh;
  }
}
if (typeof window !== 'undefined') { window.BC7 = { bc7Encode, bc7Chain }; }
if (typeof module !== 'undefined' && module.exports) module.exports = { bc7Encode, bc7Chain };
