// ============================================================
// THE SOLVER'S OWN THREAD (G810, 2026-09-27; futureDesigns/ARCH-2026-09-27.md
// §2, chantier 1, step 1). The page's loop runs `script(1/60); sim.step(1/60)`
// on the render thread (app.js loop()), so physics and render SUM: the taxi's
// 18-24 ms frame is the solver's 6-11 plus the render's 9-10, and every
// catch-up step G586 owes after a long frame makes the next frame longer. The
// node prototype (futureDesigns/ARCH-2026-09-27.probes/worker_proto.js) moved
// the solver and the pilot into a worker: the render thread's physics went
// from 3-23 ms to 0.02-0.03 ms and the worst frame from 59-125 to 18-34 ms.
//
// This file is that worker's BODY, built the way bench_worker.js is (A9): a
// Blob whose source imports this file and the built core bundle by URL next to
// the page, so it must stay a file the page can fetch. Nothing here is
// physics: the host owns
//   the WORLD   makeWorld on a TRIMMED island boot (SIM_HOST_KEYS: the height
//               tree and the grids the world's physics half reads - cover,
//               canopy, coast, lake, ttype, the lake records; not albedo,
//               tint, ori1, ndvi or the far tree, which only the renderer
//               reads; ARCH §1.6: ~70-80 MB against 638 MB for the whole
//               pack) + the premises record, fetched through the page's own
//               path (simHostFetchBoot) or handed in (the node gate);
//   the SIM     buildGen(spec) -> makeSim, reset, and the page's placement
//               (app.js applyRoute: the stance, the stand or the spawn, the
//               route, departFrom) and its pilot (mkPilot);
//   the STEP    per 1/60 s: the commands due at this step index, the
//               non-UI half of app.js script() (the hold's brake, the hand
//               under MANUAL, ap.update), sim.step(1/60), then the day's
//               physics half (world.dayTick on the sim's own clock - ARCH
//               §2.2: the climate reads the sun, so the day lives here and
//               the sky derives from snapshot t);
//   the CLOCK   its own: steps while sim time is behind wall time
//               (performance.timeOrigin + now(), the same epoch on both
//               threads), one step at a time, at most SIM_HOST_CATCH owed
//               per turn - past that the excess is let go and the DILATION
//               (G612's reading: sim seconds over wall seconds, the last
//               second) says so. Or LOCKSTEP ({cmd:'steps', n}) for a gate;
//   the SNAPSHOT a Float64Array in a TRANSFERRED ArrayBuffer (SIM_SNAP
//               layout: the head, p in float64 - ARCH §2.2, a float32 CG at
//               30 km quantizes to 2-4 mm - optionally v, the fuel nodes'
//               masses) + a small structured-clone `meta` (out, eng, fuel,
//               hydro, wheels, ctl, the pilot's snapshot). The page hands
//               each buffer back ({cmd:'release'}): no allocation per frame
//               once the pool is warm (the head counts every allocation).
//               postMessage with transfer first, as ARCH §2.2 recommends;
//               SharedArrayBuffer needs crossOriginIsolated and is a later,
//               measured option.
//
// INPUTS ARE STAMPED BY STEP INDEX. A command carries `k`, the step before
// which it applies; one that arrives late (or carries none) applies at the
// next boundary and is counted. Every application is LOGGED with the step it
// actually took ({cmd:'log'}), so a flight replays to the bit from its log in
// node (GATE SIMWORKER proves it) - ARCH §2.4's clean replay point.
//
// C1b (G815): app.js flies this behind ?simw=1 (sim_link.js is the page's
// glue). THE WORLD'S OPS: the viewer's obstacles (render_premises hitAdd, the
// club hangar, the parked aircraft - every add / move / remove / clear on the
// page world's registry) and its day / weather calls come as `obst` / `world`
// commands, stamped like any other; before the world exists they wait and
// are applied right after makeWorld, BEFORE the flight is placed. Each one
// bumps the WORLD's version (world.__simV, kept across flights on a kept
// world), which every snapshot carries (SIM_SNAP.WV) and the page asserts.
// The page's placement is the host's: the stand the page walked (standFor),
// seated on the ground under it (G700 seatOnGround, `place.seat`).
// NOT HERE YET (C1c): manualEnding's touchdown, the telemetry record(), the
// skip to line-up, editor edits.
//
// sim_view.js is the page's side: the read API the page already uses on
// `sim`, over these snapshots. GATE SIMWORKER (tools/_simworker_check.js)
// drives this host in a worker_threads Worker against the inline loop.
// ============================================================

// the trimmed boot: the manifest keys (dotted paths into the boot object, as
// src/core/world_packs.json and tools/island_node.js name them) the world's
// physics half reads. 28_island.js makeIsland takes the rest as optional.
const SIM_HOST_KEYS = ['header', 'topo', 'payload', 'grid.meta', 'grid.cover', 'grid.canopy',
                       'grid.coast', 'grid.lake', 'grid.ttype', 'grid.lakes'];
// the world's facts at points, the same on the page's world and the worker's (G815: sim_link / GATE SIMWORKER-PAGE)
function simHostProbe(world, pts, t, H, opts) {
  if (!world) return null;
  const P = o => simHostPlain(o, 3);
  const near = [];
  // island-wide FNVs of what the climate's relief raster is built from (the world's bounds, grid x grid): the
  // ground, the surface class, and the raster itself (climate.reliefAt, which builds it if it was not)
  let grid = null;
  const B = world.bounds, N = opts && opts.grid;
  if (B && N) {
    const f = new Float64Array(1), u = new Uint8Array(f.buffer), hs = { h: 2166136261, s: 2166136261, r: 2166136261 };
    const add = (k, x) => { f[0] = x; let h = hs[k]; for (let i = 0; i < 8; i++) h = Math.imul(h ^ u[i], 16777619) >>> 0; hs[k] = h; };
    const R = world.climate && world.climate.reliefAt ? new Float32Array(16) : null;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = B.x0 + (i + 0.5) * (B.x1 - B.x0) / N, z = B.z0 + (j + 0.5) * (B.z1 - B.z0) / N;
      const hh = world.terrainH(x, z); add('h', hh); if (opts.values) (grid = grid || { hv: new Float64Array(N * N) }).hv[j * N + i] = hh;
      if (world.surface) add('s', +world.surface(x, z));
      if (R) { const o = world.climate.reliefAt(x, z, R); for (let c = 0; c < o.length; c++) add('r', o[c]); }
    }
    grid = Object.assign(grid || {}, hs);
  }
  return {
    grid, premises: world.premises && world.premises.overlay ? { n: world.premises.overlay.n, cooked: P(world.premises.overlay.rasterCooked),
                                                                  raster: !!(world.premises.overlay.raster && world.premises.overlay.raster.on) } : null,
    climate: world.climate ? { mode: world.climate.mode, rich: P(world.climate.rich), spec: P(world.climate.spec), version: world.climate.version } : null,
    day: world.day && world.day.spec ? world.day.spec() : null, atmos: P(world.atmos),
    obst: world.obstacles ? { n: world.obstacles.count, top: world.obstacles.maxTop } : null, v: world.__simV || 0,
    ctl: H ? P(H.sim.ctl) : null, started: H ? H.started : null, steps: H ? H.steps : null,
    pts: pts.map(q => ({ h: world.terrainH(q[0], q[2]), w: world.wind ? Array.from(world.wind(q[0], q[1], q[2], t)) : null,
      ws: world.climate && world.climate.sample ? world.climate.sample(q[0], q[1], q[2], t) : null,
      pm: world.premises && world.premises.overlay ? (O => { const h0 = world.premises.base.terrainH(q[0], q[2]);
        return { d: O.terrainH(q[0], q[2], h0), f: O.terrainFast ? O.terrainFast(q[0], q[2], h0) : null }; })(world.premises.overlay) : null,
      s: world.surface ? P(world.surface(q[0], q[2])) : null, wh: world.waterH ? world.waterH(q[0], q[2]) : null,
      tr: world.treesNear ? world.treesNear(q[0], q[2], near).length : null,
      ob: world.obstacles ? world.obstacles.near(q[0], q[2], near).slice() : null })),
    stand: opts && opts.stand && H && H.sim ? simHostStand(world, H) : null,
    split: opts && opts.split && H ? simHostSplit(H, opts.split) : null,
  };
}
// STEP-SPLIT (WS-747, * Engines · heat 28 Dec; A0: where do the worker's ~4 ms over the bare solver go?) - only when the probe asks
// opts.split: 'on' starts a tally (H.split, read by H.step and publish: one test of a null when off), 'read' answers the medians so
// far (ms a step: the page's commands, the pilot, sim.step, the day; ms a snapshot: its write + post), 'off' drops it.
const SIM_HOST_SPLIT_N = 7200;
function simHostSplit(H, mode) {
  if (mode === 'off') { H.split = null; return { on: false }; }
  if (mode === 'on' || !H.split) H.split = { n: 0, due: [], pilot: [], sim: [], day: [], snap: [] };
  if (mode === 'on') return { on: true };
  const S = H.split, med = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); return +s[s.length >> 1].toFixed(3); };
  const mean = a => a.length ? +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(3) : null;
  const R = { on: true, n: S.n, snaps: S.snap.length };
  for (const k of ['due', 'pilot', 'sim', 'day', 'snap']) { R[k] = med(S[k]); R[k + 'Mean'] = mean(S[k]); }
  return R;
}
// STAND-PROBE (WS-768, * Engines · heat 28 Dec; A0: what does the worker's sim pay standing at w8?) - only when the probe asks
// opts.stand (off by default: nothing is read otherwise). The sim's last frame: the obstacles in reach and the trunk pairs (either
// arms the damage layer: careful substeps), the ground reads, the ceiling's cells, the damage counts; the world's terrain memo and
// raster tiles; and every obstacle and trunk within 25 m of the CG, nearest first, with its tag. Counts since the last stand probe
// are the caller's difference (armedN, memo, tiles only grow)
function simHostStand(world, H) {
  const sim = H.sim, o = sim.out || {}, cg = sim.cgPos ? sim.cgPos() : [sim.p[0], sim.p[1], sim.p[2]];
  const dmg = sim.damage ? sim.damage() : null, memo = world.terrainMemo ? world.terrainMemo() : null;
  const R = world.premises && world.premises.overlay && world.premises.overlay.raster;
  const near = [], OB = world.obstacles;
  if (OB && OB.list) for (const r of OB.list()) {
    const d = Math.hypot(r.x - cg[0], r.z - cg[2]);
    if (d < 25 + ((r.shape && r.shape.xr) || 0)) near.push({ id: r.id, tag: r.tag || null, d: +d.toFixed(1), reach: r.shape ? +(r.shape.xr + 15).toFixed(1) : null, top: r.shape ? +(r.y0 + r.shape.top).toFixed(1) : null });
  }
  near.sort((a, b) => a.d - b.d);
  let trunks = 0, trunkMin = Infinity;
  const TL = world.treeHits && world.treeHits.list;
  if (TL) for (const S of TL) { const A = S.arr; if (!A) continue; for (let j = 0; j + 4 < A.length; j += 5) { const d = Math.hypot(A[j] - cg[0], A[j+1] - cg[2]) - A[j+3]; if (d < 25) { trunks++; if (d < trunkMin) trunkMin = d; } } }
  return { steps: H.steps, cg: cg.map(v => +v.toFixed(2)), obstN: o.obstN != null ? o.obstN : null, tkPairs: o.tkPairs != null ? o.tkPairs : null,
           gndSampled: o.gndSampled || 0, gndSkipped: o.gndSkipped || 0, gcCells: o.gcCells != null ? o.gcCells : null,
           dmg: dmg ? { armedN: dmg.armedN, guardN: dmg.guardN, yields: dmg.yields, breaks: dmg.breaks } : null,
           memo: memo ? { hits: memo.hits, misses: memo.misses, wearReads: memo.wearReads } : null,
           tiles: R && R.on ? R.tiles : null, obstacles: near.slice(0, 12), trunks25: trunks, trunkNearest: Number.isFinite(trunkMin) ? +trunkMin.toFixed(1) : null };
}
// the core names the worker's Blob picks out of the imported bundle
const SIM_HOST_CORE = ['ISLAND_GEN', 'makeWorld', 'buildGen', 'makeSim', 'makePilot', 'PILOT_STYLES',
                       'navMake', 'NAV_FIXES', 'siteOf', 'placeAtStand', 'placeAtAerodrome', 'seatOnGround', 'placeStart', 'placeAtLineup',
                       'stripSurface', 'stripGear', 'makeRudderAssist'];
