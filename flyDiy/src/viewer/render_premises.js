// render_premises.js — THE PREMISES DRAWN (G353 / GPREM; the bench's tools/_premises_draw.js, ported whole at G386): the record turned into
// a scene, per layer, with dirty tracking — shared by the bench and, at the
// port, by the game (src/viewer/render_premises.js). Nothing here is a control:
// it draws what src/core/27_premises.js composes and publishes the HANDLES the
// editor's PIN lights, from the build, never re-derived.
//
//   RENDER_PREMISES.make(THREE, scene, world, rec, opts) -> R
//     R.rebuild(dirty)      dirty = null (everything) | { layer, bbox } in the premises frame
//     R.step(n)             build up to n queued houses (the bench; a live edit in the game)
//     R.stream(x, z)        the game's stream (G591): the queue by distance to the aircraft at (x, z), built within
//                           R.streamState.reach on a time bank of .budget ms a frame
//     R.prewarm(x, z, reach, ms)  the roll-out's share: what lies within reach, in slices of ms (G591)
//     R.cellLive(key)       a 256 m cell with nothing queued in it (its merges and far town run, G592)
//     R.setRecord(rec)      the record the next rebuild reads
//     R.ghost(feature, ok)  a Group for a feature not yet committed (outline, 0.45)
//     R.handles(id)         [{ key, p: [x, y, z] }] for one feature's handles
//     R.hit(x, z)           the nearest feature at a world point
//     R.heightAt(x, z)      the COMPOSED ground (the same function the chunks sampled)
//     R.dispose()
//     R.stats               { tris, chunks, ms, houses, trees, queued }
//
// THE GROUND is 64 m chunks sampled from the composed terrain at `opts.cell`
// metres; a dirty bbox rebuilds only the chunks it touches plus the falloff
// margin. THE ROADS are worn into a canvas the ground shader reads (the
// village's uWear: roads tint, they never cut — the grading is the core's).
// THE PLOTS are thin outlines; THE HOUSES come through the house generator,
// two per tick, each cached by its plot and seed; THE TREES through the tree
// payload's rungs in a THREE.LOD (a cone when the payload is not here).
(function () {
'use strict';
const PG = (typeof window !== 'undefined' && window.PREMISES_GEN) || (typeof require === 'function' && require('../src/core/27_premises.js'));

const CHUNK = 64;
const LAYER_COL = { terrain: 0xffa040, surface: 0x4fa7ff, material: 0xd28cff, exclude: 0xff5a5a, zones: 0x6fd08c, roads: 0xe0d090, runways: 0xffffff, objects: 0x9fe0ff, ttype: 0xb6e05a, areas: 0xd8dde4, sounds: 0xe07bd8 };   // ttype: the cover polygons (G1385: their vegetation)
// an AREA's outline (v1.36, G2910) wears the colour of what it does first: its draw, its wheels, its ground, its cover, its exclusion
const areaCol = a => { const P = (a && a.props) || {}; return P.draw ? LAYER_COL.material : P.wheels ? LAYER_COL.surface : P.terraform ? LAYER_COL.terrain : P.cover ? LAYER_COL.ttype : P.exclude ? LAYER_COL.exclude : LAYER_COL.areas; };
// G1656 THE SOUNDS: a sound that plays (magenta), a sound silenced there (a muted red); its reach drawn faint
const SOUND_COL = { on: 0xe07bd8, off: 0xc0606a };
const ZONE_COL = { residential: 0x6fd08c, commercial: 0x5db3ff, industrial: 0xe0a060, harbour: 0x4fc7d0, park: 0xa0e070, airfield: 0xffffff, forest: 0x2f8f4f, clear: 0xd0c090 };
const LIFT = 0.18;
const TREE_BANDS = [0, 60, 132];

// the prop registry is a script-scope const of flight_core.js (51_prop_codec), never on window: read it where it lives
const propReg = () => (typeof PROP_REG !== 'undefined' ? PROP_REG : (typeof window !== 'undefined' && window.PROP_REG) || null);
// make(THREE, scene, world, rec, opts): the bench hands a bare world and the renderer composes; the GAME
// (opts.game) hands ITS world, whose terrainH already carries the premises (20_world.js composes it) -
// the renderer then reads the world's own overlay, recomposes through world.premises.set(rec, ...)
// with its builder, draws no ground of its own but a local fine PATCH over the extent (the inner
// ring is 17.6 m polys; the graded strip and the lawns need better), road RIBBONS (the wear canvas
// is the bench's), no trees (the world's stand, its excludes applied at the make) and no strip paint
// (the world paints every registry strip); outlines and handles only while opts.editing() says so
// ---- PATCH FAR (G3088) BEGIN ------------------------------------------------------------------------------------------
// THE FAR CORRIDOR, MERGED (G3088 HOME-FRAME; A0's census at HOME, 13 Oct: the fine patch's 512 m blocks along the 79 km
// of roads the user drew were 164 draws past 3 km - render -0.6, loop -0.7 ms of the frame - each a THREE.LOD at its
// coarsest level, a few chunks of a road's corridor in it). A 2 km SUPER-CELL's blocks have their coarsest level merged
// into ONE mesh (the same vertices, offset by each block's place); the super-cell shows it, and hides its blocks, only
// while EVERY block in it is past its own coarsest level's distance - three's LOD rule (distance >= the level's), so the
// picture is the very one the blocks draw there. farWant switches on 3 % past it (no flicker on the line) and off at it.
// WS-921 (A0 31 Dec; Perf: the patch 133 of the premises' ~306 draws a picture at HOME, the far cells holding 1-4 blocks of a kind
// along the sparse road corridors): the super-cell 4 km by default (8 x 8 blocks), ?farsc=2048|4096|8192 for the A / B / C in one
// build - a chosen size, the picture the blocks' own at every one (the joins are FAR-EACH's below)
const FAR_SC = (() => { const q = typeof location !== 'undefined' && /[?&]farsc=(2048|4096|8192)(&|$)/.exec(location.search || ''); return q ? +q[1] : 4096; })(), FAR_HYST = 0.03;
// a block's super-cell: (i, j) its block, bs the block's size -> [ci, cj] the cell of its centre
function farCellIJ(i, j, bs) { return [Math.floor((i * bs + bs / 2) / FAR_SC), Math.floor((j * bs + bs / 2) / FAR_SC)]; }
// members: [{ pos, nrm, uv, pav (or null), idx, lp: [x, y, z] (the block's place) }], origin [x, y, z] -> the merged arrays
function farMergeArrays(members, origin) {
  let nV = 0, nI = 0; const anyPav = members.some(m => m.pav);
  for (const m of members) { nV += m.pos.length / 3; nI += m.idx.length; }
  const pos = new Float32Array(nV * 3), nrm = new Float32Array(nV * 3), uv = new Float32Array(nV * 2), pav = anyPav ? new Float32Array(nV) : null;
  const idx = nV > 65535 ? new Uint32Array(nI) : new Uint16Array(nI);
  let v = 0, i = 0;
  for (const m of members) {
    const n = m.pos.length / 3, dx = m.lp[0] - origin[0], dy = m.lp[1] - origin[1], dz = m.lp[2] - origin[2];
    for (let k = 0; k < n; k++) { pos[(v + k) * 3] = m.pos[k * 3] + dx; pos[(v + k) * 3 + 1] = m.pos[k * 3 + 1] + dy; pos[(v + k) * 3 + 2] = m.pos[k * 3 + 2] + dz; }
    nrm.set(m.nrm.subarray(0, n * 3), v * 3); uv.set(m.uv.subarray(0, n * 2), v * 2);
    if (pav && m.pav) pav.set(m.pav.subarray(0, n), v);
    for (let k = 0; k < m.idx.length; k++) idx[i + k] = m.idx[k] + v;
    v += n; i += m.idx.length;
  }
  return { pos, nrm, uv, pav, idx, nV, nI };
}
// need: [[x, y, z, d]] each member's world place and its coarsest level's distance; shown: the merge drawn now
function farWant(eye, need, shown) {
  if (!eye || !need.length) return false;
  for (const q of need) { const d = Math.hypot(eye.x - q[0], eye.y - q[1], eye.z - q[2]); if (!(d >= q[3] * (shown ? 1 : 1 + FAR_HYST))) return false; }
  return true;
}
// FAR-EACH (28 Dec, the user's home slowdown: 1060 census at HOME, 82 blocks + 37 merges drawn): a super-cell's merge
// waited for EVERY block of it to be far, so round any strip the cell's far blocks stayed one draw each (61 at 16 m in
// view at HOME). Now each block joins its cell's merge on its OWN, by the same rule (farWant on that block alone, its own
// hysteresis); the merge draws only the joined blocks' triangles - its index rewritten (the vertices, the material, the
// order as they were) - so the picture is the blocks' own. q: [x, y, z, d] as farWant's need; on: joined now.
function farEachWant(eye, q, on) { return farWant(eye, [q], on); }
// the joined members' triangles into out (each member: idx its own index, vb its first vertex in the merge) -> the count
function farIndexInto(out, mem, on) {
  let n = 0;
  for (let j = 0; j < mem.length; j++) if (on[j]) { const ix = mem[j].idx, b = mem[j].vb; for (let k = 0; k < ix.length; k++) out[n + k] = ix[k] + b; n += ix.length; }
  return n;
}
// WS-921 FAR-SPREAD: the same index written a few members at a time (st: { j, n } where it stands; stop() true when the
// picture's share is spent - asked after each member, so one member at least each call) -> true once every member is in
function farIndexStep(out, mem, on, st, stop) {
  while (st.j < mem.length) {
    if (on[st.j]) { const ix = mem[st.j].idx, b = mem[st.j].vb, n = st.n; for (let k = 0; k < ix.length; k++) out[n + k] = ix[k] + b; st.n += ix.length; }
    st.j++;
    if (st.j < mem.length && stop()) return false;
  }
  return true;
}
// a sphere holding every joined member's own sphere (sph[j]: [cx, cy, cz, r] in the merge's frame) -> [cx, cy, cz, r]
function farSphere(sph, on) {
  let x = 0, y = 0, z = 0, m = 0;
  for (let j = 0; j < sph.length; j++) if (on[j]) { x += sph[j][0]; y += sph[j][1]; z += sph[j][2]; m++; }
  if (!m) return [0, 0, 0, 0];
  x /= m; y /= m; z /= m; let r = 0;
  for (let j = 0; j < sph.length; j++) if (on[j]) r = Math.max(r, Math.hypot(sph[j][0] - x, sph[j][1] - y, sph[j][2] - z) + sph[j][3]);
  return [x, y, z, r];
}
// a member's own sphere in the merge's frame: its vertices' box (block-local + its place less the origin)
function farMemberSphere(q, origin) {
  const p = q.pos; let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (let k = 0; k < p.length; k += 3) { if (p[k] < x0) x0 = p[k]; if (p[k] > x1) x1 = p[k]; if (p[k + 1] < y0) y0 = p[k + 1]; if (p[k + 1] > y1) y1 = p[k + 1]; if (p[k + 2] < z0) z0 = p[k + 2]; if (p[k + 2] > z1) z1 = p[k + 2]; }
  if (!(x1 >= x0)) return [q.lp[0] - origin[0], q.lp[1] - origin[1], q.lp[2] - origin[2], 0];
  return [(x0 + x1) / 2 + q.lp[0] - origin[0], (y0 + y1) / 2 + q.lp[1] - origin[1], (z0 + z1) / 2 + q.lp[2] - origin[2], Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 * 1.0001 + 0.01];
}
// ---- PATCH FAR (G3088) END --------------------------------------------------------------------------------------------
// ---- HIT BANK (WS-632) BEGIN (GATE HITBOX lifts it by these two lines) -------------------------------------------------
// The next pending obstacle to register in flight (make's hitBankStep). c: the pending obstacles as { i, d }, NEAREST FIRST (d:
// metres from the aircraft); ready(i): its meshes are in (hitReady). One within `near` registers whatever the bank - a
// building is solid before the aircraft can reach it - and the nearest goes first; one farther only on a positive bank.
// -> { i, must } or null (nothing registers this frame)
function hitPickNext(c, ready, near, bank) {
  for (let q = 0; q < c.length; q++) {
    const must = c[q].d <= near;
    if (!must && !(bank > 0)) return null;
    if (ready(c[q].i)) return { i: c[q].i, must };
  }
  return null;
}
// the forced radius (A0 25 Dec: reach is a matter of time, not distance): `secs` of travel at the aircraft's ground speed v
// (m/s), never under `floor` - standing or taxiing ~120 m, at 60 m/s 600 m
function hitNearR(v, floor, secs) { return Math.max(floor, (v > 0 ? v : 0) * secs); }
// ---- HIT BANK (WS-632) END ---------------------------------------------------------------------------------------------
// ---- SIDE GATHER (SIDEGATHER) BEGIN (GATE PAVEMENT 19 lifts it by these two lines) --------------------------------------
// A0 29 Dec, Perf's CPU profile on Brutus-5 candidate 1 (home taxi, 5K, every machine): ONE worldUpdate of ~360 ms in every flight -
// WS-369's sideAsk built every late road's spec in one frame, and the refine test (nearRunway: sdPoly(runwayBox(r), q) for every point
// of every road against every runway) was ~267 ms of it (distPtSeg 127, sdPoly 95, hyp2 35, runwayBox 10).
// (1) THE REFINE TEST, THE SAME BOOLEANS FOR LESS. A runway's box is built once (not once a point), and its bounds widened by the reach
// AND ONE METRE MORE: a point outside those bounds lies farther than reach + 1 from the box (a polygon is never nearer than its own
// bounds), so sdPoly could not answer under the reach there; a point inside takes today's sdPoly itself. A water runway is out as
// before; a box with a non-finite corner keeps infinite bounds (every point to sdPoly, as today). -> [{ poly, x0, z0, x1, z1 }]
function refineBoxes(runways, PG, R) {
  const B = [], m = R + 1;
  for (const r of runways || []) {
    if (PG.runwayIsWater && PG.runwayIsWater(r)) continue;
    const poly = PG.runwayBox(r, 0); let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity, ok = true;
    for (const q of poly) { if (!(isFinite(q[0]) && isFinite(q[1]))) ok = false; if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < z0) z0 = q[1]; if (q[1] > z1) z1 = q[1]; }
    B.push(ok ? { poly, x0: x0 - m, z0: z0 - m, x1: x1 + m, z1: z1 + m } : { poly, x0: -Infinity, z0: -Infinity, x1: Infinity, z1: Infinity });
  }
  return B;
}
// a point of pts (premises frame) within R of a runway's box: today's nearRunway, answer for answer
function refineNear(B, pts, PG, R) {
  if (!(pts && pts.length)) return false;
  for (const b of B) for (const q of pts) { const x = q[0], z = q[1]; if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) continue; if (PG.sdPoly(b.poly, x, z) < R) return true; }
  return false;
}
// (2) THE ASK GATHERED: sideAsk's list is gathered a few roads a picture, step(i) for i from G.i on, until `budget` ms are spent (the
// clock read after each road), then posted once as before (the next picture). G = { i, n }; -> true when every road is in
const SIDEGATHER = { budget: 2 };
function gatherSlice(G, step, budget, now) {
  const t0 = now();
  while (G.i < G.n) { step(G.i++); if (now() - t0 >= budget) break; }
  return G.i >= G.n;
}
// ---- SIDE GATHER (SIDEGATHER) END ---------------------------------------------------------------------------------------
// PERF-WORLDBUILD (22 Nov 2026): THE MATERIAL MAP'S RASTER, SELF-CONTAINED - paintMaterials' loop (the record's material
// polygons' weights, O.materialWeight, into the N x N RGBA bytes D over the world box mb / MW / MH; slots[q]: material q's
// channel, -1 none). The page runs it; with ?patchw=1 the house worker runs THIS SOURCE TEXT on its own composition
// (house_worker.js 'matmap') and the page takes the bytes: 1.2-1.7 s of one main-thread task of the world step (node).
// It reads nothing but its arguments. -> whether any texel was written.
function PREM_MATERIAL_RASTER(O, D, N, mb, MW, MH, slots) {
  const mats = O.materials || [], F = O.frame;
  let any = false;
  for (let q = 0; q < mats.length; q++) {
    const m = mats[q], k = slots[q]; if (!(k >= 0)) continue;
    // the pixels the polygon and its fade band cover, in the bounds' raster
    const bb = m.bbox, f = m.fade;
    // (a turned frame: the four corners of the local box, not two of them)
    const cw = [[bb.x0, bb.z0], [bb.x1, bb.z0], [bb.x1, bb.z1], [bb.x0, bb.z1]].map(c => F.toWorld(c[0], c[1]));
    const px0 = Math.max(0, Math.floor((Math.min(...cw.map(c => c[0])) - mb.x0) / MW * N) - 2), px1 = Math.min(N - 1, Math.ceil((Math.max(...cw.map(c => c[0])) - mb.x0) / MW * N) + 2);
    const pz0 = Math.max(0, Math.floor((Math.min(...cw.map(c => c[1])) - mb.z0) / MH * N) - 2), pz1 = Math.min(N - 1, Math.ceil((Math.max(...cw.map(c => c[1])) - mb.z0) / MH * N) + 2);
    const lo = Math.min(px0, px1) - Math.ceil(f / MW * N) - 1, hi = Math.max(px0, px1) + Math.ceil(f / MW * N) + 1, lz = Math.min(pz0, pz1) - Math.ceil(f / MH * N) - 1, hz = Math.max(pz0, pz1) + Math.ceil(f / MH * N) + 1;
    for (let j = Math.max(0, lz); j <= Math.min(N - 1, hz); j++) for (let i = Math.max(0, lo); i <= Math.min(N - 1, hi); i++) {
      const wx = mb.x0 + (i + 0.5) / N * MW, wz = mb.z0 + (j + 0.5) / N * MH, L = F.toLocal(wx, wz);
      const w = O.materialWeight(m, L[0], L[1]); if (w <= 0) continue;
      const at = (j * N + i) * 4;
      for (let c = 0; c < 4; c++) D[at + c] = Math.round(D[at + c] * (1 - w));
      D[at + k] = Math.min(255, D[at + k] + Math.round(255 * w));
      any = true;
    }
  }
  return any;
}
// the stations' builder for the cable solver: the generator's build, no finish (only the hooks are read)
// G1400 (EDITOR-LAG): MEMOISED by the generator and its parameters - the cable's solver builds each station three
// times a composition (its line angle converging) and reads only the hooks, and every edit's compose ran those six
// house builds again on the same parameters (1.1 s of a taxi point's commit, headless). A build is a pure function
// of (gen, P); the solver reads it and never writes it. Bounded: a long session's edits do not grow it
// (PERF-WORLDBUILD, 22 Nov: the memo is the MODULE's now, not a renderer's - composeSteps below composes before a renderer
//  exists and make() takes its overlay: the same builds, built once)
const BUILT = new Map();
const buildFor = r => {
  const GEN = window[r.gen]; if (!GEN) return null;
  const k = r.gen + '|' + JSON.stringify(r.P);
  let b = BUILT.get(k);
  if (b === undefined) { b = GEN.build(r.P, 0); if (BUILT.size >= 48) BUILT.clear(); BUILT.set(k, b); }
  return b;
};
// PERF-WORLDBUILD (22 Nov 2026): THE GAME'S COMPOSITION IN STEPS (the world build under ?compsteps=1). make() composed
// the record in its first lines: one task of 2.6-2.9 s, the load's longest. composeSteps(world, rec0, pool) is that same
// composition - the record normalised as make does, the same builder, the pool taken as make takes it - through
// world.premises.setSteps (20_world.js: a step a call, the standing premises in force until the swap); it RETURNS
// { rec, O, pool }, which the host hands to make as opts.precomposed: make composes nothing then and wears exactly this
// record and overlay. null where the world has no stepped setter: make composes as before.
function* composeSteps(world, rec0, pool) {
  if (!(world && world.premises && world.premises.setSteps && PG.composeSteps)) return null;
  const rec = PG.normalise(rec0 || PG.DEF()), list = pool();
  const O = (yield* world.premises.setSteps(rec, { build: buildFor, pool: list })) || PG.compose(rec, world.premises.base, { pool: pool(), globals: window, build: buildFor });
  return { rec, O, pool: list };
}
function make(THREE, scene, world, rec0, opts) {
  const o = Object.assign({ cell: 1, water: true, grass: null, pool: () => [], onBuilt: null, game: false, editing: () => true, patchMat: null, patchUV: null }, opts || {});
  let PRE = o.precomposed && o.precomposed.O && o.game && world.premises ? o.precomposed : null;   // (PERF-WORLDBUILD ?compsteps=1: composed in steps before this call - composeSteps above)
  let rec = PRE ? PRE.rec : PG.normalise(rec0 || PG.DEF());
  // (G830: the tree pool the game's recompose took is kept - the house worker recomposes with the same, hwCompose)
  let composedPool = null;
  const composeNow = () => {
    if (PRE) { const p = PRE; PRE = null; composedPool = p.pool; return p.O; }   // (once: the make's own; every later composition as before)
    if (o.game && world.premises) { composedPool = o.pool(); return world.premises.set(rec, { build: buildFor, pool: composedPool }) || PG.compose(rec, world.premises.base, { pool: o.pool(), globals: window, build: buildFor }); }
    composedPool = null;
    return PG.compose(rec, world, { pool: o.pool(), globals: window, build: buildFor });
  };
  let O = composeNow();
  // THE BOOT COMPOSED IT TWICE (2026-09-24): render_world makes this and calls rebuild() on the next
  // line, which composed the same record over the same world again - 2.5 s of Metlakatla's roll-out,
  // the same answer. In the game the first bare rebuild() after the make keeps this O; an edit, a
  // setRecord and every later rebuild compose as before (the bench composes always: its tree pool
  // may land between the make and the rebuild)
  let composedFresh = !!o.game;
  const root = new THREE.Group(); root.name = 'premises';
  const G = {}; for (const k of ['ground', 'water', 'outlines', 'plots', 'houses', 'lots', 'trees', 'runways', 'roads', 'tram', 'traffic', 'animals', 'handles', 'ghost']) { G[k] = new THREE.Group(); G[k].name = 'premises:' + k; root.add(G[k]); }
  for (const k of ['ground', 'lots', 'roads', 'traffic']) G[k].userData.mirFlatOut = true;   // (FLAT PARTS OUT, water.js MIR.premFlat: hidden for the reflection's capture when ?mirprem=1)
  // G3543 VEHICLE PRINTS' state (the prints themselves: by the traffic, below)
  const PRINT = { on: !(typeof location !== 'undefined' && /[?&]carprints=0\b/.test(location.search || '')),
                  geo: null, mat: null, st: null, tr: null, cars: [], frame: 0, life: -1, lifeList: [], trN: -1, tick: 0, n: 0, nTr: 0 };
  const PRINT_LIFT = { st: 0.25, tr: 0.25 };   // (G3543: the parked cars' and the traffic's, prints_probe.js)
  // WS-107: the editor's placed vehicles join (buildObject); ?vehprints=0 leaves them out (the bench's on/off pair)
  PRINT.veh = !(typeof location !== 'undefined' && /[?&]vehprints=0\b/.test(location.search || ''));
  const VEH_PRINT_KEY = /^(auto_|car_|truck_|machine_|tractor_)/;
  const PRINT_REACH = 800;   // a 4.5 m car's print is ~3 px there (the standing ones; a car's own cull distance is ~3.5 km)
  const PRINT_TMP = { m: new THREE.Matrix4(), ri: new THREE.Matrix4(), s: new THREE.Matrix4(), o: new THREE.Object3D() };
  // THE STATIC SUBTREES LEAVE THE MATRIX WALK (PERF 2026-09-23). The frame is CPU-bound on Jolene (three's render()
  // was 22 ms of the 24 at 300 m over the field), and 12 % of it was updateMatrixWorld: 20 500 objects composed
  // and multiplied every frame, 17 400 of them the premises' - houses (8 000), lots, roads, the ground - none of
  // which ever moves once built (an edit REBUILDS them). A built child of these groups is posed once and then
  // skips both (matrixAutoUpdate composes, matrixWorldAutoUpdate multiplies); three still visits it. What moves
  // stays out: the trams, the traffic, the animals, the handles and the ghost.
  const FROZEN_GROUPS = ['ground', 'water', 'plots', 'houses', 'lots', 'trees', 'runways', 'roads'];
  // (a prop's rungs arrive AFTER its placeholder was frozen - the asset loads - so a frozen child is walked again
  // for anything that came in since: re-posed whole, frozen again; the tick runs it every 60 frames)
  // THE BOOT'S SQUARE (G554, 2026-09-24, the user: "loading times are exploding"): the boot drains the build queue
  // four at a time and every step froze - so every step RE-WALKED every frozen child and RE-MERGED every lot of the
  // premises. Harmless at Jolene's 60 plots; at Metlakatla's 450 it was 28 s of a 106 s roll-out. Now a step
  // freezes only what is new (`walk` - the frozen children re-walked for a late rung - is the tick's and the
  // rebuild's), and the lots are merged ONCE, when the queue is empty.
  let freezeTick = 0, STREAMING = false;
  function freezeStatic(walk) {
    let n = 0, lots = BATCH.pending, roads = BATCH_R.pending;
    for (const k of FROZEN_GROUPS) for (const c of G[k].children) {
      if (!c.updateMatrixWorld) continue;
      let fresh = !c.userData.frozen;
      // a SETTLED house (settleTick: every prop landed, nothing posed since) is not re-walked (G592): the tick's walk was
      // every premises object every 60 frames - the periodic lag the playtest felt
      if (!fresh && walk && !c.userData.skipWalk) c.traverse(o => { if (o.matrixAutoUpdate) fresh = true; });
      if (!fresh) continue;
      c.traverse(o => { o.matrixWorldAutoUpdate = true; });
      THREE.Object3D.prototype.updateMatrixWorld.call(c, true);
      if (c.userData.skipWalk) { c.updateMatrixWorld = THREE.Object3D.prototype.updateMatrixWorld; c.userData.skipWalk = false; }   // fresh again: walked until settled
      c.traverse(o => { o.matrixAutoUpdate = false; o.matrixWorldAutoUpdate = false; });
      c.userData.frozen = true; n++;
      if (k === 'lots' && !c.userData.batch) lots = true;
      if (k === 'roads' && !c.userData.batch && o.game) roads = true;
      if (k === 'lots' && o.game) c.traverse(m => { if (m.isMesh) m.castShadow = false; });   // the yards' fences, patches and cars cast none (G557)
      if (k === 'houses' && c.userData.thrift) houseThrift(c);   // a late prop rung (G557)
      if (k === 'houses') { HFROZE.n++; houseRing(c); }          // (G3416: posed and frozen - its centre is final: into the near ring)
    }
    // merged per cell as each cell goes live (G592: batchGroup leaves `pending` for a cell still streaming, and the
    // tick's walk comes back to it) - the boot's square of G554 stays gone: a step re-merges only the cells it touched
    // (a frame of the stream only marks them: the merge walks the whole group, so the tick's walk does it, every 60 frames)
    if (lots) { if (walk || !STREAMING) batchLots(); else BATCH.pending = true; }
    if (roads && o.game) { if (walk || !STREAMING) batchGroup(G.roads, BATCH_R, 'roads'); else BATCH_R.pending = true; }
    return n;
  }
  // THE LOTS BATCHED (PERF 2026-09-23). The fences share ONE finish (fenceFinish: every post bag and every deck
  // bag of the premises is the same two materials) and the yards' ground patches one material - 261 meshes, 261
  // draws, on a frame CPU-bound on its draw count. Meshes of G.lots that share a material are merged per 256 m
  // cell (world-space positions, normals through the normal matrix, every other attribute as is - the AO, the lit,
  // the window and the splat channels ride along), the sources hidden (they stay for picking and for the next
  // merge). A prop (its LOD, its shared geometry) is never merged. Re-merged whenever the set of sources changes.
  const BATCH = { cell: 256, group: null, sig: '', pending: false };
  const BATCH_L0 = BATCH;   // (G3416: batchGroup's own BATCH is its argument - the lots' is this one)
  // G3210 (METLA-ON, the user 14 Oct: "the house plots ... should never ever impact anything 4 km away. We could drop the plots
  // and the barriers in that town too"). METLA-ONOFF (G3205) measured Metlakatla ON from 3.9 km: the lots 0.8 -> 8.9 M triangles,
  // 53 -> 549 MB of geometry, ~1 % of it in view; the frame 16.5 -> 28.6 ms, 13.8 % of frames over 34 ms.
  // METLAKATLA BARE: an mk_ plot's dressing (its fence, its yard: the lot ground patch, the slab, the cars in it), an mk_ site's
  // fences and an mk_ road's guardrail are not kept - taken down at once, the teardown's way (bareMetla, buildRail); the houses,
  // the outbuildings, the roads and the town kit stay. The generation is untouched (the cook's tallies hold: GATE PREMCOOK).
  //   ?metlabare=0   kept, as before (the A/B)
  // THE LOTS NEAR-ONLY: a lot cell's merged meshes (the yards, the fences: BATCH.cells) are drawn within LOT_NEAR m of the
  // eye only (lotsNear, from render_world's frame) - nowhere else do the plots reach the far frame.
  //   ?lotnear=<m>   the radius (default 600; 0 = everywhere, as before)
  const METLA_BARE = !(typeof location !== 'undefined' && /[?&]metlabare=0(&|$)/.test(location.search || ''));
  const isMetla = id => typeof id === 'string' && id.startsWith('mk_');
  const LOT_NEAR = (m => (m ? +m[1] : 600))(typeof location !== 'undefined' && /[?&]lotnear=([0-9.]+)/.exec(location.search || ''));
  function bareMetla(h, p) {
    const drop = g => { hitDrop(g); if (g.parent) g.parent.remove(g); g.traverse(c => { if (c.geometry && !c.userData.sharedGeo) c.geometry.dispose(); }); };
    if (p.isFence) { if (h.grp) drop(h.grp); h.grp = new THREE.Group(); stats.metlaBare = (stats.metlaBare || 0) + 1; return h; }
    h.extra = (h.extra || []).filter(g => {
      if (!g || !(g.name === 'fence' || (typeof g.name === 'string' && g.name.startsWith('yard:')))) return true;
      drop(g); stats.metlaBare = (stats.metlaBare || 0) + 1; return false;
    });
    return h;
  }
  // G3416 (CITY-B): THE LOTS' CELLS IN A RING. The walk went over every lot cell of the map every 10 frames and cut two strings
  // out of each cell's key (and spread every cell into an array when one changed): a far town paid it all. The cells live in
  // a near ring (town_ring.js) - a cell leaving it is hidden once, a cell made far away is hidden as it is made - and the walk
  // visits the ring's cells only. ?townring=0: the walk of before.
  const LOTR = { ring: null, fresh: [], hidden: 0 };
  const lotSet = (cell, v) => { for (const m of cell.meshes) if (m.visible !== v) { m.visible = v; LOTR.hidden += v ? -1 : 1; } };
  function lotsNear(ex, ez) {
    if (!(LOT_NEAR > 0) || !BATCH.cells) return 0;
    if (RING_ON) return lotsRing(ex, ez);
    let n = 0; const C = BATCH.cell, R = LOT_NEAR + C * 0.71;   // (the cell's half-diagonal: a cell touching the radius stays)
    for (const [ck, cell] of BATCH.cells) {
      const i = ck.indexOf(','), cx = (+ck.slice(0, i) + 0.5) * C, cz = (+ck.slice(i + 1) + 0.5) * C;
      const v = Math.hypot(cx - ex, cz - ez) < R;
      for (const m of cell.meshes) if (m.visible !== v) { m.visible = v; n++; }
    }
    if (n) stats.lotsHidden = [...BATCH.cells.values()].reduce((a, c) => a + c.meshes.filter(m => !m.visible).length, 0);
    return n;
  }
  function lotsRing(ex, ez) {
    const t = tmNow(), C = BATCH.cell, R = LOT_NEAR + C * 0.71;
    if (!LOTR.ring) LOTR.ring = window.TOWN_RING.make({ cell: 256, move: 40, onLeave: cell => lotSet(cell, false), alive: cell => !!BATCH.cells && BATCH.cells.get(cell.ck) === cell });
    // the cells made since: into the ring, hidden at once if far (the merge makes them visible)
    for (let k = 0; k < LOTR.fresh.length; k++) {
      const cell = LOTR.fresh[k]; if (!BATCH.cells || BATCH.cells.get(cell.ck) !== cell) continue;
      LOTR.ring.add(cell, cell.cx, cell.cz, R);
      for (const m of cell.meshes) if (!m.visible) LOTR.hidden++;
      if (Math.hypot(cell.cx - ex, cell.cz - ez) >= R) lotSet(cell, false);
    }
    LOTR.fresh.length = 0;
    LOTR.ring.update(ex, ez); LOTR.ring.sweep(4);
    const L = LOTR.ring.list, h0 = LOTR.hidden;
    for (let k = 0; k < LOTR.ring.n; k++) { const cell = L[k]; lotSet(cell, Math.hypot(cell.cx - ex, cell.cz - ez) < R); }
    TM.visits += LOTR.ring.n; TM.ms[TMI.lots] += tmNow() - t;
    stats.lotsHidden = LOTR.hidden;
    return Math.abs(LOTR.hidden - h0);
  }
  function mergeInto(list) {
    const g0 = list[0].geometry, names = Object.keys(g0.attributes);
    let nV = 0, nI = 0;
    for (const m of list) { nV += m.geometry.attributes.position.count; nI += m.geometry.index.count; }
    const out = new THREE.BufferGeometry(), arrays = {};
    for (const k of names) { const a = g0.attributes[k]; arrays[k] = new a.array.constructor(nV * a.itemSize); }
    const idx = new Uint32Array(nI), nm = new THREE.Matrix3();
    let vo = 0, io = 0;
    for (const m of list) {
      const g = m.geometry, n = g.attributes.position.count;
      nm.getNormalMatrix(m.matrixWorld);
      const e = m.matrixWorld.elements, q = nm.elements;   // column-major, as three keeps them
      for (const k of names) {
        const a = g.attributes[k], dst = arrays[k], s = a.itemSize, A = a.array;
        if (k === 'position') for (let i = 0, o = vo * 3; i < n * 3; i += 3, o += 3) {
          const x = A[i], y = A[i + 1], z = A[i + 2], w = 1 / (e[3] * x + e[7] * y + e[11] * z + e[15]);
          dst[o] = (e[0] * x + e[4] * y + e[8] * z + e[12]) * w; dst[o + 1] = (e[1] * x + e[5] * y + e[9] * z + e[13]) * w; dst[o + 2] = (e[2] * x + e[6] * y + e[10] * z + e[14]) * w;
        } else if (k === 'normal') for (let i = 0, o = vo * 3; i < n * 3; i += 3, o += 3) {
          const x = A[i], y = A[i + 1], z = A[i + 2];
          const X = q[0] * x + q[3] * y + q[6] * z, Y = q[1] * x + q[4] * y + q[7] * z, Z = q[2] * x + q[5] * y + q[8] * z, l = Math.hypot(X, Y, Z) || 1;
          dst[o] = X / l; dst[o + 1] = Y / l; dst[o + 2] = Z / l;
        }
        else dst.set(A.subarray(0, n * s), vo * s);
      }
      const ix = g.index.array;
      for (let i = 0; i < g.index.count; i++) idx[io + i] = ix[i] + vo;
      vo += n; io += g.index.count;
    }
    for (const k of names) { const a = g0.attributes[k]; out.setAttribute(k, new THREE.BufferAttribute(arrays[k], a.itemSize, a.normalized)); }
    out.setIndex(new THREE.BufferAttribute(idx, 1));
    out.computeBoundingSphere();
    return out;
  }
  // THE ROADS TOO (G563): 696 road draws over the airfield, the same few pavement finishes - merged the lots' way
  const BATCH_R = { cell: 256, group: null, sig: '', pending: false };
  function batchLots() { return batchGroup(G.lots, BATCH, 'lots'); }
  function batchGroup(GR, BATCH, tag) {
    if (!THREE.Matrix3 || !THREE.BufferAttribute) return 0;
    const src = [];
    GR.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.userData.sharedGeo || o.userData.batch || !o.geometry || !o.geometry.index || Array.isArray(o.material)) return;
      if (o.material && o.material.userData && (o.material.userData.pav || o.material.userData.pavTable)) return;   // the pavement merges itself (G926)
      if (Object.values(o.geometry.attributes).some(a => a.isInterleavedBufferAttribute)) return;
      for (let p = o.parent; p && p !== GR; p = p.parent) if (p.isLOD || p.userData.batch) return;
      src.push(o);
    });
    // PER CELL (G592): a cell's merge is its own - made when the cell is LIVE (nothing queued in it, cellLive) and
    // its set of sources changed, left as it stands otherwise; a cell still streaming keeps its sources whole (and
    // BATCH.pending, so the tick comes back). It was one merge of the whole group, made when the WHOLE queue was
    // empty - with the far premises streaming by proximity, never.
    if (BATCH.group && BATCH.group.parent !== GR) { BATCH.group.traverse(o => { if (o.geometry) o.geometry.dispose(); }); BATCH.group = null; BATCH.cells = null; }
    if (!BATCH.group) { BATCH.group = new THREE.Group(); BATCH.group.name = tag + ':batches'; BATCH.group.userData.batch = true; GR.add(BATCH.group); }
    const CELLS = BATCH.cells || (BATCH.cells = new Map());
    const byCell = new Map(), c = new THREE.Vector3();
    for (const m of src) {
      m.updateWorldMatrix(true, false);
      if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
      c.copy(m.geometry.boundingSphere.center).applyMatrix4(m.matrixWorld);
      const ck = Math.floor(c.x / BATCH.cell) + ',' + Math.floor(c.z / BATCH.cell);
      let L = byCell.get(ck); if (!L) byCell.set(ck, L = []); L.push(m);
    }
    for (const ck of CELLS.keys()) if (!byCell.has(ck)) byCell.set(ck, []);
    let n = 0, made = 0, pend = false;
    for (const [ck, list] of byCell) {
      const sig = list.map(m => m.id).join(','), was = CELLS.get(ck);
      if (was && was.sig === sig) { n += was.meshes.length; continue; }
      if (!cellLive(ck)) { pend = true; if (was) n += was.meshes.length; continue; }
      if (was) { for (const mesh of was.meshes) { BATCH.group.remove(mesh); mesh.geometry.dispose(); } for (const m of was.src) if (m.parent) m.visible = true; }
      const buckets = new Map();
      for (const m of list) {
        const key = m.material.uuid + '|' + m.castShadow + ',' + m.receiveShadow + ',' + m.renderOrder +
          '|' + Object.keys(m.geometry.attributes).sort().map(k => k + ':' + m.geometry.attributes[k].itemSize + ':' + m.geometry.attributes[k].array.constructor.name).join(',');
        let b = buckets.get(key); if (!b) buckets.set(key, b = []); b.push(m);
      }
      const cell = { sig, meshes: [], src: [], ck };
      if (BATCH === BATCH_L0) { const i = ck.indexOf(','); cell.cx = (+ck.slice(0, i) + 0.5) * BATCH.cell; cell.cz = (+ck.slice(i + 1) + 0.5) * BATCH.cell; }
      for (const bl of buckets.values()) {
        if (bl.length < 2) { bl[0].visible = true; continue; }
        const mesh = new THREE.Mesh(mergeInto(bl), bl[0].material);
        mesh.castShadow = bl[0].castShadow; mesh.receiveShadow = bl[0].receiveShadow; mesh.renderOrder = bl[0].renderOrder;
        mesh.userData.batch = true; mesh.name = tag + ':batch';
        BATCH.group.add(mesh); cell.meshes.push(mesh);
        for (const m of bl) { m.visible = false; cell.src.push(m); }
      }
      if (list.length) CELLS.set(ck, cell); else CELLS.delete(ck);
      if (BATCH === BATCH_L0 && RING_ON) { if (was && LOTR.ring) { for (const m of was.meshes) if (!m.visible) LOTR.hidden--; LOTR.ring.remove(was); } if (list.length) LOTR.fresh.push(cell); }   // (G3416: the lots' ring)
      n += cell.meshes.length; made++;
    }
    BATCH.pending = pend;
    stats[tag + 'Batches'] = n; stats[tag + 'Batched'] = 0; for (const cl of CELLS.values()) stats[tag + 'Batched'] += cl.src.length;
    return made;
  }

  // THE LOTS group stands at the premises frame: what the village's plan functions draw in the
  // premises frame (fences, lot patches, cars, boats) goes in here untransformed
  const placeLots = () => { const a = O.frame.anchor; G.lots.position.set(a.x, 0, a.z); G.lots.rotation.y = O.frame.yaw; PRINT.frame++; };
  placeLots();
  scene.add(root);
  const stats = { tris: 0, chunks: 0, ms: 0, houses: 0, houseTris: 0, trees: 0, queued: 0, lights: 0, objects: 0, litNow: 0, animals: 0, animalsShown: 0 };
  // THE LIFE (SCENERY LIFE, 2026-09-23): src/viewer/scenery_life.js stands people, wall clutter, rubbish, parked cars, small
  // structures and antennas round what is BUILT here, by laws from the record's seed (rec.life, contract v1.22); drawn in a
  // handful of instanced draws, every kind cut by distance. It reads the built houses' own reports (HOUSES[].built)
  const LIFE = (typeof window !== 'undefined' && window.SCENERY_LIFE) ? window.SCENERY_LIFE.make(THREE, {
    root, game: !!o.game, record: () => rec, frame: () => O.frame, heightAt: (x, z) => heightAt(x, z), waterY: () => (world.waterH ? world.waterH(0, 0) : -1e9), waterAt: (x, z) => (world.waterH ? (world.waterHBuild || world.waterH)(x, z) : -1e9),   // (G1406: the build read)
    houses: () => HOUSES, plots: () => O.records.plots, roads: () => O.roads, runways: () => O.runways, zones: () => (O.rec || rec).layers.zones,
    aprons: () => ((O.rec || rec).layers.surface || []).filter(e => e.apron && e.poly && e.poly.length > 2).map(e => e.poly),   // (v1.36: the composed record's - an area's wheels are a surface there)
    objects: () => (rec.layers.objects || []).filter(e => e.kind !== 'aircraft' && isFinite(e.x)).map(e => { const w = O.frame.toWorld(e.x, e.z); return { x: w[0], z: w[1], r: e.kind === 'billboard' ? (+e.w || 3) / 2 + 0.6 : e.kind === 'tree' ? 1.5 : 1.3 }; }),
    aircraft: () => (rec.layers.objects || []).filter(e => e.kind === 'aircraft').map(e => { const w = O.frame.toWorld(e.x, e.z); return { x: w[0], z: w[1], yaw: (e.yaw || 0) + O.frame.yaw }; }),
    sites: () => (rec.layers.sites || []).filter(st => st.at && O.runways.some(r => r.c && Math.hypot(r.c[0] - st.at.x, r.c[1] - st.at.z) < (r.len || 1000) / 2 + 900)).map(st => { let rw = null, rd = Infinity; for (const r of O.runways) if (r.c) { const d = Math.hypot(r.c[0] - st.at.x, r.c[1] - st.at.z) - (r.len || 1000) / 2; if (d < rd) { rd = d; rw = r.id; } } return { x: st.at.x, z: st.at.z, id: st.id, runway: rw }; }),
    items: () => O.records.items,   // the site items' feet (a site's own life covers them, v1.22.1)
    cover: (x, z) => (world.coverAt ? world.coverAt(x, z, 1) : null),   // the pavement law (v1.17.1): nothing stands on a road
    pavedNear: O.pavedNear ? (x, z, m, skip) => O.pavedNear(x, z, m, skip) : null,   // G1003: any pavement here or within m, but `skip`
    eye: () => (o.eye ? o.eye() : null), lampsOn: () => LAMPS.on, queued: () => (o.game && !(o.editing && o.editing()) ? STREAM.near : queue.length), obstacles: () => OBS(), onTraffic: () => { syncTraffic(); },
  }) : null;
  // THE LAMP POOL (G449 - G417's account, whose code never reached the tree: the commit carried the
  // HANDOVER, the doc and the F8 dial only). Every built thing publishes its lights (HOUSE_GEN
  // stats.lit.lights: the bulb's place in the house frame, colour, level k, reach; the fixtures
  // are GEOMETRY placed by placeBuilt, the day says whether they glow). A CONSTANT pool of eight
  // PointLights on the premises root - a count that changes recompiles every lit material
  // (cockpit.js's own note) - is re-assigned every 30 frames to the published lamps nearest the
  // eye within 500 m; `on` = (2 deg - sunEl) / 4 clamped (they fade in through the horizon); the
  // level is the village bench's night (k x 2.2 x 1.1 x gain 2, judged at exposure ~1) DIVIDED by
  // the live exposure base - a source judged at one exposure under a schedule that opens 15
  // stops. The lit panes follow: each finish's glass uniform uLitK (its base the generator's
  // lightK) x on x the runway lenses' colour-keeping dimmer. The world switchboard declares it
  // as `lamps` (render_world) and the mute is honoured here. F8: `village lamps` reads .gain.
  let TARR = null;   // the town's texture arrays (G574, hlodBuild) - above LAMPS, which reads it (G570: no TDZ)
  // G1340 (SHADER-GUARD) THE POOL'S COUNT IS FIXED: ARMED (all N visible) OR NOT (none). three keys every lit program on
  // the count of VISIBLE point lights, and the pool used to show only the lamps it had assigned - the published lamps
  // within `reach` of the eye, 0..8 - so from dusk on every change in that count re-keyed every lit material in the
  // world: ~60 programs linked synchronously in ONE frame, the ground's five at ~12 s each (the user's flight logs,
  // 2026-10-03: 79 s frames at the line-up skip's take-off, 97 s at a roll-out after an hour in the shed as the day
  // crossed dusk). Now an armed pool keeps all N visible, an unassigned one at intensity 0, and the pool arms / disarms
  // only when the day crosses the lamps' threshold - and then only once `prep(want)` (the host's background compile of
  // the other count, app.js) has linked its programs: until it resolves the pool stays as it was. Without a prep (the
  // benches) it switches at once, as before.
  const LAMPS = { pool: [], pub: [], glass: new Map(), lens: new Set(), smoke: new Set(), glowKeys: new Set(), gain: 2, on: 0, litNow: 0, frame: 0, muted: false, N: 8, reach: 500,
    armed: false, prep: null, prepping: null, ready: null, prepTok: 0 };
  // ?lampsfixed=1 (PERF-LEAD 22 Nov, OPT-IN, the default unchanged): THE POOL KEEPS ITS COUNT BY DAY TOO. Armed or not is
  // today's only change in the world's light counts (8 + the aircraft's 2 point lights at night, 2 by day), and crossing
  // the threshold re-keys every lit material: 164 programs made at noon after a night load (Codex's trace, 21 Nov). With
  // the flag the 8 stay VISIBLE at every hour, at intensity 0 while the day does not ask for them: one count, one set of
  // programs, nothing to link when the time of day changes. Its price is the test's question: 8 more point-light
  // iterations a lit fragment by day, and day programs as heavy as the night's. fixedCount is the hook app.js already
  // reads (lampsPrep has nothing to prepare; craftHullWarm warms the hull capture's own signature).
  LAMPS.fixedCount = typeof location !== 'undefined' && /[?&]lampsfixed=1(&|$)/.test(location.search || '');
  if (LAMPS.fixedCount) LAMPS.armed = true;
  const lampPoolInit = () => {
    if (LAMPS.pool.length) return;
    for (let i = 0; i < LAMPS.N; i++) { const l = new THREE.PointLight(0xffffff, 0, 10, 1.6); l.castShadow = false; l.visible = LAMPS.armed; l.name = 'premises:lamp' + i; root.add(l); LAMPS.pool.push(l); }  // pre-ok: intensity 0 here; LAMPS.update drives it x P
  };
  // arm(on): the pool's count, now (the host's compile dress and the roll-out's key call it; update() goes through prep)
  LAMPS.arm = on => { lampPoolInit(); on = LAMPS.fixedCount || !!on; LAMPS.armed = on; for (const l of LAMPS.pool) { l.visible = on; if (!on) l.intensity = 0; } return on; };
  // want(on): the count the day asks for (the lamps' level `on` 0..1)
  LAMPS.want = on => LAMPS.fixedCount || (on > 0 && !LAMPS.muted);
  // lit(on): the pool gives light (the same test as want, but for ?lampsfixed=1, where the count no longer says it)
  LAMPS.lit = on => on > 0 && !LAMPS.muted;
  const _lp = new THREE.Vector3();
  // eye: a Vector3; on: the day's 0..1; ex: the live exposure base
  LAMPS.update = (eye, on, ex) => {
    lampPoolInit();
    LAMPS.on = on;
    // G2620 THE PRE-EXPOSURE: every radiance here x P (light_rig: 1 by day, 2^14 at night) - the pool, the panes, the town's
    // lit panes, the fixtures' glass and the smoke (the animals' plume reads smokeK); the dimmers stay on the TRUE exposure
    const Pp = (typeof LIGHT_RIG !== 'undefined' && LIGHT_RIG.P) ? LIGHT_RIG.P() : 1;
    const kGlass = 0.45 * Math.pow(0.92 / Math.max(0.92, ex), 1.0) * Pp, kLamp = 2.2 * 1.1 * LAMPS.gain / Math.max(1, ex) * Pp;
    // the panes: the generator's lightK (judged on the bench by DAY, 2.2) x 0.45 x the exposure's inverse - a lit window at night is warm, not white (at the lenses' 0.9 the mill's windows saturated)
    for (const [u, base] of LAMPS.glass) u.value = base * on * kGlass * (LAMPS.muted ? 0 : 1);
    LAMPS.kLit = on * kGlass * (LAMPS.muted ? 0 : 1); if (TARR) TARR.lit.value = LAMPS.kLit;   // the town's lit panes (G574): the base rides the slot
    // the chimney smoke is lit by the sky: its unlit colour dimmed back through the exposure schedule (a haze, not a lamp)
    // the fixtures' own glass (G456): the author's emissive x on x the lenses' colour-keeping dimmer, every placement of a lit prop key together
    const kFix = LAMPS.muted ? 0 : on * Math.pow(0.92 / Math.max(0.92, ex), 0.9) * Pp;
    if (typeof propSetGlowOf === 'function') for (const key of LAMPS.glowKeys) propSetGlowOf(key, kFix);
    // a generator's lamp glass (the piers' posts, _marine_gen): the same hand. It was a constant x P, which never reached the frame at
    // night and a white-hot square at every hour on the page before P (the user 4 Nov: "the few lights do not seem to reflect")
    for (const m of LAMPS.lens) m.emissiveIntensity = m.userData.lampGlass * kFix;   // pre-ok: kFix carries P
    const kSmoke = Math.pow(0.92 / Math.max(0.92, ex), 1.35) * Pp;   // 1.35: at the night's 6444 the haze sits at ~5 % of its day grey - the moonlit ground's own level (1.1 left a 40 % column over every chimney)
    for (const u of LAMPS.smoke) u.value = kSmoke;
    LAMPS.smokeK = kSmoke;                                   // the animals' plume takes the same hand (animal_run.js)
    const want = LAMPS.want(on);
    if (want !== LAMPS.armed) {
      if (!LAMPS.prep || LAMPS.ready === want) LAMPS.arm(want);
      else if (LAMPS.prepping !== want) {   // the other count's programs, linked in the background; the pool waits for them
        const tok = ++LAMPS.prepTok; LAMPS.prepping = want; LAMPS.ready = null;
        Promise.resolve().then(() => LAMPS.prep(want)).catch(e => console.warn('lamps prep:', e && e.message))
          .then(() => { if (tok === LAMPS.prepTok) { LAMPS.ready = want; LAMPS.prepping = null; } });
      }
    }
    if (!LAMPS.lit(on) || !LAMPS.armed) { for (const l of LAMPS.pool) l.intensity = 0; LAMPS.litNow = stats.litNow = 0; if (LAMPS.streaks && typeof WATER !== 'undefined' && WATER.lamps) { WATER.lamps(null); LAMPS.streaks = null; } return; }
    if ((LAMPS.frame++ % 30) === 0 || !LAMPS.near) {
      // the published lamps of the groups still standing, in the world, the nearest first
      const pub = LAMPS.pub = LAMPS.pub.filter(e => e.grp.parent && (!e.chunk || e.grp.parent.parent));   // (G2955: a line's lamp chunk stays parented to its line - the line itself must still stand)
      for (const e of pub) if (!e.wp || e.move) { e.grp.updateWorldMatrix(true, false); _lp.set(e.p[0], e.p[1], e.p[2]); e.grp.localToWorld(_lp); e.wp = [_lp.x, _lp.y, _lp.z]; }
      const r2 = LAMPS.reach * LAMPS.reach;
      LAMPS.near = pub.map(e => { const dx = e.wp[0] - eye.x, dy = e.wp[1] - eye.y, dz = e.wp[2] - eye.z; return [dx * dx + dy * dy + dz * dz, e]; })
        .filter(q => q[0] < r2 && !(q[1].chunk && !q[1].grp.visible)).sort((a, b) => a[0] - b[0]).slice(0, LAMPS.N).map(q => q[1]);
    }
    const near = LAMPS.near;
    for (let i = 0; i < LAMPS.pool.length; i++) {
      const l = LAMPS.pool[i], e = near[i];
      if (!e) { l.intensity = 0; continue; }   // (G1340: stays visible - the count is the program key)
      if (e.move) { e.grp.updateWorldMatrix(true, false); _lp.set(e.p[0], e.p[1], e.p[2]); e.grp.localToWorld(_lp); e.wp = [_lp.x, _lp.y, _lp.z]; }   // GTRAM: a cabin's lamp rides with it
      l.position.set(e.wp[0], e.wp[1], e.wp[2]);
      l.color.setRGB(e.col[0], e.col[1], e.col[2]);
      l.distance = e.range; l.intensity = e.k * kLamp * on;
    }
    LAMPS.litNow = stats.litNow = near.length;
    // NIGHT-SHINE: the lamps whose streaks the sea draws (water.js lamps): the 12 nearest within 2.5 km, re-listed with the pool; each at the hero's level
    // (0.34 of its own k, an exposed level x P like kFix), on with the lamps; water.js fades them in on its deep-night ramp
    if (typeof WATER !== 'undefined' && WATER.lamps) {
      if ((LAMPS.frame % 30) === 1 || !LAMPS.streaks) {
        LAMPS.streaks = LAMPS.pub.filter(e => e.wp && !(e.chunk && !e.grp.visible)).map(e => { const dx = e.wp[0] - eye.x, dz = e.wp[2] - eye.z; return [dx * dx + dz * dz, e]; })
          .filter(q => q[0] < 2500 * 2500).sort((a, b) => a[0] - b[0]).slice(0, 12).map(q => q[1]);
      }
      const kS = LAMPS.muted ? 0 : 0.34 * on * Pp / Math.max(0.92, ex);
      WATER.lamps(LAMPS.streaks.map(e => ({ p: e.wp, c: [e.col[0] * e.k * kS, e.col[1] * e.k * kS, e.col[2] * e.k * kS] })));   // pre-ok: kS carries P
    }
  };
  // (G1340: mute darkens the pool and keeps its count - update() disarms it through prep)
  LAMPS.mute = () => { LAMPS.muted = true; for (const l of LAMPS.pool) l.intensity = 0; for (const [u] of LAMPS.glass) u.value = 0; LAMPS.kLit = 0; if (TARR) TARR.lit.value = 0; if (typeof propSetGlowOf === 'function') for (const key of LAMPS.glowKeys) propSetGlowOf(key, 0); };
  LAMPS.unmute = () => { LAMPS.muted = false; };
  // the bench's bounds are the world's window; the game's are the premises' extent in the world (+ a margin)
  const extentWorld = () => { const F = O.frame, e = O.extent, c = [F.toWorld(e.x0, e.z0), F.toWorld(e.x1, e.z0), F.toWorld(e.x1, e.z1), F.toWorld(e.x0, e.z1)]; return { x0: Math.min(...c.map(q => q[0])) - 40, z0: Math.min(...c.map(q => q[1])) - 40, x1: Math.max(...c.map(q => q[0])) + 40, z1: Math.max(...c.map(q => q[1])) + 40 }; };
  const bounds = o.game ? extentWorld() : (world.bounds || { x0: -160, z0: -160, x1: 160, z1: 160 });
  let W = bounds.x1 - bounds.x0, H = bounds.z1 - bounds.z0;

  // ---- the ground, with the overlay and the wear -----------------------------
  const groundMat = MATLIB.make(THREE, 'std', { color: o.grass ? 0xffffff : 0x87906f, roughness: 0.97, metalness: 0 }, 'terrain / premises ground / chunks');
  if (o.grass) { groundMat.map = o.grass.map || null; groundMat.normalMap = o.grass.normalMap || null; }
  // THE MATERIAL MAP (v8): the material polygons composited in priority order into four SLOTS (the
  // map's four channels, one PBR set each - a premises wears up to four sets); the ground shader
  // mixes the sets in by the slot weights, tiled in world metres
  // a DATA texture, not a canvas: a 2D canvas premultiplies its colour by its alpha on store, and a slot in the
  // alpha channel at 0 wiped the other three - four honest bytes per pixel
  // THE MAP'S OWN BOUNDS (G434): the game paints it over the UNION of the material polygons (+ their
  // fades), not over the extent - an extent that spans a field, a village 4 km off and the road
  // between would give a 45 m taxiway four texels; 1024 in the game, the bench keeps its 512 window
  const MMN = o.game ? 1024 : 512, MMD = new Uint8Array(MMN * MMN * 4);
  const mb = { x0: 0, z0: 0, x1: 1, z1: 1 };           // the map's bounds in the world; W/H below when not the game
  let MW = 1, MH = 1;
  const matTex = new THREE.DataTexture(MMD, MMN, MMN, THREE.RGBAFormat); matTex.flipY = false; matTex.wrapS = matTex.wrapT = THREE.ClampToEdgeWrapping; matTex.minFilter = THREE.LinearFilter; matTex.magFilter = THREE.LinearFilter; matTex.needsUpdate = true;
  const SLOTS = [null, null, null, null];   // set keys by slot
  const uMat = { value: matTex }, uMatOn = { value: 0 }, uTile = { value: new THREE.Vector4(2.4, 2.4, 2.4, 2.4) }, uMB = { value: new THREE.Vector4(0, 0, 1, 1) };
  const uSet = [0, 1, 2, 3].map(() => ({ value: null }));
  const SET_TEX = {};
  const texSets = () => Object.assign({}, (typeof LOT_TEX_SETS !== 'undefined' && LOT_TEX_SETS) || {}, (typeof SITE_TEX_SETS !== 'undefined' && SITE_TEX_SETS) || {});
  function setTex(key) {
    if (SET_TEX[key]) return SET_TEX[key];
    const S = texSets()[key]; if (!S || !S.diff) return null;
    const t = new THREE.Texture(S.diff); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace;
    if (S.diff.complete && S.diff.naturalWidth) t.needsUpdate = true; else S.diff.addEventListener('load', () => { t.needsUpdate = true; if (o.onBuilt) o.onBuilt(0, 0); });
    SET_TEX[key] = t; return t;
  }
  // the injection: after the map, the slots' sets mixed in by their weights (both the bench ground and the game patch)
  // THE SLOTS A PROGRAM DECLARES ARE THE SLOTS IN USE (G527.1): the map + four sets were five texture units
  // on every ground that took the injection, and the inner ring's patch twin is eleven - sixteen, the
  // limit, nothing to spare: one sampler more on a graphics tier and the link failed and no premises
  // ground drew at all (the perf session, 2026-09-23). A record paints with one or two sets (Jolene: one);
  // the program declares the map and those alone, keyed by the count, recompiled when an edit changes it
  let NSLOT = 0;
  const CH4 = ['r', 'g', 'b', 'a'], TL4 = ['x', 'y', 'z', 'w'];
  function injectMaterials(sh) {
    const n = NSLOT; if (!n) return;   // no set painted: no unit spent
    sh.uniforms.uMat = uMat; sh.uniforms.uMatOn = uMatOn; sh.uniforms.uTile = uTile; sh.uniforms.uMB = uMB;
    for (let i = 0; i < n; i++) sh.uniforms['uSet' + i] = uSet[i];
    if (sh.vertexShader.indexOf('varying vec3 vPW;') < 0) sh.vertexShader = 'varying vec3 vPW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vPW = transformed;');
    sh.fragmentShader = (sh.fragmentShader.indexOf('varying vec3 vPW;') < 0 ? 'varying vec3 vPW;\n' : '') + 'uniform sampler2D uMat, ' + [0, 1, 2, 3].slice(0, n).map(i => 'uSet' + i).join(', ') + ';\nuniform vec4 uMB, uTile;\nuniform float uMatOn;\n' +
      // AFTER THE GROUND'S OWN STACK (G434): the island's ground hook appends its albedo (class, tint,
      // radar, shade, snow) right after map_fragment and that overwrote every material painted there -
      // on Jolene no material polygon had ever shown. The mix goes in ahead of color_fragment now, the
      // last stop before the lighting, whatever a ground hook did to the map's colour before it.
      sh.fragmentShader.replace('#include <color_fragment>', '\n' +
        '  if (uMatOn > 0.5) { vec4 mw = texture2D(uMat, (vPW.xz - uMB.xy) / uMB.zw);\n' +
        [0, 1, 2, 3].slice(0, n).map(i => '    if (mw.' + CH4[i] + ' > 0.001) diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(uSet' + i + ', vPW.xz / uTile.' + TL4[i] + ').rgb, mw.' + CH4[i] + ');\n').join('') +
        '  }\n#include <color_fragment>');
  }
  // the map painted: every material polygon in priority order, "over" per pixel with its fade weight
  // (PERF-WORLDBUILD: cut in three - the set-up (the bounds, the slots, the tiles), the raster (PREM_MATERIAL_RASTER: here,
  // or the house worker's under ?patchw=1 - paintMaterialsSteps below), the finish (the uniforms, the slot count))
  // WS-132 (30 Nov 2026, the user: every scenery edit 'almost 30 seconds'): THE MAP IS PAINTED AGAIN ONLY WHEN WHAT IT IS MADE
  // OF CHANGED. The raster (2.7 s of every edit on the user's AFB, node) is a pure function of the composed material polygons
  // (O.materials: id, poly, box, set, tile, fade - the record's material layer, nothing else), the frame, the map's size and,
  // with no polygon, the bounds (matSetup, PREM_MATERIAL_RASTER: it reads nothing but its arguments); when their signature
  // is the one the bytes were painted from, the bytes, the slots and the uniforms stand as they are. ?matskip=0 or
  // window.FLYDIY_MATSKIP = false: painted on every rebuild, as before. GATE STRIPINC 2: the bytes after each edit = a full paint.
  let matMapSig = null; const MATSKIP = { n: 0, painted: 0 };
  const matSkipOn = () => !(typeof window !== 'undefined' && (window.FLYDIY_MATSKIP === false || /[?&]matskip=0(?:&|$)/.test((typeof location !== 'undefined' && location.search) || '')));
  const matSigOf = () => { try { const mats = O.materials || []; return JSON.stringify([mats, O.frame || null, MMN, !!o.game, o.game && mats.length ? null : [bounds.x0, bounds.z0, bounds.x1, bounds.z1]]); } catch (e) { return null; } };
  const matKept = sig => { if (!(matSkipOn() && sig && sig === matMapSig)) return false; MATSKIP.n++; stats.materials = (O.materials || []).length; return true; };
  function paintMaterials() { const sig = matSigOf(); if (matKept(sig)) return; const S = matSetup(); matFinish(PREM_MATERIAL_RASTER(O, MMD, MMN, mb, MW, MH, S.slots), S.mats); matMapSig = sig; MATSKIP.painted++; }
  function matSetup() {
    const mats = O.materials || [], F = O.frame, N = MMN;
    const D = MMD; D.fill(0);
    // the bounds: the bench's window; the game's the polygons' union with their fades and a texel's margin
    if (o.game && mats.length) {
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (const m of mats) for (const q of [[m.bbox.x0, m.bbox.z0], [m.bbox.x1, m.bbox.z0], [m.bbox.x1, m.bbox.z1], [m.bbox.x0, m.bbox.z1]]) { const w = F.toWorld(q[0], q[1]); x0 = Math.min(x0, w[0] - m.fade - 4); z0 = Math.min(z0, w[1] - m.fade - 4); x1 = Math.max(x1, w[0] + m.fade + 4); z1 = Math.max(z1, w[1] + m.fade + 4); }
      mb.x0 = x0; mb.z0 = z0; mb.x1 = x1; mb.z1 = z1;
    } else { mb.x0 = bounds.x0; mb.z0 = bounds.z0; mb.x1 = bounds.x1; mb.z1 = bounds.z1; }
    MW = Math.max(1, mb.x1 - mb.x0); MH = Math.max(1, mb.z1 - mb.z0);
    uMB.value.set(mb.x0, mb.z0, MW, MH);
    for (let i = 0; i < 4; i++) SLOTS[i] = null;
    const slotOf = key => { let k = SLOTS.indexOf(key); if (k < 0) { k = SLOTS.indexOf(null); if (k < 0) return -1; SLOTS[k] = key; } return k; };
    const slots = [];
    for (const m of mats) {
      const k = slotOf(m.set); slots.push(k); if (k < 0) { console.warn('premises: a fifth material set (' + m.set + ') has no slot'); continue; }
      const tile = m.tile || (texSets()[m.set] || {}).tile || 2.4;
      uTile.value.setComponent(k, tile);
    }
    return { mats, slots };
  }
  function matFinish(any, mats) {
    for (let i = 0; i < 4; i++) uSet[i].value = SLOTS[i] ? setTex(SLOTS[i]) : null;
    uMatOn.value = any ? 1 : 0;
    // the slot count the programs declare (G527.1): a change recompiles every ground that takes the injection
    const used = SLOTS.filter(Boolean).length;
    if (used !== NSLOT) { NSLOT = used; groundMat.needsUpdate = true; for (const M of patchMatOwn) if (M) M.needsUpdate = true; }
    matTex.needsUpdate = true;
    stats.materials = mats.length;
  }
  // the game's first rebuild (rebuildSteps): the raster asked of the house worker under ?patchw=1 - the page sets up, sleeps
  // on the answer through the host (FLYDIY_WORLD_WAIT), takes the bytes and finishes; any miss rasters here, as before
  function* paintMaterialsSteps() {
    const sig = matSigOf(); if (matKept(sig)) return;
    const S = matSetup();
    let any = null;
    if (PATCHW.on && S.mats.length && typeof window !== 'undefined' && window.FLYDIY_WORLD_ASYNC === true && hwOn()) {
      const seq = ++PATCHW.seq; let ans = null;
      HWK.onMatmap = m => { if (m.seq === seq) ans = m; };
      if (HWK.post({ cmd: 'matmap', epoch: HWQ.epoch, seq, N: MMN, mb: { x0: mb.x0, z0: mb.z0 }, MW, MH, slots: S.slots, src: String(PREM_MATERIAL_RASTER) })) {
        const tW = performance.now();
        while (!ans && hwOn()) { window.FLYDIY_WORLD_WAIT = HWK.next(); yield 'materials: the map'; }
        PATCHW.waitMs += performance.now() - tW;
        if (ans && ans.d && ans.d.length === MMD.length) { MMD.set(ans.d); any = !!ans.any; PATCHW.matmap = 'worker'; PATCHW.matMs = Math.round(ans.ms || 0); }
        else if (ans && ans.miss) console.warn('house worker: the material map (' + ans.miss + ') - rastered here');
      }
    }
    if (any === null) { any = PREM_MATERIAL_RASTER(O, MMD, MMN, mb, MW, MH, S.slots); PATCHW.matmap = 'here'; }
    matFinish(any, S.mats); matMapSig = sig; MATSKIP.painted++;
  }
  const OV = document.createElement('canvas'); OV.width = OV.height = 1024;
  const ovTex = new THREE.CanvasTexture(OV); ovTex.flipY = false; ovTex.wrapS = ovTex.wrapT = THREE.ClampToEdgeWrapping;
  const WR = document.createElement('canvas'); WR.width = WR.height = 1024;
  const wearTex = new THREE.CanvasTexture(WR); wearTex.flipY = false; wearTex.wrapS = wearTex.wrapT = THREE.ClampToEdgeWrapping;
  const uOv = { value: ovTex }, uWear = { value: wearTex }, uB = { value: new THREE.Vector4(bounds.x0, bounds.z0, W, H) }, uOvOn = { value: 1 }, uWaterY = { value: world.waterH ? world.waterH(0, 0) : -1e9 };
  // the game's bounds follow the extent (the material map is painted over them): refreshed on a rebuild
  const refreshBounds = () => { if (!o.game) return; const b = extentWorld(); bounds.x0 = b.x0; bounds.z0 = b.z0; bounds.x1 = b.x1; bounds.z1 = b.z1; W = bounds.x1 - bounds.x0; H = bounds.z1 - bounds.z0; uB.value.set(bounds.x0, bounds.z0, W, H); };
  groundMat.onBeforeCompile = sh => {
    if (typeof ATMO !== 'undefined') ATMO.inject(sh);   // S4: the aerial-perspective sampler (a hook of its own loses the prototype's)
    sh.uniforms.uOv = uOv; sh.uniforms.uWear = uWear; sh.uniforms.uB = uB; sh.uniforms.uOvOn = uOvOn; sh.uniforms.uWaterY = uWaterY;
    sh.vertexShader = 'varying vec3 vPW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vPW = transformed;');
    sh.fragmentShader = 'varying vec3 vPW;\nuniform sampler2D uOv, uWear;\nuniform vec4 uB;\nuniform float uOvOn, uWaterY;\n' +
      'float pHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\n' +
      'float pNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);\n' +
      '  return mix(mix(pHash(i), pHash(i + vec2(1, 0)), f.x), mix(pHash(i + vec2(0, 1)), pHash(i + vec2(1, 1)), f.x), f.y); }\n' +
      sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n' +
        '  { vec2 uvw = (vPW.xz - uB.xy) / uB.zw;\n' +
        // the roads worn to earth (the village's wear canvas, verbatim in spirit)
        '    float wr = texture2D(uWear, uvw).r;\n' +
        '    float n = pNoise(vPW.xz * 3.1) * 0.6 + pNoise(vPW.xz * 9.7) * 0.4;\n' +
        '    float wear = smoothstep(0.15, 0.75, wr * (0.75 + 0.5 * n));\n' +
        '    vec3 earth = vec3(0.31, 0.26, 0.19) * (0.8 + 0.4 * pNoise(vPW.xz * 13.0));\n' +
        '    diffuseColor.rgb = mix(diffuseColor.rgb, earth, wear * 0.9);\n' +
        // the beach below a step above the tide
        '    float beach = 1.0 - smoothstep(uWaterY + 0.25, uWaterY + 1.1, vPW.y);\n' +
        '    vec3 sand = vec3(0.42, 0.39, 0.33) * (0.85 + 0.3 * pNoise(vPW.xz * 5.0));\n' +
        '    diffuseColor.rgb = mix(diffuseColor.rgb, sand, beach * 0.85);\n' +
        // the editor's overlay: surface classes, no-tree polygons
        '    vec4 ov = texture2D(uOv, uvw);\n' +
        '    diffuseColor.rgb = mix(diffuseColor.rgb, ov.rgb, ov.a * uOvOn); }');
    injectMaterials(sh);
  };
  groundMat.customProgramCacheKey = () => 'premises-ground-s' + NSLOT;   // the slot count is in the source (G527.1)
  const chunks = new Map();
  const ci0 = Math.floor(bounds.x0 / CHUNK), ci1 = Math.ceil(bounds.x1 / CHUNK) - 1, cj0 = Math.floor(bounds.z0 / CHUNK), cj1 = Math.ceil(bounds.z1 / CHUNK) - 1;
  // G1406 (METLA-LOAD): THE BUILD READ (20_world.js terrainHBuild) - what is built here (the patch, the roads, the polygons,
  // the rails, the life, the cars) reads the cooked raster where its cell is cooked and the analytic composer elsewhere,
  // never a lazy bake: with the town on, these readers baked ~11 000 tiles over Metlakatla at every boot
  // (functions, not consts: heightAt is hoisted and the life's host can read it before this line runs)
  function groundB(x, z) { if (PATCHF) return PATCHF.g;   // (PERF-WORLDBUILD ?patchw=1: the patch vertex being sampled - its build read came from the house worker)
    return world.terrainHBuild ? world.terrainHBuild(x, z) : world.terrainH(x, z); }
  const waterB = world.waterHBuild || world.waterH;
  function heightAt(x, z) { return o.game ? groundB(x, z) : O.terrainH(x, z, world.terrainH(x, z)); }
  function buildChunk(i, j) {
    const k = i + ',' + j;
    const old = chunks.get(k);
    if (old) { G.ground.remove(old); old.geometry.dispose(); }
    const x0 = Math.max(bounds.x0, i * CHUNK), z0 = Math.max(bounds.z0, j * CHUNK);
    const x1 = Math.min(bounds.x1, (i + 1) * CHUNK), z1 = Math.min(bounds.z1, (j + 1) * CHUNK);
    const nx = Math.max(1, Math.round((x1 - x0) / o.cell)), nz = Math.max(1, Math.round((z1 - z0) / o.cell));
    const pos = new Float32Array((nx + 1) * (nz + 1) * 3), uv = new Float32Array((nx + 1) * (nz + 1) * 2);
    let p = 0, u = 0;
    for (let a = 0; a <= nx; a++) for (let b = 0; b <= nz; b++) {
      const x = x0 + (x1 - x0) * a / nx, z = z0 + (z1 - z0) * b / nz;
      pos[p++] = x; pos[p++] = heightAt(x, z); pos[p++] = z;
      uv[u++] = x / 2.4; uv[u++] = z / 2.4;
    }
    const idx = new (pos.length / 3 > 65535 ? Uint32Array : Uint16Array)(nx * nz * 6);
    let q = 0;
    for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) {
      const v = a * (nz + 1) + b;
      idx[q++] = v; idx[q++] = v + 1; idx[q++] = v + nz + 2; idx[q++] = v; idx[q++] = v + nz + 2; idx[q++] = v + nz + 1;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, groundMat);
    m.receiveShadow = true; m.castShadow = false; m.name = 'chunk:' + k; m.userData.chunk = [i, j];
    G.ground.add(m); chunks.set(k, m);
    return nx * nz * 2;
  }

  // ---- the water --------------------------------------------------------------
  let water = null;
  // THE PATCH (game): one fine mesh over the extent, 2 m polys, its border tucked 2.2 m under the ring
  // (the strips' own W13.2 law), the world's outer texture on it; re-sampled in place on a rebuild
  // ...IN CHUNKS (G434): 64 m chunks over the extent, and only the ones the record TOUCHES are built - a
  // modifier's box (a grade, a flatten, a shelf), a surface or material polygon, a road, a strip and
  // its shoulder, a zone (its plots), a site, an object - each with its falloff's margin. An extent
  // spanning a field, a village 4 km away and the road between built 5 M vertices over the muskeg
  // in between where nothing was composed; the chunks the record touches are a tenth of that. The
  // border of the built region tucks 2.2 m under the ring as the whole patch did: a vertex reads its
  // distance to the nearest UNBUILT neighbour chunk (the 40 m fade fits inside one chunk).
  let patch = null, patchKey = '', patchAct = null;
  const patchMatOwn = [null, null];   // G527: [the patchMat's clone, the patchMat2's] - see patchKind
  const patchMatTier = [null, null];  // G2115: the contact tier's copies of the two (ground_tier.js)
  let patchMatOf = null;              // (buildPatchSteps' matOwn: the tier asks it for its copy)
  const PCH = 64;
  // G2063 (TOWN-GEO): THE TOWN'S GEOMETRY LATER. With the town on (o.defer: the town's entries, by id), the boot's rebuild
  // builds the patch, the roads and the aprons as the town-off page does (GEO.split: the town's entries left out of
  // activeChunks, buildRoadsSteps and buildPolysSteps) - Metlakatla is 9 km from HOME and its patch and roads were 3.5 s
  // of the garage load. geoLaterSteps adds them when the host asks (render_world: the eye within reach of the town): the
  // patch's blocks that the town's chunks join, or border (patchDepth reads the 8 chunks round each), made again on the
  // whole record's active set - each block then IS the block a whole build makes - and the town's roads and aprons built
  // and merged beside the rest. The host then sinks its ground under the new chunks (refreshGroundSteps).
  const GEO = { defer: (o.game && typeof o.defer === 'function') ? o.defer : null, split: false, pending: false, epoch: 0 };
  GEO.split = GEO.pending = !!GEO.defer;
  const isTown = e => !!(GEO.defer && e && typeof e.id === 'string' && GEO.defer(e.id));
  // WS-632 (3) (A0 25 Dec, Perf Lead's 1060 tail profile tt1060b: the bad seconds near the town are geoLaterSteps' ROADS -
  // buildRoadsSteps 420-560 ms a second, a road a step of 30-50 ms: roadGeometry reading the cooked raster tiles decoded on
  // demand, sideOver, liftOf > pavedAt, stripKeep - after 19 s of its PATCH at 150-230 ms a second: terrainHBuild, patchDrop).
  // THE TOWN'S LATER GEOMETRY FROM THE HOUSE WORKER, AS THE BOOT'S IS. The boot's roads, aprons and patch fields are the
  // worker's (paveAsk, patchFieldsAsk); the town's, built in flight, never were: `part ? null : ...` on both, and both asks
  // stood down without the loading host (FLYDIY_WORLD_ASYNC) whose waits they used (FLYDIY_WORLD_WAIT). Now, while
  // render_world's geoStep drives the town in slices (GEO.wait: geoWait(true); never townGeoFinish's all-at-once, a loop
  // that cannot wait), geoLaterSteps asks the worker for the town's roads and paved polygons (paveAskTown) and its blocks'
  // patch fields (patchFieldsAsk, flight); a step whose answer is out yields with GEO.waiting set, and geoStep ends its
  // slice there - the answer comes between frames. The same builders on the worker's copy of the composition (the same
  // record, the same scales; paveTake refuses an answer whose options differ): the same bytes. An answer that never comes
  // (no worker, a recompose, GEO.wait dropped): built here, as before. OFF BY DEFAULT (WS-635-2, A0 25 Dec: the worker's town
  // meshes are not yet proven equal to these): ?towngeow=1 turns it on; otherwise all of it built here, as before. premises.townGeoW() counts
  const TGW = { on: (typeof location !== 'undefined' && /[?&]towngeow=1(?:&|$)/.test(location.search || '')), roads: 0, polys: 0, patch: 0, waits: 0, stale: 0, why: null,
    lagMs: +((typeof location !== 'undefined' && /[?&]towngeolag=([0-9.]+)/.exec(location.search || '')) || [])[1] || 2000, lagged: 0 };   // (A0's condition 1: a piece the worker keeps past lagMs is built here)
  GEO.wait = false; GEO.waiting = false;
  // WS-857 (SMOOTH-BRUTUS-5 row 6, A0 30 Dec: the far town): THE TOWN'S LATE STEPS CUT FINER IN FLIGHT. render_world's geoStep
  // gives the town 3 ms a frame but checks it only between steps, and a step was a whole road (its ribbon, its rail, its line),
  // a block's level, every chunk's normals: 20-90 ms pictures on the climb out of HOME, 6.5 km from Metlakatla (the home legs
  // of 29 Dec, PM?H?: 19-20 pictures over 33 ms a flight). geoWait(true, ms) now starts the slice's clock (GEO.until) and the
  // long pieces ask geoDue() at their own guards - between a ribbon's stations, round its border, between the rail's stations
  // (guardrail.js buildSteps' own guards), between chunks of the normals and of a level - and yield when the slice is spent.
  // The same calls in the same order, only more yields between them: the same bytes (GATE TOWNSLICE). Only in flight
  // (geoWait(true)); townGeoFinish's all-at-once and every boot build never ask. ?townslice=0: as before.
  GEO.until = 0;
  const TSL = { on: !(typeof location !== 'undefined' && /[?&]townslice=0(?:&|$)/.test(location.search || '')), yields: 0 };
  const geoDue = () => { if (!TSL.on || !GEO.pending || !GEO.wait || !(GEO.until > 0) || performance.now() < GEO.until) return false; TSL.yields++; return true; };   // (only while the town's late part is owed and sliced)
  const geoLater = e => GEO.split && isTown(e);
  const patchKindAt = (x0, z0) => (o.patchPick && o.patchPick(x0, z0, x0 + PCH, z0 + PCH)) ? 1 : 0;   // a chunk's ground: 1 the far terrain's (G527)
  const patchBlockOf = k => { const [ci, cj] = k.split(',').map(Number); return patchKindAt(ci * PCH, cj * PCH) + '|' + Math.floor(ci / PL.block) + ',' + Math.floor(cj / PL.block); };
  // skip (G2063): an entry it names is left out - the town's, while its geometry waits (GEO below)
  const LONE_OFF = typeof location !== 'undefined' && /[?&]lonepatch=0(&|$)/.test(location.search || '');
  // G2115 (TERRAIN-MATCH): A STRIP'S OVER-RUN, where an aeroplane that does not stop rolls and its wreck lies - the strip's
  // width carried `len` m past each end. The patch's border stood 70-100 m past nv_strip's, tw_ski's and mn_strip's ends,
  // and there the drawn ground was the border's tuck (0.8 m under) or the far terrain (the raw DEM, up to 1 m off the graded
  // ground): tools/dmg_settle_terrain.js's 0.4-0.7 m over-runs, tools/terrain_match.js's -214 / +1005 mm. Marked with a
  // margin `m`, every point of the over-run lies m deep in the patch (a chunk is marked when its centre is within m + HALFD
  // of the box): past the border's two laws (PATCH_TUCK.ring1, 28 m: the tuck and the ring's sink both done) by the contact
  // tier's half-diagonal (ground_tier.js S.half 20: 28.3 m) - the tier stands wherever an aeroplane stops in it
  const PATCH_OVERRUN = { len: 100, m: 64 };
  const overrunBox = r => { const E = PG.runwayEnds(r), L = PATCH_OVERRUN.len, hw = r.wid / 2, a = [E.end0[0] - E.d[0] * L, E.end0[1] - E.d[1] * L], b = [E.end1[0] + E.d[0] * L, E.end1[1] + E.d[1] * L];
    return [[a[0] + E.n[0] * hw, a[1] + E.n[1] * hw], [b[0] + E.n[0] * hw, b[1] + E.n[1] * hw], [b[0] - E.n[0] * hw, b[1] - E.n[1] * hw], [a[0] - E.n[0] * hw, a[1] - E.n[1] * hw]]; };
  // ...AND INSIDE ITS BOUNDS (20 Dec): the record's extent holds the strips' own boxes, not their over-runs. At the record's edge the
  // bounds cut the over-run's chunks and the border's laws stood on it (w17, Barely A Strip, the easternmost strip since rev 39: 0.3 m
  // from the border at its start +99 m, drawn up to 187 mm off the solver's ground). The PATCH's bounds reach PATCH_OVERRUN.m past
  // every over-run; the extent itself (the cook, the core's raster, the material map) is as it was
  const patchExtent = () => { const b = extentWorld(), m = PATCH_OVERRUN.m;
    for (const r of O.runways || []) { if (PG.runwayIsWater && PG.runwayIsWater(r)) continue;
      for (const q of overrunBox(r)) { const w = O.frame.toWorld(q[0], q[1]); b.x0 = Math.min(b.x0, w[0] - m); b.x1 = Math.max(b.x1, w[0] + m); b.z0 = Math.min(b.z0, w[1] - m); b.z1 = Math.max(b.z1, w[1] + m); } }
    return b; };
  function activeChunks(b, skip) {
    const F = O.frame, rec = O.rec, L = rec.layers, act = new Set(), key = (i, j) => i + ',' + j, sk = e => !!(skip && e && skip(e));
    const i0 = Math.floor(b.x0 / PCH), i1 = Math.floor(b.x1 / PCH), j0 = Math.floor(b.z0 / PCH), j1 = Math.floor(b.z1 / PCH);
    // a chunk is marked when its CENTRE lies within `m` + half the chunk's diagonal of the feature
    // (a polygon's edge, a road's segment) - never by a bounding box: a diagonal 2 km road or strip
    // boxes a square kilometre of muskeg it never touches
    const HALFD = PCH * 0.7072;
    const eachChunk = (bb, m, test) => {   // bb LOCAL; test(lx, lz) at the chunk centre in LOCAL coords
      const c = [[bb.x0 - m, bb.z0 - m], [bb.x1 + m, bb.z0 - m], [bb.x1 + m, bb.z1 + m], [bb.x0 - m, bb.z1 + m]].map(q => F.toWorld(q[0], q[1]));
      const x0 = Math.min(...c.map(q => q[0])), x1 = Math.max(...c.map(q => q[0])), z0 = Math.min(...c.map(q => q[1])), z1 = Math.max(...c.map(q => q[1]));
      for (let i = Math.max(i0, Math.floor(x0 / PCH)); i <= Math.min(i1, Math.floor(x1 / PCH)); i++) for (let j = Math.max(j0, Math.floor(z0 / PCH)); j <= Math.min(j1, Math.floor(z1 / PCH)); j++) {
        const k = key(i, j); if (act.has(k)) continue;
        const lc = F.toLocal((i + 0.5) * PCH, (j + 0.5) * PCH);
        if (test(lc[0], lc[1])) act.add(k);
      }
    };
    const markBox = (bb, m) => eachChunk(bb, m, (lx, lz) => lx >= bb.x0 - m - HALFD && lx <= bb.x1 + m + HALFD && lz >= bb.z0 - m - HALFD && lz <= bb.z1 + m + HALFD);
    const markPoly = (poly, m) => { if (poly && poly.length >= 3) eachChunk(PG.polyBBox(poly), m, (lx, lz) => PG.sdPoly(poly, lx, lz) <= m + HALFD); };
    const markLine = (pts, m) => { for (let s = 1; s < pts.length; s++) { const a = pts[s - 1], b = pts[s]; eachChunk({ x0: Math.min(a[0], b[0]), z0: Math.min(a[1], b[1]), x1: Math.max(a[0], b[0]), z1: Math.max(a[1], b[1]) }, m, (lx, lz) => PG.distPtSeg(lx, lz, a, b) <= m + HALFD); } };
    for (const t of L.terrain) { if (sk(t)) continue; if (t.poly) markPoly(t.poly, (+t.falloff || 6) + 4); else if (t.pts) markLine(t.pts, (+t.width || 4) / 2 + (+t.falloff || 6) + 4); }
    for (const s of L.surface) if (!sk(s)) markPoly(s.poly, 4);
    for (const m of L.material) if (!sk(m)) markPoly(m.poly, (+m.fade || 0) + 4);
    // (G3013) the roads' chunks: PG.roadPatchChunks - a LONE stretch (nothing of the record within LONE_R) marks the chunks
    // its band covers, not the ones it grazes; where a road meets anything, the margin as before. ?lonepatch=0 the old rule
    if (PG.roadPatchChunks) { for (const k of PG.roadPatchChunks(rec, F, PCH, { i0, i1, j0, j1 }, { skip: sk, runways: O.runways, lone: !LONE_OFF && window.FLYDIY_LONEPATCH !== false })) act.add(k); }
    else for (const r of L.roads) if (!sk(r) && r.pts && r.pts.length >= 2) markLine(r.pts, (+r.w || 3.6) / 2 + (+r.falloff || 6) + 6);
    for (const r of O.runways || []) { if (sk(r) || (PG.runwayIsWater && PG.runwayIsWater(r))) continue; markPoly(PG.runwayBox(r, PG.runwayShoulder(r) + 30), 4);
      // G2115 (TERRAIN-MATCH): THE OVER-RUNS ARE THE PATCH'S - its border (the tuck, the ring's crossing dip under it) never
      // within PATCH_OVERRUN.m of a strip's width carried PATCH_OVERRUN.len past either end
      markPoly(overrunBox(r), PATCH_OVERRUN.m); }
    for (const z of L.zones) if (!sk(z)) markPoly(z.poly, 40);
    for (const st of L.sites) { if (sk(st)) continue; const a = st.at || { x: 0, z: 0 }; let r = 80; for (const it of st.items || []) r = Math.max(r, Math.hypot(it.x || 0, it.z || 0) + 40); if (st.yard) r = Math.max(r, Math.hypot(st.yard.x1 || 0, st.yard.z1 || 0) + 40, Math.hypot(st.yard.x0 || 0, st.yard.z0 || 0) + 40); markBox({ x0: a.x - r, z0: a.z - r, x1: a.x + r, z1: a.z + r }, 0); }
    for (const ob of L.objects) if (!sk(ob)) markBox({ x0: ob.x, z0: ob.z, x1: ob.x, z1: ob.z }, 30);
    for (const sh of O.shelves || []) if (sk(sh)) continue; else if (sh.poly) markPoly(sh.poly, (+sh.falloff || 6) + 4); else if (sh.rect && sh.c) markBox({ x0: sh.c[0] - 60, z0: sh.c[1] - 60, x1: sh.c[0] + 60, z1: sh.c[1] + 60 }, 0);
    return { act, i0, i1, j0, j1, key };
  }
  // THE PATCH IN BLOCKS, BY DISTANCE (PERF 2026-09-23). One mesh over every active chunk was 1.5 M triangles on
  // Jolene - drawn whole every frame (one bounding sphere round three square kilometres is always in view) and at
  // 2 m however far: a 2 m quad a kilometre out is a pixel, and a pixel-sized triangle shades the ground's whole
  // splat in a 2x2 quad for one covered sample. Now the active chunks are gathered in blocks of 8x8 (512 m; 4x4 was 87 draws at 300 m on a CPU-bound frame), each
  // a THREE.LOD of four meshes - 2, 4, 8 and 16 m - every one a subsample of the ONE 2 m sampling (the same
  // heights, the same normals, the same uvs: a coarse vertex is a fine vertex). A level is used from the distance
  // where its worst height error over the block (measured against the 2 m grid) is under a pixel on a 1440-line
  // screen, and never nearer than 25 of its quads; a chunk's four edges hang a skirt (its own heights 0.5-3 m down,
  // its surface's normals) so two neighbours at different levels never open a crack onto the sunk ring below.
  // G1527 (POTATO-DEEP): the build budget's pixel error for the patch's levels (potato / laptop 3; 6 outruns the pavement's 0.8 m sink past ~150 m): the user's
  // GTX 660 taxi paid ~6 ms a million triangles and the patch was the taxi's largest owner (780 k of 4.1 M at tolPx 1)
  // (G3088) the far merges: the blocks' coarsest levels kept by block key (src), the super-cells' merged meshes (cells);
  // ?patchfar=0 the blocks alone, as before
  // PATCH-FIRST (the user, 20 Dec: '30 FPS comfortable at home'): THE PATCH BEFORE THE FINE TILES IT LIES ON. Both cover the same ground - at HOME
  // 52 % of the screen - and the tiles were drawn first (-0.4, then the patch at -0.3): every near ground pixel was shaded whole twice, the first time
  // to be painted over. First, the patch's depth turns the tiles' pixels away before they are shaded: 3.0-4.6 ms at 5120 x 1440 on a 3080 (the strip,
  // the hangar, east, the stand), the same picture (the depth test settles who shows, not the order). ?patchfirst=0: -0.3, as before
  const PATCH_ORDER = typeof location !== 'undefined' && /[?&]patchfirst=0(&|$)/.test(location.search || '') ? -0.3 : -0.42;
  const FAR = { on: !(typeof location !== 'undefined' && /[?&]patchfar=0(&|$)/.test(location.search || '')), src: new Map(), cells: new Map(), group: null, n: 0,
                each: !(typeof location !== 'undefined' && /[?&]fareach=0(&|$)/.test(location.search || '')), job: [], ready: [], pend: false };   // FAR-EACH (28 Dec), FAR-SPREAD (WS-921: the cells being written, the ones to swap); ?fareach=0 the old all-or-nothing
  const PL = { res: [2, 4, 8, 16], block: 8, focal: 1160, minQuads: 25, skirt: [0.5, 1, 2, 3],
               tolPx: (typeof window !== 'undefined' && window.GFX && typeof window.GFX.budget === 'function' && window.GFX.budget().patchTolPx > 1) ? window.GFX.budget().patchTolPx : 1 };
  // ?patchtol=N (G1527, a rig's A/B): the patch's level error forced, whatever the budget - the still's before / after in one build
  try { const q = typeof location !== 'undefined' && /[?&]patchtol=([0-9.]+)/.exec(location.search || ''); if (q && +q[1] >= 1) PL.tolPx = +q[1]; } catch (e) {}
  // HOW DEEP INSIDE THE PATCH (x, z) LIES: metres to the extent's edge or to the nearest UNBUILT neighbour chunk, 0
  // outside the patch. The patch's border tucks under the ring over its last 40 m by it, and (G752) the rings sink
  // under the patch by it (ringSink) - not within PATCH_TUCK.ring0 of the edge, so a ring triangle crossing the border keeps
  // both its vertices at the ground (a vertex sunk 4 m at the border dragged the triangles on both sides of it down:
  // a 2-4 m trench along every chunk edge, the playtest's "DEM seams" - 145815, 152402)
  // THE BORDER'S TWO LAWS, SIDE BY SIDE (G752). The patch tucks `tuck` m under the ground at its edge, back to the ground
  // `tuckW` m in; the rings sink 0 within `ring0` m of the edge, rising (smoothstep) to `sink` by `ring1` m. Where the ring
  // is at the ground the patch is under it, where the patch is at the ground the ring is 4 m under, and the one crossing
  // between is the only dip the eye can see: measured on Jolene's field borders 1.3-2.4 m before (the patch's 2.2 m over
  // 40 m and a ring vertex sunk 4 m wherever its chunk was built), a few decimetres after. Every feature that paints the
  // patch lies >= 12 m inside it (activeChunks' margins: a road's falloff + 6, a runway's shoulder + 30, a zone's 40),
  // where the ring is already a metre or more under - the G434.1 rule (no ring chord through a road or a pad) holds.
  const PATCH_TUCK = { tuck: 0.8, tuckW: 12, ring0: 4, ring1: 28, sink: 4, drop: 0.02, lotR0: 8, lotR1: 12, sideR0: 1.2, sideR1: 3 };   // (GATE LOOKS walks every phase of the ring's grid: worst dip 0.51 m, the old laws 3.85; the ring 1.04 m under a road 12 m in)
  // THE PATCH IS AT terrainH WHERE THE WHEELS ROLL (G1541, GROUND-LATTICE). G434.2 sank the whole patch 2 cm under the
  // ground so the LOT lawns, drawn at the ground then, showed over it - and every tyre parked or taxiing on the patch's
  // grass read 2 cm afloat (G1001's LEFT "lots' offset"; tools/ground_drawn.js at w3's stand: the Cub's mains +19 mm,
  // the Cessna's three +20). The 2 cm is the margin a TRANSLUCENT layer is drawn over the ground with, so it is kept
  // only where one lies over the patch:
  //   - a pavement's interior and its side: `drop` from sideR0 m outside the edge in (the side's fade is drawn over the
  //     ground there, lifted 7 cm), 0 by sideR1 m out. Inside, the wheels see the pavement (at terrainH since G1001) and
  //     the patch is sunk under it besides. Without this the patch rose 2 cm under every pavement's edge and side and
  //     came within 5 mm of it at 18 more points on the aprons' edges and 21 on the roads' bands (GATE CONTACT's ratchet);
  //   - a lot: inside the zones 27_premises sows plots in (stage 5), `drop` within lotR0 m of such a zone (a lot runs
  //     5 m past its plot), 0 by lotR1 m. The lots carry their own 2 cm too (_village_gen.js lotGround: T.h + 0.02, with
  //     a polygon offset); the villages draw exactly as before (the lawn 4 cm over the patch).
  // Everywhere else - the grass between and beside the pavements, a stand on grass - the patch IS the ground the eye
  // sees under a tyre, and it is drawn at terrainH. 0..drop, per point.
  const PATCH_LOT_KINDS = ['residential', 'commercial', 'industrial', 'harbour', 'park'];
  // PERF-WORLDBUILD (22 Nov 2026): THE PATCH'S QUERIES FROM THE HOUSE WORKER (?patchw=1, patchFieldsAsk below). While the
  // patch's sampler is on a vertex whose answers the worker sent, PATCHF holds them: g - the build read of the ground there
  // (world.terrainHBuild), q1 - O.pavedAt(x, z, PATCH_TUCK.sideR1), q2 - O.pavedAt(x, z). The laws below and in
  // buildPatchSteps read them where they asked the core themselves; null (always, without the flag): they ask, as before.
  let PATCHF = null;
  let lotZones = null;
  const lotChunks = new Map();
  function patchDrop(x, z) {
    const P = PATCH_TUCK;
    let k = 0;
    const q = PATCHF ? PATCHF.q1 : (O.pavedAt ? O.pavedAt(x, z, P.sideR1) : null);
    // (G2115: not under a grass road - PAVEMENT.translucent: its own tl margin, sinkAt's, is the gap; the 2 cm on top made it 9)
    if (q && !(typeof PAVEMENT !== 'undefined' && PAVEMENT.translucent && PAVEMENT.translucent(q.cls, q.kind))) { const d = q.dPre !== undefined ? q.dPre : q.d; if (d >= -P.sideR0) return P.drop; const t = (d + P.sideR1) / (P.sideR1 - P.sideR0); k = t * t * (3 - 2 * t); }
    if (!lotZones) {
      lotZones = [];
      for (const zn of (O.rec && O.rec.layers && O.rec.layers.zones) || []) if (zn.poly && zn.poly.length >= 3 && PATCH_LOT_KINDS.indexOf(zn.kind) >= 0) lotZones.push(zn.poly);
    }
    if (!lotZones.length) return P.drop * k;
    // per 64 m chunk, once: the zones that can reach it (none: 0 over the whole chunk, the common case)
    const ci = Math.floor(x / 64), cj = Math.floor(z / 64), ck = ci * 131072 + cj;
    let near = lotChunks.get(ck);
    if (near === undefined) {
      const c = O.frame.toLocal((ci + 0.5) * 64, (cj + 0.5) * 64);
      near = lotZones.filter(poly => PG.sdPoly(poly, c[0], c[1]) < 64 * 0.7072 + P.lotR1);
      lotChunks.set(ck, near);
    }
    if (!near.length) return P.drop * k;
    const L = O.frame.toLocal(x, z);
    let d = Infinity; for (const poly of near) d = Math.min(d, PG.sdPoly(poly, L[0], L[1]));
    if (d <= P.lotR0) return P.drop;
    if (d < P.lotR1) { const t = (P.lotR1 - d) / (P.lotR1 - P.lotR0); k = Math.max(k, t * t * (3 - 2 * t)); }
    return P.drop * k;
  }
  const ringSink = (x, z) => { const d = patchDepth(x, z), P = PATCH_TUCK; if (d <= P.ring0) return 0; const t = Math.min(1, (d - P.ring0) / (P.ring1 - P.ring0)); return P.sink * t * t * (3 - 2 * t); };
  // G2115 (TERRAIN-MATCH): THE NEAR LEVEL'S SINK STAYS WHERE THE PAVEMENT HIDES IT. The deep sink rose from the opaque line
  // (d0) in, so a vertex 1-2 m inside it was already 0.2-0.6 m down, and the 2 m triangles from it to its neighbours OUTSIDE
  // the line - the ground seen through the pavement's torn edge and past it - sloped down to it: a pocket 5-13 cm deep along
  // every pavement's edge, 0.4 m at mn_strip's stand and its over-run (tools/terrain_match.js: 'patch: a sunk vertex'),
  // deeper still on a coarse budget (G1528's sink x the block's error). The NEAR level (2 m: under the aeroplane, the only
  // level a wheel is seen on) sinks a vertex only where its whole 1-ring of triangles is under the opaque interior: the
  // deep sink starts SINK0_IN (the cell's diagonal - pavedAt's depth is a distance, 1 m a metre) further in; the 7 cm
  // pre-sink is the edge's law (G1001) and stays. The coarse levels keep the sink from the line (buildPatchSteps' Y: no
  // level's error can pierce the pavement from afar, G660); the near level's error is nil by construction and its 7 + 2 cm
  // stand it under the pavement's interior. The 1 m contact tier (ground_tier.js) takes the same law (nearY below)
  let tierPavRK = null, tierPavRC = null;   // (the pavement recipe as buildPatchSteps reads it, kept while the record is)
  const tierPavR = () => { if (tierPavRK !== O.rec) { tierPavRK = O.rec; tierPavRC = (typeof PAVEMENT !== 'undefined' && O.pavedAt) ? PAVEMENT.resolve(null, O.rec, null).recipe : null; } return tierPavRC; };
  const sink0In = () => PL.res[0] * Math.SQRT2;   // SINK0_IN (read when the patch builds: this block is lifted alone by the rigs)
  // Only under a pavement whose rows earn their spacing (refinedPave: every strip, an aerodrome's roads and opaque aprons -
  // pavement.js REFINE: within 5 mm of terrainH, so 7 + 2 cm stand the patch clear of it). Under the town's roads (their 3 m
  // rows unrefined on rough ground, a road too narrow to reach the deep sink with the margin) the near level keeps G660's
  // sink from the opaque line: 227 points of Metlakatla's roads came within 5 mm of the patch without it (GATE CONTACT)
  // (POTHOLE-GROUND: under a bumpy strip the near level sits lower, so no pothole reaches it - pavement.js sinkBumpy)
  const bumpySink = (q, pavR) => q.kind === 'strip' && typeof STRIP_MICRO !== 'undefined' && STRIP_MICRO.has(q.id) ? PAVEMENT.sinkBumpy(q.d, PAVEMENT.opaqueDepth(q.cls, q.halfW, pavR, q.kind), q.dPre) : 0;
  const sinkNear = (q, pavR) => q && pavR ? Math.max(bumpySink(q, pavR), PAVEMENT.sinkAt(q.d - (refinedPave(q.id) ? sink0In() : 0), PAVEMENT.opaqueDepth(q.cls, q.halfW, pavR, q.kind), q.dPre, PAVEMENT.translucent && PAVEMENT.translucent(q.cls, q.kind) ? PAVEMENT.SINK.tl : 0)) : 0;
  // the near level's vertex at (x, z) over the ground h there: buildPatchSteps' Y0 less sinkNear (the tier's law with terrainH)
  const nearY = (h, x, z, pavR) => { const r = Math.min(1, patchDepth(x, z) / PATCH_TUCK.tuckW); return h - patchDrop(x, z) * r - PATCH_TUCK.tuck * (1 - r) * (1 - r) - (pavR && O.pavedAt ? sinkNear(O.pavedAt(x, z), pavR) : 0); };
  let patchB = null;
  // A build samples thousands of vertices in each active cell. Its missing
  // neighbours do not change until the active patch is replaced; compute their
  // rectangles once, rather than rebuilding eight string keys per vertex.
  const patchDepthCells = new Map();
  function patchDepth(x, z) {
    const A = patchAct, b = patchB; if (!A || !b) return 0;
    // (the chunk the point is IN, a shared edge the upper chunk's: a point on an unbuilt chunk's edge is 0 deep. The
    // patch's inline walk took floor((x - 0.01) / 64) and skipped that chunk itself, so a vertex on a chunk's low x or
    // low z edge never measured the unbuilt chunk it lay on: it stood at the ground, a column 2 m over its tucked
    // neighbour 2 m in - a thin wall along two of every border's four sides)
    const ei = Math.floor(x / PCH), ej = Math.floor(z / PCH);
    const cell = A.key(ei, ej);
    let missing = patchDepthCells.get(cell);
    if (missing === undefined) {
      if (!A.act.has(cell)) return 0;   // do not retain off-patch flight samples
      missing = [];
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
        if ((!di && !dj) || A.act.has(A.key(ei + di, ej + dj))) continue;
        missing.push((ei + di) * PCH, (ej + dj) * PCH);
      }
      patchDepthCells.set(cell, missing);
    }
    let edge = Math.min(x - b.x0, b.x1 - x, z - b.z0, b.z1 - z);
    for (let i = 0; i < missing.length; i += 2) {
      const nx0 = missing[i], nz0 = missing[i + 1];
      const dx = Math.max(nx0 - x, x - nx0 - PCH, 0), dz = Math.max(nz0 - z, z - nz0 - PCH, 0);
      edge = Math.min(edge, Math.hypot(dx, dz));
    }
    return Math.max(0, edge);
  }
  // G680: the patch in slices (a chunk batch of the ground sampling, a block of the LODs, a yield each) - the
  // roll-out's world step drives it through rebuildSteps; an edit's rebuild runs it to the end at once
  function buildPatch() { const g = buildPatchSteps(); while (!g.next().done); }
  // PERF-WORLDBUILD (22 Nov 2026): THE PATCH'S QUERIES OFF THE MAIN THREAD (?patchw=1, opt-in: the default samples here).
  // The patch's 2 m sampling was 6.2 s of the world step on the page's thread (node), and half of it and more is three
  // questions asked of the CORE at every one of its 3.1 M vertices: the ground's build read and the pavement at the point,
  // twice (with the side's reach for the 2 cm drop, without for the sink). The house worker holds the page's composed world
  // bit for bit, so the whole list of chunks is asked of it at the build's start (one message behind its composition) and it
  // answers a batch of chunks at a time: the heights dense (Float64), the two pavement answers sparse (most vertices are on
  // no pavement). The sampler below reads them through PATCHF and applies the SAME laws, here: every vertex is the float it
  // was. A batch not in yet is waited for through the host's sleep (app.js FLYDIY_WORLD_WAIT); a miss, a stale answer (the
  // soil's scales moved), the worker gone: the rest of the list is sampled here. A part build (an edit, the town later), a
  // build no host sleeps for and a page without the worker sample here, as before. GATE PATCHWORKER: the patch byte for byte.
  // (PERF-WORLDBUILD, 23 Nov 2026: a world-build switch's word - render_world.js has the rule: the URL, a host's
  //  FLYDIY_WORLD_DEFAULTS, then on under a host's budget for the switches a gate holds to the page's own bytes)
  const wbSwitch = (name, underHost) => { const q = typeof location !== 'undefined' ? (location.search || '') : ''; if (new RegExp('[?&]' + name + '=1(?:&|$)').test(q)) return true; if (new RegExp('[?&]' + name + '=0(?:&|$)').test(q)) return false; const D = typeof window !== 'undefined' ? window.FLYDIY_WORLD_DEFAULTS : null; if (D && D[name] !== undefined) return !!D[name]; return !!(underHost && typeof window !== 'undefined' && window.FLYDIY_WORLD_BUDGET); };
  const PATCHW = { on: wbSwitch('patchw', true), seq: 0, asked: 0, used: 0, here: 0, batches: 0, workerMs: 0, waitMs: 0, why: null };
  if (typeof window !== 'undefined' && o.game) window.FLYDIY_PATCHW = PATCHW;
  function patchFieldsAsk(list, RES, n, sink, flight) {   // (flight, WS-632 (3): the town's blocks under geoStep, which waits itself)
    if (!PATCHW.on) { PATCHW.why = 'off'; return null; }
    if (!flight && !(typeof window !== 'undefined' && window.FLYDIY_WORLD_ASYNC === true)) { PATCHW.why = 'no host to wait'; return null; }
    if (!hwOn() || !world.wearScales || !list.length) { PATCHW.why = 'no worker'; return null; }
    const seq = ++PATCHW.seq, per = (n + 1) * (n + 1), BATCH = 32, got = new Map(), wearKey = JSON.stringify(world.wearScales());
    let dead = false, cur = null;
    HWK.onPatch = m => { if (m.seq === seq) { got.set(m.b0, m); PATCHW.batches++; PATCHW.workerMs += m.ms || 0; } };
    if (!HWK.post({ cmd: 'patch', epoch: HWQ.epoch, seq, RES, n, PCH, batch: BATCH, sideR1: PATCH_TUCK.sideR1, sink: !!sink, wear: world.wearScales(), chunks: list.map(k => k.split(',').map(Number)) })) { PATCHW.why = 'post failed'; return null; }
    PATCHW.asked = list.length; PATCHW.used = 0; PATCHW.here = 0; PATCHW.why = 'asked';
    // a sparse answer -> the vertex's slot (-1: no pavement there) and one object a hit, shaped as O.pavedAt's
    const open = Q => { const slot = new Int32Array(cur.n * per).fill(-1), obj = [];
      if (Q) for (let t = 0; t < Q.idx.length; t++) { slot[Q.idx[t]] = t; obj.push({ d: Q.d[t], cls: Q.cls[t], halfW: Q.halfW[t], kind: Q.kind[t], id: Q.id[t], dPre: Q.dPre[t] }); }
      return { slot, obj }; };
    const H = { g: 0, q1: null, q2: null };   // (one holder, re-filled a vertex: 3 M objects would be the collector's)
    return {
      // chunk c's reader: set(k) fills the holder for its vertex k (j * (n + 1) + i); null - not in yet, or never
      take(c) {
        if (dead) return null;
        const b0 = c - (c % BATCH);
        if (!cur || cur.b0 !== b0) {
          const m = got.get(b0); if (!m) return null;
          got.delete(b0);
          if (m.miss || !m.g || JSON.stringify(world.wearScales()) !== wearKey) { dead = true; PATCHW.why = m.miss ? 'miss: ' + m.miss : 'stale'; return null; }
          cur = { b0, n: m.n, g: m.g }; cur.a = open(m.q1); cur.b = open(m.q2);
        }
        const base = (c - b0) * per, C = cur;
        return { set(k) { const v = base + k, s1 = C.a.slot[v], s2 = C.b.slot[v]; H.g = C.g[v]; H.q1 = s1 < 0 ? null : C.a.obj[s1]; H.q2 = s2 < 0 ? null : C.b.obj[s2]; return H; } };
      },
      alive: () => !dead && hwOn(),
      wait: () => HWK.next(),
    };
  }
  // part (G2063, TOWN-GEO): { A, blocks } - the blocks named made again on the active set A (the town's chunks joining the
  // patch, geoLaterSteps), each in place of the one standing; without, the whole patch (the town's left out while GEO.split)
  // the part build for an edit's box (premises frame): the active chunks now, the blocks whose chunks touch the box - and
  // the old patch's blocks there, so a block whose chunks are no longer active (a road dragged away) goes
  function patchPartFor(dirty) {
    if (!dirty || !dirty.bbox || !patch || !(o.editing && o.editing()) || GEO.split) return null;
    const F = O.frame, b = dirty.bbox, pad = (dirty.pad || 0) + 4;
    const c = [F.toWorld(b.x0 - pad, b.z0 - pad), F.toWorld(b.x1 + pad, b.z0 - pad), F.toWorld(b.x1 + pad, b.z1 + pad), F.toWorld(b.x0 - pad, b.z1 + pad)];
    const W = { x0: Math.min(c[0][0], c[1][0], c[2][0], c[3][0]), z0: Math.min(c[0][1], c[1][1], c[2][1], c[3][1]), x1: Math.max(c[0][0], c[1][0], c[2][0], c[3][0]), z1: Math.max(c[0][1], c[1][1], c[2][1], c[3][1]) };
    if (!isFinite(W.x0) || !isFinite(W.x1)) return null;
    const A = activeChunks(patchExtent(), null), blocks = new Set();
    for (const k of A.act) {
      const [ci, cj] = k.split(',').map(Number), x0 = ci * PCH, z0 = cj * PCH;
      if (x0 > W.x1 || x0 + PCH < W.x0 || z0 > W.z1 || z0 + PCH < W.z0) continue;
      blocks.add(patchBlockOf(k));
    }
    // the old blocks under the box (a key names its kind and its block's cell)
    for (const lod of patch.children) {
      const bk = lod.userData.bk, m = bk && /\|(-?\d+),(-?\d+)$/.exec(bk); if (!m) continue;
      const bs = PL.block * PCH, bx0 = +m[1] * bs, bz0 = +m[2] * bs;
      if (!(bx0 > W.x1 || bx0 + bs < W.x0 || bz0 > W.z1 || bz0 + bs < W.z0)) blocks.add(bk);
    }
    return blocks.size ? { A, blocks, edit: true } : null;
  }
    // the patch's material: the ring's own (its baked map, its grain), CLONED so the material polygons can
    // be mixed in on top of it; its own program key (a different onBeforeCompile must not share a program)
    const matOwn = (k, tier) => {
      if (!tier && patchMatOwn[k]) return patchMatOwn[k];
      if (tier && patchMatTier[k]) return patchMatTier[k];
      const base = (k ? o.patchMat2 : o.patchMat) || o.patchMat || new THREE.MeshLambertMaterial({ userData: { progOwner: 'terrain / premises patch / fallback ground' }, color: 0x74853c });
      const M = base.clone(), inner = base.onBeforeCompile;
      M.userData.progOwner = 'terrain / premises patch / ground';
      // the material polygons ride in on top - unless the host says this ground has no units left for them
      // (patchInject2 false: the far terrain's material is 12 samplers and the polygons' map + four sets are
      // five more - 17 > MAX_TEXTURE_IMAGE_UNITS 16 fails the link and the chunks draw BLACK; G424's census)
      const inj = !(k && o.patchInject2 === false);
      M.onBeforeCompile = sh => { if (typeof ATMO !== 'undefined') ATMO.inject(sh); if (inner) inner(sh); if (inj) injectMaterials(sh); if (o.tierU && !tier) sh.uniforms.uTier = o.tierU; };   // S4; G2115: the patch under the contact tier sinks by the host's uniform (the tier's own copy does not)
      // ONE PROGRAM FOR ONE SOURCE (COLD-LINKS G1310): with no set injected (the far terrain's clone: patchInject2 false; or
      // no set painted) the clone's text IS its base's - ATMO.inject is idempotent, injectMaterials adds nothing - and its
      // own key made three link that ~100 KB ground program a second time, at the same instant (G1221: 48 + 49 s, cold).
      // It keys as its base then (three shares the program; the uniforms stay the clone's own); a painted set keys apart
      // and carries the base's key too (the island ground's production / full line, render_world groundFamily).
      const bk = base.customProgramCacheKey !== THREE.Material.prototype.customProgramCacheKey ? () => base.customProgramCacheKey() : null;
      if (base.groundFamily) { M.groundFamily = base.groundFamily; base.groundFamily.add(M); }
      M.customProgramCacheKey = () => (bk && !(inj && NSLOT)) ? bk() : 'premises-patch-materials' + (k ? '-2' : '') + (inj ? '-s' + NSLOT : '') + (bk ? '|' + bk() : '');
      // G2115: the contact tier's copy - the same program (the same text, the same key), its own uniforms (no sink), drawn
      // over the patch it refines (coplanar at its edge) by a polygon offset
      if (tier) { M.polygonOffset = true; M.polygonOffsetFactor = -1; M.polygonOffsetUnits = -1; return (patchMatTier[k] = M); }
      return (patchMatOwn[k] = M);
    };
  // PERF-WORLDBUILD (23 Nov 2026, for PERF-LEAD's early links): THE PATCH PROGRAM'S STAND-IN. The patch's clone of the
  // ring's twin is the one ground program no host could reach before the first chunk stood: the clone is made by the
  // build and its key and text carry the SLOT COUNT, set when the material map is painted (matFinish), after the patch.
  // patchWarm() names the count as matSetup + matFinish will (the record's sets in order, four slots: nothing is
  // rastered), makes the clone the build will use (matOwn's memo: the same object) and gives { name, key, material,
  // mesh } - the clone on one bare triangle flagged as a chunk's mesh, never in a scene, the same object every call.
  // The far terrain's clone is not listed: with no set injected it keys as its base (G1310) - the outer ring's program,
  // render_world's ground.warm(). Nothing is made or named until a host asks.
  let patchWarmMesh = null;
  function patchWarm() {
    if (!o.game || !o.patchMat) return [];
    const S = [null, null, null, null];
    for (const m of (O.materials || [])) { let k = S.indexOf(m.set); if (k < 0) { k = S.indexOf(null); if (k >= 0) S[k] = m.set; } }
    const used = S.filter(Boolean).length;
    if (used !== NSLOT) { NSLOT = used; groundMat.needsUpdate = true; for (const M of patchMatOwn) if (M) M.needsUpdate = true; }
    if (!patchWarmMesh) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 0, 0, 1]), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]), 3));
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(6), 2));
      patchWarmMesh = new THREE.Mesh(g, matOwn(0)); patchWarmMesh.name = 'warm:premises-patch'; patchWarmMesh.receiveShadow = true; patchWarmMesh.frustumCulled = false;
    }
    const M = patchWarmMesh.material;
    return [{ name: 'premises-patch', key: M.customProgramCacheKey(), material: M, mesh: patchWarmMesh }];
  }
  // PERF-MEM (19 Dec 2026; MEM_TRIAL, by the preset): THE 2 M LEVEL ONLY WHERE THE EYE IS. Every block of every aerodrome and
  // town put all four of its levels on the card as it was built, and the nearest (2 m) is three quarters of those bytes (64 a
  // vertex with its index) - of fields 20 km away too, where the block is drawn at 16 m or as its super-cell's merge. Under the
  // trial a block keeps its 2 m level as its SAMPLES (the height, the normal, the sink: 9 bytes a vertex) and the mesh is made of
  // them when the eye comes within NEAR.lead of the distance it is drawn from, and given back past NEAR.drop: the same vertices
  // in the same order, the same triangles. Until it is made the mesh wears the block's 4 m level: never a hole.
  const NEAR = { on: typeof MEM_TRIAL === 'function' && MEM_TRIAL('levels'), lead: 250, drop: 600, cooks: 0, drops: 0 };
  const NEAR_EDGE = n => [k => [k, 0], k => [n, k], k => [n - k, n], k => [0, n - k]];
  function nearGeometry(R) {
    const n = R.n, per = (n + 1) * (n + 1), RES = PL.res[0], C = R.chunks.length;
    let nV = C * per, nT = C * n * n * 2; for (let c = 0; c < C; c++) for (let e = 0; e < 4; e++) if (R.skirts[c] >> e & 1) { nV += n + 1; nT += n * 2; }
    const pos = new Float32Array(nV * 3), nrm = new Float32Array(nV * 3), uv = new Float32Array(nV * 2), pav = R.pav ? new Float32Array(nV) : null, idx = nV > 65535 ? new Uint32Array(nT * 3) : new Uint16Array(nT * 3);
    let v = 0, q = 0;
    const E = NEAR_EDGE(n);
    for (let c = 0; c < C; c++) {
      const ci = R.chunks[c][0], cj = R.chunks[c][1], base = v, f0 = c * per;
      const put = (i, j, dy) => {
        const f = f0 + j * (n + 1) + i, x = ci * PCH + i * RES, z = cj * PCH + j * RES, nx = R.nrm[f * 2] / 32767, nz = R.nrm[f * 2 + 1] / 32767, w = R.uvOf ? R.uvOf(x, z) : null;
        pos[v * 3] = x - R.cx; pos[v * 3 + 1] = R.y[f] - dy - R.ly; pos[v * 3 + 2] = z - R.cz;
        nrm[v * 3] = nx; nrm[v * 3 + 1] = Math.sqrt(Math.max(0, 1 - nx * nx - nz * nz)); nrm[v * 3 + 2] = nz;
        if (w) { uv[v * 2] = w[0]; uv[v * 2 + 1] = w[1]; }
        if (pav) pav[v] = R.pav[f] / 255;
        return v++;
      };
      for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) put(i, j, 0);
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = base + j * (n + 1) + i, b2 = a + 1, cc = a + n + 1, dd = cc + 1; idx[q++] = a; idx[q++] = cc; idx[q++] = b2; idx[q++] = b2; idx[q++] = cc; idx[q++] = dd; }
      for (let e = 0; e < 4; e++) if (R.skirts[c] >> e & 1) {
        const top = [], bot = [];
        for (let k = 0; k <= n; k++) { const [i, j] = E[e](k); top.push(base + j * (n + 1) + i); bot.push(put(i, j, R.drop)); }
        for (let k = 0; k < n; k++) { idx[q++] = top[k]; idx[q++] = top[k + 1]; idx[q++] = bot[k]; idx[q++] = top[k + 1]; idx[q++] = bot[k + 1]; idx[q++] = bot[k]; }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (pav) g.setAttribute('aPav', new THREE.BufferAttribute(pav, 1));
    g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere();
    return g;
  }
  function nearTick(eye, all) {
    if (!NEAR.on || !patch || !eye) return;
    const due = []; let held = 0, n = 0;
    for (const lod of patch.children) {
      const N = lod.userData.near; if (!N) continue; n++;
      const w = lod.matrixWorld.elements, D = Math.hypot(w[12] - eye.x, w[13] - eye.y, w[14] - eye.z);
      if (!N.g && D < N.d + NEAR.lead) due.push([D - N.d, N]);
      else if (N.g && D > N.d + NEAR.drop) { N.mesh.geometry = N.far; N.g.dispose(); N.g = null; NEAR.drops++; }
      if (N.g) held++;
    }
    due.sort((a, b) => a[0] - b[0]);
    // one a pass on the way in (they come a block at a time); what is drawn already, four
    for (let i = 0; i < due.length && (all || i < (due[i][0] < 0 ? 4 : 1)); i++) {
      const N = due[i][1]; N.g = nearGeometry(N.rec); if (typeof GPU_ONLY_GEO === 'function') GPU_ONLY_GEO(N.g); N.mesh.geometry = N.g; NEAR.cooks++; held++;
    }
    stats.patchNear = { blocks: n, held, waiting: due.length, cooks: NEAR.cooks, drops: NEAR.drops };
  }
  function* buildPatchSteps(part) {
    const patchDue = () => { const Bd = part || typeof window === 'undefined' ? null : window.FLYDIY_WORLD_BUDGET; return !!(Bd && typeof Bd.left === 'function' && Bd.left() <= 0); };   // (PERF-WORLDBUILD: the roll-out's build under a host's budget)
    const b = patchExtent();
    const A = part ? part.A : activeChunks(b, GEO.split ? geoLater : null);
    let list = [...A.act].sort();
    const key = [b.x0, b.z0, b.x1, b.z1].join(',') + '|' + list.join(';');
    const RES = PL.res[0], n = PCH / RES, per = (n + 1) * (n + 1);
    if (!part && patch) { G.ground.remove(patch); patch.traverse(m => { if (m.geometry) m.geometry.dispose(); }); patch = null; }
    if (!part) { FAR.src.clear(); FAR.cells.clear(); FAR.group = null; }   // (G3088: the merges went with the patch)
    patchAct = A; patchB = b; patchDepthCells.clear();   // invalidate on full builds, edits and town expansion alike
    lotZones = null; lotChunks.clear();   // G1541: the lots' zones as the record has them now (an edit may move one)
    patchMatOf = matOwn;
    // TWO GROUNDS UNDER ONE PATCH (G527): a chunk wears the ground it lies on - the host's patchPick says
    // which (the game: the inner ring's material and uv law inside the ring, the far terrain's past it). It
    // was ONE material for the whole record, chosen by its extent: the day a place was put 4.5 km out,
    // the airfield's patch changed material with it, and the far chunks sampled the island's maps through
    // the analytic world's uv law - the deep sea bed, unpainted: black
    const kindOf = patchKindAt;
    if (part) list = list.filter(k => part.blocks.has(patchBlockOf(k)));   // G2063: the named blocks' chunks, all of them
    // ---- the ONE sampling: every active chunk a (n + 1)^2 grid at 2 m, its own vertices (the seams sample the same ground)
    const act = A.act, ck = A.key;
    // THE GROUND UNDER THE PAVEMENT IS SUNK (G660): under a pavement's opaque interior the patch drops
    // PAVEMENT.SINK.S (0.8 m, twice the worst LOD error measured) and the pavement is drawn at terrainH there
    // (its builders' sinkD0) - nothing can pierce it from any distance, and the wheels meet it. Y0 is the
    // ground as it was: the LOD errors and the normals are measured on it (the sink is never seen)
    const PAVs = (typeof PAVEMENT !== 'undefined') ? PAVEMENT : null;
    const pavR = PAVs && O.pavedAt ? PAVs.resolve(null, O.rec, null).recipe : null;
    let sinkQ = null;   // (G2115: the pavement sinkOf read last - the near level's sink reads it again)
    const sinkOf = pavR ? (x, z) => { const q = sinkQ = PATCHF ? PATCHF.q2 : O.pavedAt(x, z); return q ? PAVs.sinkAt(q.d, PAVs.opaqueDepth(q.cls, q.halfW, pavR, q.kind), q.dPre, PAVs.translucent && PAVs.translucent(q.cls, q.kind) ? PAVs.SINK.tl : 0) : 0; } : null;   // (G2115: a grass road's margin)
    const sink0Of = q => sinkNear(q, pavR);   // G2115: the near level's (sinkNear, above)
    let sunk = 0;
    // G1528 (POTATO-DEEP): each sunk vertex's own drop, kept for the deeper sink a coarse patch needs (below, the blocks)
    const SK = sinkOf && PL.tolPx > 1 ? new Float32Array(list.length * per) : null;
    let Y = new Float32Array(list.length * per), Y0 = sinkOf ? new Float32Array(list.length * per) : Y, Y1 = sinkOf ? new Float32Array(list.length * per) : Y, UV = new Float32Array(list.length * per * 2), KIND = new Uint8Array(list.length);
    // (PERF-WORLDBUILD ?patchw=1) the core's answers for the whole list asked of the house worker; a chunk's are read below
    const PWF = part ? (GEO.wait && TGW.on ? patchFieldsAsk(list, RES, n, !!sinkOf, true) : null) : patchFieldsAsk(list, RES, n, !!sinkOf);
    if (part && PWF) TGW.patch += list.length;   // (WS-632 (3): the town's blocks' fields asked of the worker)
    for (let c = 0; c < list.length; c++) {
      const [ci, cj] = list[c].split(',').map(Number), cx0 = ci * PCH, cz0 = cj * PCH;
      const kc = KIND[c] = kindOf(cx0, cz0), uvOf = (kc && o.patchUV2) || o.patchUV;
      let FW = null;
      if (PWF) { const tW = performance.now(); while (!(FW = PWF.take(c)) && PWF.alive() && (!part || (GEO.wait && performance.now() - tW < TGW.lagMs))) { if (part) { GEO.waiting = true; TGW.waits++; } else window.FLYDIY_WORLD_WAIT = PWF.wait(); yield 'patch ground: its fields'; } PATCHW.waitMs += performance.now() - tW;
        if (FW) PATCHW.used++; else { PATCHW.here++; if (part) TGW.lagged++; } }
      try { for (let j = 0; j <= n; j++) { if (part && j && geoDue()) yield 'patch ground'; for (let i = 0; i <= n; i++) {   // (WS-857: in flight, a row a check of the slice's clock; PATCHF is null between vertices)
        const v = c * per + j * (n + 1) + i, x = cx0 + i * RES, z = cz0 + j * RES;
        if (FW) PATCHF = FW.set(j * (n + 1) + i);
        // the fade: the extent's edge, and the nearest unbuilt neighbour chunk's edge (patchDepth, G752)
        const r = Math.min(1, patchDepth(x, z) / PATCH_TUCK.tuckW);
        // AT the ground (G1541), 2 cm under it only where a lot can be (patchDrop; G434.2 had the whole patch 2 cm under:
        // the lot patches sat at the ground and the 4 cm lift had buried them); the ring sinks 4 m under the patch, so no
        // fight there (G434: the border tucks under the ring - G752's PATCH_TUCK)
        Y0[v] = groundB(x, z) - patchDrop(x, z) * r - PATCH_TUCK.tuck * (1 - r) * (1 - r);   // (G1406: the build read)
        if (sinkOf) { const sk = sinkOf(x, z); Y[v] = Y0[v] - sk; if (sk > 0) sunk++; if (SK) SK[v] = sk; }
        if (Y1 !== Y) Y1[v] = Y0[v] - sink0Of(sinkQ);   // G2115: the near level's
        PATCHF = null;
        if (uvOf) { const q = uvOf(x, z); UV[v * 2] = q[0]; UV[v * 2 + 1] = q[1]; }
      } } } finally { PATCHF = null; }
      if (part || (c & 7) === 7 || patchDue()) yield 'patch ground';   // (G2063: a chunk a slice in flight; PERF-WORLDBUILD: a chunk a check under a host's budget - eight were 87-109 ms)
    }
    // the fine normals: each chunk's own grid, as computeVertexNormals made them on the one mesh
    let NRM = new Float32Array(list.length * per * 3);
    for (let c = 0; c < list.length; c++) { if (c && ((!(c & 15) && patchDue()) || (part && geoDue()))) yield 'patch ground'; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {   // (WS-857: in flight, a chunk's normals a check of the slice's clock)
      const at = (ii, jj) => Y0[c * per + Math.max(0, Math.min(n, jj)) * (n + 1) + Math.max(0, Math.min(n, ii))];
      const i0 = Math.max(0, i - 1), i1 = Math.min(n, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(n, j + 1);
      const gx = (at(i1, j) - at(i0, j)) / ((i1 - i0) * RES), gz = (at(i, j1) - at(i, j0)) / ((j1 - j0) * RES);
      const l = Math.hypot(gx, 1, gz), v = (c * per + j * (n + 1) + i) * 3;
      NRM[v] = -gx / l; NRM[v + 1] = 1 / l; NRM[v + 2] = -gz / l;
    } }
    // ---- the blocks
    const blocks = new Map();
    const chunkIdx = new Map(list.map((k, c) => [k, c]));   // (G2115: a chunk's neighbour, for the skirts between them)
    const blockOf = c => { const [ci, cj] = list[c].split(',').map(Number); return KIND[c] + '|' + Math.floor(ci / PL.block) + ',' + Math.floor(cj / PL.block); };
    for (let c = 0; c < list.length; c++) {
      const [ci, cj] = list[c].split(',').map(Number), bk = blockOf(c);   // a block is one material (G527)
      let B = blocks.get(bk); if (!B) blocks.set(bk, B = { cs: [], k: KIND[c], x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity });
      B.cs.push(c); B.x0 = Math.min(B.x0, ci * PCH); B.z0 = Math.min(B.z0, cj * PCH); B.x1 = Math.max(B.x1, (ci + 1) * PCH); B.z1 = Math.max(B.z1, (cj + 1) * PCH);
    }
    // G1528 (POTATO-DEEP): THE SINK FOLLOWS THE PATCH'S ERROR. PAVEMENT.SINK.S (0.8 m) was "twice the worst LOD error" at 1 px;
    // a budget's coarser levels (patchTolPx > 1: potato, laptop) stray further, and a coarse level standing over a pavement's
    // fine ground by more than the sink pierces it from a distance. So per block, where the levels are coarser than 1 px:
    // the worst error of every coarser level AT THE SUNK (pavement) VERTICES ALONE, x 1.25, is the block's sink if it is
    // deeper than S - the ground under the opaque interior goes down by it (the wheels read terrainH, never the mesh; the
    // pavement is drawn at terrainH there). At 1 px (every desktop preset) none of this runs: SK is null.
    let sinkDeep = 0;
    if (SK) for (const B of blocks.values()) {
      let ePav = 0;
      for (let L = 1; L < PL.res.length; L++) {
        const s2 = PL.res[L] / RES, m2 = n / s2;
        for (const c of B.cs) for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
          const f = c * per + j * (n + 1) + i; if (!(SK[f] > 0)) continue;
          const I = Math.min(Math.floor(i / s2), m2 - 1), J = Math.min(Math.floor(j / s2), m2 - 1), fu = i / s2 - I, fv = j / s2 - J;
          const g = (ii, jj) => Y0[c * per + jj * s2 * (n + 1) + ii * s2];
          const h = (g(I, J) * (1 - fu) + g(I + 1, J) * fu) * (1 - fv) + (g(I, J + 1) * (1 - fu) + g(I + 1, J + 1) * fu) * fv;
          ePav = Math.max(ePav, h - Y0[f]);   // only a coarse surface ABOVE the fine ground can show through the pavement
        }
      }
      const S0 = PAVs ? PAVs.SINK.S : 0.8, k = Math.max(1, 1.25 * ePav / S0);
      if (k > 1) { sinkDeep = Math.max(sinkDeep, k * S0); for (const c of B.cs) for (let f = c * per; f < (c + 1) * per; f++) if (SK[f] > 0) Y[f] = Y0[f] - SK[f] * k; }
    }
    const group = new THREE.Group(); group.name = 'premises:patch';
    let tris0 = 0, trisAll = 0;
    for (const [bk, B] of blocks) {
      yield 'patch block';
      const cx = (B.x0 + B.x1) / 2, cz = (B.z0 + B.z1) / 2, half = Math.hypot(B.x1 - B.x0, B.z1 - B.z0) / 2;
      const lod = new THREE.LOD(); lod.position.set(cx, 0, cz); lod.name = 'premises:patch';
      let yLo = Infinity, yHi = -Infinity;
      for (const c of B.cs) for (let v = c * per; v < (c + 1) * per; v++) { yLo = Math.min(yLo, Y[v]); yHi = Math.max(yHi, Y[v]); }
      lod.position.y = (yLo + yHi) / 2;
      let dPrev = 0;
      for (let L = 0; L < PL.res.length; L++) {
        if (part && L) yield 'patch level';   // (G2063: a level a slice in flight)
        const s = PL.res[L] / RES, m = n / s;   // index stride into the fine grid, quads a side
        // the level's worst error over the block: every fine vertex against the coarse grid's bilinear surface
        let err = 0;
        if (s > 1) for (const c of B.cs) { if (part && geoDue()) yield 'patch level'; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {   // (WS-857: in flight, a chunk a check of the slice's clock)
          const I = Math.min(Math.floor(i / s), m - 1), J = Math.min(Math.floor(j / s), m - 1), fu = i / s - I, fv = j / s - J;
          const g = (ii, jj) => Y0[c * per + jj * s * (n + 1) + ii * s];
          const h = (g(I, J) * (1 - fu) + g(I + 1, J) * fu) * (1 - fv) + (g(I, J + 1) * (1 - fu) + g(I + 1, J + 1) * fu) * fv;
          err = Math.max(err, Math.abs(h - Y0[c * per + j * (n + 1) + i]));
        } }
        // G1528: THE PAVEMENT'S OWN TOLERANCE (a coarse budget only): how far this level's SUNK surface stands over the fine ground
        // at the pavement's vertices - a narrow road crossing a coarse cell keeps its off-road corners at the ground, which no
        // sink reaches. That height is held to gamer's 1 px (PL.focal / 1): the level waits until it cannot show through
        let pierce = 0;
        if (SK && s > 1) for (const c of B.cs) for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
          const f = c * per + j * (n + 1) + i; if (!(SK[f] > 0)) continue;
          const I = Math.min(Math.floor(i / s), m - 1), J = Math.min(Math.floor(j / s), m - 1), fu = i / s - I, fv = j / s - J;
          const g = (ii, jj) => Y[c * per + jj * s * (n + 1) + ii * s];
          const h = (g(I, J) * (1 - fu) + g(I + 1, J) * fu) * (1 - fv) + (g(I, J + 1) * (1 - fu) + g(I + 1, J + 1) * fu) * fv;
          pierce = Math.max(pierce, h - Y0[f]);
        }
        const d = L === 0 ? 0 : Math.max(dPrev, half + Math.max(err * PL.focal / PL.tolPx, pierce * PL.focal, PL.res[L] * PL.minQuads));
        dPrev = d;
        if (NEAR.on && L === 0) {   // PERF-MEM: the 2 m level as its samples (nearGeometry above makes the mesh of them)
          const C = B.cs.length, R = { n, cx, cz, ly: lod.position.y, drop: PL.skirt[0], uvOf: (B.k && o.patchUV2) || o.patchUV || null, chunks: B.cs.map(c => list[c].split(',').map(Number)),
            skirts: new Uint8Array(C), y: new Float32Array(C * per), nrm: new Int16Array(C * per * 2), pav: sinkOf && PAVs && PAVs.SINK && sunk ? new Uint8Array(C * per) : null };
          const pS = R.pav ? PAVs.SINK.S * 0.98 : 0; let nE = 0;
          B.cs.forEach((c, a) => {
            const [ci, cj] = R.chunks[a];
            [ck(ci, cj - 1), ck(ci + 1, cj), ck(ci, cj + 1), ck(ci - 1, cj)].forEach((nk, e) => { const nc = chunkIdx.get(nk); if (R.drop > 0 && !(nc !== undefined && KIND[nc] === KIND[c] && blockOf(nc) === blockOf(c))) { R.skirts[a] |= 1 << e; nE++; } });   // (G2115's rule, below)
            for (let k = 0; k < per; k++) { const f = c * per + k, t = a * per + k;
              R.y[t] = Y1[f]; R.nrm[t * 2] = Math.round(NRM[f * 3] * 32767); R.nrm[t * 2 + 1] = Math.round(NRM[f * 3 + 2] * 32767);
              if (R.pav) R.pav[t] = Math.min(255, Math.max(0, Math.floor((Y0[f] - Y[f]) / pS * 255))); }
          });
          const mesh = new THREE.Mesh(new THREE.BufferGeometry(), matOwn(B.k)), t = C * n * n * 2 + nE * n * 2;
          mesh.receiveShadow = true; mesh.name = 'premises:patch'; mesh.renderOrder = PATCH_ORDER; mesh.matrixAutoUpdate = false;   // PATCH-FIRST, as the levels below
          lod.addLevel(mesh, d); lod.userData.near = { rec: R, mesh, g: null, far: null, d: 0, tris: t };
          tris0 += t; trisAll += t;
          continue;
        }
        // the geometry: the chunk grids at stride s, plus a skirt round each chunk
        const drop = PL.skirt[L], vPer = (m + 1) * (m + 1) + 4 * (m + 1);
        const nV = B.cs.length * vPer, pos = new Float32Array(nV * 3), nrm = new Float32Array(nV * 3), uv = new Float32Array(nV * 2), idx = [];
        // GROUND-COST G2075: aPav - how far this vertex is sunk under a pavement's opaque interior, over the full sink (1: all of it -
        // the pavement drawn over it is opaque there, the splat under it is never seen: the ground's shader skips it where a whole
        // triangle is 1; render_world's island hook). Only where something is sunk (a premises with no pavement: no attribute)
        const pavS = sinkOf && PAVs && PAVs.SINK ? PAVs.SINK.S * 0.98 : 0, pav = pavS && sunk ? new Float32Array(nV) : null;
        let v = 0;
        const YL = L === 0 ? Y1 : Y;   // G2115: the near level's sink stays under the pavement
        const put = (c, i, j, dy) => {   // a fine-grid vertex (i, j in fine units) of chunk c, dy down
          const [ci, cj] = list[c].split(',').map(Number), f = c * per + j * (n + 1) + i;
          pos[v * 3] = ci * PCH + i * RES - cx; pos[v * 3 + 1] = YL[f] - dy - lod.position.y; pos[v * 3 + 2] = cj * PCH + j * RES - cz;
          nrm[v * 3] = NRM[f * 3]; nrm[v * 3 + 1] = NRM[f * 3 + 1]; nrm[v * 3 + 2] = NRM[f * 3 + 2];
          uv[v * 2] = UV[f * 2]; uv[v * 2 + 1] = UV[f * 2 + 1];
          if (pav) pav[v] = Math.min(1, Math.max(0, (Y0[f] - Y[f]) / pavS));
          return v++;
        };
        for (const c of B.cs) {
          if (part && geoDue()) yield 'patch level';   // (WS-857)
          const base = v;
          for (let j = 0; j <= m; j++) for (let i = 0; i <= m; i++) put(c, i * s, j * s, 0);
          for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const a = base + j * (m + 1) + i, b2 = a + 1, cc = a + m + 1, dd = cc + 1; idx.push(a, cc, b2, b2, cc, dd); }
          if (drop > 0) {
            // the four edges, each walked so its skirt faces outward (the material is front-sided)
            const E = [[k => [k, 0], false], [k => [m, k], false], [k => [m - k, m], false], [k => [0, m - k], false]];
            const [ci, cj] = list[c].split(',').map(Number);
            for (let e = 0; e < 4; e++) {
              // G2115 (TERRAIN-MATCH): NO SKIRT BETWEEN TWO CHUNKS OF ONE BLOCK. A block is one THREE.LOD: its chunks are always
              // drawn at the same level, from the same samples, so the edge they share is the same row of vertices on both sides
              // and opens no crack - the skirt there hung under the neighbour's ground (facing it, the back seen from its own side)
              // and was never seen: 13 % of a chunk's triangles at 2 m, 27 % at 4 m, 56 % at 8 m, 125 % at 16 m. A skirt stays
              // where a crack can open - the block's own edges (a neighbour block at another level) and the patch's border.
              // The 1 m contact tier's triangles (render_world.js) are paid out of these on every budget
              const nk = e === 0 ? ck(ci, cj - 1) : e === 1 ? ck(ci + 1, cj) : e === 2 ? ck(ci, cj + 1) : ck(ci - 1, cj), nc = chunkIdx.get(nk);
              if (nc !== undefined && KIND[nc] === KIND[c] && blockOf(nc) === blockOf(c)) continue;
              const at = E[e][0];
              const top = [], bot = [];
              for (let k = 0; k <= m; k++) { const [i, j] = at(k); top.push(base + j * (m + 1) + i); bot.push(put(c, i * s, j * s, drop)); }
              for (let k = 0; k < m; k++) idx.push(top[k], top[k + 1], bot[k], top[k + 1], bot[k + 1], bot[k]);
            }
          }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(pos.subarray(0, v * 3), 3));
        g.setAttribute('normal', new THREE.BufferAttribute(nrm.subarray(0, v * 3), 3));
        g.setAttribute('uv', new THREE.BufferAttribute(uv.subarray(0, v * 2), 2));
        if (pav) g.setAttribute('aPav', new THREE.BufferAttribute(pav.subarray(0, v), 1));
        g.setIndex(idx); g.computeBoundingSphere();
        if (typeof GPU_ONLY_GEO === 'function') GPU_ONLY_GEO(g, true);   // G1200 (G1230: uploaded as the build's slice ends): drawn only (a re-patch builds a new group)
        const mesh = new THREE.Mesh(g, matOwn(B.k));
        // (G3088) the coarsest level's arrays, kept for its super-cell's far merge (before the upload releases them)
        if (FAR.on && L === PL.res.length - 1) FAR.src.set(bk, { k: B.k, mat: mesh.material, pos: pos.subarray(0, v * 3), nrm: nrm.subarray(0, v * 3), uv: uv.subarray(0, v * 2), pav: pav ? pav.subarray(0, v) : null, idx: idx.slice(), lp: [cx, lod.position.y, cz], d });
        mesh.receiveShadow = true; mesh.name = 'premises:patch'; mesh.renderOrder = PATCH_ORDER;   // the ground, after the occluders (render_world.js ORDER_NOTE)
        mesh.matrixAutoUpdate = false;
        lod.addLevel(mesh, d);
        if (L === 1 && lod.userData.near) { const N = lod.userData.near; N.far = N.mesh.geometry = g; N.d = d; }   // PERF-MEM: the 4 m level stands in for the 2 m one until it is made
        if (L === 0) tris0 += idx.length / 3;
        trisAll += idx.length / 3;
      }
      lod.updateMatrix(); lod.matrixAutoUpdate = false; lod.userData.bk = bk;   // (G2063: the block it is, to stand in for it)
      group.add(lod);
    }
    if (part && !part.edit) yield 'patch: the swap';   // (WS-857: in flight the blocks' swap and the far merges are steps of their own - plain boundaries, the same calls)
    if (part && patch) {
      // (G2917) an edit's named block that has no active chunk any more: its old block goes
      if (part.edit) { const built = new Set(group.children.map(l => l.userData.bk));
        for (const bk of part.blocks) if (!built.has(bk)) { FAR.src.delete(bk); const old = patch.children.find(l => l.userData.bk === bk); if (old) { patch.remove(old); old.traverse(m => { if (m.geometry) m.geometry.dispose(); }); } } }
      // G2063: each block made again stands in for the one it replaces; the counts over the whole patch again
      for (const lod of group.children.slice()) {
        const old = patch.children.find(c => c.userData.bk === lod.userData.bk);
        if (old) { patch.remove(old); old.traverse(m => { if (m.geometry) m.geometry.dispose(); }); }
        patch.add(lod);
        // the patch is FROZEN (freezeStatic: no matrix walk under it) - a block added into it takes its world matrices here
        THREE.Object3D.prototype.updateMatrixWorld.call(lod, true);
        lod.traverse(m => { m.matrixAutoUpdate = false; m.matrixWorldAutoUpdate = false; });
      }
      let t0 = 0, ta = 0; for (const lod of patch.children) (lod.levels || []).forEach((lv, i) => { const g = lv.object.geometry, t = !i && lod.userData.near ? lod.userData.near.tris : g && g.index ? g.index.count / 3 : 0; if (!i) t0 += t; ta += t; });
      Object.assign(patch.userData, { chunks: [...A.act].sort(), neighbours: A, tris: t0, trisAll: ta, blocks: patch.children.filter(c => c.isLOD).length, sunk: (patch.userData.sunk || 0) + sunk, sinkDeep: Math.max(patch.userData.sinkDeep || 0, sinkDeep) });
      patchKey = key;
    } else {
    group.userData.chunks = list; group.userData.neighbours = A; group.userData.tris = tris0; group.userData.trisAll = trisAll; group.userData.blocks = blocks.size; group.userData.sunk = sunk; group.userData.sinkDeep = sinkDeep;
    patch = group; patchKey = key;
    G.ground.add(patch);
    }
    if (NEAR.on && o.eye) { patch.updateMatrixWorld(true); nearTick(o.eye(), true); }   // PERF-MEM: what the eye is near is made with the build
    if (part && !part.edit) yield 'patch: the far merges';
    farRebuild(part ? part.blocks : null);   // (G3088) the super-cells these blocks are in: merged again
    // G1200 (MEM-DIET): the sampling's grids go with the build. The patch materials' hooks (matOwn, cached across
    // rebuilds) are closures of this generator: its context - these four grids with it - lived as long as they did
    // (~32 MB over Jolene, the first build's, kept for the session)
    Y = Y0 = Y1 = UV = NRM = null;
  }
  // (G3088) THE FAR MERGES (farMergeArrays / farWant above): a super-cell's key from a block's (its kind and the cell of
  // its centre); farRebuild makes the touched super-cells' merges again (all of them after a whole patch), farTick shows a
  // merge and hides its blocks while every one of them is past its coarsest level's distance (render_premises tick)
  function farCellOf(bk) { const m = /^(.*)\|(-?\d+),(-?\d+)$/.exec(bk || ''); if (!m) return null; const bs = PL.block * PCH; const c = farCellIJ(+m[2], +m[3], bs); return m[1] + '|' + c[0] + ',' + c[1]; }
  function farRebuild(bks) {
    if (!FAR.on || !patch) return;
    FAR.job.length = 0; FAR.ready.length = 0; FAR.pend = false;   // (WS-921: joins half-written go; the next sweep asks again)
    if (!FAR.group || FAR.group.parent !== patch) { FAR.group = new THREE.Group(); FAR.group.name = 'premises:patchfar'; patch.add(FAR.group); FAR.cells.clear(); bks = null; }
    const keys = new Set();
    for (const bk of (bks || FAR.src.keys())) { const c = farCellOf(bk); if (c) keys.add(c); }
    const lods = new Map(); for (const c of patch.children) if (c.isLOD && c.userData.bk) lods.set(c.userData.bk, c);
    patch.updateWorldMatrix(true, false);
    const W = new THREE.Vector3();
    for (const ck of keys) {
      const old = FAR.cells.get(ck);
      if (old) { FAR.group.remove(old.mesh); old.mesh.geometry.dispose(); for (const l of old.lods) l.visible = true; FAR.cells.delete(ck); }
      const mem = []; for (const [bk, q] of FAR.src) if (lods.has(bk) && farCellOf(bk) === ck) mem.push([bk, q]);
      if (mem.length < 2) continue;   // one block: nothing to merge
      const sc = /\|(-?\d+),(-?\d+)$/.exec(ck), origin = [(+sc[1] + 0.5) * FAR_SC, mem.reduce((a, x) => a + x[1].lp[1], 0) / mem.length, (+sc[2] + 0.5) * FAR_SC];
      const A = farMergeArrays(mem.map(x => x[1]), origin), g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(A.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(A.nrm, 3)); g.setAttribute('uv', new THREE.BufferAttribute(A.uv, 2));
      if (A.pav) g.setAttribute('aPav', new THREE.BufferAttribute(A.pav, 1));
      let each = null;
      if (FAR.each) {
        // FAR-EACH: the vertices go to the card once (released as before); the INDEX stays here, rewritten as blocks join
        // (set after GPU_ONLY_GEO, so its upload never releases it), its draw range the joined triangles
        g.computeBoundingSphere();
        if (typeof GPU_ONLY_GEO === 'function') GPU_ONLY_GEO(g, true);
        const ix = new THREE.BufferAttribute(A.idx, 1); ix.setUsage(THREE.DynamicDrawUsage); g.setIndex(ix); g.setDrawRange(0, 0);
        let vb = 0; const part = mem.map(x => { const q = x[1], r = { idx: q.idx, vb }; vb += q.pos.length / 3; return r; });
        each = { ix, part, sph: mem.map(x => farMemberSphere(x[1], origin)), on: mem.map(() => false), n: 0,
                 alt: new A.idx.constructor(A.idx.length), next: null, cnt: 0, st: null };   // (WS-921 FAR-SPREAD: the next index written into alt)
      } else {
      g.setIndex(new THREE.BufferAttribute(A.idx, 1)); g.computeBoundingSphere();
      if (typeof GPU_ONLY_GEO === 'function') GPU_ONLY_GEO(g, true);
      }
      const mesh = new THREE.Mesh(g, mem[0][1].mat);
      mesh.receiveShadow = true; mesh.name = 'premises:patchfar'; mesh.renderOrder = PATCH_ORDER; mesh.visible = false;
      mesh.position.set(origin[0], origin[1], origin[2]); mesh.updateMatrix(); mesh.matrixAutoUpdate = false;
      FAR.group.add(mesh); THREE.Object3D.prototype.updateMatrixWorld.call(mesh, true); mesh.matrixWorldAutoUpdate = false;
      const need = mem.map(x => { const q = x[1]; W.set(q.lp[0], q.lp[1], q.lp[2]).applyMatrix4(patch.matrixWorld); return [W.x, W.y, W.z, q.d]; });
      FAR.cells.set(ck, { mesh, lods: mem.map(x => lods.get(x[0])), need, shown: false, each });
    }
    FAR.n = FAR.cells.size;
  }
  // WS-921 FAR-SPREAD (A0: no picture over 60 ms from the rewrite; a join over 0.3 ms spread over two pictures): a cell's
  // joins change on the sweep (every 10th picture, as before); its next index is written into the spare array, member by
  // member, in FAR_RW_MS of a picture at most, the rest in the next ones; the picture after it is complete, the arrays swap
  // and the blocks hide / show with it - the merge never draws a half-written index, and a block hides only while the merge
  // draws it. A join that fits stays one sweep + one picture later
  const FAR_RW_MS = 0.3;
  function farSwap(c) {
    const E = c.each, use = E.cnt >= 2;
    for (let j = 0; j < c.lods.length; j++) { E.on[j] = E.next[j]; c.lods[j].visible = !(use && E.on[j]); }
    if (use) {
      const a = E.ix.array; E.ix.array = E.alt; E.alt = a; E.n = E.st.n;
      if (E.ix.clearUpdateRanges) { E.ix.clearUpdateRanges(); E.ix.addUpdateRange(0, E.n); }
      E.ix.needsUpdate = true; c.mesh.geometry.setDrawRange(0, E.n);
      const s = farSphere(E.sph, E.on), bs = c.mesh.geometry.boundingSphere; bs.center.set(s[0], s[1], s[2]); bs.radius = s[3];
    }
    c.shown = use; c.mesh.visible = use; E.st = null;
  }
  function farTick(eye, sweep) {
    if (!FAR.on || !FAR.cells.size || !eye) return;
    const t0 = performance.now(), stop = () => performance.now() - t0 > FAR_RW_MS;
    for (const c of FAR.ready) farSwap(c);
    FAR.ready.length = 0;
    if (sweep && !FAR.job.length) {
      for (const [, c] of FAR.cells) {
        if (c.each) {   // FAR-EACH: each block joins (or leaves) on its own; two joined or more, the merge draws them and they hide
          const E = c.each; let ch = false, cnt = 0; const nx = E.on.slice();
          for (let j = 0; j < c.need.length; j++) { const w = farEachWant(eye, c.need[j], E.on[j]); if (w !== E.on[j]) { nx[j] = w; ch = true; } if (w) cnt++; }
          if (ch) { E.next = nx; E.cnt = cnt; E.st = { j: 0, n: 0 }; if (cnt >= 2) FAR.job.push(c); else FAR.ready.push(c); }
          continue;
        }
        const w = farWant(eye, c.need, c.shown);
        if (w !== c.shown) { c.shown = w; c.mesh.visible = w; for (const l of c.lods) l.visible = !w; }
      }
    }
    while (FAR.job.length) {
      const c = FAR.job[0], E = c.each;
      if (!farIndexStep(E.alt, E.part, E.next, E.st, stop)) break;
      FAR.job.shift(); FAR.ready.push(c);
      if (stop()) break;
    }
    FAR.pend = FAR.job.length > 0 || FAR.ready.length > 0;
    const ms = performance.now() - t0;
    let shown = 0, hid = 0; for (const [, c] of FAR.cells) if (c.shown) { shown++; if (!c.each) hid += c.lods.length; else for (const v of c.each.on) if (v) hid++; }
    const P = stats.patchFar || {};
    stats.patchFar = { cells: FAR.cells.size, sc: FAR_SC, shown, blocksHidden: hid, waiting: FAR.job.length, msMax: Math.max(P.msMax || 0, ms), spread: (P.spread || 0) + (FAR.job.length ? 1 : 0) };
  }
  // THE ROADS (game): a draped ribbon per road in its class's tone (the bench wears them into its own
  // ground canvas; the game's terrain has no such canvas) - 3 m along, the width plus a soft verge
  const ROAD_TONE = { 6: 0x8f8574, 5: 0x63636a, 7: 0xb8a57e, 0: 0x6e6a4a, 3: 0x5d5844 };
  let roadMat = null;
  // THE PAVEMENT (contract v1.16, 2026-09-22): when src/viewer/pavement.js is on the page every road, every
  // paved polygon and (in the bench) every strip is a PAVEMENT mesh - the one material, the class from the
  // look, the recipe resolved through PAVEMENT.resolve (the module's, the look's preset, the premises',
  // the entry's); the tone ribbon below is the page-without-the-module fallback
  const PAV = (typeof PAVEMENT !== 'undefined') ? PAVEMENT : null;
  const pavKeys = () => { const cls = new Set(); for (const rd of O.roads) { const L = PG.RUNWAY_LOOKS[rd.look]; if (L && L.cls) cls.add(L.cls); } for (const p of O.pavePolys || []) cls.add(PG.RUNWAY_LOOKS[p.look].cls); for (const r of O.runways) { const L = PG.RUNWAY_LOOKS[r.look]; if (L && L.cls) cls.add(L.cls); } return PAV.keysFor(Array.from(cls)); };
  const pavLib = () => PAV.sharedLib(THREE, pavKeys(), () => { if (o.onBuilt) o.onBuilt(0, 0); });
  // G2115 (TERRAIN-MATCH): an aerodrome's own pavement - a point of it (premises frame) within REFINE_NEAR of a runway's
  // box: its rows earn their spacing where the ground curves (pavement.js REFINE); the town's and the harbour's do not
  const REFINE_NEAR = 150;
  // SIDEGATHER (A0 29 Dec, the module's SIDE GATHER block): the refine test through the runways' boxes built once (refineBoxes /
  // refineNear: the same booleans); in the game the boxes are kept by the composition's runway list (an edit recomposes: a new list);
  // the editor's builds take them fresh each call. ?sidegather=0: the test and the ask as before (the gate's control)
  const SIDEG = { on: !(typeof location !== 'undefined' && /[?&]sidegather=0(?:&|$)/.test(location.search || '')), k: null, B: null };
  const nearRunwayOld = pts => !!(pts && pts.length && (O.runways || []).some(r => !(PG.runwayIsWater && PG.runwayIsWater(r)) && pts.some(q => PG.sdPoly(PG.runwayBox(r, 0), q[0], q[1]) < REFINE_NEAR)));
  const nearRunway = pts => {
    if (!SIDEG.on) return nearRunwayOld(pts);
    // (WS-838 fix: this block is LIFTED by text into new Function('O', 'PG', ...) - tools/ground_drawn.js, tools/_patch_law.js -
    //  where neither the module's refineBoxes / refineNear nor make()'s `o` exist: there, the test as before - the same booleans.
    //  In the game both always exist: make() builds `o` with its defaults, and the helpers are this module's)
    if (typeof refineBoxes !== 'function' || typeof o === 'undefined') return nearRunwayOld(pts);
    if (!(pts && pts.length)) return false;
    let B; if (o.game && !(o.editing && o.editing())) { if (SIDEG.k !== O.runways) { SIDEG.k = O.runways; SIDEG.B = refineBoxes(O.runways, PG, REFINE_NEAR); } B = SIDEG.B; }
    else B = refineBoxes(O.runways, PG, REFINE_NEAR);
    return refineNear(B, pts, PG, REFINE_NEAR);
  };
  // ...the ids of those that refine (the builders' `refine` below, by the same rules): every strip, an aerodrome's roads, its
  // opaque aprons - sinkNear reads it (cached by the record: an edit's roads re-read)
  let refinedK = null, refinedS = null;
  const refinedPave = id => {
    if (refinedK !== O.rec) { refinedK = O.rec; refinedS = new Set();
      for (const r of O.runways || []) refinedS.add(r.id);
      for (const rd of O.roads || []) if (nearRunway(rd.pts)) refinedS.add(rd.id);
      for (const pp of O.pavePolys || []) { const L = PG.RUNWAY_LOOKS[pp.look]; if (L && L.cls !== 'grass' && nearRunway(pp.poly)) refinedS.add(pp.id); } }
    return refinedS.has(id);
  };
  // (EASTPOINT, 15 Dec 2026: pavement.js localSplit) the boxes round the strips a GRASS polygon lies by, in the world: the strip, its two
  // over-runs (100 m: PATCH_OVERRUN's) and 6 m beside it - where wheels roll and GATE TERRAINMATCH measures. null: none near
  const STRIP_LOCAL = { over: 100, side: 6 };
  const stripBoxes = (poly, cls) => {
    if (cls !== 'grass' || !poly || !poly.length) return null;
    const B = [];
    for (const r of O.runways || []) {
      if (PG.runwayIsWater && PG.runwayIsWater(r)) continue;
      const b = PG.runwayBox(r, 0); if (!poly.some(q => PG.sdPoly(b, q[0], q[1]) < REFINE_NEAR)) continue;
      const w = b.map(q => O.frame.toWorld(q[0], q[1])), L0 = Math.hypot(w[1][0] - w[0][0], w[1][1] - w[0][1]), L1 = Math.hypot(w[2][0] - w[1][0], w[2][1] - w[1][1]);
      const k = L0 >= L1 ? 0 : 1, L = Math.max(L0, L1), W = Math.min(L0, L1);
      B.push([(w[0][0] + w[2][0]) / 2, (w[0][1] + w[2][1]) / 2, (w[k + 1][0] - w[k][0]) / L, (w[k + 1][1] - w[k][1]) / L, L / 2 + STRIP_LOCAL.over, W / 2 + STRIP_LOCAL.side]);
    }
    return B.length ? B : null;
  };
  const pavSeed = id => { let h = 2166136261; for (const ch of String(id)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return (h % 1000) / 37; };
  // a road crossing a strip's box draws no band over the concrete (the bench's rule)
  // A STRIP'S BAND DOES NOT LIE OVER ANOTHER PAVEMENT (2026-09-23, the user: "where the 2 runways
  // cross, the sides of the runway on top render on top of the runway at the bottom ... it does not
  // make sense to have dirt or sand over a runway, even if they cross"). The band and the pavement
  // are ONE mesh, so no draw order can separate them - the band is faded out where it crosses another
  // strip's pavement or an apron, which is the rule a road's band already keeps (stripKeep below).
  // G2063 (TOWN-GEO): THE KEEPS' EARLY OUT, EXACT. A strip's box, an apron, a plot or a road whose bounding box lies
  // farther than a test's reach (r) can neither hold the point nor come within r of it - the distance to a shape is at
  // least the distance to its box - so it is skipped: the same answer without its sdPoly / roadDist. These keeps run per
  // vertex of every road (and per rail and pole sample) over EVERY strip, apron, plot and road of the record: with the
  // town on (400 plots, 60 aprons, 70 roads) they were the garage load's largest road cost. A NaN box never skips.
  // (the boxes are kept per composition - an edit recomposes, and a shape's arrays are its composition's)
  const KB = { O: null, bbO: null, rw: null, pp: null, bb: new WeakMap() };
  const bbOf = pts => { if (KB.bbO !== O) { KB.bbO = O; KB.bb = new WeakMap(); } let b = KB.bb.get(pts); if (b) return b; let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const q of pts) { if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < z0) z0 = q[1]; if (q[1] > z1) z1 = q[1]; }
    b = [x0, z0, x1, z1]; KB.bb.set(pts, b); return b; };
  const bbFar = (b, x, z, r) => Math.max(b[0] - x, x - b[2], b[1] - z, z - b[3]) > r + 1e-3;
  const keepBoxes = () => {   // the composition's strip boxes (runwayBox(r, 0), the land ones) and aprons, once per composition
    if (KB.O !== O) { KB.O = O; KB.rw = O.runways.filter(r => !PG.runwayIsWater(r)).map(r => { const box = PG.runwayBox(r, 0); return { r, box, bb: bbOf(box) }; });
      KB.pp = (O.pavePolys || []).map(pp => ({ poly: pp.poly, bb: bbOf(pp.poly) })); }
    return KB;
  };
  const pavedKeep = self => (x, z) => {
    const L = O.frame.toLocal(x, z), K = keepBoxes(); let k = 1;
    for (const R of K.rw) {
      if (R.r === self || bbFar(R.bb, L[0], L[1], 5)) continue;
      const d = PG.sdPoly(R.box, L[0], L[1]);      // + outside the pavement
      if (d <= 0) return 0;
      k = Math.min(k, Math.max(0, Math.min(1, (d - 1) / 4)));              // and a 4 m fade off its edge
    }
    for (const pp of K.pp) {
      if (bbFar(pp.bb, L[0], L[1], 5)) continue;
      const d = PG.sdPoly(pp.poly, L[0], L[1]);
      if (d <= 0) return 0;
      k = Math.min(k, Math.max(0, Math.min(1, (d - 1) / 4)));
    }
    return k;
  };
  const stripKeep = (x, z) => { const L = O.frame.toLocal(x, z), K = keepBoxes(); let k = 1; for (const R of K.rw) { if (bbFar(R.bb, L[0], L[1], 5)) continue; const box = R.box; if (PG.inPoly(box, L[0], L[1])) return 0; const d = -PG.sdPoly(box, L[0], L[1]); k = Math.min(k, Math.max(0, Math.min(1, (-d - 1) / 4))); }
    // G981: nor over an apron - the taxiways' bands crossed the pad
    for (const pp of K.pp) { if (bbFar(pp.bb, L[0], L[1], 5)) continue; const d = PG.sdPoly(pp.poly, L[0], L[1]); if (d <= 0) return 0; k = Math.min(k, Math.max(0, Math.min(1, (d - 1) / 4))); }
    return k; };
  // PERF-WORLDBUILD (22 Nov 2026): THE ROADS' AND THE APRONS' GEOMETRY OFF THE MAIN THREAD (?roadw=1, opt-in: the default
  // builds here). PAVEMENT.roadGeometry and polyGeometry were 5.8 s of the world step on the page's thread (node), the
  // island road alone a 0.9 s task. Asked of the house worker in one message as the first rebuild starts (paveAsk: behind
  // the patch's queries, before the strips - the page's own order of stages), each job the builder's options as resolved
  // here (roadSpec / polySpec: numbers only); buildRoadsSteps and buildPolysSteps stand PAVEMENT.pavUnpack's arrays,
  // sleeping on the worker through the host for one not in yet. The rails, the power lines, the marks, the materials and the
  // merges stay here. A miss, a stale answer, the editor's rebuilds, a part build: built here, as before. GATE PATCHWORKER.
  const ROADW = { on: wbSwitch('roadw', true), jobs: new Map(), seq: 0, epoch: -1, asked: 0, used: 0, here: 0, missed: 0, workerMs: 0, waitMs: 0, why: null };
  if (typeof window !== 'undefined' && o.game) window.FLYDIY_ROADW = ROADW;
  const ROAD_SIDE = !(typeof location !== 'undefined' && /[?&]roadside=0(?:&|$)/.test(location.search || ''));   // WS-336 (pavement.js sideOver): a road's border over the drawn ground; ?roadside=0 as before
  // WS-369 (A0 22 Dec): THE BORDER LAID LATER. The rule made the page wait 3-4.5 s more for the roads (the card, 22 Dec), so the roads the
  // worker builds for the first frame come WITHOUT it (?roadside=0's bytes, today's wait); once the player flies (the boot gone, mode-fly,
  // nothing waited on, 20 s steady) the worker builds those again WITH it at its lowest priority (house_worker PRI.side), the far roads
  // first and the player's own last, and only their heights and normals come back, laid into the drawn geometry SIDELATE.budget vertices a
  // frame (pavement.js sideApply: the same bytes as a side-on build, GATE PAVEMENT 1c). ?roadsidelate=0: the rule inside the build as before.
  // A road built here (no worker, an edit, a miss) carries the rule at once, as before
  const SIDEL = { on: ROAD_SIDE && wbSwitch('roadsidelate', true), ids: new Set(), state: 'idle', epoch: -1, ready: 0, jobs: new Map(), q: [], where: null,
    asked: 0, got: 0, missed: 0, bad: 0, applied: 0, verts: 0, frames: 0, ms: 0, maxMs: 0, workerMs: 0, tAsk: 0, tDone: 0, lift: { max: 0, n1: 0, n5: 0 }, g: null, gather: null };   // (g / gather: SIDEGATHER's list in the making, its slices)
  if (typeof window !== 'undefined' && o.game) window.FLYDIY_SIDEL = SIDEL;
  const roadSpec = (rd, RS, late) => ({ w: rd.w, shoulderW: PAV.shoulderFor(RS.band, RS.recipe), cls: RS.cls, seed: pavSeed(rd.id), lift: 0.07, step: 3, resV: Math.max(0.5, rd.w / 6),
    sinkD0: o.game ? PAV.opaqueDepth(RS.cls, rd.w / 2, RS.recipe, 'road') : null,   // the patch is sunk under it (G660)
    side: ROAD_SIDE && !late,   // (WS-369: late - built without the border for the first frame, the border laid once the player flies: SIDEL)
    refine: nearRunway(rd.pts) });   // G2115: an aerodrome's taxiway or lane: its stations where the ground curves (pavement.js REFINE)
  const polySpec = (pp, RS) => ({ cls: RS.cls, seed: pavSeed(pp.id), shoulderW: PAV.shoulderFor(RS.band, RS.recipe), lift: 0.08, res: 2, yaw: (pp.yaw || 0) + O.frame.yaw,
    sinkD0: o.game ? PAV.opaqueDepth(RS.cls, 1e3, RS.recipe, 'poly') : null,
    refine: RS.cls !== 'grass' && nearRunway(pp.poly), local: stripBoxes(pp.poly, RS.cls), liftCut: !!pp.park });   // G2115: an aerodrome's apron or stand: its rows where the ground curves (pavement.js REFINE); not a grass one (translucent: the patch is seen through it - 41 k for nv_meadow)
  const paveLift = () => !!(o.game && O.pavedAt && PAV.liftOver);
  const paveKey = spec => JSON.stringify([spec, paveLift(), world.wearScales ? world.wearScales() : null, PAV.recipe ? PAV.recipe.fadeW : null]);
  const paveIn = m => { if (SIDEL.jobs.has(m.seq)) { sideIn(m); return; } for (const [, J] of ROADW.jobs) if (J.seq === m.seq) { J.done = true; J.r = m.r || null; J.miss = m.miss || null; ROADW.workerMs += m.ms || 0; } };
  // WS-632 (3): the town's roads and paved polygons asked of the worker as paveAsk asks the boot's (the full border: the town's
  // roads are never SIDEL's late ones), into the same ROADW.jobs; buildRoadsSteps(part) / buildPolysSteps(part) take them
  function paveAskTown() {
    TGW.why = null;
    if (!TGW.on) { TGW.why = 'off'; return; }
    if (!PAV || !PAV.pavUnpack || !hwOn() || !world.wearScales || (o.editing && o.editing())) { TGW.why = 'no worker'; return; }
    const jobs = [], lift = paveLift(), add = (kind, id, spec, extra) => { const seq = ++ROADW.seq;
      ROADW.jobs.set(kind + ':' + id, { seq, key: paveKey(spec), r: null, done: false, miss: null, ep: GEO.epoch });   // (ep: A0's condition 2 - a rebuild's epoch drops it)
      jobs.push({ seq, kind, id, lift, o: Object.assign({}, extra, spec) }); };
    for (const rd of O.roads) { if (rd.ribbon === false || !isTown(rd)) continue; const L = PG.RUNWAY_LOOKS[rd.look]; if (!L || !L.cls) continue;
      const RS = PAV.resolve(rd, O.rec, L), spec = roadSpec(rd, RS, false);
      add('road', rd.id, spec, { fadeW: Math.min(PAV.recipe.fadeW, spec.shoulderW * 0.6), reuseRefine: !!(PAV.REFINE && PAV.REFINE.reuseHeight) }); }
    for (const pp of O.pavePolys || []) { if (!isTown(pp)) continue; const L = PG.RUNWAY_LOOKS[pp.look]; if (!L || !L.cls) continue;
      add('poly', pp.id, polySpec(pp, PAV.resolve(pp, O.rec, L)), {}); }
    if (!jobs.length) { TGW.why = 'nothing to ask'; return; }
    HWK.onPave = paveIn;
    if (!HWK.post({ cmd: 'pave', epoch: HWQ.epoch, wear: world.wearScales(), keepSrc: keepSrcOf(), jobs })) { for (const J of jobs) ROADW.jobs.delete(J.kind + ':' + J.id); TGW.why = 'post failed'; return; }
    TGW.roads += jobs.filter(J => J.kind === 'road').length; TGW.polys += jobs.filter(J => J.kind === 'poly').length; TGW.why = 'asked';
  }
  function paveAsk() {
    if (ROADW.epoch === GEO.epoch) return;
    ROADW.epoch = GEO.epoch; ROADW.jobs.clear(); ROADW.late = false;
    SIDEL.epoch = GEO.epoch; SIDEL.ids.clear(); SIDEL.jobs.clear(); SIDEL.q.length = 0; SIDEL.where = null; SIDEL.state = 'idle'; SIDEL.ready = 0; SIDEL.lift = { max: 0, n1: 0, n5: 0 };
    if (!ROADW.on) { ROADW.why = 'off'; return; }
    if (!(typeof window !== 'undefined' && window.FLYDIY_WORLD_ASYNC === true)) { ROADW.why = 'no host to wait'; return; }
    if (!PAV || !PAV.pavUnpack || !hwOn() || !world.wearScales || (o.editing && o.editing())) { ROADW.why = 'no worker'; return; }
    ROADW.late = SIDEL.on;
    const jobs = [], lift = paveLift(), add = (kind, id, spec, extra) => { const seq = ++ROADW.seq;
      ROADW.jobs.set(kind + ':' + id, { seq, key: paveKey(spec), r: null, done: false, miss: null });
      jobs.push({ seq, kind, id, lift, o: Object.assign({}, extra, spec) }); };
    for (const rd of O.roads) { if (rd.ribbon === false || geoLater(rd)) continue; const L = PG.RUNWAY_LOOKS[rd.look]; if (!L || !L.cls) continue;
      const RS = PAV.resolve(rd, O.rec, L), spec = roadSpec(rd, RS, ROADW.late);
      // (the recipe's fade and the refinement's reuse flag are the PAGE's: named, where the builder reads its own module's)
      add('road', rd.id, spec, { fadeW: Math.min(PAV.recipe.fadeW, spec.shoulderW * 0.6), reuseRefine: !!(PAV.REFINE && PAV.REFINE.reuseHeight) }); }
    for (const pp of O.pavePolys || []) { if (geoLater(pp)) continue; const L = PG.RUNWAY_LOOKS[pp.look]; if (!L || !L.cls) continue;
      add('poly', pp.id, polySpec(pp, PAV.resolve(pp, O.rec, L)), {}); }
    if (!jobs.length) { ROADW.why = 'nothing to ask'; ROADW.late = false; return; }
    HWK.onPave = paveIn;
    const keepSrc = keepSrcOf();
    if (!HWK.post({ cmd: 'pave', epoch: HWQ.epoch, wear: world.wearScales(), keepSrc, jobs })) { ROADW.jobs.clear(); ROADW.why = 'post failed'; ROADW.late = false; return; }
    ROADW.asked = jobs.length; ROADW.used = 0; ROADW.here = 0; ROADW.missed = 0; ROADW.why = 'asked';
  }
  const keepSrcOf = () => 'const KB = { O: null, bbO: null, rw: null, pp: null, bb: new WeakMap() };\nconst bbOf = ' + String(bbOf) + ';\nconst bbFar = ' + String(bbFar) + ';\nconst keepBoxes = ' + String(keepBoxes) + ';\nconst stripKeep = ' + String(stripKeep) + ';\nreturn stripKeep;';
  // (WS-369) THE BORDER LAID LATER: asked once the player flies, the far roads first; each answer laid a slice a frame
  const sideReady = () => { if (typeof window === 'undefined' || typeof document === 'undefined' || !document.body || !document.body.classList) return false;
    const B = window.BOOT, c = document.body.classList; return !(B && B.state !== 'gone') && c.contains('mode-fly') && !c.contains('mode-ws') && !window.FLYDIY_WORLD_WAIT && hwOn(); };   // (not GEO.pending: the town's roads wait for the player to come near - built on the page, with the rule)
  // one road's entry of the ask (its distance to the eye e, its spec), or null - the one body both ways run
  const sideItem = (rd, e) => {
    if (!SIDEL.ids.has(rd.id) || !rd.pts) return null; const L = PG.RUNWAY_LOOKS[rd.look]; if (!L || !L.cls) return null;
    let d = 0; if (e) { d = Infinity; for (const p of rd.pts) { const w = O.frame.toWorld(p[0], p[1]); d = Math.min(d, Math.hypot(w[0] - e.x, w[1] - e.z)); } }
    return { d, rd, spec: roadSpec(rd, PAV.resolve(rd, O.rec, L), false) };
  };
  // SIDEGATHER (A0 29 Dec): the ask GATHERED - state 'gather', a slice of the roads a picture under SIDEGATHER.budget ms (the eye as the
  // gather starts: the order the one-frame ask would have had), then 'post' the next picture: sidePost as before. ?sidegather=0: the list
  // built and posted in the one frame, as before. SIDEL.gather: the slices' count, ms and worst, the post's ms (GATE PAVEMENT 19)
  function sideAsk() {
    const S = SIDEL;
    if (!SIDEG.on) { const e = o.eye ? o.eye() : null, list = []; for (const rd of O.roads) { const J = sideItem(rd, e); if (J) list.push(J); } sidePost(list); return; }
    const e0 = o.eye ? o.eye() : null;   // (copied: a live camera vector would move under the gather and the order with it)
    S.state = 'gather'; S.g = { i: 0, n: O.roads.length, roads: O.roads, e: e0 ? { x: e0.x, z: e0.z } : null, list: [] };
    S.gather = { frames: 0, ms: 0, maxMs: 0, postMs: 0, n: S.g.n };
    sideGather();
  }
  function sideGather() {
    const S = SIDEL, G = S.g, R = S.gather, t0 = performance.now();
    if (G.roads !== O.roads) { S.state = 'idle'; S.ready = 0; S.g = null; return; }   // (a recomposition under way: asked again once settled)
    const done = gatherSlice(G, i => { const J = sideItem(G.roads[i], G.e); if (J) G.list.push(J); }, SIDEGATHER.budget, () => performance.now());
    const ms = performance.now() - t0; R.frames++; R.ms += ms; if (ms > R.maxMs) R.maxMs = ms;
    if (done) S.state = 'post';
  }
  function sidePost(list) {
    const S = SIDEL;
    list.sort((a, b) => b.d - a.d);   // the far roads first, the player's own last
    const jobs = [], lift = paveLift();
    for (const J of list) { const seq = ++ROADW.seq; S.jobs.set(seq, J.rd.id);
      jobs.push({ seq, kind: 'road', id: J.rd.id, lift, o: Object.assign({ fadeW: Math.min(PAV.recipe.fadeW, J.spec.shoulderW * 0.6), reuseRefine: !!(PAV.REFINE && PAV.REFINE.reuseHeight) }, J.spec) }); }
    S.state = 'asked'; S.asked = jobs.length; S.tAsk = performance.now();
    if (!jobs.length || !HWK.post({ cmd: 'pave', side: true, epoch: HWQ.epoch, wear: world.wearScales(), keepSrc: keepSrcOf(), jobs })) { S.jobs.clear(); S.state = 'done'; S.why = jobs.length ? 'post failed' : 'nothing'; }
  }
  function sideIn(m) {
    const S = SIDEL, id = S.jobs.get(m.seq); S.jobs.delete(m.seq); S.workerMs += m.ms || 0;
    if (!m.side || m.epoch !== HWQ.epoch || S.epoch !== GEO.epoch) { S.missed++; return; }
    S.got++; S.q.push({ id, r: m.side, q: 0, at: null });
  }
  // where a road's vertices are drawn now: a merged mesh's part (pavParts, a whole grid) or the road's own mesh
  function sideWhere() {
    const W = new Map();
    for (const c of G.roads.children) { const g = c.isMesh && c.geometry, P = g && g.attributes.position, N = g && g.attributes.normal; if (!P || !N) continue;
      if (c.userData.pavMerged && g.userData.pavParts) { for (const p of g.userData.pavParts) if (p.key && p.rows > 1) W.set(p.key, { g, vo: p.vo, n: p.n, nV: p.rows, mapped: true }); }
      else if (/^road:/.test(c.name) && g.userData.pav && g.userData.pav.kind === 'road') W.set(c.name, { g, vo: 0, n: P.count, nV: g.userData.pav.rows, mapped: false }); }
    return W;
  }
  function sideTick() {
    const S = SIDEL;
    if (S.epoch !== GEO.epoch || ROADW.epoch !== GEO.epoch) return;   // (a rebuild under way: paveAsk starts it again)
    if (S.state === 'idle') { if (freezeTick % 30) return; if (!sideReady()) { S.ready = 0; return; } if (++S.ready >= 40) sideAsk(); return; }   // (40 looks 30 frames apart: 20 s steady at 60 fps - the world settled first, A0 22 Dec)
    if (S.state === 'gather') { sideGather(); return; }   // (SIDEGATHER: a slice of the roads a picture)
    if (S.state === 'post') { const G = S.g, t0 = performance.now(); S.g = null; if (G.roads !== O.roads) { S.state = 'idle'; S.ready = 0; return; } sidePost(G.list); S.gather.postMs = performance.now() - t0; return; }
    if (!S.q.length) { if (S.state === 'asked' && !S.jobs.size) { S.state = 'done'; S.tDone = performance.now(); } return; }
    const t0 = performance.now(); let left = PAV.SIDELATE.budget;
    while (left > 0 && S.q.length) {
      const J = S.q[0];
      if (!J.at) { if (!S.where) S.where = sideWhere(); const A = S.where.get('road:' + J.id);
        if (!A || A.n !== J.r.n || !PAV.sideCheck(A.g.attributes.position.array, A.vo, A.nV, A.n, J.r.xz, A.mapped)) { S.bad++; S.q.shift(); continue; }
        J.at = A; if (!A.g.userData.sideGrown && A.g.boundingSphere) { A.g.boundingSphere.radius += PAV.SIDE.cap; A.g.userData.sideGrown = true; } }   // (the border rises by at most SIDE.cap)
      const A = J.at, q1 = Math.min(J.r.n, J.q + left), pa = A.g.attributes.position, na = A.g.attributes.normal;
      PAV.sideApply(pa.array, na.array, A.vo, A.nV, J.r.y, J.r.nrm, J.q, q1, A.mapped, S.lift);
      pa.addUpdateRange((A.vo + J.q) * 3, (q1 - J.q) * 3); na.addUpdateRange((A.vo + J.q) * na.itemSize, (q1 - J.q) * na.itemSize);   /* WS-846: POINTS36's normal is 4 a vertex */ pa.needsUpdate = true; na.needsUpdate = true;
      left -= q1 - J.q; S.verts += q1 - J.q; J.q = q1;
      if (J.q >= J.r.n) { S.q.shift(); S.applied++; S.ids.delete(J.id); }
    }
    const ms = performance.now() - t0; S.frames++; S.ms += ms; if (ms > S.maxMs) S.maxMs = ms;
    if (!S.q.length && !S.jobs.size) { S.state = 'done'; S.tDone = performance.now(); }
  }
  // a job still in the worker (the caller's generator sleeps on it), and the geometry: the worker's when it is in and still
  // the entry's (the same options, the same scales), else null - built here
  const paveWaiting = k => { const J = ROADW.jobs.get(k); return !!(J && !J.done && hwOn()); };
  function paveTake(k, spec) {
    const J = ROADW.jobs.get(k); if (!J) return null;
    ROADW.jobs.delete(k);
    if (J.done && J.r && J.key === paveKey(spec)) { try { const g = PAV.pavUnpack(THREE, J.r); ROADW.used++; return g; } catch (e) { console.warn('house worker: ' + k + ' did not stand (' + (e && e.message) + ') - built here'); } }
    else if (J.miss) console.warn('house worker: ' + k + ' (' + J.miss + ') - built here');
    ROADW.missed++; return null;
  }
  const disposePav = m => { if (m.material && m.material.userData && (m.material.userData.pav || m.material.userData.pavTable) && PAV) PAV.dispose(m.material, m.geometry); };   // G925: the table's row(s) given back
  // THE GUARDRAIL (2026-09-22): the W-beam module decides WHERE from the ground itself (the drop past
  // the shoulder, the bend's outside); this says where one may not stand - the user's "the large road
  // sections with nothing but forest": not over a plot or within 8 m of one (a frontage, a drive), not
  // in a junction (within a road's own width of another road's centreline), not on a strip's pavement.
  const RAIL = (typeof GUARDRAIL !== 'undefined') ? GUARDRAIL : null;
  function railKeep(rd) {
    return (lx, lz) => {
      // INSIDE a plot only (2026-09-22): "8 m clear of one" read well in the abstract and left the
      // island with thirty metres of rail - the banks that warrant one on Jolene are the shore road's,
      // which has frontages along it. A rail on the verge in front of a house is what the coast looks like.
      // (G2063: each test skips a shape whose box lies beyond its reach - bbFar, exact)
      for (const p of O.records.plots) if (p.poly && !bbFar(bbOf(p.poly), lx, lz, 1.5) && PG.sdPoly(p.poly, lx, lz) < 1.5) return false;
      for (const o2 of O.roads) if (o2 !== rd && o2.pts && o2.pts.length > 1 && !bbFar(bbOf(o2.pts), lx, lz, o2.w / 2 + 6) && PG.roadDist(o2, lx, lz) < o2.w / 2 + 6) return false;   // a junction
      for (const R of keepBoxes().rw) if (!bbFar(R.bb, lx, lz, 8) && PG.sdPoly(R.box, lx, lz) < 8) return false;                   // a strip
      return true;
    };
  }
  function buildRail(rd, pr) { const g = buildRailSteps(rd, pr, () => false); for (;;) { const r = g.next(); if (r.done) return r.value; } }
  // (PERF-WORLDBUILD, 23 Nov 2026: the rail in steps - guardrail.js buildSteps - for the roads' loop under a host's budget)
  function* buildRailSteps(rd, pr, due) {
    if (!RAIL || rd.rail === 'off') return null;
    if (METLA_BARE && isMetla(rd.id)) return null;   // G3210: Metlakatla without its barriers (the user, 14 Oct)
    const F = O.frame, hL = (lx, lz) => { const W = F.toWorld(lx, lz); return heightAt(W[0], W[1]); };
    const RO = { path: pr, w: rd.w, mode: rd.rail || 'auto', name: 'rail:' + rd.id,
      hAt: hL, heightAt, toWorld: (x, z) => F.toWorld(x, z), seed: PG.fnv(String(rd.id)) % 997,
      waterY: waterB ? ((lx, lz) => { const W2 = F.toWorld(lx, lz); return waterB(W2[0], W2[1]); }) : null,   // (G1406: the build read)
      keep: railKeep(rd) };
    const m = RAIL.buildSteps ? yield* RAIL.buildSteps(THREE, RO, due) : RAIL.build(THREE, RO);
    if (m) { m.userData.premId = rd.id; G.roads.add(m); }
    return m;
  }
  // THE POWER LINE (2026-09-22, the user with a photograph of a Revillagigedo road: "do we have the
  // electric poles?"): the yard kit's poles every ~34 m along one verge with the cable strung between
  // them, and the street lamp that already existed on every second one. A pole may not stand INSIDE a
  // plot (it belongs on the verge in front of a frontage, which is the village's own rule - unlike the
  // guardrail, which keeps 8 m clear of one), nor in a junction, nor on a strip.
  const PWR = (typeof POWERLINE !== 'undefined') ? POWERLINE : null;
  // (G3087 HOME-FRAME) the cables' draw reach from the page's address: ?cablereach=N (powerline DEF 1200; 2400 the old)
  if (PWR && PWR.set && typeof location !== 'undefined') { const q = /[?&]cablereach=(\d+)/.exec(location.search || ''); if (q) PWR.set({ reach: +q[1] }); }
  function poleKeep(rd) {
    return (lx, lz) => {
      // (G2063: each test skips a shape whose box lies beyond its reach - bbFar, exact; a point outside a plot's box is outside the plot)
      for (const p of O.records.plots) if (p.poly && !bbFar(bbOf(p.poly), lx, lz, 0) && PG.inPoly(p.poly, lx, lz)) return false;                                    // a garden
      for (const o2 of O.roads) if (o2 !== rd && o2.pts && o2.pts.length > 1 && !bbFar(bbOf(o2.pts), lx, lz, o2.w / 2 + 4) && PG.roadDist(o2, lx, lz) < o2.w / 2 + 4) return false;   // a junction
      const K = keepBoxes();
      for (const R of K.rw) if (!bbFar(R.bb, lx, lz, 4) && PG.sdPoly(R.box, lx, lz) < 4) return false;            // a strip
      for (const pp2 of K.pp) if (!bbFar(pp2.bb, lx, lz, 3) && PG.sdPoly(pp2.poly, lx, lz) < 3) return false;                                    // an apron, a pad, a turnaround
      return true;
    };
  }
  let LAMP_F = null;
  function lampFinish() {
    if (LAMP_F) return LAMP_F;
    const HG = window.HOUSE_GEN;
    const F = HG.makeFinish();
    HG.applyFinish(Object.assign({}, HG.DEF, { metalSet: HG.SET_IDX('metal', 'galv') }), F);   // the bench's galvanised (G370)
    LAMP_F = F;
    return F;
  }
  function buildLine(rd, pr, railG) {
    if (!PWR || rd.poles === 'off') return null;
    // G3576 (DC3-2; the user, 26 Oct, an explicit permission: "you may also remove the electrical poles around the taxiways,
    // they should never have been there for starters"): A TAXIWAY STANDS NO POWER LINE - 27_premises' composed ro.taxiway
    // (concrete, 10 m wide or more, joined to a strip or an apron: HOME's two arms, nothing else on Jolene). Its poles stood
    // in a wide aeroplane's sweep; the record's absent `poles` meant 'auto' on every road since the port
    if (rd.taxiway) return null;
    const VG = window.VILLAGE_GEN, HG = window.HOUSE_GEN, HK = window.HOUSE_KIT, PR = propReg(), pp = typeof propPlace === 'function' ? propPlace : null;
    if (!VG || !HG || !HK || !pp || !PR) return null;
    const F = O.frame, LF = lampFinish();
    // (G2955) the lamps in BAGS BY CHUNK - the cable's own ten spans: one merged mesh along an island road was a bounding
    // sphere always in view (every one of its ~365 lamps drawn every frame); a chunk's lamps are culled with its cable
    const CH = new Map(), chunkOf = ci => { let c = CH.get(ci); if (!c) CH.set(ci, c = { metal: HK.Bag('metal'), glass: HK.Bag('glass'), lit: [] }); return c; };
    // the verge the guardrail did NOT take, when it took exactly one (the photograph's arrangement)
    const rs = railG && railG.userData.guardrail ? railG.userData.guardrail.sides : null;
    const side = (rd.polesSide ? +rd.polesSide : 0) || (rs && rs.length === 1 ? -rs[0] : 0);
    const g = PWR.build(THREE, { path: pr, w: rd.w, mode: rd.poles || 'auto', name: 'poles:' + rd.id,   // (TOWN-ROAD-SIDES, 24 Oct stills: off the DRAWN pavement - at the layout width a traded street's poles stood 0.65 m inside its new asphalt)
      side, seed: PG.fnv(String(rd.id)) % 997, toWorld: (x, z) => F.toWorld(x, z), heightAt,
      keep: poleKeep(rd),
      place: q => { if (!PR.props[q.key]) return null; const o = pp(THREE, q.key, q.x, q.z, q.ry, q.y); if (q.scale) o.scale.setScalar(q.scale); tiltToGround(o, (x, z) => O.terrainAt(x, z), q.x, q.z, q.ry); return o; },
      lamp: q => { const c = chunkOf(q.ci | 0), L = VG.streetLamp(c, q); if (L) c.lit.push(L); } });
    if (!g) return null;
    const lit = [];
    for (const [, c] of CH) {
      const mm = PWR.own(PWR.chunk ? PWR.chunk(c.metal.mesh(g, LF.MAT.metal)) : c.metal.mesh(g, LF.MAT.metal));   // the lamps' geometry is the line's to free
      const gm = PWR.own(PWR.chunk ? PWR.chunk(c.glass.mesh(g, HG.MAT.glass)) : c.glass.mesh(g, HG.MAT.glass)); if (gm) gm.castShadow = false;
      for (const L of c.lit) { L.grp = mm || gm || g; lit.push(L); }
    }
    // the lens follows the night like every other glass (the finish's uLitK), and each head joins the
    // lamp pool - the nearest eight of the world's lamps get one of the eight point lights
    if (LF.GLASS_U && LF.GLASS_U.uLitK && !LAMPS.glass.has(LF.GLASS_U.uLitK)) { LAMPS.glass.set(LF.GLASS_U.uLitK, LF.GLASS_U.uLitK.value); LF.GLASS_U.uLitK.value = LF.GLASS_U.uLitK.value * LAMPS.on; }
    // (each lamp's light rides its chunk's mesh: a chunk not drawn - past the reach - lends its lamps no light; `grp` the
    //  chunk, whose transform is the line's)
    for (const L of lit) if (isFinite(L.x) && isFinite(L.y) && isFinite(L.z)) LAMPS.pub.push({ grp: L.grp, p: [L.x, L.y, L.z], col: L.col || [1, 0.92, 0.74], k: L.k == null ? 1 : L.k, range: L.range || 30, kind: L.kind, chunk: L.grp !== g });
    g.userData.premId = rd.id;
    g.userData.lamps = lit.length;
    G.roads.add(g);
    return g;
  }
  // G995 (A5-LOAD): the roads a yield each (their ribbons sample the ground's raster: 1.3 s in one task of the
  // roll-out's world step on Jolene); buildRoads runs it to the end
  function buildRoads() { const g = buildRoadsSteps(); while (!g.next().done); }
  // part (G2063): the town's roads and aprons alone, beside what stands (geoLaterSteps); without, every one but the town's
  // while GEO.split
  // THE ROADS KEPT (G3002 PLACER-FAST; the user: "adding assets in the editor is a bit of a pain, really, really long to
  // move, update, rotate"): every rebuild built EVERY road again - its pavement sampled every 3 m on the ground (the
  // island road's 25 km), its power line, its guardrail - for an edit that touched none of them. In the editor a road
  // whose BUILD KEY (PG.roadBuildKeys: the road, the record's pavement, what its poles and rails keep clear of near it)
  // is the same and whose box no ground edit touched keeps its pavement part (re-merged), its line and its rail. Its
  // table ROW stays its own: merging made the row the merged geometry's, so a kept road's row is taken out of the merged
  // geometry before that is given back, and handed to the part again. RC.flush (a full rebuild, the pavement's A/B, the
  // game out of the editor) starts over; ?pavcache=0 (window.FLYDIY_PAVCACHE = false) builds every road as before.
  const RC = { map: new Map(), flush: true, box: null, on: !(typeof location !== 'undefined' && /[?&]pavcache=0(&|$)/.test(location.search || '')) };
  // (WS-144, the user 1 Dec: "the papi/vasi lights do not disappear when unselected") every overlay here is handed its
  // aerodrome (`aero`): pattern_vis reads the record's PAPI / VASI / none off it - without it, a PAPI at both ends whatever
  // the runway inspector said (GATE PAPIOFF)
  // (G2961 RUNWAY-ED-PERF) THE STRIPS' PATTERN VIS KEPT: while editing in the game every rebuild drew every strip's taxi pattern
  // again (sitePattern + buildPatternVis, each strip); a strip's is kept when its key (the strip + its aerodrome) is the same and
  // the rebuild's ground box missed it (PVC_PAD: the pattern's reach); a whole rebuild, the editor closed, ?pvcache=0 start over
  const PVC = { map: new Map(), flush: true, box: null, on: !(typeof location !== 'undefined' && /[?&]pvcache=0(&|$)/.test(location.search || '')) }, PVC_PAD = 1500;
  // THE PAVED POLYGONS AND THE MERGES KEPT (G3101 EDITOR-PERF; the user's rev 28 timed 13 Oct: every rebuild of the editor
  // made every paved polygon again (~128 ms) and merged every road and apron part again (~200 ms), the kept roads too).
  // RC's rules (SCENERY-ED-2's notes, 13 Oct): a paved polygon is kept while its key - its composed entry, the record's
  // pavement and theme, the world look's LIVE overlay, the strips - is the same and the edit's ground box (RC.box, padded
  // by its band) misses it; a bucket's MERGE (the roads', the aprons') is kept while every one of its sources is kept and
  // they are the same set - nothing merged again, nothing torn down. Flushed with RC (a whole rebuild, out of the editor,
  // ?pavcache=0, the A/B's restand)
  const PC = { map: new Map(), merged: { road: null, pave: null }, keep: new Map(), keepMerged: new Set() };
  function* buildRoadsSteps(part) {
    const HOSTB = typeof window !== 'undefined' && !!window.FLYDIY_WORLD_BUDGET;   // (a host's budget is armed: the steps only it needs)
    const want = e => (part ? isTown(e) : !geoLater(e));
    const useRC = !part && !!PAV && RC.on && window.FLYDIY_PAVCACHE !== false && !!(o.editing && o.editing()) && !GEO.split && !!PG.roadBuildKeys;
    if (!useRC || RC.flush) { RC.map.clear(); RC.flush = false; PC.map.clear(); PC.merged = { road: null, pave: null }; }   // (G3101: the aprons and the merges with them)
    const keys = useRC ? PG.roadBuildKeys(O) : null, keep = new Map();
    if (useRC) for (const rd of O.roads) {
      const c = RC.map.get(rd.id);
      if (c && c.key === keys.get(rd.id) && !(RC.box && PG.roadBoxTouch(rd, RC.box, (+rd.falloff || 6) + 24)) && rd.ribbon !== false && want(rd)) keep.set(rd.id, c);
    }
    // (G3101) the aprons kept, and the buckets whose merge is kept (decided while RC.box still names the edit's ground)
    PC.keep = new Map(); PC.keepMerged = new Set();
    if (useRC && PAV) {
      const glob = JSON.stringify([O.pavement || null, (O.rec && O.rec.theme) || null, PAV.look ? PAV.look(THREE) : null, (O.aerodromes || []).map(A => [A.x, A.z, A.len, A.wid, A.hdg]),
        O.frame ? [O.frame.anchor, O.frame.yaw, O.frame.y0] : null]);   // (SCENERY-ED-2: the frame places the apron in the world)
      for (const pp of O.pavePolys || []) {
        if (geoLater(pp)) continue;
        const c = PC.map.get(pp.id), k = PG.fnv(JSON.stringify(pp) + '|' + glob), pad = (+pp.band || 0) + 30, b = pp.bbox || PG.polyBBox(pp.poly);
        const touched = RC.box && !(b.x1 + pad < RC.box.x0 || b.x0 - pad > RC.box.x1 || b.z1 + pad < RC.box.z0 || b.z0 - pad > RC.box.z1);
        if (c && c.key === k && !touched) PC.keep.set(pp.id, c); else PC.map.delete(pp.id);
        if (!(c && c.key === k && !touched)) PC.map.set(pp.id, { key: k, mesh: null, row: null });
      }
      for (const id of Array.from(PC.map.keys())) if (!(O.pavePolys || []).some(pp => pp.id === id)) PC.map.delete(id);
      // a bucket's merge is kept when every source drawn this time is kept and they are the merge's own set
      const drawnRoads = O.roads.filter(rd => rd.ribbon !== false && want(rd) && PG.RUNWAY_LOOKS[rd.look] && PG.RUNWAY_LOOKS[rd.look].cls).map(rd => rd.id).sort().join(',');
      const drawnPaves = (O.pavePolys || []).filter(pp => !geoLater(pp) && PG.RUNWAY_LOOKS[pp.look] && PG.RUNWAY_LOOKS[pp.look].cls).map(pp => pp.id).sort().join(',');
      const M = PC.merged;
      if (M.road && M.road.ids === drawnRoads && drawnRoads.split(',').every(id => !id || keep.has(id))) PC.keepMerged.add('road');
      if (M.pave && M.pave.ids === drawnPaves && drawnPaves.split(',').every(id => !id || PC.keep.has(id))) PC.keepMerged.add('pave');
    }
    RC.box = null;
    const keptObj = new Set(), keptRows = new Set();
    for (const [, c] of keep) { if (c.mesh) keptObj.add(c.mesh); if (c.line) keptObj.add(c.line); if (c.rail) keptObj.add(c.rail); if (c.row) keptRows.add(c.row); }
    for (const [, c] of PC.keep) { if (c.mesh) keptObj.add(c.mesh); if (c.row) keptRows.add(c.row); }   // (G3101)
    for (const k of PC.keepMerged) for (const m of PC.merged[k].meshes) keptObj.add(m);   // (G3101: a kept merge is never torn down)
    for (const k of ['road', 'pave']) if (!PC.keepMerged.has(k)) PC.merged[k] = null;
    if (!part) for (const c of G.roads.children.slice()) {
      if (keptObj.has(c)) continue;   // (G3002: a kept road's line, rail, or its part when it was not merged)
      if (RAIL && c.userData.guardrail) { RAIL.dispose(c); continue; }
      if (PWR && c.userData.powerline) { PWR.dispose(c); continue; }      // the cable's own geometry; the poles are shared prop meshes
      if (keptRows.size && c.geometry && c.geometry.userData && Array.isArray(c.geometry.userData.pavRows)) c.geometry.userData.pavRows = c.geometry.userData.pavRows.filter(P => !keptRows.has(P));   // (G3002: the kept rows stay)
      G.roads.remove(c); if (c.geometry) c.geometry.dispose(); disposePav(c);
    }
    for (const id of Array.from(RC.map.keys())) if (!keep.has(id)) RC.map.delete(id);
    stats.roadsKept = keep.size; stats.roadsBuilt = 0;
    if (PAV) {
      const lib = pavLib();
      for (const rd of O.roads) {
        if (rd.ribbon === false || !want(rd)) continue;   // a taxiway under its own material polygon (G434) - or a paved polygon now
        const K = keep.get(rd.id);
        if (K) {
          // (G3002) the part drawn as it was: back under the roads (merged again below), its row its own again
          if (K.mesh && !K.mesh.parent && !PC.keepMerged.has('road')) { if (K.row) K.mesh.geometry.userData.pavRow = K.row; G.roads.add(K.mesh); }   // (G3101: in a kept merge, it stays out)
          continue;
        }
        stats.roadsBuilt++;
        const L = PG.RUNWAY_LOOKS[rd.look]; if (!L || !L.cls) continue;
        const RS = PAV.resolve(rd, O.rec, L);
        const pr = PG.polyRoad(rd.pts, rd.w);
        // (PERF-WORLDBUILD ?roadw=1: the ribbon's geometry the house worker's when it was asked - roadSpec holds the options)
        const jk = 'road:' + rd.id, late = !!(ROADW.late && !part && ROADW.jobs.has(jk)), RSP = roadSpec(rd, RS, late);   // (WS-369: late - the border laid once the player flies)
        if (part) { const J = ROADW.jobs.get(jk); if (J && J.ep !== GEO.epoch) { ROADW.jobs.delete(jk); TGW.stale++; } }   // (WS-632 (3): an answer asked before an edit or a move is never taken)
        if (paveWaiting(jk)) { const tW = performance.now(); while (paveWaiting(jk) && (!part || (GEO.wait && performance.now() - tW < TGW.lagMs))) { if (part) { GEO.waiting = true; TGW.waits++; } else window.FLYDIY_WORLD_WAIT = HWK.next(); yield 'roads: its geometry'; } ROADW.waitMs += performance.now() - tW; if (part && paveWaiting(jk)) TGW.lagged++; }
        let geo = paveTake(jk, RSP);   // (WS-632 (3): a town road's too - asked by paveAskTown, else no job: built here)
        if (geo && late) SIDEL.ids.add(rd.id);
        if (!geo) { ROADW.here++; const RGo = Object.assign({}, late ? roadSpec(rd, RS, false) : RSP, { road: pr, toWorld: (x, z) => O.frame.toWorld(x, z), heightAt, shoulderK: stripKeep,
          liftAt: o.game && O.pavedAt && PAV.liftOver ? PAV.liftOver(O.pavedAt, rd.id) : null });   // G2115: no lift over another pavement
          geo = part && TSL.on && PAV.roadGeometrySteps ? yield* PAV.roadGeometrySteps(THREE, RGo, geoDue) : PAV.roadGeometry(THREE, RGo); }   // (WS-857: a town road's ribbon in steps in flight - the same arrays)
        const marks = RS.marks === 'none' ? { rects: [], segs: [], wid: rd.w } : PAV.roadMarks(pr.length, rd.w, RS.cls, RS.recipe);
        if (RS.marks === 'edges') marks.rects = marks.rects.filter(r => !(r[5] > 0)); else if (RS.marks === 'centre') marks.rects = marks.rects.filter(r => r[5] > 0);
        const rb = geo.boundingSphere, rKeep = rb ? stripBoxesNear(rb.center.x - rb.radius, rb.center.z - rb.radius, rb.center.x + rb.radius, rb.center.z + rb.radius, null) : [];
        const mat = PAV.make(THREE, { lib, cls: RS.cls, marks, road: true, wx: RS.wx, recipe: RS.recipe, band: RS.band, keep: rKeep, fadeA: rd.fadeA, fadeB: rd.fadeB, side: !!(rd.sided || rd.taxiway), geo, under: RSP.refine ? RSP.sinkD0 : null });   // G981: the junctions; G980: a taxiway's sides; G925: a row of the table
        const m = new THREE.Mesh(geo, mat); m.renderOrder = 3; m.receiveShadow = true; m.name = 'road:' + rd.id;   // culled by its own sphere (G663) m.userData.premId = rd.id;
        G.roads.add(m); if (o.game && PAV.eyeAdd) PAV.eyeAdd(m);   // WS-812: it stands at the eye (pavement.js EYE)
        // (PERF-WORLDBUILD, 23 Nov 2026: under a host's budget the rail and the line are steps of their own - the rail's plan
        //  and runs in steps besides; the same calls in the same order)
        let railG, lineG;
        //  (WS-857: a town road's in flight too - its rail's own guards asking the slice's clock, geoDue)
        if (HOSTB || (part && TSL.on)) { yield 'roads: its rail'; railG = yield* buildRailSteps(rd, pr, HOSTB ? undefined : geoDue); yield 'roads: its line'; lineG = buildLine(rd, pr, railG); }
        else { railG = buildRail(rd, pr); lineG = buildLine(rd, pr, railG); }
        if (useRC) RC.map.set(rd.id, { key: keys.get(rd.id), mesh: m, row: geo.userData.pavRow || null, line: lineG || null, rail: railG || null });
        yield 'roads';
      }
      yield* buildPolysSteps(part);
      yield* mergePavSteps(part);
      return;
    }
    if (!roadMat) roadMat = new THREE.MeshLambertMaterial({ userData: { progOwner: 'town / roads / ribbon' }, color: 0xffffff, vertexColors: true, transparent: true, opacity: 0.92, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    for (const rd of O.roads) {
      if (rd.ribbon === false || !want(rd)) continue;   // a taxiway under its own material polygon (G434)
      const pr = PG.polyRoad(rd.pts, rd.w), n = Math.max(2, Math.ceil(pr.length / 3));
      const pos = [], col = [], idx = [], hw = rd.w / 2 + 0.6;
      const tone = new THREE.Color(ROAD_TONE[rd.surface] || 0x8f8574);
      for (let k = 0; k <= n; k++) {
        const a = pr.at(pr.length * k / n);
        for (const sgn of [-1, 1]) { const lx = a.p[0] + a.n[0] * hw * sgn, lz = a.p[1] + a.n[1] * hw * sgn; const w = O.frame.toWorld(lx, lz); pos.push(w[0], heightAt(w[0], w[1]) + 0.06, w[1]); col.push(tone.r, tone.g, tone.b); }
        if (k) { const b = 2 * k; idx.push(b - 2, b, b - 1, b - 1, b, b + 1); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
      const m = new THREE.Mesh(g, roadMat); m.renderOrder = 2; m.receiveShadow = true; m.name = 'road:' + rd.id;
      G.roads.add(m);
      buildLine(rd, pr, buildRail(rd, pr));
    }
  }
  // THE PAVED POLYGONS (v1.16): an apron, a turnaround, a pad - a material polygon with a look; drawn under
  // the roads group (renderOrder 2: a road crossing an apron draws over it), the lanes turned by its yaw
  // the strips near a world box, as PAVEMENT keep boxes (G664): a side fading over a strip's surface is cut there
  const stripBoxesNear = (x0, z0, x1, z1, self) => {
    const out = [];
    O.runways.forEach((r, i) => { const A = O.aerodromes[i]; if (!A || r === self || PG.runwayIsWater(r)) return;
      const R = Math.hypot(A.len, A.wid) / 2, dx = Math.max(x0 - A.x, A.x - x1, 0), dz = Math.max(z0 - A.z, A.z - z1, 0), d = Math.hypot(dx, dz);
      if (d < R + 15) out.push({ d, cx: A.x, cz: A.z, hdg: A.hdg, halfL: A.len / 2, halfW: A.wid / 2 }); });
    return out.sort((a, b) => a.d - b.d);
  };
  // THE ROADS AND THE APRONS MERGED (AS4b G926): with the one material (G925) the paved polygons and the roads are
  // each ONE bucket - their draw-order classes (aprons 2.0 + z / 100 under the roads' 3, and so under G664's strips'
  // 1.99x too) never share a mesh - merged by PAVEMENT.merge (the overlapping ones always together, the rest grouped
  // within 1.5 km), the triangles in draw order (an apron's z, then the build order). The sources leave G.roads (the merged geometries
  // own their rows); the next buildRoads takes the merged meshes away with every other child.
  function* mergePavSteps(part) {
    if (!PAV || !PAV.mergeSteps) return;
    const buckets = new Map();
    for (const c of G.roads.children) if (!c.userData.pavMerged && c.isMesh && c.geometry && PAV.isTable(c.material) && c.geometry.userData.pavRow) {
      const k = /^pave:/.test(c.name) ? 'pave' : 'road'; let b = buckets.get(k); if (!b) buckets.set(k, b = []); b.push(c); }
    for (const [k, list] of buckets) {
      if (!part && PC.keepMerged.has(k)) continue;   // (G3101: never happens - a kept bucket's sources stay out - but a stray one is not merged twice)
      const out = [];
      yield* PAV.mergeSteps(THREE, list.map(m => ({ geo: m.geometry, order: m.renderOrder, key: m.name })), null, out);
      const made = [];   // (G3101: this merge's own meshes - the town's later merges carry the same name)
      for (const c of out) {
        const m = new THREE.Mesh(c.geo, list[0].material);
        m.renderOrder = c.order; m.receiveShadow = true; m.name = k + ':merged'; m.userData.pavMerged = true;
        if (o.game && k === 'road' && PAV.roadLod) PAV.roadLod(THREE, c.geo, m);   // ROAD-FAR-LOD: the far roads' coarse rows (pavement.js); m: ROAD-CULL guards its draws
        G.roads.add(m); made.push(m); if (o.game && PAV.eyeAdd) PAV.eyeAdd(m);   // WS-812: the island-wide mesh stands at the eye (pavement.js EYE)
        if (o.game && PAV.underMerged) yield* PAV.underMerged(THREE, m);   // PAVE-UNDER: the ground under the solid aprons and taxiways is not shaded
      }
      for (const m of list) { G.roads.remove(m); m.geometry.dispose(); }
      if (!part && RC.on && o.editing && o.editing()) PC.merged[k] = { ids: list.map(m => (m.name || '').replace(/^(road|pave):/, '')).sort().join(','), meshes: made };   // (G3101)
      stats[k + 'Merged'] = (part ? stats[k + 'Merged'] || 0 : 0) + out.length; stats[k + 'Parts'] = (part ? stats[k + 'Parts'] || 0 : 0) + list.length;   // (G2063: the town's added to the rest)
    }
  }
  if (PAV && PAV.onRebuild) PAV.onRebuild(() => { RC.flush = true; if (root.parent) buildRoads(); });   // G928: the A/B stands them again the other way (G3002: every road anew)
  function* buildPolysSteps(part) {
    if (!PAV) return;
    const lib = pavLib();
    for (const pp of O.pavePolys || []) {
      if (part ? !isTown(pp) : geoLater(pp)) continue;   // (G2063: the town's later)
      const L = PG.RUNWAY_LOOKS[pp.look]; if (!L || !L.cls) continue;
      // (G3101) a kept apron: back under the roads for its bucket's merge (its row its own again) - or left out when the merge is kept
      { const K = !part && PC.keep.get(pp.id); if (K && K.mesh) { if (!K.mesh.parent && !PC.keepMerged.has('pave')) { if (K.row) K.mesh.geometry.userData.pavRow = K.row; G.roads.add(K.mesh); } continue; } }
      const RS = PAV.resolve(pp, O.rec, L);
      const poly = pp.poly.map(q => O.frame.toWorld(q[0], q[1]));
      // (PERF-WORLDBUILD ?roadw=1: the house worker's geometry when it was asked - polySpec holds the options)
      const PSP = polySpec(pp, RS), jk = 'poly:' + pp.id;
      if (part) { const J = ROADW.jobs.get(jk); if (J && J.ep !== GEO.epoch) { ROADW.jobs.delete(jk); TGW.stale++; } }   // (WS-632 (3): the same for a polygon)
      if (paveWaiting(jk)) { const tW = performance.now(); while (paveWaiting(jk) && (!part || (GEO.wait && performance.now() - tW < TGW.lagMs))) { if (part) { GEO.waiting = true; TGW.waits++; } else window.FLYDIY_WORLD_WAIT = HWK.next(); yield 'paved: its geometry'; } ROADW.waitMs += performance.now() - tW; if (part && paveWaiting(jk)) TGW.lagged++; }
      let geo = paveTake(jk, PSP);   // (WS-632 (3): a town polygon's too)
      if (!geo) { ROADW.here++; geo = PAV.polyGeometry(THREE, Object.assign({}, PSP, { poly, heightAt,
        liftAt: o.game && O.pavedAt && PAV.liftOver ? PAV.liftOver(O.pavedAt, pp.id) : null })); }   // G2115: no lift over another pavement
      // an apron may be a PARKING AREA: its stands' lead-in lines and nose stops, in its own frame
      const marks = pp.stands ? PAV.standMarks(pp.stands, (geo.userData.pav || {}).halfW || 0) : { rects: [], segs: [] };
      // THE AREA'S MARKS (v1.36, G2912): parking bays, a dock's edge and bollards, hatching - in the pavement's own frame
      // (the mesh's centre and turn; its u carries the half width), worn by the pavement's paint age like every mark
      if (pp.marks && PG.areaMarks) {
        const U = geo.userData.pav || {}, AM = PG.areaMarks(poly, pp.marks, { cx: U.cx, cz: U.cz, yaw: (pp.yaw || 0) + O.frame.yaw }, i => (pp.waterEdges || [])[i] || 0), du = U.halfW || 0;
        for (const r of AM.rects) marks.rects.push([r[0] + du, r[1] + du, r[2], r[3], r[4], r[5], r[6], r[7]]);
        for (const q of AM.segs) marks.segs.push([q[0] + du, q[1], q[2] + du, q[3], q[4], q[5]]);
        stats.marks = (stats.marks || 0) + AM.rects.length + AM.segs.length;
      }
      const bs = geo.boundingSphere, keep = bs ? stripBoxesNear(bs.center.x - bs.radius, bs.center.z - bs.radius, bs.center.x + bs.radius, bs.center.z + bs.radius, null) : [];
      const mat = PAV.make(THREE, { lib, cls: RS.cls, marks, poly: true, wx: RS.wx, recipe: RS.recipe, band: RS.band, keep, geo, under: PSP.refine ? PSP.sinkD0 : null });   // G925: a row of the table; PAVE-UNDER
      const m = new THREE.Mesh(geo, mat); m.renderOrder = 2 + (pp.z || 0) * 0.01; m.receiveShadow = true; m.name = 'pave:' + pp.id; m.userData.premId = pp.id;
      G.roads.add(m); if (o.game && PAV.eyeAdd) PAV.eyeAdd(m);   // WS-812: it stands at the eye (pavement.js EYE)
      { const F = !part && PC.map.get(pp.id); if (F) { F.mesh = m; F.row = geo.userData.pavRow || null; } }   // (G3101: filed for the next rebuild)
      yield 'paved';
    }
  }
  function buildWater() {
    if (water) { G.water.remove(water); water.geometry.dispose(); water = null; }
    if (!o.water) return;
    const wy = world.waterH ? world.waterH(0, 0) : 0;
    if (!isFinite(wy)) return;
    const g2 = new THREE.PlaneGeometry(W * 1.6, H * 1.6);
    g2.rotateX(-Math.PI / 2);
    // G460: the one water material (body 3, the premises row: glassy, its own depth) when the
    // page carries it; the editor's own sheet otherwise
    const WSH = (typeof WATER !== 'undefined' && THREE.MeshPhysicalMaterial) ? WATER : null;
    water = new THREE.Mesh(WSH ? WSH.tag(THREE, g2, 3, false) : g2,
      WSH ? WSH.make(THREE) : new THREE.MeshStandardMaterial({ userData: { progOwner: 'town / premises water / editor sheet' }, color: 0x1f3a48, roughness: 0.32, metalness: 0, transparent: true, opacity: 0.86 }));
    water.position.set((bounds.x0 + bounds.x1) / 2, wy, (bounds.z0 + bounds.z1) / 2);
    water.receiveShadow = true; water.name = 'water';
    G.water.add(water);
  }

  // ---- the canvases: the overlay (classes) and the wear (roads) -----------------
  const SURF_COL = ['rgba(120,180,80,0)', 'rgba(150,140,130,0.55)', 'rgba(160,150,140,0.55)', 'rgba(60,90,40,0.4)', 'rgba(40,80,120,0.5)', 'rgba(90,90,95,0.7)', 'rgba(150,135,110,0.7)', 'rgba(200,185,140,0.6)'];
  const X = x => (x - bounds.x0) / W * 1024, Z = z => (z - bounds.z0) / H * 1024;
  function paintOverlay() {
    const g = OV.getContext('2d');
    g.clearRect(0, 0, 1024, 1024);
    const F = O.frame;
    const path = poly => { g.beginPath(); poly.forEach((p, i) => { const w = F.toWorld(p[0], p[1]); i ? g.lineTo(X(w[0]), Z(w[1])) : g.moveTo(X(w[0]), Z(w[1])); }); g.closePath(); };
    const RX = O.rec || rec;   // (v1.36: the areas expanded)
    for (const s of RX.layers.surface) if (s.poly && s.poly.length >= 3) { path(s.poly); g.fillStyle = SURF_COL[s.surface] || SURF_COL[6]; g.fill(); }
    for (const e of RX.layers.exclude) if (e.poly && e.poly.length >= 3) { path(e.poly); g.fillStyle = 'rgba(255,90,90,0.18)'; g.fill(); }
    for (const z of RX.layers.zones) if (z.kind === 'clear' && z.poly && z.poly.length >= 3) { path(z.poly); g.fillStyle = 'rgba(208,192,144,0.18)'; g.fill(); }
    for (const r of O.runways) { path(PG.runwayBox(r, 0)); g.fillStyle = SURF_COL[r.surface] && r.surface !== 0 ? SURF_COL[r.surface] : 'rgba(110,125,60,0.35)'; g.fill(); }
    ovTex.needsUpdate = true;
  }
  function paintWear() {
    const g = WR.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 1024);
    g.lineCap = 'round'; g.lineJoin = 'round';
    const F = O.frame;
    const stroke = (pts, w, a) => {
      g.strokeStyle = 'rgba(255,255,255,' + a + ')'; g.lineWidth = w / W * 1024;
      g.beginPath(); pts.forEach((p, i) => { const q = F.toWorld(p[0], p[1]); i ? g.lineTo(X(q[0]), Z(q[1])) : g.moveTo(X(q[0]), Z(q[1])); }); g.stroke();
    };
    for (const r of O.roads) { stroke(r.pts, r.w + 2.0, 0.45); stroke(r.pts, r.w, 0.95); }
    // the garden paths (planPath's, on the built house), the outbuildings' and the parks' footpaths
    for (const [, h] of HOUSES) { const pl = h.plot; if (!pl || !pl.path) continue; for (const sg of (pl.path || []).concat(pl.outPath || [])) { stroke([sg[0], sg[1]], 1.3, 0.35); stroke([sg[0], sg[1]], 0.7, 0.8); } }
    for (const pk of O.records.parks || []) if (pk.path) { stroke(pk.path.pts, pk.path.width + 1.0, 0.35); stroke(pk.path.pts, pk.path.width, 0.8); if (pk.plan.path) stroke(pk.plan.path.pts, pk.plan.path.width, 0.7); }
    wearTex.needsUpdate = true;
  }

  // ---- the outlines ------------------------------------------------------------
  const LINES = new Map();
  let selectedId = null;
  // (G2917) the drag's height memo: nothing composes while the hand drags, so a ground point read once is the same for the
  // whole drag - a long road's outline re-lined each move reads only what moved (cleared at the release, previewEnd)
  let HMEMO = null;
  const hAt = (x, z) => { if (!HMEMO) return heightAt(x, z); const k = Math.round(x * 20) * 1e7 + Math.round(z * 20); let h = HMEMO.get(k); if (h === undefined) { h = heightAt(x, z); HMEMO.set(k, h); } return h; };
  function groundLoop(pts, closed, lift) {
    const heightAt = hAt;
    const out = [];
    const n = pts.length;
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), steps = Math.max(1, Math.ceil(L / 2));
      for (let s = 0; s < steps; s++) {
        const t = s / steps, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
        out.push(x, heightAt(x, z) + lift, z);
      }
    }
    if (closed) out.push(out[0], out[1], out[2]);
    else { const e = pts[n - 1]; out.push(e[0], heightAt(e[0], e[1]) + lift, e[1]); }
    return new Float32Array(out);
  }
  // (G2890: a spline road's outline is its curve - the line compose draws it on; `raw` the points the author clicked, the handles')
  function worldPts(entry, raw) {
    const F = O.frame;
    const src = entry.poly || (entry.pts ? (!raw && entry.curve === 'spline' ? PG.roadLine(entry) : entry.pts).map(p => [p[0], p[1]]) : (entry.kind === 'tree' || entry.kind === 'prop' || entry.kind === 'billboard' || entry.kind === 'aircraft' || entry.kind === 'animal' || entry.kind === 'sound' ? [[entry.x, entry.z]] : (entry.c && entry.len ? (E => [E.end0, E.end1])(PG.runwayEnds(Object.assign({}, PG.RUNWAY_DEF, entry))) : [])));
    return src.map(p => F.toWorld(p[0], p[1]));
  }
  function lineFor(layer, entry, colour, sel) {
    const pts = worldPts(entry);
    if (pts.length < 2) return null;
    const closed = !!entry.poly;
    const geo = new THREE.BufferGeometry(), arr = groundLoop(pts, closed, LIFT);
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const mat = new THREE.LineBasicMaterial({ userData: { progOwner: 'town / premises editor / outline' }, color: colour, transparent: true, opacity: sel ? 1 : 0.8, depthTest: false });
    const line = new THREE.Line(geo, mat);
    line.renderOrder = 8; line.name = layer + ':' + entry.id; line.userData.premId = entry.id; line.userData.wb = xzBox(arr);
    return line;
  }
  // G1656 THE SOUND'S MARKS, ground-following lines like every outline: a POINT gets a pin (a 7 m post), a ring where it is
  // at full and a faint ring at its reach; an AREA a faint line its reach away (the outline itself is lineFor's). The reach
  // is the ambience's (AMBIENCE_MODEL.reachOf: how far that bed carries), 120 m where the sound is not loaded.
  const SOUND_MARKS = [':pin', ':core', ':reach'];
  function soundMarks(e) {
    for (const k of SOUND_MARKS) { const L = LINES.get(e.id + k); if (L) { G.outlines.remove(L.line); L.line.geometry.dispose(); L.line.material.dispose(); LINES.delete(e.id + k); } }
    const M = window.AMBIENCE_MODEL, reach = M && M.reachOf ? M.reachOf(e.key) : 120, F = O.frame;
    const col = SOUND_COL[e.on === false ? 'off' : 'on'], sel = e.id === selectedId;
    const add = (key, arr, op) => {
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
      const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ userData: { progOwner: 'town / premises editor / sound marks' }, color: col, transparent: true, opacity: sel ? Math.min(1, op + 0.25) : op, depthTest: false }));
      line.renderOrder = 8; line.name = 'sounds:' + e.id + key; line.userData.premId = e.id;
      G.outlines.add(line); LINES.set(e.id + key, { line, layer: 'sounds', entry: e, mark: true });
    };
    const ring = r => { const out = []; for (let i = 0; i <= 64; i++) { const a = i / 64 * Math.PI * 2; out.push([+e.x + r * Math.cos(a), +e.z + r * Math.sin(a)]); } return out.map(q => F.toWorld(q[0], q[1])); };
    if (Array.isArray(e.poly) && e.poly.length >= 3) {
      // the area's reach: each corner pushed out along its bisector (a mitre, held to 2 x the reach at a sharp corner)
      const P = e.poly, n = P.length, sgn = PG.polyArea(P) >= 0 ? 1 : -1, out = [];
      for (let i = 0; i < n; i++) {
        const a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n];
        const n1 = norm2(b[1] - a[1], -(b[0] - a[0])), n2 = norm2(c[1] - b[1], -(c[0] - b[0]));
        let mx = n1[0] + n2[0], mz = n1[1] + n2[1]; const ml = Math.hypot(mx, mz) || 1; mx /= ml; mz /= ml;
        const k = Math.min(2, 1 / Math.max(0.2, mx * n1[0] + mz * n1[1]));
        out.push(F.toWorld(b[0] + sgn * mx * reach * k, b[1] + sgn * mz * reach * k));
      }
      add(':reach', groundLoop(out, true, LIFT), 0.35);
      return;
    }
    if (!isFinite(+e.x) || !isFinite(+e.z)) return;
    const w = F.toWorld(+e.x, +e.z), h = heightAt(w[0], w[1]);
    add(':pin', new Float32Array([w[0], h, w[1], w[0], h + 7, w[1]]), 0.95);
    add(':core', groundLoop(ring(Math.max(6, 0.2 * reach)), true, LIFT), 0.85);
    add(':reach', groundLoop(ring(reach), true, LIFT), 0.35);
  }
  const norm2 = (x, z) => { const l = Math.hypot(x, z) || 1; return [x / l, z / l]; };
  // a sound edit redraws the SOUNDS' lines alone (every other outline - Jolene's 70-odd roads and zones, each a ground
  // loop sampled every 2 m - is the same; buildOutlines redraws them all)
  function soundOutlines() {
    for (const [k, L] of Array.from(LINES)) if (L.layer === 'sounds') { G.outlines.remove(L.line); L.line.geometry.dispose(); L.line.material.dispose(); LINES.delete(k); }
    for (const e of rec.layers.sounds || []) {
      soundMarks(e);
      const line = lineFor('sounds', e, SOUND_COL[e.on === false ? 'off' : 'on'], e.id === selectedId);
      if (!line) continue;
      G.outlines.add(line); LINES.set(e.id, { line, layer: 'sounds', entry: e });
      if (e.id === selectedId) { const l2 = lineFor('sounds', e, 0xffffff, true); l2.material.opacity = 0.9; l2.position.y = 0.06; G.outlines.add(l2); LINES.set(e.id + ':sel', { line: l2, layer: 'sounds', entry: e }); }
    }
  }
  // THE OUTLINES, KEPT (G3084 EDITOR-PERF; the user's rev 26: 77 km of roads, 56 areas - and 414 plots with the town). Every
  // select and every edit's rebuild took every outline down and stood it again: each one re-sampled on the ground every
  // 2 m (40 000 heights for the roads alone) with a material of its own. Now an outline is made again only when its entry
  // changed (its layer and its JSON) or the edit's GROUND box reaches it (the heights under it moved); a select changes
  // the two selections' opacities and the selection's own lines (its white twin, a strip's box / shoulder / clearance);
  // the plots the same way (their polygon, their side, the ground box). A whole rebuild (no box) makes all of them, as
  // before. window.FLYDIY_OUTLINECACHE = false (?outlinecache=0) the old way, the A/B
  const SEL_KEYS = [':sel', ':box', ':shoulder', ':clear'];
  const OUTLINE_LAYERS = ['terrain', 'surface', 'material', 'exclude', 'zones', 'roads', 'ttype', 'areas', 'sounds'];
  const xzBox = a => { let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; for (let i = 0; i + 2 < a.length; i += 3) { const x = a[i], z = a[i + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; } return [x0, z0, x1, z1]; };
  const boxesMeet = (a, b) => !(a[2] < b[0] || b[2] < a[0] || a[3] < b[1] || b[3] < a[1]);   // (a NaN box always meets: made again)
  const outlineCache = () => typeof window === 'undefined' || window.FLYDIY_OUTLINECACHE !== false;
  function lineGone(key) { const L = LINES.get(key); if (!L) return; G.outlines.remove(L.line); L.line.geometry.dispose(); L.line.material.dispose(); LINES.delete(key); }
  // the edit's ground box in the world, padded (its pad, the 2 m the patch adds, the outline's lift and its 2 m sampling)
  function dirtyWorldBox(d) {
    if (!d || !d.bbox || d.ground === false) return null;
    const F = O.frame, b = d.bbox, p = (d.pad || 0) + 6;
    const c = [F.toWorld(b.x0 - p, b.z0 - p), F.toWorld(b.x1 + p, b.z0 - p), F.toWorld(b.x1 + p, b.z1 + p), F.toWorld(b.x0 - p, b.z1 + p)];
    return [Math.min(c[0][0], c[1][0], c[2][0], c[3][0]), Math.min(c[0][1], c[1][1], c[2][1], c[3][1]), Math.max(c[0][0], c[1][0], c[2][0], c[3][0]), Math.max(c[0][1], c[1][1], c[2][1], c[3][1])];
  }
  function buildOutlines(dirty) {
    const t0 = performance.now(), inc = outlineCache() && !!(dirty && dirty.bbox), wb = inc ? dirtyWorldBox(dirty) : null;
    for (const k of Array.from(LINES.keys())) if (!inc || SEL_KEYS.some(q => k.endsWith(q))) lineGone(k);
    const seen = new Set();
    let made = 0;
    for (const layer of OUTLINE_LAYERS) for (const e of rec.layers[layer] || []) {
      const sig = layer + '|' + JSON.stringify(e), L = LINES.get(e.id);
      if (L && !seen.has(e.id) && L.sig === sig && !(wb && boxesMeet(L.line.userData.wb || [NaN], wb))) { L.entry = e; L.line.material.opacity = e.id === selectedId ? 1 : 0.8; seen.add(e.id); continue; }
      lineGone(e.id);
      const col = layer === 'zones' ? (ZONE_COL[e.kind] || LAYER_COL.zones) : layer === 'areas' ? areaCol(e) : layer === 'sounds' ? SOUND_COL[e.on === false ? 'off' : 'on'] : (LAYER_COL[layer] || 0xffffff);
      const line = lineFor(layer, e, col, e.id === selectedId);
      if (!line) continue;
      G.outlines.add(line); LINES.set(e.id, { line, layer, entry: e, sig }); seen.add(e.id); made++;
    }
    for (const k of Array.from(LINES.keys())) if (!seen.has(k)) lineGone(k);   // a feature taken away
    for (const e of rec.layers.sounds || []) soundMarks(e);   // G1656: a point's pin and rings, an area's reach - after the sweep above (made again each time: a handful)
    selLines();
    plotLines(inc, wb);
    stats.outlines = { ms: +(performance.now() - t0).toFixed(1), made, kept: seen.size - made };
  }
  // the selection's own lines: its outline's white twin, a strip's box, shoulder and clearance
  function selLines() {
    for (const k of Array.from(LINES.keys())) if (SEL_KEYS.some(q => k.endsWith(q))) lineGone(k);
    const S = selectedId ? LINES.get(selectedId) : null;
    if (S) { const l2 = lineFor(S.layer, S.entry, 0xffffff, true); if (l2) { l2.material.opacity = 0.9; l2.position.y = 0.06; G.outlines.add(l2); LINES.set(selectedId + ':sel', { line: l2, layer: S.layer, entry: S.entry }); } }
    // THE SELECTED STRIP (v9): its box in white and its SHOULDER - the radius of terraforming, where the
    // grade's bank has come back to the terrain - as a fainter loop around it
    const rSel = selectedId ? O.runways.find(r => r.id === selectedId) : null;
    if (rSel) {
      const F = O.frame;
      const loop = (poly, col, op, lift, what) => { const pts = poly.map(q => F.toWorld(q[0], q[1])); const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(groundLoop(pts, true, LIFT + lift), 3)); const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ userData: { progOwner: 'town / premises editor / runway selection' }, color: col, transparent: true, opacity: op, depthTest: false })); line.renderOrder = 8; line.name = 'runway:' + rSel.id + ':' + what; line.userData.premId = rSel.id; return line; };
      const box = loop(PG.runwayBox(rSel, 0), 0xffffff, 0.9, 0.06, 'box'), sh = loop(PG.runwayBox(rSel, PG.runwayShoulder(rSel)), 0xffb03a, 0.8, 0.04, 'shoulder');
      G.outlines.add(box); LINES.set(rSel.id + ':box', { line: box, layer: 'runways', entry: rSel });
      G.outlines.add(sh); LINES.set(rSel.id + ':shoulder', { line: sh, layer: 'runways', entry: rSel });
      // THE TREES' CLEARANCE (G1385): the strip's own (`clear`) bright, today's generic box faint - what keeps the trees off
      const own = PG.runwayClearOf ? PG.runwayClearOf(rSel) : null;
      if (!(PG.runwayIsWater && PG.runwayIsWater(rSel)) && PG.runwayClearPoly && (own || rSel.treeBox !== false)) {
        const cl = loop(PG.runwayClearPoly(rSel, own || PG.RWY_CLEAR_DEF), 0x7fe06a, own ? 0.9 : 0.35, 0.05, 'clear');
        G.outlines.add(cl); LINES.set(rSel.id + ':clear', { line: cl, layer: 'runways', entry: rSel });
      }
    }
  }
  // THE PLOTS, THE LINKS AND THE SITE ITEMS' FEET (thin, dim, not hittable). A plot's line is kept while its polygon and side
  // are the same and the ground box misses it (G3084); the links (two points each, no ground walk) and the feet (a few
  // dozen small loops) are made again - the feet only while editing (G3005 fix: cleared FIRST, then added; editEnd takes
  // them off), their opacity the selection's (set again on a select)
  const PLL = new Map();
  function plotLines(inc, wb) {
    for (const c of G.plots.children.slice()) if (!c.userData.plotKey) { G.plots.remove(c); c.geometry.dispose(); c.material.dispose(); }
    if (o.editing && o.editing()) for (const it of O.records.items) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(groundLoop(it.foot.map(q => O.frame.toWorld(q[0], q[1])), true, LIFT * 0.8), 3));
      const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ userData: { progOwner: 'town / premises editor / item feet' }, color: 0x4fc7d0, transparent: true, opacity: it.site === selectedId ? 0.95 : 0.5, depthTest: false }));
      line.renderOrder = 8; line.name = 'item:' + it.id; line.userData.site = it.site;
      G.plots.add(line);
    }
    for (const L of O.records.links) if (L.geom && L.geom.from) {
      const a = O.frame.toWorld(L.geom.from[0], L.geom.from[2]), b = O.frame.toWorld(L.geom.to[0], L.geom.to[2]);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([a[0], L.geom.from[1], a[1], b[0], L.geom.to[1], b[1]]), 3));
      const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ userData: { progOwner: 'town / premises editor / link lines' }, color: L.ok ? 0xffd060 : 0xff5a5a, transparent: true, opacity: 0.9, depthTest: false }));
      line.renderOrder = 8; line.name = 'link:' + L.link.id;
      G.plots.add(line);
    }
    const want = new Set(), F = O.frame, n = new Map();
    for (const p of O.records.plots) {
      const k = 'plot:' + p.id + '#' + (n.get(p.id) || 0); n.set(p.id, (n.get(p.id) || 0) + 1); want.add(k);
      const sig = JSON.stringify([p.poly, p.side === 'water']), was = PLL.get(k);
      if (inc && was && was.sig === sig && !(wb && boxesMeet(was.line.userData.wb || [NaN], wb))) continue;
      if (was) { G.plots.remove(was.line); was.line.geometry.dispose(); was.line.material.dispose(); }
      const pts = p.poly.map(q => F.toWorld(q[0], q[1])), arr = groundLoop(pts, true, LIFT * 0.6);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
      const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ userData: { progOwner: 'town / premises editor / plot lines' }, color: p.side === 'water' ? 0x4fc7d0 : 0x8fd0a0, transparent: true, opacity: 0.45, depthTest: false }));
      line.renderOrder = 7; line.name = 'plot:' + p.id; line.userData.plotKey = k; line.userData.wb = xzBox(arr);
      G.plots.add(line); PLL.set(k, { line, sig });
    }
    for (const [k, v] of PLL) if (!want.has(k)) { G.plots.remove(v.line); v.line.geometry.dispose(); v.line.material.dispose(); PLL.delete(k); }
  }

  // ---- the runways: the strip's paint over the composed ground, the pattern overlay ---
  // sitePaintStrip / siteRunway / sitePattern / patternPath come from the core
  // (flight_core.js in the page); with none the strip is a bare quad
  const SITE = o.site || {};
  function buildRunways() {
    // (G2961) which strips' pattern vis stand as they are (the game, editing): same key, the ground box away
    const usePV = !!o.game && !!(o.editing && o.editing()) && PVC.on && (typeof window === 'undefined' || window.FLYDIY_PVCACHE !== false);
    const pvKey = (r, A) => JSON.stringify([r, A ? [A.x, A.z, A.hdg, A.len, A.wid, A.elev, A.surface] : null]);
    const keepPV = new Set();
    if (!usePV || PVC.flush) { PVC.map.clear(); PVC.flush = false; }
    else O.runways.forEach((r, i) => { const c = PVC.map.get(r.id); if (c && c.key === pvKey(r, O.aerodromes[i]) && !(PVC.box && !(PVC.box.x1 < c.bb.x0 || PVC.box.x0 > c.bb.x1 || PVC.box.z1 < c.bb.z0 || PVC.box.z0 > c.bb.z1)) && c.grp.parent === G.runways) keepPV.add(c.grp); });
    PVC.box = null;
    for (const c of G.runways.children.slice()) { if (keepPV.has(c)) continue; G.runways.remove(c); c.traverse(m => { if (m.geometry && !m.userData.sharedGeo) m.geometry.dispose(); if (m.material && m.material.map && m.userData.ownMap) m.material.map.dispose(); if (m.userData.pavMat) disposePav(m); }); }
    O.runways.forEach((r, i) => {
      const A = O.aerodromes[i];
      // the game paints every registry strip itself (render_world's decals); here only the pattern, while editing
      if (o.game) {
        if (o.editing() && SITE.sitePattern && window.PATTERN_VIS) {
          { const c = PVC.map.get(r.id); if (c && keepPV.has(c.grp)) return; }   // (G2961) kept
          try {
            const pat = SITE.sitePattern(A, r.site || null);
            const pv = window.PATTERN_VIS.buildPatternVis(THREE, pat, (x, z) => heightAt(x, z), { patternPath: SITE.patternPath, siteRunway: SITE.siteRunway, aero: A });
            const grp = pv.group || pv; if (pv.setLayers) pv.setLayers({ graph: true, slope: true, targets: true }); grp.name = 'pattern:' + r.id; G.runways.add(grp);
            if (usePV) { const bb = PG.polyBBox(PG.runwayBox(Object.assign({}, PG.RUNWAY_DEF, r), 0)); PVC.map.set(r.id, { key: pvKey(r, A), grp, bb: { x0: bb.x0 - PVC_PAD, z0: bb.z0 - PVC_PAD, x1: bb.x1 + PVC_PAD, z1: bb.z1 + PVC_PAD } }); }   // (G2961)
          } catch (e) { console.warn('premises pattern', r.id, e && e.message); }
        }
        return;
      }
      const R = SITE.siteRunway ? SITE.siteRunway(A) : null;
      const LKp = PG.RUNWAY_LOOKS[r.look];
      if (PAV && R && SITE.sitePaintStrip && LKp && LKp.cls && !PG.runwayIsWater(r)) {
        // THE PAVEMENT STRIP (v1.16): what the game will stand - the same builder, the same recipe
        const RS = PAV.resolve(r, O.rec, LKp);
        const geo = PAV.stripGeometry(THREE, { len: A.len, wid: A.wid, hdg: A.hdg, cx: A.x, cz: A.z, shoulderW: PAV.shoulderFor(RS.band, RS.recipe), cls: RS.cls, seed: pavSeed(r.id), heightAt, lift: 0.07, resU: 6, resV: 3, shoulderK: pavedKeep(r) });
        const keep = stripBoxesNear(A.x - A.len / 2, A.z - A.len / 2, A.x + A.len / 2, A.z + A.len / 2, r);
        const mat = PAV.make(THREE, { lib: pavLib(), cls: RS.cls, wx: RS.wx, marks: RS.marks === 'none' ? { rects: [], segs: [] } : PAV.marksOf(R, SITE.sitePaintStrip), recipe: RS.recipe, band: RS.band, keep, geo });
        const pm = new THREE.Mesh(geo, mat); pm.renderOrder = 2; pm.receiveShadow = true; pm.name = 'runway:' + r.id; pm.userData.premId = r.id; pm.userData.pavMat = true;
        G.runways.add(pm);
        if (SITE.sitePattern && window.PATTERN_VIS) {
          try { const pat = SITE.sitePattern(A, r.site || null); const pv = window.PATTERN_VIS.buildPatternVis(THREE, pat, (x, z) => heightAt(x, z), { patternPath: SITE.patternPath, siteRunway: SITE.siteRunway, aero: A }); const grp = pv.group || pv; if (pv.setLayers) pv.setLayers({ graph: true, slope: true, targets: true }); grp.name = 'pattern:' + r.id; G.runways.add(grp); } catch (e) { console.warn('premises pattern', r.id, e && e.message); }
        }
        return;
      }
      // the strip as a ribbon following the composed ground, 4 m along, 3 across
      const dx = Math.cos(A.hdg), dz = Math.sin(A.hdg), nx = -dz, nz = dx, hl = A.len / 2, hw = A.wid / 2;
      const na = Math.max(2, Math.ceil(A.len / 4)), nc = 2;
      const pos = new Float32Array((na + 1) * (nc + 1) * 3), uv = new Float32Array((na + 1) * (nc + 1) * 2);
      let k = 0, u = 0;
      for (let a = 0; a <= na; a++) for (let c = 0; c <= nc; c++) {
        const t = -hl + A.len * a / na, w = -hw + A.wid * c / nc;
        const x = A.x + dx * t + nx * w, z = A.z + dz * t + nz * w;
        pos[k++] = x; pos[k++] = heightAt(x, z) + 0.04; pos[k++] = z;
        // the paint canvas runs from end1 (u = 0) to end0 (u = 1) in sitePaintStrip's frame
        uv[u++] = 1 - a / na; uv[u++] = c / nc;
      }
      const idx = [];
      for (let a = 0; a < na; a++) for (let c = 0; c < nc; c++) { const v = a * (nc + 1) + c; idx.push(v, v + 1, v + nc + 2, v, v + nc + 2, v + nc + 1); }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
      // THE LOOK (v9): a set of the site's or the lot's under the markings; 'none' and 'grass' the bare
      // ribbon with the markings (the bench's ground carries the grass; the game paints its own)
      const LK = PG.RUNWAY_LOOKS && r.look ? PG.RUNWAY_LOOKS[r.look] : null;
      if (LK && LK.set) {
        const sets = Object.assign({}, (typeof LOT_TEX_SETS !== 'undefined' && LOT_TEX_SETS) || {}, (typeof SITE_TEX_SETS !== 'undefined' && SITE_TEX_SETS) || {});
        const S = sets[LK.set];
        if (S && S.diff) {
          const t = new THREE.Texture(S.diff); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
          const tile = S.tile || 4; t.repeat.set(Math.max(1, Math.round(A.len / tile)), Math.max(1, Math.round(A.wid / tile)));
          if (S.diff.complete && S.diff.naturalWidth) t.needsUpdate = true; else S.diff.addEventListener('load', () => { t.needsUpdate = true; }, { once: true });
          const gm = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ userData: { progOwner: 'town / premises runway / surface look' }, map: t, roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
          gm.receiveShadow = true; gm.renderOrder = 5; gm.name = 'runway:' + r.id + ':look'; gm.userData.premId = r.id; gm.userData.ownMap = true;
          G.runways.add(gm);
        }
      }
      let mat;
      if (R && SITE.sitePaintStrip) {
        const RW = 2048, RH = Math.max(64, Math.round(RW * A.wid / A.len));
        const cv = document.createElement('canvas'); cv.width = RW; cv.height = RH;
        SITE.sitePaintStrip(cv.getContext('2d'), R, RW, RH, true);
        const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
        mat = new THREE.MeshStandardMaterial({ userData: { progOwner: 'town / premises runway / painted markings' }, map: tex, transparent: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      } else mat = new THREE.MeshStandardMaterial({ userData: { progOwner: 'town / premises runway / plain ribbon' }, color: 0x9a9a8c, transparent: true, opacity: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; m.renderOrder = 6; m.name = 'runway:' + r.id; m.userData.premId = r.id; m.userData.ownMap = true;
      G.runways.add(m);
      // the pattern the pilot reads, drawn by the game's own builder when it is here
      if (SITE.sitePattern && window.PATTERN_VIS) {
        try {
          const pat = SITE.sitePattern(A, r.site || null);
          const pv = window.PATTERN_VIS.buildPatternVis(THREE, pat, (x, z) => heightAt(x, z), { patternPath: SITE.patternPath, siteRunway: SITE.siteRunway, aero: A });
          const grp = pv.group || pv;
          if (pv.setLayers) pv.setLayers({ graph: true, slope: true, targets: true });
          grp.name = 'pattern:' + r.id;
          G.runways.add(grp);
        } catch (e) { console.warn('premises pattern', r.id, e && e.message); }
      }
    });
    stats.runways = O.runways.length;
  }

  // ---- THE ANIMALS (2026-09-22) -------------------------------------------------------------
  // Every `animal` object of the record is a HOTSPOT: n of a species within r metres. The herd,
  // the pod or the flock is animal_run.js's; this owns only the hand-off - the hotspots in WORLD
  // coordinates (the premises frame applied) and the host contract that module asks for: the
  // composed ground (never the world's raw terrain - an elk stands on the flattened meadow), the
  // world's water, the eye for the cull, and the aeroplane's own water effects where they exist.
  let ANIM = null;
  function animalCtx() {
    return {
      scene: G.animals, ground: (x, z) => O.terrainAt(x, z),
      waterH: (x, z) => (world.waterH ? world.waterH(x, z) : -Infinity),
      eye: o.eye || null,
      // THE WATER IS THE AEROPLANE'S OWN (the user: "the whales should trigger the water surface
      // effects, just like the planes, wake and splashes, they're there and available"): the H7
      // interaction field, which is only ON while the aircraft is itself near water - which is
      // exactly the close range the ask names.
      stamp: (x, z, r, amp, foam, kind) => (window.WATER && WATER.field && WATER.field.on
        ? WATER.stamp(x, z, r, amp, foam, kind) : false),
      spray: (kind, x, y, z, vx, vy, vz) => { if (typeof window.FLYDIY_SPRAY === 'function') window.FLYDIY_SPRAY(kind, x, y, z, vx, vy, vz); },
      // ...and the animals may ASK for the field, so a landplane low over a pod gets the wake too
      // (app.js's syncWaterFx block reads WATER.field.ask; the ask expires in half a second)
      wantWater: () => { if (window.WATER && WATER.field) WATER.field.ask = performance.now(); },
      lit: () => (LAMPS.smokeK === undefined ? 1 : LAMPS.smokeK),     // the day's haze factor, the chimneys' own
      // world.wind(x, y, z, t) is the world's own sampler (clouds.js reads it the same way)
      wind: () => { if (typeof world.wind !== 'function') return [0, 0]; const w = world.wind(0, 20, 0, 0); return w ? [w[0], w[2]] : [0, 0]; },
    };
  }
  // THE AMBIENT FLOCKS (the user: "flocks of birds ... should probably just go across the map"):
  // not a record's - the world's. They are born outside 1.2 km of the eye, cross and die at 1.6,
  // and they belong here only because the premises runner is the one clock the world already
  // turns. In the EDITOR they are off: a flock crossing the plan view is noise.
  // window.FLYDIY_FLOCKS sets how many (0 turns them off entirely).
  const AMBIENT = () => (typeof window !== 'undefined' && window.FLYDIY_FLOCKS !== undefined
    ? (window.FLYDIY_FLOCKS | 0) : 2);
  function syncAnimals() {
    if (typeof location !== 'undefined' && /[?&]animals=0(?:&|$)/.test(location.search)) { stats.animals = 0; return; }
    const spots = (O.records && O.records.animals) || [];
    const air = window.ANIMALS && window.ANIMALS.list ? (window.ANIMALS.list('air')[0] || null) : null;
    const nAmb = (o.game && air) ? AMBIENT() : 0;
    if (!ANIM && (!(spots.length || nAmb) || !window.ANIMAL_RUN || !window.ANIMALS)) { stats.animals = 0; return; }
    if (!ANIM) { try { ANIM = window.ANIMAL_RUN.make(THREE, animalCtx()); } catch (e) { console.warn('premises animals', e && e.message); return; } }
    const F = O.frame;
    ANIM.sync(spots.map(sp => { const w = F.toWorld(sp.x, sp.z);
      return { id: sp.id, key: sp.key, x: w[0], z: w[1], n: sp.n, r: sp.r, yaw: (sp.yaw || 0) + (F.yaw || 0), dy: sp.dy }; }));
    if (air) ANIM.ambient(nAmb, air.key);
    // the tick's own gate reads this (render_world): a world with only ambient flocks still runs
    stats.animals = ANIM.stats.animals + nAmb;
  }

  // ---- THE TRAM RUNS (G398.3): a cable link's stations tied by their ropes as tubes and two cabins in a
  // jig-back - the village's tram_run on the solved line (its geom is vil.tram's shape: docks, ropes,
  // slots, in the premises frame with absolute heights) - ticked by the host's clock (R.tick). Rebuilt
  // only when the solved line changes; the cabins are the cabin pack's when it is here, else the rope
  // curves alone. The group carries the frame's transform, so the run works in premises coordinates.
  const TRAMS = new Map();
  // G1529 (POTATO-DEEP): THE CABINS' DISTANCE CUT on a lighter build budget (GFX.BUDGETS cabinFar: potato 600 m, laptop 400 m) -
  // the two cabins and their carriages were 136 k of the potato taxi's triangles (the line itself 7 k) and a 4 m cabin at 600 m
  // is ~7 px; past it they are not drawn (the pylons, the ropes and the docks stay, and the cabins' hit volumes are the run's,
  // untouched). 0 (every desktop budget): never cut
  const CABIN_FAR = (typeof window !== 'undefined' && window.GFX && typeof window.GFX.budget === 'function' && window.GFX.budget().cabinFar > 0) ? window.GFX.budget().cabinFar : 0;
  const _cabW = new THREE.Vector3();
  const cabinCut = cabs => { const e = o.eye && o.eye(); if (!e) return;
    for (const c of cabs) { if (!c) continue; c.getWorldPosition(_cabW); c.visible = _cabW.distanceTo(e) <= CABIN_FAR; } };
  const tramKey = L => JSON.stringify([L.geom.docks.map(d => [d.p, d.yaw]), L.geom.ropes.map(r => [r.a, r.b, r.kind, r.line])]);
  function syncTrams() {
    const TR = window.TRAM_RUN, CB = window.CABIN, F = O.frame;
    const want = new Map();
    if (TR) for (const L of O.records.links) if (L.ok && L.geom && L.geom.docks && L.geom.ropes && L.geom.ropes.length >= 2) want.set(L.link.id, L);
    for (const [id, t] of TRAMS) { const L = want.get(id); if (!L || tramKey(L) !== t.key) { G.tram.remove(t.grp); t.grp.traverse(m => { if (m.geometry) m.geometry.dispose(); }); TRAMS.delete(id); } }
    for (const [id, L] of want) {
      if (TRAMS.has(id)) continue;
      const grp = new THREE.Group(); grp.name = 'tram:' + id; grp.position.set(F.anchor.x, 0, F.anchor.z); grp.rotation.y = F.yaw || 0;
      const cabs = [0, 1].map(() => (CB ? { pivot: CB.PIVOT, ropeUp: CB.ROPE_UP } : null));
      let run = null;
      try { run = TR.make(L.geom, cabs, { sag: 0.012, v: +L.link.speed > 0 ? +L.link.speed : 6.0 }); } catch (e) { console.warn('premises tram', id, e && e.message); continue; }   // GTRAM: the link's `speed`, the village's 6 m/s without one
      const ropeMat = new THREE.MeshStandardMaterial({ userData: { progOwner: 'town / trams / rope' }, color: 0x2a2c2e, roughness: 0.6, metalness: 0.7 });
      L.geom.ropes.forEach((rp, k) => {
        const Ln = run.lines[rp.line === undefined ? (k >> 1) : rp.line];
        const rc = TR.ropeCurve(rp.a, rp.b, 0.012, Ln.rope.t0, Ln.rope.t1);
        const pts = []; for (let i = 0; i <= 48; i++) { const q = rc.at(i / 48); pts.push(new THREE.Vector3(q[0], q[1], q[2])); }
        const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 96, rp.kind === 'track' ? 0.055 : 0.035, 6, false);
        const m = new THREE.Mesh(geo, ropeMat); m.castShadow = true; grp.add(m);
      });
      // GTRAM: THE CABINS AT NIGHT - built lit (the panes glow on the finish's night uniform, the lamps' glass too) but without their
      // own PointLights (a count that changes recompiles every lit material); their ceiling lights and markers join the lamp pool
      // as MOVING lamps, re-read off the cabin every frame while they are among the nearest
      const onLights = (lights, c) => { for (const Lc of lights || []) LAMPS.pub.push({ grp: c, p: [Lc.x, Lc.y, Lc.z], col: Lc.col || [1, 0.92, 0.74], k: Lc.k == null ? 1 : Lc.k, range: Lc.range || 8, kind: 'cabin', move: true }); LAMPS.near = null; };
      let cabObjs = null;   // G1529: the cabins, for the budget's distance cut (tick)
      if (CB) { try { const objs = [0, 1].map(i => { const c = CB.build(THREE, { livery: i ? 'admiralty' : 'chatham', lit: 1, points: false, onLights }); grp.add(c); return c; }); run.attach(objs); cabObjs = objs; const SR = typeof window !== 'undefined' ? window.SHADOW_RATE : null; if (SR && SR.track) for (const c of objs) SR.track(c, 'tram'); } catch (e) { console.warn('premises tram cabins', id, e && e.message); } }
      G.tram.add(grp); TRAMS.set(id, { key: tramKey(L), grp, run, cabs: cabObjs });
    }
    stats.trams = TRAMS.size;
  }
  // ---- PROTO TRAFFIC (G432, the user: "possibly generate some proto traffic"): a road whose record says
  // `traffic` (vehicles per km) runs that many everyday vehicles up and down it - each an AUTO prop
  // (propPlace: the LOD ladder rides along), on the right-hand side of its direction of travel at a
  // quarter of the road's width off the centreline, at 35-55 km/h, turning round at the road's ends,
  // keeping its distance from the one ahead. The ground is read every tick (heightAt + the tilt), so a
  // car follows a graded road's own profile. Deterministic from the road's id: the same cars, the same
  // way round, at every boot. Rebuilt when the road's line, width or count changes.
  const TRAFFIC = new Map();       // road id -> { key, cars: [{ grp, key, s, dir, v, v0, K }], pr, w, L }
  // (WS-533, the user 22 Dec: "there is no awareness of other AI traffic") THE GUEST: the player's van (drive_mode.js sets
  // R.trafficGuest(fn), fn() -> { x, z, hx, hz, v, L, W } in the world, or null). On a posed road it is one more vehicle: a car
  // behind it in its lane follows it, a car whose lane it is in (coming at it) stops short of it - never driven through
  let GUEST = null;
  function guestOn(t, F, off) {
    const g = GUEST && GUEST(); if (!g || !t.box) return null;
    const b = t.box; if (g.x < b[0] - 5 || g.x > b[2] + 5 || g.z < b[1] - 5 || g.z > b[3] + 5) return null;
    const L = F.toLocal(g.x, g.z), H = F.toLocal(g.x + g.hx, g.z + g.hz), hx = H[0] - L[0], hz = H[1] - L[1];
    const P = t.pr.pts, S = t.pr.s;
    let bs = 0, bd = Infinity, blat = 0, bdot = 0;
    for (let k = 0; k + 1 < P.length; k++) {
      const a = P[k], q = P[k + 1], dx = q[0] - a[0], dz = q[1] - a[1], l2 = dx * dx + dz * dz || 1e-12;
      const f = Math.max(0, Math.min(1, ((L[0] - a[0]) * dx + (L[1] - a[1]) * dz) / l2)), px = a[0] + dx * f, pz = a[1] + dz * f, d = Math.hypot(L[0] - px, L[1] - pz);
      if (d < bd) { const l = Math.sqrt(l2), tx = dx / l, tz = dz / l; bd = d; bs = S[k] + (S[k + 1] - S[k]) * f; blat = (L[0] - px) * -tz + (L[1] - pz) * tx; bdot = hx * tx + hz * tz; }
    }
    if (bd > t.w / 2 + 2) return null;
    const gdir = bdot >= 0 ? 1 : -1;
    // the lanes it is in (a car of direction d keeps to lat = d * off): within 1.8 m of a lane's line
    const inLane = d => Math.abs(blat - d * off) < 1.8;
    return { s: bs, dir: gdir, v: Math.abs(g.v || 0) * Math.abs(bdot), L: g.L || 4.5, inLane };
  }
  const trafficOf = rd => (rd.traffic > 0 ? rd.traffic : (LIFE ? LIFE.trafficOf(rd) : 0));   // the record's, else the life's (SCENERY LIFE)
  const trafficKey = rd => JSON.stringify([rd.pts, rd.w, trafficOf(rd)]);
  const trafficMenu = () => {
    const HG = window.HOUSE_GEN, VG = window.VILLAGE_GEN, PR = propReg();
    const m = VG && VG.autoMenu ? VG.autoMenu('carpark').concat(HG && HG.AUTO_KEYS ? HG.AUTO_KEYS(['truck', 'bus']) : []) : [];
    return m.filter(k => PR && PR.props[k]);
  };
  function syncTraffic() {
    if (typeof location !== 'undefined' && /[?&]cars=0(?:&|$)/.test(location.search)) { stats.traffic = 0; return; }
    const pp = typeof propPlace === 'function' ? propPlace : null, HG = window.HOUSE_GEN;
    const want = new Map();
    if (pp) for (const rd of O.roads) if (trafficOf(rd) > 0 && rd.pts.length >= 2) want.set(rd.id, rd);
    for (const [id, t] of TRAFFIC) {
      const rd = want.get(id);
      // (G2917) the same road and count on a moved line: the cars ride the new line where they are (no 274 cars made again
      // for a point dragged on an island road); a new count, a width or no traffic: made again
      if (rd && trafficKey(rd) !== t.key && t.n === Math.max(1, Math.round(trafficOf(rd) * PG.polyRoad(rd.pts, rd.w).length / 1000)) && t.w === rd.w) {
        const pr = PG.polyRoad(rd.pts, rd.w), F = O.frame, box = [Infinity, Infinity, -Infinity, -Infinity];
        for (const q of rd.pts) { const w = F.toWorld(q[0], q[1]); box[0] = Math.min(box[0], w[0] - rd.w); box[1] = Math.min(box[1], w[1] - rd.w); box[2] = Math.max(box[2], w[0] + rd.w); box[3] = Math.max(box[3], w[1] + rd.w); }
        for (const c of t.cars) c.s = Math.min(pr.length, c.s * pr.length / (t.L || pr.length));
        Object.assign(t, { key: trafficKey(rd), pr, L: pr.length, box }); moveTraffic(t, 0); continue;
      }
      if (!rd || trafficKey(rd) !== t.key) { for (const c of t.cars) { hitDrop(c.grp); G.traffic.remove(c.grp); } TRAFFIC.delete(id); }
    }
    const menu = trafficMenu();
    for (const [id, rd] of want) {
      if (TRAFFIC.has(id) || !menu.length) continue;
      const pr = PG.polyRoad(rd.pts, rd.w), L = pr.length;
      const n = Math.max(1, Math.round(trafficOf(rd) * L / 1000));
      const rnd = PG.mulberry32(PG.fnv(String(id)) ^ 0x7a4f);
      const cars = [];
      for (let i = 0; i < n; i++) {
        const key = menu[Math.floor(rnd() * menu.length)];
        const K = (HG && HG.YARD_KIT && HG.YARD_KIT[key]) || { L: 4.5, W: 1.8 };
        const dir = i % 2 ? -1 : 1, v0 = (35 + rnd() * 20) / 3.6 * (K.L > 7 ? 0.8 : 1);
        const grp = pp(THREE, key, 0, 0, 0, 0); grp.name = 'traffic:' + id + ':' + i; grp.userData.hitShare = key;   // (G2917: one raster per model)
        G.traffic.add(grp);
        const car = { grp, key, K, s: (i + 0.5) * L / n, dir, v: v0, v0, hit: 0 };
        if (TRAFFIC_HITBOX) hitAdd(grp, 'traffic', 0.5, id => { car.hit = id; });
        cars.push(car);
      }
      // G1192 (METLA-RETURN): the road's box in the world and the farthest its cars can be drawn (props.js propCullDist)
      const F = O.frame, box = [Infinity, Infinity, -Infinity, -Infinity];
      for (const q of rd.pts) { const w = F.toWorld(q[0], q[1]); box[0] = Math.min(box[0], w[0] - rd.w); box[1] = Math.min(box[1], w[1] - rd.w); box[2] = Math.max(box[2], w[0] + rd.w); box[3] = Math.max(box[3], w[1] + rd.w); }
      const reach = 50 + Math.max(0, ...cars.map(c => (typeof propCullDist === 'function' ? propCullDist(c.key) : 0) || Infinity));
      TRAFFIC.set(id, { key: trafficKey(rd), cars, pr, w: rd.w, L, box, reach, n });
      moveTraffic(TRAFFIC.get(id), 0);
    }
    stats.traffic = 0; for (const [, t] of TRAFFIC) stats.traffic += t.cars.length;
    if (PRINT.on && stats.traffic) printRoom('tr', stats.traffic);   // (G3543)
  }
  // G1192 (METLA-RETURN): A ROAD OUT OF SIGHT DRIVES ON, UNPOSED. Every car on every road read the ground (heightAt and
  // the tilt's four reads) every frame, wherever the eye was: with the town on, Metlakatla's streets 9-10 km from HOME
  // walked their cars through raster tiles the cook does not ship, ~76 lazy bakes a second, and the churn pushed the
  // 48 MB tile cache past its cap - the stand's own tiles evicted and read back in bursts (the low pass's 150-180 ms
  // frame, the forest fill's walk). Past `reach` (its cars' own cull distance) of the road's box nothing of it can be
  // drawn: its cars advance along the road (the same law, so they are where they would be), the pose waits until the
  // eye comes within reach. eye null (the build's first placing, a host with no eye): posed, as before
  // (G2917, A0: "one recorder-visible counter") the cars POSED this frame (near the eye) of the cars running: stats.trafficPosed,
  // and the flight log's 'traffic' event when it changes (at most every 10 s) - the user's next log says what the cars cost
  let TRC = { t: -1e9, last: '', posed: -1, all: -1 };
  function trafficCount() {
    let posed = 0, all = 0; for (const [, t] of TRAFFIC) { all += t.cars.length; if (t.shown) for (const c of t.cars) if (!c.far) posed++; }
    stats.trafficPosed = posed; TM.visits += posed;
    if (posed === TRC.posed && all === TRC.all) return;   // (G3416: the count last logged - no string a frame)
    const W = typeof window !== 'undefined' ? window : null, now = typeof performance !== 'undefined' ? performance.now() : 0, k = posed + '/' + all;
    if (W && W.FLIGHT_REC && W.FLIGHT_REC.event && k !== TRC.last && now - TRC.t > 10000) { TRC.t = now; TRC.last = k; TRC.posed = posed; TRC.all = all; W.FLIGHT_REC.event('traffic', null, posed + ' cars posed of ' + all + ' on ' + TRAFFIC.size + ' road' + (TRAFFIC.size === 1 ? '' : 's')); }
  }
  // ---- G3543 VEHICLE PRINTS (the user 25 Oct: "I'm bothered with the vehicles not casting a shadow on the ground ... A
  // simple dark rectangle would suffice, but something, otherwise they float"; A0: all of them - the traffic, the yards' and
  // the lots' cars, the life's parked cars). A soft dark rectangle under each, a hair over the ground in the car's own
  // tilt: ONE InstancedMesh for the cars that stand (re-listed every 15 frames: the ones still in the scene, shown, and
  // within their reach of the eye) and ONE for the traffic (written as each car is posed, nothing for a road out of
  // reach). No shadow-map caster is added: two draws in all, the alpha one 32x32 texture made once. ?carprints=0: none.
  // (PRINT, PRINT_REACH, PRINT_TMP stand by G at the top: placeLots and the yards reach them while the premises are made)
  function printMesh(cap, name) {
    if (!PRINT.geo) {
      const N = 32, d = new Uint8Array(N * N * 4), ss = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const u = (i + 0.5) / N, v = (j + 0.5) / N, a = ss(Math.min(u, 1 - u) / 0.2) * ss(Math.min(v, 1 - v) / 0.2);
        d.fill(Math.round(255 * a), (j * N + i) * 4, (j * N + i) * 4 + 4);
      }
      const tex = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
      PRINT.mat = MATLIB.make(THREE, 'basic', { color: 0x000000, alphaMap: tex, transparent: true, opacity: 0.75, depthWrite: false,   // (the user 26 Oct: "you can make the shadows darker")  // pre-ok: the car prints' black (0 x P = 0)
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }, 'town / car prints / ground shadow');
      PRINT.mat.name = 'premises:carprint';
      // HOW HIGH (the user 26 Oct: "undo your lifts now, to the minimum where it remains visible"): a car stands on heightAt,
      // the drawn ground over it - the roads' ribbons 0.07 up between their 3 m samples, the paved lots 0.08, the patch and the
      // fine tiles - so each print rides the least lift that keeps its core over every drawn layer under it, by the cars'
      // class: tools/prints_probe.js drops a print at every lane spot and lot cell of Jolene against ground_drawn's drawnAt
      PRINT.geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, PRINT_LIFT.st, 0);
      PRINT.geoTr = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, PRINT_LIFT.tr, 0);
    }
    const m = new THREE.InstancedMesh(name === 'premises:carprints:traffic' ? PRINT.geoTr : PRINT.geo, PRINT.mat, Math.max(16, cap));
    m.name = name; m.count = 0; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false;
    m.renderOrder = 6.5;   // after the roads' and the runways' see-through skins (2..6), before the editor's lines (7, 8)
    m.matrixAutoUpdate = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    root.add(m);
    return m;
  }
  // a mesh with room for n (grown x2, the old one given back; the geometry and material are shared)
  function printRoom(which, n) {
    const m = PRINT[which];
    if (m && m.instanceMatrix.count >= n) return m;
    if (m) { root.remove(m); m.dispose(); }
    return (PRINT[which] = printMesh(Math.max(n, m ? m.instanceMatrix.count * 2 : 64), which === 'st' ? 'premises:carprints' : 'premises:carprints:traffic'));
  }
  // the drawn prints only go up (n matrices, never the mesh's whole room: FRAMECOST bytes.bufferSubData); none drawn, nothing sent
  function printUpload(m, n) {
    m.count = n;
    if (!n) return;
    const a = m.instanceMatrix; a.clearUpdateRanges(); a.addUpdateRange(0, n * 16); a.needsUpdate = true;
  }
  // the print's size from the car's: past its body by ~0.5 m a side, the soft edge outside it (+0.5/+0.6 hid it all under the
  // body seen from above: only the faded rim showed, the bench's stills 26 Oct)
  function printScale(W, L) { return PRINT_TMP.s.makeScale((W || 1.8) + 1.0, 1, (L || 4.5) + 1.2); }
  // a yard's or a lot's car (placeDress): its prop stands, frozen with the yard; the print follows it while it is in the scene
  function printAdd(ob, key) {
    if (!PRINT.on || !ob) return;
    const HG = window.HOUSE_GEN, K = (HG && HG.YARD_KIT && HG.YARD_KIT[key]) || null;
    const PR = K ? null : propReg(), P = PR && PR.props[key], dm = P && P.dim;
    const W = K ? K.W : (dm ? dm[0] : 1.8), L = K ? K.L : (dm ? dm[2] : 4.5);
    PRINT.cars.push({ ob, W, L, M: null, at: -1, x: 0, z: 0 });
  }
  function printsStatic(eye) {
    const T = PRINT_TMP;
    root.updateWorldMatrix(true, false); T.ri.copy(root.matrixWorld).invert();
    // the life's parked cars: re-listed when its stand moves (their pose made once: the ground under them, its tilt)
    const LC = LIFE && LIFE.cars ? LIFE : null;
    if (LC && LC.carsRev() !== PRINT.life) {
      PRINT.life = LC.carsRev(); PRINT.lifeList = [];
      for (const c of LC.cars()) {
        T.o.position.set(c.x, heightAt(c.x, c.z), c.z); tiltToGround(T.o, heightAt, c.x, c.z, c.yaw); T.o.scale.set(1, 1, 1); T.o.updateMatrix();
        PRINT.lifeList.push({ x: c.x, z: c.z, M: new THREE.Matrix4().multiplyMatrices(T.ri, T.o.matrix).multiply(printScale(c.W, c.L)) });
      }
    }
    const keep = [];
    let n = 0;
    const want = PRINT.cars.length + PRINT.lifeList.length, st = want ? printRoom('st', want) : PRINT.st;
    if (!st) return;
    for (const e of PRINT.cars) {
      let p = e.ob, vis = true;
      while (p && p !== root) { if (!p.visible) vis = false; p = p.parent; }
      if (p !== root) continue;                      // its yard was rebuilt or streamed away: the print goes with it
      keep.push(e);
      if (!vis) continue;
      if (e.at !== PRINT.frame) {                    // (the lots' frame moved: placeLots)
        e.ob.updateWorldMatrix(true, false);
        e.M = (e.M || new THREE.Matrix4()).multiplyMatrices(T.ri, e.ob.matrixWorld).multiply(printScale(e.W, e.L));
        e.x = e.ob.matrixWorld.elements[12]; e.z = e.ob.matrixWorld.elements[14]; e.at = PRINT.frame;
      }
      if (eye && Math.hypot(e.x - eye.x, e.z - eye.z) > PRINT_REACH) continue;
      st.setMatrixAt(n++, e.M);
    }
    PRINT.cars = keep;
    const lr = LC ? Math.min(PRINT_REACH, LC.carReach()) : 0;
    for (const e of PRINT.lifeList) {
      if (eye && Math.hypot(e.x - eye.x, e.z - eye.z) > lr) continue;
      st.setMatrixAt(n++, e.M);
    }
    printUpload(st, n);
    PRINT.n = n;
  }
  // the traffic: tickPost opens the frame's list (printTraffic(-1)), moveTraffic writes each posed car, tickPost closes it
  function printTrafficCar(grp, K) {
    const tr = PRINT.tr; if (!tr || PRINT.trN < 0 || PRINT.trN >= tr.instanceMatrix.count) return;
    grp.updateMatrix();
    tr.setMatrixAt(PRINT.trN++, PRINT_TMP.m.multiplyMatrices(grp.matrix, printScale(K.W, K.L)));
  }
  // THE CARS' DRAW REACH (G3087 HOME-FRAME; A0, 13 Oct: SCENERY-SHIP's rev 27 cost ~+2 ms a frame at HOME). A car's reach
  // was its prop's own cull distance (props.js propCullDist: 730 x its diagonal - ~3.6 km for a car, 1-2 px there), so
  // with the user's island road r1 every car within 3.6 km of the eye was posed each frame (the ground read five times,
  // the tilt, its obstacle moved) and drawn: 32 at HOME, 7 before. TRAFFIC_REACH caps it at 1200 m (a car is 4-5 px
  // there; the census at HOME: -20 draws, the loop -0.3 ms), ?trafficreach=N / R.trafficReach(N), 0 the prop's own (the old)
  const TRAFFIC_REACH = { m: (() => { const q = typeof location !== 'undefined' && /[?&]trafficreach=(\d+)/.exec(location.search || ''); return q ? +q[1] : 1200; })() };
  const tReach = t => (TRAFFIC_REACH.m > 0 ? Math.min(t.reach, TRAFFIC_REACH.m) : t.reach);
  function moveTraffic(t, dt, eye) {
    const F = O.frame, off = PG.laneOff(t.w), b = t.box;   // (WS-531: the lane rule, shared with the van)
    const pose = !eye || !b || Math.hypot(Math.max(b[0] - eye.x, 0, eye.x - b[2]), Math.max(b[1] - eye.z, 0, eye.z - b[3])) <= tReach(t);
    // G1437 (METLA-TAXI): ...AND OUT OF THE FRAME'S WALKS. An unposed car still stood in the scene graph - its LOD ladder
    // re-composed by updateMatrixWorld and its LOD updated by the render's projectObject every frame, for a car that
    // draws nothing there (its last level is empty at the reach). Hidden and its matrices held until the eye comes back
    if (pose !== t.shown) { t.shown = pose; for (const c of t.cars) { c.grp.visible = pose; c.grp.matrixWorldAutoUpdate = pose; if (typeof WALK_SKIP !== 'undefined') WALK_SKIP.hold(c.grp, !pose); } }
    // G3416 (CITY-B): A ROAD OUT OF REACH WAITS. Its cars were advanced every frame (the one-ahead sort, a Map and two arrays a
    // road a frame) for a road nothing of which is drawn. Its time is kept and paid when the eye comes back: each car runs on
    // at its own speed for the time it waited, round the road's ends as it would have (the following law resumes there).
    if (!pose && RING_ON) { t.lag = (t.lag || 0) + dt; return; }
    if (t.lag) { const lag = t.lag; t.lag = 0; trafficCatch(t, lag); }
    // (G2917) THE ONE AHEAD by order, not by a scan of every car for every car: the cars of a direction sorted along the
    // road, each one's next in its direction (the island road's 274 cars were 75 000 pairs a frame); the same gap
    const ahead = new Map();
    for (const dir of [1, -1]) {
      const L = t.cars.filter(c => c.dir === dir).sort((p, q) => p.s - q.s), n = L.length;
      for (let i = 0; i < n; i++) { const d = n > 1 ? L[(i + (dir > 0 ? 1 : n - 1)) % n] : null; if (!d) continue; let g = (d.s - L[i].s) * dir; if (g < 0) g += t.L; ahead.set(L[i], [g, d.v]); }
    }
    const gst = pose ? guestOn(t, F, off) : null;   // (WS-533: the van on this road)
    for (const c of t.cars) {
      // the one ahead in my direction: slow to its speed inside two lengths, else my own
      let gap = Infinity, vAhead = c.v0;
      const ah = ahead.get(c); if (ah) { gap = ah[0]; vAhead = ah[1]; }
      const tgt = gap < c.K.L + 6 ? Math.min(c.v0, vAhead * 0.9) : c.v0;
      c.v += (tgt - c.v) * Math.min(1, dt * 1.5);
      // (WS-533) THE VAN AHEAD of this car in its lane: followed (its speed when going this car's way, a stop when not), and
      // never closer than it can stop for at 3 m/s/s, 2 m short
      if (gst && gst.inLane(c.dir)) {
        const g = (gst.s - c.s) * c.dir - c.K.L / 2 - gst.L / 2;
        if (g > -1 && g < 80) {
          const vg = gst.dir === c.dir ? gst.v : 0;
          if (vg > 0.3 && g < c.K.L + 6) c.v = Math.min(c.v, vg * 0.9);   // (a stopped van: the braking cap below, 2 m short)
          c.v = Math.min(c.v, Math.sqrt(vg * vg + 6 * Math.max(0, g - 2)));
        }
      }
      c.s += c.dir * c.v * dt;
      if (c.s > t.L) { c.s = 2 * t.L - c.s; c.dir = -1; } else if (c.s < 0) { c.s = -c.s; c.dir = 1; }
      if (!pose) continue;
      const a = t.pr.at(c.s), tx = a.tg[0] * c.dir, tz = a.tg[1] * c.dir;
      // (G2917) a car past the draw reach is not posed (its last level is empty there): an island road's far cars cost nothing
      if (eye) { const w0 = F.toWorld(a.p[0], a.p[1]), far = Math.hypot(w0[0] - eye.x, w0[1] - eye.z) > tReach(t); if (far !== !!c.far) { c.far = far; c.grp.visible = !far; c.grp.matrixWorldAutoUpdate = !far; if (typeof WALK_SKIP !== 'undefined') WALK_SKIP.hold(c.grp, far); } if (far) continue; }
      const rx = -tz, rz = tx;                                    // the right-hand side of the direction of travel (x right, z toward the viewer, y up)
      const w = F.toWorld(a.p[0] + rx * off, a.p[1] + rz * off);
      const ry = Math.atan2(tx, tz) + (F.yaw || 0);
      c.hx = Math.sin(ry); c.hz = Math.cos(ry);   // (WS-533: the way it drives, in the world - trafficNear's)
      const gy = heightAt(w[0], w[1]);
      c.grp.position.set(w[0], gy, w[1]);
      tiltToGround(c.grp, heightAt, w[0], w[1], ry);
      printTrafficCar(c.grp, c.K);   // (G3543)
      if (c.hit) { const R = OBS(); if (R) R.move(c.hit, w[0], w[1], ry, gy); }
    }
  }
  // a road's cars on for `lag` s at their own speed: a car's place on the there-and-back is a phase on 2 L
  function trafficCatch(t, lag) {
    const L = t.L, P = 2 * L; if (!(L > 0)) return;
    for (const c of t.cars) {
      c.v = c.v0;
      let p = (c.dir > 0 ? c.s : P - c.s) + c.v0 * lag;
      p = ((p % P) + P) % P;
      if (p <= L) { c.s = p; c.dir = 1; } else { c.s = P - p; c.dir = -1; }
    }
  }
  // G1663 (SND-AMB-2) WHAT MOVES AND WHAT FLOATS, FOR THE SOUND - READ-ONLY and allocation-free (audio/emitters.js asks
  // every frame: hot, so optimised - a reader asked ten times a second runs cold and boxes every double it reads): rows of 6 into `out` (a Float64Array) - [kind, x, y, z, a, b] in the world: kind 1 a tram cabin
  // (a its speed m/s, b 1 running / 0 docked), 2 a traffic car (a its speed, b its length m), 3 a house pier's boat (a 0,
  // b 1) - answering the rows written (at most out.length / 6). Nothing here is written to; the callbacks are made once.
  const SO = { out: null, n: 0, max: 0 };
  const soRow = (k, x, y, z, a, b) => { if (SO.n >= SO.max) return; const o = SO.out, q = SO.n * 6; o[q] = k; o[q + 1] = x; o[q + 2] = y; o[q + 3] = z; o[q + 4] = a; o[q + 5] = b; SO.n++; };
  const soTram = t => { const R = t.run, ob = R && R.objs; if (!ob) return; for (let i = 0; i < 2; i++) { const c = ob[i]; if (c) soRow(1, c.position.x, c.position.y, c.position.z, R.v || 0, R.phase === 'move' ? 1 : 0); } };
  const soRoad = t => { const cs = t.cars; for (let i = 0; i < cs.length; i++) { const c = cs[i], p = c.grp.position; soRow(2, p.x, p.y, p.z, c.v, c.K ? c.K.L : 4.5); } };
  const soHouse = h => {
    const st = h.built && h.built.stats, pr = st && st.pier, bs = pr && pr.boats; if (!bs || !h.grp) return;
    const g = h.grp, cy = Math.cos(g.rotation.y), sy = Math.sin(g.rotation.y);
    for (let i = 0; i < bs.length; i++) { const b = bs[i]; soRow(3, g.position.x + b.x * cy + b.z * sy, g.position.y + (b.y || 0), g.position.z - b.x * sy + b.z * cy, 0, 1); }
  };
  function soundObjects(out) {
    SO.out = out; SO.n = 0; SO.max = Math.floor(out.length / 6);
    TRAMS.forEach(soTram); TRAFFIC.forEach(soRoad); HOUSES.forEach(soHouse);
    SO.out = null;
    return SO.n;
  }
  // the clock: the host's dt in seconds; the cabins and the traffic move
  // A DISTANT HOUSE DRAWS ITS WALLS AND ROOF (PERF 2026-09-23). A house is ~11 bag meshes, each its own finish
  // (no two houses share a material, so nothing batches), and the frame is CPU-bound on the draw count: at 300 m
  // over the field the village's houses were 1 023 draws of the 2 470, every one of them 4-15 px tall. Under
  // DETAIL.px of projected diameter a house hides its SMALLEST opaque bags - smallest by SURFACE AREA, as many as
  // together make DETAIL.area of the house's (a bag gathers one finish from all over the house, so its sphere is
  // the house's: area is the size of what it draws). That is trim, frames, steps, rails, the chimney - ~4 of 11
  // draws, all sub-pixel there; the walls and the roof stay, and so does all that LIGHTS the village or moves in
  // it: glass, the lit panes, emissive, transparent (the smoke), the props.
  const DETAIL = { px: 16, area: 0.08, hyst: 0.1, px2: 60, keep2: 3, keepShare: 0.04, props: true };
  // THE SECOND CUT (G557): under px2 (a 14 m house past ~270 m at 1080p) a house keeps only its keep2 largest plain
  // bags - the walls, the roof - and whatever is glass or lit; the trims, sills, doors and boards go (Metlakatla's
  // 641 houses drew ~2 800 bags over the town). G1398 (HOUSE-LOD; the user: "the main hangar loses its green doors, a
  // distinctive feature"): a HANGAR SHELL's bag (it wears hangar.js's own material, HANGAR_GEN.LIB) holding keepShare
  // of the building's plain surface stays too - its walls (~12 %), its doors (h_door, ~8 %) and its brick stem (~4 %)
  // lost to the floor and the two roof skins, the three largest, cut here and left out of the far version (hlodCell:
  // keep). Houses and every other item are as before (measured: the rule on every building was +25 draws at HOME)
  const areaOf = g => {
    const p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count;
    let a = 0;
    for (let i = 0; i < n; i += 3) {
      const i0 = ix ? ix.getX(i) : i, i1 = ix ? ix.getX(i + 1) : i + 1, i2 = ix ? ix.getX(i + 2) : i + 2;
      const ax = p.getX(i0), ay = p.getY(i0), az = p.getZ(i0);
      const ux = p.getX(i1) - ax, uy = p.getY(i1) - ay, uz = p.getZ(i1) - az, vx = p.getX(i2) - ax, vy = p.getY(i2) - ay, vz = p.getZ(i2) - az;
      a += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
    }
    return a;
  };
  function detailOf(grp) {
    let D = grp.userData.detail;
    if (D) return D;
    const bags = grp.children.filter(c => c.isMesh && !c.userData.sharedGeo && c.geometry);
    let R = 0;
    for (const m of bags) { if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); R = Math.max(R, m.geometry.boundingSphere.radius); }
    const plain = m => { const mt = m.material;
      return !Array.isArray(mt) && mt.type === 'MeshStandardMaterial' && !mt.transparent && (!mt.emissive || mt.emissive.getHex() === 0) && !mt.emissiveMap; };
    const cand = bags.filter(plain).map(m => [m, areaOf(m.geometry)]).sort((a, b) => a[1] - b[1]);
    const total = cand.reduce((t, x) => t + x[1], 0), list = [];
    let acc = 0;
    for (const [m, a] of cand) { if (acc + a > DETAIL.area * total) break; acc += a; list.push(m); }
    const HL = typeof window !== 'undefined' && window.HANGAR_GEN && window.HANGAR_GEN.LIB, shellMat = new Set();
    if (HL) for (const s of Object.keys(HL)) for (const k of Object.keys(HL[s])) shellMat.add(HL[s][k]);
    const isShell = mt => shellMat.has(mt) || !!(mt && mt.userData && mt.userData.hangarShell);   // G3531: a build's own clone of the library's
    const list2 = cand.slice(0, Math.max(0, cand.length - DETAIL.keep2)).filter(x => !(isShell(x[0].material) && x[1] >= DETAIL.keepShare * total)).map(x => x[0]).filter(m => !list.includes(m));
    const big = bags.find(m => m.geometry.boundingSphere.radius === R);
    const c = new THREE.Vector3(); if (big) c.copy(big.geometry.boundingSphere.center).applyMatrix4(big.matrixWorld); else grp.getWorldPosition(c);
    const keep = cand.map(x => x[0]).filter(m => !list.includes(m) && !list2.includes(m));
    D = grp.userData.detail = { list, list2, keep, plain: cand.map(x => x[0]), c, R, on: true, on2: true };
    if (grp.userData.lodEdgeR > 0) D.Re = grp.userData.lodEdgeR;   // WS-190 (A): its lod-0 edge off this radius, not its extent
    return D;
  }
  // THE FAR TOWN (G559, HLOD): past HLOD.near from a 256 m cell's edge, the cell's houses are ONE mesh - each house's
  // kept bags (walls, roof: what the second cut leaves) merged in world space with a vertex colour = the bag's
  // material colour x its map's mean (linear), one shared plain material; their plain bags hide. Glass and lit bags
  // stay the house's own. Built per cell once the cell is live (G592: it waited for the whole queue), rebuilt when its houses change.
  const HLOD = { on: true, bake: true, tarr: true, cell: 256, near: 150, far2: 1200, dirt: 0.35, gain: 0.2, gainItem: 1, sig: '', cells: [], cellMap: new Map(), todo: [], warm: [], warmSlice: !(typeof location !== 'undefined' && /[?&]hlodwarmslice=0(?:&|$)/.test(location.search || '')), warmCut: 0, group: null,
                 lod1: true, outLod: 1, streamLod1: true, fadeW: 40, proj: true, swapPx: 48, detailPx: 9, hMax: 1440 };
  // LOD 1 PAST HLOD.near (G800, C0 of QUEUE-C; ARCH-2026-09-27 §1.2 / §5 interim 1 / §9 rows 2-3). The far town merged
  // each house's lod-0 kept bags (its three largest: 10x the generator's own far mesh). Now every house is ALSO built at
  // lod 1 - the generator's "TWO MESHES, ONE CONSTRUCTION" far mesh, 10 % of the triangles at 15 % of the build, in the
  // same build call under the loading screen (buildHouse), never in the scene - and the far town is merged from it: its
  // opaque bags whole (the windows are panes proud of an unpierced wall), the box rung's extent from its walls and roof.
  // Lod 0 stays near (the house and its TARR bake). The outbuilding is built at lod 1 only (outLod). Dials:
  // WORLD.premises.hlod.{lod1, outLod, near, fadeW} (lod1 / outLod are read at the build: set before the roll-out).
  // THE SWAP IS A DITHERED BAND (G801), the trees' (render_world DITHER_GLSL, A2's fade family): screen-space
  // interleaved-gradient noise against a weight that runs 0 -> 1 across fadeW metres of fragment distance centred on
  // the rung's edge; the rung leaving keeps n < 1 - t, the rung arriving n >= 1 - t - complementary, a pixel draws one
  // rung. The near rung (lod 0: the TARR bake and G566's merges of a house) leaves at `near`, the far town (lod 1)
  // arrives there. The far town's vertices carry their house's centre and radius (aHC), so a house wholly inside the
  // band's near side is dropped in the vertex stage (no fragment work under the lod-0 house at the stand). Visibility is
  // then only a superset (a rung is drawn wherever the band can want it); fadeW 0 is the hard switch of before, per
  // cell with hysteresis. The boxes (G594, past far2 = 1.2 km) keep G559's plain program and their hard switch: a band
  // there was a program more in every pass that draws the town from the stand (the mirror's and the probes' too) for
  // houses a few pixels tall.
  //   ?houselod=0   the lod-0 far town and the lod-0 outbuildings of before (the A/B's "before")
  //   ?houselod=1   the lod-1 far town from 0 m (what the far rung looks like, up close)
  //   ?houselod=N   (N > 1) the near/far edge at N metres
  //   ?lodfade=0    the hard per-cell switch (no band)
  //   ?outlod=0|1   the outbuildings at lod 0 / lod 1, whatever houselod says
  //   ?streamlod1=0 the in-flight stream's builds without their lod 1 (LODS-2026-10 step 1's A/B "before")
  // THE EDGE BY PROJECTED SIZE (G1395, HOUSE-LOD; the user, 3 Oct: "they swap a little too late"): each house leaves
  // lod 0 where its radius (detailOf's R) stands swapPx pixels tall on the screen - edge = R x F / swapPx, F the
  // camera's focal length in drawing-buffer pixels (capped at hMax rows), clamped to LOD_E - so a church swaps far, a
  // shed near, and a narrower view (a zoom, a smaller window) moves every edge with it. The band keeps its share of
  // the edge (fadeW / near: 40 m at 150). HLOD.near is the reference a flag or proj = false falls back to (fixed
  // metres, the G801 behaviour bit for bit). The far town's DETAIL (the trims, the posts, the deck, the panes: what
  // is not wall, roof or chimney) leaves on a second band where R stands detailPx pixels - the shells stay: the far
  // town IS the coarsest rung now, the boxes are only what could not ride the town's shader (G594's, unchanged).
  // At 1080p and the game's 46 deg the median house (R 8.3 m) swaps at ~220 m (was 150) and sheds its detail at
  // ~1.2 km (the boxes' far2).
  //   ?houselod=N   (N > 1: fixed metres, no projection)   ?lodpx=N   the swap at N px of radius
  if (typeof location !== 'undefined' && location.search) {
    const q = /[?&]houselod=([\d.]+)/.exec(location.search);
    if (q) { const v = +q[1]; if (v === 0) { HLOD.lod1 = false; HLOD.outLod = 0; } else if (v === 1) { HLOD.near = -100; HLOD.proj = false; } else if (v > 1) { HLOD.near = v; HLOD.proj = false; } }   // 1: the edge behind the eye
    const qp = /[?&]lodpx=([\d.]+)/.exec(location.search); if (qp && +qp[1] > 0) HLOD.swapPx = +qp[1];
    if (/[?&]lodfade=0/.test(location.search)) HLOD.fadeW = 0;
    const qo = /[?&]outlod=([01])\b/.exec(location.search); if (qo) HLOD.outLod = +qo[1];   // the outbuildings alone (after houselod)
    if (/[?&]streamlod1=0/.test(location.search)) HLOD.streamLod1 = false;   // (LODS-2026-10: the in-flight stream's lod 1, the A/B's "before")
  }
  let IN_STREAM = false;   // a build the in-flight stream makes (stream(): no lod 1 there); declared up here, no TDZ (G570)
  const LOD_U = { uLodA: { value: HLOD.near }, uLodB: { value: HLOD.far2 }, uLodW: { value: HLOD.fadeW }, uLodOn: { value: HLOD.fadeW > 0 ? 1 : 0 }, uLodS: { value: 0 }, uLodSB: { value: 0 } };
  const LOD_DECL = 'uniform float uLodA, uLodB, uLodW, uLodOn, uLodS, uLodSB;\nvarying float vLodR;';
  // G1075: the loading's settle slice has run out of time (app.js worldAtRest's FLYDIY_SLICE): a heavy build waits for
  // the next call. Never in flight (no slice there). (Not above LOD_U: GATE PREMCOOK hashes the lifted HLOD .. LOD_U.)
  const sliceSpent = () => { const S = typeof window !== 'undefined' && window.FLYDIY_SLICE; return !!(S && performance.now() >= S.until); };
  // a house's edges (G1395), GLSL: `p` + r (its radius), a (the lod-0 / lod-1 edge), w (that band's width), b (where the
  // far town's detail leaves; its band a tenth of b wide) from `r`, the vertex's |aHC.w|; uLodS / uLodSB 0 = fixed metres
  const LOD_E = [60, 600];
  // WS-190 (A, the user's cost rule 8 Dec: a pier at full detail only near): `r` may PACK an item's own edge radius with
  // its true extent - edge + 1024 x ceil(extent) (hcR) - so the edge comes off the small radius and the far rung's cull
  // (p + 'E') keeps the whole extent: a long pier never loses its far end. A plain house (r < 1024): E = r, as before
  const lodEdges = (p, r) => 'float ' + p + 'q = abs(' + r + '), ' + p + 'E = floor(' + p + 'q / 1024.0), ' + p + 'r = ' + p + 'q - 1024.0 * ' + p + 'E; ' + p + 'E = ' + p + 'E > 0.5 ? ' + p + 'E : ' + p + 'r; float ' + p + 'a = uLodS > 0.0 ? clamp(' + p + 'r * uLodS, ' + LOD_E[0].toFixed(1) + ', ' + LOD_E[1].toFixed(1) + ') : uLodA, ' +
    p + 'w = max(uLodS > 0.0 ? ' + p + 'a * uLodW / max(uLodA, 1.0) : uLodW, 1e-3), ' + p + 'b = uLodSB > 0.0 ? max(' + p + 'r * uLodSB, ' + p + 'a + ' + p + 'w) : uLodB;';
  // the fragment half: `edges` 'in:A' / 'out:A' (the house's lod-0 / lod-1 edge), 'out:B' (the far town's detail - a
  // vertex whose aHC.w is negative - leaves at b) - where this rung arrives or leaves
  const lodDither = edges => ['if (uLodOn > 0.5) {',
    '  float _ln = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));',
    '  float _ld = length(vViewPosition);',
    '  ' + lodEdges('_l', 'vLodR')]
    .concat(edges.map(e => { const [how, at] = e.split(':');
      if (at === 'B') return '  if (vLodR < 0.0 && _ln >= 1.0 - clamp((_ld - 0.95 * _lb) / (0.1 * _lb), 0.0, 1.0)) discard;';
      const t = 'clamp((_ld - (_la - 0.5 * _lw)) / _lw, 0.0, 1.0)';
      return how === 'in' ? '  if (_ln < 1.0 - ' + t + ') discard;' : '  if (_ln >= 1.0 - ' + t + ') discard;'; }))
    .concat(['}']).join('\n');
  // the vertex half: every banded program carries its house - the near rung its radius (aHR), the far rung its centre
  // and +-radius (aHC) - and the far rung drops, after project_vertex, a house wholly on the band's near side and the
  // detail of a house wholly past its b band (every fragment of either would be discarded: GATE TARR 5i2)
  const LOD_VDECL = LOD_DECL + '\nattribute float aHR;', LOD_VDECL_FAR = LOD_DECL + '\nattribute vec4 aHC;';
  const LOD_VNEAR = 'vLodR = aHR;';
  const LOD_VMID = 'vLodR = aHC.w;\n{ float _hd = distance(cameraPosition, aHC.xyz); ' + lodEdges('_h', 'aHC.w') +
    ' if (uLodOn > 0.5 && (_hd + _hE < _ha - 0.5 * _hw || (aHC.w < 0.0 && _hd - _hE > 1.05 * _hb))) gl_Position = vec4(0.0, 0.0, 2.0, 1.0); }';
  // a house's edge on the CPU (the rungs' visibility, a superset of the shader's): [edge, half band]
  // (r 0: a cell of items alone - their hard switch stays at near)
  const lodEdgeCPU = r => { const S = r > 0 && r < Infinity ? LOD_U.uLodS.value : 0, a = S > 0 ? Math.min(LOD_E[1], Math.max(LOD_E[0], r * S)) : HLOD.near;
    return [a, 0.5 * (S > 0 ? a * HLOD.fadeW / Math.max(HLOD.near, 1) : HLOD.fadeW)]; };
  // the far rungs' material: the plain vertex colour of G559, plus the band ('mid' = the lod-1 town; 'hard' = G559's
  // own, no band: the boxes, the items' far town)
  function lodMat(rung) {
    const k = rung === 'hard' ? 'matHard' : 'mat';
    if (HLOD[k]) return HLOD[k];
    const m = new THREE.MeshStandardMaterial({ userData: { progOwner: 'town / far lod / merged vertex colour' }, vertexColors: true, roughness: 1, metalness: 0 });
    if (rung === 'hard') return (HLOD[k] = m);
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, LOD_U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + LOD_VDECL_FAR)
        .replace('#include <project_vertex>', '#include <project_vertex>\n' + LOD_VMID);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + LOD_DECL)
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + lodDither(['in:A', 'out:B']));
    };
    m.customProgramCacheKey = () => 'hlod:' + rung;
    return (HLOD[k] = m);
  }
  // G2319.2 THE FAR FIFTH IS THE HOUSES' (A0's bug, 12 Oct: "the LODs for the auxiliary hangars in the starting area are
  // black instead of the mesh colour"). G559 took the far town's colour to a fifth (HLOD.gain) measured against the HOUSE
  // shader - its AO, dirt line and weathering darken the near house, the plain merged far mesh has none of them. A plain
  // finish has nothing of the sort near: a hangar shell (tools/_hangar_gen.js wears hangar.js's own HANGAR_LIB steel,
  // kept far since G1398), a shed, a tank - at the houses' fifth its far walls went ~5x darker than its near ones: black.
  // A house-shaded finish (the generator's hook, its paint or its dirt) keeps the fifth; every other takes gainItem.
  // G3531 (HANGARS-LOOK): a hangar shell wears the house's hook now (its dirt line and its bake) and is still a plain far
  // surface - `hangarShell` keeps the item gain
  function farGain(mat) {
    const ud = mat && mat.userData;
    if (ud && ud.hangarShell) return HLOD.gainItem;
    return (ud && (ud.houseShaded || ud.paint || ud.dirt)) ? HLOD.gain : HLOD.gainItem;
  }
  // THE NEAR RUNG'S OTHER BAGS (G801): what G566 merges per distinct material (a site item's finishes, a bag the arrays
  // could not take yet) leaves at the same edge as the TARR bake - a clone of the canonical material with the band after
  // its own hook (its userData shared, as the trees' bandMat does), one program variant per distinct program. A material
  // whose fragment has no view position (a basic one) or no clipping chunk keeps its program and switches per cell.
  function bandOf(cm) {
    if (!cm || cm.isShaderMaterial || typeof cm.clone !== 'function') return cm;
    const B = HLOD.band || (HLOD.band = new Map()); let c = B.get(cm); if (c) return c;
    const h = Object.prototype.hasOwnProperty.call(cm, 'onBeforeCompile') ? cm.onBeforeCompile : (cm._atmoHook || null);
    // (FREEZE D, PERF-LEAD 8 Dec: three's Material.copy deep-copies userData through JSON - a texture in it went through
    // toJSON -> toDataURL, a PNG encode per material, for a copy thrown away on the next line: the clone takes none)
    const ud = cm.userData; cm.userData = {};
    try { c = cm.clone(); } finally { cm.userData = ud; }
    c.userData = ud;
    c.onBeforeCompile = function (sh, r) {
      if (h) h.call(this, sh, r);
      if (sh.fragmentShader.indexOf('vViewPosition') < 0 || sh.fragmentShader.indexOf('#include <clipping_planes_fragment>') < 0 || sh.vertexShader.indexOf('#include <project_vertex>') < 0) return;
      Object.assign(sh.uniforms, LOD_U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + LOD_VDECL)
        .replace('#include <project_vertex>', '#include <project_vertex>\n' + LOD_VNEAR);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + LOD_DECL)
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + lodDither(['out:A']));
    };
    c.customProgramCacheKey = () => cm.customProgramCacheKey() + '|hlod:out';
    B.set(cm, c); return c;
  }
  // the generator's lod 1 of a house, as meshes that never join the scene (the far town's source): its opaque bags in
  // their finish, the town shader's channels kept (G1395: the far town rides house_tarr - the walls' texture and paint,
  // the dirt, the lit panes); `box` marks the walls and roof (the G594 box's extent), `shell` what stays past the
  // detail band: every bag but its generator's LOD_DETAIL roles (LODS-2026-10: a site item's generator - a navaid, a
  // tower, a hangar - is no house; the house's LOD1_SHELL list, walls/roof/stone/logs/floor, took a lighthouse's lantern
  // and left a navaid nothing) - a generator with none keeps its lod 1 whole. Their parent (out.root, never in a scene)
  // takes the house's matrix for the merge.
  // (G830: `b0`, the lod 1 already generated - inline by premises_build.js genHouse, or by the house worker)
  function lod1Bags(HG, P, F, b0) {
    const b = b0 || HG.build(P, 1, F), tmp = new THREE.Group(), out = [];
    tmp.matrixAutoUpdate = false;
    for (const k of (b.BAGS || HG.BAGS)) {
      const bg = b.bags[k], mt = F.MAT[k];
      if (!bg || !mt || !mt.isMeshStandardMaterial || mt.transparent) continue;
      const m = bg.mesh(tmp, mt); if (!m) continue;
      m.name = k; m.userData.box = /^(siding|roof)/.test(k); m.userData.shell = !(HG.LOD_DETAIL && HG.LOD_DETAIL.test(k)); out.push(m);
    }
    out.tris = b.stats ? b.stats.tris : 0; out.root = tmp;
    return out;
  }
  const texMean = new Map(); let texCv = null;
  // HLOD-MEANS (A0 22 Oct; HWCOV): A MAP'S MEAN IS READ, NEVER MEASURED IN A FRAME. It was measured on first touch - the image
  // drawn onto a 4 x 4 canvas and read back (drawImage + getImageData): a synchronous decode and readback, 217-287 ms of a boot
  // settle slice and of the first world frame after the reveal (the strict gate's over100 x4; the boot profile: hlodTick >
  // hlodCell > hlodMerge > meanOf). The shipped maps' means come with the page (src/viewer/tex_means.js, made by
  // tools/tex_means.py: the same 4 x 4 BOX mean of the sRGB bytes, keyed by the file); a map with none (a runtime canvas: the big
  // shed's sign) is measured OFF the frame - the browser resizes it to 4 x 4 on its decode thread (createImageBitmap) and its 16
  // pixels are read when that lands - and merges with the material colour alone until then
  const meanKey = img => { const s = img && img.src ? String(img.src) : ''; const i = s.indexOf('/media/'); return (i >= 0 ? s.slice(i + 1) : s.startsWith('media/') ? s : '').split('?')[0]; };
  const meanMiss = new Set();
  function meanLater(img) {
    if (typeof createImageBitmap !== 'function') return;
    createImageBitmap(img, { resizeWidth: 4, resizeHeight: 4, resizeQuality: 'medium' }).then(bm => {
      try {
        if (!texCv) { texCv = document.createElement('canvas'); texCv.width = texCv.height = 4; }
        const x = texCv.getContext('2d', { willReadFrequently: true }); x.clearRect(0, 0, 4, 4); x.drawImage(bm, 0, 0);
        const d = x.getImageData(0, 0, 4, 4).data; let r = 0, g = 0, b = 0;
        for (let i = 0; i < 64; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
        texMean.set(img, new THREE.Color().setRGB(r / 4080, g / 4080, b / 4080, THREE.SRGBColorSpace));
      } catch (err) {} finally { if (bm && bm.close) bm.close(); }
    }, () => {});
  }
  function meanOf(tex) {
    const img = tex && ((tex.userData && tex.userData.rawImage) || tex.image); if (!img) return null;
    if (texMean.has(img)) return texMean.get(img);
    const M = typeof TEX_MEANS !== 'undefined' ? TEX_MEANS : null, k = meanKey(img), m = M && k ? M[k] : null;
    if (m) { const c = new THREE.Color().setRGB(m[0] / 255, m[1] / 255, m[2] / 255, THREE.SRGBColorSpace); texMean.set(img, c); return c; }   // (the table answers an image still decoding too)
    if (!img.width) return null;   // not in the table and not decoded yet: asked again at the next merge
    // not in the table: a runtime canvas, or a shipped map tools/tex_means.py does not scan - said once, so a new folder shows
    if (k && !meanMiss.has(k)) { meanMiss.add(k); if (typeof console !== 'undefined') console.info('flyDiy: no TEX_MEANS for ' + k + ' (tools/tex_means.py: add its folder) - measured off the frame'); }
    texMean.set(img, null); meanLater(img);
    return null;
  }
  // THE NEAR TOWN, BAKED (G566, the user: "these assets are fixed ... could be joined and baked"): the 7 805 house
  // materials are 1 447 distinct - a house's finishes are clones carrying the same values. Once the queue is empty,
  // each cell's house bags are merged per DISTINCT material (one shared canonical material, the render flags and the
  // attribute set - the AO / lit / window channels ride along) into world-space meshes; the sources hide. Glass, lamps,
  // smoke, the parked aeroplanes and anything transparent stay the house's own. While editing, the houses are whole.
  const uval = v => v && v.isColor ? v.getHexString() : v && v.isVector2 ? v.x + ',' + v.y : v && v.isTexture ? v.uuid : (typeof v === 'number' ? +v.toFixed(4) : v && v.value !== undefined ? uval(v.value) : v && typeof v === 'object' ? Object.keys(v).map(k => k + '=' + uval(v[k])).join(';') : String(v));
  const matSig = m => [m.type, m.map && m.map.uuid, m.normalMap && m.normalMap.uuid, m.roughnessMap && m.roughnessMap.uuid, m.aoMap && m.aoMap.uuid, m.color && m.color.getHexString(), m.roughness, m.metalness, m.side, m.alphaTest, m.vertexColors, m.flatShading, m.customProgramCacheKey ? m.customProgramCacheKey() : '', Object.keys(m.userData || {}).filter(k => !TARR_UD.has(k)).sort().map(k => k + ':' + uval(m.userData[k])).join('|')].join('#');
  const TARR_UD = new Set(['houseU', 'glassU', 'hookHouse', 'hookGlass', 'hookCloud']);   // G574's handles: G566's signature is as it was

  // THE TOWN KIT'S LOOK REVIEW (C3b, G855-G859; ARCH-2026-09-27 §4.5: "the user will judge repetition by eye"). One
  // street drawn twice - its unique houses as the game builds them, and the kit's instances of the same plots
  // (townkit.js: tools/town_kit.js's archetypes on MATLIB's `house` shape, one BatchedMesh a material) - switched live
  // (F7, or the label) under the same camera. NOTHING CHANGES WITHOUT THE FLAG: no town is converted here (C3c's).
  //   ?kitab=1 | <road id>[,<road id>] | village | all   the street(s): 1 = r_village (the village road); `village`
  //                  every village street; `all` every record of the table (Metlakatla's plots too: a perf probe -
  //                  with the town off they stand on Metlakatla's bare ground)
  //   ?kitmode=kit|unique   what shows first (kit)      ?kithost=batch|inst   the host (the measurement's two arms)
  //   ?kitfade=0            the hard LOD switch (no band)
  // Needs the pack built locally: `node tools/town_kit.js --media` (media/townkit/ + src/core/townkit_pack.json, not
  // committed - G850's decision 1). Declared at make's top level, outside the spans GATE TARR and the premises cook lift
  // (GATE TARR: HLOD .. texMean; the cook: HLOD .. LOD_U, its page hash), read only by ticks (no TDZ, G570).
  const KIT = { on: false, sel: null, mode: 'kit', hostMode: 'batch', fade: true, host: null, status: 'off', err: null, rows: null, hide: new Set(), shown: null, frame: 0, label: null, t0: 0 };
  if (typeof location !== 'undefined' && location.search && o.game) {
    const q = /[?&]kitab=([\w,-]+)/.exec(location.search);
    if (q) { KIT.on = true; KIT.sel = q[1] === '1' ? 'r_village' : q[1]; }
    const qh = /[?&]kithost=(inst|batch)\b/.exec(location.search); if (qh) KIT.hostMode = qh[1];
    const qm = /[?&]kitmode=(kit|unique)\b/.exec(location.search); if (qm) KIT.mode = qm[1];
    if (/[?&]kitfade=0\b/.test(location.search)) KIT.fade = false;
  }
  // METLAKATLA ON THE KIT (C3c, G860-G864; ARCH-2026-09-27 §5; the user, 2026-09-29/30: "the kit streets look good").
  // With the town on (?town=1 / the GRAPHICS 'town' row, G590 - still OFF by default), the plots Metlakatla's zones sow
  // whose id and seed are in the kit's instance table (tools/town_kit.js, C3a) are KIT PLOTS: their houses and their
  // outbuildings are the kit's instances (townkit.js, C3b's host - one BatchedMesh a material for the whole town, drawn
  // from the moment the pack is in), and their LOTS are generated as a unique lot is (src/viewer/kit_lot.js: the plan
  // build at lod 1, the house's own bags dropped; the fence, the lot patch, the car and the boat, the props, the pier,
  // its piles and the jetty; the tide the zone's water) - through the house worker (job kind 'kit') or inline.
  // UNCHANGED: every site item (the churches, the cannery, the school, every named building: the landmarks stay unique,
  // worker-built), the village, the mine, the editor's places and their piers, and any Metlakatla plot the table does
  // not know (an edited zone sows new seeds: those build unique). ?townkit=0: the town on its unique houses (the A/B).
  const KT = { want: false, status: 'off', err: null, man: null, pack: null, inst: null, byPlot: null, host: null, O: null, memo: new WeakMap(),
               rowOf: null, plotHouses: null, outOf: null, outOwn: new Set(), lots: 0, outKit: 0, outBuilt: 0, hits: 0, hitTris: 0, rebuilt: 0,
               t0: 0, tableMs: 0, packMs: 0, hostMs: 0, promise: null, island: null };
  if (o.game && typeof window !== 'undefined' && window.FLYDIY_TOWN && window.FLYDIY_TOWN.all && typeof location !== 'undefined' && !/[?&]townkit=0\b/.test(location.search || '')
      && (rec.layers.zones || []).some(z => /^mk_/.test(String(z.id)))) KT.want = true;
  // the stack (G574): made on first use. Its ready signal (a layer the bake asked for is in the stack now) marks the
  // cells that baked without it (cl.tarrShort) for a rebake - one cell a frame, like every bake (G593: it cleared the
  // signature and the WHOLE town rebaked twice in a row at the end of the queue). TARR is declared by LAMPS.
  // HOUSE-BC7 (Perf Lead 16 Dec): the walls' and roofs' colours as BC7 where the card samples it; ?housebc=0: the raw bytes as before
  const houseBc7 = () => { const R = o.renderer && o.renderer();
    return !/[?&]housebc=0(?:&|$)/.test(location.search || '') && !!(R && R.extensions && R.extensions.has && R.extensions.has('EXT_texture_compression_bptc')) && !!THREE.CompressedArrayTexture; };
  function tarr() {
    if (TARR || typeof window === 'undefined' || !window.HOUSE_TARR || !THREE.DataArrayTexture) return TARR;
    TARR = window.HOUSE_TARR.make(THREE, { px: HLOD.px || 512, bc7: houseBc7, onReady: () => { for (const cl of HLOD.cellMap.values()) if (cl.tarrShort) cl.sig = ''; hlodHouses = -1; if (KIT.host) KIT.host.relook(); if (KT.host) KT.host.relook(); },
                                           lod: { U: LOD_U, decl: LOD_DECL, glsl: lodDither(['out:A']), vdecl: LOD_VDECL, vert: LOD_VNEAR,   // G801: the near rung leaves at near
                                                  far: { glsl: lodDither(['in:A', 'out:B']), vdecl: LOD_VDECL_FAR, vert: LOD_VMID } } });   // G1395: the far town arrives there
    TARR.lit.value = LAMPS.kLit === undefined ? 1 : LAMPS.kLit;
    TARR.begin();   // the slot table lives as long as the stack: a cell's rebake re-uses the rows it had (same values, same slot)
    return TARR;
  }
  // THE FAR TOWN PER CELL (G592): a 256 m cell of houses is baked on its own, once the cell is LIVE (nothing queued
  // in or around it) and when its set of houses changed - one cell a frame at most, so the bake never bursts. It was
  // one hlodBuild of every cell, run when the WHOLE build queue was empty, and redone whole for any change.
  function hlodCellDrop(cl) {
    for (const g of cl.houses) { for (const m of g.children) if (m.userData.merged) { m.userData.merged = false; m.visible = true; } if (g.userData.far) { g.userData.far = false; const D = detailOf(g); D.on = true; D.on2 = true; } }
    for (const x of [cl.mesh, cl.box, cl.near, cl.meshH, cl.boxH, cl.nearH, cl.tmid]) if (x) { if (x.parent) x.parent.remove(x); x.traverse(m => { if (m.geometry) m.geometry.dispose(); }); }
    cl.mesh = cl.box = cl.near = cl.meshH = cl.boxH = cl.nearH = cl.tmid = null; cl.casters = []; cl.far = false; cl.far2 = false;
  }
  function hlodDropAll() {
    for (const cl of HLOD.cellMap.values()) hlodCellDrop(cl);
    HLOD.cellMap.clear(); HLOD.cells = []; HLOD.todo = [];
  }
  // the houses by cell, as they stand now (thrifty and posed)
  function hlodScan() {
    const byCell = new Map();
    for (const g of G.houses.children) {
      if (!g.userData.thrift || !g.userData.frozen || g.userData.batch || g.userData.kitAB) continue;   // (C3b: the look review's houses stay whole)
      if (g.userData.cityBound) continue;   // (G3417: a city pack's unique - its far is the pack's shell)
      const D = detailOf(g); if (!D.keep.length) continue;
      const k = Math.floor(D.c.x / HLOD.cell) + ',' + Math.floor(D.c.z / HLOD.cell);
      let L = byCell.get(k); if (!L) byCell.set(k, L = []); L.push(g);
    }
    return byCell;
  }
  // a house takes the band when it has its lod 1 (G801) - since LODS-2026-10 a site item and an outbuilding too; a park,
  // an object (no lod 1: their far version is their lod-0 kept bags) keeps the hard per-cell switch of before
  const banded = g => !!(HLOD.lod1 && g.userData.lod1 && g.userData.lod1.length);
  function hlodCell(key, houses) {
    const cl = { key, sig: houses.map(g => g.id).join(','), houses, x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity, y: 0, far: false, far2: false, mesh: null, box: null, near: null,
                 meshH: null, boxH: null, nearH: null, tmid: null, farTris: 0, casters: [], castOn: true, tarrShort: false, bake: null, rMin: Infinity, rMax: 0 };
    for (const g of houses) { const D = detailOf(g); cl.y += D.c.y / houses.length; cl.x0 = Math.min(cl.x0, D.c.x - D.R); cl.x1 = Math.max(cl.x1, D.c.x + D.R); cl.z0 = Math.min(cl.z0, D.c.z - D.R); cl.z1 = Math.max(cl.z1, D.c.z + D.R);
                              if (banded(g)) { cl.rMin = Math.min(cl.rMin, edgeR(D)); cl.rMax = Math.max(cl.rMax, edgeR(D)); } }   // (G1395: the banded houses' span of edges)
    // G800: a house's lod 1 (its walls and roof make its box) into the banded far town; the rest's lod-0 kept bags (G559)
    // into the hard one
    const bagsB = [], bagsH = [];
    for (const g of houses) {
      const D = detailOf(g);
      if (banded(g)) { g.updateWorldMatrix(true, false); for (const m of g.userData.lod1) if (m.geometry.index) bagsB.push({ m, M: g.matrixWorld, h: g, box: m.userData.box, D }); }   // (its frame now: a site item placed this frame has not been walked yet)
      else for (const m of D.keep) if (m.geometry.index) bagsH.push({ m, M: m.matrixWorld, h: m.parent, box: true, D });
    }
    // G1395: what rides the town's shader goes to the far town on it (hlodFarTarr); the rest - a layer not in the stack
    // yet (rebaked on the stack's signal), no stack - to G559's plain lod-1 far town and its boxes, as before
    const TA = HLOD.bake && HLOD.tarr ? tarr() : null;
    const bagsP = TA && bagsB.length ? hlodFarTarr(cl, TA, bagsB) : bagsB;
    const B = hlodMerge(bagsP, lodMat('mid'), true), H = hlodMerge(bagsH, lodMat('hard'), false);
    if (B) { cl.mesh = B.mesh; cl.box = hlodBoxes(B.HB, lodMat('hard')); cl.farTris += B.tris; }
    if (H) { cl.meshH = H.mesh; cl.boxH = hlodBoxes(H.HB, lodMat('hard')); cl.farTris += H.tris; }
    if (HLOD.bake) hlodBake(cl);
    return cl;
  }
  // the house on a merged geometry (G1395: every banded rung carries it): `list` the source meshes in the merge's vertex
  // order, `of(m)` -> [D (detailOf), sign (-1: detail, leaves at the far band)]; the far rung aHC (centre, +-radius), the
  // near rung aHR (the radius: 4 B a vertex of the lod-0 town); `gpu`: a drawn-only geometry (house_tarr's merge, G1200)
  // gives the array back once uploaded, as its other attributes do
  const hcRelease = function () { this.array = new Float32Array(0); };
  // WS-190 (A): the radius a rung carries - an item's own edge radius (D.Re, smaller than its extent) packed with its
  // extent (lodEdges decodes it); else the extent alone. edgeR: the radius its edge comes off
  const hcR = D => (D.Re > 0 && D.Re < D.R ? D.Re + 1024 * Math.ceil(D.R) : D.R), edgeR = D => (D.Re > 0 && D.Re < D.R ? D.Re : D.R);
  function hcOf(geo, list, of, near, gpu) {
    let nV = 0; for (const m of list) nV += m.geometry.attributes.position.count;
    const k = near ? 1 : 4, HC = new Float32Array(nV * k); let vo = 0;
    for (const m of list) {
      const n = m.geometry.attributes.position.count, [D, sg] = of(m);
      if (near) HC.fill(sg * hcR(D), vo, vo + n);
      else for (let i = 0; i < n; i++) { const o4 = (vo + i) * 4; HC[o4] = D.c.x; HC[o4 + 1] = D.c.y; HC[o4 + 2] = D.c.z; HC[o4 + 3] = sg * hcR(D); }
      vo += n;
    }
    const a = new THREE.BufferAttribute(HC, k);
    if (gpu && typeof GPU_ONLY_GEO === 'function' && !/[?&]gpuonly=0(?:&|$)/.test((typeof location !== 'undefined' && location.search) || '')) a.onUpload(hcRelease);
    geo.setAttribute(near ? 'aHR' : 'aHC', a);
  }
  // THE FAR TOWN ON THE TOWN'S SHADER (G1395, HOUSE-LOD; the user, 3 Oct: "the low LODs of the buildings are really too
  // low"): a banded house's lod-1 bags merged by house_tarr exactly as the near town's lod 0 is - the same finish, so
  // the walls keep their paint, boards and dirt, the roof its sheet, the panes their glass and their lamps at night -
  // on the town material's far variant (arriving at the house's edge; its detail leaving at its b band, the shells
  // staying: no box). Returns the bags it could not take (G559's plain far town takes them).
  function hlodFarTarr(cl, TA, bags) {
    const groups = new Map(), left = [], litBase = u => (LAMPS.glass.has(u) ? LAMPS.glass.get(u) : u.value), framed = new Set();
    for (const b of bags) {
      const c = TA.classify(b.m); if (!c) { left.push(b); continue; }
      // the merge reads each bag's matrixWorld as it stands: the root takes the house's frame and walks its bags, once a house
      const root = b.m.parent; if (root && !framed.has(root)) { framed.add(root); root.matrixAutoUpdate = false; root.matrix.copy(b.M); root.updateMatrixWorld(true); }
      let G = groups.get(c.key); if (!G) groups.set(c.key, G = { c, dith: b.m.material.dithering, list: [], of: new Map() });
      G.list.push(b.m); G.of.set(b.m, b);
    }
    const grp = new THREE.Group(); grp.name = 'houses:far'; grp.userData.batch = true;
    for (const G of groups.values()) {
      const r = TA.merge(G.list, G.c.kind, litBase), mat = r.geo && TA.material(G.c.kind, G.c.side, G.dith, false, true);
      const used = new Set(r.used);
      for (const m of G.list) if (!used.has(m)) { left.push(G.of.get(m)); cl.tarrShort = true; }
      if (!r.geo) continue;
      if (!mat) { r.geo.dispose(); for (const m of r.used) left.push(G.of.get(m)); continue; }
      hcOf(r.geo, r.used, m => { const b = G.of.get(m); return [b.D, b.m.userData.shell ? 1 : -1]; }, false, true);
      const mesh = new THREE.Mesh(r.geo, mat); mesh.castShadow = false; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.userData.batch = true; mesh.name = 'houses:far';
      grp.add(mesh); cl.farTris += r.geo.index.count / 3;
    }
    if (grp.children.length) { grp.visible = false; cl.tmid = grp; HLOD.group.add(grp); HLOD.warm.push(grp); }
    return left;
  }
  // bags -> one world-space mesh (vertex colour = the bag's material colour x its map's mean), and each house's box
  // (HB); `hc`: each vertex carries its house's centre and radius (aHC, the banded far town's vertex cull)
  function hlodMerge(bags, mat, hc) {
    if (!bags.length) return null;
    const col = new THREE.Color(), paintC = new THREE.Color(), nm = new THREE.Matrix3();
    {
      let nV = 0, nI = 0; for (const { m } of bags) { nV += m.geometry.attributes.position.count; nI += m.geometry.index.count; }
      const P = new Float32Array(nV * 3), N = new Float32Array(nV * 3), C = new Float32Array(nV * 3), I = new Uint32Array(nI), HC = hc ? new Float32Array(nV * 4) : null;
      // THE COARSEST RUNG (G594, screens 150029/150123: the far town was flickering coloured pixels): past HLOD.far2 a
      // house is a BOX - its kept bags' extent in its own frame, the walls the mean colour of what faces sideways,
      // the top the mean of what faces up, the top at 85 % of the ridge. Ten triangles a house, no sub-pixel trims.
      const HB = new Map();   // house -> { b: Box3 (house frame), wall: [r, g, b, n], roof: [r, g, b, n] }
      const inv = new THREE.Matrix4(), rel = new THREE.Matrix4(), bx = new THREE.Box3();
      let vo = 0, io = 0;
      for (const { m, M, h, box, D } of bags) {
        const g = m.geometry, A = g.attributes.position.array, AN = g.attributes.normal ? g.attributes.normal.array : null, n = g.attributes.position.count;
        const vc = m.material.vertexColors && g.attributes.color ? g.attributes.color : null;
        col.copy(m.material.color || col.setRGB(1, 1, 1)); const mm = meanOf(m.material.map);
        const pt = m.material.userData && m.material.userData.paint;   // the house's paint is a uniform (uPaintCol) over a pale map
        if (pt && pt.uPaintMode && pt.uPaintMode.value > 0 && pt.uPaintCol) { col.multiply(paintC.set(pt.uPaintCol.value)); if (mm) col.multiplyScalar(Math.min(1.2, (mm.r + mm.g + mm.b) / 1.5)); }
        else if (mm) col.multiply(mm);
        // the house shader weathers and dirties what the map says (uDirtOwn, the AO): measured against the drawn town
        // from 150 m (side by side, the far town on and off), the far colour is the mean pulled a third toward the house's
        // own dirt and taken to a fifth: the plain merged surface has no AO, no dirt line, no weathering to darken it
        const dt = m.material.userData && m.material.userData.dirt;
        if (dt && dt.uDirtOwn) col.lerp(paintC.set(dt.uDirtOwn.value), HLOD.dirt);
        col.multiplyScalar(farGain(m.material));   // G2319.2: the houses' fifth for a house finish only
        const e = M.elements; nm.getNormalMatrix(M); const q = nm.elements;
        let up = 0, side = 0;
        for (let i = 0; i < n; i++) {
          const x = A[i * 3], y = A[i * 3 + 1], z = A[i * 3 + 2], o3 = (vo + i) * 3;
          P[o3] = e[0] * x + e[4] * y + e[8] * z + e[12]; P[o3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; P[o3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
          if (AN) { const a = AN[i * 3], b = AN[i * 3 + 1], c = AN[i * 3 + 2]; const X = q[0] * a + q[3] * b + q[6] * c, Y = q[1] * a + q[4] * b + q[7] * c, Z = q[2] * a + q[5] * b + q[8] * c, l = Math.hypot(X, Y, Z) || 1; N[o3] = X / l; N[o3 + 1] = Y / l; N[o3 + 2] = Z / l; if (Y / l > 0.45) up++; else side++; } else N[o3 + 1] = 1;
          const f = vc ? [vc.getX(i), vc.getY(i), vc.getZ(i)] : null;
          C[o3] = col.r * (f ? f[0] : 1); C[o3 + 1] = col.g * (f ? f[1] : 1); C[o3 + 2] = col.b * (f ? f[2] : 1);
          if (HC) { const o4 = (vo + i) * 4; HC[o4] = D.c.x; HC[o4 + 1] = D.c.y; HC[o4 + 2] = D.c.z; HC[o4 + 3] = hcR(D); }
        }
        const ix = g.index.array; for (let i = 0; i < g.index.count; i++) I[io + i] = ix[i] + vo;
        vo += n; io += g.index.count;
        // the box: the bag's extent in its house's frame, its colour to the walls or the roof by where its vertices face
        if (!h || !box) continue;
        let hb = HB.get(h); if (!hb) HB.set(h, hb = { b: new THREE.Box3(), wall: [0, 0, 0, 0], roof: [0, 0, 0, 0] });
        if (!g.boundingBox) g.computeBoundingBox();
        inv.copy(h.matrixWorld).invert(); rel.multiplyMatrices(inv, M);
        hb.b.union(bx.copy(g.boundingBox).applyMatrix4(rel));
        hb.wall[0] += col.r * side; hb.wall[1] += col.g * side; hb.wall[2] += col.b * side; hb.wall[3] += side;
        hb.roof[0] += col.r * up; hb.roof[1] += col.g * up; hb.roof[2] += col.b * up; hb.roof[3] += up;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3)); geo.setAttribute('color', new THREE.BufferAttribute(C, 3));
      if (HC) geo.setAttribute('aHC', new THREE.BufferAttribute(HC, 4));
      geo.setIndex(new THREE.BufferAttribute(I, 1)); geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = false; mesh.receiveShadow = true; mesh.visible = false; mesh.matrixAutoUpdate = false; mesh.userData.batch = true; mesh.name = 'houses:far';
      HLOD.group.add(mesh);
      return { mesh, HB, tris: nI / 3 };
    }
  }
  // five faces a house (no floor), world space, flat normals, the walls' and the roof's colours
  const BOX_F = [[[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1], [1, 0, 0]], [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0], [-1, 0, 0]],
                 [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1], [0, 0, 1]], [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0], [0, 0, -1]],
                 [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]]];
  function hlodBoxes(HB, mat) {
    const nH = HB.size; if (!nH) return null;
    const P = new Float32Array(nH * 20 * 3), N = new Float32Array(nH * 20 * 3), C = new Float32Array(nH * 20 * 3), I = new Uint32Array(nH * 30);
    const v = new THREE.Vector3(), nrm = new THREE.Vector3(), nmx = new THREE.Matrix3();
    let vi = 0, ii = 0;
    for (const [h, hb] of HB) {
      if (hb.b.isEmpty()) continue;
      const lo = hb.b.min, hi = hb.b.max, top = lo.y + 0.85 * (hi.y - lo.y);
      const wc = hb.wall[3] ? hb.wall.slice(0, 3).map(x => x / hb.wall[3]) : null, rc = hb.roof[3] ? hb.roof.slice(0, 3).map(x => x / hb.roof[3]) : null;
      const Wc = wc || rc || [0.1, 0.1, 0.1], Rc = rc || Wc;
      nmx.getNormalMatrix(h.matrixWorld);
      for (let f = 0; f < 5; f++) {
        const face = BOX_F[f], c = f === 4 ? Rc : Wc, b0 = vi;
        nrm.fromArray(face[4]).applyMatrix3(nmx).normalize();
        for (let k = 0; k < 4; k++) {
          const s = face[k];
          v.set(s[0] ? hi.x : lo.x, s[1] ? top : lo.y, s[2] ? hi.z : lo.z).applyMatrix4(h.matrixWorld);
          P[vi * 3] = v.x; P[vi * 3 + 1] = v.y; P[vi * 3 + 2] = v.z; N[vi * 3] = nrm.x; N[vi * 3 + 1] = nrm.y; N[vi * 3 + 2] = nrm.z;
          C[vi * 3] = c[0]; C[vi * 3 + 1] = c[1]; C[vi * 3 + 2] = c[2]; vi++;
        }
        I[ii++] = b0; I[ii++] = b0 + 1; I[ii++] = b0 + 2; I[ii++] = b0; I[ii++] = b0 + 2; I[ii++] = b0 + 3;
      }
    }
    if (!vi) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(P.slice(0, vi * 3), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N.slice(0, vi * 3), 3)); geo.setAttribute('color', new THREE.BufferAttribute(C.slice(0, vi * 3), 3));
    geo.setIndex(new THREE.BufferAttribute(I.slice(0, ii), 1)); geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = false; mesh.receiveShadow = true; mesh.visible = false; mesh.matrixAutoUpdate = false; mesh.userData.batch = true; mesh.name = 'houses:boxes';
    HLOD.group.add(mesh);
    return mesh;
  }
  function hlodBake(cl) {
    const canon = HLOD.canon || (HLOD.canon = new Map()); let nd = 0, nm = 0, td = 0, tm = 0;
    // THE TOWN ON TEXTURE ARRAYS (G574, house_tarr.js): a bag whose finish can ride the stack goes into one of a
    // cell's few town meshes (plain / glass x side x whether it casts) whatever its material; the rest merge per
    // distinct material as G566 does. Until the stack holds every layer the bake asked for, the bags it could not
    // place go G566's way too, and the stack's ready signal rebakes that cell.
    const TA = HLOD.tarr ? tarr() : null;
    const litBase = u => (LAMPS.glass.has(u) ? LAMPS.glass.get(u) : u.value);
    const buckets = new Map(), tb = new Map();
    for (const g of cl.houses) {
      const cast = new Set(g.userData.casters || []), bd = banded(g) ? '|b' : '';   // G801: a banded house's bags merge apart
      for (const m of g.children) {
        if (!m.isMesh || !m.geometry || !m.geometry.index || Array.isArray(m.material)) continue;
        const mt = m.material, ud = mt.userData || {};
        const c = TA && TA.classify(m);
        if (c) {
          const k = c.key + '|' + m.renderOrder + '|' + m.receiveShadow + '|' + cast.has(m) + bd;
          let b = tb.get(k); if (!b) tb.set(k, b = { c, cast: cast.has(m), band: !!bd, list: [] }); b.list.push(m);
          continue;
        }
        if (mt.transparent || ud.lampKey || ud.lampCol || ud.emis0 || ud.glassShaded || ud.smokeShaded || ud.parked || ud.aeroskin) continue;
        const ga = m.geometry.attributes, an = Object.keys(ga).sort();
        if (an.some(k => ga[k].isInterleavedBufferAttribute)) continue;
        const sg = matSig(mt); let cm = canon.get(sg); if (!cm) canon.set(sg, cm = mt);
        const k = sg + '|' + m.renderOrder + m.castShadow + m.receiveShadow + '|' + an.map(k => k + ga[k].itemSize + ga[k].array.constructor.name + ga[k].normalized).join(',') + bd;
        let b = buckets.get(k); if (!b) buckets.set(k, b = { mat: cm, band: !!bd, list: [] }); b.list.push(m);
      }
    }
    // the near rung: the banded houses' merges (ng, leaving at near) and the rest's (ngH, the hard switch)
    const ng = new THREE.Group(); ng.name = 'houses:near'; ng.userData.batch = true;
    const ngH = new THREE.Group(); ngH.name = 'houses:near'; ngH.userData.batch = true;
    for (const b of tb.values()) {
      const r = TA.merge(b.list, b.c.kind, litBase), m0 = b.list[0], mat = r.geo && TA.material(b.c.kind, b.c.side, m0.material.dithering, !b.band);
      const usedS = new Set(r.used), left = b.list.filter(m => !usedS.has(m));
      if (left.length) cl.tarrShort = true;
      if (r.geo && mat) {
        if (b.band) hcOf(r.geo, r.used, m => [detailOf(m.parent), 1], true, true);   // G1395: the house's radius sets its edge
        const mesh = new THREE.Mesh(r.geo, mat);
        mesh.castShadow = b.cast; mesh.receiveShadow = m0.receiveShadow; mesh.renderOrder = m0.renderOrder; mesh.matrixAutoUpdate = false; mesh.userData.batch = true; mesh.name = 'houses:town';
        if (b.cast) { cl.casters.push(mesh); mesh.userData.mayCast = true; }   // (APPROACH: switched by distance - its depth program linked ahead)
        (b.band ? ng : ngH).add(mesh); td++;
        for (const m of r.used) { m.userData.merged = true; m.visible = false; tm++; }
      } else if (r.geo) r.geo.dispose();
      // not (yet) on the stack: G566's way, the glass as the house's own
      for (const m of (r.geo && mat) ? left : b.list) {
        const mt = m.material; if (mt.userData.glassShaded) continue;
        const ga = m.geometry.attributes, an = Object.keys(ga).sort();
        const sg = matSig(mt); let cm = canon.get(sg); if (!cm) canon.set(sg, cm = mt);
        const k = sg + '|' + m.renderOrder + m.castShadow + m.receiveShadow + '|' + an.map(k => k + ga[k].itemSize + ga[k].array.constructor.name + ga[k].normalized).join(',') + (b.band ? '|b' : '');
        let bb = buckets.get(k); if (!bb) buckets.set(k, bb = { mat: cm, band: b.band, list: [] }); bb.list.push(m);
      }
    }
    for (const b of buckets.values()) {
      const m0 = b.list[0], geo = mergeInto(b.list), mesh = new THREE.Mesh(geo, b.band ? bandOf(b.mat) : b.mat);
      if (b.band) hcOf(geo, b.list, m => [detailOf(m.parent), 1], true, false);
      mesh.castShadow = m0.castShadow; mesh.receiveShadow = m0.receiveShadow; mesh.renderOrder = m0.renderOrder; mesh.matrixAutoUpdate = false; mesh.userData.batch = true;
      (b.band ? ng : ngH).add(mesh); nd++;
      for (const m of b.list) { m.userData.merged = true; m.visible = false; nm++; }
    }
    if (TA && (tb.size || cl.tmid) && !TA.end()) cl.tarrShort = true;   // (G1395: the far town's slots too)
    cl.castOn = true;
    if (ng.children.length) { cl.near = ng; HLOD.group.add(ng); HLOD.warm.push(ng); }     // its programs linked off the frame (hlodWarm)
    if (ngH.children.length) { cl.nearH = ngH; HLOD.group.add(ngH); HLOD.warm.push(ngH); }
    cl.bake = { nd, nm, td, tm };
  }
  // THE BAKE'S PROGRAMS OFF THE FRAME (G593): a town material's first variant, or a canonical finish no house had
  // drawn with, linked synchronously on the first frame that drew the cell. compileAsync (KHR_parallel_shader_compile)
  // links them in the background; three reuses the program on the draw.
  // TOWN-FOLD 1 (HLOD-RT, 24 Dec, the HP world-up plan's line 2): KEYED FOR THE TARGET THE FRAME DRAWS INTO. hlodWarm runs in
  // the tick, between frames, where the bound target is the canvas: three keyed every program for the canvas's tone map and
  // colour space (TONE=Cineon OUT=sRGB) while the world draws into the resolve's linear target (OUT=linear) - each program
  // linked twice, the canvas one never drawn (1060 Retro census, brutus-1: 21 town/shed programs compiled 'canvas' in the
  // ring and settle, useT null; ~1.5 s a link on the HP's HD 620). o.target() is app.js's worldCompile target (aa.target(),
  // null where the canvas IS the target); undefined = no opinion, the bound one as before. ?hlodrt=0: as before
  function hlodWarm() {
    const R = o.renderer && o.renderer(), cam = o.camera && o.camera();
    if (!HLOD.warm.length || !R || !cam || typeof R.compileAsync !== 'function') { HLOD.warm.length = 0; return; }
    HLOD.warm = HLOD.warm.filter(ng => ng.parent);   // (WS-635 (b): a group held over a call may have been dropped with its cell)
    const T = o.target ? o.target() : undefined, bind = T !== undefined && typeof R.setRenderTarget === 'function', prev = bind ? R.getRenderTarget() : null;
    try {
      if (bind) R.setRenderTarget(T);
      // WS-635 (b) (A0 25 Dec, Perf Lead's HP loading profile: detailTick > hlodTick > hlodWarm, compileAsync's source and
      // compile work done in the call, 0.45 s): UNDER THE LOADING SLICE (FLYDIY_SLICE) A GROUP'S LINK STARTS ONLY WHILE THE
      // SLICE HAS TIME LEFT, like app.js's other heavy builders - a cell's merge that spent the slice no longer has its
      // programs compiled in the same call; what is left waits in HLOD.warm for hlodTick's next call (and owed().hlod counts
      // it). The same groups, the same programs. Flight has no slice: every group at once, as before. ?hlodwarmslice=0: as before
      const SLw = HLOD.warmSlice && typeof window !== 'undefined' && window.FLYDIY_SLICE ? window.FLYDIY_SLICE : null;
      while (HLOD.warm.length) {
        if (SLw && performance.now() >= SLw.until) { HLOD.warmCut++; break; }
        const ng = HLOD.warm.shift();
        try { const p = R.compileAsync(ng, cam, scene); if (p && p.catch) p.catch(() => {}); } catch (e) {}
      }
    } finally { if (bind) R.setRenderTarget(prev); }
  }
  function hlodStats() {
    let nd = 0, nm = 0, td = 0, tm = 0;
    for (const cl of HLOD.cellMap.values()) if (cl.bake) { nd += cl.bake.nd; nm += cl.bake.nm; td += cl.bake.td; tm += cl.bake.tm; }
    stats.bakeDraws = nd; stats.bakeMerged = nm; stats.bakeMats = HLOD.canon ? HLOD.canon.size : 0; stats.hlodCells = HLOD.cellMap.size;
    let ft = 0, l1 = 0; for (const cl of HLOD.cellMap.values()) { ft += cl.farTris || 0; for (const g of cl.houses) if (HLOD.lod1 && g.userData.lod1) l1++; }
    stats.farTris = ft; stats.lod1Houses = l1;   // G800: the far town's triangles, the houses it took at lod 1
    if (TARR) Object.assign(stats, { tarrDraws: td, tarrMerged: tm, tarrSlots: TARR.stats.slots, tarrLayers: TARR.stats.layers + '+' + TARR.stats.nrLayers, tarrMB: TARR.stats.mb });
  }
  let hlodFrame = 0, hlodHouses = -1, hlodFroze = -1;
  function hlodTick(e) {
    if (!HLOD.on || !o.game || (o.editing && o.editing())) {
      if (HLOD.cellMap.size) { hlodDropAll(); HLOD.sig = ''; hlodStats(); }   // whole houses; rebaked on the way back
      return;
    }
    if (!HLOD.group || HLOD.group.parent !== G.houses) { HLOD.group = new THREE.Group(); HLOD.group.name = 'houses:hlod'; HLOD.group.userData.batch = true; G.houses.add(HLOD.group); }
    const sig = HLOD.bake + '|' + HLOD.tarr + '|' + HLOD.lod1;   // a dial flipped (F8 / WORLD.premises.hlod) rebakes every cell
    if (sig !== HLOD.sig) { HLOD.sig = sig; hlodDropAll(); hlodHouses = -1; }
    // the band's edges follow the dials (G801)
    const hw = HLOD.fadeW > 0 ? HLOD.fadeW / 2 : 0;
    LOD_U.uLodA.value = HLOD.near; LOD_U.uLodB.value = HLOD.far2; LOD_U.uLodW.value = HLOD.fadeW; LOD_U.uLodOn.value = hw > 0 ? 1 : 0;
    // G1395: the projection - the focal length in drawing-buffer rows (capped), per metre of a house's radius
    { const cam = o.camera && o.camera(), R = o.renderer && o.renderer(), cv = R && R.domElement;
      let F = 0;
      if (HLOD.proj && HLOD.near > 0 && cam && cam.isPerspectiveCamera) { const h = Math.min(HLOD.hMax, (cv && cv.height > 1) ? cv.height : 1080); F = 0.5 * h / Math.tan(cam.getEffectiveFOV() * Math.PI / 360); }
      LOD_U.uLodS.value = F > 0 ? F / HLOD.swapPx : 0; LOD_U.uLodSB.value = F > 0 ? F / HLOD.detailPx : 0; }
    // the cells whose houses changed - re-read when a house came or went, and every 30 frames: ONE live cell a frame
    // (G3416: when a house came, went or froze - HFROZE, freezeStatic - and every 1 800 frames as a net: the 30-frame scan
    // walked every house of the town and joined every cell's ids, twice a second, wherever the eye was)
    if (HOUSES.size !== hlodHouses || HFROZE.n !== hlodFroze || ++hlodFrame % (RING_ON ? 1800 : 30) === 0) {
      hlodHouses = HOUSES.size; hlodFroze = HFROZE.n;
      const byCell = hlodScan();
      HLOD.todo = [];
      for (const [k, list] of byCell) { const cl = HLOD.cellMap.get(k); if (!cl || cl.sig !== list.map(g => g.id).join(',')) HLOD.todo.push([k, list]); }
      for (const [k, cl] of HLOD.cellMap) if (!byCell.has(k)) { hlodCellDrop(cl); HLOD.cellMap.delete(k); }
      HLOD.cells = [...HLOD.cellMap.values()]; hlodRingSync(e, hw);
    }
    if (HLOD.warm.length && !sliceSpent()) hlodWarm();   // WS-635 (b): the links a spent slice left over, first
    for (let i = 0; i < HLOD.todo.length && !sliceSpent(); i++) {   // (G1075: a cell's merge is a slice's worth)
      const [k, list] = HLOD.todo[i];
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const g of list) { const c = detailOf(g).c; x0 = Math.min(x0, c.x); x1 = Math.max(x1, c.x); z0 = Math.min(z0, c.z); z1 = Math.max(z1, c.z); }
      if (!boxLive(x0 - 60, z0 - 60, x1 + 60, z1 + 60)) continue;   // still streaming there: its houses stay whole
      HLOD.todo.splice(i, 1);
      const old = HLOD.cellMap.get(k); if (old) hlodCellDrop(old);
      HLOD.cellMap.set(k, hlodCell(k, list)); HLOD.cells = [...HLOD.cellMap.values()]; hlodRingSync(e, hw);
      hlodStats(); hlodWarm();
      break;
    }
    // G3416 THE NEAR RING: the cells within their farthest switch of the eye only (a cell leaving is put to its far state)
    if (RING_ON) {
      if (HRC.ring && !hlodReachSame()) hlodRingSync(e, hw, true);
      if (HRC.ring) { HRC.ring.update(e.x, e.z); const L = HRC.ring.list, n = HRC.ring.n; for (let k = 0; k < n; k++) hlodCellTick(L[k], e, hw); TM.visits += n; }
      return;
    }
    for (const cl of HLOD.cells) hlodCellTick(cl, e, hw);
  }
  // one cell's rungs from the eye (G3416: the loop's body, unchanged; the ring's far state is this at a far eye)
  function hlodCellTick(cl, e, hw) {
    {
      if (!cl.mesh && !cl.meshH && !cl.tmid) return;
      const dx = Math.max(cl.x0 - e.x, 0, e.x - cl.x1), dz = Math.max(cl.z0 - e.z, 0, e.z - cl.z1), d = Math.hypot(dx, dz, e.y - cl.y);   // 3D (G563): from 300 m up the houses below are far
      // the houses' own bags (glass, lamps, smoke: what no bake took) and their per-house cuts switch per cell with
      // hysteresis, at the band's far side when there is a band (G801) - the cell's largest house's (G1395). A cell of
      // items alone keeps near (G1398 left the items' switch out: by projected size every item cell within ~600 m of
      // the eye would draw its near merges)
      const [eHi, hHi] = lodEdgeCPU(cl.rMax), [eLo, hLo] = lodEdgeCPU(cl.rMin);
      const far = d > (eHi + (hw > 0 ? hHi : 0)) * (cl.far ? 0.9 : 1.1);
      if (far !== cl.far) hlodSet(cl, far);
      // the coarsest rung (G594): the boxes past far2, a hard switch for every house (G801)
      const far2 = far && !!(cl.box || cl.boxH) && d > HLOD.far2 * (cl.far2 ? 0.9 : 1.1);
      if (far2 !== cl.far2) cl.far2 = far2;
      // the items' rungs (no lod 1): the hard switch of before
      if (cl.nearH && cl.nearH.visible !== !far) cl.nearH.visible = !far;
      if (cl.meshH && cl.meshH.visible !== (far && !(far2 && cl.boxH))) cl.meshH.visible = far && !(far2 && cl.boxH);
      if (cl.boxH && cl.boxH.visible !== far2) cl.boxH.visible = far2;
      // THE RUNGS DRAWN (G801): with a band, each wherever a fragment of the cell can want it (the shader dithers the
      // rest; df the cell's farthest reach, its houses' heights allowed for); without, the hard switch of before
      let vNear = !far, vMid = far && !(far2 && cl.box), vBox = far2, vFar = far;
      if (hw > 0) {
        const df = Math.hypot(Math.max(Math.abs(e.x - cl.x0), Math.abs(e.x - cl.x1)), Math.max(Math.abs(e.z - cl.z0), Math.abs(e.z - cl.z1)), Math.abs(e.y - cl.y) + 40);
        vNear = d < eHi + hHi; vFar = df > eLo - hLo; vMid = vFar && !(far2 && cl.box);   // (the boxes: the hard switch at far2; the town shader's far town has none)
      }
      if (cl.near && cl.near.visible !== vNear) cl.near.visible = vNear;
      if (cl.mesh && cl.mesh.visible !== vMid) cl.mesh.visible = vMid;
      if (cl.tmid && cl.tmid.visible !== vFar) cl.tmid.visible = vFar;
      if (cl.box && cl.box.visible !== vBox) cl.box.visible = vBox;
      // the town meshes that cast (G574): a house's own casters go at HOUSE_CAST_FAR (detailTick), the cell's at its box's
      if (cl.casters && cl.casters.length) { const on = d < HOUSE_CAST_FAR * (cl.castOn ? 1.1 : 0.9); if (on !== cl.castOn) { cl.castOn = on; for (const m of cl.casters) m.castShadow = on; } }
    }
  }
  // the far town's cells in their ring: re-made when the cells change (a bake, a drop) or a dial moved every reach; a cell
  // new to the ring takes its rungs from the eye at once (the ring will not visit it if it is far)
  const HRC = { ring: null, sig: new Float64Array(4) };
  const HFAR_E = { x: 1e7, y: 0, z: 1e7 };
  const hlodReachSame = () => HRC.sig[0] === HLOD.far2 && HRC.sig[1] === HLOD.near && HRC.sig[2] === HLOD.fadeW && HRC.sig[3] === LOD_E[1];   // (numbers: no string a frame)
  function hlodReach(cl) {
    const eMax = Math.max(LOD_E[1], HLOD.near), hMax = 0.5 * (HLOD.fadeW || 0) * Math.max(1, eMax / Math.max(HLOD.near, 1));
    return 1.15 * Math.max(HLOD.far2, HOUSE_CAST_FAR, eMax + hMax) + 0.5 * Math.hypot(cl.x1 - cl.x0, cl.z1 - cl.z0) + 20;
  }
  function hlodRingSync(e, hw, all) {
    if (!RING_ON) return;
    const fresh = !HRC.ring || all;
    if (fresh) HRC.ring = window.TOWN_RING.make({ cell: 256, move: 40, onLeave: cl => hlodCellTick(cl, HFAR_E, HLOD.fadeW > 0 ? HLOD.fadeW / 2 : 0) });
    HRC.sig[0] = HLOD.far2; HRC.sig[1] = HLOD.near; HRC.sig[2] = HLOD.fadeW; HRC.sig[3] = LOD_E[1];
    const live = new Set(HLOD.cells);
    if (!fresh) HRC.ring.all(cl => { if (!live.has(cl)) HRC.ring.remove(cl); });
    for (const cl of HLOD.cells) { if (!fresh && cl.ringed) continue; cl.ringed = true; HRC.ring.add(cl, (cl.x0 + cl.x1) / 2, (cl.z0 + cl.z1) / 2, hlodReach(cl)); hlodCellTick(cl, e || HFAR_E, hw); }
  }
  function hlodSet(cl, far) {
    cl.far = far; cl.far2 = false;   // (the rungs' own visibility: hlodTick, G801)
    for (const g of cl.houses) {
      const D = detailOf(g); g.userData.far = far;
      // every bag goes, glass and lit too (G560): from the airfield, 9 km off, the town's 641 houses still drew
      // ~1 500 window bags a few hundredths of a pixel wide
      for (const m of g.children) if (m.isMesh) m.visible = !far && !m.userData.merged;
      if (!far) { D.on = true; D.on2 = true; }   // the per-house cuts re-decide from full
    }
  }
  // THE MATRIX WALK (G561): three composes and visits every object every frame, frozen or not - ~75 000 premises
  // objects, 21 % of the frame over the airfield. Once the boot is done (the queue empty), a thrifty house whose
  // props have all landed (no propPending) is SETTLED and skipped by the walk; freezeStatic's periodic walk
  // re-poses it with the prototype and walks it again if anything came in. G558's first try skipped during the
  // boot and the renderer's heap ran to 18 GB: not during the boot.
  const SKIP_UMW = function () {};
  let settleAt = 0;
  function settleTick() {
    if (!o.game || (o.editing && o.editing()) || ++settleAt % 30) return;
    // (G3416: the houses not settled yet, not the town - a settled house never comes back here)
    if (HR.ring) { for (const g of HR.unsettled) { if (g.parent !== G.houses || g.userData.skipWalk) { HR.unsettled.delete(g); continue; } settleOne(g); if (g.userData.skipWalk) HR.unsettled.delete(g); } return; }
    for (const g of G.houses.children) settleOne(g);
  }
  function settleOne(g) {
    {
      if (!g.userData.thrift || !g.userData.frozen || g.userData.skipWalk || g.userData.batch) return;
      // per cell (G592): a house settles once nothing is queued round it - it waited for the WHOLE queue
      if (queue.length) { const D = detailOf(g); if (!boxLive(D.c.x - 60, D.c.z - 60, D.c.x + 60, D.c.z + 60)) return; }
      let pending = false, fresh = false;
      g.traverse(x => { if (x.userData && x.userData.propPending) pending = true; if (x.matrixAutoUpdate) fresh = true; });
      if (pending || fresh) return;
      g.updateMatrixWorld = SKIP_UMW; g.userData.skipWalk = true;
    }
  }
  // ---- THE TOWN KIT'S LOOK REVIEW (C3b; the flags and the notes at KIT's declaration) ------------------------------
  const kitBase = () => (typeof FLYDIY_ASSET_BASE !== 'undefined' ? FLYDIY_ASSET_BASE : '');
  function kitLoad() {
    KIT.status = 'loading'; KIT.t0 = performance.now(); kitLabel();
    const gunz = r => { if (!r.ok) throw new Error(r.url + ' ' + r.status); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); };
    fetch(kitBase() + 'src/core/townkit_pack.json')
      .then(r => { if (!r.ok) throw new Error('no src/core/townkit_pack.json: build the pack with `node tools/town_kit.js --media`'); return r.json(); })
      .then(man => { const it = (man.instances || []).find(i => i.id === 'jolene') || (man.instances || [])[0];
        return Promise.all([fetch(kitBase() + man.pack.src).then(gunz), fetch(kitBase() + it.src).then(gunz)]); })
      .then(([pk, it]) => { KIT.pack = window.TOWNKIT.decodePack(pk); KIT.inst = window.TOWNKIT.decodeInstances(it); KIT.status = 'decoded'; KIT.loadMs = Math.round(performance.now() - KIT.t0); })
      .catch(e => { KIT.status = 'error'; KIT.err = String((e && e.message) || e); console.warn('townkit:', KIT.err); kitLabel(); });
  }
  // the street's records: its plots in THIS record (the table was sown from tools/fixtures/island_jolene.json), placed
  // in the world through the premises frame as placeBuilt places a house
  function kitRows() {
    const plots = new Map(O.records.plots.map(p => [p.id, p]));
    const sel = KIT.sel, roads = new Set(String(sel).split(','));
    const want = r => { if (sel === 'all') return true; const p = plots.get(r.plot); if (!p) return false; return sel === 'village' ? !/^mk_/.test(String(p.zone)) : roads.has(p.road); };
    return KIT.inst.rows.filter(want).map(r => { const w = O.frame.toWorld(r.x, r.z); return Object.assign({}, r, { x: w[0], z: w[1], yaw: r.yaw + (O.frame.yaw || 0) }); });
  }
  function kitBuild() {
    const T = tarr(), HG = window.HOUSE_GEN;
    if (!T || !HG || !window.TOWNKIT) { KIT.status = 'error'; KIT.err = 'house_tarr / HOUSE_GEN / TOWNKIT missing'; kitLabel(); return; }
    KIT.rows = kitRows();
    if (!KIT.rows.length) { KIT.status = 'error'; KIT.err = 'no record of the table on ' + KIT.sel; kitLabel(); return; }
    const W1 = KIT.fade ? 120 : 0, W0 = KIT.fade ? (HLOD.fadeW || 40) : 0;
    try { KIT.host = window.TOWNKIT.host(THREE, { pack: KIT.pack, rows: KIT.rows, tarr: T, HG, mode: KIT.hostMode, band: { E0: HLOD.near > 0 ? HLOD.near : 150, W0, E1: HLOD.far2, W1 } }); }
    catch (e) { KIT.status = 'error'; KIT.err = String((e && e.message) || e); console.warn('townkit:', e); kitLabel(); return; }
    root.add(KIT.host.group);
    KIT.status = 'ready'; KIT.readyMs = Math.round(performance.now() - KIT.t0);
    KIT.shown = null; kitApply();
  }
  // the unique side of the A/B: the street's houses (and outbuildings), kept whole (out of the far town's bakes, which
  // would draw them whatever this says) and hidden bag by bag in kit mode - the smoke, the yard, the pier, the people
  // and the lamps' props stay (they stay with the lot in the kit too)
  // (every outbuilding of those plots: the game plans them in streaming order and the kit in plot order - G850 - so
  // which plots have one can differ; the kit's side shows the kit's)
  function kitHides() {
    let found = 0;
    for (const r of KIT.rows) {
      if (r.out) continue;
      const h = HOUSES.get(r.plot); if (!h || !h.grp) continue;
      found++;
      for (const g of [h.grp].concat((h.extra || []).filter(x => x && x.parent === G.houses))) {
        if (KIT.hide.has(g)) continue;
        g.userData.kitAB = true; KIT.hide.add(g); KIT.shown = null;
      }
    }
    KIT.found = found;
  }
  function kitApply() {
    const kit = KIT.mode === 'kit' && KIT.status === 'ready' && !!KIT.host && !KIT.host.waiting;
    const key = kit + '|' + KIT.hide.size;
    if (KIT.shown === key) return;
    KIT.shown = key;
    if (KIT.host) KIT.host.visible = kit;
    for (const g of KIT.hide) {
      g.userData.kitHide = kit;
      for (const m of g.children) if (m.isMesh && !(m.material && m.material.userData && m.material.userData.smokeShaded)) m.visible = !kit && !m.userData.merged;
      if (!kit) { const D = detailOf(g); D.on = true; D.on2 = true; }
    }
    kitLabel();
  }
  function kitSet(mode) { KIT.mode = mode === 'unique' || mode === 'kit' ? mode : (KIT.mode === 'kit' ? 'unique' : 'kit'); KIT.shown = null; kitApply(); return KIT.mode; }
  function kitLabel() {
    if (!KIT.on || typeof document === 'undefined') return;
    if (!KIT.label) {
      const d = KIT.label = document.createElement('div');
      d.id = 'townkitAB';
      d.style.cssText = 'position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:9999;font:600 14px/1.3 system-ui,sans-serif;padding:6px 14px;border-radius:6px;background:rgba(10,12,16,0.78);color:#f3e9c6;cursor:pointer;user-select:none;pointer-events:auto;box-shadow:0 1px 6px rgba(0,0,0,0.4)';
      d.title = 'the town kit look review (C3b): click or F7 to switch';
      d.addEventListener('click', () => kitSet());
      document.body.appendChild(d);
      window.addEventListener('keydown', ev => { if (ev.code === 'F7' && !ev.repeat) { kitSet(); ev.preventDefault(); } });
    }
    const n = KIT.rows ? KIT.rows.length : 0, outs = KIT.rows ? KIT.rows.filter(r => r.out).length : 0;
    const kit = KIT.host && KIT.host.visible;
    const what = KIT.status === 'ready' ? (kit ? 'KIT' : 'UNIQUE') + (KIT.mode === 'kit' && !kit ? ' (the kit\'s finishes still loading)' : '') : KIT.status === 'error' ? 'KIT UNAVAILABLE: ' + KIT.err : 'loading the kit...';
    KIT.label.style.background = kit ? 'rgba(120,40,20,0.85)' : 'rgba(10,12,16,0.78)';
    KIT.label.textContent = 'TOWN KIT A/B · ' + KIT.sel + (n ? ' · ' + (n - outs) + ' houses + ' + outs + ' outbuildings' : '') + ' · showing: ' + what + ' · F7 / click to switch';
  }
  function kitTick(e) {
    if (!KIT.on) return;
    if (KIT.status === 'off') {
      // townkit.js is on the page's lazy list (build.js): fetched only when the review asks
      if (typeof DecompressionStream === 'undefined') { KIT.status = 'error'; KIT.err = 'no DecompressionStream'; kitLabel(); return; }
      if (window.TOWNKIT) { kitLoad(); return; }
      if (!window.FLYDIY_LAZY) { KIT.status = 'error'; KIT.err = 'townkit.js not loaded'; kitLabel(); return; }
      KIT.status = 'script'; kitLabel();
      window.FLYDIY_LAZY('townkit').then(() => { if (window.TOWNKIT) { KIT.status = 'off'; } else { KIT.status = 'error'; KIT.err = 'townkit.js did not load'; kitLabel(); } });
      return;
    }
    if (KIT.status === 'decoded') { kitBuild(); return; }
    if (KIT.status !== 'ready') return;
    // (a far-town cell that held one of these houses gives its bags back when it rebakes without it: re-applied)
    if (++KIT.frame % 60 === 1) { kitHides(); KIT.shown = null; }
    KIT.host.tick(e);
    kitApply();
  }
  // ---- METLAKATLA ON THE KIT (C3c; the notes at KT's declaration) ---------------------------------------------------
  // THE LOAD: the two scripts (build.js MANIFEST.lazy), the manifest, this island's instance table and the pack - begun
  // with the renderer, waited for by the town step (prewarm) before anything of Metlakatla is generated, so which plot is
  // a kit plot is known before the first job leaves for the worker. A load that fails leaves the town unique.
  const ktGunz = r => { if (!r.ok) throw new Error(r.url + ' ' + r.status); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); };
  function ktLoad() {
    if (!KT.want || KT.status !== 'off') return;
    KT.status = 'loading'; KT.t0 = performance.now();
    KT.island = (typeof window !== 'undefined' && window.ISLAND_BOOT && window.ISLAND_BOOT.id) || (world && world.id) || null;
    const fail = e => { KT.status = 'error'; KT.err = String((e && e.message) || e); KT.want = false; console.warn('town kit: ' + KT.err + ' - the town builds unique'); };
    if (typeof DecompressionStream === 'undefined' || typeof fetch === 'undefined') { fail('no DecompressionStream / fetch'); return; }
    const lazy = window.TOWNKIT && window.KIT_LOT ? Promise.resolve() : window.FLYDIY_LAZY ? window.FLYDIY_LAZY(['townkit', 'kit_lot']) : Promise.resolve();
    KT.promise = Promise.all([lazy, fetch(kitBase() + 'src/core/townkit_pack.json').then(r => { if (!r.ok) throw new Error('no src/core/townkit_pack.json'); return r.json(); })])
      .then(([, man]) => {
        if (!window.TOWNKIT || !window.KIT_LOT) throw new Error('townkit.js / kit_lot.js did not load');
        KT.man = man;
        const it = (man.instances || []).find(i => i.id === KT.island);
        if (!it) throw new Error('no instance table for the island ' + KT.island);
        const tab = fetch(kitBase() + it.src).then(ktGunz).then(b => { KT.inst = window.TOWNKIT.decodeInstances(b); KT.tableMs = Math.round(performance.now() - KT.t0); });
        const pk = fetch(kitBase() + man.pack.src).then(ktGunz).then(b => { KT.pack = window.TOWNKIT.decodePack(b); KT.packMs = Math.round(performance.now() - KT.t0); });
        return Promise.all([tab, pk]);
      })
      .then(() => {
        // the table's HOUSE row of each plot it was sown from (its outbuilding's row by the same plot)
        KT.byPlot = new Map(); KT.outRow = new Map();
        KT.inst.rows.forEach((r, i) => { if (r.plot === null) return; (r.out ? KT.outRow : KT.byPlot).set(r.plot, i); });
        window.KIT_LOT.extend(BLD);   // the page's builder answers a 'kit' job too (the worker's does the same, house_worker.js)
        BLD.C.world = world;          // (the zone's water: KIT_LOT.zoneWater)
        KT.status = 'decoded';
      })
      .then(() => (CITY.want ? cityLoad() : null))   // G3417: the city pack, when asked (its failure leaves the kit as it is)
      .catch(fail);
  }
  // still loading: what the town step waits on (null once decided, either way)
  const ktWait = () => (KT.want && (KT.status === 'off' || KT.status === 'loading') ? (ktLoad(), KT.promise) : null);
  // A KIT PLOT: a plot of an `mk_` zone whose id AND seed are the table's (-1: not one - the unique path). Asked by the
  // worker's dispatch and by the placement: the same answer for one composition
  function kitOf(p) {
    if (!KT.byPlot || KT.status === 'error' || p.isItem || p.isPark || p.isObject || p.isFence || p.rec) return -1;
    let k = KT.memo.get(p);
    if (k !== undefined) return k;
    const i = KT.byPlot.get(p.id);
    k = i !== undefined && KT.inst.rows[i].seed === p.seed && /^mk_/.test(String(p.zone)) ? i : -1;
    KT.memo.set(p, k);
    return k;
  }
  // THE HOST: every kit plot's house and its outbuilding, as THIS composition has them (re-made when the record is
  // recomposed - an edit in the editor; the lots already placed keep their obstacles and their outbuilding decision)
  function ktBuild() {
    if (CITY.on) { cityBuild(); return null; }   // G3417: the town from its pack (the kit host is not made)
    if (!KT.want || KT.status !== 'decoded' || (KT.host && KT.O === O)) return KT.host;
    const T = tarr(), HG = window.HOUSE_GEN;
    // (the stack and the generator come with the game's page: without them the town stays unique - decided here, before
    // the first job leaves: every caller that dispatches asks this first)
    if (!T || !HG) { KT.status = 'error'; KT.err = 'no house_tarr / HOUSE_GEN'; console.warn('town kit: ' + KT.err + ' - the town builds unique'); return null; }
    const t0 = performance.now();
    if (KT.host) { KT.host.dispose(); KT.host = null; KT.rebuilt++; }
    const plots = new Map(O.records.plots.map(p => [p.id, p]));
    const rows = [], rowOf = new Map(), plotHouses = new Map(), outOf = new Map();
    KT.inst.rows.forEach((r, i) => {
      const p = plots.get(r.plot);
      if (!p || kitOf(p) < 0) return;
      const h = rows.length, w = O.frame.toWorld(r.x, r.z);
      rows.push(Object.assign({}, r, { x: w[0], z: w[1], yaw: r.yaw + (O.frame.yaw || 0) }));
      rowOf.set(h, i);
      (plotHouses.get(r.plot) || plotHouses.set(r.plot, []).get(r.plot)).push(h);
      if (r.out) outOf.set(r.plot, h);
    });
    try {
      KT.host = window.TOWNKIT.host(THREE, { pack: KT.pack, rows, tarr: T, HG, mode: 'batch', ring: KIT_RING,
                                            band: { E0: HLOD.near > 0 ? HLOD.near : 150, W0: HLOD.fadeW || 40, E1: HLOD.far2, W1: 120 } });
    } catch (e) { KT.status = 'error'; KT.err = String((e && e.message) || e); console.warn('town kit: the host', e); return null; }
    KT.host.group.name = 'premises:townkit';
    root.add(KT.host.group);
    // APPROACH (A0 22 Oct): a kit made after the world's compile links its depth programs now, in the background (app.js)
    if (typeof window !== 'undefined' && typeof window.FLYDIY_DEPTH_PRELINK === 'function') window.FLYDIY_DEPTH_PRELINK(KT.host.group);
    for (const [pid, h] of outOf) if (KT.outOwn.has(pid)) KT.host.setHidden(h, true);
    KT.O = O; KT.rowOf = rowOf; KT.plotHouses = plotHouses; KT.outOf = outOf;
    KT.hostMs = Math.round(performance.now() - t0);
    return KT.host;
  }
  // a kit house (and the kit's outbuilding) is solid: its lod-1 triangles, stretched as drawn, rasterised as a unique
  // house's are (shapeOf's frame and cell), the ids on the lot's group (torn down with it)
  function ktHit(grp, plot) {
    const Rg = OBS(); if (!Rg || !KT.host || typeof OBSTACLES === 'undefined') return;
    for (const h of KT.plotHouses.get(plot.id) || []) {
      if (KT.host.isHidden(h)) continue;
      const m = KT.host.hitMesh(h, 1); if (!m || !m.idx.length) continue;
      try {
        const shape = OBSTACLES.rasterise(m.pos, m.idx, 1.0); if (!shape) continue;
        const r = KT.host.rows[h], id = Rg.add({ x: r.x, z: r.z, yaw: r.yaw, y0: r.y, shape, tag: r.out ? 'outbuilding' : 'house' });
        (grp.userData.obst = grp.userData.obst || []).push(id); OBST_IDS.add(id); KT.hits++; KT.hitTris += m.idx.length / 3;
      } catch (e) { console.warn('town kit: obstacle', plot.id, e && e.message); }
    }
  }
  // the lot's outbuilding against the table's: the same kind where the table stands it (the kit nudges up to 2 m), else
  // the lot's own is built (lod 1) and the table's is hidden - the game plans the outbuildings in streaming order with
  // one fence set, the kit in plot order (G850)
  function ktOutMatch(out, row) {
    const A = row && KT.pack.header.archetypes[row.arch];
    if (!out || !A || !A.src || A.src.kind !== out.kind) return false;
    const dy = Math.abs(((out.yaw - row.yaw) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI);
    return Math.hypot(out.x - row.x, out.z - row.z) < 2.1 && dy < 0.15;
  }
  // A KIT PLOT, PLACED: the lot's share of the plan build (the jetty, the pier's piles, the props: placeBuilt), the
  // kit house's obstacle, the dressing (placeDress: the fence, the lot patch, the car, the boat - and the outbuilding
  // only where the kit's is not the lot's)
  function buildKitLot(plot, R) {
    const HG = window.HOUSE_GEN, KL = window.KIT_LOT;
    if (!window.VILLAGE_GEN || !HG || !KL) return null;
    ktBuild();
    R = R || KL.gen(BLD, plot);
    if (!R) return null;
    const house = R.house, built = R.built;
    let F = R.F;
    if (!F) { F = HG.makeFinish(); HG.applyFinish(house.P, F); PB.uniApply(F, R.fin); }
    const grp = placeBuilt(G.houses, house, built, F, HG);
    grp.name = 'kitlot:' + plot.id; grp.userData.kitLot = plot.id;
    if (grp.children.length) hitAdd(grp, 'house', 1.0);
    ktHit(grp, plot);
    const oi = KT.outRow ? KT.outRow.get(plot.id) : undefined;
    const kitOut = oi !== undefined && !!plot.out && ktOutMatch(plot.out, KT.inst.rows[oi]);
    if (oi !== undefined && !kitOut) { KT.outOwn.add(plot.id); const h = KT.outOf && KT.outOf.get(plot.id); if (KT.host && h !== undefined) KT.host.setHidden(h, true); }
    const D = R.dress && kitOut ? Object.assign({}, R.dress, { out: null }) : R.dress;
    const Dp = placeDress(plot, built, D, R.Tv);
    KT.lots++; if (kitOut) KT.outKit++; else if (D && D.out && plot.out) KT.outBuilt++;
    return { grp, tris: built.stats.tris + Dp.tris, house, built, extra: Dp.groups, lights: litOf(built) + Dp.lights };
  }
  function ktTick(e) {
    if (CITY.on) { cityTick(e); return; }
    if (!KT.want || KT.status !== 'decoded') return;
    if (!KT.host || KT.O !== O) ktBuild();
    if (KT.host) { KT.host.tick(e); TM.visits += KT.host.stats.visits || 0; }
    if (KT.host && KIT_SHADOW > 0 && e) ktShadow(e);
  }
  // G3416: the kit host's tick walks its near ring (townkit.js host: the houses within their band's reach); ?kitring=0 every house
  const KIT_RING = !(typeof location !== 'undefined' && /[?&]kitring=0\b/.test(location.search || ''));
  // ---- G3417-G3420 (CITY-B) THE TOWN HOST: A SOWN TOWN DRAWN ONLY FROM ITS COOKED PACK -------------------------------------
  // futureDesigns/CITY-2.0-PLAN-2026-10-20.md; the format is CITY-A's (futureDesigns/CITY-PACK-FORMAT.md v1: tools/city_cook.js
  // writes src/core/city_packs.json and media/city/<island>/<town>/c_<i>_<j>.<h8>.bin). With the town on and ?cityhost=1 the
  // town's plots are the pack's - townkit.js TOWNKIT.town: far cells as static merged meshes, near cells as the instanced kit,
  // the near props, the near cells' obstacles:
  //   - a PACK PLOT (its cell's plots list says kit row, and the composition sows it with that seed) builds NOTHING: an
  //     unparented entry stands for it in HOUSES, so the stream and the editor's sync see it built; never sent to the worker;
  //   - a pack OBJECT (the record's objects the pack draws as props) builds nothing either;
  //   - a UNIQUE plot of the pack (flag 2), an EDITED one (its seed is not the pack's: its kit row is hidden near) and every
  //     LANDMARK (the cell's uniques) build on the unique path - the procedural one, as every editor premises, the village
  //     and the piers do - only while their cell is near (the stream defers them past nearOut + 400 m), drawn only while
  //     it is near (the far cell's shell holds their box), never in the far town's bake.
  // Off (the default), or with no pack / a pack of another kit, nothing here runs: the town is on the kit as before.
  //   ?cityhost=1   the town from its pack
  // (METLA-ON, the user 23 Oct: the town host from its pack is the default with the town on; ?cityhost=0 the old kit host, the A/B)
  const CITY = { want: !!(KT.want && !(typeof location !== 'undefined' && /[?&]cityhost=0\b/.test(location.search || ''))), on: false, status: 'off', err: null, man: null, town: null, city: null, host: null,
                 O: null, plots: new Map(), bound: new Map(), objects: new Set(), boundBy: [], stubs: 0, hits: new Map(), hitQ: [], hitN: 0, hitMs: 0, loadMs: 0, props: new Set(), farMats: null };
  // THE SWITCH (G3423, the user 20 Oct: "at 1 km - a dial; 2 km the fallback"; the pack's lod.far): ?cityfar=<m> (absent: the
  // cook's 1 km), in at m - 50, out at m + 50; live: WORLD.premises.city.host.setSwitch(m)
  const CITY_FAR = (m => (m ? +m[1] : 0))(typeof location !== 'undefined' && /[?&]cityfar=([0-9.]+)/.exec(location.search || ''));
  function cityLoad() {
    const t0 = performance.now();
    CITY.status = 'loading';
    return fetch(kitBase() + 'src/core/city_packs.json').then(r => { if (!r.ok) throw new Error('no src/core/city_packs.json'); return r.json(); })
      .then(man => {
        CITY.man = man;
        if (man.v !== 2) throw new Error('city_packs.json v' + man.v + ' (this host reads v2)');
        const T = (man.towns || []).find(t => t.island === KT.island && (t.variant || 'town') === 'town');
        if (!T) throw new Error('no city pack for the island ' + KT.island);
        if (T.frame !== 'world') throw new Error('the city pack is not in the world frame');
        // the pack's kit rows index THIS kit pack's archetypes, or nothing (CITY-PACK-FORMAT §10)
        if (T.inputs && KT.man && KT.man.pack && T.inputs.kitPack !== KT.man.pack.sha256) throw new Error('the city pack was cooked on another kit pack');
        CITY.town = T;
        // the cells and the town's lot kit (v2 §9.2: the fence's pieces the lot rows instance)
        return Promise.all(T.cells.map(c => fetch(kitBase() + c.src).then(ktGunz)).concat([T.lotKit ? fetch(kitBase() + T.lotKit.src).then(ktGunz) : Promise.resolve(null)]));
      })
      .then(bufs => {
        const TK = window.TOWNKIT, lk = bufs.pop(), LK = lk ? TK.decodeLotKit(lk) : null;
        if (LK && CITY.town.lotKit.pieces && LK.pieces.length !== CITY.town.lotKit.pieces.length) throw new Error('the lot kit is not the manifest\'s');
        const cells = bufs.map(b => TK.decodeCityCell(b)), C = TK.cityOf(CITY.town, cells, LK);
        if (cells.some(c => c.v !== 2)) throw new Error('a city cell is not v2');
        // a plot of the pack: its cell, its seed, its rows (global), its flags; the landmarks and the objects by id
        C.cells.forEach(c => {
          c.plots.forEach((q, k) => { const rowsOf = [q[2], q[3]].filter(x => x >= 0).map(x => c.rows[0] + x); CITY.plots.set(String(q[0]), { ci: c.ci, k, seed: q[1], rows: rowsOf, flags: q[4] }); });
          for (const u of c.uniques) CITY.bound.set(String(u[0]), c.ci);
          for (const ob of c.objects) CITY.objects.add('ob:' + ob[0]);
          CITY.boundBy[c.ci] = [];
        });
        CITY.city = C; CITY.status = 'decoded'; CITY.on = true; CITY.loadMs = Math.round(performance.now() - t0);
      })
      .catch(e => { CITY.status = 'error'; CITY.err = String((e && e.message) || e); CITY.on = false; console.warn('city host: ' + CITY.err + ' - the town on the kit as before'); });
  }
  // the pack's word on an entry: 1 the pack draws it (build nothing), 2 the unique path, bound to its cell (near only), 0 not the
  // pack's (as before)
  function cityOwn(p) {
    if (!CITY.on) return 0;
    if (p.isObject) return CITY.objects.has(p.id) ? 1 : 0;
    if (p.isItem) return CITY.bound.has(p.id) ? 2 : 0;
    if (p.isPark || p.isFence) return 0;
    const E = CITY.plots.get(String(p.id));
    if (!E) return kitOf(p) >= 0 ? 2 : 0;   // (a kit-table plot the pack does not hold: unique, never the old kit lot - the kit host is not made)
    return (E.flags & 1) && E.seed === p.seed ? 1 : 2;
  }
  // a cell's box distance from (x, z) (the host's own rule; also before the host is made)
  const cityBoxD = (ci, x, z) => { const b = CITY.city.cells[ci].box; return Math.hypot(Math.max(b[0] - x, 0, x - b[2]), Math.max(b[1] - z, 0, z - b[3])); };
  const cityCellOf = p => { if (p.isItem) return CITY.bound.get(p.id); const E = CITY.plots.get(String(p.id)); return E ? E.ci : undefined; };
  // a pack entry built: nothing (1); a unique one (2) built on the unique path, drawn while its cell is near
  function cityBuildOne(p, R) {
    if (cityOwn(p) === 1) { CITY.stubs++; return { grp: new THREE.Group(), tris: 0, extra: [], lights: 0 }; }
    return p.isItem ? buildItem(p.rec, R) : buildHouse(p, R);
  }
  function cityBoundBuilt(p, h) {
    if (cityOwn(p) !== 2) return;
    const ci = cityCellOf(p); if (ci === undefined || !h) return;
    const near = !!(CITY.host && CITY.host.cellNear(ci));
    for (const g of [h.grp].concat(h.extra || [])) { if (!g) continue; g.userData.cityBound = 1; g.visible = near; CITY.boundBy[ci].push(g); }
  }
  // THE NEAR LOTS' MATERIALS (G3424): the fence finish's post and deck (the village's own fence, render_premises fenceFinish), as
  // their instanced siblings; the worn ground by its lot texture set (lot_tex's LOT_TEX_SETS), transparent, under the props
  function cityLotMats() {
    const F = fenceFinish(), v = m => (typeof MATLIB !== 'undefined' && MATLIB.variant ? MATLIB.variant(THREE, m, 'inst') : m);
    return [v(F.MAT.post), v(F.MAT.deck)];
  }
  const CITY_GROUND = new Map();
  function cityLotGround(tex) {
    let m = CITY_GROUND.get(tex);
    if (m) return m;
    const sets = (typeof LOT_TEX_SETS !== 'undefined' && LOT_TEX_SETS) || null, S = sets && (sets[tex] || sets.dirt);
    const tx = (img, srgb) => { if (!img) return null; const t = new THREE.Texture(img); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      if (img.complete && img.naturalWidth) t.needsUpdate = true; else img.addEventListener('load', () => { t.needsUpdate = true; }); return t; };
    m = MATLIB.make(THREE, 'std', { color: 0xffffff, roughness: 0.98, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
                                     map: S ? tx(S.diff, true) : null, normalMap: S ? tx(S.nor, false) : null }, 'town / city lots / ground');
    m.name = 'city:lot:' + tex; m.userData.lotTile = S && S.tile ? S.tile : 2;
    CITY_GROUND.set(tex, m);
    return m;
  }
  // a near prop's draw: props.js's parts of the key (its first level) once it has landed; asked again as they land
  function cityPropGeo(key) {
    if (typeof propReady !== 'function' || typeof propBuild !== 'function') return null;
    if (!propReady(key)) { if (!CITY.props.has(key) && typeof propWarm === 'function') { CITY.props.add(key); propWarm(key).then(() => { if (CITY.host) CITY.host.propsAgain(); }).catch(() => {}); } return null; }
    const b = propBuild(THREE, key), G = b.dgeos || b.geos, M = b.dmats || b.mats;
    return G.map((g, i) => ({ geometry: g, material: typeof MATLIB !== 'undefined' ? MATLIB.variant(THREE, M[i], 'inst') : M[i] }));
  }
  // a cell near: its uniques shown, its rows' obstacles queued (rasterised a slice a frame); a cell far: hidden, dropped
  function cityCell(ci, near) {
    const L = CITY.boundBy[ci] || [];
    for (let k = L.length - 1; k >= 0; k--) { const g = L[k]; if (!g.parent) { L.splice(k, 1); continue; } g.visible = near; }
    const R = OBS(); if (!R) return;
    const c = CITY.city.cells[ci];
    if (near) { for (let h = c.rows[0]; h < c.rows[0] + c.rows[1]; h++) CITY.hitQ.push(h); return; }
    const ids = CITY.hits.get(ci); if (ids) { for (const id of ids) { R.remove(id); OBST_IDS.delete(id); } CITY.hits.delete(ci); }
    CITY.hitQ = CITY.hitQ.filter(h => h < c.rows[0] || h >= c.rows[0] + c.rows[1]);
  }
  function cityHitStep() {
    const R = OBS(); if (!R || !CITY.hitQ.length || typeof OBSTACLES === 'undefined') return;
    const t0 = performance.now(), H = CITY.host.kit;
    while (CITY.hitQ.length && performance.now() - t0 < 1.5) {
      const h = CITY.hitQ.pop(); if (H.isHidden(h)) continue;
      const m = H.hitMesh(h, 1); if (!m || !m.idx.length) continue;
      try {
        const shape = OBSTACLES.rasterise(m.pos, m.idx, 1.0); if (!shape) continue;
        const r = CITY.city.rows[h], id = R.add({ x: r.x, z: r.z, yaw: r.yaw, y0: r.y, shape, tag: r.out ? 'outbuilding' : 'house' });
        (CITY.hits.get(r.cell) || CITY.hits.set(r.cell, []).get(r.cell)).push(id); OBST_IDS.add(id); CITY.hitN++;
      } catch (e) { console.warn('city host: obstacle', h, e && e.message); }
    }
    CITY.hitMs += performance.now() - t0;
  }
  function cityBuild() { const g = cityBuildSteps(() => false); for (;;) { const r = g.next(); if (r.done) return r.value; } }
  // (PERF-WORLDBUILD, 23 Nov 2026: the town's host in steps - townkit.js townSteps - for the 'houses' step under a host's budget)
  function* cityBuildSteps(due) {
    if (CITY.host && CITY.O === O) return;
    const T = tarr(), HG = window.HOUSE_GEN;
    if (!T || !HG || !KT.pack) return;
    if (!CITY.host) {
      // the far town's materials: the far bake's own plain vertex-colour one (lodMat 'hard', G559), the shell at the cook's gain
      const shell = lodMat('hard').clone();
      shell.color.setScalar(CITY.city.lod.farGain); shell.name = 'city:shell';
      CITY.farMats = { shell };
      try {
        const TO = { pack: KT.pack, city: CITY.city, tarr: T, HG, farMats: CITY.farMats, propGeo: cityPropGeo, onCell: cityCell, far: CITY_FAR, camera: o.camera,   /* PROP-VIEW (WS-301): the props as the camera sees them */
                                                lotMats: cityLotMats(), lotGround: cityLotGround,
                                                band: { W0: HLOD.fadeW || 40, W1: 120 } };
        CITY.host = window.TOWNKIT.townSteps ? yield* window.TOWNKIT.townSteps(THREE, TO, due) : window.TOWNKIT.town(THREE, TO);
      } catch (e) { CITY.status = 'error'; CITY.err = String((e && e.message) || e); console.warn('city host: the host', e); return; }
      root.add(CITY.host.group); CITY.host.freeze(); stats.town = 1;
      if (CITY.host.setPropK && CITY.propK) CITY.host.setPropK(CITY.propK);   // (PROP-VIEW: the scenery row set before the host was built)
    }
    // THIS composition: a pack plot it sows with another seed (an edit) is left out of the pack's draw - its kit rows, its props,
    // its lot rows, its far shell's range (v2 §5.1) - and builds unique
    for (const p of O.records.plots) { const E = CITY.plots.get(String(p.id)); if (E) CITY.host.setPlotHidden(E.ci, E.k, E.seed !== p.seed); }
    CITY.O = O;
  }
  function cityTick(e) {
    if (!CITY.host || CITY.O !== O) cityBuild();
    if (!CITY.host) return;
    CITY.host.tick(e); TM.visits += CITY.host.stats.visits + CITY.host.stats.cellVisits;
    if (CITY.hitQ.length) cityHitStep();
  }
  function cityStats() {
    const H = CITY.host;
    return { want: CITY.want, on: CITY.on, status: CITY.status, err: CITY.err, stubs: CITY.stubs, plots: CITY.plots.size, bound: CITY.bound.size, objects: CITY.objects.size, loadMs: CITY.loadMs,
             hits: CITY.hitN, hitMs: Math.round(CITY.hitMs), hitQ: CITY.hitQ.length,
             host: H ? Object.assign({}, H.stats, { census: H.census(), kit: Object.assign({}, H.kit.stats, { rungs: H.kit.rungs(), draws: H.kit.drawsNow() }) }) : null };
  }

  // G3212 (METLA-ON): THE KIT CASTS NO SHADOW FROM AFAR. Its batched houses were 644 k shadow-casting triangles from 3.9 km, none
  // of them in view (the census of 14 Oct): past KIT_SHADOW m of the town's footprint the host's meshes cast none (the town's
  // shadows are invisible there; the near shadow cascade covers what is close). ?kitshadow=0 keeps them, as before.
  const KIT_SHADOW = (m => (m ? +m[1] : 600))(typeof location !== 'undefined' && /[?&]kitshadow=([0-9.]+)/.exec(location.search || ''));
  function ktShadow(e) {
    const H = KT.host;
    if (KT.shHost !== H) {   // (a new host: its footprint, and its meshes cast again until told otherwise)
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const r of H.rows || []) { if (r.x < x0) x0 = r.x; if (r.x > x1) x1 = r.x; if (r.z < z0) z0 = r.z; if (r.z > z1) z1 = r.z; }
      KT.shHost = H; KT.shBox = isFinite(x0) ? [x0, x1, z0, z1] : null; KT.shFar = null;
    }
    const B = KT.shBox; if (!B) return;
    const dx = Math.max(B[0] - e.x, 0, e.x - B[1]), dz = Math.max(B[2] - e.z, 0, e.z - B[3]);
    const far = Math.hypot(dx, dz) > KIT_SHADOW;
    if (far === KT.shFar) return;
    KT.shFar = far; stats.kitShadowFar = far;
    H.group.traverse(m => { if (m.isMesh) m.castShadow = !far; });
  }
  function ktStats() {
    const H = KT.host;
    return { want: KT.want, status: KT.status, err: KT.err, island: KT.island, table: KT.inst ? KT.inst.rows.length : 0, kitPlots: KT.plotHouses ? KT.plotHouses.size : 0,
             instances: H ? H.rows.length : 0, lots: KT.lots, outKit: KT.outKit, outBuilt: KT.outBuilt, outHidden: KT.outOwn.size, hits: KT.hits, hitTris: KT.hitTris, rebuilt: KT.rebuilt,
             tableMs: KT.tableMs, packMs: KT.packMs, hostMs: KT.hostMs, pack: KT.man ? { src: KT.man.pack.src, bytes: KT.man.pack.bytes } : null,
             host: H ? Object.assign({}, H.stats, { draws: H.drawsNow(), rungs: H.rungs(), lookCount: H.lookCount() }) : null };
  }
  // ---- SMALL-FAR (A0, the user 20 Dec 2026: '30 FPS comfortable at home'): WHAT IS TOO SMALL TO BE SEEN IS NOT DRAWN ---------------
  // HOME's climb-out at 5120 x 1440 drew 60-80 things a view that no pixel shows: 44 guard rails, every one over 2 km away (one mesh a
  // run, a beam of 0.31 m = 0.25 px), 20 house trims, 8 yard props, 7 tram parts. Hidden, five views differ from themselves no more than
  // twice running does (moving trees, clouds), and the frame's CPU is 1-2 ms shorter (the 90th of a hundred 5). THE LAW: past `near` metres a
  // mesh whose whole size is under `px` pixels goes; a guard rail, long and thin, by its beam: under `thin` of a pixel. Back `hyst` sooner
  // than it goes, so nothing blinks. One of its four groups every 7th frame (each looked at again within a second at 30), all of them at once
  // when the view narrows (a zoom). `px` is 4 and not 8: at 8 a village across the lake lost the white dots of its smallest houses; at 4
  // six views (three towns, the lake's far shore, HOME) keep every spot of 8 x 8 px, and HOME still drops 119 of the 136 small ones. It is the mesh's LAYER that is emptied, never `visible`, which the detail cuts, the far town and
  // the menu own. Nothing that moves by itself but the trams (their matrices are kept). ?smallfar=0 = drawn as before.
  const SMALLF = { on: !!o.game && !(typeof location !== 'undefined' && /[?&]smallfar=0(?:&|$)/.test(location.search || '')), px: 4, thin: 0.35, near: 600, hyst: 0.2, at: 0, K: 0, hidden: 0, groups: ['roads', 'houses', 'lots', 'tram'] };
  let SMALLV = null;
  function smallOne(m, e, K) {
    if (!m.isMesh || m.isInstancedMesh || m.isSkinnedMesh || m.isBatchedMesh) return;
    const g = m.geometry; if (!g) return; if (!g.boundingSphere) g.computeBoundingSphere();
    const u = m.userData, was = u.smallFar === 1, M = m.matrixWorld.elements, b = g.boundingSphere;
    const k = Math.sqrt(Math.max(M[0] * M[0] + M[1] * M[1] + M[2] * M[2], M[4] * M[4] + M[5] * M[5] + M[6] * M[6], M[8] * M[8] + M[9] * M[9] + M[10] * M[10])), r = b.radius * k;
    SMALLV.copy(b.center).applyMatrix4(m.matrixWorld);
    const d = Math.max(1, Math.hypot(SMALLV.x - e.x, SMALLV.y - e.y, SMALLV.z - e.z) - r), h = was ? 1 + SMALLF.hyst : 1;
    const gone = SMALLF.on && d * h > SMALLF.near && (u.thin > 0 ? u.thin * K / d < SMALLF.thin * h : 2 * r * K / d < SMALLF.px * h);
    if (gone === was) return;
    if (gone) { u.smallFar = 1; u.smallMask = m.layers.mask; m.layers.mask = 0; SMALLF.hidden++; } else { u.smallFar = 0; m.layers.mask = u.smallMask || 1; SMALLF.hidden--; }
  }
  function smallFarTick(e, K, all) {
    if (!SMALLF.on && !SMALLF.hidden) return;
    if (!SMALLV) SMALLV = new THREE.Vector3();
    const each = m => smallOne(m, e, K);
    if (all || !SMALLF.on || K > SMALLF.K * 1.1) { SMALLF.K = K; for (const n of SMALLF.groups) G[n].traverse(each); return; }
    SMALLF.K = Math.min(SMALLF.K, K); SMALLF.at = (SMALLF.at + 1) % SMALLF.groups.length;
    G[SMALLF.groups[SMALLF.at]].traverseVisible(each);
  }
  // ---- THE TOWN METER AND THE NEAR RING (G3415-G3416, CITY-B; futureDesigns/CITY-2.0-PLAN-2026-10-20.md) ---------------
  // The user, 18 Oct: "Even when the town is only a few boxes, it impacts frame evenness like crazy." At 6.4 km Metlakatla ON
  // was +16 draws and +4 ms of loop: per-object CPU, the town's ticks over every plot. THE METER: every town-owned tick of
  // this file timed into TM (ms by part, the items its walks visited, this frame), read and reset by the frame's owner
  // (render_world: the recorder's 'town' / 'townN' columns, rollout_perf's town row) - R.townMeter.
  // THE RING (town_ring.js): the per-frame walks - the detail cut, the far town's cells, the lots' cells - visit what is near
  // the eye only; an item leaving the ring is put to its far state once, never visited again until the eye comes back.
  //   ?townring=0   the full walks of before (the A/B)
  const TM_PARTS = ['detail', 'hlod', 'kt', 'settle', 'life', 'trams', 'traffic', 'anim', 'rise', 'freeze', 'far', 'pwr', 'hit', 'lots'];
  const TM = { parts: TM_PARTS, ms: new Float64Array(TM_PARTS.length), lastParts: new Float64Array(TM_PARTS.length), sumParts: new Float64Array(TM_PARTS.length), frames: 0, visits: 0, last: 0, lastVisits: 0 };
  const TMI = {}; TM_PARTS.forEach((k, i) => { TMI[k] = i; });
  const tmNow = () => performance.now();
  const RING_ON = !!(o.game && typeof window !== 'undefined' && window.TOWN_RING) && !(typeof location !== 'undefined' && /[?&]townring=0\b/.test(location.search || ''));
  const HFROZE = { n: 0 };   // houses frozen since the boot (the far town's scan reads it: a house that froze may join a cell)
  // the houses' ring: a house is near while the eye is within its farthest switch - its shadow (HOUSE_CAST_FAR), its props
  // (HOUSE_PROP_GONE), its detail cuts (its projected size at the focal length, with headroom: a zoom past it re-reaches)
  const HR = { ring: null, K: 0, unsettled: new Set() };
  function houseReach(g) {
    const D = detailOf(g);
    const dReach = DETAIL.px > 0 ? 2 * D.R * HR.K / (DETAIL.px * (1 - DETAIL.hyst)) : 0;
    return Math.max(HOUSE_CAST_FAR * 1.1, DETAIL.props ? HOUSE_PROP_GONE * 1.35 : 0, dReach) + 2 * D.R;
  }
  // a house's FAR STATE: what the walk below makes of it at any distance past its reach
  function houseFar(g) {
    if (g.parent !== G.houses) return;
    const D = detailOf(g);
    if (g.userData.thrift) {
      if (g.userData.castOn) { g.userData.castOn = false; for (const m of g.userData.casters) m.castShadow = false; }
      if (DETAIL.props && g.userData.propsOn) { g.userData.propsOn = false; for (const x of g.userData.props) x.visible = false; if (typeof propInstTouch === 'function') propInstTouch(); }
    }
    if (g.userData.far || g.userData.kitHide) return;
    if (D.on && D.list.length) { D.on = false; for (const m of D.list) if (!m.userData.merged) m.visible = false; }
    if (DETAIL.px2 > 0 && D.on2 && D.list2.length) { D.on2 = false; for (const m of D.list2) if (!m.userData.merged) m.visible = false; }
  }
  function houseRing(g) {   // (freezeStatic: a house posed and frozen - its centre is final)
    if (!RING_ON || g.userData.batch) return;
    if (!HR.ring) { HR.ring = window.TOWN_RING.make({ cell: 256, move: 40, onLeave: houseFar, alive: g => g.parent === G.houses }); HR.K = Math.max(1, (o.focalPx ? o.focalPx() : 1000) * 1.25); }
    const D = detailOf(g);
    HR.ring.add(g, D.c.x, D.c.z, houseReach(g));
    if (g.userData.thrift && !g.userData.skipWalk) HR.unsettled.add(g);
  }
  function detailTick() {
    const e = o.eye && o.eye(); if (!e || !o.focalPx) return;
    const K = o.focalPx();
    let t = tmNow(), t1;
    hlodTick(e);
    kitTick(e);   // (the look review's: dev only - metered with the far town)
    t1 = tmNow(); TM.ms[TMI.hlod] += t1 - t; t = t1;
    ktTick(e); t1 = tmNow(); TM.ms[TMI.kt] += t1 - t; t = t1;
    if (HLOD.skip !== false) settleTick();
    t1 = tmNow(); TM.ms[TMI.settle] += t1 - t; t = t1;
    if (HR.ring) {
      // a zoom past the reaches' headroom: every house re-reached (rare: the focal length moves with the FOV only)
      if (K > HR.K) { HR.K = K * 1.25; HR.ring.all(g => { if (g.parent === G.houses) { const D = detailOf(g); HR.ring.add(g, D.c.x, D.c.z, houseReach(g)); } }); HR.ring.dirty(); }
      HR.ring.update(e.x, e.z);
      HR.ring.sweep(4);   // (a house torn down far away - an edit, a rebuild - leaves the ring within size / 4 frames)
      const L = HR.ring.list;
      for (let k = HR.ring.n - 1; k >= 0; k--) {   // (backwards: a house gone from the town leaves the ring here)
        const g = L[k];
        if (g.parent !== G.houses) { HR.ring.remove(g); continue; }
        detailOne(g, e, K);
      }
      TM.visits += HR.ring.n;
    } else for (const g of G.houses.children) detailOne(g, e, K);
    TM.ms[TMI.detail] += tmNow() - t;
  }
  // one house's cuts from the eye (the walk's body, unchanged)
  function detailOne(g, e, K) {
    {
      if (!g.userData.frozen || g.userData.batch) return;   // posed (its matrixWorld is final) before its centre is read
      const D = detailOf(g);
      if (g.userData.thrift) {
        const d = e.distanceTo(D.c), on = d < HOUSE_CAST_FAR * (g.userData.castOn ? 1.1 : 0.9);
        if (on !== g.userData.castOn) { g.userData.castOn = on; for (const m of g.userData.casters) m.castShadow = on; }
        const pOn = !DETAIL.props || d < HOUSE_PROP_GONE * (g.userData.propsOn ? 1.35 : 1.15);
        if (pOn !== g.userData.propsOn) { g.userData.propsOn = pOn; for (const x of g.userData.props) x.visible = pOn; if (typeof propInstTouch === 'function') propInstTouch(); }
      }
      if (g.userData.far || g.userData.kitHide || (!D.list.length && !D.list2.length)) return;
      const px = 2 * D.R * K / Math.max(1, e.distanceTo(D.c)), on = px >= DETAIL.px * (D.on ? 1 - DETAIL.hyst : 1 + DETAIL.hyst);
      if (on !== D.on) { D.on = on; for (const m of D.list) if (!m.userData.merged) m.visible = on; }
      const on2 = !(DETAIL.px2 > 0) || px >= DETAIL.px2 * (D.on2 ? 1 - DETAIL.hyst : 1 + DETAIL.hyst);
      if (on2 !== D.on2) { D.on2 = on2; for (const m of D.list2) if (!m.userData.merged) m.visible = on2; }
    }
  }
  // (G2955) every 20 frames the power lines' cable chunks past their reach from the eye are not drawn
  // (G3415) each part timed into the town meter (tickPre: the rise, the freeze walk, the far patches, the power lines; tickPost:
  // the obstacles, the trams, the traffic, the herds - the life between them, in this line: GATE LIFE reads it here)
  function tick(dt) { tickPre(); detailTick(); const t = tmNow(); if (LIFE) LIFE.tick(); TM.ms[TMI.life] += tmNow() - t; return tickPost(dt); }
  function tickPre() {
    let t = tmNow(), t1;
    if (RISE.list.length) riseTick();
    t1 = tmNow(); TM.ms[TMI.rise] += t1 - t; t = t1;
    if (++freezeTick % 60 === 0) freezeStatic(true);
    if (typeof WALK_SKIP !== 'undefined' && WALK_SKIP.on) WALK_SKIP.tick(THREE, G, FROZEN_GROUPS, root);   // (walk-skip, on by default, ?mwfix=0 off: what stands frozen leaves three's matrix walk)
    if (NEAR.on && freezeTick % 5 === 2 && o.eye) nearTick(o.eye());   // PERF-MEM
    if (FAR.cells.size && o.eye && (freezeTick % 10 === 5 || FAR.pend)) farTick(o.eye(), freezeTick % 10 === 5);   /* (G3088; WS-921: a spread join's next pictures) */
    t1 = tmNow(); TM.ms[TMI.freeze] += t1 - t; t = t1;
    if ((SMALLF.on || SMALLF.hidden) && freezeTick % 7 === 3 && o.eye && o.focalPx) { const e = o.eye(); if (e) smallFarTick(e, o.focalPx()); }   // SMALL-FAR
    if (PWR && PWR.cull && freezeTick % 20 === 0 && o.eye) { const e = o.eye(); if (e) stats.cables = PWR.cull(e); }
    TM.ms[TMI.pwr] += tmNow() - t;
  }
  function tickPost(dt) {
    if (SIDEL.ids.size) sideTick();   // (WS-369: the roads' border laid once the player flies)
    let t = tmNow(), t1;
    HITBANK.tickAt = performance.now(); hitPendingStep(true);   // (WS-632: in flight on the stream's bank, the nearest first)
    t1 = tmNow(); TM.ms[TMI.hit] += t1 - t; t = t1;
    if (TRAMS.size) for (const [, tr] of TRAMS) { tr.run.tick(dt).apply(); if (CABIN_FAR > 0 && tr.cabs) cabinCut(tr.cabs); }
    t1 = tmNow(); TM.ms[TMI.trams] += t1 - t; t = t1;
    if (TRAFFIC.size) {
      const e = o.eye && o.eye();
      if (PRINT.tr) PRINT.trN = 0;   // (G3543: the posed cars' prints, this frame's)
      for (const [, tr] of TRAFFIC) moveTraffic(tr, dt, e);
      if (PRINT.tr) { const n = PRINT.trN; printUpload(PRINT.tr, n); PRINT.nTr = n; PRINT.trN = -1; }
      trafficCount();
    }
    if (PRINT.on && ++PRINT.tick % 15 === 0) printsStatic(o.eye ? o.eye() : null);   // (G3543: the cars that stand)
    t1 = tmNow(); TM.ms[TMI.traffic] += t1 - t; t = t1;
    if (ANIM) stats.animalsShown = ANIM.tick(dt);
    TM.ms[TMI.anim] += tmNow() - t;
    return TRAMS.size + TRAFFIC.size + (ANIM ? ANIM.stats.animals : 0);
  }
  // the meter's read, once a frame (render_world): the items the town's walks visited this frame (returned), the parts' ms
  // into TM.lastParts (TM_PARTS' order; TM.last their sum), reset for the next frame. Allocates nothing.
  function townMeter() {
    let sum = 0;
    for (let i = 0; i < TM_PARTS.length; i++) { sum += TM.ms[i]; TM.lastParts[i] = TM.ms[i]; TM.sumParts[i] += TM.ms[i]; TM.ms[i] = 0; }
    TM.frames++;   // (sumParts / frames: the parts' means over a run - tools/perf/town_meter_eval.js)
    const n = TM.visits;
    TM.last = sum; TM.lastVisits = n; TM.visits = 0;
    return n;
  }

  // ---- the handles ----------------------------------------------------------------
  const discGeo = new THREE.CircleGeometry(1, 20); discGeo.rotateX(-Math.PI / 2);
  const discMat = new THREE.MeshBasicMaterial({ userData: { progOwner: 'town / premises editor / handle disc' }, color: 0xffb03a, transparent: true, opacity: 0.9, depthTest: false });  // pre-ok: the premises editor's disc (edit mode, not light)
  const discMatMid = new THREE.MeshBasicMaterial({ userData: { progOwner: 'town / premises editor / handle disc' }, color: 0xffffff, transparent: true, opacity: 0.7, depthTest: false });  // pre-ok: the premises editor's disc (edit mode, not light)
  // G2890 (SCENERY-ED-1): the CORNER picked (clicked) - white, Del removes it; a spline road's HANDLES - cyan, on a stem
  const discMatSel = MATLIB.make(THREE, 'basic', { color: 0xffffff, transparent: true, opacity: 1, depthTest: false }, 'town / premises editor / handle disc');  // pre-ok: the premises editor's disc (edit mode, not light)
  const discMatTan = MATLIB.make(THREE, 'basic', { color: 0x5fd4e8, transparent: true, opacity: 0.95, depthTest: false }, 'town / premises editor / spline handle');  // pre-ok: the premises editor's handle (edit mode)
  const stemMat = MATLIB.make(THREE, 'line', { color: 0x5fd4e8, transparent: true, opacity: 0.8, depthTest: false }, 'town / premises editor / spline handle stem');
  // G2950 (ROAD-GRAPH): a road's waypoint that is a JUNCTION - green (its roads meet there, a drag carries them all, Alt
  // detaches); a CONNECTION POINT (the junctions layer's `conn`) - magenta; the snap target under the hand - a white ring
  // (ZONES-EDIT) a ZONE'S SPOT - lime, full size: the browser proof (24 Dec) lost the pale disc on the zone's own white outline
  const discMatSpot = MATLIB.make(THREE, 'basic', { color: 0xb8ff4a, transparent: true, opacity: 0.95, depthTest: false }, 'town / premises editor / zone spot disc');  // pre-ok: the premises editor's zone spot disc (edit mode)
  // EVERY DISC'S SIZE ON SCREEN (ZONES-EDIT, A0 24 Dec: "easy to hit by hand at a normal zoom"): a radius of at least HANDLE_PX
  // pixels (the page passed 6: a 12 px disc, a corner's midpoint 8 px - specks at an airfield's zoom); the pick reaches 1.6x it
  const HANDLE_PX = 9;
  const discMatJct = MATLIB.make(THREE, 'basic', { color: 0x5ee07a, transparent: true, opacity: 0.95, depthTest: false }, 'town / premises editor / junction disc');  // pre-ok: the premises editor's junction disc (edit mode)
  const discMatConn = MATLIB.make(THREE, 'basic', { color: 0xe07ad8, transparent: true, opacity: 0.95, depthTest: false }, 'town / premises editor / connection disc');  // pre-ok: the premises editor's connection disc (edit mode)
  const discFor = (e, i) => {
    if (i === selCorner) return discMatSel;
    const id = e && e.pts && Array.isArray(e.nodes) ? e.nodes[i] : null;
    if (!id) return discMat;
    const J = (rec.layers.junctions || []).find(j => j && j.id === id);
    return J && J.conn ? discMatConn : discMatJct;
  };
  let snapRing = null;
  function snapHint(lp) {
    if (snapRing) { G.ghost.remove(snapRing); snapRing.geometry.dispose(); snapRing.material.dispose(); snapRing = null; }
    if (!lp) return;
    const w = O.frame.toWorld(lp[0], lp[1]), r = Math.max(1.5, +lp[2] || 3);
    const g = new THREE.RingGeometry(r * 0.8, r, 32); g.rotateX(-Math.PI / 2);
    snapRing = new THREE.Mesh(g, MATLIB.make(THREE, 'basic', { color: 0xffffff, transparent: true, opacity: 0.9, depthTest: false }, 'town / premises editor / snap ring'));  // pre-ok: the premises editor's snap ring (edit mode)
    snapRing.position.set(w[0], heightAt(w[0], w[1]) + LIFT + 0.08, w[1]); snapRing.renderOrder = 10; snapRing.name = 'snapHint';
    G.ghost.add(snapRing);
  }
  // another entry's outline re-lined while the hand drags a junction (its roads' waypoints move together; nothing composes)
  function relineEntry(e) {
    if (!e) return;
    if (!HMEMO) HMEMO = new Map();
    const wp = worldPts(e);
    reline(e.id, wp, !!e.poly, LIFT); reline(e.id + ':sel', wp, !!e.poly, LIFT);
  }
  const HANDLES = [], STEMS = [];
  let selCorner = null;
  // (G2950) EVERY JUNCTION ON THE MAP, the selection's or not: a small disc where roads meet (green) and where a place
  // waits for a road (a connection point, magenta) - what a road being drawn or dragged snaps onto; never picked
  const JMARKS = [];
  function buildJMarks() {
    for (const m of JMARKS) G.handles.remove(m);
    JMARKS.length = 0;
    if (!o.editing || !o.editing()) return;
    const F = O.frame, seen = new Set();
    for (const r of rec.layers.roads) {
      if (!r || !Array.isArray(r.nodes) || r.id === selectedId) continue;
      r.nodes.forEach((jid, i) => {
        if (!jid || seen.has(jid) || !r.pts[i]) return; seen.add(jid);
        const J = (rec.layers.junctions || []).find(j => j && j.id === jid), w = F.toWorld(r.pts[i][0], r.pts[i][1]);
        const m = new THREE.Mesh(discGeo, J && J.conn ? discMatConn : discMatJct);
        m.position.set(w[0], heightAt(w[0], w[1]) + LIFT + 0.04, w[1]); m.renderOrder = 9; m.name = 'junction:' + jid;
        G.handles.add(m); JMARKS.push(m);
      });
    }
  }
  function buildHandles() {
    for (const h of HANDLES) G.handles.remove(h);
    for (const l of STEMS) { G.handles.remove(l); l.geometry.dispose(); }
    HANDLES.length = 0; STEMS.length = 0;
    buildJMarks();
    if (!selectedId) return;
    const f = PG.findById(rec, selectedId);
    if (!f) return;
    // A ZONE'S SPOTS (ZONES-EDIT): a lime disc each ('zs<i>'), dragged where a car or an aeroplane stands - beside its shape's own discs
    { const Z = f.layer === 'areas' && f.entry.props && f.entry.props.zone, S = Z && Array.isArray(Z.spots) ? Z.spots : [];
      S.forEach((s, i) => { if (!s || !isFinite(+s.x) || !isFinite(+s.z)) return; const w = O.frame.toWorld(+s.x, +s.z), m = new THREE.Mesh(discGeo, discMatSpot);
        m.position.set(w[0], heightAt(w[0], w[1]) + LIFT + 0.05, w[1]); m.renderOrder = 9; m.userData.handle = { id: selectedId, key: 'zs' + i, zspot: true };
        G.handles.add(m); HANDLES.push(m); }); }
    // A ROUND PAD (v1.35): its centre (moves it) and a disc on its rim (its radius) - no corners, the circle is the truth
    if ((f.layer === 'material' || f.layer === 'areas') && PG.roundOk(f.entry.round)) {
      const F = O.frame, R0 = f.entry.round;
      for (const [lp, key, mid] of [[R0.c, 'rc', false], [[R0.c[0] + R0.r, R0.c[1]], 'rr', true]]) {
        const w = F.toWorld(lp[0], lp[1]); const m = new THREE.Mesh(discGeo, mid ? discMatTan : discMat);
        m.position.set(w[0], heightAt(w[0], w[1]) + LIFT + 0.05, w[1]); m.renderOrder = 9; m.userData.handle = { id: selectedId, key, round: true };
        G.handles.add(m); HANDLES.push(m);
      }
      return;
    }
    // A RECTANGLE (v1.36): its centre moves it, the disc on its corner sizes it (in its own frame); corners freed by the inspector
    if (f.layer === 'areas' && PG.rectOk && PG.rectOk(f.entry.rect)) {
      const F = O.frame, Q = f.entry.rect, cs = Math.cos(+Q.yaw || 0), sn = Math.sin(+Q.yaw || 0);
      const corner = [Q.c[0] + Q.hw * cs - Q.hd * sn, Q.c[1] + Q.hw * sn + Q.hd * cs];
      for (const [lp, key, mid] of [[Q.c, 'qc', false], [corner, 'qs', true]]) {
        const w = F.toWorld(lp[0], lp[1]); const m = new THREE.Mesh(discGeo, mid ? discMatTan : discMat);
        m.position.set(w[0], heightAt(w[0], w[1]) + LIFT + 0.05, w[1]); m.renderOrder = 9; m.userData.handle = { id: selectedId, key, rect: true };
        G.handles.add(m); HANDLES.push(m);
      }
      return;
    }
    if (f.layer === 'sites') {
      const F = O.frame, SF = PG.siteFrame(f.entry);
      const put = (lp, key, mid) => { const w = F.toWorld(lp[0], lp[1]); const m = new THREE.Mesh(discGeo, mid ? discMatMid : discMat); m.position.set(w[0], heightAt(w[0], w[1]) + LIFT + 0.05, w[1]); m.renderOrder = 9; m.userData.handle = { id: selectedId, key, mid: !!mid }; G.handles.add(m); HANDLES.push(m); };
      put([SF.at.x, SF.at.z], 'at');
      for (const it of f.entry.items || []) put(SF.toLocal(it.x || 0, it.z || 0), 'i:' + it.id, true);
      return;
    }
    if (f.layer === 'runways') {
      const E = PG.runwayEnds(Object.assign({}, PG.RUNWAY_DEF, f.entry)), F = O.frame;
      const put = (lp, key, mid) => { const w = F.toWorld(lp[0], lp[1]); const m = new THREE.Mesh(discGeo, mid ? discMatMid : discMat); m.position.set(w[0], heightAt(w[0], w[1]) + LIFT + 0.05, w[1]); m.renderOrder = 9; m.userData.handle = { id: selectedId, key, mid: !!mid }; G.handles.add(m); HANDLES.push(m); };
      put(E.end0, 'e0'); put(E.end1, 'e1'); put(f.entry.c, 'c', true);
      // THE STAND and its way out: the stand's disc and one per taxi point (the last stays on the centreline)
      // (G3093: a way that FOLLOWS A ROAD has no discs of its own - the road's are its handles)
      if (f.entry.stand && f.entry.taxiOut) { put([f.entry.stand.x, f.entry.stand.z], 'stand'); if (!f.entry.taxiOutVia) f.entry.taxiOut.forEach((q, i) => put(q, 'tx' + i, true));
        if (!f.entry.taxiOut1Via) (f.entry.taxiOut1 || []).forEach((q, i) => put(q, 'ty' + i, true)); }   // G772: the way out toward end1
      // THE CLUB HANGAR (G434): its disc moves the garage's shell; the inspector turns it
      if (f.entry.hangar) put([f.entry.hangar.x, f.entry.hangar.z], 'hangar');
      // (G3091, objective 1) THE BASE PLOTS: a disc each (it moves the plot with its stand and way out), a small one for its stand
      for (const q of f.entry.plots || []) { if (!q || !isFinite(+q.x) || !isFinite(+q.z)) continue; put([+q.x, +q.z], 'pl:' + q.id);
        if (q.stand && isFinite(+q.stand.x) && isFinite(+q.stand.z)) put([+q.stand.x, +q.stand.z], 'ps:' + q.id, true); }
      // THE HOLDS: the pattern's two stop bars, draggable along the centreline (the pattern's hand)
      const A = O.aerodromes[O.runways.findIndex(r => r.id === selectedId)];
      if (A && SITE.sitePattern) {
        try {
          const pat = SITE.sitePattern(A, f.entry.site || null);
          for (const hid of pat.stops || []) { const nd = pat.nodes.find(n => n.id === hid); if (!nd) continue; const m = new THREE.Mesh(discGeo, new THREE.MeshBasicMaterial({ userData: { progOwner: 'town / premises editor / hold bar disc' }, color: 0xe6c35c, transparent: true, opacity: 0.95, depthTest: false })); m.position.set(nd.x, heightAt(nd.x, nd.z) + LIFT + 0.08, nd.z); m.renderOrder = 9; m.userData.handle = { id: selectedId, key: 'hold:' + hid, mid: false }; G.handles.add(m); HANDLES.push(m); }  // pre-ok: the premises editor's disc (edit mode, not light)
        } catch (e) {}
      }
      return;
    }
    const pts = worldPts(f.entry, true);
    const closed = !!f.entry.poly;
    // A SPLINE ROAD'S HANDLES (v1.35): one cyan disc per point at its outgoing handle (its own, or the spline's), on a stem
    if (f.entry.pts && f.entry.curve === 'spline' && f.entry.pts.length >= 2) {
      const F = O.frame, H = PG.roadHandles(f.entry.pts, f.entry.tan);
      f.entry.pts.forEach((q, i) => {
        const a = F.toWorld(q[0], q[1]), b = F.toWorld(q[0] + H[i][0], q[1] + H[i][1]);
        const ya = heightAt(a[0], a[1]) + LIFT + 0.05, yb = heightAt(b[0], b[1]) + LIFT + 0.05;
        const m = new THREE.Mesh(discGeo, discMatTan); m.position.set(b[0], yb, b[1]); m.renderOrder = 9;
        m.userData.handle = { id: selectedId, key: 'h' + i, index: i, tan: true, own: !!(f.entry.tan && f.entry.tan[i]) };
        G.handles.add(m); HANDLES.push(m);
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([a[0], ya, a[1], b[0], yb, b[1]]), 3));
        const l = new THREE.Line(g, stemMat); l.renderOrder = 9; G.handles.add(l); STEMS.push(l);
      });
    }
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const m = new THREE.Mesh(discGeo, discFor(f.entry, i));
      m.position.set(p[0], heightAt(p[0], p[1]) + LIFT + 0.05, p[1]);
      m.renderOrder = 9; m.userData.handle = { id: selectedId, key: 'v' + i, index: i };
      G.handles.add(m); HANDLES.push(m);
      if (pts.length > 1 && (closed || i + 1 < pts.length)) {
        const q = pts[(i + 1) % pts.length], mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2;
        const mm = new THREE.Mesh(discGeo, discMatMid);
        mm.position.set(mx, heightAt(mx, mz) + LIFT + 0.05, mz);
        mm.renderOrder = 9; mm.userData.handle = { id: selectedId, key: 'm' + i, index: i, mid: true };
        G.handles.add(mm); HANDLES.push(mm);
      }
    }
  }
  function scaleHandles(camera, px) {
    px = Math.max(+px || 0, HANDLE_PX);
    for (const h of HANDLES) {
      const d = camera.position.distanceTo(h.position);
      const r = camera.isOrthographicCamera ? (camera.top - camera.bottom) / camera.zoom / (camera.userData.viewH || 600) * px
                                            : d * Math.tan((camera.fov || 40) * Math.PI / 360) * 2 / (camera.userData.viewH || 600) * px;
      h.scale.setScalar(Math.max(0.05, r) * (h.userData.handle.mid || h.userData.handle.tan ? 0.7 : 1));
    }
    for (const m of JMARKS) {
      const d = camera.position.distanceTo(m.position);
      const r = camera.isOrthographicCamera ? (camera.top - camera.bottom) / camera.zoom / (camera.userData.viewH || 600) * px
                                            : d * Math.tan((camera.fov || 40) * Math.PI / 360) * 2 / (camera.userData.viewH || 600) * px;
      m.scale.setScalar(Math.max(0.05, r) * 0.6);
    }
  }

  // ---- THE DRAG'S PREVIEW (G1400, EDITOR-LAG) -----------------------------------------------
  // The user (2026-10-03): "the editor is also far too laggy when handling objects such as taxi points or assets". Every
  // mousemove of a drag ran the edit's whole rebuild with the ground off: the world's composition (PREMISES_GEN.compose
  // over every layer, the height memo and the ttype stamp redone), the materials, the lots, the pavement, every strip's
  // pattern, the houses' sync, the trees, the freeze. preview(entry, layer, before) is what follows the hand instead: the
  // feature's own outline (and a strip's box and shoulder), the selection's handles, a point object's or a site's BUILT
  // groups carried by the move's delta, a strip's taxi pattern re-derived for that strip alone when its way out moves.
  // Nothing composes - the ground under the hand is the composition the drag began on. The release is the editor's
  // dirty(): the rebuild as before, which puts every carried group back first (previewEnd) - the settled world is the
  // same bits as without the preview.
  const PV = { id: null, pos: new Map() };
  // (G2917; the user: "a road with 250 points ... very difficult to edit"): a long line's handles are MOVED while the hand
  // drags - only the discs whose place changed are put on the ground again - where buildHandles made 1 000 meshes, 250
  // stems and as many ground reads every mouse move. A different count of handles (a corner added) builds them anew.
  function moveHandles(e) {
    const arr = e && (e.poly || e.pts);
    if (!arr || arr.length < 24 || PG.roundOk(e.round) || (PG.rectOk && PG.rectOk(e.rect)) || !HANDLES.length || HANDLES[0].userData.handle.id !== e.id) return false;
    const closed = !!e.poly, spline = !!(e.pts && e.curve === 'spline' && e.pts.length >= 2), n = arr.length;
    if (HANDLES.length !== n + (closed ? n : n - 1) + (spline ? n : 0)) return false;
    const F = O.frame, H = spline ? PG.roadHandles(e.pts, e.tan) : null;
    const put = (m, lx, lz) => { const w = F.toWorld(lx, lz); if (Math.abs(m.position.x - w[0]) > 1e-6 || Math.abs(m.position.z - w[1]) > 1e-6) { m.position.set(w[0], hAt(w[0], w[1]) + LIFT + 0.05, w[1]); return true; } return false; };
    let si = 0;
    for (const m of HANDLES) {
      const hd = m.userData.handle, i = hd.index;
      if (!(i >= 0 && i < n)) return false;
      if (hd.tan) {
        const moved = put(m, arr[i][0] + H[i][0], arr[i][1] + H[i][1]), st = STEMS[si++];
        const a = F.toWorld(arr[i][0], arr[i][1]);
        if (st && (moved || Math.abs(st.geometry.attributes.position.array[0] - a[0]) > 1e-6 || Math.abs(st.geometry.attributes.position.array[2] - a[1]) > 1e-6)) {
          const p = st.geometry.attributes.position.array; p[0] = a[0]; p[1] = hAt(a[0], a[1]) + LIFT + 0.05; p[2] = a[1]; p[3] = m.position.x; p[4] = m.position.y; p[5] = m.position.z;
          st.geometry.attributes.position.needsUpdate = true; st.geometry.computeBoundingSphere();
        }
      } else if (hd.mid) { const b = arr[(i + 1) % n]; put(m, (arr[i][0] + b[0]) / 2, (arr[i][1] + b[1]) / 2); }
      else { put(m, arr[i][0], arr[i][1]); m.material = discFor(e, i); }
    }
    return true;
  }
  function previewEnd() {
    HMEMO = null;
    for (const [g, p] of PV.pos) { g.position.copy(p); g.updateMatrix(); THREE.Object3D.prototype.updateMatrixWorld.call(g, true); }
    if (PV.pos.size && typeof propInstTouch === 'function') propInstTouch();
    PV.pos.clear(); PV.id = null;
  }
  function carry(g, dx, dy, dz) {
    if (!g) return;
    let p0 = PV.pos.get(g); if (!p0) { p0 = g.position.clone(); PV.pos.set(g, p0); }
    g.position.set(p0.x + dx, p0.y + dy, p0.z + dz);
    if (g.matrixAutoUpdate === false || g.userData.frozen) { g.updateMatrix(); THREE.Object3D.prototype.updateMatrixWorld.call(g, true); }
  }
  function reline(key, pts, closed, lift) {
    const L = LINES.get(key); if (!L || pts.length < 2) return;
    L.line.geometry.dispose();
    const arr = groundLoop(pts, closed, lift), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    L.line.geometry = geo; L.line.userData.wb = xzBox(arr);   // (G3084: the box the kept outlines are tested by)
  }
  function preview(e, layer, before) {
    if (!e) return;
    const id = e.id, F = O.frame;
    if (PV.id !== id) { previewEnd(); PV.id = id; }
    if (!HMEMO) HMEMO = new Map();
    const t0 = performance.now();
    // the outline, and the selection's twin over it
    const wp = worldPts(e);
    reline(id, wp, !!e.poly, LIFT); reline(id + ':sel', wp, !!e.poly, LIFT);
    if (LINES.has(id + ':sel')) LINES.get(id + ':sel').line.position.y = 0.06;
    let moved = 0;
    if (layer === 'runways') {
      const r = Object.assign({}, PG.RUNWAY_DEF, e), toW = poly => poly.map(q => F.toWorld(q[0], q[1]));
      reline(id + ':box', toW(PG.runwayBox(r, 0)), true, LIFT + 0.06);
      reline(id + ':shoulder', toW(PG.runwayBox(r, PG.runwayShoulder(r))), true, LIFT + 0.04);
      // the way out (the taxi points, the stand) moved and the strip did not: that strip's pattern, re-derived from
      // the record's site in the world over the composed one (its parked aeroplanes, the stand's ground)
      const i = O.runways.findIndex(q => q.id === id), A = O.aerodromes[i], R0 = O.runways[i];
      const same = before && before.c && e.c && before.c[0] === e.c[0] && before.c[1] === e.c[1] && before.len === e.len && before.hdg === e.hdg;
      if (o.editing() && A && same && SITE.sitePattern && window.PATTERN_VIS) {
        const old = G.runways.children.find(c => c.name === 'pattern:' + id);
        try {
          const S = PG.runwaySite(r, F) || {}, C = R0.site || {};
          if (C.parked) S.parked = C.parked;
          if (S.stand) S.stand.elev = C.stand && C.stand.x === S.stand.x && C.stand.z === S.stand.z ? C.stand.elev : +heightAt(S.stand.x, S.stand.z).toFixed(2);
          const pv = window.PATTERN_VIS.buildPatternVis(THREE, SITE.sitePattern(A, S), (x, z) => heightAt(x, z), { patternPath: SITE.patternPath, siteRunway: SITE.siteRunway, aero: A });
          const grp = pv.group || pv; if (pv.setLayers) pv.setLayers({ graph: true, slope: true, targets: true }); grp.name = 'pattern:' + id;
          if (old) { G.runways.remove(old); old.traverse(m => { if (m.geometry && !m.userData.sharedGeo) m.geometry.dispose(); }); }
          G.runways.add(grp);
        } catch (err) {}
      }
    } else if (layer === 'sounds') {
      soundMarks(e);   // G1656: its pin and rings follow the hand
    } else if (layer === 'objects' && before && isFinite(+e.x) && isFinite(+e.z)) {
      // a prop, a tree, a billboard, an aeroplane: its built group carried (the ground's rise with it, its `y` kept)
      const h = HOUSES.get('ob:' + id);
      if (h && h.grp) {
        const a = F.toWorld(+before.x, +before.z), b = F.toWorld(+e.x, +e.z);
        const dy = typeof e.y === 'number' ? e.y - (typeof before.y === 'number' ? before.y : e.y) : O.terrainAt(b[0], b[1]) - O.terrainAt(a[0], a[1]);
        carry(h.grp, b[0] - a[0], dy, b[1] - a[1]); moved++;
      }
    } else if (layer === 'sites' && before && e.at && before.at) {
      // a site: each item's built groups (the house, its dressed lot) and its foot carried by the item's own delta
      const SFb = PG.siteFrame(before), SFn = PG.siteFrame(e);
      for (const c of O.records.items) {
        if (c.site !== id) continue;
        const itn = (e.items || []).find(q => q.id === c.item), itb = (before.items || []).find(q => q.id === c.item);
        if (!itn || !itb) continue;
        const a = F.toWorld(...SFb.toLocal(itb.x || 0, itb.z || 0)), b = F.toWorld(...SFn.toLocal(itn.x || 0, itn.z || 0));
        const dx = b[0] - a[0], dz = b[1] - a[1], dy = O.terrainAt(b[0], b[1]) - O.terrainAt(a[0], a[1]);
        const h = HOUSES.get(c.id);
        if (h) for (const g of [h.grp].concat(h.extra || [])) { carry(g, dx, dy, dz); moved++; }
        const foot = G.plots.children.find(q => q.name === 'item:' + c.id); if (foot) carry(foot, dx, 0, dz);
      }
      const fh = HOUSES.get('sf:' + id);
      if (fh) { const a = F.toWorld(before.at.x, before.at.z), b = F.toWorld(e.at.x, e.at.z); for (const g of [fh.grp].concat(fh.extra || [])) carry(g, b[0] - a[0], 0, b[1] - a[1]); }
    }
    if (moved && typeof propInstTouch === 'function') propInstTouch();
    if (!moveHandles(e)) buildHandles();
    stats.previewMs = performance.now() - t0;
  }

  // ---- the ghost ---------------------------------------------------------------------
  let ghostObj = null;
  function ghost(feature, ok) {
    if (ghostObj) { G.ghost.remove(ghostObj); ghostObj.geometry.dispose(); ghostObj.material.dispose(); ghostObj = null; }
    if (!feature) return null;
    const pts = worldPts(feature);
    if (pts.length < 1) return null;
    const closed = !!feature.poly && pts.length >= 3;
    const geo = new THREE.BufferGeometry();
    if (pts.length === 1) { const p = pts[0], h = heightAt(p[0], p[1]); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([p[0], h, p[1], p[0], h + 6, p[1]]), 3)); }
    else geo.setAttribute('position', new THREE.BufferAttribute(groundLoop(pts, closed, LIFT + 0.1), 3));
    const mat = new THREE.LineBasicMaterial({ userData: { progOwner: 'town / premises editor / ghost outline' }, color: ok === false ? 0xff5a5a : ok === 'warn' ? 0xe8c15a : 0x6fd08c, transparent: true, opacity: 0.85, depthTest: false });
    ghostObj = new THREE.Line(geo, mat); ghostObj.renderOrder = 10;
    G.ghost.add(ghostObj);
    return ghostObj;
  }

  // ---- THE PLACER'S GHOST (G2914): the picked model under the cursor, on the composed ground (tilted to it unless level),
  // its turn and scale; the scatter's radius as a ring. Built once per key (propMesh: the model's own meshes, not a record)
  let ghostM = null, ghostKey = null, ghostRing = null;
  function ghostModel(sp) {
    if (ghostRing) { G.ghost.remove(ghostRing); ghostRing.geometry.dispose(); ghostRing.material.dispose(); ghostRing = null; }
    if (!sp || !sp.key) { if (ghostM) { G.ghost.remove(ghostM); ghostM = null; ghostKey = null; } return null; }
    if (ghostKey !== sp.key) {
      if (ghostM) G.ghost.remove(ghostM);
      ghostM = typeof propMesh === 'function' ? propMesh(THREE, sp.key) : null; ghostKey = sp.key;
      if (ghostM) { ghostM.name = 'ghost:' + sp.key; ghostM.traverse(m => { m.castShadow = false; }); G.ghost.add(ghostM); }
    }
    if (ghostM) {
      ghostM.position.set(sp.x, heightAt(sp.x, sp.z), sp.z); ghostM.rotation.set(0, sp.yaw || 0, 0); ghostM.scale.setScalar(sp.s > 0 ? sp.s : 1);
      if (!sp.level) tiltToGround(ghostM, (x, z) => heightAt(x, z), sp.x, sp.z, sp.yaw || 0);
    }
    if (sp.r > 0) {
      const pts = []; for (let k = 0; k < 48; k++) { const a = k / 48 * Math.PI * 2; pts.push([sp.x + Math.cos(a) * sp.r, sp.z + Math.sin(a) * sp.r]); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(groundLoop(pts, true, LIFT + 0.1), 3));
      ghostRing = new THREE.Line(geo, MATLIB.make(THREE, 'line', { color: 0x5fd4e8, transparent: true, opacity: 0.85, depthTest: false }, 'town / premises editor / scatter ring')); ghostRing.renderOrder = 10;
      G.ghost.add(ghostRing);
    }
    return ghostM;
  }
  // ---- THE OBSTACLES (G433, the user: "hitbox for static car props ... audit hitboxes for everything
  // ... no more than 1 meter discrepancy with the visual mesh"): everything this renderer stands in
  // the GAME is registered with the world's registry (29_obstacles.js) as a column grid rasterised
  // from the very meshes drawn - a house with its deck, its people and its yard props at 1 m cells,
  // a prop, a car, a parked aeroplane at 0.5 m - and taken down with it. The bench registers nothing
  // (its world flies nothing). The traffic's cars move theirs every tick (TRAFFIC_HITBOX; the cost is
  // a re-bin when a car crosses a 64 m line - nothing the frame sees).
  const TRAFFIC_HITBOX = true;
  const OBS = () => (o.game && world && world.obstacles && typeof OBSTACLES !== 'undefined') ? world.obstacles : null;
  const HIT_SKIP = /^(hitbox:|smoke|aoskirt)/;
  const OBST_IDS = new Set();
  const STATS_HIT = { base: 0, walk: 0 };   // G844: registrations over a worker's shape0 / whole walks
  // (G844: a group the house worker rasterised - userData.shape0, its own bags - walks only what the page added: its props)
  function shapeOf(grp, cell, prep) {   // (prep, WS-632: the soup and the frame, not rasterised - hitBankStep slices the raster)
    const base = grp.userData.shape0 && grp.userData.shape0.cell === cell ? grp.userData.shape0 : null, skip = base ? grp.userData.bagMeshes : null;
    grp.updateMatrixWorld(true);
    const e = grp.matrixWorld.elements, yaw = Math.atan2(e[8], e[0]), px = e[12], py = e[13], pz = e[14];
    const inv = new THREE.Matrix4().makeRotationY(yaw).setPosition(px, py, pz).invert();
    const pos = [], idx = [], M = new THREE.Matrix4(), v = new THREE.Vector3();
    const walk = obj => {
      if (obj.isLOD) { const l0 = obj.levels.length ? obj.levels[0].object : null; if (l0) walk(l0); return; }   // the full level only
      if (skip && skip.has(obj)) return;   // (G844: the build's own bags, in the worker's shape0 already)
      // an INSTANCED prop (props.js proxy, G934) has no meshes: its full level's geometry at the proxy's matrix, as the
      // LOD's level 0 would have been
      const full = typeof propInstFull === 'function' ? propInstFull(obj) : undefined;
      if (full) { for (let i = 0; i < full.dgeos.length; i++) addMesh(full.dgeos[i], full.dmats[i], obj.matrixWorld); return; }
      if (obj.isMesh && obj.geometry && obj.geometry.attributes.position && !HIT_SKIP.test(obj.name || '')) addMesh(obj.geometry, obj.material, obj.matrixWorld);
      for (const c of obj.children) walk(c);
    };
    function addMesh(geometry, mt, matrixWorld) {
      {
        // smoke, skirts, glows; and (WS-131) a bag that IS the world's ground (userData.hitGround: a slipway's deck, cut into
        // world.terrainH) - the wheels roll on the terrain, a 1 m column grid of a slope would be a staircase over it
        const ghost = mt && ((mt.transparent && (mt.opacity < 0.5 || mt.depthWrite === false)) || (mt.userData && mt.userData.hitGround === true));
        if (!ghost) {
          M.multiplyMatrices(inv, matrixWorld);
          const P = geometry.attributes.position, base = pos.length / 3;
          let y0 = Infinity, y1 = -Infinity;
          // the arrays read directly (G591: three's per-vertex accessors were 1.3 s of the roll-out's 150 items), the
          // same arithmetic as applyMatrix4 (its w divide included), so the raster is the same bits
          if (!P.isInterleavedBufferAttribute && !P.normalized && P.itemSize === 3) {
            const A = P.array, m = M.elements, n = P.count;
            for (let i = 0; i < n; i++) {
              const x = A[i * 3], y = A[i * 3 + 1], z = A[i * 3 + 2], w = 1 / (m[3] * x + m[7] * y + m[11] * z + m[15]);
              const X = (m[0] * x + m[4] * y + m[8] * z + m[12]) * w, Y = (m[1] * x + m[5] * y + m[9] * z + m[13]) * w, Z = (m[2] * x + m[6] * y + m[10] * z + m[14]) * w;
              pos.push(X, Y, Z); if (Y < y0) y0 = Y; if (Y > y1) y1 = Y;
            }
          } else for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M); pos.push(v.x, v.y, v.z); if (v.y < y0) y0 = v.y; if (v.y > y1) y1 = v.y; }
          if (y1 - y0 < 0.15) pos.length = base * 3;                                              // a flat thing (a lot patch, a slab) is the ground's
          else { const I = geometry.index; if (I && !I.isInterleavedBufferAttribute) { const IA = I.array; for (let i = 0; i < I.count; i++) idx.push(base + IA[i]); } else if (I) for (let i = 0; i < I.count; i++) idx.push(base + I.getX(i)); else for (let i = 0; i < P.count; i++) idx.push(base + i); }
        }
      }
    }
    walk(grp);
    if (!idx.length && !base) return null;
    if (prep) return { pos, idx, base, cell, px, py, pz, yaw };
    const shape = OBSTACLES.rasterise(pos, idx, cell, base ? { base } : undefined);
    if (base) STATS_HIT.base++; else STATS_HIT.walk++;
    return shape ? { x: px, z: pz, yaw, y0: py, shape } : null;
  }
  // a prop's bytes may still be on the wire (props.js propPending) and a parked aeroplane's holder
  // fills when its capture lands: a group not ready is queued and registered by the first tick that
  // finds its full level standing; `then(id)` tells the caller (the traffic keeps the id to move it)
  const PENDING_HIT = [], HIT_SHARE = new Map();
  function hitReady(grp) {
    let meshes = 0, pending = false;
    const walk = obj => { if (obj.userData && obj.userData.propPending) pending = true;
      if (obj.userData && obj.userData.propInst && typeof propInstFull === 'function') { const f = propInstFull(obj); if (f) meshes += f.dgeos.length; else pending = true; return; }   // G934: a proxy is ready when its bytes are
      if (obj.isLOD) { const l0 = obj.levels.length ? obj.levels[0].object : null; if (l0) walk(l0); return; } if (obj.isMesh) meshes++; for (const c of obj.children) walk(c); };
    walk(grp);
    return !pending && meshes > 0;
  }
  // A PARKED AEROPLANE'S HITBOX FROM ITS SPEC (G1060, the user: "the hitbox of the wing of the cub is a few
  // centimeters too long compared to the wing mesh ... you have literal parameters like wingspan, chord and incidence
  // ... and you also have the original cage, for the fuselage at least"): the 0.5 m raster let a wingtip's cell
  // overhang the tip by up to a cell (15 cm on the Cub, 50 on the 172). OBSTACLES.aircraftShape cuts convex pieces
  // from the physics frame of the build's own spec (the wing's loft rows, the tail's stations, the cage, the struts,
  // the wheels, the engines) and carries them into this object's frame the way the capture was carried; ~30 ms, once
  // per key (every placement of a key shares it). Anything it cannot stand (no capture record, no mains: a float
  // plane) keeps the raster below.
  const AIR_SHAPES = new Map();
  function aircraftOf(grp) {
    const PK = window.PARKED, key = grp.userData && grp.userData.parkedKey;
    const rec = PK && PK.records && key ? PK.records[key] : null;
    const spec = rec && (rec.spec || rec.shapeSpec), vis = rec && (rec.vis || rec.shapeVis);   // G1063: a cooked record carries its shape's inputs
    if (!spec || !vis || !OBSTACLES.aircraftShape) return null;
    let lod = null; grp.traverse(o => { if (!lod && o.userData && o.userData.stance) lod = o; });
    if (!lod) return null;
    let shape = AIR_SHAPES.get(key);
    if (shape === undefined) { shape = OBSTACLES.aircraftShape(spec, OBSTACLES.parkedDrawn(vis, lod.userData.stance)) || null; AIR_SHAPES.set(key, shape); }
    if (!shape) return null;
    grp.updateMatrixWorld(true);
    const e = grp.matrixWorld.elements;
    return { x: e[12], z: e[14], yaw: Math.atan2(e[8], e[0]), y0: e[13], shape };
  }
  // WS-190 (the user 7 Dec: the floats' contact buoys "with realistic collision boxes"): AN ITEM THAT PUBLISHES ITS OWN
  // PIECES - stats.hit, the convex pieces of a pro pier or float in its own frame (_marine_gen.js), cut from the numbers its
  // meshes are - stands as OBSTACLES.pieces (the parked aeroplanes' exact shape) in place of the 1 m raster, which stood a
  // 0.24 m fender or a 0.44 m pile as a whole 1 m column. Its frame is the raster's: the group's place and turn.
  function piecesOf(grp) {
    const list = grp.userData.hitPieces;
    if (!list || !list.length || !OBSTACLES.pieces) return null;
    const shape = OBSTACLES.pieces(list);
    if (!shape) return null;
    grp.updateMatrixWorld(true);
    const e = grp.matrixWorld.elements;
    return { x: e[12], z: e[14], yaw: Math.atan2(e[8], e[0]), y0: e[13], shape };
  }
  // CAR-SHAPE (16 Dec 2026): A VEHICLE'S CELL IS 7 CM (OBSTACLES.propCell), wherever it stands - by a house, in a lot, placed by
  // the editor, on the road. One rule, here, read from the model's own name (props.js propPlace 'prop:<key>'; a traffic car's
  // hitShare is its key); the callers keep their 0.5 m (their lines are lifted and hashed by the premises cook)
  const vehCell = (grp, cell) => { const ud = grp.userData, m = /^prop:(.+)$/.exec(grp.name || ''), k = (ud && ud.hitShare) || (m && m[1]); return k && OBSTACLES.propCell(k) < cell ? OBSTACLES.propCell(k) : cell; };
  function hitAdd(grp, tag, cell, then, pre) {
    const R = OBS(); if (!R || !grp) return 0;   // (pre, WS-632: shapeOf's answer made in slices - an object, or null for none)
    cell = vehCell(grp, cell || 0.5);
    if (!hitReady(grp)) { PENDING_HIT.push({ grp, tag, cell: cell || 0.5, then }); return 0; }
    let air = null;
    if (tag === 'item' && grp.userData && grp.userData.hitPieces) try { air = piecesOf(grp); } catch (e) { console.warn('obstacle: the pieces of an item', e && e.message); }
    if (tag === 'aircraft') try { air = aircraftOf(grp); } catch (e) { console.warn('obstacle: the spec hitbox of', grp.userData && grp.userData.parkedKey, e && e.message); }
    // (G2917; the user's 274 cars on an island road: "changing the traffic amount freezes it for a while - maybe 3 minutes")
    // a group that names a SHARED shape (a traffic car: the model at the origin, untilted, unscaled) rasterises its model
    // once - the raster is in the group's own frame and the registry only reads it; each car its own place and turn
    const sk = grp.userData && grp.userData.hitShare ? tag + '|' + grp.userData.hitShare + '|' + (cell || 0.5) : null;
    let shared = null;
    if (sk && HIT_SHARE.has(sk)) { grp.updateMatrixWorld(true); const e = grp.matrixWorld.elements; shared = { x: e[12], z: e[14], yaw: Math.atan2(e[8], e[0]), y0: e[13], shape: HIT_SHARE.get(sk) }; }
    try { const s = shared || air || (pre !== undefined ? pre : shapeOf(grp, cell || 0.5)); if (!s) return 0; if (sk && !shared) HIT_SHARE.set(sk, s.shape); s.tag = tag; const id = R.add(s); (grp.userData.obst = grp.userData.obst || []).push(id); OBST_IDS.add(id); if (then) then(id); return id; }
    catch (e) { console.warn('obstacle', tag, e && e.message); return 0; }
  }
  // WS-632 (A0 25 Dec; Perf Lead's home start: the town queue's last ~4 s ran +15 to +70 ms a frame over its 3 ms bank):
  // IN FLIGHT, THE REGISTRATIONS ARE ON THE STREAM'S BANK. The premises' tick registered one ready obstacle EVERY frame,
  // outside the bank - a house's raster is tens of ms, a parked aeroplane's ~0.8 s - and the late items' props land
  // together as the queue ends: a registration a frame, back to back. Now, in flight (the tick's call, the game, no editor,
  // no loading slice, the stream told where the aircraft is), the ready one NEAREST the aircraft goes first; within
  // HITBANK.near m (10 s of travel at its ground speed, never under 120 m: hitNearR) it registers whatever the bank (a building is solid before the aircraft can reach it: GATE HITBOX), farther
  // only while the stream's bank (STREAM.bank: one bank a frame for the builds and their after-work) is positive, and its
  // cost is taken off it - the debt at most HITBANK.debt ms, so one aeroplane's raster does not hold the town for seconds.
  // The bank is credited once a frame: by the stream when it runs (S.cf), else here. The loading (its prewarm, its settle
  // slices), the editor, the benches and the shed (no stream yet: GATE HOUSEWORKER's ticks) keep the old walk.
  //   ?hitbank=0   the old walk in flight too (the A/B)        ?hitnear=<m>   the near radius's floor (default 120 m)
  const HITBANK = { on: !(typeof location !== 'undefined' && /[?&]hitbank=0(?:&|$)/.test(location.search || '')),
    floor: (m => (m ? +m[1] : 120))(typeof location !== 'undefined' && /[?&]hitnear=([0-9.]+)/.exec(location.search || '')), secs: 10, near: 120,
    debt: 48, must: 0, banked: 0, ms: 0, worst: 0,
    slice: !(typeof location !== 'undefined' && /[?&]hitslice=0(?:&|$)/.test(location.search || '')), sliceMs: 4, tris: 64, job: null, sliced: 0, tickAt: -1e9 };
  const hitFlight = () => HITBANK.on && o.game && !(o.editing && o.editing()) && !(typeof window !== 'undefined' && window.FLYDIY_SLICE) && isFinite(STREAM.ax);
  // (the stream leaves the registration to the tick only while the tick runs: render_world ticks the premises when they have
  //  life, traffic, trams, animals or a town - without, the stream's after-work registers as before)
  const hitByTick = () => hitFlight() && performance.now() - HITBANK.tickAt < 500;
  const hitDist = grp => { const e = grp.matrixWorld.elements; return Math.hypot(e[12] - STREAM.ax, e[14] - STREAM.az); };
  // THE BIG RASTERS IN SLICES (A0: "the 0.8 s one can't be one frame anywhere, bank or not"): a walked soup (shapeOf's path -
  // not a shared car's, an aeroplane's or an item's own pieces, which hitAdd takes whole) is prepared once (shapeOf's walk) and
  // rasterised HITBANK.tris triangles at a time (OBSTACLES.rasterTris) until a frame's slice is spent - HITBANK.sliceMs when it
  // is near, else what the bank holds - then handed to hitAdd as made: the shape shapeOf would have made, bit for bit.
  function hitSliceable(q) {
    const g = q.grp, ud = g.userData || {};
    if (q.tag === 'aircraft' || (q.tag === 'item' && ud.hitPieces)) return false;
    const cell = vehCell(g, q.cell || 0.5), sk = ud.hitShare ? q.tag + '|' + ud.hitShare + '|' + cell : null;
    return !(sk && HIT_SHARE.has(sk));
  }
  function hitJobRun(J, budget) {
    const t0 = performance.now(), R = J.R;
    let done = !R;
    while (!done) { done = OBSTACLES.rasterTris(R, R.t + HITBANK.tris); if (performance.now() - t0 >= budget) break; }
    J.frames++;
    if (!done) return false;
    const P = J.P, shape = R ? OBSTACLES.rasterEnd(R) : null;
    if (P.base) STATS_HIT.base++; else STATS_HIT.walk++;
    hitAdd(J.q.grp, J.q.tag, J.q.cell, J.q.then, shape ? { x: P.px, z: P.pz, yaw: P.yaw, y0: P.py, shape } : null);
    if (J.frames > 1) HITBANK.sliced++;
    return true;
  }
  function hitBankStep() {
    const S = STREAM;
    if (S.cf !== freezeTick) { S.cf = freezeTick; S.bank = Math.min(S.cap, S.bank + S.budget); }
    HITBANK.near = hitNearR(S.av, HITBANK.floor, HITBANK.secs);
    const t = performance.now();
    let J = HITBANK.job, must = false;
    if (J && !J.q.grp.parent) J = HITBANK.job = null;   // (torn down mid-raster)
    if (J) {
      must = hitDist(J.q.grp) <= HITBANK.near;
      if (!must && !(S.bank > 0)) return;
    } else {
      for (let i = PENDING_HIT.length - 1; i >= 0; i--) if (!PENDING_HIT[i].grp.parent) PENDING_HIT.splice(i, 1);   // torn down before it landed
      if (!PENDING_HIT.length) return;
      const c = [];
      for (let i = 0; i < PENDING_HIT.length; i++) c.push({ i, d: hitDist(PENDING_HIT[i].grp) });
      c.sort((a, b) => a.d - b.d || b.i - a.i);   // (a tie: the later first, as the old walk from the end)
      const pick = hitPickNext(c, i => hitReady(PENDING_HIT[i].grp), HITBANK.near, S.bank);
      if (!pick) return;
      const q = PENDING_HIT[pick.i]; PENDING_HIT.splice(pick.i, 1); must = pick.must;
      if (!HITBANK.slice || !hitSliceable(q)) hitAdd(q.grp, q.tag, q.cell, q.then);
      else {
        const P = shapeOf(q.grp, vehCell(q.grp, q.cell || 0.5), true);
        J = HITBANK.job = { q, P, R: P ? OBSTACLES.rasterBegin(P.pos, P.idx, P.cell, P.base ? { base: P.base } : undefined) : null, frames: 0 };
        if (!P) { HITBANK.job = null; hitAdd(q.grp, q.tag, q.cell, q.then, null); J = null; }
      }
      if (must) HITBANK.must++; else HITBANK.banked++;
    }
    if (J) { const used = performance.now() - t, budget = Math.max(0.5, (must ? HITBANK.sliceMs : Math.min(HITBANK.sliceMs, S.bank)) - used); if (hitJobRun(J, budget)) HITBANK.job = null; }
    const ms = performance.now() - t;
    S.bank = Math.min(S.bank, Math.max(S.bank - ms, -HITBANK.debt));
    HITBANK.ms += ms; if (ms > HITBANK.worst) HITBANK.worst = ms;
  }
  function hitPendingStep(fromTick) {
    if ((!PENDING_HIT.length && !HITBANK.job) || sliceSpent()) return;   // (G1075: the settle's slice spent - the next call)
    if (fromTick && hitFlight()) return hitBankStep();
    if (HITBANK.job) { PENDING_HIT.push(HITBANK.job.q); HITBANK.job = null; }   // (out of flight mid-raster: the old walk takes it whole)
    for (let i = PENDING_HIT.length - 1; i >= 0; i--) {
      const q = PENDING_HIT[i];
      if (!q.grp.parent) { PENDING_HIT.splice(i, 1); continue; }     // torn down before it landed
      if (!hitReady(q.grp)) continue;
      PENDING_HIT.splice(i, 1);
      hitAdd(q.grp, q.tag, q.cell, q.then);
      // G680: ONE A TICK. A parked aeroplane's full level at 0.5 m is ~0.8 s of rasterising, and the three Jolene
      // captures landing together (G682's batch) registered in one tick: a 2.5 s task. The next waits for the next tick.
      return;
    }
  }
  function hitDrop(grp) {
    const R = OBS(); if (!R || !grp) return;
    grp.traverse(g => { if (g.userData && g.userData.obst) { for (const id of g.userData.obst) { R.remove(id); OBST_IDS.delete(id); } g.userData.obst = null; } });
  }
  // ---- the houses: the generator on every sown plot, two per tick, cached ---------------
  const HOUSES = new Map();     // plot id -> { seed, grp, tris }
  const queue = [];
  function tiltToGround(obj, g, x, z, ry) {
    const e = 0.12;
    const gx = (g(x + e, z) - g(x - e, z)) / (2 * e), gz = (g(x, z + e) - g(x, z - e)) / (2 * e);
    const n = new THREE.Vector3(-gx, 1, -gz).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
    obj.quaternion.copy(q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry || 0)));
  }
  // the village bench's placeBuilt, less the point lights and the lot patch
  // WS-140 (the user: "the meteo station is too dark ... we may need to put some snow on top of this too"): THE SNOW ON
  // A BUILDING is the ground's - world.snowAt (a snow surface the record laid, or the island's snow class), read round
  // the item's foot: a quick look first (the centre and 8 points at 20 m: no snow there, 0, and nothing measured), then
  // two rings at its bags' bounding radius + 4 m and x 1.6 (the ground round it, not the pad it stands on): the snowy
  // fraction. ?bsnow=0 (or window.RENDER_PREMISES_SNOW = false before the build) turns it off.
  const BSNOW_OFF = typeof location !== 'undefined' && /[?&]bsnow=0\b/.test(location.search || '');
  function snowRound(grp, x, z) {
    if (BSNOW_OFF || (typeof window !== 'undefined' && window.RENDER_PREMISES_SNOW === false) || !world || typeof world.snowAt !== 'function') return 0;
    let q = world.snowAt(x, z);
    for (let i = 0; i < 8; i++) q += world.snowAt(x + 20 * Math.cos(i * Math.PI / 4), z + 20 * Math.sin(i * Math.PI / 4));
    if (!q) return 0;
    let r = 4;
    for (const m of grp.children) { const g = m.isMesh && m.geometry; if (!g) continue; if (!g.boundingSphere) g.computeBoundingSphere(); if (g.boundingSphere) r = Math.max(r, g.boundingSphere.center.length() + g.boundingSphere.radius); }
    let n = 0, s = 0;
    for (const rr of [r + 4, (r + 4) * 1.6]) for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; n++; s += world.snowAt(x + rr * Math.cos(a), z + rr * Math.sin(a)); }
    const f = s / n;
    return f < 0.2 ? 0 : Math.min(1, (f - 0.2) / 0.5);
  }
  function placeBuilt(parent, house, built, F, HG) {
    const grp = new THREE.Group();
    const w = O.frame.toWorld(house.x, house.z);
    grp.position.set(w[0], house.y, w[1]);
    grp.rotation.y = house.yaw + O.frame.yaw;
    for (const k of (built.BAGS || HG.BAGS)) if (built.bags[k] && F.MAT[k]) { built.bags[k].mesh(grp, F.MAT[k]); if (k === 'glass' && HG === window.MARINE_GEN && F.MAT[k].emissive) { F.MAT[k].userData.lampGlass = 0.6; LAMPS.lens.add(F.MAT[k]); } }
    if (built.bags.smoke && F.MAT.smoke) { const sm = built.bags.smoke.mesh(grp, F.MAT.smoke); if (sm) { sm.renderOrder = 10; sm.castShadow = false; sm.receiveShadow = false; } }
    grp.userData.bagMeshes = new Set(grp.children);   // G844: the build's own bags (a worker's shape0 has them already)
    const st = built.stats, g = st.ground;
    // a sports ground's grass (G393): the lot patch's record in the item's frame, over its flat turf
    if (st.turf && typeof LOT_GROUND !== 'undefined' && LOT_GROUND) LOT_GROUND.mesh(THREE, grp, st.turf, null);
    const PR = propReg(), pp = (typeof propPlace === 'function') ? propPlace : null;
    if (PR && pp) {
      if (st.pier) for (const m of st.pier.modules.concat(st.pier.boats)) if (PR.props[m.key]) grp.add(pp(THREE, m.key, m.x, m.z, m.ry, m.y));
      // the people and the yard's dressing may be INSTANCED (props.js PROP_INST_REPEAT, AS5b G934: the last argument)
      for (const q of st.people || []) if (PR.props[q.key]) grp.add(pp(THREE, q.key, q.x, q.z, q.ry, q.y, true));
      for (const q of st.yard || []) { if (!PR.props[q.key]) continue; const ob = pp(THREE, q.key, q.x, q.z, q.ry, q.y, true); if (q.on === 'ground' && g) tiltToGround(ob, g, q.x, q.z, q.ry); grp.add(ob); }
      if (st.lit) for (const L of st.lit.lights) if (L.prop && PR.props[L.prop]) grp.add(pp(THREE, L.prop, L.mx, L.mz, L.ry, L.my));
    }
    parent.add(grp);
    // G581: the dirt line is drawn in the house's frame (uDirtTop) against a world height - lift it by where it stands
    if (F && F.SHADE_U && F.SHADE_U.uDirtY0) { grp.updateWorldMatrix(true, false); F.SHADE_U.uDirtY0.value = grp.matrixWorld.elements[13]; }
    // WS-140: SNOW ON TOP - how much of the ground round its foot is snow (the house hook's uSnowK)
    if (F && F.SHADE_U && F.SHADE_U.uSnowK) F.SHADE_U.uSnowK.value = snowRound(grp, w[0], w[1]);
    // G449: the lamps this thing published, for the pool (world positions resolved when first assigned);
    // its finish's lit panes for the day's hand (the base is the generator's lightK, set at build)
    if (st.lit && st.lit.lights) for (const L of st.lit.lights) if (isFinite(L.x) && isFinite(L.y) && isFinite(L.z)) { LAMPS.pub.push({ grp, p: [L.x, L.y, L.z], col: L.col || [1, 0.85, 0.6], k: L.k == null ? 1 : L.k, range: L.range || 10, kind: L.kind }); if (L.prop) LAMPS.glowKeys.add(L.prop); }
    if (F && F.GLASS_U && F.GLASS_U.uLitK && !LAMPS.glass.has(F.GLASS_U.uLitK)) { LAMPS.glass.set(F.GLASS_U.uLitK, F.GLASS_U.uLitK.value); F.GLASS_U.uLitK.value = F.GLASS_U.uLitK.value * LAMPS.on; }
    if (F && F.SMOKE_U) { if (!F.SMOKE_U.uSmokeLit) F.SMOKE_U.uSmokeLit = { value: 1 }; LAMPS.smoke.add(F.SMOKE_U.uSmokeLit); }
    return grp;
  }
  // G830 (C2a): A HOUSE IS ITS GENERATION + ITS PLACEMENT. The generation - placeHouse, the finish, HOUSE_GEN.build
  // (lod 0 and lod 1), the plot's dressing plan and bags - is src/viewer/premises_build.js genHouse, run inline here
  // (R absent) or in the house worker (R its result, unpacked: RemoteBags, the finish's build-written uniforms in
  // R.fin). What follows is the page's: the materials, the meshes, the props, the obstacle.
  function buildHouse(plot, R) {
    const HG = window.HOUSE_GEN;
    if (!window.VILLAGE_GEN || !HG) return null;
    R = R || BLD.genHouse(plot);
    if (!R) return null;
    const house = R.house, built = R.built;
    let F = R.F;
    if (!F) { F = HG.makeFinish(); HG.applyFinish(house.P, F); PB.uniApply(F, R.fin); }
    const grp = placeBuilt(G.houses, house, built, F, HG);
    if (R.shape0) grp.userData.shape0 = R.shape0;   // G844: the worker rasterised its bags
    // G800: its lod 1 (generated with it, under the loading screen), for the far town; the bench keeps none. G591's in-flight
    // stream kept none either ("no merge added to a frame in flight") - LODS-2026-10 gives it its lod 1 too
    // (HLOD.streamLod1; ?streamlod1=0 the A/B's "before"): its build made the lod 1 already (genHouse / the worker) and the
    // far town merges the cell either way - lod 1, ~1 000 triangles a house, where the stream's keep of lod 0 was ~3 000
    // and roofless whenever the roof was not one of its three largest bags
    if (HLOD.lod1 && o.game && (HLOD.streamLod1 || !IN_STREAM) && R.lod1) { try { grp.userData.lod1 = lod1Bags(HG, house.P, F, R.lod1); } catch (e) { console.warn('premises lod 1', plot.id, e && e.message); } }
    hitAdd(grp, 'house', 1.0);
    const D = placeDress(plot, built, R.dress, R.Tv);
    return { grp, tris: built.stats.tris + D.tris, house, built, extra: D.groups, lights: litOf(built) + D.lights };
  }
  // THE DRESSING (v5): the village's own plan functions on the BUILT house - the garden path, the
  // fences (a neighbour's fence is this fence: one edge set for the whole premises), the outbuilding,
  // the car and the boat, and the lot's ground patch reading them all; drawn in the premises frame
  // under G.lots, the outbuilding as a house of its own
  // G830: THE TWO TALLIES (SPREAD, FENCED) ARE THE BUILDER'S (src/viewer/premises_build.js makeBuilder - its header says
  // why they travel with the work); the page reads them here, and syncHouses takes a torn-down plot's edges back
  const PB = window.PREMISES_BUILD;
  // G843: ?pierwater=0 - a house reads the water at the premises' anchor, as before (the A/B's "before")
  const PIER_WATER = !(typeof location !== 'undefined' && /[?&]pierwater=0/.test(location.search || ''));
  const BLD = PB.makeBuilder({ G: window, PG, get O() { return O; }, get rec() { return rec; },
    waterY: () => (world.waterH ? world.waterH(0, 0) : -1e9), size: () => Math.max(W, H), game: !!o.game,
    waterH: (x, z) => (world.waterH ? world.waterH(x, z) : -Infinity), pierWater: PIER_WATER,   // G843: a house reads its zone's water
    get lod1() { return HLOD.lod1; }, get outLod() { return HLOD.outLod; },
    props: { has: k => { const PR = propReg(); return !!(PR && PR.props[k]); } },
    get pp() { return typeof propPlace === 'function'; }, get lotGround() { return !!window.LOT_GROUND; } });
  const FENCED = BLD.S.fenced;
  // THE COOK'S TALLIES (G841, C2c; premises_build.js makeTallies): the island's cook (tools/premises_cook.js, the loader's
  // boot.premCook.places, carried on world.island.places) ships, for the variant this page composed (the town switch: 'town' when
  // Metlakatla stands, 'default' when it is cut), every entry's delta to the village's two tallies in the record's order.
  // An entry then generates on the tallies the cook gave it (its RANK: syncHouses), inline or in the house worker, whatever
  // order the stream asks in - the page dresses as the cook placed, and the house cache's keys hold across stands and
  // across an edit. No cook (another world, a record the cook barely knows: rankQueue) - the live tallies, as before.
  //   ?premtally=0   the live tallies (the A/B's "before")
  const TALLY = (() => {
    try {
      if (typeof location !== 'undefined' && /[?&]premtally=0/.test(location.search || '')) return null;
      const pl = world && world.island && world.island.places;
      const v = pl && pl.variants && pl.variants[(typeof window !== 'undefined' && window.FLYDIY_TOWN && window.FLYDIY_TOWN.all) ? 'town' : 'default'];
      return v && v.tallies ? { list: v.tallies, T: PB.makeTallies(v.tallies), variant: v.name || null } : null;
    } catch (e) { console.warn('premises: the cooked tallies', e && e.message); return null; }
  })();
  let TALLY_ON = false;   // (syncHouses: the ranks took)
  const FENCE_HAND = 0.6;
  let FENCE_F = null;
  function fenceFinish() {
    if (FENCE_F) return FENCE_F;
    const HG = window.HOUSE_GEN;
    // weathered brown boards and the frame's rough timber (the village's G277/G280 rulings)
    const P = Object.assign({}, HG.DEF, { postSet: HG.SET_IDX('post', 'rough'), deckSet: HG.SET_IDX('deck', 'wornwood'), frameAge: 0.8, hand: FENCE_HAND, weather: 0.8 });
    const F = HG.makeFinish();
    HG.applyFinish(P, F);
    F.MAT.deck.color.multiplyScalar(0.5);
    F.MAT.post.color.multiplyScalar(0.6);
    FENCE_F = F;
    return F;
  }
  const litOf = built => (built && built.stats && built.stats.lit && built.stats.lit.lights ? built.stats.lit.lights.length : 0);
  // the fence segments of one plot (or park): generated (premises_build.js genFence: the bags, baked; the scanned
  // stretches as placements) and stood under G.lots; the posts' feet out
  function fenceGroup(segs, T, seed, posts) { return placeFence(BLD.genFence(segs, T, seed, posts)); }
  function placeFence(fr) {
    if (!fr) return null;
    const pp = typeof propPlace === 'function' ? propPlace : null;
    const F = fenceFinish();
    const grp = new THREE.Group(); grp.name = 'fence';
    for (const q of fr.props) { const ob = pp(THREE, 'fence_old', q.x, q.z, q.ry, q.y); ob.scale.x = q.sx; grp.add(ob); }
    for (const k in fr.bags) fr.bags[k].mesh(grp, F.MAT[k]);
    G.lots.add(grp);
    return grp;
  }
  // a plot's dressing, placed: the plan (finishPlot's, on the plot), the fence, the outbuilding as a house of its own,
  // the car and the boat on the ground, tilted to it, and the lot's ground patch (D: premises_build.js genDress)
  function placeDress(plot, built, D, Tv) {
    const HG = window.HOUSE_GEN, PR = propReg(), pp = typeof propPlace === 'function' ? propPlace : null;
    const out = { groups: [], tris: 0, lights: 0 };
    if (!D || !D.ok) return out;
    const fg = placeFence(D.fence);
    if (fg) out.groups.push(fg);
    if (D.out && plot.out) {
      try {
        let F2 = D.out.F;
        if (!F2) { F2 = HG.makeFinish(); HG.applyFinish(plot.out.P, F2); PB.uniApply(F2, D.out.fin); }
        const b2 = D.out.built; plot.out.built = b2;
        const og = placeBuilt(G.houses, plot.out, b2, F2, HG); if (D.out.shape0) og.userData.shape0 = D.out.shape0; hitAdd(og, 'outbuilding', 1.0);
        // LODS-2026-10: an outbuilding built at lod 1 (outLod) is its own far mesh - banded on it, as a house's lod 1 (it
        // took detailOf's three largest bags and a box: "not the same color at all")
        if (HLOD.lod1 && o.game && (HLOD.streamLod1 || !IN_STREAM) && HLOD.outLod) { try { og.userData.lod1 = lod1Bags(HG, plot.out.P, F2, b2); } catch (e) { console.warn('premises outbuilding lod 1', plot.id, e && e.message); } }
        out.groups.push(og); out.tris += b2.stats.tris; out.lights += litOf(b2);
      } catch (e) { console.warn('premises outbuilding', plot.id, e && e.message); plot.out = null; }
    }
    const h = Tv.h;
    const grp = new THREE.Group(); grp.name = 'yard:' + plot.id;
    // THE LOT SLAB (G401): a commercial car park or an official forecourt in weathered concrete, its
    // bay lines, and the cars in the bays - the composer's per category (VILLAGE_GEN.planLot)
    if (plot.lot && plot.lot.kind === 'concrete' && plot.lot.poly) { const sl = slabMesh(plot.lot, h); if (sl) grp.add(sl); }
    const lotCars = plot.lot && plot.lot.cars ? plot.lot.cars : [];
    for (const c of [plot.car, plot.boat].concat(lotCars)) if (c && pp && PR && PR.props[c.key]) {
      const ob = pp(THREE, c.key, c.x, c.z, c.ry, c.y); tiltToGround(ob, h, c.x, c.z, c.ry); grp.add(ob);
      hitAdd(ob, plot.boat === c ? 'boat' : 'car', 0.5);
      if (plot.boat !== c) printAdd(ob, c.key);   // (G3543: its print on the ground)
    }
    if (D.lot && window.LOT_GROUND) {
      try { window.LOT_GROUND.mesh(THREE, grp, D.lot, () => { if (o.onBuilt) o.onBuilt(0, queue.length); }); }
      catch (e) { console.warn('premises lot', plot.id, e && e.message); }
    }
    G.lots.add(grp); out.groups.push(grp);
    return out;
  }
  // THE SLAB (G401): a polygon of weathered concrete laid on the terrain in 1 m cells (the site set
  // `cracked`, diff + normal + roughness), a hair over the ground with a polygon offset so it wins
  // the depth fight with the lot patch, and its bay lines as thin white quads over it
  let SLAB_MAT = null, BAY_MAT = null;
  function slabMesh(lot, h) {
    const S = texSets().cracked; if (!S || !S.diff) return null;
    if (!SLAB_MAT) {
      const tex = (img, srgb) => { const t = new THREE.Texture(img); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; const ok = () => { t.needsUpdate = true; if (o.onBuilt) o.onBuilt(0, 0); }; if (img.complete && img.naturalWidth) t.needsUpdate = true; else img.addEventListener('load', ok); return t; };
      SLAB_MAT = new THREE.MeshStandardMaterial({ userData: { progOwner: 'town / lots / concrete slab' }, color: 0xb4b0a8, roughness: 0.95, metalness: 0, map: tex(S.diff, true), normalMap: S.nor ? tex(S.nor, false) : null, roughnessMap: S.rough ? tex(S.rough, false) : null,
                                                  polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
      BAY_MAT = new THREE.MeshStandardMaterial({ userData: { progOwner: 'town / lots / bay lines' }, color: 0xe8e6de, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
    }
    const tile = S.tile || 2.8, poly = lot.poly;
    // the polygon is a rectangle in the plot's frame: a grid along its own two edges
    const a = poly[0], b = poly[1], d = poly[3];
    const ex = [b[0] - a[0], b[1] - a[1]], ez = [d[0] - a[0], d[1] - a[1]];
    const nx = Math.max(1, Math.ceil(Math.hypot(ex[0], ex[1]) / 1.0)), nz = Math.max(1, Math.ceil(Math.hypot(ez[0], ez[1]) / 1.0));
    const pos = [], uv = [], idx = [];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const u = i / nx, v = j / nz, x = a[0] + ex[0] * u + ez[0] * v, z = a[1] + ex[1] * u + ez[1] * v;
      pos.push(x, h(x, z) + 0.035, z); uv.push(x / tile, z / tile);
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const q = j * (nx + 1) + i; idx.push(q, q + nx + 1, q + 1, q + 1, q + nx + 1, q + nx + 2); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
    geo.setIndex(idx); geo.computeVertexNormals();
    const g = new THREE.Group(); g.name = 'slab';
    const m = new THREE.Mesh(geo, SLAB_MAT); m.receiveShadow = true; m.castShadow = false; m.renderOrder = 2; g.add(m);
    if (lot.bays && lot.bays.length) {
      const bp = [], bi = [];
      for (const [p0, p1] of lot.bays) {
        const dx = p1[0] - p0[0], dz = p1[1] - p0[1], L = Math.hypot(dx, dz) || 1, nx2 = -dz / L * 0.06, nz2 = dx / L * 0.06;
        const k = bp.length / 3;
        for (const [x, z] of [[p0[0] - nx2, p0[1] - nz2], [p1[0] - nx2, p1[1] - nz2], [p1[0] + nx2, p1[1] + nz2], [p0[0] + nx2, p0[1] + nz2]]) bp.push(x, h(x, z) + 0.05, z);
        bi.push(k, k + 2, k + 1, k, k + 3, k + 2);
      }
      const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(bp), 3)); bg.setIndex(bi); bg.computeVertexNormals();
      const bm = new THREE.Mesh(bg, BAY_MAT); bm.renderOrder = 3; bm.castShadow = false; g.add(bm);
    }
    return g;
  }
  // a placed prop or billboard (v5): a prop through propPlace on the composed ground, a billboard
  // through BIG_GEN.billboard with its own finish (the board IS the texture); in the world frame
  function buildObject(ob) {
    const PR = propReg(), pp = typeof propPlace === 'function' ? propPlace : null;
    const w = O.frame.toWorld(ob.x, ob.z), yaw = ob.yaw + O.frame.yaw;
    // THE GROUND IS THE DEFAULT HEIGHT (2026-09-23): the editor writes a prop as { x, z, yaw, dy,
    // on: 'ground' } and no `y` at all, so an authored or hand-placed object stood at y = 0 - the sea.
    // A number in `y` still wins (a thing on a roof, a raft); otherwise it is the composed ground plus
    // the entry's own `dy`.
    const obY = (typeof ob.y === 'number') ? ob.y : (O.terrainAt(w[0], w[1]) + (+ob.dy || 0));
    if (ob.kind === 'prop' && GEN_PROPS[ob.key]) return buildGenProp(ob, w, yaw, obY);   // AFB-0220: a generated prop (the winch)
    if (ob.kind === 'prop') {
      if (!pp || !PR || !PR.props[ob.key]) return null;
      const g = pp(THREE, ob.key, w[0], w[1], yaw, obY, true);   // a repeated key is instanced (G934)
      if (+ob.s > 0 && Math.abs(+ob.s - 1) > 1e-3) g.scale.setScalar(+ob.s);   // (v1.36, G2914: the placer's scale; the instancer reads the proxy's matrix)
      if (ob.on === 'ground') tiltToGround(g, (x, z) => O.terrainAt(x, z), w[0], w[1], yaw);
      G.houses.add(g);
      hitAdd(g, 'prop', 0.5);
      // WS-107 (the user, 29 Nov: "past the ring where shadows are drawn, there's nothing"): a vehicle the editor placed (the cars
      // in front of HOME) wears G3543's print like the yards' and the lots' - the sun map ends ~540 m out. ?vehprints=0: not these
      if (PRINT.veh && VEH_PRINT_KEY.test(ob.key) && !g.userData.propInst) printAdd(g, ob.key);
      // G2893: AN ASSEMBLY's other parts (`with`: the ALMA's fork and dish with its base) - baked in ONE frame, so each stands
      // at the head's own pose; they come and go with it (the entry's `extra`)
      const extra = [], placed = [];
      for (const k of Array.isArray(ob.with) ? ob.with : []) {
        if (!PR.props[k]) continue;
        const g2 = pp(THREE, k, w[0], w[1], yaw, obY, true);
        if (+ob.s > 0 && Math.abs(+ob.s - 1) > 1e-3) g2.scale.setScalar(+ob.s);
        if (ob.on === 'ground') tiltToGround(g2, (x, z) => O.terrainAt(x, z), w[0], w[1], yaw);
        G.houses.add(g2); hitAdd(g2, 'prop', 0.5); extra.push(g2); placed.push(k);
      }
      const ntOf = k => (PR.props[k] && PR.props[k].nt) || 0;
      if (g.userData.propInst) return { grp: g, extra, tris: placed.reduce((a, k) => a + ntOf(k), ntOf(ob.key)), house: ob };   // no meshes of its own: the full level's count
      let tris = 0; for (const G0 of [g].concat(extra)) G0.traverse(m => { if (m.isMesh && m.geometry) { const q = m.geometry; tris += (q.index ? q.index.count : (q.attributes.position ? q.attributes.position.count : 0)) / 3; } });
      return { grp: g, extra, tris: Math.round(tris), house: ob };
    }
    // A PARKED AEROPLANE (G411): src/viewer/parked.js stands the build the key names - captured
    // through the editor at the boot's `parked` step (or now, once that step ran) - as a THREE.LOD
    // with its own ladder; the holder comes back at once and fills when the capture lands
    if (ob.kind === 'aircraft') {
      const PK = window.PARKED;
      if (!PK || !PK.place) return null;
      if (window.GFX && window.GFX.budget && window.GFX.budget().parked === false) return null;   // G1230: a budget without parked aeroplanes builds none
      // MAPREDS-PARKED (the user 6 Dec): on the ground (no `y` of its own) it seats on its own wheels - the pitch and the
      // roll the composed ground under its three feet gives, the entry's `dy` kept; a `y` (a deck, a roof) stands level
      const g = PK.place(THREE, ob.key, w[0], obY, w[1], yaw, typeof ob.y === 'number' ? null : { ground: (x, z) => O.terrainAt(x, z) + (+ob.dy || 0) });
      G.houses.add(g);
      // the holder fills when the capture lands: registered then (step() looks for it)
      hitAdd(g, 'aircraft', 0.5);
      return { grp: g, tris: Math.round(PK.trisOf ? PK.trisOf(g) : 0), house: ob };
    }
    if (ob.kind === 'billboard') {
      const BG = window.BIG_GEN;
      if (!BG || !BG.billboard) return null;
      const c = Math.cos(yaw), sn = Math.sin(yaw);
      const bb = BG.billboard({ key: ob.key, w: ob.w, ground: (x, z) => O.terrainAt(w[0] + x * c + z * sn, w[1] - x * sn + z * c) - obY });
      const F = BG.billboardFinish(ob.key);
      const grp = new THREE.Group(); grp.position.set(w[0], obY, w[1]); grp.rotation.y = yaw;
      for (const k of bb.BAGS) bb.bags[k].mesh(grp, F.MAT[k]);
      if (bb.bags.aoskirt && window.HOUSE_GEN && window.HOUSE_GEN.MAT && window.HOUSE_GEN.MAT.aoskirt) { const sk = bb.bags.aoskirt.mesh(grp, window.HOUSE_GEN.MAT.aoskirt); if (sk) { sk.renderOrder = 5; sk.castShadow = false; sk.receiveShadow = false; } }
      G.houses.add(grp);
      hitAdd(grp, 'billboard', 0.5);
      let tris = 0; grp.traverse(m => { if (m.isMesh && m.geometry) { const q = m.geometry; tris += (q.index ? q.index.count : (q.attributes.position ? q.attributes.position.count : 0)) / 3; } });
      return { grp, tris: Math.round(tris), house: ob };
    }
    return null;
  }
  // AFB-0220 (the user 13 Nov: "THE GLIDER WINCH, installed PERMANENTLY at Jolene on the main runway 13/31"): A GENERATED
  // PROP - an object { kind: 'prop', key: 'gen:winch' } is the glider winch built by its generator (tools/_winch_gen.js,
  // WINCH 2's PBR club look: every material MATLIB.shared's, the 'winch' scope; tools/_winch_weather.js ages it in its own
  // place once it stands), not a baked prop: the editor moves, turns and deletes it like one. Its two files are lazy
  // (world_boot asks for them when the record names the key); until they are in, a holder stands, `propPending`, so the
  // hitbox waits (hitReady), and it fills when they land. Collides as every prop does: hitAdd 'prop', 0.5 m columns of its
  // own triangles. winch_mode.js finds it (userData.winchProp) and runs a winch launch's cable to it.
  const GEN_PROPS = { 'gen:winch': { gen: 'WINCH_GEN', lazy: ['_winch_gen', '_winch_weather'], P: { wx: 1, cableLen: 0, chute: 0 } } };
  function buildGenProp(ob, w, yaw, obY) {
    const D = GEN_PROPS[ob.key];
    if (!window[D.gen] && !window.FLYDIY_LAZY) return null;   // (a page with neither the generator nor the lazy loader: the cook's)
    const g = new THREE.Group(); g.name = 'genprop:' + ob.key + ':' + ob.id;
    g.position.set(w[0], obY, w[1]); g.rotation.y = yaw;
    if (+ob.s > 0 && Math.abs(+ob.s - 1) > 1e-3) g.scale.setScalar(+ob.s);
    let tris = 0;
    const fill = () => {
      const GEN = window[D.gen]; if (!GEN || g.userData.genFilled) return;
      const m = GEN.build(Object.assign({}, D.P));
      m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; const q = o.geometry; if (q) tris += (q.index ? q.index.count : (q.attributes.position ? q.attributes.position.count : 0)) / 3; } });
      g.add(m); g.userData.genFilled = true; delete g.userData.propPending;
      g.updateMatrixWorld(true);
      if (window.WINCH_WX && D.gen === 'WINCH_GEN') window.WINCH_WX.apply(m, { macro: window.WINCH_WX.PRESETS.club, base: (typeof FLYDIY_ASSET_BASE !== 'undefined' ? FLYDIY_ASSET_BASE : '') });
    };
    G.houses.add(g);
    if (window[D.gen]) fill();
    else { g.userData.propPending = true; window.FLYDIY_LAZY(D.lazy).then(() => { if (g.parent) fill(); }).catch(e => console.warn('premises: the generated prop ' + ob.key + ' could not load', e && e.message)); }
    hitAdd(g, 'prop', 0.5);   // (queued while pending: hitPendingStep registers it once it is drawn)
    return { grp: g, tris: Math.round(tris), house: ob };
  }
  const objectSeed = ob => PG.hash32(PG.fnv(String(ob.id)), PG.fnv(JSON.stringify([ob.kind, ob.key, ob.x, ob.z, ob.yaw, ob.y, ob.w, ob.on].concat(ob.s ? [ob.s] : [], ob.with ? [ob.with] : []))));   // (G3001: a scale is the object's too)
  // a site's item (G830: its generation - the build and the synthetic plot's dressing plan - is premises_build.js
  // genItem, inline or the house worker's R; the placement is here)
  function buildItem(it, R) {
    const GEN = window[it.gen];
    if (!GEN) return null;
    R = R || BLD.genItem(it);
    if (!R) return null;
    const built = R.built;
    let F = R.F;
    if (!F) { F = GEN.makeFinish(); GEN.applyFinish(it.P, F); PB.uniApply(F, R.fin); }
    const grp = placeBuilt(G.houses, it, built, F, GEN);
    if (R.shape0) grp.userData.shape0 = R.shape0;   // G844
    // LODS-2026-10: an item takes the far town as a house does (G800 / G801 / G1395) - its own lod 1, banded, its edge by
    // its projected size - where it had detailOf's three largest bags of lod 0 at 150 m (the school's roof was not among
    // them: the user's "houses without roof and black"; the meteo station kept three floating lids)
    if (HLOD.lod1 && o.game && (HLOD.streamLod1 || !IN_STREAM) && R.lod1) { try { grp.userData.lod1 = lod1Bags(GEN, it.P, F, R.lod1); } catch (e) { console.warn('premises item lod 1', it.id, e && e.message); } }
    if (built.stats && built.stats.hit && built.stats.hit.length) grp.userData.hitPieces = built.stats.hit;   // WS-190: its own pieces
    if (built.stats && built.stats.lodR > 0) grp.userData.lodEdgeR = built.stats.lodR;   // WS-190 (A): its own lod-0 edge radius
    hitAdd(grp, 'item', 1.0);
    if (built.bags.aoskirt && GEN.MAT && GEN.MAT.aoskirt) { const sk = built.bags.aoskirt.mesh(grp, GEN.MAT.aoskirt); if (sk) { sk.renderOrder = 5; sk.castShadow = false; sk.receiveShadow = false; } }
    // A HAND-PLACED SITE ITEM DRESSES LIKE A PLOT (G401, the user: "the ground textures of all lots"): a
    // synthetic plot round its foot - the frontage on its +z side, the road a line 6 m in front - through
    // the same dressing a zoned plot gets, so the category's law lays its ground (the sports ground
    // brings its own; the tram, the mill and the parks stand as they are). The plan is genItem's.
    const extra = [];
    if (R.dress && R.plot) {
      try { const D = placeDress(R.plot, built, R.dress, R.Tv); for (const g2 of D.groups) extra.push(g2); }
      catch (e) { console.warn('premises site lot', it.id, e && e.message); }
    }
    return { grp, tris: built.stats.tris, house: it, built, lights: litOf(built), extra };
  }
  const itemSeed = it => PG.hash32(it.seed, PG.fnv(JSON.stringify([it.x, it.z, it.yaw, it.key, it.P.tramTo || null, it.P.floorY])));
  // a park on its plot: the totem generator's world-frame build (no ground of its own - the lawn is
  // the composed terrain, flattened by the composer); its slot's house is an item like a site's
  function buildPark(pk) {
    const TG = window[pk.gen];
    if (!TG || typeof TG.totemBuild !== 'function') return null;
    const grp = TG.totemBuild(THREE, pk.plan, { ghost: false });
    let tris = 0;
    grp.traverse(m => { if (m.isMesh && m.geometry) { const g = m.geometry; tris += (g.index ? g.index.count : (g.attributes.position ? g.attributes.position.count : 0)) / 3; } });
    G.houses.add(grp);
    const extra = [];
    const Tp = { h: (lx, lz) => O.localH(lx, lz), size: Math.max(W, H), waterY: world.waterH ? world.waterH(0, 0) : -1e9 };   // clipToLand reads waterY
    const fg = fenceGroup(pk.fences, Tp, 991, []);
    if (fg) extra.push(fg);
    return { grp, tris: Math.round(tris), house: pk, extra };
  }
  function buildSiteFences(st, R) {
    R = R || BLD.genFences(PG.siteFencesOf(st), (PG.fnv(String(st.id)) % 1000) * 7 + 3);   // (WS-146: none when the site says so)
    const fg = placeFence(R.fence);
    return { grp: fg || new THREE.Group(), tris: 0, house: st, extra: [] };
  }
  const parkSeed = pk => PG.hash32(pk.seed, PG.fnv(JSON.stringify([pk.plan.centre, pk.plan.yaw, pk.level, pk.key])));
  // THE EDIT'S CELLS (G842): a ground edit (a road, a zone, a runway, a modifier: the editor's `dirty` with a bbox and the
  // ground on) marks the ground it can have moved; what stands there is rebuilt - the worker's cache answers at once for
  // an entry whose inputs the edit did not move. THE REACH IS THE CACHE KEY'S: a key reads the raster cells (the premises
  // frame's 256 m cells) within 40 m of its entry (premises_build.js inputSig), and an edit re-signs every raster cell its
  // modifier reaches (a graded road's falloff past its box) - so the box is widened by a falloff's margin, snapped out to
  // the raster cells it touches, and every entry within 80 m of those (the 40 m of the key and a plot's own size) is
  // rebuilt now rather than generated at the next boot
  const DIRTY = new Set();
  function markDirty(d) {
    if (!d || !d.bbox || d.ground === false) return;
    const RC = O.rasterCell || 256, pad = (d.pad || 0) + 24, b = d.bbox;
    const x0 = Math.floor((b.x0 - pad) / RC) * RC - 80, z0 = Math.floor((b.z0 - pad) / RC) * RC - 80, x1 = Math.ceil((b.x1 + pad) / RC) * RC + 80, z1 = Math.ceil((b.z1 + pad) / RC) * RC + 80;
    for (const [id, h] of HOUSES) { if (h.isObject || !h.plot) continue; const w = qPos(h.plot); if (!w) continue; const L = O.frame.toLocal(w[0], w[1]); if (L[0] >= x0 && L[0] <= x1 && L[1] >= z0 && L[1] <= z1) DIRTY.add(id); }
    stats.dirtyIds = DIRTY.size;
  }
  // THE OBJECT'S OWN EDIT (G3001 PLACER-FAST; the user: "adding assets in the editor is a bit of a pain, really, really
  // long to move, update, rotate"). A placed prop, billboard, tree or animal is composed LAST and alone - its record is
  // its entry stood on the composed ground (27_premises: records.objects / records.trees / records.animals, y = localH
  // + dy); nothing earlier in the composition reads it (an aeroplane does: the strips' way out clears it - not here). So
  // its move, turn, scale or key is that object's record made again and that object's group built again (syncHouses:
  // only a changed seed is taken down; built at once), the trees or the herds re-stood when it is one of theirs - no
  // composition, no road, no ground. objectEdit([{ layer, before, after }]) -> false when it cannot (the caller
  // rebuilds as before); ?placerfast=0 (window.FLYDIY_PLACERFAST = false) never takes it.
  const FAST_KINDS = { prop: 1, billboard: 1, tree: 1, animal: 1 };
  const FAST_OFF = typeof location !== 'undefined' && /[?&]placerfast=0(&|$)/.test(location.search || '');
  function objectEdit(list) {
    if (FAST_OFF || window.FLYDIY_PLACERFAST === false || !(o.editing && o.editing()) || GEO.split || !O || !O.rec || !O.records || !Array.isArray(list) || !list.length) return false;
    for (const q of list) { const e = q && (q.after || q.before); if (!e || q.layer !== 'objects' || !FAST_KINDS[e.kind] || (q.before && q.after && q.before.kind !== q.after.kind)) return false; }
    const t0 = performance.now();
    previewEnd();
    // the record the composition stands on (O.rec), the renderer's (rec, set by setRecord) and, in the game, the world's
    const W = o.game && world.premises ? world.premises.rec : null;
    const recs = [O.rec.layers.objects].concat(W && W.layers && W.layers.objects && W.layers.objects !== O.rec.layers.objects ? [W.layers.objects] : []);
    const kinds = new Set(), ids = new Set();
    for (const q of list) {
      const e = q.after || q.before; ids.add('ob:' + e.id); kinds.add(e.kind); if (q.before) kinds.add(q.before.kind);
      for (const L of recs) { const i = L.findIndex(x => x && x.id === e.id); if (q.after) { const c = JSON.parse(JSON.stringify(q.after)); if (i >= 0) L[i] = c; else L.push(c); } else if (i >= 0) L.splice(i, 1); }
    }
    const L = O.rec.layers.objects;
    // the composed records, as the composer makes them (27_premises.js, its last steps) - in the record's order
    if (kinds.has('prop') || kinds.has('billboard')) {
      const ac = (O.records.objects || []).filter(r => r.kind === 'aircraft'), out = [];
      for (const ob of L) if (ob.kind === 'prop' || ob.kind === 'billboard' || ob.kind === 'aircraft') {
        if (!ob.key) continue;
        if (ob.kind === 'aircraft') { const a = ac.find(r => r.id === ob.id); if (a) out.push(a); continue; }
        out.push(Object.assign({ id: ob.id, kind: ob.kind, key: ob.key, x: ob.x, z: ob.z, yaw: +ob.yaw || 0, y: O.localH(ob.x, ob.z) + (+ob.dy || 0), w: +ob.w || 3.6, on: ob.on || 'ground' }, PG.objScale ? PG.objScale(ob) : {}));
      }
      O.records.objects = out;
    }
    if (kinds.has('tree')) {
      const keepT = (O.records.trees || []).filter(t => !t.placed);
      for (const ob of L) if (ob.kind === 'tree') keepT.push({ x: ob.x, z: ob.z, key: ob.key, size: ob.size || 1, yaw: ob.yaw || 0, sink: 0, h: 12, id: ob.id, placed: true, y: O.localH(ob.x, ob.z) });
      O.records.trees = keepT;
    }
    if (kinds.has('animal')) {
      O.records.animals = [];
      for (const ob of L) if (ob.kind === 'animal' && ob.key) O.records.animals.push({ id: ob.id, key: ob.key, x: ob.x, z: ob.z, yaw: +ob.yaw || 0, y: O.localH(ob.x, ob.z) + (+ob.dy || 0), dy: +ob.dy || 0, n: Math.max(1, Math.min(24, (+ob.n) | 0 || 1)), r: Math.max(0, +ob.r || 0) });
    }
    // only what changed: the objects' groups (a changed seed is taken down and built here, now), the trees, the herds
    syncHouses();
    for (let i = queue.length - 1; i >= 0; i--) if (ids.has(queue[i].id)) { const p = queue.splice(i, 1)[0]; buildOne(p); }
    stats.queued = queue.length;
    if (kinds.has('tree')) buildTrees();
    if (kinds.has('animal')) syncAnimals();
    buildHandles();
    stats.ms = performance.now() - t0; stats.rebuilt = 0; stats.fast = (stats.fast || 0) + 1; stats.lastFast = { n: list.length, ms: stats.ms };
    return true;
  }
  function syncHouses() {
    const want = new Map();
    for (const p of O.records.plots) if (p.kind !== 'park' && p.kind !== 'airfield') want.set(p.id, p);
    for (const it of O.records.items) want.set(it.id, Object.assign({ seed: itemSeed(it), isItem: true, rec: it }, { id: it.id }, it.noFence ? { noFence: true } : {}));   // (WS-146: a lot fence switched rebuilds the item)
    for (const pk of O.records.parks || []) want.set(pk.id, { id: pk.id, seed: parkSeed(pk), isPark: true, rec: pk });
    for (const ob of O.records.objects || []) want.set('ob:' + ob.id, { id: 'ob:' + ob.id, seed: objectSeed(ob), isObject: true, rec: ob });
    // a site's own fences (G393.3): the theme's segments in premises coordinates, the village's fence
    for (const st of rec.layers.sites || []) if (PG.siteFencesOf(st).length) want.set('sf:' + st.id, { id: 'sf:' + st.id, seed: PG.fnv(JSON.stringify(PG.siteFencesOf(st))), isFence: true, rec: st });   // (WS-146)
    const VGe = window.VILLAGE_GEN;
    // (G842: an entry in a cell a ground edit marked dirty is taken down too - its seed is its own, the ground under it is not)
    // (G3007: a plot whose fence was switched - its seed the same - is taken down and built again too)
    for (const [id, h] of HOUSES) { const p = want.get(id); if (!p || p.seed !== h.seed || DIRTY.has(id) || (!!p.noFence !== !!(h.plot && h.plot.noFence)) || (!!p.noCar !== !!(h.plot && h.plot.noCar))) {
      for (const g of [h.grp].concat(h.extra || [])) if (g) { hitDrop(g); if (g.parent) g.parent.remove(g); g.traverse(c => { if (c.geometry && !c.userData.sharedGeo) c.geometry.dispose(); }); }
      if (VGe && VGe.edgeKey && h.plot && h.plot.fences) for (const sg of h.plot.fences) { FENCED.delete(VGe.edgeKey(sg.a, sg.b)); HWQ.needState = true; }
      HOUSES.delete(id);
    } }
    // G841: each entry's rank in the cook (the want order IS the cook's queue order)
    const ranks = TALLY ? PB.rankQueue(TALLY.T, Array.from(want.keys())) : null;
    TALLY_ON = !!ranks; BLD.useTallies(ranks ? TALLY.T : null); stats.tallies = ranks ? (TALLY.variant || 'cook') : 'live';
    if (ranks) { let i = 0; for (const [, p] of want) p._tr = ranks[i++]; }
    DIRTY.clear();
    hwCancel();   // G830: what the worker still owes is re-queued below with the rest
    queue.length = 0;
    for (const [id, p] of want) if (!HOUSES.has(id)) { p._w = undefined; p._d = undefined; queue.push(p); }
    queueCells(); STREAM.cx = NaN;   // the stream re-sorts from the aircraft at its next call
    stats.queued = queue.length;
  }
  // A HOUSE'S THRIFT (G557, 2026-09-24): over Metlakatla (641 houses) the shadow pass drew the houses ~8 000 times and
  // the view ~5 000 - every dressing prop of a yard (a LOD ladder with no end) and every small bag cast into every
  // cascade. In the game a house's dressing props cast no shadow and are culled past HOUSE_PROP_GONE; a bag under
  // HOUSE_CAST_R of radius (trims, sills, pipes) casts none. The walls and roofs keep their shadows.
  // A house past HOUSE_CAST_FAR from the eye casts nothing at all (detailTick): its shadow is a few pixels of the far
  // cascade, and it was most of the shadow pass. Props arrive after the house (their rungs load): freezeStatic runs
  // this again on a thrifty house with fresh content, so a late rung is thrifty too.
  const HOUSE_PROP_GONE = 200, HOUSE_CAST_R = 2, HOUSE_CAST_FAR = 600;
  // light (G563): a site's item, object, fence or park - the shadow cuts, the far town and the walk skip, never the
  // prop ladder's cut (a boat, a totem, a hangar's own ladder stay as authored); they were 1 296 draws over the field
  function houseThrift(grp, light) {
    grp.userData.thrift = true; if (light) grp.userData.light = true; light = grp.userData.light;
    grp.traverse(obj => {
      // an INSTANCED dressing prop (G934): the same two rules, told to the instancer - gone at HOUSE_PROP_GONE, no shadow
      if (obj.userData.propInst && !light) { obj.userData.instGone = HOUSE_PROP_GONE; obj.userData.instCast = false; if (typeof propInstTouch === 'function') propInstTouch(); return; }
      if (obj.isLOD && obj !== grp && !light) {
        // the ladder is cut at HOUSE_PROP_GONE: a prop's own end (a propane bottle's 533 m, a person's 1 392 m) comes
        // in, a rung past it goes, and an empty level ends it
        const keep = [];
        for (const l of obj.levels) {
          if (l.distance < HOUSE_PROP_GONE) keep.push(l);
          else if (l.object.children.length || l.object.isMesh) { obj.remove(l.object); }
        }
        obj.levels.length = 0; keep.forEach(l => obj.levels.push(l));
        if (!obj.userData.gone) { obj.userData.gone = new THREE.Group(); obj.add(obj.userData.gone); }
        obj.levels.push({ distance: HOUSE_PROP_GONE, hysteresis: 0, object: obj.userData.gone });
        obj.traverse(m => { if (m.isMesh) m.castShadow = false; });
      }
    });
    for (const m of grp.children) if (m.isMesh && m.geometry && m.castShadow) {
      if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
      if (m.geometry.boundingSphere.radius * Math.max(m.scale.x, m.scale.y, m.scale.z) < HOUSE_CAST_R) m.castShadow = false;
    }
    if (light) grp.traverse(m => {   // a parked aeroplane's or a site object's nested crumbs (G564): under 30 cm, no shadow
      if (!m.isMesh || !m.castShadow || !m.geometry) return; if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
      if (m.geometry.boundingSphere.radius * Math.max(m.scale.x, m.scale.y, m.scale.z) < 0.3) m.castShadow = false; });
    grp.userData.casters = grp.children.filter(m => m.isMesh && m.castShadow);
    for (const m of grp.userData.casters) m.userData.mayCast = true;   // (APPROACH: switched by distance - its depth program linked ahead)
    grp.userData.castOn = true;
    // THE WALKS (G558): past the props' reach a house's whole dressing is switched off at its top, so neither the
    // view's walk nor each shadow cascade's walks through its prop ladders (3 735 over Metlakatla)
    const props = []; grp.traverse(x => { if ((x.isLOD || x.userData.propInst) && x !== grp) { for (let p = x.parent; p && p !== grp; p = p.parent) if (p.isLOD) return; props.push(x); } });
    grp.userData.props = light ? [] : props; if (grp.userData.propsOn === undefined) grp.userData.propsOn = true;
  }
  // THE BOOT BUILDS WHAT IS NEAR (G562, the user: "keep loading assets as we go ... that's how MSFS does it"): the
  // queue is sorted by distance from (cx, cz) and built while the next entry stands within R; the rest waits, nearest
  // first, for the game's own step (render_world: one every third frame). Metlakatla's 641 houses were 38 s of the
  // roll-out's screen.
  function posOf(p) {
    const r = p.rec || p; let x = r.x, z = r.z;
    if (!isFinite(x) && r.at) { x = r.at.x; z = r.at.z; }
    if (!isFinite(x) && r.c) { x = r.c[0]; z = r.c[1]; }
    const poly = r.poly || r.pts;
    if (!isFinite(x) && poly && poly.length) { x = 0; z = 0; for (const q of poly) { x += Array.isArray(q) ? q[0] : q.x; z += Array.isArray(q) ? q[1] : q.z; } x /= poly.length; z /= poly.length; }
    return isFinite(x) && isFinite(z) ? O.frame.toWorld(x, z) : null;
  }
  // THE QUEUE BY CELL (G592): what is still to build, counted per LIVE_CELL square of the world (the far town's and the
  // lots' 256 m cells). A cell with nothing queued in it is LIVE: its optimizations (the far town, the near bake, the
  // lot and road merges, the walk skip) run for it while the rest of the map still streams - they used to wait for
  // the WHOLE queue, which with the far premises streaming by proximity is never empty
  const LIVE_CELL = 256;
  const CELLQ = new Map();
  const cellKey = (x, z) => Math.floor(x / LIVE_CELL) + ',' + Math.floor(z / LIVE_CELL);
  const qPos = p => { if (p._w === undefined) p._w = posOf(p) || null; return p._w; };
  const qCell = p => { const w = qPos(p); return w ? cellKey(w[0], w[1]) : '*'; };
  function queueCells() { CELLQ.clear(); for (const p of queue) { const k = qCell(p); CELLQ.set(k, (CELLQ.get(k) || 0) + 1); } }
  const cellLive = k => !(CELLQ.get(k) > 0) && !(CELLQ.get('*') > 0);
  // a box (world x0..x1, z0..z1) is live when no cell it touches has anything queued
  function boxLive(x0, z0, x1, z1) {
    if (!queue.length) return true;
    if (CELLQ.get('*') > 0) return false;
    for (let i = Math.floor(x0 / LIVE_CELL); i <= Math.floor(x1 / LIVE_CELL); i++) for (let j = Math.floor(z0 / LIVE_CELL); j <= Math.floor(z1 / LIVE_CELL); j++) if (CELLQ.get(i + ',' + j) > 0) return false;
    return true;
  }
  function drainNear(cx, cz, R) {
    sortFrom(cx, cz);
    let n = 0;
    while (queue.length && queue[0]._d <= R) { buildOne(queue.shift()); n++; }
    afterBuilt(n);   // once for the whole drain (G591): it ran per item - a 1024^2 wear repaint and a freeze walk each
    return queue.length;
  }
  // G3212 (METLA-ON lever 2): A KIT PLOT STREAMS ONLY NEAR. The town kit's host draws every kit house (Metlakatla's) from the
  // cooked table, built once (ktBuild); what the stream adds for a kit plot - its plan props, its obstacle rasters, its
  // dressing - is invisible from afar, yet the stream spent its whole 3 ms bank a frame on Metlakatla from 6 km (G3205/G3210:
  // worldUpdate +3.0 ms at 4 km, 177 items in an approach). A kit plot past KIT_NEAR m of the eye is pushed out of every reach
  // (its queue distance + KIT_FAR): the stream, the worker's dispatch, the prewarm and the near / settle counts all read _d.
  // The far look is the host's, unchanged; a kit house's obstacle exists within KIT_NEAR (where the aircraft is).
  //   ?kitnear=<m>   the radius (default 1200: the host's lod-1 edge; 0 = every reach, as before)
  const KIT_NEAR = (m => (m ? +m[1] : 1200))(typeof location !== 'undefined' && /[?&]kitnear=([0-9.]+)/.exec(location.search || ''));
  const KIT_FAR = 1e6;
  function sortFrom(cx, cz) {
    let kd = 0;
    for (const p of queue) { const w = qPos(p); let d = w ? Math.hypot(w[0] - cx, w[1] - cz) : 0;
      const co = cityOwn(p);
      if (co === 1) d = 0;   // (G3417: a pack entry builds nothing - first, from anywhere: its cell goes live at once)
      else if (co === 2) { const ci = cityCellOf(p); if ((ci !== undefined ? cityBoxD(ci, cx, cz) : d) > CITY.city.lod.nearOut + 400) { d += KIT_FAR; kd++; } }   // (a pack's unique: built from 400 m before its cell comes near)
      else if (KIT_NEAR > 0 && d > KIT_NEAR && kitOf(p) >= 0) { d += KIT_FAR; kd++; }
      p._d = d; }
    queue.sort((a, b) => a._d - b._d);
    stats.kitDeferred = kd;
  }
  // THE STREAM (G591, the 2026-09-26 playtest): the far premises came in one item every third rendered frame, from
  // any distance, parked or not - 18-29 ms a frame over the taxi, a house being ~45 ms. Now the host hands the
  // AIRCRAFT's position each frame: the queue is ordered by distance to it (re-sorted every STREAM.resort metres),
  // only what lies within STREAM.reach (what the next minutes of flight can reach) is built, and on a time BANK -
  // STREAM.budget ms credited a frame, an item built while the bank is positive and its cost (and the frame's
  // post-work) taken off. A cheap item (a fence, an object) goes several to a frame; a house, which cannot be cut,
  // goes once the bank has paid for it - the stream averages the budget whatever the item.
  // THE RISE (G673, A2-FADES; the user: "transitions (fading or growing) for everything that appears or
  // disappears"). An item the STREAM builds after the roll-out (a house, a site item, a parked aeroplane, a
  // fence) rises out of the ground over RISE.secs instead of appearing whole. Only its DRAW is scaled: each mesh's
  // onBeforeRender multiplies its matrixWorld by the rise (about the item's foot, world up) and onAfterRender puts
  // it back, so everything that READS the scene - the hit raster, the obstacle shapes, the lot and road merges, the
  // far-town bake, the near shadow registry's frozen spheres, the shadow pass itself (which calls no
  // onBeforeRender) - sees the item as built. The hooks are removed when the rise ends. A merge made mid-rise
  // hides its sources (they simply stop drawing); a rung that lands mid-rise is not hooked (it appears whole).
  // What the roll-out's prewarm builds is under the loading screen and does not rise.
  const RISE = { on: true, secs: 0.6, list: [], n: 0 };
  function riseAdd(grp) {
    if (!RISE.on || !o.game || !grp || !THREE.Matrix4 || !grp.traverse) return;
    const R = { grp, t0: performance.now(), e: 0, S: new THREE.Matrix4(), hooks: [] };
    grp.traverse(m => {
      if (!(m.isMesh || m.isLine || m.isPoints)) return;
      const pb = m.onBeforeRender, pa = m.onAfterRender, save = new THREE.Matrix4();
      let on = false;
      m.onBeforeRender = function () { pb.apply(this, arguments); on = R.e < 1; if (on) { save.copy(this.matrixWorld); this.matrixWorld.premultiply(R.S); } };
      m.onAfterRender = function () { if (on) { this.matrixWorld.copy(save); on = false; } pa.apply(this, arguments); };
      R.hooks.push([m, pb, pa]);
    });
    if (!R.hooks.length) return;
    RISE.list.push(R); RISE.n++; riseSet(R, 0);
  }
  // the rise's matrix: y scaled by e about the item's foot (its group's world position), x and z untouched
  function riseSet(R, e) {
    R.e = e;
    const w = R.grp.matrixWorld.elements, y0 = w[13], k = Math.max(0.02, e);
    R.S.set(1, 0, 0, 0,  0, k, 0, y0 * (1 - k),  0, 0, 1, 0,  0, 0, 0, 1);
  }
  function riseTick() {
    const t = performance.now();
    for (let i = RISE.list.length - 1; i >= 0; i--) {
      const R = RISE.list[i], k = Math.min(1, (t - R.t0) / (RISE.secs * 1000));
      riseSet(R, 1 - Math.pow(1 - k, 3));   // out-cubic: most of the height in the first third
      if (k >= 1) { for (const [m, pb, pa] of R.hooks) { m.onBeforeRender = pb; m.onAfterRender = pa; } RISE.list.splice(i, 1); }
    }
  }
  const STREAM = { reach: 6000, budget: 3, cap: 12, resort: 60, bank: 0, cx: NaN, cz: NaN, near: 0, ms: 0, built: 0, slow: [] };   // slow: the last builds over 60 ms [id, ms]
  // (WS-632) where the aircraft is, and its ground speed (m/s, smoothed over ~half a second), for hitBankStep
  function streamAt(cx, cz) {
    const S = STREAM, t = performance.now();
    if (S.at !== undefined && isFinite(S.ax)) { const dt = (t - S.at) / 1000; if (dt > 0 && dt < 1) { const v = Math.min(150, Math.hypot(cx - S.ax, cz - S.az) / dt);   /* (a jump - a respawn, a skip - is not a speed) */ S.av = S.av === undefined ? v : S.av + (v - S.av) * Math.min(1, dt * 2); } }
    S.ax = cx; S.az = cz; S.at = t;
  }
  function stream(cx, cz) {
    streamAt(cx, cz);   // (WS-632: the aircraft and its ground speed, for the registrations' order and radius)
    if (ktWait()) return 0;   // (C3c: nothing of the town before the kit is known - the town step waited for it)
    ktBuild();
    if (hwOn()) return streamW(cx, cz);
    if (HWQ.order.length) hwCancel(true);   // the worker gone (or the editor open): what it owed builds here, first
    const S = STREAM;
    if (!queue.length) { S.near = 0; return 0; }
    if (!(Math.abs(cx - S.cx) + Math.abs(cz - S.cz) < S.resort) || queue[0]._d === undefined) {
      sortFrom(cx, cz); S.cx = cx; S.cz = cz;
      let k = 0; while (k < queue.length && queue[k]._d <= S.reach) k++; S.near = k;
    }
    S.bank = Math.min(S.cap, S.bank + S.budget); S.cf = freezeTick + 1;   // (WS-632: credited this frame - the tick that follows adds nothing)
    if (!(queue[0]._d <= S.reach) || S.bank <= 0) return 0;
    const t0 = performance.now();
    let n = 0;
    while (queue.length && S.bank > 0 && queue[0]._d <= S.reach && !sliceSpent()) {
      const t = performance.now(), p = queue.shift(); IN_STREAM = true; try { buildOne(p); } finally { IN_STREAM = false; } n++; S.near = Math.max(0, S.near - 1);
      const h = HOUSES.get(p.id); if (h && !h.failed) { riseAdd(h.grp); for (const g of h.extra || []) riseAdd(g); }   // G673
      S.bank -= performance.now() - t;
    }
    const t1 = performance.now(); STREAMING = true; try { afterBuilt(n, hitByTick()); } finally { STREAMING = false; } S.bank -= performance.now() - t1;   // (WS-632: in flight the tick registers, on this bank)
    const t2 = performance.now(); S.ms += t2 - t0; S.built += n;
    if (t2 - t0 > (S.worst ? S.worst[0] : 0)) S.worst = [Math.round(t2 - t0), n, Math.round(t2 - t1), queue.length ? Math.round(queue[0]._d) : -1];   // the dearest frame of the stream: [ms, items, post-work ms, next item metres]
    return n;
  }
  // THE ROLL-OUT'S SHARE (G591): what lies within `reach` of the aircraft, built under the roll-out screen in slices
  // of `budgetMs` (app.js's 'town' step calls it until done) - it was one synchronous drain inside the world step, the
  // 15-18 s main-thread task behind Chrome's "page unresponsive". The merges wait for the last slice.
  // G999 (A5-LOAD): AN OBSTACLE'S REGISTRATION HAS A SLICE OF ITS OWN. A slice built its item(s) and then
  // afterBuilt registered one pending obstacle (hitPendingStep: a parked aeroplane's hitbox is ~0.8 s of
  // rasterising) - with a house in the same slice, a 1.0 s task of the town step. A slice that starts with a ready
  // obstacle registers it and builds nothing; a slice that builds leaves the registration to the next.
  const hitPendingReady = () => PENDING_HIT.some(q => q.grp.parent && hitReady(q.grp));
  function prewarm(cx, cz, reach, budgetMs) {
    // (C3c) Metlakatla on the kit: which plot is a kit plot is known before anything is generated; the host is up
    const kw = ktWait(); if (kw) return { done: false, built: 0, near: queue.length + HWQ.order.length, queued: queue.length + HWQ.order.length, ms: 0, wait: kw };
    ktBuild();
    if (hwOn()) return prewarmW(cx, cz, reach, budgetMs);
    if (HWQ.order.length) hwCancel(true);
    sortFrom(cx, cz); STREAM.cx = cx; STREAM.cz = cz;
    const t0 = performance.now();
    let n = 0;
    if (hitPendingReady()) {
      hitPendingStep(); stats.obstacles = OBST_IDS.size;
      let near0 = 0; while (near0 < queue.length && queue[near0]._d <= reach) near0++;
      return { done: false, built: 0, near: near0, queued: queue.length, ms: performance.now() - t0 };
    }
    STREAMING = true;
    try { while (queue.length && queue[0]._d <= reach && (n === 0 || performance.now() - t0 < budgetMs)) { buildOne(queue.shift()); n++; } }
    finally { STREAMING = false; }
    let near = 0; while (near < queue.length && queue[near]._d <= reach) near++;
    if (near || hitPendingReady()) { STREAMING = true; try { afterBuilt(n, true); } finally { STREAMING = false; } if (!near) return { done: false, built: n, near: 0, queued: queue.length, ms: performance.now() - t0 }; }
    else { afterBuilt(n); freezeStatic(true); }   // the last slice: the lots and roads of every live cell merged now
    let k = 0; while (k < queue.length && queue[k]._d <= STREAM.reach) k++; STREAM.near = k;
    return { done: !near, built: n, near, queued: queue.length, ms: performance.now() - t0 };
  }
  // (G830: R, the entry's generation when the house worker made it - premises_build.js unpack)
  function buildOne(p, R) {
    const k = qCell(p), c = CELLQ.get(k) || 0; if (c > 1) CELLQ.set(k, c - 1); else CELLQ.delete(k);
    const tb = performance.now();
    try { buildOne0(p, R); } finally { const ms = performance.now() - tb; if (ms > 60) { const L = STREAM.slow; L.push([p.id, Math.round(ms)]); if (L.length > 60) L.shift(); } }
  }
  function buildOne0(p, R) {
    if (!R && TALLY_ON && !(p.isPark || p.isObject)) BLD.atRank(p._tr);   // G841: generated here, on the cook's tallies for its rank
    try { const h = p.isPark ? buildPark(p.rec) : p.isItem ? (cityOwn(p) ? cityBuildOne(p, R) : buildItem(p.rec, R)) : p.isObject ? (cityOwn(p) ? cityBuildOne(p, R) : buildObject(p.rec)) : p.isFence ? buildSiteFences(p.rec, R) : cityOwn(p) ? cityBuildOne(p, R) : kitOf(p) >= 0 ? buildKitLot(p, R) : buildHouse(p, R); if (h && CITY.on) cityBoundBuilt(p, h); if (h && METLA_BARE && isMetla(p.zone || (p.rec && p.rec.id) || p.id) && !(CITY.on && cityOwn(p) === 2)) bareMetla(h, p);   /* (G3425: a pack's unique keeps its fence: it is built near only) */ if (h && o.game) houseThrift(h.grp, !!(p.isPark || p.isItem || p.isObject || p.isFence)); if (h) HOUSES.set(p.id, { seed: p.seed, grp: h.grp, tris: h.tris, plot: p, house: h.house, built: h.built || null, extra: h.extra || [], lights: h.lights || 0, isObject: !!p.isObject }); }
    catch (e) { console.warn('premises house', p.id, e && e.message); HOUSES.set(p.id, { seed: p.seed, grp: new THREE.Group(), tris: 0, plot: p, failed: true }); }
  }
  // what a batch of builds owes once (not once an item)
  function afterBuilt(built, noHit) {
    stats.queued = queue.length + HWQ.order.length; stats.houses = 0; stats.objects = 0; stats.houseTris = 0; stats.lights = 0;
    for (const [, h] of HOUSES) { stats.houseTris += h.tris || 0; stats.lights += h.lights || 0; if (h.isObject) stats.objects++; else stats.houses++; }
    if (!noHit) hitPendingStep();   // (G999: the prewarm gives it its own slice)
    stats.obstacles = OBST_IDS.size; stats.hitBase = STATS_HIT.base; stats.hitWalk = STATS_HIT.walk;   // (G844)
    // the garden paths are the built houses' (planPath reads the door) - on the BENCH's ground: the game draws no
    // premises chunk (its patch is the ring's material), so its 1024^2 repaint an item was work nobody read (G591)
    if (built && !o.game) paintWear();
    if (built && o.onBuilt) o.onBuilt(built, queue.length);
    if (built && LIFE) LIFE.built();   // (TOWN-200: their life parts only - the roads' and the masts' stand)
    if (built) freezeStatic();
    return built;
  }
  function step(n) {
    // G842: THE EDITOR OPEN (step's caller then), the worker alive: its composition a beat after the last edit, then
    // every queued entry dispatched and placed as it arrives, a few ms a frame - nothing generated here
    if (HWK && !HWQ.dead && HWK.ok() && o.editing && o.editing() && HWQ.epoch >= 0) {
      if (HWQ.composeDue) { if (performance.now() < HWQ.composeDue) return 0; hwComposeNow(); }
      if (queue.length) hwDispatch(queue.splice(0));
      return HWQ.order.length ? afterBuilt(hwPlace(HW_EDIT_MS, performance.now())) : 0;
    }
    // G830: what the worker owes goes first, in its order
    if (HWQ.order.length) { if (hwOn()) return afterBuilt(hwPlace(0, performance.now())); hwCancel(true); }
    let built = 0;
    while (queue.length && built < (n || 2)) { buildOne(queue.shift()); built++; }
    return afterBuilt(built);
  }

  // ---- THE HOUSE WORKER (G830-G832, C2a): the queue's generation in src/viewer/house_worker.js -------------------
  // The queue keeps its order (the prewarm's by distance from the stand, the stream's from the aircraft) and the page
  // PLACES in that order; what changes is who generates. An entry the prewarm or the stream takes is DISPATCHED - a
  // job { seq, kind, id, seed } in a batch to the worker - and placed when its result is in and every entry before it
  // is placed, with buildOne(p, R). Only houses, site items and site fences are generated there; an object (a prop, a
  // parked aeroplane, a billboard) or a park is placed here at its turn as before.
  // THE TALLIES (premises_build.js): the page applies each result's delta as it places it, so its copy is the worker's
  // at every batch boundary; a batch carries the page's copy (`state`) whenever the worker's may differ - the first,
  // and after anything generated HERE moved them otherwise. A HANGAR_GEN item is built HERE (its lod-0 shell is
  // hangar.js's THREE build, canvas sheets and materials of its own: hwMainOnly) - but the worker generates it too, for
  // the tallies alone (`tally`: its delta, no arrays), so nothing waits on it; the page compares its own build's delta
  // with the worker's and, should they differ, everything after it is sent again with the page's tallies. A result the
  // worker could not give (not found, an error, a cache entry gone) is built here and everything after it is sent
  // again (`gen` bumped: the late answers are dropped).
  const HWK = (o.game && window.HOUSE_WORKER && window.HOUSE_WORKER.ok()) ? window.HOUSE_WORKER : null;
  const HWQ = { order: [], jobs: new Map(), arrived: new Map(), seq: 0, gen: 0, epoch: -1, needState: true, dead: false,
                dispatched: 0, placed: 0, local: 0, errors: 0 };
  // (G842: the editor's edits are the worker's too - step() below; not while an edit's composition is still due)
  const hwOn = () => !!(HWK && !HWQ.dead && HWQ.epoch >= 0 && HWK.ok() && !HWQ.composeDue);
  const hwKind = p => (p.isPark || p.isObject ? null : p.isFence ? 'fence' : cityOwn(p) === 1 ? null : p.isItem ? 'item' : cityOwn(p) === 2 ? 'house' : kitOf(p) >= 0 ? 'kit' : 'house');   // (C3c: 'kit', a kit plot's lot; G3417: a pack plot builds nothing, here; a pack's unique the unique path)
  const hwMainOnly = p => !!(p.isItem && p.rec.gen === 'HANGAR_GEN' && !(p.rec.P && p.rec.P.restated) && typeof document !== 'undefined' && typeof genHangarBuild === 'function');
  // THE EDITOR'S LIVE PATH (G842, C2c; ARCH-2026-09-27 §3.3): an edit recomposes the page at once (the outlines, the
  // ground, the queue: syncHouses) and the worker a beat after the LAST edit - its composition is ~1.2 s, and a drag
  // rebuilds at every move; until it has, the edit's entries wait (step) rather than build here. Then they are the
  // worker's like any other: generated off the page's thread, placed as they arrive, cached - on keys an edit elsewhere
  // does not move (premises_build.js inputSig) and tallies it does not move (the cook's), so a save, a reload, and the
  // editor's houses come back from the cache (the save needs no cook of its own: the cache IS the client-side cook).
  const HW_EDIT_DEBOUNCE = 350, HW_EDIT_MS = 4;
  function hwCompose() {
    if (!HWK || !HWK.ok()) return;
    hwCancel(true);
    if (o.editing && o.editing()) { HWQ.composeDue = performance.now() + HW_EDIT_DEBOUNCE; return; }
    hwComposeNow();
  }
  function hwComposeNow() {
    HWQ.composeDue = 0;
    const lazy = ['SPORT_GEN', 'MARINE_GEN', 'NAVAID_GEN', 'METEO_GEN'].filter(g => !!window[g]);   // METEO_GEN: G3660
    HWQ.epoch = HWK.compose(rec, composedPool || [], lazy, TALLY ? TALLY.list : null);   // G841: the cook's tallies ride with the composition
    HWQ.needState = true;
  }
  if (HWK) {
    HWK.onResult = m => { if (m.epoch === HWQ.epoch && m.gen === HWQ.gen && HWQ.jobs.has(m.seq)) HWQ.arrived.set(m.seq, m); };
    HWK.onFail = () => { HWQ.dead = true; for (const [, j] of HWQ.jobs) j.remote = false; };   // the rest builds here, in the same order
    if (o.game && world.premises) hwCompose();
  }
  // what the worker is still owed (the pending entries back at the head of the queue, when asked)
  function hwCancel(requeue) {
    if (!HWQ.order.length) return;
    const back = HWQ.order.map(s => HWQ.jobs.get(s).p);
    HWQ.order.length = 0; HWQ.jobs.clear(); HWQ.arrived.clear(); HWQ.gen++; HWQ.needState = true;
    if (requeue) { queue.unshift(...back); queueCells(); }
  }
  function hwDispatch(list) {
    for (const p of list) {
      const seq = ++HWQ.seq, kind = hwKind(p), here = kind === 'item' && hwMainOnly(p);
      HWQ.jobs.set(seq, { seq, p, kind, here, remote: !!kind && !HWQ.dead, sent: false });
      HWQ.order.push(seq);
    }
    stats.queued = queue.length + HWQ.order.length;
    hwPump();
  }
  function hwPump() {
    if (!hwOn()) return;
    const jobs = [];
    for (const seq of HWQ.order) {
      const j = HWQ.jobs.get(seq);
      if (!j.remote || j.sent) continue;
      j.sent = true; const tr = TALLY_ON ? j.p._tr : undefined;   // G841: the entry's rank in the cook's tallies
      jobs.push(j.here ? { seq, kind: j.kind, id: j.p.id, seed: j.p.seed, tr, tally: true } : { seq, kind: j.kind, id: j.p.id, seed: j.p.seed, tr });
    }
    if (!jobs.length) return;
    const PR = propReg();
    HWK.post({ cmd: 'jobs', epoch: HWQ.epoch, gen: HWQ.gen, state: HWQ.needState ? BLD.getState() : null, jobs,
               size: Math.max(W, H), lod1: HLOD.lod1, outLod: HLOD.outLod, pp: typeof propPlace === 'function', lotGround: !!window.LOT_GROUND, pierWater: PIER_WATER,
               props: PR ? Object.keys(PR.props) : [] });
    HWQ.needState = false; HWQ.dispatched += jobs.length;
  }
  // a delta, canonical (the counts by key, the edges as a set)
  const hwCanon = d => (d ? JSON.stringify([d.made ? 1 : 0, Object.keys(d.used || {}).sort().map(k => k + '=' + d.used[k]), (d.fenced || []).slice().sort()]) : '[0,[],[]]');
  // everything after `seq` is asked again (the page's tallies are the truth; the worker's answers past it are dropped)
  function hwResend(seq) {
    HWQ.gen++; HWQ.needState = true;
    for (const [s, j] of HWQ.jobs) if (s > seq) { j.sent = false; HWQ.arrived.delete(s); }
  }
  // place what has arrived, in order, within `budgetMs` (at least one when one is ready); `each(p)` after each
  function hwPlace(budgetMs, t0, each) {
    let n = 0;
    while (HWQ.order.length) {
      if (n > 0 && performance.now() - t0 >= budgetMs) break;
      const seq = HWQ.order[0], j = HWQ.jobs.get(seq);
      let R, miss = false, tally = null;
      if (j.remote && !HWQ.dead) {
        const m = HWQ.arrived.get(seq);
        if (!m) break;
        if (j.here && !m.miss) tally = m.d || null;   // built here below; the worker's delta to hold ours against
        else if (m.miss || !m.r) {
          miss = true; if (m.miss) console.warn('house worker: ' + j.p.id + ' (' + m.miss + ') - built here');
          // a worker that keeps failing is let go: the rest builds here, in the same order
          if (/^error/.test(m.miss || '') && ++HWQ.errors >= 3) { HWQ.dead = true; for (const [, jj] of HWQ.jobs) jj.remote = false; console.warn('house worker: three errors - the page builds the rest itself'); }
        }
        else { BLD.applyDelta(m.d); R = BLD.unpack(m.r, THREE, j.kind === 'item' ? j.p.rec : j.kind === 'house' || j.kind === 'kit' ? j.p : null); }
      }
      HWQ.order.shift(); HWQ.jobs.delete(seq); HWQ.arrived.delete(seq);
      const here = !R && !!j.kind;   // generated on this thread (a hangar, a miss, the worker gone)
      const m0 = here ? BLD.mark() : null;
      if (here) { HWQ.local++; window.FLYDIY_HW_HERE = (window.FLYDIY_HW_HERE || 0) + 1; }
      try { buildOne(j.p, R); }
      finally { if (here) window.FLYDIY_HW_HERE--; }
      // a hangar: its tallies as the worker moved them, or everything after it again
      // (G841: on the cook's tallies both sides built it from the same state - nothing to hold against)
      if (j.here && j.remote && !miss && !HWQ.dead && !TALLY_ON && hwCanon(BLD.delta(m0)) !== hwCanon(tally)) { miss = true; HWQ.tallyMiss = (HWQ.tallyMiss || 0) + 1; }
      n++; HWQ.placed++;
      if (each) each(j.p);
      if (miss) { hwResend(seq); hwPump(); }
    }
    return n;
  }
  // a promise that settles when the worker next answers (the town step waits on it rather than spinning)
  // G1180 (LOC-SWITCH): ...ONLY FOR AN ANSWER THAT IS OWED. The head may be an entry the page builds itself (an obstacle,
  // a hangar's shell after a miss: never sent, never answered) - waited on, the worker's last message was already in
  // and the wait never woke: the roll-out's 'settle' hung to the screen's watchdog (w3: 22 s, the step and every step
  // after it lost), and a float build's ONE LOADING died at 'settle' (the loop never started: no frame in the game)
  const hwWait = () => {
    if (!HWQ.order.length || !hwOn()) return null;
    const j = HWQ.jobs.get(HWQ.order[0]);
    if (!j || !j.remote || HWQ.arrived.has(HWQ.order[0])) return null;   // (placed here, or arrived: no wait)
    if (!j.sent) hwPump();
    return HWK.next();
  };
  // THE PREFETCH (G831): the town step's dispatch made as soon as the queue exists (the world step's rebuild), from the
  // point and reach the town step will use (o.anchor: app.js's stand, o.prefetchReach: render_world's PREM_BOOT) - the
  // same sort of the same queue, so the same order, the same tallies, the same bits; the worker generates while the page
  // lays out the rest of the world, and the town step finds its entries dispatched (a cold visit's town is placement)
  function hwPrefetch() {
    if (!hwOn() || !o.anchor || !(o.prefetchReach > 0)) { HWQ.prefetch = 'off'; return 0; }
    if (ktWait()) { HWQ.prefetch = 'the town kit loading'; return 0; }   // (C3c: the town step dispatches, the kit known)
    ktBuild();
    let a = null; try { a = o.anchor(); } catch (e) { a = null; }
    if (!a || !isFinite(a[0]) || !isFinite(a[2])) { HWQ.prefetch = 'no anchor'; return 0; }
    sortFrom(a[0], a[2]); STREAM.cx = a[0]; STREAM.cz = a[2];
    const take = []; while (queue.length && queue[0]._d <= o.prefetchReach) take.push(queue.shift());
    if (take.length) hwDispatch(take);
    HWQ.prefetch = take.length;
    return take.length;
  }
  // THE ROLL-OUT'S SHARE, the worker's way: everything within reach dispatched at once (in the order the page builds),
  // then placed as it arrives, a budget a slice
  function prewarmW(cx, cz, reach, budgetMs) {
    sortFrom(cx, cz); STREAM.cx = cx; STREAM.cz = cz;
    const t0 = performance.now();
    const pend = () => HWQ.order.length;
    if (hitPendingReady()) {
      hitPendingStep(); stats.obstacles = OBST_IDS.size;
      let near0 = 0; while (near0 < queue.length && queue[near0]._d <= reach) near0++;
      return { done: false, built: 0, near: near0 + pend(), queued: queue.length + pend(), ms: performance.now() - t0 };
    }
    const take = []; while (queue.length && queue[0]._d <= reach) take.push(queue.shift());
    if (take.length) hwDispatch(take);
    let n = 0;
    STREAMING = true;
    try { n = hwPlace(budgetMs, t0); } finally { STREAMING = false; }
    const near = pend();
    if (near || hitPendingReady()) { STREAMING = true; try { afterBuilt(n, true); } finally { STREAMING = false; } if (!near) return { done: false, built: n, near: 0, queued: queue.length, ms: performance.now() - t0 }; }
    else { afterBuilt(n); freezeStatic(true); }
    let k = 0; while (k < queue.length && queue[k]._d <= STREAM.reach) k++; STREAM.near = k + pend();
    return { done: !near, built: n, near, queued: queue.length + near, ms: performance.now() - t0, wait: n ? null : hwWait() };
  }
  // THE STREAM, the worker's way: what the aircraft's reach takes is dispatched in the stream's order; what has arrived
  // is placed on the stream's own bank (an upload's worth, not a generation's) and rises (G673)
  function streamW(cx, cz) {
    const S = STREAM;
    streamAt(cx, cz);   // (WS-632)
    if (!queue.length && !HWQ.order.length) { S.near = 0; return 0; }
    if (queue.length && (!(Math.abs(cx - S.cx) + Math.abs(cz - S.cz) < S.resort) || queue[0]._d === undefined)) { sortFrom(cx, cz); S.cx = cx; S.cz = cz; }
    const take = []; while (queue.length && queue[0]._d <= S.reach) take.push(queue.shift());
    if (take.length) hwDispatch(take);
    S.near = HWQ.order.length;
    S.bank = Math.min(S.cap, S.bank + S.budget); S.cf = freezeTick + 1;   // (WS-632)
    if (!HWQ.order.length || S.bank <= 0) return 0;
    const t0 = performance.now();
    let n = 0;
    while (HWQ.order.length && S.bank > 0) {
      const t = performance.now();
      IN_STREAM = true;
      let k; try { k = hwPlace(0, t, p => { const h = HOUSES.get(p.id); if (h && !h.failed) { riseAdd(h.grp); for (const g of h.extra || []) riseAdd(g); } }); } finally { IN_STREAM = false; }
      if (!k) break;
      n += k; S.bank -= performance.now() - t;
    }
    S.near = HWQ.order.length;
    if (!n) return 0;
    const t1 = performance.now(); STREAMING = true; try { afterBuilt(n, hitByTick()); } finally { STREAMING = false; } S.bank -= performance.now() - t1;   // (WS-632)
    const t2 = performance.now(); S.ms += t2 - t0; S.built += n;
    if (t2 - t0 > (S.worst ? S.worst[0] : 0)) S.worst = [Math.round(t2 - t0), n, Math.round(t2 - t1), queue.length ? Math.round(queue[0]._d) : -1];
    return n;
  }


  // ---- the trees: the payload's rungs in a THREE.LOD, a cone until it lands -----------------
  const TREE_DEPTH = new Map();
  const TREE_GONE = 900;          // a record tree's cull distance (m)
  let townHanded = null;          // TOWN-1: the forest's fill (TREE_FILL) while it draws the record trees
  const stubGeo = new THREE.ConeGeometry(2.2, 9, 7); stubGeo.translate(0, 6.5, 0);
  const stubTrunk = new THREE.CylinderGeometry(0.25, 0.35, 2.4, 6); stubTrunk.translate(0, 1.2, 0);
  const stubMat = new THREE.MeshStandardMaterial({ userData: { progOwner: 'town / premises trees / stub crown' }, color: 0x2f6b3a, roughness: 0.95 }), trunkMat = new THREE.MeshStandardMaterial({ userData: { progOwner: 'town / premises trees / stub trunk' }, color: 0x4a3524, roughness: 0.95 });
  function treeDepth(mat) {
    let d = TREE_DEPTH.get(mat);
    if (d) return d;
    d = new THREE.MeshDepthMaterial({ userData: { progOwner: 'town / premises trees / shadow depth' }, depthPacking: THREE.RGBADepthPacking, map: mat.map, alphaTest: Math.max(0.3, mat.userData && mat.userData.uCut ? mat.userData.uCut.value : 0.5), side: THREE.DoubleSide });
    TREE_DEPTH.set(mat, d);
    return d;
  }
  // AFB-0220 (the user 13 Nov: fallen trees, stumps, boulders "with REAL COLLISION ... the damage system reacts as it does to
  // trees"): A GROUND PIECE is a placed record tree whose key names the tree pack's DEBRIS or ROCK kind (a fallen trunk, a
  // branch heap, a stump, a boulder group). It lies along the ground: its hitbox is TREE_HITS.lying's chain of low cylinders
  // down its long axis (29_obstacles.js - the solver meets it as it meets a trunk, every beam, the damage's tree law), and it
  // is drawn by the cells below (the forest's fill draws trees only).
  let GP = null;
  function groundPiece(k) {
    if (GP === null) { if (typeof treeList !== 'function' || typeof treeReady !== 'function' || !treeReady()) return false;
      GP = new Map(); for (const kind of ['debris', 'rock']) for (const e of treeList(kind)) GP.set(e.key, { bb: e.sub.bb, h: e.sub.h, rungs: (e.sub.rungs || []).length || 1, sticks: /sticks|branches/i.test(e.col.name) }); }
    return GP.has(k) ? GP.get(k) : false;
  }
  function groundChain(t, F) {
    const g = groundPiece(t.key); if (!g || !g.bb || typeof TREE_HITS === 'undefined') return [];
    const w = F.toWorld(t.x, t.z), s = t.size || 1;
    // (29_obstacles.js: the one law; WS-142: a leaning piece's chain topped by what its lean lifts - lyingTilt, lying's to the bit unleant)
    return (TREE_HITS.lyingTilt || TREE_HITS.lying)(g.bb, s, g.sticks, w[0], w[1], t.y - 0.05 - (t.sink || 0) * s, (t.yaw || 0) + F.yaw, t.tilt);
  }
  function groundHits(t, F, a) { for (const q of groundChain(t, F)) a.push(q[0], q[1], q[2], q[3], q[4]); }
  if (typeof window !== 'undefined') window.PREMISES_GROUND_CHAIN = (t, F) => groundChain(t, F || O.frame);   // (GATE AFB0220 / the probes)
  // G1330 (TREE-HITBOX): THE RECORD TREES' TRUNKS for the solver (world.treeHits 'prem', 29_obstacles.js TREE_HITS):
  // the drawn tree's - the subject's height (treeTrunk, the pack's) x its size, the foot where it is drawn (its sink
  // included). Only what the game draws: a stub cone is the bench's, and nothing is drawn before the pack is in
  function hitTrees(ready) {
    const TH = (o.game && world && world.treeHits && typeof TREE_HITS !== 'undefined') ? world.treeHits : null;
    if (!TH) return;
    const F = O.frame, a = [], tk = [0, 0];
    if (ready && typeof treeTrunk === 'function') for (const t of O.records.trees) {
      if (!t.key || t.key === 'stub|tree') continue;
      if (groundPiece(t.key)) { groundHits(t, F, a); continue; }   // AFB-0220: a log, a stump, a boulder lies, it is not a trunk
      const tt = treeTrunk(t.key); if (!tt) continue;
      const w = F.toWorld(t.x, t.z), foot = t.y - 0.05 - (t.sink || 0) * t.size;
      TREE_HITS.trunkOf(tt.h * t.size, tt.wf, tk);
      a.push(w[0], w[1], foot, tk[0], foot + tk[1]);
    }
    if (a.length) TH.set('prem', a); else TH.drop('prem');
    // AFB-0220: the poles whose record says `trunk: true` - a trunk cylinder each (TREE_HITS.pole), met by the beams as a tree is;
    // their own set, so the trees' census reads 'prem' as before
    const pl = [];
    for (const ob of O.records.objects || []) if (ob.kind === 'prop' && ob.trunk && typeof TREE_HITS !== 'undefined' && TREE_HITS.pole) {
      const w = F.toWorld(ob.x, ob.z), q = TREE_HITS.pole(ob.key, w[0], w[1], ob.y, +ob.s || 1); if (q) pl.push(...q); }
    if (pl.length) TH.set('prem:poles', pl); else TH.drop('prem:poles');
  }
  // THE RECORD TREES BY CELL (G556; AFB-0220 made it a function: the whole list when the fill is not there, the ground
  // pieces alone when it is): a 64 m cell's trees per species, one InstancedMesh per rung part, the cell a THREE.LOD
  function treeCells(trees) {
    let tris = 0;
    const F = O.frame;
    // (WS-142: the grouping is PG.treeCellsOf - one list per (cell, key), so N rocks of one kind in a cell are ONE InstancedMesh a
    //  rung part; a placed rock's lean [rx, rz] turns its instance after its yaw)
    const CELL = 64, cells = PG.treeCellsOf(trees, F, CELL), mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pos = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), qt = new THREE.Quaternion(), eu = new THREE.Euler();
    const rungs = new Map();
    const rungOf = (key, r) => { const k = key + '#' + r; if (!rungs.has(k)) { let B = null; try { B = treeBuild(THREE, key, r, 'rungs'); } catch (e) {} rungs.set(k, B); } return rungs.get(k); };
    for (const c of cells.values()) {
      const lod = new THREE.LOD(); lod.name = 'trees:cell'; lod.position.set(c.x, 0, c.z);
      // (AFB-0220) a ladder shorter than the bands (a ground piece's one rung) is not built again per band: its last rung
      // holds to TREE_GONE
      const nR = key => { const g = groundPiece(key); return g ? g.rungs : 3; }, top = Math.max(...Array.from(c.keys.keys()).map(nR), 1);
      for (let r = 0; r < Math.min(3, top); r++) {
        const g = new THREE.Group();
        for (const [key, list] of c.keys) {
          if (r >= nR(key)) continue;
          const B = rungOf(key, r); if (!B || !B.parts) continue;
          if (r === 0) tris += B.tris * list.length;
          for (const p of B.parts) {
            const m = new THREE.InstancedMesh(p.geo, p.mat, list.length);
            list.forEach((e, i) => { pos.set(e[0] - c.x, e[1], e[2] - c.z); q.setFromAxisAngle(up, e[3]); if (e[5]) q.multiply(qt.setFromEuler(eu.set(e[5][0], 0, e[5][1]))); sc.setScalar(e[4]); m.setMatrixAt(i, mtx.compose(pos, q, sc)); });
            m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere();
            m.castShadow = r < 2; m.receiveShadow = true; m.userData.sharedGeo = true;   // the far rung (132-900 m) casts none (G557)
            if (p.cutout) m.customDepthMaterial = treeDepth(p.mat);
            g.add(m);
          }
        }
        lod.addLevel(g, TREE_BANDS[r]);
      }
      lod.addLevel(new THREE.Group(), TREE_GONE);
      G.trees.add(lod);
    }
    return { tris, cells: cells.size };
  }
  function buildTrees() {
    hitTrees(typeof treeBuild === 'function' && typeof treeReady === 'function' && treeReady());
    for (const c of G.trees.children.slice()) { G.trees.remove(c); c.traverse(m => { if (m.geometry && !m.userData.sharedGeo && m.geometry !== stubGeo && m.geometry !== stubTrunk) m.geometry.dispose(); }); }
    const ready = typeof treeBuild === 'function' && typeof treeReady === 'function' && treeReady();
    let tris = 0;
    const F = O.frame;
    // THE RECORD TREES INSTANCED (G556, 2026-09-24, the user: "unplayable, and unacceptable performance drop for a
    // single town"): Metlakatla placed 3 644 trees and each was its own THREE.LOD of ~6 meshes - 21 864 draws (and as
    // many in the shadow pass) over the town. In the game they go by CELL: the trees of a 64 m cell, per species, one
    // InstancedMesh per rung part, the cell a THREE.LOD on the same bands and cull as a tree had (the rung is the
    // cell's, from its centre - +-45 m on a band edge). The rungs' shared geometry and materials are the ones the
    // cover ring already instances. The bench keeps a LOD a tree (the editor's own path).
    // TOWN-1 (2026-11-07, the user: "priority on the trees, because that's for me a bug, really"): THE TOWN'S TREES JOIN
    // THE FOREST. The cells below popped a whole 64 m cell's trees a rung at once (the rung read from the cell's centre),
    // had no impostor and no fade, and ended at TREE_GONE (900 m), where the island's trees stand to 9 km. In the game
    // the list now goes to the forest's fill (render_world TREE_FILL.town): each tree walked into its fill chunk as one
    // more record - the island's rungs, fades, impostors and reach. The trunks stay here (hitTrees above). The cells stay
    // as the fallback (no fill, the pack not in) and the before: ?towntrees=0
    const TF = (o.game && ready && typeof window !== 'undefined' && window.TREE_FILL && window.TREE_FILL.town
      && !(typeof location !== 'undefined' && /[?&]towntrees=0(&|$)/.test(location.search || ''))) ? window.TREE_FILL : null;
    if (TF) {
      const list = [];
      const ground = [];
      for (const t of O.records.trees) {
        if (!t.key || t.key === 'stub|tree') continue;
        if (groundPiece(t.key)) { ground.push(t); continue; }   // AFB-0220: the fill draws trees; a ground piece goes to the cells
        const w = F.toWorld(t.x, t.z);
        list.push({ key: t.key, x: w[0], y: t.y, z: w[1], yaw: t.yaw + F.yaw, size: t.size, sink: t.sink || 0 });
      }
      const r = TF.town(list); townHanded = TF;
      stats.trees = O.records.trees.length; stats.treeTris = 0; stats.treeCells = 0; stats.townFill = r;
      if (ground.length) { const gc = treeCells(ground); stats.treeTris = gc.tris; stats.treeCells = gc.cells; stats.groundPieces = ground.length; }
      return;
    }
    if (townHanded) { townHanded.town([]); townHanded = null; }   // (the forest gives them back: the cells draw them)
    if (o.game && ready) {
      const gc = treeCells(O.records.trees);
      stats.trees = O.records.trees.length; stats.treeTris = gc.tris; stats.treeCells = gc.cells;
      return;
    }
    for (const t of O.records.trees) {
      const w = F.toWorld(t.x, t.z);
      let obj;
      if (ready && t.key && t.key !== 'stub|tree') {
        obj = new THREE.LOD(); obj.name = 'tree:' + t.key;
        for (let r = 0; r < 3; r++) {
          const B = treeBuild(THREE, t.key, r, 'rungs');
          const g = new THREE.Group();
          for (const p of B.parts) { const m = new THREE.Mesh(p.geo, p.mat); m.castShadow = true; m.receiveShadow = true; m.userData.sharedGeo = true; if (p.cutout) m.customDepthMaterial = treeDepth(p.mat); g.add(m); }
          obj.addLevel(g, TREE_BANDS[r]);
          if (r === 0) tris += B.tris;
        }
        // ...AND A CULL LEVEL. The ladder was 0 / 60 / 132 m with no end, so the
        // 132 m rung drew at ANY distance: at Metlakatla's 744 trees that is
        // thousands of draws for things a few pixels across, and the perf session
        // names record trees as the premises' biggest unhandled item. A garden tree
        // past TREE_GONE is not what you are looking at, and the island's own fill
        // and stand cards carry the wood's impression out there.
        obj.addLevel(new THREE.Group(), TREE_GONE);
        obj.scale.setScalar(t.size);
        obj.position.set(w[0], t.y - 0.05 - (t.sink || 0) * t.size, w[1]);
      } else {
        obj = new THREE.Group(); obj.name = 'tree:stub';
        obj.visible = !o.game;      // a stub cone is a BENCH placeholder; the game waits for the pack
        const c = new THREE.Mesh(stubGeo, stubMat), k = new THREE.Mesh(stubTrunk, trunkMat);
        c.castShadow = k.castShadow = true; c.userData.sharedGeo = k.userData.sharedGeo = true;
        obj.add(c, k);
        obj.scale.setScalar((t.h || 12) / 11);
        obj.position.set(w[0], t.y, w[1]);
        tris += 30;
      }
      obj.rotation.y = t.yaw + F.yaw;
      obj.userData.tree = t;
      G.trees.add(obj);
    }
    stats.trees = O.records.trees.length; stats.treeTris = tris;
  }

  // ---- G2063 (TOWN-GEO): the town's geometry, later ------------------------------------------------------------------
  // the town's own box (world), from its entries' shapes: where the host measures the eye's reach from
  function geoBox() {
    if (GEO.box !== undefined) return GEO.box;
    const F = O.frame, L = O.rec.layers; let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    const at = (lx, lz) => { const w = F.toWorld(lx, lz); if (w[0] < x0) x0 = w[0]; if (w[0] > x1) x1 = w[0]; if (w[1] < z0) z0 = w[1]; if (w[1] > z1) z1 = w[1]; };
    for (const k of Object.keys(L)) for (const e of (Array.isArray(L[k]) ? L[k] : [])) {
      if (!isTown(e)) continue;
      for (const q of e.poly || e.pts || []) at(q[0], q[1]);
      if (e.at && isFinite(e.at.x)) at(e.at.x, e.at.z); else if (isFinite(e.x) && isFinite(e.z)) at(e.x, e.z);
    }
    return (GEO.box = isFinite(x0) ? { x0, z0, x1, z1 } : null);
  }
  // metres from (x, z) to the town's box (0 inside; Infinity: nothing waits)
  function geoDist(x, z) { if (!GEO.pending) return Infinity; const b = geoBox(); if (!b) return Infinity; return Math.hypot(Math.max(b.x0 - x, x - b.x1, 0), Math.max(b.z0 - z, z - b.z1, 0)); }
  // the town's patch blocks and roads, in slices (a chunk, a level, a road a yield); returns the world box the host sinks its
  // ground under (null: nothing built, or a rebuild came between - the next rebuild decides again)
  function* geoLaterSteps() {
    if (!GEO.pending || !patch || !patchAct) return null;
    // the whole record's active set: a chunk is active when ANY feature marks it, so it is the base set (built) and the
    // town's own features' marks - only those are walked here (the same set activeChunks(b, null) gives)
    const ep = GEO.epoch, b = patchExtent(), old = patchAct, A = activeChunks(b, e => !isTown(e));
    for (const k of old.act) A.act.add(k);
    yield 'town chunks';
    if (ep !== GEO.epoch) return null;
    const blocks = new Set(); let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const k of A.act) {
      if (old.act.has(k)) continue;
      const [ci, cj] = k.split(',').map(Number);
      x0 = Math.min(x0, ci * PCH); z0 = Math.min(z0, cj * PCH); x1 = Math.max(x1, (ci + 1) * PCH); z1 = Math.max(z1, (cj + 1) * PCH);
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) { const kk = A.key(ci + di, cj + dj); if (A.act.has(kk)) blocks.add(patchBlockOf(kk)); }
    }
    GEO.split = false;   // from here every build is the whole record's
    if (GEO.wait) paveAskTown();   // WS-632 (3): the roads and polygons on the worker while the patch is built
    if (blocks.size) { const g = buildPatchSteps({ A, blocks }); for (;;) { const r = g.next(); if (r.done) break; yield r.value; if (ep !== GEO.epoch) return null; } }
    yield 'roads: the setup';   // (WS-857: the roads' setup a step of its own - a plain boundary)
    if (ep !== GEO.epoch) return null;
    const g2 = buildRoadsSteps(true); for (;;) { const r = g2.next(); if (r.done) break; yield r.value; if (ep !== GEO.epoch) return null; }
    yield 'town freeze';
    freezeStatic(false);   // (the new ones alone: the rest stays as frozen as it was)
    GEO.pending = false; stats.townGeo = { blocks: blocks.size, at: Math.round(performance.now()),
      eyeD: (() => { const e = o.eye ? o.eye() : null, bx = geoBox(); return e && bx ? Math.round(Math.hypot(Math.max(bx.x0 - e.x, e.x - bx.x1, 0), Math.max(bx.z0 - e.z, e.z - bx.z1, 0))) : null; })(),   // (WS-632 (3), A0's condition 1: the eye's distance from the town's box when its ground and roads are in)
      worker: Object.assign({}, TGW) };
    return isFinite(x0) ? { x0: x0 - PCH, z0: z0 - PCH, x1: x1 + PCH, z1: z1 + PCH } : null;
  }

  // ---- rebuild ---------------------------------------------------------------------------------
  // G680: rebuildSteps is the rebuild as a generator - the game's first rebuild runs under the roll-out screen a
  // slice per task (render_world's buildWorldSceneSteps: yield*); rebuild() runs it to the end (an edit, the bench)
  // (G3082 EDITOR-PERF) the rebuild's time BY STEP (stats.steps: the composition and the patch before the first step's
  // name, then each named step - materials, lots, roads, runways, trams, houses, trees, freeze): the flight recorder's
  // 'edit' events carry it, so a slow edit in the user's log says what ran
  function rebuild(dirty) {
    const g = rebuildSteps(dirty), T = {}; let k = 'compose', t = performance.now();
    for (;;) { const r = g.next(), n = performance.now(); T[k] = +((T[k] || 0) + n - t).toFixed(1); t = n; if (r.done) { if (r.value) r.value.steps = T; return r.value; } k = String(r.value); }
  }
  // THE EDITOR CLOSED (G2917; the user's log: 'back to flight' a 67 s frame): what the editor added goes - the outlines,
  // the handles, the ghosts, a drag's carried groups - and NOTHING is rebuilt: the world already stands as the last edit's
  // rebuild made it (the editor rebuilds on every edit); close() rebuilt the whole of it to take the outlines off
  function editEnd() {
    previewEnd();
    for (const c of G.outlines.children.slice()) { G.outlines.remove(c); if (c.geometry) c.geometry.dispose(); if (c.material) c.material.dispose(); }
    LINES.clear();
    for (const c of G.plots.children.slice()) if (/^item:/.test(c.name || '')) { G.plots.remove(c); c.geometry.dispose(); c.material.dispose(); }   // (G3005 fix: the feet are the editor's)
    for (const h of HANDLES) G.handles.remove(h);
    for (const l of STEMS) { G.handles.remove(l); l.geometry.dispose(); }
    HANDLES.length = 0; STEMS.length = 0;
    ghost(null); ghostModel(null);
    // the strips' taxi patterns are the editor's in the game (buildRunways draws them only while editing)
    PVC.map.clear(); PVC.flush = true;   // (G2961: the patterns go below)
    if (o.game) for (const c of G.runways.children.slice()) if (/^pattern:/.test(c.name || '')) { G.runways.remove(c); c.traverse(m => { if (m.geometry && !m.userData.sharedGeo) m.geometry.dispose(); }); }
    selectedId = null;
  }
  // THE EDITOR OPENED ON THE WORLD IT SEES (G3083 EDITOR-PERF). The editor's mount rebuilt the whole record (composed again,
  // every road, the strips, the houses' sync, the trees, the freeze) to draw what only an open editor shows - the outlines,
  // the handles, the strips' taxi patterns - though the record it mounts is, as a rule, the very one this renderer stands
  // (the game hands the editor its world's). Then only those are drawn: true. Anything else - another record (a wip slot,
  // a fold that changed it), the town still owed (GEO.split: the editor's rebuild builds it at once), not the game, an
  // edit's rebuild still due, ?editfast=0 (window.FLYDIY_EDITFAST = false) - false, and the caller rebuilds as before
  function editStart(r) {
    if (!o.game || !O || !O.rec || GEO.split || GEO.pending || composedFresh || (typeof window !== 'undefined' && window.FLYDIY_EDITFAST === false)) return false;
    let same = false; try { same = JSON.stringify(PG.normalise(r)) === JSON.stringify(rec); } catch (e) { same = false; }
    if (!same) return false;
    const t0 = performance.now();
    buildOutlines(); buildHandles(); buildRunways();
    stats.editStart = +(performance.now() - t0).toFixed(1);
    return true;
  }
  function* rebuildSteps(dirty) {
    const t0 = performance.now();
    GEO.epoch++;   // G2063: a town build under way is stale now (geoLaterSteps checks)
    if (GEO.split && o.editing && o.editing()) GEO.split = GEO.pending = false;   // (the editor's rebuild is the whole record's, the town at once)
    previewEnd();   // G1400: a drag's carried groups back where they were built, before anything compares seeds
    // G1656 A SOUND EDIT COMPOSES NOTHING: the record's sounds move no ground, no plot, no house - their marks are redrawn,
    // the ambience is told by the editor (AMBIENCE.soundsChanged), the next real edit composes them into the world
    if (dirty && dirty.layer === 'sounds' && O) {
      if (o.editing()) { soundOutlines(); buildHandles(); }
      stats.ms = performance.now() - t0; stats.rebuilt = 0;
      return stats;
    }
    stats.composeMs = 0;
    if (!(composedFresh && dirty === undefined)) { const tc = performance.now(); O = composeNow(); stats.composeMs = +(performance.now() - tc).toFixed(1); hwCompose(); }
    composedFresh = false;
    // G2063: a stand within the town's reach (a place in Metlakatla, the one loading's anchor) builds the town at once
    if (GEO.split && o.anchor && o.geoReach > 0) { GEO.box = undefined; let a = null; try { a = o.anchor(); } catch (e) { a = null; }
      if (a && isFinite(a[0]) && isFinite(a[2]) && geoDist(a[0], a[2]) < o.geoReach) GEO.split = GEO.pending = false; }
    if (!GEO.split && GEO.pending) GEO.pending = false;   // (WS-632 (3): a whole rebuild between geoLaterSteps' split and its end has the town in it - still pending, its roads were built again beside it)
    refreshBounds();
    let n = 0;
    const groundDirty = !dirty || !dirty.bbox || dirty.ground !== false;
    // (G3002) the roads kept: a whole rebuild starts them over; a ground edit's box builds again the roads it touches
    if (!dirty || !dirty.bbox) RC.flush = true; else if (groundDirty) { const pd = (dirty.pad || 0) + 2, b = dirty.bbox; RC.box = { x0: b.x0 - pd, z0: b.z0 - pd, x1: b.x1 + pd, z1: b.z1 + pd }; }
    if (!dirty || !dirty.bbox) PVC.flush = true; PVC.box = (dirty && dirty.bbox && groundDirty) ? Object.assign({}, RC.box) : null;   // (G2961)
    if (o.game) {
      // (G2917) an editor's edit re-patches the BLOCKS its box touches (G2063's part build), not the whole patch: an
      // island-long road's corridor was every block of the island, re-sampled at 2 m for one point moved
      // (PERF-WORLDBUILD ?roadw=1: the roads and the aprons asked of the house worker as the whole rebuild's patch starts -
      //  behind the patch's own queries, before the strips: the page's order of stages)
      if (groundDirty) { const pb = patchPartFor(dirty), gP = pb ? buildPatchSteps(pb) : buildPatchSteps(); for (;;) { const rP = gP.next(); if (rP.done) break; if (!dirty && !pb) paveAsk(); yield rP.value; } n = 1; }
      if (!dirty) paveAsk();   // (no patch built: asked here)
      yield 'materials';
      yield* paintMaterialsSteps();   // (PERF-WORLDBUILD: the raster the house worker's under ?patchw=1)
      yield 'lots';
      placeLots();
      yield 'roads';
      yield* buildRoadsSteps();
      yield 'runways';
      buildRunways();
      yield 'trams';
      syncTrams();   // the trams run in the game whether or not the editor is open (G398.3)
      syncTraffic();
      syncAnimals();
      yield 'houses';
      if (o.editing()) { buildOutlines(dirty); buildHandles(); markDirty(dirty); }   // (G3084: the outlines its box concerns)
      else { for (const c of G.outlines.children.slice()) { G.outlines.remove(c); if (c.geometry) c.geometry.dispose(); } LINES.clear(); for (const h of HANDLES) G.handles.remove(h); HANDLES.length = 0; for (const m of JMARKS) G.handles.remove(m); JMARKS.length = 0; }
      syncHouses();
      // (PERF-WORLDBUILD, 23 Nov 2026: under a host's budget the town's host is made in steps HERE, behind hwPrefetch's own
      //  guards - its ktBuild below then finds it made; the same call at the same place otherwise)
      if (typeof window !== 'undefined' && window.FLYDIY_WORLD_BUDGET && CITY.on && hwOn() && o.anchor && o.prefetchReach > 0 && !ktWait()) yield* cityBuildSteps();
      hwPrefetch();   // G831: the town step's own dispatch, now - the worker generates while the page lays out the rest
      // THE GAME HAD NEVER DRAWN A RECORD TREE (2026-09-23, the user: "I can see no
      // trees in no garden nor empty lots"). This early return is the game's whole
      // rebuild, and `buildTrees()` sat below it in the BENCH path only - so
      // `planForest` composed its trees into the record, the gate counted them, the
      // panel reported them, and the renderer walked past the list. Nobody had noticed
      // because until this week no record carried one.
      yield 'trees';
      buildTrees();
      if (LIFE) { LIFE.set(rec.life); LIFE.dirty(); stats.life = 1; }
      yield 'freeze';
      freezeStatic(true);
      stats.tris = patch ? patch.userData.tris : 0; stats.chunks = patch ? patch.userData.chunks.length : 0; stats.patchBlocks = patch ? patch.userData.blocks : 0; stats.ms = performance.now() - t0; stats.rebuilt = n;
      return stats;
    }
    if (!dirty || !dirty.bbox) {
      if (groundDirty) { for (let i = ci0; i <= ci1; i++) for (let j = cj0; j <= cj1; j++) { buildChunk(i, j); n++; } buildWater(); }
    } else if (groundDirty) {
      const F = O.frame, b = dirty.bbox, pad = (dirty.pad || 0) + 2;
      const c = [F.toWorld(b.x0 - pad, b.z0 - pad), F.toWorld(b.x1 + pad, b.z0 - pad), F.toWorld(b.x1 + pad, b.z1 + pad), F.toWorld(b.x0 - pad, b.z1 + pad)];
      const wx0 = Math.min(...c.map(p => p[0])), wx1 = Math.max(...c.map(p => p[0])), wz0 = Math.min(...c.map(p => p[1])), wz1 = Math.max(...c.map(p => p[1]));
      for (let i = Math.max(ci0, Math.floor(wx0 / CHUNK)); i <= Math.min(ci1, Math.floor(wx1 / CHUNK)); i++)
        for (let j = Math.max(cj0, Math.floor(wz0 / CHUNK)); j <= Math.min(cj1, Math.floor(wz1 / CHUNK)); j++) { buildChunk(i, j); n++; }
    }
    placeLots();
    paintOverlay();
    paintWear();
    paintMaterials();
    buildOutlines();
    syncTrams();
    syncTraffic();
    syncAnimals();
    buildRunways();
    buildHandles();
    syncHouses();
    if (LIFE) { LIFE.set(rec.life); LIFE.dirty(); stats.life = 1; }
    buildTrees();
    stats.tris = 0; for (const [, m] of chunks) stats.tris += m.geometry.index.count / 3;
    stats.chunks = chunks.size; stats.ms = performance.now() - t0; stats.rebuilt = n;
    return stats;
  }

  // ---- queries --------------------------------------------------------------------------------
  function hit(x, z) {
    const F = O.frame, L = F.toLocal(x, z);
    let best = null, bestA = Infinity, near = null, nearD = 1.5;
    for (const [id, e] of LINES) {
      if (id.endsWith(':sel') || e.mark) continue;
      const en = e.entry;
      if (en.poly) {
        if (PG.inPoly(en.poly, L[0], L[1])) { const a = Math.abs(PG.polyArea(en.poly)); if (a < bestA) { bestA = a; best = e; } }
        else { const d = PG.sdPoly(en.poly, L[0], L[1]); if (d < nearD) { nearD = d; near = e; } }
      } else if (en.pts) {
        const ln = en.curve === 'spline' ? PG.roadLine(en) : en.pts;   // (G2890: a spline road is picked on its curve)
        for (let i = 0; i + 1 < ln.length; i++) { const d = PG.distPtSeg(L[0], L[1], ln[i], ln[i + 1]) - (en.w || en.width || 4) / 2; if (d < nearD) { nearD = d; near = e; } }
      }
    }
    for (const r of O.runways) if (PG.inPoly(PG.runwayBox(r, 2), L[0], L[1])) return { id: r.id, layer: 'runways', entry: PG.findById(rec, r.id).entry };
    for (const p of O.pavePolys || []) if (PG.inPoly(p.poly, L[0], L[1])) { const f = featOf(p.id); if (f) return f; }
    for (const it of O.records.items) if (PG.inPoly(it.foot, L[0], L[1])) { const f = PG.findById(rec, it.site); if (f) return { id: it.site, layer: 'sites', entry: f.entry, item: it.item }; }
    // a hand-placed tree within two metres wins over the polygon under it
    // (G2891 c3: a parked aeroplane by its size - pickR)
    let tree = null, td = Infinity;
    for (const ob of rec.layers.objects) if (ob.kind === 'tree' || ob.kind === 'prop' || ob.kind === 'billboard' || ob.kind === 'aircraft' || ob.kind === 'animal') { const d = Math.hypot(ob.x - L[0], ob.z - L[1]); if (d < pickR(ob) && d < td) { td = d; tree = ob; } }
    if (tree) return { id: tree.id, layer: 'objects', entry: tree };
    // G1656: a point sound within three metres of its pin
    let snd = null, sd = 3;
    for (const so of rec.layers.sounds || []) if (!so.poly && isFinite(+so.x)) { const d = Math.hypot(so.x - L[0], so.z - L[1]); if (d < sd) { sd = d; snd = so; } }
    if (snd) return { id: snd.id, layer: 'sounds', entry: snd };
    const r = near || best;
    return r ? { id: r.entry.id, layer: r.layer, entry: r.entry } : null;
  }
  // EVERYTHING UNDER THE CURSOR (G3006; the user: "issue with overlapping assets, since I can select only one ... cycle
  // through possible selectable assets by clicking a few times on them, and select the polygons last"): every pickable
  // at the point, BY KIND - a placed model / tree / animal (nearest first), a site's item, a road (nearest line first),
  // a strip, then the polygons last (an area or a paved polygon, the smallest first) - each feature once. The editor's
  // click cycles through it; hit() stays the one answer the scripts and the rest read
  function hitAll(x, z) {
    const F = O.frame, L = F.toLocal(x, z), out = [], seen = new Set();
    const put = (rank, d, h) => { if (h && !seen.has(h.id + '|' + (h.item || ''))) { seen.add(h.id + '|' + (h.item || '')); out.push([rank, d, h]); } };
    for (const ob of rec.layers.objects) if (ob.kind === 'tree' || ob.kind === 'prop' || ob.kind === 'billboard' || ob.kind === 'aircraft' || ob.kind === 'animal') {
      const d = Math.hypot(ob.x - L[0], ob.z - L[1]); if (d < pickR(ob)) put(0, d, { id: ob.id, layer: 'objects', entry: ob }); }
    for (const so of rec.layers.sounds || []) if (!so.poly && isFinite(+so.x)) { const d = Math.hypot(so.x - L[0], so.z - L[1]); if (d < 3) put(0, d, { id: so.id, layer: 'sounds', entry: so }); }   // G1656: a point sound within three metres of its pin
    for (const it of O.records.items) if (it.foot && PG.inPoly(it.foot, L[0], L[1])) { const f = PG.findById(rec, it.site); if (f) put(1, 0, { id: it.site, layer: 'sites', entry: f.entry, item: it.item }); }
    // (G2891 c1: a strip's club hangar or stand under the point - the strip, ranked with the site items)
    { const gb = PG.runwayGrab ? PG.runwayGrab(rec, L[0], L[1]) : null; if (gb) { const f = PG.findById(rec, gb.id); if (f) put(1, gb.d, { id: gb.id, layer: 'runways', entry: f.entry, grab: gb.key }); } }
    for (const [id, e] of LINES) {
      if (id.endsWith(':sel')) continue;
      const en = e.entry;
      if (en.pts && !en.poly) {
        const ln = en.curve === 'spline' ? PG.roadLine(en) : en.pts; let dm = Infinity;
        for (let i = 0; i + 1 < ln.length; i++) dm = Math.min(dm, PG.distPtSeg(L[0], L[1], ln[i], ln[i + 1]) - (en.w || en.width || 4) / 2);
        if (dm < 1.5) put(2, dm, { id: en.id, layer: e.layer, entry: en });
      } else if (en.poly && PG.inPoly(en.poly, L[0], L[1])) put(4, Math.abs(PG.polyArea(en.poly)), { id: en.id, layer: e.layer, entry: en });
    }
    for (const r of O.runways) if (PG.inPoly(PG.runwayBox(r, 2), L[0], L[1])) { const f = PG.findById(rec, r.id); if (f) put(3, 0, { id: r.id, layer: 'runways', entry: f.entry }); }
    for (const p of O.pavePolys || []) if (PG.inPoly(p.poly, L[0], L[1])) { const f = featOf(p.id); if (f) put(4, Math.abs(PG.polyArea(p.poly)), f); }
    out.sort((a, b) => (a[0] - b[0]) || (a[1] - b[1]));
    return out.map(q => Object.assign({ kind: ['object', 'site item', 'road', 'strip', 'polygon'][q[0]] }, q[2]));
  }
  // G2891 (SCENERY-ED-1 c3): a placed object's pick radius - an aeroplane's from its drawn size (the group's bounding sphere,
  // measured once and kept on the group), else the core's rule (PG.objectPickR: 2.5 m x its scale, 6 m for an aeroplane)
  function pickR(ob) {
    if (ob.kind !== 'aircraft' || !PG.objectPickR) return PG.objectPickR ? PG.objectPickR(ob) : 2.5 * Math.max(1, +ob.s || 1);
    const h = HOUSES.get('ob:' + ob.id), g = h && h.grp;
    if (g && g.userData.pickR === undefined) { try { const sp = new THREE.Box3().setFromObject(g).getBoundingSphere(new THREE.Sphere()); g.userData.pickR = isFinite(sp.radius) && sp.radius > 0 ? sp.radius : 0; } catch (e) { g.userData.pickR = 0; } }
    return PG.objectPickR(ob, g ? g.userData.pickR : undefined);
  }
  // G2891 (c1): what a press at a WORLD point grabs of a strip's own things (the club hangar, the stand): { id, key } or null
  function grabAt(x, z) { if (!PG.runwayGrab) return null; const L = O.frame.toLocal(x, z); return PG.runwayGrab(rec, L[0], L[1], o.shedDims ? o.shedDims() : null); }   // (G3096: the shed as drawn)
  // (v1.36) a composed entry's feature in the record: itself, or the AREA it expanded from (its id, or '<area>~d' and the like)
  function featOf(id) {
    const f = PG.findById(rec, id); if (f) return { id, layer: f.layer, entry: f.entry };
    const a = PG.areaOfEntry ? PG.areaOfEntry(rec, id) : null;
    return a ? { id: a.area.id, layer: 'areas', entry: a.area } : null;
  }
  function handles(id) {
    const out = [];
    for (const h of HANDLES) if (h.userData.handle.id === id) out.push({ key: h.userData.handle.key, p: [h.position.x, h.position.y, h.position.z], mid: !!h.userData.handle.mid });
    return out;
  }
  function pickHandle(ray) {
    let best = null, bestD = Infinity;
    for (const h of HANDLES) { const r = h.scale.x * 1.6; const d = ray.distanceToPoint(h.position); if (d < r && d < bestD) { bestD = d; best = h.userData.handle; } }
    return best;
  }
  function dispose() {
    if (townHanded) { try { townHanded.town([]); } catch (e) {} townHanded = null; }   // TOWN-1: the town's trees leave the forest with it
    RC.map.clear();   // (G3002: the kept roads go with the rest)
    if (LIFE) LIFE.dispose();
    if (ANIM) { ANIM.dispose(); ANIM = null; }
    { const R = OBS(); if (R) for (const id of OBST_IDS) R.remove(id); OBST_IDS.clear(); }
    for (const [, m] of chunks) m.geometry.dispose();
    if (patch) { patch.traverse(m => { if (m.geometry) m.geometry.dispose(); }); patch = null; }
    chunks.clear();
    for (const [, L] of LINES) { L.line.geometry.dispose(); L.line.material.dispose(); }
    LINES.clear();
    for (const c of G.roads.children) if (c.isMesh) disposePav(c);   // G925: the pavement's rows (and an own material's MATS entry) given back
    if (KT.host) { KT.host.dispose(); KT.host = null; }   // (C3c)
    for (const k of ['st', 'tr']) if (PRINT[k]) { root.remove(PRINT[k]); PRINT[k].dispose(); PRINT[k] = null; }   // (G3543)
    if (PRINT.mat) { PRINT.mat.alphaMap.dispose(); PRINT.mat.dispose(); PRINT.geo.dispose(); PRINT.geoTr.dispose(); PRINT.mat = PRINT.geo = PRINT.geoTr = null; }
    PRINT.cars.length = 0; PRINT.lifeList = []; PRINT.life = -1;
    scene.remove(root);
  }

  const R = {
    root, groups: G, stats,
    lotsNear,   // G3210: the lots' cells drawn near the eye only (render_world, every 10 frames)
    smallFar: SMALLF, smallFarTick,   // SMALL-FAR
    townMeter, townFrame: new Float64Array(3), town: TM,   // G3415: the town meter (render_world reads it once a frame; [ms, items, KB] of the last frame; TM.parts / TM.lastParts by part)
    ring: () => ({ houses: HR.ring ? Object.assign({}, HR.ring.stats) : null, cells: HRC.ring ? Object.assign({}, HRC.ring.stats) : null, lots: LOTR.ring ? Object.assign({}, LOTR.ring.stats) : null, unsettled: HR.unsettled.size, on: RING_ON }),   // G3416: the near rings
    rebuild, rebuildSteps, preview, previewEnd, editEnd, step, dispose, ghost, ghostModel, hit, handles, pickHandle, scaleHandles, heightAt, tick, trams: () => Array.from(TRAMS.keys()),
    objectEdit, hitAll, grabAt,
    trafficReach: m => { if (m !== undefined) TRAFFIC_REACH.m = Math.max(0, +m || 0); return TRAFFIC_REACH.m; },   // (G3087)
    patchFar: on => { if (on === false) { for (const [, c] of FAR.cells) { c.shown = false; c.mesh.visible = false; for (const l of c.lods) l.visible = true; if (c.each) { c.each.on.fill(false); c.each.st = null; } } FAR.job.length = 0; FAR.ready.length = 0; FAR.pend = false; FAR.on = false; } else if (on === true) FAR.on = true; return { on: FAR.on, cells: FAR.cells.size, src: FAR.src.size }; },   // (G3088: the census's A/B; true again - the next tick merges)
    snapHint, relineEntry,
    animals: () => (ANIM ? ANIM.list() : []),
    animalRun: () => ANIM,
    // (WS-533) the traffic round a point for the van's driver: the posed cars within r m ([{ x, z, hx, hz, v, L, W }]); and the
    // van itself as the traffic's guest (fn or null)
    trafficNear: (x, z, r) => { const out = []; for (const [, t] of TRAFFIC) { const b = t.box; if (!b || !t.shown || x < b[0] - r || x > b[2] + r || z < b[1] - r || z > b[3] + r) continue;
      for (const c of t.cars) { const p = c.grp.position; if (c.hx == null || Math.abs(p.x - x) > r || Math.abs(p.z - z) > r) continue; out.push({ x: p.x, z: p.z, hx: c.hx, hz: c.hz, v: c.v, L: c.K.L, W: c.K.W || 1.8 }); } }
      return out; },
    trafficGuest: fn => { GUEST = typeof fn === 'function' ? fn : null; },
    traffic: () => Array.from(TRAFFIC, ([id, t]) => ({ road: id, cars: t.cars.map(c => ({ key: c.key, s: c.s, dir: c.dir, v: c.v, x: c.grp.position.x, y: c.grp.position.y, z: c.grp.position.z, hit: c.hit })) })),
    soundObjects,                                                  // G1663 (SND-AMB-2): the movers for the sound, read-only
    // G1705 (SND-ANIMALS): the live animals for the sound, read-only and allocation-free (animal_run.js's reader: rows of
    // ANIMAL_RUN.SOUND.ROW - species, head / blowhole, velocity, state, the clock of its last blow / call event, the herd)
    animalSounds: out => (ANIM ? ANIM.sound(out) : 0),
    animalClock: () => (ANIM ? ANIM.clock() : 0),
    obstacle: id => { const R = OBS(); return R ? R.get(id) : null; },   // (G844: one record, its shape - GATE HOUSEWORKER's digest)
    obstacles: () => { const R = OBS(); return R ? R.list().filter(r => OBST_IDS.has(r.id)).map(r => ({ id: r.id, tag: r.tag, x: r.x, z: r.z, yaw: r.yaw, y0: r.y0, top: r.shape.top, cells: r.shape.cells, cell: r.shape.cell })) : []; },
    setRecord: r => { rec = PG.normalise(r); composedFresh = false; },
    lamps: LAMPS,                                                    // G449: the pool (update / mute / gain / litNow)
    // the material map as painted (a probe for scripts and the gate's eyes): the slots, whether their textures
    // arrived, and the map's weights at a world point
    // WHERE THE FINE PATCH IS (G434.1): the world's ring sinks its vertices under it - the ring's 17 m
    // chords sat above the true ground wherever it is concave and cut through every road, lot and pad
    // laid on the composed height (the user: "roads clip through terrain, the terrain shows through the
    // house patches"); `world` here so the rings can ask
    // G2115 (TERRAIN-MATCH): THE CONTACT TIER's handles (render_world.js drives it, ground_tier.js builds it): the near level's
    // law over terrainH (the solver's ground: its unsunk base and the pavement's sink apart) and over the build read (the
    // patch's own vertices), a chunk's material kind and uv law, the tier's material copy
    tier: {
      cell: PL.res[0], nR: PL.res[0],   // the near level's grid; its normals' half-span (buildPatchSteps' NRM: the 2 m differences)
      base: (x, z) => nearY(world.terrainH(x, z), x, z, null),        // the near level's unsunk ground over terrainH (its normals' law)
      sink: (x, z) => { const pr = tierPavR(); return pr && O.pavedAt ? sinkNear(O.pavedAt(x, z), pr) : 0; },   // ...and its sink under a pavement
      layerY: (x, z) => nearY(groundB(x, z), x, z, tierPavR()),        // the near level's own vertex (the build read)
      kindAt: (x, z) => { const x0 = Math.floor(x / PCH) * PCH, z0 = Math.floor(z / PCH) * PCH; return (o.patchPick && o.patchPick(x0, z0, x0 + PCH, z0 + PCH)) ? 1 : 0; },
      uv: k => (k && o.patchUV2) || o.patchUV,
      mat: k => (patchMatOf ? patchMatOf(k, true) : null),
    },
    pavedAt: (x, z, reach, skip) => (O.pavedAt ? O.pavedAt(x, z, reach, skip) : null),       // G660: the patch is sunk under a pavement's opaque interior by it (G2115: reach, skip passed on)
    patchCovers: (x, z) => !!(patchAct && patchAct.act.has(patchAct.key(Math.floor(x / PCH), Math.floor(z / PCH)))),
    patchWarm,   // (PERF-WORLDBUILD: the patch program's stand-in, above)
    patchActive: () => !!patchAct,   // (PERF-WORLDBUILD: the patch's active set is known - patchCovers answers)
    patchDepth, ringSink, tuck: PATCH_TUCK,   // G752: metres inside the patch (0 outside); the rings' sink by it (0 at the border); the two laws' dials
    patchBounds: () => (patch ? patchExtent() : null),
    // PERF-WORLDBUILD (22 Nov): what the premises still owe besides their queue - the far town's cells to merge, the obstacles
    // waiting for their registration, the life's stand (the settle gate's ledger, render_world settleStat)
    owed: () => ({ hlod: (HLOD.todo ? HLOD.todo.length : 0) + HLOD.warm.length, hit: PENDING_HIT.filter(q => q.grp.parent).length + (HITBANK.job && HITBANK.job.q.grp.parent ? 1 : 0), life: LIFE && LIFE.owedN ? LIFE.owedN() : 0 }),
    geoPending: () => GEO.pending, geoDist, geoLaterSteps, geoBox,   // G2063 (TOWN-GEO): the town's patch and roads, later (render_world drives them)
    geoWait: (on, ms) => { GEO.wait = !!on; GEO.until = on && ms > 0 ? performance.now() + ms : 0; }, townSlice: () => Object.assign({}, TSL), geoWaiting: () => { const w = GEO.waiting; GEO.waiting = false; return w; }, townGeoW: () => Object.assign({}, TGW),   // WS-632 (3): the town's geometry waits on the house worker under geoStep (WS-857: geoWait's ms, the slice's clock)
    life: LIFE,       // SCENERY LIFE: .set(rec.life), .stats, .items(cat), .masts()
    hitBank: HITBANK,   // (WS-632: the registrations in flight - must / banked counts, ms, worst)
    hlodWarm: () => ({ on: HLOD.warmSlice, cut: HLOD.warmCut, left: HLOD.warm.length }),   // (WS-635 (b): the links a spent slice put off)
    drainNear, stream, prewarm, streamState: STREAM, cellLive, hwWait, hw: HWQ,   // G830: the house worker's pending answer (a promise, or null); its queue's state   // G591/G592: the aircraft-centred stream, its dials and state; a cell with nothing queued
    // PROP-VIEW (WS-301): the town kit's props by the scenery row (gfx_settings apply): k x a kind's size is its reach; Infinity = every row to propFar
    setPropK: k => { CITY.propK = k; if (CITY.host && CITY.host.setPropK) CITY.host.setPropK(k); }, propView: () => (CITY.host && CITY.host.propView) || null, propMissing: cam => (CITY.host && CITY.host.propMissing ? CITY.host.propMissing(cam) : -1),
    detail: DETAIL, hlod: HLOD,   // the distant houses' detail cull: px (0 = off), area, hyst (PERF 2026-09-23)
    kit: KIT, kitSet,             // C3b: the town kit's look review (?kitab=...): .host (.stats, .rungs(), .setBand), kitSet('kit' | 'unique' | toggle)
    kitTown: KT, kitTownStats: ktStats, kitOf, city: CITY, cityStats,   // G3417: the town host from its pack (?cityhost=1)
      // C3c: Metlakatla on the kit (the town on): its state, its census, a plot's table row (-1: unique)
    materialSkip: () => Object.assign({ on: matSkipOn() }, MATSKIP),
    // (GATE STRIPINC 2) the map as a full paint would make it NOW - matSetup's bounds and slots, the raster into a scratch buffer -
    // against the bytes standing: { same, any }. Nothing standing is touched (the uniforms the set-up writes are the same values)
    materialFresh: () => { const keep = MMD.slice(); const S = matSetup(); const D2 = new Uint8Array(MMD.length); const any = PREM_MATERIAL_RASTER(O, D2, MMN, mb, MW, MH, S.slots); MMD.set(keep);
      let same = D2.length === keep.length; for (let i = 0; same && i < D2.length; i++) if (D2[i] !== keep[i]) same = false; return { same, any, on: uMatOn.value }; },
    materialMap: () => ({ sum: () => { let h = 2166136261; for (let i = 0; i < MMD.length; i++) { h ^= MMD[i]; h = Math.imul(h, 16777619); } return h >>> 0; },   // (the map's bytes, hashed: GATE PATCHWORKER)
      on: uMatOn.value, bounds: Object.assign({}, mb), n: MMN, slots: SLOTS.slice(), loaded: uSet.map(u => !!(u.value && u.value.image && u.value.image.complete)), at: (x, z) => { const i = Math.floor((x - mb.x0) / MW * MMN), j = Math.floor((z - mb.z0) / MH * MMN); if (i < 0 || j < 0 || i >= MMN || j >= MMN) return null; const k = (j * MMN + i) * 4; return [MMD[k], MMD[k + 1], MMD[k + 2], MMD[k + 3]]; } }),
    get game() { return !!o.game; },
    get record() { return rec; },
    get overlay() { return O; },
    select: id => {
      if ((id || null) !== selectedId) selCorner = null;
      const prev = selectedId; selectedId = id || null;
      // (G3084) a select changes two opacities and the selection's own lines - not every outline of the island
      if (outlineCache() && LINES.size && O) { const P = prev && LINES.get(prev), N = selectedId && LINES.get(selectedId); if (P) P.line.material.opacity = 0.8; if (N) N.line.material.opacity = 1; selLines(); if ((P && P.layer === 'sounds') || (N && N.layer === 'sounds')) for (const e of rec.layers.sounds || []) soundMarks(e); for (const c of G.plots.children) if (c.userData.site !== undefined && /^item:/.test(c.name || '')) c.material.opacity = c.userData.site === selectedId ? 0.95 : 0.5; }
      else buildOutlines();
      buildHandles();
    },
    editStart,
    // G2890: the corner of the selection the editor picked (null: none) - drawn white; the handles rebuilt
    corner: i => { if (i !== undefined) { selCorner = (i === null || !isFinite(+i)) ? null : +i; buildHandles(); } return selCorner; },
    get selected() { return selectedId; },
    overlayOn: on => { uOvOn.value = on ? 1 : 0; },
    groundMat, plots: () => O.records.plots, houses: HOUSES, aerodromes: () => O.aerodromes, items: () => O.records.items, links: () => O.records.links,
    patternOf: id => { const i = O.runways.findIndex(r => r.id === id); if (i < 0 || !SITE.sitePattern) return null; try { return SITE.sitePattern(O.aerodromes[i], O.runways[i].site || null); } catch (e) { return null; } },
  };
  if (KT.want) ktLoad();   // (C3c) the kit's load begins with the renderer; the town step waits for it
  return R;
}

const API = { make, composeSteps, CHUNK, LAYER_COL, ZONE_COL };
if (typeof window !== 'undefined') window.RENDER_PREMISES = API;
if (typeof module !== 'undefined' && module.exports) module.exports = API;
})();
