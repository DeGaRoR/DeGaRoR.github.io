// ci/deform-w4-ls4e/ls4e_probe.js - a node PROBE (no gate): Game's LS4 fix on claude/gliders-wip 5a8c95e71 (tailDrawn 1,
// wgSparCap x2.9). Run from flyDiy/ of that ref (built):  node <path>/ls4e_probe.js
// The core: that ref's tools/flight_core.js compiled IN MEMORY with certconv's two instrumentation edits (genCertForces'
// final residual and max |u|; put() reports each case) - nothing on disk is changed.
'use strict';
const path = require('path'), fs = require('fs'), Module = require('module');
const ROOT = process.cwd(), T = path.join(ROOT, 'tools');
const LB = require(path.join(T, '_load_build.js'));
const f = (x, n = 3) => (x == null || !isFinite(x)) ? String(x) : (Math.abs(x) >= 1e4 || (Math.abs(x) < 1e-3 && x !== 0) ? (+x).toExponential(n) : (+x).toFixed(n));
const clsOf = b => b.cls || (b.gear ? 'gear' : 'chassis');
const kT = b => (b.kTrue != null ? b.kTrue : b.k);
let src = fs.readFileSync(path.join(T, 'flight_core.js'), 'utf8');
for (const [o, n] of [
  ['  out.U = i => u[i]; out.iters = it; out.conv = du;', '  out.U = i => u[i]; out.iters = it; out.conv = du; { let rm = 0; for (let q = 0; q < N; q++) rm = Math.max(rm, Math.abs(r[q])); out.rmax = rm; }'],
  ['const put = (name, Fb) => { if (!Fb) return;', 'const put = (name, Fb) => { if (globalThis.__PUT) globalThis.__PUT(name, Fb); if (!Fb) return;']]) {
  const k = src.split(o).length - 1; if (k !== 1) throw new Error('anchor x' + k + ': ' + o); src = src.replace(o, () => n); }
const fn = path.join(T, 'flight_core_ls4e'); const m = new Module(fn, module); m.filename = fn; m.paths = Module._nodeModulePaths(T); m._compile(src, fn);
const C = m.exports;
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
function lowest(def) {
  const S = C.genCertSystem(def, { kOf: kT, sub: def.params.substepsTrue || def.params.substeps, free: true });
  const n = def.nodes.length, N = S.N, dof = S.dof, X = S.X, K = new Float64Array(N * N);
  def.beams.forEach(b => { const k = kT(b); if (!(k > 0)) return;
    let ex = X[b.b * 3] - X[b.a * 3], ey = X[b.b * 3 + 1] - X[b.a * 3 + 1], ez = X[b.b * 3 + 2] - X[b.a * 3 + 2];
    const L = Math.hypot(ex, ey, ez) || 1e-9; const e = [ex / L, ey / L, ez / L];
    for (const [ia, ib, sg] of [[b.a, b.a, 1], [b.b, b.b, 1], [b.a, b.b, -1], [b.b, b.a, -1]])
      for (let r = 0; r < 3; r++) { const dr = dof[ia * 3 + r]; if (dr < 0) continue; for (let c = 0; c < 3; c++) { const dc = dof[ib * 3 + c]; if (dc >= 0) K[dr * N + dc] += sg * k * e[r] * e[c]; } } });
  for (const Tb of S.lin) { const { idx, Kc } = Tb, m3 = idx.length;
    for (let p = 0; p < m3; p++) { const dr = dof[idx[p]]; if (dr < 0) continue; for (let q = 0; q < m3; q++) { const dc = dof[idx[q]]; if (dc >= 0) K[dr * N + dc] += Kc[p * m3 + q]; } } }
  const mOf = new Float64Array(N); for (let i = 0; i < n * 3; i++) if (dof[i] >= 0) mOf[dof[i]] = def.nodes[(i / 3) | 0].m;
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) K[r * N + c] /= Math.sqrt(mOf[r] * mOf[c]);
  const E = eigSym(K, N), tol = 1e-9 * E.val[N - 1], zero = E.val.filter(v => v < tol).length, v = E.vec[zero], amp = new Float64Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < 3; j++) { const d = dof[i * 3 + j]; if (d >= 0) { const u = v[d] / Math.sqrt(mOf[d]); s += u * u; } } amp[i] = Math.sqrt(s); }
  const mx = Math.max(...amp), top = Array.from(amp.keys()).sort((a, b) => amp[b] - amp[a]).slice(0, 12);
  return { zero, lam: E.val[zero], next: E.val.slice(zero, zero + 5), top: top.map(i => i + ' ' + (def.nodes[i].tag || '-') + ' ' + f(amp[i] / mx, 2)) };
}
const tagOf = (def, b) => b.a + '(' + (def.nodes[b.a].tag || '-') + ')-' + b.b + '(' + (def.nodes[b.b].tag || '-') + ')';
function certAndDestroy(def, label) {
  const puts = []; globalThis.__PUT = (name, Fb) => puts.push(Fb ? { name, conv: Fb.conv, iters: Fb.iters, rmax: Fb.rmax } : { name, nul: true });
  let t0 = Date.now(); const cert = C.genCertify(def); delete globalThis.__PUT; const ms = Date.now() - t0;
  const bad = puts.filter(p => !p.nul && !(p.conv < 1e-3));
  t0 = Date.now(); const FD = C.genFicheDestroy(def, { cert }); const msD = Date.now() - t0;
  const DS = C.makeSim(Object.assign({}, def, { cert, params: Object.assign({}, def.params, { damage: true }) }), null); DS.reset(0);
  let fb = null; if (FD.firstBreak && FD.firstBreak.beam >= 0) { const i = FD.firstBreak.beam, b = def.beams[i], d = DS.beams[i]; fb = { i, tags: tagOf(def, b), cls: clsOf(b), seam: b.seam || null, A_mm2: b.A * 1e6, fu_kN: d.fu / 1000, fc0_kN: d.fc0 / 1000, how: FD.firstBreak.how }; }
  console.log(label + ': genCertify ' + ms + ' ms limit ' + cert.limit + ' ult ' + cert.ult + '; static case solves ' + puts.length + ', conv >= 1e-3: ' + bad.length + (bad.length ? ' [' + bad.map(p => p.name + ' conv ' + f(p.conv) + ' it ' + p.iters + ' r ' + f(p.rmax, 1)).join('; ') + ']' : ''));
  console.log(label + ': genFicheDestroy ' + msD + ' ms ' + JSON.stringify({ verdict: FD.verdict, yieldAt: FD.yieldAt, breakAt: FD.breakAt, brokeAt: FD.brokeAt, brokeKey: FD.brokeKey, brokeSeam: FD.brokeSeam, nBroken: FD.broken && FD.broken.length }) + ' first ' + JSON.stringify(fb));
  return { cert, FD, bad, fb };
}
const FILE = 'builds/candidates/ls4_2026-11.json';
const lb = LB.loadBuild(FILE);
const spec0 = C.genMigrateSpec(lb.spec);
console.log('LS4 card 97 (' + FILE + '): migrated wings[0].sparCap ' + spec0.wings[0].sparCap + ', tail.drawn ' + spec0.tail.drawn + ', cage.wgSparCap ' + (lb.spec.cage && lb.spec.cage.wgSparCap) + ', cage.tailDrawn ' + (lb.spec.cage && lb.spec.cage.tailDrawn));
const def = C.buildGen(JSON.parse(JSON.stringify(spec0)));
console.log('def nodes ' + def.nodes.length + ' beams ' + def.beams.length + ' substeps ' + def.params.substeps + ' substepsTrue ' + def.params.substepsTrue);

