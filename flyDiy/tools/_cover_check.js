#!/usr/bin/env node
// _cover_check.js — GATE COVER (G585): the cover ring's rocks and debris drawn as batches are the same picture
// for a fraction of the draws.
//
// At the airfield stand the ring drew ~1 600 times a frame (rock 252 + 270 shadow, debris 340 + 181, shrub 192 +
// 198, cover 152): one InstancedMesh per prototype PART per 128 m block, each casting. The rocks and the debris are
// now BatchedMeshes, one per (species, material, casts) across the ring, three culling each instance per camera
// (cover_ring.js THE BATCHES). This gate runs the REAL cover ring and the real fade hook (trees.js) on the real
// three.js over a fake WebGL2 (tools/_fake_gl.js), on a stub pack and biome, twice - `batch: false` (the per-block
// instanced path, as before) and `batch: true` - from the same eye, and holds:
//
//   1. THE SAME INSTANCES. Every rock and debris instance of the instanced path is in a batch - its geometry,
//      its matrix, its colour and its fade threshold (aRand there, the colour's alpha here) - and nothing else is.
//   2. THE SAME REACH. An instance draws where its block does (the fade's reach test), and nowhere else.
//   3. FEWER DRAWS. One frame counted per kind (main and shadow): the batched kinds draw once per batch at most.
//   4. SHADOWS FROM 0.35 m. No prototype under castMinH (0.35 m since 2026-10-03, 0.5 since G585) casts, in either path.
//   5. NOTHING LEAKS. The eye leaves and comes back: cells drop and replant, the batches hold exactly the live
//      cells' instances (a dropped cell's ids are reused without switching anybody else's).
//   (7-9: the count truncation, the grass field, the forest edge's band; 10: the world editor's vegetation knobs - below)
//   6. THE FADE READS THE BATCH. The batched program takes aRand from the colour's alpha after <color_vertex>,
//      the instanced one reads its attribute.
//
//   node tools/_cover_check.js   -> "GATE COVER: PASS|FAIL", exit 1 on FAIL
'use strict';
const path = require('path');
const { boot } = require('./_fake_gl.js');
let fails = 0;
const ok = (c, msg, extra) => { console.log((c ? '  ok   ' : '  FAIL ') + msg + (extra !== undefined ? '  (' + extra + ')' : '')); if (!c) fails++; };

// ---- a world the ring can plant: a pack, a mix, flat ground ---------------------------------------------
function ring(batch, split, extra) {   // (extra: more of the ring's ctx - 18d's forest edge)
  const B = boot();
  const { THREE, renderer: R, ctx } = B;
  B.load(path.join('src', 'viewer', 'trees.js'));
  const tex = n => { const t = new THREE.Texture(); t.image = { width: 4, height: 4 }; t.name = n; return t; };
  const maps = { rockA: tex('rockA'), rockB: tex('rockB'), log: tex('log'), stick: tex('stick'), leaf: tex('leaf'), grass: tex('grass') };
  // models: [key, collection, h, map] - two rock models on one map, one on another; a pebble under 0.5 m; debris of two sizes
  const cols = [
    { name: 'rocksA', kind: 'rock', place: { size: 1, sizeVar: 0.3 } },
    { name: 'sticks', kind: 'debris', place: { size: 1 } },
    { name: 'bush', kind: 'shrub', place: { hMin: 0.6, hMax: 1.4 } },
    { name: 'sapling', kind: 'shrub', place: { hMin: 0.4, hMax: 1.0 } },   // the same file as the bush: the SAME material objects (trees.js PACK.materials)
    { name: 'tuft', kind: 'cover', place: { density: 0.4, size: 0.3 } },
  ];
  const models = [
    ['rock1', cols[0], 1.2, 'rockA'], ['rock2', cols[0], 0.9, 'rockA'], ['rock3', cols[0], 1.6, 'rockB'], ['pebble', cols[0], 0.3, 'rockB'],
    ['log', cols[1], 0.7, 'log'], ['twig', cols[1], 0.2, 'stick'],
    ['bush1', cols[2], 1.0, 'leaf'], ['sap1', cols[3], 0.8, 'leaf'], ['tuft1', cols[4], 0.4, 'grass'],
  ].concat(extra && extra._models ? extra._models(cols) : []);   // (_models, _first: row 20's own shapes and the rung the page begins on)
  const built = new Map(), fileMats = {};
  const geoOf = h => { const g = new THREE.BoxGeometry(1, h, 1); g.translate(0, h / 2, 0); return g; };
  const treeList = () => models.map(([key, col, h]) => ({ key, col, sub: { bb: [-0.5, 0, -0.5, 0.5, h, 0.5], h } }));
  // a shrub is a leaf the loader's way (trees.js hookLeaf: its own sway phase, alpha-tested, both sides) plus its bark
  const treeBuild = (T, key) => { if (built.has(key)) return built.get(key); const m = models.find(x => x[0] === key);
    const leafOf = () => fileMats.leaf || (fileMats.leaf = ctx.TREE_LEAF.hookLeaf(new THREE.MeshStandardMaterial({ map: maps.leaf, alphaTest: 0.5, side: THREE.DoubleSide }), true, {}, 0.5));
    const barkOf = () => fileMats.bark || (fileMats.bark = ctx.TREE_LEAF.hookLeaf(new THREE.MeshStandardMaterial({ map: maps.log }), false, {}));
    const b = m[1].kind === 'shrub'
      ? { parts: [{ geo: geoOf(m[2]), mat: leafOf() }, { geo: geoOf(m[2] * 0.5), mat: barkOf() }] }
      : { parts: [{ geo: geoOf(m[2]), mat: new THREE.MeshStandardMaterial({ map: maps[m[3]] }) }] };
    built.set(key, b); return b; };
  ctx.TREE_PACK = { collections: cols };
  const mix = { species: { rocksA: { proportion: 1 }, sticks: { proportion: 1 }, bush: { proportion: 1 }, sapling: { proportion: 1 }, tuft: { density: 0.02 } }, forest: { rocks: 40, debris: 60, under: 20, cover: 1, reach: 220 } };
  const BIO = { mixAt: () => 'mix', mixOf: () => mix };
  const world = { terrainH: () => 0, waterH: () => -10, island: null };
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.5, 5000); camera.position.set(0, 3, 0); camera.lookAt(100, 0, 40); camera.updateMatrixWorld();
  const scene = new THREE.Scene();
  const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.position.set(100, 200, 50);
  sun.shadow.camera.left = sun.shadow.camera.bottom = -150; sun.shadow.camera.right = sun.shadow.camera.top = 150; sun.shadow.camera.far = 600; scene.add(sun); scene.add(sun.target);
  if (extra && extra.srcEdit) require('vm').runInContext(extra.srcEdit(require('fs').readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'cover_ring.js'), 'utf8')).replace(/^'use strict';/m, ''), ctx);   // (a row's deliberate break)
  else B.load(path.join('src', 'viewer', 'cover_ring.js'));
  const CR = ctx.COVER_RING.make(THREE, { scene, world, camera, treeBuild, treeList, LEAF: ctx.TREE_LEAF, BIO, GF: null,
    biomeAt: () => 'mix', codeAt: () => 1, okAt: () => true, ...(extra || {}) });
  CR.set(Object.assign({ batch, budgetMs: split ? 0.05 : 1e9, blockBudget: 1e9, grow: 0 }, extra && extra._first));   // the picture as planted (G670: the batched grow is on the CPU; GATE FADES holds it ends here)
  // 19 (cover-split-1): `split` plants on a 0.05 ms budget - a cell over many updates, a step or two each - until none is in the making
  if (split) { let k = 0; do { CR.update(); k++; } while ((CR.stat().pending || CR.stat().queued) && k < 200000); CR.splitUpdates = k; }
  for (let i = 0; i < 4; i++) CR.update();
  return { B, THREE, R, CR, scene, camera, ctx, mix };   // (mix: 18b switches its rock map on for rockPlan alone)
}
// every rock / debris instance as a record: geometry height, matrix, colour, threshold
const REC = (h, m, c, r) => [h.toFixed(3)].concat(Array.from(m).map(v => v.toFixed(4)), c.map(v => v.toFixed(4)), [r.toFixed(6)]).join(',');
const heightOf = g => { g.computeBoundingBox(); return g.boundingBox.max.y - g.boundingBox.min.y; };
function instanced(W) {
  const out = [], shown = [];
  W.CR.root.traverse(o => { if (!o.isInstancedMesh || !/rock|debris|shrub/.test(o.userData.coverKind)) return;
    let vis = true; for (let p = o.parent; p; p = p.parent) if (!p.visible) vis = false;   // (the block's reach; the mesh's own flag is the truncation's, G2561)
    const h = heightOf(o.geometry), M = o.instanceMatrix.array, C = o.instanceColor ? o.instanceColor.array : null, A = o.geometry.getAttribute('aRand').array;
    for (let i = 0, n = o.userData.n === undefined ? o.count : o.userData.n; i < n; i++) { const r = REC(h, M.subarray(i * 16, i * 16 + 16), C ? [C[i * 3], C[i * 3 + 1], C[i * 3 + 2]] : [1, 1, 1], A[i]); out.push(r); if (vis) shown.push(r); } });
  return { all: out.sort(), shown: shown.sort() };
}
function batchedRecs(W) {
  const { THREE } = W, out = [], shown = [], m4 = new THREE.Matrix4(), c4 = new THREE.Vector4();
  W.CR.root.traverse(o => { if (!o.isBatchedMesh) return;
    const byId = new Map([...o.userData.geoIds].map(([g, id]) => [id, g]));
    const info = o._instanceInfo;
    for (let i = 0; i < info.length; i++) { if (!info[i].active) continue;
      o.getMatrixAt(i, m4); o.getColorAt(i, c4);
      const r = REC(heightOf(byId.get(info[i].geometryIndex)), m4.elements, [c4.x, c4.y, c4.z], c4.w); out.push(r); if (info[i].visible) shown.push(r); } });
  return { all: out.sort(), shown: shown.sort() };
}
// one frame, counted: renderBufferDirect per kind, the shadow pass flagged
function draws(W) {
  const { R, scene, camera } = W, n = {}; let sh = 0;
  const smr = R.shadowMap.render, rbd = R.renderBufferDirect;
  R.shadowMap.render = function () { sh++; try { return smr.apply(this, arguments); } finally { sh--; } };
  R.renderBufferDirect = function (c, s, g, m, obj) { const k = ((obj && obj.userData && obj.userData.coverKind) || 'other') + (sh ? ':shadow' : ''); n[k] = (n[k] || 0) + 1; return rbd.apply(this, arguments); };
  R.render(scene, camera);
  R.shadowMap.render = smr; R.renderBufferDirect = rbd;
  return n;
}

console.log('GATE COVER');
let A, Bt;
try { A = ring(false); Bt = ring(true); }
catch (e) { ok(false, 'the ring plants in both paths', (e && e.message || String(e)).slice(0, 160)); console.log('GATE COVER: FAIL (' + fails + ')'); process.exit(1); }
const ia = instanced(A), ib = batchedRecs(Bt), rest = instanced(Bt);
// 1
ok(ia.all.length > 100 && JSON.stringify(ia.all) === JSON.stringify(ib.all) && rest.all.length === 0,
   '1 every rock, debris and shrub instance of the instanced path is in a batch, with its geometry, matrix, colour and threshold', ia.all.length + ' instances; ' + ib.all.length + ' batched');
{ const kinds = new Set(); Bt.CR.root.traverse(o => { if (o.isBatchedMesh) kinds.add(o.userData.coverKind); });
  const inst = new Set(); Bt.CR.root.traverse(o => { if (o.isInstancedMesh) inst.add(o.userData.coverKind); });
  ok(kinds.has('rock') && kinds.has('debris') && kinds.has('shrub') && !kinds.has('cover') && !inst.has('shrub') && inst.has('cover'), '1 the batches are the rocks, the debris and the shrubs; the tufts stay instanced by block'); }
// COVER-BLOCKS (10 Dec): a block takes a cell at the rim only once the fade could show it, so a block no longer HOLDS every live cell. The two
// comparisons of whole blocks (2, 19) ask for them whole (the ring's `wait` 0); what the waiting ring SHOWS is GATE COVERBLOCKS's
const whole = W => { W.CR.set({ wait: 0 }); for (let i = 0; i < 2000; i++) { W.CR.update(); const s = W.CR.stat(); if (!s.waiting && !s.dirty && !s.queued && !s.pending) break; } return W; };
// 2 - the eye steps 150 m: the cells behind it are kept (to reach + 2 cells) but their blocks pass the fade's reach
{ for (const W of [A, Bt]) { whole(W); W.camera.position.set(150, 3, 60); W.camera.updateMatrixWorld(); for (let i = 0; i < 4; i++) W.CR.update(); }
  const sa = instanced(A), sb = batchedRecs(Bt);
  ok(sa.shown.length > 0 && sa.shown.length < sa.all.length && JSON.stringify(sa.all) === JSON.stringify(sb.all) && JSON.stringify(sa.shown) === JSON.stringify(sb.shown),
     '2 the eye moves: the same instances kept, the same within reach (a block past the fade\'s reach draws nothing, batched or not)', sa.shown.length + ' of ' + sa.all.length);
  for (const W of [A, Bt]) { W.CR.set({ wait: 1 }); W.camera.position.set(0, 3, 0); W.camera.updateMatrixWorld(); for (let i = 0; i < 4; i++) W.CR.update(); } }
// 3
{ const da = draws(A), db = draws(Bt);
  const k = (d, s) => (d[s] || 0) + (d[s + ':shadow'] || 0);
  const nb = (() => { let n = 0; Bt.CR.root.traverse(o => { if (o.isBatchedMesh) n++; }); return n; })();
  const bk = d => k(d, 'rock') + k(d, 'debris') + k(d, 'shrub');
  ok(bk(db) <= 2 * nb && bk(da) > 3 * bk(db),
     '3 the batched kinds draw once per batch and pass at most', 'rock ' + k(da, 'rock') + ' -> ' + k(db, 'rock') + ', debris ' + k(da, 'debris') + ' -> ' + k(db, 'debris') + ', shrub ' + k(da, 'shrub') + ' -> ' + k(db, 'shrub') + ' (main + shadow, ' + nb + ' batches)');
  ok(k(da, 'cover') === k(db, 'cover'), '3 the tufts draw as before', 'cover ' + k(db, 'cover')); }
// 4
{ const S = Bt.CR.get(); let bad = 0, cast = 0;
  for (const W of [A, Bt]) W.CR.root.traverse(o => { if (!(o.isInstancedMesh || o.isBatchedMesh) || !o.castShadow) return; cast++;
    const geos = o.isBatchedMesh ? [...o.userData.geoIds.keys()] : [o.geometry];
    for (const g of geos) if (/rock|debris/.test(o.userData.coverKind) && heightOf(g) < S.castMinH) bad++; });
  ok(S.castMinH === 0.35 && bad === 0 && cast > 0, '4 no rock or debris under castMinH (0.35 m: the user world look, 2026-10-03; 0.5 since G585) casts, in either path', cast + ' casters');
  // (DEBRIS-SHADOW, the user 26 Oct: "keep the 131 debris, no shadows on small ones") no debris model under castMinDebris casts
  let badD = 0; for (const W of [A, Bt]) W.CR.root.traverse(o => { if (!(o.isInstancedMesh || o.isBatchedMesh) || !o.castShadow || !/debris/.test(o.userData.coverKind)) return;
    for (const g of (o.isBatchedMesh ? [...o.userData.geoIds.keys()] : [o.geometry])) if (heightOf(g) < S.castMinDebris) badD++; });
  ok(S.castMinDebris === 1.0 && badD === 0, '4 no debris under castMinDebris (1.0 m, DEBRIS-SHADOW: the user\'s "no shadows on small ones") casts, in either path', badD + ' small debris casting'); }
// 5
{ const W = Bt, n0 = batchedRecs(W).all.length;
  W.camera.position.set(3000, 3, 0); W.camera.updateMatrixWorld(); for (let i = 0; i < 4; i++) W.CR.update();
  const away = batchedRecs(W);
  W.camera.position.set(0, 3, 0); W.camera.updateMatrixWorld(); for (let i = 0; i < 4; i++) W.CR.update();
  const back = batchedRecs(W);
  const live = (() => { let n = 0; W.CR.root.traverse(o => { if (o.isBatchedMesh) n += o.instanceCount; }); return n; })();
  ok(away.shown.every(r => !ib.all.includes(r)) && JSON.stringify(back.all) === JSON.stringify(ib.all) && JSON.stringify(back.shown) === JSON.stringify(ib.shown) && live === back.all.length,
     '5 the eye leaves and comes back: the same instances, the same shown, no instance left over', n0 + ' / ' + away.all.length + ' away / ' + back.all.length + ' back, ' + live + ' live');
  // a batch shows exactly when one of its instances does (an empty one would still cost three's per-draw setup every pass)
  let wrong = 0, nb = 0; W.CR.root.traverse(o => { if (!o.isBatchedMesh) return; nb++; let n = 0; for (let i = 0; i < o._instanceInfo.length; i++) if (o._instanceInfo[i].active && o._instanceInfo[i].visible) n++;
    if (o.userData.nVis !== n || o.visible !== n > 0) wrong++; });
  W.CR.set({ batch: false }); for (let i = 0; i < 4; i++) W.CR.update();
  let shownEmpty = 0; W.CR.root.traverse(o => { if (o.isBatchedMesh && o.visible) shownEmpty++; });
  W.CR.set({ batch: true }); for (let i = 0; i < 4; i++) W.CR.update();
  ok(nb > 0 && wrong === 0 && shownEmpty === 0, '5 a batch is visible exactly when one of its instances is (and none after the dial goes back to per-block)', nb + ' batches'); }
