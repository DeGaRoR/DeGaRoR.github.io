#!/usr/bin/env node
// GATE SKIP-AMPHIB - THE AMPHIBIAN'S "SKIP TO LINE-UP" ON LAND, UNDER THE PHYSICS WORKER (WS-188, 12 Dec 2026).
//
//   node tools/_skipamphib_check.js [--build=builds/candidates/superpetrel_V4_2.json] [--land=HOME] [--water=SEA]
//        [--only=land|water]   -> "GATE SKIP-AMPHIB: PASS|FAIL"
//
// Why (WS-188; Codex C2, codex/skip-amphibian 128f41bdf): the Super Petrel - a hull on a retractable tricycle - rolled
// out at HOME on its wheels and the button "Skip to line-up" was hidden: app.js refused every hydro build. C2 lets a
// hydro build skip when it stands on its wheels (app.js skipStartAllowed), never on the water. The worker's half
// (sim_host.js lineup) still refused every hydro build: the page lined the Petrel up, the worker put it on its stand,
// placeCheck saw two aeroplanes and dropped the flight to the page's own physics (slower; the worker's flight lost).
// sim_host.js lineup now takes any start that reaches it - place() has already sent every water start to its lane.
//
// THE PAGE ITSELF IN NODE (tools/_page_node.js), ?simw=1, the harness's Worker shim (a real thread running
// src/viewer/sim_host.js), the Petrel as the working build, the garage's start chooser (FLYDIY_START.go, the user's
// path). Two processes:
//   LAND  at --land: the roll-out, the stand, the taxi begun; the button shown and pressed (its own onclick). Asserted:
//         1 the button is shown and enabled on the stand (the wheels on the ground, the pilot's taxi);
//         2 the skip took: the page's start says skipped, the aeroplane moved off the stand (> 20 m);
//         3 THE WORKER KEPT THE FLIGHT: live, no flight dropped to the page (inline count 0, no reason), placement
//           to the bit (placeOk), no stray page step;
//         4 the flight goes on lined up: the pilot's phase is the hold's or after it, 600 frames later it has run.
//   WATER at --water: the start chooser's water start. Asserted:
//         5 the button stays HIDDEN on the water, and the worker flies it (live, no inline reason).
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const { spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const argv = process.argv.slice(2);
const arg = (k, d) => { const a = argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const BUILD = arg('build', 'builds/candidates/superpetrel_V4_2.json'), LAND = arg('land', 'HOME'), WATER = arg('water', 'SEA');

async function child() {
  const out = arg('out'), CASE = arg('case');
  const { openPage } = require('./_page_node.js');
  const storage = { 'flydiy.wip': fs.readFileSync(path.join(ROOT, BUILD), 'utf8') };
  const R = { case: CASE, build: BUILD, errors: [] };
  const P = await openPage({ quiet: true, storage, query: 'simw=1', workers: /sim_host\.js/ });
  const W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone' && W.FLYDIY_START, 600000);
  let went; W.FLYDIY_START.go({ start: CASE === 'land' ? LAND : WATER }).then(() => { went = 'ok'; }, e => { went = 'ERR ' + (e && e.message); });
  await P.until(() => went !== undefined, 120000);
  R.go = went;
  const flying = () => { const b = W.document.body.classList; return b.contains('mode-fly') && !b.contains('rollShot') && W.BOOT.state === 'gone'; };
  await P.until(flying, 900000);
  const FP = W.FLIGHT_PROBE, RD = FP.renderer();
  RD.render = function () {}; if (RD.shadowMap) RD.shadowMap.render = function () {};
  const s = FP.sim(), btn = W.document.getElementById('bSkip');
  const SWs = () => { const S = W.FLYDIY_SIMW; if (!S) return null; const t = S.state();
    return { phase: t.phase, reason: t.reason, live: !!(t.flight && t.flight.live), flightInline: (t.flight && t.flight.inline) || null, inline: t.inline, flights: t.flights, placeOk: t.placeOk, placeDiff: t.placeDiff, strays: t.strays, dead: t.dead }; };
  const ph = () => FP.ap() && FP.ap().phase;
  // the roll-out's taxi under way (the worker's flight began on the stand)
  for (let i = 0; i < 40 && !(SWs() && SWs().live); i++) { await P.frames(15); await P.settleWorkers(); }
  await P.frames(120); await P.settleWorkers();
  R.before = { simw: SWs(), phase: ph(), hidden: !!(btn && btn.hidden), disabled: !!(btn && btn.disabled), cg: Array.from(s.cgPos()), wheels: s.wheelsOnGround(), hydro: !!s.hydro };
  if (CASE === 'land' && btn && !btn.hidden && !btn.disabled) {
    btn.onclick();
    R.pressed = true;
    for (let i = 0; i < 20; i++) { await P.frames(15); await P.settleWorkers(); }
    R.after = { simw: SWs(), phase: ph(), hidden: !!btn.hidden, disabled: !!btn.disabled, cg: Array.from(s.cgPos()), t: s.t };
    await P.frames(600); await P.settleWorkers();
    R.later = { simw: SWs(), phase: ph(), cg: Array.from(s.cgPos()), t: s.t };
  } else { await P.frames(300); await P.settleWorkers(); R.later = { simw: SWs(), phase: ph(), hidden: !!(btn && btn.hidden), cg: Array.from(s.cgPos()), t: s.t }; }
  R.workers = P.workers();
  R.errors = P.errors.filter(e => !/impostor bake/.test(e)).slice(0, 20);
  fs.writeFileSync(out, JSON.stringify(R));
  P.close();
  process.exit(0);
}

function run(kase) {
  const out = path.join(os.tmpdir(), 'skipamphib_' + process.pid + '_' + kase + '.json');
  const r = spawnSync(process.execPath, ['--max-old-space-size=6144', __filename, '--child', '--case=' + kase, '--out=' + out, '--build=' + BUILD, '--land=' + LAND, '--water=' + WATER],
    { stdio: ['ignore', 'inherit', 'inherit'], timeout: 40 * 60 * 1000 });
  let R = null; try { R = JSON.parse(fs.readFileSync(out, 'utf8')); fs.unlinkSync(out); } catch (e) {}
  return R || { fatal: 'the ' + kase + ' run left no record (exit ' + r.status + (r.signal ? ' ' + r.signal : '') + (r.error ? ', ' + r.error.message : '') + ')' };
}
let fails = 0;
const v = (ok, line) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + line); };
const f1 = x => (typeof x === 'number' && isFinite(x)) ? x.toFixed(1) : String(x);
const TAXIING = ['DEPART', 'TAXI', 'STOP'];   // (app.js SKIP_PHASES less LINEUP: the skip's pilot starts AT the hold)
function land(R) {
  console.log('== LAND: ' + R.build + ' at ' + LAND + ' (go ' + R.go + '), the button pressed on the taxi');
  const b = R.before || {};
  console.log('  before: phase ' + b.phase + ', wheels ' + b.wheels + ', hydro ' + b.hydro + ', button hidden ' + b.hidden + ' disabled ' + b.disabled + '; the worker ' + JSON.stringify(b.simw));
  v(R.go === 'ok' && b.hidden === false && b.disabled === false, '1 SHOWN: the button on the stand - hidden ' + b.hidden + ', disabled ' + b.disabled + ' (phase ' + b.phase + ', ' + b.wheels + ' wheels down)');
  if (!R.pressed) { v(false, '2-4 never pressed (the button was not offered)'); return; }
  const A = R.after, L = R.later, moved = Math.hypot(A.cg[0] - b.cg[0], A.cg[2] - b.cg[2]);
  console.log('  after:  phase ' + A.phase + ', moved ' + f1(moved) + ' m; the worker ' + JSON.stringify(A.simw));
  console.log('  later:  phase ' + L.phase + ', t ' + f1(L.t) + ' s; the worker ' + JSON.stringify(L.simw));
  v(moved > 20, '2 SKIPPED: the aeroplane went from the stand to the line-up, ' + f1(moved) + ' m (> 20)');
  const S = A.simw || {}, S2 = L.simw || {};
  v(S.live && S2.live && !S2.inline && !S2.reason && !S2.flightInline && S.placeOk === true && !S2.strays && !S2.dead,
    '3 WORKER KEPT IT: live ' + S.live + '/' + S2.live + ', flights dropped to the page ' + S2.inline + (S2.reason ? ' (' + S2.reason + ')' : '') + ', placement ' + S.placeOk + (S.placeDiff ? ' (' + S.placeDiff + ')' : '') + ', strays ' + S2.strays);
  const run = Math.hypot(L.cg[0] - A.cg[0], L.cg[2] - A.cg[2]);
  v(!!A.phase && !TAXIING.includes(A.phase) && L.t > A.t + 5, '4 LINED UP: phase ' + A.phase + ' after the skip, ' + L.phase + ' 600 frames on (t ' + f1(A.t) + ' -> ' + f1(L.t) + ' s, ' + f1(run) + ' m)');
}
function water(R) {
  console.log('== WATER: ' + R.build + ' at ' + WATER + ' (go ' + R.go + ')');
  const b = R.before || {}, L = R.later || {}, S = L.simw || {};
  console.log('  phase ' + b.phase + ' -> ' + L.phase + ', wheels ' + b.wheels + ', button hidden ' + b.hidden + '/' + L.hidden + '; the worker ' + JSON.stringify(S));
  v(R.go === 'ok' && b.hidden === true && L.hidden === true && S.live && !S.flightInline && !S.reason,
    '5 WATER: the button hidden on the water (' + b.hidden + ', ' + L.hidden + '), the worker flies it (live ' + S.live + (S.reason ? ', ' + S.reason : '') + ')');
}
function main() {
  const only = arg('only', '');
  for (const k of ['land', 'water']) {
    if (only && only !== k) continue;
    const R = run(k);
    if (R.fatal) { v(false, k + ': ' + R.fatal); continue; }
    (k === 'land' ? land : water)(R);
    if (R.errors && R.errors.length) v(false, k + ' page errors: ' + R.errors.slice(0, 3).join(' | '));
    for (const w of R.workers || []) if (w.errors && w.errors.length) v(false, k + ' worker errors: ' + w.errors.slice(0, 3).join(' | '));
  }
  console.log('GATE SKIP-AMPHIB: ' + (fails ? 'FAIL (' + fails + ')' : 'PASS'));
  process.exit(fails ? 1 : 0);
}

if (argv.includes('--child')) child().catch(e => { console.error(e && e.stack || e); process.exit(3); });
else main();
