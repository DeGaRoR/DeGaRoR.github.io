#!/usr/bin/env node
// ============================================================
// PILOT TRACE (P0.1 of PILOT-ROADMAP-2026-09-14.md) — ONE FLIGHT, MEASURED.
//
// The scratch runner that found every G381 defect (the cub joining every leg
// 13 s late, the level segment sagging 25 m, the flare rotating 2.7 deg in
// 3 s, the tail swinging 72 deg at 17 m/s, DECRAB's sign) made a tool: any
// archetype (or a saved spec file), any aerodrome pair, any day, any style,
// the drawn tail on request — flown by THE PILOT (43_pilot.js) to a stop, and
// judged by NUMBERS, not by "it landed":
//
//   node tools/pilot_trace.js cub                        the calm HOME circuit
//   node tools/pilot_trace.js c172 --wind 2,2 --style brisk
//   node tools/pilot_trace.js stearman --from HOME --to A3 --oat 30
//   node tools/pilot_trace.js caravan --drawn-tail --csv
//   node tools/pilot_trace.js my_build.json --to A5
//   node tools/pilot_trace.js cub --slope 0.04     HOME tilted 4 % (the landing runs downhill)
//
// Options: --from ID --to ID (aerodrome ids, HOME default; --to alone flies a
// cross-country from HOME) · --wind x,z (m/s, the air's velocity) · --gust g ·
// --day-wind kts,deg[,gust[,breeze]] (G700: a day's wind spec, as the page's weather card sets it) ·
// --oat C · --qnh Pa · --style cautious|normal|brisk · --drawn-tail (the
// headless tail build, as GATE ARCHETYPES flies it) · --max S (the clock) ·
// --stand (start on the site's stand and taxi out; WITHOUT it a field with a stand starts its ROLL from that stand) ·
// --taxi-in (after the landing, taxi back to the destination's stand as the game does at the aeroplane's own field) ·
// --csv [file] (the 0.1 s trace: t, phase, agl, aglT, V, vs, pitch, bank, e,
// xt, s, thr, de, dr, flap, offtrack, above, rem, onG, x, z) · --json file ·
// --quiet (the JSON line only).
//
// The LAST LINE of stdout is the JSON summary (`pilot_matrix.js` reads it):
//   { key, from, to, weather, style, tail, outcome, t, phases, goArounds,
//     verdicts, takeoff: { run, Vlo }, climb: { hTurn, vsMean },
//     legs: [{ name, overshoot, settleT, rollRev }], final: { aboveRms, vRms,
//     vErrMean, thrMin, thrMax, captureT }, flare: { entryAgl, entryVs, dur },
//     landing: { sink, V, VoverVs, pastAim, off, run, three, drift },
//     rollout: { maxE, zeroX, maxDr, xtEnd }, activity: { <group>: { s, da, dr, de } }, wall }
// (activity, G630: control-surface reversals per minute per phase group —
// taxi, takeoff, climb, legs, downwind, base, final, landing)
//
// PURE NODE, no THREE: the panel is loaded the way arch_fly.js loads it (the
// pre-join spec is designBake's, exactly what the birth overlay applies).
// `runTrace(opts)` is exported for the matrix.
// ============================================================
'use strict';
const path = require('path');
const TPL = require('./_test_planes.js');   // the test planes (archetypes retired, tools only)
const fs = require('fs');
const T = __dirname;

// THE CORE UNDER TEST: `--core <file>` (or PILOT_CORE) loads that flight_core
// instead of tools/flight_core.js — every session's build.js overwrites the
// shared one from ITS sources, and a matrix that takes an hour must not read
// a file that changed under it (pilot_matrix.js snapshots it per run)
let CORE_PATH = process.env.PILOT_CORE || path.join(T, 'flight_core.js');
function coreOf() { return require(CORE_PATH); }
function loadPanel() {
  if (global.__PILOT_TRACE_PANEL) return;
  const CORE = coreOf();
  for (const k of Object.keys(CORE)) global[k] = CORE[k];
  const noop = function () { return this; };
  class Obj { constructor() { this.children = []; this.position = { set: noop }; this.rotation = {}; this.scale = { set: noop, setScalar: noop }; } add() { return this; } remove() {} traverse() {} }
  global.THREE = new Proxy({}, { get: (t, k) => { if (k === 'Vector3') return function () { return { set: noop, x: 0, y: 0, z: 0 }; }; return class extends Obj {}; } });
  global.window = { THREE: global.THREE };
  for (const f of ['_cage_parts.js', '_cage_page5.js', '_cage_gen.js', '_cage_crew.js', '_gear_kit.js', '_gear_gen.js', '_gear_page.js', '_cage_gear.js', '_fit_site.js', '_fit_gen.js', '_eng_gen.js', '_eng_mesh.js', '_eng_page.js', '_cowl_gen.js', '_cowl_rows.js', '_cage_cowl.js', '_cage_eng.js', '_strut_gen.js', '_boom_gen.js', '_cage_wing.js', '_cage_brace.js', '_fin_gen.js', '_cage_fin.js', '_cage_stab.js', '_cage_access.js', '_cage_light.js'])
    require(path.join(T, f));
  global.window.CAGE_JOIN_ENGINES = require(path.join(T, '_cage_join.js')).CAGE_JOIN_ENGINES;
  global.__PILOT_TRACE_PANEL = true;
}

