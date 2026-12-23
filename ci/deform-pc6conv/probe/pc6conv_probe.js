// pc6conv_probe.js - PROBE ONLY (deform-pc6conv): why the PC-6's static certificate cases do not converge. Writes nothing
// in the tree; prints JSON lines. Run from a BUILT flyDiy/:  node --max-old-space-size=6000 pc6conv_probe.js [build] [tailCase]
// THE CORE IS COMPILED IN MEMORY (tools/flight_core.js read, edited, Module._compile under a .js-less name; nothing on disk):
//  - put(): a hook records, for every case the certificate leaves unconverged (the core's own test: conv >= GEN_CERT_CONV and
//    res >= GEN_CERT_RES), the system (sysOf), the loads F and the caps of the genCertForces call that produced it;
//  - genCertSystem: its opt is remembered per system, so the same system can be built again on a COPY of def ((e));
//  - genCertForcesDiag: a COPY of genCertForces (its text, extracted from the core and renamed) whose only changes are:
//    GEN_CERT_ROUNDS read as (globalThis.__ROUNDS || GEN_CERT_ROUNDS) ((f): x4 = 960), the tangent's unshifted matrix and
//    the shift that factored it kept, and the end state (residual r by dof, x, member forces, E) returned in out.diag.
//    The core's own genCertForces and GEN_CERT_ROUNDS are untouched.
// Per unconverged case: (a) iters, steps, conv, res - the core's, and the copy's re-solve (it must match: the copy is
//   faithful); (b) the 8 nodes with the largest residual force at the end (index, tag, N, class = the most common class of
//   its members); (c) the tension-only members (b.tens) slack at the end (force <= 0), by class and end tags; (d) the
//   final tangent's lowest eigenvalues (tred2 + tql2, the unshifted tangent K0, N/m) - on a free body (the flight cases)
//   six are the rigid-body modes, so each mode's rigid-body share is given and the 3 lowest ELASTIC ones (share < 0.5)
//   are reported with the nodes the lowest elastic mode moves most; and the shift the Cholesky needed; (e) re-solved on a
//   COPY of def with every b.tens deleted (two-way): conv, res, converged (the core's test); (f) re-solved with rounds x4.
// Also the PC-6's b.tens members (count by class) and every node whose members' directions span fewer than 3 dimensions
// (a hinge: smallest / largest eigenvalue of sum(e e^T) < 1e-6; clusters listed apart).
'use strict';
const path = require('path'), fs = require('fs'), Module = require('module');
const ROOT = process.cwd(), T = path.join(ROOT, 'tools');
const LB = require(path.join(T, '_load_build.js'));
const FILE = process.argv[2] || 'builds/candidates/pc6_drafting_2026-11-11.json', TC = process.argv[3] || null;
let src = fs.readFileSync(path.join(T, 'flight_core.js'), 'utf8');
// the copy of genCertForces, extracted before any edit
const i0 = src.indexOf('function genCertForces(sysOf, F, cap) {'), i1 = src.indexOf('\n}\n', i0) + 3;
let diag = src.slice(i0, i1).replace('function genCertForces(', 'function genCertForcesDiag(');
const DEDITS = [
  ['for (it0 = it; du > 1e-6 && it - it0 < GEN_CERT_ROUNDS; it++) {', 'for (it0 = it; du > 1e-6 && it - it0 < (globalThis.__ROUNDS || GEN_CERT_ROUNDS); it++) {'],
  ['const K0 = K.slice();', 'const K0 = K.slice(); globalThis.__K0 = K0;'],
  ['if (genCertChol(K, N)) return { N, K };', 'if (genCertChol(K, N)) { globalThis.__SHIFT = sh; return { N, K }; }'],
  ['out.U = i => u[i];', 'out.U = i => u[i]; out.diag = { r: r.slice(), x: x.slice(), f: out.slice(), E: E.slice(), S, N, n, dof, tangent };'],
];
for (const [o, nn] of DEDITS) { const k = diag.split(o).length - 1; if (k !== 1) throw new Error('diag anchor found ' + k + ' times: ' + o.slice(0, 60)); diag = diag.replace(o, () => nn); }
const EDITS = [
  ['const put = (name, Fb) => { if (!Fb) return;', 'const put = (name, Fb) => { if (globalThis.__PUT) globalThis.__PUT(name, Fb); if (!Fb) return;'],
  ['function genCertForces(sysOf, F, cap) {\n', 'function genCertForces(sysOf, F, cap) {\n  globalThis.__LAST = { sysOf, F, cap };\n'],
  ['function genCertSystem(def, opt) {\n', 'function genCertSystem(def, opt) {\n  const __S = genCertSystem__o(def, opt); if (__S) __S.__opt = opt; return __S;\n}\nfunction genCertSystem__o(def, opt) {\n'],
];
for (const [o, nn] of EDITS) { const k = src.split(o).length - 1; if (k !== 1) throw new Error('anchor found ' + k + ' times: ' + o.slice(0, 60)); src = src.replace(o, () => nn); }
src += '\n' + diag + '\nmodule.exports.__probe = { genCertForcesDiag, genCertSystem, GEN_CERT_CONV, GEN_CERT_RES, GEN_CERT_ROUNDS };\n';
const fn = path.join(T, 'flight_core_pc6conv');
const m = new Module(fn, module); m.filename = fn; m.paths = Module._nodeModulePaths(T); m._compile(src, fn);
const C = m.exports, PR = C.__probe;
const say = o => console.log(JSON.stringify(o));
const def = C.buildGen(LB.loadBuild(FILE).spec);
if (TC) C.GEN_CERT.tailCase = TC;
const nn = def.nodes.length, B = def.beams;
const tag = i => def.nodes[i].tag || ('#' + i);
const btag = b => tag(b.a) + '-' + tag(b.b);
const clsB = b => b.cls || (b.gear ? 'gear' : 'chassis');
const nodeCls = (() => { const c = Array.from({ length: nn }, () => ({})); B.forEach(b => { for (const i of [b.a, b.b]) c[i][clsB(b)] = (c[i][clsB(b)] || 0) + 1; });
  return c.map(o => Object.entries(o).sort((a, b) => b[1] - a[1]).map(e => e[0])[0] || '-'); })();
