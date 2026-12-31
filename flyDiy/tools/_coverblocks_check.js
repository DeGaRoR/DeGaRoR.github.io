#!/usr/bin/env node
// _coverblocks_check.js - GATE COVERBLOCKS (PERF-LEAD 10 Dec 2026, with rocks & ground): THE COVER'S BLOCKS ARE REBUILT ONLY FOR PLANTS
// THAT CAN SHOW, AND THE PICTURE IS THE SAME. The user's 3080 log of 9 Dec: the `cover` slot at 18-22 ms a frame over 5 m/s below 40 m,
// more than half of it cover_ring.js's block rebuilds. On the real rings (the cover, the grass field, the dense lawn) over the fake
// WebGL2 of _fake_gl.js, the eye flown along a mown strip (x 0..24) in wild meadow, 30 frames a second on a clock of the gate's own:
//   THE TRUTH at a moment is a second set of rings planted from nothing for that eye. What the flown rings DRAW (the block meshes'
//   submitted instances and the shown batched ones - never the cells) is held to it, each plant weighed by what the fade shows of it:
//   `missing` the share of the truth not drawn, `extra` the plants drawn that the truth does not hold.
//   1. no budget: at 5, 20 and 40 m/s and on a descent through the pre-grow, nothing missing and nothing extra
//   2. a cell that leaves by distance rebuilds nothing; the blocks behind go, and their buffers with them (the memory is steady)
//   3. a standing eye settles: nothing queued, nothing dirty, no rebuild after that
//   1. ...and on the lean rung at 20 m/s
//   4. a cover cell in the making is in no block, and its birth is not stamped before it is whole
//   5. a rebuilt block lets go of its own buffers alone, never of the prototype's shared ones
//   7. plants that come late grow in, and a rebuild restarts no grow
//   6. a scar and a shed's floor reach the blocks that still hold far cells
//   8. a cell planted finer twice before its block is rebuilt: every plant drawn has its birth (rocks & ground's find, 10 Dec)
//  10. BED-TABLE (28 Dec): the game's own plants (trees_pack.js, its flowers' beds), standing - each ring's whole cells with the bed table and
//      with bedKeep per candidate (?bedtab=0), the same to the byte
//  11. PT-MEMO (28 Dec): the game's own plants, standing and after 4 s flown at 40 m/s (no budget: the same cells built in the same
//      frames) - each ring's whole cells with the point memo and without (?ptmemo=0), the same to the byte, and the memo was read
//  12. MESH-POOL (28 Dec): with the blocks' meshes pooled (the default), flown at 40 m/s and 20 m/s with no budget, what is drawn is what a
//      fresh planting shows; the pool was used, stayed under its cap, and a mesh it frees past the cap or at a replant frees its own
//      buffers alone (row 5 reads the free path itself, the pool off)
//  13. PLANT-AHEAD (WS-767, 28 Dec): the game's plants and budgets on the ledger; standing 400 pictures nose +z, then a roll at 20 m/s for
//      8 s and a settle - with the corridor planted ahead and without (OFF by default since 29 Dec, ?plantahead=1 = on; 13c pins it): the corridor planted while standing (cover, grass),
//      at the end what is drawn is what a fresh planting shows (both), the whole cells the same on the squares both hold, the roll's cells
//      waiting in reach no more with it; the standing planting ms and MB printed. 13b: standing askew then turned at the line-up - the
//      corridor follows the new nose, the old one is let go. Both on the cover and the grass field (the lawn plants no corridor and has none
//      at this stand: rows 1-12 hold it)
//  14. COVER-ROOM (30 Dec, ?coverroom=1, off by default - 14a): a take-off with no room in the picture, with the rings on the room left and
//      without - the same plants at the end, pictures cut and less planted, the nearest gap within the floor no nearer; the real clock by speed printed
//  15. GROUND-STORE (WS-909, 31 Dec, on by default since the home legs, ?groundstore=0 = the old asking - 15e): the grass rings' 1 m lattice beside paving kept for the session.
//      The game's plants standing, 11 s later flown 160 m out and back at 40 m/s (the first squares asked again past the 10 s keep) - with
//      the store and without, the same to the byte, and the store answered (15a); every kept square is what a fresh ask gives (15c); a
//      replantBox drops the squares in its box and keeps the rest (15b; COVERBLOCKS_CONTROL=nodrop keeps them: red), a new ground key
//      drops all (15d); the warm asks the paved squares round a stand into the store within its budget (15f)
//   node tools/_coverblocks_check.js --rows 4,8       those rows alone (1 is every flight; no verdict)
//   node tools/_coverblocks_check.js                  -> "GATE COVERBLOCKS: PASS|FAIL"
//   node tools/_coverblocks_check.js --ab <ring.js>   the game's budgets, real ms: the tree's ring beside another file's (no verdict)
'use strict';
const path = require('path'), fs = require('fs'), vm = require('vm');
const { boot } = require('./_fake_gl.js');
const argv = process.argv.slice(2), AB = argv.includes('--ab') ? argv[argv.indexOf('--ab') + 1] : null;
let fails = 0;
const ROWS = argv.includes('--rows') ? argv[argv.indexOf('--rows') + 1].split(',') : null, want = n => !ROWS || ROWS.includes(n);
const ok = (c, m, x) => { console.log((c ? '  ok   ' : '  FAIL ') + m + (x !== undefined ? '  (' + x + ')' : '')); if (!c) fails++; };
const DT = 1000 / 30, BIG = 1e9;

