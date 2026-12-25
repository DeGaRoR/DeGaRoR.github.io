#!/usr/bin/env node
// GATE LABEND (LAB-NEAREST-END, A0 22 Dec: the Lab goes to beta testers): ON THE TEST FIELD, IN CALM AIR, THE TAKE-OFF IS FROM
// THE END BESIDE THE PARKING. The Lab's test field (?profile=phone, makeWorld(0, { flat: true })) is HOME alone, 2325 m long
// (the user 22 Dec: "the same length as 13/31"), the apron and the taxiway beside its +x end, the take-off along its heading
// (toward -x) leaving from there with the whole strip ahead. The HP laptop's flight on a "calm" day (0.41 m/s from 131 deg)
// back-taxied the whole strip and took off toward +x: the wind is 3 points a m/s of headwind in the scorer, 6 x hw between the
// two ways, and outweighed the way out's 1 point a kilometre (G772). 43_pilot dirAt's CALM_TO_W: leaving from off the strip
// with the ways out measured, on a strip with twice the run it needs, a wind under 1.5 m/s is not scored.
//
// Each row starts at the stand (the game's start), the wind constant at every height, and flies until the climb:
//   a  the take-off way: toward -x (from the end beside the parking) or toward +x (from the far end)
//   b  the roll starts at that end: within 400 m of the +x end, or within 400 m of the far one
//   c  it climbs away: CLIMB within the time, no crash
// The rows: the Cub calm, 1.0 m/s down the strip from the +x end (the old pilot's far end), 1.4 m/s at 45 deg, 3.0 m/s from
// the +x end (the into-wind far end, as before) and 1.6 m/s (just past the threshold: the wind's say from 1.5 up); the C172
// (a tricycle) at 1.0 m/s.
//
//   node tools/_labend_check.js            the gate
//   node tools/_labend_check.js --table    the rows only, no verdict (FLYDIY_CORE=<an older core> for the before column)
//   node tools/_labend_check.js --only=k   one row (its key: cub:calm, cub:1.0, cub:1.4d, cub:3.0, cub:1.6, c172:1.0)
'use strict';
const path = require('path');
const T = __dirname;
const L = require(path.join(T, '_treecrash_lib.js')), LB = require(path.join(T, '_load_build.js'));
const C = L.core();
const SH = require(path.join(T, '..', 'src', 'viewer', 'sim_host.js'));
const TABLE = process.argv.includes('--table');
const only = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7);
const FILES = { cub: 'builds/cub_2026-09-20_corrected.json', c172: 'builds/cessna172r_2026-11-08.json' };
// [key, card, wind [x, z] (where the air goes, m/s), the way expected: -1 toward -x (the near end), +1 toward +x (the far end)]
const ROWS = [['cub:calm', 'cub', [0, 0], -1], ['cub:1.0', 'cub', [-1.0, 0], -1], ['cub:1.4d', 'cub', [-0.99, -0.99], -1],
  ['cub:3.0', 'cub', [-3.0, 0], 1], ['cub:1.6', 'cub', [-1.6, 0], 1], ['c172:1.0', 'c172', [-1.0, 0], -1]];

