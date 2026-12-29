#!/usr/bin/env node
// _wakelock_check.js - GATE WAKELOCK (WS-822, A0 29 Dec, a weak phone's log: "the phone was going into sleep mode" in the garage):
// THE SCREEN KEPT ON, ON PHONES AND TABLETS.
//
// app.js holds a screen wake lock (navigator.wakeLock.request('screen')) while the game is in front on a phone or a tablet -
// the garage, the Lab, the flight - lets it go in the pause menu and after some minutes without a touch or a key in the
// garage, takes it again on a touch and when the page comes back in front (visibilitychange), and does nothing when the
// browser has none or refuses. window.FLYDIY_WAKE() says { held, want, device, refused, idleS }. Held here in the page in
// node (tools/_page_node.js), with an Android Chrome's navigator and a counting wake lock put in before the scripts run, and
// the garage's idle minutes made short (window.FLYDIY_WAKE_IDLE_MS = 20 s - the product's knob for this gate; 5 min live):
//   THE PHONE'S GARAGE PAGE (?profile=phone: the garage alone, the Lab's start page)
//     1  the garage in front: the lock is held (asked once)
//     2  the page behind (visibilitychange, hidden): let go; in front again: held again
//     3  the pause menu open (#gmMenu): let go; closed: held again
//     4  no touch for the idle minutes in the garage: let go; a touch (pointerdown): held again
//   THE SAME PAGE, A BROWSER THAT REFUSES (the request rejects NotAllowedError, as with no secure context or battery saver)
//     5  no error, no lock, the refusal kept (FLYDIY_WAKE().refused) and the garage booted
//   A DESKTOP (node's own navigator: Linux, no touch)
//     6  never asked
//   THE LAB'S TRIP PAGE (?profile=phone&phtrip=1&boot=garagefirst), the Test flight a player can see (#phFly) pressed
//     7  flying and no touch for longer than the idle minutes: still held (the idle rule is the garage's alone)
// --selftest: one mutant of the served app.js per rule, each red on its own row, none inert.
//
//   node --max-old-space-size=8192 tools/_wakelock_check.js [--selftest]   -> "GATE WAKELOCK: PASS|FAIL"
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), APPJS = path.join(ROOT, 'src', 'viewer', 'app.js');
const SELFTEST = process.argv.includes('--selftest');
const WIP = fs.readFileSync(path.join(ROOT, require('./_load_build.js').VALIDATED.cub.build), 'utf8');
const IDLE_MS = 20000;
let fails = 0, checks = 0;
const t00 = Date.now();
const ok = (c, m, why) => { checks++; if (!c) fails++; console.log((c ? '  ok     ' : '  FAIL   ') + m + (why ? '\n           ' + why : '')); return c; };
const log = s => console.log('  [+' + Math.round((Date.now() - t00) / 1000) + 's] ' + s);

// the served app.js (a mutant's): the node page reads its scripts with fs.readFileSync
let APP_TEXT = null, SERVED = 0;
const realRead = fs.readFileSync;
fs.readFileSync = function (p, ...a) {
  if (APP_TEXT != null && typeof p === 'string' && path.resolve(p) === path.resolve(APPJS)) { SERVED++; return a.length && a[0] ? APP_TEXT : Buffer.from(APP_TEXT, 'utf8'); }
  return realRead.call(this, p, ...a);
};

