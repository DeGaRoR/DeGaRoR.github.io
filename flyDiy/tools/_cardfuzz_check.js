#!/usr/bin/env node
// GATE CARDFUZZ - A HOSTILE FILE COSTS NOTHING (CARD CONTRACT C6, A0 22 Dec; flydiy-notes/plans/CARD-CONTRACT-2026-12-22.md).
// The study found: no size, depth or list cap; a string where a number stands ("span": "abc") passed the clamp as NaN and
// made buildGen THROW; 1e999 read as Infinity; a `__proto__` key gave the garage's own objects an attacker's prototype. A
// beta tester's broken or malicious file must never cost the session, the stand, the slots or the autosave.
//
// THE HOSTILE SET (generated from the validated Cub, deterministic):
//   - every numeric row of the default aeroplane (GEN_DEFAULT's leaves) given, in turn, "abc", 1e999, a list, a section,
//     an empty string or a numeric string; every cage row the Cub states given "abc", 1e999, a section or a list;
//   - `__proto__` / `constructor` / `prototype` keys at the top, in a section, in the cage, in a wing, in the envelope;
//   - 10 000 wings, 5 000 engines, a list of 20 000 numbers, nesting 200 deep, a 3 MB paste, a 50 000-character name;
//   - not JSON, JSON that is not an object (null, a number, a list, a string), an envelope whose spec is not a section,
//     an "export all" fleet file.
// THE CHECKS, on each:
//   1. THE CORE DOOR (cardRead): never throws; either refused with a reason, or a card whose spec builds (buildGen) with a
//      finite mass; Object.prototype is never touched; no object it returns has a prototype other than Object's/Array's;
//   2. THE GARAGE'S DOOR (garage.js readFile, booted by tools/_card_shelf.js): the import never throws out of the door; a
//      refused file leaves the autosave and every saved slot byte for byte as they were, and says why in one alert;
//      an accepted one stands on the stand with a finite mass;
//   3. a GENERATOR THAT THROWS on a file (the core run in the door's vm, its buildGen sabotaged) is met by the trial build:
//      refused with one message, the stand's plane, the autosave and the slots untouched.
//
//   node tools/_cardfuzz_check.js [--selftest]  -> "GATE CARDFUZZ: PASS|FAIL"
//   --selftest: the garage's door booted WITHOUT the card contract (the door as it was) must fail checks 2 and 3.
'use strict';
const fs = require('fs'), path = require('path');
const C = require('./flight_core.js');
const { shelf } = require('./_card_shelf.js');
const SELF = process.argv.includes('--selftest');
const CUB = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'builds', 'cub_2026-09-20_corrected.json'), 'utf8'));
let fails = 0;
const ok = (c, label) => { console.log((c ? '  ok     ' : '  FAIL   ') + label); if (!c) fails++; return !!c; };
const clone = o => JSON.parse(JSON.stringify(o));
const INF = '"__INF__"';
const text = o => JSON.stringify(o).split(INF).join('1e999');

