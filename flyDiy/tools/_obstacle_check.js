#!/usr/bin/env node
// GATE OBSTACLE (G433) — the solid things on the ground, headless.
//
//   1. the shape: a box rasterises to its own footprint and height, a cell round; a point inside
//      is pushed the shortest way out (up from a roof, sideways from a wall, never into the ground
//      under a thing that stands on it, down only from under a deck on posts)
//   2. the registry: bins, near(), move re-bins, remove, maxTop
//   3. THE DISCREPANCY (the user: "no more than 1 meter discrepancy with the visual mesh"): every
//      baked prop of the pier packs rasterised from its OWN geometry - every vertex of the mesh lies
//      in an occupied column between that column's lo and hi (nothing of the mesh is outside the
//      shape), and no occupied column lies more than a cell outside the mesh's own box (nothing of
//      the shape is far outside the mesh) - at the cells the viewer uses (0.5 m props)
//   4. THE SOLVER STOPS: an aeroplane rolled at a wall of settlement-house height on the flat world
//      comes to rest against it - its nose never past the far face, its CG never inside, the
//      simulation finite; the same aeroplane with the wall removed rolls through
//   5. the world: the analytic world registers its settlements' buildings at makeWorld
//
// Run: node tools/_obstacle_check.js   (contract: one final `GATE OBSTACLE: ...`)
'use strict';
const fs = require('fs'), path = require('path');
const { readGeo } = require('./_media_lib.js');   // G930: the geo bins are gzip on disk
const C = require('./flight_core.js');
const OB = C.OBSTACLES;
let fails = 0, checks = 0;
const fail = m => { console.log('  FAIL ' + m); fails++; checks++; };
const ok = m => { console.log('  ok   ' + m); checks++; };
const yes = (c, m) => (c ? ok : fail)(m);

console.log('1. the shape');
{
  const b = OB.box(4.5, 1.8, 1.5, 0.5);
  yes(!!b && b.cells === 40 && Math.abs(b.top - 1.5) < 1e-6, 'a 4.5 x 1.8 x 1.5 box at 0.5 m is 4 x 10 occupied cells, top 1.5 (' + (b && b.cells) + ', ' + (b && b.top) + ')');
  const r = { x: 100, z: 50, yaw: 0.3, y0: 10, c: Math.cos(0.3), s: Math.sin(0.3), shape: b };
  const P = (dx, dy, dz) => OB.penetration(r, 100 + dx * r.c + dz * r.s, 10 + dy, 50 - dx * r.s + dz * r.c, [0, 0, 0]);
  let p = P(0, 1.3, 0); yes(p && p[0] === 0 && p[2] === 0 && p[1] > 0.2 && p[1] < 0.3, 'a point near the roof goes UP ' + (p && p[1].toFixed(2)));
  p = P(0, 0.5, 0); yes(p && p[1] > 1.0 && p[1] < 1.1, 'a point deep in a grounded box goes UP, never into the ground (' + (p && p[1].toFixed(2)) + ')');
  p = P(0.8, 0.3, 0); yes(p && Math.abs(p[1]) < 1e-9 && Math.hypot(p[0], p[2]) > 0.6 && Math.hypot(p[0], p[2]) < 1.0 && (p[0] * r.c - p[2] * r.s) > 0.5, 'a point by the side wall goes SIDEWAYS, outward, in the world frame (' + (p && p.map(v => v.toFixed(2)).join(',')) + ')');
  p = P(0, 0.3, 2.1); yes(p && (p[0] * r.s + p[2] * r.c) > 0.5, 'a point by the nose goes out through the nose');
  yes(P(1.6, 0.3, 0) === null && P(0, 1.7, 0) === null && P(0, -0.2, 0) === null, 'outside, above and below are free');
  // a deck on posts: a slab from 2 to 2.3 m over a 4 x 4 footprint
  const deck = OB.rasterise([-2, 2, -2, 2, 2, -2, 2, 2, 2, -2, 2, 2, -2, 2.3, -2, 2, 2.3, -2, 2, 2.3, 2, -2, 2.3, 2], [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7], 0.5);
  const rd = { x: 0, z: 0, yaw: 0, y0: 0, c: 1, s: 0, shape: deck };
  yes(OB.penetration(rd, 0, 1.0, 0, [0, 0, 0]) === null, 'under a deck on posts the air is free');
  p = OB.penetration(rd, 0, 2.05, 0, [0, 0, 0]); yes(p && p[1] < 0 && p[1] > -0.2, 'just under its underside a point goes DOWN (' + (p && p[1].toFixed(2)) + ')');
  // WS-193 (the user 6 Dec, the Petrel at a seaplane float: "like it was a soapy slope ... it ends up capsizing"): THE WAY
  // OUT IS THE WAY IN. The solver passes where the node came from (py0, its previous substep's height; +Infinity for a
  // node riding a top): the rows above (no py0, the tools' shortest way) restated for it - up only from above, down only
  // from below, sideways for a node that came in through the side
  const Q = (dx, dy, dz, y0) => OB.penetration(r, 100 + dx * r.c + dz * r.s, 10 + dy, 50 - dx * r.s + dz * r.c, [0, 0, 0], 10 + y0);
  const hz = q => q ? Math.hypot(q[0], q[2]) : NaN;
  p = Q(0, 1.3, 0, 1.6); yes(p && p[0] === 0 && p[2] === 0 && p[1] > 0.2 && p[1] < 0.3, 'WS-193: a point near the roof that came from above goes UP ' + (p && p[1].toFixed(2)));
  p = Q(0, 1.3, 0, Infinity); yes(p && p[0] === 0 && p[2] === 0 && p[1] > 0.2 && p[1] < 0.3, 'WS-193: ...and so does one riding the roof (the solver\'s +Infinity) ' + (p && p[1].toFixed(2)));
  p = Q(0.8, 1.3, 0, 1.3); yes(p && p[1] === 0 && hz(p) > 0.15 && (p[0] * r.c - p[2] * r.s) > 0.15, 'WS-193: the same height come in through the side wall goes SIDEWAYS, outward, never up (' + (p && p.map(v => v.toFixed(2)).join(',')) + ')');
  p = Q(0, 0.5, 0, 1.6); yes(p && p[1] > 1.0 && p[1] < 1.1, 'WS-193: deep in a grounded box, come from above, goes UP, never into the ground (' + (p && p[1].toFixed(2)) + ')');
  p = Q(0, 0.5, 0, 0.5); yes(p && p[1] === 0 && hz(p) > 0.5, 'WS-193: deep in a grounded box, come in through the side, goes SIDEWAYS, never into the ground (' + (p && p.map(v => v.toFixed(2)).join(',')) + ')');
  p = OB.penetration(rd, 0, 2.05, 0, [0, 0, 0], 1.9); yes(p && p[1] < 0 && p[1] > -0.2, 'WS-193: just under a deck\'s underside, come from below, goes DOWN (' + (p && p[1].toFixed(2)) + ')');
  p = OB.penetration(rd, 1.8, 2.05, 0, [0, 0, 0], 2.05); yes(p && p[1] === 0 && p[0] > 0, 'WS-193: ...come in through its edge, goes SIDEWAYS, out over the edge (' + (p && p.map(v => v.toFixed(2)).join(',')) + ')');
}