// 6
{ const vs = Bt.B.links.concat(A.B.links).map(l => l.vs);
  const batchedVs = vs.filter(s => /#define USE_BATCHING/.test(s) && /_bRand/.test(s)), instVs = vs.filter(s => /#define USE_INSTANCING\b/.test(s) && /uFadeReach/.test(s));
  const good = s => { const a = s.indexOf('attribute float aRand;'), d = s.indexOf('#define aRand _bRand'), c = s.indexOf('_bRand = vColor.a; vColor.a = 1.0;'); return a >= 0 && d > a && c > d; };
  ok(batchedVs.length > 0 && batchedVs.every(good), '6 the batched fade takes its threshold from the colour\'s alpha, after the attribute it stands in for', batchedVs.length + ' programs');
  ok(instVs.length > 0, '6 the instanced fade programs still read aRand (the batch path is compiled out there)', instVs.length + ' programs');
  // RESTATED 2 Dec (LOOK-1, THE USER: "the sway movement of the trees jumps"): this row pinned the leaf's phase to the DRAW'S
  // order (the batch's indirect index, gl_InstanceID) - the defect itself, since a rebuilt block and the partition re-deal the
  // instances. It now holds every batched AND every instanced leaf program to the one law (trees.js SWAY_DECL): the phase the
  // tree's foot in the world, read through its own placement (the batch's matrix, the instance's), no draw index anywhere.
  const leafB = vs.filter(s => /#define USE_BATCHING/.test(s) && /vAoV/.test(s)), leafI = vs.filter(s => /#define USE_INSTANCING\b/.test(s) && /vAoV/.test(s));
  const oneLaw = s => /vec2 treeSway\(vec2 footW, float hW\)/.test(s) && /_swM = _swM \* batchingMatrix;/.test(s) && /_swM = _swM \* instanceMatrix;/.test(s) &&
    /treeSway\(_swM\[3\]\.xz, _swH\)/.test(s) && !/LEAF_SWAY_PH|gl_InstanceID \* 1\.7|getIndirectIndex\(gl_DrawID\) \* 1\.7/.test(s);
  ok(leafB.length > 0 && leafI.length > 0 && leafB.concat(leafI).every(oneLaw),
     '6 a batched leaf and an instanced one sway by the one law, on the tree\'s foot in the world (its batch\'s / instance\'s matrix), never on a draw index', leafB.length + ' + ' + leafI.length + ' programs'); }
// 6s A RIGID THING DOES NOT SWAY (10 Dec 2026, the user on the sway live: the rocks moved in the wind too): the wind blows (TREE_WIND's
// gain 1), a frame is drawn, and the wind each drawn material really reads (three's own uniforms for it) is taken - 0 on every rock and
// debris, batched or instanced, the climate's on every shrub and tuft. The break: the ring without its `still` line must be caught
{ const winds = W => { const P = W.R.properties, TW = W.ctx.TREE_WIND.value; TW.set(9, 4, 1, 1); W.R.render(W.scene, W.camera); const n = { still: 0, sway: 0, badRigid: 0, badPlant: 0, none: 0 };
    W.CR.root.traverse(o => { if (!(o.isInstancedMesh || o.isBatchedMesh) || !o.material) return; const u = P.get(o.material).uniforms, w = u && u.uWind; if (!w) { n.none++; return; }
      if (/rock|debris/.test(o.userData.coverKind)) { if (w.value !== TW && w.value.w === 0) n.still++; else n.badRigid++; } else if (w.value === TW) n.sway++; else n.badPlant++; });
    TW.set(0, 0, 0, 0); return n; };
  const wi = winds(A), wb = winds(Bt), good = n => n.still > 0 && n.sway > 0 && n.badRigid === 0 && n.badPlant === 0;
  ok(good(wi) && good(wb), '6s in a wind the rocks and the debris stand still and the shrubs and the tufts sway, instanced and batched', 'instanced ' + JSON.stringify(wi) + ', batched ' + JSON.stringify(wb));
  const LINE = 'mat.userData.still = true;'; let cut = 0;
  const X = ring(true, false, { srcEdit: s => { cut = s.split(LINE).length - 1; return s.replace(LINE, ''); } }), wx = winds(X);
  ok(cut === 1 && wx.badRigid > 0, "6s' (the detector: a ring that does not say its rocks are rigid is caught)", wx.badRigid + ' swaying rock / debris draws'); }

// 7 THE COUNT TRUNCATION (GRASS-DENSE G2561): a block's tufts are ordered by their fade threshold and only the prefix its nearest
// point can show is submitted - every instance left out is one the vertex shader collapses (its _fg <= 0 from where the eye is),
// so the picture is the same to the pixel; and the order is a permutation (the same instances as with trunc off)
const fadeCheck = (W, set, sizeK, href, smax) => {   // (smax: the size fade's ceiling, the set's own - G2567 made it a dial)   // -> { meshes, cut (instances left out), bad (left out but would draw) }
  const L = W.ctx.TREE_LEAF, [near, reach, taper, agl] = L.fade(undefined, undefined, undefined, undefined, set), band = L.grow(null, null, null)[1], e = W.camera.position;
  let meshes = 0, cut = 0, bad = 0;
  W.CR.root.traverse(o => { if (!o.isInstancedMesh || o.userData.coverKind !== 'cover' || !o.userData.bins) return;
    let vis = true; for (let p = o.parent; p; p = p.parent) if (!p.visible) vis = false; if (!vis) return;
    meshes++; const M = o.instanceMatrix.array, A = o.geometry.getAttribute('aRand').array;
    for (let i = o.visible ? o.count : 0; i < o.userData.n; i++) { cut++;
      let d = Math.hypot(M[i * 16 + 12] - e.x, M[i * 16 + 13] - e.y, M[i * 16 + 14] - e.z);
      if (sizeK > 0) d /= 1 + (Math.min(smax || 1.5, Math.max(0.05, Math.hypot(M[i * 16 + 4], M[i * 16 + 5], M[i * 16 + 6]) / href)) - 1) * sizeK;
      const t = Math.max(0, Math.min(1, (d - near) / Math.max(1, reach - near))), fk = Math.pow(1 - t, 1 + 2 * taper) * agl;
      if ((fk * (1 + band) - A[i]) / Math.max(1e-3, band) > 1e-6) bad++; } });
  return { meshes, cut, bad };
};
{ const coverRecs = W => { const out = []; W.CR.root.traverse(o => { if (!o.isInstancedMesh || o.userData.coverKind !== 'cover') return;
    const M = o.instanceMatrix.array, A = o.geometry.getAttribute('aRand').array, C = o.instanceColor ? o.instanceColor.array : null;
    for (let i = 0; i < o.userData.n; i++) out.push(REC(heightOf(o.geometry), M.subarray(i * 16, i * 16 + 16), C ? [C[i * 3], C[i * 3 + 1], C[i * 3 + 2]] : [1, 1, 1], A[i])); });
    return out.sort(); };
  const T0 = ring(true); T0.CR.set({ trunc: 0 }); for (let i = 0; i < 4; i++) T0.CR.update();
  for (const W of [Bt]) { W.camera.position.set(0, 3, 0); W.camera.updateMatrixWorld(); for (let i = 0; i < 4; i++) W.CR.update(); }
  const on = coverRecs(Bt), off = coverRecs(T0), F = fadeCheck(Bt, null, 0, 1);
  ok(on.length > 50 && JSON.stringify(on) === JSON.stringify(off), '7 the truncated blocks hold the same tufts as the untruncated (a permutation)', on.length + ' tufts');
  ok(F.meshes > 0 && F.cut > 0 && F.bad === 0, '7 every tuft left out of a draw is one the fade collapses from this eye (the picture to the pixel)', F.cut + ' left out of ' + F.meshes + ' meshes, ' + F.bad + ' that would draw'); }

// 8 THE GRASS FIELD (G2563): the second ring of the same file, layer 'grass' - the reed's cards cut into tufts (none bent, moved
// apart or added), the length by the ground and cut where the premises say, the ground's colour over the tinted texel, the tiers
// nested (a nearer eye only adds), and its own truncation exact under the size fade
function fieldRing(opts) {   // (opts: { codeAt, mixAt } - a world of the caller's; GATE COVER 8g)
  const B = boot();
  const { THREE, renderer: R, ctx } = B;
  B.load(path.join('src', 'viewer', 'trees.js'));
  const t = new THREE.Texture(); t.image = { width: 4, height: 4 };
  // a patch of 12 CARDS (two triangles each, separate strips) on a ring of 60 units, 100 units tall
  const g = new THREE.BufferGeometry(), pos = [], uv = [], idx = [];
  for (let c = 0; c < 12; c++) { const a = c / 12 * 2 * Math.PI, x = Math.cos(a) * 60, z = Math.sin(a) * 60, b = pos.length / 3, w = 8 + c;
    pos.push(x - w, 0, z, x + w, 0, z, x + w, 100, z, x - w, 100, z); uv.push(0, 1, 1, 1, 1, 0, 0, 0); idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  g.setAttribute('aoV', new THREE.Float32BufferAttribute(new Array(pos.length / 3).fill(0.6), 1));
  const mat = new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.3, side: THREE.DoubleSide });
  if (opts && opts.leaf) { ctx.TREE_LEAF.hookLeaf(mat, true, { sat: 0.15, light: 2 }, 0.3, 'cover'); mat.userData.texMean = opts.leaf; mat.userData.uFlatMean.value = 0.302; }   // (21: the loader's way)
  const cols = [{ name: 'grass_reed', kind: 'cover', place: { size: 0.01, lift: 0.29 } }];
  ctx.TREE_PACK = { collections: cols };
  const treeList = () => [{ key: 'reed1', col: cols[0], sub: { bb: [-70, 0, -70, 70, 100, 70], h: 100 } }];
  const treeBuild = () => ({ parts: [{ geo: g, mat }] });
  const mix = { species: { grass_reed: { proportion: 1, density: 0.48 } }, forest: { cover: 1 } };
  const BIO = { mixAt: (opts && opts.mixAt) || (() => 'grassland'), mixOf: () => mix };
  const world = { terrainH: () => 0, waterH: () => -10, island: null };
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.5, 5000); camera.position.set(0, 2, 0); camera.lookAt(40, 0, 10); camera.updateMatrixWorld();
  const scene = new THREE.Scene();
  B.load(path.join('src', 'viewer', 'cover_ring.js'));
  const GM = [0.05, 0.06, 0.02];
  const coverAt = (x, z) => (x > 20 && x < 44 && z > -20 && z < 20) ? { kill: 0, boost: 0, kind: null, cls: 'concrete', cut: 1, surf: 0 } : null;
  const CR = ctx.COVER_RING.make(THREE, { scene, world, camera, treeBuild, treeList, LEAF: ctx.TREE_LEAF, BIO, GF: null, layer: 'grass',
    biomeAt: () => 'grassland', codeAt: (opts && opts.codeAt) || (() => 2), okAt: () => true, coverAt, groundMeanAt: () => GM.slice() });
  CR.set({ on: true, budgetMs: 1e9, blockBudget: 1e9, grow: 0, tufts: 12, reach: 60, near: 10, blotch: 0, minAlb: 0 });   // (8c the plain colour law; 8h the darkest tuft's floor)   // (the field ships off: FIELD_ON)
  for (let i = 0; i < 4; i++) CR.update();
  return { B, THREE, R, CR, scene, camera, ctx, g, GM, mat };
}
// 8m MOWN-K (WS-341, 15 Dec): with no lawn on the mown ground (this harness has none: ctx.lawnOn absent), the field keeps mownK
// of its tufts there. The default is 0 since 20 Dec (the user: "the small grass around the strip in the current view looks really useless.
// Either we get rid of it altogether, or we increase the size at least by 2"): NONE on the mown box (x 20..44, z -20..20, cut 1); 0.1 (the
// default until then) keeps 0.05 .. 0.2 of mownK 1's; the wild ground round it the same at all three; back to 0 the planting is the default's exactly
{ try {
    const M = fieldRing(), count = () => { let inC = 0, outC = 0; const M4 = new M.THREE.Matrix4(), P = new M.THREE.Vector3();
      M.CR.root.traverse(o => { if (!o.isInstancedMesh) return; const k = o.userData.n === undefined ? o.count : o.userData.n;
        for (let i = 0; i < k; i++) { o.getMatrixAt(i, M4); P.setFromMatrixPosition(M4); if (P.x > 21 && P.x < 43 && P.z > -19 && P.z < 19) inC++; else if (P.x < 18 || P.x > 46 || Math.abs(P.z) > 22) outC++; } });
      return [inC, outC]; };
    const replant = o => { M.CR.set(o); for (let i = 0; i < 6; i++) M.CR.update(); return count(); };
    const d1 = M.CR.get().mownK, a0 = count(), a1 = replant({ mownK: 1 }), a01 = replant({ mownK: 0.1 }), b1 = replant({ mownK: 0 });
    const k = a01[0] / Math.max(1, a1[0]);
    ok(d1 === 0 && a0[0] === 0 && a1[0] > 50 && k > 0.05 && k < 0.2 && Math.abs(a0[1] - a1[1]) <= a1[1] * 0.02 && Math.abs(a01[1] - a1[1]) <= a1[1] * 0.02 && b1[0] === a0[0] && b1[1] === a0[1],
       '8m MOWN-K: with no lawn, the default (0) plants no tuft on the mown ground, 0.1 keeps ~a tenth of mownK 1\'s, the wild ground the same; back to 0 the same planting',
       'default ' + d1 + '; mown ' + a0[0] + ' (default) -> ' + a1[0] + ' (x1) -> ' + a01[0] + ' (0.1, x' + k.toFixed(3) + ') -> ' + b1[0] + '; wild ' + a0[1] + ' -> ' + a1[1] + ' -> ' + a01[1] + ' -> ' + b1[1]);
  } catch (e) { ok(false, '8m MOWN-K runs', (e && e.message || String(e)).slice(0, 200)); } }
// 8n FIELD-WIDE (WS-341 F1, the user 14 Dec: "fewer, wider ... without looking more bare"): wideK 0.35 over [20, 45] m. (a) the RING's own default
// is 1 and the shader's uniform says so (until 15 Dec also the menu's; now the menu's 'far grass' ships at 0.35 - the user, 15 Dec: "yes, 35%
// as default on all three ... don't reduce the distance" - so its default, the reach and the density of each rung are checked too); (b) the planting within 12 m of the eye is today's exactly; (c) by the shader's own law (trees.js
// FADE_VS: shown while aRand < keep(d) x w(d), widened by 1 / sqrt(w)) beyond 45 m the shown tufts are 0.35 +- 10 % of today's, and the
// ground they cover (the sum of the widenings) today's +- 10 %; (d) the far tiers plant fewer tufts (the cost): beyond 45 m no more than
// the tier law allows (a cell is planted for 0.6 x its nearest point, so w(0.6 (d - 11 m)) of today's, + 10 %) - and back at 1 the
// planting is today's exactly (each arm a whole replant at the game's reach). The game's near 15 / reach 90 (DENSITY.full's field), not the harness's 10 / 60
{ try {
    const M = fieldRing(), cam = M.camera.position, near = 15, reach = 90; const settle = () => { let k = 0; do { M.CR.update(); k++; } while ((M.CR.stat().pending || M.CR.stat().queued || M.CR.stat().building) && k < 5000); for (let i = 0; i < 4; i++) M.CR.update(); };
    M.CR.set({ near, reach, mownK: 0.1 }); M.CR.replant(); settle();   // (mownK 0.1: (c) needs grass on the mown ground - the default plants none since 20 Dec, 8m)   // (near / reach are live fade dials: no replant of their own)
    const keep = d => Math.pow(1 - Math.max(0, Math.min(1, (d - near) / (reach - near))), 3);
    const wAt = (d, k) => 1 - (1 - k) * (t => t * t * (3 - 2 * t))(Math.max(0, Math.min(1, (d - 20) / 25)));
    const recs = () => { const o = []; const M4 = new M.THREE.Matrix4(), P = new M.THREE.Vector3();
      M.CR.root.traverse(m => { if (!m.isInstancedMesh) return; const k = m.userData.n === undefined ? m.count : m.userData.n, R = m.geometry.attributes.aRand ? m.geometry.attributes.aRand.array : null;
        for (let i = 0; i < k; i++) { m.getMatrixAt(i, M4); P.setFromMatrixPosition(M4); o.push([P.x, P.y, P.z, R ? R[i] : 0]); } });
      return o; };
    const re = o => { M.CR.set(o); settle(); return recs(); };
    const d0 = M.CR.get().wideK, u0 = M.CR.fadeSet && M.CR.fadeSet() && M.CR.fadeSet().wide ? M.CR.fadeSet().wide.value.slice() : null;
    const A = recs(), B = re({ wideK: 0.35 }), uB = M.CR.fadeSet().wide.value.slice(), C = re({ wideK: 1 });
    const dist = r => Math.hypot(r[0] - cam.x, r[1] - cam.y, r[2] - cam.z), key = r => r.map(v => v.toFixed(3)).join(',');
    const nearA = A.filter(r => dist(r) < 12).map(key).sort().join(';'), nearB = B.filter(r => dist(r) < 12).map(key).sort().join(';');
    let s1 = 0, sK = 0, cov1 = 0, covK = 0;
    for (const r of A) { const d = dist(r); if (d > 45 && r[3] < keep(d)) { s1++; cov1++; } }
    for (const r of B) { const d = dist(r), w = wAt(d, 0.35); if (d > 45 && r[3] < keep(d) * w) { sK++; covK += 1 / w; } }
    const shown = sK / Math.max(1, s1), cover = covK / Math.max(1, cov1), farA = A.filter(r => dist(r) > 45).length, farB = B.filter(r => dist(r) > 45).length,
      farLaw = A.filter(r => dist(r) > 45).reduce((t, r) => t + wAt(0.6 * Math.max(0, dist(r) - 11), 0.35), 0);
    // the menu's default on each rung that has tufts: the share 0.35, the reach / near / height cut / tufts of the rung's own row, exactly
    const gs = require('fs').readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'gfx_settings.js'), 'utf8'), gm = /k: 'fieldWide'[^\n]*? def: ([0-9.]+),/.exec(gs), md = gm ? +gm[1] : NaN;
    // (VEG-FAR: full's reach 90 -> 100, the user's pick of 20 Dec, live)
    const DN = M.ctx.COVER_RING.DENSITY, bad = Object.keys(DN).filter(r => !DN[r].field.off).filter(r => { const F = M.ctx.COVER_RING.KINDS(r, { wide: md }).field, D = DN[r].field;
      return F.wideK !== md || Object.keys(D).some(q => JSON.stringify(F[q]) !== JSON.stringify(D[q])); });
    ok(md === 0.35 && bad.length === 0 && DN.full.field.reach === 160 && DN.lean.field.reach === 50, '8n FIELD-WIDE: the menu ships far grass at 0.35 on every rung with tufts, the distance and the density near the eye untouched',
       'menu default ' + md + '; reach full ' + DN.full.field.reach + ' lean ' + DN.lean.field.reach + '; rungs changed otherwise: ' + (bad.join(', ') || 'none'));
    // the height: the shader's own line, read out of trees.js and run - of the tufts kept at the share w, the mean size is the one at w = 1, at any w
    // (the distance's share _fk 0.8: the field's at 21 m, where the thinning begins - near 15, reach 90; 0.4 at 35 m, 0.1 at 55 m)
    const ts = require('fs').readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'trees.js'), 'utf8'), gl = /'float _fg = clamp\(\((.+?)\) \/ max\(1e-3, uFadeBand\), 0\.0, 1\.0\);'/.exec(ts), cutK = /'_fk \*= _fw;'/.test(ts);
    const line = gl ? new Function('_fk', '_fw', 'aRand', 'uFadeBand', 'return Math.max(0, Math.min(1, (' + gl[1] + ') / uFadeBand));') : () => NaN;
    const mean = (fk, w) => { let n = 0, t = 0; for (let i = 0; i < 20000; i++) { const g = line(cutK ? fk * w : fk, w, (i + 0.5) / 20000, 0.25); if (g > 0) { n++; t += g; } } return [t / n, n / 20000]; };
    const hts = [0.8, 0.4, 0.1].map(fk => { const a = mean(fk, 1); return [0.35, 0.2, 0.1].map(w => { const b = mean(fk, w); return [b[0] / a[0], b[1] / (fk * 1.25 * w)]; }); }).flat();
    ok(hts.every(h => Math.abs(h[0] - 1) < 0.01 && Math.abs(h[1] - 1) < 0.01), '8n FIELD-WIDE: the tufts kept stand as tall as they would with none thinned (the shader\'s own fade line, shares 0.35 / 0.2 / 0.1)',
       'mean height against today ' + hts.map(h => h[0].toFixed(2)).join(' ') + '; kept against the share ' + hts.map(h => h[1].toFixed(2)).join(' '));
    ok(d0 === 1 && u0 && u0[2] === 1 && uB[0] === 20 && uB[1] === 45 && Math.abs(uB[2] - 0.35) < 1e-6 && nearA.length > 0 && nearA === nearB
       && s1 > 100 && shown > 0.315 && shown < 0.385 && cover > 0.9 && cover < 1.1 && farB < farA && farB <= farLaw * 1.1 && C.map(key).join(';') === A.map(key).join(';'),
       '8n FIELD-WIDE: the ring alone plants today\'s; at 0.35 the near ring is today\'s exactly, beyond 45 m about a third of the tufts show over the same ground, the far tiers plant fewer; back at 1 today exactly',
       'default ' + d0 + ' (uniform ' + JSON.stringify(u0) + ' -> ' + JSON.stringify(uB) + '); near ' + A.filter(r => dist(r) < 12).length + ' same ' + (nearA === nearB)
       + '; beyond 45 m shown ' + s1 + ' -> ' + sK + ' (x' + shown.toFixed(3) + '), ground covered x' + cover.toFixed(3) + '; planted beyond 45 m ' + farA + ' -> ' + farB + ' (the tier law ' + Math.round(farLaw) + ')' + '; back at 1 same ' + (C.map(key).join(';') === A.map(key).join(';')));
  } catch (e) { ok(false, '8n FIELD-WIDE runs', (e && e.message || String(e)).slice(0, 200)); } }
