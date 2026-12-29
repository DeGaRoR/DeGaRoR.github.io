#!/usr/bin/env node
// GATE SIMWORKER-FLOAT - A FLOAT START UNDER THE PHYSICS WORKER: THE PAGE'S SIM IS THE FLIGHT THE PLAYER SEES (WS-161).
//
//   node tools/_simworker_float_check.js [--build=builds/pa18_floats_2026-10-23.json] [--start=SEA] [--frames=600]
//        -> "GATE SIMWORKER-FLOAT: PASS|FAIL"
//
// Why (the user 2 Dec: "the Cub on floats starting from Greywater, straight from the garage ... the camera stayed in place
// from the start, just like it does on the phone when starting taxiing"): on that start the page's sim read t = 0 and the
// start's CG for the whole flight while the drawn Cub taxied, lifted off and flew away (the 10:06 headed run,
// evidence-2026-12-02/ws161-cub). The start began the worker flight more than once; every init makes the worker a new
// host whose epoch restarts, so an older init's `ready` reached the newest flight, attach() bound the page's sim's
// readers (t, cgPos, cgVel, wheelsOnGround, stats ...) to that view, and the flight's own `ready` then replaced the
// view mirror() feeds the drawn pose from. sim_link onReady now takes only its own init's ready (the init's token,
// echoed by sim_host initHost).
//
// THE PAGE ITSELF IN NODE (tools/_page_node.js), ?simw=1, the harness's Worker shim (a real thread running
// src/viewer/sim_host.js), ONE process (~3.6 GB): the float build as the working build, the garage's start chooser
// (FLYDIY_START.go, the user's path) at the seaplane base, then `--frames` frames of the pilot's run. Asserted:
//   1 the worker flies it: live, no inline reason, no stray page step;
//   2 the page's sim.t advances with the flight (>= 0.9 x the frames' sim seconds after the start);
//   3 the page's sim.cgPos() IS the drawn pose's CG: within 0.5 m of the mass centre of the node positions the mirror
//     writes (sim.p, the ones poseModel draws), at the end and at every read;
//   4 the CG moved off the start (the run is a run: > 5 m), so 3 is not two copies of the start;
//   6 STAND-PROBE (WS-768 part 1, * Engines · heat 28 Dec; A0's rows): (a) the worker's probe asked { stand: true } answers its
//     counts (steps, obstN, the damage's armedN, the terrain memo, the obstacles within 25 m); (b) asked without it, stand: null -
//     the counter is OFF BY DEFAULT; (c) the mutant - sim_host.js with that guard taken out answers unasked (in node, the file's own
//     simHostProbe), so 6b reads the condition the source holds.
//   7 STEP-SPLIT (WS-747, A0 28 Dec: the split stopwatch in the same small ready, off by default): (a) asked { split: 'on' }, then
//     { split: 'read' } after 120 frames, the worker answers the step's parts (the page's commands, the pilot, sim.step, the day;
//     the snapshot) with steps counted; (b) unasked, and after { split: 'off' }, split: null and the host's tally null; (c) the
//     mutant - sim_host.js with the split's opts guard taken out answers unasked (node, the file's own simHostProbe).
//   8 NO DILATION ON A RIG CLOCK (WS-821, A0 29 Dec): this page is a rig (navigator.webdriver: G586's legacy clock, the worker in
//     lockstep - its wall clock never runs); the worker's dil reads NaN and the page's FLYDIY_PACE.dilation null, not the 1.000
//     the w17 page leg on the 1060 read at 18 % of real time
// Recorded: the superseded readies the flight refused (sim_link st.staleReady) - the race this gate is about.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const { spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const argv = process.argv.slice(2);
const arg = (k, d) => { const a = argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const BUILD = arg('build', 'builds/pa18_floats_2026-10-23.json'), START = arg('start', 'SEA'), FRAMES = +arg('frames', 600);

async function child() {
  const out = arg('out'), RACE = argv.includes('--race');
  const { openPage } = require('./_page_node.js');
  const storage = { 'flydiy.wip': fs.readFileSync(path.join(ROOT, BUILD), 'utf8') };
  const R = { build: BUILD, start: START, race: RACE, reads: [], errors: [] };
  // THE RACE, FORCED (--race; A0 2 Dec: "hold the first init's ready and release it after the last begin"): the worker's
  // messages to the link go through a gate wrapped round SIM_HOST.start as sim_host.js loads; while it holds, every
  // message waits in order (ready, snapshots), so a second flight begun meanwhile (the menu's Restart: restartFlight, a new
  // pilot, begin() again) has its own init answered BEHIND the first one's - the order the browser's float start met
  const G = { hold: false, q: [], deliver: null };
  const hooks = { afterScript(name, P0) {
    if (!/sim_host\.js$/.test(name)) return;
    const H = P0.win.SIM_HOST, s0 = H && H.start; if (!s0) return;
    H.start = (onMsg, onErr, o) => { G.deliver = onMsg; return s0(m => { if (G.hold) G.q.push(m); else onMsg(m); }, onErr, o); };
  } };
  const P = await openPage({ quiet: true, storage, query: 'simw=1', workers: /sim_host\.js/, hooks });
  const W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone' && W.FLYDIY_START, 600000);
  if (RACE) G.hold = true;
  let went; W.FLYDIY_START.go({ start: START }).then(() => { went = 'ok'; }, e => { went = 'ERR ' + (e && e.message); });
  await P.until(() => went !== undefined, 120000);
  R.go = went;
  if (RACE) {
    const SWr = () => W.FLYDIY_SIMW && W.FLYDIY_SIMW.state();
    await P.until(() => { const t = SWr(); return !!(t && t.flights >= 1 && t.phase === 'init'); }, 900000);   // the first init is out, its answer held
    await P.settleWorkers();
    R.heldBefore = G.q.length; R.flightsBefore = SWr().flights;
    W.FLYDIY_MENU.act('restart');                                                                         // a second flight begun (the menu's Restart: restartFlight, flown)
    await P.until(() => { const t = SWr(); return !!(t && t.flights > R.flightsBefore); }, 300000);
    await P.settleWorkers();
    R.held = G.q.length; R.flightsAfter = SWr().flights;
    G.hold = false; const q = G.q.splice(0); for (const m of q) G.deliver(m);                               // released in order: the first init's ready first
  }
  const flying = () => { const b = W.document.body.classList; return b.contains('mode-fly') && !b.contains('rollShot') && W.BOOT.state === 'gone'; };
  await P.until(flying, 900000);
  const FP = W.FLIGHT_PROBE, RD = FP.renderer();
  RD.render = function () {}; if (RD.shadowMap) RD.shadowMap.render = function () {};
  const s = FP.sim();
  // the drawn pose's CG: the node positions the mirror writes (sim.p, poseModel's), each node's mass (sim.m)
  const cgOfP = () => { let x = 0, y = 0, z = 0, M = 0; for (let i = 0; i < s.n; i++) { const m = s.m[i]; x += s.p[i * 3] * m; y += s.p[i * 3 + 1] * m; z += s.p[i * 3 + 2] * m; M += m; } return [x / M, y / M, z / M]; };
  const read = tag => { const c = s.cgPos(), d = cgOfP(); R.reads.push({ tag, t: s.t, cg: c, cgP: d, gap: Math.hypot(c[0] - d[0], c[1] - d[1], c[2] - d[2]), phase: FP.ap() && FP.ap().phase }); };
  await P.settleWorkers(); read('start'); R.t0 = s.t; R.cg0 = s.cgPos();
  for (let k = 1; k <= 6; k++) { await P.frames(Math.round(FRAMES / 6)); await P.settleWorkers(); read('f' + Math.round(k * FRAMES / 6)); }
  const SW = W.FLYDIY_SIMW;
  // 6 STAND-PROBE (WS-768 part 1): the worker's probe asked { stand: true } answers its counts; asked without it, nothing (off by default)
  if (SW && !RACE) {
    const ask = async opts => { SW.probe([], 0, 'stand', opts); await P.settleWorkers(); await P.frames(2); await P.settleWorkers(); const m = SW.state().probe; return m && m.facts ? { got: true, stand: m.facts.stand, split: m.facts.split } : { got: false }; };
    R.standOn = await ask({ stand: true }); R.standOff = await ask(undefined);
    // 7 STEP-SPLIT: on, 120 frames, read, off, then unasked
    R.splitOn = await ask({ split: 'on' }); await P.frames(120); await P.settleWorkers();
    R.splitRead = await ask({ split: 'read' }); R.splitOff = await ask({ split: 'off' }); R.splitAfter = await ask(undefined);
    // 8 WS-821: the rig's clock (this page is one: navigator.webdriver, the worker in lockstep) gives no dilation - NaN from the worker's
    // snapshot, null from the page's pace (it read 1.000, taken for 100 % physics)
    { const p = SW.perf(), PC = W.FLYDIY_PACE; R.dil = { worker: String(p.dil), live: p.live, page: PC ? String(PC.dilation) : 'no FLYDIY_PACE', legacy: PC ? PC.state().legacy : null, mode: SW.state().mode }; }
  }
  if (SW) { const t = SW.state(); R.simw = { phase: t.phase, reason: t.reason, live: t.flight && t.flight.live, inline: t.flight && t.flight.inline, flights: t.flights, strays: t.strays, staleReady: t.staleReady || 0, dead: t.dead }; }
  R.errors = P.errors.filter(e => !/impostor bake/.test(e)).slice(0, 20);
  fs.writeFileSync(out, JSON.stringify(R));
  P.close();
}

function run(race) {
  const out = path.join(os.tmpdir(), 'simworker_float_' + process.pid + (race ? '_race' : '') + '.json');
  const r = spawnSync(process.execPath, ['--max-old-space-size=6144', __filename, '--child', '--out=' + out, '--build=' + BUILD, '--start=' + START, '--frames=' + FRAMES].concat(race ? ['--race'] : []),
    { stdio: ['ignore', 'inherit', 'inherit'], timeout: 40 * 60 * 1000 });
  let R = null; try { R = JSON.parse(fs.readFileSync(out, 'utf8')); fs.unlinkSync(out); } catch (e) {}
  return R || { fatal: 'the page run left no record (exit ' + r.status + (r.error ? ', ' + r.error.message : '') + ')' };
}
let fails = 0;
const v = (ok, line) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + line); };
const f2 = x => (typeof x === 'number' && isFinite(x)) ? x.toFixed(2) : String(x);
function main() {
  // the user's start as it runs (one process), then THE RACE FORCED (a second process: the readies crossed)
  for (const race of (argv.includes('--race-only') ? [true] : argv.includes('--plain-only') ? [false] : [false, true])) {
    console.log('== ' + (race ? 'THE RACE FORCED: the first init\'s ready held until a second flight began (Restart), then both released in order' : 'THE START AS THE USER FLIES IT'));
    report(run(race), race);
  }
  standMutant();
  console.log('GATE SIMWORKER-FLOAT: ' + (fails ? 'FAIL' : 'PASS'));
  process.exit(fails ? 1 : 0);
}
function report(R, race) {
  if (R.fatal) { v(false, R.fatal); return; }
  console.log(R.build + ' at ' + R.start + ' (go ' + R.go + '); the worker: ' + JSON.stringify(R.simw) + (race ? '; held ' + R.heldBefore + ' -> ' + R.held + ' messages, flights ' + R.flightsBefore + ' -> ' + R.flightsAfter : ''));
  for (const q of R.reads) console.log('  ' + q.tag + ': t ' + f2(q.t) + ' ' + q.phase + ', cgPos ' + q.cg.map(f2).join(',') + ', the drawn nodes\' CG ' + q.cgP.map(f2).join(',') + ', gap ' + f2(q.gap) + ' m');
  const S = R.simw || {}, last = R.reads[R.reads.length - 1], first = R.reads[0];
  v(R.go === 'ok' && !!S.live && !S.inline && !S.strays && !S.dead, '1 WORKER: the flight is the worker\'s - live ' + S.live + ', inline ' + JSON.stringify(S.inline || null) + ', strays ' + S.strays);
  const dt = last.t - first.t, want = 0.9 * FRAMES / 60;
  v(dt >= want, '2 TIME: the page\'s sim.t ran ' + f2(dt) + ' s over ' + FRAMES + ' frames (>= ' + f2(want) + ')');
  const worst = Math.max(...R.reads.map(q => q.gap));
  v(worst <= 0.5, '3 MIRROR: the page\'s cgPos is the drawn pose\'s CG - the worst gap ' + f2(worst) + ' m over ' + R.reads.length + ' reads (<= 0.5)');
  const moved = Math.hypot(last.cgP[0] - first.cgP[0], last.cgP[2] - first.cgP[2]);
  v(moved > 5, '4 RUN: the aeroplane moved ' + f2(moved) + ' m (> 5: the reads are of a flight, not of the start twice)');
  console.log('  (superseded readies refused: ' + (S.staleReady || 0) + '; flights begun: ' + S.flights + ')');
  if (race) v(R.held > R.heldBefore && R.flightsAfter > R.flightsBefore && (S.staleReady || 0) >= 1,
    '5 RACE: the crossing happened and the stale ready was refused - ' + R.held + ' messages held over ' + R.flightsBefore + ' -> ' + R.flightsAfter + ' flights, ' + (S.staleReady || 0) + ' refused (>= 1)');
  if (!race) {
    const A = R.standOn && R.standOn.stand, B = R.standOff;
    v(!!(A && A.steps > 0 && typeof A.obstN === 'number' && A.dmg && typeof A.dmg.armedN === 'number' && A.memo && Array.isArray(A.obstacles)),
      '6a STAND-PROBE: the worker\'s probe with { stand: true } answers its counts - ' + (A ? 'steps ' + A.steps + ', obstN ' + A.obstN + ', armedN ' + (A.dmg && A.dmg.armedN) + ', ' + (A.obstacles || []).length + ' obstacles within 25 m (' + (A.obstacles || []).map(o => o.tag + ' ' + o.d + ' m').slice(0, 4).join(', ') + '), trunks ' + A.trunks25 : JSON.stringify(R.standOn)));
    v(!!(B && B.got && B.stand === null), '6b STAND-PROBE OFF BY DEFAULT: the probe without it answers stand ' + JSON.stringify(B && B.stand));
    const SR = R.splitRead && R.splitRead.split, num = x => typeof x === 'number' && isFinite(x) && x >= 0;
    v(!!(R.splitOn && R.splitOn.split && R.splitOn.split.on && SR && SR.n > 0 && ['due', 'pilot', 'sim', 'day'].every(k => num(SR[k])) && SR.sim > 0 && SR.snaps > 0 && num(SR.snap)),
      '7a STEP-SPLIT: asked on, then read after 120 frames, the worker answers the step\'s parts - ' + (SR ? SR.n + ' steps, ms a step (median): commands ' + SR.due + ', pilot ' + SR.pilot + ', sim.step ' + SR.sim + ', day ' + SR.day + '; snapshot ' + SR.snap + ' over ' + SR.snaps : JSON.stringify(R.splitRead)));
    v(!!(B && B.split === null && R.splitOff && R.splitOff.split && R.splitOff.split.on === false && R.splitAfter && R.splitAfter.got && R.splitAfter.split === null),
      '7b STEP-SPLIT OFF BY DEFAULT: unasked split ' + JSON.stringify(B && B.split) + ', asked off ' + JSON.stringify(R.splitOff && R.splitOff.split) + ', then unasked ' + JSON.stringify(R.splitAfter && R.splitAfter.split));
    const DL = R.dil;
    v(!!(DL && DL.legacy === true && DL.mode === 'lockstep' && DL.live && DL.worker === 'NaN' && DL.page === 'null'), '8 WS-821 NO DILATION ON A RIG CLOCK: legacy ' + (DL && DL.legacy) + ', the worker ' + (DL && DL.mode) + ' (live ' + (DL && DL.live) + '): its dil ' + (DL && DL.worker) + ', the page\'s ' + (DL && DL.page) + ' (NaN / null wanted: it read 1.000)');
  }
  if (R.errors.length) console.log('  page errors: ' + R.errors.slice(0, 5).join(' | '));
}
// 6c THE MUTANT (A0 28 Dec): sim_host.js with the counter ON BY DEFAULT (its opts.stand guard taken out) must answer a probe asked
// without it - the condition 6b reads is the one this source holds. In node, the file's own simHostProbe, a bare world and host.
function standMutant() {
  const Module = require('module');
  const file = path.join(ROOT, 'src', 'viewer', 'sim_host.js'), src = fs.readFileSync(file, 'utf8');
  const G = 'stand: opts && opts.stand && H && H.sim ? simHostStand(world, H) : null,';
  const load = text => { const m = new Module(file, null); m.filename = file; m.paths = Module._nodeModulePaths(path.dirname(file)); m._compile(text, file); return m.exports.simHostProbe; };
  const H = { sim: { out: { obstN: 0, tkPairs: 0 }, p: [0, 0, 0], ctl: {} }, steps: 1, started: true }, W0 = {};
  if (!src.includes(G)) { v(false, '6c STAND-PROBE MUTANT: the guard line is not in sim_host.js (' + G + ')'); return; }
  const live = load(src), mut = load(src.replace(G, 'stand: H && H.sim ? simHostStand(world, H) : null,'));
  const a = live(W0, [], 0, H, undefined).stand, b = live(W0, [], 0, H, { stand: true }).stand, c = mut(W0, [], 0, H, undefined).stand;
  v(a === null && !!b && !!c, '6c STAND-PROBE MUTANT: this source answers stand ' + (a === null ? 'null' : 'SET') + ' unasked and ' + (b ? 'its counts' : 'NOTHING') + ' asked; on by default it answers ' + (c ? 'its counts unasked - 6b would be red' : 'NOTHING (the mutant is not live)'));
  // 7c: the split's guard taken out
  const GS = 'split: opts && opts.split && H ? simHostSplit(H, opts.split) : null,';
  if (!src.includes(GS)) { v(false, '7c STEP-SPLIT MUTANT: the guard line is not in sim_host.js (' + GS + ')'); return; }
  const mutS = load(src.replace(GS, 'split: H ? simHostSplit(H, opts && opts.split) : null,'));
  const H2 = { sim: H.sim, steps: 1, started: true, split: null }, sa = live(W0, [], 0, H2, undefined).split, hostA = H2.split;
  const sb = live(W0, [], 0, H2, { split: 'on' }).split, sc = mutS(W0, [], 0, { sim: H.sim, steps: 1, started: true, split: null }, undefined).split;
  v(sa === null && hostA === null && !!(sb && sb.on) && sc !== null, '7c STEP-SPLIT MUTANT: this source answers split ' + JSON.stringify(sa) + ' unasked (the host\'s tally ' + JSON.stringify(hostA) + ') and ' + JSON.stringify(sb) + ' asked on; with its guard out it answers ' + (sc !== null ? JSON.stringify(sc).slice(0, 60) + ' unasked - 7b would be red' : 'null (the mutant is not live)'));
}

if (argv.includes('--child')) child().catch(e => { console.error(e && e.stack || e); process.exit(3); });
else main();