// ---- the hostile set -------------------------------------------------------------------------------------------------
function hostile() {
  const H = [];
  const add = (label, t) => H.push({ label, t });
  const env = sp => Object.assign(clone(CUB), { spec: sp });
  // numeric rows of the default aeroplane
  const VAR = ['abc', '__INF__', [1, 2], { x: 1 }, '', '12.5'];
  const leaves = [];
  (function walk(d, p) {
    for (const k of Object.keys(d)) {
      const v = d[k];
      if (typeof v === 'number') leaves.push(p.concat(k));
      else if (v && typeof v === 'object' && !Array.isArray(v)) walk(v, p.concat(k));
      else if (Array.isArray(v) && v[0] && typeof v[0] === 'object') walk(v[0], p.concat(k, 0));
    }
  })(C.GEN_DEFAULT, []);
  // (row i meets poison i % 6; ONE poison per file, six rows a file - a poison that throws early in the old door never
  //  hides a quieter one, e.g. a section where a number stands, which the old door built as a NaN mass)
  for (let v = 0; v < VAR.length; v++) {
    const mine = leaves.filter((p, i) => i % VAR.length === v);
    for (let i0 = 0; i0 < mine.length; i0 += 6) {
      const sp = clone(CUB.spec), said = [];
      for (const p of mine.slice(i0, i0 + 6)) {
        let h = sp;
        for (let j = 0; j < p.length - 1; j++) { if (h[p[j]] == null || typeof h[p[j]] !== 'object') h[p[j]] = typeof p[j + 1] === 'number' ? [] : {}; h = h[p[j]]; }
        h[p[p.length - 1]] = VAR[v]; said.push(p.join('.'));
      }
      add('rows ' + said.join(' ') + ' = ' + JSON.stringify(VAR[v]), text(env(sp)));
    }
  }
  // cage rows (row i meets poison i % 4; one poison per file, eight rows a file)
  const CV = ['abc', '__INF__', { x: 1 }, [1, 2]];
  const CK = Object.keys(CUB.spec.cage || {});
  for (let v = 0; v < CV.length; v++) {
    const mine = CK.filter((k, i) => i % CV.length === v);
    for (let i0 = 0; i0 < mine.length; i0 += 8) {
      const sp = clone(CUB.spec), ks = mine.slice(i0, i0 + 8);
      for (const k of ks) sp.cage[k] = CV[v];
      add('cage ' + ks.join(' ') + ' = ' + JSON.stringify(CV[v]), text(env(sp)));
    }
  }
  // prototype keys (written into the TEXT: a JS object literal cannot carry a __proto__ key)
  const base = JSON.stringify(CUB);
  add('__proto__ at the top', base.replace('{', '{"__proto__":{"evil":1,"polluted":true},'));
  add('__proto__ in the spec', base.replace('"spec":{', '"spec":{"__proto__":{"evil":1},'));
  add('__proto__ in the cage', base.replace('"cage":{', '"cage":{"__proto__":{"evil":1},'));
  add('__proto__ in a wing', base.replace('"wings":[{', '"wings":[{"__proto__":{"evil":1},'));
  add('constructor.prototype', base.replace('"spec":{', '"spec":{"constructor":{"prototype":{"evil":1}},'));
  add('prototype key', base.replace('"spec":{', '"spec":{"prototype":{"evil":1},'));
  // sizes
  { const sp = clone(CUB.spec); sp.wings = Array.from({ length: 10000 }, () => clone(CUB.spec.wings[0])); add('10 000 wings', text(env(sp))); }
  { const sp = clone(CUB.spec); sp.wings = Array.from({ length: 40 }, () => clone(CUB.spec.wings[0])); add('40 wings (under the list cap, over the aeroplane\u2019s)', text(env(sp))); }
  { const sp = clone(CUB.spec); sp.engines = Array.from({ length: 5000 }, () => clone(CUB.spec.engines[0])); add('5 000 engines', text(env(sp))); }
  { const sp = clone(CUB.spec); sp.junk = Array.from({ length: 20000 }, (x, i) => i); add('a list of 20 000 numbers', text(env(sp))); }
  { let d = { v: 1 }; for (let i = 0; i < 200; i++) d = { d }; const sp = clone(CUB.spec); sp.deep = d; add('nesting 200 deep', text(env(sp))); }
  add('a 3 MB paste', base.replace('"spec":{', '"spec":{"pad":"' + 'x'.repeat(3 * 1024 * 1024) + '",'));
  add('a 50 000-character name', text(Object.assign(clone(CUB), { name: 'n'.repeat(50000) })));
  // shapes
  add('not JSON', '{ this is not json');
  add('JSON null', 'null'); add('a number', '42'); add('a list', '[1,2,3]'); add('a string', '"plane"');
  add('a spec that is a number', text(Object.assign(clone(CUB), { spec: 5 })));
  add('a spec that is a list', text(Object.assign(clone(CUB), { spec: [CUB.spec] })));
  add('an "export all" file', JSON.stringify({ what: 'flydiy-fleet', v: 1, builds: [CUB, CUB] }));
  // shapes the generator may not build (one of them must be refused by the trial build: check 3)
  { const sp = clone(CUB.spec); sp.wings = []; add('no wings at all', text(env(sp))); }
  { const sp = clone(CUB.spec); sp.wings = [null]; add('a wing that is null', text(env(sp))); }
  { const sp = clone(CUB.spec); sp.engines = [null, 'x']; add('engines null and text', text(env(sp))); }
  { const sp = clone(CUB.spec); sp.wings = ['wing']; add('a wing that is text', text(env(sp))); }
  { const sp = clone(CUB.spec); sp.fuselage = { length: -50, material: 7 }; add('a fuselage of nonsense', text(env(sp))); }
  { const sp = clone(CUB.spec); sp.cage = 'cage'; add('a cage that is text', text(env(sp))); }
  return H;
}

const protoClean = () => ({}).evil === undefined && ({}).polluted === undefined && Object.prototype.evil === undefined;
function protosPlain(o, seen) {
  if (!o || typeof o !== 'object') return true;
  seen = seen || new Set(); if (seen.has(o)) return true; seen.add(o);
  const p = Object.getPrototypeOf(o);
  if (p !== Object.prototype && p !== Array.prototype) return false;
  if (Object.prototype.hasOwnProperty.call(o, '__proto__')) return false;
  for (const k of Object.keys(o)) if (!protosPlain(o[k], seen)) return false;
  return true;
}

