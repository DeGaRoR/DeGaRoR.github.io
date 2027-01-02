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

const dr0 = () => cj.slice(cj.indexOf('function draw(r, camera, target, main, inScene)'));
console.log('1. the source');
// (WS-405, 21 Dec: the plain read is now taken first, z0, and returned when off - the same row in the new words - or when it is the aeroplane, section 3)
yes(/float rpDepth\(vec3 d, vec3 dv, vec2 uv\) \{\s*float z0 = texture\(uDepth, uv\)\.r;\s*if \(uRP\.x < 0\.5 \|\|/.test(cj), 'RP_GLSL: rpDepth, the plain read when off');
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
yes(/float W = dzW1\(uDZ\.x > 0\.5 \? 0\.0 : 1\.0\);[\s\S]{0,700}\n\s*c = best >= 0\.0 \? u4 : kSel < 0\.0009 \* W \? c :/.test(cj) && /float kSky = 0\.0009 \* dzW1\(/.test(cj), 'the second and the third quad agree on where the sky starts (0.9 of the far plane: a hillside is never taken for it)');
// (WS-405 part 2, 21 Dec: the same row in the new words - the share by its own distance stays, now only for the cloud IN FRONT of the pixel, section 4)
yes(/clamp\(dm \/ W, 0\.0, 1\.0\)\)\) \/ max\(c\.a, 1e-3\) \* clamp\(\(dm - 0\.5 \* tk\) \/ max\(0\.5 \* tk, 1\.0\), 0\.0, 1\.0\)\); \}/.test(cj), 'a rim against the sky with no nearer neighbour gets the sky\'s mist by its own distance, never bare');
yes(/if \(k\.x > 2\.0 \* kc \|\| k\.x < 0\.5 \* kc\) continue;/.test(cj), 'the history\'s bounds come from this surface\'s texels alone (the white line at the old screen\'s edge)');
yes((cj.match(/\$\{RP_GLSL\}/g) || []).length === 2, 'RP_GLSL in the march and the composite');
yes(/uni\.uRP = uRP; uni\.uPrevD = uPrevD;/.test(cj) && /uCamMat: U\.uCamMat, uRP: uRP, uPrevD: uPrevD(, uRPNear: uRPNear)? \}/.test(cj), 'the march and the composite share the uniforms');
const dr = cj.slice(cj.indexOf('function draw(r, camera, target, main, inScene)'));   // (LIVE-DEPTH, 2 Jan 2027: draw(), then march2() - the march itself - to the file's end)
const iCopy = dr.indexOf('uPrevD.value.copy(_rpM)'), iKeep = dr.indexOf('_rpM.premultiply(camera.projectionMatrix)'), iMarch = dr.indexOf('quad.material = marchMat');
yes(iCopy > 0 && iKeep > iCopy && iMarch > iKeep, 'draw(): last frame\'s matrix swapped in, then this frame\'s kept, before the march');
yes(/\} else uRP\.value\.x = 0;/.test(dr), 'a mirror or a capture (not the main eye) reads the plain way');
yes(/if \(main\) rpN = 0; if \(main\) hN = 0; return;/.test(dr), 'a paused pass forgets the last frame');
yes(/rpOk = !live && !!S\.depthRP && rpN > 0 && rpW === target\.width && rpH === target\.height/.test(dr), 'only the same target size reprojects');
yes(/get\('cldrp'\) === '0'\) S\.depthRP = 0/.test(cj), '?cldrp=0: as it was');

