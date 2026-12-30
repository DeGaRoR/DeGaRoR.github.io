#!/usr/bin/env node
// GATE RUDDERASSIST (WS-291, pieces 1 and 2: the ground and the air) - the rudder assist (src/core/39d_rudder_assist.js) flown by a player
// with NO FEET: the stick and the throttle scripted, the pedal 0, the aeroplane placed on the line-up the game's own
// departure plans at Jolene's HOME (placeAtLineup, the circuit rule: from the line-up) and flown by hand to lift-off:
//   1  OFF IS TODAY: the same take-off flown with no assist and with step(..., 'off') every step: the same track to the
//      bit (the step at OFF touches nothing); and the same flight at LIGHT must NOT be the same track (the row measures)
//   2  THE TAKE-OFF RUN, NO FEET, per aeroplane (the Cub and the Jodel: taildraggers, their tails coming up; the C172: a
//      tricycle) in calm air and with 3 m/s across: OFF is printed (today's swing, the baseline); LIGHT keeps the wheels
//      within LIGHT_M of the centreline to lift-off and FULL within FULL_M, the heading within HDG_DEG; every run lifts
//      off and none ground-loops (|yaw rate| under LOOP_DPS); the assisted run's worst offset under the OFF run's when
//      that swung past FULL_M (the assist is what keeps it straight, not the airframe)
//   3  THE FEET WIN (the Cub, LIGHT): a pedal step to 0.3 on the roll - the assist's share under 0.02 within 0.35 s; a pedal
//      held at 0.6 (a turn asked) keeps it under 0.02 for as long as it is held; let go, the rudder moves no faster than a
//      foot (|d dr / dt| under KICK per s)
//   4+5 THE AIR (piece 2), the Cub and the C172 on the stick alone after the same take-off: the full-power climb at 7 deg of
//      pitch (the last 10 s of CLIMB_S): the heading drifts under CLIMB_DRIFT and the mean slip under CLIMB_SLIP; then a 30 deg
//      bank turn, 360 deg: the mean slip under TURN_MEAN and the peak under TURN_PEAK - at FULL (OFF and LIGHT printed)
//   A0 THE ROWS GO RED: a run planted at twice FULL_M off the line, and a share that stays at 0.1 under a moving pedal,
//      must each fail their row
//   node tools/_rudderassist_check.js   -> "GATE RUDDERASSIST: PASS|FAIL (n)"
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname, FD = path.join(T, '..');
const C = require(path.join(T, 'flight_core.js')), IN = require(path.join(T, 'island_node.js')), LB = require(path.join(T, '_load_build.js'));
const LIGHT_M = 6, FULL_M = 3, HDG_DEG = 5, LOOP_DPS = 30, KICK = 3.0, DT = 1 / 60, CAP_S = 200;
const CLIMB_S = 25, TURN_MEAN = 1.5, TURN_PEAK = 4, CLIMB_DRIFT = 2, CLIMB_SLIP = 1;   // rows 4 and 5 (the design's), deg

const W = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
const CARDS = [['Cub', 'builds/cub_2026-09-20_corrected.json'], ['Jodel', 'builds/jodel_2026-09-20_corrected.json'],
               ['C172', 'builds/cessna172r_2026-11-08.json']];
const defs = {};
const defOf = f => defs[f] || (defs[f] = C.buildGen(C.genMigrateSpec(LB.loadBuild(path.join(FD, f)).spec)));
const HOME = W.aerodromes.find(a => a.id === 'HOME');
const fails = [];
const say = s => console.log(s);

// the line-up the departure plans, once per card (the pilot only plans it: the flight is the hand's)
const poses = {};
function poseOf(card) {
  if (poses[card]) return poses[card];
  const def = defOf(card), site = C.siteOf(HOME.id);
  const sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
  if (site && site.stand) C.placeAtStand(sim, HOME, site.stand); else C.placeAtAerodrome(sim, HOME);
  C.seatOnGround(sim, (x, z) => W.terrainH(x, z), def.refs);
  const ap = C.makePilot(sim, def, W, {}); ap.setRoute(HOME, HOME); ap.departFrom(HOME, HOME, site);
  return (poses[card] = ap.lineupPose && ap.lineupPose());
}

