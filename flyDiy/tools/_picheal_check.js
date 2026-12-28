#!/usr/bin/env node
// GATE PICHEAL (A0 27 Dec, the pictures end to end - the user: "in and out, mostly out... asked several times"): every way a
// plane picture goes missing is closed or said, with ONE flight-log line ('thumb': key + reason). src/viewer/plane_thumb.js
// is run as it is (a stand-in window: storage, fetch, timers, the flight recorder; no renderer - nothing here draws).
//   INDEX     a failed index load is asked again and lands (never taken as an empty index); three failures -> given up, said
//   TWIN      a renamed / duplicated plane (Save as, a buy-in copy): the stored picture of the same build is copied over
//   QUOTA     storage full: the picture kept for the page, one log line
//   SECOND    a second save before the first one's draw: the first is said owed (drawn the next time it stands)
//   HEAL      a baked tile that fails is asked once more at a new address (&r=1), a second failure said; a stored picture that
//             does not decode is dropped from storage and the lists told
//   MISS      an own plane with no stored picture: said once (drawn the next time it stands)
//   node tools/_picheal_check.js [--selftest]
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const SRC = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'plane_thumb.js'), 'utf8');
const SELF = process.argv.includes('--selftest');

function world(opt) {
  const store = new Map(Object.entries(opt.store || {})), logs = [], told = [], timers = [];
  let fetchN = 0;
  const LS = { getItem: k => (store.has(k) ? store.get(k) : null), removeItem: k => { store.delete(k); },
    setItem: (k, v) => { if (opt.full) { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; } store.set(k, String(v)); } };
  const LSP = new Proxy(LS, { ownKeys: () => [...store.keys()], getOwnPropertyDescriptor: (t, k) => (store.has(k) ? { enumerable: true, configurable: true, value: store.get(k) } : undefined) });
  const listeners = {};
  const win = {
    localStorage: LSP, FLIGHT_REC: { event: (t, _, d) => logs.push([t, d]) },
    dispatchEvent: e => told.push(e.detail && e.detail.key),
    requestIdleCallback: () => 0,   // never idle: a draw stays pending (SECOND)
  };
  const sb = {
    window: win, console, JSON, Math, Map, Set, Promise, Error, String, Object, Number, Array,
    CustomEvent: function (t, o) { this.type = t; this.detail = o && o.detail; },
    document: { addEventListener: (t, f) => { listeners[t] = f; }, createElement: () => ({ getContext: () => null }) },
    setTimeout: (f, ms) => { timers.push({ f, ms }); return timers.length; },
    fetch: () => { const n = fetchN++; const r = opt.fetch ? opt.fetch(n) : { ok: true, json: () => Promise.resolve({ thumbs: { 'list:7': 'list_7.webp' } }) };
      return r instanceof Error ? Promise.reject(r) : Promise.resolve(r); },
    performance: { now: () => 0 },
    requestIdleCallback: () => 0,   // never idle (the page global the code calls)
  };
  sb.window.document = sb.document;
  vm.runInNewContext(opt.src || SRC, sb);
  const run = async () => { for (let i = 0; i < 20; i++) { await new Promise(r => setImmediate(r)); const t = timers.shift(); if (t) t.f(); else if (i > 3) break; } };
  return { api: win.PLANE_THUMB, logs, told, store, timers, run, fetches: () => fetchN, onError: listeners.error };
}
const thumb = l => l.filter(x => x[0] === 'thumb').map(x => x[1]);

