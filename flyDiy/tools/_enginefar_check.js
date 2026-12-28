#!/usr/bin/env node
// _enginefar_check.js - GATE ENGINEFAR (A1 ENGINE-FAR, * Garage 28 Dec 2026; A0 for the user's 30 fps on the 3080,
// flydiy-notes/plans/PLANE-DRAWING-LIST-2026-12-28.md): the engine under its closed cowl is not drawn from outside.
//
// src/viewer/engine_far.js as shipped, on vendor three r186, over a small aeroplane: a 0.7 m cowl of six double-sided
// faces round an engine unit (model.engRigs) of a crankcase, a nose case, an exhaust pipe out through the floor:
//   1. THE CLOSED COWL: the crankcase and the nose case hidden, the exhaust (it leaves through the cowl) kept.
//   2. A HOLE in the front face (12 cm) before the nose case: the nose case kept (seen through it), the crankcase hidden.
//   3. NO OCCLUDER: a cowl of glass, of one-sided faces, of non-casters, a cowl that is a moving part, a cowl CABIN-FAR
//      may hide: nothing hidden.
//   4. THE SWITCH: hidden outside; whole in the cockpit, the shed, the first WARM frames, with damage (a broken member, a
//      lasting set), with an occluder hidden, the eye inside the engine's box, ?enginefar=0; whole again after (the hidden
//      list restored, never what another hid).
//   5. THE TRIANGLE-BOX TEST: a triangle through a box's corner region and one a hair past it.
//   6. THE WIRING: app.js makes it after CABIN-FAR's, frames it beside cabinFar with the eye in the world, drops it with the
//      model; build.js ships the module.
//
//   node tools/_enginefar_check.js              -> "GATE ENGINEFAR: PASS|FAIL", exit 1 on FAIL
//   node tools/_enginefar_check.js --selftest   -> each sabotage of engine_far.js / app.js must turn it red
//   (--src=<dir>: read engine_far.js, app.js and build.js from <dir> - the selftest's door)
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const ROOT = path.join(__dirname, '..');
const SRC = (process.argv.find(a => a.startsWith('--src=')) || '').slice(6) || null;
const rd = f => fs.readFileSync(SRC ? path.join(SRC, path.basename(f)) : path.join(ROOT, f), 'utf8');

if (process.argv.includes('--selftest')) {
  const ef = fs.readFileSync(path.join(ROOT, 'src/viewer/engine_far.js'), 'utf8'), app = fs.readFileSync(path.join(ROOT, 'src/viewer/app.js'), 'utf8'), bj = fs.readFileSync(path.join(ROOT, 'tools/build.js'), 'utf8');
  const B = [
    ['no flood (everything inside counts as unseen)', s => s.replace('while (qh < qt) {', 'while (false) {'), 0],
    ['an outside neighbour of a solid voxel ignored', s => s.replace('st[i] === 2 || (st[i] === 1 && outNb(i))', 'st[i] === 2'), 0],
    ['glass taken as an occluder', s => s.replace('mt.transparent || (mt.opacity !== undefined && mt.opacity < 1) ||', ''), 0],
    ['one-sided faces taken', s => s.replace('if (mt.side !== THREE.DoubleSide) return false;', ''), 0],
    ['non-casters taken', s => s.replace('if (!(o.castShadow || o.userData.foldCast)) return false;', ''), 0],
    ['CABIN-FAR\'s cabin taken', s => s.replace('if (cabinLive && cabinLive.has(o)) return false;', ''), 0],
    ['a moving part taken', s => s.replace('if (!o.isMesh || o.parent !== m.grp ||', 'if (!o.isMesh ||'), 0],
    ['damage ignored', s => s.replace("else if (!clean(D)) why = 'damage';", ''), 0],
    ['an occluder hidden ignored', s => s.replace("if (!why) for (const o of F.occ) if (!shown(o, m.grp.parent)) { why = 'occluder hidden'; break; }", ''), 0],
    ['the eye inside ignored', s => s.replace("{ why = 'eye inside'; break; }", '{ break; }'), 0],
    ['no warm frames', s => s.replace("else if (F.warm < WARM) { F.warm++; why = 'warm'; }", ''), 0],
    ['restores what another hid', s => s.replace('else { for (const o of F.hid) o.visible = true; F.hid = []; }', 'else { for (const o of F.hide) o.visible = true; F.hid = []; }'), 0],
    ['the triangle-box plane test gone', s => s.replace('return Math.abs(d) <= r;', 'return true;'), 0],
    ['app.js frames it not', s => s.replace("    if (window.ENGINE_FAR) ENGINE_FAR.frame(THREE, model, cam.mode === 'cockpit', inGarage, D, camera.getWorldPosition(engFarEye));\n", ''), 1],
  ];
  let red = 0;
  for (const [name, fn, which] of B) {
    const a = which === 0 ? fn(ef) : ef, b = which === 1 ? fn(app) : app;
    if (a === ef && b === app) { console.log('  FAIL ' + name + ': the sabotage did not apply'); continue; }
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'enginefar-'));
    fs.writeFileSync(path.join(d, 'engine_far.js'), a); fs.writeFileSync(path.join(d, 'app.js'), b); fs.writeFileSync(path.join(d, 'build.js'), bj);
    const r = cp.spawnSync(process.execPath, [__filename, '--src=' + d], { encoding: 'utf8' });
    const isRed = /GATE ENGINEFAR: FAIL/.test(r.stdout);
    console.log((isRed ? '  ok   red: ' : '  FAIL green: ') + name);
    if (isRed) red++;
    fs.rmSync(d, { recursive: true, force: true });
  }
  console.log(red === B.length ? `GATE ENGINEFAR selftest: PASS (${red}/${B.length} red)` : `GATE ENGINEFAR selftest: FAIL (${red}/${B.length} red)`);
  process.exit(red === B.length ? 0 : 1);
}

