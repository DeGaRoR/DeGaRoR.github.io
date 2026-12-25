// ============================================================
// THE HOUSES' OWN THREAD (G830-G832, 2026-09-29; C2a of QUEUE-C, futureDesigns/ARCH-2026-09-27.md §3.2 (b), §3.4
// step 1). render_premises.js generated every house on the main thread - VILLAGE_GEN.placeHouse, HOUSE_GEN.build at
// lod 0 and lod 1 (the voxel AO bake: 100-200 ms a house), the plot's dressing (finishPlot, the fence's bags and
// bake, the outbuilding's build, the lot patch): the roll-out's town step, and a 100-200 ms frame whenever a site
// streamed in. This file is a Blob worker that does that generation (src/viewer/premises_build.js, the same code the
// page runs inline) and hands back TRANSFERABLE typed arrays - positions, normals, uv, AO, lit, the window slot, the
// index - that the page only stands up as BufferGeometry.
//
// THE USER'S RULE HOLDS: one upfront load. The worker only takes the work off the main thread; the town step and the
// settle (app.js TRIP_STEPS) wait, under the loading screen, for every result within their reach, exactly as they
// waited for the inline builds.
//
// THE WORKER'S WORLD. A house stands on the COMPOSED ground (P.ground reads the premises' terrain - the island's
// heights + every modifier, the cooked raster when the page reads it), so the worker makes that world itself, the
// physics worker's way (sim_host.js simHostFetchBoot: the trimmed island boot through the page's own URLs, one gzip
// stream each; + the island's cooked raster cells under the page's raster flag, as the loader brings them), then
// makeWorld(0, { premises, island }) on the page's own premises text, and at the renderer's make the page's own
// recompose: world.premises.set(rec, { build, pool }) with the record, the tree pool and the generators the page has.
// Started by world_boot.js (FLYDIY_WORLD_COMPOSE) right after the page's own makeWorld, so the ~5 s of it runs beside
// the garage's boot.
//
// THE CACHE (IndexedDB 'flydiy-houses', two stores: 'r' the packed result, 'd' its delta to the village's two
// tallies - premises_build.js's header): a key is
//   FLYDIY_BUILD | HW_V | PREMISES_BUILD.V | the dials (lod 1, the outbuildings' lod) |
//   kind:id:seed | the entry's INPUTS (G841, premises_build.js inputSig: the entry as composed, its zone's rules and road,
//   the raster cells' signatures of the ground under it) | the hash of the tallies BEFORE it
// - a house's output is a pure function of exactly that. G841: the key held the whole record's hash, so any edit (and
// any reload after one) re-generated the whole town; now an edit re-keys only what it touched. And the tallies are the
// COOK's (premises_build.js makeTallies: each job's rank `tr`), so the key no longer depends on the order the page asks
// in - a second visit from another stand hits as well. A hit applies the stored delta (so what follows is keyed and
// generated as if the house had been built) and reads the arrays back; a second visit generates nothing. Another
// FLYDIY_BUILD's entries are dropped when the worker opens the cache (a new deploy re-builds once). A cache is a
// cache: no IndexedDB (a private window, a refusal, eviction) is a miss, and a miss generates.
//
// ?housew=0 (or localStorage flydiy.housew = '0') turns it off: the page generates inline, as before (the gate's
// reference). file:// or no Worker: off, silently. The editor (PREMISES_HOST_OPEN) builds inline.
// GATE HOUSEWORKER (tools/_houseworker_check.js) is the proof: bit-identical to the inline build for every entry on
// Jolene, no house generation on the page's thread in the town step, a warm cache builds 0.
// ============================================================
'use strict';
const HW_V = 3;   // G841: the key is the entry's own inputs (premises_build.js inputSig), not the record's hash; 3 (G2890): the lot patch stops at the shore
// the page's generator files, in the page's order (build.js MANIFEST.world), by the global each publishes; the worker
// imports those the page has (the lazy two only when the page loaded them)
// (C2c: ground_tex.js before lot_tex.js - since AS2 (G910) the lot's sets are the ground library's view, LOT_TEX_SETS; without it
// the worker threw at its init on train 17 and every house was built on the page)
const HW_FILES = [['HOUSE_TEX_SETS', 'src/viewer/house_tex.js'], ['GROUND_TEX', 'src/viewer/ground_tex.js'], ['LOT_GROUND', 'src/viewer/lot_tex.js'], ['SIGN_TEX_META', 'src/viewer/sign_tex.js'],
  ['HOUSE_KIT', 'tools/_house_kit.js'], ['HOUSE_GEN', 'tools/_house_gen.js'], ['BIG_GEN', 'tools/_big_gen.js'], ['SHED_GEN', 'tools/_shed_gen.js'],
  ['HANGAR_GEN', 'tools/_hangar_gen.js'], ['TOWER_GEN', 'tools/_tower_gen.js'], ['TRAM_GEN', 'tools/_tram_gen.js'], ['TOTEM_GEN', 'tools/_totem_gen.js'],
  ['VILLAGE_GEN', 'tools/_village_gen.js'], ['PREMISES_BUILD', 'src/viewer/premises_build.js'],
  // (C3c, G861) a kit plot's lot (Metlakatla on the kit): the job kind 'kit' - imported whatever the page has loaded
  ['KIT_LOT', 'src/viewer/kit_lot.js'],
  // (PERF-WORLDBUILD, 22 Nov) the strips' geometry: PAVEMENT.stripGeometry on the worker's composed ground ('strips' below)
  ['PAVEMENT', 'src/viewer/pavement.js']];
const HW_LAZY = [['SPORT_GEN', 'tools/_sport_gen.js'], ['MARINE_GEN', 'tools/_marine_gen.js'], ['NAVAID_GEN', 'tools/_navaid_gen.js'], ['METEO_GEN', 'tools/_meteo_gen.js']];
const HW_DB = 'flydiy-houses';

