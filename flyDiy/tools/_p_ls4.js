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
//   ALTIPORT a push start down Skyline Altiport's slope, the glide to Jolene (7.6 km), the circuit, the landing
//   PERF    the line's cost a frame (the aeroplane's frame with it against without it)
// ~2 min. node tools/_tow_check.js
// THREE SHARDS (REDS 13 Dec, A0's ask: the whole gate was ~1790 s on the box and run_gates cut it at 1800 s - a timeout is
// not a verdict). Five heavy jobs dealt round-robin by _shard.js take(), in the file's order, so every row prints in exactly
// one shard: (1) LAUNCH GLIDE RELEASE WEAK AUTOPILOT TAKEUP PERF (PERF reads LAUNCH's hook) -> shard 0, (2) CIRCUIT
// motorglider -> 1, (3) CIRCUIT archaeopteryx -> 2, (4) ALTIPORT -> 0, (5) PAGE -> 1. Box walls (12 Dec): 0 ~ 340 s, 1 ~ 460 s,
// 2 ~ 1020 s. No --shard = every row in one process, as before.
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
// the archetypes' panel (tools/arch_fly.js's loader: the gates and the probes build an archetype card this way)
{ const T = __dirname, src = fs.readFileSync(path.join(__dirname, 'arch_fly.js'), 'utf8');
  eval(src.slice(src.indexOf('function loadPanel()'), src.indexOf('loadPanel();')).replace(/__dirname/g, JSON.stringify(__dirname)).replace('function loadPanel()', 'global.loadPanel = function ()')); global.loadPanel(); }
const DS = require('./_cage_design.js'), C = require('./flight_core.js'), IN = require('./island_node.js');
const V = require(path.join(ROOT, 'src/vehicle/vehicle.js')), Dr = require(path.join(ROOT, 'src/vehicle/vehicle_drive.js'));
const VI = require(path.join(ROOT, 'src/vehicle/vehicle_island.js')), TW = require((process.env.VDIR ? path.resolve(process.env.VDIR) : path.join(ROOT, 'src/vehicle')) + '/tow.js');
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
  const def0 = o.key ? joinedDef(o.key) : DEF0, def = Object.assign({}, def0, { params: Object.assign({}, def0.params, { damage: true, damageProbe: process.env.DMGPROBE === '1' }) });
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
  const hands = TW.makeTowHands(sim, { ground: W.terrainH(hp[0], hp[1]), maxPitch: plan.maxPitch, pull: plan.pull, def });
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
    if (fr % 30 === 0) { const c = sim.cgPos(), v = sim.cgVel(), xa = sim.axes()[0], za = sim.axes()[2], dm = sim.damage ? sim.damage() : {}; console.log('  t ' + t.toFixed(1) + ' agl ' + (c[1] - W.terrainH(c[0], c[2])).toFixed(1) + ' V ' + Math.hypot(...v).toFixed(1) + ' vs ' + v[1].toFixed(1) + ' pitch ' + (Math.asin(-xa[1]) * 57.3).toFixed(0) + ' bank ' + (Math.asin(za[1]) * 57.3).toFixed(0) + ' line ' + (tow && tow.on ? (tow.T / 1000).toFixed(2) : 'off') + ' de ' + sim.ctl.de.toFixed(2) + ' broken ' + ((dm.broken || []).length) + (dm.propStrike ? ' STRIKE' : '') + (dm.crashed ? ' CRASHED' : '') + (handed ? ' AP ' + ap.phase : '')); }
    if (ap && ap.phase === 'STOPPED') break;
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


for (const key of process.argv[2].split(',')) { console.log('== ' + key); const R = launch({ key, pilot: true, after: +(process.argv[3] || 420), T: 640 }), L = R.ap.report.landing; console.log('END ' + key + ' Vtow ' + R.Vtow.toFixed(1) + ' lift ' + (R.lift ? R.lift.t.toFixed(1) : '-') + ' Tmax ' + (R.tow.Tmax / 1000).toFixed(2) + ' rel "' + R.rel + '" at ' + (R.relH || 0).toFixed(0) + ' m ' + (R.relT || 0).toFixed(1) + ' s; ' + R.phases.join('>') + '; landing ' + JSON.stringify(L && { onStrip: L.onStrip, tdIn: L.tdIn, off: L.offCentre, sink: L.sink, left: L.stopLeft }) + ' ' + R.ap.report.outcome + ' bad ' + R.bad + ' stages ' + JSON.stringify(R.ap.report.glider && R.ap.report.glider.stages)); }
