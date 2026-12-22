// ci/deform-w4-ls4c/ls4c_probe.js - a node PROBE (no gate): the LS4's stab root ties and the FIN-MOUNT trial.
// Run from flyDiy/ (built):  node <path>/ls4c_probe.js
// (1) S.tail after genMigrateSpec; stabY / P[TPT][1] / stabOnFin as 61_gen_frame computes them (read back from the def's
//     own nodes: the stab's root nodes sit at stabY, the TPT node at P[TPT]; one translation for all, so the difference
//     is the frame's); the six stab root nodes, their ties (members to non-stab nodes), each tie's length and the
//     smallest singular value of each root node's unit tie directions (3 x n).
// (2) the same def built with S.tail.drawn = 1 forced on the migrated spec (nothing written to disk): the modes (the
//     ls4b method, copied below), genCertify + genFicheDestroy, genLoadStatic; the baseline (drawn as it is) alongside.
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

const LS4 = 'builds/candidates/ls4_2026-11.json';
const lb = LB.loadBuild(LS4);
const spec0 = C.genMigrateSpec(lb.spec);
const t = spec0.tail || {};
console.log('== (1) S.tail after genMigrateSpec: ' + JSON.stringify({ type: t.type, stabH: t.stabH, drawn: t.drawn, vHeight: t.vHeight, hX: t.hX, vX: t.vX, vAngle: t.vAngle, hSpan: t.hSpan, stabY: t.stabY }));
console.log('   tail keys: ' + Object.keys(t).join(','));

