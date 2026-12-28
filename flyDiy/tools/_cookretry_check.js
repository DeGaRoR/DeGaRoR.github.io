#!/usr/bin/env node
// GATE COOKRETRY (WS-402, 20 Dec) - a file the server refuses costs that file, never the island's prepared ground.
//
// The live game met one 503 for one of the ~800 raster cells and threw the whole cook away for the session (the page's loader and both
// workers: one Promise.all, no second ask). Held here:
//   1  THE THREE READERS over a scripted server (this checkout's files, refused on demand): the page's island loader (cut from the BUILT
//      index.html), the flight worker's simHostFetchBoot, the house worker's fetchCook. A cell refused once comes on the second ask; a
//      cell refused for good is left out ALONE; a body cut half way is asked again; a 404 is not asked again; an island file or a
//      manifest refused once no longer loses the island; every cell refused = no cook, the island and the tallies still there.
//   2  THE GROUND with one cell missing - in the middle of a strip, and at the patch's edge: inside it the lazy raster's, bit for bit
//      (as without the cook); outside it the full cook's, bit for bit; against the full cook within PREMCOOK's 0.05 mm everywhere; no
//      step at its border; the surface the same. With every cell missing: the lazy raster's, bit for bit (today's fallback).
//   3  CONTROLS that must be seen: the old rule (one refusal loses all), and a missing cell's ground 1 cm off.
//   node tools/_cookretry_check.js   -> "GATE COOKRETRY: PASS|FAIL", exit 1 on FAIL
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..'), ID = 'jolene';
let fails = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FAIL ') + m); if (!c) fails++; return !!c; };
const K = require('./premises_cook.js'), IN = require('./island_node.js');
console.log('GATE COOKRETRY');
if (!IN.islandBoot(ID, { noCook: true })) { console.log('  no ' + ID + ' in this checkout - skipped\nGATE COOKRETRY: PASS'); process.exit(0); }
const PACK = IN.premisesPack().islands.find(w => w.id === ID), V = 'town';
const CELLS = PACK.raster.cells.filter(c => c.in.indexOf(V) >= 0);
const FILES = IN.worldPack().islands.find(w => w.id === ID).files;

