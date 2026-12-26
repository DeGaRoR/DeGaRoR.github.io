// sp6.js <FD> <card> <LABEL> <OUTDIR> <mode: pristine|tight|memo> [tightMargin=0.10] [tightGrid=0.5]  (env FLYDIY_GROUND_RASTER=0|1)
// the Plateau (w15, Jolene) taxi of sp5.js on a doctored core (flight_core_sp6.js: read-only hooks; tight/memo the two cure tries)
const path = require('path'), fs = require('fs'), { performance } = require('perf_hooks');
const [FDa, card, label, OUT, mode, mArg, gArg] = process.argv.slice(2), FD = path.resolve(FDa), T = path.join(FD, 'tools');
const MARGIN = mArg != null ? +mArg : 0.10, GRID = gArg != null ? +gArg : 0.5;
process.env.FLYDIY_CORE = path.join(T, 'flight_core_sp6.js');
let cur = null, WI = null, tightN = 0, tightLower = 0, tightCalls = 0;
const H = globalThis.__SP6 = { memo: mode === 'memo', tight: mode === 'tight' ? (x0, z0, x1, z1, GM) => {
    // a TIGHT ceiling: the finished ground sampled on a GRID m lattice over the box (+ its edges), plus MARGIN; never above the true bound
    const g0 = GM(x0, z0, x1, z1); let mx = -Infinity; tightCalls++;
    const nx = Math.max(1, Math.ceil((x1 - x0) / GRID)), nz = Math.max(1, Math.ceil((z1 - z0) / GRID));
    for (let i = 0; i <= nx; i++) { const x = x0 + (x1 - x0) * i / nx; for (let j = 0; j <= nz; j++) { const y = WI.terrainH(x, z0 + (z1 - z0) * j / nz); if (y > mx) mx = y; tightN++; } }
    const t = mx + MARGIN; if (t < g0) { tightLower++; return t; } return g0; } : false,
  ceil: (cone, hb, hbH, x0, x1, z0, z1, rC) => { if (cur) { cur.cone = cone ? 1 : 0; cur.hb = hb ? 1 : 0; cur.hbH = hbH; cur.box = [x0, x1, z0, z1]; cur.rC = rC; } } };
const C = require(path.join(T, '_treecrash_lib.js')).core(); { const real = require.resolve(path.join(T, 'flight_core.js')), doc = require.resolve(process.env.FLYDIY_CORE); require.cache[real] = require.cache[doc]; }
const { loadBuild } = require(path.join(T, '_load_build.js')), IN = require(path.join(T, 'island_node.js'));
WI = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') });
const a = WI.aerodromes.find(q => q.id === 'w15'), site = C.siteOf('w15'), OV = WI.premises && WI.premises.overlay;
const def = C.buildGen(C.genMigrateSpec(loadBuild(path.resolve(card)).spec));
const sim = C.makeSim(def, WI); sim.reset(0); if (sim.stance) sim.stance(); C.placeAtStand(sim, a, site.stand);
const winOf = p => p === 'STAND' ? 'STAND' : p === 'TAXI' ? 'TAXI' : p === 'ROLL' ? 'ROLL' : /^(CLIMB|CROSSWIND|DOWNWIND)/.test(p) ? 'AIR' : null;
// item 2: the ceiling's parts over a frame's box (outside the timed step)
function parts(box) { const [x0, x1, z0, z1] = box, r = { GM: WI.groundMaxRect(x0, z0, x1, z1) };
  r.B_island = WI.island && WI.island.hMaxRect ? WI.island.hMaxRect(x0, z0, x1, z1) : null;
  let fmax = -Infinity, fmin = Infinity, bmax = -Infinity; const ex = WI.terrainHExact || null;
  for (let i = 0; i <= 40; i++) for (let j = 0; j <= 40; j++) { const x = x0 + (x1 - x0) * i / 40, z = z0 + (z1 - z0) * j / 40, y = WI.terrainH(x, z); if (y > fmax) fmax = y; if (y < fmin) fmin = y; }
  r.finishedMax = fmax; r.finishedMin = fmin;
  if (OV && OV.index && OV.frame) { const F = OV.frame, P = [F.toLocal(x0, z0), F.toLocal(x1, z0), F.toLocal(x0, z1), F.toLocal(x1, z1)];
    let lx0 = Math.min(...P.map(q => q[0])) - 0.01, lx1 = Math.max(...P.map(q => q[0])) + 0.01, lz0 = Math.min(...P.map(q => q[1])) - 0.01, lz1 = Math.max(...P.map(q => q[1])) + 0.01;
    if (OV.raster && OV.raster.on) { lx0 -= 1.01; lx1 += 1.01; lz0 -= 1.01; lz1 += 1.01; }
    const hit = [], seen = new Set(); OV.index.rect(lx0, lz0, lx1, lz1, M => { if (seen.has(M)) return; seen.add(M); const b = M.bbox; if (lx1 < b.x0 || lx0 > b.x1 || lz1 < b.z0 || lz0 > b.z1) return; hit.push(M); });
    hit.sort((p, q) => p.ord - q.ord); r.mods = hit.map(M => { const bd = M.bound ? M.bound(lx0, lz0, lx1, lz1) : null; return { id: M.id, kind: M.kind, ord: M.ord, feather: M.feather, t: bd ? +bd.t.toFixed(3) : null, add: bd ? bd.add : null, covers: !!(M.covers && M.covers(lx0, lz0, lx1, lz1)), bbox: M.bbox ? [M.bbox.x0, M.bbox.x1, M.bbox.z0, M.bbox.z1].map(v => +(+v).toFixed(1)) : null }; }); }
  if (OV && OV.hMaxRect) { r.modsOnly = OV.hMaxRect(x0, z0, x1, z1, -Infinity); r.withB_atFinishedMax = OV.hMaxRect(x0, z0, x1, z1, fmax); }
  if (OV && OV.wearBoundRect) r.wear = OV.wearBoundRect(x0, z0, x1, z1, 0.35);
  return r; }
