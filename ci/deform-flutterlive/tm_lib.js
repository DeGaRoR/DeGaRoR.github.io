// tm_lib.js - deform-tailmodes (WORKER-10's helper): the shared pieces. eigSym + assemble copied VERBATIM from ../deform-archmodes/arch_modes.js
// (itself from WORKER-10's petrel_modes.js); spectrum / bandpass / decay copied VERBATIM from ../deform-archmodes/arch_ring.js. Run from flyDiy/.
'use strict';
const path = require('path'), fs = require('fs');
const ROOT = process.cwd(), T = path.join(ROOT, 'tools');
const C = require(path.join(T, 'flight_core.js')), LB = require(path.join(T, '_load_build.js'));
// ---- symmetric eigen (Householder tridiagonalisation + implicit QL, eigenvectors; Numerical Recipes tred2 / tqli) ----
function eigSym(A, n) {
  const a = []; for (let i = 0; i < n; i++) a.push(Float64Array.from(A.subarray(i * n, i * n + n)));
  const d = new Float64Array(n), e = new Float64Array(n);
  for (let i = n - 1; i > 0; i--) {
    const l = i - 1; let h = 0, scale = 0;
    if (l > 0) {
      for (let k = 0; k <= l; k++) scale += Math.abs(a[i][k]);
      if (scale === 0) e[i] = a[i][l];
      else {
        for (let k = 0; k <= l; k++) { a[i][k] /= scale; h += a[i][k] * a[i][k]; }
        let F = a[i][l]; const g = F >= 0 ? -Math.sqrt(h) : Math.sqrt(h);
        e[i] = scale * g; h -= F * g; a[i][l] = F - g; F = 0;
        for (let j = 0; j <= l; j++) {
          a[j][i] = a[i][j] / h; let g2 = 0;
          for (let k = 0; k <= j; k++) g2 += a[j][k] * a[i][k];
          for (let k = j + 1; k <= l; k++) g2 += a[k][j] * a[i][k];
          e[j] = g2 / h; F += e[j] * a[i][j];
        }
        const hh = F / (h + h);
        for (let j = 0; j <= l; j++) { const F2 = a[i][j]; const g3 = e[j] - hh * F2; e[j] = g3;
          for (let k = 0; k <= j; k++) a[j][k] -= (F2 * e[k] + g3 * a[i][k]); }
      }
    } else e[i] = a[i][l];
    d[i] = h;
  }
  d[0] = 0; e[0] = 0;
  for (let i = 0; i < n; i++) {
    const l = i - 1;
    if (d[i]) for (let j = 0; j <= l; j++) { let g = 0; for (let k = 0; k <= l; k++) g += a[i][k] * a[k][j]; for (let k = 0; k <= l; k++) a[k][j] -= g * a[k][i]; }
    d[i] = a[i][i]; a[i][i] = 1;
    for (let j = 0; j <= l; j++) a[j][i] = a[i][j] = 0;
  }
  for (let i = 1; i < n; i++) e[i - 1] = e[i];
  e[n - 1] = 0;
  for (let l = 0; l < n; l++) {
    let iter = 0, m;
    do {
      for (m = l; m < n - 1; m++) { const dd = Math.abs(d[m]) + Math.abs(d[m + 1]); if (Math.abs(e[m]) <= 1e-15 * dd) break; }
      if (m !== l) {
        if (iter++ === 60) throw new Error('tqli: too many iterations');
        let g = (d[l + 1] - d[l]) / (2 * e[l]), r = Math.hypot(g, 1);
        g = d[m] - d[l] + e[l] / (g + (g >= 0 ? Math.abs(r) : -Math.abs(r)));
        let s = 1, c = 1, p = 0, i;
        for (i = m - 1; i >= l; i--) {
          let F = s * e[i]; const b = c * e[i];
          e[i + 1] = (r = Math.hypot(F, g));
          if (r === 0) { d[i + 1] -= p; e[m] = 0; break; }
          s = F / r; c = g / r; g = d[i + 1] - p; r = (d[i] - g) * s + 2 * c * b; d[i + 1] = g + (p = s * r); g = c * r - b;
          for (let k = 0; k < n; k++) { F = a[k][i + 1]; a[k][i + 1] = s * a[k][i] + c * F; a[k][i] = c * a[k][i] - s * F; }
        }
        if (r === 0 && i >= l) continue;
        d[l] -= p; e[l] = g; e[m] = 0;
      }
    } while (m !== l);
  }
  const idx = Array.from({ length: n }, (_, i) => i).sort((x, y) => d[x] - d[y]);
  return { val: idx.map(i => d[i]), vec: idx.map(i => { const v = new Float64Array(n); for (let k = 0; k < n; k++) v[k] = a[k][i]; return v; }) };
}

