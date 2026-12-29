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
//   node tools/parked_feet.js --write [--from feet.json]
//                                             # REWRITE 25_airfield.js's GP_PARKED_FOOT block from the cards (or from a
//                                             # --json file written by an earlier run, e.g. a cloud worker's: no load then),
//                                             # keyed 'list:<n>' (the card's id: list rows are only ever added); prints every
//                                             # row added, dropped and changed. The one command when a card joins or leaves
//                                             # the default list (GATE TAXICLEAR 1 names it when the table and the list part)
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
// --write: GP_PARKED_FOOT's block in 25_airfield.js, re-made from `feet` ({ 'list:<n>': [half, fwd, aft] }), four rows a line
// in the list's id order; the comment above the block and everything else in the file untouched. Returns the changes.
const AIRFIELD = path.join(ROOT, 'src', 'core', '25_airfield.js');
function writeTable(feet) {
  const src = fs.readFileSync(AIRFIELD, 'utf8');
  const m = src.match(/const GP_PARKED_FOOT = \{\n([\s\S]*?)\n\};\n/);
  if (!m) throw new Error('GP_PARKED_FOOT block not found in ' + AIRFIELD);
  const old = {};
  for (const r of m[1].matchAll(/'(list:\d+)': \[([^\]]*)\]/g)) old[r[1]] = r[2].split(',').map(Number);
  const keys = Object.keys(feet).sort((a, b) => +a.slice(5) - +b.slice(5));
  const cells = keys.map(k => "'" + k + "': [" + feet[k].map(v => v.toFixed(1)).join(', ') + ']');
  const lines = [];
  for (let i = 0; i < cells.length; i += 4) lines.push('  ' + cells.slice(i, i + 4).join(', ') + ',');
  const out = src.replace(m[0], 'const GP_PARKED_FOOT = {\n' + lines.join('\n') + '\n};\n');
  // every row added / dropped / changed, with the card's name and, for a row that leaves, why (its list row's class or deletion)
  const ROWS = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds', 'lists', 'plane_lists.json'), 'utf8')).planes || [];
  const row = k => ROWS.find(p => p && 'list:' + p.n === k) || {};
  const nm = k => (row(k).name || '?');
  const why = k => { const p = row(k); return !p.n ? 'no list row' : p.deleted ? p.list + ', deleted ' + String(p.deleted).slice(0, 40) : p.rides ? 'rides ' + p.rides : !p.file ? 'no file' : 'class ' + p.list + ', not shown'; };
  const ch = [];
  for (const k of keys) if (!old[k]) ch.push('+ ' + k + ' ' + nm(k) + ': ' + JSON.stringify(feet[k]) + ' (joined the shown set)');
    else if (JSON.stringify(old[k]) !== JSON.stringify(feet[k])) ch.push('~ ' + k + ' ' + nm(k) + ': ' + JSON.stringify(old[k]) + ' -> ' + JSON.stringify(feet[k]));
  for (const k of Object.keys(old)) if (!feet[k]) ch.push('- ' + k + ' ' + nm(k) + ': ' + JSON.stringify(old[k]) + ' (left the shown set: ' + why(k) + ')');
  if (out !== src) fs.writeFileSync(AIRFIELD, out);
  return ch;
}
module.exports = { cards, footOf, writeTable, PLAYER_CLASSES };

if (require.main === module) {
  const list = cards();
  if (process.argv.includes('--rows')) { for (const c of list) console.log(c.n + '\t' + c.name + '\t' + c.file); process.exit(0); }
  const fi = process.argv.indexOf('--from');
  if (process.argv.includes('--write') && fi > 0) {   // from an earlier run's --json: no load here
    const feet = JSON.parse(fs.readFileSync(process.argv[fi + 1], 'utf8'));
    const shown = list.map(c => 'list:' + c.n), have = Object.keys(feet);
    const miss = shown.filter(k => !have.includes(k)), more = have.filter(k => !shown.includes(k));
    if (miss.length || more.length) { console.log('--from does not match the cards the game shows: missing ' + (miss.join(' ') || '-') + '; not shown ' + (more.join(' ') || '-')); process.exit(1); }
    const ch = writeTable(feet);
    console.log(ch.length ? ch.join('\n') : 'no change'); console.log('GP_PARKED_FOOT: ' + have.length + ' rows (' + ch.length + ' changed)');
    process.exit(0);
  }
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
  if (process.argv.includes('--write')) {
    if (bad) { console.log('--write refused: ' + bad + ' card(s) failed to load'); process.exit(1); }
    const ch = writeTable(out);
    console.log(ch.length ? ch.join('\n') : 'no change'); console.log('GP_PARKED_FOOT: ' + Object.keys(out).length + ' rows (' + ch.length + ' changed)');
  }
  process.exit(bad ? 1 : 0);
}
