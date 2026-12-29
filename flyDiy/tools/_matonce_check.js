'use strict';
// GATE MATONCE (Perf Lead, 23 Dec 2026): THE WORLD'S MATRICES ARE WALKED ONCE A FRAME.
// WS-575's probe (World·water, the 3080's floats circuit): low over the water three's scene.updateMatrixWorld() ran twice a
// frame - the mirror's capture and the main pass each walk the whole world (~2.5 ms a walk) - and in the shed the shadow
// pre-pass walks the room, then the main pass walked it again whenever the shadow cache was not serving (shadows off: the
// laptop and phone presets). app.js MATONCE: ONE walk at a fixed point, after the frame's writers and before the mirror's
// capture; every render of that scene after it in the frame runs with matrixWorldAutoUpdate off; the flag goes back after
// the main pass (and at the frame's start, whatever the last frame did); a group added between the walk and the pass is
// walked by itself. ?matonce=0: as before. This gate holds, without a browser:
//   1. matOnceHold / matOnceRelease (extracted from app.js) on a REAL three scene with a renderer stub that walks by three's
//      own rule: two renders in a frame walk once, the matrices drawn are the frame's (a moved object lands right in both),
//      a group added after the walk lands right, the flag comes back, the next frame walks again; off: two walks; a scene
//      already held by someone else (the shed's cache) is left alone;
//   2. the source: the switch, the walk's place (after the writers, right before the mirror block), the releases (after the
//      main pass, at the frame's start), no return between the walk and the release, the stand-ins' own walk, the shed's
//      hold after SHED_SHADOW.pre;
//   3. the vendored three still walks only when matrixWorldAutoUpdate is true (the hold's premise), and the mirror's half
//      capture still saves and restores the flag (the nesting).
// usage: node tools/_matonce_check.js
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const app = fs.readFileSync(path.join(ROOT, 'src/viewer/app.js'), 'utf8');
let bad = 0;
const ok = (c, what, more) => { console.log((c ? '  ok   ' : '  FAIL ') + what + (more ? '  (' + more + ')' : '')); if (!c) bad++; };

// ---- 1. on a real three scene ----
const mH = /\n  function matOnceHold\(S, walk\) \{[\s\S]*?\n  \}\n/.exec(app);
const mR = /\n  function matOnceRelease\(\) \{[^\n]*\}\n/.exec(app);
ok(!!mH && !!mR, '1. matOnceHold and matOnceRelease found in app.js');
if (mH && mR) {
  const THREE = require(path.join(ROOT, 'vendor', 'three.min.js'));
  const make = on => new Function('MATONCE', 'MAT1', mH[0] + mR[0] + '\nreturn { hold: matOnceHold, release: matOnceRelease };')(on, { on, walks: 0, held: null, heldWas: true, shed: 0 });
  // a renderer stub with three's rule (WebGLRenderer.render: scene.matrixWorldAutoUpdate === true -> scene.updateMatrixWorld())
  const rig = on => {
    const scene = new THREE.Scene(), a = new THREE.Group(), b = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial());
    a.add(b); scene.add(a); b.position.set(0, 1, 0);
    let walks = 0; const u = scene.updateMatrixWorld.bind(scene); scene.updateMatrixWorld = f => { walks++; return u(f); };
    const seen = [];
    const render = tag => { if (scene.matrixWorldAutoUpdate === true) scene.updateMatrixWorld(); seen.push([tag, b.matrixWorld.elements[13], b.matrixWorld.elements[12]]); };
    return { scene, a, b, render, seen, walks: () => walks, M: make(on) };
  };
  // frame 1: the writers move the group; the walk; the mirror; a stand-in group added; the main pass; the release
  const R = rig(true);
  R.M.release(); R.a.position.set(5, 0, 0);
  R.M.hold(R.scene, true);
  R.render('mirror');
  const g = new THREE.Group(), L = new THREE.Object3D(); L.position.set(0, 0, 7); g.add(L); g.position.set(1, 0, 0);
  R.scene.add(g); g.updateMatrixWorld(true);   // (syncLightLayout's line under a hold)
  R.render('main');
  R.M.release();
  ok(R.walks() === 1, '1a two renders in a frame walk the scene ONCE', 'walks ' + R.walks());
  ok(R.seen.every(s => s[2] === 5 && s[1] === 1), '1b the moved group lands right in both renders (x 5, y 1)', JSON.stringify(R.seen));
  ok(L.matrixWorld.elements[12] === 1 && L.matrixWorld.elements[14] === 7, '1c a group added after the walk is placed by its own walk', L.matrixWorld.elements.slice(12, 15).join(','));
  ok(R.scene.matrixWorldAutoUpdate === true, '1d the flag is back after the main pass');
  // frame 2: moved again, walked again
  R.M.release(); R.a.position.set(9, 0, 0); R.M.hold(R.scene, true); R.render('mirror2'); R.render('main2'); R.M.release();
  ok(R.walks() === 2 && R.seen.slice(2).every(s => s[2] === 9), '1e the next frame walks again and draws its own matrices', 'walks ' + R.walks());
  // a throw between hold and release: the next frame's first release puts the flag back
  R.M.hold(R.scene, true);
  R.M.release();
  ok(R.scene.matrixWorldAutoUpdate === true, '1f a hold a throw left behind is released at the next frame');
  // off (?matonce=0): each render walks, as before
  const O = rig(false); O.M.release(); O.a.position.set(5, 0, 0); ok(O.M.hold(O.scene, true) === false, '1g off: no hold'); O.render('mirror'); O.render('main'); O.M.release();
  ok(O.walks() === 2, '1h off: the two renders walk twice, as before', 'walks ' + O.walks());
  // a scene someone else holds (the shed's cache: matrixWorldAutoUpdate already false) is left alone
  const S = rig(true); S.scene.matrixWorldAutoUpdate = false;
  ok(S.M.hold(S.scene, false) === false && S.scene.matrixWorldAutoUpdate === false, '1i a scene already held (the shed\'s shadow cache) is left alone');
  S.M.release(); ok(S.scene.matrixWorldAutoUpdate === false, '1j ...and its flag stays its holder\'s to restore');
  // the shed without its cache: pre() walked, the hold without a walk
  const H = rig(true); H.scene.updateMatrixWorld(); const w0 = H.walks();
  ok(H.M.hold(H.scene, false) === true, '1k the shed\'s room, walked by pre(), is held without a second walk'); H.render('main'); H.M.release();
  ok(H.walks() === w0 && H.scene.matrixWorldAutoUpdate === true, '1l ...its main pass does not walk it again; the flag comes back', 'walks ' + (H.walks() - w0));
}

