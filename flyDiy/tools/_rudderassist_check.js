#!/usr/bin/env node
// GATE RUDDERASSIST (WS-291, piece 1: the ground) - the rudder assist (src/core/39d_rudder_assist.js) flown by a player
// with NO FEET: the stick and the throttle scripted, the pedal 0, the aeroplane placed on the line-up the game's own
// departure plans (placeAtLineup, the circuit rule: from the line-up) and flown by hand to lift-off. Every offset and
// heading is against THE RUNWAY (the user, 30 Dec: "It should hold the direction of the runway"): the strip under the
// aeroplane (38b flightWhere) and its direction nearer the nose; the offset from the line through the start along it
// (LIGHT: the direction only) and from the strip's middle (FULL: back to the middle too):
//   1  OFF IS TODAY: the same take-off flown with no assist and with step(..., 'off') every step: the same track to the
//      bit (the step at OFF touches nothing); and the same flight at LIGHT must NOT be the same track (the row measures)
//   2  THE TAKE-OFF RUN, NO FEET, per aeroplane (the Cub and the Jodel: taildraggers, their tails coming up; the C172: a
//      tricycle) in calm air and with 3 m/s across: OFF is printed (today's swing, the baseline); LIGHT keeps the wheels
//      within LIGHT_M of the centreline to lift-off and FULL within FULL_M, the heading within HDG_DEG; every run lifts
//      off and none ground-loops (|yaw rate| under LOOP_DPS); the assisted run's worst offset under the OFF run's when
//      that swung past FULL_M (the assist is what keeps it straight, not the airframe)
//   2b THE RUNWAY'S DIRECTION (the Cub and the C172, calm, LIGHT and FULL as row 2): HOME the other way (the line-up
//      mirrored about the strip's middle), HOME lined up SKEW_DEG off the strip (from SETTLE_S the heading within HDG_DEG,
//      at lift-off within LIFT_DEG: the crooked line-up straightened), and the generated strip w14 (Forest Air Club)
//   3  THE FEET WIN (the Cub, LIGHT): a pedal step to 0.3 on the roll - the assist's share under 0.02 within 0.35 s; a pedal
//      held at 0.6 (a turn asked) keeps it under 0.02 for as long as it is held; let go, the rudder moves no faster than a
//      foot (|d dr / dt| under KICK per s)
//   A0 THE ROWS GO RED: a run planted at twice FULL_M off the line, and a share that stays at 0.1 under a moving pedal,
//      must each fail their row
//   node tools/_rudderassist_check.js   -> "GATE RUDDERASSIST: PASS|FAIL (n)"
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname, FD = path.join(T, '..');
const C = require(path.join(T, 'flight_core.js')), IN = require(path.join(T, 'island_node.js')), LB = require(path.join(T, '_load_build.js'));
const LIGHT_M = 6, FULL_M = 3, HDG_DEG = 5, LOOP_DPS = 30, KICK = 3.0, DT = 1 / 60, CAP_S = 60;
const SKEW_DEG = 8, SETTLE_S = 6, LIFT_DEG = 2;   // row 2b's crooked line-up

const W = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
const CARDS = [['Cub', 'builds/cub_2026-09-20_corrected.json'], ['Jodel', 'builds/jodel_2026-09-20_corrected.json'],
               ['C172', 'builds/cessna172r_2026-11-08.json']];
const defs = {};
const defOf = f => defs[f] || (defs[f] = C.buildGen(C.genMigrateSpec(LB.loadBuild(path.join(FD, f)).spec)));
const HOME = W.aerodromes.find(a => a.id === 'HOME');
const aeroOf = id => W.aerodromes.find(a => a.id === id);
const fails = [];
const say = s => console.log(s);

// the line-up the departure plans, once per card (the pilot only plans it: the flight is the hand's)
const poses = {};
function poseOf(card, at) {
  const key = card + '|' + at;
  if (poses[key] !== undefined) return poses[key];
  const A = aeroOf(at), def = defOf(card), site = C.siteOf(A.id);
  const sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
  if (site && site.stand) C.placeAtStand(sim, A, site.stand); else C.placeAtAerodrome(sim, A);
  C.seatOnGround(sim, (x, z) => W.terrainH(x, z), def.refs);
  const ap = C.makePilot(sim, def, W, {}); ap.setRoute(A, A); ap.departFrom(A, A, site);
  return (poses[key] = (ap.lineupPose && ap.lineupPose()) || null);
}

