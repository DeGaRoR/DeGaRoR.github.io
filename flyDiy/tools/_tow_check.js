#!/usr/bin/env node
// GATE TOW (TOW-LAUNCH phase 3, 2026-11-12) - THE GLIDER AUTO-TOW behind the car down Jolene AFB's 13/31 (2325 m, paved).
// src/vehicle/tow.js's line (tension-only, through the solver's own sim.onSubstep + sim.impulse: no solver change) between
// the Conquer's hitch (vehicle.js, its pull back as car.extF) and the glider's nose hook; the car driven by its AI
// (vehicle_drive.js) down the runway's road (vehicle_island.js) at the tow speed; the glider the MOTORGLIDER archetype with
// its engine switched off (sim.setEngine(0, { key: 'off' }), GATE SOAR's way - the Archaeopteryx card, on its own branch,
// drops in when it lands: the hook is found off any build), flown by tow.js's hands (the page's player flies it himself).
//   LAUNCH  lined up at runway 13's end, 400 m of line, the car at 28 m/s: lift-off, the climb, the release at the top
//   GLIDE   after the release the glider flies on: 15 s, wings level, the speed held
//   RELEASE the pilot's key at 100 m: the line off at once, the car's pull gone
//   WEAK    a weak link of 1.2 kN: it breaks in the roll's snatch, said so - never a glider dragged past its link
//   AUTOPILOT the hands up the line, then the game's pilot re-engaged 2 s after the release glides on (the page's handover)
//   CIRCUIT the glider's circuit to a landing on the runway: the motorglider and the Archaeopteryx card, motors off
//   ALTIPORT a push start down Skyline Altiport's slope, the glide to Jolene (7.6 km), the circuit, the landing - the pilot
//            handed the glider ALT_DH m higher than the hand-over leaves it (map rev 39, below)
//   ALTDIVERT the same push start at the hand-over as it is: Jolene out of reach, the pilot's divert, the landing there
//   PERF    the line's cost a frame (the aeroplane's frame with it against without it)
// ~2 min. node tools/_tow_check.js
// THREE SHARDS (REDS 13 Dec, A0's ask: the whole gate was ~1790 s on the box and run_gates cut it at 1800 s - a timeout is
// not a verdict). Six heavy jobs dealt round-robin by _shard.js take(), in the file's order, so every row prints in exactly
// one shard: (1) LAUNCH GLIDE RELEASE WEAK AUTOPILOT TAKEUP PERF (PERF reads LAUNCH's hook) -> shard 0, (2) CIRCUIT
// motorglider -> 1, (3) CIRCUIT archaeopteryx -> 2, (4) ALTIPORT -> 0, (5) PAGE -> 1, (6) ALTDIVERT -> 2 (* Planes, 13 Dec: a
// new row takes its own take() after the last, never inside a branch). Box walls (12 Dec): 0 ~ 340 s, 1 ~ 460 s, 2 ~ 1020 s
// (+ ALTDIVERT's flight, ~5 min). No --shard = every row in one process, as before.
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
// the archetypes' panel (tools/arch_fly.js's loader: the gates and the probes build an archetype card this way)
{ const T = __dirname, src = fs.readFileSync(path.join(__dirname, 'arch_fly.js'), 'utf8');
  eval(src.slice(src.indexOf('function loadPanel()'), src.indexOf('loadPanel();')).replace(/__dirname/g, JSON.stringify(__dirname)).replace('function loadPanel()', 'global.loadPanel = function ()')); global.loadPanel(); }
const DS = require('./_cage_design.js'), C = require('./flight_core.js'), IN = require('./island_node.js');
const V = require(path.join(ROOT, 'src/vehicle/vehicle.js')), Dr = require(path.join(ROOT, 'src/vehicle/vehicle_drive.js'));
const VI = require(path.join(ROOT, 'src/vehicle/vehicle_island.js')), TW = require(path.join(ROOT, 'src/vehicle/tow.js'));
const SHEET = require(path.join(ROOT, 'src/cars/car_conquer.json'));
let fails = 0;
const SH = require('./_shard.js');
const row = (id, ok, msg) => { console.log((ok ? 'ok   ' : 'FAIL ') + id.padEnd(8) + ' ' + msg); if (!ok) fails++; };
const f = (x, n = 1) => (+x).toFixed(n);

