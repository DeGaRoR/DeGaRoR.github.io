#!/usr/bin/env node
// GATE PILOTSTEP (SMOOTH BRUTUS-5, A0 30 Dec, row 6b of flydiy-notes/plans/SMOOTH-BRUTUS-5.md) - NO PILOT STEP STALLS THE FLIGHT.
//
// World · airfields' finding on every home leg of the main journey: three pictures of 117-150 ms in a row while the Cub climbs at
// (-1834, -1940), the physics worker taking no step for them (then 26 at once); at Forest Air Club the same at the crosswind
// turn. A0's guess: at a change of phase the autopilot plans in one go (the legs' heights over the ground ahead, the profile).
//
// This flies the core's own pilot (the worker's code: makeSim + makePilot on Jolene's world with the cooked premises) through
// the flights that showed it - the Cub HOME > w7 with the destination changed to w6 en route (the main journey), the Cub's
// circuit at Forest Air Club (w14) and at HOME - and times EVERY ap.update (process.hrtime), with what each step asked the
// world: terrainH, waterH, canopyH, the island's canopyAt, the obstacles' near, and VPROFILE.plan (calls and ms inside).
//
//   node tools/_pilotstep_check.js            the rows (below)
//   node tools/_pilotstep_check.js --show     + the 15 slowest steps of each flight and every phase change's step
//
// ROWS (per flight): A. no single pilot step over STEP_MS (5 ms) - the time is the machine's, so B is the row that cannot
// flake: B. no single step asks the world more than PROBE_MAX (2000) ground / tree questions (the plan's 100 m corridor samples
// 5 across, each a terrainH, a waterH, a canopyH and 5 canopyAt: a 10 km leg is ~5000). Timing on a busy cloud worker is
// reported with the machine's own median step beside it.
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname, FD = path.join(T, '..');
const C = require(path.join(T, 'flight_core.js')), IN = require(path.join(T, 'island_node.js')), LB = require(path.join(T, '_load_build.js'));
const SHOW = process.argv.includes('--show');
const STEP_MS = 5, PROBE_MAX = 2000;
const t0 = Date.now();

const W = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
// THE COUNTERS: every world question the pilot's step asks (the instance's own methods, wrapped once)
const N = { terrainH: 0, waterH: 0, canopyH: 0, canopyAt: 0, near: 0, plan: 0, planMs: 0 };
const wrap = (obj, k, key) => { if (!obj || typeof obj[k] !== 'function') return; const f = obj[k].bind(obj); obj[k] = function () { N[key || k]++; return f.apply(null, arguments); }; };
wrap(W, 'terrainH'); wrap(W, 'waterH'); wrap(W, 'canopyH');
if (W.island) wrap(W.island, 'canopyAt');
if (W.obstacles) wrap(W.obstacles, 'near');
if (C.VPROFILE && typeof C.VPROFILE.plan === 'function') {
  const P0 = C.VPROFILE.plan;
  C.VPROFILE.plan = function () { const a = process.hrtime.bigint(); try { return P0.apply(this, arguments); } finally { N.plan++; N.planMs += Number(process.hrtime.bigint() - a) / 1e6; } };
}
const probes = () => N.terrainH + N.waterH + N.canopyH + N.canopyAt + N.near;

const CUB = 'builds/cub_2026-09-20_corrected.json';
const defs = {};
const defOf = f => defs[f] || (defs[f] = C.buildGen(C.genMigrateSpec(LB.loadBuild(path.join(FD, f)).spec)));
const aero = id => W.aerodromes.find(q => q.id === id);

