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
function study(name, file, detail) {
  const { def, errors } = loadDef(file);
  console.log('\n######## ' + name + ' (' + file + ') nodes ' + def.nodes.length + ' beams ' + def.beams.length + ' wires(b.tens) ' + def.beams.filter(b => b.tens).length +
    ' zero-k members ' + def.beams.filter(b => !(kT(b) > 0)).length + ' clusters ' + (def.clusters || []).length + ' category ' + (def.spec && def.spec.category) + ' substeps ' + def.params.substeps + (errors && errors.length ? ' LOAD errors ' + JSON.stringify(errors) : ''));
  const sub = def.params.substepsTrue || def.params.substeps;
  const out = {};
  out.free = modes(name + ' FREE (flight system: kTrue??k, all members)', def, { kOf: kT, sub, free: true }, 6, detail);
  out.freeSlack = modes(name + ' FREE, wires slack (b.tens dropped)', def, { kOf: kT, sub, free: true, dropWires: true }, 6, false);
  const b0 = C.genCertBench(def, 0);
  if (b0) out.bench = modes(name + ' BENCH (genLoadStatic system: pinned trestles, the bench pose)', def, { kOf: kT, sub, pinned: b0.pinned, pos: b0.pos }, 0, detail);
  else console.log(name + ' BENCH: genCertBench returned null');
  return { def, out };
}

// ---- (1) the LS4 ----
const LS4 = 'builds/candidates/ls4_2026-11.json';
const res = {};
if (!ONLY.length || ONLY.includes('ls4')) { console.log('== (1) THE LS4'); res.ls4 = study('LS4', LS4, true); }

// ---- (2) the other gliders ----
// GLIDERS: plane_lists.json rows with a file on disk whose RAW card's spec.category (card.spec || card).category is
// 'sailplane'; plus the Archaeopteryx (asked); plus any row with a file whose own row text names a glider/sailplane
const lists = require(path.join(ROOT, 'builds/lists/plane_lists.json'));
const picked = [];
for (const r of lists.planes) {
  if (!r.file || !fs.existsSync(path.join(ROOT, r.file))) continue;
  let cat = null; try { const c = JSON.parse(fs.readFileSync(path.join(ROOT, r.file), 'utf8')); cat = (c.spec || c).category || null; } catch (e) {}
  const why = [];
  if (cat === 'sailplane') why.push('spec.category sailplane');
  if (/archaeopteryx/i.test(r.file) || /archaeopteryx/i.test(r.name)) why.push('the Archaeopteryx (asked)');
  if (/glider|sailplane/i.test(JSON.stringify(r))) why.push('row text names glider/sailplane');
  if (why.length) picked.push({ n: r.n, name: r.name, file: r.file, cat, why });
}
console.log('\n== (2) GLIDER ROWS PICKED: ' + JSON.stringify(picked));
const others = [];
if (!ONLY.length || ONLY.includes('others')) for (const p of picked) {
  if (p.file === LS4) continue;
  try { const s = study('n=' + p.n + ' ' + p.name, p.file, true); others.push({ name: p.name, n: p.n, free: s.out.free && s.out.free.beyond, slack: s.out.freeSlack && s.out.freeSlack.beyond, bench: s.out.bench && s.out.bench.beyond, cat: s.def.spec && s.def.spec.category }); }
  catch (e) { console.log('n=' + p.n + ' ERROR ' + (e && e.stack || e)); others.push({ name: p.name, n: p.n, error: String(e && e.message || e) }); }
}
console.log('\nOTHERS ' + JSON.stringify(others));

