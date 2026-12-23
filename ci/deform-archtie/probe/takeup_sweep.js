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
const TOOLS = process.env.TOW_TOOLS;
const fs = require('fs'), path = require('path');
const ROOT = path.join(TOOLS, '..');
// the archetypes' panel (tools/arch_fly.js's loader: the gates and the probes build an archetype card this way)
{ const T = TOOLS, src = fs.readFileSync(path.join(TOOLS, 'arch_fly.js'), 'utf8');
  eval(src.slice(src.indexOf('function loadPanel()'), src.indexOf('loadPanel();')).replace(/__dirname/g, JSON.stringify(TOOLS)).replace('function loadPanel()', 'global.loadPanel = function ()')); global.loadPanel(); }
const DS = require(TOOLS + '/_cage_design.js'), C = require(TOOLS + '/flight_core.js'), IN = require(TOOLS + '/island_node.js');
const V = require(path.join(ROOT, 'src/vehicle/vehicle.js')), Dr = require(path.join(ROOT, 'src/vehicle/vehicle_drive.js'));
const VI = require(path.join(ROOT, 'src/vehicle/vehicle_island.js')), TW = require(path.join(ROOT, 'src/vehicle/tow.js'));
const SHEET = require(path.join(ROOT, 'src/cars/car_conquer.json'));
let fails = 0;
const SH = require(TOOLS + '/_shard.js');
const row = (id, ok, msg) => { console.log((ok ? 'ok   ' : 'FAIL ') + id.padEnd(8) + ' ' + msg); if (!ok) fails++; };
const f = (x, n = 1) => (+x).toFixed(n);

const W = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(TOOLS, 'fixtures', 'island_jolene.json'), 'utf8') });
const st = C.siteOf('HOME').stand;
const I = VI.vehIslandFromWorld(W, { siteOf: C.siteOf, fieldName: C.fieldName, town: null, from: [st.x, st.z] });
const G = Dr.vehRoadGraph(I.spec);
const A = DS.ARCHETYPES.find(x => x.key === 'motorglider');
// THE GAME'S BUILD (A0 for the Archaeopteryx's owner, 15 Nov): every glider through the game's load door - the card's bake,
// the join measured (_load_build.js gameSpecFull), the spec migrated - as the game flies it. The raw bake had no mast: the
// Archaeopteryx's wing sat on the soft pod's poles, and released with the controls frozen it pitched 85 deg up and banked
// 116 deg in a second (the joined card holds within ~1 deg for 5 s) - GATE GLIDE's root too
const LB = require(TOOLS + '/_load_build.js'), JOINED = {};
const joinedDef = key => JOINED[key] || (JOINED[key] = (() => { const a = DS.ARCHETYPES.find(x => x.key === key), s0 = DS.designBake(a.sel, a.over);
  return C.buildGen(C.genMigrateSpec(LB.gameSpecFull({ v: s0.v, birth: 1, spec: s0 }).spec)); })());
const DEF0 = joinedDef('motorglider');
const aH = W.aerodromes.find(a => a.id === 'HOME');
const P0 = G.places['rwy:HOME:0'], P1 = G.places['rwy:HOME:1'];
const dl = Math.hypot(P1.x - P0.x, P1.z - P0.z), dx = (P1.x - P0.x) / dl, dz = (P1.z - P0.z) / dl;

