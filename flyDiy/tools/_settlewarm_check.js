#!/usr/bin/env node
// _settlewarm_check.js - GATE SETTLEWARM (FREEZE A, the settled keys; A0 9 Dec: "a node check that the warm's program
// keys equal the first frame's").
//
// PERF-LEAD's cold first visits (9 Dec, 3080, evidence/big_freezes/2026-12-09/first_visit/fv3_ewcd_warm_1): with
// ?garagewarm=1 the first garage frame still froze 1.6 s, linking five programs in the reflection cube's draw (189-193,
// props / prop library, their OWN materials in the cube's light set). Two faults met there:
//   - THE CUBE'S SWAP MISSED THE CUBE'S LEVELS. The props are THREE.LODs: the renderer picks a level PER CAMERA, inside
//     the render. The cube's plain-material swap walks the visible objects BEFORE the render, so it meets the levels the
//     frame's camera picked; the cube's camera (mid-floor) picks others, and those drew with their own materials, not the
//     plain stand-ins (CUBE_PLAIN, 29 Nov) - programs the cube was never meant to have. (three's compile walks hidden
//     objects too, so a compile under the old swap DID meet those levels - when they were in the scene.)
//   - THE ROOM WAS NOT SETTLED. What lands after the compile step's passes (a prop, the crew, a rebuild) is compiled for
//     the frame and the cube by no one: its first draw links it.
//
// This gate runs THE REAL three.js (vendor/three.min.js, r186) on the fake WebGL2 (tools/_fake_gl.js) with the game's
// src/viewer/shader_warm.js, on a garage in miniature:
//   a room (a shadow-casting sun, four lamps); a subject (the aeroplane) with two lamps of its own, which the cube's dress
//   hides (so the cube is keyed in another light set); a prop as a THREE.LOD whose two levels differ in material and
//   vertex format, the frame's camera near it (level 0), the cube's camera far (level 1); the cube's plain stand-ins
//   (Lambert, as app.js cubePlainOf); and a crew member landing AFTER the first compile (the settle pass's case).
// What it holds:
//   1  THE SETTLED WARM LEAVES THE FIRST FRAME NOTHING TO LINK. The compile step's own passes, the cube's swap through
//      PROG_WARM.walkDrawn, and the settle pass (every LOD level shown) after the late crew: the first frame
//      (the frame's draw, then the cube's six faces) makes no program the warm did not. The warm's keys = the frame's.
//   2  THE CUBE DRAWS THE PLAIN STAND-IN ON THE LEVEL ITS CAMERA PICKS (PROG_WARM.walkDrawn). CONTROL: the old walk
//      (traverseVisible) leaves that level its own Standard material in the cube - the gate sees the fault.
//   3  CONTROL: without the settle pass, the late crew's programs link on the first frame.
//   4  APP.JS IS WIRED SO (source): the flag off by default; cubePlainSwap walks PROG_WARM.walkDrawn under it; the dresses;
//      the compile step's walks; garageSettleWarm after the texture uploads, its passes and its two warm draws.
// What it cannot hold: a driver's draw-time variants (ANGLE's pixel shader at the first draw into a target) - the warm
// draws are there for those, and only a real GPU shows them (PERF-LEAD's A/B).
//
//   node tools/_settlewarm_check.js   -> "GATE SETTLEWARM: PASS|FAIL", exit 1 on FAIL
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const { boot } = require('./_fake_gl.js');
let fails = 0;
const ok = (c, msg, extra) => { console.log((c ? '  ok   ' : '  FAIL ') + msg + (extra !== undefined ? '  (' + extra + ')' : '')); if (!c) fails++; };
const keysOf = R => R.info.programs.map(p => p.cacheKey);
console.log('GATE SETTLEWARM - the garage\'s settled warm leaves its first frame nothing to link');

