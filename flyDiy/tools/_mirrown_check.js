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
//   7. A FEW DOTS (?mirdots=1) - the water as a picture's pixels, asked through the module's own second draw at two canvas sizes: HOME's dots
//      let the mirror go and never bring it back; a lake that comes into view, a long thin one too, has it whole in half a second; no
//      flicker in between; over the water the switch does nothing; every change is a dissolve
//   8. A LAKE'S BOX IS NOT THE LAKE (16 Dec; ?mirover=0 off) - The Pass's strip lies on dry land inside the box of a lake 175 m below: told so, a few
//      dots let the mirror go there, over the lake itself nothing changes; and Jolene's own lakes say where that is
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
  const r = { frames: 0, caps: 0, due: 0, missed: 0, old: 0, waste: 0, idle: 0, cuts: 0, cutMiss: 0, slide: 0, lag: 0 };
  for (const s of seeds) { const R = rig(W, own); let since = BODIES.map(() => 0), lastCap = -1e9, calm = 0;
    for (const f of flight(s, n)) { const o = R.frame(f.eye, f.yaw, f.under, f.v); r.frames++; if (o.cap) { r.caps++; lastCap = clock; }
      const P = R.M.plane, near = b => Math.abs(b.y - P) < REACH - 0.01; since = since.map((k, i) => f.v[i] && near(BODIES[i]) ? k + 1 : 0);
      // past 5 frames of delay and 0.25 s of dissolve (8 frames): the stock mirror, this frame's
      if (since.some(k => k > 14)) { r.due++; const dp = Math.abs(o.plane - P); r.lag = Math.max(r.lag, dp); if (!o.cap || Math.abs(o.w - R.M.w) > 1e-9 || dp > (R.M.split ? 0.1 : 1e-9)) r.missed++; }
      if (o.w > 0 && clock - lastCap > 1000 * 0.25 + 2 * DT) r.old++;
      calm = f.cut || f.v.some((q, i) => q && Math.abs(BODIES[i].y - P) < REACH + 0.1) ? 0 : calm + 1; if (calm > 12 && Math.abs(R.M.planeT - P) < 0.02) { r.idle++; if (o.cap) r.waste++; }
      if (f.cut) { r.cuts++; if (!o.cap || Math.abs(o.w - R.M.w) > 1e-9) r.cutMiss++; } } }
  return r;
}
const W = require('../src/viewer/water.js');
const page = search => { const had = global.location; global.location = { search }; try { return load(SRC.replace(/require\('\.\//g, "require('../src/viewer/")); } finally { if (had === undefined) delete global.location; else global.location = had; } };
{ const A = ['', '?mirown=1', '?mirdots=1', '?mirown=0&mirdots=0'].map(s => { const m = page(s).mirror; return [m.own, m.dots].join(); });
  verdict(W.mirror.own === false && W.mirror.dots === false && A.join(' | ') === 'false,false | true,false | true,true | false,false', 'the switches are off unless the page asks for them (own,dots for no query | ?mirown=1 | ?mirdots=1 | both 0): ' + A.join(' | ')); }
// (every capture whole here - the rule of WHOSE water a capture is for, to the frame; then the same flights with a capture over several frames, whose
// plane may trail the sliding one by the 5 cm mirrorRender allows and the slide of the frames it takes)
const seeds = [1, 2, 3, 4, 5, 6, 7, 8], N = 3000; W.mirror.split = false; const a = fly(W, false, seeds, N), b = fly(W, true, seeds, N);
W.mirror.split = true; const c = fly(W, true, seeds, N); W.mirror.split = false;
verdict(c.due === b.due && c.missed === 0 && c.old === 0 && c.waste === 0 && c.cutMiss === 0, `in parts, the same flights: ${c.due} such frames, ${c.missed} missed, ${c.old} old, ${c.waste} wasted, ${c.cutMiss} cuts without one; the plane on the water at most ${(c.lag * 100).toFixed(1)} cm behind`);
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
{ // A FEW DOTS OF WATER: the water's pixels as rectangles on the canvas; the stub context answers the second draw from the grid the module hands the program
  const D = page('?mirdots=1'), U4 = { z: 0 };
  const run = (size, scene, opt) => { opt = opt || {}; let px = [], clk = 0; const M = D.mirror; Object.assign(D.seen, { ok: null, frame: 0, pending: [], issued: {}, any: {}, base: 0, lastAnswered: 0, lastTrue: -1, mask: 0 });
    const hit = () => { const M = U4.z; for (const [x, y, w, h] of px) for (let j = y; j < y + h; j++) if ((((U4.x - x - j * U4.y) % M) + M) % M < w) return true; return false; };   // (the shader's test, a row at a time)
    gl.drawElements = () => { gl.grids = (gl.grids || 0) + 1; gl.q.r = hit(); }; gl.TRIANGLES = 4; gl.UNSIGNED_INT = 5125; gl.UNSIGNED_SHORT = 5123;
    const P = { getUniforms: () => ({ setValue: (g, n, v) => { if (n === 'uWDots') Object.assign(U4, { x: v.x, y: v.y, z: v.z, w: v.w }); } }) };
    const R = { capabilities: {}, shadowMap: { autoUpdate: true }, info: { render: { calls: 0 } }, autoClear: true, getContext: () => gl, getDrawingBufferSize: v => v.set(...size), getRenderTarget: () => null, setRenderTarget: () => {}, properties: { get: () => ({ currentProgram: P }) },
      state: { buffers: { color: { setMask: v => { R.mask = v; } } } }, getClearColor: c => c, getClearAlpha: () => 1, setClearColor: () => {}, clear: () => {}, render: () => { if (M.capturing) clk++; } };
    D.make(THREE); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3)); g.setIndex([0, 2, 1, 2, 3, 1]);
    const lakes = new THREE.Mesh(g, D.material()); D.watch(lakes, R, 'lakes'); D.setLakeMesh(lakes, [{ x0: 0, x1: 50, z0: 0, z1: 50, y: 28.65 }]);
    M.own = true; M.dots = opt.dots !== false; D.set({ mirror: 'live' }); D.mirrorOff(); const cam = new THREE.PerspectiveCamera(46, 16 / 9, 0.5, 60000), S = new THREE.Scene(), o = [];
    for (let i = 0; i < opt.n; i++) { px = scene(i); clock += DT; cam.position.set(i, 60, 0); cam.updateMatrixWorld(true); const on = opt.over ? opt.over(i) : i < 1; M.waterD = 40; const c = clk, g0 = gl.grids || 0; D.mirrorRender(THREE, R, S, cam, on ? 28.65 : null, opt.real ? { over: opt.real(i) } : {});
      const mesh = lakes, gr = g.groups.length ? g.groups : [null]; for (const q of gr) { mesh.onBeforeRender(R, S, cam, g, D.material(), q); gl.q.r = px.length > 0; mesh.onAfterRender(R, S, cam, g, D.material(), q); gl.q = null; }
      o.push([clk > c ? 1 : 0, D.uniforms.uWMirror4.value.x / (M.w || 1), (gl.grids || 0) - g0]); }
    if (U4.z !== 0 || R.mask !== true) o.dirty = true; return o; };
  let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  // HOME's dots: 244 pixels of 4160 x 1271 in slivers of 2 x 3, drifting with the view; the same share on 1920 x 1080
  const dots = (size, share) => { const n = Math.max(1, Math.round(size[0] * size[1] * share / 6)), L = Array.from({ length: n }, () => [rnd() * size[0], size[1] * 0.4 + rnd() * 30]); return i => L.map(([x, y]) => [Math.floor((x + i * 3) % size[0]), Math.floor(y), 2, 3]); };
  const caps = (o, a) => o.slice(a).filter(v => v[0]).length, jump = o => { let m = 0; for (let i = 41; i < o.length; i++) m = Math.max(m, Math.abs(o[i][1] - o[i - 1][1])); return m; }, full = (o, a) => { for (let i = a; i < o.length; i++) if (o[i][1] >= 0.999) return i - a; return Infinity; };
  const flips = o => { let n = 0; for (let i = 41; i < o.length; i++) if ((o[i][1] > 0) !== (o[i - 1][1] > 0)) n++; return n; };
  for (const size of [[4160, 1271], [1920, 1080]]) { const nm = size.join(' x '), A = size[0] * size[1], N = D.dotsGridOf(...size);
    const few = dots(size, 244 / (4160 * 1271)), a = run(size, few, { n: 3000 }), b = run(size, few, { n: 3000, dots: false });
    verdict(caps(a, 40) <= 90 && flips(a) === 1 && caps(b, 40) > 2900 && !a.dirty, `${nm}, the grid 1 in ${N[0]}, slant ${N[1]}: HOME's dots, 100 s from over the pond on: the mirror goes once and stays away, ${caps(a, 40)} captures past the first 40 frames (71 expected of the rule; without the switch ${caps(b, 40)})`);
    // a lake comes into view after 10 s of dots: a patch of 1 % of the canvas, and a thin one right across it, 4 pixels high
    const at = 300, w = Math.round(Math.sqrt(A * 0.01)), lake = i => i < at ? few(i) : [[300 + i, Math.floor(size[1] * 0.4), w, w]], thin = i => i < at ? few(i) : [[0, Math.floor(size[1] * 0.42 + (i % 3)), size[0], 4]];
    const l = run(size, lake, { n: 600 }), th = run(size, thin, { n: 600 }), lf = full(l, at), tf = full(th, at);
    verdict(lf <= 18 && caps(l, at + 18) === 600 - at - 18, `${nm}: a lake of 1 % of the picture comes into view: whole after ${lf} frames, then captured every frame (${caps(l, at + 18)} of ${600 - at - 18})`);
    verdict(tf <= 90 && caps(th, at + 90) === 600 - at - 90, `${nm}: a lake right across the picture, 4 pixels high: whole after ${tf} frames, then captured every frame (${caps(th, at + 90)} of ${600 - at - 90})`);
    // the sizes in between: how often the mirror comes and goes in 100 s, and the most pixels that stay without it
    const up = i => i < at ? few(i) : [[Math.floor(size[0] * 0.4 + (i % 5)), 0, 3, size[1]]], u = run(size, up, { n: 600 }), uf = full(u, at); verdict(uf <= 90, `${nm}: a strip of water 3 pixels wide from top to bottom: whole after ${uf} frames`);
    const S = [0.0001, 0.0002, 0.0004, 0.0008, 0.0016, 0.003].map(s => { const o = run(size, dots(size, s), { n: 3000 }); return [Math.round(A * s), flips(o), (100 * o.slice(40).filter(v => v[1] > 0).length / 2960).toFixed(0)]; });
    verdict(S.every(s => s[1] <= 12), `${nm}: 100 s at one size, [pixels, times the mirror came or went, % of the frames with it]: ${JSON.stringify(S)}`);
    const J = Math.max(jump(a), jump(l), jump(th)); verdict(J <= DT / 250 + 0.03, `${nm}: every change is a dissolve: the weight's largest step ${J.toFixed(3)} a frame`); }
  const few = dots([4160, 1271], 4e-5), o = run([4160, 1271], few, { n: 600, over: () => true }); verdict(caps(o, 40) === 560, `over the water the switch does nothing: ${caps(o, 40)} captures of 560 frames`);
  const sh = run([4160, 1271], few, { n: 900, over: i => i < 600 && i % 40 < 20 }); verdict(caps(sh, 40) >= 560 && flips(sh.slice(0, 660)) === 0 && flips(sh) === 1 && caps(sh, 720) === 0, `along a shore, over the water 20 frames of every 40 for 20 s: the mirror stays (${flips(sh.slice(0, 660))} changes), then goes once (captures from 4 s after the last crossing: ${caps(sh, 720)})`);
  // 8: the box says water under the eye (the plane), the caller says it is dry land; then over the lake itself from frame 400 on
  const bx = run([4160, 1271], few, { n: 600, over: () => true, real: i => i < 1 }), bo = run([4160, 1271], few, { n: 900, over: () => true, real: i => i >= 400 });
  const nb = run([4160, 1271], few, { n: 600 }), same = bx.every((v, i) => v[0] === nb[i][0] && Math.abs(v[1] - nb[i][1]) < 1e-9);
  verdict(same && caps(bx, 160) < 60, `in a lake's box but on dry land, a few dots in view: frame for frame as with no box at all (${caps(bx, 40)} captures of 560, ${caps(bx, 160)} past the first 5 s; ${caps(o, 40)} when the box counted as water)`);
  verdict(caps(bo, 410) === 490 && bo.slice(420).every(v => v[1] >= 0.999), `from there over the lake itself: whole within 20 frames and captured every frame (${caps(bo, 410)} of 490)`);
  const big = run([4160, 1271], i => [[300 + i, 500, 230, 230]], { n: 600, over: () => true, real: () => false }); verdict(caps(big, 40) === 560, `on the bank, 1 % of the picture water: the mirror stays (${caps(big, 40)} of 560)`);
  const no = run([4160, 1271], () => [], { n: 300 }), G = no.slice(40).reduce((a, v) => a + v[2], 0), G2 = o.slice(40).reduce((a, v) => a + v[2], 0); verdict(G === 0 && G2 > 0, `no water in view: the grid is drawn ${G} times in 260 frames (with a few dots in view ${G2} in 560)`);
}
{ // 8 on the game's island: render_world's own overWaterDraw over Jolene's lakes (their boxes, levels and field as drawn)
  const T = __dirname, rw = fs.readFileSync(path.join(T, '..', 'src', 'viewer', 'render_world.js'), 'utf8'), ap = fs.readFileSync(path.join(T, '..', 'src', 'viewer', 'app.js'), 'utf8');
  const cut = n => { const a = rw.indexOf('  function ' + n + '('), b = rw.indexOf('\n  }\n', a); return a < 0 || b < 0 ? '' : rw.slice(a, b + 5); };
  const IN = require(path.join(T, 'island_node.js')), lg = console.log; console.log = () => {}; let Wd = null; try { Wd = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') }); } finally { console.log = lg; }
  if (!Wd || !Wd.island || !cut('overWaterDraw')) verdict(false, 'the island or overWaterDraw is missing');
  else { const I = Wd.island, G = I.grid, L = I.lakes.filter(q => q.level > 0.2 && q.cells >= 3), lv = q => I.lakeBed && I.lakeBed.levelOf ? I.lakeBed.levelOf(q) : q.level;
    const quads = L.map(q => ({ x0: q.x0 - 4, x1: q.x1 + 4, z0: q.z0 - 4, z1: q.z1 + 4, y: lv(q) }));
    const sd = (x, z) => { const u = (x - G.x0) / G.cell - 0.5, v = (z - G.z0) / G.cell - 0.5, i = Math.max(0, Math.min(G.w - 2, Math.floor(u))), j = Math.max(0, Math.min(G.h - 2, Math.floor(v))), a = Math.max(0, Math.min(1, u - i)), b = Math.max(0, Math.min(1, v - j)), q = j * G.w + i, A = I.lake;
      return (((A[q] * (1 - a) + A[q + 1] * a) * (1 - b) + (A[q + G.w] * (1 - a) + A[q + G.w + 1] * a) * b) - 128) * 4; };
    const F = new Function('lakeQuads', 'world', 'drawnLakeSD', 'seaPlaneY', cut('waterDrawY') + cut('overWaterDraw') + 'return { waterDrawY, overWaterDraw };')(quads, Wd, sd, 0);
    const p = [782, -9000], strip = [-300, -150, 0, 150, 300].map(t => [p[0] + Math.sin(-0.184) * t, p[1] + Math.cos(-0.184) * t]);
    verdict(strip.filter(q => F.waterDrawY(...q) !== null).length >= 4 && strip.every(q => !F.overWaterDraw(...q)), `The Pass: ${strip.filter(q => F.waterDrawY(...q) !== null).length} of 5 spots along the strip in a lake's box (its water ${(Wd.terrainH(...p) - F.waterDrawY(...p)).toFixed(0)} m below), none over water`);
    let lake = 0, kept = 0, dry = 0, boxes = 0; for (let j = 0; j < G.h; j += 3) for (let i = 0; i < G.w; i += 3) { const x = G.x0 + (i + 0.5) * G.cell, z = G.z0 + (j + 0.5) * G.cell; if (!quads.some(q => x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1)) continue; boxes++; const o = F.overWaterDraw(x, z); if (sd(x, z) > 0) { lake++; if (o) kept++; } else if (!o) dry++; }
    verdict(lake > 1000 && kept === lake && dry > 1000, `every spot over a lake still counts (${kept} of ${lake}); ${dry} of the boxes' ${boxes} spots are dry land and no longer do`);
    // WS-731 THE MIRROR'S LEVEL WITHIN REACH (A0 28 Dec): render_world's own waterLevelFor on Jolene. The Pass (dry land in the big lake's box, its water
    // far below) and the user's 26 Dec spot by the 306 m lake no longer take the box's level; on the drawn water the level is waterDrawY's (overlapping
    // boxes: the level nearest the ground, said); HOME's pond with the eye 30 m outside its box gives the pond, not the sea (the eye-first rule gave 0)
    { const sa = rw.indexOf('  const seaAt = '), sl = sa < 0 ? '' : rw.slice(sa, rw.indexOf('\n', sa) + 1);
      const F2 = cut('lakeNearY') && cut('waterLevelFor') && sl ? new Function('lakeQuads', 'world', 'drawnLakeSD', 'seaPlaneY', cut('waterDrawY') + cut('lakeNearY') + sl + cut('waterLevelFor') + 'return { waterDrawY, waterLevelFor };')(quads, Wd, sd, 0) : null;
      if (!F2) verdict(false, 'WS-731: waterLevelFor, lakeNearY or seaAt is missing');
      else { const R = W.mirror.reachM, at = (q, e) => F2.waterLevelFor(e[0], e[1], q[0], q[1], R), u = [1103.85, -9010.74];
        const passOld = strip.filter(q => F2.waterDrawY(...q) !== null).length, passNew = strip.filter(q => { const y = at(q, q); return y !== null && Math.abs(y - F2.waterDrawY(...q)) < 0.01; }).length;
        const uOld = F2.waterDrawY(...u), uNew = at(u, u);
        let on = 0, same = 0; const odd = []; for (let j = 0; j < G.h; j += 3) for (let i = 0; i < G.w; i += 3) { const x = G.x0 + (i + 0.5) * G.cell, z = G.z0 + (j + 0.5) * G.cell; if (!(sd(x, z) > 2) || !quads.some(q => x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1)) continue;
          on++; const a = F2.waterDrawY(x, z), b = at([x, z], [x, z]); if (a !== null && b !== null && Math.abs(a - b) < 0.01) same++; else if (odd.length < 4) odd.push([Math.round(x), Math.round(z), a, b, +Wd.terrainH(x, z).toFixed(1)]); }
        const H = (Wd.aerodromes || []).find(a => a.id === 'HOME') || { x: 0, z: 0 }, pq = quads.filter(q => Math.abs(q.y - 28.65) < 0.6).sort((a, b) => Math.hypot((a.x0 + a.x1) / 2 - H.x, (a.z0 + a.z1) / 2 - H.z) - Math.hypot((b.x0 + b.x1) / 2 - H.x, (b.z0 + b.z1) / 2 - H.z))[0];
        let cg = null; if (pq) for (let z = pq.z0; z <= pq.z1 && !cg; z += 4) for (let x = pq.x0; x <= pq.x1; x += 4) if (sd(x, z) > 6) { cg = [x, z]; break; }
        const eye = cg ? [pq.x0 - 30, cg[1]] : null, pOld = eye ? F2.waterDrawY(...eye) : undefined, pNew = cg ? at(cg, eye) : undefined;
        let sea = null; for (let x = H.x; x < H.x + 6000 && !sea; x += 25) if (Wd.terrainH(x, H.z) < -2 && !quads.some(q => x >= q.x0 && x <= q.x1 && H.z >= q.z0 && H.z <= q.z1)) sea = [x, H.z];
        const sNew = sea ? at(sea, [sea[0] - 40, sea[1]]) : undefined;
        verdict(W.mirror.reach === true && R >= 100 && R <= 500 && passOld >= 4 && passNew === 0 && uOld !== null && Math.abs(uOld - 306.47) > 1 && (uNew === null || Math.abs(uNew - uOld) > 1)
          && on > 1000 && same >= on - Math.ceil(on * 0.005) && pq && cg && pNew !== null && Math.abs(pNew - pq.y) < 0.01 && (pOld === null || Math.abs(pOld - pq.y) > 1) && sea && sNew === 0
          && /WF\.waterLevelFor && WATER\.mirror\.reach \? WF\.waterLevelFor\(camera\.position\.x, camera\.position\.z, cgM\[0\], cgM\[2\], WATER\.mirror\.reachM\)/.test(ap) && /MIR\.reach = !\/\[\?&\]mirreach=0\(\?:&\|\$\)\/\.test\(S\)/.test(fs.readFileSync(path.join(T, '..', 'src', 'viewer', 'water.js'), 'utf8')),
          `WS-731 the mirror's level within reach (${R} m; ?mirreach=0 = before): The Pass ${passNew} of 5 strip spots take the box's level (waterDrawY: ${passOld}); the user's spot by the 306 m lake ${uNew === null ? 'none (the plane kept)' : uNew.toFixed(2)} (the box said ${uOld && uOld.toFixed(2)}); on the drawn water ${same} of ${on} spots as waterDrawY${odd.length ? ' (else: ' + JSON.stringify(odd) + ')' : ''}; HOME's pond ${pq ? pq.y.toFixed(2) : '?'} from the eye 30 m outside its box: ${pNew} (the eye first gave ${pOld}); the sea by HOME: ${sNew}`); } }
  }
  verdict(/over: wOver/.test(ap) && /mirover=0\(\?:&\|\$\)\/\.test\([^;]*WATER\.mirror\.overBox = true/.test(ap) && W.mirror.overBox === false, 'the page hands the answer over (?mirover=0: the box, as before)'); }
// MIRROR PARTS (A0, 20 Dec 2026): one capture over three frames. A counting renderer: each thing of the scene is drawn once and only once a capture, the
// see-through ones and the points in the last part; the water shows a new picture only when it is whole, and never the one being drawn; every
// layers mask is given back; a step too long for its distance to the water, or ?mirsplit=0, is one whole draw
{
  const W = load(SRC), M = W.mirror; W.make(THREE); const scene = new THREE.Scene(), solid = [], last = [];
  for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.MeshBasicMaterial({ transparent: i % 10 === 9 })); m.position.set((i % 8) * 6 - 24, 4, -60 - 4 * (i >> 3)); scene.add(m); (i % 10 === 9 ? last : solid).push(m); }
  const pts = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 4, -60]), 3)), new THREE.PointsMaterial()); scene.add(pts); last.push(pts);
  const all = solid.concat(last), bad = []; let cur = null, seen = [], rtNow = null;
  const R = { capabilities: {}, shadowMap: { autoUpdate: true }, info: { render: { calls: 0 } }, autoClear: true, getContext: () => gl, getDrawingBufferSize: v => v.set(1600, 900), getRenderTarget: () => null, setRenderTarget: t => { rtNow = t; },
    getClearColor: c => c, getClearAlpha: () => 1, setClearColor: () => {}, clear: () => {}, render: s => { if (s !== scene || !M.capturing) return; if (W.uniforms.uWMirror.value === rtNow.texture && M.parting) bad.push('drew into the picture on the water'); seen.push(all.filter(o => o.visible && o.layers.mask)); } };
  Object.assign(W.seen, { ok: false }); W.set({ mirror: 'live' }); W.mirrorOff(); M.own = false; M.pace = false; M.cull = false; M.waterD = 0; const most = M.parts; M.parts = 3;
  const cam = new THREE.PerspectiveCamera(46, 16 / 9, 0.5, 60000); let x = 0;
  M.split = true;
  const step = d => { clock += DT; x += d; cam.position.set(x, 60, 0); cam.updateMatrixWorld(true); seen = []; const tex = W.uniforms.uWMirror.value; M.parting = !!(M.split && M.last && d < 0.2); W.mirrorRender(THREE, R, scene, cam, 28.65, {}); if (all.some(o => o.layers.mask !== 1)) bad.push('a mask not given back'); return { n: seen.length ? seen[0].length : 0, what: seen[0] || [], swap: W.uniforms.uWMirror.value !== tex }; };
  const first = step(0); let a = step(0.01), tries = 0; while (!a.swap && tries++ < 6) a = step(0.01);
  const P = [step(0.01), step(0.01), step(0.01)], sum = new Map(all.map(o => [o, 0])); for (const p of P) for (const o of p.what) sum.set(o, sum.get(o) + 1);
  verdict(first.n === all.length && first.swap, `the first capture is whole at once (${first.n} of ${all.length} things)`);
  verdict([...sum.values()].every(v => v === 1) && P.every(p => p.n >= 8), `a capture in three parts (${P.map(p => p.n).join(' + ')}): each of ${all.length} things drawn once`);
  verdict(last.every(o => P[2].what.includes(o)), 'the see-through things and the points in the last part, over all that is solid');
  verdict(!P[0].swap && !P[1].swap && P[2].swap && !bad.length, `the water changes its picture when the capture is whole, never before${bad.length ? ': ' + [...new Set(bad)].join(', ') : ''}; every mask given back`);
  const far = step(40); verdict(far.n === all.length, `a step of 40 m: whole at once (${far.n})`);
  step(0.01); M.split = false; const off = step(0.01); verdict(off.n === all.length && off.swap === false || off.n === all.length, `?mirsplit=0: whole every frame (${off.n})`);
  M.split = true; const k0 = step(0.01), dx = 0.01; verdict(k0.n > 0 && k0.n < all.length, 'and in parts again');
  // how many frames: the most that keep 2 N steps (a capture's age when the next one replaces it) under splitK of the distance to the water
  M.parts = most; const D = 60 - 28.65, W0 = 1, frames = d => { for (let i = 0; i < 14; i++) step(d); const u = []; for (let i = 0; i < 24; i++) u.push(step(d)); const k = u.map((r, i) => r.swap ? i : -1).filter(i => i >= 0); return k.length > 1 ? k[1] - k[0] : 0; };
  const N = [0.01, 0.1, 0.5, 0.9, 1.2].map(d => [d, frames(d)]);
  verdict(N[0][1] === most && N.every(([d, n], i) => (!i || n <= N[i - 1][1]) && (n < 2 || 2 * n * d <= M.splitK * 70)) && N[4][1] < most, `a capture's frames by the eye's step: ${N.map(([d, n]) => d + ' m: ' + (n || 1)).join(', ')} (${most} at the most)`); }
