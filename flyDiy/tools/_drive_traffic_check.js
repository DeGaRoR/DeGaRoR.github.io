#!/usr/bin/env node
// GATE DRIVETRAFFIC (WS-533, 2026-12-22) - THE VAN SEES THE OTHER TRAFFIC. The user (22 Dec, the drive mode with the van):
// "there is no awareness of other AI traffic". The van's driver (src/vehicle/vehicle_drive.js makeDriver, tune.traffic +
// vehTrafficCap) reads the vehicles round it; the AI traffic (src/viewer/render_premises.js, the guest) reads the van.
// Scripted vehicles on test roads, the van in its lane (WS-531, the premises' lane rule):
//   ABSENT    no traffic read (tune.traffic absent) and an empty road drive the same, to the bit
//   FOLLOW    a slower car ahead in the van's lane: the van settles behind it at its speed, 2 s + 6 m back, never touching
//   STOP      a car standing in the lane: the van stops short of it (not STUCK while it waits), and drives on once it is gone
//   ONCOMING  a car in the other lane coming at it: the van does not slow
//   YIELD     a car on the crossing road reaching the junction as the van would: the van slows or stops short, lets it pass,
//             goes on; never within 4 m of it
//   MEET      a single-track road, a car coming: the van slows to 4 m/s and squeezes right; they pass, no contact
//   OVERTAKE  (WS-533b, the user 23 Dec: "the car should attempt overtaking when blocked or slowed down too much by another
//             vehicle") a slow car ahead on a long straight two-way road, nothing coming: the van pulls out into the other
//             lane, passes it, pulls back into its own; never near it; there well before the follower would be
//   NOPASS    the same with cars coming the other way: the van is never in the other lane with one of them near, never near
//             any of them; it passes once the way is clear (FOLLOW runs with tune.overtake false: the follow law alone)
//   GUEST     the AI side: a car behind the van in the van's lane follows it, a car whose lane the van is in stops short
//             of it (render_premises.js guestOn + the law, run on stubs); the drive mode hands the van to the traffic and
//             takes it back (drive_mode.js)
// ~5 s. node tools/_drive_traffic_check.js
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
require('./_core_math_global.js');   // (T41b: CORE_MATH before a core file required alone - 27_premises' polyRoad)
const V = require(path.join(ROOT, 'src/vehicle/vehicle.js'));
const Dr = require(path.join(ROOT, 'src/vehicle/vehicle_drive.js'));
const LANE = require(path.join(ROOT, 'src/core/27_premises.js'));
const SHEET = require(path.join(ROOT, 'src/cars/car_conquer.json'));
const def = V.vehicleDef(SHEET);
let fails = 0;
const row = (id, ok, msg) => { console.log((ok ? 'ok   ' : 'FAIL ') + id.padEnd(9) + ' ' + msg); if (!ok) fails++; };
const f = (x, n = 2) => (+x).toFixed(n);
const DT = 1 / 60, flat = { terrainH: () => 0 };
const HALF = def.foot.half, LEN = def.foot.front + def.foot.rear;

