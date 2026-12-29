#!/usr/bin/env node
// GATE DEPOSITCOST (PERF-LEAD, 10 Dec 2026) - the mud and dust on the aeroplane are blurred only where there can be any.
//
// The user's log of 9 Dec (an RTX 3080, 18 fps at HOME's take-off): every 0.25 s of a roll one frame took 22 ms more than its neighbours. It
// was ground_deposit.js smooth(): seven numbers a cell through six passes over the whole box the dust had touched, most of it air. Now it
// walks the runs of cells within the kernel's reach of the airframe.
//   1. THE SAME NUMBERS - the old function, kept below word for word, on the same grid and the same hits, washes and clears: every cell's
//      cover, film and wetness equal to the bit, and the texture's bytes as app.js writes them
//   2. THE COST - the cells walked against the box's; and the two timed in turn on the same work (a ratio, never ms)
//   3. THE CONTROL - runs that stop one cell short of the kernel's reach must be caught
//
// node tools/_depositcost_check.js [--show]
'use strict';
const path = require('path'), GD = require(path.join(__dirname, '..', 'src', 'viewer', 'ground_deposit.js')), K = GD.K;
let fails = 0; const verdict = (ok, s) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + s); };
let seed = 91210; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
// ---- the function as it was (master 172211c1c), word for word
const old = (() => {
  function smooth(G, box) {
    const nx = G.nx, ny = G.ny, nz = G.nz, N4 = G.N * 4, F = 7;   // (a cell: the 4 mud covers, the dust film's, the wetness, the weight)
    if (!G.cov) { G.cov = new Float32Array(N4); G.cov2 = new Float32Array(G.N * 2); G._t = new Float32Array(G.N * F); G._u = new Float32Array(G.N * F); box = null; }
    // a hit changes its kernel (the dirty box) and the blur reaches 2 cells further; the reads 2 more (stale beyond: unused)
    const B = box ? [Math.max(0, box[0] - 2), Math.max(0, box[1] - 2), Math.max(0, box[2] - 2), Math.min(nx - 1, box[3] + 2), Math.min(ny - 1, box[4] + 2), Math.min(nz - 1, box[5] + 2)]
                  : [0, 0, 0, nx - 1, ny - 1, nz - 1];
    if (B[3] < B[0]) return G.cov;
    const A = G.cov, A2 = G.cov2, T = G._t, U = G._u, D0 = K.D0;
    const lo = [Math.max(0, B[0] - 2), Math.max(0, B[1] - 2), Math.max(0, B[2] - 2)], hi = [Math.min(nx - 1, B[3] + 2), Math.min(ny - 1, B[4] + 2), Math.min(nz - 1, B[5] + 2)];
    for (let k = lo[2]; k <= hi[2]; k++) for (let j = lo[1]; j <= hi[1]; j++) for (let i = lo[0]; i <= hi[0]; i++) {
      const c = (k * ny + j) * nx + i, q = c * 4, t = c * F, w = G.occ[c] === 1 ? 1 : 0;
      for (let b = 0; b < 4; b++) T[t + b] = w ? 1 - Math.exp(-G.dep[q + b] / D0) : 0;
      T[t + 4] = w ? 1 - Math.exp(-G.dust[c] / K.D0d) : 0; T[t + 5] = w ? G.wet[c] : 0;
      T[t + 6] = w;
    }
    const pass = (src, dst, ax) => {
      const st = ax === 0 ? F : ax === 1 ? nx * F : nx * ny * F, n = ax === 0 ? nx : ax === 1 ? ny : nz;
      for (let k = lo[2]; k <= hi[2]; k++) for (let j = lo[1]; j <= hi[1]; j++) for (let i = lo[0]; i <= hi[0]; i++) {
        const t = ((k * ny + j) * nx + i) * F, at = ax === 0 ? i : ax === 1 ? j : k;
        const tm = at > (ax === 0 ? lo[0] : ax === 1 ? lo[1] : lo[2]) ? t - st : t, tp = at < (ax === 0 ? hi[0] : ax === 1 ? hi[1] : hi[2]) ? t + st : t;
        for (let b = 0; b < F; b++) dst[t + b] = 0.25 * src[tm + b] + 0.5 * src[t + b] + 0.25 * src[tp + b];
      }
    };
    pass(T, U, 0); pass(U, T, 1); pass(T, U, 2); pass(U, T, 0); pass(T, U, 1); pass(U, T, 2);
    for (let k = B[2]; k <= B[5]; k++) for (let j = B[1]; j <= B[4]; j++) for (let i = B[0]; i <= B[3]; i++) {
      const c = (k * ny + j) * nx + i, q = c * 4, t = c * F, w = T[t + 6];
      if (w > 0.02) { for (let b = 0; b < 4; b++) A[q + b] = Math.min(1, T[t + b] / w); A2[c * 2] = Math.min(1, T[t + 4] / w); A2[c * 2 + 1] = Math.min(1, T[t + 5] / w); }
      else { A[q] = A[q + 1] = A[q + 2] = A[q + 3] = 0; A2[c * 2] = A2[c * 2 + 1] = 0; }
    }
    G.covVer = G.ver;
    return A;
  }
  return smooth; })();