console.log('2. the registry');
{
  const reg = OB.make(), b = OB.box(4, 2, 1.5, 0.5), out = [];
  const a = reg.add({ x: 10, z: 10, yaw: 0, y0: 5, shape: b, tag: 'a' }), c = reg.add({ x: 300, z: 300, yaw: 0, y0: 0, shape: b });
  yes(reg.count === 2 && Math.abs(reg.maxTop - 6.5) < 1e-6, 'two added, maxTop the taller');
  yes(reg.near(12, 8, out).length === 1 && out[0] === a && reg.near(300, 310, out).length === 1 && out[0] === c && reg.near(150, 150, out).length === 0, 'near() answers by bin');
  reg.move(a, 300, 290, 1.0, 0);
  yes(reg.near(12, 8, out).length === 0 && reg.near(300, 300, out).length === 2 && Math.abs(reg.get(a).c - Math.cos(1.0)) < 1e-9, 'move re-bins and turns');
  reg.remove(c); yes(reg.count === 1 && Math.abs(reg.maxTop - 1.5) < 1e-6 && reg.near(300, 300, out).length === 1, 'remove drops the bins and re-reads maxTop');
  const e = reg.add({ x: 64, z: 64, yaw: 0, y0: 0, shape: b }); yes(reg.near(60, 60, out).indexOf(e) >= 0 && reg.near(70, 70, out).indexOf(e) >= 0, 'a thing astride a bin edge is in both bins');
}

console.log('3. the discrepancy against the baked meshes');
{
  const dir = path.join(__dirname, '..', 'src', 'pier'), mf = path.join(dir, 'pier_packs.json');
  const vm = require('vm');
  const REG = { props: {}, order: [] };
  const sb = { registerPropPack: p => { for (const k of p.order || Object.keys(p.props)) { REG.props[k] = p.props[k]; REG.order.push(k); } }, console };
  vm.createContext(sb);
  for (const f of JSON.parse(fs.readFileSync(mf, 'utf8'))) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), sb, { filename: f });
  const keys = REG.order.filter(k => !REG.props[k].lodOf);
  let worstOut = 0, worstMiss = 0, n = 0, badKeys = [];
  for (const k of keys) {
    const prop = REG.props[k];
    if (!prop.bin) continue;
    const bin = readGeo(prop.bin);   // the codec wants a view with a buffer (a DataView is taken over it)
    const dec = C.decodeProp(prop, bin);    // the viewer's own decode: metres in the prop's frame
    let nvT = 0, ntT = 0; for (const pt of dec.parts) { nvT += pt.nv; ntT += pt.nt; }
    const pos = new Float32Array(nvT * 3), idx = new Uint32Array(ntT * 3); let vo = 0, to = 0;
    for (const pt of dec.parts) { pos.set(pt.pos, vo * 3); for (let i = 0; i < pt.idx.length; i++) idx[to + i] = pt.idx[i] + vo; vo += pt.nv; to += pt.idx.length; }
    const M = { pos, idx, nv: nvT };
    const cell = 0.5;
    const S = OB.rasterise(M.pos, M.idx, cell);
    if (!S) { badKeys.push(k + ':empty'); continue; }
    n++;
    // every vertex inside an occupied column, between lo and hi (to a millimetre)
    let miss = 0;
    for (let i = 0; i < M.nv; i++) {
      const x = M.pos[i * 3], y = M.pos[i * 3 + 1], z = M.pos[i * 3 + 2];
      // (G844b: the rasteriser's own column rule - the point's lattice index less the grid's, OB.lattice)
      const ci = OB.lattice(x, cell) - Math.round(S.ox / cell), cj = OB.lattice(z, cell) - Math.round(S.oz / cell), kk = cj * S.nx + ci;
      if (ci < 0 || cj < 0 || ci >= S.nx || cj >= S.nz || S.hi[kk] < S.lo[kk]) { miss = 1e9; break; }
      const m = Math.max(0, S.lo[kk] - y, y - S.hi[kk]); if (m > miss) miss = m;
    }
    if (miss > worstMiss) worstMiss = miss;
    // no occupied column further than a cell outside the mesh's box; no column top above the mesh
    const bb = prop.bb; let outside = 0;
    for (let j = 0; j < S.nz; j++) for (let i = 0; i < S.nx; i++) { const kk = j * S.nx + i; if (S.hi[kk] < S.lo[kk]) continue;
      const cx0 = S.ox + i * cell, cz0 = S.oz + j * cell;
      const dx = Math.max(0, bb[0] - (cx0 + cell), cx0 - bb[3]), dz = Math.max(0, bb[2] - (cz0 + cell), cz0 - bb[5]);
      outside = Math.max(outside, dx, dz, S.hi[kk] - bb[4], bb[1] - S.lo[kk]); }
    if (outside > worstOut) worstOut = outside;
    if (miss > 1e-3 || outside > cell + 1e-3) badKeys.push(k + ':' + miss.toFixed(3) + '/' + outside.toFixed(3));
  }
  yes(n >= 90, n + ' baked props rasterised from their own geometry');
  yes(worstMiss <= 1e-3, 'every vertex of every mesh lies inside its shape (worst miss ' + worstMiss.toFixed(4) + ' m)');
  yes(worstOut <= 0.5 + 1e-3, 'no shape reaches more than a cell (0.5 m) outside its mesh\'s box (worst ' + worstOut.toFixed(3) + ' m) - the 1 m rule holds by construction');
  yes(badKeys.length === 0, 'no prop off the rule' + (badKeys.length ? ': ' + badKeys.slice(0, 6).join(' ') : ''));
}

