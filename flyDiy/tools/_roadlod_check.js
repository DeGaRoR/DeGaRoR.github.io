'use strict';
// GATE ROADLOD - the far roads on fewer rows (ROAD-FAR-LOD, pavement.js ROADLOD), under the far-strip law's three steps
// (gfx 'pavlod': 'full' none, 'coarse' past ROADLOD.near, 'auto' past ROADLOD.auto x the view's factor; A0 12 Dec, one law
// with Pacific's far strips). Node only, no page: two roads built and merged as render_premises merges them, then
//   1. THE GRIDS     the merged road carries its parts' grids (pavGrids) and roadLod takes it: chunks, a far index;
//   2. FULL          'full' (on = false) draws the merged mesh's own index, every triangle, its draw range whole;
//   3. COARSE        far from every road (20 km) the index is the far one alone: fewer triangles than full, none missing a
//                    road (every chunk has its far triangles); on a road at 450 m the chunks within reach draw their full
//                    triangles, exactly the full index's (as a set), the far places of those chunks empty;
//   4. AUTO          a longer distance (the view's factor, here 2x) with the eye unmoved composes AT ONCE (no 40 m wait) and
//                    takes in more chunks; ROADLOD.dist follows; back to 450 m gives the coarse step's index again;
//   5. BACK TO FULL  'full' puts the mesh's own index and draw range back;
//   6. THE WIRING    render_world ticks the roads from dayApply with the row's mode ('coarse'/'auto' on) and distance
//                    (auto: ROADLOD.auto x STRIPLOD.k; coarse: ROADLOD.near); the row reads 'far strips and roads'; auto = 450 m
//                    (the user's GO 13 Dec), 'full' still a step of the row; an on tick reads no clock, its throttle counts frames.
//   node tools/_roadlod_check.js
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
let fails = 0;
const verdict = (ok, line) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + line); return ok; };
console.log('GATE ROADLOD');

const THREE = require('../vendor/three.min.js');
const P = require('../src/viewer/pavement.js');
const CORE = require('./flight_core.js');
const PG = CORE.PREMISES_GEN;
const R = P.ROADLOD;
// (13 Dec: a conflict resolved to the other side's export line dropped these three - render_premises' PAV.roadLod guard then
// skipped the roads silently; a missing export is a red here, never a quiet no-op)
if (!verdict(!!R && typeof P.roadLod === 'function' && typeof P.roadLodTick === 'function', 'pavement.js exports ROADLOD, roadLod and roadLodTick')) { console.log('GATE ROADLOD: FAIL'); process.exit(1); }
const EVERY0 = R.every, TIMING0 = R.timing;   // as shipped, read before the gate's own setting (6e, 6f)
R.every = 0;   // (the tick's throttle: every tick here is wanted)

// ---- 1. two roads, merged
const hAt = (x, z) => 20 + 3 * Math.sin(x / 90) + 2 * Math.cos(z / 70);
const mk = (pts, seed) => P.roadGeometry(THREE, { road: PG.polyRoad(pts, 6), w: 6, shoulderW: 3, cls: 'gravel', seed, heightAt: hAt, lift: 0.06, step: 3 });
const parts = [mk([[-3000, -200], [-1500, -60], [0, 60], [1500, 220], [3000, 300]], 5), mk([[0, -3000], [80, -1000], [-40, 1000], [0, 3000]], 7)];
const out = P.merge(THREE, parts.map(g => ({ geo: g, order: 0 })), null);
const g = out.length ? out[0].geo : null;
verdict(out.length === 1 && g && g.index, 'the two roads merge into one mesh (' + out.length + ' meshes)');
if (!g) { console.log('GATE ROADLOD: FAIL'); process.exit(1); }
const grids = g.userData.pavGrids;
verdict(Array.isArray(grids) && grids.length === 2, 'the merged mesh carries its two parts\' grids (' + (grids ? grids.length : 'none') + ')');
const MESH = new THREE.Mesh(g, new THREE.MeshBasicMaterial());   // (ROAD-CULL: its draws are guarded - row 8 draws it as three would)
const L = P.roadLod(THREE, g, MESH);
// (Assist 13 Dec: +15.7 MB held while the roads are FULL) registered at the merge, NOTHING built until the LOD first turns on
verdict(!!L && L.far === null && L.ch === null && L.fullAttr === g.index, '1. roadLod registers it and holds no far index while off (' + (L ? 'far ' + L.far + ', chunks ' + L.ch : 'refused') + ')');
if (!L) { console.log('GATE ROADLOD: FAIL'); process.exit(1); }
const fullIdx = g.index, N = g.index.array.length;

const tri = (A, k) => { const a = A[k], b = A[k + 1], c = A[k + 2]; return a + ',' + b + ',' + c; };
// (ROAD-SETTLE: the draw range read from its START, as three reads it - a settled cut is drawn past the layout half)
const drawn = () => { const I = g.index.array, s0 = g.drawRange.start, n = Math.min(g.drawRange.count, g.index.count - s0), s = new Set(); for (let k = s0; k + 2 < s0 + n; k += 3) if (I[k] || I[k + 1] || I[k + 2]) s.add(tri(I, k)); return s; };
const nearOf = (eye, D) => L.ch.filter(c => Math.hypot(eye.x - c.x, eye.y - c.y, eye.z - c.z) - c.r < D);

// ---- 2. full
P.roadLodTick({ x: 0, y: 30, z: 0 }, false, R.near);
verdict(g.index === fullIdx && !(g.drawRange.count < N) && L.far === null, '2. full: the mesh\'s own index (' + N / 3 + ' triangles), its draw range whole, still no far index built');

// ---- 3. coarse: far off, then on a road
const far = { x: 20000, y: 30, z: 20000 };
P.roadLodTick(far, true, R.near);
verdict(!!L.ch && L.ch.length > 4 && L.far.length > 0 && L.far.length < L.full.length && L.full === fullIdx.array,
  '1b. the first tick that turns it on builds it: ' + (L.ch ? L.ch.length + ' chunks, far index ' + L.far.length / 3 + ' of ' + L.full.length / 3 + ' triangles' : 'not built'));
{ const s = drawn(), want = new Set(); for (let k = 0; k < L.far.length; k += 3) want.add(tri(L.far, k));
  let miss = 0; for (const t of want) if (!s.has(t)) miss++;
  const empty = L.ch.filter(c => c.f1 <= c.f0).length;
  verdict(g.index !== fullIdx && s.size === want.size && miss === 0 && empty === 0 && s.size < N / 3,
    '3a. coarse, 20 km off: the far index alone, ' + s.size + ' of ' + N / 3 + ' triangles (' + miss + ' far triangles missing, ' + empty + ' chunks without far triangles)'); }
const eye = { x: 0, y: 30, z: 0 };
const c0 = R.composed;
P.roadLodTick(eye, true, R.near);
const near450 = nearOf(eye, R.near);
const triOf = cs => { const s = new Set(); for (const c of cs) for (let k = c.s; k < c.e; k += 3) s.add(tri(L.full, k)); return s; };
const farOf = cs => { const s = new Set(); for (const c of L.ch) if (!cs.includes(c)) for (let k = c.f0; k < c.f1; k += 3) s.add(tri(L.far, k)); return s; };
const same = (a, b) => a.size === b.size && [...a].every(t => b.has(t));
const at450 = drawn();
{ const want = new Set([...triOf(near450), ...farOf(near450)]);
  verdict(near450.length > 0 && near450.length < L.ch.length && R.composed > c0 && same(at450, want),
    '3b. coarse on the crossing, 450 m: ' + near450.length + ' of ' + L.ch.length + ' chunks full, the rest far - ' + at450.size + ' triangles drawn, exactly the near chunks\' full ones and the others\' far ones (' + want.size + ')'); }

// ---- 4. auto: a longer distance, the eye unmoved
const c1 = R.composed, D2 = R.near * 2;
P.roadLodTick(eye, true, D2);
const near2 = nearOf(eye, D2), at2 = drawn();
verdict(R.composed > c1 && near2.length > near450.length && same(at2, new Set([...triOf(near2), ...farOf(near2)])) && Math.abs(R.dist - D2) < 1e-6,
  '4a. a longer distance, ' + D2 + ' m (auto\'s view factor 2 over 450 m) with the eye unmoved: composed at once, ' + near2.length + ' chunks full (450 m: ' + near450.length + '), ROADLOD.dist ' + R.dist);
P.roadLodTick(eye, true, R.near);
verdict(same(drawn(), at450) && Math.abs(R.dist - R.near) < 1e-6, '4b. back to 450 m: the coarse step\'s index again (' + drawn().size + ' triangles)');
{ const c2 = R.composed; P.roadLodTick({ x: 5, y: 30, z: 5 }, true, R.near);
  verdict(R.composed === c2, '4c. a 7 m move at the same distance composes nothing (the 40 m wait)'); }

// ---- 5. back to full
P.roadLodTick(eye, false, R.near);
verdict(g.index === fullIdx && !(g.drawRange.count < N), '5. full again: the mesh\'s own index and draw range');