// ---- an aeroplane of a Cessna 172's size: skins only (a fuselage, a wing, a tailplane, a fin, two legs), a tyre each side
function plane(h) {
  const T = [], P = [], quad = (a, b, c, d, p) => { T.push(...a, ...b, ...c, ...a, ...c, ...d); P.push(p, p); };
  const box = (x0, x1, y0, y1, z0, z1, p) => { const v = (i, j, k) => [i ? x1 : x0, j ? y1 : y0, k ? z1 : z0];
    quad(v(0,0,0), v(1,0,0), v(1,1,0), v(0,1,0), p); quad(v(0,0,1), v(1,0,1), v(1,1,1), v(0,1,1), p); quad(v(0,0,0), v(1,0,0), v(1,0,1), v(0,0,1), p); quad(v(0,1,0), v(1,1,0), v(1,1,1), v(0,1,1), p); quad(v(0,0,0), v(0,1,0), v(0,1,1), v(0,0,1), p); quad(v(1,0,0), v(1,1,0), v(1,1,1), v(1,0,1), p); };
  box(-0.55, 0.55, -2, 5.6, 0.6, 1.7, 1); box(-5.5, 5.5, 0, 1.6, 1.95, 2.15, 1); box(-1.7, 1.7, 5, 6, 1.2, 1.3, 1); box(-0.05, 0.05, 5, 6.2, 1.3, 2.6, 1);
  for (const s of [-1, 1]) { box(s * 1.2 - 0.04, s * 1.2 + 0.04, 0.5, 0.65, 0.4, 1, 1); box(s * 1.3 - 0.08, s * 1.3 + 0.08, 0.35, 0.8, 0, 0.45, 2); }
  return GD.make(Float32Array.from(T), Uint8Array.from(P), { h, zLow: 0 });
}
const twin = G => { const o = Object.assign({}, G); for (const k of ['occ', 'dep', 'dust', 'wet']) o[k] = G[k].slice(); o.dirty = G.dirty.slice(); for (const k of ['cov', 'cov2', '_t', '_u', '_runs', '_row']) delete o[k]; return o; };
// a burst of hits on the airframe near a point, written the way deposit() and dustRays() leave a grid: the numbers, the dirty box
function hits(G, cells, n, wide) {
  const c0 = cells[Math.floor(rnd() * cells.length)], nx = G.nx, ny = G.ny, at = c => [c % nx, Math.floor(c / nx) % ny, Math.floor(c / (nx * ny))], p0 = at(c0), d = [G.nx, G.ny, G.nz, -1, -1, -1];
  for (let i = 0, t = 0; i < n && t < n * 60; t++) { const c = cells[Math.floor(rnd() * cells.length)], p = at(c); if (!wide && Math.abs(p[0] - p0[0]) + Math.abs(p[1] - p0[1]) + Math.abs(p[2] - p0[2]) > 24) continue; i++;
    if (rnd() < 0.5) { G.dep[c * 4 + Math.floor(rnd() * 4)] += rnd() * K.D0; G.wet[c] = rnd(); } else G.dust[c] += rnd() * K.D0d;
    for (let a = 0; a < 3; a++) { d[a] = Math.min(d[a], p[a]); d[a + 3] = Math.max(d[a + 3], p[a]); } }
  return d;
}
// app.js gdUpload's bytes: the old loop over the box's z slabs, the new one over the runs
const bytesOld = (G, bm, bf, k0, k1) => { const S = G.nx * G.ny, C = G.cov, C2 = G.cov2; for (let c = k0 * S, e = (k1 + 1) * S; c < e; c++) { const q = c * 4; for (let b = 0; b < 4; b++) bm[q + b] = 255 * C[q + b] + 0.5; bf[c * 2] = 255 * C2[c * 2] + 0.5; bf[c * 2 + 1] = 255 * C2[c * 2 + 1] + 0.5; } };
const bytesNew = (G, bm, bf, k0, k1) => { const C = G.cov, C2 = G.cov2; GD.eachRun(G, 0, 0, k0, G.nx - 1, G.ny - 1, k1, (c0, c1) => { for (let c = c0; c <= c1; c++) { const q = c * 4; for (let b = 0; b < 4; b++) bm[q + b] = 255 * C[q + b] + 0.5; bf[c * 2] = 255 * C2[c * 2] + 0.5; bf[c * 2 + 1] = 255 * C2[c * 2 + 1] + 0.5; } }); };
const differ = (a, b) => { let n = 0; for (let i = 0; i < a.length; i++) if (!Object.is(a[i], b[i]) && a[i] !== b[i]) n++; return n; };
function compare(h, rounds) {
  const A = plane(h), cells = []; for (let c = 0; c < A.N; c++) if (A.occ[c] === 1) cells.push(c);
  const B = twin(A), ba = new Uint8Array(A.N * 4), fa = new Uint8Array(A.N * 2), bb = new Uint8Array(A.N * 4), fb = new Uint8Array(A.N * 2); let bad = 0, badB = 0, live = 0, tO = 0, tN = 0;
  for (let r = 0; r < rounds; r++) {
    let d = hits(A, cells, 5 + Math.floor(rnd() * 400), rnd() < 0.5);
    if (r % 9 === 7) { for (let c = 0; c < A.N; c++) { A.dust[c] *= 0.5; A.wet[c] *= 0.7; } d = null; }   // (a wash: everything)
    if (r === rounds - 2) { A.dep.fill(0); A.dust.fill(0); A.wet.fill(0); d = null; }                      // (a clear)
    B.dep.set(A.dep); B.dust.set(A.dust); B.wet.set(A.wet);
    const k0 = Math.max(0, (d ? d[2] : 0) - 4), k1 = Math.min(A.nz - 1, (d ? d[5] : A.nz - 1) + 4);
    const t0 = process.hrtime.bigint(); old(A, d); bytesOld(A, ba, fa, k0, k1); const t1 = process.hrtime.bigint(); GD.smooth(B, d); bytesNew(B, bb, fb, k0, k1); const t2 = process.hrtime.bigint();
    if (r > 3) { tO += Number(t1 - t0); tN += Number(t2 - t1); }
    bad += differ(A.cov, B.cov) + differ(A.cov2, B.cov2); badB += differ(ba, bb) + differ(fa, fb); for (let i = 0; i < A.cov.length; i += 4) if (A.cov[i] > 0) live++;
  }
  return { A, B, bad, badB, live, tO: tO / 1e6 / (rounds - 4), tN: tN / 1e6 / (rounds - 4) };
}
for (const [h, n] of [[0.08, 30], [0.1, 20], [0.17, 20]]) { const r = compare(h, n);
  verdict(r.live > 1000 && r.bad === 0 && r.badB === 0, 'a cell of ' + h + ' m, ' + [r.A.nx, r.A.ny, r.A.nz].join(' x ') + ': ' + n + ' updates, ' + r.bad + ' numbers differ, ' + r.badB + ' bytes');
  if (h === 0.08) { verdict(r.B.runCells < 0.35 * r.B.N, 'the cells walked: ' + r.B.runCells + ' of ' + r.B.N + ' (' + (100 * r.B.runCells / r.B.N).toFixed(0) + ' %)');
    verdict(r.tN < 0.5 * r.tO, 'the same work timed in turn: ' + r.tN.toFixed(1) + ' ms against ' + r.tO.toFixed(1) + ' (under half)'); } }
{ // the control: every run one cell short at each end
  const A = plane(0.08), cells = []; for (let c = 0; c < A.N; c++) if (A.occ[c] === 1) cells.push(c); const B = twin(A);
  hits(A, cells, 400, true); B.dep.set(A.dep); B.dust.set(A.dust); B.wet.set(A.wet); old(A, null);
  GD.eachRun(B, 0, 0, 0, 0, 0, 0, () => {}); for (let i = 0; i < B._runs.length; i += 2) if (B._runs[i + 1] - B._runs[i] > 2) { B._runs[i]++; B._runs[i + 1]--; }
  GD.smooth(B, null); const n = differ(A.cov, B.cov) + differ(A.cov2, B.cov2);
  verdict(n > 0, 'the control, the runs a cell short: ' + n + ' numbers differ - the comparison does see it'); }
{ // 4. THE DRYING SPREAD (WS-818, 29 Dec): the page's own gdDryStart / gdDryStep (cut from app.js) against the wash as it was (the
  // whole grid dirty, smoothed again, every byte written): the same wetness to the float's rounding, the same bytes within one step,
  // nothing else touched; one layer a step at a budget of 0 ms, the texture sent once, at the end. And its control: a factor squared.
  const fs = require('fs'), src = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'app.js'), 'utf8');
  const i = src.indexOf('  function gdDryStart(f) {'), j = i < 0 ? -1 : src.indexOf('  function gdFrame(dt) {', i);
  if (j < 0) verdict(false, 'the drying spread: gdDryStart ... gdFrame not found in app.js');
  else {
    const page = new Function('GROUND_DEPOSIT', 'GDX', src.slice(i, j) + '\nreturn { start: gdDryStart, step: gdDryStep };');
    // (the control dries 120 s, not 5: at 5 s the factor is 0.984 (tDry 300) and its square moves a byte only where the wetness
    // passes ~0.25 (55 cells at W3, 29 Dec); at 120 s (0.67) a wrong factor is several bytes off on every wet cell - the bar of 100
    // is then a tenth of the wet cells the first verdict asks for)
    const run = (sq, dt = 5) => {
      const A = plane(0.08), cells = []; for (let c = 0; c < A.N; c++) if (A.occ[c] === 1) cells.push(c);
      const d = hits(A, cells, 3000, true), B = twin(A), fa = new Uint8Array(A.N * 2), ba = new Uint8Array(A.N * 4), fb = new Uint8Array(A.N * 2), bb = new Uint8Array(A.N * 4);
      GD.smooth(A, null); GD.smooth(B, null); bytesNew(B, bb, fb, 0, B.nz - 1);
      GD.wash(A, dt, 0, null); GD.smooth(A, null); bytesNew(A, ba, fa, 0, A.nz - 1);                     // (as it was: everything again)
      const v0 = B.ver, d0 = B.dirty.join(), mud0 = B.cov.slice(), dust0 = [], ups = [];
      for (let c = 0; c < B.N; c++) dust0.push(B.cov2[c * 2]);
      const dry = GD.wash(B, dt, 0, null, true);
      const GDX = { G: B, lit: d.slice(), bFw: fb, tFw: { set needsUpdate(x) { ups.push(P.GDX.dry ? 'mid' : 'end'); } }, dry: null }, P = page(GD, GDX); P.GDX = GDX;
      P.start(sq ? dry * dry : dry); let steps = 0; while (GDX.dry && steps < 10000) { P.step(0); steps++; }
      let dw = 0, db = 0, dbig = 0, live = 0;
      for (let c = 0; c < A.N; c++) { const e = Math.abs(A.cov2[c * 2 + 1] - B.cov2[c * 2 + 1]); if (e > dw) dw = e; if (A.cov2[c * 2 + 1] > 0.02) live++;
        const q = Math.abs(fa[c * 2 + 1] - fb[c * 2 + 1]); if (q) db++; if (q > 1) dbig++; }
      const other = differ(mud0, B.cov) + B.cov2.reduce((n, x, k) => n + (k % 2 === 0 && x !== dust0[k / 2] ? 1 : 0), 0) + differ(fa.filter((x, k) => k % 2 === 0), fb.filter((x, k) => k % 2 === 0));
      return { dry, dw, db, dbig, live, other, steps, ups, ver: B.ver === v0 && B.dirty.join() === d0, layers: Math.min(B.nz - 1, d[5] + 2) - Math.max(0, d[2] - 2) + 1 };
    };
    const r = run(false), c = run(true, 120);
    verdict(r.dry > 0 && r.dry < 1 && r.live > 1000 && r.dw < 1e-6 && r.dbig === 0 && r.other === 0 && r.ver,
      'the drying spread: ' + r.live + ' wet cells, the wetness within ' + r.dw.toExponential(1) + ' of the full smooth, ' + r.db + ' bytes a step off (rounding), ' + r.dbig + ' more; the mud, the dust film and ver untouched');
    verdict(r.steps === r.layers && r.ups.length === 1 && r.ups[0] === 'end', 'the drying spread: ' + r.steps + ' steps for ' + r.layers + ' layers at a budget of 0 ms, the wetness texture sent ' + r.ups.join(', '));
    verdict(c.dbig > 100 && c.dw > 1e-3, 'the control, the factor squared (a 120-s drying): ' + c.dbig + ' bytes more than a step off of ' + c.live + ' wet cells - the comparison does see it');
  }
}
console.log('GATE DEPOSITCOST: ' + (fails ? 'FAIL (' + fails + ')' : 'PASS'));
process.exit(fails ? 1 : 0);
