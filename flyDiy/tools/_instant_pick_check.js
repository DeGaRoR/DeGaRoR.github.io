#!/usr/bin/env node
// _instant_pick_check.js - GATE INSTANTPICK (EDIT-LOCAL, 22 Dec 2026): A PICK LANDS ON THE AEROPLANE IT LANDED ON BEFORE.
// A dropdown's choice, a box ticked, a stepper's step, a dial ticked in the instruments' list, the gear lever clicked in
// the shed now builds as a slider's release does (_cage_ui.js mkRow `pick` / CAGE_UI.buildPick: the layers whose
// recorded reads moved and the ones they feed, the rest kept), and two walks every build makes are bucketed by station
// (_cage_crew.js floorWalls' rays, _cage_wing.js wfSection: the same faces in the same order). In the page in node
// (tools/_page_node.js), on each build, each pick row is picked the player's way - the select's change, the box ticked
// and its change, the stepper's + (or - at its top) - three times, each from the build's own values built whole twice:
// once as it builds now, twice as it built before (CAGE_UI.pickFast = false: the whole build; EDITLOCAL_OFF: the
// buckets off). The editor's whole scene is fingerprinted each time (GATE INSTANT's fingerprint, tools/perf/
// garage_lag_same.js: every object in order, its type / name / visibility / matrix, a mesh's geometry counts and
// position / index sums, every material slot's look and uniforms) with the resolved spec. Any object now different
// from before is a FAIL; what the two before-ways themselves do not repeat is noise, counted apart. Each row says which
// way its build went now (a release plan, or whole and why).
// (Not the plain build's comparison GATE INSTANT makes: the first build after a change that moved the sit publishes in
//  the frame the previous draw measured, by design and on both ways - the Cub's floats ticked, 0.2 mm in uCraftInv.)
// THE COMMON STAND (23 Dec): before each way the build's own values are built whole, unpinned (the CG as the page holds it),
// until the scene's root and the spec stand still from one build to the next (--stand-max, 8); the new way runs between the
// two old ones, so what the order still leaves behind shows as noise. A stand that never stands still is not judged (a FAIL),
// and neither is a row whose two old ways do not reach the same spec (B against C: no common stand to judge A by, a FAIL).
// Usage: node --max-old-space-size=8192 tools/_instant_pick_check.js [--builds cub,dc3,cessna,pc6] [--only k1,k2]
//        [--all] [--max N] [--bvar pick|buckets] [--stand-max N] [--part i/n]
//   --part i/n: this process's rows only (round-robin by index of the plane's row list), for spreading one plane over
//   several workers; it prints 'PART i/n of <plane>: k of K rows' - the K must agree and the k's add up to K.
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
const PART = (opt('part', '') || '').match(/^(\d+)\/(\d+)$/);
if (opt('part', null) && !(PART && +PART[2] >= 1 && +PART[1] < +PART[2])) { console.error('bad --part ' + opt('part')); process.exit(2); }
// --bvar pick | buckets: a bisecting knob - the 'before' way drops only the pick (a whole build, the buckets on) or only
// the buckets (the pick, the buckets off); default both (what the gate holds)
const BVAR = opt('bvar', 'both');
const STAND_MAX = +opt('stand-max', 8);
// THE BEACONS' MIRRORS TURN WITH THE CLOCK (_cage_light.js driveRotor: the angle is the time's, set at each draw), not with
// the build: before each fingerprint every liRotor_ group is stood at its rest angle, the same for every way (the proof on
// master: the Cub's beacon mirror the only object off, on 7 rows of 30, at whatever angle the clock had reached)
// ...AND THE CREW AT ONE BREATH (23 Dec, pl-edit-pa3: 9 of the Cub's 30 rows read 60-100 % of their positions as noise -
// the crew's idle clip stepped at the page's clock, _cage_char.js tick): every live character stood at t = 0 of its clip too
const FREEZE = `(() => { const S = window.CAGE_SCENE; if (!S) return 0; let n = 0;
  S.traverse(o => { if (o.name && o.name.indexOf('liRotor_') === 0) { o.rotation.set(0, 0, 0); n++; } });
  const C = window.CAGE_CHAR; if (C && C.animAll) n += C.animAll(0);
  if (n) S.updateMatrixWorld(true); return n; })()`;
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
    log('== ' + bk + '  boot spec ' + hash() + '  chain ' + (W.CAGE_CHAIN ? (W.CAGE_CHAIN.ok ? 'ok' : 'NOT OK: ' + W.CAGE_CHAIN.why) + ', ' + W.CAGE_CHAIN.layers.length + ' layers' : 'absent'));
    // the floats' CG handshake (GATE INSTANT): the long builds read the CG the short way's last float build read
    const CGT = { CAGE_DATUM: {}, FLYDIY_CG_MODEL: {} }; let cgUsed = null, cgPin = null;
    for (const key of Object.keys(CGT)) { const r = CGT[key]; r.v = W[key];
      Object.defineProperty(W, key, { configurable: true, set(x) { r.v = x; }, get() { const v = cgPin ? cgPin[key] : r.v; r.read = v; return v; } }); }
    { let fv = W.CAGE_FLOAT; Object.defineProperty(W, 'CAGE_FLOAT', { configurable: true, get() { return fv; },
      set(x) { fv = x; if (x) cgUsed = { CAGE_DATUM: CGT.CAGE_DATUM.read, FLYDIY_CG_MODEL: CGT.FLYDIY_CG_MODEL.read }; } }); }
    // (pin: GATE INSTANT's own comparison reads the CG the short way's last float build read; the ways' common stand below
    //  reads the CG as the page holds it - a pin there carried the previous way's CG into the next way's stand: the sit 0.6 mm off)
    const long = (pin = true) => { U.sheetKeep = false; W.RELEASE_FAST_OFF = true; W.EDITLOCAL_OFF = true; cgPin = pin ? cgUsed : null;
      try { U.build(); } finally { U.sheetKeep = true; W.RELEASE_FAST_OFF = false; W.EDITLOCAL_OFF = false; cgPin = null; } };
    // the pick rows the editor shows now: id p_<key>, a select, a checkbox, or a stepper's text field between its - and +
    // shown: enabled and no ancestor hidden by its style (a row its `when` hides, a group the expert switch hides); a row
    // in a folded group counts - the builder unfolds it (the node page's offsetParent is null inside a folded <details>)
    const vis = e => { if (!e || e.disabled) return false; for (let n = e; n && n !== D; n = n.parentNode) if (n.style && n.style.display === 'none') return false; return true; };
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
    if (PART) { const K = rows.length, pi = +PART[1], pn = +PART[2]; rows = rows.filter((r, i) => i % pn === pi);
      log('PART ' + pi + '/' + pn + ' of ' + bk + ': ' + rows.length + ' of ' + K + ' rows'); }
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
    // THE SAME PICK, TWO WAYS, FROM THE SAME AEROPLANE. Each way starts from the build's own values built whole twice
    // (the sit settled, the frame measured from it), picks the row, lets the page's timers run, and is fingerprinted:
    // A = the pick as it builds now (a release, the buckets on); B and C = the pick as it built before EDIT-LOCAL (a
    // whole build, the buckets off), twice - what B and C themselves do not repeat is noise (the crew's idle pose).
    // A first build after a change that moved the sit publishes in the frame the previous draw measured - by design,
    // both ways alike - so the plain-build comparison of GATE INSTANT is not the question here: the question is whether
    // the edit lands on the aeroplane it landed on before.
    // (...and then built as the editor builds - its kept sheet on the stand: a pick after the long way's sheet would find
    //  'the sheet moved' and go whole)
    // THE COMMON STAND CONVERGES. A build measures the craft frame from where the previous draw put the mount, so the sit is a
    // fixed point reached over several builds: two whole builds left it where the way before had left it, to a few tenths of
    // a millimetre (the proof on master, where both ways are the same plain build: crewOn, aeroNose, hullOn ... read
    // DIFFER, the root's height 0.25 mm apart). The stand is built again until the scene's root and the resolved spec stand
    // still from one build to the next (STAND_MAX builds at most; a stand that never stops is said, and the row is not judged)
    const fpNow = () => { run(FREEZE); return JSON.parse(run(FP)); };
    const standKey = () => { const F = fpNow().out; return hash() + '|' + (F[0] || '') + '|' + (F[1] || '').slice(0, 400); };
    let standMiss = 0;
    const settle = async () => {
      let k0 = null, ok = false;
      for (let i = 0; i < STAND_MAX && !ok; i++) {
        long(false); await P.until(() => false, SETTLE); await noseSettled();
        const k = standKey(); ok = k === k0; k0 = k;
      }
      if (!ok) standMiss++;
      U.build(); await P.until(() => false, SETTLE); await noseSettled();
      return ok;
    };
    const way = async (r, old) => {
      await settle();
      U.pickFast = old && BVAR !== 'buckets' ? false : undefined; W.EDITLOCAL_OFF = !!old && BVAR !== 'pick';
      const rl0 = U.release ? U.release.n : 0, rw0 = U.release ? U.release.whole : 0;
      let backF;
      try { backF = pickOnce(r); } finally { U.pickFast = undefined; W.EDITLOCAL_OFF = false; }
      if (!backF) return null;
      const relN = U.release ? U.release.n - rl0 : 0, relW = U.release ? U.release.whole - rw0 : 0;
      const L = U.release && U.release.last;
      const relTxt = relN ? 'release plan [' + ((L && L.why) || '') + '; floor ' + ((L && L.floor) || '') + (L && L.sliced ? '; sliced ' + L.sliced : '') + '] '
        : relW ? 'whole (' + ((L && L.whole) || '') + ')' : 'whole';
      // (the old way's own sliced detail layers and the CG handshake: the timers run the same span both ways)
      U.pickFast = old && BVAR !== 'buckets' ? false : undefined; W.EDITLOCAL_OFF = !!old && BVAR !== 'pick';
      try { await P.until(() => false, SETTLE); await noseSettled(); } finally { U.pickFast = undefined; W.EDITLOCAL_OFF = false; }
      const out = { h: hash(), F: fpNow(), relTxt };
      backF();
      await P.until(() => false, SETTLE); await noseSettled();
      return out;
    };
    for (const r of rows) {
      const tR = Date.now(), miss0 = standMiss;
      // the new way runs BETWEEN the two old ones: whatever the order still leaves behind shows as B against C (noise)
      const B = await way(r, true);
      if (!B) { log(r.k.padEnd(14) + ' (no longer shown, or does not move)'); continue; }
      const A = await way(r, false), C = await way(r, true);
      if (!A || !C) { log(r.k.padEnd(14) + ' (a way could not pick it)'); bad++; continue; }
      if (standMiss > miss0) { log(r.k.padEnd(14) + ' (the stand did not stand still in ' + STAND_MAX + ' builds: not judged)'); bad++; continue; }
      if (B.h !== C.h) { log(r.k.padEnd(14) + ' (the old way did not repeat its spec: before ' + B.h + ' / ' + C.h + ', now ' + A.h + ': not judged)'); bad++; continue; }
      const a = A.F.out, b = B.F.out, c = C.F.out;
      const diffs = []; let noise = 0;
      for (let i = 0; i < Math.max(a.length, b.length); i++) {
        if (a[i] === b[i]) continue;
        if (a.length === b.length && b.length === c.length && b[i] !== c[i]) { noise++; continue; }
        diffs.push(i);
      }
      const same = !diffs.length && A.h === B.h;
      if (!same) bad++;
      rowsDone++;
      log(r.k.padEnd(14) + ' ' + r.kind.padEnd(6) + ' now: ' + A.relTxt.slice(0, 170) + '  objects ' + a.length + '/' + b.length + '  ' +
        (same ? 'same as before' : 'DIFFER ' + diffs.length + (A.h !== B.h ? ' + spec ' + A.h + ' vs ' + B.h : '')) + (noise ? '  (noise ' + noise + ')' : '') + '  (' + ((Date.now() - tR) / 1000).toFixed(0) + ' s)');
      for (const i of diffs.slice(0, 3)) { const x = a[i] || '(none)', y = b[i] || '(none)'; let k = 0; while (k < x.length && x[k] === y[k]) k++;
        log('   @' + i + ' now:    ' + x.slice(0, 50) + ' ..@' + k + ': ' + x.slice(Math.max(0, k - 60), k + 120) + '\n     before: ' + y.slice(0, 50) + ' ..@' + k + ': ' + y.slice(Math.max(0, k - 60), k + 120)); }
    }
    P.close();
    log('wall ' + bk + ': ' + ((Date.now() - tB) / 1000).toFixed(0) + ' s');
  }
  console.log(bad ? '  ' + bad + ' row(s) differ' : '  every pick (' + rowsDone + ' rows) landed on the aeroplane it landed on before EDIT-LOCAL');
  console.log(bad ? 'GATE INSTANTPICK: FAIL (' + bad + ' row(s) differ)' : 'GATE INSTANTPICK: PASS');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error('_instant_pick_check: ' + (e && e.stack || e)); console.log('GATE INSTANTPICK: FAIL (threw)'); process.exit(1); });