const SIM_HOST_DT = 1 / 60;
const SIM_HOST_CATCH = 4;          // steps owed per turn at most (G586's frame owed 4)
// G1365 (SIM-STALL): THE PAGE'S HEARTBEAT. The page beats once a drawn frame ({cmd:'beat'}, sim_view.js frame(T));
// the clock steps no further than this past the last beat it heard. A page that stops presenting frames (a main-thread
// freeze - the user's 79 s one, a tab away) HOLDS the flight there, and the next beat re-anchors the clock: the flight
// goes on from where it held, the lost wall time not owed (no catch-up, no teleport). PACE's stall (app.js) is the same 250 ms
const SIM_HOST_STALL_MS = 250;
const SIM_HOST_POOL = 7;           // snapshot buffers: the page holds up to five (sim_view.js's ring, G1100), the host writes the next, one in flight
const SIM_HOST_LOG = 8192;         // applied commands kept for {cmd:'log'}
// THE SNAPSHOT'S HEAD (float64 slots), then p (3n), then v (3n, when asked), then the fuel nodes' masses
// G1100 (POSE-SMOOTH): DUE - the wall moment the newest state was DUE on the host's own clock (its schedule: wall0 + the
// steps since the anchor, a 60th of a second each at the set rate), not when it was published (WALL: after the step's
// cost and the timer's lateness, which moved the page's drawn time by up to half a step frame to frame); WALL where no
// clock runs (a pause, a snap, lockstep)
const SIM_SNAP = { SEQ: 0, STEP: 1, T: 2, WALL: 3, STEPMS: 4, DIL: 5, WV: 6, N: 7, FLAGS: 8, CG: 9, CGV: 12,
                   TOTALM: 15, WHEELS: 16, SMAX: 17, LATE: 18, DROPPED: 19, MAXMS: 20, RAN: 21, ALLOCS: 22,
                   RATE: 23, EPOCH: 24, NF: 25, DUE: 26, HEAD: 27,
                   F_DIVERGED: 1, F_V: 2, F_RUNNING: 4, F_MANUAL: 8, F_STARTED: 16, F_CRASHED: 32 };   // F_CRASHED: G1470, the wreck at rest

const simHostGet = (o, k) => { const p = k.split('.'); for (const s of p) { if (o == null) return undefined; o = o[s]; } return o; };
const simHostSet = (o, k, v) => { const p = k.split('.'); for (let i = 0; i < p.length - 1; i++) o = (o[p[i]] = o[p[i]] || {}); o[p[p.length - 1]] = v; };

// the physics half of a boot the page (or island_node.js) assembled - the same
// arrays, not copies
function simHostTrimBoot(boot) {
  if (!boot) return null;
  const out = { id: boot.id, grid: {}, far: null, hydro: boot.hydro || 'map' };
  if (boot.reclass != null) out.reclass = boot.reclass;
  for (const k of SIM_HOST_KEYS) { const v = simHostGet(boot, k); if (v != null) simHostSet(out, k, v); }
  return out;
}
function simHostBootBytes(boot) {
  let b = 0;
  for (const k of SIM_HOST_KEYS) { const v = simHostGet(boot, k); if (v && v.byteLength) b += v.byteLength; }
  return b;
}

// the trimmed boot fetched the way the page's loader fetches the whole one
// (tools/build.js, the island block): the manifest, then each named payload,
// ONE gzip stream each - through the same URLs, so the page's cache serves the
// worker. opts: { fetch, hydro, raster }. G815: `raster` (the page's
// FLYDIY_GROUND_RASTER) brings the island's COOKED ground-raster cells as the
// loader does (src/core/premises_packs.json -> boot.premCook): makeWorld reads
// the cooked tiles where the page does, and a tile baked here instead differs
// from the cook in the last bits - the climate's relief raster carries that
// island-wide into the rich wind. G1430 (TOWN-COOK): `variant` (the page's:
// 'town' or 'default', build.js FLYDIY_TOWN_VARIANT) takes the cells `in` that
// variant alone, as the page's loader does; without it, every cell.
// WS-402 (COOK-RETRY, 20 Dec): THE SERVER SAYS NO ONCE IN A WHILE. A page load of the live game got one 503 from GitHub Pages
// for one of the island's ~800 raster cells - there again a second later (5 of 938 files refused once, ten minutes after
// a release; asked 6 at a time - and none of 800 asked 100 at a time on a warm cache: it is the server's cold cache, not how many are
// asked for, so nothing here limits that). One refusal threw the whole cook away, the island's own files the whole island.
// simHostFetchAgain(F, S) is a fetch that asks twice more (after 0.4-0.8 s, then 1.5-3 s: at random, so a page's refused files do not
// all come back together); a 404 is an answer, not a refusal (a tab older than the release) and is not asked again. The body is read
// INSIDE the try: a connection cut half way is asked again too. S counts: asked, failed (files refused at least once), retried (the
// extra asks), gone (never came), left (the raster cells a world was made without - the callers') - the flight log's fetch line.
// tools/build.js LIFTS the lines between the markers into the page's island loader: one text, three readers.
// FETCH-AGAIN >>>
function simHostFetchAgain(F, S) {
  S.asked = S.asked || 0; S.failed = S.failed || 0; S.retried = S.retried || 0; S.gone = S.gone || 0; S.left = S.left || 0;
  const waits = [400, 1500];
  const ask = (url, k) => {
    const again = end => {
      if (k === 0) S.failed++;
      if (k >= waits.length) { S.gone++; return end(); }
      S.retried++;
      return new Promise(r => setTimeout(r, waits[k] * (1 + Math.random()))).then(() => ask(url, k + 1));
    };
    return F(url).then(res => {
      if (!res.ok) return res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 429 ? res : again(() => res);
      return res.arrayBuffer().then(b => ({ ok: true, status: res.status, arrayBuffer: () => Promise.resolve(b),
        text: () => Promise.resolve(new TextDecoder().decode(b)), json: () => Promise.resolve(b).then(x => JSON.parse(new TextDecoder().decode(x))) }),
        e => again(() => { throw e; }));
    }, e => again(() => { throw e; }));
  };
  return url => { S.asked++; return ask(url, 0); };
}
// <<< FETCH-AGAIN
function simHostFetchBoot(base, name, opts) {
  opts = opts || {};
  const S = {}, F = simHostFetchAgain(opts.fetch || (u => fetch(u)), S);
  const gz = buf => new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer().then(b => new Uint8Array(b));
  return F(base + 'src/core/world_packs.json').then(r => (r.ok ? r.json() : { islands: [] })).then(PACK => {
    const isl = (PACK.islands || []).find(w => w.id === name);
    if (!isl) return null;
    const boot = { id: name, grid: {}, far: null, hydro: opts.hydro || 'map', fetched: S };
    return Promise.all(SIM_HOST_KEYS.map(k => {
      const r = isl.files[k];
      if (!r) return null;
      if ('json' in r) { simHostSet(boot, k, r.json); return null; }
      return F(base + r.src).then(res => { if (!res.ok) throw new Error(r.src + ' ' + res.status); return res.arrayBuffer(); })
        .then(gz).then(u => simHostSet(boot, k, r.kind === 'json' ? JSON.parse(new TextDecoder().decode(u)) : u));
    })).then(() => {
      if (!opts.raster) return boot;
      return F(base + 'src/core/premises_packs.json').then(r => (r.ok ? r.json() : { islands: [] })).then(PP => {
        const pi = (PP.islands || []).find(w => w.id === name);
        if (!pi || !pi.raster) return boot;
        const got = [];
        return Promise.all(pi.raster.cells.filter(c => !opts.variant || !c.in || c.in.indexOf(opts.variant) >= 0).map(c => F(base + c.src).then(res => { if (!res.ok) throw new Error(c.src + ' ' + res.status); return res.arrayBuffer(); })
          .then(gz).then(u => got.push({ ci: c.c[0], cj: c.c[1], sig: c.sig, bytes: u }))
          .catch(() => { S.left++; }))).then(() => { if (got.length) boot.premCook = { raster: got }; return boot; });   // WS-402: a cell that never came is that cell baked here, the others are the cook's
      }).catch(() => boot);   // a cook that does not arrive is a lazy raster (the page's rule)
    });
  });
}

// plain data, for a structured clone: numbers, strings, booleans, arrays and
// objects to `depth`, small typed arrays copied; functions, getters and the
// `skip` keys dropped
// G1180: a float's wet panels, flat - SIM_HOST_PANEL numbers each: index, wet, A, then c, n, Fp, Fm (3 each)
const SIM_HOST_PANEL = 15;
function simHostPanels(per) {
  let n = 0; for (const o of per) if (o.wet) n++;
  const f = new Float64Array(n * SIM_HOST_PANEL); let j = 0;
  per.forEach((o, i) => { if (!o.wet) return; f[j++] = i; f[j++] = o.wet; f[j++] = o.A;
    for (const v of [o.c, o.n, o.Fp, o.Fm]) { f[j++] = v[0]; f[j++] = v[1]; f[j++] = v[2]; } });
  return f;
}
// G2090: the wet body's contact records, trimmed to the groups in contact (null when none: a dry flight posts nothing);
// reading clears the slam peaks it hands over (the page sees each entry's splash once)
let simHostWetBuf = null;
function simHostWet(sim) {
  if (typeof sim.wetFx !== 'function') return null;
  const b = sim.wetFx(simHostWetBuf); if (!b) return null;
  simHostWetBuf = b;
  const n = b[0]; if (!(n > 0)) return null;
  const H = (typeof HYDRO !== 'undefined' && HYDRO.WFX_HEAD) || 5, R = (typeof HYDRO !== 'undefined' && HYDRO.WFX_R) || 18;
  return b.slice(0, H + n * R);
}
function simHostPlain(o, depth, skip) {
  if (o === null || typeof o !== 'object') return typeof o === 'function' ? undefined : o;
  if (ArrayBuffer.isView(o)) return o.length <= 64 ? Array.from(o) : undefined;
  if (depth <= 0) return undefined;
  if (Array.isArray(o)) return o.map(x => simHostPlain(x, depth - 1));
  const r = {};
  for (const k of Object.keys(o)) {
    if (skip && skip.indexOf(k) >= 0) continue;
    const d = Object.getOwnPropertyDescriptor(o, k);
    if (!d || d.get || typeof d.value === 'function') continue;
    const v = simHostPlain(d.value, depth - 1);
    if (v !== undefined) r[k] = v;
  }
  return r;
}