// the spec to fly: an archetype key, or a saved file ({ what: 'flydiy-build', spec } or a bare spec)
function specOf(key, drawnTail) {
  const D = require(path.join(T, '_cage_design.js'));
  if (/\.json$/i.test(key)) {
    const raw = JSON.parse(fs.readFileSync(key, 'utf8'));
    // G1985 (JOIN-PARITY): a saved build flies AS THE GAME FLIES IT - the page's load chain (tools/_load_build.js:
    // the join over the drawing, the energy layer's tanks), not the file as written
    const spec = process.env.FLYDIY_RAW_BUILDS === '1' ? (raw.spec || raw) : require(path.join(T, '_load_build.js')).gameSpec(raw);
    return { spec, name: raw.name || path.basename(key), tail: 'file' };
  }
  // G630: 'stock' = the garage's default build (GEN_DEFAULT, what GATE PILOT flies)
  if (key === 'stock') return { spec: JSON.parse(JSON.stringify(coreOf().GEN_DEFAULT)), name: 'stock build', tail: 'stock' };
  const a = TPL.of(D).TEST_PLANES.find(x => x.key === key);
  if (!a) throw new Error('no such archetype: ' + key + '\n  keys: ' + TPL.of(D).TEST_PLANES.map(x => x.key).join(' '));
  const inactive = TPL.of(D).testInactive(a);
  if (inactive) throw new Error('archetype ' + key + ' is inactive: ' + inactive);
  const spec = D.designBake(a.sel, a.over);
  let tail = 'rule';
  if (drawnTail) {
    const TH = require(path.join(T, '_tail_headless.js'));
    const full = D.designFull(a.sel, a.over).full;
    const tb = TH.tailBuild(full, { level: 2 });
    if (!tb.approx.length) { TH.tailApply(spec, TH.tailRows(tb)); tail = 'drawn'; }
    else tail = 'rule (' + tb.approx.join('; ') + ')';
  }
  return { spec, name: a.name, tail, role: a.sel.role };
}

const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
// G630: the control-activity metric's phase groups and its hysteresis (rad)
const ACT_GROUPS = {
  taxi: ['DEPART', 'TAXI', 'LINEUP', 'STOP', 'HOLD'],
  takeoff: ['ROLL', 'LIFTOFF', 'ABORT'],
  climb: ['CLIMB'],
  legs: ['CROSSWIND', 'ENROUTE', 'INBOUND', 'TURNBACK', 'GOAROUND', 'GLIDE', 'PUTDOWN', 'ROUTE', 'LOITER'],   // G2120: the drawn route's
  downwind: ['DOWNWIND'], base: ['BASE'], final: ['FINAL'],
  landing: ['FLARE', 'ROLLOUT', 'STOPPED'],
};
const ACT_H = 0.03;
const rms = a => a.length ? Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length) : null;
const mean = a => a.length ? a.reduce((s, v) => s + v, 0) / a.length : null;

