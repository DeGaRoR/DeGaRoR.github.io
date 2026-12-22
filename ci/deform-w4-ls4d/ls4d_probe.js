// ci/deform-w4-ls4d/ls4d_probe.js - a node PROBE (no gate): Deform's stab-mount variants V0-V4 on the LS4, and the
// wing's own strength. Run from flyDiy/ (built):  node <path>/ls4d_probe.js <scratchDir>
// Each variant is the built core (tools/flight_core.js) with text edits to its 61_gen_frame part, compiled IN MEMORY
// (nothing on disk is changed); the same edits are applied to a scratch copy of src/core/61_gen_frame.js in <scratchDir>
// for the variant_Vn.diff files. All variants (V0 included) carry two instrumentation lines in 66_gen_cert (in memory):
// genCertForces keeps its final residual (out.rmax), and genCertifySteps' put() reports each case's solve (__PUT).
'use strict';
const path = require('path'), fs = require('fs'), Module = require('module');
const ROOT = process.cwd(), T = path.join(ROOT, 'tools');
const C = require(path.join(T, 'flight_core.js')), LB = require(path.join(T, '_load_build.js'));
const SCR = process.argv[2] || null;
const f = (x, n = 3) => (x == null || !isFinite(x)) ? String(x) : (Math.abs(x) >= 1e4 || (Math.abs(x) < 1e-3 && x !== 0) ? (+x).toExponential(n) : (+x).toFixed(n));
const clsOf = b => b.cls || (b.gear ? 'gear' : 'chassis');
const kT = b => (b.kTrue != null ? b.kTrue : b.k);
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


// ---- the edits ----
const INSTR = [
  ['  out.U = i => u[i]; out.iters = it; out.conv = du;',
   '  out.U = i => u[i]; out.iters = it; out.conv = du; { let rm = 0; for (let q = 0; q < N; q++) rm = Math.max(rm, Math.abs(r[q])); out.rmax = rm; }'],
  ['const put = (name, Fb) => { if (!Fb) return;',
   'const put = (name, Fb) => { if (Fb && globalThis.__PUT) globalThis.__PUT(name, Fb); if (!Fb) return;'],
];
const E2 = ["        B(nd, XS[j - 1], 'tail'); B(nd, XS[Math.min(nV, j + 1)], 'tail');\n      }",
            "        B(nd, XS[j - 1], 'tail'); B(nd, XS[Math.min(nV, j + 1)], 'tail');\n        { const XO = sd === 'R' ? VX2 : VX; B(nd, XO[j], 'tail'); B(nd, XO[j - 1], 'tail'); }   // ls4d V2: CROSS TIES to the other side's fin section, the stab row and the row below\n      }"];
const E3 = ["      B(H, XS[j - 1], 'wire', genTailBraced(S), 'wire', null, { tens: true, pre: 5e-4 });\n    }",
            "      B(H, XS[j - 1], 'wire', genTailBraced(S), 'wire', null, { tens: true, pre: 5e-4 });\n      B(H, VX[j], 'tail'); B(H, VX2[j], 'tail');   // ls4d V3: the tip's two struts to the fin's row j, both sides\n    }"];
const E4 = ["      for (const r of ring) B(nd, r, 'tail');\n    }",
            "      for (const r of ring) B(nd, r, 'tail');\n      for (const r of (sd === 'L' ? [last.TR, last.BR] : [last.TL, last.BL])) B(nd, r, 'tail');   // ls4d V4: CROSS TIES to the other side's ring nodes\n    }"];