// 2. THE MEASURE - RETIRED 8 Dec 2026 (REDS, reds-16; the user 8 Dec 18:40 "retire the stale pins", A0: rows, not files): the stored box record (tools/evidence/ws149_ghost.json, dusk + drizzle, the
//    lag <= 1 px with the fix) is a machine number from one GPU run; drizzle read 4.894 px since 3 Dec and nobody re-measured it.
//    * Perf Lead (8 Dec 19:00): the source rows of section 1 are the real guard. The rows are in tools/retired/README.md; the
//    record stays where it is, so they can come back with a fresh box measure.
console.log('2. the measure (the box): retired 8 Dec (the stored GPU record; tools/retired/README.md)');
// (REDS 8 Dec: the verdict line is bare - run_gates reads it whole, so 'PASS (12/12)' scored FAIL since the gate was born, fee037db5)
// 3. WS-405 (the user, 21 Dec 02:05: "the clouds render on top" - cloud laid over the wing, the booms and the gear of their twin-boom aeroplane
//    in the chase view, climbing out of HOME). The move of section 1 takes the world as standing still; the aeroplane rides with the eye, so
//    its moved read landed on the sky beside it, the march saw the cloud behind it and FOG-UNDER (depth GREATER) laid that cloud over it.
//    A depth nearer than S.rpNear on the pixel's own spot is read plainly. THE MODEL below is rpDepth / rpUv / rpW1 in numbers (log depth),
//    one chase frame at 144 km/h (30 fps, the eye moving half across its view), the aeroplane's thin parts (booms, wing, legs) 8-14 m away.
console.log('3. WS-405: a near aeroplane in front of a cloud keeps its own depth');
yes(/uniform float uRPNear;/.test(cj) && /if \(uRP\.x < 0\.5 \|\| \(!dzSky\(z0\) && dzW1\(z0\) - 1\.0 < uRPNear\)\) return z0;/.test(cj), 'rpDepth: a surface nearer than uRPNear on its own spot is read plainly (march and composite: one function)');
yes(/uni\.uRPNear = uRPNear;/.test(cj) && /uPrevD: uPrevD, uRPNear: uRPNear \}/.test(cj), 'the march and the three composites share uRPNear');
const mRN = cj.match(/const RP_NEAR_DEF = (\d+);/), RN = mRN ? +mRN[1] : 0;
yes(/S\.rpNear = -1; S\.rpNearAuto = 0;/.test(cj) && /const rpNearOf = \(\) => \(S\.rpNear < 0 \? \(S\.rpNearAuto > 0 \? S\.rpNearAuto : RP_NEAR_DEF\) : Math\.max\(0, \+S\.rpNear \|\| 0\)\);/.test(cj) && /uRPNear\.value = rpNearOf\(\);/.test(dr0()), 'the limit follows the aeroplane by default (S.rpNearAuto, set by the game each frame), read at every draw');
yes(RN >= 1.4 * 29 + 15 && /get\('cldnear'\)/.test(cj), 'until the game has said: ' + RN + ' m, a DC-3 in the chase (viewDist 1.4 x 29 m + its far wingtip); ?cldnear=0 is the A/B, ?cldnear=N a fixed N');
// the game's side (app.js): every frame in the world, the eye's distance to the aeroplane's CG + half its span (12 m at least) + 10 m
const aj = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'app.js'), 'utf8');
const mA = aj.match(/CLOUDS\.S\.rpNearAuto = Math\.hypot\(camera\.position\.x - cN\[0\], camera\.position\.y - cN\[1\], camera\.position\.z - cN\[2\]\) \+ ([\d.]+) \* Math\.max\((\d+), spN\) \+ (\d+);/);
yes(!!mA && /if \(typeof CLOUDS !== 'undefined' && CLOUDS\.S && sim && sim\.cgPos && !inGarage\) \{/.test(aj), 'app.js sets S.rpNearAuto every world frame: the eye to the CG + half the span + a margin');
const autoNear = (dEye, span) => mA ? dEye + +mA[1] * Math.max(+mA[2], span) + +mA[3] : 0;
{
  const FAR = 30000, LF = Math.log2(FAR + 1), dz = w => Math.log2(1 + w) / LF, w1 = z => Math.pow(2, z * LF), sky = z => z >= 0.99999;
  const F = 1 / Math.tan(23 * Math.PI / 180);   // the 46 deg lens; the eye looks down -z, no turn in this frame (the move alone)
  const uvOf = p => (p[2] >= -1e-6 ? null : [p[0] * F / -p[2] * 0.5 + 0.5, p[1] * F / -p[2] * 0.5 + 0.5]);
  const inside = u => u && u[0] >= 0 && u[0] <= 1 && u[1] >= 0 && u[1] <= 1;
  // the aeroplane, in the eye's frame (it rides with it): thin boxes at their view distance
  let parts = [{ x0: -3.2, x1: 3.6, y0: -0.12, y1: 0.12, w: 10 }, { x0: -1.6, x1: -1.2, y0: -0.25, y1: 0.25, w: 12 }, { x0: 1.4, x1: 1.8, y0: -0.25, y1: 0.25, w: 12 },
                 { x0: -0.5, x1: -0.4, y0: -1.6, y1: -0.2, w: 8 }, { x0: 0.6, x1: 0.7, y0: -1.6, y1: -0.2, w: 8 }];
  const boxUv = b => [b.x0 * F / b.w * 0.5 + 0.5, b.x1 * F / b.w * 0.5 + 0.5, b.y0 * F / b.w * 0.5 + 0.5, b.y1 * F / b.w * 0.5 + 0.5];
  // last frame's depth: the same aeroplane on the same pixels; a crown 400 m off at the right edge of the view; the rest is sky (behind it, the cloud)
  const crown = { u0: 0.9, u1: 1, v0: 0, v1: 0.6, w: 400 };
  const prevZ = u => { for (const b of parts) { const q = boxUv(b); if (u[0] >= q[0] && u[0] <= q[1] && u[1] >= q[2] && u[1] <= q[3]) return dz(b.w); }
    if (u[0] >= crown.u0 && u[0] <= crown.u1 && u[1] >= crown.v0 && u[1] <= crown.v1) return dz(crown.w); return 1; };
  const mv = [0.94, 0, -0.94];   // this eye less last frame's: 1.33 m at 45 deg across the view
  // the eye's turn since last frame (TH rad of yaw): uPrevD = the projection x last frame's rotation; a point in this eye's axes seen in that one's
  let TH = 0; const toPrev = p => [Math.cos(TH) * p[0] - Math.sin(TH) * p[2], p[1], Math.sin(TH) * p[0] + Math.cos(TH) * p[2]], uvPrev = p => uvOf(toPrev(p));
  const rpDepth = (d, uv, near) => {                     // clouds.js rpDepth / rpUv / rpW1
    const z0 = prevZ(uv); if (!sky(z0) && w1(z0) - 1 < near) return z0;
    const u = uvPrev(d); if (!inside(u)) return 1;
    const z = prevZ(u); const a = -toPrev(d)[2], b = -toPrev(mv)[2];      // rpW1: last frame's axis distance brought to this eye
    const t = sky(z) ? 1e5 : Math.max(0, (w1(z) - 1 - b) / a);
    const u2 = uvPrev([d[0] * t + mv[0], d[1] * t + mv[1], d[2] * t + mv[2]]);
    return inside(u2) ? prevZ(u2) : z;
  };
  const run = (near, N) => { N = N || 160; let n = 0, skyN = 0, cN = 0, cMoved = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const uv = [(i + 0.5) / N, (j + 0.5) / N], x = (uv[0] - 0.5) * 2 / F, y = (uv[1] - 0.5) * 2 / F, L = Math.hypot(x, y, 1), d = [x / L, y / L, -1 / L];
      const z0 = prevZ(uv);
      if (!sky(z0) && w1(z0) - 1 < 300) { n++; if (sky(rpDepth(d, uv, near))) skyN++; }
      else if (!sky(z0)) { cN++; const t = (w1(z0) - 1 - (-mv[2])) / -d[2]; const u2 = uvOf([d[0] * t + mv[0], d[1] * t + mv[1], d[2] * t + mv[2]]); if (inside(u2) && rpDepth(d, uv, near) === prevZ(u2)) cMoved++; } }
    return { n, skyN, cN, cMoved }; };
  const AUTO = autoNear(Math.hypot(0, 0, 10), 10.5);   // the chase: the eye 10 m from a 10.5 m span
  const old = run(0), now = run(AUTO);
  yes(old.n > 50 && old.skyN >= 0.2 * old.n, 'the defect, modelled: read by the move alone, ' + old.skyN + ' of the aeroplane\'s ' + old.n + ' pixels see the SKY (the cloud behind laid over them)');
  yes(now.n === old.n && now.skyN === 0, 'with the limit the game sets (' + AUTO.toFixed(1) + ' m): ' + now.skyN + ' of ' + now.n + ' see the sky - the aeroplane hides the cloud behind it');
  yes(now.cN > 50 && now.cMoved === now.cN, 'the crown 400 m off still reads where its ray was (WS-149 kept): ' + now.cMoved + ' of ' + now.cN + ' pixels');
  // A0 21 Dec: A DC-3 ZOOMED OUT TO 120 m (span 29 m, the far wingtip 134 m off): the fixed 80 m would miss it, the game's limit covers it
  parts = [{ x0: -14.5, x1: 14.5, y0: -0.4, y1: 0.4, w: 120 }, { x0: -1.3, x1: 1.3, y0: -1.3, y1: 1.3, w: 118 }, { x0: 9, x1: 14.5, y0: -0.4, y1: 0.4, w: 134 }];
  const A2 = autoNear(120, 29), dOld = run(0, 640), dFix = run(RN, 640), dNow = run(A2, 640);
  yes(dOld.n > 200 && dOld.skyN >= 0.03 * dOld.n && dFix.skyN === dOld.skyN, 'a DC-3 at 120 m, modelled: the move alone ' + dOld.skyN + ' of ' + dOld.n + ' pixels see the sky; a fixed ' + RN + ' m limit ' + dFix.skyN);
  yes(dNow.n === dOld.n && dNow.skyN === 0, 'with the limit the game sets (' + A2.toFixed(1) + ' m): ' + dNow.skyN + ' of ' + dNow.n);
  // THE COCKPIT: the eye at the CG; the frame, the dash and the wing roots ride with it - and with its turn (here 1.5 deg a frame, 45 deg/s at 30 fps)
  const A3 = autoNear(0, 10.5); TH = 1.5 * Math.PI / 180;
  parts = [{ x0: -0.9, x1: -0.8, y0: -0.5, y1: 0.6, w: 1.2 }, { x0: -0.6, x1: 0.6, y0: -0.6, y1: -0.35, w: 0.9 }, { x0: 0.8, x1: 5.2, y0: 0.45, y1: 0.6, w: 1.4 }];
  const cOld = run(0), cNow = run(A3);
  yes(cOld.skyN > 0 && cNow.n === cOld.n && cNow.skyN === 0, 'the cockpit view (limit ' + A3.toFixed(1) + ' m): ' + cOld.skyN + ' of ' + cOld.n + ' pixels saw the sky by the move alone, ' + cNow.skyN + ' now');
}
// 4. WS-405 PART 2 (the user, 21 Dec: "same for the mountains" - a pale band on far ridges, cut along a fixed line). FOG-UNDER's
//    sky fallback (a pixel whose key saw the far plane W) painted the sky texel's colour x max(the forest mist share, the share
//    of the whole column the pixel's distance earns: (1 - (1 - a)^(dm/W)) / a). A ridge 25-40 km off under an 82 km far plane
//    earned 30-50 % of a column that lies BEYOND the ridge, so the ridge turned pale where the key turns from ridge to sky
//    (a fixed angle, ~0.5 deg up from 333 m) and kept its own colour below: the line. Measured in the game (diag 21 Dec 14:22,
//    the fallbacks painted in colour, live shader swaps): every pixel of the band was that fallback; the forest mist share
//    alone left the ridges one colour, but dropped what the share was for on 19 Dec (a rim far off in a shower, "never bare",
//    section 2). Now the share counts only the cloud IN FRONT of the pixel: none nearer than half the sky texel's cloud's mean
//    distance (key.g, the march's gTm), all from that distance on. What FOG-UNDER was added for on 19 Dec stays.
console.log('4. WS-405 part 2: a far ridge across the key\'s ridge-to-sky switch has no step');
{ const i = cj.indexOf('#ifdef UNDER'), j = cj.indexOf('#endif', i), U = i >= 0 && j > i ? cj.slice(i, j) : '';
  yes(/float tk = texture2D\(uKeyTex, vUv\)\.g \* 1000\.0;/.test(U) && /outK = vec4\(\(thru \? [^,]+ : w1\) \* 0\.001, gTm \* 0\.001,/.test(cj), 'the sky fallback reads the cloud\'s mean distance (key.g = gTm, the march\'s own)');
  yes(/\/ max\(c\.a, 1e-3\) \* clamp\(\(dm - 0\.5 \* tk\) \/ max\(0\.5 \* tk, 1\.0\), 0\.0, 1\.0\)\)/.test(U), 'the distance share counts only the cloud in front: none nearer than half its mean distance, all from it on');
  yes(/if \(uKSel > 2\.5 && rd > 0\.5\) w \*= 0\.05;/.test(cj) && /if \(uKSel > 2\.5 && rTop > 0\.5\) c = sTop;/.test(cj), '19 Dec kept: a texel that saw another surface does not blend in (the white line along the strip)');
  yes(/if \(k < lim && k > own\) \{ best = k; u4 = texture2D\(uCloudTex, uv\);/.test(U) && /depthFunc: THREE\.GreaterDepth/.test(cj), '19 Dec kept: the strip a turn brings in takes the nearer neighbour\'s mist (the GreaterDepth quad)');
  // THE MODEL: the user's view - eye 333 m, deck base 1200 m, far plane 82.4 km, the sky column's alpha 0.6, the forest mist's share 0.1,
  // ridges 25-40 km at 0.3-0.7 deg. Below the switch the ridge's own march: no deck in front of it, the forest mist alone. Above it the
  // sky texel at the same elevation: its cloud starts where its ray meets the base, so its mean distance tk is at least that far.
  const h = 333, B = 1200, W = 82408, a = 0.6, mist = 0.1;
  const share = dm => (1 - Math.pow(1 - a, Math.min(1, dm / W))) / a, ramp = (dm, tk) => Math.min(1, Math.max(0, (dm - 0.5 * tk) / Math.max(0.5 * tk, 1)));
  let worstOld = 0, worstNow = 0;
  for (let dm = 25000; dm <= 40000; dm += 2500) for (let e = 0.3; e <= 0.71; e += 0.1) {
    const tn = Math.tan(e * Math.PI / 180); if (h + dm * tn >= B) continue;
    const own = a * mist, tk = (B - h) / tn;
    worstOld = Math.max(worstOld, Math.abs(a * Math.max(mist, share(dm)) - own)); worstNow = Math.max(worstNow, Math.abs(a * Math.max(mist, share(dm) * ramp(dm, tk)) - own)); }
  yes(worstOld >= 0.1, 'the defect, modelled: the old fallback laid ' + worstOld.toFixed(2) + ' more cloud alpha on the ridge above the switch than below');
  yes(worstNow < 0.005, 'now: the step across the switch is ' + worstNow.toFixed(3) + ' (the forest mist on both sides: the deck lies beyond the ridge)');
  // ... and what the share was there for stays: a ridge 3 km off in a shower whose cloud is 1 km off keeps the whole share by its distance
  const dm2 = 3000, tk2 = 1000; yes(ramp(dm2, tk2) === 1 && share(dm2) * ramp(dm2, tk2) === share(dm2), 'a cloud IN FRONT (mean 1 km, the ridge 3 km): the whole share by the ridge\'s distance, as on 19 Dec');
}
console.log('5. LIVE-DEPTH (WS-955): the player\'s view marches from inside the scene pass, on this picture\'s own depth');
{
  const ap = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'app.js'), 'utf8'), D = dr0(), lm = cj.slice(cj.indexOf('function liveMarch('), cj.indexOf('function draw(r, camera, target, main, inScene)'));
  yes((ap.match(/if \(drawnScene === scene\) CLOUDS\.draw\(r, cam, rt, true, true\);/g) || []).length === 2 && !/CLOUDS\.draw\(r, cam, rt, true\);/.test(ap), 'the game\'s own scene asks for it (both hooks of app.js)');
  yes(/S\.liveDepth = 1;/.test(cj) && /get\('cldlive'\) === '0'\) S\.liveDepth = 0/.test(cj), 'on by default, ?cldlive=0 is the march before the scene');
  yes(/compMesh\.onBeforeRender = \(rr, sc, cam\) => liveMarch\(rr, cam\);/.test(cj) && /compMesh\.renderOrder = 1e6;/.test(cj), 'the march runs at the composite quad\'s turn, the last object of the pass');
  yes(lm.indexOf('resolveDepthNow(r, p.target)') > 0 && lm.indexOf('resolveDepthNow(r, p.target)') < lm.indexOf('march2(r, p.camera, p.target, true, ok)'), 'the depth is resolved before the march');
  yes(/gl\.DEPTH_BUFFER_BIT, gl\.NEAREST/.test(cj) && /rpOk = !live && /.test(D), 'this picture\'s depth, so nothing is moved (the reprojection off)');
  yes(/bakeShadow\(r\);\s*if \(main && inScene && S\.liveDepth && compMesh\)/.test(D), 'the cloud shadow is baked before the scene that reads it');
  yes(/if \(!thru && tScene < uThruN\) for \(int i = 0; i < 24; i\+\+\)/.test(cj) && /bool craft = uThruN > 0\.0 && dm - 1\.0 < uThruN;/.test(cj) && /uThruN\.value = main && live && S\.craftThru && S\.depthSel > 2\.5 && U\.uUp\.value > 0\.5 \? rpNearOf\(\) : 0;/.test(D), 'CRAFT-THRU: the march goes on behind the aeroplane, only where FOG-UNDER lays the fog before it');
  yes(/own = 0\.0005 \* dm;/.test(cj) && (cj.match(/k > own/g) || []).length === 3 && /lim = min\(0\.9 \* kSel, 0\.002 \* dm\)/.test(cj), 'a neighbour\'s mist is borrowed only from something about as far (half to twice)');
  yes(/target\.__cldResolved = false; target\.resolveDepthBuffer = true;/.test(D), 'the pass\'s own depth resolve comes back with the next picture');
}
console.log((checks - fails) + '/' + checks + ' checks');
console.log('GATE CLOUDGHOST: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);
