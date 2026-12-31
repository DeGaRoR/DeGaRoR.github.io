#!/usr/bin/env node
// GATE PATCHFAR - THE FAR CORRIDOR, MERGED (G3088 HOME-FRAME).
//   node tools/_patchfar_check.js
// A0's census at HOME (13 Oct, tools/perf/home_census_1013.json): the fine patch's 512 m blocks along the user's roads,
// past 3 km, were 164 draws (render -0.6, loop -0.7 ms) - each a THREE.LOD at its coarsest level. render_premises merges a
// 2 km super-cell's coarsest levels into one mesh, shown (its blocks hidden) only while every block is past its coarsest
// level's distance. This gate LIFTS the page's own helpers (between the 'PATCH FAR (G3088) BEGIN / END' markers of
// src/viewer/render_premises.js - the code under test is the page's, never a copy) and holds:
//   1  THE MERGE IS THE BLOCKS: every merged vertex is its block's vertex moved by the block's place less the origin (the
//      float32 of the same sum), every triangle the block's triangle, the normals and the uvs copied, a block without the
//      pavement's sink attribute zeros there, a merge past 65 535 vertices indexed 32-bit
//   2  THE SWITCH IS THREE'S RULE: the merge shows only when every block's LOD (three's LOD.update: the last level iff the
//      distance reaches it, levels sorted, hysteresis 0) would draw its coarsest level - on 3 % past it, off at it; no
//      eye, nothing merged
//   3  THE PAGE: the coarsest level kept per block before its upload, a super-cell merged again with its blocks (a part
//      rebuild, a removed block), the switch in the tick, ?patchfar=0 the blocks alone, the merge in the block's material
//   4  FAR-EACH (28 Dec): each block joins its super-cell's merge on its own - the merge draws exactly the joined blocks'
//      triangles (its index rewritten from theirs, nothing else), only blocks three's LOD would draw at their coarsest level,
//      its sphere holds every joined vertex; the tick hides a block only while the merge draws it; ?fareach=0 the old rule
//   5  FAR-SPREAD + THE CELL SIZE (WS-921, A0 31 Dec): the next index written a few members at a time is the same index, at
//      least one member a call; the arrays swap (and the blocks hide) only once it is whole; the super-cell 4 km by default,
//      ?farsc=2048|4096|8192 read; over a sparse road corridor the far draws fall with the size, the triangles the same
// Exits non-zero on any red; prints GATE PATCHFAR: PASS / FAIL.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const SRC = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'render_premises.js'), 'utf8');
const fail = []; let checks = 0;
const check = (ok, what, detail) => { checks++; if (!ok) fail.push(what + (detail ? ' - ' + detail : '')); return ok; };

const a = SRC.indexOf('// ---- PATCH FAR (G3088) BEGIN'), b = SRC.indexOf('// ---- PATCH FAR (G3088) END');
if (!check(a >= 0 && b > a, '0 the page has the PATCH FAR helpers between their markers')) { for (const f of fail) console.log('  ! ' + f); console.log('GATE PATCHFAR: FAIL'); process.exit(1); }
const ctx = { Math, Float32Array, Uint16Array, Uint32Array, isFinite };
vm.createContext(ctx);
const LIFT = '\n;this.H = { farMergeArrays, farWant, FAR_SC, FAR_HYST, farEachWant, farIndexInto, farSphere, farMemberSphere, farIndexStep, farCellIJ };';
vm.runInContext(SRC.slice(a, b) + LIFT, ctx);
const H = ctx.H;

