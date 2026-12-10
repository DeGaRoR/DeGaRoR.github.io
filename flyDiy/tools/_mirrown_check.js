#!/usr/bin/env node
// MIRROR OWN CHECK - GATE MIRROWN (PERF-LEAD, 10 Dec 2026): a capture only for the water that can read it (water.js ?mirown=1).
//
// HOME's lift-off, an RTX 3080: from the pond beside the runway on, the whole scene was drawn again every frame, with practically no water on the
// screen (12 pixels of 5.3 million where the roll's recording ends). A pixel of any water was enough, a lake at another height included, and the
// captures taken while the plane slid 28 m up to the pond were read by nobody. With the switch the queries say which water they saw.
// The user's rule of 20 Oct: lakes keep the full mirror. So the gate flies the real mirrorRender on a stub renderer, the answers two polls late,
// over random views (the sea, two lakes within 3 m of each other, one at 120 m; bodies coming and going, the eye over this one or that, cuts):
//   1. THE SAME MIRROR - a body in view and within reach of the plane, past the answers' delay and the dissolve: captured this very frame, at the
//      stock weight and plane. Without the switch on the same flight: the same check, and more captures
//   2. NO OLD PICTURE - whenever the weight is over 0 the capture bound is younger than the hold
//   3. NO WASTE - only water out of the plane's reach in view: no capture; the slide from the sea to a lake: none on the way
//   4. A CUT - captured at once, at the full weight, whatever the last answers said
//   5. THE GROUPS - every lake's triangles in the index once, the ones within reach in the first group
//   6. THE CONTROL - with a reach of 2 m the first check must fail; the switch is off unless asked
//
// node tools/_mirrown_check.js
'use strict';
const fs = require('fs'), path = require('path');
let fails = 0;
const verdict = (ok, line) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + line); };
const THREE = require('../vendor/three.min.js');
const FILE = path.join(__dirname, '..', 'src', 'viewer', 'water.js'), SRC = fs.readFileSync(FILE, 'utf8');
// the module again, its source changed (the control), in the same scope a require gives
const load = text => { const m = { exports: {} }; (new Function('module', 'exports', 'require', text))(m, m.exports, require); return m.exports; };
let clock = 1000; const realNow = performance.now.bind(performance); performance.now = () => clock;

const REACH = 3, DT = 1000 / 30, BODIES = [{ n: 'sea', y: 0 }, { n: 'pond', y: 28.65 }, { n: 'mere', y: 31.2 }, { n: 'tarn', y: 120 }];
// (one context for every rig: the module keeps the first it is given)
const gl = { ANY_SAMPLES_PASSED: 1, ANY_SAMPLES_PASSED_CONSERVATIVE: 2, QUERY_RESULT_AVAILABLE: 3, QUERY_RESULT: 4, createQuery: () => ({ polls: 0, r: false }), beginQuery: (t, q) => { gl.q = q; }, endQuery: () => {},
  deleteQuery: () => {}, getQueryParameter: (q, k) => k === 3 ? ++q.polls >= 2 : (q.r ? 1 : 0), getExtension: () => null, getParameter: () => 0 };