const frames = [], samples = [];
let ap = null, taxiEnd = null, prevPh = null, airSeen = false;
const tg = Date.now();
for (let k = 0; k < 900 + 60 * 900; k++) {
  if (k === 900) { ap = C.makePilot(sim, def, WI, { style: 'normal' }); ap.setRoute(a, a); ap.departFrom(a, a, site); }
  const ph = ap ? String(ap.phase) : 'STAND', w = winOf(ph);
  if (prevPh === 'TAXI' && ph !== 'TAXI' && !taxiEnd) taxiEnd = { cg: Array.from(sim.cgPos()), frame: k, cgHex: Array.from(sim.cgPos()).map(v => Buffer.from(new Float64Array([v]).buffer).toString('hex')) };
  if (airSeen && w !== 'AIR' && ph !== 'LIFTOFF') break; if (w === 'AIR') airSeen = true;
  cur = { k, ph, w }; const t0 = performance.now(); if (ap) ap.update(1 / 60); sim.step(1 / 60); cur.ms = performance.now() - t0;
  const o = sim.out; cur.samp = o.gndSampled; cur.skip = o.gndSkipped; if (H.memo) { cur.hit = o.sp6Hit; cur.miss = o.sp6Miss; }
  if (cur.hb) { const cg = sim.cgPos(); cur.hbOverCg = cur.hbH - WI.terrainH(cg[0], cg[2]); let nb = 0; for (let i = 0; i < sim.n; i++) if (sim.p[i * 3 + 1] - cur.rC[i] <= cur.hbH) nb++; cur.below = nb; }
  if (w && (k % 120 === 0 || (prevPh !== ph))) samples.push({ k, ph, w, hbH: cur.hbH, hb: cur.hb, box: cur.box, cgY: sim.cgPos()[1], parts: cur.box ? parts(cur.box) : null });
  delete cur.rC; delete cur.box; frames.push(cur); cur = null; prevPh = ph;
}
const out = { label, mode, raster: process.env.FLYDIY_GROUND_RASTER === '1', rasterInfo: OV && OV.raster, slopeMax: WI.slopeMax, typeofGMR: typeof WI.groundMaxRect, gmrOfIsTerrainH: !!(WI.groundMaxRect && WI.groundMaxRect.of === WI.terrainH),
  nodes: def.nodes.length, substeps: def.params.substeps, margin: MARGIN, grid: GRID, tightCalls, tightLower, tightSamplesPerCall: tightCalls ? +(tightN / tightCalls).toFixed(1) : 0, wallS: (Date.now() - tg) / 1000, taxiEnd, endCg: Array.from(sim.cgPos()), frames, samples };
fs.writeFileSync(path.join(OUT, `${label}_${mode}_r${out.raster ? 1 : 0}.json`), JSON.stringify(out));
console.log(label, mode, 'raster', out.raster, 'frames', frames.length, 'taxiEnd', JSON.stringify(taxiEnd && taxiEnd.cg), 'wall', out.wallS);
