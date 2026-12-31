#!/usr/bin/env node
// GATE RUDDERASSIST (WS-291, piece 1: the ground) - the rudder assist (src/core/39d_rudder_assist.js) flown by a player
// with NO FEET: the stick and the throttle scripted, the pedal 0, the aeroplane placed on the line-up the game's own
// departure plans (placeAtLineup, the circuit rule: from the line-up) and flown by hand to lift-off. Every offset and
// heading is against THE RUNWAY (the user, 30 Dec: "It should hold the direction of the runway"): the strip under the
// aeroplane (38b flightWhere) and its direction nearer the nose; the offset from the line through the start along it
// (Direction) and from the strip's middle (Direction and position):
//   1  OFF IS TODAY: the same take-off flown with no assist and with step(..., 'off') every step: the same track to the
//      bit (the step at OFF touches nothing); and the same flight at Direction 50 % must NOT be the same track (the row measures)
//   2  THE TAKE-OFF RUN, NO FEET, per aeroplane (the Cub and the Jodel: taildraggers, their tails coming up; the C172: a
//      tricycle) at HOME in calm air and with 3 m/s across: OFF printed (today's swing, the baseline); Direction 50 % keeps
//      the wheels in the middle half of the strip to lift-off (Direction 50 / 100 %: off the start's line; Direction and
//      position 100 %: off the middle, + where it started, and no further than Direction alone + POS_SLACK); ON THE WHEELS
//      the heading within HDG_DEG of the runway's; IN THE AIR to the lift the heading within HDG_DEG OUTSIDE THE CRAB BAND
//      (between 0 and the crab the wind asks) and the track within TRACK_DEG (the RESTATEMENT below); every run lifts off, none ground-loops (|yaw rate| under LOOP_DPS); an assisted run
//      no worse than OFF when OFF did not loop. An OFF run stops once it loops past LOOP_DEG (the cloud wall)
//   2b THE RUNWAY'S DIRECTION (the Cub and the C172, calm, Direction 50 % and Direction and position 100 %): HOME the other
//      way (the line-up mirrored about the strip's middle), HOME lined up SKEW_DEG off the strip and -SKEW_DEG the other way
//      (from SETTLE_S the heading within HDG_DEG, at lift-off within LIFT_DEG: the crooked line-up straightened), and the
//      generated strip w14 (Forest Air Club)
//   2c THE STRENGTH IN BETWEEN LIES BETWEEN (the Cub, 3 m/s across, Direction): 75 % swings no more than 50 % and no less
//      than 100 % (within MONO_M)
//   3  THE FEET WIN (the Cub, Direction 50 %): a pedal step to 0.3 on the roll - the assist's share under 0.02 within 0.35 s;
//      a pedal held at 0.6 (a turn asked) keeps it under 0.02 for as long as it is held; let go, the assist's rudder moves
//      no faster than KICK per s
//   A0 THE ROWS GO RED: a run planted half the strip's width off the middle, and a share that stays at 0.1 under a moving pedal,
//      must each fail their row; and FOUR AIR-ONLY MUTANTS (a pedal of 0.4 from the lift-off frame to the lift, Direction 100 %:
//      the Cub and the C172 in calm air, and the same into a 3 m/s crosswind, the nose past the crab) must each fail IN THE AIR
//      with the wheels' own rows passing
// THE RESTATEMENT (REDS 31 Dec, aircheck-1..3): the heading row was one limit from the line-up to the lift, the first second
// in the air included - where a crab into the wind is right and the wing-low slip as well. Now the wheels keep exactly the
// limit they had (8 / sqrt(k), on the frames on the ground); in the air the measure is the heading's distance OUTSIDE THE
// BAND between 0 (wing low, slipping) and the crab the wind asks (asin(the crosswind / the airspeed), into the wind; no
// slip), against the same 8 / sqrt(k): in calm air the band is 0 and the row is the plain heading, as before. The bar from
// the rows (aircheck-3, 36 runs, LIVE and -3): LIVE's largest 9.4 deg outside the band (the Jodel calm, Direction 50 %,
// limit 11.3); the track within TRACK_DEG on every run (largest 4.9) as the backstop; the band's free side proven by the
// into-wind mutants (22.1 / 23.7 deg outside it)
//   node tools/_rudderassist_check.js   -> "GATE RUDDERASSIST: PASS|FAIL (n)"
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname, FD = path.join(T, '..');
const C = require(path.join(T, 'flight_core.js')), IN = require(path.join(T, 'island_node.js')), LB = require(path.join(T, '_load_build.js'));
// the limits (the first two cloud runs, 30 Dec: the autopilot's own ground law - Direction 100 % - flies 2.7-7.7 m and 3.6-6.6
// deg on these runs, so the gate asks of the assist what the autopilot itself does, by the RUNWAY: the wheels in the middle
// half of the strip (a quarter of its width each side of the line), the heading within HDG_DEG (8 / sqrt(k) below 100 %: a loop k times as firm; a swing a pilot sees, no loop);
// Direction and position no further from the middle than Direction alone, POS_SLACK more)
const QW = 0.25, POS_SLACK = 0.5, MONO_M = 0.3, HDG_DEG = 8, TRACK_DEG = 6, LOOP_DPS = 30, KICK = 3.0, DT = 1 / 60, CAP_S = 60, LOOP_DEG = 90;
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

