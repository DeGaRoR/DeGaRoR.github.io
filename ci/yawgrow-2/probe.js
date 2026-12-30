// yawgrow-2 (30 Dec 23:4x): the measured line is now the HEADING against the line, the whole 10 s, and the yaw rate's growth
// fitted from 2 s - yawgrow-1 timed the slip against the track (the fast mode: a stiff-tyre divergence keeps the slip small)
// and stopped once it halved; + A0's stiff-tyre limit lambda = V x / (k_z^2 + x^2)
// YAW-GROW (A0 30 Dec 22:2x, WS-899): HOW FAST DOES A HEADING ERROR GROW ON THE GROUND, AND IS THAT THE PLANE'S OWN?
// Flat world, ENGINE AT IDLE with every propeller couple off (PAR.propFx all 0), calm, pedal 0. Rolled straight at V0 (5 / 10
// / 15 / 20 m/s) and held there by a speed governor (a uniform velocity along the track each frame: no yaw), stick back
// (tail down) and forward (tail up, where the speed lets it: the tail wheel's load says which), 3 s settled; then the body
// turned 2 deg about its CG with the velocity kept (a 2 deg heading error against the track), pedal 0, 10 s. Measured: the
// error's time to double (2 -> 4 -> 8 deg) or to halve. Beside it THE TEXTBOOK (the 2-state ground-vehicle yaw model, the
// "bicycle" model) built from the plane's OWN numbers read off the sim: each wheel's cornering stiffness C = cN Fn
// (out.wheelDbg) and its distance ahead of the CG, the mass, the lattice's yaw inertia Izz; with the fin's static yaw
// stiffness (out.finYaw just after the turn minus just before, PAR.propFx.finDiag) added as a second line. Izz is printed
// as a radius of gyration against the Cessna 172's published Izz (1967 slug ft2 = 2667 kg m2 at 1043 kg, Roskam's figure)
// scaled by (span + length). Each wheel's share of the yaw moment 0.5 s after the turn, and its side force against its
// own linear law (1.00 = linear; under 1 = at its Coulomb limit: the solver has NO friction circle - the rolling /
// braking and the side force each have their own limit, read in 30_solver's contact pass)
//   node probe.js <flyDiyDir>
'use strict';
const path = require('path'), FD = path.resolve(process.argv[2] || '.'), T = path.join(FD, 'tools');
const L = require(path.join(T, '_treecrash_lib.js')), C = L.core(), LB = require(path.join(T, '_load_build.js'));
C.PAR.wheelDbg = 1;
C.PAR.propFx = { torque: 0, gyro: 0, pfactor: 0, swirl: 0, finDiag: 1 };
const DT = 1 / 60, R2D = 180 / Math.PI, D2R = Math.PI / 180, E0 = 2;
const f0 = (v, n = 0) => (v == null || !Number.isFinite(v) ? '-' : v.toFixed(n));
const PLANES = [
  ['Cub', () => C.genMigrateSpec(LB.loadBuild(path.join(FD, 'builds/cub_2026-09-20_corrected.json')).spec)],
  ['stock single (GEN_DEFAULT)', () => JSON.parse(JSON.stringify(C.GEN_DEFAULT))],
  ['C172', () => C.genMigrateSpec(LB.loadBuild(path.join(FD, 'builds/cessna172r_2026-11-08.json')).spec)],
];
const C172_IZZ = 1967 * 1.35582, C172_M = 1043, C172_BL = 11.0 + 8.28;   // Roskam's C172 (b 36.1 ft, L 27.2 ft)
const SUM = [];
for (const [nm, mk] of PLANES) {
  const def = C.buildGen(mk());
  const trike = (def.params.ap && def.params.ap.rolloutMode === 'trike') || (def.params.twSteer || 0.5) < 0;
  const wheels = [...def.refs.mains.map((i, k) => ['main' + k, i]), [trike ? 'nose' : 'tail', def.refs.tw]];
  for (const V0 of [5, 10, 15, 20]) for (const stick of (trike ? [0] : [0.3, -0.3])) {
    const F = L.flatWorld(300), sim = C.makeSim(def, F.W); sim.reset(0); if (sim.stance) sim.stance();
    C.placeAtAerodrome(sim, Object.assign({}, F.strip, { elev: 300, spawnElev: 300 }));
    const c = sim.ctl; c.thr = 0; c.de = 0; c.da = 0; c.dr = 0; c.brake = 1; c.brakeD = 0;
    for (let s = 0; s < 120; s++) sim.step(DT);
    c.brake = 0; c.de = stick;
    const xA0 = sim.axes()[0]; let ux = -xA0[0], uz = -xA0[2]; const ul = Math.hypot(ux, uz); ux /= ul; uz /= ul;
    for (let i = 0; i < sim.n; i++) { sim.v[i * 3] += V0 * ux; sim.v[i * 3 + 2] += V0 * uz; }
    const gov = () => { const v = sim.cgVel(), V = Math.hypot(v[0], v[2]); if (V < 0.5) return; const k = (V0 - V) / V;
      for (let i = 0; i < sim.n; i++) { sim.v[i * 3] += k * v[0]; sim.v[i * 3 + 2] += k * v[2]; } };
    for (let s = 0; s < 180; s++) { sim.step(DT); gov(); }
    // the plane's own numbers, settled
    const cg = sim.cgPos(), xA = sim.axes()[0], hn = Math.hypot(xA[0], xA[2]), fx = -xA[0] / hn, fz = -xA[2] / hn;
    let M = 0, Izz = 0, xmin = 1e9, xmax = -1e9, zmin = 1e9, zmax = -1e9;
    for (let i = 0; i < sim.n; i++) { const rx = sim.p[i*3] - cg[0], rz = sim.p[i*3+2] - cg[2], a = rx * fx + rz * fz, b = -rx * fz + rz * fx;
      M += sim.m[i]; Izz += sim.m[i] * (rx * rx + rz * rz); xmin = Math.min(xmin, a); xmax = Math.max(xmax, a); zmin = Math.min(zmin, b); zmax = Math.max(zmax, b); }
    const BL = (xmax - xmin) + (zmax - zmin), kz = Math.sqrt(Izz / M), kzRef = Math.sqrt(C172_IZZ / C172_M) / C172_BL * BL;
    const WD = sim.out.wheelDbg || {}, Wc = [];
    for (const [wn, i] of wheels) { const q = WD[i]; const xi = (sim.p[i*3] - cg[0]) * fx + (sim.p[i*3+2] - cg[2]) * fz;
      Wc.push({ wn, i, x: xi, Cα: q ? q[6] : 0, Fn: q ? q[0] : 0, on: !!q && Math.abs(q[7] - sim.t) < 0.05 }); }
    const tailFn = Wc[Wc.length - 1].on ? Wc[Wc.length - 1].Fn : 0, Wt = M * 9.81;
    const state = trike ? 'tricycle' : (tailFn < 0.05 * Wt ? 'TAIL UP' : 'tail down') + ' (tail wheel ' + f0(100 * tailFn / Wt) + ' % of weight)';
    const fin0 = sim.out.finYaw;
    // THE TURN: 2 deg about the CG (nose LEFT), the velocity kept
    const a = E0 * D2R, ca = Math.cos(a), sa = Math.sin(a), vc = sim.cgVel();
    for (let i = 0; i < sim.n; i++) { const rx = sim.p[i*3] - cg[0], rz = sim.p[i*3+2] - cg[2];
      sim.p[i*3] = cg[0] + ca * rx + sa * rz; sim.p[i*3+2] = cg[2] - sa * rx + ca * rz; sim.v[i*3] = vc[0]; sim.v[i*3+2] = vc[2]; }
    const hLine = Math.atan2(vc[2], vc[0]);   // the line: the track at the turn
    const errOf = () => { const x = sim.axes()[0]; const hb = Math.atan2(-x[2], -x[0]); let d = hb - hLine; d = Math.atan2(Math.sin(d), Math.cos(d)); return -d * R2D; };   // + = nose left of the LINE
    const slipOf = () => { const x = sim.axes()[0], v = sim.cgVel(); let d = Math.atan2(-x[2], -x[0]) - Math.atan2(v[2], v[0]); d = Math.atan2(Math.sin(d), Math.cos(d)); return -d * R2D; };
    let hPrev = null; const rows = [];
    sim.step(DT); gov();
    const e1 = slipOf(), finNb = (sim.out.finYaw != null && fin0 != null) ? (sim.out.finYaw - fin0) / (e1 * D2R) : null;   // N m per rad, + = restoring if it opposes
    // the textbook: F_i = -C_i (beta + x_i r / V), beta = the track's angle off the nose
    const V = V0, SC = Wc.reduce((s, w) => s + (w.on ? w.Cα : 0), 0), SCx = Wc.reduce((s, w) => s + (w.on ? w.Cα * w.x : 0), 0), SCx2 = Wc.reduce((s, w) => s + (w.on ? w.Cα * w.x * w.x : 0), 0);
    const eig = (Nb) => { const a11 = -SC / (M * V), a12 = -SCx / (M * V * V) - 1, a21 = (-SCx + Nb) / Izz, a22 = -SCx2 / (Izz * V);
      const tr = a11 + a22, det = a11 * a22 - a12 * a21, d = tr * tr / 4 - det; return d >= 0 ? tr / 2 + Math.sqrt(d) : tr / 2; };
    const lamW = eig(0), lamF = finNb != null ? eig(-finNb) : null;
    const tTxt = l => l == null ? '-' : l > 0 ? 'doubles in ' + f0(Math.LN2 / l, 2) + ' s' : 'halves in ' + f0(Math.LN2 / -l, 2) + ' s';
    // the run
    let t2 = null, t4 = null, tH = null, shareTxt = '', end = 0;
    for (let s = 2; s <= 600; s++) {
      sim.step(DT); gov();
      const e = Math.abs(errOf()), t = s * DT;
      if (t2 == null && e >= 2 * E0) t2 = t; if (t4 == null && e >= 4 * E0) t4 = t; if (tH == null && e <= E0 / 2) tH = t;
      if (s === 30) {
        const W2 = sim.out.wheelDbg || {}, cg2 = sim.cgPos(), x2 = sim.axes()[0], h2 = Math.hypot(x2[0], x2[2]), Hx = -x2[0] / h2, Hz = -x2[2] / h2, lx = -Hz, lz = Hx;
        let tot = 0; const parts = [];
        for (const w of Wc) { const q = W2[w.i]; if (!q || Math.abs(q[7] - sim.t) > 0.05) { parts.push(w.wn + ' off'); continue; }
          const vl = sim.v[w.i*3] * lx + sim.v[w.i*3+2] * lz, Fx = -q[4] * vl * lx, Fz = -q[4] * vl * lz, rx = sim.p[w.i*3] - cg2[0], rz = sim.p[w.i*3+2] - cg2[2], Mw = rz * Fx - rx * Fz;
          const al = Math.atan2(vl, Math.abs(q[2])), lin = q[6] * Math.abs(Math.tan(al)), Fs = Math.abs(q[4] * vl);
          tot += Mw; parts.push(w.wn + ' M ' + f0(Mw) + ' (F ' + f0(Fs) + ' N on ' + f0(q[0]) + ' N load, F / F_linear ' + (lin > 1 ? f0(Fs / lin, 2) : '-') + ')'); }
        shareTxt = 'at +0.5 s: error ' + f0(errOf(), 2) + ' deg, wheels ' + f0(tot) + ' N m [' + parts.join('; ') + '], fin ' + f0(sim.out.finYaw != null && fin0 != null ? sim.out.finYaw - fin0 : null) + ' N m (+ = nose left)';
      }
      if (s % 30 === 0) { const h = errOf(); const r = hPrev == null ? 0 : (h - hPrev) / 0.5; hPrev = h; rows.push([t, h, r, slipOf()]); }
      if (e > 60) { end = t; break; }
      end = t;
    }
    // the yaw rate's own growth: ln|r| fitted (least squares) over the rows from 2 s on with |r| > 0.05 deg/s
    const fit = rows.filter(q => q[0] >= 2 && Math.abs(q[2]) > 0.05); let gr = null;
    if (fit.length >= 3) { const n = fit.length, X = fit.map(q => q[0]), Y = fit.map(q => Math.log(Math.abs(q[2])));
      const mx = X.reduce((a, b) => a + b) / n, my = Y.reduce((a, b) => a + b) / n; let sxy = 0, sxx = 0;
      for (let k = 0; k < n; k++) { sxy += (X[k] - mx) * (Y[k] - my); sxx += (X[k] - mx) ** 2; } gr = sxy / sxx; }
    const rTxt = gr == null ? 'yaw rate: too small to fit' : 'yaw rate ' + (gr > 0 ? 'doubles every ' + f0(Math.LN2 / gr, 2) : 'halves every ' + f0(Math.LN2 / -gr, 2)) + ' s (fit from 2 s)';
    // A0's stiff-tyre limit: one axle at x ahead of the CG that hardly slips, lambda = V x / (k_z^2 + x^2) (the front axle's x)
    const ax = Wc.filter(w => w.on && w.x > 0), xa = ax.length ? ax.reduce((s2, w) => s2 + w.x * w.Cα, 0) / ax.reduce((s2, w) => s2 + w.Cα, 0) : null;
    const lamS = xa != null && !Wc.some(w => w.on && w.x < 0 && w.Cα > 0.05 * SC) ? V * xa / (kz * kz + xa * xa) : null;
    const sTxt = lamS == null ? 'stiff-tyre limit: n/a (a loaded axle behind the CG too)' : 'stiff-tyre limit (x ' + f0(xa, 2) + ', k_z ' + f0(kz, 2) + '): doubles in ' + f0(Math.LN2 / lamS, 2) + ' s';
    const meas = (t2 != null ? 'error 2 -> 4 deg in ' + f0(t2, 2) + ' s' + (t4 != null ? ', -> 8 in ' + f0(t4, 2) + ' s (doubling ' + f0(t4 - t2, 2) + ' s)' : '') : tH != null ? 'error HALVED in ' + f0(tH, 2) + ' s (stable)' : 'error ' + f0(errOf(), 2) + ' deg after ' + f0(end, 1) + ' s') + '; ' + rTxt;
    const head = nm + ' | ' + V0 + ' m/s | ' + (trike ? 'stick 0' : 'stick ' + (stick > 0 ? 'back' : 'forward')) + ' | ' + state;
    console.log('=== ' + head);
    console.log('  plane: mass ' + f0(M) + ' kg, Izz ' + f0(Izz) + ' kg m2 (k_z ' + f0(kz, 2) + ' m; the C172 scaled by span + length ' + f0(BL, 2) + ' m gives k_z ' + f0(kzRef, 2) + ' m)');
    console.log('  wheels: ' + Wc.map(w => w.wn + ' x ' + f0(w.x, 2) + ' m ahead of CG, C ' + f0(w.Cα) + ' N/rad, load ' + f0(w.Fn) + (w.on ? '' : ' OFF')).join('; '));
    console.log('  fin static yaw stiffness ' + f0(finNb) + ' N m/rad (+ = restoring); textbook wheels only: ' + tTxt(lamW) + '; wheels + fin: ' + tTxt(lamF));
    console.log('  MEASURED (heading vs the line): ' + meas);
    console.log('  ' + sTxt);
    console.log('  rows (t, heading deg, yaw deg/s, slip deg): ' + rows.map(q => f0(q[0], 1) + ' ' + f0(q[1], 2) + ' ' + f0(q[2], 2) + ' ' + f0(q[3], 2)).join(' | '));
    console.log('  ' + shareTxt);
    SUM.push(head + ' || measured: ' + meas + ' || textbook wheels ' + tTxt(lamW) + ', + fin ' + tTxt(lamF) + ' || ' + sTxt + ' || Izz ' + f0(Izz) + ' (k_z ' + f0(kz, 2) + ' vs C172-scaled ' + f0(kzRef, 2) + ')');
  }
}
console.log('##### SUMMARY'); for (const l of SUM) console.log('  ' + l);
console.log('DONE probe');
