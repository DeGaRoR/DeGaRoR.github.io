#!/usr/bin/env node
// _tabback_check.js - GATE TABBACK (WS-832, the user 29 Dec via A0: "I look things up in other tabs and apps, come back, and most of
// the time have to reload the game" - the phone first, the computer too): COMING BACK FROM ANOTHER TAB NEEDS NO RELOAD BY THE PLAYER.
//   (a) the page alive, its graphics lost while away: the game mends it by itself - a short plain message, then the page reloaded
//       by itself (on the restore, or NEVER_MS after a context never given back), the phone's garage too (ctxloss-3: the rig's
//       restore of the studio is whole, the user's S20 is not - a phone's browser may clear the 2D canvases the floor pool and the
//       skins are drawn in), the work saved, the place marked, no "leave site?"; a second loss soon after is the player's card
//   (b) the page thrown away while hidden: app.js's mark (written at hide, taken back when seen or unloaded) is still there at the
//       next load - it opens where the player was (no menu), on the same eye; a test flight flies again (profile.js awayFly)
//   IN A VM (the files as they ship, on stub windows)
//     1  lost while hidden, a world: "coming back", no buttons; given back -> saved, marked, kept, released, reloaded
//     2  the phone's garage (the studio, no world): given back -> saved, marked, released, reloaded too
//     3  never given back: no reload while hidden; NEVER_MS seen -> the reload
//     4  lost in view: the player's card (GATE GLLOSS's); a second loss away within 15 min: the card, not a loop
//     5  welcome.js takes the mark once: FLYDIY_AWAY set, the store emptied; the mode is the mark's (no menu); none or a day old: the menu
//     6  profile.js: the flight's page hidden -> the intent stored again (away); seen or unloaded -> taken back; the reload's KEEP keeps it
//     7  app.js's mark: hidden -> mode, garage, eye; seen -> gone; unloaded -> gone, unless KEEP or persisted (the back-forward cache);
//        no 2D canvas read at a hide; welcome.js's own mark (auto) carries the studio's 2D witness
//        the reload's mark (KEEP) stands through the unload's own visibility changes
//     8  the flight log's header: each time away (ms, the graphics kept or lost) and a page new after a tab away (back)
//   IN CHROMIUM (tools/page_rig.js, software GL - no GPU slot; the hide is the page's own visibilitychange, faked)
//     9  (b) the phone's garage: eye moved, hidden, the page "thrown away" (the mark carried over a reload), opens on the same eye,
//        the same aeroplane and tab, the log's header says thrownAway
//    10  (a) the phone's garage: hidden, lost with its 2D canvases cleared (a phone's browser putting the page away), given back,
//        seen: reloaded by itself, on the same eye, the message gone, the picture as before - the floor pool and the shading back
//   10c  the control (the pool dropped): the same canvases cleared, lost IN VIEW and given back (the studio mended in place, as
//        before WS-832's ctxloss-3 turn): no reload, and row 10's picture check reads the pool gone and the frame changed
// --selftest: one mutant per vm row (the away rule, the restore's reload, the studio mended in place, the never timer, the mark's read, the flight's KEEP, the
//   mark's unmark, the header's back) -> red.
//
//   node tools/_tabback_check.js [--selftest] [--no-browser]   -> "GATE TABBACK: PASS|FAIL"
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..'), V = f => path.join(ROOT, 'src', 'viewer', f);
const SELFTEST = process.argv.includes('--selftest'), NOBROWSER = process.argv.includes('--no-browser');
let fails = 0, checks = 0;
const t00 = Date.now();
const ok = (c, m, why) => { checks++; if (!c) fails++; console.log((c ? '  ok     ' : '  FAIL   ') + m + (why ? '\n           ' + why : '')); return c; };
const rd = f => fs.readFileSync(V(f), 'utf8');
const SRC = { welcome: rd('welcome.js'), profile: rd('profile.js'), app: rd('app.js'), rec: rd('flight_recorder.js') };

