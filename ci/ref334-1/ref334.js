// ref334-1 (A0 31 Dec, with Engines): THE REFEREE FLIGHT ON NACA L-334 (the Spitfire VA's flying qualities, Langley Dec 41 -
// Jan 42; Engines read the page images: D:/Dev/_tmp/engines/naca_page.md). DOES OUR POWER YAW HAVE THE RIGHT SIZE AND SHAPE
// OVER SPEED? The user's card (builds/player/spitfire_wip_2026-12-04.json, read only) in a HARNESS COPY: the mass made the
// report's 2,805 kg (6,184 lb; freight at the node nearest the CG), the throttle at 1,170 bhp of the card's engine (the report's
// only bhp, take-off at 3,000 rpm). NAMED DIFFERENCES: the card is a Mk IX (4-blade 3.27 m, its own fin and rudder areas, a
// Merlin 66), the CG is the card's (not the report's 31.4 % MAC), the report's 44 / 48 in Hg have no bhp of their own.
// Three variants, set before each sim is made: LIVE swirl; NEW with finCap 0 (= Engines' -1); NEW (= -3, the solver of -6).
// Rudder in DEGREES from the solver's own deflection (ctl.dr x 57.3; dr > 0 = nose LEFT, so RIGHT rudder = -dr), beside its
// share of the report's 28 deg right.
//   (A) REFEREE 2, THE TAKE-OFF (fig. 23, tail-high): from rest, the throttle opened over 2 s, the stick back to 15 m/s then
//       the tail held up (the fuselage level), rotation at 34 m/s (the report's ~76 mph lift-off); the rudder by the rudder
//       assist at Direction 100 % (the autopilot's own ground law) stopped at 28 deg (the stop fades in from 4 to 10 m/s, as
//       the hand's). Every 0.5 s to lift-off + 2 s: V, the tail's attitude, the rudder (deg right, % of 28), the heading.
//   (B) REFEREE 1, THE RUDDER TO TRIM, WINGS LEVEL (fig. 10): climbed to 300 m, then at each of the report's speeds, the
//       elevator holds the speed, the aileron the wings level, the rudder the heading (a PI: its integral is the trim);
//       35 s a point, the last 6 s averaged: the rudder (deg right), the sideslip, and the yaw split by source: the swirl on
//       the fin (out.finYaw, + nose left), P-factor, reaction torque and precession (out.propFx, the world's vertical axis).
//       take-off condition (gear down): 81 97 107 120 135 170 mph; climb (gear up): 77 80 87 110 142 180 220 mph.
//   node ref334.js <flyDiyDir>
'use strict';
const path = require('path'), FD = path.resolve(process.argv[2] || '.'), T = path.join(FD, 'tools');
const L = require(path.join(T, '_treecrash_lib.js')), C = L.core(), LB = require(path.join(T, '_load_build.js'));
const DT = 1 / 60, R2D = 180 / Math.PI, D2R = Math.PI / 180, HP = 745.7, MPH = 0.44704, RUD_MAX = 28;
const f = (v, n = 1) => (v == null || !Number.isFinite(+v) ? '-' : (+v).toFixed(n));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const def = C.buildGen(C.genMigrateSpec(LB.loadBuild(path.join(FD, 'builds/player/spitfire_wip_2026-12-04.json')).spec));
const EN = def.params.engine || {}, PW = EN.powerW || 1, THR = Math.min(1, 1170 * HP / PW), MASS = 2805;
const sh = C.machineSheet ? C.machineSheet(def) : {}, Vs = sh.Vs || 0;
console.log('card: ' + (EN.name || '?') + ' ' + f(PW / HP, 0) + ' hp; thr ' + f(THR, 3) + ' = 1,170 bhp; the card\'s Vs ' + f(Vs) + ' m/s (' + f(Vs / MPH, 0) + ' mph)');
const VARIANTS = [['LIVE', null, {}], ['NEW finCap 0 (-1)', 'new', { finCap: 0 }], ['NEW (-3 = -6)', 'new', {}]];
const att = sim => {
  const [xA, yU, zR] = sim.axes(), v = sim.cgVel(), o = sim.out || {};
  const hd = Math.atan2(-xA[2], -xA[0]) * R2D;   // the nose's bearing in the world's x-z plane
  return { ph: Math.atan2(-zR[1], yU[1]) * R2D, th: Math.asin(clamp(-xA[1], -1, 1)) * R2D, hd, V: Math.hypot(v[0], v[1], v[2]), Vg: Math.hypot(v[0], v[2]),
           vy: v[1], onG: sim.wheelsOnGround(), beta: (o.beta || 0) * R2D, agl: sim.cgPos()[1] };
};
const wrap = d => ((d + 540) % 360) - 180;
const yawSplit = sim => { const o = sim.out || {}, P = o.propFx || {}, n = P.Q ? P.Q.length : 0; let tq = 0, gy = 0, pf = 0;
  for (let k = 0; k < n; k++) { tq += P.tq[k*3+1]; gy += P.gyro[k*3+1]; pf += P.pf[k*3+1]; } return { fin: o.finYaw || 0, tq, gy, pf }; };
