// arch_ring.js - deform-archmodes parts 2-4 (WORKER-10's helper): the ringing of the stab-on-boom modes in the running solver.
// Run from flyDiy/ (built): node ../ci/deform-archmodes/arch_ring.js off|on|ap
//   off: motor OFF, trimmed and frozen (part 2); on: motor at full throttle, frozen (part 3); ap: the autopilot flying, motor on (part 4)
'use strict';
const path = require('path'), fs = require('fs');
const L = require('./arch_lib.js'), C = L.C;
const MODE = process.argv[2] || 'off';
const MJ = JSON.parse(fs.readFileSync(path.join(__dirname, 'arch_modes.json'), 'utf8'));
const f = (x, n = 3) => (x == null || !isFinite(x)) ? String(x) : (Math.abs(x) >= 1e4 || (Math.abs(x) < 1e-3 && x !== 0) ? (+x).toExponential(n) : (+x).toFixed(n));
const WATCH = [535, 536, 581, 582], SUB_DEC = 20;                    // the log: every 20th substep (600 Hz at 200 substeps a frame)
const def = L.newDef(), n = def.nodes.length;
// ---- small linear algebra: Horn's rotation (def frame -> sim frame), mass-weighted ----
function eig4(M) { // Jacobi on a symmetric 4x4: returns the eigenvector of the largest eigenvalue
  const a = M.map(r => r.slice()), V = [[1,0,0,0],[0,1,0,0],[0,0,1,0],[0,0,0,1]];
  for (let sweep = 0; sweep < 50; sweep++) for (let p = 0; p < 3; p++) for (let q = p + 1; q < 4; q++) {
    if (Math.abs(a[p][q]) < 1e-15) continue;
    const th = (a[q][q] - a[p][p]) / (2 * a[p][q]), t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
    for (let k = 0; k < 4; k++) { const akp = a[k][p], akq = a[k][q]; a[k][p] = c * akp - s * akq; a[k][q] = s * akp + c * akq; }
    for (let k = 0; k < 4; k++) { const apk = a[p][k], aqk = a[q][k]; a[p][k] = c * apk - s * aqk; a[q][k] = s * apk + c * aqk; }
    for (let k = 0; k < 4; k++) { const vkp = V[k][p], vkq = V[k][q]; V[k][p] = c * vkp - s * vkq; V[k][q] = s * vkp + c * vkq; } }
  let bi = 0; for (let i = 1; i < 4; i++) if (a[i][i] > a[bi][bi]) bi = i; return [V[0][bi], V[1][bi], V[2][bi], V[3][bi]]; }
function fitR(P, Q, m) { // R with Q_i - cQ ~ R (P_i - cP)
  const cP = [0, 0, 0], cQ = [0, 0, 0]; let M = 0; for (let i = 0; i < n; i++) { M += m[i]; for (let k = 0; k < 3; k++) { cP[k] += m[i] * P[i][k]; cQ[k] += m[i] * Q[i * 3 + k]; } }
  for (let k = 0; k < 3; k++) { cP[k] /= M; cQ[k] /= M; }
  const S = [[0,0,0],[0,0,0],[0,0,0]]; for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) S[a][b] += m[i] * (P[i][a] - cP[a]) * (Q[i * 3 + b] - cQ[b]);
  const [Sxx, Sxy, Sxz] = S[0], [Syx, Syy, Syz] = S[1], [Szx, Szy, Szz] = S[2];
  const N4 = [[Sxx + Syy + Szz, Syz - Szy, Szx - Sxz, Sxy - Syx], [Syz - Szy, Sxx - Syy - Szz, Sxy + Syx, Szx + Sxz], [Szx - Sxz, Sxy + Syx, -Sxx + Syy - Szz, Syz + Szy], [Sxy - Syx, Szx + Sxz, Syz + Szy, -Sxx - Syy + Szz]];
  const [q0, qx, qy, qz] = eig4(N4);
  return [[q0*q0+qx*qx-qy*qy-qz*qz, 2*(qx*qy-q0*qz), 2*(qx*qz+q0*qy)], [2*(qx*qy+q0*qz), q0*q0-qx*qx+qy*qy-qz*qz, 2*(qy*qz-q0*qx)], [2*(qx*qz-q0*qy), 2*(qy*qz+q0*qx), q0*q0-qx*qx-qy*qy+qz*qz]]; }
