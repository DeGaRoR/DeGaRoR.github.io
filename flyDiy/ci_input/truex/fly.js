#!/usr/bin/env node
// ci input truex-1 (not for merging): the user's T-RUEX against the listed card, light (A0 26 Dec): a home circuit (HOME > HOME)
// and a Plateau take-off and landing (HOME > w15 Plateau Wild Strip > HOME), the game's flight as GATE TOUR flies it (the
// worker's host, the game's day, damage ON). Per leg: GATE TOUR's line (lift-off, touchdown sink / speed / run, faults: a prop
// strike, a dent, a member, an excursion...). From flyDiy/: node ci_input/truex/fly.js <old|new>
'use strict';
const fs = require('fs'), path = require('path');
const T = path.join(__dirname, '..', '..', 'tools');
const PT = require(path.join(T, 'pilot_trace.js')); PT.loadPanel();
const C = require(path.join(T, 'flight_core.js')), IN = require(path.join(T, 'island_node.js')), TR = require(path.join(T, '_tour_lib.js'));
const which = process.argv[2] || 'old';
const file = path.join(__dirname, '..', '..', 'builds', which === 'new' ? 'cessna172r_2026-12-26.json' : 'cessna172r_2026-11-08.json');
console.log('T-RUEX ' + which + ': ' + path.basename(file));
for (const order of [['HOME', 'HOME'], ['HOME', 'w15', 'HOME']]) {
  const def = TR.defOf(C, PT, file), TW = TR.tourWorld(C, IN, fs), t0 = Date.now();
  let R;
  try { R = TR.flyTour(C, TW.W, def, order, { game: {}, log: L2 => console.log(TR.fmtLeg(L2)) }); }
  catch (e) { console.log('  THREW ' + order.join(' > ') + ': ' + (e && e.stack || e).toString().slice(0, 400)); continue; }
  console.log('  ' + order.join(' > ') + ': ' + (R.done ? 'DONE' : 'NOT DONE') + ', ' + R.legs.length + ' legs, ' + R.legs.filter(L => L.ok).length + ' ok, fuel left ' + R.fuel + ' L (' + ((Date.now() - t0) / 1000).toFixed(0) + ' s)');
}
console.log('DONE');
