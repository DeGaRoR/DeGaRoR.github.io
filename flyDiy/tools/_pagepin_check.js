#!/usr/bin/env node
// _pagepin_check.js - GATE PAGEPIN (WS-827 / WS-833, the user on an iPhone 16e, Chrome on iOS 29 Dec: in flight the top cut down to the
// autopilot steps, under the address bar, no swipe or pinch bringing it back; the main menu cut at the top): THE PAGE NEVER SCROLLS,
// AND THE MENU'S TOP CAN ALWAYS BE REACHED.
//   welcome.js (the first script of every page) puts the document back at the top whenever it scrolls with no field focused, and
//   when a field lets the keyboard go (iOS scrolls the page to show a field, and may leave it scrolled; every surface is a
//   touch-action:none canvas, so no swipe brings it back). The flight log's header keeps the scroll, the visible area and the pins.
//   #welcome centres its card by the card's own auto margins (not align-items), so a card taller than the screen starts at the top.
//   IN A VM (welcome.js on a stub window, its events fired by hand)
//     1  the page scrolled 180 px with no field focused: back at the top at the scroll event, counted (FLYDIY_PIN)
//     2  a text field focused (the keyboard's): the scroll left alone; the field let go: back at the top after the keyboard's close
//     3  a slider focused (no keyboard): pinned at once
//     4  flight_recorder.js's header names the page's scroll, the visible area (visualViewport) and the pins
//   IN CHROMIUM (tools/page_rig.js, software GL), the main menu (WELCOME.menu) at 320x532 (the iPhone 16e's window) and at 240x399:
//     5  the card's top is on screen with #welcome scrolled to its top, and its last button can be scrolled to
// --selftest: the scroll listener gone -> 1 red; the field rule gone -> 2 red; the header field gone -> 4 red; the old centring
//   (align-items / justify-content center, no auto margin) served through a request intercept -> 5 red.
//
//   node tools/_pagepin_check.js [--selftest]   -> "GATE PAGEPIN: PASS|FAIL"
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..'), V = f => path.join(ROOT, 'src', 'viewer', f);
const SELFTEST = process.argv.includes('--selftest');
let fails = 0, checks = 0;
const t00 = Date.now();
const ok = (c, m, why) => { checks++; if (!c) fails++; console.log((c ? '  ok     ' : '  FAIL   ') + m + (why ? '\n           ' + why : '')); return c; };
const WEL = fs.readFileSync(V('welcome.js'), 'utf8'), REC = fs.readFileSync(V('flight_recorder.js'), 'utf8');