const W = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(__dirname, 'fixtures', 'island_jolene.json'), 'utf8') });
const st = C.siteOf('HOME').stand;
const I = VI.vehIslandFromWorld(W, { siteOf: C.siteOf, fieldName: C.fieldName, town: null, from: [st.x, st.z] });
const G = Dr.vehRoadGraph(I.spec);
const A = DS.ARCHETYPES.find(x => x.key === 'motorglider');
// THE GAME'S BUILD (A0 for the Archaeopteryx's owner, 15 Nov): every glider through the game's load door - the card's bake,
// the join measured (_load_build.js gameSpecFull), the spec migrated - as the game flies it. The raw bake had no mast: the
// Archaeopteryx's wing sat on the soft pod's poles, and released with the controls frozen it pitched 85 deg up and banked
// 116 deg in a second (the joined card holds within ~1 deg for 5 s) - GATE GLIDE's root too
const LB = require('./_load_build.js'), JOINED = {};
const joinedDef = key => JOINED[key] || (JOINED[key] = (() => { const a = DS.ARCHETYPES.find(x => x.key === key), s0 = DS.designBake(a.sel, a.over);
  return C.buildGen(C.genMigrateSpec(LB.gameSpecFull({ v: s0.v, birth: 1, spec: s0 }).spec)); })());
const DEF0 = joinedDef('motorglider');
const aH = W.aerodromes.find(a => a.id === 'HOME');
const P0 = G.places['rwy:HOME:0'], P1 = G.places['rwy:HOME:1'];
const dl = Math.hypot(P1.x - P0.x, P1.z - P0.z), dx = (P1.x - P0.x) / dl, dz = (P1.z - P0.z) / dl;

