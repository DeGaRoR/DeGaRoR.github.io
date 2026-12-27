#!/usr/bin/env node
// _picfresh_check.js - GATE PICFRESH (b08, the user 26 Dec after the demo: "many planes in the picker have no picture").
//
// THE FAULT: sw.js served everything under media/ cache-first, on the word "content-hashed, immutable". The pictures are not:
// media/thumbs/index.json, media/heroes/index.json and every picture under thumbs/, heroes/, fiches/ (and the handbook's,
// garage_view's, scenery's index) keep their names and are rewritten by every bake. A browser kept the FIRST index it ever
// fetched (PLANE_THUMB's {cache: 'no-cache'} never reached the network: the worker answered from its cache), so every list row
// baked after that visit drew its glyph - for good. The repo was complete (52 of 52 player rows with a file, a thumb, a hero).
//
// THE ROWS (run through the built sw.js's own fetch handler, in a vm, for every media file on disk):
//   FRESH    the lists' pictures and their indexes (un-hashed under media/thumbs/, heroes/, fiches/) are answered from the
//            NETWORK when it answers, and a stale copy in the cache is replaced
//   SWR      every other un-hashed file answers from the cache AT ONCE (no network wait: a warm start is no slower) and the
//            cache holds the network's copy once the refresh behind it is done (A0 26 Dec: "later visits must not get slower")
//   OFFLINE  every un-hashed file answers from the cache when the network fails (the game still boots offline)
//   HASHED   a hashed file (geo, world, audio) with a cache hit never touches the network (the cache-first that pays)
//   SHOWN    every list row a player's picker can show (garage.js PLAYER_CLASSES, not rides, not deleted - lab rows included)
//            has its build file, a picture in media/thumbs/index.json whose file exists, and a hero likewise
//   --selftest: five mutants, each must go red: the old all-cache-first worker, no offline fallback, network-first for
//            everything, the refresh waited on, a player row whose picture is missing from the index
//   --replay <urls.json>: the media URLs a start asked (a page's resource entries, paths from the site root's flyDiy/), all in
//            the cache: how many reach the network and how many the page WAITS on, through this sw.js
//
//   node tools/_picfresh_check.js [--selftest] [--sw <sw.js>] [--replay <urls.json>]   (default: the built flyDiy/sw.js)
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
const SELF = argv.includes('--selftest');
const SW = path.resolve(opt('sw', path.join(ROOT, 'sw.js')));
const ORIGIN = 'https://flydiy.test';
const SCOPE = ORIGIN + '/flyDiy/';

// ---- the worker in a vm: caches, fetch and the event as small fakes --------------------------------------------------------
function worker(text) {
  const store = new Map(), calls = [];
  let online = true;
  const body = (url, tag) => ({ ok: true, status: 200, url, tag, clone() { return body(url, tag); }, headers: { get: () => null } });
  const keyOf = r => (typeof r === 'string' ? r : r.url);
  const cache = { match: r => Promise.resolve(store.get(keyOf(r))), put: (r, res) => { store.set(keyOf(r), res); return Promise.resolve(); },
    keys: () => Promise.resolve([...store.keys()].map(url => ({ url }))), delete: r => Promise.resolve(store.delete(keyOf(r))),
    add: url => { store.set(url, body(url, 'net')); return Promise.resolve(); } };
  const handlers = {}, pend = [];
  const self = { addEventListener: (k, f) => { handlers[k] = f; }, location: { origin: ORIGIN }, registration: { scope: SCOPE },
    skipWaiting() {}, clients: { claim: () => Promise.resolve(), matchAll: () => Promise.resolve([]) } };
  const ctx = { self, caches: { open: () => Promise.resolve(cache) }, URL, Promise, console, setTimeout,
    fetch: r => { calls.push(keyOf(r)); return online ? Promise.resolve(body(keyOf(r), 'net')) : Promise.reject(new TypeError('offline')); },
    Response: function (b, o) { return Object.assign({ ok: true, status: (o && o.status) || 200 }, o); } };
  vm.runInNewContext(text, ctx, { filename: 'sw.js' });
  if (!handlers.fetch) throw new Error('no fetch handler in ' + SW);
  return {
    store, calls,
    set online(v) { online = v; },
    stale(url) { store.set(url, body(url, 'stale')); },
    // one request through the handler: the response's tag ('net' | 'stale' | null when the worker let it through)
    ask(url) {
      let p = null;
      const n0 = calls.length;
      handlers.fetch({ request: { url, method: 'GET', headers: { get: () => null } }, respondWith: x => { p = x; }, waitUntil: x => { pend.push(Promise.resolve(x).catch(() => {})); } });
      if (!p) return Promise.resolve('through');
      return Promise.resolve(p).then(r => (r ? r.tag : null), () => 'error');
    },
    settle() { return Promise.all(pend.splice(0)); },
  };
}