// ---- 6. the wiring (source)
const rw = fs.readFileSync(path.join(ROOT, 'src/viewer/render_world.js'), 'utf8');
const gs = fs.readFileSync(path.join(ROOT, 'src/viewer/gfx_settings.js'), 'utf8');
verdict(/PAV\.roadLodTick\(camera\.position, pm === 'coarse' \|\| \(pm === 'auto' && isFinite\(RL\.auto\)\), pm === 'auto' \? RL\.auto \* \(\(STRIPLOD && STRIPLOD\.k\) \|\| 1\) : RL\.near, camera\)/.test(rw),
  '6a. render_world ticks the roads with the row: on for coarse, and for auto while ROADLOD.auto is finite (at ROADLOD.auto x STRIPLOD.k); coarse at ROADLOD.near; the view camera passed (ROAD-CULL)');
{ const i = rw.indexOf('PAV.roadLodTick(camera.position'), d = rw.lastIndexOf('function dayApply()', i), e = rw.indexOf('stripLodApply(camera.position)', i);
  verdict(i > 0 && d > 0 && e > i && rw.indexOf('\n  }', d) > i, '6b. ...from dayApply, before the strips\' apply'); }
verdict(/k: 'pavlod', label: 'far strips and roads', free: true, def: 'auto'/.test(gs), "6c. the row reads 'far strips and roads', auto by default");
verdict(R.near === 450 && R.auto === 450 && /\{ v: 'full',\s+label: 'full'/.test(gs), '6d. ROADLOD.near 450 m, ROADLOD.auto ' + R.auto + ' m (THE USER 13 Dec via A0, "seem to look ok, do it": coarse past 450 m x the view\'s factor under auto, on every preset - the row is free, auto its default), and \'full\' still a step of the row');
// 6e/6f (runway-fast-3-3): on by default now, a clock read a frame would slide FRAMECOST's virtual-clock boot (the 3 -> 49 worldCompile draws
// of runway-fast-3-1, there from the off path): an on tick reads performance.now() never while timing is off, and the throttle counts frames
{ const pn = performance.now, T = performance; let n = 0; T.now = function () { n++; return pn.call(T); };
  try { R.every = EVERY0; R.timing = TIMING0; const c0 = R.composed; let ran = 0;
    const L0 = [...R.set][0]; for (let i = 0; i < 2 * EVERY0 + 2; i++) { const x0 = L0.x; P.roadLodTick({ x: 2000 + 50 * i, y: 30, z: 60 }, true, R.near); if (L0.x !== x0) ran++; }   // a tick that ran takes the eye (L.x): 50 m a tick, past the 40 m wait
    verdict(TIMING0 === false && n === 0, '6e. an on tick reads no clock (timing ' + TIMING0 + ', ' + n + ' performance.now() over ' + (2 * EVERY0 + 2) + ' ticks)');
    verdict(EVERY0 >= 5 && ran >= 1 && ran <= 3, '6f. the throttle counts frames: every ' + EVERY0 + ' ticks, ' + ran + ' ticks ran of ' + (2 * EVERY0 + 2) + ' (the eye 50 m on each)'); }
  finally { T.now = pn; R.every = 0; } }

// ---- 7. ROAD-CULL (Perf Lead 22 Dec, WS-298: on the 1060 at Plateau w15, 1.76 M of the roads' 1.85 M triangles were out of view): with the
// view camera, a far chunk stays only inside the wedge of bearings round the camera's heading (half the horizontal field + cull.margin, by
// the chunk's angular radius) where the half is the bearing of the view's corners (a square frustum of the wider half-field, pitched down +
// pitchPad) + margin, all of it once the bottom edge reaches the nadir; or within keepR; the near chunks always, whole; a pitch down only keeps more; a turn or a pitch past cull.turn composes at once,
// whatever the throttle; cull.on = false gives the old layout back
const MODE0 = R.cull && R.cull.mode;
for (const MODE of ['compact', 'zero']) { R.cull.mode = MODE; const C = R.cull, cam = new THREE.PerspectiveCamera(60, 16 / 9, 1, 50000), at = (x, y, z, tx, ty, tz) => { cam.position.set(x, y, z); cam.lookAt(tx, ty, tz); cam.updateMatrixWorld(); };
  // the wedge as the compose takes it, off the camera as it stands (roadCullView: its own projection's corners, as is and nodded pitchPad
  // up and down, + margin; row 8a holds roadCullView against a brute-force sweep of the frustum)
  const wedgeOf = () => { const V = {}; let w = P.roadCullView(cam, 0, V).half; if (w < Math.PI) w = Math.max(w, P.roadCullView(cam, C.pitchPad, {}).half); if (w < Math.PI) w = Math.max(w, P.roadCullView(cam, -C.pitchPad, {}).half);
    return { yaw: V.yaw, half: w < Math.PI ? Math.min(Math.PI, w + C.margin) : Math.PI }; };
  const wedge = eyeP => { const { yaw, half } = wedgeOf();
    return L.ch.filter(c => { const dx = c.x - eyeP.x, dz = c.z - eyeP.z, h = Math.hypot(dx, dz);
    if (Math.hypot(dx, c.y - eyeP.y, dz) - c.r < R.near) return false; if (half >= Math.PI || h <= c.r + C.keepR) return true;
    let a = Math.abs(Math.atan2(dx, dz) - yaw); if (a > Math.PI) a = 2 * Math.PI - a; return a <= half + Math.asin(Math.min(1, c.r / h)); }); };
  const farSet = cs => { const s = new Set(); for (const c of cs) for (let k = c.f0; k < c.f1; k += 3) s.add(tri(L.far, k)); return s; };
  if (MODE === 'compact') verdict(!!C && C.on === true && MODE0 === 'zero' && C.margin > 0 && C.turn > 0 && C.turn < C.margin, '7. ROADLOD.cull on by default, zero (a turn sends only the chunks that change) (margin ' + (C ? Math.round(C.margin * 180 / Math.PI) : '?') + ' deg, a turn past ' + (C ? Math.round(C.turn * 180 / Math.PI) : '?') + ' deg composes at once: inside the margin)');
  R.every = 0; at(0, 30, 0, 1000, 30, 0);   // looking east (+x): the heading atan2(x, z) = +90 deg
  P.roadLodTick(eye, true, R.near, cam);
  const nearC = nearOf(eye, R.near), east = wedge(eye, Math.PI / 2), dE = drawn(), wantE = new Set([...triOf(nearC), ...farSet(east)]);
  verdict(nearC.length > 0 && east.length > 0 && east.length < L.ch.length - nearC.length && same(dE, wantE) && dE.size < at450.size && C.cut > 0,
    '7a [' + MODE + ']. on the crossing looking east: the near chunks whole (' + nearC.length + ') + the far chunks in the wedge (' + east.length + ' of ' + (L.ch.length - nearC.length) + ') - ' + dE.size + ' triangles, exactly those (450 m layout: ' + at450.size + '), ' + Math.round(C.cut) + ' far triangles cut');
  const ev = R.every; R.every = 1e9; const c3 = R.composed; at(0, 30, 0, -1000, 30, 0);   // a snap to the view behind, the throttle shut
  P.roadLodTick(eye, true, R.near, cam);
  const west = wedge(eye, -Math.PI / 2), dW = drawn();
  verdict(R.composed > c3 && same(dW, new Set([...triOf(nearC), ...farSet(west)])) && !same(dW, dE), '7b [' + MODE + ']. a snap to the view behind composes AT ONCE with the throttle shut (' + (R.composed - c3) + ' compose): the west wedge (' + west.length + ' far chunks), the near ones whole');
  const c4 = R.composed; at(0, 30, 0, -1000, -1700, 0);   // the same heading, 60 deg down (the throttle still shut)
  P.roadLodTick(eye, true, R.near, cam);
  { const dP = drawn(), wantP = new Set([...triOf(nearC), ...farSet(wedge(eye, -Math.PI / 2, Math.PI / 3))]);
    verdict(R.composed > c4 && same(dP, wantP) && [...dW].every(t => dP.has(t)), '7c [' + MODE + ']. a pitch alone (60 deg down, the same heading) composes at once and only KEEPS more: ' + dP.size + ' triangles, every one of the level view\'s ' + dW.size + ' among them'); }
  { const top = { x: 0, y: 3000, z: 0 }; at(0, 3000, 0, 0.01, 0, 0); P.roadLodTick(top, true, R.near, cam);
    verdict(C.cut === 0 && drawn().size === L.far.length / 3 - nearOf(top, R.near).reduce((a, c) => a + (c.f1 - c.f0) / 3, 0) + triOf(nearOf(top, R.near)).size, '7f [' + MODE + ']. 3 km up looking straight down: nothing cut (' + C.cut + ' far triangles cut, ' + drawn().size + ' drawn)'); }
  R.every = 0; C.on = false; P.roadLodTick(eye, true, R.near, cam);
  verdict(same(drawn(), at450), '7d [' + MODE + ']. cull.on = false: the 450 m layout again, every far chunk (' + drawn().size + ' triangles)');
  C.on = true; P.roadLodTick(eye, true, R.near, null);
  verdict(same(drawn(), at450), '7e [' + MODE + ']. no camera (a node rig, the old callers): the layout as before');
  if (MODE === 'zero') { at(0, 30, 0, 1000, 30, 0); R.every = 0; P.roadLodTick(eye, true, R.near, cam); const s0 = R.sent; at(0, 30, 0, 1000, 30, Math.tan(12 * Math.PI / 180) * 1000); P.roadLodTick(eye, true, R.near, cam); const dz = R.sent - s0;
    const whole = drawn().size * 3;   // what 'compact' sends for the same turn: the whole kept index
    verdict(dz > 0 && dz < whole / 2, '7g [zero]. a 12 deg turn sends only the chunks that changed state: ' + dz + ' indices, under half of what compact sends for it (' + whole + ')'); }
  R.every = ev; }
R.cull.mode = MODE0;

// ---- 8. ROAD-CULL'S GUARD AND ITS PROOFS (airfields' review, 23 Dec). The culled index is shared by every render of the frame: each draw
// of the road mesh (and of its under copy) asks roadCullSafe whether THIS camera - the one the cut was composed for, by identity, and from
// its own matrices - can see nothing the cut took out; if not, that one draw takes the mesh's own full index (already on the card, never
// rewritten: no upload) and the culled one is back after it. The proofs draw the mesh as three.js does (onBeforeRender, read the index and
// the draw range, onAfterRender) and look for a HOLE: a chunk whose bounding sphere is inside the camera's frustum (THREE.Frustum, nothing
// of the cut's own geometry) with any vertex of its far triangles referenced by no drawn triangle. 8c turns that checker on a planted hole.
{ const C = R.cull, MODE1 = C.mode, EV1 = R.every, D2R = Math.PI / 180; C.mode = 'zero'; R.every = 0;
  const cam = new THREE.PerspectiveCamera(60, 16 / 9, 1, 50000);
  // bearing b (deg, atan2(x, z) of the view), pitch down d, roll r
  const put = (c, x, y, z, b, d, r) => { c.rotation.order = 'YXZ'; c.position.set(x, y, z); c.rotation.set(-d * D2R, b * D2R - Math.PI, (r || 0) * D2R); c.updateMatrixWorld(true); };
  const tick = c => P.roadLodTick(c.position, true, R.near, c);
  const frus = new THREE.Frustum(), PV = new THREE.Matrix4(), sp = new THREE.Sphere(new THREE.Vector3(), 0);
  let FULLSEEN = 0;   // draws on the full-resolution index while the LOD is on (8j2: never)
  // (ROAD-SETTLE: the settled cut, L.cb = 2 x L.lb past the layout half, is the cut too - not a fallback)
  // fb: the draw fell back (not the cut half: ROAD-CULL-6 keeps the layout in the cut's own buffer, past L.lb); lay: on the uncut layout; fi: on the full-resolution index; cnt: its draw range; set: (collect) its triangles
  const look = (c, collect) => {
    c.updateMatrixWorld(true); MESH.onBeforeRender(null, null, c, g, MESH.material, null);
    const I = g.index.array, s0 = g.drawRange.start, n = Math.min(g.drawRange.count, g.index.count - s0), fb = g.index !== L.attr || !(s0 === 0 || (L.cpt && s0 === L.cb && s0 === 2 * L.lb)), lay = !!L.lay && g.index === L.lay && s0 === L.layBase && s0 > 0, fi = g.index === L.fullAttr, cnt = g.drawRange.count, mark = new Uint8Array(g.attributes.position.count), set = collect ? new Set() : null;
    if (L.on && fi) FULLSEEN++;
    for (let k = s0; k + 2 < s0 + n; k += 3) { const a = I[k], b = I[k + 1], d = I[k + 2]; if (a || b || d) { mark[a] = mark[b] = mark[d] = 1; if (set) set.add(a + ',' + b + ',' + d); } }
    MESH.onAfterRender(null, null, c, g, MESH.material, null);
    PV.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); frus.setFromProjectionMatrix(PV);
    let inView = 0, empty = 0;
    for (const ch of L.ch) { sp.center.set(ch.x, ch.y, ch.z); sp.radius = ch.r; if (!frus.intersectsSphere(sp)) continue; inView++;
      for (let k = ch.f0; k < ch.f1; k++) if (!mark[L.far[k]]) { empty++; break; } }
    return { fb, lay, fi, cnt, set, inView, empty, back: g.index };
  };
  // 8a. roadCullView against a brute-force sweep of the frustum (41 x 41 rays through its NDC plane): the half-span of bearings equals the
  // widest ray's (the corners bound it), and it is PI exactly when the nadir or the zenith projects inside the view
  { const v = new THREE.Vector3(), q = new THREE.Vector3(), bad = [];
    const brute = c => { c.updateMatrixWorld(true); c.updateProjectionMatrix(); const f = new THREE.Vector3(0, 0, -1).transformDirection(c.matrixWorld), yaw = Math.atan2(f.x, f.z); let mx = 0, pole = false; const N = 40;
      for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { v.set(-1 + 2 * i / N, -1 + 2 * j / N, 0).unproject(c).sub(c.position).normalize();
        let a = Math.abs(Math.atan2(v.x, v.z) - yaw); if (a > Math.PI) a = 2 * Math.PI - a; mx = Math.max(mx, a); }
      for (const py of [-1, 1]) { q.set(c.position.x, c.position.y + py * 1000, c.position.z); const z = q.clone().applyMatrix4(c.matrixWorldInverse).z, n = q.clone().project(c); if (z < 0 && Math.abs(n.x) <= 1 && Math.abs(n.y) <= 1) pole = true; }
      return { mx, pole }; };
    const cases = [['level', 16 / 9, 0, 0, 0], ['down 30', 16 / 9, 30, 0], ['down 55', 16 / 9, 55, 0], ['down 85 (nadir in view)', 16 / 9, 85, 0], ['up 45', 16 / 9, -45, 0], ['up 75 (zenith in view)', 16 / 9, -75, 0],
      ['roll 45', 16 / 9, 0, 45], ['roll 90 down 30', 16 / 9, 30, 90], ['zoom 2 down 20', 16 / 9, 20, 0, 2], ['portrait 0.5 down 50', 0.5, 50, 0], ['5K 3.56 down 10 roll 20', 3.56, 10, 20],
      ['jitter (view offset 0.4, -0.3 px)', 16 / 9, 15, 0, 1, [1920, 1080, 0.4, -0.3, 1920, 1080]], ['a tile (the right half of 3840)', 16 / 9, 25, 10, 1, [3840, 1080, 1920, 0, 1920, 1080]],
      // THE EDGE (pl-road-6's red, 23 Dec): 60 down + the half-field 30 puts the nadir ON the bottom edge. roadCullView counts the boundary as
      // inside (PI, nothing cut: the safe side) where the sweep's NDC test (|y| <= 1, in floating point) lands it outside and reads the bottom
      // corners at bearing 90 (pl-road-6: view 180, sweep 90). Either answer cuts nothing visible; here the row asks only that the view is never NARROWER than the sweep
      ['down 60: the nadir ON the bottom edge', 16 / 9, 60, 0, 1, null, true]];
    for (const [name, asp, d, r, zoom, off, edge] of cases) { const c = new THREE.PerspectiveCamera(60, asp, 1, 50000); c.zoom = zoom || 1; if (off) c.setViewOffset(...off); c.updateProjectionMatrix(); put(c, 0, 30, 0, 137, d, r);
      // safe: never narrower than the sweep (PI whenever the sweep sees a pole); exact: PI exactly when it does, else equal to its widest ray
      const V = P.roadCullView(c, 0, {}), B = brute(c), safe = V.half >= Math.PI || (!B.pole && V.half >= B.mx - 1e-6);
      const exact = (V.half >= Math.PI) === B.pole && (V.half >= Math.PI || V.half <= B.mx + 1e-6), ok = edge ? safe : safe && exact;
      if (!ok) bad.push(name + ': view ' + (V.half * 180 / Math.PI).toFixed(2) + ' deg, sweep ' + (B.mx * 180 / Math.PI).toFixed(2) + (B.pole ? ' (a pole in view)' : '')); }
    verdict(bad.length === 0, "8a. roadCullView's span = the brute-force sweep's widest ray in " + (cases.length - bad.length) + ' of ' + cases.length + ' views (level, down to the nadir, UP to the zenith, roll, zoom, portrait, 5K, a jitter, a tile: exact; the nadir on the bottom edge: never narrower)' + (bad.length ? ': ' + bad.join('; ') : '')); }
  // 8b. the composing camera draws its culled index, no hole; a camera turned 180 deg in ONE frame with no compose yet (the WHIP) draws the
  // full index on that draw (C.fb + 1), no hole, the culled index back after; the next tick composes at once and the draw is culled again
  put(cam, 0, 30, 0, 90, 0); tick(cam);
  const r0 = look(cam), cut0 = C.cut;
  verdict(!r0.fb && r0.empty === 0 && r0.inView > 0 && cut0 > 0 && r0.back === L.attr, '8b. the composing camera (east, level, 30 m): its culled index (' + Math.round(cut0) + ' far triangles cut), ' + r0.inView + ' chunks in view, ' + r0.empty + ' drawn empty');
  { const fb0 = C.fb, c0 = R.composed; put(cam, 0, 30, 0, 270, 0); const w = look(cam);
    verdict(w.fb && w.lay && !w.fi && w.cnt === L.layW && w.empty === 0 && C.fb === fb0 + 1 && w.back === L.attr && R.composed === c0, '8d. THE WHIP: turned 180 deg in one frame, no compose yet: that draw takes the UNCUT LAYOUT (master\'s; its range ' + w.cnt + ' = layW, never the full index) (fallbacks ' + fb0 + ' -> ' + C.fb + '), ' + w.inView + ' chunks in view, ' + w.empty + ' empty; the culled index back after the draw');
    tick(cam); const w2 = look(cam);
    verdict(R.composed > c0 && !w2.fb && w2.empty === 0 && C.fb === fb0 + 1, '8d2. the next tick composes at once (the throttle aside) and the draw is culled again: ' + w2.inView + ' chunks in view, ' + w2.empty + ' empty'); }
  // 8c. THE CHECKER'S SELFTEST: the guard made to believe the wedge spans everything (L.W) while a camera looks 90 deg off it - the culled index
  // is drawn and the checker MUST find the hole; and a chunk in view zeroed by hand in the culled index - found too
  { put(cam, 0, 30, 0, 90, 0); tick(cam); const W0 = L.W; put(cam, 0, 30, 0, 0, 0); L.W = Math.PI - 1e-3; const h = look(cam); L.W = W0;
    put(cam, 0, 30, 0, 90, 0); const A = L.attr.array, ch = L.ch.find(c => !c.n && !c.o && (() => { sp.center.set(c.x, c.y, c.z); sp.radius = c.r; PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); frus.setFromProjectionMatrix(PV); return frus.intersectsSphere(sp); })());
    let h2 = { empty: -1 }; if (ch) { const keep = A.slice(ch.f0, ch.f1); A.fill(0, ch.f0, ch.f1); h2 = look(cam); A.set(keep, ch.f0); }
    verdict(!h.fb && h.empty > 0 && !!ch && h2.empty > 0 && look(cam).empty === 0, '8c. the checker\'s selftest: a guard fooled (the wedge claimed whole) drawing the east cut to a north view -> ' + h.empty + ' chunks in view drawn EMPTY (red, as it must); a far chunk in view zeroed by hand -> ' + h2.empty + ' empty; put back -> 0'); }
  // 8e. a small turn (6 deg) and a 20 m move, no compose: still the culled index (the margin), no hole - a jitter of the projection too
  { put(cam, 0, 30, 0, 90, 0); tick(cam); const fb0 = C.fb; put(cam, 20, 30, 0, 96, 3); const a = look(cam);
    cam.setViewOffset(1920, 1080, 0.4, -0.3, 1920, 1080); cam.updateProjectionMatrix(); const b = look(cam); cam.clearViewOffset(); cam.updateProjectionMatrix();
    verdict(!a.fb && a.empty === 0 && !b.fb && b.empty === 0 && C.fb === fb0, '8e. a 6 deg turn + 3 deg nod + 20 m move with no compose, and a sub-pixel jitter: the culled index both times, no hole (' + a.empty + ', ' + b.empty + ' empty)'); }
  // 8f. IDENTITY: a clone of the composing camera (same matrices: worldWarmDraw's), an orthographic camera, a camera never composed for
  { put(cam, 0, 30, 0, 90, 0); tick(cam); const cl = cam.clone(); cl.updateMatrixWorld(true); const a = look(cl);
    const o = new THREE.OrthographicCamera(-3000, 3000, 3000, -3000, 1, 20000); o.position.set(0, 5000, 0); o.lookAt(0, 0, 0); o.updateMatrixWorld(true); const b = look(o);
    verdict(a.fb && a.lay && b.fb && b.lay && a.empty === 0 && b.empty === 0 && look(cam).fb === false, '8f. a clone of the main camera (identical matrices) and an orthographic top view take the uncut layout (identity first), no hole; the main camera itself its culled one'); }
  // 8g. THE SWEEP (review points 3 and 5): from 30 m and from 2.5 km over the roads, every 30 deg of heading x pitch 60 up .. 85 down x roll
  // 0 / 40: after its compose the camera draws its culled index with no hole; then the same camera WHIPPED 180 deg with no compose: no hole
  { let views = 0, holes = 0, falls = 0, whipHoles = 0, cutViews = 0, cutSum = 0; const fails8 = [];
    for (const y of [30, 2500]) for (let b = 0; b < 360; b += 30) for (const d of [-60, -30, 0, 30, 60, 85]) for (const r of [0, 40]) {
      put(cam, 0, y, 0, b, d, r); tick(cam); const a = look(cam); views++; if (a.empty) { holes++; fails8.push(y + ' m ' + b + '/' + d + '/' + r); } if (a.fb) falls++; if (C.cut > 0) { cutViews++; cutSum += C.cut / (C.cut + C.kept); }
      put(cam, 0, y, 0, b + 180, d, r); const w = look(cam); if (w.empty) { whipHoles++; fails8.push('whip ' + y + ' m ' + b + '/' + d + '/' + r); } }
    verdict(holes === 0 && whipHoles === 0 && falls === 0 && cutViews > views / 3, '8g. the sweep: ' + views + ' views (30 m and 2.5 km; heading x pitch x roll), ' + holes + ' with a hole after the compose, ' + falls + ' fell back, ' + whipHoles + ' holes when whipped 180 deg; ' + cutViews + ' views cut, ' + Math.round(100 * cutSum / Math.max(1, cutViews)) + ' % of their far triangles on average' + (fails8.length ? ': ' + fails8.slice(0, 8).join(', ') : '')); }
  // 8j. THE FALLBACK IS MASTER'S LAYOUT (airfields' must, 23 Dec): the whip's fallback draws exactly the triangles the cut-off layout draws
  // at the same eye (master's far LOD: its count, its set), and no draw in 8b-8g took the full-resolution index while the LOD was on
  { put(cam, 0, 30, 0, 90, 0); tick(cam); put(cam, 0, 30, 0, 270, 0); const w = look(cam, true);
    C.on = false; P.roadLodTick(cam.position, true, R.near, cam); const ref = drawn(), refLive = L.live; C.on = true; put(cam, 0, 30, 0, 90, 0); tick(cam);
    verdict(w.fb && w.lay && same(w.set, ref) && Math.abs(L.layLive - refLive) < 1e-9, "8j. the fallback = master's layout at that eye: " + w.set.size + ' triangles drawn, the cut-off layout ' + ref.size + ' (' + (same(w.set, ref) ? 'the same set' : 'NOT the same set') + '), layLive ' + L.layLive + ' = ' + refLive);
    verdict(FULLSEEN === 0, '8j2. no draw took the full-resolution index while the LOD was on (' + FULLSEEN + ')'); }
  // 8k. A ROLLANIM-LIKE CAMERA (its own camera, 'rollanim', drawn every frame through the roll-out) orbiting for 60 frames beside the main
  // camera standing still: 60 fallbacks counted under 'road:rollanim:fb', each the uncut layout's triangles, and NO index sent - the cut,
  // the uncut layout and the full index keep their versions (an upload is a version change)
  // (ROAD-SETTLE: the main camera settles first - settleF + 2 still ticks - so the 60 frames measure the rollanim fallbacks alone; 10b counts the settle's own send)
  { put(cam, 0, 30, 0, 90, 0); tick(cam); for (let i = 0; i < C.settleF + 2; i++) tick(cam); const ra = new THREE.PerspectiveCamera(50, 16 / 9, 0.5, 20000); ra.name = 'rollanim';
    const v0 = [L.attr.version, L.lay.version, L.fullAttr.version], k = 'road:rollanim:fb', e0 = C.draws[k] ? { n: C.draws[k].n, tris: C.draws[k].tris } : { n: 0, tris: 0 }, s0 = C.laySent, sent0 = R.sent; let holes = 0;
    for (let i = 0; i < 60; i++) { const a = i * 6 * D2R; ra.position.set(50 * Math.sin(a), 32, 50 * Math.cos(a)); ra.lookAt(0, 30, 0); ra.updateMatrixWorld(true); tick(cam); look(cam); holes += look(ra).empty; }
    const e1 = C.draws[k] || { n: 0, tris: 0 }, v1 = [L.attr.version, L.lay.version, L.fullAttr.version];
    verdict(e1.n - e0.n === 60 && Math.abs((e1.tris - e0.tris) - 60 * L.layLive) < 1e-6 && v1.join() === v0.join() && C.laySent === s0 && R.sent === sent0 && holes === 0,
      "8k. a 'rollanim' camera over 60 frames: " + (e1.n - e0.n) + ' fallbacks, ' + Math.round(e1.tris - e0.tris) + ' triangles (60 x the uncut layout\'s ' + L.layLive + '), versions ' + v0.join('/') + ' -> ' + v1.join('/') + ' (no upload), ' + holes + ' holes; the main camera counted under road:main (' + ((C.draws['road:main'] || {}).n || 0) + ' draws)'); }
  // 8l. THE UNCUT LAYOUT SENDS AS MASTER DID: a 12-deg turn composes the cut and sends 0 indices to the uncut layout; a 60 m move sends
  // exactly the places of the chunks that came or left near, in runs, and the near part after them
  { put(cam, 0, 30, 0, 90, 0); tick(cam); const s0 = C.laySent, c0 = R.composed; put(cam, 0, 30, 0, 102, 0); tick(cam); const turn = C.laySent - s0;
    verdict(R.composed > c0 && turn === 0, '8l. a 12 deg turn composes the cut (' + (R.composed - c0) + ' compose) and sends ' + turn + ' indices to the uncut layout');
    const n0 = L.ch.map(c => !!c.n), s1 = C.laySent; put(cam, 60, 30, 0, 102, 0); tick(cam); const mv = C.laySent - s1;
    let flips = 0, want = 0; L.ch.forEach((c, i) => { if (!!c.n !== n0[i]) { flips++; want += c.f1 - c.f0; } }); if (flips) want += L.layW - L.far.length;
    verdict(mv === want, '8l2. a 60 m move: ' + flips + ' chunks came or left near, ' + mv + ' indices sent to the uncut layout = their places + the near part (' + want + ')'); }
  // 8h. THE UNDER COPY (review point 2): a copy built as underSteps builds it (every 5th source triangle, in order, src recorded), linked as
  // underMerged links it; a chunk out of the wedge has its run zeroed in the copy's culled index, every other its run whole; its runs hold
  // exactly its chunk's triangles; a foreign view's draw takes the copy's own index; cull off gives it back
  { P.roadLodTick(cam.position, false, R.near);   // off: g's own index, as underMerged meets it at the merge
    const FI = L.fullAttr.array, src = [], pick = []; for (let t = 0; t < FI.length / 3; t++) if (t % 5 === 0) { src.push(t); pick.push(FI[3 * t], FI[3 * t + 1], FI[3 * t + 2]); }
    const UG = new THREE.BufferGeometry(); UG.setAttribute('position', g.attributes.position); UG.setIndex(new THREE.BufferAttribute(Uint32Array.from(pick), 1));
    const UM = new THREE.Mesh(UG, new THREE.MeshBasicMaterial()), U = P.roadCullUnderLink(g, UM, UG, src);
    verdict(!!U && L.under === U && U.full === UG.index, "8h. the under copy links to its road (roadCullUnderLink, underMerged's)");
    put(cam, 0, 30, 0, 90, 0); tick(cam);
    let bad = 0, runs = 0, mapBad = 0; const UA = UG.index.array, UF = U.full.array;
    for (const c of L.ch) { for (let k = c.u0; k < c.u1; k++) if (UA[k] !== (c.o ? 0 : UF[k])) { bad++; break; } if (c.o && c.u1 > c.u0) runs++;
      for (let k = c.u0; k < c.u1; k += 3) if (!(src[k / 3] >= c.s / 3 && src[k / 3] < c.e / 3)) { mapBad++; break; } }
    verdict(UG.index === U.attr && bad === 0 && mapBad === 0 && runs > 0 && C.ucut > 0, '8h2. east: ' + runs + ' runs of the copy zeroed (' + Math.round(C.ucut) + ' triangles), every chunk\'s run as its chunk stands (' + bad + ' wrong), every run its own chunk\'s triangles (' + mapBad + ' wrong)');
    put(cam, 0, 30, 0, 270, 0); const fbU = C.fbU; UM.onBeforeRender(null, null, cam, UG, UM.material, null); const fall = UG.index === U.full; UM.onAfterRender(null, null, cam, UG, UM.material, null);
    tick(cam); let bad2 = 0; for (const c of L.ch) for (let k = c.u0; k < c.u1; k++) if (UG.index.array[k] !== (c.o ? 0 : UF[k])) { bad2++; break; }
    verdict(fall && C.fbU === fbU + 1 && bad2 === 0, '8h3. whipped west with no compose, the copy\'s draw takes its own index (fallbacks ' + fbU + ' -> ' + C.fbU + '); after the compose the runs follow the west wedge (' + bad2 + ' wrong)');
    C.on = false; tick(cam); const offOk = UG.index === U.full; C.on = true; tick(cam);
    verdict(offOk && UG.index === U.attr, '8h4. cull off: the copy\'s own index; on again: its culled one'); }
  // 8i. THE WIRING AND THE SWITCH: render_premises hands the merged road's mesh to roadLod; underMerged records the copy's sources and links
  // it; ?roadcull=0 or sessionStorage 'flydiy.roadcull' = '0' turn the cut off at the load (the module run in a bare context)
  { const rp = fs.readFileSync(path.join(ROOT, 'src/viewer/render_premises.js'), 'utf8'), ps = fs.readFileSync(path.join(ROOT, 'src/viewer/pavement.js'), 'utf8'), vm = require('vm');
    verdict(/PAV\.roadLod\(THREE, c\.geo, m\)/.test(rp) && /if \(m && src\) roadCullUnderLink\(g, m, m\.geometry, src\)/.test(ps) && /if \(src\) src\.push\(t \/ 3\)/.test(ps), "8i. render_premises passes the road mesh to roadLod; underMerged records the copy's source triangles and links it");
    const onOf = ctx => { try { return vm.runInNewContext(ps + '\n;PAVEMENT.ROADLOD.cull.on', Object.assign({ console, performance }, ctx)); } catch (e) { return 'error: ' + e.message; } };
    const a = onOf({ location: { search: '?roadcull=0' } }), b = onOf({ sessionStorage: { getItem: k => (k === 'flydiy.roadcull' ? '0' : null) } }), c = onOf({ location: { search: '?roadcull=1&x=0' } });
    verdict(a === false && b === false && c === true, '8i2. the off switch: ?roadcull=0 -> ' + a + ', sessionStorage flydiy.roadcull=0 -> ' + b + ', neither -> ' + c); }
  C.mode = MODE1; R.every = EV1; }