// ---- (3) elevUpDuL, traced ----
if (!ONLY.length || ONLY.includes('ls4')) {
  console.log('\n== (3) elevUpDuL on the LS4, traced genCertForces');
  let src = fs.readFileSync(path.join(T, 'flight_core.js'), 'utf8');
  const A1 = '    du = 0;\n    for (let i = 0; i < n * 3; i++) if (dof[i] >= 0) { const d = y[dof[i]]; u[i] += d; if (Math.abs(d) > du) du = Math.abs(d); }\n  }';
  const A2 = '      if (genCertChol(K, N)) return { N, K };';
  if (src.split(A1).length !== 2 || src.split(A2).length !== 2) throw new Error('trace anchors not unique in flight_core.js');
  src = src.replace(A1, A1.slice(0, -4) + '\n    if (globalThis.__TRACE) { let rm = 0, rn = 0; for (let i = 0; i < N; i++) { rm = Math.max(rm, Math.abs(r[i])); rn += r[i] * r[i]; } let fm = 0, fb = -1; for (let q = 0; q < out.length; q++) if (Math.abs(out[q]) > fm) { fm = Math.abs(out[q]); fb = q; } globalThis.__TRACE({ it, ym, du, rmax: rm, rnorm: Math.sqrt(rn), Fmax: fm, Fbeam: fb, tangent: T !== S }); }\n  }')
           .replace(A2, '      if (genCertChol(K, N)) { if (globalThis.__TRACE_SH) globalThis.__TRACE_SH(sh, S.eps); return { N, K }; }');
  // (compiled in memory under a name without .js: the core's freshness check (_core_fresh) skips such a name)
  const m = new Module(path.join(T, 'flight_core_traced'), module); m.filename = path.join(T, 'flight_core_traced'); m.paths = Module._nodeModulePaths(T);
  // (and genCertRelieve, which the core does not export, exposed on this in-memory copy only)
  src += '\n;if (typeof module !== "undefined" && module.exports) module.exports.genCertRelieve = genCertRelieve;\n';
  m._compile(src, m.filename);
  const TC = m.exports; globalThis.__TC = TC;
  const def = TC.buildGen(TC.genMigrateSpec(LB.loadBuild(LS4).spec));
  const nN = def.nodes.length, L = 5.3;
  const VS = TC.genCertSpeeds(def), PS = TC.genCertProbeSim(def);
  console.log('speeds ' + JSON.stringify(VS) + ' limit used ' + L + ' (the certificate printed 5.3)');
  const flight = (() => { let S = null; return () => S || (S = TC.genCertSystem(def, { kOf: b => b.k, sub: def.params.substeps || 24, free: true })); })();
  const tD = TC.genCertAeroLoads(def, PS, { V: VS.VD, nz: 1, trim: true });
  const r = TC.genCertAeroLoads(def, PS, { V: VS.VD, alpha: tD.alpha, de: 1 });
  console.log('trim at VD: alpha ' + f(tD.alpha) + ' rad de ' + f(tD.de) + '; elevUpD probe: alpha ' + f(r.alpha) + ' de ' + f(r.de));
  const Sn = new Uint8Array(nN); for (const st of def.strips) if (st.kind === 'stab') for (const q of st.w) Sn[q[0]] = 1;
  const pct = Math.min(TC.GEN_CERT.tailAsymMax, 1 - 0.1 * (L - 1));
  const F2 = Float64Array.from(r.raw);
  for (let i = 0; i < nN; i++) if (Sn[i] && def.nodes[i].p[2] > 0.01) for (let j = 0; j < 3; j++) F2[i * 3 + j] -= (1 - pct) * (r.raw[i * 3 + j] + (j === 1 ? def.nodes[i].m * 9.81 : 0));
  for (let i = 0; i < F2.length; i++) F2[i] *= TC.GEN_CERT.dynCtl;
  let Fsum = 0; for (let i = 0; i < F2.length; i++) Fsum = Math.max(Fsum, Math.abs(F2[i]));
  console.log('pct ' + f(pct) + ' dynCtl ' + TC.GEN_CERT.dynCtl + ' stab nodes ' + Sn.reduce((a, b) => a + b, 0) + ' max |nodal load| ' + f(Fsum) + ' N');
  const rows = [];
  globalThis.__TRACE = o => rows.push(o);
  globalThis.__TRACE_SH = (sh, eps) => rows.push({ shift: sh, eps });
  const out = TC.genCertForces(flight, TC.genCertRelieve(def, F2));
  delete globalThis.__TRACE; delete globalThis.__TRACE_SH;
  for (const o of rows) console.log('  ' + (o.shift != null ? 'tangent factored with shift ' + f(o.shift) + ' (eps ' + f(o.eps) + ', shift/eps ' + f(o.shift / o.eps, 1) + ')'
    : 'it ' + String(o.it).padStart(2) + ' step(pre-cap) ' + f(o.ym) + ' m du ' + f(o.du) + ' m |r|max ' + f(o.rmax) + ' N |r| ' + f(o.rnorm) + ' N  Fmax ' + f(o.Fmax / 1000) + ' kN on beam ' + o.Fbeam + (o.tangent ? ' [tangent]' : ' [initial K]')));
  let fm = 0, fb = -1; for (let q = 0; q < def.beams.length; q++) if (Math.abs(out[q]) > fm) { fm = Math.abs(out[q]); fb = q; }
  const b = def.beams[fb];
  console.log('END iters ' + out.iters + ' conv ' + f(out.conv) + ' m; Fmax ' + f(fm / 1000) + ' kN on beam ' + fb + ' (' + clsOf(b) + '/' + (b.seam || '-') + ' k ' + f(b.k) + ') -> x dynCtl already applied; beam 312: ' + f(out[312] / 1000) + ' kN');
  let um = 0, ui = -1; for (let i = 0; i < nN * 3; i++) if (Math.abs(out.U(i)) > um) { um = Math.abs(out.U(i)); ui = i; }
  console.log('max |u| ' + f(um) + ' m at node ' + ((ui / 3) | 0) + ' (' + (def.nodes[(ui / 3) | 0].tag || '-') + ') axis ' + (ui % 3));
}