// ---- the garage in miniature --------------------------------------------------------------------------------------
function garage(mode) {   // mode: { lods: the swap's new walk, settle: the settle pass, crew: false - nobody lands late }
  const B = boot(); B.load(path.join('src', 'viewer', 'shader_warm.js'));
  const { THREE, renderer: R, ctx } = B, W = ctx.PROG_WARM;
  const sc = new THREE.Scene();
  const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.position.set(5, 10, 3); sc.add(sun);
  for (let i = 0; i < 4; i++) { const l = new THREE.PointLight(0xffeedd, 1, 20); l.position.set(i * 3 - 4, 4, 0); sc.add(l); }
  sc.add(new THREE.HemisphereLight(0xffffff, 0x444444, 0.5));
  const tex = new THREE.Texture(); tex.image = { width: 4, height: 4 };
  // the floor: lit, receives
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ map: tex })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; sc.add(floor);
  // the subject: the aeroplane and its own two lamps (the cube hides it: another light set)
  const craft = new THREE.Group(); craft.name = 'craft';
  craft.add(new THREE.Mesh(new THREE.BoxGeometry(4, 1, 1), new THREE.MeshPhysicalMaterial({ clearcoat: 1 })));
  for (let i = 0; i < 2; i++) { const l = new THREE.PointLight(0xffffff, 1, 5); l.position.set(i ? 2 : -2, 0.5, 0); craft.add(l); }
  craft.children[0].castShadow = true; sc.add(craft);
  // THE PROP: a THREE.LOD, two levels unlike in material and vertex format (level 1 carries vertex colours)
  const g0 = new THREE.BoxGeometry(0.5, 0.5, 0.5), g1 = new THREE.BoxGeometry(0.5, 0.5, 0.5);
  g1.setAttribute('color', new THREE.Float32BufferAttribute(new Array(g1.attributes.position.count * 3).fill(0.5), 3));   // (three's realm makes the typed array: the fake GL's checks are per realm)
  const lod = new THREE.LOD(); lod.position.set(0, 0.25, 4);
  const lv0 = new THREE.Mesh(g0, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 })); lv0.castShadow = true;
  const lv1 = new THREE.Mesh(g1, new THREE.MeshStandardMaterial({ vertexColors: true })); lv1.castShadow = true;
  lod.addLevel(lv0, 0); lod.addLevel(lv1, 8); sc.add(lod);
  // the cameras: the frame's near the prop (level 0); the cube's far, mid-floor (level 1)
  const cam = new THREE.PerspectiveCamera(50, 1, 0.1, 200); cam.position.set(0, 1.5, 6.5); cam.lookAt(0, 0.25, 4);
  const cubeRT = new THREE.WebGLCubeRenderTarget(16, { type: THREE.HalfFloatType }), cubeCam = new THREE.CubeCamera(0.1, 200, cubeRT);
  cubeCam.position.set(0, 3.2, -12); sc.add(cubeCam);
  const frameRT = new THREE.WebGLRenderTarget(64, 64, { samples: 4 });
  sc.updateMatrixWorld(true);
  // the frame's own render once (it picks the frame's levels: what the walks met before, as in the page)
  R.setRenderTarget(frameRT); R.render(sc, cam); R.setRenderTarget(null);
  // the cube's plain stand-ins (app.js cubePlainOf / cubePlainSwap) - the walk is the switch under test
  const proxy = new WeakMap();
  const plainOf = m => { if (!m || !(m.isMeshStandardMaterial || m.isMeshPhysicalMaterial)) return m; let p = proxy.get(m);
    if (!p) { p = new THREE.MeshLambertMaterial(); proxy.set(m, p); }
    p.color.copy(m.color); p.map = m.map || null; p.side = m.side; p.vertexColors = m.vertexColors; return p; };
  const walk = f => mode.lods ? W.walkDrawn(sc, f) : sc.traverseVisible(f);
  const swap = () => { const back = []; walk(o => { if (!o.isMesh || !o.material) return; const p = plainOf(o.material); if (p !== o.material) { back.push([o, o.material]); o.material = p; } });
    return () => { for (let i = back.length - 1; i >= 0; i--) back[i][0].material = back[i][1]; }; };
  const cubeDress0 = f => { const was = craft.visible; craft.visible = false; const un = swap(); try { return f(); } finally { un(); craft.visible = was; } };
  // the compile step's passes as app.js runs them: into each target, under its dress, then the shadow pass's depth. The
  // step's own dresses are master's (the cube's, with its swap; the frame's none); the settle pass shows every LOD level
  const passes = (cubeDress, frameDress) => {
    cubeDress(() => { R.setRenderTarget(cubeRT, 0); R.compile(sc, cubeCam.children[0], sc); R.setRenderTarget(null); });
    frameDress(() => { R.setRenderTarget(frameRT); R.compile(sc, cam, sc); R.setRenderTarget(null); });
    for (const D of [cubeDress, frameDress]) D(() => { const { helper } = W.depthVariants(THREE, R, [sc]);
      R.setRenderTarget(new THREE.WebGLRenderTarget(4, 4)); W.fogless(sc, () => R.compile(helper, cam, sc)); R.setRenderTarget(null); });
  };
  passes(cubeDress0, f => f());
  // A CREW MEMBER LANDS after the compile step's passes (the boot waits 8 s at most for props / crew; a rebuild re-keys)
  const crew = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 1), new THREE.MeshStandardMaterial({ color: 0x884422, metalness: 0.2 }));
  crew.position.set(1, 0.8, 3); crew.castShadow = true; if (mode.crew !== false) sc.add(crew); sc.updateMatrixWorld(true);
  if (mode.settle) passes(f => W.lodShown(sc, () => cubeDress0(f)), f => W.lodShown(sc, f));   // garageSettleWarm: the same passes again, after the uploads - only what changed links
  const warmed = new Set(keysOf(R)), links0 = B.links.length;
  // THE FIRST FRAME: the frame's draw (its shadow pass with it), then the reflection cube's six faces under its dress
  // (the page's: subjects hidden, the plain swap) - each camera picks its own LOD level inside its render
  R.setRenderTarget(frameRT); R.render(sc, cam); R.setRenderTarget(null);
  const cubeDrew = new Set(); lv1.onBeforeRender = (r, s, c, g, m) => { cubeDrew.add(m.type); };
  cubeDress0(() => cubeCam.update(R, sc));   // (the bake's own dress: the swap's walk is the mode's, as cubePlainSwap's)
  lv1.onBeforeRender = () => {};
  const late = keysOf(R).filter(k => !warmed.has(k));
  return { late, links: B.links.length - links0, warmed: warmed.size, cubeDrew: [...cubeDrew].join(',') || 'nothing' };
}

