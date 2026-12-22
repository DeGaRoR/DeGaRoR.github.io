#!/usr/bin/env node
// _instant_pick_check.js - GATE INSTANTPICK (EDIT-LOCAL, 22 Dec 2026): A PICK ENDS ON THE PLAIN BUILD'S AEROPLANE.
// A dropdown's choice, a box ticked, a stepper's step now builds as a slider's release does (_cage_ui.js mkRow `pick`:
// the layers whose recorded reads moved and the ones they feed, the rest kept), and two walks every build makes are
// bucketed by station (_cage_crew.js floorWalls' rays, _cage_wing.js wfSection: the same faces in the same order).
// In the page in node (tools/_page_node.js), on each build, each pick row is picked the player's way - the select's
// change, the box's click, the stepper's + (or - at its top) - and the editor's whole scene is fingerprinted (GATE
// INSTANT's fingerprint, tools/perf/garage_lag_same.js: every object in order, its type / name / visibility / matrix,
// a mesh's geometry counts and position / index sums, every material slot's look and uniforms) with the resolved spec;
// then the SAME parameters are built the long way twice - the sheet built, nothing kept, every RELEASE-FAST cache off
// (RELEASE_FAST_OFF) and the station buckets off (EDITLOCAL_OFF). Any object the short way leaves different from the
// long way is a FAIL (an object the long way itself does not repeat is noise, counted apart). Each row says which way
// its build went (a release plan, or whole and why). The row is then picked back the same way.
// Usage: node --max-old-space-size=8192 tools/_instant_pick_check.js [--builds cub,dc3,cessna,pc6] [--only k1,k2]
//        [--all] [--max N] [--old]
//   default rows: the gear's (retract, fold, the third wheel) and the stepper rows the user named (cabin windows),
//   where the build shows them; --all: every visible pick row of the editor (--max caps it). Exit 1 on any difference.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] !== undefined && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const BUILDS = { cub: 'builds/cub_2026-09-20_corrected.json', dc3: 'builds/candidates/dc3_2026-10.json',
  cessna: 'builds/cessna172r_2026-11-08.json', pc6: 'builds/candidates/pc6_drafting_2026-11-11.json' };
const WANT = opt('builds', 'cub,dc3,cessna,pc6').split(',');
const SHD = require('./_shard.js');
const ALL = argv.includes('--all'), MAX = +opt('max', 400);
const ONLY = opt('only', null) ? opt('only').split(',') : null;
const DEFAULT_ROWS = ['gearRetract', 'gearFold', 'gearTri', 'paxWinN', 'gearType', 'gearFloats', 'lever', 'lightSw', 'dial'];
const log = s => console.log('  ' + s);
const SETTLE = +opt('settle', 1500);
const FP = fs.readFileSync(path.join(__dirname, 'perf', 'garage_lag_same.js'), 'utf8').match(/const FP = `([\s\S]*?)`;\n/)[1];

