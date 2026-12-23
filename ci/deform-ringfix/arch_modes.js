// arch_modes.js - deform-archmodes part 1 (WORKER-10's helper). eigSym + assemble copied VERBATIM from WORKER-10's ci/deform-petrel/petrel_modes.js (itself WORKER-4's ls4b_probe.js); driver new.
// Run from flyDiy/ (built): node ../ci/deform-archmodes/arch_modes.js
'use strict';
const path = require('path'), fs = require('fs'), Module = require('module');
const ROOT = process.cwd(), T = path.join(ROOT, 'tools');
const C = require(path.join(T, 'flight_core.js')), LB = require(path.join(T, '_load_build.js'));
const f = (x, n = 3) => (x == null || !isFinite(x)) ? String(x) : (Math.abs(x) >= 1e4 || (Math.abs(x) < 1e-3 && x !== 0) ? (+x).toExponential(n) : (+x).toFixed(n));
const clsOf = b => b.cls || (b.gear ? 'gear' : 'chassis');
const ONLY = process.argv.slice(2).filter(a => !a.startsWith('--'));
const MODES = +(process.argv.find(a => a.startsWith('--modes=')) || '--modes=14').split('=')[1];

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

const kT = b => (b.kTrue != null ? b.kTrue : b.k);
const FILE = 'builds/archaeopteryx_2026-11-10.json';
const def = C.buildGen(C.genMigrateSpec(LB.gameSpec(JSON.parse(fs.readFileSync(FILE, 'utf8')))));
const n = def.nodes.length, NM = 15, WATCH = [535, 536, 581, 582];
console.log('ARCHAEOPTERYX (' + FILE + ', LB.gameSpec -> genMigrateSpec -> buildGen) nodes ' + n + ' beams ' + def.beams.length + ' clusters ' + (def.clusters || []).length + ' mass ' + f(def.nodes.reduce((s, q) => s + q.m, 0), 2) + ' kg, substeps ' + def.params.substeps + ' (substepsTrue ' + def.params.substepsTrue + ')');
for (const i of WATCH) { const b = def.beams[i]; console.log('  member ' + i + ': ' + b.a + '(' + def.nodes[b.a].tag + ') - ' + b.b + '(' + def.nodes[b.b].tag + ') cls ' + b.cls + ' seam ' + b.seam + ' k ' + f(kT(b), 1) + ' N/m L ' + f(b.L, 3) + ' m tens ' + !!b.tens); }
const opt = { kOf: kT, sub: def.params.substepsTrue || def.params.substeps, free: true };
const A = assemble(def, opt); const E = eigSym(A.K, A.N), lmax = E.val[E.val.length - 1], tol = 1e-9 * lmax;
const zero = E.val.filter(v => v < tol).length, first = Math.max(6, zero);
console.log('FREE body: N ' + A.N + ' dof, cluster lin blocks ' + A.nLin + ', lambda_max ' + f(lmax) + ', modes under tol (1e-9 lambda_max) ' + zero + ' (6 rigid expected)');
// the centreline: the axis whose mirror pairs the nodes
const P0 = def.nodes.map(q => q.p);
let lat = -1, mir = null, best = -1;
for (let ax = 0; ax < 3; ax++) { const m = new Int32Array(n).fill(-1); let c = 0;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = P0[i], b = P0[j]; let ok = true; for (let k = 0; k < 3; k++) { const want = k === ax ? -a[k] : a[k]; if (Math.abs(b[k] - want) > 2e-3) { ok = false; break; } } if (ok) { m[i] = j; c++; break; } }
  if (c > best) { best = c; lat = ax; mir = m; } }
