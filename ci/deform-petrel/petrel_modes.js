// petrel_modes.js - WORKER-10's PROBE for deform-petrel (1): WORKER-4's ls4b_probe.js lines 1-138 VERBATIM (eigSym, assemble = K as genCertSystem assembles it without eps M, modes, loadDef, kT), then the driver at the end.
// ci/deform-w4-ls4b/ls4b_probe.js - a node PROBE (no gate): the LS4's lattice mechanisms (zero-stiffness modes).
// Run from flyDiy/ (built):  node <path>/ls4b_probe.js
// (1) K assembled as 66_gen_cert genCertSystem assembles it (the axial springs k e e^T on every member with k > 0,
//     k = kTrue ?? k as genLoadStatic does, plus the clusters' lin blocks taken from genCertSystem's own result), WITHOUT
//     its eps M regularisation; the generalised eigenproblem K phi = lambda M phi (M the node masses) solved dense
//     (Householder + QL on M^-1/2 K M^-1/2). Done for the FREE body (the flight cases: 6 rigid modes expected) and for
//     the BENCH (genCertBench(def, 0).pinned + its pose: genLoadStatic's system, 0 rigid modes expected). Variant
//     "wires slack": every member with b.tens dropped (genCertForces' law: a wire in compression carries nothing).
// (2) the same count for the other gliders (rows picked: see GLIDERS below).
// (3) elevUpDuL rebuilt as genCertifySteps builds it, solved with a TRACED copy of genCertForces (the core's own text,
//     loaded from tools/flight_core.js with a trace line inserted into its Newton loop and tangent; nothing else changed).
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

function modes(label, def, opt, rigidN, detail) {
  const t0 = Date.now();
  const A = assemble(def, opt);
  if (!A) { console.log(label + ': genCertSystem returned null'); return null; }
  const E = eigSym(A.K, A.N), lmax = E.val[E.val.length - 1];
  const tol = 1e-9 * lmax;   // genCertSystem's own eps scale (1e-9 x the stiffest diagonal over its mass)
  const zero = E.val.filter(v => v < tol).length;
  const firstEl = E.val.find((v, i) => i >= rigidN && v >= tol);
  console.log(label + ': N ' + A.N + ' dof, clusters ' + A.nLin + ', lambda_max ' + f(lmax) + ' (1/s2), tol 1e-9 x lambda_max = ' + f(tol) + '; modes under tol: ' + zero +
    ' (rigid expected ' + rigidN + ') -> NEAR-ZERO BEYOND RIGID: ' + Math.max(0, zero - rigidN) + '; lowest elastic ' + f(firstEl) + ' (' + (Date.now() - t0) + ' ms)');
  console.log('  lowest ' + MODES + ' eigenvalues: ' + E.val.slice(0, MODES).map(v => f(v, 2)).join(' '));
  if (!detail) return { zero, rigidN, beyond: Math.max(0, zero - rigidN), firstEl, E, A };
  // the rigid subspace (free body): project the 6 rigid motions out of each near-zero mode before reading it
  const n = def.nodes.length, dof = A.dof, X = def.nodes.map(nd => nd.p);
  const nodeAmp = v => { const amp = new Float64Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < 3; j++) { const d = dof[i * 3 + j]; if (d >= 0) { const u = v[d] / Math.sqrt(A.mOf[d]); s += u * u; } } amp[i] = Math.sqrt(s); } return amp; };
  for (let mi = 0; mi < E.val.length && mi < zero + 2; mi++) {
    if (mi < rigidN && rigidN > 0 && mi < zero) { /* still print the rigid ones briefly */ }
    const v = E.vec[mi], amp = nodeAmp(v), mx = Math.max(...amp) || 1;
    const top = Array.from(amp.keys()).sort((x, y) => amp[y] - amp[x]).slice(0, 12);
    console.log('  mode ' + mi + ' lambda ' + f(E.val[mi]) + ' (x lowest elastic ' + f(E.val[mi] / firstEl) + ')' + (mi >= zero ? '  [first modes ABOVE tol, for comparison]' : ''));
    console.log('    top nodes (index tag amplitude/max): ' + top.map(i => i + ' ' + (def.nodes[i].tag || '-') + ' ' + f(amp[i] / mx, 2)).join(', '));
    if (mi >= rigidN || rigidN === 0) {
      const set = new Set(top.slice(0, 6));
      const mem = []; def.beams.forEach((b, bi) => { if (set.has(b.a) && set.has(b.b)) mem.push(bi); });
      const mem1 = []; def.beams.forEach((b, bi) => { if ((set.has(b.a) ? 1 : 0) + (set.has(b.b) ? 1 : 0) === 1) mem1.push(bi); });
      const txt = bi => { const b = def.beams[bi]; return bi + ' ' + clsOf(b) + '/' + (b.seam || '-') + ' k ' + f(opt.kOf(b), 2) + (b.tens ? ' WIRE' : '') + ' ' + b.a + '(' + (def.nodes[b.a].tag || '-') + ')-' + b.b + '(' + (def.nodes[b.b].tag || '-') + ')'; };
      console.log('    members between the top-6 nodes (' + mem.length + '): ' + mem.map(txt).join('; '));
      console.log('    members from the top-6 nodes to the rest (' + mem1.length + '): ' + mem1.slice(0, 30).map(txt).join('; ') + (mem1.length > 30 ? ' ...' : ''));
    }
  }
  return { zero, rigidN, beyond: Math.max(0, zero - rigidN), firstEl, E, A };
}