const rot = (R, u) => [R[0][0] * u[0] + R[0][1] * u[1] + R[0][2] * u[2], R[1][0] * u[0] + R[1][1] * u[1] + R[1][2] * u[2], R[2][0] * u[0] + R[2][1] * u[1] + R[2][2] * u[2]];
// ---- signal analysis ----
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
function dashZeta(sim, r) { const u = r.u, P = def.nodes.map(q => q.p); let s = 0;
  sim.beams.forEach(b => { if (!(b.c > 0)) return; let ex = P[b.b][0] - P[b.a][0], ey = P[b.b][1] - P[b.a][1], ez = P[b.b][2] - P[b.a][2]; const Lb = Math.hypot(ex, ey, ez); ex /= Lb; ey /= Lb; ez /= Lb;
    const d = (u[b.b * 3] - u[b.a * 3]) * ex + (u[b.b * 3 + 1] - u[b.a * 3 + 1]) * ey + (u[b.b * 3 + 2] - u[b.a * 3 + 2]) * ez; s += b.c * d * d; });
  return s / (2 * 2 * Math.PI * r.hz); }
module.exports = { fitR, rot, spectrum, bandpass, decay, dashZeta, f, WATCH, SUB_DEC, def, MJ };
if (require.main !== module) return;

const log = s => { console.log(s); };
const t00 = Date.now();
const motor = MODE !== 'off';
log('deform-archmodes ' + (MODE === 'off' ? 'PART 2 (motor OFF, controls frozen at trim)' : MODE === 'on' ? 'PART 3 (motor at FULL throttle, controls frozen)' : 'PART 4 (the autopilot flying, motor on)') + ' - ' + L.FILE + ', certificate attached (genCertAttach) before makeSim, damage on (sim.damage() live), still air (W.setWind(null)), 600 m over Jolene HOME');
const TR = L.trimCapture(def, { V: 17.8, motor: false, Tcap: 40 });   // every part starts from the motor-OFF trim: a whole aeroplane to snap (the motor-on capture broke 535/582: arch_ring_on_capture.out)
if (TR.bad) { log('the trim capture went BAD (sim.stats().bad)'); process.exit(1); }
let sim = TR.sim; const o0 = sim.out;
log('HOW IT IS HELD: a capture controller flew it 40 s, motor OFF (elevator: PI pitch-attitude hold, the attitude asked for by a slow PI on V - 17.8 m/s; ailerons: wings level, P on roll + D on roll rate; rudder: yaw-rate damper), then the controls were FROZEN at their means over its last 8 s: de ' + f(TR.ctl.de, 4) + ', da ' + f(TR.ctl.da, 5) + ', dr ' + f(TR.ctl.dr, 5) + ', thr ' + TR.ctl.thr + '. At hand-over: V ' + f(o0.V, 2) + ' m/s, nz ' + f(o0.nz, 3) + ' g, pitch ' + f(o0.pitch * 57.3, 2) + ' deg, roll ' + f(o0.roll * 57.3, 3) + ' deg, alpha ' + f(o0.alpha * 57.3, 2) + ' deg, vs ' + f(o0.vs, 2) + ' m/s (flight path ' + f(Math.asin(o0.vs / o0.V) * 57.3, 2) + ' deg), members broken so far ' + sim.damage().broken.length);
if (TR.log.some(e => e.broken)) log('  breaks during the capture: ' + JSON.stringify(TR.log.filter(e => e.broken)));
// dashpot zeta, analytic
log('THE MEMBERS\' OWN DASHPOTS (b.c in the beam pass: F = k (L - L0) + c vrel), the modal damping they give each mode (u^T C u / 2 omega, the def\'s shape): ' + MJ.rows.map(r => 'mode ' + r.k + ' ' + f(r.hz, 2) + ' Hz zeta ' + f(dashZeta(sim, r), 4)).join(', '));
const S0 = sim.snap(); if (!S0) { log('snap() refused (the aeroplane is not whole)'); process.exit(1); }
const mass = def.nodes.map((q, i) => sim.m[i]);
// put the trimmed state back: unsnap refuses a sim that has yielded or broken (whole() false) - then a FRESH sim of the same def takes it (unsnap's own contract)
let fresh = 0;
let forceFresh = false;
function restore() { if (!forceFresh && sim.unsnap(S0)) return; sim = C.makeSim(def, L.W); sim.reset(0); fresh++; if (!sim.unsnap(S0)) throw new Error('unsnap into a fresh sim refused'); }
// the run: T s after the state S0, an optional kick, the four members' forces and the modal coordinates logged every SUB_DEC substeps
function run(T, kick, ap, mot) {
  if (!ap) restore(); sim.ctl.de = TR.ctl.de; sim.ctl.da = TR.ctl.da; sim.ctl.dr = TR.ctl.dr; sim.ctl.thr = TR.ctl.thr;
  if (mot) { for (let i = 0; i < sim.eng.length; i++) sim.setEngine(i, { key: 'both', running: true }); }
  const R = fitR(def.nodes.map(q => q.p), sim.p, mass), rec = { t: [], F: WATCH.map(() => []), P: [], da: [], de: [], rpm: [], thrust: [], brk: [] };
  const sub = def.params.substeps, dtS = 1 / 60 / sub; let ks = 0, tS = 0;
  if (kick && kick.mode) { const r = MJ.rows.find(x => x.k === kick.mode); let vmax = 0; const dv = [];
    for (let i = 0; i < n; i++) { const w = rot(R, [r.u[i * 3], r.u[i * 3 + 1], r.u[i * 3 + 2]]); dv.push(w); vmax = Math.max(vmax, Math.hypot(...w)); }
    const a = kick.v / vmax; for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) sim.v[i * 3 + k] += a * dv[i][k]; }
  sim.onSubstep = (s, dt) => {
    tS += dt;
    if (kick && kick.pulse && tS <= kick.pulse.T) for (const [ni, sg] of kick.pulse.nodes) sim.v[ni * 3 + 1] += sg * kick.pulse.F / sim.m[ni] * dt;
    if (++ks % SUB_DEC) return;
    rec.t.push(tS); WATCH.forEach((bi, j) => rec.F[j].push(L.axialF(sim, bi))); rec.P.push(Float64Array.from(sim.p));
  };
  let nb0 = sim.damage().broken.length;
  for (let fr = 0; fr < T * 60; fr++) {
    if (mot) sim.ctl.thr = mot.ramp ? Math.min(mot.thr, mot.thr * fr / (60 * mot.ramp)) : mot.thr;
    if (ap) { ap.update(1 / 60); if (mot && mot.hold) sim.ctl.thr = mot.thr; rec.da.push(sim.ctl.da); rec.de.push(sim.ctl.de); }
    sim.step(1 / 60);
    rec.rpm.push((sim.out.rpm && sim.out.rpm[0]) || 0); rec.thrust.push(sim.out.thrust || 0);
    const bn = sim.damage().broken; if (bn.length > nb0) { rec.brk.push({ t: +((fr + 1) / 60).toFixed(3), m: bn.slice(nb0), thr: +sim.ctl.thr.toFixed(3), thrust: +(sim.out.thrust || 0).toFixed(1), rpm: +((sim.out.rpm && sim.out.rpm[0]) || 0).toFixed(0) }); nb0 = bn.length; }
    if (sim.stats().bad) { rec.bad = true; break; } }
  sim.onSubstep = null; rec.yields = sim.damage().yields; rec.fresh = fresh; rec.R = R; rec.broken = sim.damage().broken.slice(); rec.out = Object.assign({}, sim.out);
  return rec;
}
// modal coordinate of mode k: q(t) = sum m_i (R u_i) . (p_i(t) - p_i,base(t))
function modal(rec, base, k) { const r = MJ.rows.find(x => x.k === k), R = rec.R, w = []; for (let i = 0; i < n; i++) w.push(rot(R, [r.u[i * 3], r.u[i * 3 + 1], r.u[i * 3 + 2]]));
  return rec.P.map((P, j) => { const B = base.P[j]; let q = 0; for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) q += mass[i] * w[i][c] * (P[i * 3 + c] - B[i * 3 + c]); return q; }); }