console.log('\n== (1) DESTROY AND STATIC');
const R1 = certAndDestroy(def, 'card');
const S = def.spec, cfg = { material: (S.fuselage && S.fuselage.material) || undefined, wingMaterial: C.genSurfKey(S, 'wing', 0) };
const LS = C.genLoadStatic(Object.assign({}, def, { params: Object.assign({}, def.params, { damage: true }) }), cfg);
console.log('genLoadStatic (damage forced on): ' + JSON.stringify({ ok: LS.ok, why: LS.why, verdict: LS.verdict, limitPct: LS.limitPct, ultPct: LS.ultPct, ultYield: LS.ultYield, breakAt: LS.breakAt, breakFirst: LS.breakFirst }));
if (LS.breakFirst && LS.breakFirst.bi >= 0) { const b = def.beams[LS.breakFirst.bi]; console.log('  first capped/broken: beam ' + LS.breakFirst.bi + ' ' + tagOf(def, b) + ' ' + clsOf(b) + '/' + (b.seam || '-') + ' ' + LS.breakFirst.how + ' at ' + LS.breakFirst.at + ' g'); }

console.log('\n== (2) THE BENCH WITH OWN CAPS (no certificate): genLoadStatic\'s system at 1 / 2 / 3 g; caps fu / fc0 of a damage-on sim, cert null');
const st = C.genLoadStations(def, 0), semi = Math.abs(def.nodes[st[st.length - 1].f].p[2]);
const b0 = C.genCertBench(def, 0); let SY = null; const sys = () => SY || (SY = C.genCertSystem(def, { kOf: kT, sub: def.params.substepsTrue || def.params.substeps, pinned: b0.pinned, pos: b0.pos }));
const DSo = C.makeSim(Object.assign({}, def, { cert: null, params: Object.assign({}, def.params, { damage: true }) }), null); DSo.reset(0);
const sol = {}; for (const nz of [1, 2, 3]) { sol[nz] = C.genCertForces(sys, C.genCertBench(def, nz).F); console.log('bench nz ' + nz + ': iters ' + sol[nz].iters + ' conv ' + f(sol[nz].conv) + ' m'); }
console.log('semispan (the last load station\'s |z|) ' + f(semi, 3) + ' m');
// (load per g from the 1 g and 3 g solves - the 2 g solve is printed but not used when it did not converge)
const wrow = bi => { const b = def.beams[bi], d = DSo.beams[bi], F1 = sol[1][bi], per = (sol[3][bi] - F1) / 2, cap = per >= 0 ? d.fu : d.fc0, g = per !== 0 ? 1 + (Math.sign(per) * cap - F1) / per : Infinity;
  const eta = Math.abs(0.5 * (def.nodes[b.a].p[2] + def.nodes[b.b].p[2])) / semi;
  return { bi, g, txt: 'beam ' + bi + ' ' + tagOf(def, b) + ' ' + clsOf(b) + '/' + (b.seam || '-') + ' mat ' + b.mat + ' A ' + f(b.A * 1e6, 1) + ' mm2; F 1/2/3 g ' + f(F1 / 1000) + ' / ' + f(sol[2][bi] / 1000) + ' / ' + f(sol[3][bi] / 1000) + ' kN; per g (1->3 g) ' + f(per / 1000) + ' kN (' + (per >= 0 ? 'T' : 'C') + '); cap ' + f(cap / 1000) + ' kN (fu ' + f(d.fu / 1000) + ' fc0 ' + f(d.fc0 / 1000) + '); at cap ' + f(g, 2) + ' g (linear from 1 and 3 g); eta ' + f(eta, 3) }; };
