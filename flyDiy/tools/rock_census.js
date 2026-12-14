#!/usr/bin/env node
// C3 Step 2a. Run from the repository root (WS-279: add --strips for the strips, stands and ways out):
// bash D:/Dev/flydiy-notes/cpu_token.sh run CODEX -- node --max-old-space-size=6144 flyDiy/tools/rock_census.js
// Uses the same Node page harness as ROCKMAP, with a stub graphics context. No browser or GPU.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const { openPage } = require('./_page_node.js');
const { TREE_HITS } = require('./flight_core.js');
const { worldPack } = require('./island_node.js');

const CELL = 32;
const MIN_EXPOSED = 0.30;
const RADII = [100, 150, 200, 400];
const HOME = { name: 'HOME 13/31 parking stand', x: -152.07, z: 617.56 };
const RING_FILE = 'src/viewer/cover_ring.js';

function replaceOnce(source, marker, value) {
  const pos = source.indexOf(marker);
  assert(pos >= 0 && source.indexOf(marker, pos + marker.length) < 0, 'Census source marker changed: ' + marker);
  return source.slice(0, pos) + value + source.slice(pos + marker.length);
}

// Use the real cell generator up to its mesh-building phase. The hook records accepted
// rocks after the regular filters and ring split. Other plant rows use separate streams.
function instrumentRing(source) {
  const begin = source.indexOf('    function* cellGen(cx, cz) {');
  const end = source.indexOf('      if (cell.hits.length && world.treeHits)', begin);
  assert(begin >= 0 && end > begin, 'Cannot locate the cellGen placement phase');
  let cell = source.slice(begin, end);
  cell = replaceOnce(cell, 'const G = subGrid(x0, z0, C);',
    'const G = census ? subGridNow(x0, z0, C) : subGrid(x0, z0, C);');
  cell = replaceOnce(cell, 'cell.making = true; cellNew(cell);',
    'if (census) { census.mix = centreMix; if (!centreMix) return; } else { cell.making = true; cellNew(cell); }');
  cell = replaceOnce(cell, 'if (G.lawn > 0 && !ROCKS)', 'if (!census && G.lawn > 0 && !ROCKS)');
  cell = replaceOnce(cell, 'for (const c of speciesOf()) {',
    'for (const c of speciesOf()) { if (census && c.kind !== "rock") continue;');
  cell = replaceOnce(cell, 'let it = items.get(p);',
    'if (census) { census.keep(p, x, y, z, s, yaw, census.burial); return; } let it = items.get(p);');
  cell = replaceOnce(cell, 'if (made) { STAT.by[c.name]',
    'if (made && !census) { STAT.by[c.name]');
  source = source.slice(0, begin) + cell + '      if (census) return;\n' + source.slice(end);
  const burial = `const yy = y - p.h0 * s * (floats ? (row.poolBury === undefined ? 0.06 : row.poolBury)
                                          : (row.bury !== undefined ? row.bury : (place.bury === undefined ? 0.45 : place.bury)));`;
  source = replaceOnce(source, burial, `const bury = floats ? (row.poolBury === undefined ? 0.06 : row.poolBury)
                                          : (row.bury !== undefined ? row.bury : (place.bury === undefined ? 0.45 : place.bury));
        if (census) census.burial = bury;
        const yy = y - p.h0 * s * bury;`);
  const entry = '    const { scene, world, camera, treeBuild, treeList, LEAF, BIO, GF } = ctx;';
  source = replaceOnce(source, entry, entry + '\n    let census = null;');
  return replaceOnce(source, '      update, root, plantNear,', `
      update, root, plantNear,
      censusMix(cx, cz) {
        const x = (cx + 0.5) * S.cell, z = (cz + 0.5) * S.cell;
        const code = ctx.codeAt(x, z, hsh(Math.round(x * 3.7), Math.round(z * 5.3)));
        return BIO.mixHere(code, x, z);
      },
      censusCode(x, z) { return ctx.codeAt(x, z, 0.5); },
      censusCell(cx, cz, keep) {
        const hadHold = BIO.held;
        if (!hadHold) BIO.hold(true);
        census = { keep, mix: null, burial: null };
        try {
          for (const step of cellGen(cx, cz)) { /* drain the placement slices synchronously */ }
          return census.mix;
        } finally {
          census = null;
          if (!hadHold) BIO.hold(false);
        }
      },`);
}

