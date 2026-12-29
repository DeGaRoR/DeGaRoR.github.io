'use strict';
// GATE SMALLFAR - what is too small to be seen is not drawn (SMALL-FAR, render_premises.js; A0 20 Dec 2026, the user: "30 FPS
// comfortable at home"). Node only, no page: the block as it stands in the source, run on a small scene of its own.
//   1. A GUARD RAIL   goes by its BEAM (guardrail.js hands it over: userData.thin), not by its run's length: drawn while the
//                     beam is more than 0.35 of a pixel, gone past that; the true rail of guardrail.js carries its beam;
//   2. A SMALL MESH   past 600 m goes under 4 px (8 took a far village's white dots), and never nearer than 600 m however small;
//   3. NO BLINKING    it is back a fifth sooner than it goes; an eye that trembles at the limit changes nothing;
//   4. A ZOOM         brings back, in the same tick and in every group, what a narrower view can show;
//   5. THE LAYER      alone is written: `visible` is never touched, the mask comes back as it was; instanced and skinned ones are left;
//   6. OFF            (?smallfar=0, or the dial put to false) draws everything again;
//   7. THE WIRING     the tick calls it, in game only.
//   node tools/_smallfar_check.js
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
const THREE = require('../vendor/three.min.js');
let fails = 0;
const ok = (c, line) => { if (!c) fails++; console.log((c ? '  ok   ' : '  FAIL ') + line); return c; };
console.log('GATE SMALLFAR');
const src = fs.readFileSync(path.join(ROOT, 'src/viewer/render_premises.js'), 'utf8');
const a = src.indexOf('  const SMALLF = {'), b = src.indexOf('  // ---- THE TOWN METER AND THE NEAR RING', a);
if (!ok(a > 0 && b > a, 'the block stands in render_premises.js')) { console.log('GATE SMALLFAR: FAIL'); process.exit(1); }
const make = (game, search) => { const G = {}; for (const k of ['roads', 'houses', 'lots', 'tram', 'animals']) G[k] = new THREE.Group();
  const f = new Function('THREE', 'G', 'o', 'location', src.slice(a, b) + '\nreturn { S: SMALLF, tick: smallFarTick };')(THREE, G, { game }, { search: search || '' }); return Object.assign(f, { G }); };
const K = 1440 / (2 * Math.tan(23 * Math.PI / 180));   // the flight view at 1440 rows: 1696 px at 1 m
const box = (w, h, d, x, thin) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial()); m.position.set(x, 0, 0); m.updateMatrixWorld(true); if (thin) m.userData.thin = thin; return m; };
const E = x => ({ x, y: 0, z: 0 }), on = m => m.layers.mask !== 0;
const round = (W, x, k) => { for (let i = 0; i < 4; i++) W.tick(E(x), k || K); };

// 1. the rail: 100 m long, a beam of 0.312 m: 0.35 px at 1512 m (its nearest point)
{ const W = make(true), r = box(100, 0.8, 0.1, 0, 0.312), R = Math.hypot(50, 0.4, 0.05), lim = 0.312 * K / 0.35; W.G.roads.add(r);
  round(W, 200); const n = on(r); round(W, R + lim - 20); const before = on(r); round(W, R + lim + 20); const after = on(r);
  ok(n && before && !after, '1. the rail is drawn near, to ' + Math.round(lim) + ' m, and gone past it (its whole run would still be ' + Math.round(2 * R * K / lim) + ' px)');
  const GR = require('../src/viewer/guardrail.js'), g = GR.build(THREE, { path: { length: 300, at: t => ({ p: [t, 0], n: [0, 1], tg: [1, 0] }) }, w: 6, mode: 'on', hAt: () => 0, heightAt: () => 0, toWorld: (x, z) => [x, z], seed: 1, keep: () => true });
  const t = g && g.children.map(m => m.userData.thin); ok(!!t && t.length > 0 && t.every(v => v === 0.312), '1. each run of a rail as guardrail.js builds it carries its beam (' + (t && t.join(', ')) + ' m)'); }
// 2. a 1 m box: 4 px at 2 R K / 4
{ const W = make(true), m = box(1, 1, 1, 0), R = Math.sqrt(3) / 2, lim = 2 * R * K / 4, s = box(0.1, 0.1, 0.1, 0); W.G.houses.add(m, s);
  round(W, 590); const n = on(m) && on(s); round(W, 610); const s2 = on(s), m2 = on(m); round(W, R + lim - 5); const m3 = on(m); round(W, R + lim + 5);
  ok(W.S.px === 4 && lim > 600 && n && !s2 && m2 && m3 && !on(m), '2. a 1 m box is drawn to ' + Math.round(lim) + ' m; a 10 cm one to 600 m, never less'); 
  // 3. the way back, and the tremble
  let flips = 0, was = on(m); for (let i = 0; i < 60; i++) { round(W, R + lim + (i % 2 ? 6 : -6)); if (on(m) !== was) { flips++; was = on(m); } }
  round(W, R + lim / 1.19); const still = !on(m); round(W, R + lim / 1.21); ok(flips === 0 && still && on(m), '3. an eye trembling at the limit changes nothing (' + flips + ' changes in 60); the box is back at ' + Math.round(lim / 1.2) + ' m');
  // 5. the mask
  m.layers.mask = 5; round(W, 9000); const z = m.layers.mask; round(W, 100); ok(z === 0 && m.layers.mask === 5 && m.visible === true, '5. the layer is emptied and comes back as it was (5 -> ' + z + ' -> ' + m.layers.mask + '), visible untouched'); }
// 4. a zoom, one tick
{ const W = make(true), L = ['roads', 'houses', 'lots', 'tram'].map(k => { const m = box(2, 2, 2, 0); W.G[k].add(m); return m; }), an = box(2, 2, 2, 0); W.G.animals.add(an);
  round(W, 4000); const gone = L.every(m => !on(m)); W.tick(E(4000), K * 8); ok(gone && L.every(on) && on(an), '4. a view eight times narrower has the four groups back in one tick; the animals are never asked'); }
{ const W = make(true), I = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), 3); W.G.lots.add(I); round(W, 5000); ok(on(I), '5. an instanced mesh (its things stand anywhere) is left alone'); }
// 6. off
{ const W = make(true), m = box(1, 1, 1, 0); W.G.houses.add(m); round(W, 5000); const gone = !on(m); W.S.on = false; W.tick(E(5000), K); const back = on(m) && W.S.hidden === 0;
  const X = make(true, '?welcome=0&smallfar=0'), n = box(1, 1, 1, 0); X.G.houses.add(n); round(X, 5000); const Y = make(false), q = box(1, 1, 1, 0); Y.G.houses.add(q); round(Y, 5000);
  ok(gone && back && on(n) && on(q), '6. the dial off, ?smallfar=0 and the editor draw everything'); }
// 7. the wiring
ok(/\(SMALLF\.on \|\| SMALLF\.hidden\) && freezeTick % 7 === 3 && o\.eye && o\.focalPx\) \{ const e = o\.eye\(\); if \(e\) smallFarTick\(e, o\.focalPx\(\)\); \}/.test(src), '7. the surroundings\' tick calls it, every 7th frame');
console.log('GATE SMALLFAR: ' + (fails ? 'FAIL (' + fails + ')' : 'PASS')); process.exit(fails ? 1 : 0);