// 1 THE MERGE: blocks as the patch makes their coarsest level - a grid of chunks at 16 m with skirts, its own place
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function block(nCh, lp, withPav) {
  const m = 4, vPer = (m + 1) * (m + 1) + 4 * (m + 1), nV = nCh * vPer;
  const pos = new Float32Array(nV * 3), nrm = new Float32Array(nV * 3), uv = new Float32Array(nV * 2), pav = withPav ? new Float32Array(nV) : null, idx = [];
  for (let v = 0; v < nV; v++) { pos[v * 3] = (rnd() - 0.5) * 512; pos[v * 3 + 1] = (rnd() - 0.5) * 40; pos[v * 3 + 2] = (rnd() - 0.5) * 512; nrm[v * 3 + 1] = 1; nrm[v * 3] = rnd() * 0.1; uv[v * 2] = rnd(); uv[v * 2 + 1] = rnd(); if (pav) pav[v] = rnd(); }
  for (let t = 0; t < nV * 2; t++) idx.push(Math.floor(rnd() * nV), Math.floor(rnd() * nV), Math.floor(rnd() * nV));
  return { pos, nrm, uv, pav, idx, lp };
}
{
  const origin = [3072, 41.5, -1024];
  const B = [block(3, [2304, 38, -1280], true), block(5, [2816, 45.25, -1280], false), block(2, [2304, 40, -768], true)];
  const M = H.farMergeArrays(B, origin);
  let nV = 0, nI = 0; for (const q of B) { nV += q.pos.length / 3; nI += q.idx.length; }
  check(M.nV === nV && M.nI === nI && M.pos.length === nV * 3 && M.idx.length === nI, '1 the merge holds every vertex and index of its blocks (' + nV + ' / ' + nI + ')');
  let badV = 0, badA = 0, badT = 0, v0 = 0, i0 = 0, badPav = 0;
  const f32 = Math.fround;
  for (const q of B) {
    const n = q.pos.length / 3;
    for (let k = 0; k < n; k++) {
      for (let c = 0; c < 3; c++) if (M.pos[(v0 + k) * 3 + c] !== f32(q.pos[k * 3 + c] + (q.lp[c] - origin[c]))) badV++;
      for (let c = 0; c < 3; c++) if (M.nrm[(v0 + k) * 3 + c] !== q.nrm[k * 3 + c]) badA++;
      for (let c = 0; c < 2; c++) if (M.uv[(v0 + k) * 2 + c] !== q.uv[k * 2 + c]) badA++;
      if (M.pav[v0 + k] !== (q.pav ? q.pav[k] : 0)) badPav++;
    }
    for (let k = 0; k < q.idx.length; k++) if (M.idx[i0 + k] !== q.idx[k] + v0) badT++;
    v0 += n; i0 += q.idx.length;
  }
  check(badV === 0, '1 every merged vertex is its block\'s, moved by the block\'s place less the origin', badV + ' wrong');
  check(badA === 0 && badT === 0, '1 the normals, the uvs and every triangle carried as they were', badA + ' / ' + badT + ' wrong');
  check(badPav === 0, '1 the pavement\'s sink attribute: the blocks\' own, zeros for a block without it', badPav + ' wrong');
  check(M.idx instanceof Uint16Array, '1 a small merge indexed 16-bit');
  const big = H.farMergeArrays(Array.from({ length: 40 }, (_, k) => block(40, [512 * (k % 4), 0, 512 * Math.floor(k / 4)], false)), [1024, 0, 1024]);   // 40 x 1 800 vertices
  check(big.nV > 65535 && big.idx instanceof Uint32Array, '1 a merge past 65 535 vertices indexed 32-bit (' + big.nV + ')');
  const none = H.farMergeArrays([block(1, [0, 0, 0], false), block(1, [512, 0, 0], false)], [256, 0, 0]);
  check(none.pav === null, '1 no block with the sink attribute: none on the merge');
}

