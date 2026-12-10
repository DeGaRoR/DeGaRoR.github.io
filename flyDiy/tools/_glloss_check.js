#!/usr/bin/env node
// _glloss_check.js - GATE GLLOSS (* World, 10 Dec 2026): A LOST GRAPHICS CARD IS NEVER HIDDEN.
// Map reds forced WEBGL_lose_context in flight and gave it back: three uploads what it still holds, and the world gave its
// CPU copies back once uploaded (assets.js GPU_ONLY_GEO, house_tarr.js, the bakes drawn once) - no near ground, no clouds,
// buildings without walls, and not one error. What the page does about it, each file as it ships, in a vm:
//   1. THE FLIGHT LOG (src/viewer/flight_recorder.js): a loss and a restore are events with their time, the canvas, where the
//      player was, the preset and the browser's reason; in the header; written to the store at once; the NEXT session's header
//      names the loss before it (the player reloads, then saves the log); tools/analyze_log.js prints all of it.
// Usage: node tools/_glloss_check.js      (seconds; exit 1 on a failure)
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..'), src = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let bad = 0; const ok = (c, s) => { console.log((c ? '  ok   ' : '  FAIL ') + s); if (!c) bad++; };

// a window whose events are fired by hand, its storage handed in, and an IndexedDB that answers at once and keeps every put
function logPage(store, o) {
  o = o || {}; const L = {}, puts = [];
  const rq = v => { const r = { result: v }; Promise.resolve().then(() => r.onsuccess && r.onsuccess()); return r; };
  const os = name => ({ put: (val, key) => { puts.push({ store: name, key, val: JSON.parse(JSON.stringify(val)) }); }, getAllKeys: () => rq([]), get: () => rq(null), getAll: () => rq([]), delete: () => rq(null) });
  const idb = { open: () => rq({ transaction: () => ({ objectStore: os }), createObjectStore() {} }) };
  const clock = { t: 5000 };
  const w = { location: { search: o.q || '', pathname: '/' }, localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
    document: { hidden: false, visibilityState: 'visible', readyState: 'complete', body: null, addEventListener() {}, getElementById: () => null, hasFocus: () => true },
    addEventListener: (k, f) => { (L[k] = L[k] || []).push(f); }, BOOT: { state: 'gone', log: [] }, GFX: { get: () => ({ preset: 'retro' }) }, FLYDIY_HOLDS: () => ({ inGarage: !!o.garage }) };
  w.window = w;
  const ctx = { window: w, performance: { now: () => clock.t, timeOrigin: 0 }, indexedDB: idb, IDBKeyRange: { bound: () => ({}) }, setInterval: () => 0, setTimeout: () => 0, clearTimeout() {}, console, Date, JSON, Math, Promise, URL };
  Object.assign(ctx, { location: w.location, localStorage: w.localStorage, document: w.document });
  vm.runInNewContext(src('src/viewer/flight_recorder.js'), ctx);
  return { w, puts, clock, REC: w.FLIGHT_REC, fire: (k, e) => (L[k] || []).forEach(f => f(e)), on: k => (L[k] || []).length };
}
const tick = () => new Promise(r => setImmediate(r));

(async () => {
  console.log('GATE GLLOSS');
  // ---- 1. the flight log ------------------------------------------------------------------------------------------------
  { const store = {}, P = logPage(store); await tick();
    ok(P.REC.header().glLoss === null, '1a no loss: the header says nothing of one');
    const n0 = P.puts.length; P.clock.t = 61234;
    P.fire('webglcontextlost', { target: { id: 'c' }, statusMessage: 'GPU reset' });
    const e = P.REC.events(1)[0], evPut = P.puts.slice(n0).filter(p => p.store === 'events');
    ok(e[0] === 61234 && e[1] === 'contextlost' && /^c, flight, retro, GPU reset$/.test(e[3]), '1b the loss is an event with its time, the canvas, where, the preset and the browser\'s reason (' + JSON.stringify(e) + ')');
    ok(evPut.some(p => p.val.some(x => x[1] === 'contextlost')) && P.puts.slice(n0).some(p => p.store === 'sessions' && p.val.glLoss && p.val.glLoss.lost.length === 1), '1c the event and the header are in the store at once, not at its next 5 s');
    P.clock.t = 63234; P.fire('webglcontextrestored', { target: { id: 'c' } });
    const h = P.REC.header().glLoss;
    ok(P.REC.events(1)[0][1] === 'contextrestored' && P.REC.events(1)[0][0] === 63234 && h.lost.length === 1 && h.restored.length === 1 && h.lost[0].t === 61234 && /^\d{4}-\d\d-\d\dT/.test(h.lost[0].at), '1d the restore too; the header holds both, with the clock time');
    // the player reloads: the next session's log names the loss before it, once
    const Q = logPage(store, { garage: true }); const b = Q.REC.header().glLoss;
    ok(b && b.before && b.before.sid === P.REC.header().sid && b.before.where === 'flight' && b.before.preset === 'retro' && !b.lost.length, '1e after the reload the new session\'s header names the loss of the session before');
    ok(logPage(store).REC.header().glLoss === null, '1f and the session after that one no longer does');
    Q.fire('webglcontextlost', { target: { id: 'c' } });
    ok(/^c, garage, retro$/.test(Q.REC.events(1)[0][3]), '1g a loss in the garage says so; no reason given: none written');
    const O = logPage({}, { q: '?rec=0' }); ok(O.on('webglcontextlost') === 0, '1h the recorder off (?rec=0): no listener');
    const A = require('./analyze_log.js'), read = X => { for (let i = 0; i < 40; i++) { X.clock.t += 16; X.REC.begin(X.clock.t, { steps: 1 }); X.REC.end(true, [0, 10, 0]); } return A.report(A.analyze(JSON.parse(X.REC.rec.logParts().join('')))); };
    const r1 = read(P), r2 = read(logPage(Object.assign({}, { 'flydiy.gl.lost': JSON.stringify(Object.assign({ sid: 'S-before' }, h.lost[0])) }))), r3 = read(logPage({}));
    ok(/THE GRAPHICS CARD LOST: 1 /.test(r1) && /LOST at 61\.2 s \(c, flight, retro, GPU reset\)/.test(r1) && /given back at 63\.2 s/.test(r1) && /THE GRAPHICS CARD LOST: 0\n  and in the session BEFORE this one \(S-before\)/.test(r2) && /THE GRAPHICS CARD LOST: 0\nLONG TASKS/.test(r3),
      '1i analyze_log.js on the saved log: the loss and the restore with their times, the session before, and 0 on a clean log');
  }
  console.log('GATE GLLOSS: ' + (bad ? 'FAIL (' + bad + ')' : 'PASS'));
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e && e.stack || e); console.log('GATE GLLOSS: FAIL (threw)'); process.exit(1); });