// ---- the vm: welcome.js on a stub window (no createElement: it returns after its listeners, before any screen) ------------------
function stubPage(code, o) {
  o = o || {};
  const L = {}, T = [], calls = [];
  const de = { scrollTop: 0, scrollLeft: 0 }, body = { scrollTop: 0, scrollLeft: 0 };
  const D = { activeElement: null, documentElement: de, scrollingElement: de, body };
  const W = { document: D, location: { search: '', hostname: 'localhost', pathname: '/' }, navigator: { userAgent: o.desk ? 'Mozilla/5.0 (Windows NT 10.0) Chrome/141' : 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) CriOS/141 Mobile', webdriver: false, maxTouchPoints: o.desk ? 0 : 5 },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    screen: { width: 320, height: 693 }, innerWidth: 320, innerHeight: 532, devicePixelRatio: 3, scrollY: 0, scrollX: 0,
    addEventListener: (k, f) => { (L[k] = L[k] || []).push(f); }, removeEventListener() {},
    setTimeout: (f, ms) => { T.push({ f, ms }); return T.length; }, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
    scrollTo: (x, y) => { calls.push([x, y]); W.scrollY = y; W.scrollX = x; de.scrollTop = y; }, console: { warn() {}, log() {} },
    performance: { now: () => 1234 } };
  W.window = W;
  vm.runInNewContext(code, Object.assign({ window: W, Promise, Date, JSON, URL, Math, RegExp }, W));
  const fire = k => (L[k] || []).forEach(f => f({ type: k }));
  const timers = () => { const q = T.splice(0); q.sort((a, b) => a.ms - b.ms).forEach(t => t.f()); };
  return { W, D, calls, fire, timers, scroll: y => { W.scrollY = y; de.scrollTop = y; } };
}
function vmRows(code, rec) {
  const r = {};
  try { const P = stubPage(code); P.scroll(180); P.fire('scroll'); r[1] = { y: P.W.scrollY, calls: P.calls.slice(), pin: P.W.FLYDIY_PIN ? P.W.FLYDIY_PIN() : null }; } catch (e) { r[1] = { err: String(e).slice(0, 200) }; }
  try { const P = stubPage(code); P.D.activeElement = { tagName: 'INPUT', type: 'text' }; P.scroll(140); P.fire('scroll'); const kept = P.W.scrollY;
    P.D.activeElement = null; P.fire('focusout'); P.timers(); r[2] = { kept, after: P.W.scrollY }; } catch (e) { r[2] = { err: String(e).slice(0, 200) }; }
  try { const P = stubPage(code); P.D.activeElement = { tagName: 'INPUT', type: 'range' }; P.scroll(90); P.fire('scroll'); r[3] = { y: P.W.scrollY }; } catch (e) { r[3] = { err: String(e).slice(0, 200) }; }
  try { const P = stubPage(code, { desk: true }); P.scroll(120); P.fire('scroll'); r['3b'] = { y: P.W.scrollY, on: P.W.FLYDIY_PIN ? P.W.FLYDIY_PIN().on : null }; } catch (e) { r['3b'] = { err: String(e).slice(0, 200) }; }
  r[4] = { sy: /window: \{ w: W\.innerWidth, h: W\.innerHeight, sy: /.test(rec), vv: /vv: \(\(\) => \{ try \{ const v = W\.visualViewport;/.test(rec), pin: /pin: \(\(\) => \{ try \{ return W\.FLYDIY_PIN/.test(rec) };
  return r;
}
const vmJudge = r => ({
  1: !!(r[1] && r[1].y === 0 && r[1].calls.length === 1 && r[1].pin && r[1].pin.n === 1 && r[1].pin.last.y === 180),
  2: !!(r[2] && r[2].kept === 140 && r[2].after === 0),
  3: !!(r[3] && r[3].y === 0),
  '3b': !!(r['3b'] && r['3b'].y === 120 && r['3b'].on === false),
  4: !!(r[4] && r[4].sy && r[4].vv && r[4].pin),
});

// ---- Chromium: the main menu's card at the iPhone's size and smaller ----------------------------------------------------------
const sleep = ms => new Promise(r => setTimeout(r, ms));
const READ = `(() => { const o = document.getElementById('welcome'); if (!o) return { none: true }; o.scrollTop = 0; const c = o.firstElementChild; const r = c.getBoundingClientRect();
  const bs = c.querySelectorAll('button'), last = bs[bs.length - 1]; let lastOn = null;
  if (last) { last.scrollIntoView({ block: 'nearest' }); const lr = last.getBoundingClientRect(); lastOn = lr.bottom <= innerHeight + 1 && lr.top >= -1; o.scrollTop = 0; }
  return { top: Math.round(r.top), h: Math.round(r.height), vh: innerHeight, scrollH: o.scrollHeight, buttons: bs.length, lastOn }; })()`;
async function menuAt(rewrite) {
  const rig = await require('./page_rig.js').start({ cap: 480, q: 'profile=phone&audio=0', size: '320x532', needGpu: false, soft: true, boot: 420, name: 'pagepin' });
  const out = { hit: 0 };
  try {
    if (rewrite) {
      rig.onEvent = m => { if (m.method !== 'Fetch.requestPaused') return; const p = m.params; (async () => {
        try { const b0 = await rig.cmd('Fetch.getResponseBody', { requestId: p.requestId }), b = (b0 && b0.result) || {}; if (!b0 || b0.error || b.body == null) throw new Error('no body'); const t = b.base64Encoded ? Buffer.from(b.body, 'base64').toString('utf8') : b.body, n = rewrite(t); if (n !== t) out.hit++;
          await rig.cmd('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: p.responseStatusCode || 200, responseHeaders: (p.responseHeaders || []).filter(h => !/content-length|content-encoding/i.test(h.name)), body: Buffer.from(n, 'utf8').toString('base64') });
        } catch (e) { try { await rig.cmd('Fetch.continueRequest', { requestId: p.requestId }); } catch (e2) {} } })(); };
      await rig.cmd('Network.enable', {}); await rig.cmd('Network.setBypassServiceWorker', { bypass: true });
      await rig.cmd('Fetch.enable', { patterns: [{ urlPattern: '*index.html*', resourceType: 'Document', requestStage: 'Response' }, { urlPattern: '*welcome.js*', requestStage: 'Response' }] });
      await rig.cmd('Page.reload', { ignoreCache: true }); await sleep(3000);
      for (let i = 0; i < 400; i++) { let s = null; try { s = await rig.ev('window.BOOT && window.BOOT.state'); } catch (e) {} if (s === 'gone') break; await sleep(1000); }
    }
    for (const [w, h] of [[320, 532], [240, 399]]) {
      await rig.cmd('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 3, mobile: true });
      await sleep(600);
      await rig.ev('(() => { const o = document.getElementById("welcome"); if (o) o.remove(); try { window.WELCOME.menu(); } catch (e) {} return true; })()');
      await sleep(800);
      out[w + 'x' + h] = await rig.J(READ);
    }
  } finally { await rig.close().catch(() => {}); }
  return out;
}
const menuOk = m => ['320x532', '240x399'].every(k => m[k] && !m[k].none && m[k].top >= 0 && m[k].buttons > 0 && m[k].lastOn === true);

(async () => {
  console.log('THE PAGE NEVER SCROLLS, AND THE MENU\'S TOP CAN ALWAYS BE REACHED (WS-827 / WS-833)');
  const r = vmRows(WEL, REC), j = vmJudge(r);
  const ROWS = { 1: 'the page scrolled, no field focused: back at the top, counted', 2: 'a text field focused: left alone; the field let go: back at the top',
    3: 'a slider focused (no keyboard): pinned at once', '3b': 'a desktop (no touch, a desktop browser): the page left alone (A0: the freeze, the desktop untouched)', 4: 'the flight log\'s header keeps the scroll, the visible area and the pins' };
  for (const n of [1, 2, 3, '3b', 4]) ok(j[n], n + ' ' + ROWS[n], JSON.stringify(r[n]));
  let m = null; try { m = await menuAt(null); } catch (e) { m = { err: String(e && e.message || e).slice(0, 300) }; }
  ok(menuOk(m), '5 the main menu at 320x532 and 240x399: the card\'s top on screen, its last button reachable', JSON.stringify(m).slice(0, 500));
  if (SELFTEST) {
    console.log('SELFTEST: each mutant red, none inert');
    const MV = [
      ['a', 'the scroll listener gone', WEL.replace("      W.addEventListener('scroll', pin, { passive: true });\n", ''), REC, 1],
      ['b', 'the field rule gone', WEL.replace("const D = W.document; if (!D || isField(D.activeElement)) return;", 'const D = W.document; if (!D) return;'), REC, 2],
      ['e', 'the pin on every device', WEL.replace('if (touch && W.addEventListener) {', 'if (W.addEventListener) {'), REC, '3b'],
      ['c', 'the header field gone', WEL, REC.replace('pin: (() => { try { return W.FLYDIY_PIN', 'pinX: (() => { try { return W.FLYDIY_PIN'), 4],
    ];
    for (const [k, name, w, rc, n] of MV) {
      const lab = 'selftest ' + k + ': ' + name + ' is red (row ' + n + ')';
      if (w === WEL && rc === REC) { ok(false, lab, 'INERT'); continue; }
      ok(vmJudge(vmRows(w, rc))[n] === false, lab);
    }
    const old = t => t.replace('#welcome { position:fixed; inset:0; z-index:90; display:flex; padding:16px; overflow:auto;', '#welcome { position:fixed; inset:0; z-index:90; display:flex; align-items:center; justify-content:center; padding:16px; overflow:auto;')
      .replace('#welcome > * { margin:auto; flex-shrink:0; }', '');
    let mm = null; try { mm = await menuAt(old); } catch (e) { mm = { err: String(e && e.message || e).slice(0, 200) }; }
    if (!mm || !mm.hit) ok(false, 'selftest d: the old centring is red (row 5)', 'INERT: nothing was rewritten through the intercept ' + JSON.stringify(mm).slice(0, 200));
    else ok(!menuOk(mm), 'selftest d: the old centring is red (row 5)', JSON.stringify(mm).slice(0, 300));
  }
  console.log(checks + ' checks, ' + fails + ' failed (' + Math.round((Date.now() - t00) / 1000) + ' s)');
  console.log('GATE PAGEPIN: ' + (fails ? 'FAIL' : 'PASS'));
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error('_pagepin_check: ' + (e && e.stack || e)); console.log('GATE PAGEPIN: FAIL (threw)'); process.exit(1); });