// ---- 1. the core door ------------------------------------------------------------------------------------------------
function coreDoor(H) {
  const bad = [], counts = { refused: 0, opened: 0, adjusted: 0, trial: 0 };
  for (const h of H) {
    let R;
    try { R = C.cardRead(h.t, { source: 'fuzz', build: true }); }
    catch (e) { bad.push(h.label + ': THREW ' + e.message); continue; }
    if (!R || !R.report) { bad.push(h.label + ': no report'); continue; }
    if (!R.ok) { counts.refused++; if (/cannot be built/.test(R.report.refused)) counts.trial++; if (!R.report.refused) bad.push(h.label + ': refused without a reason'); continue; }
    counts.opened++; if (R.report.adjusted.length) counts.adjusted++;
    if (!protosPlain(R.card)) bad.push(h.label + ': an object of the card has a foreign prototype');
    try {
      const def = C.buildGen(C.genNormaliseSpec(clone(R.card.spec)));
      if (!isFinite(def.params.gen.mass)) bad.push(h.label + ': opened, mass ' + def.params.gen.mass);
      const m = C.genSpecMerge(C.genNormaliseSpec(clone(R.card.spec)), clone(R.card.spec));
      if (!protosPlain(m)) bad.push(h.label + ': the merge gave an object a foreign prototype');
    } catch (e) { bad.push(h.label + ': opened, then the build THREW ' + e.message); }
    if (!protoClean()) { bad.push(h.label + ': Object.prototype was polluted'); break; }
  }
  return { bad, counts };
}

// ---- 2-3. the garage's door ------------------------------------------------------------------------------------------
function garageDoor(H, noCard) {
  const seedWip = JSON.stringify({ what: 'flydiy-build', v: C.GEN_SPEC_V, name: 'Keep me', spec: C.genNormaliseSpec(clone(CUB.spec)), plaque: null, log: { built: null, tests: [], flights: [] } });
  const bad = [], counts = { refused: 0, opened: 0, threw: 0, trialRefused: 0 };
  for (const h of H) {
    const S = shelf({ seed: [['flydiy.wip', seedWip], ['flydiy.build.Keep me', seedWip]], noCard });
    const before = { wip: S.wip(), slot: S.slot('Keep me'), keys: S.store._map.size, stand: JSON.stringify(S.spec()) };
    let r;
    try { r = S.importText(h.t, 'hostile.json'); }
    catch (e) { counts.threw++; bad.push(h.label + ': the import THREW out of the door (' + String(e.message).slice(0, 60) + ')'); continue; }
    const refused = r.alerts.some(a => /not opened|not a .*build|export all/.test(a));
    const touched = S.wip() !== before.wip || S.slot('Keep me') !== before.slot || S.store._map.size !== before.keys;
    if (refused) {
      counts.refused++;
      if (r.alerts.some(a => /cannot be built/.test(a))) counts.trialRefused++;
      if (touched) bad.push(h.label + ': refused, but the autosave or a slot changed');
      else if (JSON.stringify(S.spec()) !== before.stand) bad.push(h.label + ': refused, but the stand now holds the file\u2019s plane (the next autosave writes it)');
    } else if (r.alerts.length) {
      bad.push(h.label + ': an alert that is not a refusal: ' + r.alerts[0].slice(0, 80));
      if (touched && S.wip() !== before.wip) {
        // the old door: an error half-way through the load (the autosave may already be the broken plane)
        try { const w = JSON.parse(S.wip()); const d = C.buildGen(C.genNormaliseSpec(clone(w.spec))); if (!isFinite(d.params.gen.mass)) bad.push(h.label + ': the autosave now holds an unbuildable plane'); }
        catch (e) { bad.push(h.label + ': the autosave now holds a plane that throws'); }
      }
    } else {
      counts.opened++;
      try { const w = JSON.parse(S.wip()); const d = C.buildGen(C.genNormaliseSpec(clone(w.spec))); if (!isFinite(d.params.gen.mass)) bad.push(h.label + ': opened, the stand\u2019s mass is ' + d.params.gen.mass); }
      catch (e) { bad.push(h.label + ': opened, the stand\u2019s plane throws (' + String(e.message).slice(0, 60) + ')'); }
    }
    if (!protoClean()) { bad.push(h.label + ': Object.prototype was polluted'); break; }
  }
  return { bad, counts };
}