// ---- 2. the source ----
ok(/const MATONCE = !\/\[\?&\]matonce=0\(\?:&\|\$\)\/\.test\(/.test(app), '2a the switch: ?matonce=0 = the renders walk as before');
const iWalk = app.indexOf("    if (!inGarage) matOnceHold(scene, true);"), iMir = app.indexOf('    if (window.WATER && WATER.mirrorRender && !inGarage && WF) {');
const iClouds = app.indexOf('CLOUDS.S.rpNearAuto = '), iAur = app.indexOf('AURORA.on({ camera'), iVis = app.indexOf('if (!inShed && WF && WF.vis) WF.vis.apply(camera);'), iHull = app.indexOf("WATER.setHullMask('craft', recD.P.table");
ok(iWalk > 0 && iMir > iWalk && app.slice(app.indexOf('\n', iWalk) + 1, iMir) === '', '2b the walk stands right before the mirror block');
ok(iWalk > iClouds && iWalk > iAur && iWalk > iVis && iWalk > iHull && iClouds > 0 && iAur > 0 && iVis > 0 && iHull > 0, '2c ...after the frame\'s writers (the visibility contract, the aurora, the hull mask, the clouds\' near plane)');
// 2d (REDS 29 Dec, Brutus-5 candidate 1: SEAT-CULL wrapped the main pass in try { ... } finally { seatCullRestore(); } and CABIN-FIRST
// clears its sort with solidSort.cabin(null) after it; the release still follows the pass, the old one-line anchor no longer matched).
// As strict as before: right after the main pass - after its try's closing "} finally { seatCullRestore(); }" when it has one - with
// only CABIN-FIRST's "solidSort.cabin(null);" allowed between, nothing else; two broken copies must fail it.
const mainLine = '    else renderer.render(inGarage && !introAt ? garageScene() : scene, camera);\n';
const mainTry = '      else renderer.render(inGarage && !introAt ? garageScene() : scene, camera);\n';   // (inside SEAT-CULL's try)
const atLine = (src, line, from) => { const k = src.indexOf('\n' + line, from || 0); return k < 0 ? -1 : k + 1; };   // (at a line's start: the 4-space line is a substring of the 6-space one - REDS 29 Dec)
const releaseAfter = src => {
  const iP = atLine(src, mainLine), iT = atLine(src, mainTry);
  if ((iP >= 0) === (iT >= 0)) return { i: -1, ok: false, form: iP >= 0 ? 'both' : 'none' };   // exactly one main pass
  const form = iT >= 0 ? 'try' : 'plain', i = form === 'try' ? iT : iP, rest = src.slice(i + (form === 'try' ? mainTry : mainLine).length);
  const re = form === 'try' ? /^    \} finally \{ seatCullRestore\(\); \}\n(    solidSort\.cabin\(null\);\n)?    matOnceRelease\(\);/
                            : /^(    solidSort\.cabin\(null\);\n)?    matOnceRelease\(\);/;
  return { i, ok: re.test(rest), form };
};
const r2d = releaseAfter(app), iMain = r2d.i;
// the broken copies: the release moved before the try (or before the pass), and a statement slipped in between
const relLine = '    matOnceRelease();   // MATONCE: the scene walks again from the next frame\'s walk\n';
const iRel = iMain >= 0 ? atLine(app, relLine, iMain) : -1, iTry = r2d.form === 'try' ? app.lastIndexOf('    try {\n', iMain) : app.lastIndexOf('\n', iMain - 1) + 1;
const moved = iRel > iMain && iTry > 0 ? app.slice(0, iTry) + relLine + app.slice(iTry, iRel) + app.slice(iRel + relLine.length) : null;
const iAfter = iRel > iMain ? iRel : -1;
const slipped = iAfter > 0 ? app.slice(0, iAfter) + '    seatCullApply(inShed);\n' + app.slice(iAfter) : null;
const mMoved = moved ? releaseAfter(moved).ok : true, mSlipped = slipped ? releaseAfter(slipped).ok : true;
ok(iMain > iMir && r2d.ok && !mMoved && !mSlipped, '2d the release follows the main pass (' + r2d.form + ' form: after its finally, only solidSort.cabin(null) between)', 'broken copies: release moved before the pass ' + (mMoved ? 'NOT caught' : 'caught') + ', a statement slipped between ' + (mSlipped ? 'NOT caught' : 'caught'));
const between = iMain > iWalk ? app.slice(iWalk, iMain).split('\n') : [];
const rets = between.filter(l => /^\s*(if \([^\n]*\) )?return\b/.test(l));
ok(between.length > 0 && rets.length === 0, '2e no return between the walk and the release', rets.length + ' found');
ok(/tLoop0 = perfNow\(\);\n    matOnceRelease\(\);/.test(app), '2f the frame\'s start releases any hold first');
ok(/if \(g\.children\.length && g\.parent !== S\) \{ S\.add\(g\); if \(MAT1\.held === S\) g\.updateMatrixWorld\(true\); \}/.test(app), '2g syncLightLayout walks the stand-ins it adds under a hold');
const iPre = app.indexOf('SHED_SHADOW.pre(renderer, garageScene(), camera, hangar)'), iShedHold = app.indexOf('matOnceHold(garageScene(), false)');
ok(iPre > 0 && iShedHold > iPre && iShedHold < iMain, '2h the shed\'s room is held after SHED_SHADOW.pre walked it, before the main pass');

