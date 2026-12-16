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
//   9. THE WATER IS FAR (World, 16 Dec; ?mirfar=1, off) - the capture kept a few frames where the nearest water in view is far, by the angle ?mirpace
//      already allows: never a wider one; near water, over it, in a turn and after a cut, frame for frame as without the switch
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
const page = search => { const had = global.location; global.location = { search }; try { return load(SRC.replace(/require\('\.\//g, "require('../src/viewer/")); } finally { if (had === undefined) delete global.location; else global.location = had; } };
{ const A = ['', '?mirown=1', '?mirdots=1', '?mirown=0&mirdots=0'].map(s => { const m = page(s).mirror; return [m.own, m.dots].join(); });
  verdict(W.mirror.own === false && W.mirror.dots === false && A.join(' | ') === 'false,false | true,false | true,true | false,false', 'the switches are off unless the page asks for them (own,dots for no query | ?mirown=1 | ?mirdots=1 | both 0): ' + A.join(' | ')); }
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
    verdict(lake > 1000 && kept === lake && dry > 1000, `every spot over a lake still counts (${kept} of ${lake}); ${dry} of the boxes' ${boxes} spots are dry land and no longer do`); }
  verdict(/over: wOver/.test(ap) && /mirover=0\(\?:&\|\$\)\/\.test\([^;]*WATER\.mirror\.overBox = true/.test(ap) && W.mirror.overBox === false, 'the page hands the answer over (?mirover=0: the box, as before)'); }
{ // 9: THE WATER IS FAR. The stub answers the question as the card would: is there a pixel of water, in view and within the plane's reach, nearer than D
  const REACH3 = 3, mk = (src, q) => { const had = global.location; global.location = { search: q }; try { return load(src.replace(/require\('\.\//g, "require('../src/viewer/")); } finally { if (had === undefined) delete global.location; else global.location = had; } };
  // fly(D, frames): frames = [{ eye, yaw, under, over, w: [{ d, y, s }] }]: the waters in view, d the distance of the nearest pixel, s the share of the picture
  const run = (D, F, opt) => { opt = opt || {}; const M = D.mirror, U9 = { far: 0, z: 0 }; Object.assign(D.seen, { ok: null, frame: 0, pending: [], issued: {}, any: {}, base: 0, lastAnswered: 0, lastTrue: -1, mask: 0 }); let caps = 0, now = [];
    gl.TRIANGLES = 4; gl.UNSIGNED_INT = 5125; gl.UNSIGNED_SHORT = 5123; let asks = 0;
    gl.drawElements = () => { const reach = now.filter(q => Math.abs(q.y - D.mirror.plane) < REACH3); if (U9.far > 0) { asks++; gl.q.r = reach.some(q => q.d < U9.far); } else gl.q.r = reach.some(q => q.s >= 0.002); };
    const P = { getUniforms: () => ({ setValue: (g, n, v) => { if (n === 'uWFarD') U9.far = v; } }) };
    const R = { capabilities: {}, shadowMap: { autoUpdate: true }, info: { render: { calls: 0 } }, autoClear: true, getContext: () => gl, getDrawingBufferSize: v => v.set(5120, 1440), getRenderTarget: () => null, setRenderTarget: () => {}, properties: { get: () => ({ currentProgram: P }) },
      state: { buffers: { color: { setMask: v => { R.mask = v; } } } }, getClearColor: c => c, getClearAlpha: () => 1, setClearColor: () => {}, clear: () => {}, render: () => { if (M.capturing) caps++; } };
    D.make(THREE); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3)); g.setIndex([0, 2, 1, 2, 3, 1]);
    const lakes = new THREE.Mesh(g, D.material()); D.watch(lakes, R, 'lakes'); D.setLakeMesh(lakes, [{ x0: 0, x1: 50, z0: 0, z1: 50, y: 28.65 }]); const brook = new THREE.Object3D(); D.watch(brook, R);
    M.own = M.dots = M.pace = true; D.set({ mirror: 'live' }); D.mirrorOff(); if (D.farWater) { D.farWater.asked = {}; D.farWater.no = [null, null, null, null]; D.farWater.prev = null; }
    const cam = new THREE.PerspectiveCamera(46, 32 / 9, 0.5, 60000), S = new THREE.Scene(), o = []; let last = null;
    for (const q of F) { now = q.w; clock += DT; cam.position.set(...q.eye); cam.rotation.set(0, q.yaw || 0, 0); cam.updateMatrixWorld(true); M.waterD = q.over ? 0 : 400; const c = caps; D.mirrorRender(THREE, R, S, cam, q.under, { over: !!q.over });
      const cap = caps > c; if (cap) last = { eye: q.eye, yaw: q.yaw || 0 };
      for (const h of (g.groups.length ? g.groups : [null])) { lakes.onBeforeRender(R, S, cam, g, D.material(), h); gl.q.r = now.length > 0; lakes.onAfterRender(R, S, cam, g, D.material(), h); gl.q = null; }
      if (opt.brook) { const other = {}; brook.onBeforeRender(R, S, cam, g, other, null); gl.q.r = false; brook.onAfterRender(R, S, cam, g, other, null); gl.q = null; }
      const near = Math.min(Infinity, ...now.filter(v => Math.abs(v.y - M.plane) < REACH3).map(v => v.d)), moved = last ? Math.hypot(...q.eye.map((v, i) => v - last.eye[i])) : 0;
      o.push({ cap, w: D.uniforms.uWMirror4.value.x, near, moved, turned: last ? Math.abs((q.yaw || 0) - last.yaw) : 0, ang: cap ? 0 : moved / Math.max(near, 1e-9), agl: q.eye[1] - M.plane, margin: M.last ? M.last.margin : 0 }); }
    o.asks = asks; o.clean = U9.far === 0 && (asks === 0 || R.mask === true); return o; };
  const on = mk(SRC, '?mirdots=1&mirpace=1&mirfar=1'), off = mk(SRC, '?mirdots=1&mirpace=1'), V = 50 * DT / 1000, K = on.mirror.paceK, LEVEL = 28.65, H = LEVEL + 60;
  verdict(W.mirror.farPace === false && off.mirror.farPace === false && on.mirror.farPace === true && on.mirror.paceK === off.mirror.paceK && on.mirror.paceMax === off.mirror.paceMax && on.mirror.res === off.mirror.res, 'mirfar is off unless the page asks for it, and changes neither the pace nor the capture\'s size');
  // the straight flight past a lake of 1.5 % of the picture whose nearest pixel stays d metres off (the first 60 frames over it: the plane is adopted)
  const past = (d, n, more) => Array.from({ length: n + 60 }, (_, i) => Object.assign({ eye: [i * V, H, 0], under: i < 60 ? LEVEL : null, over: i < 60, w: [{ d: i < 60 ? 60 : typeof d === 'function' ? d(i - 60) : d, y: LEVEL, s: 0.015 }] }, more ? more(i) : {}));
  const n = o => o.slice(90).filter(v => v.cap).length, share = o => n(o) / (o.length - 90), same = (a, b) => a.every((v, i) => v.cap === b[i].cap && Math.abs(v.w - b[i].w) < 1e-9);
  const D9 = [200, 300, 400, 800, 1200, 3000].map(d => [d, share(run(off, past(d, 600))), share(run(on, past(d, 600)))]);
  verdict(D9.every(q => q[1] === 1) && D9[0][2] === 1 && D9[1][2] === 1 && Math.abs(D9[2][2] - 1 / 2) < 0.02 && Math.abs(D9[3][2] - 1 / 3) < 0.02 && Math.abs(D9[4][2] - 1 / 4) < 0.02 && Math.abs(D9[5][2] - 1 / 4) < 0.02,
    `60 m up at 50 m/s, a lake in 1.5 % of the picture, [its nearest pixel in m, share of frames captured without, with the switch]: ${JSON.stringify(D9.map(q => [q[0], +q[1].toFixed(2), +q[2].toFixed(2)]))}`);
  // the bound: random flights, the lake nearing and going, another coming into view: no kept frame past the angle (a water come into view counts from its 9th frame: the answers' way and the turn of the questions)
  const law = D => { let seed = 11, worst = 0, kept = 0, late = 0; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (let k = 0; k < 12; k++) { let d = 400 + rnd() * 2000, vd = 0, b = null, x = 0, v = V; const F = []; for (let i = 0; i < 1500; i++) { if (rnd() < 0.02) vd = (rnd() - 0.5) * 2 * V; if (rnd() < 0.01) v = V * (0.3 + rnd()); d = Math.max(60, d + Math.max(-v, Math.min(v, vd))); if (rnd() < 0.02) b = b ? null : { d: 80 + rnd() * 1500, y: LEVEL, s: 0.01, at: i };
        x += v; F.push({ eye: [x, H, 0], under: i < 60 ? LEVEL : null, over: i < 60, b: b ? i - b.at : 99, w: [{ d, y: LEVEL, s: 0.015 }].concat(b ? [b] : []) }); }
      run(D, F).forEach((q, i) => { if (i < 90 || q.cap || q.moved <= q.agl * K) return; kept++; if (F[i].b < 9) { if (q.ang > K) late++; } else worst = Math.max(worst, q.ang); }); } return { worst, kept, late }; };
  const L9 = law(on); verdict(L9.kept > 5000 && L9.worst <= K, `the picture's angle: ${L9.kept} frames kept for the distance, the widest ${(100 * L9.worst).toFixed(3)} % of the distance to the nearest water, the limit ${100 * K} %; ${L9.late} past it in the first 8 frames of a water come into view`);
  const deaf = mk(SRC.replace('if (hit || A.bad || !A.n)', 'if (A.bad || !A.n)'), '?mirdots=1&mirpace=1&mirfar=1'), C9 = law(deaf); verdict(C9.worst > 2 * K, `the control: deaf to the near water's yes, the widest is ${(100 * C9.worst).toFixed(1)} %`);
  const near = past(i => 150 + 100 * Math.sin(i / 40), 900), over = past(3000, 600, () => ({ under: LEVEL, over: true })), so = [run(on, near), run(off, near), run(on, over), run(off, over)];
  verdict(same(so[0], so[1]) && same(so[2], so[3]) && so[2].asks === 0, `near water (50 to 250 m) and over it: frame for frame as without the switch (${n(so[0])} and ${n(so[2])} captures; over the water nothing is asked: ${so[2].asks})`);
  const cutF = past(3000, 600, i => i >= 400 ? { eye: [i * V + 900, H, 0], w: [{ d: 90, y: LEVEL, s: 0.2 }] } : {}), cu = run(on, cutF); verdict(cu.slice(400).every(v => v.cap), `a cut to a place beside the water: captured at once and every frame (${cu.slice(400).filter(v => v.cap).length} of ${cu.length - 400})`);
  const turn = past(3000, 900, i => ({ yaw: i < 100 ? 0 : (i - 100) * 0.02 })), tu = run(on, turn), bad = tu.filter(v => !v.cap && v.turned > 0.8 * v.margin + 1e-9).length; verdict(bad === 0 && tu.slice(150).filter(v => !v.cap).length > 100, `a turn of 34 deg/s: ${bad} frames kept past 0.8 of the guard band (${tu.slice(150).filter(v => !v.cap).length} kept inside it)`);
  const other = run(on, past(3000, 600), { brook: true }); verdict(share(other) === 1, 'a water the question cannot be put to is in the frame: captured every frame');
  const defs = D => Object.keys(D.material().defines || {}).sort().join(); verdict(!/W_FARPACE/.test(defs(off)) && /W_FARPACE/.test(defs(on)) && /#ifdef W_FARPACE\n[^\n]*uWFarD > 0\.0[^\n]*discard;\n\s*#endif/.test(SRC) && so.every(v => v.clean), `the test is in the water's program only with the switch (defines ${defs(off)} | ${defs(on)}); colour mask and uniform put back`);
}
performance.now = realNow;
console.log('GATE MIRROWN: ' + (fails ? 'FAIL (' + fails + ')' : 'PASS'));
process.exit(fails ? 1 : 0);