// one take-off by hand. o: { level: null (no assist) | 'off' | 'light' | 'full', xw: m/s across, ped: t => pedal,
// at: the aerodrome ('HOME'), flip: the other direction (the pose mirrored about the strip's middle), skew: deg off it }
function takeoff(card, o) {
  const def = defOf(card), A = aeroOf(o.at || 'HOME'), p0 = poseOf(card, A.id);
  if (!p0) return { err: 'no line-up pose at ' + A.id };
  let pose = Object.assign({}, p0);
  if (o.flip) pose = Object.assign(pose, { x: 2 * A.x - p0.x, z: 2 * A.z - p0.z, hdg: p0.hdg + Math.PI });
  if (o.skew) pose.hdg += o.skew / 57.29577951308232;
  const sh = C.machineSheet(def), Vs = sh.Vs || 15;
  const trike = (def.params.ap && def.params.ap.rolloutMode === 'trike') || (def.params.twSteer || 0.5) < 0;
  const sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
  C.placeAtLineup(sim, A, pose, W, def.refs);
  // the line: THE RUNWAY under the aeroplane, its direction nearer the nose
  const xA0 = sim.axes()[0], cg0 = sim.cgPos();
  const WH = C.flightWhere(W, cg0[0], cg0[2]);
  if (!WH || WH.kind !== 'runway') return { err: 'the line-up is not on a strip (' + (WH ? WH.kind : '?') + ')' };
  const h0 = WH.aero.hdg || 0, nx0 = -xA0[0], nz0 = -xA0[2];
  const sgn = Math.cos(h0) * nx0 + Math.sin(h0) * nz0 >= 0 ? 1 : -1;
  const ux = sgn * Math.cos(h0), uz = sgn * Math.sin(h0), sx = WH.aero.x, sz = WH.aero.z;
  const latOf = q => -(q[0] - sx) * uz + (q[2] - sz) * ux, lat0 = latOf(cg0);
  const xw = o.xw || 0;   // across: + from the line's right (the air moving toward its left)
  W.setWeather({ wind: { base: [-xw * uz, 0, xw * ux], gust: 0, refH: 10 } });
  const RA = o.level ? C.makeRudderAssist(sim, def, W) : null;
  const c = sim.ctl;
  c.de = 0; c.da = 0; c.dr = 0; c.thr = 0; c.brake = 1; c.brakeD = 0;
  for (let i = 0; i < 120; i++) sim.step(DT);   // settled on the brakes
  c.brake = 0;
  const HB = new Float64Array(1), HU = new Uint32Array(HB.buffer); let hash = 2166136261 >>> 0;
  const mix = v => { HB[0] = v; hash = Math.imul(hash ^ HU[0], 16777619) >>> 0; hash = Math.imul(hash ^ HU[1], 16777619) >>> 0; };
  let worst = 0, worstC = 0, hdgW = 0, hdLift = null, loop = 0, lift = null, air = 0, t = 0, shares = [], shPrev = null, kick = 0, hdPrev = null;
  const settle = o.skew ? SETTLE_S : 0;
  for (let s = 0; s < CAP_S * 60; s++) {
    t = s * DT;
    const vcg = sim.cgVel(), V = Math.hypot(vcg[0], vcg[2]);
    // the hand: full power over 2 s; a taildragger's stick forward from 0.4 Vs (the tail up) to 1.1 Vs; back at 1.15 Vs
    c.thr = Math.min(1, t / 2);
    c.de = V > 1.15 * Vs ? 0.25 : (!trike && V > 0.4 * Vs ? -0.15 : 0);
    c.da = 0;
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
    const off = latOf(cg) - lat0, offC = latOf(cg);
    let nx = -xA[0], nz = -xA[2];
    const hd = Math.atan2(nz * ux - nx * uz, nx * ux + nz * uz) * 57.2958;
    const onG = sim.wheelsOnGround();
    if (lift === null) { worst = Math.max(worst, Math.abs(off)); worstC = Math.max(worstC, Math.abs(offC)); if (t >= settle) hdgW = Math.max(hdgW, Math.abs(hd)); }
    const r = hdPrev === null ? 0 : Math.abs(((hd - hdPrev + 540) % 360) - 180) / DT;   // the heading's rate, deg/s
    hdPrev = hd;
    if (onG > 0 && r > loop) loop = r;
    if (onG === 0) { if (air === 0) hdLift = Math.abs(hd); air += DT; if (air > 1 && lift === null) lift = t - 1; } else air = 0;
    if (lift !== null && t > lift + 2) break;
    if (!Number.isFinite(cg[1])) return { err: 'diverged at t ' + t.toFixed(1) };
  }
  return { worst, worstC, lat0, hdgW, hdLift, loop, lift, hash: hash.toString(16), shares, kick, Vs, skew: o.skew || 0 };
}
const f1 = v => (v == null ? '-' : v.toFixed(1));
const runLine = (n, r) => r.err ? n + ': ' + r.err : n + ': worst ' + f1(r.worst) + ' m off the start\'s line, ' + f1(r.worstC) + ' m off the middle (start ' + f1(r.lat0) +
  '), heading ' + f1(r.hdgW) + ' deg' + (r.skew ? ' from ' + SETTLE_S + ' s, ' + f1(r.hdLift) + ' at lift-off' : '') + ', ground yaw rate ' + f1(r.loop) + ' deg/s, lift-off ' + (r.lift == null ? 'NONE' : 't ' + f1(r.lift) + ' s');