// ---- welcome.js on a small DOM (GATE GLLOSS's way), its visibility and clock in hand ---------------------------------------
function msgPage(code, o) {
  o = o || {}; const byId = {}, L = {}, DL = {}, log = [], iv = [];
  const node = tag => { const e = { tagName: tag, children: [], parentNode: null, style: {}, dataset: {}, attrs: {}, className: '', _t: '', onclick: null, hidden: false, isConnected: true,
    classList: { toggle() {}, add: c => { e.className = (e.className + ' ' + c).trim(); }, contains: c => e.className.split(' ').includes(c) }, click() { if (e.onclick) e.onclick({ target: e }); }, focus() {},
    appendChild(c) { c.parentNode = e; e.children.push(c); if (c.id) byId[c.id] = c; return c; }, remove() { if (e.parentNode) e.parentNode.children.splice(e.parentNode.children.indexOf(e), 1); if (byId[e.id] === e) delete byId[e.id]; },
    setAttribute(k, v) { e.attrs[k] = String(v); }, getAttribute: k => (k in e.attrs ? e.attrs[k] : null), getElementsByTagName: () => [], getContext: () => null,
    get textContent() { return e._t + e.children.map(c => c.textContent).join(' '); }, set textContent(v) { e._t = String(v); e.children = []; } }; return e; };
  const head = node('head'), body = node('body'), cv = node('canvas'), pause = node('button'); cv.id = 'c'; pause.id = 'bPause'; pause.hidden = !!o.garage;
  pause.onclick = () => { log.push('pause'); pause.className = pause.className ? '' : 'on'; }; body.appendChild(cv); body.appendChild(pause);
  const loc = { search: '', hostname: o.host || 'localhost', reload: () => log.push('reload') }; Object.defineProperty(loc, 'href', { get: () => 'http://x/flyDiy/index.html', set: v => log.push('to ' + v) });
  const D = { createElement: node, createTextNode: t => ({ textContent: String(t), children: [] }), getElementById: id => byId[id] || null, head, body, documentElement: body, visibilityState: o.hidden ? 'hidden' : 'visible',
    addEventListener: (k, f) => { (DL[k] = DL[k] || []).push(f); } };
  const ss = o.ss || {};
  const w = { navigator: { userAgent: 'Mozilla/5.0 Chrome/141' }, location: loc, screen: { width: 1920, height: 1080 }, devicePixelRatio: 1, localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    sessionStorage: { getItem: k => (k in ss ? ss[k] : null), setItem: (k, v) => { ss[k] = String(v); }, removeItem: k => { delete ss[k]; } },
    document: D, console: { warn() {}, log() {} }, addEventListener: (k, f) => { (L[k] = L[k] || []).push(f); },
    setInterval: f => { iv.push(f); return iv.length; }, clearInterval: i => { iv[i - 1] = null; }, setTimeout: () => 0 };
  w.window = w;
  vm.runInNewContext(code, Object.assign({ window: w, Promise, Date, JSON, URL }, w));
  Object.assign(w, { BOOT: { state: 'gone' }, FLIGHT_PROBE: {}, WORLD: o.noWorld ? null : {}, GFX: { get: () => ({ preset: 'retro', build: 'gamer' }) },
    PROFILE: { is: (k, v) => k === 'room' && v === 'studio' && !!o.phone, flight: o.flight ? { card: null } : null, awayFly: h => log.push('awayFly ' + h) },
    FLYDIY_HOLDS: () => ({ inGarage: !!o.garage }), FLYDIY_UI_HOLD: on => log.push('draw ' + (on ? 'held' : 'on')), UPDATE_NOW: { saveAll: () => log.push('saved') },
    FLYDIY_AWAY_MARK: a => { log.push('marked'); if (a === true) log.push('mark:auto'); }, BACK_GUARD: { release: () => log.push('released') } });
  const all = () => { const out = [], walk = x => { out.push(x); (x.children || []).forEach(walk); }; walk(body); return out; };
  return { w, D, log, ss, fire: k => (L[k] || []).forEach(f => f({ target: cv })), show: () => { D.visibilityState = 'visible'; (DL.visibilitychange || []).forEach(f => f({})); },
    hide: () => { D.visibilityState = 'hidden'; (DL.visibilitychange || []).forEach(f => f({})); }, beat: n => { for (let i = 0; i < n; i++) iv.forEach(f => f && f()); },
    text: () => (byId.welcome ? byId.welcome.textContent : null), btns: () => all().filter(x => x.tagName === 'button' && x !== pause) };
}
function vmWelcome(code) {
  const r = {};
  try { const P = msgPage(code, { hidden: true }); P.fire('webglcontextlost'); const t = P.text(), nb = P.btns().length; P.show(); P.fire('webglcontextrestored');
    r[1] = { t, nb, log: P.log.slice(), keep: !!P.w.FLYDIY_AWAY_KEEP }; } catch (e) { r[1] = { err: String(e).slice(0, 200) }; }
  try { const P = msgPage(code, { hidden: true, phone: true, garage: true, noWorld: true }); P.fire('webglcontextlost'); const had = /coming back/.test(P.text() || ''); P.show(); P.fire('webglcontextrestored');
    r[2] = { had, after: P.text(), log: P.log.slice() }; } catch (e) { r[2] = { err: String(e).slice(0, 200) }; }
  try { const P = msgPage(code, { hidden: true }); P.fire('webglcontextlost'); P.beat(40); const hid = P.log.includes('reload'); P.show(); P.beat(15); const at7 = P.log.includes('reload'); P.beat(2);
    r[3] = { hid, at7, at8: P.log.includes('reload') }; } catch (e) { r[3] = { err: String(e).slice(0, 200) }; }
  try { const P = msgPage(code, {}); P.fire('webglcontextlost'); const inView = P.text();
    const Q = msgPage(code, { hidden: true, ss: { 'flydiy.gl.at': String(Date.now() - 60e3) } }); Q.fire('webglcontextlost');
    r[4] = { inView: /stopped drawing/.test(inView || ''), again: /stopped drawing/.test(Q.text() || '') && /lighter/i.test(Q.btns().map(b => b.textContent).join()) && !Q.log.includes('reload') }; } catch (e) { r[4] = { err: String(e).slice(0, 200) }; }
  try { const mark = JSON.stringify({ at: Date.now() - 60e3, mode: 'garage', garage: true, cam: { az: 1, el: 0.2, dist: 9, pan: [0, 0, 0] } });
    const A = msgPage(code, { host: 'example.org', ss: { 'flydiy.away': mark } }), B = msgPage(code, { host: 'example.org' }), C = msgPage(code, { host: 'example.org', ss: { 'flydiy.away': JSON.stringify({ at: Date.now() - 2 * 864e5, mode: 'garage' }) } });
    r[5] = { a: A.w.FLYDIY_AWAY ? A.w.FLYDIY_AWAY.mode : null, gone: !('flydiy.away' in A.ss), modeA: A.w.FLYDIY_MODE, modeB: B.w.FLYDIY_MODE, modeC: C.w.FLYDIY_MODE, cOld: !!C.w.FLYDIY_AWAY }; } catch (e) { r[5] = { err: String(e).slice(0, 200) }; }
  return r;
}
const judgeW = r => ({
  1: !!(r[1] && /coming back/.test(r[1].t || '') && r[1].nb === 0 && ['saved', 'marked', 'mark:auto', 'released', 'reload'].every(x => r[1].log.includes(x)) && r[1].keep),
  2: !!(r[2] && r[2].had && ['saved', 'marked', 'released', 'reload'].every(x => r[2].log.includes(x))),
  3: !!(r[3] && !r[3].hid && !r[3].at7 && r[3].at8),
  4: !!(r[4] && r[4].inView && r[4].again),
  5: !!(r[5] && r[5].a === 'garage' && r[5].gone && r[5].modeA === 'garage' && r[5].modeB === null && r[5].modeC === null && !r[5].cOld),
});
// ---- profile.js: the flight's intent over a hide ------------------------------------------------------------------------------
function vmProfile(code) {
  const ss = { 'flydiy.phone.fly': JSON.stringify({ card: { alt: 300 }, at: 1 }) }, DL = {}, L = {};
  const D = { visibilityState: 'visible', documentElement: { classList: { toggle() {} } }, addEventListener: (k, f) => { (DL[k] = DL[k] || []).push(f); } };
  const w = { document: D, location: { search: '', reload() {} }, navigator: { userAgent: 'x' }, sessionStorage: { getItem: k => (k in ss ? ss[k] : null), setItem: (k, v) => { ss[k] = String(v); }, removeItem: k => { delete ss[k]; } },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, addEventListener: (k, f) => { (L[k] = L[k] || []).push(f); }, matchMedia: () => ({ matches: false }), innerWidth: 400, innerHeight: 800, screen: { width: 400, height: 800 } };
  w.window = w;
  try { vm.runInNewContext(code, Object.assign({ window: w, Date, JSON, Math, console: { warn() {}, log() {} } }, w)); } catch (e) { return { err: 'load ' + String(e).slice(0, 160) }; }
  const P = w.PROFILE; if (!P) return { err: 'no PROFILE' };
  try { P.land = () => {}; P.wsStyle = null; P.set('phone', 'gate'); } catch (e) { return { err: 'set ' + String(e).slice(0, 160) }; }
  const has = () => ss['flydiy.phone.fly'] ? JSON.parse(ss['flydiy.phone.fly']) : null, vis = s => { D.visibilityState = s; (DL.visibilitychange || []).forEach(f => f({})); }, ph = p => (L.pagehide || []).forEach(f => f({ persisted: p }));
  const r = { flight: !!P.flight, taken: !has() };
  vis('hidden'); const h = has(); r.hidden = !!(h && h.away && h.card && h.card.alt === 300) && ss['flydiy.phone.trip'] === '1';
  vis('visible'); r.seen = !has();
  vis('hidden'); ph(false); r.unload = !has();
  vis('hidden'); w.FLYDIY_AWAY_KEEP = true; ph(false); r.keep = !!has();
  return r;
}
const judgeP = r => !!(r && r.flight && r.taken && r.hidden && r.seen && r.unload && r.keep);
// ---- app.js's mark block, run on its own -------------------------------------------------------------------------------------
function vmApp(code) {
  const i = code.indexOf("  {\n    const AK = 'flydiy.away';"), j = i < 0 ? -1 : code.indexOf('\n  }\n', i);
  if (i < 0 || j < 0) return { err: 'the mark block is not in app.js' };
  const blk = code.slice(i, j + 4), ss = {}, DL = {}, L = {};
  const D = { visibilityState: 'visible', addEventListener: (k, f) => { (DL[k] = DL[k] || []).push(f); } };
  let reads = 0;
  const win = { STUDIO: { c2d: () => { reads++; return { alpha: 0, blank: true }; } }, FLYDIY_MODE: 'garage', sessionStorage: { getItem: k => (k in ss ? ss[k] : null), setItem: (k, v) => { ss[k] = String(v); }, removeItem: k => { delete ss[k]; } }, addEventListener: (k, f) => { (L[k] = L[k] || []).push(f); } };
  try { new Function('window', 'document', 'inGarage', 'edEyeOn', 'azT', 'elT', 'distT', 'edPan', blk)(win, D, true, () => false, 1.25, 0.3, 11, { x: 0.5, y: 0, z: -1 }); } catch (e) { return { err: String(e).slice(0, 200) }; }
  const vis = s => { D.visibilityState = s; (DL.visibilitychange || []).forEach(f => f({})); }, ph = p => (L.pagehide || []).forEach(f => f({ persisted: p })), m = () => (ss['flydiy.away'] ? JSON.parse(ss['flydiy.away']) : null);
  const r = {}; vis('hidden'); const a = m(); r.hidden = !!(a && a.mode === 'garage' && a.garage && a.cam && a.cam.az === 1.25 && a.cam.dist === 11 && a.cam.pan[2] === -1);
  vis('visible'); r.seen = !m();
  vis('hidden'); ph(false); r.unload = !m();
  vis('hidden'); ph(true); r.persisted = !!m();
  win.FLYDIY_AWAY_KEEP = true; ph(false); r.keep = !!m();
  // the reload's mark stands through the unload's visibility changes (tabback-5: a 'visible' then took it back, the eye lost)
  const k0 = ss['flydiy.away']; vis('visible'); const kv = ss['flydiy.away']; vis('hidden'); r.keepVis = !!kv && kv === k0 && ss['flydiy.away'] === k0;
  // the S20 session's witness: the hides read no 2D canvas; welcome.js's own mark (auto) carries it
  r.hideReads = reads; try { win.FLYDIY_AWAY_MARK(true); } catch (e) {} const b = m(); r.auto = !!(b && b.auto && b.c2d && b.c2d.blank === true && reads === r.hideReads + 1);
  return r;
}
const judgeA = r => !!(r && r.hidden && r.seen && r.unload && r.persisted && r.keep && r.keepVis && r.hideReads === 0 && r.auto);
// the blue screen (A0 29 Dec): the held garage wakes when seen again / given back; the page under a lost canvas is dark
const judgeB = (app, wel) => { const i = app.indexOf("window.addEventListener('resize', idleWake);"), blk = i < 0 ? '' : app.slice(i, i + 900);
  return /document\.addEventListener\('visibilitychange', idleWake\)/.test(blk) && /window\.addEventListener\('webglcontextrestored', idleWake, true\)/.test(blk) && /window\.addEventListener\('pageshow', idleWake\)/.test(blk)
    && /W\.addEventListener\('webglcontextlost', e => \{ if \(isGameCanvas\(e\.target\)\) under\(true\); \}, true\)/.test(wel) && /n\.style\.background = on \? '#1a1815' : ''/.test(wel); };