const ANDROID = 'Mozilla/5.0 (Linux; Android 14; 23124RA7EO) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Mobile Safari/537.36';
// the counting wake lock: request() -> a sentinel; release() counted; refuse: every request rejects as a browser would
function fakeLock(refuse) {
  const L = { asked: 0, released: 0, live: 0 };
  L.api = {
    request(type) {
      L.asked++;
      if (refuse || type !== 'screen') { const e = new Error('Wake Lock permission request denied'); e.name = 'NotAllowedError'; return Promise.reject(e); }
      const ls = []; let gone = false; L.live++;
      const s = { type, get released() { return gone; }, addEventListener(t, f) { if (t === 'release') ls.push(f); }, removeEventListener() {},
        release() { if (!gone) { gone = true; L.released++; L.live--; for (const f of ls) try { f({ type: 'release' }); } catch (e) {} } return Promise.resolve(); } };
      return Promise.resolve(s);
    },
  };
  return L;
}
// a promise nobody catches: in a browser it lands in the page's errors, which row 5 reads; Node 22 would end the whole
// gate on it, so while a page runs it goes into that page's list instead (REDS freeze-2: mutant f killed the probe and
// no GATE line printed). Outside a page it is still a FAIL, with its GATE line.
let REJ = null;
process.on('unhandledRejection', e => {
  const s = String(e && e.stack || e);
  if (REJ) { REJ.push('unhandled rejection: ' + s.split('\n').slice(0, 3).join(' | ')); return; }
  console.log('  FAIL   an unhandled rejection outside a page\n           ' + s.slice(0, 400));
  console.log('GATE WAKELOCK: FAIL (threw)'); process.exit(1);
});
async function load(query, opt) {
  const { openPage } = require('./_page_node.js');
  const L = fakeLock(opt.refuse);
  const rej = REJ = [];   // (from before the page opens: the boot may ask for the lock)
  let put = false;
  const P = await openPage({ quiet: true, storage: { 'flydiy.wip': WIP }, query,
    hooks: { beforeScript(name, Pg) {
      if (put) return; put = true;
      const W = Pg.win;
      W.FLYDIY_WAKE_IDLE_MS = IDLE_MS;
      if (opt.phone) { const n = W.navigator; n.userAgent = ANDROID; n.platform = 'Linux armv81'; n.maxTouchPoints = 5; n.wakeLock = L.api; }
      else W.navigator.wakeLock = L.api;   // (a desktop browser has one too: the device rule must hold it back)
    } } });
  P.rejects = rej;
  const W = P.win;
  try { W.location.reload = () => {}; W.location.replace = () => {}; W.location.assign = () => {}; } catch (e) {}
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000);
  await P.until(() => false, 3000);
  return { P, W, L };
}
const wake = W => { try { return W.FLYDIY_WAKE ? W.FLYDIY_WAKE() : null; } catch (e) { return null; } };
const st = (W, L) => ({ wake: wake(W), asked: L.asked, released: L.released, live: L.live });
const inShed = W => !!(W.document.body && W.document.body.classList.contains('mode-ws'));
const trips = W => W.FLYDIY_TRIPS || [];
const simT = W => { try { const s = W.FLIGHT_PROBE && W.FLIGHT_PROBE.sim && W.FLIGHT_PROBE.sim(); return s ? +s.t || 0 : NaN; } catch (e) { return NaN; } };
// (on the real app.js any uncaught promise, on any page, stays a FAIL as before: the stray row below)
const STRAY = [];
const close = P => { try { P.close(); } catch (e) {} if (APP_TEXT == null) for (const s of P.rejects || []) STRAY.push(s); if (REJ === P.rejects) REJ = null; };
const wakeErrs = P => (P.errors || []).concat(P.rejects || []).filter(e => /wake|NotAllowed/i.test(String(e)));
const vis = (W, hidden) => { const d = W.document; d.hidden = hidden; d.visibilityState = hidden ? 'hidden' : 'visible'; d.dispatchEvent(new W.Event('visibilitychange')); };

