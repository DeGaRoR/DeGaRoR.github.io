#!/usr/bin/env node
// _foldwritten_check.js - GATE FOLDWRITTEN (B4, * Garage 28 Dec 2026; A0 for the user's 30 fps on the 3080,
// flydiy-notes/plans/PLANE-DRAWING-LIST-2026-12-28.md): the rig-written casters fold into the shadow fold.
//
// app.js's own shadowFold code (SHADOW_FOLD .. shadowFoldBuild, cut from the shipped source) on vendor three r186, over
// a model of plain casters and rig-written ones (model.rigs' posAttr, a flex skin's; a strut's):
//   1. THEY FOLD: every caster of one depth state in ONE fold (castShadow false, foldCast true), the written ones LAST
//      (one contiguous block); FLYDIY_SHADOW_FOLD.written counts them; no 'written' skip.
//   2. A RIG'S WRITE IS COPIED: the written caster's positions changed in place (version++) reach the fold's positions on
//      the next skeleton update, bit for bit, in ONE upload range covering the copies; a frame with no write adds none; two
//      frames' writes before an upload stay one range (three clears its ranges once sent).
//   3. THE BONE IS ITS PLACE: a written caster moved by its parent: its bone matrix = grp^-1 x matrixWorld.
//   4. A REPLACED POSITION ATTRIBUTE: the caster leaves the fold for good (its bone zero) and casts itself again.
//   5. THE DIAL: ?foldwritten=0 (window.FLYDIY_FOLD_WRITTEN = 0) - the written casters kept apart ('written'), as before.
//
//   node tools/_foldwritten_check.js              -> "GATE FOLDWRITTEN: PASS|FAIL", exit 1 on FAIL
//   node tools/_foldwritten_check.js --selftest   -> each sabotage of app.js must turn it red
//   (--src=<file>: read app.js from <file> - the selftest's door)
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const ROOT = path.join(__dirname, '..');
const SRC = (process.argv.find(a => a.startsWith('--src=')) || '').slice(6) || path.join(ROOT, 'src', 'viewer', 'app.js');

if (process.argv.includes('--selftest')) {
  const app = fs.readFileSync(path.join(ROOT, 'src/viewer/app.js'), 'utf8');
  const BREAKS = [
    ['the written ones skipped always', s => s.replace("if (wr && writtenOff) return why('written');", "if (wr) return why('written');")],
    ['a write not copied', s => s.replace('if (M.pa.version !== M.ver) { M.ver = M.pa.version; P.set(', 'if (false) { M.ver = M.pa.version; P.set(')],
    ['no upload range', s => s.replace('posA.clearUpdateRanges(); posA.addUpdateRange(upLo, upHi - upLo); posA.needsUpdate = true;', '')],
    ['one range a caster again (no union across frames)', s => s.replace('if (!posA.updateRanges.length) { upLo = Infinity; upHi = -Infinity; }', 'upLo = Infinity; upHi = -Infinity;')],
    ['a replaced attribute stays folded', s => s.replace('if (o.geometry !== M.g || M.g.attributes.position !== M.pa || M.pa.count !== M.n) {', 'if (o.geometry !== M.g || M.pa.count !== M.n) {')],
    ['the written ones not last', s => s.replace('for (const G of groups.values()) for (const o of G.wr) G.list.push(o);', 'for (const G of groups.values()) for (const o of G.wr) G.list.unshift(o);')],
    ['the dial ignored', s => s.replace('const writtenOff = shadowFoldWrittenOff();', 'const writtenOff = false;')],
  ];
  let red = 0;
  for (const [name, fn] of BREAKS) {
    const a = fn(app);
    if (a === app) { console.log('  FAIL ' + name + ': the sabotage did not apply'); continue; }
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'foldwritten-')), f = path.join(d, 'app.js');
    fs.writeFileSync(f, a);
    const r = cp.spawnSync(process.execPath, [__filename, '--src=' + f], { encoding: 'utf8' });
    const isRed = /GATE FOLDWRITTEN: FAIL/.test(r.stdout);
    console.log((isRed ? '  ok   red: ' : '  FAIL green: ') + name);
    if (isRed) red++;
    fs.rmSync(d, { recursive: true, force: true });
  }
  console.log(red === BREAKS.length ? `GATE FOLDWRITTEN selftest: PASS (${red}/${BREAKS.length} red)` : `GATE FOLDWRITTEN selftest: FAIL (${red}/${BREAKS.length} red)`);
  process.exit(red === BREAKS.length ? 0 : 1);
}