// one take-off by hand. o: { level: null (no assist) | 'off' | 'light' | 'full', xw: m/s across, ped: t => pedal,
// air: fly on - a wings-level climb at 7 deg of pitch for CLIMB_S, then a 30 deg bank on the stick for a whole turn }
function takeoff(card, o) {
  const def = defOf(card), pose = poseOf(card);
  if (!pose) return { err: 'no line-up pose' };
  const sh = C.machineSheet(def), Vs = sh.Vs || 15;
  const trike = (def.params.ap && def.params.ap.rolloutMode === 'trike') || (def.params.twSteer || 0.5) < 0;
  const sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
  C.placeAtLineup(sim, HOME, pose, W, def.refs);
  // the line: the nose as placed (the runway's axis through the hold)
  const xA0 = sim.axes()[0], cg0 = sim.cgPos();
  let ux = -xA0[0], uz = -xA0[2]; const ul = Math.hypot(ux, uz); ux /= ul; uz /= ul;
  const xw = o.xw || 0;   // across: + from the line's right (the air moving toward its left)
  W.setWeather({ wind: { base: [-xw * uz, 0, xw * ux], gust: 0, refH: 10 } });
  const RA = o.level ? C.makeRudderAssist(sim, def, W) : null;
  const c = sim.ctl;
  c.de = 0; c.da = 0; c.dr = 0; c.thr = 0; c.brake = 1; c.brakeD = 0;
  for (let i = 0; i < 120; i++) sim.step(DT);   // settled on the brakes
  c.brake = 0;
  const HB = new Float64Array(1), HU = new Uint32Array(HB.buffer); let hash = 2166136261 >>> 0;
  const mix = v => { HB[0] = v; hash = Math.imul(hash ^ HU[0], 16777619) >>> 0; hash = Math.imul(hash ^ HU[1], 16777619) >>> 0; };
  let worst = 0, hdgW = 0, loop = 0, lift = null, air = 0, t = 0, shares = [], shPrev = null, kick = 0, hdPrev = null;
  let thP = null, phP = null, turnT = null, turned = 0, hdU = 0;
  const climbB = [], turnB = [], hdAt = {};
  for (let s = 0; s < CAP_S * 60; s++) {
    t = s * DT;
    const vcg = sim.cgVel(), V = Math.hypot(vcg[0], vcg[2]);
    // the hand: full power over 2 s; a taildragger's stick forward from 0.4 Vs (the tail up) to 1.1 Vs; back at 1.15 Vs
    c.thr = Math.min(1, t / 2);
    c.de = V > 1.15 * Vs ? 0.25 : (!trike && V > 0.4 * Vs ? -0.15 : 0);
    c.da = 0;
    { // the stick in the air (o.air): the pitch held at 7 deg (4 in the turn), the bank at 0 then 30 deg right - a hand's P-D
      const A3 = sim.axes(), th = Math.asin(Math.max(-1, Math.min(1, -A3[0][1]))), ph = Math.atan2(-A3[2][1], A3[1][1]);
      const q = thP === null ? 0 : (th - thP) / DT, pr = phP === null ? 0 : (ph - phP) / DT;
      thP = th; phP = ph;
      if (o.air && lift !== null && t > lift) {
        const thT = (turnT !== null ? 4 : 7) / 57.2958, phT = turnT !== null ? 30 / 57.2958 : 0;
        c.de = Math.max(-0.3, Math.min(0.4, 0.15 + 1.5 * (thT - th) - 0.3 * q));
        c.da = Math.max(-0.3, Math.min(0.3, 2.0 * (phT - ph) - 0.5 * pr));
      }
    }
    const ped = o.ped ? o.ped(t) : 0;
    c.dr = ped; c.brakeD = 0;
    if (RA) RA.step(DT, c, ped, o.level);
    if (RA) {
      shares.push([t, RA.share, ped]);
      // the assist's own rudder after the foot lets go (the player's step is theirs): no faster than KICK
      if (shPrev !== null && o.kickFrom != null && t >= o.kickFrom) kick = Math.max(kick, Math.abs(RA.share - shPrev) / DT);
      shPrev = RA.share;
    }
    sim.step(DT);
    const cg = sim.cgPos(), xA = sim.axes()[0];
    mix(cg[0]); mix(cg[2]); mix(c.dr);
    const off = -(cg[0] - cg0[0]) * uz + (cg[2] - cg0[2]) * ux;
    let nx = -xA[0], nz = -xA[2];
    const hd = Math.atan2(nz * ux - nx * uz, nx * ux + nz * uz) * 57.2958;
    const onG = sim.wheelsOnGround();
    if (lift === null) { worst = Math.max(worst, Math.abs(off)); hdgW = Math.max(hdgW, Math.abs(hd)); }
    const r = hdPrev === null ? 0 : Math.abs(((hd - hdPrev + 540) % 360) - 180) / DT;   // the heading's rate, deg/s
    if (hdPrev !== null) hdU += ((hd - hdPrev + 540) % 360) - 180;   // the heading unwrapped (deg)
    hdPrev = hd;
    if (onG > 0 && r > loop) loop = r;
    if (onG === 0) { air += DT; if (air > 1 && lift === null) lift = t - 1; } else air = 0;
    if (lift !== null && !o.air && t > lift + 2) break;
    if (lift !== null && o.air) {
      const vv = sim.cgVel(), zR3 = sim.axes()[2], vl = Math.hypot(vv[0], vv[1], vv[2]) || 1;
      const b = Math.asin(Math.max(-1, Math.min(1, (vv[0] * zR3[0] + vv[1] * zR3[1] + vv[2] * zR3[2]) / vl))) * 57.2958;
      const ta = t - lift;
      if (ta >= CLIMB_S - 10 && ta < CLIMB_S) climbB.push(b);
      if (hdAt.a == null && ta >= CLIMB_S - 10) hdAt.a = hdU;
      if (hdAt.b == null && ta >= CLIMB_S) hdAt.b = hdU;
      if (turnT === null && ta >= CLIMB_S) { turnT = t; hdAt.t0 = hdU; }
      if (turnT !== null && t > turnT + 4) turnB.push(b);
      if (turnT !== null) turned = Math.abs(hdU - hdAt.t0);
      if (turned >= 360 || t > lift + CLIMB_S + 90) break;
    }
    if (!Number.isFinite(cg[1])) return { err: 'diverged at t ' + t.toFixed(1) };
  }
  const mAbs = a => a.length ? a.reduce((x, y) => x + Math.abs(y), 0) / a.length : null, pAbs = a => a.length ? Math.max(...a.map(Math.abs)) : null;
  const airR = o.air ? { climbSlip: mAbs(climbB), drift: hdAt.a != null && hdAt.b != null ? Math.abs(hdAt.b - hdAt.a) : null,
                         turnSlip: mAbs(turnB), turnSlipPk: pAbs(turnB), turned } : null;
  return { worst, hdgW, loop, lift, hash: hash.toString(16), shares, kick, Vs, air: airR };
}
const f1 = v => (v == null ? '-' : v.toFixed(1));
const runLine = (n, r) => r.err ? n + ': ' + r.err : n + ': worst ' + f1(r.worst) + ' m off the line, heading ' + f1(r.hdgW) + ' deg, ground yaw rate ' + f1(r.loop) + ' deg/s, lift-off ' + (r.lift == null ? 'NONE' : 't ' + f1(r.lift) + ' s');
// row 2's verdict on one run (also judged on a planted run, A0)
function rowRun(r, level, off) {
  if (r.err || r.lift == null) return 'no lift-off';
  const lim = level === 'full' ? FULL_M : LIGHT_M;
  if (r.worst > lim) return 'off the line ' + f1(r.worst) + ' m > ' + lim;
  if (r.hdgW > HDG_DEG) return 'heading ' + f1(r.hdgW) + ' deg > ' + HDG_DEG;
  if (r.loop > LOOP_DPS) return 'ground loop ' + f1(r.loop) + ' deg/s';
  if (off && !off.err && off.worst > FULL_M && r.worst >= off.worst) return 'no better than OFF (' + f1(r.worst) + ' >= ' + f1(off.worst) + ' m)';
  return null;
}
// row 3's verdict: the share after a pedal step (t0) and while a pedal is held (t1..t2)
function rowFeet(sh, t0, t1, t2) {
  const at = (a, b) => sh.filter(q => q[0] >= a && q[0] <= b);
  const s0 = at(t0 + 0.35, t0 + 0.4);
  if (!s0.length || s0.some(q => Math.abs(q[1]) >= 0.02)) return 'the share ' + (s0.length ? s0[0][1].toFixed(3) : '?') + ' 0.35 s after the pedal step';
  const held = at(t1 + 0.35, t2);
  if (held.some(q => Math.abs(q[1]) >= 0.02)) return 'the share reached ' + Math.max(...held.map(q => Math.abs(q[1]))).toFixed(3) + ' with the pedal held at 0.6';
  return null;
}

