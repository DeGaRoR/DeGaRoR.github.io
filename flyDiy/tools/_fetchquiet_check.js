#!/usr/bin/env node
// GATE FETCHQUIET (WS-566, 23 Dec 2026): THE ASSET DOOR FAILS A SILENT REQUEST, NEVER A SLOW ONE.
//
// src/viewer/assets.js load() - the one function behind ASSET_FETCH and ASSET_FETCH_FRESH - reads the body through its
// reader; a request with no bytes for 15 s while no request through the door has had any either fails, is tried again at
// once (3 tries in all), then rejects as any failed fetch. This gate runs the file itself in a vm on a virtual clock, with
// a fake network built on the platform's own web streams (Response, ReadableStream, DecompressionStream), and checks:
//   1. a held request (no answer, no error) fails at 15 s, the next try delivers the bytes
//   2. held on every try: rejected after 3 tries with the message ('asset fetch: <url> -> no bytes for 15 s (3 tries)')
//   3. a body that stops mid-way fails 15 s after its last chunk, the next try delivers
//   4. A SLOW-BUT-MOVING FETCH IS NEVER FAILED: one byte every 10 s for a minute
//   5. a request queued silent while another streams is not failed (the door-wide half); it fails 15 s after the door
//      went quiet
//   6. a hidden page fails nothing; shown again, the held request fails within 15 s
//   7. an HTTP error is an error at once, no retry
//   8. a .gz.bin read in chunks gives the bytes the file gunzips to, byte for byte (and the same as the off switch's path)
//   9. an answer with no body reader (a stub) is read whole, bytes identical
//  10. THE SERVICE WORKER (the built sw.js run in a vm with a Cache Storage of real Responses): the first load (a miss: the
//      network's answer, cached on the way) and a RELOAD OFFLINE (the cache's stored Response, the network refusing) both
//      read through the reader, bytes identical, no silence failure, no retry; offline with nothing cached is the
//      network's error at once, as before
//  11. the off switch (sessionStorage 'flydiy.fetchquiet' = '0'): the plain fetch of before (a held request pends)
//  12. THE PAGE: the phone garage (node page) with its pilot's first character request held - the door's retry dresses
//      the pilot (CAGE_CREW.bodies), the loading screen's 'crew' lands ok
// Usage: node tools/_fetchquiet_check.js [--no-page]
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), zlib = require('zlib');
const ROOT = path.join(__dirname, '..');
let bad = 0;
const ok = (c, what) => { console.log((c ? 'PASS ' : 'FAIL ') + what); if (!c) bad++; };
const SRC = fs.readFileSync(path.join(ROOT, 'src/viewer/assets.js'), 'utf8');
const same = (a, b) => !!a && !!b && a.length === b.length && Buffer.compare(Buffer.from(a.buffer, a.byteOffset, a.byteLength), Buffer.from(b.buffer, b.byteOffset, b.byteLength)) === 0;
const tick = () => new Promise(r => setImmediate(r));