let fails = 0;
const ok = (c, msg, extra) => { console.log((c ? '  ok   ' : '  FAIL ') + msg + (extra !== undefined ? '  (' + extra + ')' : '')); if (!c) fails++; };
console.log('GATE FOLDWRITTEN');
const THREE = require(path.join(ROOT, 'vendor', 'three.min.js'));
const app = fs.readFileSync(SRC, 'utf8');
const a = app.indexOf('  const SHADOW_FOLD = {'), p = app.indexOf('  function shadowFoldProto('), b = app.indexOf('  function shadowFoldBuild('), e = app.indexOf("  // THE FOLD'S BUFFERS AT THE HAND-OVER");
ok(a > 0 && p > a && b > p && e > b, 'app.js: the fold code found (SHADOW_FOLD .. shadowFoldBuild)');
const win = { location: { search: '' } };
const MATLIB = { make: (T, kind, o) => Object.assign(new T.MeshBasicMaterial(), o) };
const mkFold = () => new Function('THREE', 'window', 'MATLIB', 'PHONE_FLY', app.slice(a, p) + app.slice(b, e) + '\nreturn { shadowFoldBuild, SHADOW_FOLD };')(THREE, win, MATLIB, false);

// the model: a fuselage + a wheel (plain casters), two flex skins and a strut (rig-written), one depth state
function model() {
  const grp = new THREE.Group(); grp.position.set(100, 2, -50); grp.rotation.y = 0.7;
  const mat = new THREE.MeshStandardMaterial();
  const mk = (name, geo, parent) => { const m = new THREE.Mesh(geo, mat); m.name = name; m.castShadow = true; (parent || grp).add(m); return m; };
  const fus = mk('fuselage', new THREE.BoxGeometry(6, 1, 1));
  const wingL = mk('wingL', new THREE.BoxGeometry(4, 0.1, 1, 6, 1, 2)); wingL.position.set(0, 0.6, -2.5);
  const hinge = new THREE.Group(); hinge.position.set(1, 0.6, 2.5); hinge.rotation.z = 0.1; grp.add(hinge);
  const wingR = mk('wingR', new THREE.BoxGeometry(4, 0.1, 1, 6, 1, 2), hinge);
  const wheel = mk('wheel', new THREE.CylinderGeometry(0.3, 0.3, 0.2, 12)); wheel.position.set(0, -0.8, 0.6);
  const strut = mk('strut', new THREE.CylinderGeometry(0.03, 0.03, 1.5, 6)); strut.position.set(0, -0.2, 1.4);
  grp.updateMatrixWorld(true);
  const mdl = { grp, rigs: [{ posAttr: wingL.geometry.attributes.position, hb: {} }, { posAttr: wingR.geometry.attributes.position, bind: { bound: [1] } }],
                strutRigs: [{ posAttr: strut.geometry.attributes.position }] };
  return { mdl, grp, fus, wingL, wingR, wheel, strut, hinge };
}
const bend = (m, k) => { const pa = m.geometry.attributes.position; for (let i = 0; i < pa.count; i++) pa.setY(i, pa.getY(i) + k * pa.getX(i) * pa.getX(i)); pa.needsUpdate = true; };
const foldPos = (fold, i0, n) => Array.from(fold.geometry.attributes.position.array.subarray(i0 * 3, (i0 + n) * 3));
const same = (x, y) => x.length === y.length && x.every((v, i) => v === y[i]);

