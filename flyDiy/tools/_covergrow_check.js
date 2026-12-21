#!/usr/bin/env node
// _covergrow_check.js - GATE COVERGROW (PERF-LEAD 10 Dec 2026): PLANTS THAT COME LATE GROW IN, AND A REBUILD RESTARTS NO GROW. The user at take-off
// speed, 10 Dec: "the patches just appear, without growing". A finer tier's added plants took the birth of the cell they were added to: late
// (a fast eye, slow frames) the fade already shows their place, and they stood whole in their first frame. On the real rings (the cover, the
// grass field) over the fake WebGL2 of _fake_gl.js, the eye flown along a mown strip (x 0..24) in wild meadow, on a clock of the gate's own.
//   node tools/_covergrow_check.js                     -> "GATE COVERGROW: PASS|FAIL"
//   node tools/_covergrow_check.js --ring <ring.js>    the gate on another file's ring (the ring before the fix must go red)
//   node tools/_covergrow_check.js --pops [--game] [--at 25,35] [<ring.js> ...]   the table: the cover slot's ms, what is missing, the pops (no verdict)
'use strict';
const path = require('path'), fs = require('fs'), vm = require('vm');
const { boot } = require('./_fake_gl.js');
const argv = process.argv.slice(2);
let fails = 0;
const ok = (c, m, x) => { console.log((c ? '  ok   ' : '  FAIL ') + m + (x !== undefined ? '  (' + x + ')' : '')); if (!c) fails++; };
const DT = 1000 / 30, BIG = 1e9;

