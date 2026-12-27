#!/usr/bin/env node
// _dragpause_check.js - GATE DRAGPAUSE (A0 + Perf Lead 27 Dec, from ASTRA-SLIDER run 1 on the 1660: the 350 ms pause built
// the WHOLE aeroplane - 1.2 s - under a hand resting with the button down, then the next tick re-measured the stand). Now
// the pause is the free hand's only (_cage_ui.js DRAGPAUSE); the exact build is the release's, or CAGE_UI.settle()'s for
// anything that needs it before the hand lets go. In the page in node (tools/_page_node.js) on the Cessna 172, the roof y
// row (a cage row: its ticks deform the stand) dragged the player's way:
//   HELD     press, 4 ticks, the hand rests 600 ms with the button down: NO build fires (no 'pause' edit, the stand's
//            sheet the same object), the drag still owed (CAGE_UI.dragging())
//   SETTLE   still held, CAGE_UI.settle() (a save / a slot's load / the flight's capture ask it): the aeroplane is the
//            plain build's (the scene's fingerprint - garage_lag_same.js's - and the resolved spec, against the long way)
//   RELEASE  a second drag back, a rest, the release: the plain build's aeroplane, the value where the hand left it
//   UNDO     one undo after it: the value before that drag, the plain build's aeroplane
//   OLD      ?dragpause=1's switch (CAGE_UI.dragPause = true): the rest builds again (the old way still there)
//   CALLERS  garage.js saveAs and loadSlot, _cage_join.js snapshotAt ask CAGE_UI.settle(); the window's blur lets a press go
// --selftest: the HELD verdict read on the OLD run must be red, and three source mutants must be red (the page is not
// booted again for them).   node --max-old-space-size=4096 tools/_dragpause_check.js [--selftest]
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..');
const SELF = process.argv.includes('--selftest');
const FP = fs.readFileSync(path.join(__dirname, 'perf', 'garage_lag_same.js'), 'utf8').match(/const FP = `([\s\S]*?)`;\n/)[1];
const BUILD = 'builds/cessna172r_2026-11-08.json', ROW = 'roofY';
const log = s => console.log('  ' + s);
let red = 0;
const row = (id, ok, what) => { if (!ok) red++; log((ok ? 'ok  ' : 'RED ') + id + ': ' + what); return ok; };