const TAKEUP_V = 10;   // (m/s: the take-up and the run TAKEUP judges - the line taut, the wing runner's sprint, the roll on the wheel)
function launch(o) {
  o = Object.assign({ L0: 400, T: 150 }, o || {});
  const def = o.key ? joinedDef(o.key) : DEF0;
  const plan = TW.towPlan(def, C.machineSheet(def).Vs); if (o.Vtow) plan.v = o.Vtow; else o.Vtow = plan.v;   // (the page's: drive_mode.js towStart)
  const sim = C.makeSim(def, W); sim.reset(0); const addTail = () => { if (!o.tailKg) return; const c0 = sim.cgPos(), x0 = sim.axes()[0]; let best = -1e9, ti = -1; for (let i = 0; i < sim.n; i++) { const s = -((sim.p[i*3]-c0[0])*x0[0] + (sim.p[i*3+1]-c0[1])*x0[1] + (sim.p[i*3+2]-c0[2])*x0[2]); if (s > best) { best = s; ti = i; } } sim.m[ti] += o.tailKg; o.tailNode = ti; o.tailBack = best; o.tailM = sim.m[ti]; };
  let hdg = Math.atan2(dz, dx);
  C.placeAtLineup(sim, aH, { x: P0.x, z: P0.z, hdg }, W, def.refs); addTail(); for (let i = 0; i < 120; i++) sim.step(1 / 60);
  let xA = sim.axes()[0];
  if (-xA[0] * dx - xA[2] * dz < 0) { sim.reset(0); hdg += Math.PI; C.placeAtLineup(sim, aH, { x: P0.x, z: P0.z, hdg }, W, def.refs); if (o.tailKg) sim.m[o.tailNode] -= o.tailKg; addTail(); for (let i = 0; i < 120; i++) sim.step(1 / 60); xA = sim.axes()[0]; }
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
  if (o.delay) { for (let k = 0; k < o.delay; k++) { sim.step(dt); car.step(dt); } }
  { const A0 = sim.axes(), x0 = A0[0], z0 = A0[2], c0 = sim.cgPos(); R.bank0 = -Math.asin(Math.max(-1, Math.min(1, z0[1]))) * 57.3; R.pitch0pre = -Math.asin(Math.max(-1, Math.min(1, x0[1]))) * 57.3;
    let bR = -1e9, bL = 1e9, iR = -1, iL = -1; for (let i = 0; i < sim.n; i++) { const s = (sim.p[i*3]-c0[0])*z0[0] + (sim.p[i*3+1]-c0[1])*z0[1] + (sim.p[i*3+2]-c0[2])*z0[2]; if (s > bR) { bR = s; iR = i; } if (s < bL) { bL = s; iL = i; } }
    const ht = i => sim.p[i*3+1] - W.terrainH(sim.p[i*3], sim.p[i*3+2]);
    R.tipR = { i: iR, h: ht(iR), s: bR }; R.tipL = { i: iL, h: ht(iL), s: bL }; R.bmax = 0; R.bmin = 0;
    R.lowR = { h: 1e9 }; R.lowL = { h: 1e9 }; for (let i = 0; i < sim.n; i++) { const s = (sim.p[i*3]-c0[0])*z0[0] + (sim.p[i*3+1]-c0[1])*z0[1] + (sim.p[i*3+2]-c0[2])*z0[2], h = ht(i); if (s > 0.5 * bR && h < R.lowR.h) R.lowR = { i, h, s }; if (s < 0.5 * bL && h < R.lowL.h) R.lowL = { i, h, s }; } }
  for (let fr = 0, t = 0; fr < o.T * 60; fr++, t = fr * dt) {
    if (tow) tow.before();
    // (o.pilot: the page's autopilot - the hands to 2 s after the release, then the game's pilot re-engaged)
    if (ap && !handed && tow && !tow.on && R.relT !== null && t - R.relT > 2) { handed = t; ap.reEngage({ phase: 'CLIMB' }); R.handed = { t, phase0: ap.phase }; }
    if (handed) ap.update(dt); else if (!(o.skipHands && fr < o.skipHands)) hands(tow, dt);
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
      { const sb = -Math.asin(Math.max(-1, Math.min(1, zR[1]))) * 57.3; R.bmax = Math.max(R.bmax, sb); R.bmin = Math.min(R.bmin, sb); } Rn.pMin = Math.min(Rn.pMin, pi); Rn.down = Math.max(Rn.down, base - pi); Rn.bank = Math.max(Rn.bank, bk); }
    if (R.lift === null && !sim.wheelsOnGround()) R.lift = { t, V: Vg, x: Math.hypot(cg[0] - P0.x, cg[2] - P0.z) };
    if (tow && o.releaseAt && tow.on && agl >= o.releaseAt) tow.release();
    if (tow && !tow.on && R.rel === null) { R.rel = tow.released; R.relT = t; R.relH = agl; R.relV = Vg; R.carU = car.out.u; R.extAfter = car.extF; }
    if (R.rel !== null) { const zR = sim.axes()[2]; R.after.push([t - R.relT, Vg, Math.abs(Math.asin(Math.max(-1, Math.min(1, zR[1]))) * 57.3), agl]); if (t - R.relT >= (o.after || 15)) break; }
    if (fr % 15 === 0) for (const c of car.footprint()) { const sf = W.surface(c[0], c[1]); if (sf !== 5 && sf !== 6) R.soft++; }
  }
  if (ap) { R.ap = ap; R.phases = (ap.report.phases || []).map(q => q.phase); }
  return R;
}


