#!/usr/bin/env node
// _cabinfold_check.js - GATE CABINFOLD (B3 CABIN-FOLD, * Garage 28 Dec 2026; A0 for the user's 30 fps on the 3080,
// flydiy-notes/plans/PLANE-DRAWING-LIST-2026-12-28.md): outside the cockpit the fold's outside prefix is drawn in its place.
//
// app.js's own shadowFold code (SHADOW_FOLD .. shadowFoldBuild, cut from the shipped source) on vendor three r186, over a
// model whose CABIN-FAR live cabin (model.cabinFar.live) is two seats and a panel group:
//   1. THE FOLD IS MASTER'S: as many folds as with the dial off, each the same casters, vertices and indices (CABINFAR C3's
//      cockpit draw for draw); the live cabin's casters (a live object or under one) LAST in their fold.
//   2. THE PREFIX: a second mesh per fold with cabin casters (userData.cabinOut, out.cabin[i].out), its buffers and skeleton the
//      fold's own, its drawRange exactly the outside casters' indices; hidden at the build (the cockpit's state).
//   3. THE DIAL: ?cabinfold=0 (window.FLYDIY_CABIN_FOLD = 0): no second mesh, as before; no cabin model: none.
//   4. THE WIRING: rollOutStand makes CABIN-FAR's cabin before the fold (its live list known), only where the fold is made and
//      the dial is on; cabinFar() draws the fold with the whole cabin and the prefix when it is simple, right after CABIN-FAR decides.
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
    ['the cabin not last (no prefix to draw)', s => s.replace('if (inside(o)) (wr ? G.cabWr : G.cab).push(o); else (wr ? G.wr : G.list).push(o);', '(wr ? G.wr : G.list).push(o);')],   // (the B4 x B3 line since the drawcut merge, 28 Dec)
    ['only the live objects themselves, not what is under them', s => s.replace('for (let q = o; q && q !== grp; q = q.parent) if (live.has(q)) return true; return false;', 'return live.has(o);')],
    ['the dial ignored', s => s.replace('const live = (!shadowCabinFoldOff() && mdl.cabinFar && mdl.cabinFar.live)', 'const live = (mdl.cabinFar && mdl.cabinFar.live)')],
    ['the prefix one member short', s => s.replace('if (b < G.nOut) ioOut = io; else vCab += n;', 'if (b < G.nOut - 1) ioOut = io; else vCab += n;')],
    ['the prefix its own buffers (a copy, not the fold\'s)', s => s.replace("for (const a of ['position', 'skinIndex', 'skinWeight']) g2.setAttribute(a, geo.attributes[a]);", "for (const a of ['position', 'skinIndex', 'skinWeight']) g2.setAttribute(a, geo.attributes[a].clone());")],
    ['the fold drawn outside too', s => s.replace('c.full.visible = !simple;', 'c.full.visible = true;')],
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
const names = f => f.skeleton.bones.map(o => o.name).join(',');
const idxOf = (f, nm) => f.skeleton.bones.findIndex(o => o.name === nm);
{
  const F = mk(''), m = model(true), out = F.shadowFoldBuild(m);
  const F0 = mk('?cabinfold=0'), m0 = model(true), o0 = F0.shadowFoldBuild(m0);
  const sorted = f => f.skeleton.bones.map(o => o.name).sort().join(',');
  ok(out.folds.length === o0.folds.length && out.folds.length === 1, '1 as many folds as with the dial off', out.folds.length + ' / ' + o0.folds.length);
  const fd = out.folds[0], f0 = o0.folds[0];
  ok(sorted(fd) === sorted(f0) && fd.geometry.attributes.position.count === f0.geometry.attributes.position.count && fd.geometry.index.count === f0.geometry.index.count && out.verts === o0.verts,
     '1 the fold is master\'s: the same casters, vertices, indices', sorted(fd) + ' ' + fd.geometry.index.count + ' / ' + f0.geometry.index.count);
  ok(names(fd).endsWith('seatL,seatR,dial1,dial2') && names(fd).startsWith('skin,wing,wheel'), '1 the live cabin\'s casters last (the seats, the panel\'s dials under its group)', names(fd));
  const C = out.cabin || [], fo = C[0] && C[0].out;
  ok(C.length === 1 && C[0].full === fd && fo && fo.userData.cabinOut === true && fo.visible === false && fo.parent === m.grp, '2 one prefix mesh for the fold, hidden at the build, on the aeroplane');
  if (fo) {
    const g = fd.geometry, g2 = fo.geometry, at = ['position', 'skinIndex', 'skinWeight'].every(k => g2.attributes[k] === g.attributes[k]);
    ok(at && g2.index === g.index && fo.skeleton === fd.skeleton && fo.material === fd.material, '2 its buffers, index, skeleton and material the fold\'s own (nothing new to send)');
    const ix = g.index.array, si = g.attributes.skinIndex.array, nOut = 3; let lastOut = 0;
    for (let i = 0; i < g.index.count; i++) if (si[ix[i] * 4] < nOut) lastOut = i + 1;
    let firstIn = g.index.count; for (let i = 0; i < g.index.count; i++) if (si[ix[i] * 4] >= nOut) { firstIn = i; break; }
    ok(g2.drawRange.start === 0 && g2.drawRange.count === lastOut && lastOut === firstIn, '2 its drawRange exactly the outside casters\' indices', g2.drawRange.count + ' = ' + lastOut + ' = ' + firstIn + ' of ' + g.index.count);
  }
  ok(!o0.cabin && !o0.folds.some(f => f.userData.cabinOut) && !m0.grp.children.some(c => c.userData.cabinOut), '3 ?cabinfold=0: no prefix mesh, as before');
  const F1 = mk('', { FLYDIY_CABIN_FOLD: 0 }), o1 = F1.shadowFoldBuild(model(true));
  ok(!o1.cabin, '3 window.FLYDIY_CABIN_FOLD = 0: the same');
  const F2 = mk(''), o2 = F2.shadowFoldBuild(model(false));
  ok(!o2.cabin && o2.folds.length === 1, '3 no CABIN-FAR cabin: none');
}
{
  const ro = app.slice(app.indexOf('function rollOutStand('), app.indexOf("shadowFoldUp(shadowFoldBuild(model))"));
  ok(/if \(window\.CABIN_FAR && !PHONE_FLY && model && !model\.gen && !model\.fbBuilt && !shadowCabinFoldOff\(\)\) CABIN_FAR\.ready\(THREE, model\);\n    try \{ if \(model && !model\.fbBuilt\) $/.test(ro), '4 rollOutStand makes CABIN-FAR\'s cabin right before the fold (dial on, a fold to make)');
  ok(/CABIN_FAR\.frame\(THREE, model, cam\.mode === 'cockpit', inGarage, D, def, cabinToDef, poseHeld\);\n    \/\/ B3 CABIN-FOLD[^\n]*\n    const SF = model\.shadowFold; if \(SF && SF\.cabin\) \{ const simple = !!\(model\.cabinFar && model\.cabinFar\.simple\); for \(const c of SF\.cabin\) \{ c\.full\.visible = !simple; if \(c\.out\) c\.out\.visible = simple; \} \}/.test(app), '4 cabinFar(): the fold with the whole cabin, the prefix when simple, right after CABIN-FAR decides');
}
console.log(fails ? `GATE CABINFOLD: FAIL (${fails})` : 'GATE CABINFOLD: PASS');
process.exit(fails ? 1 : 0);
