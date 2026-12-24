#!/usr/bin/env node
// parked_feet.js (ARCHETYPES RETIRED, T2, * World 24 Dec 2026) - the parked footprint of every DEFAULT-LIST card, from the
// card's own nodes AS THE GAME LOADS IT (tools/_load_build.js loadBuild: the page's load door, join and energy write-back),
// in GP_PARKED_FOOT's frame and rounding (25_airfield.js): [half-span, nose + 0.3 m of propeller ahead of the mount, tail
// behind it], metres, each rounded UP to 0.1. The cards are the rows the normal game shows with a file: the official list
// (builds/lists/official_planes.json) plus every row of the player's classes (garage.js PLAYER_CLASSES), never one that is
// deleted or rides another branch.
//
//   node tools/parked_feet.js                 # print the table (one row a card) and the envelope
//   node tools/parked_feet.js --json out.json # also write { 'list:<n>': [half, fwd, aft] } there
//   node tools/parked_feet.js --rows          # just the card list (no load)
//
// GATE TAXICLEAR row 1 holds 25_airfield.js's table against the same numbers (tools/_taxiclear_check.js), so this is the
// tool that writes it and the gate is the one that keeps it true.
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname, ROOT = path.join(T, '..');
const PLAYER_CLASSES = ['reproduction', 'story', 'original', 'wip', 'boatlab'];

// the cards: [{ n, name, file }], in the list's order
function cards() {
  const L = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds', 'lists', 'plane_lists.json'), 'utf8')).planes || [];
  const O = (JSON.parse(fs.readFileSync(path.join(ROOT, 'builds', 'lists', 'official_planes.json'), 'utf8')).rows || []).map(Number);
  return L.filter(p => p && !p.deleted && !p.rides && p.file && (O.includes(p.n) || PLAYER_CLASSES.includes(p.list)))
    .map(p => ({ n: p.n, name: p.name, file: p.file }));
}
// a loaded spec's footprint (GP_PARKED_FOOT's rule: the nodes' plan extent, +0.3 m of propeller ahead), rounded up
const up = v => Math.ceil(v * 10 - 1e-9) / 10;
function footOf(C, spec) {
  const def = C.buildGen(spec);
  let x0 = Infinity, x1 = -Infinity, zm = 0;
  for (const nd of def.nodes) { x0 = Math.min(x0, nd.p[0]); x1 = Math.max(x1, nd.p[0]); zm = Math.max(zm, Math.abs(nd.p[2])); }
  return { raw: [zm, -x0 + 0.3, x1], foot: [up(zm), up(-x0 + 0.3), up(x1)] };
}
module.exports = { cards, footOf, PLAYER_CLASSES };

if (require.main === module) {
  const list = cards();
  if (process.argv.includes('--rows')) { for (const c of list) console.log(c.n + '\t' + c.name + '\t' + c.file); process.exit(0); }
  const PT = require(path.join(T, 'pilot_trace.js'));
  PT.loadPanel();
  const C = require(path.join(T, 'flight_core.js'));
  const LB = require(path.join(T, '_load_build.js'));
  const out = {}, env = [0, 0, 0];
  let bad = 0;
  for (const c of list) {
    let f;
    try { f = footOf(C, LB.loadBuild(c.file).spec); }
    catch (e) { bad++; console.log('list:' + c.n + '\t' + c.name + '\tFAILED ' + (e && e.message || e).slice(0, 200)); continue; }
    out['list:' + c.n] = f.foot;
    for (let a = 0; a < 3; a++) env[a] = Math.max(env[a], f.foot[a]);
    console.log('list:' + c.n + '\t' + JSON.stringify(f.foot) + '\t(' + f.raw.map(v => v.toFixed(3)).join(' / ') + ')\t' + c.name);
  }
  console.log('cards ' + Object.keys(out).length + ' of ' + list.length + (bad ? ', ' + bad + ' FAILED' : '') + '; envelope ' + JSON.stringify(env));
  const j = process.argv.indexOf('--json');
  if (j > 0 && process.argv[j + 1]) fs.writeFileSync(process.argv[j + 1], JSON.stringify(out, null, 1) + '\n');
  process.exit(bad ? 1 : 0);
}