console.log('centreline: mirror axis ' + 'xyz'[lat] + ', ' + best + ' of ' + n + ' nodes have a mirror partner (within 2 mm)');
const X = def.nodes.map(q => q.p), dof = A.dof;
const uOf = v => { const u = new Float64Array(n * 3); for (let i = 0; i < n * 3; i++) { const d = dof[i]; if (d >= 0) u[i] = v[d] / Math.sqrt(A.mOf[d]); } return u; };
const ext = (u, b) => { const B = def.beams[b]; let ex = X[B.b][0] - X[B.a][0], ey = X[B.b][1] - X[B.a][1], ez = X[B.b][2] - X[B.a][2]; const L = Math.hypot(ex, ey, ez); return ((u[B.b * 3] - u[B.a * 3]) * ex + (u[B.b * 3 + 1] - u[B.a * 3 + 1]) * ey + (u[B.b * 3 + 2] - u[B.a * 3 + 2]) * ez) / L; };
const grp = b => ({ tail: 'tail', wing: 'wing', fus: 'fus' })[b.cls] || 'other';
const rows = [];
for (let mi = first; mi < first + NM; mi++) {
  const lam = E.val[mi], hz = Math.sqrt(Math.max(0, lam)) / (2 * Math.PI), u = uOf(E.vec[mi]);
  const en = { tail: 0, wing: 0, fus: 0, other: 0 }, sub = {}, eb = new Float64Array(def.beams.length);
  def.beams.forEach((b, bi) => { const k = kT(b); if (!(k > 0)) return; const e = ext(u, bi), w = 0.5 * k * e * e; eb[bi] = w; en[grp(b)] += w; const c = b.cls || 'chassis'; sub[c] = (sub[c] || 0) + w; });
  let ecl = 0; for (const Tb of (A.lin || [])) {}
  const S2 = C.genCertSystem(def, opt); for (const Tb of S2.lin) { const { idx, Kc } = Tb, m3 = idx.length; let w = 0; for (let p = 0; p < m3; p++) for (let q = 0; q < m3; q++) w += u[idx[p]] * Kc[p * m3 + q] * u[idx[q]]; ecl += 0.5 * w; }
  en.other += ecl; const tot = en.tail + en.wing + en.fus + en.other;
  // symmetry: u_mirror(i) vs R u_i
  let sS = 0, sA = 0; for (let i = 0; i < n; i++) { const j = mir[i]; if (j < 0) continue; for (let k = 0; k < 3; k++) { const ri = k === lat ? -u[i * 3 + k] : u[i * 3 + k]; sS += (u[j * 3 + k] - ri) ** 2; sA += (u[j * 3 + k] + ri) ** 2; } }
  const sym = sS < sA ? 'SYM' : 'ANTI', symq = Math.min(sS, sA) / Math.max(sS, sA);
  const w = WATCH.map(bi => eb[bi] / tot), e536 = ext(u, 536), e582 = ext(u, 582), e535 = ext(u, 535), e581 = ext(u, 581);
  const amp = new Float64Array(n); for (let i = 0; i < n; i++) amp[i] = Math.hypot(u[i * 3], u[i * 3 + 1], u[i * 3 + 2]);
  const mx = Math.max(...amp), top = Array.from(amp.keys()).sort((a, b) => amp[b] - amp[a]).slice(0, 8);
  const r = { k: mi - first + 1, hz, en, tot, ecl, sub, sym, symq, w, e536, e582, e535, e581, top: top.map(i => i + ' ' + def.nodes[i].tag + ' ' + f(amp[i] / mx, 2)), u };
  rows.push(r);
  console.log('\nELASTIC MODE ' + r.k + '  ' + f(hz, 2) + ' Hz (lambda ' + f(lam, 1) + ')  ' + sym + ' about the centreline (residual of the other parity ' + f(symq, 3) + ')');
  console.log('  strain-energy share: tail ' + f(100 * en.tail / tot, 1) + ' %, wing ' + f(100 * en.wing / tot, 1) + ' %, fus ' + f(100 * en.fus / tot, 1) + ' %, other ' + f(100 * en.other / tot, 1) + ' % (of which clusters ' + f(100 * ecl / tot, 1) + ' %; by cls: ' + Object.entries(sub).map(([c, v]) => c + ' ' + f(100 * v / tot, 1)).join(', ') + ')');
  console.log('  members 535/536/581/582 strain share: ' + WATCH.map((bi, i) => bi + ' ' + f(100 * w[i], 2) + ' %').join(', ') + '; axial extension (per unit modal amplitude) 535 ' + f(e535, 4) + ', 536 ' + f(e536, 4) + ', 581 ' + f(e581, 4) + ', 582 ' + f(e582, 4) + '; 536 vs 582: ' + (Math.sign(e536) === Math.sign(e582) ? 'SAME sign (symmetric)' : 'OPPOSITE sign (antisymmetric)') + ', ratio 582/536 ' + f(e582 / (e536 || 1e-30), 3));
  console.log('  nodes that move most: ' + r.top.join('; '));
}
console.log('\nTABLE  mode | Hz | sym | tail% wing% fus% other% | 535% 536% 581% 582% | 536/582');
for (const r of rows) console.log('  ' + r.k + ' | ' + f(r.hz, 2) + ' | ' + r.sym + ' | ' + ['tail', 'wing', 'fus', 'other'].map(c => f(100 * r.en[c] / r.tot, 1)).join(' ') + ' | ' + r.w.map(x => f(100 * x, 2)).join(' ') + ' | ' + (Math.sign(r.e536) === Math.sign(r.e582) ? 'same' : 'OPPOSITE'));
const cand = rows.filter(r => r.hz >= 6 && r.hz <= 12 && Math.sign(r.e536) !== Math.sign(r.e582) && (r.w[1] + r.w[3]) > 1e-4);
console.log('\nMODES IN 6-12 Hz WITH 536/582 ANTISYMMETRIC: ' + (cand.length ? cand.map(r => 'mode ' + r.k + ' ' + f(r.hz, 2) + ' Hz (' + r.sym + ', tail ' + f(100 * r.en.tail / r.tot, 1) + ' %, 536+582 ' + f(100 * (r.w[1] + r.w[3]), 2) + ' %)').join('; ') : 'NONE'));
// save the mode shapes for parts 2-4
fs.writeFileSync(path.join(__dirname, 'arch_modes.json'), JSON.stringify({ lat, rows: rows.map(r => ({ k: r.k, hz: r.hz, sym: r.sym, w: r.w, e536: r.e536, e582: r.e582, tail: r.en.tail / r.tot, u: Array.from(r.u, x => +x.toPrecision(6)) })) }));