// ---- a page context on a virtual clock ------------------------------------------------------------------------------
function page(o) {
  o = o || {};
  const clock = { t: 0 }, timers = []; let seq = 0;
  const setT = (fn, ms) => { const id = ++seq; timers.push({ id, at: clock.t + Math.max(0, +ms || 0), fn }); return id; };
  const clearT = id => { const i = timers.findIndex(x => x.id === id); if (i >= 0) timers.splice(i, 1); };
  const store = {}; if (o.off) store['flydiy.fetchquiet'] = '0';
  const doc = { hidden: false };
  const ctx = { console, Promise, Uint8Array, ArrayBuffer, Error, Map, Set, Math, JSON, Date,
    Response, Blob, ReadableStream, DecompressionStream, AbortController, TextEncoder,
    setTimeout: setT, clearTimeout: clearT, performance: { now: () => clock.t }, document: doc,
    sessionStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
    location: { search: '' }, fetch: (u, opt) => net(u, opt) };
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx, { filename: 'assets.js' });
  let net = () => Promise.reject(new Error('no network set'));
  // run the clock until p settles (or `until` ms of page time): the platform's own jobs (streams, zlib) between timers
  const drive = async (p, until) => {
    let st = null; p.then(v => { st = { ok: true, v, t: clock.t }; }, e => { st = { ok: false, e, t: clock.t }; });
    const end = clock.t + (until || 600000);
    for (;;) {
      for (let i = 0; i < 6; i++) await tick();
      if (st) return st;
      timers.sort((a, b) => a.at - b.at || a.id - b.id);
      // THE PLATFORM'S OWN WORK TAKES REAL TIME (pl-fly-13/15: rows 8 and 10 read "rejected undefined" - the drive gave up as
      // PENDING while DecompressionStream was still inflating 1.2 MB on node's thread pool, no page timer left to run): before
      // the page clock moves on, a few real milliseconds; with no timer due in range, up to 5 s of real time for the jobs to land
      { const far = !timers[0] || timers[0].at > end, cap = far ? 5000 : 20, w0 = Date.now();
        while (!st && Date.now() - w0 < cap) await new Promise(r => setTimeout(r, far ? 5 : 1));
        if (st) return st; }
      const nx = timers[0];
      if (!nx || nx.at > end) { clock.t = end; return { pending: true, t: clock.t }; }
      timers.shift(); clock.t = Math.max(clock.t, nx.at);
      try { nx.fn(); } catch (e) { console.log('  timer threw: ' + e.message); }
    }
  };
  return { ctx, clock, doc, set: f => { net = f; }, drive, Q: () => ctx.FLYDIY_FETCHQUIET, setT };
}
// ---- the fake network's answers ---------------------------------------------------------------------------------------
const held = opt => new Promise((res, rej) => {   // never answers; an abort rejects it as a browser does
  if (opt && opt.signal) opt.signal.addEventListener('abort', () => rej(Object.assign(new Error('aborted'), { name: 'AbortError' })));
});
// a 200 whose body is `bytes` cut in chunks, each after `gap` ms of page time (P.setT), optionally stopping after `stopAt` chunks
function streamed(P, bytes, o, opt) {
  o = o || {};
  const size = o.chunk || 65536, gap = o.gap || 0; let i = 0, n = 0;
  const body = new ReadableStream({
    pull(c) {
      return new Promise((res, rej) => {
        if (opt && opt.signal && opt.signal.aborted) { rej(new Error('aborted')); return; }
        if (o.stopAt != null && n >= o.stopAt) { if (opt && opt.signal) opt.signal.addEventListener('abort', () => { try { c.error(new Error('aborted')); } catch (e) {} res(); }); return; }
        const go = () => { if (i >= bytes.length) { c.close(); res(); return; } c.enqueue(bytes.slice(i, i + size)); i += size; n++; res(); };
        if (gap > 0) P.setT(go, gap); else go();
      });
    } });
  return Promise.resolve(new Response(body, { status: 200 }));
}
const U = 'media/geo/test/thing.bin';
const BYTES = new Uint8Array(200000).map((_, i) => (i * 7919) & 255);