function mediaFiles() {
  const out = [];
  (function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else out.push(path.relative(ROOT, p).split(path.sep).join('/')); } })(path.join(ROOT, 'media'));
  return out.sort();
}
// the gate's own reading of a hashed name - the worker's must agree (a disagreement is a red, whichever is wrong)
const HASHED = /(^|[._-])[0-9a-f]{8,}(\.[a-z0-9]+)+$/i;
const FRESH = /\/media\/(thumbs|heroes|fiches)\//;

// --replay: a start's media asks, every one already in the cache - those that reach the network, those the page waits on
async function replay(text, urls) {
  const w = worker(text); let net = 0, wait = 0; const waited = [];
  for (const p of urls) { const u = SCOPE + p.replace(/^\/?(flyDiy\/)?/, ''); w.stale(u); }
  for (const p of urls) { const u = SCOPE + p.replace(/^\/?(flyDiy\/)?/, ''); const n0 = w.calls.length; const tag = await w.ask(u);
    if (w.calls.length > n0) net++; if (tag === 'net') { wait++; waited.push(p); } }
  await w.settle();
  return { asks: urls.length, net, wait, waited };
}

async function swRows(text, files) {
  const fails = [];
  const plain = files.filter(f => !HASHED.test(f.slice(f.lastIndexOf('/') + 1)));
  const fresh = plain.filter(f => FRESH.test('/' + f)), swr = plain.filter(f => !FRESH.test('/' + f));
  const hashed = files.filter(f => HASHED.test(f.slice(f.lastIndexOf('/') + 1)));
  // FRESH
  { const w = worker(text); let bad = [];
    for (const f of fresh) { const u = SCOPE + f; w.stale(u); const tag = await w.ask(u); const kept = w.store.get(u);
      if (tag !== 'net' || !kept || kept.tag !== 'net') bad.push(f + ' (' + tag + ')'); }
    const idx = ['media/thumbs/index.json', 'media/heroes/index.json', 'media/fiches/index.json'].filter(f => fresh.includes(f)).length;
    if (bad.length) fails.push('FRESH: ' + bad.length + ' of ' + fresh.length + ' list pictures / indexes answered from a stale cache: ' + bad.slice(0, 4).join(', '));
    else if (idx < 3) fails.push('FRESH: only ' + idx + ' of the 3 picture indexes (thumbs, heroes, fiches) are in the fresh class');
    else console.log('  FRESH: ' + fresh.length + ' list pictures and indexes (thumbs, heroes, fiches) from the network'); }
  // SWR
  { const w = worker(text); let bad = [];
    for (const f of swr) { const u = SCOPE + f; w.stale(u); const tag = await w.ask(u); await w.settle(); const kept = w.store.get(u);
      if (tag !== 'stale' || !kept || kept.tag !== 'net') bad.push(f + ' (' + tag + ', cache ' + (kept && kept.tag) + ')'); }
    if (bad.length) fails.push('SWR: ' + bad.length + ' of ' + swr.length + ' other un-hashed files did not answer from the cache at once and refresh behind: ' + bad.slice(0, 4).join(', '));
    else console.log('  SWR: ' + swr.length + ' other un-hashed files from the cache at once, the cache refreshed behind'); }
  // OFFLINE
  { const w = worker(text); w.online = false; let bad = [];
    for (const f of plain) { const u = SCOPE + f; w.stale(u); const tag = await w.ask(u); if (tag !== 'stale') bad.push(f + ' (' + tag + ')'); }
    if (bad.length) fails.push('OFFLINE: ' + bad.length + ' of ' + plain.length + ' un-hashed files gave nothing offline: ' + bad.slice(0, 4).join(', '));
    else console.log('  OFFLINE: the same ' + plain.length + ' from the cache with no network'); }
  // HASHED
  { const w = worker(text); const sample = hashed.filter((f, i) => i % 7 === 0 && !/\/media\/audio\//.test('/' + f)); let bad = [];
    for (const f of sample) { const u = SCOPE + f; w.stale(u); const n0 = w.calls.length; const tag = await w.ask(u); if (tag !== 'stale' || w.calls.length !== n0) bad.push(f); }
    if (!sample.length) fails.push('HASHED: no hashed media file found to try');
    else if (bad.length) fails.push('HASHED: ' + bad.length + ' of ' + sample.length + ' hashed files went to the network over a cache hit: ' + bad.slice(0, 4).join(', '));
    else console.log('  HASHED: ' + sample.length + ' hashed files (1 in 7) answered from the cache, no network'); }
  return fails;
}

// ---- SHOWN: the player's list rows against the pictures ---------------------------------------------------------------------
function playerClasses() {
  const g = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'garage.js'), 'utf8');
  const m = /const PLAYER_CLASSES = (\[[^\]]*\])/.exec(g);
  if (!m) throw new Error('garage.js: PLAYER_CLASSES not found');
  return JSON.parse(m[1].replace(/'/g, '"'));
}
function shownRows(lists, thumbs, heroes, cls) {
  const fails = [];
  const rows = lists.planes.filter(p => p && cls.includes(p.list) && !p.rides && !p.deleted);
  for (const p of rows) {
    const k = p.thumb || 'list:' + p.n, why = [];
    if (!p.file || !fs.existsSync(path.join(ROOT, p.file))) why.push('no build file ' + (p.file || '(none)'));
    const t = thumbs[k]; if (!t) why.push('no picture for ' + k + ' in media/thumbs/index.json'); else if (!fs.existsSync(path.join(ROOT, 'media', 'thumbs', t))) why.push('thumbs/' + t + ' missing');
    const h = heroes[k]; if (!h) why.push('no hero for ' + k); else if (!fs.existsSync(path.join(ROOT, 'media', 'heroes', h))) why.push('heroes/' + h + ' missing');
    if (why.length) fails.push('SHOWN: row ' + p.n + ' ' + p.name + ': ' + why.join('; '));
  }
  return { fails, n: rows.length };
}

async function main() {
  const text = fs.readFileSync(SW, 'utf8');
  if (opt('replay', null)) {
    const urls = JSON.parse(fs.readFileSync(opt('replay'), 'utf8')).filter(u => /\/media\//.test('/' + u));
    const r = await replay(text, urls);
    console.log('PICFRESH REPLAY ' + JSON.stringify({ sw: path.relative(ROOT, SW), asks: r.asks, network: r.net, waited: r.wait, waitedOn: r.waited.slice(0, 40) }));
    return;
  }
  const files = mediaFiles();
  const lists = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds', 'lists', 'plane_lists.json'), 'utf8'));
  const thumbs = JSON.parse(fs.readFileSync(path.join(ROOT, 'media', 'thumbs', 'index.json'), 'utf8')).thumbs || {};
  const heroes = JSON.parse(fs.readFileSync(path.join(ROOT, 'media', 'heroes', 'index.json'), 'utf8')).heroes || {};
  const cls = playerClasses();
  console.log('GATE PICFRESH: ' + path.relative(ROOT, SW) + ', ' + files.length + ' media files, player classes ' + cls.join('/'));
  const fails = await swRows(text, files);
  const sh = shownRows(lists, thumbs, heroes, cls);
  fails.push(...sh.fails);
  if (!sh.fails.length) console.log('  SHOWN: ' + sh.n + ' player rows, each with its build file, its picture and its hero');
  let selfFails = 0;
  if (SELF) {
    // the mutants of the fetch path (each must turn at least one row red)
    const fresh = /  if \(!HASHED\.test\([\s\S]*?\n    return;\n  \}\n(?=  e\.respondWith)/;
    const mut = [
      ['the old worker: all media cache-first', text.replace(fresh, ''), 'FRESH'],
      ['no offline fallback', text.replace('err => c.match(req).then(hit => hit || Promise.reject(err))', 'err => Promise.reject(err)'), 'OFFLINE'],
      ['network-first for everything', text.replace(/const HASHED = [^\n]*/, 'const HASHED = /$^/;').replace(/const FRESH = [^\n]*/, 'const FRESH = /./;'), 'HASHED'],
      ['the refresh waited on', text.replace('e.respondWith(p.then(o => o.hit || o.net));', 'e.respondWith(p.then(o => o.net));'), 'SWR'],
    ];
    for (const [name, t, row] of mut) {
      if (t === text) { console.log('  SELFTEST FAIL: the mutant "' + name + '" changed nothing (the worker\'s text moved?)'); selfFails++; continue; }
      const f = await swRows(t, files);
      if (f.some(x => x.startsWith(row))) console.log('  selftest: "' + name + '" -> ' + row + ' red');
      else { console.log('  SELFTEST FAIL: "' + name + '" stayed green on ' + row); selfFails++; }
    }
    { const first = lists.planes.find(p => p && cls.includes(p.list) && !p.rides && !p.deleted);
      const t2 = Object.assign({}, thumbs); delete t2[first.thumb || 'list:' + first.n];
      const f = shownRows(lists, t2, heroes, cls).fails;
      if (f.length) console.log('  selftest: row ' + first.n + '\'s picture dropped from the index -> SHOWN red');
      else { console.log('  SELFTEST FAIL: a dropped picture stayed green'); selfFails++; } }
  }
  for (const f of fails) console.log('  FAIL ' + f);
  const n = fails.length + selfFails;
  console.log('GATE PICFRESH: ' + (n ? 'FAIL (' + n + ')' : 'PASS'));
  process.exit(n ? 1 : 0);
}
main().catch(e => { console.log('GATE PICFRESH: FAIL (' + (e && e.stack || e) + ')'); process.exit(1); });