const judgeR = rec => /VIS\.away\.push\(\{ ms, gl:/.test(rec) && /away: VIS\.away\.slice\(\)/.test(rec) && /back: \(\(\) => \{ try \{ const a = W\.FLYDIY_AWAY/.test(rec) && /thrownAway: !!a/.test(rec)
  && /, c2d \}\); VIS\.at = 0;/.test(rec) && /auto: a \? !!a\.auto : null, c2d: \(a && a\.c2d\) \|\| null,/.test(rec) && /reloadS: \(\(\) => \{/.test(rec);

// ---- Chromium -----------------------------------------------------------------------------------------------------------------
const sleep = ms => new Promise(r => setTimeout(r, ms));
const HIDE = s => `(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => '${s}' }); Object.defineProperty(document, 'hidden', { configurable: true, get: () => ${s === 'hidden'} }); document.dispatchEvent(new Event('visibilitychange')); return true; })()`;
const LOOK = `(() => { let def = null; try { const d = window.FLIGHT_PROBE.def(); def = d && (d.name || d.id || d.title) || null; } catch (e) {}
  return { def, tab: sessionStorage.getItem('flydiy.phTab'), wip: (localStorage.getItem('flydiy.wip') || '').length, mode: window.FLYDIY_MODE, away: window.FLYDIY_AWAY ? { camUsed: !!window.FLYDIY_AWAY.camUsed } : null,
    back: (() => { try { return window.FLIGHT_REC.header().back; } catch (e) { return null; } })(), t0: Math.round(performance.timeOrigin) }; })()`;
const markNow = async rig => { await rig.ev(HIDE('hidden')); return rig.J("sessionStorage.getItem('flydiy.away')"); };
const EYE = { az: 1.1, el: 0.35, dist: 7.5 };
const png = require('zlib');
function decode(buf) {
  let p = 8, w = 0, h = 0, ct = 0; const idat = [];
  while (p < buf.length) { const n = buf.readUInt32BE(p), t = buf.toString('ascii', p + 4, p + 8), d = buf.slice(p + 8, p + 8 + n); if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); ct = d[9]; } else if (t === 'IDAT') idat.push(d); else if (t === 'IEND') break; p += 12 + n; }
  const bpp = ct === 6 ? 4 : 3, raw = png.inflateSync(Buffer.concat(idat)), st = w * bpp, px = Buffer.alloc(w * h * bpp);
  for (let y = 0; y < h; y++) { const f = raw[y * (st + 1)], s = y * (st + 1) + 1, o = y * st; for (let x = 0; x < st; x++) { const a = x >= bpp ? px[o + x - bpp] : 0, b = y ? px[o - st + x] : 0, c = x >= bpp && y ? px[o - st + x - bpp] : 0; let v = raw[s + x];
    if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1; else if (f === 4) { const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; } px[o + x] = v & 255; } }
  return { w, h, bpp, px };
}
const pdiff = (A, B) => { if (A.w !== B.w || A.h !== B.h) return { mean: 255, changed: 100 }; let s = 0, ch = 0, n = A.w * A.h;
  for (let i = 0; i < n; i++) { const a = i * A.bpp, b = i * B.bpp, d = (Math.abs(A.px[a] - B.px[b]) + Math.abs(A.px[a + 1] - B.px[b + 1]) + Math.abs(A.px[a + 2] - B.px[b + 2])) / 3; s += d; if (d > 24) ch++; }
  return { mean: +(s / n).toFixed(2), changed: +(100 * ch / n).toFixed(2) }; };
async function chromeRows() {
  const out = {};
  const rig = await require('./page_rig.js').start({ cap: 900, q: 'profile=phone&audio=0&glaway=1', size: '873x393', needGpu: false, soft: true, boot: 480, allowLoss: true, name: 'tabback' });
  try {
    await rig.cmd('Emulation.setDeviceMetricsOverride', { width: 873, height: 393, deviceScaleFactor: 2, mobile: true });
    await sleep(5000);
    // 9 (b): the eye moved (FLIGHT_PROBE.camSet), hidden, the mark carried over a reload as a discard leaves it
    out.camSet = await rig.J(`(() => { try { window.FLIGHT_PROBE.camSet(${EYE.az}, ${EYE.el}, ${EYE.dist}); return true; } catch (e) { return String(e); } })()`);
    await sleep(1500);
    const before = await rig.J(LOOK), m1 = await markNow(rig);
    await rig.ev(HIDE('visible'));
    out.mark1 = m1 ? JSON.parse(m1) : null;
    if (out.mark1) {
      await rig.cmd('Page.addScriptToEvaluateOnNewDocument', { source: `try { if (!sessionStorage.getItem('__tbCarried')) { sessionStorage.setItem('__tbCarried', '1'); sessionStorage.setItem('flydiy.away', ${JSON.stringify(m1)}); } } catch (e) {}` });
      await rig.cmd('Page.reload', { ignoreCache: false }); await sleep(3000);
      for (let i = 0; i < 480; i++) { let s = null; try { s = await rig.ev('window.BOOT && window.BOOT.state'); } catch (e) {} if (s === 'gone') break; await sleep(1000); }
      await sleep(4000);
      const after = await rig.J(LOOK), m2 = await markNow(rig); await rig.ev(HIDE('visible'));
      out.mark2 = m2 ? JSON.parse(m2) : null; out.before = before; out.after = after;
    }
    // 10 (a) and 10c: the reference frame, then the control (in view, mended in place), then the page away (reloaded by itself)
    await sleep(2000);
    // (the drawn frame: page_rig's grab, RIG-PROCEDURE 3 - the idle hold woken first, it draws nothing until then)
    const grab = async () => { await rig.ev('(() => { try { window.FLYDIY_IDLE && window.FLYDIY_IDLE.wake(); } catch (e) {} return true; })()'); return decode(await rig.grab({ settle: 4, craft: false, retryBlank: false })); };
    const T0 = 'Math.round(performance.timeOrigin)', MSG = '(() => { const o = document.getElementById("welcome"); return o ? o.textContent.slice(0, 80) : null; })()';
    const LOSE = '(() => { window.__lc = window.FLYDIY_RENDERER.getContext().getExtension("WEBGL_lose_context"); window.__lc.loseContext(); return true; })()';
    const A = await grab(), t0 = await rig.J(T0), W2D = '(() => { try { return window.STUDIO.c2d(); } catch (e) { return { err: String(e) }; } })()', c2dA = await rig.J(W2D);
    // 10c: the 2D canvases cleared, lost in view, given back: the studio mends in place (no reload), three re-uploads them blank
    const cleared = await rig.J(CLEAR2D), c2dC = await rig.J(W2D);
    await sleep(3500);   // (in view: longer than AWAY_MS since row 9's last "seen", or welcome.js reads it as a loss away)
    await rig.ev(LOSE); await sleep(1500); const msgC = await rig.J(MSG);
    await rig.ev('(() => { window.__lc.restoreContext(); return true; })()'); await sleep(4000);
    let tc = null; try { tc = await rig.J(T0); } catch (e) {}
    const C = await grab();
    out.w = { c2dA, c2dC };
    out.c = { cleared, msgC, reloaded: tc !== t0, diff: pdiff(A, C), pool: poolBand(C) };
    // 10 (a): cleared again, hidden, lost, seen, given back: the reload by itself, the mark carrying the eye
    // (what the reload carries: the mark as the NEW page finds it, copied at its document's start, before welcome.js takes it)
    await rig.cmd('Page.addScriptToEvaluateOnNewDocument', { source: "try { window.__tbMark = sessionStorage.getItem('flydiy.away'); } catch (e) {}" });
    await rig.J(CLEAR2D);
    await rig.ev(HIDE('hidden')); await rig.ev(LOSE);
    await sleep(1500); const msgLost = await rig.J(MSG);
    await rig.ev(HIDE('visible')); await rig.ev('(() => { window.__lc.restoreContext(); return true; })()');
    // the reloaded garage READY, not a time (tabback-4: a fixed wait read a half-booted frame): a new page, its boot screen gone,
    // the aeroplane on the stand, and the mark's eye used when the mark has one - up to 8 minutes (software GL boots slowly)
    const STATE = `(() => { const B = window.BOOT, A = window.FLYDIY_AWAY; let def = false; try { def = !!(window.FLIGHT_PROBE && window.FLIGHT_PROBE.def && window.FLIGHT_PROBE.def()); } catch (e) {}
      return { t0: Math.round(performance.timeOrigin), boot: B ? B.state : null, def, mode: window.FLYDIY_MODE || null, away: !!A, cam: !!(A && A.cam), used: !!(A && A.camUsed), menu: !!document.getElementById('welcome') }; })()`;
    let st = null; const w0 = Date.now();
    for (let i = 0; i < 480; i++) { try { st = await rig.J(STATE); } catch (e) {} if (st && st.t0 !== t0 && st.boot === 'gone' && st.def && (!st.cam || st.used)) break; await sleep(1000); }
    const readyS = Math.round((Date.now() - w0) / 1000);
    await sleep(4000);
    let t1 = null; try { t1 = await rig.J(T0); } catch (e) {}
    const B = await grab(), look = await rig.J(LOOK);
    out.w.back = look.back;
    let mark = null; try { const m = await rig.J('window.__tbMark || null'); mark = m ? JSON.parse(m) : null; } catch (e) {}
    out.a = { msgLost, msgAfter: await rig.J(MSG), reloaded: t1 !== t0, camUsed: !!(look.away && look.away.camUsed), diff: pdiff(A, B), pool: { A: poolBand(A), B: poolBand(B) },
      readyS, st, mark: mark ? { mode: mark.mode, garage: mark.garage, cam: mark.cam || null } : null };
  } finally { await rig.close().catch(() => {}); }
  return out;
}
// a phone's browser putting a page away may clear its 2D canvases (Chrome on Android frees them with the graphics): every 2D canvas
// a texture of the two scenes draws from, cleared - the floor pool's, the skins' (FLIGHT_PROBE.scene / hangarScene are getters)
const CLEAR2D = `(() => { const seen = new Set(); let n = 0;
  const scs = [window.FLIGHT_PROBE.scene, window.FLIGHT_PROBE.hangarScene].map(f => { try { return typeof f === 'function' ? f() : f; } catch (e) { return null; } }).filter(s => s && s.isScene);
  const wipe = t => { const c = t && t.isTexture && t.image; if (!c || seen.has(c) || !c.getContext) return; seen.add(c); try { const g = c.getContext('2d'); if (g) { g.clearRect(0, 0, c.width, c.height); n++; } } catch (e) {} };
  for (const sc of scs) sc.traverse(o => { const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of ms) { for (const k in m) wipe(m[k]); if (m.uniforms) for (const k in m.uniforms) wipe(m.uniforms[k] && m.uniforms[k].value); } });
  return n; })()`;
// the floor pool's light: the floor under the aeroplane (x 20-80 %, y 75-95 % of the frame) against the black's corner (ctxloss-3,
// the default eye: the pool 30, the corner 1.7)
const poolBand = F => { const m = (x0, x1, y0, y1) => { let s = 0, n = 0; for (let y = Math.floor(y0 * F.h); y < Math.floor(y1 * F.h); y++) for (let x = Math.floor(x0 * F.w); x < Math.floor(x1 * F.w); x++) { const i = (y * F.w + x) * F.bpp; s += (F.px[i] + F.px[i + 1] + F.px[i + 2]) / 3; n++; } return n ? +(s / n).toFixed(1) : 0; };
  return { floor: m(0.2, 0.8, 0.75, 0.95), corner: m(0, 0.1, 0, 0.1) }; };
const near = (a, b, e) => Math.abs(a - b) <= e;
const judge9 = o => !!(o && o.mark1 && o.mark1.cam && o.mark2 && o.mark2.cam && near(o.mark1.cam.az, EYE.az, 1e-3) && near(o.mark1.cam.dist, EYE.dist, 1e-3) && near(o.mark1.cam.az, o.mark2.cam.az, 1e-3) && near(o.mark1.cam.el, o.mark2.cam.el, 1e-3) && near(o.mark1.cam.dist, o.mark2.cam.dist, 1e-3)
  && o.after && o.after.t0 !== o.before.t0 && o.after.def === o.before.def && o.after.tab === o.before.tab && o.after.away && o.after.away.camUsed && o.after.back && o.after.back.thrownAway === true);
// the picture as before: mean difference <= 4 and changed share <= 3 % (set from claude/ci-results-ctxloss-3, 29 Dec: the same studio
// frame drawn again after a restore read 0.00 / 0 %; the control 10c, the pool and the skins blank, must exceed it), and the floor
// pool lit (the floor at least 8 above the black's corner, and at least 0.6 of the frame before)
const PIC = d => d.mean <= 4 && d.changed <= 3;
const poolLit = (P, ref) => P.floor >= P.corner + 8 && (!ref || P.floor >= 0.6 * ref.floor);
const judge10 = o => !!(o && o.a && /coming back/.test(o.a.msgLost || '') && o.a.reloaded && o.a.camUsed && o.a.msgAfter === null && PIC(o.a.diff) && poolLit(o.a.pool.A) && poolLit(o.a.pool.B, o.a.pool.A));
// the S20 session's witness: the pool's 2D canvas read drawn, then blank once cleared; the reloaded page's header carries it (auto, c2d
// blank) and the seconds of welcome.js's own reload to the boot screen gone
const judge10w = o => !!(o && o.w && o.w.c2dA && o.w.c2dA.alpha > 0 && !o.w.c2dA.blank && o.w.c2dC && o.w.c2dC.blank === true
  && o.w.back && o.w.back.auto === true && o.w.back.c2d && o.w.back.c2d.blank === true && o.w.back.reloadS > 0 && o.w.back.reloadS < 600);
const judge10c = o => !!(o && o.c && o.a && o.c.cleared > 0 && /stopped drawing/.test(o.c.msgC || '') && !o.c.reloaded && !PIC(o.c.diff) && !poolLit(o.c.pool, o.a.pool.A));

(async () => {
  console.log('COMING BACK FROM ANOTHER TAB NEEDS NO RELOAD BY THE PLAYER (WS-832)');
  const w = vmWelcome(SRC.welcome), jw = judgeW(w);
  const NAMES = { 1: 'lost while hidden, a world: "coming back", no buttons; given back -> saved, marked, kept, released, reloaded', 2: 'the phone\'s garage (the studio): given back -> saved, marked, released, reloaded too',
    3: 'never given back: no reload while hidden; 8 s seen -> the reload', 4: 'lost in view: the player\'s card; a second loss away within 15 min: the card, no loop', 5: 'the mark taken once: the mode is the mark\'s (no menu); none, or a day old: the menu' };
  for (const n of [1, 2, 3, 4, 5]) ok(jw[n], n + ' ' + NAMES[n], JSON.stringify(w[n]).slice(0, 300));
  const p = vmProfile(SRC.profile); ok(judgeP(p), '6 profile.js: the flight hidden -> the intent stored again; seen / unloaded -> taken back; the reload\'s KEEP keeps it', JSON.stringify(p));
  const a = vmApp(SRC.app); ok(judgeA(a), '7 app.js\'s mark: hidden -> mode, garage, eye; seen / unloaded -> gone; KEEP or the back-forward cache keep it', JSON.stringify(a));
  ok(judgeR(SRC.rec), '8 the flight log\'s header: each time away (ms, the graphics kept or lost) and a page new after a tab away (back)');
  ok(judgeB(SRC.app, SRC.welcome), '8b the blue screen: the held phone garage draws again when seen, shown from the cache or given back; the page under a lost canvas is dark');
  if (!NOBROWSER) {
    let c = null; try { c = await chromeRows(); } catch (e) { c = { err: String(e && e.message || e).slice(0, 300) }; }
    ok(judge9(c), '9 (b) the phone\'s garage thrown away while hidden: the same eye, aeroplane and tab, no menu; the log says thrownAway', JSON.stringify({ m1: c.mark1 && c.mark1.cam, m2: c.mark2 && c.mark2.cam, before: c.before, after: c.after, err: c.err }).slice(0, 700));
    ok(judge10(c), '10 (a) the phone\'s garage lost while hidden, its 2D canvases cleared: reloaded by itself on the same eye, the message gone, the picture as before with the floor pool', JSON.stringify(c.a || c.err).slice(0, 1000));
    ok(judge10w(c), '10w the S20 witness: the pool\'s 2D canvas drawn, then blank once cleared; the reloaded page\'s log says auto, the 2D blank, and the reload\'s seconds', JSON.stringify(c.w || c.err).slice(0, 500));
    ok(judge10c(c), '10c the control: the same canvases cleared, mended in place (no reload) - row 10\'s check reads the pool gone and the frame changed', JSON.stringify(c.c || c.err).slice(0, 400));
  }
  if (SELFTEST) {
    console.log('SELFTEST: each mutant red, none inert');
    const MW = [
      ['a', 'the away rule gone (a loss away is the card)', s => s.replace("    if (!again2 && lostAway()) return autoMsg(back);   // WS-832", ''), 1],
      ['b', 'the restore\'s reload gone', s => s.replace("        autoReload(); return;\n      }", "        return;\n      }"), 1],
      ['b2', 'the studio mended in place again (before ctxloss-3)', s => s.replace("        autoReload(); return;\n      }", "        if (!glComesBack()) { autoReload(); return; }\n        AUTO.on = false; const o = W.document.getElementById('welcome'); if (o && /coming back/.test(o.textContent)) o.remove(); return;\n      }"), 2],
      ['j', 'the reload\'s mark not the auto one (no witness for the S20)', s => s.replace("W.FLYDIY_AWAY_MARK(true); W.FLYDIY_AWAY_KEEP = true;", "W.FLYDIY_AWAY_MARK(); W.FLYDIY_AWAY_KEEP = true;"), 1],
      ['c', 'the never timer counts hidden time too', s => s.replace("try { if (W.document.visibilityState !== 'hidden') AUTO.seenMs += 500; } catch (e) {}", 'AUTO.seenMs += 500;'), 3],
      ['d', 'the mark not read', s => s.replace("if (a && a.at && Date.now() - a.at < 864e5) W.FLYDIY_AWAY = a;", 'if (a && a.at) W.FLYDIY_AWAY = null;'), 5],
    ];
    for (const [k, name, f, n] of MW) { const m = f(SRC.welcome); if (m === SRC.welcome) { ok(false, 'selftest ' + k + ': ' + name, 'INERT'); continue; } ok(judgeW(vmWelcome(m))[n] === false, 'selftest ' + k + ': ' + name + ' is red (row ' + n + ')'); }
    { const m = SRC.profile.replace("if (!(e && e.persisted) && !W.FLYDIY_AWAY_KEEP) P.awayFly(false);", 'P.awayFly(false);'); ok(m !== SRC.profile && !judgeP(vmProfile(m)), 'selftest e: the flight\'s KEEP gone is red (row 6)'); }
    { const m = SRC.app.replace("if (document.visibilityState === 'hidden') mark(); else unmark();", "if (document.visibilityState === 'hidden') mark();"); ok(m !== SRC.app && !judgeA(vmApp(m)), 'selftest f: the mark kept when seen is red (row 7)'); }
    { const m = SRC.app.replace("() => { if (window.FLYDIY_AWAY_KEEP) return; if (document.visibilityState", "() => { if (document.visibilityState"); ok(m !== SRC.app && !judgeA(vmApp(m)), 'selftest l: the reload\'s mark taken back by the unload\'s visibility change is red (row 7)'); }
    { const m = SRC.app.replace("    document.addEventListener('visibilitychange', idleWake);\n", ''); ok(m !== SRC.app && !judgeB(m, SRC.welcome), 'selftest h: the held garage not woken when seen is red (row 8b)'); }
    { const m = SRC.welcome.replace("if (isGameCanvas(e.target)) under(true);", 'if (isGameCanvas(e.target)) under(false);'); ok(m !== SRC.welcome && !judgeB(SRC.app, m), 'selftest i: the light blue under a lost canvas is red (row 8b)'); }
    { const m = SRC.app.replace("if (auto === true) { o.auto = true; try {", "{ o.auto = auto === true; try {"); ok(m !== SRC.app && !judgeA(vmApp(m)), 'selftest k: the 2D witness read at every hide is red (row 7)'); }
    { const m = SRC.rec.replace('thrownAway: !!a', 'thrown: !!a'); ok(m !== SRC.rec && !judgeR(m), 'selftest g: the header\'s back gone is red (row 8)'); }
  }
  console.log(checks + ' checks, ' + fails + ' failed (' + Math.round((Date.now() - t00) / 1000) + ' s)');
  console.log('GATE TABBACK: ' + (fails ? 'FAIL' : 'PASS'));
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error('_tabback_check: ' + (e && e.stack || e)); console.log('GATE TABBACK: FAIL (threw)'); process.exit(1); });