async function run(pages) {
  const r = {};
  if (pages.includes('A')) {
    const { P, W, L } = await load('profile=phone&fleet=0', { phone: true });
    try {
      r[1] = st(W, L);
      vis(W, true); await P.until(() => false, 300); const hid = st(W, L);
      vis(W, false); await P.until(() => false, 300);
      r[2] = { hid, back: st(W, L) };
      const m = W.document.getElementById('gmMenu');
      if (m) m.click(); await P.until(() => false, 300);
      const open = { ...st(W, L), panel: !!(W.document.getElementById('gmPanel') && !W.document.getElementById('gmPanel').hidden) };
      if (m) m.click(); await P.until(() => false, 300);
      r[3] = { menu: !!m, open, shut: st(W, L) };
      await P.until(() => false, IDLE_MS + 15000);
      const idle = st(W, L);
      W.dispatchEvent(new W.Event('pointerdown')); await P.until(() => false, 300);
      r[4] = { idle, touched: st(W, L) };
    } catch (e) { r.errA = String(e && e.stack || e).slice(0, 400); }
    close(P);
  }
  if (pages.includes('B')) {
    const { P, W, L } = await load('profile=phone&fleet=0', { phone: true, refuse: true });
    try { await P.until(() => false, 1000); r[5] = { ...st(W, L), errs: wakeErrs(P), boot: W.BOOT.state }; }
    catch (e) { r.errB = String(e && e.stack || e).slice(0, 400); }
    close(P);
  }
  if (pages.includes('C')) {
    const { P, W, L } = await load('profile=phone&fleet=0', { phone: false });
    try { W.dispatchEvent(new W.Event('pointerdown')); await P.until(() => false, 1000); r[6] = st(W, L); }
    catch (e) { r.errC = String(e && e.stack || e).slice(0, 400); }
    close(P);
  }
  if (pages.includes('D')) {
    const { P, W, L } = await load('profile=phone&phtrip=1&fleet=0&boot=garagefirst&phbehind=0', { phone: true });
    try {
      try { W.PHONE_FLY_UX.down(); } catch (e) {}
      const fly = W.document.getElementById('phFly'), m0 = trips(W).length;
      const shown = !!(fly && !fly.hidden);
      if (shown) fly.click();   // (a click, not a pointerdown: the idle clock is not touched by the gate)
      const done = await P.until(() => { const T = trips(W), t = T[T.length - 1]; return T.length > m0 && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'; }, 900000);
      const s0 = simT(W);
      await P.until(() => false, IDLE_MS + 15000);
      r[7] = { shown, rolled: !!done && !inShed(W), s0, s1: simT(W), ...st(W, L) };
    } catch (e) { r.errD = String(e && e.stack || e).slice(0, 400); }
    close(P);
  }
  return r;
}
const held = x => !!(x && x.wake && x.wake.held && x.live === 1);
const judge = r => ({
  1: !!(r[1] && r[1].wake && r[1].wake.device && held(r[1]) && r[1].asked === 1),
  2: !!(r[2] && !r[2].hid.wake.held && r[2].hid.live === 0 && held(r[2].back)),
  3: !!(r[3] && r[3].menu && r[3].open.panel && !r[3].open.wake.held && r[3].open.live === 0 && held(r[3].shut)),
  4: !!(r[4] && !r[4].idle.wake.held && r[4].idle.live === 0 && r[4].idle.wake.idleS >= IDLE_MS / 1000 && held(r[4].touched)),
  5: !!(r[5] && r[5].asked >= 1 && r[5].live === 0 && r[5].wake && !r[5].wake.held && r[5].wake.refused === 'NotAllowedError' && !r[5].errs.length && r[5].boot === 'gone'),
  6: !!(r[6] && r[6].asked === 0 && r[6].wake && !r[6].wake.device),
  7: !!(r[7] && r[7].shown && r[7].rolled && r[7].s1 > r[7].s0 && held(r[7]) && r[7].wake.idleS >= IDLE_MS / 1000),
});
const ROWS = {
  1: 'the phone\'s garage in front: the screen\'s wake lock is held',
  2: 'the page behind: let go; in front again: held again',
  3: 'the pause menu open: let go; closed: held again',
  4: 'no touch for the idle minutes in the garage: let go; a touch: held again',
  5: 'a browser that refuses: no error, no lock, the refusal kept, the garage booted',
  6: 'a desktop: never asked',
  7: 'the Lab\'s Test flight, no touch for longer than the idle minutes: still held',
};
const PAGE = { 1: 'A', 2: 'A', 3: 'A', 4: 'A', 5: 'B', 6: 'C', 7: 'D' };
const MUTANTS = [
  ['a', 'no visibilitychange', s => s.replace("    document.addEventListener('visibilitychange', wakeSync);\n", ''), 2],
  ['b', 'the menu kept awake', s => s.replace("    if (gmPanel && !gmPanel.hidden) return false;\n", ''), 3],
  ['c', 'no idle rule', s => s.replace("return !(inGarage && performance.now() - WAKE.last > WAKE.IDLE);", 'return true;'), 4],
  ['d', 'idle in flight too', s => s.replace("return !(inGarage && performance.now() - WAKE.last > WAKE.IDLE);", 'return !(performance.now() - WAKE.last > WAKE.IDLE);'), 7],
  ['e', 'every device', s => s.replace("if (!WAKE.device || (typeof document", "if ((typeof document"), 6],
  ['f', 'the refusal unread', s => s.replace("}, e => { WAKE.asking = false; WAKE.refused = String((e && e.name) || e); });", "});"), 5],
];
(async () => {
  console.log('THE SCREEN KEPT ON, ON PHONES AND TABLETS (WS-822)');
  const r = await run(['A', 'B', 'C', 'D']);
  for (const k of ['errA', 'errB', 'errC', 'errD']) if (r[k]) log('ERROR ' + k + ': ' + r[k]);
  const j = judge(r);
  for (const n of [1, 2, 3, 4, 5, 6, 7]) ok(j[n], n + ' ' + ROWS[n], JSON.stringify(r[n] || null).slice(0, 600));
  ok(!STRAY.length, '8 no uncaught promise on any page of the real app.js', STRAY.slice(0, 3).join('\n           ').slice(0, 600));
  if (SELFTEST) {
    console.log('SELFTEST: one mutant of the served app.js per rule, each red on its own row, none inert');
    const src = realRead(APPJS, 'utf8');
    for (const [k, name, fn, n] of MUTANTS) {
      const m = fn(src), lab = 'selftest ' + k + ': ' + name + ' is red (row ' + n + ')';
      if (m === src) { ok(false, lab, 'INERT: the mutant changed nothing in app.js'); continue; }
      APP_TEXT = m; SERVED = 0;
      const mr = await run([PAGE[n]]);
      APP_TEXT = null;
      if (!SERVED) { ok(false, lab, 'INERT: app.js was never read through the swap'); continue; }
      const mj = judge(mr);
      ok(mj[n] === false, lab, 'row ' + n + ' read ' + (mj[n] ? 'GREEN' : 'red') + ' ' + JSON.stringify(mr[n] || null).slice(0, 300));
    }
  }
  console.log(checks + ' checks, ' + fails + ' failed (' + Math.round((Date.now() - t00) / 1000) + ' s)');
  console.log('GATE WAKELOCK: ' + (fails ? 'FAIL' : 'PASS'));
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error('_wakelock_check: ' + (e && e.stack || e)); console.log('GATE WAKELOCK: FAIL (threw)'); process.exit(1); });