const RING = argv.includes('--ring') ? argv[argv.indexOf('--ring') + 1] : null;   // --ring <ring.js>: the gate on another file's ring (an older one must go red)
function stage(ringFile, game) {   // game: the game's own ground plants (trees_pack.js: every species, its densities and sizes, as boxes) and mixes - grassland, borders and forest by the strip
  const B = boot(), { THREE, ctx } = B, real = () => Number(process.hrtime.bigint()) / 1e6;
  // the clock: a frame's start plus the real time spent since (the budgets are real ms, the eye's speed is the gate's)
  const CK = { base: 1000, at: real(), ledger: false, slow: 1, look: null, looks: 0 };   // (slow: a machine that many times slower, for the budgets)
    // (look: no real time at all - every look at the clock in a frame is that many ms after the one before, so any machine gives the same run)
    // (ledger: the rings share the frame's planting ms, as in the page; off, none)
  ctx.performance = { now: () => CK.look !== null ? CK.base + CK.look * CK.looks++ : CK.tick ? (CK.base += CK.tick) : CK.base + (real() - CK.at) * CK.slow };   // (tick: every look at the clock is that many ms later, on any machine)
  ctx.document = ctx.document || {}; ctx.document.timeline = { get currentTime() { return CK.ledger ? CK.base : null; } };
  const frame = dt => { CK.base += dt || DT; CK.at = real(); CK.looks = 0; };
  B.load(path.join('src', 'viewer', 'trees.js'));
  const t = new THREE.Texture(); t.image = { width: 4, height: 4 };
  const mat = () => new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.3, side: THREE.DoubleSide });
  const quad = (w, h) => { const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -w, 0, 0, w, 0, h, w, 0, h, -w], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2));
    g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); g.setAttribute('aoV', new THREE.Float32BufferAttribute([1, 1, 1, 1], 1)); return g; };
  const reedG = new THREE.BufferGeometry(), pos = [], uv = [], idx = [];
  for (let c = 0; c < 12; c++) { const a = c / 12 * 2 * Math.PI, x = Math.cos(a) * 60, z = Math.sin(a) * 60, b = pos.length / 3, w = 8 + c;
    pos.push(x - w, 0, z, x + w, 0, z, x + w, 100, z, x - w, 100, z); uv.push(0, 1, 1, 1, 1, 0, 0, 0); idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  reedG.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); reedG.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); reedG.setIndex(idx); reedG.computeVertexNormals();
  reedG.setAttribute('aoV', new THREE.Float32BufferAttribute(new Array(pos.length / 3).fill(0.6), 1));
  const boxG = h => { const g = new THREE.BoxGeometry(1, h, 1); g.translate(0, h / 2, 0); return g; };
  const C = { reed: { name: 'grass_reed', kind: 'cover', place: { size: 0.01, lift: 0.29 } }, plates: { name: 'grass_plates', kind: 'cover', place: { size: 1, lift: 0.382 } },
    rocks: { name: 'rocksA', kind: 'rock', place: { size: 1, sizeVar: 0.3 } }, tuft: { name: 'flower_t', kind: 'cover', place: { density: 0.4, size: 0.3 } } };
  const PK = game ? require('../src/viewer/trees_pack.js') : null, gcol = PK ? PK.collections.filter(c => /cover|shrub|rock|debris/.test(c.kind || '')) : null;
  ctx.TREE_PACK = { collections: PK ? gcol : Object.values(C) };
  const models = [['reed1', C.reed, 100, reedG, mat()]].concat([0.87, 0.87, 0.87, 0.53, 0.55, 0.51].map((h, i) => ['plate' + i, C.plates, h, quad(1.12, h), mat()]),
    [['rock1', C.rocks, 1.2, boxG(1.2), mat()], ['rock2', C.rocks, 0.9, boxG(0.9), mat()], ['tuft1', C.tuft, 0.4, boxG(0.4), mat()]]);
  if (PK) { THREE.TextureLoader.prototype.load = function (u, cb) { const q = new THREE.Texture(); q.image = { width: 4, height: 4 }; if (cb) cb(q); return q; };   // (the flowers' pictures: blank, the planting does not read them)
    models.length = 0; for (const c of gcol) for (const [i, q] of (c.subjects || []).entries()) { const b = q.bb || [-0.5, 0, -0.5, 0.5, q.h || 1, 0.5], h = q.h || b[4] - b[1], g = new THREE.BoxGeometry(b[3] - b[0], h, b[5] - b[2]); g.translate((b[0] + b[3]) / 2, h / 2, (b[2] + b[5]) / 2);
    models.push([c.name + '#' + i, c, h, c.name === 'grass_reed' ? reedG : g, mat(), b]); } }
  const treeList = () => PK ? models.map(([key, col, h, , , bb]) => ({ key, col, sub: { bb, h } })) : models.map(([key, col, h]) => ({ key, col, sub: { bb: key === 'reed1' ? [-70, 0, -70, 70, 100, 70] : [-0.5, 0, -1, 0.5, h, 1], h } }));
  const treeBuild = (T, key) => { const m = models.find(q => q[0] === key); return { parts: [{ geo: m[3], mat: m[4] }] }; };
  const MIX = { grassland: { species: { grass_reed: { proportion: 1, density: 0.48 }, rocksA: { proportion: 1 }, flower_t: { density: 0.25 } }, forest: { cover: 1, rocks: 60, debris: 0, under: 0, reach: 220 } } };
  const mixAt = PK ? (x, z) => { const d = Math.abs(x - 12) + 18 * Math.sin(z / 47); return d < 70 ? 'grassland' : d < 90 ? 'borders' : 'conifer'; } : () => 'grassland';
  const BIO = { mixAt, mixOf: k => (PK ? PK.biomes.mixes[k] : MIX[k]) || null, knobs: () => ({}) }; BIO.edgeOn = false;
  const coverAt = (x, z) => x >= 0 && x <= 24 ? { kill: 0, cut: x <= 20 ? 1 : (24 - x) / 4, tall: 0, surf: 0 } : null;
  const size = new Map();   // the size fade's reference, as each ring hands it to the shader (by its own fade set)
  { const L = ctx.TREE_LEAF, f = L.fadeSize; L.fadeSize = function (k, ref, set, max) { size.set(set, { k, ref, max: max === undefined ? 1 : max }); return f.apply(this, arguments); }; }
  // (the builtins handed in as locals: in a vm context every global `Math` goes through the sandbox, 37 x a browser's - measured 10 Dec,
  // the first --ab read 40 ms of planting a frame where the game has 6, and the budgets and the ledger with it)
  { const f = ringFile || RING || path.join(__dirname, '..', 'src', 'viewer', 'cover_ring.js'), G = 'Math, Map, Set, Array, Object, Number, Float32Array, Uint32Array, Uint8Array, Int32Array, isFinite';
    vm.runInContext('var COVER_RING = (function (' + G + ') {' + fs.readFileSync(f, 'utf8').replace(/^'use strict';/m, '') + '\nreturn COVER_RING; })(' + G + ');', ctx, { filename: f }); }
  const K = ctx.COVER_RING, GRASS = [0.119, 0.1528, 0.0305];
  const D = { on: true, off: false, dens: 300, cutH: 0.10, reach: 20, near: 6, cell: 4, block: 8, lean: 1 };   // gfx_settings LAWN_LADDER.D
  const floor = { box: null };
  function set(free, gamer, rung) {   // (gamer: no lawn, the plants grow - the game on its gamer preset)   // the three rings round one eye; free: no budget
    const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.5, 5000), scene = new THREE.Scene(), world = { terrainH: () => 0, waterH: () => -10, island: null }, R = {};
    const base = { scene, world, camera, treeBuild, treeList, LEAF: ctx.TREE_LEAF, BIO, GF: null, biomeAt: mixAt, codeAt: () => 2, okAt: () => true, coverAt, groundMeanAt: () => GRASS.slice(),
      floorAt: (x, z) => !!floor.box && x > floor.box[0] && x < floor.box[2] && z > floor.box[1] && z < floor.box[3], groundSig: () => floor.sig || '' };   // (sig: row 15's ground key)
    R.cover = K.make(THREE, Object.assign({}, base, { owned: n => n === 'grass_reed' || n === 'grass_plates' || (PK && K.FIELD_SPECIES && K.FIELD_SPECIES.includes(n)) }));
    R.grass = K.make(THREE, Object.assign({}, base, { layer: 'grass', lawnOn: () => !gamer, lawnTall: () => 0 }));
    R.lawn = K.make(THREE, Object.assign({}, base, { layer: 'lawn' }));
    const open = free ? { budgetMs: BIG, preBudgetMs: BIG, blockBudget: BIG, maxCells: 1e5 } : {};
    const g0 = gamer ? {} : { grow: 0 };
    const DN = K.DENSITY[rung || 'full'];
    R.cover.set(Object.assign({}, DN.ring, g0, open));
    R.grass.set(Object.assign({}, DN.field, { on: true, green: 0 }, g0, open));
    R.lawn.set(Object.assign({}, D, { grow: 0 }, gamer ? { off: true } : {}, open));
    const eye = (x, y, z) => camera.position.set(x, y, z);
    return { R, eye, camera, scene, update: () => { for (const n of ['cover', 'grass', 'lawn']) R[n].update(); } };
  }
  return { THREE, ctx, set, frame, size, K, CK, floor };
}

// what a ring draws at its eye: position -> what the fade shows of it (0..1], the shader's own law (trees.js FADE_VS)
function drawn(T, W, name) {
  const { THREE } = T, ring = W.R[name], S = ring.get(), out = new Map(), e = W.camera.position, agl = e.y;
  const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const aglK = 1 - sm(S.aglFull, S.aglOff, agl), band = 0.25, Z = ring.field ? T.size.get(ring.fadeSet()) : null;
  const M = new THREE.Matrix4(), V4 = new THREE.Vector4();
  const put = (x, y, z, s, rand) => { const ratio = Z && Z.k > 0 ? Math.max(0.05, 1 + (Math.min(Z.max, Math.max(0.05, s / Z.ref)) - 1) * Z.k) : 1;
    const d = Math.hypot(x - e.x, y - e.y, z - e.z) / ratio, t = Math.max(0, Math.min(1, (d - S.near) / Math.max(1, S.reach - S.near)));
    const g = Math.max(0, Math.min(1, (Math.pow(1 - t, 1 + 2 * S.taper) * aglK * (1 + band) - rand) / band));
    if (g > 0) out.set(Math.round(x * 1000) + ',' + Math.round(z * 1000), g); };
  if (!ring.root.visible) return out;
  ring.root.traverse(o => {
    if (o.isInstancedMesh) { if (!o.visible || !o.parent || !o.parent.visible) return;
      const a = o.instanceMatrix.array, r = o.geometry.attributes.aRand.array;
      for (let i = 0; i < o.count; i++) { const j = i * 16; put(a[j + 12], a[j + 13], a[j + 14], Math.hypot(a[j], a[j + 1], a[j + 2]), r[i]); } }
    else if (o.isBatchedMesh && o.visible) for (let id = 0; id < o.maxInstanceCount; id++) { try { if (!o.getVisibleAt(id)) continue; } catch (x) { continue; }
      o.getMatrixAt(id, M); o.getColorAt(id, V4); const m = M.elements; put(m[12], m[13], m[14], Math.hypot(m[0], m[1], m[2]), V4.w); } });
  return out;
}
function against(a, b) {   // a: drawn, b: the truth
  let miss = 0, tot = 0, extra = 0, worst = 0; for (const [k, g] of b) { tot += g; if (!a.has(k)) { miss += g; if (g > worst) worst = g; } } for (const k of a.keys()) if (!b.has(k)) extra++;
  return { miss, tot, extra, worst };
}
const NAMES = ['cover', 'grass', 'lawn'];
function mem(W) { let bytes = 0, meshes = 0; for (const n of NAMES) W.R[n].root.traverse(o => { if (o.isInstancedMesh) { meshes++; for (const a of [o.instanceMatrix, o.instanceColor, o.geometry.attributes.aRand, o.geometry.attributes.aBorn]) if (a) bytes += a.array.byteLength; } }); return { MB: bytes / 1048576, meshes }; }