const VARIANTS = [
  { id: 'V0', what: 'master as is (drawn absent)', drawn: false, edits: [] },
  { id: 'V1', what: 'drawn = 1 (spec only, no core edit)', drawn: true, edits: [] },
  { id: 'V2', what: 'V1 + cross ties at the FIN-MOUNT roots', drawn: true, edits: [E2] },
  { id: 'V3', what: 'V2 + the tips\' struts to the fin row j (VX[j], VX2[j])', drawn: true, edits: [E2, E3] },
  { id: 'V4', what: 'V0 (drawn absent) + cross ties at the cone-rule roots', drawn: false, edits: [E4] },
];
const coreSrc = fs.readFileSync(path.join(T, 'flight_core.js'), 'utf8');
const frameSrc = fs.readFileSync(path.join(ROOT, 'src/core/61_gen_frame.js'), 'utf8');
const apply = (src, eds, label) => { for (const [o, n] of eds) { const k = src.split(o).length - 1; if (k !== 1) throw new Error(label + ': edit anchor found ' + k + ' times: ' + o.slice(0, 80)); src = src.replace(o, () => n); } return src; };
function loadCore(V) {
  let src = apply(coreSrc, INSTR, V.id + ' instr');
  src = apply(src, V.edits, V.id + ' core');
  if (SCR) fs.writeFileSync(path.join(SCR, '61_gen_frame.' + V.id + '.js'), apply(frameSrc, V.edits, V.id + ' frame'));
  const fn = path.join(T, 'flight_core_' + V.id);   // (no .js: the core's freshness check skips it)
  const m = new Module(fn, module); m.filename = fn; m.paths = Module._nodeModulePaths(T); m._compile(src, fn);
  return m.exports;
}

// ---- K (ls4b's assemble, on a given core) ----
function lowest(K_, def) {
  const S = K_.genCertSystem(def, { kOf: kT, sub: def.params.substepsTrue || def.params.substeps, free: true });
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
  const E = eigSym(K, N), lmax = E.val[N - 1], tol = 1e-9 * lmax, zero = E.val.filter(v => v < tol).length;
  const mi = zero, v = E.vec[mi], amp = new Float64Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < 3; j++) { const d = dof[i * 3 + j]; if (d >= 0) { const u = v[d] / Math.sqrt(mOf[d]); s += u * u; } } amp[i] = Math.sqrt(s); }
  const mx = Math.max(...amp), top = Array.from(amp.keys()).sort((a, b) => amp[b] - amp[a]).slice(0, 12);
  return { zero, lam: E.val[mi], next: E.val.slice(mi, mi + 6), top: top.map(i => i + ' ' + (def.nodes[i].tag || '-') + ' ' + f(amp[i] / mx, 2)) };
}

