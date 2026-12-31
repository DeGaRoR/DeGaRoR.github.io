// swirl9-1 (Engines' -9, A0 31 Dec): castor-2's referee take-off on the user's Spitfire card (harness copy, the CASTOR variant
// only), -9 against -3 on the same tree (PAR.propFx.drift 0); the bar: rows unchanged. out.swDr on the tail-down roll.
// castor-2 (Engines + A0 31 Dec, corrected: the card's FLOWN params.twSteer is the generator's 0.5 - spec.cage's 0 is a frame field -
// so the card flies mode 1, STEERABLE: the fork on its springs, linked to the rudder, the pawl breaking out to castor):
// tailrise-1's referee take-off, two tail wheels on a HARNESS COPY of the params (changed in memory, restored; the card file
// untouched):
//   AS IS     the card: mode 1 (steerable, springs, breakout)
//   CASTOR    params.twMode 2 (LOCKABLE) with ctl.twLock 0 written by the harness every step (the pilot's lock never set:
//             no autopilot flies here) - a free castor, the real Spitfire's
// rises: step (ref334-3's) and 3 s; swirl LIVE and NEW (-3). Logged every 0.5 s (every 0.1 s for 6 s from the tail's rise): V, pitch, rudder, the tail wheel's state
// (out.twState: 0 linked on its springs, 1 castoring, 2 locked), its fork angle (out.twAng, deg) and THE BREAKOUT'S PROGRESS
// (out.twF = the tail's drag past the pawl's arc / the arc: 1 breaks out); the moment of the breakout (0 -> 1). The tail
// wheel's side force and its spring force are NOT published by the solver (S.F, the fork's spring are internal): named, not
// guessed.
// tailrise-1 (A0 31 Dec, on ref334-3: "that peak scales with how fast the tail is raised and with the propeller's inertia"):
// THE TAIL-RISE PEAK AGAINST THE RISE'S PACE. ref334-3's referee take-off (the user's Spitfire card, harness copy 2,805 kg,
// thr 0.68 = 1,170 bhp, flat world, the smooth PID heading hold A2 stopped at 57.3 deg so the need shows), the TAIL RAISED
// from 15 m/s: 'step' (ref334-3's own: the pitch PD straight to 1 deg) and the pitch TARGET ramped from the settled
// three-point to 1 deg over 1.5, 3 and 5 s; rotation at 1.05 Vs (the card's sheet Vs scaled by sqrt(2805 / the card's mass))
// with the target ramped to 9 deg over 3 s. Swirl LIVE and NEW (-3). Per run, over the rise (from 15 m/s until the pitch
// is within 1 deg of 1): the peak pitch rate (deg/s), the peak rudder (deg right) and AT THAT PEAK the yaw split (N m, the
// world's vertical: gyro, P-factor, reaction torque from out.propFx; out.finYaw), the propeller's H (out.propFx.H), Om
// from the rpm, I = H / Om, and the gyro BY HAND H x q (q the pitch rate) beside the solver's; then the main run's
// rudder by speed band and the lift-off. Also the load factor: the run's max out.nz and out.nz at the first yield (REDS).
//   node tailrise.js <flyDiyDir>
'use strict';
const path = require('path'), FD = path.resolve(process.argv[2] || '.'), T = path.join(FD, 'tools');
const L = require(path.join(T, '_treecrash_lib.js')), C = L.core(), LB = require(path.join(T, '_load_build.js'));
const DT = 1 / 60, R2D = 180 / Math.PI, HP = 745.7, MPH = 0.44704, MASS = 2805;
const f = (v, n = 1) => (v == null || !Number.isFinite(+v) ? '-' : (+v).toFixed(n));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const def = C.buildGen(C.genMigrateSpec(LB.loadBuild(path.join(FD, 'builds/player/spitfire_wip_2026-12-04.json')).spec));
const EN = def.params.engine || {}, PW = EN.powerW || 1, THR = Math.min(1, 1170 * HP / PW);
const sh = C.machineSheet(def), Vs = sh.Vs || 0;
const errTo = (sim, t) => { const zR = sim.axes()[2]; return Math.asin(clamp(t[0] * zR[0] + t[2] * zR[2], -1, 1)); };
const fwdH = sim => { const xA = sim.axes()[0], h = Math.hypot(xA[0], xA[2]) || 1; return [-xA[0] / h, 0, -xA[2] / h]; };
const pitch = sim => Math.asin(clamp(-sim.axes()[0][1], -1, 1)) * R2D, bank = sim => { const [, yU, zR] = sim.axes(); return Math.atan2(-zR[1], yU[1]) * R2D; };
const twS = sim => { const o = sim.out || {}; return o.twState ? [o.twState[0], (o.twAng[0] || 0) * R2D, o.twF[0] || 0] : null; };
const split = sim => { const o = sim.out || {}, P = o.propFx || {}, n = P.Q ? P.Q.length : 0; let tq = 0, gy = 0, pf = 0, H = 0;
  for (let k = 0; k < n; k++) { tq += P.tq[k*3+1]; gy += P.gyro[k*3+1]; pf += P.pf[k*3+1]; H += P.H ? P.H[k] || 0 : 0; } return { fin: o.finYaw || 0, tq, gy, pf, H }; };