// ROW 1
{
  const cub = CARDS[0][1];
  const a = takeoff(cub, { level: null }), b = takeoff(cub, { level: 'off' }), l = takeoff(cub, { level: 'light' });
  const ok = !a.err && a.hash === b.hash && a.hash !== l.hash;
  say('  1 OFF IS TODAY: no assist ' + a.hash + ', step at OFF ' + b.hash + ', LIGHT ' + l.hash + ' - ' + (ok ? 'ok' : 'FAIL'));
  if (!ok) fails.push('1');
}
// ROW 2
for (const [nm, card] of CARDS) for (const xw of [0, 3]) {
  const tag = nm + (xw ? ' 3 m/s across' : ' calm');
  const off = takeoff(card, { level: null, xw }), li = takeoff(card, { level: 'light', xw }), fu = takeoff(card, { level: 'full', xw });
  say('  2 ' + tag + ' (Vs ' + f1(off.Vs) + ' m/s)');
  say('      ' + runLine('OFF  ', off));
  for (const [lv, r] of [['light', li], ['full', fu]]) {
    const v = rowRun(r, lv, off);
    say('      ' + runLine(lv.toUpperCase().padEnd(5), r) + ' - ' + (v ? 'FAIL: ' + v : 'ok'));
    if (v) fails.push('2 ' + tag + ' ' + lv);
  }
}
// ROW 3
{
  const cub = CARDS[0][1];
  const ped = t => (t >= 4 && t < 6 ? 0.3 : t >= 7 && t < 9 ? 0.6 : 0);
  const r = takeoff(cub, { level: 'light', ped, kickFrom: 9 });
  const v = r.err ? r.err : rowFeet(r.shares, 4, 7, 9) || (r.kick > KICK ? 'the rudder moved ' + r.kick.toFixed(2) + ' /s after the release' : null);
    say('  3 THE FEET WIN (Cub, LIGHT): ' + (v ? 'FAIL: ' + v : 'ok') + ' (after the release the assist\'s rudder at most ' + (r.kick || 0).toFixed(2) + ' /s)');
  if (v) fails.push('3');
  // A0: planted runs go red
  const planted = Object.assign({}, r, { worst: 2 * FULL_M, lift: 10 });
  const pShares = r.shares.map(q => (q[0] >= 4 && q[0] < 9 ? [q[0], 0.1, q[2]] : q));
  const a0 = rowRun(planted, 'full', null) && rowFeet(pShares, 4, 7, 9);
  say('  A0 THE ROWS GO RED: a run ' + 2 * FULL_M + ' m off at FULL -> ' + (rowRun(planted, 'full', null) || 'PASSED') + '; a share of 0.1 under the pedal -> ' + (rowFeet(pShares, 4, 7, 9) || 'PASSED') + ' - ' + (a0 ? 'ok' : 'FAIL'));
  if (!a0) fails.push('A0');
}
// ROWS 4 + 5: THE AIR (piece 2), the Cub and the C172 - the full-power climb on the stick alone (the last 10 s of CLIMB_S
// after lift-off: the heading's drift and the mean slip), then a 30 deg bank turn on the stick, 360 deg (its mean and peak slip)
const rowAir = r => {
  const a = r.air;
  if (r.err || !a) return r.err || 'no air';
  if (a.turned < 360) return 'the turn ' + f1(a.turned) + ' deg of 360';
  if (a.drift > CLIMB_DRIFT) return 'the climb drifted ' + f1(a.drift) + ' deg in 10 s';
  if (a.climbSlip > CLIMB_SLIP) return 'the climb slipped ' + f1(a.climbSlip) + ' deg';
  if (a.turnSlip > TURN_MEAN || a.turnSlipPk > TURN_PEAK) return 'the turn slipped ' + f1(a.turnSlip) + ' deg mean, ' + f1(a.turnSlipPk) + ' peak';
  return null;
};
const airLine = (n, r) => r.err || !r.air ? n + ': ' + (r.err || 'no air') : n + ': climb drift ' + f1(r.air.drift) + ' deg / 10 s, slip ' + f1(r.air.climbSlip) +
  ' deg; turn ' + f1(r.air.turned) + ' deg, slip mean ' + f1(r.air.turnSlip) + ' peak ' + f1(r.air.turnSlipPk) + ' deg';
for (const [nm, card] of [CARDS[0], CARDS[2]]) {
  const off = takeoff(card, { level: null, air: true }), fu = takeoff(card, { level: 'full', air: true }), li = takeoff(card, { level: 'light', air: true });
  say('  4+5 ' + nm + ' in the air, on the stick alone');
  say('      ' + airLine('OFF  ', off) + ' (the baseline)');
  say('      ' + airLine('LIGHT', li) + ' (printed)');
  const v = rowAir(fu);
  say('      ' + airLine('FULL ', fu) + ' - ' + (v ? 'FAIL: ' + v : 'ok'));
  if (v) fails.push('4+5 ' + nm);
}
console.log('GATE RUDDERASSIST: ' + (fails.length ? 'FAIL (' + fails.length + ') ' + fails.join(', ') : 'PASS'));
process.exit(fails.length ? 1 : 0);