const RING = argv.includes('--ring') ? argv[argv.indexOf('--ring') + 1] : null;   // --ring <ring.js>: the gate on another file's ring (an older one must go red)
function stage(ringFile, game) {   // game: the game's own ground plants (trees_pack.js: every species, its densities and sizes, as boxes) and mixes - grassland, borders and forest by the strip
  const B = boot(), { THREE, ctx } = B, real = () => Number(process.hrtime.bigint()) / 1e6;
  // the clock: a frame's start plus the real time spent since (the budgets are real ms, the eye's speed is the gate's)
  const CK = { base: 1000, at: real(), ledger: false, slow: 1, look: null, looks: 0 };   // (slow: a machine that many times slower, for the budgets)
    // (look: no real time at all - every look at the clock in a frame is that many ms after the one before, so any machine gives the same run)
    // (ledger: the rings share the frame's planting ms, as in the page; off, none)
  ctx.performance = { now: () => CK.look !== null ? CK.base + CK.look * CK.looks++ : CK.base + (real() - CK.at) * CK.slow };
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
  function set(free, gamer) {   // (gamer: no lawn, the plants grow - the game on its gamer preset)   // the three rings round one eye; free: no budget
    const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.5, 5000), scene = new THREE.Scene(), world = { terrainH: () => 0, waterH: () => -10, island: null }, R = {};
    const base = { scene, world, camera, treeBuild, treeList, LEAF: ctx.TREE_LEAF, BIO, GF: null, biomeAt: mixAt, codeAt: () => 2, okAt: () => true, coverAt, groundMeanAt: () => GRASS.slice(),
      floorAt: (x, z) => !!floor.box && x > floor.box[0] && x < floor.box[2] && z > floor.box[1] && z < floor.box[3] };
    R.cover = K.make(THREE, Object.assign({}, base, { owned: n => n === 'grass_reed' || n === 'grass_plates' || (PK && K.FIELD_SPECIES && K.FIELD_SPECIES.includes(n)) }));
    R.grass = K.make(THREE, Object.assign({}, base, { layer: 'grass', lawnOn: () => !gamer, lawnTall: () => 0 }));
    R.lawn = K.make(THREE, Object.assign({}, base, { layer: 'lawn' }));
    const open = free ? { budgetMs: BIG, preBudgetMs: BIG, blockBudget: BIG, maxCells: 1e5 } : {};
    const g0 = gamer ? {} : { grow: 0 };
    R.cover.set(Object.assign({}, K.DENSITY.full.ring, g0, open));
    R.grass.set(Object.assign({}, K.DENSITY.full.field, { on: true, green: 0 }, g0, open));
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
if (argv.includes('--pops')) {   // --pops [<ring.js> ...]: the table, at the game's budgets, gamer (no lawn), 30 and 18 frames a second (no verdict)
  // <ring.js>@15:30 = that ring with the speed rule, fast 15 m/s, fastD 30 m; --game: the game's own plants; --at 25,35: those speeds
  const SP = argv.includes('--at') ? argv[argv.indexOf('--at') + 1].split(',').map(Number) : [5, 15, 25, 35, 50], GM = argv.includes('--game');
  const files = argv.slice(argv.indexOf('--pops') + 1).filter(a => a.includes('.js') || a === 'tree'); for (const arm of files.length ? files : ['tree']) { const [f0, r0] = arm.split('@'), file = f0 === 'tree' ? null : f0, rule = r0 ? { fast: +r0.split(':')[0], fastD: +r0.split(':')[1] } : null; console.log('== ' + path.basename(arm) + (GM ? ' (game plants)' : ''));
    for (const [dt, slow] of [[DT, 1], [55, 2]]) for (const v of SP) { const r = pops(stage(file, GM), { v, dt, slow, secs: 8, rule });
      console.log(String(v).padStart(3) + ' m/s ' + Math.round(1000 / dt) + ' fps x' + slow + ' | slot ms median ' + md(r.slot, 0.5) + ' p95 ' + md(r.slot, 0.95) + ' | most MB ' + r.mb.toFixed(0) + ' | ' + ['cover', 'grass'].map(n => { const q = r[n]; return n + ': plant ' + (q.plant / r.N / slow).toFixed(2) + ' blocks ' + (q.block / r.N / slow).toFixed(2) + ' ms, missing ' + pc(q.miss, q.tot) + ', most plants ' + q.n + '; came ' + q.came + ', late ' + q.late + ', FELL ' + q.fell + ', POPPED ' + q.pop + ' (' + q.added + ' added to a cell already there) in ' + q.frames + ' of ' + r.N + ' frames, the most ' + q.worst + '; at ' + md(q.d, 0.05) + ' / ' + md(q.d, 0.5) + ' m, age ' + md(q.age, 0.05) + ' / ' + md(q.age, 0.5) + ' / ' + md(q.age, 0.95) + ' s, jump ' + md(q.jump, 0.5); }).join(' | ')); } }
  process.exit(0);
}
console.log('GATE COVERGROW');
{
  // PLANT-CALM STAYS OFF (A0 20 Dec): it left the field's grass missing near the eye at speed (cover_ring.js CALM's note), so it is off unless the URL
  // says ?plantcalm=1, in the cover's rings and in the far trees' fill (render_world.js FILL.calm). A fixed calm comes back with its own proof and these rows
  const vm = require('vm'), K0 = stage().K, RW = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'render_world.js'), 'utf8'), CR = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'cover_ring.js'), 'utf8');
  const fillM = /FILL\.calm = ([^;]+);/.exec(RW), ringM = /try \{ (if \(\/\[\?&\]plantcalm=1[^\n]*?CALM\.on = true;) \} catch/.exec(CR);
  const fill = q => { try { return vm.runInNewContext(fillM[1], { location: { search: q } }); } catch (e) { return 'threw ' + e.message; } };
  const ring = q => { try { const c = { location: { search: q }, CALM: { on: false } }; vm.runInNewContext(ringM[1], c); return c.CALM.on; } catch (e) { return 'threw ' + e.message; } };
  ok(K0.CALM && K0.CALM.on === false, 'PLANT-CALM off: the cover\'s rings with no URL flag have CALM.on false', K0.CALM && K0.CALM.on);
  ok(!!fillM && !!ringM && fill('') === false && ring('') === false && fill('?plantcalm=0') === false && fill('?plantcalm=1') === true && ring('?plantcalm=1') === true,
     'PLANT-CALM off: the far trees\' FILL.calm and the rings are false with no flag, true only on ?plantcalm=1', 'fill ' + (fillM && [fill(''), fill('?plantcalm=1')]) + ', ring ' + (ringM && [ring(''), ring('?plantcalm=1')]));
}
{
  // late plants grow (the user at take-off speed, 10 Dec): 25 m/s at 18 frames a second on a machine half as fast, where the planting runs
  // late (late: the fade already showed the plant's place over POP when it came; a run with none proves nothing)
  const r = pops(stage(), { v: 25, dt: 55, slow: 2, secs: 8 });
  // (20 Dec: 'the planting does run late here' is asked of the run below. On the user's grass - no thinning, half the tufts beyond 45 m - this one
  // had 71 late plants or 436 as the machine pleased, the grass before it 104388: it no longer tests that. Its other rows stay)
  for (const n of ['cover', 'grass']) { const q = r[n]; ok(q.n > 1000 && q.pop <= 20, '25 m/s, late: no plant of the ' + n + ' appears whole', q.pop + ' popped, the most in a frame ' + q.worst); ok(q.fell <= 20, '...and a rebuilt block starts no grow again (' + n + ')', q.fell + ' shrank'); }
  // THE SAME FLIGHT ON A SIMULATED CLOCK (20 Dec; A0: the slowness simulated in the gate, the limits as they were): every look at the clock costs
  // 0.5 ms, so the planting runs late the same way on every machine. Not slower still: at 1 ms the finer tiers are never planted in flight, and the
  // fault this guards (the added plants standing whole at once) has no place to show. Found: 58898 late, 3 whole; with the old fault 58901 whole
  const s = pops(stage(), { v: 25, dt: 55, look: 0.5, secs: 8 });
  ok(s.grass.late > 100, '25 m/s, a simulated slow machine: the field\'s planting does run late here', s.grass.late + ' plants');
  for (const n of ['cover', 'grass']) { const q = s[n]; ok(q.n > 1000 && q.pop <= 20, '25 m/s, a simulated slow machine: no plant of the ' + n + ' appears whole', q.pop + ' popped, the most in a frame ' + q.worst); ok(q.fell <= 20, '...and there too a rebuilt block starts no grow again (' + n + ')', q.fell + ' shrank'); }
  // the control: the ring with the old fault put back (a finer tier's added plants take the birth of their cell) must pop, or this run proves nothing
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'cover_ring.js'), 'utf8'), cut = src.replace('else if (!at) keepBirths(cell, was);', 'else if (!at) cell.born = was.born;');
  const f = path.join(require('os').tmpdir(), 'covergrow_control_' + process.pid + '.js'); fs.writeFileSync(f, cut); let c; try { c = pops(stage(f), { v: 25, dt: 55, look: 0.5, secs: 8 }); } finally { fs.unlinkSync(f); }
  ok(cut !== src && c.grass.pop > 1000 && c.grass.frames >= 3, 'the control: with the old fault put back the grass appears whole, and not in one frame only', c.grass.pop + ' popped, ' + c.grass.frames + ' frames with over 50');
}
console.log('GATE COVERGROW: ' + (fails ? 'FAIL (' + fails + ')' : 'PASS'));
process.exit(fails ? 1 : 0);