console.log('3b. a vehicle: no contact further than 0.1 m from the car (CAR-SHAPE)');
{
  // Every vehicle model (cars, lorries, buses, machines, tractors) at the cell THE PAGE stands it at (OBSTACLES.propCell; a
  // build without it stands everything at 0.5 m). THE CAR is its own triangles read in 2 cm columns, each solid from its
  // lowest surface to its highest (the ground under a floor is the floor's, the room under a roof the cab's). Every occupied
  // cell's corners and centre, at its bottom, its top and every 5 cm between - where a node would be pushed - against the
  // nearest of those columns.
  const dir = path.join(__dirname, '..', 'src', 'pier'), vm = require('vm'), REG = { props: {}, order: [] };
  const sb = { registerPropPack: p => { for (const k of p.order || Object.keys(p.props)) { REG.props[k] = p.props[k]; REG.order.push(k); } }, console };
  vm.createContext(sb);
  for (const f of JSON.parse(fs.readFileSync(path.join(dir, 'pier_packs.json'), 'utf8'))) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), sb, { filename: f });
  const keys = REG.order.filter(k => !REG.props[k].lodOf && REG.props[k].bin && /^(auto|car|truck|machine|tractor)_/.test(k)), cellOf = OB.propCell || (() => 0.5);
  const f2 = 0.02, off = [], ms = [], kb = [], miss = []; let pdBad = 0, pdN = 0;
  for (const k of keys) {
    const dec = C.decodeProp(REG.props[k], readGeo(REG.props[k].bin)), pos = [], idx = []; let vo = 0;
    for (const pt of dec.parts) { for (const v of pt.pos) pos.push(v); for (const i of pt.idx) idx.push(i + vo); vo += pt.nv; }
    const t0 = process.hrtime.bigint(), S = OB.rasterise(pos, idx, cellOf(k)); ms.push(Number(process.hrtime.bigint() - t0) / 1e6); kb.push(S.nx * S.nz * 12 / 1024);
    const F = OB.rasterise(pos, idx, f2), R = 35;   // the car's columns; looked for out to 0.7 m
    const D = []; for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) D.push([a, b, Math.hypot(Math.max(0, Math.abs(a) - 1), Math.max(0, Math.abs(b) - 1)) * f2]); D.sort((p, q) => p[2] - q[2]);
    let worst = 0;
    for (let j = 0; j < S.nz; j++) for (let i = 0; i < S.nx; i++) {
      const c = j * S.nx + i; if (!(S.hi[c] >= S.lo[c])) continue;
      for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 0.5]]) {
        const fi = Math.floor((S.ox + (i + u) * S.cell - F.ox) / f2), fj = Math.floor((S.oz + (j + v) * S.cell - F.oz) / f2);
        for (let y = S.lo[c]; ; y = Math.min(S.hi[c], y + 0.05)) {
          let m = Infinity;
          for (const q of D) { if (q[2] >= m) break; const a = fi + q[0], b = fj + q[1]; if (a < 0 || b < 0 || a >= F.nx || b >= F.nz) continue; const n = b * F.nx + a; if (!(F.hi[n] >= F.lo[n])) continue; const d = Math.hypot(q[2], Math.max(0, y - F.hi[n], F.lo[n] - y)); if (d < m) m = d; }
          if (m > worst) worst = Math.min(m, 9);
          if (y >= S.hi[c]) break;
        }
      }
    }
    off.push([worst, k]);
    // nothing of the car is left out: every one of its 2 cm columns lies over an occupied cell (no hole in a long panel)
    let out = 0; for (let j = 0; j < F.nz; j += 2) for (let i = 0; i < F.nx; i += 2) { const n = j * F.nx + i; if (!(F.hi[n] >= F.lo[n])) continue; const a = Math.floor((F.ox + (i + 0.5) * f2 - S.ox) / S.cell), b = Math.floor((F.oz + (j + 0.5) * f2 - S.oz) / S.cell), c = b * S.nx + a; if (!(S.hi[c] >= S.lo[c]) && OB.planDist({ x: 0, z: 0, c: 1, s: 0, shape: S }, F.ox + (i + 0.5) * f2, F.oz + (j + 0.5) * f2) > f2) out++; }
    if (out) miss.push(k + ':' + out);
    // the planner's distance (43_pilot) is the nearest occupied cell's, whatever list it walks
    for (let q = 0; q < 40; q++) {
      const a = q * 2.399, r = 0.2 + q * 0.35, x = Math.cos(a) * r, z = Math.sin(a) * r, got = OB.planDist({ x: 0, z: 0, c: 1, s: 0, shape: S }, x, z); let m = Infinity;
      for (let j = 0; j < S.nz; j++) for (let i = 0; i < S.nx; i++) { const c = j * S.nx + i; if (!(S.hi[c] >= S.lo[c])) continue; const ax = S.ox + i * S.cell, az = S.oz + j * S.cell; m = Math.min(m, Math.hypot(Math.max(ax - x, x - ax - S.cell, 0), Math.max(az - z, z - az - S.cell, 0))); }
      pdN++; if (Math.abs(got - m) > 1e-9) pdBad++;
    }
  }
  off.sort((a, b) => b[0] - a[0]); const med = a => a.slice().sort((x, y) => x - y)[a.length >> 1];
  yes(keys.length >= 50, keys.length + ' vehicle models, cell ' + [...new Set(keys.map(cellOf))].join(' / ') + ' m');
  // (a long arm or ladder at a slope: its cell's top is the arm's highest point in it, so the cell's low corner stands off by the
  //  slope too - the four that have one are held to 0.2 m, by name; every other model to 0.1)
  const ARMS = new Set(['machine_crane', 'machine_loader', 'machine_excavator', 'truck_fire']);
  yes(off.every(o => o[0] <= (ARMS.has(o[1]) ? 0.2 : 0.1)), 'no contact further than 0.1 m from any of them (0.2 from the four with a sloping arm or ladder): worst ' + off.slice(0, 4).map(o => o[1] + ' ' + o[0].toFixed(3)).join(', ') + ' m; median ' + med(off.map(o => o[0])).toFixed(3) + '; ' + off.filter(o => o[0] > 0.1).length + ' models over');
  yes(!miss.length, 'no hole: every 2 cm of every model lies in its shape' + (miss.length ? ': ' + miss.slice(0, 5).join(' ') : ''));
  yes(pdBad === 0, 'the planner\'s plan distance is the nearest cell\'s, on ' + pdN + ' points (' + pdBad + ' differ)');
  console.log('  the cost: the raster ' + med(ms).toFixed(1) + ' ms a model at the median, ' + Math.max(...ms).toFixed(0) + ' at most; ' + med(kb).toFixed(0) + ' KB at the median, ' + Math.max(...kb).toFixed(0) + ' at most');
  // the page: hitAdd, the one door every placed thing goes through, gives a vehicle that cell by its model's name - the function itself, lifted
  // (re-pinned 25 Dec, WS-632: hitAdd took a fifth argument, pre - shapeOf's answer made in slices; the lift and its four cases unchanged)
  const RP = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'render_premises.js'), 'utf8'), m = /const vehCell = (.*);\n  function hitAdd\(grp, tag, cell, then(?:, pre)?\) \{\n.*\n    cell = vehCell\(grp, cell \|\| 0\.5\);\n/.exec(RP);
  const vc = m ? new Function('OBSTACLES', 'return ' + m[1])(OB) : () => NaN, c = OB.VEHICLE_CELL;
  yes(!!m && vc({ name: 'prop:auto_van_connect', userData: {} }, 0.5) === c && vc({ name: 'traffic:r1:0', userData: { hitShare: 'auto_bus_city' } }, 0.5) === c && vc({ name: 'prop:boat_grady', userData: {} }, 0.5) === 0.5 && vc({ name: '', userData: {} }, 1.0) === 1.0,
    'the page gives a placed car and a traffic car ' + c + ' m, a boat and a house their own cell');
  // the cars the scenery parks along the streets are plain boxes (scenery_life addObstacles): a car's cell there too
  const SL = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'scenery_life.js'), 'utf8'), bx = OB.box(4.5, 1.8, 1.5, c); let ex = 0;
  for (let j = 0; j < bx.nz; j++) for (let i = 0; i < bx.nx; i++) { const n = j * bx.nx + i; if (bx.hi[n] >= bx.lo[n]) ex = Math.max(ex, Math.abs(bx.ox + i * bx.cell) - 0.9, Math.abs(bx.ox + (i + 1) * bx.cell) - 0.9, Math.abs(bx.oz + j * bx.cell) - 2.25, Math.abs(bx.oz + (j + 1) * bx.cell) - 2.25); }
  yes(/OBSTACLES\.box\(c\.L, c\.W, c\.H, OBSTACLES\.VEHICLE_CELL\)/.test(SL) && ex <= c + 1e-6, 'a car parked along a street: its box at the same cell, at most ' + (ex * 100).toFixed(1) + ' cm past the car');
}

