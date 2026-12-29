#!/usr/bin/env node
// _glloss_check.js - GATE GLLOSS (* World, 10 Dec 2026): A LOST GRAPHICS CARD IS NEVER HIDDEN.
// Map reds forced WEBGL_lose_context in flight and gave it back: three uploads what it still holds, and the world gave its
// CPU copies back once uploaded (assets.js GPU_ONLY_GEO, house_tarr.js, the bakes drawn once) - no near ground, no clouds,
// buildings without walls, and not one error. What the page does about it, each file as it ships, in a vm:
//   1. THE FLIGHT LOG (src/viewer/flight_recorder.js): a loss and a restore are events with their time, the canvas, where the
//      player was, the preset and the browser's reason; in the header; written to the store at once; the NEXT session's header
//      names the loss before it (the player reloads, then saves the log); tools/analyze_log.js prints all of it.
//   2. THE PLAYER'S MESSAGE (src/viewer/welcome.js): it stays after the context is given back, the flight paused and the broken
//      world not drawn; one button reloads, the work saved first; a lighter preset one step down is offered beside it. The one
//      page that is made whole, the phone's garage (GATE CTXRESTORE), still loses it on the restore. A rig sees no message.
//      Negative control: the same page with the old restore line, where the message goes away over the broken world.
//      WS-824 (A0 29 Dec, a weak phone lost its graphics in a test flight): on a phone's test flight the message says "This flight
//      ends here. Reload and fly again." and its button stores the flight's intent again (profile.js flyAgain) before the
//      reload, so the reload comes back on the test field with the same aeroplane; a reload without the press still goes to the
//      garage (no loop). Held on profile.js itself in a vm too.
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
// the welcome script over a small DOM, the game up (localhost: no start screen), its events fired by hand
function msgPage(o) {
  o = o || {}; const byId = {}, L = {}, log = [];
  const node = tag => { const e = { tagName: tag, children: [], parentNode: null, style: {}, dataset: {}, attrs: {}, className: '', _t: '', onclick: null, hidden: false, isConnected: true,
    classList: { toggle() {}, add: c => { e.className = (e.className + ' ' + c).trim(); }, contains: c => e.className.split(' ').includes(c) }, click() { if (e.onclick) e.onclick({ target: e }); }, focus() { log.push('focus ' + e.textContent); },
    appendChild(c) { c.parentNode = e; e.children.push(c); if (c.id) byId[c.id] = c; return c; }, remove() { if (e.parentNode) e.parentNode.children.splice(e.parentNode.children.indexOf(e), 1); if (byId[e.id] === e) delete byId[e.id]; },
    setAttribute(k, v) { e.attrs[k] = String(v); }, getAttribute: k => (k in e.attrs ? e.attrs[k] : null), getElementsByTagName: () => [], getContext: () => null,
    get textContent() { return e._t + e.children.map(c => c.textContent).join(' '); }, set textContent(v) { e._t = String(v); e.children = []; } }; return e; };
  const head = node('head'), body = node('body'), cv = node('canvas'), pause = node('button'); cv.id = 'c'; pause.id = 'bPause'; pause.hidden = !!o.garage; if (o.paused) pause.className = 'on';
  pause.onclick = () => { log.push('pause'); pause.className = pause.className ? '' : 'on'; }; body.appendChild(cv); body.appendChild(pause);
  const loc = { search: '', hostname: 'localhost', reload: () => log.push('reload') }; let href = 'http://localhost/flyDiy/index.html?world=jolene'; Object.defineProperty(loc, 'href', { get: () => href, set: v => { href = v; log.push('to ' + v); } });
  const w = { navigator: { userAgent: o.rig ? 'Mozilla/5.0 HeadlessChrome/141' : 'Mozilla/5.0 Chrome/141' }, location: loc, screen: { width: 1920, height: 1080 }, devicePixelRatio: 1, localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    document: { createElement: node, createTextNode: t => ({ textContent: String(t), children: [] }), getElementById: id => byId[id] || null, head, body, documentElement: body }, console: { warn() {}, log() {} }, addEventListener: (k, f) => { (L[k] = L[k] || []).push(f); } };
  const ss = o.ss || {}; let every = null; w.sessionStorage = { getItem: k => (k in ss ? ss[k] : null), setItem: (k, v) => { ss[k] = String(v); }, removeItem: k => { delete ss[k]; } }; w.setInterval = f => { every = f; return 1; };
  w.window = w; let code = src('src/viewer/welcome.js'); if (o.edit) { const c2 = o.edit(code); if (c2 === code) throw Error('the negative control changed nothing'); code = c2; }
  vm.runInNewContext(code, Object.assign({ window: w, Promise, Date, JSON, URL }, w));
  Object.assign(w, { BOOT: { state: o.loading ? 'loading' : 'gone' }, FLIGHT_PROBE: {}, WORLD: o.noWorld ? null : {}, GFX: { get: () => ({ preset: o.preset || 'retro', build: 'gamer' }) }, PROFILE: { is: (k, v) => k === 'room' && v === 'studio' && !!o.phone, flight: o.flight ? { card: { alt: 120, V: 30 } } : null, flyAgain: () => { log.push('again'); return true; } },
    FLYDIY_HOLDS: () => ({ inGarage: !!o.garage }), FLYDIY_UI_HOLD: on => log.push('draw ' + (on ? 'held' : 'on')), UPDATE_NOW: { saveAll: () => log.push('saved') } });
  const all = () => { const out = [], walk = x => { out.push(x); (x.children || []).forEach(walk); }; walk(body); return out; };
  return { w, log, ss, pause, top: () => +(byId.welcome ? byId.welcome.style.zIndex : 0), beat: () => every && every(), fire: k => (L[k] || []).forEach(f => f({ target: cv })), text: () => (byId.welcome ? byId.welcome.textContent : null), btn: c => all().filter(x => x.tagName === 'button' && x.className.split(' ').includes(c)) };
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
  // ---- 2. the player's message --------------------------------------------------------------------------------------------
  { const P = msgPage(); await tick(); ok(P.text() === null, '2a no loss: no message');
    P.fire('webglcontextlost');
    ok(/stopped drawing/.test(P.text()) && /This flight is not/.test(P.text()) && P.log.filter(x => x === 'pause').length === 1 && P.log.includes('draw held'), '2b a loss in flight: the message, the flight paused, the draw held (' + P.log.join(', ') + ')');
    P.fire('webglcontextrestored');
    ok(/stopped drawing/.test(P.text() || '') && !P.log.includes('draw on') && P.log.filter(x => x === 'pause').length === 1, '2c the context given back: the message STAYS, still paused, still not drawn');
    const b = P.btn('wplay'); P.log.length = 0; b[0].onclick();
    ok(b.length === 1 && b[0].textContent === 'Reload the game' && P.log.join() === 'saved,reload', '2d one button, "Reload the game": the work saved, then the reload (' + P.log.join(', ') + ')');
    const l = P.btn('wlink'); P.log.length = 0; l[0].onclick();
    ok(l.length === 1 && l[0].textContent === 'reload on lighter graphics' && P.log[0] === 'saved' && /^to .*world=jolene.*gfx=potato/.test(P.log[1]), '2e the lighter preset is one step down (retro -> 1 laptop), the address kept (' + P.log.join(', ') + ')'); }
  { const P = msgPage({ paused: true }); P.fire('webglcontextlost'); ok(!P.log.includes('pause'), '2f the player had paused: the pause is not pressed off');
    const C = msgPage({ preset: 'custom' }); C.fire('webglcontextlost'); C.btn('wlink')[0].onclick(); ok(/gfx=current/.test(C.log[C.log.length - 1]), '2g a custom mix steps down from the preset it was built on');
    const Z = msgPage({ preset: 'laptop' }); Z.fire('webglcontextlost'); ok(Z.btn('wlink').length === 0 && Z.btn('wplay').length === 1, '2h the lightest preset: the one button alone');
    const G = msgPage({ garage: true }); G.fire('webglcontextlost'); G.fire('webglcontextrestored'); ok(/Your aeroplane and your progress are saved/.test(G.text() || '') && !/This flight/.test(G.text()) && !G.log.includes('pause'), '2i the hangar: the aeroplane is kept, no flight spoken of; it stays too'); }
  { const F = msgPage({ phone: true, garage: true, noWorld: true }); F.fire('webglcontextlost'); const had = !!F.text(); F.fire('webglcontextrestored');
    ok(had && F.text() === null && !F.log.includes('draw held'), '2j the phone\'s garage, made whole by studio.js: the message goes with the restore, as before');
    const T = msgPage({ phone: true }); T.fire('webglcontextlost'); T.fire('webglcontextrestored'); ok(/stopped drawing/.test(T.text() || ''), '2k the phone with a world built: it stays');
    const R = msgPage({ rig: true }); R.fire('webglcontextlost'); ok(R.text() === null && !R.log.length, '2l a rig: no message, nothing held (page_rig.js fails the run itself)');
    const N = msgPage({ edit: c => c.replace('if (!isGameCanvas(e.target) || !glComesBack()) return;', 'if (!isGameCanvas(e.target)) return;') }); N.fire('webglcontextlost'); N.fire('webglcontextrestored');
    ok(N.text() === null, '2m the negative control: with the old restore line the message goes away over the broken world'); }
  { // a context never given back: 2b's message and 2d's button are there from the loss alone
    const U = msgPage(); U.fire('webglcontextlost'); U.log.length = 0; U.btn('wplay')[0].onclick(); ok(U.log.join() === 'saved,reload', '2n never given back: the button works from the loss alone');
    ok(U.top() === 2147483647, '2s the message stands over every layer of the game (Tim\'s band is 2147482500)');
    const V = msgPage({ loading: true }); V.pause.hidden = true; V.fire('webglcontextlost'); const t = V.text(), p0 = V.log.includes('pause'); V.pause.hidden = false; V.beat(); V.beat();
    ok(/stopped drawing/.test(t || '') && !/This flight/.test(t) && !p0 && V.log.filter(x => x === 'pause').length === 1, '2o lost while the world loads: the message, no flight spoken of, and the flight that begins under it is paused once');
    const ss = {}, A = msgPage({ ss }); A.fire('webglcontextlost'); A.fire('webglcontextrestored'); A.fire('webglcontextlost'); const one = A.btn('wplay')[0].textContent;
    const B = msgPage({ ss }); B.fire('webglcontextlost'); const b = B.btn('wplay'), l = B.btn('wlink'); B.log.length = 0; b[0].onclick(); const to = B.log.join(); B.log.length = 0; l[0].onclick();
    ok(one === 'Reload the game' && b.length === 1 && b[0].textContent === 'Reload on lighter graphics' && B.text().includes('Lighter graphics (1 laptop)') && /saved,to .*gfx=potato/.test(to) && l.length === 1 && B.log.join() === 'saved,reload' && /happened again/.test(B.text()), '2p lost again soon after the reload: the lighter preset is the button, "reload as it is" the link; twice on ONE page is not that');
    const Z = msgPage({ ss, preset: 'laptop' }); Z.fire('webglcontextlost'); ok(Z.btn('wplay')[0].textContent === 'Reload the game' && !/Lighter/.test(Z.text()), '2q again on the lightest: no lighter one promised');
    const O = msgPage({ ss: { 'flydiy.gl.at': String(Date.now() - 16 * 60e3) } }); O.fire('webglcontextlost'); ok(O.btn('wplay')[0].textContent === 'Reload the game', '2r a loss 16 minutes ago is not "again"'); }
  { const S = msgPage(); let r = { name: 'x', bytes: 1 }; S.w.FLIGHT_REC = { save: () => { S.log.push('log'); return Promise.resolve(r); } }; S.fire('webglcontextlost'); const b = S.btn('wlog'); S.log.length = 0; b[0].onclick(); await tick(); const t = b[0].textContent; r = null; b[0].onclick(); await tick();
    ok(b.length === 1 && S.log.join() === 'log,log' && t === 'log saved' && /could not/.test(b[0].textContent) && /stopped drawing/.test(S.text()), '2t "save the log" saves this session\'s log and reloads nothing; a refused save is said'); }
  { // WS-824: the phone's test flight - fly again, the work saved first, the intent stored before the reload
    const F = msgPage({ phone: true, flight: true }); F.fire('webglcontextlost'); const b = F.btn('wplay'); F.log.length = 0; b[0].onclick();
    ok(/This flight ends here\. Reload and fly again\./.test(F.text() || '') && b.length === 1 && b[0].textContent === 'Reload and fly again' && F.log.join() === 'saved,again,reload',
      '2u a phone\'s test flight: "This flight ends here. Reload and fly again.", its button saves, stores the flight again, then reloads (' + F.log.join(', ') + ')');
    const G = msgPage({ phone: true }); G.fire('webglcontextlost'); G.log.length = 0; G.btn('wplay')[0].onclick();
    ok(!G.log.includes('again') && !/fly again/i.test(G.text() || ''), '2v no test flight: no "fly again", nothing stored');
    // profile.js itself: the intent taken at the load, stored again by the press, flown once more; without the press, the garage
    const ss = {}, page = () => { const w = { location: { search: '?profile=phone', pathname: '/', reload() {} }, sessionStorage: { getItem: k => (k in ss ? ss[k] : null), setItem: (k, v) => { ss[k] = String(v); }, removeItem: k => { delete ss[k]; } } };
      w.window = w; vm.runInNewContext(src('src/viewer/profile.js'), { window: w, JSON, Date, Math, RegExp }); try { w.PROFILE.set('phone', 'test'); } catch (e) {} return w.PROFILE; };
    ss['flydiy.phone.fly'] = JSON.stringify({ card: { alt: 120, V: 30 }, at: 1 });
    const A = page(), took = !!(A.flight && A.flight.card && A.flight.card.alt === 120) && !('flydiy.phone.fly' in ss), stored = A.flyAgain();
    const B = page(), again = !!(B.flight && B.flight.card && B.flight.card.alt === 120 && B.flight.card.V === 30), C = page();
    ok(took && stored === true && again && !C.flight && C.flyAgain() === false && !('flydiy.phone.fly' in ss),
      '2w profile.js: the flight page took its intent; the press stores it again (the same card) and the next load flies; the load after it, no press, is the garage - never a loop');
  }
  // ---- 3. the story's tutorial does not hold the message (seen on the card, 10 Dec: a career's first step, the button dead) ---
  { const A = src('src/viewer/app.js'), i = A.indexOf('  function storyTutorGuard(ev) {'), j = A.indexOf('\n  }\n', i), fn = A.slice(i, j + 4);
    const held = (code, ids) => { let stop = false; const t = { closest: q => (q.split(',').some(x => ids.includes(x.trim())) ? t : null) };
      const g = new Function('stTutLockV', 'renderer', code + '; return storyTutorGuard;')({ allow: '.step', deny: null }, null);
      g({ type: 'click', target: t, cancelable: true, stopImmediatePropagation() { stop = true; }, stopPropagation() {}, preventDefault() {} }); return stop; };
    const old = fn.replace(/\n[^\n]*closest\('#welcome'\)[^\n]*/, '');
    ok(i > 0 && j > i && !held(fn, ['#welcome']), '3a the tutorial\'s guard lets a click on the message through');
    ok(held(fn, ['#elsewhere']) && !held(fn, ['.step']), '3b it still holds a click outside the step, and lets the step\'s own through');
    ok(old !== fn && held(old, ['#welcome']), '3c the negative control: without the line the click is held'); }
  console.log('GATE GLLOSS: ' + (bad ? 'FAIL (' + bad + ')' : 'PASS'));
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e && e.stack || e); console.log('GATE GLLOSS: FAIL (threw)'); process.exit(1); });
