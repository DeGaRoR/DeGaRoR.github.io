#!/usr/bin/env node
// _ctxrestore_check.js - GATE CTXRESTORE (WS-051, MOBILE-LOOP, 28 Nov 2026): THE GARAGE SURVIVES A PHONE'S TAB SWITCH.
// The user (the master register, WS-051): "On mobile Chrome, switch tabs to consult aircraft reference images, then
// return. Occasionally the browser reloads the garage and shading is corrupted: some parts become completely black ...
// A manual reload restores normal rendering." Two things a tab switch did to the garage, each held here, in the page in
// node (tools/_page_node.js) on the phone profile, the garage alone (?profile=phone&world=none):
//   1. A LOST AND RESTORED WEBGL CONTEXT: the studio's reflections (one PMREM render target, baked once: what lights
//      every metal panel and every pane of glass in the studio) came back empty - black. On 'webglcontextrestored' the
//      studio bakes them again (src/viewer/studio.js): the scene's environment is a NEW texture after the restore, and
//      STUDIO.restores counted it.
//   2. AN EDIT WAITING OUT THE AUTOSAVE'S 400 ms when the tab goes: the reload came back on the build before it. The
//      page going away (pagehide; visibilitychange to hidden alike) commits it now (src/viewer/garage.js flushTouch):
//      a row moved, then pagehide at once - the autosave (localStorage flydiy.wip) holds the new value. The negative
//      control: the same move WITHOUT the pagehide is not in the autosave at that moment (or the check proved nothing).
// Usage: node --max-old-space-size=8192 tools/_ctxrestore_check.js     (about 3 min; exit 1 on a failure)
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
// (JOIN-PARITY, L40R: the Cub named through the load door, tools/_load_build.js - the page then loads it as its autosave, its own chain)
const FILE = require('./_load_build.js').VALIDATED.cub.build;
(async () => {
  const { openPage } = require('./_page_node.js');
  let bad = 0;
  const ok = (c, s) => { console.log((c ? 'PASS ' : 'FAIL ') + s); if (!c) bad++; };
  const P = await openPage({ quiet: true, storage: { 'flydiy.wip': fs.readFileSync(path.join(ROOT, FILE), 'utf8') }, query: 'profile=phone&world=none&fleet=0' });
  const W = P.win, D = W.document, run = c => vm.runInContext(c, P.ctx);
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
  await P.until(() => !!W.CAGE_UI, 60000);
  await P.until(() => false, 4000);
  ok(!!(W.PROFILE && W.PROFILE.is && W.PROFILE.is('room', 'studio')), 'the page is on the phone profile (the studio room)');
  // 1. the context restored: the studio's environment baked again
  const S = W.STUDIO && W.STUDIO.last;   // (the hangar scene the studio dresses: app.js getHangar)
  const R = W.FLYDIY_RENDERER;
  const env0 = S && S.environment, n0 = W.STUDIO ? W.STUDIO.restores : -1, b0 = W.STUDIO ? W.STUDIO.bakes : -1;
  ok(!!(S && env0) && b0 >= 1, 'the garage scene stands in the studio with its baked reflections (scene.environment; bakes ' + b0 + ')');
  const cv = (R && R.domElement) || D.querySelector('canvas');
  ok(!!(cv && cv.dispatchEvent), 'the renderer\'s canvas is reachable');
  if (cv && cv.dispatchEvent) {
    cv.dispatchEvent(new W.Event('webglcontextlost'));
    cv.dispatchEvent(new W.Event('webglcontextrestored'));
    await P.until(() => false, 500);
  }
  const env1 = S && S.environment;
  ok(W.STUDIO && W.STUDIO.restores === n0 + 1, 'the restore re-baked the studio (STUDIO.restores ' + n0 + ' -> ' + (W.STUDIO && W.STUDIO.restores) + ')');
  ok(!!env1 && env1 !== env0 && W.STUDIO.bakes === b0 + 1, 'the scene\'s environment is a NEW texture after the restore (the old render target\'s pixels went with the context)');
  // 2. the autosave flushed on pagehide; the negative control first
  const wip = () => { try { return JSON.parse(W.localStorage.getItem('flydiy.wip')); } catch (e) { return null; } };
  const rowOf = j => { const c = j && j.spec && j.spec.cage; return c ? +c.wgSpan : NaN; };
  const el = D.getElementById('p_wgSpan');
  ok(!!el, 'the wing span slider exists');
  if (el) {
    const move = async v => { el.value = String(v); el.dispatchEvent(new W.Event('input')); el.dispatchEvent(new W.Event('change')); };
    const lo = +el.min, hi = +el.max, x0 = +el.value;
    // (the page settled: whatever was pending is written)
    await P.until(() => false, 1500);
    const vA = +(lo + (hi - lo) * 0.3).toFixed(2), vB = +(lo + (hi - lo) * 0.7).toFixed(2);
    await move(vA);
    const ctl = rowOf(wip());
    ok(Math.abs(ctl - vA) > 1e-6, 'the negative control: right after a move the autosave does NOT hold it yet (wgSpan ' + ctl + ', moved to ' + vA + ') - the 400 ms wait is real');
    await P.until(() => false, 1500);
    ok(Math.abs(rowOf(wip()) - vA) < 1e-6, 'after the pause the autosave holds it (wgSpan ' + rowOf(wip()) + ')');
    await move(vB);
    W.dispatchEvent(new W.Event('pagehide'));
    ok(Math.abs(rowOf(wip()) - vB) < 1e-6, 'a move followed AT ONCE by pagehide is in the autosave (wgSpan ' + rowOf(wip()) + ', moved to ' + vB + ')');
    await move(x0); await P.until(() => false, 1500);
  }
  try { P.close(); } catch (e) {}
  console.log('GATE CTXRESTORE: ' + (bad ? 'FAIL (' + bad + ')' : 'PASS'));
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error('_ctxrestore_check: ' + (e && e.stack || e)); console.log('GATE CTXRESTORE: FAIL (threw)'); process.exit(1); });
