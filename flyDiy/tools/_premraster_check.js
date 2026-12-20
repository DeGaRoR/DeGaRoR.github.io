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
  verdict(q(0.99) <= 0.002 && q(0.999) <= 0.01 && worst.d <= 0.06 && worstL <= LONE.worst,
    `the raster against the analytic ground, ${errs.length} points: p50 ${(q(0.5) * 1000).toFixed(3)} mm, p99 ${(q(0.99) * 1000).toFixed(2)} mm, p99.9 ${(q(0.999) * 1000).toFixed(1)} mm, worst ${(worst.d * 1000).toFixed(1)} mm (${worst.tag})`);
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
  // the LRU: the same sweep (60 reads in every modifier's box: past the 2 MB cap many times), alone and with the stand's
  // tile read between every two reads. An LRU makes the stand's tile ONCE (it is never the least recently read); the old
  // cache, oldest-in first, evicted it whenever it came round to the front and made it again, tens of times
  const sweep = hot => {
    const Wx = C.makeWorld(0, { island: C.ISLAND_GEN.makeIsland(boot), premises: PREM, groundRaster: true });
    Wx.premises.set(PREM, { rasterCap: CAP });
    const Ox = Wx.premises.overlay; let q = 20260929; const r = () => { q = (Math.imul(q, 1103515245) + 12345) >>> 0; return q / 4294967296; };
    for (const M of mods) { const b = M.bbox; for (let k = 0; k < 60; k++) { const w = F.toWorld(b.x0 + r() * (b.x1 - b.x0), b.z0 + r() * (b.z1 - b.z0)); Ox.terrainFast(w[0], w[1], base.terrainH(w[0], w[1])); if (hot) Ox.terrainFast(st.x, st.z, base.terrainH(st.x, st.z)); } }
    const R = Ox.raster; return { made: R.baked + R.decoded, evicted: R.evicted };
  };
  const cold = sweep(false), warm = sweep(true), extra = warm.made - cold.made;
  // (G3014: the stand's tile may already be the sweep's own - the user's rev 26 / 27 areas reach it, so the sweep alone makes it and
  //  it is never evicted: 0 extra; the LRU's claim is that it is never made more than a few times, where the old cache made it tens)
  verdict(cold.evicted > 500 && extra >= 0 && extra <= 3,
    `the cache is an LRU: the stand's tile, read between every two of a sweep's reads (${cold.evicted} evictions), is made ${extra} time(s) - the sweep alone makes ${cold.made} tiles, with the stand's reads ${warm.made}`);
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
// ---- 4. the strips' boxes (GRASS-ASK, 20 Dec): giveWay's two box tests reject a far strip without trig, and answer as the plain scan - round every
// strip of the world on a 3 m grid past its margin, and along the running box's and the margin's own edges and corners, from 1 m to 1e-9 m either side
{
  const L = W0.aerodromes, boxes = L.filter(a => a.surface != null && a.kind !== 'meadow'), cs = boxes.map(a => [C.CORE_MATH.cos(a.hdg), C.CORE_MATH.sin(a.hdg)]);
  const uv = (i, x, z) => { const a = boxes[i], [c, s] = cs[i]; return [Math.abs((x - a.x) * c + (z - a.z) * s), Math.abs(-(x - a.x) * s + (z - a.z) * c)]; };
  const run = (x, z) => boxes.some((a, i) => { const q = uv(i, x, z); return q[0] <= a.len / 2 && q[1] <= a.wid / 2; });
  const margin = (x, z) => { let m = false; for (const a of L) { if (a.surface == null) continue; if (a.kind === 'meadow') { if ((x - a.x) ** 2 + (z - a.z) ** 2 <= a.r * a.r) return false; continue; }
    const q = uv(boxes.indexOf(a), x, z); if (q[0] <= a.len / 2 && q[1] <= a.wid / 2) return false; if (q[0] <= a.len / 2 + 20 && q[1] <= a.wid / 2 + 6) m = true; } return m; };
  let n = 0, bad = 0, inR = 0, inM = 0; const eps = [-1, -1e-2, -1e-5, -1e-9, 0, 1e-9, 1e-5, 1e-2, 1];
  boxes.forEach((a, i) => { const [c, s] = cs[i], at = (u, v) => { const x = a.x + u * c - v * s, z = a.z + u * s + v * c, q = W0.stripBoxAt(x, z), r = run(x, z), m = margin(x, z); n++; if (r) inR++; if (m) inM++; if (q.run !== r || q.margin !== m) bad++; };
    for (let u = -a.len / 2 - 40; u <= a.len / 2 + 40; u += 3) for (let v = -a.wid / 2 - 20; v <= a.wid / 2 + 20; v += 3) at(u + 0.37, v + 0.61);
    for (const [p, q] of [[a.len / 2, a.wid / 2], [a.len / 2 + 20, a.wid / 2 + 6]]) for (const e of eps) { for (let u = -p; u <= p; u += 2.5) { at(u, q + e); at(u, -q - e); } for (let v = -q; v <= q; v += 1) { at(p + e, v); at(-p - e, v); }
      for (const f of eps) { at(p + e, q + f); at(-p - e, q + f); at(p + e, -q - f); at(-p - e, -q - f); } } });
  verdict(bad === 0 && n > 1e5 && inR > 1e4 && inM > 1e4 && boxes.length > 5, `the strips' boxes answer as the plain scan on ${n} points round ${boxes.length} strips (${inR} on a running box, ${inM} in a margin, ${bad} differ)`);
}
// ---- 5. shoulderAt (GRASS-ASK, 20 Dec) reads the runways' shoulders alone, not every exclude. Jolene has none today, so the gate lays its own: a gravel
// band along each side of its longest land strip, the two overlapping a third; the answers against a plain point-in-polygon over the same record
{
  const rec = JSON.parse(PREM), r0 = W0.premises.overlay.runways.filter(r => !r.water && r.surface !== 4).sort((a, b) => b.len - a.len)[0], d = [C.CORE_MATH.cos(r0.hdg), C.CORE_MATH.sin(r0.hdg)];
  const P = (u, v) => [r0.c[0] + u * d[0] - v * d[1], r0.c[1] + u * d[1] + v * d[0]], h = r0.len / 2 - 5, w = r0.wid / 2, band = (u0, u1, v0, v1) => [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)];
  const mine = [['gate_sh_a', band(-h, h, w, w + 4)], ['gate_sh_b', band(-h, h, -w - 4, -w)], ['gate_sh_c', band(-h, h * 0.4, w + 2, w + 5)]].map(([id, poly]) => ({ id, surface: 6, poly }));
  rec.layers = rec.layers || {}; rec.layers.surface = (rec.layers.surface || []).concat(mine);
  const Ws = C.makeWorld(0, { island: C.ISLAND_GEN.makeIsland(boot), premises: JSON.stringify(rec) }), Os = Ws.premises.overlay, Fs = Os.frame, made = Os.rwyClearances().filter(c => c.kind === 'shoulder');
  const inP = (poly, x, z) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const polys = made.map(c => [c.runway, (Os.rec.layers.surface.find(s => s.id === c.id) || {}).poly]).filter(p => p[1]);
  let n = 0, on = 0, bad = 0, none = 0, edge = 0;
  const at = (lx, lz) => { const g = Fs.toWorld(lx, lz), l = Fs.toLocal(g[0], g[1]), want = (polys.find(p => inP(p[1], l[0], l[1])) || [null])[0]; n++; if (want) on++; if (Os.shoulderAt(g[0], g[1]) !== want) bad++; if (W0.premises.overlay.shoulderAt(g[0], g[1]) !== null) none++; };
  for (let u = -h - 30; u <= h + 30; u += 2.3) for (let v = -w - 15; v <= w + 15; v += 0.7) { const q = P(u, v); at(q[0], q[1]); }
  // (and along each shoulder's own edges and corners, from 1 m to 1e-9 m either side)
  const eps = [-1, -1e-2, -1e-5, -1e-9, 0, 1e-9, 1e-5, 1e-2, 1];
  for (const [, poly] of polys) for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], m = Math.hypot(b[0] - a[0], b[1] - a[1]), e = [(b[0] - a[0]) / m, (b[1] - a[1]) / m];
    for (const k of eps) { for (let t = 0; t <= m; t += 2) { at(a[0] + e[0] * t - e[1] * k, a[1] + e[1] * t + e[0] * k); edge++; } for (const j of eps) { at(a[0] + k, a[1] + j); edge++; } } }
  verdict(made.length === 3 && polys.length === 3 && on > 1000 && edge > 1000 && bad === 0 && none === 0, `shoulderAt answers as the plain scan on ${n} points beside ${r0.id} (${made.length} shoulders laid, ${on} points on one, ${edge} along their edges and corners, ${bad} differ; on the record as it is ${none} points)`);
}
console.log('GATE PREMRASTER: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);