function rig(W, own) {
  let vis = [0, 0, 0, 0]; Object.assign(W.seen, { ok: null, frame: 0, pending: [], issued: {}, any: {}, base: 0, lastAnswered: 0, lastTrue: -1, mask: 0 });
  const M = W.mirror, log = { caps: 0 };
  const R = { capabilities: {}, shadowMap: { autoUpdate: true }, info: { render: { calls: 0 } }, autoClear: true, getContext: () => gl, getDrawingBufferSize: v => v.set(1600, 900), getRenderTarget: () => null, setRenderTarget: () => {},
    getClearColor: c => c, getClearAlpha: () => 1, setClearColor: () => {}, clear: () => {}, render: () => { if (M.capturing) log.caps++; } };
  W.make(THREE);
  const sea = new THREE.Object3D(); W.watch(sea, R, 'sea');
  const quads = BODIES.slice(1).map((b, i) => ({ x0: i * 100, x1: i * 100 + 50, z0: 0, z1: 50, y: b.y })), g = new THREE.BufferGeometry(), idx = [];
  quads.forEach((q, i) => idx.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 2, i * 4 + 3, i * 4 + 1)); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(quads.length * 12), 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
  const lakes = new THREE.Mesh(g, W.material()); W.watch(lakes, R, 'lakes'); if (W.setLakeMesh) W.setLakeMesh(lakes, quads);
  M.own = own; W.set({ mirror: 'live' }); W.mirrorOff();
  const cam = new THREE.PerspectiveCamera(46, 16 / 9, 0.5, 60000), scene = new THREE.Scene();
  // three's part: a group at a time, the hook told the group; a lake's pixels answer the query of the group its triangles are in
  const ask = (mesh, group, hit) => { mesh.onBeforeRender(R, scene, cam, mesh.geometry, mesh.material, group); if (gl.q) gl.q.r = hit; mesh.onAfterRender(); gl.q = null; };
  const draw = () => { ask(sea, null, !!vis[0]); const gr = g.groups;
    if (!gr.length) ask(lakes, null, vis.slice(1).some(Boolean));
    else for (const q of gr) { let hit = false; for (let k = q.start; k < q.start + q.count; k += 6) if (vis[1 + (g.index.array[k] >> 2)]) hit = true; ask(lakes, q, hit); } };
  return { M, log, cam, lakes, g, idx, frame(eye, yaw, under, v) { vis = v; clock += DT; cam.position.set(...eye); cam.rotation.set(0, yaw, 0); cam.updateMatrixWorld(true); const n = log.caps; W.mirrorRender(THREE, R, scene, cam, under, {}); const c = log.caps > n;
    draw(); return { cap: c, w: W.uniforms.uWMirror4.value.x, plane: W.uniforms.uWMirror4.value.w }; } };
}
// one random flight, the same for every arm: the bodies come into view and go, the eye is over one of them or over land, now and then a cut
function flight(seed, n) {
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }, F = []; let v = [0, 0, 0, 0], under = null, x = 0, y = 150, yaw = 0, hold = 0;
  for (let i = 0; i < n; i++) {
    if (rnd() < 0.03) { const b = Math.floor(rnd() * 4); v = v.slice(); v[b] = v[b] ? 0 : 1; }
    if (--hold < 0) { hold = 40 + Math.floor(rnd() * 200); const b = Math.floor(rnd() * 6); under = b < 4 ? BODIES[b].y : null; }
    const cut = rnd() < 0.004; x += cut ? 400 : 1; yaw += (rnd() - 0.5) * 0.02; F.push({ eye: [x, y, 0], yaw, under, v, cut });
  }
  return F;
}
function fly(W, own, seeds, n) {
  const r = { frames: 0, caps: 0, due: 0, missed: 0, old: 0, waste: 0, idle: 0, cuts: 0, cutMiss: 0, slide: 0 };
  for (const s of seeds) { const R = rig(W, own); let since = BODIES.map(() => 0), lastCap = -1e9, calm = 0;
    for (const f of flight(s, n)) { const o = R.frame(f.eye, f.yaw, f.under, f.v); r.frames++; if (o.cap) { r.caps++; lastCap = clock; }
      const P = R.M.plane, near = b => Math.abs(b.y - P) < REACH - 0.01; since = since.map((k, i) => f.v[i] && near(BODIES[i]) ? k + 1 : 0);
      // past 5 frames of delay and 0.25 s of dissolve (8 frames): the stock mirror, this frame's
      if (since.some(k => k > 14)) { r.due++; if (!o.cap || Math.abs(o.w - R.M.w) > 1e-9 || Math.abs(o.plane - P) > 1e-9) r.missed++; }
      if (o.w > 0 && clock - lastCap > 1000 * 0.25 + 2 * DT) r.old++;
      calm = f.cut || f.v.some((q, i) => q && Math.abs(BODIES[i].y - P) < REACH + 0.1) ? 0 : calm + 1; if (calm > 12 && Math.abs(R.M.planeT - P) < 0.02) { r.idle++; if (o.cap) r.waste++; }
      if (f.cut) { r.cuts++; if (!o.cap || Math.abs(o.w - R.M.w) > 1e-9) r.cutMiss++; } } }
  return r;
}
const W = require('../src/viewer/water.js');
verdict(W.mirror.own === false && /MIR\.own = \/\[\?&\]mirown=1/.test(SRC), 'the switch is off unless the page asks for it (?mirown=1)');
const seeds = [1, 2, 3, 4, 5, 6, 7, 8], N = 3000, a = fly(W, false, seeds, N), b = fly(W, true, seeds, N);
verdict(b.due > 2000 && b.missed === 0, `the same mirror: ${b.due} frames with a body in view and within reach, ${b.missed} without this frame's capture at the stock weight and plane`);
verdict(a.due === b.due && a.missed === 0, `without the switch, the same flights: ${a.due} such frames, ${a.missed} missed`);
verdict(b.old === 0, `no old picture: ${b.old} frames show a capture older than the hold (without the switch ${a.old}: the last one stays bound)`);
verdict(b.idle > 1000 && b.waste === 0, `no waste: ${b.idle} frames with only water out of reach in view, or none: ${b.waste} captures (without the switch ${a.waste})`);
verdict(b.cuts > 40 && b.cutMiss === 0, `a camera cut: ${b.cuts}, ${b.cutMiss} without a capture at once at the full weight`);
verdict(b.caps < a.caps, `captures: ${a.caps} without the switch, ${b.caps} with it, of ${a.frames} frames`);
{ // the slide from the sea up to the pond, the pond in view all along (HOME's lift-off, the pond seen)
  const run = own => { const R = rig(W, own); let mid = 0, x = 0; for (let i = 0; i < 60; i++) R.frame([x++, 34, 0], 0, 0, [0, 1, 0, 0]); for (let i = 0; i < 90; i++) { const o = R.frame([x++, 34, 0], 0, 28.65, [0, 1, 0, 0]); if (o.cap && R.M.plane > REACH + 0.1 && R.M.plane < 28.65 - REACH - 0.1) mid++; if (i === 89) return { mid, cap: o.cap, w: o.w, plane: o.plane }; } };
  const s = run(false), o = run(true);
  verdict(s.mid >= 8 && o.mid <= 3 && o.cap && o.w === 1 && Math.abs(o.plane - 28.65) < 0.02, `the slide from the sea to the pond: ${s.mid} captures nobody can read without the switch, ${o.mid} with it (the new groups' answers on their way); then the pond's own at weight ${o.w}`); }
{ // the groups
  const R = rig(W, true); for (let i = 0; i < 5; i++) R.frame([i, 60, 0], 0, 28.65, [0, 1, 1, 1]);
  const tri = A => { const o = []; for (let i = 0; i < A.length; i += 3) o.push([...A.slice(i, i + 3)].join()); return o.sort().join(' '); }, G = R.g.groups, first = new Set([...R.g.index.array.slice(G[0].start, G[0].start + G[0].count)].map(v => v >> 2));
  verdict(tri(R.g.index.array) === tri(Uint32Array.from(R.idx)) && G.length === 2 && G[0].count + G[1].count === R.idx.length && [...first].sort().join() === '0,1' && Array.isArray(R.lakes.material) && R.lakes.material[0] === R.lakes.material[1],
    `the groups: every lake's triangles once, the pond and the mere (2.55 m over it) in the first, the tarn in the other; one material`); }
{ // the control
  const bad = load(SRC.replace('OWN_M = 3.05', 'OWN_M = 2.0'));
  const c = fly(bad, true, seeds, N); verdict(c.missed > 0, `the control: a reach of 2 m misses ${c.missed} frames`); }
{ const rw = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'render_world.js'), 'utf8');
  verdict(/WATER\.watch\(m, renderer, 'lakes'\); if \(WATER\.setLakeMesh\) WATER\.setLakeMesh\(m, lakeQuads\);/.test(rw) && /WSH\.watch\(water, renderer, 'sea'\)/.test(rw) && /WSH\.watch\(seaNear, renderer, 'sea'\)/.test(rw), 'render_world tells the sea and the lakes apart, and hands the lakes over in the order of their quads');
  verdict(/smoothstep\(1\.0, 3\.0, abs\(vWP0\.y - uWMirror4\.w\)\)/.test(SRC), "the shader's reach is still 3 m"); }
performance.now = realNow;
console.log('GATE MIRROWN: ' + (fails ? 'FAIL (' + fails + ')' : 'PASS'));
process.exit(fails ? 1 : 0);