// 2 THE SWITCH vs three's LOD.update (vendor/three.min.js r186: distance = |camera - LOD| / zoom; level i shown while
//   distance >= its distance, the levels sorted, hysteresis 0) - the merge stands in only where every block draws its last level
{
  const lastLevel = (eye, q, levels) => { const d = Math.hypot(eye.x - q[0], eye.y - q[1], eye.z - q[2]); let i = 0; for (let k = 1; k < levels.length; k++) { if (d >= levels[k]) i = k; else break; } return i === levels.length - 1; };
  const blocks = []; for (let k = 0; k < 12; k++) { const d1 = 300 + rnd() * 300, d2 = d1 + rnd() * 600, d3 = d2 + rnd() * 1500; blocks.push({ q: [rnd() * 2048, 30 + rnd() * 20, rnd() * 2048, d3], levels: [0, d1, d2, d3] }); }
  const need = blocks.map(x => x.q);
  let wrongOn = 0, ons = 0, offs = 0;
  for (let t = 0; t < 4000; t++) {
    const eye = { x: -6000 + rnd() * 14000, y: 20 + rnd() * 900, z: -6000 + rnd() * 14000 };
    for (const shown of [false, true]) {
      const w = H.farWant(eye, need, shown);
      if (w) { ons++; if (!blocks.every(x => lastLevel(eye, x.q, x.levels))) wrongOn++; } else offs++;
    }
  }
  check(wrongOn === 0 && ons > 200 && offs > 200, '2 the merge shows only where three\'s LOD draws every block at its coarsest level (' + ons + ' on, ' + offs + ' off, ' + wrongOn + ' wrong)');
  const q = [0, 0, 0, 1000], at = d => ({ x: d, y: 0, z: 0 });
  check(!H.farWant(at(1010), [q], false) && H.farWant(at(1031), [q], false), '2 off -> on 3 % past the coarsest level\'s distance (no flicker on the line)');
  check(H.farWant(at(1000), [q], true) && !H.farWant(at(999.9), [q], true), '2 on -> off at it (never a block drawn coarser than three would)');
  check(!H.farWant(null, [q], false) && !H.farWant(at(5000), [], false), '2 no eye, no block: nothing merged');
  check(H.FAR_SC === 4096 && H.FAR_HYST === 0.03, '2 the super-cell 4 km by default (8 x 8 blocks; WS-921, A0\'s chosen size, was 2 km), the switch-on margin 3 %');
}

// 3 THE PAGE
{
  check(/if \(FAR\.on && L === PL\.res\.length - 1\) FAR\.src\.set\(bk, \{/.test(SRC) && /pos: pos\.subarray\(0, v \* 3\)/.test(SRC), '3 each block\'s coarsest level kept as it is built (before its upload releases the arrays)');
  check(/farRebuild\(part \? part\.blocks : null\);/.test(SRC) && /FAR\.src\.delete\(bk\); const old = patch\.children\.find/.test(SRC) && /if \(!part\) \{ FAR\.src\.clear\(\); FAR\.cells\.clear\(\); FAR\.group = null; \}/.test(SRC), '3 a super-cell merged again with its blocks: a part rebuild\'s, a removed block\'s; a whole patch starts over');
  check(/FAR\.cells\.size && o\.eye && \(freezeTick % 10 === 5 \|\| FAR\.pend\)\) farTick\(o\.eye\(\), freezeTick % 10 === 5\);/.test(SRC) && /c\.mesh\.visible = w; for \(const l of c\.lods\) l\.visible = !w;/.test(SRC), '3 the tick switches each super-cell (its merge or its blocks, never both)');
  { // PATCH-FIRST (20 Dec): the patch is drawn before the fine tiles it covers (the same ground was shaded twice), after the terrain's contact tier and the occluders
    const RW = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'render_world.js'), 'utf8'), m = /PATCH_ORDER = [^;]*patchfirst=0[^;]*\? -0\.3 : (-[\d.]+);/.exec(SRC), fine = /FINE\.mat\);[^\n]*m\.renderOrder = (-[\d.]+);/.exec(RW), tier = /TIER\.mesh\.renderOrder = (-[\d.]+);/.exec(RW);
    check(m && fine && tier && +m[1] < +fine[1] && +m[1] > +tier[1] && +m[1] > -0.9 && (SRC.match(/mesh\.renderOrder = PATCH_ORDER;/g) || []).length >= 2 && !/renderOrder = -0\.3;/.test(SRC), '3 PATCH-FIRST: every patch mesh drawn before the fine tiles under it (' + (m && m[1]) + ' < ' + (fine && fine[1]) + ')'); }
  check(/\[\?&\]patchfar=0\(&\|\$\)/.test(SRC) && /new THREE\.Mesh\(g, mem\[0\]\[1\]\.mat\)/.test(SRC) && /mesh\.receiveShadow = true; mesh\.name = 'premises:patchfar'; mesh\.renderOrder = PATCH_ORDER;/.test(SRC), '3 ?patchfar=0 the blocks alone; the merge in the blocks\' material, the patch\'s order and shadows');
  { // SOLID-FIRST (20 Dec): app.js's opaque order, run as it stands: an unordered solid with the occluders (-1), before the ground it hides; what lies on the ground and every asked-for order where they were; nearest first inside a material
    const AP = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'app.js'), 'utf8'), a = AP.indexOf('const solidSort = (() => {'), b = AP.indexOf('\n  })();', a);
    const V = (x, y, z) => ({ x, y, z, clone() { return V(this.x, this.y, this.z); }, copy(q) { this.x = q.x; this.y = q.y; this.z = q.z; return this; }, applyMatrix4() { return this; }, setFromMatrixPosition() { this.x = this.y = this.z = 0; return this; }, distanceTo(q) { return Math.hypot(this.x - q.x, this.y - q.y, this.z - q.z); } });
    const R = { info: { render: { frame: 1 } } }, sort = a > 0 && b > 0 ? new Function('renderer', AP.slice(a, b + 8) + ' return solidSort;')(R) : null;
    if (!sort) check(false, '3 SOLID-FIRST: the order is in app.js');
    else { sort.eye(V(0, 0, 0)); let id = 0; const it = (n, order, mat, x, o) => ({ n, id: id++, groupOrder: 0, renderOrder: order, material: Object.assign({ id: mat, depthWrite: true, depthTest: true, polygonOffset: false, stencilWrite: false }, o), object: { matrixWorld: {} }, geometry: { boundingSphere: { radius: 1, center: V(x, 0, 0) } } });
      const L = [it('ground', -0.2, 1, 0), it('decal', 0, 2, 5, { polygonOffset: true }), it('depthless', 0, 3, 5, { depthWrite: false }), it('wall far', 0, 9, 900), it('wall near', 0, 9, 30), it('tree', -1, 4, 50), it('first', -2, 8, 10), it('asked', 2, 5, 1)], got = L.slice().sort(sort).map(q => q.n).join(' < ');
      R.info.render.frame = 2; L[3].geometry.boundingSphere.center.x = 5; const again = L.slice().sort(sort).map(q => q.n); let flat = true; for (const p of L) for (const q of L) if (Math.sign(sort(p, q)) !== -Math.sign(sort(q, p))) flat = false;
      check(got === 'first < tree < wall near < wall far < ground < decal < depthless < asked' && again.indexOf('wall far') < again.indexOf('wall near') && flat && /solidfirst=0\(&\|\$\)/.test(AP) && /setOpaqueSort\(/.test(AP), '3 SOLID-FIRST: the order is ' + got); } }
  check(/if \(mem\.length < 2\) continue;/.test(SRC) && /blocks: patch\.children\.filter\(c => c\.isLOD\)\.length/.test(SRC), '3 a super-cell of one block is left alone; the patch\'s block count counts blocks');
}

