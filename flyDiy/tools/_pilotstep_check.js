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
//   --fill=N                                   the drawn trees the worker holds, N a km2 (default 20000; 0 = none; below)
//
// ROWS (per flight; the numbers under THE LIMITS below): A. no single pilot step over STEP_MS - the time is the machine's, so B is
// the row that cannot flake: B1. no single step asks the world more than PROBE_MAX ground / tree questions, B2. no step walks more
// than TRUNK_MAX drawn trunks; C. every flight reaches the air. (B1: the profile planner's 100 m corridor samples
// 5 across, each a terrainH, a waterH, a canopyH and 5 canopyAt: a 10 km leg is ~5000). Timing on a busy cloud worker is
// reported with the machine's own median step beside it.
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname, FD = path.join(T, '..');
const C = require(path.join(T, 'flight_core.js')), IN = require(path.join(T, 'island_node.js')), LB = require(path.join(T, '_load_build.js'));
const SHOW = process.argv.includes('--show');
// --prof=K (STEPCOST-4c, A0: "which function takes it"): each flight is flown again (the same flight to the bit: its track is
// compared) and its K slowest steps are profiled alone (node's inspector, 50 us samples) - the functions by their own time and by
// their time with what they call (flight_core.js lines: the built core's)
const PROF = (() => { const a = process.argv.find(q => q.startsWith('--prof=')); return a ? +a.slice(7) : 0; })();
let SESS = null, profSync = null;
function profStart() {
  if (!SESS) { const I = require('inspector'); SESS = new I.Session(); SESS.connect(); SESS.post('Profiler.enable'); SESS.post('Profiler.setSamplingInterval', { interval: 50 }); }
  let done = false; SESS.post('Profiler.start', () => { done = true; }); if (profSync == null) profSync = done;
}
function profStop(cb) { SESS.post('Profiler.stop', (err, res) => cb(err ? null : res.profile)); }
function profSum(p, k) {
  const byId = new Map(p.nodes.map(n => [n.id, n])), dt = new Map();
  for (let i = 0; i < p.samples.length; i++) dt.set(p.samples[i], (dt.get(p.samples[i]) || 0) + (p.timeDeltas[i] || 0));
  const key = n => (n.callFrame.functionName || '(anonymous)') + ' ' + path.basename(n.callFrame.url || '') + ':' + (n.callFrame.lineNumber + 1);
  const self = new Map(), incl = new Map(), skip = /^\((root|program|idle)\)/;
  const walk = (id, on) => {
    const n = byId.get(id), kk = key(n); let tot = dt.get(id) || 0;
    self.set(kk, (self.get(kk) || 0) + tot);
    const on2 = on.has(kk) ? on : new Set(on).add(kk);
    for (const c of n.children || []) tot += walk(c, on2);
    if (!on.has(kk)) incl.set(kk, (incl.get(kk) || 0) + tot);
    return tot;
  };
  const all = walk(p.nodes[0].id, new Set());
  const top = m => Array.from(m).filter(([kk]) => !skip.test(kk) && !/_pilotstep_check/.test(kk)).sort((x, y) => y[1] - x[1]).slice(0, k).map(([kk, v]) => (v / 1000).toFixed(2) + ' ms ' + kk);
  return { all: all / 1000, self: top(self), incl: top(incl) };
}
// THE LIMITS (A0 30 Dec, for Brutus-5: the tree walk's cure alone, the same flight to the bit): A at 30 ms FOR NOW - with no drawn
// tree at all the en-route switch takes 26.5 ms (stepcost-4, W4), more than half of it outside VPROFILE.plan (planLegH's ground
// walk, buildAirPath, the pattern legs: the second cure, after Brutus-5, brings A to 5 ms); B at the cure's own numbers: the world
// questions of one step (B1) and the drawn trunks the walk reads in one step (B2, VPROFILE.stats - a core without it is red)
// The numbers (STEPCOST-4f, the cure measured, stepcost-4 W4 / -6b W7): A 40 ms - the same en-route switch, the same flight to the
// bit, timed 28.0 ms on W4 and 33.2 ms on W7 (A0's 30 would be the machine's coin toss); B1 25000 - 20071 questions with no drawn
// tree, 18415 at 20000 (the trees ask no world question: the walk is B2's); B2 30000 - 10005 trunks at the stand at 20000, w14 from
// the line-up not yet measured (to be tightened with the second cure: treesNear, treeAeroBlocked, roadDistNear, stepcost-5's profile)
const STEP_MS = 40, PROBE_MAX = 25000, TRUNK_MAX = 30000;
// ROW A ON ANY MACHINE (STEPCOST-4i, REDS 30 Dec: stepcost-8 on W8, a machine ~1.8x slower, put the same step at 46.8 ms): A0's
// 40 ms was ruled on W4 (stepcost-7, A at 20000), whose flights' own median steps are the REFERENCE below. The limit is 40 ms x
// max(1, the run's own median over ALL its steps / the reference median): exactly 40 on W4 or any faster machine, raised only on a
// slower one (never lowered, never above 40 where the machine is as fast); one slow phase cannot lift it (the median of 15-54 000
// steps). The row prints its scale and its limit; each flight also reads the row on a PLANTED step, a copy of its steps with one
// padded to 1.5 x the limit, which must go red (else the gate is red: A0. the planted step)
const MED_REF = { 'Cub HOME > w7, then w6': 0.092, 'Cub w14 circuit from the line-up': 0.076, 'Cub HOME circuit': 0.060 };
const rowA = (steps, name) => {
  const ms = steps.map(q => q.ms).sort((x, y) => x - y), med = ms[ms.length >> 1] || 0, ref = MED_REF[name];
  const scale = ref ? Math.max(1, med / ref) : 1, lim = STEP_MS * scale, worst = ms[ms.length - 1] || 0;
  return { ok: worst <= lim, worst, med, scale, lim, ref };
};
const VS = C.VPROFILE && C.VPROFILE.stats;
const t0 = Date.now();