function fly(card, wind) {
  const spec = LB.loadBuild(FILES[card]).spec;
  const def0 = C.buildGen(C.genMigrateSpec(spec));
  const def = Object.assign({}, def0, { params: Object.assign({}, def0.params, { damage: false }), cert: null });
  const W = C.makeWorld(0, { flat: true });
  W.wind = () => [wind[0], 0, wind[1]];
  const sim = C.makeSim(def, W);
  const H = SH.makeSimHost(C, { keepSim: { def, sim }, day: false, world: {}, place: { from: 'HOME', stand: true } }, W);
  H.queueCmd({ cmd: 'start' });
  const HOME = W.aerodromes.find(a => a.id === 'HOME'), xE = HOME.x + HOME.len / 2, xW = HOME.x - HOME.len / 2;
  let rollX = null, tLift = null, dir = null, why = null, taxiM = 0, last = sim.cgPos().slice(), ph = '';
  const maxSteps = 900 * 60;
  while (H.steps < maxSteps && !H.diverged()) {
    H.step();
    const p = H.ap.phase, c = sim.cgPos();
    if (p === 'TAXI' || p === 'LINEUP' || p === 'HOLD' || p === 'DEPART' || p === 'STOP') taxiM += Math.hypot(c[0] - last[0], c[2] - last[2]);
    last = c.slice();
    if (dir === null && H.ap.takeoffDir) { dir = H.ap.takeoffDir.slice(); why = H.ap.dirWhy || null; }
    if (p !== ph) { if (p === 'ROLL' && rollX === null) rollX = c[0]; if (p === 'LIFTOFF' && tLift === null) tLift = H.ap.t; ph = p; }
    if (p === 'CLIMB' || p === 'STOPPED') break;
    if (sim.damage && sim.damage().crashed) break;
  }
  const D = sim.damage ? sim.damage() : null;
  const td = H.ap.takeoffDir || dir;
  return { way: td ? (td[0] < 0 ? -1 : 1) : 0, why: H.ap.dirWhy || why, rollX, fromE: rollX == null ? null : xE - rollX, fromW: rollX == null ? null : rollX - xW,
           tLift: tLift == null ? null : Math.round(tLift), taxiM: Math.round(taxiM), backCut: H.ap.backCut || 0, phase: H.ap.phase, crashed: !!(D && D.crashed), xE, xW };
}

let bad = 0;
const check = (ok, what, detail) => { if (!ok) bad++; console.log((ok ? '  ok   ' : '  FAIL ') + what + (detail ? '  (' + detail + ')' : '')); };
console.log('GATE LABEND: the Lab test field, the take-off way from the stand' + (TABLE ? ' (table only)' : ''));
for (const [key, card, wind, want] of ROWS) {
  if (only && only !== key) continue;
  const t0 = Date.now(), r = fly(card, wind);
  const wl = Math.hypot(wind[0], wind[1]).toFixed(1) + ' m/s';
  console.log('  ' + key + ': wind ' + wl + ' -> toward ' + (r.way < 0 ? '-x (near end)' : r.way > 0 ? '+x (far end)' : '?') + ', roll from x ' + (r.rollX == null ? '-' : r.rollX.toFixed(0)) +
    ', taxi ' + r.taxiM + ' m (turn ' + r.backCut + ' m in), lift-off at ' + r.tLift + ' s, ' + r.phase + (r.crashed ? ' CRASHED' : '') + ' [' + (r.why || '') + '] (' + ((Date.now() - t0) / 1000).toFixed(0) + ' s wall)');
  if (TABLE) continue;
  check(r.way === want, key + ' a: the take-off toward ' + (want < 0 ? '-x, from the end beside the parking' : '+x, into the wind from the far end'));
  // (LAB-BACKTRACK, fix 2: into the wind the turn-round comes in - the run ahead of the roll at least 750 m (twice the need
  // and 800 m at the hold), the lane's turn at least 200 m short of the far end; not the whole 2.3 km)
  const ahead = r.rollX == null ? null : (want < 0 ? r.rollX - r.xW : r.xE - r.rollX);
  const startOk = r.rollX != null && (want < 0 ? r.fromE <= 400 : r.backCut >= 200 && ahead >= 750);
  check(startOk, key + ' b: the roll starts ' + (want < 0 ? 'at the end beside the parking' : 'short of the far end, the run ahead to spare'),
    r.rollX == null ? 'no roll' : (want < 0 ? r.fromE.toFixed(0) + ' m from the +x end' : r.fromW.toFixed(0) + ' m from the far end, ' + ahead.toFixed(0) + ' m ahead, turn ' + r.backCut + ' m in'));
  check(r.phase === 'CLIMB' && !r.crashed, key + ' c: it climbs away', r.phase + (r.crashed ? ', crashed' : ''));
}
if (!TABLE) { console.log('GATE LABEND: ' + (bad === 0 ? 'PASS' : 'FAIL')); process.exitCode = bad === 0 ? 0 : 1; }