// ---- 9. ROAD-CULL-4/6: NO NEW INDEX BUFFER IN FLIGHT (Assist 23 Dec: GATE ROUNDTRIP read 41 MB of bufferData in the first 40 frames after
// roll-out 1 on reds-3b, 14 before roadcull-3 - the uncut layout and the under copy's cut index were new attributes made at the first cut
// compose, sent whole on their first draw; roadcull-5, the road's index primed [itself | the layout's room], still 37: a layout bigger
// than the room took a buffer of its own, first drawn by rollanim's fallback). ROAD-CULL-6: the uncut layout lives in the SECOND HALF of
// the cut's own buffer (L.attr = [the cut | the layout], L.lb), made at the compose where master made its one layout buffer and drawn by
// the main camera from then on - its first draw sends both halves; the road's own index is untouched (no 2N copy); the under copy primed
// ([itself | its cut copy] as its own index, ROADLOD.prime = true here; in the game: the cut on and the gfx row's LOD on). Counted with a
// THREE whose BufferAttribute counts its constructions: the setup makes 1 (the copy's), the first compose 1 (the cut + layout buffer, as
// master's layout), no compose after it any; the fallback draws the layout's half with no hole; 'full' puts the own indices back.
{ const C = R.cull, MODE2 = C.mode, EV2 = R.every, PR0 = R.prime, D2R = Math.PI / 180; C.mode = 'zero'; R.every = 0;
  let made = 0; const T2 = Object.create(THREE, { BufferAttribute: { value: class extends THREE.BufferAttribute { constructor(...a) { super(...a); made++; } } } });   // (the module's exports are getters: a shadowing property)
  const o2 = P.merge(THREE, [mk([[-3000, -200], [-1500, -60], [0, 60], [1500, 220], [3000, 300]], 5), mk([[0, -3000], [80, -1000], [-40, 1000], [0, 3000]], 7)].map(q => ({ geo: q, order: 0 })), null);
  const g2 = o2[0].geo, own = g2.index.array.slice(), N2 = own.length, M2 = new THREE.Mesh(g2, new THREE.MeshBasicMaterial()), B = g2.index;
  R.prime = true; const L2 = P.roadLod(T2, g2, M2);
  const pick = [], src = []; for (let t = 0; t < N2 / 3; t++) if (t % 5 === 0) { src.push(t); pick.push(own[3 * t], own[3 * t + 1], own[3 * t + 2]); }
  const UG = new THREE.BufferGeometry(); UG.setAttribute('position', g2.attributes.position); UG.setIndex(new THREE.BufferAttribute(Uint32Array.from(pick), 1));
  const UM = new THREE.Mesh(UG, new THREE.MeshBasicMaterial()), U2 = P.roadCullUnderLink(g2, UM, UG, src), NU = pick.length;
  const UB = UG.index;
  const same = g2.index === B && L2.fullAttr === B && B.array.length === N2 && g2.drawRange.start === 0 && !(g2.drawRange.count < N2) && L2.attr === null && L2.lay === null;
  let uSame = !!U2 && UB.array.length === 2 * NU && UG.drawRange.start === 0 && UG.drawRange.count === NU && U2.full === UB && U2.attr === UB;
  for (let k = 0; k < NU && uSame; k++) if (UB.array[k] !== pick[k] || UB.array[NU + k] !== pick[k]) uSame = false;
  verdict(same && uSame && made === 1, '9a. at the setup: the road\'s own index untouched (' + N2 / 3 + ' triangles, no copy of it, nothing made for it); the under copy primed [itself | its cut copy], drawn 0..' + NU + '; ' + made + ' attribute made (want 1, the copy\'s)');
  const cam = new THREE.PerspectiveCamera(60, 16 / 9, 1, 50000);
  const put = (x, y, z, b, d) => { cam.rotation.order = 'YXZ'; cam.position.set(x, y, z); cam.rotation.set(-d * D2R, b * D2R - Math.PI, 0); cam.updateMatrixWorld(true); };
  const tick = () => P.roadLodTick(cam.position, true, R.near, cam);
  put(0, 30, 0, 90, 0); const m0 = made; tick(); const m1 = made, A1 = L2.attr;
  verdict(m1 - m0 === 1 && !!A1 && L2.lay === A1 && L2.layBase === L2.lb && L2.lb >= L2.far.length && A1.array.length - L2.lb >= L2.layW && L2.layW > L2.far.length && g2.index === A1 && g2.drawRange.start === 0 && g2.drawRange.count === L2.w && L2.w <= L2.lb && U2.attr === UB && C.cut > 0 && UG.drawRange.start === NU,
    '9b. the first cut compose (' + Math.round(C.cut) + ' far triangles cut) makes ' + (m1 - m0) + ' attribute: ONE buffer [the cut 0..' + (A1 ? L2.w : '?') + ' of ' + L2.lb + ' | the uncut layout ' + L2.lb + '.. (' + L2.layW + ')], the main camera drawing its cut half - so its first draw sends both; the copy drawn on its cut half');
  // the fallback: a whip draws the layout's half, every in-view chunk's far triangles referenced (no hole)
  put(0, 30, 0, 270, 0); M2.onBeforeRender(null, null, cam, g2, M2.material, null);
  const fbIdx = g2.index, fbS = g2.drawRange.start, fbN = g2.drawRange.count, mark = new Uint8Array(g2.attributes.position.count), I2 = g2.index.array;
  for (let k = fbS; k + 2 < fbS + Math.min(fbN, I2.length - fbS); k += 3) { const a = I2[k], b = I2[k + 1], d = I2[k + 2]; if (a || b || d) mark[a] = mark[b] = mark[d] = 1; }
  M2.onAfterRender(null, null, cam, g2, M2.material, null);
  const fr = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)), sp = new THREE.Sphere(new THREE.Vector3(), 0);
  let inV = 0, holes = 0; for (const ch of L2.ch) { sp.center.set(ch.x, ch.y, ch.z); sp.radius = ch.r; if (!fr.intersectsSphere(sp)) continue; inV++; for (let k = ch.f0; k < ch.f1; k++) if (!mark[L2.far[k]]) { holes++; break; } }
  UM.onBeforeRender(null, null, cam, UG, UM.material, null); const uf = [UG.index === UB, UG.drawRange.start, UG.drawRange.count]; UM.onAfterRender(null, null, cam, UG, UM.material, null);
  verdict(fbIdx === A1 && fbS === L2.lb && fbN === L2.layW && inV > 0 && holes === 0 && g2.index === A1 && g2.drawRange.start === 0 && uf[0] && uf[1] === 0 && uf[2] === NU,
    '9c. a whip with no compose: the road draws the SAME buffer\'s layout half (' + fbS + ', ' + fbN + '), ' + inV + ' chunks in view, ' + holes + ' holes; the copy draws its own half (0, ' + uf[2] + '); the cut half back after');
  // later composes: turns, a nod, moves near and far - no attribute made, the same objects
  const m2 = made; for (let i = 0; i < 24; i++) { put(40 * i, 30 + (i % 4) * 40, 25 * (i % 7), (i * 37) % 360, (i % 5) * 8); tick(); }
  verdict(made === m2 && L2.lay === A1 && L2.attr === A1 && U2.attr === UB && UG.index === UB && g2.index === A1 && R.composed > 0,
    '9d. 24 composes after it (turns, nods, moves up to ' + 40 * 23 + ' m): ' + (made - m2) + ' attributes made, the cut + layout buffer and the copy the same objects');
  P.roadLodTick(cam.position, false, R.near); const offOk = g2.index === B && g2.drawRange.start === 0 && !(g2.drawRange.count < N2) && UG.drawRange.start === 0 && UG.drawRange.count === NU && !U2.cutOn;
  const m3 = made; put(0, 30, 0, 90, 0); tick(); verdict(offOk && made === m3 && UG.drawRange.start === NU && g2.index === A1, "9e. 'full': the road its own index, the copy its own first half; on again: no attribute made, the cut + layout buffer and the copy's cut half again");
  R.prime = null; const c0 = C.on; C.on = false; const g3 = P.merge(THREE, [mk([[0, 0], [900, 40]], 3)].map(q => ({ geo: q, order: 0 })), null)[0].geo, i3 = g3.index, L3 = P.roadLod(THREE, g3, null); C.on = c0;
  verdict(!!L3 && L3.prU === false && g3.index === i3 && L3.lay === null, '9f. ?roadcull=0 (cull off at the setup) primes nothing: the mesh\'s own index untouched, no layout made, the copy would keep its own index (master\'s path)');
  R.prime = PR0; C.mode = MODE2; R.every = EV2; }