// the test roads: A along +x (0 -> 800), B across it at x = 400 (z -300 -> 300); C a single-track lane (w 3.6)
const W2 = 7.4, OFF = LANE.laneOff(W2);
function graphAB() {
  const A = [], B = [];
  for (let x = 0; x <= 800; x += 10) A.push([x, 0]);
  for (let z = -300; z <= 300; z += 10) B.push([400, z]);
  return Dr.vehRoadGraph({ roads: [{ pts: A, w: W2 }, { pts: B, w: W2 }], places: [{ id: 'S', road: 0, s: 40, kind: 'stop' }, { id: 'E', road: 0, s: 760, kind: 'stop' }] });
}
function graphC() {
  const C = []; for (let x = 0; x <= 800; x += 10) C.push([x, 0]);
  return Dr.vehRoadGraph({ roads: [{ pts: C, w: 3.6 }], places: [{ id: 'S', road: 0, s: 40, kind: 'stop' }, { id: 'E', road: 0, s: 760, kind: 'stop' }] });
}
// a trip S -> E with scripted others: others(t) moves them; returns the van's samples and the driver
function trip(G, others, opts) {
  opts = opts || {};
  const car = V.makeVehicle(def, flat), P = G.places.S;
  car.place(P.x, P.z, 0); for (let i = 0; i < 30; i++) car.step(DT);
  const tune = Object.assign({ vCruise: 25, aLatWide: 3, lane: LANE }, opts.tune || {});
  if (others) tune.traffic = (x, z, r) => others.list.filter(o => Math.abs(o.x - x) < r && Math.abs(o.z - z) < r);
  const D = Dr.makeDriver(car, G, tune), a = D.setDest('E');
  const S = [];
  let t = 0;
  while (t < (opts.T || 240) && !['ARRIVED', 'STUCK', 'IDLE'].includes(D.phase)) {
    if (others) others.move(t, DT, car);
    D.step(DT); car.step(DT); t += DT;
    const q = car.refPoint();
    S.push({ t, x: q[0], z: q[2], u: car.out.u, why: D.traffic || null, phase: D.phase, hdg: car.heading() });
  }
  return { car, D, S, a, t };
}
// the van's body and a box, the nearest approach (centre to centre along x and across z, boxes: a gap < 0 is contact)
const boxGap = (s, o) => { const gx = Math.abs(s.x - o.x) - (LEN / 2 + o.L / 2), gz = Math.abs(s.z - o.z) - (HALF + o.W / 2); return Math.max(gx, gz); };

