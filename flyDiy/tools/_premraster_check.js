#!/usr/bin/env node
// GATE PREMRASTER (G614) - the premises' composed ground as a lattice, and the premises' surface and exclude
// queries on a cell index (27_premises.js). Jolene with its premises:
//   - THE HEIGHT RASTER (opt-in: makeWorld(..., { groundRaster: true })): every modifier is affine in the ground
//     under it, so the stack is A h + B; the lazily baked A / B lattice, read at the point with the exact DEM,
//     against the analytic path (the source) - on random points inside every modifier's box and a 0.25 m grid
//     over HOME's stand: p99 <= 2 mm, p99.9 <= 1 cm, the worst <= 6 cm (a concave pad corner's kinked feather);
//     a pad's interior reads its level (the stand, 1e-9); the solver's ceiling (world.groundMaxRect) still
//     bounds the raster's ground (rectangles round every aerodrome and the stand, sampled on a grid);
//   - THE INDEXES (on by default, exact): world.surface / PM.surfaceAt and PM.excludeAt answer as the linear
//     scans they replaced (surfaceAtScan / excludeAtScan), point for point, on 1.1 M points.
// It reports what the raster costs and saves (the reason it is opt-in: PHYSICS-PERF G614).
//   node tools/_premraster_check.js          -> "GATE PREMRASTER: PASS|FAIL"
'use strict';
const path = require('path'), fs = require('fs');
const C = require(path.join(__dirname, 'flight_core.js'));
for (const k of Object.keys(C)) global[k] = C[k];
const IN = require(path.join(__dirname, 'island_node.js'));
let fails = 0;
const verdict = (ok, line) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + line); };
// PARKED, ONE ROW (the user, 20 Dec 2026, on the list of checks that waited for him: "ok with your suggestions", via A0): the raster against the
// analytic ground (section 1's tolerances, red at w6's bumps). It still measures and prints, with its limits; it fails nothing. Every other row counts.
let parked = 0;
const park = (ok, line) => { if (ok) { console.log('PASS ' + line + ' [parked 20 Dec, within its limits again: take it off the parked list]'); return; } parked++; console.log('PARKED (the user, 20 Dec) ' + line); };
const boot = IN.islandBoot('jolene');
if (!boot) { console.log('no Jolene in this checkout - skipped'); console.log('GATE PREMRASTER: PASS'); process.exit(0); }
const PREM = fs.readFileSync(path.join(__dirname, 'fixtures', 'island_jolene.json'), 'utf8');
const W = C.makeWorld(0, { island: C.ISLAND_GEN.makeIsland(boot), premises: PREM, groundRaster: true });
const O = W.premises.overlay, base = W.premises.base, F = O.frame;
verdict(O.raster && O.raster.on, 'the raster is on when asked for (groundRaster)');
const W0 = C.makeWorld(0, { island: C.ISLAND_GEN.makeIsland(boot), premises: PREM });
verdict(W0.premises.overlay.raster && !W0.premises.overlay.raster.on, 'and off by default (the analytic ground, the same bits)');
// the reference: the ANALYTIC composer, carved as terrainH carves (20_world terrainHExact) - since LAKE-HOLES (G1335) the
// world carves the lakebed after composing, so the composer alone differs from ANY ground by the carve (5.6 m by a lake's
// bank under r_airport's grade): the raster is held to the composer it bakes, under the same carve (COLD-LINKS lakes-2)
const exact = W.terrainHExact ? (x, z) => W.terrainHExact(x, z) : (x, z) => O.terrainH(x, z, base.terrainH(x, z));
let s = 20260926; const rnd = () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return s / 4294967296; };
// ---- 1. the raster against the analytic path
{
  // (G3014, ADMITTED BY NAME - A0 + the user 12 Oct, "accept 9.5 cm on road r28's grade, that road only, the raster fix in train 52: yes" (12 Oct 21:33, via A0): the user's road r28's grade is steeper than the raster's lattice
  //  follows there - 94.8 mm at worst; held to 0.1 m, that road alone; the raster-grade fix is owed to train 52)
  const LONE = { re: /^grade r28:/, worst: 0.10 }; let worstL = 0;
  const errs = []; let worst = null;
  const probe = (x, z, tag) => { const d = Math.abs(W.terrainH(x, z) - exact(x, z)); errs.push(d); if (LONE.re.test(tag)) { worstL = Math.max(worstL, d); return; } if (!worst || d > worst.d) worst = { d, x, z, tag }; };
  const mods = new Set(); O.index.rect(-1e6, -1e6, 1e6, 1e6, M => mods.add(M));
  for (const M of mods) { const b = M.bbox; for (let k = 0; k < 300; k++) { const w = F.toWorld(b.x0 + rnd() * (b.x1 - b.x0), b.z0 + rnd() * (b.z1 - b.z0)); probe(w[0], w[1], M.kind + ' ' + M.id); } }
  const st = C.siteOf('HOME').stand;
  for (let x = st.x - 40; x <= st.x + 40; x += 0.25) for (let z = st.z - 40; z <= st.z + 40; z += 0.25) probe(x, z, 'the stand');
  errs.sort((a, b) => a - b); const q = f => errs[Math.floor(f * (errs.length - 1))];
  verdict(errs.length > 1e5 && errs.every(isFinite), `the raster and the analytic ground both answer, a number at every one of ${errs.length} points`);
  park(q(0.99) <= 0.002 && q(0.999) <= 0.01 && worst.d <= 0.06 && worstL <= LONE.worst,
    `the raster against the analytic ground (limits 2 / 10 / 60 mm), ${errs.length} points: p50 ${(q(0.5) * 1000).toFixed(3)} mm, p99 ${(q(0.99) * 1000).toFixed(2)} mm, p99.9 ${(q(0.999) * 1000).toFixed(1)} mm, worst ${(worst.d * 1000).toFixed(1)} mm (${worst.tag})`);
  const lvl = W.terrainH(st.x, st.z), lvl0 = exact(st.x, st.z);
  let pad = 0; for (let k = 0; k < 400; k++) pad = Math.max(pad, Math.abs(W.terrainH(st.x + (rnd() - 0.5) * 6, st.z + (rnd() - 0.5) * 6) - lvl0));
  verdict(Math.abs(lvl - lvl0) < 1e-9 && pad < 1e-9, `the stand's pad reads its level (${lvl0.toFixed(3)} m): ${pad.toExponential(1)} m at 400 points round it`);
  const R = O.raster;
  console.log(`  the raster: ${R.baked} tiles baked (${Object.keys(R).filter(k => /^n\d+$/.test(k)).map(k => (16 / +k.slice(1)) + ' m ' + R[k]).join(', ')}), ${R.empty} tiles the ground itself, ${(R.bytes / 1e6).toFixed(1)} MB, ${R.evicted} evicted, ${(R.bakeMs / Math.max(1, R.baked)).toFixed(2)} ms a tile`);
}
// ---- 2. the ceiling still bounds the raster's ground
{
  const rects = [];
  for (const a of W.aerodromes) for (let k = 0; k < 8; k++) { const x = a.x + (rnd() - 0.5) * 500, z = a.z + (rnd() - 0.5) * 500, w = 8 + rnd() * 24; rects.push([x, z, x + w, z + w]); }
  const st = C.siteOf('HOME').stand; for (let k = 0; k < 20; k++) { const x = st.x - 20 + rnd() * 30, z = st.z - 20 + rnd() * 30; rects.push([x, z, x + 11, z + 7]); }
  let bad = 0, n = 0, worst = 0;
  for (const [x0, z0, x1, z1] of rects) {
    const H = W.groundMaxRect(x0, z0, x1, z1);
    for (let x = x0; x <= x1 + 1e-9; x += 0.5) for (let z = z0; z <= z1 + 1e-9; z += 0.5) { const h = W.terrainH(x, z); n++; if (h > H) { bad++; worst = Math.max(worst, h - H); } }
  }
  verdict(bad === 0 && n > 20000, `the ceiling bounds the raster's ground: ${rects.length} rectangles, ${n} points, ${bad} above it${bad ? ' (by ' + worst.toExponential(2) + ' m)' : ''}`);
}
// ---- 2b. THE TILE CACHE IS AN LRU (G735) and which tiles it evicted never changes a bit
{
  const CAP = 2 * 1024 * 1024;
  const W2 = C.makeWorld(0, { island: C.ISLAND_GEN.makeIsland(boot), premises: PREM, groundRaster: true });
  W2.premises.set(PREM, { rasterCap: CAP });
  const O2 = W2.premises.overlay, O1 = W.premises.overlay;
  verdict(O2.raster.on && O2.raster.cap === CAP, `a composition takes its own cap (rasterCap ${CAP} B)`);
  // the same reads through both caches: the default cap (G614's 48 MB, section 1 filled it) and a 2 MB one that evicts
  let n = 0, differ = 0; s = 20260928;
  const mods = new Set(); O1.index.rect(-1e6, -1e6, 1e6, 1e6, M => mods.add(M));
  const st = C.siteOf('HOME').stand;
  const read = (x, z) => { const h = base.terrainH(x, z), a = O1.terrainFast(x, z, h), b = O2.terrainFast(x, z, h); n++; if (!Object.is(a, b)) differ++; };
  for (let pass = 0; pass < 2; pass++) for (const M of mods) { const b = M.bbox; for (let k = 0; k < 120; k++) { const w = F.toWorld(b.x0 + rnd() * (b.x1 - b.x0), b.z0 + rnd() * (b.z1 - b.z0)); read(w[0], w[1]); if (k % 10 === 0) read(st.x + rnd() * 4, st.z + rnd() * 4); } }
  const R2 = O2.raster;
  verdict(differ === 0 && R2.evicted > 500 && R2.bytes <= CAP, `the 2 MB cache answers as the 48 MB one, bit for bit: ${n} reads, ${differ} differ (${R2.evicted} evicted, ${(R2.bytes / 1e6).toFixed(2)} MB held)`);
  // the LRU (sharpened 25 Dec, A0 + REDS: the old row counted ALL the tiles the hot sweep made more than the cold one - one
  // tile held hot takes a slot and moves the sweep's other evictions by a few, so a record's new modifiers turned 3 into 4
  // while the stand's tile was never remade). The same sweep (60 reads in every modifier's box: past the 2 MB cap many times),
  // with the stand's tile read between every two reads: a read MAKES a tile when the cache's baked + decoded count goes up
  // during it. An LRU makes the stand's tile at most ONCE (it is never the least recently read): every later stand read is a
  // hit. The old cache, oldest-in first, evicted it whenever it came round to the front and made it again, tens of times -
  // the row is run on that cache too (the core with a hit no longer moving its tile to the head) and must go red there.
  const st0 = C.siteOf('HOME').stand;
  const sweep = (Cx, hot) => {
    const Wx = Cx.makeWorld(0, { island: Cx.ISLAND_GEN.makeIsland(boot), premises: PREM, groundRaster: true });
    Wx.premises.set(PREM, { rasterCap: CAP });
    const Ox = Wx.premises.overlay, bx = Wx.premises.base; let q = 20260929; const r = () => { q = (Math.imul(q, 1103515245) + 12345) >>> 0; return q / 4294967296; };
    const mk = () => { const R = Ox.raster; return R.baked + R.decoded; };
    let standMade = 0, standReads = 0;
    for (const M of mods) { const b = M.bbox; for (let k = 0; k < 60; k++) { const w = F.toWorld(b.x0 + r() * (b.x1 - b.x0), b.z0 + r() * (b.z1 - b.z0)); Ox.terrainFast(w[0], w[1], bx.terrainH(w[0], w[1]));
      if (hot) { const m0 = mk(); Ox.terrainFast(st0.x, st0.z, bx.terrainH(st0.x, st0.z)); standReads++; if (mk() > m0) standMade++; } } }
    const R = Ox.raster; return { made: R.baked + R.decoded, evicted: R.evicted, standMade, standReads };
  };
  const cold = sweep(C, false), warm = sweep(C, true);
  // the old cache: the same core with the hit path's move to the head taken out (a mutant, compiled from flight_core.js's text)
  let fifo = null;
  { const Module = require('module'), cf = path.join(__dirname, 'flight_core.js'), src = fs.readFileSync(cf, 'utf8'), A = '} else if (T !== grHead && T !== null) grFront(T);';
    if (src.split(A).length === 2) { const m = new Module(cf, module); m.filename = cf; m.paths = Module._nodeModulePaths(__dirname); m._compile(src.replace(A, '}'), cf); fifo = sweep(m.exports, true); } }
  verdict(cold.evicted > 500 && warm.standReads > 1000 && warm.standMade <= 1,
    `the cache is an LRU: the stand's OWN tile, read between every two of a sweep's reads (${warm.standReads} reads, ${warm.evicted} evictions), is made ${warm.standMade} time(s) (at most once: its first read)`);
  verdict(!!fifo && fifo.standMade > 10,
    `and the row sees the old cache: oldest-in first (the core's hit path without its move to the head), the stand's tile is made ${fifo ? fifo.standMade : 'n/a (the anchor in grHeight was not found once)'} time(s) (> 10)`);
  // (advisory) the whole sweep's makes with the stand held hot, against alone: the old row's number. A tile held hot moves the
  // sweep's other evictions by a few, so this moves with the record's modifiers (live 00457e2f31: 0 extra, 7120 tiles alone;
  // Brutus-3 d99873f0c9: 4, 7262 alone). The cause, dumped 25 Dec: zones-1 dd4e5fe868 gave 13 land strips a stand, so 13 stand-pad
  // modifiers more, and the sweep's points moved - the sweep no longer makes the stand's tile itself, so its first hot read does (1 of
  // the 4), and 3 other tiles (grades by mk_sa29/r1, mk_sa00/r1, nv_strip) are evicted once more. Printed, it fails nothing
  console.log(`  (advisory) the sweep alone makes ${cold.made} tiles, with the stand's reads ${warm.made}: ${warm.made - cold.made} more (live 00457e2f31: 0 more of 7120; the stand's first make + 3 moved evictions since zones-1 dd4e5fe868's 13 strip stands)`);
}
// ---- 3. the indexes answer as the scans
{
  const O0 = W0.premises.overlay;
  let sBad = 0, eBad = 0, wBad = 0, n = 0;
  for (let x = -2500; x <= 2500; x += 5.3) for (let z = -1500; z <= 3500; z += 5.3) {
    n++;
    if (O0.surfaceAt(x, z) !== O0.surfaceAtScan(x, z)) sBad++;
    for (const w of ['trees', 'plots', undefined]) if (O0.excludeAt(x, z, w) !== O0.excludeAtScan(x, z, w)) eBad++;
  }
  const home = C.siteOf('HOME').stand;
  for (let x = home.x - 300; x <= home.x + 300; x += 0.9) for (let z = home.z - 300; z <= home.z + 300; z += 0.9) { n++; if (O0.surfaceAt(x, z) !== O0.surfaceAtScan(x, z)) wBad++; }
  verdict(sBad === 0 && wBad === 0 && eBad === 0 && n > 1e6, `the surface and exclude indexes answer as the scans on ${n} points (${sBad + wBad} surface, ${eBad} exclude differ)`);
  const tm = f => { const t0 = process.hrtime.bigint(); let a = 0; for (let x = home.x - 600; x <= home.x + 600; x += 4) for (let z = home.z - 600; z <= home.z + 600; z += 4) a += f(x, z) ? 1 : 0; return Number(process.hrtime.bigint() - t0) / 1e6; };
  console.log(`  surfaceAt ${tm(O0.surfaceAtScan).toFixed(0)} -> ${tm(O0.surfaceAt).toFixed(0)} ms, excludeAt ${tm((x, z) => O0.excludeAtScan(x, z, 'trees')).toFixed(0)} -> ${tm((x, z) => O0.excludeAt(x, z, 'trees')).toFixed(0)} ms (90 k points, 4 m round the stand)`);
}
if (parked) console.log('PARKED ROWS: ' + parked + ' (the user, 20 Dec 2026)');
console.log('GATE PREMRASTER: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);