// ---- 10. ROAD-CULL-6: THE BYTES SENT, AS three r186 SENDS THEM (GATE ROUNDTRIP: "the first 40 frames after roll-outs 1 and 3 upload
// under 16 MB of buffers" counts bufferData - a GL buffer MADE in flight; Cub 37 MB on roadcull-5 against master's 14). A stub renderer
// draws each mesh as three does (onBeforeRender, then its index and draw range through WebGLAttributes.update: an attribute never drawn
// is MADE and sent whole = bufferData; a moved version sends its update ranges, merged as three merges them, or the whole array when it
// has none = bufferSubData; onUploadCallback after) and keeps a SHADOW of what the card holds, so a draw that reads a stale index (a range
// dropped before it was sent) is counted. Round HOME, as the merge makes them: the long crossing and a SHORT road mostly near (F + n > N,
// the case -5's room did not hold), each with its under copy; the cut on, the copies primed as in the game, the shipped throttle.
//   10a THE LOAD    each mesh drawn once on its own index before the LOD's first tick, then 2 x every + 2 frames of tick + the main camera's draws
//   10b THE ROLL-OUT  the main camera still, 40 frames of tick + its draws + a 'rollanim' camera's (every one a fallback): 0 bytes of
//                   bufferData, 0 of bufferSubData, no stale draw
//   10c A SLOW FLIGHT 240 frames, the main camera 0.6 m and 0.25 deg a frame (36 m/s, 15 deg/s) + rollanim's draws: 0 bufferData; no byte
//                   sent on a frame that wrote nothing; the bytes sent no more than the indices the composes wrote (cut, layout, copy) x 4
//   10d OUT OF VIEW  the short road not drawn over 8 composes (turns, moves), then drawn: no stale index, less than its whole buffer sent
{ const C = R.cull, MODE4 = C.mode, EV4 = R.every, PR4 = R.prime, D2R = Math.PI / 180; C.mode = 'zero';
  const GL = { m: new WeakMap(), bd: 0, bsd: 0, stale: 0,
    up(A) { const bpe = A.array.BYTES_PER_ELEMENT; let d = this.m.get(A);
      if (!d) { this.m.set(A, { v: A.version, sh: A.array.slice() }); this.bd += A.array.byteLength; A.onUploadCallback(); return; }
      if (d.v >= A.version) return;
      const RG = A.updateRanges;
      if (!RG.length) { d.sh.set(A.array); this.bsd += A.array.byteLength; }
      else { const r = RG.map(q => ({ start: q.start, count: q.count })).sort((a, b) => a.start - b.start); let u = 0;
        for (let i = 1; i < r.length; i++) { const p = r[u], q = r[i]; if (q.start <= p.start + p.count + 1) p.count = Math.max(p.count, q.start + q.count - p.start); else r[++u] = q; }
        r.length = u + 1; for (const q of r) { d.sh.set(A.array.subarray(q.start, q.start + q.count), q.start); this.bsd += q.count * bpe; } A.clearUpdateRanges(); }
      d.v = A.version; A.onUploadCallback(); },
    draw(mesh, cam) { const g = mesh.geometry; mesh.onBeforeRender(null, null, cam, g, mesh.material, null); const A = g.index; this.up(A);
      const d = this.m.get(A), s0 = g.drawRange.start, n = Math.min(g.drawRange.count, A.count - s0);
      for (let k = s0; k < s0 + n; k++) if (d.sh[k] !== A.array[k]) { this.stale++; break; }
      mesh.onAfterRender(null, null, cam, g, mesh.material, null); } };
  R.prime = true;
  const road = pts => { const g = P.merge(THREE, [mk(pts, 11)].map(q => ({ geo: q, order: 0 })), null)[0].geo, M = new THREE.Mesh(g, new THREE.MeshBasicMaterial()), Lr = P.roadLod(THREE, g, M), I = g.index.array, src = [], pick = [];
    for (let t = 0; t < I.length / 3; t++) if (t % 5 === 0) { src.push(t); pick.push(I[3 * t], I[3 * t + 1], I[3 * t + 2]); }
    const UG = new THREE.BufferGeometry(); UG.setAttribute('position', g.attributes.position); UG.setIndex(new THREE.BufferAttribute(Uint32Array.from(pick), 1));
    const UM = new THREE.Mesh(UG, new THREE.MeshBasicMaterial()); P.roadCullUnderLink(g, UM, UG, src); return { g, M, L: Lr, UM }; };
  const cross = road([[-3000, -200], [-1500, -60], [0, 60], [1500, 220], [3000, 300]]), short = road([[-700, -20], [300, 20]]), all = [cross, short];
  const cam = new THREE.PerspectiveCamera(60, 16 / 9, 1, 50000), ra = new THREE.PerspectiveCamera(50, 16 / 9, 0.5, 20000); ra.name = 'rollanim';
  const put = (x, y, z, b, d) => { cam.rotation.order = 'YXZ'; cam.position.set(x, y, z); cam.rotation.set(-d * D2R, b * D2R - Math.PI, 0); cam.updateMatrixWorld(true); };
  const tick = () => P.roadLodTick(cam.position, true, R.near, cam);
  const frame = (i, skip) => { tick(); for (const o of all) if (o !== skip) { GL.draw(o.M, cam); GL.draw(o.UM, cam); }
    if (i >= 0) { const a = i * 3 * D2R; ra.position.set(cam.position.x + 40 * Math.sin(a), 32, cam.position.z + 40 * Math.cos(a)); ra.lookAt(cam.position.x, 30, cam.position.z); ra.updateMatrixWorld(true);
      for (const o of all) if (o !== skip) { GL.draw(o.M, ra); GL.draw(o.UM, ra); } } };
  // 10a. the load
  for (const o of all) { GL.draw(o.M, cam); GL.draw(o.UM, cam); }
  R.every = EVERY0; put(0, 30, 0, 90, 0); for (let i = 0; i < 2 * EVERY0 + 2; i++) frame(-1);
  const S = short.L, Fs = S.far ? S.far.length : 0, ns = S.ch ? S.ch.reduce((a, c) => a + (c.n ? c.e - c.s : 0), 0) : 0, Ns = S.fullAttr.array.length;
  verdict(cross.L.cut > 0 && S.cut > 0 && Fs + ns > Ns && GL.stale === 0, '10a. the load: ' + (GL.bd / 1e6).toFixed(2) + ' MB made on the card (own indices, the copies, the cut + layout buffers); the short road\'s layout F + n = ' + (Fs + ns) + ' > its N ' + Ns + ' (-5\'s room too small: its own buffer then), both roads cut (' + Math.round(cross.L.cut) + ', ' + Math.round(S.cut) + ' far triangles)');
  // 10b. the roll-out, the main camera still
  // (ROAD-SETTLE: the one send a still camera makes - each road's settle, at most once, its packed indices x 4 B by ranged bufferSubData - counted
  // exactly; nothing else sent, no buffer made)
  { const bd0 = GL.bd, bsd0 = GL.bsd, st0 = GL.stale, fb0 = C.fb, ns0 = all.map(o => o.L.nSet || 0), ss0 = all.map(o => o.L.setSent || 0); for (let i = 0; i < 40; i++) frame(i);
    const nS = all.map((o, j) => (o.L.nSet || 0) - ns0[j]), sS = all.reduce((a, o, j) => a + (o.L.setSent || 0) - ss0[j], 0);
    console.log('  (10b: settles in the 40 frames ' + nS.join('/') + ', ' + sS + ' indices = ' + 4 * sS + ' B)');
    verdict(GL.bd === bd0 && GL.bsd - bsd0 === 4 * sS && nS.every(n => n <= 1) && GL.stale === st0 && C.fb - fb0 >= 80, '10b. the roll-out, 40 frames, the main camera still + rollanim\'s ' + (C.fb - fb0) + ' fallback draws: ' + (GL.bd - bd0) + ' bytes of bufferData (settles ' + nS.join('/') + ', ' + 4 * sS + ' B of them allowed), ' + (GL.bsd - bsd0) + ' of bufferSubData, ' + (GL.stale - st0) + ' stale draws (want 0 / the settles\' sends / 0)'); }
  // 10c. a slow flight
  { const bd0 = GL.bd, bsd0 = GL.bsd, st0 = GL.stale, w0 = R.sent + C.laySent + C.uSent; let idle = 0, idleB = 0, frames = 0, wrote = 0;
    for (let i = 0; i < 240; i++) { put(0.6 * i, 30, 0, 90 + 0.25 * i, 0); const b0 = GL.bsd + GL.bd, s0 = R.sent + C.laySent + C.uSent; frame(i); frames++;
      if (R.sent + C.laySent + C.uSent === s0) { idle++; idleB += GL.bsd + GL.bd - b0; } else wrote++; }
    const W = 4 * (R.sent + C.laySent + C.uSent - w0), B = GL.bsd - bsd0;
    verdict(GL.bd === bd0 && idleB === 0 && B <= W + 64 && wrote > 0 && GL.stale === st0, '10c. a slow flight, ' + frames + ' frames (144 m, 60 deg) + rollanim\'s draws: ' + (GL.bd - bd0) + ' bytes of bufferData; ' + wrote + ' frames wrote, ' + idle + ' wrote nothing and sent ' + idleB + ' bytes; ' + (B / 1e3).toFixed(1) + ' KB sent for ' + (W / 1e3).toFixed(1) + ' KB written (' + (B / Math.max(1, frames) / 1e3).toFixed(2) + ' KB a frame); ' + (GL.stale - st0) + ' stale draws'); }
  // 10d. the short road out of view (three's frustum culls its mesh) over 8 composes, then drawn
  { const st0 = GL.stale; for (let i = 0; i < 8; i++) { put(144 + 45 * i, 30, 0, 150 + 25 * i, 0); frame(-1, short); }
    put(144 + 45 * 8, 30, 0, 150, 0); frame(-1, short); const b0 = GL.bsd, d0 = GL.bd; GL.draw(short.M, cam); GL.draw(short.UM, cam); const sent = GL.bsd - b0, whole = short.L.attr.array.byteLength + short.UM.geometry.index.array.byteLength;
    verdict(GL.stale === st0 && GL.bd === d0 && sent < whole, '10d. the short road undrawn over 8 composes (turns + 45 m moves), then drawn: ' + (GL.stale - st0) + ' stale draws (every range written while it was out of view sent), ' + (sent / 1e3).toFixed(1) + ' KB sent for it, under its whole buffers (' + (whole / 1e3).toFixed(1) + ' KB), no buffer made'); }
  R.prime = PR4; C.mode = MODE4; R.every = EV4; }