const isStab = tag => /^H(F|R|B|T)/.test(tag || '');
function roots(def, label) {
  const nodes = def.nodes, tpt = nodes.findIndex(n => n.tag === 'TPT'), tpb = nodes.findIndex(n => n.tag === 'TPB');
  const out = {};
  for (const tag of ['HF', 'HR', 'HB']) for (const [sd, sg] of [['L', -1], ['R', 1]]) {
    let best = -1; nodes.forEach((n, i) => { if (n.tag === tag && Math.sign(n.p[2]) === sg && (best < 0 || Math.abs(n.p[2]) < Math.abs(nodes[best].p[2]))) best = i; });
    out[tag + sd] = best;
  }
  const stabY = nodes[out.HFL].p[1];
  console.log('-- ' + label + ': TPT node ' + tpt + ' p ' + JSON.stringify(nodes[tpt].p.map(v => +f(v, 4))) + ', TPB node ' + tpb + ' p ' + JSON.stringify(nodes[tpb].p.map(v => +f(v, 4))));
  console.log('   stabY (the HF root nodes\' y) ' + f(stabY, 4) + ' / ' + f(nodes[out.HFR].p[1], 4) + '; P[TPT][1] ' + f(nodes[tpt].p[1], 4) + '; stabY - P[TPT][1] = ' + f(stabY - nodes[tpt].p[1], 4) +
    ' -> stabOnFin = !!drawn (' + !!(def.spec.tail && def.spec.tail.drawn) + ') && (diff > 0.15: ' + ((stabY - nodes[tpt].p[1]) > 0.15) + ') = ' + (!!(def.spec.tail && def.spec.tail.drawn) && (stabY - nodes[tpt].p[1]) > 0.15));
  let smin = Infinity, sminAt = null;
  for (const k of Object.keys(out)) {
    const i = out[k], p = nodes[i].p, ties = [];
    def.beams.forEach((b, bi) => { const o = b.a === i ? b.b : b.b === i ? b.a : -1; if (o >= 0 && !isStab(nodes[o].tag)) ties.push({ bi, o }); });
    const D = ties.map(({ o }) => { const d = [0, 1, 2].map(j => nodes[o].p[j] - p[j]), L = Math.hypot(...d); return { u: d.map(v => v / L), L }; });
    // the smallest singular value of the 3 x n matrix of unit directions: sqrt of the smallest eigenvalue of U U^T (3 x 3)
    const G = [0, 0, 0, 0, 0, 0, 0, 0, 0]; for (const { u } of D) for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) G[r * 3 + c] += u[r] * u[c];
    const E = eigSym(Float64Array.from(G), 3), sv = E.val.map(v => Math.sqrt(Math.max(0, v)));
    const weak = E.vec[0];
    if (sv[0] < smin) { smin = sv[0]; sminAt = k; }
    console.log('   root ' + k + ' node ' + i + ' p ' + JSON.stringify(p.map(v => +f(v, 4))) + ' ties ' + ties.length + ': ' +
      ties.map(({ bi, o }, q) => bi + '->' + o + '(' + nodes[o].tag + ') L ' + f(D[q].L, 3) + ' u ' + JSON.stringify(D[q].u.map(v => +f(v, 3)))).join('; '));
    console.log('     singular values ' + sv.map(v => f(v, 4)).join(' ') + '; the weakest direction ' + JSON.stringify(Array.from(weak).map(v => +f(v, 3))));
  }
  console.log('   SMALLEST root-tie singular value: ' + f(smin, 4) + ' at ' + sminAt);
  return { out, smin, sminAt };
}
const sub = d => d.params.substepsTrue || d.params.substeps;
const R0 = {}, R1 = {};
const def0 = C.buildGen(JSON.parse(JSON.stringify(spec0)));
R0.roots = roots(def0, 'BASELINE (drawn ' + t.drawn + ')');
console.log('   def0 nodes ' + def0.nodes.length + ' beams ' + def0.beams.length);
const spec1 = JSON.parse(JSON.stringify(spec0)); spec1.tail.drawn = 1;
const def1 = C.buildGen(spec1);
console.log('\n== (2) TRIAL: S.tail.drawn = 1 forced on the migrated spec; def1 nodes ' + def1.nodes.length + ' beams ' + def1.beams.length + ' substeps ' + def1.params.substeps + ' substepsTrue ' + def1.params.substepsTrue);
R1.roots = roots(def1, 'TRIAL drawn=1');
for (const [lab, d, R] of [['BASELINE', def0, R0], ['TRIAL drawn=1', def1, R1]]) {
  console.log('\n-- modes, ' + lab);
  R.free = modes(lab + ' FREE', d, { kOf: kT, sub: sub(d), free: true }, 6, true);
  const b0 = C.genCertBench(d, 0);
  if (b0) R.bench = modes(lab + ' BENCH', d, { kOf: kT, sub: sub(d), pinned: b0.pinned, pos: b0.pos }, 0, false);
}
for (const [lab, d] of [['BASELINE', def0], ['TRIAL drawn=1', def1]]) {
  console.log('\n-- certificate and bench, ' + lab);
  let t0 = Date.now();
  const cert = C.genCertify(d);
  console.log('genCertify ' + (Date.now() - t0) + ' ms: limit ' + cert.limit + ' ult ' + cert.ult);
  let mx = 0, mb = -1; for (let i = 0; i < cert.Ft.length; i++) if (cert.Ft[i] > mx) { mx = cert.Ft[i]; mb = i; }
  console.log('largest tension envelope ' + f(mx / 1000) + ' kN on beam ' + mb + ' (' + clsOf(d.beams[mb]) + '/' + (d.beams[mb].seam || '-') + ') case ' + cert.names[cert.byT[mb]]);
  t0 = Date.now();
  const FD = C.genFicheDestroy(d, { cert });
  console.log('genFicheDestroy ' + (Date.now() - t0) + ' ms: ' + JSON.stringify({ ok: FD.ok, why: FD.why, verdict: FD.verdict, yieldAt: FD.yieldAt, breakAt: FD.breakAt, brokeAt: FD.brokeAt, brokeKey: FD.brokeKey, brokeSeam: FD.brokeSeam, firstBreak: FD.firstBreak, firstYield: FD.firstYield, groups: FD.groups, nBroken: FD.broken && FD.broken.length }));
  if (FD.firstBreak && FD.firstBreak.beam >= 0) { const b = d.beams[FD.firstBreak.beam]; console.log('  first break beam ' + FD.firstBreak.beam + ' ' + clsOf(b) + '/' + (b.seam || '-') + ' mat ' + b.mat + ' ' + b.a + '(' + d.nodes[b.a].tag + ')-' + b.b + '(' + d.nodes[b.b].tag + ')'); }
  const S = d.spec, cfg = { material: (S.fuselage && S.fuselage.material) || undefined, wingMaterial: C.genSurfKey(S, 'wing', 0) };
  const LS = C.genLoadStatic(Object.assign({}, d, { params: Object.assign({}, d.params, { damage: true }) }), cfg);
  console.log('genLoadStatic (damage forced on): ' + JSON.stringify({ ok: LS.ok, why: LS.why, verdict: LS.verdict, limitPct: LS.limitPct, ultPct: LS.ultPct, ultYield: LS.ultYield, worstCls: LS.worstCls, breakAt: LS.breakAt, breakFirst: LS.breakFirst }));
}
console.log('\nSUMMARY-DATA ' + JSON.stringify({ smin0: R0.roots.smin, at0: R0.roots.sminAt, smin1: R1.roots.smin, at1: R1.roots.sminAt, el0: R0.free && R0.free.firstEl, el1: R1.free && R1.free.firstEl, bench0: R0.bench && R0.bench.firstEl, bench1: R1.bench && R1.bench.firstEl }));
console.log('PROBE-END');