// one flight: the eye from z0 at v m/s for `secs`, at height y(t); every `every` frames held to the truth
function flight(T, o) {
  const W = T.set(o.free, false, o.rung), TR = T.set(true, false, o.rung), N = Math.round(o.secs * 30), res = {}; for (const n of NAMES) res[n] = { miss: 0, tot: 0, extra: 0, worst: 0, ms: 0, plant: 0, block: 0, rebuilt: 0, p: [] };
  const at = f => [10 + 2 * Math.sin(f / 40), o.y(f / 30), o.v * f / 30];
  // settled at the start, whatever the budget
  W.eye(...at(0)); for (let i = 0; i < (o.free ? 3 : 900); i++) { T.frame(); W.update(); if (i > 2 && NAMES.every(n => { const s = W.R[n].stat(); return !s.queued && !s.dirty && !s.tierUp && !s.pending; })) break; }
  const mems = [];
  for (let f = 1; f <= N; f++) {
    T.frame(); T.CK.ledger = !o.free; W.eye(...at(f)); let all = 0;
    for (const n of NAMES) { const t0 = process.hrtime.bigint(); W.R[n].update(); const ms = Number(process.hrtime.bigint() - t0) / 1e6, s = W.R[n].stat(), r = res[n]; r.ms += ms; all += ms; r.plant += s.plantMs || 0; r.block += s.blockMs || 0; r.rebuilt += s.blockN || 0; }
    (res.slot || (res.slot = [])).push(all);
    T.CK.ledger = false;
    if (f % o.every === 0) { TR.eye(...at(f)); for (const n of NAMES) { TR.R[n].replant(); } TR.update(); TR.update();
      for (const n of NAMES) { const q = against(drawn(T, W, n), drawn(T, TR, n)), r = res[n]; r.miss += q.miss; r.tot += q.tot; r.extra += q.extra; r.worst = Math.max(r.worst, q.worst); }
      mems.push(mem(W)); }
  }
  res.mem = mems; res.N = N; res.W = W; return res;
}
// THE POPS (A0 10 Dec, the user at take-off speed: "the patches just appear, without growing"): every frame each plant's drawn size (the
// fade x its grow, 0..1 of itself) beside the frame before, BOTH SEEN FROM THE FRAME BEFORE'S EYE: the fade moves with the eye (at 35 m/s
// and 18 frames a second by up to ~0.39 a frame, at 50 by 0.55), which is no pop. A plant that gains over POP of itself in ONE frame appears
// instead of growing (the grow alone gives dt / 0.8 s a frame). Read for the instanced plants (the field and the cover's tufts), with
// the age (birth to first draw), the eye's distance, and whether the cell was there before (a finer tier's added plants) or is new.
const POP = 0.35;
const pc = (a, b) => b > 0 ? (100 * a / b).toFixed(2) + ' %' : '0 of 0';
function pops(T, o) {
  if (o.look) T.CK.look = o.look; const W = T.set(false, true), TR = T.set(true, true); if (o.rule) W.R.grass.set(o.rule);
  const N = Math.round(o.secs * 1000 / o.dt), L = T.ctx.TREE_LEAF, NM = ['cover', 'grass'], res = {}, at = f => [10 + 2 * Math.sin(f / 40), 2.5, o.v * f * o.dt / 1000];
  W.eye(...at(0)); for (let i = 0; i < 1500; i++) { T.frame(o.dt); W.update(); if (i > 40 && NM.every(n => { const s = W.R[n].stat(); return !s.queued && !s.dirty && !s.tierUp && !s.pending && !s.growing; })) break; }
  const pe = { x: 0, y: 0, z: 0 }, mark = () => { const e = W.camera.position; pe.x = e.x; pe.y = e.y; pe.z = e.z; }; mark();   // (pe: the frame before's eye)
  const look = n => { const ring = W.R[n], S = ring.get(), e = W.camera.position, out = new Map(), Z = ring.field ? T.size.get(ring.fadeSet()) : null, [now, band, secs] = L.grow(null, null, null);
    const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, aglK = 1 - sm(S.aglFull, S.aglOff, e.y);
    ring.root.traverse(m => { if (!m.isInstancedMesh || !m.visible || !m.parent || !m.parent.visible) return; const a = m.instanceMatrix.array, r = m.geometry.attributes.aRand.array, B = m.geometry.attributes.aBorn.array;
      for (let i = 0; i < m.count; i++) { const j = i * 16, x = a[j + 12], z = a[j + 14], s = Math.hypot(a[j], a[j + 1], a[j + 2]), ratio = Z && Z.k > 0 ? Math.max(0.05, 1 + (Math.min(Z.max, Math.max(0.05, s / Z.ref)) - 1) * Z.k) : 1, d0 = Math.hypot(x - e.x, a[j + 13] - e.y, z - e.z);
        const gr = Math.max(0, Math.min(1, (now - B[i]) / Math.max(1e-3, secs))), fade = d => { const t = Math.max(0, Math.min(1, (d / ratio - S.near) / Math.max(1, S.reach - S.near))); return Math.max(0, Math.min(1, (Math.pow(1 - t, 1 + 2 * S.taper) * aglK * (1 + band) - r[i]) / band)); };
        const g = fade(d0) * gr, f1 = fade(Math.hypot(x - pe.x, a[j + 13] - pe.y, z - pe.z));
        out.set(Math.round(x * 1000) * 1e7 + Math.round(z * 1000), [g, d0, now - B[i], f1 * gr, f1]); } }); return out; };
  const cellOf = (n, k) => { const C = W.R[n].get().cell, x = Math.round(k / 1e7) / 1000, z = (k - Math.round(k / 1e7) * 1e7) / 1000; return Math.floor(x / C) + ',' + Math.floor(z / C); };
  for (const n of NM) res[n] = { prev: look(n), seen: new Set(), came: 0, late: 0, pop: 0, fell: 0, added: 0, frames: 0, worst: 0, d: [], age: [], jump: [] };
  for (const n of NM) for (const k of res[n].prev.keys()) res[n].seen.add(cellOf(n, k));
  T.CK.slow = o.slow || 1; const slot = []; res.mb = 0; for (const n of NM) { res[n].miss = 0; res[n].tot = 0; res[n].plant = 0; res[n].block = 0; res[n].n = 0; }
  for (let f = 1; f <= N; f++) { T.frame(o.dt); T.CK.ledger = true; W.eye(...at(f)); const t0 = process.hrtime.bigint(); W.update(); slot.push(Number(process.hrtime.bigint() - t0) / 1e6); T.CK.ledger = false;
    for (const n of NM) { const s = W.R[n].stat(); res[n].plant += s.plantMs || 0; res[n].block += s.blockMs || 0; res[n].n = Math.max(res[n].n, s.instances || 0); }
    for (const n of NM) { const r = res[n], now = look(n); let p = 0; const fresh = new Set();
      for (const [k, v] of now) { const was = r.prev.get(k), g0 = was ? was[0] : 0; if (!was && v[0] > 0) r.came++; if (!was && v[4] > POP) r.late++; if (v[3] - g0 > POP) { p++; r.d.push(v[1]); r.age.push(v[2]); r.jump.push(v[3] - g0); if (r.seen.has(cellOf(n, k))) r.added++; } if (!was) fresh.add(k); }
      // a plant ahead of the eye that shrinks at once: a grow started again (or a plant lost) by a rebuild
      for (const [k, v] of r.prev) if (v[0] > POP && (k - Math.round(k / 1e7) * 1e7) / 1000 > W.camera.position.z + 5) { const q = now.get(k); if (!q || v[0] - q[3] > POP) r.fell++; }
      for (const k of fresh) r.seen.add(cellOf(n, k)); r.pop += p; if (p > 50) r.frames++; if (p > r.worst) r.worst = p; r.prev = now; }
    mark();
    // (after the look: the truth's rings share the grow's clock, and their planting moves it on by seconds)
    if (f % Math.round(1000 / o.dt) === 0) { res.mb = Math.max(res.mb, mem(W).MB); T.CK.slow = 1; if (o.look) T.CK.look = 0; TR.eye(...at(f)); for (const n of NM) TR.R[n].replant(); TR.update(); TR.update(); for (const n of NM) { const q = against(drawn(T, W, n), drawn(T, TR, n)); res[n].miss += q.miss; res[n].tot += q.tot; } T.CK.slow = o.slow || 1; if (o.look) T.CK.look = o.look; } }
  T.CK.slow = 1; res.N = N; res.slot = slot; return res;
}
const md = (a, p) => { if (!a.length) return '-'; const s = Float64Array.from(a).sort(); return s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(1); };
// --circuit [<ring.js> ...]: the memory over a whole flight on the game's budgets and the game's own plants - the roll (0 to 30 m/s), the climb to 240 m
// (through every height cut), the cross-wind leg, the downwind, the base, the final and the roll-out. --lawn: with the dense lawn (no verdict)
const CIRCUIT = (() => { const L = [[0, 10, 2.5, 0], [15, 10, 2.5, 225], [75, 10, 240, 2400], [105, 1210, 240, 2400], [195, 1210, 240, -1400], [225, 10, 180, -1400], [270, 10, 3, 120], [290, 10, 2.5, 420], [300, 10, 2.5, 460], [310, 10, 2.5, 460]];
  return t => { if (t < 15) return [10, 2.5, t * t]; let i = 1; while (i < L.length - 1 && t > L[i][0]) i++; const a = L[i - 1], b = L[i], k = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0]))); return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k]; }; })();