// MIRROR WARM (A0 30 Dec; the take-off read: ONE picture of 68-76 ms in the mirror at the pond's first reflection, every home flight): the boot asks
// (WATER.mirrorWarmNext(), app.js before its two frames under the screen); the next mirrorRender makes one whole capture that is never shown - the
// stand-in renderer sees it drawn, the water's weight stays 0, MIR has every value it had (no capture counted, no last, the plane as it was) and keeps
// the target it made; the call after that over the pond is a first capture as before. Without the ask nothing changes; the control (the putting back
// taken out) must fail; ?mirwarm=0 refuses the ask
{
  const run = (Wm, ask) => { const r = rig(Wm, false), M = r.M; const c0 = M.captures, p0 = M.plane, l0 = M.last;
    if (ask) Wm.mirrorWarmNext();
    // (frame()'s cap is a boolean - a capture drawn in that call; the row counts with +cap)
    const f1 = r.frame([0, 30, 0], 0, null, [0, 0, 0, 0]);
    const o = { cap1: +f1.cap, w1: f1.w, warmed: M.warmed, ms: M.warmMs, caps1: M.captures - c0, last1: M.last, on1: M.on, plane1: M.plane, p0, l0, rt: !!M.rt, rt1: M.rt, next: M.warmNext, err: M.warmErr || null };
    const f2 = r.frame([0, 30.5, 0], 0, 28.65, [0, 1, 0, 0]);
    o.cap2 = +f2.cap; o.caps2 = M.captures - c0; o.last2 = !!M.last; o.w2 = f2.w; o.sameRt = M.rt === o.rt1; return o; };
  const ok = o => o.cap1 === 1 && o.w1 === 0 && o.warmed === 1 && o.caps1 === 0 && o.last1 === o.l0 && o.on1 === false && o.plane1 === o.p0 && o.rt && o.next === false && !o.err
    && o.cap2 === 1 && o.caps2 === 1 && o.last2 && o.w2 > 0 && o.sameRt;
  const A = run(load(SRC), true);
  verdict(ok(A), `mirror warm: the ask -> one capture drawn (${A.cap1}) and never shown (weight ${A.w1}), warmed ${A.warmed}, captures counted ${A.caps1}, last ${A.last1}, on ${A.on1}, plane ${A.plane1} (was ${A.p0}), the target kept ${A.rt}${A.err ? ', ERROR ' + A.err : ''}; then over the pond a first capture (${A.cap2}, counted ${A.caps2}, weight ${(+A.w2).toFixed(3)}) into the SAME target ${A.sameRt}`);
  const N = run(load(SRC), false);
  verdict(N.warmed === 0 && N.caps1 === N.cap1 && N.caps2 === N.cap1 + N.cap2, `no ask: nothing of it (warmed ${N.warmed}; every capture drawn is counted: ${N.caps2} of ${N.cap1 + N.cap2})`);
  const PB = 'for (const k in snap) if (!WARM_KEEP[k]) MIR[k] = snap[k];', C = SRC.indexOf(PB) > 0 ? run(load(SRC.replace(PB, '')), true) : null;
  verdict(C && !ok(C), `the control: the putting back taken out must fail - ${C ? (ok(C) ? 'IT PASSED' : 'it fails (last ' + !!C.last1 + ', captures ' + C.caps1 + ', weight ' + (+C.w1).toFixed(3) + ')') : 'the line is MISSING from water.js'}`);
  const Z = run(page('?mirwarm=0'), true);
  verdict(Z.warmed === 0 && Z.next === false, `?mirwarm=0: the ask is taken and refused (warmed ${Z.warmed})`);
}
performance.now = realNow;
console.log('GATE MIRROWN: ' + (fails ? 'FAIL (' + fails + ')' : 'PASS'));
process.exit(fails ? 1 : 0);