// ---- the frame's own facts ----
const tensBy = {}; B.forEach(b => { if (b.tens) tensBy[clsB(b)] = (tensBy[clsB(b)] || 0) + 1; });
const inCl = new Set(); for (const Cl of def.clusters || []) for (const i of Cl.nodes || []) inCl.add(i);
const hinges = [];
for (let i = 0; i < nn; i++) {
  const M = [0, 0, 0, 0, 0, 0, 0, 0, 0]; let cnt = 0;
  B.forEach(b => { if (b.a !== i && b.b !== i) return; if (!(b.k > 0)) return; const o = b.a === i ? b.b : b.a;
    let d = [0, 1, 2].map(k => def.nodes[o].p[k] - def.nodes[i].p[k]); const L = Math.hypot(...d) || 1; d = d.map(v => v / L); cnt++;
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) M[r * 3 + c] += d[r] * d[c]; });
  const ev = sym3eig(M); const rat = ev[2] > 0 ? ev[0] / ev[2] : 0;
  if (rat < 1e-6) hinges.push({ i, tag: tag(i), cls: nodeCls[i], members: cnt, span: ev[1] / (ev[2] || 1) > 1e-6 ? 2 : (cnt ? 1 : 0), inCluster: inCl.has(i), m: +def.nodes[i].m.toFixed(3) });
}
say({ what: 'frame', file: FILE, tailCase: TC || '(default: the module has ' + JSON.stringify(C.GEN_CERT.tailCase) + ')', nodes: nn, beams: B.length, clusters: (def.clusters || []).length,
      tens: { n: B.filter(b => b.tens).length, byClass: tensBy, list: B.map((b, bi) => b.tens ? [bi, btag(b), clsB(b), b.pre || 0] : null).filter(Boolean) }, hinges });
// ---- the certificate, recording the unconverged cases ----
const UNC = [];
globalThis.__PUT = (name, Fb) => { if (!Fb || Fb.conv == null) return;
  if (!(Fb.conv < PR.GEN_CERT_CONV) && !(Fb.res < PR.GEN_CERT_RES)) { const L = globalThis.__LAST; UNC.push({ name, iters: Fb.iters, steps: Fb.steps || 0, conv: Fb.conv, res: Fb.res, sysOf: L.sysOf, F: Float64Array.from(L.F), cap: L.cap ? Float64Array.from(L.cap) : null }); } };