// row 2's verdict on one run (also judged on a planted run, A0)
function rowRun(r, level, off) {
  if (r.err || r.lift == null) return 'no lift-off';
  if (level === 'full' ? r.worstC > FULL_M + Math.abs(r.lat0 || 0) : r.worst > LIGHT_M)
    return level === 'full' ? 'off the middle ' + f1(r.worstC) + ' m > ' + FULL_M + ' + the start\'s ' + f1(Math.abs(r.lat0 || 0)) : 'off the line ' + f1(r.worst) + ' m > ' + LIGHT_M;
  if (r.hdgW > HDG_DEG) return 'heading ' + f1(r.hdgW) + ' deg > ' + HDG_DEG;
  if (r.skew && !(r.hdLift <= LIFT_DEG)) return 'heading at lift-off ' + f1(r.hdLift) + ' deg > ' + LIFT_DEG + ' (the crooked line-up not straightened)';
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
// ROW 2b: the runway's direction - the other way, a crooked line-up, a generated strip
for (const [nm, card] of [CARDS[0], CARDS[2]]) for (const [tag, w] of [['HOME the other way', { flip: true }], ['HOME ' + SKEW_DEG + ' deg off', { skew: SKEW_DEG }],
                                                                          ['HOME -' + SKEW_DEG + ' deg off the other way', { flip: true, skew: -SKEW_DEG }], ['w14 (generated)', { at: 'w14' }]]) {
  const off = takeoff(card, Object.assign({ level: null }, w)), li = takeoff(card, Object.assign({ level: 'light' }, w)), fu = takeoff(card, Object.assign({ level: 'full' }, w));
  say('  2b ' + nm + ' ' + tag);
  say('      ' + runLine('OFF  ', off));
  for (const [lv, r] of [['light', li], ['full', fu]]) {
    const v = rowRun(r, lv, w.skew ? null : off);
    say('      ' + runLine(lv.toUpperCase().padEnd(5), r) + ' - ' + (v ? 'FAIL: ' + v : 'ok'));
    if (v) fails.push('2b ' + nm + ' ' + tag + ' ' + lv);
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
  const planted = Object.assign({}, r, { worst: 2 * FULL_M, worstC: 2 * FULL_M, lat0: 0, lift: 10 });
  const pShares = r.shares.map(q => (q[0] >= 4 && q[0] < 9 ? [q[0], 0.1, q[2]] : q));
  const a0 = rowRun(planted, 'full', null) && rowFeet(pShares, 4, 7, 9);
  say('  A0 THE ROWS GO RED: a run ' + 2 * FULL_M + ' m off at FULL -> ' + (rowRun(planted, 'full', null) || 'PASSED') + '; a share of 0.1 under the pedal -> ' + (rowFeet(pShares, 4, 7, 9) || 'PASSED') + ' - ' + (a0 ? 'ok' : 'FAIL'));
  if (!a0) fails.push('A0');
}
console.log('GATE RUDDERASSIST: ' + (fails.length ? 'FAIL (' + fails.length + ') ' + fails.join(', ') : 'PASS'));
process.exit(fails.length ? 1 : 0);