const W = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
// THE COUNTERS: every world question the pilot's step asks (the instance's own methods, wrapped once)
const N = { terrainH: 0, waterH: 0, canopyH: 0, canopyAt: 0, near: 0, plan: 0, planMs: 0, planQ: 0 };
const wrap = (obj, k, key) => { if (!obj || typeof obj[k] !== 'function') return; const f = obj[k].bind(obj); obj[k] = function () { N[key || k]++; return f.apply(null, arguments); }; };
wrap(W, 'terrainH'); wrap(W, 'waterH'); wrap(W, 'canopyH');
if (W.island) wrap(W.island, 'canopyAt');
if (W.obstacles) wrap(W.obstacles, 'near');
// THE PLAN RE-TIMED (STEPCOST-4j, REDS 30 Dec: one timed step per leg is noise - the en-route switch read A 27.6 / B 38.8 ms on W4
// and A 46.8 / B 38.0 on W8): after a step whose VPROFILE.plan took over 3 ms, OUTSIDE the timed step, the last plan call is made
// again 9 times with the same arguments (the planner keeps nothing between calls) and its median printed - the A/B figure to read
let PLAN_LAST = null, PLAN_P0 = null;
const planRetime = () => {
  if (!PLAN_LAST || !PLAN_P0) return null;
  const t = [];
  for (let k = 0; k < 9; k++) { const a = process.hrtime.bigint(); PLAN_P0.apply(PLAN_LAST.self, PLAN_LAST.args); t.push(Number(process.hrtime.bigint() - a) / 1e6); }
  t.sort((x, y) => x - y); return t[4];
};
if (C.VPROFILE && typeof C.VPROFILE.plan === 'function') {
  const P0 = C.VPROFILE.plan; PLAN_P0 = P0;
  C.VPROFILE.plan = function () { PLAN_LAST = { self: this, args: Array.prototype.slice.call(arguments) }; const a = process.hrtime.bigint(), q0 = probes(); try { return P0.apply(this, arguments); } finally { N.plan++; N.planMs += Number(process.hrtime.bigint() - a) / 1e6; N.planQ += probes() - q0; } };
}
const probes = () => N.terrainH + N.waterH + N.canopyH + N.canopyAt + N.near;