// one launch: the glider lined up on runway 13's end, the car L0 ahead; opts: { L0, Vtow (default the glider's own: tow.js towPlan), weak, releaseAt (m), T (s), noLine }
const TAKEUP_V = 10;   // (m/s: the take-up and the run TAKEUP judges - the line taut, the wing runner's sprint, the roll on the wheel)
function launch(o) {
  o = Object.assign({ L0: 400, T: 150 }, o || {});
  const def = o.key ? joinedDef(o.key) : DEF0;
  const plan = TW.towPlan(def, C.machineSheet(def).Vs); if (o.Vtow) plan.v = o.Vtow; else o.Vtow = plan.v;   // (the page's: drive_mode.js towStart)
  const sim = C.makeSim(def, W); sim.reset(0);
  let hdg = Math.atan2(dz, dx);
  C.placeAtLineup(sim, aH, { x: P0.x, z: P0.z, hdg }, W, def.refs); for (let i = 0; i < 120; i++) sim.step(1 / 60);
  let xA = sim.axes()[0];
  if (-xA[0] * dx - xA[2] * dz < 0) { sim.reset(0); hdg += Math.PI; C.placeAtLineup(sim, aH, { x: P0.x, z: P0.z, hdg }, W, def.refs); for (let i = 0; i < 120; i++) sim.step(1 / 60); xA = sim.axes()[0]; }
  sim.setEngine(0, { key: 'off' });
  const hook = o.nose ? TW.towNoseNodes(sim) : TW.towHookNodes(sim), hp = [0, 0];
  for (const i of hook) { hp[0] += sim.p[i * 3] / hook.length; hp[1] += sim.p[i * 3 + 2] / hook.length; }
  const car = V.makeVehicle(V.vehicleDef(SHEET), W), rear = car.def.foot.rear;
  car.place(hp[0] + dx * (o.L0 - 2 + rear), hp[1] + dz * (o.L0 - 2 + rear), Math.atan2(dz, dx)); for (let i = 0; i < 30; i++) car.step(1 / 60);
  const D = Dr.makeDriver(car, G, { vCruise: o.Vtow }); const a0 = D.setDest('rwy:HOME:1');
  const tow = o.noLine ? null : TW.makeTowLine(sim, car, { L0: o.L0, weak: o.weak, hook, groundAt: (x, z) => W.terrainH(x, z) });
  const drv = tow ? TW.makeTowDriver(D, tow, plan, sim) : null;
  const hands = TW.makeTowHands(sim, { ground: W.terrainH(hp[0], hp[1]), maxPitch: plan.maxPitch, pull: plan.pull });
  const ap = o.pilot ? C.makePilot(sim, def, W) : null; if (ap) ap.setRoute(aH, aH);
  let handed = null;
  const R = { nose: -xA[0] * dx - xA[2] * dz, mass: sim.totalM, hook: hook.length, a0, lift: null, rel: null, relT: null, relH: null, relV: null, maxH: 0, bad: false, soft: 0,
              after: [], ms: 0, n: 0, car, tow, D, drv, Vtow: o.Vtow };
  const dt = 1 / 60;
  for (let fr = 0, t = 0; fr < o.T * 60; fr++, t = fr * dt) {
    if (tow) tow.before();
    // (o.pilot: the page's autopilot - the hands to 2 s after the release, then the game's pilot re-engaged)
    if (ap && !handed && tow && !tow.on && R.relT !== null && t - R.relT > 2) { handed = t; ap.reEngage({ phase: 'CLIMB' }); R.handed = { t, phase0: ap.phase }; }
    if (handed) ap.update(dt); else hands(tow, dt);
    const a = process.hrtime.bigint(); sim.step(dt); R.ms += Number(process.hrtime.bigint() - a) / 1e6; R.n++;
    if (tow) tow.after(dt);
    if (drv) drv.step(dt);
    D.step(dt); car.step(dt);
    if (sim.stats().bad) { R.bad = true; break; }
    const cg = sim.cgPos(), cv = sim.cgVel(), agl = cg[1] - W.terrainH(cg[0], cg[2]), Vg = Math.hypot(cv[0], cv[1], cv[2]);
    R.maxH = Math.max(R.maxH, agl);
    // (THE TAKE-UP, 15 Nov: from the start to the lift-off - the attitude's worst: the nose down from its rest, the bank)
    //  the take-up and the run to TAKEUP_V (the line taut, the runner's run, the roll on the wheel) and on to the lift-off:
    //  the lowest pitch (a nose-over is the nose below the horizon - a taildragger's tail lifting is not one) and the bank
    if (R.lift === null) { const xR = sim.axes()[0], zR = sim.axes()[2], pi = -Math.asin(Math.max(-1, Math.min(1, xR[1]))) * 57.3, bk = Math.abs(Math.asin(Math.max(-1, Math.min(1, zR[1]))) * 57.3);
      // (the nose DOWN below its base: the lower of its rest attitude and the horizon - a taildragger's tail coming up is
      //  not a nose-over, nor is a glider resting nose-down on its skid: the joined Archaeopteryx sits at -8.4 deg)
      if (R.pitch0 == null) R.pitch0 = pi; const base = Math.min(R.pitch0, 0);
      const U = R.up || (R.up = { pMin: Infinity, down: 0, bank: 0 }), Rn = R.run || (R.run = { pMin: Infinity, down: 0, bank: 0 });
      if (Vg < TAKEUP_V) { U.pMin = Math.min(U.pMin, pi); U.down = Math.max(U.down, base - pi); U.bank = Math.max(U.bank, bk); }
      Rn.pMin = Math.min(Rn.pMin, pi); Rn.down = Math.max(Rn.down, base - pi); Rn.bank = Math.max(Rn.bank, bk); }
    if (R.lift === null && !sim.wheelsOnGround()) R.lift = { t, V: Vg, x: Math.hypot(cg[0] - P0.x, cg[2] - P0.z) };
    if (tow && o.releaseAt && tow.on && agl >= o.releaseAt) tow.release();
    if (tow && !tow.on && R.rel === null) { R.rel = tow.released; R.relT = t; R.relH = agl; R.relV = Vg; R.carU = car.out.u; R.extAfter = car.extF; }
    if (R.rel !== null) { const zR = sim.axes()[2]; R.after.push([t - R.relT, Vg, Math.abs(Math.asin(Math.max(-1, Math.min(1, zR[1]))) * 57.3), agl]); if (t - R.relT >= (o.after || 15)) break; }
    if (fr % 15 === 0) for (const c of car.footprint()) { const sf = W.surface(c[0], c[1]); if (sf !== 5 && sf !== 6) R.soft++; }
  }
  if (ap) { R.ap = ap; R.phases = (ap.report.phases || []).map(q => q.phase); }
  return R;
}