const KEY = 'archaeopteryx', ARC = DS.ARCHETYPES.find(x => x.key === KEY), K0 = ARC.over.cage.stTieK;
const setK = k => { ARC.over.cage.stTieK = k; delete JOINED[KEY]; };
const g = (x, n = 2) => (x == null ? '-' : (+x).toFixed(n));
function line(label, k, o) {
  o = Object.assign({ key: KEY, T: 25, after: 1 }, o || {}); setK(k); const R = launch(o);
  const down = R.tipR.h < R.tipL.h ? 'right' : 'left';
  const runSide = Math.abs(R.bmax) >= Math.abs(R.bmin) ? 'right' : 'left';
  const s = [label.padEnd(30), 'stTieK ' + String(k).padEnd(4),
    'bank0 ' + g(R.bank0, 2), 'pitch0 ' + g(R.pitch0pre, 2) + ' (gate pitch0 ' + g(R.pitch0, 2) + ')',
    'tip down at rest: ' + down + ' (outermost nodes: R ' + g(R.tipR.h, 3) + ' m up at ' + g(R.tipR.s, 2) + ' m out, L ' + g(R.tipL.h, 3) + ' m up at ' + g(-R.tipL.s, 2) + ' m out; lowest node of each outer half-wing: R ' + g(R.lowR.h, 3) + ' m at ' + g(R.lowR.s, 2) + ' m out, L ' + g(R.lowL.h, 3) + ' m at ' + g(-R.lowL.s, 2) + ' m out; on the ground (node centre <= 1 cm): R ' + (R.lowR.h <= 0.01 ? 'yes' : 'no') + ', L ' + (R.lowL.h <= 0.01 ? 'yes' : 'no') + ')',
    'up.bank ' + g(R.up.bank, 2), 'up.down ' + g(Math.max(0, R.up.down), 2), 'run.bank ' + g(R.run.bank, 2),
    'run: ' + runSide + ' wing down (signed +' + g(R.bmax, 2) + ' / ' + g(R.bmin, 2) + ')',
    'lift ' + (R.lift ? g(R.lift.t, 2) + ' s / ' + g(R.lift.V, 2) + ' m/s' : 'none in 25 s'),
    'TAKEUP ' + ((R.up.down > 5 || R.up.bank > 5 || R.bad) ? 'FAILED' : 'ok') + (R.bad ? ' (sim bad)' : '')];
  if (o.tailKg) s.push('tail node ' + o.tailNode + ' (' + g(o.tailBack, 3) + ' m aft of the CG on the body x axis; its m now ' + g(o.tailM, 4) + ' kg)');
  console.log(s.join(' | '));
  return R;
}
console.log('# the card row stTieK as built at this SHA: ' + K0 + '; bank + = the right wing down (tow.js sign)');
const want = (process.argv[2] || 'a,b').split(',');
if (want.includes('a')) for (const k of [1, 1.5, 2, 3, 5, 10]) line('a) sweep', k);
if (want.includes('t')) for (const k of [1, 10]) line('b-iii) +0.05 kg tail tip', k, { tailKg: 0.05 });
if (want.includes('b')) for (const k of [1, 10]) {
  line('b) base', k);
  line('b-i) start delayed 1 frame', k, { delay: 1 });
  line('b-ii) hands/runner +1 frame', k, { skipHands: 1 });
  line('b-iii) +0.05 kg tail tip', k, { tailKg: 0.05 });
}
