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
const dr = cj.slice(cj.indexOf('function draw(r, camera, target, main)'));
const iCopy = dr.indexOf('uPrevD.value.copy(_rpM)'), iKeep = dr.indexOf('_rpM.premultiply(camera.projectionMatrix)'), iMarch = dr.indexOf('quad.material = marchMat');
yes(iCopy > 0 && iKeep > iCopy && iMarch > iKeep, 'draw(): last frame\'s matrix swapped in, then this frame\'s kept, before the march');
yes(/\} else uRP\.value\.x = 0;/.test(dr), 'a mirror or a capture (not the main eye) reads the plain way');
yes(/if \(main\) rpN = 0; if \(main\) hN = 0; return;/.test(dr), 'a paused pass forgets the last frame');
yes(/rpOk = !!S\.depthRP && rpN > 0 && rpW === target\.width && rpH === target\.height/.test(dr), 'only the same target size reprojects');
yes(/get\('cldrp'\) === '0'\) S\.depthRP = 0/.test(cj), '?cldrp=0: as it was');
// WS-304 (the user 12 Dec, D:/Dev/flydiy-notes/evidence/mist-edges-2026-12-12: a dashed outline of a peak hidden in the clouds, and a
// thin line inset from the screen's edge on a fast turn): the composite took its COLOUR from the texels whose key agrees with the
// pixel's depth and its DEPTH from the nearest texel - the two disagreed at every half-res edge
const cf = cj.slice(cj.indexOf('const COMP_FRAG'), cj.indexOf('// THE SHADOW BAKE'));
yes(/if \(w > wTop\) \{ wTop = w; kTop = dk \* 0\.001; \}/.test(cf) && /if \(wsum > 1e-4 && uDepthK > 0\.0 && uKSel > 0\.5\) kSel = kTop;/.test(cf), 'WS-304: the upsample keeps the key of the texel its colour leans on most (the plain bilinear fallback keeps the nearest)');
yes(/float w = max\(0\.0, kSel \* 1000\.0 \* \(-dv\.z\)\);[^}]*gl_FragDepth = wDz\(w\);/.test(cf) && cf.indexOf('gl_FragDepth') > cf.indexOf('kSel = kTop'), 'WS-304: the composite\'s depth is written from that key, after the upsample chose it');
yes(/get\('cldsel'\) === '0'\) S\.depthSel = 0/.test(cj) && /U\.uKSel\.value = S\.depthSel;/.test(cj) && /uKSel: U\.uKSel/.test(cj), 'WS-304: ?cldsel=0 (S.depthSel, live) puts the nearest texel\'s depth back - the A/B');
// (19 Dec, the user judged both live: two fixes on top of WS-304's key, each a step of S.depthSel - 1 WS-304 alone, 2 + FOG-DISC, 3 + FOG-RIM, the default)
yes(/if \(uKSel > 1\.5\) w = max\(0\.0, w - length\(uRP\.yzw\) \* uRP\.x - 0\.002 \* w\);\s*gl_FragDepth = wDz\(w\);/.test(cf), 'FOG-DISC: the mist comes forward by the eye\'s move of the frame and the key\'s own step, last thing before the depth is written (the circle in the middle of the fog)');
yes(/ka\[kn\] = vec2\(dk \* 0\.001, s\.a\); kn\+\+;/.test(cf) && /if \(uKSel > 2\.5\) for \(int i = 0; i < 9; i\+\+\) if \(ka\[i\]\.y >= 0\.75 \* c\.a\) kSel = min\(kSel, ka\[i\]\.x\);/.test(cf), 'FOG-RIM: the key is the nearest neighbour\'s that stands as deep in the mist as the pixel does (the dark rims of far trees)');
yes(/S\.depthSel = 3;/.test(cj), 'the default wears all three');

// 2. THE MEASURE - RETIRED 8 Dec 2026 (REDS, reds-16; the user 8 Dec 18:40 "retire the stale pins", A0: rows, not files): the stored box record (tools/evidence/ws149_ghost.json, dusk + drizzle, the
//    lag <= 1 px with the fix) is a machine number from one GPU run; drizzle read 4.894 px since 3 Dec and nobody re-measured it.
//    * Perf Lead (8 Dec 19:00): the source rows of section 1 are the real guard. The rows are in tools/retired/README.md; the
//    record stays where it is, so they can come back with a fresh box measure.
console.log('2. the measure (the box): retired 8 Dec (the stored GPU record; tools/retired/README.md)');
// (REDS 8 Dec: the verdict line is bare - run_gates reads it whole, so 'PASS (12/12)' scored FAIL since the gate was born, fee037db5)
console.log((checks - fails) + '/' + checks + ' checks');
console.log('GATE CLOUDGHOST: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);
