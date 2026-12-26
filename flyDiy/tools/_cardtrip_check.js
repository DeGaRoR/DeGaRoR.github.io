#!/usr/bin/env node
// GATE CARDTRIP - OPENING A FILE CHANGES NO ROW OF THE PLAYER'S WITHOUT A WORD, AND SAVING IT AGAIN CHANGES NOTHING (CARD
// CONTRACT C4, WS-464, 25 Dec; flydiy-notes/plans/CARD-CONTRACT-2026-12-22.md section 8.1). The row-by-row trace
// (tools/cardtrip_trace.js, 25 Dec) found 76 of the 84 current-format plane files moving something on their first load and
// the import banner naming none of it: a flap span cut from 0.54 to 0.41, seats 65 cm further aft, an all-moving tailplane
// flown as a fixed one. The rule (A0, 25 Dec): a player's own row is KEPT, or NAMED on the banner. Nothing here asks the load
// to change what it does - every plane flies as it flew.
//
// For every plane file of the plane list and the validated set (a row whose file rides another branch is skipped, named):
//   f  the file's spec through the game's file door (cardRead);  A  the aeroplane the garage then holds (the page's own chain,
//   tools/_load_build.js);  B  the same chain on A's own backup file (cardExport + cardText, what the button writes).
// THE CHECKS:
//   1. every row that moved from f to A is one of: the same number (10 significant digits; '_' keys and nulls aside: the
//      builder's own tolerance, 66_gen_cert.js genSizeTidy), a format migration, a row at its default left out, a row renamed
//      or lifted, a MEASURED row (below, each with its reason) - or it is on the banner (cardDrift). Anything else is RED;
//   2. A and B are the same aeroplane, value for value;
//   3. the door resets no value of a real file, the cage's rows checked against the editor's own defaults (plan 8.9);
//   4. a banner stays short: a file whose figures and drawing disagree says so in ONE line, never row by row.
//
//   node tools/_cardtrip_check.js [--shard=i/N] [--only=<regex>] [--selftest]   -> "GATE CARDTRIP: PASS|FAIL"
//   --selftest: on two real files, a silenced banner, a cage row and a loading row moved in silence, and a second trip that
//   differs must each go red.
// (~22 s a file, two loads through the page's chain; the first is cached by content and shared with the other gates.)
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname, ROOT = path.join(T, '..');
const C = require('./flight_core.js');
const LB = require('./_load_build.js');
const G = require('./_cage_gen.js');
const SHD = require('./_shard.js');
const SELF = process.argv.includes('--selftest');
const ONLY = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7) || null;
let fails = 0;
const ok = (c, label) => { console.log((c ? '  ok     ' : '  FAIL   ') + label); if (!c) fails++; return !!c; };
const clone = o => JSON.parse(JSON.stringify(o));