async function boot() {
  const file = path.join(__dirname, '..', RING_FILE);
  const source = instrumentRing(fs.readFileSync(file, 'utf8'));
  const page = await openPage({
    quiet: true,
    query: 'gfx=gamer',
    hooks: {
      afterScript(name, p) {
        if (name !== RING_FILE) return;
        // Only this Node process gets the census hooks. Preserve the lexical object
        // the later game scripts read and replace its factory before any rings exist.
        vm.runInContext('Object.assign(COVER_RING, (() => {\n' + source + '\nreturn COVER_RING; })());',
          p.ctx, { filename: file + ':census' });
      }
    }
  });
  const w = page.win;
  try {
    assert(await page.until(() => w.BOOT && w.BOOT.state === 'gone', 900000), 'Jolene menu did not finish booting');
    const start = w.document.getElementById('bGo');
    assert(start, 'The launch button is missing');
    start.click();
    assert(await page.until(() => {
      const flight = w.FLIGHT_PROBE && w.TREE_FILL;
      const trips = w.FLYDIY_TRIPS;
      const trip = trips && trips[trips.length - 1];
      return trip && trip.kind === 'rollout' && trip.done && w.BOOT.state === 'gone' &&
        flight && flight.cover() && flight.rockLayer() && flight.treeState() === 'ready';
    }, 900000), 'Jolene did not start with the real rock assets');
    const world = w.FLIGHT_PROBE.world();
    assert.equal(world.island && world.island.id, 'jolene');
    assert(world.premises && world.premises.overlay, 'Shipped premises were not composed');
    const rings = [w.TREE_FILL.cover(), w.TREE_FILL.rockLayer()];
    const defaults = w.COVER_RING.KINDS('full', { rocks: 1, rockNew: false });
    rings[1].set({ ...defaults.rocks, on: true });
    rings[0].set({ ...defaults.ring, rockSplit: rings[1].get().rockSplit });
    assert.equal(rings[1].get().rockSplit, 0.6);
    for (const ring of rings) {
      const settings = ring.get();
      assert.equal(settings.cell, CELL);
      assert(settings.on && !ring.alp && settings.rocksK === 1 && !settings.rockNew);
    }
    const pack = require('../src/core/trees_pack.json');
    const rockSpecies = pack.collections.filter(c => c.kind === 'rock');
    for (const ring of rings) {
      const loaded = new Map(ring.rockProtos().map(row => [row.c.name, row.P.length]));
      for (const species of rockSpecies) {
        assert.equal(loaded.get(species.name), species.subjects.length, 'Incomplete geometry for ' + species.name);
      }
    }
    return { page, rings, biomes: w.TREE_FILL.biomes() };
  } catch (error) {
    page.close();
    if (page.errors.length) console.error(page.errors.slice(-8).join('\n'));
    throw error;
  }
}

function replay(rings, cx, cz) {
  const rocks = [];
  let mix;
  const start = performance.now();
  for (const ring of rings) {
    const picked = ring.censusCell(cx, cz, (p, x, y, z, scale, yaw, burial) => {
      assert(Number.isFinite(burial), 'Rock emitted without its burial fraction');
      if (p.h0 * scale * (1 - burial) < MIN_EXPOSED) return;
      assert(p.bb, 'Qualifying rock has no bounding box: ' + p.key);
      const L = TREE_HITS.lying(p.bb, scale, false, x, z, y, yaw);
      let R = 0; for (const q of L) R = Math.max(R, Math.hypot(q[0] - x, q[1] - z) + q[3]);   // the footprint's reach from the centre
      rocks.push({ x, z, cylinders: L.length, R, up: p.h0 * scale * (1 - burial), key: p.key });
    });
    if (mix === undefined) mix = picked;
    else assert.equal(picked, mix, 'Ring centre mixes differ');
  }
  return { cx, cz, mix, rocks, ms: performance.now() - start };
}

