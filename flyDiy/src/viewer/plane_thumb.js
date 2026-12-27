// G3800 PLANE_THUMB (the user, 2 Nov: "what we need now is mostly a VIGNETTE"; A0 3 Nov: the cards' side profile): the
// aeroplane's SIDE PROFILE, the nose to the left, level on its gear as it stands, on the garage studio's dark ground -
// the picture a plane card shows (240 x 120, drawn at 120 x 60 css).
//   PLANE_THUMB.get(key)        -> an image URL or null (null: the card draws its glyph). Keys: 'mine:<save name>' (the
//                                  player's builds, drawn by this page), anything else a baked file under media/thumbs/
//   PLANE_THUMB.saved(name)     the garage saved / loaded <name>: drawn once the page is still, if the stand still shows it
// LIVE_DRAW ON again (A0 7 Nov 21:19, PLANE-RENDERS R1): off since L31c for L31b's 6.1 s first draw - the screen's programs
// compiled inside it (see warm()). With warm() and the encode in its own task, no frame over 100 ms in 10 boots; the cost
// named: a fresh profile's first draw ~65 ms, two of 18 fresh boots 160 / 976 ms (an earlier pass, not reproduced). false
// below turns it off: saved() does nothing, 'mine:' keys read null (the glyph), the baked pictures stay.
// THE DRAW: the game's own renderer, one orthographic eye from the aeroplane's left (plane_shot.js's profile, ported),
// every visible mesh outside the aeroplane hidden for that one render (the room, the floor, the props), the scene's
// background a radial studio gradient, the fog pushed out of reach (never removed: a define), the shadow map as it is (not redrawn). Rendered into a corner of the
// page's own drawing buffer (no resize, no render target, no readback stall of its own) and copied out in the same task;
// the next frame draws over it. Kept in prefs per save name with the build's hash: an edit redraws it.
'use strict';
(function () {
  const LIVE_DRAW = true;
  const W = 240, H = 120, SS = 2, FILL = 0.9, BG0 = '#2b2724', BG1 = '#0a0908';
  const PREF = 'flydiy.thumb.', BAKED = 'media/thumbs/', HEROES = 'media/heroes/';
  const cache = new Map();   // key -> url (the session's)
  let bgTex = null, pending = null, bakedLoading = false, heroesLoading = false;
  // PICADDR (A0 27 Dec, THE RETURNING PLAYER): ONE address for the lists' pictures, their indexes and the plane lists -
  // window.FLYDIY_ADDR, written by build.js (mediaAddr) into the BOOT slot's line with the files' content hashes: ?h=<8 hex>
  // (or ?v=<build>), an address no older cache has seen, so an old cache-first worker cannot serve an old index or picture.
  // An unbuilt page has none: the plain path.
  const addr = p => { try { return window.FLYDIY_ADDR ? window.FLYDIY_ADDR(p) : p; } catch (e) { return p; } };
  const tell = key => { try { window.dispatchEvent(new CustomEvent('plane-thumb', { detail: { key } })); } catch (e) {} };
  // PICHEAL (A0 27 Dec, the pictures end to end: "in and out, mostly out"): EVERY WAY A PICTURE GOES MISSING is either closed
  // or said - ONE flight-log line ('thumb': key + reason), once per key and reason in a page:
  //   a failed index load      asked again (3 s, 15 s, 60 s), never taken as an empty index (it put every baked tile on its glyph)
  //   a second save before the first one's draw   the first is owed: drawn the next time it stands (loadSlot -> saved)
  //   the stand changed before the draw           the same
  //   storage full             the picture kept for this page only, said
  //   a renamed / duplicated plane (Save as, a career's buy-in copy)   the stored picture of the same build is copied over
  //   a tile that fails to decode   a baked one asked once more; a stored one ('mine:', a data url) dropped and redrawn when it stands
  //   'mine:' pictures live in THIS browser's storage: another browser draws its own when the plane stands there
  const said = new Set();
  function tlog(key, why) {
    const k = key + '|' + why; if (said.has(k)) return; said.add(k);
    try { const FR = window.FLIGHT_REC; if (FR && FR.event) FR.event('thumb', null, { key: key || null, why }); } catch (e) {}
  }
  const RETRY = [3000, 15000, 60000];
  // one index (the thumbs', the heroes'): ok -> its map; a failure (no answer, not ok, unreadable) -> null and asked again later
  function loadIndex(file, field, retries, done) {
    fetch(addr(file), { cache: 'no-cache' }).then(r => (r.ok ? r.json() : Promise.reject(new Error('http ' + r.status))))
      .then(j => done((j && j[field]) || {}), e => {
        const n = retries.length; tlog(file, 'the index did not load (' + String(e && e.message || e).slice(0, 60) + ')' + (n ? ': asked again' : ': given up for this page'));
        if (n) setTimeout(() => loadIndex(file, field, retries.slice(1), done), retries[0]); else done(null);
      });
  }
  function loadBaked() {
    if (bakedLoading || typeof fetch !== 'function') return;
    bakedLoading = true;
    loadIndex(BAKED + 'index.json', 'thumbs', RETRY, m => { api.baked = m || {}; tell('*'); });
  }
  // THE HEROES (PLANE-RENDERS R2, 8 Nov): the wider lists' picture - the take-off three-quarter under the studio's light,
  // baked (tools/thumb_bake.js --hero) for every plane the thumbs bake draws, the same keys; its index fetched on the first
  // ask, 'plane-thumb' told with key 'hero:*' when it lands. The player's own builds have none yet (R3: at the first
  // certificate, then an update button - the user, 7 Nov)
  function loadHeroes() {
    if (heroesLoading || typeof fetch !== 'function') return;
    heroesLoading = true;
    loadIndex(HEROES + 'index.json', 'heroes', RETRY, m => { api.heroes = m || {}; tell('hero:*'); });
  }
  const prefs = () => { try { return window.localStorage; } catch (e) { return null; } };
  // a cheap stable hash of the spec (the cache key: an edited build redraws)
  function hashOf(spec) {
    let s; try { s = JSON.stringify(spec); } catch (e) { return ''; }
    let h = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h.toString(36) + '.' + s.length.toString(36);
  }
  function studioBg(THREE) {
    if (bgTex) return bgTex;
    const c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const g = c.getContext('2d'), gr = g.createRadialGradient(128, 54, 0, 128, 64, 160);
    gr.addColorStop(0, BG0); gr.addColorStop(1, BG1); g.fillStyle = gr; g.fillRect(0, 0, 256, 128);
    bgTex = new THREE.CanvasTexture(c); if (THREE.SRGBColorSpace) bgTex.colorSpace = THREE.SRGBColorSpace;
    return bgTex;
  }
  // THE SCREEN VARIANT FIRST (PLANE-RENDERS R1, 7 Nov): the garage draws through the anti-aliasing target, so the stand's
  // programs are keyed for a render target (no tone mapping, linear out); the thumb draws to the screen (ACES, sRGB out), a
  // second program for every material of the aeroplane - compiled inside the first draw, 4.2-5.5 s on a fresh profile and
  // 157 ms warm (the box, 7 Nov 20:56-21:01; the fog was never in it: the garage has none). warm() builds those programs
  // with the garage's own sliced compile (tasks of ~30 ms, the links polled) before the draw asks for them
  function warm() {
    const P = window.FLIGHT_PROBE, root = window.CAGE_UI_SCENE;
    const S = P && P.hangarScene && P.hangarScene();
    if (!P || !P.compileScreen || !root || !S) return Promise.resolve(false);
    try { return Promise.resolve(P.compileScreen(root, S)).then(() => true, () => false); } catch (e) { return Promise.resolve(false); }
  }
  // with warm() first, the box (7 Nov 21:09-21:26): the Cub's first draw 85-93 ms with the encode in it (render ~63, encode ~23),
  // 63-68 ms without it (5 fresh boots; the encode 23-31 ms in the next task); warm profile 19-22 ms; then 4-7 ms. Two
  // fresh boots of an earlier pass 160 and 976 ms, not seen again in 10. api.lastParts splits the last draw
  // the draw: returns a webp/png data URL, or null when the garage is not showing an aeroplane
  // draw(true): the canvas, the encode left to the caller's next task (encode() below: ~23-37 ms of webp, its own task)
  function encode(c) {
    if (!c) return null;
    let url = c.toDataURL('image/webp', 0.86);
    if (!/^data:image\/webp/.test(url)) url = c.toDataURL('image/png');
    return url;
  }
  function draw(raw) {
    const THREE = window.THREE, P = window.FLIGHT_PROBE, root = window.CAGE_UI_SCENE;
    if (!THREE || !P || !P.renderer || !root) return null;
    const R = P.renderer(), S = P.hangarScene && P.hangarScene(), cam0 = P.camera && P.camera();
    if (!R || !S || !root.parent) return null;
    const t0 = performance.now();
    root.updateMatrixWorld(true);
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const fwd = V(0, 0, 1).transformDirection(root.parent.matrixWorld); fwd.y = 0;
    if (fwd.lengthSq() < 1e-6) return null;
    fwd.normalize();
    const up = V(0, 1, 0), left = V().crossVectors(up, fwd).normalize();
    // the drawn points' extents along the nose, the left and up (a few hundred a mesh)
    const ext = { f: [1e9, -1e9], l: [1e9, -1e9], u: [1e9, -1e9] }, p = V(), mine = new Set();
    root.traverseVisible(m => {
      mine.add(m);
      const pa = m.isMesh && m.geometry && m.geometry.attributes && m.geometry.attributes.position; if (!pa) return;
      const at = i => {
        p.fromBufferAttribute(pa, i).applyMatrix4(m.matrixWorld);
        const f = p.dot(fwd), l = p.dot(left), u = p.dot(up);
        if (f < ext.f[0]) ext.f[0] = f; if (f > ext.f[1]) ext.f[1] = f;
        if (l < ext.l[0]) ext.l[0] = l; if (l > ext.l[1]) ext.l[1] = l;
        if (u < ext.u[0]) ext.u[0] = u; if (u > ext.u[1]) ext.u[1] = u;
      };
      // FRAME-DRAWN (the user 22 Nov): only what this picture's camera draws makes the frame - a drawn mesh's drawn
      // triangles' vertices, never a hidden face group's (ui_layer.js UI_LAYER.drawnPoints)
      if (typeof window.UI_LAYER !== 'undefined' && window.UI_LAYER.drawnPoints) { window.UI_LAYER.drawnPoints(m, 200, at); return; }
      const step = Math.max(1, Math.floor(pa.count / 200));
      for (let i = 0; i < pa.count; i += step) at(i);
    });
    if (ext.f[0] > ext.f[1]) return null;
    const len = k => Math.max(0.1, ext[k][1] - ext[k][0]), mid = k => (ext[k][0] + ext[k][1]) / 2;
    const cc = V().addScaledVector(fwd, mid('f')).addScaledVector(left, mid('l')).addScaledVector(up, mid('u'));
    const w = W * SS, h = H * SS, s = Math.min(w * FILL / len('f'), h * FILL / len('u'));
    // the eye: from the left, just outside the span (the far plane past the right tip: nothing of the room behind)
    const half = len('l') / 2 + 0.5;
    const cam = new THREE.OrthographicCamera(-w / (2 * s), w / (2 * s), h / (2 * s), -h / (2 * s), 0.05, 2 * half + 1);
    cam.position.copy(cc).addScaledVector(left, half + 0.5); cam.up.copy(up); cam.lookAt(cc);
    if (cam0) cam.layers.mask = cam0.layers.mask;
    if (typeof window.UI_LAYER !== 'undefined' && window.UI_LAYER.blind) window.UI_LAYER.blind(cam);
    cam.updateMatrixWorld(true); cam.updateProjectionMatrix();
    // the page's drawing buffer must hold the frame (a phone's is far larger than 480 x 240)
    const buf = R.getDrawingBufferSize(new THREE.Vector2()), pr = R.getPixelRatio();
    const ss = buf.x >= w && buf.y >= h ? SS : 1, rw = W * ss, rh = H * ss;
    if (buf.x < rw || buf.y < rh) return null;
    // the room out for one render: every visible mesh not the aeroplane's
    const hid = [];
    S.traverseVisible(o => { if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && !mine.has(o)) { o.visible = false; hid.push(o); } });
    const bg = S.background, fog = S.fog, au = R.shadowMap.autoUpdate, rt = R.getRenderTarget();
    let fogR = null;
    const vp = R.getViewport(new THREE.Vector4()), sc = R.getScissor(new THREE.Vector4()), st = R.getScissorTest();
    let url = null;
    try {
      // NO FOG BY ITS RANGE, NOT BY null (PLANE-RENDERS R1, 7 Nov): fog is a program define (USE_FOG), so taking the fog away
      // recompiled every material in the scene for this one render and again on the next frame - the reading of L31b's
      // 6.1 s first draw. Out of reach, it is uniforms only
      if (fog && fog.isFog) { fogR = [fog.near, fog.far]; fog.near = 1e8; fog.far = 1e9; }
      else if (fog && fog.isFogExp2) { fogR = [fog.density]; fog.density = 0; }
      S.background = studioBg(THREE); R.shadowMap.autoUpdate = false;
      R.setRenderTarget(null);
      // viewport / scissor are in css px (the renderer multiplies by its pixel ratio): the bottom-left corner
      R.setViewport(0, 0, rw / pr, rh / pr); R.setScissor(0, 0, rw / pr, rh / pr); R.setScissorTest(true);
      R.render(S, cam); const t1 = performance.now();
      const out = document.createElement('canvas'); out.width = W; out.height = H;
      const g = out.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      // the drawing buffer's bottom-left corner is the canvas element's bottom rows
      g.drawImage(R.domElement, 0, buf.y - rh, rw, rh, 0, 0, W, H); const t2 = performance.now();
      url = raw ? out : encode(out);
      api.lastParts = { render: +(t1 - t0).toFixed(1), read: +(t2 - t1).toFixed(1), encode: +(performance.now() - t2).toFixed(1) };
    } finally {
      for (const o of hid) o.visible = true;
      if (fogR && fog.isFog) { fog.near = fogR[0]; fog.far = fogR[1]; } else if (fogR) fog.density = fogR[0];
      S.background = bg; R.shadowMap.autoUpdate = au;
      R.setRenderTarget(rt); R.setViewport(vp); R.setScissor(sc); R.setScissorTest(st);
    }
    api.lastMs = +(performance.now() - t0).toFixed(1);
    return url;
  }
  function store(name, h, url) {
    cache.set('mine:' + name, url);
    const L = prefs(); if (!L) return;
    try { L.setItem(PREF + 'mine:' + name, JSON.stringify({ h, url })); } catch (e) { tlog('mine:' + name, 'storage full: the picture is kept for this page only'); }
  }
  function standHash() { try { return hashOf((window.GARAGE_SPEC && GARAGE_SPEC.get()) || null); } catch (e) { return ''; } }
  const idle = fn => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 6000 }) : setTimeout(fn, 400));
  // the stand's drawn aeroplane, cheaply: its meshes and their vertices (a rebuild spread over frames changes it)
  function standSig() {
    const root = window.CAGE_UI_SCENE; if (!root) return '';
    let n = 0, v = 0; root.traverseVisible(m => { const pa = m.isMesh && m.geometry && m.geometry.attributes && m.geometry.attributes.position; if (pa) { n++; v += pa.count; } });
    return n + ':' + v;
  }
  // STILL: two idle moments ~0.6 s apart with the same drawn aeroplane (a load's rebuild is over), then fn
  function whenStill(fn, tries) {
    idle(() => { const a = standSig(); setTimeout(() => idle(() => {
      const b = standSig();
      if (a && a === b) fn(); else if ((tries || 0) < 8) whenStill(fn, (tries || 0) + 1);
    }), 600); });
  }
  // RETAKE-PICTURE (the user 3 Dec: "Petrel, Cessna, the Archaeopteryx, the Electric trainer and 2-3 others have no pictures"):
  // the player's own shot of a baked key ('list:<n>', 'cand:', 'stock:' ...), kept in prefs as flydiy.thumb.own:<key> and read
  // BEFORE the bake by get() and hero() - the lists show it at once ('plane-thumb' told with the key, '*' and 'hero:*')
  const OWN = PREF + 'own:', ownCache = new Map();
  function own(key) {
    if (ownCache.has(key)) return ownCache.get(key);
    const L = prefs(); let v = null;
    try { v = L && L.getItem(OWN + key); } catch (e) {}
    ownCache.set(key, v || null); return v || null;
  }
  const api = {
    lastMs: null,
    own,
    // retake(key): the stand's plane drawn now as key's picture (a 'mine:<name>' key is the save's own drawn picture).
    // Resolves true when it is stored, false when there is nothing to draw (the stand not showing an aeroplane)
    retake(key) {
      if (!key) return Promise.resolve(false);
      return warm().then(() => new Promise(res => {
        let c = null; try { c = draw(true); } catch (e) { c = null; }
        if (!c) { res(false); return; }
        setTimeout(() => {
          let url = null; try { url = encode(c); } catch (e) { url = null; }
          if (!url) { res(false); return; }
          if (key.startsWith('mine:')) store(key.slice(5), standHash(), url);
          else { ownCache.set(key, url); const L = prefs(); try { L && L.setItem(OWN + key, url); } catch (e) { tlog(key, 'storage full: the retaken picture is kept for this page only'); } }
          tell(key); tell('*'); tell('hero:*'); res(true);
        }, 0);
      }));
    },
    // the garage saved (or loaded) <name>, now on the stand: one draw once the page is still (a save never waits on it);
    // nothing when the stored picture's hash is this build's
    saved(name, spec) {
      if (!LIVE_DRAW || !name) return;
      const h = hashOf(spec || (window.GARAGE_SPEC && GARAGE_SPEC.get()));
      const L = prefs(); let old = null;
      try { old = L && JSON.parse(L.getItem(PREF + 'mine:' + name) || 'null'); } catch (e) {}
      if (old && old.h === h && old.url) { cache.set('mine:' + name, old.url); return; }
      // (PICHEAL) a renamed or duplicated plane - Save as, a career's buy-in copy - is the same build under a new name: the
      // picture already stored for that build is copied over at once (the draw below still runs, and replaces it)
      try { const twin = L && Object.keys(L).find(k => k.indexOf(PREF + 'mine:') === 0 && k !== PREF + 'mine:' + name && (JSON.parse(L.getItem(k) || 'null') || {}).h === h);
            if (twin) { const v = JSON.parse(L.getItem(twin)); store(name, h, v.url); tell('mine:' + name); } } catch (e) {}
      if (pending && pending.name !== name) tlog('mine:' + pending.name, 'saved again under another name before its picture was drawn: drawn the next time it stands');
      pending = { name, h };
      whenStill(() => {
        const q = pending; pending = null; if (!q) return;
        if (standHash() !== q.h) { tlog('mine:' + q.name, 'the stand changed before the draw: drawn the next time it stands'); return; }
        warm().then(() => whenStill(() => {         // the programs first, in slices; then the draw, the page still again
          if (standHash() !== q.h) { tlog('mine:' + q.name, 'the stand changed before the draw: drawn the next time it stands'); return; }
          let c = null; try { c = draw(true); } catch (e) { c = null; }
          if (c) idle(() => { let url = null; try { url = encode(c); } catch (e) { url = null; } if (url) { store(q.name, q.h, url); tell('mine:' + q.name); } });
        }));
      });
    },
    // the card's picture: a URL, or null (the card's glyph)
    get(key) {
      if (!key) return null;
      if (cache.has(key)) return cache.get(key);
      if (key.startsWith('mine:')) {
        if (!LIVE_DRAW) return null;                // a stored picture could be stale with no redraw: the glyph
        const L = prefs(); let v = null;
        try { v = L && JSON.parse(L.getItem(PREF + key) || 'null'); } catch (e) {}
        const url = v && v.url || null; cache.set(key, url);
        if (!url) tlog(key, 'no picture stored in this browser yet: drawn the next time it stands');   // (PICHEAL)
        return url;
      }
      // the bake's pictures ('stock:<name>', 'cand:<file stem>', 'design:<id>', 'list:<n>'): its index fetched once, on the first ask;
      // the cards hear 'plane-thumb' (key '*') when it lands and draw again. The player's own retaken shot first
      { const o = own(key); if (o) return o; }
      if (api.baked == null) { loadBaked(); return null; }
      const f = api.baked[key];
      return f ? addr(BAKED + f) : null;
    },
    forget(name) { cache.delete('mine:' + name); const L = prefs(); try { L && L.removeItem(PREF + 'mine:' + name); } catch (e) {} },
    // the hero of a baked key ('stock:', 'cand:', 'design:', 'list:'): a URL, or null (none, or its index not landed yet)
    hero(key) {
      if (!key || key.startsWith('mine:')) return null;
      { const o = own(key); if (o) return o; }   // RETAKE-PICTURE: the player's shot over the baked hero (it is the newer)
      if (api.heroes == null) { loadHeroes(); return null; }
      const f = api.heroes[key];
      return f ? addr(HEROES + f) : null;
    },
    heroes: null,  // { key: file } from media/heroes/index.json, loaded on the first hero() ask
    baked: null,   // { key: file } from media/thumbs/index.json (the bake), loaded at boot
    draw, warm, encode, hashOf,
    addr,   // PICADDR: the one address of a list picture, index or plane list (above)
  };
  window.PLANE_THUMB = api;
  // (PICHEAL) A TILE THAT FAILS TO DECODE heals itself: a baked picture (media/thumbs|heroes|fiches) is asked once more (a new
  // address: '&r=1' - no cache can hand back the broken copy); a stored one (a data url of 'mine:' or a retake) is dropped from
  // storage and the lists told, so the card draws its glyph and the plane is drawn again the next time it stands. One log line.
  function heal(img) {
    const src = img.getAttribute('src') || '';
    if (/media\/(thumbs|heroes|fiches)\//.test(src)) {
      if (/[?&]r=1(&|$)/.test(src)) { tlog(src.split('?')[0], 'the picture failed twice: the glyph stays'); return; }
      tlog(src.split('?')[0], 'the picture failed to load: asked once more');
      setTimeout(() => { img.setAttribute('src', src + (src.indexOf('?') >= 0 ? '&' : '?') + 'r=1'); }, 1500); return;
    }
    if (/^data:/.test(src)) {
      let key = null; for (const [k, u] of cache) if (u === src) { key = k; break; }
      if (!key) for (const [k, u] of ownCache) if (u === src) { key = k; break; }
      if (!key) return;
      const L = prefs();
      if (key.indexOf('mine:') === 0) { cache.set(key, null); try { L && L.removeItem(PREF + key); } catch (e) {} }
      else { ownCache.set(key, null); try { L && L.removeItem(OWN + key); } catch (e) {} }
      tlog(key, 'the stored picture did not decode: dropped, drawn again the next time it stands');
      tell(key); tell('*');
    }
  }
  try { document.addEventListener('error', e => { const t = e.target; if (t && t.tagName === 'IMG') heal(t); }, true); } catch (e) {}
  api.heal = heal;   // (the gate's door)
})();