for (const [vn, env, fx] of VARIANTS) {
  if (env) process.env.FLYDIY_SWIRL = env; else delete process.env.FLYDIY_SWIRL;
  C.PAR.propFx = Object.assign({ torque: 1, gyro: 1, pfactor: 1, swirl: 1, finDiag: 1 }, fx);
  const F = L.flatWorld(0), sim = C.makeSim(def, F.W); sim.reset(0); if (sim.stance) sim.stance();
  C.placeAtAerodrome(sim, Object.assign({}, F.strip, { elev: 0, spawnElev: 0 }));
  let M = 0; for (let i = 0; i < sim.n; i++) M += sim.m[i];
  if (MASS > M + 1) { const cg = sim.cgPos(); let best = 0, bd = 1e9;
    for (let i = 0; i < sim.n; i++) { const d = Math.hypot(sim.p[i*3] - cg[0], sim.p[i*3+1] - cg[1], sim.p[i*3+2] - cg[2]); if (d < bd) { bd = d; best = i; } }
    sim.setFreight([[best, MASS - M]]); }
  let M2 = 0; for (let i = 0; i < sim.n; i++) M2 += sim.m[i];
  const c = sim.ctl; c.thr = 0; c.brake = 1; c.de = 1; c.da = 0; c.dr = 0; c.gear = 1; c.flap = 0;
  for (let i = 0; i < 180; i++) sim.step(DT);
  console.log('##### ' + vn + ': mass ' + f(M, 0) + ' -> ' + f(M2, 0) + ' kg');
  // (A) the take-off
  const RA = C.makeRudderAssist(sim, def, F.W), h0 = att(sim).hd, th0 = att(sim).th;
  c.brake = 0; let t = 0, lift = null, air = 0, lastTh = att(sim).th, rows = [], rudPk = 0;
  console.log('  (A) TAKE-OFF   t | V m/s (mph) | pitch deg (rest ' + f(th0) + ') | rudder deg right (% of 28) | heading off deg | fin yaw N m');
  for (let s = 0; s < 60 * 60; s++) {
    t = s * DT; const A = att(sim), thd = (A.th - lastTh) / DT; lastTh = A.th;
    c.thr = THR * Math.min(1, t / 2);
    c.de = A.Vg < 15 ? 1 : A.Vg < 34 ? clamp(0.03 * (1 - A.th) - 0.01 * thd, -0.5, 1) : clamp(0.03 * (7 - A.th) - 0.01 * thd, -0.5, 1);
    if (A.onG > 0) { const fV = clamp((A.Vg - 4) / 6, 0, 1), lim = 1 + (RUD_MAX * D2R - 1) * fV; RA.step(DT, c, 0, 'dir', 1, lim); c.da = clamp(-0.05 * A.ph, -0.5, 0.5); }
    else { c.da = clamp(-0.05 * A.ph, -0.5, 0.5); }   // airborne: the rudder held where the ground law left it (2 s)
    sim.step(DT);
    const rR = -c.dr * R2D; rudPk = Math.max(rudPk, rR);
    if (s % 30 === 29) console.log('    ' + f(t + DT).padStart(5) + ' | ' + f(A.Vg) + ' (' + f(A.Vg / MPH, 0) + ') | ' + f(A.th) + ' | ' + f(rR) + ' (' + f(rR / RUD_MAX * 100, 0) + ' %) | ' + f(wrap(A.hd - h0)) + ' | ' + f(yawSplit(sim).fin, 0));
    if (sim.wheelsOnGround() === 0) { air += DT; if (air > 0.5 && lift === null) lift = { t: t - 0.5, V: A.Vg }; } else air = 0;
    if (lift && t > lift.t + 2) break;
    if (Math.abs(wrap(A.hd - h0)) > 90) { console.log('    LOOPED at ' + f(t) + ' s'); break; }
  }
  console.log('  END (A) ' + vn + ': ' + (lift ? 'lift-off at ' + f(lift.t) + ' s, ' + f(lift.V) + ' m/s (' + f(lift.V / MPH, 0) + ' mph)' : 'NO LIFT-OFF') + ', the rudder at most ' + f(rudPk) + ' deg right (' + f(rudPk / RUD_MAX * 100, 0) + ' % of 28)' +
    ' | L-334 fig. 23: ~10 deg at the start, ~0 at 1.5-3 s, peaks 19-20 deg at 4.3 / 5.5 / 9.5 s, mostly 12-18 from 4 to 9 s, ~10 at lift-off (11.1 s, ~76 mph)');
  if (!lift) continue;
  // climb to 300 m, gear up
  const hdg = att(sim).hd; let iR = 0, iV = 0, lastA = att(sim);
  let SG = 1;
  // the rudder's sign against the heading: dr > 0 = nose LEFT, and hd grows ... found on the spot: one 1 s kick each way
  { const s0 = sim.snap(); const A0 = att(sim); c.dr = 0.2; for (let i = 0; i < 60; i++) sim.step(DT); const d1 = wrap(att(sim).hd - A0.hd); sim.unsnap(s0);
    console.log('  sign: dr +0.2 for 1 s turns the bearing ' + f(d1, 2) + ' deg (dr > 0 = nose left by the solver)');
    SG = d1 > 0 ? -1 : 1; }   // the bearing grows with dr > 0: a bearing past the heading (hL > 0) wants dr < 0
  const flyS = (Vt, sec, gear, acc) => {
    c.gear = gear; c.thr = THR; c.flap = 0;
    for (let s = 0; s < sec * 60; s++) {
      const A = att(sim), thd = (A.th - lastA.th) / DT, phd = (A.ph - lastA.ph) / DT, hdd = wrap(A.hd - lastA.hd) / DT; lastA = A;
      const hL = wrap(A.hd - hdg); iR = clamp(iR + hL * DT, -400, 400);
      c.dr = clamp(SG * (0.02 * hL + 0.04 * hdd + 0.004 * iR), -1, 1);
      iV = clamp(iV + (A.V - Vt) * DT, -60, 60);
      c.de = clamp(0.02 * (A.V - Vt) + 0.004 * iV - 0.01 * thd, -0.6, 0.6);
      c.da = clamp(-0.05 * A.ph - 0.02 * phd, -0.6, 0.6);
      sim.step(DT);
      if (acc) acc(A, s);
      if (A.agl < 60) return false;
    }
    return true;
  };
  let up = 0; for (; up < 120 && att(sim).agl < 300; up++) flyS(70, 1, up < 3 ? 1 : 0);
  console.log('  climbed to ' + f(att(sim).agl, 0) + ' m in ' + up + ' s; held at the heading ' + f(hdg));
  const hi = sim.snap(), hiC = Object.assign({}, c);
  const REF1 = { 'take-off condition': { gear: 1, pts: [[81, 23], [97, 17], [107, 12], [120, 7], [135, 5], [170, 3]] },
                 climb: { gear: 0, pts: [[77, 24.5], [80, 16], [87, 14], [110, 10], [142, 6], [180, 3.5], [220, 1.5]] } };
  for (const [cn, CF] of Object.entries(REF1)) {
    console.log('  (B) ' + cn + ' (gear ' + (CF.gear ? 'down' : 'up') + ')   mph | L-334 deg right | rudder deg right (% of 28) | sideslip deg | bank | yaw rate deg/s rms | climb m/s | fin yaw | P-factor | torque | gyro  (N m)');
    sim.unsnap(hi); Object.assign(c, hiC); lastA = att(sim); iR = 0; iV = 0;
    for (const [mph, ref] of CF.pts.slice().sort((a, b) => b[0] - a[0])) {
      if (att(sim).agl < 150) { sim.unsnap(hi); Object.assign(c, hiC); lastA = att(sim); iV = 0; }
      const acc = { n: 0, dr: 0, b: 0, ph: 0, r2: 0, vy: 0, fin: 0, pf: 0, tq: 0, gy: 0 }; let lastH = null;
      const ok = flyS(mph * MPH, 35, CF.gear, (A, s) => {
        if (s < 29 * 60) { lastH = A.hd; return; }
        const Y = yawSplit(sim), r = lastH == null ? 0 : wrap(A.hd - lastH) / DT; lastH = A.hd;
        acc.n++; acc.dr += -c.dr * R2D; acc.b += A.beta; acc.ph += A.ph; acc.r2 += r * r; acc.vy += A.vy; acc.fin += Y.fin; acc.pf += Y.pf; acc.tq += Y.tq; acc.gy += Y.gy; });
      const n = acc.n || 1, rud = acc.dr / n;
      console.log('    ' + String(mph).padStart(4) + ' | ' + f(ref) + ' | ' + f(rud) + ' (' + f(rud / RUD_MAX * 100, 0) + ' %)' + (Math.abs(rud) > RUD_MAX ? ' PAST THE STOP' : '') + ' | ' + f(acc.b / n, 2) + ' | ' + f(acc.ph / n) + ' | ' + f(Math.sqrt(acc.r2 / n), 2) + ' | ' +
        f(acc.vy / n) + ' | ' + f(acc.fin / n, 0) + ' | ' + f(acc.pf / n, 0) + ' | ' + f(acc.tq / n, 0) + ' | ' + f(acc.gy / n, 0) + (ok ? '' : ' | (cut: under 60 m)'));
    }
  }
}
console.log('DONE probe');
