#!/usr/bin/env node
// GATE CARDWRITERS - ONE WRITER OF A PLANE FILE (CARD CONTRACT C1, C2, and the export's numbers, plan 8.10; WS-464, 25 Dec;
// flydiy-notes/plans/CARD-CONTRACT-2026-12-22.md). The envelope was written in four places (the garage, a career purchase, the
// story's planes, the editor's bench page), each with its own idea of the version: a file could say v 10 over a spec that said
// 8 - and four hand-made files, whose spec said nothing, skipped their migrators. It is written by src/core/66d_card.js
// cardWrite alone now.
//
// THE CHECKS:
//   1. the source: the tag 'flydiy-build' is written once in what ships (src/, the editor's layers, the pages), in 66d_card.js;
//      a tool that writes one is in the list below with its reason (a new one: call cardWrite, or say why here);
//   2. the four doors call it: garage.js (saves, exports), 76_procure.js, app.js's story, _cage_ui.js's json button;
//   3. what they write: the envelope's version is the spec's own; a plane born here is saved with the keys it always had, in
//      their order (no provenance on a save); a file that leaves carries the card block;
//   4. a number that is not finite never reaches a file as null: its row is left out and named, a list of numbers whole; the
//      save refuses as before (jsonFinite);
//   5. the readers: the import goes through cardRead; the garage's own saves read their version by cardSpecOf.
//
//   node tools/_cardwriters_check.js [--selftest]  -> "GATE CARDWRITERS: PASS|FAIL"
//   --selftest: a second literal in a shipped file, an unlisted tool, an envelope version that is not the spec's, and an export
//   by JSON.stringify must each go red.
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const C = require('./flight_core.js');
const { shelf } = require('./_card_shelf.js');
const SELF = process.argv.includes('--selftest');
const rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const clone = o => JSON.parse(JSON.stringify(o));
let fails = 0;
const ok = (c, label) => { console.log((c ? '  ok     ' : '  FAIL   ') + label); if (!c) fails++; return !!c; };

// ---- 1. the source ---------------------------------------------------------------------------------------------------------
const TAG = /\bwhat['"]?\s*:\s*\\?['"]flydiy-build\\?['"]/;      // (a literal that WRITES the tag; `what === 'flydiy-build'` reads it)
const HOME = 'src/core/66d_card.js';
// the tools that write one of their own (dev rigs: none of them is a player's door)
const TOOLS = {
  'tools/cardtrip_trace.js': 'the second trip\'s envelope, a measurement',
  'tools/crew_cut/bodycg.js': 'a bare spec wrapped for the load chain, in memory', 'tools/crew_cut/dump.js': 'the same',
  'tools/drafting/table.js': 'the drafting table\'s study files (format 8, its reference block beside)',
  'tools/engconfig_fixtures.js': 'the engine-layout fixtures, frozen as written', 'tools/tutorial_cubs.js': 'the tutorial\'s cards, frozen as written',
  'tools/large_hangar_store_shot.js': 'a still\'s seeded storage', 'tools/log_replay.js': 'a flight log\'s build put back',
  'tools/perf/mobile_phone_cdp.js': 'the phone picker\'s test file', 'tools/perf/shader_bill.js': 'a measuring page\'s seeded storage',
  'tools/plane_shot.js': 'a still\'s temporary file', 'tools/thumb_bake.js': 'a still\'s temporary file',
};
function sources() {
  const S = {}, walk = (d, want) => { for (const e of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) {
    const p = d + '/' + e.name;
    if (e.isDirectory()) { if (!/node_modules|fixtures|\.joincache|readers/.test(e.name)) walk(p, want); } else if (want(p)) S[p] = rd(p); } };
  walk('src', p => /\.(js|html)$/.test(p) && !/trees_pack|_pack\.js$/.test(p));
  walk('tools', p => /\.(js|html)$/.test(p) && !/(^|\/)(test_[^/]*|_[^/]*_check|flight_core)\.js$/.test(p) && !/_card_shelf\.js$|_stock_pin\.js$/.test(p));   // (gates build files to test with)
  return S;
}
function scan(S) {
  const red = [];
  for (const f of Object.keys(S)) {
    const lines = S[f].split('\n').filter(l => !/^\s*(\/\/|\*|<!--)/.test(l) && TAG.test(l.replace(/\s\/\/ .*$/, '')));
    if (!lines.length) continue;
    if (f === HOME) { if (lines.length !== 1) red.push(f + ' writes it ' + lines.length + ' times'); continue; }
    if (f in TOOLS) continue;
    red.push(f + ': ' + lines[0].trim().slice(0, 100));
  }
  if (!S[HOME] || !TAG.test(S[HOME])) red.push(HOME + ' does not write the tag');
  for (const f of Object.keys(TOOLS)) if (S[f] === undefined || !TAG.test(S[f])) red.push(f + ' is listed and writes none (take it off the list)');
  return red;
}
console.log('GATE CARDWRITERS - one writer of a plane file');
const SRC = sources();
{ const red = scan(SRC); ok(!red.length, 'the tag is written in one place of what ships, ' + HOME + ' (' + Object.keys(SRC).length + ' files read; ' + Object.keys(TOOLS).length + ' tools listed)' + (red.length ? ': ' + red.slice(0, 5).join('; ') : '')); }