// 8o GRASS-TRIO (the user, 15 Dec: a tenth of the tufts; of the stretched ones "looks odd ... not stretching the image, but having another clump
// duplicated next to the original one in a single image"): `sparse` 0.1. (a) on the wild ground a tenth of the tufts, each a wide one, never
// stretched, as tall as today's; (b) the SAME share at every distance, near the eye to the reach (no hand-over, so no step); (c) the mown
// ground, thinned already by mownK, keeps today's count of today's tufts - never a tenth of a tenth; (d) back at 1 the planting is today's to
// the tuft; (e) the menu ships 0.1 on every rung with tufts, its reach, near and tufts the rung's own, the far row thinning nothing on top;
// (f) the wide card: its picture at one scale across and up, the scale of the model's own cards, no more triangles than they have, lit the right way out
{ try {
    const M = fieldRing(), cam = M.camera.position, near = 15, reach = 90, settle = () => { let k = 0; do { M.CR.update(); k++; } while ((M.CR.stat().pending || M.CR.stat().queued || M.CR.stat().tierUp) && k < 5000); for (let i = 0; i < 4; i++) M.CR.update(); };
    M.CR.set({ near, reach, mownK: 0.1 }); M.CR.replant(); settle();   // (mownK 0.1: (c) needs grass on the mown ground - the default plants none since 20 Dec, 8m)
    const keep = d => Math.pow(1 - Math.max(0, Math.min(1, (d - near) / (reach - near))), 3);
    const recs = () => { const o = []; M.CR.root.traverse(m => { if (!m.isInstancedMesh) return; const a = m.instanceMatrix.array, R = m.geometry.attributes.aRand.array, wide = m.geometry.index.count === 108 ? 1 : 0;
      for (let i = 0; i < m.userData.n; i++) { const e = i * 16; o.push({ x: a[e + 12], z: a[e + 14], h: Math.hypot(a[e + 4], a[e + 5], a[e + 6]), w: Math.hypot(a[e], a[e + 1], a[e + 2]) / Math.hypot(a[e + 4], a[e + 5], a[e + 6]), r: R[i], wide }); } }); return o; };
    const re = o => { M.CR.set(o); settle(); return recs(); }, d0 = M.CR.get().sparse;
    const A = recs(), B = re({ sparse: 0.1 }), uB = M.CR.fadeSet().wide.value.slice(), C = re({ sparse: 1 });
    const mown = r => r.x > 22 && r.x < 42 && r.z > -18 && r.z < 18, wild = r => !(r.x > 18 && r.x < 46 && r.z > -22 && r.z < 22), mean = (L, k) => L.reduce((t, r) => t + r[k], 0) / Math.max(1, L.length), dist = r => Math.hypot(r.x - cam.x, cam.y, r.z - cam.z);
    const Aw = A.filter(wild), Bw = B.filter(wild), Am = A.filter(mown), Bm = B.filter(mown);
    const bands = [[0, 20], [20, 35], [35, 50], [50, 65]].map(([a, b]) => { const n = L => L.filter(r => { const d = dist(r); return d >= a && d < b && r.r < keep(d); }).length; return [n(Bw) / Math.max(1, n(Aw)), n(Bw)]; });
    ok(d0 === 1 && Bw.length > 300 && Aw.every(r => !r.wide) && Bw.every(r => r.wide && Math.abs(r.w - 1) < 1e-3) && Math.abs(mean(Bw, 'h') / mean(Aw, 'h') - 1) < 0.06 && uB[2] === 1 && bands.every(b => Math.abs(b[0] / 0.1 - 1) < Math.max(0.15, 4 / Math.sqrt(Math.max(1, b[1])))),
      '8o GRASS-TRIO: a tenth of the tufts, each a wide one, as tall and not stretched, the same share from the eye to the far ground (no step)',
      'wild ' + Aw.length + ' -> ' + Bw.length + ', width x' + mean(Bw, 'w').toFixed(3) + ', height x' + (mean(Bw, 'h') / mean(Aw, 'h')).toFixed(3) + '; the share shown at 0-20 / 20-35 / 35-50 / 50-65 m ' + bands.map(b => b[0].toFixed(3) + ' of ' + b[1]).join(', '));
    ok(Am.length > 100 && Math.abs(Bm.length / Am.length - 1) < Math.max(0.15, 4 / Math.sqrt(Am.length)) && Bm.every(r => !r.wide && Math.abs(r.w - 1) < 1e-3) && Math.abs(mean(Bm, 'h') / mean(Am, 'h') - 1) < 0.06,
      '8o GRASS-TRIO: the mown ground keeps today\'s count of today\'s tufts, as tall (never a tenth of a tenth)', 'mown ' + Am.length + ' -> ' + Bm.length + ', width x' + mean(Bm, 'w').toFixed(3) + ', height x' + (mean(Bm, 'h') / mean(Am, 'h')).toFixed(3));
    ok(JSON.stringify(C) === JSON.stringify(A), '8o GRASS-TRIO: back at 1, today\'s planting to the tuft', A.length + ' / ' + C.length);
    const gs = require('fs').readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'gfx_settings.js'), 'utf8'), gm = /k: 'fieldSparse'[^\n]*? def: ([0-9.]+),/.exec(gs), md = gm ? +gm[1] : NaN, mc = +(/k: 'fieldClumps'[^\n]*? def: (\d+),/.exec(gs) || [])[1], DN = M.ctx.COVER_RING.DENSITY, KN = M.ctx.COVER_RING.KINDS;
    // (VEG-FAR: a sparse field was never thinned again far off; on the full rung it is, by half - the user judged the two together, 20 Dec)
    // (the full rung's wide tufts at 1, as every other rung's: the user's GRASS-PANEL row of 30 Dec 14:54, wideSparse 0.5 -> 1 - their own
    // panel's number; was 0.5 there. Everything else here is checked as before: the menu default 0.1, three clumps, seven a pick, lean)
    const bad = Object.keys(DN).filter(r => !DN[r].field.off).filter(r => { const F = KN(r, { wide: 0.35, sparse: md }).field, G1 = KN(r, { wide: 0.35, sparse: 1 }).field, D = DN[r].field, G7 = KN(r, { wide: 0.35, sparse: md, clumps: 7 }).field, G3 = KN(r, { wide: 0.35, sparse: md, clumps: mc }).field; return F.sparse !== md || F.clumps !== 3 || G3.clumps !== 3 || G7.clumps !== 7 || F.wideK !== 1 || G1.sparse !== 1 || G1.wideK !== 0.35 || Object.keys(D).some(q => JSON.stringify(F[q]) !== JSON.stringify(D[q])); });
    const WT = M.ctx.COVER_RING.wideTufts(M.THREE, [104, 103, 100, 110]); let sk = 0, sLo = 1e9, sHi = 0, up = 0, inStrip = 0, nT = 0;
    for (const t of WT) { const g = t.geo, P = g.attributes.position, U = g.attributes.uv, N = g.attributes.normal, ix = g.index.array, v = (A, i, n) => Array.from({ length: n }, (_, q) => A.array[i * n + q]);
      for (let i = 0; i < P.count; i += 12) { const du = Math.abs(U.array[(i + 3) * 2] - U.array[i * 2]) * 2048, dv = (U.array[(i + 8) * 2 + 1] - U.array[i * 2 + 1]) * 1024, p0 = v(P, i, 3), p3 = v(P, i + 3, 3), p4 = v(P, i + 4, 3), p8 = v(P, i + 8, 3), d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
        const across = d(p0, p3) / du, along = (d(p0, p4) + d(p4, p8)) / dv; sk = Math.max(sk, Math.abs(across / along - 1)); sLo = Math.min(sLo, across, along); sHi = Math.max(sHi, across, along); }
      for (let k = 0; k < ix.length; k += 3) { const a = v(P, ix[k], 3), b = v(P, ix[k + 1], 3), c = v(P, ix[k + 2], 3), n = v(N, ix[k], 3), e = b.map((q, i) => q - a[i]), f = c.map((q, i) => q - a[i]); nT++; if ((e[1] * f[2] - e[2] * f[1]) * n[0] + (e[2] * f[0] - e[0] * f[2]) * n[1] + (e[0] * f[1] - e[1] * f[0]) * n[2] > 0) up++; }
      for (let i = 0; i < U.count; i++) { const x = U.array[i * 2] * 2048, y = U.array[i * 2 + 1] * 1024; if (M.ctx.COVER_RING.WIDE_STRIPS.some(q => x > q[0] - 1 && x < q[0] + 1001 && y > q[1] - 1 && y < q[1] + 481)) inStrip++; } }
    ok(sk < 0.06 && sLo > 0.17 && sHi < 0.225 && up === nT && WT.every(t => t.tris <= 44) && inStrip === WT.reduce((a, t) => a + t.geo.attributes.uv.count, 0), '8o GRASS-TRIO: the wide card shows its clumps at one scale across and up, the size of today\'s cards (0.17 .. 0.22 a pixel), in at most their 44 triangles', 'across against up off by ' + (sk * 100).toFixed(1) + ' %, ' + sLo.toFixed(3) + ' .. ' + sHi.toFixed(3) + ' a pixel, ' + WT[0].tris + ' triangles, ' + up + ' of ' + nT + ' facing their normals');
    { const F = fieldRing(), run = () => { let k = 0; do { F.CR.update(); k++; } while ((F.CR.stat().pending || F.CR.stat().queued || F.CR.stat().tierUp) && k < 5000); F.CR.update(); }; run();
      let base = null; F.CR.root.traverse(m => { if (m.isInstancedMesh) base = m.material; }); base.userData.uCut = { value: 0.3 }; base.userData.uFlat = { value: 1 };
      const asked = [], freed = { 3: 0, 7: 0 }; F.ctx.TREE_LEAF.wideMat = (T, b, n) => { asked.push(n); const t = new T.Texture(); t.image = { width: 4, height: 4 }; t.addEventListener('dispose', () => freed[n]++); const m = new T.MeshStandardMaterial({ map: t, alphaTest: 0.3, side: T.DoubleSide }); m.userData.uFlat = { value: 1 }; m.userData.uFlatMean = { value: 0.4 }; return m; };
      const log = [], at = (nm, o) => { F.CR.set(o); run(); log.push(nm + ' ' + freed[3] + '/' + freed[7]); return freed[3] * 10 + freed[7]; };
      const got = [at('fine', { sparse: 1 }), at('three', { sparse: 0.1 }), at('off', { off: true }), at('on', { off: false }), at('seven', { clumps: 7 }), at('fine', { sparse: 1 })];
      ok(got[0] === 0 && got[1] === 0 && got[2] === 10 && got[3] === 10 && got[4] === 20 && got[5] === 31 && asked.join() === '3,7', '8o GRASS-TRIO: the wide picture is made for the wide tufts alone, kept while they are drawn, and let go with the grass off, the full carpet or the other strip', log.join(', ') + ' (let go: three / seven); made ' + asked.join()); }
    { // GRASS-GAPS: the flight log's count of the grass that is not there yet
      const F = fieldRing(), ev = [], W = F.ctx.window || F.ctx; W.FLIGHT_REC = { event: (k, ms, d) => { if (k === 'grass') ev.push(d); } };   // (the recorder's own door, event(kind, ms, detail): until 20 Dec this stand-in had a fourth place, and the log's line went out empty)
      const run = () => { let k = 0; do { F.CR.update(); k++; } while ((F.CR.stat().pending || F.CR.stat().queued || F.CR.stat().tierUp || F.CR.stat().dirty) && k < 5000); F.CR.update(); }; run();
      const full = F.CR.gaps(); F.CR.set({ budgetMs: 0 }); F.camera.position.x += 40; F.CR.update(); const gone = F.CR.gaps();
      F.CR.set({ budgetMs: 1e9, blockBudget: 0 }); F.CR.update(); const wait = F.CR.gaps(); F.CR.set({ blockBudget: 1e9 }); run(); const back = F.CR.gaps();
      F.camera.position.x += 400; F.CR.set({ budgetMs: 0 }); F.CR.update(); const far = F.CR.gaps();
      // (all the above takes less than the event's second: the far case held for a good one)
      { const t1 = Date.now(), n0 = ev.length; while (Date.now() - t1 < 2300) F.CR.update(); ev.held = ev.length - n0; }
      ok(full.c > 20 && full.m === 0 && full.l === 0 && full.d === null && gone.m > 0 && gone.m < gone.c && gone.d > 10 && wait.m === 0 && wait.l > 0 && back.m === 0 && back.l === 0 && far.m === far.c && far.d < 20,
        'GRASS-GAPS: none when the ring is whole, the cells not planted when the eye outruns it, planted but not drawn when their block waits, all of them after a jump', [full, gone, wait, back, far].map(g => g.c + '/' + g.m + '/' + g.l + ' at ' + g.d).join(', '));
      ok(ev.held >= 1 && ev.held <= 3 && ev[0] && ['c', 'm', 'l', 'd', 'v', 'h', 'k', 'w', 'r'].every(k => k in ev[0]), "GRASS-GAPS: the flight log's 'grass' event, at most one a second", ev.held + ' in 2.3 s, ' + JSON.stringify(ev[ev.length - 1])); }
    ok(md === 0.1 && mc === 3 && bad.length === 0 && /sparse: S\.fieldSparse, clumps: S\.fieldClumps/.test(gs), '8o GRASS-TRIO: the menu ships it on every rung with tufts, three clumps a card (seven a pick), the distance untouched, the far row not on top of it; \'fine\' is the carpet as before', 'menu default ' + md + ', ' + mc + ' clumps; rungs wrong: ' + (bad.join(', ') || 'none'));
  } catch (e) { ok(false, '8o GRASS-TRIO runs', (e && e.message || String(e)).slice(0, 200)); } }
{ let Fd;
  try { Fd = fieldRing(); } catch (e) { ok(false, '8 the field plants', (e && e.message || String(e)).slice(0, 200)); }
  if (Fd) { Fd.CR.set({ mownK: 0.1 }); Fd.CR.replant(); let k = 0; do { Fd.CR.update(); k++; } while ((Fd.CR.stat().pending || Fd.CR.stat().queued || Fd.CR.stat().tierUp) && k < 5000); Fd.CR.update(); }   // (8b reads the cut grass: a tenth of it asked for - the default plants none since 20 Dec, 8m)
  if (Fd) {
    const meshes = []; Fd.CR.root.traverse(o => { if (o.isInstancedMesh) meshes.push(o); });
    const geos = [...new Set(meshes.map(m => m.geometry.index))];
    // (a) the tufts: 3 variants of 3 cards each, every card one of the patch's own, moved whole
    const src = Fd.g.attributes.position.array, cardsOf = [];
    for (let c = 0; c < 12; c++) cardsOf.push(Array.from(src.slice(c * 12, c * 12 + 12)));
    let tuftsOk = 0, nT = 0; const seen = new Set();
    for (const m of meshes) { const P = m.geometry.attributes.position.array, I = m.geometry.index.array; if (seen.has(I)) continue; seen.add(I); nT++;
      // its cards: groups of 4 vertices; each must equal a source card less ONE translation shared by the tuft
      let tx = null, tz = null, good = I.length === 3 * 6 && P.length === 3 * 12;
      for (let k = 0; good && k < 3; k++) { const v = Array.from(P.slice(k * 12, k * 12 + 12));
        const match = cardsOf.find(cd => { const dx = cd[0] - v[0], dz = cd[2] - v[2]; if (tx !== null && (Math.abs(dx - tx) > 1e-4 || Math.abs(dz - tz) > 1e-4)) return false;
          for (let q = 0; q < 12; q += 3) if (Math.abs(cd[q] - v[q] - dx) > 1e-4 || Math.abs(cd[q + 1] - v[q + 1]) > 1e-4 || Math.abs(cd[q + 2] - v[q + 2] - dz) > 1e-4) return false; return true; });
        if (!match) good = false; else if (tx === null) { tx = match[0] - v[0]; tz = match[2] - v[2]; } }
      if (good) tuftsOk++; }
    const nV = Fd.CR.get().variants;   // (the tuft shapes a draw: a dial, 2 since G2567)
    ok(nT === nV && tuftsOk === nV, '8a the reed is cut into ' + nV + ' tufts of 3 of its own cards, each card unbent, the tuft moved whole to its foot', tuftsOk + ' of ' + nT + ' tufts');
    // (b) the length: the cut box's at the cut length, the meadow's about the type's median
    const hOf = (m, i) => Math.hypot(m.instanceMatrix.array[i * 16 + 4], m.instanceMatrix.array[i * 16 + 5], m.instanceMatrix.array[i * 16 + 6]) * 100;
    const S = Fd.CR.get(), cutH = [], wildH = [], cols = [];
    for (const m of meshes) for (let i = 0; i < m.userData.n; i++) { const x = m.instanceMatrix.array[i * 16 + 12], z = m.instanceMatrix.array[i * 16 + 14];
      // (the meadow's median read under the eye, where the cells hold the whole stream: a far cell keeps the TALL tufts first - the size fade)
      ((x > 21 && x < 43 && z > -19 && z < 19) ? cutH : (Math.hypot(x, z) < 5) ? wildH : []).push(hOf(m, i));
      cols.push([m.instanceColor.array[i * 3], m.instanceColor.array[i * 3 + 1], m.instanceColor.array[i * 3 + 2]]); }
    const med = a => a.slice().sort((p, q) => p - q)[a.length >> 1];
    const Hc = Math.max(S.minH || 0, S.cutH);   // (16 Nov eve, the user: "no grass should be smaller than 30 cm" - the mown height is floored at minH)
    ok(cutH.length > 20 && cutH.every(h => h > Hc * Math.exp(-2.6 * S.cutSigma) && h < Hc * Math.exp(2.6 * S.cutSigma)) && Math.abs(med(wildH) / 0.30 - 1) < 0.15,
       '8b cut where the premises say (' + Hc + ' m: cutH ' + S.cutH + ' floored at minH ' + S.minH + ', uniform), the meadow about its 0.30 m', cutH.length + ' cut, median ' + (cutH.length ? med(cutH).toFixed(3) : '-') + '; ' + wildH.length + ' wild, median ' + (wildH.length ? med(wildH).toFixed(3) : '-'));
    // (c) the colour: the ground's over the tinted texel (no texel mean in node: 0.4), within the tuft-to-tuft swing
    ok(cols.length > 0 && cols.every(c => [0, 1, 2].every(k => Math.abs(c[k] / (Fd.GM[k] / 0.4 * S.match) - 1) <= S.vary + 1e-6)), '8c each tuft wears the ground\'s drawn colour (x match over the tinted texel)', cols.length + ' tufts');
    // (h) THE DARKEST TUFT (17 Nov, the user: the dead grass "almost black"): with the floor at 0.1, every tuft's albedo (x the texel mean
    // 0.4) is lifted above the ground's own (0.0545 x match here) and stays at or under the floor
    { const lum = c => 0.4 * (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]), raw = cols.map(lum);
      Fd.CR.set({ minAlb: 0.1 }); for (let i = 0; i < 4; i++) Fd.CR.update();
      const L = []; Fd.CR.root.traverse(o => { if (o.isInstancedMesh && o.userData.coverKind === 'cover') for (let i = 0; i < (o.userData.n === undefined ? o.count : o.userData.n); i++) L.push(lum([o.instanceColor.array[i * 3], o.instanceColor.array[i * 3 + 1], o.instanceColor.array[i * 3 + 2]])); });
      const rMax = raw.length ? Math.max(...raw) : NaN, lMin = L.length ? Math.min(...L) : NaN, lMax = L.length ? Math.max(...L) : NaN;
      ok(L.length > 0 && lMin > rMax * 1.1 && lMax <= 0.1 + 1e-6, '8h the darkest tuft: a tuft coloured by dark ground is lifted toward the floor and never past it',
         'ground at most ' + rMax.toFixed(4) + ' -> ' + lMin.toFixed(4) + '..' + lMax.toFixed(4) + ' (floor 0.1), ' + L.length + ' tufts');
      Fd.CR.set({ minAlb: 0 }); for (let i = 0; i < 4; i++) Fd.CR.update(); }
    // (d) the tiers: from 60 m up the cells hold a prefix; down at 2 m they are planted again and only ADD
    const keyOf = (m, i) => m.instanceMatrix.array[i * 16 + 12].toFixed(4) + ',' + m.instanceMatrix.array[i * 16 + 14].toFixed(4);
    const posSet = () => { const s = new Set(); Fd.CR.root.traverse(o => { if (o.isInstancedMesh) for (let i = 0; i < o.userData.n; i++) s.add(keyOf(o, i)); }); return s; };
    // the tufts that DRAW from this eye (the field's fade and size fade, every instance planted - the truncation aside)
    const fs0 = Fd.CR.fadeSet(), LF = Fd.ctx.TREE_LEAF;
    const drawnSet = () => { const [near, reach, taper, agl] = LF.fade(undefined, undefined, undefined, undefined, fs0), [sk, href, smax] = LF.fadeSize(null, null, fs0), band = LF.grow(null, null, null)[1], e = Fd.camera.position, s = new Set();
      Fd.CR.root.traverse(o => { if (!o.isInstancedMesh) return; const M = o.instanceMatrix.array, A = o.geometry.getAttribute('aRand').array;
        for (let i = 0; i < o.userData.n; i++) { let d = Math.hypot(M[i * 16 + 12] - e.x, M[i * 16 + 13] - e.y, M[i * 16 + 14] - e.z);
          d /= 1 + (Math.min(smax, Math.max(0.05, Math.hypot(M[i * 16 + 4], M[i * 16 + 5], M[i * 16 + 6]) / href)) - 1) * sk;
          const t = Math.max(0, Math.min(1, (d - near) / Math.max(1, reach - near))); if (Math.pow(1 - t, 1 + 2 * taper) * agl * (1 + band) > A[i]) s.add(keyOf(o, i)); } });
      return s; };
    const near0 = posSet(), drawn0 = drawnSet();
    Fd.camera.position.set(0, 60, 0); Fd.camera.updateMatrixWorld(); Fd.CR.replant(); for (let i = 0; i < 4; i++) Fd.CR.update();
    const high = posSet();
    Fd.camera.position.set(0, 2, 0); Fd.camera.updateMatrixWorld(); for (let i = 0; i < 8; i++) Fd.CR.update();
    const low = posSet(), drawnL = drawnSet();
    ok(high.size > 0 && high.size < low.size && [...high].every(k => low.has(k)) && [...low].every(k => near0.has(k)),
       '8d tiered planting: the far eye holds a prefix of the stream, the near eye only adds to it', high.size + ' at 60 m -> ' + low.size + ' at 2 m (planted fresh from 2 m: ' + near0.size + ')');
    ok(drawn0.size > 0 && drawn0.size === drawnL.size && [...drawn0].every(k => drawnL.has(k)), '8d ...and what DRAWS is the same picture as a ring planted fresh from there', drawnL.size + ' drawn both ways');
    // (e) its truncation, exact under the size fade
    const L = Fd.ctx.TREE_LEAF, fs = Fd.CR.fadeSet ? Fd.CR.fadeSet() : null;
    const Fx = fs ? fadeCheck(Fd, fs, L.fadeSize(null, null, fs)[0], L.fadeSize(null, null, fs)[1], L.fadeSize(null, null, fs)[2]) : { meshes: 0, cut: 0, bad: 1 };
    ok(Fx.meshes > 0 && Fx.bad === 0, '8e the field\'s truncation leaves out only tufts its own fade (and size fade) collapses', Fx.cut + ' left out, ' + Fx.bad + ' that would draw');
    // (f) THE ROOT GRADIENT (G2571; VEG-ROOT 9 Nov: ON by default, every small plant): the reed's compiled program reads the ring's own
    // uRoot - the cover's row (0.6, MID) by default, live A -> B -> A (0.6 -> 0.5 -> 0.6) - and every other faded material of the first ring
    // carries a uRoot of its own: rocks, debris and bushes the identity (no shade on bushes), a grass or flower its level's row (never the reed's object),
    // so a cache-hit program never keeps another material's state (the cached-program uniforms trap); the law after the map's tint
    { const reed = meshes[0] && meshes[0].material, rnd = () => { Fd.CR.update(); Fd.R.render(Fd.scene, Fd.camera); }, uR = () => { const p = Fd.R.properties.get(reed); return p && p.uniforms && p.uniforms.uRoot; };
      rnd(); const a0 = uR(), x0 = a0 ? a0.value.x : NaN;
      Fd.CR.set({ root: 0.5 }); rnd(); const x1 = uR() ? uR().value.x : NaN;
      Fd.CR.set({ root: 0.6 }); rnd(); const x2 = uR() ? uR().value.x : NaN;
      // (12 Nov: the key's weight is the TINTED mean's r/g - the reed's real texel mean, r/g 1.72, tinted to sat 0.24: ~1.09, never the raw 1.72)
      const tm0 = reed && reed.userData.texMean; if (reed) reed.userData.texMean = [0.15, 0.087, 0.029]; rnd(); const kw = uR() ? uR().value.w : NaN;
      if (reed) { if (tm0) reed.userData.texMean = tm0; else delete reed.userData.texMean; } rnd();
      const kwOk = kw > 0.9 && kw < 1.3 && Math.abs(kw - 0.15 / 0.087) > 0.3;
      let others = 0, othersOk = 0; Bt.R.render(Bt.scene, Bt.camera);
      Bt.CR.root.traverse(o => { if (!(o.isInstancedMesh || o.isBatchedMesh) || !o.material || !o.material.userData.fade || o.userData.coverKind === 'cover') return;
        const p = Bt.R.properties.get(o.material); others++; const k = o.userData.coverKind, u = p && p.uniforms && p.uniforms.uRoot;
        if (u && u !== a0 && ((k === 'rock' || k === 'debris') ? u.value.x === 0 : k === 'shrub' ? Math.abs(u.value.x - 0.764) < 1e-6 : true)) othersOk++; });   // (17 Nov: the bushes MID)
      const fsOk = Fd.B.links.some(l => l.fs && l.fs.indexOf('diffuseColor.rgb *= min(vRoot, 1.0);') >= 0 && l.vs && l.vs.indexOf('vRoot = 1.0 - uRoot.x + uRoot.x * position.y') >= 0 && l.vs.indexOf('if (uRoot.w > 0.0) { float _rk = smoothstep(') > l.vs.indexOf('vRoot = 1.0 - uRoot.x + uRoot.x * position.y'));   // (12 Nov: the key AFTER the law, or the law overwrites it)
      // (VEG-LOOK: the field ships 1, was 0.6, and the bushes' MID goes 0.41 of the way to 1, 0.764 - the user's picks of 20 Dec, live)
      ok(a0 && Math.abs(x0 - 1) < 1e-6 && x1 === 0.5 && Math.abs(x2 - 0.6) < 1e-6 && others > 0 && othersOk === others && fsOk && kwOk,
         '8f the root gradient: the reed reads the field\'s uRoot (1 -> 0.5 -> 0.6 live), every other faded material its own (rocks identity; the bushes MID and 0.41 of the way to 1), the vertex law in the program with the field keyed by colour',
         'x ' + [x0, x1, x2].join(' -> ') + ', ' + othersOk + ' of ' + others + ' others right, key weight ' + (+kw).toFixed(3)); }
  }
}

// 8g THE LAKE'S EDGE (G2572; the user: "the lakes seem to clear the grass within a few metres"): dry land the island's 10 m grid calls
// LAKE (1) - its bank - takes the nearest land code round it and grows the field's grass; the sea (0) keeps nothing
{ let L = null, S0 = null;
  try { L = fieldRing({ codeAt: x => (x > 30 && x < 34 ? 1 : 2), mixAt: cd => (cd >= 2 ? 'grassland' : null) });
        S0 = fieldRing({ codeAt: x => (x > 30 && x < 34 ? 0 : 2), mixAt: cd => (cd >= 2 ? 'grassland' : null) }); } catch (e) { ok(false, '8g the field plants by a lake', (e && e.message || String(e)).slice(0, 200)); }
  if (L && S0) {
    const inBand = W => { let n = 0; W.CR.root.traverse(o => { if (!o.isInstancedMesh) return; const M = o.instanceMatrix.array; for (let i = 0; i < o.userData.n; i++) { const x = M[i * 16 + 12]; if (x > 30.5 && x < 33.5) n++; } }); return n; };
    const nl = inBand(L), ns = inBand(S0);
    ok(nl > 0 && ns === 0, '8g a lake-coded bank grows grass (the nearest land code), a sea-coded band none', nl + ' tufts on the lake band, ' + ns + ' on the sea band'); } }