const t0 = Date.now(); const cert = C.genCertify(def); const certS = (Date.now() - t0) / 1000;
globalThis.__PUT = null;
say({ what: 'cert', certS, unconvCount: cert.unconv ? Object.keys(cert.unconv).length : 0, unconvNames: cert.unconv ? Object.keys(cert.unconv) : [], recorded: UNC.map(u => u.name) });
// ---- per case ----
const solve = (sysOf, F, cap, rounds) => { globalThis.__ROUNDS = rounds || 0; globalThis.__K0 = null; globalThis.__SHIFT = null;
  const t = Date.now(); const o = PR.genCertForcesDiag(sysOf, F, cap); globalThis.__ROUNDS = 0; return { o, s: (Date.now() - t) / 1000, K0: globalThis.__K0, shift: globalThis.__SHIFT }; };
// (g) [EXTRA=g, CASES=a,b,..]: on a COPY of def, every member that is a node's ONLY member (the hinge list's) given the median k
// of its class's other members; the named cases re-solved on that copy (a diagnostic, nothing else changes)
if (process.env.EXTRA === 'g') {
  const only = new Set(); hinges.forEach(h => { if (h.members === 1) B.forEach((b, bi) => { if (b.a === h.i || b.b === h.i) only.add(bi); }); });
  const def3 = Object.assign({}, def, { beams: def.beams.map((b, bi) => { if (!only.has(bi)) return b; const ks = B.filter((q, qi) => !only.has(qi) && clsB(q) === clsB(b) && q.k > 0).map(q => q.k).sort((x, y) => x - y);
    const c = Object.assign({}, b, { k: ks[ks.length >> 1] }); return c; }) });
  say({ what: 'g-setup', members: Array.from(only).map(bi => [bi, btag(B[bi]), clsB(B[bi]), B[bi].k, def3.beams[bi].k]) });
  const want = (process.env.CASES || '').split(',');
  for (const U of UNC) { if (!want.includes(U.name)) continue;
    const opt = U.sysOf(null).__opt; let S3 = null; const sys3 = () => S3 || (S3 = PR.genCertSystem(def3, opt));
    const o = solve(sys3, U.F, U.cap, 0).o;
    say({ what: 'g', name: U.name, core: { iters: U.iters, conv: U.conv, res: U.res }, stiffened: { iters: o.iters, steps: o.steps || 0, conv: o.conv, res: o.res, converged: (o.conv < PR.GEN_CERT_CONV) || (o.res < PR.GEN_CERT_RES) } }); }
  say({ what: 'end-g' }); process.exit(0);
}
for (const U of UNC) {
  const row = { what: 'case', name: U.name, tailCase: TC || 'default', core: { iters: U.iters, steps: U.steps, conv: U.conv, res: U.res } };
  try {
    const A = solve(U.sysOf, U.F, U.cap, 0), o = A.o, D = o.diag, S = D.S;
    row.copy = { iters: o.iters, steps: o.steps || 0, conv: o.conv, res: o.res, s: A.s, same: o.iters === U.iters && o.conv === U.conv && o.res === U.res };
    row.free = !!S.free; row.pinned = S.__opt && S.__opt.pinned ? Array.from(S.__opt.pinned).filter(Boolean).length : 0;
    // (b) residual per node
    const rn = []; for (let i = 0; i < D.n; i++) { const d0 = D.dof[i * 3]; if (d0 < 0) continue; rn.push([i, Math.hypot(D.r[d0], D.r[d0 + 1], D.r[d0 + 2])]); }
    rn.sort((a, b) => b[1] - a[1]);
    let Fm = 0; for (let i = 0; i < U.F.length; i++) if (D.dof[i] >= 0) Fm = Math.max(Fm, Math.abs(U.F[i]));
    row.Fmax = Fm; row.topResid = rn.slice(0, 8).map(([i, v]) => [i, tag(i), +v.toFixed(1), nodeCls[i]]);
    // (c) slack tension-only members
    const sl = {}; B.forEach((b, bi) => { if (b.tens && D.f[bi] <= 0) (sl[clsB(b)] = sl[clsB(b)] || []).push(bi + ':' + btag(b)); });
    row.slack = sl;
    // (d) the final tangent
    if (A.K0) { const N = D.N, ev = eigSym(A.K0, N);
      // rigid-body share of each mode (the 6 rigid motions about the CG at the current x, over the free dofs)
      const R = rigid(D, N); const modes = [];
      for (let j = 0; j < Math.min(N, 16); j++) { const v = ev.vec(j); let sh = 0; for (const q of R) { let s = 0; for (let k = 0; k < N; k++) s += q[k] * v[k]; sh += s * s; } modes.push({ j, lam: ev.val[j], rigid: sh }); }
      const el = modes.filter(q => q.rigid < 0.5).slice(0, 3);
      row.tangent = { N, shift: A.shift, epsS: S.eps, lowest: modes.slice(0, 9).map(q => [+q.lam.toPrecision(4), +q.rigid.toFixed(3)]), elastic3: el.map(q => +q.lam.toPrecision(4)) };
      if (el.length) { const v = ev.vec(el[0].j), mv = [];
        for (let i = 0; i < D.n; i++) { const d0 = D.dof[i * 3]; if (d0 < 0) continue; mv.push([i, Math.hypot(v[d0], v[d0 + 1], v[d0 + 2])]); }
        mv.sort((a, b) => b[1] - a[1]); row.tangent.lowestElasticMoves = mv.slice(0, 8).map(([i, a]) => [i, tag(i), +a.toFixed(3), nodeCls[i]]); }
    } else row.tangent = { note: 'no tangent was formed (the solve stopped on the system\'s own factorisation)' };
    // (e) two-way wires on a COPY of def
    const def2 = Object.assign({}, def, { beams: def.beams.map(b => { const c = Object.assign({}, b); delete c.tens; return c; }) });
    const opt = S.__opt; let S2 = null; const sys2 = () => S2 || (S2 = PR.genCertSystem(def2, opt));
    const E2 = solve(sys2, U.F, U.cap, 0).o;
    row.twoWay = E2 ? { iters: E2.iters, steps: E2.steps || 0, conv: E2.conv, res: E2.res, converged: (E2.conv < PR.GEN_CERT_CONV) || (E2.res < PR.GEN_CERT_RES) } : { err: 'no system' };
    // (f) rounds x4
    const F4 = solve(U.sysOf, U.F, U.cap, 4 * PR.GEN_CERT_ROUNDS);
    row.rounds4 = { rounds: 4 * PR.GEN_CERT_ROUNDS, iters: F4.o.iters, steps: F4.o.steps || 0, conv: F4.o.conv, res: F4.o.res, s: F4.s, converged: (F4.o.conv < PR.GEN_CERT_CONV) || (F4.o.res < PR.GEN_CERT_RES), resBelow1e4: F4.o.res < 1e-4 };
  } catch (e) { row.err = String(e && e.stack || e).slice(0, 300); }
  say(row);
}
say({ what: 'end' });
// ---- small numerics ----
function sym3eig(M) { const e = eigSym(Float64Array.from(M), 3); return [e.val[0], e.val[1], e.val[2]]; }
function rigid(D, N) {   // 6 orthonormalised rigid motions over the free dofs
  const n = D.n; let cx = 0, cy = 0, cz = 0, c = 0;
  for (let i = 0; i < n; i++) if (D.dof[i * 3] >= 0) { cx += D.x[i * 3]; cy += D.x[i * 3 + 1]; cz += D.x[i * 3 + 2]; c++; }
  cx /= c; cy /= c; cz /= c; const V = [];
  for (let k = 0; k < 6; k++) { const v = new Float64Array(N);
    for (let i = 0; i < n; i++) { const d = D.dof[i * 3]; if (d < 0) continue; const rx = D.x[i * 3] - cx, ry = D.x[i * 3 + 1] - cy, rz = D.x[i * 3 + 2] - cz;
      const t = k < 3 ? [k === 0 ? 1 : 0, k === 1 ? 1 : 0, k === 2 ? 1 : 0] : k === 3 ? [0, -rz, ry] : k === 4 ? [rz, 0, -rx] : [-ry, rx, 0];
      v[d] = t[0]; v[d + 1] = t[1]; v[d + 2] = t[2]; }
    for (const w of V) { let s = 0; for (let q = 0; q < N; q++) s += w[q] * v[q]; for (let q = 0; q < N; q++) v[q] -= s * w[q]; }
    let L = 0; for (let q = 0; q < N; q++) L += v[q] * v[q]; L = Math.sqrt(L); if (L > 1e-12) { for (let q = 0; q < N; q++) v[q] /= L; V.push(v); } }
  return V;
}
// symmetric eigen-decomposition (Householder tridiagonalisation + implicit QL, EISPACK tred2 / tql2), ascending
function eigSym(A0, n) {
  const a = Array.from({ length: n }, (_, i) => Float64Array.from(A0.subarray ? A0.subarray(i * n, i * n + n) : A0.slice(i * n, i * n + n)));
  for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) { const s = 0.5 * (a[i][j] + a[j][i]); a[i][j] = a[j][i] = s; }
  const d = new Float64Array(n), e = new Float64Array(n), V = a;
  for (let j = 0; j < n; j++) d[j] = V[n - 1][j];
  for (let i = n - 1; i > 0; i--) {
    let scale = 0, h = 0; for (let k = 0; k < i; k++) scale += Math.abs(d[k]);
    if (scale === 0) { e[i] = d[i - 1]; for (let j = 0; j < i; j++) { d[j] = V[i - 1][j]; V[i][j] = 0; V[j][i] = 0; } }
    else { for (let k = 0; k < i; k++) { d[k] /= scale; h += d[k] * d[k]; }
      let f = d[i - 1], g = Math.sqrt(h); if (f > 0) g = -g; e[i] = scale * g; h -= f * g; d[i - 1] = f - g;
      for (let j = 0; j < i; j++) e[j] = 0;
      for (let j = 0; j < i; j++) { f = d[j]; V[j][i] = f; g = e[j] + V[j][j] * f; for (let k = j + 1; k <= i - 1; k++) { g += V[k][j] * d[k]; e[k] += V[k][j] * f; } e[j] = g; }
      f = 0; for (let j = 0; j < i; j++) { e[j] /= h; f += e[j] * d[j]; }
      const hh = f / (h + h); for (let j = 0; j < i; j++) e[j] -= hh * d[j];
      for (let j = 0; j < i; j++) { f = d[j]; g = e[j]; for (let k = j; k <= i - 1; k++) V[k][j] -= (f * e[k] + g * d[k]); d[j] = V[i - 1][j]; V[i][j] = 0; } }
    d[i] = h; }
  for (let i = 0; i < n - 1; i++) { V[n - 1][i] = V[i][i]; V[i][i] = 1; const h = d[i + 1];
    if (h !== 0) { for (let k = 0; k <= i; k++) d[k] = V[k][i + 1] / h;
      for (let j = 0; j <= i; j++) { let g = 0; for (let k = 0; k <= i; k++) g += V[k][i + 1] * V[k][j]; for (let k = 0; k <= i; k++) V[k][j] -= g * d[k]; } }
    for (let k = 0; k <= i; k++) V[k][i + 1] = 0; }
  for (let j = 0; j < n; j++) { d[j] = V[n - 1][j]; V[n - 1][j] = 0; } V[n - 1][n - 1] = 1; e[0] = 0;
  for (let i = 1; i < n; i++) e[i - 1] = e[i]; e[n - 1] = 0;
  let f = 0, tst1 = 0; const eps = Math.pow(2, -52);
  for (let l = 0; l < n; l++) { tst1 = Math.max(tst1, Math.abs(d[l]) + Math.abs(e[l])); let m = l; while (m < n) { if (Math.abs(e[m]) <= eps * tst1) break; m++; }
    if (m > l) { do { let g = d[l], p = (d[l + 1] - g) / (2 * e[l]), r = Math.hypot(p, 1); if (p < 0) r = -r;
        d[l] = e[l] / (p + r); d[l + 1] = e[l] * (p + r); const dl1 = d[l + 1]; let h = g - d[l]; for (let i = l + 2; i < n; i++) d[i] -= h; f += h;
        p = d[m]; let c = 1, c2 = c, c3 = c, el1 = e[l + 1], s = 0, s2 = 0;
        for (let i = m - 1; i >= l; i--) { c3 = c2; c2 = c; s2 = s; g = c * e[i]; h = c * p; r = Math.hypot(p, e[i]); e[i + 1] = s * r; s = e[i] / r; c = p / r; p = c * d[i] - s * g; d[i + 1] = h + s * (c * g + s * d[i]);
          for (let k = 0; k < n; k++) { h = V[k][i + 1]; V[k][i + 1] = s * V[k][i] + c * h; V[k][i] = c * V[k][i] - s * h; } }
        p = -s * s2 * c3 * el1 * e[l] / dl1; e[l] = s * p; d[l] = c * p; } while (Math.abs(e[l]) > eps * tst1); }
    d[l] = d[l] + f; e[l] = 0; }
  const ord = Array.from({ length: n }, (_, i) => i).sort((x, y) => d[x] - d[y]);
  return { val: ord.map(i => d[i]), vec: j => { const c = ord[j], v = new Float64Array(n); for (let k = 0; k < n; k++) v[k] = V[k][c]; return v; } };
}