if (argv.includes('--circuit')) {
  const files = argv.slice(argv.indexOf('--circuit') + 1).filter(q => q.includes('.js') || q === 'tree'), lawn = argv.includes('--lawn');
  for (const arm of files.length ? files : ['tree']) { const T = stage(arm === 'tree' ? null : arm, true), W = T.set(false, !lawn), P = {}; let top = 0, topT = 0, cpu = 0, left = 0; const slot = [];
    const cellMB = () => { let n = 0; for (const q of NAMES) n += W.R[q].stat().instances || 0; return n * 80 / 1048576; };   // (a cell's own record: 16 + 3 + 1 floats a plant, kept in memory beside the blocks')
    W.eye(...CIRCUIT(0)); for (let i = 0; i < 900; i++) { T.frame(); W.update(); } const m0 = mem(W).MB, c0 = cellMB();
    for (let f = 1; f <= 310 * 30; f++) { T.frame(); T.CK.ledger = true; W.eye(...CIRCUIT(f / 30)); const t0 = process.hrtime.bigint(); W.update(); slot.push(Number(process.hrtime.bigint() - t0) / 1e6); T.CK.ledger = false;
      if (f % 15 === 0) { const m = mem(W).MB, c = cellMB(); if (m > top) { top = m; topT = f / 30; } if (c > cpu) cpu = c; if (f % 750 === 0) P[f / 30] = m.toFixed(0); } }
    left = mem(W).MB; console.log('== ' + path.basename(arm) + (lawn ? ' + lawn' : '') + ': the blocks ' + m0.toFixed(0) + ' MB standing, the most ' + top.toFixed(0) + ' at ' + topT.toFixed(0) + ' s, ' + left.toFixed(0) + ' at the end | the cells ' + c0.toFixed(0) + ' MB, the most ' + cpu.toFixed(0) + ' | slot ms p95 ' + md(slot, 0.95) + ' | every 25 s ' + Object.entries(P).map(q => q[0] + ':' + q[1]).join(' ')); }
  process.exit(0);
}
if (argv.includes('--pops')) {   // --pops [<ring.js> ...]: the table, at the game's budgets, gamer (no lawn), 30 and 18 frames a second (no verdict)
  // <ring.js>@15:30 = that ring with the speed rule, fast 15 m/s, fastD 30 m; --game: the game's own plants; --at 25,35: those speeds
  const SP = argv.includes('--at') ? argv[argv.indexOf('--at') + 1].split(',').map(Number) : [5, 15, 25, 35, 50], GM = argv.includes('--game');
  const files = argv.slice(argv.indexOf('--pops') + 1).filter(a => a.includes('.js') || a === 'tree'); for (const arm of files.length ? files : ['tree']) { const [f0, r0] = arm.split('@'), file = f0 === 'tree' ? null : f0, rule = r0 ? { fast: +r0.split(':')[0], fastD: +r0.split(':')[1] } : null; console.log('== ' + path.basename(arm) + (GM ? ' (game plants)' : ''));
    for (const [dt, slow] of [[DT, 1], [55, 2]]) for (const v of SP) { const r = pops(stage(file, GM), { v, dt, slow, secs: 8, rule });
      console.log(String(v).padStart(3) + ' m/s ' + Math.round(1000 / dt) + ' fps x' + slow + ' | slot ms median ' + md(r.slot, 0.5) + ' p95 ' + md(r.slot, 0.95) + ' | most MB ' + r.mb.toFixed(0) + ' | ' + ['cover', 'grass'].map(n => { const q = r[n]; return n + ': plant ' + (q.plant / r.N / slow).toFixed(2) + ' blocks ' + (q.block / r.N / slow).toFixed(2) + ' ms, missing ' + pc(q.miss, q.tot) + ', most plants ' + q.n + '; came ' + q.came + ', late ' + q.late + ', FELL ' + q.fell + ', POPPED ' + q.pop + ' (' + q.added + ' added to a cell already there) in ' + q.frames + ' of ' + r.N + ' frames, the most ' + q.worst + '; at ' + md(q.d, 0.05) + ' / ' + md(q.d, 0.5) + ' m, age ' + md(q.age, 0.05) + ' / ' + md(q.age, 0.5) + ' / ' + md(q.age, 0.95) + ' s, jump ' + md(q.jump, 0.5); }).join(' | ')); } }
  process.exit(0);
}
const PATHS = [['5 m/s', { v: 5, secs: 12, y: () => 2.5 }], ['20 m/s', { v: 20, secs: 12, y: () => 2.5 }], ['40 m/s', { v: 40, secs: 12, y: () => 3 }], ['descent', { v: 35, secs: 24, y: t => Math.max(3, 270 - 12.5 * t) }]];

if (AB) {
  for (const [label, file] of [['before (' + path.basename(AB) + ')', AB], ['after (the tree)', null]]) {
    console.log('== ' + label);
    for (const [nm, p] of PATHS) { const T = stage(file), r = flight(T, Object.assign({ free: false, every: 15 }, p)), s = [...r.slot].sort((a, b) => a - b), q = k => s[Math.min(s.length - 1, Math.floor(k * s.length))].toFixed(1);
      console.log(nm.padEnd(8) + ' slot ms median ' + q(0.5) + ' p95 ' + q(0.95) + ' max ' + q(1) + ' | memory ' + r.mem[0].MB.toFixed(0) + ' -> ' + r.mem[r.mem.length - 1].MB.toFixed(0) + ' MB, most ' + Math.max(...r.mem.map(m => m.MB)).toFixed(0));
      for (const n of NAMES) { const x = r[n]; console.log('   ' + n.padEnd(6) + ' ms/frame ' + (x.ms / r.N).toFixed(2) + ' (plant ' + (x.plant / r.N).toFixed(2) + ', blocks ' + (x.block / r.N).toFixed(2) + '), rebuilds/frame ' + (x.rebuilt / r.N).toFixed(2) + ' | missing ' + pc(x.miss, x.tot) + ' (the most shown ' + x.worst.toFixed(2) + '), extra ' + x.extra); } }
  }
  process.exit(0);
}