// 9 FOREST-EDGE's BAND (the user 16 Nov; the spec of 25 Oct): on the open side of a forest edge the ring plants the edge's bushes
// from 1 m in to 3 m out and its weeds from 3 to 6 m out, on their own hashes (every other species' instances the same as with
// the band off), and nothing of it with BIOMES.edgeOn false. A straight edge at x = 60 (the forest east of it)
function edgeRing(on) {
  const B = boot(), { THREE, ctx } = B;
  B.load(path.join('src', 'viewer', 'trees.js'));
  const t = new THREE.Texture(); t.image = { width: 4, height: 4 };
  const cols = [{ name: 'raspberry', kind: 'shrub', place: { hMin: 0.6, hMax: 1.4 } }, { name: 'flower_fireweed', kind: 'cover', place: { size: 1.2 } },
    { name: 'tuft', kind: 'cover', place: { density: 0.3, size: 0.3 } }];
  const H = { raspberry: 1, flower_fireweed: 1.2, tuft: 0.4 }, built = new Map();
  const treeList = () => cols.map(c => ({ key: c.name + '_m', col: c, sub: { bb: [-0.5, 0, -0.5, 0.5, H[c.name], 0.5], h: H[c.name] } }));
  const treeBuild = (T, key) => { if (built.has(key)) return built.get(key); const n = key.replace(/_m$/, ''), g = new THREE.BoxGeometry(1, H[n], 1); g.translate(0, H[n] / 2, 0);
    const b = { parts: [{ geo: g, mat: new THREE.MeshStandardMaterial({ map: t }) }] }; built.set(key, b); return b; };
  ctx.TREE_PACK = { collections: cols };
  const K = { edgeShrubIn: 0.5, edgeShrubOut: 3, edgeWeedOut: 6, edgeShrubDens: 0.2, edgeWeedDens: 0.25 };   // the outward trees' reach R = 10 m here
  const mix = { species: { tuft: { density: 0.3 } }, forest: { cover: 1, reach: 220 } };
  const BIO = { mixAt: () => 'mix', mixOf: () => mix, knobs: () => K, edgeOn: on, edgeReachAt: () => 10, edgeReachMax: () => 15 };
  const world = { terrainH: () => 0, waterH: () => -10, island: null };
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.5, 5000); camera.position.set(40, 3, 0); camera.lookAt(80, 0, 0); camera.updateMatrixWorld();
  B.load(path.join('src', 'viewer', 'cover_ring.js'));
  const CR = ctx.COVER_RING.make(THREE, { scene: new THREE.Scene(), world, camera, treeBuild, treeList, LEAF: ctx.TREE_LEAF, BIO, GF: null,
    biomeAt: () => 'mix', codeAt: () => 1, okAt: () => true, edgeD: (x, z) => x - 60 });
  CR.set({ batch: false, budgetMs: 1e9, blockBudget: 1e9, grow: 0 });
  for (let i = 0; i < 4; i++) CR.update();
  const xs = { shrub: [], cover: [] };
  CR.root.traverse(o => { if (!o.isInstancedMesh) return; const M = o.instanceMatrix.array, k = o.userData.coverKind, h = (o.geometry.boundingBox || (o.geometry.computeBoundingBox(), o.geometry.boundingBox)).max.y;
    for (let i = 0, n = o.userData.n === undefined ? o.count : o.userData.n; i < n; i++) (xs[k] || (xs[k] = [])).push([M[i * 16 + 12], h]); });
  return xs;
}
{ let on = null, off = null;
  try { on = edgeRing(true); off = edgeRing(false); } catch (e) { ok(false, '9 the edge band plants', (e && e.message || String(e)).slice(0, 200)); }
  if (on && off) {
    const sh = on.shrub || [], weeds = (on.cover || []).filter(([x, h]) => h > 1), tuftsOn = (on.cover || []).filter(([x, h]) => h < 1).length, tuftsOff = (off.cover || []).filter(([x, h]) => h < 1).length;
    const shOk = sh.length > 20 && sh.every(([x]) => x >= 47 - 1e-6 && x <= 55 + 1e-6), wdOk = weeds.length > 20 && weeds.every(([x]) => x >= 44 - 1e-6 && x <= 47 + 1e-6);   // the edge at x 60, R 10: bushes 5-13 m out, weeds 13-16
    ok(shOk && wdOk && !(off.shrub || []).length && !(off.cover || []).some(([x, h]) => h > 1) && tuftsOn === tuftsOff,
       '9 FOREST-EDGE: past the outward trees (R 10 m) the bushes stand from 5 to 13 m out, the weeds from 13 to 16 m out, nothing with the band off, the cell\'s other species untouched',
       sh.length + ' bushes in x ' + (sh.length ? Math.min(...sh.map(e => e[0])).toFixed(1) + '..' + Math.max(...sh.map(e => e[0])).toFixed(1) : '-') + ', ' + weeds.length + ' weeds in x ' +
       (weeds.length ? Math.min(...weeds.map(e => e[0])).toFixed(1) + '..' + Math.max(...weeds.map(e => e[0])).toFixed(1) : '-') + '; tufts ' + tuftsOn + ' / ' + tuftsOff + ' off'); } }

// 10 THE WORLD EDITOR'S VEGETATION KNOBS (WORLD-RAIL-VEG 16 Nov, the user: every new world setting editable in the world editor):
//   a. BIOMES.setKnobs lays the editor's knobs over the shipped (and drops them back), the dials ride it, tuned() is what the look saves;
//   b. the planters read the ground's LIVE knobs (BIOMES.ground: the splat the editor's split sliders move) under the editor's own;
//   c. the edge's distance field re-lays its cells when the editor moves the cell / tile / margin, and only then;
//   d. the cover ring's reshape re-builds a shaped species' cards from its pack row (the alpine shrubs' rows), and nothing else's
{
  const BIOMES = require(path.join(__dirname, '..', 'src', 'core', '28c_biomes.js'));
  const B = BIOMES.make({ biomes: { map: { 2: 'heath', 19: 'subalpine' }, mixes: { heath: { species: {} }, subalpine: { species: {} } } } });
  const K0 = B.knobs();
  const t1 = B.setKnobs({ subH0: 300, edgeMin: 0.8, subOn: false });
  const aOk = B.knobs().subH0 === 300 && B.knobs().edgeMin === 0.8 && B.subOn === false && t1.subH0 === 300 && t1.subOn === false && t1.edgeOn === true && !('subOn' in B.user);
  B.setKnobs({ subH0: null, subOn: true }); const aBack = B.knobs().subH0 === K0.subH0 && B.knobs().edgeMin === 0.8 && B.subOn === true;
  B.setKnobs(null); const aNull = B.knobs().edgeMin === K0.edgeMin && !Object.keys(B.user).length;
  ok(aOk && aBack && aNull, '10a the biomes\' knobs: the editor\'s over the shipped, back by null, the dials apart', 'subH0 ' + K0.subH0 + ' -> 300 -> ' + B.knobs().subH0 + ', edgeMin ' + B.knobs().edgeMin);
  // b: rock at 25 degrees is cliff only when the split starts under 25
  const r0 = B.codeOf(6, 25, 0, 0.5); B.ground = () => ({ cliffLo: 10, cliffHi: 20 }); const r1 = B.codeOf(6, 25, 0, 0.5);
  B.setKnobs({ cliffLo: 30, cliffHi: 40 }); const r2 = B.codeOf(6, 25, 0, 0.5); B.setKnobs(null); B.ground = null;
  ok(r0 === 6 && r1 === 12 && r2 === 6, '10b the split: the ground\'s live knobs reach the planters, the editor\'s own over them', 'shipped ' + r0 + ', live split ' + r1 + ', editor ' + r2);
  // c
  let calls = 0; const at = B.edgeField((x, z) => { calls++; return x > 60; });
  const d6 = at(70, 0), n6 = calls; calls = 0; at(80, 0); const nSame = calls;
  B.setKnobs({ subH0: 500 }); calls = 0; at(70, 0); const nSub = calls; B.setKnobs({ subH0: null });
  B.setKnobs({ edgeCell: 2 }); calls = 0; const d2 = at(70, 0), n2 = calls; B.setKnobs(null);
  const want = c => { const M = Math.ceil(K0.edgeMargin / c), n = Math.round(K0.edgeTile / c) + 2 * M; return n * n; };
  ok(n6 === want(6) && nSame === 0 && nSub === 0 && n2 === want(2) && Math.abs(d6 - 10) < 3.1 && Math.abs(d2 - 10) < 1.1,
     '10c the edge field re-lays on a cell / tile / margin move, and only then', 'cell 6: ' + n6 + ' reads, d ' + d6.toFixed(2) + '; another knob ' + nSub + ' reads; cell 2: ' + n2 + ' reads, d ' + d2.toFixed(2));
}
{ let res = null;
  try {
    const Bt = boot(), { THREE, ctx } = Bt;
    // a picture species needs an <img> (three's TextureLoader): a stand-in that never loads
    ctx.document = { createElementNS: () => ({ style: {}, addEventListener() {}, removeEventListener() {}, setAttribute() {} }) };
    Bt.load(path.join('src', 'viewer', 'trees.js'));
    const cols = [{ name: 'alp', kind: 'cover', maps: ['alp.png'], place: { shape: 'carpet', size: 1, density: 0.5 }, tint: { alpha: 0.3 } },
      { name: 'tuft', kind: 'cover', place: { density: 0.3, size: 0.3 } }];
    const built = new Map();
    const treeList = () => [{ key: 'tuft_m', col: cols[1], sub: { bb: [-0.5, 0, -0.5, 0.5, 0.4, 0.5], h: 0.4 } }];
    const treeBuild = (T, key) => { if (built.has(key)) return built.get(key); const g = new THREE.BoxGeometry(1, 0.4, 1); g.translate(0, 0.2, 0);
      const b = { parts: [{ geo: g, mat: new THREE.MeshStandardMaterial() }] }; built.set(key, b); return b; };
    ctx.TREE_PACK = { collections: cols };
    const mix = { species: { alp: { density: 0.5 }, tuft: { density: 0.3 } }, forest: { cover: 1, reach: 220 } };
    const BIO = { mixAt: () => 'mix', mixOf: () => mix };
    const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.5, 5000); camera.position.set(0, 3, 0); camera.lookAt(60, 0, 0); camera.updateMatrixWorld();
    Bt.load(path.join('src', 'viewer', 'cover_ring.js'));
    const CR = ctx.COVER_RING.make(THREE, { scene: new THREE.Scene(), world: { terrainH: () => 0, waterH: () => -10, island: null }, camera, treeBuild, treeList, LEAF: ctx.TREE_LEAF, BIO, GF: null,
      biomeAt: () => 'mix', codeAt: () => 1, okAt: () => true });
    CR.set({ batch: false, budgetMs: 1e9, blockBudget: 1e9, grow: 0 });
    const grow = () => { for (let i = 0; i < 4; i++) CR.update(); };
    // the shaped species' meshes are the ones on its picture (a texture map); the tufts' have none
    const census = () => { const o = { geos: new Set(), alp: 0, tuft: 0, cut: null, top: 0 };
      CR.root.traverse(m => { if (!m.isInstancedMesh) return; const n = m.userData.n === undefined ? m.count : m.userData.n; if (!n) return;
        if (!m.material.map) { o.tuft += n; return; }
        o.alp += n; o.geos.add(m.geometry.attributes.position); o.cut = m.material.alphaTest;
        const P = m.geometry.attributes.position; let top = 0; for (let i = 0; i < P.count; i++) top = Math.max(top, P.getY(i)); o.top = top; });
      return o; };
    grow(); const a = census();
    cols[0].tint.alpha = 0.12; cols[0].place.tilt = 30; const r = CR.reshape('alp'); grow(); const b = census();
    res = { a, b, r, shapes: CR.shapes(), none: CR.reshape('nope') };
  } catch (e) { ok(false, '10d the shaped cards re-build', (e && e.message || String(e)).slice(0, 200)); }
  if (res) {
    const { a, b } = res, aG = [...a.geos], bG = [...b.geos];
    ok(res.r && !res.none && res.shapes.join() === 'alp' && a.alp > 0 && b.alp === a.alp && a.tuft === b.tuft && a.cut === 0.3 && b.cut === 0.12 && !bG.some(g => aG.includes(g)) && Math.abs(a.top - b.top) > 1e-3,
       '10d the cover ring\'s reshape: a shaped species\' cards re-built from its row (cut, tilt), the same instances, every other species as it was',
       a.alp + ' -> ' + b.alp + ' cards, cut ' + a.cut + ' -> ' + b.cut + ', top ' + a.top.toFixed(3) + ' -> ' + b.top.toFixed(3) + ', tufts ' + a.tuft + ' / ' + b.tuft + ', shapes [' + res.shapes.join() + ']'); } }


// 11 THE ALPINE GROUND (MOUNTAIN-VEG, the user 16 Nov: the mountain tops are "patches of bushes, weeds, moss carpets, and a lot rocks
// ... identify where it would be likely to have quite a few rocks dispersed"): a rock row's `exposed` keeps its rocks where the soil is
// likely bare - on a ridge (x < 60 here: the ground convex) - and drops most of them on the flat (x > 60); exposed 0 keeps both alike
function rockRing(exposed) {
  const B = boot(), { THREE, ctx } = B;
  B.load(path.join('src', 'viewer', 'trees.js'));
  const t = new THREE.Texture(); t.image = { width: 4, height: 4 };
  const cols = [{ name: 'rocks', kind: 'rock', place: {} }];
  const built = new Map();
  const treeList = () => cols.map(c => ({ key: c.name + '_m', col: c, sub: { bb: [-0.5, 0, -0.5, 0.5, 0.6, 0.5], h: 0.6 } }));
  const treeBuild = (T, key) => { if (built.has(key)) return built.get(key); const g = new THREE.BoxGeometry(1, 0.6, 1); g.translate(0, 0.3, 0);
    const b = { parts: [{ geo: g, mat: new THREE.MeshStandardMaterial({ map: t }) }] }; built.set(key, b); return b; };
  ctx.TREE_PACK = { collections: cols };
  const mix = { species: { rocks: { proportion: 1, exposed } }, forest: { cover: 1, reach: 220, rocks: 60 } };
  const BIO = { mixAt: () => 'mix', mixOf: () => mix, knobs: () => ({}), edgeOn: false };
  // x < 60: a ridge running along z (a parabola across x, period 24 m: convex on its crests), x > 60: flat
  const ridge = (x, z) => x < 60 ? -0.06 * Math.pow(((x % 24) + 24) % 24 - 12, 2) : 0;
  const world = { terrainH: ridge, waterH: () => -10, island: null };
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.5, 5000); camera.position.set(60, 3, 0); camera.lookAt(60, 0, 40); camera.updateMatrixWorld();
  B.load(path.join('src', 'viewer', 'cover_ring.js'));
  const CR = ctx.COVER_RING.make(THREE, { scene: new THREE.Scene(), world, camera, treeBuild, treeList, LEAF: ctx.TREE_LEAF, BIO, GF: null,
    biomeAt: () => 'mix', codeAt: () => 1, okAt: () => true });
  CR.set({ batch: false, budgetMs: 1e9, blockBudget: 1e9, grow: 0 });
  for (let i = 0; i < 4; i++) CR.update();
  const xs = [];
  CR.root.traverse(o => { if (!o.isInstancedMesh || o.userData.coverKind !== 'rock') return; const M = o.instanceMatrix.array;
    for (let i = 0, n = o.userData.n === undefined ? o.count : o.userData.n; i < n; i++) xs.push(M[i * 16 + 12]); });
  const band = (lo, hi) => xs.filter(x => x >= lo && x < hi).length;
  return { ridge: band(0, 60), flat: band(60, 120) };
}
{ let a = null, b = null;
  try { a = rockRing(0); b = rockRing(0.85); } catch (e) { ok(false, '11 the exposed rocks plant', (e && e.message || String(e)).slice(0, 200)); }
  if (a && b) ok(a.ridge > 20 && a.flat > 20 && Math.abs(a.ridge - a.flat) / a.flat < 0.35 && b.ridge > 0.55 * a.ridge && b.flat < 0.35 * a.flat,
    '11 THE ALPINE GROUND: a rock row\'s exposed keeps its rocks on the ridge and drops most on the flat; exposed 0 keeps both alike',
    'exposed 0: ridge ' + a.ridge + ', flat ' + a.flat + ' | exposed 0.85: ridge ' + b.ridge + ', flat ' + b.flat); }

// 12 THE WATER PLANTS (MOUNTAIN-VEG, the user 17 Nov: "the addition of some water plants could really blend things together"): the
// lakeshore's rows with onWater are planted by the water band ON the lake - in their band out from the drawn line, in their depth, at
// the water's level - and never by the land's loop
function waterRing() {
  const B = boot(), { THREE, ctx } = B;
  ctx.document = { createElementNS: () => ({ style: {}, addEventListener() {}, removeEventListener() {}, setAttribute() {} }) };
  B.load(path.join('src', 'viewer', 'trees.js'));
  const cols = [{ name: 'water_lily', kind: 'cover', maps: ['lily.png'], place: { shape: 'float', size: 2, aspect: 1, vary: 0.06 }, tint: { alpha: 0.4 } },
    { name: 'tuft', kind: 'cover', place: { density: 0.3, size: 0.3 } }];
  const built = new Map();
  const treeList = () => [{ key: 'tuft_m', col: cols[1], sub: { bb: [-0.5, 0, -0.5, 0.5, 0.4, 0.5], h: 0.4 } }];
  const treeBuild = (T, key) => { if (built.has(key)) return built.get(key); const g = new THREE.BoxGeometry(1, 0.4, 1); g.translate(0, 0.2, 0);
    const b = { parts: [{ geo: g, mat: new THREE.MeshStandardMaterial() }] }; built.set(key, b); return b; };
  ctx.TREE_PACK = { collections: cols };
  const shore = { species: { water_lily: { proportion: 1, density: 0.3, patch: 0, onWater: [1, 14], depth: [0.08, 1.8] }, tuft: { density: 0.3 } }, forest: { cover: 1 } };
  const land = { species: { tuft: { density: 0.3 } }, forest: { cover: 1, reach: 220 } };
  const BIO = { SHORE: 18, mixAt: c => (c === 18 ? 'shore' : 'land'), mixOf: m => (m === 'shore' ? shore : land), knobs: () => ({}), edgeOn: false, shoreHere: x => x > 54 && x < 60 };
  // the lake from x 60 (the drawn line), its bed 0.1 m deeper a metre out, the water at 0
  const world = { terrainH: x => (x > 60 ? -(x - 60) * 0.1 : (60 - x) * 0.05), waterH: () => -10, island: null };
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.5, 5000); camera.position.set(50, 3, 0); camera.lookAt(90, 0, 0); camera.updateMatrixWorld();
  B.load(path.join('src', 'viewer', 'cover_ring.js'));
  const CR = ctx.COVER_RING.make(THREE, { scene: new THREE.Scene(), world, camera, treeBuild, treeList, LEAF: ctx.TREE_LEAF, BIO, GF: null,
    biomeAt: () => 'land', codeAt: () => 1, okAt: x => x < 60, lakeSD: x => x - 60, waterY: x => (x > 59 ? 0 : null) });
  CR.set({ batch: false, budgetMs: 1e9, blockBudget: 1e9, grow: 0 });
  for (let i = 0; i < 4; i++) CR.update();
  const lily = []; let padGeo = null;
  CR.root.traverse(o => { if (!o.isInstancedMesh || o.userData.coverKind !== 'cover' || !(o.material && o.material.map)) return; const M = o.instanceMatrix.array;
    for (let i = 0, n = o.userData.n === undefined ? o.count : o.userData.n; i < n; i++) lily.push([M[i * 16 + 12], M[i * 16 + 13]]);
    if (!padGeo) { const G = o.geometry, I = G.index, P = G.getAttribute('position'), U = G.getAttribute('uv'); let area = 0, up = true;
      const v = k => new THREE.Vector3().fromBufferAttribute(P, k), nt = I ? I.count / 3 : 0;
      for (let t = 0; t < nt; t++) { const a = v(I.getX(t * 3)), b = v(I.getX(t * 3 + 1)), c = v(I.getX(t * 3 + 2)), n = b.sub(a).cross(c.sub(a)); area += n.length() / 2; if (n.y <= 0) up = false; }
      padGeo = { tris: nt, uv: U ? U.count : 0, up: nt > 0 && up, area }; } });
  return { lily, padGeo, stat: CR.stat ? CR.stat() : {} };
}
{ let r = null;
  try { r = waterRing(); } catch (e) { ok(false, '12 the water plants plant', (e && e.message || String(e)).slice(0, 200)); }
  if (r) { const L = r.lily, xs = L.map(p => p[0]), ys = L.map(p => p[1]);
    // depth 0.08-1.8 m on a 0.1 m/m bed: x 60.8-78; the band 1-14 m out: x 61-74
    ok(L.length > 20 && xs.every(x => x >= 61 - 1e-6 && x <= 74 + 1e-6) && ys.every(y => Math.abs(y) < 1e-6),
       '12 THE WATER PLANTS: the lily pads stand on the lake, 1-14 m out from the drawn line within their depth, at the water\'s level - none on the land',
       L.length + ' pads, x ' + (L.length ? Math.min(...xs).toFixed(1) + '..' + Math.max(...xs).toFixed(1) : '-') + ', y ' + (L.length ? Math.min(...ys).toFixed(3) + '..' + Math.max(...ys).toFixed(3) : '-'));
    // (VEG-NIGHT 23 Nov: 9 600 pads planted and none drawn for six days - the float quad's uv and index sat inside a comment)
    const g = r.padGeo;
    ok(g && g.tris === 2 && g.uv === 4 && g.up && g.area > 0.1,
       '12b THE WATER PLANTS ARE DRAWN: the pad\'s float quad is two triangles facing the sky, with its picture\'s uv',
       g ? 'tris ' + g.tris + ', uv ' + g.uv + ', up ' + g.up + ', area ' + g.area.toFixed(2) + ' m2' : 'no pad mesh'); } }