// THE DRAWN TREES THE WORKER HOLDS (A0 30 Dec: "feed the node run with made-up sets of a realistic size ... in the same form the worker
// gets them"). The page's forest fill registers each built chunk part (1024 m chunks, render_world.js hitPass) within HIT_ON 1200 m of
// the CG as world.treeHits 'fill:cx,cz:part' and drops it past HIT_OFF 1800 m; sim_link forwards the same sets to the worker (tset).
// Here: two parts a chunk (base 30 %, fill 70 %) of FILL trees per km2 (--fill=N, default 20000; 0 = none), uniform, seeded per chunk,
// 12-25 m tall, the trunk TREE_HITS.trunkOf gives (stride 5: x, z, foot y, r, trunk top y) - registered every 0.5 s OUTSIDE the timed
// step, as the page's own pass is. (+ the cover ring's rock sets: 128 m cells within 500 m, 20 trunks each, 1-3 m)
const argN = (k, d) => { const a = process.argv.find(q => q.startsWith('--' + k + '=')); return a ? +a.slice(k.length + 3) : d; };
const FILL = argN('fill', 20000), CH = 1024, HIT_ON = 1200, HIT_OFF = 1800;
const rngOf = seed => () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const setCache = new Map(), live = new Set();
// (REDS 30 Dec: a world without the clearing test would put the trees back on the strip silently - row C would catch it, this names it)
let noClearSaid = false;
const NOCLEAR = () => { if (!noClearSaid) { noClearSaid = true; console.log('  NOTE: W.treeAeroBlocked missing - the made-up sets stand on the strips too (row C will say whether the taxi still flies)'); } return false; };
const blocked = (x, z) => (W.treeAeroBlocked || NOCLEAR)(x, z);
const I_ = W.island, WC = I_ && I_.WC, PMo = W.premises && W.premises.overlay;
const plantable = (x, z, y0) => {
  if (I_ && I_.effClass && WC) { const k = I_.effClass(x, z); if (k !== WC.TREE && k !== WC.SHRUB) return false; }
  if (PMo && PMo.excludeAt && (PMo.excludeAt(x, z, 'trees') || PMo.excludeAt(x, z, 'lot'))) return false;
  return !(W.waterH(x, z) > y0);
};
const trunks = (key, n, x0, z0, w, hMin, hMax) => {
  if (setCache.has(key)) return setCache.get(key);
  let h_ = 2166136261; for (let i = 0; i < key.length; i++) h_ = Math.imul(h_ ^ key.charCodeAt(i), 16777619);
  // (STEPCOST-4: never on the strip's clearing - the fill's own rule, 20_world.js treeAeroBlocked, G1091; stepcost-3's sets stood on
  //  the runway and the taxiway, the taxi stopped at every trunk and no flight left the ground)
  // (STEPCOST-4e: and only where the woodland plants (20_world.js): the woods by the island's class map (tree, shrub; not grass, whose
  //  taxi paths no test here can see; never built, bare, crop or water), off the premises' tree and lot excludes - stepcost-4 at 20000
  //  still blocked w14's taxiway)
  const R = rngOf(h_), a = new Float32Array(n * 5), tk = [0, 0];
  let m = 0;
  for (let i = 0; i < n; i++) {
    const x = x0 + R() * w, z = z0 + R() * w, H = hMin + R() * (hMax - hMin), rr = R();
    if (blocked(x, z)) continue;
    const y0 = W.terrainH(x, z);
    if (!plantable(x, z, y0)) continue;
    C.TREE_HITS.trunkOf(H, 0.2 + 0.2 * rr, tk);
    a.set([x, z, y0, tk[0], y0 + tk[1]], m * 5); m++;
  }
  const out = a.slice(0, m * 5);
  setCache.set(key, out); return out;
};
function fillPass(cg) {
  const TH = W.treeHits; if (!TH || !FILL) return;
  const ci = Math.floor(cg[0] / CH), cj = Math.floor(cg[2] / CH), k = Math.ceil(HIT_OFF / CH) + 1;
  for (let a = ci - k; a <= ci + k; a++) for (let b = cj - k; b <= cj + k; b++) {
    const nx = Math.max(Math.abs((a + 0.5) * CH - cg[0]) - CH / 2, 0), nz = Math.max(Math.abs((b + 0.5) * CH - cg[2]) - CH / 2, 0), d2 = nx * nx + nz * nz;
    for (const [part, fr] of [['base', 0.3], ['fill', 0.7]]) {
      const key = 'fill:' + a + ',' + b + ':' + part;
      if (!live.has(key) && d2 < HIT_ON * HIT_ON) { TH.set(key, trunks(key, Math.round(FILL * fr * (CH / 1000) ** 2), a * CH, b * CH, CH, 12, 25)); live.add(key); }
      else if (live.has(key) && d2 > HIT_OFF * HIT_OFF) { TH.drop(key); live.delete(key); }
    }
  }
  const RC = 128, rk = Math.ceil(500 / RC), ri = Math.floor(cg[0] / RC), rj = Math.floor(cg[2] / RC);
  for (const key of Array.from(live)) if (key.startsWith('rocks:')) { const [a, b] = key.slice(6).split(',').map(Number); if (Math.abs(a - ri) > rk + 1 || Math.abs(b - rj) > rk + 1) { TH.drop(key); live.delete(key); } }
  for (let a = ri - rk; a <= ri + rk; a++) for (let b = rj - rk; b <= rj + rk; b++) { const key = 'rocks:' + a + ',' + b; if (!live.has(key)) { TH.set(key, trunks(key, 20, a * RC, b * RC, RC, 1, 3)); live.add(key); } }
}
// --wood (STEPCOST-4g, A0 30 Dec: "how many trunks and sets the page sends the worker"): THE WOODLAND AS THE PAGE SENDS IT -
// render_world.js plantWoodland registers it whole as ONE set ('wood', G1330): each physics tree of the world (world.trees, the 64 m
// jittered grid) with its clump of 2-4 neighbours (here 3, 6-14 m round it, 0.55-1.25 of its size, where the woodland may plant)
const WOOD = process.argv.includes('--wood');
let woodArr = null;
const woodSet = () => {
  if (woodArr) return woodArr;
  const T_ = W.trees || [], R = rngOf(0x5eed), out = [], tk = [0, 0];
  const put = (x, z, H) => { const y0 = W.terrainH(x, z); C.TREE_HITS.trunkOf(H, 0.3, tk); out.push(x, z, y0, tk[0], y0 + tk[1]); };
  for (const t of T_) {
    const H0 = 16 * (t.s || 1); put(t.x, t.z, H0);
    for (let k = 0; k < 3; k++) { const a = R() * 6.283, d = 6 + 8 * R(), x = t.x + d * Math.cos(a), z = t.z + d * Math.sin(a), sc = 0.55 + 0.7 * R();
      if (blocked(x, z) || !plantable(x, z, W.terrainH(x, z))) continue; put(x, z, H0 * sc); }
  }
  return (woodArr = new Float32Array(out));
};
const fillReset = () => { if (W.treeHits) W.treeHits.clear(); live.clear(); if (WOOD && W.treeHits) { const a = woodSet(); if (a.length) W.treeHits.set('wood', a); } };