const FS = 60 * def.params.substeps / SUB_DEC;
module.exports.run = run; module.exports.modal = modal;
const T = 3;
const base = run(T, null);
const anti = rec => rec.F[1].map((v, j) => 0.5 * (v - rec.F[3][j])), sym = rec => rec.F[1].map((v, j) => 0.5 * (v + rec.F[3][j]));
const A0 = anti(base), S0s = sym(base);
const rms = x => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length), mean = x => x.reduce((s, v) => s + v, 0) / x.length;
log('\nBASELINE (no kick, ' + T + ' s, frozen): 536 mean ' + f(mean(base.F[1]), 2) + ' N, 582 mean ' + f(mean(base.F[3]), 2) + ' N, 535 ' + f(mean(base.F[0]), 2) + ', 581 ' + f(mean(base.F[2]), 2) + ' N; antisym (536-582)/2: mean ' + f(mean(A0), 3) + ' N, rms about its mean ' + f(rms(A0.map(v => v - mean(A0))), 4) + ' N, peak-to-peak ' + f(Math.max(...A0) - Math.min(...A0), 4) + ' N; its spectrum peak (2-30 Hz) ' + (s => f(s.pk[0], 2) + ' Hz ' + f(s.pk[1], 4) + ' N')(spectrum(A0, FS, 2, 30)) + '; broken ' + base.broken.length + '; at the end V ' + f(base.out.V, 2) + ' nz ' + f(base.out.nz, 3));
const series = (x, every) => x.filter((v, j) => j % every === 0).map(v => f(v, 2)).join(' ');
const report = (name, rec) => {
  if (rec.bad) { log(name + ': the sim went BAD'); return null; }
  const A = anti(rec).map((v, j) => v - A0[j]), Sy = sym(rec).map((v, j) => v - S0s[j]);
  const sp = spectrum(A, FS, 2, 30), res = { name };
  log('\n' + name + ': yields ' + rec.yields + ', broken ' + rec.broken.length + (rec.broken.length ? ' ' + JSON.stringify(rec.broken).slice(0, 200) : ''));
  log('  the kick\'s antisymmetric force in 536/582 ((F536 - F582)/2 minus the baseline\'s): peak ' + f(Math.max(...A.map(Math.abs)), 3) + ' N; spectrum peak (2-30 Hz) ' + f(sp.pk[0], 2) + ' Hz (' + f(sp.pk[1], 3) + ' N); the symmetric part peak ' + f(Math.max(...Sy.map(Math.abs)), 3) + ' N');
  log('  the top spectral lines: ' + sp.out.filter((q, j, a) => j > 0 && j < a.length - 1 && q[1] >= a[j - 1][1] && q[1] >= a[j + 1][1]).sort((a, b) => b[1] - a[1]).slice(0, 5).map(q => f(q[0], 2) + ' Hz ' + f(q[1], 3) + ' N').join(', '));
  for (const k of [7, 9, 1, 2]) {
    const q = modal(rec, base, k), r = MJ.rows.find(x => x.k === k), d = decay(q, FS, r.hz, 0.15, T);
    const dF = decay(A, FS, r.hz, 0.15, T);
    log('  mode ' + k + ' (' + f(r.hz, 2) + ' Hz in the eigen-solve): modal coordinate peak ' + f(Math.max(...q.map(Math.abs)), 5) + ' kg^0.5 m; band-passed at ' + f(r.hz, 2) + ' Hz: ringing ' + f(d.f, 2) + ' Hz, sigma ' + f(d.sigma, 3) + ' 1/s -> ' + (d.sigma >= 0 ? 'zeta ' + f(d.zeta, 4) + ', log decrement ' + f(d.logdec, 4) : 'GROWTH ' + f(-d.sigma, 3) + ' 1/s (zeta ' + f(d.zeta, 4) + ')') + ' over ' + d.nPk + ' peaks (amplitude ' + f(d.a0, 5) + ' -> ' + f(d.a1, 5) + ')' +
      '; the same filter on the 536/582 antisymmetric force: ' + f(dF.f, 2) + ' Hz, ' + (dF.sigma >= 0 ? 'zeta ' + f(dF.zeta, 4) + ', log decrement ' + f(dF.logdec, 4) : 'GROWTH ' + f(-dF.sigma, 3) + ' 1/s') + ' (' + f(dF.a0, 3) + ' -> ' + f(dF.a1, 3) + ' N)');
    res['m' + k] = { f: d.f, zeta: d.zeta, logdec: d.logdec, sigma: d.sigma, fF: dF.f, zetaF: dF.zeta, logdecF: dF.logdec };
  }
  log('  536 axial force, the kick minus the baseline, every 5 ms for the first 1 s (N): ' + series(rec.F[1].map((v, j) => v - base.F[1][j]).slice(0, FS), 3));
  log('  582 the same: ' + series(rec.F[3].map((v, j) => v - base.F[3][j]).slice(0, FS), 3));
  return res;
};
module.exports.report = report;
const out = {};
if (MODE === 'off' || MODE === 'on') {
  out.k9 = report('KICK: mode 9\'s shape as a velocity (0.10 m/s at its fastest node)', run(T, { mode: 9, v: 0.10 }));
  out.k7 = report('KICK: mode 7\'s shape as a velocity (0.10 m/s at its fastest node)', run(T, { mode: 7, v: 0.10 }));
  // the stab tips: the outermost HF nodes each side (mode 9's largest), an antisymmetric vertical pulse 0.05 s
  const tips = [...def.nodes.keys()].filter(i => /^H/.test(def.nodes[i].tag || '')).sort((a, b) => Math.abs(def.nodes[b].p[MJ.lat]) - Math.abs(def.nodes[a].p[MJ.lat])).slice(0, 2);
  out.kp = report('KICK: 0.05 s antisymmetric vertical pulse, 20 N, on the stab tips ' + tips.map(i => i + '(' + def.nodes[i].tag + ', ' + 'xyz'[MJ.lat] + ' ' + f(def.nodes[i].p[MJ.lat], 3) + ')').join(' and '), run(T, { pulse: { T: 0.05, F: 20, nodes: [[tips[0], def.nodes[tips[0]].p[MJ.lat] > 0 ? 1 : -1], [tips[1], def.nodes[tips[1]].p[MJ.lat] > 0 ? 1 : -1]] } }));
}
// ---- self-excitation: the frozen (or flown) aeroplane left alone for TS s, no kick: does the 536/582 antisymmetric ringing appear or grow? ----
const selfRing = (name, rec, TS) => {
  const A = anti(rec), half = Math.floor(A.length / 2), m0 = mean(A);
  const r1 = rms(A.slice(0, half).map(v => v - m0)), r2 = rms(A.slice(half).map(v => v - m0)), sp = spectrum(A, FS, 2, 30);
  const bp = bandpass(A, FS, sp.pk[0], 3), e1 = rms(bp.slice(0, half)), e2 = rms(bp.slice(half));
  const d = decay(A, FS, sp.pk[0], 0.5, TS);
  log('\n' + name + ': the antisymmetric force (F536 - F582)/2 over ' + TS + ' s: mean ' + f(m0, 3) + ' N, rms about the mean first half ' + f(r1, 4) + ' N / second half ' + f(r2, 4) + ' N; spectrum peak (2-30 Hz) ' + f(sp.pk[0], 2) + ' Hz ' + f(sp.pk[1], 4) + ' N; band-passed at that line: rms ' + f(e1, 4) + ' -> ' + f(e2, 4) + ' N (x' + f(e2 / (e1 || 1e-30), 3) + '), the envelope fit ' + (d.sigma >= 0 ? 'decays, sigma ' + f(d.sigma, 3) + ' 1/s' : 'GROWS, ' + f(-d.sigma, 3) + ' 1/s') + '; the top lines: ' + sp.out.filter((q, j, a) => j > 0 && j < a.length - 1 && q[1] >= a[j - 1][1] && q[1] >= a[j + 1][1]).sort((a, b) => b[1] - a[1]).slice(0, 5).map(q => f(q[0], 2) + ' Hz ' + f(q[1], 4) + ' N').join(', ') + '; broken ' + rec.broken.length);
  return { r1, r2, pk: sp.pk, e1, e2, sigma: d.sigma };
};
if (MODE === 'on' || MODE === 'ap') {
  const pr = Object.assign({}, def.params.prop || {}, (def.spec && def.spec.prop) || {}), blades = pr.blades > 0 ? pr.blades : 2;
  const probe = run(1, null, null, { thr: 1, ramp: 0 });
  const o = probe.out, rpm = (o.rpm && o.rpm[0]) || (o.propFx && o.propFx.rpm && o.propFx.rpm[0]) || 0;
  const adj = new Set(def.refs.engine); def.beams.forEach(b => { if (def.refs.engine.includes(b.a)) adj.add(b.b); if (def.refs.engine.includes(b.b)) adj.add(b.a); });
  log('\nTHE DRIVE: ' + def.spec.engines[0].type + ' (' + JSON.stringify(C.POWERPLANTS ? (C.POWERPLANTS[def.spec.engines[0].type] || {}).engine || {} : {}).slice(0, 160) + '), ' + def.spec.engines[0].mount + ', prop ' + JSON.stringify(pr).slice(0, 200) + '; blades ' + blades + '. In this flight (17.8 m/s trim, full throttle): shaft ' + f(rpm, 0) + ' rpm (out.rpm; out.rpmEng ' + JSON.stringify(o.rpmEng) + ') -> 1P ' + f(rpm / 60, 2) + ' Hz, BLADE PASS ' + f(blades * rpm / 60, 2) + ' Hz; thrust ' + f(o.thrust, 1) + ' N, the reaction torque Q ' + f(o.propFx && o.propFx.Q && o.propFx.Q[0], 2) + ' N.m (tq ' + JSON.stringify(o.propFx && o.propFx.tq) + '), the gyro H ' + f(o.propFx && o.propFx.H && o.propFx.H[0], 3) + ' kg m2/s');
  log('  THE THRUST is put on refs.engine, split evenly, along -xAft (30_solver: per = T / count): ' + def.refs.engine.map(i => i + ' ' + def.nodes[i].tag).join(', ') + '; THE TORQUE (reaction, gyro, P-factor) as a couple on ENG_SET = those nodes and their members\' other ends (applyCouple): ' + [...adj].sort((a, b) => a - b).map(i => i + ' ' + (def.nodes[i].tag || '-')).join(', '));
  out.rpm = rpm; out.bpf = blades * rpm / 60; out.thrust = o.thrust;
  const motRun = (name, mot, T) => { const rec = run(T, null, null, mot);
    log('\n' + name + ': yields ' + rec.yields + ', broken ' + rec.broken.length + (rec.brk.length ? ' - THE BREAKS: ' + rec.brk.map(b => 't ' + b.t + ' s member(s) ' + JSON.stringify(b.m) + ' (thr ' + b.thr + ', thrust ' + b.thrust + ' N, ' + b.rpm + ' rpm)').join('; ') : '') + '; thrust at the end ' + f(rec.thrust[rec.thrust.length - 1], 1) + ' N, ' + f(rec.rpm[rec.rpm.length - 1], 0) + ' rpm');
    const A = anti(rec), A0c = A.map((v, j) => v - (A0[j] != null ? A0[j] : 0));
    log('  536 / 582 axial force every 25 ms (N): 536 ' + series(rec.F[1], 15) + '\n                                     582 ' + series(rec.F[3], 15));
    log('  535 / 581 the same: 535 ' + series(rec.F[0], 15) + '\n                      581 ' + series(rec.F[2], 15));
    log('  the antisymmetric part (F536 - F582)/2 every 25 ms: ' + series(A, 15));
    const nOK = rec.brk.length ? Math.max(10, Math.floor((rec.brk[0].t - 0.02) * FS)) : A.length;
    if (nOK > 0.6 * FS) { const sub = A.slice(0, nOK), sp = spectrum(sub, FS, 2, 30); const d = decay(sub, FS, sp.pk[0], 0.1, nOK / FS);
      log('  up to the first break (' + f(nOK / FS, 2) + ' s): antisym spectrum peak ' + f(sp.pk[0], 2) + ' Hz ' + f(sp.pk[1], 3) + ' N; top lines ' + sp.out.filter((q, j, a) => j > 0 && j < a.length - 1 && q[1] >= a[j - 1][1] && q[1] >= a[j + 1][1]).sort((a, b) => b[1] - a[1]).slice(0, 5).map(q => f(q[0], 2) + ' Hz ' + f(q[1], 3) + ' N').join(', ') + '; band-passed there: ringing ' + f(d.f, 2) + ' Hz, ' + (d.sigma >= 0 ? 'decays, sigma ' + f(d.sigma, 3) + ' 1/s, zeta ' + f(d.zeta, 4) + ', log decrement ' + f(d.logdec, 4) : 'GROWS, ' + f(-d.sigma, 3) + ' 1/s (log increment ' + f(-d.logdec, 4) + ' a cycle)') + ' (' + f(d.a0, 3) + ' -> ' + f(d.a1, 3) + ' N over ' + d.nPk + ' peaks)'); }
    // the limits these members are judged against
    const ca = def.cert; log('  the certificate\'s limits for 535/536/581/582 (Ft tension / Fc compression, N): ' + WATCH.map(bi => bi + ' ' + f(ca.Ft[bi], 1) + ' / ' + f(ca.Fc[bi], 1)).join(', '));
    return rec; };
  out.step = motRun('MOTOR STEP: from the motor-off trim, the engine on and the throttle FULL at t = 0, controls frozen, 3 s', { thr: 1, ramp: 0 }, 3).brk;
  out.ramp = motRun('MOTOR RAMP: the same with the throttle ramped 0 -> 1 over 3 s, then held (6 s)', { thr: 1, ramp: 3 }, 6).brk;
  out.half = motRun('HALF THROTTLE STEP: the throttle 0.5 at t = 0, 3 s', { thr: 0.5, ramp: 0 }, 3).brk;
  // A/B: which of the drive's moments drives it - C.PAR.propFx gates each (read once per sim, at makeSim): a fresh sim per case
  const FX0 = C.PAR.propFx, ALL = { torque: 1, gyro: 1, pfactor: 1, swirl: 1 };
  const AB = [['all four on (the game)', ALL], ['all four OFF (thrust only)', { torque: 0, gyro: 0, pfactor: 0, swirl: 0 }], ['reaction torque OFF', Object.assign({}, ALL, { torque: 0 })], ['gyro OFF', Object.assign({}, ALL, { gyro: 0 })], ['P-factor OFF', Object.assign({}, ALL, { pfactor: 0 })], ['swirl OFF', Object.assign({}, ALL, { swirl: 0 })], ['ONLY reaction torque', { torque: 1, gyro: 0, pfactor: 0, swirl: 0 }]];
  log('\nA/B, THE DRIVE\'S MOMENTS (C.PAR.propFx before makeSim; the full-throttle step, 2 s, controls frozen): the 536/582 antisymmetric ringing up to the first yield/break');
  out.ab = [];
  for (const [nm, fx] of AB) {
    C.PAR.propFx = fx; forceFresh = true;
    let rec; try { rec = run(2, null, null, { thr: 1, ramp: 0 }); } finally { C.PAR.propFx = FX0; forceFresh = false; }
    const A = anti(rec), sp = spectrum(A, FS, 2, 30), d = decay(A, FS, sp.pk[0], 0.1, 2), amp = x => Math.max(...x.map(Math.abs));
    const q1 = A.slice(0, Math.floor(A.length / 4)), q4 = A.slice(Math.floor(3 * A.length / 4));
    log('  ' + nm.padEnd(28) + ': peak ' + f(sp.pk[0], 2) + ' Hz, the band envelope ' + (d.sigma >= 0 ? 'decays sigma ' + f(d.sigma, 3) + ' 1/s (zeta ' + f(d.zeta, 4) + ')' : 'GROWS ' + f(-d.sigma, 3) + ' 1/s') + '; |antisym| max first 0.5 s ' + f(amp(q1), 1) + ' N, last 0.5 s ' + f(amp(q4), 1) + ' N; yields ' + rec.yields + ', broken ' + rec.broken.length + '; thrust ' + f(rec.thrust[rec.thrust.length - 1], 1) + ' N');
    out.ab.push({ nm, f: sp.pk[0], sigma: d.sigma, a1: amp(q1), a4: amp(q4), yields: rec.yields });
  }
  // A/B, THE SLIPSTREAM: the strips' wash factor (st.wash: the prop's wash added to the air a strip sees) - stab 0.6, fin 1 in this card
  const W0 = def.strips.map(st => st.wash);
  log('\nA/B, THE PROP WASH ON THE TAIL (def.strips[].wash, the per-strip share of the slipstream - in this card stab ' + [...new Set(def.strips.filter(q => q.kind === 'stab').map(q => q.wash))] + ', fin ' + [...new Set(def.strips.filter(q => q.kind === 'fin').map(q => q.wash))] + ', wing ' + [...new Set(def.strips.filter(q => q.kind === 'wing').map(q => q.wash))] + '; the same full-throttle step, 2 s, all four moments on):');
  for (const [nm, fn] of [['the game (stab 0.6, fin 1)', () => {}], ['stab wash 0', st => { if (st.kind === 'stab') st.wash = 0; }], ['fin wash 0', st => { if (st.kind === 'fin') st.wash = 0; }], ['stab and fin wash 0', st => { if (st.kind !== 'wing') st.wash = 0; }]]) {
    def.strips.forEach(fn); forceFresh = true;
    let rec; try { rec = run(2, null, null, { thr: 1, ramp: 0 }); } finally { def.strips.forEach((st, i) => { st.wash = W0[i]; }); forceFresh = false; }
    const A = anti(rec), sp = spectrum(A, FS, 2, 30), d = decay(A, FS, sp.pk[0], 0.1, 2), amp = x => Math.max(...x.map(Math.abs));
    const q1 = A.slice(0, Math.floor(A.length / 4)), q4 = A.slice(Math.floor(3 * A.length / 4));
    log('  ' + nm.padEnd(28) + ': peak ' + f(sp.pk[0], 2) + ' Hz, the band envelope ' + (d.sigma >= 0 ? 'decays sigma ' + f(d.sigma, 3) + ' 1/s (zeta ' + f(d.zeta, 4) + ')' : 'GROWS ' + f(-d.sigma, 3) + ' 1/s') + '; |antisym| max first 0.5 s ' + f(amp(q1), 1) + ' N, last 0.5 s ' + f(amp(q4), 1) + ' N; yields ' + rec.yields + ', broken ' + rec.broken.length + '; thrust ' + f(rec.thrust[rec.thrust.length - 1], 1) + ' N');
    out.ab.push({ nm: 'wash: ' + nm, f: sp.pk[0], sigma: d.sigma, a1: amp(q1), a4: amp(q4), yields: rec.yields });
  }
}
if (MODE === 'ap') {
  const TA = 20; let apRef = null;
  const mk = () => { const ap = C.makePilot(sim, def, L.W); const far = L.W.aerodromes.filter(a => a.id !== 'HOME').sort((a, b) => Math.hypot(b.x - L.H.x, b.z - L.H.z) - Math.hypot(a.x - L.H.x, a.z - L.H.z))[0]; ap.setRoute(L.H, far); ap.reEngage({ phase: 'CLIMB' }); apRef = ap; return ap; };
  // run() with the pilot: it unsnaps S0 first, so the pilot is made after the unsnap (made inside: a wrapper)
  const runAP = (T, kick) => { restore(); const ap = mk(); return run(T, kick, ap, { thr: 1, ramp: 0 }); };
  const rec = runAP(TA, null);
  log('\nTHE AUTOPILOT: C.makePilot(sim, def, W), setRoute(HOME, the farthest field), reEngage({ phase: \'CLIMB\' }) - from the motor-off trim state, the engine switched on (the pilot owns the throttle); ' + TA + ' s; phase at the end ' + (apRef && apRef.phase) + '; V ' + f(rec.out.V, 2) + ' m/s, nz ' + f(rec.out.nz, 3) + ', pitch ' + f(rec.out.pitch * 57.3, 2) + ' deg, roll ' + f(rec.out.roll * 57.3, 2) + ' deg, vs ' + f(rec.out.vs, 2) + ' m/s, thr ' + f(sim.ctl.thr, 2));
  log('  breaks: ' + (rec.brk.length ? rec.brk.map(b => 't ' + b.t + ' s ' + JSON.stringify(b.m) + ' (thr ' + b.thr + ', thrust ' + b.thrust + ' N, ' + b.rpm + ' rpm)').join('; ') : 'none') + '; throttle over the run: ' + series(rec.thrust.filter((v, j) => j % 60 === 0), 1) + ' N (thrust, each s)');
  log('  536 / 582 every 100 ms (N): 536 ' + series(rec.F[1], 60) + '\n                            582 ' + series(rec.F[3], 60));
  const sa = selfRing('SELF (the autopilot flying, motor on, no kick, ' + TA + ' s)', rec, TA);
  { const A = anti(rec), tb = rec.brk.length ? rec.brk[0].t : TA, nb = Math.floor(tb * FS), per = [];
    for (let k = 0; k < Math.ceil(TA); k++) { const seg = A.slice(k * FS, (k + 1) * FS); if (seg.length) per.push(f(Math.max(...seg.map(Math.abs)), 0)); }
    const pre = A.slice(0, nb), sp = spectrum(pre, FS, 2, 30);
    log('  THE RINGING AMPLITUDE: |(F536 - F582)/2| max per second (N): ' + per.join(' ') + ' (after ' + f(tb, 2) + ' s a member of the pair is broken: its force reads 0); before the first break: max ' + f(Math.max(...pre.map(Math.abs)), 1) + ' N, rms ' + f(rms(pre.map(v => v - mean(pre))), 1) + ' N, its line ' + f(sp.pk[0], 2) + ' Hz (' + f(sp.pk[1], 1) + ' N); 536 alone max |F| ' + f(Math.max(...rec.F[1].slice(0, nb).map(Math.abs)), 1) + ' N against its limits Ft ' + f(def.cert.Ft[536], 0) + ' / Fc ' + f(def.cert.Fc[536], 0) + ' N');
    const da = rec.da, sdp = spectrum(da.slice(0, Math.floor(tb * 60)), 60, 2, 29.9);
    log('  ctl.da before the first break: spectrum peak above 2 Hz ' + f(sdp.pk[0], 2) + ' Hz (' + f(sdp.pk[1], 5) + ')');
    out.apPre = { max: Math.max(...pre.map(Math.abs)), f: sp.pk[0], tb, daPk: sdp.pk }; }
  const da = rec.da, dm = mean(da), sd = spectrum(da, 60, 0.2, 29.9), sd2 = spectrum(da, 60, 2, 29.9);
  log('  THE AILERON COMMAND ctl.da (60 Hz, per frame): mean ' + f(dm, 5) + ', rms about it ' + f(rms(da.map(v => v - dm)), 5) + ', min ' + f(Math.min(...da), 4) + ' max ' + f(Math.max(...da), 4) + '; spectrum peak 0.2-29.9 Hz ' + f(sd.pk[0], 2) + ' Hz (' + f(sd.pk[1], 5) + '), above 2 Hz ' + f(sd2.pk[0], 2) + ' Hz (' + f(sd2.pk[1], 5) + '); the top lines above 2 Hz: ' + sd2.out.filter((q, j, a) => j > 0 && j < a.length - 1 && q[1] >= a[j - 1][1] && q[1] >= a[j + 1][1]).sort((a, b) => b[1] - a[1]).slice(0, 5).map(q => f(q[0], 2) + ' Hz ' + f(q[1], 5)).join(', '));
  const de = rec.de, dme = mean(de), se = spectrum(de, 60, 2, 29.9);
  log('  the elevator command ctl.de: mean ' + f(dme, 4) + ', rms about it ' + f(rms(de.map(v => v - dme)), 5) + ', its peak above 2 Hz ' + f(se.pk[0], 2) + ' Hz (' + f(se.pk[1], 5) + ')');
  log('  ctl.da, every frame for the last 2 s: ' + da.slice(-120).map(v => f(v, 4)).join(' '));
  out.ap = { amp: sa, daPk: sd.pk, daPk2: sd2.pk, daRms: rms(da.map(v => v - dm)) };
  const kr = runAP(3, { mode: 9, v: 0.10 }); out.apk9 = report('THE AUTOPILOT FLYING + KICK: mode 9\'s shape as a velocity (0.10 m/s); the baseline subtracted is the FROZEN motor-on one (not the flown one: read the decay, not the absolute)', kr);
}
fs.writeFileSync(path.join(__dirname, 'arch_ring_' + MODE + '.json'), JSON.stringify({ ctl: TR.ctl, out }));
log('\n(' + ((Date.now() - t00) / 1000).toFixed(0) + ' s)');