// 13 THE ROCKS' OWN RING (MOUNTAIN-VEG, the user 17 Nov: "rock should be visible for a little while ... a bit further"): layer
// 'rocks' plants the rock rows' rocks at least rockSplit m tall (the model's height x its scale) on the cover ring's own cells and
// stream, and the cover ring under that split keeps the rest: together EXACTLY the cover ring's rocks alone - no rock twice, none lost
function splitRings() {
  const B = boot(), { THREE, ctx } = B;
  B.load(path.join('src', 'viewer', 'trees.js'));
  const t = new THREE.Texture(); t.image = { width: 4, height: 4 };
  const cols = [{ name: 'rocks', kind: 'rock', place: {} }, { name: 'sticks', kind: 'debris', place: {} }];
  const built = new Map();
  const treeList = () => cols.map(c => ({ key: c.name + '_m', col: c, sub: { bb: [-0.5, 0, -0.5, 0.5, 0.6, 0.5], h: 0.6 } }));
  const treeBuild = (T, key) => { if (built.has(key)) return built.get(key); const g = new THREE.BoxGeometry(1, 0.6, 1); g.translate(0, 0.3, 0);
    const b = { parts: [{ geo: g, mat: new THREE.MeshStandardMaterial({ map: t }) }] }; built.set(key, b); return b; };
  ctx.TREE_PACK = { collections: cols };
  const mix = { species: { rocks: { proportion: 1 }, sticks: { proportion: 1 } }, forest: { cover: 1, reach: 220, rocks: 30, debris: 10 } };
  const BIO = { mixAt: () => 'mix', mixOf: () => mix, knobs: () => ({}), edgeOn: false };
  const world = { terrainH: () => 0, waterH: () => -10, island: null };
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.5, 5000); camera.position.set(0, 3, 0); camera.lookAt(0, 0, 40); camera.updateMatrixWorld();
  B.load(path.join('src', 'viewer', 'cover_ring.js'));
  const ring = (layer, split) => { const R = ctx.COVER_RING.make(THREE, { scene: new THREE.Scene(), world, camera, treeBuild, treeList, LEAF: ctx.TREE_LEAF, BIO, GF: null, layer,
      biomeAt: () => 'mix', codeAt: () => 1, okAt: () => true });
    R.set({ batch: false, budgetMs: 1e9, blockBudget: 1e9, grow: 0, maxCells: 1e5, rockSplit: split }); for (let i = 0; i < 4; i++) R.update();
    const o = { rock: [], debris: 0, layer: R.layer };
    R.root.traverse(m => { if (!m.isInstancedMesh) return; const M = m.instanceMatrix.array, n = m.userData.n === undefined ? m.count : m.userData.n;
      for (let i = 0; i < n; i++) { const x = M[i * 16 + 12], z = M[i * 16 + 14]; if (Math.abs(x) > 150 || Math.abs(z) > 150) continue;
        if (m.userData.coverKind === 'rock') o.rock.push(x.toFixed(3) + ',' + z.toFixed(3) + ',' + Math.hypot(M[i * 16 + 4], M[i * 16 + 5], M[i * 16 + 6]).toFixed(4)); else o.debris++; } });
    return o; };
  return { all: ring(undefined, 0), small: ring(undefined, 0.6), big: ring('rocks', 0.6) };
}
{ let r = null;
  try { r = splitRings(); } catch (e) { ok(false, '13 the rocks’ own ring plants', (e && e.message || String(e)).slice(0, 200)); }
  if (r) { const A = new Set(r.all.rock), S = new Set(r.small.rock), G = new Set(r.big.rock);
    const both = [...S].filter(k => G.has(k)).length, lost = [...A].filter(k => !S.has(k) && !G.has(k)).length, extra = [...S, ...G].filter(k => !A.has(k)).length;
    const bigOk = r.big.rock.every(k => +k.split(',')[2] * 0.6 >= 0.6 - 1e-3), smallOk = r.small.rock.every(k => +k.split(',')[2] * 0.6 < 0.6 + 1e-3);
    ok(A.size > 100 && S.size > 20 && G.size > 20 && !both && !lost && !extra && bigOk && smallOk && r.big.debris === 0 && r.small.debris > 0 && r.big.layer === 'rocks',
       '13 THE ROCKS’ OWN RING: it plants the rocks at least rockSplit m tall (no debris), the cover ring the smaller ones - together exactly the cover ring’s rocks alone',
       'alone ' + A.size + ' | small ' + S.size + ' + big ' + G.size + ', twice ' + both + ', lost ' + lost + ', extra ' + extra + ', debris ' + r.small.debris + ' / ' + r.big.debris); } }
// 14 THE ALPINE ROCKS (MOUNTAIN-VEG, the user 22 Nov: "a lot more rocks in the alpine section ... rocks are a bit like trees" and "not to
// land very easily on mountain tops"): a mix's forest.rockUp [h0, h1, k] multiplies its rocks above the band (and fades the exposed rule);
// the rocks' own ring registers each landed cell's big rocks as ONE trunk-law hit set (world.treeHits) and drops it with the cell;
// the runs ask ?alprocks=1 / =0 outright, so the check holds whichever default a branch ships (the lab: off).
// WS-279 (13 Dec, the user's "important", train 5): THE ROCKS ARE SOLID IN THE ORDINARY GAME - a rock standing 0.30 m or more out of the
// ground is a hit set with or without ?alprocks (which keeps only the alpine multiplication); a low one (its top under 0.30 m) is not;
// and with the premises there, no rock's FOOTPRINT reaches a stand pad (17 m), its way out (6.5 m each side) or a pavement
function alpRing(height, off, o) {
  o = o || {};
  const B = boot(), { THREE, ctx } = B;
  ctx.location = { search: off ? '?alprocks=0' : '?alprocks=1' };   // (MOUNTAIN-VEG 23 Nov: the lab's default is OFF unless ?alprocks=1 - the 'on' runs ask for it, as a player of the lab would)
  // (L40U, A0 1 Dec: green-6 moved 29_obstacles' box footprint onto CORE_MATH (the deterministic trig), defined in 00_registry -
  //  the harness loaded 29_obstacles alone and threw 'CORE_MATH is not defined'; the registry first, as the page loads them)
  B.load(path.join('src', 'core', '00_registry.js'));
  B.load(path.join('src', 'viewer', 'trees.js')); B.load(path.join('src', 'core', '29_obstacles.js'));
  const t = new THREE.Texture(); t.image = { width: 4, height: 4 };
  const cols = [{ name: 'rocks', kind: 'rock', place: {} }];
  const built = new Map();
  const RH = o.h || 1.2;   // the model's height (14b: a 0.2 m one stays under the law at any size)
  const treeList = () => cols.map(c => ({ key: c.name + '_m', col: c, sub: { bb: [-0.5, 0, -0.5, 0.5, RH, 0.5], h: RH } }));
  const treeBuild = (T, key) => { if (built.has(key)) return built.get(key); const g = new THREE.BoxGeometry(1, RH, 1); g.translate(0, RH / 2, 0);
    const b = { parts: [{ geo: g, mat: new THREE.MeshStandardMaterial({ map: t }) }] }; built.set(key, b); return b; };
  ctx.TREE_PACK = { collections: cols };
  const mix = { species: { rocks: { proportion: 1, exposed: 0.85 } }, forest: { cover: 1, reach: 220, rocks: 20, rockUp: [700, 950, 1.5] } };
  const BIO = { mixAt: () => 'mix', mixOf: () => mix, knobs: () => ({}), edgeOn: false };
  const TH = require('vm').runInContext('TREE_HITS.make()', ctx);   // (a top-level const: visible to the context's scripts, not as ctx's own property)
  const world = { terrainH: () => height, waterH: () => -10, island: null, treeHits: TH };
  if (o.premises) world.premises = o.premises;
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.5, 5000); camera.position.set(0, height + 3, 0); camera.lookAt(0, height, 40); camera.updateMatrixWorld();
  B.load(path.join('src', 'viewer', 'cover_ring.js'));
  const R = ctx.COVER_RING.make(THREE, { scene: new THREE.Scene(), world, camera, treeBuild, treeList, LEAF: ctx.TREE_LEAF, BIO, GF: null, layer: 'rocks',
    biomeAt: () => 'mix', codeAt: () => 1, okAt: () => true });
  R.set({ batch: false, budgetMs: 1e9, blockBudget: 1e9, grow: 0, maxCells: 1e5, rockSplit: 0.1, reach: 120 }); for (let i = 0; i < 4; i++) R.update();
  let n = 0; const at = [], M4 = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), SC = new THREE.Vector3();
  R.root.traverse(m => { if (m.isInstancedMesh && m.userData.coverKind === 'rock') { const k = m.userData.n === undefined ? m.count : m.userData.n; n += k;
    for (let i = 0; i < k; i++) { m.getMatrixAt(i, M4); M4.decompose(P, Q, SC); at.push([P.x, P.z, Math.max(SC.x, SC.z)]); } } });
  const sets = TH.keys().filter(k => /^rocks0?:/.test(k)).length, cyl = TH.count, alp = R.alp;
  R.replant(); const after = TH.keys().filter(k => /^rocks0?:/.test(k)).length;
  return { n, sets, cyl, after, alp, at };
}
{ let lo = null, hi = null, off = null;
  try { lo = alpRing(0); hi = alpRing(1000); off = alpRing(1000, true); } catch (e) { ok(false, '14 the alpine rocks plant', (e && e.message || String(e)).slice(0, 200)); }
  if (lo && hi && off) ok(hi.n > 2.5 * lo.n && off.n < 1.2 * lo.n && hi.sets > 0 && hi.cyl > hi.n * 0.5 && hi.after === 0 && off.sets > 0 && off.cyl > off.n * 0.5 && hi.alp === true && off.alp === false,
    '14 THE ALPINE ROCKS: above the band the rocks multiply (and the flat keeps more); each landed cell’s rocks are ONE hit set dropped with the cell, WS-279: with or without ?alprocks',
    'rocks low ' + lo.n + ' / high ' + hi.n + ' / high off ' + off.n + '; hit sets ' + hi.sets + ' (' + hi.cyl + ' cylinders), after replant ' + hi.after + ', off ' + off.sets + ' (' + off.cyl + ' cylinders)'); }
// 14b WS-279: a rock whose top stands under 0.30 m (a 0.2 m model buried 0.45: at most 0.2 x 1.42 (sizeVar) x 1.3 (the near
// cells' grow) x 0.55 = 0.20 m out; a 0.4 m one reached 0.41 m and 17 of its 169 rocks were rightly solid) is no obstacle; the ones above are
{ let low = null; try { low = alpRing(1000, true, { h: 0.2 }); } catch (e) { ok(false, '14b the low rocks plant', (e && e.message || String(e)).slice(0, 200)); }
  if (low) ok(low.n > 0 && low.sets === 0 && low.cyl === 0, '14b WS-279: a rock standing under 0.30 m out of the ground is no obstacle', 'rocks ' + low.n + ', hit sets ' + low.sets + ', cylinders ' + low.cyl); }
// 14c WS-279 (rock_census.js --strips, 13 Dec: ~10 rocks on w3's stand pad, 2 on its way out, 2 over a road): with the premises there,
// no rock's footprint (half its widest extent x its scale: 0.5 m x s here) reaches the stand's 17 m, its way out's 6.5 m or a pavement
// (pavedNear with that reach); the rocks elsewhere stand as they did
{ const ST = { x: 20, z: 30 }, WAY = [[60, 30], [60, -40]], PZ = -60;
  const prem = { runways: [{ site: { stand: ST, taxiOut: WAY } }], pavedNear: (x, z, m) => Math.abs(z - PZ) < 4 + m ? { d: 4 - Math.abs(z - PZ), id: 'r1', kind: 'road', cls: 'paved' } : null };
  const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz; let t = ((x - a[0]) * dx + (z - a[1]) * dz) / L2; t = Math.max(0, Math.min(1, t)); return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz); };
  let free = null, kept = null; try { free = alpRing(0, true); kept = alpRing(0, true, { premises: prem }); } catch (e) { ok(false, '14c the rocks plant with premises', (e && e.message || String(e)).slice(0, 200)); }
  if (free && kept) {
    const L = [[ST.x, ST.z]].concat(WAY);
    const bad = k => { const R = 0.5 * k[2]; if (Math.hypot(k[0] - ST.x, k[1] - ST.z) < 17 + R) return 'stand'; for (let q = 1; q < L.length; q++) if (segD(k[0], k[1], L[q - 1], L[q]) < 6.5 + R) return 'way';
      return Math.abs(k[1] - PZ) < 4 + R ? 'paved' : null; };
    const was = free.at.filter(bad).length, now = kept.at.filter(bad);
    ok(was > 0 && now.length === 0 && kept.n === free.n - was && kept.sets > 0,
      '14c WS-279: no rock’s footprint on the stand pad, its way out or a pavement; every other rock where it was',
      'rocks ' + free.n + ' -> ' + kept.n + ', in the way before ' + was + ', after ' + now.length + (now.length ? ' (' + now.slice(0, 3).map(k => bad(k) + ' ' + k[0].toFixed(1) + ',' + k[1].toFixed(1)).join('; ') + ')' : '')); } }
// 15 WS-117 (the user 29 Nov: the ferns, the lake borders and the new bushes "do not respond well to terraforming of the runways"
// and "do not get effectively excluded from polygons with vegetation exclusion"): ctx.vegOut(x, z) - the 'no trees' polygons, the
// renderer's premTreeEx - keeps the bushes (the edge band's and the rows'), the shaped bushes' cards and the fern (reed_marsh) out,
// asked after the draws: the grass and the flowers stand where they stood, in it and out of it, and everything outside it is the
// same. Then the ground moves (a terraform) and the cells over it replant: every root on the new ground (within 5 cm)
function exclRing(o) { o = o || {};   // (o.shipped: the beds at the shipped cut, not the fixture's 1; o.fern: the fern row's extra keys - 15e)
  const B = boot(), { THREE, ctx } = B;
  B.load(path.join('src', 'viewer', 'trees.js'));
  ctx.document = { createElementNS: () => ({ style: {}, addEventListener() {}, removeEventListener() {}, setAttribute() {} }) };   // the flower's picture: an <img> that never loads
  const t = new THREE.Texture(); t.image = { width: 4, height: 4 };
  const cols = [{ name: 'raspberry', kind: 'shrub', place: { hMin: 0.6, hMax: 1.4 } }, { name: 'flower_fireweed', kind: 'cover', maps: ['fireweed.png'], place: { size: 1.2 } },
    { name: 'grass_tuft', kind: 'cover', place: { density: 0.3, size: 0.3 } }, { name: 'reed_marsh', kind: 'cover', place: { density: 0.08, size: 0.6 } }];
  const H = { raspberry: 1, flower_fireweed: 1.2, grass_tuft: 0.4, reed_marsh: 0.6 }, built = new Map();
  const treeList = () => cols.map(c => ({ key: c.name + '_m', col: c, sub: { bb: [-0.5, 0, -0.5, 0.5, H[c.name], 0.5], h: H[c.name] } }));
  const treeBuild = (T, key) => { if (built.has(key)) return built.get(key); const n = key.replace(/_m$/, ''), g = new THREE.BoxGeometry(1, H[n], 1); g.translate(0, H[n] / 2, 0);
    const b = { parts: [{ geo: g, mat: new THREE.MeshStandardMaterial({ map: t }) }] }; built.set(key, b); return b; };
  ctx.TREE_PACK = { collections: cols };
  const K = { edgeShrubIn: 0.5, edgeShrubOut: 3, edgeWeedOut: 6, edgeShrubDens: 0.2, edgeWeedDens: 0.25 };
  const mix = { species: { grass_tuft: { density: 0.3 }, reed_marsh: Object.assign({ density: 0.08 }, o.fern || {}) }, forest: { cover: 1, reach: 220 } };
  const BIO = { mixAt: () => 'mix', mixOf: () => mix, knobs: () => K, edgeOn: true, edgeReachAt: () => 10, edgeReachMax: () => 15 };
  const st = { out: false, h: 0 };
  const world = { terrainH: () => st.h, waterH: () => -10, island: null };
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.5, 5000); camera.position.set(40, 3, 0); camera.lookAt(80, 0, 0); camera.updateMatrixWorld();
  B.load(path.join('src', 'viewer', 'cover_ring.js'));
  const inPoly = (x, z) => Math.abs(z) < 20;   // the 'no trees' polygon: a 40 m band across the forest's edge
  const CR = ctx.COVER_RING.make(THREE, { scene: new THREE.Scene(), world, camera, treeBuild, treeList, LEAF: ctx.TREE_LEAF, BIO, GF: null,
    biomeAt: () => 'mix', codeAt: () => 1, okAt: () => true, edgeD: (x, z) => x - 60, vegOut: (x, z) => st.out && inPoly(x, z) });
  // (31 Dec: the fixture plants the flower and fern beds as before WS-908 - flowerBeds / fernBeds 1 - so every kind the rows name stands in the
  // outline and the strip before the rule; at the quarter beds the edge band left no fireweed there and 15a / 15d had nothing to keep out. The rule is untouched)
  CR.set(Object.assign({ batch: false, budgetMs: 1e9, blockBudget: 1e9, grow: 0 }, o.shipped ? {} : { flowerBeds: 1, fernBeds: 1, fernIn: 1, flowerIn: 1 }, o.set || {}));   // (o.set: 15f's shares)
  const take = () => { for (let i = 0; i < 4; i++) CR.update(); const w = CR.who(), o = []; for (let i = 0; i < w.length; i += 4) o.push({ n: w[i], x: w[i + 1], y: w[i + 2], z: w[i + 3] }); return o; };
  CR.who(true); const A = take();
  st.out = true; CR.replant(); const Bp = take();
  st.h = 1.5; const nBox = CR.replantBox(-40, -40, 120, 40); const C = take();
  st.h = 0; st.out = false; world.stripPlantBlocked = (x, z, reach) => Math.abs(z) < 8 + (reach || 0); CR.replant(); const D = take();   // a strip 16 m wide across it all
  return { A, B: Bp, C, D, nBox, inPoly };
}
{ let r = null;
  try { r = exclRing(); } catch (e) { ok(false, '15 the exclusion ring plants', (e && e.message || String(e)).slice(0, 200)); }
  if (r) {
    const OUT = ['raspberry', 'reed_marsh'], KEEP = ['grass_tuft', 'flower_fireweed'];
    const cnt = (L, f) => { const o = {}; for (const p of L) if (f(p)) o[p.n] = (o[p.n] || 0) + 1; return o; };
    const sig = (L, f) => L.filter(f).map(p => p.n + ':' + p.x.toFixed(2) + ',' + p.z.toFixed(2)).sort().join('|');
    const inA = cnt(r.A, p => r.inPoly(p.x, p.z)), inB = cnt(r.B, p => r.inPoly(p.x, p.z));
    const had = OUT.every(n => (inA[n] || 0) > 3) && KEEP.every(n => (inA[n] || 0) > 3);
    const gone = OUT.every(n => !inB[n]);
    const kept = KEEP.every(n => sig(r.A, p => p.n === n) === sig(r.B, p => p.n === n));
    const outside = sig(r.A, p => !r.inPoly(p.x, p.z)) === sig(r.B, p => !r.inPoly(p.x, p.z));
    ok(had && gone && kept && outside,
      '15a WS-117 A \'NO TREES\' POLYGON keeps the bushes and the fern out (the edge band\'s and the rows\'), the grass and the flowers stand where they stood, outside it nothing moves',
      'in it before ' + JSON.stringify(inA) + ', with it ' + JSON.stringify(inB) + '; grass and flowers the same ' + kept + ', outside the same ' + outside);
    const inBox = p => p.x >= -40 && p.x <= 120 && p.z >= -40 && p.z <= 40, CB = r.C.filter(inBox);   // (the cells over the box replant; the ring's others stand where they stood)
    const rootOf = p => p.n === 'reed_marsh' ? 1.45 : 1.5;   // (19 Dec: the fern's foot is 5 cm IN the ground, the user's ask - asked there exactly)
    const dy = CB.reduce((m, p) => Math.max(m, Math.abs(p.y - rootOf(p))), 0);
    ok(r.nBox > 0 && CB.length > 50 && dy < 0.05 && !OUT.some(n => r.C.some(p => p.n === n && r.inPoly(p.x, p.z))),
      '15b WS-117 THE GROUND MOVED (a terraform, 1.5 m up): the cells over it replant on it - every root within 5 cm of the new ground, the polygon still kept',
      r.nBox + ' cells replanted, ' + CB.length + ' plants over the box, the worst root ' + dy.toFixed(3) + ' m off');
    const onA = cnt(r.A, p => Math.abs(p.z) < 8), onD = cnt(r.D, p => Math.abs(p.z) < 8), far = L => sig(L, p => Math.abs(p.z) > 12);
    ok(Object.keys(onA).length === 4 && Object.keys(onD).length === 0 && far(r.A) === far(r.D),
      '15d NO PLANT ON A STRIP (the user 19 Dec: "it should go through everything"): the bush, the fern, the flower and the tuft all stood in the outline without the rule, none with it; 4 m off it nothing moves',
      'before ' + JSON.stringify(onA) + ', with it ' + JSON.stringify(onD));
  } }
// THE USER'S PICK (A0 31 Dec, REDS' proposal): the share of the fern and the flowers kept inside every bed, as the user chose it from the
//   pictures - ONE number each, here and in cover_ring.js's CUT, and 15e's bands and 15f's ladder follow from it (15e checks the two agree)
const USER_FERN_IN = 0.1, USER_FLOWER_IN = 0.25;
// 15e WS-908 WHAT THE PLAYER GETS (A0 31 Dec: 15a / 15d plant the beds as before, so a row of its own guards the shipped cut): the same ring
//   shipped against the beds as before (flowerBeds / fernBeds / fernIn / flowerIn 1), its fern in beds (patch 6). PLANTCUTS-8 (the user 31 Dec
//   12:54: "you misunderstood me. You keep all the beds, but within the beds, 1/10 of the density"; the flowers' quarter read the same way):
//   EVERY bed stands - the 20 m squares that held a fern before still hold one (most of them) - with a tenth of the fern inside and a quarter
//   of the edge's fireweed, and those that stay stand where they stood
{ let s = null, b = null;
  try { s = exclRing({ shipped: true, fern: { patch: 6 } }); b = exclRing({ fern: { patch: 6 } }); } catch (e) { ok(false, '15e the shipped beds plant', (e && e.message || String(e)).slice(0, 200)); }
  if (s && b) {
    const of = (L, n) => L.filter(p => p.n === n);
    const fS = of(s.A, 'reed_marsh'), fB = of(b.A, 'reed_marsh'), wS = of(s.A, 'flower_fireweed').length, wB = of(b.A, 'flower_fireweed').length;
    const rF = fS.length / Math.max(1, fB.length), rW = wS / Math.max(1, wB), sq = L => new Set(L.map(p => Math.floor(p.x / 20) + ',' + Math.floor(p.z / 20)));
    const sqB = sq(fB), sqS = sq(fS), rQ = [...sqB].filter(k => sqS.has(k)).length / Math.max(1, sqB.size);   // (the beds: the squares still holding a fern)
    const pk = p => p.x.toFixed(2) + "," + p.z.toFixed(2), was = new Set(fB.map(pk)), sub = fS.filter(p => was.has(pk(p))).length / Math.max(1, fS.length);   // (plantcuts-4: a quarter of TODAY'S beds - the shipped ferns stand where today's stood)
    const cutS = require('fs').readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'cover_ring.js'), 'utf8'), cm = /fernIn: ([0-9.]+), flowerIn: ([0-9.]+) \};/.exec(cutS), same = !!cm && +cm[1] === USER_FERN_IN && +cm[2] === USER_FLOWER_IN;   // (the shipped CUT = the user's pick)
    ok(same && fB.length > 200 && wB > 8 && sub > 0.98 && rF > 0.5 * USER_FERN_IN && rF < 1.8 * USER_FERN_IN && rW > 0.48 * USER_FLOWER_IN && rW < 1.6 * USER_FLOWER_IN && sqB.size >= 6 && rQ > 0.5,
      '15e WS-908 THE SHIPPED BEDS (the user 31 Dec 12:54: "You keep all the beds, but within the beds, 1/10 of the density"): every bed stands, USER_FERN_IN of the fern and USER_FLOWER_IN of the flowers inside (the shipped CUT the same), those that stay where they stood',
      'CUT ' + (cm ? cm[1] + ' / ' + cm[2] : 'not found') + ' vs the pick ' + USER_FERN_IN + ' / ' + USER_FLOWER_IN + '; fern ' + fB.length + ' -> ' + fS.length + ' (x' + rF.toFixed(2) + ', ' + (100 * sub).toFixed(1) + ' % where today\'s stood), squares with a fern ' + sqB.size + ' -> ' + sqS.size + ' (' + (100 * rQ).toFixed(0) + ' % kept); fireweed ' + wB + ' -> ' + wS + ' (x' + rW.toFixed(2) + ')');
  } }