// ---- THE ROWS THE DRAWING OWNS: the join measures them off the drawn aeroplane, the energy layer fits the tanks to their
// bay. Written here on its own (not read from cardDrift): the banner's list and this one must cover every move between them
const MEASURED = [
  [/^tail\.(?!ctl$)/, 'the fin and the tailplane, measured off the drawing'],
  [/^controls\.(rudder|elevator)\.chord$/, 'the control surfaces, measured off the drawing'],
  [/^fuselage\.(?!material$|covering$)/, 'the body\'s sections, stations and shape'],
  [/^cabin\.(glazing|glazedM2|len|h|halfW|noseGap|seatsKg)(\[|$)/, 'the cabin\'s size and glass'],
  [/^engines\[\d+\]\.(x|y|custom\.mass)$/, 'where the engine is drawn, and its weight as its rows make it'],
  [/^gear\.(x|y|track|wheelR|twR|twX|twY|legFair|twLegFair|floats\..*)$/, 'the wheels, legs and floats where they are drawn'],
  [/^wings\[\d+\]\.(xLE|yRoot|cuts(\[\d+\])?|place\.d[xy])$/, 'where the wing stands: the nudge is inside the measured station (_cage_join.js G295)'],
  [/^cooling\./, 'the cowl\'s openings, measured'],
  [/^systems\.noRoom(\[|$)/, 'the instruments the panel has no room for: a verdict'],
  [/^energy\.vessels\[\d+\]\.(along|lv|form|dims(\..*)?|capacity)$/, 'the tanks fitted to their bay (the fuel itself is named)'],
  [/^bracing\.struts$/, 'the struts counted off the drawing'],
];
// the rows that only a file whose two halves disagree may move: covered by its one line (moved[].text)
const TWO = /^(wings\[\d+\]\.(span|chord|taper|dihedral|dihedralOut|crankAt|crankX|crankChord|tipX|tip|tipShape|centre|position|incidence|washout|naca)|prop\.(D|blades)|engines\[\d+\]\.(type|mount)|gear\.(type|fairing|twFairing|suspension|twMode)|bracing\.type|controls\.(flap\.type|aileron\.span)|cabin\.(seating|seats|seatsX(\[\d+\])?|pilots|pax|occupied(\[\d+\])?)|fuselage\.(material|covering)|tail\.ctl|fuel\.(litres|tank))$/;
// [the row, the banner's entry that speaks for it (null: its own path), the move too small to say]
const NAMED = [[/^cabin\.seatsX(\[\d+\])?$/, 'cabin.seatsX', 0.05], [/^fuel\.litres$/, null, 0.5], [/^cabin\.(pilots|pax)$/, null, 0],
  [/^cabin\.occupied\[\d+\]$/, 'cabin.pilots', 0], [/^gear\.(suspension|twMode)$/, null, 0], [/^gear\.twOleo(\.|$)/, 'gear.twMode', 0],
  [/^tail\.ctl$/, null, 0], [/^fuselage\.(material|covering)$/, null, 0], [/^wings\[\d+\]\.(span|chord|taper)$/, 'spec', 'rel']];
// cage rows: the cowl's read-outs, and the retired rows with where they went
const COWL_READOUT = /^(eu\d+r?_)?cw_(aftW|aftH|waist|sqAftTop|sqAftBot|cowlLen|taperW|taperH)$/;
const RETIRED = { seatPitch: 'the bays are the pitch (G180)', dum2On: 'the sections\' occupancy (G180)', copWho: 'cabWho (G3700)' };

const n10 = v => (typeof v === 'number' && isFinite(v) ? +v.toPrecision(10) : v);
function flat(o, pre, out) {
  out = out || {};
  if (Array.isArray(o)) o.forEach((v, i) => flat(v, pre + '[' + i + ']', out));
  else if (o && typeof o === 'object') { for (const k of Object.keys(o)) if (k[0] !== '_') flat(o[k], pre ? pre + '.' + k : k, out); }
  else if (o !== null && o !== undefined) out[pre] = n10(o);
  return out;
}
const same = (a, b, rel) => a === b || (typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) <= Math.max(1e-9, (rel || 1e-6) * Math.max(Math.abs(a), Math.abs(b)))) ||
  (!!a && !!b && typeof a === 'object' && typeof b === 'object' && JSON.stringify(a) === JSON.stringify(b));

// the rows that moved in silence -> [text]. D = the cage's defaults as the page declares them
function silent(f, A, moved, D) {
  const red = [], base = C.genNormaliseSpec(clone(f));
  const on = p => moved.some(m => m.path === p), two = moved.some(m => m.text);
  // the cage
  const fc = f.cage || {}, bc = base.cage || {}, ac = A.cage || {}, AB = G.CAGE_DEFAULT_ABSENT;
  let lifted = null;
  const lift = () => lifted || (lifted = G.cageFromSpec({ cage: clone(fc) }));
  for (const k of Object.keys(fc)) {
    const v = fc[k], a = ac[k];
    if (v == null || k[0] === '_' || k in G.CAGE_VIEW_KEYS || same(v, a) || on('cage.' + k)) continue;
    const say = why => red.push('cage.' + k + ' ' + JSON.stringify(v) + ' -> ' + (a === undefined ? 'gone' : JSON.stringify(a)) + (why ? ' (' + why + ')' : ''));
    if (bc[k] !== undefined && same(bc[k], a)) continue;                              // a format migration wrote it another way
    if (a === undefined) {
      if ((k in AB && +v === AB[k]) || same(v, D[k])) continue;                       // at its default: left out, read back the same
      if (k in RETIRED) continue;
      if (G.CAGE_PILOT_GONE.includes(k)) { if (!ac.fpLegacy || !same(ac.fpLegacy[k], v)) say('not carried in fpLegacy'); continue; }
      const pil = G.CAGE_PILOT_ROWS.find(r => G.CAGE_PILOT_OLD(r) === k);
      if (pil) { const q = ac['pil' + pil] !== undefined ? ac['pil' + pil] : D['pil' + pil]; if (!same(q, v)) say('renamed pil' + pil + ', now ' + JSON.stringify(q)); continue; }
      if (G.CAGE_LEGACY_KEYS.includes(k)) {                                           // the ring rows, lifted into the frames'
        for (const q of G.CAGE_LEGACY_FRAME[k]) { const w = lift()[q], z = ac[q]; if (w != null && !on('cage.' + q) && !same(w, z, 1e-4)) red.push('cage.' + k + ' -> ' + q + ' ' + JSON.stringify(w) + ' -> ' + JSON.stringify(z)); }
        continue;
      }
      say(); continue;
    }
    if (k === 'hgFinish' && !(v >= 0)) continue;                                      // -1: "not chosen": the finish tab's own, read once
    if (k === 'seatLayout' && Math.round(v) === 2 && a === 0) continue;               // the tandem is one abreast with a bay (G180)
    if (k === 'cutParts' && a === 1) continue;                                        // the cut is not a choice (2026-09-14)
    if (COWL_READOUT.test(k) && Math.round(+ac.fitNose || 0) > 0) continue;           // a fitted cowl's rows READ the firewall
    say();
  }
  // everything else
  const F = flat(Object.assign({}, f, { cage: null }), ''), B = flat(Object.assign({}, base, { cage: null }), ''), Z = flat(Object.assign({}, A, { cage: null }), '');
  for (const p of Object.keys(F)) {
    const v = F[p], a = Z[p];
    if (p === 'v' || same(v, a, 1e-9) || (p in B && same(B[p], a, 1e-9))) continue;
    if (MEASURED.some(([re]) => re.test(p))) continue;
    const N = NAMED.find(([re]) => re.test(p));
    if (N && (on(N[1] || p) || (typeof v === 'number' && typeof a === 'number' && (N[2] === 'rel' ? same(v, a, 0.02) : N[2] && Math.abs(v - a) < N[2])))) continue;
    if (N && N[1] === 'cabin.seatsX' && a === undefined && A.cabin && Array.isArray(A.cabin.seatsX) && A.cabin.seatsX.length < f.cabin.seatsX.length && A.cabin.seats === A.cabin.seatsX.length) continue;   // (one station a drawn seat: the list is as long as they are)
    if (two && TWO.test(p)) continue;
    if (p === 'gear.twSwivel' && A.gear && A.gear.twMode === 'lock') continue;        // the old spelling of the lockable tail wheel
    if (p === 'bracing.interplane' && !(Array.isArray(f.wings) && f.wings.length > 1)) continue;   // one wing has no interplane strut
    red.push(p + ' ' + JSON.stringify(v) + ' -> ' + (a === undefined ? 'gone' : JSON.stringify(a)));
  }
  return red;
}
const tripOf = (A, B) => { const x = flat(A, ''), y = flat(B, ''), out = [];
  for (const k of new Set(Object.keys(x).concat(Object.keys(y)))) if (!same(x[k], y[k], 1e-9)) out.push(k + ' ' + JSON.stringify(x[k]) + ' -> ' + JSON.stringify(y[k])); return out; };

function files() {
  const L = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds/lists/plane_lists.json'), 'utf8')), set = new Set(), rides = [];
  for (const p of L.planes || []) { if (typeof p.file !== 'string') continue; if (p.rides) rides.push(p.file); else set.add(p.file); }
  for (const k of Object.keys(LB.VALIDATED)) set.add(LB.VALIDATED[k].build);
  return { list: [...set].filter(f => !ONLY || new RegExp(ONLY).test(f)), rides };
}
// one file through both trips
function load(file) {
  const text = fs.readFileSync(path.join(ROOT, file), 'utf8'), env = JSON.parse(text);
  const full = LB.gameSpecFull(env);
  if (!Array.isArray(full.moved)) throw new Error('the load chain gave no banner rows: ' + full.moved);
  const R = C.cardRead(text, { source: 'gate', cage: full.benchD });
  if (!R.ok) throw new Error('refused: ' + R.report.refused);
  return { env, f: R.card.spec, A: full.spec, moved: full.moved, D: full.benchD, report: R.report };
}
function second(X, file) {
  const t = C.cardText(C.cardExport({ name: X.env.name || path.basename(file, '.json'), spec: X.A }, 'backup'));
  if (t.lost.length) throw new Error('the export left out ' + t.lost.join(', '));
  const R = C.cardRead(t.text, { source: 'gate', cage: X.D });
  if (!R.ok) throw new Error('its own backup was refused: ' + R.report.refused);
  if (R.report.adjusted.length) throw new Error('its own backup had values reset: ' + R.report.adjusted.slice(0, 3).map(a => a.path).join(', '));
  return LB.gameSpecFull(JSON.parse(t.text)).spec;
}

const Q = files();
console.log('GATE CARDTRIP' + SHD.tag + ' - ' + Q.list.length + ' plane files, opened, saved and opened again' + (Q.rides.length ? ' (not here yet: ' + Q.rides.join(', ') + ')' : ''));
const said = { silent: [], trip: [], reset: [], long: [], err: [], n: 0, named: 0, two: 0, clean: 0 };
for (const file of Q.list) {
  if (!SHD.take()) continue;
  said.n++;
  try {
    const X = load(file), red = silent(X.f, X.A, X.moved, X.D), trip = tripOf(X.A, second(X, file));
    const lines = C.cardNote(Object.assign({}, X.report, { adjusted: X.moved }));
    if (red.length) said.silent.push(file + ': ' + red.slice(0, 5).join('; ') + (red.length > 5 ? ' and ' + (red.length - 5) + ' more' : ''));
    if (trip.length) said.trip.push(file + ': ' + trip.slice(0, 3).join('; '));
    if (X.report.adjusted.length) said.reset.push(file + ': ' + X.report.adjusted.slice(0, 3).map(a => a.path + ' (' + a.got + ')').join(', '));
    if (X.moved.filter(m => m.text).length > 1 || lines.length > 2 + X.report.unknown.length) said.long.push(file + ': ' + lines.length + ' lines');
    if (X.moved.length) said.named++; else said.clean++;
    if (X.moved.some(m => m.text)) said.two++;
    console.log('  ' + (red.length || trip.length ? 'RED  ' : 'ok   ') + file + (lines.length ? '\n         banner: ' + lines.join('\n                 ') : ''));
    for (const r of red) console.log('         SILENT ' + r);
    for (const r of trip.slice(0, 8)) console.log('         2ND TRIP ' + r);
  } catch (e) { said.err.push(file + ': ' + String(e && e.message || e).slice(0, 200)); console.log('  ERR  ' + file + ': ' + String(e && e.message || e).slice(0, 300)); }
}
ok(said.n > 0 && !said.err.length, 'every file opens, is written and opens again (' + said.n + ')' + (said.err.length ? ': ' + said.err.join('; ') : ''));
ok(!said.silent.length, 'NO SILENT CHANGE: every row the first load moves is noise, measured off the drawing, or named on the banner (' + said.named + ' files with a banner line, ' + said.two + ' of them two descriptions; ' + said.clean + ' with none)' + (said.silent.length ? ': ' + said.silent.length + ' files - ' + said.silent.slice(0, 4).join(' | ') : ''));
ok(!said.trip.length, 'A SAVE IS A FIXED POINT: the backup of what is on the stand opens as the same aeroplane, value for value' + (said.trip.length ? ': ' + said.trip.slice(0, 4).join(' | ') : ''));
ok(!said.reset.length, 'the door resets no value of a real file, the cage\u2019s rows held to the types the editor declares' + (said.reset.length ? ': ' + said.reset.slice(0, 4).join(' | ') : ''));
ok(!said.long.length, 'the banner is short: two halves that disagree are one line, the rows another' + (said.long.length ? ': ' + said.long.join('; ') : ''));

if (SELF && SHD.first) {
  console.log('  SELFTEST');
  const red = (what, bad) => { console.log('    ' + (bad ? 'red (ok) ' : 'GREEN - inert: ') + what); if (!bad) fails++; };
  const a = load('builds/archaeopteryx_2026-11-10.json'), e = load('builds/candidates/electric_trainer.json');
  red('the banner silenced on the glider\u2019s cut flap', silent(a.f, a.A, [], a.D).some(x => /wgFlapSpan/.test(x)));
  red('the two descriptions silenced on the electric trainer', silent(e.f, e.A, [], e.D).some(x => /wings\[0\]\.span/.test(x)));
  { const A = clone(a.A), k = a.f.cage.wgIncidence != null ? 'wgIncidence' : 'wgSpan'; A.cage[k] = (+A.cage[k] || 0) + 1; red('a cage row moved in silence (' + k + ')', silent(a.f, A, a.moved, a.D).some(x => x.includes('cage.' + k + ' '))); }
  { const f = clone(a.f), A = clone(a.A); f.cabin = Object.assign({}, f.cabin, { baggage: 7 }); A.cabin.baggage = 0; red('a loading row moved in silence (the baggage)', silent(f, A, a.moved, a.D).some(x => /cabin\.baggage/.test(x))); }
  { const B = clone(a.A); B.cage.wgSpan = +B.cage.wgSpan + 0.01; red('a second trip that differs by a centimetre of span', tripOf(a.A, B).length === 1); }
}
console.log('GATE CARDTRIP: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);