// ---- G1850 (DMG-D4a): THE BROKEN LIST, TO THE PAGE, ON CHANGE (DEFORM-AND-BREAK §2.5 / §5.1, TREE-CRASH's G1474) ----
// Under the worker the page's beams are the def's (sim_view.js `beams: def.beams`): no broken flag, no set. The damage
// view (dmg_overlay.js) and the skin (skin_break.js) read ONE state instead, the same inline and under the worker:
//   br   the broken members, in the order they broke
//   pc   each node's PIECE (DMG-D1b's union-find: the live members, the shape-matched clusters still on), 0 = the core
//        (the piece holding the body's refs) - null while the airframe is one piece
//   st   the members with a permanent set: [beam, (L0 - ks - Lr) / Lr, ...] (dmg_overlay.js setOf; |set| >= 1e-4)
// A PAYLOAD crosses only when that changed: a break (a new broken member, a cluster cut: `sB`) sends the whole state at
// once; a set alone (`sS`, every substep while a member yields) at most every SIM_DMG_SET_S of sim time, the last one
// always (it goes as soon as the window has passed, changing or not). Nothing broken, nothing set: nothing at all - no
// key in the snapshot's meta (the damage layer off, or an intact flight, costs one call and two string compares a snapshot).
// The page applies it with sim_view.js simViewDmgApply; app.js's inline sim runs the same hop with no window.
const SIM_DMG_SET_S = 0.1;
const SIM_DMG_SET_MIN = 1e-4;
// G2357 (DMG-SCAR): the third signature - the ground's scar (sim.damage().scar, 34_scar.js: { v, prims }, sealed per event:
// the wreck at rest or its contacts quiet) - its version; 0 with no record or nothing ever sealed
function simDmgSigs(sim) {
  const D = sim.damage && sim.damage();
  if (!D) return null;
  // (G2040: a cover tie torn is a break event of the covering - its count joins the signature once one has been made;
  // G4103: a kinked member's tether torn parts the pieces - its count joins once one has torn)
  // G2001 (DMG-SCUFF): the slide work, a FOURTH signature of its own in coarse steps (each ~19 % more work, from 1 J) -
  // never in the sets' (sS: the sets' timing, and DMG-WALL's wall key, stay the base's); '0' with nothing slid. (The
  // third is DMG-SCAR's G2357 version: the scuff took it on its own branch, 6 Oct, before the scar came)
  const q = D.scW >= 1 ? Math.floor(4 * Math.log2(D.scW)) + 1 : 0;
  return [D.breaks + ':' + (D.cl ? D.cl.length : 0) + (D.tieN ? ':' + D.tieT : '') + (D.tetherT ? ':t' + D.tetherT : ''), D.yields + ':' + D.dents, D.scar ? D.scar.v : 0, String(q)];
}
// G2001 (DMG-SCUFF): WHAT THE SKIN'S DAMAGE RECORDS READ, beside the sets - each member's plastic work (D0's DMG.wB, J)
// and each node's slide work with its direction, the side it was pushed from (both in the body frame) and its share on
// soft ground (30_solver.js scuffAdd) - the slide records under `sl` (`sc` is DMG-SCAR's primitives). Sparse, rounded; absent (no key) when there is none, so a payload of the base's
// kind is the base's bytes
function simDmgScuff(sim, out) {
  const D = sim.damage(), wb = [], sl = [];
  if (D.wB) for (let bi = 0; bi < D.wB.length; bi++) if (D.wB[bi] >= 0.05) wb.push(bi, Math.round(D.wB[bi] * 10) / 10);
  if (D.sW) for (let i = 0; i < D.sW.length; i++) {
    const w = D.sW[i];
    if (!(w >= 0.05)) continue;
    const r = x => Math.round(x / w * 1000) / 1000;
    sl.push(i, Math.round(w * 10) / 10, r(D.sD[i*3]), r(D.sD[i*3+1]), r(D.sD[i*3+2]), r(D.sN[i*3]), r(D.sN[i*3+1]), r(D.sN[i*3+2]), r(D.sG[i]));
  }
  if (wb.length) out.wb = wb;
  if (sl.length) out.sl = sl;
  return out;
}
// the pieces: DMG-D1b's own rule (30_solver.js pieces()), off the sim's public state - a payload's time, never a step's
function simDmgPieces(sim, coreNode) {
  const n = sim.n, P = new Int32Array(n);
  for (let i = 0; i < n; i++) P[i] = i;
  const f = i => { while (P[i] !== i) { P[i] = P[P[i]]; i = P[i]; } return i; };
  for (const b of sim.beams) { if (b.broken && b.tt !== 1) continue; const x = f(b.a), y = f(b.b); if (x !== y) P[x] = y; }   // (G4103: a kinked member's live tether joins)
  const CL = sim.clusterCuts ? sim.clusterCuts().clusters : [];
  for (const C of CL) if (!C.off && C.nodes.length) { const r0 = f(C.nodes[0]); for (const i of C.nodes) { const x = f(i); if (x !== r0) P[x] = r0; } }
  const core = f(coreNode >= 0 && coreNode < n ? coreNode : 0), lab = new Int32Array(n), id = new Map([[core, 0]]);
  for (let i = 0; i < n; i++) { const r = f(i); let k = id.get(r); if (k === undefined) { k = id.size; id.set(r, k); } lab[i] = k; }
  return id.size > 1 ? lab : null;
}
// G2040-G2043 (DMG-FABRIC): THE COVER TIES - the covering the physics still holds across a parting (30_solver.js tieEvent):
//   ty   the LIVE ties' node pairs, flat [a, b, a, b, ...] - the skin keeps its covering over them (stretched, whole)
//   tt   the TORN ties' pairs - the skin tears its covering there (where the physics tore it, not at its own stretch)
// Only once a tie has been made (D.tieN): before, no key at all
function simDmgTies(sim) {
  const T = sim.coverTies(), ty = [], tt = [];
  for (let q = 0; q < T.n; q++) (T.torn[q] >= 0 ? tt : ty).push(T.a[q], T.b[q]);
  return { ty, tt };
}
function simDmgSets(sim) {
  const st = [];
  sim.beams.forEach((b, bi) => {
    if (!(b.Lr > 0)) return;
    const s = (b.L0 - (b.ks || 0) - b.Lr) / b.Lr;
    if (Math.abs(s) >= SIM_DMG_SET_MIN) st.push(bi, Math.round(s * 1e6) / 1e6);
  });
  return st;
}
// G3770 (DMG-LOOKS): what the page draws a member by, at an event only - each broken member's code (30_solver.js
// DMG.how: hw, in the broken list's order) and the BENDS: [bi, kt1, dk, nx, nz, ...] for every member bent by a trunk
// (dk past 1.5 cm: the drawn hinge's station, its depth, the push's horizontal direction), quantised to 0.1 mm / 1e-4
const SIM_DMG_BEND_MIN = 0.015;
function simDmgBends(sim) {
  const bd = [], q = x => Math.round(x * 1e4) / 1e4;
  sim.beams.forEach((b, bi) => { if (b.dOn && b.dk > SIM_DMG_BEND_MIN) bd.push(bi, q(b.kt1), q(b.dk), q(b.dNx), q(b.dNz)); });
  return bd;
}
// hop: { sB, sS, sC, t, sF, tF } - what the page holds (sF / tF: G2001 the scuff's signature and clock); `win` the set window (s; 0 inline). Returns a payload, or null
function simDmgHop(sim, hop, coreNode, win) {
  const sg = simDmgSigs(sim);
  if (!sg) return null;
  const clk = typeof performance !== 'undefined' ? performance : Date, t0 = clk.now();
  let out = null;
  // SCAR-LIVE: the live strokes since the last read, at most liveFrame a frame (lg the ring's generation: a new one, the
  // page drops its trail; a seal in this payload covers the strokes before its cut - skipped)
  { const SC = sim.damageScar ? sim.damageScar() : null, LV = SC && SC.live;
    if (LV) {
      // (the first read takes the generation silently - GATE DMGSKIN: a calm flight sends no payload, no key; only a NEW
      // generation, a reset, tells the page to drop its trail)
      if (hop.lG === undefined) { hop.lG = LV.g; hop.lS = LV.pub; }
      else if (hop.lG !== LV.g) { hop.lG = LV.g; hop.lS = 0; out = { lg: LV.g }; }
      if (sg[2] !== hop.sC && LV.cut > hop.lS) hop.lS = LV.cut;
      if (LV.pub - hop.lS > LV.cap) hop.lS = LV.pub - LV.cap;
      const k = Math.min(typeof SCAR !== 'undefined' && SCAR.liveFrame ? SCAR.liveFrame : 64, LV.pub - hop.lS);
      if (k > 0) { const a = new Array(k * 8);
        for (let j = 0; j < k; j++) { const o = ((hop.lS + j) % LV.cap) * 8; for (let q = 0; q < 8; q++) a[j * 8 + q] = LV.b[o + q]; }
        out = Object.assign(out || {}, { lg: LV.g, ls: a }); hop.lS += k; }
    } }
  if (sg[2] !== hop.sC) {           // G2357: the scar alone (its own payload: the page's grass and decal, once an event)
    hop.sC = sg[2];
    out = { sC: sg[2], sc: sim.damage().scar.prims.slice() };
  }
  const W = win == null ? SIM_DMG_SET_S : win;
  if (sg[0] !== hop.sB) {
    hop.sB = sg[0]; hop.sS = sg[1]; hop.t = sim.t; hop.sF = sg[3]; hop.tF = sim.t;
    const D = sim.damage(), pc = D.breaks ? simDmgPieces(sim, coreNode) : null;
    out = simDmgScuff(sim, Object.assign(out || {}, { sB: sg[0], sS: sg[1], br: D.broken.slice(), pc: pc ? Array.from(pc) : null, st: simDmgSets(sim) }));   // G2001: + wb / sl
    if (D.how) { out.hw = D.broken.map(bi => D.how[bi]); out.bd = simDmgBends(sim); }   // G3770
    if (D.tieN) { const TY = simDmgTies(sim); out.ty = TY.ty; out.tt = TY.tt; }   // G2040 (DMG-FABRIC)
    // G4103 (JOINT-TETHER): the kinked members whose tether still holds - the page draws them whole, bent (sim_view.js);
    // only once a tether has been made: before, no key at all
    if (D.tether) { const th = []; sim.beams.forEach((b, bi) => { if (b.broken && b.tt === 1) th.push(bi); }); out.th = th; }
  } else if (sg[1] !== hop.sS && !(sim.t - hop.t < W)) {
    hop.sS = sg[1]; hop.t = sim.t; hop.sF = sg[3]; hop.tF = sim.t;
    out = simDmgScuff(sim, Object.assign(out || {}, { sS: sg[1], st: simDmgSets(sim) }));   // G2001: + wb / sl
    if (sim.damage().how) out.bd = simDmgBends(sim);   // G3770: a trunk's dent moves the bends, not the broken list
  } else if (sg[3] !== (hop.sF || '0') && !(sim.t - (hop.tF == null ? -Infinity : hop.tF) < W)) {
    // G2001 (DMG-SCUFF): the slide moved on, nothing else - its records only (wb, sl), on a clock of its own
    hop.sF = sg[3]; hop.tF = sim.t;
    out = simDmgScuff(sim, Object.assign(out || {}, { sF: sg[3] }));
  } else if (!out) return null;
  hop.ms = clk.now() - t0;          // the payload's build (the union-find, the sets): GATE DMGSKIN reads it
  return out;
}
// the pristine hop (an intact airframe, as a new view holds it)
const simDmgHop0 = () => ({ sB: '0:0', sS: '0:0', sC: 0, t: -Infinity });
// G1826 (DMG-DRIVE): THE DRIVETRAIN'S STATE, TO THE PAGE, while any engine has one (an overspeed band, a strike, the gearbox,
// a failure: sim.damage().drive, 33_drive.js genDriveState) - every snapshot then (the vibration and the tip's Mach move;
// one or two small objects), nothing at all before it (the layer off: no drive array; an untouched drivetrain: one loop
// over the engines). D4b's look, D5's bill and the sound read `meta.drv` (HANDOVER G1826 names the fields)
function simDrvOf(sim) {
  const D = sim.damage && sim.damage(), R = D && D.drive;
  if (!R) return null;
  let any = false;
  for (const x of R) if (x.os || x.strike || x.gearbox || x.failed || x.crush > 0) { any = true; break; }
  if (!any) return null;
  // (G2013, DMG-NOSE: `crush` - the nose's crush, m from the spinner's tip - and the layer it reached, for D4b's cowl debris)
  return R.map(x => ({ os: x.os, osPeak: x.osPeak, osSec: x.osSec, osExc: x.osExc, strike: x.strike, strikeAt: x.strikeAt, bladeLost: x.bladeLost, gearbox: x.gearbox,
    failed: x.failed, why: x.why, teardown: x.teardown, internal: x.internal, thrustK: x.thrustK, vib: x.vib, tipMach: x.tipMach, imbN: x.imbN,
    crush: x.crush || 0, crushOf: x.crushOf || 0, crushLayer: x.crushLayer || null }));
}

// G2373 (DMG-OCCUPANT): THE OCCUPANTS' BANDS, TO THE PAGE, ONCE - when the solver closes an event (34_occupant.js: a
// crash's at its end), its wire ({ name, band } per occupied seat: the criteria stay in the worker); null again after a
// reset. A sim with no occupants' record (the damage layer off, no cabin) makes no hop: simOccHop returns null and the
// meta never asks. hop: { v } the version the page holds; returns undefined (nothing new) or the payload (array | null)
function simOccHop(sim) {
  const O = sim.occupants && sim.occupants();
  if (!O) return null;
  const hop = { v: 0 };
  const fn = () => {
    const D = sim.damage(), v = D.occ ? O.state.ver : 0;
    if (v === hop.v) return undefined;
    hop.v = v;
    return v && typeof genOccWire === 'function' ? genOccWire(D.occ) : null;
  };
  fn.forget = () => { hop.v = 0; };
  return fn;
}