// ---- THE WORKER'S BODY (thread-agnostic: `port` = { post(m, transfer), on(fn) }) ------------------------------------
function houseWorkerBody(G, port) {
  const st = { world: null, O: null, rec: null, B: null, epoch: -1, db: null, deltas: new Map(), prefix: '', build: '', size: 0,
               built: 0, hits: 0, misses: 0, genMs: 0, initMs: 0, composeMs: 0, err: null, moved: 0, kept: 0, bytes: 0 };
  // a result posted with its arrays TRANSFERRED: each buffer detached here after the post (kept = a copy was made)
  const send = (m, tr) => { port.post(m, tr); for (const b of tr) { if (b.byteLength === 0) st.moved++; else st.kept++; } };
  const sizeOf = tr => tr.reduce((a, b) => a + b.byteLength, 0);
  const C = { G, get PG() { return G.PREMISES_GEN; }, get O() { return st.O; }, get rec() { return st.rec; }, get world() { return st.world; },
              waterY: () => (st.world && st.world.waterH ? st.world.waterH(0, 0) : -1e9), size: () => st.size,
              waterH: (x, z) => (st.world && st.world.waterH ? st.world.waterH(x, z) : -Infinity), pierWater: true,   // G843
              game: true, lod1: true, outLod: 1, props: new Set(), pp: true, lotGround: true };
  const now = () => (G.performance ? G.performance.now() : Date.now());
  // ---- the cache ----
  const idbReq = r => new Promise(res => { r.onsuccess = () => res(r.result); r.onerror = () => res(undefined); });
  function idbOpen() {
    return new Promise(res => {
      let r; try { r = G.indexedDB && G.indexedDB.open(HW_DB, 1); } catch (e) { r = null; }
      if (!r) { res(null); return; }
      r.onupgradeneeded = () => { const db = r.result; for (const s of ['r', 'd']) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s); };
      r.onsuccess = () => res(r.result); r.onerror = () => res(null); r.onblocked = () => res(null);
    });
  }
  async function idbLoad(prefix, build) {
    if (!st.db) st.db = await idbOpen();
    st.deltas = new Map();
    if (!st.db) return;
    try {
      // another build's entries go (a deploy re-builds once); a cache past 6 000 entries starts again
      const keys = (await idbReq(st.db.transaction(['d'], 'readonly').objectStore('d').getAllKeys())) || [];
      const stale = keys.filter(k => String(k).indexOf(build + '|') !== 0);
      if (stale.length || keys.length > 6000) {
        const tx = st.db.transaction(['r', 'd'], 'readwrite'), R = tx.objectStore('r'), D = tx.objectStore('d');
        for (const k of keys.length > 6000 ? keys : stale) { R.delete(k); D.delete(k); }
        await new Promise(res => { tx.oncomplete = res; tx.onerror = res; tx.onabort = res; });
      }
      const range = G.IDBKeyRange.bound(prefix, prefix + '￿');
      const s = st.db.transaction(['d'], 'readonly').objectStore('d');
      const [ks, vs] = await Promise.all([idbReq(s.getAllKeys(range)), idbReq(s.getAll(range))]);
      if (ks && vs) for (let i = 0; i < ks.length; i++) st.deltas.set(ks[i], vs[i]);
    } catch (e) { st.deltas = new Map(); }
  }
  function idbPut(key, r, d) {
    if (!st.db) return;
    try { const tx = st.db.transaction(['r', 'd'], 'readwrite'); tx.objectStore('r').put(r, key); tx.objectStore('d').put(d || 0, key); } catch (e) {}
  }
  function idbGet(key) {
    if (!st.db) return Promise.resolve(undefined);
    try { return idbReq(st.db.transaction(['r'], 'readonly').objectStore('r').get(key)); } catch (e) { return Promise.resolve(undefined); }
  }
  // ---- the messages ----
  async function init(m) {
    const t0 = now();
    st.build = String(m.build || 'dev');
    st.where = { base: m.base, island: m.island, variant: m.variant || null };   // (WS-629: the patch cook's manifest is fetched from there)
    // what the generators and the core read off `window` in a page; images are the page's (the geometry reads a
    // set's METADATA - house_tex's `ribbed`, sign_tex's aspects - never its pixels)
    G.window = G;
    if (typeof G.Image === 'undefined') G.Image = function Image() { this.complete = false; this.naturalWidth = 0; this.width = 0; this.height = 0; this.src = ''; this.addEventListener = function () {}; this.removeEventListener = function () {}; };
    for (const k of Object.keys(m.flags || {})) G[k] = m.flags[k];
    G.module = { exports: {} };
    G.importScripts(m.urls.three);
    G.module = { exports: {} };
    G.importScripts(m.urls.core);
    G.module = { exports: {} };
    G.importScripts(m.urls.simHost);
    const SH = G.module.exports;
    G.module = undefined;
    // assets.js's shared 1x1 for a FLAT map (G903): the worker's materials are never drawn - a plain texture stands in
    if (typeof G.TEX_FLAT !== 'function') G.TEX_FLAT = () => new G.THREE.Texture();
    for (const [, f] of HW_FILES) G.importScripts(m.urls[f]);
    for (const [g, f] of HW_LAZY) if (m.lazy && m.lazy.indexOf(g) >= 0 && m.urls[f]) G.importScripts(m.urls[f]);
    // the island's trimmed boot, and its cooked raster cells when the page reads them (the loader's rule: a cook that
    // does not arrive is a lazy raster) - G1430: the cells of the page's variant alone (m.variant, 'town' / 'default')
    const boot = await SH.simHostFetchBoot(m.base, m.island, { hydro: m.hydro, raster: !!m.raster, variant: m.variant });
    if (!boot) throw new Error('no island "' + m.island + '"');
    if (m.raster && !boot.premCook) boot.premCook = await fetchCook(m.base, m.island, m.variant);
    const island = G.ISLAND_GEN.makeIsland(boot);
    st.world = G.makeWorld(0, { premises: m.premises, island });
    st.initMs = now() - t0;
    port.post({ cmd: 'ready', ms: st.initMs, fetched: boot.fetched || null });
  }
  function fetchCook(base, name, variant) {
    const gz = buf => new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer().then(b => new Uint8Array(b));
    return fetch(base + 'src/core/premises_packs.json').then(r => (r.ok ? r.json() : { islands: [] })).then(PP => {
      const pi = (PP.islands || []).find(w => w.id === name);
      if (!pi || !pi.raster) return null;
      const got = [];
      return Promise.all(pi.raster.cells.filter(c => !variant || !c.in || c.in.indexOf(variant) >= 0).map(c => fetch(base + c.src).then(res => { if (!res.ok) throw new Error(c.src + ' ' + res.status); return res.arrayBuffer(); })
        .then(gz).then(u => got.push({ ci: c.c[0], cj: c.c[1], sig: c.sig, bytes: u })).catch(() => {}))).then(() => (got.length ? { raster: got } : null));   // WS-402: a cell that does not come is that cell baked, not all of them
    }).catch(() => null);
  }
  async function compose(m) {
    const t0 = now();
    if (!st.world) throw new Error('compose before the world');
    for (const [g, f] of HW_LAZY) if (!G[g] && m.lazy && m.lazy.indexOf(g) >= 0 && m.urls && m.urls[f]) G.importScripts(m.urls[f]);
    const PG = G.PREMISES_GEN;
    const buildFor = r => { const GEN = G[r.gen]; return GEN ? GEN.build(r.P, 0) : null; };
    // the page's own recompose (render_premises.js composeNow, in the game)
    st.rec = m.rec;
    st.O = st.world.premises.set(m.rec, { build: buildFor, pool: m.pool || [] }) || PG.compose(m.rec, st.world.premises.base, { pool: m.pool || [], globals: G, build: buildFor });
    st.epoch = m.epoch;
    st.B = G.PREMISES_BUILD.makeBuilder(C);
    if (G.KIT_LOT) G.KIT_LOT.extend(st.B);   // (C3c) the 'kit' jobs
    // G841: the entries as composed (the cache's key reads them before any dressing writes into them), and the cook's
    // tallies when the page has them (m.tallies: [[id, seed, delta], ...] in the cook's order)
    st.B.sownAll();
    st.T = m.tallies ? G.PREMISES_BUILD.makeTallies(m.tallies) : null;
    st.B.useTallies(st.T);
    st.composeMs = now() - t0;
    port.post({ cmd: 'composed', epoch: m.epoch, ms: st.composeMs });
  }
  async function jobs(m) {
    if (m.epoch !== st.epoch || !st.B) { for (const j of m.jobs) port.post({ cmd: 'result', epoch: m.epoch, gen: m.gen, seq: j.seq, miss: 'stale' }); return; }
    const B = st.B, PB = G.PREMISES_BUILD;
    st.size = m.size; C.lod1 = !!m.lod1; C.outLod = m.outLod; C.pp = !!m.pp; C.lotGround = !!m.lotGround; C.pierWater = m.pierWater !== false;
    if (m.props) C.props = new Set(m.props);
    if (m.state) B.setState(m.state);
    const prefix = [st.build, HW_V, PB.V, (C.lod1 ? 1 : 0) + '.' + C.outLod + '.' + (C.lotGround ? 1 : 0) + '.' + (C.pp ? 1 : 0)].join('|') + '|';
    if (prefix !== st.prefix) { st.prefix = prefix; await idbLoad(prefix, st.build); }
    const pending = [];
    for (const j of m.jobs) {
      const x = B.find(j);
      if (!x) { port.post({ cmd: 'result', epoch: m.epoch, gen: m.gen, seq: j.seq, miss: 'not found' }); st.misses++; continue; }
      // G841: the cook's tallies for this entry's rank (the live ones, carried from the page's state, without a cook)
      if (st.T) B.atRank(j.tr);
      // an entry the page builds itself (a hangar's shell): generated here for the TALLIES alone - its delta, no arrays,
      // no cache - so the batch goes on past it
      if (j.tally) {
        try { const m0 = B.mark(); B.gen(j, x); port.post({ cmd: 'result', epoch: m.epoch, gen: m.gen, seq: j.seq, d: B.delta(m0), tally: true }); st.tallies = (st.tallies || 0) + 1; }
        catch (e) { port.post({ cmd: 'result', epoch: m.epoch, gen: m.gen, seq: j.seq, miss: 'error: ' + (e && e.message) }); st.misses++; }
        continue;
      }
      const key = prefix + j.kind + ':' + j.id + ':' + j.seed + ':' + B.inputSig(j, x) + ':' + B.stateHash();
      if (st.deltas.has(key)) {
        // A HIT: the tallies move as the build would have moved them; the arrays come back off the disk
        const d = st.deltas.get(key) || null;
        B.applyDelta(d);
        st.hits++;
        pending.push(idbGet(key).then(r => {
          if (r === undefined) { port.post({ cmd: 'result', epoch: m.epoch, gen: m.gen, seq: j.seq, miss: 'cache' }); return; }
          const tr = transfers(r); st.bytes += sizeOf(tr);
          send({ cmd: 'result', epoch: m.epoch, gen: m.gen, seq: j.seq, r, d, hit: true }, tr);
        }));
        continue;
      }
      const t0 = now();
      let out;
      try {
        const m0 = B.mark();
        const R = B.gen(j, x);
        const d = B.delta(m0);
        const p = B.pack(R, G.THREE, x);
        out = { r: p.r, d, tr: p.tr };
      } catch (e) { port.post({ cmd: 'result', epoch: m.epoch, gen: m.gen, seq: j.seq, miss: 'error: ' + (e && e.message) }); st.misses++; continue; }
      const ms = now() - t0; st.genMs += ms; st.built++;
      st.deltas.set(key, out.d);
      idbPut(key, out.r, out.d);   // cloned now, before the arrays leave
      st.bytes += sizeOf(out.tr);
      send({ cmd: 'result', epoch: m.epoch, gen: m.gen, seq: j.seq, r: out.r, d: out.d, ms }, out.tr);
    }
    await Promise.all(pending);
    port.post({ cmd: 'stats', stats: { built: st.built, hits: st.hits, misses: st.misses, genMs: Math.round(st.genMs), initMs: Math.round(st.initMs), composeMs: Math.round(st.composeMs), cache: !!st.db,
      mb: +(st.bytes / 1048576).toFixed(1), moved: st.moved, kept: st.kept, tallies: st.tallies || 0 } });
  }
  // PERF-WORLDBUILD (22 Nov): THE STRIPS' GEOMETRY (render_world.js stripsAsk). A job is a strip's builder options as the
  // page resolved them (j.sd: numbers only), whether it is a bumpy strip (j.micro: the drawn ground is terrainH less the
  // stones) and whether its lift reads the other pavements (j.lift); m.wear the page's worn-relief scales by weather code
  // (20_world wearScales: this world's day is not the page's). Built by the page's own builder (pavement.js) on this world's
  // composed ground - the page's, bit for bit - and posted as stripPack's arrays, transferred. No cache: a strip is a
  // function of the ground under it and of the day's rung, and the page asks once a loading.
  function strips(m) {
    const PAV = G.PAVEMENT, W = st.world;
    const one = j => {
      if (m.epoch !== st.epoch || !st.O || !PAV || !PAV.stripPack) { port.post({ cmd: 'strip', epoch: m.epoch, seq: j.seq, id: j.id, miss: !PAV || !PAV.stripPack ? 'no pavement' : 'stale' }); return; }
      const t0 = now();
      try {
        if (m.wear && !W.setWearScales) throw new Error('no wear hook');
        if (W.setWearScales) W.setWearScales(m.wear || null);
        const O = st.O, o = Object.assign({}, j.sd, { heightAt: j.micro && W.stoneH ? (x, z) => W.terrainH(x, z) - W.stoneH(x, z) : W.terrainH,
          liftAt: j.lift && O.pavedAt && PAV.liftOver ? PAV.liftOver(O.pavedAt, j.id) : null });
        const p = PAV.stripPack(PAV.stripGeometry(G.THREE, o)), ms = now() - t0;
        st.stripMs = (st.stripMs || 0) + ms; st.strips = (st.strips || 0) + 1; st.bytes += sizeOf(p.tr);
        send({ cmd: 'strip', epoch: m.epoch, seq: j.seq, id: j.id, r: p.r, ms }, p.tr);
      } catch (e) { port.post({ cmd: 'strip', epoch: m.epoch, seq: j.seq, id: j.id, miss: 'error: ' + (e && e.message) }); }
      finally { if (W.setWearScales) W.setWearScales(null); }
    };
    // (a unit a job: the queue below picks the next by what the page reads first)
    return Promise.all(m.jobs.map(j => unit(j.late ? PRI.late : PRI.strips, () => one(j)))).then(() => {
    port.post({ cmd: 'stats', stats: { built: st.built, hits: st.hits, misses: st.misses, genMs: Math.round(st.genMs), initMs: Math.round(st.initMs), composeMs: Math.round(st.composeMs), cache: !!st.db,
      mb: +(st.bytes / 1048576).toFixed(1), moved: st.moved, kept: st.kept, tallies: st.tallies || 0, strips: st.strips || 0, stripMs: Math.round(st.stripMs || 0) } });
    });
  }
  // PERF-WORLDBUILD (22 Nov): THE PATCH'S QUERIES (render_premises.js patchFieldsAsk). For every 2 m vertex of the chunks
  // named (m.chunks: [ci, cj] of m.PCH metres, (m.n + 1)^2 vertices each, row by row as the page samples them): g - the
  // ground's build read (world.terrainHBuild), q1 - O.pavedAt(x, z, m.sideR1), q2 - O.pavedAt(x, z) when the page sinks
  // the patch under its pavements (m.sink). Answered m.batch chunks at a time: g dense (Float64), q1 / q2 SPARSE (the
  // vertex's offset in the batch + the answer's six fields). The page applies its own laws to them; nothing is decided here.
  // WS-629 (PATCH-COOK, ?patchcook=1): THE COOKED PATCH HEIGHTS (tools/patch_cook.js; src/core/patch_packs.json names a 256 m
  // world cell a file, its key and the variants it serves). A cell is read only if its key is the one this world gives
  // (world.patchCookKey: an edited cell is computed, as without the cook); a chunk's vertex takes the cooked height (cm, so
  // within 0.5 cm) unless the cook marked it exact (water within 2 m: the shore) or the pavement is within sideR1 there (the
  // strips' and roads' edges): those, and every chunk the cook lacks, are computed here as before.
  function patchCookLoad() {
    const W0 = st.where || {}, gz = buf => new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer().then(b => new Uint8Array(b));
    const t0 = now();
    return fetch(W0.base + 'src/core/patch_packs.json').then(r => (r.ok ? r.json() : null)).then(PP => {
      const pi = PP && (PP.islands || []).find(w => w.id === W0.island);
      if (!pi) return null;
      const PC = { PCH: pi.PCH, RES: pi.RES, n: pi.n, cells: new Map(), ok: new Map(), used: 0, exact: 0, chunks: 0, refused: 0, ms: 0, bytes: 0 };
      return Promise.all(pi.cells.filter(c => !W0.variant || !c.in || c.in.indexOf(W0.variant) >= 0).map(c => fetch(W0.base + c.src).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
        .then(gz).then(u => { PC.bytes += u.length; PC.cells.set(c.c[0] + ',' + c.c[1], { key: c.key, u, at: null }); }).catch(() => {}))).then(() => { PC.ms = now() - t0; return PC; });
    });
  }
  function patchCookChunk(PC, ci, cj, P, W) {
    if (!PC || PC.PCH !== P.PCH || PC.RES !== P.RES || PC.n !== P.n) return null;
    const wi = Math.floor(ci * P.PCH / 256), wj = Math.floor(cj * P.PCH / 256), ck = wi + ',' + wj, C = PC.cells.get(ck);
    if (!C) return null;
    let ok = PC.ok.get(ck);
    if (ok === undefined) { ok = !!(W.patchCookKey && W.patchCookKey(wi, wj, P) === C.key); PC.ok.set(ck, ok); if (!ok) PC.refused++; }
    if (!ok) return null;
    const dv = new DataView(C.u.buffer, C.u.byteOffset, C.u.byteLength);
    if (!C.at) { C.at = new Map(); const N = dv.getUint32(8, true); for (let t = 0; t < N; t++) { const o = 12 + t * 12; C.at.set(dv.getInt32(o, true) + ',' + dv.getInt32(o + 4, true), dv.getUint32(o + 8, true)); } }
    const off = C.at.get(ci + ',' + cj); if (off === undefined) return null;
    const N1 = P.n + 1, per = N1 * N1, mode = C.u[off], mb = Math.ceil(per / 8), ex = C.u.subarray(off + 1, off + 1 + mb), cm = new Int32Array(per);
    let o = off + 1 + mb;
    if (mode === 1) for (let k = 0; k < per; k++, o += 4) cm[k] = dv.getInt32(o, true);
    else { cm[0] = dv.getInt32(o, true); o += 4;
      for (let k = 1; k < per; k++, o += 2) { const d = dv.getInt16(o, true), i = k % N1; cm[k] = (i ? cm[k - 1] : cm[k - N1]) + d; } }
    PC.chunks++;
    return { cm, ex };
  }
  function patch(m) {
    if (m.cook && !st.pcookP) st.pcookP = patchCookLoad().then(PC => { st.pcook = PC; }, () => { st.pcook = null; });
    return m.cook ? st.pcookP.then(() => patch0(m)) : patch0(m);
  }
  function patch0(m) {
    const W = st.world, per = (m.n + 1) * (m.n + 1);
    const B0 = []; for (let b = 0; b < m.chunks.length; b += m.batch) B0.push(b);
    const one = b0 => {
      if (m.epoch !== st.epoch || !st.O) { port.post({ cmd: 'patchf', epoch: m.epoch, seq: m.seq, b0, miss: 'stale' }); return; }
      const t0 = now(), O = st.O, cs = m.chunks.slice(b0, b0 + m.batch), g = new Float64Array(cs.length * per);
      const mk = () => ({ idx: [], d: [], dPre: [], halfW: [], cls: [], kind: [], id: [] });
      const put = (Q, k, a) => { Q.idx.push(k); Q.d.push(a.d); Q.dPre.push(a.dPre); Q.halfW.push(a.halfW); Q.cls.push(a.cls); Q.kind.push(a.kind); Q.id.push(a.id); };
      const pack = Q => ({ idx: Uint32Array.from(Q.idx), d: Float64Array.from(Q.d), dPre: Float64Array.from(Q.dPre), halfW: Float64Array.from(Q.halfW), cls: Q.cls, kind: Q.kind, id: Q.id });
      const q1 = mk(), q2 = m.sink ? mk() : null;
      try {
        if (m.wear && !W.setWearScales) throw new Error('no wear hook');
        if (W.setWearScales) W.setWearScales(m.wear || null);
        const PC = m.cook ? st.pcook : null, PP = PC ? { PCH: m.PCH, RES: m.RES, n: m.n, wear: m.wear || null } : null;
        for (let c = 0; c < cs.length; c++) { const cx0 = cs[c][0] * m.PCH, cz0 = cs[c][1] * m.PCH, CK = PC ? patchCookChunk(PC, cs[c][0], cs[c][1], PP, W) : null;
          for (let j = 0; j <= m.n; j++) for (let i = 0; i <= m.n; i++) {
            const kk = j * (m.n + 1) + i, k = c * per + kk, x = cx0 + i * m.RES, z = cz0 + j * m.RES;
            const a = O.pavedAt ? O.pavedAt(x, z, m.sideR1) : null; if (a) put(q1, k, a);
            if (CK && !a && !(CK.ex[kk >> 3] & (1 << (kk & 7)))) { g[k] = CK.cm[kk] / 100; PC.used++; }
            else { g[k] = W.terrainHBuild ? W.terrainHBuild(x, z) : W.terrainH(x, z); if (CK) PC.exact++; }
            if (q2) { const b = O.pavedAt(x, z); if (b) put(q2, k, b); }
          } }
        if (m.RES === 2) latKeep(m, cs, g, per, q1.idx);   // (WS-336: kept for the roads' borders, below)
        const P1 = pack(q1), P2 = q2 ? pack(q2) : null, tr = [g.buffer, P1.idx.buffer, P1.d.buffer, P1.dPre.buffer, P1.halfW.buffer].concat(P2 ? [P2.idx.buffer, P2.d.buffer, P2.dPre.buffer, P2.halfW.buffer] : []);
        const ms = now() - t0; st.patchMs = (st.patchMs || 0) + ms; st.patchChunks = (st.patchChunks || 0) + cs.length; st.bytes += sizeOf(tr);
        send({ cmd: 'patchf', epoch: m.epoch, seq: m.seq, b0, n: cs.length, g, q1: P1, q2: P2, ms }, tr);
      } catch (e) { port.post({ cmd: 'patchf', epoch: m.epoch, seq: m.seq, b0, miss: 'error: ' + (e && e.message) }); }
      finally { if (W.setWearScales) W.setWearScales(null); }
    };
    // (a unit a batch: the queue below picks the next by what the page reads first)
    return Promise.all(B0.map(b0 => unit(PRI.patch, () => one(b0)))).then(() => {
    port.post({ cmd: 'stats', stats: { built: st.built, hits: st.hits, misses: st.misses, genMs: Math.round(st.genMs), initMs: Math.round(st.initMs), composeMs: Math.round(st.composeMs), cache: !!st.db,
      mb: +(st.bytes / 1048576).toFixed(1), moved: st.moved, kept: st.kept, tallies: st.tallies || 0, strips: st.strips || 0, stripMs: Math.round(st.stripMs || 0), patchChunks: st.patchChunks || 0, patchMs: Math.round(st.patchMs || 0),
      patchCook: st.pcook ? { cells: st.pcook.cells.size, refused: st.pcook.refused, chunks: st.pcook.chunks, used: st.pcook.used, exact: st.pcook.exact, ms: Math.round(st.pcook.ms), mb: +(st.pcook.bytes / 1048576).toFixed(1) } : null } });
    });
  }
  // PERF-WORLDBUILD (22 Nov): THE MATERIAL MAP (render_premises.js paintMaterialsSteps): the page's own raster function, by
  // its source text (m.src: self-contained, it reads its arguments only), run on this composition; the bytes transferred
  function matmap(m) {
    if (m.epoch !== st.epoch || !st.O) { port.post({ cmd: 'matmapf', epoch: m.epoch, seq: m.seq, miss: 'stale' }); return; }
    const t0 = now();
    try {
      const fn = (new Function('return (' + m.src + ')'))(), d = new Uint8Array(m.N * m.N * 4);
      const any = fn(st.O, d, m.N, m.mb, m.MW, m.MH, m.slots);
      st.bytes += d.byteLength;
      send({ cmd: 'matmapf', epoch: m.epoch, seq: m.seq, d, any: !!any, ms: now() - t0 }, [d.buffer]);
    } catch (e) { port.post({ cmd: 'matmapf', epoch: m.epoch, seq: m.seq, miss: 'error: ' + (e && e.message) }); }
  }
  // PERF-WORLDBUILD (22 Nov): THE ROADS' AND THE PAVED POLYGONS' GEOMETRY (render_premises.js paveAsk). A job names the
  // composition's road or polygon by id and carries the builder's options as the page resolved them (j.o: numbers only);
  // the closures are made here - the road's polyline (PREMISES_GEN.polyRoad), the frame's toWorld, the ground's build read,
  // the lift over another pavement (j.lift) and, for a road, the keep-off-the-strips factor: the page's own stripKeep, by
  // its source text (m.keepSrc, self-contained over O and PG). Built by pavement.js's builders, posted as pavPack's arrays.
  // (WS-336) THE PATCH'S GROUND, KEPT FOR THE ROADS: a road's border is laid over the patch's 2 m lattice (pavement.js sideOver),
  // and this worker has just read those very heights for the patch (its queue takes the patch first) - kept a chunk at a time
  // with a pavement in it, until the roads asked are built, for this composition and this wear alone; a vertex not here is read
  // as before
  const LAT = { key: null, n: 0, m: new Map() };
  const latKeyOf = wear => st.epoch + '|' + JSON.stringify(wear || null);
  function latKeep(m, cs, g, per, hit) { const key = latKeyOf(m.wear); if (LAT.key !== key || LAT.n !== m.n) { LAT.key = key; LAT.n = m.n; LAT.m.clear(); } const on = new Uint8Array(cs.length); for (const k of hit) on[Math.floor(k / per)] = 1;
    for (let c = 0; c < cs.length; c++) if (on[c]) LAT.m.set(cs[c][0] * 65536 + cs[c][1], g.slice(c * per, (c + 1) * per)); }
  function latAt(wear) { if (LAT.key !== latKeyOf(wear) || !LAT.m.size) return null; const n = LAT.n;
    return (i, j) => { const ci = Math.floor(i / n), cj = Math.floor(j / n), a = LAT.m.get(ci * 65536 + cj); return a ? a[(j - cj * n) * (n + 1) + i - ci * n] : undefined; }; }
  let keepFn = null, keepSrc = null, keepO = null;
  function pave(m) {
    const PAV = G.PAVEMENT, PG = G.PREMISES_GEN, W = st.world;
    const one = j => {
      if (m.epoch !== st.epoch || !st.O || !PAV || !PAV.pavPack) { port.post({ cmd: 'pavef', epoch: m.epoch, seq: j.seq, miss: !PAV || !PAV.pavPack ? 'no pavement' : 'stale' }); return; }
      const t0 = now();
      try {
        if (m.wear && !W.setWearScales) throw new Error('no wear hook');
        if (W.setWearScales) W.setWearScales(m.wear || null);
        const O = st.O, hB = (x, z) => (W.terrainHBuild ? W.terrainHBuild(x, z) : W.terrainH(x, z));
        const liftAt = j.lift && O.pavedAt && PAV.liftOver ? PAV.liftOver(O.pavedAt, j.id) : null;
        let g;
        if (j.kind === 'road') {
          const rd = O.roads.find(r => r.id === j.id); if (!rd) throw new Error('no road ' + j.id);
          if (keepSrc !== m.keepSrc || keepO !== O) { keepFn = (new Function('O', 'PG', m.keepSrc))(O, PG); keepSrc = m.keepSrc; keepO = O; }
          g = PAV.roadGeometry(G.THREE, Object.assign({}, j.o, { road: PG.polyRoad(rd.pts, rd.w), toWorld: (x, z) => O.frame.toWorld(x, z), heightAt: hB, shoulderK: keepFn, liftAt, latticeAt: latAt(m.wear) }));
        } else {
          const pp = (O.pavePolys || []).find(p => p.id === j.id); if (!pp) throw new Error('no polygon ' + j.id);
          g = PAV.polyGeometry(G.THREE, Object.assign({}, j.o, { poly: pp.poly.map(q => O.frame.toWorld(q[0], q[1])), heightAt: hB, liftAt }));
        }
        // (WS-369) m.side: the border laid later - only the heights and the normals go back (pavement.js sidePack)
        const p = m.side && PAV.sidePack ? PAV.sidePack(g) : PAV.pavPack(g), ms = now() - t0;
        st.paveMs = (st.paveMs || 0) + ms; st.paves = (st.paves || 0) + 1; st.bytes += sizeOf(p.tr);
        send(m.side ? { cmd: 'pavef', epoch: m.epoch, seq: j.seq, side: p.r, ms } : { cmd: 'pavef', epoch: m.epoch, seq: j.seq, r: p.r, ms }, p.tr);
      } catch (e) { port.post({ cmd: 'pavef', epoch: m.epoch, seq: j.seq, miss: 'error: ' + (e && e.message) }); }
      finally { if (W.setWearScales) W.setWearScales(null); }
    };
    // (a unit a job: the queue below picks the next by what the page reads first)
    return Promise.all(m.jobs.map(j => unit(m.side ? PRI.side : PRI.pave, () => one(j)))).then(() => {
    LAT.key = null; LAT.m.clear();   // (the roads are built: their heights go)
    port.post({ cmd: 'stats', stats: { built: st.built, hits: st.hits, misses: st.misses, genMs: Math.round(st.genMs), initMs: Math.round(st.initMs), composeMs: Math.round(st.composeMs), cache: !!st.db,
      mb: +(st.bytes / 1048576).toFixed(1), moved: st.moved, kept: st.kept, tallies: st.tallies || 0, strips: st.strips || 0, stripMs: Math.round(st.stripMs || 0), patchChunks: st.patchChunks || 0, patchMs: Math.round(st.patchMs || 0),
      paves: st.paves || 0, paveMs: Math.round(st.paveMs || 0) } });
    });
  }
  // every array a packed result holds (the page takes them: nothing is copied back)
  function transfers(r) {
    const tr = [], seen = new Set();
    const walk = v => { if (!v || typeof v !== 'object') return; if (ArrayBuffer.isView(v)) { if (!seen.has(v.buffer)) { seen.add(v.buffer); tr.push(v.buffer); } return; } if (Array.isArray(v)) { for (const x of v) walk(x); return; } for (const k of Object.keys(v)) if (k !== 'stats' && k !== 'plot' && k !== 'house') walk(v[k]); };
    walk(r);
    return tr;
  }
  // PERF-WORLDBUILD (22 Nov 2026, fix A): THE QUEUE TAKES UNITS, BY WHAT THE PAGE READS FIRST. Messages were served whole
  // and in the order posted: with the patch, the roads and the strips all asked of this one worker, the material map (asked
  // at the 'materials' step, 1 s of work) waited behind every road and every strip - the box, 22 Nov: the page asleep 16.5 s.
  // A unit is now a patch batch, the map, one road or apron, one strip, a houses message; the next unit run is the one the
  // page's build reads soonest - the patch, the map, the roads and aprons, the strips, the houses, the strips marked late
  // (near first: beyond the reveal's reach) - in arrival order within a kind, and the queue lets the port deliver its
  // messages between two units, so a later, more urgent ask is seen. init and compose come before anything (an older
  // epoch's units then answer 'stale', as they would to a newer composition). Every answer is the bytes it was. m.fifo
  // (?hworder=fifo): units in arrival order, for the A/B. The returned promise is the harness's (tools/_page_node.js acks a
  // message when every unit of it has run), a browser ignores it.
  const PRI = { first: 0, patch: 1, matmap: 2, pave: 3, strips: 4, jobs: 5, late: 6, side: 7 };   // (side: WS-369, the roads' border once the player flies - after everything)
  const UQ = []; let uOrd = 0, pumping = false;
  const breath = (() => {   // a macrotask with no timer clamp: the port's pending messages are delivered before it
    if (typeof MessageChannel === 'undefined') return () => new Promise(r => setTimeout(r, 0));
    // (node: the channel keeps its thread alive only while a unit waits on it - ref'd for the wait, unref'd when none is left)
    const mc = new MessageChannel(), w = []; mc.port1.onmessage = () => { const r = w.shift(); if (!w.length && mc.port1.unref) mc.port1.unref(); if (r) r(); };
    if (mc.port1.unref) mc.port1.unref();
    return () => new Promise(r => { w.push(r); if (mc.port1.ref) mc.port1.ref(); mc.port2.postMessage(0); });
  })();
  function unit(pri, run) { return new Promise(res => { UQ.push({ pri: st.fifo && pri > 0 ? 1 : pri, ord: uOrd++, run, res }); pump(); }); }
  async function pump() {
    if (pumping) return; pumping = true;
    try {
      while (UQ.length) {
        let k = 0; for (let i = 1; i < UQ.length; i++) if (UQ[i].pri < UQ[k].pri || (UQ[i].pri === UQ[k].pri && UQ[i].ord < UQ[k].ord)) k = i;
        const u = UQ.splice(k, 1)[0];
        try { await u.run(); } catch (e) { st.err = String(e && e.message || e); port.post({ cmd: 'fail', why: st.err, stack: String(e && e.stack || '') }); }
        u.res(); st.units = (st.units || 0) + 1;
        if (UQ.length) await breath();
      }
    } finally { pumping = false; }
  }
  port.on(m => (m.cmd === 'init' ? unit(PRI.first, () => { st.fifo = !!m.fifo; return init(m); }) : m.cmd === 'compose' ? unit(PRI.first, () => compose(m)) : m.cmd === 'jobs' ? unit(PRI.jobs, () => jobs(m))
    : m.cmd === 'strips' ? strips(m) : m.cmd === 'patch' ? patch(m) : m.cmd === 'matmap' ? unit(PRI.matmap, () => matmap(m)) : m.cmd === 'pave' ? pave(m) : Promise.resolve()));
}

