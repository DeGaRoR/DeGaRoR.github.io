#!/usr/bin/env node
// GATE CARDTRUST - A FILE'S TESTS AND LOGBOOK ARE THE SENDER'S WORD, NEVER THIS BENCH'S (CARD CONTRACT C7, C8b, C9; WS-464,
// 25 Dec; flydiy-notes/plans/CARD-CONTRACT-2026-12-22.md section 8.5-8.7). Before it a file's bench plaque was believed: a
// row stamped with a fingerprint anyone can recompute read "certified", a test flight with no fingerprint at all was given
// this aeroplane's, and a row measured under a LATER physics was called older. The player's own saves keep every stamp.
//
// THE CHECKS (the garage's own import door, tools/_card_shelf.js; the bench itself, src/viewer/bench.js, on a stub page):
//   1. a file with a certificate (its fingerprints this very aeroplane's, a flight without one, "certificate shown", sheets):
//      imported, every row is withdrawn, says it came from the sender, and has no fingerprint; the flights and hours are not
//      this plane's; the Fleet calls it untested. Saved, loaded and reloaded, it stays so;
//   2. the bench holds none of it: not airworthy, no certificate (so no sticker and no fiche), the row says "from the sender,
//      not checked here"; an undone change does not bring it back; a test run here does count;
//   3. the player's OWN save with the very same rows keeps them: airworthy, both certificates, the flight without a
//      fingerprint still awarded (G3780 R6);
//   4. a row measured under a later version is called newer, an earlier one older;
//   5. "share" carries no test, no logbook, no blueprint file name, desk or history, no career tag; its provenance names the
//      game and no person or machine. "backup" carries everything but the career's; opened again on this device, unchanged, it
//      is the player's own; one byte changed, or on another device, it is the sender's word;
//   6. a career's purchase of a sandbox build still drops the plaque and the log.
//
//   node tools/_cardtrust_check.js [--selftest]  -> "GATE CARDTRUST: PASS|FAIL"
//   --selftest: the import door believing the file (cardClaimPlaque / cardClaimLog handing it through) must fail 1 and 2, and a
//   share that is a backup must fail 5.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const C = require('./flight_core.js');
const { shelf } = require('./_card_shelf.js');
const SELF = process.argv.includes('--selftest');
const rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const clone = o => JSON.parse(JSON.stringify(o));
let fails = 0;
const ok = (c, label) => { console.log((c ? '  ok     ' : '  FAIL   ') + label); if (!c) fails++; return !!c; };
const SAYS = 'from the sender, not checked here';
const BUILD = JSON.parse(rd('tools/fixtures/test_copies/_bench_fixture_build.json')).spec;