// 15f PLANTCUTS-10 THE SHARES NEST (A0 31 Dec, the user's fern ladder: a fern stood at 0.1, went at 0.05, came back at 0.025): each fern is
//   kept by its own position's fixed hash against fernIn, so what stands at a thinner share stands at every thicker one - 0.025 inside 0.05
//   inside 0.1 (the shipped) - on the same spots, and every bed's ladder only ever takes plants away
{ let L = null;
  try { L = [USER_FERN_IN, USER_FERN_IN / 2, USER_FERN_IN / 4].map(k => exclRing({ shipped: true, fern: { patch: 6 }, set: { fernIn: k } }).A.filter(p => p.n === 'reed_marsh')); } catch (e) { ok(false, '15f the shares plant', (e && e.message || String(e)).slice(0, 200)); }
  if (L) {
    const pk = p => p.x.toFixed(2) + ',' + p.z.toFixed(2), inside = (a, b) => { const S_ = new Set(b.map(pk)); return a.filter(p => S_.has(pk(p))).length / Math.max(1, a.length); };
    const n = L.map(l => l.length), i1 = inside(L[1], L[0]), i2 = inside(L[2], L[1]);
    ok(n[0] > 2 && n[0] > n[1] && n[1] > n[2] && n[2] > 0 && i1 === 1 && i2 === 1,
      '15f PLANTCUTS-10 THE SHARES NEST: every fern at a quarter of the pick stands at half of it, every one at half at the pick (USER_FERN_IN ' + USER_FERN_IN + '), on the same spot',
      'ferns ' + n.join(' > ') + '; half inside the pick: ' + (100 * i1).toFixed(1) + ' %, a quarter inside half: ' + (100 * i2).toFixed(1) + ' %');
  } }
// 16 WS-118 THE CUT TEST (the user 30 Nov, the red bushes at the Fishing Village Strip: "a lot of harsh cuts into the red bushes ... like
// the original texture has been cut straight to be projected onto its sprite ... Only sprites with the full texture are allowed"):
//   a. every shaped card (carpet, cluster, crown) draws its WHOLE picture - each card's u is 0 or 1 and its v runs 0 to 1, no crop;
//   b. every shaped species' picture in the game's pack keeps its top, left and right edge clear at its own cut (tint.alpha): no
//      opaque texel on its rectangle's edge, so no card shows a straight cut through the plant (the bottom is the root's, on the ground);
//   c. the baked manifest the game reads (src/viewer/trees_pack.js) and the pack (src/core/trees_pack.json) agree on those pictures and cuts
{ let geo = null;
  try {
    const Bt = boot(), { THREE, ctx } = Bt;
    ctx.document = { createElementNS: () => ({ style: {}, addEventListener() {}, removeEventListener() {}, setAttribute() {} }) };
    Bt.load(path.join('src', 'viewer', 'trees.js'));
    const cols = ['carpet', 'cluster', 'crown'].map(s => ({ name: 'sh_' + s, kind: 'cover', maps: [s + '.png'], place: { shape: s, size: 1, density: 0.3, aspect: 1.2 }, tint: { alpha: 0.75 } }));
    ctx.TREE_PACK = { collections: cols };
    const mix = { species: Object.fromEntries(cols.map(c => [c.name, { density: 0.3 }])), forest: { cover: 1, reach: 220 } };
    const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.5, 5000); camera.position.set(0, 3, 0); camera.lookAt(60, 0, 0); camera.updateMatrixWorld();
    Bt.load(path.join('src', 'viewer', 'cover_ring.js'));
    const CR = ctx.COVER_RING.make(THREE, { scene: new THREE.Scene(), world: { terrainH: () => 0, waterH: () => -10, island: null }, camera, treeBuild: () => null, treeList: () => [], LEAF: ctx.TREE_LEAF,
      BIO: { mixAt: () => 'mix', mixOf: () => mix }, GF: null, biomeAt: () => 'mix', codeAt: () => 1, okAt: () => true });
    CR.set({ batch: false, budgetMs: 1e9, blockBudget: 1e9, grow: 0 });
    for (let i = 0; i < 4; i++) CR.update();
    geo = new Map();
    CR.root.traverse(m => { if (!m.isInstancedMesh || !m.material.map || geo.has(m.geometry)) return; const uv = m.geometry.attributes.uv; let uBad = 0, vLo = 1, vHi = 0;
      for (let i = 0; i < uv.count; i++) { const u = uv.getX(i), v = uv.getY(i); if (u !== 0 && u !== 1) uBad++; vLo = Math.min(vLo, v); vHi = Math.max(vHi, v); }
      // per card (cardInto: (rows + 1) x 2 vertices, u 0 then 1 on each row, v = 1 at its foot down to 0 at its top - flipY false):
      // the card's v from its first row to its last (a whole picture: 1 -> 0)
      // and the card's FOOT (its first row: the picture's bottom, the root's) at the ground - a foot in the air is a straight edge through the bush
      const pos = m.geometry.attributes.position, cards = []; let i = 0, footUp = 0;
      while (i < uv.count) { let j = i; while (j + 2 < uv.count && uv.getX(j + 2) === 0 && uv.getY(j + 2) < uv.getY(j)) j += 2; cards.push([1 - uv.getY(i), 1 - uv.getY(j)]);
        footUp = Math.max(footUp, pos.getY(i), pos.getY(i + 1)); i = j + 2; }
      geo.set(m.geometry, { name: m.material.map.image === undefined ? '?' : '', uBad, vLo, vHi, cards, footUp }); });
  } catch (e) { ok(false, '16a the shaped cards plant', (e && e.message || String(e)).slice(0, 200)); }
  if (geo) { const G = [...geo.values()], crop = G.reduce((s, g) => s + g.uBad + g.cards.filter(c => c[0] !== 0 || c[1] !== 1).length, 0), nCards = G.reduce((s, g) => s + g.cards.length, 0);
    const foot = G.reduce((m, g) => Math.max(m, g.footUp), -1);
    ok(G.length >= 3 && crop === 0 && foot <= 0, '16a WS-118 every shaped card (carpet, cluster, crown) draws its WHOLE picture: u 0 or 1, v 0 to 1 on every card - no crop; its foot (the picture bottom, the root) at or under the ground',
      G.length + ' shapes, ' + nCards + ' cards, ' + crop + ' cropped, the highest foot ' + foot.toFixed(3) + ' m'); }
  const fs = require('fs'), zlib = require('zlib'), ROOT = path.join(__dirname, '..');
  const readPNG = buf => { let p = 8, w = 0, h = 0, ct = 0, bd = 0; const idat = [];
    while (p < buf.length) { const len = buf.readUInt32BE(p), type = buf.toString('ascii', p + 4, p + 8);
      if (type === 'IHDR') { w = buf.readUInt32BE(p + 8); h = buf.readUInt32BE(p + 12); bd = buf[p + 16]; ct = buf[p + 17]; } else if (type === 'IDAT') idat.push(buf.subarray(p + 8, p + 8 + len)); p += 12 + len; }
    if (ct !== 6 || bd !== 8) return { w, h, ct, bd, data: null };
    const raw = zlib.inflateSync(Buffer.concat(idat)), stride = w * 4, out = Buffer.alloc(w * h * 4);
    for (let y = 0; y < h; y++) { const f = raw[y * (stride + 1)], src = y * (stride + 1) + 1, dst = y * stride;
      for (let x = 0; x < stride; x++) { const a = x >= 4 ? out[dst + x - 4] : 0, b = y > 0 ? out[dst - stride + x] : 0, c = (x >= 4 && y > 0) ? out[dst - stride + x - 4] : 0; let v = raw[src + x];
        if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1; else if (f === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); v += (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c); }
        out[dst + x] = v & 255; } }
    return { w, h, ct, bd, data: out }; };
  const PJ = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'core', 'trees_pack.json'), 'utf8'));
  const SH = ['carpet', 'cluster', 'crown'], shaped = PJ.collections.filter(c => c.maps && c.maps.length && c.place && SH.includes(c.place.shape));
  const bad = [], seen = []; let n = 0;
  for (const c of shaped) { const cut = Math.round(255 * (c.tint && c.tint.alpha > 0 ? c.tint.alpha : 0.5));
    for (const u of c.maps) { n++; const f = path.join(ROOT, u); if (!fs.existsSync(f)) { bad.push(u + ' missing'); continue; }
      const I = readPNG(fs.readFileSync(f)); if (!I.data) { bad.push(u + ' not 8-bit RGBA'); continue; }
      const A = (x, y) => I.data[(y * I.w + x) * 4 + 3]; let top = 0, left = 0, right = 0;
      for (let x = 0; x < I.w; x++) if (A(x, 0) >= cut) top++;
      for (let y = 0; y < I.h; y++) { if (A(0, y) >= cut) left++; if (A(I.w - 1, y) >= cut) right++; }
      seen.push(u.split('/').pop().split('.')[0] + ' ' + I.w + 'x' + I.h);
      if (top || left || right) bad.push(u.split('/').pop() + ' cut at ' + cut + ': top ' + top + ' left ' + left + ' right ' + right); } }
  ok(n >= 6 && !bad.length, '16b WS-118 every shaped species\' picture keeps its top, left and right edge clear at its own cut - the whole plant on the card, no straight cut',
    n + ' pictures (' + seen.join(', ') + ')' + (bad.length ? '; ' + bad.join('; ') : ''));
  const JS = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'trees_pack.js'), 'utf8'), off = [];
  for (const c of shaped) { const i = JS.indexOf('{"name":"' + c.name + '"'), row = i >= 0 ? JS.slice(i, JS.indexOf('\n', i)) : '';
    if (!row) { off.push(c.name + ' not baked'); continue; }
    for (const u of c.maps) if (row.indexOf(u.split('/').pop()) < 0) off.push(c.name + ' ' + u.split('/').pop());
    if (c.tint && row.indexOf('"alpha":' + c.tint.alpha) < 0) off.push(c.name + ' alpha ' + c.tint.alpha); }
  ok(shaped.length >= 4 && !off.length, '16c the baked manifest the game reads (trees_pack.js) and the pack agree on the shaped pictures and their cuts', shaped.length + ' species' + (off.length ? '; ' + off.join('; ') : '')); }
// 16d WS-127 VOLUME NORMALS (the user 30 Nov: the red and yellow bushes "shade really odd and flat"): a shaped card's normal was its
// own plane bent half way up - the bush one flat tone. With vol 1 (CARD_DEF.vol, or place.vol) each vertex's normal leans out of the
// bush's dome: its sideways part follows the vertex's own side of the bush (the rim faces out, the top the sky); vol 0 is the card's
// own normal - no lean out of the bush at all. vol 1 is the default since the user's pick (1 Dec, the bush sheet's column TL1). Free: geometry normals, no texture, no new program
{ let res = null;
  try {
    const Bt = boot(), { THREE, ctx } = Bt;
    ctx.document = { createElementNS: () => ({ style: {}, addEventListener() {}, removeEventListener() {}, setAttribute() {} }) };
    Bt.load(path.join('src', 'viewer', 'trees.js'));
    const cols = ['carpet', 'crown'].map(s => ({ name: 'vn_' + s, kind: 'cover', maps: [s + '.png'], place: { shape: s, size: 1, density: 0.3, aspect: 1.2 }, tint: { alpha: 0.75 } }));
    ctx.TREE_PACK = { collections: cols };
    const mix = { species: Object.fromEntries(cols.map(c => [c.name, { density: 0.3 }])), forest: { cover: 1, reach: 220 } };
    const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.5, 5000); camera.position.set(0, 3, 0); camera.lookAt(60, 0, 0); camera.updateMatrixWorld();
    Bt.load(path.join('src', 'viewer', 'cover_ring.js'));
    const CR = ctx.COVER_RING.make(THREE, { scene: new THREE.Scene(), world: { terrainH: () => 0, waterH: () => -10, island: null }, camera, treeBuild: () => null, treeList: () => [], LEAF: ctx.TREE_LEAF,
      BIO: { mixAt: () => 'mix', mixOf: () => mix }, GF: null, biomeAt: () => 'mix', codeAt: () => 1, okAt: () => true });
    CR.set({ batch: false, budgetMs: 1e9, blockBudget: 1e9, grow: 0 });
    // per shape: the correlation of a vertex's side (x, z over the bush's reach) with its normal's sideways part, and the lowest up part
    const read = () => { for (let i = 0; i < 4; i++) CR.update(); const out = {};
      CR.root.traverse(m => { if (!m.isInstancedMesh || !m.material.map) return; const g = m.geometry, P = g.attributes.position, N = g.attributes.normal; let sxy = 0, sxx = 0, syy = 0, upLo = 1;
        for (let i = 0; i < P.count; i++) { for (const [p, n] of [[P.getX(i), N.getX(i)], [P.getZ(i), N.getZ(i)]]) { sxy += p * n; sxx += p * p; syy += n * n; } upLo = Math.min(upLo, N.getY(i)); }
        const k = m.material.map.image === undefined ? 'x' : String(out.__n = (out.__n || 0) + 1); out[k + ':' + P.count] = { corr: sxy / Math.sqrt(Math.max(1e-9, sxx * syy)), upLo }; });
      delete out.__n; return Object.values(out); };
    // (the user 1 Dec, the bush sheet: column TL1 - vol 1 is the default; vol 0 is the card's own normal, bent up)
    const v1 = read(), d0 = CR.cardDef(); CR.cardDef({ vol: 0 }); const v0 = read(); CR.cardDef({ vol: 1 }); const v1b = read();
    // 16e: the shaped material's own compile hook on a stand-in shader (its three hooks chained: the fade's, the flowers' colour, the shape's)
    let mat = null; CR.root.traverse(m => { if (!mat && m.isInstancedMesh && m.material.map) mat = m.material; });
    const sh = { vertexShader: '#include <begin_vertex>\n#include <beginnormal_vertex>\n#include <project_vertex>\n', fragmentShader: '#include <map_fragment>\n#include <normal_fragment_maps>\n#include <lights_fragment_end>\n#include <dithering_fragment>\n', uniforms: {} };
    try { mat.onBeforeCompile(sh, {}); } catch (e) { sh.err = e.message; }
    res = { v0, v1, v1b, d0, sh, look: CR.cardLook ? CR.cardLook() : null, LEAF: ctx.TREE_LEAF };
  } catch (e) { ok(false, '16d the volume normals plant', (e && e.message || String(e)).slice(0, 200)); }
  if (res) { const lo = L => Math.min(...L.map(o => o.corr)), hi = L => Math.max(...L.map(o => Math.abs(o.corr))), up = L => Math.min(...L.map(o => o.upLo));
    ok(res.d0.vol === 1 && res.v0.length >= 2 && res.v1.length >= 2 && hi(res.v0) < 0.35 && lo(res.v1) > 0.6 && up(res.v0) > 0.6 && JSON.stringify(res.v1b) === JSON.stringify(res.v1),
      '16d WS-127 volume normals: vol 1 (THE DEFAULT, the user 1 Dec) leans every shaped bush\'s normals out of its dome (side with side), vol 0 is the card\'s own - and back to the default exactly',
      'default vol ' + res.d0.vol + '; vol 1: corr at least ' + lo(res.v1).toFixed(2) + '; vol 0: |corr| at most ' + hi(res.v0).toFixed(2) + ', up at least ' + up(res.v0).toFixed(2) + '; back to 1 the same ' + (JSON.stringify(res.v1b) === JSON.stringify(res.v1))); }
  if (res) { const F = res.sh.fragmentShader || '', U = res.sh.uniforms || {}, L = res.LEAF || {};
    const leafIn = !!L.terms && F.indexOf(L.terms) >= 0 && U.uWrap === (L.uniforms || {}).uWrap && U.uSSS === (L.uniforms || {}).uSSS && !!U.uLeaf;
    const specOff = /reflectedLight\.directSpecular \*= uCardSpec; reflectedLight\.indirectSpecular \*= uCardSpec;/.test(F) && U.uCardSpec && U.uCardSpec.value === 0;
    ok(!res.sh.err && leafIn && specOff && res.look && res.look.leaf === 1 && res.look.spec === 0,
      '16e WS-127 the shaped cards light as the old bushes (the leaves\' wrap and sun-through, the same TREE_LEAF dials) with NO specular, direct or the environment\'s (the user: "delete the specular")',
      (res.sh.err ? 'hook threw ' + res.sh.err + '; ' : '') + 'leaf terms in ' + leafIn + ', specular x uCardSpec ' + specOff + ', look ' + JSON.stringify(res.look)); } }
// 17 WS-064 THE ROOT'S FLOOR (the user 30 Nov ~11:05: "If it's too dark, then don't darken it anymore ... it could very well be the dead
// grass ... there's a point it shouldn't cross"): the SHIPPED fragment line (TREE_LEAF.rootFloorFs) run on four tufts - its GLSL read
// as JS (vec3 -> an array, *= on rgb -> a scale). A dead tuft already under the floor is not darkened; a green one darkened by its root
// stops AT the floor; one the root leaves over the floor and one with no root are untouched; floor 0 is the old law (black returns)
{ let r = null;
  try {
    const B = boot(), { ctx } = B; B.load(path.join('src', 'viewer', 'trees.js'));
    const L = ctx.TREE_LEAF, fs = L && L.rootFloorFs;
    if (!fs) throw new Error('no TREE_LEAF.rootFloorFs (the floor is not in this build)');
    const js = fs.replace(/float /g, 'let ').replace(/vec3\(([^)]*)\)/g, '[$1]').replace(/diffuseColor\.rgb \*= ([^;]+);/g, 'diffuseColor.rgb = diffuseColor.rgb.map(v => v * ($1));');
    const run = new Function('vRoot', 'uRootFloor', 'diffuseColor', 'clamp', 'dot', 'min', 'max', js + '; return diffuseColor.rgb;');
    const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const lum = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    // a tuft: its own albedo (grey g, the root not yet in), the root's factor vR - the fragment sees g x vR (ROOT_FS ran first)
    const tuft = (g, vR, F) => lum(run(vR, F, { rgb: [g * vR, g * vR, g * vR] }, clamp, dot, Math.min, Math.max));
    const F = L.rootFloor.value;
    r = { F, dead: tuft(0.03, 0.2, F), green: tuft(0.2, 0.1, F), over: tuft(0.2, 0.5, F), none: tuft(0.2, 1, F), deadOld: tuft(0.03, 0.2, 0) };
  } catch (e) { ok(false, '17 the root\'s floor runs', (e && e.message || String(e)).slice(0, 200)); }
  if (r) { const near = (a, b) => Math.abs(a - b) < 1e-6;
    ok(r.F === 0.05 && near(r.dead, 0.03) && near(r.green, 0.05) && near(r.over, 0.1) && near(r.none, 0.2) && near(r.deadOld, 0.006),
      '17 WS-064 THE ROOT\'S FLOOR: the root darkens a tuft down to the floor (' + r.F + ' albedo) and never under; a tuft already under it (the dead grass) is not darkened; the rest untouched; floor 0 = before',
      'dead 0.03 at root 0.2 -> ' + r.dead.toFixed(4) + ' (floor 0: ' + r.deadOld.toFixed(4) + '), green 0.2 at 0.1 -> ' + r.green.toFixed(4) + ', at 0.5 -> ' + r.over.toFixed(4) + ', no root -> ' + r.none.toFixed(4)); } }
// ---- 19 (cover-split-1, 8 Dec; A0's freeze D: the cover's buildCell 17 + 8 ms in one frame) A CELL BUILT OVER FRAMES IS THE SAME CELL.
// The cover's cell is a generator (cover_ring.js cellGen) resumed on each frame's budget: planted on a 0.05 ms budget (a step or two
// an update) it must give the very instances the whole build gives - every rock, stick, shrub and card, matrix, colour and fade
// threshold - in the instanced path and in the batches, and it must have taken many updates (else the budget never split a cell).
{ let s = null, sb = null, wa = null, wb = null;   // (wa / wb: the whole build planted fresh beside it - A and Bt carry checks 2 and 5's eye moves, A the cells kept behind a 150 m step)
  try { s = ring(false, true); sb = ring(true, true); wa = ring(false); wb = ring(true); for (const W of [s, sb, wa, wb]) whole(W); } catch (e) { ok(false, '19 the ring plants on a tiny budget', (e && e.message || String(e)).slice(0, 200)); }
  if (s && sb && wa && wb) {
    const a1 = instanced(wa).all, a2 = instanced(s).all, b1 = batchedRecs(wb).all, b2 = batchedRecs(sb).all, c1 = instanced(wb).all, c2 = instanced(sb).all;
    const cells = wa.CR.stat().built, up = s.CR.splitUpdates, same = (x, y) => x.length === y.length && x.every((v, i) => v === y[i]);
    ok(same(a1, a2) && same(b1, b2) && same(c1, c2) && a1.length > 0 && b1.length > 0 && up > 2 * cells,
      '19 A CELL BUILT OVER FRAMES IS THE SAME CELL: on a 0.05 ms budget the cover plants the very instances of the whole build (instanced ' + a2.length + '/' + a1.length + ', batched ' + b2.length + '/' + b1.length + ')',
      cells + ' cells over ' + up + ' updates');
    const st = s.CR.stat(); ok(!st.pending && st.live === wa.CR.stat().live, '19b nothing is left in the making and the same cells live', 'live ' + st.live + ' / ' + wa.CR.stat().live);
  }
}
// 18. DENSITY-1 (WS-220 / WS-221, 7 Dec): ONE table per 'ground cover' rung (cover_ring.js DENSITY, gfx_settings apply reads it - no
// inline copy), the cuts under 1, and the debris's cut planted: a third-ish of the sticks, the SAME rocks (the user: "sticks yes,
// rocks no"), the tufts untouched (not a grass_ / flower_ row)
{ try {
    const D = A.ctx.COVER_RING.DENSITY, CUT = A.ctx.COVER_RING.CUT;
    const gf = require('fs').readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'gfx_settings.js'), 'utf8');
    ok(D && D.full && D.lean && D.off && D.full.ring && D.full.field && D.lean.ring && D.lean.field && D.off.ring.on === false && D.off.field.off === true
       && ['debris', 'grass', 'flowers'].every(k => CUT[k] > 0 && CUT[k] < 1 && D.full.ring[k] === CUT[k] && D.lean.ring[k] === CUT[k])
       && /COVER_RING\.KINDS\(S\.cover, KF\)/.test(gf) && /cov\.set\(KS\.ring\)/.test(gf) && /fld\.set\(KS\.field\)/.test(gf) && !/tufts: 70 \}/.test(gf),
       '18 density-1: one table per cover rung (full / lean / off: the ring and the field), the cuts under 1 on both rungs, gfx_settings reads it through KINDS (no inline copy)',
       'cut ' + JSON.stringify(CUT) + ', field tufts ' + D.full.field.tufts + ' / ' + D.lean.field.tufts);
    // (STAT.by is the LIVE tally - a replant drops the old cells before it plants - so the counts are read after each planting)
    const plant = o => { A.CR.set(o); for (let i = 0; i < 4; i++) A.CR.update(); return Object.assign({}, A.CR.stat().by); };
    const a1 = plant({ debris: 1 }), b1 = plant({ debris: CUT.debris });
    const s1 = a1.sticks || 0, s2 = b1.sticks || 0, r1 = a1.rocksA || 0, r2 = b1.rocksA || 0;
    ok(s1 > 50 && Math.abs(s2 / s1 - CUT.debris) < 0.12 && r1 > 0 && r1 === r2,
       '18 density-1: the debris cut plants ~' + CUT.debris + ' x the sticks (the rock stream\'s own count) and the same rocks',
       'sticks ' + s1 + ' -> ' + s2 + ' (x' + (s1 ? (s2 / s1).toFixed(2) : '?') + '), rocks ' + r1 + ' -> ' + r2);
    A.CR.set({ debris: CUT.debris });
  } catch (e) { ok(false, '18 density-1 runs', (e && e.message || String(e)).slice(0, 200)); } }
