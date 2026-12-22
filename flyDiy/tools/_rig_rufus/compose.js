#!/usr/bin/env node
// compose.js - the re-stamped file: the shipped file's own bytes for everything but the plaque and the log, which are the
// game's (restamp.js's game.json). Refuses if the flight row moved (awarded once, never re-flown: 58f5a348 stays) or if
// the game's spec differs from the file's in any key the fingerprint could read (reported, never taken).
//   node compose.js <shipped.json> <game.json> <out.json>
'use strict';
const fs = require('fs');
const [a, b, o] = process.argv.slice(2);
const txt = fs.readFileSync(a, 'utf8'), F = JSON.parse(txt), G = JSON.parse(fs.readFileSync(b, 'utf8'));
const diff = (x, y, p, out) => {
  if (JSON.stringify(x) === JSON.stringify(y)) return out;
  if (x && y && typeof x === 'object' && typeof y === 'object' && !Array.isArray(x)) { for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) diff(x[k], y[k], p + '.' + k, out); return out; }
  out.push(p + ': ' + String(JSON.stringify(x)).slice(0, 80) + ' -> ' + String(JSON.stringify(y)).slice(0, 80)); return out;
};
const sd = diff(F.spec, G.spec, 'spec', []);
console.log('the game\'s spec against the file\'s:', sd.length ? sd.length + ' differences (NOT taken; the file keeps its own)' : 'identical');
for (const l of sd.slice(0, 40)) console.log('  ' + l);
const f0 = F.plaque.results.flight || {}, f1 = (G.plaque && G.plaque.results && G.plaque.results.flight) || {};
if (JSON.stringify(f0) !== JSON.stringify(f1)) { console.log('the flight row moved:'); for (const l of diff(f0, f1, 'flight', [])) console.log('  ' + l); }
if (f1.fp !== f0.fp) { console.log('REFUSED: the flight fingerprint moved (' + f0.fp + ' -> ' + f1.fp + ')'); process.exit(2); }
const N = {}; for (const k of Object.keys(F)) N[k] = (k === 'plaque') ? G.plaque : (k === 'log') ? G.log : F[k];
for (const k of Object.keys(G)) if (!(k in N)) console.log('the game wrote a key the file has not (not taken):', k);
const s0 = F.plaque.results.shake, s1 = G.plaque.results.shake;
console.log('shake:', s0.fps, s0.sv, s0.pv, s0.fp, '->', s1.fps, s1.sv, s1.pv, s1.fp, s1.verdict, 'design', s1.design && s1.design.verdict);
const l0 = F.plaque.results.load || {}, l1 = G.plaque.results.load || {};
console.log('load:', l0.verdict, l0.fp, l0.when, '->', l1.verdict, l1.fp, l1.when, '|', l1.note);
console.log('log: tests', (F.log.tests || []).length, '->', (G.log.tests || []).length, ', flights', (F.log.flights || []).length, '->', (G.log.flights || []).length);
for (const l of diff(F.plaque, G.plaque, 'plaque', []).filter(l => !/^plaque\.results\.(shake|load)\./.test(l)).slice(0, 20)) console.log('  other plaque change: ' + l);
const out = JSON.stringify(N) + (txt.endsWith('\n') ? '\n' : '');
fs.writeFileSync(o, out);
console.log('wrote', o, out.length, 'bytes (was', txt.length + ')');