// ---- the bench on a stub page: a join that answers `spec`, the garage's plaque store ---------------------------------------
const BENCH_SRC = rd('src/viewer/bench.js');
function bench(spec) {
  const el = tag => ({ tag, children: [], style: {}, dataset: {}, hidden: false, innerHTML: '', textContent: '', className: '',
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    appendChild(c) { this.children.push(c); return c; }, insertBefore(c) { this.children.push(c); return c; }, insertAdjacentHTML() {},
    removeChild() {}, remove() {}, addEventListener() {}, setAttribute() {}, getAttribute: () => null,
    querySelector: () => el('q'), querySelectorAll: () => [], closest: () => null, getClientRects: () => [],
    getContext: () => new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 8 }) : () => {}), set: () => true }),
    get firstChild() { return this.children[0] || null; } });
  const byId = {}, store = { pq: null }, timers = [], made = [];
  const document = { getElementById: id => (byId[id] = byId[id] || el(id)), createElement: t => { const e = el(t); made.push(e); return e; }, body: el('body'),
    querySelector: () => null, querySelectorAll: () => [], addEventListener() {} };
  const window = { GARAGE_SPEC: { plaque: v => (v === undefined ? store.pq : (store.pq = v ? clone(v) : null, store.pq)), note() {}, get: () => ({ meta: { reg: 'F-TEST' } }), cageDefaults: () => null },
    CAGE_JOIN: { export: () => clone(spec) }, addEventListener() {} };
  const ctx = { module: { exports: {} }, window, document, console, Math, JSON, parseFloat, parseInt, isFinite, Number, String, Array, Object, Uint8ClampedArray, Infinity, NaN,
    Date, Symbol, Promise, Error, performance: { now: () => 0 }, setTimeout: f => { timers.push(f); return timers.length; }, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
    requestAnimationFrame() {}, Event: function () {}, GEN_SPEC_V: C.GEN_SPEC_V, PHYSICS_V: C.PHYSICS_V,
    certMajorOf: C.certMajorOf, certStrip: C.certStrip, certGroupsChanged: C.certGroupsChanged, certChangeLine: C.certChangeLine };
  ctx.exports = ctx.module.exports;
  vm.runInNewContext(BENCH_SRC, ctx, { filename: 'bench.js' });
  ctx.benchInit({ plaque() {}, sheets: () => null, restoreSheets() {}, testFlight: () => true, shake: () => ({}) });
  const flush = () => { let n = 200; while (timers.length && n-- > 0) timers.shift()(); };
  return { restore: pq => { window.BENCH_RESTORE(pq ? clone(pq) : null); flush(); }, state: () => window.BENCH_STATE(), fp: () => window.BENCH_FP(),
           dirty: () => { window.BENCH_DIRTY(); flush(); }, land: () => { window.BENCH_FLIGHT_LOGGED({ report: { verdicts: [], outcome: 'completed', landing: { run: 180, sink: 0.5, pastAim: 8 } }, arrived: true, t: 240, manual: false, td: null, armed: null }); flush(); },
           text: () => made.filter(e => e.id === 'bTests').map(e => e.innerHTML).join(''), plaque: () => store.pq };
}
const FP = bench(BUILD).fp();
// a certificate as strong as a file can forge it: this very aeroplane's fingerprint, today's versions, the flight with none
const cert = (sv, pv) => ({ when: '2026-12-01', trimUse: true, grounded: null, masterShown: true, sheets: { densAlt: { x: 1 } },
  results: { shake: { verdict: 'FLIES A CIRCUIT', ok: true, fp: FP, fps: 'f3', sv: sv == null ? C.GEN_SPEC_V : sv, pv: pv == null ? C.PHYSICS_V : pv, when: '2026-12-01' },
             flight: { verdict: 'flew the circuit', ok: true, when: '2026-12-01' } } });
const LOG = { built: '2026-11-01', tests: [{ id: 'shake' }], flights: [{ from: 'HOME', to: 'w3', t: 3600, sink: 0.4, V: 80, on: '2026-11-02' }, { from: 'w3', to: 'HOME', t: 1800, sink: 0.5, V: 82, on: '2026-11-03' }],
  accept: [{ sig: 'abcd', ok: true }], factory: { design: 'cub' }, story: true };
const REF = { what: 'flydiy-ref', v: 1, identity: { name: 'Test Type' }, figures: { 'geometry.span': { v: 10.7, unit: 'm', src: 'user' } },
  image: { sha256: 'ab', file: 'C_Users_someone_scan.png', size: [10, 20] }, desk: { views: [1] }, history: [{ at: '2026-11-01' }], views: { side: { k: 9 } } };
const file = (name, more) => JSON.stringify(Object.assign({ what: 'flydiy-build', v: C.GEN_SPEC_V, name, spec: BUILD, plaque: cert(), log: LOG }, more));
const rowsOf = env => Object.values(((env && env.plaque) || {}).results || {});

