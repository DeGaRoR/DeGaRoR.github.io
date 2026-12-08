// GATE CLOUDGHOST - WS-149 (the user, 1 Dec: "issue at dusk, the outline of the trees seem to lag behind the sky ... the day
// drizzle on the hills also shows the mist lag, with the mountains silhouette lagging ... happens when moving the camera
// quickly"). The clouds' march runs before the scene and reads the PREVIOUS frame's depth; with the forest mist live it
// stops at that depth (no G650 march-through), so a fast turn cut the clouds and the drizzle's haze out in the silhouettes'
// last pose. The depth is now read where the ray was last frame (clouds.js RP_GLSL).
//
// 1. THE SOURCE: the march's depth and the composite's are read through rpDepthUv; the frame's matrix is swapped in BEFORE
//    the march and this frame's kept AFTER it (the composite, drawn later in the scene pass, reads the same); a mirror or a
//    capture reads as before; a paused pass forgets the last frame; ?cldrp=0 / S.depthRP is the A/B.
// 2. THE MEASURE (tools/evidence/ws149_ghost.json, look1_temporal.js --ghost on the box, headed 5120x1440): a FAST turn
//    (>= 3 deg a frame: 90 deg/s at 30 fps) at dusk (a forest's edge) and in drizzle (a ridge), the forest mist live. The LAG
//    = the band beside the silhouettes on the turn less the same measure with no turn (HOLD: what changes on its own in 36
//    frames - the rain falling, the mist drifting); the strip the turn brings in at the screen's edge (no depth a frame
//    before) is left out and recorded apart (stripPx). With the fix the lag is at most 1 px on both; the fix off it was wider
//    (the record shows the defect it cures).
//
// Run: node tools/_cloudghost_check.js   (contract: one final `GATE CLOUDGHOST: PASS|FAIL`)
'use strict';
const fs = require('fs'), path = require('path');
let fails = 0, checks = 0;
const yes = (c, m) => { checks++; if (c) console.log('  ok   ' + m); else { fails++; console.log('  FAIL ' + m); } };
const cj = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'clouds.js'), 'utf8');

console.log('1. the source');
yes(/float rpDepth\(vec3 d, vec3 dv, vec2 uv\) \{\s*if \(uRP\.x < 0\.5\) return texture\(uDepth, uv\)\.r;/.test(cj), 'RP_GLSL: rpDepth, the plain read when off');
yes(/vec2 u = rpUv\(d, 0\.0\); if \(u\.x < 0\.0\) return zSky;/.test(cj), 'a ray off the screen last frame (the strip a turn brings in) is SKY: marched whole, hidden by this frame\'s depth test');
yes(/vec2 u2 = rpUv\(d \* \(dzSky\(z\) \? 1e5 : \(dzW1\(z\) - 1\.0\) \/ max\(1e-4, -dv\.z\)\) \+ uRP\.yzw, 1\.0\);/.test(cj), 'the second read: the point at that depth, moved by the eye');
yes(/float dz = rpDepth\(d, dv, vUv\);/.test(cj), 'the march reads its depth (tScene, the key) through rpDepth');
yes(/float dm = dist\(rpDepth\(normalize\(mat3\(uCamMat\) \* dvP\), dvP, vUv\)\);/.test(cj), 'the composite\'s upsample weighs by the same depth');
yes((cj.match(/\$\{RP_GLSL\}/g) || []).length === 2, 'RP_GLSL in the march and the composite');
yes(/uni\.uRP = uRP; uni\.uPrevD = uPrevD;/.test(cj) && /uCamMat: U\.uCamMat, uRP: uRP, uPrevD: uPrevD \}/.test(cj), 'the march and the composite share the uniforms');
const dr = cj.slice(cj.indexOf('function draw('));
const iCopy = dr.indexOf('uPrevD.value.copy(_rpM)'), iKeep = dr.indexOf('_rpM.premultiply(camera.projectionMatrix)'), iMarch = dr.indexOf('quad.material = marchMat');
yes(iCopy > 0 && iKeep > iCopy && iMarch > iKeep, 'draw(): last frame\'s matrix swapped in, then this frame\'s kept, before the march');
yes(/\} else uRP\.value\.x = 0;/.test(dr), 'a mirror or a capture (not the main eye) reads the plain way');
yes(/if \(main\) rpN = 0; if \(main\) hN = 0; return;/.test(dr), 'a paused pass forgets the last frame');
yes(/rpOk = !!S\.depthRP && rpN > 0 && rpW === target\.width && rpH === target\.height/.test(dr), 'only the same target size reprojects');
yes(/get\('cldrp'\) === '0'\) S\.depthRP = 0/.test(cj), '?cldrp=0: as it was');

console.log('2. the measure (the box)');
const RF = path.join(__dirname, 'evidence', 'ws149_ghost.json');
let R = null; try { R = JSON.parse(fs.readFileSync(RF, 'utf8')); } catch (e) {}
yes(!!R, 'the record ' + path.relative(path.join(__dirname, '..'), RF));
if (R) {
  for (const cs of ['dusk', 'drizzle']) {
    const C = R.cases && R.cases[cs];
    yes(!!C, cs + ': measured');
    if (!C) continue;
    yes(C.mistLive === 1, cs + ': the forest mist was live (the case the march stops in)');
    yes(C.fastDeg >= 3, cs + ': a fast turn (' + C.fastDeg + ' deg a frame)');
    yes(C.fix != null && C.fix <= 1, cs + ': with the fix the lag beside the silhouettes is ' + C.fix + ' px (<= 1; turn ' + C.fixTurn + ' - hold ' + C.fixHold + ')');
    yes(C.asis != null && C.asis > C.fix, cs + ': the fix off it was ' + C.asis + ' px (turn ' + C.asisTurn + ' - hold ' + C.asisHold + '; the defect the record cures)');
  }
}
// (REDS 8 Dec: the count on its own line - run_gates reads `^GATE CLOUDGHOST: PASS$` whole, and the count after it
// scored every run FAIL since the gate was born)
console.log((checks - fails) + '/' + checks + ' checks hold');
console.log('GATE CLOUDGHOST: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);
