#!/usr/bin/env node
// GATE CARDESC - A CARD'S TEXT IS TEXT (CARD CONTRACT C6, plan 8.8; WS-464, 25 Dec; flydiy-notes/plans/CARD-CONTRACT-2026-12-22.md).
// A plane file's name, registration, liveries' names, reference figures, logbook and stored test results are shown in the
// garage, the Fleet, the bench and the plaque. They are data: joined to a page's markup they are escaped, on every path.
//
// THE CHECKS:
//   1. the source of every page file: a line that builds markup and joins a card's text to it (name, reg, slot, label, from,
//      to, outcome, was, why, note, verdict, unit ...) sends it through an esc. What is the game's own words, or escaped before
//      it gets there, is in the list below, each with its reason;
//   2. run for real, with markup in every text field: the logbook (garage.js), the plaque's sheet (plaque.js), the bench's panel
//      on every path a stored result takes (held, older, suspended, re-checked, outdated, failed, grounded; its lines, rungs,
//      design rows, key issues and advice - bench.js), the import banner: the text comes out as letters, no tag of its own.
//      A file's claims (66d_card.js cardClaimPlaque), where this tree has them, keep no text but the verdict.
//
//   node tools/_cardesc_check.js [--selftest]  -> "GATE CARDESC: PASS|FAIL"
//   --selftest: the logbook's, the plaque's and the bench's escapes taken out, and an unescaped name in the Fleet's tile, must
//   each go red.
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
const JOINED = /(?:\+\s*|\$\{\s*)\(?\s*((?:[A-Za-z_$][\w$]*(?:\([^()]*\))?\.)+(?:name|reg|from|to|outcome|was|why|fix|warn|variant|maker|slot|label|title|text|sub|note|verdict|unit|bayName|vesselName|val)|name|reg|slot|slotName|nm)\b(?!\s*[(.?=!])/g;
// the game's own words: [file, the field, how many lines, why it is no card's text]
const OWN = [
  ['src/viewer/app.js', 'v.note', 1, 'the pilot\u2019s own notes on the arrival card'],
  ['src/viewer/app.js', 'name', 1, 'the premises\u2019 pick list: its own field names'],
  ['src/viewer/app.js', 'B.title', 1, 'the CG mark\u2019s own words (genMarginBand)'], ['src/viewer/app.js', 'B.why', 1, 'the same'], ['src/viewer/app.js', 'B.fix', 1, 'the same'],
  ['src/viewer/bench.js', 't.name', 1, 'BENCH_TESTS\u2019 names'], ['src/viewer/bench.js', 'cfg.label', 1, 'BENCH_TESTS\u2019 card'],
  // (the bench's row is drawn off benchText's copy: every word of the stored result is escaped there, check 2 runs it)
  ...['l.name', 'l.verdict', 'l.note', 'l.why', 'l.fix', 'l.warn', 'r.was', 'r.why', 'r.fix', 'r.note', 'r.warn'].map(k => ['src/viewer/bench.js', k, 2, 'the escaped copy, benchText']),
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
// the bench's panel over one stored plaque: src = bench.js's text
const BUILD = JSON.parse(rd('tools/fixtures/test_copies/_bench_fixture_build.json')).spec;
function bench(src, make) {
  const el = tag => ({ tag, children: [], style: {}, dataset: {}, hidden: false, innerHTML: '', textContent: '', className: '',
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, appendChild(c) { this.children.push(c); return c; }, insertBefore(c) { this.children.push(c); return c; },
    insertAdjacentHTML() {}, removeChild() {}, remove() {}, addEventListener() {}, setAttribute() {}, getAttribute: () => null, querySelector: () => el('q'), querySelectorAll: () => [],
    closest: () => null, getClientRects: () => [], getContext: () => new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 8 }) : () => {}), set: () => true }), get firstChild() { return this.children[0] || null; } });
  const byId = {}, made = [], timers = [];
  const document = { getElementById: id => (byId[id] = byId[id] || el(id)), createElement: t => { const e = el(t); made.push(e); return e; }, body: el('body'), querySelector: () => null, querySelectorAll: () => [], addEventListener() {} };
  const window = { GARAGE_SPEC: { plaque() {}, note() {}, get: () => ({ meta: { reg: 'F-TEST' } }), cageDefaults: () => null }, CAGE_JOIN: { export: () => JSON.parse(JSON.stringify(BUILD)) }, addEventListener() {} };
  const ctx = { module: { exports: {} }, window, document, console, Math, JSON, parseFloat, parseInt, isFinite, Number, String, Array, Object, Uint8ClampedArray, Infinity, NaN, Date, Symbol, Promise, Error,
    performance: { now: () => 0 }, setTimeout: f => { timers.push(f); return timers.length; }, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, requestAnimationFrame() {}, Event: function () {},
    GEN_SPEC_V: C.GEN_SPEC_V, PHYSICS_V: C.PHYSICS_V, certMajorOf: C.certMajorOf, certStrip: C.certStrip, certGroupsChanged: C.certGroupsChanged, certChangeLine: C.certChangeLine };
  ctx.exports = ctx.module.exports;
  vm.runInNewContext(src, ctx, { filename: 'bench.js' });
  ctx.benchInit({ plaque() {}, sheets: () => null, restoreSheets() {}, testFlight: () => true, shake: () => ({}) });
  window.BENCH_RESTORE(make(window.BENCH_FP()));
  return made.filter(e => e.id === 'bTests').map(e => e.innerHTML).join('');
}
// every path a stored result takes to the panel -> { path: its plaque }
const T = EVIL, FULL = { note: T, warn: T, when: T, lines: [{ name: T, verdict: T, note: T, ok: false, why: T, fix: T, warn: T }],
  design: { rows: [{ level: 'fail" ' + T, label: T, value: T, unit: T, limit: T, why: T, fix: T }] }, advice: { n: T, lines: [T] }, comm: { verdict: 'warn', warn: T } };