const H = hostile();
console.log('GATE CARDFUZZ - ' + H.length + ' hostile files from the validated Cub');
const t0 = Date.now();
const A = coreDoor(H);
ok(A.bad.length === 0, 'THE CORE DOOR (cardRead): never throws, a refusal says why, an opened card builds with a finite mass and plain prototypes, Object.prototype clean' +
   (A.bad.length ? ': ' + A.bad.length + ' - ' + A.bad.slice(0, 3).join('; ') : '') + ' [' + A.counts.refused + ' refused, ' + A.counts.opened + ' opened (' + A.counts.adjusted + ' with values reset)]');
const warn0 = console.warn; let refusedSaves = 0; console.warn = m => { if (/NOT saved/.test(String(m))) refusedSaves++; else warn0(m); };
let B; try { B = garageDoor(H, false); } finally { console.warn = warn0; }
ok(B.bad.length === 0, 'THE GARAGE\u2019S DOOR: no throw out of the import, a refused file leaves the autosave and the slots byte for byte, an opened one stands with a finite mass' +
   (B.bad.length ? ': ' + B.bad.length + ' - ' + B.bad.slice(0, 3).join('; ') : '') + ' [' + B.counts.refused + ' refused, ' + B.counts.opened + ' opened]');
ok(refusedSaves === 0, 'no opened file makes the record writer refuse the autosave (a non-finite value let past the door: the stand would hold a plane no reload brings back)' + (refusedSaves ? ': ' + refusedSaves + ' refused' : ''));
// 3. A GENERATOR THAT THROWS on a file (a bug a beta tester's file finds first): the core run inside the door's vm, its
//    buildGen replaced by one that throws (and the page's apply calling it, as the page's does) - the import must be
//    refused by the trial build: no throw, one message, the stand's plane, the autosave and the slots untouched
function sabotaged(noCard) {
  const keep = clone(CUB.spec); keep.meta = Object.assign({}, keep.meta, { name: 'Keep me' }); keep.wings[0].span = (keep.wings[0].span || 10) + 0.37;
  const seedWip = JSON.stringify({ what: 'flydiy-build', v: C.GEN_SPEC_V, name: 'Keep me', spec: C.genNormaliseSpec(keep), plaque: null, log: { built: null, tests: [], flights: [] } });
  let ctx = null;
  const S = shelf({ coreInVm: true, seed: [['flydiy.wip', seedWip], ['flydiy.build.Keep me', seedWip]],
                    api: { apply: sp => { if (ctx) ctx.buildGen(sp); } },
                    sabotage: c => { ctx = c; c.__realBuild = c.buildGen; if (noCard) { c.cardRead = undefined; c.cardImportName = undefined; } } });   // (noCard: a global function cannot be deleted - shadowed)
  const stand0 = JSON.stringify(S.spec()), before = { wip: S.wip(), slot: S.slot('Keep me'), n: S.store._map.size };
  ctx.buildGen = () => { throw new Error('a generator bug'); };
  let threw = null, r = { alerts: [] };
  try { r = S.importText(JSON.stringify(CUB), 'cub.json'); } catch (e) { threw = e.message; }
  const stand = JSON.stringify(S.spec()) === stand0;
  const untouched = S.wip() === before.wip && S.slot('Keep me') === before.slot && S.store._map.size === before.n;
  const why = threw ? 'the import THREW (' + threw + ')' : !stand ? 'the stand now holds the file\u2019s plane (the next autosave writes a plane that throws)' :
              !untouched ? 'the autosave or a slot changed' : r.alerts.length !== 1 ? 'alerts ' + JSON.stringify(r.alerts) : !/not opened.*cannot be built/.test(r.alerts[0]) ? 'the message: ' + r.alerts[0] : '';
  return why;
}
{
  const why = sabotaged(false);
  ok(!why, 'A GENERATOR THAT THROWS on the file: the trial build refuses it with one message; the stand, the autosave and the slots untouched' + (why ? ': ' + why : ''));
}
// 4. (WS-464, plan 8.9 + 8.10) THE CAGE'S ROWS HELD TO THE EDITOR'S OWN TYPES, AND A LIVERY'S CONTENT CAPPED: the garage hands the
//    door its declared rows; a text, a list or a section where a number is declared falls back and is named, a row it does not
//    declare is left as it is, and no committed plane file is touched. A livery (or the worn finish) of a megabyte is left out
{
  const bad = [], G = require('./_cage_gen.js'), D = G.cageDefaults(), nums = Object.keys(D).filter(k => typeof D[k] === 'number').slice(0, 60);
  const sp = clone(CUB.spec); nums.forEach((k, i) => { sp.cage[k] = ['abc', [1], { x: 1 }][i % 3]; }); sp.cage.someLayerRow = 'kept'; sp.cage.waistY = null;
  const R = C.cardRead(JSON.stringify(Object.assign(clone(CUB), { spec: sp })), { source: 'fuzz', cage: D });
  const left = nums.filter(k => k !== 'waistY' && k in R.card.spec.cage), told = nums.filter(k => k !== 'waistY' && !R.report.adjusted.some(a => a.path === 'cage.' + k));
  if (left.length || told.length) bad.push(left.length + ' poisoned rows kept, ' + told.length + ' not named (' + left.concat(told).slice(0, 3).join(', ') + ')');
  if (R.card.spec.cage.someLayerRow !== 'kept' || R.card.spec.cage.waistY !== null) bad.push('a row it should leave alone was touched');
  const DIR = path.join(__dirname, 'fixtures', 'card_corpus'), hit = [];
  let big = 0, n = 0;
  for (const e of JSON.parse(fs.readFileSync(path.join(DIR, 'manifest.json'), 'utf8')).files) {
    const o = JSON.parse(fs.readFileSync(path.join(DIR, e.file), 'utf8')), r = C.cardRead(o, { source: 'fuzz', cage: D }); n++;
    if (!r.ok || r.report.adjusted.length) hit.push(e.file + ' ' + (r.ok ? r.report.adjusted[0].path : r.report.refused));
    for (const l of (o.liveries || []).concat([(o.spec || {}).paint, (o.spec || {}).finish])) big = Math.max(big, JSON.stringify(l || null).length);
  }
  if (hit.length) bad.push('a real file was touched: ' + hit.slice(0, 3).join(', '));
  if (!(big > 500 && C.CARD_LIMITS.livery > 10 * big)) bad.push('the livery cap ' + C.CARD_LIMITS.livery + ' is not well above the biggest real one (' + big + ')');
  const fat = { id: 'fat', name: 'Fat', paint: {}, finish: { decals: { t: Array(9).fill('x'.repeat(19000)) } } }, thin = { id: 'thin', name: 'Thin', paint: { base: 1 }, finish: null };
  const L = C.cardRead(JSON.stringify(Object.assign(clone(CUB), { liveries: [fat, thin], livery: 'thin', spec: Object.assign(clone(CUB.spec), { finish: fat.finish }) })), { source: 'fuzz' });
  if (!L.ok || L.card.liveries.length !== 1 || L.card.liveries[0].id !== 'thin' || L.card.spec.finish !== undefined || !L.report.adjusted.some(a => a.path === 'liveries') || !L.report.adjusted.some(a => a.path === 'finish')) bad.push('a livery past the cap: ' + JSON.stringify(L.report.adjusted).slice(0, 160));
  ok(!bad.length, 'the cage\u2019s rows are held to the types the editor declares (' + nums.length + ' poisoned, ' + n + ' real files untouched), a livery to ' + (C.CARD_LIMITS.livery / 1024) + ' KB (the biggest real one ' + big + ' characters)' + (bad.length ? ': ' + bad.join('; ') : ''));
  if (SELF) { const old = C.cardRead(JSON.stringify(Object.assign(clone(CUB), { spec: sp })), { source: 'fuzz' }); const inert = !nums.some(k => typeof old.card.spec.cage[k] === 'string'); console.log('  selftest the door without the editor\u2019s types: ' + (inert ? 'GREEN - inert' : 'red (ok)')); if (inert) fails++; }
}
console.log('  info   ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
if (SELF) {
  // (the old door lets 1e999 into the cage: the core's record writer then says "NOT saved - non-finite ..." on every one -
  //  the very failure; hushed here, counted by the check)
  const warn = console.warn; let hushed = 0; console.warn = () => { hushed++; };
  let O; try { O = garageDoor(H, true); } finally { console.warn = warn; }
  if (hushed) console.log('  info   the old door: ' + hushed + ' autosaves refused by the record writer (a non-finite value let in)');
  const hit = O.bad.length > 0;
  console.log('  selftest the door without the card contract: ' + (hit ? 'red (ok) - ' + O.bad.length + ' failures, e.g. ' + O.bad.slice(0, 2).join('; ') : 'GREEN - the checks are inert'));
  if (!hit) fails++;
  const sw = sabotaged(true);
  console.log('  selftest a throwing generator on the old door (no trial build): ' + (sw ? 'red (ok) - ' + sw : 'GREEN - inert')); if (!sw) fails++;
}
console.log('GATE CARDFUZZ: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);