{
  const now = garage({ lods: true, settle: true });
  ok(now.late.length === 0 && now.links === 0, '1 the settled warm leaves the first frame (frame + cube) nothing to link: its keys are the frame\'s',
    now.warmed + ' programs warmed' + (now.late.length ? '; late: ' + now.late.map(k => k.slice(0, 48)).join(' | ') : ''));
  ok(now.cubeDrew === 'MeshLambertMaterial', '2 the cube draws the plain stand-in on the LOD level its camera picks', now.cubeDrew);
  const old = garage({ lods: false, settle: true });
  ok(old.cubeDrew === 'MeshStandardMaterial', '2 CONTROL: the old walk (traverseVisible) leaves that level its own material in the cube', old.cubeDrew);
  const noSettle = garage({ lods: true, settle: false });
  const still = garage({ lods: true, settle: false, crew: false });
  ok(still.late.length === 0 && still.links === 0, '3 with nobody late, the compile step alone (its own dresses) covers the levels of both cameras', still.late.length + ' late');
  ok(noSettle.late.length > 0, '3 CONTROL: without the settle pass the late crew links on the first frame', noSettle.late.length + ' programs');
}

// ---- 4. app.js is wired so ----------------------------------------------------------------------------------------
{
  const app = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'app.js'), 'utf8');
  ok(/settleWarm: LABQ\('settlewarm=1'\)/.test(app), '4 the flag is ?settlewarm=1, off by default (LAB.settleWarm)');
  const cps = app.slice(app.indexOf('function cubePlainSwap('), app.indexOf('function cubePlainSwap(') + 900);
  ok(/LAB\.settleWarm && typeof PROG_WARM !== 'undefined' && PROG_WARM\.walkDrawn \? f => PROG_WARM\.walkDrawn\(S, f\)/.test(cps) && /walk\(o => \{ if \(!o\.isMesh/.test(cps),
    '4 the cube\'s plain swap walks every LOD level under the flag (PROG_WARM.walkDrawn)');
  ok(app.includes('frame: f => PROG_WARM.lodShown(hangarScene, f),') && app.includes('cube: f => PROG_WARM.lodShown(hangarScene, () => probeCompileDress(f)),'),
    '4 the dresses: every LOD level shown, the cube\'s dress inside');
  const cs = app.slice(app.indexOf("bootStep('compile', 'compiling the shaders'"), app.indexOf("bootStep('firstFrame'"));
  const pcd = app.slice(app.indexOf('function probeCompileDress('), app.indexOf('function probeCompileDress(') + 900);
  ok(/compileSliced\(hangarScene, ensureEnvRT\(\), null, false, probeCompileDress\)/.test(cs) && /compileDepthVariants\(hangarScene, true, probeCompileDress\)/.test(cs)
    && /unplain = cubePlainSwap\(hangarScene\)/.test(pcd), '4 the compile step\'s cube passes take the swap with probeCompileDress');
  const up = cs.indexOf("uploadSliced(hangarScene, 'compile'"), sw = cs.indexOf('LAB.settleWarm ? garageSettleWarm() : null'), tk = cs.indexOf('tripKeys.shedCompile = gfxKey()');
  ok(up > 0 && sw > up && tk > sw, '4 garageSettleWarm runs after the texture uploads, before the step lands');
  const gs = app.slice(app.indexOf('function garageSettleWarm()'), app.indexOf("bootStep('compile', 'compiling the shaders'"));
  ok(/compileSliced\(hangarScene, ensureEnvRT\(\), null, false, SETTLE_DRESS\.cube\)/.test(gs) && /compileDepthVariants\(hangarScene, true, SETTLE_DRESS\.cube\)/.test(gs)
    && /compileSliced\(hangarScene, tgt, null, false, SETTLE_DRESS\.frame\)/.test(gs) && /compileDepthVariants\(hangarScene, true, SETTLE_DRESS\.frame\)/.test(gs)
    && /warmDrawSliced\(hangarScene, tgt, null, null, SETTLE_DRESS\.frame\)/.test(gs) && /warmDrawSliced\(hangarScene, tgt, null, null, SETTLE_DRESS\.frame, \{ shadow: true \}\)/.test(gs),
    '4 the settle pass: the cube, the frame and both shadow sets compiled again, then the frame\'s and the shadow pass\'s first draws');
  ok(/missed: \(\) => SETTLE\.keys \?/.test(app), '4 FLYDIY_SETTLE_WARM.missed() lists the programs made after the warm (the reveal\'s)');
}

console.log('GATE SETTLEWARM: ' + (fails ? 'FAIL (' + fails + ')' : 'PASS'));
process.exit(fails ? 1 : 0);