const CUB = 'builds/cub_2026-09-20_corrected.json';
const defs = {};
const defOf = f => defs[f] || (defs[f] = C.buildGen(C.genMigrateSpec(LB.loadBuild(path.join(FD, f)).spec)));
const aero = id => W.aerodromes.find(q => q.id === id);

// one flight: from the stand (departFrom as the game plans it), every ap.update timed; `events` [{ at: phase | t, do(ap) }]
function fly(name, card, fromId, toId, capS, events, prof, fromLineup) {
  const profs = [];
  const a = aero(fromId), b = toId === 'CIRCUIT' ? a : aero(toId);
  if (!a || !b) return { name, err: 'no aerodrome ' + (a ? toId : fromId) };
  W.setWeather({ wind: { base: [0, 0, 0], gust: 0, refH: 10 } });
  const def = defOf(card), site = C.siteOf(a.id);
  let sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
  if (site && site.stand) C.placeAtStand(sim, a, site.stand); else C.placeAtAerodrome(sim, a);
  C.seatOnGround(sim, (x, z) => W.terrainH(x, z), def.refs);
  let ap = C.makePilot(sim, def, W, {}); ap.setRoute(a, b); ap.departFrom(a, b, site);
  // FROM THE LINE-UP (STEPCOST-4f): the circuit flown from the hold the departure planned (the lift-off gate's placeAtLineup +
  // departFrom { atHold }) - w14's taxi through the made-up woods never reached the runway (stepcost-4 / -6b, the same track whatever
  // the sets), and this flight is here for its crosswind turn, not its taxi (the circuit rule: from the line-up, never an air launch)
  if (fromLineup) {
    const pose = ap.lineupPose && ap.lineupPose();
    if (pose) {
      sim = C.makeSim(def, W); sim.reset(0); if (sim.stance) sim.stance();
      C.placeAtLineup(sim, a, pose, W, def.refs);
      ap = C.makePilot(sim, def, W, {}); ap.setRoute(a, b); ap.departFrom(a, b, site, { atHold: pose });
    }
  }
  fillReset();
  const steps = [], ev = (events || []).map(e => Object.assign({ done: false }, e));
  // THE FLIGHT TO THE BIT (A0: "the SAME plan to the bit ... the flight must not change"): every step's CG and the legs' planned
  // heights hashed (FNV-1a over the doubles' bits) - two builds that fly the same print the same track
  const HB = new Float64Array(4), HU = new Uint32Array(HB.buffer); let hash = 2166136261 >>> 0;
  const mix = v => { HB[0] = v; for (let k = 0; k < 2; k++) { hash = Math.imul(hash ^ HU[k], 16777619) >>> 0; } };
  let ph0 = ap.phase, firstAir = null;
  for (let s = 0; s < capS * 60; s++) {
    const t = s / 60;
    for (const e of ev) if (!e.done && (e.t != null ? t >= e.t : (e.phase === ap.phase && (e.after == null || (firstAir != null && t - firstAir >= e.after))))) { e.done = true; e.said = e.do(ap); }
    if (s % 30 === 0) fillPass(sim.cgPos());
    const pf = prof && prof.has(s); if (pf) profStart();
    const p0 = probes(), pl0 = N.plan, pm0 = N.planMs, pq0 = N.planQ, tr0 = VS ? VS.trunks : 0, n0 = [N.terrainH, N.waterH, N.canopyH, N.canopyAt, N.near], h0 = process.hrtime.bigint();
    ap.update(1 / 60);
    const ms = Number(process.hrtime.bigint() - h0) / 1e6;
    if (pf) { const s_ = s; profStop(P => profs.push({ s: s_, p: P })); }
    const c = sim.cgPos();
    const q_ = probes() - p0;
    // a heavy step keeps WHICH questions it asked (terrainH / waterH / canopyH / canopyAt / obstacles.near)
    const by = (q_ > 500 || ms > 2) ? [N.terrainH - n0[0], N.waterH - n0[1], N.canopyH - n0[2], N.canopyAt - n0[3], N.near - n0[4]] : null;
    steps.push({ t: +t.toFixed(2), ph: ph0, to: ap.phase, ms, q: q_, by, plan: N.plan - pl0, planMs: N.planMs - pm0, planQ: N.planQ - pq0, planRe: null, tr: VS ? VS.trunks - tr0 : -1, x: Math.round(c[0]), z: Math.round(c[2]), agl: Math.round(c[1] - W.terrainH(c[0], c[2])) });
    // (after the step's own counts are taken: the re-timed calls ask the world and walk trunks too)
    { const L_ = steps[steps.length - 1]; if (L_.plan > 0 && L_.planMs > 3) L_.planRe = planRetime(); }
    ph0 = ap.phase;
    mix(c[0]); mix(c[1]); mix(c[2]);
    if (ap.legs) for (const L of ap.legs) { if (L.hPlan != null) mix(L.hPlan); if (L.hPlanA != null) mix(L.hPlanA); if (L.hCruiseLeg != null) mix(L.hCruiseLeg); }
    sim.step(1 / 60);
    if (firstAir == null && sim.wheelsOnGround() === 0 && ap.phase === 'CLIMB') firstAir = t;
    if (ap.phase === 'STOPPED') break;
    const dm = sim.damage ? sim.damage() : null; if (dm && dm.crashed) break;
  }
  const ms = steps.map(q => q.ms).sort((x, y) => x - y), med = ms[ms.length >> 1] || 0;
  const TH = W.treeHits;
  return { name, track: hash.toString(16), profs, steps, med, firstAir, said: (ap.report.verdicts || []).slice(-4), sets: TH ? TH.sets : 0, trunks: TH ? TH.count : 0, end: ap.phase, outcome: ap.report.outcome, events: ev.map(e => (e.label || '') + ': ' + (e.done ? (e.said || 'done') : 'not reached')) };
}