let fails = 0;
const ok = (c, msg, extra) => { console.log((c ? '  ok   ' : '  FAIL ') + msg + (extra !== undefined ? '  (' + extra + ')' : '')); if (!c) fails++; };
console.log('GATE ENGINEFAR');
const THREE = require(path.join(ROOT, 'vendor', 'three.min.js'));
const win = { location: { search: '' } };
const load = () => { const w = { location: { search: win.location.search } }; new Function('window', 'globalThis', rd('src/viewer/engine_far.js'))(w, w); return w.ENGINE_FAR; };
let EF = load();

// the aeroplane: a 0.7 m cowl (six faces, or the front one with a hole) round an engine unit at the origin
function plane(o) {
  o = o || {};
  const grp = new THREE.Group(); grp.position.set(30, 1.5, -12); grp.rotation.y = 0.5;
  const scene = new THREE.Scene(); scene.add(grp);
  const mat = new THREE.MeshStandardMaterial({ side: o.side || THREE.DoubleSide, transparent: !!o.glass, opacity: o.glass ? 0.4 : 1 });
  const H = 0.35, faces = [];
  const face = (w, h, pos, rx, ry, parent) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(...pos); m.rotation.set(rx || 0, ry || 0, 0); m.castShadow = o.cast !== false; (parent || grp).add(m); faces.push(m); return m; };
  const moving = o.moving ? (() => { const g = new THREE.Group(); grp.add(g); return g; })() : null;
  face(2 * H, 2 * H, [0, 0, -H], 0, 0, moving); face(2 * H, 2 * H, [0, H, 0], Math.PI / 2, 0, moving); face(2 * H, 2 * H, [0, -H, 0], Math.PI / 2, 0, moving);
  face(2 * H, 2 * H, [-H, 0, 0], 0, Math.PI / 2, moving); face(2 * H, 2 * H, [H, 0, 0], 0, Math.PI / 2, moving);
  if (o.hole) {   // the front face (z = +H) with a 12 cm square hole at the centre
    const a = 0.06, w = 2 * H;
    face(w, H - a, [0, (H + a) / 2, H], 0, 0, moving); face(w, H - a, [0, -(H + a) / 2, H], 0, 0, moving);
    face(H - a, 2 * a, [(H + a) / 2, 0, H], 0, 0, moving); face(H - a, 2 * a, [-(H + a) / 2, 0, H], 0, 0, moving);
  } else face(2 * H, 2 * H, [0, 0, H], 0, 0, moving);
  if (o.floorHole) { /* the exhaust's cut: the floor face replaced below */ }
  const unit = new THREE.Group(); grp.add(unit);
  const em = new THREE.MeshStandardMaterial();
  const crank = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.25, 0.3), em); crank.name = 'crank'; unit.add(crank);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.08), em); nose.name = 'nose'; nose.position.set(0, 0, 0.26); unit.add(nose);
  const exh = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.4, 0.04), em); exh.name = 'exhaust'; exh.position.set(0.12, -0.3, 0); unit.add(exh);   // through the floor (y = -0.35) to -0.5
  scene.updateMatrixWorld(true);
  const m = { grp, engRigs: [{ obj: unit }], props: [], cabinFar: o.cabinLive ? { live: faces.slice() } : undefined };
  return { m, faces, crank, nose, exh, unit, scene };
}
const names = F => F ? F.hide.map(o => o.name).sort().join(',') : 'null';

// ---- 1: the closed cowl ----
{
  const P = plane(), F = EF.build(THREE, P.m);
  ok(names(F) === 'crank,nose', '1 a closed cowl: the crankcase and the nose case hidden, the exhaust (out through the floor) kept', names(F) + ' ' + JSON.stringify(F.info));
  ok(F.occ.length >= 6 && F.boxes.length === 1, '1 the cowl\'s faces are the occluders; one engine box', F.occ.length);
}
// ---- 2: a hole before the nose ----
{ const P = plane({ hole: true }), F = EF.build(THREE, P.m);
  ok(names(F) === 'crank', '2 a 12 cm hole in the front face: the nose case behind it kept, the crankcase hidden', names(F)); }
