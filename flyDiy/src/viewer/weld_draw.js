// WELD (24 Dec 2026, * WELD lane; brief flydiy-notes/plans/WELD-BRIEF.md): THE FLOWN AEROPLANE DRAWN WELDED, BIT FOR BIT.
// Every flown skin owner is drawn with 3 vertices a triangle, and ~72 % of those vertices are copies of another vertex of
// the same geometry, identical in EVERY attribute (the Twin Otter v1: 1.25 M drawn, 364 k unique; cloud census
// twin-weld-1). Welding them draws the same picture - the same attribute values reach the same triangle corners in the
// same order - with ~3.5x fewer vertices shaded, uploaded and held on the GPU.
//
// THE DRAWN TWIN (A0, 24 Dec: "go with the drawn twin"). Nothing of the game's own layout changes: every rig, binding,
// fold, damage record and array stays on the per-triangle layout it has today (weld=0's). Each drawn aircraft geometry
// (the SOUP) gets a welded TWIN: the vertices identical in all the soup's attributes (bitwise) taken once, in the order of
// their first appearance (F: twin vertex -> its first soup vertex, strictly increasing; W: soup vertex -> twin vertex), the
// index remapped through W (the triangles and their order unchanged). A fold's members (flown_bake.js mergeModel: each a
// rig's own range) are never merged across each other. Three draws the twin ONLY INSIDE renderer.render: the mesh's
// `geometry` is an accessor that answers the twin between the scene's onBeforeRender (after three's matrix pass) and the
// end of that render, and the soup everywhere else - every line of the game outside a render sees today's geometry.
// THE COPY: before each render the twin takes what changed in the soup, by three's own rule for an upload (the soup
// attribute's version moved: its update ranges, or the whole when none), mapped onto the twin's ranges (F is increasing:
// the twin vertices of a soup range are one range); then the soup is marked as uploaded (ranges cleared, its
// onUploadCallback called), as three would have. A second render of the frame (the mirror, the shadow pass, a probe)
// finds no version moved and copies nothing: ONE COPY A FRAME.
// AFTER A DAMAGE EVENT (the user via A0, 24 Dec: "doesn't that feel like a recipe for a freeze on crash?" - a whole-model
// switch would upload the soups, ~80-96 MB on the Twin Otter, in the crash frame): THE TWIN KEEPS DRAWING WHAT IT STILL
// DRAWS EXACTLY, and only a geometry that stops matching goes back to its soup. The wreck's work is done once a PLACE
// (skin_break.js rep, skin_scuff.js plOf): the copies of one twin vertex are written alike, a torn triangle is a collapsed
// index (mapped through W like any other). So from the model's first BREAK (app.js: the damage state's vB or a broken
// member; a scrape's sets and scuffs write a place's copies alike, so the sampled net below stays) EVERY copied vertex is checked against its twin before the frame is drawn (not a sixteenth), and a soup
// vertex whose values left its twin's (a torn edge's turned normal, a piece's own position) is RE-SLOTTED: it gets a twin
// vertex of its own from a spare tail kept on every twin (SLACK), gathered in every attribute, and its index entries point
// there - a few hundred bytes uploaded, never the model. Only a space whose shape changes (an attribute that is no longer
// an array: skin_gpu.js's drawer, its own GL buffer; a count) or whose spare tail ran out draws its soup again, uploaded
// whole - per space, only where the damage reaches (stats(): switchMaxMB, the worst frame's bytes). No new twin is made
// after the event.
// THE SWITCH WITHOUT A FREEZE (PREWARM, on unless window.FLYDIY_WELD_PREWARM === false / ?weldprewarm=0): a geometry's
// FIRST draw is its soup's (three uploads it then, as without the weld; at the roll-out, behind the garage), its twin
// from the next frame; three keeps the soup's buffers. A space that switches back then sends only what changed since
// (its moving attributes, whole; its still ones - uv, aStruct, aRest, the bindings - nothing). The price: the soup's GPU
// buffers stay beside the twin's (stats(): soupMB) - the GPU memory saving is given back for the freeze's sake.
// THE SAFETY NET (intact): each copy checks a rotating sixteenth of the soup vertices it copied against their twin
// (bitwise, every attribute); a copy that ever differs un-welds that geometry for good and says so (stats().killed).
// ?weldverify=1 / window.FLYDIY_WELD_VERIFY = true: every vertex, every copy, plus the index (the proof's mode).
// ?weld=1 / window.FLYDIY_WELD = true turns it on (OFF by default); false at any time draws the soups (the A/B arm).
// window.WELD_DRAW in the page; module.exports (the pure core) in node: GATE WELD (tools/_weld_check.js).
(function () {
  'use strict';
  const G = typeof window !== 'undefined' ? window : globalThis;
  const MIN_V = 300;          // a geometry under this many vertices is drawn as it is (a twin's own cost for nothing)
  const MAX_RATIO = 0.85;     // ...and one whose twin keeps more than this share of its vertices (already welded: characters, gauges)
  const SAMPLE = 16;          // the intact safety net: one soup vertex in SAMPLE of each copied range, rotating
  const SLACK = (nW) => Math.max(1024, Math.ceil(nW * 0.08));   // spare twin vertices a space (re-slots after damage)

  // ---- THE PURE CORE (node-tested) ----
  // an integer view of a typed array's bytes (the weld and the copy are bitwise: a float's NaN payload or -0 is kept as it
  // is); intK: integers a vertex for itemSize elements
  function intView(a) {
    const B = a.BYTES_PER_ELEMENT;
    if (B === 4) return new Uint32Array(a.buffer, a.byteOffset, a.length);
    if (B === 2) return new Uint16Array(a.buffer, a.byteOffset, a.length);
    if (B === 1) return new Uint8Array(a.buffer, a.byteOffset, a.length);
    if (B === 8) return new Uint32Array(a.buffer, a.byteOffset, a.length * 2);
    return null;
  }
  const intK = (a, itemSize) => itemSize * (a.BYTES_PER_ELEMENT === 8 ? 2 : 1);
  // cols: [{ v: intView, k }], each nS vertices; seg: an Int32Array segment a vertex (null: one) - two vertices weld only
  // when every column and their segment are equal. -> { W (Int32Array nS), F (Int32Array nW, increasing), nW }
  function weld(cols, nS, seg) {
    const Wm = new Int32Array(nS), F = new Int32Array(nS);
    let nW = 0, cap = 2;
    while (cap < nS * 2) cap <<= 1;
    const tab = new Int32Array(cap).fill(-1), m = cap - 1, nc = cols.length;
    const same = (a, b) => {
      if (seg && seg[a] !== seg[b]) return false;
      for (let c = 0; c < nc; c++) { const v = cols[c].v, k = cols[c].k, oa = a * k, ob = b * k;
        for (let j = 0; j < k; j++) if (v[oa + j] !== v[ob + j]) return false; }
      return true;
    };
    for (let i = 0; i < nS; i++) {
      let h = seg ? Math.imul(seg[i] + 7, 0x9e3779b1) : 0x811c9dc5;
      for (let c = 0; c < nc; c++) { const v = cols[c].v, k = cols[c].k, o = i * k; for (let j = 0; j < k; j++) h = Math.imul(h ^ v[o + j], 16777619); }
      h = (h ^ (h >>> 15) ^ (h >>> 27)) & m;
      for (;;) {
        const w = tab[h];
        if (w < 0) { tab[h] = nW; F[nW] = i; Wm[i] = nW; nW++; break; }
        if (same(F[w], i)) { Wm[i] = w; break; }
        h = (h + 1) & m;
      }
    }
    return { W: Wm, F: F.slice(0, nW), nW };
  }
  // the first twin vertex whose first soup vertex is >= a (F increasing)
  function lowerBound(F, a) { let lo = 0, hi = F.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (F[mid] < a) lo = mid + 1; else hi = mid; } return lo; }
  // twin vertices [w0, w1) from the soup, k integers a vertex (integer views both)
  function gather(dst, src, k, F, w0, w1) {
    if (k === 3) { for (let w = w0; w < w1; w++) { const s = F[w] * 3, d = w * 3; dst[d] = src[s]; dst[d + 1] = src[s + 1]; dst[d + 2] = src[s + 2]; } return; }
    for (let w = w0; w < w1; w++) { const s = F[w] * k, d = w * k; for (let j = 0; j < k; j++) dst[d + j] = src[s + j]; }
  }
  // the twin's index entries [i0, i1): the soup's own through W (no soup index: the soup's vertex order itself)
  function mapIndex(dst, src, Wm, i0, i1) { if (src) for (let i = i0; i < i1; i++) dst[i] = Wm[src[i]]; else for (let i = i0; i < i1; i++) dst[i] = Wm[i]; }
  // soup vertices [a, b) at step (the ones = phase mod step) against their twin -> the first that differs, or -1
  function verify(soup, twin, k, Wm, a, b, step, phase) {
    let i = a;
    if (step > 1) i = a + (((phase - a) % step) + step) % step;
    for (; i < b; i += step) { const s = i * k, d = Wm[i] * k; for (let j = 0; j < k; j++) if (soup[s + j] !== twin[d + j]) return i; }
    return -1;
  }
  // the same, every differing soup vertex into out (at most max) -> how many
  function verifyCollect(soup, twin, k, Wm, a, b, out, max) {
    let n = 0;
    for (let i = a; i < b; i++) { const s = i * k, d = Wm[i] * k; for (let j = 0; j < k; j++) if (soup[s + j] !== twin[d + j]) { if (n < max) out.push(i); n++; break; } }
    return n;
  }
  // the soup vertices of each twin vertex (CSR: st nW + 1, cn nS) - a copied twin vertex's other copies are checked too
  // (a first occurrence that moved while a copy outside the soup's ranges stayed is a divergence the ranges alone miss)
  function inverse(Wm, nS, nW) {
    const st = new Int32Array(nW + 1), cn = new Int32Array(nS);
    for (let i = 0; i < nS; i++) st[Wm[i] + 1]++;
    for (let w = 0; w < nW; w++) st[w + 1] += st[w];
    const at = st.slice(0, nW);
    for (let i = 0; i < nS; i++) cn[at[Wm[i]]++] = i;
    return { st, cn };
  }
  // the copies of twin vertices [w0, w1) (still on them: a re-slotted one is not) against them, at step -> the first soup
  // vertex that differs, or -1; with out: every one (at most max), -> how many
  function verifyCopies(soup, twin, k, Wm, inv, w0, w1, step, phase, out, max) {
    const st = inv.st, cn = inv.cn; let n = 0;
    for (let w = w0 + (step > 1 ? (((phase - w0) % step) + step) % step : 0); w < w1; w += step) {
      const d = w * k;
      for (let p = st[w]; p < st[w + 1]; p++) { const i = cn[p]; if (Wm[i] !== w) continue; const s = i * k;
        for (let j = 0; j < k; j++) if (soup[s + j] !== twin[d + j]) { if (!out) return i; if (n < max) out.push(i); n++; break; } }
    }
    return out ? n : -1;
  }
  // an index against the soup's through W: the first entry that differs, or -1
  function verifyIndex(twinIx, soupIx, Wm, i0, i1) { for (let i = i0; i < i1; i++) if (twinIx[i] !== Wm[soupIx ? soupIx[i] : i]) return i; return -1; }
  const CORE = { weld, lowerBound, gather, mapIndex, verify, verifyCollect, inverse, verifyCopies, verifyIndex, SLACK, intView, intK, MIN_V, MAX_RATIO, SAMPLE };
  if (typeof module !== 'undefined' && module.exports) module.exports = CORE;
  if (typeof window === 'undefined') return;

  // ---- THE PAGE ----
  const S = {
    THREE: null, grp: null, opts: null, live: 0, fid: 0, scanned: -1, dmg: false, dmgFid: -1, offKilled: false,
    spaces: new Map(),        // soup position attribute -> space
    geos: new Map(),          // soup geometry -> { twin, sp, soup }
    skip: new WeakSet(), noWeld: new WeakSet(), hooked: new WeakMap(), hookedList: [], scenes: new WeakSet(),
    st: null,
  };
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const on = () => G.FLYDIY_WELD === true;
  const verifyAll = () => G.FLYDIY_WELD_VERIFY === true;
  const prewarm = () => G.FLYDIY_WELD_PREWARM !== false;
  const freshCur = () => ({ copyMs: 0, verifyMs: 0, bytes: 0, copies: 0, switchBytes: 0, switched: 0 });
  const freshStats = () => ({ weldMs: 0, spaces: 0, soupV: 0, twinV: 0, twinBytes: 0, soupBytes: 0, mapBytes: 0, killed: [], frames: 0,
    copyMs: 0, verifyMs: 0, copyBytes: 0, ring: [], cur: freshCur(), checked: 0, mismatches: 0, reslots: 0, reslotMs: 0, switchMaxBytes: 0, switchMaxN: 0, switchedAfterDmg: 0, switchedBytesAfterDmg: 0 });
  S.st = freshStats();

  // the mesh's geometry: the twin inside a render (live), the soup everywhere else
  function hook(m) {
    if (S.hooked.has(m)) return;
    let g = m.geometry;
    Object.defineProperty(m, 'geometry', { configurable: true, enumerable: true,
      get() { if (S.live > 0) { const t = S.geos.get(g); if (t && !t.sp.dead && t.ready <= S.fid) return t.twin; } return g; },
      set(v) { g = v; } });
    S.hooked.set(m, () => g);
    S.hookedList.push(m);
  }
  function unhookAll() {
    for (const m of S.hookedList) { const f = S.hooked.get(m); if (!f) continue; const g = f(); delete m.geometry; m.geometry = g; S.hooked.delete(m); }
    S.hookedList = [];
  }
  // the soup a mesh draws outside a render (the game's own geometry), whatever the moment: app.js's shadow fold asks it
  const geoOf = o => { const f = o && S.hooked.get(o); return f ? f() : (o ? o.geometry : null); };
  // the geometry three draws for a mesh now (a gate's read: GATE DMGUPLOAD --weld=1 compares the GPU's copy with it)
  const drawnOf = o => { const g = geoOf(o), t = g && S.geos.get(g); return t && !t.sp.dead && t.ready <= S.fid && on() ? t.twin : g; };

  // (a GL attribute is never one: skin_gpu.js's drawer puts a GLBufferAttribute in the soup's position and hangs the CPU
  // array on it for reading - weld-g2, DMGUPLOAD --weld=1: "a.clearUpdateRanges is not a function")
  function attrOk(a) { return !!(a && a.isBufferAttribute && !a.isGLBufferAttribute && !a.isInterleavedBufferAttribute && typeof a.clearUpdateRanges === 'function' && a.array && a.array.buffer && intView(a.array)); }
  function eligible(m, g) {
    if (!m.isMesh || m.isInstancedMesh || m.isBatchedMesh || !g || !g.isBufferGeometry) return false;
    if (m.userData && (m.userData.shadowFoldMesh || m.userData.cutTwin || m.userData.noWeld)) return false;
    if (S.noWeld.has(g) || S.skip.has(g)) return false;
    const pa = g.attributes && g.attributes.position;
    if (!attrOk(pa) || pa.count < MIN_V) return false;
    if (g.morphAttributes && Object.keys(g.morphAttributes).length) return false;
    if (g.index && !attrOk(g.index)) return false;
    for (const k in g.attributes) { const a = g.attributes[k]; if (!attrOk(a) || a.count !== pa.count) return false; }
    return true;
  }
  // a space: the weld of one soup vertex set (its position attribute), shared by every geometry drawing it (a fold and
  // its views); its attributes' twins by soup attribute object, its indices' twins by soup index object
  function makeSpace(g, m) {
    const t0 = now(), pa = g.attributes.position, nS = pa.count;
    let seg = null;
    const FM = m.userData && m.userData.flownMerge, views = FM && FM.views;
    if (views && views.length) { seg = new Int32Array(nS).fill(-1); views.forEach((v, j) => { seg.fill(j, v.o / 3, (v.o + v.n) / 3); }); }
    const cols = [];
    for (const k in g.attributes) { const a = g.attributes[k]; cols.push({ v: intView(a.array), k: intK(a.array, a.itemSize) }); }
    const r = weld(cols, nS, seg);
    const cap = r.nW + SLACK(r.nW);
    const sp = { pos: pa, nS, W: r.W, F: r.F, nW: r.nW, cap, n: r.nW, inv: r.nW > MAX_RATIO * nS ? null : inverse(r.W, nS, r.nW), E: new Int32Array(cap - r.nW), attrs: new Map(), idx: new Map(), geos: new Set(),
                 dead: r.nW > MAX_RATIO * nS, why: null, name: (m.name || g.name || '') + '', fold: views ? m : null, phase: 0, reslots: 0 };
    if (sp.dead) sp.why = 'ratio';
    S.st.weldMs += now() - t0;
    if (!sp.dead) { S.st.spaces++; S.st.soupV += nS; S.st.twinV += sp.nW;
      S.st.mapBytes += sp.W.byteLength + sp.F.byteLength + sp.E.byteLength + sp.inv.st.byteLength + sp.inv.cn.byteLength; }
    S.spaces.set(pa, sp);
    return sp;
  }
  function twinAttr(sp, a) {
    let rec = sp.attrs.get(a);
    if (rec) return rec;
    const k = intK(a.array, a.itemSize), arr = new a.array.constructor(sp.cap * a.itemSize);
    const T = new S.THREE.BufferAttribute(arr, a.itemSize, a.normalized);
    T.usage = a.usage; if (a.gpuType !== undefined) T.gpuType = a.gpuType; T.name = a.name;
    rec = { T, k, ver: -1, arr: null, tv: intView(arr) };
    sp.attrs.set(a, rec);
    S.st.twinBytes += arr.byteLength; S.st.soupBytes += a.array.byteLength;
    return rec;
  }
  function twinIndex(sp, I, g) {
    const key = I || g;                                          // (no soup index: one twin index a geometry, static)
    let rec = sp.idx.get(key);
    if (rec) return rec;
    const n = I ? I.count : sp.nS;
    const C = I ? I.array.constructor : (sp.nW > 65535 ? Uint32Array : Uint16Array);
    const arr = new C(n), T = new S.THREE.BufferAttribute(arr, 1);
    if (I) T.usage = I.usage;
    rec = { T, ver: -1, arr: null, n, inv: null };
    if (!I) mapIndex(arr, null, sp.W, 0, n);
    sp.idx.set(key, rec);
    S.st.twinBytes += arr.byteLength;
    return rec;
  }
  function register(m, g) {
    if (!eligible(m, g)) { if (g && !S.noWeld.has(g)) S.skip.add(g); return; }
    const pa = g.attributes.position;
    const sp = S.spaces.get(pa) || makeSpace(g, m);
    if (sp.dead) { S.skip.add(g); return; }
    const twin = new S.THREE.BufferGeometry();
    twin.name = g.name;
    sp.geos.add(g);
    const t = { twin, sp, soup: g, ready: prewarm() ? S.fid + 1 : S.fid };   // (prewarm: the soup drawn this frame, the twin from the next)
    S.geos.set(g, t);
    // (a skinned mesh's own sphere is three's from the geometry it first draws: the soup's, as without the weld - the twin's
    // spare tail would add its unused vertices)
    if (m.isSkinnedMesh && m.boundingSphere === null && m.computeBoundingSphere) m.computeBoundingSphere();
    if (t.ready > S.fid) { sp.warm = sp.warm || new Map(); for (const k in g.attributes) sp.warm.set(g.attributes[k], g.attributes[k].version); if (g.index) sp.warm.set(g.index, g.index.version); }
    if (syncGeo(t)) hook(m);
  }
  // the twin geometry follows its soup's shape: its attributes (one added since - the rest bake's, the scuff's pair -
  // gets its twin; one removed goes), its index, its groups, draw range and sphere (shared objects)
  function syncGeo(t) {
    const g = t.soup, T = t.twin, sp = t.sp;
    for (const k in g.attributes) {
      const a = g.attributes[k];
      if (!attrOk(a) || a.count !== sp.nS) { kill(sp, 'attribute ' + k + ' (' + sp.name + ')'); return false; }
      const rec = twinAttr(sp, a);
      if (T.attributes[k] !== rec.T) T.setAttribute(k, rec.T);
      if (!syncAttr(sp, a, rec)) return false;
    }
    for (const k in T.attributes) if (!g.attributes[k]) T.deleteAttribute(k);
    const I = g.index;
    if (I && !attrOk(I)) { kill(sp, 'index (' + sp.name + ')'); return false; }
    let ir = twinIndex(sp, I, g);
    if (I && ir.n !== I.count) { sp.idx.delete(I); ir = twinIndex(sp, I, g); }
    if (T.index !== ir.T) T.setIndex(ir.T);
    if (I && !syncIndex(sp, I, ir)) return false;
    T.groups = g.groups; T.drawRange = g.drawRange;
    if (!g.boundingSphere) g.computeBoundingSphere();   // (three's at the first draw, from the soup, as without the weld)
    T.boundingSphere = g.boundingSphere;
    if (g.boundingBox) T.boundingBox = g.boundingBox;
    T.userData = g.userData;
    return true;
  }
  const checkStep = () => (verifyAll() || S.dmg) ? 1 : SAMPLE;
  // THE COPY of one soup attribute into its twin, by three's own upload rule; then the soup marked as uploaded
  function syncAttr(sp, a, rec) {
    const full = rec.arr !== a.array;
    if (!full && rec.ver === a.version) return true;
    const t0 = now(), T = rec.T, k = rec.k, it = a.itemSize, F = sp.F, src = intView(a.array);
    const R = a.updateRanges, parts = [];
    if (full || !R.length) parts.push([0, sp.nS]);
    else for (const r of R) parts.push([Math.floor(r.start / it), Math.min(sp.nS, Math.ceil((r.start + r.count) / it))]);
    const all = parts.length === 1 && parts[0][0] === 0 && parts[0][1] >= sp.nS;
    let ints = 0; const wr = [];
    if (all) { gather(rec.tv, src, k, F, 0, sp.nW); T.clearUpdateRanges(); rec.wholeFid = S.fid; ints = sp.nW * k; }
    else for (const [a0, b0] of parts) { const w0 = lowerBound(F, a0), w1 = lowerBound(F, b0); if (w1 <= w0) continue;
      gather(rec.tv, src, k, F, w0, w1); T.addUpdateRange(w0 * it, (w1 - w0) * it); ints += (w1 - w0) * k; wr.push([w0, w1]); }
    rec.ver = a.version; rec.arr = a.array;
    // the re-slotted tail: each spare vertex from its own soup vertex (a few, after damage)
    const nx = sp.n - sp.nW;
    if (nx > 0) { gatherTail(rec, src, sp, sp.nW, sp.n); if (!all) T.addUpdateRange(sp.nW * it, nx * it); ints += nx * k; }
    if (T.updateRanges.length > 32) { T.clearUpdateRanges(); rec.wholeFid = S.fid; }   // (whole, as the fold's own rule)
    T.needsUpdate = true;
    const t1 = now();
    // the check: a rotating sixteenth of what was copied (intact), every copied vertex (after a damage event; the proof);
    // a soup vertex that differs from its twin is re-slotted (intact: all of that copy's are looked for first)
    const step = checkStep(), ph = (sp.phase = (sp.phase + 1) % SAMPLE);
    let bad = -1;
    for (const [a0, b0] of parts) { bad = verify(src, rec.tv, k, sp.W, a0, b0, step, ph); S.st.checked += Math.ceil((b0 - a0) / step); if (bad >= 0) break; }
    if (bad < 0) for (const [w0, w1] of wr) { bad = verifyCopies(src, rec.tv, k, sp.W, sp.inv, w0, w1, step, ph, null, 0); S.st.checked += Math.ceil((w1 - w0) / step); if (bad >= 0) break; }
    let ok = true;
    if (bad >= 0) {
      const L = [], max = sp.cap - sp.n + 1;
      for (const [a0, b0] of parts) { verifyCollect(src, rec.tv, k, sp.W, a0, b0, L, max); if (L.length >= max) break; }
      for (const [w0, w1] of wr) { if (L.length >= max) break; verifyCopies(src, rec.tv, k, sp.W, sp.inv, w0, w1, 1, 0, L, max); }
      const list = Array.from(new Set(L)), n = list.length;
      S.st.mismatches += n;
      if (!S.dmg) console.warn('WELD: copies differ intact, re-slotted', n, (a.name || '?'), sp.name);
      ok = reslot(sp, list, n, (a.name || '?'));
    }
    const t2 = now();
    a.clearUpdateRanges(); if (a.onUploadCallback) a.onUploadCallback();
    const c = S.st.cur; c.copyMs += t1 - t0; c.verifyMs += t2 - t1; c.bytes += ints * rec.tv.BYTES_PER_ELEMENT; c.copies++;
    return ok;
  }
  function gatherTail(rec, src, sp, j0, j1) {
    const k = rec.k, dst = rec.tv, E = sp.E, nW = sp.nW;
    for (let j = j0; j < j1; j++) { const s = E[j - nW] * k, d = j * k; for (let q = 0; q < k; q++) dst[d + q] = src[s + q]; }
  }
  // soup vertices that left their twin vertex: each its own spare twin vertex (gathered in every attribute already copied
  // this frame - the others gather the tail at their own copy), its index entries pointing there. False: the spare tail
  // ran out (the space draws its soup)
  function reslot(sp, list, n, what) {
    if (n > sp.cap - sp.n) { kill(sp, 'spare tail full: ' + n + ' re-slots (' + what + ', ' + sp.name + ')'); return false; }
    const t0 = now(), j0 = sp.n;
    for (const i of list) { const j = sp.n++; sp.E[j - sp.nW] = i; sp.W[i] = j; }
    const j1 = sp.n;
    for (const [a, rec] of sp.attrs) {
      if (rec.arr !== a.array || !attrOk(a)) continue;
      gatherTail(rec, intView(a.array), sp, j0, j1);
      if (rec.wholeFid !== S.fid) rec.T.addUpdateRange(j0 * a.itemSize, (j1 - j0) * a.itemSize);   // (a whole upload owed this frame: it holds them)
      rec.T.needsUpdate = true;
      S.st.cur.bytes += (j1 - j0) * rec.k * rec.tv.BYTES_PER_ELEMENT;
    }
    for (const [key, ir] of sp.idx) {
      const I = key && key.isBufferAttribute ? key : null, arr = ir.T.array;
      let lo = Infinity, hi = -1;
      if (!I) { for (const i of list) { if (i < ir.n) { arr[i] = sp.W[i]; if (i < lo) lo = i; if (i > hi) hi = i; } } }
      else {
        if (!ir.inv || ir.invArr !== I.array || ir.invVer !== I.version) buildInv(ir, I, sp.nS);
        const { st, cn } = ir.inv;
        for (const i of list) for (let p = st[i]; p < st[i + 1]; p++) { const c = cn[p]; arr[c] = sp.W[i]; if (c < lo) lo = c; if (c > hi) hi = c; }
      }
      if (hi >= lo) { if (ir.wholeFid !== S.fid) ir.T.addUpdateRange(lo, hi - lo + 1); ir.T.needsUpdate = true; }
    }
    sp.reslots += n; S.st.reslots += n; S.st.reslotMs += now() - t0;
    return true;
  }
  // the corners of each soup vertex in a soup index (CSR), made once when first needed
  function buildInv(ir, I, nS) {
    const A = I.array, n = I.count, st = new Int32Array(nS + 1), cn = new Int32Array(n);
    for (let c = 0; c < n; c++) st[A[c] + 1]++;
    for (let v = 0; v < nS; v++) st[v + 1] += st[v];
    const at = st.slice(0, nS);
    for (let c = 0; c < n; c++) cn[at[A[c]]++] = c;
    ir.inv = { st, cn }; ir.invArr = A; ir.invVer = I.version;
  }
  function syncIndex(sp, I, rec) {
    const full = rec.arr !== I.array;
    if (!full && rec.ver === I.version) return true;
    const t0 = now(), R = I.updateRanges, parts = [];
    if (full || !R.length) parts.push([0, I.count]); else for (const r of R) parts.push([r.start, Math.min(I.count, r.start + r.count)]);
    for (const [i0, i1] of parts) mapIndex(rec.T.array, I.array, sp.W, i0, i1);
    if (!full && R.length && parts.length < 32) for (const [i0, i1] of parts) rec.T.addUpdateRange(i0, i1 - i0); else { rec.T.clearUpdateRanges(); rec.wholeFid = S.fid; }
    rec.T.needsUpdate = true;
    const t1 = now();
    let bad = -1;
    if (verifyAll()) for (const [i0, i1] of parts) if ((bad = verifyIndex(rec.T.array, I.array, sp.W, i0, i1)) >= 0) break;
    rec.ver = I.version; rec.arr = I.array;
    I.clearUpdateRanges(); if (I.onUploadCallback) I.onUploadCallback();
    const c = S.st.cur; c.copyMs += t1 - t0; c.verifyMs += now() - t1; c.copies++;
    if (bad >= 0) { S.st.mismatches++; kill(sp, 'index entry ' + bad + ' (' + sp.name + ')'); return false; }
    return true;
  }
  // a space un-welded for good (this build): its soups drawn again from this render. Their ranges are cleared: three
  // sends WHOLE every attribute whose version moved since it last uploaded it (with the prewarm: the moving ones only;
  // without: three makes every buffer now). The bytes are counted as three will send them (stats(): the worst frame)
  function kill(sp, why) {
    if (sp.dead) return;
    sp.dead = true; sp.why = why;
    if (why !== 'off') S.st.killed.push(why);
    if (why && why.lastIndexOf('diverged', 0) === 0) console.warn('WELD: un-welded', why);
    const marks = new Set();
    for (const a of sp.attrs.keys()) marks.add(a);
    for (const I of sp.idx.keys()) if (I && I.isBufferAttribute) marks.add(I);
    let bytes = 0;
    for (const a of marks) { if (a.array && (!sp.warm || sp.warm.get(a) !== a.version)) bytes += a.array.byteLength; if (a.clearUpdateRanges) a.clearUpdateRanges(); }
    for (const g of sp.geos) { const t = S.geos.get(g); if (t) { try { t.twin.dispose(); } catch (e) {} } }
    S.st.spaces--; S.st.soupV -= sp.nS; S.st.twinV -= sp.nW;
    if (why === 'off') return;   // (the A/B's own switch is not the game's)
    const c = S.st.cur; c.switchBytes += bytes; c.switched++;
    if (S.dmg) { S.st.switchedAfterDmg++; S.st.switchedBytesAfterDmg += bytes; }
  }
  function killAll(why) { for (const sp of S.spaces.values()) kill(sp, why); }
  // the twins of every mesh the model group draws now (a fold first: its members' ranges are the weld's segments)
  function scan() {
    const folds = [], rest = [];
    S.grp.traverse(o => { if (!o.isMesh) return; (o.userData && o.userData.flownMerge ? folds : rest).push(o); });
    for (const m of folds.concat(rest)) { const g = geoOf(m); if (!g || S.geos.has(g) || S.skip.has(g) || S.noWeld.has(g)) continue; register(m, g); }
  }
  function inScene(sc) { let o = S.grp; while (o && o.parent) o = o.parent; return o === sc; }
  // BEFORE EACH RENDER of a scene holding the model (after three's matrix pass, before its projection): the twins made
  // (never after a damage event) and copied, then drawn
  // (a render of another scene - the shader warm's stand-ins inherit the accessor - or of a bare object draws the twins
  // too, as they stand: no soup is ever uploaded while its twin lives)
  function preDraw(sc) {
    if (!S.grp || !on()) return;
    if (S.scanned !== S.fid && !S.dmg && sc && inScene(sc)) { S.scanned = S.fid; scan(); }
    for (const t of S.geos.values()) if (!t.sp.dead) syncGeo(t);
    S.live++;
  }
  function hookScene(sc) {
    if (S.scenes.has(sc)) return;
    S.scenes.add(sc);
    const prev = sc.onBeforeRender;
    sc.onBeforeRender = function () { if (prev) prev.apply(this, arguments); try { preDraw(sc); } catch (e) { console.error('WELD:', e); killAll('error'); } };
  }
  function install(THREE, renderer) {
    S.THREE = THREE;
    if (!renderer || renderer.__weldWrapped) return;
    renderer.__weldWrapped = true;
    const orig = renderer.render;
    renderer.render = function (scene, camera) {
      if (!S.grp) return orig.apply(this, arguments);
      if (!on()) { if (S.geos.size && !S.offKilled) { killAll('off'); S.offKilled = true; } return orig.apply(this, arguments); }
      if (S.offKilled) reweld();
      const l0 = S.live;
      if (scene && scene.isScene) hookScene(scene); else { try { preDraw(null); } catch (e) { console.error('WELD:', e); killAll('error'); } }
      try { return orig.apply(this, arguments); } finally { S.live = l0; }
    };
  }
  function dropTwins() {
    unhookAll();
    for (const t of S.geos.values()) try { t.twin.dispose(); } catch (e) {}
    S.spaces = new Map(); S.geos = new Map(); S.skip = new WeakSet(); S.scanned = -1;
  }
  function reweld() { S.offKilled = false; if (S.dmg) return; dropTwins(); S.st = freshStats(); }
  // the flown model: its group, and { damaged() } - the first damage event (read once a frame, frame())
  function attach(grp, opts) {
    if (S.grp === grp && grp) return;
    dropTwins();
    S.grp = grp || null; S.opts = opts || {}; S.dmg = false; S.dmgFid = -1; S.offKilled = false; S.st = freshStats();
  }
  function detach() { attach(null, null); }
  // ONCE A FRAME (app.js, after poseModel): the damage read; the frame's copy costs rolled into the ring (stats())
  function frame() {
    S.fid++;
    const c = S.st.cur;
    if (c.copies || c.switched) { S.st.ring.push([c.copyMs, c.verifyMs, c.bytes]); if (S.st.ring.length > 240) S.st.ring.shift(); }
    S.st.copyMs += c.copyMs; S.st.verifyMs += c.verifyMs; S.st.copyBytes += c.bytes; S.st.frames++;
    if (c.switchBytes > S.st.switchMaxBytes) S.st.switchMaxBytes = c.switchBytes;
    if (c.switched > S.st.switchMaxN) S.st.switchMaxN = c.switched;
    S.st.cur = freshCur();
    if (!S.grp || S.dmg || !S.opts || typeof S.opts.damaged !== 'function') return;
    let d = false; try { d = !!S.opts.damaged(); } catch (e) {}
    if (d) { S.dmg = true; S.dmgFid = S.fid; }
  }
  const q = (L, p) => { if (!L.length) return 0; const s = L.slice().sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
  function stats() {
    const s = S.st, R = s.ring, r3 = x => Math.round(x * 1000) / 1000;
    return { on: on(), attached: !!S.grp, damaged: S.dmg, spaces: s.spaces, soupV: s.soupV, twinV: s.twinV,
      ratio: s.soupV ? r3(s.twinV / s.soupV) : null, twinMB: r3(s.twinBytes / 1048576), mapMB: r3(s.mapBytes / 1048576), heapAddMB: r3((s.twinBytes + s.mapBytes) / 1048576), soupMB: r3(s.soupBytes / 1048576), weldMs: r3(s.weldMs),
      frames: s.frames, copyMsMed: r3(q(R.map(x => x[0]), 0.5)), copyMsP95: r3(q(R.map(x => x[0]), 0.95)), copyMsMax: r3(q(R.map(x => x[0]), 1)),
      verifyMsMed: r3(q(R.map(x => x[1]), 0.5)), verifyMsP95: r3(q(R.map(x => x[1]), 0.95)), verifyMsMax: r3(q(R.map(x => x[1]), 1)),
      copyKBMed: r3(q(R.map(x => x[2]), 0.5) / 1024), copyKBMax: r3(q(R.map(x => x[2]), 1) / 1024), checked: s.checked, mismatches: s.mismatches, reslots: s.reslots, reslotMs: r3(s.reslotMs),
      switchMaxMB: r3(Math.max(s.switchMaxBytes, s.cur.switchBytes) / 1048576), switchMaxN: Math.max(s.switchMaxN, s.cur.switched), switchedAfterDmg: s.switchedAfterDmg, switchedMBAfterDmg: r3(s.switchedBytesAfterDmg / 1048576),
      killed: s.killed.slice(0, 20), verifyAll: verifyAll() };
  }
  // the proof's read (a rig's, never the game's): every live twin against its soup, every vertex, every attribute, every
  // index entry - { geos, verts, bad, first }
  function proof() {
    const out = { geos: 0, verts: 0, bad: 0, first: null };
    for (const t of S.geos.values()) {
      const sp = t.sp; if (sp.dead) continue; out.geos++;
      for (const k in t.soup.attributes) { const a = t.soup.attributes[k], rec = sp.attrs.get(a);
        if (!rec || rec.ver !== a.version || rec.arr !== a.array) continue;   // (not copied yet: the next render copies it)
        const b = verify(intView(a.array), rec.tv, rec.k, sp.W, 0, sp.nS, 1, 0); out.verts += sp.nS;
        if (b >= 0) { out.bad++; if (!out.first) out.first = { geo: sp.name, attr: k, v: b }; } }
      const I = t.soup.index, ir = sp.idx.get(I || t.soup);
      if (ir && (!I || (ir.ver === I.version && ir.arr === I.array))) { const b = verifyIndex(ir.T.array, I ? I.array : null, sp.W, 0, ir.n); if (b >= 0) { out.bad++; if (!out.first) out.first = { geo: sp.name, attr: 'index', i: b }; } }
    }
    return out;
  }
  const noWeld = g => { if (g) S.noWeld.add(g); };
  G.WELD_DRAW = Object.assign({ install, attach, detach, frame, stats, proof, geoOf, drawnOf, noWeld, live: () => S.live > 0 }, CORE);
  G.FLYDIY_WELD_STATS = stats;
})();