function findPeaks(rings, biomes) {
  const island = worldPack().islands.find(entry => entry.id === 'jolene');
  const { x0, z0, x1, z1 } = island.files.header.json.bounds;
  const peaks = new Map([['shingle', null], ['subalpine', null]]);
  const searched = { shingle: 0, subalpine: 0 };
  const cellRange = (lo, hi) => [Math.ceil(lo / CELL - 0.5), Math.floor(hi / CELL - 0.5)];
  const [minX, maxX] = cellRange(x0, x1);
  const [minZ, maxZ] = cellRange(z0, z1);
  biomes.hold(true);
  try {
    for (let cz = minZ; cz <= maxZ; cz++) {
      for (let cx = minX; cx <= maxX; cx++) {
        const mix = rings[0].censusMix(cx, cz);
        if (!peaks.has(mix)) continue;
        searched[mix]++;
        const row = replay(rings, cx, cz);
        assert.equal(row.mix, mix, 'Search and replay disagree about the centre mix');
        const best = peaks.get(mix);
        if (!best || row.rocks.length > best.rocks.length) peaks.set(mix, row);
      }
    }
  } finally {
    biomes.hold(false);
  }
  console.log('Search used every 32 m cell centre inside the shipped Jolene DEM bounds.');
  console.log('Replayed candidate cells: ' + JSON.stringify(searched) + '. Ties go to lowest cz, then lowest cx.');
  return Array.from(peaks, ([name, row]) => {
    assert(row && row.rocks.length, 'No qualifying rocks in the searched ' + name + ' cells');
    return { name: 'Densest ' + name, x: (row.cx + 0.5) * CELL, z: (row.cz + 0.5) * CELL };
  });
}

function census(rings, place) {
  const rows = [];
  const totals = RADII.map(m => ({ m, qualifying: 0, cylinders: 0 }));
  const r = RADII.at(-1);
  console.log('\n' + place.name + ' · x=' + place.x + ', z=' + place.z);
  console.log('cx,cz,biome,qualifying_in_cell,cylinders_in_cell,replay_ms');
  for (let cz = Math.floor((place.z - r) / CELL); cz <= Math.floor((place.z + r) / CELL); cz++) {
    for (let cx = Math.floor((place.x - r) / CELL); cx <= Math.floor((place.x + r) / CELL); cx++) {
      const dx = Math.max(0, cx * CELL - place.x, place.x - (cx + 1) * CELL);
      const dz = Math.max(0, cz * CELL - place.z, place.z - (cz + 1) * CELL);
      if (dx * dx + dz * dz > r * r) continue;
      const row = replay(rings, cx, cz);
      let cylinders = 0;
      for (const rock of row.rocks) {
        cylinders += rock.cylinders;
        const d2 = (rock.x - place.x) ** 2 + (rock.z - place.z) ** 2;
        for (const total of totals) {
          if (d2 > total.m ** 2) continue;
          total.qualifying++;
          total.cylinders += rock.cylinders;
        }
      }
      const result = { cx, cz, qualifying: row.rocks.length, cylinders, ms: row.ms };
      rows.push(result);
      console.log([cx, cz, row.mix || '', result.qualifying, cylinders, row.ms.toFixed(3)].join(','));
    }
  }
  const centre = rows.find(row => row.cx === Math.floor(place.x / CELL) && row.cz === Math.floor(place.z / CELL));
  const times = rows.map(row => row.ms).sort((a, b) => a - b);
  const summary = {
    ...place, centre, cells: rows.length, totals,
    meanMs: times.reduce((a, b) => a + b, 0) / times.length,
    p95Ms: times[Math.ceil(times.length * 0.95) - 1],
    maxMs: times.at(-1)
  };
  console.log('SUMMARY ' + JSON.stringify(summary));
}

// WS-279 (the user 10 Dec: scattered rocks solid from 0.3 m out of the ground; first prove none stands where an aeroplane
// rolls). Every composed strip of the shipped premises: each 32 m cell within STRIP_PAD of its box, its stand(s) or its way(s)
// out replayed as above, and every qualifying rock's FOOTPRINT (centre + the lying chain's reach) asked against
//   pavement  the overlay's own pavedNear(x, z, reach): every strip (grass too), road / taxiway ribbon and paved polygon
//   stand     within STAND_R of a site's stand or a plot's stand (the stand pad is 22 x 26 m: half its diagonal ~17 m)
//   way       within WAY_HALF of the stand -> taxiOut / taxiOut1 polyline (a 10-11 m span's half + 1 m)
// -> one line per offending rock, then a SUMMARY per kind; NEAR = within NEAR_M more of each.
const STRIP_PAD = 60, STAND_R = 17, WAY_HALF = 6.5, NEAR_M = 5;
const segD = (px, pz, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz;
  const t = L2 ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / L2)) : 0;
  return Math.hypot(px - a[0] - t * dx, pz - a[1] - t * dz); };