// 1 + 2 with the door of `over` (the selftest's: the core's claims handed through)
function imported(over) {
  const red1 = [], red2 = [];
  const S = shelf(over ? { coreInVm: true, sabotage: c => { for (const k in over) c[k] = over[k]; } } : {});
  const r = S.importText(file('Visitor'), 'visitor.json');
  if (r.alerts.length) return { red1: ['refused: ' + r.alerts[0]], red2: [] };
  const look = (env, when) => {
    const R = rowsOf(env);
    if (R.length !== 2) red1.push(when + ': ' + R.length + ' rows kept of 2');
    if (R.some(x => !x.stale || x.ok || !x.claimed || x.why !== SAYS)) red1.push(when + ': a row stands as this bench\u2019s own');
    if (R.some(x => x.fp || x.fps)) red1.push(when + ': a row kept its fingerprint');
    if (env.plaque && (env.plaque.masterShown || env.plaque.sheets)) red1.push(when + ': the "certificate shown" mark or the sheets came with it');
    if (!R.some(x => x.was === 'FLIES A CIRCUIT')) red1.push(when + ': the sender\u2019s verdict is gone');
    if (((env.log || {}).flights || []).length || (env.log || {}).built || (env.log || {}).accept || (env.log || {}).factory) red1.push(when + ': the sender\u2019s logbook reads as this plane\u2019s');
    if (!env.log || !env.log.sender || env.log.sender.flights.length !== 2) red1.push(when + ': the sender\u2019s logbook is lost');
  };
  look(JSON.parse(S.wip()), 'the autosave');
  S.save();
  const slot = S.slot('Visitor'); look(JSON.parse(slot), 'the save');
  const row = S.G.fleet().rows.find(x => x.slot === 'Visitor');
  if (!row || row.cert !== 'none' || row.flights || row.hours || /tested/.test(row.meta)) red1.push('the Fleet reads it as ' + JSON.stringify(row && { cert: row.cert, flights: row.flights, hours: row.hours, meta: row.meta }));
  const html = (S.els.lgRows || {}).innerHTML || '';
  if (html.indexOf(SAYS) < 0 || !/2 flights/.test(html) || !/1\.50 h/.test(html)) red1.push('the logbook does not show the sender\u2019s flights as theirs: ' + html.slice(0, 160));
  S.G.load('Visitor'); look(JSON.parse(S.wip()), 'loaded again');
  // the bench
  const B = bench(BUILD);
  B.restore(JSON.parse(slot).plaque);
  const st = B.state();
  if (st.passed || st.certs.length || st.any) red2.push('the bench holds it: passed ' + st.passed + ', ' + st.certs.length + ' certificates');
  if (B.text().split(SAYS).length < 3) red2.push('the bench\u2019s rows do not say where they came from');
  B.dirty(); if (B.state().certs.length) red2.push('a rebuild brought a certificate back');
  B.land(); const f = B.state().results.flight;
  if (!f || !f.ok || f.claimed || !f.fp) red2.push('a flight flown here does not count');
  return { red1, red2 };
}
console.log('GATE CARDTRUST - the sender\u2019s word and this bench\u2019s stamp');
ok(/^[0-9a-f]{8}$/.test(FP || ''), 'the forged certificate carries this very aeroplane\u2019s fingerprint (' + FP + ')');
const I = imported(null);
ok(!I.red1.length, 'AN IMPORT: its tests are withdrawn and named as the sender\u2019s, its logbook beside a new one, the Fleet calls it untested - saved, loaded, autosaved' + (I.red1.length ? ': ' + I.red1.join('; ') : ''));
ok(!I.red2.length, 'THE BENCH holds none of it (no certificate, no sticker, no fiche), says so, and counts what is flown here' + (I.red2.length ? ': ' + I.red2.join('; ') : ''));