const FLIGHTS = [
  // the main journey (tools/flight_scripts/perf/main_journey.json): the Cub HOME > w7, the destination changed to w6 en route
  pf => fly('Cub HOME > w7, then w6', CUB, 'HOME', 'w7', 900, [{ label: 'setDest w6 60 s into the climb', phase: 'ENROUTE', after: 60, do: ap => ap.setDest(aero('w6')) }], pf),
  // the airstrip test's circuit at Forest Air Club (the crosswind turn at 66 m), and HOME's
  pf => fly('Cub w14 circuit from the line-up', CUB, 'w14', 'CIRCUIT', 600, null, pf, true),
  pf => fly('Cub HOME circuit', CUB, 'HOME', 'CIRCUIT', 600, null, pf),
];

const fails = [];
(async () => {
for (const F of FLIGHTS) {
  const r = F(null);
  if (r.err) { fails.push(r.name + ': ' + r.err); console.log('  FAIL ' + r.name + ': ' + r.err); continue; }
  const worst = r.steps.reduce((m, q) => q.ms > m.ms ? q : m, { ms: -1 }), most = r.steps.reduce((m, q) => q.q > m.q ? q : m, { q: -1 });
  const line = q => 't ' + q.t + ' ' + q.ph + (q.to !== q.ph ? '>' + q.to : '') + ' ' + q.ms.toFixed(2) + ' ms, ' + q.q + ' world questions, ' + (q.tr < 0 ? 'no trunk count' : q.tr + ' trunks walked') + (q.by ? ' [terrainH ' + q.by[0] + ', waterH ' + q.by[1] + ', canopyH ' + q.by[2] + ', canopyAt ' + q.by[3] + ', near ' + q.by[4] + ']' : '') + (q.plan ? ', VPROFILE.plan x' + q.plan + ' ' + q.planMs.toFixed(1) + ' ms (' + q.planQ + ' of the questions' + (q.planRe != null ? '; re-timed x9 median ' + q.planRe.toFixed(2) + ' ms' : '') + ')' : '') + ' at (' + q.x + ', ' + q.z + ') ' + q.agl + ' m up';
  console.log('  ' + r.name + ': ' + r.steps.length + ' steps, track ' + r.track + ', median ' + r.med.toFixed(3) + ' ms, drawn trees at the end ' + r.sets + ' sets / ' + r.trunks + ' trunks (--fill=' + FILL + ' a km2), end ' + r.end + (r.outcome ? ' (' + r.outcome + ')' : '') + (r.events.length ? ' | ' + r.events.join(' / ') : ''));
  console.log('    first air ' + (r.firstAir == null ? 'NEVER' : 't ' + r.firstAir.toFixed(1) + ' s') + ', air steps ' + (r.firstAir == null ? 0 : r.steps.filter(q => q.t >= r.firstAir).length));
  for (const v of r.said) console.log('    said t ' + v.t + ' ' + v.code + ': ' + String(v.note || '').slice(0, 200));
  console.log('    slowest: ' + line(worst));
  console.log('    most questions: ' + line(most));
  if (SHOW) {
    for (const q of r.steps.slice().sort((x, y) => y.ms - x.ms).slice(0, 15)) console.log('      slow ' + line(q));
    for (const q of r.steps) if (q.to !== q.ph) console.log('      phase ' + line(q));
  }
  const mostT = r.steps.reduce((m, q) => q.tr > m.tr ? q : m, { tr: -1 });
  console.log('    most trunks walked: ' + (mostT.t != null ? line(mostT) : 'no trunk count (a core without VPROFILE.stats)'));
  const RA = rowA(r.steps, r.name), okA = RA.ok;
  const planted = r.steps.slice(); planted[planted.length >> 2] = Object.assign({}, planted[planted.length >> 2], { ms: 1.5 * RA.lim });
  const RP = rowA(planted, r.name), okA0 = !RP.ok;
  const okB = most.q <= PROBE_MAX, okB2 = !!VS && mostT.tr <= TRUNK_MAX;
  console.log('  ' + (okA ? 'ok  ' : 'FAIL') + ' ' + r.name + ': A. no pilot step over ' + RA.lim.toFixed(1) + ' ms (A0 30 Dec: 40 ms on W4 x scale ' + RA.scale.toFixed(2) + ' = this run\'s median ' + RA.med.toFixed(3) + ' ms / W4\'s ' + (RA.ref != null ? RA.ref.toFixed(3) : 'none - no reference, scale 1') + '; worst ' + RA.worst.toFixed(1) + ' ms)');
  console.log('  ' + (okA0 ? 'ok  ' : 'FAIL') + ' ' + r.name + ': A0. the planted step (one step at 1.5 x the limit, ' + (1.5 * RA.lim).toFixed(1) + ' ms) goes red (limit then ' + RP.lim.toFixed(1) + ' ms)');
  console.log('  ' + (okB ? 'ok  ' : 'FAIL') + ' ' + r.name + ': B1. no pilot step asks the world over ' + PROBE_MAX + ' questions (' + most.q + ')');
  console.log('  ' + (okB2 ? 'ok  ' : 'FAIL') + ' ' + r.name + ': B2. no pilot step walks over ' + TRUNK_MAX + ' drawn trunks (' + (VS ? mostT.tr : 'no VPROFILE.stats in this core') + ')');
  // C (STEPCOST-4): the probe must FLY - a flight that never leaves the ground times no phase change in the air (stepcost-3's taxi
  // loop at the stand passed nothing it claimed to look at)
  const okC = r.firstAir != null;
  console.log('  ' + (okC ? 'ok  ' : 'FAIL') + ' ' + r.name + ': C. the flight reaches the air (first CLIMB off the ground: ' + (okC ? 't ' + r.firstAir.toFixed(1) + ' s' : 'never, end ' + r.end) + ')');
  if (PROF && !r.err) {
    const idx = r.steps.map((q, i) => [q.ms, i]).sort((x, y) => y[0] - x[0]).slice(0, PROF).map(q => q[1]);
    const r2 = F(new Set(idx));
    await new Promise(res => setImmediate(res));
    console.log('    PROFILE (the flight flown again: track ' + r2.track + (r2.track === r.track ? ', the same' : ', DIFFERS from ' + r.track) + (profSync === false ? '; the profiler answered late - the samples may miss the step' : '') + ')');
    for (const { s: si, p: P } of r2.profs.sort((x, y) => r.steps[y.s].ms - r.steps[x.s].ms)) {
      if (!P) { console.log('      step ' + si + ': no profile'); continue; }
      const S_ = profSum(P, 10), q = r.steps[si];
      console.log('      step t ' + q.t + ' ' + q.ph + (q.to !== q.ph ? '>' + q.to : '') + ' (' + q.ms.toFixed(2) + ' ms when timed; ' + S_.all.toFixed(2) + ' ms sampled)');
      console.log('        own time:  ' + S_.self.join(' | '));
      console.log('        with calls: ' + S_.incl.join(' | '));
    }
  }
  if (!okA) fails.push(r.name + ' A'); if (!okA0) fails.push(r.name + ' A0'); if (!okB) fails.push(r.name + ' B1'); if (!okB2) fails.push(r.name + ' B2'); if (!okC) fails.push(r.name + ' C');
}
console.log('(' + Math.round((Date.now() - t0) / 1000) + ' s)');
console.log('GATE PILOTSTEP: ' + (fails.length ? 'FAIL (' + fails.length + ')' : 'PASS'));
process.exit(fails.length ? 1 : 0);
})().catch(e => { console.log('  FAIL the check itself: ' + (e && e.stack || e)); console.log('GATE PILOTSTEP: FAIL (error)'); process.exit(1); });