// the pilot's fields that are big and change rarely: sent when the object
// changes (by reference), the rest of the pilot every snapshot
const SIM_HOST_AP_RARE = ['legs', 'path', 'plan', 'taxiOut', 'site', 'accept'];   // (G2273: the acceptance leg's state, a new object per stage)
const SIM_HOST_AP_SKIP = ['nav', 'sheet'];
// PHYS2-SNAP (Perf Lead 23 Dec, the Cub's real time on the HP; node profile of the worker's frame on the test field, pl-phys2-2/3):
// THE PILOT'S PATHS GO ONCE. ap.intent (43_pilot G710: the plan published, one object mutated in place) carries the filleted AIR
// path L1 follows (intent.path, up to 4000 points: 78 kB serialised on the Cub's downwind, 120 kB on the DC-3's) and the taxi path
// (intent.taxi, ap.path) - both patternPath objects, made new for a new plan and never changed in place, the rule RARE already
// flies ap.path and ap.legs by. They were copied (simHostPlain) and structured-cloned on EVERY snapshot: in the circuit the
// snapshot cost 0.9x the Cub's whole physics step (meta 0.46 + clone 0.71 ms against a 1.33 ms step), and on a slow processor
// the worker publishes every step (SLOW-EVEN). Now a path the page already holds goes as SIM_HOST_SAME at its place, and the
// page's view (sim_view.js take) puts its copy of the last one back there - view.ap.intent is the same, key for key and number
// for number (GATE SNAPSAME: every snapshot of the Cub's and the DC-3's circuits and a taxi, against the full copy). A new pilot
// (apNew) or a new view (resend) clears it with the rare fields. ?phys2=0 (FLYDIY_PHYS2 false, through the init): the old copy
const SIM_HOST_SAME = 'sim:same';
const SIM_HOST_SAME_KEYS = ['path', 'taxi'];
// simHostPlain(o, 4) of the intent, its paths by reference (rare.ip_<key>: the object the page holds a copy of)
function simHostIntent(o, rare) {
  const r = {};
  for (const k of Object.keys(o)) {
    const d = Object.getOwnPropertyDescriptor(o, k);
    if (!d || d.get || typeof d.value === 'function') continue;
    const x = d.value;
    let v;
    if (x !== null && typeof x === 'object' && SIM_HOST_SAME_KEYS.indexOf(k) >= 0) {
      if (rare['ip_' + k] === x) v = SIM_HOST_SAME;
      else { v = simHostPlain(x, 3); rare['ip_' + k] = x; }
    } else v = simHostPlain(x, 3);
    if (v !== undefined) r[k] = v;
  }
  return r;
}

// ---- THE WORLD'S OPS (G815): the page world's registry and day calls, replayed on this one. The page's
// obstacle ids map to this registry's own (a record the page's makeWorld made - the settle buildings - has
// the same id here: the same record, the same order). Returns true when the world changed (the version).
const SIM_HOST_WORLD_FNS = ['setDay', 'setWeather', 'setWind', 'setGrassSides', 'setSea', 'setGround', 'setGroundLadder'];
const simHostIsWorldOp = c => !!c && (c.cmd === 'obst' || c.cmd === 'world' || c.cmd === 'premises');
function simHostWorldOp(world, c) {
  if (!world) return false;
  if (c.cmd === 'world') {
    if (SIM_HOST_WORLD_FNS.indexOf(c.fn) < 0 || typeof world[c.fn] !== 'function') return false;
    world[c.fn].apply(world, c.args || []);
  } else if (c.cmd === 'premises') {
    // G820 (C1c): THE WORLD EDITOR'S EDIT - the page recomposed its world (world.premises.set, render_premises'
    // composeNow on every edit and rebuild); this world recomposes on the same record, with the generators' builder
    // (the cable stations' hooks) as the page hands its own - the scripts are this worker's too (sim_link GEN_FILES)
    if (!world.premises || typeof world.premises.set !== 'function') return false;
    const G = typeof self !== 'undefined' ? self : (typeof globalThis !== 'undefined' ? globalThis : {});
    const build = r => { const GEN = G[r.gen]; return GEN && GEN.build ? GEN.build(r.P, 0) : null; };
    world.premises.set(c.rec, c.extra ? { build } : undefined);
  } else if (c.cmd === 'obst') {
    const R = world.obstacles, TH = world.treeHits; if (!R) return false;
    const ids = world.__simIds || (world.__simIds = new Map());
    const idOf = id => (ids.has(id) ? ids.get(id) : id);
    for (const o of c.ops || []) {
      // G1330 (TREE-HITBOX): the trunks the page's viewer draws (world.treeHits), a set by key
      if (o.op === 'tset') { if (TH) TH.set(o.key, o.arr); }
      else if (o.op === 'tdrop') { if (TH) TH.drop(o.key); }
      else if (o.op === 'tclear') { if (TH) TH.clear(); }
      else if (o.op === 'wsolid') { if (typeof world.setWoodSolid === 'function') world.setWoodSolid(o.on); }   // G1481
      else if (o.op === 'add') { const id = R.add({ x: o.x, z: o.z, yaw: o.yaw, y0: o.y0, shape: o.shape, tag: o.tag }); ids.set(o.id, id); }
      else if (o.op === 'move') R.move(idOf(o.id), o.x, o.z, o.yaw, o.y0);
      else if (o.op === 'remove') { R.remove(idOf(o.id)); ids.delete(o.id); }
      else if (o.op === 'clear') { R.clear(); ids.clear(); }
    }
  } else return false;
  world.__simV = (world.__simV || 0) + 1;
  return true;
}