// ---- 3: no occluder ----
for (const [k, o] of [['glass', { glass: true }], ['one-sided faces', { side: THREE.FrontSide }], ['faces that cast nothing', { cast: false }], ['a cowl on a moving part', { moving: true }], ['a cowl CABIN-FAR may hide', { cabinLive: true }]]) {
  const P = plane(o), F = EF.build(THREE, P.m);
  ok(F && F.hide.length === 0, '3 ' + k + ': no occluder, nothing hidden', names(F));
}
// ---- 4: the switch ----
{
  const P = plane(), m = P.m, out = new THREE.Vector3(5, 3, 5).add(P.m.grp.position), clean = { br: [], nPc: 1, sS: '0:0' };
  EF.ready(THREE, m);
  const hidNow = () => [P.crank, P.nose].every(o => !o.visible) && P.exh.visible;
  const allNow = () => [P.crank, P.nose, P.exh].every(o => o.visible);
  for (let i = 0; i < 4; i++) EF.frame(THREE, m, false, false, clean, out);
  ok(allNow() && m.engineFar.info.why === 'warm', '4 the first WARM frames whole (the buffers go up under the screen)', m.engineFar.info.why);
  EF.frame(THREE, m, false, false, clean, out);
  ok(hidNow() && m.engineFar.info.why === '', '4 then outside: the hidden ones hidden, the exhaust drawn');
  const cases = [['the cockpit view', [true, false, clean, out]], ['the shed', [false, true, null, out]], ['a broken member', [false, false, { br: [3], nPc: 1, sS: '0:0' }, out]],
                 ['a lasting set', [false, false, { br: [], nPc: 1, sS: '2:0.01' }, out]], ['the eye inside the engine\'s box', [false, false, clean, P.m.grp.localToWorld(new THREE.Vector3(0, 0, 0.4))]]];
  for (const [k, a] of cases) { EF.frame(THREE, m, ...a); const w = allNow(); EF.frame(THREE, m, false, false, clean, out); ok(w && hidNow(), '4 ' + k + ': whole, and hidden again after', m.engineFar.info.why); }
  P.faces[2].visible = false; EF.frame(THREE, m, false, false, clean, out); const w = allNow(); P.faces[2].visible = true; EF.frame(THREE, m, false, false, clean, out);
  ok(w && hidNow(), '4 an occluder hidden (whatever hid it): whole');
  P.unit.visible = true; EF.frame(THREE, m, true, false, clean, out); P.crank.visible = false; P.crank.userData.other = 1;   // another hides the crankcase while whole
  EF.frame(THREE, m, false, false, clean, out); EF.frame(THREE, m, true, false, clean, out);
  ok(P.crank.visible === false, '4 a mesh another hid while whole stays hidden (only its own list restored)');
  P.crank.visible = true;
  win.location.search = '?enginefar=0'; EF = load(); const P2 = plane(); for (let i = 0; i < 6; i++) EF.frame(THREE, P2.m, false, false, clean, out);
  ok([P2.crank, P2.nose].every(o => o.visible) && P2.m.engineFar === undefined, '4 ?enginefar=0: never made, all drawn');
  win.location.search = ''; EF = load();
}
// ---- 5: the triangle-box test ----
{
  const t = EF.triBox;
  ok(t(0, 0, 0, 0.5, [0.45, 0.45, -1], [0.45, 0.45, 1], [2, 2, 0]) === true && t(0, 0, 0, 0.5, [0.55, 0.55, -1], [0.55, 0.55, 1], [2, 2, 0]) === false && t(0, 0, 0, 0.5, [-1, -1, 0.2], [1, -1, 0.2], [0, 1, 0.2]) === true && t(0, 0, 0, 0.5, [-1, -1, 0.6], [1, -1, 0.6], [0, 1, 0.6]) === false,
    '5 triangle-box: a corner graze in, a hair past out; a plane through the box in, above it out');
}
// ---- 6: the wiring ----
{
  const app = rd('src/viewer/app.js'), bj = rd('tools/build.js');
  ok(/CABIN_FAR\.ready\(THREE, model\); cabinWarm\(\); \}\n    if \(window\.ENGINE_FAR && !PHONE_FLY && model && !model\.gen\) ENGINE_FAR\.ready\(THREE, model\); \}/.test(app), '6 app.js makes it under the roll-out\'s screen, after CABIN-FAR\'s');
  ok(/if \(window\.ENGINE_FAR\) ENGINE_FAR\.frame\(THREE, model, cam\.mode === 'cockpit', inGarage, D, camera\.getWorldPosition\(engFarEye\)\);/.test(app), '6 app.js frames it beside cabinFar, with the eye in the world');
  ok(/if \(window\.CABIN_FAR\) CABIN_FAR\.drop\(model\);\n      if \(window\.ENGINE_FAR\) ENGINE_FAR\.drop\(model\);/.test(app) && /'engine_far\.js',/.test(bj), '6 dropped with the model; build.js ships engine_far.js');
}
console.log(fails ? `GATE ENGINEFAR: FAIL (${fails})` : 'GATE ENGINEFAR: PASS');
process.exit(fails ? 1 : 0);
