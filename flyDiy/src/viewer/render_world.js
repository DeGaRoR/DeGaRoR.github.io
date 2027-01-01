// ================= world rendering (shared generator) =================
// Golden hour: low sun aft-right, warm haze, long shadows.
// Builds every static scene element from the shared `world` object and
// returns { worldUpdate(cg) } — per-frame sun-frustum follow + cloud drift.
// Airfield decals are scaled to the CURRENT 1100 m runway (centre x=-520,
// thresholds +20/-1060); the physics flat pad is x in [-1180, 130].
//
// G680 (A4-FREEZE, the 2026-09-26 playtest: "no freezing ever"): THE BUILD IS A GENERATOR. The world step was ONE
// main-thread task (4.6 s warm with Jolene's premises; 15-18 s before G591), long enough for Chrome's "page
// unresponsive". buildWorldSceneSteps yields between its stages, the premises' rebuild yields between its own
// (render_premises rebuildSteps), and the roll-out screen's 'world' step (app.js) runs it a slice per task;
// every `yield` is at the function's top level, so the closure is the same one the synchronous build made.
// buildWorldScene runs it to the end in one call - the harness, the rigs and a page without the screen.
// THE TRAP A SLICE OPENS: a promise settled before the build (the tree payload, loaded since the garage boot)
// resolves its .then at the first yield, when the declarations below it are still in their TDZ (G570's
// PREM_NEAR). Such callbacks go through afterBuild(), which holds them until the generator has returned (after the
// build, where the synchronous build ran them) and runs each in a task of its own.
function buildWorldScene(scene, world, renderer, camera, shedDims) {
  const g = buildWorldSceneSteps(scene, world, renderer, camera, shedDims);
  for (;;) { const r = g.next(); if (r.done) return r.value; }
}
// ROCK-STUDY R1: THE ROCK'S TERRAIN BIAS (splat_ground sTrExpo reads it in the tint's alpha). The exposure wants the
// ground's convexity (a ridge is bare) and its drainage (a valley line holds soil): both from the hydrology's own 1024^2
// heights (world.hydro.grids.H, ~38 m; its accumulation is all 1 in the island's 'map' mode, so the drainage is the 300 m
// CONCAVITY - a valley is a concave line), two box blurs: the 76 m Laplacian (convex +) and the 300 m concavity, each over its
// land std; bias = 0.20 x clamp(0.45 z_convex) - 0.35 x smoothstep(0.6, 1.6, z_valley), stored as (bias + 0.6) / 0.8, bilinear
// onto the tint's grid (W2 x H2 cells of cs metres from gx0, gz0). Self-contained: its source text is the worker's.
function ROCK_BIAS(Hf, sea, N, hx0, hz0, hdx, hdz, gx0, gz0, cs, W2, H2) {
  const n = N * N;
  const box = (src, r) => { const tmp = new Float32Array(n), out = new Float32Array(n), w = 2 * r + 1;
    for (let y = 0; y < N; y++) { let acc = 0; const o = y * N;
      for (let k = -r; k <= r; k++) acc += src[o + Math.min(N - 1, Math.max(0, k))];
      for (let x = 0; x < N; x++) { tmp[o + x] = acc / w; acc += src[o + Math.min(N - 1, x + r + 1)] - src[o + Math.max(0, x - r)]; } }
    for (let x = 0; x < N; x++) { let acc = 0;
      for (let k = -r; k <= r; k++) acc += tmp[Math.min(N - 1, Math.max(0, k)) * N + x];
      for (let y = 0; y < N; y++) { out[y * N + x] = acc / w; acc += tmp[Math.min(N - 1, y + r + 1) * N + x] - tmp[Math.max(0, y - r) * N + x]; } }
    return out; };
  const b2 = box(Hf, 2), b8 = box(box(Hf, 4), 4);
  let sL = 0, sC = 0, m = 0;
  for (let k = 0; k < n; k += 7) { if (sea && sea[k]) continue; const l = Hf[k] - b2[k], c = b8[k] - Hf[k]; sL += l * l; sC += c * c; m++; }
  const zL = 1 / Math.max(1e-3, Math.sqrt(sL / Math.max(1, m))), zC = 1 / Math.max(1e-3, Math.sqrt(sC / Math.max(1, m)));
  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const B = new Float32Array(n);
  for (let k = 0; k < n; k++) B[k] = 0.20 * Math.min(1, Math.max(-1, (Hf[k] - b2[k]) * zL * 0.45)) - 0.35 * ss(0.6, 1.6, (b8[k] - Hf[k]) * zC);
  const out = new Uint8Array(W2 * H2);
  for (let j = 0; j < H2; j++) { const fz = (gz0 + (j + 0.5) * cs - hz0) / hdz - 0.5, z0 = Math.max(0, Math.min(N - 2, Math.floor(fz))), v = Math.min(1, Math.max(0, fz - z0));
    for (let i = 0; i < W2; i++) { const fx = (gx0 + (i + 0.5) * cs - hx0) / hdx - 0.5, x0 = Math.max(0, Math.min(N - 2, Math.floor(fx))), u = Math.min(1, Math.max(0, fx - x0)), k = z0 * N + x0;
      const b = (B[k] * (1 - u) + B[k + 1] * u) * (1 - v) + (B[k + N] * (1 - u) + B[k + N + 1] * u) * v;
      out[j * W2 + i] = Math.round(Math.min(1, Math.max(0, (b + 0.6) / 0.8)) * 255); } }
  return out;
}
// the job: { done, out, onDone } - the worker fills it and calls onDone (the tint's late write); ROCK_STATS { biasWorkerMs (inside
// the worker), biasMainMs (the post here + the copy back), biasWorker: true }. null = no worker (the step makes it on the main thread)
function rockBiasStart(world, BUD) {
  try { if (!/[?&]rocks=1(?:&|$)/.test(location.search)) return null; } catch (e) {}   // ROCKS DORMANT (the user, 21 Nov): ?rocks=1 wakes them
  if (typeof Worker === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) return null;
  const I = world.island, g = world.hydro && world.hydro.grids;
  if (!I || !I.albedo || !I.grid || !I.tint || !g || !g.H || !g.N) return null;
  const IG = I.grid, half = !!(BUD && BUD.islandHalf), W2 = half ? Math.ceil(IG.w / 2) : IG.w, H2 = half ? Math.ceil(IG.h / 2) : IG.h;
  const t0 = performance.now(), job = { done: false, out: null };
  try {
    const hasCore = typeof ROCK_RING_CORE_SRC !== 'undefined';
    const src = (hasCore ? ROCK_RING_CORE_SRC + '\n' : '') + 'const ROCK_BIAS = ' + ROCK_BIAS.toString() + ';\nonmessage = e => { const a = e.data, t = performance.now();\n' +
      '  const flow = (typeof ROCK_RING_CORE !== "undefined") ? ROCK_RING_CORE.flowGrid(a.H, a.N, a.hdx * a.hdx / 25) : null;\n' +
      // (17 Nov: THE MAP CARRIES THE MACRO - v1's exposure field over the island, rock_ring_core bakeIsland, in the bias's byte)
      '  const out = (flow && a.TT && ROCK_RING_CORE.bakeIsland) ? ROCK_RING_CORE.bakeIsland({ H: a.H, N: a.N, hx0: a.hx0, hz0: a.hz0, hdx: a.hdx, flow, TT: a.TT, ND: a.ND, IGw: a.IGw, IGh: a.IGh, IGx0: a.IGx0, IGz0: a.IGz0, IGcell: a.IGcell, gx0: a.gx0, gz0: a.gz0, cs: a.cs, W2: a.W2, H2: a.H2 }) : new Uint8Array(a.W2 * a.H2);\n' +
      '  postMessage({ out, flow, ms: performance.now() - t }, [out.buffer].concat(flow ? [flow.buffer] : [])); };';
    const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' })), w = new Worker(url, { name: 'terrain / rock bias / island bake' });
    const fail = why => { console.warn('rock bias worker: ' + why + ' - made on the main thread'); job.done = true; job.out = null; try { w.terminate(); } catch (e) {} URL.revokeObjectURL(url); if (job.onDone) job.onDone(); };
    w.onmessage = e => { const t1 = performance.now(); job.out = e.data.out; job.flow = e.data.flow ? { g: e.data.flow, N: g.N, x0: g.x0, z0: g.z0, dx: g.dx } : null; job.done = true; w.terminate(); URL.revokeObjectURL(url);
      if (typeof window !== 'undefined') window.ROCK_STATS = Object.assign(window.ROCK_STATS || {}, { biasWorker: true, biasWorkerMs: Math.round(e.data.ms), biasWallMs: Math.round(t1 - t0), biasMainMs: Math.round(job.postMs + (performance.now() - t1)), biasGrid: g.N, tint: [W2, H2] });
      if (job.onDone) job.onDone(); };
    w.onerror = e => fail(e && e.message || 'error');
    const H = Float32Array.from(g.H), sea = g.sea ? Uint8Array.from(g.sea) : null;
    const TT = I.ttype ? Uint8Array.from(I.ttype) : null, ND = I.ndvi ? Uint8Array.from(I.ndvi) : null;   // (the bake's: the 10 m type and NDVI)
    w.postMessage({ H, sea, N: g.N, hx0: g.x0, hz0: g.z0, hdx: g.dx, hdz: g.dz, gx0: IG.x0, gz0: IG.z0, cs: IG.cell * (half ? 2 : 1), W2, H2, TT, ND, IGw: IG.w, IGh: IG.h, IGx0: IG.x0, IGz0: IG.z0, IGcell: IG.cell },
      [H.buffer].concat(sea ? [sea.buffer] : [], TT ? [TT.buffer] : [], ND ? [ND.buffer] : []));
    job.postMs = performance.now() - t0;
  } catch (e) { console.warn('rock bias worker: ' + (e && e.message || e)); return null; }
  return job;
}
function* buildWorldSceneSteps(scene, world, renderer, camera, shedDims) {
  if (typeof FIELD_VIEW !== 'undefined' && FIELD_VIEW.on(world)) return FIELD_VIEW.build(scene, world, renderer);   // WS-391: the phone's test field (render_field.js) - nothing below runs
  // PACK-WAIT (19 Dec, the user: "the pavement is not drawn ... not the first time it happens"): THE WORLD IS NOT LAID OUT BEFORE ITS CODE IS IN.
  // The log: render_premises.js asked for at 19.5 s and handed over at 96 s, behind a stuck connection; the world built at 78 s, with no
  // apron, no road, no town. The sliced build (the screen's, the garage-first one) sleeps on the pack's promise (build.js promote); 3 min at most
  for (const WP = typeof window !== 'undefined' ? window.FLYDIY_WORLDPACK : null, t0 = performance.now(); WP && !WP.done && window.FLYDIY_WORLD_ASYNC && performance.now() - t0 < 180000;) { window.FLYDIY_WORLD_WAIT = WP.p; yield 'its files'; }
  // G1230 (MEM-BUDGET): the build budget of the player's preset (gfx_settings.js BUDGETS) - what this build makes and
  // holds; null (a gate's stub, no GFX): everything at full
  const BUD = (typeof window !== 'undefined' && window.GFX && typeof window.GFX.budget === 'function') ? window.GFX.budget() : null;
  const BUILT = { done: false, q: [], errs: [] };   // errs (WS-152): what a held callback threw - the warn alone hid the cover block's rockSync for two weeks
  // ROCK-STUDY R1: the rock's terrain bias, in a worker from here (the 'island ground' step waits for it): null = made on the
  // main thread there (no Worker), or not at all (?rocks=0, no island, no hydrology)
  const rockBiasJob = rockBiasStart(world, BUD);
  // (PERF-WORLDBUILD, 24 Nov 2026: a callback may hand back a promise - the trees' early upload before the replant - and
  //  what comes after it waits for it, in the queue below and here once the build is done: the order of the callbacks stays)
  const afterBuild = fn => {
    if (!BUILT.done) { BUILT.q.push(fn); return; }
    if (BUILT.wait) { BUILT.wait.then(() => afterBuild(fn)); return; }
    const r = fn();
    if (r && typeof r.then === 'function') { const clear = () => { BUILT.wait = null; }; BUILT.wait = r.then(clear, clear); }
  };
  // (12 Nov, FIT-PROCEDURE: under r186's MANAGED colour, Color(hex) already decodes sRGB - the second conversion drew
  // every world colour twice decoded; convert only when management is off, the 'as authored' step: once in either mode)
  const C = h => { const c = new THREE.Color(h); return THREE.ColorManagement && THREE.ColorManagement.enabled ? c : c.convertSRGBToLinear(); };
  const HAZE = 0xe8bd8d, SUNC = 0xffd39a;
  const SUN = new THREE.Vector3(0.80, 0.185, 0.57).normalize();
  let TREE_SOFT_U = null;   // (set where the impostors' uniforms are made)
  const L1_OFF = typeof location !== 'undefined' && /[?&]l1tree=0/.test(location.search);   // LOOK-1 step 3's A/B: the forest as it was before it
  // THE DAY'S SUN (SKY S2, 2026-09-14). `SUN` is what every SHADOW pass reads
  // (the follow, the far cascade, the impostor depth) and it is held 2 deg
  // above the horizon so agl / SUN.y never blows up at sunset; `SUN_SKY` is
  // the true direction, which is what the dome draws the disc at. Both are
  // written from world.day in dayApply() unless the rig is set to manual.
  const SUN_SKY = SUN.clone();
  const KEY_SKY = SUN.clone();   // G2600: the key's true direction - the sun's by day, the moon's when the moon is the key
  let miniCanvas = null;              // W13 minimap underlay, baked with the outer ring
  let minimapBox = null;              // ...and WHERE it is: { x0, z0, size } in world metres.
                                      // An ISLAND's bounds are its own square - not centred on
                                      // the origin, not 24 km wide - and the map drew the picture
                                      // at a hard-coded +-12000 either way, so on Jolene the
                                      // underlay and the markers were in two different frames
                                      // (G498.2). Set where the canvas is, from the same numbers.
  let islandTexFull = null;           // PERF-MEM (?mem=albedo): the island's baked albedo, made when a material without the ground's hook asks
  let outerTexShared = null;          // W13.2: outer-ring texture, reused by strip patches
  let innerPatchShared = null;        // G386: the inner ring's material and uv law, for the premises' patch
  let outerMatShared = null;          // G398.3: the outer ring's material (its canopy tint), for a premises' patch beyond the inner ring
  let outerUVShared = null;           // G527: ...and its uv law (an island's grid, not the analytic world's square), for the same patch
  let groundApi = { on: () => false, get: () => ({}), set: () => ({}), modes: () => [], warm: () => [] };   // G400: the island's live ground stack (set in the terrain block)
  const groundGeos = [];              // G387: the ring geometries, so a live premises edit can re-sample them
  let fineRing = null;                // TERRAIN FOLLOW-UP 2: the disc of fine tiles round the eye (its update, its clear)
  let groundTier = null;              // G2115 (TERRAIN-MATCH): the 1 m contact tier under the aeroplane (ground_tier.js; its update, its state)
  // G2115: THE LAYER UNDER THE CONTACT TIER sinks its vertices inside it by one of these (the ground hook's uTier: x, z,
  // half - cell, drop; z 0 = off) - the premises patch's materials take .patch (render_premises opts.tierU), the fine tiles
  // .fine; every other ground program keeps the hook's own (off): the ring discards inside the fine disc, and the far
  // terrain's leaves (5-80 m) must never be dragged
  const TIER_U = { patch: { value: new THREE.Vector4(0, 0, 0, 0) }, fine: { value: new THREE.Vector4(0, 0, 0, 0) } };
  let ringLod = null;                // PERF 2026-09-23: the inner ring drawn in chunks by distance (its update, its rebuild, its stats)
  let farLod = null;                  // PERF 2026-09-23: the island's far terrain, cut to the eye (its update, its dials, its stats)
  // G3100's ground box, HERE (CABIN-PAD, 21 Oct): declared further down it sat in its TDZ when the premises block - inline in this
  // build - ran 'premises ground': refreshGroundSteps threw at its first line on every boot since 13 Oct, the catch printed "the
  // record did not render", and the ring's sink under the patch, the fine ring's clear, the ring's rebuild and the far tier's
  // resink never ran (the far tier kept the raw DEM over every remote cut: the cabin's field shed buried to the eaves). G570's trap
  const GBOX = { on: !(typeof location !== 'undefined' && /[?&]groundbox=0(&|$)/.test(location.search || '')), adj: new WeakMap(), last: null };   // ?groundbox=0: the whole ring's normals, as before
  let farSinkOn = false;              // G527: the far terrain sinks under a premises' patch once the patch stands (farLod.resink; premisesR is not declared yet when the first cut is built)
  let rockMap = null, groundU = null, rockMapWhy = 'not reached'; // the rocks' far tier (rock_map.js); the island ground uniforms, hoisted for it
  let cliffs = null;                  // the photoscanned cliff faces (cliffs.js)
  let repaintStrips = () => {};       // v8: the premises' strip decals stood again after a live edit
  let detailApply = null;             // W13.2: close-range grain hook for patch materials
  // THE RUNWAY KIT'S SOCKS (WS-138; rwy_kit.js). Step 2: THE NEW SOCK - a 6 m galvanised mast on its pad, a steel ring on a
  // swivelling yoke, a 3.6 m five-band fabric whose SHAPE is the wind's (rwy_kit sockShape: the bands that fill, the droop,
  // the swing, the ripple), weathered on a procedural sheet. Drawn by FOUR pools for the whole island: the masts and the
  // fabrics (with their ring) that can reach the sun's map (near: they cast, their sphere is theirs alone) and the rest (far:
  // no shadow) - a sock moves between them as the sun's map moves (kitSockFrame, every third frame). A fabric is written only
  // when its shape changed (a paused frame, a calm day: nothing).
  const KIT = (typeof RWY_KIT !== 'undefined') ? RWY_KIT : null;
  const v3a = v => [v.x, v.y, v.z];   // (the headless world test's stubs carry no toArray)
  const socks = [];                   // every windsock: { key, foot: [x, y, z], ring: [x, y, z], st (its state), far, stripId }
  const KSOCK = { n: 0, far: 0, near: 0, flips: 0, margin: 40, half: 0, wind: [0, 0, 0], t: 0, nearR: 400,   // nearR: written every frame within it (m)
    on: !(typeof window !== 'undefined' && (window.FLYDIY_KITSOCK === false || /[?&]kitsock=0(?:&|$)/.test((typeof location !== 'undefined' && location.search) || ''))) };
  let sockKit = null;                 // { mastNear, mastFar, fabNear, fabFar, fabMat, mastMat } made with the first sock
  function sockKitMake() {
    if (sockKit || !KIT) return sockKit;
    const sheet = KIT.sockSheet(typeof document !== 'undefined' ? document : null);
    const tex = sheet && THREE.CanvasTexture ? new THREE.CanvasTexture(sheet) : null;
    if (tex) { if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; }
    const fabMat = worldLambert({ map: tex, side: THREE.DoubleSide, userData: { progOwner: 'world / runway kit / windsock fabric' } });
    const mastMat = worldLambert({ color: C(KIT.SOCK2.mast) });
    const mastGeo = KIT.mastGeometry(THREE), fabGeo = KIT.fabricGeometry(THREE);
    const P = (geo, mat, name, cast, writer) => { const q = KIT.pool(THREE, geo, mat, { name, writer, sphereShown: true, slack: 6 }); q.mesh.castShadow = cast; scene.add(q.mesh); return q; };
    const fw = (sl, pos, nor, o) => KIT.fabricWrite(sl.data, KSOCK.t, pos, nor, o);
    sockKit = { mastNear: P(mastGeo, mastMat, 'kit:sock masts (near)', true), mastFar: P(mastGeo, mastMat, 'kit:sock masts', false),
      fabNear: P(fabGeo, fabMat, 'kit:sock fabrics (near)', true, fw), fabFar: P(fabGeo, fabMat, 'kit:sock fabrics', false, fw), fabMat, mastMat, tex };
    return sockKit;
  }
  // a sock stood at its mast's foot; -> the record
  function kitSock(foot, stripId, yaw0) {
    const K = sockKitMake(), S = KIT.SOCK2, rec = { key: 'sock' + (KSOCK.n++), kitSockRec: true, foot: foot.slice(), stripId: stripId || null, far: false };   // (kitSockRec: a strip's stood list knows it - unstandStrip takes its slots away)
    rec.st = KIT.sockState([foot[0], foot[1] + S.mastH, foot[2]], yaw0 || 0);
    rec.ring = rec.st.ring;
    rec.pole = [foot[0], foot[1] + 5.5, foot[2]];   // (the climate samples the wind 1 m over it - the air the old sock read)
    K.mastNear.add(rec.key, foot, null, 1, false); K.mastFar.add(rec.key, foot, null, 1, true);
    K.fabNear.add(rec.key, rec.ring, null, 1, false, rec.st); K.fabFar.add(rec.key, rec.ring, null, 1, true, rec.st);
    socks.push(rec);
    return rec;
  }
  function kitSockGone(rec) {
    const k = socks.indexOf(rec); if (k >= 0) socks.splice(k, 1);
    if (sockKit) for (const q of [sockKit.mastNear, sockKit.mastFar, sockKit.fabNear, sockKit.fabFar]) q.remove(rec.key);
  }
  function kitSockFlush() { if (sockKit) for (const q of [sockKit.mastNear, sockKit.mastFar, sockKit.fabNear, sockKit.fabFar]) q.flush(); }
  // near or far: the sock's sphere (its mast and its fabric at full reach) against the far map's box (see step 1's note)
  const _kd = [0, 0, 0];
  // the far map's box as a cylinder of radius half x sqrt 2 about the light's axis (a superset at any roll), 20..1500 m along it
  function sunMapReach(cx, cy, cz, r, half) {
    const tg = sun.target.position, sp = sun.position;
    let lx = tg.x - sp.x, ly = tg.y - sp.y, lz = tg.z - sp.z; const ll = Math.hypot(lx, ly, lz) || 1; lx /= ll; ly /= ll; lz /= ll;
    const dx = cx - sp.x, dy = cy - sp.y, dz = cz - sp.z, along = dx * lx + dy * ly + dz * lz;
    if (along < sun.shadow.camera.near - r || along > sun.shadow.camera.far + r) return false;
    return Math.hypot(dx - along * lx, dy - along * ly, dz - along * lz) <= half * Math.SQRT2 + r;
  }
  function kitSockNear(rec, half, mapOn) {
    if (!KSOCK.on) return true;
    if (!mapOn) return false;
    const tg = sun.target.position, sp = sun.position;
    let lx = tg.x - sp.x, ly = tg.y - sp.y, lz = tg.z - sp.z; const ll = Math.hypot(lx, ly, lz) || 1; lx /= ll; ly /= ll; lz /= ll;
    const S = KIT.SOCK2, r = S.mastH / 2 + S.len + S.yoke + KSOCK.margin;
    _kd[0] = rec.foot[0] - sp.x; _kd[1] = rec.foot[1] + S.mastH / 2 - sp.y; _kd[2] = rec.foot[2] - sp.z;
    const along = _kd[0] * lx + _kd[1] * ly + _kd[2] * lz;
    if (along < sun.shadow.camera.near - r || along > sun.shadow.camera.far + r) return false;
    const px = _kd[0] - along * lx, py = _kd[1] - along * ly, pz = _kd[2] - along * lz;
    return Math.hypot(px, py, pz) <= half * Math.SQRT2 + r;
  }
  function kitSockSet(rec, far) {
    if (rec.far === far) return;
    rec.far = far; KSOCK.flips++;
    const K = sockKit; if (!K) return;
    K.mastNear.hide(rec.key, far); K.mastFar.hide(rec.key, !far);
    K.fabNear.hide(rec.key, far); K.fabFar.hide(rec.key, !far);
  }
  let kitSockN = 0;
  function kitSockFrame(half, force) {
    if (!KIT || (!force && (kitSockN++ % 3))) return;
    const mapOn = !!(renderer && renderer.shadowMap && renderer.shadowMap.enabled && sun.castShadow);
    if (half > 0) KSOCK.half = half;
    let nf = 0;
    for (const s of socks) { const far = !kitSockNear(s, KSOCK.half || 540, mapOn); kitSockSet(s, far); if (far) nf++; }
    KSOCK.far = nf; KSOCK.near = socks.length - nf;
    kitSockFlush();
    kitStaticFrame(KSOCK.half || 540, mapOn);   // (WS-138 step 3: the static pieces' and the aids' turn)
  }
  // W13 + WS-138: a windsock in its wind - the heading swings to it (rwy_kit sockStep), the fabric takes the shape the wind
  // gives (sockShape, written by the fabric pools' writer) - only when something moved: the heading, the wind, or the clock
  // with a wind to ripple the fabric. ONE law, two callers (setWindVis: the boot's single vector; sockFrame: K4's field).
  function aimSock(s, wx, wz) {
    const st = s.st, y0 = st.yaw, V0 = st.V, g0 = st.gust;
    KIT.sockStep(st, wx, wz, KSOCK.t);
    const moved = st.yaw !== y0 || st.V !== V0 || st.gust !== g0 || (st.V > 0 && st.tw !== KSOCK.t);
    if (!moved && st.tw != null) return;
    st.tw = KSOCK.t;
    const ring = KIT.sockRing(st);
    if (sockKit) { sockKit.fabNear.touch(s.key, ring); sockKit.fabFar.touch(s.key, ring); }
  }

  // THE RUNWAY LIGHTS (G443, the user: "do the runway edge lights too"; G417's owed). Every land
  // strip carries its lights as GEOMETRY - white lenses down both edges every 60 m, green ones
  // across each threshold - and the day says whether they glow: on from two degrees of sun down
  // through the horizon (the premises lamps' fade), at a level judged at the day's exposure and
  // divided back through the night's schedule (the cockpit's kOut: (0.92 / exposure)^0.8), so a
  // lens reads as a lamp whatever the sky does. One material per colour, declared on the world's
  // switchboard as `runway` so GATE LIGHT's census can see them and the NIGHT strip can mute them.
  // G1066 (POLISH-1, the user: "floating black balls at runway intersections"): (a) WHERE - the places are the core's
  // (25_airfield.js runwayLightPoints): a light that falls ON pavement - another strip, a taxiway's throat, a turn pad,
  // an apron, a road (the premises' pavedNear, grass excepted) - is an INSET light: flush, its lens a 2.6 cm dome at the
  // surface (the same geometry squashed to RWY_INSET, its stem and base under the pavement), as a real crossing's and
  // turn pad's are; one that would stand within 3 m of a pavement's edge, off it, is left out. (b) THE DAY LOOK - an elevated light on its own frangible stem: a squat base can
  // on the ground, a thin stem, and the lens a pale glass globe (the white row warm clear, the threshold's pale green)
  // where it was a 9 cm near-black ball 35 cm up in the air. ONE merged geometry per colour per strip (the same two
  // draws a strip), vertex colours for the three parts and a 2-texel emissive MASK on the uv (the lens 1, the rest 0),
  // so only the lens glows at night. The night is as it was: the lens's centre where the ball's was, the growth about
  // it (a grown lens swallows its stem, the base sinks under the ground), and the body darkened with `on`
  // (runwayLightsApply: the material's colour white by day, ~0.015 at night - the old lens's near black). (b) and the
  // night are SUPERSEDED by G1415 below; (a), the places, stands.
  // G1415-G1419 (RUNWAY-LIGHTS, the user 2026-10-03: "the runway lights are naive. They're huge balls. Real things would
  // have a proper geometry, and a bulb with realistic lighting values ... inspired by real, old runway lights (they date
  // back WWII)"). THE FIXTURE is now modelled on the period's own: the RAF's Drem Mk II flarepath fitting (1940-: a 15 W
  // "pygmy" lamp in a WELL-GLASS fitting under a cast-iron cover, coloured filters, on a ground socket, the flarepath down
  // the runway edges) and the RAE "Glim lamp" (1937: a cylinder about 12 in tall, a glass dome on top, interchangeable
  // white / orange / red globes for flarepath / boundary / obstruction). It stands 36 cm: a cast-iron foot plate 22 cm
  // across, a short stem, the fitting's collar, a 13 cm well-glass (7 cm of glass showing), the cast cover over it; an
  // INSET light (on pavement, G1066's places) is a cast ring flush with the surface round a glass dome 2.5 cm proud. Both
  // fixtures are ONE geometry: the inset is stored MIRRORED 2 m under the elevated one (RWY_DEEP), and an inset instance
  // is the same geometry flipped in y and lifted - the inset comes up to the surface the right way out and the elevated
  // fitting goes 2 m under the ground inside out (back faces: culled), and the other way round for an elevated
  // instance. So a strip is ONE fixture draw for its edge and threshold rows, elevated and flush; the threshold's GREEN
  // GLASS is the instance colour (over the dark iron it is invisible, over the glass it is the glass). By day the lens
  // is glass (roughness 0.06 on a 2-texel roughness/metalness map) and the rest painted iron; nothing glows.
  // THE LIGHT is a separate POINTS layer, one vertex a light, one draw a strip, hidden by day: an
  // incandescent bulb at 2800 K (Planck x the CIE 1931 observer -> linear sRGB 1 : 0.445 : 0.117) behind its glass -
  // the edge clear (a 15 W lamp, ~9 cd), the threshold a 40 W lamp (the Drem funnel's rating) behind a signal-green
  // filter (26 % luminous transmission, the colour 0 : 1 : 0.26) - ~9 cd too, so the green row reads as bright as the
  // white one. Drawn as a light is SEEN, not as a ball: a sharp core whose width is the lens's own angular size, never
  // under ~1.5 px (a pixel or two far away), a modest halo (6 % of the peak, bloom-friendly); its brightness FALLS with
  // distance - Stevens' law for a point source (apparent brightness ~ illuminance^0.5, so ~ sqrt(I) / d) - rather than
  // the mesh growing; a core over the display's HDR ceiling widens instead (the flux kept). The aerial perspective and
  // the mist TRANSMIT it (never add their in-scatter: an additive sprite would carry a square of haze). Nothing per light
  // per frame on the CPU: the level and the target's height are two uniforms (runwayLightsApply / the layer's
  // onBeforeRender), the size and the fall-off the vertex shader's. Both meshes are frustum-culled again.
  // G1545-G1549 (RUNWAY-LIGHTS-2, the user 2026-10-04: "The new runway lights do look better" - warmer; shrouded, seen only
  // from the approach; a red end row if easy). (1) THE LAMP IS 2500 K (was 2800): the period's 15 W "pygmy" was a small
  // VACUUM lamp, which runs at ~2400-2600 K (a gas-filled one ~2800-3000 K), and Drem's flarepath was dimmed down besides
  // - Planck x the CIE 1931 observer (Wyman 2013) -> linear sRGB 1 : 0.381 : 0.068; the green filter (a Gaussian pass at
  // 505 nm, sigma 31 nm: the 26 % of G1415 at 2800 K, 23.6 % at 2500 K) recomputed through it. (2) SHROUDED: Drem's
  // flarepath lights were "so mounted as to be only visible to aircraft on the approach", "specially angled to be seen
  // only at the correct position" (the circuit flown round the outer circle until the flarepath came into view); the Glim
  // lamp's bakelite disc on top kept it dark from above ("effectively invisible above some 1,500 feet"); a Q-site's end
  // bars were "hooded red lights, only visible at low level". No period angle was found, so the cone is taken from those
  // two figures: ALONG THE RUNWAY AXIS within +-10 deg full, gone by +-35 deg (out of the final turn); UP TO 7 deg of
  // elevation full (a 3 deg approach and a 3.5 deg beam, a modern edge light's aim), gone by 14 deg (1,500 ft over Drem's
  // 2,000-yard circuit). An edge fitting is open both ways along the strip (the game lands either way and keeps no duty
  // runway); a threshold fitting's green faces OUT along the approach only. (3) THE RED END ROW: the same threshold row,
  // seen from the runway side - a second lobe a light, red (a long-pass filter, half at 610 nm: CIE x 0.697 y 0.303, 21 %
  // of the 2500 K lamp, 8 cd) facing IN, so the far end of the strip reads red to an aeroplane landing or taking off
  // toward it and its own threshold green behind it - the combined threshold / end fitting. No core change: the places
  // are G1066's, the second lobe one more vertex in the same layer. All of it in the glow's vertex shader (rwyAx: the
  // lobe's axis and whether it is two-way): one dot product and a height test; a shrouded-out light is clipped there.
  const RWY = { meshes: [], glows: [], fix: null, glow: null, tex: null, shown: false,
    U: { lvl: { value: 0 }, px: { value: 540 }, pre: { value: 1 } } };   // pre: G2620 the pre-exposure (the light x P, its shape in true units)      // the glow's level (the day's), the bound target's half-height (px)
  const RWY_DEEP = 2;                                   // the mirrored inset fixture's depth in the geometry (m)
  const RWY_LENS_Y = 0.265, RWY_INSET_Y = 0.015;        // the glow's centre over the ground: the well-glass's middle, the inset dome's
  const RWY_LENS_R = 0.067;                             // the well-glass's radius (the core's floor width close up)
  // the glass's colour by kind (the instance colour: the clear glass white, the threshold's green filter); the glow's
  // colour (linear, luminance 1) x sqrt(cd) / 3 (the edge's 9 cd = 1)
  const RWY_KIND = {
    edge: { glass: [1, 1, 1], light: [2.040, 0.778, 0.138], cd: 9 },
    thr:  { glass: [0.30, 0.95, 0.55], light: [0, 1.370, 0.282], cd: 9 },
    end:  { light: [4.442, 0, 0], cd: 8 },              // the threshold fitting's inward lobe (G1545): red, 4.704 x sqrt(8) / 3
  };
  // the shroud (G1545): full within RWY_CONE[0] deg of the lobe's axis, gone at [1]; full up to [2] deg of elevation, gone at [3]
  const RWY_CONE = [10, 35, 7, 14];
  const RWY_AID_BAND = 0.0009;   // WS-138: an approach aid's white / red transition (rad, ~3 arcmin - a real PAPI's)
  const rwyF = (f, a) => f(a * Math.PI / 180).toFixed(5);
  // the profiles, bottom to top along the outside: bands of [r, y] (m), smooth inside a band, a crease between bands;
  // part 0 the painted iron, 1 the glass (uv.x 0.25 / 0.75 on the roughness / metalness map)
  const RWY_ELEVATED = [
    [0, [[0.11, -0.02], [0.11, 0.015]]], [0, [[0.11, 0.015], [0.035, 0.03]]],                                     // the foot plate
    [0, [[0.035, 0.03], [0.022, 0.185]]],                                                                        // the cast stem, tapered
    [0, [[0.022, 0.185], [0.075, 0.2]]], [0, [[0.075, 0.2], [0.075, 0.226]]], [0, [[0.075, 0.226], [0.06, 0.228]]],   // the collar
    [1, [[0.06, 0.228], [0.067, 0.262], [0.064, 0.30]]],                                                         // the well-glass
    [0, [[0.064, 0.30], [0.074, 0.302]]], [0, [[0.074, 0.302], [0.076, 0.318]]], [0, [[0.076, 0.318], [0.05, 0.345], [0, 0.356]]],   // the cover
  ];
  const RWY_FLUSH = [
    [0, [[0.13, -0.03], [0.13, 0.008]]], [0, [[0.13, 0.008], [0.052, 0.008]]],                                   // the cast ring
    [1, [[0.052, 0.008], [0.044, 0.019], [0, 0.025]]],                                                           // the glass dome
  ];
  // a lathe of creased bands -> [pos, nor, uv, idx] arrays; `mirror` stores it flipped about y = -RWY_DEEP / 2
  // (y -> -(RWY_DEEP + y), the normal's y negated, the winding KEPT: inside out until the instance flips it back)
  function rwyLathe(bands, sides, mirror, out) {
    for (const [part, pts] of bands) {
      const v0 = out.pos.length / 3, n = pts.length;
      for (let i = 0; i < n; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
        let nr = b[1] - a[1], ny = -(b[0] - a[0]); const l = Math.hypot(nr, ny) || 1; nr /= l; ny /= l;
        for (let j = 0; j <= sides; j++) {
          const t = (j / sides) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), [r, y] = pts[i];
          out.pos.push(r * c, mirror ? -(RWY_DEEP + y) : y, -r * s);
          out.nor.push(nr * c, mirror ? -ny : ny, -nr * s);
          out.uv.push(part ? 0.75 : 0.25, 0.5);
        }
      }
      for (let i = 0; i < n - 1; i++) for (let j = 0; j < sides; j++) {
        const p = v0 + i * (sides + 1) + j, q = p + sides + 1;
        out.idx.push(p, p + 1, q + 1, p, q + 1, q);
      }
    }
    return out;
  }
  // the fixture: the elevated fitting about its foot, the flush one mirrored under it; one geometry for every strip
  function rwyFixtureGeo() {
    if (RWY.fix) return RWY.fix;
    const o = rwyLathe(RWY_ELEVATED, 8, false, { pos: [], nor: [], uv: [], idx: [] });
    rwyLathe(RWY_FLUSH, 6, true, o);
    const g = new THREE.BufferGeometry(), nv = o.pos.length / 3, col = new Float32Array(nv * 3);
    const iron = C(0x2e2d2b), glass = C(0x8d9a95);   // the glass over a dark interior: its reflection does the rest
    for (let i = 0; i < nv; i++) { const k = o.uv[i * 2] > 0.5 ? glass : iron; col[i * 3] = k.r; col[i * 3 + 1] = k.g; col[i * 3 + 2] = k.b; }
    g.setAttribute('position', new THREE.Float32BufferAttribute(o.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(o.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(o.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(o.idx);
    return (RWY.fix = g);
  }
  // the parts' surfaces on 2 texels (G roughness, B metalness): the painted iron 0.6 / 0, the glass 0.06 / 0
  function rwySurfTex() {
    if (RWY.tex || !THREE.DataTexture) return RWY.tex;
    const t = new THREE.DataTexture(new Uint8Array([0, 153, 0, 255, 0, 15, 0, 255]), 2, 1, THREE.RGBAFormat, THREE.UnsignedByteType);
    t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
    return (RWY.tex = t);
  }
  function rwyFixtureMat() {
    return RWY.fixMat || (RWY.fixMat = MATLIB.make(THREE, 'std', { color: C(0xffffff), vertexColors: true,
      roughness: 1, metalness: 1, roughnessMap: rwySurfTex(), metalnessMap: rwySurfTex() }, 'pavement / runway lights / fixtures'));
  }
  // THE GLOW: three's points program, its size and its shape taken over. The vertex colour is the light's (colour x
  // sqrt(cd) / 3); uRwyL the day's level, uRwyPx half the bound target's height in pixels; rwyAx the lobe's horizontal
  // axis (x, z: toward where the light is seen from) and 1 for a two-way (edge) fitting.
  const RWY_GLOW_VS = `
    vec3 rwE = cameraPosition - (modelMatrix * vec4(transformed, 1.0)).xyz;
    if (rwyAid.y > 0.5) {   // WS-138: an approach aid's lens (PAPI / APAPI / VASI): WHITE above its setting, RED below - the EYE's angle
      float rwEl = atan(rwE.y, max(length(rwE.xz), 1e-3));
      float rwK = smoothstep(rwyAid.x - ${RWY_AID_BAND.toFixed(5)}, rwyAid.x + ${RWY_AID_BAND.toFixed(5)}, rwEl);
      vColor.rgb = mix(vec3(dot(vColor.rgb, vec3(0.2126, 0.7152, 0.0722)) * ${(0.15 / 0.2126).toFixed(5)}, 0.0, 0.0), vColor.rgb, rwK);   // (.rgb: three r186's colour varying is a vec4 here - a vec3 swizzle either way)
    }
    vec2 rwA = normalize((modelMatrix * vec4(rwyAx.x, 0.0, rwyAx.y, 0.0)).xz);
    float rwC = dot(rwE.xz, rwA) / max(length(rwE.xz), 1e-3);
    if (rwyAx.z > 0.5) rwC = abs(rwC);                          // an edge fitting: open both ways along the strip
    if (rwyAx.z > 1.5) rwC = 1.0;                                 // (WS-138) the beacon: all round - its turn is its flash
    float rwF = smoothstep(${rwyF(Math.cos, RWY_CONE[1])}, ${rwyF(Math.cos, RWY_CONE[0])}, rwC)
      * (1.0 - smoothstep(${rwyF(Math.sin, RWY_CONE[2])}, ${rwyF(Math.sin, RWY_CONE[3])}, rwE.y / max(length(rwE), 1e-3)));   // the shroud: the approach's cone, dark from above
    float rwD = length(mvPosition.xyz);
    mvPosition.xyz *= max(0.0, 1.0 - 0.15 / max(rwD, 0.3));   // a hand toward the eye: the lens's own glass and cover do not hide its light
    gl_Position = projectionMatrix * mvPosition;
    float rwPx = uRwyPx * projectionMatrix[1][1];               // pixels per radian
    float rwMin = max(1.5, uRwyPx / 360.0);                     // the core's floor: 1.5 px at 1080 lines, the same angle above
    float rwB = uRwyL * 1000.0 / max(rwD, 1.0) * sqrt(rwF);     // Stevens: a point's brightness ~ sqrt(E) = sqrt(I) / d (sqrt(I) in the colour; the shroud's share of I)
    float rwW = rwMin * sqrt(max(1.0, rwB / 6.0));              // over the HDR ceiling (6) the core widens, its flux kept
    rwB = min(rwB, 6.0);
    rwW = max(rwW, 2.0 * ${RWY_LENS_R} / max(rwD, 0.1) * rwPx);   // never narrower than the lens itself
    gl_PointSize = min(64.0, max(9.0, rwW * 5.0));
    if (rwF <= 0.0) gl_Position = vec4(2.0, 2.0, 0.0, 1.0);    // shrouded out: the point clipped, no fragment drawn
    vRwy = vec3(rwB, rwW, gl_PointSize);`;
  const RWY_GLOW_FS = `
    float rwR = length(gl_PointCoord - 0.5) * vRwy.z, rwQ = rwR / vRwy.y;
    float rwS = exp(-2.7726 * rwQ * rwQ) + 0.06 / (1.0 + rwQ * rwQ) * (1.0 - smoothstep(0.3 * vRwy.z, 0.5 * vRwy.z, rwR));
    outgoingLight = diffuseColor.rgb * vRwy.x * rwS * uRwyP;`;   // G2620: x P - the level, the HDR ceiling and the core's width stay in true units
  // the haze TRANSMITS the light and adds nothing (mistApply is affine in the colour: T = m(1) - m(0))
  const RWY_GLOW_AP = `
    #ifdef USE_FOG
    if (uAtmoAP.z > 0.5) gl_FragColor.rgb *= apScaled(atmoAP()).a;
    { vec3 rwV = normalize((vec4(vAtmoV, 0.0) * viewMatrix).xyz); float rwL = length(vAtmoV);
      gl_FragColor.rgb *= max(mistApply(vec3(1.0), rwV, rwL, cameraPosition.y) - mistApply(vec3(0.0), rwV, rwL, cameraPosition.y), vec3(0.0)); }
    #endif
    #if defined( TONE_MAPPING )
    gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
    #endif`;
  // (WS-138: the uniforms are the MATERIAL's (userData.rwyU) - the approach aids' layer, drawn day and night at a level of its
  //  own, is a second material on the SAME program: one onBeforeCompile, one cache key)
  function rwyGlowCompile(sh) {
    const U = this.userData.rwyU;
    sh.uniforms.uRwyL = U.lvl; sh.uniforms.uRwyPx = U.px; sh.uniforms.uRwyP = U.pre;
    sh.vertexShader = sh.vertexShader.replace('void main() {', 'uniform float uRwyL, uRwyPx;\nattribute vec3 rwyAx;\nattribute vec2 rwyAid;\nvarying vec3 vRwy;\nvoid main() {')
      .replace('gl_PointSize = size;', RWY_GLOW_VS);
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'uniform float uRwyP;\nvarying vec3 vRwy;\nvoid main() {')
      .replace('outgoingLight = diffuseColor.rgb;', RWY_GLOW_FS)
      .replace('#include <tonemapping_fragment>', RWY_GLOW_AP);
  }
  function rwyGlowMat(U) {
    if (U && U !== RWY.U) {
      if (U.mat) return U.mat;
      const ap = !!(THREE.ShaderChunk && /atmoAP/.test(THREE.ShaderChunk.fog_pars_fragment || ''));
      const m = MATLIB.make(THREE, 'points', { size: 1, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false,
        fog: ap, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation }, 'pavement / runway lights / approach aids');
      m.userData.rwyU = U; m.onBeforeCompile = rwyGlowCompile;
      return (U.mat = m);
    }
    if (RWY.glow) return RWY.glow;
    const ap = !!(THREE.ShaderChunk && /atmoAP/.test(THREE.ShaderChunk.fog_pars_fragment || ''));   // the atmosphere's splice is in
    const m = MATLIB.make(THREE, 'points', { size: 1, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false,
      fog: ap, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation }, 'pavement / runway lights / glow points');
    m.userData.rwyU = RWY.U; m.onBeforeCompile = rwyGlowCompile;
    return (RWY.glow = m);
  }
  // the bound target's height, read as the layer draws (the scene's target is the resolve's: the canvas x its supersample
  // x the render scale); the uniform is shared, so a change marks the material for upload
  const rwyV2 = THREE.Vector2 ? new THREE.Vector2() : null;
  function rwyGlowBefore(r) {
    const t = r.getRenderTarget ? r.getRenderTarget() : null;
    const h = t ? t.height : (r.getDrawingBufferSize && rwyV2 ? r.getDrawingBufferSize(rwyV2).y : 1080);
    if (RWY.U.px.value !== h * 0.5) { RWY.U.px.value = h * 0.5; if (RWY.glow) RWY.glow.uniformsNeedUpdate = true; if (KSTAT.U.mat) KSTAT.U.mat.uniformsNeedUpdate = true; }
  }
  // one strip's lights: the edge rows and the threshold rows, elevated and flush, as ONE instanced fixture mesh and ONE
  // points layer (the two draws a strip the two colour meshes were); `keep` is the strip's own record of what it stood
  // (standStrip's) - the analytic HOME passes the identity. The layer's lobes (G1545): an edge light one two-way vertex
  // along the strip; a threshold light two - green facing out along its approach, red facing in (the end row)
  function standRunwayLights(a, keep) {
    const PO = world.premises && world.premises.overlay;
    const L = runwayLightPoints(a, world.aerodromes, PO && PO.pavedNear ? PO.pavedNear : null);   // G1066: none on another strip or a pavement
    const all = L.edge.map(p => [p, RWY_KIND.edge]).concat(L.thr.map(p => [p, RWY_KIND.thr]));
    if (!all.length) return;
    const im = new THREE.InstancedMesh(rwyFixtureGeo(), rwyFixtureMat(), all.length);
    const M = new THREE.Matrix4(), pv = new THREE.Vector3(), q = new THREE.Quaternion(), sv = new THREE.Vector3(1, 1, 1), tint = new THREE.Color();
    const pos = [], col = [], ax = [], ca = Math.cos(a.hdg), sa = Math.sin(a.hdg);
    const lobe = (x, y, z, c, dx, dz, two) => { pos.push(x, y, z); col.push(c[0], c[1], c[2]); ax.push(dx, dz, two); };
    // [x, ground y, z, flush]: an elevated fitting stands on its foot; a flush one is the geometry flipped and lifted
    const P = all.map(([[x, z, fl]]) => [x, world.terrainH(x, z), z, fl ? 1 : 0]);
    all.forEach(([, K], i) => {
      const [x, y, z, fl] = P[i];
      pv.set(x, fl ? y - RWY_DEEP : y, z); sv.set(1, fl ? -1 : 1, 1); M.compose(pv, q, sv); im.setMatrixAt(i, M);
      im.setColorAt(i, tint.setRGB(K.glass[0], K.glass[1], K.glass[2]));
      const ly = y + (fl ? RWY_INSET_Y : RWY_LENS_Y);
      if (K === RWY_KIND.edge) { lobe(x, ly, z, K.light, ca, sa, 1); return; }
      const o = (x - a.x) * ca + (z - a.z) * sa >= 0 ? 1 : -1;   // the end it marks: its approach lies beyond it (o x the axis)
      lobe(x, ly, z, K.light, o * ca, o * sa, 0); lobe(x, ly, z, RWY_KIND.end.light, -o * ca, -o * sa, 0);
    });
    im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.castShadow = false; im.receiveShadow = false;
    if (im.computeBoundingSphere) im.computeBoundingSphere();   // culled on the instances' own sphere (nothing grows any more)
    im.userData.rwyLight = 1; im.userData.pts = P; im.userData.cut = L.cut.length; im.userData.inset = L.inset.length;
    scene.add(keep(im)); RWY.meshes.push(im);
    const gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    gg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    gg.setAttribute('rwyAx', new THREE.Float32BufferAttribute(ax, 3));
    gg.setAttribute('rwyAid', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));   // (WS-138: a plain light - no aid; never left to a stale generic attribute)
    if (gg.computeBoundingSphere) gg.computeBoundingSphere();
    const glow = new THREE.Points(gg, rwyGlowMat());
    glow.onBeforeRender = rwyGlowBefore; glow.renderOrder = 4; glow.visible = !!RWY.shown;
    glow.userData.rwyLight = 1; glow.userData.rwyGlow = 1;
    scene.add(keep(glow)); RWY.glows.push(glow);
  }
  let fillUpdate = () => {};          // W13 woodland fill streamer (set in the tree block)
  // (WS-138 step 4) THE CLASS'S PIECES of a strip (25_airfield runwayKitOf: the record's `kit`, else its class - a record that
  // never says keeps today's lit strip): the edge markers of an UNLIT strip (cones, tyres, snow poles or boards, on the
  // edge lights' own places at their class's pitch - none on another strip or a pavement), the hold-position signs at the
  // two holds (a lit paved strip: red, its designators in white), the approach bars (five barrettes of five lamps, 60 m
  // apart out along each approach) and the aerodrome beacon's mast (white / green, a lit paved strip >= 2 km: Jolene AFB).
  // Their lamps are the runway lights' lobes (the night's layer, KSTAT.night - one points layer for the island, the lights'
  // own material); the beacon turns (kitBeaconFrame).
  const KIT_EDGE_EVERY = { cones: 60, tyres: 50, poles: 40, boards: 90 };
  const RWY_BAR = { n: 5, step: 60, lamps: 5, lampStep: 1, h: 0.6 };
  const RWY_BEACON = { off: 60, period: 5, flash: 0.35 };   // m off the strip's edge; s a turn (12 rpm), a flash's share of half a turn
  function standKitPieces(a, K, P, lobes) {
    const ca = Math.cos(a.hdg), sa = Math.sin(a.hdg), hw = a.wid / 2, yawAlong = Math.atan2(ca, sa);
    const along = (s, w) => [a.x + s * ca - w * sa, a.z + s * sa + w * ca];
    const night = [];
    if (!K.lights && KIT.PIECE[K.edge === 'cones' ? 'cone' : K.edge === 'tyres' ? 'tyre' : K.edge === 'poles' ? 'pole' : K.edge === 'boards' ? 'board' : '']) {
      const fn = KIT.PIECE[K.edge === 'cones' ? 'cone' : K.edge === 'tyres' ? 'tyre' : K.edge === 'poles' ? 'pole' : 'board'];
      const PO = world.premises && world.premises.overlay;
      const L = runwayLightPoints(a, world.aerodromes, PO && PO.pavedNear ? PO.pavedNear : null, { every: KIT_EDGE_EVERY[K.edge] || 60 });
      for (const p of L.edge.concat(L.thr)) { if (p[2]) continue; fn(P, [p[0], world.terrainH(p[0], p[1]), p[1], yawAlong]); }
    }
    if (K.signs) {
      const D = runwayDesignators(a), txt = D[0] + '-' + D[1];
      const hIn = siteRunway(a).holdIn;   // (the hold-short line, in from each end)
      for (const s of [-(a.len / 2 - hIn), a.len / 2 - hIn]) {
        const [x, z] = along(s, -(hw + 12));
        KIT.PIECE.sign(P, [x, world.terrainH(x, z), z, yawAlong + (s < 0 ? Math.PI : 0)], txt);
      }
    }
    if (K.approach) for (const e of [0, 1]) {
      const sg = e === 1 ? -1 : 1, ux = sg * ca, uz = sg * sa, tx = a.x - ux * a.len / 2, tz = a.z - uz * a.len / 2;
      for (let i = 1; i <= RWY_BAR.n; i++) {
        const d = i * RWY_BAR.step, x = tx - ux * d, z = tz - uz * d, y = world.terrainH(x, z);
        if (world.waterH && world.waterH(x, z) > y + 0.2) continue;   // (none in the sea)
        const yaw = Math.atan2(ux, uz);   // (the crossbar square to the approach)
        KIT.PIECE.bar(P, [x, y, z, yaw], RWY_BAR.h);
        for (let k = 0; k < RWY_BAR.lamps; k++) { const o = (k - (RWY_BAR.lamps - 1) / 2) * RWY_BAR.lampStep;
          night.push({ x: x - uz * o, y: y + RWY_BAR.h + 0.14, z: z + ux * o, c: RWY_KIND.edge.light, ax: [-ux, -uz], two: 0 }); }
      }
    }
    if (K.beacon) {
      const [x, z] = along(0, hw + RWY_BEACON.off), y = world.terrainH(x, z);
      KIT.PIECE.beacon(P, [x, y, z, 0]);
      KSTAT.beacon.set(a.id, [{ x, y: y + 9.62, z }]);
    }
    KSTAT.night.set(a.id, night); KSTAT.nightDirty = true;
  }
  // the night's lamps of the kit (the approach bars): one points layer for the island on the runway lights' own material,
  // shown and hidden with them (it is one of RWY.glows); the beacon's lamp a layer of its own, its colour turned on the clock
  function kitNightBuild() {
    if (!KSTAT.nightDirty) return;
    for (const p of [KSTAT.nightPts, KSTAT.beaconPts]) if (p) { scene.remove(p); p.geometry.dispose(); const k = RWY.glows.indexOf(p); if (k >= 0) RWY.glows.splice(k, 1); }
    KSTAT.nightPts = KSTAT.beaconPts = null;
    const mk = (L, name) => {
      if (!L.length || !THREE.Float32BufferAttribute) return null;
      const pos = [], col = [], ax = [];
      for (const q of L) { pos.push(q.x, q.y, q.z); col.push(q.c[0], q.c[1], q.c[2]); ax.push(q.ax[0], q.ax[1], q.two); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('rwyAx', new THREE.Float32BufferAttribute(ax, 3));
      g.setAttribute('rwyAid', new THREE.Float32BufferAttribute(new Float32Array(L.length * 2), 2));   // (plain lights)
      if (g.computeBoundingSphere) g.computeBoundingSphere();
      const p = new THREE.Points(g, rwyGlowMat()); p.onBeforeRender = rwyGlowBefore; p.renderOrder = 4; p.visible = !!RWY.shown; p.name = name;
      p.userData.rwyLight = 1; p.userData.rwyGlow = 1; scene.add(p); RWY.glows.push(p); return p;
    };
    const all = []; for (const id of [...KSTAT.night.keys()].sort()) for (const q of KSTAT.night.get(id)) all.push(q);
    KSTAT.nightPts = mk(all, 'kit:approach bars');
    // the beacon: a lobe seen all round (rwyAx.z 2: no axis - the turn is the flash)
    const bs = []; for (const id of [...KSTAT.beacon.keys()].sort()) for (const b of KSTAT.beacon.get(id)) bs.push({ x: b.x, y: b.y, z: b.z, c: [0, 0, 0], ax: [1, 0], two: 2 });
    KSTAT.beaconPts = mk(bs, 'kit:beacon');
    KSTAT.nightDirty = false; KSTAT.beaconPhase = -1;
  }
  // the beacon turns: a white flash then a green one, a turn every RWY_BEACON.period s (12 rpm) - its one vertex's colour
  // written when the phase changes (four writes a turn, at night only)
  const RWY_BEACON_C = { white: RWY_KIND.edge.light.map(v => v * 4), green: [0, 1.370 * 4, 0.282 * 4] };
  function kitBeaconFrame(t) {
    const p = KSTAT.beaconPts; if (!p || !p.visible) return;
    const f = (t / RWY_BEACON.period) % 1, half = f < 0.5 ? 0 : 1, lit = (f % 0.5) < RWY_BEACON.flash * 0.5;
    const ph = lit ? half + 1 : 0;
    if (ph === KSTAT.beaconPhase) return;
    KSTAT.beaconPhase = ph;
    const c = ph === 1 ? RWY_BEACON_C.white : ph === 2 ? RWY_BEACON_C.green : [0, 0, 0], A = p.geometry.attributes.color;
    for (let i = 0; i < A.count; i++) A.setXYZ(i, c[0], c[1], c[2]);
    A.needsUpdate = true;
  }
  // ---- THE RUNWAY KIT: THE STATIC PIECES AND THE APPROACH AIDS (WS-138 steps 3-4; rwy_kit.js, 25_airfield.js) ----------------
  // THE STATIC PIECES (the aids' housings, the cones, the tyres, the snow poles, the boards, the signs, the approach bars, the
  // beacon's mast) of every strip are built as arrays (rwy_kit kitPieces) and MERGED into TWO meshes for the island: the
  // strips whose kit can reach the sun's map (cast) and the rest (no shadow) - each an InstancedMesh of ONE instance wearing
  // the runway lights' own fixture material (vertex colours x the painted / glass surface map: the fixtures' program, no
  // new one). The merge is redone only when a strip is stood or taken away, or a strip crosses the sun map's reach.
  // THE APPROACH AIDS' LIGHTS (PAPI, APAPI, VASI - the record's `papi` at each end, on EVERY field that has one) are lobes of
  // the runway lights' glow program in ONE island-wide points layer of their own, drawn day and night (a PAPI is a day aid:
  // its own level, RWY_AID.dayScreen): each lens WHITE when the eye is above its setting, RED below - the eye's angle, in the
  // vertex shader (RWY_GLOW_VS rwyAid) - shrouded like the threshold's (one way, its approach).
  const RWY_AID = { cd: 2500, dayScreen: 3, lensY: 0.62, band: 0.0009, red: 0.15 };   // cd: the glow's sqrt(cd) / 3 law; dayScreen: a lens's core on screen at 1 km by day (exposed); band: the white/red transition (rad, ~3 arcmin); red: the red's share of the white's luminance
  const KSTAT = { parts: new Map(), near: new Set(), dirty: true, meshN: null, meshF: null, aids: new Map(), aidsDirty: true, aidsPts: null,
    U: { lvl: { value: 0 }, px: RWY.U.px, pre: RWY.U.pre }, stats: { rebuilds: 0, aidRebuilds: 0, flips: 0 },
    night: new Map(), beacon: new Map(), nightDirty: true, nightPts: null, beaconPts: null, beaconPhase: -1 };
  const kitStaticSet = (id, P) => { if (P && P.pos.length) KSTAT.parts.set(id, P); else KSTAT.parts.delete(id); KSTAT.near.delete(id); KSTAT.dirty = true; };
  const kitAidsSet = (id, L) => { if (L && L.length) KSTAT.aids.set(id, L); else KSTAT.aids.delete(id); KSTAT.aidsDirty = true; };
  function kitMergeMesh(ids, cast) {
    let nv = 0, ni = 0;
    for (const id of ids) { const P = KSTAT.parts.get(id); nv += P.pos.length / 3; ni += P.idx.length; }
    if (!nv || !THREE.BufferAttribute) return null;
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let v = 0, k = 0;
    for (const id of ids) { const P = KSTAT.parts.get(id);
      pos.set(P.pos, v * 3); nor.set(P.nor, v * 3); col.set(P.col, v * 3); uv.set(P.uv, v * 2);
      for (let i = 0; i < P.idx.length; i++) idx[k++] = P.idx[i] + v;
      v += P.pos.length / 3; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(new THREE.BufferAttribute(idx, 1)); if (g.computeBoundingSphere) g.computeBoundingSphere();
    const im = new THREE.InstancedMesh(g, rwyFixtureMat(), 1);
    im.setMatrixAt(0, new THREE.Matrix4()); if (im.setColorAt) im.setColorAt(0, new THREE.Color(1, 1, 1));
    im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
    if (im.computeBoundingSphere) im.computeBoundingSphere();
    im.castShadow = cast; im.receiveShadow = false; im.name = 'kit:static' + (cast ? ' (near)' : ''); im.userData.kitStatic = true;
    return im;
  }
  function kitStaticBuild() {
    if (!KSTAT.dirty) return;
    for (const m of [KSTAT.meshN, KSTAT.meshF]) if (m) { scene.remove(m); m.geometry.dispose(); if (m.dispose) m.dispose(); }
    const ids = [...KSTAT.parts.keys()].sort();
    KSTAT.meshN = kitMergeMesh(ids.filter(id => KSTAT.near.has(id)), true);
    KSTAT.meshF = kitMergeMesh(ids.filter(id => !KSTAT.near.has(id)), false);
    for (const m of [KSTAT.meshN, KSTAT.meshF]) if (m) scene.add(m);
    KSTAT.dirty = false; KSTAT.stats.rebuilds++;
  }
  // which strips' kits can reach the sun's map (the socks' test, on each strip's kit sphere) - with the socks, every third frame
  function kitStaticFrame(half, mapOn) {
    for (const [id, P] of KSTAT.parts) {
      const near = KSOCK.on && mapOn && sunMapReach(P.c[0], P.c[1], P.c[2], P.r + KSOCK.margin, half);
      if (near !== KSTAT.near.has(id)) { if (near) KSTAT.near.add(id); else KSTAT.near.delete(id); KSTAT.dirty = true; KSTAT.stats.flips++; }
    }
    kitStaticBuild(); kitAidsBuild(); kitNightBuild();
  }
  // the aids' layer: one points geometry for the island (position, colour = the white's light, rwyAx = the approach's axis,
  // one way; rwyAid = the lens's setting and 1)
  function kitAidsBuild() {
    if (!KSTAT.aidsDirty) return;
    const pos = [], col = [], ax = [], aid = [];
    for (const id of [...KSTAT.aids.keys()].sort()) for (const L of KSTAT.aids.get(id)) { pos.push(L.x, L.y, L.z); col.push(L.c[0], L.c[1], L.c[2]); ax.push(L.ax[0], L.ax[1], 0); aid.push(L.set, 1); }
    if (KSTAT.aidsPts) { scene.remove(KSTAT.aidsPts); KSTAT.aidsPts.geometry.dispose(); KSTAT.aidsPts = null; }
    if (pos.length && THREE.Float32BufferAttribute) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setAttribute('rwyAx', new THREE.Float32BufferAttribute(ax, 3)); g.setAttribute('rwyAid', new THREE.Float32BufferAttribute(aid, 2));
      if (g.computeBoundingSphere) g.computeBoundingSphere();
      const p = new THREE.Points(g, rwyGlowMat(KSTAT.U));
      p.onBeforeRender = rwyGlowBefore; p.renderOrder = 4; p.visible = KSTAT.U.lvl.value > 0; p.name = 'kit:approach aids'; p.userData.rwyAids = true;
      scene.add(p); KSTAT.aidsPts = p;
    }
    KSTAT.aidsDirty = false; KSTAT.stats.aidRebuilds++;
  }
  // an end's slope (deg): the record's kit.papiGs[e], else 3 deg - EVERY end (A0 1 Dec, the user's explicit expectation; the
  // pilot is aligned to 3 deg with its obstacle exceptions named, WS-153). Where the runway model asks more over an end (trees
  // or a ridge in the approach) the PAPI is NOT raised: those ends are listed for the user, and a record can set its own
  const RWY_AID_GS = 3;
  function aidGsOf(a, e) {
    const K = typeof runwayKitOf === 'function' ? runwayKitOf(a) : null, said = K && K.papiGs ? +K.papiGs[e] : NaN;
    return said > 0 ? said : RWY_AID_GS;
  }
  const RWY_AID_C = (() => { const L = RWY_KIND.edge.light, l = 0.2126 * L[0] + 0.7152 * L[1] + 0.0722 * L[2] || 1, k = Math.sqrt(RWY_AID.cd) / 3 / l; return [L[0] * k, L[1] * k, L[2] * k]; })();
  // one strip's kit stood: its aids (the housings into the static pieces, the lenses into the aids' layer) and (step 4) its
  // class's pieces; -> a record for the strip's stood list ({ kitStrip: id }: unstandStrip takes the strip's parts away)
  function standKit(a) {
    const K = typeof runwayKitOf === 'function' ? runwayKitOf(a) : { papi: Array.isArray(a.papi) ? a.papi : [false, false] };
    const P = { pos: [], nor: [], col: [], uv: [], idx: [] }, lobes = [];
    for (const e of [0, 1]) {
      const kind = K.papi[e]; if (!kind || kind === 'none') continue;
      for (const u of approachAidPlaces(a, e, kind, aidGsOf(a, e))) {
        const y = world.terrainH(u.x, u.z), yaw = Math.atan2(u.ax[0], u.ax[1]);
        KIT.PIECE.aid(P, [u.x, y, u.z, yaw], u.kind === 'vasi' ? 1.6 : 1.2);
        lobes.push({ x: u.x + u.ax[0] * 0.5, y: y + RWY_AID.lensY, z: u.z + u.ax[1] * 0.5, c: RWY_AID_C, ax: u.ax, set: u.set });
      }
    }
    if (typeof standKitPieces === 'function') standKitPieces(a, K, P, lobes);   // (step 4: the class's pieces)
    if (P.pos.length) { let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
      for (let i = 0; i < P.pos.length; i += 3) { x0 = Math.min(x0, P.pos[i]); x1 = Math.max(x1, P.pos[i]); y0 = Math.min(y0, P.pos[i + 1]); y1 = Math.max(y1, P.pos[i + 1]); z0 = Math.min(z0, P.pos[i + 2]); z1 = Math.max(z1, P.pos[i + 2]); }
      P.c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]; P.r = Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2; }
    KIT.linearColours(P);
    kitStaticSet(a.id, P); kitAidsSet(a.id, lobes);
    return { kitStrip: a.id };
  }
  const lakeQuads = [];   // the drawn lake surfaces (box + y): waterDrawY reads them
  let seaPlaneY = 0;      // the drawn sea plane's y: 0, the level the floats ride, on every tier (G1563, REVIEW B25)
  // SHED-FLOOR (A0 8 Nov, at the works' door: "tall grass growing on the shed's floor"): the player's sheds stand on the
  // terrain with no slab inside (the exterior is a shell; its pad is the apron and the ring round the walls), and the cover's
  // land test (okAt: the surface, the water) never knew a building stood there - grass, fireweed, bunchberry and a shrub
  // grew inside. Every standing shed (HOME's, the side and closed ones - shedNodeAt) files its footprint here, the walls'
  // box + 0.3 m in the shed's own frame; both rings ask floorAt(x, z) per plant AFTER its draws (cover_ring: the cell's
  // stream stays the same either way, as the scar cut), and a shed that stands or comes down replants only the cells it
  // touches (replantBox).
  const SHED_FLOORS = [];
  const floorAt = (x, z) => {
    for (const f of SHED_FLOORS) {
      if (x < f.x0 || x > f.x1 || z < f.z0 || z > f.z1) continue;
      const dx = x - f.x, dz = z - f.z;   // into the shed's frame (node.rotation.y = ry: lx = dx c - dz s, lz = dx s + dz c)
      if (Math.abs(dx * f.c - dz * f.s) <= f.A && Math.abs(dx * f.s + dz * f.c) <= f.B) return true;
    }
    return false;
  };
  function floorsChanged(f) {
    for (const r of [coverRing, grassField, lawnField, rockLayer]) if (r && r.replantBox) r.replantBox(f.x0, f.z0, f.x1, f.z1);
  }
  // ROCK-STUDY, for the planters (MOUNTAIN-VEG, 17 Nov - the user: no tree directly ON the rock, no larger exclusion; bushes in the
  // rock's greenery): rockExpoAt(x, z) the stone's share at the point, rockGreenAt(x, z) the green between the stones in a rock zone -
  // both exact (v1's law at full detail, the pattern the ground draws), -1 while the bake is in flight, 0 with no rock within ~30 m
  let rockExpoAt = () => 0, rockGreenAt = () => 0;
  let rockRing = null, rockGroundMat = null;   // ROCK-STUDY: (rockGroundMat: the near ring's material - the relief wears it)
  // the island's rock as geometry round the eye (rock_ring.js; set with the cover ring)
  let rockLayer = null;   // MOUNTAIN-VEG 17 Nov: the rocks' own ring (cover_ring.js layer 'rocks': the bigger rocks further out)
  // the cover ring keeps the rocks under the rocks' ring's split while that ring runs (0: all of them, as before), and wears its skin switch
  // (WS-152, 1 Dec: this line was lost in train L40F's merge of grass-cards-2b, c6fd6134d, 17 Nov - from then the cover ring's boot block
  // threw 'rockSync is not defined' at its call and skipped what follows it: the stand cards, the cliffs, the rock map, the menu's re-apply)
  const rockSync = () => { if (!coverRing) return; const on = !!(rockLayer && rockLayer.get().on); coverRing.set({ rockSplit: on ? rockLayer.get().rockSplit : 0, rockSkin: rockLayer ? rockLayer.get().rockSkin : 1 }); };
  let coverRing = null, grassField = null, lawnField = null, fillPoolAt = null, standCards = null;   // grassField: the grass's own ring (G2563)   // standCards: the far forest as stand cards (stand_cards.js)   // fillPoolAt: the puddle test the walker shares with the ring (set with it)               // G454.13 the cover ring (set in the tree block once the payload is in)
  let fillApi = null;                 // S3: the ring's prewarm / ringReady / ringStat (set in the fill block)
  let treeSettleOf = null;            // S3: () => the payload's settle promise (set in the tree block)
  let lodUpdate = () => {};           // W17 tree LOD: chunk meshes on/off by tier (tree block)
  let setShedDims = () => {};         // HANGARS S1: re-stand the shed at new dims (airfield block)
  let shellDial = () => null;         // G600: the shed's merge dial (airfield block)
  let playerSheds = () => 0;          // G2310 PREM-S3: stand the side hangars held at their plots (airfield block)
  let playerShedsNow = () => [];      // ...and which stand now
  // W17 tree LOD uniforms, shared by every tree material and refreshed once a
  // frame in worldUpdate. uCam drives the impostor view direction (so it wants
  // the CHASE CAMERA, not the CG); uCG drives the shadow-pass cull, because the
  // sun's shadow camera follows the aircraft, not the eye.
  const uCam = { value: new THREE.Vector3() };
  const uCG = { value: new THREE.Vector3() };
  // The ladder's rungs, up here because the ground shader owns the far one and
  // the tree block owns the other two, and they have to agree at the seams.
  // FAR_FILL is where the streamed forest stops being geometry and becomes
  // texture on the terrain; the woodland stands (sparser, and the only trees
  // outside the FOREST_FLOOR mask the texture is keyed to) run to the fog wall.
  // FAR_FILL was first set at 2700 and that was too greedy: measured against the
  // pre-ladder build at the same viewpoint, the 2.7-5.2 km shore went from
  // forested to pasture, because a canopy TEXTURE cannot stand in for trees on
  // ground that is still only half hazed. At 4000 the fog is ~74% by the time
  // the last impostor shrinks away, so the far tier only has to carry the band
  // where nothing is legible anyway — and impostors are 2 triangles, so buying
  // that 1.3 km back cost almost nothing.
  // THE BANDS ARE THE BENCH'S (W0c.26): 60 / 132 / 270. Measured
  // (tools/tree_perf.js, NG x bands, Smooth tier, densest stand): with
  // geometry to 450 m the frame is 25 / 31 / 39 ms at NG 96 / 112 / 128;
  // with the bench's bands it is 24 / 24 / 23 - all but independent of
  // density, because the impostor is one quad and the near tier's
  // fragments are the whole cost. So the near tier ends at 270 m, as the
  // bench had it, and density is a look choice rather than a frame one.
  // ON AN ISLAND THE RING GOES TO THE EYE (G400, the user: "impostors for
  // everything that can be seen by the eye ... don't hide terrain geometry in
  // a flight game"): there is no fog wall to hide behind. 9 km first, measured;
  // the horizon is the next step once the far chunks are coarser.
  // IMPOSTOR-FIRST (2026-09-21, the user: "full model really, really close, contact level, say 10 m,
  // lod 1 say 20 or 30 m - in flight they should barely trigger - and the impostors for all the
  // rest"): the near edge is 30 m now (270 since W0c); GFX 'forest detail' = far brings 60/270 back
  // THE REACH (2026-09-21, the user: "I'd want the full island with impostors ... at least put it at a
  // very high number for now"): TRIED 12 km with the complement to 12 km at ng 160 on the dense
  // mixes - the GPU process died at 9.3 GB (the instances are reach^2 x ng^2 x the mix's kind:
  // ~3.4 M matrices + colours, every chunk's near AND impostor mesh). 9 km stays; the far quarter
  // (the base) is what the mountains get, the complement to uThin.y. The whole 39 km square is
  // ~2 800 chunks - a coarser far tier (one card per 4 trees) is the step that gets there.
  // G1230: a budget's forestK (potato's 0.65) pulls the forest's reaches in - the base's and the fill's instances go as
  // the reach squared (9 -> 5.9 km: 0.42 of the far stands built and held); 1 everywhere else
  const FK = BUD && BUD.forestK > 0 && BUD.forestK < 1 ? BUD.forestK : 1;
  const NEAR_R = 30, FAR_WOOD = Math.round((world.island ? 9000 : 5400) * FK), FAR_FILL = Math.round((world.island ? 9000 : 4000) * FK), FAR_FADE = 500;
  const uNear = { value: NEAR_R };     // live: every tree material reads it
  // THE RING THINS WITH DISTANCE, IT DOES NOT POP (LOADING S3, G420). The
  // fill's far chunks used to be a different, quarter-density set and a
  // chunk crossing 3.5 km was evicted and regenerated at full density - a
  // 4x pop walking ahead of the aeroplane. Now every chunk's BASE is the
  // even sub-lattice of ONE grid (a quarter of the points, the same points
  // at every distance) and the COMPLEMENT (the other three quarters) is
  // added inside FILL_R; the complement's impostors carry uThin: an instance
  // whose own hash exceeds keep(d) collapses, keep going 1 -> 0 over
  // [uThin.x, uThin.y], each tree shrinking in over 5 % of the ramp. The
  // base wears U_NOTHIN (keep = 1 everywhere); one GLSL text, one program.
  // (a plain {x, y} where the headless stub has no Vector2 - GATE WORLDRENDER;
  // three uploads a vec2 uniform off .x/.y either way)
  const v2 = (x, y) => THREE.Vector2 ? new THREE.Vector2(x, y) : { x, y, set(a, b) { this.x = a; this.y = b; return this; } };
  const uThin = { value: v2((world.island ? 3000 : 2500) * FK, (world.island ? 4500 : 3400) * FK) };   // 2026-09-21: 4200 -> 4500 on an island (12000 tried: see the reach)
  const U_NOTHIN = { value: v2(1e9, 1e9 + 1) };
  // the two inner edges of the ladder, shared by every rung material the
  // same way uNear is - a dial can move them and every band follows
  // L2 IS NOT DRAWN BY DEFAULT (W0c.32, the user: "the trunk shows a lot
  // through with this empty foliage... L1 covering the band L1+L2 cover
  // today, then straight to billboard"): L1 (stick + full foliage) runs
  // from 60 m to the impostor at 270; the half-foliage rung stays in the
  // payload and the dial (L1 to < L2 to) brings it back.
  const LOD_U = [{ value: 10 }, { value: 30 }], U0 = { value: 0 };   // impostor-first (2026-09-21): L0 to 10 m, L1 to 30 m; was 60 / 270
  // THE TRANSITION WINDOW (W0c.13): over uFadeW metres about every edge BOTH
  // rungs are drawn, each through a screen-door dither with complementary
  // thresholds from the same noise, so every pixel is covered exactly once
  // and the mix slides from one rung to the next as the eye moves. This is
  // Unreal's "dithered LOD transition" and what SpeedTree ships; no blend,
  // no sort, no pop. The window is also what closes the GAP: a tree that
  // crossed an edge between two partition refreshes was collapsed by its
  // old rung's band before its new rung had it, and for a few frames it was
  // not drawn at all. The partition deals a tree to every rung whose window
  // holds it, and refreshes more often than the window is wide.
  // G1110: 12 m (was 30 - the whole impostor-first near tier was inside a window; gfx_settings FADE per step). The
  // seam still holds: a tree dealt to one rung can drift a whole window before its rung's band drops it, and the
  // partition refreshes every 0.6 window m (lodMove, G1114.1; 10 m at most)
  const uFadeW = { value: 12 };
  // the shadow frustum's live half-width: the impostor caster collapses every
  // instance the map cannot see, or 170 000 quads pay the depth pass for
  // nothing (measured +4-7 ms on the MSAA tiers with the default bands, which
  // put every impostor outside the reach anyway)
  const uShadowR = { value: 105 };
  // the impostor tier's own gain (the bench's `imp lit`): 0.9 MEASURED, the
  // same stand drawn as geometry and as impostors from 40 m under the alps
  // row, mean luminance over the forest half of the frame 81.9 against 85.8
  // at 0.9 / 92.1 at 1.0 / 79.0 at 0.8 (scratch steps_ilit.js, W0c.18)
  // G1975 (DEADWOOD-BRIGHT): THE MATCH, NEVER THE LEVEL. The level reaches the impostor through the tint
  // (trees.js MASTER.light, carried per layer in IMPA.tbl row 1) exactly as it reaches the geometry, so no dial
  // writes this any more: envAlbedo() and the world rail's lightness scaled it too (since G483), and every move of
  // either reached the impostors twice (k^2 against the geometry's k). The value stays db226efa's 0.9 x 1.38 (the
  // user's F8 look as baked): measured at the hand-over (HANDOVER G1975), it IS the match on the presets whose
  // trees cast no shadow (potato: impostor / geometry 1.05 front-lit) and 1.38x too bright where they do (gamer:
  // the geometry darkens under its own crown, the impostor does not) - 0.9 is gamer's match. Which one is the
  // user's call (the far forest moves ~22 % with it). THE USER'S CALL (2026-10-07, "the best image is the fix", read by A0
  // as the sheet's third column): where the world casts tree shadows, treeShadowed() below sets this to 0.9 AND puts the
  // shade compensation x1.38 on both tiers' tint (trees.js SHADE) - the far forest stays where it was approved, the near
  // trees are lifted to it; the presets without tree shadows keep 0.9 x 1.38 and no compensation.
  // RE-MEASURED 19 DEC (the user: "clearly showing the line between 3d models and impostors, 3d being darker, redder"): the same stand by The
  // Ridge drawn all as geometry and all as impostors, sun 16 deg, shadows OFF: 0.9 x 1.38 stood 1.5 x too bright (mean 97/101/62 against
  // 80/82/49 front-lit, 57/66/40 against 48/53/32 back-lit); 0.8 matches both. With tree shadows on 0.9 still holds (76/84/54 : 76/80/50).
  // The dark foot (uIRoot 0.6) takes 17 % of the mean, given back here: 0.95 without tree shadows, 1.05 with (TREE_SHADED below)
  const uILit = { value: 0.95 };
  // THE FAR TREES' FOOT (the user 19 Dec: "a slight dark to transparent gradient to the impostors, like we do for the bushes and flowers,
  // and grass ... simulate better the look of forests"): x = how much darker the foot is (0 = none), y = where it ends, as a share of the
  // tree's height. By the height over the foot, not the picture's: seen from above a crown keeps its colour. TREE_LOD.imp({ root, rootH })
  // TREELIGHT (30 Dec): the 3D trees take the same foot, on the same pair - this object is TREE_LEAF.treeRoot when trees.js is there (one slider for both)
  const uIRoot = (typeof TREE_LEAF !== 'undefined' && TREE_LEAF.treeRoot) ? TREE_LEAF.treeRoot : { value: new THREE.Vector4(0.5, 0, 1.0, 0.08) };   // (TREELIGHT-3: x, y0, y1, the per-tree variation)
  // THE FAR TREES' ROUND LIGHT (the user 19 Dec: "the same sort of shading as for the bushes and flowers ... they too look odd when hard
  // shaded"): how far the baked normal leans to the crown's own (trees.js CROWN_VS: out from the trunk, up at the middle). TREE_LOD.imp({ crown })
  // A QUARTER on the far trees, HALF on the 3D ones (the user, 19 Dec evening, from the pictures; LEAFK below, trees.js CROWN_FS turns the backs
  // right): full made the conifers smooth cones, half keeps their branches and loses the burnt white patches. TREE_LOD.imp({ crown, leaf })
  const uICrown = { value: 0.25 }, LEAFK = { crown: 0.5 };
  // the impostor's own contrast term (see impostorMat), and the per-tree lightness the bake threw away.
  const uIFlat = { value: 1.30 }, uIFlatMean = { value: 0.05 };
  // G1975: a BARK-ONLY sheet's own terms (impostorMat): the leaf wrap and translucency as a share of the leaves', its
  // contrast. Measured at the hand-over (HANDOVER G1975): the translucency is the snag's pale glow into the sun (off);
  // the wrap stands in for the rim light a round trunk catches and the baked normal loses - without it the backlit
  // sheet goes navy-black where the geometry is brown (kept); contrast 1 = the texel as baked, as the bark geometry.
  // THE SHAPE: a twig is one texel of the 128-px tile, and the 3-tap union (solid 1) at the snag's cut 0.10 made every
  // one a square blob on a fat pole; solid 0 and a 0.4 floor on the cut leave the pole and dissolve the twigs, as the
  // geometry's sub-pixel twigs do at the hand-over. THE LEVEL: a bare snag barely shades itself, so its geometry's
  // match is uILit 0.9 on every preset (the leafy one is 1.242 without tree shadows) - barkLit is that ABSOLUTE 0.9 (it
  // replaces uILit on a bark sheet, so the shadowed presets' uILit 0.9 + shade x1.38 keep it matched too)
  let TREELIGHT_OLD = false; try { TREELIGHT_OLD = /[?&]treelight=old(?:&|$)/.test(location.search || ''); } catch (e) {}
  // WS-897 (the user 30 Dec: "impostors often look lined up ... It feels like they all show the same side to the camera"): THE CARD
  // TURNS WITH ITS TREE. The instance matrix carries the 3D tree's random yaw and the card read only its place and size, so every tree
  // of a kind showed the same side of its sheet, and at the hand-over a turned tree became an unturned card. The view direction goes
  // into the tree's own frame before the fold, the quad and the sheet's normals come back out (impYawGlsl); the shadow pass and the
  // stand cards' composer the same. ?impyaw=old = as before (the instance's axis read as unturned)
  let IMPYAW_OLD = false; try { IMPYAW_OLD = /[?&]impyaw=old(?:&|$)/.test(location.search || ''); } catch (e) {}
  // the instance's yaw as its x axis on the ground (cos, -sin) and its two ground axes; a tilt-free matrix is assumed, as the card's sway is a shear
  const impYawGlsl = () => (IMPYAW_OLD ? 'vec2 impY = vec2(1.0, 0.0);'
    : 'vec2 impY = instanceMatrix[0].xz; impY = dot(impY, impY) > 1e-12 ? normalize(impY) : vec2(1.0, 0.0);') +
    ' vec3 impAx = vec3(impY.x, 0.0, impY.y), impAz = vec3(-impY.y, 0.0, impY.x);';   // world = impAx x + up y + impAz z; local = (impAx . v, v.y, impAz . v)
  const IMPK = { flat: 1.30, mean: 0.05, vary: 0.10, barkWrap: 1, barkSSS: 0, barkFlat: 1, barkSolid: 0, barkCut: 0.4, barkLit: 0.9, far: TREELIGHT_OLD ? 1 : 0, soft: 1 };   // far 0 (TREELIGHT, the user 30 Dec 15:13: the cards "cast on ground, but not on each other"): no tree shadow on the cards, the ground keeps it; ?treelight=old = 1
  const uBarkW = { value: IMPK.barkWrap }, uBarkS = { value: IMPK.barkSSS }, uBarkF = { value: IMPK.barkFlat },
        uBarkSol = { value: IMPK.barkSolid }, uBarkCut = { value: IMPK.barkCut },   // and its alpha: the 3-tap union's share, a floor on its cut
        uBarkL = { value: IMPK.barkLit };   // and its own tier gain (in place of uILit)
  // the audit's list of baked impostor sheets (assigned where the atlas cache lives, below)
  let treeAtlases = () => [];
  let treeSideSheet = () => null, TSS = null;   // HANGAR-OUTDOORS: the room's tree cards (the tree block assigns it)
  let sheetMean = () => null;         // G3180 (CARD-MATCH): an atlas's mean linear albedo, read back (tree block)
  // THE BAKE SWITCHES THE BANDS OFF. A rung's material collapses every
  // instance outside its band, and the impostor bake draws the same material
  // from thirty metres: an L2 whose band starts at 300 m baked an EMPTY sheet,
  // and the far band of the fill was black. Measured by reading the albedo
  // target back: 0 texels covered where the normal pass had 40 514.
  const uNoBand = { value: 0 };
  // WS-877 TREE-FADE (the user 30 Dec 12:42: "the transition full 3D to LOD 1 also uses a dithering transition; it should not ... the dithering can
  // go for the impostor to LOD1 transition. And even there ... the first one disappears, then the 2nd one appears"): the complementary stipple
  // covers a pixel once only where BOTH rungs have a leaf there - cut-out leaves do not line up, so mid-window both were half there. Now a mesh
  // rung hands over to the next mesh rung at a HARD edge (as the shadow already did; both are still dealt across the window, so a late
  // partition leaves no gap), and the last mesh rung and the impostor OVERLAP: each whole for the half of the window nearest its own side,
  // s = 0..1 across it - the mesh kept where n < clamp(2(1 - s)), the card where n >= 1 - clamp(2 s). ?treefade=old = the stipple as before
  let TREEFADE_OLD = false; try { TREEFADE_OLD = /[?&]treefade=old(?:&|$)/.test(location.search || ''); } catch (e) {}
  // the sky dome, held so the switchboard further down can reach it: it is
  // parented to the CAMERA, so it is not findable by walking the scene
  let worldSky = null;
  // THE WORLD'S LAMBERT STAYS OUT OF THE ENVIRONMENT (W0.5a). r186 hands
  // scene.environment to Lambert and Phong as diffuse IBL; r128 gave it to
  // Standard only, and the hemisphere further down is the world's ambient
  // BECAUSE of that (THE HEMISPHERE STAYS OUT HERE). Letting the IBL in would
  // count the sky a second time on every slope, tree and roof — the double
  // the shed paid at G62.5. A Lambert material that carries an envMap of its
  // own is left alone by the scene, and an equirect texture with no image
  // resolves to NO map at all (WebGLEnvironments: "image not yet ready"), so
  // this opt-out costs nothing per fragment and compiles no envmap code.
  // RULING OWED: the IBL is the better ambient; taking it means retiring the
  // hemisphere and re-judging the world by eye (RENDERER-DECISION §4g).
  const LAMBERT_NO_ENV = new THREE.Texture();
  LAMBERT_NO_ENV.mapping = THREE.EquirectangularReflectionMapping;
  const worldLambert = o => new THREE.MeshLambertMaterial(Object.assign({ userData: { progOwner: 'world / plain lambert / site props and markers' }, envMap: LAMBERT_NO_ENV }, o));   // (PERF-TRACE: the fallback owner; a caller's own userData.progOwner replaces it)
  // THE PAVEMENT (contract v1.16, 2026-09-22): every strip and every road is a PAVEMENT mesh when the
  // module is on the page - src/viewer/pavement.js's one material, the class from the look, the
  // recipe resolved with the premises' (PAVEMENT.resolve). The analytic world's strips take a look by
  // their surface (PAVED -> asphalt, GRAVEL -> gravel, else grass), its roadNet roads gravel ('road')
  // or worn grass tracks ('track'). THE STONES along the bands are the tree pack's rocks (kind 'rock',
  // the user: "use our existing stone pack"), stood once the pack has settled.
  const PAV = (typeof PAVEMENT !== 'undefined') ? PAVEMENT : null;
  const WXG = [];   // (SNOW-MUD LADDER: the weather strips drawn - wxGroundAdd / wxGroundFrame; declared before the strips' build that fills it)
  const PGm = (typeof PREMISES_GEN !== 'undefined') ? PREMISES_GEN : null;
  const pavSeed = id => { let h = 2166136261; for (const ch of String(id)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return (h % 1000) / 37; };
  const pavLookOf = a => { if (!PGm) return null; if (a.premises && a.look) return PGm.RUNWAY_LOOKS[a.look] || null; const k = a.surface === world.SURFACE.PAVED ? 'asphalt' : a.surface === world.SURFACE.GRAVEL ? 'gravel' : 'grass'; return PGm.RUNWAY_LOOKS[k]; };
  const pavRec = () => (world.premises && world.premises.rec) || null;
  // PERF-WORLDBUILD (22 Nov 2026): THE STRIPS' GEOMETRY OFF THE MAIN THREAD. PAVEMENT.stripGeometry was 11.9 s of the world
  // step (node), one uninterruptible task a strip - 4.7 s the dearest: the rows bisected where the ground curves, a bumpy
  // strip's down to its ruts. The house worker holds the page's composed ground bit for bit, so the build asks it for every
  // pavement strip as soon as the premises' patch knows its chunks (stripsAsk: nearest the stand first), goes on with the
  // patch and the roads, and at the 'strips' stage stands each geometry from the arrays that came back (PAVEMENT.stripUnpack)
  // - waiting for one still in the worker through the host's sleep (window.FLYDIY_WORLD_WAIT, app.js buildWorldSliced). A
  // strip whose answer is missing, late (STRIPW.patience), stale (its options or the soil's scales moved since the ask) or
  // refused is built here, as before; so is every strip of a build no host sleeps for (buildWorldScene: the rigs, the gates),
  // of a live edit's repaint, and of a page without the worker. OPT-IN while it is measured: ?stripw=1 (the default is the
  // inline build). GATE STRIPWORKER: the worker's arrays are the inline build's, byte for byte.
  // NEAR FIRST (?nearfirst=1, PERF-LEAD's rule of 22 Nov: "the reveal waits for the near set only; everything else is built
  // nearest first in the worker and arrives after" - OPT-IN, a visible change the user sees in game before it is a default).
  // For the strips: the load stands the COARSE form of every strip whose answer is not in (the same builder, its
  // refinement off: 0.1 s for all 14 of Jolene, 47 k vertices against 2.1 M) and waits only for the strip the aeroplane
  // stands on; the others LAND as the worker answers - one strip a task (stripwLand: the strip taken away and stood again
  // on the refined arrays, a few ms of the page's thread), in the garage as in flight. The strips then stay UNMERGED (their
  // draw order is G664's renderOrder, as before G926's merge): the merge saved 4 draws of 14 on Jolene and would upload all
  // 167 MB a second time in the first seconds of the flight. The wheels never read a mesh (world.terrainH), so a coarse strip
  // changes no take-off; what differs for those seconds is the drawn surface between its 6 m rows.
  // FLYDIY_STRIPW_HOLD (a gate's): every strip but the stand's is stood coarse and landed after, whenever its answer came.
  // PERF-WORLDBUILD (23 Nov 2026, the user to PERF-LEAD 21:05 on garage first: "Make it default"): A WORLD-BUILD SWITCH'S WORD.
  // The URL first (?name=1 on, ?name=0 off); then a host's (window.FLYDIY_WORLD_DEFAULTS = { name: true|false }); then, for the
  // switches whose output is the page's own bytes by a gate (stripw: STRIPWORKER; patchw, roadw: PATCHWORKER; compsteps:
  // COMPSTEPS), ON WHEN A HOST'S BUDGET IS ARMED (window.FLYDIY_WORLD_BUDGET: the world built behind a live garage) - a page
  // with no host (the one loading screen, node, a gate) keeps them off, as they were. The two switches with a VISIBLE state
  // (nearfirst: a coarse strip for a moment; settle=near: stand-in cards for longer past 1.5 km) stay off until asked: the
  // user sees them in game before they are a default - a host turns them on with FLYDIY_WORLD_DEFAULTS when that is said.
  const wbSwitch = (name, underHost) => { const q = typeof location !== 'undefined' ? (location.search || '') : ''; if (new RegExp('[?&]' + name + '=1(?:&|$)').test(q)) return true; if (new RegExp('[?&]' + name + '=0(?:&|$)').test(q)) return false; const D = typeof window !== 'undefined' ? window.FLYDIY_WORLD_DEFAULTS : null; if (D && D[name] !== undefined) return !!D[name]; return !!(underHost && typeof window !== 'undefined' && window.FLYDIY_WORLD_BUDGET); };
  const STRIPW = { on: wbSwitch('stripw', true) || wbSwitch('nearfirst', false), jobs: new Map(), seq: 0, asked: 0, used: 0, inline: 0, missed: 0,
    workerMs: 0, waitMs: 0, patience: 120000, why: null,
    near: wbSwitch('nearfirst', false), at: null, late: new Map(), coarse: 0, landed: 0, lost: 0, reasked: 0, landing: false, land: null, pumpT: 0, landMs: 0, landMax: 0, t0: 0, lastLandS: 0 };
  if (typeof window !== 'undefined') window.FLYDIY_STRIPW = STRIPW;
  const stripwHost = () => (typeof window !== 'undefined' && window.HOUSE_WORKER && window.HOUSE_WORKER.ok() ? window.HOUSE_WORKER : null);
  // a pavement strip's builder options, as standStrip resolves them (null: not a pavement strip). `data` is numbers only -
  // what the worker is sent; the two closures (heightAt, liftAt) are made from micro / lift on whichever thread builds
  // BUMP-DETAIL (WS-298): the graphics row's rung (gfx_settings 'bumps': x1 gamer / ultra, x2 current, x4 retro / laptop / phone) widens a bumpy
  // strip's rows - visual only, the wheels read world.terrainH. 1 without the settings (node rigs, gates: today's rows)
  const bumpsK = () => { try { const B = typeof window !== 'undefined' && window.GFX && window.GFX.bumps ? window.GFX.bumps() : null; return B && B.k > 0 ? B.k : 1; } catch (e) { return 1; } };
  function stripSpec(a) {
    const LKp = PAV ? pavLookOf(a) : null; if (!PAV || !LKp || !LKp.cls) return null;
    const onPatch = !!(premisesR && premisesR.patchCovers && premisesR.patchCovers(a.x, a.z));
    const RS = PAV.resolve(a.premises ? a : null, a.premises ? pavRec() : null, LKp), shW = PAV.shoulderFor(RS.band, RS.recipe);
    const micro = typeof STRIP_MICRO !== 'undefined' && STRIP_MICRO.has(a.id), lift = !!(onPatch && a.premises && premisesR.pavedAt && PAV.liftOver);
    const data = { len: a.len, wid: a.wid, hdg: a.hdg, cx: a.x, cz: a.z, origin: [Math.round(a.x), Math.round(a.z)], shoulderW: shW, cls: RS.cls, seed: pavSeed(a.id), lift: 0.07, resU: 6, resV: 3,   // (WS-794: about the strip's own origin)
      sinkD0: onPatch && a.premises && premisesR.pavedAt ? PAV.opaqueDepth(RS.cls, a.wid / 2, RS.recipe, 'strip') : null,
      refineMin: micro ? STRIP_MICRO.REFINE_MIN * bumpsK() : 0, refineMinV: micro ? STRIP_MICRO.REFINE_MIN_V * bumpsK() : 0 };
    return { LKp, RS, shW, onPatch, micro, lift, data };
  }
  const stripKey = SP => JSON.stringify([SP.data, SP.micro, SP.lift, world.wearScales ? world.wearScales() : null, PAV.recipe ? PAV.recipe.fadeW : null]);
  const stripWanted = a => !(a.kind === 'meadow' || a.kind === 'water' || (a.id === 'HOME' && !a.premises));
  // the ask: every pavement strip's job, nearest the stand first, in ONE message behind the worker's composition
  function stripsAsk() {
    if (STRIPW.asked) return;
    STRIPW.asked = 1;
    const HWK = stripwHost(), HQ = premisesR && premisesR.hw;
    if (!STRIPW.on) { STRIPW.why = 'off'; return; }
    if (!(typeof window !== 'undefined' && window.FLYDIY_WORLD_ASYNC === true)) { STRIPW.why = 'no host to wait'; return; }
    if (!HWK || !HQ || !(HQ.epoch >= 0) || HQ.dead || !PAV || !PAV.stripUnpack || !world.wearScales) { STRIPW.why = 'no worker'; return; }
    let at = null; try { at = window.FLYDIY_TOWN_AT ? window.FLYDIY_TOWN_AT() : null; } catch (e) { at = null; }
    STRIPW.at = at && isFinite(at[0]) && isFinite(at[2]) ? [at[0], at[2]] : null;
    const wear = world.wearScales(), jobs = [];
    for (const a of world.aerodromes) {
      if (!stripWanted(a)) continue;
      let SP = null; try { SP = stripSpec(a); } catch (e) { SP = null; }
      if (!SP) continue;
      const seq = ++STRIPW.seq, d = STRIPW.at ? stripBoxDist(a, STRIPW.at[0], STRIPW.at[1]) : 0;   // (to the strip's box: a long strip passing the stand is near)
      STRIPW.jobs.set(a.id, { seq, key: stripKey(SP), r: null, done: false, miss: null, t0: performance.now(), ms: 0 });
      // (the recipe's fade and the refinement's reuse flag are the PAGE's: named, where the builder reads its own module's)
      // (late: under near first the load waits for none of these - the worker's queue serves the houses before them, house_worker.js PRI)
      jobs.push({ seq, id: a.id, d, late: !!STRIPW.near, micro: SP.micro, lift: SP.lift, sd: Object.assign({ fadeW: PAV.recipe.fadeW, reuseRefine: !!(PAV.REFINE && PAV.REFINE.reuseHeight) }, SP.data) });
    }
    if (!jobs.length) { STRIPW.why = 'no strip'; return; }
    jobs.sort((p, q) => p.d - q.d);
    HWK.onStrip = stripwAnswer;
    if (!HWK.post({ cmd: 'strips', epoch: HQ.epoch, wear, jobs })) { STRIPW.jobs.clear(); STRIPW.why = 'post failed'; return; }
    STRIPW.asked = jobs.length; STRIPW.why = 'asked';
  }
  // metres from (x, z) to a strip's box (its length and width; 0 on it)
  function stripBoxDist(a, x, z) { const c = Math.cos(a.hdg || 0), s = Math.sin(a.hdg || 0), dx = x - a.x, dz = z - a.z, u = dx * c + dz * s, v = dx * s - dz * c;
    return Math.hypot(Math.max(0, Math.abs(u) - a.len / 2), Math.max(0, Math.abs(v) - a.wid / 2)); }
  // the worker's answer to a strip's job (the boot's ask, or a later one's): filed; a strip waiting coarse lands on the next task
  function stripwAnswer(m) {
    for (const [id, J] of STRIPW.jobs) if (J.seq === m.seq) { J.done = true; J.r = m.r || null; J.miss = m.miss || null; J.ms = m.ms || 0; STRIPW.workerMs += J.ms;
      if (STRIPW.late.has(id)) stripwPump(); }
  }
  // one strip asked again (its options or the soil's scales moved while it waited coarse)
  function stripAskOne(a) {
    const HWK = stripwHost(), HQ = premisesR && premisesR.hw; let SP = null; try { SP = stripSpec(a); } catch (e) { SP = null; }
    if (!HWK || !HQ || !(HQ.epoch >= 0) || HQ.dead || !SP) return false;
    const seq = ++STRIPW.seq;
    STRIPW.jobs.set(a.id, { seq, key: stripKey(SP), r: null, done: false, miss: null, t0: performance.now(), ms: 0 });
    HWK.onStrip = stripwAnswer;
    return HWK.post({ cmd: 'strips', epoch: HQ.epoch, wear: world.wearScales(), jobs: [{ seq, id: a.id, d: 0, micro: SP.micro, lift: SP.lift, sd: Object.assign({ fadeW: PAV.recipe.fadeW, reuseRefine: !!(PAV.REFINE && PAV.REFINE.reuseHeight) }, SP.data) }] });
  }
  // THE LANDING: one strip a task. A strip standing coarse whose answer is in is taken away and stood again on the refined
  // arrays (STRIPW.land: the strips' block sets it); a stale answer is asked again (the strip stays coarse meanwhile); an
  // answer that will not come (a miss, the worker gone) leaves the strip coarse and says so - a refined strip is NEVER built
  // on the page's thread in flight (4.7 s for the dearest).
  function stripwPump() {
    if (STRIPW.pumpT || !STRIPW.late.size || !STRIPW.land) return;
    STRIPW.pumpT = setTimeout(() => {
      STRIPW.pumpT = 0;
      let more = false;
      for (const [id, a] of STRIPW.late) {
        const J = STRIPW.jobs.get(id), alive = !!stripwHost();
        if (!J || (J.done && !J.r) || (!J.done && !alive)) { STRIPW.late.delete(id); STRIPW.jobs.delete(id); STRIPW.lost++; console.warn('strip worker: ' + id + ' stays coarse (' + (J && J.miss || (alive ? 'no answer' : 'the worker is gone')) + ')'); continue; }
        if (!J.done) continue;
        let SP = null; try { SP = stripSpec(a); } catch (e) { SP = null; }
        if (!SP || J.key !== stripKey(SP)) { STRIPW.reasked++; if (!SP || STRIPW.reasked > 40 || !stripAskOne(a)) { STRIPW.late.delete(id); STRIPW.jobs.delete(id); STRIPW.lost++; console.warn('strip worker: ' + id + ' stays coarse (stale)'); } continue; }
        STRIPW.late.delete(id);
        const tL = performance.now(), TAPL = typeof window !== 'undefined' && typeof window.FLYDIY_STRIPW_LAND === 'function' ? window.FLYDIY_STRIPW_LAND : null;   // (a gate's clock)
        if (TAPL) TAPL(id, 0);
        try { STRIPW.land(a); STRIPW.landed++; } catch (e) { STRIPW.lost++; console.warn('strip worker: ' + id + ' did not land (' + (e && e.message) + ')'); }
        if (TAPL) TAPL(id, 1);
        { const dL = performance.now() - tL; STRIPW.landMs += dL; if (dL > STRIPW.landMax) STRIPW.landMax = dL; STRIPW.lastLandS = +((performance.now() - STRIPW.t0) / 1000).toFixed(2);
          // (PERF-TRACE's ledger: a delivery - its main-thread ms, s since the world's build ended, n still to land, what)
          const FRd = typeof window !== 'undefined' && window.FLIGHT_REC; if (FRd && FRd.event) try { FRd.event('deliver', dL, { s: STRIPW.lastLandS, n: STRIPW.late.size, what: 'strip ' + id }); } catch (e) {} }
        more = true; break;   // one a task
      }
      if (more && STRIPW.late.size) stripwPump();
    }, 0);
  }
  // a strip's geometry: the worker's when its answer is in and still the strip's (the same options, the same scales), else built here
  function stripGeoOf(a, SP, sd) {
    const J = STRIPW.jobs.get(a.id);
    if (STRIPW.landing && !(J && J.done && J.r && J.key === stripKey(SP))) throw new Error('no refined answer');   // (never a refined strip built here in flight)
    if (J) {
      STRIPW.jobs.delete(a.id);
      if (J.done && J.r && J.key === stripKey(SP)) {
        try { const g = PAV.stripUnpack(THREE, sd, J.r); STRIPW.used++;
          if (typeof window !== 'undefined' && typeof window.FLYDIY_STRIPW_TAP === 'function') window.FLYDIY_STRIPW_TAP(a.id, sd, g);   // (GATE STRIPWORKER's read)
          return g; }
        catch (e) { if (STRIPW.landing) throw e; console.warn('strip worker: ' + a.id + ' did not stand (' + (e && e.message) + ') - built here'); }
      } else if (J.miss) console.warn('strip worker: ' + a.id + ' (' + J.miss + ') - built here');
      STRIPW.missed++;
    }
    STRIPW.inline++;
    return PAV.stripGeometry(THREE, sd);
  }
  let pavLibShared = null;
  const pavLib = keys => (pavLibShared = PAV.sharedLib(THREE, keys));
  // THE STONES: the rock pack's subjects, their coarsest rung; the scatter reads the strip's field (the band's
  // outer half is where the roller pushed them). ONE MATERIAL PER MAP (AS4a M3, G923; the cover ring's G585 rule):
  // a stone's material was a plain copy per part - the same map, roughness 1, metalness 0 - and the pack's 19 parts
  // wear 7 maps. MATLIB's one record per map (shared with the cliffs, which ask for the same record)
  const ROCK_JOBS = [];
  let rockParts = null;
  const rockPartsOf = () => {
    if (rockParts) return rockParts;
    if (typeof treeList !== 'function' || typeof treeBuild !== 'function') return (rockParts = []);
    const out = [];
    // THE FOOT (DIRT-STRIP, the user 9 Nov 21:15: "all rocks need to be ... a third buried ... a little dark gradient at the
    // base where they are buried, black towards transparent at the top ... a cheap simulation of ambient occlusion"): each
    // part's copy carries aRockH, its height in the subject's own box (0 its floor, 1 its top); a stone stands `bury` of its
    // height in the ground (standRocks) and its colour runs from 0.3 at that line to itself 0.22 of its height above. The
    // stones' record is their own (scope 'stripstone'): the cliffs keep theirs, without the attribute
    const bury = 0.33;
    const foot = function (sh) {   // (String.fromCharCode(10): the line break, as the cover ring's cut writes it)
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + String.fromCharCode(10) + 'attribute float aRockH;' + String.fromCharCode(10) + 'varying float vRockH;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>' + String.fromCharCode(10) + 'vRockH = aRockH;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + String.fromCharCode(10) + 'varying float vRockH;')
        .replace('#include <map_fragment>', '#include <map_fragment>' + String.fromCharCode(10) + 'diffuseColor.rgb *= mix(0.3, 1.0, smoothstep(' + bury.toFixed(2) + ', ' + (bury + 0.22).toFixed(2) + ', vRockH));');
    };
    foot.toString = () => 'dirtstrip.rockfoot.' + bury;
    const footed = m => { m.onBeforeCompile = foot; return m; };   // (the game's ATMO wraps it, its key the hook's text)
    for (const e of treeList('rock')) {
      let b = null; try { const ladder = e.sub.rungs || []; b = treeBuild(THREE, e.key, Math.max(0, ladder.length - 1), 'rungs'); } catch (err) { continue; }
      if (!b || !b.parts.length) continue;
      const bb = e.sub.bb || [-0.5, 0, -0.5, 0.5, 1, 0.5];
      out.push({ key: e.key, bb, parts: b.parts.map(q => {
        const geo = q.geo.clone(), P = geo.attributes.position, H = new Array(P.count), h0 = Math.max(1e-3, bb[4] - bb[1]);
        for (let i = 0; i < P.count; i++) H[i] = (P.getY(i) - bb[1]) / h0;
        geo.setAttribute('aRockH', new THREE.Float32BufferAttribute(H, 1));   // (three's own typed array: GATE MATLIB's realm)
        return { geo, mat: footed(MATLIB.shared(THREE, 'std', { map: q.mat.map || null, roughness: 1, metalness: 0 }, 'stripstone', 'terrain / strip stones / stones')) };
      }) });
    }
    out.bury = bury; out.footed = footed;
    // ONE DRAW FOR THE SEVEN PICTURES (STRIP-STONES, A0 / Perf Lead 15 Dec: 30 draws a frame for w3's stones on the 1660). A batch was one
    // material, so one picture: seven a cell, twice with the casters'. Now one material binds the pack's pictures (the same textures, no
    // copy) and each part's geometry carries the number of its own (aRockM): the fragment reads that ONE, behind branches and with the
    // gradients taken before them (an implicit-gradient read under a branch makes the compiler read all seven). ?rockmaps=N: at most N
    // pictures a material (2 groups at 4; 1 = a batch a picture, as before: the A/B)
    const maps = []; for (const P of out) for (const q of P.parts) if (!maps.includes(q.mat.map)) maps.push(q.mat.map);
    let per = 8; try { const m = /[?&]rockmaps=(\d+)/.exec(location.search || ''); if (m) per = Math.max(1, Math.min(8, +m[1])); } catch (e) {}
    if (per > 1 && maps.length > 1 && maps.every(Boolean)) {
      const mats = [], NL = String.fromCharCode(10);
      for (let g = 0; g * per < maps.length; g++) {
        const own = maps.slice(g * per, (g + 1) * per), m = MATLIB.make(THREE, 'std', { map: own[0], roughness: 1, metalness: 0 }, 'terrain / strip stones / stones');
        const read = i => 'sampledDiffuseColor = textureGrad(' + (i ? 'rockMap' + i : 'map') + ', vMapUv, rgx, rgy);';
        const hook = function (sh) {
          foot(sh);
          own.forEach((t, i) => { if (i) sh.uniforms['rockMap' + i] = { value: t }; });
          sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + NL + 'attribute float aRockM;' + NL + 'flat varying float vRockM;')
            .replace('#include <begin_vertex>', '#include <begin_vertex>' + NL + 'vRockM = aRockM;');
          sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + NL + 'flat varying float vRockM;' + NL + own.map((t, i) => i ? 'uniform sampler2D rockMap' + i + ';' : '').join(''))
            .replace('#include <map_fragment>', 'vec2 rgx = dFdx(vMapUv), rgy = dFdy(vMapUv);' + NL + 'vec4 sampledDiffuseColor;' + NL +
              own.map((t, i) => (i ? 'else ' : '') + (i < own.length - 1 ? 'if (vRockM < ' + i + '.5) ' : '') + '{ ' + read(i) + ' }').join(NL) + NL + 'diffuseColor *= sampledDiffuseColor;');
        };
        hook.toString = () => foot.toString() + '.maps' + own.length;
        m.onBeforeCompile = hook; m.userData.rockMaps = own; mats.push(m);
      }
      for (const P of out) for (const q of P.parts) { const i = maps.indexOf(q.mat.map);
        q.geo.setAttribute('aRockM', new THREE.Float32BufferAttribute(new Array(q.geo.attributes.position.count).fill(i % per), 1)); q.one = mats[Math.floor(i / per)]; }
    }
    // WS-577 THE FAR STONE (Perf Lead's 1060 split, 23 Dec: the w15 stones' batch drew 4.1 M triangles at the threshold, 7.0 ms of retro's
    // ~52, 11.7 of gamer medium's): each part's copy with its vertices clustered on a grid of 6 along its longest side - every attribute
    // averaged over a cluster (the normal renormalised; aRockM, one value a part, stays), the triangles that collapse dropped. Drawn past
    // a few tens of metres, where a 7-75 cm stone is a few to a few tens of pixels (standRocks' far level). out.farOf: part geometry -> its far copy
    out.farOf = new Map();
    { const clusterGeo = (geo, n) => {
        const A = geo.attributes.position, N = A.count, I = geo.index; let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
        for (let i = 0; i < N; i++) { const x = A.getX(i), y = A.getY(i), z = A.getZ(i); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
        const c = Math.max(x1 - x0, y1 - y0, z1 - z0, 1e-4) / n, id = new Array(N), key = new Map(); let K = 0;
        for (let i = 0; i < N; i++) { const k = Math.floor((A.getX(i) - x0) / c) + ',' + Math.floor((A.getY(i) - y0) / c) + ',' + Math.floor((A.getZ(i) - z0) / c); let j = key.get(k); if (j === undefined) key.set(k, j = K++); id[i] = j; }
        const names = Object.keys(geo.attributes), cnt = new Array(K).fill(0), acc = {};
        for (const nm of names) acc[nm] = new Array(K * geo.attributes[nm].itemSize).fill(0);
        for (let i = 0; i < N; i++) { const j = id[i]; cnt[j]++; for (const nm of names) { const B = geo.attributes[nm], sz = B.itemSize; for (let e = 0; e < sz; e++) acc[nm][j * sz + e] += B.getComponent(i, e); } }
        const g = new THREE.BufferGeometry();
        for (const nm of names) { const sz = geo.attributes[nm].itemSize, a = acc[nm]; for (let j = 0; j < K; j++) for (let e = 0; e < sz; e++) a[j * sz + e] /= cnt[j];
          if (nm === 'normal') for (let j = 0; j < K; j++) { const l = Math.hypot(a[j * 3], a[j * 3 + 1], a[j * 3 + 2]) || 1; a[j * 3] /= l; a[j * 3 + 1] /= l; a[j * 3 + 2] /= l; }
          g.setAttribute(nm, new THREE.Float32BufferAttribute(a, sz)); }   // (three's own typed array: GATE MATLIB's realm)
        const idx = [], T = I ? I.count : N;
        for (let t = 0; t + 2 < T; t += 3) { const a = id[I ? I.getX(t) : t], b = id[I ? I.getX(t + 1) : t + 1], d = id[I ? I.getX(t + 2) : t + 2]; if (a !== b && b !== d && a !== d) idx.push(a, b, d); }
        g.setIndex(idx); g.computeBoundingSphere(); return g; };
      for (const P of out) for (const q of P.parts) { try { const g = clusterGeo(q.geo, 6); if (g.index && g.index.count >= 3) out.farOf.set(q.geo, g); } catch (e) {} } }
    // THE SHADE ON THE GROUND (the user, 9 Nov 21:50: "a little dark edge on the ground where the stones lie ... retrofit that
    // for the ones on the border of the runway"; 19 Dec: "very dark patches are drawn below stones, and the size is not matching well"):
    // was a black round disc of 0.5, 1.6 x the stone's longer half with its buried skirt in it. Now each stone's shade is the outline it
    // has AT THE GROUND (P.foot: its box where the ground line cuts it, and all above), turned with it, a broken soft edge past that,
    // and `out.shade` dark at most - black at that alpha IS that share off the ground's own light, on any ground
    {
      const N = 64, d = new Uint8Array(N * N * 4), hh = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };
      const n2 = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (hh(i, j) * (1 - a) + hh(i + 1, j) * a) * (1 - b) + (hh(i, j + 1) * (1 - a) + hh(i + 1, j + 1) * a) * b; };
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const u = (x + 0.5) / N * 2 - 1, v = (y + 0.5) / N * 2 - 1, r = Math.hypot(u, v), e = r + (n2(u * 3 + 9, v * 3 + 9) - 0.5) * 0.35, t = Math.min(1, Math.max(0, (e - 0.55) / 0.45));
        const a = r >= 1 ? 0 : (1 - t * t * (3 - 2 * t)) * Math.min(1, (1 - r) / 0.12), k = (y * N + x) * 4;
        d[k] = d[k + 1] = d[k + 2] = Math.round(255 * a); d[k + 3] = 255;
      }
      const tex = new THREE.DataTexture(d, N, N, THREE.RGBAFormat, THREE.UnsignedByteType); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
      out.shade = 0.12; out.shadeWide = 1.35;   // (the quad over the outline)
      out.ring = MATLIB.make(THREE, 'basic', { color: 0x000000, alphaMap: tex, transparent: true, opacity: out.shade, vertexColors: true, depthWrite: false, // pre-ok: a black shade under the stones (alpha only), writes no light
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }, 'terrain / strip stones / shade ring');
      out.ring.name = 'rocks:ring';
      for (const P of out) {   // [x0, z0, x1, z1] in the subject's own units
        const h0 = Math.max(1e-3, P.bb[4] - P.bb[1]), yg = P.bb[1] + bury * h0, f = [Infinity, Infinity, -Infinity, -Infinity], put = (x, z) => { f[0] = Math.min(f[0], x); f[1] = Math.min(f[1], z); f[2] = Math.max(f[2], x); f[3] = Math.max(f[3], z); };
        for (const q of P.parts) { const A = q.geo.attributes.position, I = q.geo.index, n = I ? I.count : A.count;
          for (let t = 0; t + 2 < n; t += 3) for (let e = 0; e < 3; e++) { const a = I ? I.getX(t + e) : t + e, b = I ? I.getX(t + (e + 1) % 3) : t + (e + 1) % 3, ya = A.getY(a) - yg, yb = A.getY(b) - yg;
            if (ya >= 0) put(A.getX(a), A.getZ(a)); if (ya * yb < 0) { const w = ya / (ya - yb); put(A.getX(a) + (A.getX(b) - A.getX(a)) * w, A.getZ(a) + (A.getZ(b) - A.getZ(a)) * w); } } }
        P.foot = f[0] < f[2] && f[1] < f[3] ? f : [P.bb[0], P.bb[2], P.bb[3], P.bb[5]];
      }
    }
    return (rockParts = out);
  };
  // (WS-873: how many loose stones a strip has beside it, where it isn't the usual: none on the Plateau - the user, 1 Jan 2027)
  const STRIP_STONES = { w15: 0 }, borderStones = id => STRIP_STONES[id] === 0 ? 0 : 1;
  const standRocks = (field, o, keep) => {
    const parts = rockPartsOf(); if (!parts.length) return;
    const groundH = world.stoneH ? (x, z) => world.terrainH(x, z) - world.stoneH(x, z) : world.terrainH;   // (DIRT-STRIP: the drawn ground, not a stone's body)
    const PO = world.premises && world.premises.overlay, pavedNear = PO && PO.pavedNear ? PO.pavedNear : null;   // G1003
    let seed = (o.seed * 7919 + 17) >>> 0; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const rr = (a, b) => a + (b - a) * rnd();
    const band = Math.max(o.band, 0.6), N = Math.min(3000, Math.round(o.len * 1.4));
    const padL = typeof STRIP_MICRO !== 'undefined' && STRIP_MICRO.padOf ? STRIP_MICRO.padOf(o.id) : 0;
    const rows = [];
    if (o.border !== 0) for (let i = 0; i < N * 3 && rows.length < N; i++) {   // (WS-873: a strip whose record says stones: 0 has none beside it)
      const u = rr(-2, o.len + 2), v = (rnd() < 0.5 ? -1 : 1) * rr(o.wid / 2 + 0.2, o.wid / 2 + band + 1.5);
      const w = o.toWorld(u, v), f = field.at(w[0], w[1]); const d = -f.dEdge;
      if (d < 0.2 || d > band + 1.5) continue;
      // not in a pond (G667: with the band no longer drawn over it, a pool beside 02/20 showed its stones afloat) - the
      // DRAWN water (waterDrawY: a lake's quad), not the physics' waterH, which there is dry: the runway's flatten dug
      // the ground under the DEM lake's plane
      { const wy = waterDrawY(w[0], w[1]); if (wy !== null && Number.isFinite(wy) && wy > world.terrainH(w[0], w[1]) - 0.05) continue; }
      // (WS-389: a strip with its own `stoneThin` loses its stones outward instead, none left at the end of their width `stoneW`; the same draws)
      if (rnd() > (o.thin > 0 ? Math.pow(Math.max(0, 1 - d / (band + 1.5)), o.thin) : 0.35 + 0.65 * Math.min(1, d / band))) continue;
      // (DIRT-STRIP, the Pilot 10 Nov: a bumpy strip's turnaround pads - the C172's U-turn swings 0.3 m past the edge there) no border
      // stone within 1.2 m of the edge along a pad (the stones are drawn only; nothing felt, but no wheel should run through one)
      if (padL > 0 && d < 1.2 && (u < padL || u > o.len - padL)) continue;
      const size = rr(0.07, 0.3) * (rnd() < 0.05 ? 2.5 : 1);
      if (o.thin > 0 && d < size / 2 + 0.1) continue;   // (WS-389: a big stone's own half stays off the strip too)
      // G1003 (A6-GROUND, the playtest: "rocks and debris lie on the taxiway and runway"): not on ANOTHER pavement, nor
      // within its own size + 0.5 m of one - a crossing strip, a taxiway, an apron butting on this band (Jolene's 24 m
      // taxiways meet the 45 m strips inside their 4 m band). The strip's own box is skipped by its id.
      if (pavedNear && pavedNear(w[0], w[1], size + 0.5, o.id)) continue;
      rows.push([w[0], w[1], rr(0, 6.3), size, Math.floor(rnd() * parts.length)]);
    }
    // (DIRT-STRIP) a bumpy strip's own stones on it, [x, z, size] (STRIP_MICRO.rocksOf: toward its edges, none in a rut)
    if (o.extra) for (const e of o.extra) { if (pavedNear && pavedNear(e[0], e[1], e[2] + 0.5, o.id)) continue; rows.push([e[0], e[1], rr(0, 6.3), e[2], Math.floor(rnd() * parts.length), e[3]]); }   // (e[3]: its width, the body's 2R)   // (G1003: not on a crossing pavement)
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sv = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    // a field stone (r[5]: 2R) is drawn as wide as its body - the part's footprint stretched to it, its height r[3] - so
    // the wheels' paraboloid (26b stoneUV) lies inside the drawn stone
    const svOf = (P, r, sc) => r[5] ? sv.set(r[5] / Math.max(0.05, P.bb[3] - P.bb[0]), sc, r[5] / Math.max(0.05, P.bb[5] - P.bb[2])) : sv.set(sc, sc, sc);
    // IN CELLS, CULLED, AND GONE UNDER A PIXEL (PERF 2026-09-23). The strip's stones were one
    // InstancedMesh a part a strip with frustumCulled off - every stone of every strip in the main
    // pass and in BOTH shadow passes, whatever the eye saw: 57 draws and 14 M triangles a frame on
    // Jolene, the near shadow's 60 m box included. Now the stones are split into ROCK_CELL metre
    // cells, each part of each cell its own mesh at the cell's centre with an honest sphere
    // (frustum-culled in every pass), and a cell is a LOD whose second level is nothing: gone where
    // its largest stone is under ~1.5 px at 1080p (730 x its size, past the cell's own reach).
    // A CELL'S STONES ARE BATCHES (AS4a M3, G923; G585's pattern): one THREE.BatchedMesh per (material, casts or not)
    // in a cell (one material for the pack's seven pictures since STRIP-STONES, rockPartsOf), holding every part that wears it, where each part x size class was an InstancedMesh of its
    // own - 148 main draws at the taxi. three culls each stone against each camera and shadow camera (the cell's
    // honest sphere was the instanced mesh's whole test); the same geometry, material values and matrices, in the
    // same cells, gone at the same distance. `?rockbatch=0` stands them the instanced way (the A/B).
    const ROCK_BATCH = !(typeof location !== 'undefined' && /[?&]rockbatch=0/.test(location.search || '')) && !!THREE.BatchedMesh;
    // a stone's shade: its outline at the ground (P.foot) as it stands - scaled, turned - and how many shades lie over one another there: each
    // takes its share, so two stones side by side are never darker than one
    const shadeOf = r => { const P = parts[r[4]], sc = r[3] / Math.max(0.05, P.bb[4] - P.bb[1]), s = svOf(P, r, sc), f = P.foot, co = Math.cos(r[2]), si = Math.sin(r[2]), ux = (f[0] + f[2]) / 2 * s.x, uz = (f[1] + f[3]) / 2 * s.z;
      return { x: r[0] + ux * co + uz * si, z: r[1] - ux * si + uz * co, co, si, hx: (f[2] - f[0]) / 2 * s.x * parts.shadeWide, hz: (f[3] - f[1]) / 2 * s.z * parts.shadeWide }; };
    const shadeN = new Map();
    if (parts.ring) { const A = rows.map(r => { const s = shadeOf(r); return { r, x: s.x, z: s.z, R: Math.max(s.hx, s.hz) }; }).sort((a, b) => a.x - b.x); let big = 0; for (const a of A) big = Math.max(big, a.R);
      for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length && A[j].x - A[i].x < A[i].R + big; j++) if (Math.hypot(A[j].x - A[i].x, A[j].z - A[i].z) < A[i].R + A[j].R) for (const q of [A[i].r, A[j].r]) shadeN.set(q, (shadeN.get(q) || 1) + 1); }
    const ROCK_CELL = 400, cellsOf = new Map();
    // WS-577 (STONE REACH, the user 23 Dec: 'stones are shown on 2 km without any culling or hiding... Grass disappears within 100 m'):
    // a cell went at its BIGGEST stone's 1.5 px plus the cell's own reach (half a 400 m cell's diagonal, to ~280 m), so a 7 cm stone
    // (1.5 px at ~50 m) stood to 330 m at least, and to 1-2 km in any cell holding one 0.75 m stone or a bumpy strip's field stone.
    // Now each stone goes to a SIZE CLASS with cells of its own size - [largest extent m, cell m] - so a cell's reach stays under its
    // own cut: A to 15 cm in 100 m cells, B to 30 cm in 200 m, C to 75 cm (the casters) and D (a strip's field stones, r[5], and
    // anything bigger) in 400 m. The same stones, matrices, batches, rings and casters - only grouped by size. ?stonereach=0 = the cells as before
    const STONE_REACH = !(typeof location !== 'undefined' && /[?&]stonereach=0/.test(location.search || ''));
    const SIZE_CLS = STONE_REACH ? [[0.15, 100], [0.3, 200], [0.75, 400], [Infinity, 400]] : [[Infinity, ROCK_CELL]];
    // (WS-577 the far stone: a class cell's second level, the same stones in the parts' far copies past reach + max(40 m, 60 x its biggest);
    //  the batches only - ?stonelod=0 without it)
    // PER STONE (Plateau 30, the user 23 Dec: 'Our new big objective is 30 fps at plateau, rolling and low flight'): the cell's far level
    // took over only past the WHOLE cell's reach (100-400 m cells), so every stone of the cell the eye stands in drew its full part - 1.88 M
    // triangles at w15's threshold (Perf Lead's 1060 split). Now each batch holds both copies of its parts and each stone wears its far copy
    // past its OWN distance (STONE_SW x its extent, floored at STONE_SW0 m: ~20 px at 1080p), swapped on the CPU when the eye has moved
    // (setGeometryIdAt: the same instance, matrix, material and cast). ?stonelod=cell = the cell's far level, ?stonelod=0 = no far copy.
    const STONE_LODQ = typeof location !== 'undefined' ? ((location.search || '').match(/[?&]stonelod=(\w+)/) || [])[1] : undefined;
    const STONE_LOD = STONE_REACH && ROCK_BATCH && STONE_LODQ !== '0' && !!(parts.farOf && parts.farOf.size);
    const STONE_PER = STONE_LOD && STONE_LODQ !== 'cell', STONE_SW = 50, STONE_SW0 = 8;
    // STONE-GRASS (the user 26 Dec: "on the stones around the runway, we could limit visibility as much as the grass. Atm the pebbles/rocks are going
    // much further than the grass, which looks odd"): a strip's stone under STONE_GRASS_BIG (1 m across) goes where the grass field goes - ONE
    // number, the field's own live reach (cover_ring.js FSET.reach: 100 m on the full rung, 50 m lean, x 'cover distance') - thinned like it: each
    // stone its own share of the last 30 % (0.7-1.0 x the reach, off its seed), so they drop one by one, never a line. Hidden in its batch
    // (setVisibleAt: the draw, the triangles and its shadow alike), on the CPU when the eye has moved 1.5 m, with the per-stone LOD's walk. The bigger
    // stones (landmarks, obstacles) keep their own reach; hit boxes are not drawn things and do not move. No grass field (cover off): as before.
    // ?stonegrass=0 = as before (the A/B)
    const STONE_GRASS = STONE_PER && !(typeof location !== 'undefined' && /[?&]stonegrass=0(?:&|$)/.test(location.search || '')), STONE_GRASS_BIG = 1.0;
    // (the field's reach x its height fade, FSET.agl: the grass thins out with the eye's height - 27 to 100 m on the full rung - and the stones with it)
    const stoneGrassR = () => { if (!STONE_GRASS || !grassField || !grassField.fadeSet) return 0; const S = grassField.get ? grassField.get() : null; if (!S || !S.on || S.off) return 0;
      const F = grassField.fadeSet(); return F && F.reach && F.reach.value > 0 && F.reach.value < 1e8 ? F.reach.value * Math.max(1e-3, F.agl ? F.agl.value : 1) : 0; };
    // STRIP-STONES (WS-873, the user 1 Jan 2027: "the rocks visibility around the runways to get the same settings as the grass. And maybe ... an option to
    // remove them"): EVERY border stone (drawn only, no body), big ones too, goes where the grass goes - and where the grass is off, so are they. The row
    // 'stones beside runways' keeps a share of them (each stone by its own number, live). A bumpy strip's field stones (r[5]: the wheels feel them) stay.
    const GRASS_OFF = -10, stoneGR = () => { if (!STONE_GRASS) return 0; const S = grassField && grassField.get ? grassField.get() : null; return !S ? 0 : !S.on || S.off ? GRASS_OFF : stoneGrassR(); };   // (no field at all, a bare fixture: every stone keeps its own reach)
    const stoneShare = () => { const k = typeof window !== 'undefined' ? window.STRIP_STONES_K : undefined; return k >= 0 ? k : 1; };
    const SGR = { frame: -1, r: 0 };   // (read once a frame, whatever the batches: the renderer's frame count)
    const stoneGrassNow = rd => { const fr = rd && rd.info && rd.info.render ? rd.info.render.frame : -2; if (fr !== SGR.frame || fr === -2) { SGR.frame = fr; SGR.r = stoneGR(); } return SGR.r; };
    // STONE-WALK (brutus-1's 3080 CPU, A0 24 Dec; ?stonewalk=0 = as before, for the A/B): WS-577's size classes stand ~7x the cells (574 against 83
    // round w15: 2925 objects against 481), and three r186's matrix walk visits every one of them every frame whatever its flags (a forced
    // walk multiplies each matrix: the scene's walk 3.2-3.35 ms a frame against 2.4-2.5 without the classes, World-rocks' probe on the 3080 -
    // the step's CPU). A cell never moves once stood (its matrices composed here, its local compose off; a repaint stands a new one), so its
    // root's walk is a no-op once placed - render_premises' SKIP_UMW way. Its LOD still picks its level from the eye; nothing drawn changes
    const STONE_WALK = !(typeof location !== 'undefined' && /[?&]stonewalk=0(?:&|$)/.test(location.search || ''));
    const STONE_NO_WALK = function () {};
    // STONE-PARK (A0 24 Dec, after STONE-WALK; ?stonepark=0 = as before): the ~0.3 ms STONE-WALK left on brutus-1's 3080 was three's LOD.update on
    // the 574 cells round w15 (against 83 without WS-577's classes), called in its projection every render - for cells most of which stand past
    // their cut, showing their empty level. BEFORE EACH RENDER of the scene (scene.onBeforeRender: after three's walk, before its projection; the
    // animals' farGather way) a cell whose LEVEL ROUND ITS EYE is the empty one for THIS render's camera is parked: its update off, every level
    // hidden (its empty level draws nothing either), so the projection steps over it. Three's own test is the 3-D distance / camera.zoom >= cut
    // (hysteresis 0, every level before the cut nearer than it); a cell parks only when its LEVEL distance - the flat one, never more than the
    // 3-D one - is past cut x max(1, zoom): then three's answer is the empty level for sure. Back in reach, its update is on again and three
    // picks its level in the same projection. Nothing drawn changes, in any camera (cube faces, the mirror, a capture's own)
    const STONE_PARK = !(typeof location !== 'undefined' && /[?&]stonepark=0(?:&|$)/.test(location.search || ''));
    const stoneParkReg = (obj, cut) => {
      if (!STONE_PARK || !obj.isLOD || !(obj.levels.length > 1) || !(cut > 0)) return;
      let P = scene.userData.stonePark;
      if (!P) {
        P = scene.userData.stonePark = { cells: [], parked: 0, renders: 0 };
        const prev = scene.onBeforeRender;
        scene.onBeforeRender = function (renderer, sc, cam) { if (prev) prev.apply(this, arguments); try { stonePark(P, sc, cam); } catch (e) {} };
      }
      const m = obj.matrixWorld.elements; P.cells.push({ obj, x: m[12], z: m[14], c2: cut * cut, parked: false });
    };
    const stonePark = (P, sc, cam) => {
      const m = cam && cam.matrixWorld && cam.matrixWorld.elements; if (!m) return;
      const zz = cam.zoom > 1 ? cam.zoom * cam.zoom : 1, ex = m[12], ez = m[14], C = P.cells; let k = 0, n = 0;
      for (let i = 0; i < C.length; i++) {
        const c = C[i], o = c.obj;
        if (o.parent !== sc) { if (c.parked) { c.parked = false; o.autoUpdate = true; } if (o.parent) C[k++] = c; continue; }   // (a repaint's cell gone: dropped)
        C[k++] = c;
        const dx = c.x - ex, dz = c.z - ez, out = dx * dx + dz * dz >= c.c2 * zz;
        if (out !== c.parked) {
          c.parked = out;
          if (out) { o.autoUpdate = false; const lv = o.levels; for (let j = 0; j < lv.length; j++) lv[j].object.visible = false; o._currentLevel = lv.length - 1; }
          else o.autoUpdate = true;   // (three's update, in this render's projection, shows its level)
        }
        if (out) n++;
      }
      C.length = k; P.parked = n; P.renders++;
    };
    const extOf = r => STONE_REACH ? Math.max(r[3], r[5] || 0) : r[3];   // a field stone is as wide as its body (r[5], 2R): its extent on screen
    for (const r of rows) { let ci = r[5] ? SIZE_CLS.length - 1 : SIZE_CLS.findIndex(c => extOf(r) <= c[0]); if (ci < 0) ci = SIZE_CLS.length - 1; const C = SIZE_CLS[ci][1];
      const k = ci + ':' + Math.floor(r[0] / C) + ',' + Math.floor(r[1] / C); let a = cellsOf.get(k); if (!a) { cellsOf.set(k, a = []); a.cls = ci; } a.push(r); }
    for (const cellRows of cellsOf.values()) {
      const yOf = r => { const P = parts[r[4]], h0 = Math.max(0.05, P.bb[4] - P.bb[1]), sc = r[3] / h0; return groundH(r[0], r[1]) - P.bb[1] * sc - r[3] * (parts.bury || 0.15); };   // a third in the ground (the user, 9 Nov)
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity, y0 = Infinity, y1 = -Infinity, big = 0, lo = Infinity;
      const ys = cellRows.map(r => { const y = yOf(r); x0 = Math.min(x0, r[0]); x1 = Math.max(x1, r[0]); z0 = Math.min(z0, r[1]); z1 = Math.max(z1, r[1]); y0 = Math.min(y0, y); y1 = Math.max(y1, y); big = Math.max(big, extOf(r)); lo = Math.min(lo, extOf(r)); return y; });
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2, reach = Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2;
      const grp = new THREE.Group(); let ringM = null, grpFar = null;
      // the rings (THE RING ON THE GROUND, rockPartsOf): one mesh a cell, each a 3 x 3 grid draped on terrainH, 2 cm over it, turned and sized to its stone (shadeOf),
      // drawn after the strips (their renderOrder ~2: the pavement is a blended draw)
      if (parts.ring) {
        const pos = [], uv = [], col = [], idx = [];
        cellRows.forEach(r => {
          const s = shadeOf(r), b = pos.length / 3, a = 1 / Math.max(1, shadeN.get(r) || 1);
          for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
            const u = (i - 1) * s.hx, v = (j - 1) * s.hz, x = s.x + u * s.co + v * s.si, z = s.z - u * s.si + v * s.co;
            pos.push(x - cx, groundH(x, z) + 0.02 - cy, z - cz); uv.push(i / 2, j / 2); col.push(1, 1, 1, a);
          }
          for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const a = b + j * 3 + i; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); }
        });
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx);
        g.computeBoundingSphere();
        ringM = new THREE.Mesh(g, parts.ring); ringM.renderOrder = 3; ringM.name = 'rocks:ring:' + o.id; ringM.castShadow = false; ringM.receiveShadow = false;
        grp.add(ringM);
      }
      // NO SHADOW UNDER HALF A METRE (G667, the playtest's cut list): a 7-30 cm stone's shadow is a few texels
      // of either map, and every stone was a caster in both - the ones of 0.5 m and more (the 5 % drawn 2.5x,
      // about 2 % of them) keep theirs, in a mesh of their own
      if (ROCK_BATCH) {
        const bat = new Map();   // (material, casts) -> { mat, one: it binds the pack's pictures, cast, geos: Set, list: [[geo, matrix]] }
        cellRows.forEach((r, ri) => {
          const P = parts[r[4]], h0 = Math.max(0.05, P.bb[4] - P.bb[1]), sc = r[3] / h0, cast = r[3] >= 0.5;
          q.setFromAxisAngle(up, r[2]); p.set(r[0] - cx, ys[ri] - cy, r[1] - cz); svOf(P, r, sc); mtx.compose(p, q, sv);
          for (const part of P.parts) {
            const mat = part.one || part.mat, k = mat.uuid + (cast ? '|c' : '|n');
            let B = bat.get(k); if (!B) bat.set(k, B = { mat, one: !!part.one, cast, geos: [], list: [] });
            if (!B.geos.includes(part.geo)) B.geos.push(part.geo);
            B.list.push([part.geo, mtx.clone(), extOf(r), !!r[5]]);   // (WS-873: a body the wheels feel)
          }
        });
        const mkBatches = (geoOf, into, far) => { const made = [];
        for (const B of bat.values()) {
          const per = STONE_PER && !far, fg = per ? B.geos.map(g => parts.farOf.get(g) || g) : null;
          const gs = per ? B.geos.concat(fg.filter((g, i) => g !== B.geos[i])) : B.geos.map(geoOf);
          let nv = 0, ni = 0; for (const g of gs) { nv += g.attributes.position.count; ni += g.index ? g.index.count : 0; }
          const bm = new THREE.BatchedMesh(B.list.length, nv, ni, B.one ? B.mat : parts.footed ? parts.footed(MATLIB.variant(THREE, B.mat, 'batch')) : MATLIB.variant(THREE, B.mat, 'batch'));
          const idOf = new Map(gs.map(g => [g, bm.addGeometry(g)])), ids = new Map(B.geos.map((g, i) => [g, idOf.get(per ? g : gs[i])]));   // (a part -> its id in THIS batch: the far level's batch holds the far copies)
          const L = per ? { near: [], far: [], x: [], z: [], sw2: [], cur: [], eye: null, small: [], deco: [], sh: [], th: [], vis: [] } : null;
          for (const [g, m4, ext, body] of B.list) { const i = bm.addInstance(ids.get(g)); bm.setMatrixAt(i, m4);
            if (L) { const sw = Math.max(STONE_SW0, STONE_SW * ext); L.near.push(ids.get(g)); L.far.push(idOf.get(parts.farOf.get(g) || g)); L.x.push(cx + m4.elements[12]); L.z.push(cz + m4.elements[14]); L.sw2.push(sw * sw); L.cur.push(ids.get(g));
              L.small.push(ext < STONE_GRASS_BIG); L.deco.push(!body); { const f = Math.sin(L.x[L.x.length - 1] * 39.346 + L.z[L.z.length - 1] * 11.135) * 24634.6345; L.sh.push(f - Math.floor(f)); } { const h = Math.sin(L.x[L.x.length - 1] * 12.9898 + L.z[L.z.length - 1] * 78.233) * 43758.5453; L.th.push(0.7 + 0.3 * (h - Math.floor(h))); } L.vis.push(true); } }
          if (L) { // the eye's camera only (a reflection's square cube faces would swap them back and forth each frame), when it has moved 1.5 m
            L.to = (ex, ez, GR0) => { L.eye = [ex, ez]; const GR = L.gr = GR0 !== undefined ? GR0 : stoneGR(), K = L.k = stoneShare();
              for (let i = 0; i < L.cur.length; i++) { const dx = L.x[i] - ex, dz = L.z[i] - ez, d2 = dx * dx + dz * dz;
                const v = !(L.deco[i] && (L.sh[i] >= K || GR === GRASS_OFF)) && !(GR > 0 && (L.small[i] || L.deco[i]) && d2 > GR * GR * L.th[i] * L.th[i]); if (v !== L.vis[i]) { L.vis[i] = v; bm.setVisibleAt(i, v); }   // (STONE-GRASS)
                if (!v) continue;
                const w = d2 < L.sw2[i] ? L.near[i] : L.far[i]; if (w !== L.cur[i]) { L.cur[i] = w; bm.setGeometryIdAt(i, w); } } };
            bm.onBeforeRender = function (a, b, cam, d, e) { if (cam && cam.isPerspectiveCamera && cam.aspect !== 1) { const m = cam.matrixWorld.elements; if (!L.eye || (m[12] - L.eye[0]) ** 2 + (m[14] - L.eye[1]) ** 2 > 2.25 || (STONE_GRASS && Math.abs(stoneGrassNow(a) - (L.gr || 0)) > 1.5) || stoneShare() !== L.k) L.to(m[12], m[14], STONE_GRASS ? stoneGrassNow(a) : 0); }
              return THREE.BatchedMesh.prototype.onBeforeRender.call(this, a, b, cam, d, e); };
            L.all = far => { L.eye = null; for (let i = 0; i < L.cur.length; i++) { const w = far ? L.far[i] : L.near[i]; if (w !== L.cur[i]) { L.cur[i] = w; bm.setGeometryIdAt(i, w); } } };   // (GATE MATLIB)
            bm.userData.stoneLod = L; }
          bm.perObjectFrustumCulled = true; bm.sortObjects = false;   // three's per-stone culling, each camera; opaque, no sort
          bm.castShadow = B.cast; bm.receiveShadow = true; bm.name = 'rocks:' + o.id;
          bm.userData.geos = gs;   // geometry id -> geometry (GATE MATLIB reads the stones back)
          if (far) bm.userData.far = true;
          into.add(bm); made.push(bm);
        }
        return made; };
        grp.userData.rockBatches = mkBatches(g => g, grp, false);
        if (STONE_LOD && !STONE_PER) { grpFar = new THREE.Group(); grp.userData.rockBatchesFar = mkBatches(g => parts.farOf.get(g) || g, grpFar, true);
          if (ringM) { const rf = new THREE.Mesh(ringM.geometry, ringM.material); rf.renderOrder = ringM.renderOrder; rf.name = ringM.name; rf.castShadow = false; rf.receiveShadow = false; grpFar.add(rf); } }
      } else
      parts.forEach((P, pi) => {
        const h0 = Math.max(0.05, P.bb[4] - P.bb[1]);
        for (const bigSet of [false, true]) {
        const idx = []; cellRows.forEach((r, i) => { if (r[4] === pi && (r[3] >= 0.5) === bigSet) idx.push(i); }); if (!idx.length) continue;
        for (const part of P.parts) {
          const im = new THREE.InstancedMesh(part.geo, part.mat, idx.length);
          idx.forEach((ri, i) => { const r = cellRows[ri], sc = r[3] / h0; q.setFromAxisAngle(up, r[2]); p.set(r[0] - cx, ys[ri] - cy, r[1] - cz); svOf(P, r, sc); im.setMatrixAt(i, mtx.compose(p, q, sv)); });
          im.instanceMatrix.needsUpdate = true; im.castShadow = bigSet; im.receiveShadow = true; im.name = 'rocks:' + o.id;
          if (THREE.Sphere) im.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), reach + 3 * Math.max(0.5, big));
          else im.frustumCulled = false;
          grp.add(im);
        }
        }
      });
      let obj = grp;
      // gone where the cell's largest stone is under ~1.5 px at 1080p, past the cell's own reach (WS-577: a size class's cell floors at its 7 cm, not at 0.3 m)
      const cut = reach + 730 * Math.max(STONE_REACH ? 0.07 : 0.3, big);
      const near = grpFar ? reach + Math.max(40, 60 * big) : null;
      if (THREE.LOD) { obj = new THREE.LOD(); obj.addLevel(grp, 0); if (grpFar && near < cut) obj.addLevel(grpFar, near); obj.addLevel(new THREE.Group(), cut); }
      obj.name = 'rocks:' + o.id; obj.position.set(cx, cy, cz);
      obj.userData.rockBatches = (grp.userData.rockBatches || []).concat(grp.userData.rockBatchesFar || []);   // the repaint disposes them (a batch owns its buffers; the far level's too)
      obj.userData.stones = { cls: cellRows.cls, n: cellRows.length, lo, big, reach, near, cut, per: STONE_PER };   // (WS-577: the size class, its stones and where they go)
      // WS-154 (PERF-LEAD 3 Dec, perf-lead-31; the walk probe: the new sites' rock fields rocks:w9-w15 composed their matrices
      // every frame, +200 of the census's updateMatrix rise): a field never moves once built (a repaint builds a new one) - its
      // matrices composed here once, its local compose off. Nothing of the rocks changes: their place, look and models are as built
      obj.updateMatrixWorld(true); obj.traverse(o => { o.matrixAutoUpdate = false; });
      if (STONE_WALK) obj.updateMatrixWorld = STONE_NO_WALK;   // (STONE-WALK: placed for good - out of the frame's matrix walk)
      stoneParkReg(obj, cut);   // (STONE-PARK: past its cut, three's projection steps over it; before the add - GATE ROCKDARK / MATLIB lift standRocks to its scene.add)
      scene.add(keep(obj));
    }
  };
  const rocksWhenReady = job => { ROCK_JOBS.push(job); if (treeSettleOf) treeSettleOf().then(() => afterBuild(() => { const i = ROCK_JOBS.indexOf(job); if (i >= 0) { ROCK_JOBS.splice(i, 1); job(); } })).catch(() => {}); };
  // THE RENDERER FLAG (W0.5b): the module picks a variant per material on it
  const TSL_ON = !!(renderer && renderer.isWebGPURenderer);
  // THE ATMOSPHERE (SKY S3): Hillaire's model in atmo.js draws the sky and
  // feeds the lights; absent (the headless gate) or refused (the TSL flag,
  // no WebGL target) the painted dome and the interim dimmer stand in.
  const ATMO_ON = (typeof ATMO !== 'undefined') && ATMO.init(renderer);
  // the card's anisotropy, asked of whichever renderer this is (the node
  // renderer answers on itself, after init)
  const MAX_ANISO = (renderer && renderer.capabilities && renderer.capabilities.getMaxAnisotropy) ? renderer.capabilities.getMaxAnisotropy()
                  : (renderer && renderer.getMaxAnisotropy) ? renderer.getMaxAnisotropy() : 8;
  // the fog wall hid the analytic ring's edge at 5.2 km; an island's edge is the sea (the user: "remove the fog")
  // THE FOG (S4): under the atmosphere the world's distance is the aerial
  // perspective (atmo.js's one splice in every fogged material) and this
  // object is only what defines USE_FOG - a sentinel a light-year out. The
  // painted haze walls (600-5200 m; 20-90 km on an island) stand only when
  // the atmosphere is off (the TSL flag, the headless gate).
  scene.fog = ATMO_ON && ATMO.installed ? new THREE.Fog(C(HAZE), 1e9, 2e9)
            : world.island ? new THREE.Fog(C(HAZE), 20000, 90000) : new THREE.Fog(C(HAZE), 600, 5200);
  scene.add(camera);

  // Sky shader, factored out because the W18 environment bake below renders the
  // very same dome into a cube map: ONE source of truth for the golden hour, so
  // a reflection can never drift from the sky it is supposed to be reflecting.
  //
  // `encode` is the bake variant. This shader writes gl_FragColor by hand and
  // includes none of three's chunks, so on screen nothing converts its output
  // (the palette was tuned against exactly that). The PMREM target is a
  // half-float LINEAR one (r186; it was RGBE on r128, where a hand-written
  // alpha of 1.0 read as an exponent and turned every Standard material pure
  // black — W18's afternoon), so the bake variant has one job: linearise.
  // THE SAME DOME IN TSL (W0.5b, the first material of the port; tools/_tsl.html
  // is the bench that proved it to 1 code on both backends). One node material
  // serves both variants: the palette is DISPLAY values, so the node hands the
  // output stage the decoded value — on the canvas the stage encodes it back
  // to the authored bytes, in the PMREM target (no encode) it is the linear
  // radiance the bake variant wanted. `uniforms` keeps the GLSL shape (.value
  // on each) so the rig rows and the switchboard read and write it unchanged.
  const skyMatTSL = (encode, extra) => {
    const T = THREE.TSL;
    const U = { uTop: T.uniform(C(0x3f7fbe)), uMid: T.uniform(C(0x9dc4dd)),
                uHaze: T.uniform(C(HAZE)), uSun: T.uniform(SUN_SKY), uSunCol: T.uniform(C(SUNC)), uDim: T.uniform(1.0) };
    const dome = T.Fn(() => {
      const d = T.normalize(T.positionWorld.sub(T.cameraPosition));
      const h = d.y;
      let col = T.mix(U.uHaze, U.uMid, T.smoothstep(-0.01, 0.20, h));
      col = T.mix(col, U.uTop, T.smoothstep(0.13, 0.80, h));
      col = T.mix(col, U.uHaze.mul(0.82), T.smoothstep(0.0, -0.30, h));
      const sd = T.max(T.dot(d, T.normalize(U.uSun)), 0.0);
      const glow = T.pow(sd, 900.0).mul(3.0).add(T.pow(sd, 14.0).mul(0.42)).add(T.pow(sd, 3.0).mul(0.13));
      return T.colorSpaceToWorking(col.add(U.uSunCol.mul(glow)).mul(U.uDim), THREE.SRGBColorSpace);
    });
    const m = new THREE.MeshBasicNodeMaterial({ userData: { progOwner: 'sky / dome / sky (TSL)' } });
    m.colorNode = dome();
    m.side = THREE.BackSide; m.depthTest = false; m.depthWrite = false; m.fog = false;
    m.uniforms = U;
    if (extra) Object.assign(m, extra);
    return m;
  };
  const skyMat = (encode, extra) => (TSL_ON ? skyMatTSL : skyMatGLSL)(encode, extra);
  const skyMatGLSL = (encode, extra) => new THREE.ShaderMaterial(Object.assign({ userData: { progOwner: 'sky / dome / sky (GLSL)' },
      uniforms: { uTop:{value:C(0x3f7fbe)}, uMid:{value:C(0x9dc4dd)},
                  uHaze:{value:C(HAZE)}, uSun:{value:SUN_SKY}, uSunCol:{value:C(SUNC)}, uDim:{value:1.0} },
      vertexShader: `varying vec3 vD;
        void main(){ vD = (modelMatrix * vec4(position,1.0)).xyz - cameraPosition;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 uTop,uMid,uHaze,uSunCol,uSun; uniform float uDim; varying vec3 vD;
        void main(){
          vec3 d = normalize(vD);
          float h = d.y;
          vec3 col = mix(uHaze, uMid, smoothstep(-0.01, 0.20, h));
          col = mix(col, uTop, smoothstep(0.13, 0.80, h));
          col = mix(col, uHaze * 0.82, smoothstep(0.0, -0.30, h));
          float sd = max(dot(d, normalize(uSun)), 0.0);
          col += uSunCol * (pow(sd, 900.0) * 3.0 + pow(sd, 14.0) * 0.42 + pow(sd, 3.0) * 0.13);
          gl_FragColor = vec4(col * uDim, 1.0);   // INTERIM S2: the painted day fades through twilight (atmo.js replaces this dome)
          ` + (encode ? `
          // This palette is authored in DISPLAY space: the on-screen dome
          // writes gl_FragColor raw into an sRGB-encoded target and nothing
          // converts it, which is what the colours were tuned against. A
          // reflection probe, though, must hold scene-LINEAR radiance — hand
          // the same numbers to the PBR pipeline as linear and every surface
          // reflects a sky about 2.4x too bright, which reads as chrome: the
          // C172's white-and-teal livery vanished under a mirror of sky and
          // grass. Linearise here, in the bake variant only.
          gl_FragColor = vec4(mix(pow((gl_FragColor.rgb + 0.055) / 1.055, vec3(2.4)),
                                  gl_FragColor.rgb / 12.92, step(gl_FragColor.rgb, vec3(0.04045))), 1.0);` : '') + `
        }`,
      side: THREE.BackSide, depthTest: false, depthWrite: false, fog: false }, extra));

  { // sky dome — parented to the camera so it never runs out
    const sky = new THREE.Mesh(new THREE.SphereGeometry(2, 32, 20), ATMO_ON ? ATMO.domeMat() : skyMat(false));
    sky.renderOrder = -1000; sky.frustumCulled = false;
    camera.add(sky);
    worldSky = sky;                 // the switchboard below needs a handle
  }

  // ---- W18: the reflection map -------------------------------------------
  // A PMREM cube baked ONCE at boot from a throwaway scene holding this world's
  // own sky dome plus a ground hemisphere. No HDRI file, no network, nothing to
  // ship — and the reflections are of THIS sky, at THIS hour, by construction.
  // Assigned to scene.environment, which in r128 reaches MeshStandardMaterial
  // and nothing else: the whole Lambert world (terrain, trees, buildings) is
  // untouched, and the two surfaces that were already Standard — the water and,
  // from W18, the aircraft skin — pick it up for free.
  // `toneMapped = false` on both bake materials for the same reason the impostor
  // atlas needs it: the cube is LINEAR data that gets tone mapped once, later,
  // when the reflection is drawn. Bake it tone mapped and every reflection is
  // ACES-flattened twice and reads chalky.
  // the occlusion factor every ambient-from-below in this project is scaled
  // by, hoisted here because BOTH the environment bake and the hemisphere
  // light below need it, and they must never disagree
  const gb = (typeof window !== 'undefined' && window.LIGHT_RIG)
    ? window.LIGHT_RIG.groundBounce() : 1;
  // ---- THE GROUND UNDER THE CRAFT (2026-09-22) -----------------------------
  // The probe's cap was ONE colour for ever - the upland green 0x6d7a45, judged
  // for a belly over grass (W18) - and it lit every Standard material on the
  // aeroplane from below wherever it stood: measured on a grey sphere beside
  // the craft parked on Jolene's CONCRETE apron (tools/light_shot.js), the
  // probe alone put G / mean(R, B) = 1.42 on its underside (the sun 1.0, the
  // hemisphere's ground half 1.15), the cabin's dash took the same cap from
  // below (G436.6 gave the cabin its own neutral probe - the special case of
  // this). The ambient from below is the ground the craft is over: its albedo
  // by the world's SURFACE class (linear rgb - the grass keeps the number every
  // belly was judged with; the concrete is the apron set's measured mean,
  // the pavement's concreteD; the sand the beach set's), sampled over the
  // disc the belly sees (a ring of 16 points, its radius the height above the
  // ground, 6 m on the stand), averaged, and eased over a second so a coast or
  // an apron's edge is never a step. ONE keeper: the probe reads it at every
  // bake and re-bakes when it moved (atmo.js makeProbe o.cap). The world's
  // hemisphere keeps its row's ground half: it is the WORLD's ambient (the
  // walls, the slopes, the undersides of the canopy) and does not follow one
  // aeroplane about; on the craft it is a third of the cap's strength.
  // WATER IS NOT ITS ALBEDO. The cap is the RADIANCE the belly sees, and over water almost none of
  // that is the sea's own 0.03: it is the sky, reflected - Fresnel is 2 % straight down and climbs
  // to 1 at the grazing angles that fill most of a belly's cone, so the effective value is ~0.07
  // and BLUE. At the sea's diffuse albedo the belly went to 42/58/68 under the whole rig (grass
  // gave 77/91/68): a hole under a floatplane. This is a judgement, like the ground bounce, and it
  // is the one number here a user's eye may want to move.
  const GROUND_ALBEDO = {
    GRASS: [0.153, 0.194, 0.060], FOREST_FLOOR: [0.060, 0.070, 0.030], ROCK: [0.200, 0.190, 0.170],
    SCREE: [0.190, 0.170, 0.130], WATER: [0.048, 0.068, 0.100], PAVED: [0.251, 0.230, 0.190],
    GRAVEL: [0.190, 0.150, 0.110], SAND: [0.283, 0.237, 0.196],
    // SNOW-MUD (13 Nov): snow's albedo 0.8-0.9 fresh, ~0.7 old and packed, 0.5-0.6 wet (a little blue); mud a dark wet soil
    SNOW_PACKED: [0.700, 0.720, 0.760], SNOW_POWDER: [0.800, 0.820, 0.860], SNOW_WET: [0.550, 0.570, 0.610],
    MUD_FIRM: [0.100, 0.080, 0.058], MUD_SOFT: [0.070, 0.055, 0.040],
  };
  const GU = { alb: GROUND_ALBEDO.GRASS.slice(), target: GROUND_ALBEDO.GRASS.slice(), cls: 'GRASS', r: 6, tick: 0, mix: {}, last: 0, pin: null };
  const capOf = () => GU.pin || GU.alb;   // the cap the probe bakes over: the ground, or a pinned colour (the A/B below)
  const GU_NAMES = Object.keys(GROUND_ALBEDO);
  const guClassAt = (x, z) => {
    const s = world.surface ? world.surface(x, z) : -1;
    const k = (world.SURFACE && s >= 0) ? GU_NAMES.find(n => world.SURFACE[n] === s) : null;
    return k || 'GRASS';
  };
  // THE EASE IS ON THE WALL CLOCK, NOT ON FRAMES. A per-frame 1/60 eased at the frame rate: in the
  // headless rig (~15 fps) the cap was still a quarter of the way back to concrete eight seconds
  // after the craft stood on grass. tau = 1 s, measured with performance.now().
  function groundUnderUpdate(cg) {
    if (!cg) return;
    const now = (typeof performance !== 'undefined') ? performance.now() : Date.now();
    const dt = GU.last ? Math.min(0.5, (now - GU.last) / 1000) : 1 / 60;
    GU.last = now;
    if ((GU.tick++ % 6) === 0) {
      // the disc: the centre, 5 at half the radius, 10 at the radius (r = the height above the ground, 6 m at least, 400 m at most)
      const gy = world.terrainH(cg[0], cg[2]), r = Math.max(6, Math.min(400, cg[1] - gy));
      GU.r = r;
      const mix = {}; let n = 0;
      const tally = (x, z) => { const k = guClassAt(x, z); mix[k] = (mix[k] || 0) + 1; n++; };
      tally(cg[0], cg[2]);
      for (let i = 0; i < 5; i++) { const a = i * 2 * Math.PI / 5; tally(cg[0] + 0.5 * r * Math.cos(a), cg[2] + 0.5 * r * Math.sin(a)); }
      for (let i = 0; i < 10; i++) { const a = (i + 0.5) * 2 * Math.PI / 10; tally(cg[0] + r * Math.cos(a), cg[2] + r * Math.sin(a)); }
      const t = [0, 0, 0]; let top = null;
      for (const k in mix) { const w = mix[k] / n, a = GROUND_ALBEDO[k]; t[0] += w * a[0]; t[1] += w * a[1]; t[2] += w * a[2]; if (!top || mix[k] > mix[top]) top = k; }
      GU.target = t; GU.cls = top; GU.mix = mix;
    }
    const k = 1 - Math.exp(-dt / 1.0);               // eased over a second
    for (let i = 0; i < 3; i++) GU.alb[i] += (GU.target[i] - GU.alb[i]) * k;
  }
  // ---- THE WORLD'S MEAN ALBEDO (2026-09-22) --------------------------------
  // The hemisphere's ground half used to be a hex per rig row. It is the world's own ground now,
  // and the number is MEASURED ONCE, where the data lives:
  //   an island  the imagery. G485 already walks isla.albedo cell by cell to normalise the splat's
  //              sets to it (splat_ground normGains, stride 7, sRGB -> linear, land cells only);
  //              the grand mean rides out of that same pass as SPL.api.albedoMean(). A second walk
  //              here would be a second definition of one measurement, and they would drift.
  //   otherwise  the SURFACE classifier over the world's own bounds through GROUND_ALBEDO (the
  //              table above) - a 24 x 24 lattice, land classes only, WATER left out for the same
  //              reason the imagery pass leaves it out: the sea is not the ground this term stands
  //              for. This is the analytic world's answer, and the bench stubs'.
  // Cached: a world's mean ground does not change. `pin` is the A/B (see hemiGndPin below).
  // THE TWO SOURCES ARE NOT ON THE SAME SCALE, and the readout prints both so it is a measured
  // fact rather than a claim. The imagery is surface REFLECTANCE (Landsat, visible bands: dense
  // conifer 0.026 luma - vegetation really is that dark to the eye); GROUND_ALBEDO is the look
  // table, whose GRASS was pinned at G495 to the exact colour a year of bellies had been judged
  // against (0x6d7a45, luma 0.175) rather than to a measurement. On Jolene the classifier reads
  // ~4x the imagery, so a world with no imagery gets a correspondingly stronger bounce. The
  // imagery wins wherever it exists (it is the measurement); the gain is the lever if it must move.
  const WALB = { v: null, src: 'none', pin: null, img: null, cls: null };
  function albedoFromImagery() {
    if (WALB.img) return WALB.img;
    try {
      const sp = groundApi && groundApi.splat && groundApi.splat();
      const m = sp && sp.albedoMean && sp.albedoMean();
      if (m && (m[0] + m[1] + m[2]) > 1e-6) return (WALB.img = m);
    } catch (e) {}
    return null;
  }
  function albedoFromClassifier() {
    if (WALB.cls) return WALB.cls;
    if (!world.surface || !world.SURFACE) return null;
    const B = world.bounds, N = 24, t = [0, 0, 0]; let n = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = B.x0 + (i + 0.5) / N * (B.x1 - B.x0), z = B.z0 + (j + 0.5) / N * (B.z1 - B.z0);
      const k = guClassAt(x, z); if (k === 'WATER') continue;
      const a = GROUND_ALBEDO[k]; t[0] += a[0]; t[1] += a[1]; t[2] += a[2]; n++;
    }
    return n ? (WALB.cls = [t[0] / n, t[1] / n, t[2] / n]) : null;
  }
  function worldAlbedo() {
    if (WALB.pin) return WALB.pin;
    if (WALB.v) return WALB.v;
    const im = albedoFromImagery();
    if (im) { WALB.v = im; WALB.src = 'imagery'; return im; }
    const cl = albedoFromClassifier();
    if (cl) { WALB.v = cl; WALB.src = 'classifier'; return cl; }
    return null;
  }
  const groundUnder = () => ({ cls: GU.pin ? 'PIN' : GU.cls, alb: capOf().slice(), target: GU.target.slice(), r: GU.r, mix: Object.assign({}, GU.mix), table: GROUND_ALBEDO });
  let envMap = null, probe = null;
  let envIn = null, probeIn = null, interiorView = false;   // A6: the cabin's own probe (a neutral cap), swapped in for the cockpit view
  yield 'sky';
  // PERF-WORLDBUILD (23 Nov 2026): HOSTB - A HOST'S BUDGET IS ARMED (window.FLYDIY_WORLD_BUDGET = { left: () => ms }: the world
  // built behind a live garage). Read once, here. The steps only such a host needs hang on it - the sky in five, the ground
  // colour's rows, the albedo, the island ground's parts, the far terrain's first cut, the water's tile; with none the
  // build's yields are the ones it had (the loading screen's text and bar are the yields').
  const HOSTB = typeof window !== 'undefined' && !!window.FLYDIY_WORLD_BUDGET;
  const hostDue = () => { const Bd = window.FLYDIY_WORLD_BUDGET; return !!(Bd && typeof Bd.left === 'function' && Bd.left() <= 0); };   // (asked only under HOSTB)
  if (ATMO_ON && THREE.PMREMGenerator && renderer && renderer.setRenderTarget) {
    // THE PROBE FOLLOWS THE SUN (S5). The sky-view LUT for the boot hour and
    // the dome's scale (K_SUN x the world's light unit - LIGHT_UNIT below is
    // pi) BEFORE the first cube is shot; then dayApply re-bakes it whenever
    // the sun has moved 1.5 deg (six minutes at 1x, six seconds at 60x) or
    // the day's dials changed - the window fix, and the water's and the
    // skin's. The cap under it is lit by the day (atmo.js groundIrradiance).
    ATMO.update(renderer, world.day, 0);
    // PERF-WORLDBUILD (23 Nov 2026): THE PROBE BAKE'S UNLINKED PROGRAM, LINKED BEHIND THE STEPS. The clouds' dome in the
    // probe's scene (CLOUDS.domeMesh: a 34 k fragment) first met the GPU inside the bake, and the draw blocked on its link:
    // 1.4 s of the 2.0 s this step froze a live garage at 5K (PERF-LEAD's profile, 23 Nov: gl.getProgramInfoLog <
    // getUniforms < renderBufferDirect; program 'sky / clouds / dome' into PMREM.cubeUv). Under a host with a budget that
    // can sleep (app.js FLYDIY_WORLD_WAIT), the same maker's mesh - the same text, the same attributes: the same program
    // key - goes to compileAsync HERE, as the bake will draw it (a bare scene: no light, no fog; a render target bound:
    // linear out, no tone map), the link runs behind the mist's work, and the step before the bake sleeps on what is left
    // of it ('sky: the probe programs'). Its material is kept (a program lives while a material holds it). A failure or
    // 20 s without an answer: the bake goes on and links it itself, as it did.
    let skyLink = null;
    if (HOSTB && window.FLYDIY_WORLD_ASYNC === true && typeof renderer.compileAsync === 'function' && THREE.WebGLRenderTarget && typeof CLOUDS !== 'undefined' && CLOUDS.domeMesh) {
      try { const wm = CLOUDS.domeMesh(0, 20, 24);
        if (wm) { const ws = new THREE.Scene(); ws.add(wm); const wrt = new THREE.WebGLRenderTarget(4, 4), prev = renderer.getRenderTarget(); let done = false, p = null;
          try { renderer.setRenderTarget(wrt); p = renderer.compileAsync(ws, camera); } finally { renderer.setRenderTarget(prev); }
          const fin = () => { done = true; };
          skyLink = { p: Promise.resolve(p).then(fin, fin), done: () => done, t0: performance.now(), mesh: wm, end() { ws.remove(wm); wrt.dispose(); wm.geometry.dispose(); } };
          scene.userData.skyLink = skyLink.stats = { linked: false, linkMs: null, sleptMs: null }; } }
      catch (e) { console.warn('sky: the probe programs: ' + (e && e.message)); skyLink = null; }
    }
    // PERF-WORLDBUILD (23 Nov 2026): THE SKY STEP IN FIVE under a host's budget (window.FLYDIY_WORLD_BUDGET - the world
    // built behind a live garage: this step was its 1.9 s freeze at 5K, 23 Nov): the tables, the mist field, the forest
    // mist (its map in steps of its own), the world's probe, the cabin's. Nothing between two of them reads what the
    // next makes (a frame there sees the sky the frames before 'sky' saw: no environment yet, or the world's). With no
    // host budget: one step, as it was - the loading screen's text and bar are the yields'.
    if (HOSTB) yield 'sky: the mist field';
    // F2: the mist's field - where the layer LIES, from this world's valley floors and water.
    // Once per world, here, because this is where the world's own fields are already in hand.
    try { const f = ATMO.bakeField && ATMO.bakeField(renderer, world); if (f) console.log('mist field: ' + f.N + '^2 in ' + f.ms.toFixed(0) + ' ms, band ceiling ' + f.yHi.toFixed(0) + ' m'); } catch (e) { console.warn('mist field: ' + e.message); }
    // FOREST-MIST (prototype, ?fmist only): where the pockets can sit, baked from the same land, into the same atlas
    if (HOSTB) yield 'sky: the forest mist';
    if (typeof FMIST !== 'undefined' && FMIST.ON) { try { if (HOSTB && FMIST.bakeSteps) yield* FMIST.bakeSteps(renderer, world, scene); else FMIST.bake(renderer, world, scene); } catch (e) { console.warn('forest mist: ' + e.message); } }
    if (typeof SKY_LIGHT !== 'undefined' && SKY_LIGHT.calibrate()) ATMO.U.scale.value = SKY_LIGHT.K().K_SUN * Math.PI;
    // G1460 (SOFT-GPU) NO SKY PROBE ON A SOFTWARE RENDERER: on SwiftShader the probe's PMREM poisons every Standard
    // material of the world - the ground, the trees, the sheds and the aeroplane drew BLACK at the stand (the Lambert far
    // terrain and the sky right), and with scene.environment taken away the same frame drew whole. No probe (null, the
    // path a world without ATMO takes for it), no cube bakes; the hemisphere and the sun light the world
    const softEnv = typeof window !== 'undefined' && window.GFX && window.GFX.soft && window.GFX.soft();
    if (HOSTB) yield 'sky: the probe';
    if (skyLink) { const tS = performance.now();   // (linkMs: from the hand-over to the link seen; sleptMs: the part this step slept - the host's log reads both)
      while (!skyLink.done() && performance.now() - skyLink.t0 < 20000) { window.FLYDIY_WORLD_WAIT = skyLink.p; yield 'sky: the probe programs'; }
      Object.assign(skyLink.stats, { linked: skyLink.done(), linkMs: Math.round(performance.now() - skyLink.t0), sleptMs: Math.round(performance.now() - tS) }); skyLink.end(); }
    probe = softEnv ? null : ATMO.makeProbe(renderer, { frameYaw: 0, cap: capOf, gb, pre: true, onSwap: t => { envMap = t; scene.environment = t; },   // the cap: THE GROUND UNDER THE CRAFT (above)
      // CLOUDS C3: the layer over the dome in the probe's scene (the water and the skin reflect the clouds),
      // re-baked as the clouds drift past the eye
      decorate: typeof CLOUDS !== 'undefined' && CLOUDS.domeMesh ? es => { const m = CLOUDS.domeMesh(0, 20, 24); if (m) es.add(m); } : null,
      dirty: typeof CLOUDS !== 'undefined' && CLOUDS.probeDirty ? () => CLOUDS.probeDirty() : null,
      baked: typeof CLOUDS !== 'undefined' && CLOUDS.probeBaked ? () => CLOUDS.probeBaked() : null });
    if (probe) probe.bake(world.day);
    // THE CABIN'S PROBE (A6, 2026-09-20 - the playtest: "a green tint on the dash and all light in
    // interior view. Maybe the reflection of a skydome with a lot of grass?"): yes - the world probe's
    // lower hemisphere is the upland-green cap (right for a belly over grass), and every Standard
    // material in the cabin took it as its ambient from below. The same sky over a NEUTRAL cap (the
    // cabin's own floor and walls, a dark warm grey) is the environment while the eye is in the cockpit
    // (app.js hands the view over through WORLD_RIG.interior); baked on the world probe's schedule.
    if (HOSTB) yield 'sky: the cabin probe';
    probeIn = softEnv ? null : ATMO.makeProbe(renderer, { frameYaw: 0, capHex: 0x3f3c38, gb, pre: true, onSwap: t => { envIn = t; if (interiorView) scene.environment = t; },
      decorate: typeof CLOUDS !== 'undefined' && CLOUDS.domeMesh ? es => { const m = CLOUDS.domeMesh(0, 20, 24); if (m) es.add(m); } : null });
    if (probeIn) probeIn.bake(world.day);
  } else {
  yield 'probe';
  if (THREE.PMREMGenerator && renderer && renderer.setRenderTarget) {
    const es = new THREE.Scene();
    const domeG = new THREE.SphereGeometry(20, 32, 20);
    if (ATMO_ON) {
      // the sky-view LUT for the boot hour, and the dome's scale (K_SUN x the
      // world's light unit - LIGHT_UNIT below is pi) BEFORE the cube is shot
      ATMO.update(renderer, world.day, 0);
      if (typeof SKY_LIGHT !== 'undefined' && SKY_LIGHT.calibrate()) ATMO.U.scale.value = SKY_LIGHT.K().K_SUN * Math.PI;
    }
    es.add(new THREE.Mesh(domeG, ATMO_ON ? ATMO.domeMat({ toneMapped: false, depthTest: true }) : skyMat(true, { toneMapped: false, depthTest: true })));
    // lower hemisphere: the sky shader fades to haze below the horizon, which is
    // right for a horizon and wrong for what an aircraft's underside actually
    // sees. One averaged upland green is honest for a static bake — the belly
    // should pick up ground bounce, not more sky.
    //
    // AND THE BOUNCE IS OCCLUDED, at the same measured fraction the shed uses
    // (LIGHT_RIG.groundBounce). Painted at full radiance this cap is a
    // half-dome of upland green pressed against the aeroplane's underside, and
    // it showed: measured on the wing in flight, the belly came back RGB
    // (14, 60, 34) — green, from a light source that is a solid colour and
    // never moves. A real belly sees ground it is itself shading, through air
    // that has already scattered most of it away.
    const grndG = new THREE.SphereGeometry(19.5, 24, 12, 0, 6.2832, Math.PI / 2, Math.PI / 2);
    // S3: under the physical sky the cap is LIT BY THE DAY - its level follows
    // the ground's irradiance (sun x T x cos + sky) relative to the alps
    // afternoon it was judged in, so a dusk bake does not carry a noon lawn
    // under the aeroplane (measured: a constant cap was 1000x the dusk sky and
    // lit every Standard material green from below)
    const capK = ATMO_ON ? (() => {
      const d = world.day, s = d.sun, T = [0, 0, 0], E = [0, 0, 0];
      const Eg = v => { ATMO.sunTransmittance(0, v[1], T); ATMO.skyIrradiance(0, v, E); return Math.max(0, v[1]) * (0.2126 * T[0] + 0.7152 * T[1] + 0.0722 * T[2]) + (0.2126 * E[0] + 0.7152 * E[1] + 0.0722 * E[2]); };
      const ref = Eg([0, Math.sin(33.4 * Math.PI / 180), Math.cos(33.4 * Math.PI / 180)]);
      return Math.min(1.5, Eg(s) / Math.max(1e-9, ref));
    })() : 1;
    es.add(new THREE.Mesh(grndG, new THREE.MeshBasicMaterial({ userData: { progOwner: 'sky / dome / ground cap (atmosphere off)' },  // pre-ok: the ATMO-off cap (P = 1 there)
      color: C(0xffffff).setRGB(capOf()[0], capOf()[1], capOf()[2]).multiplyScalar(gb).multiplyScalar(capK), side: THREE.BackSide,   // the one-shot bake: the table's grass (the craft has not stood anywhere yet)
      toneMapped: false, fog: false })));
    const pmrem = new THREE.PMREMGenerator(renderer);
    envMap = pmrem.fromScene(es, 0.035, 1, 100).texture;   // slight blur: a sky, not a mirror
    scene.environment = envMap;
    pmrem.dispose();
    domeG.dispose(); grndG.dispose();
  }
  }

  // THE WORLD'S RIG, DECLARED ONCE. It is read here and again by the tree
  // impostor bake ~550 lines down, which lights a white tree and freezes the
  // result into an atlas that is drawn as an UNLIT MeshBasicMaterial. That
  // atlas is therefore immune to every later lighting change: edit the rig
  // without editing the bake and the far forest stays lit for a world that no
  // longer exists — silently, and for ever, because nothing downstream can
  // tell you. Two literals that must agree are a bug waiting for its first
  // edit, so there is one.
  // shadowMin 540 = the reach dial's maximum (W0c.31, the user: "I'd rather
  // drop density than shadow fidelity"): the sun map always covers ±540 m,
  // so nothing inside it pops from shadow to none as the aircraft climbs
  const RIG = { skyCol: 0xbcd8f0, gndCol: 0x6a5a3c, hemi: 0.50, sun: 2.75, shadowMin: 540 };
  // the ground half's gain over the derivation (1 = the physics as measured); a row may dial it,
  // and 0 turns the world's bounce off altogether - the A/B that says what it is doing
  const GND_GAIN = 1;
  // THE LIGHT UNIT (W0.5a). r128 drew the world under the LEGACY light model,
  // where a directional or hemisphere intensity meant PI times what the
  // physical model — r186's only one — means (lights_pars_begin's
  // `irradiance *= PI`). The rows keep the numbers they were tuned in (2.75 /
  // 0.50; alps 2.8 / 0.274 — the F8 panel shows and edits those); the
  // conversion happens where a row reaches a light, here, once. The shed
  // needs none: it ran the physical model already (light_rig.js).
  const LIGHT_UNIT = Math.PI;
  // THE FOREST FLOOR (W0c.17): the ground under a canopy gets a fraction of
  // the sky, and a terrain painted as if it stood in the open is what makes
  // a stand float on it. The far tier already darkens the ground it stands
  // in for; this is the same idea inside it - the domain forest mask,
  // bilinear at 47 m a texel, so a stand's edge carries a soft apron of
  // shade a few tens of metres wide. Not a shadow (the sun's shadow map does
  // that inside its reach): an occlusion, which is why it does not move.
  const uFloor = { value: 0.30 };          // 0.3 by the user's word (W0c.23)
  // THE BLUR (W0c.31, the user: "the forest floor is now too detailed...
  // blurred, extend further, with a smoother transition"): the canopy map
  // is read at one mip level - 3.5 was ~11 m texels and every crown drew
  // its own disc on the ground; 5.5 is ~62 m, a stand's shade and not its
  // trees' - and the coverage ramp's knee sets how far the apron reaches
  // past the last crown. Both dials on the rig (floorBlur, floorEdge).
  const uFloorLod = { value: 5.5 }, uFloorEdge = { value: 0.26 };
  // THE CANOPY MAP (W0c.23). The floor term above darkened wherever the
  // BIOME CLASSIFIER said forest floor - the domain mask, 47 m a texel - and
  // the planter then rejects trees on the airfield corridor, the exclusion
  // zones, near water and wherever no stand tree is near: fields classified
  // forest and never planted were darkened, and at 0.3 those blobs read as
  // the shadows of ghosts ("you compute stuff based on the untrimmed
  // distribution" - exactly). The occlusion must come from the trees that
  // ARE there. So: a straight-down pass of the real tree quads - the same
  // proxies as the far cascade, their depth material told to face UP, which
  // makes the octahedral fold pick the crown's top view - over ±1400 m about
  // the eye into a 2048² map, re-rendered on 20 m of movement or when a
  // chunk lands, and the terrain darkens by the blurred coverage. Nothing
  // classified, nothing guessed: a texel is dark because a crown is over it.
  const COVER = { on: { value: 0 }, map: { value: null }, vp: { value: new THREE.Matrix4() },
                  rt: null, cam: null, at: null, dirty: true, half: 1400, size: 2048, island: 'off' };
  const U_UP = { value: new THREE.Vector3(0, 1, 0) }, U_NONEAR = { value: -1e6 };
  // THE FAR CASCADE (W0c.19). The sun's shadow map reaches ±105-540 m around
  // the aircraft, and the impostor band starts at 450 m: whatever the
  // impostor's own depth material does, the map cannot see it, and the far
  // stand shaded nothing - the user's screenshot. A second cascade, cheap
  // because it is narrow: an orthographic depth pass of the impostor QUADS
  // alone (two triangles each, through their sun-facing depth material)
  // over ±1400 m about the eye, into a 2048² target (1.4 m a texel), every fourth frame or
  // when the eye has moved, and sampled by the TERRAIN alone - which is
  // where a shadow at 500 m is seen. Not a general cascade: trees do not
  // read it, and the near map keeps doing the near work.
  // ---- F1: THE VISIBILITY CONTRACT (FOG-MIST §2) --------------------------
  // On a foggy day the renderer draws exactly as much as on a clear one: the far plane is 100 km,
  // the far terrain quadrants are never distance-culled, and nothing reads the visibility. Fog
  // does not cost this frame - it LICENSES it to draw less. Measured at the stand: the far plane
  // alone -25 %, the quadrant test alone -9 %, BOTH TOGETHER -45 % (super-additive, because a
  // quadrant's bounding sphere reaches into the near field so the far plane cannot drop it, while
  // only the far plane drops the ~1150 small distant objects).
  //
  // THE RULE IS THE SHADER'S OWN: a thing is hidden when the transmittance to its NEAREST point
  // is under a threshold - ATMO.seeT, the closed form's own arithmetic on the CPU. Never from an
  // authored visibility, or the cut shows the moment the two disagree.
  //
  // IT APPLIES TO THE MAIN CAMERA ONLY. The water's mirror, the reflection probes, the far shadow
  // cascade and the parked-aeroplane captures all render this same scene from other eyes, and a
  // cull sized for one eye is wrong for another. app.js wraps the MAIN render in apply/release;
  // every other pass runs outside that window and sees the world whole.
  // `thresh` IS AN ENGINEERING THRESHOLD, NOT A VISIBILITY, and the two were briefly taken for one
  // another across two sessions (2026-09-22, the climate chantier's panel against this): 1 % is
  // ln(100) = 4.605 optical depths and it answers "may I stop drawing this?" - keep it while
  // anything is still faintly there. A VISIBILITY - the METAR number, what a pilot is briefed -
  // is Koschmieder's 2 % CONTRAST, 3.912, and it is 1.177x shorter for the same air. Anything
  // wanting the met number asks `ATMO.seeRange(eyeY, eyeY, 0.02)` and gets this same integral
  // with that constant; `visM` below keeps the 1 % because the far plane is its consumer.
  const VIS = {
    on: true, k: 1.3, minFar: 3000, maxFar: 100000, thresh: 0.01,
    meshes: [], hidden: [], held: false,
    far: 100000, visM: Infinity, nHidden: 0, ms: 0,
    // the surface visibility a person would quote: the clearest LEVEL ray from the eye
    level(eyeY) { return (typeof ATMO !== 'undefined' && ATMO.seeRange) ? ATMO.seeRange(eyeY, eyeY, this.thresh) : Infinity; },
    apply(cam) {
      if (this.held || !this.on || typeof ATMO === 'undefined' || !ATMO.seeT) return;
      const t0 = performance.now(), eye = cam.position, eyeY = eye.y;
      // THE FAR PLANE is sized for the thing that stays visible LONGEST: a summit standing at the
      // top of the world's terrain, seen along a ray that barely enters the layer (§1f - the mist
      // kills distant GROUND at a few km while the ridges above it stand for tens).
      const yTop = (world.island && world.island.hMax > 0) ? world.island.hMax : 1200;   // the world's own summit
      const r = ATMO.seeRange(eyeY, yTop, this.thresh);
      this.visM = this.level(eyeY);
      const want = Math.max(this.minFar, Math.min(this.maxFar, r * this.k));
      if (Math.abs(want - cam.far) > 0.02 * cam.far) { cam.far = want; cam.updateProjectionMatrix(); }
      this.far = cam.far;
      // THE QUADRANTS, one test each: the nearest point of the sphere, at its own height.
      let n = 0;
      for (const m of this.meshes) {
        const g = m.geometry; if (!g) continue;
        if (!g.boundingSphere) g.computeBoundingSphere();
        if (!g.boundingBox) g.computeBoundingBox();
        const sp = g.boundingSphere, bb = g.boundingBox; if (!sp || !bb) continue;
        _vc.copy(sp.center).applyMatrix4(m.matrixWorld);
        const d = Math.max(0, _vc.distanceTo(eye) - sp.radius);
        // AIM AT THE HIGHEST GROUND IT HOLDS, not at its bounding sphere: a terrain quadrant's
        // sphere is kilometres wide, so centre + radius is a point in the SKY and the test asked
        // whether one could see thin air (it could, so nothing was ever hidden). A quadrant is
        // invisible only when even its SUMMIT is - which is §1f's own finding, that the mist
        // takes the distant ground long before it takes the ridges standing out of it.
        if (d > 0 && ATMO.seeT(eyeY, bb.max.y, d) < this.thresh) { m.visible = false; this.hidden.push(m); n++; }
      }
      this.nHidden = n; this.ms = performance.now() - t0; this.live = true;
    },
    release() { for (const m of this.hidden) m.visible = true; this.hidden.length = 0; this.live = false; },
    get applied() { return !!this.live; },     // read-only, for GATE WATER: the capture runs with the cull ON
  };
  const _vc = new THREE.Vector3();
  // THE RENDERER'S DEPTH CONVENTION (PERF 2026-09-23, app.js): reversed float where the card has
  // EXT_clip_control, logarithmic otherwise - the far cascade's hand-packed compare follows it
  const DEPTH_RZ = !!(renderer && renderer.capabilities && renderer.capabilities.reversedDepthBuffer);

  const FAR = { on: { value: 0 }, map: { value: null }, vp: { value: new THREE.Matrix4() },
    enabled: !(renderer && renderer.isWebGPURenderer),   // W0.5b: the far cascade + canopy map are packed-depth passes; off under the flag until ported

                rt: null, cam: null, scene: null, proxies: new Map(), tick: 0, at: null, half: 1400, size: 2048 };
  // TEXEL SNAPPING (W0c.22). A shadow camera that follows the aircraft
  // continuously slides its texel grid by a fraction of a texel every frame,
  // and every shadow edge re-quantises against the moving grid: the whole
  // pattern swims, worst in the canopy where every leaf is an edge - "the
  // shadows are recalculated each frame". They are; what must not change is
  // where the texels fall. The camera's target is moved only in whole-texel
  // steps in LIGHT space (the two axes of the map; depth does not matter),
  // exactly the basis three.js's lookAt builds, so a still tree lands on the
  // same texels frame after frame. Every cascade does this.
  const _sR = new THREE.Vector3(), _sU = new THREE.Vector3(), _sUp = new THREE.Vector3(0, 1, 0);
  const SNAP = { on: true };                     // an A/B switch: WORLD_RIG.set({ snap })
  const snapToTexels = (T, half, mapSize) => {
    if (!SNAP.on) return T;
    const texel = 2 * half / mapSize;
    _sUp.set(0, 1, 0); if (Math.abs(SUN.y) > 0.999) _sUp.set(0, 0, 1);
    _sR.crossVectors(_sUp, SUN).normalize();      // lookAt's x: up x forward(=L)
    _sU.crossVectors(SUN, _sR);                   // lookAt's y
    const a = T.dot(_sR), b = T.dot(_sU);
    const da = Math.round(a / texel) * texel - a, db = Math.round(b / texel) * texel - b;
    T.addScaledVector(_sR, da).addScaledVector(_sU, db);
    return T;
  };
  const _sT = new THREE.Vector3();
  const farRegister = (mi, depthMat) => {
    if (!depthMat || !THREE.WebGLRenderTarget) return;
    if (!FAR.scene) {
      FAR.scene = new THREE.Scene();
      FAR.cam = new THREE.OrthographicCamera(-FAR.half, FAR.half, FAR.half, -FAR.half, 1, 6000);
      FAR.rt = new THREE.WebGLRenderTarget(FAR.size, FAR.size, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter,
                                                          format: THREE.RGBAFormat, generateMipmaps: false });
      FAR.map.value = FAR.rt.texture;
    }
    // the proxy shares the impostor mesh's geometry AND its instance buffer;
    // only the material differs, and count / visibility are copied per pass
    const p = new THREE.InstancedMesh(mi.geometry, depthMat, mi.instanceMatrix.count);
    p.instanceMatrix = mi.instanceMatrix;
    p.position.copy(mi.position);
    p.frustumCulled = false;
    p.userData.src = mi;
    FAR.scene.add(p);
    FAR.proxies.set(mi, p);
    COVER.dirty = true;
  };
  // a registered mesh's chunk centre against a pass's reach (the sun's slant
  // adds a margin: a low sun throws a crown's shadow a few hundred metres)
  const proxyNear = (mi, eye, half) => { const r = half + 724 + 600, dx = mi.position.x - eye.x, dz = mi.position.z - eye.z; return dx * dx + dz * dz < r * r; };
  // G650 THE FOREST-FLOOR SQUARE (A2-SHADOW-SKY; playtest 2026-09-26, screen 150251): on an ISLAND this pass is OFF.
  // The canopy hook that reads it sits only on the OUTER ring (the island's near ring and fine tiles are the ground
  // stack's), so away from home the ring showed the map's own edge - a dark 2.8 km square about the eye, re-rendered
  // on every 20 m of movement and read at mip 5.5 (~62 m texels), so each regeneration shifted the coarse mip grid:
  // the flicker. And it was a second darkening: the island's outer ring already wears the stack's static 'shade'
  // layer (ISLA.canopy, multiply 0.7), which is where the floor comes from there - deterministic, no pass, no edge.
  // The analytic world (no stack) keeps the pass. COVER.island: 'off' (default) | 'on' - WORLD_RIG.set({ coverIsland }).
  const coverWanted = () => !(world && world.island) || COVER.island === 'on';
  const coverRender = eye => {
    if (!FAR.scene || !renderer || !renderer.setRenderTarget) return;
    if (!coverWanted()) { COVER.on.value = 0; COVER.at = null; return; }
    const moved = !COVER.at || Math.hypot(eye.x - COVER.at[0], eye.z - COVER.at[1]) > 20;
    if (!moved && !COVER.dirty) return;
    COVER.dirty = false;
    COVER.at = [eye.x, eye.z];
    if (!COVER.rt) {
      COVER.cam = new THREE.OrthographicCamera(-COVER.half, COVER.half, COVER.half, -COVER.half, 1, 6000);
      // a MASK, not a depth: white where a crown is, mipmapped, so the
      // terrain's blur is one tap at a coarser level rather than sixteen
      // taps of packed depth (which were +12 ms on the supersampled tier)
      COVER.rt = new THREE.WebGLRenderTarget(COVER.size, COVER.size, { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
                                                                      format: THREE.RGBAFormat, generateMipmaps: true });
      COVER.map.value = COVER.rt.texture;
    }
    // the eye's ground point, snapped to the map's own grid (a vertical map
    // has the world's x/z for axes)
    const texel = 2 * COVER.half / COVER.size;
    const cx = Math.round(eye.x / texel) * texel, cz = Math.round(eye.z / texel) * texel;
    const gy = world.terrainH(cx, cz);
    COVER.cam.position.set(cx, gy + 3000, cz);
    COVER.cam.up.set(0, 0, 1);
    COVER.cam.lookAt(cx, gy, cz);
    COVER.cam.updateMatrixWorld(true);
    COVER.cam.updateProjectionMatrix();
    let dead = null;
    for (const [mi, p] of FAR.proxies) {
      if (!mi.parent) { (dead = dead || []).push(mi); continue; }
      p.position.copy(mi.position);
      // a chunk whose centre is beyond the map's half-extent plus a chunk's
      // half-diagonal cannot mark it: not submitted (S3 - the passes used to
      // run every resident chunk of the 9 km ring through their vertex shader)
      p.count = mi.count; p.visible = mi.visible && mi.count > 0 && proxyNear(mi, eye, COVER.half);
      p.userData.farMat = p.material;
      p.material = (p.material.userData && p.material.userData.cover) || p.material;
    }
    if (dead) for (const mi of dead) { FAR.scene.remove(FAR.proxies.get(mi)); FAR.proxies.delete(mi); }
    const pRT = renderer.getRenderTarget(), pAC = renderer.autoClear;
    const pCol = new THREE.Color(), pA = renderer.getClearAlpha();
    { const gc = renderer.getClearColor(pCol); if (gc && gc !== pCol) pCol.copy(gc); }
    renderer.setRenderTarget(COVER.rt);
    renderer.setClearColor(0x000000, 1);
    renderer.autoClear = true;
    renderer.render(FAR.scene, COVER.cam);
    renderer.setRenderTarget(pRT);
    renderer.setClearColor(pCol, pA);
    renderer.autoClear = pAC;
    for (const [, p] of FAR.proxies) if (p.userData.farMat) { p.material = p.userData.farMat; p.userData.farMat = null; }
    COVER.vp.value.multiplyMatrices(COVER.cam.projectionMatrix, COVER.cam.matrixWorldInverse);
    COVER.on.value = 1;
  };
  const farRender = eye => {
    if (!FAR.scene || !renderer || !renderer.setRenderTarget) return;
    if (FAR.enabled === false) { FAR.on.value = 0; return; }
    const moved = !FAR.at || Math.hypot(eye.x - FAR.at[0], eye.z - FAR.at[1]) > 20;
    if (FAR.tick++ % 4 && !moved) return;
    FAR.at = [eye.x, eye.z];
    for (const [mi, p] of FAR.proxies) {
      if (!mi.parent) { FAR.scene.remove(p); FAR.proxies.delete(mi); continue; }
      // THE POSITION IS COPIED PER PASS, NOT AT REGISTRATION (W0c.23): the
      // fill registers its impostor mesh before the chunk offset is set on
      // it, and a proxy that copied (0,0,0) put a copy of every fill chunk's
      // trees at the ORIGIN - a phantom forest over the airfield, its trees
      // at the heights of their real, hilly chunks, casting from 160 m up.
      p.position.copy(mi.position);
      p.count = mi.count; p.visible = mi.visible && mi.count > 0 && proxyNear(mi, eye, FAR.half);
    }
    const gy = world.terrainH(eye.x, eye.z);
    snapToTexels(_sT.set(eye.x, gy, eye.z), FAR.half, FAR.size);
    FAR.cam.position.set(_sT.x + SUN.x * 3000, _sT.y + SUN.y * 3000, _sT.z + SUN.z * 3000);
    FAR.cam.up.set(0, 1, 0);
    FAR.cam.lookAt(_sT.x, _sT.y, _sT.z);
    FAR.cam.updateMatrixWorld(true);
    FAR.cam.updateProjectionMatrix();
    // CLEARED TO WHITE: packed RGBA depth decodes (1,1,1,1) to ~1.0, the far
    // plane, i.e. "nothing here casts". The renderer's own clear is black at
    // alpha 0, which decodes to depth 0 - a caster in front of everything -
    // and the first cut shaded the whole terrain inside the frustum.
    const pRT = renderer.getRenderTarget(), pAC = renderer.autoClear;
    const pCol = new THREE.Color(), pA = renderer.getClearAlpha();
    { const gc = renderer.getClearColor(pCol); if (gc && gc !== pCol) pCol.copy(gc); }
    renderer.setRenderTarget(FAR.rt);
    renderer.setClearColor(DEPTH_RZ ? 0x000000 : 0xffffff, DEPTH_RZ ? 0 : 1);   // "nothing casts": the far plane, 1 or (reversed) 0
    renderer.autoClear = true;
    renderer.render(FAR.scene, FAR.cam);
    renderer.setRenderTarget(pRT);
    renderer.setClearColor(pCol, pA);
    renderer.autoClear = pAC;
    FAR.vp.value.multiplyMatrices(FAR.cam.projectionMatrix, FAR.cam.matrixWorldInverse);
    FAR.on.value = 1;
    coverRender(eye);
  };
  yield 'light';
  const hemiLight = () => {
    const h = new THREE.HemisphereLight(C(RIG.skyCol), C(RIG.gndCol), RIG.hemi * LIGHT_UNIT);  // pre-ok: applyDay drives it x P
    h.groundColor.multiplyScalar(gb);      // occluded, like every bounce here
    return h;
  };

  // THE HEMISPHERE STAYS OUT HERE, and that is not an oversight — the shed
  // deleted its own at G62.5 for reasons that genuinely do not carry across
  // the door. In the shed EVERYTHING is a MeshStandardMaterial, so
  // scene.environment reaches all of it and models the indirect light
  // properly, with occlusion. Out here the terrain, the trees and the
  // buildings are MeshLambertMaterial, and r128 routes scene.environment to
  // Standard materials ONLY. Delete this light and the whole world loses its
  // ambient at once: every slope facing away from the sun goes black, while
  // the aeroplane — the one Standard thing in the scene — would not change at
  // all. It is the only ambient the world has.
  //
  // WHAT WAS WRONG WITH IT is the ground half, which is the same fault the
  // shed's probe had: a full-strength upward light that nothing can occlude.
  // It is the SECOND uplight on the aeroplane's belly, stacked on the
  // environment's own ground cap above — the two were independent and neither
  // knew about the other. The sky half is untouched.
  const hemi = hemiLight();
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(C(SUNC), RIG.sun * LIGHT_UNIT);  // pre-ok: applyDay drives it x P
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.bias = -0.0009;
  sun.shadow.normalBias = 0.18;
  { const sc = sun.shadow.camera;
    sc.left = -110; sc.right = 110; sc.top = 110; sc.bottom = -110;
    sc.near = 20; sc.far = 1500; sc.updateProjectionMatrix(); }
  scene.add(sun); scene.add(sun.target);
  // THE CRAFT'S OWN SHADOW MAP (A6, shadow_near.js): a black second light with a 2048^2 map over a 60 m
  // box round the CG - the far map above keeps its 0.2-1 m texels for the world; the craft reads only
  // its own. The field's plain caster meshes are tagged into it as they appear (nearTag, below).
  const sunNear = (typeof SHADOW_NEAR !== 'undefined' && SHADOW_NEAR.make) ? SHADOW_NEAR.make(scene) : null;
  if (sunNear) sun.shadow.camera.layers.set(SHADOW_NEAR.FAR_LAYER);   // the far map sees FAR_LAYER: every caster but the craft (nearTag puts it there)
  if (sunNear && SHADOW_NEAR.farLight) SHADOW_NEAR.farLight(sun);   // G1080: the aeroplane HIDDEN while this map draws - three's shadow walk tests the MAIN camera's layers, so the line above filters nothing (shadow_near.js farLight)
  // THE CLOUDS' COMPOSITE (A6, G436.7): a fullscreen quad drawn last in this scene at the cloud's depth
  if (typeof CLOUDS !== 'undefined' && CLOUDS.compositeMesh && CLOUDS.compositeMesh()) scene.add(CLOUDS.compositeMesh());
  // (every 30 frames: the plain caster meshes within 90 m of the CG join the near layer, the rest leave it -
  // the far map already holds every shadow the world casts, the near map exists for the craft and for what
  // shades the CRAFT (it reads the near map alone: the club hangar over a parked aeroplane); tagging all
  // 3 600 casters drew 218 meshes / 300 k triangles a frame into the near map)
  //
  // G601 (A1-STAND, playtest 2026-09-26): NO WHOLE-SCENE WALK. The walk above visited every object of the scene
  // every 30 frames - 67 000 at Jolene's stand with the whole town, 7.5 ms for the bare traverse before a single
  // bounding sphere was moved, a hitch a second - and a caster made between two walks (a cover block rebuilt, a
  // house streamed in) was missing from the far map until the next one. Now the scene is WATCHED: three announces
  // every add and remove (Object3D 'childadded' / 'childremoved', r163+), an object joins the far map the moment it
  // joins the scene, and the plain meshes are kept in a registry the 30-frame pass reads instead of the scene - a
  // frozen one (render_premises freezeStatic: its matrixWorld is final) by the sphere cached the first time, the
  // rest re-posed. And only what can shade the craft is tagged: a caster whose sphere is under NEAR_MIN_R (a post,
  // a crate, a trim) keeps the far map's shadow - the near map drew 412 meshes / 1.05 M triangles a frame there.
  const NEAR_MIN_R = 0.75;
  let nearTagTick = 0, nearReg = null;
  const _nS = THREE.Sphere ? new THREE.Sphere() : null;   // (the headless world test's THREE stub has no Sphere)
  const nearWatched = typeof WeakSet !== 'undefined' ? new WeakSet() : null;
  const nearCraftRoot = o => { let c = null; for (let p = o; p; p = p.parent) if (p.userData && p.userData.craft) c = p; return c; };
  function nearOnAdd(e) { if (e && e.child) nearWatch(e.child); }
  function nearOnRemove(e) { if (e && e.child && nearReg) e.child.traverse(o => { if (nearReg.has(o)) nearReg.delete(o); }); }
  function nearWatch(root) {
    const NL = SHADOW_NEAR.NEAR_LAYER, FL = SHADOW_NEAR.FAR_LAYER;
    const craft = nearCraftRoot(root);
    root.traverse(o => {
      if (!nearWatched.has(o)) { nearWatched.add(o); o.addEventListener('childadded', nearOnAdd); o.addEventListener('childremoved', nearOnRemove); }
      if (o.userData.uiLayer) return;   // G1370: a UI helper (ui_layer.js) keeps its one layer - it casts nothing, and a far / craft bit would show it to photo mode
      if (craft) {   // a piece joining the craft after tagCraft: the craft's near layer, the craft's far state (follow() owns it)
        if (o !== craft) { o.layers.enable(SHADOW_NEAR.CRAFT_LAYER || NL); if (craft.layers.isEnabled(FL)) o.layers.enable(FL); else o.layers.disable(FL); }   // G1005: the craft's cascade layer
        return;
      }
      if (o.userData.craft) return;
      if (!o.layers.isEnabled(FL)) o.layers.enable(FL);              // everything into the far map (it draws the casters among them)
      if (o.isMesh && !o.isInstancedMesh && !o.isBatchedMesh && o.geometry && !nearReg.has(o)) nearReg.set(o, null);
    });
  }
  const nearTag = cg => {
    if (!sunNear || !_nS || !nearWatched || (nearTagTick++ % 30)) return;
    if (!nearReg) { nearReg = new Map(); nearWatch(scene); }         // the first pass watches what the boot built; adds and removes after it announce themselves
    const NL = SHADOW_NEAR.NEAR_LAYER, R = SHADOW_NEAR.S.half * 3, nearNow = [];   // G1005: the tagged casters' spheres, for the craft cascade's walk
    for (const [o, c] of nearReg) {
      if (o.userData.craft) { nearReg.delete(o); continue; }        // joined before tagCraft marked it: the craft's layers are shadow_near's
      let s = c;
      const cp = o.userData.crowdPerson;
      if (cp) {   // G3619 (the user 26 Oct: "passengers should have shadows"): a passenger's piece (a shirt, a shoe: each under
        // NEAR_MIN_R) is tagged by the WHOLE person's sphere - 1 m about the hips of its group (crowd.js) - so the person casts
        // whole, and no prop's floor moves
        const e = cp.matrixWorld.elements;
        if (!s) nearReg.set(o, s = [0, 0, 0, 0]);
        s[0] = e[12]; s[1] = e[13] + 0.9; s[2] = e[14]; s[3] = 1;
      } else if (!s || o.matrixWorldAutoUpdate || o.matrixAutoUpdate) {    // not frozen (or never seen): posed again
        const g = o.geometry; if (!g) continue;
        if (!g.boundingSphere) g.computeBoundingSphere();
        if (!g.boundingSphere) continue;
        _nS.copy(g.boundingSphere).applyMatrix4(o.matrixWorld);
        if (s) { s[0] = _nS.center.x; s[1] = _nS.center.y; s[2] = _nS.center.z; s[3] = _nS.radius; }
        else nearReg.set(o, s = [_nS.center.x, _nS.center.y, _nS.center.z, _nS.radius]);
      }
      const dx = s[0] - cg[0], dy = s[1] - cg[1], dz = s[2] - cg[2];
      const near = o.castShadow && s[3] >= NEAR_MIN_R && Math.sqrt(dx * dx + dy * dy + dz * dz) - s[3] < R;
      if (near !== o.layers.isEnabled(NL)) { if (near) o.layers.enable(NL); else o.layers.disable(NL); }
      if (near) { s[4] = o; nearNow.push(s); }   // (the object rides along: the cascade keeps its chain)
    }
    if (SHADOW_NEAR.setNear) SHADOW_NEAR.setNear(nearNow);
  };

  // ---- THE WORLD'S SWITCHBOARD -------------------------------------------
  // The shed has had one since G62.3 and the world has never had anything: no
  // way to ask which source is doing what, and no way to turn any of it off.
  // That is most of why the world's two uplights survived so long — nobody
  // could isolate either one, so nobody could see there were two.
  //
  // Same machinery as the shed's, from LIGHT_RIG, rather than a second copy
  // that drifts. Levels are re-asserted first and the mutes go over the top,
  // which is the ordering the shed learned the hard way: a mute must survive
  // whatever else touches the rig.
  const worldSwitch = (typeof window !== 'undefined' && window.LIGHT_RIG)
    ? window.LIGHT_RIG.board('world') : null;
  if (worldSwitch) {
    worldSwitch
      .declare('sun', 'sun', 'light', () => { sun.intensity = 0; })
      .declare('hemi', 'sky ambient', 'light', () => { hemi.intensity = 0; })
      .declare('env', 'environment (PMREM)', 'env', () => { scene.environment = null; })
      // the dome is a MeshBasicMaterial parented to the CAMERA: unlit, always
      // full brightness, and the last thing left on screen when everything
      // else is off
      .declare('sky', 'the sky dome', 'unlit', () => { if (worldSky) worldSky.visible = false; })
      // G443: the runway lights - G1415: the glow layer's level (RWY.U.lvl), one points material for every strip
      .declare('runway', 'runway lights', 'emissive', () => { RWY.U.lvl.value = 0; RWY.shown = false; for (const g of RWY.glows) g.visible = false; })
      // G449: the premises' lamp pool (render_premises LAMPS) - eight point lights and the lit panes
      .declare('lamps', 'the premises lamps', 'light', () => { if (premisesR && premisesR.lamps) premisesR.lamps.mute(); });
  }
  // the day's hand on the runway lights: on from 2 deg of sun down through the horizon, the level
  // divided back through the exposure schedule (a lens judged at ~0.92 under a night that opens 15 stops)
  // G1415: ONE uniform and one flag a frame, whatever the number of lights - the old per-light growth loop (every lens
  // scaled to ~3 mrad of the view each night frame, the "huge balls") is gone: the glow layer's vertex shader sizes the
  // core and lets the brightness fall with the distance; the fixtures keep their true size day and night
  function runwayLightsApply(day, eye) {
    const on = Math.max(0, Math.min(1, (2 - day.sunEl) / 4));
    const W = typeof window !== 'undefined' ? window : {};
    const ex = (W.GFX && W.GFX.exposureBase && W.GFX.exposureBase() != null) ? W.GFX.exposureBase() : 0.92;
    // p 0.9, base 1.2: a lens that keeps its COLOUR through the tone mapper (at the cockpit's 0.8 / 2.4 the
    // threshold's green saturated to white from 300 m)
    const k = Math.pow(0.92 / Math.max(0.92, ex), 0.9);
    const lit = worldSwitch ? worldSwitch.on('runway') : true;
    RWY.U.lvl.value = lit ? on * 1.2 * k : 0;
    RWY.U.pre.value = (typeof LIGHT_RIG !== 'undefined' && LIGHT_RIG.P) ? LIGHT_RIG.P() : 1;   // G2620
    // by day the layer is not drawn nor even frustum-tested: the strips' layers hidden (a loop over the STRIPS, and only
    // when the state turns)
    const show = RWY.U.lvl.value > 0;
    if (RWY.shown !== show) { RWY.shown = show; for (const g of RWY.glows) g.visible = show; }
    // WS-138: the approach aids - a PAPI is a day aid too: the night's law, never under its DAY level - EXPOSURE-RELATIVE (kit-5,
    // the GPU slot 1 Dec: a fixed 0.3 was under the daylight sky's radiance and the PAPI could not be seen by day): the level
    // that puts a lens's core at RWY_AID.dayScreen on screen at 1 km - its colour's luminance (sqrt(cd) / 3) x the level x
    // 1000 / d x the exposure = dayScreen; at night the exposure is large, this term small, the night's law wins. Muted with
    // the runway lights
    KSTAT.U.lvl.value = lit ? Math.max(on * 1.2 * k, RWY_AID.dayScreen / (Math.sqrt(RWY_AID.cd) / 3 * Math.max(ex, 1e-6))) : 0; KSTAT.U.pre.value = RWY.U.pre.value;
    if (KSTAT.aidsPts) KSTAT.aidsPts.visible = KSTAT.U.lvl.value > 0;
    if (KSTAT.beaconPts && KSTAT.beaconPts.visible) kitBeaconFrame((typeof performance !== "undefined" ? performance.now() : 0) / 1000);   // (by night only: no clock read by day)
  }
  function applyWorldLights() {
    if (!worldSwitch) return;
    sun.intensity = RIG.sun * LIGHT_UNIT;
    hemi.intensity = RIG.hemi * LIGHT_UNIT;
    scene.environment = envMap;
    if (worldSky) worldSky.visible = true;
    // G462: THE DAY'S LEVELS, NOT THE ROW'S. The two lines above are the alps row's daytime constants; under
    // the physical sky the sun and the hemisphere are the day's (SKY_LIGHT.applyDay in dayApply), and a
    // world-light pill pressed at night re-asserted a noon sun for as long as the sun stood still (the
    // ground flooded yellow until it moved 0.02 deg). Run the day again before the mutes go over the top.
    if (world.day && !rigCur.manual) { dayVer = -1; dayEl = NaN; dayAz = NaN; dayApply(); }
    worldSwitch.apply();
  }

  // ================= WHERE THE FOREST IS (W0c.25) =========================
  // ONE predicate, shared by everything that asks. The biome classifier's
  // FOREST_FLOOR is where a forest MAY be; the planter then keeps only the
  // points near a stand tree, off the airfield corridor, outside the
  // aerodromes' exclusion discs, on land above 1.5 m and not under water.
  // The terrain's colour bake and the far canopy mask had asked the
  // classifier alone, so every field classified forest and never planted
  // wore the forest floor's olive - the patches the user kept finding near
  // the strip, "where forest was originally distributed". Now they ask this.
  const treeBins = new Map();               // collidable trees in 128 m bins
  world.trees.forEach((T, i) => {
    const k = Math.floor(T.x / 128) * 4096 + Math.floor(T.z / 128);
    const a = treeBins.get(k); a ? a.push(i) : treeBins.set(k, [i]);
  });
  const nearTree = (x, z) => {              // stands always hold a grid tree < 90 m
    const bx = Math.floor(x / 128), bz = Math.floor(z / 128);
    let best = -1, bd = 8100;
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      const a = treeBins.get((bx + dx) * 4096 + (bz + dz));
      if (a) for (const ti of a) {
        const T = world.trees[ti];
        const d = (T.x - x) * (T.x - x) + (T.z - z) * (T.z - z);
        if (d < bd) { bd = d; best = ti; }
      }
    }
    return best;
  };
  // THE AERODROME'S CLEARING (2026-09-22, the user's reference picture of the airport: the trees
  // stand dense right beside the runway): a STRIP along the runway - the length + 150 m each
  // end for the approach, the width + 60 m each side - where it was a CIRCLE of len/2 + 70
  // (a kilometre round a 2 km runway, the whole airport bare). A record without a heading keeps
  // the circle.
  // ...unless the strip says its trees are the record's (G527.3, the user at East Point: "you've cut too much in the
  // trees"): treeBox false leaves the clearing to the premises' own excludes (the strip's box + 30 m, the fans)
  // (G1385: a strip's own `clear` - side, beyond, taper - replaces the box for that strip; 20_world.js aeroBoxes' rule)
  const treeEx = world.aerodromes.filter(a => a.treeClear || a.treeBox !== false).map(a => { const cl = a.treeClear || null; return (typeof a.hdg === 'number' && a.wid)
    ? { x: a.x, z: a.z, cx: Math.cos(a.hdg), sz: Math.sin(a.hdg), rl: a.len / 2, hl: a.len / 2 + (cl ? cl.beyond : 150), hw: a.wid / 2 + (cl ? cl.side : 60), tp: cl ? cl.taper : 0, strip: true }
    : { x: a.x, z: a.z, r2: (a.len / 2 + 70) ** 2 }; });
  const inEx = (e, x, z) => {
    if (!e.strip) return (x - e.x) * (x - e.x) + (z - e.z) * (z - e.z) < e.r2;
    const dx = x - e.x, dz = z - e.z, al = Math.abs(dx * e.cx + dz * e.sz), ac = Math.abs(-dx * e.sz + dz * e.cx);
    return al < e.hl && ac < (e.tp && al > e.rl ? Math.max(0, e.hw + e.tp * (al - e.rl)) : e.hw);
  };
  // ORDERED BY COST (W0c.30): the corridor and the aerodromes are a compare,
  // the woodland bins a few distances, the classifier 2.4 us - and it was
  // first, so the fill's walk paid it on every one of a chunk's 12 544 grid
  // points; most points are not within 90 m of a woodland tree and never
  // reach it now. Same conjunction, same answer.
  // `sc`: the caller's own classification of (x, z) when it has one (the
  // colour bake, LOADING S2) - the classifier is 2.7 us and was asked twice
  // THE OPEN GROUND (2026-09-22, the user's reference picture of the airport: "this whole area is
  // populated with quite dense yet small vegetation"): on an island the fill stood only on the cover
  // map's TREE cells (FOREST_FLOOR) - the muskeg, the heath and the scrub (a third of the land) got
  // nothing whatever their biome said. A point on plain GRASS ground, off the corridor, the
  // exclusions and the water, is the BIOME's to plant (the mix's count decides); the terrain's colour
  // bake and the far canopy mask keep forestHere's rule.
  // NOTHING GROWS ON A PAVEMENT OR ITS BAND (2026-09-22, the user: "feels to me like we have a lot of
  // trees on the roads"). The tufts have obeyed this since the cover ring read coverAt (v1.17); the
  // trees never did - their only road awareness was world.surface INSIDE the carriageway, which is a
  // clearance of zero, and a `track` road reports GRASS, which openHere accepts, so trees planted on
  // it. `kill > 0` is the pavement, its drawn band and the 6 m fade past it - about 7 m of clearance
  // from a road's edge. `pave` skips the query's plot walk: this runs on every lattice point.
  const paved = (x, z) => { if (!world.coverAt) return false; const c = world.coverAt(x, z, 1); return !!(c && c.kill > 0); };
  // THE WORLD EDITOR'S "NO TREES" (G527, the user: "ensure vegetation does not prevent approach"): the fill
  // never read the premises' tree excludes - an authored exclude (an approach fan), a 'clear' zone, a strip's
  // box + 30 m, a gravel/paved surface. Only the aerodrome box above (len/2 + 150, wid/2 + 60) and the
  // pavements kept it off, so the editor's tool drew a polygon the island's woods walked straight through.
  // The collidable woodland (20_world.js) has always obeyed it. Read at call time: the editor swaps the overlay
  const premTreeEx = (x, z) => { const o = world.premises && world.premises.overlay; return !!(o && o.excludeAt && (o.excludeAt(x, z, 'trees') || o.excludeAt(x, z, 'lot'))); };   // (LOT-CLEAR: a building's lot too)
  // G1091 (POLISH-2): ON AN ISLAND THE RUNWAYS' CLEARANCES ARE THE CORE'S - world.treeAeroBlocked (the aerodrome
  // box above in 'today' only, the pavement by the variant) and world.treeGround (the class a tree reads; the map's
  // under a lifted shoulder) - the SAME calls the collidable woodland makes (20_world.js), so a tree you see stands
  // where a tree you hit may. The analytic world's corridor is gone on an island (a leftover: the island's field
  // is not there); the analytic world keeps its corridor, its box and its pavement kill, byte for byte.
  const islRule = !!(world.island && world.treeAeroBlocked && world.treeGround);
  // TREE-WALK (A0 20 Dec, the forest's filling after a load): ONE POINT'S ANSWERS, ASKED ONCE. The fill's walk asked the same
  // point the runways' clearance, its ground class and its height up to four times (forestHere, then openHere where it is no
  // forest, polyGround, the clumps, the summits, the record's own height) - a third of the walk was the height alone. While a
  // walk runs (PT.on: walk() below, cleared when it returns) the last point's answers are kept; outside a walk, and for any
  // other point, the world is asked as before. The same calls with the same arguments: the same trees, to the bit
  // (GATE TREEWALK: TREE_FILL.walkTest walks with PT.off - the world asked every time, as before - and PT.fault 1 plants a stale answer)
  const PT = { on: false, off: false, fault: 0, x: NaN, z: NaN, ab: -1, tg: undefined, tgk: false, h: 0, hk: false, sl: 0, slk: false };
  const ptAt = (x, z) => { if (PT.x !== x || PT.z !== z) { PT.x = x; PT.z = z; if (PT.fault === 1) return; PT.ab = -1; PT.tgk = false; PT.hk = false; PT.slk = false; } };
  const aeroAt = (x, z) => { if (!PT.on || PT.off) return world.treeAeroBlocked(x, z); ptAt(x, z); if (PT.ab < 0) PT.ab = world.treeAeroBlocked(x, z) ? 1 : 0; return PT.ab === 1; };
  const groundAtPt = (x, z) => { if (!PT.on || PT.off) return world.treeGround(x, z); ptAt(x, z); if (!PT.tgk) { PT.tg = world.treeGround(x, z); PT.tgk = true; } return PT.tg; };
  const heightAt = (x, z) => { if (!PT.on || PT.off) return world.terrainH(x, z); ptAt(x, z); if (!PT.hk) { PT.h = world.terrainH(x, z); PT.hk = true; } return PT.h; };
  // the slope over 8 m each way (the biome's code reads it, and the walk's thinning of a steep stand: the same four heights)
  const slope8 = (x, z) => { const d = 8; return Math.hypot(world.terrainH(x + d, z) - world.terrainH(x - d, z), world.terrainH(x, z + d) - world.terrainH(x, z - d)) / (2 * d); };
  const slopeAt = (x, z) => { if (!PT.on || PT.off) return slope8(x, z); ptAt(x, z); if (!PT.slk) { PT.sl = slope8(x, z); PT.slk = true; } return PT.sl; };
  const openHere = (x, z) => {
    if (!world.island) return false;
    if (islRule) { if (aeroAt(x, z)) return false; }
    else {
      if (Math.abs(z) < 90 && x < 200 && x > -3400) return false;
      for (const e of treeEx) if (inEx(e, x, z)) return false;
      if (paved(x, z)) return false;
    }
    if ((islRule ? groundAtPt(x, z) : world.surface(x, z)) !== world.SURFACE.GRASS) return false;
    const h = heightAt(x, z);
    return !(h < 1.5 || world.waterH(x, z) > h);
  };
  // G2935 (BIOME-POLY, the user 12 Oct: "the biome polygon does nothing I can see ... I'd want it to affect the ground
  // color according to the picked biome, plus the actual trees"): A POLYGON THAT NAMES A MIX PLANTS IT. The premises'
  // vegAt (27_premises vegPolys: undefined where no polygon speaks, null 'none', else a mix name) opened nothing: the walk
  // asked the island's cover raster first (forestHere / openHere: FOREST_FLOOR or GRASS), so a biome drawn over a field,
  // scree or a town's gaps stood no tree. polyMix(x, z): the polygon's word (a known mix, null, or undefined); polyGround:
  // where a polygon's mix may stand - the aerodromes' blocked ground and the trees' own excludes no, pavement / gravel /
  // water no, every other ground yes. The ground colour is BIOME-PAINT's (G3040, SCENERY-ED-2).
  const polyMix = (x, z, BIO) => { if (!BIO || !BIO.over) return undefined; const o = BIO.over(x, z); return o === undefined ? undefined : (o && BIO.mixes[o]) ? o : null; };
  const polyGround = (x, z) => {
    if (!islRule || aeroAt(x, z)) return false;
    const s = groundAtPt(x, z);
    if (s === world.SURFACE.PAVED || s === world.SURFACE.GRAVEL || s === world.SURFACE.WATER) return false;
    const h = heightAt(x, z);
    return !(h < 1.5 || world.waterH(x, z) > h);
  };
  const forestHere = (x, z, sc) => {
    if (islRule) { if (aeroAt(x, z)) return false; }
    else {
      if (Math.abs(z) < 90 && x < 200 && x > -3400) return false;   // the corridor
      for (const e of treeEx) if (inEx(e, x, z)) return false;
    }
    // THE WOODLAND GATE IS THE ANALYTIC WORLD'S (G400): on an island the map
    // says where the forest is, and the sparse collidable woodland (52/km2)
    // would have left the fill as 90 m blobs round single trees - it did
    if (!world.island && nearTree(x, z) < 0) return false;
    if (!islRule && paved(x, z)) return false;
    if ((sc === undefined ? (islRule ? groundAtPt(x, z) : world.surface(x, z)) : sc) !== world.SURFACE.FOREST_FLOOR) return false;
    const h = heightAt(x, z);
    return !(h < 1.5 || world.waterH(x, z) > h);
  };

  let drawnLakeSD = () => -1e9;   // G753: the drawn lakes' field (the terrain block's lakeRsd), for the cover ring's test
  // PERF-WORLDBUILD (22 Nov, PERF-LEAD's ?pavefirst=1): the fog (set at the top), the environment (the 'sky' step's probe,
  // baked there) and the lights (the hemisphere, the sun and the craft's near shadow light, just above) all stand: every
  // scene input of a lit program's key. A host that matches this label hands PAVEMENT.warmMesh(THREE) to its compiler
  // here, ~40 s before the first strip's draw would key it. This step does nothing itself.
  yield 'pavement program';
  yield 'terrain';
  { // terrain (24 km domain, W6): two-ring mesh — 17.6 m polys over the
    // home ±4500 so river carves resolve, coarse ~100 m strips out to
    // ±12000 (fog caps visibility ~5 km: the far ring only needs
    // silhouette fidelity). Each ring bakes its own colour map from the
    // shared colorAt(); strips tuck 300 m under the inner rim, 2 m low,
    // so the seam never shows a crack.
    // THE DOMAIN IS THE WORLD'S (W2, 2026-09-14): the analytic world's
    // bounds are +-12000 around HOME and every number below is what it was;
    // an island's are its own square, not centred on the origin (HOME is
    // where its strip is cut, not the middle of the map).
    const BX0 = world.bounds.x0, BZ0 = world.bounds.z0;
    const SIZE = world.bounds.x1 - BX0, HALF = SIZE / 2, INNER = 4500;
    const BX1 = BX0 + SIZE, BZ1 = BZ0 + SIZE;
    const hsh = (ix, iz) => { let h = (ix * 374761393 + iz * 668265263 + 1013904223) | 0;
      h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    // W8 colour pass: the old DRY band (sandy tan from 90 m up) made the
    // warped uplands read as desert. Uplands now run grass -> olive heath
    // -> dry alpine grass -> rock, with a two-scale vegetation-patch
    // noise breaking the pure altitude banding.
    const MEAD = 0x8d9a54, GRASS = 0x74853c, HEATH = 0x7d8443, ALP = 0x97934f,
          ROCK = 0x857a68, HIGH = 0x6f6a60, SNOW = 0xe9e2d3, SHORE = 0xc9b78c,
          VEGD = 0x5f7034, VEGW = 0xa09a58;
    const vn = (x, z, cell) => {
      const fx = x / cell, fz = z / cell;
      const ix = Math.floor(fx), iz = Math.floor(fz);
      const tx = fx - ix, tz = fz - iz;
      const a = hsh(ix, iz), b = hsh(ix + 1, iz), d = hsh(ix, iz + 1), e2 = hsh(ix + 1, iz + 1);
      return (a * (1 - tx) + b * tx) * (1 - tz) + (d * (1 - tx) + e2 * tx) * tz;
    };
    const c = new THREE.Color(), c2 = new THREE.Color();
    let _h = 0, _low = 0, _for = 0;
    const colorAt = (x, z) => {
      // THE SLOPE STENCIL IS THE CLASSIFIER'S (LOADING S2, G407): +-8 m, not
      // +-16, so the four taps are the same four the biome classifier takes
      // for the same texel and the height memo answers them (20_world.js):
      // nine height samples a texel became five. Measured: the colour bake
      // was 3.7 s of the boot, and the taps were the cost, not the height.
      // A finer stencil reads a hillside a shade rougher; the classifier,
      // the far canopy mask and the tree placement are untouched.
      const gB = world.terrainHBuild || world.terrainH;   // (G1406: the build read - never a lazy raster bake)
      const h = gB(x, z), e = 8;
      const slope = Math.min(1, Math.hypot(
        gB(x + e, z) - gB(x - e, z),
        gB(x, z + e) - gB(x, z - e)) / (2 * e) * 1.15);
      _h = h;
      _low = (1 - Math.min(1, Math.max(0, (h - 55) / 90))) * (1 - Math.min(1, slope * 3.2));
      const veg = vn(x + 31, z + 67, 720) * 0.62 + vn(x + 271, z + 113, 190) * 0.38;
      c.setHex(MEAD).lerp(c2.setHex(GRASS), Math.min(1, Math.max(0, (h - 10) / 90)));
      const vegF = 1 - Math.min(1, Math.max(0, (h - 140) / 120));   // patches fade out by ~260 m
      if (vegF > 0) c.lerp(c2.setHex(veg > 0.5 ? VEGW : VEGD), Math.abs(veg - 0.5) * 0.55 * vegF);
      if (h > 95) c.lerp(c2.setHex(HEATH), Math.min(1, (h - 95) / 140) * 0.85);
      if (h > 150) c.lerp(c2.setHex(ALP), Math.min(1, (h - 150) / 110) * (0.45 + veg * 0.35));
      if (h > 235) c.lerp(c2.setHex(ROCK), Math.min(1, (h - 235) / 140));
      if (h > 400) c.lerp(c2.setHex(HIGH), Math.min(1, (h - 400) / 160));
      // W12 strata banding: alternate 22 m beds darken in the rock zone —
      // matches the stage-5 terrace step, so treads/risers read as strata
      if (h > 190) c.lerp(c2.setHex(0x6b6257), (Math.floor(h / 22) % 2) ? 0.16 : 0.04);
      const snowLine = 470 + slope * 250;
      if (h > snowLine) c.lerp(c2.setHex(SNOW), Math.min(1, (h - snowLine) / 90));
      if (h < 6) c.lerp(c2.setHex(SHORE), Math.min(1, (6 - h) / 8) * 0.85);
      c.lerp(c2.setHex(ROCK), Math.max(0, slope - 0.40) * 1.25 * (h > 60 ? 1 : 0.3));
      // stage-2 biome tint + stage-3 road band (wider than the 3.5 m
      // GRAVEL truth so coarse texels catch it)
      const sc = world.surface(x, z);
      // the forest floor's own colour, and the far tier's mask, only where
      // a forest IS (forestHere): the classifier alone painted the corridor
      // (G1091: by the trees' ground - the surface itself in 'today', the map's under a lifted shoulder)
      const tg = islRule ? world.treeGround(x, z, sc) : sc;
      _for = (tg === world.SURFACE.FOREST_FLOOR && forestHere(x, z, tg)) ? 1 : 0;
      if (_for) c.lerp(c2.setHex(0x51602f), 0.42);
      else if (sc === world.SURFACE.SAND) c.lerp(c2.setHex(0xcfbe8a), 0.80);
      else if (sc === world.SURFACE.SCREE) c.lerp(c2.setHex(0x8f8570), 0.65);
      if (world.roadNet.roadNear(x, z) < 9) c.lerp(c2.setHex(0xa38b5c), 0.7);
    };
    let forestMask = null;                 // W17 far tier: 512^2 over the domain
    // G995 (A5-LOAD): THE BAKE IN SLICES. N^2 texels of colorAt (five height taps, the classifier, the forest
    // test, the road distance each) - the 512^2 outer bake was one 1.2-1.7 s task of the roll-out's world step on
    // Jolene. The generator yields every 32 rows (and before the fields and the grain); bakeGround drains it for any
    // caller outside the build.
    function bakeGround(x0, z0, x1, z1, N, opts) { const g = bakeGroundSteps(x0, z0, x1, z1, N, opts); let r; while (!(r = g.next()).done); return r.value; }
    function* bakeGroundSteps(x0, z0, x1, z1, N, opts) {
      const EXT = x1 - x0;
      const small = document.createElement('canvas'); small.width = small.height = N;
      const sctx = small.getContext('2d'), img = sctx.createImageData(N, N);
      const hG = new Float32Array(N * N), lowG = new Float32Array(N * N);
      const mimg = opts.mini ? sctx.createImageData(N, N) : null;
      const fimg = opts.mask ? sctx.createImageData(N, N) : null;
      // (PERF-WORLDBUILD, 23 Nov 2026: under a host's budget the rows are led by it - a block of 32 was 70-117 ms behind a live
      //  garage at 5K; the same texels in the same order)
      for (let j = 0; j < N; j++) { if (j && (HOSTB ? hostDue() : !(j & 31))) yield 'ground colour'; for (let i = 0; i < N; i++) {
        const x = x0 + (i + 0.5) / N * EXT, z = z0 + (j + 0.5) / N * EXT;
        colorAt(x, z);
        hG[j * N + i] = _h; lowG[j * N + i] = _low;
        const o = (j * N + i) * 4;
        img.data[o] = c.r * 255; img.data[o+1] = c.g * 255; img.data[o+2] = c.b * 255; img.data[o+3] = 255;
        if (fimg) {                        // W17 far tier: where the canopy goes
          const f = _for ? 255 : 0;
          fimg.data[o] = f; fimg.data[o+1] = f; fimg.data[o+2] = f; fimg.data[o+3] = 255;
        }
        if (mimg) {                        // W13 minimap: same bake, water made visible
          const wet = (world.waterHBuild || world.waterH)(x, z) > _h - 0.2;   // (G1406: the build read)
          mimg.data[o]   = wet ? 0x48 : img.data[o];
          mimg.data[o+1] = wet ? 0x89 : img.data[o+1];
          mimg.data[o+2] = wet ? 0x9e : img.data[o+2];
          mimg.data[o+3] = 255;
        }
      } }
      sctx.putImageData(img, 0, 0);
      if (fimg) {                          // own canvas: the colour bake below
        const fc = document.createElement('canvas');   // resamples to 2048 and
        fc.width = fc.height = N;                      // paints fields over it
        fc.getContext('2d').putImageData(fimg, 0, 0);
        forestMask = new THREE.CanvasTexture(fc);
      }
      if (mimg) {                        // rivers/roads are sub-texel at ~62 m/px:
        const mc = document.createElement('canvas'); mc.width = mc.height = N;
        const mg = mc.getContext('2d');
        mg.putImageData(mimg, 0, 0);
        const mx = x => (x - x0) / EXT * N, mzz = z => (z - z0) / EXT * N;
        mg.lineCap = mg.lineJoin = 'round';
        mg.strokeStyle = '#4889a1';
        for (const r of world.hydro.rivers) {
          if (r.w < 10 || r.pts.length < 2) continue;
          mg.lineWidth = Math.max(0.7, r.w / EXT * N);
          mg.beginPath();
          r.pts.forEach((p, k) => k ? mg.lineTo(mx(p[0]), mzz(p[1])) : mg.moveTo(mx(p[0]), mzz(p[1])));
          mg.stroke();
        }
        mg.strokeStyle = '#ab8d5f'; mg.lineWidth = 0.7;
        for (const r of world.roadNet.roads) {
          if (r.pts.length < 2) continue;
          mg.beginPath();
          r.pts.forEach((p, k) => k ? mg.lineTo(mx(p[0]), mzz(p[1])) : mg.moveTo(mx(p[0]), mzz(p[1])));
          mg.stroke();
        }
        miniCanvas = mc;
        minimapBox = { x0, z0, size: EXT };            // the box this very picture covers
      }
      const TW = 2048, cv = document.createElement('canvas');
      cv.width = cv.height = TW;
      const g = cv.getContext('2d');
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      g.drawImage(small, 0, 0, TW, TW);
      const px = x => (x - x0) / EXT * TW, pz = z => (z - z0) / EXT * TW;
      const lowAt = (x, z) => {
        const i = Math.min(N-1, Math.max(0, Math.round((x - x0) / EXT * N - 0.5)));
        const j = Math.min(N-1, Math.max(0, Math.round((z - z0) / EXT * N - 0.5)));
        return lowG[j * N + i];
      };
      yield 'ground fields';
      const FIELDS = ['#8a9a4e', '#c0aa61', '#b0a05e', '#96764f', '#6d8036',
                      '#9aa855', '#a8ab52', '#7e8f42'];
      const CS = 190;
      // (PERF-WORLDBUILD, 23 Nov 2026: a row of fields a check under a host's budget - the outer bake's fields were one task)
      for (let fz = z0; fz < z1; fz += CS) { if (HOSTB && fz > z0 && hostDue()) yield 'ground fields'; for (let fx = x0; fx < x1; fx += CS) {
        const cx = fx + CS / 2, cz = fz + CS / 2;
        const low = lowAt(cx, cz);
        if (low < 0.25) continue;
        const strip = (Math.abs(cz) < 110 && cx < 130 && cx > -1180) ? 0 : 1;
        if (!strip) continue;
        // W13: fields only on genuinely flat ground — the altitude/slope
        // `low` gate still let ~20% grades through and hillsides grew odd
        // terraced patchwork. Corner-sample the patch: > 3.2 m of relief
        // across ~160 m kills it, anything close fades.
        const gB = world.terrainHBuild || world.terrainH;   // (G1406: the build read)
        const hC = gB(cx, cz);
        let rel = 0;
        for (const [ox, oz] of [[-80, -80], [80, -80], [-80, 80], [80, 80]])
          rel = Math.max(rel, Math.abs(gB(cx + ox, cz + oz) - hC));
        if (rel > 3.2) continue;
        const fA = low * (0.55 + 0.45 * (1 - rel / 3.2));
        const ix = Math.round(fx / CS), iz = Math.round(fz / CS);
        const r1 = hsh(ix, iz), r2 = hsh(ix + 91, iz - 13), r3 = hsh(ix - 7, iz + 51);
        const w = CS * (0.80 + r3 * 0.34), d = CS * (0.72 + r2 * 0.42);
        g.save();
        g.translate(px(cx + (r1 - 0.5) * 40), pz(cz + (r2 - 0.5) * 40));
        g.rotate((r3 - 0.5) * 0.5);
        g.globalAlpha = fA * (0.32 + r2 * 0.34);
        g.fillStyle = FIELDS[(r1 * FIELDS.length) | 0];
        const W2 = w / EXT * TW, D2 = d / EXT * TW;
        g.fillRect(-W2/2, -D2/2, W2, D2);
        if (r3 > 0.55) {                       // ploughed furrows
          g.globalAlpha = fA * 0.14;
          g.fillStyle = '#6f5a3e';
          for (let u = -W2/2; u < W2/2; u += 5) g.fillRect(u, -D2/2, 2, D2);
        }
        g.globalAlpha = fA * 0.30;             // hedgerow
        g.strokeStyle = '#55672f'; g.lineWidth = 1.3;
        g.strokeRect(-W2/2, -D2/2, W2, D2);
        g.restore();
      } }
      g.globalAlpha = 1;
      if (opts.grain) yield 'ground grain';
      if (opts.grain) { // fine speckle so the ground has texture down low
        let seed = 5;
        const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
        for (let k = 0; k < 60000; k++) {
          const u = rnd() * TW, v = rnd() * TW;
          const i = Math.min(N-1, Math.round(u / TW * N)), j = Math.min(N-1, Math.round(v / TW * N));
          if (hG[j * N + i] > 320) continue;
          const t = rnd();
          g.fillStyle = t > 0.5 ? 'rgba(255,246,214,0.10)' : 'rgba(56,66,32,0.11)';
          g.fillRect(u, v, 1 + rnd() * 2.4, 1 + rnd() * 2.4);
        }
      }
      const t = new THREE.CanvasTexture(cv);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = MAX_ANISO;
      return t;
    }
    // THE ISLAND'S OWN GROUND COLOUR (W2, 2026-09-14 evening): the bench's stack
    // baked by island_prep (unlit), one texture over the whole grid, mapped by
    // world position on both rings. The analytic bake still runs for the
    // forest mask and the minimap; its colours are not drawn on an island.
    yield 'ground';
    const ISLA = world.island && world.island.albedo && world.island.grid ? world.island : null;
    // THE DRAWN LAKES' FIELD (G751/G753). The ground shader DISCARDS every fragment more than a metre inside the lake
    // field (the lake's quad covers it), so wherever no quad is drawn over a field lake the eye sees through the island
    // to the haze - a flat beige-white lens:
    //   - a lake the PREMISES FILLED: the runway's grade raised 02/20's pond by up to 1.95 m over its level (the solver
    //     is dry there, and the quad at the level was under the ground, shown only through the hole - with the cover
    //     ring's flecks lying on the true ground 17 cm above it);
    //   - the 29 lakes on the coast left "to the sea" whose interior the coast field calls land (the sea plane is never
    //     drawn there): the playtest's East Point white patch (153018/153114/153245) is the biggest, 350 x 330 m at
    //     (9830..10180, -9220..-8890), level 2.67 m, on the route from the field.
    // This copy of the field is the one the RENDERER reads: a texel inside a lake whose composed ground stands 5 cm over
    // the lake's level is set outside (-16 m). The physics' field (world.island.lake, the hydrology's) is not touched.
    // PERF-WORLDBUILD (23 Nov 2026): UNDER A HOST'S BUDGET THE SAME FIELD IS MADE IN STEPS FIRST (the closure below was a
    // 196 ms task behind a live garage at 5K): the closure's own statements with a yield between two lakes and every 256
    // texels of the fill's test ('ground: the lakes'), and the closure hands the result on. The closure's text stays as it
    // is but for that one line (GATE LOOKS and GATE LAKEBED lift it and run it). The fields' texture carries the field in
    // its alpha: GATE COMPSTEPS under COMPSTEPS_BUDGET compares that texture's bytes with the default world's.
    // THE SHORE THE PREMISES MAKE (A0 20 Dec: the pond beside 02/20 ended in a flat green wedge with a saw-tooth edge): 13/31's graded
    // side stands 4-20 cm OVER the pond there, on a shelf 40 m across. The rule above takes a texel off at +5 cm by its own centre, the
    // texels are 10 m apart and the field reads between them - so the lake's paint ran over dry ground and the water's plane cut the
    // triangles. In a lake the premises raised ground in, a texel's field is now no more than its distance to that ground (sampled 2.5 m
    // apart; "dry" from LAKE_DRY m under the level up, so the water ends where it still covers a flat shelf, a steep bank hardly
    // moves). It only ever takes water off. `high`:
    // the inside texels whose ground the caller read within LAKE_DRY of the level (no second read of every lake). Returns how many texels it took off
    const LAKE_DRY = 0.3;
    function* lakeShoreSteps(L8, high, due) {
      const G = ISLA.grid, c = G.cell, B = world.premises && world.premises.base && world.premises.base.terrainH ? world.premises.base : null, LB = ISLA.lakeBed;
      if (!B || !LB || !LB.levelOf) return 0;
      const SUB = 4, NEAR = 2, st = c / SUB; let off = 0;
      for (const L of ISLA.lakes) {
        if (!(L.level > 0.2 && L.cells >= 3)) continue;
        const lv = LB.levelOf(L), i0 = Math.max(0, Math.floor((L.x0 - G.x0) / c) - 1), i1 = Math.min(G.w - 1, Math.ceil((L.x1 - G.x0) / c) + 1);
        const j0 = Math.max(0, Math.floor((L.z0 - G.z0) / c) - 1), j1 = Math.min(G.h - 1, Math.ceil((L.z1 - G.z0) / c) + 1);
        const dryAt = (x, z) => { const h = world.terrainH(x, z); return h > lv - LAKE_DRY && h > B.terrainH(x, z) + 0.02; };
        const w = i1 - i0 + 1, raised = [], cells = new Map();
        let nq = 0;
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
          const v = ISLA.lake[j * G.w + i]; if (v <= 126 || (v > 128 && !high.has(j * G.w + i))) continue;   // (the line's own texels, and the ones inside that the caller read near the level)
          if (!(++nq & 255) && due && due()) yield 'ground: the lakes';
          if (dryAt(G.x0 + (i + 0.5) * c, G.z0 + (j + 0.5) * c)) raised.push([i, j]);
        }
        if (!raised.length) continue;
        // a cell's SUB x SUB samples, dry or not, made once
        const cellOf = (i, j) => { const k = (j - j0 + 4) * (w + 8) + (i - i0 + 4); let m = cells.get(k);
          if (!m) { m = new Uint8Array(SUB * SUB); for (let b = 0; b < SUB; b++) for (let a = 0; a < SUB; a++) m[b * SUB + a] = dryAt(G.x0 + i * c + (a + 0.5) * st, G.z0 + j * c + (b + 0.5) * st) ? 1 : 0; cells.set(k, m); }
          return m; };
        const todo = new Map();
        for (const [i, j] of raised) for (let b = -NEAR; b <= NEAR; b++) for (let a = -NEAR; a <= NEAR; a++) { const p = i + a, q = j + b; if (p >= i0 && p <= i1 && q >= j0 && q <= j1) todo.set(q * G.w + p, [p, q]); }
        for (const [k, [i, j]] of todo) {
          if (L8[k] <= 120) continue;
          if (due && due()) yield 'ground: the lakes';
          const me = dryAt(G.x0 + (i + 0.5) * c, G.z0 + (j + 0.5) * c) ? 1 : 0; let best = Infinity;
          for (let b = -NEAR; b <= NEAR; b++) for (let a = -NEAR; a <= NEAR; a++) { const m = cellOf(i + a, j + b);
            for (let q = 0; q < SUB; q++) for (let p = 0; p < SUB; p++) if (m[q * SUB + p] !== me) { const d = Math.hypot((a - 0.5) * c + (p + 0.5) * st, (b - 0.5) * c + (q + 0.5) * st); if (d < best) best = d; } }
          if (best === Infinity) { if (!me) continue; best = NEAR * c; }
          const v = 128 + Math.max(-8, Math.floor((me ? -best : best) / 4));
          if (v < L8[k]) { if (L8[k] > 128 && v <= 128) off++; L8[k] = v; }
        }
      }
      return off;
    }
    let lakeRPre = null;
    if (HOSTB && ISLA && ISLA.lake && ISLA.lakes) lakeRPre = yield* (function* () {
      // (a texel's lake is not recorded: it is judged against the HIGHEST level of every lake whose box covers it - a
      // higher neighbour's water inside a lower lake's box is its own, not a fill)
      const G = ISLA.grid, L8 = ISLA.lake.slice(), top = new Map(), high = new Set(); let n = 0;
      const boxOf = L => [Math.max(0, Math.floor((L.x0 - G.x0) / G.cell) - 2), Math.min(G.w - 1, Math.ceil((L.x1 - G.x0) / G.cell) + 2),
                          Math.max(0, Math.floor((L.z0 - G.z0) / G.cell) - 2), Math.min(G.h - 1, Math.ceil((L.z1 - G.z0) / G.cell) + 2)];
      for (const L of ISLA.lakes) { if (hostDue()) yield 'ground: the lakes'; const [i0, i1, j0, j1] = boxOf(L);
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * G.w + i; if (L8[k] <= 128) continue; const t = top.get(k); if (t === undefined || L.level > t) top.set(k, L.level); } }
      // ONLY WHERE THE PREMISES RAISED IT: the composed ground over the level AND over the island's own ground (the base
      // world's). 46 natural lakes have field texels whose raw DEM stands 0.8-3 m over their level (4 282 texels on
      // Jolene) - drawn as they always were; this is the premises' fill, not a re-judgement of the island's lakes
      const B = world.premises && world.premises.base && world.premises.base.terrainH ? world.premises.base : null;
      let nq = 0;
      if (B) for (const [k, lv] of top) {
        if (!(++nq & 255) && hostDue()) yield 'ground: the lakes';
        const i = k % G.w, j = (k - i) / G.w, x = G.x0 + (i + 0.5) * G.cell, z = G.z0 + (j + 0.5) * G.cell, h = world.terrainH(x, z);
        if (h > lv - LAKE_DRY) high.add(k);
        if (h >= lv + 0.05 && h > B.terrainH(x, z) + 0.02) { L8[k] = 124; n++; }
      }
      n += yield* lakeShoreSteps(L8, high, hostDue);
      if (n) console.log('lakes: ' + n + ' field texels the composed ground fills, not drawn as water');
      return L8;
    })();
    const lakeR = (() => {
      if (!ISLA || !ISLA.lake || !ISLA.lakes) return ISLA ? ISLA.lake : null;
      if (typeof lakeRPre !== 'undefined' && lakeRPre) return lakeRPre;   // (made in steps above, under a host's budget)
      // (a texel's lake is not recorded: it is judged against the HIGHEST level of every lake whose box covers it - a
      // higher neighbour's water inside a lower lake's box is its own, not a fill)
      const G = ISLA.grid, L8 = ISLA.lake.slice(), top = new Map(), high = new Set(); let n = 0;
      const boxOf = L => [Math.max(0, Math.floor((L.x0 - G.x0) / G.cell) - 2), Math.min(G.w - 1, Math.ceil((L.x1 - G.x0) / G.cell) + 2),
                          Math.max(0, Math.floor((L.z0 - G.z0) / G.cell) - 2), Math.min(G.h - 1, Math.ceil((L.z1 - G.z0) / G.cell) + 2)];
      for (const L of ISLA.lakes) { const [i0, i1, j0, j1] = boxOf(L);
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * G.w + i; if (L8[k] <= 128) continue; const t = top.get(k); if (t === undefined || L.level > t) top.set(k, L.level); } }
      // ONLY WHERE THE PREMISES RAISED IT: the composed ground over the level AND over the island's own ground (the base
      // world's). 46 natural lakes have field texels whose raw DEM stands 0.8-3 m over their level (4 282 texels on
      // Jolene) - drawn as they always were; this is the premises' fill, not a re-judgement of the island's lakes
      const B = world.premises && world.premises.base && world.premises.base.terrainH ? world.premises.base : null;
      if (B) for (const [k, lv] of top) {
        const i = k % G.w, j = (k - i) / G.w, x = G.x0 + (i + 0.5) * G.cell, z = G.z0 + (j + 0.5) * G.cell, h = world.terrainH(x, z);
        if (h > lv - LAKE_DRY) high.add(k);
        if (h >= lv + 0.05 && h > B.terrainH(x, z) + 0.02) { L8[k] = 124; n++; }
      }
      { const it = lakeShoreSteps(L8, high); let q; while (!(q = it.next()).done); n += q.value; }
      if (n) console.log('lakes: ' + n + ' field texels the composed ground fills, not drawn as water');
      return L8;
    })();
    // the drawn lakes' signed field at (x, z), bilinear as the shader reads it (+ inside, metres); -1e9 without one
    const lakeRsd = (x, z) => {
      if (!lakeR) return -1e9;
      const G = ISLA.grid, u = (x - G.x0) / G.cell - 0.5, v = (z - G.z0) / G.cell - 0.5;
      const i = Math.max(0, Math.min(G.w - 2, Math.floor(u))), j = Math.max(0, Math.min(G.h - 2, Math.floor(v)));
      const fu = Math.max(0, Math.min(1, u - i)), fv = Math.max(0, Math.min(1, v - j)), q = j * G.w + i;
      return (((lakeR[q] * (1 - fu) + lakeR[q + 1] * fu) * (1 - fv) + (lakeR[q + G.w] * (1 - fu) + lakeR[q + G.w + 1] * fu) * fv) - 128) * 4;
    };
    drawnLakeSD = lakeRsd;
    let islandTex = null, islandUV = null, islandTexReal = null;
    // THE ISLAND'S TEXTURES ARE THE GPU'S ONCE UPLOADED (AS1, G906). Each is a 3095 x 3920 RGBA DataTexture (46 MiB)
    // derived from the grids, and three keeps image.data for the life of the page only so that a lost context can
    // upload it again: ~277 MiB of CPU copies nobody reads. gpuOnly() drops the bytes in onUpdate (house_tarr.js's
    // way) and keeps the DERIVATION instead - on webglcontextrestored each texture's bytes are made again from the
    // grids (which the core and the CPU readers keep) before three's next upload of it.
    const gpuTex = [];
    const gpuOnly = (t, derive) => { t.onUpdate = () => { t.image.data = null; }; gpuTex.push([t, derive]); return t; };
    // G1230 (MEM-BUDGET): UPLOADED AS THE STEP ENDS, NOT AT FIRST LIGHT. The four island textures (~162 MiB of derived
    // bytes) were the GPU's only at the loading's 'upload' step - held through the whole load, the town's and the forest's
    // peak included. initTexture now: onUpdate drops the bytes there and then (the derivation stays for a lost context)
    const gpuUploadNow = (one) => { if (!renderer || typeof renderer.initTexture !== 'function') return 0; let n = 0;   // (one: that texture alone - the island ground's step in parts)
      for (const [t] of gpuTex) if ((!one || t === one) && t.image && t.image.data && t.version > 0) { try { renderer.initTexture(t); n++; } catch (e) { console.warn('island texture upload:', e && e.message); } }
      return n; };
    const gpuRestore = () => { let n = 0; for (const [t, derive] of gpuTex) if (!t.image.data) { t.image.data = derive(); t.needsUpdate = true; n++; } return n; };
    { const cv = renderer && renderer.domElement;
      if (cv && cv.addEventListener) {
        if (cv.__islandTexRestore) cv.removeEventListener('webglcontextrestored', cv.__islandTexRestore);   // a rebuilt world's list replaces the old one
        cv.__islandTexRestore = gpuRestore;
        cv.addEventListener('webglcontextrestored', gpuRestore);
      } }
    // G1230 (MEM-BUDGET): a budget with islandHalf (potato) derives the two colour textures (the albedo, the tint) at
    // half the grid's side - a 2x2 box of the RGB grid a texel: 46 -> 11.6 MiB each made and uploaded (the GPU's too).
    // The terrain codes (B: the splat's 5x5 cell kernel) and A (the lake cut, the coast) stay at the grid's own cell
    const IG = ISLA ? ISLA.grid : null, IHALF = !!(ISLA && BUD && BUD.islandHalf), W2 = IHALF ? Math.ceil(IG.w / 2) : (IG ? IG.w : 0), H2 = IHALF ? Math.ceil(IG.h / 2) : (IG ? IG.h : 0);
    const rgbTexels = src => { const G = IG, n = G.w * G.h; const out = new Uint8Array(W2 * H2 * 4);
      if (!src) { out.fill(110); return out; }
      if (!IHALF) { for (let i = 0, j = 0; i < n; i++, j += 4) { out[j] = src[i * 3]; out[j + 1] = src[i * 3 + 1]; out[j + 2] = src[i * 3 + 2]; out[j + 3] = 255; } return out; }
      for (let y = 0; y < H2; y++) { const y0 = 2 * y, y1 = Math.min(G.h - 1, y0 + 1);
        for (let x = 0; x < W2; x++) { const x0 = 2 * x, x1 = Math.min(G.w - 1, x0 + 1), o = (y * W2 + x) * 4;
          const a = (y0 * G.w + x0) * 3, b = (y0 * G.w + x1) * 3, c = (y1 * G.w + x0) * 3, d = (y1 * G.w + x1) * 3;
          for (let k = 0; k < 3; k++) out[o + k] = (src[a + k] + src[b + k] + src[c + k] + src[d + k] + 2) >> 2;
          out[o + 3] = 255; } }
      return out; };
    if (HOSTB && ISLA) yield 'ground: the albedo';   // (PERF-WORLDBUILD: the drawn lakes' field above, the albedo's texels below - two parts under a host's budget)
    if (ISLA) {
      const G = ISLA.grid, n = G.w * G.h;
      // (G1230: read at the call, not captured - a budget that drops the colour grids once drawn (app.js) leaves this a
      // flat mid grey on a lost context instead of holding 35 MB for it)
      const albedoRGBA = () => rgbTexels(ISLA.albedo);
      const albedoTex = (w, h, derive) => { const t = gpuOnly(new THREE.DataTexture(derive(), w, h, THREE.RGBAFormat, THREE.UnsignedByteType), derive);
        t.colorSpace = THREE.SRGBColorSpace; t.magFilter = t.minFilter = THREE.LinearFilter;
        t.generateMipmaps = false; t.anisotropy = MAX_ANISO; t.flipY = false; t.needsUpdate = true; return t; };
      // PERF-MEM (19 Dec 2026; MEM_TRIAL, by the preset): THE BAKED ALBEDO IS NOT SENT WHERE THE GROUND'S HOOK PAINTS OVER IT.
      // Every ground program under islandGroundHookFor reads this map and then writes diffuseColor.rgb = t (the live stack):
      // 49 MB on the card that no pixel shows. One grey texel stands in (the same map slot, the same program); the picture
      // itself is made only for a material WITHOUT the hook (islandTexFull: no hook at all, or a strip off every patch)
      const full = () => islandTexReal || (islandTexReal = albedoTex(W2, H2, albedoRGBA));
      if (typeof MEM_TRIAL === 'function' && MEM_TRIAL('albedo')) { islandTex = albedoTex(1, 1, () => new Uint8Array([128, 128, 128, 255])); islandTexFull = full; }
      else islandTex = full();
      // row 0 of the grid is its north edge (z0): v runs with z, no flip
      islandUV = (x, z) => [(x - G.x0) / (G.w * G.cell), (z - G.z0) / (G.h * G.cell)];
    }

    // ============ THE ISLAND'S GROUND, LIVE (G400, 2026-09-14) ============
    // The bench's stack IN the ground material, on knobs (F8 > environment >
    // ground): the Landsat tint, the radar as an overlay, the canopy
    // normalised as a darkness, the rocky shore off the signed coast, snow
    // above the line, then a lightness and a saturation - the user's "I need
    // to move both the terrain and the trees to see what's best". The baked
    // albedo stays the fallback (and the minimap's). Textures sampled by
    // world position; the tint is sRGB (decoded on sample under r152+).
    const GROUND = { on: false, overlay: 0.75, shade: 0.7, light: 1.38, sat: 0.94, snow: 890, shore: 1.0, mode: 0 };   // light / sat 0.94: the user's F8 world look, 2026-10-03
    // THE STACK (G404, the user: "a way to edit the stack, like I did in the
    // bench - every layer, on/off, blend mode, alpha"): five albedo layers in
    // a fixed order, each with the bench's twelve blend modes and an opacity.
    // The defaults are the bench's (the user's, 2026-09-14): class normal 1 >
    // tint normal 1 > radar overlay 0.75 > canopy shade multiply 0.7 > snow.
    const BLENDS = ['normal', 'multiply', 'screen', 'overlay', 'soft light', 'hard light', 'darken', 'lighten', 'add', 'colour', 'luminosity', 'hue'];
    const STACK = [
      { src: 'class', on: 1, mode: 0, op: 1.0 },
      { src: 'tint',  on: 1, mode: 0, op: 1.0 },
      { src: 'radar', on: 1, mode: 3, op: 0.75 },
      { src: 'shade', on: 1, mode: 1, op: 0.7 },
      { src: 'snow',  on: 1, mode: 0, op: 1.0 },
    ];
    try { const sv = JSON.parse(localStorage.getItem('flydiy.ground.stack') || 'null'); if (sv && sv.length === 5) sv.forEach((l, i) => Object.assign(STACK[i], { on: l.on, mode: l.mode, op: l.op })); } catch (e) {}
    // WS-141: a matched snow strip draws snow where this ground does - the snow layer's snowline, shared with the pavement (1e6: the layer off)
    const pavSnow = () => { if (PAV && PAV.setSnowline) PAV.setSnowline(THREE, STACK[4].on && +STACK[4].op > 0 ? GROUND.snow : 1e6); };
    pavSnow();
    // THE STACK STARTS AT ITS LAST FULL REPLACE (PERF 2026-09-23): a layer that is on, in mode 0 (the
    // replace), at op 1 and with no alpha of its own (snow's is its height) hides every layer under it - the
    // class layer's 48-tap blur ran on every ground pixel and was painted over, whole, by the tint above it
    const stackStart = () => { let k = 0; for (let i = 0; i < STACK.length; i++) if (STACK[i].on && (STACK[i].mode | 0) === 0 && +STACK[i].op >= 1 && STACK[i].src !== 'snow') k = i; return k; };
    // the bench's paint modes, in the game: 0 the stack, then each map alone
    const GROUND_MODES = ['stack', 'tint', 'radar', 'canopy', 'class', 'ndvi', 'coast', 'height', 'snow', 'terrain type', 'lakes'];
    // the class smoothing (the bench's, G405): blur in metres over the weight fields, a smooth wobble of the sample point
    Object.assign(GROUND, { classBlur: 0, edgeWobble: 0, waterMap: (world.island && world.island.hydro === 'proc') ? 0 : 1 });   // ?hydro=proc: the bake's water alone, for a clean A/B
    const gU = {}; groundU = gU;
    let classWeights = () => false;   // the class weight textures on demand (AS1, G906; set below on an island)
    let islandGroundHook = null, islandGroundHook0 = null, islandGroundHookOuter = null, islandGroundHookFine = null, SPL = null;
    let islandGroundHookM = null, islandGroundHookOuterM = null, islandGroundHookFineM = null;   // (THE MIRROR'S PLAIN GROUND, below)
    // the island ground's materials (and the premises patch's clones of them: render_premises matOwn) - re-keyed together
    // when the production / full line is crossed (groundSync, G1311); groundKey: a material's program key on that line
    const GROUND_FAMILY = new Set();
    // Experimental, visual-preserving A/B: share the expensive near/fine
    // fragment program; their morph/discard choice becomes a material uniform.
    let GROUND_DISC_SHARED = typeof location !== 'undefined' && /[?&]groundshare=1(&|$)/.test(location.search);
    let groundSync = () => {}, groundFullNow = false, groundKey = base => () => base, groundMirKey = base => () => base + ':plain';
    const islandKeyed = (m, base) => { m.customProgramCacheKey = groundKey(base); m.groundFamily = GROUND_FAMILY; GROUND_FAMILY.add(m); return m; };
    // THE MIRROR'S PLAIN GROUND (A0 27-28 Dec, the user: "plain ground first ... Can't we just use the existing plain ground shader?"; the water's
    // reflection only, ?mirplain=0 in water.js = before): each DRAWN ground material has a twin, made with it - the same material, the same hook with
    // the splat and the inspection out (the existing PLAIN ground's text, G1521), keyed as the plain state keys that text (so a plain page shares its
    // programs, three links one), linked at load with the family's stand-ins (groundWarm, unshadowed: the capture draws the ground without shadow
    // lookups). The mirror swaps a ground mesh's material for its twin during its capture only (water.js mirrorCull; groundMirPlain(m) below)
    // (OFF until the user has seen the pictures, A0 28 Dec: no twin is made, linked or listed unless the page asks, ?mirplain=1 - the load as before)
    const MIR_PLAIN = new WeakMap(), MIR_PLAIN_ON = typeof location !== 'undefined' && /[?&]mirplain=1(?:&|$)/.test(location.search || '');
    const mirTwin = (m, base, hook, attrs) => { if (!MIR_PLAIN_ON || !hook || !m) return null; const c = m.clone(); c.onBeforeCompile = hook; c.customProgramCacheKey = groundMirKey(base);
      c.userData = { progOwner: ((m.userData && m.userData.progOwner) || base) + ' (the mirror\'s plain twin)' }; c.groundFamily = GROUND_FAMILY; GROUND_FAMILY.add(c); c.groundCacheRole = 'mirror-plain'; MIR_PLAIN.set(m, c);   // (the role: never paired by ?groundcache=1's renderer)
     
      if (attrs) groundWarm(base + ':mir', () => c, attrs, false); return c; };
    const groundMirPlain = m => { const c = m && MIR_PLAIN.get(m); if (!c) return null;   // (the original's picture and colour followed: a texture swapped in later)
      if (c.map !== m.map) { if (!c.map !== !m.map) c.needsUpdate = true; c.map = m.map; } if (c.color && m.color && !c.color.equals(m.color)) c.color.copy(m.color); return c; };
    // PERF-WORLDBUILD (23 Nov 2026, for PERF-LEAD's ?groundfirst=1): THE GROUND FAMILY'S STAND-INS. A host that links the
    // ground's programs early found only the ring: the fine tiles and the contact tier are built by the frames, the far
    // terrain's quadrants by its first cut - no mesh to hand to the compiler until the eye is there. groundWarm lists
    // each DRAWN material of the family with the attribute names its meshes carry (three's key reads which exist; the
    // hook reads them) - groundApi.warm() gives, for each, { name, key, material, mesh }: the material ITSELF on one
    // bare triangle flagged as the drawn meshes are (receiveShadow), never in the scene, the same object every call.
    // (The twin is not in the list: it is only ever drawn as the premises patch's clone - render_premises patchWarm. Nor
    // is the contact tier's copy of the fine material: the same key, so the fine tiles' program - three links it once.)
    // Nothing is made until a host asks.
    const GROUND_WARM = [], WARM_SIZE = { position: 3, normal: 3, uv: 2, aCoarse: 1, aCoarseN: 3 };
    const groundWarm = (name, mat, attrs, rs) => { GROUND_WARM.push({ name, mat, attrs, mesh: null, rs: rs !== false }); };   // (rs false: THE MIRROR'S PLAIN GROUND twins, drawn unshadowed)
    const groundWarmList = () => GROUND_WARM.map(e => {
      if (!e.mesh) {
        const g = new THREE.BufferGeometry();
        for (const a of e.attrs) g.setAttribute(a, new THREE.BufferAttribute(new Float32Array(3 * WARM_SIZE[a]), WARM_SIZE[a]));
        g.attributes.position.setXYZ(1, 1, 0, 0); g.attributes.position.setXYZ(2, 0, 0, 1);
        for (let i = 0; i < 3; i++) g.attributes.normal.setXYZ(i, 0, 1, 0);
        const m = new THREE.Mesh(g, e.mat()); m.name = 'ground:warm:' + e.name; m.receiveShadow = e.rs; m.frustumCulled = false;
        e.mesh = m;
      }
      return { name: e.name, key: e.mesh.material.customProgramCacheKey(), material: e.mesh.material, mesh: e.mesh };
    });
    yield 'island ground';
    if (ISLA && ISLA.tint && ISLA.ori1) {
      const G = ISLA.grid, n = G.w * G.h;
      // THE LAYERS PACKED (G424): the six single-channel fields ride two RGBA textures - A = (ori, canopy,
      // coast, lake), B = (ndvi, terrain type) RG8 (G1251) - so the ground program spends 5 texture units on the
      // island (tint, A, B, W1, W2), not 9. The premises' patch clones this material and adds its own five
      // (the material map + four sets): with nine it FAILED TO LINK on Jolene (17 > MAX_TEXTURE_IMAGE_UNITS
      // 16) and drew nothing; the outer ring's program (the canopy hook's four on top) stood at 16 exactly.
      // The type field was NearestFilter: it is read at the texel centre now (gTT), the same texel exactly.
      const dataTex = (d) => { const t = new THREE.DataTexture(d, G.w, G.h, THREE.RGBAFormat, THREE.UnsignedByteType);
        t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.flipY = false; t.needsUpdate = true; return t; };
      // (a null b channel is 255; the packB's b is zeros, as it was: new Uint8Array(n) then, a flag now - no 12 MB array)
      // (PERF-WORLDBUILD, 23 Nov 2026: pk4Fill is the loop, a range at a time; pk4Pre holds bytes a host's budget had made in
      //  steps - the texture's FIRST make takes them, a later make (a lost context) fills its own, as before)
      const pk4Fill = (d, r, g, b, a, k0, k1) => { for (let k = k0, j = k0 * 4; k < k1; k++, j += 4) { d[j] = r ? r[k] : 0; d[j + 1] = g ? g[k] : 0; d[j + 2] = b === 0 ? 0 : b ? b[k] : 255; d[j + 3] = a ? a[k] : 0; } };
      let pk4Pre = null;
      const pk4 = (r, g, b, a) => { const make = () => { if (pk4Pre) { const p = pk4Pre; pk4Pre = null; return p; } const d = new Uint8Array(n * 4); pk4Fill(d, r, g, b, a, 0, n); return d; };
        return gpuOnly(dataTex(make()), make); };
      // G1251 B IN TWO CHANNELS (QUICK-BYTES): only (ndvi, terrain type) were ever read - .r and .g, which an RG8
      // texture returns unchanged - so B is RG8: 2 bytes a texel, not 4 (23.14 MiB on the 3095x3920 grid). A row is
      // 2 x 3095 = 6190 bytes, not a multiple of 4: the unpack alignment is 1 or every row after the first shears
      const pk2 = (r, g0) => { const make = () => { const g = typeof g0 === 'function' ? g0() : g0;   // (a function: made with the texels - G2075's flagged type)
        const d = new Uint8Array(n * 2); for (let k = 0, j = 0; k < n; k++, j += 2) { d[j] = r ? r[k] : 0; d[j + 1] = g ? g[k] : 0; } return d; };
        const t = dataTex(make()); t.format = THREE.RGFormat; t.unpackAlignment = 1; return gpuOnly(t, make); };
      // ROCK-STUDY R1: THE TERRAIN BIAS IN THE TINT'S ALPHA (it was 255 and never read - no new texture, no sampler): made by
      // ROCK_BIAS (above the steps) IN A WORKER started at the build's first line (rockBiasJob) - the box read it at 246 ms on the
      // main thread (A0, 16 Nov). The step does not wait (A0's box: the wait was 0.86 s under the link's contention): if it is not
      // in yet, the tint goes up with a NEUTRAL alpha (191 = bias 0) and the bias is written in when it lands - the tint re-derived
      // and re-uploaded once (ROCK_STATS.biasLateMs, the main thread's part). No Worker (node, a gate's stub): made here, now.
      // ?rocks=0: never asked for (the alpha stays 255: no rock reads it).
      let rockBiasA = null, rockLate = false;
      if (rockBiasJob) { if (rockBiasJob.done) rockBiasA = rockBiasJob.out; else rockLate = true; }
      const rockBias = () => {
        if (rockBiasA) return rockBiasA;
        if (rockLate) return null;   // (in flight: the neutral alpha meanwhile - tintRGBA)
        try { if (!/[?&]rocks=1(?:&|$)/.test(location.search)) return null; } catch (e) {}   // ROCKS DORMANT (the user, 21 Nov): ?rocks=1 wakes them
        const g = world.hydro && world.hydro.grids; if (!g || !g.H || !g.N) return null;
        const t0 = (typeof performance !== 'undefined') ? performance.now() : 0;
        rockBiasA = (typeof ROCK_RING_CORE !== 'undefined' && ROCK_RING_CORE.bakeIsland && ISLA.ttype)   // (no Worker: the island's macro bake here - v1's field, the shader's encoding)
          ? ROCK_RING_CORE.bakeIsland({ H: Float32Array.from(g.H), N: g.N, hx0: g.x0, hz0: g.z0, hdx: g.dx, flow: ROCK_RING_CORE.flowGrid(Float32Array.from(g.H), g.N, g.dx * g.dx / 25), TT: ISLA.ttype, ND: ISLA.ndvi, IGw: ISLA.grid.w, IGh: ISLA.grid.h, IGx0: ISLA.grid.x0, IGz0: ISLA.grid.z0, IGcell: ISLA.grid.cell, gx0: ISLA.grid.x0, gz0: ISLA.grid.z0, cs: ISLA.grid.cell * (IHALF ? 2 : 1), W2, H2 })
          : new Uint8Array(W2 * H2);
        if (typeof window !== 'undefined') window.ROCK_STATS = Object.assign(window.ROCK_STATS || {}, { biasMs: Math.round(((typeof performance !== 'undefined') ? performance.now() : 0) - t0), biasWorker: false, biasGrid: g.N, tint: [W2, H2] });
        return rockBiasA; };
      const tintRGBA = () => { const o = rgbTexels(ISLA.tint), a = rockBias();
        if (a) for (let k = 0, j = 3; k < a.length; k++, j += 4) o[j] = a[k];
        else if (rockLate) for (let j = 3; j < o.length; j += 4) o[j] = 0;   // (the bake in flight: 'no field' - the macro texture near the eye meanwhile)
        return o; };
      const tintTex = gpuOnly(new THREE.DataTexture(tintRGBA(), W2, H2, THREE.RGBAFormat, THREE.UnsignedByteType), tintRGBA);
      tintTex.colorSpace = THREE.SRGBColorSpace; tintTex.magFilter = tintTex.minFilter = THREE.LinearFilter;
      tintTex.generateMipmaps = false; tintTex.flipY = false; tintTex.anisotropy = MAX_ANISO; tintTex.needsUpdate = true;
      if (rockLate) rockBiasJob.onDone = () => {   // the bias lands: written into the tint (its bytes, or re-derived if the upload dropped them)
        const t0 = (typeof performance !== 'undefined') ? performance.now() : 0;
        rockLate = false; rockBiasA = rockBiasJob.out;   // (null: the worker failed - rockBias() makes it here)
        const a = rockBias(), d = tintTex.image && tintTex.image.data;
        if (a && d) for (let k = 0, j = 3; k < a.length; k++, j += 4) d[j] = a[k];
        else tintTex.image.data = tintRGBA();
        tintTex.needsUpdate = true;
        if (typeof window !== 'undefined') window.ROCK_STATS = Object.assign(window.ROCK_STATS || {}, { biasLateMs: Math.round(((typeof performance !== 'undefined') ? performance.now() : 0) - t0) }); };
      // the baked field at a point: bilinear over the bake's bytes as the shader's linear read (byte (field + 0.3) / 1.5, 0 = none)
      const rockFieldAt = (x, z) => {
        const a = rockBiasA; if (!a) return null;
        const cs = IG.cell * (IHALF ? 2 : 1), fx = (x - IG.x0) / cs - 0.5, fz = (z - IG.z0) / cs - 0.5, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
        const b = (ii, jj) => a[Math.min(H2 - 1, Math.max(0, jj)) * W2 + Math.min(W2 - 1, Math.max(0, ii))];
        const q = ((b(i, j) * (1 - u) + b(i + 1, j) * u) * (1 - v) + (b(i, j + 1) * (1 - u) + b(i + 1, j + 1) * u) * v) / 255;
        return q < 0.004 ? -9 : q * 1.5 - 0.3; };
      // the STONE at the point (v1's fine terms and joints included: 1 on the slab, 0 in a joint or a fleck of green between)
      rockExpoAt = (x, z) => { const E = rockFieldAt(x, z); if (E === null) return rockLate ? -1 : 0; if (E < 0.05) return 0; return ROCK_RING_CORE.expoAt(x, z, E)[0]; };
      // THE GREENERY OVER THE ROCK (the user, 17 Nov: "so bushes can grow there"): inside a rock zone, the green between the stones -
      // the joints' soil, the speckles, the mottle's holes; 0 off the rock zones (the open hillside is the planters' own)
      rockGreenAt = (x, z) => { const E = rockFieldAt(x, z); if (E === null) return rockLate ? -1 : 0; if (E < 0.05) return 0; const r = ROCK_RING_CORE.expoAt(x, z, E); return r[1] * (1 - r[0]); };
      function dataTex1() { const t = new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RGBAFormat, THREE.UnsignedByteType); t.needsUpdate = true; return t; }
      // the eight class weight fields (the bench's): one-hot per group, LINEAR - a blur of weights is a smooth field
      const W_SLOTS = [{ 10: 0, 20: 1, 30: 2, 40: 3, 50: 3 }, { 60: 0, 80: 1, 90: 2, 100: 3 }];
      const classW = slot => () => { const w = new Uint8Array(n * 4); if (ISLA.cover) for (let k = 0; k < n; k++) { const i = slot[ISLA.cover[k]]; if (i !== undefined) w[k * 4 + i] = 255; } return w; };
      classWeights = () => {
        if (gU.uGW1.value.image.width > 1 || !((stackStart() === 0 && STACK[0].on) || (GROUND.mode | 0) === 4)) return false;
        const w1 = classW(W_SLOTS[0]), w2 = classW(W_SLOTS[1]);
        gU.uGW1.value = gpuOnly(dataTex(w1()), w1); gU.uGW2.value = gpuOnly(dataTex(w2()), w2);
        return true;
      };
      // PERF-WORLDBUILD (23 Nov 2026): THE ISLAND GROUND'S STEP IN PARTS under a host's budget (HOSTB: the world built behind
      // a live garage - this step was a 474 ms freeze at 5K, 23 Nov): the tint (above), the fields' texture, the types' flags
      // (splat_ground oneCodeSteps: its run passes a block of rows a step), their texture, the uploads one a step, the water's
      // fields, the sets. The same work in the same order (the uniforms in two assigns, their order kept); nothing between two parts reads what the next makes. With no
      // host budget: one step, as it was.
      if (HOSTB) { yield 'island ground: the fields';
        const d = new Uint8Array(n * 4); for (let k0 = 0; k0 < n; k0 += 1048576) { if (k0 && hostDue()) yield 'island ground: the fields'; pk4Fill(d, ISLA.ori1, ISLA.canopy, ISLA.coast, lakeR, k0, Math.min(n, k0 + 1048576)); }
        pk4Pre = d; }
      Object.assign(gU, {
        uGTint: { value: tintTex },
        uGPackA: { value: pk4(ISLA.ori1, ISLA.canopy, ISLA.coast, lakeR) } });   // a missing coast is 255 (all land), the rest 0; the lake the DRAWN one (G751: lakeR)
      // (G2075, GROUND-COST: bit 7 of the type = the splat's vote window is one code - splat_ground oneCode; the GPU copy only)
      // (a plain ground at the build skips it: no vote reads the bit, and a cell without it is only the full vote - correct either way)
      const oneOn = () => typeof SPLAT_GROUND !== 'undefined' && SPLAT_GROUND.oneCode && !(typeof window !== 'undefined' && window.GFX && window.GFX.get && window.GFX.get().ground === 'plain');
      let one1 = null;   // (the flags made in steps: the texture's first make takes them; a later make - a lost context - makes its own)
      if (HOSTB) { yield 'island ground: the types'; if (ISLA.ttype && oneOn() && SPLAT_GROUND.oneCodeSteps) one1 = yield* SPLAT_GROUND.oneCodeSteps(ISLA.ttype, G.w, G.h); }
      const packB = pk2(ISLA.ndvi, ISLA.ttype ? () => { if (one1) { const o = one1; one1 = null; return o; } return oneOn() ? SPLAT_GROUND.oneCode(ISLA.ttype, G.w, G.h) : ISLA.ttype; } : null);
      Object.assign(gU, {
        uGPackB: { value: packB },
        uGGrid: { value: new THREE.Vector4(G.x0, G.z0, G.w * G.cell, G.h * G.cell) },
        uGOverlay: { value: GROUND.overlay }, uGShade: { value: GROUND.shade }, uGLight: { value: GROUND.light },
        uGSat: { value: GROUND.sat }, uGSnow: { value: GROUND.snow }, uGShore: { value: GROUND.shore },
        uGP90: { value: Math.max(4, (ISLA.canopyP90 || 15)) },
        uGMode: { value: 0 }, uGHMax: { value: Math.max(100, ISLA.hMax || 1.1e3) },   // (1.1e3: GATE SITE reads a bare 1100 as the old runway length - red since G400)
        uGBlur: { value: GROUND.classBlur }, uGWobble: { value: GROUND.edgeWobble }, uGWaterMap: { value: GROUND.waterMap }, uGCell: { value: G.cell },
        // THE CLASS WEIGHTS, BUILT ON DEMAND (AS1, G906): read only by gClassSmooth - the stack's class layer (drawn
        // only when the stack starts at it: stackStart(), PERF 2026-09-23) and debug mode 4. Until one of those is
        // selected both are a 1x1 zero texel (the same program; nothing samples them): 2 x 46 MiB of CPU and GPU not
        // made. classWeights() (above) makes the pair the first time either is asked for
        uGW1: { value: dataTex1() },
        uGW2: { value: dataTex1() },
        uLOn: { value: STACK.map(l => l.on) }, uLMode: { value: STACK.map(l => l.mode) }, uLOp: { value: new Float32Array(STACK.map(l => l.op)) },
        uLStart: { value: stackStart() },
        uFine: { value: new THREE.Vector4(0, 0, 0, 120) },   // the fine disc (TERRAIN FOLLOW-UP 2): centre, radius (0 = off), the geomorph band
        uTier: { value: new THREE.Vector4(0, 0, 0, 0) },     // G2115: the contact tier's sink - off here (TIER_U: the patch's and the fine tiles' own)
        // THE ROCK MAP (rock_map.js): the rocks' top view over 2 km round the eye, read where the cover ring's meshes have faded
        uRockMap: { value: (() => { const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1, THREE.RGBAFormat, THREE.UnsignedByteType); t.needsUpdate = true; return t; })() },
        uRockRect: { value: new THREE.Vector4(0, 0, 1, 0) }, uRockFade: { value: new THREE.Vector4(50, 220, 0.5, 1) }, uRockTone: { value: new THREE.Vector2(0.85, 0.8) },
        uRingF: { value: new THREE.Vector4(0.55, 450, 90, 0) },   // ROCK-STUDY: the relief's fold (rock_ring.js sets it)
      });
      GROUND.on = true;
      classWeights();   // a saved stack that starts at the class layer asks for them now
      if (HOSTB) { for (const e of gpuTex.slice()) { const t = e[0]; if (!(t.image && t.image.data && t.version > 0)) continue; yield 'island ground: an upload'; gpuUploadNow(t); }
        yield 'island ground: the calm field'; }
      else gpuUploadNow();
      if (typeof WATER !== 'undefined' && WATER.setSDF) WATER.setSDF(gU.uGPackA.value, gU.uGGrid.value);   // G460: the water reads the coast and lake fields (kept until the material is made below)
      if (typeof WATER !== 'undefined' && WATER.setCoast && ISLA) WATER.setCoast(ISLA.grid, ISLA.coast, lakeR);   // G2839: the same fields on the CPU - the ring's distances to land and water
      // BAY-MIRROR: the sea's shelter - the world's own calm field (28_island.js), the bytes its waterH scales the floats' swell
      // by, so the water draws the bay as calm as the physics feels it (one source)
      if (typeof WATER !== 'undefined' && WATER.setCalm && typeof world.calmField === 'function') WATER.setCalm(THREE, world.calmField());
      // THE SPLAT (alpha splatting, 2026-09-20): the ground drawn by terrain
      // type from the library (src/viewer/splat_ground.js owns it): two
      // texture arrays on top of the island's five units - 10 / 14 / 15 of 16
      // on the near ring / outer ring / premises patch (tools/sampler_census.js)
      // G1521 (POTATO-DEEP): the GRAPHICS row's 'plain' ground at the build (potato) - the programs carry no splat and the
      // sets are never fetched until a step asks for them (gfx_settings.js apply: sp.plain(false))
      const GPLAIN0 = typeof window !== 'undefined' && window.GFX && window.GFX.get && window.GFX.get().ground === 'plain';
      // G2075 (GROUND-COST): ...and the LEAN program at the build (retro: one set a type compiled in) - the row's own key from the first compile
      const GLEAN0 = typeof window !== 'undefined' && window.GFX && window.GFX.get && window.GFX.get().ground === 'lean';
      // WS-378: ...and the TEXTURED grounds (the default since hotfix 195): the row's strip from the build on, so the programs linked
      // early at 'ground programs' are the drawn ones (GATE STRIPWORKER 2c) - gfx_settings' apply finds it set and re-keys nothing
      const GV20 = { v2: 'v2s0', v2b: 'v2s1', v2c: 'v2s2' }[typeof window !== 'undefined' && window.GFX && window.GFX.get ? window.GFX.get().ground : ''] || null;
      if (HOSTB) yield 'island ground: the sets';
      SPL = (typeof SPLAT_GROUND !== 'undefined' && SPLAT_GROUND) ? SPLAT_GROUND.make(gU, ISLA, { plain: GPLAIN0, lean: GLEAN0, v2: GV20, farLight: typeof window !== 'undefined' && !!window.GFX && !!window.GFX.get && window.GFX.get().ground === 'far1' }) : null;
      // (Plateau 30: stage 1's mask noise baked once on the GPU, before any ground program links - the vary's by default, the mask's only with ?v2notri=0, GROUND_V2.NOISE)
      if (SPL && typeof GROUND_V2 !== 'undefined' && GROUND_V2.noiseBake) GROUND_V2.noiseBake(renderer, SPL.uniforms, typeof GROUND_FIELDS !== 'undefined' ? GROUND_FIELDS : null);
      // THE FINE RING (TERRAIN FOLLOW-UP 2, 2026-09-22): `side` says what a material does at the disc
      // of fine tiles round the eye - the near ring (-1) DISCARDS its fragments inside the disc's
      // radius, a fine tile (+1) discards outside it and GEOMORPHS its rim to the ring's own surface
      // (aCoarse / aCoarseN: the ring's triangles sampled exactly, so the two coincide at the edge),
      // the twin and the outer ring (0) do neither. uFine = (cx, cz, R, band); R 0 = the disc is off.
      // (the `dry` twin is gone with the lake cut, G1335: no ground program discards for a lake any more - every one
      // keeps early-Z, which the lake cut's discard had cost the far terrain's wet patches, 2.6 ms of its 5.6 at the stand)
      // THE PRODUCTION GROUND (COLD-LINKS G1311): the paint modes (F8's tint / radar / canopy / class / ndvi / coast /
      // height / snow / terrain type / lakes views) and the class layer's smoothing are INSPECTION - the default stack
      // starts at the tint (stackStart 1) and paints mode 0, so neither runs - yet FXC compiled them into every ground
      // program: gClassSmooth's 8 x 3 blur is two constant-bound loops (unrolled: 48 + 2 fetches) at TWO call sites (the
      // stack's class layer and paint mode 4), the stack's call inside a loop with a `continue` (ANGLE's gradient-free
      // 'Lod0' copy of it on top). The ground's programs were the cold load's long pole (CESSNA-LINKS G1221: 40-58 s
      // each). Now the programs carry them only when the state asks for them (groundFull: a paint mode, or a stack that
      // draws its class layer) - the same uniforms, the same math on the default path; the full text keys apart
      // (':full') and the ground's materials (GROUND_FAMILY, the premises patch's clones included) re-key when F8 crosses
      // the line, once: every later edit inside the full program is a uniform again.
      const groundFull = () => (GROUND.mode | 0) !== 0 || (stackStart() === 0 && !!STACK[0].on) || !!(SPL && SPL.api.masking());   // (+ the splat's magenta mask)
      // G1521: ...and the PLAIN ground (the 'ground' row's cheapest step): the splat's text out of every ground program
      const groundPlain = () => !!(SPL && SPL.api.plain());
      let groundPlainNow = groundPlain();
      // GROUND-COST G2075: the measuring strips (splat_ground api.strip) key the programs apart too ('' = none, production)
      const groundStrip = () => (SPL && SPL.api.stripKey ? SPL.api.stripKey() : '') + (SPL && SPL.api.lean && SPL.api.lean() && !SPL.api.plain() && !(SPL.api.v2 && SPL.api.v2() >= 0) ? ':lean' : '');   // (+ G2075's lean program; WS-216's v2 keys ':v2s<N>' in stripKey)
      let groundStripNow = groundStrip();
      groundSync = () => { const f = groundFull(), p = groundPlain(), st = groundStrip(); if (f === groundFullNow && p === groundPlainNow && st === groundStripNow) return; groundFullNow = f; groundPlainNow = p; groundStripNow = st; for (const m of GROUND_FAMILY) m.needsUpdate = true; };
      groundFullNow = groundFull();
      if (SPL) SPL.api.onInspect = () => groundSync();
      groundKey = base => () => (GROUND_DISC_SHARED && (base === 'island-ring' || base === 'island-fine') ? 'island-disc-shared' : base) + (groundFull() ? ':full' : '') + (groundPlain() ? ':plain' : '') + groundStrip();
      // (THE MIRROR'S PLAIN GROUND: the key the plain state gives the same text - never full, never lean, the measuring strips kept)
      groundMirKey = base => () => (GROUND_DISC_SHARED && (base === 'island-ring' || base === 'island-fine') ? 'island-disc-shared' : base) + ':plain' + (SPL && SPL.api.stripKey ? SPL.api.stripKey() : '');
      const islandGroundHookFor = (side, rock, mir) => sh => {   // (mir: THE MIRROR'S PLAIN GROUND - the plain text whatever the state)
        const full = !mir && groundFull();
        const sharedDisc = GROUND_DISC_SHARED && side !== 0, fineVertex = side > 0 || sharedDisc;
        // G1521: the splat in this program, or not (the plain ground: none of its text, its arrays or its uniforms)
        const SP = SPL && !mir && !SPL.api.plain() ? SPL : null;
        // WS-216 (ground_v2.js): the GROUND v2 stage's text in the splat's place - its own helpers and call, no normal / roughness splice
        const V2T = !!(SP && SP.api.v2 && SP.api.v2() >= 0);
        const FARL = !!(SP && !V2T && !full && SP.api.farLight && SP.api.farLight());   // FAR-LIGHT (splat_ground): past the detail fade's end, v2's light text
        if (typeof ATMO !== 'undefined') ATMO.inject(sh);   // S4: the aerial-perspective sampler (a hook of its own loses the prototype's)
        // G1531: THE SAME UNIFORMS IN EVERY STATE - the splat's even when this program is plain (a program ignores what it does not
        // declare). three r186 reuses a material's CACHED program (lean again after plain) WITHOUT this hook, keeping the uniforms
        // object of the LAST compile: a plain compile's set (no uSplat / uSplatN) left the reused lean program's array samplers on
        // unit 0, where a 2D map is bound - GL_INVALID_OPERATION on every ground draw, nothing drawn (GROUND-COST, 6 Oct)
        Object.assign(sh.uniforms, gU, SPL ? SPL.uniforms : {});
        // Keep the binding in legacy mode too: returning to a cached shared
        // program must not inherit a last-compile uniforms map without it.
        sh.uniforms.uGroundDiscSide = { value: side };
        const GSD = (SPL && SPL.api.stripDefs ? SPL.api.stripDefs() : '') + (SP && SP.api.lean && SP.api.lean() ? '#define SPLAT_ONE 1\n' : '')
          + (side === 0 && SP ? '#define GS_TRLITE 1\n' : '');   // ROCK-STUDY R1: the outer ring and the premises patch - the rock's micro and joints out   // GROUND-COST G2075: the measuring strips ('' in production) and the lean program's define
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vWPi;\nuniform vec4 uFine;\nuniform vec4 uTier;\nattribute float aPav; varying float vPav;\n' +
            // ROCK-STUDY: the RELIEF's vertices (rock_ring.js) carry the macro (aRM, aRX) and their offset (aRD); on the ground's own
            // meshes the attributes are absent (aRM.w reads 1: not a relief vertex). The relief folds back under the ground toward
            // the ring's reach (uRingF: sink, reach, band)
            'attribute vec4 aRM, aRX; attribute vec3 aRD; varying vec4 vRM, vRX; uniform vec4 uRingF;\n' +
            (sharedDisc ? 'uniform float uGroundDiscSide;\n' : '') +
            (fineVertex ? 'attribute float aCoarse; attribute vec3 aCoarseN;\nfloat fineK(){ return 1.0 - smoothstep(uFine.z - uFine.w, uFine.z, distance(position.xz, uFine.xy)); }\n' : ''))
          .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>' + (fineVertex ? '\n' + (sharedDisc ? 'if (uGroundDiscSide > 0.0) ' : '') + 'objectNormal = normalize(mix(aCoarseN, objectNormal, fineK()));' : ''))
          .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (fineVertex ? (sharedDisc ? 'if (uGroundDiscSide > 0.0) ' : '') + 'transformed.y = mix(aCoarse, transformed.y, fineK());\n' : '') +
            'vRM = aRM; vRX = aRX; if (aRM.w > 1.5 && aRM.w < 3.5) { float rf = 1.0 - smoothstep(uRingF.y - uRingF.z, uRingF.y, distance((modelMatrix * vec4(transformed, 1.0)).xz, cameraPosition.xz));\n' +
            '  transformed += aRD * rf - vec3(0.0, uRingF.x * (1.0 - rf), 0.0); }\n' +
            'vWPi = (modelMatrix * vec4(transformed, 1.0)).xyz; vPav = aPav;\n' +
            // G2115 (TERRAIN-MATCH): UNDER THE CONTACT TIER (ground_tier.js) a vertex more than a cell inside its square goes uTier.w
            // under - every triangle it is in lies inside the square, under the tier (translation-only model matrices: the patch's
            // blocks, the tiles). Off (uTier.z 0) for every material but the patch's and the fine tiles' (TIER_U)
            '{ vec2 tD = abs(vWPi.xz - uTier.xy); if (max(tD.x, tD.y) < uTier.z) { transformed.y -= uTier.w; vWPi.y -= uTier.w; } }');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vWPi;\nuniform vec4 uFine;\nvarying float vPav;\nvarying vec4 vRM, vRX;\n' + (sharedDisc ? 'uniform float uGroundDiscSide;\n' : '') +
            (rock ? 'uniform sampler2D uRockMap; uniform vec4 uRockRect, uRockFade; uniform vec2 uRockTone;\n' : '') +
            'uniform sampler2D uGTint, uGPackA, uGPackB, uGW1, uGW2; uniform vec4 uGGrid;\n' +
            'uniform float uGBlur, uGWobble, uGWaterMap, uGCell;\n' +
            // the packed fields: A = (ori, canopy, coast, lake), B = (ndvi, terrain type); the type at its texel's CENTRE (a nearest read off a linear texture)
            'float gLake(vec2 uv){ return texture2D(uGPackA, uv).a; }\n' +
            'float gHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\n' +
            'float gVnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);\n' +
            '  return mix(mix(gHash(i), gHash(i + vec2(1.0, 0.0)), f.x), mix(gHash(i + vec2(0.0, 1.0)), gHash(i + vec2(1.0, 1.0)), f.x), f.y); }\n' +
            (full ?   // the inspection's own helpers (groundFull, G1311)
            'float gTT(vec2 uv){ vec2 gn = uGGrid.zw / uGCell; return mod(floor(texture2D(uGPackB, (floor(uv * gn) + 0.5) / gn).g * 255.0 + 0.5), 128.0) / 255.0; }\n' +   // (G2075: bit 7 is the vote's one-code flag)
            // the class colours, DISTINCT (G405): tree, shrub, grass, crop, built, bare, snow, water, wetland, moss
            'vec3 gClassRow(int i){ if (i == 0) return vec3(0.02,0.45,0.05); if (i == 1) return vec3(0.75,0.55,0.05); if (i == 2) return vec3(0.65,0.95,0.20);\n' +
            '  if (i == 3) return vec3(0.95,0.30,0.75); if (i == 4) return vec3(0.35,0.35,0.35); if (i == 5) return vec3(0.02,0.10,0.95);\n' +
            '  if (i == 6) return vec3(0.15,0.85,0.85); return vec3(0.55,0.15,0.55); }\n' +
            // the class as smooth weight fields, blurred over a ring (the bench's classSmooth)
            'vec3 gClassSmooth(vec2 xz, vec3 c0, vec3 c1, vec3 c2, vec3 c3, vec3 c4, vec3 c5, vec3 c6, vec3 c7){\n' +
            '  vec2 p = xz; if (uGWobble > 0.0) { vec2 q = xz / 45.0; p += (vec2(gVnoise(q), gVnoise(q + 31.0)) - 0.5) * 2.0 * uGWobble; }\n' +
            '  vec2 uv0 = (p - uGGrid.xy) / uGGrid.zw; vec4 A = texture2D(uGW1, uv0) * 2.0, B = texture2D(uGW2, uv0) * 2.0; float ws = 2.0;\n' +
            '  if (uGBlur > 0.5) { for (int k = 0; k < 8; k++) { float an = float(k) * 0.7854; vec2 d = vec2(cos(an), sin(an));\n' +
            '    for (int r = 1; r <= 3; r++) { float w = r == 1 ? 1.0 : (r == 2 ? 0.6 : 0.3); vec2 uv1 = (p + d * uGBlur * float(r) * 0.4 - uGGrid.xy) / uGGrid.zw;\n' +
            '      A += texture2D(uGW1, uv1) * w; B += texture2D(uGW2, uv1) * w; ws += w; } } }\n' +
            '  A /= ws; B /= ws; float tot = A.r + A.g + A.b + A.a + B.r + B.g + B.b + B.a;\n' +
            '  vec3 c = A.r * c0 + A.g * c1 + A.b * c2 + A.a * c3 + B.r * c4 + B.g * c5 + B.b * c6 + B.a * c7;\n' +
            '  return tot > 1e-3 ? c / tot : c0; }\n' +
            // the terrain type palette (G405): sea, lake, heath, muskeg, sand, scree, rock, scrub, forest, snow, built - and 15 lush (2026-09-22)
            'vec3 gTTCol(float c){ int i = int(c + 0.5);\n' +
            '  if (i == 0) return vec3(0.02,0.05,0.30); if (i == 1) return vec3(0.05,0.35,0.95); if (i == 2) return vec3(0.75,0.85,0.25); if (i == 3) return vec3(0.35,0.55,0.15);\n' +
            '  if (i == 4) return vec3(0.95,0.85,0.55); if (i == 5) return vec3(0.55,0.50,0.45); if (i == 6) return vec3(0.30,0.28,0.28); if (i == 7) return vec3(0.60,0.65,0.05);\n' +
            '  if (i == 8) return vec3(0.02,0.35,0.05); if (i == 9) return vec3(0.98,0.98,1.0); if (i == 15) return vec3(0.45,0.95,0.20); return vec3(0.95,0.10,0.10); }\n'
            : '') +
            'uniform float uGOverlay, uGShade, uGLight, uGSat, uGSnow, uGShore, uGP90, uGHMax; uniform int uGMode;\n' +
            'uniform int uLOn[5]; uniform int uLMode[5]; uniform float uLOp[5]; uniform int uLStart;\n' +
            'float gLuma(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }\n' +
            'vec3 gBlend(vec3 b, vec3 s, int m){\n' +
            '  if (m == 1) return b * s; if (m == 2) return 1.0 - (1.0 - b) * (1.0 - s);\n' +
            '  if (m == 3) return mix(2.0 * b * s, 1.0 - 2.0 * (1.0 - b) * (1.0 - s), step(0.5, b));\n' +
            '  if (m == 4) return mix(b - (1.0 - 2.0 * s) * b * (1.0 - b), b + (2.0 * s - 1.0) * (sqrt(b) - b), step(0.5, s));\n' +
            '  if (m == 5) return mix(2.0 * b * s, 1.0 - 2.0 * (1.0 - b) * (1.0 - s), step(0.5, s));\n' +
            '  if (m == 6) return min(b, s); if (m == 7) return max(b, s); if (m == 8) return b + s;\n' +
            '  if (m == 9) { float lb = gLuma(b), ls = max(gLuma(s), 1e-3); return s * (lb / ls); }\n' +
            '  if (m == 10) { float lb = max(gLuma(b), 1e-3), ls = gLuma(s); return b * (ls / lb); }\n' +
            '  if (m == 11) { float lb = gLuma(b), ls = max(gLuma(s), 1e-3); return mix(vec3(lb), s * (lb / ls), 0.7); }\n' +
            '  return s; }\n' +
            (full ?
            'vec3 gClassCol(float c){ if (abs(c-10.0)<0.5) return vec3(0.06,0.20,0.06); if (abs(c-20.0)<0.5) return vec3(0.28,0.31,0.10);\n' +
            '  if (abs(c-30.0)<0.5) return vec3(0.36,0.41,0.12); if (abs(c-50.0)<0.5) return vec3(0.35,0.20,0.20); if (abs(c-60.0)<0.5) return vec3(0.28,0.25,0.22);\n' +
            '  if (abs(c-80.0)<0.5) return vec3(0.02,0.06,0.20); if (abs(c-90.0)<0.5) return vec3(0.16,0.28,0.16); if (abs(c-100.0)<0.5) return vec3(0.38,0.36,0.15); return vec3(0.2); }' : '') +
            (SP ? (V2T ? SP.v2Common : full ? SP.glslCommonFull : SP.glslCommon) + (FARL ? SP.farCommon : '') : ''))
          .replace('#include <map_fragment>', '#include <map_fragment>\n' +
            // the fine disc's edge: one of the two surfaces per pixel, decided before any of the ground's cost
            (sharedDisc ? 'if (uGroundDiscSide < 0.0) { if (uFine.z > 0.0 && distance(vWPi.xz, uFine.xy) < uFine.z && vRM.w < 1.5) discard; } else if (distance(vWPi.xz, uFine.xy) > uFine.z) discard;\n'
              : side < 0 ? 'if (uFine.z > 0.0 && distance(vWPi.xz, uFine.xy) < uFine.z && vRM.w < 1.5) discard;\n' : side > 0 ? 'if (distance(vWPi.xz, uFine.xy) > uFine.z) discard;\n' : '') +
            '{ vec2 guv = (vWPi.xz - uGGrid.xy) / uGGrid.zw;\n' +
            // THE DEEP BED IS NOT PAINTED (PERF 2026-09-23): 25 m under the sea's level the water in front of it is
            // opaque to 1 - exp(-0.3 x 25) = 99.9 % at its clearest (water.js: alpha = 1 - exp(-opa D), opa >= 0.3),
            // and that bed - the far terrain's shelf and the ring's round the island - was shaded whole, splat and
            // stack, under the sea at every view that looks out to it
            '  bool gDeep = vWPi.y < -25.0;\n' +
            '  vec3 tint = texture2D(uGTint, guv).rgb;\n' +
            '  float lsd = (gLake(guv) * 255.0 - 128.0) * 4.0;\n' +
            // THE GROUND IS NOT CUT UNDER A LAKE (LAKE-HOLES G1335, the user 2026-10-03: "unacceptable"). Since
            // 2026-09-21 every fragment a metre inside the lake field was DISCARDED ("no ground inside the water": the
            // ring's chords stood over the flattened lake in a pale rim) - and wherever the shore stood over the water
            // that left a vertical gap between the ground's cut edge and the flat water, the clear colour through it,
            // worst on far shores. The ground is CARVED now (28_island.js lakeBed: under the level from the line in,
            // the bank sloped down to it) and drawn whole; the water lies on it and the depth test makes the shore.
            // THE SHORE IS A MIXED PIXEL (G406): a 30 m Landsat texel over a 20 m pond is half
            // water, dark; within 45 m of a lake edge the tint is taken from 45 m further out
            // (the field's own gradient says which way out is)
            '  if (lsd > -45.0 && lsd <= 0.0) { vec2 e = vec2(10.0 / uGGrid.z, 10.0 / uGGrid.w);\n' +
            '    vec2 gr = vec2(gLake(guv + vec2(e.x, 0.0)) - gLake(guv - vec2(e.x, 0.0)), gLake(guv + vec2(0.0, e.y)) - gLake(guv - vec2(0.0, e.y)));\n' +
            '    if (dot(gr, gr) > 1e-10) { vec2 outw = -normalize(gr) * vec2(45.0 / uGGrid.z, 45.0 / uGGrid.w);\n' +
            '      tint = mix(tint, texture2D(uGTint, guv + outw).rgb, smoothstep(-45.0, 0.0, lsd)); } }\n' +
            '  vec4 gA = texture2D(uGPackA, guv);\n' +
            '  float r1 = gA.r;\n' +
            '  float can = gA.g * 255.0;\n' +
            // SNOW SHEDS OFF STEEP GROUND (G409, the user): full below 25 deg, none by 40
            // (`normal` is not yet defined at map_fragment: the slope comes from the world position's screen derivatives)
            '  vec3 gN = normalize(cross(dFdx(vWPi), dFdy(vWPi))); gN *= sign(gN.y);\n' +
            '  float gSlope = acos(clamp(gN.y, 0.0, 1.0));\n' +
            '  float snowA = smoothstep(uGSnow - 60.0, uGSnow + 60.0, vWPi.y) * (1.0 - smoothstep(0.436, 0.698, gSlope));\n' +
            '  vec3 t = vec3(0.5);\n' +
            '  for (int i = 0; i < 5; i++) {\n' +
            '    if (i < uLStart || uLOn[i] == 0 || gDeep) continue;\n' +
            '    vec3 s; float a = 1.0;\n' +
            // (the class layer is drawn only by a full program: in the production one it is under the stack's start, or off)
            (full ? '    if (i == 0) s = gClassSmooth(vWPi.xz, vec3(0.06,0.20,0.06), vec3(0.28,0.31,0.10), vec3(0.36,0.41,0.12), vec3(0.35,0.20,0.20), vec3(0.28,0.25,0.22), vec3(0.02,0.06,0.20), vec3(0.16,0.28,0.16), vec3(0.38,0.36,0.15));\n'
                  : '    if (i == 0) s = vec3(0.5);\n') +
            '    else if (i == 1) s = tint;\n' +
            '    else if (i == 2) s = vec3(r1);\n' +
            '    else if (i == 3) s = vec3(1.0 - 0.45 * clamp(can / uGP90, 0.0, 1.2));\n' +
            '    else { s = vec3(0.85, 0.88, 0.95); a = snowA; }\n' +
            '    t = mix(t, gBlend(t, s, uLMode[i]), uLOp[i] * a);\n' +
            '  }\n' +
            // THE SPLAT over the stack (the stack is the macro it fades to at distance); the
            // rocky shore band below yields to it (the splat's own shingle / sand / cliff)
            // GROUND-COST G2075: NOT UNDER THE APRON - where the premises patch is sunk under a pavement's opaque interior (aPav 1 on
            // the whole triangle, render_premises) the pavement drawn over it covers it whole: the splat is not computed (the stand's
            // ground was half apron - its splat shaded and painted over)
            (SP ? '  if (!gDeep && vPav < 0.999) {\n' + (FARL ? SP.farMap : V2T ? SP.v2Map : SP.glslMap) + '  }\n' : '') +
            // THE PLAIN GROUND'S GRAIN (G1521, POTATO-DEEP): no texture at all - two octaves of the hook's own value noise
            // over the stack's colour, each faded out where its cell is under ~2 pixels (the footprint, so it never fizzes):
            // the near ground reads as ground, not as the satellite's 30 m smear, for a handful of ALU and no sampler
            (SPL && !SP ? '  if (!gDeep) { float gpx = length(fwidth(vWPi.xz));\n' +
                          '    float ga = 1.0 - smoothstep(0.45, 1.1, gpx * 0.75), gb = 1.0 - smoothstep(0.45, 1.1, gpx * 0.16);\n' +
                          '    if (gb > 0.0) t *= 1.0 + 0.20 * ga * (gVnoise(vWPi.xz * 0.75) - 0.5) + 0.24 * gb * (gVnoise(vWPi.xz * 0.16 + 17.0) - 0.5); }\n' : '') +
            // THE ROCK MAP (rock_map.js): the rocks' own image where the cover ring's meshes have thinned - the
            // ring's fade law (trees.js FADE_VS) at this fragment's distance says how many meshes stand here, the
            // map fills the rest; a soft edge at the map's rim; albedo, lit below like the ground's own
            (rock ? '  if (uRockRect.w > 0.5) { vec2 ru = vec2((vWPi.x - uRockRect.x) / uRockRect.z, 1.0 - (vWPi.z - uRockRect.y) / uRockRect.z);\n' +
                    '    if (ru.x > 0.0 && ru.x < 1.0 && ru.y > 0.0 && ru.y < 1.0) { vec4 rk = texture2D(uRockMap, ru);\n' +
                    '      float rd = distance(vWPi.xz, cameraPosition.xz); float ft = clamp((rd - uRockFade.x) / max(1.0, uRockFade.y - uRockFade.x), 0.0, 1.0);\n' +
                    '      float meshK = pow(1.0 - ft, 1.0 + 2.0 * uRockFade.z) * uRockFade.w;\n' +
                    '      float redge = 1.0 - smoothstep(0.8, 1.0, max(abs(ru.x - 0.5), abs(ru.y - 0.5)) * 2.0);\n' +
                    // THE MAP IS PREMULTIPLIED (measured 2026-09-22: its lit colour read 11,8,5 of 255 where the scans
                    // mean 26,19,12 - three blends src.rgb * src.a into the target, so mixing by alpha again darkened
                    // every rock twice and the shore read as a smudge instead of a rocky speckle): divided out here
                    '      vec3 rkc = rk.rgb / max(rk.a, 0.004);\n' +
                    // ROCK-DARK (the user, 19 Dec: "a blended color, a much lighter color"): a stone's mark is grey, a bush's sprite is not
                    // (gS 1 / 0 by the saturation). The stone takes the ground's OWN brightness x uRockTone.x, its colour most of the way to the stones'
                    // warm grey (that tint's brightness is 1), and the ground goes uRockTone.y of the way: never darker than 1 - y (1 - x) of it
                    '      float rkM = max(rkc.r, max(rkc.g, rkc.b)), gS = 1.0 - smoothstep(0.25, 0.4, (rkM - min(rkc.r, min(rkc.g, rkc.b))) / max(rkM, 0.004));\n' +
                    '      vec3 rkt = mix(t, dot(t, vec3(0.2126, 0.7152, 0.0722)) * vec3(1.083, 0.985, 0.904), 0.7) * uRockTone.x;\n' +
                    '      t = mix(t, mix(rkc, rkt, gS), rk.a * mix(1.0, uRockTone.y, gS) * (1.0 - meshK) * redge); } }\n' : '') +
            '  float sd = (gA.b * 255.0 - 128.0) * 4.0;\n' +
            // (G413: the paint is the BED under the surface, inside the line only - a deep rim
            // outside the surface's edge was the "deep blue vs pale blue battle")
            // (G460.4: the bed is dark peat, not a pale blue - a muskeg lake's edge is a dark rim under
            // the water's fade, and the blue bed had read as a cyan ring round every lake from the air)
            '  if (uGWaterMap > 0.5 && lsd > -1.0) t = mix(t, vec3(0.045, 0.055, 0.035), smoothstep(-1.0, 3.0, lsd));\n' +
            '  vec3 rock = vec3(0.27, 0.25, 0.20) * (0.75 + 0.5 * r1);\n' +
            '  t = mix(t, rock, smoothstep(16.0, 0.0, sd) * 0.8 * uGShore' + (SP ? ' * (1.0 - uSplatOn)' : '') + ');\n' +
            // below the waterline the ground IS water-coloured, so a polygon that
            // straddles the shore never shows a seabed above the water plane.
            // AND ONLY BELOW IT (G460.2, the user: "a lot of blue going onto the sea-side cliffs"): the far
            // LOD's coarse faces run from a shelf vertex at -5 m to a hill vertex 50 m inland, and their
            // sea-side half - sd < 0 by the fine field, yet 10 m up the slope by the mesh - was painted
            // cyan above the water: the paint is gated on the fragment's own height as well
            // (G460.5, the user: "manage the coastline by tracing some ground-under-the-water thing": the bed
            // KEEPS the beach's own texture for the first 60 m out - the shallows show sand through the water's
            // column - and darkens into the seabed's colour beyond; the water shader's column opacity (its own
            // 1:12 beach ramp) is what makes it turquoise)
            '  if (sd < 0.0 && vWPi.y < 0.6) t = mix(t, mix(vec3(0.07, 0.24, 0.27), vec3(0.044, 0.21, 0.31), smoothstep(0.0, 300.0, -sd)), smoothstep(0.0, 60.0, -sd));\n' +
            '  float gl = dot(t, vec3(0.299, 0.587, 0.114));\n' +
            '  t = mix(vec3(gl), t, uGSat) * uGLight;\n' +
            (full ?   // the paint modes: inspection (groundFull, G1311)
            '  if (uGMode == 1) t = texture2D(uGTint, guv).rgb;\n' +
            '  else if (uGMode == 2) t = vec3(r1 * r1);\n' +
            // canopy: zero is dark grey, then a blue -> cyan -> green -> yellow -> red scale to the p90 x 1.5
            '  else if (uGMode == 3) { float u = clamp(can / (uGP90 * 1.5), 0.0, 1.0);\n' +
            '    vec3 sc = u < 0.25 ? mix(vec3(0.05,0.05,0.9), vec3(0.05,0.8,0.9), u * 4.0) : u < 0.5 ? mix(vec3(0.05,0.8,0.9), vec3(0.05,0.85,0.1), (u - 0.25) * 4.0)\n' +
            '      : u < 0.75 ? mix(vec3(0.05,0.85,0.1), vec3(0.95,0.9,0.05), (u - 0.5) * 4.0) : mix(vec3(0.95,0.9,0.05), vec3(0.95,0.05,0.05), (u - 0.75) * 4.0);\n' +
            '    t = can < 0.5 ? vec3(0.12) : sc; }\n' +
            '  else if (uGMode == 4) t = gClassSmooth(vWPi.xz, gClassRow(0), gClassRow(1), gClassRow(2), gClassRow(3), gClassRow(4), gClassRow(5), gClassRow(6), gClassRow(7));\n' +
            // NDVI: water/rock blue-grey below 0.2, brown 0.2-0.4, yellow-green 0.4-0.6, deep green above
            '  else if (uGMode == 5) { float nd = texture2D(uGPackB, guv).r * 2.0 - 1.0;\n' +
            '    t = nd < 0.2 ? vec3(0.35,0.40,0.55) : nd < 0.4 ? mix(vec3(0.55,0.35,0.15), vec3(0.85,0.75,0.25), (nd - 0.2) * 5.0) : nd < 0.6 ? mix(vec3(0.85,0.75,0.25), vec3(0.35,0.75,0.10), (nd - 0.4) * 5.0) : mix(vec3(0.35,0.75,0.10), vec3(0.02,0.35,0.02), clamp((nd - 0.6) * 3.0, 0.0, 1.0)); }\n' +
            '  else if (uGMode == 9) t = gTTCol(gTT(guv) * 255.0);\n' +
            '  else if (uGMode == 10) t = lsd > 0.0 ? mix(vec3(0.3,0.6,1.0), vec3(0.02,0.1,0.6), clamp(lsd / 200.0, 0.0, 1.0)) : vec3(0.85);\n' +
            '  else if (uGMode == 6) t = sd < 0.0 ? vec3(0.02, 0.05, 0.25) * clamp(-sd / 400.0, 0.1, 1.0) : mix(vec3(0.5, 0.45, 0.3), vec3(0.05, 0.2, 0.05), clamp(sd / 400.0, 0.0, 1.0));\n' +
            '  else if (uGMode == 7) { float hh = clamp(vWPi.y / uGHMax, 0.0, 1.0); t = mix(mix(vec3(0.02,0.15,0.03), vec3(0.45,0.40,0.18), min(1.0, hh*1.6)), vec3(0.9), max(0.0, hh-0.6)*2.5); }\n' +
            '  else if (uGMode == 8) t = mix(vec3(0.05), vec3(0.9), snowA);\n' : '') +
            '  diffuseColor.rgb = t; }');
        if (SP && !V2T) sh.fragmentShader = sh.fragmentShader
          .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + SP.glslNormal)
          // the sets' roughness (a Standard ring only: a Lambert has no roughnessmap_fragment and the line is a no-op)
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>' + SP.glslRough);
        if (V2T && SP.v2Rough) sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>' + SP.v2Rough);   // WS-364: the ponds' gloss (ground_v2.js, textured)
        // THE IBL'S DIFFUSE STAYS OUT (the near ring is a Standard, above): r186 hands scene.environment
        // to every lit material as irradiance AND radiance; the world's ambient is the hemisphere,
        // so the irradiance line is cut and the probe reaches the ground as its reflection only
        // AND THE SPECULAR IS THE WET GROUND'S ONLY: GGX at roughness 1 on a dark dielectric is no
        // small term - the sun's 4 % Fresnel lobe measured +40 % (linear) over the muskeg's mud, a
        // white haze over a ground the world had judged as a Lambert (2026-09-21, island_shot.js
        // --step A/B: the sun alone, the hemisphere alone, the probe alone - the direct lobe
        // was the lift, the probe the pools). Both lobes fade out from roughness 0.6 to 0.9: dry
        // ground is the Lambert it was to the bit, pools (0.03), wet sand and shingle take the sun
        // and the sky. GATE SPLAT holds the two patched lines.
        const SC = THREE.ShaderChunk, GLOSS = ' * smoothstep( 0.9, 0.6, material.roughness )';
        if (SC && SC.lights_fragment_maps) sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_maps>',
          SC.lights_fragment_maps.replace('iblIrradiance += getIBLIrradiance( geometryNormal );', '/* the hemisphere is the ambient (render_world.js: THE HEMISPHERE STAYS OUT HERE) */')
             .replace('vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );',
                      'vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness )' + GLOSS + ';'));
        if (SC && SC.lights_physical_pars_fragment) sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_pars_fragment>',
          SC.lights_physical_pars_fragment.replace('reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;',
                                                   'reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation' + GLOSS + ';'));
        if (GSD) {   // GROUND-COST G2075: the strips the host owns - the IBL's radiance, the stack - then the defines on top
          if (/GS_NOIBL/.test(GSD)) sh.fragmentShader = sh.fragmentShader.replace(/vec3 iblRadiance = getIBLRadiance\([^;]*;/, 'vec3 iblRadiance = vec3(0.0);');
          if (/GS_NOSTACK/.test(GSD)) sh.fragmentShader = sh.fragmentShader.replace('  for (int i = 0; i < 5; i++) {\n    if (i < uLStart', '  t = tint;\n  for (int i = 0; i < 0; i++) {\n    if (i < uLStart');
          sh.fragmentShader = GSD + sh.fragmentShader;
        }
      };
      islandGroundHook = islandGroundHookFor(-1, true);        // the near ring (the rock map: 13 units)
      islandGroundHook0 = islandGroundHookFor(0, false);       // the twin (the premises patch: 15, no room)
      islandGroundHookOuter = islandGroundHookFor(0, true);    // the outer ring (15)
      islandGroundHookFine = islandGroundHookFor(1, true);     // the fine tiles
      islandGroundHookM = islandGroundHookFor(-1, true, true); islandGroundHookOuterM = islandGroundHookFor(0, true, true); islandGroundHookFineM = islandGroundHookFor(1, true, true);   // (THE MIRROR'S PLAIN GROUND)
    }
    groundApi = {
      // Diagnostic A/B only; callers prepare the new programs under the normal
      // loading screen before drawing. No graphics menu or quality setting changes.
      shareDisc: value => {
        if (typeof value === 'boolean' && value !== GROUND_DISC_SHARED) {
          GROUND_DISC_SHARED = value; for (const m of GROUND_FAMILY) m.needsUpdate = true;
        }
        return GROUND_DISC_SHARED;
      },
      splat: () => (SPL ? SPL.api : null),
      splatFull: () => SPL,   // ROCK-STUDY: the whole splat (its uniforms: the rock ring's material reads its arrays)
      fine: () => fineRing,   // the fine disc's state (tiles, radius, off) for the rigs and F8
      tier: () => groundTier,   // G2115: the contact tier (its dials S, mode, centre, stats) for the rigs and F8
      ringLod: () => ringLod,   // the inner ring's chunks: tolPx / minQuads / rimE dials, stats (PERF 2026-09-23)
      farLod: () => farLod,   // the far terrain's cut: tolPx / budget dials, stats (nodes, tris, rebuilds)
      rockMap: () => (rockMap ? rockMap.api : null), rockMapWhy: () => rockMapWhy, rockRect: () => (groundU && groundU.uRockRect ? groundU.uRockRect.value : null),
      cliffs: () => (cliffs ? cliffs.api : null),
      on: () => GROUND.on,
      get: () => Object.assign({}, GROUND),
      modes: () => GROUND_MODES.slice(),
      blends: () => BLENDS.slice(),
      stack: () => STACK.map(l => Object.assign({}, l)),
      setLayer: (i, o) => { const l = STACK[i]; if (!l) return null; Object.assign(l, o);
        if (gU.uLOn) { gU.uLOn.value[i] = l.on ? 1 : 0; gU.uLMode.value[i] = l.mode | 0; gU.uLOp.value[i] = +l.op; if (gU.uLStart) gU.uLStart.value = stackStart(); classWeights(); groundSync(); pavSnow(); }
        try { localStorage.setItem('flydiy.ground.stack', JSON.stringify(STACK)); } catch (e) {}
        return Object.assign({}, l); },
      set: o => { for (const k in o) if (k in GROUND && k !== 'on') { GROUND[k] = +o[k];
        const u = { overlay: 'uGOverlay', shade: 'uGShade', light: 'uGLight', sat: 'uGSat', snow: 'uGSnow', shore: 'uGShore', mode: 'uGMode',
                    classBlur: 'uGBlur', edgeWobble: 'uGWobble', waterMap: 'uGWaterMap' }[k];
        if (u && gU[u]) gU[u].value = GROUND[k]; } classWeights(); groundSync(); pavSnow(); return groundApi.get(); },
      classWeights: () => !!(gU.uGW1 && gU.uGW1.value.image.width > 1),   // built yet? (AS1, G906: on demand)
      gpuTex: () => ({ list: gpuTex.map(([t]) => t), restore: gpuRestore }),   // the GPU-only island textures and their re-derive (GATE FRAMECOST reads it)
      warm: () => groundWarmList(), mirPlain: m => groundMirPlain(m),   // PERF-WORLDBUILD: the family's stand-ins (groundWarm above), whole from the 'ground programs' step
    };
    yield 'ground bake';
    if (islandTexFull && !islandGroundHook) islandTex = islandTexFull();   // PERF-MEM: no hook - the picture is what is drawn
    const tex = islandTex || (yield* bakeGroundSteps(-INNER, -INNER, INNER, INNER, 512, { grain: true }));
    yield 'outer bake';
    const outerBake = yield* bakeGroundSteps(BX0, BZ0, BX1, BZ1, 512, { mini: true, mask: true });
    const outerTex = islandTex || outerBake;
    outerTexShared = outerTex;

    yield 'ring';
    const geo = new THREE.PlaneGeometry(2 * INNER, 2 * INNER, 512, 512);
    if (HOSTB) yield 'ring: its plane';
    geo.rotateX(-Math.PI / 2);
    if (HOSTB) yield 'ring heights';
    const posA = geo.attributes.position;
    // G995 (A5-LOAD): 513^2 heights, a yield every 16 rows (the raster reads made this one 2 s task of the world step)
    const gB = world.terrainHBuild || world.terrainH;   // (G1406: the build read - the ring's 9 km reach crosses Metlakatla)
    for (let i = 0; i < posA.count; i++) {
      if (i && (HOSTB ? !(i & 63) && hostDue() : !(i % (513 * 16)))) yield 'ring heights';   // (PERF-WORLDBUILD: led by the host's budget, 64 vertices a check)
      posA.setY(i, gB(posA.getX(i), posA.getZ(i)));
    }
    if (islandUV) { const uvA = geo.attributes.uv;
      for (let i = 0; i < posA.count; i++) { if (HOSTB && i && !(i & 4095) && hostDue()) yield 'ring heights'; const t = islandUV(posA.getX(i), posA.getZ(i)); uvA.setXY(i, t[0], t[1]); } }
    yield 'ring normals';
    geo.computeVertexNormals();
    groundGeos.push(geo);
    // close-range detail: fine tiling grain multiplied in, faded out with distance
    const dn = document.createElement('canvas'); dn.width = dn.height = 256;
    { const dg = dn.getContext('2d');
      let sd = 17;
      const rn = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296;
      dg.fillStyle = 'rgb(122,120,112)'; dg.fillRect(0, 0, 256, 256);
      for (let k = 0; k < 2600; k++) {                 // clumps of grass tone
        const x = rn() * 256, y = rn() * 256, r = 2 + rn() * 11, t = rn();
        dg.fillStyle = t > 0.5
          ? 'rgba(196,186,150,' + (0.05 + rn() * 0.16) + ')'
          : 'rgba(52,58,34,' + (0.05 + rn() * 0.16) + ')';
        dg.beginPath(); dg.ellipse(x, y, r, r * (0.5 + rn()), rn() * 3.14, 0, 6.283); dg.fill();
        if (x < r || x > 256 - r) { dg.beginPath();
          dg.ellipse(x < r ? x + 256 : x - 256, y, r, r, 0, 0, 6.283); dg.fill(); }
        if (y < r || y > 256 - r) { dg.beginPath();
          dg.ellipse(x, y < r ? y + 256 : y - 256, r, r, 0, 0, 6.283); dg.fill(); }
      }
    }
    const dtex = new THREE.CanvasTexture(dn);
    dtex.wrapS = dtex.wrapT = THREE.RepeatWrapping;
    // ---- W17 far tier: the forest as texture, not geometry -----------------
    // Past the impostor band there is no tree geometry at all; the ground wears
    // a tiling crown pattern instead, masked to the stage-2 FOREST_FLOOR bake
    // and faded in exactly where the impostors fade out. It is a MULTIPLIER
    // with mean 0.5 (hence the x2): the W8 palette and the biome tint still own
    // the colour, this only supplies the broken-up crown texture that a flat
    // green hillside at 3 km was missing.
    const cnp = document.createElement('canvas'); cnp.width = cnp.height = 256;
    { const cg2 = cnp.getContext('2d');
      let sd = 91;
      const rn = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296;
      cg2.fillStyle = 'rgb(118,124,110)'; cg2.fillRect(0, 0, 256, 256);
      // ~7 m crowns at the 80 m tile below; drawn twice, dark bed then lit tops,
      // so the pattern reads as canopy relief rather than noise
      for (const [pass, n] of [[0, 260], [1, 220]])
        for (let k = 0; k < n; k++) {
          const x = rn() * 256, y = rn() * 256, r = (pass ? 5 : 9) + rn() * (pass ? 6 : 9);
          cg2.fillStyle = pass
            ? 'rgba(196,198,150,' + (0.06 + rn() * 0.20) + ')'
            : 'rgba(38,46,28,' + (0.06 + rn() * 0.22) + ')';
          for (const [wx, wy] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]]) {
            if (wx && Math.min(x, 256 - x) > r) continue;      // wrap only at the seam
            if (wy && Math.min(y, 256 - y) > r) continue;
            cg2.beginPath();
            cg2.ellipse(x + wx, y + wy - (pass ? r * 0.35 : 0), r, r * (0.72 + rn() * 0.4),
                        rn() * 3.14, 0, 6.283);
            cg2.fill();
          }
        }
    }
    const cnpTex = new THREE.CanvasTexture(cnp);
    cnpTex.wrapS = cnpTex.wrapT = THREE.RepeatWrapping;
    // Both ground materials get it, and both look the mask up from WORLD
    // position rather than their own uv — the inner mesh and the outer ring
    // have completely different uv layouts, and the mask is one domain-wide bake.
    const canopyHook = sh => {
      if (typeof ATMO !== 'undefined') ATMO.inject(sh);   // S4: the aerial-perspective sampler (a hook of its own loses the prototype's)
      sh.uniforms.uFMask = { value: forestMask };
      sh.uniforms.uCanopy = { value: cnpTex };
      sh.uniforms.uFloor = uFloor; sh.uniforms.uFloorLod = uFloorLod; sh.uniforms.uFloorEdge = uFloorEdge;
      sh.uniforms.uFarOn = FAR.on; sh.uniforms.uFarMap = FAR.map; sh.uniforms.uFarVP = FAR.vp;
      sh.uniforms.uCovOn = COVER.on; sh.uniforms.uCovMap = COVER.map; sh.uniforms.uCovVP = COVER.vp;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWP;\nvarying float vCD;')
        .replace('#include <project_vertex>', '#include <project_vertex>\n' +
          'vWP = (modelMatrix * vec4(position, 1.0)).xyz;\nvCD = -mvPosition.z;');
      sh.fragmentShader = sh.fragmentShader
        // <packing> by hand: r186's Lambert no longer includes it, and the far
        // cascade below unpacks the depth it wrote (W0.5a)
        .replace('#include <common>', '#include <common>\n#include <packing>\nuniform sampler2D uFMask;\n' +
          'uniform sampler2D uCanopy;\nuniform float uFloor, uFloorLod, uFloorEdge;\nvarying vec3 vWP;\nvarying float vCD;\n' +
          'uniform float uFarOn;\nuniform sampler2D uFarMap;\nuniform mat4 uFarVP;\n' +
          'uniform float uCovOn;\nuniform sampler2D uCovMap;\nuniform mat4 uCovVP;')
        // the far cascade, on the direct term only: four taps of packed depth
        // (UNDER THE REVERSED BUFFER - app.js, PERF 2026-09-23 - the far camera's depth is z/w with
        // 1 at its near plane and 0 at its far: the map clears to 0, a receiver is lit when it is
        // NOT below the stored caster, and the bias moves it toward the light the other way)
        .replace('#include <lights_fragment_end>',
          '#include <lights_fragment_end>\n' +
          'if (uFarOn > 0.5) {\n' +
          '  vec4 fc = uFarVP * vec4(vWP, 1.0);\n' +
          (DEPTH_RZ ? '  vec3 fp = vec3(fc.xy / fc.w * 0.5 + 0.5, fc.z / fc.w);\n' : '  vec3 fp = fc.xyz / fc.w * 0.5 + 0.5;\n') +
          '  if (fp.x > 0.0 && fp.x < 1.0 && fp.y > 0.0 && fp.y < 1.0 && ' + (DEPTH_RZ ? 'fp.z > 0.0' : 'fp.z < 1.0') + ') {\n' +
          '    float tx = 1.0 / 2048.0, zb = fp.z ' + (DEPTH_RZ ? '+' : '-') + ' 0.0004, lit = 0.0;\n' +
          [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]].map(([a, b]) => { const t = 'unpackRGBAToDepth(texture2D(uFarMap, fp.xy + vec2(' + a.toFixed(1) + ', ' + b.toFixed(1) + ') * tx))';
            return '    lit += ' + (DEPTH_RZ ? 'step(' + t + ', zb)' : 'step(zb, ' + t + ')') + ';\n'; }).join('') +
          // FAR-EDGE (WS-394, the user 19 Dec: "top view shows that line extremely clearly"): the trees' shade ended on the map's square edge, a
          // line that moved with the aeroplane; it thins out over the outer 45 % of the way now, round, not square
          '    float fe = smoothstep(0.55, 0.98, length(fp.xy * 2.0 - 1.0));\n' +
          '    reflectedLight.directDiffuse *= mix(0.25 * lit, 1.0, fe);\n' +
          '  }\n' +
          '}')
        .replace('#include <map_fragment>', '#include <map_fragment>\n' +
          // same uv convention as the outer ring's own texture: v runs the other
          // way down z, and the mask canvas is built in that same pass
          'float fM = texture2D(uFMask, vec2((vWP.x - (' + BX0.toFixed(1) + ')) / ' + SIZE.toFixed(1) + ',\n' +
          '                                  1.0 - (vWP.z - (' + BZ0.toFixed(1) + ')) / ' + SIZE.toFixed(1) + ')).r;\n' +
          // Full strength by the time the last impostor has shrunk away, and
          // nothing before they start shrinking — otherwise the two tiers
          // darken the same hillside twice through the whole overlap.
          'float fFar = fM * smoothstep(' + (FAR_FILL - FAR_FADE).toFixed(1) + ', ' +
            FAR_FILL.toFixed(1) + ', vCD);\n' +
          'vec3 cC = texture2D(uCanopy, vWP.xz * 0.0125).rgb;\n' +
          // 1.45, not the 2.0 that would preserve the mean: a canopy is not
          // just texture on grass, it is DARKER than the grass it stands on,
          // and a mean-preserving multiply left the 3 km hills reading as
          // pasture next to the geometry they replaced.
          'diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * cC * 1.45, fFar);\n' +
          // the floor under the near canopy, handing over to the far tier
          // the floor under the crowns that ARE there: the canopy map's
          // coverage, nine taps two texels apart, so the edge of a crown's
          // shade is a couple of metres wide. Nothing outside its range: a
          // classified-but-unplanted field must never darken again.
          'if (uCovOn > 0.5) {\n' +
          '  vec4 cc = uCovVP * vec4(vWP, 1.0);\n' +
          '  vec2 cp = cc.xy / cc.w * 0.5 + 0.5;\n' +
          '  if (cp.x > 0.0 && cp.x < 1.0 && cp.y > 0.0 && cp.y < 1.0) {\n' +
          // sixteen taps over ±6 m: the shade reaches half a crown past the
          // crown, which is what anchors a stand's edge and darkens a gap
          // one tap three and a half levels down (~11 m texels): the blur
          // that carries a stand's shade a crown past its edge, so the
          // floor reads as a floor from the air and not as a rim
          // shaped: the blurred coverage of a real stand is 0.4-0.8, and the
          // dial's darkening must reach ALL of it under any canopy - so a
          // cover of a third is already full shade, and the edge's ramp is
          // what remains of the blur
          '    float cov = smoothstep(0.03, uFloorEdge, texture2D(uCovMap, cp, uFloorLod).r);\n' +
          '    diffuseColor.rgb *= mix(1.0, uFloor, cov * (1.0 - fFar));\n' +
          '  }\n' +
          '}');
    };
    // shared close-range grain hook (W13.2): uvScale sets tiles/uv-unit so
    // materials with different uv extents get the same on-ground density
    detailApply = (mat, uvScale) => { mat.onBeforeCompile = sh => {
      if (typeof ATMO !== 'undefined') ATMO.inject(sh);   // S4: the aerial-perspective sampler (a hook of its own loses the prototype's)
      sh.uniforms.uDetail = { value: dtex };
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vDUv;\nvarying float vDist;')
        .replace('#include <project_vertex>',
          '#include <project_vertex>\nvDUv = uv * ' + uvScale.toFixed(1) + ';\nvDist = -mvPosition.z;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>',
          '#include <common>\nuniform sampler2D uDetail;\nvarying vec2 vDUv;\nvarying float vDist;')
        .replace('#include <map_fragment>',
          '#include <map_fragment>\nfloat dF = 1.0 - smoothstep(60.0, 500.0, vDist);\n' +
          'vec3 dC = texture2D(uDetail, vDUv).rgb;\n' +
          'diffuseColor.rgb *= mix(vec3(1.0), dC * 2.08, dF * 0.62);\n' +
          'float dF2 = 1.0 - smoothstep(15.0, 150.0, vDist);\n' +
          'vec3 dC2 = texture2D(uDetail, vDUv * 6.31).rgb;\n' +
          'diffuseColor.rgb *= mix(vec3(1.0), dC2 * 2.08, dF2 * 0.5);');
    }; };
    // THE NEAR RING IS A STANDARD MATERIAL ON THE ISLAND (TERRAIN FOLLOW-UP 1, 2026-09-21): the splat
    // carries a roughness per set (the normal array's alpha - the muskeg pools 0.03, wet mud, bare
    // rock) and a Lambert had nowhere to put it: the pools read as dark slate, nothing ever caught
    // the sun. A MeshStandardMaterial takes it at roughnessmap_fragment (the hook below), metalness
    // 0, the reflection off scene.environment (the world's probe); its IBL IRRADIANCE is stripped
    // in the hook so the hemisphere stays the world's one ambient (THE HEMISPHERE STAYS OUT HERE:
    // the diffuse response is the Lambert's to the bit, the sheen is what is added). Samplers: the
    // near ring 10 -> 12 (envMap + dfgLUT; tools/sampler_census.js). The OUTER ring stays a Lambert
    // (it starts 4.5 km out, past the detail; 14 of 16 units, no room) and so does THE PREMISES
    // PATCH: it clones the ring's material and adds five of its own (15 of 16 as a Lambert; a
    // Standard clone would ask 17 and fail to link, drawing nothing - G424) - innerPatchShared
    // hands it a Lambert TWIN under the same hook. The analytic world's ring is untouched.
    yield 'ground material';
    const gMat = islandGroundHook ? new THREE.MeshStandardMaterial({ userData: { progOwner: 'terrain / island ground / ring (coarse)' }, map: tex, roughness: 1, metalness: 0 }) : worldLambert({ userData: { progOwner: 'terrain / analytic ground / ring' }, map: tex });
    const gMatTwin = islandGroundHook ? worldLambert({ userData: { progOwner: 'terrain / premises patch / ground (lambert twin of the ring)' }, map: tex }) : gMat;
    innerPatchShared = { mat: gMatTwin, half: INNER, uv: islandUV || ((x, z) => [(x + INNER) / (2 * INNER), 1 - (z + INNER) / (2 * INNER)]) };
    // the close grain is the analytic ground's; an island's ground is the live stack
    if (islandGroundHook) { gMat.onBeforeCompile = islandGroundHook; islandKeyed(gMat, 'island-ring'); rockGroundMat = gMat;
      gMatTwin.onBeforeCompile = islandGroundHook0; islandKeyed(gMatTwin, 'island-twin');   // (the hooks share one source text: the keys keep the programs apart)
      groundWarm('island-ring', () => gMat, ['position', 'normal', 'uv']); mirTwin(gMat, 'island-ring', islandGroundHookM, ['position', 'normal', 'uv']); }
    else gMat.onBeforeCompile = sh => {
      if (typeof ATMO !== 'undefined') ATMO.inject(sh);   // S4: the aerial-perspective sampler (a hook of its own loses the prototype's)
      sh.uniforms.uDetail = { value: dtex };
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vDUv;\nvarying float vDist;')
        .replace('#include <project_vertex>',
          '#include <project_vertex>\nvDUv = uv * 230.0;\nvDist = -mvPosition.z;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>',
          '#include <common>\nuniform sampler2D uDetail;\nvarying vec2 vDUv;\nvarying float vDist;')
        .replace('#include <map_fragment>',
          '#include <map_fragment>\nfloat dF = 1.0 - smoothstep(60.0, 500.0, vDist);\n' +
          'vec3 dC = texture2D(uDetail, vDUv).rgb;\n' +
          'diffuseColor.rgb *= mix(vec3(1.0), dC * 2.08, dF * 0.62);\n' +
          // W13 second octave: same grain re-sampled ~6x finer, fading in
          // over the last ~150 m — flare-height ground stops looking flat
          'float dF2 = 1.0 - smoothstep(15.0, 150.0, vDist);\n' +
          'vec3 dC2 = texture2D(uDetail, vDUv * 6.31).rgb;\n' +
          'diffuseColor.rgb *= mix(vec3(1.0), dC2 * 2.08, dF2 * 0.5);');
      canopyHook(sh);                      // far tier, over the same includes
    };
    const ground = new THREE.Mesh(geo, gMat);
    // ORDER_NOTE (PERF 2026-09-23): r186 sorts the opaque list by material.id BEFORE depth, so the draw order
    // was the order the materials were made in - the ground's first. Every ground pixel was shaded (the splat,
    // the stack, the cascades) and then painted over by the trees, cards, tufts and the aeroplane in front of
    // it. The occluders now say renderOrder -1 (impostors, rungs, the cover ring, the stand cards, the craft),
    // the ground -0.4 .. -0.1 nearest first (the premises patch - over the fine tiles, PATCH-FIRST - the fine tiles, this ring, the far terrain) -
    // all before anything left at 0 (the roads, the decals, whatever lies ON the ground), as it was.
    ground.renderOrder = -0.2;
    ground.receiveShadow = true;
    scene.add(ground);

    // THE RING IN CHUNKS, BY DISTANCE (PERF 2026-09-23). The 512 x 512 ring drawn whole was the dearest draw of
    // the frame at 300 m over the field (7-8 ms of 22 at 1080p): its 17.6 m chords a few kilometres out are
    // slivers under a pixel, and at 8x MSAA nearly every sliver lands on a sample and shades the whole splat in a
    // 2x2 quad - a cost that follows the triangles, not the pixels (half the render scale bought nothing; the
    // same ring at 128 segments was 3.6 ms). `geo` stays THE surface (the fine tiles geomorph to its triangles,
    // a premises edit re-samples it); what is DRAWN is 16 x 16 chunks of it, each at stride 1, 2, 4 or 8 of the
    // 512 grid - a coarse vertex IS a ring vertex (its height, its normal, its uv), the diagonal split the
    // PlaneGeometry's. A chunk takes the coarsest level whose worst height error against the full grid projects
    // under `tolPx` from the eye's nearest point to it, and never nearer than `minQuads` of its chords; within
    // the fine disc's reach it is the full grid (the tiles' rim is the ring's own triangles), and on the rim
    // of the ring (the far terrain dips 1.5 m under it) only a level within `rimE` of the grid. Skirts under
    // every chunk edge close the cracks between two levels. ?ringlod=0: the ring whole (the A/B).
    yield 'ring lod';
    const RINGLOD = { on: !!(THREE.Sphere && THREE.BufferAttribute) && !(typeof location !== 'undefined' && /[?&]ringlod=0/.test(location.search)),
                      C: 16, strides: [1, 2, 4, 8], tolPx: BUD && BUD.terrain > 1 ? BUD.terrain : 1, minQuads: 25, rimE: 0.5, hyst: 0.1, chunks: [], group: null,
                      stats: { draws: 0, tris: 0, levels: [0, 0, 0, 0] } };
    if (RINGLOD.on) {
      const GW = 513, Q = 512 / RINGLOD.C, SEG = 2 * INNER / 512;
      const RG = new THREE.Group(); RG.name = 'groundRing'; RG.matrixAutoUpdate = false; scene.add(RG); RINGLOD.group = RG;
      const build = () => {
        for (const ch of RINGLOD.chunks) for (const m of ch.lv) { RG.remove(m); m.geometry.dispose(); }
        RINGLOD.chunks = [];
        const P = geo.attributes.position.array, N = geo.attributes.normal.array, U = geo.attributes.uv.array;
        for (let cj = 0; cj < RINGLOD.C; cj++) for (let ci = 0; ci < RINGLOD.C; ci++) {
          const i0 = ci * Q, j0 = cj * Q, rim = ci === 0 || cj === 0 || ci === RINGLOD.C - 1 || cj === RINGLOD.C - 1;
          const vAt = (i, j) => (j0 + j) * GW + (i0 + i);
          let lo = Infinity, hi = -Infinity, x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
          for (let j = 0; j <= Q; j++) for (let i = 0; i <= Q; i++) { const v = vAt(i, j) * 3; lo = Math.min(lo, P[v + 1]); hi = Math.max(hi, P[v + 1]); x0 = Math.min(x0, P[v]); x1 = Math.max(x1, P[v]); z0 = Math.min(z0, P[v + 2]); z1 = Math.max(z1, P[v + 2]); }
          const ch = { x0, x1, z0, z1, lo, hi, rim, err: [], lv: [], L: -1 };
          for (let L = 0; L < RINGLOD.strides.length; L++) {
            const s = RINGLOD.strides[L], m = Q / s;
            // the level's worst error: every grid vertex of the chunk against the coarse grid's bilinear surface
            let err = 0;
            if (s > 1) for (let j = 0; j <= Q; j++) for (let i = 0; i <= Q; i++) {
              const I = Math.min(Math.floor(i / s), m - 1), J = Math.min(Math.floor(j / s), m - 1), fu = i / s - I, fv = j / s - J;
              const y = (ii, jj) => P[vAt(ii * s, jj * s) * 3 + 1];
              const h = (y(I, J) * (1 - fu) + y(I + 1, J) * fu) * (1 - fv) + (y(I, J + 1) * (1 - fu) + y(I + 1, J + 1) * fu) * fv;
              err = Math.max(err, Math.abs(h - P[vAt(i, j) * 3 + 1]));
            }
            ch.err.push(err);
            const nV = (m + 1) * (m + 1) + 4 * (m + 1), pos = new Float32Array(nV * 3), nor = new Float32Array(nV * 3), uv = new Float32Array(nV * 2), idx = [];
            let w = 0;
            const put = (i, j, dy) => { const v = vAt(i, j); pos[w * 3] = P[v * 3]; pos[w * 3 + 1] = P[v * 3 + 1] - dy; pos[w * 3 + 2] = P[v * 3 + 2];
              nor[w * 3] = N[v * 3]; nor[w * 3 + 1] = N[v * 3 + 1]; nor[w * 3 + 2] = N[v * 3 + 2]; uv[w * 2] = U[v * 2]; uv[w * 2 + 1] = U[v * 2 + 1]; return w++; };
            for (let j = 0; j <= m; j++) for (let i = 0; i <= m; i++) put(i * s, j * s, 0);
            // PlaneGeometry's own split: a = (ix, iy), b = (ix, iy + 1), c = (ix + 1, iy + 1), d = (ix + 1, iy); faces a-b-d, b-c-d
            for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const a = j * (m + 1) + i, b = a + m + 1, c = b + 1, d = a + 1; idx.push(a, b, d, b, c, d); }
            // the skirts: each edge's vertices again, dropped by the level's error and a margin, the same normal and uv,
            // wound to face out of the chunk (checked against the outward direction, as the far terrain's are)
            const drop = 1 + 1.5 * err, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
            for (const e of [[k => [k, 0]], [k => [m, k]], [k => [m - k, m]], [k => [0, m - k]]]) {
              const top = [], bot = [];
              for (let k = 0; k <= m; k++) { const [i, j] = e[0](k); top.push(j * (m + 1) + i); bot.push(put(i * s, j * s, drop)); }
              const A = top[0], B = top[1], S = bot[0];
              const ax = pos[A * 3], ay = pos[A * 3 + 1], az = pos[A * 3 + 2];
              const ux = pos[B * 3] - ax, uy = pos[B * 3 + 1] - ay, uz = pos[B * 3 + 2] - az, vx = pos[S * 3] - ax, vy = pos[S * 3 + 1] - ay, vz = pos[S * 3 + 2] - az;
              const nx = uy * vz - uz * vy, nz = ux * vy - uy * vx, ox = ax - cx, oz = az - cz;   // the face normal of (A, B, S), and out
              const outward = nx * ox + nz * oz > 0;
              for (let k = 0; k < m; k++) { if (outward) idx.push(top[k], top[k + 1], bot[k], top[k + 1], bot[k + 1], bot[k]); else idx.push(top[k], bot[k], top[k + 1], top[k + 1], bot[k], bot[k + 1]); }
            }
            const g = new THREE.BufferGeometry();
            g.setAttribute('position', new THREE.BufferAttribute(pos.subarray(0, w * 3), 3));
            g.setAttribute('normal', new THREE.BufferAttribute(nor.subarray(0, w * 3), 3));
            g.setAttribute('uv', new THREE.BufferAttribute(uv.subarray(0, w * 2), 2));
            g.setIndex(idx); g.computeBoundingSphere();
            const mesh = new THREE.Mesh(g, gMat);
            mesh.renderOrder = ground.renderOrder; mesh.receiveShadow = true; mesh.castShadow = ground.castShadow;
            mesh.matrixAutoUpdate = false; mesh.visible = false; mesh.userData.tris = idx.length / 3; mesh.userData.ringLevel = L;
            RG.add(mesh); ch.lv.push(mesh);
          }
          RINGLOD.chunks.push(ch);
        }
        RINGLOD.whole = undefined;   // the next update decides which draws: the whole ring or its chunks
        RINGLOD.built = true;
      };
      // LAZY (G551, the user: "let's not do anything giving us a longer loading time"): the 1024 chunk geometries cost
      // ~0.5 s a build and the boot built them twice (here and after the premises' sink) for gamer and ultra, which draw
      // the ring whole - the chunks are built the first frame a tier cuts the ring, and rebuilt only once they exist
      RINGLOD.built = false;
      RINGLOD.rebuild = () => { if (RINGLOD.built) build(); };
      // per frame: each chunk's level from the eye (before the frame renders; the fine disc's reach from FINE's dials)
      RINGLOD.update = () => {
        const e = camera.position, H = (renderer && renderer.domElement && renderer.domElement.height) || 1080;
        const K = H / (2 * Math.tan((camera.fov || 46) * Math.PI / 360));
        const fine = fineRing && fineRing.on && !fineRing.off && Math.max(Math.abs(e.x), Math.abs(e.z)) <= INNER - fineRing.R - fineRing.band - 50;
        const reach = fine ? fineRing.R + 3 * SEG : -1;
        const st = RINGLOD.stats; st.draws = 0; st.tris = 0; st.levels = [0, 0, 0, 0];
        // AT A PIXEL THE RING IS DRAWN WHOLE: on Jolene's rough ground the 1 px cut keeps most chunks at the full
        // grid and the chunking bought nothing (134 draws against 1, within the noise) - the chunks are for the
        // coarser tolerances of the lower tiers (gfx_settings 'terrain')
        const whole = RINGLOD.tolPx <= 1;
        if (!whole && !RINGLOD.built) build();
        if (whole !== RINGLOD.whole) { RINGLOD.whole = whole; ground.visible = whole; RG.visible = !whole; }
        if (whole) { st.draws = 1; st.tris = 512 * 512 * 2; return; }
        for (const ch of RINGLOD.chunks) {
          const dx = Math.max(ch.x0 - e.x, 0, e.x - ch.x1), dz = Math.max(ch.z0 - e.z, 0, e.z - ch.z1), dy = Math.max(ch.lo - e.y, 0, e.y - ch.hi);
          const dh = Math.hypot(dx, dz), d = Math.max(1, Math.hypot(dh, dy));
          let L = 0;
          if (dh > reach) for (let k = RINGLOD.strides.length - 1; k > 0; k--) {
            const need = Math.max(ch.err[k] * K / RINGLOD.tolPx, RINGLOD.strides[k] * SEG * RINGLOD.minQuads) * (k > ch.L ? 1 + RINGLOD.hyst : 1);   // hysteresis: coarsen a little later than refine
            if (d >= need && (!ch.rim || ch.err[k] <= RINGLOD.rimE)) { L = k; break; }
          }
          if (L !== ch.L) { if (ch.L >= 0) ch.lv[ch.L].visible = false; ch.lv[L].visible = true; ch.L = L; }
          st.levels[L]++; st.tris += ch.lv[L].userData.tris;
        }
        st.draws = RINGLOD.chunks.length;
      };
    }
    ringLod = RINGLOD.on ? RINGLOD : null;

    // THE FINE RING (TERRAIN FOLLOW-UP 2, 2026-09-22, the user: "do the drape with the fine ring"):
    // the near ring is a 512 x 512 plane over 9 km - 17.6 m chords - and the true surface is the
    // quadtree's (5 m leaves): the ring rode above every concave lake edge (G438.1), cut through the
    // premises (G434.1) and made every silhouette within a few hundred metres, and a 10 m rock slab
    // laid on it stood on a plane the ground was not. Round the EYE a disc of FINE TILES (160 m
    // squares on a fixed world grid, 5 m vertices off world.terrainH - the quadtree's own surface,
    // the premises' sink applied like the ring's) replaces the ring: the ring DISCARDS its fragments
    // inside the disc's radius, a tile discards outside it, and the tile's rim GEOMORPHS over the last
    // `band` metres to the ring's own triangles (aCoarse / aCoarseN sampled from the ring's buffers,
    // its diagonal split reproduced), so at the edge the two surfaces are one to the millimetre and
    // nothing tears. The tiles stream with the eye (a budget a frame; the ring's discard radius is
    // held to the radius the tiles have reached). Off when the eye is within reach of the ring's rim
    // (the outer ring's surface is another) - INNER - R - band from the origin.
    yield 'fine ring';
    const FINE = { on: !!islandGroundHook, R: 700, band: 120, T: 160, step: 5, tiles: new Map(), mat: null, budget: 6, off: (typeof location !== 'undefined' && /[?&]fine=0/.test(location.search)) };   // ?fine=0: the ring alone (the A/B)
    if (FINE.on) {
      FINE.mat = new THREE.MeshStandardMaterial({ userData: { progOwner: 'terrain / island ground / fine ring' }, map: tex, roughness: 1, metalness: 0 });
      FINE.mat.onBeforeCompile = sh => { islandGroundHookFine(sh); sh.uniforms.uTier = TIER_U.fine; }; islandKeyed(FINE.mat, 'island-fine');   // (G2115: the tier's sink, its own)
      groundWarm('island-fine', () => FINE.mat, ['position', 'normal', 'uv', 'aCoarse', 'aCoarseN']);
      mirTwin(FINE.mat, 'island-fine', sh => { islandGroundHookFineM(sh); sh.uniforms.uTier = TIER_U.fine; }, ['position', 'normal', 'uv', 'aCoarse', 'aCoarseN']);
      const SEG = 2 * INNER / 512, RP = geo.attributes.position, RN = geo.attributes.normal, RW = 513;
      // the ring's surface at (x, z): its own triangles (PlaneGeometry's a-b-d / b-c-d split, the
      // diagonal from (ix, iy+1) to (ix+1, iy)) and its own vertex normals, so the tile's rim is the ring
      const cA = [0, 0, 0, 0];
      const coarseAt = (x, z) => {
        const gx = Math.max(0, Math.min(511.999, (x + INNER) / SEG)), gz = Math.max(0, Math.min(511.999, (z + INNER) / SEG));
        const ix = Math.floor(gx), iz = Math.floor(gz), fu = gx - ix, fv = gz - iz;
        const a = ix + RW * iz, b = ix + RW * (iz + 1), c = ix + 1 + RW * (iz + 1), d = ix + 1 + RW * iz;
        let wa, wb, wc, wd;
        if (fu + fv <= 1) { wa = 1 - fu - fv; wb = fv; wd = fu; wc = 0; } else { wc = fu + fv - 1; wb = 1 - fu; wd = 1 - fv; wa = 0; }
        cA[0] = wa * RP.getY(a) + wb * RP.getY(b) + wc * RP.getY(c) + wd * RP.getY(d);
        let nx = wa * RN.getX(a) + wb * RN.getX(b) + wc * RN.getX(c) + wd * RN.getX(d);
        let ny = wa * RN.getY(a) + wb * RN.getY(b) + wc * RN.getY(c) + wd * RN.getY(d);
        let nz = wa * RN.getZ(a) + wb * RN.getZ(b) + wc * RN.getZ(c) + wd * RN.getZ(d);
        const l = Math.hypot(nx, ny, nz) || 1; cA[1] = nx / l; cA[2] = ny / l; cA[3] = nz / l;
        return cA;
      };
      const H = (x, z) => world.terrainH(x, z) - groundSink(x, z);
      // THE LAKE BANKS ARE THE FINE SURFACE AGAIN (G1335). Since 2026-09-22 a fine vertex within 30 m of a lake's edge
      // blended back to the ring's height and normal: island_prep flattens a lake's cells to its level and at 5 m that
      // flattening showed as a 10 m STAIRCASE round every lake (seen at -564,-1336). The flattened cells are the lake's
      // own and the bed is carved under them now (28_island lakeBed: under the water from the line in, the bank sloped
      // to it), so the staircase is under the water - and the ring's 17.6 m chords near a shore were what stood over the
      // water inside the line (the bed's dark paint above the surface, the old "stair-stepped rim"): the fine tiles take
      // the carved surface itself, the shore within a few metres of the field's line.
      FINE.build = (tx, tz) => {
        const T = FINE.T, st = FINE.step, n = T / st + 1, x0 = tx * T, z0 = tz * T;
        const pos = new Float32Array(n * n * 3), nor = new Float32Array(n * n * 3), uv = new Float32Array(n * n * 2), ac = new Float32Array(n * n), acn = new Float32Array(n * n * 3);
        for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
          const x = x0 + i * st, z = z0 + j * st;
          const c = coarseAt(x, z); ac[k] = c[0]; acn[k * 3] = c[1]; acn[k * 3 + 1] = c[2]; acn[k * 3 + 2] = c[3];
          pos[k * 3] = x; pos[k * 3 + 1] = H(x, z); pos[k * 3 + 2] = z;
          // the normal from the surface itself at +-2.5 m (not from this tile's triangles: a tile edge would shade differently from its neighbour)
          const nx = (H(x - 2.5, z) - H(x + 2.5, z)) / 5, nz = (H(x, z - 2.5) - H(x, z + 2.5)) / 5, l = Math.hypot(nx, 1, nz);
          nor[k * 3] = nx / l; nor[k * 3 + 1] = 1 / l; nor[k * 3 + 2] = nz / l;
          const t = islandUV ? islandUV(x, z) : [(x + INNER) / (2 * INNER), 1 - (z + INNER) / (2 * INNER)]; uv[k * 2] = t[0]; uv[k * 2 + 1] = t[1];
        }
        const idx = [];
        for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = a + n, c = b + 1, d = a + 1; idx.push(a, b, d, b, c, d); }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
        g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aCoarse', new THREE.BufferAttribute(ac, 1)); g.setAttribute('aCoarseN', new THREE.BufferAttribute(acn, 3));
        g.setIndex(idx); g.computeBoundingSphere();
        const m = new THREE.Mesh(g, FINE.mat); m.receiveShadow = true; m.frustumCulled = true; m.renderOrder = -0.4;   // the nearest ground first (ORDER_NOTE)
        scene.add(m); return m;
      };
      FINE.drop = key => { const m = FINE.tiles.get(key); if (!m) return; scene.remove(m); m.geometry.dispose(); FINE.tiles.delete(key); };
      FINE.clear = () => { for (const k of [...FINE.tiles.keys()]) FINE.drop(k); };
      // per frame: the disc follows the eye; the tiles it needs are built nearest first within the budget
      FINE.update = () => {
        const ex = camera.position.x, ez = camera.position.z, T = FINE.T, R = FINE.R;
        const far = Math.max(Math.abs(ex), Math.abs(ez)) > INNER - R - FINE.band - 50;
        if (far || FINE.off) { if (FINE.tiles.size) FINE.clear(); gU.uFine.value.set(ex, ez, 0, FINE.band); return; }
        const need = [];
        for (let tz = Math.floor((ez - R) / T); tz <= Math.floor((ez + R) / T); tz++) for (let tx = Math.floor((ex - R) / T); tx <= Math.floor((ex + R) / T); tx++) {
          const dx = Math.max(0, Math.abs(ex - (tx + 0.5) * T) - T / 2), dz = Math.max(0, Math.abs(ez - (tz + 0.5) * T) - T / 2), d = Math.hypot(dx, dz);   // the tile's nearest point
          if (d > R + 5) continue;
          const key = tx + ',' + tz; if (!FINE.tiles.has(key)) need.push([d, tx, tz, key]);
        }
        need.sort((a, b) => a[0] - b[0]);
        let built = 0;
        for (const [, tx, tz, key] of need) { if (built >= FINE.budget) break; FINE.tiles.set(key, FINE.build(tx, tz)); built++; }
        const reached = built < need.length ? Math.max(0, need[built][0] - 1) : R;   // the ring gives way only where the tiles are
        gU.uFine.value.set(ex, ez, Math.min(R, reached), FINE.band);
        for (const [key, m] of FINE.tiles) { const [tx, tz] = key.split(',').map(Number);
          const dx = Math.max(0, Math.abs(ex - (tx + 0.5) * T) - T / 2), dz = Math.max(0, Math.abs(ez - (tz + 0.5) * T) - T / 2);
          if (Math.hypot(dx, dz) > R + 2 * T) FINE.drop(key); }
      };
    }
    fineRing = FINE;

    // G2115 (TERRAIN-MATCH): THE CONTACT TIER - the 1 m ground under the aeroplane, from terrainH itself (ground_tier.js says
    // how it sits in the layer it replaces). Two layers can be under it: the premises' patch at its 2 m level ('patch0' /
    // 'patch1', the chunk's material kind) where the whole square is ring1 + its half-diagonal deep in the patch (the patch
    // untucked, the fine tiles 4 m under it), or the fine tiles where no chunk of the patch is near (a meadow, a wreck by the
    // trees). Elsewhere (the far terrain off the premises, a patch's border) there is none: the ground is what it was
    if (FINE.on && typeof GROUND_TIER !== 'undefined') {
      const GT = GROUND_TIER, TS = GT.S;
      const TIER = { S: TS, mesh: null, mode: null, key: '', job: null, cgPrev: null, stats: { builds: 0, ms: 0, slices: 0 }, centre: null, uArgs: null };
      let fineTierMat = null;
      const fineMatTier = () => { if (fineTierMat) return fineTierMat;
        const m = FINE.mat.clone(); m.onBeforeCompile = islandGroundHookFine; islandKeyed(m, 'island-fine');   // the fine program, the hook's own uTier (off)
        m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -1; mirTwin(m, 'island-fine', islandGroundHookFineM, null); return (fineTierMat = m); };   // (its twin: the fine twin's program)
      const Hf = (x, z) => world.terrainH(x, z) - groundSink(x, z);   // FINE.build's H (on its own line: the twin's comment above swallowed it, 28 Dec - the 'fine' tier threw "Hf is not defined", SKIP-AMPHIB water)
      const fineUV = (x, z) => (islandUV ? islandUV(x, z) : [(x + INNER) / (2 * INNER), 1 - (z + INNER) / (2 * INNER)]);
      const modeAt = (cx, cz) => {
        const P = premisesR;
        if (P && P.patchCovers && P.tier && P.patchCovers(cx, cz)) {
          const h = TS.patch.half;
          if (P.patchDepth(cx, cz) < (P.tuck ? P.tuck.ring1 : 28) + h * Math.SQRT2) return null;
          const k = P.tier.kindAt(cx, cz);
          for (const [x, z] of [[cx - h, cz - h], [cx + h, cz - h], [cx - h, cz + h], [cx + h, cz + h]]) if (P.tier.kindAt(x, z) !== k || !P.tier.mat(k)) return null;
          return 'patch' + k;
        }
        const h = TS.fine.half;
        if (P && P.patchCovers) for (let x = cx - h - 64; x <= cx + h + 64; x += 32) for (let z = cz - h - 64; z <= cz + h + 64; z += 32) if (P.patchCovers(x, z)) return null;
        if (Math.max(Math.abs(cx), Math.abs(cz)) > INNER - FINE.R - FINE.band - 50 - 2 * h) return null;   // (the disc is off there)
        return 'fine';
      };
      const specFor = (mode, cx, cz) => {
        if (mode === 'fine') return { cx, cz, half: TS.fine.half, step: TS.fine.step, cell: FINE.step, layer: GT.lattice(FINE.step, Hf), base: Hf, sink: () => 0, nR: 2.5, uv: fineUV, coarse: true, mat: fineMatTier() };
        const P = premisesR.tier, k = +mode.slice(5), uvOf = P.uv(k) || (() => [0, 0]);
        return { cx, cz, half: TS.patch.half, step: TS.patch.step, cell: P.cell, layer: GT.lattice(P.cell, P.layerY), base: P.base, sink: P.sink, nR: P.nR, uv: uvOf, coarse: false, mat: P.mat(k) };
      };
      const setU = (mode, cx, cz, half, cell) => {
        const u = mode ? GT.sinkU(cx, cz, half, cell) : null;
        TIER_U.patch.value.set(...(mode && mode !== 'fine' ? u : [0, 0, 0, 0]));
        TIER_U.fine.value.set(...(mode === 'fine' ? u : [0, 0, 0, 0]));
      };
      const hide = () => { if (TIER.mesh && TIER.mesh.visible) TIER.mesh.visible = false; setU(null); };
      TIER.invalidate = () => { TIER.key = ''; TIER.job = null; hide(); };   // (a live edit moved the ground)
      TIER.update = (cg, fdt) => {
        if (!TS.on || !cg) { hide(); return; }
        const prev = TIER.cgPrev, v = prev && fdt > 0 ? Math.hypot(cg[0] - prev[0], cg[2] - prev[2]) / fdt : 0;
        TIER.cgPrev = [cg[0], cg[1], cg[2]];
        const cam = camera.position;
        if (cg[1] - world.terrainH(cg[0], cg[2]) > TS.agl || v > TS.vmax || Math.hypot(cam.x - cg[0], cam.z - cg[2]) > TS.eye) { hide(); return; }
        const [cx, cz] = GT.centreOf(cg[0], cg[2]), key = cx + ',' + cz;
        if (key !== TIER.key && (!TIER.job || TIER.job.key !== key)) {
          const mode = modeAt(cx, cz);
          TIER.job = mode ? { key, cx, cz, mode, spec: null, gen: null } : null;
          if (!mode) { TIER.key = key; TIER.mode = null; hide(); return; }
          TIER.job.spec = specFor(mode, cx, cz); TIER.job.gen = GT.build(THREE, TIER.job.spec);
        }
        if (TIER.job) {
          const t0 = performance.now(); let r;
          do { r = TIER.job.gen.next(); } while (!r.done && performance.now() - t0 < TS.budgetMs);
          TIER.stats.ms += performance.now() - t0; TIER.stats.slices++;
          if (r.done) {
            const J = TIER.job, out = r.value;
            if (!TIER.mesh) { TIER.mesh = new THREE.Mesh(out.geometry, J.spec.mat); TIER.mesh.name = 'ground:tier'; TIER.mesh.receiveShadow = true; TIER.mesh.renderOrder = -0.45; TIER.mesh.matrixAutoUpdate = false; scene.add(TIER.mesh); }
            else { const old = TIER.mesh.geometry; TIER.mesh.geometry = out.geometry; TIER.mesh.material = J.spec.mat; if (old) old.dispose(); }
            TIER.mesh.position.set(J.cx, out.y0, J.cz); TIER.mesh.updateMatrix(); TIER.mesh.visible = true;
            setU(J.mode, J.cx, J.cz, J.spec.half, J.spec.cell);
            TIER.key = J.key; TIER.mode = J.mode; TIER.centre = [J.cx, J.cz]; TIER.uArgs = [J.mode, J.cx, J.cz, J.spec.half, J.spec.cell]; TIER.job = null; TIER.stats.builds++;
          }
        } else if (TIER.mode && TIER.mesh && !TIER.mesh.visible) { TIER.mesh.visible = true; setU(...TIER.uArgs); }
      };
      groundTier = TIER;
    }

    yield 'far terrain';
    if (world.island && world.island.farRoot) {
      // THE FAR TERRAIN IS THE ASSET (G400, the user: "don't hide terrain
      // geometry in a flight game ... some trees are not on the ground"): the
      // four 160 m strips cut every ridge the trees stood on. Every leaf of
      // the eps-4 quadtree outside the inner ring, merged into meshes by
      // quadrant (frustum-culled as sixteen), wearing the ground material;
      // under the inner ring's rim the leaves dip 1.5 m so the two never fight.
      const oMat = worldLambert({ userData: { progOwner: 'terrain / island ground / outer ring' }, map: outerTex });
      oMat.onBeforeCompile = islandGroundHook ? (sh => { canopyHook(sh); islandGroundHookOuter(sh); }) : canopyHook;
      if (islandGroundHook) { islandKeyed(oMat, 'island-outer'); groundWarm('island-outer', () => oMat, ['position', 'normal', 'uv']);
        mirTwin(oMat, 'island-outer', sh => { canopyHook(sh); islandGroundHookOuterM(sh); }, ['position', 'normal', 'uv']); }
      outerMatShared = oMat;
      // PERF-WORLDBUILD (23 Nov): the family is whole here - the ring, the fine tiles and this one. A host
      // that matches this label hands groundApi.warm()'s meshes (scene.userData.groundWarm(), the api is not out yet) to
      // its compiler, before the far terrain's first cut. This step does nothing itself.
      scene.userData.groundWarm = () => groundWarmList();
      scene.userData.groundMirPlain = groundMirPlain;   // (THE MIRROR'S PLAIN GROUND: water.js reads it from the scene it captures)
      yield 'ground programs';
      outerUVShared = islandUV ? ((x, z) => islandUV(x, z)) : ((x, z) => [(x - BX0) / SIZE, 1 - (z - BZ0) / SIZE]);   // the far terrain's own law (patchOf)
      // (the lake-free twin, PERF 2026-09-23, is gone with the lake cut, G1335: one material, every quadrant one draw)
      // THE CUT FOLLOWS THE EYE (PERF 2026-09-23, the frame study: every leaf drawn at every
      // distance was 8.5 M triangles, most of them under a pixel - ~7 ms of the GPU at the stand
      // in 2x2 shading quads they barely touch, each shaded again by 8x MSAA - and ~9 s of boot).
      // The asset carries a 33x33 patch at EVERY node, not only at its leaves; each node's
      // geometric error against its own descendants is measured once here, and the drawn cut is
      // the coarsest set of nodes whose error projects under FARLOD.tolPx pixels from the eye -
      // the leaves' picture to a pixel, by construction. Where a node touches the inner ring's
      // box the leaves are drawn exactly as before (the rim's 1.5 m dip is theirs). The meshes
      // are the same quadrant objects (the F1 contract holds them); a quadrant's geometry is
      // swapped when its cut changes, `budget` a frame. Skirts under every patch's edge close
      // the cracks between two levels (and the T-junctions the leaves always had).
      const FH = world.island.farHeader, N = FH.patch + 1, Pn = FH.patch, NN = N * N, NV = NN + 4 * N;
      const seaFloor = world.island.seaFloor, lakeBed = world.island.lakeBed, qs = FH.side / 4;
      const FARLOD = { tolPx: BUD && BUD.terrain > 1 ? BUD.terrain : 1, rimE: 0.5, budget: 2, every: 6, tick: 0, quads: new Map(), cache: new Map(), stamp: 0, eye: null, K: 0,
                       stats: { nodes: 0, tris: 0, quads: 0, rebuilds: 0, cached: 0, ms: 0 } };
      // PERF-LEAD LAB (?fartol=N, 22 Nov; a DIAL for an A/B, nothing changes without it): the far terrain's error tolerance
      // in pixels. At 1 px on a 5120-wide view the cruise at 700 m drew 65 million triangles a frame for 412..437 s of the
      // journey (GPU 46.5 ms against 29.2; PERF-TRACE), each quadrant drawn by the view, the water mirror and the shadows.
      // A visible choice (the far relief's silhouette): shown before / after before any default moves.
      { const q = typeof location !== 'undefined' && /[?&]fartol=([0-9.]+)(?:&|$)/.exec(location.search || ''); if (q && +q[1] >= 1) FARLOD.tolPx = +q[1]; }
      const boxOf = n => { const s = FH.side / (1 << n.d); return [FH.bounds.x0 + n.ix * s, FH.bounds.z0 + n.iz * s, s]; };
      const underRing = (ox, oz, s) => ox > -INNER + 250 && ox + s < INNER - 250 && oz > -INNER + 250 && oz + s < INNER - 250;   // fully under the inner ring
      const nearRing = (ox, oz, s) => ox < INNER + 250 && ox + s > -INNER - 250 && oz < INNER + 250 && oz + s > -INNER - 250;
      // the error and the height range, bottom-up: a node's patch read bilinearly at each child's
      // samples, plus that child's own error (conservative: the worst it can be off the leaves)
      let farIds = 0;
      // a node keeps its quantised samples (AS1, G905: 19_terrain_codec decodeRaw); its heights as doubles, the same numbers
      const hts = n => TERRAIN_CODEC.heights(n);
      // (PERF-WORLDBUILD, 23 Nov 2026: a generator the build delegates to - under a host's budget it yields between two nodes
      //  ('far terrain: the measure': the walk was the 114 ms slice that ended on 'far terrain: the cut' behind a live garage);
      //  with none it runs in one go: the same walk, the same order, the same numbers)
      yield* (function* measure(n) {
        if (HOSTB && hostDue()) yield 'far terrain: the measure';
        n.fid = farIds++;
        const nh = hts(n);
        let lo = Infinity, hi = -Infinity; for (let k = 0; k < NN; k++) { const y = nh[k]; if (y < lo) lo = y; if (y > hi) hi = y; }
        n.lo = lo; n.hi = hi; n.e = 0;
        if (!n.kids) return;
        let e = 0;
        for (const c of n.kids) {
          yield* measure(c);
          const qx = c.ix - n.ix * 2, qz = c.iz - n.iz * 2, ch = hts(c);
          let ec = 0;
          for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
            const u = (qx * Pn + i) / 2, v = (qz * Pn + j) / 2, i0 = Math.min(Pn - 1, u | 0), j0 = Math.min(Pn - 1, v | 0), fu = u - i0, fv = v - j0, b = j0 * N + i0;
            const p = (nh[b] * (1 - fu) + nh[b + 1] * fu) * (1 - fv) + (nh[b + N] * (1 - fu) + nh[b + N + 1] * fu) * fv;
            const d = Math.abs(p - ch[j * N + i]); if (d > ec) ec = d;
          }
          if (ec + c.e > e) e = ec + c.e;
        }
        n.e = e;
      })(world.island.farRoot);
      // one index template for every patch: the grid (the leaves' winding, face up) and four skirts,
      // each skirt quad wound to face out of the patch (checked on a flat patch, not reasoned)
      const TPL = (() => {
        const t = [];
        for (let j = 0; j < Pn; j++) for (let i = 0; i < Pn; i++) { const a = j * N + i; t.push(a, a + N, a + 1, a + 1, a + N, a + N + 1); }
        const edges = [[k => k, [0, -1]], [k => Pn * N + k, [0, 1]], [k => k * N, [-1, 0]], [k => k * N + Pn, [1, 0]]];   // z0, z1, x0, x1
        const P = (idx, e) => idx < NN ? [idx % N, 0, (idx / N) | 0] : (() => { const r = idx - NN, ee = (r / N) | 0, k = r % N; const top = edges[ee][0](k); return [top % N, -1, (top / N) | 0]; })();
        edges.forEach(([top, out], ee) => {
          for (let k = 0; k < Pn; k++) {
            const a = top(k), b = top(k + 1), sa = NN + ee * N + k, sb = sa + 1;
            const A = P(a), B = P(b), S = P(sa, ee);
            const nx = (S[1] - A[1]) * (B[2] - A[2]) - (S[2] - A[2]) * (B[1] - A[1]), nz = (S[0] - A[0]) * (B[1] - A[1]) - (S[1] - A[1]) * (B[0] - A[0]);
            if (nx * out[0] + nz * out[1] > 0) t.push(a, sa, b, b, sa, sb); else t.push(a, b, sa, b, sb, sa);
          }
        });
        return t;
      })();
      const farComposedH = (x, z) => { const P = world.premises, O = P && P.overlay;
        return O && O.terrainH && P.base ? O.terrainH(x, z, P.base.terrainH(x, z)) : world.terrainH(x, z); };
      const patchOf = n => {
        let P = FARLOD.cache.get(n.fid); if (P) { P.used = FARLOD.stamp; return P; }
        const [ox, oz, s] = boxOf(n), step = s / Pn, nh = hts(n);
        const pos = new Float32Array(NV * 3), uv = new Float32Array(NV * 2), nor = new Float32Array(NV * 3);
        for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) {
          const x = ox + i * step, z = oz + j * step; let y = nh[k];
          // the asset's sea is the DEM's 0, ABOVE the water plane: the far
          // mesh takes the island's shelf like the sampler does (G402 - the
          // painted floor had shown over the plane as "a different tile")
          if (seaFloor) { const sd = world.island.coastAt(x, z); if (sd < 0) y = Math.min(y, seaFloor(sd)); }
          // ...and the carved lakebed (G1335): the asset is the raw DEM, its lakes flat at (or over) their level
          // (SHORES G1500: with the ground - the bank's cap reads it, 28_island lakeBed)
          if (lakeBed) { const b = lakeBed(x, z, y); if (b < y) y = b; }
          const din = Math.max(Math.abs(x), Math.abs(z));
          if (din < INNER) y -= 1.5 * Math.min(1, (INNER - din) / 200);
          // THE FAR TIER UNDER A PREMISES (G527; the Metlakatla session's sinkFar, G511 on its branch):
          // past the inner ring this is the only ground drawn, at the RAW DEM, so a strip graded, a
          // clearing flattened or a road cut 4.5 km or more from the origin was hidden under it. Where
          // the premises' own patch covers, the tier drops to the COMPOSED ground (a cut deeper than
          // the sink must not poke through) and the ring's 4 m under it - the ring's own rule
          // G1193 (METLA-RETURN): read off the COMPOSER (farComposedH), not the raster - the raster bakes a 16 m tile
          // (up to 65^2 lattice nodes) to answer one of these sparse reads, and over a town the cook does not ship (the
          // town on: Metlakatla) one quad's rebuild baked ~1 000 tiles in a frame (the low pass's 130 ms). The raster
          // is the composer's answer to GR_TOL (1 cm); this mesh is sunk metres under it
          if (farSinkOn) { const sk = groundSink(x, z); if (sk) y = Math.min(y, farComposedH(x, z)) - sk; }
          pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
          const t = islandUV ? islandUV(x, z) : [(x - BX0) / SIZE, 1 - (z - BZ0) / SIZE]; uv[k * 2] = t[0]; uv[k * 2 + 1] = t[1];
        }
        // the normals as computeVertexNormals makes them on this patch (area-weighted faces)
        for (let q = 0; q < Pn * Pn * 6; q += 3) {
          const a = TPL[q] * 3, b = TPL[q + 1] * 3, c = TPL[q + 2] * 3;
          const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
          const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx;
          for (const w of [a, b, c]) { nor[w] += fx; nor[w + 1] += fy; nor[w + 2] += fz; }
        }
        for (let k = 0; k < NN; k++) { const l = Math.hypot(nor[k * 3], nor[k * 3 + 1], nor[k * 3 + 2]) || 1; nor[k * 3] /= l; nor[k * 3 + 1] /= l; nor[k * 3 + 2] /= l; }
        // the skirts: each edge vertex again, dropped by the node's error (+ a margin), same uv and normal
        const drop = 3 + 2 * n.e;
        const tops = [k => k, k => Pn * N + k, k => k * N, k => k * N + Pn];
        tops.forEach((top, ee) => { for (let k = 0; k < N; k++) { const a = top(k), w = NN + ee * N + k;
          pos[w * 3] = pos[a * 3]; pos[w * 3 + 1] = pos[a * 3 + 1] - drop; pos[w * 3 + 2] = pos[a * 3 + 2];
          uv[w * 2] = uv[a * 2]; uv[w * 2 + 1] = uv[a * 2 + 1]; nor[w * 3] = nor[a * 3]; nor[w * 3 + 1] = nor[a * 3 + 1]; nor[w * 3 + 2] = nor[a * 3 + 2]; } });
        P = { pos, uv, nor, used: FARLOD.stamp, box: [ox, oz, s] };
        FARLOD.cache.set(n.fid, P); return P;
      };
      // the cut: descend while the node's error would show at its nearest point
      const cutFor = (ex, ey, ez, K) => {
        const out = new Map();
        (function walk(n) {
          const [ox, oz, s] = boxOf(n);
          if (underRing(ox, oz, s)) return;
          if (n.kids) {
            // the inner ring's rim: the leaves dip 1.5 m under it - a node whose error keeps inside `rimE` of that
            // dip is as good there as its leaves (the ring itself is 17.6 m quads); it was every leaf in a 500 m band
            // round a 9 km box, the most of the far terrain's triangles at the stand (PERF 2026-09-23)
            if (n.d < 2 || (nearRing(ox, oz, s) && n.e > FARLOD.rimE)) { n.kids.forEach(walk); return; }
            const dx = Math.max(ox - ex, 0, ex - ox - s), dz = Math.max(oz - ez, 0, ez - oz - s), dy = Math.max(n.lo - ey, 0, ey - n.hi);
            if (n.e * K > FARLOD.tolPx * Math.max(1, Math.hypot(dx, dy, dz))) { n.kids.forEach(walk); return; }
          }
          const key = Math.floor((ox + s / 2 - FH.bounds.x0) / qs) + ',' + Math.floor((oz + s / 2 - FH.bounds.z0) / qs);
          let a = out.get(key); if (!a) out.set(key, a = []); a.push(n);
        })(world.island.farRoot);
        return out;
      };
      const quadMesh = key => {
        let Q = FARLOD.quads.get(key); if (Q) return Q;
        const m = new THREE.Mesh(new THREE.BufferGeometry(), oMat); m.receiveShadow = true; m.matrixAutoUpdate = false; m.renderOrder = -0.1; scene.add(m);   // the farthest ground last (ORDER_NOTE)
        m.userData.farTerrain = true; VIS.meshes.push(m);   // F1: the contract hides these by distance
        FARLOD.quads.set(key, Q = { m, sig: '', want: null, wantSig: '', tris: 0 });
        return Q;
      };
      // Patch positions are immutable until resink replaces their cache entry.
      // Cache their exact Float32 boxes. A patch box bounds every distance from
      // the combined box centre: scan the most distant box first, then only
      // patches that can increase the radius. Same sphere as three's full walk.
      const farBounds = (geo, pos, patches) => {
        const parts = patches || [{ pos }];
        let ax = Infinity, ay = Infinity, az = Infinity, bx = -Infinity, by = -Infinity, bz = -Infinity;
        for (const P of parts) {
          let b = P.bounds;
          if (!b) {
            let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
            const a = P.pos;
            for (let i = 0; i < a.length; i += 3) {
              const x = a[i], y = a[i + 1], z = a[i + 2];
              if (!Number.isFinite(x + y + z)) { geo.computeBoundingSphere(); geo.computeBoundingBox(); return; }
              x0 = Math.min(x0, x); y0 = Math.min(y0, y); z0 = Math.min(z0, z);
              x1 = Math.max(x1, x); y1 = Math.max(y1, y); z1 = Math.max(z1, z);
            }
            P.bounds = b = [x0, y0, z0, x1, y1, z1];
          }
          ax = Math.min(ax, b[0]); ay = Math.min(ay, b[1]); az = Math.min(az, b[2]);
          bx = Math.max(bx, b[3]); by = Math.max(by, b[4]); bz = Math.max(bz, b[5]);
        }
        const box = new THREE.Box3(); box.min.set(ax, ay, az); box.max.set(bx, by, bz);
        const center = box.getCenter(new THREE.Vector3()); let r2 = 0;
        const upper = P => { const b = P.bounds, x = Math.max(Math.abs(center.x - b[0]), Math.abs(center.x - b[3])), y = Math.max(Math.abs(center.y - b[1]), Math.abs(center.y - b[4])), z = Math.max(Math.abs(center.z - b[2]), Math.abs(center.z - b[5])); return x * x + y * y + z * z; };
        const scan = P => { const a = P.pos; for (let i = 0; i < a.length; i += 3) { const x = center.x - a[i], y = center.y - a[i + 1], z = center.z - a[i + 2]; r2 = Math.max(r2, x * x + y * y + z * z); } };
        let first = null, max = -1;
        for (const P of parts) { const u = upper(P); if (u > max) { max = u; first = P; } }
        if (first) scan(first);
        for (const P of parts) if (P !== first && upper(P) > r2) scan(P);
        geo.boundingBox = box; geo.boundingSphere = new THREE.Sphere(center, Math.sqrt(r2));
      };
      // PERF-LEAD LAB (?farslots=1, OFF by default; 22 Nov): A RE-CUT SENDS ONLY THE NODES THAT CHANGED. buildQuad below makes a
      // quadrant's whole geometry anew when ONE node of its cut changes level: position + normal + uv + index, 12-44 MB at once -
      // the journey's log has 46 such uploads of 30-92 ms in 26 minutes of flight (16 of its 35 frames over 100 ms). Every patch
      // has the same NV vertices and the same index template, so a quadrant is a row of fixed SLOTS in four buffers of its own
      // (GLBufferAttribute: the buffers are ours, nothing is kept on the CPU - G1200's diet holds): a node leaving frees its slot,
      // a node coming takes a free one or the row's end, a hole left over takes the last live node, and only those slots are
      // written (bufferSubData from the patch cache, on COPY_WRITE_BUFFER: three's own bindings are not touched). The index is
      // each slot's template + its base, written once a slot. A row that is full grows by half, its live part copied ON the GPU.
      // (ON BY DEFAULT ON A REAL PAGE since 23 Nov 2026, the user's word - "turn on all switches leading to good results": ?farslots=0
      //  is the old way; the node page (flydiy-node) keeps it off. No picture changes: big uploads 28 -> 0 in the journey)
      const FSLOT = (() => { if (typeof location === 'undefined' || !THREE.GLBufferAttribute) return null;
        { const S = location.search || '', real = typeof window !== 'undefined' && window.FLYDIY_REAL_PAGE === true;   // (the page says so - app.js: no device test here, GATE GFX's rule)
          if (!(real && !/[?&]farslots=0(?:&|$)/.test(S))) return null; }   // (ON on a real page again, 29 Nov 18:30: the second cause - the index buffer's WebGL2 type - fixed and proven in the browser: getError 1282 at every still on the old build, 0 at all 10 stills on the fixed one, the ground solid from the strip to 308 m; ?farslots=0 the old way)
        // (26 Nov it was turned OFF: the far mountains drawn TRANSPARENT on the user's L40N. 29 Nov, the cause, fixed in slotAlloc: a
        //  row that GREW copied only its live slots' indices, so the slots between the old row's live count and its capacity kept
        //  zero indices in the new row - the patches later written there were never drawn, holes in the far ground. ON again)
        const gl = renderer && renderer.getContext ? renderer.getContext() : null;
        return gl && gl.copyBufferSubData && gl.COPY_WRITE_BUFFER ? gl : null; })();
      FARLOD.slots = FSLOT ? { on: true, sentKB: 0, grows: 0, moved: 0, writes: 0 } : { on: false };
      if (typeof window !== 'undefined') window.FLYDIY_FARSLOTS = FARLOD.slots;   // (the rig's read: tools/perf/load_matrix_eval.js)
      let FSHARE = null;   // PERF-MEM: the one index buffer of every row (?mem=index)
      const sharedIndex = () => new THREE.GLBufferAttribute(FSHARE.buf, FSLOT.UNSIGNED_INT, 1, 4, FSHARE.cap * TPL.length);
      const slotAlloc = (cap, from) => {
        const gl = FSLOT, T = gl.COPY_WRITE_BUFFER, R = gl.COPY_READ_BUFFER, live = from ? from.n : 0;
        // THE INDEX BUFFER'S TYPE (29 Nov, the transparent mountains' second cause): WebGL2 gives a buffer its type at its FIRST bind -
        // a first bind to COPY_WRITE makes it 'other', and an 'other' buffer can never be bound to ELEMENT_ARRAY_BUFFER (INVALID_OPERATION):
        // three's bind of the row's index failed and the draw read whatever index buffer the VAO held - the far ground drawn with
        // another mesh's triangles. The index buffer is born as an element buffer: bound once to ELEMENT_ARRAY_BUFFER with no vertex
        // array bound (so no VAO's element binding moves), then filled through COPY_WRITE like the others (an element buffer may be)
        const born = b => { const vao = gl.getParameter(gl.VERTEX_ARRAY_BINDING); gl.bindVertexArray(null);
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null); gl.bindVertexArray(vao); };
        // PERF-MEM (19 Dec 2026; MEM_TRIAL, by the preset): ONE INDEX FOR EVERY QUADRANT. Slot i's indices are the template + i x NV in
        // every row, so the rows' index buffers are the same bytes, sixteen times over. FSHARE holds one, as long as the longest row
        const share = typeof MEM_TRIAL === 'function' && MEM_TRIAL('index');
        const mk = (per, old, elem) => { const b = gl.createBuffer(); if (elem) born(b); gl.bindBuffer(T, b); gl.bufferData(T, cap * per, gl.DYNAMIC_DRAW);
          if (old && live) { gl.bindBuffer(R, old); gl.copyBufferSubData(R, T, 0, 0, live * per); gl.bindBuffer(R, null); }
          return b; };
        const S = { cap, n: live, fids: from ? from.fids.slice(0, live) : [], at: from ? new Map(from.at) : new Map(),
                    pos: mk(NV * 12, from && from.pos), nor: mk(NV * 12, from && from.nor), uv: mk(NV * 8, from && from.uv), idx: share ? null : mk(TPL.length * 4, from && from.idx, true) };
        // the indices of every slot past the LIVE ones (29 Nov, the transparent mountains: from.cap here left the slots between the old
        // row's live count and its capacity with zero indices - the copy above takes only the live part - so a patch written there later
        // was never drawn)
        const c0 = live, fill = (buf, a, z) => { const idx = new Uint32Array((z - a) * TPL.length);
          for (let i = a, o = 0; i < z; i++) { const b = i * NV; for (let k = 0; k < TPL.length; k++) idx[o++] = TPL[k] + b; }
          gl.bindBuffer(T, buf); gl.bufferSubData(T, a * TPL.length * 4, idx); gl.bindBuffer(T, null); FARLOD.slots.sentKB += idx.byteLength / 1024; };
        if (!share) fill(S.idx, c0, cap);
        else if (!FSHARE || FSHARE.cap < cap) {
          // a longer row than any before: a longer list, and every quadrant standing is pointed at it (a new attribute object:
          // three rebinds the vertex array on identity) before the old one goes
          const was = FSHARE, b = gl.createBuffer(); born(b); gl.bindBuffer(T, b); gl.bufferData(T, cap * TPL.length * 4, gl.STATIC_DRAW); gl.bindBuffer(T, null);
          FSHARE = { buf: b, cap }; fill(b, 0, cap);
          for (const Q of FARLOD.quads.values()) if (Q.slots && Q.slots.geo) Q.slots.geo.setIndex(sharedIndex());
          if (was) gl.deleteBuffer(was.buf);
        }
        const geo = S.geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.GLBufferAttribute(S.pos, gl.FLOAT, 3, 4, cap * NV));
        geo.setAttribute('normal', new THREE.GLBufferAttribute(S.nor, gl.FLOAT, 3, 4, cap * NV));
        geo.setAttribute('uv', new THREE.GLBufferAttribute(S.uv, gl.FLOAT, 2, 4, cap * NV));
        geo.setIndex(share ? sharedIndex() : new THREE.GLBufferAttribute(S.idx, gl.UNSIGNED_INT, 1, 4, cap * TPL.length));
        return S;
      };
      const slotWrite = (S, slot, P) => { const gl = FSLOT, T = gl.COPY_WRITE_BUFFER;
        gl.bindBuffer(T, S.pos); gl.bufferSubData(T, slot * NV * 12, P.pos);
        gl.bindBuffer(T, S.nor); gl.bufferSubData(T, slot * NV * 12, P.nor);
        gl.bindBuffer(T, S.uv); gl.bufferSubData(T, slot * NV * 8, P.uv);
        FARLOD.slots.sentKB += NV * 32 / 1024; FARLOD.slots.writes++; };
      const buildQuadSlots = Q => {
        const nodes = Q.want || [], want = new Map(nodes.map(n => [n.fid, n])), old = Q.m.geometry;
        const tq = performance.now(), was = Q.sig ? Q.sig.split(',').length : 0, kb0 = FARLOD.slots.sentKB;
        let S = Q.slots;
        const put = (slot, n) => { slotWrite(S, slot, patchOf(n)); S.fids[slot] = n.fid; S.at.set(n.fid, slot); };
        // (a re-sink dropped some patches: the same nodes, new heights - their slots are written again; all of them when it is not said which)
        if (S && Q.sig === '') for (const [fid, slot] of S.at) if (want.has(fid) && (!Q.dirty || Q.dirty.has(fid))) slotWrite(S, slot, patchOf(want.get(fid)));
        Q.dirty = null;
        const free = [];
        if (S) for (let s = 0; s < S.n; s++) if (!want.has(S.fids[s])) { S.at.delete(S.fids[s]); S.fids[s] = -1; free.push(s); }
        const add = nodes.filter(n => !S || !S.at.has(n.fid));
        const need = (S ? S.n - free.length : 0) + add.length;
        let prev = null;
        if (!S || need > S.cap) { prev = S; S = Q.slots = slotAlloc(Math.max(8, Math.ceil(need * 1.5)), S); if (S.n) FARLOD.slots.grows++; }
        for (const n of add) { if (free.length) put(free.pop(), n); else put(S.n++, n); }
        // more nodes left than came: the row is closed from its end (a free last slot is dropped, a live one moves into a hole)
        free.sort((a, b) => a - b);
        while (free.length) { const last = S.n - 1;
          if (S.fids[last] === -1) { free.splice(free.indexOf(last), 1); S.n--; continue; }
          const hole = free.shift(), fid = S.fids[last]; put(hole, want.get(fid)); S.fids[last] = -1; S.n--; FARLOD.slots.moved++; }
        FSLOT.bindBuffer(FSLOT.COPY_WRITE_BUFFER, null);
        const geo = S.geo;
        if (nodes.length) farBounds(geo, null, nodes.map(patchOf));
        else if (old && old.boundingSphere) { geo.boundingSphere = old.boundingSphere; geo.boundingBox = old.boundingBox; }
        else { geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1); geo.boundingBox = new THREE.Box3(new THREE.Vector3(), new THREE.Vector3()); }
        geo.setDrawRange(0, S.n * TPL.length);
        if (old !== geo) { Q.m.geometry = geo; if (FSHARE && old) old.setIndex(null);   // (three deletes a disposed geometry's index buffer: the shared one is not this row's)
          if (old && old.dispose) old.dispose(); }
        // (the old row's buffers: three deletes them with a geometry it has drawn; one it never drew is ours to delete - twice is
        // nothing to GL, and the copy into the new row is already queued before either)
        if (prev) for (const b of [prev.pos, prev.nor, prev.uv, prev.idx]) if (b) FSLOT.deleteBuffer(b);
        Q.sig = Q.wantSig; Q.tris = nodes.length * TPL.length / 3; FARLOD.stats.rebuilds++;
        // (PERF-TRACE's 'deliver', as buildQuad says it below: the nodes before and after, the KB this re-cut SENT - its changed slots)
        { const FRq = (typeof window !== 'undefined' && window.FLIGHT_REC) || null;
          if (FRq && FRq.event) FRq.event('deliver', performance.now() - tq, { s: 'far terrain', what: 'quadrant re-cut (slots)', n: nodes.length, was, kb: Math.round(FARLOD.slots.sentKB - kb0) }); }
      };
      const buildQuad = Q => {
        if (FSLOT) return buildQuadSlots(Q);
        const nodes = Q.want || [], patches = [], tq = performance.now(), was = Q.sig ? Q.sig.split(',').length : 0;
        const pos = new Float32Array(nodes.length * NV * 3), uv = new Float32Array(nodes.length * NV * 2), nor = new Float32Array(nodes.length * NV * 3);
        const idx = new Uint32Array(nodes.length * TPL.length);
        nodes.forEach((n, i) => { const P = patchOf(n); patches.push(P); pos.set(P.pos, i * NV * 3); uv.set(P.uv, i * NV * 2); nor.set(P.nor, i * NV * 3);
          const o = i * TPL.length, b = i * NV; for (let k = 0; k < TPL.length; k++) idx[o + k] = TPL[k] + b; });
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
        geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        geo.setIndex(new THREE.BufferAttribute(idx, 1));
        // G1200: drawn only - a re-cut builds a new geometry from the patch cache (FARLOD.cache keeps the patches' own)
        if (nodes.length) { farBounds(geo, pos, patches); if (typeof GPU_ONLY_GEO === 'function') GPU_ONLY_GEO(geo, true); }   // (G1230: uploaded as the build's slice ends)
        else if (Q.m.geometry.boundingSphere) { geo.boundingSphere = Q.m.geometry.boundingSphere; geo.boundingBox = Q.m.geometry.boundingBox; geo.setDrawRange(0, 0); }
        const old = Q.m.geometry; Q.m.geometry = geo; if (old && old.dispose) old.dispose();
        Q.sig = Q.wantSig; Q.tris = nodes.length * TPL.length / 3; FARLOD.stats.rebuilds++;
        // PERF-TRACE (PERF-LEAD, 22 Nov: the journey's 12-44 MB uploads): the re-cut says what it made, by the streamers' contract
        // ('deliver': the freeze ledger, tools/big_uploads.js) - the quadrant's nodes before and after, the bytes of its four new buffers
        { const FRq = (typeof window !== 'undefined' && window.FLIGHT_REC) || null;
          if (FRq && FRq.event) FRq.event('deliver', performance.now() - tq, { s: 'far terrain', what: 'quadrant re-cut', n: nodes.length, was, kb: Math.round((pos.byteLength + nor.byteLength + uv.byteLength + idx.byteLength) / 1024) }); }
      };
      FARLOD.update = (force, nMax) => {   // nMax (G995): at most that many stale quadrants this call (the build's slices)
        const t0 = performance.now(), e = camera.position;
        const H = (renderer && renderer.domElement && renderer.domElement.height) || 1080;
        const K = H / (2 * Math.tan((camera.fov || 46) * Math.PI / 360));
        // a new cut when the eye has moved (or the screen changed), every few frames at most
        const moved = !FARLOD.eye || Math.hypot(e.x - FARLOD.eye[0], e.y - FARLOD.eye[1], e.z - FARLOD.eye[2]) > 20 || Math.abs(K - FARLOD.K) > 1;
        if (force || (moved && ++FARLOD.tick >= FARLOD.every)) {
          FARLOD.tick = 0; FARLOD.eye = [e.x, e.y, e.z]; FARLOD.K = K;
          const cut = cutFor(e.x, e.y, e.z, K);
          for (const key of cut.keys()) quadMesh(key);
          for (const [key, Q] of FARLOD.quads) { const want = cut.get(key) || []; Q.want = want; Q.wantSig = want.map(n => n.fid).join(','); }
        }
        // the stale quadrants, nearest first, `budget` a frame (all of them when forced)
        const stale = [...FARLOD.quads.values()].filter(Q => Q.want && Q.sig !== Q.wantSig);
        if (stale.length) {
          FARLOD.stamp++;
          stale.sort((a, b) => (a.m.geometry.boundingSphere ? a.m.geometry.boundingSphere.center.distanceTo(e) : 0) - (b.m.geometry.boundingSphere ? b.m.geometry.boundingSphere.center.distanceTo(e) : 0));
          for (const Q of stale.slice(0, nMax != null ? nMax : force ? stale.length : FARLOD.budget)) {
            buildQuad(Q);
            // Keep the existing nearest-first queue and count cap. After a
            // heavy quadrant, leave the next one to the next frame. Forced
            // loader work and explicit resink slices retain their old rules.
            if (!force && nMax == null && performance.now() - t0 >= 4) break;
          }
          // the patches no quadrant draws any more leave the cache
          // (PERF-WORLDBUILD, 23 Nov 2026: ...and the patches a quadrant still STALE wants stay too. A resink in steps warms the
          //  dropped patches first, a patch a step (G2063), then re-cuts a quadrant a step: the first quadrant's sweep dropped
          //  the warmed patches of every other stale quadrant - each made them again inside its own step, all of its patches,
          //  one task ('far terrain sink' 119 ms behind a live garage at 5K, 23 Nov). The same patches, made once.)
          const live = new Set(); for (const Q of FARLOD.quads.values()) { for (const f of Q.sig.split(',')) if (f) live.add(+f);
            if (Q.want && Q.sig !== Q.wantSig) for (const nd of Q.want) live.add(nd.fid); }
          for (const f of [...FARLOD.cache.keys()]) if (!live.has(f)) FARLOD.cache.delete(f);
        }
        let nodes = 0, tris = 0; for (const Q of FARLOD.quads.values()) { tris += Q.tris; nodes += Q.sig ? Q.sig.split(',').length : 0; }
        Object.assign(FARLOD.stats, { nodes, tris, quads: FARLOD.quads.size, cached: FARLOD.cache.size, ms: performance.now() - t0 });
      };
      // a premises stood or was edited (refreshGround's box): the cached patches under it are dropped and every
      // quadrant re-cut, so the sink above reaches them (G527)
      FARLOD.resink = bb => { const g = FARLOD.resinkSteps(bb); let r; while (!(r = g.next()).done); return r.value; };
      // G995 (A5-LOAD): the same, a quadrant a step - the roll-out's world build runs it in slices ('premises ground')
      FARLOD.resinkSteps = function* (bb) {
        farSinkOn = true; let n = 0; const gone = new Set();
        for (const [f, P] of FARLOD.cache) { const [ox, oz, s] = P.box; if (ox < bb.x1 + 40 && ox + s > bb.x0 - 40 && oz < bb.z1 + 40 && oz + s > bb.z0 - 40) { FARLOD.cache.delete(f); gone.add(f); n++; } }
        if (!n) return 0;
        // G2063: the dropped patches the quadrants still draw are made again FIRST, a patch a step (each is its N^2 composed
        // heights; inside the forced re-cut below they were one ~100 ms step in flight) - patchOf is the same function on
        // the same state, so the quadrant built from them after is the one it would have built itself
        const warm = new Map(); for (const Q of FARLOD.quads.values()) for (const nd of (Q.want || [])) if (gone.has(nd.fid)) warm.set(nd.fid, nd);
        for (const nd of warm.values()) if (!FARLOD.cache.has(nd.fid)) { patchOf(nd); yield 'far terrain patch'; }
        // ...and only the quadrants that drew a dropped patch are stale - the others rebuild from the same cached patches,
        // the same mesh (a town's sink 9 km out re-cut every quadrant: 66 ms frames in flight)
        for (const Q of FARLOD.quads.values()) if (Q.sig && Q.sig.split(',').some(f => f && gone.has(+f))) { Q.sig = ''; Q.dirty = new Set(gone); }   // (dirty: ?farslots=1 writes those nodes' slots only)
          else if (!Q.sig && Q.dirty) for (const f of gone) Q.dirty.add(f);   // (a second re-sink before the quadrant was re-cut)
        FARLOD.update(true, 1);
        while ([...FARLOD.quads.values()].some(Q => Q.want && Q.sig !== Q.wantSig)) { yield 'far terrain sink'; FARLOD.update(false, 1); }
        return n;
      };
      // PERF-WORLDBUILD (23 Nov 2026): THE FIRST CUT A QUADRANT A STEP under a host's budget (it was one task - every quadrant's
      // patches, 358 ms behind a live garage at 5K): the cut once, then the resink's own way (nMax 1), nearest first as the
      // forced update sorts them - the same quadrants from the same patches (GATE COMPSTEPS under COMPSTEPS_BUDGET: the digest)
      // (...and finer, 23 Nov: a quadrant with its patches was still 191 ms - so the node errors' measure above ends its own
      //  slice, the cut is made alone (nMax 0: no quadrant built; the sweep keeps what the stale quadrants want), every
      //  wanted patch is made a step, and a quadrant's step only assembles them)
      if (HOSTB) { yield 'far terrain: the cut'; FARLOD.update(true, 0);
        for (const Q of [...FARLOD.quads.values()]) for (const nd of (Q.want || [])) if (!FARLOD.cache.has(nd.fid)) { if (hostDue()) yield 'far terrain: a patch'; patchOf(nd); }
        while ([...FARLOD.quads.values()].some(Q => Q.want && Q.sig !== Q.wantSig)) { yield 'far terrain: a quadrant'; FARLOD.update(false, 1); } }
      else FARLOD.update(true);
      farLod = FARLOD;
      console.log('island far terrain: ' + FARLOD.quads.size + ' meshes, ' + FARLOD.stats.nodes + ' patches, ' + (FARLOD.stats.tris / 1e6).toFixed(2) + ' M tris at the first cut (the eye at ' + camera.position.toArray().map(v => v | 0).join(',') + ')');
    } else { // outer ring: four coarse strips sharing one full-domain texture
      const oMat = worldLambert({ userData: { progOwner: 'terrain / island ground / outer ring' }, map: outerTex });
      oMat.onBeforeCompile = islandGroundHook ? (sh => { canopyHook(sh); islandGroundHookOuter(sh); }) : canopyHook;   // the far tier lives mostly out here
      if (islandGroundHook) { islandKeyed(oMat, 'island-outer'); groundWarm('island-outer', () => oMat, ['position', 'normal', 'uv']);
        mirTwin(oMat, 'island-outer', sh => { canopyHook(sh); islandGroundHookOuterM(sh); }, ['position', 'normal', 'uv']); }
      outerMatShared = oMat;
      const strip =(x0, z0, x1, z1, sx, sz) => {
        const g2 = new THREE.PlaneGeometry(x1 - x0, z1 - z0, sx, sz);
        g2.rotateX(-Math.PI / 2);
        g2.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
        const p = g2.attributes.position, uv = g2.attributes.uv;
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i), z = p.getZ(i);
          p.setY(i, world.terrainH(x, z) - 2);
          if (islandUV) { const t = islandUV(x, z); uv.setXY(i, t[0], t[1]); }
          else uv.setXY(i, (x - BX0) / SIZE, 1 - (z - BZ0) / SIZE);
        }
        g2.computeVertexNormals();
        const m = new THREE.Mesh(g2, oMat);
        m.receiveShadow = true;
        scene.add(m);
      };
      const OV = 4200;                  // tuck under the inner rim
      strip(BX0, BZ0, BX1, -OV, 240, 78);
      strip(BX0, OV, BX1, BZ1, 240, 78);
      strip(BX0, -OV, -OV, OV, 78, 84);
      strip(OV, -OV, BX1, OV, 78, 84);
    }

    // THE WATER SHADER (H6, G460): src/viewer/water.js is the one material every
    // water takes - the felt band (SEA.W) in GLSL, a detail tile, the sub-pixel
    // slope variance as roughness, the column's colour from the coast and lake
    // fields, the shore's fade, the foam, the interaction slot. Without it (the
    // WORLDRENDER stub, an old page) the stock material stands as it did.
    // ?water=0: the stock material, for an A/B (the perf rig's, the eye's)
    const WSH = (typeof WATER !== 'undefined' && THREE.MeshPhysicalMaterial && !(typeof location !== 'undefined' && /[?&]water=0/.test(location.search))) ? WATER : null;
    yield 'water';
    if (HOSTB && WSH && WSH.makeTileSteps) yield* WSH.makeTileSteps(THREE);   // (PERF-WORLDBUILD: the detail tile's bake by rows under a host's budget - make() finds it made)
    const waterMat = WSH ? WSH.make(THREE) : new THREE.MeshStandardMaterial({ userData: { progOwner: 'water / sea / plain surface (water shader off)' },
      color: C(0x3a7e96), roughness: 0.16, metalness: 0.0, side: THREE.DoubleSide });
    const wtag = (g, body, wavy) => WSH ? WSH.tag(THREE, g, body, wavy) : g;
    // INFINITE WATER ON AN ISLAND (G402, the user): the plane ran to the domain's
    // edge and the dome's ground showed past it as another sea. 400 km is the
    // horizon from any height this game flies; the logarithmic depth buffer
    // does not mind the size.
    // ONE LEVEL (G460): the far plane sat 0.4 m under the true level (the shore
    // seam, G396.2) - the shader fades the shore off the coast field now, so the
    // plane is AT the level, and the near patch's box is cut out of it (uWNear)
    // where the displaced patch dips into its troughs. The geometry is turned,
    // not the mesh: the displacement is along the model's y, which must be up.
    const WSZ = world.island ? 400000 : SIZE;
    // G750 A GRID, NOT TWO TRIANGLES: the plane was one 400 km quad, and a varying interpolated across a 400 km triangle
    // drifts by pixels - the far plane's cut round the near patch (uWNear, tested on vWP0) no longer met the patch's own
    // edge, a dashed dark line tracing the square ahead of the aeroplane (West Point; measured: gone with the plane
    // subdivided). 1 km cells within 40 km of the middle, then coarser to the rim (~8 k vertices, one draw).
    const farGeo = (() => {
      if (!(THREE.BufferAttribute && THREE.BufferGeometry)) { const g = new THREE.PlaneGeometry(WSZ, WSZ); g.rotateX(-Math.PI / 2); return g; }   // (a stub THREE: the old plane)
      const H = WSZ / 2, xs = [0];
      for (let x = 0; x < H;) { x = Math.min(H, x < 40000 ? x + 1000 : x * 1.5); xs.push(x); }
      const ax = xs.slice(1).reverse().map(v => -v).concat(xs), n = ax.length, pos = new Float32Array(n * n * 3), nor = new Float32Array(n * n * 3), uv = new Float32Array(n * n * 2), idx = [];
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i; pos[k * 3] = ax[i]; pos[k * 3 + 2] = ax[j]; nor[k * 3 + 1] = 1; uv[k * 2] = ax[i] / WSZ + 0.5; uv[k * 2 + 1] = 0.5 - ax[j] / WSZ; }
      for (let j = 0; j + 1 < n; j++) for (let i = 0; i + 1 < n; i++) { const a = j * n + i, b = a + n, c = a + 1, d = b + 1; idx.push(a, b, c, c, b, d); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(n * n > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), 1)); g.computeBoundingSphere();
      g.parameters = { width: WSZ, height: WSZ };   // (the probes find the far plane by its size)
      return g;
    })();
    const water = new THREE.Mesh(wtag(farGeo, 0, false), waterMat);
    // G1563 (REVIEW 2026-10-04 B25): the stock tier (no water shader) drew its far sea 0.4 m under the level while the
    // floats ride waterH = 0 - a hull afloat on the physics' sea sat 0.4 m over the drawn water; the lake half was G1335's.
    // Both tiers draw the sea AT the level now (the shore seam G396.2 hid with the drop is the stock tier's to wear).
    seaPlaneY = 0.0;   // the DRAWN sea level, for waterDrawY (WSH is this block's own: reading it from the API below threw every frame, G460.11.5)
    water.position.set((BX0 + BX1) / 2, seaPlaneY, (BZ0 + BZ1) / 2);
    water.renderOrder = -10;   // the first transparent drawn, whatever its bounding sphere says from far offshore
    // (G2832 prototype c, ?wrefl=c|bc: the sea receives the aircraft's shadow - in three r186 a per-object uniform, no new
    // program; the water's body term is lit by directLight.color, which carries the shadow, so the darkening is the
    // upwelled light's and scales with the body's own reflectance: faint on the clear sea, plain in a silty harbour)
    if (WSH && WSH.proto && WSH.proto.shadow) water.receiveShadow = true;
    if (WSH) WSH.watch(water, renderer, 'sea');   // the perf rig's GPU timer round its draw
    // G3790 (PHONE-TESTFLIGHT): the test field has no sea - its ground is AT the sea plane's level everywhere, so the plane
    // is not drawn there (the mesh stays: the frame's water code keeps its one object)
    if (world.flat) water.visible = false;
    scene.add(water);
    // THE NEAR SEA MOVES (H4, G393; before the water shader, ruling at's
    // carve-out): a 360 m patch of the sea around the aeroplane, its
    // vertices displaced every frame by the world's OWN waterH(x, z, t) —
    // the function the floats are pushed by — so the hull sits in the
    // wave it is drawn in. Shown only with a sea state (on a calm day the
    // flat far sea is the level itself - G460 with the shader, G1563 without); the
    // patch is snapped to its own grid step so it does not swim.
    // G460: the patch's vertices are lifted by the SHADER now (the same trains,
    // the solver's clock) - the CPU loop of 9 409 waterH calls and a normal
    // recompute a frame is gone; the patch keeps its grid, its snap and its rule
    // (shown only with a sea state, only on the sea).
    const SEAN = 96, SEAW = 360;
    // (G460: wider than its box - the far plane is cut out to the box and the patch's last
    // metres, flat by then, lap over the cut so no pixel row is drawn twice or not at all)
    const seaGeo = new THREE.PlaneGeometry(SEAW + (WSH ? 8 : 0), SEAW + (WSH ? 8 : 0), SEAN, SEAN);   // G460.7: 8 m wider than its cut (a 4 m lap on each side), its displacement flat over the lap
    seaGeo.rotateX(-Math.PI / 2);
    const seaNear = new THREE.Mesh(wtag(seaGeo, 0, true), waterMat);
    seaNear.frustumCulled = false; seaNear.visible = false;
    if (WSH && WSH.proto && WSH.proto.shadow) seaNear.receiveShadow = true;   // (G2832 prototype c)
    if (WSH) WSH.watch(seaNear, renderer, 'sea');
    scene.add(seaNear);
    // THE SEA LANE IS MARKED (G396.2; the user: "we need to visualize the
    // limits and the touchdown points"). Buoys on the water: orange every
    // 100 m down both edges of every water aerodrome, a white pair across
    // the lane at each end, a green pair at the touchdown target. They
    // ride the waves (their y is the same waterH the floats read), so
    // they are also the calm day's water line — the one thing on a flat
    // sea that says where the surface is.
    const buoys = [], buoyMats = [], buoyPools = new Map();   // (WS-138: a buoy is { key, pool, s, position } - a slot of its lane's colour's pool)
    {
      const geoB = new THREE.SphereGeometry(0.9, 20, 14);
      // BUOY-LOOK (the user 4 Nov: they "read as flat plain plastic while real buoys are nicely textured"): one small painted sheet, shared: chalked paint, rust and grime running down, scuffs, and
      // the green-brown weed at the waterline (the sphere rides 0.15 m over the level, so the line sits a little under the equator). White, so each buoy's own colour tints it. Opaque; no new system
      // (WS-190: the sheet is the runway kit's, rwy_kit.js buoySheet - the piers' fenders and float buoys wear it too)
      const buoyMap = KIT && KIT.buoySheet ? KIT.buoySheet(THREE) : null;
      const matOf = {};
      // BUOY-DESAT (the user 5 Nov: "too saturated for the scene. Desaturate them a bit"): half way to their own grey; the lamps' option keeps the full colour
      const buoyDull = KIT && KIT.buoyDull ? KIT.buoyDull : (c => c);
      const mat = hex => matOf[hex] || (matOf[hex] = new THREE.MeshStandardMaterial({ userData: { progOwner: 'water / buoys / body' }, color: buoyDull(C(hex)), map: buoyMap, emissive: C(hex), emissiveIntensity: 0, roughness: 0.78 }));  // pre-ok: 0 here; seaUpdate drives it x P
      const matP = hex => { const m = mat(hex); if (!buoyMats.includes(m)) buoyMats.push(m); return m; };
      // THE BUOYS POOLED (WS-138 step 1, rwy_kit.js; no look change): a lane's buoys of one colour are ONE merged mesh (its
      // material the colour's, as before; no shadow, as before) - a draw a lane and a colour where it was a draw a buoy (~40 a
      // 1.5 km lane). The places are rwy_kit's buoyPlaces (G396.2's, verbatim); a buoy is a slot posed where its mesh stood:
      // y 0 until the bob first reaches it, then the wave's (seaUpdate), written only when it moved
      for (const a of (world.aerodromes || [])) {
        if (a.kind !== 'water') continue;
        for (const q of KIT.buoyPlaces(a)) {
          const pk = a.id + ':' + q.hex;
          let P = buoyPools.get(pk);
          if (!P) { P = KIT.pool(THREE, geoB, matP(q.hex), { name: 'kit:buoys ' + pk }); buoyPools.set(pk, P); scene.add(P.mesh); }
          const b = { key: 'b' + buoys.length, pool: P, s: q.r || 1, position: { x: q.x, y: 0, z: q.z } };
          P.add(b.key, [q.x, 0, q.z], null, b.s); buoys.push(b);
        }
      }
      for (const P of buoyPools.values()) P.flush();
    }
    // THE CLOCK IS THE SOLVER'S (G460, ruling ap honoured): app.js hands sim.t
    // to WATER.setTime every step; the free-running 1/60 accumulator that drew
    // the hull a frame away from the wave that pushed it is gone. Without the
    // shader (the stub) the old accumulator stands in.
    let seaT = 0; const buoyM = new THREE.Matrix4();
    const seaTime = () => WSH ? WSH.time() : seaT;
    function seaUpdate(cx, cz, dt) {
      const S = world.sea;
      if (WSH) { WSH.frame(dt); if (WSH.seaChanged(S)) WSH.setSea(S); } else seaT += dt;
      const t = seaTime();
      // the buoys' glow: a day marker's 0.25 was a RADIANCE, so a night that opens 16 stops blew it out through the tone mapper - red
      // clipped to a hard yellow patch (the user 4 Nov: "the buoys really screw up by becoming big yellow patches"). Over an
      // exposure of 2 it is an exposed level (0.5 on screen, dusk to night), x P in the night's frame; under it the day's own value
      if (buoyMats.length) {
        const exB = (typeof window !== 'undefined' && window.GFX && GFX.exposureBase && GFX.exposureBase()) || 1, kB = 0.25 * Math.min(1, 2 / exB) * (typeof LIGHT_RIG !== 'undefined' && LIGHT_RIG.P ? LIGHT_RIG.P() : 1);
        // BUOY-LOOK (the user 4 Nov: "having them lit is maybe nice, but I don't think it should be by default"): unlit unless window.FLYDIY_BUOY_LIT says so
        const litB = typeof window !== 'undefined' && window.FLYDIY_BUOY_LIT ? 1 : 0;
        for (const m of buoyMats) m.emissiveIntensity = kB * litB;   // pre-ok: kB carries P
      }
      // the buoys ride the wave (and mark the level on a calm day)
      for (const b of buoys) { if (Math.abs(b.position.x - cx) > 900 || Math.abs(b.position.z - cz) > 900) continue; const y = (S && S.A > 0 ? world.waterH(b.position.x, b.position.z, t) : 0) + 0.15;
        if (y !== b.position.y) { b.position.y = y; b.pool.place(b.key, [b.position.x, y, b.position.z], null, b.s); } }
      for (const P of buoyPools.values()) P.flush();
      // THE NEAR SEA IS AT THE TRUE LEVEL, WAVES OR NOT (G396.2; the user:
      // "it's important that we get the water line right"). With the shader
      // the far plane is at the level too, so the patch is shown only when it
      // is displaced (a sea state, the full tier) and the far plane is cut out
      // under it; flat, it would fight the plane it is coplanar with.
      const waves = !!(S && S.A > 0);
      // G1563 (REVIEW B25): the stock tier's far plane is AT the level too now, so it takes the shader tier's rule - the
      // patch only when it is displaced (flat, it fought the coplanar plane); and while the wavy patch is up the far
      // plane steps down under its deepest trough (the stock tier cannot cut it out under the patch as uWNear does),
      // back to the level the moment the patch goes
      if (world.waterH(cx, cz) !== 0 || (WSH ? !(waves && WSH.S.displace) : !waves)) {
        seaNear.visible = false; if (WSH) WSH.setNear(0, 0, 0, false); else water.position.y = seaPlaneY; return;
      }
      if (!WSH) { let reach = 0; for (const w of (S.W || [])) if (w.felt !== false) reach += Math.abs(w.A); water.position.y = seaPlaneY - reach - 0.05; }
      const step = SEAW / SEAN;
      const ox = Math.round(cx / step) * step, oz = Math.round(cz / step) * step;
      seaNear.position.set(ox, 0.0, oz);
      if (WSH) WSH.setNear(ox, oz, SEAW / 2, true);
      else {
        const pa = seaGeo.attributes.position;
        if (waves || seaNear.userData.wavy !== false) {
          for (let i = 0; i < pa.count; i++) pa.setY(i, waves ? world.waterH(pa.getX(i) + ox, pa.getZ(i) + oz, t) : 0);
          pa.needsUpdate = true;
          seaGeo.computeVertexNormals();
          seaNear.userData.wavy = waves;
        }
      }
      seaNear.visible = true;
    }

    yield 'rivers';
    { // stage-1 water: river ribbons + per-cell lake quads at their baked
      // surface heights, one merged mesh, same material as the sea.
      // Edges are trimmed by terrain intersection — ribbons overshoot into
      // the banks (0.62w vs 0.5w wet width) and lake cells grow skirts on
      // their non-lake sides, so the visible waterline is the smooth
      // terrain/water intersection, not the 23 m cell outline.
      const pos = [], idx = [];
      const quad = (x0, z0, x1, z1, y) => {
        const b = pos.length / 3;
        pos.push(x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1);
        idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
      };
      // renderer-side corner smoothing (Chaikin, cut capped at 0.5w so the
      // ribbon never wanders out of the carved channel — the carve SDF
      // follows the RAW polyline, which stays the data truth)
      const smooth = (r) => {
        let pts = r.pts, ws = r.ws;
        const cap = r.w * 0.5;
        for (let round = 0; round < 2; round++) {
          const np = [pts[0]], nw = [ws[0]];
          for (let i = 0; i + 1 < pts.length; i++) {
            const a = pts[i], b = pts[i + 1];
            const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
            const t = Math.min(0.25, cap / L);
            np.push([a[0] * (1 - t) + b[0] * t, a[1] * (1 - t) + b[1] * t],
                    [a[0] * t + b[0] * (1 - t), a[1] * t + b[1] * (1 - t)]);
            nw.push(ws[i] * (1 - t) + ws[i + 1] * t, ws[i] * t + ws[i + 1] * (1 - t));
          }
          np.push(pts[pts.length - 1]); nw.push(ws[ws.length - 1]);
          pts = np; ws = nw;
        }
        return [pts, ws];
      };
      // reaches are constant-width and lake-chopped into short stubs — a
      // raw render steps in width at every stub boundary. Match each
      // reach's head to the nearest upstream tail (lakes sit between, so
      // the match is loose) and taper the width along the reach.
      const RV = world.hydro.rivers;
      const coastOf = (world.island && world.island.coastAt) ? world.island.coastAt : null;   // G750: the mouths (below)
      const wHead = new Map();
      for (const b of RV) {
        let bestW = b.w, bestD = 160;
        for (const a of RV) {
          if (a === b) continue;
          const ta = a.pts[a.pts.length - 1], hb = b.pts[0];
          const d = Math.hypot(ta[0] - hb[0], ta[1] - hb[1]);
          if (d < bestD) { bestD = d; bestW = a.w; }
        }
        wHead.set(b, bestW);
      }
      for (const r of RV) {
        // creeks under ~12 m stay carved-but-dry: below the terrain mesh
        // resolution they render as broken puddle chains, worse than dry
        if (r.w < 12 || r.pts.length < 2) continue;
        const [spts, sws] = smooth(r);
        const h0w = Math.min(wHead.get(r), r.w) * 0.62, h1w = r.w * 0.62;
        const base = pos.length / 3;
        for (let i = 0; i < spts.length; i++) {
          const p = spts[i];
          const pa = spts[Math.max(0, i - 1)], pb = spts[Math.min(spts.length - 1, i + 1)];
          let dxv = pb[0] - pa[0], dzv = pb[1] - pa[1];
          const L = Math.hypot(dxv, dzv) || 1; dxv /= L; dzv /= L;
          const half = h0w + (h1w - h0w) * (i / Math.max(1, spts.length - 1));
          const y = sws[i] - 0.3;
          pos.push(p[0] - dzv * half, y, p[1] + dxv * half,
                   p[0] + dzv * half, y, p[1] - dxv * half);
        }
        for (let i = 0; i + 1 < spts.length; i++) {
          // steep drops (lake lips, carve steps) render as vertical blue
          // walls — skip those segments; the terrain carve reads as rapids
          const segL = Math.hypot(spts[i + 1][0] - spts[i][0], spts[i + 1][1] - spts[i][1]) || 1;
          if ((sws[i] - sws[i + 1]) / segL > 0.3) continue;
          // THE MOUTH IS THE SEA'S (G750): a segment with an end within 20 m of the coast line or past it is not drawn.
          // The hydrology's level at a mouth stays metres over the beach (3.3 m over ground at 0.2 at West Point,
          // 1005, 2425 - the dark rectangle A2-SHADOW-SKY's raycast hit at y 3.0); its ribbon was a sheet in the air
          // down to the sea. The sea's own surface takes the mouth; the carved bed shows on the beach. 22 of 846
          // cross-sections on Jolene, every one at a mouth.
          if (coastOf && (coastOf(spts[i][0], spts[i][1]) < 20 || coastOf(spts[i + 1][0], spts[i + 1][1]) < 20)) continue;
          // ...AND WHERE IT RUNS INTO A LAKE, THE LAKE'S (G2916, the user 11 Oct: "very strange MIRROR RECTANGLES hovering
          // about a meter above the water"): a reach that runs along or into a lake keeps the hydrology's river level, which
          // stands over the lake's drawn surface - its segments hung over the lake in the water's own material, a row of
          // floating mirrors along the shore. A segment with an end inside a DRAWN lake (or within 3 m of its edge, the
          // lake's own fade) is not drawn: the lake's surface takes the water there, as the sea takes a mouth.
          if (lakeR && (lakeRsd(spts[i][0], spts[i][1]) > -3 || lakeRsd(spts[i + 1][0], spts[i + 1][1]) > -3)) continue;
          const a = base + i * 2;
          idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        }
      }
      // THE MAP'S LAKES (G405): a flat quad per class-80 cell of the cover, at the
      // DEM's own level (the lake is flat in the DEM), 0.15 m under it like the
      // bake's; the ground shader paints the water's smooth edge underneath
      if (world.island && world.island.lakes && world.island.hydro !== 'proc' && gU.uGPackA) {
        // ONE QUAD PER LAKE (G407, the user: "why even bother with polygons? you
        // have a good outline, just give it a material"): the DEM is flat under
        // each lake now (island_prep), so a single rectangle over its bounding
        // box at its level, in the sea's own material, discarding every
        // fragment the lake field puts outside the water - a smooth edge, a
        // real reflection, no per-cell geometry at all.
        // THE EDGE IS THE FIELD'S FADE (G413): the surface's alpha rises over 4 m of
        // the signed distance (-3 m on the bank to +1 m in), not a hard discard at
        // the line - one tone, one outline, the bank showing through the shallows
        // G460: with the shader the lake is body 1 of the ONE material (its edge, its colour
        // and its depth read the same field there); the hook below is the pre-shader path
        const lakeMat = WSH ? waterMat : waterMat.clone();
        if (!WSH) { lakeMat.transparent = true; lakeMat.depthWrite = true; }
        if (!WSH) lakeMat.onBeforeCompile = sh => {
          if (typeof ATMO !== 'undefined') ATMO.inject(sh);   // S4: the aerial-perspective sampler (a hook of its own loses the prototype's)
          sh.uniforms.uGPackA = gU.uGPackA; sh.uniforms.uGGrid = gU.uGGrid;
          sh.vertexShader = sh.vertexShader
            .replace('#include <common>', '#include <common>\nvarying vec3 vWL;')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWL = (modelMatrix * vec4(position, 1.0)).xyz;');
          sh.fragmentShader = sh.fragmentShader
            .replace('#include <common>', '#include <common>\nvarying vec3 vWL; uniform sampler2D uGPackA; uniform vec4 uGGrid;')
            .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' +
              'float lakeA = smoothstep(-3.0, 1.0, (texture2D(uGPackA, (vWL.xz - uGGrid.xy) / uGGrid.zw).a * 255.0 - 128.0) * 4.0); if (lakeA <= 0.0) discard;')   // G424: the lake field is the packed A's alpha
            .replace('#include <alphamap_fragment>', '#include <alphamap_fragment>\ndiffuseColor.a *= lakeA;');
        };
        // ---- LAKE-UNDER (Plateau 30, A0 24 Dec; ON by default since the 1060 A/B, ?lakeunder=0 turns it off): THE GROUND UNDER AN OPAQUE LAKE
        // IS NOT SHADED. World-rocks' shading count (?gcount, w15 low on Retro) found every ground pixel shaded about once, but a
        // fifth of the screen was the lakebed - shaded in full, then covered by the lake. The water never reads what is behind it
        // (no depth or colour copy; its cover is its own: a = 1 - exp(-opa wD wPath) from the lake FIELD, wD = min(lakeK f, lakeCap),
        // and every other term - the Fresnel, the wet bed, the foam - only adds cover), so where that cover is within 1/1024 of 1 a
        // depth-only copy of the surface is drawn before the ground (PAVE-UNDER's rule): the bed there fails the depth test, the
        // lake passes it (the copy pushed a few depth units back), and the lake writes its own depth over it as it always did -
        // what follows reads the same depth. A field cell is copied when the four texel centres round it (the bytes the shader
        // filters, lakeR = uGPackA's alpha) all hold f >= fNeed: bilinear, every point inside is then as deep. Rows of cells merge
        // into one quad. The picture differs by at most (1 - cover) of the bed's colour, 1/1024: a few pixels may round one step.
        // Off while the planar mirror captures, while a hull keeps the water out (WS-181) or a body lies under the surface (the
        // window over it shows the bed), and with the water's kill switch.
        const lakeUnder = (lakesMesh, quads) => {
          if (typeof location !== 'undefined' && /[?&]lakeunder=0(?:&|$)/.test(location.search || '')) return null;   // (1060 Retro, w15 low: ground 7.39 / 8.02 -> 6.24 / 6.29 ms; diffs at the load floor)
          if (typeof MATLIB === 'undefined' || !WSH.PRESETS || !WSH.PRESETS.lake || !WSH.S) return null;
          const G = ISLA.grid, opa = WSH.PRESETS.lake.opa, K = WSH.S.lakeK, cap = WSH.S.lakeCap, eps = 1 / 1024;
          const dNeed = Math.log(1 / eps) / opa;   // the column's metres for that cover at normal incidence (wPath >= 1)
          if (!(opa > 0) || !(K > 0) || dNeed > cap) { console.log('lake-under: none (the column caps at ' + cap + ' m, ' + dNeed.toFixed(2) + ' m needed)'); return null; }
          const bT = 128 + Math.ceil(dNeed / K / 4 - 1e-9);   // the field's byte: (b - 128) x 4 m >= dNeed / lakeK
          const pos = [], idx = [], X = i => G.x0 + (i + 0.5) * G.cell, Z = j => G.z0 + (j + 0.5) * G.cell;
          const deep = (i, j) => i >= 0 && j >= 0 && i < G.w && j < G.h && lakeR[j * G.w + i] >= bT;
          let cells = 0;
          for (const q of quads) {
            // the cells whose corners (texel centres) lie inside the lake's drawn quad
            const i0 = Math.ceil((q.x0 - G.x0) / G.cell - 0.5), i1 = Math.floor((q.x1 - G.x0) / G.cell - 0.5);
            const j0 = Math.ceil((q.z0 - G.z0) / G.cell - 0.5), j1 = Math.floor((q.z1 - G.z0) / G.cell - 0.5);
            for (let j = j0; j < j1; j++) {
              let run = -1;
              for (let i = i0; i <= i1; i++) {
                const ok = i < i1 && deep(i, j) && deep(i + 1, j) && deep(i, j + 1) && deep(i + 1, j + 1);
                if (ok) { cells++; if (run < 0) run = i; continue; }
                if (run >= 0) { const v = pos.length / 3, xa = X(run), xb = X(i), za = Z(j), zb = Z(j + 1);
                  pos.push(xa, q.y, za, xb, q.y, za, xb, q.y, zb, xa, q.y, zb); idx.push(v, v + 3, v + 2, v, v + 2, v + 1); run = -1; }   // (wound to face up)
              }
            }
          }
          if (!idx.length) { console.log('lake-under: no lake cell deep enough (' + dNeed.toFixed(2) + ' m)'); return null; }
          const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
          g.setIndex(new THREE.BufferAttribute(new (pos.length / 3 > 65535 ? Uint32Array : Uint16Array)(idx), 1)); g.computeBoundingSphere();
          const rev = !!(renderer && renderer.capabilities && renderer.capabilities.reversedDepthBuffer);
          // (three negates the factor under the reversed buffer, not the units: both pushed AWAY from the eye here)
          const mat = MATLIB.make(THREE, 'basic', { colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: rev ? -4 : 4 }, 'water / lakes / depth under the opaque water');   // pre-ok: colorWrite false, depth only
          const um = new THREE.Mesh(g, mat); um.name = 'lakes:under'; um.renderOrder = -0.9; um.castShadow = um.receiveShadow = false; um.matrixAutoUpdate = false; um.raycast = () => {};
          const full = idx.length, LU = { on: true, mesh: um, cells, quads: idx.length / 6, dNeed, byte: bT };   // (on: the live A/B in one load - the pixel diff)
          if (typeof window !== 'undefined') window.LAKE_UNDER = LU;
          um.onBeforeRender = () => {
            const U = WSH.uniforms, M = WSH.mirror;
            const off = !LU.on || !WSH.S.on || (M && M.capturing) || !U || !(U.uWSdfOn && U.uWSdfOn.value > 0.5) || (U.uWDryG && U.uWDryG.value.z > 0.5) || (U.uWSubN && U.uWSubN.value > 0.5);   // (no field: the lake's column is its preset's 4 m, not opaque)
            g.setDrawRange(0, off ? 0 : full);
          };
          lakesMesh.add(um);   // (the lakes' child: hidden with them, gone with them)
          console.log('lake-under: ' + cells + ' cells in ' + idx.length / 6 + ' quads (column >= ' + dNeed.toFixed(2) + ' m, field byte >= ' + bT + ')');
          return um;
        };
        let n = 0, seaSkipped = 0;
        const lakeGeos = [];   // PERF 2026-09-23: every lake's quad, in world space, merged into ONE mesh below
        // A "LAKE" THAT IS THE SEA (G434.1, the user: "the water still shows the light blue polygons
        // atop the deeper blue"): the lake field is the cover's water class plus NDWI, and along the
        // coast it takes the tidal flats and the sea's own cells as lakes at the DEM's 1 m - their
        // quads lay over the sea plane as pale jagged sheets. A lake whose box reaches the coast field's
        // waterline within 30 m and whose level is under 3 m is the sea: no quad
        // THE LAKE'S DRAWN TEXELS (G751): the render field's inside texels over the lake's box - how many the composed
        // ground left (0: the premises filled it, no quad), and how many the coast field puts in the sea
        const lakeTexels = L => {
          const G = ISLA.grid; let inside = 0, sea = 0;
          const i0 = Math.max(0, Math.floor((L.x0 - G.x0) / G.cell) - 2), i1 = Math.min(G.w - 1, Math.ceil((L.x1 - G.x0) / G.cell) + 2);
          const j0 = Math.max(0, Math.floor((L.z0 - G.z0) / G.cell) - 2), j1 = Math.min(G.h - 1, Math.ceil((L.z1 - G.z0) / G.cell) + 2);
          for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { if (lakeR[j * G.w + i] <= 128) continue; inside++;
            if (world.island.coastAt && world.island.coastAt(G.x0 + (i + 0.5) * G.cell, G.z0 + (j + 0.5) * G.cell) < 0) sea++; }
          return { inside, sea };
        };
        // LEFT TO THE SEA only where the SEA IS DRAWN over it (G751): the sea plane's alpha comes from the coast field, and
        // over a lake the coast field calls land it is nothing - every one of the 29 lakes this rule used to skip (under 3 m,
        // within 30 m of the coast) had no sea texel inside it, and the ground's discard left a hole to the haze
        const isSea = L => {
          if (!world.island.coastAt || L.level >= 3) return false;
          let near = false;
          for (let t = 0; t <= 1.0001; t += 0.1) for (const q of [[L.x0 + (L.x1 - L.x0) * t, L.z0], [L.x0 + (L.x1 - L.x0) * t, L.z1], [L.x0, L.z0 + (L.z1 - L.z0) * t], [L.x1, L.z0 + (L.z1 - L.z0) * t]])
            if (world.island.coastAt(q[0], q[1]) < 30) { near = true; break; }
          if (!near) return false;
          const T = lakeTexels(L);
          return T.inside > 0 && T.sea * 2 >= T.inside;
        };
        let filled = 0;
        for (const L of world.island.lakes) {
          if (L.level <= 0.2 || L.cells < 3) continue;
          if (isSea(L)) { seaSkipped++; continue; }
          if (lakeR && !lakeTexels(L).inside) { filled++; continue; }   // G753: the premises filled it (02/20's pond): no water drawn
          const g = new THREE.PlaneGeometry(L.x1 - L.x0 + 8, L.z1 - L.z0 + 8); g.rotateX(-Math.PI / 2);
          // THE DRAWN SURFACE IS THE PHYSICS' (ruling ap: ONE surface; G460.11.7, the user: "the lake quads at
          // waterH, let's fix that hovering plane"). The island's DEM lake level and the hydrology's waterH are
          // two models of the same lake and they disagree - 0.62 m at Jolene's (DEM 37.90, waterH 38.54) - so a
          // floatplane rode the hydrology and HOVERED over the surface it was drawn on. The quad takes waterH,
          // sampled at the lake's centre and its four quarter points (a ring-shaped lake's centre can be land),
          // the median of the finite samples within 3 m of the DEM level; nothing else moves, so the shore's
          // fade (the lake FIELD's, not the terrain's) still cuts the edge where it always did - the bank is
          // under 0.6 m more water there, which is the cost of the two models agreeing.
          const cx = (L.x0 + L.x1) / 2, cz = (L.z0 + L.z1) / 2, qx = (L.x1 - L.x0) / 4, qz = (L.z1 - L.z0) / 4;
          const hs = [[cx, cz], [cx - qx, cz], [cx + qx, cz], [cx, cz - qz], [cx, cz + qz]]
            .map(q => (world.waterH ? world.waterH(q[0], q[1]) : NaN))
            .filter(h => Number.isFinite(h) && Math.abs(h - L.level) < 3).sort((p1, p2) => p1 - p2);
          // (G1335: with the bed carved the island says the level itself - the one its bed lies under and its physics
          // floats on, 28_island lakeBed.levelOf: 0 for a lagoon at the sea's level; the samples are the fallback)
          const lakeY = world.island.lakeBed && world.island.lakeBed.levelOf ? world.island.lakeBed.levelOf(L) : hs.length ? hs[hs.length >> 1] : L.level + 0.02;
          g.translate(cx, lakeY, cz); lakeGeos.push(wtag(g, 1, false)); n++;
          // the DRAWN level, for anything that needs the plane the eye sees rather than the physics' (the water's
          // planar mirror: it reflects about a plane, and 0.6 m of error there stretches the reflection, G460.11.4)
          lakeQuads.push({ x0: L.x0 - 4, x1: L.x1 + 4, z0: L.z0 - 4, z1: L.z1 + 4, y: lakeY });
        }
        // ONE MESH FOR EVERY LAKE (PERF 2026-09-23): 230 quads in one material were 230 transparent
        // objects, each drawn twice (a DoubleSide transparent material draws its back and its front) -
        // 460 draws at 300 m over the field. The quads are world-space in one geometry now: the shader
        // reads the world position (the lake field, the shore's fade), never the mesh's own origin, and
        // the mirror reads lakeQuads, not these meshes; two draws.
        if (lakeGeos.length) {
          const tot = lakeGeos.reduce((a, g) => a + g.attributes.position.count, 0), idxN = lakeGeos.reduce((a, g) => a + g.index.count, 0);
          const names = Object.keys(lakeGeos[0].attributes), out = {};
          for (const k of names) out[k] = new Float32Array(tot * lakeGeos[0].attributes[k].itemSize);
          const idx = new Uint32Array(idxN);
          let vo = 0, io = 0;
          for (const g of lakeGeos) {
            for (const k of names) out[k].set(g.attributes[k].array, vo * g.attributes[k].itemSize);
            const gi = g.index.array; for (let i = 0; i < gi.length; i++) idx[io + i] = gi[i] + vo;
            vo += g.attributes.position.count; io += gi.length; g.dispose();
          }
          const mg = new THREE.BufferGeometry();
          for (const k of names) mg.setAttribute(k, new THREE.BufferAttribute(out[k], lakeGeos[0].attributes[k].itemSize));
          mg.setIndex(new THREE.BufferAttribute(idx, 1)); mg.computeBoundingSphere();
          const m = new THREE.Mesh(mg, lakeMat); m.receiveShadow = true; m.matrixAutoUpdate = false; m.name = 'lakes'; scene.add(m);
          if (typeof WATER !== 'undefined' && WATER.watch) { WATER.watch(m, renderer, 'lakes'); if (WATER.setLakeMesh) WATER.setLakeMesh(m, lakeQuads); }   // G2830: the mirror's WATER SEEN query (and the rig's timer) round the lakes' draws too
          if (WSH && lakeR) lakeUnder(m, lakeQuads);
        }
        console.log('island lakes: ' + n + ' surfaces, one quad each in one mesh, the field cuts the edge; ' + seaSkipped + ' on the coast left to the sea, ' + filled + ' filled by the premises');
      }
      const riverVerts = pos.length / 3;   // G460: the ribbons before this count are rivers (body 2), the cells after are lakes (body 1)
      const hc = world.hydro.cellW / 2, skirt = world.hydro.cellW * 0.6;
      for (const [lx, lz, ws, mask] of world.hydro.lakeSurf) {
        const y = ws - 0.15;
        quad(lx - hc, lz - hc, lx + hc, lz + hc, y);
        if (!(mask & 1)) quad(lx + hc, lz - hc, lx + hc + skirt, lz + hc, y);
        if (!(mask & 2)) quad(lx - hc - skirt, lz - hc, lx - hc, lz + hc, y);
        if (!(mask & 4)) quad(lx - hc, lz + hc, lx + hc, lz + hc + skirt, y);
        if (!(mask & 8)) quad(lx - hc, lz - hc - skirt, lx + hc, lz - hc, y);
      }
      // (G2990: the island's default water has no reach and no bake lake cell - no empty mesh then)
      if (idx.length) {
        const wg = new THREE.BufferGeometry();
        wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        wg.setIndex(idx);
        wg.computeVertexNormals();
        if (WSH) { const nv = pos.length / 3, aw = new Float32Array(nv * 2); for (let i = 0; i < nv; i++) aw[i * 2] = i < riverVerts ? 2 : 1; wg.setAttribute('aWater', new THREE.Float32BufferAttribute(aw, 2)); }
        const wm = new THREE.Mesh(wg, waterMat);
        wm.receiveShadow = true;
        if (typeof WATER !== 'undefined' && WATER.watch) WATER.watch(wm, renderer);   // G2830 (as the lakes')
        scene.add(wm);
      }
    }
  }

  yield 'woodland';
  { // woodland: the hand-placed trees (TREE_PLACE) on the full ladder - the forest itself is the FILL's (G1481)
    const hsh = (a, b) => { let h = (a * 374761393 + b * 668265263 + 1013904223) | 0;
      h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    // THE WOODLAND'S SEEDS RETIRED (G1481, WOODLAND). Every physics tree (world.trees, the 64 m grid) used to seed a
    // clump of 2-4 neighbours here, drawn on top of the forest fill. The fill plants the same ground (on an island the
    // same tree map, effClass TREE; on the analytic world only within 90 m of a seed, nearTree), at ~6-10 m spacing
    // against the seeds' 64 m. From the impostor merge (a3a1a7f6, 2026-09-23) to G1461 this planting threw on its
    // first cell (H.imps[0] null) and drew nothing, while the seeds' core cylinders still stopped the aeroplane:
    // Jolene's 24 662 unseen obstacles. Drawing them again (G1461) added ~100 000 trees over the fill (HANDOVER
    // G1480-G1489 has the numbers). So the seeds stay PLACEMENT (the runway's obstacle cone, the fill's species and
    // its analytic predicate read world.trees) and leave the draw AND the physics: the page's world - and the
    // worker's, through sim_link's 'wsolid' - tests no woodland cylinder (setWoodSolid), and what the aeroplane can
    // hit is exactly what is drawn: the fill's trunks, the placed trees' and the premises', all in world.treeHits.
    const P = [];
    if (typeof world.setWoodSolid === 'function') world.setWoodSolid(false);

    // ================= THE TRUNKS YOU HIT (G1330, TREE-HITBOX) ==============
    // The user (2026-10-03): "trees have no hitbox, only some of them. We should at least be able to hit the trunks."
    // The solver met the woodland's physics trees alone (world.trees, 0.8 % of what is drawn). Every tree this file
    // draws now registers its trunk on the world (world.treeHits, 29_obstacles.js TREE_HITS - sim_link.js forwards it
    // to the sim worker): the woodland whole (its clump neighbours and the hand-placed trees too) as one set, the fill
    // a set per chunk part within HIT_ON of the aeroplane. A trunk is the drawn tree's: the subject's height (treeTrunk,
    // the pack's) x the instance's drawn y scale, its radius and top by TREE_HITS.trunkOf, its foot the drawn foot (the
    // collection's sink included). A woodland physics tree keeps its core cylinder (h .. h + 4.6 s) and its drawn
    // trunk starts on top of it - never two springs at one node.
    const HITS = (world.treeHits && typeof TREE_HITS !== 'undefined') ? world.treeHits : null;
    const _tk = [0, 0];
    // one partition record's trunks into out from o (rec.mats: chunk-local, the foot at m[13], the drawn y scale the
    // length of the matrix's second column); lift(i): a floor for the trunk's foot, or none. Returns the next o
    const trunksOf = (rec, out, o, lift) => {
      const tt = (rec.key && typeof treeTrunk === 'function') ? treeTrunk(rec.key) : null;
      const h = tt ? tt.h : 5.3, wf = tt ? tt.wf : 0.3, M = rec.mats;   // (5.3 m: the cone fallback's own top)
      for (let i = 0; i < rec.n; i++) {
        if (rec.town && rec.town[i]) continue;   // TOWN-1: a town tree's trunk is the town's (TH 'prem')
        const b = i * 16, sy = Math.hypot(M[b + 4], M[b + 5], M[b + 6]);
        TREE_HITS.trunkOf(h * sy, wf, _tk);
        const foot = M[b + 13], y0 = lift ? Math.max(foot, lift(i)) : foot;
        out[o++] = M[b + 12] + rec.x; out[o++] = M[b + 14] + rec.z; out[o++] = y0; out[o++] = _tk[0]; out[o++] = Math.max(y0, foot + _tk[1]);
      }
      return o;
    };

    // ================= TREES PLACED BY HAND (W0c.28) ========================
    // "Forests will be managed through maps, but individual trees could be
    // placed by hand, and still should use the full LOD ladder." A placed
    // tree is one more record in the woodland's own list - x, z in world
    // metres, a subject key (else the pool's weighted draw), a size
    // multiplier over the collection's own, a yaw - so it gets the whole
    // rig for free: the three rungs, the fade, the impostor, both shadow
    // cascades, the canopy map. The list is read at every replant, so the
    // first REAL plant (after the payload lands) already carries what the
    // airfield placed at build; TREE_PLACE.replant() takes later changes.
    // Not persisted: the map-and-hand editor that will own it is not this.
    const PLACED = [];
    const placedRecords = () => PLACED.map((t, i) => ({
      x: t.x, z: t.z, h: world.terrainH(t.x, t.z), s: 1, sp: 0,
      r: t.yaw !== undefined ? ((t.yaw / 6.283) % 1 + 1) % 1 : hsh(i * 31 + 7, 11),
      key: t.key || null, size: t.size || 1, placed: true }));
    if (typeof window !== 'undefined') window.TREE_PLACE = {
      add: t => { PLACED.push(Object.assign({}, t)); return PLACED.length - 1; },
      set: list => { PLACED.length = 0; for (const t of (list || [])) PLACED.push(Object.assign({}, t)); return PLACED.length; },
      clear: () => { PLACED.length = 0; },
      list: () => PLACED.map(t => Object.assign({}, t)),
      keys: () => (typeof treeList === 'function') ? treeList().map(e => e.key) : [],
      replant: () => { plantWoodland(); return PLACED.length; },
      // which subject the pool would deal a tree at (x, z) - the species map
      // as the planter sees it, for probes and the editor to come
      speciesAt: (x, z) => (PROTO && PROTO.length)
        ? PROTO[poolPick(PROTO, hsh(Math.round(x * 3.7), Math.round(z * 5.3)), x, z, world.terrainH(x, z))].key : null,
    };

    const trunkGeo = new THREE.CylinderGeometry(0.16, 0.26, 1.9, 5);
    trunkGeo.translate(0, 0.95, 0);
    const coneGeo = new THREE.ConeGeometry(1.7, 5.4, 7);
    coneGeo.translate(0, 3.9, 0);
    const blobGeo = new THREE.IcosahedronGeometry(2.05, 0);
    blobGeo.scale(1, 1.12, 1); blobGeo.translate(0, 3.5, 0);

    // ---- chunking, so the frustum can throw most of the forest away ------
    // three culls an InstancedMesh on its GEOMETRY's bounding sphere, and the
    // geometry is shared between chunks — which is why per-chunk bounds look
    // impossible and the streamed layer below gave up and set
    // frustumCulled = false. The way through: keep instance matrices RELATIVE
    // to their chunk centre, park each chunk mesh AT that centre, and inflate
    // the shared sphere once to a chunk's half-diagonal. Culling is then
    // conservative but correct, per chunk, against the camera AND the sun's
    // shadow camera — which is where most of the saving comes from.
    // The sphere must clear a chunk's half-diagonal AND its vertical spread:
    // instances carry terrain height, so a tree on a 150 m ridge in a chunk
    // corner sits further from the centre than the horizontal diagonal alone.
    // Size it on the horizontal half-diagonal against VSPAN of relief; get this
    // wrong and corner chunks on high ground pop out of view and out of shadow
    // (GATE WORLDRENDER asserts every instance is inside its own sphere).
    const CHW = 2048, VSPAN = 320;
    const chunkBounds = (geo, half) => {
      geo.userData = geo.userData || {};
      // stash the SHAPE's real sphere before the chunk sphere buries it: the
      // impostor bake needs it, and by then this geometry's boundingSphere is a
      // 1.5 km chunk ball. (Recomputing it later would silently undo the
      // inflation and put the tree field back to being culled per-tree.)
      // ONCE, and the chunk sphere only ever GROWS: a rung's geometry is
      // shared by the woodland (2 km chunks) and the fill (1 km), and the
      // last caller's smaller ball would cull the other's chunk edges.
      const r = Math.hypot(half * Math.SQRT1_2, VSPAN) + 12;
      if (geo.userData.chunkTree) {
        geo.boundingSphere.radius = Math.max(geo.boundingSphere.radius, r);
        return;
      }
      geo.computeBoundingSphere();
      geo.userData.shape = { cy: geo.boundingSphere.center.y, r: geo.boundingSphere.radius };
      geo.boundingSphere.center.set(0, 4, 0);
      geo.boundingSphere.radius = r;
      geo.userData.chunkTree = true;        // marks what GATE WORLDRENDER checks
    };
    // ================= W0c: the real trees ==============================
    // The cone and the icosahedron above are the FALLBACK now, not the tree.
    // They stay because this file must build a world with no payload at all:
    // the node gates have no fetch, and a missing asset degrades here the way
    // every other asset degrades in this project — the thing is absent, the
    // page is not broken.
    //
    // The curated set is all conifer, so the broadleaf slot is filled by a
    // conifer too. That is a CONTENT gap, not a pipeline one: the moment a
    // broadleaf collection is curated it drops into the same slot.
    // AND THE PAYLOAD ARRIVES AFTER THE WORLD IS BUILT. buildWorldScene is
    // synchronous and app.js calls it during its own script evaluation, so
    // there is no moment at which a fetch could have landed first. Waiting for
    // one would mean making the whole boot async, which is a far larger change
    // than this earns. So the woodland is PLANTED TWICE: once from whatever is
    // to hand (the cone, at boot) and again when the bytes arrive — the shape
    // hangar.js already uses for its props, and the one every other asset in
    // this project degrades through. The second plant costs what the first did,
    // once, off the critical path.
    // THE IMPOSTOR MACHINERY IS SHARED with the streamed fill below, which
    // bakes and dresses its own atlases from it, so it lives outside the
    // replant too. None of it depends on which tree was picked.
    // ================= W17: the LOD ladder ==============================
    // near (< NEAR_R): the 3D canopy + trunk below, unchanged, shadow-casting.
    // mid  (NEAR_R..FAR): OCTAHEDRAL IMPOSTORS — 2 triangles per tree.
    // far  (> FAR): no geometry at all; the terrain wears a canopy texture
    //               (see the ground shader's canopyHook).
    // The atlas is rendered AT BOOT from the very geometry the near tier draws,
    // with the scene's own sun and hemisphere light: no external art, no second
    // art pipeline, and the silhouette matches across the switch by construction.
    // Plain camera-facing billboards are wrong here — from 160 m up they read as
    // lying down — so each shape is baked from a G x G grid of view directions
    // folded over the upper hemisphere, and the shader picks the three nearest
    // views and blends them barycentrically (a hard nearest-view pick makes the
    // whole forest flip at once when the aircraft turns).
    // 8 x 8 = 64 views, the bench's count: at 16 the three-tap blend crosses
    // 25 degrees between views and a turning aircraft reads it as a smear.
    // Affordable because the atlas is baked ONCE per subject and series and
    // shared by both layers (below); at 4 MB a sheet, two sheets, 18 atlases
    // it is ~150 MB of VRAM, baked at boot.
    const IMP_G = 8, IMP_TILE = BUD && BUD.impTile > 0 ? BUD.impTile : 128;   // G1523 (POTATO-DEEP): the budget's tile (potato 64: a 512 sheet)
    // THE ATLAS CACHE. The woodland and the fill bake the same subject's same
    // series from the same parts array (treeBuild hands the same one out),
    // and each disposed its own copy on replant. One bake per parts array,
    // kept for the life of the page; the cone's atlases key on their
    // geometry and are the only other entries.
    const ATLAS = new Map();
    const SHEET_BY_RUNG = new Map();   // IMP-SHARE: the geometry record -> the first sheet baked from it (bakeImpostorAtlas)
    // grid cell -> view direction: the exact inverse of the hemi-octahedral fold
    // the fragment shader does. These two must agree or every tile reads rotated.
    const impDir = (i, j) => {
      const a = i / (IMP_G - 1) * 2 - 1, b = j / (IMP_G - 1) * 2 - 1;
      const px = (a + b) / 2, py = (a - b) / 2;
      return new THREE.Vector3(px, 1 - Math.abs(px) - Math.abs(py), py).normalize();
    };
    // Headless gates run against a THREE stub with no GL: fall back to a
    // texture-less atlas so the whole tree field still builds and can be checked.
    const canBake = !!(THREE.WebGLRenderTarget && renderer && renderer.setRenderTarget);
    // `src` is a geometry (the cone path) or a built subject's parts (W0c).
    // A REAL TREE MUST BAKE THROUGH ITS OWN MATERIALS: its foliage is a cutout,
    // and a white opaque mesh would bake the convex blob the alpha test exists
    // to carve away. The species tint is then already in the texture, so the
    // instance colour is left white for these — bake it tinted AND tint it at
    // draw and every tree in the forest is the same green twice over.
    // ================= W0c.8: THE IMPOSTOR IS A G-BUFFER =================
    // Ported from the bench (tools/_trees.html, W0a.1): a sheet of final shaded
    // RGB is a photograph taken under one sun, and nothing can re-light a
    // photograph - the far band came out black into the sun while the near
    // tier glowed through. So the bake runs TWICE over the same 16 camera
    // bases: once for ALBEDO + coverage (the tree materials with their albedo
    // switch on, or a white unlit cone) and once for the tree's own WORLD
    // NORMAL, cut by the same mask. The draw is then an ordinary
    // MeshStandardMaterial whose `normal` comes off the second sheet, and the
    // sun, the hemisphere, the environment and the leaf terms reach the
    // billboard through the code path they reach the geometry through.
    //
    // THE SHEET IS WRITTEN IN THE TARGET'S ENCODING, not the renderer's -
    // r128 picks `target.texture.encoding` - so the albedo target declares
    // sRGB (eight bits of linear is the wrong container for foliage) and the
    // draw decodes it by hand, because <map_fragment> is replaced wholesale.
    // The normal target stays linear; its material writes gl_FragColor raw.
    const NRM_CACHE = new WeakMap();
    // THE SAME BAKE IN TSL (W0.5b): the world normal, flipped on a back face,
    // as bytes; the cutout through the map's alpha. `uniforms` keeps the
    // GLSL shape so the caller below fills it the same way.
    function normalMatTSL() {
      const T = THREE.TSL;
      const U = { map: { value: null }, uCut: T.uniform(0.5), uHasMap: T.uniform(0) };
      const m = new THREE.MeshBasicNodeMaterial({ userData: { progOwner: 'forest / impostor bake / normals (TSL)' } });
      const n = T.select(T.frontFacing, T.normalWorld, T.normalWorld.negate());
      m.colorNode = n.mul(0.5).add(0.5);   // data into a linear target: no colour-space step
      m.uniforms = U;
      m.userData.nrmTSL = true;
      return m;
    }
    function normalMatFor(src) {
      let m = NRM_CACHE.get(src);
      if (!m) {
        m = TSL_ON ? normalMatTSL() : new THREE.ShaderMaterial({ userData: { progOwner: 'forest / impostor bake / normals' },
          uniforms: { map: { value: null }, uCut: { value: 0.5 }, uHasMap: { value: 0 }, uLeafF: { value: 1 } },
          vertexShader: [
            'varying vec3 vWN;', 'varying vec2 vUvN;',
            'void main() {',
            '  vWN = normalize(mat3(modelMatrix) * normal);',
            '  vUvN = uv;',
            '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
            '}'].join('\n'),
          fragmentShader: [
            'uniform sampler2D map;', 'uniform float uCut, uHasMap, uLeafF;',
            'varying vec3 vWN;', 'varying vec2 vUvN;',
            'void main() {',
            '  if (uHasMap > 0.5 && texture2D(map, vUvN).a < uCut) discard;',
            '  vec3 n = normalize(vWN);',
            '  if (!gl_FrontFacing) n = -n;',
            // G2590: the alpha is the part's KIND - 1 a leaf, 0 the bark - so the draw can give the trunk its own tint
            // (the mask is the albedo pass's own, and the draw un-premultiplies both sheets by the albedo's coverage)
            '  gl_FragColor = vec4(n * 0.5 + 0.5, uLeafF);',
            '}'].join('\n'),
        });
        NRM_CACHE.set(src, m);
      }
      // the cutout is the material's own uCut (trees.js: the sharpen owns it
      // and alphaTest sits at a 0.01 floor), the plain alphaTest otherwise
      const cut = (src.userData && src.userData.uCut) ? src.userData.uCut.value : (src.alphaTest || 0);
      m.uniforms.map.value = src.map || null;
      m.uniforms.uCut.value = cut || 0.5;
      m.uniforms.uHasMap.value = (src.map && src.map.image && cut > 0) ? 1 : 0;
      // G2590: the part's kind (trees.js hookLeaf's uLeaf; a cone or any other material counts as foliage, as before)
      if (m.uniforms.uLeafF) m.uniforms.uLeafF.value = (src.userData && src.userData.uLeaf && !(src.userData.uLeaf.value > 0.5)) ? 0 : 1;
      if (m.userData && m.userData.nrmTSL) {   // the node variant cuts through the material's own map + alphaTest
        m.map = (src.map && src.map.image && cut > 0) ? src.map : null;
        m.alphaTest = m.map ? (cut || 0.5) : 0;
        m.needsUpdate = true;
      }
      m.side = src.side;
      return m;
    }
    // `tag` = { key, series }: the atlas is named after the subject it was
    // baked from, so the audit (tools/imp_audit.js, WORLD.treeAtlases) can
    // read a sheet back and say WHICH tree it is - the cache key alone is a
    // parts array nothing else can name
    function bakeImpostorAtlas(src, tag) {
      const hit = ATLAS.get(src);
      if (hit) return hit;
      // IMP-SHARE: the same geometry record in the same materials as a series already baked is the same picture: no bake, a row
      // of its own on that sheet
      const rung = IMP_SHARE && Array.isArray(src) ? src.rung : null, M = rung && SHEET_BY_RUNG.get(rung);
      if (M && M.atlas.layer >= 0 && M.src.length === src.length && src.every((q, i) => q.mat === M.src[i].mat)) {
        const layer = IMPA.share(M.atlas.layer);
        if (layer >= 0) {
          const a = Object.assign({}, M.atlas, { layer, key: tag ? tag.key : undefined, series: tag ? tag.series : undefined, shares: M.atlas.layer });
          Object.defineProperty(a, 'check', { get: () => M.atlas.check, enumerable: true });
          ATLAS.set(src, a); return a;
        }
      }
      const atlas = bakeImpostorAtlasNow(src, tag);
      if (tag) { atlas.key = tag.key; atlas.series = tag.series; }
      // a refused bake (a map not yet decoded) is NOT cached: the next call,
      // after the maps land, bakes for real (TREE-IMPORT.md section 6 trap 1)
      if (atlas.tex && !atlas.refused) { ATLAS.set(src, atlas); if (rung && !M) SHEET_BY_RUNG.set(rung, { atlas, src }); }
      return atlas;
    }
    // the drawn fraction and the mean byte of the drawn texels of a sheet
    function sheetCheck(rt, N) {
      const px = new Uint8Array(N * N * 4);
      renderer.readRenderTargetPixels(rt, 0, 0, N, N, px);
      return sheetStat(px, N);
    }
    // FREEZE C (Perf Lead 8 Dec, the V8 profile of a live first visit, ~147 s): the async read of the WHOLE N x N sheet spent
    // 349 ms in getBufferSubData and 45 ms in sheetStat, in one frame. The sheet is now REDUCED ON THE GPU first: a pass over
    // a SHEET_RED x SHEET_RED float target, each texel the exact count of its K x K block's drawn texels (alpha byte >= 128)
    // and the exact sum of their r + g + b bytes (an sRGB sheet re-encoded to its stored bytes). The sums are whole numbers a
    // float holds exactly, so { cover, mean } are sheetStat's own to the texel - the same EMPTY / BLACK verdict (GATE
    // IMPHOLD's floors), read back as 64 KB instead of 4 MB. No float colour buffer (or an N the grid does not divide): the
    // whole sheet as before
    const SHEET_RED = 64;
    let SHEET_RT = null, SHEET_Q = null;
    // RB-POOL (PERF-LEAD 24 Dec, out of LADDER-3): THE READ-BACK'S PIXEL BUFFER IS KEPT. three's readRenderTargetPixelsAsync makes
    // a pixel-pack buffer for every call (createBuffer + bufferData 64 KB STREAM_READ, deleted after the read: GATE FRAMECOST's
    // 65536 bytes a sheet, first bakes and retries alike). Here the same read, step for step as three r186 does it - the target's
    // framebuffer bound through renderer.state, readPixels(x, y, w, h, RGBA, FLOAT, 0) into the buffer, three's current target
    // bound back, a fence flushed and polled every 4 ms (SYNC_FLUSH_COMMANDS_BIT, timeout 0), getBufferSubData into the caller's
    // array - from a small pool: a buffer goes back once read (four kept, the rest deleted), so a retry or a later sheet allocates
    // nothing. The bytes are three's to the byte. Three's own call whenever this is not exactly its case: ?rbpool=0, no context or
    // a lost one, no fenceSync (WebGL1), a target other than one RGBA / FloatType colour texture, a read out of its bounds.
    // A lost context empties the pool (its buffers die with it, the restored one is the same gl object); another gl object
    // too; WAIT_FAILED deletes the fence and the buffer and rejects as three does. ONE pool a renderer (renderer.__rbPool),
    // so a rebuilt world reuses it. Counters: window.FLYDIY_IMPA.rbStats() = { pool, made, reused, kept }. GATE IMPHOLD 9
    const RB_POOL = !(typeof location !== 'undefined' && /[?&]rbpool=0(?:&|$)/.test(location.search || ''));
    function makeReadPool(renderer, on, T) {
      const P = { free: [], keep: 4, made: 0, reused: 0, deleted: 0, failed: 0, gl: null, gen: 0 };
      const drop = () => { P.free = []; P.gen++; };   // never deleteBuffer here: a lost context's buffers are already gone
      const cv = renderer.domElement;
      if (cv && cv.addEventListener) cv.addEventListener('webglcontextlost', drop);
      function read(rt, w, h, px) {
        const gl = on && renderer.getContext ? renderer.getContext() : null;
        const pr = gl && renderer.properties ? renderer.properties.get(rt) : null, fb = pr && pr.__webglFramebuffer;
        const tx = rt && rt.texture;
        if (!gl || !fb || typeof gl.fenceSync !== 'function' || !renderer.state || (gl.isContextLost && gl.isContextLost()) ||
            !tx || tx.format !== T.RGBAFormat || tx.type !== T.FloatType || (rt.textures && rt.textures.length > 1) || rt.isWebGLCubeRenderTarget ||
            !(w > 0 && h > 0 && w <= rt.width && h <= rt.height) || !px || px.byteLength < w * h * 16) {
          if (gl && gl.isContextLost && gl.isContextLost()) drop();
          return renderer.readRenderTargetPixelsAsync(rt, 0, 0, w, h, px);
        }
        if (P.gl !== gl) { P.gl = gl; drop(); }   // another context: the old buffers are not its own
        renderer.state.bindFramebuffer(gl.FRAMEBUFFER, fb);
        let b = P.free.pop();
        if (b && b.__rbBytes !== px.byteLength) { P.deleted++; gl.deleteBuffer(b); b = null; }   // another size: three's bufferData is the array's
        if (b) { P.reused++; gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); }
        else { P.made++; b = gl.createBuffer(); b.__rbBytes = px.byteLength; gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.bufferData(gl.PIXEL_PACK_BUFFER, px.byteLength, gl.STREAM_READ); }
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, 0);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
        const cur = renderer.getRenderTarget(), cp = cur ? renderer.properties.get(cur) : null;
        renderer.state.bindFramebuffer(gl.FRAMEBUFFER, cp ? cp.__webglFramebuffer : null);
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), gen = P.gen;
        gl.flush();
        return new Promise((res, rej) => {
          const probe = () => {
            const r = gl.clientWaitSync(sync, gl.SYNC_FLUSH_COMMANDS_BIT, 0);
            if (r === gl.WAIT_FAILED) { P.failed++; P.deleted++; gl.deleteSync(sync); gl.deleteBuffer(b); rej(); return; }
            if (r === gl.TIMEOUT_EXPIRED) { setTimeout(probe, 4); return; }
            gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, px); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
            gl.deleteSync(sync);
            if (P.gl === gl && P.gen === gen && P.free.length < P.keep) P.free.push(b); else { P.deleted++; gl.deleteBuffer(b); }
            res(px);
          };
          setTimeout(probe, 4);
        });
      }
      return { read, P, stats: () => ({ pool: on ? 'on' : 'off', made: P.made, reused: P.reused, kept: P.free.length }) };
    }   // end makeReadPool
    const RBP = renderer.__rbPool || (renderer.__rbPool = makeReadPool(renderer, RB_POOL, THREE));
    if (typeof window !== 'undefined') window.FLYDIY_IMPA = Object.assign(window.FLYDIY_IMPA || {}, { rbStats: RBP.stats });
    const sheetRedOk = N => N % SHEET_RED === 0 && N / SHEET_RED <= 32 && !!(renderer.extensions && renderer.extensions.has && renderer.extensions.has('EXT_color_buffer_float'));
    function sheetCheckAsync(rt, N) {
      if (!sheetRedOk(N)) {
        const px = new Uint8Array(N * N * 4);
        return Promise.resolve(renderer.readRenderTargetPixelsAsync(rt, 0, 0, N, N, px)).then(() => sheetStat(px, N));
      }
      const R = SHEET_RED;
      if (!SHEET_RT) {
        SHEET_RT = new THREE.WebGLRenderTarget(R, R, { type: THREE.FloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter,
                                                      depthBuffer: false, generateMipmaps: false });
        const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), MATLIB.make(THREE, 'shader', { uniforms: { uSrc: { value: null }, uK: { value: 1 }, uSrgb: { value: 1 } },
          vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
          fragmentShader: ['precision highp float;', 'uniform highp sampler2D uSrc;', 'uniform int uK;', 'uniform float uSrgb;',
            'vec3 encS(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }',
            'void main() {', '  ivec2 o = ivec2(gl_FragCoord.xy) * uK; float n = 0.0, s = 0.0;',
            '  for (int j = 0; j < 32; j++) { if (j >= uK) break; for (int i = 0; i < 32; i++) { if (i >= uK) break;',
            '    vec4 c = texelFetch(uSrc, o + ivec2(i, j), 0);',
            '    if (floor(c.a * 255.0 + 0.5) < 128.0) continue;',
            '    vec3 b = floor(clamp(uSrgb > 0.5 ? encS(c.rgb) : c.rgb, 0.0, 1.0) * 255.0 + 0.5);',
            '    n += 1.0; s += b.r + b.g + b.b; } }',
            '  gl_FragColor = vec4(n, s, 0.0, 1.0);', '}'].join('\n'),
          depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending }, 'forest / impostor bake / sheet statistics (reduce)'));
        q.frustumCulled = false; const sc = new THREE.Scene(); sc.add(q);
        SHEET_Q = { q, sc, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1) };
      }
      const U = SHEET_Q.q.material.uniforms;
      U.uSrc.value = rt.texture; U.uK.value = N / R; U.uSrgb.value = rt.texture.colorSpace === THREE.SRGBColorSpace ? 1 : 0;
      const pRT = renderer.getRenderTarget(), pVP = renderer.getViewport(new THREE.Vector4()), pST = renderer.getScissorTest();
      renderer.setRenderTarget(SHEET_RT); renderer.setScissorTest(false); renderer.setViewport(0, 0, R, R);
      renderer.render(SHEET_Q.sc, SHEET_Q.cam);
      renderer.setRenderTarget(pRT); renderer.setViewport(pVP); renderer.setScissorTest(pST);
      const px = new Float32Array(R * R * 4);   // queued here, in the command stream: the next sheet into the shared target is not read
      return Promise.resolve(RBP.read(SHEET_RT, R, R, px)).then(() => sheetRedStat(px, R, N));
    }
    function sheetRedStat(px, R, N) {
      let n = 0, sum = 0;
      for (let i = 0; i < R * R; i++) { n += px[i * 4]; sum += px[i * 4 + 1]; }
      return { cover: n / (N * N), mean: n ? sum / n / 3 : 0 };
    }
    function sheetStat(px, N) {
      let n = 0, sum = 0;
      for (let i = 0; i < N * N; i++) if (px[i * 4 + 3] >= 128) { n++; sum += px[i * 4] + px[i * 4 + 1] + px[i * 4 + 2]; }
      return { cover: n / (N * N), mean: n ? sum / n / 3 : 0 };
    }
    // THE AUDIT'S DOOR: every atlas baked so far, named. The bake is a render
    // nobody sees, and the only way to know what it wrote is to read the
    // targets back (TREE-IMPORT.md §6: every one of its six faults presented
    // as "the impostor is wrong" and none looked like its cause).
    treeAtlases = () => { const out = []; ATLAS.forEach(a => out.push(a)); return out; };
    // HANGAR-OUTDOORS (the user 17 Nov via A0: "a couple of trees ... using our impostor systems. We don't even have to have
    // the real one, just the impostors"): THE ROOM'S TREES ARE THESE SHEETS. One side view a species - the horizontal tile of
    // its baked sheet (the hemi-octahedral grid's cell (0, IMP_G - 1): the tree seen level from -z, upright), copied out of
    // IMPA's array into one small strip (a tile a species, side by side) with the species' own tint (TINT_GLSL's hue, sat
    // and light, as the impostor material applies them at draw time - the bake leaves them out). Made once, on the first ask
    // after the trees baked, from what the world already holds: no tree is loaded or baked for it (the garage pays a quad
    // pass a species and a strip of a few hundred KB). -> { tex, list: [{ u0, u1, cy, diam, key }] } | null (no sheets yet)
    treeSideSheet = o => {
      if (TSS) return TSS;
      if (!canBake || !IMPA.col || !IMPA.used) return null;
      const want = Math.max(1, Math.min(6, (o && o.max) || 4)), pick = [], seen = new Set();
      for (const a of ATLAS.values()) {
        if (!a || !(a.layer >= 0) || a.refused || !a.tex || !a.key || a.series !== 'rungs' || seen.has(a.key) || IMPA.H.held(a.layer)) continue;   // WS-171: no held (bad) sheet on the hangar's wall
        if (/dead|snag|stump|shrub|bush/i.test(a.key)) continue;    // the wall is living trees
        seen.add(a.key); pick.push(a); if (pick.length >= want) break;
      }
      if (!pick.length) return null;
      const T = IMP_TILE, K = pick.length;
      const rt = new THREE.WebGLRenderTarget(T * K, T, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
      rt.texture.colorSpace = THREE.SRGBColorSpace;
      const U = { uCol: { value: IMPA.col }, uLayer: { value: 0 }, uTile: { value: new THREE.Vector4(0, (IMP_G - 1) / IMP_G, 1 / IMP_G, 0) },
                  uHue: { value: 0 }, uSat: { value: 1 }, uLight: { value: 1 } };
      const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), MATLIB.make(THREE, 'shader', { uniforms: U,
        vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: ['precision highp sampler2DArray;', 'uniform sampler2DArray uCol;', 'uniform float uLayer, uHue, uSat, uLight;', 'uniform vec4 uTile;', 'varying vec2 vU;',
          'void main() {', '  vec4 c = texture(uCol, vec3(uTile.xy + vU * uTile.z, uLayer));', '  vec4 diffuseColor = c;',
          '  float uFlat = 1.0, uFlatMean = 0.0;',
          (typeof TREE_LEAF !== 'undefined' && TREE_LEAF.tintGlsl) ? TREE_LEAF.tintGlsl : '',
          '  gl_FragColor = vec4(diffuseColor.rgb, c.a);', '}'].join('\n'),
        depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending }, 'forest / impostor bake / sheet statistics'));
      q.frustumCulled = false;
      const sc = new THREE.Scene(); sc.add(q);
      const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      const pRT = renderer.getRenderTarget(), pVP = renderer.getViewport(new THREE.Vector4()), pAC = renderer.autoClear;
      const pCol = renderer.getClearColor(new THREE.Color()), pA = renderer.getClearAlpha();
      renderer.setRenderTarget(rt); renderer.autoClear = false; renderer.setClearColor(0x000000, 0); renderer.clear(true, false, false);
      const list = [];
      pick.forEach((a, k) => {
        const t = IMPA.tintU[a.layer];
        U.uLayer.value = IMPA.sheetOf(a.layer); U.uHue.value = t ? t.uHue.value : 0; U.uSat.value = t ? t.uSat.value : 1; U.uLight.value = t ? (t.uLightB || t.uLight).value : 1;
        { const rtPR = renderer.getPixelRatio(); renderer.setViewport(k * T / rtPR, 0, T / rtPR, T / rtPR); } renderer.render(sc, cam);
        list.push({ u0: k / K, u1: (k + 1) / K, cy: a.cy, diam: a.diam, key: a.key });
      });
      renderer.setRenderTarget(pRT); renderer.setViewport(pVP); renderer.autoClear = pAC; renderer.setClearColor(pCol, pA);
      q.geometry.dispose(); q.material.dispose();
      rt.texture.userData = Object.assign(rt.texture.userData || {}, { shared: 'treeSideSheet' });   // the room never disposes it
      TSS = { tex: rt.texture, list, rt };
      return TSS;
    };
    // G3180 (CARD-MATCH, the user 13 Oct: "a color/value shift has developed between the far cards for the trees and the
    // impostors ... we also need a mechanism to keep them in sync"): ONE SHEET'S MEAN - the linear albedo of its drawn texels
    // (alpha at the series' own cut; the bytes are sRGB, decoded here), [r, g, b, texels] or null; one readback (atlas.read),
    // for the stand cards' level match at their bake and for the audit
    sheetMean = (key, series) => {
      const CUT = { rungs: 0.40, stand: 0.15, snag: 0.10 }, lin = v => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
      // the NEWEST sheet of that key (a card rebuilt bakes again under its key; the old one stays in ATLAS - the 18:05 proof's
      // A/B levelled the merged bake against the composed sheet before it)
      let pick = null; for (const a of ATLAS.values()) if (a.key === key && a.series === series && a.read && a.N) pick = a;
      for (const a of pick ? [pick] : []) {
        const px = new Uint8Array(a.N * a.N * 4); try { a.read(px); } catch (e) { return null; }
        const cut = 255 * (CUT[series] || 0.4); let rr = 0, gg = 0, bb = 0, n = 0;
        for (let i = 0; i < px.length; i += 4) if (px[i + 3] >= cut) { rr += lin(px[i]); gg += lin(px[i + 1]); bb += lin(px[i + 2]); n++; }
        return n ? [rr / n, gg / n, bb / n, n] : null;
      }
      return null;
    };
    let BAKE_RT = null;                    // the shared bake pair (see bakeImpostorAtlasNow)
    let BAKE_RED = null;
    const bakeReduce = () => { if (BAKE_RED) return BAKE_RED; const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), MATLIB.make(THREE, 'shader', { uniforms: { uSrc: { value: null } },
        vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform sampler2D uSrc; varying vec2 vU; void main() { gl_FragColor = texture2D(uSrc, vU); }',
        depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending }, 'forest / impostor bake / reduce')); q.frustumCulled = false; const sc = new THREE.Scene(); sc.add(q);
      return (BAKE_RED = { q, sc, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1) }); };
    // ---- THE SHEETS ARE LAYERS (PERF 2026-09-23) --------------------------------------------------
    // Every impostor sheet was a texture of its own and every (chunk, subject, series) an InstancedMesh
    // of its own wearing it: 1 400 impostor draws at the Jolene stand, 2 100 at 300 m over the field -
    // two thirds of the frame's draws, each a round of GL state through Chrome's GPU process. The
    // sheets are now LAYERS of two array textures (the albedo, sRGB; the normals), a bake copied into
    // its layer; an atlas carries `layer`, and every impostor material samples the arrays - by a
    // uniform layer (the stand cards, the cone fallback) or by a PER-INSTANCE one (IMP_INST: ONE mesh a
    // chunk part, every subject and series in it, each layer's cy / diam / gain / cut / tint read from
    // IMPA.tbl in the vertex shader). The bytes on the card are the sheets' own, not doubled.
    const IMPA_MAX = 128;
    const IMPA = { cap: 0, used: 0, col: null, nrm: null, tbl: null, tintU: [], dirtyMips: false,
                   U: { col: { value: null }, nrm: { value: null }, tbl: { value: null }, maxD: { value: 0 } } };   // maxD: WS-850 ROW-GUARD's ceiling (3 x the largest diameter written; 0 = none yet)
    const impaArr = (cap, srgb) => {
      const N = IMP_G * IMP_TILE;
      const t = new THREE.DataArrayTexture(null, N, N, cap);
      t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
      t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.flipY = false;
      if (t.source) t.source.dataReady = false;                                  // storage only: there are no bytes to upload
      t.generateMipmaps = true; t.needsUpdate = true; renderer.initTexture(t);   // the storage, every level, once
      t.generateMipmaps = false;                                                 // the copies do not re-mip: IMPA.mips() does, once a batch
      return t;
    };
    // no array textures to be had (the headless stub, GATE WORLDRENDER): the layers are counted, nothing allocated
    IMPA.stub = !(THREE.DataArrayTexture && renderer && renderer.initTexture);
    // IMP-SHARE (Perf Lead 16 Dec, the 1060's memory list): A LAYER NUMBER IS A ROW OF THE TABLE, NOT A SHEET. The four dead
    // species carry one set of geometry, so their stand and snag series fall back to the rungs (trees.js treeBuild) and were
    // baked three times over - the same parts in the same materials - and only the row's own numbers differ (the cut, IMP_CUT).
    // Such a row now points at the sheet already baked (sheetOf; row 2 .z for the merged meshes), and follows its hold. The
    // arrays are sized once for the rows' distinct sheets: one by one they grew 8, 13, 18 .. 59, 74 for 61, a copy each time.
    // On Retro at 1080p: 74 layers -> 49, 280 MB at a 1024 px sheet, 70 MB on a 3 GB card's. ?impshare=0: as before
    const IMP_SHARE = !(typeof location !== 'undefined' && /[?&]impshare=0(?:&|$)/.test(location.search || ''));
    IMPA.sheets = 0; IMPA.sheet = [];
    IMPA.sheetOf = l => (IMPA.sheet[l] === undefined ? l : IMPA.sheet[l]);
    // IMP-SHARE: the cones' own sheets (four) are not baked where no cone is ever drawn (WS-171: the browser, GATE NOCONES) - a
    // refused atlas, as one whose maps are out: its material draws nothing
    const noConeSheet = () => (HOSTB && IMP_SHARE) ? { cy: 0, diam: 1, tex: null, nrm: null, layer: -1, refused: true } : null;
    // WS-171 (the user 3 Dec: 'never those polygonal trees, ever'): A LAYER IS HELD HIDDEN until its read-back says the sheet is
    // good (imp_hold.js) - the merged meshes through the table's diameter (0: the quad collapses), the one-layer materials through
    // one shared uLayer a layer (-1: the shaders' own collapse). No program changes: hold and release are uniform / table writes
    IMPA.RQ = []; IMPA.rqOn = false;   // the due retries, one re-bake a frame (below: later)
    IMPA.rqNext = () => {
      if (IMPA.rqOn || !IMPA.RQ.length) return; IMPA.rqOn = true;
      (typeof requestAnimationFrame === 'function' ? requestAnimationFrame : f => setTimeout(f, 16))(() => {
        IMPA.rqOn = false; const fn = IMPA.RQ.shift();
        try { if (fn) fn(); } catch (e) { console.warn('impostor bake retry:', e && e.message); }
        IMPA.rqNext(); });
    };
    IMPA.H = (typeof IMP_HOLD !== 'undefined' ? IMP_HOLD : window.IMP_HOLD).make({
      sheetOf: l => IMPA.sheetOf(l),
      apply: (l, shown, diam) => { if (!IMPA.tbl || diam === null) return; IMPA.tbl.image.data[l * 4 + 1] = shown ? diam : 0; IMPA.tbl.needsUpdate = true; },
      // THE RETRIES ONE A FRAME (PERF-LEAD 9 Dec, hotfix 131's SHEDSHADOW red): sheets baked together that read back bad
      // together retry together - each timer at its own 2 / 4 / 8 / 16 s, but all of them in one task: 5344 ortho renders in
      // one frame of the shed (the stack: drawAll < bakeImpostorAtlasNow < imp_hold's retry). A due retry now joins a queue
      // drained ONE re-bake a frame (~90 renders), so a batch of bad sheets is spread over as many frames, never one freeze.
      later: (fn, ms) => setTimeout(() => { IMPA.RQ.push(fn); IMPA.rqNext(); }, ms),
      log: (kind, text) => { console.warn('impostor bake: ' + text);
        try { if (typeof window !== 'undefined' && window.FLIGHT_REC && window.FLIGHT_REC.event) window.FLIGHT_REC.event(kind, null, text); } catch (e) {} },
      retryOn: () => !(typeof window !== 'undefined' && window.FLYDIY_BAKE_RETRY === false) });
    IMPA.grow = (need, exact) => {   // exact: the sheets are counted (a pool's), no room over
      if (need <= IMPA.cap) return true;
      if (need > IMPA_MAX) { console.error('impostor layers: ' + need + ' wanted, ' + IMPA_MAX + ' the most'); return false; }
      if (IMPA.stub) { IMPA.cap = need; return true; }
      const cap = (exact && IMP_SHARE) ? need : Math.min(IMPA_MAX, Math.max(need + 4, Math.ceil(IMPA.cap * 1.25), 8));
      const col = impaArr(cap, true), nrm = impaArr(cap, false);
      if (IMPA.col && IMPA.sheets) {
        const N = IMP_G * IMP_TILE, box = new THREE.Box3(), at = new THREE.Vector3();
        for (let l = 0; l < IMPA.sheets; l++) {
          box.min.set(0, 0, l); box.max.set(N, N, l + 1); at.set(0, 0, l);
          renderer.copyTextureToTexture(IMPA.col, col, box, at);
          renderer.copyTextureToTexture(IMPA.nrm, nrm, box, at);
        }
        IMPA.dirtyMips = true;
      }
      if (IMPA.col) { IMPA.col.dispose(); IMPA.nrm.dispose(); }
      IMPA.col = col; IMPA.nrm = nrm; IMPA.cap = cap;
      IMPA.U.col.value = col; IMPA.U.nrm.value = nrm;
      if (!IMPA.tbl) {
        IMPA.tbl = new THREE.DataTexture(new Float32Array(IMPA_MAX * 3 * 4), IMPA_MAX, 3, THREE.RGBAFormat, THREE.FloatType);
        IMPA.tbl.minFilter = IMPA.tbl.magFilter = THREE.NearestFilter; IMPA.tbl.generateMipmaps = false; IMPA.tbl.needsUpdate = true;
        IMPA.U.tbl.value = IMPA.tbl;
      }
      return true;
    };
    // a row of its own sheet; share(m): a row that draws row m's sheet (no bake, no layer), held and shown with it
    IMPA.take = () => { if (IMPA.used >= IMPA_MAX || !IMPA.grow(IMPA.sheets + 1)) return -1; const l = IMPA.used++; IMPA.sheet[l] = IMPA.sheets++; return l; };
    IMPA.share = m => { if (IMPA.used >= IMPA_MAX) return -1; const l = IMPA.used++; IMPA.sheet[l] = IMPA.sheetOf(m); IMPA.H.follow(l, m); return l; };
    // the sheets a pool will take (the series' parts not baked yet, a shared series once): one grow up front
    IMPA.room = pool => { if (!canBake) return; let want = IMP_SHARE ? IMPA.sheets : IMPA.used; const seen = new Set();
      for (const H of pool) for (const S of H.series) { if (S.made === false) continue;   // (TREE-SHEETS: a series never dealt takes none)
        if (ATLAS.get(S.parts)) continue;
        const k = (IMP_SHARE && S.parts.rung) || S.parts;
        if (seen.has(k) || (IMP_SHARE && SHEET_BY_RUNG.has(k))) continue; seen.add(k); want++; }
      IMPA.grow(want, true); };
    // a layer's own numbers (row 0: cy, diam, gain, cut; row 1: the tint's hue, sat, light, and 1 for a bark-only
    // sheet - G1975; row 2: the BARK's light and the sheet's level - G2590), from its series' material
    // G2591 (IMPOSTOR-MATCH): THE SHEET'S LEVEL - a factor on the tier gain per baked sheet ('key|series'), measured
    // against its own 3D tree at the hand-over (HANDOVER G2590); 1 where unmeasured. TREE_LOD.impLevel(key, k) moves it live
    // measured 2026-10-08 13:44-13:56 (gamer + potato x golden + noon, front-lit at the hand-over, after the trunk's own
    // tint; the geometric mean of the four runs' 1 / core, each clamped 0.7-1 - tools/perf/deadwood/match4.js, agg.js)
    const IMP_LEVEL = {
      'cedar_tree.glb|Cedar_LOD0|rungs': 0.946,
      'cedar_tree.glb|Cedar_LOD0|snag': 0.822,
      'dead_conifer|Coniferous Dead Tree 2_14|rungs': 0.897,
      'dead_conifer|Coniferous Dead Tree_13|rungs': 0.862,
      'larch_tree.glb|Larch_LOD0|rungs': 0.925,
      'larch_tree.glb|Larch_LOD0|snag': 0.87,
      'pine_georgeous.glb|Pine01_LOD0|rungs': 0.908,
      'pine_georgeous.glb|Pine01_LOD0|snag': 0.915,
      'spruce_tree.glb|Spruce_LOD0|rungs': 0.887,
      'spruce_tree.glb|Spruce_LOD0|snag': 0.891 };
    IMPA.levelKey = []; IMPA.levelLive = {};
    const impLevelOf = key => (key && IMPA.levelLive[key] !== undefined) ? IMPA.levelLive[key] : (key && IMP_LEVEL[key] !== undefined ? IMP_LEVEL[key] : 1);
    const IMP_LEVEL_U = new Map();   // the one-layer materials' uniform per sheet key (the merged meshes read row 2)
    const impLevelU = key => { if (!key) return { value: 1 }; let u = IMP_LEVEL_U.get(key); if (!u) IMP_LEVEL_U.set(key, u = { value: impLevelOf(key) }); return u; };
    // G2590: the bark's own tint on a leafy sheet's trunk texels (impostorMat); 0 = the leaf's over the whole sheet (before)
    const uTrunkOn = { value: 1 };
    IMPA.set = (layer, cy, diam, gain, cut, tintU, key) => {
      if (!IMPA.tbl || !(layer >= 0)) return;
      const d = IMPA.tbl.image.data, o = layer * 4;
      d[o] = cy; d[o + 1] = IMPA.H.diamOf(layer, diam); d[o + 2] = gain; d[o + 3] = cut;   // WS-171: 0 while the layer is held
      if (diam > 0 && diam < 1e4 && 3 * diam > IMPA.U.maxD.value) IMPA.U.maxD.value = 3 * diam;   // (WS-850 ROW-GUARD: the shader's ceiling on a row's size)
      IMPA.tintU[layer] = tintU || null;
      const o2 = (IMPA_MAX + layer) * 4;
      d[o2] = tintU ? tintU.uHue.value : 0; d[o2 + 1] = tintU ? tintU.uSat.value : 1; d[o2 + 2] = tintU ? tintU.uLight.value : 1;
      d[o2 + 3] = tintU && tintU.bark ? 1 : 0;
      if (key) IMPA.levelKey[layer] = key;
      const o3 = (2 * IMPA_MAX + layer) * 4;
      d[o3] = tintU ? (tintU.uLightB || tintU.uLight).value : 1; d[o3 + 1] = impLevelOf(IMPA.levelKey[layer]); d[o3 + 2] = IMPA.sheetOf(layer);   // .z: the sheet the row draws (IMP-SHARE)
      IMPA.tbl.needsUpdate = true;
    };
    // once a frame: the mips of what was baked since, and the tint dials (live, F8's) into the table
    IMPA.frame = () => {
      if (IMPA.dirtyMips && IMPA.col && renderer.getContext && renderer.properties) {
        // through three's own state cache, NOT a raw bind + resetState(): r186's state.reset() sets the
        // depth buffer's `reversed` back to false and nothing sets it again (the renderer only does at
        // init) - every depth test flips and the frame loses the aeroplane, the trees and the clouds
        const gl = renderer.getContext(), st = renderer.state;
        for (const t of [IMPA.col, IMPA.nrm]) { const w = renderer.properties.get(t).__webglTexture; if (w) { st.bindTexture(gl.TEXTURE_2D_ARRAY, w); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); } }
        st.unbindTexture();
        IMPA.dirtyMips = false;
      }
      if (!IMPA.tbl) return;
      const d = IMPA.tbl.image.data; let ch = false;
      for (let l = 0; l < IMPA.used; l++) { const t = IMPA.tintU[l]; if (!t) continue; const o = (IMPA_MAX + l) * 4;
        if (d[o] !== t.uHue.value || d[o + 1] !== t.uSat.value || d[o + 2] !== t.uLight.value) { d[o] = t.uHue.value; d[o + 1] = t.uSat.value; d[o + 2] = t.uLight.value; ch = true; }
        const o3 = (2 * IMPA_MAX + l) * 4, lb = (t.uLightB || t.uLight).value, lk = impLevelOf(IMPA.levelKey[l]);   // G2590 / G2591: row 2
        if (d[o3] !== lb || d[o3 + 1] !== lk) { d[o3] = lb; d[o3 + 1] = lk; ch = true; } }
      if (ch) IMPA.tbl.needsUpdate = true;
    };
    // THE BAKE IN THE FLIGHT LOG (Perf Lead / A0 8 Dec: a good bake left no trace, so a first visit could not tell its bake
    // time or how many sheets were judged): a 'tree' event on EVERY verdict, good ones included (layer, species, series, the
    // verdict, cover, mean, the bake's ms and the read-back's ms, the try), and one 'impostor atlas settled' event each time the
    // verdicts in flight drain to none (the layers, the sheets judged, the bake ms summed, retries, held, given up)
    const BAKE_EV = { inFlight: 0, judged: 0, bakeMs: 0, seq: 0 };
    const bakeEvent = text => { try { if (typeof window !== 'undefined' && window.FLIGHT_REC && window.FLIGHT_REC.event) window.FLIGHT_REC.event('tree', null, text); } catch (e) {} };
    const bakeNow = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
    function bakeImpostorAtlasNow(src, tag, intoLayer, tries) {
      const tBake0 = bakeNow();
      const parts = Array.isArray(src) ? src : null;
      const srcGeo = parts ? parts[0].geo : src;
      const bs = srcGeo.userData.shape;     // stashed by chunkBounds, see above
      // ortho half-extent carries a 12% gutter: mipmaps of a tile-packed atlas
      // bleed across tile borders, and the gutter is what keeps that off the tree
      const M = bs.r * 1.12, cy = bs.cy, atlas = { cy, diam: 2 * M, tex: null, nrm: null };
      if (!canBake) return atlas;
      // A BAKE WITH AN UNDECODED MAP IS REFUSED, not attempted. TREE-IMPORT.md
      // section 6 trap 2, met a third time (B1, 2026-09-20): the fill's shapes
      // were set at construction the moment the BYTES were in (treeReady),
      // which since the loading chantier (G420/G421 prefetch the payload) is
      // before the maps have decoded - and r186 samples a texture with no
      // image as (0,0,0,0): every leaf card discarded, the bark black, alpha
      // forced to 1 by the albedo pass. Eighteen black skeletons, cached for
      // the life of the page. The callers now wait for treesSettled(); this
      // is the guard that makes the next such regression a console line.
      if (parts) {
        const late = parts.filter(q => q.mat && q.mat.map && !q.mat.map.image).map(q => q.mat.name || '?');
        if (late.length) {
          console.error('impostor bake refused: ' + (tag ? tag.key + ' ' + tag.series : '?') + ' - map not decoded on ' + late.join(', '));
          atlas.refused = true;
          return atlas;
        }
      }
      const N = IMP_G * IMP_TILE;
      // LOOK-1 2c: THE SHEET'S EDGE IS COVERAGE, NOT A STEP. A tile's leaves are a hard mask, and at one sample a texel an impostor's outline was binary at its finest level: the
      // "pixely" crown. The tile is drawn at twice the size and reduced by a box, so the alpha carries the coverage. The sheet is premultiplied (cleared to transparent black), so
      // the box bleeds no black into the colour. The pair at 2x (~76 MB with its depth) lives for one sheet's bake. The 64 px tile of a small budget stays at 1x
      const SS = !L1_OFF && IMP_TILE >= 128 && !IMPA.stub && typeof renderer.capabilities === 'object' && renderer.capabilities.maxTextureSize >= N * 2 ? 2 : 1;
      // ONE PAIR OF BAKE TARGETS FOR EVERY SHEET (2026-09-21): a target is its colour
      // plus a depth renderbuffer and its own framebuffer, ~19 MB the pair at 1024 -
      // and 67 sheets (the biomes' 22 subjects x 3 series) held 1.3 GB of the card
      // in targets whose depth nothing read again. The bake draws into the shared
      // pair and BLITS the colour into a plain texture of its own (the mips
      // regenerated on the copy): 10.6 MB a sheet, the depth once.
      if (!BAKE_RT) {
        const mkRT = () => new THREE.WebGLRenderTarget(N, N, {
          minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, generateMipmaps: false });
        BAKE_RT = { rt: mkRT(), rtN: mkRT() };
        BAKE_RT.rt.texture.colorSpace = THREE.SRGBColorSpace;
      }
      const rt = BAKE_RT.rt, rtN = BAKE_RT.rtN;
      const mkSS = srgb => { const t = new THREE.WebGLRenderTarget(N * SS, N * SS, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, generateMipmaps: false }); if (srgb) t.texture.colorSpace = THREE.SRGBColorSpace; return t; };
      const rtS = SS > 1 ? mkSS(true) : rt, rtNS = SS > 1 ? mkSS(false) : rtN;
      const sheetOf = (srgb) => {     // the sheet's own texture: allocated empty, filled by the blit
        const t = new THREE.DataTexture(null, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
        t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true;
        t.flipY = false; t.needsUpdate = true;
        return t;
      };
      const sc = new THREE.Scene();
      const meshes = [];
      if (parts) {
        for (const q of parts) {
          // the tree's own material, albedo switch on (see trees.js U_BAKEALB)
          const m = q.mat.clone();
          m.onBeforeCompile = q.mat.onBeforeCompile;
          m.userData = q.mat.userData;
          m.toneMapped = false;
          meshes.push(new THREE.Mesh(q.geo, m));
        }
      } else {
        // the cone: unlit white, tinted per instance at draw as before
        meshes.push(new THREE.Mesh(srcGeo, new THREE.MeshBasicMaterial({ userData: { progOwner: 'forest / impostor bake / albedo' }, color: 0xffffff, toneMapped: false })));  // pre-ok: the impostor albedo bake (offscreen, not light)
      }
      for (const mm of meshes) sc.add(mm);
      const cam = new THREE.OrthographicCamera(-M, M, M, -M, 0.1, bs.r * 8);
      const ctr = new THREE.Vector3(0, cy, 0);
      const pRT = renderer.getRenderTarget(), pAC = renderer.autoClear;
      const pCol = new THREE.Color(), pA = renderer.getClearAlpha();
      // THE VIEWPORT IS RENDERER STATE, NOT TARGET STATE (2026-09-11): the
      // tile viewport set below is what r128 re-applies to the CANVAS on the
      // next setRenderTarget(null) — the whole game then drew in a 128 px
      // square in the middle of the screen. Save it, put it back.
      const pVP = renderer.getViewport(new THREE.Vector4());
      const pSC = renderer.getScissor(new THREE.Vector4());
      { const gc = renderer.getClearColor(pCol); if (gc && gc !== pCol) pCol.copy(gc); }
      const pTM = renderer.toneMapping;
      renderer.toneMapping = THREE.NoToneMapping;   // once, at the real draw
      // a render target's rectangle is in ITS OWN pixels, and setViewport / setScissor multiply by the canvas's pixel ratio whatever is bound
      // (a display at 125 / 150 % drew every cell that much too large and too far out: trees across cell borders, no cell empty)
      const rtPR = renderer.getPixelRatio();
      // ONE CAMERA BASIS, TWO SHEETS: albedo texel (x,y) and normal texel (x,y)
      // are the same point on the same tree, which is what lets the draw light
      // one with the other. Clear to transparent BLACK and unpremultiply at
      // sample time, so the mip chain is the correct one.
      const drawAll = target => {
        renderer.setRenderTarget(target);
        renderer.autoClear = false;
        renderer.setClearColor(0x000000, 0);
        renderer.clear(true, true, false);
        renderer.setScissorTest(true);
        for (let j = 0; j < IMP_G; j++) for (let i = 0; i < IMP_G; i++) {
          const d = impDir(i, j);
          cam.up.set(0, 1, 0);
          if (Math.abs(d.y) > 0.999) cam.up.set(0, 0, 1);   // pole: same rule as the shader
          cam.position.copy(ctr).addScaledVector(d, bs.r * 4);
          cam.lookAt(ctr);
          cam.updateProjectionMatrix();
          const TS = target === rtS || target === rtNS ? IMP_TILE * SS : IMP_TILE;
          renderer.setViewport(i * TS / rtPR, j * TS / rtPR, TS / rtPR, TS / rtPR);
          renderer.setScissor(i * TS / rtPR, j * TS / rtPR, TS / rtPR, TS / rtPR);
          renderer.clearDepth();
          renderer.render(sc, cam);
        }
        renderer.setScissorTest(false);
      };
      // the 2x target into the sheet's: one bilinear tap at each texel's corner is the box of its four
      const reduce = (from, to) => { if (from === to) return; renderer.setRenderTarget(to); renderer.setViewport(0, 0, N / rtPR, N / rtPR); renderer.clear(true, true, false); const R_ = bakeReduce(); R_.q.material.uniforms.uSrc.value = from.texture; renderer.render(R_.sc, R_.cam); };
      const BAKE = (typeof TREE_LEAF !== 'undefined' && TREE_LEAF.bake) || { value: 0 };
      uNoBand.value = 1;                     // the bake sees every rung whole
      BAKE.value = 1;                        // pass 1: albedo + coverage
      drawAll(rtS);
      BAKE.value = 0;
      reduce(rtS, rt);
      // THE SHEET IS READ BACK BEFORE IT IS TRUSTED (B1, 2026-09-20). Every
      // fault of this bake has presented as "the impostor is wrong" with
      // nothing on the screen to say which (TREE-IMPORT.md section 6), and
      // the last one - a bake run before its maps had decoded - shipped black
      // skeletons for five days because nothing read the target. One
      // readback per sheet, at boot, under the roll-out screen: the drawn
      // fraction and the mean byte of the drawn texels, kept on the atlas
      // (`check`, WORLD.treeAtlases / tools/imp_audit.js) and shouted when
      // the sheet is empty (< 0.5 % drawn) or black (mean byte < 8).
      // G680: READ BACK WITHOUT WAITING. The synchronous readPixels waited for the GPU to finish everything queued
      // before it - 1.1 s of the Jolene roll-out's 1.4 s bake task (the uploads and links in flight). The async
      // readback (a pixel buffer and a fence, three r186) is queued at the same point in the command stream, so it
      // reads this sheet whatever is drawn into the shared target after it; the verdict lands a few frames later
      // BAKE-RETRY (hotfix 39) + WS-171 HOLD (the user 3 Dec: 'never those polygonal trees, ever'): a first visit under load reads
      // back an EMPTY or BLACK sheet (the GPU busy with the world's compiles and uploads). The layer is HIDDEN from its copy until
      // the verdict says good (IMPA.H, imp_hold.js); a bad sheet stays hidden and is baked AGAIN into the same layer on a later
      // quiet moment - up to 4 tries, 2 / 4 / 8 / 16 s apart - and after the last it stays hidden, never black
      // (window.FLYDIY_BAKE_RETRY = false: no retry, still hidden)
      let verdict, verdictDue = false;
      const judge = l => IMPA.H.verdict(l, verdict, tries || 0, n => { try { bakeImpostorAtlasNow(src, tag, l, n); } catch (e) { console.warn('impostor bake retry:', e && e.message); } });
      const shout = c => { if (c) c.floor = IMPA.H.floorOf(tag);   // the per-series EMPTY floor (imp_hold.js: a snag / dead_* sheet is thin)
        atlas.check = c; verdict = c || null; if (c && IMPA.H.bad(c))
        console.error('impostor bake: ' + (tag ? tag.key + ' ' + tag.series : 'cone') + ' sheet ' +
          (IMPA.H.empty(c) ? 'EMPTY' : IMPA.H.full && IMPA.H.full(c) ? 'FULL' : 'BLACK') + ' (drawn ' + (c.cover * 100).toFixed(2) + ' %, mean byte ' + c.mean.toFixed(1) + ')' + (tries ? ' - retry ' + tries : ''));
        if (atlas.layer >= 0) judge(atlas.layer);
        if (verdictDue) logVerdict(c); };
      let tRead0 = 0;
      const logVerdict = c => {
        const v = !c ? 'UNJUDGED' : IMPA.H.bad(c) ? (IMPA.H.empty(c) ? 'EMPTY' : IMPA.H.full && IMPA.H.full(c) ? 'FULL' : 'BLACK') : 'GOOD';
        BAKE_EV.judged++;
        bakeEvent('impostor sheet L' + atlas.layer + ' ' + (tag ? tag.key + ' ' + tag.series : 'cone') + ' ' + v +
          (c ? ' cover ' + (c.cover * 100).toFixed(3) + ' % mean ' + c.mean.toFixed(1) : '') +
          ' bake ' + (atlas.bakeMs != null ? atlas.bakeMs.toFixed(1) : '?') + ' ms read ' + (bakeNow() - tRead0).toFixed(1) + ' ms try ' + (tries || 0));
        if (--BAKE_EV.inFlight <= 0) {
          BAKE_EV.inFlight = 0; const st = IMPA.H.stat();
          bakeEvent('impostor atlas settled #' + (++BAKE_EV.seq) + ': ' + IMPA.sheets + ' layers (of ' + IMPA.cap + ' held, ' + IMPA.used + ' series, ' + (IMP_G * IMP_TILE) + ' px), ' + BAKE_EV.judged + ' sheets judged, bake ' +
            BAKE_EV.bakeMs.toFixed(0) + ' ms in all, ' + st.retries + ' retries, ' + st.held + ' held, ' + st.gaveUp + ' given up');
        }
      };
      atlas.check = null;
      if (typeof renderer.readRenderTargetPixelsAsync === 'function' && renderer.capabilities && renderer.capabilities.isWebGL2 !== false) {
        verdictDue = true; BAKE_EV.inFlight++; tRead0 = bakeNow();
        sheetCheckAsync(rt, N).then(shout, e => { console.warn('impostor bake: read-back failed (' + (e && e.message) + '), the sheet shown unjudged'); shout(null); });
      } else if (typeof renderer.readRenderTargetPixels === 'function') shout(sheetCheck(rt, N));   // the headless stub (GATE WORLDRENDER) has no readback
      // the layer known (below): held till the verdict lands, judged now if it already has (the sync read-back), shown if none is due
      const holdOrJudge = l => { if (verdict !== undefined) judge(l); else if (verdictDue) IMPA.H.pending(l); else IMPA.H.verdict(l, null, 0); };
      const swap = [];                       // pass 2: the tree's own normals
      for (const mm of meshes) { swap.push([mm, mm.material]); mm.material = normalMatFor(mm.material); }
      drawAll(rtNS);
      reduce(rtNS, rtN);
      if (SS > 1) { rtS.dispose(); rtNS.dispose(); }
      for (const [mm, m] of swap) mm.material = m;
      uNoBand.value = 0;
      renderer.toneMapping = pTM;
      renderer.setViewport(pVP);
      renderer.setScissor(pSC);
      renderer.setRenderTarget(pRT);
      renderer.autoClear = pAC;
      renderer.setClearColor(pCol, pA);
      // THE SHEET'S LAYER (PERF 2026-09-23 - see IMPA): the two targets copied into the arrays at
      // `layer`; atlas.tex / atlas.nrm name the arrays (a truthy "this atlas is drawable" for the
      // callers that asked it of the sheet), the materials read them through IMPA.U
      const layer = intoLayer >= 0 ? intoLayer : IMPA.take();
      if (layer < 0) { atlas.refused = true; return atlas; }
      if (IMPA.stub) { atlas.layer = layer; atlas.tex = atlas.nrm = new THREE.DataTexture(null, 1, 1); holdOrJudge(layer); return atlas; }   // headless: the loop ran, there is nothing to copy
      const sheet = IMPA.sheetOf(layer), at0 = new THREE.Vector3(0, 0, sheet);
      renderer.copyTextureToTexture(rt.texture, IMPA.col, null, at0);
      renderer.copyTextureToTexture(rtN.texture, IMPA.nrm, null, at0);
      IMPA.dirtyMips = true;
      atlas.layer = layer; atlas.tex = IMPA.col; atlas.nrm = IMPA.nrm;
      atlas.bakeMs = bakeNow() - tBake0; BAKE_EV.bakeMs += atlas.bakeMs;   // the flight log's bake time (the verdict's event)
      holdOrJudge(layer);   // WS-171: hidden till its read-back says good
      // readable by the inspector and the audit: the layer copied back into the shared
      // target and read (readRenderTargetPixels needs a framebuffer; the array has none)
      atlas.N = N;
      atlas.read = (px, which) => { const T = which === 'nrm' ? IMPA.nrm : IMPA.col, R = which === 'nrm' ? rtN : rt;
        renderer.copyTextureToTexture(T, R.texture, new THREE.Box3(new THREE.Vector3(0, 0, sheet), new THREE.Vector3(N, N, sheet + 1)), null);
        renderer.readRenderTargetPixels(R, 0, 0, N, N, px); return px; };
      return atlas;
    }
    // G3184 (CARD-MATCH, the one source; the user 13 Oct: "we also need a mechanism to keep them in sync"): A STAND CARD
    // COMPOSED FROM ITS SPECIES' OWN SHEETS. The card was a block of 16 trees' L1 geometry baked as one picture - measured
    // 0.26x its species' sheets (cardmatch_probe, 13 Oct), and once levelled, bluer and answering a tint differently (its
    // baked normals are the block's, not the trees'). Here each tree of the block is drawn as ITS IMPOSTOR into the card's
    // tiles: a quad facing the tile's own direction (the bake camera's, impDir), its species' rungs sheet sampled with the
    // draw's three-tap octahedral lookup at level 0 - the albedo pass writes the species' texel (x its sheet's level,
    // G2591), the normal pass the species' normal texel and leaf flag, both un-premultiplied by the albedo's coverage as the
    // draw does. The card's texels ARE its species' texels: the same albedo, the same normals, so the same answer to the sun,
    // the sky and every tint. entries: [{ x, z, s, key }] (the block's trees, metres, scale, 'collection|subject');
    // null while a species' rungs sheet is not baked yet (the caller tries again)
    let CARD_MAT = null;
    const cardMat = () => CARD_MAT || (CARD_MAT = new THREE.ShaderMaterial({ userData: { progOwner: 'forest / canopy cover / tree cards' },
      uniforms: { uCol: IMPA.U.col, uNrm: IMPA.U.nrm, uDir: { value: new THREE.Vector3(0, 1, 0) }, uG: { value: IMP_G }, uTile: { value: IMP_TILE }, uPass: { value: 0 } },
      vertexShader: [
        'attribute vec3 aPos;', 'attribute float aS, aL, aCy, aDiam, aLev, aYaw;', 'uniform vec3 uDir;',
        'varying vec2 vUvI;', 'flat varying float vL, vLev;', 'flat varying vec2 vY;', 'flat varying vec3 vDir;',
        'void main() {',
        '  vec3 ctr = aPos + vec3(0.0, aCy * aS, 0.0);',
        // WS-897: each tree of the block at its own yaw (stand_cards' makeRotationY): the tile's direction in the tree's frame, the quad back out
        '  vY = vec2(cos(aYaw), -sin(aYaw)); vec3 impAx = vec3(vY.x, 0.0, vY.y), impAz = vec3(-vY.y, 0.0, vY.x);',
        '  vec3 dL = vec3(dot(impAx, uDir), uDir.y, dot(impAz, uDir)); vDir = dL;',
        '  vec3 upRef = abs(dL.y) > 0.999 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);',
        '  vec3 rgt = normalize(cross(upRef, dL)), upv = cross(dL, rgt);',
        '  vec3 off = (rgt * position.x + upv * position.y) * (aDiam * aS);',
        '  vec3 wp = ctr + impAx * off.x + vec3(0.0, off.y, 0.0) + impAz * off.z;',
        '  vUvI = uv; vL = aL; vLev = aLev;',
        '  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);',
        '}'].join('\n'),
      fragmentShader: [
        'uniform highp sampler2DArray uCol, uNrm;', 'uniform vec3 uDir;', 'uniform float uG, uTile, uPass;',
        'varying vec2 vUvI;', 'flat varying float vL, vLev;', 'flat varying vec2 vY;', 'flat varying vec3 vDir;',
        'void main() {',
        '  vec3 dI = vDir;',
        '  vec2 pp = vec2(dI.x, dI.z) / (abs(dI.x) + abs(dI.z) + max(dI.y, 0.0) + 1e-5);',
        '  vec2 oc = clamp(vec2(pp.x + pp.y, pp.x - pp.y), -1.0, 1.0);',
        '  vec2 gp = (oc * 0.5 + 0.5) * (uG - 1.0);',
        '  vec2 g0 = min(floor(gp), uG - 2.0);',
        '  vec2 gf = gp - g0;',
        '  vec2 cB = vec2(1.0, 0.0), cC = vec2(0.0, 1.0), cA; vec3 wB;',
        '  if (gf.x + gf.y < 1.0) { cA = vec2(0.0); wB = vec3(1.0 - gf.x - gf.y, gf.x, gf.y); }',
        '  else { cA = vec2(1.0); wB = vec3(gf.x + gf.y - 1.0, 1.0 - gf.y, 1.0 - gf.x); }',
        '  vec2 qv = (vUvI * (1.0 - 2.0 / uTile) + 1.0 / uTile) / uG;',
        '  vec2 uvA = (g0 + cA) / uG + qv, uvB = (g0 + cB) / uG + qv, uvC = (g0 + cC) / uG + qv;',
        '  vec4 t0 = textureLod(uCol, vec3(uvA, vL), 0.0), t1 = textureLod(uCol, vec3(uvB, vL), 0.0), t2 = textureLod(uCol, vec3(uvC, vL), 0.0);',
        '  float aSol = max(max(t0.a, t1.a), t2.a);',
        '  if (aSol < 0.5) discard;',
        '  vec4 tc = t0 * wB.x + t1 * wB.y + t2 * wB.z; float cov = max(tc.a, 1e-4);',
        '  if (uPass < 0.5) { gl_FragColor = vec4(clamp(tc.rgb / cov * vLev, 0.0, 1.0), 1.0); }',
        '  else { vec4 n0 = textureLod(uNrm, vec3(uvA, vL), 0.0), n1 = textureLod(uNrm, vec3(uvB, vL), 0.0), n2 = textureLod(uNrm, vec3(uvC, vL), 0.0);',
        '         vec4 nc = n0 * wB.x + n1 * wB.y + n2 * wB.z; vec3 nn = clamp(nc.rgb / cov, 0.0, 1.0) * 2.0 - 1.0;',
        '         nn = vec3(vY.x * nn.x - vY.y * nn.z, nn.y, vY.y * nn.x + vY.x * nn.z);',   // (WS-897: the tree's normal turned with it, into the card's frame)
        '         gl_FragColor = vec4(nn * 0.5 + 0.5, clamp(nc.a / cov, 0.0, 1.0)); }',
        '  #include <colorspace_fragment>',
        '}'].join('\n'),
      side: THREE.DoubleSide, depthTest: true, depthWrite: true, toneMapped: false }));
    function composeCardAtlas(entries, tag) {
      if (!canBake || IMPA.stub || !IMPA.col || !THREE.InstancedBufferGeometry || !entries || !entries.length) return null;
      const sheets = new Map(); for (const a of ATLAS.values()) if (a.series === 'rungs' && a.key && a.layer >= 0) sheets.set(a.key, a);
      const E = []; for (const e of entries) { const a = sheets.get(e.key); if (!a || IMPA.H.held(a.layer)) return null; E.push({ e, a }); }   // a species' sheet not baked yet, or held (WS-171: not good yet)
      // the card's sphere: every quad's (its centre height, its half diagonal), about the block's middle
      let y0 = Infinity, y1 = -Infinity; for (const { e, a } of E) { const cy = a.cy * e.s, h = a.diam * e.s / 2; y0 = Math.min(y0, cy - h); y1 = Math.max(y1, cy + h); }
      const cy = (y0 + y1) / 2; let R = 0;
      for (const { e, a } of E) R = Math.max(R, Math.hypot(e.x, a.cy * e.s - cy, e.z) + a.diam * e.s * Math.SQRT1_2);
      const M = R * 1.04, N = IMP_G * IMP_TILE, atlas = { cy, diam: 2 * M, tex: null, nrm: null, composed: true };
      if (tag) { atlas.key = tag.key; atlas.series = tag.series; }
      if (!BAKE_RT) return null;   // (the trees' own bakes made them: a card comes after its species)
      const rt = BAKE_RT.rt, rtN = BAKE_RT.rtN;
      const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1);
      g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
      const n = E.length, P3 = new Float32Array(n * 3), S1 = new Float32Array(n), L1 = new Float32Array(n), C1 = new Float32Array(n), D1 = new Float32Array(n), V1 = new Float32Array(n), Y1 = new Float32Array(n);
      E.forEach(({ e, a }, i) => { P3[i * 3] = e.x; P3[i * 3 + 1] = 0; P3[i * 3 + 2] = e.z; S1[i] = e.s; L1[i] = IMPA.sheetOf(a.layer); C1[i] = a.cy; D1[i] = a.diam; V1[i] = impLevelOf(a.key + '|rungs');
                                   Y1[i] = IMPYAW_OLD ? 0 : (+e.yaw || 0); });   // (WS-897: the tree's own yaw; an entry without one stands unturned)
      g.setAttribute('aYaw', new THREE.InstancedBufferAttribute(Y1, 1));
      g.setAttribute('aPos', new THREE.InstancedBufferAttribute(P3, 3)); g.setAttribute('aS', new THREE.InstancedBufferAttribute(S1, 1));
      g.setAttribute('aL', new THREE.InstancedBufferAttribute(L1, 1)); g.setAttribute('aCy', new THREE.InstancedBufferAttribute(C1, 1));
      g.setAttribute('aDiam', new THREE.InstancedBufferAttribute(D1, 1)); g.setAttribute('aLev', new THREE.InstancedBufferAttribute(V1, 1));
      g.instanceCount = n;
      const mat = cardMat(), mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false;
      const sc = new THREE.Scene(); sc.add(mesh);
      if (IMPA.dirtyMips) IMPA.frame();   // the species' layers settled before they are read
      const cam = new THREE.OrthographicCamera(-M, M, M, -M, 0.1, R * 8), ctr = new THREE.Vector3(0, cy, 0);
      const pRT = renderer.getRenderTarget(), pAC = renderer.autoClear, pCol = new THREE.Color(), pA = renderer.getClearAlpha();
      const pVP = renderer.getViewport(new THREE.Vector4()), pSC = renderer.getScissor(new THREE.Vector4());
      { const gc = renderer.getClearColor(pCol); if (gc && gc !== pCol) pCol.copy(gc); }
      const pTM = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping;
      const rtPR = renderer.getPixelRatio();   // (as the tree sheets: the rectangle in the target's own pixels)
      const drawAll = (target, pass) => {
        mat.uniforms.uPass.value = pass;
        renderer.setRenderTarget(target); renderer.autoClear = false; renderer.setClearColor(0x000000, 0); renderer.clear(true, true, false);
        renderer.setScissorTest(true);
        for (let j = 0; j < IMP_G; j++) for (let i = 0; i < IMP_G; i++) {
          const d = impDir(i, j);
          mat.uniforms.uDir.value.copy(d);
          cam.up.set(0, 1, 0); if (Math.abs(d.y) > 0.999) cam.up.set(0, 0, 1);
          cam.position.copy(ctr).addScaledVector(d, R * 4); cam.lookAt(ctr); cam.updateProjectionMatrix();
          renderer.setViewport(i * IMP_TILE / rtPR, j * IMP_TILE / rtPR, IMP_TILE / rtPR, IMP_TILE / rtPR); renderer.setScissor(i * IMP_TILE / rtPR, j * IMP_TILE / rtPR, IMP_TILE / rtPR, IMP_TILE / rtPR);
          renderer.clearDepth(); renderer.render(sc, cam);
        }
        renderer.setScissorTest(false);
      };
      drawAll(rt, 0); drawAll(rtN, 1);
      renderer.toneMapping = pTM; renderer.setViewport(pVP); renderer.setScissor(pSC); renderer.setRenderTarget(pRT); renderer.autoClear = pAC; renderer.setClearColor(pCol, pA);
      g.dispose();
      const layer = IMPA.take(); if (layer < 0) { atlas.refused = true; return atlas; }
      const sheet = IMPA.sheetOf(layer), at0 = new THREE.Vector3(0, 0, sheet);
      renderer.copyTextureToTexture(rt.texture, IMPA.col, null, at0); renderer.copyTextureToTexture(rtN.texture, IMPA.nrm, null, at0);
      IMPA.dirtyMips = true;
      atlas.layer = layer; atlas.tex = IMPA.col; atlas.nrm = IMPA.nrm; atlas.N = N;
      atlas.read = (px, which) => { const T = which === 'nrm' ? IMPA.nrm : IMPA.col, R2 = which === 'nrm' ? rtN : rt;
        renderer.copyTextureToTexture(T, R2.texture, new THREE.Box3(new THREE.Vector3(0, 0, sheet), new THREE.Vector3(N, N, sheet + 1)), null);
        renderer.readRenderTargetPixels(R2, 0, 0, N, N, px); return px; };
      ATLAS.set('card:' + (tag ? tag.key : n), atlas);   // the audit's and sheetMean's list (WORLD.treeAtlases)
      return atlas;
    }
    // One quad geometry per CHUNK SIZE (the cull sphere lives on the geometry —
    // see chunkBounds), one material per source shape.
    const impQuad = half => { const g = new THREE.PlaneGeometry(1, 1); chunkBounds(g, half); return g; };
    // THE MERGED CHUNK MESH (PERF 2026-09-23 - see IMPA): the quad's buffers shared, a per-instance
    // layer of its own; the materials made once the arrays exist (a material made before them has no
    // shader and would draw white cards)
    let IMPM_ = null;
    const IMPM = () => {
      if (IMPM_) return IMPM_;
      if (canBake) IMPA.grow(Math.max(1, IMPA.sheets));
      // the shadow and far-cascade materials only where there are arrays to read (headless: none - GATE WORLDRENDER)
      const far = IMPA.col ? impostorDepth(null, 0, true, 6, true) : null;
      if (far) (far.userData = far.userData || {}).cover = impostorDepth(null, 0, 'cover', 6, true);
      return (IMPM_ = { fill: impostorMat(null, FAR_FILL, 0, null, 6, null, null, true), fillThin: impostorMat(null, FAR_FILL, 0, null, 6, uThin, null, true),
                        wood: impostorMat(null, FAR_WOOD, 0, null, 6, null, null, true), depth: IMPA.col ? impostorDepth(null, 0, false, 6, true) : null, far });
    };
    const impMerged = (geo, mat, n) => {
      const g2 = new THREE.BufferGeometry(); g2.index = geo.index; for (const k in geo.attributes) g2.setAttribute(k, geo.attributes[k]);
      g2.setAttribute('aLayer', new THREE.InstancedBufferAttribute(new Float32Array(n), 1));
      g2.boundingSphere = geo.boundingSphere; g2.userData = geo.userData;   // the chunk ball (GATE WORLDRENDER reads it); the mesh carries its own below
      if (geo.tag !== undefined) g2.tag = geo.tag;                          // (the headless stub's own label for the quad)
      const mi = new THREE.InstancedMesh(g2, mat, n);
      mi.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3);
      const IM = IMPM(); if (IM.depth) { mi.castShadow = true; mi.customDepthMaterial = IM.depth; }
      mi.userData.merged = true;
      mi.renderOrder = -1;   // OCCLUDERS FIRST (PERF 2026-09-23 - see ORDER_NOTE)
      if (mi.addEventListener) mi.addEventListener('dispose', () => g2.dispose());   // its own layer buffer (the quad's shared buffers re-upload on demand)
      return mi;
    };
    const layerOf = m => (m && m.userData && m.userData.atlas && m.userData.atlas.layer >= 0) ? m.userData.atlas.layer : -1;
    // THE ALPHA CURVE, the bench's (tools/_trees.html impostorMaterial): the
    // three taps' alpha is centred on a CUT and steepened by a GAIN, with
    // `solid` mixing toward the max of the three taps so a leaf texel only
    // one view carries is not drawn solid. The cut rides on the SERIES: a
    // snag's branch is one texel wide and arrives at 0.2-0.3, and a cut of
    // 0.40 shredded it into dots (the bench's W0a.3); the stand's crown is
    // sparser than the specimen's and wants a lower cut too. Then a 0.01
    // floor on the hard test and alpha-to-coverage, as on the leaves.
    const IMP_CUT = [0.40, 0.15, 0.10];      // rungs, stand, snag
    // the alpha gain rides on the COLLECTION now (`place.impa`, 6 or 6.5 in
    // the tuning); uIGainK is the panel's dial over all of them
    // IMP-SPEC (the user 26 Dec: the impostors' rim light "is the same thing" as the grass's shine into a low sun): live dials, the card's specular
    // (direct and environment) x uISpec and its leaf wrap / sun-through-leaf x uIWrapK; 1 = as before. TREE_LOD.impSpec / impWrapK
    const uISpec = { value: 0.21 }, uIWrapK = { value: 1 }, uITone = { value: new THREE.Vector4(1.08, 0, 1, 0) };   // (the user's look, PLANT-DESK 26 Dec 21:31: trees.js THE USER'S LOOK)   // (PLANT-DESK tone: x brightness, warmth, saturation; 1 0 1 = as before)
    // WS-903 (the user via A0 31 Dec: the impostors "all look fluffier than their 3D counterpart"): THE 3 VIEW TAPS BLENDED, NOT THEIR UNION.
    // uISolid 1 drew the max of the three views' alpha - holes close and the outline grows; 0 draws their blend. Counted 31 Dec on the wood
    // across the lake (1001 trees at 150-400 m) and at 30 m: 2-3 % less outline, every card then within 105 % of the 3D rung it replaces
    // (L1; Gamer, 8 samples). ?impsolid= sets it for the A / B (1 = before); TREE_LOD.imp().solid reads it back
    const IMP_SOLID_Q = (() => { try { const m = /[?&]impsolid=([0-9.]+)/.exec(location.search || ''); return m && isFinite(+m[1]) ? Math.max(0, Math.min(1, +m[1])) : 0; } catch (e) { return 0; } })();
    const uIGainK = { value: 1 }, uISolid = { value: IMP_SOLID_Q }, uIFar = { value: L1_OFF ? 0 : IMPK.far }, uISoft = { value: 0 };
    TREE_SOFT_U = uISoft;
    const uSoftT0 = { value: new THREE.Vector4(150, 600, 5, 4) };   // (LOOK-1: only when trees.js is absent - its TREE_SOFT is the dial)
    const impaOf = key => { const e = (typeof treeList === 'function') && treeList().find(x => x.key === key);
                            return (e && e.col.place && e.col.place.impa) || 6; };
    // THE IMPOSTOR CASTS ITS OWN SILHOUETTE (W0c.18, the bench's W0a.4). The
    // stock depth pass would draw the eye-facing quad edge-on to the light
    // and sample the whole sheet - a solid slab per tree - which is why the
    // tier never cast. This depth material lays the quad out facing the SUN
    // instead and folds the sun's direction into the atlas, so the shadow is
    // the tree's real silhouette from the sun's side, with the same alpha
    // curve the draw uses. Only matters inside the shadow reach, i.e. when
    // the bands are pulled in; then the far stand has shade under it too.
    const IMP_FOLD_GLSL = [
      'vec3 dI = vImpDir;',
      'vec2 pp = vec2(dI.x, dI.z) / (abs(dI.x) + abs(dI.z) + max(dI.y, 0.0) + 1e-5);',
      'vec2 oc = clamp(vec2(pp.x + pp.y, pp.x - pp.y), -1.0, 1.0);',
      'vec2 gp = (oc * 0.5 + 0.5) * (uG - 1.0);',
      'vec2 g0 = min(floor(gp), uG - 2.0);',
      'vec2 gf = gp - g0;',
      'vec2 cB = vec2(1.0, 0.0), cC = vec2(0.0, 1.0), cA; vec3 wB;',
      'if (gf.x + gf.y < 1.0) { cA = vec2(0.0); wB = vec3(1.0 - gf.x - gf.y, gf.x, gf.y); }',
      'else { cA = vec2(1.0); wB = vec3(gf.x + gf.y - 1.0, 1.0 - gf.y, 1.0 - gf.x); }',
      'vec2 qv = (vUvI * (1.0 - 2.0 / uTile) + 1.0 / uTile) / uG;',
      'vec2 uvA = (g0 + cA) / uG + qv, uvB = (g0 + cB) / uG + qv, uvC = (g0 + cC) / uG + qv;',
      'vec4 t0 = texture(uImpC, vec3(uvA, vImpL)), t1 = texture(uImpC, vec3(uvB, vImpL)), t2 = texture(uImpC, vec3(uvC, vImpL));',
      'float aMix = dot(wB, vec3(t0.a, t1.a, t2.a)), aSol = max(max(t0.a, t1.a), t2.a);',
      'diffuseColor.a = clamp((mix(aMix, aSol, uISolid) - uICut) * uIGain * uIGainK + 0.5, 0.0, 1.0);',
    ].join('\n');
    const U_FARR = { value: 1e7 };            // the far pass: no reach limit
    function impostorDepth(atlas, si, farPass, gain, inst) {   // inst: the merged chunk mesh's (IMP_INST: the layer per instance)
      if (TSL_ON) return null;   // W0.5b: MeshDepthMaterial is refused by the node renderer; its default depth casts until the port
      const d = new THREE.MeshDepthMaterial({ userData: { progOwner: 'forest / impostors / shadow depth' }, depthPacking: THREE.RGBADepthPacking, alphaTest: 0.5, side: THREE.DoubleSide });
      if (inst ? !IMPA.col : !atlas.tex) return d;
      const cover = farPass === 'cover';
      // THREE VARIANTS, THREE PROGRAMS. r128 keys its program cache on
      // onBeforeCompile.toString() plus the material's parameters; the three
      // variants' hooks are the same text and differ only in a closure
      // variable, so the cover material was handed the far material's
      // program - packed depth where the canopy map wanted a white mask -
      // and the floor sampled noise. The key names the variant.
      d.customProgramCacheKey = () => 'impDepth:' + (cover ? 'cover' : (farPass ? 'far' : 'near')) + (inst ? ':inst' : ':one');
      d.onBeforeCompile = sh => {
        sh.uniforms.uCam = uCam; sh.uniforms.uSunDir = cover ? U_UP : { value: SUN };
        sh.uniforms.uNearB = cover ? U_NONEAR : uNear; sh.uniforms.uFadeW = uFadeW;
        sh.uniforms.uShadowR = farPass ? U_FARR : uShadowR;
        if (!inst) { sh.uniforms.uCy = { value: atlas.cy }; sh.uniforms.uDiam = { value: atlas.diam }; sh.uniforms.uLayer = atlas.layer >= 0 ? IMPA.H.layerU(atlas.layer) : { value: atlas.layer };   // WS-171: the layer's shared uniform (-1 while held)
          sh.uniforms.uIGain = { value: gain || 6 }; sh.uniforms.uICut = { value: IMP_CUT[si || 0] }; }
        else { sh.uniforms.uImpTbl = IMPA.U.tbl; sh.uniforms.uImpMaxD = IMPA.U.maxD; }
        sh.uniforms.uG = { value: IMP_G }; sh.uniforms.uTile = { value: IMP_TILE };
        sh.uniforms.uImpC = IMPA.U.col;
        sh.uniforms.uIGainK = uIGainK; sh.uniforms.uISolid = uISolid;
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nuniform vec3 uCam, uSunDir;\n' +
            'uniform float uNearB, uFadeW, uShadowR;\nvarying vec3 vImpDir;\nvarying vec2 vUvI;\nflat varying float vImpL;\n' +
            (inst ? 'attribute float aLayer;\nuniform highp sampler2D uImpTbl;\nuniform float uImpMaxD;\nflat varying vec2 vImpP;\nfloat uCy, uDiam;\n' : 'uniform float uCy, uDiam, uLayer;\n'))
          .replace('#include <project_vertex>', [
            inst ? 'vec4 impP0 = texelFetch(uImpTbl, ivec2(int(max(aLayer, 0.0) + 0.5), 0), 0); uCy = impP0.x; uDiam = impP0.y; vImpP = impP0.zw; vImpL = aLayer < 0.0 ? aLayer : texelFetch(uImpTbl, ivec2(int(aLayer + 0.5), 2), 0).z; if (!(impP0.z >= 1.0 && impP0.z <= 50.0) || !(impP0.w >= 0.05 && impP0.w <= 1.0) || !(impP0.y >= 0.0) || !(abs(impP0.x) < 1e4) || (uImpMaxD > 0.0 && impP0.y > uImpMaxD)) vImpL = -1.0;' : 'vImpL = uLayer;',   // (WS-850 ROW-GUARD: the same guard at the silhouette pass's read, below)   // row 2 .z: the row's sheet (IMP-SHARE)
            'vec3 iPos = instanceMatrix[3].xyz;',
            'float sX = length(instanceMatrix[0].xyz), sY = length(instanceMatrix[1].xyz);',
            'vec3 ctr = iPos + vec3(0.0, uCy * sY, 0.0);',
            // the eye's distance, for the same inner collapse as the draw
            'float dCam = length((uCam - modelMatrix[3].xyz) - ctr);',
            // the quad faces the SUN, and the fold reads the sun's view
            // (WS-897: in the tree's own frame - the sheet is - and the quad back out by the yaw)
            impYawGlsl(),
            'vec3 Lw = normalize(uSunDir), L = vec3(dot(impAx, Lw), Lw.y, dot(impAz, Lw));',
            'vImpDir = normalize(vec3(L.x / sX, L.y / sY, L.z / sX));',
            'vec3 upRef = abs(vImpDir.y) > 0.999 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);',
            'vec3 rgt = normalize(cross(upRef, vImpDir));',
            'vec3 upv = cross(vImpDir, rgt);',
            'vec3 off = (rgt * position.x + upv * position.y) * uDiam;',
            'vec3 wp = ctr + impAx * (off.x * sX) + vec3(0.0, off.y * sY, 0.0) + impAz * (off.z * sX);',
            'vUvI = uv;',
            'vec4 mvPosition = modelViewMatrix * vec4(wp, 1.0);',
            'gl_Position = projectionMatrix * mvPosition;',
            'if (dCam < uNearB || dCam > uShadowR * 1.6 || vImpL < 0.0) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);',
          ].join('\n'));
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform highp sampler2DArray uImpC;\n' +
            'uniform float uG, uTile, uIGainK, uISolid;\nvarying vec3 vImpDir;\nvarying vec2 vUvI;\nflat varying float vImpL;\n' +
            (inst ? 'flat varying vec2 vImpP;\nfloat uIGain, uICut;\n' : 'uniform float uIGain, uICut;\n'))
          .replace('#include <map_fragment>', (inst ? 'uIGain = vImpP.x; uICut = max(vImpP.y, 0.1);\n' : '') + IMP_FOLD_GLSL);
        // the canopy map is a mask: white where the crown is, after the cut
        if (cover) sh.fragmentShader = sh.fragmentShader.replace('packDepthToRGBA( fragCoordZ )', 'vec4( 1.0 )');
      };
      return d;
    }
    // the tint uniforms of the series' own material: the leaf part's where
    // there is one, the bark's for the snag - shared by reference. `bark`: the
    // series has NO leaf part (every snag series, dead_conifer, dead_deciduous) -
    // its sheet is lit as the bark geometry is (G1975, impostorMat)
    const tintUniformsOf = parts => {
      const leaf = parts.find(q => q.mat.userData && q.mat.userData.uLeaf && q.mat.userData.uLeaf.value > 0.5);
      const src = (leaf || parts[0] || {}).mat;
      const u = src && src.userData;
      // G2590: and the BARK part's light - a leafy sheet's trunk texels take it, not the leaf's (impostorMat)
      const bk = parts.find(q => q.mat.userData && q.mat.userData.uLeaf && !(q.mat.userData.uLeaf.value > 0.5) && q.mat.userData.uLight);
      return (u && u.uHue) ? { uHue: u.uHue, uSat: u.uSat, uLight: u.uLight, bark: !leaf, uLightB: (bk ? bk.mat.userData.uLight : u.uLight) } : null;
    };
    function impostorMat(atlas, far, si, tintU, gain, thinU, nearU, inst, rdy) {   // nearU: the stand cards' own inner edge (the ring's edge), else the tree's; inst: the merged chunk mesh's (IMP_INST); rdy: the fill's readiness grid (G2930, the stand cards')
      // AN IMPOSTOR IS AN ORDINARY SURFACE WITH A BAKED NORMAL. Standard at
      // roughness 1, `normal` replaced from the second sheet: that single
      // substitution buys the whole rig - sun, hemisphere, environment, and the
      // leaf wrap and translucency through trees.js's own terms.
      // NO `vertexColors`. The per-instance tint rides on USE_INSTANCING_COLOR,
      // which r128 defines from the mesh's instanceColor alone; `vertexColors`
      // would ALSO define USE_COLOR, and multiply vColor by a `color`
      // attribute the quad does not carry - an unbound attribute reads
      // (0,0,0), and every impostor drew black under a healthy atlas. The old
      // photograph impostor was a ShaderMaterial and never met this.
      // (no `map`: the sheet is a LAYER of IMPA's arrays, sampled below - PERF 2026-09-23)
      const m = new THREE.MeshStandardMaterial({ userData: { progOwner: 'forest / impostors / cards' },
        alphaTest: 0.01, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 1, metalness: 0 });
      (m.userData = m.userData || {}).atlas = atlas;
      if (!inst && atlas && atlas.layer >= 0) IMPA.set(atlas.layer, atlas.cy, atlas.diam, gain || 6, IMP_CUT[si || 0], tintU, atlas.key ? atlas.key + '|' + atlas.series : null);   // the layer's own numbers, for the merged meshes
      if (inst ? !IMPA.col : !atlas.tex) { if (!inst && atlas.refused) m.visible = false; return m; }   // headless: no GL, no atlas, no shader; a refused bake draws nothing
      m.customProgramCacheKey = () => 'imp:' + (inst ? 'inst' : 'one') + (rdy ? ':rdy' : '');   // three texts, three programs (three keys the cache on the hook's source)
      const LEAF = (typeof TREE_LEAF !== 'undefined' && TREE_LEAF.uniforms) ? TREE_LEAF : null;
      // the one sway law (trees.js SWAY_DECL: uWind, treeSwayPh, treeSway); without trees.js a card does not lean
      const SWAY_GLSL = (LEAF && LEAF.swayGlsl) || 'uniform vec4 uWind;\nvec2 treeSway(vec2 footW, float hW) { return vec2(0.0); }';
      m.onBeforeCompile = sh => {
        sh.uniforms.uCam = uCam;
        if (typeof ATMO !== 'undefined') ATMO.inject(sh);   // S4: the aerial-perspective sampler (a hook of its own loses the prototype's)
        sh.uniforms.uNearB = nearU || uNear;
        sh.uniforms.uFarB = { value: far };
        sh.uniforms.uFadeB = { value: FAR_FADE };
        sh.uniforms.uFadeW = uFadeW;
        sh.uniforms.uThin = thinU || U_NOTHIN;
        if (rdy) { sh.uniforms.uRdy = rdy.tex; sh.uniforms.uRdyG = rdy.g; }
        if (!inst) {
          sh.uniforms.uCy = { value: atlas.cy };
          sh.uniforms.uDiam = { value: atlas.diam };
          sh.uniforms.uLayer = atlas.layer >= 0 ? IMPA.H.layerU(atlas.layer) : { value: atlas.layer };   // WS-171: the layer's shared uniform (-1 while held)
          sh.uniforms.uIGain = { value: gain || 6 };
          sh.uniforms.uICut = { value: IMP_CUT[si || 0] };
          sh.uniforms.uHue = tintU ? tintU.uHue : { value: 0 };
          sh.uniforms.uSat = tintU ? tintU.uSat : { value: 1 };
          sh.uniforms.uLight = tintU ? tintU.uLight : { value: 1 };
          sh.uniforms.uBark = { value: tintU && tintU.bark ? 1 : 0 };
          sh.uniforms.uLightB = tintU ? (tintU.uLightB || tintU.uLight) : { value: 1 };   // G2590: the bark's light (live)
          sh.uniforms.uLayerK = impLevelU(atlas.key ? atlas.key + '|' + atlas.series : null);   // G2591: the sheet's level
        } else { sh.uniforms.uImpTbl = IMPA.U.tbl; sh.uniforms.uImpMaxD = IMPA.U.maxD; }
        sh.uniforms.uImpC = IMPA.U.col; sh.uniforms.uImpN = IMPA.U.nrm;
        sh.uniforms.uG = { value: IMP_G };
        sh.uniforms.uILit = uILit; sh.uniforms.uIRoot = uIRoot; sh.uniforms.uICrown = uICrown; sh.uniforms.uTrunkOn = uTrunkOn;
        sh.uniforms.uIFar = uIFar; sh.uniforms.uISoft = uISoft; sh.uniforms.uFarOn = FAR.on; sh.uniforms.uFarMap = FAR.map; sh.uniforms.uFarVP = FAR.vp; sh.uniforms.uKeyD = { value: SUN };
        sh.uniforms.uIGainK = uIGainK; sh.uniforms.uISolid = uISolid;
        sh.uniforms.uSoftT = (typeof window !== 'undefined' && window.TREE_SOFT) || uSoftT0;
        sh.uniforms.uTile = { value: IMP_TILE };
        // G1975 (DEADWOOD-BRIGHT, the user: "one of the impostor dead tree renders really too bright, almost
        // white"): the wrap, the translucency and uFlat are the SHEET'S now, not the leaves' for every impostor. A
        // bark-only sheet (uBark, or row 1 .w of the layer table) drew with the leaf wrap and the translucency its
        // own geometry never gets (trees.js: uLeaf 0 on bark) - a snag lit up against the sun - and with the
        // conifer foliage's contrast pivot (below), which pushes every texel brighter than 0.05 further up: a
        // bark sheet sits at 0.01-0.14. It takes IMPK.barkWrap / barkSSS of the leaves' terms and IMPK.barkFlat
        // for its contrast (TREE_LOD.imp). Leafy sheets draw as before.
        // WASHED OUT ON THE LIT SIDE (2026-09-23, the user, over a Jolene shot: "washed out trees over
        // saturated terrain ... more bitty in terms of colours and shadows"). Measured on the card's OWN
        // pixels - a mask built by hiding the impostor meshes for one frame, the sim frozen so the frame is
        // a control (scratch mask.js) - the complaint is a number: the canopy drew at luma 0.1317 with a
        // coefficient of variation of 0.223 over ground that drew DARKER, 0.1212, at cv 0.766. Brighter than
        // the land it stands on and with three and a half times less variation in it.
        //
        // The first suspect was wrong and the measurement said so. The impostor took the GEOMETRY's leaf
        // terms by reference - wrap 0.80, SSS 1.12, both additive - and the theory was that a card, whose
        // baked normal varies slowly, has the whole crown lifted by them at once. It does not: switching the
        // entire block off (uLeaf 0) moved the canopy 0.1317 -> 0.1279, three per cent, against a control of
        // 0.006. wrap x0 and wrap x6 are both indistinguishable from doing nothing. So the terms stay shared
        // with the geometry, where they belong, and the dial that was going to hold them is gone.
        //
        // What moves it is uFlat, the tint's contrast term `mix(vec3(uFlatMean), texel, uFlat)`, which was
        // pinned at 1 here - the texel exactly as baked. Above 1 it expands contrast AWAY FROM uFlatMean,
        // and that pivot is the whole story.
        //
        // THE PIVOT WAS THE GRASS CARD'S, NOT THE SHEET'S, AND IT MADE THE DIAL A CLIFF (G539). uFlatMean
        // is meant to be the map's own mean lightness - cover_ring computes it per material, (mx + mn) / 2.
        // The impostor inherited the literal 0.4 while its sheet's mean albedo MEASURES 0.0154 (read back
        // off the drawn layer, scratch sheet.js). Everything darker than the pivot is driven DOWN, so at
        // flat ~ 1.04 the entire canopy clamps to zero: the swept curve is 0.1344 at flat 1.0, 0.1165 at
        // 1.025, 0.1068 at 1.05, and then pinned at 0.1053 for every value above - 1.15, 1.6, 2.6 are the
        // same frame. G538 shipped 1.35, which is not "more contrast" at all: it is the albedo switched
        // OFF, the card left wearing ambient and fog alone. It read better only because it was darker than
        // the ground, and the user called it a day later - "the trees are now a little too dark".
        //
        // So the pivot goes where the sheet actually lives. At 0.05, flat is a dial again and the whole
        // curve is usable: 1.15 -> 0.1240, 1.3 -> 0.1145, 1.6 -> 0.1068, 2.0 -> 0.1054. The default 1.30
        // is the user's own call, two thirds of G538's darkening and one third of the old brightness
        // (0.1145 against a target of 0.1150), and it lands the card's cv at 0.257 - the SAME trees drawn
        // as real geometry measure 0.254, so the tier now matches its reference by expanding contrast
        // rather than by deleting albedo. TREE_LOD.imp({ flat, mean, vary }); mean 0.4 restores G538.
        // OWED: the pivot should be the SHEET'S OWN mean, computed at bake time per layer - 0.05 is one
        // measured conifer's, and a birch or a deciduous sheet will not share it.
        sh.uniforms.uFlatK = uIFlat; sh.uniforms.uFlatMean = uIFlatMean;   // uFlat, uWrap, uSSS themselves are set per fragment (G1975)
        { const W0 = LEAF ? LEAF.uniforms.uWrap : { value: 0.76 }, S0 = LEAF ? LEAF.uniforms.uSSS : { value: 0.72 };   // (IMP-SPEC: x uIWrapK)
          sh.uniforms.uWrapK = { get value() { return W0.value * uIWrapK.value; } }; sh.uniforms.uSSSK = { get value() { return S0.value * uIWrapK.value; } }; sh.uniforms.uISpec = uISpec; sh.uniforms.uITone = uITone;
          if (/[?&]plantspec=off(&|$)/.test(location.search) && THREE.ShaderChunk.lights_physical_pars_fragment) sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_pars_fragment>',   // (PLANT-NOSPEC: the cards too)
            THREE.ShaderChunk.lights_physical_pars_fragment.replace('reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;', '').replace('reflectedLight.indirectSpecular += indirectSpecular;', '')); }
        sh.uniforms.uBarkW = uBarkW; sh.uniforms.uBarkS = uBarkS; sh.uniforms.uBarkF = uBarkF; sh.uniforms.uBarkSol = uBarkSol; sh.uniforms.uBarkCut = uBarkCut; sh.uniforms.uBarkL = uBarkL;
        sh.uniforms.uLeaf = { value: 1 };
        sh.uniforms.uSSSP = LEAF ? LEAF.uniforms.uSSSP : { value: 3 };
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\n' +
            'uniform vec3 uCam;\nuniform float uNearB, uFarB, uFadeB, uFadeW;\nuniform vec2 uThin;\n' + SWAY_GLSL + '\nuniform vec3 uKeyD;\nvarying vec3 vFarP;\n' +
            'varying vec3 vImpDir;\nvarying float vImpD;\nvarying vec2 vUvI;\nflat varying float vImpL;\nvarying float vImpH; varying vec2 vImpR;\nflat varying vec2 vImpY;\n' +
            (rdy ? 'uniform highp sampler2D uRdy;\nuniform vec4 uRdyG;\n' : '') +
            (inst ? 'attribute float aLayer;\nuniform highp sampler2D uImpTbl;\nuniform float uImpMaxD;\nflat varying vec2 vImpP;\nflat varying vec4 vImpT;\nflat varying vec2 vImpB;\nfloat uCy, uDiam;\n' : 'uniform float uCy, uDiam, uLayer;\n'))
          // The quad is built around the instance's own axes, NOT the screen's.
          // Instances carry a random yaw for the 3D tier; the card reads it too
          // (WS-897: the view turned into the tree's frame, the quad and the
          // normals turned back - impYawGlsl), with position and scale. Scale
          // is non-uniform: the exact trick is to do everything in the
          // UNSCALED shape's space — pick the view with the direction divided
          // by the scale, lay the quad out there, then scale the offsets back.
          .replace('#include <project_vertex>', [
            // the layer: the instance's (merged) or the material's; its numbers from the table (merged)
            inst ? 'int impL = int(max(aLayer, 0.0) + 0.5); vec4 impP0 = texelFetch(uImpTbl, ivec2(impL, 0), 0), impP1 = texelFetch(uImpTbl, ivec2(impL, 1), 0), impP2 = texelFetch(uImpTbl, ivec2(impL, 2), 0);\n' +
                   'uCy = impP0.x; uDiam = impP0.y; vImpP = impP0.zw; vImpT = impP1; vImpB = impP2.xy; vImpL = aLayer < 0.0 ? aLayer : impP2.z;' +
                   // WS-850 ROW-GUARD (A0 30 Dec, a tester's far trees as whole brown rectangles, some taller than the trees before them): a row
                   // that reads back as nonsense - a gain outside 1-50 (the sheets' are 6-6.5), a cut outside 0.05-1 (-4: the real cuts are 0.10-0.40;
                   // a LOST cut is not saved by the 0.1 floor far off, where the draw divides the gain - impfill-3's row0cut), a size below 0, NaN or over
                   // 3 x the largest written (uImpMaxD), a centre past 10 km - is not drawn (the far tree's existing cull, vImpL < 0); a good row
                   // passes untouched
                   'if (!(impP0.z >= 1.0 && impP0.z <= 50.0) || !(impP0.w >= 0.05 && impP0.w <= 1.0) || !(impP0.y >= 0.0) || !(abs(impP0.x) < 1e4) || (uImpMaxD > 0.0 && impP0.y > uImpMaxD)) vImpL = -1.0;' : 'vImpL = uLayer;',
            'vUvI = uv;',
            'vec3 iPos = instanceMatrix[3].xyz;',
            'float sX = length(instanceMatrix[0].xyz), sY = length(instanceMatrix[1].xyz);',
            'vec3 ctr = iPos + vec3(0.0, uCy * sY, 0.0);',
            'vec3 camL = uCam - modelMatrix[3].xyz;',    // camera in chunk-local space
            'vec3 toCam = camL - ctr;',
            'float dCam = length(toCam);',
            // WS-897: THE VIEW IN THE TREE'S OWN FRAME (the sheet was baked unturned; the 3D tree stands turned by the instance's yaw)
            impYawGlsl() + ' vImpY = impY;',
            'vec3 toL = vec3(dot(impAx, toCam), toCam.y, dot(impAz, toCam));',
            'vImpDir = normalize(vec3(toL.x / sX, toL.y / sY, toL.z / sX));',
            'vec3 upRef = abs(vImpDir.y) > 0.999 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);',
            'vec3 rgt = normalize(cross(upRef, vImpDir));',
            'vec3 upv = cross(vImpDir, rgt);',
            // Shrink to nothing over the last uFadeB metres instead of clipping
            // hard: at the far edge a tree is about two pixels tall, so
            // shrinking it away is indistinguishable from dissolving it
            'float fade = 1.0 - clamp((dCam - (uFarB - uFadeB)) / uFadeB, 0.0, 1.0);',
            // the thinning (S3): keep falls 1 -> 0 across [uThin.x, uThin.y]; an
            // instance's own hash (its world position, stable per tree) decides
            // whether it is one of the kept, and it shrinks in over 5 % of the ramp
            'float keep = 1.0 - clamp((dCam - uThin.x) / max(1.0, uThin.y - uThin.x), 0.0, 1.0);',
            'float hT = fract(sin(dot(floor((iPos.xz + modelMatrix[3].xz) * 4.0), vec2(12.9898, 78.233))) * 43758.5453);',
            'fade *= clamp((keep * 1.05 - hT) * 20.0, 0.0, 1.0);',
            'vec3 off = (rgt * position.x + upv * position.y) * (uDiam * fade);',
            'vec3 wp = ctr + impAx * (off.x * sX) + vec3(0.0, off.y * sY, 0.0) + impAz * (off.z * sX);',   // (the quad back out by the yaw)
            // THE CARD LEANS (CLIMATE K4) BY THE MESH'S OWN LAW (LOOK-1, the user 2 Dec: "it should synchronize with the
            // impostor swaying, so no jump when LOD changes"): trees.js's treeSway, with the same foot (the instance's, in the
            // world) and the same height (the card point's metres above it), so at the LOD edge the card moves as the tree
            // did. A SHEAR, never a rotation - the baked view direction has to stay valid; times the fade, so it closes with
            // the card; the collapse test stays last, so a sheared card cannot un-collapse at the near edge. A STAND card
            // alone is divided by its size (a 47 m card for a 32 m stand would otherwise wave like wheat).
            '{ vec2 _swD = treeSway(iPos.xz + modelMatrix[3].xz, wp.y - iPos.y) * fade' + (rdy ? ' / max(1.0, uDiam * 0.08)' : '') + '; wp.xz += _swD; }',
            'vec4 mvPosition = modelViewMatrix * vec4(wp, 1.0);',
            // LOOK-1 D2: the point read against the far cascade: the card's, moved toward the key by the crown's radius, or every crown would shadow itself
            'vFarP = (modelMatrix * vec4(wp, 1.0)).xyz + uKeyD * (uDiam * 0.35 * sX);',
            'gl_Position = projectionMatrix * mvPosition;',
            // inside the near band the 3D tier draws these trees for real;
            // the window before it is shared with the last rung (dithered)
            'vImpD = dCam;',
            'vImpH = 0.5 + 0.5 * upv.y * position.y * uDiam / max(uCy, 0.01);',
            'vImpR = ' + (LEAF && LEAF.trootRnd && LEAF.swayGlsl ? LEAF.trootRnd('(iPos.xz + modelMatrix[3].xz)') : 'vec2(0.5)') + ';',   // TREELIGHT-3: the foot's variation, the 3D tree's own number (trees.js TROOT_RND)   // the point's height, a share of the tree's (its centre stands at half): uIRoot
            // G2930 (TREE-STREAM, the user: "far away everything is OK, then a transition with nothing"): A STAND CARD
            // STANDS IN for the fill inside the ring's edge until the fill's chunk under it is BUILT. The cell's readiness
            // (0 nothing built .. 1 built, rising over FILL.rdyS) against the card's own hash: a built chunk dissolves its
            // cards, an unbuilt one keeps them at any distance; vImpD past the edge so the fragment's window keeps it whole
            rdy ? ['bool impNear = dCam < uNearB - uFadeW * 0.5;',
                   'if (impNear) { ivec2 rc = ivec2(floor((iPos.xz + modelMatrix[3].xz) * uRdyG.z)) - ivec2(uRdyG.xy); ivec2 rs = textureSize(uRdy, 0);',
                   '  float rd = (rc.x >= 0 && rc.y >= 0 && rc.x < rs.x && rc.y < rs.y) ? texelFetch(uRdy, rc, 0).r : 0.0;',
                   '  if (hT >= rd) { impNear = false; vImpD = max(dCam, uNearB + uFadeW); } }',
                   'if (impNear || fade <= 0.0 || vImpL < 0.0) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);'].join('\n')
                 : 'if (dCam < uNearB - uFadeW * 0.5 || fade <= 0.0 || vImpL < 0.0) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);',
          ].join('\n'));
        sh.uniforms.uWind = (typeof window !== 'undefined' && window.TREE_WIND) ? window.TREE_WIND : { value: new THREE.Vector4(0, 0, 0, 0) };
        sh.fragmentShader = ('#ifdef SHADOWMAP_TYPE_PCF_SOFT\n#undef SHADOWMAP_TYPE_PCF_SOFT\n#define SHADOWMAP_TYPE_PCF\n#endif\n' + sh.fragmentShader)
          .replace('#include <common>', '#include <common>\n' +
            'uniform float uG, uILit, uLeaf, uWrapK, uSSSK, uSSSP, uISpec, uNearB, uFadeW, uIGainK, uISolid, uTile;\nuniform vec4 uITone;\n' +
            (inst ? 'flat varying vec2 vImpP;\nflat varying vec4 vImpT;\nflat varying vec2 vImpB;\nfloat uIGain, uICut, uHue, uSat, uLight, uLightB, uLayerK;\n' : 'uniform float uIGain, uICut, uHue, uSat, uLight, uBark, uLightB, uLayerK;\n') +
            '#include <packing>\nuniform float uTrunkOn, uIFar, uFarOn, uISoft;\nuniform vec4 uSoftT;\nuniform sampler2D uFarMap;\nuniform mat4 uFarVP;\nvarying vec3 vFarP;\n' +
            'uniform float uFlatK, uFlatMean, uBarkW, uBarkS, uBarkF, uBarkSol, uBarkCut, uBarkL;\nfloat uFlat, uWrap, uSSS, _iSol, _iCut, _iLit;\nuniform highp sampler2DArray uImpC, uImpN;\nflat varying vec2 vImpY;\nvarying vec3 vImpDir;\nvarying float vImpD;\nvarying vec2 vUvI;\nflat varying float vImpL;\nvarying float vImpH; varying vec2 vImpR;\nuniform vec4 uIRoot;\nuniform float uICrown;\n' +
            // (impSRGB is kept for the bench's dials; the sheet itself is decoded by
            // the sampler since r186 - see the map_fragment replacement)
            'vec3 impSRGB(vec3 c) { return mix(pow((c + 0.055) / 1.055, vec3(2.4)), c / 12.92, step(c, vec3(0.04045))); }')
          .replace('#include <map_fragment>', [
            // hemi-octahedral fold: the upper hemisphere onto [-1,1]^2, so a
            // regular grid of tiles is a near-uniform spread of view directions
            // with the horizon ring on the square's edge (where a plane spends
            // most of its life) and straight-down at the centre.
            inst ? 'uIGain = vImpP.x; uICut = max(vImpP.y, 0.1); uHue = vImpT.x; uSat = vImpT.y; uLight = vImpT.z; uLightB = vImpB.x; uLayerK = vImpB.y;' : '',
            // a bark-only sheet takes its own share of the leaf terms and its own contrast (G1975)
            '{ bool _bk = ' + (inst ? 'vImpT.w' : 'uBark') + ' > 0.5; uWrap = _bk ? uWrapK * uBarkW : uWrapK; uSSS = _bk ? uSSSK * uBarkS : uSSSK; uFlat = _bk ? uBarkF : uFlatK; _iSol = _bk ? uBarkSol : uISolid; _iCut = _bk ? max(uICut, uBarkCut) : uICut; _iLit = (_bk ? uBarkL : uILit) * uLayerK; }',
            'vec3 dI = vImpDir;',
            'vec2 pp = vec2(dI.x, dI.z) / (abs(dI.x) + abs(dI.z) + max(dI.y, 0.0) + 1e-5);',
            'vec2 oc = clamp(vec2(pp.x + pp.y, pp.x - pp.y), -1.0, 1.0);',
            'vec2 gp = (oc * 0.5 + 0.5) * (uG - 1.0);',
            'vec2 g0 = min(floor(gp), uG - 2.0);',
            'vec2 gf = gp - g0;',
            // barycentric over the cell's two triangles: 3 taps, no seams
            'vec2 cB = vec2(1.0, 0.0), cC = vec2(0.0, 1.0), cA; vec3 wB;',
            'if (gf.x + gf.y < 1.0) { cA = vec2(0.0); wB = vec3(1.0 - gf.x - gf.y, gf.x, gf.y); }',
            'else { cA = vec2(1.0); wB = vec3(gf.x + gf.y - 1.0, 1.0 - gf.y, 1.0 - gf.x); }',
            // one texel in from the tile's border: the neighbouring tile's
            // edge bleeds through bilinear filtering otherwise
            'vec2 qv = (vUvI * (1.0 - 2.0 / uTile) + 1.0 / uTile) / uG;',   // vUvI: the quad's own uv (no `map`, so no vMapUv)
            'vec2 uvA = (g0 + cA) / uG + qv, uvB = (g0 + cB) / uG + qv, uvC = (g0 + cC) / uG + qv;',
            'vec4 t0 = texture(uImpC, vec3(uvA, vImpL)), t1 = texture(uImpC, vec3(uvB, vImpL)), t2 = texture(uImpC, vec3(uvC, vImpL));',
            'vec4 texelColor = t0 * wB.x + t1 * wB.y + t2 * wB.z;',
            // G2590: the sheet's COVERAGE (the albedo's own alpha, before the curve below) un-premultiplies both sheets; the
            // normal sheet's alpha is the LEAF fraction of the texel (1 a leaf part, 0 the bark - bakeImpostorAtlasNow)
            'float _cov = texelColor.a;',
            'vec4 n0 = texture(uImpN, vec3(uvA, vImpL)), n1 = texture(uImpN, vec3(uvB, vImpL)), n2 = texture(uImpN, vec3(uvC, vImpL));',
            // (sharpened: the trunk is 2-3 texels of a tile, so once mip-filtered a trunk pixel reads 0.6-0.8 leaf - measured, the
            // linear blend darkened the trunk 7-16 % of the 40-50 % the tints differ by; mostly bark takes the bark's)
            'float _lf = mix(1.0, smoothstep(0.3, 0.8, clamp(dot(wB, vec3(n0.a, n1.a, n2.a)) / max(_cov, 1e-4), 0.0, 1.0)), uTrunkOn);',
            // TREELIGHT-5 (WS-878, the user 30 Dec: "Look at the 3d tree, it's bark is definitely not that white. You gotta match it"): A LEAFY
            // SHEET'S TRUNK TEXELS ARE LIT AS BARK. The card is uLeaf 1 whole, so its trunk took the LEAVES' wrap and sun-through-leaf glow (LEAF.terms),
            // which the 3D bark never gets (trees.js: uLeaf 0 on bark): against a low sun a far trunk glowed cream. The bark's share of the texel now
            // takes the bark-only sheet's own terms (IMPK.barkWrap / barkSSS / barkLit, G1975) - one rule, every species; ?treelight=old = as before
            (TREELIGHT_OLD ? '' : 'uWrap = mix(uWrapK * uBarkW, uWrap, _lf); uSSS = mix(uSSSK * uBarkS, uSSS, _lf); _iLit = mix(uBarkL * uLayerK, _iLit, _lf);'),
            // NO HAND DECODE ANY MORE (W0.5a): the sheet is an sRGB8 target on r186 and
            // the sampler decodes it in hardware; impSRGB on top of that darkened every
            // impostor (the user saw it in the first forest shot)
            'texelColor.rgb = clamp(texelColor.rgb / max(texelColor.a, 1e-4), 0.0, 1.0);',   // premultiplied sheet
            'float aSol = max(max(t0.a, t1.a), t2.a);',
            // LOOK-1 2c (the user: "pixely"; the study's F4): THE SHARP CUT ONLY WHEN THE TILE IS MAGNIFIED. A mip of the sheet is the coverage itself (premultiplied, box-filtered), and the
            // curve's cut re-thresholded it: a far crown thinned and crawled at each level. Where a pixel covers more than a texel the curve lets go toward that coverage. It needs
            // samples to mean anything (alpha-to-coverage): uISoft is 0 at a zero-sample tier, where the picture stays as it was
            'float _ta = mix(texelColor.a, aSol, _iSol), _tp = max(length(dFdx(vUvI)), length(dFdy(vUvI))) * uTile;',
            // (+ LOOK-1 8 Nov: the far edge wider by TREE_SOFT.w - the gain is the ramp's steepness, divided with the distance)
            'texelColor.a = mix(clamp((_ta - _iCut) * uIGain * uIGainK / mix(1.0, uSoftT.w, smoothstep(uSoftT.x, uSoftT.y, vImpD)) + 0.5, 0.0, 1.0), _ta, uISoft * smoothstep(1.0, 2.5, _tp));',
            // the incoming half of the last rung's window: keep n >= 1 - t
            '{ float _n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));',
            '  float _fi = clamp((vImpD - (uNearB - uFadeW * 0.5)) / uFadeW, 0.0, 1.0);' + (TREEFADE_OLD ? '' : ' _fi = clamp(2.0 * _fi, 0.0, 1.0);'),   // (WS-877: whole by mid-window)
            '  if (_n < 1.0 - _fi) discard; }',
            'diffuseColor *= texelColor;',
            'vec3 _raw = diffuseColor.rgb;',
            // the collection's tint, the same words as the leaf's, at the draw
            (LEAF && LEAF.tintGlsl) ? LEAF.tintGlsl : '',
            // G2590 (IMPOSTOR-MATCH, the user: "the trunk too bright"): THE BARK TAKES THE BARK'S TINT. The bake leaves the
            // tint out and the draw put the LEAF's over the whole sheet - its light (cedar 0.59 against its bark's 0.34,
            // the realistic fir 1.30 against 0.64), its hue and saturation and the foliage contrast - on the trunk too. The
            // bark geometry is hue 0, sat 1, contrast 1 at its own light (trees.js retint): so is its texel here
            'diffuseColor.rgb = mix(clamp(_raw * uLightB, 0.0, 1.0), diffuseColor.rgb, _lf);',
            (LEAF && LEAF.trootLaw ? LEAF.trootLaw('uIRoot', 'vImpH', 'vImpR', '') : 'diffuseColor.rgb *= 1.0 - uIRoot.x * (1.0 - smoothstep(uIRoot.y, max(uIRoot.z, uIRoot.y + 1e-3), vImpH));'),   // the foot in the forest's own shade (uIRoot)
            // the other half of the G-buffer, un-premultiplied by the albedo's coverage (G2590; sampled above)
            'float nW = _cov;',   // (G2590: the normal's alpha is the leaf fraction now; the mask is the albedo's)
            'vec3 nBake = (n0.rgb * wB.x + n1.rgb * wB.y + n2.rgb * wB.z) / max(nW, 1e-4) * 2.0 - 1.0;',
            'if (dot(nBake, nBake) < 1e-4) nBake = dI;',
            'nBake = normalize(nBake);',
            // (the crown as a cylinder of 0.45 of the card's half width, seen from dI: the point's place round the trunk)
            'if (uICrown > 0.0) { vec3 _d = normalize(dI), _rg = normalize(cross(abs(_d.y) > 0.999 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0), _d)), _up = cross(_d, _rg); vec2 _q = vUvI * 2.0 - 1.0;',
            '  vec3 _p = _rg * _q.x + _up * _q.y + _d * sqrt(max(0.0, 0.2 - _q.x * _q.x)); nBake = normalize(mix(nBake, normalize(vec3(_p.x, length(_p.xz) * 0.55 + 0.01, _p.z)), uICrown * _lf)); }',
            // WS-897: the sheet's normal (the tree's own frame) turned by the instance's yaw before lighting
            'nBake = vec3(vImpY.x * nBake.x - vImpY.y * nBake.z, nBake.y, vImpY.y * nBake.x + vImpY.x * nBake.z);',
            'vec3 nImpV = normalize((viewMatrix * vec4(nBake, 0.0)).xyz);',
          ].join('\n'))
          // the substitution that buys the rig; both: r186 declares geometryNormal
          // from `normal` in lights_fragment_begin, and nonPerturbedNormal is what
          // the clearcoat and transmission terms read
          .replace('#include <normal_fragment_maps>',
            '#include <normal_fragment_maps>\nnormal = nImpV;\nnonPerturbedNormal = nImpV;')
          .replace('#include <lights_fragment_end>',
            '#include <lights_fragment_end>\n' + (LEAF ? LEAF.terms : '') + '\n' +
            // the tier gain, on all four terms - the multiscatter one rides on
            // the sky and not the albedo, and scaling the diffuse alone leaves
            // a floor that eats the dial (the bench's W0a.2)
            // LOOK-1 D2 (the user: "forest of speckles", "a very bright edge on every tree"; the study's B2 F1): THE IMPOSTORS READ THE FAR CASCADE. The terrain's own four
            // taps; the far pass already draws the impostors' silhouettes, so a crown now stands in its neighbour's shade, and a lit edge only where the key reaches it. By day it
            // moves the forest: the before / after is the user's. The cascade follows the key: the moon at night
            'if (uIFar > 0.0 && uFarOn > 0.5) { vec4 fc = uFarVP * vec4(vFarP, 1.0);\n' +
            (DEPTH_RZ ? 'vec3 fp = vec3(fc.xy / fc.w * 0.5 + 0.5, fc.z / fc.w);' : 'vec3 fp = fc.xyz / fc.w * 0.5 + 0.5;') + '\n' +
            '  if (fp.x > 0.0 && fp.x < 1.0 && fp.y > 0.0 && fp.y < 1.0) { float tx = 1.0 / 2048.0, zb = fp.z ' + (DEPTH_RZ ? '+' : '-') + ' 0.0004, lit = 0.0;\n' +
            [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]].map(([a, b]) => { const t = 'unpackRGBAToDepth(texture2D(uFarMap, fp.xy + vec2(' + a.toFixed(1) + ', ' + b.toFixed(1) + ') * tx))'; return '    lit += ' + (DEPTH_RZ ? 'step(' + t + ', zb)' : 'step(zb, ' + t + ')') + ';\n'; }).join('') +
            '    reflectedLight.directDiffuse *= mix(1.0, 0.25 * lit, uIFar * (1.0 - smoothstep(0.55, 0.98, length(fp.xy * 2.0 - 1.0)))); } }\n' +   // FAR-EDGE: the ground's own fade
            // (G1975: _iLit - a bark-only sheet's is IMPK.barkLit, set with the sheet's other terms)
            'reflectedLight.directDiffuse *= _iLit;\nreflectedLight.indirectDiffuse *= _iLit;\n' +
            'reflectedLight.directSpecular *= _iLit * uISpec;\nreflectedLight.indirectSpecular *= _iLit * uISpec;\n' +
            '{ vec3 _tw = vec3(1.0 + 0.15 * uITone.y, 1.0, 1.0 - 0.15 * uITone.y) * uITone.x; reflectedLight.directDiffuse *= _tw; reflectedLight.indirectDiffuse *= _tw;\n' +
            '  if (uITone.z != 1.0) { const vec3 _lw = vec3(0.2126, 0.7152, 0.0722); reflectedLight.directDiffuse = mix(vec3(dot(reflectedLight.directDiffuse, _lw)), reflectedLight.directDiffuse, uITone.z);\n' +
            '    reflectedLight.indirectDiffuse = mix(vec3(dot(reflectedLight.indirectDiffuse, _lw)), reflectedLight.indirectDiffuse, uITone.z); } }');   // (PLANT-DESK tone)   // (IMP-SPEC)
      };
      return m;
    }
    // ================= W0c.4: THE LADDER IN THE NEAR TIER ==================
    // Three rungs of the specimen series, each drawn in its own distance BAND:
    // L0 to LOD_R[0], L1 to LOD_R[1], L2 to NEAR_R, the impostor beyond. The
    // band is the same per-instance collapse `nearOnly` does, with a near edge
    // as well as a far one, so a tree is drawn by exactly one rung at any
    // distance. It is done in the shader rather than by moving instances
    // between meshes per frame because that is this file's idiom and it costs
    // nothing on the CPU; what it does cost is vertex work for the collapsed
    // instances, which the per-rung chunk RADIUS below keeps to the chunks
    // that can hold a live instance of that rung at all.
    //
    // AND THE SHADOW PASS GETS THE SAME BANDS. Two reasons, both measured
    // before: r128's shadow map builds its own depth material and copies
    // neither `map` nor `alphaTest` (so a real tree's leaf cards were casting
    // SOLID-CARD shadows), and without the band every rung would cast at once,
    // three trees deep. So each rung's parts get a depth material of their own,
    // wearing the part's map and cutoff and the rung's band - measured from the
    // CG, because the sun's shadow camera follows the aircraft, not the eye.
    const LOD_R = [LOD_U[0].value, LOD_U[1].value, NEAR_R];
    // THE BANDS ARE A DIAL: TREE_LOD.set([l0, l1, near]) moves the shader
    // edges, the partition's table and the impostor's inner edge together,
    // and forces a re-partition. [150, 150, 150] is "L0 then impostor".
    let lodAt = null;                       // the partition's last CG (see lodUpdate)
    // WS-635 (a): the sliced walk's state (lodUpdate); MARK: lodAt while a walk is open. treeLod.walk() reads it
    const LODW = { on: !(typeof location !== 'undefined' && /[?&]lodslice=0(?:&|$)/.test(location.search || '')), MARK: [NaN, NaN, NaN],
                   gen: 0, eye: null, ver: -1, reach: 0, restarts: 0, walks: 0, cuts: 0 };
    // TREE-CAP (A0 15 Dec, from the user's 5K log: 'leaves and bark' 24-35 M triangles at a strip edge vs 3.47 M at the
    // SUZANNE bench). The rungs are dealt by DISTANCE (the bands row: gamer L0 to 50 m, L1 to 120 m), so how many trees a
    // rung draws is the forest's, not the screen's: a dense edge, density 160 and a 3.6:1 frustum put hundreds of level-0
    // trees on screen. The cap is a TRIANGLE BUDGET per rung, counted at each partition refresh from the eye: when the
    // trees within the row's L0 edge would carry more than tris[0] triangles at L0, the L0 edge comes in to where the
    // budget is spent (never under 10 m), the L1 edge the same with tris[1] from there, and the near tier's edge (uNear:
    // the impostors' inner edge) with tris[2] for the last rung; the trees past a pulled edge go down one rung - past
    // uNear to the impostor cards - through the same fade window as at the row's edges. (Pulling L0/L1 alone only moved
    // trees to L2 at ~3.7 k triangles each: the 'far' row's 60-270 m L1 band was the user's 35 M at a strip edge.) The edges only ever come IN (the row's are
    // the most), move by more than 'hold' metres or back to the row's, and the resolution is never touched (the user's
    // no-dynamic-resolution rule). tris Infinity = off (the default until a bands row gives a budget, gfx_settings
    // CAPS); ?treecap=0 = off for the A/B. TREE_LOD.cap([t0, t1]) sets it live; TREE_LOD.census().eff = the drawn edges.
    const TREE_CAP = { on: !(typeof location !== 'undefined' && /[?&]treecap=0(?:&|$)/.test(location.search || '')),
                       tris: [Infinity, Infinity, Infinity], nom: null, hold: 2, last: null, h: null };
    const treeLod = {
      fade: v => { if (v !== undefined) { uFadeW.value = Math.max(0, +v); lodAt = null; } return uFadeW.value; },
      get: () => TREE_CAP.nom ? TREE_CAP.nom.slice() : [LOD_U[0].value, LOD_U[1].value, uNear.value],   // (the row's edges; census().eff the drawn ones)
      set: a => {
        const l0 = Math.max(10, +a[0] || LOD_U[0].value), l1 = Math.max(l0, +a[1] || LOD_U[1].value);
        const nr = Math.max(l1, +a[2] || (TREE_CAP.nom ? TREE_CAP.nom[2] : uNear.value));
        LOD_U[0].value = LOD_R[0] = l0; LOD_U[1].value = LOD_R[1] = l1; uNear.value = LOD_R[2] = nr;
        TREE_CAP.nom = [l0, l1, nr]; TREE_CAP.last = null;   // TREE-CAP: the row's edges, the most the cap may give
        lodAt = null;
        return treeLod.get();
      },
    };
    // ONE TREE IS NOT ITS NEIGHBOUR (2026-09-23, the user: "more bitty in terms of colours"): a baked tree
    // wore pure white, so a whole stand carried one colour and read flat. Its instance colour is a
    // lightness off its own position now - +-IMPK.vary, stable per tree, on BOTH tiers (the near geometry
    // and the card share the instance colour), so a crown that is dark up close is dark as a card too.
    const treeVary = (x, z) => { const v = IMPK.vary; if (!(v > 0)) return 1;
      const h = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return 1 + (2 * (h - Math.floor(h)) - 1) * v; };
    treeLod.imp = o => { if (o) { if (o.gain !== undefined) uIGainK.value = +o.gain; if (o.solid !== undefined) uISolid.value = +o.solid; if (o.far !== undefined) uIFar.value = +o.far; if (o.soft !== undefined) IMPK.soft = +o.soft; if (o.root !== undefined) uIRoot.value.x = +o.root; if (o.crown !== undefined) uICrown.value = +o.crown; if (o.leaf !== undefined) LEAFK.crown = +o.leaf; if (o.rootH !== undefined) uIRoot.value.z = +o.rootH; if (o.rootLo !== undefined) uIRoot.value.y = +o.rootLo; if (o.rootVar !== undefined) uIRoot.value.w = +o.rootVar; if (o.root3d !== undefined && typeof TREE_LEAF !== 'undefined' && TREE_LEAF.treeRootK) TREE_LEAF.treeRootK.value = +o.root3d; if (o.lit !== undefined) uILit.value = +o.lit;
        if (o.trunk !== undefined) uTrunkOn.value = +o.trunk ? 1 : 0;   // G2590
        for (const k of ['flat', 'mean', 'vary', 'barkWrap', 'barkSSS', 'barkFlat', 'barkSolid', 'barkCut', 'barkLit']) if (o[k] !== undefined) IMPK[k] = +o[k];
        uIFlat.value = IMPK.flat; uIFlatMean.value = IMPK.mean;
        uBarkW.value = IMPK.barkWrap; uBarkS.value = IMPK.barkSSS; uBarkF.value = IMPK.barkFlat; uBarkSol.value = IMPK.barkSolid; uBarkCut.value = IMPK.barkCut; uBarkL.value = IMPK.barkLit; }
      return { gain: uIGainK.value, solid: uISolid.value, flat: IMPK.flat, mean: IMPK.mean, vary: IMPK.vary,
               barkWrap: IMPK.barkWrap, barkSSS: IMPK.barkSSS, barkFlat: IMPK.barkFlat, barkSolid: IMPK.barkSolid, barkCut: IMPK.barkCut, barkLit: IMPK.barkLit, trunk: uTrunkOn.value }; };
    treeLod.impVary = () => IMPK.vary;
    // G2591: a baked sheet's level ('key|series', e.g. 'larch_tree.glb|Larch_LOD0|rungs'): k sets it live, null drops the
    // live value back to the measured default (IMP_LEVEL); no k reads it. The sheets: WORLD.treeAtlases() names them
    treeLod.impLevel = (key, k) => { if (k !== undefined) { if (k === null) delete IMPA.levelLive[key]; else IMPA.levelLive[key] = +k;
        const u = IMP_LEVEL_U.get(key); if (u) u.value = impLevelOf(key); }
      return impLevelOf(key); };
    // WHERE A SPECIES STANDS (G1110, TREES-NEAR's evidence rig): the planted trees of the subjects whose key starts with
    // `key` (a collection name, e.g. 'spruce_tree.glb'), living (the specimen series) and rooted r0..r1 m from (x, z),
    // nearest first - [{ key, x, y, z, s }] (s: the instance's height scale), n at most. Reads the partition's records
    // (the woodland's and every live fill chunk's), so it answers for what is planted now. G1975 (DEADWOOD-BRIGHT's
    // rig): `ser` asks for another series (2: the snags), the specimen (0) by default
    treeLod.find = (key, x, z, r0, r1, n, ser) => { const out = [];
      for (const rec of ladderChunks) { if (!rec.key || rec.key.indexOf(key) !== 0) continue;
        for (let i = 0; i < rec.n; i++) { if (rec.ser[i] !== (ser || 0)) continue;
          const tx = rec.pos[i * 3], tz = rec.pos[i * 3 + 2], d = Math.hypot(tx - x, tz - z);
          if (d >= (r0 || 0) && d <= (r1 || 1e9)) out.push({ key: rec.key, x: tx, y: rec.pos[i * 3 + 1], z: tz, s: rec.mats[i * 16 + 5], d }); } }
      return out.sort((a, b) => a.d - b.d).slice(0, n || 20); };
    // EVERY TREE DRAWN NEAR A POINT (G1330, GATE TREEHIT's census): every instance of every partition record - the
    // woodland's (own: its physics trees, their clump neighbours, the hand-placed) and every live fill chunk's, any
    // series - rooted within r of (x, z): flat [x, y, z, own, ...] (y the ground at its root)
    treeLod.drawn = (x, z, r) => { const out = [];
      for (const rec of ladderChunks) for (let i = 0; i < rec.n; i++) {
        const tx = rec.pos[i * 3], tz = rec.pos[i * 3 + 2];
        if ((tx - x) * (tx - x) + (tz - z) * (tz - z) <= r * r) out.push(tx, rec.pos[i * 3 + 1], tz, rec.own ? 1 : 0); }
      return out; };
    // WHAT THE PARTITION DEALT (G1110): per rung, the trees, their triangles and the meshes holding trees (a draw each in
    // the main pass; the shadow passes draw them again where they reach) - the near tier's cost, counted
    treeLod.census = () => { const inst = [0, 0, 0], tris = [0, 0, 0], draws = [0, 0, 0];
      for (const rec of ladderChunks) for (const S of rec.rungs) S.forEach((parts, b) => { for (const m of parts) { if (!m.count) continue;
        if (m === parts[0]) inst[b] += m.count; draws[b]++; const g = m.geometry; tris[b] += m.count * (g.index ? g.index.count : g.attributes.position.count) / 3; } });
      return { inst, tris: tris.map(Math.round), draws, bands: treeLod.get(), fade: uFadeW.value }; };
    const capOn = () => TREE_CAP.on && TREE_CAP.tris.some(t => t < Infinity);
    treeLod.walk = () => ({ on: LODW.on, open: lodAt === LODW.MARK, walks: LODW.walks, cuts: LODW.cuts, gen: LODW.gen });
    treeLod.walkSig = () => {   // (WS-635 (a): every record's partition key, hashed - the A/B's proof that the sliced walk deals what the whole one does)
      let h = 0; for (const rec of ladderChunks) { const t = rec.parked ? 'P' : JSON.stringify(rec.sig || null); for (let i = 0; i < t.length; i++) h = (Math.imul(h, 31) + t.charCodeAt(i)) | 0; } return (h >>> 0).toString(16) + ':' + ladderChunks.length; };   // WS-635 (a): the sliced walk, for a host's log
    treeLod.cap = a => { if (a) { TREE_CAP.tris = [0, 1, 2].map(k => +a[k] > 0 ? +a[k] : Infinity); lodAt = null;
        if (!capOn() && TREE_CAP.nom) { LOD_U[0].value = TREE_CAP.nom[0]; LOD_U[1].value = TREE_CAP.nom[1]; uNear.value = TREE_CAP.nom[2]; TREE_CAP.last = null; } }
      return TREE_CAP.tris.slice(); };
    { const c0 = treeLod.census; treeLod.census = () => Object.assign(c0(), { eff: [LOD_U[0].value, LOD_U[1].value, uNear.value], cap: TREE_CAP.tris.slice(), capLast: TREE_CAP.last }); }
    treeLod.impSpec = uISpec; treeLod.impWrapK = uIWrapK; treeLod.impTone = uITone;   // IMP-SPEC (above uIGainK)
    if (typeof window !== 'undefined') window.TREE_LOD = treeLod;
    // ================= W0c.5: THE MIX ======================================
    // Which SERIES a tree is drawn as. The bench's rule, ported: a fraction is
    // dead (the collection's own `place.dead`), and of the living, `furnished`
    // are the specimen tree and the rest the stand-shaped one. Set to 1.0 for
    // now on the user's ruling - only full-foliage trees show - and left as a
    // dial because the stand series is baked, planted and waiting.
    // AND THE SIZE. The world's `T.s` (0.65-1.75, a species factor times a
    // noise) and the cone-era multipliers on top of it - 0.86-1.14 for the
    // stand, 0.55-1.25 for the clump neighbours, 0.62-1.17 for the fill -
    // were how a 7 m cone stood in for trees of different heights. A REAL tree
    // carries its own height, and multiplying it by all of that made a stand
    // of 6 m saplings with a few 28 m giants in it where the bench, which
    // sizes every tree at the collection's `size` times a narrow spread, had
    // them all alike. So the size is the bench's rule now: `place.size` times
    // 1 + spread*(2w - 0.9), which at spread 0.2 is 0.82-1.22 - the bench's
    // committed spread - and nothing else. `T.s` stays the physics' number.
    // G1975 (DEADWOOD-BRIGHT; ON since the user's call 2026-10-07 - G1975.2): `mixDead` deals the snags by the MIX's own
    // `dead` share for the species where the tree stands (BIO.mixes[..].species[sp].dead, the bench's tuning) instead of
    // the collection's `place.dead` - which the mixes never reached: pine_georgeous carries 0.53 on its collection and 0 /
    // 0.03 in every mix that plants it, so half of it stood dead. Where a mix names no share, the collection's stays.
    // Near HOME: 11.8 % of the trees dead -> 3.7 %. ?mixdead=0 for the old dealing (the A/B); a replant takes a change
    const TREE_MIX = { furnished: 1.0, spread: 0.2,
                       mixDead: !(typeof location !== 'undefined' && /[?&]mixdead=0/.test(location.search || '')) };
    const sizeOf = (base, w) => (base || 1) * (1 + TREE_MIX.spread * (2 * w - 0.9));
    if (typeof window !== 'undefined') window.TREE_MIX = TREE_MIX;
    const SERIES = ['rungs', 'stand', 'snag'];        // index = series id
    // TREE-SHEETS (A0 15 Dec): the deal and the sheets made are one rule (imp_hold.js made / deal). `stand`: the tree's list was
    // made with its stand sheets (TREE_MIX.furnished < 1 when it was planted; TREE_MIX.apply replants both layers)
    const IH = typeof IMP_HOLD !== 'undefined' ? IMP_HOLD : window.IMP_HOLD;
    const standsMade = () => IH.made('stand', TREE_MIX.furnished);
    const seriesOf = (r, dead, stand) => IH.deal(r, dead, TREE_MIX.furnished, stand);
    // NO TREE WITHOUT ITS SHEET: a tree dealt a series whose sheet was not made has no picture past the near bands - it would
    // simply not be there. Counted (TREE_FILL.sheetStat) and said once a species and series; GATE TREESHEETS fails on one
    const SHEETMISS = new Map();
    const sheetNeed = (key, si, n, layer) => {
      if (!n || layer >= 0 || !canBake || IMPA.stub) return;
      const k = key + ' ' + SERIES[si], was = SHEETMISS.get(k) || 0; SHEETMISS.set(k, was + n);
      if (!was) { const t = 'a planted tree has no far picture: ' + k + ' (' + n + ' trees)'; console.error('trees: ' + t);
        try { if (window.FLIGHT_REC && window.FLIGHT_REC.event) window.FLIGHT_REC.event('tree', null, t); } catch (e) {} }
    };
    // reachable from the console so the bands can be tuned and A/B'd live:
    // TREE_LOD_R[0] = 450 puts every near tree on L0, which is the "before"
    if (typeof window !== 'undefined') window.TREE_LOD_R = LOD_R;
    // THE PARTITION IS DONE ON THE CPU, and this is the whole of why the
    // ladder is affordable. The shader band alone was measured at 32 ms a
    // frame: a collapsed instance still runs the vertex shader, every rung
    // carried every instance, and a 2 km chunk is on for every rung at once -
    // some 175 million vertex invocations for 4 500 trees. So each rung mesh
    // carries ONLY the instances in its band, sorted in here on a cadence as
    // the aircraft moves, and `count` is set to what was written. The band in
    // the shader stays as the seam guard between refreshes.
    // WHEN THE PARTITION REFRESHES (G1114.1, TREES-NEAR's lever; was every 6 frames or window/3 m). A tree dealt to one
    // rung keeps being drawn until it drifts a WHOLE window from where it was dealt (dealt to the impostor alone at
    // edge + hw, the impostor drops it at edge - hw; the same for the rung on the far side) - so the refresh owes the seam
    // only that: the eye moves at most lodMove + one frame's travel (3 m at 90 m/s and 30 fps) between two refreshes,
    // inside a window of 12-15 m at 0.6 of it, 10 m at most. The move is 3-D (a climb changes every distance); the frame
    // tick is a backstop (every 30 frames), and a record added or dropped refreshes at once (ladderChunks.ver).
    // Measured on the low pass (tools/perf/treesnear_lodbench.js): G1110's window/3 and the 6-frame tick refreshed every
    // 2-3 frames, and each refresh walked every tree of every chunk within 1.5 km and re-parked every chunk beyond it.
    const LOD_TICK = 30, lodMove = () => Math.min(10, uFadeW.value * 0.6);
    // rec.rungs[si][r] holds the meshes of rung r of series si, rec.buf[si][r]
    // its scratch, and the rung TABLE - the far edge of each rung - is read
    // live from the ladder's edges, so the dial that moves the bands moves
    // the partition with them. A one-rung series (the snag) spans the whole
    // near tier and every instance inside it lands on that rung; under one
    // shared band table it was dealt to the empty lists of the bands its
    // rung did not own.
    const spanFor = n => n <= 1 ? [uNear.value] : LOD_U.slice(0, n - 1).map(u => u.value).concat([uNear.value]);
    // THE PARKED RUNGS LEAVE THE GRAPH (PERF 2026-09-23). Every chunk carries a mesh per rung per
    // part per series, and all but the handful round the eye are parked (count 0): on the island
    // some 20 000 invisible objects stood in the scene, and the frame walked them all - the matrix
    // pass, the main pass, each shadow pass. A rung with instances hangs under RUNGS, a parked one
    // under nothing; `visible` still says which (the probes read it).
    const RUNGS = new THREE.Group(); RUNGS.name = 'treeRungs'; scene.add(RUNGS);
    const showRung = (m, on) => { if (on) { if (m.parent !== RUNGS) RUNGS.add(m); } else if (m.parent) m.parent.remove(m); m.visible = on; };
    // THE RECORD'S OWN GRID (G1114.1). A record is one subject's trees over a whole chunk (a fill chunk is 1 km, the
    // woodland's 2 km): thousands of trees, of which the near tier wants the few within ~uNear of the eye. Sorted once
    // into PCELL cells (a counting sort of the indices; the box is the trees' own, from `pos`), a refresh walks only the
    // cells the reach overlaps, and a record whose box is out of reach is not walked at all.
    const PCELL = 64;
    // WS-635 (a) (A0 25 Dec, Perf Lead's HP loading profile: lodUpdate 1.2 s in one go, recGrid 0.67 s of it): THE BOX ALONE
    // FOR THE REACH TEST. Every reach test (lodUpdate's walk, capApply) built the record's whole grid - the counting sort,
    // three Int32Arrays - for every record, in reach or not; the test reads only the box. recBox is the grid's first pass,
    // kept (rec.box); the sort is built for a record the reach takes, from the same box (the same nx, nz, the same bytes)
    const recBox = rec => {
      if (rec.box) return rec.box;
      const n = rec.n, pos = rec.pos;
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (let i = 0; i < n; i++) { const x = pos[i * 3], z = pos[i * 3 + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
      if (!n) { x0 = z0 = x1 = z1 = 0; }
      return (rec.box = { x0, z0, x1, z1 });
    };
    const recGrid = rec => {
      if (rec.grid) return rec.grid;
      const n = rec.n, pos = rec.pos;
      const { x0, z0, x1, z1 } = recBox(rec);
      const nx = Math.max(1, Math.floor((x1 - x0) / PCELL) + 1), nz = Math.max(1, Math.floor((z1 - z0) / PCELL) + 1);
      const cell = new Int32Array(n), start = new Int32Array(nx * nz + 1), order = new Int32Array(n);
      for (let i = 0; i < n; i++) { const c = Math.min(nz - 1, Math.floor((pos[i * 3 + 2] - z0) / PCELL)) * nx + Math.min(nx - 1, Math.floor((pos[i * 3] - x0) / PCELL)); cell[i] = c; start[c + 1]++; }
      for (let c = 0; c < nx * nz; c++) start[c + 1] += start[c];
      const at = start.slice(0, nx * nz);
      for (let i = 0; i < n; i++) order[at[cell[i]]++] = i;
      return (rec.grid = { x0, z0, x1, z1, nx, nz, start, order });
    };
    // the horizontal distance from the eye to a record's trees' box (0 inside it)
    const recNear = (G, e) => Math.hypot(Math.max(G.x0 - e[0], 0, e[0] - G.x1), Math.max(G.z0 - e[2], 0, e[2] - G.z1));
    // G1200 (MEM-DIET): ONE INSTANCE BUFFER A RUNG. Every part of a rung (the bark, the leaves) draws the same instances
    // in the same order, so its meshes share ONE matrix attribute and ONE colour attribute - and the matrix attribute's
    // array IS the rung's partition buffer (rec.buf[si][r]): the partition writes the trees straight into what goes up,
    // no per-part copy. A rung dealt the same trees writes the same bytes (G1114.1's key) and uploads nothing. Was a
    // capacity-sized matrix + colour buffer per part, plus the scratch: ~65 MB over Jolene's forest.
    const rungShared = (buf, n) => ({ im: new THREE.InstancedBufferAttribute(buf, 16), ic: new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3) });
    function partitionChunk(rec, cg) {
      const pos = rec.pos, mats = rec.mats, ser = rec.ser;
      const k = rec.rungs.map(L => L.map(() => 0));
      const sig = rec.rungs.map(L => L.map(() => 0));
      const spans = rec.rungs.map(L => spanFor(L.length));
      const hw = uFadeW.value * 0.5;
      // the cells the reach overlaps: every rung's far edge is uNear at most (spanFor), plus its window; the 3-D
      // distance the band reads is never shorter than this horizontal one
      const G = recGrid(rec), reach = uNear.value + hw;
      const cx0 = Math.max(0, Math.floor((cg[0] - reach - G.x0) / PCELL)), cx1 = Math.min(G.nx - 1, Math.floor((cg[0] + reach - G.x0) / PCELL));
      const cz0 = Math.max(0, Math.floor((cg[2] - reach - G.z0) / PCELL)), cz1 = Math.min(G.nz - 1, Math.floor((cg[2] + reach - G.z0) / PCELL));
      for (let cz = cz0; cz <= cz1; cz++) for (let cx = cx0; cx <= cx1; cx++) {
        const c = cz * G.nx + cx;
        for (let o = G.start[c], oe = G.start[c + 1]; o < oe; o++) {
          const i = G.order[o];
          const dx = pos[i * 3] - cg[0], dy = pos[i * 3 + 1] - cg[1], dz = pos[i * 3 + 2] - cg[2];
          const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
          const si = ser[i], R = spans[si];
          // every rung whose window [near - hw, far + hw) holds the tree: at
          // most two, and each rung's buffer is sized for the whole series
          for (let j = 0; j < R.length; j++) {
            // AN EMPTY RUNG IS DEALT NOTHING (G1110): with the edges [10, 30, 30] L2's band is [30, 30) - its shader keeps
            // no fragment (its fade-in and fade-out are the same ramp, complementary), yet every tree 15-45 m out was
            // written to it: a draw per part, the vertex work, and nothing on the screen
            if (j && R[j] <= R[j - 1]) continue;
            if (d >= R[j] + hw) continue;
            if (j && d < R[j - 1] - hw) break;
            rec.buf[si][j].set(mats.subarray(i * 16, i * 16 + 16), k[si][j] * 16);
            k[si][j]++;
            sig[si][j] = (Math.imul(sig[si][j], 31) + i + 1) | 0;
          }
        }
      }
      // A RUNG DEALT THE SAME TREES IS LEFT AS IT IS (G1114.1): the matrices are static, so the same list in the same
      // order (the cells are walked in one order) is the same buffer - no copy, no upload. The key is the list's
      // length and hash; parkChunk forgets it.
      const was = rec.sig || (rec.sig = rec.rungs.map(L => L.map(() => null)));
      for (let si = 0; si < rec.rungs.length; si++)
        for (let b = 0; b < rec.rungs[si].length; b++) {
          const c = k[si][b], key = c ? c + ':' + sig[si][b] : '0';
          if (was[si][b] === key) continue;
          was[si][b] = key;
          for (const m of rec.rungs[si][b]) {
            if (c && m.instanceMatrix.array !== rec.buf[si][b]) m.instanceMatrix.array.set(rec.buf[si][b].subarray(0, c * 16));   // (G1200: shared, nothing to copy)
            m.count = c; showRung(m, c > 0);
            // only the instances written go up (addUpdateRange, r159+: the list
            // is consumed by the upload and cleared after it) - a rung's buffer
            // is sized for the whole series, and a band holds a fraction of it
            if (c) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, c * 16); m.instanceMatrix.needsUpdate = true; }
          }
        }
    }
    const parkChunk = rec => {
      for (const S of rec.rungs) for (const b of S) for (const m of b) { m.count = 0; showRung(m, false); }
      rec.sig = null;
    };
    // A TREE IS BANDED WHOLE, BY ITS INSTANCE ORIGIN. The first cut measured
    // every VERTEX's own distance, so a tree straddling a band edge had the
    // vertices on one side collapsed to the clip point and the rest drawn:
    // the tree was sliced down the middle, and every triangle that crossed
    // the cut stretched from the tree to the clip point at the centre of the
    // screen - the slivers the user saw "rendered in front of everything" as
    // the camera closed on a stand. The instance's origin is one number for
    // the whole tree, so a tree swaps as one mesh, at one moment, exactly
    // where the CPU partition put it.
    const BAND_ORIGIN_VIEW = [
      '#ifdef USE_INSTANCING',
      'float bandD = length((modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz);',
      '#else',
      'float bandD = length(mvPosition.xyz);',
      '#endif'].join('\n');
    const BAND_ORIGIN_CAM = [
      '#ifdef USE_INSTANCING',
      'float bandD = distance((modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz, uCam);',
      '#else',
      'float bandD = distance((modelMatrix * vec4(transformed, 1.0)).xyz, uCam);',
      '#endif'].join('\n');
    // ONE CASTER PER TREE, AT A HARD EDGE (W0c.24). The draw fades one rung
    // into the next across a window, dithered, and the shadow pass copied
    // that - so inside every window a tree cast from TWO rungs, each with a
    // stipple whose thresholds moved with the eye's distance, and its
    // impostor caster on top, whole. Move the camera a hair and every
    // shadow in a window was re-rolled: the "constantly redrawn" jitter
    // the user filmed. A shadow comes from exactly one representation now,
    // chosen at the band's edge with no window, and it does not know where
    // the eye is beyond that choice.
    const BAND_GLSL = (originExpr, hard) => hard ? originExpr + '\n' + [
      'vBandD = bandD;',
      'if (uNoBand < 0.5 && (bandD < uNearB || bandD >= uFarB)) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);',
    ].join('\n') : originExpr + '\n' + [
      'vBandD = bandD;',
      // world position, for the depth pass's dither (see DITHER_GLSL)
      '#ifdef USE_INSTANCING',
      'vBandW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;',
      '#else',
      'vBandW = (modelMatrix * vec4(transformed, 1.0)).xyz;',
      '#endif',
      'float _hw = uFadeW * 0.5;',
      'float _lo = uNearB > 0.5 ? uNearB - _hw : -1.0;',    // rung 0 has no near edge
      'if (uNoBand < 0.5 && (bandD < _lo || bandD >= uFarB + _hw)) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);',
    ].join('\n');
    // the fragment half: interleaved gradient noise against this rung's own
    // weight at each edge. Out at the far edge keeps n < 1 - t, in at the
    // near edge keeps n >= 1 - t: the same t, the same n, complementary.
    // The noise is screen-space for the DRAW (the standard: the stipple sits
    // still on the screen) and WORLD-space for the shadow pass: a shadow map
    // that steps by whole texels as the aircraft moves would re-roll a
    // pixel-space noise at every step, and the fade windows would crawl in
    // every shadow. Hashed on 25 cm world cells, a leaf's dither is a fact
    // about the leaf.
    const DITHER_GLSL = (world) => [
      'if (uNoBand < 0.5) {',
      world ? '  float _n = fract(52.9829189 * fract(dot(floor(vBandW.xz * 4.0) + floor(vBandW.y * 4.0), vec2(0.06711056, 0.00583715))));'
            : '  float _n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));',
      '  float _hw = uFadeW * 0.5;',
      ...(TREEFADE_OLD || world ? [
      '  float _fo = 1.0 - clamp((vBandD - (uFarB - _hw)) / uFadeW, 0.0, 1.0);',
      '  float _fi = uNearB > 0.5 ? clamp((vBandD - (uNearB - _hw)) / uFadeW, 0.0, 1.0) : 1.0;',
      '  if (_n >= _fo || _n < 1.0 - _fi) discard;'] : [
      // WS-877: a near edge is always mesh to mesh (hard); the far edge is hard to the next mesh rung, an overlap to the impostor (uFarImp)
      '  if (uNearB > 0.5 && vBandD < uNearB) discard;',
      '  if (uFarImp < 0.5) { if (vBandD >= uFarB) discard; }',
      '  else if (_n >= clamp(2.0 * (1.0 - clamp((vBandD - (uFarB - _hw)) / uFadeW, 0.0, 1.0)), 0.0, 1.0)) discard;']),
      '}',
    ].join('\n');
    const BAND_DECL_V = '#include <common>\nuniform float uNearB, uFarB, uNoBand, uFadeW;\nvarying float vBandD;\nvarying vec3 vBandW;';
    const BAND_DECL_F = '#include <common>\nuniform float uNearB, uFarB, uNoBand, uFadeW, uFarImp;\nvarying float vBandD;\nvarying vec3 vBandW;';   // (uFarImp: WS-877, 1 = this rung's far edge is the impostor's)
    // the draw material: chained onto whatever the part already carries
    // (trees.js's AO hook), never overwriting it
    // A CLONE, NOT THE CACHED MATERIAL. treeBuild hands out ONE material per
    // rung, and dressing it in place gave that band to every mesh that
    // borrowed the rung: the fill drew the fir's L2 with the woodland's
    // 300-450 m band on it, and every fill fir vanished inside 300 m. The
    // clone shares userData by reference, which is where the tint and cutoff
    // uniforms live, so the dials keep reaching it.
    // (r, n): rung r of a ladder n rungs long; the edges are the shared
    // uniforms, so TREE_LOD.set moves every band at once
    const bandEdges = (r, n) => ({ near: r ? LOD_U[r - 1] : U0, far: (r === n - 1) ? uNear : LOD_U[r] });
    const bandMat = (mat, r, n) => {
      const m = mat.clone();
      m.userData = mat.userData;
      const prev = mat.onBeforeCompile, E = bandEdges(r, n), FAR_IMP = { value: r === n - 1 ? 1 : 0 };   // (WS-877: the last rung hands over to the impostor)
      m.onBeforeCompile = sh => {
        if (prev) prev(sh);
        if (typeof ATMO !== 'undefined') ATMO.inject(sh);   // S4: the aerial-perspective sampler (a hook of its own loses the prototype's)
        sh.uniforms.uNearB = E.near;
        sh.uniforms.uFarB = E.far;
        sh.uniforms.uNoBand = uNoBand;
        sh.uniforms.uFadeW = uFadeW;
        sh.uniforms.uFarImp = FAR_IMP;
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', BAND_DECL_V)
          .replace('#include <project_vertex>', '#include <project_vertex>\n' +
            BAND_GLSL(BAND_ORIGIN_VIEW));
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', BAND_DECL_F)
          .replace('#include <alphatest_fragment>', DITHER_GLSL(false) + '\n#include <alphatest_fragment>');
      };
      return m;
    };
    const bandDepth = (mat, r, n) => {
      if (TSL_ON) return null;   // W0.5b: same (the band collapse is not in the shadow yet under the flag)
      const E = bandEdges(r, n);
      const d = new THREE.MeshDepthMaterial({ userData: { progOwner: 'forest / near trees / shadow depth (band)' },
        depthPacking: THREE.RGBADepthPacking,
        // the cutout, which the derived depth material never had
        map: mat.map || null, side: mat.side,
        alphaTest: (mat.userData && mat.userData.uCut) ? mat.userData.uCut.value : (mat.alphaTest || 0),
      });
      d.onBeforeCompile = sh => {
        sh.uniforms.uNearB = E.near;
        sh.uniforms.uFarB = E.far;
        sh.uniforms.uCam = uCam;
        sh.uniforms.uNoBand = uNoBand;
        sh.uniforms.uFadeW = uFadeW;
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', BAND_DECL_V + '\nuniform vec3 uCam;')
          .replace('#include <project_vertex>', '#include <project_vertex>\n' +
            BAND_GLSL(BAND_ORIGIN_CAM, true));
        // no dither in the shadow pass: the hard band above is the whole rule
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', BAND_DECL_F);
      };
      return d;
    };

    // ONE LADDER PER SERIES, for whoever plants it: every rung the payload
    // has for the series (three since the ladder is generated for every
    // pack), each dressed with its band, and the L0 parts kept for the
    // series' own impostor bake - a snag seen from 500 m is a snag, not a
    // fir. The snag has one rung and it spans the whole near tier.
    // ONE BAND CLONE PER (MATERIAL, RUNG) IN A PLANTING (AS4a M2, G921): treeBuild hands out one material per
    // record (a collection's map), so every subject of a species wears the same one on a rung, and its clone - the
    // same material, the same band edges, the same program - is made once per planting (`memo`), not once per
    // subject and series. A planting disposes what it made (plantedKit / SHAPE.kit), so the two plantings keep
    // their own memo: neither disposes a clone the other still draws.
    const ladderFor = (key, ser, memo) => {
      const S = treeList().find(e => e.key === key).sub;
      const list = (S[ser] && S[ser].length) ? S[ser] : S.rungs;
      const n = Math.min(list.length, LOD_R.length);
      const ladder = [];
      const once = (k, mk) => { if (!memo) return mk(); let v = memo.get(k); if (v === undefined) memo.set(k, v = mk()); return v; };
      for (let r = 0; r < n; r++) {
        const B = treeBuild(THREE, key, r, ser);
        ladder.push({ r, n, parts: B.parts.map(q => ({
          geo: q.geo, mat: once('m' + q.mat.uuid + '|' + r + '|' + n, () => bandMat(q.mat, r, n)),
          depth: once('d' + q.mat.uuid + '|' + r + '|' + n, () => bandDepth(q.mat, r, n)) })) });
      }
      const B0 = treeBuild(THREE, key, 0, ser);
      return { name: ser, ladder, parts: B0.parts, scaleY: B0.scaleY || 1, made: IH.made(ser, TREE_MIX.furnished) };   // made: is its sheet made (TREE-SHEETS)
    };
    // The streamed fill below dresses its own material with this too, so it
    // lives outside the replant, with the registers.
    const nearOnly = mat => {
      mat.onBeforeCompile = sh => {
        sh.uniforms.uNearB = uNear;
        if (typeof ATMO !== 'undefined') ATMO.inject(sh);   // S4: the aerial-perspective sampler (a hook of its own loses the prototype's)
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nuniform float uNearB;')
          .replace('#include <project_vertex>', '#include <project_vertex>\n' +
            BAND_ORIGIN_VIEW + '\nif (bandD > uNearB) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);');
      };
      return mat;
    };

    // the scratch objects the streamed fill borrows as well
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0),
          pv = new THREE.Vector3(), sv = new THREE.Vector3(), c3 = new THREE.Color();
    // SHARED WITH THE STREAMED FILL BELOW, so they live outside the replant:
    // that layer pushes its own chunks into these same two registers and reads
    // the same ramp, and a replant that rebuilt them would orphan every chunk
    // the streamer had added.
    const nearChunks = [], impChunks = [];  // distance-culled: see lodUpdate
    // W0c.4: chunks whose rung meshes are PARTITIONED on the CPU - see
    // partitionChunk; cleared and refilled by each plant
    const ladderChunks = []; ladderChunks.ver = 0;   // ver: bumped on every add / drop (lodUpdate refreshes at once)
    // per-species colour ramps (stage 2): spruce, pine, oak, birch, willow
    const SPC = [
      [C(0x2e4620), C(0x486327)],
      [C(0x4c6a2f), C(0x6f8038)],
      [C(0x5b7333), C(0x84813c)],
      [C(0x7c8f3f), C(0xa39f55)],
      [C(0x6d874d), C(0x8fa05e)],
    ];
    let PROTO = null;
    let planted = [];                 // meshes this layer put in the scene
    let plantedKit = [];              // and what it made for them: atlas, mats
    const protoParts = P => P.parts.map(q => q.geo);
    [trunkGeo, coneGeo, blobGeo].forEach(g => chunkBounds(g, CHW));

    // WHICH SUBJECT STANDS IN FOR WHICH SLOT, once, for both layers. The
    // curated set is all conifer, so the broadleaf slot is filled by a conifer
    // too - a CONTENT gap, not a pipeline one.
    // THE POOL (W0c.14): every subject of every collection in the payload,
    // weighted the bench's way - a collection's `proportion` is its share of
    // the wood, and its subjects split that share between them, so a pack
    // with two trees does not quietly become two thirds of the forest. The
    // game planted two subjects by regex before this (Fir01 and LOLIPOP's
    // big fir) and the larch, the spruce and the small fir sat in the
    // payload undrawn. A tree's prototype is a weighted draw on one hash of
    // its own position, the same for both layers.
    // THE BIOMES (G454.12, BIOMES-IN-GAME-2026-09-20.md): the terrain-type code names a bench
    // mix; the fill draws its species from THAT mix's pool. BIO.map / BIO.mixes are the
    // payload's (tree_prep.py bakes the bench's tuning); F8 edits BIO.map and exports it.
    yield 'biomes';
    const BIO = (typeof BIOMES !== 'undefined' && typeof TREE_PACK !== 'undefined') ? BIOMES.make(TREE_PACK) : null;
    // THE COVER POLYGONS' OWN VEGETATION (G1385 EDITOR-VEG): the premises' vegAt answers first at a point (none, a
    // biome by name, or the polygon's own '@id' mix), BIO.mixHere asks it; the '@' mixes are copied into BIO.mixes
    // whenever the composed premises is another one (the editor recomposes on every edit) - TREE_FILL.vegChanged
    // replants when what they say changed. The world rail's export leaves the '@' mixes out (they are the record's).
    let vegO = null, vegSigNow = '', vegPlanted = null;
    const vegSync = () => {
      const O = world.premises && world.premises.overlay; vegO = O;
      const sig = (O && O.vegSig) || '';
      if (sig === vegSigNow) return;
      for (const k of Object.keys(BIO.mixes)) if (k[0] === '@') delete BIO.mixes[k];
      if (O && O.vegMixes) for (const k in O.vegMixes) BIO.mixes[k] = JSON.parse(JSON.stringify(O.vegMixes[k]));
      vegSigNow = sig;
    };
    if (BIO) { vegSync(); vegPlanted = vegSigNow; }
    if (BIO) BIO.over = (x, z) => { const O = world.premises && world.premises.overlay; if (O !== vegO) vegSync(); return O && O.vegAt ? O.vegAt(x, z) : undefined; };
    const treePool = () => {
      const pool = [];
      for (const e of treeList()) {
        const n = e.col.subjects.length || 1;
        const w = ((e.col.place && e.col.place.proportion !== undefined) ? e.col.place.proportion : 1) / n;
        if (w > 0) pool.push({ key: e.key, w });
      }
      return pool;
    };
    // ================= SPECIES BY PLACE (W0c.29) ===========================
    // "Slightly cluster by species... always have a little mix, but zones
    // denser in a given species; start with altitude and ground type." A
    // tree's draw from the pool is weighted three ways on top of the
    // collection's `proportion`: the ALTITUDE band the species is at home
    // in (full weight inside, fading to a quarter over 60 m outside), its
    // own PATCHES (a value noise per species at its own wavelength, squared
    // so a patch reads as a stand and not a tint), and the GROUND under it.
    // THE GROUND IS NOT THE SURFACE CLASS (W0c.30): a forest point is
    // FOREST_FLOOR by definition - the classifier returns SAND or SCREE
    // before it ever says forest - so the first cut's "sand" and "scree"
    // bonuses could never fire. What a forest point can be is WET (within
    // 60 m of water: `world.hydro.distW`, the riparian strip the woodland
    // planter also knows) or STEEP (a slope over 0.3 from two more terrain
    // samples), and those are the two grounds here. Nothing goes to zero,
    // so every stand keeps a little of everything. The bands are a first
    // guess at a temperate valley - cedar low and wet, the firs on the
    // slopes, spruce and larch up the hill - written as data so they can move.
    const SPECIES_PREF = {
      'cedar_tree.glb':                              { alt: [0, 90],   zone: 420, ground: 'wet' },
      'realistic_fir_trees_pack_lods_gameready.glb': { alt: [0, 160],  zone: 340 },
      'fir_tree_georgeous.glb':                      { alt: [30, 220], zone: 360 },
      'spruce_tree.glb':                             { alt: [70, 320], zone: 300 },
      'larch_tree.glb':                              { alt: [150, 460], zone: 480, ground: 'steep' },
    };
    // the ground under one point, once per draw: { wet, steep }
    const groundAt = (x, z, h) => {
      const dW = (world.hydro && world.hydro.distW) ? world.hydro.distW(x, z) : 1e9;
      const sl = Math.hypot(world.terrainH(x + 16, z) - h, world.terrainH(x, z + 16) - h) / 16;
      return { wet: dW < 60, steep: sl > 0.3 };
    };
    // value noise on the tree hash: bilinear over `cell`, seeded per species
    const vnoise = (x, z, cell, seed) => {
      const fx = x / cell, fz = z / cell, ix = Math.floor(fx), iz = Math.floor(fz);
      const tx = fx - ix, tz = fz - iz, sx = tx * tx * (3 - 2 * tx), sz = tz * tz * (3 - 2 * tz);
      const n = (a, b) => hsh(a * 7 + seed * 131, b * 13 + seed * 17);
      return (n(ix, iz) * (1 - sx) + n(ix + 1, iz) * sx) * (1 - sz) + (n(ix, iz + 1) * (1 - sx) + n(ix + 1, iz + 1) * sx) * sz;
    };
    // (TREE-WALK: the table is fixed, so a subject's row is looked up once - the split was a twentieth of the walk)
    const prefMemo = new Map();
    const prefOf = key => { let P = prefMemo.get(key); if (P === undefined) { P = SPECIES_PREF[String(key).split('|')[0]] || null; prefMemo.set(key, P); } return P; };
    const speciesWeight = (entry, i, x, z, h, g) => {
      // a mix row's own altitude band (17 Nov, the user: "small conifers up to a certain point, then only the dwarf pines trees, then
      // the bushes and grass only"): [lo, hi, fade] - the weight fades to 0 over `fade` m outside it
      let a = 1; if (entry.alt) { const [lo, hi, f] = entry.alt, fd = Math.max(1, f || 40); a = h < lo ? Math.max(0, 1 - (lo - h) / fd) : h > hi ? Math.max(0, 1 - (h - hi) / fd) : 1; if (a <= 0) return 0; }
      const P = prefOf(entry.key);
      if (!P) return entry.w * a;
      let w = entry.w * a;
      const [lo, hi] = P.alt;
      const out = h < lo ? lo - h : h > hi ? h - hi : 0;
      w *= Math.max(0.25, 1 - out / 60 * 0.75);
      const n = vnoise(x, z, P.zone, i + 1);
      w *= 0.3 + 1.4 * n * n;
      if (P.ground && g && g[P.ground]) w *= 1.6;
      return w;
    };
    // the draw: r in [0,1) over the local weights at (x, z, h)
    // the weights are computed once per draw, not twice (W0c.30)
    const poolW = new Float64Array(16);
    const poolPick = (pool, r, x, z, h) => {
      const at = x !== undefined;
      const g = at ? groundAt(x, z, h) : null;
      let tot = 0;
      for (let i = 0; i < pool.length; i++) tot += poolW[i] = at ? speciesWeight(pool[i], i, x, z, h, g) : pool[i].w;
      if (!(tot > 0)) return -1;   // every species out of its altitude band here: no tree (the caller's gi -1)
      let acc = r * tot;
      for (let i = 0; i < pool.length; i++) { acc -= poolW[i]; if (acc <= 0) return i; }
      return pool.length - 1;
    };
    // a biome's pool over the SHAPE list: the mix's species (trees and the standing dead),
    // each species' proportion split over its subjects; an entry is { key, w, gi }
    const biomePools = new Map();   // shapes list -> mix name -> pool (the fill's SHAPE.list and the woodland's PROTO are two lists)
    const biomePool = (mixName, shapes) => {
      let byMix = biomePools.get(shapes); if (!byMix) biomePools.set(shapes, byMix = new Map());
      let P = byMix.get(mixName);
      if (P) return P;
      P = [];
      const M = BIO && BIO.mixOf(mixName);
      if (M && M.species) for (const [sp, o] of Object.entries(M.species)) {
        const subs = []; shapes.forEach((H, gi) => { if (H.key && H.key.split('|')[0] === sp) subs.push(gi); });
        const w = ((o && o.proportion !== undefined) ? o.proportion : 1) / Math.max(1, subs.length);
        if (w > 0) for (const gi of subs) P.push({ key: shapes[gi].key, w, gi, dead: (o && o.dead !== undefined) ? +o.dead : -1, alt: (o && Array.isArray(o.alt)) ? o.alt : null });   // dead: the mix's snag share, -1 none (G1975); alt: the row's altitude band (17 Nov)
      }
      byMix.set(mixName, P);
      return P;
    };
    // AND THE MAPS MUST HAVE LANDED BEFORE ANYTHING BAKES. treeWarm resolves on
    // the bytes; the leaf textures load after, on their own timers, and an
    // impostor atlas baked in between renders every card solid - the round
    // black blobs on every far hillside (TREE-IMPORT.md §6 trap 2, again).
    // So: warm, BUILD the subjects (which is what requests the maps), wait for
    // the maps, and only then plant. Both layers go through this one promise.
    let treeSettled = null;
    // THE ONE PREDICATE A PLANT OR A BAKE MAY READ: bytes AND maps in.
    // treeReady() is the bytes alone, and a plant taken on it bakes from
    // maps still in flight (B1, 2026-09-20 - see bakeImpostorAtlasNow).
    let treeMapsLanded = false;
    const treesSettled = () => treeMapsLanded;
    treeSettleOf = () => treeSettle();
    const treeSettle = () => {
      if (treeSettled) return treeSettled;
      if (typeof treeWarm !== 'function' || typeof treeMapsReady !== 'function')
        return (treeSettled = Promise.reject(new Error('no tree loader')));
      treeSettled = treeWarm().then(() => {
        // EVERY rung of every series, because a pack's coarse rung can wear a
        // map of its own (LOLIPOP's L3 is a card with its own texture), and a
        // map first requested after this promise is a map the bake never waits
        // for - measured as a normal sheet of solid cards over an empty albedo
        for (const ser of SERIES)
          for (const e of treeList()) {
            const S = e.sub, list = (S[ser] && S[ser].length) ? S[ser] : S.rungs;
            for (let r = 0; r < list.length; r++) treeBuild(THREE, e.key, r, ser);
          }
        return treeMapsReady();
      });
      return treeSettled;
    };
    treeSettle().then(() => { treeMapsLanded = true; }).catch(() => {});   // registered FIRST: every replant below reads it true

    // (hoisted above the woodland planter, 2026-09-21: the woodland's stands drew their
    // species from the WHOLE pool - a pine no mix names stood in every stand)
    // species name -> size multiplier (TREE_FILL.speciesSize, the world rail's tree cards); G2939: the user's look of 12 Oct
    const SP_SIZE = {"cedar_tree.glb": 1.3, "fir_tree_georgeous.glb": 1.3, "larch_tree.glb": 1.4, "realistic_fir_trees_pack_lods_gameready.glb": 1.25, "spruce_tree.glb": 1.2};
    const FILL = { ng: world.island ? 160 : 100,   // 10.2 m: "quite OK and balanced" by the user's eye (W0c.31; 112 at W0c.26); an island 6.4 m (G400: "MUCH too sparse")
      // the island's knobs (F8 > trees > from the map): coverage ramps from
      // `from` to `full` metres of canopy; a tree is canopy x gain over the
      // model's own height, clamped
      island: { from: 0.5, full: 6.0, gain: 1.3, min: 0.45, max: 2.4,   // 2026-09-22 (the user, against the airport reference: "our trees are too small"): gain 1.0 -> 1.3, the floor 0.3 -> 0.45
                // THE BIOME'S DENSITY (G454.12): a mix's trees per m2 (its bench `count` in its
                // `radius`) over the grid's, x biomeGain - 3.5 puts the conifer at the grid's full
                // density (as the G406 rule had it) and the other biomes in the bench's proportion
                biomeGain: 3.5, biomeWobble: 8 } };
    const ISLC = world.island && world.island.canopyAt ? world.island : null;
    // THE CODE AT A POINT (G454.12/13): the terrain type at the ground's own wobbled position
    // (the splat wobbles its cells `biomeWobble` m on a 23 m noise), the derived 12/13/14 by
    // slope and canopy on the point's own draw r - one function for the walk and the cover ring
    const ttypeAt = (x, z) => {
      if (!ISLC || !ISLC.ttype) return -1;
      const wob = FILL.island.biomeWobble || 0;
      const wx = wob ? x + (vnoise(x, z, 23, 5) - 0.5) * 2 * wob : x, wz = wob ? z + (vnoise(x + 77, z - 77, 23, 6) - 0.5) * 2 * wob : z;
      return ISLC.ttype[ISLC.cellAt ? ISLC.cellAt(wx, wz) : -1];
    };
    const codeAt = (x, z, r) => {
      const tt = ttypeAt(x, z); if (tt < 0 || !BIO) return -1;
      const sl = slopeAt(x, z);   // (TREE-WALK: asked once a point)
      return BIO.codeOf(tt, Math.atan(sl) * 180 / Math.PI, ISLC.canopyAt(x, z), r);
    };
    // 19 SUBALPINE (MOUNTAIN-VEG, 15 Nov 2026, BIOMES.subCode): heath and scrub above the height ramp take the subalpine MIX; the
    // ground's code is untouched (the splat, the grass's colour). The ramp's edge broken by a 140 m noise; the point's draw a hash
    // of its 1.37 m cell (no r: mixHere has none). tools/veg_bench.js plants the same. THE THINNING (BIOMES.subKeep): the high
    // summits, and a ridge top - the point's height over the mean of four taps at 110 m (read for a subalpine point only)
    if (BIO) {
      try { if (/[?&]subalpine=0/.test(location.search)) BIO.subOn = false; } catch (e) {}
      // WORLD-RAIL-VEG: the biomes read the splat's LIVE knobs (the world editor's cliff / old-forest / dense-scrub split moves
      // those; the recipe's copy never moved, so the planters kept the shipped split)
      BIO.ground = () => { const sp = groundApi.splat ? groundApi.splat() : null; return sp && sp.knobsLive ? sp.knobsLive() : null; };
      BIO.subAt = (code, x, z) => (!BIO.subOn || !(code === 2 || code === 7 || code === 14)) ? code
        : BIO.subCode(code, heightAt(x, z), vnoise(x, z, 140, 61), hsh(Math.floor(x * 0.731), Math.floor(z * 0.731) + 97));
      BIO.keepAt = (code, x, z, h) => {
        if (code !== BIO.SUBALPINE) return 1;
        const R = 110, m = (world.terrainH(x + R, z) + world.terrainH(x - R, z) + world.terrainH(x, z + R) + world.terrainH(x, z - R)) / 4;
        return BIO.subKeep(h, h - m);
      };
    }
    // FOREST-EDGE (the user 16 Nov; 28c_biomes KNOBS edge*): the signed distance to the forest's edge over the trees' own ground
    // (FOREST_FLOOR, no strip) - a tree inside it stands at the interior's canopy x the size ramp (walkRows). ?forestedge=0 = before
    const EDGE_CAN = 1000;   // a fill record's canopy over this is an edge tree's own (EDGE_CAN + canopy x its size): the build sizes it under the island's floor
    const edgeD = (BIO && BIO.edgeField && islRule && ISLC) ? BIO.edgeField((x, z) => world.treeGround(x, z) === world.SURFACE.FOREST_FLOOR && !world.treeAeroBlocked(x, z) && !premTreeEx(x, z)) : null;
    // (WS-117, the user 29 Nov: the new bushes and weeds kept to the forest's edge as it was - the field read the strips' clearances
    //  but never the 'no trees' polygons, and kept its tiles past an edit: now the polygons too, and TREE_FILL.replantBox / vegChanged clear it)
    if (edgeD) { try { if (/[?&]forestedge=0/.test(location.search)) BIO.edgeOn = false; } catch (e) {} }
    const biomeAt = (x, z, r) => BIO.mixHere(codeAt(x, z, r), x, z);
    // 18 LAKESHORE's MASK (G3430, BIOMES.SHORE): the land within shoreReach m of a drawn lake's line - drawnLakeSD, the
    // splat's own lsd field (+ inside, m) - its edge broken by shoreJit x the reach on a 17 m noise, under the bank's slope
    // (the steeper faces are the 17 rock bank); the cover ring plants the lake shore's rows there (BIO.shoreHere)
    if (BIO) BIO.shore = (x, z) => {
      const K = BIO.knobs(), R = K.shoreReach || 0, J = K.shoreJit || 0; if (!(R > 0)) return false;
      const sd = drawnLakeSD(x, z); if (sd > 0 || -sd > R * (1 + J)) return false;
      if (-sd > R * (1 + (vnoise(x, z, 17, 9) - 0.5) * 2 * J)) return false;
      const d = 4, sl = Math.hypot(world.terrainH(x + d, z) - world.terrainH(x - d, z), world.terrainH(x, z + d) - world.terrainH(x, z - d)) / (2 * d);
      return Math.atan(sl) * 180 / Math.PI < (K.shoreSlope !== undefined ? K.shoreSlope : (K.bankLo !== undefined ? K.bankLo : 22));
    };
    // WS-171 (7 Dec): the woodland's cone sides refused in the browser (TREE_FILL.coneStat), and a 'tree' event for the flight log
    let woodConeSkips = 0;
    const treeRecEvent = text => { try { if (typeof window !== 'undefined' && window.FLIGHT_REC && window.FLIGHT_REC.event) window.FLIGHT_REC.event('tree', null, text); } catch (e) {} };
    function plantWoodland() {
      // Undo the previous plant. The InstancedMeshes and the impostor atlas are
      // OURS and go; the geometry and materials of a real tree are NOT — they
      // belong to trees.js's build cache and are shared with anything else that
      // asks for that subject.
      for (const m of planted) { if (m.parent) m.parent.remove(m); if (m.dispose) m.dispose(); }
      for (const k of plantedKit) if (k && k.dispose) k.dispose();
      planted = []; plantedKit = [];
      // and the registers, OURS only - the streamer's entries stay
      for (const list of [nearChunks, impChunks])
        for (let i = list.length - 1; i >= 0; i--) if (list[i].own) list.splice(i, 1);
      // the fill's records live in the same register: leave them
      for (let i = ladderChunks.length - 1; i >= 0; i--) if (ladderChunks[i].own) ladderChunks.splice(i, 1);
      ladderChunks.ver++;

      PROTO = null;
      if (treesSettled() && typeof treeBuild === 'function') {
        try {
          // `parts` is L0 (what the impostor bakes from); `ladder` is every
          // rung of the series, dressed with its band - see ladderFor
          const memo = new Map();   // the band clones of this planting (ladderFor)
          const withLadder = key => {
            const col = treeList().find(e => e.key === key).col;
            const out = { series: SERIES.map(ser => ladderFor(key, ser, memo)),
                          dead: (col.place && col.place.dead) || 0, stand: standsMade(),
                          sink: (col.place && col.place.sink) || 0,
                          size: (col.place && col.place.size) || 1 };
            return Object.assign(out, { parts: out.series[0].parts });
          };
          const pool = treePool();
          PROTO = pool.length ? pool.map(p => Object.assign(withLadder(p.key), { w: p.w, key: p.key })) : null;
        } catch (e) { PROTO = null; }
      }
      if (PROTO) {
        // the chunk sphere trick applies to a real tree exactly as to a cone —
        // and chunkBounds is also what stashes userData.shape, which the
        // impostor bake reads for its ortho extent
        for (const P of PROTO) for (const S of P.series)
          for (const R of S.ladder) for (const q of R.parts) { chunkBounds(q.geo, CHW); plantedKit.push(q.depth, q.mat); }
      }

    // 3D tier: collapse every instance past NEAR_R. View-space length IS the
    // camera distance, so this costs one compare and needs no extra uniform.
    // The shadow pass renders through its OWN depth material, so the collapse
    // above never reaches it — that is why the near forest was measured being
    // submitted twice. Same radius, measured from the CG because the sun's
    // shadow camera follows the aircraft rather than the eye.
    const treeDepth = new THREE.MeshDepthMaterial({ userData: { progOwner: 'forest / near trees / shadow depth' }, depthPacking: THREE.RGBADepthPacking });
    treeDepth.onBeforeCompile = sh => {
      sh.uniforms.uNearB = uNear;
      sh.uniforms.uCam = uCam;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uNearB;\nuniform vec3 uCam;')
        .replace('#include <project_vertex>', '#include <project_vertex>\n' +
          BAND_ORIGIN_CAM + '\nif (bandD > uNearB) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);');
    };

    const cells = new Map(), woodHits = [];
    for (const T of P.concat(placedRecords())) {
      const cx = Math.floor(T.x / CHW), cz = Math.floor(T.z / CHW);
      const k = cx * 4096 + cz;
      let a = cells.get(k);
      if (!a) cells.set(k, a = { cx, cz, list: [] });
      a.list.push(T);
    }
    const trunkMat = nearOnly(worldLambert({ userData: { progOwner: 'forest / near trees / trunks (analytic)' }, color: C(0x584431) }));
    const canopyMat = nearOnly(worldLambert({ userData: { progOwner: 'forest / near trees / canopies (analytic)' }, vertexColors: true }));
    // Impostors carry NO trunk: 1.9 m tall and 0.4 m wide is a fifth of a pixel
    // at 450 m, which is the same argument that already switched trunks off at
    // 900 m — and a brown trunk cannot ride a per-species tint anyway.
    const impQuadW = impQuad(CHW);
    // one atlas per SERIES per side: the far band of a dead tree is a dead tree
    const impMatsFor = (P, fallbackGeo) => {
      const srcs = P ? P.series.map(S => S.parts) : [fallbackGeo], out = [];
      srcs.forEach((src, si) => {
        if (P && !P.series[si].made) { out.push(null); return; }   // TREE-SHEETS: no sheet for a series that is never dealt
        const gain = P ? impaOf(P.key) : 6;
        const at = (!P && noConeSheet()) || bakeImpostorAtlas(src, P ? { key: P.key, series: SERIES[si] } : null),
              m = impostorMat(at, FAR_WOOD, si, P ? tintUniformsOf(src) : null, gain);
        m.userData.depth = impostorDepth(at, si, false, gain);
        m.userData.farDepth = impostorDepth(at, si, true, gain);
        if (m.userData.farDepth)   // null under the W0.5b flag (no custom depth)
          (m.userData.farDepth.userData = m.userData.farDepth.userData || {}).cover = impostorDepth(at, si, 'cover', gain);
        plantedKit.push(m);                                            // the atlas is the cache's
        if (m.userData.depth) plantedKit.push(m.userData.depth);
        if (m.userData.farDepth) plantedKit.push(m.userData.farDepth);
        out.push(m);
      });
      return out;
    };
    // one group per prototype (the fallback keeps its two: cone and blob)
    if (PROTO) IMPA.room(PROTO);   // IMP-SHARE: the woodland plants first, so it makes the room
    const GROUPS = PROTO
      ? PROTO.map((P, gi) => ({ P, imp: impMatsFor(P, null), geo: null }))
      : [{ P: null, imp: impMatsFor(null, coneGeo), geo: coneGeo },
         { P: null, imp: impMatsFor(null, blobGeo), geo: blobGeo }];
    // a placed tree with a key goes to that subject's group; anything else
    // is the pool's weighted draw on its position
    // THE BIOME'S POOL FIRST (2026-09-21, the user: "some trees that I thought I rejected"):
    // a stand on a biome draws from that mix's species like the fill; only where no mix
    // names the ground (or the pack has no biomes) does the whole pool stand
    const drawOf = T => {
      const r = hsh(Math.round(T.x * 3.7), Math.round(T.z * 5.3));
      const mix = biomeAt(T.x, T.z, hsh(Math.round(T.x * 2.1), Math.round(T.z * 4.3)));
      if (mix) { const P = biomePool(mix, PROTO); if (P.length) { const E = P[poolPick(P, r, T.x, T.z, T.h)]; T.mixDead = E.dead; return E.gi; } }
      return poolPick(PROTO, r, T.x, T.z, T.h);
    };
    const groupOf = T => PROTO
      ? ((T.key && PROTO.findIndex(Q => Q.key === T.key) >= 0) ? PROTO.findIndex(Q => Q.key === T.key) : drawOf(T))
      : (T.sp < 2 ? 0 : 1);
    plantedKit.push(trunkMat, canopyMat);
    for (const cell of cells.values()) {
      const ox = (cell.cx + 0.5) * CHW, oz = (cell.cz + 0.5) * CHW;
      const lists = GROUPS.map(() => []);
      for (const T of cell.list) lists[groupOf(T)].push(T);
      const mk = (geo, mat, n, shadow) => {
        if (!n) return null;
        const m = new THREE.InstancedMesh(geo, mat, n);
        m.position.set(ox, 0, oz); if (m.updateMatrix) { m.matrixAutoUpdate = false; m.updateMatrix(); }   // static (PERF 2026-09-23, as the fill's)
        m.renderOrder = -1;   // occluders first (ORDER_NOTE)
        if (shadow) { m.castShadow = true; m.receiveShadow = true; }
        return m;
      };
      const hd = CHW * Math.SQRT1_2;        // chunk half-diagonal
      // a real tree carries its own trunk as a PART, so the shared trunk
      // cylinder is only built for the fallback
      const trunks = PROTO ? null : mk(trunkGeo, trunkMat, cell.list.length, false);

      // ONE SIDE OF THE CHUNK: conifer or broadleaf. Every series gets its own
      // rung meshes and its own impostor mesh, all at capacity n - which series
      // an instance is drawn as is decided once, by the mix, and the rung by the
      // partition as the aircraft moves. A series nobody was assigned to costs
      // one empty mesh per part and is never submitted.
      const side = (list, P, impM, fallbackGeo) => {
        const n = list.length;
        if (!n) return null;
        // ONE IMPOSTOR MESH FOR THE SIDE (PERF 2026-09-23 - see IMPA): every series, each instance its layer
        const mkImp = () => { const mi = impMerged(impQuadW, IMPM().wood, n);
          mi.position.set(ox, 0, oz); if (mi.updateMatrix) { mi.matrixAutoUpdate = false; mi.updateMatrix(); }
          if (IMPM().far) farRegister(mi, IMPM().far); mi.userData.ser = 0; return mi; };
        if (!P) {                                            // the cone
          // WS-171 (7 Dec): no cones in the game - in the browser the woodland waits for its trees (the replant on the
          // settle), as an empty side does; the cone and blob are the node gates' payload-less world only
          if (HOSTB) { woodConeSkips++; return null; }
          const m = mk(fallbackGeo, canopyMat, n, true);
          m.customDepthMaterial = TSL_ON ? null : treeDepth;
          return { n, meshes: [m], imps: [mkImp()], lay: [layerOf(impM[0])], rec: null, ser: null };
        }
        const ser = new Uint8Array(n);
        const cnt = [0, 0, 0];
        list.forEach((T, i) => { ser[i] = seriesOf(T.r, TREE_MIX.mixDead && T.mixDead >= 0 ? T.mixDead : P.dead, P.stand); cnt[ser[i]]++; });
        cnt.forEach((c, si) => sheetNeed(P.key, si, c, layerOf(impM[si])));
        const rec = { n, mats: new Float32Array(n * 16), pos: new Float32Array(n * 3), ser,
                      buf: [], rungs: [], x: ox, z: oz, own: true, key: P.key };   // key: TREE_LOD.find's (G1110)
        const meshes = [], imps = [];
        P.series.forEach((S, si) => {
          rec.buf.push(S.ladder.map(() => new Float32Array(cnt[si] * 16)));
          rec.rungs.push(S.ladder.map(() => []));
          if (!cnt[si]) { imps.push(null); return; }
          S.ladder.forEach((R, ri) => { const sh = rungShared(rec.buf[si][ri], cnt[si]); for (const q of R.parts) {
            const m = mk(q.geo, q.mat, cnt[si], true);
            m.instanceMatrix = sh.im; m.instanceColor = sh.ic;   // G1200: the rung's parts share them (rungShared)
            m.customDepthMaterial = q.depth;
            // THE COLOUR BUFFER IS ALLOCATED AT CAPACITY (rungShared), before the
            // count is parked at 0: r128's setColorAt sizes it from the live
            // count on first use, and a mesh parked first got an EMPTY buffer
            // - every colour write landed nowhere and the shader read zero.
            // The whole near tier was black through two rounds of shading
            // work aimed at the lights. (r128 has no setColorAt on capacity.)
            m.count = 0; m.visible = false;
            m.userData.ser = si;              // which series, for the probes
            rec.rungs[si][ri].push(m);
            meshes.push(m);
          } });
        });
        imps.push(mkImp());
        return { n, meshes, imps, lay: impM.map(layerOf), rec, ser, cnt, scaleY: P.series.map(S => S.scaleY), sink: P.sink, size: P.size };
      };
      const HS = GROUPS.map((G, gi) => side(lists[gi], G.P, G.imp, G.geo));

      const fill = (H, list) => {
        if (!H) return;
        const at = [0, 0, 0];                              // per-series write index
        list.forEach((T, i) => {
          const w = T.r, sp = T.sp;
          q.setFromAxisAngle(up, w * 6.283);
          if (PROTO) { const s = T.placed ? H.size * T.size : sizeOf(H.size, w); sv.set(s, s, s); }
          else sv.set(T.s * (0.86 + w * 0.28), T.s * (0.9 + w * 0.3), T.s * (0.86 + w * 0.28));
          // BURIED BY THE COLLECTION'S OWN `sink`: the packs model the root
          // flare, and a tree standing on its roots reads as fallen over. The
          // bench's dial, scaled with the instance as the bench scales it.
          pv.set(T.x - ox, T.h - 0.05 - (H.sink || 0) * sv.y, T.z - oz);   // chunk-local
          // the species shapes are the CONE's - a real tree has its own
          if (!PROTO) {
            if (sp === 1) { sv.x *= 0.78; sv.z *= 0.78; sv.y *= 1.15; }        // pine: tall, narrow
            else if (sp === 3) sv.multiplyScalar(0.82);                        // birch: slighter
            else if (sp === 4) { sv.y *= 0.72; sv.x *= 1.18; sv.z *= 1.18; }   // willow: low, wide
          }
          const si = H.ser ? H.ser[i] : 0;
          // the stand series is drawn stretched - the dial, not the bake
          if (H.scaleY) sv.y *= H.scaleY[si];
          m4.compose(pv, q, sv);
          if (trunks) trunks.setMatrixAt(i, m4);
          // a baked tree wears its own colour; tinting it again would paint one
          // green over the whole stand
          if (PROTO) { const k = treeVary(T.x, T.z); c3.setRGB(k, k, k); }
          else c3.copy(SPC[sp][0]).lerp(SPC[sp][1], w);
          if (H.rec) {
            // the partition record, indexed as the SERIES sees it
            m4.toArray(H.rec.mats, i * 16);
            H.rec.pos.set([T.x, T.h, T.z], i * 3);
            const j = at[si]++;
            for (const band of H.rec.rungs[si]) for (const m of band) m.setColorAt(j, c3);
          } else for (const m of H.meshes) { m.setMatrixAt(i, m4); m.setColorAt(i, c3); }
          // the side's one impostor mesh: every tree, its series' layer
          // (G1461, SOFT-GPU: the one mesh is the LAST entry - side() pushes a null per empty series before it, and with
          // TREE_MIX.furnished 1 the stand series is never dealt, so imps[0] was null in EVERY side and the planting threw)
          const mi = H.imps[H.imps.length - 1]; mi.setMatrixAt(i, m4); mi.setColorAt(i, c3); mi.geometry.attributes.aLayer.array[i] = H.lay[si];
        });
      };
      HS.forEach((H, gi) => fill(H, lists[gi]));
      // G1330: the cell's trunks (a physics tree's drawn trunk above its core cylinder)
      if (HITS) HS.forEach((H, gi) => { if (!H || !H.rec) return; const L = lists[gi];
        const a = new Float32Array(H.rec.n * 5); trunksOf(H.rec, a, 0, i => (L[i].phys ? L[i].h + 4.6 * L[i].s : -Infinity)); woodHits.push(a); });
      for (const H of HS) if (H) for (const mi of H.imps) if (mi) mi.geometry.attributes.aLayer.needsUpdate = true;

      const all = [trunks];
      for (const H of HS) if (H) all.push(...H.meshes, ...H.imps);
      // THE CHUNK'S OWN SPHERE (PERF 2026-09-23 - the fill's note): the trees' local box plus the
      // largest tree's reach, on every mesh of the chunk, so r186 never unions the inflated ball
      { let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity, tr = 0;
        for (const L of lists) for (const T of L) { const x = T.x - ox, z = T.z - oz; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; if (T.h < y0) y0 = T.h; if (T.h > y1) y1 = T.h; }
        for (const m of all) { const sh = m && m.geometry && m.geometry.userData && m.geometry.userData.shape; if (sh) tr = Math.max(tr, Math.abs(sh.cy) + sh.r); }
        if (isFinite(x0) && THREE.Sphere) { const sph = new THREE.Sphere(new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + Math.max(tr, 40) * 2.5);
          for (const m of all) if (m) m.boundingSphere = sph; } }
      const rungSet = PROTO ? new Set([].concat(...HS.map(H => (H && H.rec) ? H.meshes : []))) : null;   // the partition's: parked, out of the graph
      for (const m of all) {
        if (!m) continue;
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
        if (!(rungSet && rungSet.has(m))) scene.add(m);
        planted.push(m);
      }
      // the partitioned meshes are managed by the partition alone (visibility
      // included); the fallback and the impostors ride the chunk registers
      if (PROTO) {
        for (const H of HS) if (H && H.rec) ladderChunks.push(H.rec);
        ladderChunks.ver++;
      } else {
        nearChunks.push({ m: [trunks].concat(...HS.map(H => H ? H.meshes : [])),
                          x: ox, z: oz, r: NEAR_R + hd, own: true });
      }
      impChunks.push({ m: [].concat(...HS.map(H => H ? H.imps : [])).filter(Boolean),
                       x: ox, z: oz, r: FAR_WOOD + hd, own: true });
    }
    // G1330: the woodland's trunks, one set (none for the cone fallback: the core's cylinders stand alone there)
    if (HITS) { let n = 0; for (const a of woodHits) n += a.length; const all = new Float32Array(n); n = 0; for (const a of woodHits) { all.set(a, n); n += a.length; }
      if (n) HITS.set('wood', all); else HITS.drop('wood'); }
    }                                     // ---- end plantWoodland

    let lodTick = 0, lodVer = -1;
    // TREE-CAP: a record's triangles per tree of the rung each edge ends, per series: L0's edge ends rung 0 (2+ rungs),
    // L1's rung 1 (3 rungs), uNear the series' last rung (any: a 1-rung series spans the near tier, a 2-rung one's L1
    // runs to uNear)
    const recTris = rec => rec.capTris || (rec.capTris = rec.rungs.map(L => {
      const t = b => { let s2 = 0; for (const m of L[b] || []) { const g = m.geometry; s2 += (g.index ? g.index.count : g.attributes.position.count) / 3; } return s2; };
      return [L.length >= 2 ? t(0) : 0, L.length >= 3 ? t(1) : 0, L.length ? t(L.length - 1) : 0]; }));
    const capApply = eye => {
      const C = TREE_CAP, t0 = performance.now();
      if (!C.nom) C.nom = [LOD_U[0].value, LOD_U[1].value, uNear.value];
      const reach = C.nom[2] + uFadeW.value * 0.5, NB = Math.ceil(reach) + 1;   // (the row's reach: a pulled edge must see what would bring it back)
      if (!C.h || C.h[0].length < NB) C.h = [0, 1, 2].map(() => new Float64Array(NB)); else for (const a of C.h) a.fill(0);
      const h0 = C.h[0], h1 = C.h[1], h2 = C.h[2];
      // the triangles each rung would carry, by 1 m of distance from the eye (the partition's 3-D distance, its cells)
      for (const rec of ladderChunks) {
        if (recNear(recBox(rec), eye) > reach) continue;   // (WS-635 (a): the box decides; the grid only for a record in reach)
        const G = recGrid(rec), T = recTris(rec), pos = rec.pos, ser = rec.ser;
        const cx0 = Math.max(0, Math.floor((eye[0] - reach - G.x0) / PCELL)), cx1 = Math.min(G.nx - 1, Math.floor((eye[0] + reach - G.x0) / PCELL));
        const cz0 = Math.max(0, Math.floor((eye[2] - reach - G.z0) / PCELL)), cz1 = Math.min(G.nz - 1, Math.floor((eye[2] + reach - G.z0) / PCELL));
        for (let cz = cz0; cz <= cz1; cz++) for (let cx = cx0; cx <= cx1; cx++) {
          const c = cz * G.nx + cx;
          for (let o = G.start[c], oe = G.start[c + 1]; o < oe; o++) {
            const i = G.order[o], w = T[ser[i]]; if (!w) continue;
            const dx = pos[i * 3] - eye[0], dy = pos[i * 3 + 1] - eye[1], dz = pos[i * 3 + 2] - eye[2];
            const d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d >= NB) continue;
            h0[d | 0] += w[0]; h1[d | 0] += w[1]; h2[d | 0] += w[2];
          }
        }
      }
      // each edge: where its rung's budget is spent, counted from the edge before (the row's edge when it is not)
      const N = C.nom, e = N.slice(), H = [h0, h1, h2];
      for (let k = 0; k < 3; k++) {
        const from = k ? Math.floor(e[k - 1]) : 0;
        if (C.tris[k] < Infinity) { let cum = 0; for (let b = from; b < Math.min(NB, Math.ceil(N[k])); b++) { cum += H[k][b]; if (cum > C.tris[k]) { e[k] = Math.max(10, b); break; } } }
        if (k) e[k] = Math.max(e[k - 1], e[k]);
      }
      const U = [LOD_U[0], LOD_U[1], uNear];
      for (let k = 0; k < 3; k++) { const cur = U[k].value; if (Math.abs(e[k] - cur) > C.hold || (e[k] === N[k] && cur !== N[k])) U[k].value = e[k]; }
      if (LOD_U[1].value < LOD_U[0].value) LOD_U[1].value = LOD_U[0].value;
      if (uNear.value < LOD_U[1].value) uNear.value = LOD_U[1].value;
      C.last = { want: e, ms: +(performance.now() - t0).toFixed(3) };
    };
    lodUpdate = cg => {
      IMPA.frame();   // the arrays' mips after a bake, the tint dials into the layer table (PERF 2026-09-23)
      const ex = uCam.value.x, ez = uCam.value.z;
      for (const list of [nearChunks, impChunks]) for (const t of list) {
        const dx = t.x - cg[0], dz = t.z - cg[2];
        let on = dx * dx + dz * dz < t.r * t.r;
        // AND NOTHING LEFT TO DRAW (PERF 2026-09-23): the chunk's nearest ground point from the eye past the
        // distance at which its shader has collapsed every instance (2D: the shader's 3D distance is longer)
        if (on && t.lim) { const nx = Math.max(Math.abs(t.x - ex) - t.half, 0), nz = Math.max(Math.abs(t.z - ez) - t.half, 0), L = t.lim(); on = nx * nx + nz * nz < L * L; }
        for (const m of t.m) if (m) m.visible = on;
      }
      // the ladder partition, on its cadence - and only for chunks that can
      // hold a live instance of any rung at all
      // FROM THE EYE, like the shader band. The partition measured from the
      // CG and the band from the camera; with the chase camera 30 m behind
      // the aircraft, a tree in between was dealt to one rung by the
      // partition and collapsed by that rung's band - a gap that moved with
      // the aeroplane, on top of the slicing.
      const eye = [uCam.value.x, uCam.value.y, uCam.value.z];
      // WS-635 (a): under the loading screen's slice (FLYDIY_SLICE, app.js settle) the walk below is CUT AT THE SLICE'S END and
      // goes on at the next call, from the record it stopped at (a record is dealt once a walk: rec.lodW = the walk's number),
      // at the walk's own eye - one walk dealt 1.2 s in one call on the HP (Perf Lead's loading profile). While it is open,
      // lodAt holds LODW.MARK: a dial that re-partitions (fade, edges, cap: lodAt = null) opens a new walk, and so do the eye
      // past lodMove of the walk's and, with the cap on (its edges read every record), a record added or dropped; four such
      // restarts in a row finish the walk whole (a guard). Flight has no slice: the whole walk at once, as before; a walk
      // left open when the slice goes is finished whole there. ?lodslice=0: the whole walk under the slice too
      const SLw = LODW.on && typeof window !== 'undefined' && window.FLYDIY_SLICE && window.FLYDIY_SLICE.until ? window.FLYDIY_SLICE : null;
      if (lodAt === LODW.MARK && !SLw) lodAt = null;
      if (SLw && (lodAt === LODW.MARK || lodTick % LOD_TICK === 0 || !lodAt || ladderChunks.ver !== lodVer ||
                  Math.hypot(eye[0] - lodAt[0], eye[1] - lodAt[1], eye[2] - lodAt[2]) > lodMove())) {
        lodTick++;
        const open = lodAt === LODW.MARK;
        const fresh = !open || Math.hypot(eye[0] - LODW.eye[0], eye[1] - LODW.eye[1], eye[2] - LODW.eye[2]) > lodMove() || (capOn() && ladderChunks.ver !== LODW.ver);
        if (fresh) {
          LODW.restarts = open ? LODW.restarts + 1 : 0; LODW.gen++; LODW.eye = eye; LODW.ver = ladderChunks.ver; LODW.walks++;
          if (capOn()) capApply(eye);
          LODW.reach = uNear.value + uFadeW.value * 0.5;
        }
        lodAt = LODW.MARK;
        const E = LODW.eye, reach = LODW.reach, whole = LODW.restarts >= 4;
        let did = 0, cut = false;
        for (const rec of ladderChunks) {
          if (rec.lodW === LODW.gen) continue;
          if (did && !whole && performance.now() >= SLw.until) { cut = true; break; }
          rec.lodW = LODW.gen; did++;
          if (recNear(recBox(rec), E) > reach) { if (!rec.parked) { parkChunk(rec); rec.parked = true; } continue; }
          rec.parked = false;
          partitionChunk(rec, E);
        }
        if (cut) { LODW.cuts++; return; }
        lodAt = E; lodVer = ladderChunks.ver; LODW.restarts = 0;
        return;
      }
      if (SLw) { lodTick++; return; }
      const moved = !lodAt || Math.hypot(eye[0] - lodAt[0], eye[1] - lodAt[1], eye[2] - lodAt[2]) > lodMove();
      if (lodTick++ % LOD_TICK === 0 || moved || ladderChunks.ver !== lodVer) {
        lodAt = eye; lodVer = ladderChunks.ver;
        // G1114.1: a record is in reach when its trees' box comes within uNear + the window of the eye (it was the
        // chunk's CENTRE within uNear + the woodland's 2 km half-diagonal - every chunk within ~1.5 km walked whole),
        // and one out of reach is parked ONCE (it was re-parked, every mesh of it, at every refresh)
        if (capOn()) capApply(eye);   // TREE-CAP (before the deal: spanFor reads the edges)
        const reach = uNear.value + uFadeW.value * 0.5;
        for (const rec of ladderChunks) {
          if (recNear(recGrid(rec), eye) > reach) { if (!rec.parked) { parkChunk(rec); rec.parked = true; } continue; }
          rec.parked = false;
          partitionChunk(rec, eye);
        }
      }
    };
    yield 'trees';
    // PERF-WORLDBUILD (24 Nov 2026): UNDER A HOST'S BUDGET THE TREE PACKS MEET THE GPU BEFORE THE PLANTING THAT BAKES THEM.
    // plantWoodland bakes the impostors' atlases, and the bake's draws were the tree models' FIRST: three uploaded their maps
    // (377 ms) and their buffers (115-142 ms) at those draws - a 650-750 ms task of the live garage, the worst left (PERF-LEAD's
    // profiles, 23-24 Nov: plantWoodland < impMatsFor < bakeImpostorAtlas < bakeImpostorAtlasNow < drawAll). treeWarmPlan lists
    // what the bakes will draw - every series' L0 build of the pool's packs (treeBuild's own cache: what ladderFor hands the
    // bake): its maps, its geometry in batches of 16 MB - and each is handed to the GPU alone (a map: initTexture; a batch:
    // assets.js GPU_ONLY_GEO.upload). The bake then only draws; its own code - its layers' order, its sheets' checks - is
    // untouched. WHERE: the tree maps land by a promise (treeSettle), and on a cold load that is AFTER this step - the first
    // planting below stands cones and the real one is the replant queued after the build (afterBuild(plantWoodland)): that
    // is where the bake ran in every row, and where round eight's first form (here only) never fired. So: here a step each
    // when the maps are already in (a warm cache), and before the queued replant a tick each otherwise (treeWarmTicks; the
    // after-build queue waits for it, so what is queued behind the replant still runs after it).
    // scene.userData.treeWarm = { via: 'build' | 'after', packs, tex, geo, bytes, done } for a host's log.
    const treeWarmOn = () => HOSTB && !!renderer && typeof renderer.initTexture === 'function' && treesSettled() && typeof treeBuild === 'function';
    const treeWarmPlan = via => {
      const tw = { via, packs: 0, tex: 0, geo: 0, bytes: 0, done: false }, texs = [], batches = [];
      const seenT = new Set(), seenG = new Set(); let batch = [], bb = 0;
      const gbytes = g => { let b = 0; for (const k in g.attributes) { const at = g.attributes[k]; if (at && at.array) b += at.array.byteLength; } if (g.index && g.index.array) b += g.index.array.byteLength; return b; };
      for (const p of treePool()) for (const ser of SERIES) {
        if (!standsMade() && ser === 'stand') continue;   // TREE-SHEETS: not baked, not drawn - not uploaded either
        let B0 = null; try { B0 = treeBuild(THREE, p.key, 0, ser); } catch (e) { B0 = null; }
        if (!B0 || !B0.parts) continue;
        tw.packs++;
        for (const q of B0.parts) {
          const mt = q.mat, cand = [];
          if (mt) { for (const k in mt) cand.push(mt[k]); if (mt.uniforms) for (const k in mt.uniforms) cand.push(mt.uniforms[k] && mt.uniforms[k].value); }
          for (const t of cand) if (t && t.isTexture && t.image && !seenT.has(t)) { seenT.add(t); texs.push(t); }
          const g = q.geo;
          if (g && g.attributes && !seenG.has(g)) { seenG.add(g); const b = gbytes(g); if (batch.length && bb + b > 16777216) { batches.push(batch); batch = []; bb = 0; } batch.push(g); bb += b; tw.bytes += b; }
        }
      }
      if (batch.length) batches.push(batch);
      scene.userData.treeWarm = tw;
      return { tw, texs, batches };
    };
    const treeWarmTex = (W, t) => { try { renderer.initTexture(t); W.tw.tex++; } catch (e) {} };
    const treeWarmGeo = (W, b) => { try { const GUP = typeof GPU_ONLY_GEO === 'function' && typeof GPU_ONLY_GEO.upload === 'function' ? GPU_ONLY_GEO : null; if (GUP) W.tw.geo += GUP.upload(renderer, b) | 0; } catch (e) {} };
    // (the after-build form: a map or a batch a task, then `then`; with no host budget, or on any failure, `then` at once)
    const treeWarmTicks = () => new Promise(res => {
      let W = null; try { W = treeWarmOn() ? treeWarmPlan('after') : null; } catch (e) { W = null; console.warn('trees: the packs\' early upload: ' + (e && e.message)); }
      if (!W) { res(); return; }
      let i = 0, j = 0;
      const tick = () => {
        if (i < W.texs.length) treeWarmTex(W, W.texs[i++]); else if (j < W.batches.length) treeWarmGeo(W, W.batches[j++]);
        if (i < W.texs.length || j < W.batches.length) setTimeout(tick, 0); else { W.tw.done = true; res(); }
      };
      setTimeout(tick, 0);
    });
    if (treeWarmOn()) {
      try {
        const W = treeWarmPlan('build');
        for (const t of W.texs) { yield 'trees: a texture'; treeWarmTex(W, t); }
        for (const b of W.batches) { yield 'trees: the geometry'; treeWarmGeo(W, b); }
        W.tw.done = true;
        yield 'trees: the planting';
      } catch (e) { console.warn('trees: the packs\' early upload: ' + (e && e.message)); }
    }
    plantWoodland();
    // ONE CALL, AND IT WAS THE WHOLE OF W0c'S LAST MILE. Everything else was
    // written and gated: the payload, the codec, the loader, the switch above.
    // Nothing fetched the bytes, so treeReady() was false at every boot and the
    // world drew the 14-triangle cone it has drawn since W17. A rejection is
    // the asset-absent path and already handled — the cone stays.
    if (!treesSettled())
      treeSettle().then(() => afterBuild(HOSTB ? (() => treeWarmTicks().then(plantWoodland, plantWoodland)) : plantWoodland)).catch(() => {});

    // ---- W13 dense fill: the collidable set is a 64 m stage-2 grid, so
    // stands render sparse even with the clump layer. This plants
    // render-only canopies on a ~9 m jittered grid wherever the biome
    // classifier says FOREST_FLOOR, streamed in 1024 m chunks around the
    // aircraft. Canopies only — no trunks, no shadows, no physics: cheapest
    // possible trees, per the design call that collision only matters at the
    // strips, which keep their exclusion margins here.
    // W17: the grid went 13.1 -> 9.1 m (2.05x the trees) and the streamed ring
    // came in from 5.6 to 4.1 km — the ring edge is no longer hidden by the
    // 5.2 km fog wall but by the terrain's canopy texture taking over under
    // ~74% fog. That trade is the whole point of the ladder: a mid-band tree
    // costs 2 triangles now, so the budget buys density. Chunk size stayed at
    // 1024 m deliberately — the generator's cost is per grid POINT, so halving
    // the spacing at a constant chunk size would have quadrupled the per-chunk
    // hitch (~3 -> 12 ms); at 2x it lands near 6 ms, which the burst budget
    // below still hides.
    yield 'fill';
    {
      // DENSITY IS A DIAL. NG is the fill grid per 1024 m chunk: 112 is the
      // W17 number (9.1 m spacing, ~11 000/km² before dropout), and a closed
      // conifer stand is 30-60 000/km². window.TREE_FILL.set(ng) re-grids
      // live - every chunk is evicted and regenerates - so the density the
      // machine can carry is measured, not guessed. The per-chunk cost is per
      // grid POINT, so the streamer's budget below is what hides a bigger NG.
      const CH = 1024, R_ACT = FAR_FILL + 100, R_DROP = FAR_FILL + 800;
      // ONE GRID, TWO PARTS (LOADING S3; G400's coarser far chunks, re-cut).
      // Every chunk walks the SAME NG grid: the BASE part is the even
      // sub-lattice (gx, gz both even - a quarter of the points, G400's far
      // density, everywhere out to R_ACT), the FILL part is the other three
      // quarters, added inside FILL_ACT and dropped past FILL_DROP. Nothing is
      // regenerated when a chunk comes near: its base stays, its complement
      // is added beside it, and the shader thins the complement with distance
      // (uThin) so the density never steps. The hash is keyed on the full
      // grid's index for both parts: the same point is the same tree.
      const FILL_ACT = uThin.value.y + CH * Math.SQRT1_2 + 100, FILL_DROP = FILL_ACT + 800;
      const BASE = 0, FILLP = 1;
      // 160 (6.4 m, ~21 000/km² before dropout): MEASURED on the RTX 3080 at
      // 1920x1080 in the densest stand, the frame with the specimen L2 in the
      // fill runs 25 ms at 112, 31 at 160, 36 at 224, 54 at 320 - against 17-21
      // at the strip with no near tree at all. 160 is where dense reads as
      // dense and the frame is still the game's; the dial is there to push it.
      let NG = FILL.ng, SP2 = CH / NG;
      // nearTree / the exclusions / the corridor live in forestHere now,
      // shared with the terrain's colour bake and the far canopy mask
      const coneF = new THREE.ConeGeometry(1.55, 5.0, 5, 1, true);
      coneF.translate(0, 2.75, 0);
      const blobF = new THREE.IcosahedronGeometry(1.9, 0);
      blobF.scale(1, 1.05, 1); blobF.translate(0, 2.3, 0);
      // same trick as the woodland layer: instances are stored relative to the
      // chunk centre and the shared bounding sphere is inflated to a chunk, so
      // three CAN cull these after all (it never could while the matrices held
      // world coordinates against a 2 m shared sphere).
      [coneF, blobF].forEach(g => chunkBounds(g, CH));
      const matF = nearOnly(worldLambert({ userData: { progOwner: 'forest / near trees / canopies (analytic, far)' }, vertexColors: true }));
      // the fill shapes are shorter than the woodland ones (no trunk under
      // them), so they get their own atlases rather than borrowing — the
      // impostor's size and centre height come straight off the source
      // geometry's bounding sphere, and a borrowed atlas would sit 1.2 m high
      const impQuadF = impQuad(CH), hdF = CH * Math.SQRT1_2;
      const chunks = new Map(), queue = [];
      // ================= G2930-G2934 (TREE-STREAM): NO HOLE, EVER =========
      // The user (2026-10-11): "far away, everything is OK, then there is a transition with nothing, then the more
      // detailed trees will load, eventually, per tile, and sometimes after a really long time". Inside the stand cards'
      // inner edge (stand_cards.js S.near, 4 km from the EYE) only this fill draws trees, and a chunk that was not BUILT
      // yet was bare ground: the cards were cut by distance alone. Three ways a chunk is unbuilt there: the ring has not
      // reached it (density 200 is ~40 000 grid points a chunk, the walk and the build ~100-180 ms of a 4 ms/frame budget),
      // an edit evicted it (every scenery-editor vegetation edit evicted the WHOLE 9 km ring: minutes to grow back), or
      // the eye is not where the ring was centred (the editor's free camera; the ring followed the aircraft).
      // RDY: the fill's readiness, one texel per 1 km chunk over the world's square - 1 where the chunk's base is built
      // AND its complement too wherever the eye can see the complement (uThin.y), 0 elsewhere. The stand cards read it
      // (impostorMat's `rdy`): an unready cell keeps its cards at ANY distance, a ready one dissolves them over
      // FILL.rdyS on the card's own hash (the fill is drawn at once: a second of both, never a frame of neither).
      // A cell going unready shows its cards at once (no ramp down).
      const RDY = (() => {
        const B = world.bounds; if (!B) return null;
        const ox = Math.floor(B.x0 / CH) - 1, oz = Math.floor(B.z0 / CH) - 1;
        const nx = Math.floor(B.x1 / CH) + 2 - ox, nz = Math.floor(B.z1 / CH) + 2 - oz;
        const want = new Float32Array(nx * nz), cur = new Float32Array(nx * nz), data = new Uint8Array(nx * nz);
        let tex = null;
        if (THREE.DataTexture && THREE.RedFormat !== undefined && THREE.UnsignedByteType !== undefined) {
          tex = new THREE.DataTexture(data, nx, nz, THREE.RedFormat, THREE.UnsignedByteType);
          tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.unpackAlignment = 1;   // rows of nx bytes
          tex.needsUpdate = true;
        }
        const g = THREE.Vector4 ? new THREE.Vector4(ox, oz, 1 / CH, 0) : { x: ox, y: oz, z: 1 / CH, w: 0 };
        const at = (cx, cz) => { const i = cx - ox, j = cz - oz; return (i < 0 || j < 0 || i >= nx || j >= nz) ? -1 : j * nx + i; };
        // the least readiness over the cells a world box touches (the stand cards' chunk: 2 x 2 of them); 0 off the grid
        const minIn = (x0, z0, x1, z1) => { let m = 1;
          for (let cz = Math.floor(z0 / CH), cz1 = Math.ceil(z1 / CH) - 1; cz <= cz1; cz++) for (let cx = Math.floor(x0 / CH), cx1 = Math.ceil(x1 / CH) - 1; cx <= cx1; cx++) {
            const i = at(cx, cz); m = Math.min(m, i < 0 ? 0 : cur[i]); }
          return m; };
        return { ox, oz, nx, nz, want, cur, data, tex, U: tex ? { tex: { value: tex }, g: { value: g } } : null, t: 0, moving: false, at, minIn };
      })();
      FILL.rdyS = FILL.rdyS || 1.2;        // the cards' dissolve over a chunk that just went ready, s
      FILL.urgentMs = FILL.urgentMs || 8;  // the step's budget while an edited chunk waits or a card stands in near the eye
      // TREE-PACE (A0 14 Dec, Perf Lead's read of the user's 1060 log: at 20-30 fps 330 chunks took 211 s to drain, trees at 8 km waited
      // 218 s): the step's budget was FILL.budgetMs A FRAME, so a slow frame rate got a smaller share of the clock - 4 ms a frame is 24 %
      // of the clock at 60 fps and 10 % at 25. It is now paced by TIME: budgetMs per 60th of a second since the last step (the share of the
      // clock a 60 fps machine gives it), up to paceMaxMs a frame; at 60 fps and above nothing changes. The builds a step scale with it
      // TREE-PACE-2 (A0 15 Dec): ONLY WHILE THE AIRCRAFT STANDS STILL. The user's 1660 log replayed through this streamer: the longer steps fill
      // the ring after a reveal (115 s against more than 120) but a taxiing frame's step went from 4.7 / 12 ms (p50 / p95) to 10.8 / 19, and in
      // low flight, the ring whole, they bought nothing (p95 9 -> 13 ms). Moving (over paceStillMps in the last paceStillS) = budgetMs a frame
      FILL.paceMaxMs = FILL.paceMaxMs || 10; FILL.paceStillMps = FILL.paceStillMps || 2; FILL.paceStillS = FILL.paceStillS || 1;
      // TREE-FLAT (Perf Lead 24 Dec, the 1060 / 3080 benches of 23 Dec): FLAT (FILL.budgetMs a frame) IS THE DEFAULT (the user, 24 Dec: 'Yes, fixed 4 ms'). TREE-PACE's
      // feedback gave a slow frame MORE fill, which kept it slow: 1060 Retro rolling w15 work 31.8-32.9 ms against 25.4-26.1 flat, low
      // over HOME 26-83 against 22.2-22.4, the 3080's steady-30 67 % against 87 %; the woods finish ~10 % later flat (243 -> 266 s).
      // ?treepace=pace (or =1) brings TREE-PACE back; ?treepace=0 (or =flat) is flat, as the old A/B URLs say. TREE_FILL.paceMode(m) live.
      // TV3 (A0 30 Dec, the user: "deliver a smooth brutus 5" - they fly it before the release; without their yes it goes back to 'flat'): 'room' (WS-836, below)
      // is the default; ?treepace=flat (or =0) is the flat 4 ms of 24 Dec, for comparing
      const TREE_PACE_DEFAULT = 'room';   // <- THE ONE LINE, THE USER'S CALL (24 Dec: 'Yes, fixed 4 ms' = 'flat'; TV3 30 Dec: 'room'): 'flat' the flat 4 ms, 'pace' TREE-PACE, 'room' TREE-ROOM
      { const q = typeof location !== 'undefined' && /[?&]treepace=([^&]*)/.exec(location.search || ''), v = q ? q[1] : '';
        FILL.paceMode = v === 'pace' || v === '1' ? 'pace' : v === '0' || v === 'flat' ? 'flat' : v === 'room' ? 'room' : TREE_PACE_DEFAULT; }
      FILL.pace = FILL.paceMode === 'pace';
      // WS-836 TREE-ROOM (Perf Lead 29 Dec, A0's evenness study: the flat 4 ms sits on 90-97 % of the pictures for the first ~2 min and pushes the
      // average over the 33-ms line; at 1 ms the 3080's 5K seat taxi went 88 -> 94 % on time, but the ring would take ~4x as long). ?treepace=room
      // (or TREE_PACE_DEFAULT = 'room', the user's call): THE FILL TAKES THE ROOM LEFT IN THE PICTURE - the opposite of TREE-PACE, a slow picture
      // gets LESS. The room = roomShare of the picture's length at the cap (the pacer's frameMs) less the frame's other work (the pacer's work
      // average less the fill's own average); moving: at least roomMinMs, at most budgetMs (the flat 4); standing: at most paceMaxMs. No reading
      // yet (the first frames, a rig's lockstep): the flat budget. fillRoomGrant is cut whole by GATE TREEROOM.
      FILL.roomShare = FILL.roomShare || 0.85; FILL.roomMinMs = FILL.roomMinMs || 1; FILL.roomAvg = 0;
      // ROOM-GRANT BEGIN
      const fillRoomGrant = (F, work, frame, moving) => {
        if (!(work > 0) || !(frame > 0)) return F.budgetMs;
        const room = F.roomShare * frame - Math.max(0, work - F.roomAvg);
        return Math.max(F.roomMinMs, Math.min(moving ? F.budgetMs : Math.max(F.budgetMs, F.paceMaxMs), room));
      };
      // ROOM-GRANT END
      // TREE-SETTLE (Perf Lead 24 Dec, option (b) for the user): under the loading screen's 'settle' step (app.js worldAtRest, the user's B9 rule: no
      // background loading in the garage or in flight) the woods take the rest of the step's slice (FLYDIY_SLICE.until), not the flat 4 ms a call -
      // flat, the step met its 1 500-update cap with the far queue still busy (ROUNDTRIP's rest at the stand, FRAMECOST's stand rows).
      // ON by default (A0 24 Dec, inside the user's B9 rule; the 3080 load table: the settle step +0.6 s cold / +0.7 s warm); ?treesettle=0 the flat 4 ms there too.
      // Never in flight (no slice there)
      FILL.settle = !(typeof location !== 'undefined' && /[?&]treesettle=0(?:&|$)/.test(location.search || ''));
      // TREE-FLAT: THE STEP'S UNITS (fillStep): a walk takes a row in segments of walkSeg lattice points (a fifth of the island's 160)
      FILL.walkSeg = FILL.walkSeg || 32;
      FILL.calm = typeof location !== 'undefined' && /[?&]plantcalm=1(?:&|$)/.test(location.search || '');   // OFF by default (cover_ring.js CALM, 20 Dec)
      FILL.calmMs = 0.5;   // PLANT-CALM (cover_ring.js; fillUpdate)
      FILL.urgentR = FILL.urgentR || 1200; // ...within this of the eye (the roll-out waits for 1.5 km: never at the reveal)
      // STALE, NOT EVICTED (G2931): an edit (a vegetation polygon, a mix dial, the density, a species' size) used to evict
      // every chunk - the trees went at once and grew back over minutes. Now a built part carries the generation it was
      // walked at (`ep`), an edit raises the generation it needs (ALL_GEN for the ring, c2.need for one chunk), and a
      // stale part STAYS DRAWN until its replacement is built: the swap is one frame. `hot` (an exclusion drawn over the
      // chunk) puts it at the head of the queue and on the urgent budget.
      let GEN = 1, ALL_GEN = 1;
      const needOf = c2 => Math.max(ALL_GEN, c2.need || 0);
      const stale = (c2, b) => !b || b.ep < needOf(c2);
      // G2933: what the ring measures of itself - need -> ready latency (ms and frames) of every part, the worst
      // and the count of parts that waited past FILL.lateS, the cards standing in now (near the eye, in total)
      FILL.lateS = FILL.lateS || 20;
      const LAT = { n: 0, sumMs: 0, maxMs: 0, maxFr: 0, late: 0, nearMaxMs: 0, standIn: 0, standInNear: 0, holes: 0, swaps: 0, frame: 0 };

      // ================= W0c.2: the fill draws the STAND rung ============
      // This layer plants a tree every 9 m, and inside the near band that is
      // thousands of them: a real LOD0 here is millions of triangles and the
      // layer simply could not use the payload. What it CAN use is the stand
      // series' L2 — the tree inside a wood, top third of the crown on a
      // stick, ~400-1600 triangles against 7 784-12 969 — which tree_prep.py
      // now generates by the bench's own rules. Same replant-on-arrival shape
      // as the woodland: the shapes live in a holder `gen` reads, the cone is
      // what it holds at boot, and when the payload lands the holder is
      // rebuilt and every live chunk evicted so it regenerates with the tree.
      // W0c.5: one shape per SERIES per side, the same mix as the woodland -
      // the fill's near band draws the CHEAPEST rung of whichever series the
      // instance was dealt, and its far band that series' own atlas
      const SHAPE = { list: [], real: false, kit: [] };
      const shapeFallback = geo => { const at = noConeSheet() || bakeImpostorAtlas(geo); return {
        dead: 0, series: [{ parts: [{ geo, mat: matF }],
                            imp: impostorMat(at, FAR_FILL), scaleY: 1, atlas: at }],
        white: false,
      }; };
      function setShapes() {
        for (const k of SHAPE.kit) if (k && k.dispose) k.dispose();
        SHAPE.kit = [];
        let real = null;
        if (treesSettled() && typeof treeBuild === 'function') {
          try {
            // THE FILL CLIMBS THE SAME LADDER AS THE WOODLAND. It used to
            // draw one rung - the cheapest the series had - across the whole
            // 450 m near tier, and for a pack whose chain ended in a crossed
            // billboard that card was the fill, by the ten thousand, at any
            // distance. Three bands, the generated rungs, one rule.
            const memo = new Map();   // the band clones of this fill (ladderFor)
            const forKey = key => {
              const col = treeList().find(e => e.key === key).col;
              const sub = treeList().find(e => e.key === key).sub;
              return { dead: (col.place && col.place.dead) || 0, stand: standsMade(), white: true,
                       sink: (col.place && col.place.sink) || 0,
                       size: (col.place && col.place.size) || 1,
                       h: (sub && sub.h) || 15,                    // the model's height, metres (W2: the canopy sizes it)
                       series: SERIES.map(ser => Object.assign(ladderFor(key, ser, memo), { imp: null })) };
            };
            const pool = treePool();
            real = pool.length ? pool.map(p => Object.assign(forKey(p.key), { w: p.w, key: p.key })) : null;
          } catch (e) { real = null; }
        }
        SHAPE.list = [];
        SHAPE.real = !!real;
        biomePools.clear();
        if (real) {
          // FREEZE C (Perf Lead 8 Dec): the layers this pool will take, ONE grow up front - not a grow (a copy of every layer so
          // far, 30 ms in the first visit's freeze) every few sheets while the world loads
          // VRAM-3 (Perf Lead 14 Dec, the user's GTX 1060 3GB log): the series of a tree without a stand / snag set of its own share
          // the rungs' parts, and bakeImpostorAtlas caches by parts - so the layers taken are the DISTINCT parts not baked yet, not
          // one a series. Counting one a series sized the arrays for 118 layers and 61 were taken: 2 x 651 MB at a 1024 sheet
          IMPA.room(real);
          for (const H of real) {
            H.series.forEach((S, si) => {
              for (const R of S.ladder) for (const q of R.parts) { chunkBounds(q.geo, CH); SHAPE.kit.push(q.mat, q.depth); }
              if (!S.made) return;                       // TREE-SHEETS: never dealt, no sheet (S.imp stays null)
              const at = bakeImpostorAtlas(S.parts, { key: H.key, series: SERIES[si] });
              const gain = impaOf(H.key);
              S.imp = impostorMat(at, FAR_FILL, si, tintUniformsOf(S.parts), gain);
              S.imp.userData.depth = impostorDepth(at, si, false, gain);
              S.imp.userData.farDepth = impostorDepth(at, si, true, gain);
              if (S.imp.userData.farDepth)   // null under the W0.5b flag
                (S.imp.userData.farDepth.userData = S.imp.userData.farDepth.userData || {}).cover = impostorDepth(at, si, 'cover', gain);
              // the complement's impostor: the same programs, the thinning ramp for
              // its uniform; it casts with the base's depth materials (the shadow
              // passes only see 1.4 km, where keep is 1)
              S.impFill = impostorMat(at, FAR_FILL, si, tintUniformsOf(S.parts), gain, uThin);
              S.impFill.userData.depth = S.imp.userData.depth; S.impFill.userData.farDepth = S.imp.userData.farDepth;
              SHAPE.kit.push(S.imp, S.impFill, S.imp.userData.depth, S.imp.userData.farDepth);   // the atlas is the cache's (dispose tolerates null)
            });
            SHAPE.list.push(H);
          }
        } else {
          for (const geo of [coneF, blobF]) {
            const sh = shapeFallback(geo);
            SHAPE.list.push(sh);
            SHAPE.kit.push(sh.series[0].imp);
          }
        }
        return !!real;
      }
      yield 'fill shapes';
      setShapes();
      yield 'fill ring';
      // THE STREAMER'S OWN CLOCK (W0c.30): what a chunk costs to generate,
      // split between the grid walk (classify, place, draw the species) and
      // the build (the matrices, the meshes) - TREE_FILL.stat() reads it
      const STAT = { gens: 0, walkMs: 0, buildMs: 0, lastMs: 0, maxMs: 0, frameMax: 0, trees: 0 };
      // THE WALK IS SLICED (W0c.30): `world.surface` is 2.4 us a call and a
      // chunk is 112 x 112 of them, so the walk alone is ~30 ms - the hitch.
      // It runs in rows, ROWS_PER_FRAME at a time, one frame after another,
      // and the build (the matrices, the meshes) follows in the frame the
      // walk finishes. The rule is unchanged: the same points, the same
      // order, the same draws; only the frame they land in differs.
      // ...AND BUDGETED (S3): the walk takes rows until FILL.budgetMs of the
      // frame is spent, and the build lands in the frame the walk finishes;
      // prewarm() runs the same step with a big budget under the roll-out
      // screen. At 60 m/s the ring needs ~8 ms of work a second; 4 ms a
      // frame is thirty times that.
      let PROBE = null;   // G1091: TREE_FILL.plants' list while it walks (x, z, 1 on the forest's rule / 0 the open ground's)
      // G1436 (METLA-TAXI): the walk reads the ground in a scope of BUILD READS (20_world.js buildReads) - a tree's
      // placement, read once: where a read would bake a raster tile lazily (Metlakatla's uncooked cells, which the
      // 9 km ring crosses from HOME) it takes the analytic composer instead (the raster to 1 cm), never a 1-1.6 ms bake
      // a tree's record in a walk: x, y, z, sp, the hash, the canopy, the mix's snag share (G1975)
      const FILL_REC = 7;
      const POLY_CAN = 12;   // G2935: a polygon's mix over ground the canopy map calls bare stands this tall (m), the stand cards' tree
      // TOWN-1 (2026-11-07, the user: "priority on the trees, because that's for me a bug, really"): THE TOWN'S TREES JOIN
      // THE FOREST. Metlakatla's record trees (its forest zones' planting, the placed tree objects) were the town's own
      // draw (render_premises buildTrees, G556): a 64 m cell's trees one THREE.LOD on the rungs' 0 / 60 / 132 m bands read
      // from the CELL's centre - a whole cell popping a rung at once, no impostor, no fade - and nothing past 900 m
      // (TREE_GONE), where the island's trees stand to 9 km on their impostors. Now the town hands its list here
      // (TREE_FILL.town) and each tree is walked into its fill chunk's BASE part as one more record: the same rungs, the
      // same partition and fades, the chunk's merged impostor, at the record's own place, yaw and size. The trunks stay
      // the town's (TH 'prem': the physics has them before the ring builds), so the fill keeps these out of its hits
      // (rec.town). ?towntrees=0: the town draws its own (render_premises), the before.
      // In the walk's record a town tree is x, y (the foot, the record's sink turned into the subject's), z, sp 0,
      // w = the yaw / 6.283 in [0, 1) (series 0: md 0, no snag), can = -size (the record's scale, not the map's), md 0
      const TOWN_T = new Map();   // 'cx,cz' -> [{ key, x, y, z, yaw, size, sink }] (world)
      let townGi = null, townGiOf = null;
      const townInto = (cx, cz, recs) => {
        const L = TOWN_T.get(cx + ',' + cz); if (!L || !SHAPE.real) return;
        if (townGiOf !== SHAPE.list) { townGiOf = SHAPE.list; townGi = new Map(SHAPE.list.map((H, gi) => [H.key, gi])); }
        for (const t of L) {
          const gi = townGi.get(t.key); if (gi === undefined) { STAT.townMiss = (STAT.townMiss || 0) + 1; continue; }
          const SH = SHAPE.list[gi], sy = t.size * ((SH.series[0] && SH.series[0].scaleY) || 1);
          const w = (((t.yaw % 6.283) + 6.283) % 6.283) / 6.283;
          recs[gi].push(t.x, t.y - (t.sink || 0) * t.size + (SH.sink || 0) * sy, t.z, 0, w, -t.size, 0);
        }
      };
      // TREE-FLAT: the streamer's segment of a row - { gx0, gx1, st }: st its walk (st.gx the point under way, st.town its town trees
      // in); null (every other walk) = whole rows. Set round one walk() by fillStep only
      let WSEG = null;
      function walk(cx, cz, recs, g0, g1, part) {
        // WS-171 (7 Dec): NO CONES IN THE GAME. The user: "never those polygonal trees, ever". In the browser a fill without
        // its real trees walks nothing - the chunk stands empty and the settle's evictAll regrows it with the trees; the cone
        // and blob stay for the node gates' payload-less world only (HOSTB false there)
        if (HOSTB && !SHAPE.real) { STAT.coneSkips = (STAT.coneSkips || 0) + 1; return; }
        PT.on = true;   // TREE-WALK: one point's answers asked once (PT), for this walk only
        try {
          if (!world.buildReads) return walkRows(cx, cz, recs, g0, g1, part);
          world.buildReads(1);
          try { return walkRows(cx, cz, recs, g0, g1, part); } finally { world.buildReads(-1); }
        } finally { PT.on = false; PT.x = NaN; }
      }
      function walkRows(cx, cz, recs, g0, g1, part) {
        if (BIO && BIO.hold && !BIO.held) { BIO.hold(true); try { return walkRows(cx, cz, recs, g0, g1, part); } finally { BIO.hold(false); } }   // the biomes' knobs once a pass (28c hold)
        const ng = NG, spc = CH / ng, st = WSEG && WSEG.st, ga = WSEG ? WSEG.gx0 : 0, gb = WSEG ? WSEG.gx1 : ng;
        if (part === BASE && g0 === 0 && ga === 0 && !PROBE && !(st && st.town)) { townInto(cx, cz, recs); if (st) st.town = true; }   // TOWN-1: the chunk's town trees, with its first row
        for (let gz = g0; gz < g1; gz++) for (let gx = ga; gx < gb; gx++) {
          if (st) st.gx = gx;   // (TREE-FLAT: a cold edge tile thrown out of this point reads it again from here - nothing of it is pushed before)
          // the base part is the even sub-lattice; the fill part the rest
          if (part === BASE ? ((gx | gz) & 1) : !((gx | gz) & 1)) continue;
          const ix = cx * ng + gx, iz = cz * ng + gz;
          if (hsh(ix, iz + 31) < 0.1) continue;
          const x = cx * CH + (gx + 0.5) * spc + (hsh(ix + 7, iz) - 0.5) * spc * 1.6;
          const z = cz * CH + (gz + 0.5) * spc + (hsh(ix, iz + 7) - 0.5) * spc * 1.6;
          const x0r = x, z0r = z;
          const pm = ISLC ? polyMix(x, z, BIO) : undefined;   // G2935: a polygon's own mix (undefined: no polygon speaks)
          const fh = forestHere(x, z);
          if (!fh && !(BIO && openHere(x, z)) && !(pm && polyGround(x, z))) continue;  // the forest's rule (the bake's too), the biome's open ground, or a polygon's mix
          if (premTreeEx(x, z)) continue;   // the world editor's "no trees" (G527)
          if (rockExpoAt(x, z) > 0.5) continue;   // MOUNTAIN-VEG 18 Nov, the user's yes (via ROCK-STUDY): no tree directly ON the stone (no larger zone; -1 while the bake runs = as today)
          if (fillPoolAt && ISLC && ISLC.ttype) { const t7 = ttypeAt(x, z); if ((t7 === 3 || t7 === 7) && fillPoolAt(x, z) > 0.5) continue; }   // not in a puddle
          // THE MAP'S COVERAGE (W2, 2026-09-14): on an island the canopy height
          // says how much of the grid stands - nothing below `from`, everything
          // above `full`, a ramp between - and rides with the record to size it.
          let can = 0, mixHere = null, floored = false, lift = 0, ksz = 1, MFx = null;   // ksz < 1: an edge tree, at ksz x its wood's canopy (EDGE_CAN)
          let band = null;
          if (ISLC) {
            can = ISLC.canopyAt(x, z);
            // FOREST-EDGE: inside the edge the interior's canopy x the ramp (young, medium, full), the NDVI's thinning lifted -
            // only with edgeIn (off by default since the user's read, 16 Nov eve: it made the deep forest denser)
            if (edgeD && BIO.edgeOn && fh && pm === undefined && BIO.knobs().edgeIn) { const d = edgeD(x, z);
              if (d < BIO.knobs().edgeOut) { lift = BIO.edgeLift(d); can = Math.max(can, BIO.edgeCanIn(ISLC.canopyAt, x, z) * BIO.edgeRamp(d)); } }
            // THE OUTWARD BAND (the user 16 Nov eve: the ramp did not "extend wooded zones" - a gradient outward): outside the
            // forest's ground, within the band's wandering reach (28c edgeBandAt), the WOOD's own trees - its mix read 10 m in
            // along the distance field's gradient - planted at the band's share, sized ksz of the wood's canopy (0.7 at the
            // line to a sapling at the reach), in clumps; past the reach the open ground's own rule as before
            if (edgeD && BIO.edgeOn && !fh && pm === undefined && BIO.edgeBandAt) { const d = edgeD(x, z);
              if (d < 0 && d > -BIO.edgeReachMax()) band = BIO.edgeBandAt(d, x, z); }
          }
          // a band point that its draw refuses (or with no wood behind it) falls back to the open ground's own rule below - the
          // band only adds trees (the same hash: planted where it is under the larger of the two shares)
          if (band && (hsh(ix + 13, iz + 29) > band.p || aeroAt(x, z))) band = null;
          if (band) {
            const d = edgeD(x, z), gx0 = edgeD(x + 6, z) - edgeD(x - 6, z), gz0 = edgeD(x, z + 6) - edgeD(x, z - 6), gl = Math.hypot(gx0, gz0) || 1;
            const xi = x + gx0 / gl * (-d + 10), zi = z + gz0 / gl * (-d + 10);
            const mI = BIO.mixAt(BIO.subAt(codeAt(xi, zi, hsh(ix + 21, iz + 23)), xi, zi)), MF = mI ? BIO.mixOf(mI).forest : null;
            if (MF && MF.count > 0) { mixHere = mI; can = Math.max(BIO.edgeCanIn(ISLC.canopyAt, xi, zi), MF.canopyFloor || 0, 4); ksz = band.k; } else band = null;
          }
          if (band) { /* the band's tree: planted below */ } else if (ISLC) {
            // THE RULE (G406, the user: "with the crazy amount of layers we have, we
            // should be able to be quite clever"): the TERRAIN TYPE says what kind of
            // stand can be here (forest full, scrub half, muskeg a stunted few, heath
            // almost none, rock/sand/water none); the CANOPY says how much of it stands
            // (the ramp) and how tall; NDVI is the vigour (a weak stand thins); a slope
            // over 35 deg thins to a third. Species stay the pool's (altitude, wet, steep).
            let kind = 1.0;
            if (ISLC.ttype) {
              // THE BIOME (G454.12): the code at the ground's own wobbled position, derived as
              // the shader derives it, names the mix; the mix's density over the grid's is the
              // kind, its species the pool (codeAt / biomeAt below - the cover ring's too)
              const tt = ttypeAt(x, z);
              if (BIO) {
                const cd = pm !== undefined ? -1 : BIO.subAt(codeAt(x, z, hsh(ix + 21, iz + 23)), x, z);   // (19 SUBALPINE: the vegetation's code)
                mixHere = pm !== undefined ? pm : BIO.mixAt(cd);   // (BIO.mixHere, with the polygon read once)
                kind = mixHere ? Math.min(1, BIO.density(mixHere) * spc * spc * FILL.island.biomeGain) : 0;
                // 18 LAKESHORE's trees (17 Nov, the user's lush lake borders: "the deciduous trees we have (le bouleau etait bien) in the
                // mix"): on the lake's band (BIO.shoreHere) the lakeshore mix plants when it has a stand of its own (forest.count)
                if (pm === undefined && BIO.shoreHere && BIO.SHORE !== undefined) { const sm = BIO.mixAt(BIO.SHORE), sF = sm && BIO.mixOf(sm).forest;
                  if (sF && sF.count > 0 && BIO.shoreHere(x, z)) { mixHere = sm; kind = Math.min(1, BIO.density(sm) * spc * spc * FILL.island.biomeGain); } }
                if (cd === BIO.SUBALPINE && kind > 0 && BIO.keepAt) kind *= BIO.keepAt(cd, x, z, heightAt(x, z));   // 19: the summits and the ridge tops thin
              } else kind = tt === 8 ? 1.0 : tt === 7 ? 0.5 : tt === 3 ? 0.12 : tt === 2 ? 0.04 : 0.0;
              if ((tt === 3 || tt === 2) && !pm) can = Math.min(can, 3.0);        // the bog's and the heath's are stunted (a polygon's mix stands as itself)
              // THE MIX'S OWN FLOOR (2026-09-22, the user's reference picture of the airport: the whole muskeg is
              // dense small conifers the canopy map does not see - it reads 0.1-0.2 m there, under the ramp's 0.5):
              // a mix may say how tall its ground is at least (forest.canopyFloor, m) - the ramp and the size read it
              // G2935: a polygon's mix is FLOORED - it stands at the mix's own density whatever the map's canopy says there,
              // as tall as the canopy where the map has one, the mix's floor or POLY_CAN where it has none
              if (mixHere && pm) { const MF = BIO.mixOf(mixHere).forest; floored = true; can = Math.max(can, (MF && MF.canopyFloor) || 0, POLY_CAN); }
              if (mixHere) { const MF = BIO.mixOf(mixHere).forest; if (MF && MF.canopyFloor > can) { can = MF.canopyFloor; floored = true; }
                // THE CLUMPS (2026-09-22, the user's aerial of the muskeg: "dense packs of trees on sort of little
                // islands"): a mix may say forest.clump (the share of its ground left bare, 0..1) and clumpM (the
                // island's size, m) - a value noise at that cell keeps the top 1 - clump of the ground and the
                // trees stand at the grid's density inside it, nothing outside
                // THE MUSKEG'S CLUMPS (the user 16 Nov eve: "the muskegs have really too little tree density ... higher density when
                // there are trees, and therefore subject to the forest border as well"): forest.clumpEdge (noise units, 0 = the old cut-out
                // island) fades a clump outward - the share falls from clumpEdgeDens to 0, the size from edgeSizeIn to edgeSizeOut
                // (28c) - and forest.extra plants a second tree at that share of the points inside a clump (MFx: read below)
                // (17 Nov, the user: "the occasional conifer, maybe clustered in pockets") forest.clumpUp [h0, h1, clump at h1]: the bare share rises with the altitude
                const clH = (MF && MF.clumpUp) ? MF.clump + (MF.clumpUp[2] - MF.clump) * (t => t * t * (3 - 2 * t))(Math.max(0, Math.min(1, (heightAt(x, z) - MF.clumpUp[0]) / Math.max(1, MF.clumpUp[1] - MF.clumpUp[0])))) : (MF ? MF.clump : 0);
                if (MF && clH > 0) { const v = vnoise(x, z, MF.clumpM || 30, 41);
                  if (v < clH) { const ce = BIO.edgeOn ? (MF.clumpEdge || 0) : 0, t = ce > 0 ? (clH - v) / ce : 1; if (t >= 1) continue;
                    if (hsh(ix + 51, iz + 53) > (MF.clumpEdgeDens === undefined ? 0.8 : MF.clumpEdgeDens) * Math.pow(1 - t, 1.4)) continue;
                    const K = BIO.knobs(); ksz = K.edgeSizeIn + (K.edgeSizeOut - K.edgeSizeIn) * Math.pow(t, 0.8); }
                  else MFx = MF; } }
              if (kind <= 0.0) continue; }
            // a floored mix is at its count: the map's ramp and vigour said "nothing here" and the mix overrules them
            let p = floored ? 1 : (can - FILL.island.from) / Math.max(0.5, FILL.island.full - FILL.island.from);
            if (ISLC.ndvi && !floored) { const nd = ISLC.ndvi[ISLC.cellAt(x, z)] / 127 - 1, f = Math.max(0.25, Math.min(1, (nd - 0.3) / 0.35)); p *= f + (1 - f) * lift; }
            { const s2 = slopeAt(x, z);   // (TREE-WALK: the code above read the same four heights)
              if (s2 > 0.7) p *= 0.33; }
            p *= kind;
            if (p < 1 && hsh(ix + 13, iz + 29) > p) continue;
          }
          const canR = ksz < 1 ? EDGE_CAN + can * ksz : can;
          const reps = (MFx && MFx.extra > 0 && hsh(ix + 61, iz + 67) < MFx.extra) ? 2 : 1;
          for (let rp = 0; rp < reps; rp++) {
          const jx = rp ? ix + 977 : ix, jz = rp ? iz + 541 : iz;
          const x = rp ? x0r + (hsh(ix + 71, iz + 73) - 0.5) * spc * 0.9 : x0r, z = rp ? z0r + (hsh(ix + 79, iz + 83) - 0.5) * spc * 0.9 : z0r;
          if (rp && (premTreeEx(x, z) || rockExpoAt(x, z) > 0.5 || aeroAt(x, z) || !(forestHere(x, z) || (BIO && openHere(x, z))))) continue;   // the second tree's own spot: the runways' clearances and the ground's rule, as its lattice point (GATE RWYTREES 7)
          const ti = nearTree(x, z);
          const h = heightAt(x, z);
          const sp = (ti >= 0 && hsh(jx + 3, jz + 5) < 0.88) ? world.trees[ti].sp
                                                             : (hsh(jx + 9, jz + 1) * 5) | 0;
          let gi;
          let md = -1;   // the mix's snag share for this species (G1975: -1 none, the collection's then)
          if (SHAPE.real && mixHere) { const P = biomePool(mixHere, SHAPE.list); const E = P.length ? P[poolPick(P, hsh(jx + 11, jz + 17), x, z, h)] : null; gi = E ? E.gi : -1; if (gi < 0) continue; md = E.dead; }
          else gi = SHAPE.real ? poolPick(SHAPE.list, hsh(jx + 11, jz + 17), x, z, h) : (sp < 2 ? 0 : 1);
          recs[gi].push(x, h, z, sp, hsh(jx + 2, jz + 8), canR, md);   // FILL_REC floats a tree
          if (PROBE) PROBE.push(x, z, fh ? 1 : 0);
          }
        }
      }
      // one chunk, whole, in this frame - the teleport's path and the gate's
      function gen(cx, cz, part) {
        const recs = SHAPE.list.map(() => []);
        const t0 = performance.now();
        walk(cx, cz, recs, 0, NG, part);
        return build(cx, cz, recs, t0, performance.now(), part);
      }
      // THE BUILD IS SLICED (G1297, EVEN-30): a finished walk was built in ONE frame - every instance's matrix and colour
      // into each rung part and the merged impostor - and that was the fill's hitch: 57-131 ms a chunk at density 200
      // (the user's custom set; ~10-40 ms at gamer's 128), one long frame every 1-2 s of taxi (16 of the taxi's 16 long
      // frames at HOME). buildGen yields when fillDeadline passes (checked between subjects and every 256 instances);
      // nothing joins the scene before its last slice, so a chunk dropped half-built leaves nothing behind. build()
      // drains it in one go (the teleport's gen(), the gates); the streamer resumes it frame by frame (fillStep)
      let fillDeadline = Infinity;
      // TREE-FLAT: THE UNIT'S CLOCK - every point the step may stop at (fillStep's go(), the build's checkpoints) marks it; while a
      // step runs (UNIT.on) the longest stretch between two marks is the step's largest unit (TREE_FILL.stat().unitMs)
      const UNIT = { on: false, t: 0, max: 0 };
      const unitMark = () => { const now = performance.now(); if (UNIT.on && now - UNIT.t > UNIT.max) UNIT.max = now - UNIT.t; UNIT.t = now; return now; };
      function build(cx, cz, recs, t0, t1, part) {
        const g = buildGen(cx, cz, recs, t0, t1, part), dl = fillDeadline;
        fillDeadline = Infinity;
        try { let r; do r = g.next(); while (!r.done); return r.value; } finally { fillDeadline = dl; }
      }
      // THE SIZE OF ONE FILL TREE (the build's, and TREE_FILL.census's: one rule, written once)
      const fillSize = (SH, kSz, sp, w, can) => can < 0 ? -can   // TOWN-1: a town tree, at its record's own size
        : (can >= EDGE_CAN && SH.h)   // FOREST-EDGE's outward band / a grove's fade: its wood's canopy x the band's size, under the island's floor (a sapling)
        ? Math.max(0.1, Math.min(FILL.island.max, (can - EDGE_CAN) * FILL.island.gain / SH.h)) * (1 + TREE_MIX.spread * (2 * w - 0.9)) * kSz
        : (ISLC && can > 0 && SH.h)
        ? Math.max(FILL.island.min, Math.min(FILL.island.max, can * FILL.island.gain / SH.h)) * (1 + TREE_MIX.spread * (2 * w - 0.9)) * kSz
        : SH.white ? sizeOf(SH.size, w)
                   : [1.15, 1.0, 1.1, 0.9, 0.85][sp] * (0.62 + w * 0.55);
      function* buildGen(cx, cz, recs, t0, t1, part) {
        const meshes = [], near = [], imp = [], recsOut = [];
        let act = 0, ts = performance.now();   // the build's own time, its slices summed (STAT.buildMs)
        const ox = (cx + 0.5) * CH, oz = (cz + 0.5) * CH;
        // ONE IMPOSTOR MESH FOR THE CHUNK PART (PERF 2026-09-23 - see IMPA): every subject's every series,
        // each instance naming its layer; the rungs stay per series (the partition's)
        let nTot = 0; for (const r of recs) nTot += r.length / FILL_REC;
        const MI = nTot ? impMerged(impQuadF, part === FILLP ? IMPM().fillThin : IMPM().fill, nTot) : null;
        const MIL = MI ? MI.geometry.attributes.aLayer.array : null;
        let J = 0, trI = 0;
        const BBI = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity, 0];
        for (let gi = 0; gi < recs.length; gi++) {
          const r = recs[gi];
          const n = r.length / FILL_REC;
          if (!n) continue;
          if (unitMark() > fillDeadline) { act += performance.now() - ts; yield; ts = performance.now(); }
          const SH = SHAPE.list[gi];
          // THE SPECIES' SIZE (the world rail, 2026-09-24): one multiplier per species over the canopy's size, every biome
          const kSz = (SH.key && SP_SIZE[SH.key.split('|')[0]]) || 1;
          // deal every instance its series first, so each series' meshes are
          // sized to what they will hold and nothing empty is submitted
          const ser = new Uint8Array(n), cnt = SH.series.map(() => 0);
          for (let i = 0; i < n; i++) {
            const md = r[i * FILL_REC + 6];
            ser[i] = SH.series.length > 1 ? seriesOf(r[i * FILL_REC + 4], TREE_MIX.mixDead && md >= 0 ? md : SH.dead, SH.stand) : 0;
            cnt[ser[i]]++;
          }
          // one InstancedMesh per PART per series: a real tree is a bark part
          // and a leaf part with their own materials, where the cone was one.
          // THE NEAR MESHES ARE PARTITIONED ON THE CPU like the woodland's:
          // measured at 1 060 000 fill instances a collapsed instance still
          // costs its vertex shader, and that was 90 ms a frame. So the record
          // below holds every instance and the near mesh carries only the ones
          // inside NEAR_R, re-sorted on the cadence; the impostor mesh carries
          // them all, because it is the band beyond.
          // every rung of the ladder gets its meshes (the cone fallback is a
          // one-rung ladder); the partition deals each instance to ONE of them
          const rungsOf = S => S.ladder || [{ parts: S.parts }];
          const nrOf = S => S.ladder ? S.ladder.length : 1;
          const bufs = SH.series.map((S, si) => Array.from({ length: nrOf(S) }, () => new Float32Array(cnt[si] * 16)));
          // TREE-FLAT: the meshes one at a time, the clock read before each (three fills every new InstancedMesh with identity
          // matrices - a rung's parts, a series' rungs, a subject's series were one unread unit: 11.5 ms in the 3080 profile).
          // The same meshes in the same order (series, rung, part) as the maps that made them
          const perSer = [];
          for (let si = 0; si < SH.series.length; si++) {
            const S = SH.series[si];
            if (!cnt[si]) { perSer.push(null); continue; }
            const byRung = [], RS = rungsOf(S);
            for (let ri = 0; ri < RS.length; ri++) {
              const R = RS[ri], sh = rungShared(bufs[si][ri], cnt[si]), L = [];
              for (const pq of R.parts) {
                if (unitMark() > fillDeadline) { act += performance.now() - ts; yield; ts = performance.now(); }
                const m = new THREE.InstancedMesh(pq.geo, pq.mat, cnt[si]); m.renderOrder = -1;   // occluders first (ORDER_NOTE)
                m.instanceMatrix = sh.im; m.instanceColor = sh.ic;   // G1200: the rung's parts share them (rungShared)
                // THE FILL CASTS (W0c.17). "Canopies only - no trunks, no
                // shadows" was the cone's rule, and the fill is the tree line
                // now: a stand that shades nothing floats. Its own banded
                // depth material, like the woodland's; the shadow frustum
                // bounds what it costs.
                if (pq.depth) { m.castShadow = true; m.receiveShadow = true; m.customDepthMaterial = pq.depth; }
                // (the colour buffer at capacity BEFORE parking: rungShared - see the woodland)
                m.count = 0; m.visible = false; L.push(m);
              }
              byRung.push(L);
            }
            perSer.push({ byRung, at: 0 });
          }
          const lay = SH.series.map(S => layerOf(S.imp));   // each series' sheet in the arrays
          if (SH.key) lay.forEach((l, si) => sheetNeed(SH.key, si, cnt[si], l));
          // G2932: a rung's parts share ONE matrix and ONE colour attribute (rungShared), so the build writes each tree once a
          // RUNG (P.one, its first part), not once a part - the same bytes, a half to a third of the writes
          for (const P of perSer) if (P) { P.ms = [].concat(...P.byRung); P.one = P.byRung.map(L => L[0]).filter(Boolean); }
          const rec = { n, mats: new Float32Array(n * 16), pos: new Float32Array(n * 3), ser,
                        buf: bufs,
                        rungs: SH.series.map((S, si) => perSer[si] ? perSer[si].byRung : Array.from({ length: nrOf(S) }, () => [])), x: ox, z: oz,
                        key: SH.key };   // key: TREE_LOD.find's (G1110)
          perSer.forEach((P, si) => { if (P) for (const mm of P.ms) {
            // STATIC (PERF 2026-09-23): the chunk's meshes never move - their matrix is composed once, not
            // every frame (~32 000 of them on the island: the bulk of updateMatrixWorld's 5 ms)
            mm.position.set(ox, 0, oz); if (mm.updateMatrix) { mm.matrixAutoUpdate = false; mm.updateMatrix(); } mm.userData.ser = si; mm.userData.fill = true; } });
          const BB = SH.series.map(() => [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity, 0]);   // per series: the instances' local box + the largest scale
          for (let i = 0; i < n; i++) {
            if ((i & 255) === 255 && unitMark() > fillDeadline) { act += performance.now() - ts; yield; ts = performance.now(); }
            const o = i * FILL_REC, sp = r[o + 3], w = r[o + 4], can = r[o + 5];
            const si = ser[i], P = perSer[si], S = SH.series[si];
            q.setFromAxisAngle(up, w * 6.283);
            // THE MAP'S SIZE: on an island a tree is as tall as the canopy
            // map says (x gain), over the model's own height, with the mix's
            // spread as jitter; elsewhere the collection's size
            if (can < 0) { (rec.town || (rec.town = new Uint8Array(n)))[i] = 1; rec.townN = (rec.townN || 0) + 1; }   // TOWN-1
            const s = fillSize(SH, kSz, sp, w, can);
            // the stand series is drawn stretched - the dial, not the bake
            sv.set(s, s * (SH.white ? 1 : 0.9 + w * 0.25) * S.scaleY, s);
            pv.set(r[o] - ox, r[o + 1] - 0.05 - (SH.sink || 0) * sv.y, r[o + 2] - oz);
            m4.compose(pv, q, sv);
            // a baked tree wears its own colour (see the woodland layer)
            if (SH.white) { const k = treeVary(r[o], r[o + 2]); c3.setRGB(k, k, k); }
            else c3.copy(SPC[sp][0]).lerp(SPC[sp][1], w * 0.85);
            const j = P.at++;
            m4.toArray(rec.mats, i * 16);
            rec.pos[i * 3] = r[o]; rec.pos[i * 3 + 1] = r[o + 1]; rec.pos[i * 3 + 2] = r[o + 2];   // (TREE-WALK: no array made a tree)
            // the matrix is written here too, although the partition will
            // overwrite it: the capacity slot then holds a real tree, which is
            // what GATE WORLDRENDER's cull-sphere check reads (setMatrixAt kept: the gate's stand-in sees only that door)
            for (const mm of P.one) { mm.setMatrixAt(j, m4); mm.setColorAt(j, c3); }
            MI.setMatrixAt(J, m4); MI.setColorAt(J, c3); MIL[J++] = lay[si];
            const bb = BB[si]; if (pv.x < bb[0]) bb[0] = pv.x; if (pv.y < bb[1]) bb[1] = pv.y; if (pv.z < bb[2]) bb[2] = pv.z;
            if (pv.x > bb[3]) bb[3] = pv.x; if (pv.y > bb[4]) bb[4] = pv.y; if (pv.z > bb[5]) bb[5] = pv.z; bb[6] = Math.max(bb[6], sv.x, sv.y);
          }
          // THE CHUNK'S OWN SPHERE (PERF 2026-09-23). r186 culls an InstancedMesh on ITS boundingSphere,
          // computed once as the union of the geometry's sphere at every instance - and the geometry's
          // sphere is the r128-era chunk ball (chunkBounds, ~0.5-0.8 km), so every chunk's union came out
          // kilometres wide and no tree chunk was ever culled: behind the eye, outside the shadow
          // cameras, all of them submitted (1 200 impostor draws in the main pass, 750 in the two shadow
          // passes, at the Jolene stand). Set here from the instances themselves (their local box, and the
          // tree's own radius at its largest scale), so three never computes the union.
          if (THREE.Sphere) perSer.forEach((P, si) => { if (!P) return; const bb = BB[si]; if (!isFinite(bb[0])) return;
            let tr = 0; for (const mm of P.ms) { const sh = mm.geometry.userData && mm.geometry.userData.shape; if (sh) tr = Math.max(tr, Math.abs(sh.cy) + sh.r); }
            if (!tr) tr = 40;
            const sph = new THREE.Sphere(new THREE.Vector3((bb[0] + bb[3]) / 2, (bb[1] + bb[4]) / 2, (bb[2] + bb[5]) / 2),
              Math.hypot(bb[3] - bb[0], bb[4] - bb[1], bb[5] - bb[2]) / 2 + tr * Math.max(1, bb[6]));
            for (const mm of P.ms) mm.boundingSphere = sph;
            // and the merged mesh's box, over every series of every subject
            for (let k = 0; k < 3; k++) { BBI[k] = Math.min(BBI[k], bb[k]); BBI[k + 3] = Math.max(BBI[k + 3], bb[k + 3]); }
            BBI[6] = Math.max(BBI[6], bb[6]); trI = Math.max(trI, tr); });
          recsOut.push(rec);
          for (const P of perSer) if (P) {
            for (const mm of P.ms) {
              mm.instanceMatrix.needsUpdate = true;
              if (mm.instanceColor) mm.instanceColor.needsUpdate = true;
              meshes.push(mm);   // the rungs join the graph when the partition gives them trees
            }
            for (const mm of P.ms) near.push(mm);
          }
        }
        // TREE-FLAT: the chunk joins in a slice of its own (the far proxy is one more InstancedMesh of every tree: 6-7 ms in the profile)
        if (unitMark() > fillDeadline) { act += performance.now() - ts; yield; ts = performance.now(); }
        if (MI) {
          MI.position.set(ox, 0, oz); if (MI.updateMatrix) { MI.matrixAutoUpdate = false; MI.updateMatrix(); }
          MI.userData.ser = 0; MI.userData.fill = true;
          if (THREE.Sphere && isFinite(BBI[0])) MI.boundingSphere = new THREE.Sphere(new THREE.Vector3((BBI[0] + BBI[3]) / 2, (BBI[1] + BBI[4]) / 2, (BBI[2] + BBI[5]) / 2),
            Math.hypot(BBI[3] - BBI[0], BBI[4] - BBI[1], BBI[5] - BBI[2]) / 2 + (trI || 40) * Math.max(1, BBI[6]));
          MI.count = J;
          MI.instanceMatrix.needsUpdate = true; if (MI.instanceColor) MI.instanceColor.needsUpdate = true; MI.geometry.attributes.aLayer.needsUpdate = true;
          scene.add(MI); meshes.push(MI); imp.push(MI);
          if (IMPM().far) farRegister(MI, IMPM().far);
        }
        // both tiers are built once, per chunk, from the same records; which one
        // you see is the per-instance band in the shader, and which one is even
        // SUBMITTED is these two registrations (dropped again on eviction)
        // the near meshes are the partition's (visibility included); only
        // the impostors ride the chunk register
        // `lim`: the EYE's distance past which every instance of this part has collapsed in the shader -
        // the base shrinks away by FAR_FILL, the complement's keep is 0 past uThin.y (PERF 2026-09-23:
        // the complement stands out to FILL_DROP and the base to R_DROP, and past those edges their
        // draws drew nothing)
        const reg = [{ m: imp, x: ox, z: oz, r: FAR_FILL + hdF, half: CH / 2, lim: part === FILLP ? () => uThin.value.y : () => FAR_FILL }];
        impChunks.push(reg[0]);
        for (const rec of recsOut) ladderChunks.push(rec);
        ladderChunks.ver++;
        const t2 = performance.now(); act += t2 - ts;
        STAT.gens++; STAT.walkMs += t1 - t0; STAT.buildMs += act;
        STAT.lastMs = (t1 - t0) + act; STAT.maxMs = Math.max(STAT.maxMs, STAT.lastMs);
        for (const rec of recsOut) STAT.trees += rec.n;
        return { meshes, reg, recs: recsOut };
      }
      // when the payload lands: new shapes, and every live chunk regenerates
      // through the streamer's own eviction path rather than a second one
      // the chunk under generation: its records, the next row, its clock
      let cur = null;
      // TREE-FLAT: the last step's books (fillStep; TREE_FILL.stat): its grant, its time, its time past the grant, the most past it,
      // its longest unit (the clock between two unitMark()s: one go() or build checkpoint to the next) and the longest since
      const SPAN = { grant: 0, ms: 0, over: 0, maxOver: 0, unit: 0, maxUnit: 0 };
      // one built part of a chunk goes: its meshes off the scene, its
      // registrations out of the passes and the partition
      const dropPart = built => {
        if (!built) return;
        if (built.hit && HITS) { HITS.drop(built.hit); built.hit = null; }   // G1330: its trunks go with it
        for (const m of built.meshes) { if (m.parent) m.parent.remove(m); if (m.dispose) m.dispose(); }
        for (const r2 of built.reg) {
          let i = nearChunks.indexOf(r2); if (i >= 0) nearChunks.splice(i, 1);
          i = impChunks.indexOf(r2); if (i >= 0) impChunks.splice(i, 1);
        }
        for (const rec of (built.recs || [])) {
          const i = ladderChunks.indexOf(rec); if (i >= 0) { ladderChunks.splice(i, 1); ladderChunks.ver++; }
        }
      };
      // the mix dials (furnished, spread) are dealt at plant time: applying
      // them is a replant of both layers (W0c.31 - "furnished does not seem
      // to work": the dial moved a number nothing re-read)
      // TREE-SHEETS: `furnished` taken below 1 (or back) changes which sheets the lists have - the fill's shapes are made again
      // (the stand sheets bake then), and its chunks with them
      TREE_MIX.apply = () => { plantWoodland();
        if (SHAPE.real && SHAPE.list[0] && SHAPE.list[0].stand !== standsMade()) { if (setShapes()) evictAll(); } else staleAll(); };
      // G2890: THE EXCLUSIONS THE RING WAS WALKED WITH (27_premises.js treeExRegions: key -> world box). exRegrow() reads the
      // overlay's list now, and every chunk a region added or removed touches is walked again (the queue's head); returns
      // how many. The first call only takes the list.
      let exPlanted = null;
      // the regions two lists differ by (a key in one and not the other: added, removed or changed)
      const regDiff = (was, now) => { const ch = []; for (const [k, r] of now) if (!was.has(k)) ch.push(r); for (const [k, r] of was) if (!now.has(k)) ch.push(r); return ch; };
      // G2931: every chunk a changed region touches goes STALE, NOT DROPPED - its trees stay until the new walk is built
      // (the swap is one frame) and it goes first, on the urgent budget
      const staleRegions = ch => {
        if (!ch.length) return 0;
        let n = 0;
        GEN++;
        for (const [, c2] of chunks) {
          const x0 = c2.cx * CH, z0 = c2.cz * CH, x1 = x0 + CH, z1 = z0 + CH;
          if (!ch.some(r => r.x1 >= x0 && r.x0 <= x1 && r.z1 >= z0 && r.z0 <= z1)) continue;
          if (cur && cur.c2 === c2) cur = null;
          staleChunk(c2, true); n++;
        }
        return n;
      };
      const exRegrow = () => {
        const O = world.premises && world.premises.overlay, now = new Map();
        for (const r of (O && O.treeExRegions ? O.treeExRegions() : [])) now.set(r.k, r);
        const was = exPlanted; exPlanted = now;
        if (!was) return 0;
        const n = staleRegions(regDiff(was, now));
        STAT.exRegrown = (STAT.exRegrown || 0) + n;
        return n;
      };
      // G2931: THE VEGETATION POLYGONS THE RING WAS WALKED WITH (27_premises.js vegPolys, contract v1.31): key -> world box,
      // the key carrying the polygon, its word and its own biome. A vegetation edit restales the chunks under the polygons
      // that changed - it was the WHOLE 9 km ring, evicted, on every edit of any polygon (minutes to grow back at density
      // 200). null where the overlay names no polygons (an older record): the whole ring then, stale, not evicted.
      let vegRegPlanted = null;
      const vegRegions = () => {
        const O = world.premises && world.premises.overlay, F = O && O.frame;
        if (!O || !Array.isArray(O.vegPolys) || !F || !F.toWorld) return null;
        const m = new Map();
        for (const v of O.vegPolys) {
          const b = v.bbox; if (!b) return null;
          const c = [F.toWorld(b.x0 - 2, b.z0 - 2), F.toWorld(b.x1 + 2, b.z0 - 2), F.toWorld(b.x1 + 2, b.z1 + 2), F.toWorld(b.x0 - 2, b.z1 + 2)];
          const own = v.mix && v.mix[0] === '@' && O.vegMixes ? O.vegMixes[v.mix] : null;
          m.set(JSON.stringify([v.id, v.poly, v.mix, own]), { x0: Math.min(c[0][0], c[1][0], c[2][0], c[3][0]), z0: Math.min(c[0][1], c[1][1], c[2][1], c[3][1]),
                                                             x1: Math.max(c[0][0], c[1][0], c[2][0], c[3][0]), z1: Math.max(c[0][1], c[1][1], c[2][1], c[3][1]) });
        }
        return m;
      };
      try { vegRegPlanted = vegRegions(); } catch (e) { vegRegPlanted = null; }
      // a chunk's parts want a new walk (`hot`: at the queue's head, on the urgent budget); the queue re-reads it
      function staleChunk(c2, hot) {
        c2.need = GEN; if (hot) c2.hot = true;
        c2.qb = c2.qf = false;
        if (c2.base) needAt(c2, BASE); if (c2.fill) needAt(c2, FILLP);   // (needAt: below, called at run time only)
      }
      // every chunk of the ring wants a new walk (an edit that touches the whole ring: a mix, a biome, the density, a
      // species' size); what stands stays drawn until its replacement is built
      const staleAll = () => {
        GEN++; ALL_GEN = GEN; cur = null; queue.length = 0;
        for (const [, c2] of chunks) { c2.qb = c2.qf = false; if (c2.base) needAt(c2, BASE); if (c2.fill) needAt(c2, FILLP); }
      };
      try { exRegrow(); } catch (e) { exPlanted = null; }   // the list the ring is first walked with
      // the hard eviction: kept for a new SHAPE set only (the payload's arrival, a grown catalogue) - setShapes disposes
      // the materials the old chunks draw with, so they cannot stay. The stand cards cover the ring while it regrows (RDY)
      const evictAll = () => {
        cur = null;                        // whatever was being walked is gone with the rest
        for (const [k, c2] of chunks) { dropPart(c2.base); dropPart(c2.fill); chunks.delete(k); }
        queue.length = 0;
      };
      // WS-171 REOPENED (World, 7 Dec 2026 - the user's black polygonal trees on build 9956cc041338, sid 20261206T222538-htsl):
      // the hook is ALWAYS registered, and replants only while the fill still holds the cones. It was behind `if
      // (!treesSettled())`, read one build yield ('fill ring') after setShapes() - a settle landing inside that yield (their
      // maps at 240.7 s, the cone bake at 240.6 s) found the fill on cones AND skipped the hook: cones for the whole session.
      treeSettle().then(() => afterBuild(() => { if (!SHAPE.real && setShapes()) { evictAll(); treeRecEvent('the fill takes its real trees (' + (STAT.coneSkips || 0) + ' cone walks skipped)'); } })).catch(() => {});
      FILL.budgetMs = 4;
      // THE TREE STATE (S3): the roll-out screen asks whether the payload is in
      // before it grows the ring, or it would grow cones and evict them
      const TREE_STATE = { v: treesSettled() ? 'ready' : 'pending' };
      treeSettle().then(() => { TREE_STATE.v = 'ready'; }).catch(() => { TREE_STATE.v = 'fallback'; });
      // THE COVER RING (G454.13): the grass, flowers, rocks and bushes of the biome around the
      // eye, once the payload is in (its materials are the trees' loader's)
      yield 'cover';
      if (ISLC && BIO && typeof COVER_RING !== 'undefined' && !/[?&]cover=0/.test(location.search))   // ?cover=0: the ring off (an A/B, and the rigs' control)
        treeSettle().then(() => afterBuild(() => {   // G680: held until the build is whole (its body reads the rest)
          // THE POOLS ARE THE SHADER'S (2026-09-22, the user: "are we sure vegetation does not render on top of
          // water bodies?"): a puddle is a colour the ground shader paints from GF.poolAt on codes 3 and 7 - no water
          // height, so the lakes' test never saw one. The same function, in JS, with the splat's live knobs.
          const poolAt = (x, z) => {
            const GF = (typeof GROUND_FIELDS !== 'undefined') ? GROUND_FIELDS : null; if (!GF || !GF.poolAt) return 0;
            const sp = groundApi.splat ? groundApi.splat() : null; const K = (sp && sp.knobsLive) ? sp.knobsLive() : (sp && sp.knobs) ? sp.knobs() : GF.RECIPE.knobs;   // the splat's live knobs (the terrain block's), else the recipe's (REVEAL-HITCH: read, never copied - a call a sample)
            if (!(K.pudCover > 0)) return 0;
            if (sp && sp.pools && !sp.pools()) return 0;   // a ground that paints no pool (plain, quick, quick+; textured draws them since WS-364): no log floats there, and the grass covers the place
            let m = GF.poolAt((x + K.pudCell) * K.pudSlope, (z + K.pudCell) * K.pudSlope, K.pudCover, K.pudEdge);
            // A PUDDLE NEEDS A LEVEL PLACE (2026-09-23): the same ramp the shader runs (splat_ground sMat,
            // uSPud2.w), so a tuft is refused and a log floats exactly where water is DRAWN - 42 % of the
            // pools stood on ground over 10 degrees before this gate, and the ring believed every one.
            if (m > 0 && K.pudFlat > 0.01) {
              const d = 5, gx = (world.terrainH(x + d, z) - world.terrainH(x - d, z)) / (2 * d), gz = (world.terrainH(x, z + d) - world.terrainH(x, z - d)) / (2 * d);
              const sl = Math.atan(Math.hypot(gx, gz)) * 180 / Math.PI;
              m *= Math.max(0, Math.min(1, (K.pudFlat - sl) / (K.pudFlat * 0.5)));
            }
            return m;
          };
          // G753: nor where WATER IS DRAWN - the drawn lakes' field (the ground is discarded a metre inside it) with its quad over
          // the ground; the physics' waterH alone let the flecks stand on a pond the runway's grade had filled, over the quad
          // THE GRASS TO THE LAKE'S EDGE (GRASS-DENSE G2572; the user, 12 Oct: "the lakes seem to clear the grass within a few metres,
          // that's undesirable"): a point was refused while the water stood within 0.3 m UNDER its ground - on a lake's gentle bank
          // (the carve's slope, a few %) that is metres of bare shore. A LAKE now refuses only `lakeMargin` m (the grass field's dial,
          // 0.03 by default: the ground just above the drawn water); the SEA keeps its 0.3 m (the tide line, the beach - unchanged)
          // (the grass field's alone: the first ring - its flowers, bushes, rocks, debris and the far rock map - keeps the 0.3 m
          // everywhere, A0 11 Oct: what else stands on a lake's bank is another call)
          const lakeM = () => (grassField && grassField.lakeMargin ? grassField.lakeMargin() : 0.3);
          const wetBy = (x, z, h, lake) => { if (drawnLakeSD(x, z) <= -1) return false; const wy = waterDrawY(x, z); return wy !== null && Number.isFinite(wy) && wy > h - (lake && wy > 0.05 ? lakeM() : 0.3); };
          const landBy = (x, z, lake) => { const h = world.terrainH(x, z), wl = world.waterH(x, z); if (h < 0.3 || wl > h - (lake && wl > 0.05 ? lakeM() : 0.3) || wetBy(x, z, h, lake)) return false;
            // (GRASS-ON-GREEN 16 Nov, A0's audit: SNOW-MUD's grass weather strip resolves to GRASS_WET when the soil is wet - still grass,
            //  its tufts stay; mud, snow and wet sand stay bare. GRASS_WET is undefined before SNOW-MUD: the compare is then never true)
            const s = world.surface(x, z); return s === world.SURFACE.GRASS || s === world.SURFACE.FOREST_FLOOR || s === world.SURFACE.SCREE || s === world.SURFACE.ROCK || s === world.SURFACE.GRASS_WET; };
          // (GRASS-ON-GREEN 16 Nov: a strip box's margin / a shoulder that gives way to the island's ground under the grass law `hard`
          //  - world.marginGrassAt - grows the grass field's grass, never the first ring's rocks, bushes or flowers: an overrun stays clear)
          const okAt = (x, z) => landBy(x, z, false) && !(world.marginGrassAt && world.marginGrassAt(x, z)), okLake = (x, z) => landBy(x, z, true);
          // THE COVER'S QUERY (v1.17): the world's coverAt with `col` added - the linear colour the PAVEMENT
          // draws there (the class's base set mean, graded as the shader grades it: what the eye sees), so a
          // tuft on a band or a grass road takes its own ground's colour; null where no pavement is drawn
          // `pave` forwarded (2026-09-22): the rocks and the debris ask the cheap half of the query,
          // per piece, and have no use for the drawn colour - that is the tufts' business
          const coverAt = (x, z, pave) => { const c = world.coverAt ? world.coverAt(x, z, pave) : null; if (!c) return null; if (!pave) c.col = (c.cls && PAV) ? PAV.groundColor(c.cls, PM_RECIPE()) : null; return c; };
          const PM_RECIPE = () => (world.premises && world.premises.rec && world.premises.rec.pavement) || null;
          // THE GRASS FIELD (GRASS-DENSE G2563): the grass is a ring of its own - small cells, tufts, its own reach and fade - and
          // the first ring leaves the reed to it while it is on (owned). Its colour is the ground's as drawn (the splat's meanAt)
          const GF0 = (typeof GROUND_FIELDS !== 'undefined') ? GROUND_FIELDS : null;
          // PLAIN-TUFTS (10 Dec): the plain ground draws the island's imagery and none of the sets, so there the answer is null and the ring
          // takes the imagery (cover_ring imageryAt) - unless a small budget dropped the colour grid once drawn (then the sets' mean, as before)
          const groundMeanAt = (x, z, code, sets) => { const SPA = groundApi.splat ? groundApi.splat() : null; if (!SPA || !SPA.meanAt) return null; const d = 3;
            if (!sets && SPA.plain && SPA.plain() && world.island && world.island.albedo) return null;
            const sl = Math.hypot(world.terrainH(x + d, z) - world.terrainH(x - d, z), world.terrainH(x, z + d) - world.terrainH(x, z - d)) / (2 * d);
            return SPA.meanAt(x, z, code, Math.atan(sl) * 180 / Math.PI); };
          coverRing = COVER_RING.make(THREE, { scene, world, camera, treeBuild, treeList, LEAF: TREE_LEAF, BIO,
            GF: GF0, biomeAt, codeAt, okAt, poolAt, coverAt, floorAt, edgeD, vegOut: premTreeEx, rockExpoAt: (x, z) => rockExpoAt(x, z), lakeSD: (x, z) => drawnLakeSD(x, z), waterY: (x, z) => waterDrawY(x, z), owned: name => !!(grassField && grassField.get().on && grassField.species().includes(name)) });
          // the field's land test: the cover's, and - under the 'sides' law with `hard` (27_premises GRASS_SIDES, the user's call) - a
          // point the physics calls gravel / paved where nothing hard is drawn (kill under 1: a shoulder polygon, a strip box's margin)
          const PGN = (typeof PREMISES_GEN !== 'undefined') ? PREMISES_GEN : null;
          const okField = (x, z) => { if (okLake(x, z)) return true;   // (G2572: to a lake's edge)
            const L = PGN && PGN.grassSides ? PGN.grassSides() : null; if (!L || L.law !== 'sides' || !L.hard) return false;
            const h = world.terrainH(x, z); if (h < 0.3 || world.waterH(x, z) > h - 0.3) return false;
            const s = world.surface(x, z); if (s !== world.SURFACE.GRAVEL && s !== world.SURFACE.PAVED && s !== world.SURFACE.SAND) return false;
            const c = world.coverAt ? world.coverAt(x, z) : null; return !(c && c.kill >= 1); };
          // WS-909 (the ground store's key): what the 1 m lattice reads that a dial or the weather moves - poolAt's live knobs and the
          // ground's pools, the lake margin, the grass-sides law, the weather's rungs (world.surfaceNow of the three weather codes). A
          // change drops the grass rings' kept lattices whole (cover_ring GST); the world's own edits reach them as replant / replantBox
          const groundSig = () => { const GF = (typeof GROUND_FIELDS !== 'undefined') ? GROUND_FIELDS : null, sp = groundApi.splat ? groundApi.splat() : null;
            const K = (sp && sp.knobsLive) ? sp.knobsLive() : (sp && sp.knobs) ? sp.knobs() : (GF && GF.RECIPE ? GF.RECIPE.knobs : {}), L = PGN && PGN.grassSides ? PGN.grassSides() : null;
            return [K.pudCover, K.pudCell, K.pudSlope, K.pudEdge, K.pudFlat, sp && sp.pools ? !!sp.pools() : '', lakeM(), L ? L.law + ':' + !!L.hard : '',
              world.surfaceNow ? [20, 21, 22].map(c => world.surfaceNow(c)).join('.') : ''].join('|'); };
          grassField = COVER_RING.make(THREE, { scene, world, camera, treeBuild, treeList, LEAF: TREE_LEAF, BIO, layer: 'grass', groundSig,
            GF: GF0, biomeAt, codeAt, okAt: okField, poolAt, coverAt, floorAt, groundMeanAt, edgeD,   // edgeD: FOREST-EDGE's distance, for the field's weeds band (LOOK-1)
            lawnOn: () => !!(lawnField && lawnField.get().on && !lawnField.get().off),   // GRASS-CARDS: the cut ground is the lawn's while it is on
            lawnTall: () => (lawnField ? +lawnField.get().tallCards || 0 : 0),   // (the tall band beside a soft strip: the field's tufts unless the lawn's tallCards)
            groundSetsAt: (x, z, code) => { const SPA = groundApi.splat ? groundApi.splat() : null; return SPA && SPA.setsAt ? SPA.setsAt(x, z, code) : null; } });   // (16 Nov: the grass by the texture drawn)
          // THE LAWN (GRASS-CARDS, 16 Nov): the mown ground's own ring - the bench's grass cards (grass_plates) on coverAt's cut, the
          // field's land test and colour; the field steps aside under it (lawnOn above)
          lawnField = COVER_RING.make(THREE, { scene, world, camera, treeBuild, treeList, LEAF: TREE_LEAF, BIO, layer: 'lawn', groundSig,
            GF: GF0, biomeAt, codeAt, okAt: okField, poolAt, coverAt, floorAt, groundMeanAt });
          // THE ROCKS' OWN RING (MOUNTAIN-VEG 17 Nov; the user: "rock should be visible for a little while"): the rock rows' bigger
          // rocks out to its own reach and height cut; the cover ring keeps the small ones (rockSync: its split, and the skin both wear)
          rockLayer = COVER_RING.make(THREE, { scene, world, camera, treeBuild, treeList, LEAF: TREE_LEAF, BIO, layer: 'rocks', GF: GF0, biomeAt, codeAt, okAt, poolAt, coverAt, floorAt });
          // (17 Nov 16:15, A0 for the L40f train: no frame time measured yet and ~2-4x the rocks drawn - the shipped dials lower than the
          // ring's own 380 m / 140 m / 0.45 m: gone at 300 m, full to 100 m, rocks 0.6 m and up; the F9 rail keeps every dial for the user)
          rockLayer.set({ reach: 300, near: 100, rockSplit: 0.6 });
          // THE ALPINE ROCKS (MOUNTAIN-VEG 22 Nov, ?alprocks=0 = the line above alone): further and higher - the summit fields read from the air -
          // and only the big ones cast (PERF-LEAD: small far rocks must not cast into the far map)
          if (rockLayer.alp) rockLayer.set({ reach: 420, aglFull: 300, aglOff: 700, aglPre: 780, castMinH: 1.2 });
          rockSync();
          fillPoolAt = poolAt;
          // THE STAND CARDS (2026-09-22): the far forest beyond the ring, one card per 32 m of treed ground
          // WS-152-2 (the user 1 Dec, the bench: "That sounds like a steep cost, I don't think it's worth it"): OFF unless ?stands=1, as the
          // world has drawn since 17 Nov (the lost rockSync threw before this line). On, they cost per frame +81 draws, +320k tris, flying
          // GPU +6.5-8.5 ms at 5K; at boot +2070 draws, +167 MB canvas reads (FRAMECOST; flyDiy/HANDOVER.md WS-152)
          if (typeof STAND_CARDS !== 'undefined' && /[?&]stands=1(?:&|$)/.test(location.search))
            standCards = STAND_CARDS.make(THREE, { scene, world, ISLC, BIO, FILL, treeBuild, chunkBounds, bakeImpostorAtlas, impostorMat, tintUniformsOf,
                                                    ttypeAt, codeAt, forestHere, openHere, edgeD, vnoise, hsh, U_NOTHIN, treesSettled, rdy: RDY && RDY.U, rdyMin: RDY && RDY.minIn, polyMix, polyGround, POLY_CAN, sheetMean, composeCardAtlas });   // composeCardAtlas: G3184, the card from its species' sheets   // sheetMean: G3180, the card matched to its species' sheets   // rdy: G2930, the cards stand in for an unbuilt fill
          // THE ROCK MAP (rock_map.js): the rocks' far tier, on the island's ground programs (gU.uRockMap)
          // WS-139 (30 Nov, the user: "The 3d rocks splattered by the mountain climate need to impact the medium range texture, just like
          // coastal rocks do. I had asked this already"): AWAKE again on its own switch - PERF-CODEX 6963a7236 (21 Nov) had put it behind
          // ROCK-STUDY's ?rocks=1 with R1, and the coast's far rocks, the mountain's and the far bushes went with it. ?rockmap=0 (rock_map.js)
          // and ?perftrim=1 turn it off; the GRAPHICS row's plain ground has none, its lean ground a 1024 px map (2 m a texel)
          const rmGq = (typeof window !== 'undefined' && window.GFX && window.GFX.get) ? (window.GFX.groundTier ? window.GFX.groundTier() : window.GFX.get().ground) : null;
          // (rockMapWhy: why there is none - the gate's and the inspector's read)
          rockMapWhy = (typeof location !== 'undefined' && /[?&]perftrim=1(?:&|$)/.test(location.search)) ? 'perftrim' : rmGq === 'plain' ? 'plain ground'
            : typeof ROCK_MAP === 'undefined' ? 'no ROCK_MAP' : !(groundU && groundU.uRockMap) ? 'no island ground uniforms' : !(renderer && renderer.setRenderTarget) ? 'no renderer' : null;
          if (!rockMapWhy) try { rockMap = ROCK_MAP.make(THREE, { renderer, world, cover: coverRing, camera, gU: groundU, px: rmGq === 'lean' ? 1024 : 2048 }); }
            catch (e) { rockMapWhy = 'make threw: ' + (e && e.message); console.warn('rock map: ' + rockMapWhy); }
          // THE CLIFFS (cliffs.js, 2026-09-22): the photoscanned faces stood in the island's own steep ground, once at boot
          if (typeof CLIFFS !== 'undefined' && world.island) { try { cliffs = CLIFFS.make(THREE, { scene, world, treeBuild, treeList, LEAF: TREE_LEAF, pack: TREE_PACK }); cliffs.build(); } catch (e) { console.warn('cliffs: ' + (e && e.message)); } }
          // ROCK-STUDY: THE ISLAND'S ROCK AS GEOMETRY (rock_ring.js): the outcrops round the eye, built in a worker from the ground's
          // own heights, the map's types and NDVI and the drainage (the bias worker's D8), with the 'rocks' collection's boulders
          // seated on them; their own material (the splat's arrays). ?rocks=0 none, ?ring=0 the ring off (the cost A/B)
          if (typeof ROCK_RING !== 'undefined' && world.island && groundApi.splatFull && groundApi.splatFull()) {
            let rocksOn = true; try { if (!/[?&]rocks=1(?:&|$)/.test(location.search)) rocksOn = false; } catch (e) {}
            if (rocksOn) try {
              const kit = null;   // (the boulders are the PROCEDURAL kit, closed rocks - rock_ring_core procKit; the pack's scans are open shells)
              let flowSync = null;
              const flowOf = () => { if (rockBiasJob && rockBiasJob.flow) return rockBiasJob.flow;
                if (!flowSync && typeof ROCK_RING_CORE !== 'undefined' && world.hydro && world.hydro.grids) { const hg = world.hydro.grids;
                  flowSync = { g: ROCK_RING_CORE.flowGrid(Float32Array.from(hg.H), hg.N, hg.dx * hg.dx / 25), N: hg.N, x0: hg.x0, z0: hg.z0, dx: hg.dx }; }
                return flowSync; };
              // THE PHONE TIER (A0's brief): the GRAPHICS row's lean ground builds the ring at 2.5 m within 250 m, no micro detail; plain: no ring
              const gq = (typeof window !== 'undefined' && window.GFX && window.GFX.get) ? window.GFX.get().ground : null;
              const K = gq === 'lean' ? { step: 2.5, reachCap: 250, reach: 250, micro: 0 } : {};
              if (gq !== 'plain') rockRing = ROCK_RING.make(THREE, { scene, world, camera, splat: groundApi.splatFull(), groundMat: rockGroundMat, groundU, terrainH: (x, z) => world.terrainH(x, z), keep: world.terrainKeep ? ((x, z) => world.terrainKeep(x, z)) : null, isla: world.island, flow: flowOf, kit, K });
              if (typeof window !== 'undefined') window.ROCK_RING_LIVE = rockRing;
            } catch (e) { console.warn('rock ring: ' + (e && e.message)); }
          }
          // G1460 (SOFT-GPU) THE MENU'S ROWS REACH THE RING. GFX.onWorld (app.js worldBuilt) ran before this block made
          // the ring, and nothing applies the menu again: the cover row never reached it - potato's 'off' drew the full
          // ring (reach 220, density 2: ~30 M triangles a frame, 3-9 MINUTES a frame on SwiftShader). The same is true on
          // a graphics card (potato and retro draw the full cover there too); this re-apply is the software rung's only,
          // so a card's picture stays as it was - dropping the soft() test fixes it for every machine (A0's / the user's call)
          if (typeof window !== 'undefined' && window.GFX && window.GFX.reapply) window.GFX.reapply();   // train 31 (the user, 2026-10-04: "fix for all"): every machine; only the cover row (the ring's handle is new) - not the whole menu again (onWorld cost the warm settle +0.7 s)
        })).catch(e => { console.error('cover ring: ' + (e && e.message)); });
      // THE REACHABLE CATALOGUE, AGAIN (AS1, G908: trees.js treeReach). An F8 biome or mix edit (or a premises
      // re-stamp, then TREE_FILL.reach()) can name a species the map could not reach at boot and so never fetched:
      // the catalogue grows, its bins come in, the settle builds its rungs and waits its maps, and the woodland,
      // the fill and the cover ring replant with it. Nothing new, nothing done.
      const reachRefresh = () => {
        // G2935: through groundApi - SPL is the ground block's own (a ReferenceError here since G906: every vegetation polygon
        // edit threw out of vegChanged, the editor's onRebuilt with it, before the ring's replants were all done)
        const SPA = groundApi && groundApi.splat ? groundApi.splat() : null;
        const splatGrew = !!(SPA && SPA.reach && SPA.reach());   // the splat's sets too (a stamped code's)
        if (typeof treeReach !== 'function' || typeof treeReachOf !== 'function') return splatGrew;
        const grew = treeReach(treeReachOf(world, BIO));
        if (!grew.length) return splatGrew;
        treeSettled = null;
        treeSettle().then(() => afterBuild(() => { biomePools.clear(); plantWoodland(); if (setShapes()) evictAll(); if (coverRing) coverRing.replant(); if (grassField) grassField.replant(); if (lawnField) lawnField.replant(); if (rockLayer) rockLayer.replant(); }))
          .catch(e => console.warn('trees: the grown catalogue did not settle (' + (e && e.message) + ')'));
        return true;
      };
      if (typeof window !== 'undefined')
        window.TREE_FILL = { get: () => FILL.ng,
          // WS-171 (7 Dec): the cones' state - the fill on its real trees, the walks and woodland sides refused for want of them
          // drawn: the scene's visible meshes on the cones' materials (the woodland's and the fill's analytic canopies), ancestors visible
          coneStat: () => {
            let drawn = 0;
            const vis = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
            scene.traverse(o => { if (!o.isMesh) return; const M = Array.isArray(o.material) ? o.material : [o.material];
              if (M.some(m => m && m.userData && String(m.userData.progOwner || '').indexOf('forest / near trees / canopies (analytic') === 0) && vis(o)) drawn++; });
            return { real: SHAPE.real, host: HOSTB, fillSkips: STAT.coneSkips || 0, woodSkips: woodConeSkips, drawn };
          },
          // TOWN-1: the town's trees (world [{ key, x, y, z, yaw, size, sink }]; [] when the town goes), walked into their
          // chunks' base parts (townInto); the chunks whose list changed go stale (G2931: drawn until the new walk lands)
          town: list => {
            const sig = L => L.map(t => t.key + '@' + t.x.toFixed(2) + ',' + t.y.toFixed(2) + ',' + t.z.toFixed(2) + ',' + t.yaw.toFixed(3) + ',' + t.size.toFixed(3)).join(';');
            const was = new Map(); for (const [k, L] of TOWN_T) was.set(k, sig(L));
            TOWN_T.clear();
            for (const t of list || []) { const k = Math.floor(t.x / CH) + ',' + Math.floor(t.z / CH); let L = TOWN_T.get(k); if (!L) TOWN_T.set(k, L = []); L.push(t); }
            const ch = [];
            for (const k of new Set([...was.keys(), ...TOWN_T.keys()])) {
              if (was.get(k) === (TOWN_T.has(k) ? sig(TOWN_T.get(k)) : undefined)) continue;
              const [cx, cz] = k.split(',').map(Number); ch.push({ x0: cx * CH + 1, z0: cz * CH + 1, x1: (cx + 1) * CH - 1, z1: (cz + 1) * CH - 1 });
            }
            const restaled = staleRegions(ch);
            return { trees: (list || []).length, chunks: TOWN_T.size, changed: ch.length, restaled };
          },
          townStat: () => ({ chunks: TOWN_T.size, trees: [...TOWN_T.values()].reduce((a, L) => a + L.length, 0), miss: STAT.townMiss || 0 }),
          island: () => Object.assign({}, FILL.island),
          setIsland: o => { Object.assign(FILL.island, o || {}); staleAll(); return Object.assign({}, FILL.island); },
          onIsland: () => !!ISLC,
          // THE BIOMES' HANDLE (G454.12): the code -> mix map, the mixes, the export F8 offers
          biomes: () => BIO,
          cover: () => coverRing,
          scar: prims => COVER_RING.scarAll([coverRing, grassField, lawnField], prims),   // CRASH-GRASS: a crash's marks, or null to take them back
          // G2563: the grass field (cover_ring.js, layer 'grass'). field(on) switches it: off gives the reed back to the cover ring
          // (today's patches - the A/B), and both replant
          grass: () => grassField,
          lawn: () => lawnField,   // GRASS-CARDS: the lawn ring's handle (get/set/stat/fieldAt)
          // the lawn on / off: the field replants too (it leaves the cut ground to the lawn, or takes it back)
          lawnOn: on => { if (!lawnField) return false; if (on !== undefined && !!on !== !!lawnField.get().on) { lawnField.set({ on: !!on }); lawnField.replant(); if (grassField) grassField.replant(); } return !!lawnField.get().on; },
          // the rocks' own ring (MOUNTAIN-VEG 17 Nov): rockLayerSet(o) sets it and keeps the cover ring's split and skin in step
          rockLayer: () => rockLayer,
          rockLayerSet: o => { if (!rockLayer || !o) return null; const re = ('on' in o && !!o.on !== !!rockLayer.get().on) || ('rockSplit' in o && o.rockSplit !== rockLayer.get().rockSplit);
            rockLayer.set(o); rockSync(); if (re) { rockLayer.replant(); if (coverRing) coverRing.replant(); } return rockLayer.get(); },
          field: on => { if (!grassField) return false; if (on !== undefined && !!on !== !!grassField.get().on) { grassField.set({ on: !!on }); grassField.replant(); if (coverRing) coverRing.replant(); } return !!grassField.get().on; },
          stands: () => standCards,   // the far forest's handle: get/set/stat/root
          // L6 (the GROUND strip on the flight rail): what is under a point - the terrain-type
          // code and its name, the derived code (cliff / old forest / dense scrub by slope and
          // canopy, at the split's midpoint here - no draw), the mix it names, the canopy, the
          // NDVI, the slope
          at: (x, z) => {
            if (!ISLC || !ISLC.ttype || !BIO) return null;
            const tt = ttypeAt(x, z); if (tt < 0) return null;
            const d = 8, sl = Math.hypot(world.terrainH(x + d, z) - world.terrainH(x - d, z), world.terrainH(x, z + d) - world.terrainH(x, z - d)) / (2 * d);
            const slopeDeg = Math.atan(sl) * 180 / Math.PI, canopy = ISLC.canopyAt(x, z);
            const code0 = BIO.codeOf(tt, slopeDeg, canopy, 0.5), code = BIO.subAt ? BIO.subAt(code0, x, z) : code0;   // 19 SUBALPINE: the walk's own derivation (the probe read heath / scrub up there)
            const k = ISLC.cellAt ? ISLC.cellAt(x, z) : -1;
            return { tt, code, name: BIO.names[code] || String(code), mix: BIO.mixHere(code, x, z), canopy, slopeDeg,
                     ndvi: (ISLC.ndvi && k >= 0) ? ISLC.ndvi[k] / 127 - 1 : null };
          },
          // WORLD-RAIL-VEG (the world editor's TYPES > subalpine and VEGETATION > forest edge): the biomes' knobs over the defaults
          // (BIOMES.setKnobs: the subalpine's ramp and thinning, the forest edge's ramp and band, the dials) - one replant for the
          // lot, as setMix. knobs() with no argument reads them (tuned: the editor's own, with the dials)
          knobs: o => { if (!BIO) return null; if (o === undefined) return BIO.tuned();
            const r = BIO.setKnobs(o); biomePools.clear(); staleAll(); if (standCards && standCards.restale) standCards.restale(null); if (coverRing) coverRing.replant(); if (grassField) grassField.replant(); if (rockLayer) rockLayer.replant(); reachRefresh(); return r; },
          setBiome: (code, mix) => { if (!BIO) return null; const r = BIO.set(code, mix); biomePools.clear(); staleAll(); if (standCards && standCards.restale) standCards.restale(null); reachRefresh(); return r; },
          reach: () => reachRefresh(),   // G908: re-read what the map can reach (after a premises re-stamp); true when it grew
          // G1385: after a premises edit (app.js onRebuilt) - the cover polygons' vegetation re-read; replants only when it changed
          // G2890 (SCENERY-ED-1): ...and the tree EXCLUSIONS - a polygon removed, shrunk, moved or added, a strip moved or
          // deleted - regrow (or clear) the chunks under it at once: the regions both compositions name are diffed and
          // only the chunks a changed one touches are evicted (the streamer walks them again with the new excludes)
          vegChanged: () => {
            const exN = exRegrow();
            // WS-117: an exclusion moved, added or removed - the forest's edge is read again and the first ring (the bushes, the ferns,
            // the lake borders it keeps out of a 'no trees' polygon) replants, whether or not a polygon's own vegetation changed
            if (exN > 0) { if (edgeD && edgeD.clear) edgeD.clear(); if (coverRing) coverRing.replant(); }
            if (!BIO) return exN > 0;
            vegSync(); if (vegSigNow === vegPlanted) { if (!vegRegPlanted) { try { vegRegPlanted = vegRegions(); } catch (e) { vegRegPlanted = null; } } return exN > 0; }   // (the baseline, when the boot had no overlay yet)
            vegPlanted = vegSigNow; biomePools.clear();
            // G2931: the polygons that changed, their chunks first; the whole ring (stale) only when the overlay cannot say
            { let now = null; try { now = vegRegions(); } catch (e) { now = null; }
              const was = vegRegPlanted; vegRegPlanted = now;
              if (now && was) { const ch = regDiff(was, now); STAT.vegRegrown = (STAT.vegRegrown || 0) + staleRegions(ch); if (standCards && standCards.restale) standCards.restale(ch); }
              else { staleAll(); if (standCards && standCards.restale) standCards.restale(null); } }
            // G3040 (BIOME-PAINT, SCENERY-ED-2): the ground's packed terrain type re-derived after the stamp moved - theirs,
            // declared with the build's top-level lets; nothing here when it is not (yet) there
            if (typeof groundTtypeRefresh === 'function') groundTtypeRefresh();
            if (coverRing) coverRing.replant(); if (grassField) grassField.replant(); if (lawnField) lawnField.replant(); if (rockLayer) rockLayer.replant(); reachRefresh(); return true; },
          exRegions: () => Array.from(exPlanted.values()),
          // WS-117 (the user 29 Nov: the new vegetation "does not respond well to terraforming of the runways"): after a premises edit
          // moved the ground (app.js onRebuilt, the world box it moved) the rings' cells over it stood at the old heights until the eye
          // left them - the grass's small cells turned over soon, the first ring's kept their plants. Every ring's cells under the box
          // (+ 40 m, refreshGround's margin) replant, and the forest's edge is read again
          replantBox: bb => { if (!bb) return 0; if (edgeD && edgeD.clear) edgeD.clear(); let n = 0;
            for (const r of [coverRing, grassField, lawnField, rockLayer]) if (r && r.replantBox) n += r.replantBox(bb.x0 - 40, bb.z0 - 40, bb.x1 + 40, bb.z1 + 40);
            return n; },
          // L4 (the F8 biomes fold): one number of one mix moved live - a species row's
          // proportion / dead / density / patch / size, or the forest's count / under / rocks /
          // blotch - the fill re-pools and replants, the ring replants; the export carries it
          setMix: (name, path, value) => { if (!BIO) return null; const M = BIO.mixOf(name); if (!M) return null;
            let o = M; for (let i = 0; i < path.length - 1; i++) { if (o[path[i]] === undefined || o[path[i]] === null) o[path[i]] = {}; o = o[path[i]]; }
            o[path[path.length - 1]] = value; biomePools.clear(); staleAll(); if (standCards && standCards.restale) standCards.restale(null); if (coverRing) coverRing.replant(); if (grassField) grassField.replant(); if (lawnField) lawnField.replant(); if (rockLayer) rockLayer.replant(); reachRefresh(); return value; },
          // the world rail's tree cards: one species' size multiplier over the canopy's (1 = the map's), all biomes; replants
          speciesSize: (name, k) => { if (k !== undefined) { if (+k === 1 || !(+k > 0)) delete SP_SIZE[name]; else SP_SIZE[name] = +k; staleAll(); } return SP_SIZE[name] || 1; },
          speciesSizes: () => Object.assign({}, SP_SIZE),
          // (+ TREE-FLAT's: mode 'flat' | 'pace', budgetMs the last step's grant, fillMs its time, overMs past the grant, unitMs its
          // longest unit, walkSeg the walk's segment; maxOverMs / maxUnitMs the most since the last stat(true), which starts them again)
          stat: reset => { const o = Object.assign({}, STAT, { queued: queue.length, live: chunks.size, busy: !!cur || queue.length > 0,
            mode: FILL.paceMode, budgetMs: +SPAN.grant.toFixed(3), fillMs: +SPAN.ms.toFixed(3), overMs: +SPAN.over.toFixed(3), maxOverMs: +SPAN.maxOver.toFixed(3),
            unitMs: +SPAN.unit.toFixed(3), maxUnitMs: +SPAN.maxUnit.toFixed(3), walkSeg: FILL.walkSeg });
            if (reset) { SPAN.maxOver = 0; SPAN.maxUnit = 0; } return o; },
          // TREE-FLAT: the step's pacing, live (the rig's A/B without a reload): 'flat' (the default, ?treepace=0) or 'pace' (?treepace=pace)
          paceMode: m => { if (m === 'pace' || m === 'flat' || m === 'room') { FILL.paceMode = m; FILL.pace = m === 'pace'; } return FILL.paceMode; },
          walkSeg: n => { if (n !== undefined) FILL.walkSeg = Math.max(1, Math.min(1e6, n | 0)); return FILL.walkSeg; },   // TREE-FLAT: the walk's segment (points)
          // G2933 (TREE-STREAM): the ring's own clock and census - need -> ready (n, meanMs, maxMs, maxFr, nearMaxMs: a new
          // part the eye could see the fill of, late: past FILL.lateS), the cards standing in (standIn, standInNear inside
          // the cards' edge), holes (an unready cell inside the edge whose cards are not built either; null off an island),
          // holeFrames, oldestMs (the longest a near part is waiting NOW), swaps (stale parts replaced), urgent, stale parts.
          // reset: true zeroes the clock (a rig's window)
          stream: reset => { let st = 0; for (const [, c2] of chunks) { if (c2.base && stale(c2, c2.base)) st++; if (c2.fill && stale(c2, c2.fill) && (!lastEye || wantFill(c2, lastEye))) st++; }
            const o = Object.assign({}, LAT, { meanMs: LAT.n ? LAT.sumMs / LAT.n : 0, urgent: urgentNow, stale: st, queued: queue.length, gen: GEN });
            if (reset) Object.assign(LAT, { n: 0, sumMs: 0, maxMs: 0, maxFr: 0, late: 0, nearMaxMs: 0, nearMaxFr: 0, swaps: 0, holeFrames: 0, minUnreadyLow: 1e9 });
            return o; },
          // the readiness the stand cards read at a point (0..1; -1 outside the grid) - and the target it is moving to
          rdyAt: (x, z) => { if (!RDY) return -1; const i = RDY.at(Math.floor(x / CH), Math.floor(z / CH)); return i < 0 ? -1 : RDY.cur[i]; },
          rdyWant: (x, z) => { if (!RDY) return -1; const i = RDY.at(Math.floor(x / CH), Math.floor(z / CH)); return i < 0 ? -1 : RDY.want[i]; },
          rdyU: () => RDY && RDY.U,   // the grid's uniforms (the stand cards' material)
          // G1091 (GATE RWYTREES): the trees the fill plants in a rectangle - both parts of every chunk it touches, the
          // walk the streamer runs, nothing built or kept - as a flat [x, z, forest, ...] (forest 1: the map's TREE
          // ground, forestHere; 0: the biome's open ground, openHere)
          // GATE TREEWALK (TREE-WALK): one chunk part's records as the walk makes them (gi marker, then 7 numbers a tree), with
          // o.memo false (every point's question asked of the world each time, as before), o.edgeCap (the forest edge's store),
          // o.fault (1: a stale point answer; 2: the edge field's last tile read for any point) - the gate's planted faults
          walkTest: (cx, cz, part, o) => { o = o || {}; const recs = SHAPE.list.map(() => []), cap = BIO ? BIO.edgeCap : 0;
            PT.off = o.memo === false; PT.fault = o.fault === 1 ? 1 : 0; if (BIO) { if (o.edgeCap) BIO.edgeCap = o.edgeCap; BIO.edgeFault = o.fault === 2; }
            if (edgeD && edgeD.clear && (o.edgeCap || o.fault === 2)) edgeD.clear();
            try { walk(cx, cz, recs, 0, NG, part === 'fill' ? FILLP : BASE); }
            finally { PT.off = false; PT.fault = 0; if (BIO) { BIO.edgeCap = cap; BIO.edgeFault = false; } if (edgeD && edgeD.clear && (o.edgeCap || o.fault === 2)) edgeD.clear(); }
            const out = []; recs.forEach((r, gi) => { if (r.length) { out.push(-1e9 - gi); for (const v of r) out.push(v); } }); return out; },
          plants: (x0, z0, x1, z1) => {
            const out = []; PROBE = out;
            try {
              for (let cz = Math.floor(z0 / CH); cz <= Math.floor(z1 / CH); cz++)
                for (let cx = Math.floor(x0 / CH); cx <= Math.floor(x1 / CH); cx++) {
                  const recs = SHAPE.list.map(() => []);
                  walk(cx, cz, recs, 0, NG, BASE); walk(cx, cz, recs, 0, NG, FILLP);
                }
            } finally { PROBE = null; }
            const r = [];
            for (let i = 0; i < out.length; i += 3) if (out[i] >= x0 && out[i] <= x1 && out[i + 1] >= z0 && out[i + 1] <= z1) r.push(out[i], out[i + 1], out[i + 2]);
            return r;
          },
          // GARAGE-VIEW (22 Nov): THE TREES THE FILL DRAWS in a rectangle, each as the build stands it - the walk's records
          // (the town's trees with them) through the build's own series, size (fillSize), sink and yaw; nothing built or kept.
          // For the cook of the hangars' outdoor scene (tools/garage_view_cook.js) -> [{ key, ser, x, y, z, yaw, s, sy, h, town }]
          // (y: where the model's origin stands; s / sy: its scale across / up; h: the model's own height, m)
          census: (x0, z0, x1, z1) => {
            const out = [];
            for (let cz = Math.floor(z0 / CH); cz <= Math.floor(z1 / CH); cz++)
              for (let cx = Math.floor(x0 / CH); cx <= Math.floor(x1 / CH); cx++)
                for (const part of [BASE, FILLP]) {
                  const recs = SHAPE.list.map(() => []);
                  walk(cx, cz, recs, 0, NG, part);
                  recs.forEach((r, gi) => {
                    const SH = SHAPE.list[gi], kSz = (SH.key && SP_SIZE[SH.key.split('|')[0]]) || 1;
                    for (let o = 0; o < r.length; o += FILL_REC) {
                      const x = r[o], z = r[o + 2]; if (x < x0 || x > x1 || z < z0 || z > z1) continue;
                      const sp = r[o + 3], w = r[o + 4], can = r[o + 5], md = r[o + 6];
                      const si = SH.series.length > 1 ? seriesOf(w, TREE_MIX.mixDead && md >= 0 ? md : SH.dead, SH.stand) : 0;
                      const s = fillSize(SH, kSz, sp, w, can), sy = s * (SH.white ? 1 : 0.9 + w * 0.25) * ((SH.series[si] && SH.series[si].scaleY) || 1);
                      out.push({ key: SH.key || '', ser: si, x, y: r[o + 1] - 0.05 - (SH.sink || 0) * sy, z, yaw: w * 6.283, s, sy, h: SH.h || 0, town: can < 0 ? 1 : 0 });
                    }
                  });
                }
            return out;
          },
          // GARAGE-VIEW (22 Nov): THE SPECIES' IMPOSTOR SHEETS, for the cook of the hangars' far trees - every baked sheet's facts
          // (its key and series, its layer, the square it frames: cy / diam in metres, the grid and the tile, its tint as the draw
          // applies it) and its bytes read back (atlas.read: N x N RGBA - the albedo sRGB and premultiplied, or the normals)
          sheets: () => { const out = [], num = u => (u && typeof u.value === 'number') ? u.value : null;
            for (const a of ATLAS.values()) { if (!a || !(a.layer >= 0) || a.refused || !a.key) continue; const t = IMPA.tintU[a.layer];
              out.push({ key: a.key, series: a.series, layer: a.layer, N: a.N, grid: IMP_G, tile: IMP_TILE, cy: a.cy, diam: a.diam,
                tint: t ? { hue: num(t.uHue), sat: num(t.uSat), light: num(t.uLightB || t.uLight), flat: num(t.uFlat) } : null }); }
            return out; },
          // TREE-SHEETS: the sheets made and held, and the planted trees that asked for one not made (none, ever)
          sheetStat: () => ({ used: IMPA.sheets, rows: IMPA.used, held: IMPA.cap, px: IMP_G * IMP_TILE, stand: standsMade(), missing: Array.from(SHEETMISS, ([k, n]) => [k, n]) }),
          // IMP-SHARE (GATE IMPSHARE): the rows and the sheets they draw; proof(): every shared series baked afresh, as ?impshare=0
          // does, and both its maps compared byte for byte with the sheet it draws
          impShare: () => { const d = IMPA.tbl && IMPA.tbl.image.data;
            return { on: IMP_SHARE, rows: IMPA.used, sheets: IMPA.sheets, cap: IMPA.cap, px: IMP_G * IMP_TILE,
              list: [...ATLAS.values()].filter(a => a && a.layer >= 0).map(a => ({ key: a.key || 'cone', series: a.series || '', row: a.layer, sheet: IMPA.sheetOf(a.layer),
                z: d ? d[(2 * IMPA_MAX + a.layer) * 4 + 2] : null, cut: d ? +d[a.layer * 4 + 3].toFixed(3) : null, diam: d ? d[a.layer * 4 + 1] : null, want: a.diam, held: IMPA.H.held(a.layer), shares: a.shares === undefined ? null : a.shares })) }; },
          impShareProof: () => { const out = [], N = IMP_G * IMP_TILE;
            for (const [src, a] of [...ATLAS.entries()]) { if (!a || a.shares === undefined) continue;
              const b = bakeImpostorAtlasNow(src, { key: a.key, series: a.series }), r = { key: a.key, series: a.series, sheet: IMPA.sheetOf(a.layer), fresh: b.layer >= 0 ? IMPA.sheetOf(b.layer) : -1, cy: a.cy === b.cy, diam: a.diam === b.diam };
              for (const w of ['col', 'nrm']) { const p = new Uint8Array(N * N * 4), q = new Uint8Array(N * N * 4); a.read(p, w); b.read(q, w);
                let diff = 0, drawn = 0; for (let i = 0; i < p.length; i++) { if (p[i] !== q[i]) diff++; if (p[i]) drawn++; } r[w] = { diff, drawn }; }
              out.push(r); }
            return out; },
          sheetRead: (layer, which) => { for (const a of ATLAS.values()) if (a && a.layer === layer && a.read) { const px = new Uint8Array(a.N * a.N * 4); a.read(px, which); return px; } return null; },
          set: ng => { FILL.ng = NG = Math.max(16, Math.min(400, ng | 0)); SP2 = CH / NG; staleAll(); return NG; },
          // the thinning ramp (metres): full density to d0, the base's quarter from d1
          thin: (d0, d1) => { if (d0 !== undefined) uThin.value.set(+d0, Math.max(+d0 + 1, +d1)); return [uThin.value.x, uThin.value.y]; },
          budget: ms => { if (ms !== undefined) FILL.budgetMs = Math.max(0.5, +ms); return FILL.budgetMs; },
          prewarm: (cg, o) => prewarm(cg, o), ringReady: (cg, reach, loose) => ringReady(cg, reach, loose), ringStat: () => ringStat(),
          treeState: () => TREE_STATE.v };
      let tick = 0;
      // the streamer's worst FRAME - a slice, or the build's - is the hitch
      // a player would see; STAT.frameMax keeps it
      // G2930: THE RING FOLLOWS THE EYE. Its centre and its order were the aircraft's (cg) while what is SEEN is the
      // camera's: in the scenery editor's free camera a hillside 3 km from the parked aeroplane waited behind the whole of
      // the aircraft's ring. The eye (uCam, set before this call in worldUpdate) centres the ring and orders the queue; the
      // trunks the solver collides with stay the aircraft's (hitPass, cg). The roll-out's prewarm and ringReady keep cg.
      let eyeFwd = [0, 0, -1], urgentNow = false, rdyDirty = true, rdyLast = 0, lastEye = null, paceLast = 0, paceK = 1, paceCg = null, paceMoved = -1e9, paceMs = 0;
      const FRrec = () => (typeof window !== 'undefined' && window.FLIGHT_REC) || null;
      fillUpdate = cg => {
        const t = performance.now();
        const e = uCam.value, eye = (isFinite(e.x) && isFinite(e.z) && (e.x || e.y || e.z)) ? [e.x, e.y, e.z] : cg;
        const mw = camera.matrixWorld && camera.matrixWorld.elements;
        if (mw) { const fx = -mw[8], fz = -mw[10], l = Math.hypot(fx, fz); if (l > 1e-3) eyeFwd = [fx / l, 0, fz / l]; }
        // G2932: THE URGENT BUDGET - while an edited chunk waits, or a card stands in for the fill within FILL.urgentR of
        // the eye (a teleport, an edit, a free camera flown somewhere new), the step may spend FILL.urgentMs; the reveal
        // waits for 1.5 km of ring, so a roll-out never starts urgent and a steady flight stays on FILL.budgetMs
        lastEye = eye;
        // TREE-PACE: the frame's share of the clock (1 at 60 fps or faster, 2.4 at 25 fps; a stall over 0.25 s counts as 0.25 s)
        // TREE-PACE-2: the aircraft's own ground speed, not the camera's (an orbit round a parked aeroplane is standing still)
        if (cg && paceCg && t > paceLast && Math.hypot(cg[0] - paceCg[0], cg[2] - paceCg[1]) * 1000 > FILL.paceStillMps * (t - paceLast)) paceMoved = t;
        if (cg) paceCg = [cg[0], cg[2]];
        paceK = FILL.pace && paceLast && t - paceMoved > FILL.paceStillS * 1000 ? Math.max(1, Math.min(250, t - paceLast) * 0.06) : 1; paceLast = t;
        // WS-886 (Perf 29-30 Dec: the Plateau's loading +5-8 s since 'room', its 'settle' step 28 -> 33-36 s; home unchanged): UNDER THE LOADING
        // SCREEN (app.js worldAtRest's slice, FLYDIY_SLICE.until) no picture is shown, so there is no room to keep - the step waits for the
        // woods (B9: nothing loads in the garage or in flight), and the room's 1 ms floor made the fill's share of each slice smaller. There
        // the fill takes the flat budget as before WS-836 (with TREE-SETTLE's half of the slice), and keeps no room reading (its big calls
        // there would lift FILL.roomAvg for the flight's first pictures); 'room' starts when the picture shows (GATE TREEROOM 7)
        const underScreen = typeof window !== 'undefined' && !!(window.FLYDIY_SLICE && window.FLYDIY_SLICE.until);
        const PCr = FILL.paceMode === 'room' && !underScreen && typeof window !== 'undefined' ? window.FLYDIY_PACE : null;   // WS-836 TREE-ROOM (above)
        const full = PCr && PCr.workAvg ? fillRoomGrant(FILL, PCr.workAvg(), PCr.frameMs(), t - paceMoved <= FILL.paceStillS * 1000)
          : Math.min(Math.max(FILL.budgetMs, FILL.paceMaxMs), FILL.budgetMs * paceK);
        // PLANT-CALM (A0 20 Dec): while the aircraft moves, the frame that redraws the world's sun map builds no far trees on top (an urgent chunk still does)
        const paced = paceMs = FILL.calm && paceK === 1 && SHADOW_RATE.due() ? Math.min(full, FILL.calmMs) : full;
        const SLc = FILL.settle && typeof window !== 'undefined' ? window.FLYDIY_SLICE : null, slLeft = SLc && SLc.until ? (SLc.until - performance.now()) * 0.5 : 0;   // (TREE-SETTLE: half of what the slice has left, the other streamers keep their calls)
        const tF = performance.now();
        fillStep(eye, Math.max(urgentNow ? Math.max(paced, FILL.urgentMs) : paced, slLeft), cg);
        if (PCr) FILL.roomAvg += 0.1 * (performance.now() - tF - FILL.roomAvg);   // WS-836: the fill's own share, as the pacer's average weighs the frame (0.1)
        rdyFrame(eye);
        LAT.frame++;
        STAT.frameMax = Math.max(STAT.frameMax || 0, performance.now() - t);
      };
      const keyOf = (cx, cz) => cx * 4096 + cz;
      const d2Of = (c2, cg) => { const ax = (c2.cx + 0.5) * CH - cg[0], az = (c2.cz + 0.5) * CH - cg[2]; return ax * ax + az * az; };
      // the chunk's nearest ground point from p, horizontal (the shader's 3-D distance is never shorter)
      const nearOf = (c2, p) => { const nx = Math.max(Math.abs((c2.cx + 0.5) * CH - p[0]) - CH / 2, 0), nz = Math.max(Math.abs((c2.cz + 0.5) * CH - p[2]) - CH / 2, 0); return Math.hypot(nx, nz); };
      // THE ORDER (G2931): an edited (hot) chunk first; then every chunk INSIDE the stand cards' edge (the ones a card stands
      // in for), nearest the EYE first, one past 1.5 km and out of the view's half-plane as if 1.5x as far; a complement
      // 300 m behind its base; then the bases beyond the edge (the cards draw there anyway), nearest first. (The first cut
      // weighed the view everywhere: after a 5 km jump the front's far bases went before the near ring behind the eye, and
      // the 4 km ring was whole at 28 s against master's 14 - tools/perf/treestream_probe.js JUMP, 12 Oct)
      const prio = (c2, part, eye, edge) => {
        const ax = (c2.cx + 0.5) * CH - eye[0], az = (c2.cz + 0.5) * CH - eye[2], d2 = ax * ax + az * az;
        let d = Math.sqrt(d2);
        if (nearOf(c2, eye) > edge) return 1e7 + d;
        if (d > 1500 && (ax * eyeFwd[0] + az * eyeFwd[2]) / d < 0.2) d *= 1.5;
        if (part === FILLP) d += 300;
        return c2.hot ? d - 1e9 : d;
      };
      // a part becomes NEEDED (the latency's start): the first time it is queued, or the edit that made it stale
      const needAt = (c2, part) => { if (part === BASE) { if (!c2.tqb) { c2.tqb = performance.now(); c2.fqb = LAT.frame; } } else if (!c2.tqf) { c2.tqf = performance.now(); c2.fqf = LAT.frame; } };
      // what the ring should hold around the eye: every chunk inside R_ACT wants
      // its base, every chunk inside FILL_ACT wants its complement too (G2931: a part missing OR stale)
      // ...AND THE AIRCRAFT'S TRUNKS (G2930): with the eye away from the aircraft (a free camera), every chunk whose nearest
      // point is within HIT_ON of the CG is wanted whole too, and never evicted inside HIT_OFF - the solver's trees stay
      const wantFill = (c2, eye) => d2Of(c2, eye) < FILL_ACT * FILL_ACT;
      const nearCg = (c2, cg, r) => cg && cg !== lastEye && nearOf(c2, cg) < r;
      const refreshQueue = (eye, cg) => {
        const R = Math.ceil(R_ACT / CH);
        const ccx = Math.floor(eye[0] / CH), ccz = Math.floor(eye[2] / CH);
        const cells = [];
        for (let dz = -R - 1; dz <= R + 1; dz++) for (let dx = -R - 1; dx <= R + 1; dx++) cells.push(ccx + dx, ccz + dz);
        if (cg && Math.hypot(cg[0] - eye[0], cg[2] - eye[2]) > CH) {
          const Rh = Math.ceil(HIT_ON / CH) + 1, gx = Math.floor(cg[0] / CH), gz = Math.floor(cg[2] / CH);
          for (let dz = -Rh; dz <= Rh; dz++) for (let dx = -Rh; dx <= Rh; dx++) cells.push(gx + dx, gz + dz);
        }
        for (let ci = 0; ci < cells.length; ci += 2) {
          const cx = cells[ci], cz = cells[ci + 1];
          const mx2 = (cx + 0.5) * CH - eye[0], mz2 = (cz + 0.5) * CH - eye[2];
          let dd = mx2 * mx2 + mz2 * mz2;
          if (dd > R_ACT * R_ACT) {
            if (!cg) continue;
            const nx = Math.max(Math.abs((cx + 0.5) * CH - cg[0]) - CH / 2, 0), nz = Math.max(Math.abs((cz + 0.5) * CH - cg[2]) - CH / 2, 0);
            if (nx * nx + nz * nz >= HIT_ON * HIT_ON) continue;
            dd = 0;                          // the aircraft's: whole (its complement too)
          }
          { const wx = (cx + 0.5) * CH, wz = (cz + 0.5) * CH;
            if (wx < world.bounds.x0 || wx > world.bounds.x1 || wz < world.bounds.z0 || wz > world.bounds.z1) continue; }
          const k = keyOf(cx, cz);
          let c2 = chunks.get(k);
          if (!c2) { c2 = { cx, cz, base: null, fill: null, qb: false, qf: false, tqb: 0, tqf: 0, fqb: 0, fqf: 0 }; chunks.set(k, c2); rdyDirty = true; }
          if (stale(c2, c2.base) && !c2.qb) { c2.qb = true; needAt(c2, BASE); queue.push({ k, part: BASE }); }
          if (stale(c2, c2.fill) && !c2.qf && dd < FILL_ACT * FILL_ACT) { c2.qf = true; needAt(c2, FILLP); queue.push({ k, part: FILLP }); }
        }
        // what no longer wants a walk leaves the queue; the rest by prio (the base of a chunk before its complement)
        const edge = standCards && standCards.get ? standCards.get().near : 4000;
        for (let i = queue.length - 1; i >= 0; i--) {
          const c2 = chunks.get(queue[i].k);
          if (!c2 || !stale(c2, queue[i].part === BASE ? c2.base : c2.fill)) queue.splice(i, 1);
          else queue[i].p = prio(c2, queue[i].part, eye, edge);
        }
        queue.sort((a, b) => a.p - b.p);
      };
      // G1330 (TREE-HITBOX): THE FILL'S TRUNKS, near the aeroplane only. A built part within HIT_ON of the CG (its
      // chunk's nearest point) registers its trunks (world.treeHits 'fill:cx,cz:part'), and past HIT_OFF drops them:
      // the solver and the worker hold the few chunks round the aeroplane, never the island's million (at 60 m/s,
      // HIT_ON is 20 s of warning). Built from the part's records when it registers, so a far part costs nothing
      const HIT_ON = 1200, HIT_OFF = 1800;
      const hitPass = (c2, part, b, cg) => {
        if (!HITS || !b || !b.recs) return;
        const nx = Math.max(Math.abs((c2.cx + 0.5) * CH - cg[0]) - CH / 2, 0), nz = Math.max(Math.abs((c2.cz + 0.5) * CH - cg[2]) - CH / 2, 0);
        const d2 = nx * nx + nz * nz;
        if (!b.hit && d2 < HIT_ON * HIT_ON) {
          let n = 0; for (const rec of b.recs) n += rec.n - (rec.townN || 0);   // (TOWN-1: the town's trunks are not the fill's)
          const a = new Float32Array(n * 5); let o = 0; for (const rec of b.recs) o = trunksOf(rec, a, o, null);
          b.hit = 'fill:' + c2.cx + ',' + c2.cz + ':' + part; HITS.set(b.hit, a);
        } else if (b.hit && d2 > HIT_OFF * HIT_OFF) { HITS.drop(b.hit); b.hit = null; }
      };
      // what the ring no longer holds: past R_DROP the chunk goes whole, past
      // FILL_DROP its complement goes and its base stays - never a regeneration
      const evictPass = (eye, cg) => {
        for (const [k, c2] of chunks) {
          hitPass(c2, BASE, c2.base, cg); hitPass(c2, FILLP, c2.fill, cg);
          const dd = d2Of(c2, eye);
          if (dd >= R_DROP * R_DROP && !nearCg(c2, cg, HIT_OFF)) {
            if (cur && cur.c2 === c2) cur = null;
            dropPart(c2.base); dropPart(c2.fill); chunks.delete(k); rdyDirty = true;
          } else if (c2.fill && dd >= FILL_DROP * FILL_DROP && !nearCg(c2, cg, HIT_OFF)) {
            if (cur && cur.c2 === c2 && cur.part === FILLP) cur = null;
            dropPart(c2.fill); c2.fill = null; c2.qf = false; c2.tqf = 0; rdyDirty = true;
          } else if (!c2.fill && c2.tqf && dd >= FILL_ACT * FILL_ACT) c2.tqf = 0;   // a complement no longer wanted is not waiting
        }
      };
      // A BUILT PART LANDS (G2931): it replaces the part it was walked to replace in the same frame - the old one stood
      // until now - its trunks register, and the ring's clock reads how long it was needed (G2933: the recorder's 'tree')
      const landPart = (c2, part, b, cg, eye) => {
        const old = part === BASE ? c2.base : c2.fill;
        if (old) { dropPart(old); LAT.swaps++; }
        if (part === BASE) { c2.base = b; c2.qb = false; } else { c2.fill = b; c2.qf = false; }
        const hot = !!c2.hot;
        if (!c2.qb && !c2.qf) c2.hot = false;   // nothing of it queued any more (a complement past FILL_ACT is not wanted)
        hitPass(c2, part, b, cg);
        rdyDirty = true;
        const tq = part === BASE ? c2.tqb : c2.tqf, fq = part === BASE ? c2.fqb : c2.fqf;
        if (part === BASE) c2.tqb = 0; else c2.tqf = 0;
        if (!tq) return;
        const ms = performance.now() - tq, fr = LAT.frame - fq, d = nearOf(c2, eye);
        LAT.n++; LAT.sumMs += ms; LAT.maxMs = Math.max(LAT.maxMs, ms); LAT.maxFr = Math.max(LAT.maxFr, fr);
        if (!old && d < uThin.value.y) { LAT.nearMaxMs = Math.max(LAT.nearMaxMs, ms); LAT.nearMaxFr = Math.max(LAT.nearMaxFr || 0, fr); }
        if (ms > FILL.lateS * 1000) LAT.late++;
        // the recorder: every part the eye could see the fill of (inside the complement's reach), every edited one,
        // every late one - not the far bases' routine
        const FR = FRrec();
        if (FR && FR.event && (d < uThin.value.y || hot || ms > FILL.lateS * 1000))
          FR.event('tree', ms, (part === BASE ? 'base ' : 'fill ') + c2.cx + ',' + c2.cz + ' at ' + Math.round(d) + ' m' + (old ? ' swap' : '') + (hot ? ' hot' : '') +
                   ' | ' + fr + ' fr, walk+build ' + STAT.lastMs.toFixed(1) + ' ms, queue ' + queue.length + (urgentNow ? ', urgent' : ''));
      };
      // one frame's (or one prewarm tick's) worth of streaming: walk rows of
      // the part under generation until the budget is spent; a finished walk
      // builds at once and, budget permitting, the next queued part starts
      // TREE-FLAT (Perf Lead 24 Dec): THE STEP KEEPS ITS GRANT. TREE_FILL.stat() had the step at 16-17 ms against a 9.8 ms grant
      // (TREE-PACE, 1060 and 3080) and 5.4 against 4 flat; the 3080's CPU profiles of 23 Dec (Gamer, w15 and low over HOME): 112 of
      // 119 steps over, up to 28 ms over. The clock was read only BETWEEN units, and three units were big:
      //  - a walk ROW, read after it: 160 points, and FOREST-EDGE's 192 m tiles (48 x 48 ground reads, 5-10 ms each) built inside
      //    ONE point when the row reached a new band of them - the profile's longest steps were 17-34 ms of walk, 93 % edge tiles;
      //  - the build's set-up: every rung's InstancedMesh made at once (three fills each with identity matrices): 11.5 ms;
      //  - the impostor and its far proxy (one InstancedMesh of every tree each): 6-7 ms.
      // Now the clock is read BEFORE each unit and every unit is small: a segment of FILL.walkSeg points of a row; a row of an edge
      // tile's cells (a point that meets a cold tile throws it out - edgeField's hold - and is read again once edgeField.warm has
      // built it); in the build one mesh, 256 trees, the impostor, or the chunk's joining with its landing. The step's first unit
      // always runs (the ring moves whatever the frame). So a step ends within its grant plus ONE unit (TREE_FILL.stat(): fillMs,
      // overMs, maxOverMs). The rows, the points, the tiles and the builds are the same, in the same order: the same woods.
      const EDGE_HOLD = { ti: 0, tj: 0 };
      const edgeWarm = (w, until) => {   // (in the walk's own scope of reads: the tile's cells answer as they did inside the point)
        if (world.buildReads) world.buildReads(1);
        try { return edgeD.warm(w.ti, w.tj, until); } finally { if (world.buildReads) world.buildReads(-1); }
      };
      // FILL-COST (Perf Lead 24 Dec, the HP load: TREE-FLAT made the same woods cost ~5.7x the walk and 5x the build in node -
      // walk 290 -> 1 642 ms, build 15 -> 73 ms for 92 builds / 171 479 trees): a walk SEGMENT is one walk() call, and each call
      // took the biomes' knobs snapshot again (28c BIO.hold: 'the walk's top cost') - 5 segments a row where a row was one call.
      // The step holds ONE snapshot for all its walk units, taken at its first walk unit and dropped when the step ends (the
      // editor's live knobs still reach the next step, as they reached the next row). ?fillhold=0 the per-call snapshot again
      const FILL_HOLD = !(typeof location !== 'undefined' && /[?&]fillhold=0(?:&|$)/.test(location.search || ''));
      const BIO_STEP = { on: false };
      const fillStep = (eye, budgetMs, cg) => {
        try { return fillStepRun(eye, budgetMs, cg); } finally { if (BIO_STEP.on) { BIO_STEP.on = false; BIO.hold(false); } }
      };
      const fillStepRun = (eye, budgetMs, cg) => {
        cg = cg || eye;
        const t0 = performance.now(), end = t0 + budgetMs;
        const maint = !(tick++ % 12) || (!cur && queue.length);
        if (maint) refreshQueue(eye, cg);
        let built = 0, units = 0;
        UNIT.on = true; UNIT.max = 0; UNIT.t = performance.now();
        const go = () => { const ok = unitMark() < end || !units; units++; return ok; };   // the step's first unit always; every other one inside the grant
        for (;;) {
          if (!cur) {
            if (!queue.length) break;
            const q = queue.shift(), c2 = chunks.get(q.k);
            if (!c2 || !stale(c2, q.part === BASE ? c2.base : c2.fill)) continue;
            // ep: the generation this walk answers (an edit after it starts restales the chunk and drops the walk)
            cur = { c2, part: q.part, recs: SHAPE.list.map(() => []), gz: 0, gx: 0, walkMs: 0, ep: GEN };
          }
          // G1194 (METLA-RETURN): the walk in slices, the budget read before EACH - a row over ground the premises cook does not
          // ship (the 9 km ring's edge over Metlakatla, the town on) bakes its raster tiles lazily, ~190 of them in 8
          // rows: one 100+ ms frame. The same rows in the same order (walk's points do not depend on the slicing)
          if (cur.gz < NG) {
            if (!go()) break;
            const t = performance.now();
            if (cur.warm) { if (edgeWarm(cur.warm, -Infinity)) cur.warm = null; }   // the cold edge tile a point met: ONE row of its cells a unit
            else {
              const gx1 = HOSTB && !SHAPE.real ? NG : Math.min(NG, cur.gx + FILL.walkSeg), ED = edgeD && edgeD.warm ? edgeD : null;   // (cones refused: the row in one call, counted once)
              if (FILL_HOLD && !BIO_STEP.on && BIO && BIO.hold && !BIO.held) { BIO.hold(true); BIO_STEP.on = true; }   // FILL-COST: one knobs snapshot a step
              WSEG = { gx0: cur.gx, gx1, st: cur }; if (ED) ED.hold = EDGE_HOLD;
              try { walk(cur.c2.cx, cur.c2.cz, cur.recs, cur.gz, cur.gz + 1, cur.part); cur.gx = gx1; if (gx1 >= NG) { cur.gz++; cur.gx = 0; } }
              catch (e) { if (e !== EDGE_HOLD) throw e; cur.warm = { ti: e.ti, tj: e.tj }; }   // cur.gx: the point that met it (walkRows)
              finally { WSEG = null; if (ED) ED.hold = null; }
            }
            cur.walkMs += performance.now() - t;
            continue;
          }
          const c2 = cur.c2, part = cur.part;
          const live = () => chunks.get(keyOf(c2.cx, c2.cz)) === c2;
          // evicted while it was being walked: nothing to build
          if (!cur.gen && !live()) { cur = null; continue; }
          // G1297: THE BUILD IN SLICES - resumed until the step's budget is spent; the chunk goes live on its last slice
          if (!go()) break;
          if (!cur.gen) cur.gen = buildGen(c2.cx, c2.cz, cur.recs, performance.now() - cur.walkMs, performance.now(), part);
          fillDeadline = end;
          let r; try { r = cur.gen.next(); } finally { fillDeadline = Infinity; }
          if (!r.done) continue;           // it stopped at the grant (the next go() ends the step): the rest next frame
          const b = r.value; b.ep = cur.ep;
          if (live()) landPart(c2, part, b, cg, eye);   // G1330: its trunks, at once when it is near
          else dropPart(b);                // evicted during its last slices: built, and gone at once
          built++;
          cur = null;
          if (built >= Math.min(6, Math.max(2, Math.round(2 * paceK)))) break;   // two builds a step at most at 60 fps (TREE-PACE: more on a slower frame)
        }
        unitMark(); UNIT.on = false;   // (the last unit, when the queue or the builds' cap ended the step)
        if (maint) evictPass(eye, cg);
        const ms = performance.now() - t0;
        SPAN.grant = budgetMs; SPAN.ms = ms; SPAN.over = Math.max(0, ms - budgetMs); if (SPAN.over > SPAN.maxOver) SPAN.maxOver = SPAN.over;
        SPAN.unit = UNIT.max; if (UNIT.max > SPAN.maxUnit) SPAN.maxUnit = UNIT.max;
      };
      // THE READINESS PASS (G2930), once a frame: the cells' targets when anything landed or left (and every 12th frame,
      // the eye having moved), the cards' dissolve stepped toward them, the texture re-sent when a byte moved. Its census:
      // the cards standing in now (standIn, standInNear inside the cards' edge), the cells inside the edge with neither
      // layer (holes: an unready chunk whose stand cards are not built either), the oldest wait among the near ones
      const rdyFrame = eye => {
        if (!RDY) return;
        const now = performance.now(), dt = rdyLast ? Math.min(0.25, (now - rdyLast) / 1000) : 0; rdyLast = now;
        if (rdyDirty || !(tick % 12)) {
          RDY.want.fill(0);
          const thin = uThin.value.y, SC = standCards && standCards.get ? standCards : null, edge = SC ? SC.get().near : 4000;
          let si = 0, sn = 0, holes = 0, oldest = 0, urg = false, minU = 1e9;
          for (const [, c2] of chunks) {
            const i = RDY.at(c2.cx, c2.cz); if (i < 0) continue;
            const nd = nearOf(c2, eye);
            if (c2.base && (c2.fill || nd > thin)) RDY.want[i] = 1;
            else {
              si++; if (nd < minU) minU = nd;
              if (nd < edge) {
                sn++;
                const w = Math.max(c2.base ? 0 : now - (c2.tqb || now), c2.fill || nd > thin ? 0 : now - (c2.tqf || now)); oldest = Math.max(oldest, w);
                if (SC && SC.has && !SC.has((c2.cx + 0.5) * CH, (c2.cz + 0.5) * CH)) holes++;
              }
              if (nd < FILL.urgentR) urg = true;
            }
            if (c2.hot && (c2.qb || c2.qf)) urg = true;
          }
          LAT.standIn = si; LAT.standInNear = sn; LAT.minUnreadyM = minU; LAT.minUnreadyLow = Math.min(LAT.minUnreadyLow === undefined ? 1e9 : LAT.minUnreadyLow, minU); LAT.holes = SC ? holes : null; LAT.oldestMs = oldest; urgentNow = urg;
          RDY.moving = true; rdyDirty = false;
        }
        if (LAT.holes) LAT.holeFrames = (LAT.holeFrames || 0) + 1;
        if (!RDY.moving) return;
        let mv = false, ch = false;
        const W = RDY.want, C = RDY.cur, D = RDY.data, up = dt / Math.max(0.05, FILL.rdyS);
        for (let i = 0; i < W.length; i++) {
          const w = W[i]; let c = C[i];
          if (c === w) continue;
          c = w < c ? w : Math.min(w, c + up); C[i] = c;
          const v = Math.round(c * 255); if (D[i] !== v) { D[i] = v; ch = true; }
          if (c !== w) mv = true;
        }
        RDY.moving = mv;
        if (ch && RDY.tex) RDY.tex.needsUpdate = true;
      };
      // THE ROLL-OUT SCREEN'S STEP (S3): a big budget, nobody watching. Returns
      // where the ring stands; done when every chunk inside R_ACT has its base
      // and every chunk inside FILL_ACT its complement. While the payload is
      // still pending it does no walking (the cones would be evicted when the
      // trees land); a failed payload is 'fallback' and the cones are the ring.
      // reach (G562): the roll-out waits for the ring within `reach` only - the streamer grows the rest in the game,
      // nearest first (the user: "keep loading assets as we go ... that's how MSFS does it")
      // B9 (G1020): `loose` - the ring within `reach` stands, whatever chunk the streamer is half-way through elsewhere
      // (app.js keys its 'ring' step on it: a chunk left in progress by the flight is not a missing ring)
      const ringReady = (cg, reach, loose) => {
        const RA = Math.min(R_ACT, reach || R_ACT), R = Math.ceil(RA / CH);
        const ccx = Math.floor(cg[0] / CH), ccz = Math.floor(cg[2] / CH);
        for (let dz = -R - 1; dz <= R + 1; dz++) for (let dx = -R - 1; dx <= R + 1; dx++) {
          const cx = ccx + dx, cz = ccz + dz;
          const mx2 = (cx + 0.5) * CH - cg[0], mz2 = (cz + 0.5) * CH - cg[2];
          const dd = mx2 * mx2 + mz2 * mz2;
          if (dd > RA * RA) continue;
          { const wx = (cx + 0.5) * CH, wz = (cz + 0.5) * CH;
            if (wx < world.bounds.x0 || wx > world.bounds.x1 || wz < world.bounds.z0 || wz > world.bounds.z1) continue; }
          const c2 = chunks.get(keyOf(cx, cz));
          if (!c2 || !c2.base) return false;
          if (dd < FILL_ACT * FILL_ACT && !c2.fill) return false;
        }
        return !!loose || !cur;
      };
      const ringStat = () => { let base = 0, fill = 0; for (const [, c2] of chunks) { if (c2.base) base++; if (c2.fill) fill++; }
        return { live: chunks.size, base, fill, queued: queue.length, busy: !!cur || queue.length > 0, budgetMs: FILL.budgetMs, paceK: +paceK.toFixed(2), paceMs: +paceMs.toFixed(2), paceMaxMs: FILL.paceMaxMs, trees: STAT.trees, gens: STAT.gens }; };
      const prewarm = (cg, o) => {
        const budget = (o && o.budgetMs) || 60;
        if (TREE_STATE.v === 'pending') return Object.assign({ phase: 'trees', done: false, trees: 'pending' }, ringStat());
        tick = 0;                          // a maintenance pass every tick under the screen
        fillStep(cg, budget, cg);
        rdyFrame(cg);                      // G2930: the cards hide where the ring stands at the reveal
        const done = ringReady(cg, o && o.reach);
        return Object.assign({ phase: done ? 'done' : 'ring', done, trees: TREE_STATE.v }, ringStat());
      };
      // G730 (B1-LAG): EVERY RUNG THE PARTITION CAN SHOW, AS THE DRAW WILL MEET IT. A parked rung is out of the graph
      // (RUNGS, above), so the roll-out's compile never met a rung no tree stood on at the reveal, and the first one the
      // taxi reached linked on its frame: the fill's M_Branch.003 / M_Bark.003 in the chunk at (-512, 512) and their
      // depth, 567 ms at +32 s, every run, every build. One stand-in per ladder material of the woodland (PROTO) and the
      // fill (SHAPE.list: every species a mix can plant, every series, every rung) on the kind the chunks draw it on -
      // an InstancedMesh WITH an instanceColor (both planters set one: instancingColor is in the program key) - casting
      // through the rung's own depth material. app.js compiles it lit and through the depth variants (rungPrelink).
      const rungWarm = () => {
        const g = new THREE.Group(), seen = new Set();
        const col = new THREE.InstancedBufferAttribute(new Float32Array(3).fill(1), 3);
        const add = q => {
          if (!q || !q.geo || !q.mat || seen.has(q.mat)) return;
          seen.add(q.mat);
          const m = new THREE.InstancedMesh(q.geo, q.mat, 1);
          m.instanceColor = col; m.renderOrder = -1; m.frustumCulled = false;
          m.castShadow = true; m.receiveShadow = true;
          if (q.depth) m.customDepthMaterial = q.depth;
          m.userData.rungWarm = true;
          g.add(m);
        };
        for (const list of [PROTO || [], SHAPE.real ? SHAPE.list : []])
          for (const H of list) for (const S of H.series || []) for (const R of S.ladder || []) for (const q of R.parts || []) add(q);
        return g;
      };
      fillApi = { prewarm, ringReady, ringStat, rungWarm, treeState: () => TREE_STATE.v };   // after the consts: no dead zone
    }
  }

  // ...unless HOME is a premises runway with no declared site furniture (an
  // island's field, G404): the premises renderer draws its strip, apron and
  // buildings, and there is no analytic shed, fence or windsock to stand
  // THE CLUB HANGAR ON AN ISLAND (G434): the premises' HOME site names a `hangar` (the runway
  // record's, runwaySite's shape) and ONLY the shed is stood here - the garage's own shell on the
  // composed ground, the building the aeroplane rolls out of; the apron, the fence, the windsock,
  // the paving and the strip's paint are the premises record's own (materials, surfaces, sites,
  // the strip's look), drawn by render_premises and standStrip below. Nothing analytic is invented.
  yield 'airfield';
  const ISLAND_SITE = !!world.island;
  if (!(world.island && !(siteOf('HOME') && siteOf('HOME').hangar))) { // THE BASE AERODROME, from the ONE declaration (G123)
    // Every number in this block used to be a literal: a 1100 x 30 strip at
    // (-520, 0) restated by hand beside the 'HOME' record that already said
    // so, three coloured boxes for buildings, and decals for an apron that ran
    // under one of them and a taxiway that reached nothing. It now reads
    // src/core/25_airfield.js - the runway derived from the registry record,
    // the site (paving, buildings, furniture) declared once and shared with
    // the garage, so the field you taxi on and the field you see through the
    // hangar door cannot disagree.
    //
    // each layer gets its own height: coplanar decals + a log depth buffer z-fight
    // lit like the terrain, so the same sun shadows fall across them
    const SITE = siteOf('HOME');    // the registry's default (HANGARS S5)
    const WANISO = MAX_ANISO;
    const HOME = world.aerodromes.find(a => a.id === 'HOME') || world.aerodromes[0];
    const R = siteRunway(HOME);
    standRunwayLights(HOME, o => o);                    // G443: the analytic field's lights (standStrip skips this HOME)
    const decal = (w, h, color, y, x, z) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
        worldLambert({ color: C(color), depthWrite: false,
          transparent: true }));
      m.rotation.x = -Math.PI / 2;
      m.renderOrder = Math.round(y * 100);
      m.receiveShadow = true;
      m.position.set(x, y, z); scene.add(m); return m;
    };
    // rectangles arrive as world-frame {x0,x1,z0,z1}; a decal wants centre+size
    const decalRect = (r, color, y) => decal(Math.abs(r.x1 - r.x0), Math.abs(r.z1 - r.z0),
      color, y, (r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2);
    if (!ISLAND_SITE) { // strip + all markings baked into ONE texture on ONE plane at 2 cm:
      // the old per-marking decal stack (5..17 cm) was visibly floating and
      // buried the foam trainer (14 cm tall) under its own runway markings.
      //
      const RW = 4096, RH = 128;                       // ~3.7 px/m at 1100 x 30
      const cv2 = document.createElement('canvas'); cv2.width = RW; cv2.height = RH;
      const q = cv2.getContext('2d');
      // the markings are painted by the SITE, not here (G123) — the garage
      // door looks at this same strip, and one recipe is the point.
      // TWO LAYERS, as in the garage: scanned mown grass with the paint laid
      // over it. One canvas of green-with-markings is a picture of a runway,
      // and it cannot wear the grass the field beside it wears.
      sitePaintStrip(q, R, RW, RH, true);              // marks only
      const rtex = new THREE.CanvasTexture(cv2);
      rtex.colorSpace = THREE.SRGBColorSpace;
      rtex.anisotropy = MAX_ANISO;
      const yaw = Math.atan2(-R.dz, -R.dx);
      const mkGeo = (metric) => {
        const g = new THREE.PlaneGeometry(R.len, R.wid);
        if (metric) {
          const uv = g.attributes.uv;
          for (let i = 0; i < uv.count; i++)
            uv.setXY(i, uv.getX(i) * R.len, uv.getY(i) * R.wid);
          uv.needsUpdate = true;
        }
        g.rotateX(-Math.PI / 2);
        // the canvas runs end1 -> end0 along local +x; turn the whole geometry
        // so that axis IS the runway's, whatever heading the record carries
        g.rotateY(yaw);
        return g;
      };
      const gmaps = siteGroundMaps(THREE, 'grass004', 2, WANISO);
      const base = new THREE.Mesh(mkGeo(!!gmaps), gmaps
        ? new THREE.MeshStandardMaterial(Object.assign({ userData: { progOwner: 'terrain / home site / grass base' },
            roughness: 1, metalness: 0, depthWrite: false, transparent: true }, gmaps))
        : worldLambert({ color: C(0x6b7a36), depthWrite: false,
            transparent: true }));
      base.position.set(R.cx, 0.02, R.cz);
      base.renderOrder = 2;
      base.receiveShadow = true;
      scene.add(base);
      // LIT, not Basic (A6, 2026-09-20): an unlit paint is a day-bright paint at night - at the night's
      // exposure (x43 000) the threshold bars and the edge lines were white slabs on a moonlit field
      if (PAV && PGm) {
        // THE PAVEMENT (v1.16): the analytic HOME is a grass strip - the module draws its worn wheel
        // tracks and the paint over the scanned base above (the field's ground over the sea plane at 0)
        const LKh = PGm.RUNWAY_LOOKS.grass, RS = PAV.resolve(null, null, LKh);
        const sd = { len: HOME.len, wid: HOME.wid, hdg: HOME.hdg, cx: HOME.x, cz: HOME.z, origin: [Math.round(HOME.x), Math.round(HOME.z)], shoulderW: PAV.shoulderFor(RS.band, RS.recipe), cls: RS.cls, seed: pavSeed('HOME'), heightAt: world.terrainH, lift: 0.05, resU: 6, resV: 3 };   // (WS-794: its own origin)
        const pm = new THREE.Mesh(PAV.stripGeometry(THREE, sd), PAV.make(THREE, { lib: pavLib(PAV.keysFor([RS.cls])), cls: RS.cls, marks: PAV.marksOf(R, sitePaintStrip), recipe: RS.recipe, band: RS.band }));
        pm.renderOrder = 3; pm.receiveShadow = true; pm.frustumCulled = false; pm.name = 'pavement:HOME'; pm.position.set(sd.origin[0], 0, sd.origin[1]); scene.add(pm);
      } else {
        const strip = new THREE.Mesh(mkGeo(false),
          worldLambert({ map: rtex, transparent: true, depthWrite: false }));
        strip.position.set(R.cx, 0.025, R.cz);
        strip.renderOrder = 3;
        strip.receiveShadow = true;
        scene.add(strip);
      }
    }

    const markGeo = new THREE.BoxGeometry(0.5, 0.7, 1.6);
    const markMat = worldLambert({ color: C(0xe4dccb) });
    if (!ISLAND_SITE) for (const P of siteMarkers(HOME)) {
      const m = new THREE.Mesh(markGeo, markMat);
      m.position.set(P.x, 0.35, P.z);
      m.castShadow = true; m.receiveShadow = true; scene.add(m);
    }

    const wall = C(0xcbb79a), roofc = C(0x9c5f43), trim = C(0x6d5744);
    const building = (x, z, w, d, hgt, ry, wc) => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, hgt, d),
        worldLambert({ color: wc || wall }));
      body.position.y = hgt / 2;
      const r = d * 0.60;
      const rg = new THREE.CylinderGeometry(r, r, w * 1.05, 3, 1);
      rg.rotateY(Math.PI / 2); rg.rotateZ(Math.PI / 2);
      const roof = new THREE.Mesh(rg, worldLambert({ color: roofc }));
      roof.position.y = hgt + r * 0.5 - 0.02;
      g.add(body); g.add(roof);
      g.traverse(o => { o.castShadow = true; o.receiveShadow = true; });
      g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
      return g;
    };
    for (const b of SITE.buildings || [])
      building(b.x, b.z, b.w, b.d, b.h, b.ry, b.trim ? trim : null);

    // THE HANGAR IS THE HANGAR (G123). Where a 15 x 10 box stood, the real
    // shell now stands - the same genHangarBuild the garage runs, asked for
    // its exterior: doors shut, no fittings, no interior frame, no lights of
    // its own. Its dims are HANDED IN now (HANGARS S1): app.js composes the
    // player's own record over the declaration — which GATE SITE still holds
    // against hangar.js's own defaults — so the building you taxi past is
    // the room you were just standing in, at whatever size the sliders made
    // it. `setShedDims` re-stands it live when they move.
    //
    // It ASKS whether the room can be built at all, the way app.js does: a
    // stubbed THREE is a missing building, not a crash, and the smoke gate
    // runs with one (which also leaves shedDims undefined there — the
    // declaration is the fallback, and SITE.hangar is a legal dims object).
    // mergeShell(group, castMin): a static group's plain meshes merged by (material, attribute layout, casts,
    // receives, renderOrder) into one mesh each, in the group's own frame (the LOD above it keeps its pose).
    // A mesh casts only if it did AND its posed box is at least castMin in two of its three extents. What cannot
    // be merged as is (an instanced, skinned or multi-material mesh, interleaved or morphed buffers, a transparent
    // piece) is carried across untouched. Returns the new group (the sources' geometries disposed), or null when there was
    // nothing to merge.
    // SHELL: the dial (the A/B): merge false = the 278 meshes as built; castMin 0 = every piece casts as before.
    // WORLD.shell(o) sets it and re-stands the shed at its current dims.
    const SHELL = { merge: true, castMin: 0.5, coarseShare: 0.03, swapPx: 48, swapM: [200, 900],   // (G1398: the coarse rung and its switch)
      // G3532 (HANGARS-LOOK): the player's sheds built as the scenery's hangars are (HANGAR_GEN); ?shellpolish=0 the bare exterior
      polish: !(typeof location !== 'undefined' && /[?&]shellpolish=0(&|$)/.test(location.search || '')) };
    // G3532 (HANGARS-LOOK, the user 24 Oct: "the garages' outsides should match the real scenery buildings: simplified but
    // matching"): the scenery's own hangars (the flying club's, Tamgas Hill's, the fire point's) are HANGAR_GEN items - hangar.js's
    // very exterior baked into bags with the house's polish over it (the casings, the gutters and downpipes, the flue and its
    // smoke), its ground skirt on the terrain and its occlusion baked - while the player's sheds stood the bare exterior. Now a
    // player's shed is that same build at ITS shell and dims: the house frame (the door to +z) turned under the hangar's (the
    // door at local -x) by -PI/2 and dropped by the slab's floorY, so the floor, the door and every reader of the shed (the
    // stand, the roll-out, the coarse rung) are where they were; the ground is the world's, in the house frame; the finish is
    // the build's own (G3531: the shell's materials are clones, so the player's dress lays on them alone). Returns the shape
    // genHangarBuild's exterior had ({ group, mats by hangar.js's names, dims }) or null (the caller builds the bare one).
    const POLISH_PRESET = { field: 'field shed', club: 'club hangar', works: 'works hangar' };
    function polishedShell(H, dims, shell) {
      const DG = typeof window !== 'undefined' ? window.DERELICT_GEN : null;
      if (shell === 'works' && DG && DG.build && SHELL.polish && typeof document !== 'undefined') { const d = derelictShell(DG, H, dims); if (d) return d; }
      const HGN = typeof window !== 'undefined' ? window.HANGAR_GEN : null;
      if (!SHELL.polish || !HGN || !HGN.build || !HGN.PRESETS || typeof document === 'undefined' || !POLISH_PRESET[shell]) return null;
      const P = Object.assign({}, HGN.DEF, HGN.PRESETS[POLISH_PRESET[shell]],
        { HW: dims.HW, HD: dims.HD, EAVE: dims.EAVE, doorW: dims.door > 0 ? dims.door : 0, leaves: dims.leaves === 2 ? 2 : 0, lights: 0, sign: 0, signKey: '', ownShell: 1 },   // (G3537: its own door; G3531: its own shell finish)
        HGN.signDials ? HGN.signDials(dims.sign) : {},   // (G3540: its own sign, the room's too)
        HGN.groundDials ? HGN.groundDials(dims.ground) : {});   // (G3541/G3542: its own ground - the apron, the dark ring, the dark foot - the room's too)
      const fy = P.floorY || 0, c = Math.cos(H.ry || 0), sn = Math.sin(H.ry || 0), y0 = H.y !== undefined ? H.y : 0;
      // (X, Z) in the house frame -> the hangar's local (x = -Z, z = X) -> the world (the node's yaw), the height back in the frame
      P.ground = (X, Z) => { const hx = -Z, hz = X; return world.terrainH(H.x + hx * c + hz * sn, H.z - hx * sn + hz * c) - y0 + fy; };
      let F = null, built = null;
      try { F = HGN.makeFinish(); HGN.applyFinish(P, F); built = HGN.build(P, 0, F); }
      catch (e) { console.warn('player shed polish:', e && e.message); return null; }
      if (!built || !built.stats || built.stats.source !== 'hangar.js') return null;   // headless / no canvas: the bare exterior
      const group = new THREE.Group(), inner = new THREE.Group();
      inner.rotation.y = -Math.PI / 2; inner.position.y = -fy; group.add(inner);
      for (const k of built.BAGS) if (built.bags[k] && built.MAT[k]) { const m = built.bags[k].mesh(inner, built.MAT[k]); if (m && k === 'glass') m.castShadow = false; }   // (G3540: the sign's face casts nothing; its plank does)
      const flat = [];
      if (built.bags.smoke && F.MAT.smoke) { const m = built.bags.smoke.mesh(inner, F.MAT.smoke); if (m) { m.renderOrder = 10; flat.push(m); } }
      if (built.bags.aoskirt && F.MAT.aoskirt) { const m = built.bags.aoskirt.mesh(inner, F.MAT.aoskirt); if (m) { m.renderOrder = 5; flat.push(m); } }
      F.SHADE_U.uDirtY0.value = y0 - fy;   // G581: the dirt line drawn in the house frame, lifted by where it stands
      // G3541/G3542: the shed's ground pad on the terrain (one draw: the apron, the dark ring round the walls), shadowed
      const pad = built.pad && HGN.padMesh ? HGN.padMesh(THREE, built.pad) : null;
      if (pad) inner.add(pad);
      const mats = {};
      for (const k in built.MAT) if (k.slice(0, 2) === 'h_') mats[k.slice(2)] = built.MAT[k];
      if (shell === 'club') { const nb = nameBoard('HANGAR 2', P); if (nb) inner.add(nb); }   // DERELICT-HANGAR: the medium one is Hangar 2
      return { group, mats, flat, pad, dims: { HW: dims.HW, HD: dims.HD, EAVE: dims.EAVE, RIDGE: dims.EAVE + 2.6 }, polished: true, stats: built.stats };
    }
    // DERELICT-HANGAR (the user 9 Nov: "the large hangar ... restoring it, from the state of the actual Metlakatla or Annette
    // Island World War II hangar"; the room is this mesh too): THE LARGE HANGAR OUTSIDE is DERELICT_GEN's - at the stage the
    // shed holds (dims.stage: 0 derelict .. 3 restored, the story's; a player's works is the restored hangar), its galleries
    // the shell's, on the world's ground (the house frame turned under the shed's as polishedShell's), its own finish. No
    // player dress (its cladding is its own), the coarse rung's casters its cladding and its roof.
    // THE NAME BOARD (the user 9 Nov: "if you call that hangar 2 ... maybe this one should be called hangar 1, the other one
    // should be called hangar 2"): the large hangar's board's style (white on a deep blue, a border), on the wall pier right
    // of the door seen from the apron - the gable over the door is the plot's own painted sign's - 2.1 x 0.62 m, 3.2 m up
    let NAME_TEX = null;
    function nameBoard(text, P) {
      if (typeof document === 'undefined' || typeof MATLIB === 'undefined') return null;
      if (!NAME_TEX) {
        const c = document.createElement('canvas'); c.width = 512; c.height = 152; const g = c.getContext('2d');
        g.fillStyle = '#1d3557'; g.fillRect(0, 0, 512, 152); g.strokeStyle = '#e8e6df'; g.lineWidth = 6; g.strokeRect(9, 9, 494, 134);
        g.fillStyle = '#efede6'; g.font = 'bold 78px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 80);
        NAME_TEX = new THREE.CanvasTexture(c); NAME_TEX.colorSpace = THREE.SRGBColorSpace; NAME_TEX.anisotropy = 8;
      }
      const HW = P.HW, HD = P.HD, door = P.doorW > 0 ? P.doorW : Math.max(6, 2 * HW - 5), pier = HW - door / 2;
      if (pier < 2.3) return null;                                   // no wall beside the door to take it
      const w = Math.min(2.1, pier - 0.3), h = w * 152 / 512, m = MATLIB.shared(THREE, 'std', { map: NAME_TEX, roughness: 0.6, metalness: 0.05 }, 'namebrd', 'town / hangar shell / name board');
      const geo = new THREE.BoxGeometry(w, h, 0.03), mesh = new THREE.Mesh(geo, m);
      mesh.position.set(door / 2 + pier / 2, (P.floorY || 0) + 3.2, HD + 0.14); mesh.castShadow = false; mesh.receiveShadow = true; mesh.name = 'shed:nameboard';
      return mesh;
    }
    function derelictShell(DG, H, dims) {
      const gal = (typeof SHELLS !== 'undefined' && SHELLS.works && SHELLS.works.galleries) || { right: 1.0, left: 1.0, lean: 6 };
      const stage = Number.isFinite(+dims.stage) ? Math.max(0, Math.min(3, Math.round(+dims.stage))) : 3;
      const P = Object.assign({}, DG.DEF, { stage, HW: dims.HW, HD: dims.HD, EAVE: dims.EAVE, gallery: gal.lean, galleryL: gal.left, pierR: gal.right,
                                            apron: 0, lamps: 0, doorOpen: 0, backOpen: 0, aoGround: 1 });
      const fy = P.floorY || 0, c = Math.cos(H.ry || 0), sn = Math.sin(H.ry || 0), y0 = H.y !== undefined ? H.y : 0;
      P.ground = (X, Z) => { const hx = -Z, hz = X; return world.terrainH(H.x + hx * c + hz * sn, H.z - hx * sn + hz * c) - y0 + fy; };
      let F = null, built = null;
      // each stage its own materials (MATLIB's scope): a held shed (restored) and a closed one (derelict) side by side - the
      // career's HANGAR 1 beside HOME.2 - never re-dress each other's shared records
      try { F = DG.makeFinish('world' + stage); DG.applyFinish(P, F); built = DG.build(P, 0, F); }
      catch (e) { console.warn('the large hangar outside:', e && e.message); return null; }
      if (!built || !built.stats || !built.MAT) return null;
      const group = new THREE.Group(), inner = new THREE.Group();
      inner.rotation.y = -Math.PI / 2; inner.position.y = -fy; group.add(inner);
      const flat = [];
      for (const k of built.BAGS) {
        const b = built.bags[k], m0 = built.MAT[k];
        if (!b || !b.tris || !m0) continue;
        const m = b.mesh(inner, m0);
        if (!m) continue;
        if (/^(glass|lamp|stain|decal|water|weed|aoskirt)$/.test(k)) { m.castShadow = false; if (k === 'aoskirt' || k === 'stain') { m.renderOrder = k === 'aoskirt' ? 5 : 3; flat.push(m); } }
      }
      if (F.SHADE_U && F.SHADE_U.uDirtY0) F.SHADE_U.uDirtY0.value = y0 - fy;   // (G581: the dirt line where it stands)
      return { group, mats: {}, coarseCast: [built.MAT.sheetPale, built.stats.stage >= 2 ? built.MAT.sheetNew : built.MAT.steel].filter(Boolean),
               flat, pad: null, dims: { HW: dims.HW, HD: dims.HD, EAVE: dims.EAVE, RIDGE: dims.EAVE + 2.6 }, polished: true, derelict: true, stats: built.stats };
    }
    // the merged shell's coarse rung (G1398): its meshes of at least `share` of the surface, sharing their geometry and
    // material (nothing copied); null when that keeps nothing. `cast` (a Set of materials): only those cast - the outer
    // wall and roof, two casters as the box had (the inner skins and the doors' 6 cm-off shadows add nothing at 500 m)
    function shellCoarse(group, share, cast) {
      const area = g => { const p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count; let a = 0;
        for (let i = 0; i + 2 < n; i += 3) { const i0 = ix ? ix.getX(i) : i, i1 = ix ? ix.getX(i + 1) : i + 1, i2 = ix ? ix.getX(i + 2) : i + 2;
          const ux = p.getX(i1) - p.getX(i0), uy = p.getY(i1) - p.getY(i0), uz = p.getZ(i1) - p.getZ(i0), vx = p.getX(i2) - p.getX(i0), vy = p.getY(i2) - p.getY(i0), vz = p.getZ(i2) - p.getZ(i0);
          a += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2; } return a; };
      const ms = group.children.filter(o => o.isMesh && o.geometry && o.geometry.attributes.position && !o.material.transparent).map(o => [o, area(o.geometry)]);
      const tot = ms.reduce((t, x) => t + x[1], 0); if (!tot) return null;
      const out = new THREE.Group(); out.name = 'shell:coarse';
      // the openings (the glazing band, the roof lights: transparent, so mergeShell kept them apart) would be HOLES in
      // the coarse rung: they come in as ONE opaque mesh, each piece in its material's colour (vertex colours), casting
      // nothing - a draw instead of eleven transparent ones
      const fill = group.children.filter(o => o.isMesh && !o.isInstancedMesh && o.material && o.material.transparent && o.geometry && o.geometry.attributes.position);
      if (fill.length) {
        let nV = 0, nI = 0; for (const o of fill) { const g = o.geometry; nV += g.attributes.position.count; nI += g.index ? g.index.count : g.attributes.position.count; }
        const P = new Float32Array(nV * 3), N = new Float32Array(nV * 3), C = new Float32Array(nV * 3), I = new Uint32Array(nI), v = new THREE.Vector3(), nm = new THREE.Matrix3();
        let vo = 0, io = 0;
        for (const o of fill) {
          // (its colour over the dark inside, as the transparent pane reads from out here: colour x opacity)
          const g = o.geometry, pa = g.attributes.position, na = g.attributes.normal, c = (o.material.color || new THREE.Color(0x56626c)).clone().multiplyScalar(o.material.opacity !== undefined ? o.material.opacity : 1);
          o.updateMatrix(); nm.getNormalMatrix(o.matrix);
          for (let i = 0; i < pa.count; i++) {
            v.fromBufferAttribute(pa, i).applyMatrix4(o.matrix); P.set([v.x, v.y, v.z], (vo + i) * 3);
            if (na) { v.fromBufferAttribute(na, i).applyMatrix3(nm).normalize(); N.set([v.x, v.y, v.z], (vo + i) * 3); } else N[(vo + i) * 3 + 1] = 1;
            C.set([c.r, c.g, c.b], (vo + i) * 3);
          }
          if (g.index) for (let i = 0; i < g.index.count; i++) I[io + i] = g.index.getX(i) + vo; else for (let i = 0; i < pa.count; i++) I[io + i] = vo + i;
          vo += pa.count; io += g.index ? g.index.count : pa.count;
        }
        const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(P, 3)); fg.setAttribute('normal', new THREE.BufferAttribute(N, 3)); fg.setAttribute('color', new THREE.BufferAttribute(C, 3));
        fg.setIndex(new THREE.BufferAttribute(I, 1)); fg.computeBoundingSphere();
        const fm = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ userData: { progOwner: 'town / hangar shell / coarse openings' }, vertexColors: true, roughness: 0.3, metalness: 0, side: THREE.DoubleSide }));
        fm.castShadow = false; fm.receiveShadow = true; fm.name = 'shell:coarse:openings'; fm.userData.coarseFill = true; out.add(fm);
      }
      for (const [o, a] of ms) if (a >= share * tot) { const c = new THREE.Mesh(o.geometry, o.material); c.position.copy(o.position); c.quaternion.copy(o.quaternion); c.scale.copy(o.scale);
        c.castShadow = o.castShadow && (!cast || cast.has(o.material)); c.receiveShadow = o.receiveShadow; c.renderOrder = o.renderOrder; c.userData.sharedGeo = true; out.add(c); }
      return out.children.some(o => !o.userData.coarseFill) ? out : null;
    }
    function mergeShell(group, castMin) {
      if (!THREE.BufferGeometry || !THREE.Box3 || !THREE.Matrix3) return null;
      group.updateMatrixWorld(true);
      const inv = new THREE.Matrix4().copy(group.matrixWorld).invert(), rel = new THREE.Matrix4(), bx = new THREE.Box3(), sz = new THREE.Vector3();
      const bins = new Map(), keep = [];
      let n = 0;
      group.traverse(o => {
        if (!o.isMesh) return;
        const g = o.geometry, m = o.material;
        let ok = !o.isInstancedMesh && !o.isSkinnedMesh && !o.isBatchedMesh && g && g.attributes.position && !Array.isArray(m) && m &&
          !m.transparent &&   // a pane stays its own mesh: three sorts transparent draws back to front, a merged pair would not be
          !(g.morphAttributes && Object.keys(g.morphAttributes).length) &&   // (groups: a single material draws the whole geometry - a box's six are moot)
          !(g.drawRange && (g.drawRange.start > 0 || g.drawRange.count < (g.index ? g.index.count : g.attributes.position.count)));
        let vis = true; for (let p = o; p && p !== group; p = p.parent) if (!p.visible) vis = false;
        if (!vis) { n++; return; }                                   // a hidden piece stays hidden: dropped
        const names = ok ? Object.keys(g.attributes).sort() : [];
        if (ok) for (const k of names) if (g.attributes[k].isInterleavedBufferAttribute) ok = false;
        if (!ok) { keep.push(o); return; }
        rel.multiplyMatrices(inv, o.matrixWorld);
        if (!g.boundingBox) g.computeBoundingBox();
        bx.copy(g.boundingBox).applyMatrix4(rel).getSize(sz);
        const e = [sz.x, sz.y, sz.z].sort((a, b) => b - a);
        const cast = o.castShadow && e[1] >= castMin;
        const key = m.uuid + '|' + names.map(k => k + g.attributes[k].itemSize).join(',') + '|' + (cast ? 1 : 0) + (o.receiveShadow ? 1 : 0) + '|' + o.renderOrder;
        let b = bins.get(key); if (!b) bins.set(key, b = { m, names, cast, recv: o.receiveShadow, order: o.renderOrder, list: [] });
        b.list.push({ g, M: rel.clone() }); n++;
      });
      if (!n) return null;
      const out = new THREE.Group(), nm = new THREE.Matrix3();
      out.name = group.name; out.userData = group.userData;
      for (const b of bins.values()) {
        let nV = 0, nI = 0;
        for (const s of b.list) { const c = s.g.attributes.position.count; nV += c; nI += s.g.index ? s.g.index.count : c; }
        const arrays = {};
        for (const k of b.names) arrays[k] = new Float32Array(nV * b.list[0].g.attributes[k].itemSize);
        const idx = nV > 65535 ? new Uint32Array(nI) : new Uint16Array(nI);
        let vo = 0, io = 0;
        for (const s of b.list) {
          const g = s.g, c = g.attributes.position.count, e = s.M.elements;
          nm.getNormalMatrix(s.M); const q = nm.elements;
          for (const k of b.names) {
            const a = g.attributes[k], is = a.itemSize, dst = arrays[k], o0 = vo * is;
            if (k === 'position') for (let i = 0; i < c; i++) {
              const x = a.getX(i), y = a.getY(i), z = a.getZ(i), o = o0 + i * 3;
              dst[o] = e[0] * x + e[4] * y + e[8] * z + e[12]; dst[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; dst[o + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
            } else if (k === 'normal') for (let i = 0; i < c; i++) {
              const x = a.getX(i), y = a.getY(i), z = a.getZ(i), o = o0 + i * 3;
              const X = q[0] * x + q[3] * y + q[6] * z, Y = q[1] * x + q[4] * y + q[7] * z, Z = q[2] * x + q[5] * y + q[8] * z, l = Math.hypot(X, Y, Z) || 1;
              dst[o] = X / l; dst[o + 1] = Y / l; dst[o + 2] = Z / l;
            } else for (let i = 0; i < c; i++) for (let j = 0; j < is; j++) dst[o0 + i * is + j] = a.getComponent(i, j);   // (getComponent: a normalized attribute reads as its float)
          }
          // a mirrored piece (negative determinant) keeps its faces outward: its triangles are re-wound
          const flip = s.M.determinant() < 0;
          if (g.index) { const ix = g.index; for (let i = 0; i < ix.count; i += 3) { const a0 = ix.getX(i), a1 = ix.getX(i + 1), a2 = ix.getX(i + 2);
            idx[io + i] = a0 + vo; idx[io + i + 1] = (flip ? a2 : a1) + vo; idx[io + i + 2] = (flip ? a1 : a2) + vo; } io += ix.count; }
          else { for (let i = 0; i < c; i += 3) { idx[io + i] = vo + i; idx[io + i + 1] = vo + (flip ? i + 2 : i + 1); idx[io + i + 2] = vo + (flip ? i + 1 : i + 2); } io += c; }
          vo += c;
          g.dispose();
        }
        const geo = new THREE.BufferGeometry();
        for (const k of b.names) geo.setAttribute(k, new THREE.BufferAttribute(arrays[k], b.list[0].g.attributes[k].itemSize));
        geo.setIndex(new THREE.BufferAttribute(idx, 1));
        geo.computeBoundingSphere(); geo.computeBoundingBox();
        const mesh = new THREE.Mesh(geo, b.m);
        mesh.castShadow = b.cast; mesh.receiveShadow = b.recv; mesh.renderOrder = b.order;
        mesh.userData.shellMerged = b.list.length;
        out.add(mesh);
      }
      for (const o of keep) { rel.multiplyMatrices(inv, o.matrixWorld); if (o.parent) o.parent.remove(o); rel.decompose(o.position, o.quaternion, o.scale); out.add(o); }
      return out;
    }
    let shedNode = null;
    // the old building comes down whole: nothing in the exterior is a
    // shared prop geometry, and material.dispose() leaves the memoised
    // sheet textures alone (a dispose never takes maps with it)
    // (G2310: shared by HOME's shed and the side hangars' - the same teardown)
    function dropShed(node) {
      scene.remove(node);
      const fl = node.userData && node.userData.floor;   // SHED-FLOOR: its footprint goes with it, and the cover grows back
      if (fl) { const i = SHED_FLOORS.indexOf(fl); if (i >= 0) SHED_FLOORS.splice(i, 1); floorsChanged(fl); }
      const mats = new Set();
      node.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) (Array.isArray(o.material) ? o.material : [o.material])
          .forEach(m => mats.add(m));
      });
      mats.forEach(m => m.dispose());
    }
    function standShed(dims) {
      if (!(typeof genHangarBuild === 'function' &&
            typeof genHangarSupported === 'function' &&
            genHangarSupported(THREE))) return;
      if (shedNode) { dropShed(shedNode); shedNode = null; }
      shedNode = shedNodeAt(SITE.hangar, dims);
      if (shedNode && !shedNode.name) shedNode.name = 'shed:HOME';   // G3532: named as the side sheds are (a census tells the player's sheds from the scenery's)
    }
    // G2310 (PREM-S3): ONE SHED AT ONE PLACE - HOME's at the site's hangar (above), a side hangar at its plot (below):
    // the same exterior build, merge, coarse rung, LOD and ground; `dress` (a held hangar's shell skin + its parts,
    // dressExterior) is laid on the exterior's own materials BEFORE the merge, and is nothing at all when absent
    function shedNodeAt(H, dims, dress) {
      const D0 = dims || { HW: H.HW, HD: H.HD, EAVE: H.EAVE };
      const shell = (dims && dims.shell) || 'club';
      const shed = polishedShell(H, D0, shell) || genHangarBuild(THREE, D0, { exterior: true, shell: dims && dims.shell });
      if (dress) dressExterior(shed.mats, shell, dress);   // (DERELICT-HANGAR: the large hangar hands no mats - it wears its own cladding)
      shed.group.traverse(o => {
        if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
      });
      for (const m of shed.flat || []) { m.castShadow = false; m.receiveShadow = false; }   // G3532: the skirt and the smoke
      if (shed.pad) { shed.pad.castShadow = false; shed.pad.receiveShadow = true; }   // G3541: the pad takes the shed's shadow (blended over the terrain, it must)
      // G600 (A1-STAND, playtest 2026-09-26): THE SHELL IS A HANDFUL OF DRAWS. The 278 meshes below were 278
      // draws in the main pass, 278 more in the near shadow map (every frame: the stand is inside its 90 m) and
      // again in the far map - at the stand, where the frame was measured. Nothing in the exterior moves (the
      // doors are shut, nothing is picked), so its meshes are merged by material into the shed's own frame, and
      // only a piece at least SHELL_CAST_MIN in two dimensions casts (the walls, the roof, the doors; not the
      // kerbs, the gutters, the downpipes - a texel or two of the far map, a sliver on the near one).
      const merged = SHELL.merge ? mergeShell(shed.group, SHELL.castMin) : null;
      if (merged) shed.group = merged;

      // AND IT HAS A DISTANCE, because it was measured. The shell is 278
      // meshes and this scene merges and instances nothing, so meshes ARE draw
      // calls: with the camera on the apron the frame went 834 -> 1113, and
      // from 520 m away it went 864 -> 1143. Identically, because the airfield
      // block has no LOD at all — you pay a third more draw calls for a shed
      // that is thirty pixels wide.
      //
      // The triangles were never the problem (+3 466 on 6.86 M, 0.05%). Past
      // 320 m the shell becomes a box and a roof prism wearing the shell's own
      // outer materials, which is all a thirty-pixel building can show anyway.
      // THREE.LOD switches itself inside the renderer's projectObject, so
      // nothing here has to be driven per frame.
      const coarse = new THREE.Group();
      {
        const D = shed.dims, MT = shed.mats;
        // THE COARSE SKIN IS FRONT-SIDED (2026-09-11, user: "the hangar
        // disappears far too quickly"). MT.wallOut is authored BackSide,
        // because the shell's wall pieces are 6 cm boxes and the far face of
        // a 6 cm box IS its outside. On a 25 m box the same material drew
        // the far INTERIOR faces with their normals flipped — the wall
        // facing the sun rendered as the dark inside of the wall facing
        // away. Measured at 342 m: the light-grey shed snapped to a dark
        // slab the colour of the treeline, and read as gone. A front-sided
        // clone keeps the building the same building across the switch;
        // the box's 0..1 uv is the same grammar the sheeting bands wear
        // (wallOutAlb repeats 4 x 1 per piece), so nothing else changes.
        const CC = shed.coarseCast || [];   // (DERELICT-HANGAR: the large hangar hands its cladding and its roof here, no mats)
        const skin = (MT.wallOut || MT.wall || CC[0]).clone(); skin.side = THREE.FrontSide;   // (G3532: a polished timber shed bakes no wallOut piece)
        if (skin.userData && skin.userData.houseShaded) { skin.onBeforeCompile = () => {}; skin.userData = { progOwner: 'town / hangar shell / coarse body (plain)' }; }   // (a box has no aHouseAO: plain)
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(2 * D.HD, D.EAVE, 2 * D.HW), skin);
        body.position.y = D.EAVE / 2;
        // THE GABLE, WRITTEN OUT. The obvious move is a three-sided
        // CylinderGeometry like the box buildings use, but a triangular prism
        // has ONE radius and this roof needs a width and a ridge height that
        // are not related by it — every way of squashing it afterwards depends
        // on which axis survived the two rotations, and the first attempt
        // produced a shed with no roof at all. Six vertices are unambiguous.
        const HWo = D.HW + 0.5;
        const rgeo = new THREE.BufferGeometry();
        rgeo.setAttribute('position', new THREE.Float32BufferAttribute([
          -D.HD, D.RIDGE, 0,   D.HD, D.RIDGE, 0,      // 0,1 ridge
          -D.HD, D.EAVE, -HWo, D.HD, D.EAVE, -HWo,    // 2,3 eave -z
          -D.HD, D.EAVE,  HWo, D.HD, D.EAVE,  HWo,    // 4,5 eave +z
        ], 3));
        // WOUND OUTWARD (2026-09-11). Every face of this prism was wound the
        // other way — (0,2,3) on the -z slope has its normal pointing down
        // and INTO the shed — and roofOut is FrontSide, so from anywhere
        // outside the whole roof was back-face culled: past 320 m the shed
        // had no roof at all, just a flat-topped box. Checked per face with
        // the cross product, ridge -> eave -> eave.
        rgeo.setIndex([
          0, 3, 2, 0, 1, 3,      // the -z slope
          0, 5, 1, 0, 4, 5,      // the +z slope
          0, 2, 4,               // the gable ends
          1, 5, 3,
        ]);
        // ...and it carries uv, which it did not: a mapped material on a
        // geometry with no uv attribute samples texel (0,0) everywhere. The
        // deck's own grammar is uvScale 6 (hangar.js quad), so the same here.
        rgeo.setAttribute('uv', new THREE.Float32BufferAttribute([
          0, 0, 6, 0, 0, 6, 6, 6, 0, 6, 6, 6], 2));
        rgeo.computeVertexNormals();
        const plainOf = m => { if (!m || !(m.userData && m.userData.houseShaded)) return m; const ud = m.userData; m.userData = {}; let q; try { q = m.clone(); } finally { m.userData = ud; } q.onBeforeCompile = () => {}; q.userData = { progOwner: 'town / hangar shell / coarse roof (plain)' }; return q; };   // G3532 (FREEZE C: the clone skips three's JSON copy of a userData it replaces - bandOf's trap)
        const roof = new THREE.Mesh(rgeo, plainOf(MT.roofOut || CC[1] || CC[0]));
        coarse.add(body, roof);
        coarse.traverse(o => { o.castShadow = true; o.receiveShadow = true; });
      }
      // THE COARSE RUNG IS THE SHELL'S OWN LARGE PIECES (G1398, HOUSE-LOD; the user, 3 Oct: "the main hangar loses
      // its green doors, a distinctive feature"). With the shell merged by material (G600), the coarse rung is the
      // merged meshes whose surface is at least SHELL.coarseShare of the shell's - the cladding, the roof, the DOORS,
      // the stem - the same geometry and materials as the near rung, shared, not copied: past the switch only the
      // steel, the gutters, the trims and the glass go. The box above stays for a shell that did not merge.
      const wears = m => !!m && merged.children.some(o => o.material === m);   // (the timber shed has no wallOut piece: its cladding is wall)
      const coarseOf = merged ? shellCoarse(merged, SHELL.coarseShare, new Set(shed.coarseCast || [wears(shed.mats.wallOut) ? shed.mats.wallOut : shed.mats.wall, shed.mats.roofOut].filter(Boolean))) : null;
      let node = shed.group;
      if (THREE.LOD) {
        const lod = new THREE.LOD();
        lod.addLevel(shed.group, 0);
        lod.addLevel(coarseOf || coarse, 320);
        // THE SWITCH BY PROJECTED SIZE (G1398, the houses' G1396 rule): where the shed's radius stands SHELL.swapPx
        // pixels tall (the focal length in drawing-buffer rows, capped at 1440), clamped to SHELL.swapM. The club
        // shed (R ~ 19 m) at 1080p and 46 deg: ~500 m (was 320).
        const sph = new THREE.Box3().setFromObject(shed.group).getBoundingSphere(new THREE.Sphere()), R = sph.radius;
        const upd = lod.update;
        lod.update = function (cam) {
          if (cam && cam.isPerspectiveCamera && SHELL.swapPx > 0) {
            const h = Math.min(1440, (renderer && renderer.domElement && renderer.domElement.height > 1) ? renderer.domElement.height : 1080);
            const F = 0.5 * h / Math.tan(cam.getEffectiveFOV() * Math.PI / 360);
            this.levels[1].distance = Math.min(SHELL.swapM[1], Math.max(SHELL.swapM[0], R * F / SHELL.swapPx));
          }
          return upd.call(this, cam);
        };
        node = lod;
      }
      // on the composed ground where the site puts it (an island's field is not at 0; G434)
      node.position.set(H.x, H.y !== undefined ? H.y : 0, H.z);
      node.rotation.y = H.ry;
      scene.add(node);
      // SHED-FLOOR: its footprint (the walls' box, HD along its x, HW along its z, + 0.3 m) - no cover grows inside
      { const fD = shed.dims || D0, fA = (+fD.HD || 0) + 0.3, fB = (+fD.HW || 0) + 0.3, fr = Math.hypot(fA, fB);
        if (fA > 0.3 && fB > 0.3) {
          const fl = { x: H.x, z: H.z, c: Math.cos(H.ry || 0), s: Math.sin(H.ry || 0), A: fA, B: fB, x0: H.x - fr, x1: H.x + fr, z0: H.z - fr, z1: H.z + fr };
          node.userData.floor = fl; SHED_FLOORS.push(fl); floorsChanged(fl);
        } }
      return node;
    }
    standShed(shedDims);
    // G2310 (PREM-S3, GAME §4.4): THE SIDE HANGARS YOU HOLD, each at its plot (the premises record's `plots`, contract
    // v1.33), at THAT hangar's shell and dims, dressed: `list` = [{ id, x, z, ry, y, dims { HW, HD, EAVE, shell }, dress }]
    // from app.js (71_player_bases.js playerWorldSheds joined with the site's plot). A plot not held is not in the list
    // and stands NOTHING (GQ8) - unless its plot is flagged `closedShed` (CLOSED-SHED: its offer's shed, shut, a `closed`
    // entry); HOME's shed is standShed's, never in it; at most two held (GQ4). A shed is rebuilt only when
    // its key (place, dims, shell, dress) changes; one no longer listed comes down. Residents are never drawn here: the
    // exterior's doors are shut (premResidentsDrawn: an open door AND the camera within 60 m - FLEET-PROPS' to draw).
    const sideSheds = new Map();   // id -> { key, node }
    function setPlayerSheds(list) {
      if (!(typeof genHangarBuild === 'function' && typeof genHangarSupported === 'function' && genHangarSupported(THREE))) return 0;
      const want = new Map();
      // (CLOSED-SHED, the user 28 Oct: a plot not held but flagged stands its offer's shed, shut - `closed` entries, outside
      // the two held: GQ4 counts what the player holds, not what the street shows)
      const ok = q => q && q.id && q.id !== 'HOME' && isFinite(+q.x) && isFinite(+q.z);
      for (const q of (list || []).filter(q => q && !q.closed).slice(0, 2)) if (ok(q)) want.set(q.id, q);
      for (const q of (list || []).filter(q => q && q.closed)) if (ok(q) && !want.has(q.id)) want.set(q.id, q);
      for (const [id, e] of sideSheds) if (!want.has(id)) { dropShed(e.node); sideSheds.delete(id); }
      for (const [id, q] of want) {
        const key = JSON.stringify([q.x, q.z, q.ry, q.y, q.dims, q.dress || null]);
        const had = sideSheds.get(id);
        if (had && had.key === key) continue;
        if (had) dropShed(had.node);
        // (CABIN-PAD, the cabin's grey roof, 21 Oct: a held side shed without parts drew the builder's plain material - the
        // dress was laid only when the player had parts. A held shed always wears its shell's skin (HOME's stays undressed)
        const node = shedNodeAt({ x: +q.x, z: +q.z, ry: +q.ry || 0, y: q.y }, q.dims, q.dress || {});
        node.name = 'shed:' + id; node.userData.premPlot = id;
        sideSheds.set(id, { key, node });
      }
      return sideSheds.size;
    }
    playerSheds = setPlayerSheds;
    playerShedsNow = () => Array.from(sideSheds.keys());
    // the exterior's own materials wearing a held hangar's dress (GAME-PREMISES §5.2: "the timber shed at Tamgas Hill is
    // visibly the timber shed you stand in there"): the shell's skin (SHELLS[shell].skin, as the room's) under the
    // player's parts (hangar.js PARTS' keys and state: { set, tile, rough, nrm }), on the outside surfaces that part names
    // - the walls' outer skin (the timber shed's cladding), the roof's outer sheet, the doors, the stem. A set the payload
    // lacks, or 'baked', leaves that surface as built. Textures from the same library the room wears (HANGAR_WALL_SETS,
    // SITE_TEX_SETS); a page without Image (node) dresses nothing.
    function dressExterior(M, shell, dress) {
      if (typeof Image === 'undefined' || !M) return 0;
      const skin = (typeof SHELLS !== 'undefined' && SHELLS[shell] && SHELLS[shell].skin) || {};
      const want = Object.assign({}, skin, dress && dress.parts ? dress.parts : {});
      const LIB = Object.assign({}, (typeof HANGAR_WALL_SETS !== 'undefined' && HANGAR_WALL_SETS) || {}, (typeof SITE_TEX_SETS !== 'undefined' && SITE_TEX_SETS) || {});
      const timber = shell === 'field';
      // G3537: the timber shed's back gable is M.wallBack (hangar.js EXT), so its dress goes there - it stood white beside the
      // room's planks
      const TARGET = { wallSides: [timber ? M.wall : M.wallOut], wallBack: [timber ? (M.wallBack || M.wall) : M.wallOut], roof: [M.roofOut], stem: [M.stem], doorMain: [M.door], doorMan: [M.manDoor] };
      const tex = (img, srgb, tile) => {
        if (Array.isArray(img) || !img) return null;
        const t = new THREE.Texture(img); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / tile, 1 / tile);
        if (srgb) t.colorSpace = THREE.SRGBColorSpace;
        if (img.complete && img.naturalWidth) t.needsUpdate = true; else if (img.addEventListener) img.addEventListener('load', () => { t.needsUpdate = true; }, { once: true });
        return t;
      };
      let n = 0;
      for (const k in want) {
        const st = want[k], L = st && st.set && st.set !== 'baked' ? LIB[st.set] : null;
        if (!L || !TARGET[k]) continue;
        const tile = Math.max(0.25, Math.min(12, +st.tile > 0 ? +st.tile : (L.tile || 2)));
        for (const m of TARGET[k]) {
          if (!m) continue;
          const map = tex(L.diff, true, tile); if (!map) continue;
          m.map = map; m.normalMap = tex(L.nor, false, tile); m.roughnessMap = tex(L.rough, false, tile);
          m.roughness = Math.min(2, +st.rough >= 0 ? +st.rough : 1);
          if (m.normalScale) { const k2 = +st.nrm >= 0 ? +st.nrm : 1; m.normalScale.set(k2, k2); }
          m.needsUpdate = true; n++;
        }
      }
      return n;
    }
    let shedDimsNow = shedDims;
    setShedDims = dims => { shedDimsNow = dims; standShed(dims); };
    shellDial = o => { Object.assign(SHELL, o || {}); standShed(shedDimsNow); let n = 0; if (shedNode) shedNode.traverse(m => { if (m.isMesh) n++; }); return Object.assign({ meshes: n }, SHELL); };
    if (!ISLAND_SITE) {   // the analytic furniture (G434: the premises draw an island's)

    // the sock: the runway kit's (rwy_kit.js, WS-138) - its mast, its ring, its fabric in the wind
    kitSock([SITE.windsock.x, 0, SITE.windsock.z], null);

    // THE BOUNDARY, in runs with a gate in it. The old fence was one line from
    // x 60 to -80 that walked straight through the taxiway.
    const fp = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, SITE.fence.h),
      worldLambert({ color: C(0x8a7457) }));
    for (const run of SITE.fence.runs)
      for (let x = Math.max(run[0], run[1]); x >= Math.min(run[0], run[1]); x -= SITE.fence.step) {
        const fq = fp.clone(); fq.position.set(x, SITE.fence.h / 2, SITE.fence.z);
        fq.castShadow = true; fq.receiveShadow = true; scene.add(fq);
      }

    // THE PAVING WEARS WHAT THE GARAGE'S PAVING WEARS (G123). Geometry alone
    // is not "kept in sync": these were flat Lambert colour (0xa89a80) while
    // the same two rectangles seen through the hangar door were scanned
    // concrete, so taxiing out changed the ground under the wheels. They now
    // read the same site library, at the same tile, from the same declaration.
    //
    // Standard rather than Lambert, deliberately and unlike the terrain around
    // them: r128 routes scene.environment to Standard materials only, and these
    // are the surfaces close enough to the aeroplane for that to show.
    // depthWrite stays off and the renderOrder stack is kept - the log depth
    // buffer does not forgive coplanar decals whatever the material.
    const paved = (r, key, tile, y, fallback) => {
      const w = Math.abs(r.x1 - r.x0), d = Math.abs(r.z1 - r.z0);
      const maps = siteGroundMaps(THREE, key, tile, WANISO);
      if (!maps) return decalRect(r, fallback, y);     // payload-less build
      const g = new THREE.PlaneGeometry(w, d);
      const uv = g.attributes.uv;                      // metric, like the room
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * d);
      uv.needsUpdate = true;
      g.rotateX(-Math.PI / 2);
      // TRANSPARENT, though nothing about it is see-through. The aerodrome's
      // grass patch below it has to fade at its edges, so it IS transparent —
      // and three draws every transparent object after every opaque one,
      // whatever its renderOrder. Opaque paving therefore disappeared under a
      // patch that is nominally beneath it. One sorted pass, ordered by
      // renderOrder, is the fix; these were already depthWrite:false decals.
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial(Object.assign({ userData: { progOwner: 'pavement / home site / paved decals' },
        roughness: 1, metalness: 0.02, depthWrite: false, transparent: true }, maps)));
      m.position.set((r.x0 + r.x1) / 2, y, (r.z0 + r.z1) / 2);
      m.renderOrder = Math.round(y * 100);
      m.receiveShadow = true;
      scene.add(m);
      return m;
    };
    paved(SITE.apron, 'brushed', 2, 0.02, 0xa89a80);
    paved(SITE.taxiway, 'cracked', 4, 0.03, 0xa89a80);
    decal(Math.abs(SITE.apron.x1 - SITE.apron.x0), 0.5, 0x8c7f68, 0.04,
          (SITE.apron.x0 + SITE.apron.x1) / 2, Math.min(SITE.apron.z0, SITE.apron.z1) + 0.2);

    const prop = (geo, mat, x, y, z, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z); m.rotation.y = ry; m.rotation.z = rz;
      m.castShadow = true; m.receiveShadow = true; scene.add(m); return m;
    };
    const steel = worldLambert({ color: C(0x8d9299) });
    const rust  = worldLambert({ color: C(0xb2653a) });
    const wood  = worldLambert({ color: C(0xa8834f) });
    const straw = worldLambert({ color: C(0xd7bf7c) });
    const CL = SITE.clutter;

    const drum = new THREE.CylinderGeometry(0.31, 0.31, 0.9, 12);
    CL.drums.forEach((d2, i) => prop(drum, i === 1 ? rust : steel, d2[0], 0.45, d2[1]));
    prop(new THREE.CylinderGeometry(0.31, 0.31, 0.9, 12), rust,
         CL.drumDown[0], 0.31, CL.drumDown[1], 0, Math.PI / 2);

    const crate = new THREE.BoxGeometry(1.1, 0.8, 1.1);
    CL.crates.forEach(c2 => prop(crate, wood, c2[0], 0.4, c2[1], c2[2]));
    prop(new THREE.BoxGeometry(1.1, 0.7, 1.1), wood,
         CL.crateTop[0], 1.15, CL.crateTop[1], CL.crateTop[2]);

    const bale = new THREE.CylinderGeometry(0.85, 0.85, 1.3, 12);
    CL.bales.forEach(b2 => prop(bale, straw, b2[0], 0.85, b2[1], b2[2], Math.PI / 2));

    { // windbreak behind the hangars (well clear of the strip): the
      // declared row of the site (25_airfield.js), PLACED as real trees
      // through TREE_PLACE (W0c.28) - the Georgeous fir, at the row's own
      // spread of sizes, on the same jittered line the cones stood on.
      // The first real plant reads this list; no cone is drawn here now.
      const T = SITE.trees;
      const TP = (typeof window !== 'undefined') && window.TREE_PLACE;
      if (TP) for (let x = T.x1; x >= T.x0; x -= T.step)
        TP.add({ x: x + (x % 3) * 0.6, z: T.z + (x % 5) * 0.7,
                 key: 'fir_tree_georgeous.glb|Fir01_LOD0',
                 size: 0.7 * (0.85 + (x % 7) / 9), yaw: (x * 0.37) % 6.283 });
    }

    // a working windsock pole gets a guy-line stake; tie-downs on the apron
    const ring = new THREE.TorusGeometry(0.22, 0.05, 6, 10);
    for (const rr2 of CL.rings) prop(ring, steel, rr2[0], 0.1, rr2[1], 0, Math.PI / 2);

    // ---- THE AERODROME'S OWN GROUND (G123, the user: "give the same
    // materials to the outside game too") -------------------------------
    // The terrain here is a baked COLOUR map — one texel per ~17 m, painted
    // khaki by the biome pass — and the garage's field is scanned grass. So
    // rolling out of the hangar changed the ground under the wheels, which is
    // the same disagreement between the two scenes this whole arc exists to
    // end, one layer down.
    //
    // Retexturing the terrain is not the answer: it is a 24 km streamed mesh
    // with its own colour pipeline. What IS the answer is that the aerodrome
    // has its own ground, the way a real one does — mown, kept, and visibly
    // different from the country around it. So this is a bounded patch over
    // the flat pad, wearing the SAME set the garage's field wears, faded out
    // at its edges so it stops being there without an edge.
    const gpad = siteGroundMaps(THREE, 'grass005', 2, WANISO);
    if (gpad) {
      const box = siteHangarBox(SITE.hangar);
      const PX = (box.x0 + box.x1) / 2 - 20, PZ = 20, PW = 300, PD = 220;
      const pg = new THREE.PlaneGeometry(PW, PD);
      { const uv = pg.attributes.uv;                  // metric, like the room
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * PW, uv.getY(i) * PD);
        uv.needsUpdate = true; }
      pg.rotateX(-Math.PI / 2);
      const pm = new THREE.MeshStandardMaterial(Object.assign({ userData: { progOwner: 'pavement / home site / pad' },
        roughness: 1, metalness: 0, depthWrite: false }, gpad));
      siteEdgeFade(THREE, pm, 0.42, PW, PD);
      const patch = new THREE.Mesh(pg, pm);
      patch.position.set(PX, 0.012, PZ);              // under every paving decal
      patch.renderOrder = 0;   // under every decal the airfield lays
      patch.receiveShadow = true;
      scene.add(patch);

      // and the same tufts, round the same apron. One draw call; the scatter,
      // the blade atlas and the crossed-quad geometry are the garage's, out of
      // site_ground.js, so the grass you taxi through is the grass you were
      // looking at through the door.
      if (THREE.InstancedMesh) {
        let seed = 20260831;
        const rnd = () => (seed = seed * 1664525 + 1013904223 >>> 0) / 4294967296;
        const rwy = { x0: Math.min(R.end0.x, R.end1.x), x1: Math.max(R.end0.x, R.end1.x),
                      z0: R.cz - R.half - 1, z1: R.cz + R.half + 1 };
        const rows = siteScatter(rnd, {
          count: 9000, radius: 78, near: 34,
          blocks: [SITE.apron, SITE.taxiway, rwy, box],
          cx: (SITE.apron.x0 + SITE.apron.x1) / 2, cz: SITE.apron.z0,
          x0: SITE.apron.x0 - 60, x1: SITE.apron.x1 + 60,
          z0: R.cz + R.half, z1: box.z1 + 20,
        });
        const tm2 = new THREE.MeshStandardMaterial({ userData: { progOwner: 'terrain / home site / grass blades' },
          map: siteBladeTexture(THREE, rnd, WANISO),
          alphaTest: 0.42, side: THREE.FrontSide, roughness: 0.92, metalness: 0 });
        scene.add(siteTufts(THREE, rows, tm2, 0.0));
      }
    }
    }   // !ISLAND_SITE
  }

  yield 'settlements';
  { // stage-3 settlements: instanced houses/barns + bridge decks
    const BL = world.roadNet.buildings;
    if (BL.length) {
      const bodyGeo = new THREE.BoxGeometry(1, 1, 1);
      bodyGeo.translate(0, 0.5, 0);
      const roofGeo = new THREE.CylinderGeometry(1, 1, 1, 3, 1);
      roofGeo.rotateY(Math.PI / 2); roofGeo.rotateZ(Math.PI / 2);   // prism, axis along x
      const bodies = new THREE.InstancedMesh(bodyGeo,
        worldLambert({ color: 0xffffff }), BL.length);
      const roofs = new THREE.InstancedMesh(roofGeo,
        worldLambert({ color: 0xffffff }), BL.length);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(),
            up = new THREE.Vector3(0, 1, 0), pv = new THREE.Vector3(),
            sv = new THREE.Vector3(), c3 = new THREE.Color();
      const WALLS = [C(0xcbb79a), C(0xd8cbb0), C(0xb9a284), C(0x8a6a4a)];
      const ROOFS = [C(0x9c5f43), C(0x7a5a43), C(0x6d5744)];
      BL.forEach((b, i) => {
        const gy = world.terrainH(b.x, b.z);
        const hsi = ((b.x * 7 + b.z * 13) & 1048575) | 0;
        q.setFromAxisAngle(up, -b.rot);
        pv.set(b.x, gy - 0.15, b.z);
        sv.set(b.w, b.hgt, b.l);
        m4.compose(pv, q, sv);
        bodies.setMatrixAt(i, m4);
        bodies.setColorAt(i, b.kind === 'barn' ? c3.copy(ROOFS[0]).multiplyScalar(1.05) : WALLS[hsi % 4]);
        const rr = b.l * 0.58;
        pv.set(b.x, gy - 0.15 + b.hgt + rr * 0.5 - 0.02, b.z);
        sv.set(b.w * 1.06, rr, rr);
        m4.compose(pv, q, sv);
        roofs.setMatrixAt(i, m4);
        roofs.setColorAt(i, ROOFS[hsi % 3]);
      });
      // Both meshes hold every building in WORLD coordinates while sitting at
      // the origin, so three would cull them against the unit box/prism's own
      // ~1 m sphere — i.e. the villages vanish whenever the world origin is
      // off-screen, which in flight is most of the time. Size the sphere to
      // the settlements' real extent: still culls when far away, but honestly.
      // (Found by GATE WORLDRENDER; the tree field had the same class of bug.)
      let bx0 = 1e9, bz0 = 1e9, bx1 = -1e9, bz1 = -1e9, bhi = 0;
      for (const b of BL) {
        bx0 = Math.min(bx0, b.x); bx1 = Math.max(bx1, b.x);
        bz0 = Math.min(bz0, b.z); bz1 = Math.max(bz1, b.z);
        bhi = Math.max(bhi, world.terrainH(b.x, b.z) + b.hgt);
      }
      const bcx = (bx0 + bx1) / 2, bcz = (bz0 + bz1) / 2;
      const brad = Math.hypot(bx1 - bcx, bz1 - bcz, bhi) + 20;
      for (const g of [bodyGeo, roofGeo]) {
        g.computeBoundingSphere();
        g.boundingSphere.center.set(bcx, bhi / 2, bcz);
        g.boundingSphere.radius = brad;
      }
      for (const m of [bodies, roofs]) {
        m.castShadow = true; m.receiveShadow = true;
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
        scene.add(m);
      }
    }
    // THE ROADS (v1.16): the analytic network's roads as PAVEMENT ribbons - 'road' a 5 m gravel road,
    // 'track' a 3 m worn track in the world's grass; the bridges keep their decks below
    if (PAV && PGm && world.roadNet && world.roadNet.roads) {
      const keys = PAV.keysFor(['gravel', 'grass']), lib = pavLib(keys);
      world.roadNet.roads.forEach((r, i) => {
        if (r.cls === 'bridge' || !r.pts || r.pts.length < 2) return;
        const look = r.cls === 'track' ? 'grass' : 'gravel', w = r.cls === 'track' ? 3 : 5;
        const RS = PAV.resolve(null, null, PGm.RUNWAY_LOOKS[look]);
        const pr = PGm.polyRoad(r.pts, w);
        const geo = PAV.roadGeometry(THREE, { road: pr, w, shoulderW: PAV.shoulderFor(RS.band, RS.recipe), cls: RS.cls, seed: pavSeed('R' + i), heightAt: world.terrainH, lift: 0.07, step: 4, resV: 1 });
        const m = new THREE.Mesh(geo, PAV.make(THREE, { lib, cls: RS.cls, marks: PAV.roadMarks(pr.length, w, RS.cls, RS.recipe), road: true, recipe: RS.recipe, band: RS.band, side: (RS.recipe.roadSide === undefined ? 1 : +RS.recipe.roadSide) > 0.5 }));   // G1391: the side as a strip's
        m.renderOrder = 3; m.receiveShadow = true; m.name = 'pavement:road' + i; scene.add(m);
        // THE GUARDRAIL (2026-09-22): the W-beam where the ground falls away past the shoulder and on
        // the outside of a tight bend - and never inside a settlement's core (the user: "the large road
        // sections with nothing but forest") nor within 20 m of one of its buildings
        if (typeof GUARDRAIL !== 'undefined') {
          const rail = GUARDRAIL.build(THREE, { path: pr, w, mode: 'auto', name: 'guardrail:road' + i,
            hAt: world.terrainH, heightAt: world.terrainH, seed: i * 17 + 3,
            waterY: world.waterH ? ((x, z) => world.waterH(x, z)) : null,
            keep: (x, z) => !(world.roadNet.inCore && world.roadNet.inCore(x, z)) && !world.roadNet.buildings.some(b => Math.abs(b.x - x) < 20 && Math.abs(b.z - z) < 20) });
          if (rail) scene.add(rail);
        }
        // THE POWER LINE (2026-09-22): the poles and the cable along the analytic world's roads too -
        // one verge, ~34 m apart, clear of the settlement's own buildings and of the verge the
        // guardrail took. No street lamps here: the lamp pool is the premises renderer's.
        const PWR = (typeof POWERLINE !== 'undefined') ? POWERLINE : ((typeof window !== 'undefined' && window.POWERLINE) || null);
        const PRG = (typeof PROP_REG !== 'undefined') ? PROP_REG : ((typeof window !== 'undefined' && window.PROP_REG) || null);
        if (PWR && PRG && typeof propPlace === 'function') {
          const line = PWR.build(THREE, { path: pr, w, mode: 'auto', name: 'powerline:road' + i,
            seed: i * 31 + 7, heightAt: world.terrainH,
            keep: (x, z) => !world.roadNet.buildings.some(b => Math.abs(b.x - x) < 12 && Math.abs(b.z - z) < 12),
            place: q => (PRG.props[q.key] ? propPlace(THREE, q.key, q.x, q.z, q.ry, q.y) : null) });
          if (line) scene.add(line);
        }
      });
    }
    const deckMat = worldLambert({ color: C(0x8a6a4a) });
    for (const r of world.roadNet.roads) {
      if (r.cls !== 'bridge') continue;
      const [a, b] = r.pts;
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const y = Math.max(world.terrainH(a[0], a[1]), world.terrainH(b[0], b[1])) + 0.55;
      const deck = new THREE.Mesh(new THREE.BoxGeometry(L + 5, 0.7, 6.5), deckMat);
      deck.position.set((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2);
      deck.rotation.y = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
      deck.castShadow = true; deck.receiveShadow = true;
      scene.add(deck);
    }
  }

  // THE PREMISES (G386): the world editor's record, drawn by the same module as the bench's
  // (render_premises.js, game mode): the houses, the sites, the parks, the objects, the lots and
  // the fences, a fine ground patch over the extent in the outer ring's texture, road ribbons.
  // The world composed the record at its make (20_world.js); the strips it registered are
  // painted with every other below. The build queue drains here at the boot, whole (36 houses,
  // 3 s on an RTX 3080 - a worker or a ladder is owed); after a live edit worldUpdate drains it.
  // the props that come by the hundred (poles, fence stretches) drawn instanced from here on (props.js G515)
  yield 'props';
  if (typeof propInstAttach === 'function') propInstAttach(THREE, scene);
  let premisesR = null;
  const COMPSTEPS = wbSwitch('compsteps', true);   // (PERF-WORLDBUILD: the composition in steps, below)
  // G1340: the premises lamps' level by the day (0..1: on below a 2 deg sun) and the host's compile of the pool's other
  // count (app.js lampsPrep: the lit programs keyed and linked in the background before the pool arms / disarms)
  const lampsOn = day => Math.max(0, Math.min(1, (2 - day.sunEl) / 4));
  let lampsPrep = null;
  // THE PATCH'S TWO GROUNDS (G527): a chunk inside the inner ring wears the ring's material and uv law, a chunk
  // past it the far terrain's (render_premises patchPick) - it was one choice for the whole record by its
  // extent, so a place 4.5 km out took the airfield's patch off the ring's material with it
  function patchGrounds() {
    const inner = innerPatchShared, h = inner ? inner.half - 60 : 0;
    const outerMat = outerMatShared || (outerTexShared ? worldLambert({ userData: { progOwner: 'terrain / island ground / outer ring' }, map: outerTexShared }) : null);
    const outerUV = outerUVShared || ((x, z) => [(x - world.bounds.x0) / (world.bounds.x1 - world.bounds.x0), 1 - (z - world.bounds.z0) / (world.bounds.x1 - world.bounds.x0)]);
    if (!inner) return { patchMat: outerMat, patchUV: outerUV };
    // past the ring the polygons' PBR sets are not drawn (patchInject2): the far material has no texture units
    // left for them (a paved polygon's look is the pavement's own mesh and still is)
    return { patchMat: inner.mat, patchUV: inner.uv, patchMat2: outerMat, patchUV2: outerUV, patchInject2: false,
             patchPick: (x0, z0, x1, z1) => !(Math.abs(x0) < h && Math.abs(x1) < h && Math.abs(z0) < h && Math.abs(z1) < h) };
  }
  // G570: declared ABOVE the premises block, which runs inline in buildWorldScene - declared where worldUpdate
  // stands (G562) it was in its TDZ when the block ran: a ReferenceError the catch below printed as "the record
  // did not render", and the game drew no premises at all
  const PREM_NEAR = 3000;   // G562: the boot builds the premises within 3 km of the field; the rest streams in
  // G591 (the 2026-09-26 playtest): WHERE THE AIRCRAFT IS. The roll-out screen builds what lies within PREM_BOOT of the
  // aeroplane on its stand, in 40 ms slices (app.js 'town' step -> premisesPrewarm), not the origin's 3 km in one
  // synchronous drain inside the world step; the game then streams by the aircraft's position (worldUpdate ->
  // premisesR.stream: within its reach, on a 3 ms/frame bank). Only a page with no roll-out screen (the harness: no
  // compileAsync) still drains the old way at the make.
  // G1230 (MEM-BUDGET): a lighter preset's budget builds the town nearer (GFX.budget().townBoot / townReach) - the
  // house worker's results are kept as every rebake's sources, ~212 MB on gamer: what is never built is never held
  const PREM_BOOT = BUD && BUD.townBoot > 0 ? BUD.townBoot : 4000;
  const premRenderer = () => renderer, premCamera = () => camera;   // the far town's bake links its programs off the frame (G593)
  // TOWN-FOLD 1 (HLOD-RT): ...keyed for the target the world draws into (app.js's aa, as worldCompile's compilePass), not the
  // canvas bound between frames; undefined (no resolve, or ?hlodrt=0) leaves the bound target, as before
  const HLOD_RT = !(typeof location !== 'undefined' && /[?&]hlodrt=0(?:&|$)/.test(location.search || ''));
  const premTarget = () => { const A = HLOD_RT && typeof window !== 'undefined' ? window.FLYDIY_AA : null; return A && typeof A.target === 'function' ? A.target() : undefined; };
  if (world.premises && world.premises.rec && window.RENDER_PREMISES) {
    try {
      // the patch wears the ring it lies in, chunk by chunk (patchGrounds, G527): the inner ring's material (its
      // baked map, its detail grain) and uv law inside ±INNER, the outer ring's beyond
      yield 'premises';
      // G909: a generator the record names may still be loading (build.js MANIFEST.lazy, asked for by world_boot.js)
      for (let n = 0; window.FLYDIY_LAZY && window.FLYDIY_LAZY.pending && window.FLYDIY_LAZY.pending() && n < 2000; n++) yield 'premises: the generators';
      // PERF-WORLDBUILD (22 Nov, ?compsteps=1, opt-in): the renderer's composition - one task of 2.6-2.9 s inside make() -
      // made HERE in steps instead (RENDER_PREMISES.composeSteps: the same record, builder and pool; the standing premises
      // in force until its last step swaps them) and handed to make, which then composes nothing
      const premRec0 = world.premises.rec;
      const premPre = COMPSTEPS && window.RENDER_PREMISES.composeSteps ? (yield* window.RENDER_PREMISES.composeSteps(world, premRec0, premisesTreePool)) : null;
      if (typeof window !== 'undefined') window.FLYDIY_COMPSTEPS = { on: COMPSTEPS, used: !!premPre };
      if (premPre) yield 'premises: the renderer';   // (the swap was the step before: make()'s own body is this one)
      premisesR = window.RENDER_PREMISES.make(THREE, scene, world, premRec0, { precomposed: premPre,
        game: true, pool: premisesTreePool, editing: () => !!(window.PREMISES_HOST_OPEN), shedDims: () => shedDims,   // (G3096: the main hangar grabbed as drawn)
        // G831: where the town step will build from (app.js's stand, the one loading's) and how far: the house worker is
        // given that same dispatch at the rebuild, to generate while the rest of the world is laid out
        anchor: () => (window.FLYDIY_TOWN_AT ? window.FLYDIY_TOWN_AT() : null), prefetchReach: PREM_BOOT,
        // beyond the inner ring the patch wears the outer ring's MATERIAL (its canopy tint; G398.3 - a bare Lambert on the bake read as sand under the woods)
        ...patchGrounds(),
        site: { siteRunway, sitePattern, sitePatternIssues, patternPath },
        // the EYE, for the animals' cull and the ambient flocks' ring: the chase
        // camera, which is where the player actually is (the CG is the aeroplane)
        eye: () => camera.position,
        focalPx: () => ((renderer && renderer.domElement && renderer.domElement.height) || 1080) / (2 * Math.tan((camera.fov || 46) * Math.PI / 360)),   // a metre at a metre, in pixels (the houses' detail cull)
        renderer: premRenderer, camera: premCamera, target: premTarget,
        // G2063 (TOWN-GEO): with the town on, its patch and roads wait (render_premises GEO) until the eye nears it - geoTick
        defer: townGeoDefer(), geoReach: geoQ('reach'),
        tierU: TIER_U.patch,   // G2115: the patch under the contact tier sinks by it
      });
      // (PERF-WORLDBUILD, 23 Nov: the patch program's stand-in for a host's early link - render_premises patchWarm; the
      // record's slot count is named there, so the key and the text are the drawn ones from this step on)
      scene.userData.patchWarm = () => (premisesR && premisesR.patchWarm ? premisesR.patchWarm() : []);
      yield 'premises made';
      if (BUD && BUD.townReach > 0 && premisesR.streamState) premisesR.streamState.reach = BUD.townReach;   // G1230: the stream's reach, the budget's
      // G680: the rebuild in its own slices (PERF-WORLDBUILD: ...and the strips asked of the house worker as soon as the patch
      // knows its chunks - a strip's options read patchCovers - so the worker builds them under the patch and the roads)
      if (premisesR.rebuildSteps) { const gR = premisesR.rebuildSteps(); for (;;) { const rR = gR.next(); if (rR.done) break; if (!STRIPW.asked && premisesR.patchActive && premisesR.patchActive()) stripsAsk(); yield rR.value; } }
      else premisesR.rebuild();
      if (typeof renderer.compileAsync !== 'function' || !premisesR.prewarm) { if (premisesR.drainNear) premisesR.drainNear(0, 0, PREM_NEAR); else while (premisesR.stats.queued) premisesR.step(4); }   // G562 / G591: the rest streams in the game
      // the rings were sampled before the patch stood: sink them under it now (G434.1)
      yield 'premises ground';
      if (premisesR.patchBounds) { const pb = premisesR.patchBounds(); if (pb) yield* refreshGroundSteps(pb); }   // refreshGround re-sinks the far tier itself (G527)
    } catch (e) { console.warn('premises: the record did not render', e); }
  } else if (world.premises && world.premises.rec) {
    // A SILENT SKIP IS WHAT COST AN AFTERNOON (2026-09-23). render_premises prints
    // NOTHING on success - every console call in it is a warn on a failure path - so
    // the absence of a premises line means nothing at all, and a session hunting a
    // blank frame over Metlakatla read that absence as a signal. Worse, the guard
    // above can be false with a perfectly good record: if the world pack did not
    // carry render_premises.js, `window.RENDER_PREMISES` is undefined and the whole
    // place is skipped without a word - invisible everywhere except where a premises
    // actually is. It says so now.
    console.warn('premises: the record is here and RENDER_PREMISES is not loaded - nothing of the place will draw');
  }
  // FAR STRIPS (PAV-FAR-LOD, A0 9 Dec: the w15 bench - 'pavement / runways and aprons' 5.4 M triangles in 9 draws, 10-16 ms
  // of a 36-42 ms frame at the taxi). A strip's ribbon is refined for its bumps (rows to STRIP_MICRO.REFINE_MIN along,
  // REFINE_MIN_V across) and drawn so at any distance - three.js culls by the frustum only. Graphics > terrain > 'far strips'
  // (gfx_settings 'pavlod', a FREE row, default 'full' = today, nothing swapped and nothing built): 'coarse' draws a strip
  // whose box is past STRIPLOD.far metres from the eye on the COARSE form (the same builder, its refinement off - NEAR FIRST's
  // coarse strip: 47 k vertices for all of Jolene against 2.1 M), built once when first wanted, swapped back inside
  // far - hyst. The near strip and the wheels never change (the wheels read world.terrainH, never a mesh). A coarse form whose
  // attributes are not the refined one's is refused (counted, the strip stays refined). Live: window.FLYDIY_STRIPLOD.
  // (AFB39, A0 10 Dec 2026: Jolene's 26 strips are 10.4 M triangles refined, 5.0 M of them new with map rev 39, nearly all kilometres off)
  // 'auto', the DEFAULT: coarse only where it cannot be seen - past STRIPLOD.auto metres (5 km: AFB39's pixel count on the GPU, 12 Dec, found
  // ~45 pixels of a 5120x1440 frame changed by more than 6 levels at 2.5 km from 1 km up, none to the eye; A0's rule: any, then 4-5 km), and further in a view that shows more
  // of it (a narrower field of view, a taller canvas: STRIPLOD.k, the pixels a metre gets against refPx's 1440 rows at 46 deg; never
  // nearer). 'coarse' keeps its 900 m, 'full' draws every strip refined as before. The coarse form is picked out of the refined
  // one as the strip is stood (PAVEMENT.stripCoarse: no ground read, nothing to build in flight), and a strip goes coarse only
  // once its refined form is on the GPU: coming back to it sends nothing that 'full' would not have sent already
  var STRIPLOD = { meshes: new Set(), far: 900, hyst: 80, near: 900, auto: 5000, refPx: 1440 / (2 * Math.tan(46 * Math.PI / 360)), k: 1, every: 250, t: 0, coarse: 0, built: 0, refused: 0, swaps: 0, mode: 'full',
    lazy: !(typeof location !== 'undefined' && /[?&]pavlazy=0(?:&|$)/.test(location.search || '')) };
  if (typeof window !== 'undefined') window.FLYDIY_STRIPLOD = STRIPLOD;
  const stripLodAdd = (pm, a, sd, raw) => {
    const L = pm.userData.stripLod = { a, sd, near: pm.geometry, raw: raw || null, far: null, no: false, up: false }, p = L.near.attributes.position, cb = p.onUploadCallback;
    p.onUploadCallback = function () { L.up = true; if (cb) cb.call(this); };
    STRIPLOD.meshes.add(pm);
    try { L.grid = PAV.stripNear && !(typeof window !== 'undefined' && window.FLYDIY_STRIPNEAR && !window.FLYDIY_STRIPNEAR.on) ? PAV.stripNear(THREE, pm.geometry, sd) : null; } catch (e) { L.grid = null; STRIPLOD.err = String(e && e.message || e); }   // STRIP-NEAR-LOD (pavement.js)
    // THE DEFAULT since AFB39 (A0 12 Dec, the user told: map rev 39 sent ~250 MB more to the card; ?pavlazy=0 = the old way): a strip
    // further than 'auto' from the stand as it is stood starts coarse, its refined form waits in the page's memory and goes to the GPU
    // the first time the strip is near (one upload then: its cost measured, A0's limit 50 ms)
    if (STRIPLOD.lazy && raw && typeof window !== 'undefined' && window.GFX && window.GFX.get().pavlod === 'auto') {
      let at = null; try { at = window.FLYDIY_TOWN_AT ? window.FLYDIY_TOWN_AT() : null; } catch (e) { at = null; }
      if (at && isFinite(at[0]) && isFinite(at[2]) && stripBoxDist(a, at[0], at[2]) > STRIPLOD.auto) { L.far = stripLodCoarse(L); if (L.far) { pm.geometry = L.far; STRIPLOD.coarse++; } else L.no = true; }
    }
    if (pm.geometry === L.near) stripNearAt(L, camera.position);
  };
  // STRIP-NEAR-LOD (pavement.js): the near form's triangles by the eye's distance - before it is first drawn (its whole index, 16 MB on
  // Plateau, is never sent), then a strip every few frames; the menu's 'full' keeps the whole grid
  const stripNearAt = (L, eye) => { if (!L.grid || !eye) return false; const H = (renderer && renderer.domElement && renderer.domElement.height) || 1080;
    return PAV.stripNearTick(L.grid, eye.x, eye.y, eye.z, H / (2 * Math.tan((camera.fov || 46) * Math.PI / 360)), typeof window !== 'undefined' && window.GFX && window.GFX.get && window.GFX.get().pavlod === 'full', stripReachOf(L)); };
  // STRIP-REACH: how far past its edge the strip's surface can show, off its own row (the material's numbers as they stand: the editor's sliders move them)
  const stripReachOf = L => { const P = L.near.userData.pavRow, q = L.near.userData.pav; return P && P.uniforms && q && PAV.stripReach ? PAV.stripReach(P.uniforms, PAV.CLASSES.indexOf(q.cls), q.wid / 2) : Infinity; };
  let stripNearF = 0, stripNearK = 0;
  function stripNearApply(eye) { if (!STRIPLOD || ++stripNearF % 4) return; const A = [...STRIPLOD.meshes]; for (let n = 0; n < A.length; n++) { const pm = A[stripNearK++ % A.length], L = pm.userData.stripLod; if (L && pm.parent && pm.geometry === L.near && stripNearAt(L, eye)) return; } }
  const stripLodUp = L => L.up || (L.up = L.near.attributes.position.array.length < L.near.attributes.position.count * 3);   // (its arrays given back after the upload: assets.js)
  const stripLodCoarse = L => {
    const g = L.raw || PAV.stripGeometry(THREE, Object.assign({}, L.sd, { refine: false, refineMin: 0, refineMinV: 0 })), N = L.near; L.raw = null;
    if (PAV.hasRow(N)) PAV.tagRow(THREE, g, PAV.point(N).row(0));   // the table (G925): the near geometry's row on every vertex, as make() leaves it
    const ka = Object.keys(N.attributes).sort().join(), kb = Object.keys(g.attributes).sort().join();
    if (ka !== kb || !!N.index !== !!g.index) { g.dispose(); STRIPLOD.refused++; return null; }
    if (N.userData.pavRow) g.userData.pavRow = N.userData.pavRow;   // whichever form stands when the strip is taken away frees the row
    STRIPLOD.built++; return g;
  };
  function stripLodApply(eye) {   // a declaration (hoisted) over a var: dayApply may run before the strips' stage stands
    if (!STRIPLOD) return;
    const G = typeof window !== 'undefined' && window.GFX && window.GFX.get ? window.GFX.get() : null;
    const mode = G && (G.pavlod === 'coarse' || G.pavlod === 'auto') ? G.pavlod : 'full', on = mode !== 'full'; STRIPLOD.mode = mode;
    if (!on && !STRIPLOD.coarse) { for (const pm of STRIPLOD.meshes) if (!pm.parent) STRIPLOD.meshes.delete(pm); return; }   // today: nothing swapped
    const now = performance.now(); if (now - STRIPLOD.t < STRIPLOD.every) return; STRIPLOD.t = now;
    if (mode === 'auto') {
      const H = (renderer && renderer.domElement && renderer.domElement.height) || 1080;
      STRIPLOD.k = Math.max(1, H / (2 * Math.tan((camera.fov || 46) * Math.PI / 360)) / STRIPLOD.refPx);
      STRIPLOD.far = STRIPLOD.auto * STRIPLOD.k; STRIPLOD.hyst = STRIPLOD.far * 0.1;
    } else { STRIPLOD.far = STRIPLOD.near; STRIPLOD.hyst = 80; }
    let n = 0;
    for (const pm of STRIPLOD.meshes) {
      const L = pm.userData.stripLod;
      if (!pm.parent) {   // the strip was taken away (a repaint, a landing, the world's end): the form not standing is ours to free
        const other = pm.geometry === L.far ? L.near : L.far; if (other) other.dispose(); STRIPLOD.meshes.delete(pm); continue;
      }
      const d = on ? stripBoxDist(L.a, eye.x, eye.z) : 0, isFar = pm.geometry === L.far && !!L.far;
      const want = on && (isFar ? d > STRIPLOD.far - STRIPLOD.hyst : d > STRIPLOD.far);
      if (want && !isFar && !L.no && (STRIPLOD.lazy || stripLodUp(L))) { if (!L.far) { L.far = stripLodCoarse(L); if (!L.far) { L.no = true; continue; } } pm.geometry = L.far; STRIPLOD.swaps++; }
      else if (!want && isFar) { pm.geometry = L.near; stripNearAt(L, eye); STRIPLOD.swaps++; }
      if (pm.geometry === L.far && L.far) n++;
    }
    STRIPLOD.coarse = n;
  };
  yield 'strips';
  { // stage-4 aerodromes: strip decals + windsocks at every field/strip
    const mkTex = kind => {
      const cv2 = document.createElement('canvas'); cv2.width = 512; cv2.height = 64;
      const q = cv2.getContext('2d');
      if (kind === 'marks') {
        // THE MARKINGS ALONE (G398): the sheet is transparent - the strip's ground is whatever lies
        // under it (the bare terrain, a surface or material polygon, or a PBR set drawn by mkLook)
        q.clearRect(0, 0, 512, 64);
        q.fillStyle = '#e9e4d6';
        for (const u of [10, 496]) for (let k = 0; k < 4; k++) q.fillRect(u, 8 + k * 14, 6, 8);
        q.fillStyle = '#d9d3c0';
        for (let u = 40; u < 470; u += 32) q.fillRect(u, 30, 14, 3);
      } else if (kind === 'paved') {
        q.fillStyle = '#63636a'; q.fillRect(0, 0, 512, 64);
        q.fillStyle = '#e9e4d6';
        for (const u of [10, 496]) for (let k = 0; k < 4; k++) q.fillRect(u, 8 + k * 14, 6, 8);
        q.fillStyle = '#d9d3c0';
        for (let u = 40; u < 470; u += 32) q.fillRect(u, 30, 14, 3);
      } else if (kind === 'grass') {
        q.fillStyle = '#6b7a36'; q.fillRect(0, 0, 512, 64);
        for (let i = 0; i < 6; i++) { q.fillStyle = i % 2 ? '#77873b' : '#5f6f2c'; q.fillRect(0, i * 11, 512, 10); }
        q.fillStyle = '#e9e4d6';
        for (const u of [8, 498]) q.fillRect(u, 12, 5, 40);
      } else {
        q.fillStyle = '#96917e'; q.fillRect(0, 0, 512, 64);
        q.fillStyle = '#c9c2ae';
        for (let u = 16; u < 500; u += 60) { q.fillRect(u, 6, 8, 5); q.fillRect(u, 53, 8, 5); }
      }
      // TOUCHDOWN MARKERS (G107): the aiming point at 25% from each end —
      // the registry's own tdz rule (centre + len/4, approach side), which is
      // the SAME length-fraction on every strip, so one shared texture can
      // carry it. A pair of bold bars astride the centreline, per direction.
      q.fillStyle = '#efe9da';
      for (const um of [128, 384]) { q.fillRect(um - 5, 14, 10, 10); q.fillRect(um - 5, 40, 10, 10); }
      const t = new THREE.CanvasTexture(cv2);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };
    const texes = {};
    // THE LOOK'S GROUND (G398): a PBR set of the site's or the lot's tiled along the strip at the set's
    // own period; the image shared, the texture per strip (its repeat is the strip's)
    const lookSets = () => Object.assign({}, (typeof LOT_TEX_SETS !== 'undefined' && LOT_TEX_SETS) || {}, (typeof SITE_TEX_SETS !== 'undefined' && SITE_TEX_SETS) || {});
    const mkLook = (setKey, len, wid) => {
      const S = lookSets()[setKey];
      if (!S || !S.diff) return null;
      const t = new THREE.Texture(S.diff);
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, MAX_ANISO);
      const tile = S.tile || 4;
      t.repeat.set(Math.max(1, Math.round(len / tile)), Math.max(1, Math.round(wid / tile)));
      if (S.diff.complete && S.diff.naturalWidth) t.needsUpdate = true; else S.diff.addEventListener('load', () => { t.needsUpdate = true; }, { once: true });
      return t;
    };
    const patchMat = worldLambert({ userData: { progOwner: 'terrain / island ground / outer ring patch' }, map: outerTexShared });
    // patch uvs span the full 24 km domain: 613 tiles ~= the inner ring's
    // on-ground grain density (230 tiles over 9 km)
    if (detailApply) detailApply(patchMat, 613);
    // ONE STRIP'S FURNITURE, re-runnable (v8): the premises' strips are painted again after a live edit
    // (repaintStrips below); everything a strip stands is kept under its id so it can be taken away
    const stripStood = new Map();
    // THE STRIPS MERGED (AS4b G926): with the one material (the table, G925) the premises' strips are merged (PAVEMENT.merge:
    // whole strips, the crossing ones together - HOME and w2 - the rest grouped within 1.5 km), their triangles in the rank order
    // G664 gave each strip's renderOrder (the longest last, on top), the mesh at the lowest of them (1.990: no other
    // transparent object sorts between 1.990 and 1.9995). The sources leave the scene and their stood lists (the rows
    // are the merged geometries' now); repaintStrips takes the merged meshes away first and merges again after.
    let stripMerged = [];
    const stripMergeOn = () => typeof window !== 'undefined' && (window.FLYDIY_STRIPMERGE === true || /[?&]stripmerge=1(?:&|$)/.test((typeof location !== 'undefined' && location.search) || ''));
    const unmergeStrips = () => { for (const m of stripMerged) { scene.remove(m); PAV.dispose(m.material, m.geometry); m.geometry.dispose(); } stripMerged = []; };
    const mergeStrips = () => {
      if (!PAV || !PAV.merge) return;
      const parts = [];
      for (const [id, stood] of stripStood) {
        const a0 = world.aerodromes.find(q => q.id === id); if (!a0 || !a0.premises) continue;
        for (const o of stood) if (o.isMesh && o.userData.pavMat && PAV.isTable(o.material)) parts.push({ o, stood });
      }
      if (!parts.length) return;
      for (const p of parts) if (p.o.position.x || p.o.position.z) { p.o.geometry.translate(p.o.position.x, 0, p.o.position.z); p.o.position.set(0, 0, 0); if (p.o.geometry.userData.pav) p.o.geometry.userData.pav.origin = null; }   // (WS-794: the merge is one island-wide mesh, world as it was)
      const out = PAV.merge(THREE, parts.map(p => ({ geo: p.o.geometry, order: p.o.renderOrder })));
      for (const c of out) {
        const m = new THREE.Mesh(c.geo, parts[0].o.material);
        m.renderOrder = c.order; m.receiveShadow = true; m.name = 'pavement:merged'; m.userData.pavMat = true;
        scene.add(m); stripMerged.push(m);
      }
      for (const p of parts) { scene.remove(p.o); const k = p.stood.indexOf(p.o); if (k >= 0) p.stood.splice(k, 1); p.o.geometry.dispose(); }
    };
    const standStrip = (a, coarse) => {   // coarse (NEAR FIRST): the pavement's rows unrefined - the refined strip lands later (stripwLand)
      const kind = a.surface === world.SURFACE.PAVED ? 'paved'
        : a.surface === world.SURFACE.GRAVEL ? 'gravel' : 'grass';
      // (G927: the kind's 512 x 64 canvas is painted only for a strip that wears it - a PAVEMENT strip never did)
      const stood = []; stripStood.set(a.id, stood);
      const keep = o => { stood.push(o); if (o && o.userData && !o.userData.stripId) o.userData.stripId = a.id; return o; };   // (WS-132: whose it is - GATE STRIPINC's digest)
      // W13.2 ground patch: every strip outside the inner ring sits on the
      // coarse outer mesh (~100 m polys, tucked 2 m LOW) — the graded
      // bench and its banks exist in terrainH but were unrenderable, so
      // strips read as floating planes and a rolling aircraft sank below
      // the drawn surface. A local fine mesh renders the true grading,
      // edge-blended 2.2 m down so its border tucks under the outer ring
      // exactly like the ring seams do.
      // ...unless the premises' own patch is the ground there (G527): a premises strip stands on it already,
      // and this mesh - the analytic world's outer texture under the analytic uv law, at the same composed
      // height - fought it and won in black blobs on every strip past 3.9 km on the island
      const onPatch = premisesR && premisesR.patchCovers && premisesR.patchCovers(a.x, a.z);
      if ((Math.abs(a.x) > 3900 || Math.abs(a.z) > 3900) && !onPatch) {
        const MARG = 90, RES = 9;
        const LX = a.len + 2 * MARG, WZ = a.wid + 2 * MARG;
        const g2 = new THREE.PlaneGeometry(LX, WZ,
          Math.ceil(LX / RES), Math.ceil(WZ / RES));
        g2.rotateX(-Math.PI / 2);
        g2.rotateY(-a.hdg);
        const o2x = Math.round(a.x), o2z = Math.round(a.z);   // WS-794: about the strip's own origin (the mesh stands there)
        g2.translate(a.x - o2x, 0, a.z - o2z);
        const p = g2.attributes.position, uv = g2.attributes.uv;
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i) + o2x, z = p.getZ(i) + o2z;
          const u0 = uv.getX(i), v0 = uv.getY(i);
          const edge = Math.min(Math.min(u0, 1 - u0) * LX, Math.min(v0, 1 - v0) * WZ);
          const r = Math.min(1, edge / 60);            // 0 at border, 1 inside 60 m
          p.setY(i, world.terrainH(x, z) - 2.2 * (1 - r) * (1 - r));
          uv.setXY(i, (x - world.bounds.x0) / (world.bounds.x1 - world.bounds.x0), 1 - (z - world.bounds.z0) / (world.bounds.x1 - world.bounds.x0));
        }
        g2.computeVertexNormals();
        if (islandTexFull && patchMat.map === outerTexShared) { patchMat.map = islandTexFull(); patchMat.needsUpdate = true; }   // PERF-MEM: this one has no ground hook
        const pm = new THREE.Mesh(g2, patchMat);
        pm.receiveShadow = true; pm.position.set(o2x, 0, o2z);
        scene.add(keep(pm));
      }
      // the strip decal is DRAPED (per-vertex terrainH), not a flat plane
      // at a.elev — wheels roll on terrainH, and the two now agree; 6 m
      // along since a profile (v8) can hump within twelve
      const geo = new THREE.PlaneGeometry(a.len, a.wid,
        Math.ceil(a.len / 6), Math.max(2, Math.ceil(a.wid / 8)));
      geo.rotateX(-Math.PI / 2);
      geo.rotateY(-a.hdg);
      const gox = Math.round(a.x), goz = Math.round(a.z);   // WS-794: the decal about the strip's own origin (its meshes stand there: decalAt)
      geo.translate(a.x - gox, 0, a.z - goz);
      const dp = geo.attributes.position;
      for (let i = 0; i < dp.count; i++)
        dp.setY(i, world.terrainH(dp.getX(i) + gox, dp.getZ(i) + goz) + 0.07);
      const decalAt = m => { m.position.set(gox, 0, goz); return m; };
      geo.computeVertexNormals();
      // THE LOOK (G398): 'none' stands the markings alone on the composed ground; a look with a set
      // stands the set's sheet under the same markings; 'grass' (and every strip without a look) the
      // painted strip of old
      const LK = (typeof PREMISES_GEN !== 'undefined' && PREMISES_GEN.RUNWAY_LOOKS && a.look) ? PREMISES_GEN.RUNWAY_LOOKS[a.look] : null;
      const LKp = PAV ? pavLookOf(a) : null;
      if (PAV && LKp && LKp.cls) {
        // THE PAVEMENT STRIP (v1.16): the class from the look, the recipe resolved with the premises',
        // the band beside it, the markings recorded off sitePaintStrip, the rocks along the band
        const SP = stripSpec(a), RS = SP.RS, shW = SP.shW;   // (PERF-WORLDBUILD: the options resolved in one place - the worker's ask reads the same)
        // G660: on the premises' patch the ground is sunk under the strip's opaque interior, and the strip is
        // drawn at terrainH there (the wheels' surface); elsewhere (the analytic world's ground) it keeps its lift
        // (stripSpec's data: sinkD0 - the ground is sunk under it; refineMin / refineMinV - DIRT-STRIP, a bumpy strip's rows down to
        // its bumps, 5 cm across: the ruts' walls)
        const sd = Object.assign({}, SP.data, { heightAt: world.stoneH && SP.micro ? (x, z) => world.terrainH(x, z) - world.stoneH(x, z) : world.terrainH,
          liftAt: SP.lift ? PAV.liftOver(premisesR.pavedAt, a.id) : null });   // G2115: no lift over another pavement
        const pgeo = coarse ? PAV.stripGeometry(THREE, Object.assign({}, sd, { refine: false, refineMin: 0, refineMinV: 0 })) : stripGeoOf(a, SP, sd);
        if (coarse) STRIPW.coarse++;
        const farRaw = coarse || !PAV.stripCoarse ? null : PAV.stripCoarse(THREE, sd, pgeo);   // (AFB39: before make() drops what the table does not carry)
        const lib = pavLib(PAV.keysFor([RS.cls]));
        const marks = RS.marks === 'none' ? { rects: [], segs: [] } : PAV.marksOf(siteRunway(a), sitePaintStrip);
        // G664: the side is cut per pixel over every other strip's surface (the game's strips never had the
        // bench's shoulder keep), and the strips draw in a FIXED order - the longest last, on top - where they
        // shared renderOrder 2 and the stream's creation order decided which crossing won
        const others = world.aerodromes.filter(b => b !== a && b.len && b.wid && b.kind !== 'meadow' && b.kind !== 'water')
          .map(b => ({ b, d: Math.hypot(b.x - a.x, b.z - a.z) - (b.len + a.len) / 2 })).filter(q => q.d < 30).sort((p, q) => p.d - q.d)
          .map(q => ({ cx: q.b.x, cz: q.b.z, hdg: q.b.hdg, halfL: q.b.len / 2, halfW: q.b.wid / 2 }));
        const rank = world.aerodromes.filter(b => b.len && b.kind !== 'meadow' && b.kind !== 'water' && (b.len < a.len || (b.len === a.len && String(b.id) < String(a.id)))).length;
        const pmat = PAV.make(THREE, { lib, cls: RS.cls, marks, recipe: RS.recipe, band: RS.band, keep: others, geo: pgeo, wx: RS.wx,   // G925: a row of the one material (the table)
          micro: typeof STRIP_MICRO !== 'undefined' && STRIP_MICRO.glslRow ? STRIP_MICRO.glslRow(a.id) : null });   // DIRT-STRIP: a bumpy strip's puddles
        const pm = new THREE.Mesh(pgeo, pmat); pm.renderOrder = 1.99 + Math.min(19, rank) * 0.0005; pm.receiveShadow = true; pm.name = 'pavement:' + a.id; pm.userData.pavMat = true;
        if (sd.origin) pm.position.set(Math.round(sd.origin[0]), 0, Math.round(sd.origin[1]));   // WS-794: the strip stands at its origin (every form - near, coarse, far, the worker's - is built about it)
        scene.add(keep(pm));
        if (PAV.underStrip && SP.data.sinkD0 !== null) PAV.underStrip(THREE, pm, coarse ? pgeo : farRaw, SP.data.sinkD0);   // PAVE-UNDER: the ground under the solid runway is not shaded
        if (!coarse) stripLodAdd(pm, a, sd, farRaw);   // PAV-FAR-LOD: the far form (gfx 'pavlod')
        // (SNOW-MUD LADDER) a weather strip's rung drawn: its colour, its film and (bumpy) its worn relief follow the soil - wxGroundFrame
        if (LKp.wx) wxGroundAdd({ id: a.id, code: +LKp.surface, cls: RS.cls, part: (pgeo.userData && pgeo.userData.pavRow) || pmat, geo: pgeo });
        geo.dispose();
        const F = PAV.field(sd);
        // (DIRT-STRIP) a bumpy strip's stones on it: the field's [u, v, R] (its v the ribbon's flipped), a stone R wide stands 1.1 R tall
        const extra = typeof STRIP_MICRO !== 'undefined' && STRIP_MICRO.rocksOf ? STRIP_MICRO.rocksOf(a.id).map(r => { const w = F.frame.toWorld(r[0], -r[1]); return [w[0], w[1], 1.1 * r[2], 2 * r[2]]; }) : null;
        rocksWhenReady(() => stripStood.get(a.id) === stood && standRocks(F, { id: a.id, border: borderStones(a.id), seed: pavSeed(a.id) * 37, len: a.len, wid: a.wid, band: RS.recipe.stoneW > 0 ? RS.recipe.stoneW : RS.band, thin: RS.recipe.stoneThin, toWorld: F.frame.toWorld, extra }, keep));
      } else if (LK && (a.look === 'none' || LK.set)) {
        const lookTex = LK.set ? mkLook(LK.set, a.len, a.wid) : null;
        if (lookTex) {
          const gm = decalAt(new THREE.Mesh(geo, worldLambert({ map: lookTex, depthWrite: false })));
          gm.renderOrder = 2; gm.receiveShadow = true; scene.add(keep(gm));
        }
        if (!texes.marks) texes.marks = mkTex('marks');
        const geo2 = geo.clone(); const p2 = geo2.attributes.position; for (let i = 0; i < p2.count; i++) p2.setY(i, p2.getY(i) + 0.02);
        const mm = decalAt(new THREE.Mesh(geo2, worldLambert({ map: texes.marks, transparent: true, depthWrite: false })));
        mm.renderOrder = 3; mm.receiveShadow = true; scene.add(keep(mm));
        if (!lookTex) geo.dispose();
      } else {
        const m = decalAt(new THREE.Mesh(geo,
          worldLambert({ map: texes[kind] || (texes[kind] = mkTex(kind)), depthWrite: false })));
        m.renderOrder = 2;
        m.receiveShadow = true;
        scene.add(keep(m));
      }
      if (runwayKitOf(a).lights) standRunwayLights(a, keep);   // G443: the edge and threshold lenses (WS-138: a lit strip's - every record that never says)
      stood.push(standKit(a));                          // WS-138: the strip's kit - its approach aids (and step 4's class pieces)
      // windsock off the strip edge (G2300 STAGES: none where the strip's stage says `sock: false` - East Point before
      // the survey's first stage; the sandbox's strips never say it)
      if (a.sock === false) return;
      // (WS-138: the runway kit's socks - rwy_kit.js's places, model and law; the records stand in the strip's list, GATE
      //  STRIPINC reads them; a strip >= SOCK2.twinMin stands two, near each end - step 4's switch reads the record's kit)
      const nS = typeof runwayKitOf === 'function' ? runwayKitOf(a).sock : (a.len >= KIT.SOCK2.twinMin ? 2 : 1);
      for (const [px2, pz2] of KIT.sockPlaces(a, nS)) {
        const sk = kitSock([px2, world.terrainH(px2, pz2), pz2], a.id); stood.push(sk);   // W13 wind-driven (its foot on the ground under IT, not at the strip's one height: on a sloping strip - The Ridge - it hung in the air, the user 19 Dec)
        aimSock(sk, KSOCK.wind[0], KSOCK.wind[2]);   // (aimed at once in the last wind)
      }
    };
    // a premises HOME (an island's field, G404) is stood like every premises strip - it was skipped
    // with the analytic HOME until G434 (no paint, no sock, until the first live edit repainted it);
    // a WATER lane stands nothing (a decal under the sea and a windsock in it, G434)
    for (const a of world.aerodromes) {
      if (a.kind === 'meadow' || a.kind === 'water' || (a.id === 'HOME' && !a.premises)) continue;
      // (PERF-WORLDBUILD) its geometry asked of the house worker and not in yet: the host sleeps on the worker's next message
      // (NEAR FIRST) a strip the aeroplane does not stand on, its answer not in (or held: a gate's): coarse now, landed later
      if (STRIPW.near && STRIPW.jobs.has(a.id) && !(STRIPW.at && stripBoxDist(a, STRIPW.at[0], STRIPW.at[1]) < 15)
          && (!STRIPW.jobs.get(a.id).done || (typeof window !== 'undefined' && window.FLYDIY_STRIPW_HOLD === true))) {
        STRIPW.late.set(a.id, a); standStrip(a, true); yield 'strip ' + a.id + ' (coarse)'; continue; }
      { const J = STRIPW.jobs.get(a.id);
        if (J && !J.done) { const tW = performance.now();
          while (!J.done && stripwHost() && performance.now() - J.t0 < STRIPW.patience) { window.FLYDIY_WORLD_WAIT = stripwHost().next(); yield 'strip ' + a.id + ': its geometry'; }
          STRIPW.waitMs += performance.now() - tW; } }
      standStrip(a);
      // Let the host's existing slice budget run between strips. Building the
      // entire island here was one measured 7.2-second, uninterruptible task.
      yield 'strip ' + a.id;
    }
    kitStaticBuild(); kitAidsBuild(); kitNightBuild();   // (WS-138: the island's kit, merged once the strips stand)
    for (const id of Array.from(STRIPW.jobs.keys())) if (!STRIPW.late.has(id)) STRIPW.jobs.delete(id);   // (an answer nobody stood: a strip the loop skipped)
    // one strip taken away (a repaint's removal, one strip's): everything it stood, its windsock, its weather entry
    const unstandStrip = id => {
      const stood = stripStood.get(id); if (!stood) return;
      for (const o of stood) { if (o.kitStrip) { kitStaticSet(o.kitStrip, null); kitAidsSet(o.kitStrip, null); KSTAT.night.delete(o.kitStrip); KSTAT.beacon.delete(o.kitStrip); KSTAT.nightDirty = true; continue; } if (o.kitSockRec) { kitSockGone(o); continue; } scene.remove(o); if (o.userData && o.userData.rockBatches) for (const b of o.userData.rockBatches) b.dispose(); if (o.geometry && !o.isInstancedMesh) o.geometry.dispose(); if (o.userData && o.userData.pavMat && PAV) PAV.dispose(o.material, o.geometry); if (o.userData && o.userData.rwyLight) { const L = o.userData.rwyGlow ? RWY.glows : RWY.meshes, k = L.indexOf(o); if (k >= 0) L.splice(k, 1); } }
      stripStood.delete(id);
      for (let i = WXG.length - 1; i >= 0; i--) if (WXG[i].id === id) WXG.splice(i, 1);
    };
    // (NEAR FIRST) a coarse strip's landing: away, and stood again on the worker's refined arrays; a failure stands it coarse again
    STRIPW.land = a => { STRIPW.landing = true;
      try { unstandStrip(a.id); standStrip(a); }
      catch (e) { STRIPW.landing = false; try { unstandStrip(a.id); standStrip(a, true); } catch (e2) {} throw e; }
      finally { STRIPW.landing = false; } };
    // THE PREMISES' STRIPS REPAINTED (v8): after a live edit the decal, the sock and the far patch of
    // every premises strip are taken away and stood again from the registry as it is now
    // (G3008) A REPAINT ONLY WHEN A STRIP IS CONCERNED: every edit of the premises (a road's, a site's, an area's) stood
    // EVERY strip of the island again - its fine ground, its pavement, its lights, its socks, its rocks - and merged them
    // again. Now: repaintStrips(box) with a world box (a ground edit's) stands them again when a strip's composed record
    // changed or the box reaches one; repaintStrips(null) (no ground moved) when a record changed; repaintStrips() always
    let stripSig = null;
    const stripIncOn = () => !(typeof window !== 'undefined' && (window.FLYDIY_STRIPINC === false || /[?&]stripinc=0(?:&|$)/.test((typeof location !== 'undefined' && location.search) || '')));
    // (WS-132) does a world box come within `m` of a strip - its rectangle (len along its heading, wid across), each side grown
    // by m? The box's four corners projected on the strip's two axes against the grown half sizes (the strip's own axes only:
    // a box it does not reach can be taken for one it does, never the other way)
    const stripReaches = (a, box, m) => { const c = Math.cos(a.hdg || 0), s = Math.sin(a.hdg || 0), hl = (+a.len || 0) / 2 + m, hw = (+a.wid || 0) / 2 + m;
      let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
      for (const [x, z] of [[box.x0, box.z0], [box.x1, box.z0], [box.x1, box.z1], [box.x0, box.z1]]) { const dx = x - a.x, dz = z - a.z, u = dx * c + dz * s, v = -dx * s + dz * c;   // (standStrip's axes: its length along (cos hdg, sin hdg), its width along (-sin hdg, cos hdg))
        u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
      return u1 >= -hl && u0 <= hl && v1 >= -hw && v0 <= hw; };
    const STRIP_INC = { n: 0, full: 0, last: null }; if (typeof window !== 'undefined') window.FLYDIY_STRIPINC_STAT = STRIP_INC;
    const stripSigOf = () => { const m = new Map(); for (const a of world.aerodromes) if (a.premises && a.kind !== 'meadow' && a.kind !== 'water') { let s; try { s = JSON.stringify(a); } catch (e) { s = String(Math.random()); } m.set(a.id, s); } return m; };
    repaintStrips = (box) => {
      if (box !== undefined && stripSig && typeof window !== 'undefined' && window.FLYDIY_STRIPALWAYS !== true) {
        const now = stripSigOf(); let need = now.size !== stripSig.size;
        for (const [id, s] of now) { if (stripSig.get(id) !== s) { need = true; break; } }
        if (!need && box) for (const a of world.aerodromes) { if (!a.premises || !now.has(a.id)) continue; const r = (+a.len || 0) / 2 + 160;
          if (stripIncOn() ? stripReaches(a, box, 160) : (a.x + r >= box.x0 && a.x - r <= box.x1 && a.z + r >= box.z0 && a.z - r <= box.z1)) { need = true; break; } }
        if (!need) return false;
      }
      // WS-132 (30 Nov 2026, the user: "Any action on a runway, any site building, any road is taking almost 30 seconds to
      // update"): ONLY THE STRIPS THE EDIT CONCERNS ARE STOOD AGAIN. A repaint stood EVERY premises strip of the island
      // (23 on the user's AFB, each its fine pavement, its look canvas, its lights, its sock) because one was concerned.
      // Now, when the strips are not merged (stripIncOn; ?stripinc=0 or FLYDIY_STRIPINC = false: every strip, as before): a
      // strip whose composed record changed, a new or a gone one, one the edit's box reaches, and their NEIGHBOURS (a strip
      // within 60 m of one of those, old place or new: its keep boxes name them); the others stay as they stand, their
      // renderOrder re-ranked (it is the strips' length rank). The strips are no longer merged once an edit stood one
      // (the merge disposes the per-strip geometry the next edit needs; it saved a handful of draws, G926).
      const nowSig = stripSigOf();
      // (A STRIP'S OWN EDIT TOO, 30 Nov evening: the hotfix's safe line - a strip whose record changed took the full repaint - is
      //  lifted. The 'dependency' GATE STRIPINC had seen after a strip's length (two far strips, w6 and w8, unlike a full repaint)
      //  was their WEATHER ROW: a weather strip's pavement row carries the soil's rung as it was when it was stood (uWet, the
      //  puddles' depth, the ruts' and lumps' knobs) and wxGroundFrame re-applies the current rung at the next day tick - a full
      //  repaint had simply stood them later. Nothing of one strip reads another but its keep boxes (within 30 m: the 60 m
      //  neighbours here) and its length rank (re-applied below). ?stripinc=safe or FLYDIY_STRIPINC = 'safe': the hotfix's line.)
      const safeLine = typeof window !== 'undefined' && (window.FLYDIY_STRIPINC === 'safe' || /[?&]stripinc=safe(?:&|$)/.test((typeof location !== 'undefined' && location.search) || ''));
      let sigMoved = false; if (safeLine) { sigMoved = nowSig.size !== (stripSig ? stripSig.size : -1); if (!sigMoved && stripSig) for (const [id, sg] of nowSig) if (stripSig.get(id) !== sg) { sigMoved = true; break; } }
      if (stripIncOn() && box !== undefined && !stripMerged.length && stripSig && !STRIPW.late.size && !sigMoved) {
        const was = stripSig, ids = new Set();
        for (const [id, sg] of nowSig) if (was.get(id) !== sg) ids.add(id);
        for (const id of was.keys()) if (!nowSig.has(id)) ids.add(id);
        if (box) for (const a of world.aerodromes) { if (!a.premises || !nowSig.has(a.id)) continue; if (stripReaches(a, box, 160)) ids.add(a.id); }
        const placeOf = (sig) => { try { const q = JSON.parse(sig); return { x: +q.x, z: +q.z, len: +q.len || 0 }; } catch (e) { return null; } };
        const places = []; for (const id of ids) { for (const sg of [was.get(id), nowSig.get(id)]) { if (sg) { const p = placeOf(sg); if (p) places.push(p); } } }
        for (const a of world.aerodromes) { if (!nowSig.has(a.id) || ids.has(a.id)) continue;
          for (const p of places) if (Math.hypot(a.x - p.x, a.z - p.z) - ((+a.len || 0) + p.len) / 2 < 60) { ids.add(a.id); break; } }
        stripSig = nowSig;
        for (const id of ids) unstandStrip(id);
        for (const a of world.aerodromes) if (ids.has(a.id) && a.premises && a.kind !== 'meadow' && a.kind !== 'water') standStrip(a);
        // the length rank of every strip stood (standStrip's own rule), the pavement meshes' order as a full repaint gives it
        for (const [id, stood] of stripStood) { const a = world.aerodromes.find(q => q.id === id); if (!a) continue;
          const rank = world.aerodromes.filter(b => b.len && b.kind !== 'meadow' && b.kind !== 'water' && (b.len < a.len || (b.len === a.len && String(b.id) < String(a.id)))).length;
          for (const o of stood) if (o.isMesh && o.name === 'pavement:' + id) o.renderOrder = 1.99 + Math.min(19, rank) * 0.0005; }
        kitStaticBuild(); kitAidsBuild(); kitNightBuild();   // (WS-144: the kit as the record says now, the next frame)
        STRIP_INC.last = { stood: ids.size, of: nowSig.size, ids: [...ids], at: Math.round(performance.now()) }; STRIP_INC.n++;
        return true;
      }
      stripSig = nowSig;
      if (STRIPW.late.size) { STRIPW.late.clear(); STRIPW.jobs.clear(); }   // (NEAR FIRST: a repaint stands every strip whole, here - nothing left to land)
      unmergeStrips();
      for (const [id, stood] of stripStood) {
        const a0 = world.aerodromes.find(q => q.id === id);
        if (a0 && !a0.premises) continue;
        for (const o of stood) { if (o.kitStrip) { kitStaticSet(o.kitStrip, null); kitAidsSet(o.kitStrip, null); KSTAT.night.delete(o.kitStrip); KSTAT.beacon.delete(o.kitStrip); KSTAT.nightDirty = true; continue; } if (o.kitSockRec) { kitSockGone(o); continue; } scene.remove(o); if (o.userData && o.userData.rockBatches) for (const b of o.userData.rockBatches) b.dispose(); if (o.geometry && !o.isInstancedMesh) o.geometry.dispose(); if (o.userData && o.userData.pavMat && PAV) PAV.dispose(o.material, o.geometry); if (o.userData && o.userData.rwyLight) { const L = o.userData.rwyGlow ? RWY.glows : RWY.meshes, k = L.indexOf(o); if (k >= 0) L.splice(k, 1); } }
        stripStood.delete(id);
      }
      for (const a of world.aerodromes) if (a.premises && a.kind !== 'meadow' && a.kind !== 'water') standStrip(a);
      STRIP_INC.full++;
      kitStaticBuild(); kitAidsBuild(); kitNightBuild();   // (WS-144: the kit as the record says now, the next frame)
      if (!(stripIncOn() && box !== undefined) && !STRIPW.near && stripMergeOn()) mergeStrips();   // (WS-132: an edit's repaint leaves them unmerged - the next one stands one strip)
    };
    // (WS-132, 30 Nov 2026: NOT MERGED BY DEFAULT - the merge disposes each strip's own geometry, so the scenery editor's first
    //  edit had to stand every strip again (20 s on the user's 23); it saved about one draw (G926: strips 6 -> 5 meshes), and
    //  near first already ships them unmerged - the draw order is each strip's renderOrder either way. ?stripmerge=1 or
    //  window.FLYDIY_STRIPMERGE = true: merged, as before)
    stripSig = stripSigOf();   // (WS-132: the strips as the load stood them - the first edit's repaint compares against it)
    if (!STRIPW.near && stripMergeOn()) mergeStrips();   // (NEAR FIRST: the strips stay unmerged - see STRIPW)
    else { STRIPW.t0 = performance.now(); stripwPump(); }   // ...and the ones standing coarse land as their answers come
    if (PAV && PAV.onRebuild) PAV.onRebuild(() => { if (typeof window === 'undefined' || !window.WORLD || window.WORLD.scene === scene) repaintStrips(); });   // G928: the A/B stands them again the other way (this world's scene only)
  }

  yield 'meadows';
  { // landing meadows: marker ring + beacon
    const beaconGeo = new THREE.CylinderGeometry(0.16, 0.22, 7);
    const flagGeo = new THREE.PlaneGeometry(2.4, 1.4);
    const ringGeo = new THREE.ConeGeometry(0.55, 1.7, 6);
    const ringMat = worldLambert({ color: C(0xe4622e) });
    for (const m of world.meadows) {   // (FRAMECOST 3, PERF-LEAD 1 Dec: the markers named - the census's 'Mesh' family read them unattributed)
      const b = new THREE.Mesh(beaconGeo, worldLambert({ color: C(0xe9e2d3) }));
      b.name = 'meadow:beacon'; b.position.set(m.x, m.h + 3.5, m.z); b.castShadow = true; b.receiveShadow = true; scene.add(b);
      const fl = new THREE.Mesh(flagGeo, worldLambert({
        color: C(0xe4622e), side: THREE.DoubleSide }));
      fl.name = 'meadow:flag'; fl.position.set(m.x + 1.2, m.h + 6.2, m.z); scene.add(fl);
      for (let a = 0; a < 8; a++) {
        const px = m.x + Math.cos(a / 8 * 6.283) * m.r * 0.55;
        const pz = m.z + Math.sin(a / 8 * 6.283) * m.r * 0.55;
        const p = new THREE.Mesh(ringGeo, ringMat);
        p.name = 'meadow:ring'; p.position.set(px, world.terrainH(px, pz) + 0.85, pz);
        p.castShadow = true; p.receiveShadow = true; scene.add(p);
      }
    }
  }

  // THE CLOUDS (CLOUDS C1): the billboard puffs that stood here are retired - clouds.js marches a
  // volumetric layer over the resolved frame (aa.setOverlay); this file hands it the day every frame

  // W13: aim every windsock down the wind vector (mouth upwind), sagging
  // as the wind drops; calm socks hang. Called by the viewer on wind change.
  function setWindVis(base) {
    const mag = base ? Math.hypot(base[0], base[2]) : 0;
    if (typeof WATER !== 'undefined' && WATER.setWind) WATER.setWind(mag, base ? Math.atan2(base[2], base[0]) : 0);   // G460: the detail band and the slope variance are the wind's
    KSOCK.wind = base ? [base[0], base[1] || 0, base[2]] : [0, 0, 0];   // (WS-138: a sock stood later is aimed in it)
    for (const s of socks) aimSock(s, base ? base[0] : 0, base ? base[2] : 0);
    kitSockFlush();
  }
  setWindVis(null);
  // EVERY SOCK IN ITS OWN WIND (K4). setWindVis aims them all down ONE vector,
  // which was all there was; with a field that varies over the map a sock on a
  // ridge strip and one in a sheltered valley genuinely differ, and a sock is
  // the one instrument in the world that is supposed to say so. Every third
  // frame: ten socks, one sample each, and nothing moves fast enough to notice.
  let sockN = 0;
  const _sw = [0, 0, 0];
  function sockFrame() {
    const W = typeof world !== 'undefined' ? world : null;
    // THE CADENCE (LOOK-1, the user 2 Dec: "no flapping movement"): a sock within KSOCK.nearR of the eye is written EVERY
    // frame - its flap runs at 1-3 Hz, and a write every third frame (7-10 a second at 20-30 fps) stuttered it; the rest every
    // third frame as before, past 1.5 km a tenth as often (WS-138). A paused clock writes nothing (aimSock's moved test).
    if (!W || !W.climate) return;
    const third = (sockN++ % 3) === 0;
    const t = (typeof FLIGHT_PROBE !== 'undefined' && FLIGHT_PROBE.sim) ? FLIGHT_PROBE.sim().t : 0;
    KSOCK.t = t;
    const cp = camera.position, slow = (sockN / 3 | 0) % 10, nr2 = KSOCK.nearR * KSOCK.nearR;
    for (let i = 0; i < socks.length; i++) {
      const s = socks[i], dx = s.foot[0] - cp.x, dz = s.foot[2] - cp.z, d2 = dx * dx + dz * dz;
      if (d2 > nr2 && !third) continue;
      if (d2 > 1500 * 1500 && (i % 10) !== slow) continue;   // (WS-138: a sock past 1.5 km of the eye, a tenth as often)
      W.climate.sample(s.pole[0], s.pole[1] + 1.0, s.pole[2], t, _sw);
      aimSock(s, _sw[0], _sw[2]);
    }
    kitSockFlush();
  }

  // per-frame: keep the aircraft AND the spot its shadow falls on inside the
  // sun frustum (grown with hysteresis so the map isn't re-projected every frame)
  let shadowHalf = 0;
  // THE GROUND FOLLOWS A LIVE EDIT (G387): every ring vertex inside the box re-sampled from terrainH
  // (which reads the premises layer at call time), the normals redone - the premises' own patch
  // re-samples itself; this is the 17.6 m ring under and around it
  // THE RING UNDER THE PREMISES' PATCH (G434.1): a ring vertex inside a chunk the fine patch covers
  // sinks 4 m - the patch (2 m, the true ground) is the surface there and the ring's coarse chords,
  // above the true ground wherever it is concave, no longer cut through the roads, the lots, the
  // house pads and the graded shoulders laid on the composed height. At the patch's border the
  // patch tucks 2.2 m under the ring as before: the seam is the ring's, by design.
  // THE PREMISES' TREE POOL (2026-09-23). Every caller passed `pool: () => []`, so a
  // record tree came out keyed `stub|tree` and built as a placeholder cone - which is
  // what a BENCH wants and not what a town does. The premises wants
  // `{ key, size, sink, proportion, h }`; the pack's collection carries `place.size`,
  // `place.sink` and `place.proportion`, and a HEIGHT only for the shrubs (`hMin`/
  // `hMax`), so a tree takes 12 m x its size and a shrub the middle of its own range.
  // `h` is a SELECTOR, not a drawn dimension: the garden pass plants the small half of
  // the pool and the renderer scales by `size`.
  function premisesTreePool() {
    if (typeof treeList !== 'function') return [];
    try {
      const out = [];
      for (const e of treeList()) {
        const c = e.col, P = (c && c.place) || {};
        if (!c || (c.kind !== 'tree' && c.kind !== 'shrub')) continue;
        const n = (c.subjects && c.subjects.length) || 1;
        const w = (P.proportion === undefined ? 1 : P.proportion) / n;
        if (!(w > 0)) continue;
        const size = P.size || 1;
        const h = c.kind === 'shrub'
          ? ((P.hMin || 0.5) + (P.hMax || 3)) / 2
          : 12 * size;
        out.push({ key: e.key, size, sink: P.sink || 0, proportion: w, h });
      }
      return out;
    } catch (e) { return []; }
  }
  // hoisted: the boot calls refreshGround before this line. G752: by the depth inside the patch (render_premises ringSink:
  // 0 within 4 m of its edge, 4 m by 28 m in) - a flat 4 m wherever a chunk was built dragged every ring triangle crossing a border
  // down with it, the 1.3-2.4 m trench along the chunks' edges the playtest saw as "DEM seams" (145815, 152402)
  function groundSink(x, z) {
    if (!premisesR) return 0;
    if (premisesR.ringSink) return premisesR.ringSink(x, z);
    return (premisesR.patchCovers && premisesR.patchCovers(x, z)) ? 4 : 0;
  }
  // ---- GROUND BOX (G3100) BEGIN ----------------------------------------------------------------------------------------
  // THE RING'S NORMALS FOR THE EDIT'S BOX ONLY (G3100 EDITOR-PERF; the user's rev 28 timed 13 Oct: every ground edit of the
  // scenery editor paid the WHOLE ring's computeVertexNormals - 513 x 513 vertices - for a box of a few hundred metres).
  // The vertices whose normal can change are the moved ones and every vertex of a face touching one; each is summed again
  // over ALL its faces, in three's own order and arithmetic (BufferGeometry.computeVertexNormals: per face, in index order,
  // cross(c - b, a - b) in doubles added into the Float32 normal - rounded at each add - then normalizeNormals: x * (1 / len),
  // len 0 -> 1): the same normals, bit for bit, as the whole call (GATE GROUNDBOX against three itself). groundAdj: the faces
  // of each vertex in index order (CSR), made once per geometry.
  function groundAdj(I, nV) {
    const start = new Uint32Array(nV + 1);
    for (let k = 0; k < I.length; k++) start[I[k] + 1]++;
    for (let v = 0; v < nV; v++) start[v + 1] += start[v];
    const fac = new Uint32Array(I.length), fill = start.slice(0, nV);
    for (let f = 0; f < I.length; f += 3) { fac[fill[I[f]]++] = f; fac[fill[I[f + 1]]++] = f; fac[fill[I[f + 2]]++] = f; }
    return { n: I.length, start, fac };
  }
  // P positions, N normals (Float32Array, written), I the index, A groundAdj's, moved: the moved vertices -> the count rewritten
  function groundNormalsBox(P, N, I, A, moved) {
    const aff = new Set();
    for (const v of moved) for (let k = A.start[v]; k < A.start[v + 1]; k++) { const f = A.fac[k]; aff.add(I[f]); aff.add(I[f + 1]); aff.add(I[f + 2]); }
    for (const v of aff) {
      let x = 0, y = 0, z = 0;
      for (let k = A.start[v]; k < A.start[v + 1]; k++) {
        const f = A.fac[k], a = I[f] * 3, b = I[f + 1] * 3, c = I[f + 2] * 3;
        const hx = P[c] - P[b], hy = P[c + 1] - P[b + 1], hz = P[c + 2] - P[b + 2], dx = P[a] - P[b], dy = P[a + 1] - P[b + 1], dz = P[a + 2] - P[b + 2];
        x = Math.fround(x + (hy * dz - hz * dy)); y = Math.fround(y + (hz * dx - hx * dz)); z = Math.fround(z + (hx * dy - hy * dx));
      }
      const s = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
      N[v * 3] = x * s; N[v * 3 + 1] = y * s; N[v * 3 + 2] = z * s;
    }
    return aff.size;
  }
  // ---- GROUND BOX (G3100) END ------------------------------------------------------------------------------------------
  // (GBOX is declared at the top of the build - CABIN-PAD: refreshGroundSteps reads it inside the premises block's 'premises ground' step)
  function refreshGround(bb) { const g = refreshGroundSteps(bb); while (!g.next().done); }
  // G995 (A5-LOAD): the same in steps (the roll-out's world build: 2.0-2.4 s in one task at 'premises ground' - the
  // ring's heights under the patch from the raster, then the far tier's re-cut): a yield every 8 k vertices tested
  function* refreshGroundSteps(bb) {
    let moved = 0;   // G2063: no ring vertex under the box (the town 9 km out) - no ring to rebuild, the far tier alone
    for (const g of groundGeos) {
      const pa = g.attributes.position; let n = 0;
      const box = GBOX.on && g.index && g.attributes.normal ? [] : null;   // (G3100) the moved vertices, for their normals alone
      for (let i = 0; i < pa.count; i++) {
        if (i && !(i & 8191)) yield 'ground under the premises';
        const x = pa.getX(i), z = pa.getZ(i); if (x < bb.x0 - 40 || x > bb.x1 + 40 || z < bb.z0 - 40 || z > bb.z1 + 40) continue; pa.setY(i, world.terrainH(x, z) - groundSink(x, z)); n++;
        if (box) box.push(i);
      }
      if (n) {
        pa.needsUpdate = true;
        if (box && n < pa.count / 4) {
          let A = GBOX.adj.get(g); if (!A || A.n !== g.index.count) { A = groundAdj(g.index.array, pa.count); GBOX.adj.set(g, A); }
          const t0 = performance.now(), k = groundNormalsBox(pa.array, g.attributes.normal.array, g.index.array, A, box);
          g.attributes.normal.needsUpdate = true; GBOX.last = { moved: n, normals: k, ms: +(performance.now() - t0).toFixed(1) };
        } else g.computeVertexNormals();
        g.computeBoundingSphere(); moved += n;
      }
    }
    if (moved || !groundGeos.length) {
      if (fineRing && fineRing.clear) fineRing.clear();   // the tiles carry the ring's heights in their rim: rebuilt on the next frame
      if (groundTier) groundTier.invalidate();   // G2115: the contact tier stood on the ground as it was
      if (ringLod) ringLod.rebuild();   // the ring's chunks are subsamples of it
    }
    if (farLod && farLod.resinkSteps) yield* farLod.resinkSteps(bb); else if (farLod && farLod.resink) farLod.resink(bb);   // the far tier under a premises past the ring (G527)
    try { if (rockRing && rockRing.invalidate) rockRing.invalidate(bb); } catch (e) {}   // (a boot-time call may come before rockRing's line) ROCK-STUDY: the rock's chunks and macro tiles under the edit (the terraforming's keep)
  }
  // G2063 (TOWN-GEO): THE TOWN'S PATCH AND ROADS, AS THE EYE NEARS IT. With the town on, the boot builds the premises' ground
  // and roads as the town-off page does (Metlakatla is 9 km from HOME: its patch and roads were ~3.5 s of the garage
  // load); once the eye comes within GEO_REACH of the town's box, render_premises' geoLaterSteps adds them a few ms a
  // frame (a chunk, a level, a road a slice) and the ground is sunk under the new chunks (refreshGroundSteps). ?towngeo=0:
  // the town built at boot, as before (the A/B's base). WORLD.townGeoFinish(): the rest at once (rigs, gates).
  // (read when asked: the world's build calls townGeoDefer before this part of the file has run - a const here would be in its dead zone)
  function geoQ(k) { const q = (typeof location !== 'undefined' && location.search) || ''; if (k === 'on') return !/[?&]towngeo=0/.test(q); return +((/[?&]towngeoreach=([0-9.]+)/.exec(q) || [])[1]) || 7000; }
  function townGeoDefer() {
    const T = typeof window !== 'undefined' ? window.FLYDIY_TOWN : null;
    if (!geoQ('on') || !T || !T.all || !(T.off && T.off.length)) return null;
    const pre = T.off.slice();
    return id => pre.some(p => id.startsWith(p));
  }
  var geoGen = null, geoRefresh = null, GEO_REACH = 0;
  const GEO_MS = 3;
  // WS-857 GUARD (A0 30 Dec): THE SLICE OFF WHEN THE EDGE IS NEAR IN TIME. The cut-finer town (geoDue) takes more frames; a
  // fast plane flown straight at it could reach the 2500 m edge (the rest at once, one picture) with work left. The eye's
  // closing speed (its distance now and >= 250 ms ago); when (d - 2500) / speed < 20 s the slice's clock is off (geoWait ms 0):
  // today's step sizes, which finish in time - a C172 never meets it (the town is in at ~5.6 km), a 250 m/s jet gets today's
  // steps from the start. ?townguard=0: the guard off (TOWNSLICE's control). A guard of its own per caller (the gate's rows)
  const GEO_EDGE = 2500, GEO_LEAD = 20;
  function geoGuardNew() { return { on: !(typeof location !== 'undefined' && /[?&]townguard=0(?:&|$)/.test(location.search || '')), d: NaN, t: 0, v: 0, cut: false, cuts: 0 }; }
  function geoGuard(G, d, t) {
    if (!G.on || !(d < Infinity)) { G.d = NaN; G.v = 0; return (G.cut = false); }
    if (!(G.d === G.d)) { G.d = d; G.t = t; } else if (t - G.t >= 250) { G.v = (G.d - d) / ((t - G.t) / 1000); G.d = d; G.t = t; }
    const cut = G.v > 0 && (d - GEO_EDGE) / G.v < GEO_LEAD;
    if (cut && !G.cut) G.cuts++;
    return (G.cut = cut);
  }
  var GEOG = null;
  // one slice's worth (or everything, `all`): the town's build, then the ground under it; true when nothing is left
  function geoStep(ms, all, cut) {
    if (!premisesR) return true;
    if (premisesR.geoWait) premisesR.geoWait(!all, cut ? 0 : ms);   // WS-632 (3): sliced, the town's geometry may wait on the house worker; all at once, never (WS-857: ms starts the slice's clock - its long steps yield inside when it is spent)
    const t0 = performance.now();
    while (all || performance.now() - t0 < ms) {
      if (geoRefresh) { if (geoRefresh.next().done) { geoRefresh = null; if (premisesR.geoPending && premisesR.geoPending()) continue; return true; } continue; }
      if (!geoGen) { if (!(premisesR.geoPending && premisesR.geoPending())) return true; geoGen = premisesR.geoLaterSteps(); }
      const r = geoGen.next();
      if (!r.done && premisesR.geoWaiting && premisesR.geoWaiting()) return false;   // (WS-632 (3): the worker has it - the slice ends, the answer comes between frames)
      if (r.done) { geoGen = null; if (r.value) geoRefresh = refreshGroundSteps(r.value); else if (!(premisesR.geoPending && premisesR.geoPending())) return true; }
    }
    return false;
  }
  function geoTick(cg) {
    if (!premisesR || !(geoGen || geoRefresh || (premisesR.geoPending && premisesR.geoPending()))) return;
    if (!GEO_REACH) GEO_REACH = geoQ('reach');
    const dEye = premisesR.geoPending && premisesR.geoPending() ? premisesR.geoDist(camera.position.x, camera.position.z) : Infinity;
    const cut = geoGuard(GEOG || (GEOG = geoGuardNew()), dEye, performance.now());   // (WS-857 guard: sampled out of reach too, the speed known on arrival)
    if (!geoGen && !geoRefresh && !(dEye < GEO_REACH)) return;
    const FRw = (typeof window !== 'undefined' && window.FLIGHT_REC) || null;
    if (FRw) FRw.push(FRw.S.prem);
    // (the eye ARRIVED near it - a location switch, a placement: the rest at once, under the trip's screen when there is one)
    try { geoStep(GEO_MS, dEye < GEO_EDGE, cut); } catch (e) { console.warn('premises: the town geometry', e); geoGen = geoRefresh = null; }
    finally { if (FRw) FRw.pop(); }
  }
  let premTramLast = 0, premStreamTick = 0, lotsNearTick = 0;
  // G3415 (CITY-B) THE TOWN METER: the town's ticks of this update (the stream, the patch and roads, the lots' cut, the premises'
  // tick) timed as one into the recorder's 'town' column, with the items they visited (render_premises townMeter) and - with
  // ?townalloc=1 - the KB they allocated (Chrome's heap counter round them: run Chrome with --enable-precise-memory-info, its
  // own read's cost measured off at the first frames). premisesR.townFrame holds the last frame's [ms, items, KB] for a rig.
  const TOWN_ALLOC = typeof location !== 'undefined' && /[?&]townalloc=1\b/.test(location.search || '') && typeof performance !== 'undefined' && !!performance.memory;
  const townHeap = { bias: NaN, cal: [] };
  const heapNow = () => performance.memory.usedJSHeapSize;
  function townAllocKB(h0) {
    const d = heapNow() - h0;
    if (!(townHeap.bias === townHeap.bias)) { const b0 = heapNow(); townHeap.cal.push(heapNow() - b0); if (townHeap.cal.length >= 16) { townHeap.cal.sort((a, b) => a - b); townHeap.bias = townHeap.cal[8]; } return NaN; }
    return d < 0 ? NaN : Math.max(0, d - townHeap.bias) / 1024;   // (a GC inside the window: no sample)
  }
  function worldUpdate(cg) {
    // a live edit's builds one a frame; the premises streamed by the AIRCRAFT's position (G591: it was one item every
    // third frame from anywhere, parked or not - 18-29 ms a frame of the taxi)
    // G620: the flight recorder's pushes (flight_recorder.js; each a no-op outside the game's frame) - the premises' step,
    // the cover ring and the fill timed apart from the rest of this update, and each premises build an event
    const FRw = (typeof window !== 'undefined' && window.FLIGHT_REC) || null;
    const tTown = premisesR ? performance.now() : 0, hTown = premisesR && TOWN_ALLOC ? heapNow() : 0;
    if (premisesR && premisesR.stats.queued) {
      const tP = FRw ? performance.now() : 0, q0 = premisesR.stats.queued;
      if (FRw) FRw.push(FRw.S.prem);
      if (typeof window !== 'undefined' && window.PREMISES_HOST_OPEN) premisesR.step(1); else if (premisesR.stream) { if (cg) premisesR.stream(cg[0], cg[2]); } else if (++premStreamTick % 3 === 0) premisesR.step(1);
      if (FRw) { FRw.pop(); const built = q0 - premisesR.stats.queued; if (built > 0) FRw.event('prem', performance.now() - tP, built + ' built, ' + premisesR.stats.queued + ' queued'); }
    }
    if (premisesR && !(typeof window !== 'undefined' && window.PREMISES_HOST_OPEN)) geoTick(cg);   // G2063: the town's patch and roads, near it
    if (premisesR && premisesR.lotsNear && ++lotsNearTick % 10 === 0) premisesR.lotsNear(camera.position.x, camera.position.z);   // G3210: the plots near the eye only
    // the premises' trams run on the wall clock (G398.3): the sim may be held, the cabins still move
    if (premisesR && premisesR.tick && (premisesR.stats.trams || premisesR.stats.traffic || premisesR.stats.animals || premisesR.stats.town || premisesR.stats.life)) { const now = performance.now(); premisesR.tick(premTramLast && !(typeof window !== 'undefined' && window.FLYDIY_HELD) ? Math.min(0.1, (now - premTramLast) / 1000) : 0); premTramLast = now; }   // (G650: not while the player has paused)   // .life: the scenery's life re-cuts its draw lists from the eye (SCENERY LIFE)   // .town: the city host (G3417)
    if (premisesR) {   // G3415: the town's share of this update, into the frame's row
      const kb = TOWN_ALLOC ? townAllocKB(hTown) : NaN, ms = performance.now() - tTown, n = premisesR.townMeter ? premisesR.townMeter() : 0;
      const TF = premisesR.townFrame; if (TF) { TF[0] = ms; TF[1] = n; TF[2] = kb; }
      if (FRw && FRw.town) FRw.town(ms, n, kb);
    }
    // G586: the frame's own dt (app.js FLYDIY_PACE; 1/60 where there is no clock - a rig, a harness)
    // G650: paused in flight (app.js FLYDIY_HELD) the frame lasts nothing for the sea and the sway
    const fdt = (typeof window !== 'undefined' && window.FLYDIY_HELD) ? 0 : (typeof window !== 'undefined' && window.FLYDIY_PACE) ? window.FLYDIY_PACE.dt : 1 / 60;
    if (cg) seaUpdate(cg[0], cg[2], fdt);                          // H4: the near sea, in the aeroplane's wave
    // Tree LOD reads the CHASE CAMERA, not the CG: the impostor picks its baked
    // view from the direction to the eye, and 30 m of chase offset is 4 deg of
    // parallax at the near edge of the band. One frame stale (the viewer places
    // the camera after this call) and that is fine — 30 m of aircraft travel
    // shifts nothing at 450 m.
    uCam.value.copy(camera.position);
    if (fineRing && fineRing.on) fineRing.update();   // the fine disc follows the eye (TERRAIN FOLLOW-UP 2)
    if (groundTier && cg) groundTier.update(cg, fdt);   // G2115: the 1 m ground follows the aeroplane (TERRAIN-MATCH)
    if (ringLod) ringLod.update();
    if (typeof propInstUpdate === 'function') propInstUpdate(camera);   // the instanced props: their levels from the eye (props.js G515)   // the ring's chunks, their level from the eye (PERF 2026-09-23)
    if (farLod) farLod.update();     // the far terrain's cut follows the eye (a quadrant or two a frame when it changes)
    uCG.value.set(cg[0], cg[1], cg[2]);
    groundUnderUpdate(cg);           // the probe's cap follows the ground the craft is over (before the day's pass re-bakes it)
    // THE CLIMATE, ONCE A FRAME (K4). Before dayApply, because the clouds read
    // their drift out of it; after seaUpdate, because the sea it reports is the
    // one this frame drew. Everything that shows the wind reads this one block.
    // `typeof window` and not a bare `window`: worldUpdate is CALLED HEADLESS by
    // GATE WORLDRENDER, which evals this file under node with a THREE stub and
    // no DOM at all. Every other window reach in this file is guarded the same
    // way, and this one was not - it threw on the gate and nowhere else.
    if (typeof window !== 'undefined' && window.CLIMATE_LINK && window.CLIMATE_LINK.pub.on) {
      window.CLIMATE_LINK.frame(cg, camera.position, fdt, (typeof FLIGHT_PROBE !== 'undefined' && FLIGHT_PROBE.sim) ? FLIGHT_PROBE.sim().t : 0);
      sockFrame();
    }
    try { if (PAV && PAV.eyeTick) PAV.eyeTick(camera.position); } catch (e) { if (PAV && PAV.EYE) PAV.EYE.err = String(e && e.message || e); }   // WS-812: the island-wide pavement at the eye's cell, before the frame's first pass (the mirror's included)
    dayApply();
    SHMOVE.cgNow = cg;   // WS-384: SHADOW_RATE.due() (PLANT-CALM, in the fill's step) decides on this frame's aeroplane
    if (FRw) FRw.push(FRw.S.fill);
    fillUpdate(cg);
    if (FRw) FRw.pop();
    lodUpdate(cg);
    // PLANT-AHEAD (WS-767, cover_ring.js AHEAD): the rings are told where the aeroplane is and where its nose points (the sim's own body x
    // axis, as the wide test reads the heading; flat), each world update - standing, they plant the corridor along it in their spare time
    if (cg && typeof COVER_RING !== 'undefined' && COVER_RING.ahead && typeof FLIGHT_PROBE !== 'undefined' && FLIGHT_PROBE.sim) {
      try { const xA = FLIGHT_PROBE.sim().axes()[0]; COVER_RING.ahead(cg[0], cg[2], -xA[0], -xA[2]); } catch (e) {} }
    if (FRw) FRw.push(FRw.S.cover);
    if (coverRing) coverRing.update();
    if (rockRing) rockRing.update();
    if (grassField) grassField.update();
    if (lawnField) lawnField.update();
    if (rockLayer) rockLayer.update();
    if (FRw) FRw.pop();
    if (standCards) standCards.update((isFinite(uCam.value.x) && (uCam.value.x || uCam.value.y || uCam.value.z)) ? [uCam.value.x, uCam.value.y, uCam.value.z] : cg);   // G2930: the eye (the fill's ring is the eye's too)
    if (rockMap) rockMap.update();   // the rocks' far tier follows the eye (rock_map.js)
    const gy = world.terrainH(cg[0], cg[2]);
    const agl = Math.max(0, cg[1] - gy);
    const reach = Math.min(agl / Math.max(SUN.y, SUN_MIN_Y), 520);
    const tx = cg[0] - SUN.x * reach * 0.5, tz = cg[2] - SUN.z * reach * 0.5;
    const half = Math.max(RIG.shadowMin, Math.min(540, 105 + reach * 0.55));
    // snapped to the map's texel grid at the half-width the map will have
    // this frame (the hysteresis below keeps that steady between resizes)
    const hs = (Math.abs(half - shadowHalf) > shadowHalf * 0.12 + 4) ? half : shadowHalf;
    snapToTexels(_sT.set(tx, gy, tz), hs, sun.shadow.mapSize.x);
    sun.target.position.copy(_sT);
    sun.position.set(_sT.x + SUN.x * 700, _sT.y + SUN.y * 700, _sT.z + SUN.z * 700);
    uShadowR.value = half;
    kitSockFrame(Math.max(half, shadowHalf));   // WS-138: which socks can reach the sun's map (plain meshes) and which are the pools' slots
    if (sunNear) { SHADOW_NEAR.follow(sunNear, cg, SUN, agl, snapToTexels, camera, groundAt, groundFloor); nearTag(SHADOW_NEAR.aimPoint ? SHADOW_NEAR.aimPoint(cg) : cg); }   // G1080: aimed at the drawn aeroplane (shadow_near.js aim)
    farRender(uCam.value);
    let resized = false;
    if (Math.abs(half - shadowHalf) > shadowHalf * 0.12 + 4) {
      shadowHalf = half; resized = true;
      const c = sun.shadow.camera;
      c.left = -half; c.right = half; c.top = half; c.bottom = -half;
      c.updateProjectionMatrix();
    }
    // THE SHADOW MAPS ARE DRAWN ON THE WORLD'S CLOCK, NOT THE RENDERER'S (PERF 2026-09-23). With
    // autoUpdate three re-draws every shadow map inside EVERY render of this scene - the water's mirror
    // and the probes drew both maps again, whole, for nothing. Now: the near map once a frame, and the
    // big one (1 km round the craft, 0.5 m a texel, ~2 000 casters) every SHADOW_RATE.every frames,
    // or at once when it is re-sized. What it holds is the forest, the ground, the houses - still; the
    // craft's own shadow near it is the near map's, every frame. Its matrix is taken when it is
    // drawn, so a map and its lookup never disagree. SHADOW_RATE.every = 1 is the old behaviour.
    if (sun.shadow) {
      sun.shadow.autoUpdate = false;
      if (SHMOVE.on && SHMOVE.watch.length) shWatch(SHMOVE, cg);   // WS-384 movers: the tracked roots near the aeroplane
      const shDue = shDecide(SHMOVE, Math.max(1, SHADOW_RATE.every | 0), SHADOW_RATE.n, cg, [SUN.x, SUN.y, SUN.z]);   // WS-384 (SHMOVE, below; off = the old count)
      SHADOW_RATE.n++; SHMOVE.since++;
      if (resized || !sun.shadow.map || SUNW.dirty || (SUNW.on && shDue)) { sun.shadow.needsUpdate = true; SHMOVE.since = 0; SHMOVE.last = [cg[0], cg[2]]; SHMOVE.lastSun = [SUN.x, SUN.y, SUN.z]; SHMOVE.draws++; }
      SUNW.dirty = false;   // G655: an empty world map ('near' tier) is drawn once
    }
    if (sunNear && sunNear.shadow) { sunNear.shadow.autoUpdate = false; sunNear.shadow.needsUpdate = true; }
  }

  // ================= THE RIG AS DATA (W0c.11) ==============================
  // Every number the light is made of - the sun's direction, colour and
  // strength, the hemisphere, the exposure, the dome's palette, the
  // environment and the shadow's reach - in one row, with a setter, so a
  // developer can move any of them from a slider and A/B the forest under
  // the rig it was tuned in. Two rows: `sunset`, which is what this file has
  // always drawn (snapshotted at boot, so it stays exactly that), and `alps`,
  // the bench's afternoon row (hangar.js MOODS: keyI 2.8, ffdca8, hemi
  // 0.274, ex 0.92) with the alps panorama as an INVISIBLE environment -
  // rebuilt from the hangar's base + gain pair the way the bench does it,
  // at 2048 x 1024, and PMREM'd. The visible sky stays the dome.
  // ---- THE DAY DRIVES THE SUN (SKY S2, 2026-09-14) -----------------------
  // world.day (07_day.js) is the almanac; each frame its sun direction is
  // written into SUN (2 deg floor for the shadow maths) and SUN_SKY (true),
  // and the F8 readouts (rigCur.elev/azim) agree with it. The INTERIM DIMMER
  // fades the row's own sun/hemisphere/dome through the twilight and warms
  // the key below 12 deg — it is retired by atmo.js (S3), where the key's
  // colour is the transmittance along the sun's own path. Clouds sit at the
  // day's cloud base, by its cover.
  const SUN_MIN_Y = Math.sin(2 * Math.PI / 180);
  const SUNW = { on: true, dirty: false, EMPTY: 31 };   // G655: the world's sun map on (the tiers full / ultra) or empty ('near': the craft's map alone)
  // (FOREST-SHADOW 24 Nov: every 3rd frame - the big map holds the still world (the forest, the ground, the houses) and its lookup
  //  matrix is the one it was drawn with, so a shadow never slides; the craft's own shadow is the near map's, every frame. At 30 fps
  //  the world's shadows are re-drawn 10 times a second instead of 15: a third fewer frames carry the forest's shadow draws. ?shrate=2 the old cadence)
  const SHADOW_RATE = { every: (typeof location !== 'undefined' && /[?&]shrate=(\d)(&|$)/.exec(location.search || '') || [])[1] | 0 || 3, n: 0 };   // the big sun map's cadence (worldUpdate, PERF 2026-09-23)
  const groundAt = (x, z) => world.terrainH(x, z);   // G1080: the ground under the drawn aeroplane (shadow_near.js follow)
  // B2 BOX-CRAFT (shadow_near.js boxCheck): the world's lowest ground - an island's DEM minimum (its far terrain's header); unknown elsewhere
  const groundFloor = (world.island && world.island.farHeader && Number.isFinite(world.island.farHeader.hMin)) ? world.island.farHeader.hMin : -Infinity;
  // due(): this frame's worldUpdate will redraw the big sun map (asked before it counts; false where no such map is drawn: PLANT-CALM)
  // WS-384 SHADOW-MOVE (Perf Lead 29 Dec, A0's evenness study + the 3080's 5K pairs: the big map every 3rd frame is +4.6 ms on a third of the
  // pictures - ?shrate=9 gave +2 to +4 points on time at home; while taxiing the aeroplane moves 0.35 m between two redraws, under a texel).
  // ON BY DEFAULT since TV3 (A0 30 Dec, the user: "deliver a smooth brutus 5" - they fly it before the release; without their yes it goes back off);
  // ?shmove=0 is today's every-3rd for comparing (?shmove=1 still reads on). The big map is redrawn only when it has something new to show - the aeroplane
  // (the map's centre) moved SHMOVE.m since the last draw, the sun turned SHMOVE.deg, a registered mover near (SHADOW_RATE.moving: the
  // animals' near rigs) moved, or SHMOVE.maxN frames passed (new trees, anything unregistered) - and never more often than every
  // SHADOW_RATE.every frames (today's cadence is the ceiling). The map's matrix is taken when it is drawn (above), so a still shadow never
  // slides between draws. shDecide is cut whole by GATE SHMOVE.
  // MOVERS (A0 29 Dec: "a car, tram or another plane passing close by with a shadow that jumps once a second is exactly what they'd notice"):
  // a module reports its own (SHADOW_RATE.moving: the animals' near rigs, the crowd's walkers), or hands its moving roots to
  // SHADOW_RATE.track(obj, tag) (the trams' cabins, the tow car and its trailer): shWatch reads each root's matrixWorld every frame and
  // a root shown within SHMOVE.near of the aeroplane that moved SHMOVE.eps or turned counts as a mover - today's every 3rd while it
  // does. Far ones stay at maxN (1 Hz). The town's road traffic casts no shadow (render_premises G557/G432), nor the ghosts.
  const SHMOVE = { on: !(typeof location !== 'undefined' && /[?&]shmove=0(?:&|$)/.test(location.search || '')), m: 6, deg: 0.05, maxN: 30,
    near: 300, eps: 0.03, watch: [], since: 0, last: null, lastSun: null, movers: {}, cgNow: null, draws: 0, why: '' };
  // SHMOVE-DECIDE BEGIN
  const shDecide = (S, every, n, cg, sun) => {
    if (!S.on) return every > 1 ? (n + 1) % every === 0 : true;
    if (S.since + 1 < every) return false;
    if (!S.last || !S.lastSun || !cg) { S.why = 'first'; return true; }
    if (Math.hypot(cg[0] - S.last[0], cg[2] - S.last[1]) >= S.m) { S.why = 'moved'; return true; }
    const la = Math.hypot(S.lastSun[0], S.lastSun[1], S.lastSun[2]), lb = Math.hypot(sun[0], sun[1], sun[2]);
    const c = la > 0 && lb > 0 ? (S.lastSun[0] * sun[0] + S.lastSun[1] * sun[1] + S.lastSun[2] * sun[2]) / (la * lb) : 1;
    if (Math.acos(Math.max(-1, Math.min(1, c))) * 180 / Math.PI >= S.deg) { S.why = 'sun'; return true; }
    for (const k in S.movers) if (S.movers[k]) { S.why = 'mover:' + k; return true; }
    if (S.since + 1 >= S.maxN) { S.why = 'maxN'; return true; }
    return false;
  };
  // SHMOVE-DECIDE END
  // SHMOVE-WATCH BEGIN
  const shWatch = (S, cg) => {
    let hit = '';
    for (let i = S.watch.length - 1; i >= 0; i--) {
      const w = S.watch[i], o = w.o;
      if (!o || !o.parent) { S.watch.splice(i, 1); continue; }       // taken out of the scene: forgotten (a module re-tracks it when it comes back)
      let vis = o.visible; for (let q = o.parent; vis && q; q = q.parent) if (!q.visible) vis = false;
      const e = o.matrixWorld.elements, p = w.p;
      const moved = p[0] !== p[0] || Math.abs(e[12] - p[0]) + Math.abs(e[13] - p[1]) + Math.abs(e[14] - p[2]) > S.eps || Math.abs(e[0] - p[3]) + Math.abs(e[2] - p[4]) + Math.abs(e[9] - p[5]) > 0.002;
      p[0] = e[12]; p[1] = e[13]; p[2] = e[14]; p[3] = e[0]; p[4] = e[2]; p[5] = e[9];
      if (vis && moved && !hit && cg && Math.hypot(e[12] - cg[0], e[14] - cg[2]) <= S.near) hit = w.tag;
    }
    S.movers.track = !!hit; S.trackHit = hit;
  };
  // SHMOVE-WATCH END
  SHADOW_RATE.due = () => !!(SUNW.on && sun && sun.shadow) && SHADOW_RATE.every > 1 && shDecide(SHMOVE, Math.max(1, SHADOW_RATE.every | 0), SHADOW_RATE.n, SHMOVE.cgNow, [SUN.x, SUN.y, SUN.z]);
  SHADOW_RATE.moving = (who, on) => { SHMOVE.movers[who] = !!on; };   // a module whose shadow casters near the aeroplane moved this frame
  SHADOW_RATE.track = (obj, tag) => { if (obj && !SHMOVE.watch.some(w => w.o === obj)) SHMOVE.watch.push({ o: obj, tag: tag || 'obj', p: [NaN, NaN, NaN, NaN, NaN, NaN] }); };   // a moving shadow caster's root (shWatch)
  SHADOW_RATE.move = (on) => { if (on != null) { SHMOVE.on = !!on; SHMOVE.since = 0; SHMOVE.last = null; } return SHMOVE; };   // live A/B, and the readout
  if (typeof window !== 'undefined') window.SHADOW_RATE = SHADOW_RATE;
  const WARM_SUN = C(0xffa652);
  let dayVer = -1, dayEl = NaN, dayAz = NaN;
  // G1352 THE LIGHT EASES (LIGHT-SMOOTH, 2026-10-03; the user: "luminosity adjustments happen all of a sudden, one frame
  // over the other"). The physical path re-applied the day only past the sun-moved guard below (0.02 deg: ~5 s of a
  // real-time clock), so everything else it reads arrived in steps on that beat: the clouds' transmittance at the eye
  // (the hemisphere x up to 1.7 under a cloud, its colour toward the sun's - a cloud's edge became a cut seconds after
  // the eye crossed it), the eye's altitude, the exposure's 1 % steps. Now (1) the clouds' sunT is sampled at 4 Hz and
  // eased (tau 0.8 s), and a move of 1 % re-applies the day (at most every 0.3 s - applyDay integrates the sky's
  // irradiance on the CPU, ~0.5 ms); (2) what applyDay produces is a TARGET: the key's and the hemisphere's intensity and
  // colour, the ground half and the exposure base ease toward it on the wall clock (LE.tau 1.2 s: 95 % in 3.6 s). A writer
  // other than this (the F8 rig rows, the shed's exposure) is seen as a value we did not set and taken at once.
  // LE.on false is the old cut.
  const LE = { on: true, cut: false, tau: 1.2, tauCloud: 0.8, init: false, last: 0, cT: 1, cTraw: 1, cTat: 0, cTapplied: 1, applyAt: 0,
    sunI: 0, hemiI: 0, ex: NaN, sunC: C(0xffffff), hemiC: C(0xffffff), gndC: C(0xffffff), wSunC: C(0xffffff), wHemiC: C(0xffffff), wGndC: C(0xffffff),
    tSunI: 0, tHemiI: 0, tEx: NaN, tSunC: C(0xffffff), tHemiC: C(0xffffff), tGndC: C(0xffffff), setSunI: NaN, setHemiI: NaN, setEx: NaN, eases: 0, applies: 0, writes: 0 };
  if (typeof window !== 'undefined') window.LIGHT_EASE = LE;
  const exBaseNow = () => { const G = (typeof window !== 'undefined') ? window.GFX : null; return (G && G.exposureBase && G.exposureBase() != null) ? G.exposureBase() : (renderer ? renderer.toneMappingExposure : NaN); };
  function exSet(v) {
    const G = (typeof window !== 'undefined') ? window.GFX : null;
    if (G && G.setExposure) G.setExposure(renderer, v); else if (renderer) renderer.toneMappingExposure = v;
    LE.setEx = exBaseNow();
  }
  // lightTake(ex): applyDay has just written the lights - those values are the targets; the lights go back to the eased ones
  function lightTake(ex) {
    // G2630: an eased light that went non-finite (any upstream NaN) snaps to the new targets instead of easing from NaN
    if (!(typeof window !== 'undefined' && window.FLYDIY_NANGUARD_OFF) && (!Number.isFinite(LE.sunI) || !Number.isFinite(LE.hemiI) || !Number.isFinite(LE.hemiC.r + LE.hemiC.g + LE.hemiC.b)
        || !Number.isFinite(LE.gndC.r + LE.gndC.g + LE.gndC.b) || !Number.isFinite(LE.sunC.r + LE.sunC.g + LE.sunC.b))) LE.init = false;
    LE.tSunI = sun.intensity; LE.tHemiI = hemi.intensity; LE.tSunC.copy(sun.color); LE.tHemiC.copy(hemi.color); LE.tGndC.copy(hemi.groundColor); LE.tEx = ex;
    // not easing yet (or off): the target at once. (Someone else's write - a rig row, the shed - is caught by lightEase, which
    // runs earlier in the same frame and takes the lights as they stand; the written and the eased value differ by design.)
    if (!LE.on || !LE.init) {
      LE.sunI = LE.tSunI; LE.hemiI = LE.tHemiI; LE.sunC.copy(LE.tSunC); LE.hemiC.copy(LE.tHemiC); LE.gndC.copy(LE.tGndC);
    }
    if (!LE.on || !LE.init || !(LE.ex > 0) || LE.setEx !== exBaseNow()) LE.ex = ex;
    const snapped = LE.sunI === LE.tSunI && LE.hemiI === LE.tHemiI;
    LE.init = true; LE.applies++;
    // applyDay has just written the target over the lights: a snap writes it; an ease puts back EXACTLY what was on screen
    // (the last written values - three then sees no change and uploads nothing) and steps toward the target from there
    if (snapped || !(LE.setSunI === LE.setSunI)) lightShow(true);
    else { sun.intensity = LE.setSunI; sun.color.copy(LE.wSunC); hemi.intensity = LE.setHemiI; hemi.color.copy(LE.wHemiC); hemi.groundColor.copy(LE.wGndC); }
  }
  // G1352.1 THE EASE WRITES IN PERCEPTIBLE STEPS (train 27's GATE FRAMECOST: gl.uniform3f 62 -> 239 a frame at the taxi).
  // three uploads a light's uniforms to every program that draws whenever the values CHANGE - an ease that wrote its
  // new value every frame re-uploaded the key's and the hemisphere's colours ~88 programs x 2 a frame for as long as it
  // ran (and with the clock running and the clouds drifting it always runs). The ease still runs every frame inside
  // LE; the LIGHTS are written only when the eased value has moved a step since the last write (0.4 % of an
  // intensity, 0.003 of a colour channel, 0.2 % of the exposure - each under what an eye can see between two frames)
  // and once more, exactly, when it arrives. Most frames write nothing; a cloud's edge is a few small steps a second.
  const LE_STEP = { i: 0.004, c: 0.003, ex: 0.002 };
  const relD = (a, b) => Math.abs(a - b) / Math.max(1e-9, Math.abs(b));
  const colD = (a, b) => Math.max(Math.abs(a.r - b.r), Math.abs(a.g - b.g), Math.abs(a.b - b.b));
  function lightShow(force) {
    if (force || relD(LE.sunI, sun.intensity) > LE_STEP.i || relD(LE.hemiI, hemi.intensity) > LE_STEP.i
        || colD(LE.sunC, sun.color) > LE_STEP.c || colD(LE.hemiC, hemi.color) > LE_STEP.c || colD(LE.gndC, hemi.groundColor) > LE_STEP.c) {
      sun.intensity = LE.sunI; sun.color.copy(LE.sunC); hemi.intensity = LE.hemiI; hemi.color.copy(LE.hemiC); hemi.groundColor.copy(LE.gndC);
      LE.setSunI = sun.intensity; LE.setHemiI = hemi.intensity; LE.wSunC.copy(LE.sunC); LE.wHemiC.copy(LE.hemiC); LE.wGndC.copy(LE.gndC); LE.writes++;
    }
    // G2601 / PERF NIGHTLIGHT: seed the last-written value - LE.setEx starts NaN (nothing written yet) and a NaN sentinel
    // otherwise suppresses every exposure update (the stuck 1.12 of 3 Oct - 8 Oct, and again until Codex's 30 Oct fix)
    if (LE.ex > 0 && (!Number.isFinite(LE.setEx) || Math.abs(LE.ex - LE.setEx) > LE.ex * (force ? 1e-4 : LE_STEP.ex))) exSet(LE.ex);
  }
  // lightEase(): a frame of the ease (every dayApply, the guard's early return included)
  function lightEase(now) {
    const dt = LE.last ? Math.min(0.25, Math.max(0, (now - LE.last) / 1000)) : 0; LE.last = now;
    if (!LE.init) return;
    if (sun.intensity !== LE.setSunI || hemi.intensity !== LE.setHemiI) { LE.sunI = sun.intensity; LE.hemiI = hemi.intensity; LE.sunC.copy(sun.color); LE.hemiC.copy(hemi.color); LE.gndC.copy(hemi.groundColor); }
    if (LE.setEx !== exBaseNow()) LE.ex = exBaseNow();
    const k = LE.on && LE.tau > 0 ? 1 - Math.exp(-dt / LE.tau) : 1;
    if (k <= 0) return;
    const d = Math.abs(LE.tSunI - LE.sunI) + Math.abs(LE.tHemiI - LE.hemiI) + (LE.tEx > 0 ? Math.abs(LE.tEx - LE.ex) : 0);
    const dc = Math.abs(LE.tSunC.r - LE.sunC.r) + Math.abs(LE.tSunC.g - LE.sunC.g) + Math.abs(LE.tSunC.b - LE.sunC.b) + Math.abs(LE.tHemiC.r - LE.hemiC.r) + Math.abs(LE.tHemiC.b - LE.hemiC.b) + Math.abs(LE.tGndC.g - LE.gndC.g);
    if (d < 1e-7 && dc < 1e-6) return;
    // Ease exposed light energy, not two inverse quantities independently (which makes night jumps flash white).
    if (LE.tEx > 0 && LE.ex > 0) {
      const beforeEx = LE.ex, afterEx = beforeEx * Math.exp(Math.log(LE.tEx / beforeEx) * k);
      LE.sunI = (LE.sunI * beforeEx * (1 - k) + LE.tSunI * LE.tEx * k) / afterEx;
      LE.hemiI = (LE.hemiI * beforeEx * (1 - k) + LE.tHemiI * LE.tEx * k) / afterEx;
      LE.ex = afterEx;
    } else { LE.sunI += (LE.tSunI - LE.sunI) * k; LE.hemiI += (LE.tHemiI - LE.hemiI) * k; }
    LE.sunC.lerp(LE.tSunC, k); LE.hemiC.lerp(LE.tHemiC, k); LE.gndC.lerp(LE.tGndC, k);
    LE.eases++;
    // arrived (every part within a step of its target): the target exactly, written once - the ease then rests (d = 0 above)
    const there = relD(LE.sunI, LE.tSunI) < LE_STEP.i && relD(LE.hemiI, LE.tHemiI) < LE_STEP.i && colD(LE.sunC, LE.tSunC) < LE_STEP.c
      && colD(LE.hemiC, LE.tHemiC) < LE_STEP.c && colD(LE.gndC, LE.tGndC) < LE_STEP.c && !(LE.tEx > 0 && LE.ex > 0 && relD(LE.ex, LE.tEx) >= LE_STEP.ex);
    if (there) { LE.sunI = LE.tSunI; LE.hemiI = LE.tHemiI; LE.sunC.copy(LE.tSunC); LE.hemiC.copy(LE.tHemiC); LE.gndC.copy(LE.tGndC); if (LE.tEx > 0) LE.ex = LE.tEx; }
    lightShow(there);
  }
  // keyAim(d): the key's direction (SUN: the light's placement, the shadow maps' and the impostors' depth) along d, held
  // 2 deg over the horizon for the shadow maths; KEY_SKY the true one (the spray's light, the glare). G2600 MOONLIGHT
  // (the user: "currently the night is absolutely dark"): since G408 SUN was the sun's every hour - with the MOON as the
  // key (sky_light, below -1.2 deg) the moonlight came from under the far horizon on the sun's bearing, grazing at the
  // 2 deg floor: a horizontal field took sin 2 deg (3.5 %) of it and every tree's shadow ran for hundreds of metres. The
  // shed has aimed its key at the moon since S5 (hangar.js applyDay); the world now does the same.
  function keyAim(d) {
    KEY_SKY.set(d[0], d[1], d[2]);
    SUN.copy(KEY_SKY);
    if (SUN.y < SUN_MIN_Y) { const h = Math.hypot(SUN.x, SUN.z) || 1, k = Math.sqrt(1 - SUN_MIN_Y * SUN_MIN_Y) / h; SUN.set(SUN.x * k, SUN_MIN_Y, SUN.z * k); }
  }
  // G2620 THE PRE-EXPOSURE: the switch, in the frame it happens - the lights and the ease's own values by the ratio (the
  // ease must not see a foreign write, nor animate x16384), the day re-applied at once; the probes are cut in dayApply
  let preCut = false;
  if (typeof LIGHT_RIG !== 'undefined' && LIGHT_RIG.onPre) LIGHT_RIG.onPre((P, old) => {
    const r = P / old;
    if (sun) sun.intensity *= r; if (hemi) hemi.intensity *= r;
    for (const k of ['sunI', 'hemiI', 'tSunI', 'tHemiI', 'setSunI', 'setHemiI']) if (LE[k] === LE[k]) LE[k] *= r;
    dayVer = -1; preCut = true;
  });
  // SNOW-MUD LADDER (15 Nov; 07f GROUND_WX): THE WEATHER STRIPS DRAWN AT THEIR RUNG. Each frame the world's soil (world
  // .soilNow: SOIL_WET at the day, or the dev override) puts each weather strip on its rung; when the rung's numbers move (the
  // rung, or its water by 2 %) the strip's pavement row is re-applied (PAVEMENT.setGroundWx: darker with water, a dirt toward
  // the mud's colour, its film, the worn relief's knobs) and a bumpy one is RE-DRAPED - each vertex moved by (wear - the wear
  // it was built at) x the field's worn relief there (27_premises wearAtWorld, read once, the first time it moves): the
  // ground the wheels stand on (20_world terrainH adds the same), drawn. A few times a game day; one compare a strip a frame
  function wxGroundAdd(o) {
    const R = world.soilNow ? world.soilNow() : null;
    o.key = ''; o.wear0 = R && typeof GROUND_WX !== 'undefined' ? GROUND_WX.state(o.code, R).wear : 1; o.wear = o.wear0;
    o.micro = typeof STRIP_MICRO !== 'undefined' && STRIP_MICRO.has(o.id); o.baseY = null; o.wearV = null;
    if (o.part && o.part.userData) o.part.userData.pavWxOwned = true;
    WXG.push(o);
  }
  function wxGroundFrame() {
    if (typeof GROUND_WX === 'undefined' || !world.soilNow || !PAV || !PAV.setGroundWx) return;
    const R = world.soilNow(); if (!R) return;
    if (PAV.groundWxTick) PAV.groundWxTick(THREE, c => GROUND_WX.state(c, R));   // the aprons, pads and roads of a weather look
    for (const W of WXG) {
      const st = GROUND_WX.state(W.code, R), key = st.rung + ':' + Math.round(st.S * 50) + ':' + GROUND_WX.version;   // (the ladder's numbers moved: re-apply)
      if (key === W.key) continue;
      W.key = key;
      PAV.setGroundWx(THREE, W.part, st);
      if (W.micro && st.wear !== W.wear) {
        const O = world.premises && world.premises.overlay, P = W.geo.attributes.position;
        if (!O || !O.wearAtWorld || !P) continue;
        const og = (W.geo.userData && W.geo.userData.pav && W.geo.userData.pav.origin) || [0, 0];   // (WS-794: the strip's vertices are about its origin)
        if (!W.baseY) { W.baseY = new Float32Array(P.count); W.wearV = new Float32Array(P.count); for (let i = 0; i < P.count; i++) { W.baseY[i] = P.getY(i); W.wearV[i] = O.wearAtWorld(P.getX(i) + og[0], P.getZ(i) + og[1], W.id); } }
        const dW = st.wear - W.wear0;
        for (let i = 0; i < P.count; i++) P.setY(i, W.baseY[i] + dW * W.wearV[i]);
        P.needsUpdate = true; PAV.renormal(THREE, W.geo); W.wear = st.wear;
      }
    }
  }
  function dayApply() {
    const day = world.day;
    if (!day) return;
    wxGroundFrame();
    // G2620: this frame's pre-exposure, FIRST (the atmosphere's and the clouds' scale are copied below): 2^14 under
    // -6.5 deg, 1 above -5.5 (light_rig preFor); 1 under the hand-placed sun and without the physical sky
    if (typeof LIGHT_RIG !== 'undefined' && LIGHT_RIG.setPre) LIGHT_RIG.setPre(ATMO_ON && !rigCur.manual && LIGHT_RIG.preFor ? LIGHT_RIG.preFor(day.sunEl) : 1);
    // THE WEATHER IS NOT THE SUN (CLIMATE K4.1). `rigCur.manual` is the F8 dial
    // that lets a developer place the sun by hand, and it used to return from
    // the whole of this function - which also froze the mist, the aerial
    // perspective and the clouds' drift. That was invisible while the mist was
    // a constant per day; now that a front moves the visibility and the sky
    // drifts on its own clock, "the weather stops when I touch a sun slider" is
    // a bug report waiting to happen (the fog study caught it before it was
    // filed). So the weather runs first and the manual gate is where it always
    // meant to be: on the LIGHT.
    if (ATMO_ON) { ATMO.update(renderer, day, camera.position.y, camera.position, world); ATMO.setAP(true); }   // the sky-view and AP atlases follow the sun and the eye every frame; the world's frames take the splice
    if (ATMO_ON && typeof FMIST !== 'undefined' && FMIST.ON) FMIST.update(day, camera.position, world, typeof SOIL_WET !== 'undefined' ? SOIL_WET.at(day) : null);   // FOREST-MIST (?fmist only)
    // THE CLOUDS every frame (C1/C4): the drift, the eye (the probe's and the in-cloud slab's), the shadow's scalars - not gated on the sun's move below
    if (ATMO_ON && typeof CLOUDS !== 'undefined' && CLOUDS.ready) { CLOUDS.S.inShed = false; CLOUDS.update(day, camera, world); }
    try { if (PAV && PAV.roadLodTick) { const pm = typeof window !== 'undefined' && window.GFX && window.GFX.get ? window.GFX.get().pavlod : 'full', RL = PAV.ROADLOD;
      PAV.roadLodTick(camera.position, pm === 'coarse' || (pm === 'auto' && isFinite(RL.auto)), pm === 'auto' ? RL.auto * ((STRIPLOD && STRIPLOD.k) || 1) : RL.near, camera); } } catch (e) { PAV.ROADLOD.err = String(e && e.message || e); PAV.ROADLOD.set.forEach(L => { L.g.setIndex(L.fullAttr); L.g.setDrawRange(0, L.fullN || Infinity); if (L.under) { L.under.g.setIndex(L.under.full); L.under.g.setDrawRange(0, L.under.fullN || Infinity); L.under.cutOn = false; } }); PAV.ROADLOD.set.clear(); }   // ROAD-FAR-LOD
    try { stripNearApply(camera.position); } catch (e) { if (STRIPLOD) STRIPLOD.err = String(e && e.message || e); }
    try { stripLodApply(camera.position); } catch (e) { if (STRIPLOD) { STRIPLOD.err = String(e && e.message || e); STRIPLOD.meshes.forEach(pm => { const L = pm.userData.stripLod; if (L && pm.geometry !== L.near) pm.geometry = L.near; L.no = true; }); } }   // PAV-FAR-LOD: the far strips' form (gfx 'pavlod'; 'full' touches nothing)
    if (rigCur.manual) return;                                                          // the hand-placed sun: the LIGHT stops following the almanac; the weather does not
    // A clock cut (Codex, NIGHTVISIBILITY) or a P switch (G2620, the pre-exposure) must not fade yesterday's cube under
    // today's units: both cut the probes at once (the mirror re-captures itself on a P switch: water.js)
    const probeCut = LE.cut || preCut; preCut = false;
    if (probe && !rigCur.manual) { if (probeCut) probe.bake(day, true); else probe.maybe(day, 1.5); }
    if (probeIn && !rigCur.manual) { if (probeCut) probeIn.bake(day, true); else probeIn.maybe(day, 1.5); }
    LE.cut = false;                                 // A6: the cabin's probe on the same schedule                                   // S5: the reflection probe follows the sun (1.5 deg), the day's dials, the clouds' drift
    runwayLightsApply(day, camera.position);                                                // G443: before the sun-moved guard (the exposure and the eye move on their own)
    if (premisesR && premisesR.lamps) {                                                     // G449: the premises lamps, the same fade, the pool re-assigned to the eye
      const W2 = typeof window !== 'undefined' ? window : {};
      const ex2 = (W2.GFX && W2.GFX.exposureBase && W2.GFX.exposureBase() != null) ? W2.GFX.exposureBase() : 0.92;
      if (worldSwitch && worldSwitch.on('lamps')) premisesR.lamps.unmute();
      if (premisesR.lamps.prep !== lampsPrep) premisesR.lamps.prep = lampsPrep;   // G1340: the host's compile of the pool's other count
      premisesR.lamps.update(camera.position, lampsOn(day), ex2);
    }
    const el = day.sunEl, az = day.sunAzGrid;
    // G1352: the clouds' transmittance at the eye, sampled at 4 Hz and eased; a 1 % move re-applies the day
    const nowL = (typeof performance !== 'undefined') ? performance.now() : 0;
    let cloudDue = false;
    if (ATMO_ON && typeof CLOUDS !== 'undefined' && CLOUDS.sunT) {
      // G2630 (RADIAL-DIVERGE): a non-finite eye (a diverged sim's) read NaN here, and the ease below can never leave NaN:
      // the hemisphere took it at the next apply and every lit thing went black for the page's life. A non-finite sample
      // is not taken, and an eased value that is not finite starts again from the sample (or clear air)
      const ng = typeof window !== 'undefined' && window.FLYDIY_NANGUARD_OFF;   // (GATE SIMDIVERGE's selftest: the old page)
      if (nowL >= LE.cTat) { LE.cTat = nowL + 250; const r = CLOUDS.sunT(camera.position.x, camera.position.y, camera.position.z); if (ng || Number.isFinite(r)) LE.cTraw = r; }
      if (!ng && !Number.isFinite(LE.cTraw)) LE.cTraw = 1;
      if (!ng && !Number.isFinite(LE.cT)) LE.cT = LE.cTraw;
      const dtc = LE.lastC ? Math.min(0.25, Math.max(0, (nowL - LE.lastC) / 1000)) : 1; LE.lastC = nowL;
      LE.cT = (LE.on && LE.tauCloud > 0) ? LE.cT + (LE.cTraw - LE.cT) * (1 - Math.exp(-dtc / LE.tauCloud)) : LE.cTraw;
      cloudDue = Math.abs(LE.cT - LE.cTapplied) > 0.01 && nowL >= LE.applyAt;
    }
    lightEase(nowL);
    if (day.version === dayVer && Math.abs(el - dayEl) < 0.02 && Math.abs(az - dayAz) < 0.02 && !cloudDue) return;
    dayVer = day.version; dayEl = el; dayAz = az;
    const v = day.sun;
    SUN_SKY.set(v[0], v[1], v[2]);
    keyAim(v);
    rigCur.elev = el; rigCur.azim = day.rigAzim;
    const t = Math.min(1, Math.max(0, (el + 6) / 12)), k = t * t * (3 - 2 * t);
    if (ATMO_ON && typeof SKY_LIGHT !== 'undefined') {
      // THE PHYSICAL PATH (S3): the key, the hemisphere, the dome's scale and
      // the exposure from the atmosphere, through light_rig; the rows'
      // sunI / hemi / exposure are GAINS on the alps anchors they were judged against
      // CLOUDS C3: under a cloud the diffuse light rises as the sun is lost (the sun itself is shadowed per
      // pixel by the splice; the hemisphere is one light, so it takes the layer's transmittance at the eye)
      const cT = (typeof CLOUDS !== 'undefined' && CLOUDS.sunT) ? LE.cT : 1;   // G1352: eased (above)
      LE.cTapplied = cT; LE.applyAt = nowL + 300;
      const rL = SKY_LIGHT.applyDay(day, { key: sun, hemi, scene, renderer: LE.on ? null : renderer, unit: LIGHT_UNIT, pre: true,
        nightVisibility: 1.4, sunGain: RIG.sun / 2.8, hemiBoost: RIG.hemi / 0.274 * (typeof CLOUDS !== 'undefined' && CLOUDS.hemiUnder ? CLOUDS.hemiUnder(cT) : 1), exposureK: rigCur.exposure / 0.92,
        gndAlb: rigCur.gndDerive === false ? null : worldAlbedo(),                     // THE GROUND HALF IS DERIVED (sky_light groundHalf: albedo x what falls on it); off, or no albedo, falls back to the row's hex
        gndGain: rigCur.gndGain == null ? 1 : rigCur.gndGain,
        hemiGnd: rigCur.hemiGnd, gb, altM: camera.position.y, cloudT: cT });
      // LOOK-1 2c: the impostors' soft coverage needs samples in the frame's target
      if (TREE_SOFT_U) { const aa = typeof window !== 'undefined' ? window.FLYDIY_AA : null, tg = aa && aa.target && aa.target(); TREE_SOFT_U.value = L1_OFF || !tg || !(tg.samples >= 4) ? 0 : IMPK.soft; }
      // LOOK-1 D3: the crowns take the moon as one shape once the moon is the key and the sky's light is going (trees.js U_CROWN); 0 under the sun
      if (typeof TREE_LEAF !== 'undefined' && TREE_LEAF.crownN) { const moon = L1_OFF || !(rL && rL.isMoon) ? 0 : Math.max(0, Math.min(1, (-day.sunEl - 1.2) / 3)); TREE_LEAF.crownN(L1_OFF ? 0 : Math.max(LEAFK.crown, moon), moon); }   // (by day the 3D trees' own share, 19 Dec)
      if (LE.on && rL) lightTake(rL.exposure); else LE.init = false;   // G1352: the new light is the target, eased to
    } else {
      // INTERIM S2 DIMMER — the fallback when the atmosphere is off (the TSL flag)
      sun.intensity = RIG.sun * LIGHT_UNIT * k;
      hemi.intensity = RIG.hemi * LIGHT_UNIT * Math.max(0.06, k);
      if (sun.color && sun.color.setHex && sun.color.lerp) { const w = Math.min(1, Math.max(0, 1 - el / 12)); sun.color.setHex(rigCur.sunCol).lerp(WARM_SUN, w * w); }
    }
    // applyDay selects the key with hysteresis. Shadows and illumination must follow that same moon or sun (Codex,
    // PERF NIGHTLIGHT; G2600's keyAim: SUN held 2 deg up for the shadow maths, KEY_SKY the true one for the spray and the glare)
    keyAim(ATMO_ON && typeof SKY_LIGHT !== 'undefined' && SKY_LIGHT.isMoon ? day.moon : v);
    const dim = Math.max(0.03, k);
    if (worldSky && worldSky.material.uniforms && worldSky.material.uniforms.uDim) worldSky.material.uniforms.uDim.value = dim;
    if (!ATMO_ON && scene.fog && scene.fog.color && scene.fog.color.setHex && rigCur.dome) scene.fog.color.setHex(rigCur.dome.haze).multiplyScalar(dim);   // the painted haze, when the atmosphere is off
  }
  yield 'rig';
  const rigRows = {};
  const hexOf = (c, d) => (c && c.getHex) ? c.getHex() : d;   // the gate's stub has no Color
  const rigSnapshot = () => ({
    elev: Math.asin(SUN.y) * 180 / Math.PI, azim: Math.atan2(SUN.x, SUN.z) * 180 / Math.PI,
    sunI: RIG.sun, sunCol: hexOf(sun.color, SUNC), hemi: RIG.hemi,
    hemiSky: hexOf(hemi.color, RIG.skyCol), hemiGnd: RIG.gndCol,
    exposure: (typeof window !== 'undefined' && window.GFX && window.GFX.exposureBase && window.GFX.exposureBase() != null)
      ? window.GFX.exposureBase() : ((renderer && renderer.toneMappingExposure) || 1),   // the BASE, never the menu's step over it
    env: 'dome', shadowMin: RIG.shadowMin, floor: uFloor.value, floorBlur: uFloorLod.value, floorEdge: uFloorEdge.value, coverIsland: 0,
    farShadow: true, worldShadow: true, snap: true, manual: false, gndGain: GND_GAIN, gndDerive: true,
    shadowMap: (sun.shadow && sun.shadow.mapSize) ? sun.shadow.mapSize.x : 1024,
    // the painted dome's palette; the physical dome (S3) has none, and the row keeps the legacy numbers for the fallback
    dome: (worldSky && worldSky.material.uniforms && worldSky.material.uniforms.uTop) ? {
      top: hexOf(worldSky.material.uniforms.uTop.value, 0x3f7fbe),
      mid: hexOf(worldSky.material.uniforms.uMid.value, 0x9dc4dd),
      haze: hexOf(worldSky.material.uniforms.uHaze.value, HAZE),
      sunCol: hexOf(worldSky.material.uniforms.uSunCol.value, SUNC) } : { top: 0x3f7fbe, mid: 0x9dc4dd, haze: HAZE, sunCol: SUNC },
  });
  rigRows.sunset = rigSnapshot();
  rigRows.alps = Object.assign({}, rigRows.sunset, {
    elev: 33.4, azim: 28.7, sunI: 2.8, sunCol: 0xffdca8, hemi: 0.274, hemiSky: 0xc5d9ff,
    hemiGnd: 0x343422, exposure: 0.92, env: 'alps', shadowMin: 540, shadowMap: 2048,
    dome: { top: 0x3f7fbe, mid: 0xa9c8e0, haze: 0xcfd9e3, sunCol: 0xfff1dc },
  });
  // THE ISLAND'S ROW (G400, the user: "the shaded part of the mountains is
  // almost pitch black ... whether we have sufficient ambient light"): the
  // alps afternoon with the hemisphere doubled - a clear sky is a fifth of
  // the sun, not a tenth - under a Landsat albedo that is dark to begin with
  rigRows.island = Object.assign({}, rigRows.alps, { hemi: 0.55, hemiSky: 0xcfe0ff, hemiGnd: 0x3a3f30 });
  const rigCur = Object.assign({}, rigRows.sunset);
  const alpsState = 'retired';   // NO-SKY 12 Dec: the alps radiance (the 8192x4096 panorama, decoded on the CPU into a half-float equirect) retired
  const rigApply = () => {
    const R = rigCur, el = R.elev * Math.PI / 180, az = R.azim * Math.PI / 180;
    // the row's direction only when the rig is MANUAL (or the world has no day); otherwise the day's (dayApply)
    if (R.manual || !world.day) { SUN.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).normalize(); SUN_SKY.copy(SUN); KEY_SKY.copy(SUN); }
    dayVer = -1;                                   // a row write re-arms the day's pass on the next frame
    sun.intensity = (RIG.sun = R.sunI) * LIGHT_UNIT; if (sun.color && sun.color.setHex) sun.color.setHex(R.sunCol);
    hemi.intensity = (RIG.hemi = R.hemi) * LIGHT_UNIT;
    if (hemi.color && hemi.color.setHex) {
      hemi.color.setHex(R.hemiSky);
      // THE GROUND HALF, the same one implementation the day's pass uses (sky_light groundHalf):
      // a MANUAL row places the sun by hand and dayApply returns early, so this is the only writer
      // then. The hex is what is left when the world has no albedo to derive from.
      const alb = R.gndDerive === false ? null : worldAlbedo();
      const done = (typeof SKY_LIGHT !== 'undefined' && SKY_LIGHT.groundHalf)
        ? SKY_LIGHT.groundHalf(sun, hemi, SUN.y, alb, gb, R.gndGain) : false;
      if (!done) hemi.groundColor.setHex(R.hemiGnd).multiplyScalar(gb);
    }
    if (renderer) { if (typeof window !== 'undefined' && window.GFX && window.GFX.setExposure) window.GFX.setExposure(renderer, R.exposure); else renderer.toneMappingExposure = R.exposure; }
    RIG.shadowMin = R.shadowMin;
    if (R.floor !== undefined) uFloor.value = R.floor;
    if (R.coverIsland !== undefined) { COVER.island = R.coverIsland ? 'on' : 'off'; COVER.dirty = true; }   // G650: the canopy pass on an island (off by default)
    if (R.floorBlur !== undefined) uFloorLod.value = R.floorBlur;
    if (R.floorEdge !== undefined) uFloorEdge.value = R.floorEdge;
    if (R.farShadow !== undefined) FAR.enabled = !!R.farShadow;
    if (R.snap !== undefined) SNAP.on = !!R.snap;
    // G655 THE 'near' TIER IS THE AEROPLANE AND WHAT STANDS NEAR IT (A2-SHADOW-SKY; the user: "shadows are FIXED first, then
    // the default is chosen by measurement (fallback: aircraft + near objects only)"). The row said 'a 1024 map around the
    // aeroplane' and drew the world's whole sun map all the same (frame_perf: near = full to 0.3 ms). worldShadow false keeps
    // the sun CASTING - the shadow count, and so every lit program, stays as it is (no relink when the row moves) - but its
    // camera sees an empty layer and its map shrinks to 256: drawn once, empty, never again. The craft's near map (the craft
    // and the casters within 90 m of it, shadow_near.js) is then the only shadow in the world.
    if (R.worldShadow !== undefined && R.worldShadow !== SUNW.on) {
      SUNW.on = !!R.worldShadow; SUNW.dirty = true;
      if (sunNear) sun.shadow.camera.layers.set(SUNW.on ? SHADOW_NEAR.FAR_LAYER : SUNW.EMPTY);
    }
    const sunSize = SUNW.on ? R.shadowMap : 256;
    if (sun.shadow && sun.shadow.mapSize && sun.shadow.mapSize.x !== sunSize) {
      sun.shadow.mapSize.set(sunSize, sunSize);
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    }
    // the craft's near map follows the tier (A6): half the far map's side - 512 under `near`, 1024 under
    // `full` (6 cm a texel over the 60 m box), 2048 under `ultra` (3 cm); the 2048 pass drew 218 meshes /
    // 300 k triangles at 2.7 ms in the headless rig
    if (sunNear && R.shadowMap && sunNear.shadow.mapSize.x !== Math.max(512, Math.min(2048, R.shadowMap / 2))) {
      const n = Math.max(512, Math.min(2048, R.shadowMap / 2)); SHADOW_NEAR.S.size = n; sunNear.shadow.mapSize.set(n, n);
      if (sunNear.shadow.map) { sunNear.shadow.map.dispose(); sunNear.shadow.map = null; }
    }
    if (worldSky && R.dome && worldSky.material.uniforms && worldSky.material.uniforms.uTop) {
      const u = worldSky.material.uniforms;
      u.uTop.value.setHex(R.dome.top); u.uMid.value.setHex(R.dome.mid);
      u.uHaze.value.setHex(R.dome.haze); u.uSunCol.value.setHex(R.dome.sunCol);
      if (scene.fog) scene.fog.color.setHex(R.dome.haze);
    }
    if (probe) scene.environment = (interiorView && envIn) ? envIn : envMap;   // S5: the physical probe is the environment, whatever the row's `env` says (A6: the cabin's while the eye is inside)
    else scene.environment = envMap;   // NO-SKY 12 Dec: the alps radiance (8192x4096 panorama, decoded on the CPU) retired - a row's env 'alps' takes the world's own
  };
  const worldRig = {
    rows: () => Object.keys(rigRows),
    get: () => Object.assign({}, rigCur, { dome: Object.assign({}, rigCur.dome) }),
    row: name => { if (rigRows[name]) { Object.assign(rigCur, rigRows[name], { dome: Object.assign({}, rigRows[name].dome) }); rigApply(); } return worldRig.get(); },
    set: o => { for (const k in o) if (k === 'dome') Object.assign(rigCur.dome, o.dome); else if (k in rigCur) rigCur[k] = o[k]; rigApply(); return worldRig.get(); },
    envState: () => alpsState,
    // A6: the eye is in the cockpit - the cabin's probe (a neutral cap) is the environment, else the world's
    interior: on => { on = !!on; if (on === interiorView) return; interiorView = on; if (probe) scene.environment = (on && envIn) ? envIn : envMap; },
    // THE GROUND UNDER THE CRAFT: the class mix the belly sees, the albedo eased toward it, the cap the probe last baked
    groundUnder: () => Object.assign(groundUnder(), { baked: probe ? probe.cap : null, bakes: probe ? probe.bakes : 0, pin: GU.pin }),
    probeState: () => (probe ? { bakes: probe.bakes, fade: probe.fade, fading: probe.fading } : null),   // G1351 (the luma trace reads it)
    // GARAGE-VIEW (22 Nov): THE WORLD'S LIGHT FOR A DAY, for a room that shows the world through its door - dayApply's own call to
    // sky_light on stand-in lights, with no renderer and no pre-exposure: nothing of the world moves. The caller (hangar.js applyDay)
    // makes it BEFORE its own SKY_LIGHT.applyDay, which writes the dome's scale and the night grade back for the room. The key has
    // no cloud in it (the world shadows its sun per pixel); cT is the cloud's transmittance at the eye, for the hemisphere.
    lightFor: (day, cT) => {
      if (!ATMO_ON || typeof SKY_LIGHT === 'undefined' || !day) return null;
      const k = { intensity: 0, color: new THREE.Color(1, 1, 1) }, h = { intensity: 0, color: new THREE.Color(1, 1, 1), groundColor: new THREE.Color(0, 0, 0) }, t = cT == null ? 1 : cT;
      const r = SKY_LIGHT.applyDay(day, { key: k, hemi: h, renderer: null, unit: LIGHT_UNIT, nightVisibility: 1.4, sunGain: RIG.sun / 2.8,
        hemiBoost: RIG.hemi / 0.274 * (typeof CLOUDS !== 'undefined' && CLOUDS.hemiUnder ? CLOUDS.hemiUnder(t) : 1), exposureK: rigCur.exposure / 0.92,
        gndAlb: rigCur.gndDerive === false ? null : worldAlbedo(), gndGain: rigCur.gndGain == null ? 1 : rigCur.gndGain, hemiGnd: rigCur.hemiGnd, gb, altM: 0, cloudT: t });
      if (!r) return null;
      return { isMoon: r.isMoon, exposure: r.exposure, sunI: k.intensity, sunC: [k.color.r, k.color.g, k.color.b], hemiI: h.intensity, hemiC: [h.color.r, h.color.g, h.color.b],
               gndC: [h.groundColor.r, h.groundColor.g, h.groundColor.b], scale: (typeof ATMO !== 'undefined' && ATMO.U && ATMO.U.scale) ? ATMO.U.scale.value : 0 };
    },
    // THE WORLD'S MEAN ALBEDO and the hemisphere's ground half derived from it (the F8 readout, the rig)
    worldAlbedo: () => ({ alb: worldAlbedo(), src: WALB.pin ? 'pinned' : WALB.src, pin: WALB.pin,
                          img: albedoFromImagery(), cls: albedoFromClassifier(),   // both, so the scale gap between them is measured and not asserted
                          gnd: (typeof SKY_LIGHT !== 'undefined' && SKY_LIGHT.gnd) ? SKY_LIGHT.gnd.slice() : null,
                          gain: rigCur.gndGain == null ? 1 : rigCur.gndGain, derive: rigCur.gndDerive !== false,
                          // hemiI is here because groundColor ALONE is a misleading readout: it is divided by
                          // the hemisphere's intensity, so it shrinks when the `hemisphere` dial grows while the
                          // light it stands for does not move at all. groundColor x hemiI is the invariant.
                          hemiI: hemi ? hemi.intensity : 0, hex: rigCur.hemiGnd, gb }),
    // pinned, for an A/B from one boot (tools/light_shot.js --step); null hands it back to the world
    worldAlbedoPin: a => { WALB.pin = a ? a.slice(0, 3) : null; dayVer = -1; return WALB.pin; },
    // PINNED, for an A/B from ONE boot and one eye (tools/light_shot.js --step): a linear rgb holds the
    // cap there - `WORLD_RIG.groundUnderPin(WORLD_RIG.groundUnder().table.GRASS)` is what the old
    // fixed cap did everywhere - and null hands it back to the ground. The instrument, not a setting.
    groundUnderPin: a => { GU.pin = a ? a.slice(0, 3) : null; if (probe) probe.bake(world.day); return GU.pin; },
  };
  if (typeof window !== 'undefined') window.WORLD_RIG = worldRig;

  // treeLod is exposed for tuning, not for the viewer: setting near to 0 makes
  // the whole forest impostors, which is how the mid tier's fidelity gets
  // compared against the geometry it stands in for (tools/make_probe.js).
  // THE ENVIRONMENT'S ALBEDO (2026-09-22, the user: "a global albedo dimming slider, but only on the
  // environment"): one number over the ground (GROUND.light = uGLight, after the splat) and the
  // vegetation (the leaf master light and the impostors' lit term, from their booted base) - the
  // aeroplane, the buildings and the sky untouched. F8 > environment > albedo.
  // G2939 (the user's look, 12 Oct): the environment albedo at its baked 1.38 - the ground's light IS k (envAlbedo writes it)
  // and the leaves' master (trees.js MASTER: 0.42 x 1.38) is base x k; so a slider moved from here moves both from the look
  const ENV_ALB = { k: 1.38, base: 0.42 };
  const envAlbedo = k => {
    if (k === undefined) return ENV_ALB.k;
    if (ENV_ALB.base === null) ENV_ALB.base = (typeof TREE_LEAF !== 'undefined' && TREE_LEAF.master) ? TREE_LEAF.master().light : 1;
    ENV_ALB.k = Math.max(0.05, +k);
    groundApi.set({ light: ENV_ALB.k });
    if (typeof TREE_LEAF !== 'undefined' && TREE_LEAF.tint) TREE_LEAF.tint({ light: ENV_ALB.base * ENV_ALB.k });   // the tint carries the level to BOTH tiers; uILit is the impostor/geometry match and stays (G1975: it scaled with k too - the impostors took k^2)
    return ENV_ALB.k;
  };
  // G1975: THE TREES UNDER THEIR OWN SHADOWS (gfx_settings' shadows apply calls it; see uILit). on = the world casts
  // tree shadows (shadows 'full' / 'ultra'): the impostors' match 0.9 and the shade compensation x1.38 over both tiers
  // SHADE_K: the near trees' lift on those presets - 1.38 = the sheet's third column (darker far + near x1.38); 1 = the
  // second (darker far only). THE ONE NUMBER the user's answer sets (A0 relays it)
  const SHADE_K = 1.38;
  const TREE_SHADED = { on: false, lit: [0.95, 1.05], k: [1, SHADE_K] };   // (19 Dec: were 0.9 x 1.38 and 0.9 - see uILit)
  const treeShadowed = on => {
    if (on === undefined) return TREE_SHADED.on;
    TREE_SHADED.on = !!on; const i = TREE_SHADED.on ? 1 : 0;
    uILit.value = TREE_SHADED.lit[i];
    if (typeof TREE_LEAF !== 'undefined' && TREE_LEAF.shadeK) TREE_LEAF.shadeK(TREE_SHADED.k[i]);
    return TREE_SHADED.on;
  };
  // waterDrawY(x, z): the y of the water surface DRAWN here - a lake's quad, else the sea plane (0, every tier:
  // G1563), else null. The physics' waterH is its own model (a procedural lake can sit 0.6 m
  // over the DEM lake the renderer draws); anything that must agree with the PICTURE reads this.
  function waterDrawY(x, z) {
    for (let i = 0; i < lakeQuads.length; i++) { const q = lakeQuads[i]; if (x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1) return q.y; }
    const h = world.waterH ? world.waterH(x, z) : NaN;
    if (Number.isFinite(h) && Math.abs(h) < 3) return seaPlaneY;   // the sea's plane
    return null;
  }
  // overWaterDraw(x, z): is this spot over the DRAWN water itself? waterDrawY answers for a lake's whole box (its bounding rectangle): right
  // for the mirror's plane, wrong as "over the water" - the big lake's box on Jolene is 4.8 x 3.2 km, with The Pass's strip in it on dry land
  // 175 m higher. The drawn lakes' own field (+ inside), one 10 m texel of margin; the sea as waterDrawY says it
  function overWaterDraw(x, z) {
    const y = waterDrawY(x, z); if (y === null || !Number.isFinite(y)) return false;
    for (let i = 0; i < lakeQuads.length; i++) { const q = lakeQuads[i]; if (x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1) { const sd = drawnLakeSD(x, z); return sd < -1e8 ? true : sd > -10; } }   // (no field: the box, as before)
    return true;
  }
  // WS-731 THE MIRROR'S LEVEL WITHIN REACH (A0 28 Dec): waterDrawY answers a lake's whole BOX, the first box that holds the spot, and else the sea's plane
  // wherever the physics' water is within 3 m of 0 - so the chase eye just outside HOME's pond handed the mirror the sea (0) with the aeroplane afloat on
  // the pond (28.65), and the user's spot by the 306 m lake sat in another lake's box (93.74): the reflection depended on where the flight came from.
  // waterLevelFor(eye, CG, reach): (1) the water the aeroplane is ON (a lake's drawn water, a 10 m texel of margin; the sea where the ground is under it),
  // (2) a lake within reach of the eye's spot, (3) of the aeroplane's, (4) the sea under the eye, (5) under the aeroplane; else null (the mirror keeps its
  // plane, G2830). A lake counts only inside its box AND within reach of the drawn lakes' field (8 bits, 4 m a step: to ~500 m); of the boxes that hold the
  // spot the level nearest the ground there, never one more than 80 m off it (the field is every lake's: the box and the ground say whose)
  function lakeNearY(x, z, reach) {
    const T = world.terrainH ? world.terrainH(x, z) : NaN; let best = null, bd = 80;
    for (let i = 0; i < lakeQuads.length; i++) { const q = lakeQuads[i]; if (!(x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1)) continue;
      const sd = drawnLakeSD(x, z); if (!(sd < -1e8 || sd > -reach)) continue;
      const d = Number.isFinite(T) ? Math.abs(T - q.y) : 0; if (d < bd || (best === null && d <= bd)) { bd = d; best = q.y; } }
    return best;
  }
  const seaAt = (x, z) => { const h = world.waterH ? world.waterH(x, z) : NaN; return Number.isFinite(h) && Math.abs(h) < 3 ? seaPlaneY : null; };
  function waterLevelFor(ex, ez, cx, cz, reach) {
    let y = lakeNearY(cx, cz, 10); if (y !== null) return y;
    if (seaAt(cx, cz) !== null && !(world.terrainH && world.terrainH(cx, cz) > seaPlaneY + 0.5)) return seaPlaneY;
    y = lakeNearY(ex, ez, reach); if (y !== null) return y;
    y = lakeNearY(cx, cz, reach); if (y !== null) return y;
    y = seaAt(ex, ez); return y !== null ? y : seaAt(cx, cz);
  }
  // G680: the callbacks held while the build was in slices (only a sliced build holds any: a synchronous one runs no
  // .then before it returns), each in a task of its own after the last slice - the cover ring's make, a rock job
  BUILT.done = true;
  if (BUILT.q.length) { const q = BUILT.q.splice(0); const next = () => { const f = q.shift(); if (!f) return; let r = null; try { r = f(); } catch (e) { console.warn('world: after the build', e); BUILT.errs.push(String((e && e.message) || e).slice(0, 200)); }
      const on = () => { if (q.length) setTimeout(next, 0); };
      if (r && typeof r.then === 'function') { const clear = () => { BUILT.wait = null; }; BUILT.wait = r.then(clear, clear); BUILT.wait.then(on); } else on(); };   // (PERF-WORLDBUILD, 24 Nov: a callback that hands back a promise is waited for - the trees' early upload before the replant)
    setTimeout(next, 0); }
  return { worldUpdate, vis: VIS, sunw: SUNW,   // (G1080: the SHADOW-EYES A/B's handle)
    afterBuildErrs: () => BUILT.errs.slice(),   // WS-152: the held callbacks' throws (GATE COVERBOOT: none)
    // F1: the TRUE visibility - what the eye can see through the mist we actually drew, as
    // against `day.visibilityKm`, which is what the day was AUTHORED with. The climate chantier
    // asked for this so the WEATHER panel and the pilot's briefing can quote the real one.
    visM: () => VIS.visM, SUN, SUN_SKY, KEY_SKY, relight: () => { dayVer = -1; }, sun, hemi, minimap: miniCanvas, minimapBox, setWindVis,
    // WS-138: the runway kit (rwy_kit.js) - every sock (its strip, its pole, near or a far slot) and the pools' counts (GATE STRIPINC, the digest)
    rwyKit: { aids: () => { const o = []; for (const [id, L] of KSTAT.aids) for (const q of L) o.push(Object.assign({ strip: id }, q)); return o; },
      kitOf: id => { const a = world.aerodromes.find(q => q.id === id); return a ? runwayKitOf(a) : null; },
      night: () => { const o = []; for (const [id, L] of KSTAT.night) for (const q of L) o.push(Object.assign({ strip: id }, q)); return o; }, beacons: () => [...KSTAT.beacon.entries()],
      kitStats: () => Object.assign({ parts: KSTAT.parts.size, near: [...KSTAT.near], meshN: !!KSTAT.meshN, meshF: !!KSTAT.meshF, aidsLevel: KSTAT.U.lvl.value, aidsShown: !!(KSTAT.aidsPts && KSTAT.aidsPts.visible) }, KSTAT.stats),
      socks: () => socks.map(s => ({ key: s.key, strip: s.stripId || null, pole: s.pole.slice(), foot: s.foot.slice(), far: !!s.far, yaw: s.st.yaw, V: s.st.V })),
      stats: () => { const P = sockKit ? [sockKit.mastNear, sockKit.mastFar, sockKit.fabNear, sockKit.fabFar] : []; return Object.assign({}, KSOCK, { wind: KSOCK.wind.slice(), pools: P.map(q => Object.assign({ name: q.mesh.name, drawn: q.mesh.visible }, q.stats())) }); } }, get envMap() { return envMap; }, get skyDome() { return worldSky; }, exposureNow: () => LE.ex, waterDrawY, overWaterDraw, waterLevelFor, probe, rig: worldRig, ground: groundApi, envAlbedo, treeShadowed, scene, camera, far: FAR, cover: COVER, premises: premisesR, refreshGround, repaintStrips: (box) => repaintStrips(box), townGeoFinish: () => { if (typeof window !== 'undefined' && window.__tarrPace && window.__tarrPace.flush) window.__tarrPace.flush(); return geoStep(0, true); }   /* (WS-866: the town needed now - the paced page draws go at once) */, townGuard: () => { const G = geoGuardNew(); return Object.assign((d, t) => geoGuard(G, d, t), { state: G }); }, townGuardLive: () => GEOG && Object.assign({}, GEOG), get farLod() { return farLod; },   // (G2063: the far tier's cut and patch cache, for a rig)
    // THE ROLL-OUT SCREEN'S HANDLES (LOADING S3): the ring grown under the
    // overlay, and the payload's settle to wait on (a rejected settle = cones)
    prewarm: (cg, o) => fillApi ? fillApi.prewarm(cg, o) : { phase: 'done', done: true, trees: 'fallback' },
    ringReady: (cg, reach, loose) => fillApi ? fillApi.ringReady(cg, reach, loose) : true,   // (B9: the reach passed through - it was dropped here)
    ringStat: () => fillApi ? fillApi.ringStat() : null,
    // PERF-WORLDBUILD (22 Nov): WHAT EACH STREAMER STILL OWES, COUNTED BY THE STREAMER ITSELF (the settle gate's ledger, app.js
    // worldAtRest - a report: the gate's own rule is unchanged). 0 = that streamer is at rest. prem: the premises' entries
    // within the stream's reach; geo: the town's patch and roads owed; fill: the forest's queue, the whole ring (R_ACT, ~9 km);
    // fillNear: 1 while the forest within `reach` of cg (the 'ring' step's own test) does not stand; cover / grass / lawn /
    // rocks: each ring's cells queued + blocks to rebuild; rockRing: its chunks queued + in flight in its worker; cards: the
    // stand-in cards' chunks to make; hlod / hit / life: the premises' far-town cells to merge, its obstacles to register,
    // its life's stand. geo is the town's geometry waiting for the eye to near it (G2063): a state, not work the gate owes
    settleStat: (cg, reach) => {
      const q = r => { if (!r || !r.stat) return 0; let s = null; try { s = r.stat(); } catch (e) { return 0; } return (s.queued || 0) + (s.dirty || 0) + (s.inflight || 0); };
      const rs = fillApi ? fillApi.ringStat() : null;
      return { prem: premisesR && premisesR.streamState ? (premisesR.streamState.near || 0) : 0,
        geo: premisesR && premisesR.geoPending && premisesR.geoPending() ? 1 : 0,
        fill: rs ? (rs.queued || 0) + (rs.busy && !rs.queued ? 1 : 0) : 0,
        fillNear: fillApi && cg && !fillApi.ringReady(cg, reach, true) ? 1 : 0,
        cover: q(coverRing), grass: q(grassField), lawn: q(lawnField), rocks: q(rockLayer), rockRing: q(rockRing), cards: q(standCards),
        lod: (() => { const T = typeof window !== 'undefined' ? window.TREE_LOD : null; return T && T.walk && T.walk().open ? 1 : 0; })(),   // (WS-635 (a): the trees' walk cut at a slice's end, still open)
        stripsFar: STRIPW.late.size,   // (NEAR FIRST: the strips standing coarse, their refined form still to land - never the gate's to wait for)
        ...(premisesR && premisesR.owed ? premisesR.owed() : {}) };
    },
    // REVEAL-HITCH (19 Oct): the grass field's and the cover ring's cells round each eye [x, y, z, rad], planted now (cover_ring
    // plantNear; rad in metres, or 'reach': the ring's whole) - app.js hands it the reveal's eyes. `ms` for the call; { built, done }
    coverPlant: (eyes, ms) => {
      const t0 = performance.now(); let built = 0;
      const TF = typeof window !== 'undefined' ? window.TREE_FILL : null;   // (the fill block's handle on its rings - this object's own closure does not reach them)
      // the GRASS FIELD only (L20d's strict gate: a first-ring cell - 32 m, its shrubs, rocks and debris - inside a 6 ms slice was a
      // 490 ms task on the Cub's round trip 2; the reveal frame's own cost was the field's cell - the first ring was planted by then)
      const rings = [TF && TF.grass ? TF.grass() : null, TF && TF.lawn ? TF.lawn() : null];   // (GRASS-CARDS: the lawn's cells too)
      for (const e of eyes || []) for (const R of rings) {
        if (!R || !R.plantNear) continue;
        const left = ms - (performance.now() - t0); if (left <= 0) return { built, done: false };
        const g = R.get(), rad = e[3] === 'reach' ? g.reach + g.cell : (+e[3] || 10);   // (an eye's own radius; 'reach': the ring's whole)
        const r = R.plantNear(e[0], e[1], e[2], rad, left); built += r.built; if (!r.done) return { built, done: false };
      }
      return { built, done: true, ms: Math.round(performance.now() - t0) };
    },
    // WS-909: the grass rings' ground store asked round the stand behind the loading bar (cover_ring groundWarm) - one stepper over the
    // grass field and the lawn, null with the store off (?groundstore=0); step(ms) -> done; its tally in .stat()
    groundWarm: (x, z, o) => { const TF = typeof window !== 'undefined' ? window.TREE_FILL : null;
      const L = [TF && TF.grass ? TF.grass() : null, TF && TF.lawn ? TF.lawn() : null].map(R => R && R.groundWarm && R.get().on && !R.get().off ? R.groundWarm(x, z, o) : null).filter(Boolean);
      if (!L.length) return null; let k = 0; const cap = (o && o.ms) || 2000, spent = () => L.reduce((t, w) => t + w.ms, 0);   // (one budget for both rings)
      return { step: ms => { const t0 = performance.now(); while (k < L.length && spent() < cap) { const left = Math.min(ms - (performance.now() - t0), cap - spent()); if (left <= 0) return false; if (L[k].step(left)) k++; else return false; } return true; },
        stat: () => L.map(w => ({ cells: w.cells, asked: w.asked, left: w.left, ms: w.ms, probeMs: w.probeMs, rad: w.rad, cap: w.cap })) }; },
    treeState: () => fillApi ? fillApi.treeState() : 'fallback',
    rungWarm: () => fillApi && fillApi.rungWarm ? fillApi.rungWarm() : null,   // G730: the parked rungs' stand-ins (app.js rungPrelink)
    treeSettled: () => (treeSettleOf ? treeSettleOf() : Promise.resolve()).catch(() => null),
    // the editor opened over a world made without a premises: the renderer stood now, game mode, on an empty record
    // G1340 THE LAMPS' COUNT: setLampsPrep(fn) - fn(want) -> a promise, the lit programs for the pool armed (want) or not;
    // lampsWant() - the count the day asks for now; lampsArm(on) - the pool armed now (the roll-out's compile, before it keys)
    setLampsPrep: fn => { lampsPrep = fn || null; if (premisesR && premisesR.lamps) premisesR.lamps.prep = lampsPrep; },
    lampsWant: () => !!(premisesR && premisesR.lamps && world.day && premisesR.lamps.want(lampsOn(world.day))),
    lampsArm: on => !!(premisesR && premisesR.lamps && premisesR.lamps.arm(on)),
    get premises() { return premisesR; },                          // G449: the F8 dial's handle (village lamps: .lamps.gain, .stats.litNow)
    // G591: the roll-out's share of the premises, round the aircraft, in slices (app.js 'town' step)
    premisesPrewarm: (cg, o) => (premisesR && premisesR.prewarm && premisesR.stats.queued ? premisesR.prewarm(cg[0], cg[2], (o && o.reach) || PREM_BOOT, (o && o.budgetMs) || 40) : { done: true, built: 0, near: 0, queued: premisesR ? premisesR.stats.queued : 0 }),
    premisesStart() { if (premisesR || !world.premises || !window.RENDER_PREMISES) return premisesR;
      premisesR = window.RENDER_PREMISES.make(THREE, scene, world, world.premises.rec || null, { game: true, pool: premisesTreePool, editing: () => !!(window.PREMISES_HOST_OPEN), shedDims: () => shedDims,
        ...patchGrounds(),
        site: { siteRunway, sitePattern, sitePatternIssues, patternPath }, eye: () => camera.position, renderer: premRenderer, camera: premCamera, target: premTarget, tierU: TIER_U.patch,
        focalPx: () => ((renderer && renderer.domElement && renderer.domElement.height) || 1080) / (2 * Math.tan((camera.fov || 46) * Math.PI / 360)) });
      return premisesR; },
           setShedDims: d => setShedDims(d),
           setPlayerSheds: list => playerSheds(list), playerSheds: () => playerShedsNow(),   // G2310 PREM-S3
           shell: o => shellDial(o),   // G600: { merge, castMin } -> the shed re-stood, its mesh count
           treeLod: { near: uNear, cam: uCam, lit: uILit }, renderer,
           treeAtlases,   // the impostor sheets by subject, readable (tools/imp_audit.js)
           treeSideSheet: o => treeSideSheet(o),   // HANGAR-OUTDOORS: one side view a species, for the room's tree cards
           // the world's own light panel — the same shape the shed exposes, so
           // one piece of UI can drive either room
           lightSwitches: worldSwitch ? worldSwitch.list() : [],
           lightOn: k => worldSwitch ? worldSwitch.on(k) : true,
           setLight: (k, v) => { if (!worldSwitch) return null;
             const r = worldSwitch.set(k, v); applyWorldLights(); return r; },
           setLights: pick => { if (!worldSwitch) return null;
             worldSwitch.list().forEach(l => worldSwitch.set(l.key, pick(l.key)));
             applyWorldLights();
             return worldSwitch.list().filter(l => worldSwitch.on(l.key)).map(l => l.key); },
           claimed: () => new Set([sun, hemi,
             worldSky && worldSky.material].filter(Boolean)) };
}