(async () => {
  // 0. the clock's value in a page that sets no knob
  { const P = page(); ok(P.Q().ms === 15000 && P.Q().tries === 3, '0 the silence clock is 15 s, 3 tries (' + P.Q().ms + ' ms, ' + P.Q().tries + ')'); }
  // 1. a held request: fails at 15 s, the next try delivers
  { const P = page(); let n = 0; P.set((u, opt) => (++n === 1 ? held(opt) : streamed(P, BYTES, {}, opt)));
    const r = await P.drive(P.ctx.ASSET_FETCH_FRESH(U));
    ok(r.ok && same(r.v, BYTES) && n === 2 && P.Q().silent === 1 && P.Q().retried === 1 && r.t >= 15000 && r.t < 15500,
       '1 a held request fails at 15 s and the next try delivers the bytes (' + (r.ok ? 'bytes ' + same(r.v, BYTES) : 'rejected ' + (r.e && r.e.message)) + ', tries ' + n + ', at ' + r.t + ' ms, silent ' + P.Q().silent + ', retried ' + P.Q().retried + ')'); }
  // 2. held on every try: the cap
  { const P = page(); let n = 0; P.set((u, opt) => { n++; return held(opt); });
    const r = await P.drive(P.ctx.ASSET_FETCH(U));
    ok(!r.ok && r.e && r.e.message === 'asset fetch: ' + U + ' -> no bytes for 15 s (3 tries)' && n === 3 && r.t >= 45000 && r.t < 46000 && P.Q().failed === 1,
       '2 held on every try: rejected after 3 tries with the failure message (' + (r.e ? '"' + r.e.message + '"' : 'resolved') + ', tries ' + n + ', at ' + r.t + ' ms)'); }
  // 3. a body that stops mid-way
  { const P = page(); let n = 0; P.set((u, opt) => (++n === 1 ? streamed(P, BYTES, { chunk: 50000, gap: 1000, stopAt: 2 }, opt) : streamed(P, BYTES, {}, opt)));
    const r = await P.drive(P.ctx.ASSET_FETCH_FRESH(U));
    ok(r.ok && same(r.v, BYTES) && n === 2 && r.t >= 17000 && r.t < 17600, '3 a body that stops mid-way fails 15 s after its last chunk, the next try delivers (' + (r.ok ? 'bytes ' + same(r.v, BYTES) : r.e && r.e.message) + ', tries ' + n + ', at ' + r.t + ' ms)'); }
  // 4. slow but moving: one byte every 10 s for a minute
  { const P = page(); let n = 0; const small = BYTES.slice(0, 7);
    P.set((u, opt) => { n++; return streamed(P, small, { chunk: 1, gap: 10000 }, opt); });
    const r = await P.drive(P.ctx.ASSET_FETCH_FRESH(U));
    ok(r.ok && same(r.v, small) && n === 1 && P.Q().silent === 0 && r.t >= 70000, '4 A SLOW-BUT-MOVING FETCH IS NOT FAILED: a byte every 10 s, 7 bytes over ' + r.t + ' ms, delivered whole (tries ' + n + ', silent ' + P.Q().silent + ')'); }
  // 5. the door-wide half: A queued silent while B streams a byte every 5 s for 60 s
  { const P = page(); let nA = 0; const small = BYTES.slice(0, 13);
    P.set((u, opt) => (/a\.bin$/.test(u) ? (++nA === 1 ? held(opt) : streamed(P, BYTES, {}, opt)) : streamed(P, small, { chunk: 1, gap: 5000 }, opt)));
    const pB = P.ctx.ASSET_FETCH_FRESH('media/geo/test/b.bin'), pA = P.ctx.ASSET_FETCH_FRESH('media/geo/test/a.bin');
    const rB = await P.drive(pB), silentDuringB = P.Q().silent;
    const rA = await P.drive(pA);
    ok(rB.ok && same(rB.v, small) && silentDuringB === 0 && rA.ok && same(rA.v, BYTES) && nA === 2 && rA.t >= rB.t + 15000 - 5000 && rA.t < rB.t + 15500,
       '5 a request queued silent while another streams is NOT failed; it fails 15 s after the door went quiet (B done at ' + rB.t + ' ms with ' + silentDuringB + ' silent; A failed once and delivered at ' + rA.t + ' ms, tries ' + nA + ')'); }
  // 6. a hidden page fails nothing
  { const P = page(); let n = 0; P.doc.hidden = true; P.set((u, opt) => (++n === 1 ? held(opt) : streamed(P, BYTES, {}, opt)));
    const p = P.ctx.ASSET_FETCH_FRESH(U);
    const r0 = await P.drive(p, 60000), n0 = n;
    P.doc.hidden = false;
    const r = await P.drive(p);
    ok(r0.pending && n0 === 1 && r.ok && same(r.v, BYTES) && n === 2 && r.t <= 60000 + 15500, '6 a hidden page fails nothing (60 s held: ' + (r0.pending ? 'still pending' : 'settled') + '); shown again, the held try fails and the next delivers at ' + r.t + ' ms'); }
  // 7. an HTTP error: at once, no retry
  { const P = page(); let n = 0; P.set(() => { n++; return Promise.resolve(new Response('', { status: 404 })); });
    const r = await P.drive(P.ctx.ASSET_FETCH(U));
    ok(!r.ok && r.e && r.e.message === 'asset fetch: ' + U + ' -> 404' && n === 1 && r.t === 0, '7 an HTTP error is an error at once, no retry ("' + (r.e && r.e.message) + '", tries ' + n + ', at ' + r.t + ' ms)'); }
  // 8. a .gz.bin in chunks
  const GZ = fs.readdirSync(path.join(ROOT, 'media/geo/chars')).filter(f => /^ch20\..*\.gz\.bin$/.test(f))[0];
  { const raw = new Uint8Array(fs.readFileSync(path.join(ROOT, 'media/geo/chars', GZ))), want = new Uint8Array(zlib.gunzipSync(raw));
    const P = page(); P.set((u, opt) => streamed(P, raw, { chunk: 16384 }, opt));
    const r = await P.drive(P.ctx.ASSET_FETCH('media/geo/chars/' + GZ));
    const O = page({ off: true }); O.set(() => Promise.resolve(new Response(raw, { status: 200 })));
    const ro = await O.drive(O.ctx.ASSET_FETCH('media/geo/chars/' + GZ));
    ok(r.ok && same(r.v, want) && ro.ok && same(ro.v, want) && P.Q().read === 1, '8 a .gz.bin read in 16 KB chunks is byte-identical to the file gunzipped, and to the off switch\'s path (' + GZ + ', ' + raw.length + ' -> ' + (r.ok ? r.v.length : 'rejected ' + (r.e && r.e.message)) + ' bytes)'); }
  // 9. no body reader
  { const P = page(); P.set(() => Promise.resolve({ ok: true, status: 200, body: null, arrayBuffer: () => Promise.resolve(BYTES.slice().buffer) }));
    const r = await P.drive(P.ctx.ASSET_FETCH(U));
    ok(r.ok && same(r.v, BYTES) && P.Q().whole === 1, '9 an answer with no body reader is read whole, bytes identical (whole ' + P.Q().whole + ')'); }
  // 10. the service worker: the built sw.js, its fetch handler answering the page's fetch
  { const SW = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
    const raw = new Uint8Array(fs.readFileSync(path.join(ROOT, 'media/geo/chars', GZ))), want = new Uint8Array(zlib.gunzipSync(raw));
    const ORIGIN = 'https://game.test/flyDiy/';
    const CS = new Map();   // the Cache Storage: url -> a stored Response
    const cache = { match: r => { const k = typeof r === 'string' ? r : r.url; const h = CS.get(k); return Promise.resolve(h ? h.clone() : undefined); },
      put: (r, res) => res.arrayBuffer().then(b => { CS.set(typeof r === 'string' ? r : r.url, new Response(b, { status: res.status })); }), keys: () => Promise.resolve([]), delete: () => Promise.resolve(true) };
    let online = true, netN = 0;
    const ls = {};
    const swCtx = { console, Promise, URL, Response, Map, Set, JSON, Math,
      self: { addEventListener: (t, f) => { ls[t] = f; }, location: { origin: 'https://game.test' }, registration: { scope: ORIGIN }, skipWaiting() {}, clients: { claim: () => Promise.resolve(), matchAll: () => Promise.resolve([]) } },
      caches: { open: () => Promise.resolve(cache) },
      fetch: req => { netN++; if (!online) return Promise.reject(new TypeError('Failed to fetch')); return Promise.resolve(new Response(raw.slice(), { status: 200 })); } };
    vm.createContext(swCtx); vm.runInContext(SW, swCtx, { filename: 'sw.js' });
    const through = (u, opt) => { const url = new URL(u, ORIGIN).href; let rp = null;
      const req = { method: 'GET', url, headers: { get: () => null } };
      ls.fetch({ request: req, respondWith: p => { rp = p; } });
      return rp ? Promise.resolve(rp) : Promise.reject(new Error('the worker did not answer')); };
    const URLG = 'media/geo/chars/' + GZ;
    const P1 = page(); P1.set(through);
    const r1 = await P1.drive(P1.ctx.ASSET_FETCH(URLG));
    online = false;
    const P2 = page(); P2.set(through);   // the reload, offline
    const n0 = netN, r2 = await P2.drive(P2.ctx.ASSET_FETCH(URLG)), n2 = netN;   // (n2 before the miss below asks the network)
    const P3 = page(); P3.set(through);
    const r3 = await P3.drive(P3.ctx.ASSET_FETCH('media/geo/chars/nothere.00000000.gz.bin'));
    ok(r1.ok && same(r1.v, want) && P1.Q().read === 1 && P1.Q().silent === 0 && P1.Q().retried === 0 && CS.size === 1,
       '10 the service worker\'s first load (a miss: the network\'s answer, cached on the way) reads through the reader, bytes identical, no silence, no retry (' + (r1.ok ? r1.v.length + ' bytes' : 'rejected ' + (r1.e && r1.e.message)) + ', cached ' + CS.size + ')');
    ok(r2.ok && same(r2.v, want) && P2.Q().read === 1 && P2.Q().silent === 0 && P2.Q().retried === 0 && n2 === n0,
       '10 A RELOAD OFFLINE: the cache\'s stored Response reads through the reader, bytes identical, no silence, no retry (' + (r2.ok ? r2.v.length + ' bytes' : 'rejected ' + (r2.e && r2.e.message)) + ', network asked ' + (n2 - n0) + ' times)');
    ok(!r3.ok && r3.t === 0 && P3.Q().retried === 0 && /Failed to fetch/.test(String(r3.e && r3.e.message)), '10 offline with nothing cached: the network\'s error at once, no retry, as before (' + (r3.e && r3.e.message) + ')'); }
  // 11. the off switch
  { const P = page({ off: true }); let n = 0; P.set((u, opt) => { n++; return held(opt); });
    const r = await P.drive(P.ctx.ASSET_FETCH(U), 120000);
    ok(P.Q().on === false && r.pending && n === 1, '11 the off switch: the plain fetch of before - a held request still pends after 120 s (on ' + P.Q().on + ', tries ' + n + ')'); }
  // 12. the page
  if (!process.argv.includes('--no-page')) await pageRow(GZ);
  console.log('GATE FETCHQUIET: ' + (bad ? 'FAIL (' + bad + ')' : 'PASS'));
  process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL the gate threw: ' + (e && e.stack || e)); console.log('GATE FETCHQUIET: FAIL (threw)'); process.exit(1); });

// ---- 12: the phone garage, its pilot's first character request held ---------------------------------------------------
async function pageRow(GZ) {
  const { openPage } = require('./_page_node.js');
  const WIP = fs.readFileSync(path.join(ROOT, require('./_load_build.js').VALIDATED.cub.build), 'utf8');
  const H = { n: 0, held: 0 };
  let set = false;
  const P = await openPage({ quiet: true, storage: { 'flydiy.wip': WIP }, query: 'profile=phone&fleet=0',
    hooks: { beforeScript(name, P) {
      if (set) return; set = true;
      P.win.FLYDIY_FETCHQUIET_MS = 300;   // (15 s of the node page's clock is 900 drawn frames: the rows above hold the 15 s)
      const f0 = P.win.fetch;
      P.win.fetch = function (u, opt) {
        const s = String(typeof u === 'string' ? u : (u && u.url) || u);
        if (s.indexOf('media/geo/chars/' + GZ) >= 0 && ++H.n === 1) {
          H.held++;
          return new P.win.Promise((res, rej) => { if (opt && opt.signal) opt.signal.addEventListener('abort', () => rej(new P.win.Error('aborted'))); });
        }
        return f0.apply(this, arguments);
      };
    } } });
  const W = P.win;
  // (8 min of wall time at most: a page that never comes up fails the row, it does not hang the gate)
  const dl = Date.now() + 8 * 60000; let hung = false;
  const cut = c => () => { if (c()) return true; if (Date.now() > dl) { hung = true; return true; } return false; };
  await P.until(cut(() => W.BOOT && W.BOOT.state === 'gone'), 900000);
  if (!hung) await P.until(cut(() => /:ch20(,|$)/.test(String(W.CAGE_CREW && W.CAGE_CREW.bodies || ''))), 120000);
  if (hung) console.log('  HUNG: boot ' + (W.BOOT && W.BOOT.state) + ', page clock ' + Math.round(P.clock.t) + ' ms, held ' + H.held + ', ch20 asked ' + H.n + ', door ' + JSON.stringify(W.FLYDIY_FETCHQUIET || null));
  const bodies = String(W.CAGE_CREW && W.CAGE_CREW.bodies || ''), Q = W.FLYDIY_FETCHQUIET || {};
  const fails = (W.BOOT && W.BOOT.failed) || [];
  ok(!hung && H.held === 1 && H.n >= 2 && Q.retried >= 1 && /:ch20(,|$)/.test(bodies) && !fails.some(f => /^crew\b/.test(f)),
     '12 THE PAGE (its clock 300 ms: ' + Q.ms + '): the phone garage with its pilot\'s first character request held - the door\'s retry dresses the pilot (held ' + H.held + ', ch20 asked ' + H.n + ' times, retried ' + Q.retried + ', bodies ' + bodies + ', boot failures ' + (fails.join(', ') || 'none') + ')');
  try { P.close(); } catch (e) {}
}
