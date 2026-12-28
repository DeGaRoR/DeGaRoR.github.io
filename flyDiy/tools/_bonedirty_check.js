#!/usr/bin/env node
// _bonedirty_check.js - GATE BONEDIRTY (C1 BONE-DIRTY, * Garage 28 Dec 2026; A0 for the user's 30 fps on the 3080,
// flydiy-notes/plans/PLANE-DRAWING-LIST-2026-12-28.md): the shadow fold's bone texture is sent only when a bone changed.
//
// app.js's own shadowFold code (SHADOW_FOLD .. shadowFoldBuild, cut from the shipped source) on vendor three r186:
//   1. THE VALUES: after each update every bone is grp^-1 x matrixWorld as float32 (a part shown), 0 (hidden), bit for bit
//      what the old code wrote - the texture holds what it always held.
//   2. SENT ONLY ON A CHANGE: nothing moved -> needsUpdate not set (kept); the whole aeroplane moved (a rigid move: the
//      bones are relative) -> kept; a part turned on its hinge -> sent; a part hidden -> sent, shown again -> sent;
//      a part gone from the aeroplane (debris) -> sent.
//   3. THE DIAL: ?bonedirty=0 -> sent every frame, as before.
//
//   node tools/_bonedirty_check.js              -> "GATE BONEDIRTY: PASS|FAIL", exit 1 on FAIL
//   node tools/_bonedirty_check.js --selftest   -> each sabotage of app.js must turn it red
//   (--src=<file>: read app.js from <file> - the selftest's door)
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const ROOT = path.join(__dirname, '..');
const SRC = (process.argv.find(a => a.startsWith('--src=')) || '').slice(6) || path.join(ROOT, 'src', 'viewer', 'app.js');

if (process.argv.includes('--selftest')) {
  const app = fs.readFileSync(path.join(ROOT, 'src/viewer/app.js'), 'utf8');
  const B = [
    ['never sent', s => s.replace('if (this.boneTexture && dirty) this.boneTexture.needsUpdate = true;', '')],
    ['a matrix change not seen', s => s.replace('if (bm[o16 + k] !== v) { bm[o16 + k] = v; dirty = true; }', 'if (bm[o16 + k] !== v) { bm[o16 + k] = v; }')],
    ['a hide not seen', s => s.replace('} else if (zero(bm, i * 16)) dirty = true;', '} else zero(bm, i * 16);')],
    ['not float32 compared (double values written)', s => s.replace('const v = Math.fround(el[k]);', 'const v = el[k];')],
    ['the dial ignored', s => s.replace('let dirty = !SHADOW_FOLD.dirtyOn;', 'let dirty = false;')],
  ];
  let red = 0;
  for (const [name, fn] of B) {
    const a = fn(app);
    if (a === app) { console.log('  FAIL ' + name + ': the sabotage did not apply'); continue; }
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'bonedirty-')), f = path.join(d, 'app.js');
    fs.writeFileSync(f, a);
    const r = cp.spawnSync(process.execPath, [__filename, '--src=' + f], { encoding: 'utf8' });
    const isRed = /GATE BONEDIRTY: FAIL/.test(r.stdout);
    console.log((isRed ? '  ok   red: ' : '  FAIL green: ') + name);
    if (isRed) red++;
    fs.rmSync(d, { recursive: true, force: true });
  }
  console.log(red === B.length ? `GATE BONEDIRTY selftest: PASS (${red}/${B.length} red)` : `GATE BONEDIRTY selftest: FAIL (${red}/${B.length} red)`);
  process.exit(red === B.length ? 0 : 1);
}

let fails = 0;
const ok = (c, msg, extra) => { console.log((c ? '  ok   ' : '  FAIL ') + msg + (extra !== undefined ? '  (' + extra + ')' : '')); if (!c) fails++; };
console.log('GATE BONEDIRTY');
const THREE = require(path.join(ROOT, 'vendor', 'three.min.js'));
const app = fs.readFileSync(SRC, 'utf8');
const a = app.indexOf('  const SHADOW_FOLD = {'), p = app.indexOf('  function shadowFoldProto('), b = app.indexOf('  function shadowFoldBuild('), e = app.indexOf("  // THE FOLD'S BUFFERS AT THE HAND-OVER");
ok(a > 0 && p > a && b > p && e > b, 'app.js: the fold code found (SHADOW_FOLD .. shadowFoldBuild)');
const MATLIB = { make: (T, kind, o) => Object.assign(new T.MeshBasicMaterial(), o) };
const mk = search => { const win = { location: { search } }; return new Function('THREE', 'window', 'location', 'MATLIB', 'PHONE_FLY', app.slice(a, p) + app.slice(b, e) + '\nreturn { shadowFoldBuild, SHADOW_FOLD };')(THREE, win, win.location, MATLIB, false); };

