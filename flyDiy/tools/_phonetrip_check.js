#!/usr/bin/env node
// _phonetrip_check.js - GATE PHONETRIP (WS-086 + WS-096, MOBILE-LOOP 3, 29 Nov 2026): THE PHONE'S TEST FLIGHT IN ONE PAGE.
// The user (the master register, WS-086): "Garage -> test -> garage -> modify -> test. Use only a runway and aircraft ...
// one loading sequence instead of two successive screens, with near-instant later transitions after the first load.
// Consider retaining the test environment". On the phone the test flight was its own page (profile.js flyStart / flyEnd:
// two page loads a round trip). PROFILE trip 'page' (?phtrip=1) boots the garage page on the test field, built behind the
// garage (garage-first), and flies the in-page roll-out / roll-in. Held here, in the page in node (tools/_page_node.js):
//   1. ?profile=phone&phtrip=1: the world is the test field (FLYDIY_WORLD), the garage comes up (BOOT gone, the studio);
//      the phone's Test (PHONE_FLY_UX.ask - the menu's / the plaque's / the bench's way) rolls out IN THE PAGE (a
//      FLYDIY_TRIPS 'rollout' done, the shed left), the aeroplane flies (the sim's time rises), the way back (#bHangar2)
//      rolls in (a 'rollin' done, the shed again); a second Test and back the same - and NOTHING reloaded the page
//      (location.reload / replace never called; no flight intent stored in sessionStorage). The trips' ms printed.
//      THE HOLD (the S20, 29 Nov: no KHR_parallel_shader_compile, the world's links froze its garage up to 10.4 s): on a driver
//      without parallel compile the world is NOT built behind the garage - armed and held (gfS.held), the first Test builds it
//      under the roll-out's screen, and it is built after; with parallel compile it builds behind, as on the desktop.
//   2. ?profile=phone (trip 'reload', the default until the S20 times the switch): the garage alone (FLYDIY_WORLD 'none'),
//      Test stores the intent and reloads, as since G3791 - unchanged.
// Usage: node --max-old-space-size=8192 tools/_phonetrip_check.js     (several minutes; exit 1 on a failure)
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
// (JOIN-PARITY, L40R: the Cub named through the load door, tools/_load_build.js - the page then loads it as its autosave, its own chain)
const FILE = require('./_load_build.js').VALIDATED.cub.build;
let bad = 0;
const ok = (c, s) => { console.log((c ? 'PASS ' : 'FAIL ') + s); if (!c) bad++; };
async function load(query) {
  const { openPage } = require('./_page_node.js');
  const P = await openPage({ quiet: true, storage: { 'flydiy.wip': fs.readFileSync(path.join(ROOT, FILE), 'utf8') }, query });
  const W = P.win;
  const R = { reload: 0, replace: 0 };
  try { W.location.reload = () => { R.reload++; }; W.location.replace = () => { R.replace++; }; } catch (e) {}
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000);
  await P.until(() => !!W.CAGE_UI, 60000);
  await P.until(() => false, 3000);
  return { P, W, R };
}
const inShed = W => !!(W.document.body && W.document.body.classList && W.document.body.classList.contains('mode-ws'));
const trips = W => W.FLYDIY_TRIPS || [];
async function trip(P, W, kind, press) {
  const n0 = trips(W).length, t0 = Date.now();
  press();
  const done = await P.until(() => { const L = trips(W), t = L[L.length - 1]; return L.length > n0 && t.kind === kind && t.done && W.BOOT.state === 'gone'; }, 900000);
  const L = trips(W), t = L[L.length - 1];
  return { done: !!done, ms: t && t.ms, wall: Date.now() - t0, ran: t ? t.steps.filter(s => s.ran).map(s => s.id) : [] };
}
(async () => {
  // 1. the one-page trip
  // (?boot=garagefirst: the node page runs garage first only when asked - REAL_PAGE; ?phbehind=0: the S20's hold, forced - the
  //  node page reports KHR_parallel_shader_compile)
  let { P, W, R } = await load('profile=phone&phtrip=1&fleet=0&boot=garagefirst&phbehind=0');
  ok(W.PROFILE && W.PROFILE.is('boot', 'garage') && W.PROFILE.is('trip', 'page'), 'the phone profile, trip page (?phtrip=1)');
  ok(W.FLYDIY_WORLD === 'testfield', 'the garage page boots on the test field (FLYDIY_WORLD ' + W.FLYDIY_WORLD + ')');
  ok(inShed(W) && !!(W.STUDIO && W.STUDIO.last), 'the garage is up first, in the studio');
  // the hold (the S20, 29 Nov): without KHR_parallel_shader_compile every link blocks - the world waits for the first Test
  const G = W.FLYDIY_LAB && W.FLYDIY_LAB.gfS;
  ok(!!G && G.armed && G.held && !G.running && !G.done && !(W.FLYDIY_TRIPS || []).some(t => t.kind === 'gfworld'), 'the world is HELD for the first Test, not built behind the garage (' + (G && G.why) + ')');
  const ask = () => W.PHONE_FLY_UX.ask();
  const back = () => W.document.getElementById('bHangar2').click();
  const simT = () => { try { const s = W.FLIGHT_PROBE && W.FLIGHT_PROBE.sim && W.FLIGHT_PROBE.sim(); return s ? +s.t || 0 : NaN; } catch (e) { return NaN; } };
  for (const n of [1, 2]) {
    const o = await trip(P, W, 'rollout', ask);
    ok(o.done && !inShed(W), 'Test ' + n + ' rolls out IN THE PAGE (trip ' + o.ms + ' ms, wall ' + o.wall + ' ms; steps ' + o.ran.join(',') + ')');
    if (n === 1) ok(!!G && G.done && !G.running, 'after the first Test the world is built (garage first ran ' + (G && G.ms) + ' ms' + (G && G.held ? ', under the roll-out\'s screen' : '') + ')');
    const s0 = simT(); await P.until(() => false, 4000); const s1 = simT();
    ok(s1 > s0, 'the aeroplane flies on the test field (sim t ' + s0 + ' -> ' + s1 + ')');
    const i = await trip(P, W, 'rollin', back);
    ok(i.done && inShed(W), 'the way back ' + n + ' rolls in to the garage (trip ' + i.ms + ' ms, wall ' + i.wall + ' ms)');
  }
  let intent = null; try { intent = W.sessionStorage.getItem('flydiy.phone.fly'); } catch (e) {}
  ok(R.reload === 0 && R.replace === 0 && !intent, 'nothing reloaded the page (reload ' + R.reload + ', replace ' + R.replace + ', a stored intent ' + !!intent + ')');
  try { P.close(); } catch (e) {}
  // 2. the reload trip, unchanged
  ({ P, W, R } = await load('profile=phone&fleet=0'));
  ok(W.PROFILE.is('trip', 'reload') && W.FLYDIY_WORLD === 'none', 'the default trip: the garage alone (FLYDIY_WORLD ' + W.FLYDIY_WORLD + ')');
  W.PHONE_FLY_UX.ask();
  await P.until(() => R.reload > 0, 20000);
  let intent2 = null; try { intent2 = W.sessionStorage.getItem('flydiy.phone.fly'); } catch (e) {}
  ok(R.reload === 1 && !!intent2, 'its Test stores the intent and reloads, as since G3791 (reload ' + R.reload + ')');
  try { P.close(); } catch (e) {}
  console.log('GATE PHONETRIP: ' + (bad ? 'FAIL (' + bad + ')' : 'PASS'));
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error('_phonetrip_check: ' + (e && e.stack || e)); console.log('GATE PHONETRIP: FAIL (threw)'); process.exit(1); });