// one take-off by hand. o: { mode: null (no assist) | 'off' | 'dir' | 'pos', s: the strength 0.1..1, xw: m/s across, ped: t => pedal,
// at: the aerodrome ('HOME'), flip: the other direction (the pose mirrored about the strip's middle), skew: deg off it,
// airKick: the air-only mutant's pedal, held from the lift-off frame (off the ground above 0.9 Vs) to the lift }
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
  const RA = o.mode ? C.makeRudderAssist(sim, def, W) : null;
  const c = sim.ctl;
  c.de = 0; c.da = 0; c.dr = 0; c.thr = 0; c.brake = 1; c.brakeD = 0;
  for (let i = 0; i < 120; i++) sim.step(DT);   // settled on the brakes
  c.brake = 0;
  const HB = new Float64Array(1), HU = new Uint32Array(HB.buffer); let hash = 2166136261 >>> 0;
  const mix = v => { HB[0] = v; hash = Math.imul(hash ^ HU[0], 16777619) >>> 0; hash = Math.imul(hash ^ HU[1], 16777619) >>> 0; };
  let kicking = false, band = 0, bandHd = 0, bandCr = 0, trA = 0, looped = false, worst = 0, worstC = 0, hdgW = 0, hdLift = null, loop = 0, lift = null, air = 0, t = 0, shares = [], shPrev = null, kick = 0, hdPrev = null;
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
    if (RA) RA.step(DT, c, ped, o.mode, o.s);
    if (o.airKick && lift === null && (kicking || (sim.wheelsOnGround() === 0 && V > 0.9 * Vs))) { kicking = true; c.dr = o.airKick; }   // the air-only mutant
    if (RA) {
      shares.push([t, RA.share, ped]);
      // the assist's own rudder after the foot lets go (the player's step is theirs): no faster than KICK
      if (shPrev !== null && o.kickFrom != null && t >= o.kickFrom) kick = Math.max(kick, Math.abs(RA.share - shPrev) / DT);
      if (process.env.RA_TRACE && o.kickFrom != null && t >= o.kickFrom - 2.5 && t < o.kickFrom + 3 && Math.round(t / DT) % 3 === 0)   // (a cloud job's look: the release, the law, the fade)
        say('      trace t ' + t.toFixed(2) + ' ped ' + ped.toFixed(2) + ' share ' + RA.share.toFixed(3) + ' law ' + RA.law.toFixed(3) + ' trim ' + RA.lawI.toFixed(3) + ' fade ' + RA.fade.toFixed(2) + ' mode ' + RA.mode + ' onG ' + sim.wheelsOnGround() + ' dr ' + (c.dr || 0).toFixed(3));
      shPrev = RA.share;
    }
    sim.step(DT);
    const cg = sim.cgPos(), xA = sim.axes()[0];
    mix(cg[0]); mix(cg[2]); mix(c.dr);
    const off = latOf(cg) - lat0, offC = latOf(cg);
    let nx = -xA[0], nz = -xA[2];
    const hd = Math.atan2(nz * ux - nx * uz, nx * ux + nz * uz) * 57.2958;
    const onG = sim.wheelsOnGround();
    if (lift === null) { worst = Math.max(worst, Math.abs(off)); worstC = Math.max(worstC, Math.abs(offC));
      if (onG > 0) { if (t >= settle) hdgW = Math.max(hdgW, Math.abs(hd)); }   // the wheels: the limit as it was
      else {   // the air to the lift: the crab band (the wind is xw along l = (-uz, ux), so the nose goes toward -l by asin(xw / Va))
        const v2 = sim.cgVel(), al = v2[0] * ux + v2[2] * uz, la = -v2[0] * uz + v2[2] * ux;
        if (Math.hypot(al, la) > 1) trA = Math.max(trA, Math.abs(Math.atan2(la, al) * 57.2958));
        const Va = Math.hypot(v2[0] + xw * uz, v2[1], v2[2] - xw * ux) || 1, cr = -Math.asin(Math.max(-1, Math.min(1, xw / Va))) * 57.2958;
        const bx = Math.max(0, hd - Math.max(0, cr), Math.min(0, cr) - hd);
        if (bx > band || (bx === band && band === 0)) { band = bx; bandHd = hd; bandCr = cr; } } }
    const r = hdPrev === null ? 0 : Math.abs(((hd - hdPrev + 540) % 360) - 180) / DT;   // the heading's rate, deg/s
    hdPrev = hd;
    if (onG > 0 && r > loop) loop = r;
    if (onG === 0) { if (air === 0) hdLift = Math.abs(hd); air += DT; if (air > 1 && lift === null) lift = t - 1; } else air = 0;
    if (lift !== null && t > lift + 2) break;
    if (lift === null && Math.abs(hd) > LOOP_DEG) { looped = true; break; }   // (a ground loop is decided: no 60 s of spinning)
    if (!Number.isFinite(cg[1])) return { err: 'diverged at t ' + t.toFixed(1) };
  }
  return { band, bandHd, bandCr, trA, wid: WH.aero.wid || 20, looped, worst, worstC, lat0, hdgW, hdLift, loop, lift, hash: hash.toString(16), shares, kick, Vs, skew: o.skew || 0 };
}
const f1 = v => (v == null ? '-' : v.toFixed(1));
const runLine = (n, r) => r.err ? n + ': ' + r.err : n + ': worst ' + f1(r.worst) + ' m off the start\'s line, ' + f1(r.worstC) + ' m off the middle (start ' + f1(r.lat0) +
  '), heading on the wheels ' + f1(r.hdgW) + ' deg, in the air ' + f1(r.band) + ' outside the crab band (heading ' + f1(r.bandHd) + ', crab ' + f1(r.bandCr) + '), track ' + f1(r.trA) + (r.skew ? ' from ' + SETTLE_S + ' s, ' + f1(r.hdLift) + ' at lift-off' : '') + ', ground yaw rate ' + f1(r.loop) + ' deg/s, lift-off ' + (r.lift == null ? 'NONE' : 't ' + f1(r.lift) + ' s');