function mk() {
  const F = L.flatWorld(0), sim = C.makeSim(def, F.W); sim.reset(0); if (sim.stance) sim.stance();
  C.placeAtAerodrome(sim, Object.assign({}, F.strip, { elev: 0, spawnElev: 0 }));
  let M = 0; for (let i = 0; i < sim.n; i++) M += sim.m[i];
  if (MASS > M + 1) { const cg = sim.cgPos(); let best = 0, bd = 1e9;
    for (let i = 0; i < sim.n; i++) { const d = Math.hypot(sim.p[i*3] - cg[0], sim.p[i*3+1] - cg[1], sim.p[i*3+2] - cg[2]); if (d < bd) { bd = d; best = i; } }
    sim.setFreight([[best, MASS - M]]); }
  const c = sim.ctl; c.thr = 0; c.brake = 1; c.de = 1; c.da = 0; c.dr = 0; c.gear = 1; c.flap = 0;
  for (let i = 0; i < 180; i++) sim.step(DT);
  return { sim, c, M };
}
console.log('card: ' + (EN.name || '?') + ' ' + f(PW / HP, 0) + ' hp; thr ' + f(THR, 3) + ' = 1,170 bhp; the card\'s sheet Vs ' + f(Vs) + ' m/s (' + f(Vs / MPH, 0) + ' mph) at its own mass');
for (const [vn, env, fx] of [['-3 (drift 0)', 'new', { drift: 0 }], ['-9', 'new', {}]]) {
  if (env) process.env.FLYDIY_SWIRL = env; else delete process.env.FLYDIY_SWIRL;
  C.PAR.propFx = Object.assign({ torque: 1, gyro: 1, pfactor: 1, swirl: 1, finDiag: 1 }, fx);
  const P0 = { twMode: def.params.twMode, twSteer: def.params.twSteer };
  for (const [wn, wp] of [['CASTOR', { twMode: 2, twSteer: P0.twSteer, unlock: true }]])
  for (const rise of ['step', 3]) {
    if (wp) { def.params.twMode = wp.twMode; def.params.twSteer = wp.twSteer; } else { def.params.twMode = P0.twMode; def.params.twSteer = P0.twSteer; }
    if (def.params.twMode === undefined) delete def.params.twMode;
    const { sim, c, M } = mk(), VsH = Vs * Math.sqrt(MASS / M), th0 = pitch(sim), T0 = fwdH(sim);
    if (rise === 'step') console.log('##### ' + vn + ': mass ' + f(M, 0) + ' -> ' + MASS + ' kg, the harness Vs ' + f(VsH) + ' m/s (' + f(VsH / MPH, 0) + ' mph), rotation at ' + f(1.05 * VsH) + ' m/s; three-point pitch ' + f(th0));
    c.brake = 0; let t = 0, air = 0, lastTh = th0, iE = 0, lastE = 0, lift = null, riseT = null, rotT = null, inRise = false, riseDone = false;
    let pk = { q: 0, rud: -1e9 }, atPk = null, nzMax = -9, nzY = null, yld0 = 0; const band = {}, bandW = {}, trace = []; let brk = null, prevSt = null, swT = null;
    for (let s = 0; s < 60 * 60; s++) {
      t = s * DT; const v = sim.cgVel(), Vg = Math.hypot(v[0], v[2]), th = pitch(sim), q = (th - lastTh) / DT; lastTh = th;
      c.thr = THR * Math.min(1, t / 2); if (wp && wp.unlock) c.twLock = 0;
      if (riseT === null && Vg >= 15) riseT = t;
      if (rotT === null && Vg >= 1.05 * VsH) rotT = t;
      let tgt = null;
      if (rotT !== null) tgt = 1 + 8 * Math.min(1, (t - rotT) / 3);
      else if (riseT !== null) tgt = rise === 'step' ? 1 : th0 + (1 - th0) * Math.min(1, (t - riseT) / rise);
      if (tgt === null) c.de = 1;
      else if (rise === 'step' && rotT === null) c.de = clamp(0.05 * (1 - th) - 0.02 * q, -0.6, 1);
      else c.de = clamp(0.08 * (tgt - th) - 0.03 * q, -0.6, 1);
      c.da = clamp(-0.05 * bank(sim), -0.5, 0.5);
      const e = errTo(sim, T0), ed = (e - lastE) / DT; lastE = e;
      const g = clamp(Math.pow(20 / Math.max(Vg, 5), 2), 0.25, 4); iE = clamp(iE + e * DT, -0.5, 0.5);
      c.dr = clamp(-g * (2.0 * e + 0.6 * iE + 0.8 * ed), -1, 1);
      sim.step(DT);
      const o = sim.out || {}, rR = -c.dr * R2D, d = sim.damage ? sim.damage() : {};
      if (swT === null && riseT === null && Vg >= 10) swT = o.swDr ? [o.swDr[0], o.swDr[1], o.swDr[2]] : 'absent';   // Engines' readout on the tail-down roll
      if (o.nz != null) nzMax = Math.max(nzMax, o.nz);
      if (nzY === null && d.yields > yld0 && d.firstYield) nzY = { nz: o.nz, t, beam: d.firstYield.beam, cls: d.firstYield.cls, Vg };
      inRise = riseT !== null && !riseDone && rotT === null; if (inRise && Math.abs(th - 1) < 1 && t - riseT > (rise === 'step' ? 0.3 : rise)) riseDone = true;
      if (inRise) { pk.q = Math.max(pk.q, Math.abs(q));
        if (Math.abs(rR) > Math.abs(pk.rud) || pk.rud === -1e9) { pk.rud = rR; const S = split(sim), Om = (o.rpm || 0) * 2 * Math.PI / 60;
          atPk = { tw: twS(sim), t: t - riseT, Vg, q, S, Om, I: Om ? S.H / Om : null, gyH: S.H * q / R2D }; } }
      { const w = twS(sim); if (w && brk === null && w[0] === 1 && prevSt === 0) brk = { t, Vg, th }; if (w) prevSt = w[0];
        if ((riseT !== null && t - riseT < 6 ? s % 6 === 5 : s % 30 === 29) && lift === null) trace.push(f(t + DT) + ':' + f(Vg) + '/' + f(th) + '/' + f(rR) + (w ? '/s' + w[0] + ' ' + f(w[1]) + ' ' + f(w[2], 2) : '')); }
      if (sim.wheelsOnGround() > 0 && Vg > 2 && lift === null) { const k = 5 * Math.floor(Vg / 5); (band[k] = band[k] || []).push(rR); const w = twS(sim); if (w) (bandW[k] = bandW[k] || []).push(w[2]); }
      if (sim.wheelsOnGround() === 0) { air += DT; if (air > 0.5 && lift === null) lift = { t: t - 0.5, V: Vg }; } else air = 0;
      if (lift && t > lift.t + 2) break;
      if (Math.abs(e * R2D) > 90) { console.log('    LOOPED at ' + f(t) + ' s'); break; }
    }
    const bs = Object.keys(band).map(Number).sort((x, y) => x - y).map(k => { const a = band[k]; const w = bandW[k]; return k + '-' + (k + 5) + ' ' + f(a.reduce((x, y) => x + y, 0) / a.length) + ' (max ' + f(Math.max(...a)) + ', breakout progress ' + (w ? f(w.reduce((x, y) => x + y, 0) / w.length, 2) : '-') + ')'; });
    const P = atPk || {}, S = P.S || {};
    console.log('  ' + vn + ' ' + wn + ' rise ' + (rise === 'step' ? 'STEP (ref334-3)' : rise + ' s') + ': peak pitch rate ' + f(pk.q) + ' deg/s; PEAK RUDDER ' + f(pk.rud) + ' deg right (' + f(pk.rud / 28 * 100, 0) + ' % of 28) at ' + f(P.t) + ' s into the rise, ' + f(P.Vg) + ' m/s, pitch rate there ' + f(P.q) + ' deg/s');
    console.log('    at the peak (N m, the world vertical): gyro ' + f(S.gy, 0) + ' | P-factor ' + f(S.pf, 0) + ' | torque ' + f(S.tq, 0) + ' | fin yaw ' + f(S.fin, 0) + ' | H ' + f(S.H, 0) + ' N m s, tail wheel state ' + (P.tw ? P.tw[0] + ' fork ' + f(P.tw[1]) + ' deg progress ' + f(P.tw[2], 2) : '-') + ', Om ' + f(P.Om) + ' rad/s, I = H / Om ' + f(P.I, 2) + ' kg m2 | gyro BY HAND H x q = ' + f(P.gyH, 0) + ' N m');
    console.log('    rudder by speed on the ground: ' + bs.join(' | '));
    console.log('    swDr on the tail-down roll at 10 m/s: ' + (swT === null ? '-' : swT === 'absent' ? 'absent' : '[' + swT.map(x => f(x, 3)).join(', ') + '] |' + f(Math.hypot(...swT), 3) + '|'));
    console.log('    breakout (linked -> castoring): ' + (brk ? 'at ' + f(brk.t) + ' s, ' + f(brk.Vg) + ' m/s, pitch ' + f(brk.th) : 'none') + ' | every 0.5 s (0.1 s through the rise) t:V/pitch/rudder/s<state> fork-deg progress: ' + trace.join(' '));
    const dd = sim.damage ? sim.damage() : {};
    console.log('    lift-off ' + (lift ? f(lift.t) + ' s at ' + f(lift.V) + ' m/s (' + f(lift.V / MPH, 0) + ' mph)' : 'NONE') + '; nz max ' + f(nzMax, 2) + '; ' + (nzY ? 'FIRST YIELD beam ' + nzY.beam + ' (' + nzY.cls + ') at ' + f(nzY.t) + ' s, ' + f(nzY.Vg) + ' m/s, nz ' + f(nzY.nz, 2) : 'no yield') + '; breaks ' + (dd.breaks || 0));
  }
  def.params.twMode = P0.twMode; def.params.twSteer = P0.twSteer; if (P0.twMode === undefined) delete def.params.twMode;
}
console.log('DONE probe');