const LS4 = 'builds/candidates/ls4_2026-11.json';
const lb = LB.loadBuild(LS4);
const spec0 = C.genMigrateSpec(lb.spec);
console.log('LS4 S.tail.drawn after genMigrateSpec: ' + spec0.tail.drawn);
const ROWS = {};
for (const V of VARIANTS) {
  console.log('\n######## ' + V.id + ': ' + V.what);
  const K_ = loadCore(V);
  const sp = JSON.parse(JSON.stringify(spec0)); if (V.drawn) sp.tail.drawn = 1;
  const def = K_.buildGen(sp);
  const R = ROWS[V.id] = { id: V.id };
  console.log('def nodes ' + def.nodes.length + ' beams ' + def.beams.length + ' substeps ' + def.params.substeps + ' substepsTrue ' + def.params.substepsTrue);
  // (a)
  const lo = lowest(K_, def); R.lam = lo.lam;
  console.log('(a) rigid/near-zero under tol: ' + lo.zero + '; lowest elastic ' + f(lo.lam) + '; next ' + lo.next.map(x => f(x, 2)).join(' ') + '; top nodes ' + lo.top.join(', '));
  // (b)
  const puts = [];
  globalThis.__PUT = (name, Fb) => puts.push({ name, conv: Fb.conv, iters: Fb.iters, rmax: Fb.rmax });
  let t0 = Date.now();
  const cert = K_.genCertify(def);
  delete globalThis.__PUT;
  console.log('(b) genCertify ' + (Date.now() - t0) + ' ms limit ' + cert.limit + ' ult ' + cert.ult + '; static case solves reported: ' + puts.length);
  const DS = K_.makeSim(Object.assign({}, def, { cert, params: Object.assign({}, def.params, { damage: true }) }), null); DS.reset(0);
  for (const P of puts.filter(p => /^elev|^pull|^neg|^roll|^rud|^flap/.test(p.name))) {
    const cs = cert.cases[P.name]; let worst = 0, wb = -1, Fw = 0;
    if (cs) for (let bi = 0; bi < cs.t.length; bi++) { const b = DS.beams[bi]; const r = b.fu > 0 ? cs.t[bi] / b.fu : 0; if (r > worst) { worst = r; wb = bi; Fw = cs.t[bi]; } }
    const b = wb >= 0 ? def.beams[wb] : null;
    console.log('    case ' + P.name.padEnd(12) + ' iters ' + String(P.iters).padStart(2) + ' conv ' + f(P.conv) + ' m ' + (P.conv < 1e-6 ? 'CONVERGED' : 'NOT converged') + ' |r|max ' + f(P.rmax) + ' N; largest tension/cap ' + f(worst) + ' (' + f(Fw / 1000) + ' kN on beam ' + wb + (b ? ' ' + clsOf(b) + '/' + (b.seam || '-') + ' ' + b.a + '(' + def.nodes[b.a].tag + ')-' + b.b + '(' + def.nodes[b.b].tag + ')' : '') + ', fu ' + (wb >= 0 ? f(DS.beams[wb].fu / 1000) : '-') + ' kN)');
    if (/^elevUp/.test(P.name)) (R.elev = R.elev || []).push(P.name + ' ' + (P.conv < 1e-6 ? 'conv' : 'NOT conv') + ' r ' + f(P.rmax, 2) + ' N, T/cap ' + f(worst, 1));
  }
  let mxr = 0, mb = -1; for (let bi = 0; bi < cert.Ft.length; bi++) { const b = DS.beams[bi]; const r = b.fu > 0 ? cert.Ft[bi] / b.fu : 0; if (r > mxr) { mxr = r; mb = bi; } }
  R.envMax = mxr; R.envBeam = mb; R.envCase = cert.names[cert.byT[mb]];
  console.log('    ENVELOPE largest tension/cap ' + f(mxr) + ' on beam ' + mb + ' (' + clsOf(def.beams[mb]) + '/' + (def.beams[mb].seam || '-') + ', Ft_l ' + f(cert.Ft[mb] / 1000) + ' kN, fu ' + f(DS.beams[mb].fu / 1000) + ' kN) case ' + R.envCase);
  // (c)
  t0 = Date.now();
  const FD = K_.genFicheDestroy(def, { cert });
  R.FD = FD;
  console.log('(c) genFicheDestroy ' + (Date.now() - t0) + ' ms: ' + JSON.stringify({ verdict: FD.verdict, yieldAt: FD.yieldAt, breakAt: FD.breakAt, brokeAt: FD.brokeAt, brokeKey: FD.brokeKey, brokeSeam: FD.brokeSeam, firstBreak: FD.firstBreak, nBroken: FD.broken && FD.broken.length }));
  if (FD.firstBreak && FD.firstBreak.beam >= 0) { const b = def.beams[FD.firstBreak.beam]; console.log('    first break beam ' + FD.firstBreak.beam + ' ' + clsOf(b) + '/' + (b.seam || '-') + ' ' + b.a + '(' + def.nodes[b.a].tag + ')-' + b.b + '(' + def.nodes[b.b].tag + ') how ' + FD.firstBreak.how); }
  // (d)
  const S = def.spec, cfg = { material: (S.fuselage && S.fuselage.material) || undefined, wingMaterial: K_.genSurfKey(S, 'wing', 0) };
  const LS = K_.genLoadStatic(Object.assign({}, def, { params: Object.assign({}, def.params, { damage: true }) }), cfg);
  R.LS = LS;
  console.log('(d) genLoadStatic (damage forced on): ' + JSON.stringify({ ok: LS.ok, why: LS.why, verdict: LS.verdict, limitPct: LS.limitPct, ultPct: LS.ultPct, ultYield: LS.ultYield, breakAt: LS.breakAt, breakFirst: LS.breakFirst }));
  if (LS.breakFirst && LS.breakFirst.bi >= 0) { const b = def.beams[LS.breakFirst.bi]; console.log('    first capped/broken beam ' + LS.breakFirst.bi + ' ' + clsOf(b) + '/' + (b.seam || '-') + ' ' + LS.breakFirst.how + ' at ' + LS.breakFirst.at + ' g'); }
}