async function rows(src, quiet) {
  const R = []; const row = (id, ok, what) => { R.push({ id, ok: !!ok }); if (!quiet) console.log('  ' + (ok ? 'ok  ' : 'RED ') + id + ': ' + what); };
  // INDEX: fail, fail, then the index
  { const W = world({ src, fetch: n => (n < 2 ? new Error('offline') : { ok: true, json: () => Promise.resolve({ thumbs: { 'list:7': 'list_7.webp' } }) }) });
    W.api.get('list:7'); await W.run(); await W.run();
    const got = W.api.get('list:7'), L = thumb(W.logs);
    const W2 = world({ src, fetch: () => ({ ok: false, status: 404, json: () => Promise.resolve({}) }) });
    W2.api.get('list:7'); for (let i = 0; i < 6; i++) await W2.run();
    const L2 = thumb(W2.logs);
    row('INDEX', got && /list_7\.webp/.test(got) && W.fetches() === 3 && L.some(x => /did not load .*asked again/.test(x.why)) && W2.fetches() === 4 && L2.some(x => /given up/.test(x.why)),
      'two failures then the index: list:7 -> ' + got + ' after ' + W.fetches() + ' asks; four 404s -> given up (' + W2.fetches() + ' asks), each said'); }
  // TWIN + QUOTA
  { const spec = { meta: { name: 'Twin' }, wing: { span: 9 } };
    const W0 = world({ src }); const h = W0.api.hashOf(spec);
    const W = world({ src, store: { 'flydiy.thumb.mine:Old name': JSON.stringify({ h, url: 'data:image/webp;base64,T1' }) } });
    W.api.saved('New name', spec);
    const st = JSON.parse(W.store.get('flydiy.thumb.mine:New name') || 'null');
    row('TWIN', st && st.url === 'data:image/webp;base64,T1' && W.told.includes('mine:New name') && W.api.get('mine:New name') === 'data:image/webp;base64,T1',
      'Save as "New name" of the same build: the picture copied at once, the lists told');
    const F = world({ src, full: true, store: {} }); F.store.set('flydiy.thumb.mine:Old name', JSON.stringify({ h, url: 'data:image/webp;base64,T1' }));
    F.api.saved('Copy', spec);
    row('QUOTA', F.api.get('mine:Copy') === 'data:image/webp;base64,T1' && thumb(F.logs).some(x => x.key === 'mine:Copy' && /storage full/.test(x.why)),
      'storage full: the copy shown for the page, one line'); }
  // SECOND
  { const W = world({ src }); W.api.saved('Alpha', { a: 1 }); W.api.saved('Bravo', { b: 2 });
    row('SECOND', thumb(W.logs).some(x => x.key === 'mine:Alpha' && /another name before its picture was drawn/.test(x.why)), 'Alpha then Bravo before a draw: Alpha said owed'); }
  // HEAL
  { const W = world({ src, store: { 'flydiy.thumb.mine:Bad': JSON.stringify({ h: 'x', url: 'data:image/webp;base64,BAD' }) } });
    const img = { tagName: 'IMG', a: { src: 'media/thumbs/list_7.webp?h=aaaa1111' }, getAttribute(k) { return this.a[k]; }, setAttribute(k, v) { this.a[k] = v; } };
    W.onError({ target: img }); await W.run();
    const again = img.a.src; W.onError({ target: img }); await W.run();
    const twice = img.a.src === again && thumb(W.logs).some(x => /failed twice/.test(x.why));
    const u = W.api.get('mine:Bad'); const bad = { tagName: 'IMG', a: { src: u }, getAttribute(k) { return this.a[k]; }, setAttribute() {} };
    W.onError({ target: bad });
    const dropped = !W.store.has('flydiy.thumb.mine:Bad') && W.api.get('mine:Bad') === null && W.told.includes('mine:Bad') && thumb(W.logs).some(x => x.key === 'mine:Bad' && /did not decode/.test(x.why));
    row('HEAL', again === 'media/thumbs/list_7.webp?h=aaaa1111&r=1' && twice && dropped, 'a failed baked tile -> ' + again + ' once, then the glyph, said; an undecodable stored picture dropped, the lists told'); }
  // MISS
  { const W = world({ src }); W.api.get('mine:Nobody'); W.api.get('mine:Nobody');
    const L = thumb(W.logs).filter(x => x.key === 'mine:Nobody');
    row('MISS', L.length === 1 && /drawn the next time it stands/.test(L[0].why), 'an own plane with no picture: one line'); }
  return R;
}

(async () => {
  console.log('GATE PICHEAL: every way a plane picture goes missing, closed or said (one \'thumb\' log line)');
  let red = (await rows(SRC, false)).filter(r => !r.ok).length;
  if (SELF) {
    const mut = async (name, a, b, want) => {
      if (SRC.split(a).length !== 2) { console.log('  selftest: "' + name + '" -> the mutation found no target'); red++; return; }
      const got = (await rows(SRC.replace(a, b), true)).filter(r => !r.ok).map(r => r.id);
      const ok = want.every(w => got.includes(w)); console.log('  selftest: "' + name + '" -> ' + (ok ? 'red (' + got.join(', ') + ')' : 'NOT RED (' + got.join(', ') + ')')); if (!ok) red++;
    };
    await mut('a failed index taken as empty (the old way)', "if (n) setTimeout(() => loadIndex(file, field, retries.slice(1), done), retries[0]); else done(null);", 'done(null);', ['INDEX']);
    await mut('no copy for a renamed plane', 'if (twin) { const v = JSON.parse(L.getItem(twin)); store(name, h, v.url); tell(\'mine:\' + name); }', '', ['TWIN']);
    await mut('a failed tile never asked again', "setTimeout(() => { img.setAttribute('src', src + (src.indexOf('?') >= 0 ? '&' : '?') + 'r=1'); }, 1500); return;", 'return;', ['HEAL']);
    await mut('storage full said nowhere', "catch (e) { tlog('mine:' + name, 'storage full: the picture is kept for this page only'); }", 'catch (e) {}', ['QUOTA']);
  }
  console.log('GATE PICHEAL: ' + (red ? 'FAIL (' + red + ')' : 'PASS'));
  process.exitCode = red ? 1 : 0;
})();