// ---- 11. ROAD-SETTLE (WS-579, airfields 24 Dec; A0: "compact-after-settle (exact, same triangles in the same order) behind a switch"):
// the zero cut draws every far chunk's place, a cut chunk's zeroed (at Plateau w15 rolling 1.49 M of 1.83 M road triangles drawn). Once
// the composes have changed nothing for cull.settleF frames, one write packs the zero cut's non-zero triangles, in its own order, into a
// third region of the same buffer (L.attr = [cut | layout | settled], past 2 x L.lb) and the draw range moves there.
//   11a SETTLED     the main camera still for settleF + 2 ticks: settled once; the draw range at 2 x L.lb, inside the buffer; its triangles
//                   = the zero cut's non-zero ones IN THE SAME ORDER, none zeroed, the count = live x 3; the same buffer (the guard active)
//   11b STILL       30 more still ticks: no second write, nothing sent
//   11c A TURN      a 12 deg turn that changes chunks' states: the zero cut drawn again ON THAT TICK, its triangles = the near chunks + the
//                   new wedge exactly; still again for settleF + 2 ticks: settled again on the new view, again the zero cut's order
//   11d THE CARD    the stub renderer of 10 (three's uploads, the shadow): after the settle every draw reads what was sent (no stale index)
//   11e THE SWITCH  ?roadsettle=0 / sessionStorage flydiy.roadsettle=0 -> off at the load; off: no third region (hc 0), never settled
//   11f THE GUARD   settled, the camera whipped 180 deg with no compose: that draw falls back to the uncut layout (counted in cull.fb, the
//                   range at L.layBase), and after it the settled range is back (Perf's review 3)
//   11g ONE SOURCE  L.far, L.full and L.ch are written by roadLodBuild alone, once (if (!L.far)): no path rewrites what a settled region
//                   was packed from (a rebuilt road is a new geometry, a new L) (Perf's review 1)
{ const C = R.cull, MODE5 = C.mode, EV5 = R.every, D2R = Math.PI / 180; C.mode = 'zero'; R.every = 0;
  const g5 = P.merge(THREE, [mk([[-3000, -200], [-1500, -60], [0, 60], [1500, 220], [3000, 300]], 5), mk([[0, -3000], [80, -1000], [-40, 1000], [0, 3000]], 7)].map(q => ({ geo: q, order: 0 })), null)[0].geo;
  const M5 = new THREE.Mesh(g5, new THREE.MeshBasicMaterial()), L5 = P.roadLod(THREE, g5, M5), cam = new THREE.PerspectiveCamera(60, 16 / 9, 1, 50000);
  const put = (x, y, z, b) => { cam.rotation.order = 'YXZ'; cam.position.set(x, y, z); cam.rotation.set(0, b * D2R - Math.PI, 0); cam.updateMatrixWorld(true); };
  const tick = () => P.roadLodTick(cam.position, true, R.near, cam);
  const seq = (s0, n) => { const I = g5.index.array, o = []; for (let k = s0; k + 2 < s0 + n; k += 3) if (I[k] || I[k + 1] || I[k + 2]) o.push(I[k] + ',' + I[k + 1] + ',' + I[k + 2]); return o; };
  const zeroSeq = () => seq(0, L5.w), drawnSeq = () => seq(g5.drawRange.start, Math.min(g5.drawRange.count, g5.index.count - g5.drawRange.start));
  const zeros = () => { const I = g5.index.array, s0 = g5.drawRange.start; let z = 0; for (let k = s0; k + 2 < s0 + g5.drawRange.count; k += 3) if (!(I[k] || I[k + 1] || I[k + 2])) z++; return z; };
  const eq = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
  // 11a
  put(0, 30, 0, 90); tick(); const st0 = L5.nSet || 0, z0 = zeroSeq(), start0 = g5.drawRange.start, cut0 = L5.cut;
  for (let i = 0; i < C.settleF + 2; i++) tick();
  const d1 = drawnSeq();
  verdict(C.settle === true && start0 === 0 && cut0 > 0 && (L5.nSet || 0) === st0 + 1 && L5.cpt === true && g5.drawRange.start === 2 * L5.lb && L5.hc > 0 && g5.drawRange.start + g5.drawRange.count <= g5.index.count
    && eq(d1, z0) && zeros() === 0 && g5.drawRange.count === L5.live * 3 && g5.index === L5.attr && L5.attr.array.length === 2 * L5.lb + L5.hc,
    '11a. still ' + (C.settleF + 2) + ' ticks: settled once (' + ((L5.nSet || 0) - st0) + '); drawn at ' + g5.drawRange.start + ' (= 2 x lb), ' + d1.length + ' triangles = the zero cut\'s ' + z0.length + ' non-zero ones in its order, ' + zeros() + ' zeroed (the zero cut drew ' + L5.w / 3 + ')');
  // 11b
  { const s0 = L5.setSent, st1 = L5.nSet; for (let i = 0; i < 30; i++) tick();
    verdict(L5.setSent === s0 && L5.nSet === st1 && L5.cpt && eq(drawnSeq(), z0), '11b. 30 more still ticks: no second write (' + (L5.nSet - st1) + '), ' + (L5.setSent - s0) + ' indices sent, the settled range kept'); }
  // 11c
  { const st1 = L5.nSet; put(0, 30, 0, 102); tick(); const zs = zeroSeq(), dn = drawnSeq(), at0 = g5.drawRange.start;
    const want = new Set(); for (const c of L5.ch) { if (c.n) for (let k = c.s; k < c.e; k += 3) want.add(tri(L5.full, k)); else if (!c.o) for (let k = c.f0; k < c.f1; k += 3) want.add(tri(L5.far, k)); }
    const okTurn = at0 === 0 && !L5.cpt && eq(dn, zs) && dn.length === want.size && dn.every(x => want.has(x)) && !eq(zs, z0);
    for (let i = 0; i < C.settleF + 2; i++) tick();
    verdict(okTurn && L5.nSet === st1 + 1 && L5.cpt && g5.drawRange.start === 2 * L5.lb && eq(drawnSeq(), zs) && zeros() === 0,
      '11c. a 12 deg turn: the zero cut drawn on that tick (start ' + at0 + ', ' + dn.length + ' triangles = the near chunks + the new wedge), then settled again on the new view in its order (' + drawnSeq().length + ')'); }
  // 11d: three's uploads (section 10's stub, rebuilt small): every draw after a settle reads what was sent
  { const sh = new WeakMap(); let stale = 0, bd = 0, bsd = 0;
    const draw = () => { M5.onBeforeRender(null, null, cam, g5, M5.material, null); const A = g5.index; let d = sh.get(A);
      if (!d) { sh.set(A, d = { v: A.version, s: A.array.slice() }); bd++; if (A.onUploadCallback) A.onUploadCallback(); }
      else if (d.v < A.version) { const RG = A.updateRanges || []; if (!RG.length) d.s.set(A.array); else for (const q of RG) d.s.set(A.array.subarray(q.start, q.start + q.count), q.start); bsd++; d.v = A.version; if (A.onUploadCallback) A.onUploadCallback(); }
      const s0 = g5.drawRange.start, n = Math.min(g5.drawRange.count, A.count - s0); for (let k = s0; k < s0 + n; k++) if (d.s[k] !== A.array[k]) { stale++; break; }
      M5.onAfterRender(null, null, cam, g5, M5.material, null); };
    const st1 = L5.nSet; draw(); let b = 102, back = 0;   // (90 deg turns: each changes chunks' states, so each draws the zero cut and settles again)
    for (let r = 0; r < 3; r++) { b += 90; put(10 * r, 30, 0, b); tick(); if (!L5.cpt && g5.drawRange.start === 0) back++; draw(); for (let i = 0; i < C.settleF + 2; i++) { tick(); draw(); } }
    verdict(stale === 0 && back === 3 && L5.nSet - st1 === 3 && bsd >= 3 && bd === 1, '11d. three 90 deg turns, each back on the zero cut (' + back + ') and settled again (' + (L5.nSet - st1) + ' settles): ' + stale + ' stale draws, ' + bsd + ' ranged sends, ' + bd + ' buffer made (the first draw)'); }
  // 11e
  { const ps = fs.readFileSync(path.join(ROOT, 'src/viewer/pavement.js'), 'utf8'), vm = require('vm');
    const onOf = ctx => { try { return vm.runInNewContext(ps + '\n;PAVEMENT.ROADLOD.cull.settle', Object.assign({ console, performance }, ctx)); } catch (e) { return 'error: ' + e.message; } };
    const a = onOf({ location: { search: '?roadsettle=0' } }), b = onOf({ sessionStorage: { getItem: k => (k === 'flydiy.roadsettle' ? '0' : null) } }), c = onOf({ location: { search: '?roadsettle=1&x=0' } });
    C.settle = false; const gO = P.merge(THREE, [mk([[-3000, -200], [0, 60], [3000, 300]], 5)].map(q => ({ geo: q, order: 0 })), null)[0].geo, LO = P.roadLod(THREE, gO, new THREE.Mesh(gO, new THREE.MeshBasicMaterial()));
    const st1 = C.settled; put(0, 30, 0, 45); tick(); for (let i = 0; i < C.settleF + 2; i++) tick();
    const offOk = LO.hc === 0 && !LO.cpt && gO.drawRange.start === 0; C.settle = true;
    verdict(a === false && b === false && c === true && offOk, '11e. the switch: ?roadsettle=0 -> ' + a + ', sessionStorage flydiy.roadsettle=0 -> ' + b + ', neither -> ' + c + '; off: no third region (hc ' + LO.hc + '), drawn at ' + gO.drawRange.start); }
  // 11f
  { put(0, 30, 0, 60); tick(); for (let i = 0; i < C.settleF + 2; i++) tick(); const cb = L5.cb, cw = L5.cw, set0 = L5.cpt && g5.drawRange.start === cb, fb0 = C.fb;
    put(0, 30, 0, 240); M5.onBeforeRender(null, null, cam, g5, M5.material, null); const inS = g5.drawRange.start, inN = g5.drawRange.count, inI = g5.index; M5.onAfterRender(null, null, cam, g5, M5.material, null);
    verdict(set0 && C.fb === fb0 + 1 && inI === L5.lay && inS === L5.layBase && inS === L5.lb && inN === L5.layW && g5.drawRange.start === cb && g5.drawRange.count === cw && g5.index === L5.attr,
      '11f. settled (' + cb + ', ' + cw + '), whipped 180 deg with no compose: the draw fell back (cull.fb ' + fb0 + ' -> ' + C.fb + ', range at ' + inS + ' = layBase, ' + inN + ' = layW), the settled range back after it'); }
  // 11g
  { const ps = fs.readFileSync(path.join(ROOT, 'src/viewer/pavement.js'), 'utf8'), wr = k => (ps.match(new RegExp('\\bL\\.' + k + '\\s*=[^=]', 'g')) || []).length;
    const b = ps.indexOf('function roadLodBuild('), e = ps.indexOf('\n  }\n', b), body = ps.slice(b, e);
    const inB = /L\.full = I; L\.far = Uint32Array\.from\(far\); L\.ch = ch;/.test(body), once = /if \(!L\.far\) roadLodBuild\(L\);/.test(ps) && (ps.match(/roadLodBuild\(L\);/g) || []).length === 1;
    verdict(inB && once && wr('far') === 1 && wr('full') === 1 && wr('ch') === 1, '11g. L.far / L.full / L.ch written ' + wr('far') + ' / ' + wr('full') + ' / ' + wr('ch') + ' time(s), all in roadLodBuild, called once per road (if (!L.far))'); }
  C.mode = MODE5; R.every = EV5; }

console.log('GATE ROADLOD: ' + (fails ? 'FAIL (' + fails + ')' : 'PASS'));
process.exit(fails ? 1 : 0);