// one flight: from the stand (departFrom as the game plans it), every ap.update timed; `events` [{ at: phase | t, do(ap) }]
function fly(name, card, fromId, toId, capS, events) {
  const a = aero(fromId), b = toId === 'CIRCUIT' ? a : aero(toId);
  if (!a || !b) return { name, err: 'no aerodrome ' + (a ? toId : fromId) };
  W.setWeather({ wind: { base: [0, 0, 0], gust: 0, refH: 10 } });
  const def = defOf(card), site = C.siteOf(a.id);
  const sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
  if (site && site.stand) C.placeAtStand(sim, a, site.stand); else C.placeAtAerodrome(sim, a);
  C.seatOnGround(sim, (x, z) => W.terrainH(x, z), def.refs);
  const ap = C.makePilot(sim, def, W, {}); ap.setRoute(a, b); ap.departFrom(a, b, site);
  const steps = [], ev = (events || []).map(e => Object.assign({ done: false }, e));
  let ph0 = ap.phase, firstAir = null;
  for (let s = 0; s < capS * 60; s++) {
    const t = s / 60;
    for (const e of ev) if (!e.done && (e.t != null ? t >= e.t : (e.phase === ap.phase && (e.after == null || (firstAir != null && t - firstAir >= e.after))))) { e.done = true; e.said = e.do(ap); }
    const p0 = probes(), pl0 = N.plan, pm0 = N.planMs, h0 = process.hrtime.bigint();
    ap.update(1 / 60);
    const ms = Number(process.hrtime.bigint() - h0) / 1e6;
    const c = sim.cgPos();
    steps.push({ t: +t.toFixed(2), ph: ph0, to: ap.phase, ms, q: probes() - p0, plan: N.plan - pl0, planMs: N.planMs - pm0, x: Math.round(c[0]), z: Math.round(c[2]), agl: Math.round(c[1] - W.terrainH(c[0], c[2])) });
    ph0 = ap.phase;
    sim.step(1 / 60);
    if (firstAir == null && sim.wheelsOnGround() === 0 && ap.phase === 'CLIMB') firstAir = t;
    if (ap.phase === 'STOPPED') break;
    const dm = sim.damage ? sim.damage() : null; if (dm && dm.crashed) break;
  }
  const ms = steps.map(q => q.ms).sort((x, y) => x - y), med = ms[ms.length >> 1] || 0;
  return { name, steps, med, end: ap.phase, outcome: ap.report.outcome, events: ev.map(e => (e.label || '') + ': ' + (e.done ? (e.said || 'done') : 'not reached')) };
}

const FLIGHTS = [
  // the main journey (tools/flight_scripts/perf/main_journey.json): the Cub HOME > w7, the destination changed to w6 en route
  () => fly('Cub HOME > w7, then w6', CUB, 'HOME', 'w7', 900, [{ label: 'setDest w6 60 s into the climb', phase: 'ENROUTE', after: 60, do: ap => ap.setDest(aero('w6')) }]),
  // the airstrip test's circuit at Forest Air Club (the crosswind turn at 66 m), and HOME's
  () => fly('Cub w14 circuit', CUB, 'w14', 'CIRCUIT', 600),
  () => fly('Cub HOME circuit', CUB, 'HOME', 'CIRCUIT', 600),
];

const fails = [];
for (const F of FLIGHTS) {
  const r = F();
  if (r.err) { fails.push(r.name + ': ' + r.err); console.log('  FAIL ' + r.name + ': ' + r.err); continue; }
  const worst = r.steps.reduce((m, q) => q.ms > m.ms ? q : m, { ms: -1 }), most = r.steps.reduce((m, q) => q.q > m.q ? q : m, { q: -1 });
  const line = q => 't ' + q.t + ' ' + q.ph + (q.to !== q.ph ? '>' + q.to : '') + ' ' + q.ms.toFixed(2) + ' ms, ' + q.q + ' world questions' + (q.plan ? ', VPROFILE.plan x' + q.plan + ' ' + q.planMs.toFixed(1) + ' ms' : '') + ' at (' + q.x + ', ' + q.z + ') ' + q.agl + ' m up';
  console.log('  ' + r.name + ': ' + r.steps.length + ' steps, median ' + r.med.toFixed(3) + ' ms, end ' + r.end + (r.outcome ? ' (' + r.outcome + ')' : '') + (r.events.length ? ' | ' + r.events.join(' / ') : ''));
  console.log('    slowest: ' + line(worst));
  console.log('    most questions: ' + line(most));
  if (SHOW) {
    for (const q of r.steps.slice().sort((x, y) => y.ms - x.ms).slice(0, 15)) console.log('      slow ' + line(q));
    for (const q of r.steps) if (q.to !== q.ph) console.log('      phase ' + line(q));
  }
  const okA = worst.ms <= STEP_MS, okB = most.q <= PROBE_MAX;
  console.log('  ' + (okA ? 'ok  ' : 'FAIL') + ' ' + r.name + ': A. no pilot step over ' + STEP_MS + ' ms (' + worst.ms.toFixed(1) + ' ms, machine median ' + r.med.toFixed(3) + ' ms)');
  console.log('  ' + (okB ? 'ok  ' : 'FAIL') + ' ' + r.name + ': B. no pilot step asks the world over ' + PROBE_MAX + ' questions (' + most.q + ')');
  if (!okA) fails.push(r.name + ' A'); if (!okB) fails.push(r.name + ' B');
}
console.log('(' + Math.round((Date.now() - t0) / 1000) + ' s)');
console.log('GATE PILOTSTEP: ' + (fails.length ? 'FAIL (' + fails.length + ')' : 'PASS'));
process.exit(fails.length ? 1 : 0);
