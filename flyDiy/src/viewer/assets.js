// assets.js — the ONE way the page fetches an external binary asset.
//
// Since 2026-09-01 geometry lives as .bin files under media/geo/ (and
// textures as images under media/tex/), so somebody has to own the fetch, the
// cache and the failure story. This is that somebody: everything that wants
// bytes (app.js's MODEL_LOAD, props.js's propWarm, whatever the world grows
// next) calls ASSET_FETCH and nothing else touches the network.
//
// The contract:
//   ASSET_FETCH(url) -> Promise<Uint8Array>. Two callers racing for one URL
//   share one request. A failed fetch REJECTS and stays cached as the
//   rejection: hammering a missing file with retries would just turn one 404
//   into thirty. Callers degrade the way this project already degrades a
//   missing payload — the thing is absent, not the page broken.
//   THE BYTES ARE THE CALLER'S ONCE DELIVERED (AS1, G907). The map held every
//   fetched Uint8Array for the life of the page, so the consumers' own
//   `BINS.delete` after a decode (props.js, animals.js, app.js MODEL_DECODE)
//   freed nothing: every bin stayed in the heap next to its decoded arrays.
//   A settled fetch now leaves the map. Each bin URL has ONE consumer (436
//   files, 436 keys), and each consumer keeps its own answer for the page's
//   life (PROP_WARMS / PROP_BUILT, the animals' WARMS / BUILT, MODEL_LOAD's
//   loadCache, the trees' WARM + BINS), so no asset is fetched twice; a
//   second ask of a released URL would fetch again (the service worker's
//   media cache answers it), never fail.
//
// URLs arrive ALREADY prefixed: the baked manifests resolve
// FLYDIY_ASSET_BASE at their own eval (tools/_media_lib.js BASE_DECL), so
// what reaches here is fetchable as-is from the page's own location.
//
// Node note: the gates never load this file — they read the same .bin files
// through tools/_media_lib.js readGeo (fs + the same gunzip) and hand the
// bytes to the codecs directly. If this ever runs where
// fetch is missing, every call rejects and every consumer takes its
// asset-absent path, which is the honest degradation.
//
// GEOMETRY ARRIVES GZIPPED (G930, AS5a). GitHub Pages sends a .bin raw, so
// every file under media/geo/ is ONE gzip stream named `<stem>.<h8>.gz.bin`
// (tools/_media_lib.js says why the name carries the transport). The suffix
// decides, never a sniff of the bytes: a `.gz.bin` body goes through the
// platform's DecompressionStream (the world pack's decoder, build.js
// ISLAND_LOADER) and callers get the AS-IS bytes the baker hashed - the same
// Uint8Array, off/len and all, the codecs read before. A browser without
// DecompressionStream rejects, which is the asset-absent path every caller
// already has (such a browser cannot boot the island either).
//
// ASSET_FETCH_FRESH(url) is the same fetch and decode with no cache, for the
// one caller that retries past a cached rejection (tools/_cage_char.js).
//
// A SILENT REQUEST FAILS, A SLOW ONE NEVER (WS-566, 23 Dec 2026). A request the network holds open with no answer and no
// error (a stalled connection, a server that took it and went quiet) pended for the page's life: a character file held
// the loading screen to its watchdog ('crew' never landed: 30 s of silence or more) and left the pilot undressed for the
// session, never asked for again (the character's retry follows a failure, never a stall). Now the body is read through
// its reader and every chunk restarts a clock (the headers count as the first bytes); the request fails when IT has had
// no bytes for QUIET_MS AND NO REQUEST THROUGH THIS DOOR has had any for QUIET_MS - a live request waits far longer than
// that for its first byte behind the others (HTTP/1.1's six connections a host, Chrome's HTTP/2 serving streams of one
// priority in order: a pilot's 1.2 MB behind a few MB of maps on a slow link), and that is a queue, not a stall; a held
// request fails QUIET_MS after the door went quiet, when the page waits on it alone. Total length never counts: a slow
// phone fetching a big file is never failed. A hidden page is never judged (its timers are throttled, its radio may
// sleep). QUIET_MS = 15 s: the longest silence of a live fetch is its start - DNS + TCP + TLS + the request, ~4 round
// trips = 8 s on Chrome's Slow 3G (400 kbit/s, 2 s RTT), ~10 s with a 3G radio waking - and once it moves a segment
// lands every ~30 ms at that rate (a character's 1.0-1.3 MB takes ~26 s in all, never seconds silent). A silent request
// is tried again at once, QUIET_TRIES in all, then REJECTS as any failed fetch ('asset fetch: <url> -> no bytes for 15 s
// (3 tries)'): every caller's asset-absent path, the character's CHAR_FAIL and its own retry on a clock. An HTTP error is
// an error at once, as before. The service worker's answers (sw.js: the cache's stored Response, or the network's
// passed through) are read the same way: a body with a reader is read chunk by chunk, one without is read whole.
// OFF: ?fetchquiet=0 or sessionStorage 'flydiy.fetchquiet' = '0' (the plain fetch of before). GATE FETCHQUIET.
//
// A FLAT MAP IS A NUMBER (G903, AS0b). A baked map whose every channel is a
// constant (std < 2 at 256 px, the asset census's FLAT_STD) ships as that
// constant: the material record holds [r, g, b] (0-255, the map's mean)
// where the path was, and no file exists. TEX_FLAT(rgb, colorSpace) is the
// texture for it: ONE 1x1 DataTexture per (colour, colour space), shared by
// every material that binds it. The consumer binds it in the slot the file
// went to, so the shader, the program and the look are the ones the file
// gave (the GPU sampled that same mean everywhere) - 4 bytes instead of up
// to 21 MiB (the seven white 2048^2 char specular maps). A consumer tells a
// constant from a path with Array.isArray, locally - so a gate's stub context
// that never meets a flat map needs nothing from here. Shared: a consumer may
// set wrap / repeat / anisotropy on it (a constant does not care), never
// write its pixel.
(() => {
  'use strict';
  const FLAT = new Map();   // 'r,g,b|cs' -> THREE.DataTexture
  function texFlat(rgb, colorSpace) {
    const key = rgb.slice(0, 3).join(',') + '|' + (colorSpace || '');
    let t = FLAT.get(key);
    if (t) return t;
    t = new THREE.DataTexture(new Uint8Array([rgb[0], rgb[1], rgb[2], 255]), 1, 1, THREE.RGBAFormat);
    if (colorSpace) t.colorSpace = colorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.name = 'flat:' + key;
    t.userData.flat = rgb.slice(0, 3);   // the constant, for a consumer that re-packs maps (house_tarr.js)
    t.needsUpdate = true;
    FLAT.set(key, t);
    return t;
  }
  const G = typeof window !== 'undefined' ? window : globalThis;
  G.TEX_FLAT = texFlat;
})();
(() => {
  'use strict';
  const BUFS = new Map();   // url -> Promise<Uint8Array>
  const GZ_BIN = /\.gz\.bin$/;
  // ---- WS-566: the silence clock (above) ----
  const G = typeof window !== 'undefined' ? window : globalThis;
  // (window.FLYDIY_FETCHQUIET_MS: a rig's knob, set before this file - GATE FETCHQUIET's node page uses 300 ms, as 15 s of its
  // page clock is 900 drawn frames; nothing in the game sets it)
  const QUIET_MS = +G.FLYDIY_FETCHQUIET_MS > 0 ? +G.FLYDIY_FETCHQUIET_MS : 15000, QUIET_TRIES = 3;
  const qNow = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());
  let quietOn = true;
  try { if (/[?&]fetchquiet=0(&|$)/.test((G.location && G.location.search) || '')) quietOn = false; } catch (e) {}
  try { if (G.sessionStorage && G.sessionStorage.getItem('flydiy.fetchquiet') === '0') quietOn = false; } catch (e) {}
  const QS = { on: quietOn, ms: QUIET_MS, tries: QUIET_TRIES, door: 0, open: 0, silent: 0, retried: 0, failed: 0, whole: 0, read: 0, log: [] };
  G.FLYDIY_FETCHQUIET = QS;
  const hidden = () => { try { return typeof document !== 'undefined' && !!document.hidden; } catch (e) { return false; } };
  // a .gz.bin's one gzip stream, decoded by the platform as the response's body went through it before (G930)
  const gunzip = raw => new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  // one try: the bytes, or a rejection; err.quiet marks a silence (the only failure tried again)
  function tryOnce(url) {
    return new Promise((resolve, reject) => {
      const AC = typeof AbortController === 'function' ? new AbortController() : null;
      let last = qNow(), done = false, heard = false, reader = null, timer = 0;
      QS.open++;
      const settle = (ok, v) => { if (done) return; done = true; if (!heard) QS.open--; if (timer) clearTimeout(timer); (ok ? resolve : reject)(v); };
      // the network's part over (every byte read): the clock stops - a .gz.bin's decode after it is no silence
      const over = () => { if (heard) return; heard = true; QS.open--; if (timer) { clearTimeout(timer); timer = 0; } };
      const bytes = () => { last = QS.door = qNow(); };
      const check = () => {
        timer = 0; if (done || heard) return;
        const idle = qNow() - Math.max(last, QS.door);
        if (idle >= QUIET_MS && !hidden()) {
          QS.silent++;
          const e = new Error('asset fetch: ' + url + ' -> no bytes for ' + Math.round(QUIET_MS / 1000) + ' s'); e.quiet = true;
          try { if (AC) AC.abort(); } catch (x) {}
          try { if (reader) reader.cancel().catch(() => {}); } catch (x) {}
          settle(false, e); return;
        }
        timer = setTimeout(check, Math.max(250, QUIET_MS - Math.max(0, idle)));
      };
      timer = setTimeout(check, QUIET_MS);
      let p;
      try { p = AC ? fetch(url, { signal: AC.signal }) : fetch(url); } catch (e) { settle(false, e); return; }
      Promise.resolve(p).then(r => {
        if (done) return null;
        bytes();   // the headers: the first bytes
        if (!r.ok) throw new Error('asset fetch: ' + url + ' -> ' + r.status);
        const gz = GZ_BIN.test(url);
        if (gz && typeof DecompressionStream !== 'function')
          throw new Error('asset fetch: no DecompressionStream here for ' + url);
        const B = r.body;
        // no reader (a stub, a body-less answer): read whole, as before
        if (!B || typeof B.getReader !== 'function') { QS.whole++; return r.arrayBuffer().then(b => { over(); return gz ? gunzip(new Uint8Array(b)) : b; }); }
        QS.read++;
        reader = B.getReader();
        const parts = []; let n = 0;
        const pump = () => reader.read().then(c => {
          if (done) return null;
          if (c.done) {
            over();
            let raw;
            if (parts.length === 1) raw = parts[0];
            else { raw = new Uint8Array(n); let o = 0; for (const q of parts) { raw.set(q, o); o += q.length; } }
            return gz ? gunzip(raw) : raw;
          }
          const v = c.value;
          if (v && v.byteLength) { const u = v instanceof Uint8Array ? v : new Uint8Array(v.buffer || v, v.byteOffset || 0, v.byteLength); parts.push(u); n += u.length; bytes(); }
          return pump();
        });
        return pump();
      }).then(b => { if (b != null) settle(true, b instanceof Uint8Array ? b : new Uint8Array(b)); },
              e => settle(false, e));
    });
  }
  function load(url) {
    if (typeof fetch !== 'function')
      return Promise.reject(new Error('asset fetch: no fetch() here for ' + url));
    if (QS.on) {
      const go = k => tryOnce(url).catch(e => {
        if (!e || !e.quiet) throw e;
        if (k + 1 < QUIET_TRIES) { QS.retried++; QS.log.push({ url: String(url).slice(-60), try: k + 2 }); if (QS.log.length > 20) QS.log.shift(); return go(k + 1); }
        QS.failed++;
        throw new Error(e.message + ' (' + QUIET_TRIES + ' tries)');
      });
      return go(0);
    }
    return fetch(url).then(r => {
      if (!r.ok) throw new Error('asset fetch: ' + url + ' -> ' + r.status);
      if (!GZ_BIN.test(url)) return r.arrayBuffer();
      if (typeof DecompressionStream !== 'function' || !r.body)
        throw new Error('asset fetch: no DecompressionStream here for ' + url);
      return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    }).then(b => new Uint8Array(b));
  }
  function assetFetch(url) {
    let p = BUFS.get(url);
    if (p) return p;
    p = load(url);
    // a rejected promise with no local catch would print an unhandled-
    // rejection per consumer; one silent tap keeps the console readable while
    // every real caller still sees (and reports) the rejection itself
    p.catch(() => {});
    BUFS.set(url, p);
    p.then(() => { if (BUFS.get(url) === p) BUFS.delete(url); }, () => {});   // delivered: the caller keeps it (G907)
    return p;
  }
  if (typeof window !== 'undefined') { window.ASSET_FETCH = assetFetch; window.ASSET_FETCH_FRESH = load; }
})();
// MEM_TRIAL(name) - PERF-MEM (19 Dec 2026): THE GRAPHICS-MEMORY SAVINGS. ON for the presets GFX.mem() names (gfx_settings.js MEM_OF:
// '1 laptop' and '2 retro'), off on the others. ?mem=0 turns them all off (the A/B).
// ?mem=1 turns them all on, ?mem=albedo,index,tex the named ones (render_world.js: albedo, index; ktx2.js: tex).
// MEM-COPY (WS-695, A0 27 Dec): MEM_COPY's names change no pixel (the hidden albedo, one index for the 16 quadrant rows, one copy a
// picture) and are ON FOR EVERY PRESET (GFX.memCopy: off only on the player's 'lighter pictures: off'); ?mem= still rules them like
// the rest (?mem=0 the A/B). 'tex' (compressed pictures) and 'levels' (the 2 m level near the eye) change the picture: by preset.
const MEM_TRIAL = (() => {
  // (asked at the call, never at eval: this file runs before gfx_settings.js, and the preset's choice is that file's, fixed for the load)
  const m = typeof location !== 'undefined' && /[?&]mem=([a-z0-9,]+)(?:&|$)/.exec(location.search || ''), on = m ? m[1].split(',') : null;
  const MEM_COPY = ['albedo', 'index', 'share'];
  return name => { if (on) return on.includes('1') || on.includes(name); const G = typeof window !== 'undefined' && window.GFX;
    if (MEM_COPY.includes(name) && G && G.memCopy && G.memCopy()) return true;
    return !!(G && G.mem && G.mem()); };
})();
if (typeof window !== 'undefined') window.MEM_TRIAL = MEM_TRIAL;
// GPU_ONLY_GEO(geometry) - G1200 (MEM-DIET): A GEOMETRY THAT IS ONLY DRAWN GIVES ITS CPU COPY BACK ONCE UPLOADED. Each
// attribute's (and the index's) array is swapped for an empty one of its type in three's onUploadCallback: the bytes
// live on the GPU, `count` (a stored property) still draws them, the bounds are computed first (frustum culling and
// Box3.setFromObject read those, never the array). ONLY for a geometry nothing reads again on the CPU - no raycast, no
// physics, no terrainH, no merge or re-sink from it, never re-uploaded (a rebuild makes a NEW geometry) - the textures'
// gpuOnly rule (render_world.js G907) for geometry. One renderer draws the world (app.js), so one upload is the only one.
// ?gpuonly=0 keeps every copy (the A/B).
// GPU_ONLY_GEO.flush(renderer) - G1230 (MEM-BUDGET): UPLOAD AS YOU BUILD. A draw-only geometry gave its bytes back at
// its first draw - first light, the end of the load - so every copy the world built was held through the whole load
// (the peak). flush() uploads the ones still waiting NOW: each drawn once by a stand-in mesh (the same geometry, a plain
// material, no culling) into a 1x1 target with its draw range at 0 - three's own path uploads every attribute (the
// render list's objects.update) and the index (the binding setup) and draws nothing; the release above then runs. The
// world's build calls it as each slice ends (app.js buildWorldSliced, the town step). Only a geometry its maker marks
// `early` (GPU_ONLY_GEO(g, true)) waits for it: the far terrain's quads, the patch's LODs - not the town's TARR merges,
// which the far town's bake and the cell rebakes still meet before first light. ?geoflush=0: as before (the A/B).
(() => {
  'use strict';
  const off = typeof location !== 'undefined' && /[?&]gpuonly=0(?:&|$)/.test(location.search || '');
  const stats = { geos: 0, bytes: 0, flushed: 0, flushes: 0 };
  const noFlush = typeof location !== 'undefined' && /[?&]geoflush=0(?:&|$)/.test(location.search || '');
  const PEND = new Set();
  function release() { const a = this.array; if (a && a.length) { stats.bytes += a.byteLength; this.array = new a.constructor(0); } }
  function gpuOnlyGeo(g, early) {
    if (off || !g || !g.attributes) return g;
    if (!g.boundingSphere) g.computeBoundingSphere();
    if (!g.boundingBox) g.computeBoundingBox();
    for (const k in g.attributes) { const a = g.attributes[k]; if (a && !a.isInterleavedBufferAttribute && a.onUpload) a.onUpload(release); }
    if (g.index && g.index.onUpload) g.index.onUpload(release);
    stats.geos++;
    if (early && !noFlush) { PEND.add(g); g.addEventListener('dispose', () => PEND.delete(g)); }
    return g;
  }
  const waiting = g => { const p = g.attributes.position; return !!(p && p.array && p.array.length); };
  let FL = null;
  const FLUSH_CAP = 24 * 1024 * 1024;
  const geoBytes = g => { let b = 0; for (const k in g.attributes) { const a = g.attributes[k]; if (a && a.array) b += a.array.byteLength; } if (g.index && g.index.array) b += g.index.array.byteLength; return b; };
  function flush(renderer) {
    if (!PEND.size || !renderer || typeof renderer.render !== 'function' || typeof THREE === 'undefined' || !THREE.WebGLRenderTarget || typeof MATLIB === 'undefined' || !MATLIB.shared) return 0;
    let list = [...PEND].filter(waiting); PEND.clear();
    if (!list.length) return 0;
    // PERF-WORLDBUILD (23 Nov 2026): UNDER A HOST'S BUDGET (window.FLYDIY_WORLD_BUDGET: the world built behind a live garage)
    // AT MOST FLUSH_CAP BYTES A CALL, one geometry at least - a slice that only landed a worker's bytes (the strips, the
    // roads, the patch) was a short step and then one upload of all of it: a frozen garage frame the build never logged
    // (290 and 203 ms at 5K, 23 Nov). The rest waits for the next flush (every slice's end; app.js drains what is left when
    // the build ends). A geometry not flushed yet uploads at its first draw, as every geometry did before G1230.
    if (typeof window !== 'undefined' && window.FLYDIY_WORLD_BUDGET && list.length > 1) {
      let b = 0, k = 0; for (; k < list.length; k++) { b += geoBytes(list[k]); if (b > FLUSH_CAP && k > 0) break; }
      if (k < list.length) { for (let q = k; q < list.length; q++) PEND.add(list[q]); list = list.slice(0, k); }
    }
    if (!FL) { FL = { scene: new THREE.Scene(), cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), rt: new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false }),
                      mat: MATLIB.shared(THREE, 'basic', { colorWrite: false, depthWrite: false, depthTest: false }, 'geoflush', 'assets / geometry upload flush / invisible draw') };   // (MATLIB's: GATE ASSETS)  pre-ok: colorWrite false
                FL.scene.matrixWorldAutoUpdate = false; }
    const keep = list.map(g => [g, g.drawRange.start, g.drawRange.count]), meshes = [];
    for (const g of list) { g.setDrawRange(0, 0); const m = new THREE.Mesh(g, FL.mat); m.frustumCulled = false; m.matrixAutoUpdate = false; FL.scene.add(m); meshes.push(m); }
    const rt0 = renderer.getRenderTarget(), ac = renderer.autoClear, ie = renderer.info ? renderer.info.autoReset : true;
    try {
      renderer.autoClear = false; if (renderer.info) renderer.info.autoReset = false;
      renderer.setRenderTarget(FL.rt); renderer.render(FL.scene, FL.cam);
    } catch (e) { if (typeof console !== 'undefined') console.warn('geometry flush:', e && e.message); }
    finally {
      renderer.setRenderTarget(rt0); renderer.autoClear = ac; if (renderer.info) renderer.info.autoReset = ie;
      for (const m of meshes) FL.scene.remove(m);
      for (const [g, s0, c0] of keep) g.setDrawRange(s0, c0);
    }
    stats.flushes++; stats.flushed += list.length;
    return list.length;
  }
  gpuOnlyGeo.stats = stats;
  // PERF-WORLDBUILD (24 Nov 2026): A CALLER'S GEOMETRIES ON THE GPU NOW, by the flush's own stand-in draw (GPU-only or not:
  // a plain geometry keeps its arrays). What was waiting for its flush is put back untouched. Under a host's budget a call
  // uploads at most FLUSH_CAP: hand batches of that size. (render_world: the tree packs before the impostors' bake.)
  function upload(renderer, geos) {
    const mine = (geos || []).filter(g => g && g.attributes && waiting(g)); if (!mine.length) return 0;
    const held = [...PEND]; PEND.clear(); for (const g of mine) PEND.add(g);
    let n = 0; try { n = flush(renderer) | 0; } finally { for (const g of mine) PEND.delete(g); for (const g of held) PEND.add(g); }
    return n;
  }
  gpuOnlyGeo.upload = upload;
  gpuOnlyGeo.flush = flush;
  gpuOnlyGeo.pending = () => PEND.size;
  if (typeof window !== 'undefined') window.GPU_ONLY_GEO = gpuOnlyGeo;
})();