function runTrace(o) {
  if (o.core) CORE_PATH = path.resolve(o.core);
  loadPanel();
  const C = coreOf();
  const t0 = Date.now();
  const S = specOf(o.key, o.drawnTail);
  // G2085 (PILOT-PERSONA): --floats puts the build on floats (pilot_one_trace's 'c172f': the user's Cessna on floats)
  if (o.floats) { S.spec = JSON.parse(JSON.stringify(S.spec)); S.spec.gear = Object.assign({}, S.spec.gear, { type: 'floats' }); S.spec = C.genMigrateSpec(S.spec); }
  // THE ISLAND (G434): --world jolene flies the data world with its own premises (tools/island_node.js
  // reads what the page's loader fetches; absent files throw - the caller asked for an island)
  const world0 = o.world ? (() => { const IN = require(path.join(T, 'island_node.js')); const fx = path.join(T, 'fixtures', 'island_' + o.world + '.json');
    const W = IN.islandWorld(o.world, { premises: fs.existsSync(fx) ? fs.readFileSync(fx, 'utf8') : null }); if (!W) throw new Error('src/core/world_packs.json names no island "' + o.world + '"'); return W; })() : C.makeWorld();
  const weather = {};
  if (o.wind || o.gust) weather.wind = { base: [o.wind ? o.wind[0] : 0, 0, o.wind ? o.wind[1] : 0], gust: o.gust || 0, refH: 10 };
  if (o.oat != null) weather.oatC = o.oat;
  if (o.qnh != null) weather.qnhPa = o.qnh;
  if (Object.keys(weather).length) world0.setWeather(weather);
  // THE DAY (SKY chantier): a fixture pins its date and hour (--date YYYY-MM-DD --utc HH:MM);
  // absent, the core's fixed default (2026-06-21 10:00 AKDT) - never the wall clock
  // G700: --day-wind kts,dirDeg[,gust[,breeze]] - the wind as the GAME's day declares it (the climate resolves it:
  // the direction, the 10 m reference, the sea breeze), the page's `light breeze` default day
  if (o.dayWind && world0.setDay) world0.setDay({ wind: o.dayWind });
  if (world0.setDay && (o.date || o.utc)) { const d = {}; if (o.date) d.date = o.date; if (o.utc) { const [h, m] = o.utc.split(':').map(Number); d.utc = h * 3600 + (m || 0) * 60; } world0.setDay(d); }
  // A FIXTURE'S HOOK: `worldMod(world)` returns a replacement world (HOTHIGH's
  // `Object.assign({}, W, { terrainH })` trick — the solver's wheels and the
  // pilot's aglT both read `world.terrainH`, the aerodrome record keeps its
  // single `elev`, which is exactly what a sloped strip tests)
  let world = world0;
  if (typeof o.worldMod === 'function') world = o.worldMod(world0) || world0;
  if (o.endObst) {   // WS-515: the page's obstacle before each end of the destination, put back in node
    const W0 = world, a = W0.aerodromes.find(x => x.id === (o.to || o.from || 'HOME'));
    if (!a) throw new Error('--end-obst: unknown aerodrome ' + (o.to || o.from));
    const c = Math.cos(a.hdg), s_ = Math.sin(a.hdg), half = a.len / 2 + o.endObst.d, H = o.endObst.h;
    const P = [[a.x + c * half, a.z + s_ * half], [a.x - c * half, a.z - s_ * half]];
    const base = typeof W0.canopyH === 'function' ? W0.canopyH.bind(W0) : () => 0;
    world = Object.create(W0, { canopyH: { value: (x, z, r) => { let h = base(x, z, r); for (const p of P) if (Math.hypot(x - p[0], z - p[1]) <= (r || 0) + 4) h = Math.max(h, H); return h; } } });
  }
  // --slope g: the ground under the departure aerodrome tilts along the strip's
  // axis, zero at the spawn (so the aeroplane starts on the ground), g per metre
  // toward +hdg-direction... in HOME's frame +x: g > 0 = the landing (along -x
  // in calm air, the take-off direction) runs DOWNHILL, g < 0 uphill
  if (o.slope) {
    const a0 = world.aerodromes.find(a => a.id === (o.from || 'HOME'));
    const sp = a0.spawn || [a0.x, a0.z];
    const ux = Math.cos(a0.hdg), uz = Math.sin(a0.hdg);     // +hdg direction; HOME: -x
    const base = world.terrainH;
    const tilt = (x, z) => {
      const s0 = (x - sp[0]) * ux + (z - sp[1]) * uz;          // along +hdg from the spawn
      const c0 = -(x - sp[0]) * uz + (z - sp[1]) * ux;         // across
      // the plane covers the strip and 20 % beyond each end, then fades over 40 % of the length
      const along = Math.abs(s0), inside = Math.max(0, Math.min(1, (a0.len * 1.6 - along) / (a0.len * 0.4)));
      const wide = Math.max(0, Math.min(1, (400 - Math.abs(c0)) / 200));
      return -o.slope * s0 * inside * wide;                    // g > 0: ground FALLS along -hdg... see the sign note in the summary
    };
    world = Object.assign({}, world, { terrainH: (x, z) => base(x, z) + tilt(x, z) });
  }
  const from = world.aerodromes.find(a => a.id === (o.from || 'HOME'));
  const to = o.to ? world.aerodromes.find(a => a.id === o.to) : from;
  if (!from) throw new Error('unknown aerodrome ' + o.from);
  if (!to) throw new Error('unknown aerodrome ' + o.to);
  if (o.surface != null) to.surface = o.surface;         // P1.B: the fixture's surface
  if (o.circuit) to.circuit = o.circuit;                 // P1.E: the fixture's protocol
  const def = C.buildGen(S.spec);
  if (o.flapless) {   // WS-515: G2034's landFlapless by hand (64_gen_build): no landing flap, the approach speeds on the clean stall
    const A_ = def.params.ap, g_ = def.params.gen, rat = g_.Vs / Math.max(1e-6, g_.VsFlapAP || g_.VsFlap);
    def.params.flaps.ldg = 0; A_.VAppr *= rat; if (A_.VApprShort) A_.VApprShort *= rat; g_.VsFlap = g_.Vs; g_.landsFlapless = true;
    if (g_.VsFlapAP !== undefined) { delete g_.VsFlapAP; delete g_.VsHeld; }
  }
  if (typeof o.defMod === 'function') o.defMod(def);   // a probe's change to the built aeroplane (WS-515: the page's flapless Rufus)
  const sim = C.makeSim(def, world);
  sim.reset(0);
  // an island's HOME is not the spawn identity (G434): placed like any other strip; --stand starts on
  // the site's stand and taxis out the way the game does (departFrom with the site)
  const site = o.stand && typeof C.siteOf === 'function' ? C.siteOf(from.id) : null;
  if (site && site.stand) { if (typeof sim.stance === 'function') sim.stance(); C.placeAtStand(sim, from, site.stand); }
  else if (from.id !== 'HOME' || o.world) C.placeAtAerodrome(sim, from);
  // AFB39 (10 Dec): --taxi-in stands where the GAME stands (app.js applyRoute, G700: the wheels seated on their ground), the toe
  // brakes held while it settles. Without it Pacific's stand (3.7 % down, its declared height 22 cm up) dropped the C172 onto its
  // own propeller: the engine stopped before the first metre. The older --stand runs keep their datum
  const seatTI = !!(o.taxiIn && site && site.stand && typeof C.seatOnGround === 'function');
  if (seatTI) { C.seatOnGround(sim, (x, z) => world.terrainH(x, z), def.refs); sim.ctl.brake = 1; }
  for (let i = 0; i < 600; i++) sim.step(1 / 60);
  if (seatTI) sim.ctl.brake = 0;
  // the machine sheet (P0.4): the shakedown handed lazily (2 s, once), the ladder flag on request
  let shk = null;
  // G2085 (PILOT-PERSONA): --profile <name | JSON> - the personality the pilot flies (43 PILOT_PROFILES; 'expert' = none)
  const ap = C.makePilot(sim, def, world, { style: o.style || 'normal', profile: o.profile || undefined, seed: o.seed, shakedown: () => shk || (shk = C.genShakedown(def, { corners: false })) });
  // AFB39 (10 Dec): the way back too - the game's own switch (app.js arriveSet: the field's own stand), before departFrom as there
  const siteTo = o.taxiIn && typeof C.siteOf === 'function' ? C.siteOf(to.id) : null;
  if (o.taxiIn && !(siteTo && siteTo.stand)) throw new Error('--taxi-in: ' + to.id + ' has no stand');
  if (siteTo) ap.setArriveSite(to.id, null, null);
  if (site && site.stand) { ap.setRoute(from, to); ap.departFrom(from, to, site); }
  else if (from !== to || from.id !== 'HOME' || o.world) ap.setRoute(from, to);
  const A = def.params.ap, G = def.params.gen;
  // V/Vs is judged against the stall in the LANDING configuration
  const FS = def.params.flaps, VsL = (FS && (FS.ldg ?? 1) > 0 && G.VsFlap) ? G.VsFlap : G.Vs;
  // P1.B: the approach speed is the PLAN's (the technique, the gust) — read live, not at the stand
  const styleK = ({ cautious: 1.06, normal: 1, brisk: 0.97 }[o.style || 'normal'] || 1);
  const Vs = G.Vs, VApprOf = () => ap.VAppr * styleK;
  const glider = S.role === 'glider';
  const maxS = o.maxS || (glider ? 640 : (from !== to ? 900 : 560));
  let holdT0 = null;   // WS-112: --hold's clock
  const rows = [], phases = [];
  let last = null, tEnd = maxS, nan = false;
  // the collectors
  let rollS0 = null, lo = null, hTurn = null, climbVs = [];
  const legs = []; let leg = null;
  let capT = null, above = [], vErr = [], thrs = [];
  let flare = null; const roll = { e: [], dr: [], xt: [] };
  // G3911 (PILOT-1 P0, the user 2 Nov: "speed a little too fast, turns for final, ends up dozens of meters too high
  // because it turned flat, does not put flaps on or reduce speed/altitude fast enough so it never even catches the
  // glideslope ... then goes around"): ONE RECORD PER ARRIVAL - the downwind's speed over its last 20 s (and against
  // Vref), the speed and height at the base turn, the height lost on the base, the roll-out on final (above the slope
  // at the final's first sample), the final's length (to the aim, m) and duration, the line error (|above slope|,
  // 0.5 s samples) p50 / p95 over the whole final and below 150 m agl, the first flap movement on final, how it ended
  const arrivals = []; let arr = null, dwV = [];
  const r1n = v => v == null ? null : r1(v);
  const pctl = (a, q) => { if (!a.length) return null; const b = a.slice().sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(q * b.length))]; };
  // G2085 (PILOT-PERSONA): the person's numbers - the take-off's lift-offs (the contacts leaving the surface for >= 0.1 s
  // before the aeroplane is away: one is clean, more are hops), the rotation's peak pitch rate (0.25 s filtered, ROLL ..
  // CLIMB), the circuit's cross-track rms on the straight legs (the fillets excluded), the touchdowns after the first
  // (a bounce: off the surface for >= 0.15 s after the first touch, before ROLLOUT ends) and the attitude's peak
  const PX = { lifts: 0, offT: 0, wasOff: false, qF: 0, qMax: 0, thP: null, toDone: false, xt: [], td: 0, tdOffT: 0, tdOff: false, landed: false, pitchMax: -99 };
  // G630: CONTROL ACTIVITY — the surfaces' REVERSALS per minute, per phase
  // group: a reversal is a turn of the surface's motion after it moved more
  // than ACT_H (1.7 deg) from the last extreme, so a clean fillet counts 2
  // and the Jolene downwind's rudder square wave (+-14 deg, 6 s) counts ~20.
  // Streamed (no arrays): one counter per group and surface.
  const actOf = {}, act = {};
  for (const [g, phs] of Object.entries(ACT_GROUPS)) for (const ph of phs) actOf[ph] = g;
  const actStep = (g, k, v) => {
    const G = act[g] || (act[g] = { n: 0, da: { r: 0, d: 0, x: null }, dr: { r: 0, d: 0, x: null }, de: { r: 0, d: 0, x: null } });
    const R = G[k];
    if (R.x == null) { R.x = v; return; }
    const dv = v - R.x;
    if (R.d === 0) { if (Math.abs(dv) > ACT_H) { R.d = Math.sign(dv); R.x = v; } }
    else if (R.d * dv > 0) R.x = v;
    else if (-R.d * dv > ACT_H) { R.r++; R.d = -R.d; R.x = v; }
  };
  for (let s = 0; s < maxS * 60; s++) {
    ap.update(1 / 60);
    // WS-112: --roll-thr-cap x - the engine gives no more than x on the landing roll (the forced case: a hill the power cannot climb)
    if (o.rollThrCap != null && (ap.phase === 'ROLLOUT' || ap.phase === 'STOPPED')) sim.ctl.thr = Math.min(sim.ctl.thr, o.rollThrCap);
    sim.step(1 / 60);
    const t = s / 60, d = ap.dbg, c = sim.ctl, v = sim.cgVel(), ph = ap.phase, onG = sim.wheelsOnGround();
    if (o.probe && (ph !== last || o.probeEvery)) o.probe(ap, sim, t);
    const cd = (ap.status && ap.status.conds) || [];
    const g = k => { const q = cd.find(x => x.what === k); return q ? q.have : null; };
    if (ph !== last) {
      phases.push({ ph, t: r1(t) });
      // G3911: the arrivals - a DOWNWIND opens one, BASE and FINAL mark it, leaving FINAL closes it
      if (last === 'FINAL' && arr && arr.fin) { arr.end = ph; arr.finalT = r1(t - arr.fin.t0); arrivals.push(arr); arr = null; }
      if (ph === 'DOWNWIND') { arr = { dw: true }; dwV = []; }
      if (ph === 'BASE') { arr = arr || { dw: false }; const w = dwV.filter(q => q[0] >= t - 20).map(q => q[1]);
        arr.dwV = w.length ? r1(mean(w)) : null; arr.Vbase = r1(d.V); arr.base0 = { t, agl: d.agl }; }
      if (ph === 'FINAL') { arr = arr || { dw: false }; arr.fin = { t0: t, agl: d.agl, flap0: c.flap || 0, n: 0 }; arr.line = []; arr.lineLow = []; arr.signed = [];
        if (arr.base0) arr.baseLost = r1(arr.base0.agl - d.agl); }
      if (ph === 'ROLL') rollS0 = d.s;
      if (ph === 'CROSSWIND' && hTurn == null) hTurn = r1(d.agl);
      if (['CROSSWIND', 'DOWNWIND', 'BASE', 'ENROUTE', 'INBOUND'].includes(ph)) {
        if (leg) legs.push(leg);
        leg = { name: ph, t0: t, xt0: null, crossed: false, overshoot: 0, settleT: null, n: 0, bank: [] };
      } else if (leg) { legs.push(leg); leg = null; }
      if (ph === 'FLARE') flare = { entryAgl: r2(d.agl), entryVs: r2(v[1]), t0: t };
      if (ph === 'ROLLOUT' && flare && flare.dur == null) flare.dur = r1(t - flare.t0);
      last = ph;
    }
    if (ph === 'LIFTOFF' && lo == null && rollS0 != null) lo = { run: Math.round(Math.abs(d.s - rollS0)), Vlo: r1(d.V) };
    {
      // the take-off: ROLL to CLIMB (the first CLIMB ends it)
      const inTO = !PX.toDone && rollS0 != null;
      if (inTO) {
        if (!onG && d.V > 5) { PX.offT += 1 / 60; if (PX.offT >= 0.1 && !PX.wasOff) { PX.wasOff = true; PX.lifts++; } }
        else { PX.offT = 0; PX.wasOff = false; }
        const th = d.th; if (PX.thP != null) { const q = (th - PX.thP) * 60 * 57.3; PX.qF += (q - PX.qF) * Math.min(1, (1 / 60) / 0.25); PX.qMax = Math.max(PX.qMax, PX.qF); } PX.thP = th;
        if (ph === 'CLIMB' || ph === 'CROSSWIND') PX.toDone = true;
      }
      // the landing: from the first touch in FLARE / ROLLOUT, every lift of >= 0.15 s back off the surface is a bounce
      if (ph === 'FLARE' || ph === 'ROLLOUT') {
        if (onG) { if (!PX.landed) PX.landed = true; PX.tdOffT = 0; PX.tdOff = false; }
        else if (PX.landed) { PX.tdOffT += 1 / 60; if (PX.tdOffT >= 0.15 && !PX.tdOff) { PX.tdOff = true; PX.td++; } }
      } else if (ph === 'GOAROUND') { PX.landed = false; }
      if (!onG) PX.pitchMax = Math.max(PX.pitchMax, d.th * 57.3);
    }
    if (ph === 'CLIMB') climbVs.push(v[1]);
    if (leg) {
      // the SIGNED cross-track to the current leg (the status line carries |xt|)
      let xt = null;
      const Lg = ap.legs && ap.legs[ap.legI], cgp = sim.cgPos();
      // P1: an enroute leg restarts where the aeroplane is when the climb-out
      // hold ends — the crossing is judged afresh from there
      if (Lg && Lg.A && leg.A0 && (Lg.A[0] !== leg.A0[0] || Lg.A[1] !== leg.A0[1])) { leg.crossed = false; leg.overshoot = 0; leg.settleT = null; leg.t0 = t; }
      if (Lg && Lg.A) leg.A0 = [Lg.A[0], Lg.A[1]];
      if (Lg && Lg.A && Lg.B) {
        const dx = Lg.B[0] - Lg.A[0], dz = Lg.B[1] - Lg.A[1], ln = Math.hypot(dx, dz) || 1e-9;
        xt = (-(cgp[0] - Lg.A[0]) * dz + (cgp[2] - Lg.A[1]) * dx) / ln;
      }
      leg.bank.push(d.ph * 57.3);
      if (xt != null) {
        leg.n++;
        if (leg.xt0 == null) leg.xt0 = xt;
        // the OVERSHOOT: the largest cross-track after the aeroplane has first
        // REACHED the leg (|xt| < 15 m) — an arc that joins from a radius
        // inside reads 0; a pursuit that crosses and swings back reads its swing
        // P1.F: A FILLET IS NOT A WANDER — while the path under the aeroplane
        // curves (the corner onto the next leg, cut on purpose) the distance
        // from the leg's straight line is the fillet's, not an overshoot;
        // the hot day's 118-169 m "crosswind overshoots" were the corner
        // onto the downwind, wider at the true airspeed
        const inFillet = Math.abs(d.kap || 0) > 1e-4;
        if (!leg.crossed && Math.abs(xt) < 15) leg.crossed = true;
        else if (leg.crossed && !inFillet) leg.overshoot = Math.max(leg.overshoot, Math.abs(xt));
        if (leg.crossed && !inFillet) PX.xt.push(xt);   // G2085: the tracking error on the straights
        if (leg.settleT == null && t - leg.t0 > 8 && Math.abs(xt) < 20) leg.settleT = r1(t - leg.t0);
      }
    }
    if (ph === 'DOWNWIND') dwV.push([t, d.V]);
    if (ph === 'FINAL' && arr && arr.fin) {
      const F = arr.fin, ab = g('above slope');
      if (F.n === 0) { F.rollOut = ab; F.aim = g('to the aim'); }
      if (F.flapT == null && (c.flap || 0) > F.flap0 + 0.05) F.flapT = r1(t - F.t0);
      if (F.n % 30 === 0 && ab != null) { arr.line.push(Math.abs(ab)); arr.signed.push(ab); if (d.agl < 150) arr.lineLow.push(Math.abs(ab)); }
      F.n++;
    }
    if (ph === 'FINAL') {
      const ab = g('above slope');
      if (capT == null && ab != null && Math.abs(ab) < 4 && (t - (phases[phases.length - 1].t)) > 5) capT = t;
      if (capT != null) { if (ab != null) above.push(ab); vErr.push(d.V - VApprOf()); thrs.push(c.thr); }
    }
    if (ph === 'ROLLOUT') { roll.e.push(d.e * 57.3); roll.dr.push(c.dr); roll.xt.push(d.z); }
    { const g = actOf[ph] || 'legs'; actStep(g, 'da', c.da); actStep(g, 'dr', c.dr); actStep(g, 'de', c.de); act[g].n++; }
    if (o.csv && s % 6 === 0)
      rows.push([t.toFixed(2), ph, d.agl.toFixed(2), (ap._m ? ap._m.aglT : d.agl).toFixed(2), d.V.toFixed(2), v[1].toFixed(2),
                 (d.th * 57.3).toFixed(1), (d.ph * 57.3).toFixed(1), (d.e * 57.3).toFixed(1), d.z.toFixed(1), d.s.toFixed(0),
                 c.thr.toFixed(2), c.de.toFixed(3), c.dr.toFixed(3), (c.flap || 0).toFixed(2),
                 g('off track') ?? '', g('above slope') ?? '', g('to the turn') ?? g('to the aim') ?? '', onG,
                 ap._m ? ap._m.x.toFixed(0) : '', ap._m ? ap._m.z.toFixed(0) : '',
                 d.tecs ? d.tecs.hdotC.toFixed(2) : d.fl ? d.fl.vsC.toFixed(2) : '', d.tecs ? d.tecs.Vc.toFixed(1) : d.fl ? d.fl.sinkF.toFixed(2) : '', d.tecs ? d.tecs.wK.toFixed(2) : d.fl ? d.fl.cap.toFixed(3) : '', d.tecs ? d.tecs.thC.toFixed(3) : d.fl ? d.fl.thC.toFixed(3) : ''].join(','));
    if (sim.stats().bad) { nan = true; tEnd = t; break; }
    // WS-112: --hold S keeps the aeroplane S seconds past the stop (a parked aeroplane on a grade must stay parked)
    if (ph === 'STOPPED' && ap.t > 5) { if (holdT0 == null) holdT0 = t; if (t - holdT0 >= (o.hold || 0)) { tEnd = t; break; } }
  }
  if (leg) legs.push(leg);
  if (arr && arr.fin) { arr.end = 'end'; arr.finalT = r1(tEnd - arr.fin.t0); arrivals.push(arr); }
  const rep = ap.report, L = rep.landing, TD = ap.tdInfo;
  let zeroX = 0;
  for (let i = 1; i < roll.e.length; i++) if (roll.e[i - 1] * roll.e[i] < 0 && Math.abs(roll.e[i]) > 0.5) zeroX++;
  const out = {
    key: o.key, name: S.name, from: from.id, to: to.id, style: o.style || 'normal', profile: o.profile ? (typeof o.profile === 'string' ? o.profile : 'custom') : 'expert', seed: o.seed ?? null, floats: !!o.floats, tail: S.tail, slope: o.slope || 0, surface: o.surface ?? null,
    weather: Object.keys(weather).length ? weather : null,
    day: world0.day ? world0.day.local : null,                       // SKY chantier: the world's date-time the fixture flew in
    outcome: nan ? 'sim-diverged' : (rep.outcome || 'gave-up'), phase: ap.phase, t: r1(tEnd),
    phases: phases.map(p => p.ph + '@' + p.t),
    goArounds: ap.gaN || 0,
    verdicts: rep.verdicts.map(x => x.t + 's ' + x.code + ': ' + x.note),
    slopeRoll: rep.slopeRoll || null,   // WS-112: the roll up an uphill strip - { end: top | parked-back | parked-stuck | parked-loop | parked-taxi | timeout, short: m }
    takeoff: lo ? Object.assign({}, lo, { lifts: PX.lifts, qMax: r1(PX.qMax) }) : null, climb: { hTurn, vsMean: climbVs.length ? r2(mean(climbVs)) : null },
    // rollRev: the roll LIMIT CYCLE on the leg as bank-rate REVERSALS per minute
    // with more than 2 deg of swing between them — a clean fillet (roll in,
    // hold, roll out) counts 2; the C172's 9-22 deg cycle at 2 s counted 30+
    legs: legs.map(l => { const b = l.bank; let rev = 0, dir = 0, ext = b[0] || 0;
      for (let i = 1; i < b.length; i++) { const d = b[i] - ext;
        if (dir >= 0 && d > 2) { dir = 1; ext = b[i]; } else if (dir <= 0 && d < -2) { dir = -1; ext = b[i]; }
        else if (dir > 0 && b[i] > ext) ext = b[i]; else if (dir < 0 && b[i] < ext) ext = b[i];
        else if ((dir > 0 && d < -2) || (dir < 0 && d > 2)) { rev++; dir = -dir; ext = b[i]; } }
      const mins = Math.max(0.1, b.length / 600);
      return { name: l.name, overshoot: Math.round(l.overshoot), settleT: l.settleT, rollRev: r1(rev / mins) }; }),
    final: capT == null ? null : { captureT: r1(capT), aboveRms: r1(rms(above)), vRms: r2(rms(vErr)), vErrMean: r2(mean(vErr)),
                                   thrMin: r2(Math.min(...thrs)), thrMax: r2(Math.max(...thrs)) },
    flare: flare,
    // G3911 (PILOT-1 P0): the arrivals, the user's chain measured (m, m/s, s; line = |above the slope|)
    arrivals: arrivals.map(a => ({ dw: a.dw, dwV: a.dwV ?? null, dwVoverVref: a.dwV != null ? r2(a.dwV / VApprOf()) : null, Vbase: a.Vbase ?? null,
      baseLost: a.baseLost ?? null, rollOut: a.fin.rollOut != null ? r1(a.fin.rollOut) : null, finalLen: a.fin.aim ?? null, finalT: a.finalT,
      lineP50: r1n(pctl(a.line, 0.5)), lineP95: r1n(pctl(a.line, 0.95)), lowP50: r1n(pctl(a.lineLow, 0.5)), lowP95: r1n(pctl(a.lineLow, 0.95)),
      signedP50: r1n(pctl(a.signed, 0.5)), flapT: a.fin.flapT ?? null, end: a.end })),
    track: { xtRms: PX.xt.length ? r1(rms(PX.xt)) : null, n: PX.xt.length },   // G2085: the circuit's cross-track rms on the straights (m)
    bounces: PX.td, pitchMax: r1(PX.pitchMax),
    // AFB39: --taxi-in - where it stopped against the stand (m, the CG's), and whether the pilot took the way in at all
    taxiIn: siteTo ? { went: rep.verdicts.some(x => x.code === 'taxi-in'), off: ap._m ? r1(Math.hypot(ap._m.x - siteTo.stand.x, ap._m.z - siteTo.stand.z)) : null } : null,
    // G2460 (PERSONA-2): the stabilised approach (43 PILOT_STAB) - the gate's height, the finals judged, the go-arounds
    // it called, the unstable final landed once committed (its reason) and the worst of each criterion as a fraction of
    // its limit (1 = on the limit: the margin the expert keeps)
    stab: ap.report.stab || null,
    landing: L ? { sink: L.sink, V: L.V, VoverVs: r2(L.V / VsL), pastAim: L.pastAim, off: L.offCentre, run: L.run,
                   three: !!L.three, drift: TD ? r2(TD.drift) : null } : null,
    // G630: reversals per minute per phase group (a group under 30 s is
    // judged over 30 s, so one honest correction in a short phase is not a rate)
    activity: Object.fromEntries(Object.entries(act).map(([g, G]) => { const m = Math.max(0.5, G.n / 3600);
      return [g, { s: Math.round(G.n / 60), da: r1(G.da.r / m), dr: r1(G.dr.r / m), de: r1(G.de.r / m) }]; })),
    rollout: roll.e.length ? { maxE: r1(Math.max(...roll.e.map(Math.abs))), zeroX, maxDr: r2(Math.max(...roll.dr.map(Math.abs))),
                               xtEnd: r1(roll.xt[roll.xt.length - 1]) } : null,
    Vs: r1(Vs), VsLanding: r1(VsL), VAppr: r1(VApprOf()), appr: ap.report.appr || null, dep: ap.report.dep || null, circuit: ap.report.circuit || null, mass: Math.round(sim.totalM),
    sheet: ap.useSheet ? ap.sheet.show() : null, tecs: ap.useTecs, path: ap.usePath,
    wall: Math.round((Date.now() - t0) / 1000),
  };
  if (o.csv) {
    const f = typeof o.csv === 'string' ? o.csv : (o.key.replace(/\.json$/i, '') + '_' + from.id + (to !== from ? '-' + to.id : '') + (o.wind ? '_w' : '') + '.csv');
    fs.writeFileSync(f, 't,phase,agl,aglT,V,vs,pitch,bank,e,xt,s,thr,de,dr,flap,offtrack,above,rem,onG,x,z,hdotC,Vc,wK,thC' + String.fromCharCode(10) + rows.join('\n'));
    out.csv = f;
  }
  return out;
}

