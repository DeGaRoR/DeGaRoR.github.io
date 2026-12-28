#!/usr/bin/env node
// _floatcg_check.js - GATE FLOATCG (FLOATCG-FIX, A0 25 Dec): A FLOATPLANE'S STATION STANDS STILL.
//
// The float step is stood 12 deg aft of the CG, and the floats' own weight moves that CG. Until 25 Dec the step was
// stood on the CG the PREVIOUS build published, so the station was a fixpoint reached one build at a time - the PC-6 on
// Wiplines (list:58, no saved station) moved its floats by x0.18 of the last move on EVERY plain build (-5.1e-4 m,
// -9.1e-5 ... -9.9e-11 at the tenth: ci-results-d58-diag-1), and GATE DERIVED read the drift as its two modes
// differing. The float layer now stands the step on the fixpoint of its last two (station stood on, station the CG
// measured after it gives) pairs (_cage_float.js floatCgStand; FLOATCG-FIX-2: on the station itself, the one-step rule
// to the bit before a configuration has two pairs - GATE SKIS's twin floatplane stands where it always stood). This holds, on the editor page as the player has it:
//   STILL   the PC-6 on Wiplines, six plain builds: the station (the join's gear.floats x / y) is IDENTICAL, to the
//           bit, from the third build on.
//   RELOAD  that aeroplane saved (GARAGE_SPEC: the save's own settle + commit) and opened again stands where it stood,
//           to the bit, over three builds.
//   HELD    a saved floatplane with its own station (the PA-18 on floats, gear.floats.x in its file) never moves:
//           three builds, the file's station.
//
//   node --max-old-space-size=6144 tools/_floatcg_check.js     -> "GATE FLOATCG: PASS|FAIL"
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const GATE = 'FLOATCG', SETTLE = 1500;
const PC6 = 'builds/candidates/pc6_floats_2026-11-13.json', PA18 = 'builds/pa18_floats_2026-10-23.json';
let fails = 0;
const ok = (c, label) => { if (!c) fails++; console.log((c ? '  ok    ' : '  FAIL  ') + label); };
(async () => {
  const { openPage } = require('./_page_node.js');
  let P = null, W = null, run = null;
  const boot = async wip => {
    if (P) { try { P.close(); } catch (e) {} }
    P = await openPage({ quiet: true, storage: { 'flydiy.wip': wip }, query: 'fleet=0' });
    W = P.win; run = c => vm.runInContext(c, P.ctx);
    await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
    await P.until(() => !!W.CAGE_UI, 60000);
    await P.until(() => false, 6000);
    W.requestAnimationFrame = () => 0;
  };
  // the station as the join exports it, and how the float layer found it
  const station = () => JSON.parse(run('JSON.stringify((() => { const s = window.CAGE_JOIN.export(), f = s && s.gear && s.gear.floats, F = window.CAGE_FLOAT; ' +
    'return { x: f ? f.x : null, y: f ? f.y : null, how: F ? F.cgHow : null }; })())'));
  const builds = async n => { const out = []; for (let i = 0; i < n; i++) { W.CAGE_UI.build(); await P.until(() => false, SETTLE); out.push(station()); } return out; };
  const fmt = L => L.map((s, i) => (i + 1) + ': ' + s.x + ' (' + s.how + ')').join(' | ');
  try {
    console.log('STILL - the PC-6 on Wiplines, six plain builds');
    await boot(fs.readFileSync(path.join(ROOT, PC6), 'utf8'));
    const A = await builds(6);
    console.log('    ' + fmt(A));
    const still = A.slice(2).every(s => typeof s.x === 'number' && s.x === A[2].x && s.y === A[2].y);
    ok(still, 'the station is identical to the bit from the third build on (x ' + A[2].x + ', y ' + A[2].y + ')');
    console.log('RELOAD - saved and opened again');
    run('window.GARAGE_SPEC.settleFloats()');
    await P.until(() => false, SETTLE);
    const saved = JSON.parse(run('JSON.stringify(window.GARAGE_SPEC.get())'));
    const sx = saved && saved.gear && saved.gear.floats ? saved.gear.floats.x : null;
    ok(typeof sx === 'number' && sx === A[5].x, 'the save writes the station that stands (' + sx + ' against ' + A[5].x + ')');
    const card = JSON.parse(fs.readFileSync(path.join(ROOT, PC6), 'utf8')); card.spec = saved;
    await boot(JSON.stringify(card));
    const B = await builds(3);
    console.log('    ' + fmt(B));
    ok(B.every(s => s.x === sx), 'opened again it stands where it stood, three builds');
    console.log('HELD - a saved floatplane with its own station');
    const pa = JSON.parse(fs.readFileSync(path.join(ROOT, PA18), 'utf8')), px = (pa.spec || pa).gear.floats.x;
    await boot(JSON.stringify(pa));
    const C = await builds(3);
    console.log('    ' + fmt(C));
    ok(C.every(s => typeof s.x === 'number' && Math.abs(s.x - px) < 1e-9), 'the PA-18 on floats keeps its file\'s station ' + px + ', three builds');
  } catch (e) { fails++; console.log('  FAIL  threw: ' + String(e && e.stack || e).split('\n').slice(0, 3).join(' | ')); }
  try { if (P) P.close(); } catch (e) {}
  console.log('GATE ' + GATE + ': ' + (fails ? 'FAIL' : 'PASS'));
  process.exit(fails ? 1 : 0);
})();