// ---- 1: they fold ----
{
  win.FLYDIY_FOLD_WRITTEN = undefined; win.location.search = '';
  const F = mkFold(), M = model(), out = F.shadowFoldBuild(M.mdl);
  const fold = out && out.folds[0], bones = fold && fold.skeleton.bones.map(o => o.name);
  ok(out && out.to === 1 && out.from === 5 && out.written === 3 && !out.skip.written, '1 five casters in ONE fold, three of them rig-written; no \'written\' skip', JSON.stringify(out && { from: out.from, to: out.to, written: out.written, skip: out.skip }));
  ok(bones && bones.slice(2).sort().join(',') === 'strut,wingL,wingR' && bones.slice(0, 2).sort().join(',') === 'fuselage,wheel', '1 the written ones LAST in the fold (one contiguous block)', bones && bones.join(','));
  ok([M.wingL, M.wingR, M.strut, M.fus].every(o => o.castShadow === false && o.userData.foldCast === true) && win.FLYDIY_SHADOW_FOLD.written === 3, '1 they stop casting themselves and cast through the fold (foldCast); FLYDIY_SHADOW_FOLD.written 3');

  // ---- 2: a rig's write is copied, one range ----
  const posA = fold.geometry.attributes.position, sk = fold.skeleton;
  const idx = name => bones.indexOf(name), vo = name => { let v = 0; for (let i = 0; i < idx(name); i++) v += fold.skeleton.bones[i].geometry.attributes.position.count; return v; };
  posA.clearUpdateRanges(); sk.update();
  ok(posA.updateRanges.length === 0, '2 a frame with no write: no upload range', posA.updateRanges.length);
  bend(M.wingL, 0.02); bend(M.strut, -0.1); sk.update();
  const nL = M.wingL.geometry.attributes.position.count, nS = M.strut.geometry.attributes.position.count;
  const copied = same(foldPos(fold, vo('wingL'), nL), Array.from(M.wingL.geometry.attributes.position.array)) && same(foldPos(fold, vo('strut'), nS), Array.from(M.strut.geometry.attributes.position.array));
  const r = posA.updateRanges, lo = Math.min(vo('wingL'), vo('strut')) * 3, hi = Math.max(vo('wingL') + nL, vo('strut') + nS) * 3;
  ok(copied, '2 the written positions reach the fold bit for bit on the next update');
  ok(r.length === 1 && r[0].start === lo && r[0].start + r[0].count === hi, '2 ONE upload range over the frame\'s copies', JSON.stringify(r) + ' want ' + lo + '..' + hi);
  bend(M.wingR, 0.01); sk.update();
  const r2 = posA.updateRanges, lo2 = Math.min(lo, vo('wingR') * 3), hi2 = Math.max(hi, (vo('wingR') + M.wingR.geometry.attributes.position.count) * 3);
  ok(r2.length === 1 && r2[0].start === lo2 && r2[0].start + r2[0].count === hi2, '2 a second frame\'s write before the upload: still one range, the union', JSON.stringify(r2));
  posA.clearUpdateRanges(); bend(M.strut, 0.05); sk.update();
  ok(posA.updateRanges.length === 1 && posA.updateRanges[0].start === vo('strut') * 3 && posA.updateRanges[0].count === nS * 3, '2 after an upload (ranges cleared) the next range is that frame\'s alone', JSON.stringify(posA.updateRanges));

  // ---- 3: the bone is its place ----
  M.hinge.rotation.z = 0.4; M.grp.updateMatrixWorld(true); sk.update();
  const want = new THREE.Matrix4().copy(M.grp.matrixWorld).invert().multiply(M.wingR.matrixWorld).toArray(), got = Array.from(sk.boneMatrices.subarray(idx('wingR') * 16, idx('wingR') * 16 + 16));
  ok(want.every((v, i) => Math.abs(v - got[i]) < 1e-6), '3 a written caster moved by its hinge: its bone = grp^-1 x matrixWorld');

  // ---- 4: a replaced attribute leaves the fold ----
  M.wingL.geometry.setAttribute('position', M.wingL.geometry.attributes.position.clone()); sk.update();
  const z = Array.from(sk.boneMatrices.subarray(idx('wingL') * 16, idx('wingL') * 16 + 16));
  ok(z.every(v => v === 0) && M.wingL.castShadow === true && M.wingL.userData.foldCast === false, '4 a replaced position attribute: out of the fold for good (bone zero), casting itself again');
}

// ---- 5: the dial ----
{
  win.FLYDIY_FOLD_WRITTEN = 0;
  const F = mkFold(), M = model(), out = F.shadowFoldBuild(M.mdl);
  ok(out && out.from === 2 && out.skip.written === 3 && M.wingL.castShadow === true && M.strut.castShadow === true, '5 window.FLYDIY_FOLD_WRITTEN = 0: the written casters kept apart (\'written\' 3), as before', JSON.stringify(out && { from: out.from, skip: out.skip }));
  win.FLYDIY_FOLD_WRITTEN = undefined; win.location.search = '?foldwritten=0';
  const F2 = mkFold(), M2 = model(), out2 = F2.shadowFoldBuild(M2.mdl);
  ok(out2 && out2.skip.written === 3, '5 ?foldwritten=0: the same', JSON.stringify(out2 && out2.skip));
  win.location.search = '';
}

console.log(fails ? `GATE FOLDWRITTEN: FAIL (${fails})` : 'GATE FOLDWRITTEN: PASS');
process.exit(fails ? 1 : 0);