// ---- 3. the premises ----
const three = fs.readFileSync(path.join(ROOT, 'vendor/three.min.js'), 'utf8');
ok(/\w\.matrixWorldAutoUpdate===!0&&\w\.updateMatrixWorld\(\),\w\.parent===null&&\w\.matrixWorldAutoUpdate===!0&&\w\.updateMatrixWorld\(\)/.test(three), '3a the vendored three\'s render walks the scene only when matrixWorldAutoUpdate is true');
const water = fs.readFileSync(path.join(ROOT, 'src/viewer/water.js'), 'utf8');
ok(/const mw = scene\.matrixWorldAutoUpdate; scene\.matrixWorldAutoUpdate = false;/.test(water) && /scene\.matrixWorldAutoUpdate = mw;/.test(water), '3b the mirror\'s half capture saves and restores the flag (nesting with the hold)');
const shed = fs.readFileSync(path.join(ROOT, 'src/viewer/shed_shadow.js'), 'utf8');
ok(/scene\.updateMatrixWorld\(\);\n    casters\.length = 0;/.test(shed), '3c SHED_SHADOW.pre walks the room at its start (the shed hold\'s premise)');

console.log('GATE MATONCE: ' + (bad ? 'FAIL (' + bad + ')' : 'PASS'));   // the runner reads the GATE line (pl-matonce-5: no prefix = FAIL)
process.exit(bad ? 1 : 0);