console.log('4. the solver stops at a wall');
{
  const W0 = C.makeWorld(0, {});
  const strip = W0.aerodromes.find(a => a.id === 'HOME') || W0.aerodromes[0];
  // a flat world at the strip's elevation, no trees, its own obstacle registry; the aeroplane at full
  // throttle down the strip, the wall stood across its measured track once it is rolling
  const D = 70;
  const run = (wall) => {
    const reg = OB.make();
    const W = Object.assign({}, W0, { terrainH: () => strip.elev, treesNear: (x, z, o) => { o.length = 0; return o; }, obstacles: reg });
    const def = C.buildGen(), sim = C.makeSim(def, W);
    sim.reset(0); C.placeAtAerodrome(sim, strip);
    for (let f = 0; f < 120; f++) sim.step(1 / 60);
    const c0 = sim.cgPos();
    sim.ctl.thr = 1;
    let fx = 0, fz = 0, stood = false, maxNose = -Infinity, maxObst = 0, bad = false, along = 0, vmax = 0, vIn = null, back = 0, uP = 0, M = 0;
    for (let i = 0; i < sim.n; i++) M += sim.m[i];
    const cgV = () => { let u = 0; for (let i = 0; i < sim.n; i++) u += sim.m[i] * (sim.v[i * 3] * fx + sim.v[i * 3 + 2] * fz); return u / M; };   // the whole aeroplane's speed INTO the wall
    const noseOf = () => { let m = -Infinity; for (let i = 0; i < sim.n; i++) { const a = (sim.p[i * 3] - c0[0]) * fx + (sim.p[i * 3 + 2] - c0[2]) * fz; if (a > m) m = a; } return m; };
    for (let f = 0; f < 14 * 60; f++) {
      sim.step(1 / 60);
      if (sim.stats().bad) { bad = true; break; }
      const c = sim.cgPos(), dx = c[0] - c0[0], dz = c[2] - c0[2], d = Math.hypot(dx, dz);
      if (!stood && d > 6) {
        fx = dx / d; fz = dz / d; stood = true;
        if (wall) reg.add({ x: c0[0] + fx * (D + 4), z: c0[2] + fz * (D + 4), yaw: Math.atan2(fx, fz), y0: strip.elev, shape: OB.box(8, 30, 5, 1.0), tag: 'wall' });
        sim.ctl.thr = 0.35;   // enough to keep rolling on the ground, not to fly
      }
      if (stood) { maxNose = Math.max(maxNose, noseOf()); maxObst = Math.max(maxObst, sim.out.obst || 0); along = dx * fx + dz * fz; vmax = Math.max(vmax, sim.out.V || 0);
        const u = cgV(); if (vIn === null && sim.out.obst > 0) vIn = uP; if (vIn !== null) back = Math.max(back, -u); uP = u; }
      if (stood && sim.wheelsOnGround && sim.wheelsOnGround() === 0 && !wall) { sim.ctl.thr = 0; }
    }
    // (T41b: the speed split against the wall - INTO / away from it along the run's line, and ALONG its face)
    const nose = ((sim.damage ? sim.damage().drive : null) || [])[0] || {};
    return { vIn, back, crush: nose.crush || 0, crushOn: nose.crushOn || null, bad, stood, maxNose, maxObst, along, speed: Math.hypot(sim.v[0], sim.v[2]), vN: Math.abs(sim.v[0] * fx + sim.v[2] * fz), vT: Math.abs(-sim.v[0] * fz + sim.v[2] * fx), vmax };
  };
  const hit = run(true), free = run(false);
  yes(!hit.bad && !free.bad && hit.stood && free.stood, 'both runs finite and rolling (' + free.vmax.toFixed(1) + ' m/s at the most)');
  yes(free.along > D + 4, 'with no wall the aeroplane rolls through the place (' + free.along.toFixed(1) + ' m)');
  yes(hit.maxObst > 0, 'against the wall the solver reports nodes in contact (' + hit.maxObst + ' at the most)');
  yes(hit.maxNose < D + 8.0, 'the nose never passes the far face of the wall (' + hit.maxNose.toFixed(1) + ' m of ' + (D + 8).toFixed(0) + ')');
  yes(hit.along < D + 0.5, 'the CG stays this side of the wall (' + hit.along.toFixed(1) + ' m of ' + D + ')');
  // T41b (the user's word, by name): with DMG-MOUNTRIG's isolator mount (G2361) the aeroplane no longer bounces back off
  // the wall (master: 7.25 m/s back - a near-elastic rebound, the old rigid nose); it stays against it and, under its
  // third of throttle, rolls along the face. The row holds what the wall is for: no rebound and no push-through
  yes(hit.vN < 1.5, 'against the wall under a third of throttle the aeroplane neither rebounds nor pushes on (' + hit.vN.toFixed(2) + ' m/s into / off the wall; along its face ' + hit.vT.toFixed(2) + ' m/s, reported)');
  // WS-189 (* Deform, 10 Dec): THE WORST SPEED BACK, not the last frame's - an aeroplane thrown back at 5.7 m/s had stopped again by then.
  // What a real one does, INFERRED (no test of this case was found): cars into a fixed barrier at 4.3-15.2 m/s come back at 0.33 of
  // their speed from light hits, about 0.15 once the crush passes 0.2 m (SAE 2010-01-0069, its abstract only) - 1.2 to 2.6 m/s of
  // this 7.9. And the nose folds: full-scale steel-tube two-seaters met 26-33 g at the cabin floor at any speed from 42 to 60 mph
  // (NACA TN 2991; a sloped EARTH bank, not a wall), which stops 7.9 m/s in no less than 0.10-0.12 m.
  // A READ LINE, NOT A ROW YET (A0, 15 Dec, option a): the wall's own push is fixed here (29_obstacles: the depth behind the drawn
  // face, not a whole cell's way out: 6.0 -> 2.9 m/s back, the nose crushes its 43 cm), and what is left is the FRONT FRAME as a
  // spring - the fabric-tube fuselage rows sit ~12x under EA/L (60_gen_spec), so they store ~12x the energy and give it back (the
  // 10 Dec ledger: 1820 J in stretched members at standstill); even master's damage-off contact comes back at 1.8. Owner * Deform,
  // WS-189 PART 2 (the frame's give-back: a fleet proposal, every crash moves, no code before the user's yes). When part 2 lands this
  // line becomes the row at 1.5 m/s; it is never a row at whatever number it reads today
  console.log('  (read, WS-189 part 2: no limit yet; the target 1.5) the wall throws it back: in at ' + (hit.vIn === null ? '-' : hit.vIn.toFixed(2)) + ' m/s, the worst speed back ' + hit.back.toFixed(2) + ' m/s');
  console.log('  (read, no limit) the nose crushed ' + (hit.crush * 100).toFixed(1) + ' cm on ' + hit.crushOn);
}

