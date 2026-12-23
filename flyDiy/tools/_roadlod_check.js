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
const L = P.roadLod(THREE, g);
// (Assist 13 Dec: +15.7 MB held while the roads are FULL) registered at the merge, NOTHING built until the LOD first turns on
verdict(!!L && L.far === null && L.ch === null && L.fullAttr === g.index, '1. roadLod registers it and holds no far index while off (' + (L ? 'far ' + L.far + ', chunks ' + L.ch : 'refused') + ')');
if (!L) { console.log('GATE ROADLOD: FAIL'); process.exit(1); }
const fullIdx = g.index, N = g.index.array.length;

const tri = (A, k) => { const a = A[k], b = A[k + 1], c = A[k + 2]; return a + ',' + b + ',' + c; };
const drawn = () => { const I = g.index.array, n = Math.min(g.drawRange.count, g.index.count), s = new Set(); for (let k = 0; k + 2 < n; k += 3) if (I[k] || I[k + 1] || I[k + 2]) s.add(tri(I, k)); return s; };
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
  const wedge = (eyeP, yaw, pitchDown) => { const t = Math.tan(cam.fov * Math.PI / 360) * Math.max(1, cam.aspect), p = Math.max(0, (pitchDown || 0) + C.pitchPad), den = Math.cos(p) - t * Math.sin(p), half = den > 0.02 ? Math.atan(t / den) + C.margin : Math.PI;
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

console.log('GATE ROADLOD: ' + (fails ? 'FAIL (' + fails + ')' : 'PASS'));
process.exit(fails ? 1 : 0);