// ---- LAUNCH + GLIDE ----
const TA = SH.take();   // heavy job 1: LAUNCH .. TAKEUP and PERF
const L = TA ? launch({}) : null;
if (TA) {
  const ok = L.nose > 0.95 && L.a0 === 'replan' && !L.bad && L.lift && L.lift.t < 25 && L.rel && /top of the launch/.test(L.rel) && L.relH > 150 && L.tow.Tmax < L.tow.weak && L.soft === 0;
  row('LAUNCH', ok, 'the motorglider (engine off, ' + f(L.mass, 0) + ' kg; the hook ' + L.hook + ' nodes) on 400 m of line behind the Conquer at 28 m/s, Jolene AFB 13/31 from runway 13\'s end: ' +
    'lift-off ' + (L.lift ? f(L.lift.t) + ' s, ' + f(L.lift.V) + ' m/s, ' + f(L.lift.x, 0) + ' m down the runway' : 'NONE') + '; released at ' + (L.relH != null ? f(L.relH, 0) + ' m, ' + f(L.relT, 0) + ' s (' + L.rel + ')' : 'NEVER') +
    '; ' + f(L.maxH, 0) + ' m at most; the line ' + f(L.tow.Tmax / 1000, 2) + ' kN at most (weak link ' + f(L.tow.weak / 1000, 1) + ' kN, k ' + f(L.tow.k, 0) + ' N/m, c ' + f(L.tow.c, 0) + ' N s/m); the car on the runway (' + L.soft + ' corner samples off it)');
}
if (TA) {
  const A2 = L.after, last = A2[A2.length - 1] || [0, 0, 0, 0], vMin = Math.min(...A2.map(a => a[1])), vMax = Math.max(...A2.map(a => a[1])), bMax = Math.max(...A2.map(a => a[2]));
  row('GLIDE', A2.length > 0 && last[0] >= 14.9 && vMin > 18 && vMax < 45 && bMax < 15 && last[3] > 100, 'released, 15 s gliding (tow.js\'s hands: wings level, the glide attitude): ' + f(vMin) + '-' + f(vMax) + ' m/s, bank ' + f(bMax) + ' deg at most, ' + f(last[3], 0) + ' m at the end');
}
// ---- RELEASE: the pilot's key at 100 m ----
if (TA) {
  const R = launch({ releaseAt: 100, T: 90 });
  row('RELEASE', R.rel === 'released by the pilot' && Math.abs(R.relH - 100) < 6 && R.extAfter === null && !R.bad, 'the key at 100 m: off at ' + (R.relH != null ? f(R.relH) : '-') + ' m (' + R.rel + '); the car\'s pull ' + (R.extAfter === null ? 'gone' : 'STILL ON') + ', the car at ' + f(R.carU) + ' m/s');
}
// ---- WEAK: a 1.2 kN link breaks in the roll ----
if (TA) {
  const R = launch({ weak: 1200, T: 60 });
  row('WEAK', /weak link/.test(R.rel || '') && R.relH < 20 && !R.bad, 'a 1.2 kN weak link: ' + (R.rel || 'NOT BROKEN') + ' at ' + (R.relT != null ? f(R.relT) + ' s, ' + f(R.relH) + ' m up' : '-') + ' - the glider let go, never dragged past its link');
}
// ---- AUTOPILOT: the page's way (app.js LAUNCH) - the hands up the line, then THE PILOT re-engaged 2 s after the release:
//      the motor off, its own energy watch takes it to GLIDE toward the nearest field it can reach ----
if (TA) {
  const R = launch({ pilot: true, after: 40, T: 200 }), last = R.after[R.after.length - 1] || [0, 0, 0, 0];
  const ok = !R.bad && R.handed && R.phases.includes('GLIDE') && last[3] > 50 && last[1] > 18 && last[0] >= 39;
  row('AUTOPILOT', ok, 'the glider launched by the autopilot: released at ' + (R.relH != null ? f(R.relH, 0) + ' m' : '-') + ', the pilot from ' + (R.handed ? f(R.handed.t, 0) + ' s' : 'NEVER') + ': ' + (R.phases || []).join(' -> ') +
    '; 40 s after the release ' + f(last[3], 0) + ' m up at ' + f(last[1]) + ' m/s' + (R.ap && R.ap.report.outcome ? ' (' + R.ap.report.outcome + ')' : ''));
}
// ---- TAKEUP: THE CG RELEASE (the user, 15 Nov: "you should have them towed from an anchor at their main wheel position,
//      just forward of it. That's more realistic and may avoid nose over"): the line on the belly release just ahead of
//      the main wheel (tow.js towHookNodes - the build's refs.towHook, or the same site) against the NOSE hook the car tow
//      pulled before (towNoseNodes) - each glider from the start to its lift-off (or 25 s): its lowest pitch, its worst bank. Judged: the take-up and the run to TAKEUP_V - the nose never 5 deg under its base (the lower of
//      its rest attitude and the horizon), never banked 5 deg; the run on to the lift-off reported beside it ----
if (TA) {
  const tab = [], bad = [];
  for (const key of ['motorglider', 'archaeopteryx']) {
    const A = launch({ key, T: 25, after: 1 }), B = launch({ key, nose: true, T: 25, after: 1 });
    const fmt = (R) => 'at rest ' + f(R.pitch0, 1) + ' deg; to ' + TAKEUP_V + ' m/s: pitch ' + f(R.up.pMin, 1) + ' at its lowest (' + f(Math.max(0, R.up.down), 1) + ' under its base), bank ' + f(R.up.bank, 1) + ' deg; to the lift-off: ' + f(R.run.pMin, 1) + ' (' + f(Math.max(0, R.run.down), 1) + '), ' + f(R.run.bank, 1) + ' deg' +
      (R.lift ? ' (' + f(R.lift.t, 1) + ' s at ' + f(R.lift.V, 1) + ' m/s)' : ' (no lift-off in 25 s)');
    tab.push(key + ' - CG release: ' + fmt(A) + ' | the nose hook (before): ' + fmt(B));
    if (A.up.down > 5 || A.up.bank > 5 || A.bad) bad.push(key);
  }
  row('TAKEUP', !bad.length, 'the take-up to the lift-off - ' + tab.join('; ') + (bad.length ? ' - FAILED: ' + bad.join(', ') : ''));
}
// ---- CIRCUIT: THE GLIDER'S CIRCUIT (43_pilot GLIDE, the user 12 Nov: "do the glider circuit") - released, the pilot
//      flies a glider's circuit at the field it reaches (the arrival's landing there: its way, its side, its aim) on
//      energy - the high key, height burnt in circles over it, the downwind, the base turned where the height left just
//      covers the way at the glide ratio flown, the final - and lands ON the runway. The motorglider (motor off) and the
//      user's e-glider, the ARCHAEOPTERYX card as it stands (its motor off) ----
for (const key of ['motorglider', 'archaeopteryx']) {
  if (!SH.take()) continue;   // heavy jobs 2 and 3
  const R = launch({ key, pilot: true, after: 420, T: 640 }), ap = R.ap, Gd = ap && ap.report.glider, Ld = ap && ap.report.landing;
  const st = Gd ? Gd.stages.map(q => q.stage) : [];
  const ok = !R.bad && st.includes('downwind') && st.includes('base') && st.includes('final') && R.phases.includes('STOPPED') && Ld && Ld.onStrip && Math.abs(Ld.offCentre) < 20 && Ld.stopLeft > 0 && Ld.sink < 1.5 && ap.report.outcome === 'completed';
  row('CIRCUIT', ok, key + ': released at ' + (R.relH != null ? f(R.relH, 0) + ' m' : '-') + '; ' + (Gd ? Gd.side + '-hand at ' + Gd.field + ', ' + Gd.way + ', downwind ' + Gd.W + ' m out, glide ratio flown ' + Gd.Em + ': ' + Gd.stages.map(q => q.stage + ' ' + q.h + ' m').join(', ') : 'NO CIRCUIT') +
    '; ' + (Ld ? 'landed ' + (Ld.onStrip ? 'on the runway' : 'OFF it') + ', ' + f(Ld.tdIn, 0) + ' m in (' + f(Ld.pastAim, 0) + ' past the aim), ' + f(Math.abs(Ld.offCentre), 1) + ' m off the centreline, sink ' + f(Ld.sink, 2) + ' m/s, ' + f(Ld.stopLeft, 0) + ' m left' : 'NO LANDING') + ' (' + (ap ? ap.report.outcome : '-') + ')');
}
// ---- ALTIPORT (heavy job 4): A PUSH START (the user, 12 Nov: "if you would just slightly push the glider, it should be able to take
//      off on its own ... from there it could probably try and land on Jolene"): the motorglider, motor off, at the
//      head of Skyline Altiport's slope (696 m, 380 m of grass, ~10 %), pushed 400 N for 4 s, rolls down (the solver's
//      own slope reaction, GATE SLOPE - tow.js slopePull, its stopgap, is gone), lifts off over the edge on the hands; the pilot from
//      30 m with the route's To Jolene AFB 13/31 - 7.6 km at 12:1 - glides there, flies the circuit, lands ----
// THE PUSH START'S FLIGHT, shared by ALTIPORT and ALTDIVERT: pushed off Skyline, the hands to 30 m over the ground, then the
// pilot from a hand-over raised dH m (the whole glider lifted, its velocity kept - the rows' setup, not the pilot's)
function altFly(dH) {
  const def = DEF0, alt = W.aerodromes.find(a => a.id === 'tw_ski');
  const ux = Math.cos(alt.hdg), uz = Math.sin(alt.hdg), fx = -ux, fz = -uz, x0 = alt.x + ux * (alt.len / 2 - 120), z0 = alt.z + uz * (alt.len / 2 - 120);
  const sim = C.makeSim(def, W); sim.reset(0); C.placeAtLineup(sim, alt, { x: x0, z: z0, hdg: alt.hdg + Math.PI }, W, def.refs);
  for (let i = 0; i < 60; i++) sim.step(1 / 60);
  for (let i = 0; i < sim.eng.length; i++) sim.setEngine(i, { key: 'off' });
  const ap = C.makePilot(sim, def, W); ap.setRoute(alt, aH);
  const hands = TW.makeTowHands(sim, { ground: alt.elev });
  let lift = null, handed = null, bad = false, still = 0, stuck = null;   // stuck: on its wheels, under 0.3 m/s for 5 s before the pilot has it - the row ends there with its verdict (12 Dec: a glider stopped by Skyline's bank ran out the 900 s and the gate's 30 minutes)
  for (let fr = 0; fr < 60 * 900; fr++) {
    const t = fr / 60, cg = sim.cgPos(), agl = cg[1] - W.terrainH(cg[0], cg[2]), V = Math.hypot(...sim.cgVel());
    if (t < 4) { const J = 400 / sim.totalM / 60; for (let i = 0; i < sim.n; i++) sim.impulse(i, fx * J * sim.m[i], 0, fz * J * sim.m[i]); }   // the push
    if (!lift && !sim.wheelsOnGround() && t > 1) lift = { t, V, x: Math.hypot(cg[0] - x0, cg[2] - z0) };
    if (!handed && lift && agl > 30) { handed = { t }; if (dH) for (let i = 0; i < sim.n; i++) sim.p[i * 3 + 1] += dH; ap.reEngage({ phase: 'CLIMB' }); }   // (dH: the hand-over raised, the speed as it was)
    if (handed) ap.update(1 / 60); else hands(null, 1 / 60);
    sim.step(1 / 60);
    if (sim.stats().bad) { bad = true; break; }
    if (handed && ap.phase === 'STOPPED') break;
    if (!handed && t > 8 && sim.wheelsOnGround() && V < 0.3) { if (++still >= 300) { stuck = { t, x: Math.hypot(cg[0] - x0, cg[2] - z0) }; break; } } else still = 0;
  }
  return { def, sim, ap, lift, handed, bad, stuck, x0, z0, Gd: ap.report.glider, Ld: ap.report.landing };
}
// MAP REV 39 (Pacific, hotfix 168, 13 Dec - * Planes for A0): Skyline's slope moved. The push start still lifts off (23.4 s,
// 16.2 m/s, 251 m down the slope) but its hand-over no longer reaches Jolene at the ratio flown: at the key check it is
// 598 m over Jolene's aim at E 12 (Em 13.3), and the pilot rightly diverts to Glider Field. ALTIPORT keeps its verdict
// (Jolene, the circuit, the landing) and its SETUP follows the terrain: the pilot is handed the glider ALT_DH m higher.
// Measured on reds-26-1: +25 / +50 still divert (623 / 648 m over the aim); +80 reaches Jolene but straight in, no circuit
// (1241 m past the aim); +110 the first full circuit (downwind 139 m, base 81, final 49; 1152 m left); 140 = that + 30 m
// (downwind 169 m, landed 814 m in, 1100 m left). The hand-over as it is flies on as ALTDIVERT.
const ALT_DH = 140;
if (SH.take()) {
  const { lift, handed, bad, stuck, ap, Gd, Ld } = altFly(ALT_DH);
  const ok = !bad && lift && handed && Gd && Gd.field === aH.name && Ld && Ld.onStrip && Math.abs(Ld.offCentre) < 20 && Ld.stopLeft > 0 && ap.report.outcome === 'completed';
  row('ALTIPORT', ok, 'pushed off Skyline Altiport (handed ' + ALT_DH + ' m up): ' + (stuck ? 'STOPPED on its wheels ' + f(stuck.x, 0) + ' m down the slope at ' + f(stuck.t) + ' s; ' : '') + 'lift-off ' + (lift ? f(lift.t) + ' s, ' + f(lift.V) + ' m/s, ' + f(lift.x, 0) + ' m down the slope' : 'NONE') + '; to ' + (Gd ? Gd.field + ' (' + Gd.stages.map(q => q.stage + ' ' + q.h + ' m').join(', ') + ')' : '-') +
    '; ' + (Ld ? 'landed ' + (Ld.onStrip ? 'on the runway' : 'OFF it') + ' ' + f(Ld.tdIn, 0) + ' m in, ' + f(Math.abs(Ld.offCentre), 1) + ' m off the centreline, ' + f(Ld.stopLeft, 0) + ' m left' : 'NO LANDING') + ' (' + ap.report.outcome + ')');
}
// ---- PERF: the aeroplane's frame with the line and without ----
if (TA) {
  const N = launch({ noLine: true, T: 20 }), Wl = launch({ T: 20 });
  const a = N.ms / N.n, b = Wl.ms / Wl.n;
  row('PERF', b < a * 1.5 + 0.3, 'the glider\'s frame ' + f(a, 3) + ' ms without the line, ' + f(b, 3) + ' ms with it (its per-substep pull: the solver\'s second loop and ' + L.hook + ' impulses a substep); the car 0.1 ms (GATE DRIVE-TRIP)');
}
// ---- PAGE: the tow's wiring by its source (the page rig: tools/drive_shot.js with ?tow=1) ----
if (SH.take()) {   // heavy job 5 (light: the sources read)
  const B = require('./build.js'), lazy = B.MANIFEST.lazy.map(([d, f2]) => d + '/' + f2);
  const APP = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'app.js'), 'utf8'), LINK = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'sim_link.js'), 'utf8'), DM = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'drive_mode.js'), 'utf8');
  const hooks = { wanted: /def\.params\.nEngines === 0/.test(APP) && /genSpec\.motorOff === true/.test(APP), lineup: /if \(skipAble\(\)\) skipToLineup\(\);/.test(APP),
    motorOff: /setEngine\(i, \{ key: 'off' \}\)/.test(APP), hands: /setManual\(true, 'tow'\)/.test(APP), step: /TWm\.towPre\(\)/.test(APP) && /TWm\.towPost\(1 \/ 60\)/.test(APP),
    inline: /FLYDIY_TOW_WANTED\(\)\) return 'the glider tow/.test(LINK), release: /e\.code === 'KeyR' && towOn\(\)/.test(APP), plate: /flNoticeK'\)\.textContent = tr \? 'trailer launch' : (wi \? 'winch launch' : )?'glider tow'/.test(APP),   // (MASTER-GREEN 24 Nov: L40K's winch names its own launch between them)
    restart: /T\.towStop\(\); TOWS\.busy = false/.test(APP), module: /DM\.towStart = async function/.test(DM) };
  const miss = Object.keys(hooks).filter(k => !hooks[k]);
  row('PAGE', lazy.includes('src/vehicle/tow.js') && !B.MANIFEST.core.some(n => /tow|vehicle/.test(n)) && !miss.length,
    'tow.js lazy (not in MANIFEST.core); app.js / sim_link.js / drive_mode.js: ' + (Object.keys(hooks).length - miss.length) + ' of ' + Object.keys(hooks).length + ' (an engineless build or a motor off -> lined up, motor off, by hand, the car and the line ahead; the flight inline; R or the plate; Restart lays it out again)' + (miss.length ? ' MISSING: ' + miss.join(', ') : ''));
}
// ---- ALTDIVERT (heavy job 6, A0 13 Dec): THE PUSH START AT THE HAND-OVER AS IT IS (map rev 39): Jolene out of reach at the
//      ratio flown, the pilot says so and diverts to the field it reaches, flies that circuit and lands ON its runway,
//      stopped before the end. RED until Pilot's landing fix: the motorglider (no airbrakes, no flaps) floats its final -
//      measured 13 Dec, touchdown 302 m past the aim at 22.2 m/s (1.39 Vs), 132 m past Glider Field's end ----
if (SH.take()) {
  const { lift, handed, bad, stuck, ap, Gd, Ld } = altFly(0);
  const dv = Gd && (Gd.stages || []).find(q => /^divert /.test(q.stage));
  const ok = !bad && lift && handed && dv && Gd.field !== aH.name && Ld && Ld.onStrip && Math.abs(Ld.offCentre) < 20 && Ld.stopLeft > 0 && ap.report.outcome === 'completed';
  row('ALTDIVERT', ok, 'pushed off Skyline Altiport (the hand-over as it is): ' + (stuck ? 'STOPPED on its wheels ' + f(stuck.x, 0) + ' m down the slope at ' + f(stuck.t) + ' s; ' : '') + 'lift-off ' + (lift ? f(lift.t) + ' s, ' + f(lift.V) + ' m/s' : 'NONE') +
    '; ' + (dv ? 'diverted at ' + dv.h + ' m over ' + aH.name + "'s aim to " + Gd.field : 'NO DIVERT' + (Gd ? ' (to ' + Gd.field + ')' : '')) + ' (' + (Gd ? Gd.stages.map(q => q.stage + ' ' + q.h + ' m').join(', ') : '-') + ')' +
    '; ' + (Ld ? 'landed ' + (Ld.onStrip ? 'on the runway' : 'OFF it') + ' ' + f(Ld.tdIn, 0) + ' m in, ' + f(Ld.pastAim, 0) + ' m past the aim at ' + f(Ld.V) + ' m/s, ' + f(Math.abs(Ld.offCentre), 1) + ' m off the centreline, ' + f(Ld.stopLeft, 0) + ' m left' : 'NO LANDING') + ' (' + ap.report.outcome + ')');
}
console.log('GATE TOW: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);