function loadDef(file) { const lb = LB.loadBuild(file); return { def: C.buildGen(C.genMigrateSpec(lb.spec)), errors: lb.errors }; }
const kT = b => (b.kTrue != null ? b.kTrue : b.k);
// ---- the driver (WORKER-10): FREE body; the lowest 10 elastic eigenvalues; the lowest 3 elastic modes in detail ----
function elastic(name, file, nDetail) {
  const { def, errors } = loadDef(file);
  console.log('\n######## ' + name + ' (' + file + ') nodes ' + def.nodes.length + ' beams ' + def.beams.length + ' wires(b.tens) ' + def.beams.filter(b => b.tens).length + ' clusters ' + (def.clusters || []).length + (errors && errors.length ? ' LOAD errors ' + JSON.stringify(errors).slice(0, 200) : ''));
  const sub = def.params.substepsTrue || def.params.substeps, opt = { kOf: kT, sub, free: true };
  const A = assemble(def, opt); const E = eigSym(A.K, A.N), lmax = E.val[E.val.length - 1], tol = 1e-9 * lmax;
  const zero = E.val.filter(v => v < tol).length, first = Math.max(6, zero);
  console.log('  FREE: N ' + A.N + ' dof, clusters ' + A.nLin + ', lambda_max ' + f(lmax) + ', tol ' + f(tol) + ', modes under tol ' + zero + ' (6 rigid expected) -> beyond rigid ' + Math.max(0, zero - 6));
  console.log('  the lowest 10 ELASTIC eigenvalues (1/s2; Hz = sqrt/2pi): ' + E.val.slice(first, first + 10).map(v => f(v, 2) + ' (' + f(Math.sqrt(Math.max(0, v)) / (2 * Math.PI), 2) + ' Hz)').join(', '));
  const n = def.nodes.length, dof = A.dof;
  for (let mi = first; mi < first + nDetail; mi++) {
    const v = E.vec[mi], amp = new Float64Array(n), dir = [];
    for (let i = 0; i < n; i++) { let s = 0; const d3 = [0, 0, 0]; for (let j = 0; j < 3; j++) { const d = dof[i * 3 + j]; if (d >= 0) { const u = v[d] / Math.sqrt(A.mOf[d]); s += u * u; d3[j] = u; } } amp[i] = Math.sqrt(s); dir.push(d3); }
    const mx = Math.max(...amp) || 1, top = Array.from(amp.keys()).sort((x, y) => amp[y] - amp[x]).slice(0, 12);
    console.log('  ELASTIC MODE ' + (mi - first + 1) + ' (index ' + mi + ') lambda ' + f(E.val[mi]) + ' (' + f(Math.sqrt(Math.max(0, E.val[mi])) / (2 * Math.PI), 2) + ' Hz)');
    console.log('    the 12 nodes that move most (index tag amplitude/max [direction x,y,z]): ' + top.map(i => i + ' ' + (def.nodes[i].tag || '-') + ' ' + f(amp[i] / mx, 2) + ' [' + dir[i].map(u => f(u / (amp[i] || 1), 2)).join(',') + ']').join('; '));
    const set = new Set(top), txt = bi => { const b = def.beams[bi]; return bi + ' cls ' + clsOf(b) + ' seam ' + (b.seam || '-') + ' k ' + f(kT(b), 2) + ' tens ' + (b.tens ? 'yes' : 'no') + ' ' + b.a + '(' + (def.nodes[b.a].tag || '-') + ')-' + b.b + '(' + (def.nodes[b.b].tag || '-') + ')'; };
    const both = [], one = []; def.beams.forEach((b, bi) => { const c = (set.has(b.a) ? 1 : 0) + (set.has(b.b) ? 1 : 0); if (c === 2) both.push(bi); else if (c === 1) one.push(bi); });
    console.log('    members between those 12 nodes (' + both.length + '): ' + both.map(txt).join('; '));
    one.sort((a, b) => kT(def.beams[a]) - kT(def.beams[b]));
    console.log('    members from those 12 nodes to the rest (' + one.length + ', softest first): ' + one.map(txt).join('; '));
  }
}
elastic('SUPER PETREL V4.2', 'builds/candidates/superpetrel_V4_2.json', 3);
elastic('CUB (reference)', 'builds/cub_2026-09-20_corrected.json', 1);