// ---- the server: refuse(rel, ask) -> a status, 'cut' (the body breaks), 'net' (no answer) or 0 (served); ask counts from 1
function server(refuse) {
  const asks = new Map();
  const f = url => {
    const rel = String(url).replace(/^.*?\/flyDiy\//, '').replace(/^\.\//, '').replace(/\?.*$/, ''), n = (asks.get(rel) || 0) + 1; asks.set(rel, n);
    const no = refuse ? refuse(rel, n) : 0;
    if (no === 'net') return Promise.reject(new TypeError('Failed to fetch'));
    if (typeof no === 'number' && no) return Promise.resolve(new Response('<html>refused</html>', { status: no }));
    const p = path.join(ROOT, rel);
    if (!fs.existsSync(p)) return Promise.resolve(new Response(null, { status: 404 }));
    if (no === 'cut') return Promise.resolve({ ok: true, status: 200, arrayBuffer: () => Promise.reject(new TypeError('network error')), json: () => Promise.reject(new TypeError('network error')), text: () => Promise.reject(new TypeError('network error')) });
    return Promise.resolve(new Response(fs.readFileSync(p), { status: 200 }));
  };
  f.asks = asks; return f;
}
const soon = (fn, ms) => { soon.n++; soon.sum += ms; return setImmediate(fn); }; soon.n = 0; soon.sum = 0;   // the waits are counted, not waited
// ---- the three readers: -> { cells, boot, S }
const HTML = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const LOADER = (HTML.match(/<script>[\s\S]*?<\/script>/g) || []).find(s => s.includes('FLYDIY_TOWN_VARIANT') && s.includes('premises_packs.json'));
async function page(F, edit) {
  const win = { FLYDIY_BOOT: Promise.resolve(), console: { log() {}, warn() {} } };
  const ctx = { window: win, location: { search: '?town=1' }, localStorage: { getItem: () => null, setItem() {} }, fetch: F, URLSearchParams, Response, Blob, DecompressionStream, TextDecoder, Uint8Array, Promise, JSON, Object, Error, Math, console: win.console, setTimeout: soon };
  vm.createContext(ctx);
  const src = LOADER.replace(/^<script>|<\/script>$/g, '');
  vm.runInContext('(function (window) {' + (edit ? edit(src) : src) + '\n})', ctx)(new Proxy(win, { get: (t, k) => (k in t ? t[k] : ctx[k]), set: (t, k, v) => { t[k] = v; return true; } }));
  await win.FLYDIY_BOOT;
  const b = win.ISLAND_BOOT, pc = b && b.premCook;
  return { island: !!b, cells: pc && pc.raster ? pc.raster : [], places: !!(pc && pc.places && pc.places.variants[V] && pc.places.variants[V].tallies), S: win.FLYDIY_WORLD_FETCH || {} };
}
const SIMSRC = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'sim_host.js'), 'utf8');
function simHost(edit) { const m = { exports: {} }; new Function('module', 'exports', 'require', 'setTimeout', edit ? edit(SIMSRC) : SIMSRC)(m, m.exports, require, soon); return m.exports; }
async function flight(F, edit) {
  const b = await simHost(edit).simHostFetchBoot('http://h/flyDiy/', ID, { raster: true, variant: V, fetch: F });
  return { island: !!b, cells: b && b.premCook ? b.premCook.raster : [], S: b && b.fetched || {} };
}
const HWSRC = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'house_worker.js'), 'utf8');
async function houses(F) {
  const i = HWSRC.indexOf('  function fetchCook('), j = HWSRC.indexOf('\n  }\n', i);
  const pc = await new Function('fetch', HWSRC.slice(i, j + 4) + '\nreturn fetchCook;')(F)('http://h/flyDiy/', ID, V);
  return { cells: pc ? pc.raster : [] };
}
const isCell = r => /\/premises\/r_/.test(r);
(async () => {
  console.log('1. the readers, ' + CELLS.length + ' cells of the variant ' + V);
  if (!ok(!!LOADER, 'the island loader is in index.html')) { console.log('GATE COOKRETRY: FAIL'); process.exit(1); }
  const one = CELLS[CELLS.length >> 1].src, ISLF = Object.values(FILES).find(r => r.src).src, N = CELLS.length;
  const key = c => c.ci + ',' + c.cj + ',' + c.sig, all = CELLS.map(c => c.c[0] + ',' + c.c[1] + ',' + c.sig), oneKey = all[CELLS.length >> 1];
  const isAll = L => L.length === N && new Set(L.map(key)).size === N, isRest = L => L.length === N - 1 && !L.some(c => key(c) === oneKey);
  const st = S => 'asked ' + S.asked + ', refused ' + S.failed + ', again ' + S.retried + ', never came ' + S.gone + ', cells left out ' + S.left;
  for (const [name, R] of [['the page', page], ['the flight worker', flight]]) {
    let F = server(), r = await R(F);
    ok(r.island && isAll(r.cells) && r.S.failed === 0 && r.S.retried === 0 && r.S.asked === [...F.asks.values()].reduce((a, b) => a + b, 0) && [...F.asks.values()].every(n => n === 1 || name === 'the page'), name + ', nothing refused: every cell, no file asked again (' + st(r.S) + ')');
    r = await R(server((f, n) => (f === one && n === 1 ? 503 : 0)));
    ok(r.island && isAll(r.cells) && r.S.failed === 1 && r.S.retried === 1 && r.S.gone === 0 && r.S.left === 0, name + ', one cell refused once (503): every cell there (' + st(r.S) + ')');
    r = await R(server((f, n) => (f === one && n === 1 ? 'cut' : f === one && n === 2 ? 'net' : 0)));
    ok(r.island && isAll(r.cells) && r.S.failed === 1 && r.S.retried === 2 && r.S.left === 0, name + ', one cell cut half way, then no answer: there on the third ask (' + st(r.S) + ')');
    F = server(f => (f === one ? 503 : 0)); r = await R(F);
    ok(r.island && isRest(r.cells) && r.S.left === 1 && r.S.gone === 1 && F.asks.get(one) === 3, name + ', one cell refused for good: that one left out after 3 asks, the other ' + (N - 1) + ' there (' + st(r.S) + ')');
    F = server(f => (f === one ? 404 : 0)); r = await R(F);
    ok(r.island && isRest(r.cells) && r.S.left === 1 && r.S.retried === 0 && F.asks.get(one) === 1, name + ', one cell not there (404): asked once, left out (' + st(r.S) + ')');
    r = await R(server((f, n) => (n === 1 && (f === ISLF || /world_packs|premises_packs/.test(f)) ? 503 : 0)));
    ok(r.island && isAll(r.cells), name + ', an island file and both manifests refused once: the island and every cell there (' + st(r.S) + ')');
    r = await R(server(f => (isCell(f) ? 503 : 0)));
    ok(r.island && r.cells.length === 0 && r.S.left === N && (name !== 'the page' || r.places), name + ', every cell refused: no cook, the island' + (name === 'the page' ? ' and the houses\' tallies' : '') + ' still there (' + st(r.S) + ')');
  }
  let h = await houses(server()); ok(isAll(h.cells), 'the house worker, nothing refused: every cell');
  h = await houses(server(f => (f === one ? 503 : 0))); ok(isRest(h.cells), 'the house worker, one cell refused: the other ' + (N - 1) + ' there');
  h = await houses(server(f => (isCell(f) ? 503 : 0))); ok(!h.cells.length, 'the house worker, every cell refused: no cook');
  ok(soon.n > 0 && soon.sum / soon.n > 400 && soon.sum / soon.n < 3000, 'a refused file waits before it is asked again (' + Math.round(soon.sum / soon.n) + ' ms on average, ' + soon.n + ' waits)');
  ok(/H\.worldFetch = \{ page: W\.FLYDIY_WORLD_FETCH/.test(fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'flight_recorder.js'), 'utf8')), 'the flight log\'s header carries the counts (worldFetch)');

  console.log('2. the ground');
  const { C, PG, GENS, CAT } = K.headless(), VV = K.VARIANTS.find(v => v.name === V), rec = K.dropOf(PG, PG.unwrap(fs.readFileSync(K.fixturePath(ID), 'utf8')).rec, VV);
  const full = IN.premCook(ID, true).raster.filter(c => CELLS.some(x => x.c[0] === c.ci && x.c[1] === c.cj && x.sig === c.sig));
  const build = r => (GENS[r.gen] ? GENS[r.gen].build(r.P, 0) : null);
  const world = cells => { const b = IN.islandBoot(ID, { noCook: true }); if (cells && cells.length) b.premCook = { raster: cells };
    const W = C.makeWorld(0, { island: C.ISLAND_GEN.makeIsland(b), premises: PG.envelope(null, rec), catalogue: CAT }); W.__O = W.premises.set(rec, { catalogue: CAT, globals: GENS, build, pool: [], raster: true }); return W; };
  const WF = world(full), O = WF.__O, S = O.rasterCell, Fr = O.frame, has = new Set(full.map(c => c.ci + ',' + c.cj));
  ok(O.rasterCooked && O.rasterCooked.taken === N, 'the full cook: ' + (O.rasterCooked && O.rasterCooked.taken) + ' cells taken of ' + N);
  const cellAt = (x, z) => { const l = Fr.toLocal ? Fr.toLocal(x, z) : null; return l && [Math.floor(l[0] / S), Math.floor(l[1] / S)]; };
  const RW = rec.layers.runways.filter(r => r.c), mid = RW.map(r => ({ id: r.id, c: [Math.floor(r.c[0] / S), Math.floor(r.c[1] / S)] })).filter(m => has.has(m.c.join(',')));
  const strip = mid.find(m => m.id === 'w2') || mid[0];
  const side = c => [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(d => !has.has((c.ci + d[0]) + ',' + (c.cj + d[1]))).length, tiles = c => PG.rasterCellIndex(c.bytes).at.size;
  const edge = full.filter(c => side(c) === 2).sort((a, b) => tiles(b) - tiles(a))[0];
  if (ok(!!strip && !!edge, 'a cell under the middle of a strip (' + (strip && strip.id + ' at ' + strip.c) + ') and one at the patch\'s edge (' + (edge && edge.ci + ',' + edge.cj + ', ' + tiles(edge) + ' tiles, two sides open') + ')')) {
    const WL = world(null);
    let s = 20261220; const rnd = () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return s / 4294967296; };
    const read = (W, lx, lz) => { const w = Fr.toWorld(lx, lz); return [W.terrainH(w[0], w[1]), W.surface ? W.surface(w[0], w[1]) : O.surfaceAt(w[0], w[1])]; };
    const compare = (W, ci, cj, lift) => {
      const r = { inBad: 0, outBad: 0, worst: 0, step: 0, surf: 0, n: 0, nan: 0 }, up = (lx, lz, h) => (lift && lx >= ci * S && lx < (ci + 1) * S && lz >= cj * S && lz < (cj + 1) * S ? h + lift : h);
      for (let k = 0; k < 24000; k++) {
        const lx = (ci - 0.5 + 2 * rnd()) * S, lz = (cj - 0.5 + 2 * rnd()) * S, inside = Math.floor(lx / S) === ci && Math.floor(lz / S) === cj;
        const a = read(W, lx, lz), f = read(WF, lx, lz), l = read(WL, lx, lz), h = up(lx, lz, a[0]); r.n++;
        if (!(h === h)) r.nan++;
        if (inside ? h !== l[0] : h !== f[0]) r[inside ? 'inBad' : 'outBad']++;
        r.worst = Math.max(r.worst, Math.abs(h - f[0])); if (String(a[1]) !== String(f[1])) r.surf++;
      }
      // the border, crossed 1 mm either side, all four edges: the step there against the full cook's own
      for (let k = 0; k < 4000; k++) { const e = k & 3, t = rnd() * S, B = (e & 1 ? 1 : 0) * S, p = d => (e < 2 ? [ci * S + B + d, cj * S + t] : [ci * S + t, cj * S + B + d]), a = p(-0.001), b = p(0.001);
        const dW = up(b[0], b[1], read(W, b[0], b[1])[0]) - up(a[0], a[1], read(W, a[0], a[1])[0]), dF = read(WF, b[0], b[1])[0] - read(WF, a[0], a[1])[0]; r.step = Math.max(r.step, Math.abs(dW - dF)); }
      return r;
    };
    const good = r => !r.nan && !r.inBad && !r.outBad && r.worst <= 5e-5 && r.step <= 1e-4 && !r.surf;
    const say = r => r.n + ' points: ' + r.inBad + ' inside differ from the ground without a cook, ' + r.outBad + ' outside from the full cook, worst ' + (r.worst * 1000).toFixed(4) + ' mm, step at the border ' + (r.step * 1000).toFixed(4) + ' mm, ' + r.surf + ' surfaces, ' + r.nan + ' holes';
    let W1 = null;
    for (const [what, ci, cj] of [['the middle of the strip ' + strip.id, strip.c[0], strip.c[1]], ['the patch\'s edge', edge.ci, edge.cj]]) {
      const W = world(full.filter(c => !(c.ci === ci && c.cj === cj))), r = compare(W, ci, cj); W1 = W1 || W;
      ok(W.__O.rasterCooked.taken === N - 1 && good(r), what + ' missing: ' + say(r));
    }
    const WN = world([]); let d = 0, n = 0;
    for (const c of full) for (let k = 0; k < 30; k++) { const lx = (c.ci + rnd()) * S, lz = (c.cj + rnd()) * S; if (read(WN, lx, lz)[0] !== read(WL, lx, lz)[0]) d++; n++; }
    ok(d === 0 && !WN.__O.rasterCooked, 'every cell missing: the ground without a cook, bit for bit (' + n + ' points, ' + d + ' differ)');

    console.log('3. the controls');
    const r = compare(W1, strip.c[0], strip.c[1], 0.01);
    ok(!good(r) && r.step > 0.009, 'the missing cell\'s ground 1 cm off is seen (worst ' + (r.worst * 1000).toFixed(2) + ' mm, step ' + (r.step * 1000).toFixed(2) + ' mm)');
  }
  const oldPage = s => { const t = s.replace(/\n\s*\.catch\(function \(e\) \{ if \(!FS\.left\+\+\)[^\n]*/, ''); if (t === s) throw new Error('the control\'s anchor is gone from the loader'); return t; };
  const oldSim = s => { const t = s.replace('.catch(() => { S.left++; })', ''); if (t === s) throw new Error('the control\'s anchor is gone from sim_host.js'); return t; };
  const no1 = f => (f === one ? 503 : 0), a = await page(server(no1), oldPage), b = await flight(server(no1), oldSim);
  ok(a.cells.length === 0 && b.cells.length === 0, 'the old rule (no catch of a cell\'s own) loses every cell to one refusal, and is seen (page ' + a.cells.length + ', flight worker ' + b.cells.length + ' cells)');
  console.log('GATE COOKRETRY: ' + (fails ? 'FAIL' : 'PASS'));
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('  FAIL threw: ' + (e && e.stack || e) + '\nGATE COOKRETRY: FAIL'); process.exit(1); });
