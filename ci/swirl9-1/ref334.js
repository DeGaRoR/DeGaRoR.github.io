// swirl9-1 (Engines' -9, A0 31 Dec): ref334-16's trim table as flown, -9 against -3 on the same tree (PAR.propFx.drift 0);
// out.swDr at the end of each point (does the slow end come up?).
// ref334-16: ref334-15 no longer broke the bay, but its bank loop still cycled (the aileron at its +-0.3 stop, roll rates
// 45-100 deg/s, yaw rate rms 25-50) and dented it twice (the climb set then lost: a dented aeroplane cannot be unsnapped). Now
// wings level only (-0.02 per deg of bank, 0.004 per deg/s of a 0.2 s low-passed roll rate, within +-0.2) and no heading hold:
// a rudder trim is the sideslip held at 0, the heading may wander.
// ref334-15: ref334-14 flew the first point with and without the unsnap: IDENTICAL to the digit, both broke - the unsnap is
// exact. The cause is in its rows: THE AILERON BANG-BANGED stop to stop (+-0.6) every 0.25-0.5 s, roll rates +-110 deg/s, the
// first yield 0.5 s in. Its roll damping (0.02 per deg/s of a frame-differenced roll rate) was 10x too strong: a limit cycle.
// ref334-6/7's climb had the same term; climb-1 a (no roll-rate term) never broke. Now 0.002, the aileron within +-0.3;
// the largest aileron and roll rate per point printed.
// ref334-13: ref334-12 kept the gear down and STILL broke the bay at 53.9 s: not the gear. What every harness run shares and the
// game's autopilot run (the card's own 2,488 kg) does not: the 317 kg of freight to the report's 2,805 kg sat on ONE node - the one
// nearest the CG, at the top longerons' VSNL / VSNR, where all of 482-488 meet. Now spread over every node by its own mass.
// ref334-12: ref334-11 (ball-centred) broke the bay 3.9 s into its first point again: the point lowered the gear at 167 mph (it
// was raised in the climb) and the break came at the end of its travel. Now the gear stays down from the take-off; the pitch
// loop is gentler (0.5 deg per m/s, 1 deg/s) over 45 s per point (the mean of the last 8 s); points under 1.2 Vs not flown;
// the new yields per point printed.
// ref334-11: ref334-10 flew the points WINGS LEVEL with the heading on the rudder (2-4 deg of sideslip: not a trim) and broke the
// bay with a pitch step into its first point; the slow points never slowed (pitch capped at 15). Now ball-centred (sideslip 0 on
// the rudder, the heading on a gentle bank), the pitch moved at most 2 deg/s within -2..25, nz per point printed.
// ref334-10: ref334-9's climb was clean, but the trim points' speed hold drove the elevator straight off the speed error and
// its integral (no pitch bound): chasing 170 mph from 157 at 300 m it dived into the ground. Now the speed sets a PITCH target
// (bounded -2..15 deg, 0.8 deg per m/s + the integral's 0.05) and the climb's proven pitch law flies it.
// ref334-9: ref334-8's take-off + climb (climb-1 a) flew clean to 300 m (0 yields), but the swap dropped flyS; restored.
// ref334-8: ref334-7 STILL broke the bay with a 3.7 deg largest rudder step and nz 0.96..1.09 - neither the rudder law nor the
// pull. climb-1 a never broke. So the take-off + climb are now climb-1 a's code VERBATIM, on to 300 m, then the trim points.
// ref334-7: ref334-6 still broke (nz 0.96..1.09, but A RUDDER STEP OF 9.7 DEG IN ONE FRAME as the climb began): the ground
// PID's integral (iE, the trim it had wound up) was dropped at the hand-over to the climb's law. Now ONE PID flies from the
// brake release to the trim points: the same gains, its integral carried across (the climb's and (B)'s iR start at the
// take-off's iE); the heading's reference stays the runway's until the climb, then the climb's start (no step in e either).
// ref334-6: ref334-5's climb STILL broke beams 482-488 (first yield 23.5 s, ~6 s after lift-off) where climb-1's same climb did
// not: the one difference is the rudder law in the air - ref334's (deg units: P 0.02 / deg = 1.15 / rad, D 0.04 per deg/s =
// 2.3 / rad/s) is ~2x climb-1's P and ~11x its D at 47 m/s (climb-1: the ground PID scheduled by (20 / V)^2, 0.25 at speed). The
// climb's pitch target now ramps from the pitch it starts at (ref334-5: from 3 deg, a push at +2 s); the
// climb and (B) now fly climb-1's law (rad units, scheduled), its integral allowed to +-4 rad s for the trim (0.6 x 4 x 0.25 =
// 0.6 ctl at speed); the largest rudder step per frame printed after the climb.
// ref334-5 (A0 31 Dec: the trim table in the air, fig. 10): climb-1 showed ref334-4's break was the harness (climb-1 a, the same
// climb after climb-1's take-off - the tail up over 3 s, the rotation firmer - no yield, no break; the card as it is on the
// autopilot flies its circuit, beam 484 dented on the roll, no break). This run takes climb-1's take-off and flies (B); LIVE and
// NEW (-3) only (-1 = LIVE on the ground, read).
// ref334-4 (ref334-3: the take-offs read; (B) never ran - the fuselage beams 482-488 broke ('kink') 4 s into the climb, 1.4 s after
// the gear lever went up): A1 not flown again (read in ref334-3); the beams 482-488 described (their nodes' places from the CG);
// the climb gentler (the pitch target ramped 3 -> 10 deg over 6 s, the elevator within +-0.3, i.e. 17 deg) and the gear lever
// up only at 150 m; the first yield / break printed after the climb and after each (B) point; (B)'s elevator within +-0.3
// ref334-3: ref334-2's two slips fixed (a fresh aeroplane per take-off: unsnap left A2 in the air; (B)'s lastA redeclared)
// ref334-2: ref334-1's harness fixed - (B) never left the ground (the 60 m cut fired in the climb itself), (A)'s rudder assist
// beat between the stops once the tail rose; (A) now flies BOTH: A1 the game's assist (as before), A2 a smooth heading hold (the
// referee's: a PID on the nose's angle to the runway from the body's right axis, stopped at 57.3 deg so the NEED shows, flagged
// past 28), rotation at 1.05 Vs to 9 deg; (B) climbs at 60 m/s without the cut. Heading errors from zR (the body's right axis).
// ref334-2 (A0 31 Dec, with Engines): THE REFEREE FLIGHT ON NACA L-334 (the Spitfire VA's flying qualities, Langley Dec 41 -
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
const VARIANTS = [['-3 (drift 0)', 'new', { drift: 0 }], ['-9', 'new', {}]];
const att = sim => {
  const [xA, yU, zR] = sim.axes(), v = sim.cgVel(), o = sim.out || {};
  const hd = Math.atan2(-xA[2], -xA[0]) * R2D;   // the nose's bearing in the world's x-z plane
  return { ph: Math.atan2(-zR[1], yU[1]) * R2D, th: Math.asin(clamp(-xA[1], -1, 1)) * R2D, hd, V: Math.hypot(v[0], v[1], v[2]), Vg: Math.hypot(v[0], v[2]),
           vy: v[1], onG: sim.wheelsOnGround(), beta: (o.beta || 0) * R2D, agl: sim.cgPos()[1] };
};
const wrap = d => ((d + 540) % 360) - 180;
const errTo = (sim, t) => { const zR = sim.axes()[2]; return Math.asin(clamp(t[0] * zR[0] + t[2] * zR[2], -1, 1)); };   // + = the target lies to the RIGHT of the nose (rad)
const fwdH = sim => { const xA = sim.axes()[0], h = Math.hypot(xA[0], xA[2]) || 1; return [-xA[0] / h, 0, -xA[2] / h]; };
const swStr = sim => { const d = (sim.out || {}).swDr; return d ? '[' + d.map(x => f(x, 3)).join(', ') + '] |' + f(Math.hypot(d[0], d[1], d[2]), 3) + '|' : 'absent'; };
const yawSplit = sim => { const o = sim.out || {}, P = o.propFx || {}, n = P.Q ? P.Q.length : 0; let tq = 0, gy = 0, pf = 0;
  for (let k = 0; k < n; k++) { tq += P.tq[k*3+1]; gy += P.gyro[k*3+1]; pf += P.pf[k*3+1]; } return { fin: o.finYaw || 0, tq, gy, pf }; };
