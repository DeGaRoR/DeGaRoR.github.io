#!/usr/bin/env node
// GATE HULLOVER (perf lead, 16 Dec 2026) - the aeroplane's own reflection (water.js hullRender) is drawn where the drawn water can show it, and
// nowhere else. At The Pass (dry land inside a lake's bounding box, 177 m over its level) the pilot's seat drew it every frame: 7 ms of the page for
// nothing. The real hullRender runs here on a stub renderer, the old rule (HULL.overBox, ?hullover=0) beside the new one:
//   1. THE FAULT is there under the old rule: dry land in a lake's box, from the seat and from the chase view: drawn; the new rule: not
//   2. NOTHING LOST: random eyes, aeroplanes, views and lakes; wherever a ray from the eye by way of drawn water reaches the aeroplane inside the
//      picture, the new rule draws, and with the old rule's very camera, rectangle and weight (so the same pixels)
//   3. A0's case: the eye 30 m over a lake looking down, the aeroplane behind it and above: its mirror image can lie in front, and is drawn
//   4. an aeroplane whose mirror image is wholly behind the eye: not drawn (the old rule took the whole frame); a floatplane at the shore, the CG
//      over land and the nose over water: drawn
//   5. the page hands the drawn water over (app.js), ?hullover=0 brings the old rule back
//   WATER_SOURCE=<water.js> node tools/_hullover_check.js   (the planted faults)
'use strict';
const fs = require('fs'), path = require('path'), THREE = require('../vendor/three.min.js');
let fails = 0; const verdict = (ok, l) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l); };
const SRC = fs.readFileSync(process.env.WATER_SOURCE || path.join(__dirname, '..', 'src', 'viewer', 'water.js'), 'utf8');
const m0 = { exports: {} }; (new Function('module', 'exports', 'require', SRC))(m0, m0.exports, require); const W = m0.exports;
let clock = 1e5; performance.now = () => clock;
const drawn = [];
const R = { capabilities: {}, shadowMap: { autoUpdate: true }, info: { render: { calls: 0 } }, autoClear: true, getDrawingBufferSize: v => v.set(1600, 900), getRenderTarget: () => null, setRenderTarget: () => {},
  getClearColor: c => c, getClearAlpha: () => 1, setClearColor: () => {}, clear: () => {}, render: (s, c) => { drawn.push(c.projectionMatrix.elements.concat(c.matrixWorld.elements)); } };