function parseArgs(argv) {
  const o = { key: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i], nx = () => argv[++i];
    if (a === '--from') o.from = nx();
    else if (a === '--to') o.to = nx();
    else if (a === '--wind') o.wind = nx().split(',').map(Number);
    else if (a === '--gust') o.gust = +nx();
    else if (a === '--day-wind') { const q = nx().split(',').map(Number); o.dayWind = { kts: q[0], dirDeg: q[1] || 0, gust: q[2] || 0, refH: 10 }; if (q[3]) o.dayWind.breeze = q[3]; }   // G700: a DAY's wind spec (kts,dirDeg,gust,breeze) - the game's own
    else if (a === '--oat') o.oat = +nx();
    else if (a === '--qnh') o.qnh = +nx();
    else if (a === '--style') o.style = nx();
    else if (a === '--profile') { const q = nx(); o.profile = q.trim().startsWith('{') ? JSON.parse(q) : q; }   // G2085: a personality (a name or a JSON profile)
    else if (a === '--floats') o.floats = true;
    else if (a === '--seed') o.seed = +nx();      // G2085: the person's hand on another day (43 opts.seed)     // G2085: the build on floats
    else if (a === '--max') o.maxS = +nx();
    else if (a === '--hold') o.hold = +nx();
    else if (a === '--end-obst') { const q = nx().split(',').map(Number); o.endObst = { h: q[0], d: q[1] == null ? 25 : q[1] }; }   // WS-515: an H m canopy D m outside each end of --to (the page's trunks / houses node's world lacks)
    else if (a === '--flapless') o.flapless = true;   // WS-515: lands flapless, as G2034's landFlapless does at the game's load (the sheet is not re-measured)
    else if (a === '--roll-thr-cap') o.rollThrCap = +nx();   // WS-112: the throttle capped on the landing roll      // WS-112: seconds simulated past the stop
    else if (a === '--slope') o.slope = +nx();
    else if (a === '--surface') o.surface = +nx();   // P1.B: the destination's surface class overridden (7 = sand, 3 = forest floor: the soft-field technique)
    else if (a === '--circuit') { const q = nx().split(','); o.circuit = { hand: q[0] || null, height: q[1] ? +q[1] : null, join: q[2] || null }; }   // P1.E: the destination's declared circuit (hand,height,join)
    else if (a === '--date') o.date = nx();
    else if (a === '--utc') o.utc = nx();
    else if (a === '--core') o.core = nx();
    else if (a === '--world') o.world = nx();       // G434: an island (its premises composed)
    else if (a === '--stand') o.stand = true;       // G434: start on the site's stand, taxi out
    else if (a === '--taxi-in') o.taxiIn = true;    // AFB39: and back to the destination's stand
    else if (a === '--drawn-tail') o.drawnTail = true;
    else if (a === '--csv') o.csv = (argv[i + 1] && !argv[i + 1].startsWith('--')) ? nx() : true;
    else if (a === '--json') o.json = nx();
    else if (a === '--quiet') o.quiet = true;
    else if (!a.startsWith('--')) o.key = a;
  }
  return o;
}

