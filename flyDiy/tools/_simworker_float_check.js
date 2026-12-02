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
//   4 the CG moved off the start (the run is a run: > 5 m), so 3 is not two copies of the start.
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
  if (R.errors.length) console.log('  page errors: ' + R.errors.slice(0, 5).join(' | '));
}

if (argv.includes('--child')) child().catch(e => { console.error(e && e.stack || e); process.exit(3); });
else main();