console.log('5. the world');
{
  const W = C.makeWorld(0, {});
  yes(!!W.obstacles && W.obstacles.count === W.roadNet.buildings.length && W.obstacles.count > 0, 'the analytic world registers its ' + W.roadNet.buildings.length + ' settlement buildings (' + (W.obstacles && W.obstacles.count) + ')');
  const b = W.roadNet.buildings[0], out = [];
  yes(W.obstacles.near(b.x, b.z, out).length >= 1, 'a settlement building answers near() at its own place');
}

console.log('6. WS-193: a seaplane at a float pier');
// The user 6 Dec: "I tried with the petrel, and it just gets on top of the pier, like it tries to hump it, like it was a
// soapy slope, then its attitude shifts ridiculously, and it ends up capsizing, where it should have simply and gently
// bumped into the float's side." Jolene's seaplane float (Cedar Harbour, mk_mf_air) as the game registers it
// (tools/_pier_fixture.js, * World · piers): its deck 0.42 m over the water, its keel 0.45 under, 1 m cells. Master
// 953b88f07 pushed a node 5 cm inside its flank straight UP at every waterline height (+0.77 m at -0.3, +0.47 at 0).
{
  const F = require('./_pier_fixture.js')(path.join(__dirname, '..'), OB, 'float');
  const T = require('./_pier_fixture.js')(path.join(__dirname, '..'), OB, 'trestle');
  const R = F.rec, out = F.out;
  let worstUp = 0, worstOut = 1;
  for (const y of [-0.3, 0, 0.2, 0.35]) { const q = F.flank(y), o = OB.penetration(R, q[0], q[1], q[2], [0, 0, 0], y);
    if (!o) { worstOut = -1; continue; } const h = Math.hypot(o[0], o[2]) || 1e-9; worstUp = Math.max(worstUp, Math.abs(o[1])); worstOut = Math.min(worstOut, (o[0] * out[0] + o[2] * out[1]) / h); }
  yes(worstUp === 0 && worstOut > 0.9, 'a node come in through the float\'s flank (y -0.3 .. +0.35 about the water) goes out SIDEWAYS through the flank, never up (worst vertical ' + worstUp.toFixed(2) + ' m, worst cosine to the flank\'s normal ' + worstOut.toFixed(2) + ')');
  { const q = F.flank(0.3), o = OB.penetration(R, q[0], q[1], q[2], [0, 0, 0], Infinity); yes(o && o[1] > 0 && o[0] === 0 && o[2] === 0, 'a node riding the float\'s deck stays on it (UP ' + (o && o[1].toFixed(2)) + ' m)'); }
  { // the trestle walk's pile: the column through the waterline nearest the fixture's pile point (at 1 m cells the
    // pile's skin falls in a neighbouring cell - the point's own holds the deck alone, 2.2 .. 2.6 m over the water), a
    // node 5 cm inside its edge toward a free neighbour, under the deck (y 0.5)
    const S = T.shape, r = T.rec, q0 = T.flank(0.5), dx0 = q0[0] - r.x, dz0 = q0[2] - r.z;
    const lx0 = dx0 * r.c - dz0 * r.s, lz0 = dx0 * r.s + dz0 * r.c;
    const solid = (i, j, y) => { if (i < 0 || j < 0 || i >= S.nx || j >= S.nz) return false; const k = j * S.nx + i; return S.hi[k] >= S.lo[k] && S.lo[k] <= y && S.hi[k] >= y; };
    let best = null;
    if (!S.pieces) for (let j = 0; j < S.nz; j++) for (let i = 0; i < S.nx; i++) {
      const k = j * S.nx + i; if (!(S.hi[k] >= S.lo[k] && S.lo[k] < 0 && S.hi[k] > 0.5)) continue;
      const cx = S.ox + (i + 0.5) * S.cell, cz = S.oz + (j + 0.5) * S.cell, d = Math.hypot(cx - lx0, cz - lz0);
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!solid(i + di, j + dj, 0.5) && (!best || d < best.d)) best = { d, cx, cz, di, dj };
    }
    let o = null, o0 = null;
    // (WS-190: a pro trestle registers its own convex pieces, as the game does - render_premises piecesOf. The same
    //  probe on them: the pile piece through the waterline nearest the fixture's point, its centre at y 0.5 between its
    //  two end rings (a battered pile leans), a node 5 cm inside its skin on the side away from the walk's centre line)
    // (9 Dec, piers-a-3, agreed with * Planes · seaplanes: a BATTERED pile leans (mk_mp_air's walk: every pile, 4 deg) -
    //  its faces lean with it, so the way out of one has a vertical part (-0.007 of the 0.1 push): its face's own normal,
    //  not a hump. The row's bound is the pile's own: never up, and down no more than its lean's sine of the push - for a
    //  plumb pile (sin 0) exactly the raster's o[1] === 0)
    let sinLean = 0;
    if (S.pieces && T.hit) for (const h of T.hit) {
      if (h.tag !== 'pile' || h.pts.length !== 16) continue;
      const m = k => [0, 1, 2].map(a => h.pts.slice(k, k + 8).reduce((t, p) => t + p[a], 0) / 8), A = m(0), B = m(8);
      if (!(Math.min(A[1], B[1]) < 0 && Math.max(A[1], B[1]) > 0.5)) continue;
      const t = (0.5 - A[1]) / (B[1] - A[1]), cx = A[0] + (B[0] - A[0]) * t, cz = A[2] + (B[2] - A[2]) * t;
      const rr = Math.hypot(h.pts[0][0] - A[0], h.pts[0][2] - A[2]) * Math.cos(Math.PI / 8), d = Math.hypot(cx - lx0, cz - lz0);
      const sinLean = Math.hypot(B[0] - A[0], B[2] - A[2]) / Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]), q = { d, cx, cz, rr, sinLean };
      if (!best || d < best.d) best = q;
    }
    const probe = q => { const lx = q.cx, lz = q.cz + (q.cz < 0 ? -1 : 1) * (q.rr - 0.05), x = r.x + lx * r.c + lz * r.s, z = r.z - lx * r.s + lz * r.c;
      return [OB.penetration(r, x, 0.5, z, [0, 0, 0], 0.5), OB.penetration(r, x, 0.5, z, [0, 0, 0])]; };
    if (best && S.pieces) { [o, o0] = probe(best); sinLean = best.sinLean; }
    if (best && !S.pieces) {
      const lx = best.cx + best.di * (S.cell / 2 - 0.05), lz = best.cz + best.dj * (S.cell / 2 - 0.05);
      const x = r.x + lx * r.c + lz * r.s, z = r.z - lx * r.s + lz * r.c;
      o = OB.penetration(r, x, 0.5, z, [0, 0, 0], 0.5); o0 = OB.penetration(r, x, 0.5, z, [0, 0, 0]);
    }
    const vOk = v => v[1] === 0 || (v[1] < 0 && -v[1] <= sinLean * Math.hypot(v[0], v[1], v[2]) + 1e-9);
    yes(!!best && o && vOk(o) && Math.hypot(o[0], o[2]) > 0.01 && o0 && vOk(o0), 'the trestle walk\'s pile (its column ' + (best ? best.d.toFixed(1) + ' m from the fixture\'s point' + (sinLean ? ', battered ' + (Math.asin(sinLean) * 180 / Math.PI).toFixed(1) + ' deg: out along its own face' : '') : 'NOT FOUND') + ') pushes a node 5 cm inside it SIDEWAYS, never up, with and without the way in (' + (o && o.map(v => v.toFixed(sinLean ? 3 : 2)).join(',')) + ')'); }
  // THE PETREL DRIFTS INTO IT: the Super Petrel LS (V4.2, list 41) settled on SEA, engine off, the float placed 1 m off its
  // bow (then its beam) with the flank across the drift, the whole aeroplane given 1.5 m/s at it (the user's slow drift)
  const LB = require('./_load_build.js');
  const pj = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'builds/candidates/superpetrel_V4_2.json'), 'utf8'));
  const pspec = LB.gameSpec(pj.spec || pj);
  const drift = (mode, speed) => {
    const W0 = C.makeWorld(), sea = W0.aerodromes.find(a => a.id === 'SEA'), reg = OB.make();
    const W = Object.assign({}, W0, { obstacles: reg });
    const def = C.buildGen(C.genMigrateSpec(JSON.parse(JSON.stringify(pspec)))), sim = C.makeSim(def, W);
    sim.reset(0); C.placeAtAerodrome(sim, sea); sim.ctl.thr = 0;
    for (let f = 0; f < 600; f++) sim.step(1 / 60);
    const n = sim.n, p = sim.p, v = sim.v, cg = sim.cgPos(), xA = sim.axes()[0];
    const fl = Math.hypot(xA[0], xA[2]), fwd = [-xA[0] / fl, -xA[2] / fl], dir = mode === 'bow' ? fwd : [-fwd[1], fwd[0]];
    const wY = W.waterH(cg[0], cg[2]), S = F.shape;
    // the hull's nodes under the deck's height (a higher one passes over it); the LOWER WING's apart (WF / WR / WB / WB2 -
    // GEN_LOAD_WINGTAGS; probe2 7 Dec: WF 93 and WB 106, plane 1): its tip stands 0.11 m over the deck's height at rest and
    // passes over the deck at its own height (0.13 m over it, beam on) - not the hull climbing it; bounded
    const low = [], tips = []; for (let i = 0; i < n; i++) if (p[i * 3 + 1] - wY < F.deckY) (/^(WF|WR|WB|WB2)$/.test(def.nodes[i].tag || '') ? tips : low).push(i);
    let reach = -Infinity; for (const i of low.concat(tips)) reach = Math.max(reach, (p[i * 3] - cg[0]) * dir[0] + (p[i * 3 + 2] - cg[2]) * dir[1]);
    const yaw = Math.atan2(dir[0], dir[1]), fw = F.P.floatW || F.P.w, d0 = reach + 1.0 + fw / 2;
    const rec = reg.get(reg.add({ x: cg[0] + dir[0] * d0, z: cg[2] + dir[1] * d0, yaw, y0: wY, shape: S, tag: 'float' }));
    for (let i = 0; i < n; i++) { v[i * 3] += dir[0] * speed; v[i * 3 + 2] += dir[1] * speed; }
    // (WS-190: the float stands as its own pieces, as the game registers it - the top over a plan point is the highest
    //  piece over it, as a raster cell's hi is the highest thing in its metre)
    const top = (x, z) => { const dx = x - rec.x, dz = z - rec.z, lx = dx * rec.c - dz * rec.s, lz = dx * rec.s + dz * rec.c;
      if (S.pieces) { let t = -Infinity; for (const pc of S.pieces) { const b = pc.bb; if (lx >= b[0] && lx <= b[3] && lz >= b[2] && lz <= b[5] && b[4] > t) t = b[4]; } return t > -Infinity ? rec.y0 + t : null; }
      const i = Math.floor((lx - S.ox) / S.cell), j = Math.floor((lz - S.oz) / S.cell); if (i < 0 || j < 0 || i >= S.nx || j >= S.nz) return null;
      const k = j * S.nx + i; return S.hi[k] >= S.lo[k] ? rec.y0 + S.hi[k] : null; };
    const R2 = { bad: false, roll: 0, over: -Infinity, tipOver: -Infinity, obst: 0, rise: -Infinity, back: 0, nLow: low.length }, y0 = cg[1];
    for (let f = 0; f < 12 * 60; f++) {
      sim.step(1 / 60);
      if (sim.stats().bad) { R2.bad = true; break; }
      const za = sim.axes()[2], ya = sim.axes()[1];
      R2.roll = Math.max(R2.roll, ya[1] < 0.2 ? 90 : Math.abs(Math.asin(Math.max(-1, Math.min(1, za[1])))) * 180 / Math.PI);
      for (const i of low) { const t = top(p[i * 3], p[i * 3 + 2]); if (t !== null) R2.over = Math.max(R2.over, p[i * 3 + 1] - t); }
      for (const i of tips) { const t = top(p[i * 3], p[i * 3 + 2]); if (t !== null) R2.tipOver = Math.max(R2.tipOver, p[i * 3 + 1] - t); }
      R2.obst = Math.max(R2.obst, sim.out.obst || 0);
      const g = sim.cgPos(), cv = sim.cgVel(); R2.rise = Math.max(R2.rise, g[1] - y0); R2.back = Math.max(R2.back, -(cv[0] * dir[0] + cv[2] * dir[1]));
    }
    return R2;
  };
  for (const mode of ['bow', 'beam']) {
    const q = drift(mode, 1.5);
    yes(!q.bad && q.obst > 0, mode + ': 1.5 m/s into the float - the hull meets it (' + q.obst + ' nodes in contact at the most), the simulation finite');
    yes(q.roll < 20, mode + ': it stays upright (the worst roll ' + q.roll.toFixed(1) + ' deg, < 20)');
    yes(q.over < 0, mode + ': no hull node climbs onto the deck (the highest of ' + q.nLow + ' low nodes over the float\'s footprint ' + (isFinite(q.over) ? q.over.toFixed(2) + ' m about its top' : 'never over it') + ', < 0)');
    yes(q.tipOver < 0.25, mode + ': the lower wing passes over the deck at its own height, it is not lifted onto it (its highest over the footprint ' + (isFinite(q.tipOver) ? q.tipOver.toFixed(2) + ' m' : 'never over it') + ', < 0.25; master 0.79 beam on)');
    yes(q.rise < 0.15, mode + ': it bumps, it does not ride up (the CG rises ' + q.rise.toFixed(2) + ' m at the most, < 0.15; back off the float ' + q.back.toFixed(2) + ' m/s, reported)');
  }
}