// ---- THE HOST: world, sim, pilot, the step and the snapshot; thread-agnostic
// init: { world: { boot, premises, seed, opts, day } | a world to keep,
//         spec (as buildGen takes it), place: { from, to, stand }, pilot: { kind, shakedown, nav },
//         withV, day (tick the day, default true) }
// the world alone (G820, C1c: the page's boot makes it before any flight - {cmd:'mkworld'}); `onWorld` applies the
// ops that came before it (the page's registry so far)
function simHostMakeWorld(CORE, W, onWorld) {
  const island = W.boot ? CORE.ISLAND_GEN.makeIsland(W.boot) : null;
  const wo = Object.assign({}, W.opts || {});
  if (island) wo.island = island;
  if (W.premises != null) wo.premises = W.premises;
  const world = CORE.makeWorld(W.seed || 0, wo);
  if (W.day) world.setDay(W.day);
  if (W.ground && world.setGround) world.setGround(W.ground);   // (SNOW-MUD LADDER: the page's ground override)
  if (W.ladder && world.setGroundLadder) world.setGroundLadder(W.ladder);   // (and the ladder's numbers, the world rail's)
  world.__simV = 0;
  if (onWorld) onWorld(world);   // G815: the ops that came before the world (the page's registry so far)
  return world;
}
function makeSimHost(CORE, init, keptWorld) {
  const W = init.world || {};
  let world = keptWorld || null;
  if (!world) world = simHostMakeWorld(CORE, W, init.onWorld);
  else if (init.day) world.setDay(init.day);   // G815: a kept world takes the page's day at each new flight
  if (keptWorld && world.setGround && 'ground' in init) world.setGround(init.ground || null);   // (LADDER: and its ground override)
  if (world.setGroundLadder && init.ladder) world.setGroundLadder(init.ladder);
  // G820 (C1c): THE SAME SIM ACROSS FLIGHTS OF ONE BUILD, as the page keeps its own (fullReset, the skip, the shed's
  // round trip reset and re-place ONE sim object; a new build makes a new one). A reset is not a new sim: sim.out (the
  // airspeed, the wind, easK - read by the pilot's first update before the first step, when a flight starts `started`,
  // as the skip's does), the aerodynamics' circulation memory and the like carry over on the page, and must here
  const kept = init.keepSim || null;
  if (typeof init.damage === 'boolean') globalThis.FLYDIY_DAMAGE = init.damage;
  if (typeof init.steer === 'string') globalThis.FLYDIY_STEER = init.steer;   // STEER-2: the page's ?steer, before makeSim / makePilot read it
  if (typeof init.swirl === 'string') globalThis.FLYDIY_SWIRL = init.swirl;   // WS-899 SWIRL-NEW: the page's ?swirl, before makeSim reads it
  if (typeof init.phys2 === 'boolean') globalThis.FLYDIY_PHYS2 = init.phys2;   // PHYS2: the page's ?phys2=0 (the A/B), before makeSim reads it
  const snapSame = globalThis.FLYDIY_PHYS2 !== false;                          // PHYS2-SNAP: the paths sent once
  if (typeof init.aeroStep === 'number') globalThis.FLYDIY_AEROSTEP = init.aeroStep;   // AEROSTEP: the page's dev ?aerostep, before makeSim reads it   // G1898: the page's ?damage, before makeSim reads it
  const def = kept ? kept.def : CORE.buildGen(init.spec);
  const sim = kept ? kept.sim : CORE.makeSim(def, world);
  const n = sim.n, withV = !!init.withV, dayOn = init.day !== false;
  const fuelIdx = [];
  for (let i = 0; i < n; i++) if (def.nodes[i].mFuel > 0) fuelIdx.push(i);
  const S = SIM_SNAP, LEN = S.HEAD + 3 * n * (withV ? 2 : 1) + fuelIdx.length;
  const H = { world, def, sim, ap: null, steps: 0, epoch: 0, late: 0, started: false, manual: false, hand: null,
              queue: [], log: [], logDropped: 0, n, withV, fuelIdx, len: LEN };
  const aeroById = id => world.aerodromes.find(a => a.id === id) || world.aerodromes[0];
  // app.js mkPilot
  function mkPilot() {
    const PK = init.pilot || {}, kind = PK.kind || 'auto';
    {
      // G1940 (PILOT-ONE): one pilot; 'test' / 'classic' (retired) fly its normal style
      const sd = PK.shakedown || null;
      const ST_ = CORE.PILOT_STYLES || {};
      // G2085 (PILOT-PERSONA): the page's personality (a name or the custom object) flies here as it does inline
      const p = CORE.makePilot(sim, def, world, { style: ST_[kind] ? kind : 'normal', profile: PK.profile || undefined, shakedown: () => sd });
      if (PK.nav !== false && typeof CORE.navMake === 'function') {
        // one nav for the page's life (app.js flNav, made once, kept across flights): one per world here (G815)
        if (!world.__simNav) world.__simNav = CORE.navMake({ waypoints: world.aerodromes.concat(CORE.NAV_FIXES || []) });   // the page's own list (parity)
        H.nav = world.__simNav;
        p.setNav(H.nav);
      }
      return p;
    }
  }
  // app.js applyRoute; `stand`: true = the site's own, an object = the page's (standFor, the player's door), false = the spawn
  // TAXI-HOME (app.js arriveFor): the arrival's own stand, set on the host's pilot before its departFrom as the page sets its own
  const arriveOn = (q, A) => { if (q && typeof q.setArriveSite === 'function') q.setArriveSite(A ? A.fieldId : null, A ? A.site : null, A ? A.plotId : null); };
  function place() {
    const PL = init.place || {}, ap = H.ap;
    const from = aeroById(PL.from || 'HOME');
    const to = (PL.to == null || PL.to === 'CIRCUIT') ? from : aeroById(PL.to);
    // G1375 (app.js applyRoute): the water lane the page's route names, the old SEA when it names land
    const wet = a => a && (typeof CORE.stripSurface === 'function' ? CORE.stripSurface(a).cls === 'water' : a.kind === 'water');
    const gearK = typeof CORE.stripGear === 'function' ? CORE.stripGear(def && def.spec && def.spec.gear ? def : sim) : 'floats';
    // `PL.water`: the lane the page chose (182c: an amphibian started "on the water" from a land strip)
    if (sim.hydro && (wet(from) || gearK === 'floats' || PL.water)) {
      const sea = wet(from) ? from : ((PL.water && (world.aerodromes || []).find(a => a.id === PL.water)) || (world.aerodromes || []).find(wet) || aeroById('SEA') || { hdg: Math.PI / 2, spawn: [0, 1285], elev: 0 });
      CORE.placeAtAerodrome(sim, sea);
      ap.setRoute(sea, (PL.to == null || PL.to === 'CIRCUIT' || to === from) ? sea : to);
      return;
    }
    if (typeof sim.stance === 'function') sim.stance();
    const st = typeof CORE.siteOf === 'function' ? CORE.siteOf(from.id) : null;
    const stand = (st && PL.stand !== false) ? (PL.stand && typeof PL.stand === 'object' ? PL.stand : st.stand) : null;
    const stSite = (st && stand && stand !== st.stand) ? Object.assign({}, st, { stand }) : st;
    if (PL.lineup && PL.stand && typeof PL.stand === 'object' && lineup(from, to, PL.stand, PL.site || stSite)) return;   // (G820: the page's site, as its skip read it)
    // 182c: the page's own start (39c_placement placeStart: the stand or the spawn, then seated); `seat`, the page's word that
    // its aeroplane was seated (sim_link always says so) - a gate that asks for no seat keeps the bare datum
    const ground = PL.seat && typeof world.terrainH === 'function' ? (x, z) => world.terrainH(x, z) : null;
    if (stand) {
      CORE.placeStart(sim, from, stand, ground, def.refs);
      ap.setRoute(from, to);
      arriveOn(ap, PL.arrive);   // TAXI-HOME
      ap.departFrom(from, to, stSite);
    } else {
      CORE.placeStart(sim, from, null, ground, def.refs);
      ap.setRoute(from, to);
    }
  }
  // G820 (C1c): THE SKIP TO LINE-UP - app.js placeLinedUp, statement for statement: the question asked on the stand of a
  // pilot planning from there (its own taxi's end, ap.lineupPose), the aeroplane back to its reset pose, then onto the
  // pose (placeAtLineup), every engine running, and the flight's pilot handed the HOLD (departFrom { atHold })
  function lineup(from, to, stand, stSite) {
    // WS-188 (Pilot, 12 Dec, with Codex C2 in app.js): A FLOAT OR HULL BUILD ON ITS WHEELS SKIPS TOO. place() above has already
    // put every water start on its lane (floats, or a wet field) and returned, so only a land start reaches here - as on the page
    // (app.js skipStartAllowed). The old 'sim.hydro' refusal put the Petrel back on its stand while the page lined it up: placeCheck
    // then dropped the flight to the page's own physics
    if (typeof CORE.placeAtLineup !== 'function') return false;
    sim.reset(0); if (typeof sim.stance === 'function') sim.stance();
    CORE.placeAtStand(sim, from, stand);
    if (typeof CORE.seatOnGround === 'function') CORE.seatOnGround(sim, (x, z) => world.terrainH(x, z), def.refs);
    const q = mkPilot();
    if (typeof q.lineupPose !== 'function') return false;
    q.setRoute(from, to); q.departFrom(from, to, stSite);
    let pose = null;
    try { pose = q.lineupPose(); } catch (e) { pose = null; }
    sim.reset(0); if (typeof sim.stance === 'function') sim.stance();
    if (!pose) return false;
    CORE.placeAtLineup(sim, from, pose, world, def.refs);
    if (sim.setEngine && sim.eng) for (let i = 0; i < sim.eng.length; i++) sim.setEngine(i, { key: 'both', running: true });
    H.ap = mkPilot();
    H.ap.setRoute(from, to);
    arriveOn(H.ap, (init.place || {}).arrive);   // TAXI-HOME
    H.ap.departFrom(from, to, stSite, { atHold: pose });
    H.lineup = pose;
    return true;
  }
  // the step index runs on across a reset (a command stamped before it keeps its place); the epoch counts them
  function fresh() {
    sim.reset(0);
    H.ap = mkPilot();
    place();
    // G820 (C1c): the bench's test card (app.js startTestFlight: ap.setCard after the placement, before the start)
    if (init.pilot && init.pilot.card && H.ap.setCard) H.ap.setCard(init.pilot.card);
    // G2120 ROUTE-DRAW: the route the page's pilot had armed when the flight was asked (sim_link.js begin)
    if (init.pilot && init.pilot.route && H.ap.flyRoute) H.ap.flyRoute(init.pilot.route);
    H.started = false; H.epoch++; H.apGen = (H.apGen || 0) + 1;
    H.end = { air: false, wasAir: false, still: 0, over: false };
    H.ra = null;   // WS-291: the rudder assist's memory goes with the flight
  }
  // G2400 (FREIGHT-STRAP): the load aboard as the page's sim carries it when the flight began (sim_link's begin: its
  // sim.freight()) - before the reset, which keeps it; a kept sim takes the page's list too (none clears it). A sim that
  // never had one and is handed none is not asked (the byte-identity)
  if (typeof sim.setFreight === 'function') sim.setFreight(init.freight || null);
  fresh();
  // ...and a sim made HERE for a page whose own had lived before (the shed's load test, an earlier flight flown inline)
  // takes the page's sim.out as it stands: what the pilot's first update reads before the first step (G820)
  if (!kept && init.out && sim.out) for (const k of Object.keys(init.out)) if (k !== 'hydro') sim.out[k] = init.out[k];

  // app.js resyncPhase (the hand given back to the pilot)
  const GROUND = ['DEPART', 'TAXI', 'LINEUP', 'HOLD', 'STOP', 'ROLL', 'LIFTOFF', 'ROLLOUT', 'STOPPED', 'ABORT', 'PUTDOWN'];
  function resyncPhase() {
    const ap = H.ap, onG = sim.wheelsOnGround(), cg = sim.cgPos(), v = sim.cgVel();
    const agl = cg[1] - world.terrainH(cg[0], cg[2]);
    const Vg = Math.hypot(v[0], v[2]);
    const wasGround = GROUND.indexOf(ap.phase) >= 0;
    if (onG === 0 && agl > 10 && wasGround) return 'CLIMB';
    if (onG >= 2 && Vg < 15 && !wasGround) return 'ROLLOUT';
    return ap.phase;
  }
  // G820 (C1c): app.js manualEnding - THE ENDING WHEN IT IS YOU, in the step it ends on (the page's copy runs
  // inside its script(), every step, inline; its state - airborneSeen / wasAir / stillT - lives here as H.end, reset
  // where the page resets it: a new flight, a new leg, the hand taken; `over` is the page's flightOver, sent)
  function manualEnding(dt) {
    const ap = H.ap, E = H.end;
    if (E.over || ap.phase === 'STOPPED') return;
    const cg = sim.cgPos(), v = sim.cgVel(), onG = sim.wheelsOnGround();
    const agl = cg[1] - world.terrainH(cg[0], cg[2]);
    if (agl > 15) E.air = true;
    if (!E.air) return;
    if (onG > 0 && E.wasAir) {
      E.wasAir = false;
      const F = ap.frame, o = sim.out || {};
      if (F) {
        const rx = cg[0] - F.ox, rz = cg[2] - F.oz;
        const Vt = Math.hypot(v[0] - (o.windX || 0), v[1] - (o.windY || 0), v[2] - (o.windZ || 0));
        ap.tdInfo = { sink: -v[1], z: -rx * F.uz + rz * F.ux, x: rx * F.ux + rz * F.uz,
                      V: Vt * (o.easK || 1), drift: -v[0] * F.uz + v[2] * F.ux };
      }
    } else if (onG === 0 && agl > 2) E.wasAir = true;
    const Vg = Math.hypot(v[0], v[2]);
    E.still = (onG >= 2 && Vg < 1.0) ? E.still + dt : 0;
    if (E.still < 3) return;
    const PL = init.place || {};
    const to = (PL.to == null || PL.to === 'CIRCUIT') ? aeroById(H.legFrom || PL.from || 'HOME') : aeroById(PL.to);
    const near = !!to && Math.hypot(cg[0] - to.x, cg[2] - to.z) < 1000;
    if (!ap.report) ap.report = { verdicts: [], outcome: null, landing: null };
    if (!ap.report.outcome) ap.report.outcome = near ? 'completed' : 'landed-out';
    if (!near) ap.tdInfo = null;
    ap.phase = 'STOPPED';
  }
  function writeCtl(set) {
    const c = sim.ctl;
    for (const k of Object.keys(set)) {
      if (k !== 'eng') { c[k] = set[k]; continue; }
      c.eng = Array.isArray(set.eng) ? set.eng.map(e => (e ? Object.assign({}, e) : e)) : null;
    }
  }
  // INP.write's door: the hand's axes every step it is on; an engine lever only where the aeroplane has one
  // G2480 (HAND-CONTROLS): the toe brakes' brakeD and the water rudders' wr with them - before G2480 the hand's
  // packet stopped at the flaps, and a differential brake the page set never reached the worker's sim. wr's null is a
  // value (THE RULE), so it is written whenever the packet carries the field
  const HAND_KEYS = ['de', 'da', 'dr', 'thr', 'brake', 'brakeD', 'flap'];
  H.HAND_KEYS = HAND_KEYS;
  function writeHand(h) {
    const c = sim.ctl;
    for (const k of HAND_KEYS) if (h[k] != null) c[k] = h[k];
    if ('wr' in h) c.wr = h.wr === 0 || h.wr === 1 ? h.wr : null;
    if (h.twLock === 0 || h.twLock === 1) c.twLock = h.twLock;   // G3800: the tailwheel lock (the hand's own handle)
    if ('gear' in c && (h.gear === 0 || h.gear === 1)) c.gear = h.gear;   // RETRACT-1: the gear handle (a retract build's ctl only)
    if ('dump' in c && (h.dump === 0 || h.dump === 1)) c.dump = h.dump;   // WATER TANKS: the dump valve (a build with water only)
    if ('airbrake' in c && h.airbrake >= 0 && h.airbrake <= 1) c.airbrake = h.airbrake;   // AIRBRAKES: the handle (a build with brakes only)
    if ('ski' in c && (h.ski === 0 || h.ski === 1)) c.ski = h.ski;   // WS-247 (SKIS): the wheel-skis' selector (a wheel-ski build's ctl only; null leaves the surface's rule)
    if (Array.isArray(h.eng) && Array.isArray(c.eng))
      for (let i = 0; i < c.eng.length && i < h.eng.length; i++) if (h.eng[i] != null && c.eng[i]) c.eng[i].thr = h.eng[i];
  }
  // G2480: what only the hand writes leaves with it - the toe brakes' split (the pilot clears brakeD every update
  // anyway, outside the box) and the water rudders' handle (the pilot never knew it: THE RULE again)
  function handOff(c) { c.brakeD = 0; c.wr = null; }
  function apply(c) {
    const ap = H.ap;
    switch (c.cmd) {
      case 'ctl':
        writeCtl(c.set || {});
        // G815: a lever of one engine (the page's ctl.eng[i].k = v), after any whole-array write
        if (c.eng) for (const e of c.eng) if (Array.isArray(sim.ctl.eng) && sim.ctl.eng[e[0]]) sim.ctl.eng[e[0]][e[1]] = e[2];
        break;
      case 'hand': H.hand = c.ctl || null; break;
      case 'start': H.started = true; break;
      case 'hold': H.started = false; break;
      case 'manual':
        if (!!c.on === H.manual) break;
        H.manual = !!c.on;
        H.ra = null;                              // WS-291: the assist starts fresh with each hand
        if (H.manual) H.end.still = 0;           // app.js setManual(true): stillT = 0
        if (!H.manual) {
          handOff(sim.ctl);                       // app.js setManual(false): the hand's own fields off the aeroplane (G2480)
          if (ap.reEngage) ap.reEngage({ phase: resyncPhase() });
          if (ap.budget) ap.budget = Math.max(ap.budget, ap.t + 300);
        }
        break;
      case 'setEngine': {
        // the cockpit's starterOk is the page's (the bus): the view reads it when the key turns and sends it along
        const had = Object.prototype.hasOwnProperty.call(sim, 'starterOk'), was = sim.starterOk;
        if ('starterOk' in c) sim.starterOk = () => !!c.starterOk;
        sim.setEngine(c.i, c.patch);
        if (had) sim.starterOk = was; else delete sim.starterOk;
        break;
      }
      case 'impulse': sim.impulse(c.i, c.ix || 0, c.iy || 0, c.iz || 0); break;
      case 'gearEmerg': if (typeof sim.gearEmergency === 'function') sim.gearEmergency(); break;   // AMPH-GEAR: the page pilot's emergency extension
      case 'cert': if (typeof sim.certStamp === 'function') sim.certStamp({ Ft: c.Ft, Fc: c.Fc }); break;   // G1831 (DMG-D2a)
      // G2400 (FREIGHT-STRAP): the load changes at a stop (delivered, the next stage's aboard): the page's list, at its step
      case 'freight': if (typeof sim.setFreight === 'function') sim.setFreight(c.adds || null); break;
      case 'setCard': if (ap.setCard) ap.setCard(c.card || {}); break;
      // G2273 (ACCEPT): THE ACCEPTANCE LEG flies where the pilot flies (72_accept.js acceptLegStart, the page's own door
      // when the flight is inline: accept_rec.js); its state rides the pilot's fields to the page (ap.accept)
      case 'accept': {
        const start = CORE.acceptLegStart || (typeof acceptLegStart === 'function' ? acceptLegStart : null);
        if (c.op === 'start' && start && !H.accept) H.accept = start(sim, ap, def, c.o || {});
        else if (c.op === 'abort' && H.accept) { H.accept.abort(ap, c.why || 'aborted'); H.accept = null; }
        break;
      }
      case 'setDay': world.setDay(c.day || {}); world.__simV = (world.__simV || 0) + 1; break;
      case 'obst': case 'world': case 'premises': simHostWorldOp(world, c); break;
      // G815: the page's viewers' wind queries, replayed where they sat between the page's steps (sim_link.js): they
      // move the climate sampler's reference (09_climate.js wind), which a first substep at the same t reuses
      case 'windq': if (world.wind) for (const q of c.q || []) world.wind(q[0], q[1], q[2], q[3]); break;
      // G815: the page climate's convection cache, carried (09_climate.js convState / convSeed) - its exact inputs
      // are the first moment the page's day met the key, which this world's day never lived
      case 'conv': if (world.climate && world.climate.convSeed) H.convSeeded = world.climate.convSeed(c.s); break;
      case 'reset': fresh(); break;
      // G820 (C1c): FLY ON - app.js nextLeg: a fresh pilot departing from where the last leg ended, NO reset (the
      // aeroplane, its engines and the clock carry on); the destination as the page's select has it
      case 'leg': {
        const cur = aeroById(c.from), to = (c.to == null || c.to === 'CIRCUIT') ? cur : aeroById(c.to);
        if (H.accept) { H.accept.abort(ap, 'a new leg began'); H.accept = null; }   // G2273: the leg belonged to that pilot
        H.ap = mkPilot();
        arriveOn(H.ap, c.arrive || null);   // TAXI-HOME: the leg's To decides (the page's arriveFor)
        H.ap.departFrom(cur, to);
        H.legFrom = c.from; if (init.place) init.place = Object.assign({}, init.place, { to: c.to, arrive: c.arrive || null });   // (TAXI-HOME: the leg's arrival with it)
        H.apGen++;
        H.end = { air: false, wasAir: false, still: 0, over: H.end.over };
        break;
      }
      // G1945 DEST-TO: a new To (app.js setTo): the pilot's destination moves - 43_pilot.js ap.setDest, as the page's
      case 'dest': {
        const to = c.to == null ? null : aeroById(c.to);
        if (to && ap.setDest) ap.setDest(to);
        if (to && init.place) init.place = Object.assign({}, init.place, { to: c.to });
        break;
      }
      // G2120 ROUTE-DRAW: a drawn route (app.js routeFly): the pilot's flyRoute, as the page's (null leaves it)
      case 'route': if (ap.flyRoute) ap.flyRoute(c.route || null); break;
      case 'over':   // the page's flightOver (the card up): the hand's ending stands down; endFlight's outcome (G130) written as the page writes it
        H.end.over = !!c.on;
        if (c.on && c.outcome) { if (!ap.report) ap.report = { verdicts: [], outcome: c.outcome, landing: null }; else if (!ap.report.outcome) ap.report.outcome = c.outcome; }
        break;   // app.js fullReset: a fresh pilot on the same route, held until a 'start'
    }
  }
  // a command queued for step k (the next boundary when absent or past)
  H.queueCmd = c => {
    const k = c.k == null ? H.steps : c.k;
    const e = { k, c };
    let i = H.queue.length;
    while (i > 0 && H.queue[i - 1].k > k) i--;
    H.queue.splice(i, 0, e);
  };
  function applyDue() {
    while (H.queue.length && H.queue[0].k <= H.steps) {
      const e = H.queue.shift();
      if (e.c.k != null && e.c.k < H.steps) H.late++;
      if (H.log.length >= SIM_HOST_LOG) { H.log.shift(); H.logDropped++; }
      H.log.push({ k: H.steps, c: e.c });
      apply(e.c);
    }
  }
  // ONE STEP: app.js loop()'s `script(1/60); sim.step(1/60)`, the commands before it, the day after it
  // (`noDay`: the caller ticks the day itself, after a batch - H.dayTick)
  H.dayTick = dt => { if (dayOn && world.dayTick) { const cg = sim.cgPos(); world.dayTick(dt, sim.t, cg[0], cg[2]); } };
  H.split = null;   // STEP-SPLIT (simHostSplit): null = off, nothing timed
  H.step = noDay => {
    const SP = H.split !== null && H.split.n < SIM_HOST_SPLIT_N ? H.split : null;
    let t0 = SP ? performance.now() : 0, t1 = 0;
    applyDue();
    if (SP) { t1 = performance.now(); SP.due.push(t1 - t0); t0 = t1; }
    const ap = H.ap, dt = SIM_HOST_DT;
    if (!H.started) sim.ctl.brake = 0.6;
    else if (H.manual) {
      if (H.accept) { H.accept.abort(ap, 'the hand took the controls'); H.accept = null; }   // G2273
      if (H.hand) writeHand(H.hand);
      // WS-291 (RUDDER ASSIST): the foot the hand has not got, added to its rudder (39d_rudder_assist.js) - never under the AP
      // box, never at OFF (the hand's packet then carries 'off' or nothing: today's step to the bit)
      if (H.hand && (H.hand.ra === 'dir' || H.hand.ra === 'pos') && !(ap.box && ap.box.on) && CORE.makeRudderAssist) {
        if (!H.ra) H.ra = CORE.makeRudderAssist(sim, def, world);
        H.ra.step(dt, sim.ctl, H.hand.ped, H.hand.ra, H.hand.rs, H.hand.dl);
      }
      if (ap.box && ap.box.on) ap.update(dt); else ap.t += dt;
      manualEnding(dt);
    } else {
      // G2273 (ACCEPT): the leg's procedure before the pilot's update, as GATE ACCEPT flies it (_accept_fly.js)
      if (H.accept) { const st = H.accept.tick(sim, ap); if (st === 'done' || st === 'aborted') H.accept = null; }
      ap.update(dt);
    }
    if (H.crashed()) sim.ctl.thr = 0;     // G2105: the crash ending closes the throttle (app.js script(), the inline path's)
    if (SP) { t1 = performance.now(); SP.pilot.push(t1 - t0); t0 = t1; }
    sim.step(dt);
    if (SP) { t1 = performance.now(); SP.sim.push(t1 - t0); t0 = t1; }
    if (!noDay) H.dayTick(dt);
    if (SP) { SP.day.push(performance.now() - t0); SP.n++; }
    H.steps++;
  };
  H.diverged = () => !Number.isFinite(sim.p[1]) || !!(sim.fault && sim.fault());   // G1801: or a node past the velocity guard
  H.crashed = () => !!(sim.damage && sim.damage().over);   // G1470 (TREE-CRASH)

  // THE SNAPSHOT: the head, p, v, the fuel masses into `f` (a Float64Array of H.len)
  H.write = (f, x) => {
    const cg = sim.cgPos(), cv = sim.cgVel();
    f[S.STEP] = H.steps; f[S.T] = sim.t; f[S.WV] = world.__simV || 0; f[S.N] = n;
    f[S.FLAGS] = (H.diverged() ? S.F_DIVERGED : 0) | (withV ? S.F_V : 0) | (x.running ? S.F_RUNNING : 0) |
                 (H.manual ? S.F_MANUAL : 0) | (H.started ? S.F_STARTED : 0) | (H.crashed() ? S.F_CRASHED : 0);
    f[S.CG] = cg[0]; f[S.CG + 1] = cg[1]; f[S.CG + 2] = cg[2];
    f[S.CGV] = cv[0]; f[S.CGV + 1] = cv[1]; f[S.CGV + 2] = cv[2];
    f[S.TOTALM] = sim.totalM; f[S.WHEELS] = sim.wheelsOnGround(); f[S.SMAX] = sim.stats().smax;
    f[S.LATE] = H.late; f[S.EPOCH] = H.epoch; f[S.NF] = fuelIdx.length;
    f[S.SEQ] = x.seq; f[S.WALL] = x.wall; f[S.DUE] = x.due != null ? x.due : x.wall; f[S.STEPMS] = x.stepMs; f[S.DIL] = x.dil; f[S.DROPPED] = x.droppedS;
    f[S.MAXMS] = x.maxMs; f[S.RAN] = x.ran; f[S.ALLOCS] = x.allocs; f[S.RATE] = x.rate;
    let o = S.HEAD;
    const p = sim.p, v = sim.v, N3 = 3 * n;
    for (let i = 0; i < N3; i++) f[o + i] = p[i];
    o += N3;
    if (withV) { for (let i = 0; i < N3; i++) f[o + i] = v[i]; o += N3; }
    for (let j = 0; j < fuelIdx.length; j++) f[o + j] = sim.m[fuelIdx[j]];
  };
  const rare = {};
  let genSent = 0;
  // G1850: the broken list's hop (what the page holds), the core's node (the body's refs)
  let dmgHop = simDmgHop0();
  const dmgCore = (def.refs && def.refs.noseFrame && def.refs.noseFrame.length) ? def.refs.noseFrame[0] : 0;
  H.dmgBytes = 0; H.dmgSends = 0; H.dmgMs = 0;   // the hop's cost, read by GATE DMGSKIN
  const occHop = simOccHop(sim);                   // G2373: null with no occupants' record (the layer off)
  // WS-681 (Deform 28 Dec): THE SOLVER'S CAREFUL FRAMES AND THE GUARD'S FALLBACKS (DMG.armedN / guardN), for the page's perf()
  // (a benchmark reads them beside the step's ms) - at most once a second of wall time, only once the solver has armed a
  // frame; nothing for an aeroplane that never yielded. Off the step: read here, where the snapshot is made
  let armAt = -1e9;
  H.meta = () => {
    const ap = H.ap, A = {};
    // G820 (C1c): a NEW PILOT (Fly on's leg, the skip's) - every field again, and the view starts its copy afresh
    const apNew = H.apGen !== genSent;
    if (apNew) { genSent = H.apGen; for (const k of Object.keys(rare)) delete rare[k]; }
    for (const k of Object.keys(ap)) {
      // G3560 (AP-HONEST): THE NAVIGATOR'S READOUTS (38_nav.js: mode, the active leg, arrived, `last` - the box's NAV
      // mode), sent only when `last` is a new object (the navigator writes one per update while it flies a leg); a
      // navigator at rest (last null) sends nothing at all, so a flight off the box carries what it always carried
      if (k === 'nav') {
        const N = ap.nav, L = N ? N.last : null;
        if (L !== (rare.navLast === undefined ? null : rare.navLast)) { rare.navLast = L; A.nav = N ? { mode: N.mode, active: N.active, arrived: !!N.arrived, last: simHostPlain(L, 3) || null } : null; }
        continue;
      }
      if (SIM_HOST_AP_SKIP.indexOf(k) >= 0) continue;
      const d = Object.getOwnPropertyDescriptor(ap, k);
      if (!d || d.get || typeof d.value === 'function') continue;
      const v = d.value;
      if (v === null || typeof v !== 'object') { A[k] = v; continue; }
      if (k === 'route') { A.route = { from: v.from && v.from.id, to: v.to && v.to.id }; continue; }
      if (k === 'report') {
        const sig = (v.verdicts ? v.verdicts.length : 0) + ':' + (v.phases ? v.phases.length : 0) + ':' + v.outcome + ':' + !!v.landing;
        if (rare.report !== sig) { rare.report = sig; A.report = simHostPlain(v, 5); }
        continue;
      }
      if (SIM_HOST_AP_RARE.indexOf(k) >= 0) { if (rare[k] !== v) { rare[k] = v; A[k] = simHostPlain(v, 5); } continue; }
      if (k === 'intent' && snapSame) { A.intent = simHostIntent(v, rare); continue; }   // PHYS2-SNAP
      A[k] = simHostPlain(v, 4);
    }
    for (const k of SIM_HOST_AP_RARE) if (!(k in ap) && rare[k] !== undefined) { rare[k] = undefined; A[k] = null; }
    const HY = sim.hydro;
    const dmgB = simDmgHop(sim, dmgHop, dmgCore);
    if (dmgB) { H.dmgMs += dmgHop.ms; H.dmgSends++; H.dmgBytes += JSON.stringify(dmgB).length; }
    const drv = simDrvOf(sim);                      // G1826
    const struct = sim.damage ? sim.damage().structural : null;   // DMG-D4b (train 41): only once damaged (nothing sent for a whole aeroplane)
    let dmgArm = null;                              // WS-681: [armedN, guardN], at most once a second
    if (sim.damage) { const armNow = performance.now(); if (armNow - armAt >= 1000) { const D = sim.damage(); if (D.armedN || D.guardN) { armAt = armNow; dmgArm = [D.armedN || 0, D.guardN || 0]; } } }
    const occ = occHop ? occHop() : undefined;      // G2373: once, at an event's close
    return {
      out: simHostPlain(sim.out, 3, ['hydro']),
      eng: simHostPlain(sim.eng, 3),
      // G1470: the crash's verdict for the page's card (why), once it is one
      dmg: sim.damage && sim.damage().crashed ? (d => ({ crashed: d.crashed, over: d.over, reason: d.reason, at: d.at, rest: d.rest, fall: d.fall, sinking: !!d.sinking, sunk: d.sunk == null ? null : d.sunk, brokeUp: d.brokeUp || null, propStrike: d.propStrike, members: d.members, breaks: d.breaks })) (sim.damage()) : null,
      fuel: simHostPlain(sim.fuel, 3),
      // G1180 (LOC-SWITCH): a float's tables of vectors (W, dq, per) do not survive the plain copy at depth 2 - they
      // came over as arrays of undefined and the page's spray threw on every frame under the worker (the water taxi
      // drew nothing for 16 s). They stay here: the page refills W from the mirrored nodes (ctx.fill), and gets the
      // WET panels the spray reads, flat (simHostPanels)
      // G2834 (WATER-FX-FIX, objective 5): and h, the float's water level - only the hydro pass writes it (32_hydro.js
      // hydroSolverCompute), so under the worker the page's was never set and every spray particle and chine sheet was
      // emitted at y = NaN: no touchdown splash, no spray on float landings (the user, HWCOV's runs)
      hydro: HY ? { wet: HY.wet, tick: HY.tick, floats: HY.floats.map(fx => ({ side: fx.side, wet: fx.wet, h: fx.h, out: simHostPlain(fx.out, 2, ['W', 'dq', 'per', 'd']), per: simHostPanels(fx.out.per), lam: fx.lam.slice() })) } : null,
      wheels: sim.wheelContacts ? sim.wheelContacts() : null,
      // G2090 (WATER-LOOK): the wet body's contacts (32_hydro.js wetFx), only while any - a dry flight sends nothing
      wet: simHostWet(sim),
      ctl: simHostPlain(sim.ctl, 3),
      ap: A, apNew,
      ...(dmgB ? { dmgB } : {}),   // G1850: only when it changed
      ...(drv ? { drv } : {}),     // G1826: only once the drivetrain has a state
      ...(struct && struct.damaged ? { struct } : {}),   // DMG-D4b (train 41): the aeroplane's integrity, once damaged
      ...(dmgArm ? { dmgArm } : {}),                     // WS-681: the careful frames and the guard's fallbacks (perf())
      ...(occ !== undefined ? { occ } : {}),   // G2373: the occupants' bands, once (null: a reset took them)
    };
  };
  // the pilot's rare fields go again after a re-init of the view (a new epoch)
  H.forgetRare = () => { for (const k of Object.keys(rare)) delete rare[k]; dmgHop = simDmgHop0(); if (occHop) occHop.forget(); };   // (G1850: a new view holds nothing)
  H.ready = () => ({ kind: 'ready', n, substeps: def.params.substeps, withV, len: LEN, fuelIdx: fuelIdx.slice(),
                     slots: SIM_SNAP, dt: SIM_HOST_DT, defSig: simHostDefSig(def), epoch: H.epoch,
                     phys2: snapSame });   // PHYS2: what THIS worker flies (true = the paths sent once), for the A/B's own check
  return H;
}