// 4 FAR-EACH: the merge draws the joined blocks' own triangles, and only blocks three would draw coarsest
{
  const origin = [3072, 41.5, -1024];
  const B = [block(3, [2304, 38, -1280], true), block(5, [2816, 45.25, -1280], false), block(2, [2304, 40, -768], true), block(4, [3328, 39, -512], false)];
  const M = H.farMergeArrays(B, origin);
  let vb = 0; const part = B.map(q => { const r = { idx: q.idx, vb }; vb += q.pos.length / 3; return r; });
  const ranges = []; { let i0 = 0; for (const q of B) { ranges.push([i0, q.idx.length]); i0 += q.idx.length; } }
  let bad = 0, sets = 0, badS = 0;
  const out = new M.idx.constructor(M.nI);
  for (let m = 0; m < 16; m++) {
    const on = B.map((_, j) => !!(m & (1 << j))); sets++;
    const n = H.farIndexInto(out, part, on);
    const want = []; for (let j = 0; j < B.length; j++) if (on[j]) for (let k = 0; k < ranges[j][1]; k++) want.push(M.idx[ranges[j][0] + k]);
    if (n !== want.length) bad++; else for (let k = 0; k < n; k++) if (out[k] !== want[k]) { bad++; break; }
    const sph = B.map(q => H.farMemberSphere(q, origin)), S = H.farSphere(sph, on);
    for (let j = 0; j < B.length; j++) if (on[j]) { const q = B[j]; for (let k = 0; k < q.pos.length; k += 3) { const x = M.pos[(part[j].vb + k / 3) * 3], y = M.pos[(part[j].vb + k / 3) * 3 + 1], z = M.pos[(part[j].vb + k / 3) * 3 + 2]; if (Math.hypot(x - S[0], y - S[1], z - S[2]) > S[3]) badS++; } }
  }
  check(bad === 0, '4 the merge draws exactly the joined blocks\' triangles, as the full merge holds them (' + sets + ' sets)', bad + ' wrong');
  check(badS === 0, '4 the merge\'s sphere holds every joined vertex (the frustum never drops a drawn block)', badS + ' outside');
  // the per-block switch vs three's LOD.update: a joined block is always one three draws at its coarsest level; hysteresis as farWant
  const lastLevel = (eye, q, levels) => { const d = Math.hypot(eye.x - q[0], eye.y - q[1], eye.z - q[2]); let i = 0; for (let k = 1; k < levels.length; k++) { if (d >= levels[k]) i = k; else break; } return i === levels.length - 1; };
  const blocks = []; for (let k = 0; k < 12; k++) { const d1 = 300 + rnd() * 300, d2 = d1 + rnd() * 600, d3 = d2 + rnd() * 1500; blocks.push({ q: [rnd() * 2048, 30 + rnd() * 20, rnd() * 2048, d3], levels: [0, d1, d2, d3] }); }
  let wrong = 0, joins = 0, partial = 0; const on = blocks.map(() => false);
  for (let t = 0; t < 4000; t++) {
    const eye = { x: -3000 + rnd() * 8000, y: 20 + rnd() * 600, z: -3000 + rnd() * 8000 };
    let c = 0; for (let j = 0; j < blocks.length; j++) { on[j] = H.farEachWant(eye, blocks[j].q, on[j]); if (on[j]) { c++; joins++; if (!lastLevel(eye, blocks[j].q, blocks[j].levels)) wrong++; } }
    if (c && c < blocks.length) partial++;
  }
  check(wrong === 0 && joins > 500 && partial > 200, '4 a block joins only where three\'s LOD draws it at its coarsest level (' + joins + ' joins, ' + partial + ' partly joined cells, ' + wrong + ' wrong)');
  const q = [0, 0, 0, 1000], at = d => ({ x: d, y: 0, z: 0 });
  check(!H.farEachWant(at(1010), q, false) && H.farEachWant(at(1031), q, false) && H.farEachWant(at(1000), q, true) && !H.farEachWant(at(999.9), q, true) && !H.farEachWant(null, q, false), '4 a block joins 3 % past its coarsest distance, leaves at it; no eye, nothing');
  // the page
  check(/each: !\(typeof location !== 'undefined' && \/\[\?&\]fareach=0\(&\|\$\)\//.test(SRC), '4 FAR-EACH on by default, ?fareach=0 the old all-or-nothing');
  check(/GPU_ONLY_GEO\(g, true\);\s*const ix = new THREE\.BufferAttribute\(A\.idx, 1\); ix\.setUsage\(THREE\.DynamicDrawUsage\); g\.setIndex\(ix\); g\.setDrawRange\(0, 0\);/.test(SRC), '4 the index set after the upload hook (kept to be rewritten), drawn from nothing until blocks join');
  check(/const E = c\.each, use = E\.cnt >= 2;\s*for \(let j = 0; j < c\.lods\.length; j\+\+\) \{ E\.on\[j\] = E\.next\[j\]; c\.lods\[j\]\.visible = !\(use && E\.on\[j\]\); \}/.test(SRC) && /const a = E\.ix\.array; E\.ix\.array = E\.alt; E\.alt = a; E\.n = E\.st\.n;/.test(SRC) && /c\.mesh\.geometry\.setDrawRange\(0, E\.n\);/.test(SRC), '4 the tick: two joined or more, the merge draws them and they hide; one, its block draws itself');
  check(/if \(c\.each\) \{ c\.each\.on\.fill\(false\); c\.each\.st = null; \} \} FAR\.job\.length = 0; FAR\.ready\.length = 0;/.test(SRC), '4 the census\'s merge-off clears the joins (on again, the next tick joins afresh)');
}

// 5 FAR-SPREAD and the cell size (WS-921)
{
  const B = [block(3, [0, 0, 0], true), block(5, [512, 0, 0], false), block(2, [0, 0, 512], true), block(4, [512, 0, 512], false), block(1, [1024, 0, 0], false)];
  const M = H.farMergeArrays(B, [256, 0, 256]);
  let vb = 0; const part = B.map(q => { const r = { idx: q.idx, vb }; vb += q.pos.length / 3; return r; });
  const full = new M.idx.constructor(M.nI), out = new M.idx.constructor(M.nI);
  let bad = 0, calls = 0, sets = 0, stuck = 0;
  for (let m = 0; m < 32; m++) for (const every of [1, 2, 3, 99]) {
    const on = B.map((_, j) => !!(m & (1 << j))); sets++;
    const n = H.farIndexInto(full, part, on); out.fill(0);
    const st = { j: 0, n: 0 }; let k = 0, done = false, guard = 0;
    while (!done && guard++ < 50) { const j0 = st.j; done = H.farIndexStep(out, part, on, st, () => (++k % every) === 0); calls++; if (!done && st.j === j0) stuck++; }
    if (!done || st.n !== n) bad++; else for (let i = 0; i < n; i++) if (out[i] !== full[i]) { bad++; break; }
  }
  check(bad === 0 && stuck === 0, '5 the next index written a few members at a time is the same index (' + sets + ' sets x stops, ' + calls + ' calls), at least one member a call', bad + ' wrong, ' + stuck + ' stuck');
  check(/if \(!farIndexStep\(E\.alt, E\.part, E\.next, E\.st, stop\)\) break;\s*FAR\.job\.shift\(\); FAR\.ready\.push\(c\);/.test(SRC) && /for \(const c of FAR\.ready\) farSwap\(c\);/.test(SRC)
    && /const FAR_RW_MS = 0\.3;/.test(SRC) && /FAR\.job\.length = 0; FAR\.ready\.length = 0; FAR\.pend = false;   \/\/ \(WS-921/.test(SRC),
    '5 the tick: written into the spare array within 0.3 ms of a picture, swapped (the blocks hidden with it) only once whole, in a later picture; a rebuild drops the half-written');
  // the cell size: ?farsc= read (2048 / 4096 / 8192, else the default), and a sparse corridor's far draws by size
  const at = q => { const c = { Math, Float32Array, Uint16Array, Uint32Array, isFinite, location: { search: q } }; vm.createContext(c); vm.runInContext(SRC.slice(a, b) + LIFT, c); return c.H; };
  const sz = ['?farsc=2048', '?farsc=4096', '?farsc=8192', '?farsc=1000', ''].map(q => at(q).FAR_SC);
  check(sz.join(',') === '2048,4096,8192,4096,4096', '5 ?farsc=2048|4096|8192 read, anything else the default 4 km (' + sz.join(', ') + ')');
  let rs = 11; const r2 = () => (rs = (rs * 16807) % 2147483647) / 2147483647;
  const road = new Set(); for (let w = 0; w < 6; w++) { let i = Math.floor(r2() * 40) - 20, j = Math.floor(r2() * 40) - 20, dx = r2() < 0.5 ? 1 : 0;
    for (let s = 0; s < 40; s++) { road.add((s % 3 ? 0 : 1) + '|' + i + ',' + j); if (r2() < 0.3) dx = 1 - dx; if (dx) i += r2() < 0.8 ? 1 : -1; else j += r2() < 0.8 ? 1 : -1; } }
  const draws = sc => { const H2 = at('?farsc=' + sc), cells = new Set(); for (const bk of road) { const m = /^(\d)\|(-?\d+),(-?\d+)$/.exec(bk), c = H2.farCellIJ(+m[2], +m[3], 512); cells.add(m[1] + '|' + c); } return cells.size; };
  const d2 = draws(2048), d4 = draws(4096), d8 = draws(8192);
  check(d4 < d2 && d8 <= d4, '5 a sparse road corridor (' + road.size + ' far blocks of two kinds): the far draws 2 km ' + d2 + ', 4 km ' + d4 + ', 8 km ' + d8 + ' - the same blocks\' own triangles in each');
}

if (fail.length) { for (const f of fail) console.log('  ! ' + f); console.log('GATE PATCHFAR: FAIL (' + fail.length + ')'); process.exit(1); }
console.log('  ' + checks + ' checks');
console.log('GATE PATCHFAR: PASS');