// the runs a row flies: [label, options]
const LV = { off: { mode: null }, d50: { mode: 'dir', s: 0.5 }, d100: { mode: 'dir', s: 1 }, p100: { mode: 'pos', s: 1 } };
const LBL = { d50: 'DIR 50 ', d100: 'DIR 100', p100: 'POS 100' };
// row 2's verdict on one run (also judged on a planted run, A0)
function rowRun(r, lv, off, dir) {
  if (r.err || r.lift == null) return r.err || (r.looped ? 'a ground loop' : 'no lift-off');
  const pos = lv === 'p100', lim = QW * r.wid;
  if (pos ? r.worstC > lim + Math.abs(r.lat0 || 0) : r.worst > lim)
    return (pos ? 'off the middle ' + f1(r.worstC) : 'off the line ' + f1(r.worst)) + ' m > a quarter of the strip\'s ' + f1(r.wid) + ' m';
  if (pos && dir && !dir.err && r.worstC > dir.worstC + POS_SLACK) return 'off the middle ' + f1(r.worstC) + ' m, more than Direction alone (' + f1(dir.worstC) + ')';
  // THE HEADING'S LIMIT AT THE STRENGTH (A0 31 Dec, travelprobe-3: the Jodel calm at Direction 50 % swung 9.4 deg, 2.1 m off its
  // line, the best position of the three): 8 deg is the autopilot's own law at 100 % (3.6-6.6 deg); a strength k is by the
  // user's ruling a loop k times as firm, which lets a swing larger by about 1 / sqrt(k) before it is caught - 8 / sqrt(k),
  // 11.3 deg at 50 %. The position limits above stay whole: where the wheels are is what counts
  const hLim = HDG_DEG / Math.sqrt(Math.max(0.1, (LV[lv] && LV[lv].s) || 1));
  if (r.hdgW > hLim) return 'heading ' + f1(r.hdgW) + ' deg > ' + f1(hLim) + (hLim > HDG_DEG ? ' (8 / sqrt of the strength)' : '');
  if (r.band > hLim) return 'IN THE AIR the heading ' + f1(r.band) + ' deg outside the crab band (heading ' + f1(r.bandHd) + ', crab ' + f1(r.bandCr) + ') > ' + f1(hLim);
  if (r.trA > TRACK_DEG) return 'IN THE AIR the track ' + f1(r.trA) + ' deg > ' + TRACK_DEG;
  if (r.skew && !(r.hdLift <= LIFT_DEG)) return 'heading at lift-off ' + f1(r.hdLift) + ' deg > ' + LIFT_DEG + ' (the crooked line-up not straightened)';
  if (r.loop > LOOP_DPS) return 'ground loop ' + f1(r.loop) + ' deg/s';
  if (off && !off.err && !off.looped && r.worst > off.worst) return 'worse than OFF (' + f1(r.worst) + ' > ' + f1(off.worst) + ' m)';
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
const CUB = CARDS[0][1];
// ROW 1
{
  const a = takeoff(CUB, { mode: null }), b = takeoff(CUB, { mode: 'off' }), l = takeoff(CUB, LV.d50);
  const ok = !a.err && a.hash === b.hash && a.hash !== l.hash;
  say('  1 OFF IS TODAY: no assist ' + a.hash + ', step at OFF ' + b.hash + ', DIR 50 ' + l.hash + ' - ' + (ok ? 'ok' : 'FAIL'));
  if (!ok) fails.push('1');
}
// one case: OFF printed, then each assisted level judged
function rowCase(tag, card, w, lvs, judgeOff) {
  const off = judgeOff ? takeoff(card, Object.assign({}, LV.off, w)) : null;
  say('  ' + tag);
  if (off) say('      ' + runLine('OFF    ', off) + (off.looped ? ' (a ground loop)' : ''));
  const out = { off };
  for (const lv of lvs) {
    const r = out[lv] = takeoff(card, Object.assign({}, LV[lv], w)), v = rowRun(r, lv, off, out.d100 || out.d50);
    say('      ' + runLine(LBL[lv], r) + ' - ' + (v ? 'FAIL: ' + v : 'ok'));
    if (v) fails.push(tag + ' ' + LBL[lv].trim());
  }
  return out;
}
// ROW 2
let cubX = null;
for (const [nm, card] of CARDS) for (const xw of [0, 3]) {
  const o = rowCase('2 ' + nm + (xw ? ' 3 m/s across' : ' calm'), card, { xw }, ['d50', 'd100', 'p100'], true);
  if (nm === 'Cub' && xw) cubX = o;
}
// ROW 2b
for (const [nm, card] of [CARDS[0], CARDS[2]]) for (const [tag, w] of [['HOME the other way', { flip: true }], ['HOME ' + SKEW_DEG + ' deg off', { skew: SKEW_DEG }],
    ['HOME -' + SKEW_DEG + ' deg off the other way', { flip: true, skew: -SKEW_DEG }], ['w14 (generated)', { at: 'w14' }]])
  rowCase('2b ' + nm + ' ' + tag, card, w, ['d50', 'p100'], false);
// ROW 2c
{
  const r75 = takeoff(CUB, { mode: 'dir', s: 0.75, xw: 3 }), r50 = cubX && cubX.d50, r100 = cubX && cubX.d100;
  const ok = r50 && r100 && !r75.err && !r50.err && !r100.err && r75.worst <= r50.worst + MONO_M && r75.worst >= r100.worst - MONO_M;
  say('  2c THE STRENGTH IN BETWEEN (Cub, 3 m/s across, Direction): 50 % ' + f1(r50 && r50.worst) + ' m, 75 % ' + f1(r75.worst) + ' m, 100 % ' + f1(r100 && r100.worst) + ' m - ' + (ok ? 'ok' : 'FAIL'));
  if (!ok) fails.push('2c');
}
// ROW 3
{
  const ped = t => (t >= 4 && t < 6 ? 0.3 : t >= 7 && t < 9 ? 0.6 : 0);
  const r = takeoff(CUB, Object.assign({}, LV.d50, { ped, kickFrom: 9 }));
  const v = r.err ? r.err : rowFeet(r.shares, 4, 7, 9) || (r.kick > KICK ? 'the assist\'s rudder moved ' + r.kick.toFixed(2) + ' /s after the release' : null);
  say('  3 THE FEET WIN (Cub, DIR 50): ' + (v ? 'FAIL: ' + v : 'ok') + ' (after the release the assist\'s rudder at most ' + (r.kick || 0).toFixed(2) + ' /s)');
  if (v) fails.push('3');
  // A0: planted runs go red
  const planted = Object.assign({}, r, { worst: 0, worstC: 0, lat0: 0, lift: 10, looped: false });
  const pShares = r.shares.map(q => (q[0] >= 4 && q[0] < 9 ? [q[0], 0.1, q[2]] : q));
  const p1 = rowRun(Object.assign(planted, { worstC: 2 * QW * (planted.wid || 20) }), 'p100', null), p2 = rowFeet(pShares, 4, 7, 9);
  say('  A0 THE ROWS GO RED: a run half the strip\'s width off the middle -> ' + (p1 || 'PASSED') + '; a share of 0.1 under the pedal -> ' + (p2 || 'PASSED') + ' - ' + (p1 && p2 ? 'ok' : 'FAIL'));
  if (!(p1 && p2)) fails.push('A0');
  // the four air-only mutants (REDS 31 Dec): red IN THE AIR, the wheels' own rows passing
  for (const [nm, card] of [CARDS[0], CARDS[2]]) for (const xw of [0, 3]) {
    const m = takeoff(card, Object.assign({}, LV.d100, { xw, airKick: 0.4 })), v = rowRun(m, 'd100', null);
    const wheels = rowRun(Object.assign({}, m, { band: 0, trA: 0 }), 'd100', null), ok = !!v && /^IN THE AIR/.test(v) && !wheels;
    say('  A0 AIR MUTANT ' + nm + (xw ? ' 3 m/s across, into the wind' : ' calm') + ' (pedal 0.4 from the lift-off frame): ' + (v || 'PASSED') + (wheels ? ' | the WHEELS failed too: ' + wheels : '') + ' - ' + (ok ? 'ok' : 'FAIL'));
    if (!ok) fails.push('A0 air ' + nm + (xw ? ' across' : ' calm'));
  }
}
console.log('GATE RUDDERASSIST: ' + (fails.length ? 'FAIL (' + fails.length + ') ' + fails.join(', ') : 'PASS'));
process.exit(fails.length ? 1 : 0);