(async () => {
  const { openPage } = require('./_page_node.js');
  let bad = 0, rowsDone = 0;
  for (const bk of WANT) {
    if (!SHD.take()) continue;
    const tB = Date.now();
    const storage = { 'flydiy.wip': fs.readFileSync(path.join(ROOT, BUILDS[bk] || bk), 'utf8') };
    const P = await openPage({ quiet: true, storage, query: 'fleet=0' });
    const W = P.win, D = W.document, run = c => vm.runInContext(c, P.ctx);
    await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
    await P.until(() => !!W.CAGE_UI, 60000);
    await P.until(() => false, 6000);
    // (GATE INSTANT -28: the nose tank's shaping runs in rAF slices; it gets its frames, and each way is read once settled)
    W.requestAnimationFrame = fn => (fn && fn.name === 'tick' && W.TANK_NOSE_PENDING && W.TANK_NOSE_PENDING() ? W.setTimeout(fn, 16) : 0);
    const noseSettled = () => P.until(() => !(W.TANK_NOSE_PENDING && W.TANK_NOSE_PENDING()), 60000);
    const hash = () => { try { return crypto.createHash('sha1').update(JSON.stringify(W.CAGE_JOIN.export())).digest('hex').slice(0, 16); } catch (e) { return 'ERR ' + e.message; } };
    const U = W.CAGE_UI, Ev = W.Event;
    // --old: the short way is the pick as it was before EDIT-LOCAL (a whole build, the buckets off) - a row red both ways is not this change's
    const OLD = argv.includes('--old'); if (OLD) { U.pickFast = false; W.EDITLOCAL_OFF = true; log('--old: picks build whole, buckets off'); }
    log('== ' + bk + '  boot spec ' + hash() + '  chain ' + (W.CAGE_CHAIN ? (W.CAGE_CHAIN.ok ? 'ok' : 'NOT OK: ' + W.CAGE_CHAIN.why) + ', ' + W.CAGE_CHAIN.layers.length + ' layers' : 'absent'));
    // the floats' CG handshake (GATE INSTANT): the long builds read the CG the short way's last float build read
    const CGT = { CAGE_DATUM: {}, FLYDIY_CG_MODEL: {} }; let cgUsed = null, cgPin = null;
    for (const key of Object.keys(CGT)) { const r = CGT[key]; r.v = W[key];
      Object.defineProperty(W, key, { configurable: true, set(x) { r.v = x; }, get() { const v = cgPin ? cgPin[key] : r.v; r.read = v; return v; } }); }
    { let fv = W.CAGE_FLOAT; Object.defineProperty(W, 'CAGE_FLOAT', { configurable: true, get() { return fv; },
      set(x) { fv = x; if (x) cgUsed = { CAGE_DATUM: CGT.CAGE_DATUM.read, FLYDIY_CG_MODEL: CGT.FLYDIY_CG_MODEL.read }; } }); }
    const long = () => { U.sheetKeep = false; W.RELEASE_FAST_OFF = true; W.EDITLOCAL_OFF = true; cgPin = cgUsed;
      try { U.build(); } finally { U.sheetKeep = true; W.RELEASE_FAST_OFF = false; W.EDITLOCAL_OFF = OLD; cgPin = null; } };
    // the pick rows the editor shows now: id p_<key>, a select, a checkbox, or a stepper's text field between its - and +
    const vis = e => e && e.offsetParent !== null && !e.disabled;
    const rowsNow = () => {
      const out = [];
      for (const e of D.querySelectorAll('[id^="p_"]')) {
        const k = e.id.slice(2);
        if (e.tagName === 'SELECT') { if (vis(e) && e.options.length > 1) out.push({ k, kind: 'select' }); }
        else if (e.type === 'checkbox') { if (vis(e)) out.push({ k, kind: 'check' }); }
        else if (e.type === 'text' && e.className === 'v' && e.previousElementSibling && e.nextElementSibling &&
                 e.previousElementSibling.tagName === 'BUTTON' && e.nextElementSibling.tagName === 'BUTTON') { if (vis(e)) out.push({ k, kind: 'step' }); }
      }
      // the instruments' list (_cage_panel.js: a dial's box commits through CAGE_UI.buildPick): one pseudo-row
      // the gear lever clicked in the shed (app.js edSwitchClick: gearPos 0 / 1, CAGE_UI.buildPick): one pseudo-row
      if (U.P && +U.P.gearRetract && U.buildPick) out.push({ k: 'lever', kind: 'lever' });
      if (W.CAGE_PANEL && W.CAGE_PANEL.panel) { try { W.CAGE_PANEL.panel(); } catch (e) {} if (dialBox()) out.push({ k: 'dial', kind: 'dial' }); }
      return out;
    };
    const dialFold = () => [...D.querySelectorAll('details[data-g="instruments"] details')].find(d => /^dials/.test(((d.querySelector('summary') || {}).textContent) || ''));
    const dialBox = name => { const f = dialFold(); if (!f) return null; const cbs = [...f.querySelectorAll('input[type=checkbox]')];
      return name ? cbs.find(c => c.parentElement && c.parentElement.firstChild && c.parentElement.firstChild.textContent === name) : cbs.find(c => !c.checked); };
    let rows = rowsNow();
    const want = ONLY || (ALL ? null : DEFAULT_ROWS);
    if (want) rows = rows.filter(r => want.includes(r.k));
    rows = rows.slice(0, MAX);
    log('pick rows: ' + rows.map(r => r.k + '(' + r.kind + ')').join(' '));
    // one pick, the player's way; returns a function that picks it back. (A box is ticked as a browser ticks it: the
    // node page's click() only dispatches 'click' - tools/_page_dom.js - so the box turns and its 'change' is told here)
    const tick = c => { c.checked = !c.checked; c.dispatchEvent(new Ev('change')); };
    const pickOnce = r => {
      const e = D.getElementById('p_' + r.k);
      if (r.kind !== 'dial' && r.kind !== 'lever' && !vis(e)) return null;
      if (r.kind === 'select') { const i0 = e.selectedIndex, n = e.options.length; e.selectedIndex = (i0 + 1) % n; e.dispatchEvent(new Ev('change'));
        return () => { const e2 = D.getElementById('p_' + r.k); if (!e2) return; e2.selectedIndex = i0; e2.dispatchEvent(new Ev('change')); }; }
      if (r.kind === 'lever') { const P0 = U.P, g0 = P0.gearPos; const flip = () => { P0.gearPos = +P0.gearPos > 0.5 ? 0 : 1; if (U.syncSliders) U.syncSliders(); U.buildPick(); };
        flip(); return () => { P0.gearPos = g0; if (U.syncSliders) U.syncSliders(); U.buildPick(); }; }
      if (r.kind === 'dial') { const c = dialBox(); if (!c) return null; const name = c.parentElement.firstChild.textContent; tick(c);
        return () => { const c2 = dialBox(name); if (c2) tick(c2); }; }
      if (r.kind === 'check') { tick(e); return () => { const e2 = D.getElementById('p_' + r.k); if (e2) tick(e2); }; }
      const bm = e.previousElementSibling, bp = e.nextElementSibling, v0 = e.value;
      bp.click(); let back = bm;
      if (e.value === v0) { bm.click(); back = bp; }               // at its top: one step down
      if (e.value === v0) return null;                             // a stepper that does not move
      return () => { back.click(); };
    };
    for (const r of rows) {
      const tR = Date.now();
      const rl0 = U.release ? U.release.n : 0, rw0 = U.release ? U.release.whole : 0;
      const backF = pickOnce(r);
      if (!backF) { log(r.k.padEnd(14) + ' (no longer shown, or does not move)'); continue; }
      const relN = U.release ? U.release.n - rl0 : 0, relW = U.release ? U.release.whole - rw0 : 0;
      const L = U.release && U.release.last;
      const relTxt = relN ? 'release plan [' + ((L && L.why) || '') + '; floor ' + ((L && L.floor) || '') + (L && L.sliced ? '; sliced ' + L.sliced : '') + '] ' + ((L && L.ms) || '') + ' ms'
        : relW ? 'whole (' + ((L && L.whole) || '') + ')' : 'none';
      await P.until(() => false, SETTLE);
      await noseSettled();
      const hA = hash(), A = JSON.parse(run(FP));
      long(); await noseSettled();
      const hB = hash(), B = JSON.parse(run(FP));
      long(); await noseSettled();
      const C = JSON.parse(run(FP));
      const diffs = []; let noise = 0;
      for (let i = 0; i < Math.max(A.out.length, B.out.length); i++) {
        if (A.out[i] === B.out[i]) continue;
        if (A.out.length === B.out.length && B.out.length === C.out.length && (B.out[i] !== C.out[i] || A.out[i] === C.out[i])) { noise++; continue; }
        diffs.push(i);
      }
      const same = !diffs.length && hA === hB;
      if (!same) bad++;
      rowsDone++;
      log(r.k.padEnd(14) + ' ' + r.kind.padEnd(6) + ' ' + relTxt.slice(0, 150) + '  objects ' + A.out.length + '/' + B.out.length + '  ' +
        (same ? 'same' : 'DIFFER ' + diffs.length + (hA !== hB ? ' + spec ' + hA + ' vs ' + hB : '')) + (noise ? '  (noise ' + noise + ')' : '') + '  (' + ((Date.now() - tR) / 1000).toFixed(0) + ' s)');
      for (const i of diffs.slice(0, 3)) { const a = A.out[i] || '(none)', b = B.out[i] || '(none)'; let c = 0; while (c < a.length && a[c] === b[c]) c++;
        log('   @' + i + ' short: ' + a.slice(0, 50) + ' ..@' + c + ': ' + a.slice(Math.max(0, c - 60), c + 120) + '\n     long:  ' + b.slice(0, 50) + ' ..@' + c + ': ' + b.slice(Math.max(0, c - 60), c + 120)); }
      // picked back the player's way (a pick again), then settled: the next row starts from the build's own values
      backF();
      await P.until(() => false, SETTLE);
      await noseSettled();
    }
    P.close();
    log('wall ' + bk + ': ' + ((Date.now() - tB) / 1000).toFixed(0) + ' s');
  }
  console.log(bad ? '  ' + bad + ' row(s) differ' : '  every pick (' + rowsDone + ' rows) ended on the plain build\'s aeroplane');
  console.log(bad ? 'GATE INSTANTPICK: FAIL (' + bad + ' row(s) differ)' : 'GATE INSTANTPICK: PASS');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error('_instant_pick_check: ' + (e && e.stack || e)); console.log('GATE INSTANTPICK: FAIL (threw)'); process.exit(1); });