// CALLERS: the source holds the asks (read, never run)
function callers(src) {
  const ui = src.ui, gar = src.garage, join = src.join;
  const g1 = /const saveAs = name => \{\s*if \(!name\) return;\s*try \{ if \(window\.CAGE_UI && window\.CAGE_UI\.settle\) window\.CAGE_UI\.settle\(\); \}/.test(gar);
  const g2 = /const loadSlot = n => \{\s*try \{ if \(window\.CAGE_UI && window\.CAGE_UI\.settle\) window\.CAGE_UI\.settle\(\); \}/.test(gar);
  // (the capture settles, then flushes through the public CAGE_UI.sliceFlush - GATE FLYPOSE's harness hooks that door)
  const j1 = /const snapshotAt = spec => \{[\s\S]{0,600}?U\.settle\(\); if \(U && typeof U\.sliceFlush === 'function'\) U\.sliceFlush\(\);/.test(join);
  const u1 = /window\.addEventListener\('blur', up\)/.test(ui) && /settle: settleNow/.test(ui);
  const u2 = /if \(DRAG_LATE && !\(DRAG_ON && \(bOn \|\| !pauseUnderHand\(\)\)\)\) dragSettleSoon\(\);/.test(ui);
  return { ok: g1 && g2 && j1 && u1 && u2, what: 'saveAs ' + g1 + ', loadSlot ' + g2 + ', snapshotAt ' + j1 + ', blur + export ' + u1 + ', the tick no pause under a hand ' + u2 };
}
const SRC = { ui: fs.readFileSync(path.join(__dirname, '_cage_ui.js'), 'utf8'), garage: fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'garage.js'), 'utf8'),
  join: fs.readFileSync(path.join(__dirname, '_cage_join.js'), 'utf8') };

(async () => {
  console.log('GATE DRAGPAUSE: no whole build under a held hand; the exact aeroplane on release, on settle(), after an undo');
  const c = callers(SRC); row('CALLERS', c.ok, c.what);
  const { openPage } = require('./_page_node.js');
  const P = await openPage({ quiet: true, storage: { 'flydiy.wip': fs.readFileSync(path.join(ROOT, BUILD), 'utf8') }, query: 'fleet=0' });
  const W = P.win, D = W.document, run = c2 => vm.runInContext(c2, P.ctx);
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
  await P.until(() => !!W.CAGE_UI, 60000);
  await P.until(() => false, 6000);
  W.requestAnimationFrame = fn => (fn && fn.name === 'tick' && W.TANK_NOSE_PENDING && W.TANK_NOSE_PENDING() ? W.setTimeout(fn, 16) : 0);
  const noseSettled = () => P.until(() => !(W.TANK_NOSE_PENDING && W.TANK_NOSE_PENDING()) && !(W.TANK_COMMIT_PENDING && W.TANK_COMMIT_PENDING()), 60000);
  const hash = () => { try { return crypto.createHash('sha1').update(JSON.stringify(W.CAGE_JOIN.export())).digest('hex').slice(0, 16); } catch (e) { return 'ERR ' + e.message; } };
  const U = W.CAGE_UI, Ev = W.Event, PE = W.PointerEvent || W.Event, el = D.getElementById('p_' + ROW);
  if (!el) { row('PAGE', false, 'no p_' + ROW + ' slider'); process.exit(1); }
  const edits = []; { const R = W.FLIGHT_REC, o = R.event.bind(R); R.event = function (k, ms, d) { if (k === 'gedit') edits.push(d && d.how); return o(k, ms, d); }; }
  // the long way (INSTANT's): the sheet built, nothing kept; a difference the long way itself does not repeat is noise
  const long = () => { U.sheetKeep = false; W.RELEASE_FAST_OFF = true; try { U.build(); } finally { U.sheetKeep = true; W.RELEASE_FAST_OFF = false; } };
  const sameAsLong = async tag => {
    await P.until(() => false, 1500); await noseSettled();
    const hA = hash(), A = JSON.parse(run(FP));
    long(); await noseSettled(); const hB = hash(), B = JSON.parse(run(FP));
    long(); await noseSettled(); const C = JSON.parse(run(FP));
    const diffs = []; let noise = 0;
    for (let i = 0; i < Math.max(A.out.length, B.out.length); i++) {
      if (A.out[i] === B.out[i]) continue;
      if (A.out.length === B.out.length && B.out.length === C.out.length && (B.out[i] !== C.out[i] || A.out[i] === C.out[i])) { noise++; continue; }
      diffs.push(i);
    }
    return { same: !diffs.length && hA === hB, what: 'objects ' + A.out.length + '/' + B.out.length + (diffs.length ? ', DIFFER ' + diffs.length : ', same') + (hA !== hB ? ', spec ' + hA + ' vs ' + hB : '') + (noise ? ' (' + noise + ' noise)' : '') };
  };
  const st = +el.step || 0.005, lo = +el.min, hi = +el.max;
  const press = () => { el.dispatchEvent(new PE('pointerdown')); };
  const ticks = async (from, dir) => { for (let i = 1; i <= 4; i++) { el.value = String(Math.min(hi, Math.max(lo, from + dir * st * 2 * i))); el.dispatchEvent(new Ev('input', { bubbles: true })); await P.until(() => false, 30); } };
  const release = async () => { el.dispatchEvent(new Ev('change', { bubbles: true })); W.dispatchEvent(new PE('pointerup')); if (U.releaseFlush) U.releaseFlush(); };
  // one held rest: what it built
  const heldRest = async from => {
    const df0 = U.preview.deform; press(); await ticks(from, 1);
    const deformed = U.preview.deform - df0, sheet = U.lastSheet, e0 = edits.length;
    await P.until(() => false, 600);
    const built = edits.slice(e0).filter(h => h && h !== 'drag');
    return { deformed, built, sheetKept: U.lastSheet === sheet, owed: !!(U.dragging && U.dragging()) };
  };
  const heldOk = h => !h.built.length && h.sheetKept && h.owed && h.deformed === 4;
  const heldTxt = h => 'deformed ' + h.deformed + '/4, the rest built [' + h.built.join(', ') + '], the stand\'s sheet kept ' + h.sheetKept + ', the drag owed ' + h.owed;

  const x0 = +el.value;
  // HELD + SETTLE
  const h = await heldRest(x0);
  row('HELD', heldOk(h), heldTxt(h));
  U.settle();
  const s1 = await sameAsLong('settle');
  row('SETTLE', s1.same && Math.abs(U.P[ROW] - (x0 + st * 8)) < 1e-9, 'settle() with the hand down -> roof y ' + U.P[ROW].toFixed(3) + ', ' + s1.what);
  await release();
  // RELEASE: a second drag back, a rest, the release
  const x1 = +el.value; await P.until(() => false, 1500);
  press(); await ticks(x1, -1); await P.until(() => false, 600); await release();
  const s2 = await sameAsLong('release');
  const want2 = Math.min(hi, Math.max(lo, x1 - st * 8));
  row('RELEASE', s2.same && Math.abs(U.P[ROW] - want2) < 1e-9, 'roof y ' + U.P[ROW].toFixed(3) + ' (the hand left it at ' + want2.toFixed(3) + '), ' + s2.what);
  // UNDO one step
  await P.until(() => false, 2500);
  const HI = W.EDIT_HISTORY;
  if (!HI || !HI.undo) row('UNDO', false, 'no EDIT_HISTORY on the page');
  else { HI.undo(); const s3 = await sameAsLong('undo');
    row('UNDO', s3.same && Math.abs(U.P[ROW] - x1) < 1e-9, 'one undo -> roof y ' + U.P[ROW].toFixed(3) + ' (before that drag ' + x1.toFixed(3) + '), ' + s3.what); }
  // OLD: the switch brings the pause back
  U.dragPause = true;
  const x2 = +el.value; await P.until(() => false, 1500);
  const o = await heldRest(x2);
  await release(); U.dragPause = null;
  row('OLD', o.built.includes('pause'), '?dragpause=1 (CAGE_UI.dragPause): ' + heldTxt(o));
  if (SELF) {
    const mt = (name, ok) => { log('selftest: "' + name + '" -> ' + (ok ? 'red' : 'NOT RED')); if (!ok) red++; };
    mt('the HELD verdict on the old way', !heldOk(o));
    const mut = (k, a, b) => { const S = Object.assign({}, SRC); if (S[k].split(a).length !== 2) return false; S[k] = S[k].replace(a, b); return !callers(S).ok; };
    mt('saveAs without settle', mut('garage', "  const saveAs = name => {\n    if (!name) return;\n    try { if (window.CAGE_UI && window.CAGE_UI.settle) window.CAGE_UI.settle(); }", "  const saveAs = name => {\n    if (!name) return;\n    try { }"));
    mt('the flight capture without settle', mut('join', 'if (U && typeof U.settle === \'function\') U.settle(); ', ''));
    mt('the flight capture without the public flush (GATE FLYPOSE\'s door)', mut('join', 'if (U && typeof U.sliceFlush === \'function\') U.sliceFlush(); } catch', '} catch'));
    mt('the pause under a hand back', mut('ui', 'if (DRAG_LATE && !(DRAG_ON && (bOn || !pauseUnderHand()))) dragSettleSoon();', 'if (DRAG_LATE && !(bOn && DRAG_ON)) dragSettleSoon();'));
  }
  console.log('GATE DRAGPAUSE: ' + (red ? 'FAIL (' + red + ')' : 'PASS'));
  process.exit(red ? 1 : 0);
})().catch(e => { console.log('GATE DRAGPAUSE: FAIL (threw ' + (e && e.stack || e) + ')'); process.exit(1); });