// ---- 2. the doors ------------------------------------------------------------------------------------------------------------
{
  const D = [['src/viewer/garage.js', /const envelope = [^\n]*envJSON\(cardWrite\(\{/, 'the garage\u2019s saves'], ['src/viewer/garage.js', /const takeAway = [^\n]*cardText\(cardExport\(\{/, 'the garage\u2019s exports'],
    ['src/core/76_procure.js', /function procureEnvelope\([^\n]*\n\s*return cardWrite\(\{/, 'a career purchase'], ['src/viewer/app.js', /const stEnvelope = [^\n]*=> cardWrite\(\{/, 'the story\u2019s planes'],
    ['tools/_cage_ui.js', /const buildFile = \(\) => JSON\.stringify\(cardWrite\(/, 'the bench page\u2019s json button']];
  const red = D.filter(([f, re]) => !re.test(rd(f))).map(([, , w]) => w);
  for (const p of ['tools/_cage8.html', 'tools/_weather.html', 'tools/_dmg_scuff.html']) if (!/src="\.\.\/src\/core\/66d_card\.js"/.test(rd(p))) red.push(p + ' loads the json button without its writer');
  ok(!red.length, 'the five doors write through cardWrite, and the bench pages load it' + (red.length ? ': ' + red.join('; ') : ''));
}

// ---- 3. what they write --------------------------------------------------------------------------------------------------------
const CUB = JSON.parse(rd('tools/fixtures/test_copies/_bench_fixture_build.json'));
const verOk = (e, w, red) => { if (e.what !== 'flydiy-build') red.push(w + ': no tag'); if (typeof e.spec.v === 'number' && e.v !== e.spec.v) red.push(w + ': v ' + e.v + ' over a spec of v ' + e.spec.v); if (typeof e.v !== 'number') red.push(w + ': no version'); };
function written() {
  const red = [];
  const S = shelf({});
  S.save('Born here');
  const slot = JSON.parse(S.slot('Born here')), wip = JSON.parse(S.wip());
  verOk(slot, 'a save', red); verOk(wip, 'the autosave', red);
  if (Object.keys(slot).join() !== 'what,v,name,spec,plaque,log' || Object.keys(wip).join() !== 'what,v,name,spec,plaque,log') red.push('a save\u2019s keys: ' + Object.keys(slot).join());
  S.exports.length = 0; S.G.exportFile(); S.G.backupFile();
  if (S.exports.length !== 2) red.push(S.exports.length + ' files for two exports');
  for (const t of S.exports.concat([S.G.json()])) { const e = JSON.parse(t); verOk(e, 'an export', red); if (!e.card || !e.card.id || e.card.format !== C.GEN_SPEC_V) red.push('an export without its provenance'); }
  // a file of an older format, named only by its envelope: the version is what the garage holds, today's
  { const o = clone(CUB); o.v = 8; delete o.spec.v; const T = shelf({}); T.importText(JSON.stringify(o), 'old.json'); const e = JSON.parse(T.wip()); verOk(e, 'an older file saved', red); if (e.v !== C.GEN_SPEC_V) red.push('an older file is saved as v ' + e.v); }
  // a purchase
  for (const sp of [CUB.spec, C.genNormaliseSpec(clone(CUB.spec)), { cage: {} }]) { const e = C.procureEnvelope('Bought', sp, { design: 'cub' }); verOk(e, 'a purchase', red); if (e.plaque !== null || !e.log.factory || e.name !== 'Bought') red.push('a purchase lost its record'); }
  return red;
}
{ const red = written(); ok(!red.length, 'the version written is the spec\u2019s own; a save keeps the keys it always had; a file that leaves says where it was written' + (red.length ? ': ' + red.join('; ') : '')); }

// ---- 4. the numbers -------------------------------------------------------------------------------------------------------------
function numbers(write) {
  const red = [], sp = clone(CUB.spec);
  sp.wings[0].span = NaN; sp.cage.wgSpan = Infinity; sp.cabin = Object.assign({}, sp.cabin, { seatsX: [0.4, NaN] });
  const nulls = o => { let n = 0; JSON.stringify(o, (k, v) => { if (v === null) n++; return v; }); return n; };
  const before = nulls(CUB.spec) - (CUB.spec.cabin && CUB.spec.cabin.seatsX === null ? 1 : 0);
  const out = write({ name: 'x', spec: sp }), e = JSON.parse(out.text);
  if (nulls(e.spec) > before) red.push('a number that is not finite was written as null');
  if ('span' in e.spec.wings[0] || 'wgSpan' in e.spec.cage || 'seatsX' in e.spec.cabin) red.push('its row was written');
  if (['spec.wings[0].span', 'spec.cage.wgSpan', 'spec.cabin.seatsX[1]'].some(p => out.lost.indexOf(p) < 0)) red.push('not named: ' + out.lost.join(', '));
  const R = C.cardRead(out.text, { source: 'gate', build: true });
  if (!R.ok) red.push('the file does not open: ' + R.report.refused);
  return red;
}
{
  const red = numbers(o => C.cardText(C.cardExport(o, 'share')));
  if (C.jsonFinite({ a: NaN }, 'the gate\u2019s record') !== null) red.push('a save with such a number is no longer refused');
  ok(!red.length, 'a number that is not finite is left out of the file and named (a list of numbers whole), never written as null; the save still refuses it' + (red.length ? ': ' + red.join('; ') : ''));
}

// ---- 5. the readers ---------------------------------------------------------------------------------------------------------------
{
  const G = rd('src/viewer/garage.js');
  ok(/const R = \(typeof cardRead === 'function'\) \? cardRead\(String\(r\.result\), \{ source: 'file', build: true, cage: cageRows\(\) \}\)/.test(G) && /spec: \(typeof cardSpecOf === 'function' \? cardSpecOf\(o\) : o\.spec\)/.test(G) && /cardSpecOf\(rawIn\)/.test(rd('tools/_load_build.js')),
     'the import reads through cardRead with the editor\u2019s own row types; the garage\u2019s saves and node\u2019s loader read their version by cardSpecOf');
}

if (SELF) {
  const red = (what, bad) => { console.log('  selftest ' + (bad ? 'red (ok) ' : 'GREEN - inert: ') + what); if (!bad) fails++; };
  red('a second literal in a shipped file', scan(Object.assign({}, SRC, { 'src/viewer/app.js': SRC['src/viewer/app.js'] + "\nconst e = { what: 'flydiy-build', v: 10 };\n" })).length > 0);
  red('a tool that is not on the list', scan(Object.assign({}, SRC, { 'tools/new_rig.js': 'fs.writeFileSync(f, JSON.stringify({ what: "flydiy-build", spec }));' })).length > 0);
  { const r = []; verOk({ what: 'flydiy-build', v: 10, spec: { v: 8 } }, 'x', r); red('an envelope version that is not the spec\u2019s', r.length > 0); }
  red('an export by JSON.stringify', numbers(o => ({ text: JSON.stringify(C.cardExport(o, 'share')), lost: [] })).some(x => /as null/.test(x)));
}
console.log('GATE CARDWRITERS: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);
