#!/usr/bin/env node
// _cabinfold_check.js - GATE CABINFOLD (B3 CABIN-FOLD, * Garage 28 Dec 2026; A0 for the user's 30 fps on the 3080,
// flydiy-notes/plans/PLANE-DRAWING-LIST-2026-12-28.md): the cabin's insides fold apart and are drawn only with the whole cabin.
//
// app.js's own shadowFold code (SHADOW_FOLD .. shadowFoldBuild, cut from the shipped source) on vendor three r186, over a
// model whose CABIN-FAR live cabin (model.cabinFar.live) is two seats and a panel group:
//   1. THE SPLIT: the live cabin's casters (a live object or under one) in folds of their own (out.cabin, userData.cabinInside),
//      the rest in the outside fold, no caster in both, none lost; the same triangles in all (the vertex total unchanged).
//   2. THE DIAL: ?cabinfold=0 (window.FLYDIY_CABIN_FOLD = 0): one fold, as before; no cabin model: one fold.
//   3. THE WIRING: rollOutStand makes CABIN-FAR's cabin before the fold (its live list known), only where the fold is made and
//      the dial is on; cabinFar() shows the cabin folds exactly when the whole cabin is drawn (!model.cabinFar.simple).
//
//   node tools/_cabinfold_check.js              -> "GATE CABINFOLD: PASS|FAIL", exit 1 on FAIL
//   node tools/_cabinfold_check.js --selftest   -> each sabotage of app.js must turn it red
//   (--src=<file>: read app.js from <file> - the selftest's door)
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const ROOT = path.join(__dirname, '..');
const SRC = (process.argv.find(a => a.startsWith('--src=')) || '').slice(6) || path.join(ROOT, 'src', 'viewer', 'app.js');

if (process.argv.includes('--selftest')) {
  const app = fs.readFileSync(path.join(ROOT, 'src/viewer/app.js'), 'utf8');
  const B = [
    ['no split (the inside in the outside fold)', s => s.replace("const ins = inside(o), k = mt.side + '|' + mt.shadowSide + '|' + o.layers.mask + (ins ? '|in' : '');", "const ins = inside(o), k = mt.side + '|' + mt.shadowSide + '|' + o.layers.mask;")],
    ['only the live objects themselves, not what is under them', s => s.replace('for (let q = o; q && q !== grp; q = q.parent) if (live.has(q)) return true; return false;', 'return live.has(o);')],
    ['the dial ignored', s => s.replace('const live = (!shadowCabinFoldOff() && mdl.cabinFar && mdl.cabinFar.live)', 'const live = (mdl.cabinFar && mdl.cabinFar.live)')],
    ['the cabin folds always drawn', s => s.replace('for (const f of SF.cabin) f.visible = on;', '')],
    ['the cabin made after the fold', s => s.replace("    if (window.CABIN_FAR && !PHONE_FLY && model && !model.gen && !model.fbBuilt && !shadowCabinFoldOff()) CABIN_FAR.ready(THREE, model);\n", '')],
  ];
  let red = 0;
  for (const [name, fn] of B) {
    const a = fn(app);
    if (a === app) { console.log('  FAIL ' + name + ': the sabotage did not apply'); continue; }
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'cabinfold-')), f = path.join(d, 'app.js');
    fs.writeFileSync(f, a);
    const r = cp.spawnSync(process.execPath, [__filename, '--src=' + f], { encoding: 'utf8' });
    const isRed = /GATE CABINFOLD: FAIL/.test(r.stdout);
    console.log((isRed ? '  ok   red: ' : '  FAIL green: ') + name);
    if (isRed) red++;
    fs.rmSync(d, { recursive: true, force: true });
  }
  console.log(red === B.length ? `GATE CABINFOLD selftest: PASS (${red}/${B.length} red)` : `GATE CABINFOLD selftest: FAIL (${red}/${B.length} red)`);
  process.exit(red === B.length ? 0 : 1);
}

let fails = 0;
const ok = (c, msg, extra) => { console.log((c ? '  ok   ' : '  FAIL ') + msg + (extra !== undefined ? '  (' + extra + ')' : '')); if (!c) fails++; };
console.log('GATE CABINFOLD');
const THREE = require(path.join(ROOT, 'vendor', 'three.min.js'));
const app = fs.readFileSync(SRC, 'utf8');
const a = app.indexOf('  const SHADOW_FOLD = {'), p = app.indexOf('  function shadowFoldProto('), b = app.indexOf('  function shadowFoldBuild('), e = app.indexOf("  // THE FOLD'S BUFFERS AT THE HAND-OVER");
ok(a > 0 && p > a && b > p && e > b, 'app.js: the fold code found (SHADOW_FOLD .. shadowFoldBuild)');
const MATLIB = { make: (T, kind, o) => Object.assign(new T.MeshBasicMaterial(), o) };
const mk = (search, w) => { const win = Object.assign({ location: { search } }, w || {}); return new Function('THREE', 'window', 'MATLIB', 'PHONE_FLY', app.slice(a, p) + app.slice(b, e) + '\nreturn { shadowFoldBuild, SHADOW_FOLD };')(THREE, win, MATLIB, false); };

