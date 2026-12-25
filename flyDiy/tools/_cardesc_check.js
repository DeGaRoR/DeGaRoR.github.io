#!/usr/bin/env node
// GATE CARDESC - A CARD'S TEXT IS TEXT (CARD CONTRACT C6, plan 8.8; WS-464, 25 Dec; flydiy-notes/plans/CARD-CONTRACT-2026-12-22.md).
// A plane file is written by somebody else: its name, its registration, its liveries' names, its reference's figures and
// its logbook are shown in the garage, the Fleet and the plaque. Two places wrote them as markup (the logbook's rows and the
// plaque's values): a logbook row naming its field "<img src=x onerror=...>" ran on the machine that opened it.
//
// THE CHECKS:
//   1. the source of every page file: a line that builds markup and joins a card's text to it (name, reg, slot, label, from,
//      to, outcome, was, note, verdict, unit ...) sends it through an esc. What is the game's own words is in the list below,
//      each with its reason;
//   2. run for real, with a hostile text in every field: the logbook (garage.js), the plaque's sheet (plaque.js), a withdrawn
//      row on the bench (bench.js reads the row the import door made), the import banner (textContent): the text comes out as
//      letters, no tag of its own.
//
//   node tools/_cardesc_check.js [--selftest]  -> "GATE CARDESC: PASS|FAIL"
//   --selftest: the logbook's and the plaque's esc taken out, and an unescaped name in the Fleet's tile, must each go red.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const C = require('./flight_core.js');
const SHELF = require('./_card_shelf.js');
const SELF = process.argv.includes('--selftest');
const rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let fails = 0;
const ok = (c, label) => { console.log((c ? '  ok     ' : '  FAIL   ') + label); if (!c) fails++; return !!c; };
const EVIL = '<img src=x onerror=alert(1)>';