W.make(THREE); W.set({ mirror: 'live' }); if (W.proto) W.proto.hull = true;
const scene = new THREE.Scene(), craft = new THREE.Group(), plane = new THREE.Mesh(new THREE.BoxGeometry(8, 2.4, 11)), land = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1));
craft.add(plane); scene.add(craft); scene.add(land);
const cam = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 60000), rad = 0.5 * Math.hypot(8, 2.4, 11);
// one frame: the eye, its yaw and pitch, the aeroplane's place, the drawn water (x, z) -> bool, its level (what waterDrawY says: the box)
function frame(old, e, yaw, pitch, c, at, y) {
  W.hull.overBox = old; clock += 33; drawn.length = 0;
  cam.position.set(...e); cam.rotation.set(pitch, yaw, 0, 'YXZ'); cam.updateMatrixWorld(true);
  plane.position.set(...c); plane.updateMatrixWorld(true);
  const on = W.hullRender(THREE, R, scene, cam, y, craft, { model: plane, overAt: at });
  return { on, n: drawn.length, cam: drawn[0] || null, w: W.uniforms.uWHull4.value.x };
}
// the truth, by rays: points all over the aeroplane's sphere; each one's mirror image, inside the picture, its ray's crossing of the level over drawn water
const ball = []; for (let i = 0; i < 160; i++) { const u = 1 - 2 * (i + 0.5) / 160, a = i * 2.39996, s = Math.sqrt(1 - u * u); for (const q of [1, 0.55]) ball.push([q * s * Math.cos(a), q * u, q * s * Math.sin(a)]); }
const v = new THREE.Vector3();
function shows(e, c, at, y) {
  for (const b of ball) { const p = [c[0] + b[0] * rad, c[1] + b[1] * rad, c[2] + b[2] * rad]; if (p[1] <= y) continue;
    v.set(p[0], 2 * y - p[1], p[2]).applyMatrix4(cam.matrixWorldInverse); if (v.z > -cam.near) continue;
    v.applyMatrix4(cam.projectionMatrix); if (Math.abs(v.x) > 1 || Math.abs(v.y) > 1) continue;
    const t = (e[1] - y) / (e[1] - y + p[1] - y); if (at(e[0] + (p[0] - e[0]) * t, e[2] + (p[2] - e[2]) * t)) return true; }
  return false;
}
if (!W.hull || W.hull.overBox === undefined) { verdict(false, 'water.js has no HULL-OVER'); console.log('GATE HULLOVER: FAIL'); process.exit(1); }
verdict(W.hull.overBox === false, 'the new rule is the page\'s own');
{ // 1. The Pass: the level 177 m below, no drawn water
  const dry = () => false, seat = [0, 270.8, 0], c = [0, 270.2, -0.5], chase = [0, 274, 16], g = f => f.n;
  // (the image is 354 m straight below: level or a little up it is level with or behind the eye, and the old rule took the whole frame)
  const up = [0, 0.01, 0.05]; verdict(up.every(p => g(frame(true, seat, 0, p, c, dry, 93.7)) === 1 && g(frame(false, seat, 0, p, c, dry, 93.7)) === 0), 'dry land in a lake\'s box, the pilot\'s seat, level and nose up: the old rule draws the aeroplane again every frame, the new one does not');
  const n = frame(false, chase, 0, 0.02, c, dry, 93.7); verdict(n.n === 0 && n.w === 0, 'and from the chase view, the weight at 0');
}
{ // 2. random
  let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; let need = 0, lost = 0, differ = 0, oldDraws = 0, newDraws = 0, dryDraws = 0, dryN = 0;
  for (let i = 0; i < 40000; i++) { const y = 20, h = 0.5 + 60 * rnd() * rnd(), c = [0, y + 1 + 120 * rnd() * rnd(), 0], d = rnd() < 0.3 ? 0.6 : 8 + 120 * rnd() * rnd(), a = 6.283 * rnd(), e = [d * Math.cos(a), Math.max(y + 0.3, rnd() < 0.5 ? c[1] + (rnd() - 0.3) * 8 : y + h), d * Math.sin(a)];
    const yaw = rnd() < 0.6 ? Math.atan2(e[0] - c[0], e[2] - c[2]) + (rnd() - 0.5) : 6.283 * rnd(), pitch = (rnd() - 0.6) * 1.8;
    // a lake: a round one anywhere near, a shore line, or a winding stream 12 m wide; one in six none at all
    const k = Math.floor(rnd() * 6), lx = (rnd() - 0.5) * 160, lz = (rnd() - 0.5) * 160, lr = 10 + 60 * rnd(), na = 6.283 * rnd(), off = (rnd() - 0.5) * 60;
    const real = k < 2 ? (x, z) => Math.hypot(x - lx, z - lz) < lr : k < 4 ? (x, z) => x * Math.cos(na) + z * Math.sin(na) > off : k === 4 ? (x, z) => Math.abs(x * Math.cos(na) + z * Math.sin(na) - off) < 6 : () => false;
    const at = k < 5 ? (x, z) => { for (let q = 0; q < 8; q++) if (real(x + 9 * Math.cos(q * 0.785), z + 9 * Math.sin(q * 0.785))) return true; return real(x, z); } : real;   // (overWaterDraw's own margin: 10 m)
    const O = frame(true, e, yaw, pitch, c, at, y), N = frame(false, e, yaw, pitch, c, at, y); oldDraws += O.n; newDraws += N.n; if (k === 5) { dryN++; dryDraws += N.n; }
    if (N.n && (!O.n || N.w !== O.w || N.cam.some((q, j) => q !== O.cam[j]))) differ++;
    if (O.n && shows(e, c, real, y)) { need++; if (!N.n) lost++; } }
  verdict(need > 2000 && lost === 0, `wherever the water shows the aeroplane it is drawn: ${need} of 40000 random scenes, ${lost} lost`);
  verdict(differ === 0, 'drawn, it is the old rule\'s picture: the same camera, rectangle and weight (' + newDraws + ' scenes)');
  verdict(dryN > 2000 && dryDraws === 0 && newDraws < oldDraws, `no drawn water: never (${dryDraws} of ${dryN}); in all ${oldDraws} draws under the old rule, ${newDraws} now`);
}
{ // 3. A0's case, 4. behind, the shore
  const lake = () => true, e = [0, 30, 0], c = [0, 42, 12];   // (the eye looks to -z; the aeroplane behind it, +z, and 12 m higher)
  const cases = [-0.9, -1.2, -1.5].map(p => { const O = frame(true, e, 0, p, c, lake, 0), N = frame(false, e, 0, p, c, lake, 0), see = shows(e, c, lake, 0); return { O, N, see }; });
  verdict(cases.some(q => q.see) && cases.every(q => !q.see || (q.N.n === 1 && q.N.cam.every((x, j) => x === q.O.cam[j]) && q.N.w === q.O.w)), `the eye 30 m over a lake looking down, the aeroplane behind and above: in the picture in ${cases.filter(q => q.see).length} of 3 pitches, drawn there with the old rule's camera`);
  const b = [0, 4, 60], O = frame(true, [0, 5, 0], 0, 0, b, lake, 0), N = frame(false, [0, 5, 0], 0, 0, b, lake, 0);
  verdict(O.n === 1 && N.n === 0 && !shows([0, 5, 0], b, lake, 0), 'the aeroplane and its mirror image wholly behind the eye: the whole frame under the old rule, nothing now');
  const shore = (x, z) => z < -4, f = frame(false, [0, 4, 14], 0, -0.25, [0, 1.2, 0], shore, 0); verdict(f.n === 1 && !shore(0, 0), 'a floatplane at the shore, the CG over land and the nose over water: drawn');
}
{ // 6. THE HULL'S OWN LIST (A0 28 Dec, the aeroplane's own capture cut: matrices reused; ?hullmat=0 = before): the capture draws from the aeroplane and the
  // lights with the scene's walk off, the aeroplane and the lights walked here as the scene's walk would. A scene whose matrices are all a frame stale (the
  // aeroplane, a wing, the sun, its target, the land moved since the last walk): the same matrices drawn, the same meshes, the land not walked, the scene put back
  const H = W.hull, sc = new THREE.Scene(), cr = new THREE.Group(), body = new THREE.Mesh(new THREE.BoxGeometry(8, 2.4, 11)), wing = new THREE.Mesh(new THREE.BoxGeometry(10, 0.2, 1.5));
  const land = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1)), sun = new THREE.DirectionalLight(0xffffff, 1), tg = new THREE.Object3D(), amb = new THREE.AmbientLight(0x404040);
  cr.name = 'craft'; body.name = 'body'; wing.name = 'wing'; land.name = 'land'; sun.name = 'sun'; tg.name = 'tg'; amb.name = 'amb'; sun.target = tg;
  body.add(wing); cr.add(body); sc.add(land); sc.add(cr); sc.add(sun); sc.add(tg); sc.add(amb); const before = sc.children.slice();
  let seen = null, act = null; const late = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1)); late.name = 'late';
  const R2 = Object.assign({}, R, { render: (s, c) => { if (act === 'add') s.add(late); if (act === 'remove') s.remove(amb);
    seen = { kids: s.children.map(o => o.name).join(','), mwa: s.matrixWorldAutoUpdate }; if (s.matrixWorldAutoUpdate === true) s.updateMatrixWorld();   // (three's render)
    const vis = []; for (const o of s.children) if (o.visible) o.traverseVisible(x => { if (x.isMesh || x.isLight) vis.push(x.name); });
    seen.vis = vis.sort().join(','); seen.m = [body, wing, sun, tg].map(o => o.matrixWorld.elements.join(',')).join('|'); seen.land = land.matrixWorld.elements[12]; } });
  const shot = (on, k) => { H.matOnce = on; H.overBox = false; clock += 33; sc.updateMatrixWorld(true);
    cr.position.set(1 + k, 2, -3); body.rotation.set(0.05 * k, 0.1, 0); wing.position.set(0, 0.3 * k, 0); sun.position.set(100 + k, 300, 50); tg.position.set(1 + k, 0, -3); land.position.set(40 + k, 0, 0);
    cam.position.set(0, 6, 25); cam.rotation.set(-0.15, 0, 0, 'YXZ'); cam.updateMatrixWorld(true); seen = null;
    const r = W.hullRender(THREE, R2, sc, cam, 0, cr, { model: body, overAt: () => true }); return Object.assign({ r }, seen || {}); };
  const N = [1, 2, 3].map(k => shot(true, k)), O = [1, 2, 3].map(k => shot(false, k)), n0 = H.listN;
  const same = N.every((q, i) => q.r && O[i].r && q.m === O[i].m && q.vis === O[i].vis);
  const put = sc.children.length === before.length && sc.children.every((o, i) => o === before[i]) && land.visible && cr.visible && sc.matrixWorldAutoUpdate === true;
  act = 'add'; const A = shot(true, 4); const addOk = sc.children.indexOf(late) >= 0 && late.parent === sc && sc.children.length === before.length + 1;
  act = 'remove'; const D = shot(true, 5); const remOk = sc.children.indexOf(amb) < 0 && amb.parent === null && sc.children.indexOf(late) >= 0 && sc.children.indexOf(land) >= 0; act = null; H.matOnce = true;
  verdict(same && put && addOk && remOk && N.every(q => q.kids === 'craft,sun,amb' && q.mwa === false) && O.every(q => q.mwa === true && /land/.test(q.kids)) && N[2].land === 42 && O[2].land === 43
    && A.r && D.r && /HULL\.matOnce = !\/\[\?&\]hullmat=0\(\?:&\|\$\)\/\.test\(S\)/.test(SRC),
    `the hull's own list (?hullmat=0 = before): from a scene a frame stale the capture draws the same matrices (the aeroplane, a wing, the sun, its target) and the same meshes as the scene's walk, over the aeroplane and the lights alone (${N[0].kids || '-'}; the land not walked: x ${N[2].land}, its last walk, not 43), the scene's walk off for it and the scene put back as it was; a child added to it, or a listed one taken away, during the draw kept as the scene has it`);
}
{ const ap = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'app.js'), 'utf8');
  verdict(/WATER\.hullRender\([^;]*overAt: WF\.overWaterDraw/.test(ap) && /hullover=0\(\?:&\|\$\)\/\.test\([^;]*WATER\.hull\.overBox = true/.test(ap), 'the page hands the drawn water over (?hullover=0: as before)'); }
console.log('GATE HULLOVER: ' + (fails ? 'FAIL (' + fails + ')' : 'PASS'));
process.exit(fails ? 1 : 0);