// 3. the player's own save, the same rows
{
  const own = cert(), S = shelf({ seed: [['flydiy.build.Mine', file('Mine')]] });
  S.G.load('Mine');
  const env = JSON.parse(S.wip()), B = bench(BUILD);
  B.restore(own);
  const st = B.state();
  ok(JSON.stringify(env.plaque) === JSON.stringify(own) && env.log.flights.length === 2 && !env.log.sender && st.passed && st.certs.length === 2 && st.results.flight.ok && !!st.results.flight.fp,
     'THE PLAYER\u2019S OWN SAVE keeps its stamps: the plaque and the logbook as they were, airworthy, ' + st.certs.length + ' certificates, a flight from before fingerprints still awarded');
}
// 4. older and newer
{
  const say = (sv, pv) => { const B = bench(BUILD); B.restore(cert(sv, pv)); const t = B.text(); return /under a newer version/.test(t) ? 'newer' : /under an older version/.test(t) ? 'older' : 'same'; };
  const a = [say(C.GEN_SPEC_V, C.PHYSICS_V + 1), say(C.GEN_SPEC_V + 1, C.PHYSICS_V), say(C.GEN_SPEC_V, C.PHYSICS_V - 1), say()];
  ok(a.join() === 'newer,newer,older,same', 'a row measured under a later physics or format is called newer, an earlier one older (' + a.join(', ') + ')');
}
// 5. the two files
function twoFiles(share) {
  const red = [], o = { name: 'Cub @main', spec: BUILD, plaque: cert(), log: LOG, liveries: [{ id: 'l1', name: 'Red', paint: {} }], livery: 'l1', ref: REF, game: 'lab', build: 'b1', made: '2026-12-25' };
  const keep = JSON.stringify(o), s = C.cardText(C.cardExport(o, share)).text, S = JSON.parse(s), b = JSON.parse(C.cardText(C.cardExport(o, 'backup')).text);
  if (S.plaque || S.log.flights.length || S.log.built || S.log.factory) red.push('share carries the tests or the logbook');
  if (/someone|"desk"|"history"|"file"/.test(s) || !S.ref || S.ref.identity.name !== 'Test Type') red.push('share carries the blueprint\u2019s file name, desk or history, or lost the reference');
  if (S.name !== 'Cub' || b.name !== 'Cub') red.push('a career\u2019s tag went out');
  if (JSON.stringify(S.spec) !== JSON.stringify(BUILD) || !S.liveries || S.livery !== 'l1') red.push('share lost the design or its liveries');
  if (S.v !== BUILD.v && BUILD.v != null) red.push('the envelope\u2019s version ' + S.v + ' is not the spec\u2019s ' + BUILD.v);
  if (JSON.stringify(b.plaque) !== JSON.stringify(o.plaque) || b.log.flights.length !== 2 || !b.log.factory || b.log.story || JSON.stringify(b.ref) !== JSON.stringify(REF)) red.push('backup is not everything (but the career\u2019s)');
  if (JSON.stringify(o) !== keep) red.push('writing a file changed the plane');
  const c = S.card || {};
  if (Object.keys(c).sort().join() !== 'build,format,game,id,made,physics' || c.game !== 'lab' || c.build !== 'b1' || c.physics !== C.PHYSICS_V || c.format !== C.GEN_SPEC_V || !/^p[0-9a-z]{8,}$/.test(c.id)) red.push('the provenance: ' + JSON.stringify(c));
  if (C.cardExport(o, 'share').card.id !== c.id) red.push('the same design got another card id');
  return red;
}
{
  const red = twoFiles('share');
  ok(!red.length, 'SHARE: the design, its liveries and where it was written; no tests, no logbook, no blueprint file name, desk or history, no career. BACKUP: everything but the career\u2019s' + (red.length ? ': ' + red.join('; ') : ''));
  // the backup button and the way home
  const bad = [];
  const S = shelf({ seed: [['flydiy.build.Mine', file('Mine', { ref: REF })]] });
  S.G.load('Mine'); S.exports.length = 0;
  S.els.gBackup.on.click(); const mine = S.exports[0];
  S.els.gExport.on.click(); const sh = S.exports[1];
  if (!mine || !sh) bad.push('a button wrote no file');
  else {
    if (JSON.parse(sh).plaque || JSON.parse(sh).log.flights.length) bad.push('the export button wrote a backup');
    S.importText(mine, 'mine.json');
    const h = JSON.parse(S.wip());
    if (rowsOf(h).some(x => x.claimed) || !h.plaque.results.shake.ok || h.log.flights.length !== 2 || h.log.sender || !h.ref || !h.ref.desk) bad.push('this device\u2019s own backup came home as the sender\u2019s word');
    if (h.name !== 'Mine (2)') bad.push('it came home as "' + h.name + '"');
    const forged = mine.replace('"FLIES A CIRCUIT"', '"FLIES TWO CIRCUITS"');
    S.importText(forged, 'mine.json');
    if (forged === mine || !rowsOf(JSON.parse(S.wip())).every(x => x.claimed)) bad.push('a backup changed by a word is still believed');
    const S2 = shelf({}); S2.importText(mine, 'mine.json');
    if (!rowsOf(JSON.parse(S2.wip())).every(x => x.claimed)) bad.push('on another device it is believed');
  }
  ok(!bad.length, 'THE TWO BUTTONS: export writes the share, backup everything; the backup opened again here, unchanged, is the player\u2019s own (tests, logbook, blueprint desk); one word changed, or on another device, it is the sender\u2019s' + (bad.length ? ': ' + bad.join('; ') : ''));
}
// 6. the career's purchase of a sandbox build
ok(/env\.plaque = null; env\.log = null;/.test(rd('src/viewer/app.js')), 'a sandbox build bought into a career leaves its plaque and its log behind (app.js careerImportNow)');

if (SELF) {
  const red = (what, bad) => { console.log('  selftest ' + (bad ? 'red (ok) ' : 'GREEN - inert: ') + what); if (!bad) fails++; };
  const o = imported({ cardClaimPlaque: p => p, cardClaimLog: l => l });
  red('the door believes the file', o.red1.length > 0 && o.red2.some(x => /the bench holds it/.test(x)));
  red('a share that is a backup', twoFiles('backup').some(x => /share carries the tests/.test(x)));
}
console.log('GATE CARDTRUST: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);
