// flight_recorder.js - THE FLIGHT RECORDER AND THE FPS METER (G620, the Jolene playtest plan, batch A)
//
// The user plays; this writes down every frame, so a stutter can be read off a file instead of a memory.
// Always on, from the first script to the last frame:
//   - A RING of frames (65 536, ~18 min at 60 fps, ~36 at 30) in preallocated typed arrays - the frame's
//     path allocates NOTHING: one row of numbers a rendered frame, written in place.
//     A row: the wall interval since the last rendered frame (rAF's own clock, a freeze counts), the loop's
//     own work, the solver steps owed and taken, the loop's CPU split (the pilot's script, the solver, the
//     world's update and within it the premises' stream step, the cover ring and the forest's fill, the
//     scene's posing, the HUD, the water's mirror, the render submit, the shadow passes, the shader links,
//     the rest), the GPU time of the frame (EXT_disjoint_timer_query_webgl2, when the browser has it and no
//     other module's timer is running), the draw calls and triangles (renderer.info, every render of the
//     frame summed), where the aeroplane is (position, height above the ground, speed, climb), the
//     autopilot's phase, the camera, the frame cap, the JS heap - and (G3322, format v2) the flight itself: the
//     nose's heading, pitch, bank, sideslip, the airspeed, the controls (aileron, elevator, rudder, throttle, brake,
//     differential brake, flap), the pilot's profile and the wind at the aeroplane; G3415 the town meter (the town's ticks'
//     ms, the items they visited, the KB they allocated). 52 columns of 4 bytes: the ring is 13.6 MB (v1's 34: 8.9 MB).
//   - EVENTS beside the rows: long tasks (PerformanceObserver 'longtask', and 'long-animation-frame' with the
//     scripts it names where Chrome has it), shader links and the time the driver held the page for them,
//     the premises built by the stream, the graphics settings changed, the frame cap's switches, the boot's
//     states (the loading screens; `reveal` = the roll-out screen gone), heap drops (GC-ish), page errors,
//     the page hidden/shown, and the player's own MARKS (a click on the meter).
//   - A HEADER: the build, the browser, the GPU (WEBGL_debug_renderer_info), the screen, the canvas, the
//     DPR, the graphics settings, the aeroplane, and the recorder's own cost as measured on this machine; G3322: the
//     flight (route, pilot, day and wind, damage, the build's name and spec hash - also an event 'flight' at each
//     flight's start, and 'wind' when the day's wind changes) and the build's spec itself (tools/log_replay.js).
//   - SAVED to IndexedDB as it goes (a chunk of 1 024 frames when it fills, the partial chunk every 5 s and
//     on pagehide), so a page that froze or was killed still has its log at the next load; the GRAPHICS
//     flyout's `flight log` row downloads this session or the one before as JSON (tools/analyze_log.js reads
//     it). Four sessions are kept.
//
// THE HOOKS. app.js calls begin(ts, pace) once a rendered frame, lap(slot) at the loop's section
// boundaries, push(slot)/pop() round the pilot's script and each solver step, and end(rendered, cg) at the
// bottom; render_world.js pushes/pops round the premises' step, the cover ring and the fill. The timing is
// all performance.now() differences: a lap gives the time since the previous lap to its slot, minus what
// nested pushes (and the renderer wrappers: the shadow map's render, the shader links) took, so the split
// sums to the frame's work exactly. NOTHING HERE CHANGES WHAT THE FRAME DOES: the wrappers call through with
// the same arguments and return the same value; a timer query is begun only when nobody else's is open,
// and yields (ends itself first) the moment another module begins one. `?rec=0` (or localStorage
// flydiy.rec.off = '1') leaves the page unhooked - the A/B for the recorder's own cost.
//
// THE FPS METER (the graphics flyout's `fps meter` row; off by default, remembered in flydiy.rec): the
// rendered frames' rate over the last 2 s, the frame interval's median / p90 / max there, the frame cap
// (auto 60 / 30), the solver steps of the last frame, the CPU work and the GPU time, and a sparkline of the
// last 120 frames (16.7 and 33.3 ms lines; a frame over 100 ms is red to the top). A freeze COUNTS. The meter takes
// no clicks except its yellow dot, which MARKS the moment in the log.
(function () {
  'use strict';
  const W = (typeof window !== 'undefined') ? window : null;
  if (!W) return;
  const perf = (typeof performance !== 'undefined' && performance.now) ? performance : { now: () => Date.now(), timeOrigin: Date.now() };
  const now = () => perf.now();
  const q = (W.location && W.location.search) || '';
  let OFF = /[?&]rec=0/.test(q), NOGPU = /[?&]recgpu=0/.test(q);
  const PASSQ = /[?&]recgpu=pass(?::(\d+))?(?:&|$)/.exec(q) || (/[?&]absweep=(garage|strip|lake)\b/.test(q) && !/[?&]recgpu=/.test(q) ? ['recgpu=pass', null] : null);   // (AB-SWEEP: a sweep times its passes - one switch on the user's machines)   // PERF-TRACE 9: the GPU's time by pass, one frame in N (4) - see THE GPU'S TIME BY PASS
  // AB-SWEEP (PERF-LEAD 14 Dec, after Codex's studies): ?absweep=garage|strip|lake loads the paired A/B sweep (src/viewer/ab_sweep.js,
  // on demand: never in the page's own list) - it marks its segments in this log ('absweep' events). Nothing without the switch.
  if (/[?&]absweep=(garage|strip|lake)\b/.test(q) && W.document && W.addEventListener) {
    const absw = () => { const s = W.document.createElement('script'); s.src = (typeof W.FLYDIY_ASSET_BASE === 'string' ? W.FLYDIY_ASSET_BASE : '') + 'src/viewer/ab_sweep.js?t=' + Date.now(); (W.document.body || W.document.head).appendChild(s); };
    if (W.document.readyState === 'complete') absw(); else W.addEventListener('load', absw);
  }
  try { if (W.localStorage && W.localStorage.getItem('flydiy.rec.off') === '1') OFF = true; } catch (e) {}
  try { if (W.localStorage && W.localStorage.getItem('flydiy.rec.gpu') === '0') NOGPU = true; } catch (e) {}   // (the GPU timer alone off)

  // ---- the row --------------------------------------------------------------------------------------------
  // the CPU slots (ms): a lap or a push names one; `other` takes the loop's remaining sections
  const SLOTS = ['script', 'solver', 'world', 'prem', 'cover', 'fill', 'scene', 'hud', 'mirror', 'render', 'shadow', 'shader', 'other'];
  const S = {}; SLOTS.forEach((k, i) => { S[k] = i; });
  const NS = SLOTS.length;
  // the columns of a row (the frame's time `t`, ms on performance.now()'s clock, is its own Float64 column)
  const COVL = /[?&]covlayers=1(?:&|$)/.test(q);   // COVER-LAYERS: the cover slot's five updates as columns (below)
  const COLS = ['dt', 'work', 'owed', 'taken'].concat(SLOTS).concat(
    ['gpu', 'calls', 'tris', 'x', 'y', 'z', 'agl', 'spd', 'vs', 'phase', 'cam', 'flags', 'cap', 'heap',
     // G820 (C1c): THE PHYSICS WORKER'S (?simw): its step's cost (ms, eased), its dilation (sim s over wall s, the last
     // second) and the steps the picture moved on this frame - NaN when the flight is the page's own (inline)
     'wms', 'wdil', 'wran',
     // G3322 (FLIGHTREC-DETAIL, the user: "I greenlight more detail in the logging"): THE FLIGHT ITSELF, NOT ONLY ITS
     // FRAMES. The user's 18 Oct log (the pilot veering at lift-off, three times over) had where the aeroplane was and
     // how fast, and nothing of WHY: no heading, no bank, no hands on the controls, no wind. So, a frame, as the page
     // already holds them (sim.out and sim.ctl - under the physics worker the snapshot's own copy, sim_link.js mirrors
     // both every frame; nothing new crosses the thread): the nose's heading (deg, grid: 0 = north = -z, 90 = east =
     // +x), the pitch and the bank (deg; bank > 0 = right wing down), the sideslip (deg; > 0 = the air from the right),
     // the indicated (equivalent) airspeed (m/s), the controls as the solver flies them (ail > 0 roll right, elev > 0
     // nose up, rud > 0 nose LEFT - 39b_servos' signs -, thr 0..1, brake 0..1, brd the differential brake, flap), the
     // pilot's profile (a code, as the phase: header.codes.pilot), and the wind at the aeroplane (m/s and the grid
     // bearing it blows FROM; the gusts in it). The header's `units` says so too. NaN in the shed / with no flight.
     'hdg', 'pitch', 'bank', 'beta', 'ias', 'ail', 'elev', 'rud', 'thr', 'brake', 'brd', 'flap', 'pilot', 'wspd', 'wdir',
     // G3415 (CITY-B, THE TOWN METER; the user, 18 Oct: "even when the town is only a few boxes, it impacts frame evenness like
     // crazy"): every town-owned tick of the frame summed - the premises' stream step, the town's patch and roads, the lots'
     // near cut, the premises' tick (the detail cut, the far town, the kit, the life, the trams, the traffic, the herds) -
     // ms, OVERLAPPING the slots above (it is the town's share of world / prem, not a slot of its own); the items those ticks
     // visited (the near ring's houses, cells, cars); and the bytes they allocated (KB, ?townalloc=1 only - Chrome's heap
     // counter round the town's calls, run with --enable-precise-memory-info; NaN otherwise)
     'town', 'townN', 'townKB'].concat(COVL ? [
     // COVER-LAYERS (A0 31 Dec: the `cover` slot's median 5.4 ms in the take-off run at home, p95 9.1 - which layer, planting or
     // upkeep?), ?covlayers=1 only (off: the row as before, players' logs do not grow): the five updates inside the `cover` slot,
     // ms this frame (cover(k, ms, plant, block, sg, fine), 0 when one did not run) - for the four cover-ring layers their whole
     // update, the planting in it, the block rebuilds in it (whole - plant - block = the layer's upkeep: the want list, the fade,
     // the cull) and the world's answers read for its cells (s: the sub-grids made, inside the planting); C the cover (sticks,
     // bushes, flowers, ferns), G the grass field, L the lawn, K the ring's stones; cvGf the grass field's 1 m lattice beside the
     // paving (inside cvGs: WS-909's question); R the rock ring (rock_ring.js), whole only
     'cvC', 'cvCp', 'cvCb', 'cvCs', 'cvG', 'cvGp', 'cvGb', 'cvGs', 'cvL', 'cvLp', 'cvLb', 'cvLs', 'cvK', 'cvKp', 'cvKb', 'cvKs', 'cvGf', 'cvR'] : []));
  // G3322: what the flight's columns are in (a log reads itself; tools/analyze_log.js prints from it)
  const UNITS = { hdg: 'deg, grid (0 = north = -z, 90 = east = +x), the nose', pitch: 'deg, nose up +', bank: 'deg, right wing down +',
    beta: 'deg, sideslip (the air from the right +)', ias: 'm/s, equivalent airspeed (out.Veas)', ail: 'ctl.da, roll right +', elev: 'ctl.de, nose up +',
    rud: 'ctl.dr, nose LEFT +', thr: 'ctl.thr 0..1', brake: 'ctl.brake 0..1', brd: 'ctl.brakeD, the differential brake', flap: 'ctl.flap',
    pilot: 'code: header.codes.pilot (the pilot profile, 43 ap.profile)', wspd: 'm/s, the wind at the aeroplane (gusts in)', wdir: 'deg, grid, the wind FROM',
    town: 'ms, the town\'s ticks this frame (G3415; inside world / prem)', townN: 'items the town\'s ticks visited', townKB: 'KB the town\'s ticks allocated (?townalloc=1; NaN otherwise)' };
  if (COVL) for (const [k, n] of [['C', 'cover (sticks, bushes, flowers)'], ['G', 'grass field'], ['L', 'lawn'], ['K', 'stones']]) {   // COVER-LAYERS
    UNITS['cv' + k] = 'ms, the cover ring\'s ' + n + ' layer, its whole update this frame (inside cover)';
    UNITS['cv' + k + 'p'] = 'ms, of which planting'; UNITS['cv' + k + 'b'] = 'ms, of which block rebuilds'; UNITS['cv' + k + 's'] = 'ms, of which the sub-grids made (the world\'s answers, inside the planting)'; }
  if (COVL) UNITS.cvGf = 'ms, the grass field\'s 1 m lattice beside the paving (inside cvGs)';
  if (COVL) UNITS.cvR = 'ms, the rock ring\'s update this frame (rock_ring.js; inside cover)';
  const C = {}; COLS.forEach((k, i) => { C[k] = i; });
  const NC = COLS.length, C_SLOT0 = C.script;
  // flags: what the frame was
  const F = { garage: 1, running: 2, held: 4, manual: 8, away: 16, freeze: 32, boot: 64, gpuForeign: 128, noRender: 256, fewDraws: 512, notShown: 1024 };
  // notShown (PERF-LEAD, 23 Nov, with the user watching a crash): the frame was rendered into its target and NOT presented -
  // the draw guard held a draw, so the resolve was skipped (aa_resolve.js: 'held') and the screen kept its last picture, or
  // the page's colour. Its dt is a frame's; the PICTURE'S age is the run of such frames: the log's worst frame read 233 ms
  // while the screen stood still for 4 to 9 s. app.js says so with FLIGHT_REC.notShown() before the frame's end.
  // PERF-TRACE 7 (the user's row 14: "no sky blue screen (failed render frame)" at a crash): fewDraws - a frame of the
  // WORLD (not the garage, not under a loading screen) that rendered and whose renders summed to under FEW_DRAWS draw
  // calls: the sky and the post passes without the scene. The world draws hundreds; the header says the bar.
  const FEW_DRAWS = 60;
  const FREEZE_MS = 250;              // PACE's own line for a stall (app.js): a frame this long is a freeze, kept and flagged

  // Requested storage, in bytes. Drivers may add padding, private copies and swap-chain storage.
  function trackMemory(gl, renderer) {
    const live = new Map(), textures = new Map(), buffers = new Map(), elements = new Map();
    const arrays = new WeakMap();
    const totals = { textures: 0, buffers: 0, targets: 0 };
    // ?recmem=1 (the user, 19 Dec, on the 3 GB card: "can we get laptop or retro to operate on less than 3 GB?"): the whole account, each
    // piece with who asked for it (the call stack at its birth), on window.GPU_MEM() - the log's own rows keep the 20 largest. Off: nothing is added
    const WHOMADE = /[?&]recmem=1(?:&|$)/.test((W.location && W.location.search) || '');
    if (WHOMADE) Error.stackTraceLimit = 48;
    if (WHOMADE) W.GPU_MEM = () => [...live.values()].filter(r => r.bytes).map(r => { let f; for (const l of r.levels.values()) if (!f || l.n < f.n) f = l;
      return { kind: r.kind, bytes: r.bytes, w: f && f.w, h: f && f.h, d: f && f.d, f: f && f.f ? '0x' + f.f.toString(16) : '', owner: r.owner, by: r.by }; });
    let unit = 0x84C0, vao = null, rb = null, peak = 0;
    const cube = 0x8513, array2D = 0x8C1A, element = 0x8893;
    const sized = new Map();
    const sizes = {
      1: [0x8229, 0x8F94, 0x8231, 0x8232, 0x8D48],
      2: [0x822B, 0x8F95, 0x8237, 0x8238, 0x822D, 0x8233, 0x8234, 0x8056, 0x8057, 0x8D62, 0x81A5],
      3: [0x8051, 0x8C41, 0x8F96, 0x8D8F, 0x8D7D, 0x81A6],
      4: [0x8058, 0x8C43, 0x8F97, 0x8D8E, 0x8D7C, 0x822F, 0x8239, 0x823A, 0x822E, 0x8235, 0x8236, 0x8059, 0x906F, 0x8C3A, 0x8C3D, 0x88F0, 0x8CAC, 0x84F9],
      6: [0x881B, 0x8D89, 0x8D77],
      8: [0x881A, 0x8D88, 0x8D76, 0x8230, 0x823B, 0x823C, 0x8CAD],
      12: [0x8815, 0x8D83, 0x8D71],
      16: [0x8814, 0x8D82, 0x8D70],
    };
    for (const bytes in sizes) for (const f of sizes[bytes]) sized.set(f, Number(bytes));
    const blocks = new Map();
    for (const f of [0x83F0, 0x83F1, 0x8C4C, 0x8C4D, 0x8D64, 0x9270, 0x9271, 0x9274, 0x9275, 0x9276, 0x9277, 0x8DBB, 0x8DBC]) blocks.set(f, [4, 4, 8]);
    for (const f of [0x83F2, 0x83F3, 0x8C4E, 0x8C4F, 0x9272, 0x9273, 0x9278, 0x9279, 0x8DBD, 0x8DBE, 0x8E8C, 0x8E8D, 0x8E8E, 0x8E8F]) blocks.set(f, [4, 4, 16]);
    [[4,4],[5,4],[5,5],[6,5],[6,6],[8,5],[8,6],[8,8],[10,5],[10,6],[10,8],[10,10],[12,10],[12,12]].forEach(([w,h], i) => {
      blocks.set(0x93B0 + i, [w, h, 16]); blocks.set(0x93D0 + i, [w, h, 16]);
    });
    function storageBytes(f, w, h, d, type) {
      const block = blocks.get(f);
      if (block) return Math.ceil(w / block[0]) * Math.ceil(h / block[1]) * d * block[2];
      if (f >= 0x8C00 && f <= 0x8C03) {
        const two = f % 2; return Math.max(w, two ? 16 : 8) * Math.max(h, 8) * d * (two ? 2 : 4) / 8;
      }
      const channels = { 6403: 1, 6406: 1, 6409: 1, 6402: 1, 6410: 2, 33319: 2, 6407: 3, 6408: 4, 36244: 1, 33320: 2, 36248: 3, 36249: 4 };
      const scalar = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5124: 4, 5125: 4, 5126: 4, 5131: 2, 36193: 2 };
      const packed = { 32819: 2, 32820: 2, 33635: 2, 33640: 4, 34042: 4, 35899: 4, 35902: 4, 36269: 8 };
      const bpp = sized.get(f) || packed[type] || channels[f] * (type == null ? 1 : scalar[type]);
      return bpp ? w * h * d * bpp : null;
    }
    function amount(data, offset = 0, length) {
      if (typeof data === 'number') return data;
      if (!data) return 0;
      const bpe = data.BYTES_PER_ELEMENT || 1;
      return length ? length * bpe : Math.max(0, data.byteLength - offset * bpe);
    }
    function wrap(name, after) {
      const call = gl[name];
      if (typeof call !== 'function') return;
      gl[name] = function () {
        const result = call.apply(this, arguments);
        try { after(arguments, result); } catch (e) {}
        return result;
      };
    }
    function record(key, kind) {
      if (!key) return null;
      let r = live.get(key);
      if (!r) { r = { kind, bytes: 0, owner: 'unowned', levels: new Map() }; live.set(key, r);
        if (WHOMADE) r.by = (new Error().stack || '').split('\n').slice(3, 40).map(l => (/at (?:async )?([\w$.<> ]+)/.exec(l) || [0, '?'])[1].trim()).join(' < '); }
      return r;
    }
    function resize(r, bytes) {
      totals[r.kind] += bytes - r.bytes;
      r.bytes = bytes;
      peak = Math.max(peak, totals.textures + totals.buffers + totals.targets);
    }
    function drop(key) {
      const r = live.get(key);
      if (r) { resize(r, 0); live.delete(key); }
    }
    function level(r, face, n, w, h, d, f, type, bytes) {
      const key = face + ':' + n, old = r.levels.get(key);
      r.levels.set(key, { face, n, w, h, d, f, type, bytes });
      resize(r, r.bytes + (bytes || 0) - (old ? old.bytes || 0 : 0));
    }
    const binding = t => unit * 65536 + (t >= 0x8515 && t <= 0x851A ? cube : t);
    const tex = t => record(textures.get(binding(t)), 'textures');
    const buf = t => t === element ? elements.get(vao) : buffers.get(t);
    function image(a, dim, compressed, copy) {
      const [t, n, f] = a, r = tex(t);
      if (!r) return;
      const source = dim === 2 && !compressed && !copy && a.length === 6 ? a[5] : null;
      const w = copy ? a[5] : source ? (source.videoWidth || source.naturalWidth || source.width) : a[3];
      const h = copy ? a[6] : source ? (source.videoHeight || source.naturalHeight || source.height) : a[4];
      const d = dim === 3 ? a[5] : 1;
      const type = compressed || copy ? undefined : source ? a[4] : a[dim === 3 ? 8 : 7];
      const dataIndex = dim === 3 ? 7 : 6;
      const bytes = compressed ? amount(a[dataIndex], a[dataIndex + 1], a[dataIndex + 2]) : storageBytes(f, w, h, d, type);
      level(r, t, n, w, h, d, f, type, bytes);
    }
    function mipChain(r, first, count, sameDepth, face = first.face) {
      let { w, h, d } = first;
      for (let n = first.n + 1; n < first.n + count; n++) {
        w = Math.max(1, Math.floor(w / 2)); h = Math.max(1, Math.floor(h / 2));
        if (!sameDepth) d = Math.max(1, Math.floor(d / 2));
        level(r, face, n, w, h, d, first.f, first.type, storageBytes(first.f, w, h, d, first.type));
      }
    }
    function immutable(a, dim) {
      const [t, count, f, w, h] = a, r = tex(t), d = dim === 3 ? a[5] : 1;
      if (!r) return;
      r.immutable = true;
      const faces = t === cube ? [0x8515, 0x8516, 0x8517, 0x8518, 0x8519, 0x851A] : [t];
      for (const face of faces) {
        level(r, face, 0, w, h, d, f, undefined, storageBytes(f, w, h, d));
        mipChain(r, r.levels.get(face + ':0'), count, t === array2D);
      }
    }
    function target(key) {
      const r = record(key, 'textures');
      if (!r || r.kind === 'targets') return;
      totals.textures -= r.bytes; totals.targets += r.bytes; r.kind = 'targets';
    }
    wrap('createTexture', (a, key) => record(key, 'textures'));
    wrap('activeTexture', a => { unit = a[0]; });
    wrap('bindTexture', a => { textures.set(binding(a[0]), a[1]); });
    wrap('texImage2D', a => image(a, 2, false, false));
    wrap('texImage3D', a => image(a, 3, false, false));
    wrap('copyTexImage2D', a => image(a, 2, false, true));
    wrap('compressedTexImage2D', a => image(a, 2, true, false));
    wrap('compressedTexImage3D', a => image(a, 3, true, false));
    wrap('texStorage2D', a => immutable(a, 2));
    wrap('texStorage3D', a => immutable(a, 3));
    wrap('texParameteri', a => {
      if (a[1] !== 0x813C && a[1] !== 0x813D) return;
      const r = tex(a[0]);
      if (r) { if (a[1] === 0x813C) r.base = a[2]; else r.max = a[2]; }
    });
    wrap('generateMipmap', a => {
      const t = a[0], r = tex(t);
      if (!r || r.immutable) return;
      for (const l of r.levels.values()) {
        if (l.n !== (r.base || 0)) continue;
        const dim = Math.max(l.w, l.h, t === array2D ? 1 : l.d);
        const limit = r.max == null ? Infinity : r.max - l.n + 1;
        mipChain(r, l, Math.min(limit, 1 + Math.floor(Math.log2(dim))), t === array2D);
      }
    });
    wrap('deleteTexture', a => {
      drop(a[0]); for (const [k, v] of textures) if (v === a[0]) textures.delete(k);
    });
    wrap('createBuffer', (a, key) => record(key, 'buffers'));
    wrap('bindVertexArray', a => { vao = a[0]; });
    wrap('deleteVertexArray', a => { elements.delete(a[0]); if (vao === a[0]) vao = null; });
    wrap('bindBuffer', a => { if (a[0] === element) elements.set(vao, a[1]); else buffers.set(a[0], a[1]); });
    wrap('bufferData', a => {
      const r = record(buf(a[0]), 'buffers');
      if (!r) return;
      resize(r, amount(a[1], a[3], a[4]));
      if (a[1] && typeof a[1] === 'object') arrays.set(a[1], r);
    });
    wrap('deleteBuffer', a => {
      drop(a[0]);
      for (const [k, v] of buffers) if (v === a[0]) buffers.delete(k);
      for (const [k, v] of elements) if (v === a[0]) elements.delete(k);
    });
    wrap('createRenderbuffer', (a, key) => record(key, 'targets'));
    wrap('bindRenderbuffer', a => { rb = a[1]; });
    function renderbuffer(samples, f, w, h) {
      const r = record(rb, 'targets');
      if (r) level(r, 0, 0, w, h, 1, f, undefined, Math.max(1, samples) * storageBytes(f, w, h, 1));
    }
    wrap('renderbufferStorage', a => renderbuffer(1, a[1], a[2], a[3]));
    wrap('renderbufferStorageMultisample', a => renderbuffer(a[1], a[2], a[3], a[4]));
    wrap('deleteRenderbuffer', a => { drop(a[0]); if (rb === a[0]) rb = null; });
    wrap('framebufferTexture2D', a => target(a[3]));
    wrap('framebufferTextureLayer', a => target(a[2]));
    const props = renderer.properties;
    const own = (r, owner) => { if (r && r.owner === 'unowned') r.owner = owner; };
    const ownTex = (t, owner) => {
      if (props && t && t.isTexture) own(live.get(props.get(t).__webglTexture), owner);
    };
    function attributeDraw(geometry, material) {
      const ownersOf = W.PROGRAMS && W.PROGRAMS.ownersOf;
      const owner = ownersOf && material && ownersOf(material)[0];
      if (!owner) return;
      for (const key in material) ownTex(material[key], owner);
      for (const key in material.uniforms) {
        const value = material.uniforms[key].value;
        if (Array.isArray(value)) for (const t of value) ownTex(t, owner);
        else ownTex(value, owner);
      }
      const ownAttr = a => { if (a) own(arrays.get(a.isInterleavedBufferAttribute ? a.data.array : a.array), owner); };
      if (geometry) {
        ownAttr(geometry.index);
        for (const key in geometry.attributes) ownAttr(geometry.attributes[key]);
      }
    }
    function snapshot(reason) {
      const owners = new Map(), top = [], sizes = new Map();   // sizes: the render targets by size and format, however small ([how many, bytes, owner])
      let unknownLevels = 0;
      for (const r of live.values()) {
        for (const l of r.levels.values()) if (l.bytes == null) unknownLevels++;
        if (!r.bytes) continue;
        owners.set(r.owner, (owners.get(r.owner) || 0) + r.bytes);
        if (r.kind !== 'buffers') {
          let first;
          for (const l of r.levels.values()) if (!first || l.n < first.n) first = l;
          if (first && r.kind === 'targets') {
            const k = first.w + 'x' + first.h + (first.d > 1 ? 'x' + first.d : '') + ' 0x' + first.f.toString(16) + (r.levels.size > 1 ? ' mips' : ''), g = sizes.get(k) || [0, 0, r.owner];
            g[0]++; g[1] += r.bytes; if (g[2] === 'unowned') g[2] = r.owner; sizes.set(k, g);
          }
          if (first) top.push({ kind: r.kind, bytes: r.bytes, width: first.w, height: first.h, depth: first.d,
            format: '0x' + first.f.toString(16), owner: r.owner });
        }
      }
      top.sort((a, b) => b.bytes - a.bytes);
      return { reason, live: Object.assign({}, totals), peak, owners: Object.fromEntries(owners), top: top.slice(0, 20),
        targets: Array.from(sizes, ([k, g]) => [k].concat(g)).sort((a, b) => b[2] - a[2]).slice(0, 40), unknownLevels };
    }
    function reset() {
      live.clear(); textures.clear(); buffers.clear(); elements.clear();
      totals.textures = totals.buffers = totals.targets = 0;
      unit = 0x84C0; vao = rb = null;
    }
    if (renderer.domElement && renderer.domElement.addEventListener) renderer.domElement.addEventListener('webglcontextlost', reset);
    return { snapshot, attributeDraw };
  }


  function make(opt) {
    opt = opt || {};
    const N = opt.frames || 65536;                  // a power of two, a multiple of CHUNK
    const CHUNK = opt.chunk || 1024;
    const clock = opt.now || now;
    // Opt-in scene breakdown: one frame in 31; no extra clocks/buffers when off.
    const detailOn = !OFF && (!!opt.sceneDetail || /[?&]recscene=1(?:&|$)/.test(q));
    const detailTimes = detailOn ? new Float64Array(6) : null;
    const detailCost = detailOn ? new Float64Array(6) : null;
    const ringF = new Float32Array(N * NC), ringT = new Float64Array(N);
    const acc = new Float64Array(NS);
    // the push stack (a wrapper inside a wrapper nests; 8 deep is more than the frame has)
    const stT = new Float64Array(8), stChild = new Float64Array(8), stSlot = new Int32Array(8);
    // THE CLOCK'S STATE IS IN A Float64Array, not in closure variables: V8 boxes a double stored into a closure's
    // context (a fresh heap number a store), and the frame's path must allocate nothing (GATE FLIGHTREC counts it)
    const V = new Float64Array(20), LAST = 0, T0 = 1, NESTED = 2, LASTTS = 3, HIDDEN = 4, HEAP = 5, HEAPPREV = 6, SELF_US = 7, SELF_MAX = 8, SAMP = 9, SAMP_MAX = 10, SAMP_SUM = 11, SAMP_GL = 12, SAMP_GL_SUM = 13,
          WKTS = 14, WDIR = 15, WGUST = 16,   // G3322: the day's declared wind as last logged (a 'wind' event when it changes)
          TOWN = 17, TOWNN = 18, TOWNKB = 19;   // G3415: the frame's town meter (town())
    V[HEAP] = NaN; V[HEAPPREV] = NaN; V[HIDDEN] = -1; V[WKTS] = -1; V[TOWNKB] = NaN;
    const CV = new Float64Array(18), CV0 = COVL ? C.cvC : -1;   // COVER-LAYERS: the frame's five cover updates (cover()), in the columns' order
    // THE RECORDER TIMES ITSELF, every 17th frame (`samp`; 17 so the samples fall on every phase of the periodic reads
    // - the GPU results every 4th frame, the cap every 16th, the heap every 64th - and the mean is unbiased): each hook adds its own entry-to-exit time to V[SAMP] - the
    // whole cost of a frame's recording, measured live on the player's machine (the header's overhead.frameUsMean) -
    // and the GPU timer's GL calls apart (V[SAMP_GL]: a GL call also waits when the GPU's command buffer is full, a
    // wait the frame's next GL call would have paid). A frame under a loading screen is not a sample.
    let depth = 0, open = false, fi = 0, taken = 0, owed = 0, selfN = 0, samp = false, sampN = 0;
    let calls = 0, tris = 0, lastCap = -1, lastBoot = '', revealAt = -1, freezes = 0;
    const PASS_EVERY = OFF || NOGPU || opt.noGpu ? 0 : opt.gpuPass ? Math.max(1, +opt.gpuPass || 4) : PASSQ ? Math.max(1, +PASSQ[1] || 4) : 0;
    let brk = 0, crashAt = -1, restN = 0, brkSaid = 0, unshown = false;   // PERF-TRACE 7: the crash (the probe's `breaks`: the broken members)
    // G1995 (HW-COVERAGE): THE REVEAL IS THE FLIGHT'S, NOT THE SCREEN'S. A roll-out whose plan is empty (the world built in
    // the one loading, B9 - every first roll-out of a boot that finished) reveals with no screen at all, and the reveal was
    // only ever marked on a roll-out screen gone: the user's GTX 660 log (4 Oct) and the 1660 Ti log (5 Oct) both read
    // NO REVEAL and the analyzer scored nothing. app.js's flRevealStart now says so (reveal()); the screen's own line stays
    // for a screen that lifts on its own, and one reveal is kept per hand-over (2 s apart)
    let lastReveal = -1e9;
    // G1532b.1 (POTATO-DEEP): THE SKY AT THE REVEAL, and 10 s later (the layer's bake) - the cloud pass's state, the day's cover, the
    // resolve target: the user's train 38 laptop log showed no cloud pass from boot until a preset re-apply, and nothing in the log
    // said why (the box, booted from the same saved graphics, runs it); an event 'sky' answers it from the next log
    function sky(tag) { try { const C = W.CLOUDS, AA = W.FLYDIY_AA, D = W.DAY_CLOCK && W.DAY_CLOCK.day && W.DAY_CLOCK.day(), T = AA && AA.target && AA.target();
      event('sky', clock(), null, { at: tag, clouds: C ? { mode: C.S.mode, ready: C.ready, active: C.active, baked: C.baked, cover: C.stats && +(+C.stats.cover).toFixed(3) } : null,
        day: D ? { cloudCover: D.cloudCover, cloudType: D.cloudType, upper: D.cloudUpper ? D.cloudUpper.length : 0 } : null,
        aa: AA && AA.report ? (r => ({ tier: r.tier, able: r.able, samples: r.samples, target: T ? T.width + 'x' + T.height : null }))(AA.report()) : null }); } catch (e) {} }
    function revealSky() { sky('reveal'); setTimeout(() => sky('reveal+10s'), 10000); }
    function reveal(how) { const t = clock(); if (t - lastReveal < 2000) return; lastReveal = t; revealAt = t; event('reveal', t, null, how || 'the flight'); revealSky(); if (rec.traffic) rec.traffic.reset(); }
    // G1340 THE SHADER WATCHDOG: the programs three made since the last frame closed (name + what changed in its key against
    // the last program of that name: three's key is comma-joined, '#i:a>b' per differing field) and the link waits since;
    // a frame whose shader time (its slot, or the waits held since the last frame - a wait outside the open frame counts)
    // passes WATCH_MS is an event 'shaderslow' naming them (the user's 79 s frames had a 54 ms slot and 79 s of waits)
    const WATCH_MS = 50, NP = { list: [], more: 0, waitMs: 0, last: new Map() };
    // PERF-TRACE (22 Nov): WHAT THE RENDER SLOT CARRIED. The 18 Nov journey's ledger gave half of the world's freeze time
    // to `render` and nothing said why. New data for the GPU is the usual reason a draw is slow once. So, per frame:
    // the texture and buffer CREATION calls are timed and sized (wrapGL: texImage / texSubImage / compressedTex* /
    // texStorage in megapixels and compressed KB, bufferData in KB, generateMipmap), bufferSubData - the per-frame
    // updates - is only COUNTED and sized (no clock on it), and three's own counts of geometries and textures are read
    // at the frame's end. A frame (or the time before it) that spent 1 ms or more creating GPU data, or updated 1 MB or
    // more, is an event 'gpuup': ms, { at: 'loop' | 'out', tex: [calls, ms, megapixels, compressed KB], buf: [calls, ms,
    // KB], sub: [calls, KB], mip: [calls, ms], geo: new geometries, texNew: new textures }. The GL is asked nothing.
    // tools/freeze_ledger.js reads it with the programs FIRST USED in the frame ('proguse': its ms is the first use's
    // whole cost) and the streamers' deliveries (any module's FLIGHT_REC.event('deliver', ms, { s: 'cover', n, what })).
    const UP = { ms: 0, n: 0, texN: 0, texMs: 0, texPx: 0, cmpB: 0, bufN: 0, bufMs: 0, bufB: 0, subN: 0, subB: 0, mipN: 0, mipMs: 0, geo: -1, tex: -1 };
    // THE STEADY TRAFFIC IS A TOTAL, NOT AN EVENT (the 07:00 captures, 22 Nov: in flight the game updates ~4 MB of buffers
    // and makes ~70 texture and ~54 buffer calls EVERY frame - the event fired on 4 929 of 5 788 frames). The run's totals
    // go to the header (`gpuData`); the event is for a frame that spent 1 ms or more CREATING GPU data.
    const UPT = new Float64Array(10);   // frames, tex calls, tex ms, megapixels, compressed bytes, buffer calls, buffer ms, buffer bytes, update calls, update bytes
    const r1e = x => Math.round(x * 10) / 10;
    function upFlush(t, where) {
      let dg = 0, dx = 0;
      const M = rec.renderer && rec.renderer.info && rec.renderer.info.memory;
      if (M) { if (UP.geo >= 0) { dg = M.geometries - UP.geo; dx = M.textures - UP.tex; } UP.geo = M.geometries; UP.tex = M.textures; }
      if (UP.n === 0 && UP.subN === 0) return;
      UPT[0]++; UPT[1] += UP.texN; UPT[2] += UP.texMs; UPT[3] += UP.texPx / 1e6; UPT[4] += UP.cmpB; UPT[5] += UP.bufN; UPT[6] += UP.bufMs; UPT[7] += UP.bufB; UPT[8] += UP.subN; UPT[9] += UP.subB;
      if (UP.ms >= 1) event('gpuup', t, UP.ms, { at: where, tex: [UP.texN, r1e(UP.texMs), r1e(UP.texPx / 1e6), Math.round(UP.cmpB / 1024)], buf: [UP.bufN, r1e(UP.bufMs), Math.round(UP.bufB / 1024)],
        sub: [UP.subN, Math.round(UP.subB / 1024)], mip: [UP.mipN, r1e(UP.mipMs)], geo: dg, texNew: dx });
      UP.ms = 0; UP.n = 0; UP.texN = 0; UP.texMs = 0; UP.texPx = 0; UP.cmpB = 0; UP.bufN = 0; UP.bufMs = 0; UP.bufB = 0; UP.subN = 0; UP.subB = 0; UP.mipN = 0; UP.mipMs = 0;
    }
    // PERF-TRACE (PERF-LEAD, 22 Nov): WHICH PREMISES A PREMISES FREEZE BUILT. render_premises keeps the builds over 60 ms
    // (streamState.slow: [id, ms], the last 60) and its dearest frame (streamState.worst: [ms, items, post-work ms, next
    // metres]). A frame whose premises slot took 60 ms or more copies the builds added since the last look into an event
    // 'premslow'; the saved log carries both lists whole. Read, never written; nothing on a frame under 60 ms of premises.
    let premTail = null;
    function premSlow(t, ms, quiet) {
      try {
        const P = W.WORLD && W.WORLD.premises, ST = P && P.streamState, L = ST && ST.slow;
        if (!L || !L.length) return;
        let i = L.length - 1; while (i >= 0 && L[i] !== premTail) i--;
        const add = L.slice(i + 1); premTail = L[L.length - 1];
        if (!quiet && add.length) event('premslow', t, ms, { built: add.slice(-10), worst: ST.worst || null });
      } catch (e) {}
    }
    function newProgram(p) {
      const name = (p && p.name) || '', key = String((p && p.cacheKey) || ''), prev = NP.last.get(name);
      let why = 'first of its name';
      if (prev !== undefined) {
        const a = prev.split(','), b = key.split(',');
        if (a.length !== b.length) why = 'key ' + a.length + '>' + b.length + ' fields';
        else { const d = []; for (let i = 0; i < b.length && d.length < 3; i++) if (a[i] !== b[i]) d.push('#' + i + ':' + a[i].slice(0, 16) + '>' + b[i].slice(0, 16)); why = d.length ? d.join(' ') : 'same key, re-made'; }
      }
      NP.last.set(name, key);
      if (NP.list.length < 12) NP.list.push((name || '(unnamed)') + ' ' + why); else NP.more++;
    }
    // G3322: the flight's numbers (NaN until a probe says; every one a double from the start, so a store never re-shapes
    // the object), the pilot's profile (a code), the day's declared wind (a REFERENCE, read every 64th frame) and the
    // probe's word that a new flight began (the 'flight' event: its route, pilot, day, damage and build at its start)
    const probeOut = { garage: false, running: false, held: false, manual: false, phase: '', cam: '', spd: NaN, vs: NaN, agl: NaN, wms: NaN, wdil: NaN, wran: NaN,
      hdg: NaN, pitch: NaN, bank: NaN, beta: NaN, ias: NaN, ail: NaN, elev: NaN, rud: NaN, thr: NaN, brake: NaN, brd: NaN, flap: NaN, pilot: '', wspd: NaN, wdir: NaN,
      windSpec: null, newFlight: false, breaks: 0 };
    const names = { phase: [''], cam: [''], pilot: [''] }, codes = { phase: new Map([['', 0]]), cam: new Map([['', 0]]), pilot: new Map([['', 0]]) };
    // G3322: the flights of this session, each as it began (the header's `flight` is the last one's)
    let flightN = 0, lastFlight = null;
    const codeOf = (k, s) => { if (typeof s !== 'string') return 0; let c = codes[k].get(s); if (c === undefined) { c = names[k].length; names[k].push(s); codes[k].set(s, c); } return c; };
    // events: [t, kind, ms, detail]; the rare path, so plain arrays (capped)
    const EV_CAP = opt.eventCap || 40000;
    let events = [], evDropped = 0, evSaved = 0;
    const LAPS = new Float64Array(224); let lapK = 0;   // PERF-TRACE: the frame's laps (lapNote)
    const LAPN = (() => { const m = /[?&]reclaps=(\d+)(?:&|$)/.exec(q), n = m ? +m[1] : 256; return n >= 1 && n <= 65536 ? n : 256; })();
    const LAPW = 2 + 7 * 14, LAPCAP = LAPN < 256 ? 16384 : 2048, LAPR = new Float64Array(LAPCAP * LAPW); let lapRn = 0;   // the census' ring: [work, n, the laps' numbers]
    const LAPLCAP = 2048, LAPL = new Float64Array(LAPLCAP * LAPW); let lapLn = 0;   // ... and the LONG frames' (work of 50 ms or more: the last 2 048 of them)
    // the census as the log's table, oldest first: { every, frames, rows: [[work, slot, t, GPU ms, GPU calls, updated KB, draw calls, triangles, slot, ...]] }
    function lapRows(A, cap, all) { const n = Math.min(all, cap), rows = [];
      for (let j = all - n; j < all; j++) { const o = (j % cap) * LAPW, k = A[o + 1], a = new Array(k + 1); a[0] = Math.round(A[o] * 100) / 100;
        for (let i = 0; i < k; i++) { const c = i % 7, v = A[o + 2 + i]; a[i + 1] = c === 1 || c === 2 ? Math.round(v * 100) / 100 : c === 4 ? Math.round(v / 1024) : v; } rows.push(a); }
      return rows; }
    function lapsTable() { return { every: LAPN, frames: lapRn, rows: lapRows(LAPR, LAPCAP, lapRn), longFrames: lapLn, long: lapRows(LAPL, LAPLCAP, lapLn) }; }
    // the page's hidden moments (a tab away), on this recorder's clock: a gap spanning one is not a frame, not a freeze
    if (W.document && W.document.addEventListener) W.document.addEventListener('visibilitychange', () => { if (W.document.hidden) V[HIDDEN] = clock(); });
    const rec = {
      sid: opt.sid || (new Date().toISOString().replace(/[-:]/g, '').replace(/\..*/, '') + '-' + Math.floor(Math.random() * 1e6).toString(36)),
      started: new Date().toISOString(), probe: null, info: null, renderer: null, flight: null, spec: null,
      gpu: { ext: null, gl: null, pool: [], pend: [], pendF: [], active: null, activeF: -1, spoiled: false, foreignF: -1e9, ok: 0, bad: 0, foreign: 0,
             share: 4, req: 0, subF: 0, open: 0, nest: 0, rogue: 0, rogueF: -1e9 },   // PERF-1 P1: the arbitration (gpuMay, below)
    };

    let memory = null, wasGarage;
    function memoryEvent(reason) {
      if (memory) event('gpumem', null, null, memory.snapshot(reason));
    }
    function event(kind, t, ms, detail) {
      if (events.length >= EV_CAP) { events.splice(0, 1000); evDropped += 1000; evSaved = Math.max(0, evSaved - 1000); }
      events.push([Math.round((t == null ? clock() : t) * 100) / 100, kind, ms == null ? null : Math.round(ms * 100) / 100, detail == null ? null : detail]);
      if (kind === 'gfx' || kind === 'hwstep') memoryEvent('setting');
    }

    // ---- the frame's clock --------------------------------------------------------------------------------
    function push(s) {
      if (!open) return;
      // (the shadow maps: their own GPU segment - inside the scene pass and the unmarked laps only. The wrapper pushes on EVERY
      //  renderer.render: under the post chain's, the resolve's and the clouds' marks a full-screen quad has no shadow map to draw)
      if (PASS && PASS.on && s === S.shadow && !PASS.spoiled && depth < 8 && (PASS.mark === -1 || PASS.mark === PASS.sceneId)) { PASS.sp[depth] = 1; pEndSeg(-1); pBeginSeg(S.shadow); }
      if (depth < 8) { stT[depth] = clock(); stSlot[depth] = s; stChild[depth] = 0; }
      depth++;
      if (s === 1) taken++;                          // a solver step taken
      if (samp && depth <= 8) V[SAMP] += clock() - stT[depth - 1];
    }
    function pop() {
      if (!open || depth <= 0) return;
      depth--;
      if (depth >= 8) return;
      if (PASS && PASS.sp[depth]) { PASS.sp[depth] = 0; if (PASS.on && !PASS.spoiled) { pEndSeg(S.shadow); pBeginSeg(PASS.mark); } }
      const tp = clock(), d = tp - stT[depth];
      acc[stSlot[depth]] += d - stChild[depth];
      if (depth > 0) stChild[depth - 1] += d; else V[NESTED] += d;
      if (samp) V[SAMP] += clock() - tp;
    }
    // G3415: the town's ticks, added to the frame's town meter (ms, items visited, KB allocated or NaN) - any number of calls
    function town(ms, n, kb) {
      if (!open) return;
      V[TOWN] += ms; V[TOWNN] += n;
      if (kb === kb) V[TOWNKB] = V[TOWNKB] === V[TOWNKB] ? V[TOWNKB] + kb : kb;
    }
    // COVER-LAYERS: a cover update's time (k 0 cover, 1 grass, 2 lawn, 3 stones: ms, plant, block, sub-grids, the 1 m lattice;
    // 4 the rock ring: ms alone), into CV in the columns' order
    function cover(k, ms, plant, block, sg, fine) {
      if (!open || CV0 < 0 || !(k >= 0 && k <= 4)) return;
      if (k === 4) { CV[17] += ms; return; }
      const i = 4 * k; CV[i] += ms; CV[i + 1] += plant || 0; CV[i + 2] += block || 0; CV[i + 3] += sg || 0; if (k === 1) CV[16] += fine || 0;
    }
    // PERF-TRACE (PERF-LEAD, 22 Nov: "what happened INSIDE the mirror slot?"): WHEN EACH LAP ENDED. The row keeps a slot's
    // total, not its place in the frame, so an event of a long frame (a program's first use, a link) could not be put in
    // the mirror's pass or the main render's. Every lap now also stores seven numbers in a typed array kept for the frame
    // (the slot, the time, the GPU-data counters so far - creation ms, creation calls, updated bytes - and the draw calls
    // and triangles so far): nothing allocated. A frame's laps are a row, [its work, then slot, t, GPU ms, GPU calls,
    // updated KB, draw calls, triangles for each lap] (the first lap with slot -1 = the frame's start).
    // NO EVENT: two rings of typed numbers allocated once, written in place, read at the save as the log's `laps`
    // table - `long`: every frame whose work reached 50 ms (LAPL: the last 2 048 of them, 1.6 MB); `rows`: one frame in 256
    // WHATEVER ITS LENGTH, the steady census of what each pass draws - the mirror's capture against the main render (LAPR:
    // 2 048 frames, 1.6 MB; ?reclaps=N keeps one frame in N, 1 = every frame, and under 256 that ring is 16 384 frames,
    // 13 MB). (GATE FLIGHTREC, 22 Nov: handed on as an event, a long frame's laps were an array a frame - 8.9 bytes a
    // frame in the gate's count against its 4, where every frame is long. A truthful red: the frame's path allocates
    // nothing again, long frame or not.)
    // tools/slot_frames.js reads it; a log without it is read by the slots' order, which is an estimate and says so.
    function lapNote(s, t) { if (lapK <= LAPS.length - 7) { LAPS[lapK++] = s; LAPS[lapK++] = t; LAPS[lapK++] = UP.ms; LAPS[lapK++] = UP.texN + UP.bufN + UP.mipN; LAPS[lapK++] = UP.subB; LAPS[lapK++] = calls; LAPS[lapK++] = tris; } }
    function lap(s) {
      if (!open) return;
      const t = clock();
      acc[s] += (t - V[LAST]) - V[NESTED]; V[NESTED] = 0; V[LAST] = t;
      lapNote(s, t);
      if (PASS && PASS.on) pLap(s);
      if (samp) V[SAMP] += clock() - t;
    }
    // a rendered frame starts: ts is rAF's timestamp (the PACE frame's), pc the PACE frame (steps owed)
    function begin(ts, pc) {
      if (open) close(false, null, true);           // the last frame never reached its end (a throw in the loop)
      const t = clock();
      open = true; V[T0] = t; V[LAST] = t; V[NESTED] = 0; depth = 0; taken = 0; calls = 0; tris = 0;
      V[TOWN] = 0; V[TOWNN] = 0; V[TOWNKB] = NaN; CV.fill(0);
      samp = fi % 17 === 3; if (samp) { V[SAMP] = 0; V[SAMP_GL] = 0; }
      for (let i = 0; i < NS; i++) acc[i] = 0;
      owed = pc && typeof pc.steps === 'number' ? pc.steps : 0;
      if (UP.n !== 0) upFlush(t, 'out');             // (GPU data made between the frames: a timer's, a compile step's)
      lapK = 0; lapNote(-1, t);
      const tsN = typeof ts === 'number' ? ts : t;
      const j = (fi & (N - 1)) * NC;
      ringT[fi & (N - 1)] = tsN;
      ringF[j + C.dt] = V[LASTTS] ? tsN - V[LASTTS] : NaN;
      ringF[j + C.flags] = (V[LASTTS] && V[HIDDEN] >= V[LASTTS]) ? F.away : 0;
      V[LASTTS] = tsN;
      if (samp) { const tg = clock(); gpuBegin(); V[SAMP_GL] += clock() - tg; V[SAMP] += tg - t; } else gpuBegin();
    }
    // the frame ends: rendered (false: the loop returned before its render - the boot's hold), the loop's CG
    // (the query ends INSIDE the frame's work: endQuery is a GL call, and a GL call blocks while the GPU's command
    // buffer is full - that wait is the frame's, in `other`, never the recorder's own time)
    function notShown() { if (open) unshown = true; }
    function end(rendered, cg) {
      if (!open) return;
      if (samp) { const te = clock(); gpuEnd(false); V[SAMP_GL] += clock() - te; } else gpuEnd(false);
      if (PASS && PASS.on) PASS.ending = true;   // (the last lap closes the chain and opens no new segment)
      lap(S.other);
      close(rendered !== false, cg, false);
    }
    function close(rendered, cg, broken) {
      const t = V[LAST], j = (fi & (N - 1)) * NC;
      open = false;
      if (rec.gpu.active) gpuEnd(broken);
      if (PASS && PASS.on) pClose(broken);
      let sum = 0;
      for (let i = 0; i < NS; i++) { ringF[j + C_SLOT0 + i] = acc[i]; sum += acc[i]; }
      const work = t - V[T0];
      ringF[j + C.work] = work;
      if ((fi + 1) % LAPN === 0 && lapK > 7) { const o = (lapRn++ % LAPCAP) * LAPW, k = Math.min(lapK, LAPW - 2); LAPR[o] = work; LAPR[o + 1] = k; for (let i = 0; i < k; i++) LAPR[o + 2 + i] = LAPS[i]; }
      if (work >= 50 && lapK > 7) { const o = (lapLn++ % LAPLCAP) * LAPW, k = Math.min(lapK, LAPW - 2); LAPL[o] = work; LAPL[o + 1] = k; for (let i = 0; i < k; i++) LAPL[o + 2 + i] = LAPS[i]; }
      ringF[j + C.other] += work - sum;              // rounding and anything between the laps: the split sums to the work
      ringF[j + C.owed] = owed; ringF[j + C.taken] = taken;
      ringF[j + C.gpu] = NaN;
      ringF[j + C.calls] = calls; ringF[j + C.tris] = tris;
      if (cg && cg.length >= 3) { ringF[j + C.x] = cg[0]; ringF[j + C.y] = cg[1]; ringF[j + C.z] = cg[2]; }
      else { ringF[j + C.x] = NaN; ringF[j + C.y] = NaN; ringF[j + C.z] = NaN; }
      let fl = ringF[j + C.flags];
      const dt = ringF[j + C.dt];
      if (dt >= FREEZE_MS && !(fl & F.away)) { fl |= F.freeze; freezes++; event('freeze', ringT[fi & (N - 1)], dt, null); }
      { const sh = Math.max(acc[S.shader], NP.waitMs);   // G1340: the watchdog
        if (sh > WATCH_MS) event('shaderslow', t, sh, NP.list.join(' | ') + (NP.more ? ' | +' + NP.more + ' more' : '') || '(no new program: waits on programs made earlier)');
        NP.list.length = 0; NP.more = 0; NP.waitMs = 0; }
      if (acc[S.prem] >= 60) premSlow(t, acc[S.prem], false); else if ((fi & 63) === 16) premSlow(t, 0, true);   // (the tail kept in step, quietly)
      if (UP.n !== 0 || UP.subN !== 0 || (fi & 15) === 0) upFlush(t, 'loop');   // PERF-TRACE: the frame's GPU data (three's counts re-read every 16th frame)
      if (!rendered) fl |= F.noRender;
      if (rec.gpu.foreignF >= fi - 1) fl |= F.gpuForeign;
      const P = probeOut;
      if (rec.probe) { try { rec.probe(P, cg); } catch (e) { rec.probe = null; event('err', t, null, 'probe: ' + String(e && e.message || e)); } }
      if (memory && rendered && P.garage !== wasGarage) {
        const known = wasGarage !== undefined;
        wasGarage = P.garage;
        if (known) memoryEvent(P.garage ? 'garage' : 'world');
      }
      if (P.garage) fl |= F.garage; if (P.running) fl |= F.running; if (P.held) fl |= F.held; if (P.manual) fl |= F.manual;
      if (rendered && !P.garage && calls < FEW_DRAWS && !(W.BOOT && W.BOOT.state !== 'gone')) fl |= F.fewDraws;
      if (unshown) { fl |= F.notShown; unshown = false; }
      // THE CRASH HAS ITS MOMENTS IN THE LOG (PERF-TRACE 7; PERF-LEAD: "so no reader has to guess the moment from the speed").
      // The probe gives the count of broken members (app.js: the damage state as the page last had it; 0 with no damage).
      // 'crash' { k: 'impact' } at the first one, { k: 'breaks' } as more follow (four a second at most), { k: 'rest' }
      // when the speed has stayed under 0.5 m/s for 30 frames - its ms the time since the impact. A prop strike or a bent
      // member with nothing broken is not an impact here.
      { const nb = P.breaks > 0 ? P.breaks : 0;
        if (nb > brk) { if (brk === 0) { crashAt = t; restN = 0; brkSaid = t; event('crash', t, null, { k: 'impact', breaks: nb, spd: P.spd === P.spd ? r1e(P.spd) : null, agl: P.agl === P.agl ? r1e(P.agl) : null }); }
          else if (t - brkSaid >= 250) { brkSaid = t; event('crash', t, crashAt >= 0 ? t - crashAt : null, { k: 'breaks', breaks: nb }); } brk = nb; }
        else if (nb < brk) { brk = nb; if (nb === 0) crashAt = -1; }   // (healed, a new aeroplane, a new flight)
        if (crashAt >= 0) { if (P.spd === P.spd && P.spd < 0.5) { if (++restN === 30) { event('crash', t, t - crashAt, { k: 'rest', breaks: brk }); crashAt = -1; } } else restN = 0; } }
      ringF[j + C.agl] = P.agl; ringF[j + C.spd] = P.spd; ringF[j + C.vs] = P.vs;
      ringF[j + C.wms] = P.wms; ringF[j + C.wdil] = P.wdil; ringF[j + C.wran] = P.wran;
      ringF[j + C.phase] = codeOf('phase', P.phase); ringF[j + C.cam] = codeOf('cam', P.cam);
      // G3322: the flight's own columns - fifteen stores of numbers the probe already holds (no read of the GPU, no
      // message, nothing allocated); the rare paths (a flight begun, the day's wind changed) are events
      ringF[j + C.hdg] = P.hdg; ringF[j + C.pitch] = P.pitch; ringF[j + C.bank] = P.bank; ringF[j + C.beta] = P.beta; ringF[j + C.ias] = P.ias;
      ringF[j + C.ail] = P.ail; ringF[j + C.elev] = P.elev; ringF[j + C.rud] = P.rud; ringF[j + C.thr] = P.thr;
      ringF[j + C.brake] = P.brake; ringF[j + C.brd] = P.brd; ringF[j + C.flap] = P.flap;
      ringF[j + C.pilot] = codeOf('pilot', P.pilot); ringF[j + C.wspd] = P.wspd; ringF[j + C.wdir] = P.wdir;
      ringF[j + C.town] = V[TOWN]; ringF[j + C.townN] = V[TOWNN]; ringF[j + C.townKB] = V[TOWNKB];   // G3415
      if (CV0 >= 0) for (let i = 0; i < 18; i++) ringF[j + CV0 + i] = CV[i];   // COVER-LAYERS (?covlayers=1)
      if (P.newFlight) { P.newFlight = false; flightBegun(t); }
      if ((fi & 63) === 32) windCheck(P.windSpec, t);
      // the boot's screen: a state change is an event; the roll-out screen gone is THE REVEAL
      const B = W.BOOT;
      if (B && B.state !== lastBoot) {
        event('boot', t, null, B.state + (B.set ? ' ' + B.set : ''));
        if (B.state === 'gone' && B.set === 'rollout' && !(t - lastReveal < 2000)) { revealAt = t; lastReveal = t; event('reveal', t, null, 'roll-out screen'); revealSky(); }
        lastBoot = B.state;
      }
      if (B && B.state !== 'gone') fl |= F.boot;
      ringF[j + C.flags] = fl;
      const PC = W.FLYDIY_PACE;
      let cap = 0;
      if (PC && PC.state && (fi & 15) === 0) { lastCap = capNow(PC); }
      cap = lastCap;
      ringF[j + C.cap] = cap;
      if ((fi & 63) === 0) heapSample(t);
      ringF[j + C.heap] = V[HEAP];
      if (rec.traffic) rec.traffic.frameEnd(fi);
      fi++;
      if ((fi & (CHUNK - 1)) === 16 && fi > CHUNK) chunkDone((fi >> Math.log2(CHUNK)) - 1);   // a chunk full (16 frames on, for the GPU's late results)
      const d = clock() - t;
      selfN++; V[SELF_US] += d * 1000; if (d * 1000 > V[SELF_MAX]) V[SELF_MAX] = d * 1000;
      if (samp && !broken && !(fl & F.boot)) { V[SAMP] += d; sampN++; V[SAMP_SUM] += V[SAMP]; V[SAMP_GL_SUM] += V[SAMP_GL]; if (V[SAMP] > V[SAMP_MAX]) V[SAMP_MAX] = V[SAMP]; }
      samp = false;
    }
    let capSeen = -2;
    function capNow(PC) {
      const st = PC.state();                          // (every 16th frame: the state object is the pace's)
      const c = st.legacy ? 0 : (st.cap || 0);
      if (c !== capSeen) { if (capSeen !== -2) event('cap', null, null, st.mode + ' ' + c); capSeen = c; }
      return c;
    }
    function heapSample(t) {
      const m = perf.memory;
      if (!m || !m.usedJSHeapSize) return;
      const mb = m.usedJSHeapSize / 1048576;
      if (V[HEAPPREV] === V[HEAPPREV] && V[HEAPPREV] - mb > 8) event('gc', t, null, (V[HEAPPREV] - mb).toFixed(0) + ' MB freed');
      V[HEAPPREV] = mb; V[HEAP] = mb;
    }
    // G3322: A FLIGHT BEGUN (the probe's word: a new pilot flying, out of the shed) - what it is, as it begins: the route
    // (from, to, base), who flies (the style, the profile, the persona; the career's crew), the day's spec (its wind),
    // damage on / off and why, the build (its name and the hash of its spec as loaded). The probe's own `flight()`
    // (app.js) says it; the rare path, so a plain object. tools/log_replay.js turns it back into a run's command line.
    function flightBegun(t) {
      flightN++;
      let d = null;
      try { d = rec.flight ? rec.flight() : null; } catch (e) { d = { err: String((e && e.message) || e).slice(0, 200) }; }
      if (d && typeof d === 'object') d.n = flightN;
      lastFlight = d;
      event('flight', t, null, d);
    }
    // G3322: THE DAY'S DECLARED WIND (the weather card's, the day's spec: kts / mps, dirDeg FROM, gust), every 64th frame:
    // an event when it changed (the first one too: the wind the session starts on). Three numbers compared - nothing
    // allocated unless it changed. The wind AT the aeroplane (gusts and the shear in it) is the frame's wspd / wdir.
    function windCheck(w, t) {
      let k = 0, d = 0, g = 0;
      if (w) { k = typeof w.kts === 'number' ? w.kts : typeof w.mps === 'number' ? w.mps * 1.943844 : 0;
               d = typeof w.dirDeg === 'number' ? w.dirDeg : 0; g = typeof w.gust === 'number' ? w.gust : 0; }
      if (k === V[WKTS] && d === V[WDIR] && g === V[WGUST]) return;
      const first = V[WKTS] < 0;
      V[WKTS] = k; V[WDIR] = d; V[WGUST] = g;
      let spec = null; try { spec = w ? JSON.parse(JSON.stringify(w)) : null; } catch (e) {}
      event('wind', t, null, { first, kts: +k.toFixed(2), dirDeg: d, gust: g, spec });
    }

    // ---- the GPU's time (EXT_disjoint_timer_query_webgl2) ------------------------------------------------------
    // PERF-1 P1: ONE OWNER FOR THE GPU TIMER. TIME_ELAPSED queries cannot nest, and the recorder used to stand aside for
    // 2 s after any other module's timer: with the clouds' timer on by default it timed nothing - the owner's 11 Oct log,
    // 0 timed frames in 66 067, 242 346 foreign timer calls (the perf study, section 7). Now the frames are SHARED: the
    // recorder times the whole frame on 3 frames in 4 (`share`); the 4th is the subsystems' (clouds, post, water, the AA's
    // auto scale), and a subsystem asks before it opens its own (FLIGHT_REC.gpuMay(): its frame, and no TIME_ELAPSED open -
    // so theirs do not nest either). A timer that does not ask and opens on the recorder's frame spoils that frame's query
    // (counted: `rogue`) and the recorder stands aside 2 s, as before. The header's gpuTimer says how many whole frames were
    // asked for (req) and timed (ok): the coverage. A frame not timed is NaN in the log - unknown, never 0.
    function gpuMay() {
      const G = rec.gpu;
      if (!G.ext || G.off || !rec.renderer) return G.open === 0;
      return fi % G.share === G.share - 1 && G.open === 0 && !G.active;
    }
    function gpuBegin() {
      const G = rec.gpu;
      if (!G.ext || G.off) return;                  // (G1995: G.off - the self-test's 'timer off' variant, live)
      if ((fi & 3) === 0) { gpuPoll(); if (PASS) passPoll(); }   // the results read every 4th frame, in a batch (each read is a GL call)
      G.open = 0;                                     // (a query is begun and ended inside one frame: a count left over is a failed begin's)
      if (fi % G.share === G.share - 1) { G.subF++; return; }   // the subsystems' frame
      if (fi - G.rogueF < 120) return;                // a timer that does not ask ran on our frame in the last 2 s: not ours to open
      G.req++;
      // (AB-SWEEP 14 Dec: the phase turns by one every 64 frames - the water mirror, paced, captures one frame in 4 with the eye
      //  still, and a fixed fi % 4 timed only the frames between its captures: the lake sweep's 'mirror' segment read 0.00 ms
      //  with the mirror live. Every phase is now timed in turn; a cadence of 4 or 2 no longer hides from the table)
      if (PASS && (fi + (fi >> 6)) % PASS.every === 0 && PASS.head - PASS.tail < PFR) {   // this frame is timed pass by pass: its `gpu` is their sum
        PASS.on = true; PASS.k = 0; PASS.spoiled = false; PASS.why = -1; PASS.ending = false; PASS.mark = -1; pBeginSeg(-1); return; }
      const qy = G.pool.length ? G.pool.pop() : (G.pend.length < 16 ? G.gl.createQuery() : null);
      if (!qy) return;
      G.active = qy; G.activeF = fi; G.spoiled = false;
      G.begin.call(G.gl, G.ext.TIME_ELAPSED_EXT, qy);
    }
    function gpuEnd(broken) {
      const G = rec.gpu;
      if (!G.active) return;
      const qy = G.active; G.active = null;
      if (!G.spoiled) G.end.call(G.gl, G.ext.TIME_ELAPSED_EXT);
      if (G.spoiled || broken) { G.pool.push(qy); return; }
      G.pend.push(qy); G.pendF.push(G.activeF);
    }
    function gpuPoll() {
      const G = rec.gpu, gl = G.gl;
      if (!G.pend.length) return;
      if (!gl.getQueryParameter(G.pend[0], gl.QUERY_RESULT_AVAILABLE)) return;
      const disjoint = gl.getParameter(G.ext.GPU_DISJOINT_EXT);
      while (G.pend.length && gl.getQueryParameter(G.pend[0], gl.QUERY_RESULT_AVAILABLE)) {
        const qy = G.pend.shift(), f = G.pendF.shift();
        if (!disjoint && fi - f < N) { ringF[(f & (N - 1)) * NC + C.gpu] = gl.getQueryParameter(qy, gl.QUERY_RESULT) / 1e6; G.ok++; } else G.bad++;
        G.pool.push(qy);
      }
    }
    // another module begins a TIME_ELAPSED query while ours is open: ours ends first (queries cannot nest) and
    // the frame's GPU time is not measured - theirs works exactly as it did
    function foreignBegin() {
      const G = rec.gpu;
      G.foreignF = fi; G.foreign++;
      if (G.open > 0) G.nest++;                       // inside another module's open query: GL refuses it (counted, never fixed here)
      G.open++;
      if (G.active && !G.spoiled) { G.end.call(G.gl, G.ext.TIME_ELAPSED_EXT); G.spoiled = true; G.rogue++; G.rogueF = fi; }
      if (PASS && PASS.cur) { G.end.call(G.gl, G.ext.TIME_ELAPSED_EXT); G.pool.push(PASS.cur); PASS.cur = null; PASS.spoiled = true; PASS.why = WHY_ROGUE; G.rogue++; G.rogueF = fi; }   // (a pass frame's chain: spoiled the same way)
    }

    // ---- THE GPU'S TIME BY PASS (?recgpu=pass[:N]; PERF-TRACE 9, 24 Nov) -------------------------------------------
    // The user, 23 Nov: "try and get some headroom on the graphic card, maybe reach below 30 ms per frame". At 5120x1440
    // the GPU takes 32.7 ms a frame in cruise and the log had ONE number for it. Under the switch - nothing by default -
    // one frame in N (4) is timed as a CHAIN of TIME_ELAPSED queries instead of one: a query ends and the next begins at
    // every boundary the frame already has, so the GL commands of each pass sit in their own query and the frame's
    // passes sum to the frame (queries cannot nest; they can follow each other). The boundaries:
    //   - the loop's laps (app.js: other, world, scene, hud, mirror, render): a segment is its lap's slot - `mirror` is
    //     the water mirror's capture, `world` the streamers' uploads;
    //   - the shadow maps (the wrapper of shadowMap.render pushes `shadow`): their own segment, inside whatever pass;
    //   - FLIGHT_REC.gpuMark(name), called by aa_resolve.js inside the `render` lap: 'clouds march' (the pre hook),
    //     'scene pass' (the world into the AA target), 'clouds overlay', 'aa resolve', 'post', 'frame tap'. A mark stands
    //     until the next mark or lap; any module may add one (a name becomes a label the first time it is seen).
    // WHAT A SEGMENT IS NOT: a family inside one pass. The cover ring, the far terrain, the trees and the aeroplane are
    // drawn interleaved in 'scene pass' (three sorts a pass by material and depth): their GPU cost is read by flying the
    // same seconds with the family off (the gfx settings) and comparing two logs - tools/gpu_passes.js --against.
    // Each segment also keeps the draw calls and triangles submitted in it. The frame's own `gpu` column is the sum of
    // its segments, so the coverage of the whole-frame number does not drop. Another module's timer on such a frame
    // spoils it (counted with the rogues). Typed arrays allocated once, and only under the switch.
    // The log's table: gpuPasses { every, labels, frames, rows: [t, frame, ms a label..., draws a label..., triangles a
    // label...] } - only the labels that carried something. tools/gpu_passes.js reads it.
    // (9c, the first real rows, 24 Nov 07:36: 60-70 % of the pass frames were LOST with no rogue timer - a frame of the game has
    //  more renders than the 48 segments allowed, and the heavy frames, the tail the split is wanted for, were the ones dropped.
    //  128 now, the shadow maps split only where they can work, and every lost frame is counted by its reason: lostBy.)
    const PSEG = 128, PFR = 8, PLAB = 28, PW = 2 + 3 * PLAB, WHY_SEG = 0, WHY_NOQ = 1, WHY_OPEN = 2, WHY_BROKEN = 3, WHY_EMPTY = 4, WHY_RING = 5, WHY_ROGUE = 6;
    const PASS = PASS_EVERY ? { every: PASS_EVERY, labels: SLOTS.slice(), ids: new Map(), on: false, cur: null, over: -1, mark: -1, sceneId: -2, sp: new Uint8Array(9), why: -1, lostBy: [0, 0, 0, 0, 0, 0, 0], segMax: 0, spoiled: false, ending: false, k: 0,
      segQ: new Array(PSEG).fill(null), segL: new Int16Array(PSEG), segC: new Float64Array(PSEG), segT: new Float64Array(PSEG), v: new Float64Array(2),
      flQ: new Array(PFR * PSEG).fill(null), flL: new Int16Array(PFR * PSEG), flC: new Float64Array(PFR * PSEG), flT: new Float64Array(PFR * PSEG), flN: new Int16Array(PFR), flF: new Float64Array(PFR), flTs: new Float64Array(PFR), head: 0, tail: 0,
      cap: opt.gpuPassRows || 16384, rows: null, n: 0, ok: 0, lost: 0, bad: 0 } : null;
    if (PASS) PASS.rows = new Float64Array(PASS.cap * PW);
    function pId(name) { let i = PASS.ids.get(name); if (i === undefined) { if (PASS.labels.length >= PLAB) return S.other; i = PASS.labels.length; PASS.labels.push(String(name)); PASS.ids.set(name, i); if (name === 'scene pass') PASS.sceneId = i; } return i; }
    function pBeginSeg(over) {
      const G = rec.gpu;
      if (PASS.k >= PSEG) { PASS.spoiled = true; PASS.why = WHY_SEG; return; }
      const qy = G.pool.length ? G.pool.pop() : G.gl.createQuery();
      if (!qy) { PASS.spoiled = true; PASS.why = WHY_NOQ; return; }
      PASS.cur = qy; PASS.over = over; PASS.v[0] = calls; PASS.v[1] = tris;
      G.begin.call(G.gl, G.ext.TIME_ELAPSED_EXT, qy);
    }
    function pEndSeg(label) {
      const G = rec.gpu, qy = PASS.cur;
      if (!qy) return;
      PASS.cur = null; G.end.call(G.gl, G.ext.TIME_ELAPSED_EXT);
      const k = PASS.k++; PASS.segQ[k] = qy; PASS.segL[k] = PASS.over >= 0 ? PASS.over : label; PASS.segC[k] = calls - PASS.v[0]; PASS.segT[k] = tris - PASS.v[1];
    }
    function pLap(s) {   // a lap ends: its open segment is the lap's, and so is every segment left unnamed since the last lap
      if (PASS.spoiled) return;
      pEndSeg(s);
      for (let i = 0; i < PASS.k; i++) if (PASS.segL[i] === -1) PASS.segL[i] = s;
      PASS.mark = -1;
      if (!PASS.ending) pBeginSeg(-1);
    }
    function gpuMark(name) {
      if (!PASS || !PASS.on || PASS.spoiled || !open) return;
      pEndSeg(-1); PASS.mark = name == null ? -1 : pId(name); pBeginSeg(PASS.mark);
    }
    function pClose(broken) {
      const G = rec.gpu;
      if (PASS.cur) { G.end.call(G.gl, G.ext.TIME_ELAPSED_EXT); G.pool.push(PASS.cur); PASS.cur = null; if (!PASS.spoiled) PASS.why = WHY_OPEN; PASS.spoiled = true; }   // the frame never reached its end
      PASS.on = false; if (PASS.k > PASS.segMax) PASS.segMax = PASS.k;
      if (PASS.spoiled || broken || !PASS.k || PASS.head - PASS.tail >= PFR) { for (let i = 0; i < PASS.k; i++) G.pool.push(PASS.segQ[i]);
        PASS.lostBy[PASS.spoiled && PASS.why >= 0 ? PASS.why : broken ? WHY_BROKEN : !PASS.k ? WHY_EMPTY : WHY_RING]++; PASS.k = 0; PASS.lost++; return; }
      const o = PASS.head % PFR, b = o * PSEG;
      for (let i = 0; i < PASS.k; i++) { PASS.flQ[b + i] = PASS.segQ[i]; PASS.flL[b + i] = PASS.segL[i]; PASS.flC[b + i] = PASS.segC[i]; PASS.flT[b + i] = PASS.segT[i]; }
      PASS.flN[o] = PASS.k; PASS.flF[o] = fi; PASS.flTs[o] = ringT[fi & (N - 1)]; PASS.head++; PASS.k = 0;
    }
    function passPoll() {
      const G = rec.gpu, gl = G.gl;
      while (PASS.tail < PASS.head) {
        const o = PASS.tail % PFR, n = PASS.flN[o], b = o * PSEG;
        if (!gl.getQueryParameter(PASS.flQ[b + n - 1], gl.QUERY_RESULT_AVAILABLE)) return;   // (in order: the last one ready means the frame is)
        const disjoint = gl.getParameter(G.ext.GPU_DISJOINT_EXT), r = (PASS.n % PASS.cap) * PW;
        let ok = !disjoint, sum = 0;
        PASS.rows.fill(NaN, r, r + PW);
        for (let i = 0; i < n; i++) {
          const qy = PASS.flQ[b + i]; PASS.flQ[b + i] = null;
          if (ok && gl.getQueryParameter(qy, gl.QUERY_RESULT_AVAILABLE)) {
            const ms = gl.getQueryParameter(qy, gl.QUERY_RESULT) / 1e6, L = PASS.flL[b + i] < 0 ? S.other : PASS.flL[b + i], a = r + 2 + L;
            PASS.rows[a] = (PASS.rows[a] === PASS.rows[a] ? PASS.rows[a] : 0) + ms; sum += ms;
            PASS.rows[a + PLAB] = (PASS.rows[a + PLAB] === PASS.rows[a + PLAB] ? PASS.rows[a + PLAB] : 0) + PASS.flC[b + i];
            PASS.rows[a + 2 * PLAB] = (PASS.rows[a + 2 * PLAB] === PASS.rows[a + 2 * PLAB] ? PASS.rows[a + 2 * PLAB] : 0) + PASS.flT[b + i];
          } else ok = false;
          G.pool.push(qy);
        }
        const f = PASS.flF[o];
        if (ok) { PASS.rows[r] = PASS.flTs[o]; PASS.rows[r + 1] = f; PASS.n++; PASS.ok++; G.ok++; if (fi - f < N) ringF[(f & (N - 1)) * NC + C.gpu] = sum; }
        else { PASS.bad++; G.bad++; }
        PASS.tail++;
      }
    }
    function passTable() {
      if (!PASS) return null;
      const n = Math.min(PASS.n, PASS.cap), used = [], rows = [], r2 = v => v === v ? Math.round(v * 100) / 100 : null;
      for (let L = 0; L < PASS.labels.length; L++) { let any = false; for (let i = 0; i < n && !any; i++) if (PASS.rows[i * PW + 2 + L] === PASS.rows[i * PW + 2 + L]) any = true; if (any) used.push(L); }
      const first = PASS.n > PASS.cap ? PASS.n % PASS.cap : 0;
      for (let k = 0; k < n; k++) { const o = ((first + k) % PASS.cap) * PW, row = [r2(PASS.rows[o]), PASS.rows[o + 1]];
        for (let j = 0; j < 3; j++) for (const L of used) row.push(j ? (PASS.rows[o + 2 + j * PLAB + L] === PASS.rows[o + 2 + j * PLAB + L] ? PASS.rows[o + 2 + j * PLAB + L] : null) : r2(PASS.rows[o + 2 + L]));
        rows.push(row); }
      const B = PASS.lostBy;
      return { every: PASS.every, labels: used.map(L => PASS.labels[L]), frames: PASS.n, kept: n, lost: PASS.lost, disjoint: PASS.bad, segMax: PASS.segMax, segCap: PSEG,
        lostBy: { segments: B[WHY_SEG], noQuery: B[WHY_NOQ], open: B[WHY_OPEN], broken: B[WHY_BROKEN], empty: B[WHY_EMPTY], ring: B[WHY_RING], foreign: B[WHY_ROGUE] }, rows };
    }

    // ---- the renderer's wrappers: the same calls, counted and timed ------------------------------------------
    function attach(renderer, probe) {
      if (probe) { rec.probe = probe.frame || null; rec.info = probe.info || null;
                   rec.flight = probe.flight || null; rec.spec = probe.spec || null; }   // G3322: the flight's description, the build's spec
      if (!renderer || rec.renderer) return api;
      rec.renderer = renderer;
      // PERF-TRACE: the uploads' diagnostic (?recup=1, program_id.js section 3): whose buffers and textures are marked for the GPU each frame
      try { rec.traffic = (W.PROGRAMS && W.PROGRAMS.traffic && W.PROGRAMS.trafficOn && W.THREE) ? W.PROGRAMS.traffic(W.THREE, () => fi) : null; } catch (e) { rec.traffic = null; }
      try {
        const orig = renderer.render;
        if (typeof orig === 'function' && renderer.info && renderer.info.render) {
          renderer.render = function (scene, camera) {
            // PERF-TRACE: the program registry (program_id.js) - a render that MADE programs (late ones) is asked whose they are
            const PID = rec.pid;
            let r;
            if (PID) { PID.inRender++; try { r = orig.call(this, scene, camera); } finally { PID.inRender--; } PID.rendered(scene); }
            else r = orig.call(this, scene, camera);
            if (open) { const I = renderer.info.render; calls += I.calls; tris += I.triangles; }
            return r;
          };
        }
      } catch (e) {}
      try {   // G1340: every program three makes, for the watchdog
        const A = renderer.info && renderer.info.programs;
        if (A && !A.__frw) { A.__frw = 1; const push = A.push; A.push = function (p) { try { newProgram(p); if (rec.pid) rec.pid.created(p); } catch (e) {} return push.apply(this, arguments); }; }
      } catch (e) {}
      try {
        const sm = renderer.shadowMap;
        if (sm && typeof sm.render === 'function') {
          const origS = sm.render;
          sm.render = function (a, b, c) { const PID = rec.pid; push(S.shadow); if (PID) PID.inShadow++; try { return origS.call(this, a, b, c); } finally { if (PID) PID.inShadow--; pop(); } };
        }
      } catch (e) {}
      // LOG-CENSUS (A0 12 Dec, the user: "update the logging method"): WHOSE ARE THE DRAWS. Every 10 s one whole frame's draws
      // are counted per owner (program_id.js ownersOf - the material's owner, as the program rows name it; else the object's
      // named parents), the shadow pass apart, with the geometry and texture bytes those draws hold (each counted once per
      // census). One 'census' event: { main: [[pass, owner, draws, triangles, geoKB, texKB]] (the top 30 by triangles; pass = the
      // render target: 'screen', its texture's name, else 'rt WxH'), passes: { pass: [draws, triangles, w, h, msaa] }, shadow:
      // [[owner, draws, triangles]] (the top 12), tot: {...}, mem: renderer.info.memory, progs }. ?reccensus=0 turns it off.
      // The cost: one Map add a draw on the census frame only (no GL call, no scene walk).
      try {
        const rbd = renderer.renderBufferDirect, sm2 = renderer.shadowMap;
        if (!/[?&]reccensus=0(?:&|$)/.test(q) && typeof rbd === 'function') {
          const OWN = W.PROGRAMS && W.PROGRAMS.ownersOf, keyOf = new WeakMap();
          const TEXK = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap', 'bumpMap', 'displacementMap', 'lightMap', 'envMap'];
          let cen = null, cenAt = -1e9, inSh = 0;
          const nameOf = o => {
            let k = keyOf.get(o); if (k) return k;
            let s = '', p = o, d = 0; while (p && d++ < 4) { if (p.name) s = s ? p.name + '/' + s : p.name; p = p.parent; }
            k = (s || o.type || '?').replace(/[#_ :.-]?\d+(?=\/|$)/g, ''); keyOf.set(o, k); return k;
          };
          const texBytes = t => {
            if (!t || !t.isTexture || cen.tex.has(t)) return 0; cen.tex.add(t);
            if (t.mipmaps && t.mipmaps.length && t.mipmaps[0].data) { let b = 0; for (const m of t.mipmaps) b += m.data ? m.data.byteLength : 0; return b; }
            const im = t.image || {}, w = im.width || im.videoWidth || 0, h = im.height || im.videoHeight || 0, dpt = im.depth || 1;
            return w * h * dpt * 4 * (t.generateMipmaps ? 1.33 : 1);
          };
          const flush = () => {
            const top = (m, n, f) => Array.from(m.entries()).sort((a, b) => b[1][1] - a[1][1]).slice(0, n).map(([k, v]) => [k].concat(f(v)));
            const M = renderer.info && renderer.info.memory;
            event('census', cen.t0, null, { main: top(cen.main, 30, v => [v[0], Math.round(v[1]), Math.round(v[2] / 1024), Math.round(v[3] / 1024)]).map(r => r[0].split(' | ').concat(r.slice(1))),
              passes: Object.fromEntries(Array.from(cen.pass.entries()).map(([k, v]) => [k, [v[0], Math.round(v[1]), v[2], v[3], v[4]]])),
              shadow: top(cen.sh, 12, v => [v[0], Math.round(v[1])]),
              tot: { draws: cen.d, tris: Math.round(cen.tr), shDraws: cen.sd, shTris: Math.round(cen.st), geoMB: +(cen.gb / 1048576).toFixed(1), texMB: +(cen.tb / 1048576).toFixed(1) },
              mem: M ? { geometries: M.geometries, textures: M.textures } : null, progs: renderer.info && renderer.info.programs ? renderer.info.programs.length : null });
            cen = null;
          };
          renderer.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
            try {
              if (cen && cen.f !== fi) flush();
              if (!cen && open && clock() - cenAt >= 10000) { cenAt = clock(); cen = { f: fi, t0: cenAt, main: new Map(), sh: new Map(), pass: new Map(), geo: new Set(), tex: new Set(), d: 0, tr: 0, sd: 0, st: 0, gb: 0, tb: 0 }; }
              if (cen && memory) memory.attributeDraw(geometry, material);
              if (cen && geometry && object) {
                const g = geometry, pos = g.attributes && g.attributes.position;
                let n = g.index ? g.index.count : (pos ? pos.count : 0);
                if (group) n = Math.min(n, group.count); if (g.drawRange) n = Math.min(n, g.drawRange.count);
                const inst = object.isInstancedMesh ? object.count : (g.isInstancedBufferGeometry ? (isFinite(g.instanceCount) ? g.instanceCount : 1) : 1);
                const tr = object.isMesh || object.isSkinnedMesh ? n / 3 * inst : 0;
                const ow = (object.userData && object.userData.censusOwner) || (OWN && material && OWN(material)[0]) || nameOf(object);   // CENSUS-FIELD: a mesh's own label first (cover_ring's grass field / lawn)
                if (inSh) { const r = cen.sh.get(ow) || [0, 0]; r[0]++; r[1] += tr; cen.sh.set(ow, r); cen.sd++; cen.st += tr; }
                else {
                  const rt = renderer.getRenderTarget ? renderer.getRenderTarget() : null;
                  const pn = !rt ? 'screen' : ((rt.texture && rt.texture.name) || 'rt ' + rt.width + 'x' + rt.height);
                  const pr = cen.pass.get(pn) || [0, 0, rt ? rt.width : 0, rt ? rt.height : 0, rt ? (rt.samples || 0) : 0]; pr[0]++; pr[1] += tr; cen.pass.set(pn, pr);
                  const mk = pn + ' | ' + ow, r = cen.main.get(mk) || [0, 0, 0, 0]; r[0]++; r[1] += tr; cen.d++; cen.tr += tr;
                  if (!cen.geo.has(g)) { cen.geo.add(g); let b = g.index && g.index.array ? g.index.array.byteLength : 0; for (const k in g.attributes) { const a = g.attributes[k]; b += a && a.array ? a.array.byteLength : 0; } r[2] += b; cen.gb += b; }
                  if (material) { let b = 0; for (const k of TEXK) b += texBytes(material[k]);
                    const U = material.uniforms; if (U) for (const k in U) { const v = U[k] && U[k].value; if (v && v.isTexture) b += texBytes(v); }
                    r[3] += b; cen.tb += b; }
                  cen.main.set(mk, r);
                }
              }
            } catch (e) { cen = null; }
            return rbd.apply(this, arguments);
          };
          if (sm2 && typeof sm2.render === 'function') { const o2 = sm2.render; sm2.render = function () { inSh++; try { return o2.apply(this, arguments); } finally { inSh--; } }; }
        }
      } catch (e) {}
      try {
        const gl = renderer.getContext ? renderer.getContext() : null;
        if (gl && typeof gl.linkProgram === 'function' && !renderer.isWebGPURenderer) {
          wrapGL(gl);
          if (!/[?&]recmem=0(?:&|$)/.test(q)) {
            memory = trackMemory(gl, renderer);
            if (W.setInterval) W.setInterval(() => memoryEvent('interval'), 10000);
          }
        }
      } catch (e) {}
      return api;
    }
    function wrapGL(gl) {
      rec.gl = gl;
      // GARAGE-LINK (A0 24 Oct; HWCOV): THE GPU'S NAME IS ASKED ONCE, HERE - the context is new and the GPU idle. header() asked
      // gl.getParameter six times on every write of the session's header (when the boot's log grew, every 30 s): each a call the
      // page waits on, and at the garage boot's end - the GPU busy linking the programs - one header() held the page 2.2 s
      // (the boot profile: flush > head > header, 2184 ms self)
      try {
        const dbg = gl.getExtension('WEBGL_debug_renderer_info');
        rec.gpuInfo = { vendor: gl.getParameter(gl.VENDOR), renderer: gl.getParameter(gl.RENDERER),
          unmaskedVendor: dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : null, unmaskedRenderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : null,
          version: gl.getParameter(gl.VERSION), maxTex: gl.getParameter(gl.MAX_TEXTURE_SIZE) };
      } catch (e) { rec.gpuInfo = null; }
      // the shader links: the call, and the page held while three first asks for the link's status
      const link = gl.linkProgram, infoLog = gl.getProgramInfoLog, param = gl.getProgramParameter;
      // PERF-TRACE (22 Nov): PROGRAM IDENTITY. program_id.js keeps one row a link - this link's number -> three's program ->
      // its material's declared owner, and the bracket of its readiness as THREE'S OWN poll saw it (COMPLETION_STATUS_KHR
      // through the wrapper below: no GL call is added). null under ?progid=0, and where the file is not loaded (a gate)
      let PID = null;
      try { PID = rec.pid = (W.PROGRAMS && W.PROGRAMS.hook && rec.renderer) ? W.PROGRAMS.hook(rec.renderer, gl, clock, event) : null; } catch (e) { PID = rec.pid = null; }
      const DONE = 0x91B1;                             // KHR_parallel_shader_compile COMPLETION_STATUS_KHR (three's isReady)
      let linkN = 0;
      const waiting = new WeakSet();
      gl.linkProgram = function (p) {
        const t = clock(); push(S.shader);
        try { return link.call(gl, p); } finally { pop(); const d = clock() - t; linkN++; waiting.add(p); event('link', t, d, linkN); if (PID) PID.linked(p, linkN, t, d); }
      };
      const held = (fn, p, a) => {
        if (!waiting.has(p)) return fn.call(gl, p, a);
        waiting.delete(p);
        const t = clock(); push(S.shader);
        try { return fn.call(gl, p, a); } finally { pop(); const d = clock() - t; NP.waitMs += d; const n = PID ? PID.waited(p, t, d) : null; if (d > 1) event('linkwait', t, d, n); }
      };
      gl.getProgramInfoLog = function (p) { return held(infoLog, p); };
      const LS = gl.LINK_STATUS;
      gl.getProgramParameter = function (p, pn) {
        if (pn === LS) return held(param, p, pn);
        const r = param.call(gl, p, pn);
        if (pn === DONE && PID) PID.polled(p, r, clock());   // three asked whether the link is done: its answer, and when
        return r;
      };
      // PERF-TRACE: the creation calls of textures and buffers, timed and sized (see UP). `arguments` is passed through
      // whole: these calls are overloaded by their argument COUNT, and they are rare (a frame that makes no new GPU data
      // calls none). bufferSubData - every frame's updates - gets no clock: a count and its bytes, on the two forms three calls
      const dim = o => (o && o.width && o.height) ? o.width * o.height : 0, blen = o => (o && o.byteLength) || 0;
      const SIZE = { texImage2D: a => (a.length >= 9 ? a[3] * a[4] : dim(a[5])), texSubImage2D: a => (a.length >= 9 ? a[4] * a[5] : dim(a[6])), texImage3D: a => a[3] * a[4] * a[5],
        texSubImage3D: a => a[5] * a[6] * a[7], texStorage2D: a => a[3] * a[4], texStorage3D: a => a[3] * a[4] * a[5] };
      // (?recup=1: each upload is also handed to the registry's GL-level table with the object it was read FROM - the pixels'
      //  array, the image - which is how an upload three does not manage, the skin's raw GL, gets a row. One null test a call otherwise.)
      const SRCI = { texImage2D: a => (a.length >= 9 ? 8 : 5), texSubImage2D: a => (a.length >= 9 ? 8 : 6), texImage3D: () => 9, texSubImage3D: () => 10 };
      const upTex = name => { const f = gl[name], sz = SIZE[name], si = SRCI[name], cmp = /^compressed/.test(name); if (typeof f !== 'function') return;
        gl[name] = function () { const t = clock(); try { return f.apply(gl, arguments); } finally { const d = clock() - t; UP.ms += d; UP.n++; UP.texN++; UP.texMs += d; let by = 0;
          if (cmp) { by = blen(arguments[arguments.length - 1]) || blen(arguments[arguments.length - 3]); UP.cmpB += by; } else { const px = sz ? sz(arguments) : 0; if (px === px) { UP.texPx += px; by = px * 4; } }
          if (rec.traffic) rec.traffic.gl('tex', si ? arguments[si(arguments)] : null, by, name); } }; };
      try {
        for (const n of ['texImage2D', 'texSubImage2D', 'texImage3D', 'texSubImage3D', 'compressedTexImage2D', 'compressedTexSubImage2D', 'compressedTexImage3D', 'compressedTexSubImage3D', 'texStorage2D', 'texStorage3D']) upTex(n);
        const bd = gl.bufferData, gm = gl.generateMipmap, bs = gl.bufferSubData;
        if (typeof bd === 'function') gl.bufferData = function (a, b) { const t = clock(); try { return bd.apply(gl, arguments); } finally { const d = clock() - t; UP.ms += d; UP.n++; UP.bufN++; UP.bufMs += d; const by = typeof b === 'number' ? b : blen(b); UP.bufB += by; if (rec.traffic) rec.traffic.gl('buf', typeof b === 'number' ? null : b, by, 'bufferData'); } };
        if (typeof gm === 'function') gl.generateMipmap = function (a) { const t = clock(); try { return gm.call(gl, a); } finally { const d = clock() - t; UP.ms += d; UP.n++; UP.mipN++; UP.mipMs += d; } };
        if (typeof bs === 'function') gl.bufferSubData = function (a, b, c, d, e) {
          UP.subN++;
          const by = arguments.length > 3 && e ? e * ((c && c.BYTES_PER_ELEMENT) || 1) : blen(c); UP.subB += by;
          if (rec.traffic) rec.traffic.gl('buf', c, by, 'bufferSubData');
          if (arguments.length > 3) return bs.call(gl, a, b, c, d, e);
          return bs.call(gl, a, b, c);
        };
      } catch (e) {}
      // the GPU timer: ours, and a watch on everyone else's
      let ext = null;
      try { if (!NOGPU && !opt.noGpu) ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'); } catch (e) {}
      if (ext && typeof gl.beginQuery === 'function') {
        const G = rec.gpu, TE = ext.TIME_ELAPSED_EXT;
        G.gl = gl; G.ext = ext; G.begin = gl.beginQuery; G.end = gl.endQuery;
        gl.beginQuery = function (target, qy) { if (target === TE) foreignBegin(); return G.begin.call(gl, target, qy); };
        gl.endQuery = function (target) { if (target === TE && G.open > 0) G.open--; return G.end.call(gl, target); };
      }
    }

    // ---- the meter's numbers: the rendered frames of the last 2 s of wall time (a hidden gap left out) --------
    const scratch = new Float64Array(1024);
    const st = { fps: 0, med: 0, p90: 0, max: 0, n: 0, cap: 0, steps: 0, work: 0, gpu: NaN, freezes: 0, lastFreezeMs: 0, frames: 0 };
    function stats(winMs) {
      winMs = winMs || 2000;
      let n = 0, sum = 0, mx = 0, wk = 0, gp = NaN;
      const tEnd = fi ? ringT[(fi - 1) & (N - 1)] : 0;
      for (let k = 1; k <= Math.min(fi, N, 1024); k++) {
        const j = ((fi - k) & (N - 1)) * NC;
        if (tEnd - ringT[(fi - k) & (N - 1)] >= winMs) break;
        const fl = ringF[j + C.flags], dt = ringF[j + C.dt];
        if (!(dt === dt) || (fl & F.away)) continue;
        scratch[n++] = dt; sum += dt; if (dt > mx) mx = dt;
        if (n === 1) st.steps = ringF[j + C.taken];
        wk += ringF[j + C.work];
        const g = ringF[j + C.gpu]; if (g === g && !(gp === gp)) gp = g;
      }
      st.n = n; st.frames = fi;
      if (!n) { st.fps = 0; st.med = st.p90 = st.max = 0; return st; }
      const v = scratch.subarray(0, n); v.sort();
      st.fps = n * 1000 / sum; st.med = v[n >> 1]; st.p90 = v[Math.min(n - 1, Math.floor(n * 0.9))]; st.max = mx;
      st.work = wk / n; st.gpu = gp; st.cap = lastCap; st.freezes = freezes;
      return st;
    }

    // ---- the log: rows and events out --------------------------------------------------------------------------
    const STORE_EST = { at: -1e9, when: 0, usage: 0, quota: 0 };   // BENCH-LOG-1: the storage estimate's last answer
    function header() {
      const H = {
        // G3322: v2 = the flight's columns (hdg ... wdir, `units`), the 'flight' and 'wind' events, the header's flight and
        // build spec. A reader takes a v1 log as it always did: every column is read BY NAME off `cols`, a missing one is NaN
        format: 'flydiy-flightlog', v: 2, sid: rec.sid, started: rec.started, saved: new Date().toISOString(),
        timeOrigin: perf.timeOrigin || null,
        build: W.FLYDIY_BUILD || null, core: W.FLYDIY_CORE_SHA || null,
        server: (W.STORAGE && W.STORAGE.S && W.STORAGE.S.server) || null, version: REC_VERSION,
        world: W.FLYDIY_WORLD || null, url: (W.location && (W.location.pathname + W.location.search)) || null,
        ua: (W.navigator && W.navigator.userAgent) || null,
        cores: (W.navigator && W.navigator.hardwareConcurrency) || null, memGB: (W.navigator && W.navigator.deviceMemory) || null,
        screen: W.screen ? { w: W.screen.width, h: W.screen.height, availW: W.screen.availWidth, availH: W.screen.availHeight } : null,
        window: { w: W.innerWidth, h: W.innerHeight, sy: Math.round(W.scrollY || 0),   // WS-827: the page's scroll, the visible area and its zoom, the pins (welcome.js FLYDIY_PIN)
          vv: (() => { try { const v = W.visualViewport; return v ? { w: Math.round(v.width), h: Math.round(v.height), top: Math.round(v.offsetTop), scale: +v.scale.toFixed(3) } : null; } catch (e) { return null; } })(),
          pin: (() => { try { return W.FLYDIY_PIN ? W.FLYDIY_PIN() : null; } catch (e) { return null; } })() }, dpr: W.devicePixelRatio || 1,
        cols: COLS, slots: SLOTS, flags: F, fewDrawsUnder: FEW_DRAWS, freezeMs: FREEZE_MS, codes: names, units: UNITS,
        sceneDetail: detail ? detail.meta() : null,
        frames: fi, ring: N, events: events.length, eventsDropped: evDropped, revealAt,
        overhead: { frameUsMean: sampN ? +(V[SAMP_SUM] / sampN * 1000).toFixed(1) : null, frameUsMax: +(V[SAMP_MAX] * 1000).toFixed(1), sampled: sampN,
          gpuTimerUsMean: sampN ? +(V[SAMP_GL_SUM] / sampN * 1000).toFixed(1) : null,
          endUsMean: selfN ? +(V[SELF_US] / selfN).toFixed(2) : null, endUsMax: +V[SELF_MAX].toFixed(1), frames: selfN },
        gpuTimer: rec.gpu.ext ? { ok: rec.gpu.ok, disjoint: rec.gpu.bad, foreignFrames: rec.gpu.foreign,
          requested: rec.gpu.req, coverage: rec.gpu.req ? +(rec.gpu.ok / rec.gpu.req).toFixed(3) : null, subsystemFrames: rec.gpu.subF, rogue: rec.gpu.rogue, nested: rec.gpu.nest,
          byPass: PASS ? { every: PASS.every, frames: PASS.ok, lost: PASS.lost, disjoint: PASS.bad, segMax: PASS.segMax, lostBy: PASS.lostBy.slice() } : null } : null,
        programs: rec.pid ? rec.pid.summary() : null,   // PERF-TRACE: the program registry's count (owned / unowned / seen ready / drawn) and its own cost
        // PERF-TRACE: the GPU data of the whole run - the frames (and gaps) that made or updated any, and the totals
        gpuData: { frames: UPT[0], texCalls: UPT[1], texMs: Math.round(UPT[2]), megapixels: Math.round(UPT[3]), compressedMB: Math.round(UPT[4] / 1048576), bufferCalls: UPT[5], bufferMs: Math.round(UPT[6]),
          bufferMB: Math.round(UPT[7] / 1048576), updateCalls: UPT[8], updateMB: Math.round(UPT[9] / 1048576) },
        glLoss: typeof GLL !== 'undefined' && (GLL.lost.length || GLL.restored.length || GLL.before) ? { lost: GLL.lost.slice(), restored: GLL.restored.slice(), before: GLL.before } : null,   // GL-LOSS
        seen: typeof VIS !== 'undefined' ? { start: VIS.start, now: seenNow(), hidden: VIS.hidden, blurs: VIS.blur, away: VIS.away.slice() } : null,   // PERF-TRACE: the page's visibility and focus; WS-832: each time away (ms, the graphics kept or lost / restored)
        // WS-832: THIS PAGE IS NEW AFTER A TAB AWAY - the browser threw the last one away while hidden (welcome.js FLYDIY_AWAY: the
        // mark written at hide and still there at this load; wasDiscarded is Chrome's own word, navType the load's kind)
        back: (() => { try { const a = W.FLYDIY_AWAY, n = W.performance && W.performance.getEntriesByType && W.performance.getEntriesByType('navigation')[0];
          return { thrownAway: !!a, awayS: a ? Math.round((Date.now() - a.at) / 1000) : null, wasIn: a ? (a.flight ? 'flight' : a.garage ? 'garage' : a.mode) : null,
            wasDiscarded: W.document && 'wasDiscarded' in W.document ? !!W.document.wasDiscarded : null, navType: n ? n.type : null }; } catch (e) { return null; } })(),
        workers: typeof WK !== 'undefined' && WK.on ? wkRows(false) : null,   // PERF-TRACE: every Worker made, by name, with its traffic's totals (the buckets are the log's `workers`)
        // SND-LOG (the user 22 Dec: 'the logs should account for the sound as well'): the sound's whole state at its start (the
        // gesture's unlock) and now - the context, the worklet (and why not), every volume and switch, the music, the station
        audio: (() => { try { const A = W.AUDIO; return A && A.logState ? { start: A.logStart || null, now: A.logState() } : null; } catch (e) { return null; } })(),
      };
      const R = rec.renderer;
      if (R && R.domElement) H.canvas = { w: R.domElement.width, h: R.domElement.height, cssW: R.domElement.clientWidth, cssH: R.domElement.clientHeight, pixelRatio: R.getPixelRatio ? R.getPixelRatio() : null };
      if (rec.gpuInfo) H.gpu = Object.assign({}, rec.gpuInfo);   // (GARAGE-LINK: asked once, in wrapGL - no GL call here)
      try { if (W.GFX && W.GFX.get) H.gfx = W.GFX.get(); } catch (e) {}
      // VRAM-3b: the far trees' cards this load builds (px), the row and the card's memory by its name (GB) - the 1024 / 512 choice
      try { if (W.GFX && W.GFX.budget) { const b = W.GFX.budget(); H.farTrees = { px: 8 * (b.impTile > 0 ? b.impTile : 128), row: b.farTrees || null, cardGB: b.card || null }; } } catch (e) {}
      try { if (W.GFX && W.GFX.mem) H.litePics = { on: W.MEM_TRIAL ? !!W.MEM_TRIAL('tex') : null, row: W.GFX.get().litePics || null }; } catch (e) {}   // MEM-PRESETS: did this load take the lighter pictures
      // WS-402: the island's files as the server gave them - asked, refused once, asked again, never came, and the prepared ground's cells
      // this load did without (worked out in the game) - for the page and its two workers
      try { const M = W.FLYDIY_SIMW && W.FLYDIY_SIMW.state ? W.FLYDIY_SIMW.state() : null, K = W.HOUSE_WORKER && W.HOUSE_WORKER.stats ? W.HOUSE_WORKER.stats() : null;
            H.worldFetch = { page: W.FLYDIY_WORLD_FETCH || null, flight: M && M.fetched || null, houses: K && K.fetched || null }; } catch (e) {}
      try { if (W.FLYDIY_PACE && W.FLYDIY_PACE.state) H.pace = W.FLYDIY_PACE.state(); } catch (e) {}
      try { if (W.FLYDIY_AA && W.FLYDIY_AA.tier) H.aa = W.FLYDIY_AA.tier(); } catch (e) {}
      try { if (W.POST_FX && W.POST_FX.catcher) H.catcher = W.POST_FX.catcher.summary(); } catch (e) {}   // G1357: the frame catcher's count and its own cost
      try { if (rec.info) H.aircraft = rec.info(); } catch (e) {}
      // BENCH-LOG-1 (A0 9 Dec, the Steam specs: the disk a player needs): the origin's storage as the browser estimates it - the
      // last answer (asked at most every 30 s, never awaited: header() stays synchronous)
      try { const N = W.navigator; if (N && N.storage && N.storage.estimate && !(STORE_EST.at > now() - 30000)) { STORE_EST.at = now(); N.storage.estimate().then(v => { STORE_EST.usage = v.usage; STORE_EST.quota = v.quota; STORE_EST.when = now(); }, () => {}); }
            if (STORE_EST.when) H.storage = { usage: STORE_EST.usage, quota: STORE_EST.quota, at: Math.round(STORE_EST.when) }; } catch (e) {}
      // G3322: THE FLIGHT (the last one begun, as it began; else the page's state now) and how many this session flew -
      // the route, the pilot, the day and its wind, damage, the build's identity (tools/log_replay.js reads it) - and the
      // BUILD'S SPEC as flown, so a user's log is a test case even for an aeroplane that lives only in their browser
      // (~20 kB; a spec over 256 kB is left out and the hash still names it). The header is written every 30 s at most
      // (the store's head()) and on a save: none of this is on the frame's path.
      H.flights = flightN;
      try { H.flight = lastFlight || (rec.flight ? rec.flight() : null); } catch (e) {}
      try { if (rec.spec) { const s = rec.spec(); if (s && JSON.stringify(s).length < 262144) H.buildSpec = s; } } catch (e) {}
      if (W.BOOT) H.boot = { t0: W.BOOT.t0, state: W.BOOT.state, log: W.BOOT.log };
      return H;
    }
    const r2 = x => (x === x ? Math.round(x * 100) / 100 : null);
    // rows [a, b) of the frame counter from the ring as columnar JSON text
    function rowsJSON(a, b, parts) {
      parts.push('"t":[');
      for (let f = a; f < b; f++) parts.push((f > a ? ',' : '') + r2(ringT[f & (N - 1)]));
      parts.push(']');
      for (let c = 0; c < NC; c++) {
        parts.push(',"' + COLS[c] + '":[');
        let s = '';
        for (let f = a; f < b; f++) { s += (f > a ? ',' : '') + r2(ringF[(f & (N - 1)) * NC + c]); if (s.length > 65536) { parts.push(s); s = ''; } }
        parts.push(s + ']');
      }
      return parts;
    }
    // the log as a list of strings (a Blob's parts; one string would be tens of MB)
    function logParts() {
      const a = Math.max(0, fi - N);
      const parts = ['{"header":', JSON.stringify(header()), ',"frames":{'];
      parts.push('"n":' + (fi - a) + ',"first":' + a + ',');
      rowsJSON(a, fi, parts);
      // PERF-TRACE: the programs' table (program_id.js: owner, fingerprint, sizes, #defines, the readiness bracket) - asked
      // FIRST: it closes the rows still waiting for their owner, which are events
      let progs = null; try { progs = rec.pid ? rec.pid.table(true) : null; } catch (e) {}
      let upl = null; try { upl = rec.traffic && W.PROGRAMS && W.PROGRAMS.uploads ? W.PROGRAMS.uploads() : null; } catch (e) {}
      let prem = null; try { const ST = W.WORLD && W.WORLD.premises && W.WORLD.premises.streamState; if (ST) prem = { slow: ST.slow || null, worst: ST.worst || null }; } catch (e) {}
      // ... and THE NETWORK, as the browser timed it (resource timing: [name, start ms, end ms, KB, kind]) - the loading
      // timeline's lane (tools/load_timeline.js), on this log's own clock. Read here, at the save; nothing during the frames
      let resrc = null; try { resrc = perf.getEntriesByType ? perf.getEntriesByType('resource').map(r => [String(r.name).replace(/^https?:\/\/[^/]+\//, '').replace(/\?.*$/, '').slice(-90),
        Math.round(r.startTime), Math.round(r.responseEnd), Math.round((r.transferSize || r.encodedBodySize || 0) / 1024), r.initiatorType || '',
        // BENCH-LOG-1 (PERF-LEAD 9 Dec, A0: the 1060's failing SSD - a disk stall must read as a slow CACHE read, not the game): the bytes
        // over the wire (0 = a cache served it) and 'sw' where the service worker answered
        Math.round(r.transferSize || 0), r.workerStart > 0 ? 'sw' : '']) : null; } catch (e) {}
      let wks = null; try { wks = typeof WK !== 'undefined' && WK.on ? wkRows(true) : null; } catch (e) {}   // PERF-TRACE: the workers' traffic in 250 ms buckets
      parts.push('},"events":' + JSON.stringify(events) + ',"programs":' + JSON.stringify(progs) + ',"resources":' + JSON.stringify(resrc) + ',"premises":' + JSON.stringify(prem) + ',"uploads":' + JSON.stringify(upl) +
        ',"workers":' + JSON.stringify(wks) + ',"laps":' + JSON.stringify(lapsTable()) + (PASS ? ',"gpuPasses":' + JSON.stringify(passTable()) : '') + '}');
      return parts;
    }
    // a chunk's rows as a plain record (IndexedDB)
    function chunkRec(k, n) {
      const a = k * CHUNK, m = n == null ? CHUNK : n;
      return { sid: rec.sid, k, n: m, first: a, t: ringT.slice(a & (N - 1), (a & (N - 1)) + m), f: ringF.slice((a & (N - 1)) * NC, ((a & (N - 1)) + m) * NC) };
    }
    let chunkSink = null;
    function chunkDone(k) { if (chunkSink) chunkSink(k); }
    function eventsSince() { const out = events.slice(evSaved); evSaved = events.length; return out; }

    // These inclusive sub-times overlap the existing scene slot; never add them to it.
    // One bounded recorder event per sampled frame; no GL calls or logging I/O here.
    const detail = detailOn ? {
      begin() {
        if (!open || fi % 31 !== 0) return false;
        const t = clock(); detailCost[0] = detailCost[1] = t;
        detailCost[2] = clock() - t;
        return true;
      },
      lap(slot) {
        const t = clock(); detailTimes[slot] = t - detailCost[0]; detailCost[0] = t;
        if (slot === 5) event('sceneDetail', detailCost[1], t - detailCost[1],
          [fi, detailTimes[0], detailTimes[1], detailTimes[2], detailTimes[3], detailTimes[4], detailTimes[5]]);
        detailCost[2] += clock() - t;
        if (slot === 5) {
          detailCost[3] += detailCost[2]; detailCost[4] = Math.max(detailCost[4], detailCost[2]); detailCost[5]++;
        }
      },
      meta: () => ({ everyFrames: 31, units: 'ms, inclusive; overlaps scene',
        event: 'sceneDetail', columns: ['frame', 'pose', 'contact', 'damage', 'camera', 'meshes', 'water'],
        samples: detailCost[5], selfUsMean: detailCost[5] ? detailCost[3] * 1000 / detailCost[5] : 0,
        selfUsMax: detailCost[4] * 1000 })
    } : null;
    const api = {
      SLOTS, S, COLS, C, F, N, CHUNK, rec, sceneDetail: detail,
      attach, begin, end, lap, push, pop, notShown, event, stats, header, logParts, chunkRec, eventsSince, reveal, gpuMay, gpuMark, passTable, town, cover,
      codeOf, names,
      get frame() { return fi; }, get open() { return open; }, get events() { return events; },
      set chunkSink(fn) { chunkSink = fn; },
      get freezes() { return freezes; },
      val: (f, c) => ringF[(f & (N - 1)) * NC + c],
      eventsTail: n => events.slice(-Math.max(1, n | 0 || 50)),   // WS-160b: the last n events as written (a gate's read; nothing kept)
      self: () => ({ n: selfN, usMean: selfN ? V[SELF_US] / selfN : 0, usMax: V[SELF_MAX], frameUsMean: sampN ? V[SAMP_SUM] / sampN * 1000 : 0, frameUsMax: V[SAMP_MAX] * 1000, sampled: sampN, gpuTimerUsMean: sampN ? V[SAMP_GL_SUM] / sampN * 1000 : 0 }),
      row: f => { const j = (f & (N - 1)) * NC, o = { t: ringT[f & (N - 1)] }; for (let c = 0; c < NC; c++) o[COLS[c]] = ringF[j + c]; return o; },
    };
    return api;
  }

  // the page hidden / shown: an event, and the store flushed on the way out (the log of a tab closed while hidden)
  if (W.document && W.document.addEventListener) {
    W.document.addEventListener('visibilitychange', () => {
      const h = !!W.document.hidden;
      if (h) { VIS.hidden++; VIS.at = Date.now(); VIS.gl0 = GLL.lost.length + '/' + GLL.restored.length; }
      // WS-832: each time away, how long and what came back (the graphics lost / given back while away, or after)
      else if (VIS.at) { const ms = Date.now() - VIS.at, gl = GLL.lost.length + '/' + GLL.restored.length;
        if (VIS.away.length < 40) VIS.away.push({ ms, gl: gl === VIS.gl0 ? 'kept' : 'lost/restored ' + VIS.gl0 + ' -> ' + gl }); VIS.at = 0; }
      REC.event('vis', null, null, h ? 'hidden' : 'visible');
      if (h && STORE) STORE.flush(true);
    });
  }

  // PERF-TRACE (22 Nov; PERF-LEAD): WAS THE PAGE SEEN? A hidden or unfocused page is throttled by the browser and its
  // frames mean nothing. The page's visibility and focus at this script, and now (the header's `seen`), with how often
  // it was hidden and lost the focus in between ('vis' and 'focus' events say when).
  const seenNow = () => { try { const d = W.document; return d ? { state: d.visibilityState || null, focus: typeof d.hasFocus === 'function' ? !!d.hasFocus() : null } : null; } catch (e) { return null; } };
  const VIS = { start: seenNow(), hidden: 0, blur: 0, at: 0, gl0: '', away: [] };
  // GL-LOSS (10 Dec): the graphics card lost and given back, in the header (read without the events). `before`: a loss in the
  // session BEFORE this one - the player reloads after a loss, so the log they then save is the next session's
  const GLL = { lost: [], restored: [], before: null }, GLKEY = 'flydiy.gl.lost';

  // PERF-TRACE (22 Nov): THE WORKERS. A loading step that waits on a worker (the houses, the rocks, the flown ground's
  // bake, the flight's physics) left nothing in the log, and the timeline read "not proven" for 20 s of a cold load.
  // Every Worker the page makes is counted from here:
  //   who      the standard `name` option of its constructor (new Worker(url, { name: 'town / houses / builder' }): it
  //            is the worker's self.name and the thread's name in DevTools). A site without one reads UNNAMED, and GATE
  //            PROGRAMS part 9 lists it.
  //   when     made, ended (terminate()), first message sent, last reply
  //   traffic  per 250 ms bucket: messages sent, replies received, the MAIN THREAD's ms inside the reply's handler,
  //            the requests still out at the bucket's end (sent minus received, floored at 0: a worker that answers
  //            twice, or never, makes this a hint and not a count)
  //   'wkmsg'  an event for a reply whose handler held the main thread for 16 ms or more (the freeze ledger's cause)
  // What the worker computed in between is NOT measured: its thread is not ours to read. A step that ends with a
  // worker's reply "ended with <name>'s reply", and no more is claimed.
  // THE COST: one clock read and a bucket update per message sent; two clock reads, a bucket update and one wrapper
  // call per reply. No message is copied, read or delayed. ?recwk=0 leaves the page's Worker untouched (this
  // instrument's own A/B), and so does ?rec=0.
  const WKB = 250, WK_CAP = 16384 * 5, WK = { list: [], on: false };
  const wkBump = (r, col, v, t) => {
    const b = Math.floor(t / WKB), io = r.io; let i = io.length - 5;
    if (i < 0 || io[i] !== b) { if (io.length >= WK_CAP) { r.cut = true; return; } io.push(b, 0, 0, 0, 0); i = io.length - 5; }
    io[i + col] += v; io[i + 4] = r.open;
  };
  const wk1 = x => (x == null ? null : Math.round(x * 10) / 10);
  const wkRows = full => WK.list.map(r => {
    const o = { n: r.n, name: r.name, t: wk1(r.t), end: wk1(r.end), sent: r.out, received: r.in, handlerMs: wk1(r.hMs), handlerMaxMs: wk1(r.hMax), open: r.open, maxOpen: r.maxOpen,
      firstSent: wk1(r.firstOut), lastReply: wk1(r.lastIn), cut: r.cut };
    if (full) { o.bucketMs = WKB; o.io = r.io.map((v, i) => (i % 5 === 3 ? wk1(v) : v)); }   // [bucket, sent, received, handler ms, still out] x n
    return o; });
  try {
    if (!OFF && typeof W.Worker === 'function' && !/[?&]recwk=0(?:&|$)/.test(q)) {
      const Native = W.Worker, NP = Native.prototype;
      const onD = (() => { try { for (let p = NP; p; p = Object.getPrototypeOf(p)) { const d = Object.getOwnPropertyDescriptor(p, 'onmessage'); if (d) return d.set && d.get ? d : null; } } catch (e) {} return null; })();
      const Wrapped = function Worker(url, opts) {
        const w = opts === undefined ? new Native(url) : new Native(url, opts);
        try {
          const r = { n: WK.list.length + 1, name: (opts && typeof opts === 'object' && opts.name) ? String(opts.name).slice(0, 80) : 'UNNAMED', t: now(), end: null,
            out: 0, in: 0, hMs: 0, hMax: 0, open: 0, maxOpen: 0, firstOut: null, lastIn: null, cut: false, io: [] };
          WK.list.push(r);
          REC.event('wk', r.t, null, r.n + ' ' + r.name);
          const post = w.postMessage, term = w.terminate;
          if (typeof post === 'function') w.postMessage = function () {
            const t = now(); r.out++; r.open++; if (r.open > r.maxOpen) r.maxOpen = r.open; if (r.firstOut === null) r.firstOut = t; wkBump(r, 1, 1, t);
            return post.apply(w, arguments); };
          if (typeof term === 'function') w.terminate = function () {
            if (r.end === null) { r.end = now(); REC.event('wkend', r.end, null, r.n + ' ' + r.name); }
            return term.apply(w, arguments); };
          // the replies, counted by a listener of our own (the first one registered: it runs before the site's handler)
          if (typeof w.addEventListener === 'function') w.addEventListener('message', () => { const t = now(); r.in++; if (r.open > 0) r.open--; r.lastIn = t; wkBump(r, 2, 1, t); });
          // ... and the site's own handler, timed (every site sets .onmessage; a site that listens otherwise is counted, not timed)
          if (onD) { let raw = null;
            Object.defineProperty(w, 'onmessage', { configurable: true, enumerable: true, get: () => raw,
              set: fn => { raw = fn; onD.set.call(w, typeof fn !== 'function' ? fn : function () {
                const t0 = now();
                try { return fn.apply(this, arguments); }
                finally { const t1 = now(), ms = t1 - t0; r.hMs += ms; if (ms > r.hMax) r.hMax = ms; wkBump(r, 3, ms, t1); if (ms >= 16) REC.event('wkmsg', t0, ms, r.name); } }); } }); }
        } catch (e) {}
        return w;
      };
      Wrapped.prototype = NP; W.Worker = Wrapped; WK.on = true;
    }
  } catch (e) {}
  // =================================================================================================================
  // THE PAGE'S RECORDER: one, from this script on
  // =================================================================================================================
  // PERF-TRACE (22 Nov; PERF-LEAD): A LONGER RING FOR ONE RUN. ?recring=131072 (or 262144; a power of two, nothing else is
  // taken) keeps that many frames instead of 65 536: a 27-minute scripted journey at 60 fps is 97 000 frames, and its
  // take-off was gone from the log. A frame's record is 216 bytes (52 columns of 4 + its time): 14 MB by default, 28 MB
  // at 131 072, 57 MB at 262 144, allocated once at this line; the saved log grows with it. The default is unchanged.
  const RING = (() => { const m = /[?&]recring=(\d+)(?:&|$)/.exec(q), n = m ? +m[1] : 0; return n === 131072 || n === 262144 ? n : 0; })();
  const REC = make(RING ? { frames: RING } : undefined);
  // the loop's view of it: every hook is a no-op until app.js attaches (and for ever under ?rec=0)
  const NOOP = () => {};
  const API = {
    make, SLOTS, COLS, S: REC.S, F: REC.F, covl: COVL,   // (covl: ?covlayers=1 - the callers time their layers only then)
    attach: (renderer, probe) => OFF ? null : REC.attach(renderer, probe),
    begin: REC.begin, end: REC.end, lap: REC.lap, push: REC.push, pop: REC.pop, town: REC.town, cover: REC.cover, notShown: REC.notShown,   // G3415: the town meter; COVER-LAYERS: cover()
    event: (kind, ms, detail) => REC.event(kind, null, ms, detail),
    // PHONE-EDIT-PERF (D): a garage task by name - the commit, the bench's re-checks - run as fn() and logged as 'gtask'
    // when it took 16 ms or more (the timers after an edit, named in the log). The clock is a rig's real one where it
    // gives one (window.__realNow: the node page's own clock is virtual), as the post chain's
    time: (name, fn) => {
      if (OFF) return fn();
      const clk = W.__realNow || now, t0 = clk();
      try { return fn(); } finally { const ms = clk() - t0; if (ms >= 16) REC.event('gtask', null, ms, name); }
    },
    reveal: how => REC.reveal(how),
    gpuMay: () => OFF || REC.gpuMay(),   // PERF-1 P1: may a subsystem open its GPU timer this frame? (the recorder's arbitration)
    gpuMark: REC.gpuMark,   // PERF-TRACE 9 (?recgpu=pass): a pass begins here - its GL commands get their own GPU timer segment; nothing without the switch
    gpuTimer: on => { if (on !== undefined) REC.rec.gpu.off = !on; return !!REC.rec.gpu.ext && !REC.rec.gpu.off; },   // G1995: the GPU timer on / off, live (the self-test)   // G1995: the flight handed to the player (app.js flRevealStart), screen or none
    stats: w => REC.stats(w), header: () => REC.header(), self: REC.self, events: n => (REC.eventsTail ? REC.eventsTail(n) : []),   // WS-160b
    get off() { return OFF; }, rec: REC,
    save: () => save(null), savePrevious: () => save('previous'), mark: note => mark(note),
    hud: on => hudSet(on), hudOn: () => pref.hud,
    mount: (body, H) => mount(body, H),
    mountMeter: (body, H) => mountMeter(body, H), mountLog: (body, H) => mountLog(body, H),   // G760
  };
  if (OFF) { API.begin = API.end = API.lap = API.push = API.pop = API.town = API.notShown = API.gpuMark = NOOP; }

  // ---- the page's events ------------------------------------------------------------------------------------------
  const ev = (k, t, ms, d) => REC.event(k, t, ms, d);
  // SND-LOG (the user 22 Dec): the sound's buses every 5 s, never per frame - their gains and output levels (audio.js
  // AUDIO.logSample; null before the gesture's context). The other sound facts come as 'snd' events from audio.js itself
  // (a page only: a node rig that loads this file gets no timer to keep it alive)
  if (!OFF && W.document && typeof setInterval === 'function') { const iv = setInterval(() => { try { const A = W.AUDIO, s = A && A.logSample ? A.logSample() : null; if (s) ev('snd', null, null, s); } catch (e) {} }, 5000); if (iv && iv.unref) iv.unref(); }
  // Friendly Welcome (A0, 2026-10-02): a lost / restored WebGL context, logged (the GTX 660 drew 0 frames and the log could
  // not say why); capture on the window catches the canvas's non-bubbling events
  // GL-LOSS (10 Dec, A0: the user tests a GTX 1060): where it happened, on which preset and the browser's own reason beside the
  // canvas; in the header too; written to the store AT ONCE (a dying tab may not live the store's 5 s), and kept for the next
  // session's header (GLL.before)
  try { const b = JSON.parse((W.localStorage && W.localStorage.getItem(GLKEY)) || 'null'); if (b && b.sid && b.sid !== REC.rec.sid) { GLL.before = b; W.localStorage.removeItem(GLKEY); } } catch (e) {}
  const glWhere = () => { try { if (W.BOOT && W.BOOT.state !== 'gone') return 'loading'; const H = W.FLYDIY_HOLDS && W.FLYDIY_HOLDS(); return !H ? 'before the game' : H.inGarage ? 'garage' : 'flight'; } catch (e) { return '?'; } };
  const glEvent = (kind, e) => {
    const t = perf.now(), id = (e.target && e.target.id) || null; let preset = null; try { preset = W.GFX.get().preset; } catch (e2) {}
    const r = { t: Math.round(t), at: new Date().toISOString(), canvas: id, where: glWhere(), preset, why: String(e.statusMessage || '').slice(0, 200) || null };
    ev(kind, t, null, [id || 'a canvas', r.where, preset, r.why].filter(Boolean).join(', '));
    const L = kind === 'contextlost' ? GLL.lost : GLL.restored; if (L.length < 20) L.push(r);
    if (kind === 'contextlost') { try { W.localStorage.setItem(GLKEY, JSON.stringify(Object.assign({ sid: REC.rec.sid, n: GLL.lost.length }, r))); } catch (e2) {} }
    try { if (STORE) STORE.flush(true); } catch (e2) {}
  };
  try { if (!OFF) { W.addEventListener('webglcontextlost', e => glEvent('contextlost', e), true); W.addEventListener('webglcontextrestored', e => glEvent('contextrestored', e), true); } } catch (e) {}
  try {
    if (typeof PerformanceObserver !== 'undefined') {
      const types = PerformanceObserver.supportedEntryTypes || [];
      if (types.indexOf('longtask') >= 0) new PerformanceObserver(l => {
        for (const e of l.getEntries()) {
          const a = e.attribution && e.attribution[0];
          ev('longtask', e.startTime, e.duration, a ? (a.containerType || '') + (a.containerName ? ' ' + a.containerName : '') + (a.containerSrc ? ' ' + a.containerSrc : '') || null : null);
        }
      }).observe({ type: 'longtask', buffered: true });
      // THE LONG ANIMATION FRAME (Chrome 123+): which script held it - the part a long task cannot name
      if (types.indexOf('long-animation-frame') >= 0) new PerformanceObserver(l => {
        for (const e of l.getEntries()) {
          if (e.duration < 100) continue;
          const sc = (e.scripts || []).slice().sort((x, y) => y.duration - x.duration).slice(0, 3)
            .map(s => (s.invoker || '?') + (s.sourceFunctionName ? ' ' + s.sourceFunctionName : '') + (s.sourceURL ? ' @' + String(s.sourceURL).split('/').pop().slice(0, 40) + (s.sourceCharPosition >= 0 ? ':' + s.sourceCharPosition : '') : '') + ' ' + Math.round(s.duration) + 'ms');
          ev('loaf', e.startTime, e.duration, 'blocking ' + Math.round(e.blockingDuration || 0) + 'ms, render ' + Math.round(e.renderStart ? e.startTime + e.duration - e.renderStart : 0) + 'ms' + (sc.length ? '; ' + sc.join('; ') : ''));
        }
      }).observe({ type: 'long-animation-frame', buffered: true });
    }
  } catch (e) {}
  if (W.addEventListener) {
    let errs = 0;
    // G1532b.1 (POTATO-DEEP): the column and, for the first three, the stack - an inlined script's error is a line of index.html
    // (5802 = the whole of three.min.js): without them the user's log could not name the thrower of a per-frame throw
    W.addEventListener('error', e => { if (++errs <= 200) ev('err', null, null, String((e && e.message) || 'error').slice(0, 200) + (e && e.filename ? ' @' + String(e.filename).split('/').pop() + ':' + e.lineno + (e.colno ? ':' + e.colno : '') : '')
      + (errs <= 3 && e && e.error && e.error.stack ? ' | ' + String(e.error.stack).split('\n').slice(1, 7).map(s => s.trim().replace(/https?:\/\/[^ )]*\//g, '')).join(' < ').slice(0, 600) : '')); });
    W.addEventListener('unhandledrejection', e => { if (++errs <= 200) ev('err', null, null, 'rejection: ' + String(e && e.reason && (e.reason.message || e.reason)).slice(0, 200)); });
    W.addEventListener('pagehide', () => { ev('pagehide', null, null, null); if (STORE) STORE.flush(true); });
    W.addEventListener('blur', () => { VIS.blur++; ev('focus', null, null, 'blur'); });
    W.addEventListener('focus', () => { ev('focus', null, null, 'focus'); });
  }
  // PERF-TRACE: the browser keeps 250 resource timings by default and a load fetches more: room for all of them (the log's `resources`)
  try { if (!OFF && perf.setResourceTimingBufferSize) perf.setResourceTimingBufferSize(4000); } catch (e) {}
  ev('script', null, null, 'flight_recorder.js');
  // the server's build (version.json, uncached) for the header, beside the page's own FLYDIY_BUILD
  let REC_VERSION = null;
  if (!OFF && typeof fetch === 'function') { try { fetch('version.json', { cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).then(v => { REC_VERSION = v; }, () => {}); } catch (e) {} }

  // =================================================================================================================
  // THE STORE: IndexedDB, as it goes
  // =================================================================================================================
  const DBN = 'flydiy-flightrec', KEEP = 4, MAX_CHUNKS = 600;
  const STORE = (() => {
    if (OFF || typeof indexedDB === 'undefined' || !indexedDB) return null;
    let db = null, dead = false, written = 0;
    const pend = [];
    try {
      const rq = indexedDB.open(DBN, 1);
      rq.onupgradeneeded = () => { const d = rq.result; d.createObjectStore('sessions'); d.createObjectStore('chunks'); d.createObjectStore('events'); };
      rq.onsuccess = () => { db = rq.result; prune(); while (pend.length) pend.shift()(); };
      rq.onerror = () => { dead = true; };
    } catch (e) { dead = true; }
    const put = (store, key, val) => {
      const go = () => { try { const tx = db.transaction(store, 'readwrite'); tx.objectStore(store).put(val, key); } catch (e) {} };
      if (db) go(); else if (!dead && pend.length < 64) pend.push(go);
    };
    const key = (sid, k) => sid + ':' + String(k).padStart(6, '0');
    let evBatch = 0, headLen = -1, headAt = 0;
    function prune() {
      try {
        const tx = db.transaction('sessions', 'readonly'), rq = tx.objectStore('sessions').getAllKeys();
        rq.onsuccess = () => {
          const old = (rq.result || []).filter(k => k !== REC.rec.sid).sort();
          const drop = old.slice(0, Math.max(0, old.length - (KEEP - 1)));
          if (!drop.length) return;
          const t2 = db.transaction(['sessions', 'chunks', 'events'], 'readwrite');
          for (const sid of drop) {
            t2.objectStore('sessions').delete(sid);
            const range = IDBKeyRange.bound(sid + ':', sid + ':￿');
            t2.objectStore('chunks').delete(range); t2.objectStore('events').delete(range);
          }
        };
      } catch (e) {}
    }
    function head(force) {   // the header: when the boot's log grew, every 30 s, and on the way out
      const bl = W.BOOT && W.BOOT.log ? W.BOOT.log.length : 0, t = now();
      if (!force && bl === headLen && t - headAt < 30000) return;
      headLen = bl; headAt = t;
      try { put('sessions', REC.rec.sid, JSON.parse(JSON.stringify(REC.header()))); } catch (e) {}
    }
    REC.chunkSink = k => {
      if (k >= MAX_CHUNKS) return;
      put('chunks', key(REC.rec.sid, k), REC.chunkRec(k)); written = k + 1;
      const e = REC.eventsSince(); if (e.length) put('events', key(REC.rec.sid, evBatch++), e);
      head(false);
    };
    // the partial chunk (what the ring holds past the last full one), the new events, the header
    function flush(out) {
      if (dead) return;
      const k = REC.frame >> Math.log2(REC.CHUNK), n = REC.frame - k * REC.CHUNK;
      if (k < MAX_CHUNKS && n > 0) put('chunks', key(REC.rec.sid, k), REC.chunkRec(k, n));
      // a full chunk not yet written (the 16-frame delay)
      if (k > written && k - 1 < MAX_CHUNKS) { put('chunks', key(REC.rec.sid, k - 1), REC.chunkRec(k - 1)); written = k; }
      const e = REC.eventsSince(); if (e.length) put('events', key(REC.rec.sid, evBatch++), e);
      head(!!out);
    }
    if (typeof setInterval === 'function') setInterval(() => flush(false), 5000);
    function get(store, keyOrRange) {
      return new Promise(res => {
        if (!db) { res(null); return; }
        try { const rq = db.transaction(store, 'readonly').objectStore(store)[keyOrRange instanceof IDBKeyRange ? 'getAll' : 'get'](keyOrRange); rq.onsuccess = () => res(rq.result); rq.onerror = () => res(null); }
        catch (e) { res(null); }
      });
    }
    function sessions() {
      return new Promise(res => {
        if (!db) { res([]); return; }
        try { const rq = db.transaction('sessions', 'readonly').objectStore('sessions').getAllKeys(); rq.onsuccess = () => res((rq.result || []).sort()); rq.onerror = () => res([]); }
        catch (e) { res([]); }
      });
    }
    return { flush, get, sessions, key, get ready() { return !!db; }, get dead() { return dead; } };
  })();

  // ---- the download --------------------------------------------------------------------------------------------------
  function download(parts, name) {
    const blob = new Blob(parts, { type: 'application/json' });
    const a = W.document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    W.document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    return blob.size;
  }
  const stamp = () => new Date().toISOString().replace(/[-:]/g, '').replace(/\..*/, '');
  // a stored session as columnar JSON: its chunks in order, its events, its header
  function storedParts(sid) {
    const range = IDBKeyRange.bound(sid + ':', sid + ':￿');
    return Promise.all([STORE.get('sessions', sid), STORE.get('chunks', range), STORE.get('events', range)]).then(([H, chunks, evs]) => {
      if (!H) return null;
      chunks = (chunks || []).sort((a, b) => a.k - b.k);
      const COLN = H.cols || REC.COLS, NCOL = COLN.length;
      const parts = ['{"header":', JSON.stringify(H), ',"frames":{'];
      let n = 0; for (const c of chunks) n += c.n;
      parts.push('"n":' + n + ',"first":' + (chunks.length ? chunks[0].first : 0) + ',"t":[');
      const r2 = x => (x === x ? Math.round(x * 100) / 100 : null);
      let first = true;
      for (const c of chunks) { let s = ''; for (let i = 0; i < c.n; i++) { s += (first ? '' : ',') + r2(c.t[i]); first = false; } parts.push(s); }
      parts.push(']');
      for (let col = 0; col < NCOL; col++) {
        parts.push(',"' + COLN[col] + '":[');
        first = true;
        for (const c of chunks) { let s = ''; for (let i = 0; i < c.n; i++) { s += (first ? '' : ',') + r2(c.f[i * NCOL + col]); first = false; } parts.push(s); }
        parts.push(']');
      }
      const all = []; for (const b of (evs || [])) for (const e of b) all.push(e);
      parts.push('},"events":' + JSON.stringify(all) + '}');
      return parts;
    });
  }
  // this session (null) or the one before ('previous'): resolves to { name, bytes } or null
  function save(which) {
    if (which === 'previous') {
      if (!STORE || !STORE.ready) return Promise.resolve(null);
      return STORE.sessions().then(list => {
        const prev = list.filter(s => s !== REC.rec.sid).pop();
        if (!prev) return null;
        return storedParts(prev).then(parts => parts ? { name: 'flydiy-flightlog-' + prev + '.json', bytes: download(parts, 'flydiy-flightlog-' + prev + '.json') } : null);
      });
    }
    // this session: the ring (the last 65 536 frames) - the older chunks of a longer session are in the store
    const name = 'flydiy-flightlog-' + REC.rec.sid + '.json';
    REC.event('save', null, null, name);
    if (STORE) STORE.flush(true);
    const done = parts => ({ name, bytes: download(parts, name) });
    if (REC.frame > REC.N && STORE && STORE.ready) return storedParts(REC.rec.sid).then(p => done(p || REC.logParts()));
    return Promise.resolve(done(REC.logParts()));
  }
  function mark(note) { REC.event('mark', null, null, note || 'the player'); flashHud(); }

  // =================================================================================================================
  // THE FPS METER
  // =================================================================================================================
  const PREF = 'flydiy.rec';
  const pref = { hud: false };
  try { const p = JSON.parse((W.localStorage && W.localStorage.getItem(PREF)) || 'null'); if (p && typeof p.hud === 'boolean') pref.hud = p.hud; } catch (e) {}
  const savePref = () => { try { W.localStorage.setItem(PREF, JSON.stringify(pref)); } catch (e) {} };
  let hudEl = null, hudTxt = null, hudCv = null, hudTimer = 0;
  function hudBuild() {
    const d = W.document;
    hudEl = d.createElement('div');
    hudEl.id = 'fpsMeter';
    // (it takes no clicks - whatever is under it stays usable - but its dot: a click there MARKS the moment in the log)
    hudEl.style.cssText = 'position:fixed;top:10px;right:14px;z-index:9990;padding:6px 8px 5px;border-radius:6px;' +
      'background:rgba(16,20,24,.72);color:#e8e4d8;font:11px/1.35 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;' +
      'pointer-events:none;user-select:none;min-width:190px;box-shadow:0 1px 6px rgba(0,0,0,.35)';
    const dot = d.createElement('div');
    dot.title = 'mark this moment in the flight log (then say what you saw when you send it)';
    dot.style.cssText = 'position:absolute;top:5px;right:6px;width:11px;height:11px;border-radius:50%;background:#f0c040;pointer-events:auto;cursor:pointer;opacity:.85';
    dot.addEventListener('click', e => { e.stopPropagation(); mark('the player (the meter\u2019s dot)'); });
    hudEl.appendChild(dot);
    hudTxt = d.createElement('div'); hudTxt.style.cssText = 'white-space:pre;padding-right:14px';
    hudCv = d.createElement('canvas'); hudCv.width = 240; hudCv.height = 40;
    hudCv.style.cssText = 'display:block;width:190px;height:32px;margin-top:3px';
    hudEl.appendChild(hudTxt); hudEl.appendChild(hudCv);
    d.body.appendChild(hudEl);
  }
  function flashHud() { if (!hudEl) return; hudEl.style.outline = '2px solid #f0c040'; setTimeout(() => { if (hudEl) hudEl.style.outline = ''; }, 400); }
  const f0 = x => (x >= 100 ? x.toFixed(0) : x.toFixed(1));
  function hudPaint() {
    if (!hudEl) return;
    const s = REC.stats(2000);
    const PC = W.FLYDIY_PACE, P = PC && PC.state ? PC.state() : null;
    const cap = !P ? '' : P.legacy ? 'rig clock' : P.mode === 'auto' ? 'auto ' + P.cap : P.mode === 'off' ? 'uncapped' : 'cap ' + P.cap;
    const fr = PC && PC.freezes ? PC.freezes() : null;
    // WS-391 (the user, 19 Dec: "cpu is at 12-15ms only, room to spare, no?"): THE PHYSICS HAS ITS OWN PROCESSOR CORE, and this line its
    // step's cost against the 16.7 ms a step may take, and the flight's speed when it cannot keep up
    const lf = REC.frame - 1, wm = lf >= 0 && REC.C.wms != null ? REC.val(lf, REC.C.wms) : NaN, wd = wm > 0 ? REC.val(lf, REC.C.wdil) : NaN;
    const phys = wm > 0 ? '\nphysics ' + f0(wm) + ' of 16.7 ms' + (wd > 0 && wd < 0.97 ? '  speed ' + Math.round(wd * 100) + ' %' : '') : '';
    hudTxt.textContent =
      (s.n ? s.fps.toFixed(0) : '--') + ' fps  ' + cap + '  ' + s.steps + ' step' + (s.steps === 1 ? '' : 's') + '\n' +
      'frame ms  med ' + f0(s.med) + '  p90 ' + f0(s.p90) + '  max ' + f0(s.max) + '\n' +
      'cpu ' + f0(s.work) + (s.gpu === s.gpu ? '  gpu ' + f0(s.gpu) : '  gpu n/a') + ' ms' +
      (fr && fr.n ? '  freezes ' + fr.n : '') + phys;
    // the sparkline: the last 120 frames' intervals, 0-50 ms; 16.7 / 33.3 ms lines; over 100 ms red to the top
    const g = hudCv.getContext('2d'), w = hudCv.width, h = hudCv.height;
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(0, 0, w, h);
    const y = ms => h - Math.min(1, ms / 50) * h;
    g.fillStyle = 'rgba(160,220,160,.35)'; g.fillRect(0, Math.round(y(1000 / 60)), w, 1);
    g.fillStyle = 'rgba(240,200,90,.35)'; g.fillRect(0, Math.round(y(1000 / 30)), w, 1);
    const n = Math.min(120, REC.frame), bw = w / 120, CF = REC.C.flags, CD = REC.C.dt;
    for (let k = 0; k < n; k++) {
      const f = REC.frame - n + k, dt = REC.val(f, CD);
      if (!(dt === dt) || (REC.val(f, CF) & REC.F.away)) continue;
      g.fillStyle = dt > 100 ? '#e0504a' : dt > 35 ? '#e8b04a' : '#8fd08f';
      const top = dt > 100 ? 0 : y(dt);
      g.fillRect(k * bw, top, Math.max(1, bw - 0.5), h - top);
    }
  }
  function hudSet(on) {
    pref.hud = !!on; savePref();
    if (!W.document || !W.document.body) return pref.hud;
    if (pref.hud) { if (!hudEl) hudBuild(); hudEl.style.display = ''; if (!hudTimer) hudTimer = setInterval(hudPaint, 250); hudPaint(); }
    else { if (hudEl) hudEl.style.display = 'none'; if (hudTimer) { clearInterval(hudTimer); hudTimer = 0; } }
    REC.event('setting', null, null, 'fps meter ' + (pref.hud ? 'on' : 'off'));
    return pref.hud;
  }
  if (pref.hud && W.document) {
    const go = () => { if (W.document.body) hudSet(true); };
    if (W.document.readyState === 'loading') W.document.addEventListener('DOMContentLoaded', go); else go();
  }

  // ---- the graphics flyout's rows (both rails: GFX.mount calls this with its own helpers) --------------------------
  // G760 (the rails regrouped): the meter's switch and the log's row are two rows with two homes - the flight rail's
  // VIEW (the screen) and DEV (the flight log); mount() is both, for a host that keeps one list
  let lastSave = '';
  function mount(body, H) { mountMeter(body, H); mountLog(body, H); }
  function mountMeter(body, H) {
    H.row(body, 'fps meter');
    const refresh = () => { if (H.refresh) H.refresh(); };
    H.pills(body, [{ label: 'off', value: false, title: 'no meter' },
                   { label: 'on', value: true, title: 'the rendered frames per second, the frame time (median / p90 / max over 2 s), the frame cap, the solver steps, the CPU and GPU time, and the last 120 frames. Its yellow dot marks a moment in the flight log.' }],
      o => o.value === pref.hud, o => { hudSet(o.value); refresh(); });
  }
  function mountLog(body, H) {
    H.row(body, 'flight log');
    const st = H.note(body, '');
    const line = () => {
      if (!st) return;
      if (OFF) { st.textContent = 'the recorder is off on this page (?rec=0 or flydiy.rec.off)'; return; }
      const S2 = REC.self();
      st.textContent = 'recording since load: ' + REC.frame + ' frames, ' + REC.events.length + ' events' +
        (STORE ? (STORE.ready ? ', kept in this browser (the last ' + KEEP + ' sessions)' : ', not kept (no browser storage)') : ', not kept') +
        (S2.sampled >= 200 ? ' - its own cost ' + S2.frameUsMean.toFixed(0) + ' us a frame (measured; the budget 200)' + (S2.gpuTimerUsMean ? ', the GPU timer\u2019s calls ' + S2.gpuTimerUsMean.toFixed(0) + ' us' : '') : ' - its own cost: measuring') +
        '.' + (lastSave ? ' ' + lastSave : '');
    };
    line();
    H.pills(body, [{ label: 'save log', value: 'now', title: 'download this session’s flight log (JSON) - send it with a note of what you saw' },
                   { label: 'previous session', value: 'prev', title: 'download the session before this one (after a freeze or a crash and a reload)' }],
      () => false, o => {
        const p = o.value === 'prev' ? save('previous') : save(null);
        p.then(r => { lastSave = r ? 'Saved ' + r.name + ' (' + (r.bytes / 1048576).toFixed(1) + ' MB) to your downloads.' : 'No earlier session in this browser.'; line(); });
      });
    if (typeof setInterval === 'function') { const iv = setInterval(() => { if (!body.isConnected) { clearInterval(iv); return; } line(); }, 2000); }
  }

  W.FLIGHT_REC = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})();