// ---- 1. the source -----------------------------------------------------------------------------------------------------------
// a card's field joined to markup on the same line, with nothing around it: `+ x.name +`, `${x.name}` (a test - `x.name ?`,
// `x.name ===` - and a call - `x.name(` - join nothing)
const JOINED = /(?:\+\s*|\$\{\s*)\(?\s*((?:[A-Za-z_$][\w$]*(?:\([^()]*\))?\.)+(?:name|reg|from|to|outcome|was|variant|maker|slot|label|title|text|sub|note|verdict|unit|bayName|vesselName|val)|name|reg|slot|slotName|nm)\b(?!\s*[(.?=!])/g;
// the game's own words: [file, the field, how many lines, why it is no card's text]
const OWN = [
  ['src/viewer/app.js', 'v.note', 1, 'the pilot\u2019s own notes on the arrival card'],
  ['src/viewer/app.js', 'name', 1, 'the premises\u2019 pick list: its own field names'],
  ['src/viewer/app.js', 'B.title', 1, 'the CG mark\u2019s own words (genMarginBand)'],
  ['src/viewer/bench.js', 't.name', 1, 'BENCH_TESTS\u2019 names'], ['src/viewer/bench.js', 'cfg.label', 1, 'BENCH_TESTS\u2019 card'],
  ['src/viewer/bench.js', 'l.name', 1, 'a line this bench measured (a file\u2019s rows keep none: cardClaimPlaque)'], ['src/viewer/bench.js', 'l.verdict', 1, 'the same'],
  ['src/viewer/bench.js', 'l.note', 1, 'the same'], ['src/viewer/bench.js', 'r.note', 1, 'the same'],
  ['src/viewer/design_flow.js', 'opt.label', 1, 'the design tiles\u2019 labels'],
];
function pages() { const S = {}; for (const f of fs.readdirSync(path.join(ROOT, 'src/viewer'))) if (/\.js$/.test(f) && !/_pack\.js$|pavement|shader|skin_scuff/.test(f)) S['src/viewer/' + f] = rd('src/viewer/' + f); return S; }
function scan(S) {
  const red = [], seen = {};
  for (const f of Object.keys(S)) S[f].split('\n').forEach((l0, i) => {
    if (/^\s*\/\//.test(l0)) return;
    const l = l0.replace(/\s\/\/ .*$/, '');
    if (!/['"`][^'"`]*<\/?[a-z]/.test(l)) return;
    let m; JOINED.lastIndex = 0;
    while ((m = JOINED.exec(l))) {
      const at = m.index, before = l.slice(0, at);
      // inside an esc( ... ) that is still open here: escaped as a whole
      const open = before.lastIndexOf('esc('), o2 = before.lastIndexOf('Esc('), from = Math.max(open, o2);
      if (from >= 0) { let d = 0; for (const c of before.slice(from)) d += c === '(' ? 1 : c === ')' ? -1 : 0; if (d > 0) continue; }
      const key = f + ' ' + m[1];
      seen[key] = (seen[key] || 0) + 1;
      const O = OWN.find(x => x[0] === f && x[1] === m[1]);
      if (!O || seen[key] > O[2]) red.push(f + ':' + (i + 1) + ' ' + m[1] + ' is joined to markup without an esc');
    }
  });
  return red;
}
console.log('GATE CARDESC - a card\u2019s text is text');
const SRC = pages();
{ const red = scan(SRC); ok(!red.length, 'every page file (' + Object.keys(SRC).length + '): a card\u2019s text joined to markup goes through an esc (' + OWN.length + ' of the game\u2019s own words listed)' + (red.length ? ': ' + red.length + ' - ' + red.slice(0, 6).join('; ') : '')); }

// ---- 2. run for real -----------------------------------------------------------------------------------------------------------
const tags = h => (String(h).match(/<img/gi) || []).length;
// the logbook: a hostile row in the player's own log (a backup come home, an old save), and in the sender's
function logbook(src) {
  const row = { from: EVIL, to: EVIL, t: 60, on: '"><img src=x>', run: EVIL, off: EVIL, outcome: null, sink: EVIL, V: EVIL };
  const env = { what: 'flydiy-build', v: C.GEN_SPEC_V, name: 'L', spec: JSON.parse(JSON.stringify(C.GEN_DEFAULT)), plaque: null, log: { built: EVIL, tests: [], flights: [row, Object.assign({}, row, { outcome: EVIL })], sender: { built: EVIL, tests: [], flights: [row] } } };
  const S = SHELF.shelf({ seed: [['flydiy.build.L', JSON.stringify(env)]], src });
  S.G.load('L');
  const h = (S.els.lgRows || {}).innerHTML || '';
  return { h, n: tags(h), rows: (h.match(/class="lgR/g) || []).length };
}
function plaque(src) {
  const m = { exports: {} };
  const ctx = { module: m, exports: m.exports, console, Math, JSON, parseFloat, isFinite, Number, String, Array, Object, Infinity, document: { createElement: () => ({ style: {}, appendChild() {}, addEventListener() {} }), body: { appendChild() {} }, getElementById: () => null, addEventListener() {} }, setTimeout: () => 0, clearTimeout() {} };
  ctx.window = { addEventListener() {} };
  vm.runInNewContext(src, ctx, { filename: 'plaque.js' });
  const P = m.exports.plaqueSheet || (ctx.window.PLAQUE && ctx.window.PLAQUE.sheet);
  if (!P) return { n: -1, h: 'no sheet' };
  const s = P(), host = { innerHTML: '', querySelectorAll: () => [], addEventListener() {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false } };
  s.H(EVIL); s.R(EVIL, '10 ' + EVIL + ' \u00b7 ref ' + EVIL, '', EVIL);
  try { s.mount(host); } catch (e) { if (!host.innerHTML) return { n: -1, h: 'mount threw ' + e.message }; }
  return { n: tags(host.innerHTML), h: host.innerHTML };
}
{
  const L = logbook(null), P = plaque(rd('src/viewer/plaque.js')), bad = [];
  if (L.n || L.rows !== 3 || L.h.indexOf('&lt;img') < 0) bad.push('the logbook: ' + L.n + ' tags in ' + L.rows + ' rows');
  if (P.n !== 0 || P.h.indexOf('&lt;img') < 0) bad.push('the plaque: ' + (P.n < 0 ? P.h : P.n + ' tags'));
  // the bench's withdrawn row: its text comes through cardClaimPlaque and is escaped where it is drawn
  const c = C.cardClaimPlaque({ when: EVIL, results: { shake: { verdict: EVIL, ok: true, note: EVIL, lines: [{ name: EVIL }], when: EVIL }, [EVIL]: { verdict: 'x' } }, grounded: { why: EVIL } });
  const r = c.results.shake;
  if (r.note || r.lines || c.grounded || r.why !== C.CARD_CLAIM || !/if \(r\.claimed\) line = esc\(r\.was \|\| ''\)/.test(SRC['src/viewer/bench.js']) || !/line = '<s>' \+ esc\(r\.was \|\| ''\)/.test(SRC['src/viewer/bench.js'])) bad.push('the bench\u2019s withdrawn row');
  // the banner writes text
  const S = SHELF.shelf({ confirm: () => false }), o = JSON.parse(rd('tools/fixtures/test_copies/_bench_fixture_build.json'));
  o.name = EVIL + ' @main'; o.v = o.spec.v = C.GEN_SPEC_V + 1; o.card = { game: 'lab', build: EVIL }; o.spec.engines[0].type = EVIL;
  S.importText(JSON.stringify(o), 'x.json');
  const el = S.noteEl();
  if (!el || el.innerHTML || !el.children.length || el.children.some(x => x.innerHTML) || !el.children.some(x => /<img/.test(x.textContent))) bad.push('the import banner');
  ok(!bad.length, 'a hostile text in the logbook, the plaque, the bench and the banner comes out as letters' + (bad.length ? ': ' + bad.join('; ') : ''));
}
if (SELF) {
  const red = (what, bad) => { console.log('  selftest ' + (bad ? 'red (ok) ' : 'GREEN - inert: ') + what); if (!bad) fails++; };
  const G = rd('src/viewer/garage.js'), g2 = G.replace("const esc = v => String(v == null ? '' : v).replace(/[&<>\"]/g", "const esc = v => String(v == null ? '' : v).replace(/[&]/g");
  red('the logbook\u2019s esc taken out', g2 !== G && logbook(g2).n > 0);
  const PQ = rd('src/viewer/plaque.js'), p2 = PQ.replace("'<b class=\"pv\">' + plaqueEsc(r.val)", "'<b class=\"pv\">' + r.val");
  red('the plaque\u2019s esc taken out', p2 !== PQ && plaque(p2).n > 0);
  red('a name joined bare in a new line of the Fleet', scan(Object.assign({}, SRC, { 'src/viewer/fleet_screen.js': SRC['src/viewer/fleet_screen.js'] + "\n  const x = t => '<b>' + t.name + '</b>';\n" })).length > scan(SRC).length);
}
console.log('GATE CARDESC: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);