// ---- the wing's own strength (V0 = the plain core): the bench with the members' own D1a caps ----
console.log('\n######## THE WING\'S OWN STRENGTH (plain core; the bench system genLoadStatic builds; caps fu / fc0 of a damage-on sim with NO certificate)');
function wing(name, file, watch) {
  const sp = C.genMigrateSpec(LB.loadBuild(file).spec), def = C.buildGen(sp);
  const b0 = C.genCertBench(def, 0);
  if (!b0) { console.log(name + ': genCertBench null'); return; }
  let S = null; const sys = () => S || (S = C.genCertSystem(def, { kOf: kT, sub: def.params.substepsTrue || def.params.substeps, pinned: b0.pinned, pos: b0.pos }));
  const DS = C.makeSim(Object.assign({}, def, { cert: null, params: Object.assign({}, def.params, { damage: true }) }), null); DS.reset(0);
  const sol = {}; for (const nz of [1, 2, 3]) { const o = C.genCertForces(sys, C.genCertBench(def, nz).F); sol[nz] = o; console.log(name + ' bench nz ' + nz + ': iters ' + o.iters + ' conv ' + f(o.conv) + ' m'); }
  const rep = (bi, why) => {
    const b = def.beams[bi], d = DS.beams[bi], F1 = sol[1][bi], F2 = sol[2][bi], F3 = sol[3][bi], per = F2 - F1, cap = per >= 0 ? d.fu : d.fc0;
    const g = per !== 0 ? 1 + (Math.sign(per) * cap - F1) / per : Infinity;
    console.log('  ' + why + ': beam ' + bi + ' ' + clsOf(b) + '/' + (b.seam || '-') + ' mat ' + b.mat + ' A ' + f(b.A * 1e6, 1) + ' mm2 ' + b.a + '(' + def.nodes[b.a].tag + ')-' + b.b + '(' + def.nodes[b.b].tag + ') k ' + f(kT(b), 2) +
      '; F at 1/2/3 g ' + f(F1 / 1000) + ' / ' + f(F2 / 1000) + ' / ' + f(F3 / 1000) + ' kN; per g ' + f(per / 1000) + ' kN (' + (per >= 0 ? 'tension' : 'compression') + '); cap ' + (per >= 0 ? 'fu ' : 'fc0 ') + f(cap / 1000) + ' kN (fu ' + f(d.fu / 1000) + ', fc0 ' + f(d.fc0 / 1000) + ', fy0 ' + f(d.fy0 / 1000) + '); reaches its cap at ' + f(g, 2) + ' g (linear from 1 and 2 g)');
    return g;
  };
  let best = -1, bp = 0; def.beams.forEach((b, bi) => { if (clsOf(b) !== 'wing') return; const d = DS.beams[bi], per = sol[2][bi] - sol[1][bi], cap = per >= 0 ? d.fu : d.fc0; const r = cap > 0 ? Math.abs(per) / cap : 0; if (r > bp) { bp = r; best = bi; } });
  let pm = -1, pv = 0; def.beams.forEach((b, bi) => { if (clsOf(b) !== 'wing') return; const per = Math.abs(sol[2][bi] - sol[1][bi]); if (per > pv) { pv = per; pm = bi; } });
  console.log(name + ' (' + file + '): wing members ' + def.beams.filter(b => clsOf(b) === 'wing').length + ', root station node ' + C.genLoadStations(def, 0)[0].f);
  const out = {};
  if (watch != null) out.watch = rep(watch, 'beam ' + watch + ' (asked)');
  out.maxPer = rep(pm, 'the wing member with the largest load per g');
  out.maxShare = rep(best, 'the wing member with the largest load per g over its cap (the first to its cap)');
  return out;
}
const W = {};
W.ls4 = wing('LS4 n=97', LS4, 303);
W.sail = wing('sailPlane n=38', 'builds/candidates/sailPlane.json', null);
W.arch = wing('Archaeopteryx n=85', 'builds/archaeopteryx_2026-11-10.json', null);
console.log('\nSUMMARY-DATA ' + JSON.stringify({ rows: Object.values(ROWS).map(R => ({ id: R.id, lam: R.lam, env: R.envMax, envBeam: R.envBeam, envCase: R.envCase, elev: R.elev, verdict: R.FD.verdict, first: R.FD.firstBreak, brokeKey: R.FD.brokeKey, brokeSeam: R.FD.brokeSeam, ls: R.LS.verdict, lsAt: R.LS.breakAt, lsFirst: R.LS.breakFirst })), W }));
console.log('PROBE-END');