const W = []; def.beams.forEach((b, bi) => { if (clsOf(b) === 'wing') { const r = wrow(bi); if (r.g > 0) W.push(r); } });
W.sort((a, b) => a.g - b.g);
console.log('the 5 wing members first to their own cap:'); for (const r of W.slice(0, 5)) console.log('  ' + r.txt);
// 303 and 174 by their master end tags: 303 = 63(WB)-43(WB) the root cross member at x 2.055, y 0.355, z -/+0.316; 174 = 43(WB)-44(WB) bond, the right root WB node to the next WB outboard (z 0.316 -> 2.71)
const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 0.02;
const findBy = (pa, pb) => def.beams.findIndex(b => (near(def.nodes[b.a].p, pa) && near(def.nodes[b.b].p, pb)) || (near(def.nodes[b.a].p, pb) && near(def.nodes[b.b].p, pa)));
const i303 = findBy([2.055, 0.355, -0.316], [2.055, 0.355, 0.316]), i174 = findBy([2.055, 0.355, 0.316], [1.633, 0.505, 2.71]);
console.log('matched by end positions (master\'s 303: (2.055,0.355,-+0.316); master\'s 174: (2.055,0.355,0.316)-(1.633,0.505,2.71)): 303 -> ' + i303 + ', 174 -> ' + i174);
const r303 = i303 >= 0 ? wrow(i303) : null, r174 = i174 >= 0 ? wrow(i174) : null;
if (r303) console.log('  303: ' + r303.txt); if (r174) console.log('  174: ' + r174.txt);

console.log('\n== (4) THE LOWEST ELASTIC MODE (free) and the unconverged cases');
const lo = lowest(def);
console.log('rigid/near-zero ' + lo.zero + '; lowest elastic ' + f(lo.lam) + '; next ' + lo.next.map(x => f(x, 2)).join(' ') + '; top nodes ' + lo.top.join(', '));
console.log('unconverged cases (conv >= 1e-3): ' + R1.bad.length);

const g1 = R1.FD.brokeAt != null ? R1.FD.brokeAt : null;
console.log('\n== (3) THE sparCap SWEEP: ' + (g1 != null && g1 >= 7.95 && g1 <= 9.5 ? 'not needed (brokeAt ' + f(g1, 2) + ' g is within 7.95-9.5)' : 'needed (brokeAt ' + f(g1, 2) + ' g)'));
const sweep = [];
if (!(g1 != null && g1 >= 7.95 && g1 <= 9.5)) for (const x of [2.5, 3.2, 3.6, 4.0]) {
  const sp = JSON.parse(JSON.stringify(spec0)); sp.wings[0].sparCap = x;
  const d = C.buildGen(sp); const R = certAndDestroy(d, 'sparCap ' + x);
  sweep.push({ x, g: R.FD.brokeAt, verdict: R.FD.verdict });
}
if (sweep.length) {
  const pts = [{ x: spec0.wings[0].sparCap, g: g1 }].concat(sweep).filter(p => p.g != null).sort((a, b) => a.x - b.x);
  console.log('points (x, brokeAt): ' + pts.map(p => f(p.x, 2) + ' -> ' + f(p.g, 2)).join(', '));
  let xi = null; for (let k = 0; k + 1 < pts.length; k++) { const a = pts[k], b = pts[k + 1]; if ((a.g - 8.2) * (b.g - 8.2) <= 0 && a.g !== b.g) { xi = a.x + (8.2 - a.g) * (b.x - a.x) / (b.g - a.g); break; } }
  console.log('x for 8.2 g (linear between the bracketing points): ' + (xi == null ? 'not bracketed' : f(xi, 2)));
}
console.log('PROBE-END');