console.log('GATE COVERBLOCKS');
if (want('1')) for (const [nm, p] of PATHS.concat([['20 m/s on lean', { v: 20, secs: 8, y: () => 2.5, rung: 'lean' }]])) {
  const T = stage(), r = flight(T, Object.assign({ free: true, every: 29 }, p));
  for (const n of NAMES) { const x = r[n]; ok(x.tot > 0 && x.miss === 0 && x.extra === 0, '1 ' + nm + ', ' + n + ': what is drawn is what a fresh planting shows', 'shown ' + x.tot.toFixed(0) + ', missing ' + x.miss.toFixed(2) + ', extra ' + x.extra); }
  if (nm === '40 m/s') { const h = r.mem.slice(2), lo = Math.min(...h.map(m => m.MB)), hi = Math.max(...h.map(m => m.MB)); ok(hi < 1.6 * lo, '2 the memory is steady over ' + p.v * p.secs + ' m', lo.toFixed(1) + '..' + hi.toFixed(1) + ' MB');
    let back = 0; const e = r.W.camera.position; for (const n of NAMES) { const S = r.W.R[n].get(), far = S.reach * 1.5 + S.cell * 12; r.W.R[n].root.traverse(o => { if (o.isInstancedMesh && e.distanceTo(o.boundingSphere.center) - o.boundingSphere.radius > far) back++; }); } ok(back === 0, '2 no block left behind', back); }
}
if (want('2')) {
  // 2. ...and on the game's budgets too (10 Dec: the emptied blocks, the farthest, waited behind the near ones for ever: 88 -> 328 MB in 12 s)
  const r = flight(stage(), { free: false, every: 30, v: 40, secs: 12, y: () => 3 }), m = r.mem.map(x => x.MB), hi = Math.max(...m.slice(2));
  ok(hi < 1.6 * m[0], '2 the memory is steady on the budgets of the game at 40 m/s', m[0].toFixed(0) + ' MB at first, at most ' + hi.toFixed(0));
}
if (want('2')) {
  // 2. a cell leaving by distance: settled ground, then no cell planted any more (maxCells 0) while the eye goes on 160 m - what is left to
  // happen is cells leaving. Read by the instances WRITTEN (stat().merged: a block that empties goes, and writes none), leaving out the
  // frames where a waiting cell came due (3's and 1's business)
  const T = stage(), W = T.set(true); W.eye(10, 2.5, 0); for (let i = 0; i < 4; i++) { T.frame(); W.update(); }
  const S = W.R.cover.get(), st0 = Object.assign({}, W.R.cover.stat()); let drops = 0, gone = 0, wrote = 0; W.R.cover.set({ maxCells: 0 });
  for (let i = 1; i <= 320; i++) { const q = Object.assign({}, W.R.cover.stat()); T.frame(); W.eye(10, 2.5, i * 0.5); W.R.cover.update(); const s = W.R.cover.stat(); if (s.built === q.built && s.waiting === q.waiting && s.live < q.live) { drops++; gone += q.live - s.live; wrote += (s.merged || 0) - (q.merged || 0); } }
  ok(drops > 10 && wrote === 0, '2 frames where cells only leave write no instance', drops + ' frames, ' + gone + ' cells gone, ' + wrote + ' instances written; reach ' + S.reach + ', cells ' + st0.live);
  W.R.cover.set({ maxCells: 1e5 });
  // 3. standing
  for (let i = 0; i < 30; i++) { T.frame(); W.update(); }
  const a = NAMES.map(n => W.R[n].stat()); for (let i = 0; i < 30; i++) { T.frame(); W.update(); } const b = NAMES.map(n => W.R[n].stat());
  ok(a.every((s, i) => !s.queued && !s.dirty && b[i].rebuilt === s.rebuilt && b[i].built === s.built), '3 a standing eye settles: nothing queued or dirty, no rebuild', b.map(s => s.queued + '/' + s.dirty + '/' + s.waiting).join(' '));
}
if (want('4')) {
  // 4. the cover's cell over frames (the clock ticks 1 ms a look, the budget is 1.5: one step of one cell a frame, on any machine)
  const T = stage(), W = T.set(true); W.R.cover.set({ budgetMs: 1.5, grow: 0.8 }); W.eye(10, 2.5, 0); T.CK.tick = 1;
  let bad = 0, seen = 0, most = 0; for (let i = 0; i < 400; i++) { T.frame(); W.R.cover.update(); const s = W.R.cover.stat(); if (s.pending != null) seen++; let n = 0;
    W.R.cover.root.traverse(o => { if (o.isInstancedMesh) { const B = o.geometry.attributes.aBorn.array; n += o.userData.n; for (let k = 0; k < o.userData.n; k++) if (!(B[k] > 0)) bad++; } }); most = Math.max(most, n); }
  ok(seen > 50 && most > 100 && bad === 0, '4 a cell in the making is in no block; every plant drawn has its birth', seen + ' frames mid-cell, up to ' + most + ' plants drawn, ' + bad + ' without');
}
if (want('5')) {
  // 5. the shared buffers (the free path itself: MESH-POOL off - row 12 reads the pool)
  const T = stage(); T.K.MESHPOOL.off = true; const W = T.set(true); W.eye(10, 2.5, 0); for (let i = 0; i < 3; i++) { T.frame(); W.update(); }
  let gone = 0, shared = 0; const hook = () => { for (const n of NAMES) W.R[n].root.traverse(o => { if (o.isInstancedMesh && !o.userData.hooked) { o.userData.hooked = true; o.geometry.addEventListener('dispose', ev => { gone++; const g = ev.target; if (g.index || Object.keys(g.attributes).some(k => k !== 'aRand' && k !== 'aBorn')) shared++; }); } }); };
  for (let i = 1; i < 200; i++) { hook(); T.frame(); W.eye(10, 2.5, i * 0.7); W.update(); }
  ok(gone > 0 && shared === 0, '5 a block let go frees its own buffers alone', gone + ' wrappers, ' + shared + ' with the prototype\'s');
}
if (want('6')) {
  // 6. a shed stood on ground whose cells have left the ring but not their block
  const T = stage(), W = T.set(true), TR = T.set(true); W.eye(10, 2.5, 0); for (let i = 0; i < 3; i++) { T.frame(); W.update(); }
  for (let i = 1; i <= 90; i++) { T.frame(); W.eye(10, 2.5, i); W.update(); }
  T.floor.box = [-40, -60, 40, 40]; for (const n of NAMES) W.R[n].replantBox(...T.floor.box);
  for (let i = 0; i < 3; i++) { T.frame(); W.update(); }
  let inside = 0; for (const n of ['grass', 'lawn']) W.R[n].root.traverse(o => { if (o.isInstancedMesh) { const a = o.instanceMatrix.array; for (let k = 0; k < o.userData.n; k++) { const x = a[k * 16 + 12], z = a[k * 16 + 14]; if (x > -40 && x < 40 && z > -60 && z < 40) inside++; } } });
  ok(inside === 0, '6 a shed\'s floor: no block keeps a far cell\'s grass under it', inside);
  W.eye(10, 2.5, 60); for (let i = 0; i < 4; i++) { T.frame(); W.update(); } TR.eye(10, 2.5, 60); for (let i = 0; i < 4; i++) TR.update();
  for (const n of NAMES) { const q = against(drawn(T, W, n), drawn(T, TR, n)); ok(q.miss === 0 && q.extra === 0, '6 ...and back there, ' + n + ' is a fresh planting\'s', 'missing ' + q.miss.toFixed(2) + ', extra ' + q.extra); }
}
if (want('7')) {
  // 7. late plants grow (the user at take-off speed, 10 Dec): 25 m/s at 18 frames a second on a machine half as fast, where the planting runs
  // late (late: the fade already showed the plant's place over POP when it came; a run with none proves nothing)
  const r = pops(stage(), { v: 25, dt: 55, slow: 2, secs: 8 });
  // (20 Dec: 'the planting does run late here' is asked of the run below. On the user's grass - no thinning, half the tufts beyond 45 m - this one
  // had 71 late plants or 436 as the machine pleased, the grass before it 104388: it no longer tests that. Its other rows stay)
  for (const n of ['cover', 'grass']) { const q = r[n]; ok(q.n > 1000 && q.pop <= 20, '7 25 m/s, late: no plant of the ' + n + ' appears whole', q.pop + ' popped, the most in a frame ' + q.worst); ok(q.fell <= 20, '7 ...and a rebuilt block starts no grow again (' + n + ')', q.fell + ' shrank'); }
  // THE SAME FLIGHT ON A SIMULATED CLOCK (20 Dec; A0: the slowness simulated in the gate, the limits as they were): every look at the clock costs
  // 0.5 ms, so the planting runs late the same way on every machine. Not slower still: at 1 ms the finer tiers are never planted in flight, and the
  // fault this guards (the added plants standing whole at once) has no place to show. Found: 58898 late, 3 whole; with the old fault 58901 whole
  const s = pops(stage(), { v: 25, dt: 55, look: 0.5, secs: 8 });
  ok(s.grass.late > 100, '7 25 m/s, a simulated slow machine: the field\'s planting does run late here', s.grass.late + ' plants');
  for (const n of ['cover', 'grass']) { const q = s[n]; ok(q.n > 1000 && q.pop <= 20, '7 25 m/s, a simulated slow machine: no plant of the ' + n + ' appears whole', q.pop + ' popped, the most in a frame ' + q.worst); ok(q.fell <= 20, '7 ...and there too a rebuilt block starts no grow again (' + n + ')', q.fell + ' shrank'); }
}
if (want('8')) {
  // 8. the field, sparse (3 tufts: a finer tier often adds nothing), its blocks held while the eye comes 60 m closer in 2 m steps: the cells are planted
  // finer several times over, then the blocks are rebuilt. The control: the ring with the first swap's mark forgotten must draw plants with no birth
  const births = file => { const T = stage(file), W = T.set(true, true), G = W.R.grass; G.set({ tufts: 3 }); W.eye(10, 2.5, 0); for (let i = 0; i < 40; i++) { T.frame(); G.update(); }
    const up0 = G.stat().built; G.set({ blockBudget: 0 }); for (let i = 1; i <= 30; i++) { T.frame(); W.eye(10, 2.5, i * 2); G.update(); } const swaps = G.stat().built - up0; G.set({ blockBudget: BIG }); for (let i = 0; i < 3; i++) { T.frame(); G.update(); }
    let n = 0, none = 0; G.root.traverse(o => { if (o.isInstancedMesh) { const B = o.geometry.attributes.aBorn.array; for (let k = 0; k < o.userData.n; k++) { n++; if (B[k] !== B[k]) none++; } } }); return { n, none, swaps }; };
  const src = path.join(__dirname, '..', 'src', 'viewer', 'cover_ring.js'), t = fs.readFileSync(src, 'utf8'), cut = t.replace('cell.added = added || !!was.added;', 'cell.added = added;'), f = path.join(require('os').tmpdir(), 'coverblocks_control_' + process.pid + '.js');
  const a = births(); ok(a.n > 100 && a.none === 0, '8 planted finer again and again before the rebuild: every plant drawn has its birth', a.n + ' drawn, ' + a.none + ' without, ' + a.swaps + ' cells planted meanwhile');
  fs.writeFileSync(f, cut); let b; try { b = births(f); } finally { fs.unlinkSync(f); } ok(cut !== t && b.none > 0, '8 the control: the first swap forgotten, and plants are drawn with no birth', b.none + ' of ' + b.n);
}
if (ROWS) { console.log('rows ' + ROWS.join() + ' alone: ' + fails + ' failed'); process.exit(fails ? 1 : 0); }
if (want('10')) {
  console.log('10. BED-TABLE: the flowers from the cell\'s table are bedKeep\'s, to the byte');
  const hashes = tab => { const T = stage(null, true); T.K.BEDTAB.on = tab; const W = T.set(true, true); W.eye(10, 2.5, 0); for (let i = 0; i < 6; i++) { T.frame(); W.update(); } return ['cover', 'grass'].map(n => W.R[n].hash()); };
  const h0 = hashes(false), h1 = hashes(true);
  ['cover', 'grass'].forEach((n, i) => ok(h1[i].cells > 0 && h0[i].hash === h1[i].hash && h0[i].cells === h1[i].cells, n + ': the game\'s plants standing, bedtab off and on, the same', h0[i].cells + ' cells ' + h0[i].hash + ' / ' + h1[i].cells + ' ' + h1[i].hash));
}
if (want('11')) {
  console.log('11. PT-MEMO: the sub-grid\'s reads through the point memo give the same plants, to the byte');
  const run = (memo, fly) => { const T = stage(null, true); T.K.PTM.on = memo; let W;
    if (fly) W = flight(T, { free: true, every: 1e9, v: 40, secs: 4, y: () => 3 }).W; else { W = T.set(true, true); W.eye(10, 2.5, 0); for (let i = 0; i < 6; i++) { T.frame(); W.update(); } }
    return { h: ['cover', 'grass'].map(n => W.R[n].hash()), hits: T.K.PTM.hits }; };
  for (const fly of [false, true]) { const a = run(false, fly), b = run(true, fly);
    ['cover', 'grass'].forEach((n, i) => ok(b.h[i].cells > 0 && a.h[i].hash === b.h[i].hash && a.h[i].cells === b.h[i].cells, n + (fly ? ': flown 4 s at 40 m/s' : ': standing') + ', the memo off and on, the same', a.h[i].cells + ' cells ' + a.h[i].hash + ' / ' + b.h[i].cells + ' ' + b.h[i].hash));
    ok(b.hits > 0 && a.hits === 0, (fly ? 'flown' : 'standing') + ': the memo answered (and only when on)', b.hits + ' answers kept'); }
}
if (want('12')) {
  console.log('12. MESH-POOL: pooled meshes draw what is written, the pool stays under its cap, frees its own buffers alone');
  for (const v of [40, 20]) { const T = stage(null, true), r = flight(T, { free: true, every: 29, v, secs: 8, y: () => 2.5 });
    for (const n of NAMES) { const x = r[n]; ok(x.tot > 0 && x.miss === 0 && x.extra === 0, '12 ' + v + ' m/s, ' + n + ': what is drawn is what a fresh planting shows (meshes pooled)', 'shown ' + x.tot.toFixed(0) + ', missing ' + x.miss.toFixed(2) + ', extra ' + x.extra); }
    const P = NAMES.map(n => r.W.R[n].poolStat()), re = P.reduce((a, p) => a + p.reused, 0);
    ok(re > 0 && P.every(p => p.mb <= p.maxMB), '12 ' + v + ' m/s: the pool lent meshes back and kept under its cap', NAMES.map((n, i) => n + ' ' + P[i].reused + ' reused, ' + P[i].n + ' held, ' + P[i].mb + ' MB').join('; '));
    // a replant lets go of every pooled mesh: each frees its own buffers (the prototypes', all) - and the pool is empty after
    for (const n of NAMES) r.W.R[n].replant(); const Q = NAMES.map(n => r.W.R[n].poolStat());
    ok(Q.every(p => p.n === 0 && p.mb === 0), '12 ' + v + ' m/s: a replant empties the pool', Q.map(p => p.n).join(' / ')); }
  // the cap: a pool of 0.05 MB frees what does not fit as before, its own buffers alone
  const T = stage(); const W = T.set(true); for (const n of NAMES) W.R[n].set({ poolMB: 0.05 });
  let gone = 0, shared = 0; W.eye(10, 2.5, 0); for (let i = 0; i < 3; i++) { T.frame(); W.update(); }
  const hook = () => { for (const n of NAMES) W.R[n].root.traverse(o => { if (o.isInstancedMesh && !o.userData.hooked) { o.userData.hooked = true; o.geometry.addEventListener('dispose', ev => { gone++; const g = ev.target; if (g.index || Object.keys(g.attributes).some(k => k !== 'aRand' && k !== 'aBorn')) shared++; }); } }); };
  for (let i = 1; i < 400; i++) { hook(); T.frame(); W.eye(10, 2.5, i * 1.4); W.update(); }
  const P = NAMES.map(n => W.R[n].poolStat());
  ok(gone > 0 && shared === 0 && P.every(p => p.mb <= 0.05), '12 what the pool lets go past its cap frees its own buffers alone', gone + ' wrappers freed, ' + shared + ' with the prototype\'s; pooled ' + P.map(p => p.pooled).join('/') + ', reused ' + P.map(p => p.reused).join('/'));
}
if (want('13')) {
  // 13c (A0 29 Dec, candidate 1): PLANT-AHEAD is OFF by default (FRAMECOST's taxi: ~1.3 MB of texture a picture with it, no gain on the DC-3's
  // roll) - the page with no query and with ?plantahead=0 plants no corridor, ?plantahead=1 does; rows 13 / 13b set it themselves
  { const src = path.join(__dirname, '..', 'src', 'viewer', 'cover_ring.js'), G = 'Math, Map, Set, Array, Object, Number, Float32Array, Uint32Array, Uint8Array, Int32Array, isFinite';
    const onFor = q => { const { ctx } = boot(); ctx.location = { search: q }; vm.runInContext('var COVER_RING = (function (' + G + ') {' + fs.readFileSync(src, 'utf8').replace(/^'use strict';/m, '') + '\nreturn COVER_RING; })(' + G + ');', ctx, { filename: src }); return ctx.COVER_RING.AHEAD.on; };
    const a = onFor(''), b = onFor('?plantahead=0'), c = onFor('?plantahead=1'), d = onFor('?x=1&plantahead=1');
    ok(a === false && b === false && c === true && d === true, '13c PLANT-AHEAD is off by default; ?plantahead=1 turns it on', 'no query ' + a + ', ?plantahead=0 ' + b + ', ?plantahead=1 ' + c + ', ?x=1&plantahead=1 ' + d); }
  console.log('13. PLANT-AHEAD: the corridor along the nose planted while standing - the same plants, sooner');
  const run = (on, turn) => { const T = stage(null, true); T.K.AHEAD.on = on; const W = T.set(false, true);
    let nose = [0, 1]; const tick = (z, eye) => { T.frame(DT); T.CK.ledger = true; T.K.ahead(10, z, nose[0], nose[1]); if (eye) W.eye(10, 2.5, z); W.update(); T.CK.ledger = false; };
    const sum = { ms: 0, n: 0 }; W.eye(10, 2.5, 0); for (let i = 0; i < 400; i++) { tick(0, false); if (i >= 100) { for (const n of NAMES) sum.ms += W.R[n].stat().plantMs || 0; sum.n++; } }
    const st = NAMES.map(n => W.R[n].stat()), mb = mem(W).MB, ms = sum.ms / Math.max(1, sum.n);
    if (turn) { const keys0 = NAMES.map(n => W.R[n].cellKeys()); nose = [1, 0]; for (let i = 0; i < 400; i++) tick(0, false);
      return { keys0, keys: NAMES.map(n => W.R[n].cellKeys()), st2: NAMES.map(n => W.R[n].stat()), st }; }
    let z = 0; const wq = NAMES.map(() => 0); for (let i = 0; i < 240; i++) { z += 20 * DT / 1000; tick(z, true); NAMES.forEach((n, k) => { wq[k] += W.R[n].stat().queued || 0; }); }
    for (let i = 0; i < 900; i++) { tick(z, false); if (NAMES.every(n => { const s = W.R[n].stat(); return !s.queued && !s.dirty && !s.tierUp && !s.pending; })) break; }
    const TR = T.set(true, true); TR.eye(10, 2.5, z); TR.update(); TR.update();
    return { st, mb, ms, wq, q: NAMES.map(n => against(drawn(T, W, n), drawn(T, TR, n))), h: NAMES.map(n => W.R[n].cellHashes()) }; };
  const OFF = run(false), ON = run(true);
  for (const [k, n] of NAMES.entries()) { if (n === 'lawn') continue;   // (the lawn: no corridor, and nothing to plant at this stand)
    ok((ON.st[k].aheadN || 0) > 0 && !(OFF.st[k].aheadN > 0), '13 ' + n + ': standing, the corridor was planted (and only with it on)', (ON.st[k].aheadN || 0) + ' cells planted ahead, ' + (ON.st[k].aheadHeld || 0) + ' held; ' + (ON.st[k].live || 0) + ' live against ' + (OFF.st[k].live || 0));
    for (const [arm, X] of [['without', OFF], ['with', ON]]) ok(X.q[k].tot > 0 && X.q[k].miss === 0 && X.q[k].extra === 0, '13 ' + n + ': after the roll and the settle, ' + arm + ' it, what is drawn is what a fresh planting shows', 'shown ' + X.q[k].tot.toFixed(0) + ', missing ' + X.q[k].miss.toFixed(2) + ', extra ' + X.q[k].extra);
    const a = OFF.h[k], b = ON.h[k], com = Object.keys(a).filter(q => q in b), diff = com.filter(q => a[q] !== b[q]);
    ok(com.length > 0 && diff.length === 0, '13 ' + n + ': the whole cells the same with and without, on the squares both hold', com.length + ' squares, ' + diff.length + ' differ' + (diff.length ? ' (' + diff.slice(0, 4).join(' ') + ')' : ''));
    ok(ON.wq[k] <= OFF.wq[k] * 1.05 + 10, '13 ' + n + ': the roll at 20 m/s keeps no more cells waiting in reach with it', 'cells waiting summed over the roll\'s pictures: without ' + OFF.wq[k] + ', with ' + ON.wq[k]); }
  console.log('  (standing: planting ' + OFF.ms.toFixed(3) + ' ms a picture without, ' + ON.ms.toFixed(3) + ' ms with (node, the three rings); memory ' + OFF.mb + ' MB without, ' + ON.mb + ' MB with the corridor)');
  console.log('13b. PLANT-AHEAD: standing nose +z, then turned at the line-up to +x - the corridor follows the new nose, the old one is let go');
  const T0 = run(false, true), T1 = run(true, true);
  for (const [k, n] of NAMES.entries()) { if (n === 'lawn') continue;
    const far = ks => Math.max(0, ...ks.map(([cx, cz]) => Math.hypot(cx, cz))), D = far(T0.keys[k]) + 1.5;
    // (past the reach and toward a nose; the old nose's cells counted only where the new corridor would not keep them: farther than D
    // from its segment, which runs from the stand along +x)
    const along = (ks, ux, uz, notNew) => ks.filter(([cx, cz]) => { const d = Math.hypot(cx, cz); return d > D && (cx * ux + cz * uz) / d > 0.7 && (!notNew || (cx >= 0 ? Math.abs(cz) : d) > D); }).length;
    const old0 = along(T1.keys0[k], 0, 1, true), old1 = along(T1.keys[k], 0, 1, true), new1 = along(T1.keys[k], 1, 0);
    ok(old0 > 0 && old1 === 0 && new1 > 0, '13b ' + n + ': after the turn no cell past the reach is left along the old nose alone, and the new nose has its corridor', 'past the reach (' + D.toFixed(1) + ' cells): along the old nose ' + old0 + ' before the turn, ' + old1 + ' after; along the new ' + new1 + '; planted ahead ' + (T1.st2[k].aheadN || 0)); }
}
// 14. COVER-ROOM (A0 30 Dec, SMOOTH-BRUTUS-5 row 2, the take-off): ?coverroom=1 (OFF by default, 14a) - the rings plant on the room left in the
//     picture, today's ledger kept for the cells near the eye or 1.5 s ahead of it. The game's plants and budgets on the ledger, a TAKE-OFF:
//     standing settled, a roll from 0 to 35 m/s in 10 s, a climb to 100 m in 6 s, the pacer saying NO ROOM (work 40 ms at a 33 ms cap), then
//     the pacer saying room and a settle. With it and without: 14b at the end what is drawn is what a fresh planting shows, the whole cells the
//     same on the squares both hold; 14c it cut pictures (held) and planted less a picture on the roll; 14d the nearest missing cell during
//     the take-off no nearer with it than without, less one cell (the floor: near the aeroplane and ahead nothing waits); 14e (-2) the grass
//     field and the lawn the same over their whole reach (they never wait). The clock: every
//     look 0.1 ms (CK.look, any machine the same run). Then the same take-off on the real clock, by speed, printed (no verdict)
if (want('14')) {
  { const src = path.join(__dirname, '..', 'src', 'viewer', 'cover_ring.js'), G = 'Math, Map, Set, Array, Object, Number, Float32Array, Uint32Array, Uint8Array, Int32Array, isFinite';
    const onFor = q => { const { ctx } = boot(); ctx.location = { search: q }; vm.runInContext('var COVER_RING = (function (' + G + ') {' + fs.readFileSync(src, 'utf8').replace(/^'use strict';/m, '') + '\nreturn COVER_RING; })(' + G + ');', ctx, { filename: src }); return ctx.COVER_RING.ROOM.on; };
    const a = onFor(''), b = onFor('?coverroom=0'), c = onFor('?coverroom=1'), d = onFor('?x=1&coverroom=1');
    ok(a === false && b === false && c === true && d === true, '14a COVER-ROOM is off by default; ?coverroom=1 turns it on', 'no query ' + a + ', ?coverroom=0 ' + b + ', ?coverroom=1 ' + c + ', ?x=1&coverroom=1 ' + d); }
  console.log('14. COVER-ROOM: a take-off with no room in the picture - the far edge waits, the near cells do not, the same plants at the end');
  const BANDS = [['stand..20 m/s', 0, 20], ['20..28 m/s', 20, 28], ['28..35 m/s', 28, 35.01], ['climb', 99, 99]];
  const takeoff = (on, look) => { const T = stage(null, true); T.K.ROOM.on = on; const P = { work: 5 }; T.ctx.FLYDIY_PACE = { workAvg: () => P.work, frameMs: () => 1000 / 30, dt: 1 / 30 };
    if (look) T.CK.look = look; const W = T.set(false, false);
    const tick = (x, y, z) => { T.frame(DT); T.CK.ledger = true; W.eye(x, y, z); W.update(); T.CK.ledger = false; };
    W.eye(10, 2.5, 0); for (let i = 0; i < 4000; i++) { tick(10, 2.5, 0); if (i > 2 && NAMES.every(n => { const s = W.R[n].stat(); return !s.queued && !s.dirty && !s.tierUp && !s.pending; })) break; }
    const gap = NAMES.map(() => Infinity), plant = NAMES.map(() => 0), band = BANDS.map(() => ({ n: 0, ms: NAMES.map(() => 0), q: NAMES.map(() => 0) }));
    let z = 0, y = 2.5, v = 0, frames = 0; const held0 = T.K.ROOM.held; P.work = 40;   // (settled standing with room; the take-off with none)
    for (let f = 1; f <= 16 * 30; f++) { const t = f / 30; v = Math.min(35, 3.5 * t); if (t > 10) y = 2.5 + (t - 10) * 16.25; z += v / 30;
      tick(10, y, z); frames++; const bi = t > 10 ? 3 : BANDS.findIndex(b => v >= b[1] && v < b[2]), B = band[bi]; B.n++;
      NAMES.forEach((n, k) => { const s = W.R[n].stat(); plant[k] += s.plantMs || 0; B.ms[k] += s.plantMs || 0; B.q[k] += s.queued || 0; if (s.gap >= 0 && s.gap < gap[k]) gap[k] = s.gap; }); }
    const held = T.K.ROOM.held - held0; P.work = 5;   // the room comes back: the catch-up
    for (let i = 0; i < 9000; i++) { tick(10, y, z); if (NAMES.every(n => { const s = W.R[n].stat(); return !s.queued && !s.dirty && !s.tierUp && !s.pending; })) break; }
    // (and down at the end point: at 100 m the grass and the lawn are faded out, so the check is made where every ring draws)
    for (let i = 0; i < 9000; i++) { tick(10, 2.5, z); if (i > 2 && NAMES.every(n => { const s = W.R[n].stat(); return !s.queued && !s.dirty && !s.tierUp && !s.pending; })) break; }
    const TR = T.set(true, false); TR.eye(10, 2.5, z); TR.update(); TR.update();
    return { held, gap, reach: NAMES.map(n => W.R[n].get().reach), near: NAMES.map(n => W.R[n].get().near), plant: plant.map(p => p / frames), band, cell: NAMES.map(n => W.R[n].get().cell), q: NAMES.map(n => against(drawn(T, W, n), drawn(T, TR, n))), h: NAMES.map(n => W.R[n].cellHashes()) }; };
  // (the look 0.1 ms, WS-854 -2: with the grass and the lawn floored whole, the cover alone waits - at 0.02 its slices fit the room)
  const OFF = takeoff(false, 0.1), ON = takeoff(true, 0.1);
  for (const [k, n] of NAMES.entries()) {
    for (const [arm, X] of [['without', OFF], ['with', ON]]) ok(X.q[k].tot > 0 && X.q[k].miss === 0 && X.q[k].extra === 0, '14b ' + n + ': after the take-off and the catch-up, ' + arm + ' it, what is drawn is what a fresh planting shows', 'shown ' + X.q[k].tot.toFixed(0) + ', missing ' + X.q[k].miss.toFixed(2) + ', extra ' + X.q[k].extra);
    const a = OFF.h[k], b = ON.h[k], com = Object.keys(a).filter(q => q in b), diff = com.filter(q => a[q] !== b[q]);
    ok(com.length > 0 && diff.length === 0, '14b ' + n + ': the whole cells the same with and without, on the squares both hold', com.length + ' squares, ' + diff.length + ' differ' + (diff.length ? ' (' + diff.slice(0, 4).join(' ') + ')' : ''));
    const lim = ON.near[k] + ON.cell[k];   // (the floor's own radius: past it the far edge may wait, that is the point)
    // (14e, WS-854 -2: the grass field and the lawn are floored over their whole reach - the legs saw the grass's gap at 58 m with it, 115 m without)
    if (n !== 'cover') { const R = ON.reach[k]; ok(Math.min(ON.gap[k], R) >= Math.min(OFF.gap[k], R) - ON.cell[k], '14e ' + n + ': over its whole reach (' + R + ' m) the nearest missing cell during the take-off no nearer with it than without (less one ' + ON.cell[k] + ' m cell)', 'nearest gap without ' + (isFinite(OFF.gap[k]) ? OFF.gap[k] + ' m' : 'none') + ', with ' + (isFinite(ON.gap[k]) ? ON.gap[k] + ' m' : 'none')); }
    ok(Math.min(ON.gap[k], lim) >= Math.min(OFF.gap[k], lim) - ON.cell[k], '14d ' + n + ': within its near + a cell (' + lim + ' m) the nearest missing cell during the take-off no nearer with it than without (less one ' + ON.cell[k] + ' m cell)', 'nearest gap without ' + (isFinite(OFF.gap[k]) ? OFF.gap[k] + ' m' : 'none') + ', with ' + (isFinite(ON.gap[k]) ? ON.gap[k] + ' m' : 'none'));
  }
  const sum = a => a.reduce((s, x) => s + x, 0);
  // (14c, -4: the room MOVES the planting to pictures with room, it removes none - with the grass and the lawn floored the cover catches up
  //  inside the take-off and the totals are the same; what it saves is the peak in a picture with no room (the legs' on-time read), so the
  //  row holds that it waited only with the switch and planted NO MORE in all than without - never extra work)
  ok(ON.held > 0 && OFF.held === 0 && sum(ON.plant) <= sum(OFF.plant) * 1.001, '14c with it the rings waited on pictures with no room (and only with it), and planted no more in all on the take-off than without (the work moved, none added)', 'pictures cut ' + ON.held + ' (without ' + OFF.held + '); planting a picture ' + sum(OFF.plant).toFixed(3) + ' -> ' + sum(ON.plant).toFixed(3) + ' look-ms (' + NAMES.map((n, k) => n + ' ' + OFF.plant[k].toFixed(3) + ' -> ' + ON.plant[k].toFixed(3)).join(', ') + ')');
  // the real clock, by speed band (no verdict): which ring grows where, and what the room leaves
  const R0 = takeoff(false, null), R1 = takeoff(true, null);
  for (const [bi, b] of BANDS.entries()) { const f = (X, k) => (X.band[bi].ms[k] / Math.max(1, X.band[bi].n)).toFixed(2), qq = (X, k) => (X.band[bi].q[k] / Math.max(1, X.band[bi].n)).toFixed(0);
    console.log('  (real clock, ' + b[0] + ', ' + R0.band[bi].n + ' pictures: planting ms a picture without -> with: ' + NAMES.map((n, k) => n + ' ' + f(R0, k) + ' -> ' + f(R1, k) + ' (queued ' + qq(R0, k) + ' -> ' + qq(R1, k) + ')').join(', ') + ')'); }
  console.log('  (real clock, nearest gap during the take-off without -> with: ' + NAMES.map((n, k) => n + ' ' + R0.gap[k] + ' -> ' + R1.gap[k] + ' m').join(', ') + ')');
}
if (want('15')) {
  console.log('15. GROUND-STORE: the grass rings\' 1 m lattice kept for the session gives the same plants, and an edit drops it');
  const CTL = process.env.COVERBLOCKS_CONTROL === 'nodrop';
  const run = on => { const T = stage(null, true); T.K.GSTORE.on = on; T.K.GSTORE.noBoxDrop = on && CTL; const W = T.set(true, true);
    const go = z => { T.frame(); W.eye(10, 2.5, z); W.update(); };
    for (let i = 0; i < 6; i++) go(0);
    T.frame(11000);   // (past the sub-grid's 10 s keep: the squares are asked again on the way back)
    for (let f = 1; f <= 120; f++) go(40 * f / 30);
    for (let f = 119; f >= 0; f--) go(40 * f / 30);
    for (let i = 0; i < 6; i++) go(0);
    return { T, W, h: ['cover', 'grass'].map(n => W.R[n].hash()), gs: W.R.grass.groundStore() }; };
  const A = run(false), B = run(true);
  ['cover', 'grass'].forEach((n, i) => ok(B.h[i].cells > 0 && A.h[i].hash === B.h[i].hash && A.h[i].cells === B.h[i].cells, '15a ' + n + ': standing, 11 s later out and back at 40 m/s, the store off and on, the same', A.h[i].cells + ' cells ' + A.h[i].hash + ' / ' + B.h[i].cells + ' ' + B.h[i].hash));
  const g = B.gs;
  ok(g && g.on && g.hits > 0 && g.miss > 0 && A.gs && A.gs.hits === 0 && A.gs.cells === 0, '15a the store answered (and only when on)', g ? g.hits + ' squares answered, ' + g.miss + ' asked, ' + g.cells + ' kept (' + g.mb + ' MB), ' + g.buildMs + ' ms asking; of the answered squares\' points PT-MEMO held ' + g.ptmSaw + ' of ' + g.ptmPts : 'none');
  const C = B.W.R.grass.groundStoreCheck();
  ok(C && C.n > 0 && C.bad === 0, '15c every kept square is what a fresh ask gives', C ? C.n + ' squares, ' + C.bad + ' differ' : 'none');
  const R = B.W.R.grass, n0 = R.groundStore().cells, d0 = R.groundStore().dropped; R.replantBox(0, -8, 24, 8); const n1 = R.groundStore().cells, d1 = R.groundStore().dropped;
  ok(n1 < n0 && n1 > 0 && d1 - d0 === n0 - n1, '15b a replantBox drops the squares in its box, keeps the rest', n0 + ' -> ' + n1 + ' kept, ' + (d1 - d0) + ' dropped' + (CTL ? ' (CONTROL nodrop)' : ''));
  B.T.floor.sig = 'wet'; R.groundWarm(10, 400, { rad: 40 }).step(1e9); const n2 = R.groundStore();
  ok(n2.dropped >= d1 + n1, '15d a new ground key drops every kept square', (n2.dropped - d1) + ' dropped of ' + n1);
  { const T = stage(null, true), W = T.set(true, true), q = W.R.grass.groundStore();
    T.K.GSTORE.on = false; const off = W.R.grass.groundStore(), wOff = W.R.grass.groundWarm(10, 0); T.K.GSTORE.on = true;
    ok(q && q.on === true && off && off.on === false && wOff === null, '15e on by default; ?groundstore=0 gives the old asking: no store, no warm'); }
  { const T = stage(null, true); T.K.GSTORE.on = true; const W = T.set(true, true), w = W.R.grass.groundWarm(10, 0, { rad: 120, ms: 2000 }); let k = 0; while (!w.step(5) && k < 1e5) k++;
    const q = W.R.grass.groundStore();
    const v = W.R.grass.groundWarm(10, 0, { rad: 40, seg: [10, 0, 10, 400] });   // (a runway up +z: its squares past the 40 m asked, nearest the stand or the line first)
    ok(v && v.seg && v.cells > w.cells && v.first.every(f => Math.abs(f[0] + 8 - 10) < 24), '15f with the stand\'s runway: its squares along its length asked too, those by its line first', (v ? v.cells : 0) + ' squares (' + w.cells + ' within 120 m alone)');
    ok(w.cells > 0 && w.asked === w.cells && q.cells > 0 && q.cells <= w.cells && w.ms <= 2000 && W.R.grass.groundStoreCheck().bad === 0, '15f the warm asks the paved squares round the stand into the store, within its budget', w.cells + ' squares by the paving within 120 m, ' + w.asked + ' asked in ' + k + ' slices, ' + q.cells + ' kept, ' + w.ms + ' ms (probe ' + w.probeMs + ')'); }
}
console.log('GATE COVERBLOCKS: ' + (fails ? 'FAIL (' + fails + ')' : 'PASS'));
process.exit(fails ? 1 : 0);
