#!/usr/bin/env node
// GATE DRIVETRAFFIC (WS-533, 2026-12-22) - THE VAN SEES THE OTHER TRAFFIC. The user (22 Dec, the drive mode with the van):
// "there is no awareness of other AI traffic". The van's driver (src/vehicle/vehicle_drive.js makeDriver, tune.traffic +
// vehTrafficCap) reads the vehicles round it; the AI traffic (src/viewer/render_premises.js, the guest) reads the van.
// Scripted vehicles on test roads, the van in its lane (WS-531, the premises' lane rule):
//   ABSENT    no traffic read (tune.traffic absent) and an empty road drive the same, to the bit
//   FOLLOW    a slower car ahead in the van's lane: the van settles behind it at its speed, 2 s + 6 m back, never touching
//   STOP      a car standing in the lane: the van stops short of it (not STUCK while it waits), and drives on once it is gone
//   ONCOMING  a car in the other lane coming at it: the van does not slow
//   YIELD     a car on the crossing road reaching the junction as the van would: the van stops at its line, lets it pass,
//             goes on; never within 4 m of it
//   MEET      a single-track road, a car coming: the van slows to 4 m/s and squeezes right; they pass, no contact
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
  const tune = { vCruise: 25, aLatWide: 3, lane: LANE };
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
  const R = trip(G, oth, { T: 70 });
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
  let dMin = Infinity, waitedAt = null;
  for (const s of R.S) { const cz = -v * tJ + v * s.t; dMin = Math.min(dMin, Math.hypot(s.x - C.x, s.z - cz)); if (s.why === 'yield' && s.u < 0.3 && waitedAt == null) waitedAt = s.x; }
  row('YIELD', waitedAt != null && waitedAt + def.foot.front < 400 - W2 / 2 && dMin > 4 && R.D.phase === 'ARRIVED',
    'a car on the crossing road reaching the junction at ' + f(tJ, 1) + ' s, as the van would: the van ' + (waitedAt != null ? 'waited with its nose ' + f(400 - waitedAt - def.foot.front, 1) + ' m short of the junction\'s centre' : 'did NOT wait') +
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
console.log('GATE DRIVETRAFFIC: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);