if (require.main === module) {
  const o = parseArgs(process.argv.slice(2));
  if (!o.key) { console.log('usage: node tools/pilot_trace.js <archetype|spec.json> [--from ID] [--to ID] [--world island] [--stand] [--wind x,z] [--gust g] [--oat C] [--qnh Pa] [--style s] [--drawn-tail] [--slope g] [--surface N] [--circuit hand,height,join] [--max S] [--csv [file]] [--json file] [--quiet]'); process.exit(1); }
  let out;
  try { out = runTrace(o); }
  catch (e) { console.log(JSON.stringify({ key: o.key, error: e.message })); process.exit(1); }
  if (!o.quiet) {
    console.log(out.name + ' (' + out.tail + ' tail) ' + out.from + (out.to !== out.from ? ' -> ' + out.to : '') +
                (out.weather ? ' ' + JSON.stringify(out.weather) : ' calm') + ' · ' + out.style + (out.profile !== 'expert' ? ' · ' + out.profile : ''));
    console.log('  ' + out.phases.join(' '));
    if (out.takeoff) console.log('  take-off: run ' + out.takeoff.run + ' m, lift-off ' + out.takeoff.Vlo + ' m/s (' + out.takeoff.lifts + ' lift-off' + (out.takeoff.lifts === 1 ? '' : 's') + ', rotation ' + out.takeoff.qMax + ' deg/s) · crosswind turn at ' + out.climb.hTurn + ' m');
    if (out.track && out.track.xtRms != null) console.log('  circuit tracking: cross-track rms ' + out.track.xtRms + ' m on the straights · bounces ' + out.bounces);
    for (const l of out.legs) console.log('  ' + l.name.padEnd(9) + ' overshoot ' + String(l.overshoot).padStart(4) + ' m  settle ' + (l.settleT == null ? '  —' : l.settleT + ' s') + '  roll reversals ' + l.rollRev + '/min');
    if (out.final) console.log('  final: captured at ' + out.final.captureT + ' s · above-slope rms ' + out.final.aboveRms + ' m · V-VAppr rms ' + out.final.vRms + ' (mean ' + out.final.vErrMean + ') · thr ' + out.final.thrMin + '..' + out.final.thrMax);
    for (const [i, a] of out.arrivals.entries())
      console.log('  arrival ' + (i + 1) + ': downwind ' + (a.dwV == null ? '-' : a.dwV + ' m/s (' + a.dwVoverVref + ' Vref)') + ' · base turn ' + (a.Vbase ?? '-') + ' m/s, ' + (a.baseLost ?? '-') +
                  ' m lost on the base · final ' + (a.finalLen ?? '-') + ' m / ' + a.finalT + ' s, rolled out ' + (a.rollOut ?? '-') + ' m above · line |err| p50 ' + a.lineP50 + ' p95 ' + a.lineP95 +
                  ' (below 150 m: ' + a.lowP50 + ' / ' + a.lowP95 + ', signed p50 ' + a.signedP50 + ') · flap ' + (a.flapT == null ? 'none' : 'at ' + a.flapT + ' s') + ' · -> ' + a.end);
    if (out.flare) console.log('  flare: from ' + out.flare.entryAgl + ' m at ' + out.flare.entryVs + ' m/s, ' + out.flare.dur + ' s');
    if (out.dep) console.log('  departure: ' + out.dep.technique + (out.dep.Vx ? ' · Vx ' + out.dep.Vx + ' m/s' : '') + (out.dep.runNeed ? ' · run needed ' + out.dep.runNeed + ' m of ' + out.dep.len : ''));
    if (out.circuit) console.log('  circuit: ' + out.circuit.hand + '-hand at ' + out.circuit.hC + ' m, join ' + out.circuit.join + (out.circuit.declared ? ' (declared ' + JSON.stringify(out.circuit.declared) + ')' : ''));
    if (out.appr) console.log('  approach: ' + out.appr.technique + ' · Vref ' + out.appr.Vref + ' m/s' + (out.appr.gust ? ' (+' + (out.appr.gust / 2).toFixed(1) + ' for a ' + out.appr.gust + ' m/s gust)' : '') + ' · aim ' + out.appr.aimIn + ' m in · flap ' + out.appr.flap + (out.appr.runNeed ? ' · run needed ' + out.appr.runNeed + ' m of ' + out.appr.len : ''));
    if (out.landing) console.log('  landing: sink ' + out.landing.sink + ' m/s · ' + out.landing.V + ' m/s = ' + out.landing.VoverVs + ' Vs · ' + out.landing.pastAim + ' m past the aim · ' + out.landing.off + ' m off · run ' + out.landing.run + ' m' + (out.landing.three ? ' · three-point' : ''));
    if (out.activity) console.log('  control reversals /min (da dr de): ' + Object.entries(out.activity).map(([g, a]) => g + ' ' + a.da + ' ' + a.dr + ' ' + a.de).join(' · '));
    if (out.rollout) console.log('  rollout: max heading ' + out.rollout.maxE + ' deg, ' + out.rollout.zeroX + ' reversals, rudder ' + out.rollout.maxDr + ' · ' + out.rollout.xtEnd + ' m off at the stop');
    if (out.stab) console.log('  stabilised approach: gate ' + out.stab.gateH + ' m, ' + out.stab.finals + ' final' + (out.stab.finals === 1 ? '' : 's') + ' judged, ' + out.stab.ga + ' go-around' + (out.stab.ga === 1 ? '' : 's') + (out.stab.committed ? ', COMMITTED UNSTABLE (' + out.stab.committed + ')' : '') + (out.stab.tolerated ? ', TOLERATED UNSTABLE (' + out.stab.tolerated + ')' : '') + ' · worst / limit ' + Object.entries(out.stab.worst).map(([k, v]) => k + ' ' + v).join(' '));
    if (out.taxiIn) console.log('  taxi in: ' + (out.taxiIn.went ? 'stopped ' + out.taxiIn.off + ' m from the stand' : 'NOT TAKEN, ' + out.taxiIn.off + ' m from the stand'));
    for (const v of out.verdicts) console.log('  ! ' + v);
    console.log('  ' + out.outcome + ' at ' + out.t + ' s (' + out.wall + ' s wall)');
  }
  if (o.json) fs.writeFileSync(o.json, JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out));
}
module.exports = { runTrace, parseArgs, specOf, loadPanel, ACT_GROUPS, ACT_H };