// what the page's own buildGen must agree with: the node count and the rest
// pose, FNV over the float64 bytes (a stale tools/flight_core.js in a cache
// would build another aeroplane - the view refuses it)
function simHostDefSig(def) {
  const a = new Float64Array(def.nodes.length * 4);
  def.nodes.forEach((nd, i) => { a[i * 4] = nd.p[0]; a[i * 4 + 1] = nd.p[1]; a[i * 4 + 2] = nd.p[2]; a[i * 4 + 3] = nd.m; });
  const u = new Uint8Array(a.buffer);
  let h = 2166136261;
  for (let i = 0; i < u.length; i++) h = Math.imul(h ^ u[i], 16777619) >>> 0;
  return def.nodes.length + ':' + h.toString(16);
}

// G1096: A RIG'S PLACEMENT (app.js FLIGHT_PROBE.place). The rigs held or carried the aeroplane by writing the page's
// sim().p / .v; under the physics worker that sim is a VIEW of the worker's, and the next snapshot undid the write
// (C3b, 2026-09-30: every view of a hold at the stand, the aeroplane still rolling). The same writes, made on the sim
// that flies - the page's own inline, the worker's at once between two of its steps: every node shifted so the CG
// stands at `at` (a null axis kept) or by `by`, the velocities zeroed (`zeroV`) and / or kicked by `dv`. -> the CG
// WS-258 (a saved scene, the user 7 Dec): `turn` (radians) first turns the whole aeroplane about the vertical through its
// CG - positions and velocities, the same sense as a heading's - so a scene can moor it along a float, not only move it
function simHostPlace(sim, o, CORE) {
  // WS-258: A POSE - a fresh aeroplane, the game's own start (placeAtAerodrome: heading hdg, the design origin at x, z, y
  // over 0), never the live one turned (a whole-airframe rotation of a settled sim broke a floatplane up, 8 Dec). The
  // worker passes its CORE; the page has the function itself
  if (o.pose) {
    const PA = (CORE && CORE.placeAtAerodrome) || (typeof placeAtAerodrome === 'function' ? placeAtAerodrome : null);
    if (!PA) return null;
    sim.reset(0); PA(sim, { hdg: +o.pose.hdg || 0, spawn: [+o.pose.x || 0, +o.pose.z || 0], elev: +o.pose.y || 0 });
    return sim.cgPos();
  }
  const p = sim.p, v = sim.v, n = sim.n;
  if (o.turn) {
    const c0 = sim.cgPos(), ct = Math.cos(o.turn), sn = Math.sin(o.turn);
    for (let i = 0; i < n; i++) {
      const x = p[i * 3] - c0[0], z = p[i * 3 + 2] - c0[2];
      p[i * 3] = c0[0] + x * ct + z * sn; p[i * 3 + 2] = c0[2] - x * sn + z * ct;
      const vx = v[i * 3], vz = v[i * 3 + 2];
      v[i * 3] = vx * ct + vz * sn; v[i * 3 + 2] = -vx * sn + vz * ct;
    }
  }
  let d = o.by || null;
  if (o.at) { const c = sim.cgPos(); d = [0, 1, 2].map(j => (o.at[j] == null ? 0 : o.at[j] - c[j])); }
  if (d) for (let i = 0; i < n; i++) { p[i * 3] += d[0]; p[i * 3 + 1] += d[1]; p[i * 3 + 2] += d[2]; }
  if (o.zeroV) for (let i = 0; i < n * 3; i++) v[i] = 0;
  if (o.dv) for (let i = 0; i < n; i++) { v[i * 3] += o.dv[0]; v[i * 3 + 1] += o.dv[1]; v[i * 3 + 2] += o.dv[2]; }
  return sim.cgPos();
}