function model() {
  const scene = new THREE.Scene(), grp = new THREE.Group(); grp.position.set(40, 1, 7); grp.rotation.y = 1.1; scene.add(grp);
  const mat = new THREE.MeshStandardMaterial();
  const add = (name, geo, parent, pos) => { const m = new THREE.Mesh(geo, mat); m.name = name; m.castShadow = true; m.position.set(...pos); (parent || grp).add(m); return m; };
  add('fuselage', new THREE.BoxGeometry(5, 1, 1), null, [0, 0, 0]);
  const hinge = new THREE.Group(); hinge.position.set(-2.5, 0, 0); grp.add(hinge);
  const rudder = add('rudder', new THREE.BoxGeometry(0.6, 0.8, 0.05), hinge, [-0.3, 0.6, 0]);
  const wheel = add('wheel', new THREE.CylinderGeometry(0.25, 0.25, 0.15, 10), null, [1, -0.7, 0.6]);
  scene.updateMatrixWorld(true);
  return { scene, grp, hinge, rudder, wheel, mdl: { grp } };
}
const want = (M, bones) => { const inv = new THREE.Matrix4().copy(M.grp.matrixWorld).invert(), out = new Float32Array(bones.length * 16);
  bones.forEach((o, i) => { let shown = true; for (let q = o; q && q !== M.grp; q = q.parent) if (!q.visible) shown = false; if (shown) new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld).toArray(out, i * 16); }); return out; };
const eq = (x, y, n) => { for (let i = 0; i < n; i++) if (x[i] !== y[i]) return false; return true; };

{
  const F = mk(''), M = model(), out = F.shadowFoldBuild(M.mdl), fold = out.folds[0], sk = fold.skeleton;
  sk.boneTexture = { needsUpdate: false };   // (three makes it at the first draw; the gate stands one in)
  const step = () => { sk.boneTexture.needsUpdate = false; M.scene.updateMatrixWorld(true); sk.update(); return sk.boneTexture.needsUpdate; };
  const n = sk.bones.length * 16, good = () => eq(sk.boneMatrices, want(M, sk.bones), n);
  ok(step() === true && good(), '1/2 the first update: sent, every bone grp^-1 x matrixWorld in float32');
  ok(step() === false && good(), '2 nothing moved: kept (the texture holds the same values)');
  M.grp.position.x += 3.7; M.grp.rotation.y += 0.2;
  ok(step() === false && good(), '2 the whole aeroplane moved (the bones are relative to it): kept');
  M.hinge.rotation.y = 0.3;
  ok(step() === true && good(), '2 the rudder turned on its hinge: sent, the values new');
  ok(step() === false, '2 and kept the frame after');
  M.wheel.visible = false;
  ok(step() === true && good(), '2 a part hidden: sent (its bone zero)');
  M.wheel.visible = true;
  ok(step() === true && good(), '2 shown again: sent');
  M.scene.attach(M.rudder);
  const s1 = step(); ok(s1 === true && M.rudder.castShadow === true, '2 a part gone from the aeroplane (debris): sent, it casts itself');
  ok(F.SHADOW_FOLD.sent >= 4 && F.SHADOW_FOLD.kept >= 3, '2 the counts kept (SHADOW_FOLD.sent / kept)', F.SHADOW_FOLD.sent + ' / ' + F.SHADOW_FOLD.kept);
}
{
  const F = mk('?bonedirty=0'), M = model(), out = F.shadowFoldBuild(M.mdl), sk = out.folds[0].skeleton;
  sk.boneTexture = { needsUpdate: false };
  let all = true; for (let i = 0; i < 3; i++) { sk.boneTexture.needsUpdate = false; sk.update(); all = all && sk.boneTexture.needsUpdate === true; }
  ok(all, '3 ?bonedirty=0: sent every frame, as before');
}
console.log(fails ? `GATE BONEDIRTY: FAIL (${fails})` : 'GATE BONEDIRTY: PASS');
process.exit(fails ? 1 : 0);