// ---- WS-632 (A0 25 Dec): THE RASTER IN SLICES IS THE RASTER WHOLE. render_premises registers a big soup in flight a few
// triangles a frame (OBSTACLES.rasterBegin / rasterTris / rasterEnd); every cell's low and high is a min / max, so any cut
// gives the same bytes: a random soup at 0.5 m and at 7 cm, and over a base (the house worker's union), cut 1, 7 and 64 at a time
{
  console.log('WS-632: the sliced raster = the whole raster');
  let seed = 12345; const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
  const pos = [], idx = [];
  for (let t = 0; t < 400; t++) { const cx = rnd() * 30 - 15, cz = rnd() * 30 - 15, cy = rnd() * 8; for (let v = 0; v < 3; v++) pos.push(cx + rnd() * 4 - 2, cy + rnd() * 3, cz + rnd() * 4 - 2); idx.push(t * 3, t * 3 + 1, t * 3 + 2); }
  const same = (A, B) => !!A && !!B && ['cell', 'nx', 'nz', 'ox', 'oz', 'top', 'xr', 'cells'].every(k => A[k] === B[k]) && ['lo', 'hi', 'd'].every(k => A[k].length === B[k].length && A[k].every((v, i) => Object.is(v, B[k][i])));
  const sliced = (cut, cell, opts) => { const R = OB.rasterBegin(pos, idx, cell, opts); if (!R) return null; let n = 0; while (!OB.rasterTris(R, R.t + cut)) n++; return OB.rasterEnd(R); };
  const base = OB.box(3, 5, 6, 0.5);
  for (const [cell, opts, what] of [[0.5, undefined, '0.5 m'], [0.07, undefined, '7 cm'], [0.5, { base }, '0.5 m over a base']]) {
    const W = OB.rasterise(pos, idx, cell, opts);
    yes(typeof OB.rasterBegin === 'function' && [1, 7, 64].every(cut => same(sliced(cut, cell, opts), W)), 'a 400-triangle soup at ' + what + ': cut 1, 7 and 64 at a time, the whole raster\'s bytes (' + (W ? W.cells : 0) + ' columns)');
  }
}

console.log(checks + ' checks, ' + fails + ' failed');
console.log('GATE OBSTACLE: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);