// ---- THE THREAD: messages, the clock, the buffers --------------------------
// port: { post(msg, transfer), on(fn(msg)), close() } - self in a browser
// worker, parentPort under node's worker_threads (the gate)
function simHostBody(CORE, SH, port) {
  const S = SH.SIM_SNAP;
  const wallNow = () => performance.timeOrigin + performance.now();
  let H = null, world = null, bootInfo = null;
  let preWorld = [], dropped = 0;   // G815: world ops before the world exists; commands that found no flight
  let making = false, held = [];    // G820: a boot being fetched - what arrives meanwhile waits for it, in order
  let pool = [], allocs = 0, seq = 0;
  let running = false, wall0 = 0, step0 = 0, rate = 1, timer = null;
  let clocked = false;   // WS-821 (A0 29 Dec): the wall clock has run ('run'): a lockstep host (a rig's legacy clock) never runs it, and its dilation is no reading
  let beatAt = 0, stalled = false;  // G1365: the last page beat heard (wall ms); the clock held for want of one
  // G612's readings: a step's cost (ms, eased), the dilation's window (sim s at the set rate over wall s,
  // decaying over a second) and the sim time let go when the physics cannot hold real time
  const P = { stepMs: 0, simW: 0, wallW: 0, lastWall: 0, droppedS: 0, guarded: 0, stalls: 0, stallS: 0, stallAt: 0 };
  // WS-821: NaN (no reading) on a host whose clock never ran - the rig's lockstep posts its steps and the pump never measures; it read
  // 1.000 there (the w17 page leg on the 1060: 18 % of real time, dil 1.000), taken for 100 % physics. The snapshot's slot carries the NaN
  const dil = () => (!clocked ? NaN : P.wallW > 0.2 ? P.simW / P.wallW : 1);
  const post = (m, tr) => { try { port.post(m, tr || []); } catch (e) { /* the page is gone */ } };
  // (due: G1100, the newest state's moment on the clock's schedule - the pump's; none = now)
  function publish(ran, maxMs, due) {
    const SP = H.split, ts = SP ? performance.now() : 0;   // STEP-SPLIT: the snapshot's write + post
    let buf = null;
    while (pool.length && !buf) { const b = pool.pop(); if (b.byteLength === H.len * 8) buf = b; }
    if (!buf) { buf = new ArrayBuffer(H.len * 8); allocs++; }
    const wall = wallNow();
    H.write(new Float64Array(buf), { seq: seq++, wall, due: due != null ? due : wall, stepMs: P.stepMs, dil: dil(), droppedS: P.droppedS,
                                     maxMs, ran, allocs, rate, running });
    post({ kind: 'snap', buf, meta: H.meta() }, [buf]);
    if (SP && SP.snap.length < SIM_HOST_SPLIT_N) SP.snap.push(performance.now() - ts);
  }
  function stepTimed(noDay) {
    const s0 = performance.now();
    H.step(noDay);
    const ms = performance.now() - s0;
    P.stepMs = P.stepMs ? P.stepMs + 0.1 * (ms - P.stepMs) : ms;
    return ms;
  }
  function anchor() { wall0 = wallNow(); step0 = H.steps; P.lastWall = wall0; }
  function pump() {
    timer = null;
    if (!running || !H) return;
    let t = wallNow();
    // G1365: the page has drawn nothing for SIM_HOST_STALL_MS - the clock runs to that moment and holds (the next beat
    // goes on from here: beat() below)
    const cut = beatAt + SIM_HOST_STALL_MS, hold = t > cut;
    if (hold) t = cut;
    const dW = Math.min(0.25, Math.max(0, (t - P.lastWall) / 1000));
    P.lastWall = t;
    let owed = Math.floor((t - wall0) / 1000 * 60 * rate) - (H.steps - step0);
    if (owed > SIM_HOST_CATCH) {
      // the physics cannot hold real time: the excess is let go, and the dilation says so
      const drop = owed - SIM_HOST_CATCH;
      wall0 += drop / (60 * rate) * 1000; P.droppedS += drop / 60; P.guarded++;
      owed = SIM_HOST_CATCH;
    }
    let ran = 0, maxMs = 0, told = 0;
    while (ran < owed) {
      const ms = stepTimed(); ran++;
      if (ms > maxMs) maxMs = ms;
      if (H.diverged()) { running = false; break; }
      // SLOW-EVEN (WS-391): a processor that needs most of real time for a step publishes EVERY step - four at once were one new
      // pose each 92 ms on the phone, and the ground stood still two frames in three
      if (ran < owed && P.stepMs * 60 * rate > 900) { publish(1, ms); told++; }
    }
    const k = Math.exp(-dW);
    P.simW = P.simW * k + ran / 60 / rate; P.wallW = P.wallW * k + dW;
    if (ran) publish(ran - told, maxMs, wall0 + (H.steps - step0) / (60 * rate) * 1000);   // one snapshot a turn: the newest state (G1100: stamped with when it was due)
    if (!running) return;
    if (hold) { stalled = true; P.stalls++; P.stallAt = cut; return; }   // held: no timer until a beat
    const next = wall0 + (H.steps - step0 + 1) / (60 * rate) * 1000;
    timer = setTimeout(pump, Math.max(0, next - wallNow()));
  }
  function stopClock() { running = false; stalled = false; if (timer) { clearTimeout(timer); timer = null; } }
  // G1365: the page drew a frame. A held clock re-anchors on now: the wall time it spent held is let go, not owed
  function beat() {
    beatAt = wallNow();
    if (!running || !stalled || !H) return;
    stalled = false; P.stallS += (beatAt - P.stallAt) / 1000;
    anchor(); pump();
  }
  function initHost(m) {
    stopClock();
    const keep = m.world === 'keep' ? world : null;
    // G815: the world's ops the last flight had queued and never reached (sent between flights) are the world's now
    if (H && keep) for (const e of H.queue) if (SH.simHostIsWorldOp(e.c)) SH.simHostWorldOp(world, e.c);
    const t0 = performance.now();
    const onWorld = w => { for (const c of preWorld) SH.simHostWorldOp(w, c); preWorld = []; };
    // G820 (C1c): the page's sim is the one it flew last (`keepSim`) and the build is the same: this one too
    const specStr = JSON.stringify(m.spec);
    const keepSim = m.keepSim && H && keep && H.world === keep && H.specStr === specStr ? { def: H.def, sim: H.sim } : null;
    H = SH.makeSimHost(CORE, Object.assign({}, m, { onWorld, keepSim }), keep);
    H.specStr = specStr; H.keptSim = !!keepSim;
    world = H.world;
    pool = []; seq = 0;
    for (let i = 0; i < SIM_HOST_POOL; i++) pool.push(new ArrayBuffer(H.len * 8));
    allocs = 0;
    const r = H.ready();
    r.initMs = performance.now() - t0; r.boot = bootInfo; r.keptSim = H.keptSim;
    r.tok = m.tok;   // WS-161: the init this ready answers (sim_link onReady takes only its flight's own)
    post(r);
    publish(0, 0);
  }
  // a command with no flight to take it: a world op waits for (or goes straight to) the world; the rest is dropped
  function orphan(c) {
    if (!SH.simHostIsWorldOp(c)) { dropped++; return; }
    if (world) SH.simHostWorldOp(world, c); else preWorld.push(c);
  }
  // the trimmed boot through the page's URLs, then `then(boot)`; everything else that arrives waits (held)
  function fetchThen(F, then) {
    const t0 = performance.now();
    making = true;
    SH.simHostFetchBoot(F.base, F.name, { hydro: F.hydro, raster: F.raster, variant: F.variant }).then(boot => {
      bootInfo = { fetchMs: performance.now() - t0, bytes: boot ? SH.simHostBootBytes(boot) : 0,
                   cooked: boot && boot.premCook ? boot.premCook.raster.length : 0, fetched: boot && boot.fetched || null };
      try { then(boot); } catch (err) { post({ kind: 'error', error: String(err && err.stack || err) }); }
    }).catch(err => post({ kind: 'error', error: String(err && err.stack || err) })).then(() => {
      making = false;
      const q = held; held = [];
      for (const x of q) onMsg(x);
    });
  }
  function onMsg(m) {
    if (!m) return;
    if (making && m.cmd !== 'release' && m.cmd !== 'state' && m.cmd !== 'ping') { held.push(m); return; }
    try {
      switch (m.cmd) {
        case 'mkworld': {
          // G820 (C1c): the world before any flight (the page's boot); the next init keeps it
          const mk = boot => {
            const t0 = performance.now();
            world = SH.simHostMakeWorld(CORE, Object.assign({}, m.world, { boot, fetch: null }), w => { for (const c of preWorld) SH.simHostWorldOp(w, c); preWorld = []; });
            post({ kind: 'world', ms: performance.now() - t0, boot: bootInfo, v: world.__simV });
          };
          if (m.world && m.world.fetch) fetchThen(m.world.fetch, mk); else mk(m.world && m.world.boot || null);
          return;
        }
        case 'init':
          if (m.world === 'keep' && !world) { post({ kind: 'error', error: 'init: keep, but no world here' }); return; }
          if (m.world && m.world.fetch) {
            fetchThen(m.world.fetch, boot => initHost(Object.assign({}, m, { world: Object.assign({}, m.world, { boot, fetch: null }) })));
            return;
          }
          if (m.world && m.world.boot) bootInfo = { bytes: SH.simHostBootBytes(m.world.boot) };
          initHost(m);
          return;
        case 'release': if (m.buf) pool.push(m.buf); return;
        case 'run': if (H && !running) { running = true; clocked = true; beatAt = wallNow(); anchor(); pump(); } return;
        case 'beat': beat(); return;
        case 'pause': stopClock(); if (H) publish(0, 0); return;
        // G1096: a rig's placement - at once, at this step boundary (lockstep: after every step the page posted; real
        // time: between two turns), the snapshot published, then the word the page's promise waits for
        case 'place': { const cg = H ? SH.simHostPlace(H.sim, m, CORE) : null; if (H) publish(0, 0); post({ kind: 'placed', id: m.id, cg, p: m.withP && H ? Array.from(H.sim.p) : undefined }); return; }   // WS-258: withP - the nodes as placed, not the page's mirror a frame or two late
        case 'rate': rate = m.x > 0 ? m.x : 1; if (running) anchor(); return;
        case 'steps': {
          // LOCKSTEP: exactly n steps now, a snapshot after each (`every`) or after the last. `dayBatch` (G815, the
          // page's rig clock): the day ticks ONCE after the n steps, n/60 s - app.js loop() ticks DAY_CLOCK once a
          // frame after the frame's steps, and a day ticked twice by 1/60 is not the day ticked once by 2/60 to the bit
          if (!H) return;
          stopClock();
          const n = m.n | 0, each = !!m.every, batch = !!m.dayBatch;
          let maxMs = 0, ran = 0;
          while (ran < n) {
            const ms = stepTimed(batch); ran++;
            if (ms > maxMs) maxMs = ms;
            if (each && !batch) publish(1, ms);
            if (H.diverged()) break;
          }
          if (batch && ran) H.dayTick(ran / 60);   // app.js: DAY_CLOCK.tick(nStep / 60)
          if (!each || batch) publish(ran, maxMs);
          return;
        }
        case 'snap': if (H) publish(0, 0); return;
        // G815: THE WORLD'S FACTS at the page's points (the page asks its own world the same - a divergence's triage):
        // the day, the air, and per point the ground, the wind at sim time t, the surface, the trees and obstacles near
        case 'probe':
          // (G820: real time - the world's ops sent unstamped while the clock stood are the world's before the next step;
          // a probe answers for the world that step will meet. Lockstep's stamped ones keep their step)
          if (H && world) H.queue = H.queue.filter(e => { if (e.c.k == null && SH.simHostIsWorldOp(e.c)) { SH.simHostWorldOp(world, e.c); return false; } return true; });
          post({ kind: 'probe', tag: m.tag, facts: SH.simHostProbe(world, m.pts || [], m.t || 0, H, m.opts) }); return;
        case 'resend': if (H) { H.forgetRare(); publish(0, 0); } return;   // a new view: the pilot's rare fields again
        case 'log': if (H) { post({ kind: 'log', list: H.log.slice(), dropped: H.logDropped, late: H.late }); if (m.clear) H.log.length = 0; } return;
        case 'ping': post({ kind: 'pong', t: m.t, tw: wallNow(), buf: m.buf }, m.buf ? [m.buf] : []); return;
        case 'state': post({ kind: 'state', running, rate, stepMs: P.stepMs, dilation: dil(), droppedS: P.droppedS, guarded: P.guarded, stalls: P.stalls, stallS: P.stallS, stalled,
                             allocs, steps: H ? H.steps : 0, late: H ? H.late : 0, queued: H ? H.queue.length : 0,
                             worldV: world ? world.__simV || 0 : 0, preWorld: preWorld.length, dropped }); return;
        case 'stop': stopClock(); H = null; world = null; if (port.close) port.close(); return;
        case 'batch': for (const c of m.list || []) { if (H) H.queueCmd(c); else orphan(c); } return;
        default: if (H) H.queueCmd(m); else orphan(m);
      }
    } catch (err) {
      post({ kind: 'error', error: String(err && err.stack || err) });
    }
  }
  port.on(onMsg);
}