// ---- ABSENT ----
{
  const G = graphAB();
  const A = trip(G, null), B = trip(G, { list: [], move() {} });
  const same = A.S.length === B.S.length && A.S.every((s, i) => s.x === B.S[i].x && s.z === B.S[i].z && s.u === B.S[i].u);
  row('ABSENT', same && A.D.phase === 'ARRIVED', 'no traffic read vs an empty road: ' + (same ? 'the same drive to the bit' : 'DIFFERENT') + ' (' + A.S.length + ' steps, ' + A.D.phase + ')');
}
// ---- FOLLOW ----
{
  const G = graphAB(), L = { x: 120, z: OFF, hx: 1, hz: 0, v: 8, L: 4.5, W: 1.8 };
  const oth = { list: [L], move(t, dt) { L.x += L.v * dt; } };
  const R = trip(G, oth, { T: 70, tune: { overtake: false } });
  let gMin = Infinity; const late = [];
  oth.list = [L];
  // re-run the leader's track alongside the samples (the leader is kinematic: x = 120 + 8 t)
  for (const s of R.S) { const lx = 120 + 8 * s.t, g = boxGap(s, { x: lx, z: OFF, L: 4.5, W: 1.8 }); gMin = Math.min(gMin, g); if (s.t > 45 && s.t < 60) late.push({ u: s.u, gap: lx - s.x - LEN / 2 - 2.25 }); }
  const uM = late.reduce((a, b) => a + b.u, 0) / Math.max(1, late.length), gM = late.reduce((a, b) => a + b.gap, 0) / Math.max(1, late.length), want = 6 + 2 * 8;
  row('FOLLOW', late.length > 100 && Math.abs(uM - 8) < 1 && Math.abs(gM - want) < 6 && gMin > 1 && R.D.phase !== 'STUCK',
    'a car at 8 m/s 120 m ahead in the lane: the van behind it at ' + f(uM, 1) + ' m/s, ' + f(gM, 1) + ' m bumper to bumper (2 s + 6 m = ' + want + ' m) from 45 to 60 s; the nearest ' + f(gMin, 1) + ' m (> 1)');
}
// ---- STOP ----
{
  const G = graphAB(), C = { x: 300, z: OFF, hx: 1, hz: 0, v: 0, L: 4.5, W: 1.8 };
  let goneAt = null;
  const oth = { list: [C], move(t, dt, car) { if (goneAt == null && t > 60) { goneAt = t; oth.list = []; } } };
  const R = trip(G, oth, { T: 200 });
  const before = R.S.filter(s => s.t < 60), last = before[before.length - 1];
  const gapStop = 300 - last.x - LEN / 2 - 2.25, waited = before.filter(s => s.u < 0.05 && s.why === 'stop').length * DT;
  row('STOP', last.u < 0.05 && gapStop > 1.5 && gapStop < 9 && waited > 20 && !R.D.log.some(l => l.what === 'stuck') && R.D.phase === 'ARRIVED',
    'a car standing in the lane at x 300: the van stopped ' + f(gapStop, 1) + ' m short of it (1.5 - 9), waited ' + f(waited, 0) + ' s (not STUCK), the car gone at 60 s: ' + R.D.phase + ' at ' + f(R.t, 0) + ' s');
}
// ---- ONCOMING ----
{
  const G = graphAB(), C = { x: 700, z: -OFF, hx: -1, hz: 0, v: 15, L: 4.5, W: 1.8 };
  const base = trip(G, null), R = trip(G, { list: [C], move(t, dt) { C.x -= C.v * dt; } });
  const slowed = R.S.some(s => s.why === 'follow' || s.why === 'stop'), dT = R.t - base.t;
  row('ONCOMING', !slowed && Math.abs(dT) < 0.5 && R.D.phase === 'ARRIVED', 'a car at 15 m/s in the other lane coming at the van: ' + (slowed ? 'the van SLOWED for it' : 'no slowing') + ', the trip ' + f(dT, 2) + ' s longer than alone');
}
// ---- YIELD ----
{
  const G = graphAB(), base = trip(G, null);
  const tJ = (base.S.find(s => s.x > 400 - LEN) || {}).t;   // when the van alone reaches the junction
  // a car on B coming up +z, timed to be at the junction then (12 m/s), keeping to its right (x = 400 - OFF heading +z: right = -x)
  const v = 12, C = { x: 400 - OFF, z: -v * tJ, hx: 0, hz: 1, v, L: 4.5, W: 1.8 };
  const R = trip(G, { list: [C], move(t, dt) { C.z += C.v * dt; } });
  // (it yields: slows or stops for it - 'yield' - and reaches the crossing only once the car is through it)
  let dMin = Infinity, waitedAt = null, uY = Infinity, vanAt = null;
  for (const s of R.S) { const cz = -v * tJ + v * s.t; dMin = Math.min(dMin, Math.hypot(s.x - C.x, s.z - cz)); if (s.why === 'yield') { uY = Math.min(uY, s.u); if (waitedAt == null || s.u < uY + 1e-9) waitedAt = s.x; } if (vanAt == null && s.x + def.foot.front > 400 - W2 / 2) vanAt = cz; }
  const carThrough = vanAt != null && vanAt - 2.25 > W2 / 2;
  row('YIELD', waitedAt != null && uY < 0.6 * 25 && carThrough && dMin > 4 && R.D.phase === 'ARRIVED',
    'a car on the crossing road reaching the junction at ' + f(tJ, 1) + ' s, as the van would: the van ' + (waitedAt != null ? 'yielded: down to ' + f(uY, 1) + ' m/s (< 15) with its nose ' + f(400 - waitedAt - def.foot.front, 1) + ' m short of the junction\'s centre, at the crossing once the car was ' + (carThrough ? 'through it' : 'NOT through it') : 'did NOT yield') +
    ', the nearest the two came ' + f(dMin, 1) + ' m (> 4); ' + R.D.phase);
}
// ---- MEET ----
{
  const G = graphC(), c = LANE.laneOff(3.6), C = { x: 600, z: -c, hx: -1, hz: 0, v: 6, L: 4.5, W: 1.8 };
  const R = trip(G, { list: [C], move(t, dt) { C.x -= C.v * dt; } });
  let uPass = Infinity, zPass = null, gMin = Infinity;
  for (const s of R.S) {
    const cx = 600 - 6 * s.t;
    if (Math.abs(s.x - cx) < 6) { uPass = Math.min(uPass, s.u); zPass = zPass == null ? s.z : Math.max(zPass, s.z); }
    gMin = Math.min(gMin, boxGap(s, { x: cx, z: -c, L: 4.5, W: 1.8 }));
  }
  row('MEET', uPass < 4.3 && zPass != null && zPass > 0.5 && gMin > 0 && R.D.phase === 'ARRIVED',
    'a single-track road (3.6 m), a car coming at 6 m/s: the van passed it at ' + f(uPass, 1) + ' m/s (<= 4), ' + f(zPass, 2) + ' m right of the middle (> 0.5), the bodies ' + f(gMin, 2) + ' m apart at the nearest (> 0); ' + R.D.phase);
}
// ---- OVERTAKE / NOPASS (WS-533b) ----
function graphLong() {
  const A = []; for (let x = 0; x <= 2000; x += 10) A.push([x, 0]);
  return Dr.vehRoadGraph({ roads: [{ pts: A, w: W2 }], places: [{ id: 'S', road: 0, s: 40, kind: 'stop' }, { id: 'E', road: 0, s: 1960, kind: 'stop' }] });
}
{
  const G = graphLong(), mk = () => { const L = { x: 160, z: OFF, hx: 1, hz: 0, v: 8, L: 4.5, W: 1.8 }; return { L, oth: { list: [L], move(tt, dt) { L.x += L.v * dt; } } }; };
  const A = mk(), R = trip(G, A.oth, { T: 300 }), B = mk(), F = trip(G, B.oth, { T: 300, tune: { overtake: false } });
  let gMin = Infinity, zMin = Infinity, onRoad = true, ahead = false;
  for (const s of R.S) { const lx = 160 + 8 * s.t; gMin = Math.min(gMin, boxGap(s, { x: lx, z: OFF, L: 4.5, W: 1.8 })); zMin = Math.min(zMin, s.z); if (Math.abs(s.z) + HALF > W2 / 2 + 0.1) onRoad = false; if (s.x - LEN / 2 > lx + 2.25 + 5) ahead = true; }
  const tail = R.S.filter(s => s.x > R.S[R.S.length - 1].x - 400 && s.x < R.S[R.S.length - 1].x - 100), zBack = tail.length ? tail.reduce((a, s) => a + s.z, 0) / tail.length : NaN;
  const passes = R.D.stats.passes || 0;
  row('OVERTAKE', passes >= 1 && ahead && gMin > 0.5 && zMin < -OFF + 0.4 && onRoad && Math.abs(zBack - OFF) < 0.3 && R.D.phase === 'ARRIVED' && R.t < F.t - 20,
    'a car at 8 m/s on a straight two-way road, nothing coming: ' + passes + ' pass(es), the van out to ' + f(zMin, 2) + ' m (the other lane ' + f(-OFF, 2) + '), ' + (ahead ? 'past it' : 'NOT past it') + ', back at ' + f(zBack, 2) + ' m (its lane ' + f(OFF, 2) + '), the nearest ' + f(gMin, 2) + ' m (> 0.5), the body ' + (onRoad ? 'on the road' : 'OFF the road') + '; ' + R.D.phase + ' in ' + f(R.t, 0) + ' s vs ' + f(F.t, 0) + ' s behind it');
}
{
  const G = graphLong(), L = { x: 160, z: OFF, hx: 1, hz: 0, v: 8, L: 4.5, W: 1.8 };
  const O1 = { x: 450, z: -OFF, hx: -1, hz: 0, v: 15, L: 4.5, W: 1.8 }, O2 = { x: 1100, z: -OFF, hx: -1, hz: 0, v: 15, L: 4.5, W: 1.8 };
  const oth = { list: [L, O1, O2], move(tt, dt) { L.x += L.v * dt; O1.x -= O1.v * dt; O2.x -= O2.v * dt; } };
  const R = trip(G, oth, { T: 300 });
  let gL = Infinity, gO = Infinity, bad = 0, firstOut = null, o1By = null;
  for (const s of R.S) {
    const lx = 160 + 8 * s.t, o1 = 450 - 15 * s.t, o2 = 1100 - 15 * s.t;
    gL = Math.min(gL, boxGap(s, { x: lx, z: OFF, L: 4.5, W: 1.8 }));
    gO = Math.min(gO, boxGap(s, { x: o1, z: -OFF, L: 4.5, W: 1.8 }), boxGap(s, { x: o2, z: -OFF, L: 4.5, W: 1.8 }));
    // (in the other lane = more than 0.3 m left of the middle; near = closer than 2 s at the two speeds, or 50 m)
    const near = [o1, o2].some(ox => ox > s.x - 10 && ox - s.x < Math.max(50, 2 * (s.u + 15)));
    if (s.z < -0.3 && near) bad++;
    if (firstOut == null && s.z < -0.3) firstOut = s.t;
    if (o1By == null && o1 < s.x) o1By = s.t;
  }
  row('NOPASS', bad === 0 && gL > 0.5 && R.D.phase === 'ARRIVED' && gO > 1 && (R.D.stats.passes || 0) >= 1 && firstOut != null && o1By != null && firstOut > o1By,
    'a car at 8 m/s ahead, two coming the other way at 15 m/s: ' + bad + ' samples in the other lane with one of them within 2 s (0), the nearest to them ' + f(gO, 1) + ' m (> 1: two lanes side by side), to the car ahead ' + f(gL, 2) + ' m (> 0.5); ' + (R.D.stats.passes || 0) + ' pass(es), first out at ' + (firstOut == null ? '-' : f(firstOut, 0) + ' s') + ' (the first one by at ' + (o1By == null ? '-' : f(o1By, 0) + ' s') + ': it waited for it), aborted ' + (R.D.stats.passAborts || 0) + '; ' + R.D.phase);
}
// ---- GUEST: the AI side, run on stubs ----
{
  const RP = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'render_premises.js'), 'utf8'), DM = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'drive_mode.js'), 'utf8');
  const i0 = RP.indexOf('  function guestOn('), i1 = RP.indexOf('\n  }\n', i0) + 4;
  const j0 = RP.indexOf('      if (gst && gst.inLane(c.dir)) {'), j1 = RP.indexOf('\n      }\n', RP.indexOf('c.v = Math.min(c.v, Math.sqrt(', j0)) + 8;
  let ok = false, msg = 'guestOn / the law not found in render_premises.js';
  if (i0 > 0 && i1 > i0 && j0 > 0 && j1 > j0) {
    const mk = new Function('van', 'PG', 'let GUEST = () => van();\n' + RP.slice(i0, i1) + '\nconst law = (c, gst) => {\n' + RP.slice(j0, j1) + '\n};\nreturn { guestOn, law };');
    let vanPose = null;
    const E = mk(() => vanPose, LANE), F = { toLocal: (x, z) => [x, z] }, pr = LANE.polyRoad([[0, 0], [400, 0]], W2);
    const t = { pr, w: W2, box: [0, -W2, 400, W2] }, off = LANE.laneOff(W2);
    // (1) the van stopped in the +x lane at x 200: a car behind it in that lane, at 14 m/s, stops short of it
    vanPose = { x: 200, z: off, hx: 1, hz: 0, v: 0, L: LEN, W: 2 * HALF };
    const g1 = E.guestOn(t, F, off), K = { L: 4.5, W: 1.8 };
    const run = (c, g) => { let gMin = Infinity; for (let k = 0; k < 60 * 30; k++) { c.v += (c.v0 - c.v) * Math.min(1, DT * 1.5); E.law(c, g); c.s += c.dir * c.v * DT; gMin = Math.min(gMin, (g.s - c.s) * c.dir - K.L / 2 - g.L / 2); } return gMin; };
    const behind = run({ s: 80, dir: 1, v: 14, v0: 14, K }, g1);
    // (2) the van in the -x lane's line (on the wrong side, or a single-track's middle) at x 200, a car of the -x lane coming at it from x 320
    vanPose = { x: 200, z: -off, hx: 1, hz: 0, v: 0, L: LEN, W: 2 * HALF };
    const g2 = E.guestOn(t, F, off), facing = g2 ? run({ s: 320, dir: -1, v: 14, v0: 14, K }, g2) : -1;
    // (3) the van in the +x lane: a -x car (the other lane) is not held
    vanPose = { x: 200, z: off, hx: 1, hz: 0, v: 0, L: LEN, W: 2 * HALF };
    const g3 = E.guestOn(t, F, off), free = g3 && !g3.inLane(-1);
    const hand = /R\.trafficGuest\(guest\)/.test(DM) && /R\.trafficGuest\(null\)/.test(DM) && /traffic: trafficNear/.test(DM) && /trafficNear: \(x, z, r\) =>/.test(RP);
    ok = !!g1 && g1.dir === 1 && g1.inLane(1) && behind > 0.5 && behind < 6 && facing > 0.5 && free && hand;
    msg = 'the van stopped in its lane: a car behind it at 14 m/s stops ' + f(behind, 1) + ' m short (0.5 - 6); the van in the other lane\'s line: its car coming at it stops ' + f(facing, 1) + ' m short; ' +
      'the van in its own lane holds no car of the other: ' + (free ? 'yes' : 'NO') + '; the drive mode hands the van to the traffic and takes it back, reads trafficNear: ' + (hand ? 'yes' : 'NO');
  }
  row('GUEST', ok, msg);
}
// HANDS (the user 23 Dec: "add mapping to user controls for the car, so it can be driven ... with the simple driving model"): the
// player's hands through vehHand drive the van on the flat - forward goes, steering right turns it right, the brake stops it and,
// held at the stop, backs it up; the throttle stops that and, held, goes forward again; nothing pressed holds it still. The drive
// mode steps vehHand while the player has the car, app.js hands it the flight controls, a hand on them takes over, the key gives back
{
  const car = V.makeVehicle(def, flat); car.place(0, 0, 0); for (let i = 0; i < 30; i++) car.step(DT);
  const h = { gear: 1, t: 0 };
  const run = (sec, acc, brk, steer) => { for (let i = 0; i < Math.round(sec / DT); i++) { Dr.vehHand(h, acc, brk, steer, car.out.u, DT, car.ctl); car.step(DT); } return car.out.u; };
  const stop = () => { let n = 0; while (Math.abs(car.out.u) >= 0.3 && n++ < 900) { Dr.vehHand(h, 0, 1, 0, car.out.u, DT, car.ctl); car.step(DT); } run(1, 0, 0, 0); return n * DT; };   // (brake to a stop, let go: the hold)
  const uGo = run(6, 1, 0, 0); stop(); const h0 = car.out.hdg; run(4, 0.5, 0, 0.6); let dh = car.out.hdg - h0;   // (the turn from a stop, a gentle throttle: no roll-over at full lock) while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI;
  run(4, 1, 0, 0); const tS = stop(), tStop = Math.abs(car.out.u) < 0.3 ? tS : null;
  const uRev = run(4, 0, 1, 0), gRev = h.gear;
  const uFwd = run(6, 1, 0, 0), gFwd = h.gear;
  stop(); const xs = car.refPoint(); run(3, 0, 0, 0); const xe = car.refPoint(), creep = Math.hypot(xe[0] - xs[0], xe[2] - xs[2]);
  const DMs = fs.readFileSync(path.join(ROOT, 'src/viewer/drive_mode.js'), 'utf8'), APPs = fs.readFileSync(path.join(ROOT, 'src/viewer/app.js'), 'utf8');
  const wired = /if \(DM\.manual\) vehHand\(hand, handIn\.acc, handIn\.brk, handIn\.steer, car\.out\.u, 1 \/ 60, car\.ctl\); else D\.step\(1 \/ 60\)/.test(DMs) &&
    /const H = INP\.car\(\);\s*DMh\.hands\(H\.acc, H\.brk, H\.steer\)/.test(APPs) && /DMh\.setManual\(true, 'takeover'\)/.test(APPs) && /fired\.indexOf\('carHand'\) >= 0\) \{ DMh\.setManual\(!DMh\.manual, 'key'\)/.test(APPs) &&
    /fired\.indexOf\(driveOn\(\) \? 'carView' : 'viewNext'\)/.test(APPs) && /CK\.dashAction && !driveOn\(\)/.test(APPs) &&
    /apToggle'\) >= 0 && !driveOn\(\)\) setManual/.test(APPs) && /if \(INP && INP\.flown && !DMh\)/.test(APPs);
  row('HANDS', uGo > 8 && dh > 0.05 && tStop != null && uRev < -1 && gRev === -1 && uFwd > 3 && gFwd === 1 && creep < 0.05 && wired,
    'the player drives the van: forward ' + f(uGo, 1) + ' m/s after 6 s (> 8), steering right turns it right ' + f(dh * 180 / Math.PI, 1) + ' deg, the brake stops it in ' + (tStop == null ? 'NEVER' : f(tStop, 1) + ' s') +
    ', held there it backs up ' + f(uRev, 1) + ' m/s (gear ' + gRev + '), the throttle then goes forward ' + f(uFwd, 1) + ' m/s (gear ' + gFwd + '), nothing pressed creeps ' + f(creep, 3) + ' m in 3 s; ' +
    'the drive mode steps the hands, app.js hands it the Cars tab\'s actions (INP.car: a remap drives, the plane\'s keys act not - GATE INPUT CARS), a hand takes the car, its key gives it back, its view key cycles, the plane\'s dash and autopilot keys stay out: ' + (wired ? 'yes' : 'NO'));
}
console.log('GATE DRIVETRAFFIC: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);