const held = (fp, more) => Object.assign({ verdict: T, ok: true, fp, fps: 'f3', sv: C.GEN_SPEC_V, pv: C.PHYSICS_V }, FULL, more);
const flew = more => Object.assign({ verdict: T, ok: true, when: T, note: T }, more);
const PATHS = {
  held: fp => ({ masterShown: true, results: { shake: held(fp), flight: flew() } }),
  'a list where a word stands': fp => ({ results: { shake: held(fp, { verdict: [T], note: [T], when: [T] }), flight: flew({ verdict: [T] }) } }),
  older: fp => ({ results: { shake: held(fp, { pv: C.PHYSICS_V - 1 }), flight: flew() } }),
  're-checked': fp => ({ results: { shake: held(fp, { recheck: { when: T } }), flight: flew() } }),
  suspended: fp => ({ results: { shake: held(fp, { suspended: { when: T, why: T, fix: T } }), flight: flew() } }),
  outdated: () => ({ results: { shake: { stale: true, was: T, why: T, fps: 'f3', fp: 'x' }, flight: { stale: true, was: T, why: T } } }),
  'another aeroplane\u2019s': () => ({ results: { shake: held('deadbeef') } }),
  failed: fp => ({ results: { shake: held(fp, { ok: false, why: T, fix: T }), flight: flew({ ok: false, why: T, fix: T, rungs: [T, T] }) } }),
  'key issues': fp => ({ results: { shake: held(fp, { ok: false, key: [{ tier: 'safe', level: 'fail', title: T, value: T, unit: T, what: T, remedy: T }] }) } }),
  grounded: fp => ({ grounded: { why: T, when: T }, results: { shake: held(fp) } }),
};
function panel(src) {
  const red = [];
  for (const k of Object.keys(PATHS)) {
    let h = '';
    try { h = bench(src, PATHS[k]); } catch (e) { red.push(k + ': the panel threw (' + String(e.message).slice(0, 80) + ')'); continue; }
    if (tags(h)) red.push(k + ': ' + tags(h) + ' tags');
    else if (h.indexOf('&lt;img') < 0) red.push(k + ': the text is not there');
    else if (h.indexOf('&amp;lt;') >= 0) red.push(k + ': escaped twice');
  }
  return red;
}
{
  const L = logbook(null), P = plaque(rd('src/viewer/plaque.js')), B = panel(rd('src/viewer/bench.js')), bad = [];
  if (L.n || L.rows < 2 || L.h.indexOf('&lt;img') < 0) bad.push('the logbook: ' + L.n + ' tags in ' + L.rows + ' rows');
  if (P.n !== 0 || P.h.indexOf('&lt;img') < 0) bad.push('the plaque: ' + (P.n < 0 ? P.h : P.n + ' tags'));
  if (B.length) bad.push('the bench: ' + B.join(', '));
  if (C.cardClaimPlaque) {
    const c = C.cardClaimPlaque({ when: EVIL, results: { shake: Object.assign({ verdict: EVIL, ok: true }, FULL) }, grounded: { why: EVIL } }), r = c.results.shake;
    if (r.note || r.lines || r.design || r.comm || r.advice || c.grounded || r.why !== C.CARD_CLAIM) bad.push('a file\u2019s claims keep more than the verdict');
    const h = bench(rd('src/viewer/bench.js'), () => c);
    if (tags(h) || h.indexOf('&lt;img') < 0 || h.indexOf('&amp;lt;') >= 0) bad.push('the bench on a file\u2019s claims');
  }
  // the banner writes text
  const S = SHELF.shelf({ confirm: () => false }), o = JSON.parse(rd('tools/fixtures/test_copies/_bench_fixture_build.json'));
  o.name = EVIL + ' @main'; o.v = o.spec.v = C.GEN_SPEC_V + 1; o.card = { game: 'lab', build: EVIL }; o.spec.engines[0].type = EVIL;
  S.importText(JSON.stringify(o), 'x.json');
  const el = S.noteEl();
  if (!el || el.innerHTML || !el.children.length || el.children.some(x => x.innerHTML) || !el.children.some(x => /<img/.test(x.textContent))) bad.push('the import banner');
  ok(!bad.length, 'markup in the logbook, the plaque, the bench (' + Object.keys(PATHS).length + ' paths of a stored result) and the banner comes out as letters' + (bad.length ? ': ' + bad.join('; ') : ''));
}
if (SELF) {
  const red = (what, bad) => { console.log('  selftest ' + (bad ? 'red (ok) ' : 'GREEN - inert: ') + what); if (!bad) fails++; };
  const G = rd('src/viewer/garage.js'), g2 = G.replace("const esc = v => String(v == null ? '' : v).replace(/[&<>\"]/g", "const esc = v => String(v == null ? '' : v).replace(/[&]/g");
  red('the logbook\u2019s esc taken out', g2 !== G && logbook(g2).n > 0);
  const PQ = rd('src/viewer/plaque.js'), p2 = PQ.replace("'<b class=\"pv\">' + plaqueEsc(r.val)", "'<b class=\"pv\">' + r.val");
  red('the plaque\u2019s esc taken out', p2 !== PQ && plaque(p2).n > 0);
  const BE = rd('src/viewer/bench.js'), b2 = BE.replace('const r = benchText(results[t.id]);', 'const r = results[t.id] || null;'), b3 = BE.replace('(line1 != null ? esc(line1)', '(line1 != null ? line1');
  const p2r = panel(b2), p3r = panel(b3);
  red('the bench\u2019s copy taken out (' + p2r.length + ' of ' + Object.keys(PATHS).length + ' paths)', b2 !== BE && p2r.filter(x => / tags/.test(x)).length >= 8);
  red('the bench\u2019s header line unescaped', b3 !== BE && p3r.some(x => /^grounded: \d+ tags/.test(x)));
  red('a name joined bare in a new line of the Fleet', scan(Object.assign({}, SRC, { 'src/viewer/fleet_screen.js': SRC['src/viewer/fleet_screen.js'] + "\n  const x = t => '<b>' + t.name + '</b>';\n" })).length > scan(SRC).length);
}
console.log('GATE CARDESC: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);