// the Blob's source: this file and the built core bundle, by URL next to the
// page, then the body. `ver` busts a stale cache: FLYDIY_BUILD for this file,
// FLYDIY_CORE_SHA for the core (the inlined core's own hash). `pre` (G815): the
// scripts the page's premises catalogue comes from (vendor three, the
// generators - PREMISES_GEN.collect reads them off `window`), imported first
// with `self.window = self`, so the worker composes the premises with the
// page's catalogue: without it a park's lawn and the like are not modifiers
// here, and the cooked raster cells they sign go stale.
function simHostSource(base, ver, coreVer, pre) {
  const q = v => (v ? '?v=' + encodeURIComponent(v) : '');
  const imp = (pre || []).map(f => 'importScripts(' + JSON.stringify(base + f + q(ver)) + ');\n').join('');
  return (imp ? 'self.window = self;\n' + imp : '') + 'self.module = { exports: {} };\n' +
    'importScripts(' + JSON.stringify(base + 'src/viewer/sim_host.js' + q(ver)) + ');\n' +
    'const SH = self.module.exports; self.module = { exports: {} };\n' +
    'importScripts(' + JSON.stringify(base + 'tools/flight_core.js' + q(coreVer)) + ');\n' +
    'const CORE = { ' + SIM_HOST_CORE.map(k => k + ": typeof " + k + " !== 'undefined' ? " + k + ' : undefined').join(', ') + ' };\n' +
    'SH.simHostBody(CORE, SH, { post: function (m, tr) { self.postMessage(m, tr || []); },\n' +
    '  on: function (f) { self.onmessage = function (e) { f(e.data); }; }, close: function () { self.close(); } });\n';
}

// ---- the page's side --------------------------------------------------------
// One worker per flight. Null when there is no worker to be had (file://, no
// Worker) - the caller keeps the inline loop, byte for byte (ARCH §2.3).
function simHostStart(onMessage, onError, opts) {
  try {
    if (typeof Worker === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined' ||
        typeof location === 'undefined' || !/^https?:$/.test(location.protocol)) return null;
    const base = new URL('.', (typeof document !== 'undefined' && document.baseURI) || location.href).href;   // LAB-WORKERS: the page's base (lab/index.html: <base href="../">)
    const W = typeof window !== 'undefined' ? window : {};
    const url = URL.createObjectURL(new Blob([simHostSource(base, W.FLYDIY_BUILD, W.FLYDIY_CORE_SHA, opts && opts.pre)], { type: 'text/javascript' }));
    const w = new Worker(url, { name: 'aircraft / flight physics / sim host' });
    const kill = () => { try { w.terminate(); } catch (e) {} try { URL.revokeObjectURL(url); } catch (e) {} };
    w.onmessage = e => { try { onMessage(e.data); } catch (err) { console.warn('sim worker message:', err); } };
    w.onerror = err => { kill(); if (onError) onError(err && err.message || 'worker failed'); };
    return {
      post: (m, tr) => { try { w.postMessage(m, tr || []); return true; } catch (e) { return false; } },
      base, kill,
    };
  } catch (e) { return null; }
}

if (typeof window !== 'undefined') {
  window.SIM_HOST = { start: simHostStart, source: simHostSource, trimBoot: simHostTrimBoot, fetchBoot: simHostFetchBoot, probe: simHostProbe,
                      place: simHostPlace, KEYS: SIM_HOST_KEYS, SNAP: SIM_SNAP,
                      dmgHop: simDmgHop, dmgHop0: simDmgHop0 };   // G1850: app.js's inline sim runs the same hop
}
if (typeof module !== 'undefined' && module.exports)
  module.exports = { SIM_HOST_SAME, SIM_HOST_SAME_KEYS, simHostIntent, SIM_HOST_KEYS, SIM_HOST_CORE, SIM_HOST_DT, SIM_HOST_CATCH, SIM_HOST_STALL_MS, SIM_SNAP, simHostTrimBoot, simHostBootBytes, simHostWorldOp, simHostIsWorldOp, simHostMakeWorld, simHostProbe, simHostPlace,
                     simHostFetchBoot, simHostFetchAgain, simHostPlain, makeSimHost, simHostDefSig, simHostBody, simHostSource, simHostStart,
                     simDmgHop, simDmgHop0, simDmgPieces, simDmgSets, simDmgScuff, SIM_DMG_SET_S, simOccHop };