// ---- K as genCertSystem assembles it, no eps ----
function assemble(def, opt) {
  const S = C.genCertSystem(def, opt);           // for its dof map and the clusters' lin blocks (its K is factorised)
  if (!S) return null;
  const n = def.nodes.length, N = S.N, dof = S.dof, K = new Float64Array(N * N), nodes = def.nodes;
  const X = S.X;
  def.beams.forEach((b, bi) => {
    const k = opt.kOf(b); if (!(k > 0)) return;
    if (opt.dropWires && b.tens) return;
    let ex = X[b.b * 3] - X[b.a * 3], ey = X[b.b * 3 + 1] - X[b.a * 3 + 1], ez = X[b.b * 3 + 2] - X[b.a * 3 + 2];
    const L = Math.hypot(ex, ey, ez) || 1e-9; ex /= L; ey /= L; ez /= L; const e = [ex, ey, ez];
    for (const [ia, ib, sg] of [[b.a, b.a, 1], [b.b, b.b, 1], [b.a, b.b, -1], [b.b, b.a, -1]])
      for (let r = 0; r < 3; r++) { const dr = dof[ia * 3 + r]; if (dr < 0) continue;
        for (let c = 0; c < 3; c++) { const dc = dof[ib * 3 + c]; if (dc >= 0) K[dr * N + dc] += sg * k * e[r] * e[c]; } }
  });
  for (const Tb of S.lin) { const { idx, Kc } = Tb, m3 = idx.length;
    for (let p = 0; p < m3; p++) { const dr = dof[idx[p]]; if (dr < 0) continue; for (let q = 0; q < m3; q++) { const dc = dof[idx[q]]; if (dc >= 0) K[dr * N + dc] += Kc[p * m3 + q]; } } }
  // M^-1/2 K M^-1/2
  const mOf = new Float64Array(N); for (let i = 0; i < n * 3; i++) if (dof[i] >= 0) mOf[dof[i]] = nodes[(i / 3) | 0].m;
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) K[r * N + c] /= Math.sqrt(mOf[r] * mOf[c]);
  return { K, N, dof, mOf, eps: S.eps, nLin: S.lin.length };
}

function spectrum(x, fs, f0, f1) { // DFT magnitude on a 0.02 Hz grid between f0 and f1 (Hann window), the peak with its height
  const N = x.length, mean = x.reduce((s, v) => s + v, 0) / N, out = [];
  for (let fq = f0; fq <= f1; fq += 0.02) { let re = 0, im = 0; for (let i = 0; i < N; i++) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (N - 1)), ph = 2 * Math.PI * fq * i / fs; re += w * (x[i] - mean) * Math.cos(ph); im -= w * (x[i] - mean) * Math.sin(ph); } out.push([fq, 4 * Math.hypot(re, im) / N]); }
  let pk = out[0]; for (const o of out) if (o[1] > pk[1]) pk = o; return { pk, out }; }
function bandpass(x, fs, fc, Q) { // RBJ biquad band-pass, run forward then backward (zero phase)
  const w0 = 2 * Math.PI * fc / fs, al = Math.sin(w0) / (2 * Q), a0 = 1 + al, b0 = al / a0, b2 = -al / a0, a1 = -2 * Math.cos(w0) / a0, a2 = (1 - al) / a0;
  const run = y => { const o = new Float64Array(y.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < y.length; i++) { const v = b0 * y[i] + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = y[i]; y2 = y1; y1 = v; o[i] = v; } return o; };
  return run(run(Float64Array.from(x)).reverse()).reverse(); }
function decay(x, fs, fc, t0, t1) { // band-pass at fc; the peaks of |x| between t0 and t1: frequency from the zero crossings, sigma from ln(peak) ~ t
  const y = bandpass(x, fs, fc, 3), i0 = Math.round(t0 * fs), i1 = Math.min(y.length - 1, Math.round(t1 * fs)), pk = [], zc = [];
  for (let i = i0 + 1; i < i1; i++) { if (Math.abs(y[i]) > Math.abs(y[i - 1]) && Math.abs(y[i]) >= Math.abs(y[i + 1]) && Math.sign(y[i]) !== 0) pk.push([i / fs, Math.abs(y[i])]); if (y[i - 1] < 0 && y[i] >= 0) zc.push((i - 1 + (-y[i - 1]) / (y[i] - y[i - 1])) / fs); }
  const pp = pk.filter((q, k) => k === 0 || q[0] - pk[k - 1][0] > 0.3 / fc);
  let sx = 0, sy = 0, sxx = 0, sxy = 0; for (const [t, a] of pp) { const l = Math.log(a); sx += t; sy += l; sxx += t * t; sxy += t * l; } const N = pp.length;
  const slope = N > 2 ? (N * sxy - sx * sy) / (N * sxx - sx * sx) : NaN, fz = zc.length > 2 ? (zc.length - 1) / (zc[zc.length - 1] - zc[0]) : NaN;
  return { f: fz, sigma: -slope, zeta: -slope / (2 * Math.PI * fz), logdec: -slope / fz, nPk: N, a0: pp.length ? pp[0][1] : 0, a1: pp.length ? pp[pp.length - 1][1] : 0 }; }
// ---- the analytic share: the members' own dashpots (c) on each mode (mass-normalised shape): zeta_k = u^T Cd u / (2 omega) ----
module.exports = { C, LB, ROOT, T, eigSym, assemble, spectrum, bandpass, decay };