// ---- (3b) genLoadStatic's own three solves (the bench, nz 0 / limit / ult), traced: why NOT SOLVED ----
if (!ONLY.length || ONLY.includes('ls4')) {
  console.log('\n== (3b) genLoadStatic on the LS4: its three solves, traced (the same system and loads it builds)');
  const def = C.buildGen(C.genMigrateSpec(LB.loadBuild(LS4).spec));
  const TC = globalThis.__TC;
  const b0 = TC.genCertBench(def, 0), st = TC.genLoadStations(def, 0);
  console.log('stations ' + st.length + ' root f ' + st[0].f + ' tip f ' + st[st.length - 1].f + '; GEN_LOAD_LIMIT ' + TC.GEN_LOAD_LIMIT + ' GEN_LOAD_ULT ' + TC.GEN_LOAD_ULT);
  let S = null; const sys = () => S || (S = TC.genCertSystem(def, { kOf: kT, sub: def.params.substepsTrue || def.params.substeps, pinned: b0.pinned, pos: b0.pos }));
  for (const nz of [0, TC.GEN_LOAD_LIMIT, TC.GEN_LOAD_ULT]) {
    const bc = nz === 0 ? b0 : TC.genCertBench(def, nz), rows = [];
    globalThis.__TRACE = o => rows.push(o); globalThis.__TRACE_SH = (sh, eps) => rows.push({ shift: sh, eps });
    const out = TC.genCertForces(sys, bc.F);
    delete globalThis.__TRACE; delete globalThis.__TRACE_SH;
    const finite = st.every(s2 => isFinite(out.U(s2.f * 3 + 1)));
    console.log('nz ' + nz + ': iters ' + out.iters + ' conv ' + f(out.conv) + ' m (genLoadStatic needs conv < 1e-3 and finite stations: ' + (out.conv < 1e-3 && finite ? 'OK' : 'FAILS') + '), stations finite ' + finite);
    const show = rows.length <= 16 ? rows : rows.slice(0, 8).concat([{ gap: rows.length - 14 }], rows.slice(-6));
    for (const o of show) console.log('  ' + (o.gap ? '... ' + o.gap + ' rows ...' : o.shift != null ? 'tangent factored with shift ' + f(o.shift) + ' (shift/eps ' + f(o.shift / o.eps, 1) + ')'
      : 'it ' + String(o.it).padStart(2) + ' step(pre-cap) ' + f(o.ym) + ' m du ' + f(o.du) + ' m |r|max ' + f(o.rmax) + ' N  Fmax ' + f(o.Fmax / 1000) + ' kN on beam ' + o.Fbeam + (o.tangent ? ' [tangent]' : ' [initial K]')));
  }
}
console.log('\nPROBE-END');
