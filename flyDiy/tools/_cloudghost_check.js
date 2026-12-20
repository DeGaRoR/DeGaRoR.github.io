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
yes(/vec2 u2 = rpUv\(d \* \(dzSky\(z\) \? 1e5 : \(rpW1\(z, d, dv\) - 1\.0\) \/ max\(1e-4, -dv\.z\)\) \+ uRP\.yzw, 1\.0\);/.test(cj), 'the second read: the point at that depth, moved by the eye');
yes(/float dz = rpDepth\(d, dv, vUv\);/.test(cj), 'the march reads its depth (tScene, the key) through rpDepth');
yes(/vec3 dW = normalize\(mat3\(uCamMat\) \* dvP\); float dm = rpW1\(rpDepth\(dW, dvP, vUv\), dW, dvP\);/.test(cj), 'the composite\'s upsample weighs by the same depth');
// FOG-DISC, FOG-UNDER (the user's eye, 19 Dec 2026: the circle, the trees' outlines, the strip of a fast turn): the two rows above say rpW1 now, the same reads with the distance brought to this frame's axis
yes(/float a = \(uPrevD \* vec4\(d, 0\.0\)\)\.w, b = \(uPrevD \* vec4\(uRP\.yzw, 1\.0\)\)\.w;/.test(cj), 'rpW1: last frame\'s axis distance brought to this frame\'s eye and axis');
yes(/depthFunc: THREE\.GreaterDepth/.test(cj), 'the second quad draws exactly where the depth test refused the first');
// FOG-OVER, FOG-IN (the user's eye, 19 and 20 Dec 2026: the light line over the treetops at dawn; the rims of the trees from inside a cloud)
yes(/overMesh\.name = 'cloudOver'; compMesh\.add\(overMesh\)/.test(cj) && /overMesh\.visible = S\.depthSel > 3\.5/.test(cj) && /S\.depthSel = 4;/.test(cj), 'the third quad (the sky\'s cloud beside a crown) stands, and is on by default');
yes(/gl_Position = vec4\(position\.xy, uDZ\.x > 0\.5 \? 1e-7 : 0\.99998, 1\.0\)/.test(cj) && /vertexShader: OVER_VERT, fragmentShader: COMP_FRAG\('OVER'\), depthTest: true/.test(cj), 'it stands just short of the far plane and is depth-tested: the sky\'s samples alone');
yes(/float W = dzW1\(uDZ\.x > 0\.5 \? 0\.0 : 1\.0\);\s*c = best >= 0\.0 \? u4 : kSel < 0\.0009 \* W \? c :/.test(cj) && /float kSky = 0\.0009 \* dzW1\(/.test(cj), 'the second and the third quad agree on where the sky starts (0.9 of the far plane: a hillside is never taken for it)');
yes(/clamp\(dm \/ W, 0\.0, 1\.0\)\)\) \/ max\(c\.a, 1e-3\)\); \}/.test(cj), 'a rim against the sky with no nearer neighbour gets the sky\'s mist by its own distance, never bare');
yes(/if \(k\.x > 2\.0 \* kc \|\| k\.x < 0\.5 \* kc\) continue;/.test(cj), 'the history\'s bounds come from this surface\'s texels alone (the white line at the old screen\'s edge)');
yes((cj.match(/\$\{RP_GLSL\}/g) || []).length === 2, 'RP_GLSL in the march and the composite');
yes(/uni\.uRP = uRP; uni\.uPrevD = uPrevD;/.test(cj) && /uCamMat: U\.uCamMat, uRP: uRP, uPrevD: uPrevD \}/.test(cj), 'the march and the composite share the uniforms');
const dr = cj.slice(cj.indexOf('function draw(r, camera, target, main)'));
const iCopy = dr.indexOf('uPrevD.value.copy(_rpM)'), iKeep = dr.indexOf('_rpM.premultiply(camera.projectionMatrix)'), iMarch = dr.indexOf('quad.material = marchMat');
yes(iCopy > 0 && iKeep > iCopy && iMarch > iKeep, 'draw(): last frame\'s matrix swapped in, then this frame\'s kept, before the march');
yes(/\} else uRP\.value\.x = 0;/.test(dr), 'a mirror or a capture (not the main eye) reads the plain way');
yes(/if \(main\) rpN = 0; if \(main\) hN = 0; return;/.test(dr), 'a paused pass forgets the last frame');
yes(/rpOk = !!S\.depthRP && rpN > 0 && rpW === target\.width && rpH === target\.height/.test(dr), 'only the same target size reprojects');
yes(/get\('cldrp'\) === '0'\) S\.depthRP = 0/.test(cj), '?cldrp=0: as it was');

// 2. THE MEASURE - RETIRED 8 Dec 2026 (REDS, reds-16; the user 8 Dec 18:40 "retire the stale pins", A0: rows, not files): the stored box record (tools/evidence/ws149_ghost.json, dusk + drizzle, the
//    lag <= 1 px with the fix) is a machine number from one GPU run; drizzle read 4.894 px since 3 Dec and nobody re-measured it.
//    * Perf Lead (8 Dec 19:00): the source rows of section 1 are the real guard. The rows are in tools/retired/README.md; the
//    record stays where it is, so they can come back with a fresh box measure.
console.log('2. the measure (the box): retired 8 Dec (the stored GPU record; tools/retired/README.md)');
// (REDS 8 Dec: the verdict line is bare - run_gates reads it whole, so 'PASS (12/12)' scored FAIL since the gate was born, fee037db5)
console.log((checks - fails) + '/' + checks + ' checks');
console.log('GATE CLOUDGHOST: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);