function model(withCabin) {
  const grp = new THREE.Group(), mat = new THREE.MeshStandardMaterial();
  const add = (name, geo, parent) => { const m = new THREE.Mesh(geo, mat); m.name = name; m.castShadow = true; (parent || grp).add(m); return m; };
  add('skin', new THREE.BoxGeometry(5, 1, 1)); add('wing', new THREE.BoxGeometry(1, 0.1, 9)); add('wheel', new THREE.CylinderGeometry(0.3, 0.3, 0.2, 10));
  const seatL = add('seatL', new THREE.BoxGeometry(0.5, 0.8, 0.5)), seatR = add('seatR', new THREE.BoxGeometry(0.5, 0.8, 0.5));
  const panel = new THREE.Group(); panel.name = 'panel'; grp.add(panel);
  add('dial1', new THREE.CylinderGeometry(0.04, 0.04, 0.01, 12), panel); add('dial2', new THREE.CylinderGeometry(0.04, 0.04, 0.01, 12), panel);
  grp.updateMatrixWorld(true);
  return { grp, cabinFar: withCabin ? { live: [seatL, seatR, panel], simple: false } : undefined };
}
const names = f => f.skeleton.bones.map(o => o.name).sort().join(',');
{
  const F = mk(''), m = model(true), out = F.shadowFoldBuild(m);
  const cab = out.cabin || [], outer = out.folds.filter(f => !f.userData.cabinInside);
  const inNames = cab.map(names).join('|'), outNames = outer.map(names).join('|');
  ok(cab.length === 1 && inNames === 'dial1,dial2,seatL,seatR' && cab[0].userData.cabinInside === true, '1 the live cabin\'s casters (the seats, the panel\'s dials under its group) in a fold of their own', inNames);
  ok(outer.length === 1 && outNames === 'skin,wheel,wing', '1 the rest in the outside fold, none in both, none lost', outNames);
  const F0 = mk('?cabinfold=0'), m0 = model(true), o0 = F0.shadowFoldBuild(m0);
  ok(out.verts === o0.verts && out.from === o0.from, '1 the same casters and vertices as the one fold', out.verts + ' / ' + o0.verts);
  ok(o0.folds.length === 1 && !o0.cabin, '2 ?cabinfold=0: one fold, as before', o0.folds.length);
  const F1 = mk('', { FLYDIY_CABIN_FOLD: 0 }), o1 = F1.shadowFoldBuild(model(true));
  ok(o1.folds.length === 1 && !o1.cabin, '2 window.FLYDIY_CABIN_FOLD = 0: the same');
  const F2 = mk(''), o2 = F2.shadowFoldBuild(model(false));
  ok(o2.folds.length === 1 && !o2.cabin, '2 no CABIN-FAR cabin: one fold');
}
{
  const ro = app.slice(app.indexOf('function rollOutStand('), app.indexOf("shadowFoldUp(shadowFoldBuild(model))"));
  ok(/if \(window\.CABIN_FAR && !PHONE_FLY && model && !model\.gen && !model\.fbBuilt && !shadowCabinFoldOff\(\)\) CABIN_FAR\.ready\(THREE, model\);\n    try \{ if \(model && !model\.fbBuilt\) $/.test(ro), '3 rollOutStand makes CABIN-FAR\'s cabin right before the fold (dial on, a fold to make)');
  ok(/CABIN_FAR\.frame\(THREE, model, cam\.mode === 'cockpit', inGarage, D, def, cabinToDef, poseHeld\);\n    \/\/ B3 CABIN-FOLD[^\n]*\n    const SF = model\.shadowFold; if \(SF && SF\.cabin\) \{ const on = !\(model\.cabinFar && model\.cabinFar\.simple\); for \(const f of SF\.cabin\) f\.visible = on; \}/.test(app), '3 cabinFar() shows the cabin folds exactly when the whole cabin is drawn, right after CABIN-FAR decides');
}
console.log(fails ? `GATE CABINFOLD: FAIL (${fails})` : 'GATE CABINFOLD: PASS');
process.exit(fails ? 1 : 0);