// 18b. COVER-SLIDERS (the user 9 Dec: "sliders per type"): KINDS(rung, factors) at x1 IS the rung's table (ring and field, every key), a
// factor scales its own kind and no other - rocks x0.5 plants ~half the rocks, the same sticks and bushes, and the rock map's plan (rockPlan)
// follows the planting; bushes x0 plants no shrub, the same rocks; tufts x0 turns the field off - and gfx_settings has one row per kind
{ try {
    const CRm = A.ctx.COVER_RING, D = CRm.DENSITY, one = CRm.KINDS('full', {}), half = CRm.KINDS('lean', { grass: 0.5, sticks: 2, flowers: 0, tufts: 0.5, reach: 0.5 });
    const same = (a, b) => Object.keys(a).every(k => a[k] === b[k]);
    ok(same(D.full.ring, one.ring) && one.ring.bushes === 1 && one.ring.rocksK === 1 && same(D.full.field, one.field) && one.rocks.rocksK === 1
       && half.ring.grass === D.lean.ring.grass * 0.5 && half.ring.debris === D.lean.ring.debris * 2 && half.ring.flowers === 0 && half.ring.reach === Math.round(D.lean.ring.reach * 0.5)
       && half.field.tufts === Math.round(D.lean.field.tufts * 0.5) && CRm.KINDS('full', { tufts: 0 }).field.off === true && CRm.KINDS('off', { grass: 2 }).ring.on === false,
       '18b sliders: KINDS at x1 is the rung\'s own table; each factor scales its own key (grass, sticks, flowers, tufts, reach); tufts x0 = no field; the off rung stays off');
    const plant = o => { A.CR.set(o); for (let i = 0; i < 4; i++) A.CR.update(); return Object.assign({}, A.CR.stat().by); };
    const planOf = () => { A.mix.forest.rockMap = true; let n = 0; try { for (let cz = -2; cz <= 2; cz++) for (let cx = -2; cx <= 2; cx++) { const r = A.CR.rockPlan(cx, cz, true); n += r ? r.filter(q => q.p && q.p.kind === 'rock').length : 0; } } finally { delete A.mix.forest.rockMap; } return n; };
    const a = plant({ rocksK: 1, bushes: 1 }), pa = planOf(), b = plant({ rocksK: 0.5 }), pb = planOf(), c = plant({ rocksK: 1, bushes: 0 });
    const R = o => o.rocksA || 0, Sx = o => o.sticks || 0, B = o => (o.bush || 0) + (o.sapling || 0);
    ok(R(a) > 20 && Math.abs(R(b) / R(a) - 0.5) < 0.15 && Sx(b) === Sx(a) && B(b) === B(a) && pa > 0 && Math.abs(pb / pa - 0.5) < 0.15,
       '18b sliders: rocks x0.5 plants ~half the rocks (and the rock map plans ~half), the same sticks and bushes',
       'rocks ' + R(a) + ' -> ' + R(b) + ', plan ' + pa + ' -> ' + pb + ', sticks ' + Sx(a) + ' -> ' + Sx(b) + ', bushes ' + B(a) + ' -> ' + B(b));
    ok(B(a) > 0 && B(c) === 0 && R(c) === R(a) && Sx(c) === Sx(a), '18b sliders: bushes x0 plants no shrub, the same rocks and sticks', 'bushes ' + B(a) + ' -> ' + B(c) + ', rocks ' + R(a) + ' -> ' + R(c));
    // ROCKS-NEW (rocks-1): the clusters keep ~0.4 of the rocks (0.2 .. 0.7 here), the same sticks; the map's plan follows; every new rock
    // 0.9 as bright as itself undarkened, exactly (the user, 19 Dec: "the rocks themselves are too dark now, and that's my fault for asking for
    // darker rocks", then, live: "lighter still is the best setting for the new stones"). Was: half as bright, at most 0.6 a channel - at 0.9 such a
    // ceiling no longer tells a darkened stone from a classic one, so the same stones are planned at rockTone 1 and compared one by one
    const n1 = plant({ rocksK: 1, bushes: 1, rockNew: 1 }), pn = planOf(), tone0 = A.CR.get().rockTone;
    const colsOf = () => { const M = new Map(); A.mix.forest.rockMap = true; try { for (let cz = -2; cz <= 2; cz++) for (let cx = -2; cx <= 2; cx++) for (const q of (A.CR.rockPlan(cx, cz, true) || [])) if (q.p && q.p.kind === 'rock') M.set(q.p.key + '|' + q.x + '|' + q.z, q.col); } finally { delete A.mix.forest.rockMap; } return M; };
    const c9 = colsOf(); plant({ rockTone: 1 }); const c1 = colsOf(); plant({ rockTone: tone0 });
    const darkOk = tone0 === 0.9 && c9.size > 20 && c9.size === c1.size && [...c9].every(([k, v]) => { const u = c1.get(k); return u && v && v.every((x, i) => Math.abs(x - 0.9 * u[i]) < 1e-6); });
    ok(R(n1) / R(a) > 0.2 && R(n1) / R(a) < 0.7 && Sx(n1) === Sx(a) && Math.abs(pn / pa - R(n1) / R(a)) < 0.15 && darkOk,
       '18c new rocks: in clusters ~0.4 of the classic count, the same sticks, the rock map\'s plan the same share, every rock 0.9 as bright as undarkened',
       'rocks ' + R(a) + ' -> ' + R(n1) + ' (x' + (R(n1) / R(a)).toFixed(2) + '), plan ' + pa + ' -> ' + pn + ', sticks ' + Sx(a) + ' -> ' + Sx(n1) + ', dark ' + darkOk);
    plant({ rocksK: 1, bushes: 1, rockNew: 0 });
    const gf = require('fs').readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'gfx_settings.js'), 'utf8');
    ok(!gf.includes('covGrass') && ['covBushes', 'covSticks', 'covRocks', 'covFlowers', 'covTufts', 'covReach', 'rockLook', 'debrisLook'].every(k => gf.includes("'" + k + "'")) && /rockLayerSet\(KS\.rocks\)/.test(gf) && /rm\.replan\(\)/.test(gf),
       '18b sliders: gfx_settings has a row per kind that plants (the grass = the field tufts, bushes, sticks, rocks, flowers; no dead row for the ring grass cards) and the distance; the rocks\' ring and the rock map follow the rocks\' row');
  } catch (e) { ok(false, '18b sliders run', (e && e.message || String(e)).slice(0, 200)); } }
// 18d. DEBRIS-NEW (debris-1): the fallen wood by the trees - a forest east of x = 60 m (ctx.edgeD, + inside): the forest keeps every piece,
// the open ground 45 m and more outside keeps ~0.1 of them and smaller; the rock map's plan reads the same rule; without the edge field it is inert
{ try {
    const E = ring(true, false, { edgeD: (x, z) => x > 60 ? 5 : x - 60 });
    const planD = () => { E.mix.forest.rockMap = true; const o = []; try { for (let cz = -3; cz <= 3; cz++) for (let cx = -3; cx <= 6; cx++) for (const q of (E.CR.rockPlan(cx, cz, true) || [])) if (q.p && q.p.kind === 'debris') o.push(q); } finally { E.mix.forest.rockMap = undefined; } return o; };
    const c0 = planD(); E.CR.set({ debrisNew: 1 }); const c1 = planD(); E.CR.set({ debrisNew: 0 }); const c2 = planD();
    const inF = a => a.filter(q => q.x > 61), open = a => a.filter(q => q.x < 15), mS = a => a.reduce((t, q) => t + q.s, 0) / Math.max(1, a.length);
    const kF = inF(c1).length / Math.max(1, inF(c0).length), kO = open(c1).length / Math.max(1, open(c0).length);
    ok(inF(c0).length > 30 && open(c0).length > 30 && kF === 1 && kO > 0.03 && kO < 0.2 && mS(open(c1)) < mS(open(c0)) && c2.length === c0.length,
       '18d new fallen wood: every piece in the forest, ~0.1 of them (and smaller) 45 m out in the open, the classic back exactly',
       'forest ' + inF(c0).length + ' -> ' + inF(c1).length + ', open ' + open(c0).length + ' -> ' + open(c1).length + ' (x' + kO.toFixed(2) + '), size ' + mS(open(c0)).toFixed(2) + ' -> ' + mS(open(c1)).toFixed(2));
    const N = ring(true, false); N.CR.set({ debrisNew: 1 }); for (let i = 0; i < 4; i++) N.CR.update();
    ok((N.CR.stat().by.sticks || 0) === (A.CR.stat().by.sticks || 0), '18d new fallen wood is inert without the forest edge field (the same sticks)', (N.CR.stat().by.sticks || 0) + ' / ' + (A.CR.stat().by.sticks || 0));
  } catch (e) { ok(false, '18d new fallen wood runs', (e && e.message || String(e)).slice(0, 200)); } }
// 20. COVER-BLACK (10 Dec): the ground cover's rung moved IN FLIGHT. A batch holds the shapes castOf gave it when it was made; lean and full
// have other shadow limits, so after the change a plant asked an old batch for a shape it never had, three read an undefined range on every
// frame and the whole world stayed black until a reload. Held: after any change the ring is the one that BEGAN on that rung - every instance
// with its own shape, the same instances, the same casters - and it draws; the old batches are freed; and the guard alone (the batches kept)
// draws, but is counted and seen here.
{ try {
    const D = A.ctx.COVER_RING.DENSITY, CASTS = ['castMinH', 'castMinDebris', 'castMinShrub'];
    const fs20 = require('fs'), src20 = fs20.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'cover_ring.js'), 'utf8');
    const EX = { _models: cols => [['pebbleA', cols[0], 0.3, 'rockA'], ['bush2', cols[2], 1.3, 'leaf'], ['bush3', cols[2], 0.7, 'leaf']] };   // (a shape that casts on both rungs, on full alone, on neither: one picture)
    const FAST = { budgetMs: 1e9, blockBudget: 1e9, grow: 0 };
    const at = (first, more) => ring(true, false, Object.assign({}, EX, { _first: Object.assign({}, D[first].ring, FAST) }, more));
    const go = (X, rung, o) => { X.CR.set(Object.assign({}, D[rung].ring, FAST, o)); for (let i = 0; i < 4; i++) X.CR.update(); };
    const sig = X => { let none = 0; const out = [], m = new X.THREE.Matrix4(); X.CR.root.traverse(o => { if (!o.isBatchedMesh) return; const by = new Map([...o.userData.geoIds].map(([g, id]) => [id, g]));
      for (let i = 0; i < o._instanceInfo.length; i++) { const q = o._instanceInfo[i]; if (!q.active) continue; const g = by.get(q.geometryIndex); if (!g) none++;
        o.getMatrixAt(i, m); out.push([o.userData.coverKind, o.castShadow ? 1 : 0, q.visible ? 1 : 0, g ? heightOf(g).toFixed(3) : 'NONE'].concat(Array.from(m.elements, v => v.toFixed(3))).join(',')); } });
      return { none, n: out.length, s: out.sort().join('\n') }; };
    const draws = X => { try { X.R.render(X.scene, X.camera); return ''; } catch (e) { return 'the frame throws: ' + e.message; } };
    const BORN = {}; for (const k of ['full', 'lean']) { const X = at(k); BORN[k] = sig(X); BORN[k].batches = X.CR.stat().batches; BORN[k].err = draws(X); }
    const same = (X, rung) => { const e = draws(X), q = sig(X); return e || (q.none ? q.none + ' of ' + q.n + ' without a shape' : '') || (X.CR.stat().noShape ? X.CR.stat().noShape + ' left out by the guard' : '')
      || (q.s !== BORN[rung].s ? 'not the ring that began on ' + rung + ' (' + q.n + ' / ' + BORN[rung].n + ')' : ''); };
    ok(BORN.full.n > 100 && BORN.lean.n > 50 && !BORN.full.err && !BORN.lean.err && CASTS.some(k => D.full.ring[k] !== D.lean.ring[k]), '20 cover-black: the two rungs move a shadow limit, and each draws when the page begins on it',
       BORN.full.n + ' / ' + BORN.lean.n + ' instances, ' + BORN.full.batches + ' / ' + BORN.lean.batches + ' batches; moved: ' + CASTS.filter(k => D.full.ring[k] !== D.lean.ring[k]).join(', '));
    const walk = (list, more) => { const X = at(list[0], more); for (const k of list.slice(1)) go(X, k); return X; };
    for (const L of [['lean', 'full'], ['full', 'lean'], ['off', 'full'], ['lean', 'off', 'full'], ['full', 'off', 'lean'], ['lean', 'full', 'lean', 'off', 'full', 'lean', 'full']]) {
      const e = same(walk(L), L[L.length - 1]); ok(!e, '20a cover ' + L.join(' -> ') + ': the ring that began there, and it draws', e || 'the same'); }
    // a change while a cell is in the making (Perf Lead): a small budget, stopped with one half planted
    for (const [a, b] of [['lean', 'full'], ['full', 'lean']]) { const X = at(a); X.CR.set({ budgetMs: 0.02, density: D[a].ring.density * 1.01 });
      let k = 0; do X.CR.update(); while (!X.CR.stat().pending && ++k < 5000);
      const half = X.CR.stat().pending; go(X, b); const e = same(X, b); ok(half && !e, '20b cover ' + a + ' -> ' + b + ' with a cell half planted', e || 'cell ' + half); }
    // a crash scar between two changes, and taken back
    { const X = at('lean'); X.B.load(path.join('src', 'core', '00_registry.js')); X.B.load(path.join('src', 'core', '34_scar.js'));
      const cut = X.CR.scar([{ k: 'c', x: 20, z: 8, r: 14 }]); X.CR.update(); go(X, 'full'); const e1 = draws(X), q = sig(X); go(X, 'lean'); go(X, 'full'); const e2 = draws(X), q2 = sig(X);
      X.CR.scar(null); for (let i = 0; i < 4; i++) X.CR.update(); const e3 = same(X, 'full');
      ok(!e1 && !e2 && !e3 && q.none + q2.none === 0 && q.n < BORN.full.n && q2.s === q.s, '20c a crash scar, then lean -> full -> lean -> full, then the scar taken back', e1 || e2 || e3 || 'under the scar ' + (BORN.full.n - q.n) + ' fewer; cut ' + JSON.stringify(cut).slice(0, 60)); }
    // ten changes: every batch that was let go is disposed, and the graphics memory is the first visit's
    { const X = at('lean'), gone = new Set(), P = X.THREE.BatchedMesh.prototype, d0 = P.dispose, live = () => { let n = 0; X.CR.root.traverse(o => { if (o.isBatchedMesh) n++; }); return n; }, seen = new Set();
      P.dispose = function () { gone.add(this); return d0.apply(this, arguments); };
      const look = () => X.CR.root.traverse(o => { if (o.isBatchedMesh) seen.add(o); });
      const mem = () => X.R.info.memory.geometries + ' geometries, ' + X.R.info.memory.textures + ' textures';
      let e = '', m1 = ''; try { look(); draws(X); for (let i = 1; i <= 10; i++) { go(X, i % 2 ? 'full' : 'lean'); look(); e = e || draws(X); if (i === 2) m1 = mem(); } } finally { P.dispose = d0; }
      ok(!e && live() === BORN.lean.batches && gone.size === seen.size - live() && gone.size > 0 && mem() === m1, '20d ten changes leak nothing: the old batches freed, the memory of the second change', e || seen.size + ' made, ' + gone.size + ' freed, ' + live() + ' live; ' + m1 + ' -> ' + mem()); }
    // the presets: which changes move a limit (each is one of 20a's walks)
    { const gf = fs20.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'gfx_settings.js'), 'utf8'), C = {};
      for (const p of ['laptop', 'potato', 'retro', 'current', 'gamer', 'ultra']) { const m = new RegExp('^ +' + p + ': +Object\\.assign.*?cover: \'([a-z]+)\'', 'm').exec(gf); C[p] = m && m[1]; }
      const N = Object.keys(C), mv = []; for (const a of N) for (const b of N) if (a !== b && C[a] !== C[b] && C[a] !== 'off' && C[b] !== 'off') mv.push(a + ' -> ' + b);
      ok(N.every(p => D[C[p]]), '20e every preset\'s cover is a rung held above', N.map(p => p + ' ' + C[p]).join(', ') + '; a limit moves at once: ' + (mv.join(', ') || 'none')); }
    // only the three limits: castOf reads no other dial (a fourth would need its place in CAST_KEYS)
    { const c = /const castOf = p =>[\s\S]*?;\n/.exec(src20), r = c ? [...new Set(c[0].match(/\bS\.\w+/g))].map(x => x.slice(2)).sort() : [], K = /const CAST_KEYS = \[([^\]]*)\]/.exec(src20), k = K ? K[1].match(/\w+/g).sort() : [];
      ok(r.length > 0 && r.join() === k.join(), '20f the dials castOf reads are the ones that remake the batches', r.join(', ') + ' / ' + k.join(', ')); }
    // the guard alone: the batches kept (the fault put back) - the frame draws, the plants are counted, and the row above would say so
    { const cutOut = s => { const a = 'if (batches.size && CAST_KEYS.some(k => S[k] !== was[k])) dropBatches();'; if (s.split(a).length !== 2) throw new Error('20g: the line to break is not there'); return s.replace(a, ''); };
      for (const [a, b] of [['lean', 'full'], ['full', 'lean']]) { const X = walk([a, b], { srcEdit: cutOut }), e = draws(X), n = X.CR.stat().noShape || 0;
        ok(!e && n > 0 && sig(X).none === 0 && !!same(X, b), '20g the fault put back, ' + a + ' -> ' + b + ': the guard keeps the picture, and this row sees it', e || n + ' left out; ' + same(X, b)); } }
  } catch (e) { ok(false, '20 cover-black runs', (e && e.stack || String(e)).slice(0, 300)); } }