function strips(rings, w) {
  const world = w.FLIGHT_PROBE.world(), PM = world.premises, O = PM.runways ? PM : PM.overlay;
  const paved = (O.pavedNear || (PM.overlay && PM.overlay.pavedNear)).bind(O);
  const fields = [];
  for (let i = 0; i < O.aerodromes.length; i++) {
    const a = O.aerodromes[i], r = O.runways[i] || {}, st = r.site || {};
    if (a.surface === 'water' || a.water || a.kind === 'water') continue;
    const stands = [], ways = [];
    const addWay = (s0, way) => { if (s0 && Array.isArray(way) && way.length) ways.push([[s0.x, s0.z]].concat(way)); };
    if (st.stand) { stands.push(st.stand); addWay(st.stand, st.taxiOut); addWay(st.stand, st.taxiOut1); }
    for (const p of st.plots || []) if (p && p.stand) { stands.push(p.stand); addWay(p.stand, p.taxiOut); }
    const hl = (a.len || r.len || 400) / 2 + STRIP_PAD, hw = (a.wid || r.wid || 30) / 2 + STRIP_PAD, h = a.hdg || 0;
    const pts = [[a.x + Math.cos(h) * hl, a.z + Math.sin(h) * hl], [a.x - Math.cos(h) * hl, a.z - Math.sin(h) * hl]];
    for (const s of stands) pts.push([s.x, s.z]); for (const W of ways) for (const q of W) pts.push(q);
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const q of pts) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }
    const m = Math.max(hw, 40);
    fields.push({ id: a.id, x0: x0 - m, x1: x1 + m, z0: z0 - m, z1: z1 + m, stands, ways });
  }
  const cells = new Map();
  for (const F of fields) for (let cz = Math.floor(F.z0 / CELL); cz <= Math.floor(F.z1 / CELL); cz++)
    for (let cx = Math.floor(F.x0 / CELL); cx <= Math.floor(F.x1 / CELL); cx++) { const k = cx + ',' + cz; if (!cells.has(k)) cells.set(k, [cx, cz, []]); cells.get(k)[2].push(F); }
  console.log('Strips: ' + fields.length + ' land fields, ' + fields.reduce((n, F) => n + F.stands.length, 0) + ' stands, ' +
    fields.reduce((n, F) => n + F.ways.length, 0) + ' ways out; ' + cells.size + ' cells replayed.');
  console.log('kind,field,id,x,z,reach_m,up_m,model,inside_m');
  const tally = { pavement: [0, 0], stand: [0, 0], way: [0, 0] }, seen = { rocks: 0, cells: 0 }, byField = {};
  const t0 = performance.now();
  for (const [cx, cz, Fs] of cells.values()) {
    const row = replay(rings, cx, cz); seen.cells++;
    for (const k of row.rocks) {
      seen.rocks++;
      const hit = [];
      const pv = paved(k.x, k.z, k.R + NEAR_M);
      if (pv) hit.push(['pavement', pv.id + ':' + pv.kind + ':' + pv.cls, pv.d + k.R]);
      for (const F of Fs) {
        for (const s of F.stands) { const d = Math.hypot(k.x - s.x, k.z - s.z) - k.R; if (d < STAND_R + NEAR_M) hit.push(['stand', F.id, STAND_R - d]); }
        for (const W of F.ways) { let d = Infinity; for (let q = 1; q < W.length; q++) d = Math.min(d, segD(k.x, k.z, W[q - 1], W[q])); d -= k.R; if (d < WAY_HALF + NEAR_M) hit.push(['way', F.id, WAY_HALF - d]); }
      }
      const once = new Set();
      for (const [kind, id, inside] of hit) {
        const near = inside < 0 ? 1 : 0, tag = kind + id + near; if (once.has(tag)) continue; once.add(tag);
        tally[kind][near]++; const fid = Fs[0].id; byField[fid] = (byField[fid] || 0) + (near ? 0 : 1);
        console.log([near ? kind + '-near' : kind, Fs.map(F => F.id).join('|'), id, k.x.toFixed(1), k.z.toFixed(1), k.R.toFixed(2), k.up.toFixed(2), k.key, inside.toFixed(2)].join(','));
      }
    }
  }
  console.log('STRIPS ' + JSON.stringify({ cells: seen.cells, qualifying: seen.rocks, inside: { pavement: tally.pavement[0], stand: tally.stand[0], way: tally.way[0] },
    near: { pavement: tally.pavement[1], stand: tally.stand[1], way: tally.way[1] }, byField, ms: Math.round(performance.now() - t0) }));
}