try { const B = def.beams || [], N = def.nodes || [], P = n => (n.p || [n.x, n.y, n.z]), cgx = N.reduce((a, n) => a + n.m * P(n)[0], 0) / N.reduce((a, n) => a + n.m, 0);
  for (const bi of [482, 483, 484, 485, 487, 488]) { const b = B[bi]; if (!b) continue; const ia = b.a != null ? b.a : b.i, ib = b.b != null ? b.b : b.j, na = N[ia], nb = N[ib];
    console.log('beam ' + bi + ' ' + JSON.stringify(Object.fromEntries(Object.entries(b).filter(([k, v]) => typeof v !== 'object').slice(0, 10))) + (na && nb ? ' nodes ' + ia + ' ' + JSON.stringify(P(na).map(x => +(+x).toFixed(2))) + ' ' + (na.tag || na.role || '') + ' - ' + ib + ' ' + JSON.stringify(P(nb).map(x => +(+x).toFixed(2))) + ' ' + (nb.tag || nb.role || '') : '') + ' (CG x ' + cgx.toFixed(2) + ')'); } } catch (e) { console.log('beams: ' + e.message); }
for (const [vn, env, fx] of VARIANTS) {
  if (env) process.env.FLYDIY_SWIRL = env; else delete process.env.FLYDIY_SWIRL;
  C.PAR.propFx = Object.assign({ torque: 1, gyro: 1, pfactor: 1, swirl: 1, finDiag: 1 }, fx);
  // a fresh aeroplane per take-off (ref334-2: unsnap after A1 left A2 in the air)
  let freightSaid = false;
  const mk = () => {
  const F = L.flatWorld(0), sim = C.makeSim(def, F.W); sim.reset(0); if (sim.stance) sim.stance();
  C.placeAtAerodrome(sim, Object.assign({}, F.strip, { elev: 0, spawnElev: 0 }));
  let M = 0; for (let i = 0; i < sim.n; i++) M += sim.m[i];
  if (MASS > M + 1) { const cg = sim.cgPos(); let best = 0, bd = 1e9;
    for (let i = 0; i < sim.n; i++) { const d = Math.hypot(sim.p[i*3] - cg[0], sim.p[i*3+1] - cg[1], sim.p[i*3+2] - cg[2]); if (d < bd) { bd = d; best = i; } }
    if (!freightSaid) { freightSaid = true; console.log('  (ref334-12 and before put the ' + f(MASS - M, 0) + ' kg on ONE node, ' + best + ' at [' + [0, 1, 2].map(k => f(sim.p[best*3+k] - sim.p[0*3+k], 2)).join(', ') + '] from node 0)'); }
    // ref334-13: THE EXTRA MASS SPREAD OVER EVERY NODE in proportion to its own mass (the CG and the inertias' proportions kept)
    const L2 = []; for (let i = 0; i < sim.n; i++) if (sim.m[i] > 0) L2.push([i, (MASS - M) * sim.m[i] / M]);
    sim.setFreight(L2); }
  let M2 = 0; for (let i = 0; i < sim.n; i++) M2 += sim.m[i];
  const c = sim.ctl; c.thr = 0; c.brake = 1; c.de = 1; c.da = 0; c.dr = 0; c.gear = 1; c.flap = 0;
  for (let i = 0; i < 180; i++) sim.step(DT);
    return { sim, c, M, M2, F };
  };
  let { sim, c, M, M2, F } = mk();
  console.log('##### ' + vn + ': mass ' + f(M, 0) + ' -> ' + f(M2, 0) + ' kg');
  // ref334-8: THE TAKE-OFF AND THE CLIMB ARE climb-1's VARIANT a, VERBATIM (one loop, the lift-off's climb law from the lift-off;
  // climb-1 a flew 25 s after its lift-off with no yield on this card and this mass), on to 300 m; the trim points from there
  ({ sim, c, F } = mk());
  const VsH = Vs * Math.sqrt(MASS / M), pitch = s2 => Math.asin(clamp(-s2.axes()[0][1], -1, 1)) * R2D, bank = s2 => { const [, yU, zR] = s2.axes(); return Math.atan2(-zR[1], yU[1]) * R2D; };
  const th0 = pitch(sim), T0 = fwdH(sim);
  c.brake = 0; let t = 0, lastTh = th0, iE = 0, lastE = 0, riseT = null, rotT = null, lift = null, air = 0, fy = null, fb = null, nzLo = 9, nzHi = -9, drStep = 0, thC0 = null, rows = [];
  for (let s = 0; s < 150 * 60; s++) {
    t = s * DT; const v = sim.cgVel(), Vg = Math.hypot(v[0], v[2]), th = pitch(sim), q = (th - lastTh) / DT; lastTh = th;
    const up = lift !== null, tl = up ? t - lift.t : 0, dr0 = c.dr;
    c.thr = THR * Math.min(1, t / 2);
    if (riseT === null && Vg >= 15) riseT = t; if (rotT === null && Vg >= 1.05 * VsH) rotT = t;
    let tgt;
    if (up) tgt = Math.min(10, 3 + 7 * tl / 6); else if (rotT !== null) tgt = 1 + 8 * Math.min(1, (t - rotT) / 3); else if (riseT !== null) tgt = th0 + (1 - th0) * Math.min(1, (t - riseT) / 3); else tgt = null;
    c.de = tgt === null ? 1 : up ? clamp(0.05 * (tgt - th) - 0.02 * q, -0.3, 0.3) : clamp(0.08 * (tgt - th) - 0.03 * q, -0.6, 1);
    c.da = clamp(-0.05 * bank(sim), -0.5, 0.5);
    const e = errTo(sim, T0), ed = (e - lastE) / DT; lastE = e;
    { const g = clamp(Math.pow(20 / Math.max(Vg, 5), 2), 0.25, 4); iE = clamp(iE + e * DT, -0.5, 0.5); c.dr = clamp(-g * (2.0 * e + 0.6 * iE + 0.8 * ed), -1, 1); }
    if (up) { c.gear = 1;   // ref334-12: the gear stays DOWN in the climb (the take-off condition's points fly it down; -9..-11 lowered it at 167 mph and broke the bay at the end of its travel)
      drStep = Math.max(drStep, Math.abs(c.dr - dr0)); }
    sim.step(DT);
    if (sim.wheelsOnGround() === 0) { air += DT; if (air > 0.5 && lift === null) { lift = { t: t - 0.5, V: Vg }; thC0 = th; } } else air = 0;
    const d = sim.damage ? sim.damage() : {}, nz = sim.out ? sim.out.nz : null;
    if (up && nz != null) { nzLo = Math.min(nzLo, nz); nzHi = Math.max(nzHi, nz); }
    if (fy === null && d.firstYield) fy = { t, beam: d.firstYield.beam, nz, up };
    if (fb === null && d.firstBreak) fb = { t, beam: d.firstBreak.beam, how: d.firstBreak.how, nz };
    if (up && tl < 10 && s % 15 === 14) rows.push('    ' + f(tl, 2) + ' | ' + f(Math.hypot(v[0], v[1], v[2])) + ' | ' + f(sim.cgPos()[1], 0) + ' | ' + f(th) + ' | ' + f(bank(sim)) + ' | ' + f(nz, 2) + ' | ' + f(c.de, 2) + ' ' + f(c.da, 2) + ' ' + f(-c.dr * R2D) + ' | ' + (d.yields || 0));
    if (up && sim.cgPos()[1] >= 300) break;
    if (fb && t > fb.t + 2) break;
  }
  console.log('  TAKE-OFF + CLIMB (climb-1 a): ' + (lift ? 'lift-off at ' + f(lift.t) + ' s, ' + f(lift.V) + ' m/s' : 'NO LIFT-OFF') + '; FIRST YIELD ' + (fy ? 'beam ' + fy.beam + ' at ' + f(fy.t) + ' s' + (fy.up ? ' (' + f(fy.t - lift.t) + ' s after lift-off)' : ' ON THE GROUND') + ', nz ' + f(fy.nz, 2) : 'none') + '; FIRST BREAK ' + (fb ? 'beam ' + fb.beam + ' (' + fb.how + ') at ' + f(fb.t) + ' s, nz ' + f(fb.nz, 2) : 'none'));
  console.log('    t after lift-off | V | agl | pitch | bank | nz | de da rudder-deg-right | yields');
  for (const r of rows) console.log(r);
  if (!lift) continue;
  let iR = iE, iV = 0, lastA = att(sim);
  const TH = fwdH(sim); let lastE2 = null;
  let up = lift ? t - lift.t : 0;
  // ref334-11: THE TRIM IS FLOWN BALL-CENTRED, as a test pilot trims for a rudder table: the rudder holds the SIDESLIP at 0 (its
  // integral finds the trim), the heading is held by a gentle BANK (1 deg per deg off, within 10), the speed by the pitch (a target
  // within -2..25 deg, moved at most 2 deg/s so no point starts with a push; ref334-10 broke the bay 3.8 s into its first point
  // after a step from 9.4 to 4.6 deg); nz and the first yield per point printed
  let iB = 0, nzPk = [9, -9], daPk = 0, prPk = 0;
  const flyS = (Vt, sec, gear, acc, cut = true) => {
    let thC = null, thB = null, phF = 0; const drT0 = c.dr; iB = 0; nzPk = [9, -9]; daPk = 0; prPk = 0;
    c.gear = gear; c.thr = THR; c.flap = 0;
    for (let s = 0; s < sec * 60; s++) {
      const A = att(sim), thd = (A.th - lastA.th) / DT, phd = (A.ph - lastA.ph) / DT; lastA = A;
      iB = clamp(iB + A.beta * DT, -60, 60);
      c.dr = clamp(drT0 - 0.02 * A.beta - 0.03 * iB, -1, 1);   // (out.beta + = the air from the right; right rudder makes it -)
      phF += (phd - phF) * Math.min(1, DT / 0.2);   // the roll rate low-passed (0.2 s): a frame-differenced bank of a flexing lattice is noisy
      c.da = clamp(-0.02 * A.ph - 0.004 * phF, -0.2, 0.2); daPk = Math.max(daPk, Math.abs(c.da)); prPk = Math.max(prPk, Math.abs(phF));   // ref334-16: wings level only, no heading hold (a trim needs the sideslip, not the heading)
      iV = clamp(iV + (A.V - Vt) * DT, -60, 60);
      if (thC === null) { thC = A.th; thB = A.th; } const thT = clamp(thB + 0.5 * (A.V - Vt) + 0.02 * iV, -2, 25);
      thC += clamp(thT - thC, -1 * DT, 1 * DT);
      c.de = clamp(0.05 * (thC - A.th) - 0.02 * thd, -0.3, 0.3);
      sim.step(DT);
      { const nz = sim.out ? sim.out.nz : null; if (nz != null) { nzPk[0] = Math.min(nzPk[0], nz); nzPk[1] = Math.max(nzPk[1], nz); } }
      if (acc) acc(A, s);
      if (cut && A.agl < 60) return false;
    }
    return true;
  };
  up = Math.round(up);
  const dmgS = () => { const d = sim.damage ? sim.damage() : {}; return 'yields ' + d.yields + ', breaks ' + d.breaks + (d.firstYield ? ', first yield beam ' + d.firstYield.beam + ' (' + d.firstYield.cls + ') at ' + f(d.firstYield.t) + ' s' : '') + (d.firstBreak ? ', FIRST BREAK beam ' + d.firstBreak.beam + ' (' + d.firstBreak.cls + ', ' + d.firstBreak.how + ') at ' + f(d.firstBreak.t) + ' s' : ''); };
  console.log('  after the climb: ' + dmgS() + '; the largest rudder step in a frame ' + f(drStep * R2D, 2) + ' deg; nz in the climb ' + f(nzLo, 2) + '..' + f(nzHi, 2) + '; the pitch at its start ' + f(thC0));
  console.log('  climbed to ' + f(att(sim).agl, 0) + ' m in ' + up + ' s at ' + f(att(sim).V) + ' m/s');
  const hi = sim.snap(), hiC = Object.assign({}, c), iHi = iR;
  const REF1 = { 'take-off condition': { gear: 1, pts: [[81, 23], [97, 17], [107, 12], [120, 7], [135, 5], [170, 3]] },
                 climb: { gear: 0, pts: [[77, 24.5], [80, 16], [87, 14], [110, 10], [142, 6], [180, 3.5], [220, 1.5]] } };
  for (const [cn, CF] of Object.entries(REF1)) {
    console.log('  (B) ' + cn + ' (gear ' + (CF.gear ? 'down' : 'up') + ')   mph | L-334 deg right | rudder deg right (% of 28) | sideslip deg | bank | yaw rate deg/s rms | climb m/s | fin yaw | P-factor | torque | gyro  (N m)');
    if (!sim.unsnap(hi)) { console.log('    (the 300 m state could not be restored: the aeroplane is not whole - ' + JSON.stringify(sim.damage ? sim.damage() : null).slice(0, 200) + ')'); break; }
    Object.assign(c, hiC); lastA = att(sim); iR = iHi; iV = 0; lastE2 = null;
    for (const [mph, ref] of CF.pts.slice().sort((a, b) => b[0] - a[0])) {
      if (att(sim).agl < 150) { if (!sim.unsnap(hi)) { console.log('    (not whole: the points below stop)'); break; } Object.assign(c, hiC); lastA = att(sim); iV = 0; lastE2 = null; }
      const acc = { n: 0, v: 0, dr: 0, b: 0, ph: 0, r2: 0, vy: 0, fin: 0, pf: 0, tq: 0, gy: 0 }; let lastH = null;
      if (mph * MPH < 1.2 * VsH) { console.log('    ' + String(mph).padStart(4) + ' | ' + f(ref) + ' | not flown: under 1.2 Vs of the harness copy (' + f(1.2 * VsH / MPH, 0) + ' mph)'); continue; }
      const yB = (sim.damage ? sim.damage().yields : 0) || 0;
      const ok = flyS(mph * MPH, 45, CF.gear, (A, s) => {
        if (s < 37 * 60) { lastH = A.hd; return; }
        const Y = yawSplit(sim), r = lastH == null ? 0 : wrap(A.hd - lastH) / DT; lastH = A.hd;
        acc.n++; acc.v += A.V; acc.dr += -c.dr * R2D; acc.b += A.beta; acc.ph += A.ph; acc.r2 += r * r; acc.vy += A.vy; acc.fin += Y.fin; acc.pf += Y.pf; acc.tq += Y.tq; acc.gy += Y.gy; });
      const n = acc.n || 1, rud = acc.dr / n;
      console.log('    ' + String(mph).padStart(4) + ' (flew ' + f(acc.v / n / MPH, 0) + ') | ' + f(ref) + ' | ' + f(rud) + ' (' + f(rud / RUD_MAX * 100, 0) + ' %)' + (Math.abs(rud) > RUD_MAX ? ' PAST THE STOP' : '') + ' | ' + f(acc.b / n, 2) + ' | ' + f(acc.ph / n) + ' | ' + f(Math.sqrt(acc.r2 / n), 2) + ' | ' +
        f(acc.vy / n) + ' | ' + f(acc.fin / n, 0) + ' | ' + f(acc.pf / n, 0) + ' | ' + f(acc.tq / n, 0) + ' | ' + f(acc.gy / n, 0) + ' | swDr ' + swStr(sim) + ' | new yields ' + (((sim.damage ? sim.damage().yields : 0) || 0) - yB) + ' | max aileron ' + f(daPk, 2) + ', max roll rate ' + f(prPk, 0) + '/s | nz ' + f(nzPk[0], 2) + '..' + f(nzPk[1], 2) + (ok ? '' : ' | (cut: under 60 m)') + ((sim.damage && sim.damage().breaks) ? ' | ' + dmgS() : ''));
    }
  }
}
console.log('DONE probe');