// 21 VEG-LOOK (WS-393, the user 20 Dec 2026, judged live on a page of sliders): each plant's light and colour as picked, by value, on the
// uniforms its own program takes - the numbers are the user's, so each is written here again. A material's hook is run on a stub shader
{ const near = (a, b, e) => Math.abs(a - b) <= (e || 1e-4), SRC = { vertexShader: ['color_vertex', 'begin_vertex', 'project_vertex', 'beginnormal_vertex', 'defaultnormal_vertex'].map(n => '#include <' + n + '>').join('\n'),
    fragmentShader: ['common', 'map_fragment', 'color_fragment', 'normal_fragment_maps', 'lights_fragment_end'].map(n => '#include <' + n + '>').join('\n') };
  const shade = m => { const sh = { uniforms: {}, vertexShader: SRC.vertexShader, fragmentShader: SRC.fragmentShader }; m.onBeforeCompile(sh, null); return { U: sh.uniforms, F: sh.fragmentShader, key: m.customProgramCacheKey() }; };
  try {   // the field's grass
    const TM = [0.165, 0.096, 0.03], W = fieldRing({ leaf: TM }), { U, F, key } = shade(W.mat), S = W.CR.get(), L = W.ctx.TREE_LEAF;
    ok(near(U.uCrownN.value, 1) && near(U.uFlat.value, 1.05) && near(U.uLight.value, 2 * 1.12 * 1.3 * 0.86) && near(U.uSat.value, 0.15 * 1.58) && near(U.uRootFloor.value, 0.003) && near(U.uRoot.value.x, 1) && near(U.uRoot.value.y, 1.4) && S.root === 1 && S.rootH === 1.4,
      '21a the field grass: smoothness 1, contrast 1.05, brightness x0.86, root 1 over 1.4 of the tuft down to 0.003', [U.uCrownN.value, U.uFlat.value, U.uLight.value.toFixed(4), U.uRoot.value.x, U.uRoot.value.y, U.uRootFloor.value].join(' '));
    const at = F.indexOf(L.grassHoldFs), col = F.indexOf('#include <color_fragment>'), fl = F.indexOf(L.rootFloorFs);
    ok(U.uGH && near(U.uGH.value.x, 1) && near(U.uGH.value.y, 0.43) && col >= 0 && at > col && fl > at && F.split(L.grassHoldFs).length === 2 && /-gh$/.test(key), '21b the grass holds its own colour (1.00, 0.43), once, after the ground\'s colour and before the root\'s floor, a program of its own', key);
    // its law, the shipped line run as JS: a tuft's own lightness kept; brown all the way to the pick's green-yellow; green moved 0.35 of it; 0 = the ground's colour
    const js = L.grassHoldFs.replace(/float /g, 'let ').replace(/vec3 /g, 'let ').replace(/vec3\(/g, 'V(').replace(/_gt \*= ([^;]+);/, '_gt = _gt.map(v => v * ($1));').replace(/diffuseColor\.(r|g|b)\b/g, (m, k) => 'diffuseColor.rgb[' + 'rgb'.indexOf(k) + ']');
    const mixJ = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t), dotJ = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], ssJ = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const run = new Function('diffuseColor', 'uGH', 'V', 'mix', 'dot', 'smoothstep', 'max', js + '; return diffuseColor.rgb;'), hold = (c, x) => run({ rgb: c.slice() }, { x, y: 0.43 }, (...a) => a, mixJ, dotJ, ssJ, Math.max);
    const lum = c => dotJ(c, [0.2126, 0.7152, 0.0722]), brown = [0.10, 0.07, 0.04], green = [0.05, 0.10, 0.03], b = hold(brown, 1), g = hold(green, 1), b0 = hold(brown, 0), T = mixJ([0.6, 1, 0.24], [1.12, 1, 0.28], 0.43), gT = T.map(v => v * lum(green) / lum(T));
    ok(near(lum(b), lum(brown), 1e-6) && near(lum(g), lum(green), 1e-6) && near(b[0] / b[1], T[0] / T[1], 1e-6) && near(b[2] / b[1], T[2] / T[1], 1e-6) && [0, 1, 2].every(i => near(g[i], green[i] + (gT[i] - green[i]) * 0.35, 1e-6) && near(b0[i], brown[i], 1e-9)),
      '21c ...its law: the tuft\'s lightness kept, brown ground all the way to the green-yellow, a green tuft 0.35 of it, 0 = the ground\'s colour', 'brown ' + b.map(v => v.toFixed(4)).join(' ') + ', green ' + g.map(v => v.toFixed(4)).join(' '));
    // the planted colour's divisor: the picture's mean under the pick itself, as the tufts the user judged were planted (a divisor left at the old look plants them at a third)
    const drawn = new Set([W.mat]); W.CR.root.traverse(o => { if (o.isInstancedMesh) drawn.add(o.material); });   // (the wide tufts' picture has a material of its own, GRASS-TRIO: the pick must reach both)
    for (const m of drawn) { m.userData.uHue.value = 0; m.userData.texMean = TM; m.userData.uFlatMean.value = 0.302; } W.CR.replant(); for (let i = 0; i < 4; i++) W.CR.update();   // (the trees' own hue, which every leaf rides, out of the sum; the picture's means as the loader gives them - this harness has no picture to measure)
    const T0 = [TM[0], TM[1], TM[2] - 0.001 * (TM[0] + TM[1])];   // (the hue matrix at hue 0, as the shader has it: its blue row is -0.001, -0.001, 1)
    const y = lum(T0), div = T0.map(v => Math.max(0.02, Math.min(1, (0.302 + (y + (v - y) * 0.15 * 1.58 - 0.302) * 1.05) * 2 * 1.12 * 1.3 * 0.86))), cols = []; W.CR.root.traverse(o => { if (o.isInstancedMesh && o.instanceColor) for (let i = 0; i < (o.userData.n === undefined ? o.count : o.userData.n); i++) cols.push(Array.from(o.instanceColor.array.slice(i * 3, i * 3 + 3))); });
    ok(cols.length > 50 && cols.every(c => c.every((v, k) => Math.abs(v / (W.GM[k] / div[k] * S.match) - 1) <= S.vary + 1e-4)), '21d each tuft is planted over the picked look (its ground / the picture\'s mean at contrast 1.05, brightness x0.86)', cols.length + ' tufts, ' + drawn.size + ' materials, divisor ' + div.map(v => v.toFixed(3)).join(' ') + ', planted / expected ' + [0, 1, 2].map(k => { let a = 9e9, b = 0; for (const c of cols) { const q = c[k] / (W.GM[k] / div[k] * S.match); a = Math.min(a, q); b = Math.max(b, q); } return a.toFixed(3) + '..' + b.toFixed(3); }).join(' '));
  } catch (e) { ok(false, '21a-d the grass\'s look runs', (e && e.stack || String(e)).slice(0, 300)); }
  try {   // the others
    const B = boot(), { THREE, ctx } = B; ctx.document = { createElementNS: () => ({ style: {}, addEventListener() {}, removeEventListener() {}, setAttribute() {} }) };
    B.load(path.join('src', 'viewer', 'trees.js')); const L = ctx.TREE_LEAF, tex = () => { const t = new THREE.Texture(); t.image = { width: 4, height: 4 }; t.userData.linMean = 0.11; return t; }, M = {};
    const leaf = (n, kind, tint, on) => M[n] = L.hookLeaf(new THREE.MeshStandardMaterial({ map: tex(), alphaTest: 0.5, side: THREE.DoubleSide }), on !== false, tint, 0.5, kind);
    leaf('reed_marsh', 'cover', { sat: 0.725, light: 0.113 }); leaf('grass_plates', 'cover', { sat: 0.15, light: 3 }); leaf('holly', 'shrub', { light: 0.55 }); leaf('bark', 'shrub', { bark: 1 }, false);
    const cols = [{ name: 'reed_marsh', kind: 'cover', place: { density: 0.3, contrast: 0.6, size: 1 } }, { name: 'grass_plates', kind: 'cover', place: { density: 0.3, contrast: 0.35, size: 1 } }, { name: 'holly', kind: 'shrub', place: { hMin: 0.5, hMax: 2 } },
      { name: 'flower_foam', kind: 'cover', maps: ['foamflower_a.png'], place: { density: 0.3, size: 0.7 }, tint: {} }, { name: 'alp_vaccinium', kind: 'cover', maps: ['alp_vaccinium.png'], place: { density: 0.3, shape: 'carpet', aspect: 1.4, size: 1.4, root: 0.9, rootH: 0.9 }, tint: { alpha: 0.75 } },
      { name: 'alp_greyred', kind: 'cover', maps: ['alp_greyred_round.png'], place: { density: 0.3, shape: 'crown', aspect: 1.04, size: 1.9, root: 0.9, rootH: 0.9 }, tint: { alpha: 0.75 } },
      { name: 'water_lily', kind: 'cover', maps: ['water_lily_a.png'], place: { density: 0.3, shape: 'float', aspect: 1, size: 1, root: 0, rootH: 0.5 }, tint: { alpha: 0.4 } }];
    ctx.TREE_PACK = { collections: cols }; const geo = h => { const g = new THREE.BoxGeometry(1, h, 1); g.translate(0, h / 2, 0); return g; };
    const mix = { species: {}, forest: { under: 40, cover: 1, reach: 220 } }; for (const c of cols) mix.species[c.name] = { proportion: 1, density: 0.3 };
    const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.5, 5000); camera.position.set(0, 3, 0); camera.lookAt(100, 0, 40); camera.updateMatrixWorld();
    B.load(path.join('src', 'viewer', 'cover_ring.js'));
    const CR = ctx.COVER_RING.make(THREE, { scene: new THREE.Scene(), world: { terrainH: () => 0, waterH: () => -10, island: null }, camera, LEAF: L, GF: null, biomeAt: () => 'mix', codeAt: () => 1, okAt: () => true, BIO: { mixAt: () => 'mix', mixOf: () => mix },
      treeList: () => cols.filter(c => !c.maps).map(c => ({ key: c.name + '_m', col: c, sub: { bb: [-0.5, 0, -0.5, 0.5, 1, 0.5], h: 1 } })), treeBuild: (T, k) => { const n = k.replace(/_m$/, ''); return { parts: [{ geo: geo(1), mat: M[n] }].concat(n === 'holly' ? [{ geo: geo(0.5), mat: M.bark }] : []) }; } });
    CR.set({ batch: false, budgetMs: 1e9, blockBudget: 1e9, grow: 0 }); for (let i = 0; i < 4; i++) CR.update();
    CR.root.traverse(o => { const m = o.isInstancedMesh && o.material; if (!m || !m.map) return; const t = m.userData; if (t.kind === 'flower') { const n = t.flowerU ? (t.uRoot && t.uRoot.value.x > 0 ? 'alp_greyred' : 'water_lily') : t.uRoot && near(t.uRoot.value.x, 0.941) ? 'alp_vaccinium' : 'flower_foam'; M[n] = M[n] || m; } });
    const all = ['reed_marsh', 'grass_plates', 'holly', 'bark', 'flower_foam', 'alp_vaccinium', 'alp_greyred', 'water_lily'], miss = all.filter(n => !M[n]); if (miss.length) throw new Error('not planted: ' + miss.join(', '));
    const R = {}; for (const n of all) R[n] = shade(M[n]).U; const v = (n, k) => R[n][k].value, say = (n, ks) => ks.map(k => +(+v(n, k)).toFixed(4)).join(' ');
    const root = n => [v(n, 'uRoot').x, v(n, 'uRoot').y, v(n, 'uRootFloor')], is = (a, b) => a.every((x, i) => near(x, b[i], 1.1e-3 * (i === 2 ? 0.05 : 1)));
    ok(near(v('reed_marsh', 'uCrownN'), 0.8) && near(v('reed_marsh', 'uFlat'), 1) && near(v('reed_marsh', 'uLight'), 0.113 * 1.12 * 1.3 * 0.89) && near(v('reed_marsh', 'uSat'), 0.725 * 1.58 * 1.2) && is(root('reed_marsh'), [0.845, 1.183, 0.0072]),
      '21e the ferns: smoothness 0.80, contrast 1.00, brightness x0.89, colour x1.20, roots 0.845 over 1.183 down to 0.0072', say('reed_marsh', ['uCrownN', 'uFlat', 'uLight', 'uSat']) + '; ' + root('reed_marsh').map(x => x.toFixed(4)).join(' '));
    ok(near(v('holly', 'uCrownN'), 0.76) && near(v('holly', 'uFlat'), 2.21) && near(v('holly', 'uFlatMean'), 0.11) && near(v('bark', 'uFlat'), 1) && !M.bark.userData.pick && near(v('holly', 'uLight') / (v('bark', 'uLight') * 0.55), 1.32) && is(root('holly'), [0.764, 1.046, 0.0158]),
      '21f the big bushes, leaves only: smoothness 0.76, contrast 2.21 round the picture\'s own linear mean, brightness x1.32; the bark as it was; roots 0.764 over 1.046 down to 0.0158', say('holly', ['uCrownN', 'uFlat', 'uFlatMean', 'uLight', 'uSat']) + '; bark light ' + say('bark', ['uLight']));
    const P = CR.vegPick(); ok(near(P.shrub.sat, 0.9) && near(P.rootDeep, 0.41), '21g the big bushes\' colour x0.90', JSON.stringify(P.shrub));
    { const g = (k, on) => L.hookLeaf(new THREE.MeshStandardMaterial({ map: tex() }), on, {}, 0.5, k).userData.uLight.value, m = L.master().light * L.shadeK(), tr = ['tree', 'dead'].flatMap(k => [g(k, true), g(k, false)]), ot = ['rock', 'debris', 'cliff'].map(k => g(k, false)).concat(v('bark', 'uLight'));
      ok(near(L.master().light, 0.49266) && tr.every(x => near(x / m, 0.7)) && ot.every(x => near(x / m, 1)), '21l the trees\' brightness x0.70, living and dead, leaves and bark; the stones, logs, cliffs and bushes keep theirs', 'trees ' + tr.map(x => x.toFixed(4)).join(' ') + ', the others ' + ot.map(x => x.toFixed(4)).join(' ')); }
    ok(is(root('flower_foam'), [0.95 + 0.05 * 0.41, 1.3 + 0.1 * 0.41, 0.0158]) && is(root('alp_vaccinium'), [0.941, 1.105, 0.0158]) && v('water_lily', 'uRoot').x === 0, '21h the flowers\' and small bushes\' roots 0.41 of the way to 1 over 1.4, down to 0.0158; the water lilies none', root('flower_foam').map(x => x.toFixed(4)).join(' ') + '; ' + root('alp_vaccinium').map(x => x.toFixed(4)).join(' '));
    const lilyU = M.water_lily.userData.flowerU; if (!M.water_lily.map.userData.linMean) M.water_lily.map.userData.linMean = 0.2; lilyU.contrast();
    const f = k => v('flower_foam', k), w = k => v('water_lily', k);
    ok(f('uLight') === 1 && f('uSat') === 1 && f('uFlat') === 1 && near(w('uLight'), 0.28) && near(w('uSat'), 0.55) && near(w('uFlat'), 1.6) && near(w('uFlatMean'), 0.2) && near(w('uHue'), f('uHue') - 0.04),
      '21i the water lilies: contrast 1.60 round their own mean, brightness x0.28, colour x0.55, hue -0.04, on uniforms of their own - the flowers\' stay as they were', ['uLight', 'uSat', 'uFlat', 'uFlatMean', 'uHue'].map(k => k + ' ' + w(k)).join(', '));
    const rd = k => v('alp_greyred', k); ok(near(rd('uLight'), 1.3) && rd('uSat') === 1 && rd('uFlat') === 1 && rd('uHue') === f('uHue') && is(root('alp_greyred'), [0.92, 1.0, 0.0285]), '21k the red bushes alone: brightness x1.30, roots 0.92 over 1.00 down to 0.0285', rd('uLight') + '; ' + root('alp_greyred').map(x => x.toFixed(4)).join(' '));
    L.kindTint('flower', { light: 0.5 }); const fl = near(f('uLight'), 0.5) && near(w('uLight'), 0.14);
    L.crownN(0.9, 0.9); const n1 = ['reed_marsh', 'holly', 'grass_plates'].map(n => v(n, 'uCrownN')); L.crownN(0.2, 0); const n2 = ['reed_marsh', 'holly', 'grass_plates'].map(n => v(n, 'uCrownN'));
    ok(fl && n1.every(x => near(x, 0.9)) && near(n2[0], 0.8) && near(n2[1], 0.76) && near(n2[2], 0.5), '21j under the moon every plant\'s smoothness rises with the trees\'; by day each keeps its own whatever the trees\' is (the lawn 0.5); the flowers\' dials still move the lilies', 'moon ' + n1.join(' ') + ', day ' + n2.join(' '));
  } catch (e) { ok(false, '21e-j the plants\' look runs', (e && e.stack || String(e)).slice(0, 400)); } }
// 22 VEG-FAR (the user 20 Dec 2026, live on Gamer): how far the grass, the bigger rocks and the 3D trees stand - Gamer and Ultra's rung, and no other
try { const M = fieldRing(), K = M.ctx.COVER_RING.KINDS, at = r => K(r, { sparse: 0.1, wide: 0.35, rockNew: true }), F = at('full'), L = at('lean'), O = at('off'), pick = (o, ks) => ks.map(k => o[k]).join(' ');
  const fk = ['reach', 'taper', 'wideK', 'aglFull', 'aglOff', 'aglPre', 'near', 'tufts', 'hK', 'block', 'wideD', 'sigmaK', 'minH', 'maxCells'], rk = ['reach', 'near', 'cell', 'maxCells', 'aglFull', 'aglOff', 'aglPre'];
  ok(pick(F.field, fk) === '160 1.1 1 27 100 160 5 20 2.2 4 15,110 0 0.8 4000' && pick(F.rocks, rk) === '800 200 64 3000 536 1064 1144', '22a the full rung: the user\'s GRASS-PANEL row (30 Dec 14:54: "Look at that, easier on the graphics card, looks denser IMHO and much farther") - 20 tufts a m2 x2.2 tall, even, from 5 to 160 m, taper 1.1, no far thinning, 64 m blocks (the user\'s row of 30 Dec, reach and block cut after the flights: +1.6 ms work at the take-off with 310 / 6, +1.5 ms at home with 220; the user: reduce the length until it\'s not possible anymore), cut grass floored at 0.8 m; the bigger rocks to 800 m', pick(F.field, fk) + '; ' + pick(F.rocks, rk));
  ok(pick(L.field, fk) === '50 1 1 15 50 110 8 29 1 2 20,45 1 0.3 1400' && pick(L.rocks, rk) === '300 100 32 1000 200 450 520' && pick(O.rocks, rk) === pick(L.rocks, rk), '22b the lean rung as it was, and a change of rung puts it back', pick(L.field, fk) + '; ' + pick(L.rocks, rk));
  const g = require('fs').readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'gfx_settings.js'), 'utf8'), b = n => (new RegExp('\\n    ' + n + ': +Object\\.assign\\([^\\n]*?cover: \'(\\w+)\'[^\\n]*?bands: \'(\\w+)\'').exec(g) || []).slice(1).join(' ');
  ok(['retro', 'current', 'gamer', 'ultra'].map(b).join(', ') === 'off mid, lean mid, full mid80, full far' && /mid: \[50, 120, 120\], mid80: \[50, 80, 120\]/.test(g) && /mid80: \[2e6, 3e6, 2e6\]/.test(g), '22c Gamer\'s trees: whole to 50 m, light to 80, half the foliage to 120, the same triangle budget; Retro, Current and Ultra keep theirs', ['retro', 'current', 'gamer', 'ultra'].map(n => n + ' ' + b(n)).join(', '));
} catch (e) { ok(false, '22 the distances run', (e && e.stack || String(e)).slice(0, 300)); }
// 23 RING-STILL (20 Dec 2026): the walk of the matrices stops at each ring's root; everything under it stands where three's own walk would put it
try { const R = [['the instanced ring', A], ['the batched ring', Bt], ['the field', fieldRing()]], say = [], bad = [];
  for (const [n, W] of R) { const T = W.THREE || boot().THREE, P = T.Object3D.prototype, walk = P.updateMatrixWorld, root = W.CR.root, under = []; root.traverse(o => { if (o !== root) under.push(o); });
    const own = new Set([root, ...under]); let met = 0; P.updateMatrixWorld = function (f) { if (own.has(this)) met++; return walk.call(this, f); };
    try { root.parent.updateMatrixWorld(true); } finally { P.updateMatrixWorld = walk; }
    const held = under.map(o => o.matrixWorld.elements.slice()); delete root.updateMatrixWorld; root.traverse(o => { o.matrixAutoUpdate = true; }); walk.call(root, true);
    const off = under.filter((o, i) => o.matrixWorld.elements.some((v, k) => v !== held[i][k])).length;
    say.push(n + ' ' + under.length + ' objects, ' + met + ' walked, ' + off + ' off'); if (!under.length || met !== 0 || off) bad.push(n); }
  ok(!bad.length, '23 the rings stand still: none of their objects is walked, and each is where the walk would put it', say.join('; '));
} catch (e) { ok(false, '23 the rings stand still', (e && e.stack || String(e)).slice(0, 300)); }
// 24 PLANT-DESK (the user 26 Dec, tuned live: "start with this please"; the trees' shine "full off"): the shaders' defaults ARE the panel's
//    table (plant_desk.js GAME) - grass / bushes / 3D trees (trees.js) and the distant cards (render_world.js) - the trees' leaves compile their
//    specular out (outside the tuning page), and the panel is inert without ?plantdesk=1 (it returns at its first lines; the build loads it)
try { const rd = n => require('fs').readFileSync(path.join(__dirname, '..', n), 'utf8'), T = rd('src/viewer/trees.js'), RW = rd('src/viewer/render_world.js'), PD = rd('src/viewer/plant_desk.js'), BJ = rd('tools/build.js');
  const num = (src, re) => { const m = re.exec(src); return m ? +m[1] : NaN; }, v4 = (src, re) => { const m = re.exec(src); return m ? m.slice(1, 4).map(Number) : [NaN, NaN, NaN]; };
  const gm = /const GAME = (\{[\s\S]*?\} \});/.exec(PD), G = gm ? Function('return ' + gm[1])() : null, say = [], bad = [];
  const pl = /const PLANT = \{ shrub: \{ spec: \{ value: ([0-9.]+) \}, wrapK: \{ value: ([0-9.]+) \}, sssK: \{ value: ([0-9.-]+) \}[^}]*\} \}, tree: \{ spec: \{ value: ([0-9.]+) \}, wrapK: \{ value: ([0-9.]+) \}, sssK: \{ value: ([0-9.-]+) \}/.exec(T) || [];
  const code = {
    grass: { spec: num(T, /const U_GSPEC = \{ value: ([0-9.]+) \}/), wrap: num(T, /U_GWRAPK = \{ value: ([0-9.-]+) \}/), glow: num(T, /const U_GSSSK = \{ value: ([0-9.-]+) \}/), ground: num(T, /const U_GGROUND = \{ value: ([0-9.]+) \}/),
      foot: v4(T, /const U_GFOOT = \{ value: V4\(([0-9.-]+), ([0-9.-]+), ([0-9.-]+)/)[0], footH: v4(T, /const U_GFOOT = \{ value: V4\(([0-9.-]+), ([0-9.-]+), ([0-9.-]+)/)[1], day: num(T, /const U_GDAYK = \{ value: ([0-9.-]+) \}/),   // (WS-798: the foot and the daylight match, 0 = today)
      bri: v4(T, /U_GTONE = \{ value: (?:new THREE\.Vector4|V4)\(([0-9.-]+), ([0-9.-]+), ([0-9.-]+)/)[0], warm: v4(T, /U_GTONE = \{ value: (?:new THREE\.Vector4|V4)\(([0-9.-]+), ([0-9.-]+), ([0-9.-]+)/)[1], sat: v4(T, /U_GTONE = \{ value: (?:new THREE\.Vector4|V4)\(([0-9.-]+), ([0-9.-]+), ([0-9.-]+)/)[2] },
    bushes: { spec: +pl[1], wrap: +pl[2], glow: +pl[3], bri: v4(T, /PLANT\.shrub\.tone\.value\.set\(([0-9.-]+), ([0-9.-]+), ([0-9.-]+)/)[0], warm: v4(T, /PLANT\.shrub\.tone\.value\.set\(([0-9.-]+), ([0-9.-]+), ([0-9.-]+)/)[1], sat: v4(T, /PLANT\.shrub\.tone\.value\.set\(([0-9.-]+), ([0-9.-]+), ([0-9.-]+)/)[2] },
    // (the 3D trees' tone: neutral 1 / 0 / 1 unless trees.js sets it once, as the bushes' - PLANT.tree.tone.value.set(bri, warm, sat, 0), WS-798 the user's values)
    trees: (tt => ({ spec: +pl[4], wrap: +pl[5], glow: +pl[6], bri: tt[0], warm: tt[1], sat: tt[2] }))(/PLANT\.tree\.tone\.value\.set\(/.test(T) ? v4(T, /PLANT\.tree\.tone\.value\.set\(([0-9.-]+), ([0-9.-]+), ([0-9.-]+)/) : [1, 0, 1]),
    distant: { spec: num(RW, /const uISpec = \{ value: ([0-9.]+) \}/), glow: num(RW, /uIWrapK = \{ value: ([0-9.]+) \}/), bri: v4(RW, /uITone = \{ value: new THREE\.Vector4\(([0-9.-]+), ([0-9.-]+), ([0-9.-]+)/)[0], warm: v4(RW, /uITone = \{ value: new THREE\.Vector4\(([0-9.-]+), ([0-9.-]+), ([0-9.-]+)/)[1], sat: v4(RW, /uITone = \{ value: new THREE\.Vector4\(([0-9.-]+), ([0-9.-]+), ([0-9.-]+)/)[2] } };
  if (!G) bad.push('no GAME table in plant_desk.js');
  else for (const g in G) for (const k in G[g]) { const c = code[g] && code[g][k]; if (!(Math.abs(c - G[g][k]) < 1e-9)) bad.push(g + '.' + k + ' code ' + c + ' panel ' + G[g][k]); }
  if (!/PLANT\.tree\.tone|for \(const k in PLANT\) PLANT\[k\]\.tone = \{ value: (?:new THREE\.Vector4|V4)\(1, 0, 1, 0\) \}/.test(T)) bad.push('the trees\' tone is not neutral');
  if (!/\(NOSPEC \|\| \(!DESK && \(kind \|\| 'tree'\) === 'tree'\)\)\) sh\.fragmentShader = noSpecFS\(/.test(T)) bad.push('the trees\' leaves do not compile their specular out');
  if (!/get\('plantdesk'\) === '1'; \} catch \(e\) \{\}\n  if \(!on\) return;/.test(PD)) bad.push('the panel is not inert without ?plantdesk=1');
  if (!/'plant_desk\.js'/.test(BJ)) bad.push('the build does not load plant_desk.js');
  if (G) say.push(Object.keys(G).map(g => g + ' ' + G[g].spec + '/' + G[g].glow).join(', '));
  ok(!bad.length, '24 the plants\' look is the user\'s (shine / glow per group = the panel\'s table), the trees\' leaves without specular, the panel only behind its flag', bad.length ? bad.join('; ') : say.join(''));
} catch (e) { ok(false, '24 the plants\' look', (e && e.stack || String(e)).slice(0, 300)); }
console.log('GATE COVER: ' + (fails ? 'FAIL (' + fails + ')' : 'PASS'));
process.exit(fails ? 1 : 0);