// the Blob's source: this file by URL next to the page, then the body
function houseWorkerSource(url) {
  return 'importScripts(' + JSON.stringify(url) + ');\n' +
    'houseWorkerBody(self, { post: function (m, tr) { self.postMessage(m, tr || []); }, on: function (f) { self.onmessage = function (e) { return f(e.data); }; } });\n';
}

// ---- THE PAGE'S SIDE ---------------------------------------------------------------------------------------------------
const HOUSE_WORKER = (() => {
  const S = { on: false, why: 'not started', w: null, ready: false, failed: false, epoch: 0, composed: -1, stats: {}, got: 0, bytes: 0, initMs: 0, composeMs: 0, t0: 0 };
  let onResult = null, onFail = null, onStrip = null, onPatch = null, onMatmap = null, onPave = null, waiters = [];
  const W = typeof window !== 'undefined' ? window : {};
  const wake = () => { const w = waiters; waiters = []; for (const f of w) f(); };
  function off(why) { S.on = false; S.why = why; return null; }
  // the URL of a file as the page itself asked for it (its ?v=, so the HTTP cache serves the worker), else next to the page
  function urlOf(base, f, ver) {
    try { const el = document.querySelector('script[src*="' + f + '"]'); if (el && el.src) return el.src; } catch (e) {}
    return base + f + (ver ? '?v=' + encodeURIComponent(ver) : '');
  }
  function flag() {
    try { const q = new URLSearchParams(location.search).get('housew'); if (q !== null) return q !== '0'; } catch (e) {}
    try { if (localStorage.getItem('flydiy.housew') === '0') return false; } catch (e) {}
    return true;
  }
  // o: { premises (the text the page composed), island (its id), hydro (the page's water: G2990, its ?hydro= switch) }
  function start(o) {
    if (S.w || S.failed) return S.w ? api : null;
    try {
      if (!flag()) return off('off (?housew=0)');
      if (typeof Worker === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined' || typeof location === 'undefined' || !/^https?:$/.test(location.protocol)) return off('no worker here');
      if (!o || !o.island || !o.premises) return off('no island premises');
      const base = new URL('.', (typeof document !== 'undefined' && document.baseURI) || location.href).href, ver = W.FLYDIY_BUILD, core = W.FLYDIY_CORE_SHA;
      const urls = { three: urlOf(base, 'vendor/three.min.js'), core: base + 'tools/flight_core.js' + (core ? '?v=' + encodeURIComponent(core) : ''), simHost: urlOf(base, 'src/viewer/sim_host.js', ver) };
      for (const [, f] of HW_FILES.concat(HW_LAZY)) urls[f] = urlOf(base, f, ver);
      const self = urlOf(base, 'src/viewer/house_worker.js', ver);
      const url = URL.createObjectURL(new Blob([houseWorkerSource(self)], { type: 'text/javascript' }));
      const w = new Worker(url, { name: 'town / houses / builder' });
      S.w = w; S.on = true; S.why = 'starting'; S.t0 = (W.performance || Date).now();
      w.onmessage = e => { try { msg(e.data); } catch (err) { console.warn('house worker message:', err); } };
      w.onerror = err => fail('the worker failed: ' + (err && err.message || err));
      const lazy = HW_LAZY.filter(([g]) => /sport\//.test(o.premises) && g === 'SPORT_GEN' || /marine\//.test(o.premises) && g === 'MARINE_GEN' || /(navaid|utility)\//.test(o.premises) && g === 'NAVAID_GEN' || /meteo\//.test(o.premises) && g === 'METEO_GEN').map(([g]) => g);
      w.postMessage({ cmd: 'init', fifo: /[?&]hworder=fifo(?:&|$)/.test((typeof location !== 'undefined' && location.search) || ''), base, urls, island: o.island, hydro: o.hydro || null, premises: o.premises, raster: !!W.FLYDIY_GROUND_RASTER, variant: W.FLYDIY_TOWN ? (W.FLYDIY_TOWN.all ? 'town' : 'default') : W.FLYDIY_TOWN_VARIANT, lazy, build: ver || 'dev',
                      flags: { FLYDIY_GROUND_RASTER: W.FLYDIY_GROUND_RASTER } });
      S.urls = urls;
      return api;
    } catch (e) { return off('no worker (' + (e && e.message) + ')'); }
  }
  function fail(why) {
    if (S.failed) return;
    S.failed = true; S.on = false; S.why = why;
    console.warn('house worker: ' + why + ' - the page builds the houses itself');
    try { S.w && S.w.terminate(); } catch (e) {}
    if (onFail) try { onFail(why); } catch (e) {}
    wake();
  }
  function msg(m) {
    if (!m) return;
    if (m.cmd === 'ready') { S.ready = true; S.initMs = m.ms; S.fetched = m.fetched || null; S.why = 'on'; }
    else if (m.cmd === 'composed') { S.composed = m.epoch; S.composeMs = m.ms; }
    // (WS-629: a stage posts its own keys - the patch's patchCook, the roads' paves - and a later stage's post no longer drops
    // an earlier one's: the last value of every key is kept)
    else if (m.cmd === 'stats') S.stats = Object.assign({}, S.stats, m.stats);
    else if (m.cmd === 'fail') { fail('the worker: ' + m.why); return; }
    else if (m.cmd === 'result') { S.got++; if (onResult) onResult(m); }
    else if (m.cmd === 'strip') { if (onStrip) onStrip(m); }   // (PERF-WORLDBUILD: a strip's geometry, render_world's)
    else if (m.cmd === 'patchf') { if (onPatch) onPatch(m); }   // (...the patch's queries, render_premises')
    else if (m.cmd === 'matmapf') { if (onMatmap) onMatmap(m); }   // (...the material map's bytes)
    else if (m.cmd === 'pavef') { if (onPave) onPave(m); }   // (...a road's or a paved polygon's geometry)
    wake();
  }
  // the renderer's side: its composition (a new epoch), its batches of work, its results
  function compose(rec, pool, lazyNames, tallies) {
    if (!S.on) return -1;
    const e = ++S.epoch;
    S.w.postMessage({ cmd: 'compose', epoch: e, rec, pool, lazy: lazyNames || [], urls: S.urls, tallies: tallies || null });
    return e;
  }
  function post(m) { if (!S.on) return false; try { S.w.postMessage(m); return true; } catch (e) { fail('post: ' + (e && e.message)); return false; } }
  const api = {
    start, compose, post,
    ok: () => S.on && !S.failed,
    set onResult(f) { onResult = f; }, set onFail(f) { onFail = f; }, set onStrip(f) { onStrip = f; }, set onPatch(f) { onPatch = f; }, set onMatmap(f) { onMatmap = f; }, set onPave(f) { onPave = f; },
    // a promise that settles on the worker's next message (the town step waits on it instead of spinning)
    next: () => new Promise(res => { if (!S.on) res(); else waiters.push(res); }),
    stats: () => Object.assign({ on: S.on, why: S.why, ready: S.ready, failed: S.failed, results: S.got, fetched: S.fetched || null, initMs: Math.round(S.initMs), composeMs: Math.round(S.composeMs) }, S.stats),
  };
  return api;
})();

if (typeof window !== 'undefined') window.HOUSE_WORKER = HOUSE_WORKER;
if (typeof module !== 'undefined' && module.exports) module.exports = { HW_V, HW_FILES, HW_LAZY, houseWorkerBody, houseWorkerSource, HOUSE_WORKER };