// WS-341 --scatter [stride=8]: SCATTER-2 against classic over the whole island - every stride-th 32 m cell, both rings, every rock
// (no height cut): the totals, the share on rocky ground (scree 5, rock 6, shingle 11, cliff 12), the solid ones (>= 0.30 m out), per
// mix, the cells where the new throw holds MORE rocks than classic (must be 0: each draw keeps or drops one), and the planting ms
const ROCKY = new Set([5, 6, 11, 12]);
function scatter(rings) {
  const stride = +(process.argv[process.argv.indexOf('--scatter') + 1]) || 8;
  const island = worldPack().islands.find(entry => entry.id === 'jolene');
  const { x0, z0, x1, z1 } = island.files.header.json.bounds;
  const cells = [];
  for (let cz = Math.ceil(z0 / CELL); cz < Math.floor(z1 / CELL); cz += stride) for (let cx = Math.ceil(x0 / CELL); cx < Math.floor(x1 / CELL); cx += stride) cells.push([cx, cz]);
  const pass = (rockNew) => {
    for (const ring of rings) ring.set({ rockNew });
    const per = new Map(), T = { n: 0, rocky: 0, up30: 0 }, byMix = {}, ms = [];
    for (const [cx, cz] of cells) {
      let n = 0, mix = null; const t = performance.now();
      for (const ring of rings) { const m = ring.censusCell(cx, cz, (p, x, y, z, sc, yaw, burial) => {
        n++; T.n++; if (ROCKY.has(ring.censusCode(x, z))) T.rocky++; if (p.h0 * sc * (1 - burial) >= MIN_EXPOSED) T.up30++; }); if (m) mix = m; }
      if (!mix) continue;
      ms.push(performance.now() - t); per.set(cx + ',' + cz, n); byMix[mix] = (byMix[mix] || 0) + n;
    }
    ms.sort((a, b) => a - b);
    return { per, T, byMix, med: ms[ms.length >> 1] || 0, p95: ms[Math.floor(ms.length * 0.95)] || 0, cells: ms.length };
  };
  const t0 = performance.now(), A = pass(0), B = pass(1);
  for (const ring of rings) ring.set({ rockNew: 0 });
  let more = 0, worst = null; for (const [k, n] of B.per) { const a = A.per.get(k) || 0; if (n > a) { more++; if (!worst || n - a > worst[1]) worst = [k, n - a]; } }
  const byMix = {}; for (const m of new Set([...Object.keys(A.byMix), ...Object.keys(B.byMix)])) byMix[m] = [A.byMix[m] || 0, B.byMix[m] || 0, +((B.byMix[m] || 0) / Math.max(1, A.byMix[m] || 0)).toFixed(2)];
  const sh = T => +(T.rocky / Math.max(1, T.n)).toFixed(3);
  console.log('SCATTER ' + JSON.stringify({ stride, cells: A.cells, classic: Object.assign({ rockyShare: sh(A.T) }, A.T), new: Object.assign({ rockyShare: sh(B.T) }, B.T),
    ratio: +(B.T.n / Math.max(1, A.T.n)).toFixed(3), cellsMore: more, worst, ms: { classic: [+A.med.toFixed(2), +A.p95.toFixed(2)], new: [+B.med.toFixed(2), +B.p95.toFixed(2)] }, byMix, wall: Math.round(performance.now() - t0) }));
}

async function main() {
  const { page, rings, biomes } = await boot();
  if (process.argv.includes('--strips')) { try { strips(rings, page.win); } finally { page.close(); } return; }
  if (process.argv.includes('--scatter')) { try { scatter(rings); } finally { page.close(); } return; }
  try {
    console.log('Classic, amount x1, both 32 m rings, exposed height >= 0.30 m.');
    console.log('Timing includes both cold cell-grid replays and cylinder generation with rock assets already loaded.');
    console.log('Circle totals use rock centres. Cylinders use the existing TREE_HITS.lying shape.');
    for (const place of [HOME, ...findPeaks(rings, biomes)]) census(rings, place);
  } finally {
    page.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
