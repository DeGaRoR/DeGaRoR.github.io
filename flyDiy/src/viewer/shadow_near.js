// ============================================================
// THE CRAFT'S OWN SHADOW MAP (A6, 2026-09-20 - the playtest: "the shadows
// refresh every so many metres" on the aeroplane and the ground under it).
//
// The world's sun has ONE 1024^2 map whose half-width grows with height
// (render_world.js worldUpdate: 105..540 m -> 0.2..1 m texels, PCF hard,
// texel-snapped). A wing's shadow on the fuselage lives on a handful of
// those texels and re-quantises a whole texel at a time as the aeroplane
// moves - that step is the "refresh". The far map cannot be finer (it has to
// reach the ground shadow at 500 m AGL); the craft needs its own.
//
// A SECOND DirectionalLight, BLACK (it lights nothing), casts a 2048^2 map
// over a 60 m box round the CG (3 cm a texel), its camera on its own LAYER
// (NEAR_LAYER) so only what is tagged casts into it: the craft (app.js tags
// the craft group when the model joins it) and the field's near casters
// (the premises, the pier, the props - the far map keeps the trees). The
// shader rule, one patch of lights_fragment_begin for the sun (light 0):
//   a craft material (CRAFT_NEAR_ONLY, set on the craft's own materials):
//     the near map alone - never the far map's 0.5 m stepping on its skin;
//   everything else: inside the near box  min(near, far)  (the crisp craft
//     shadow on the apron AND the trees' from the far map), outside  far.
// The near light's own loop iteration is skipped (a black light adds a BRDF
// evaluation for nothing). uNearP.x says the near map is live (the shed's
// scene has no near light; the rule must not misread its lights).
//
// THE CRAFT AND THE FAR MAP: the far map's camera sees FAR_LAYER (2), which
// render_world puts on every caster but the craft (G601: as objects join the
// scene). The craft is never on FAR_LAYER while the near map is live (G650:
// the near box's depth follows the sun down to the craft's ground shadow at
// any height - see follow()); the far map's coarse, every-other-frame copy
// was the trailing ghost. With the near map off the craft casts into the far
// map, as it did before A6. Layer 0 is never touched: the main camera, the cockpit's pick and
// the flare's occlusion rays all live there (the first cut moved the craft
// off layer 0 and the flare shone through the roof - a Raycaster tests layer
// 0 by default). The instanced trees stay out of the near map: a stand of
// 20 k-triangle trees is no 2048^2 pass.
//
// G1005 THE CRAFT'S OWN CASCADE (A6-SHADOW, 2026-09-27; the user, a Cub parked on the pavement: "the current aircraft
// shadow is too low resolution. The pixelating of the straight wingspan is also moving with frames, this is so blurred
// that the tailwheel seems to have no shadow"). The 60 m box above is sized for the near casters (a hangar over a parked
// aeroplane), not for the aeroplane: 5.9 cm a texel at 1024, a ~3-texel penumbra, and a 10 cm tailwheel was a smudge.
// The near light's map is now an ATLAS of two viewports (three's multi-viewport shadow path - the one a point light
// uses - on a DirectionalLight: _frameExtents 2 x 1, getCamera(i) / getFrustum(i) per viewport), no new sampler (the
// island ground programs stand at 15 of 16):
//   viewport 1 (right): the 60 m box as before, the NEAR casters only (NEAR_LAYER) - the craft is no longer drawn into it;
//   viewport 0 (left): THE CRAFT'S CASCADE, fitted to the craft's bounding sphere round the CG (a Cub: ~8 m a side, 1.6 cm a
//     texel at 1024), the craft (CRAFT_LAYER) and the near casters inside it. The craft and every ground point its
//     shadow falls on lie on the same light rays, so the tight box holds the whole shadow at any sun and any height
//     (the depth reaches down to the ground as G650's does); it grows with the slant so the sun's penumbra never needs
//     more than radiusMax texels (at a few hundred metres AGL it is the 60 m box again).
// The lookup: a receiver inside the craft's box reads the craft's cascade (its coordinate from uNearM1 and the world
// position, with its own bias, radius and normal offset in uNearP.yzw - world units scaled by that cascade's texel),
// else the 60 m box through three's own varying. One getShadow either way.
// THE COST (measured: the second viewport cost +1.3 ms of render CPU at the taxi - three's shadow pass walks the WHOLE
// scene graph for every viewport, 67 000 objects at Jolene's stand): the craft's cascade is drawn FIRST, and while it
// draws, every top-level child of the scene but the craft's is hidden (getCamera(0) hides, getCamera(1) - the next
// viewport, three's own loop - restores; follow() restores too, should a pass ever throw). Unless a near caster stands
// in the craft's box (a hangar over a parked aeroplane: nearTag's spheres against the cascade's WINDOW) - then the
// cascade walks everything, as the 60 m box does.
// THE WINDOW: the cascade's frustum runs 60 m up-sun and down to the ground shadow at any height plus G650's relief -
// 330 m deep at the taxi, and a near caster stood somewhere in it on every frame (the walk was never pruned: 0 of 2 498
// frames). A receiver reads the cascade only between the light and just past the craft's own ground shadow (the
// craft's sphere + a relief of 10 m + half the height, along the sun: uNearQ, in the cascade's depth), deeper ones the
// 60 m box - so only the casters in that window can matter to the cascade, and only they stop the pruning.
//
// G1125 THE 60 m BOX DRAWS ITS NEAR CASTERS ONLY (NEAR-LAYER, 2026-09-30). Three r186's shadow walk tests an object's
// layers against the MAIN camera, not the shadow camera (G1080.2), so NEAR_LAYER / CRAFT_LAYER on this light's cameras
// filter nothing: viewport 1 drew whatever the main walk reaches (the craft, the instanced trees and props, the strip
// stones, every crumb) - only the cascade's prune (viewport 0) ever filtered. Now viewport 1 is pruned the same way:
// getCamera(1) keeps the ancestor chains of nearTag's casters (setNear - exactly the objects it put on NEAR_LAYER) and
// hides every other child along them (the craft's group is kept whole - pruneBox says why); the renderer's shadow pass
// is wrapped (hook(), app.js) so what a pass hid is shown again the moment it ends, before anything else renders or walks
// the scene. The layers stay: they are the scheme's record, and what a raycaster or a census reads.
//
// G1359 THE BANDS ON THE WING IN FLIGHT (LIGHT-SMOOTH, 2026-10-04; the user, watching a golden-hour run: "a lot of banded
// shadows"). Diagonal light / dark stripes across the lit top of the wing and the tail - SELF-SHADOW ACNE of this cascade:
// in the same paused frame they go with the craft's receiveShadow off and stay with the bake's normal map off. On the
// stand the cascade is 1.6 cm a texel and clean; aloft it grows to its 30 m cap (5.9 cm at 1024) and a skin the sun
// grazes (a wing at a 7.5 deg sun: N.L 0.13) reads its own depth (0.5 radius + 1) texels x tan aside - G650's 0.85-texel
// bias and 0.9-texel normal offset were a seventh of that. Measured live on that frame: the bias x2-x10 fades them,
// the normal offset at 3 texels clears them best. Now, for the CRAFT'S OWN MATERIALS only (CRAFT_NEAR_ONLY - the ground
// never casts, so it cannot self-shadow, and a grazing bias there would only lift the tyres' shadows off their contacts):
// the bias x (1 + uNearQ.z tan) (tan of the receiver's angle to the sun, capped at 8) and the normal offset x (1 +
// uNearQ.w (1 - N.L)) - ~2.9 texels on that wing, ~1.1 on a skin facing a noon sun (no peter-panning there). Uniforms
// only: no new program. S.slopeK 0 / S.normalGraze 0 is the old lookup.
//
// G1410 CRAFT-SHADOW: THE AEROPLANE'S SHADOW STANDS STILL BY CONSTRUCTION (2026-10-03; the user, a Cub parked at Jolene
// at a low sun, three screenshots: "the shadow's outline should remain still, yet the redraw [is] different constantly
// ... Can't we have something crisp for the plane, once and for all?"). Measured in the page in node
// (tools/_craftshadow_probe.js, deterministic): parked, engine off, the near map was DRAWN EVERY FRAME, and what it was
// drawn from changed nearly every frame: (1) THE SUN - render_world re-reads the day's sun whenever the clouds' light at
// the eye moves 1 % (G1352) and on its 0.02 deg guard: up to 0.003 deg a frame with the clock running, none frozen;
// (2) THE GRID - render_world's snap counts texels from the world's origin, 730 m from the stand: a turn of 0.003 deg
// slid the craft's texel grid ~4 cm (two texels) at the aeroplane while its shadow moved under a millimetre - every
// edge's staircase redrawn on a new phase: the dancing contour; (3) the aim's depth was never snapped (a creep of a
// tenth of a millimetre moved the lookup's matrix: uNearM1 changed 89 frames in 90). And "pixelated": at 8 deg the
// cascade had grown to a 10.4 m half (the penumbra rule) - 2 cm texels, 14.5 cm along the ground in the sun's line.
// Now:
//   THE SUN HELD (holdSun): the near map's direction moves only past S.sunEps (0.01 deg);
//   THE GRID ANCHORED (anchorAt / snapA): both viewports' texels counted from a point on the aeroplane, taken again when
//     the held sun turns (where nothing moves) - an edge's texels change only where the edge really moved; the aim
//     snapped along the light too and rebuilt from the anchor, so one texel's worth of creep gives the same bits;
//   THE MAP CACHED (due, from aim()): drawn only when a number it is drawn or read with changed, a part of the aeroplane
//     moved past a quarter of its texel (or was shown / hidden), a near caster came, went or moved, the map is gone, or
//     every S.cacheMaxS - else the map and its lookup stand as they were, to the bit;
//   FINER: the craft's cascade fitted to its own sphere at any sun on the ground (the penumbra grows it only past
//     S.penFitTx texels - at height): a Cub's 7.0 m half, 1.36 cm a texel at 1024 (2.02 before at 8 deg), 0.68 under
//     'ultra'. The shader is untouched (G1414: a 2048 craft viewport in a 3 x 2 atlas and a rotated-grid kernel were
//     built and pulled - a SwiftShader frame went NaN with them; HANDOVER G1414).
// ============================================================
var SHADOW_NEAR = (function () {
  'use strict';
  const NEAR_LAYER = 3, FAR_LAYER = 2, CRAFT_LAYER = 5;   // the near map's viewport 0 sees 3, its viewport 1 (the craft's cascade) 3 + 5; the far map sees 2 (everything but the craft, unless it is high)
  const S = { on: true, half: 30, size: 1024, bias: -0.0004, biasM: 0.05, normalBias: 0.02, normalBiasTx: 0.9, relief: 150, slantMax: 3000, penumbra: 0.0093, radiusMax: 2.5, self: true, slant: 0,   // size: render_world sets it from the GRAPHICS tier (1024 full, 2048 ultra), per viewport
    craft: true, prune: true, windowRelief: 10, fitMargin: 0.4, fitMin: 2.5, biasTx: 0.85, craftHalf: 0, craftR: 0, slopeK: 1, normalGraze: 2.5,   // G1359: the craft's slope-scaled bias / grazing normal offset (0 / 0 = the old lookup)
    aimDrawn: true, farHide: true, boxPrune: true, boxCraft: true, farEmpty: true,
    // G1410 CRAFT-SHADOW (the header's last section): the sun the near map is drawn with HELD until it turns past sunEps (deg);
    // the texel grids ANCHORED on the aeroplane (anchor); the map CACHED - drawn only when what it is drawn from changed past
    // poseEps (m) or poseEpsTx of the craft's texel, and at least every cacheMaxS (s); the cascade grown for the penumbra only
    // past penFitTx texels; the craft's kernel up to radiusCraft texels; the slant held inside slantHold (m) for the radius /
    // window. craftK / craftMax: the 2048 craft viewport (G1414) - pinned off in craftK() until the near rule is generalised
    sunHold: true, sunEps: 0.01, penFitTx: 24, anchor: true, cache: true, poseEps: 0.0005, poseEpsTx: 0.25, cacheMaxS: 2, craftK: 1, craftMax: 2048, radiusCraft: 2.5, slantHold: 0.05 };   // G1125: boxPrune - viewport 1 (the 60 m box) walks nearTag's casters alone (and the craft: boxCraft); G1126: farEmpty - a far camera off FAR_LAYER (the 'near' tier) walks nothing   // G1080: ... ; farHide: the aeroplane hidden while the WORLD's far map draws (three's shadow walk ignores the shadow camera's layers - see farLight)   // G1080: both viewports aimed at the DRAWN aeroplane (model.grp's pose), not at the point worldUpdate is given (the camera, under the free camera / the editor)   // G1005: the craft's cascade (craft: false = its box is the 60 m one); biasTx = G650's 5 cm at the 60 m box's 5.9 cm texel
  const nearScalars = new Float32Array(4);           // x: the near map is live (1 / 0); yzw: the craft cascade's bias (depth), PCF radius (texels), normal offset (m)
  const nearWindow = new Float32Array(4);           // xy: the craft cascade's depth window (its shadow coordinate z, min / max) - past it, the 60 m box; z: the bias's slope gain (G1359), w: the normal offset's grazing gain
  // (G1410's 2048 craft viewport kept its side ratio here too; craftK() is pinned to 1 and the shader never read it - the
  // slot is G1359's; a craft viewport that lands takes a uniform of its own)
  const nearUniforms = { uNearP: { value: nearScalars }, uNearQ: { value: nearWindow }, uNearM1: { value: (typeof THREE !== 'undefined' && THREE.Matrix4) ? new THREE.Matrix4() : null } };
  let installed = false;
  // ---- THE SHADER RULE (installed before any program compiles, like ATMO / CLOUDS) --------
  const KEY = 'directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;';
  const RULE = `
		#if ( UNROLLED_LOOP_INDEX == 0 ) && ( NUM_DIR_LIGHT_SHADOWS > 1 )
		if ( uNearP.x > 0.5 ) {
			float sFar = ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ 0 ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ 0 ] ) : 1.0;
			vec3 nc = vDirectionalShadowCoord[ 1 ].xyz / vDirectionalShadowCoord[ 1 ].w;
			bool in0 = nc.x > 0.505 && nc.x < 0.995 && nc.y > 0.01 && nc.y < 0.99 && nc.z > 0.0 && nc.z < 1.0;
			#ifdef CRAFT_NEAR_ONLY
			float nlS = clamp( dot( geometryNormal, directLight.direction ), 0.02, 1.0 );
			float gB = 1.0 + uNearQ.z * min( sqrt( 1.0 - nlS * nlS ) / nlS, 8.0 ), gN = 1.0 + uNearQ.w * ( 1.0 - nlS );
			#else
			float gB = 1.0, gN = 1.0;
			#endif
			vec4 nc1 = uNearM1 * vec4( cameraPosition + ( vec4( geometryPosition + geometryNormal * ( uNearP.w * gN ), 0.0 ) * viewMatrix ).xyz, 1.0 );
			bool in1 = nc1.x > 0.005 && nc1.x < 0.495 && nc1.y > 0.01 && nc1.y < 0.99 && nc1.z > uNearQ.x && nc1.z < uNearQ.y;
			bool inNear = in0 || in1;
			float sNear = ( inNear && receiveShadow ) ? getShadow( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize * vec2( 2.0, 1.0 ), directionalLightShadows[ 1 ].shadowIntensity, in1 ? uNearP.y * gB : directionalLightShadows[ 1 ].shadowBias, in1 ? uNearP.z : directionalLightShadows[ 1 ].shadowRadius, in1 ? nc1 : vDirectionalShadowCoord[ 1 ] ) : 1.0;
			#ifdef CRAFT_NEAR_ONLY
			directLight.color *= sNear;
			#else
			directLight.color *= inNear ? min( sNear, sFar ) : sFar;
			#endif
		} else {
			${KEY}
		}
		#elif ( UNROLLED_LOOP_INDEX == 1 ) && ( NUM_DIR_LIGHT_SHADOWS > 1 )
		if ( uNearP.x < 0.5 ) {
			${KEY}
		}
		#else
		${KEY}
		#endif`;
  // ---- THE PCF LOOKUP FOR A REVERSED DEPTH BUFFER, AND A KERNEL THAT STANDS STILL (G650, A2-SHADOW-SKY) ------------
  // THE STRIPES (playtest 2026-09-26, screens 140339 / 145145): the depth buffer went REVERSED at 90a0eae5 (app.js), and
  // three r186 renders the shadow maps reversed too (1 at the light's near plane, a GREATER-EQUAL compare) - but its PCF
  // getShadow still does `shadowCoord.z += shadowBias` with no reversed case (only VSM and BASIC have one). A negative
  // bias, meant to pull a receiver TOWARD the light, pushed every receiver AWAY from it, behind its own depth: acne on
  // every lit surface, the chordwise hachures on the double-sided wing skin. Measured: ?depth=log (the old buffer) was
  // clean. The fix is three's own VSM rule in the PCF path: under the reversed buffer the bias is subtracted.
  // THE CRAWL: r186's PCF is five taps of a Vogel disc turned per pixel by interleaved-gradient noise - a kernel built
  // for a TAA that averages the noise away over frames. The game has none, so every shadow edge dithered and crawled as
  // the camera moved. Four hardware-compared (bilinear) taps half a texel off the point: a stable ~3-texel penumbra, no
  // noise. `?pcf=noise` keeps three's kernel for the A/B.
  const PCF_BIAS = 'shadowCoord.z += shadowBias;';   // its first occurrence is the PCF getShadow's (#if SHADOWMAP_TYPE_PCF comes first)
  const PCF_NOISE_A = 'float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;';
  // FOUR taps, not nine: each is a hardware-compared BILINEAR fetch, so four at (+-0.5, +-0.5) texel cover the 3x3 texels
  // round the point with a tent - the same footprint as a 3x3 grid of nearest compares, smoother. The first cut had nine
  // (written out: fxc inlines loops of fetches badly - G567), inlined three times in every lit program by the near rule:
  // the roll-out's compile step went 13.8 -> 36 s on every warm run (rollout_perf, G650). Four is fewer than three's five.
  const PCF_GRID = 'shadow = (\n' + [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]
    .map(([x, y]) => `texture( shadowMap, vec3( shadowCoord.xy + vec2( ${x.toFixed(1)}, ${y.toFixed(1)} ) * pcfR, shadowCoord.z ) )`).join(' +\n') + '\n) * 0.25;';
  // (pcfR: the radius in TEXELS on both axes - three's `radius` is in texelSize.x units, and the near map is a 2 x 1 atlas)
  const PCF_GRID_R = 'vec2 pcfR = radius * vec2( 1.0, texelSize.y / texelSize.x );\n';
  const pcf = { bias: false, grid: false };
  function patchPCF(SC) {
    let f = SC.shadowmap_pars_fragment || '';
    const i = f.indexOf(PCF_BIAS), pv = f.indexOf('SHADOWMAP_TYPE_VSM');
    if (i >= 0 && (pv < 0 || i < pv)) {
      f = f.slice(0, i) + '\n#ifdef USE_REVERSED_DEPTH_BUFFER\nshadowCoord.z -= shadowBias;\n#else\nshadowCoord.z += shadowBias;\n#endif\n' + f.slice(i + PCF_BIAS.length);
      pcf.bias = true;
    }
    const noise = typeof location !== 'undefined' && /[?&]pcf=noise/.test(location.search || '');
    const a = f.indexOf(PCF_NOISE_A), b = a >= 0 ? f.indexOf(') * 0.2;', a) : -1;
    if (!noise && a >= 0 && b > a) { f = f.slice(0, a) + PCF_GRID_R + PCF_GRID + f.slice(b + ') * 0.2;'.length); pcf.grid = true; }
    SC.shadowmap_pars_fragment = f;
  }
  function install() {
    if (installed || typeof THREE === 'undefined' || !THREE.ShaderChunk) return false;
    const SC = THREE.ShaderChunk;
    if (!SC.lights_fragment_begin || SC.lights_fragment_begin.indexOf(KEY) < 0) return false;
    patchPCF(SC);
    SC.lights_fragment_begin = SC.lights_fragment_begin.replace(KEY, RULE);
    // the black light's own iteration: no BRDF for it when the near map is live
    const RE = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
    const dir0 = SC.lights_fragment_begin.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )');
    if (dir0 >= 0) {
      const head = SC.lights_fragment_begin.slice(0, dir0), tail = SC.lights_fragment_begin.slice(dir0);
      const k = tail.indexOf(RE);
      if (k >= 0) SC.lights_fragment_begin = head + tail.slice(0, k) + `#if !( ( UNROLLED_LOOP_INDEX == 1 ) && ( NUM_DIR_LIGHT_SHADOWS > 1 ) )
		${RE}
		#else
		if ( uNearP.x < 0.5 ) ${RE}
		#endif` + tail.slice(k + RE.length);
    }
    SC.lights_pars_begin = (SC.lights_pars_begin || '') + '\n#if defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 1 )\nuniform vec4 uNearP;\nuniform vec4 uNearQ;\nuniform mat4 uNearM1;\n#endif\n';
    for (const kk of ['basic', 'lambert', 'phong', 'standard', 'physical', 'toon']) {  // pre-ok: a list of material kinds, not a writer
      const lib = THREE.ShaderLib[kk]; if (lib && lib.uniforms) { lib.uniforms.uNearP = nearUniforms.uNearP; lib.uniforms.uNearQ = nearUniforms.uNearQ; lib.uniforms.uNearM1 = nearUniforms.uNearM1; }
    }
    installed = true;
    return true;
  }
  // inject(shader): the scalar for a program built outside ShaderLib's copy (the prototype hook / ATMO.inject chain)
  // G1359.1 THE BAKE NEVER READ ITS OWN CASCADE (LIGHT-SMOOTH, 2026-10-04). three CLONES a built-in material's uniforms
  // when it makes the program (UniformsUtils.clone): the two vec4s keep their Float32Array (shared by reference), but
  // uNearM1 is a Matrix4 and is COPIED - an identity, frozen. This used to fill only what was missing, so a program that
  // already had the clone kept it: in the flown bake (the exterior every chase view draws since C4b) nc1 was the world
  // position itself, the in-cascade test always failed, and the skin read the 60 m box (5.9 cm texels) everywhere -
  // the 1.6 cm cascade of G1005 never reached it, and G1359's slope gains (in the cascade branch) could not either.
  // Measured live: the cascade's bias x10 changed 0 pixels, the bake's renderer uniforms held uNearM1 = identity.
  // The SHARED objects are bound now, every time (ATMO.inject calls this for every fogged program, the bake's included).
  function inject(sh) { if (sh && sh.uniforms) { sh.uniforms.uNearP = nearUniforms.uNearP; sh.uniforms.uNearQ = nearUniforms.uNearQ; sh.uniforms.uNearM1 = nearUniforms.uNearM1; } }
  // ---- THE LIGHT --------------------------------------------------------------------------
  // make(scene, sunTarget): the black light with its 2048^2 map over the near box; its shadow camera sees NEAR_LAYER only
  function make(scene) {
    if (typeof THREE === 'undefined') return null;
    const L = new THREE.DirectionalLight(0x000000, 1);  // pre-ok: a black light (no radiance): the near shadow map
    L.castShadow = true;
    L.shadow.mapSize.set(S.size, S.size);
    L.shadow.bias = S.bias; L.shadow.normalBias = S.normalBias;
    const c = L.shadow.camera;
    c.left = -S.half; c.right = S.half; c.top = S.half; c.bottom = -S.half; c.near = 1; c.far = 4 * S.half + 10; c.updateProjectionMatrix();
    c.layers.set(NEAR_LAYER);
    atlas(L.shadow); C1.scene = scene;
    scene.add(L); scene.add(L.target);
    L.name = 'sunNear';
    madeL = L;
    return L;
  }
  let madeL = null;   // the light make() made: apply()'s default
  // atlas(shadow): the 2 x 1 map - viewport 0 the 60 m box (three's own camera, matrix and frustum), viewport 1 the
  // craft's cascade (C1.cam, uNearM1). three's shadow pass calls updateMatrices once, then draws each viewport with
  // getCamera(i) and getFrustum(i); _updateMatrix(camera, matrix, frustum, viewport) folds the atlas offset in.
  const C1 = { cam: null, frustum: null, pos: null, tgt: null, dir: null, H: 0, dB: 0, scene: null, hidden: [], pruned: 0, full: 0, boxPruned: 0, boxFull: 0 };
  const _ns = (typeof THREE !== 'undefined' && THREE.Sphere) ? new THREE.Sphere() : null;
  let nearSpheres = null;   // render_world's nearTag: [x, y, z, r] of the casters on NEAR_LAYER now (setNear)
  function setNear(list) { nearSpheres = list; }
  // prune(): the craft's cascade walks the craft's subtree alone - unless a near caster reaches into its frustum
  // (PATHS, not all or nothing: Jolene's merged casters - the taxiway's poles as one mesh, 136 m round; the town's houses
  // batch, 91 m - stood in every window, and an unpruned walk of the ~4 000 visible objects was +1.1 ms. Kept now: the
  // craft's subtree and the ancestor chain of each caster in the window; every other child along those chains is hidden.)
  const keep = (typeof Set !== 'undefined') ? new Set() : null;
  function prune() {
    const sc = C1.scene; if (!sc || !craftGroup || C1.hidden.length) return;
    const top = craftTop(); if (!top) return;
    keep.clear(); keep.add(sc); keep.add(top);
    let n = 0;
    if (nearSpheres) {
      const P = C1.pos, L = C1.dir, lat = C1.H * 1.415;
      for (const q of nearSpheres) {
        const dx = q[0] - P.x, dy = q[1] - P.y, dz = q[2] - P.z, d = -(dx * L.x + dy * L.y + dz * L.z);   // along the view (the camera looks down-sun)
        if (d < -q[3] || d > C1.dB + q[3]) continue;
        const l2 = dx * dx + dy * dy + dz * dz - d * d, r = lat + q[3];
        if (l2 >= r * r) continue;
        if (!q[4]) { C1.full++; return; }                          // a sphere without its object: walk everything
        for (let o = q[4]; o && o !== sc; o = o.parent) keep.add(o);
        n++;
      }
    }
    hideRest(top);
    if (n) C1.full++; else C1.pruned++;
  }
  // the craft's group as a child of the scene (null when it is off the stage)
  function craftTop() { const sc = C1.scene; if (!sc || !craftGroup) return null; let top = craftGroup; while (top.parent && top.parent !== sc) top = top.parent; return top.parent === sc ? top : null; }
  // every child along the kept chains that is not kept itself: hidden for this viewport's walk (skip: a subtree walked whole)
  function hideRest(skip) { for (const k of keep) { if (k === skip) continue; const ch = k.children; for (let i = 0; i < ch.length; i++) { const c = ch[i]; if (!keep.has(c) && c.visible && !c.isLight) { c.visible = false; C1.hidden.push(c); } } } }
  function unprune() { const h = C1.hidden; for (let i = 0; i < h.length; i++) h[i].visible = true; h.length = 0; }
  // G1125 pruneBox(): viewport 1, the 60 m box, walks nearTag's casters alone - the chain of each one kept, every other
  // child along those chains hidden - and the craft's group whole (S.boxCraft): G1005 meant the craft out of the box (it
  // casts into its own cascade), but the lookup sends a receiver DEEPER than the cascade's window to the box, and there
  // (terrain falling away past the craft's ground shadow: a valley beyond a ridge, a low sun) the craft's shadow is the
  // box's alone - the far map never has it. So the craft stays, as it always was in fact. Only while
  // the renderer's pass is hooked (what it hides is shown again when the pass ends: nothing after viewport 1 would), and
  // only once nearTag has spoken (no list yet, or a sphere without its object: the whole walk, as before).
  function pruneBox() {
    const sc = C1.scene; if (!S.boxPrune || !HOOK.on || !sc || C1.hidden.length) return;
    if (!nearSpheres) { C1.boxFull++; return; }
    const top = (S.boxCraft && BC.need) ? craftTop() : null;   // B2 BOX-CRAFT: the craft only while a receiver can read it here (boxCheck)
    keep.clear(); keep.add(sc); if (top) keep.add(top);
    for (const q of nearSpheres) { if (!q[4]) { C1.boxFull++; return; } for (let o = q[4]; o && o !== sc; o = o.parent) keep.add(o); }
    hideRest(top);
    C1.boxPruned++;
  }
  // G1125 hook(renderer): the shadow pass wrapped - whatever a pass hid (the cascade's and the box's prunes, the far map's
  // hides) is shown again the moment it returns or throws: three projects the frame's render list BEFORE it draws the
  // shadow maps, and the next render (the mirror, the probes, the next frame) must find the world whole. A renderer
  // without three's WebGL shadow pass (the TSL one) is left alone, and the box is then walked whole.
  const HOOK = { on: false, passes: 0 };
  // PERF-1 P3b, PARKED AEROPLANES CAST THEIR NEXT RUNG. A parked aeroplane (parked.js: a THREE.LOD named 'parked:<key>',
  // userData.parked) drew its shadow from the rung it is SEEN at: from 0 m that is L1, the whole exterior (a cooked C172
  // 182 k triangles, into the far map and the 60 m box both: ~314 k shadow triangles a placement by the stand, 52ab's
  // five within 71 m). Its shadow on the ground needs the silhouette, not the rivets: inside the shadow pass each parked
  // LOD drawn this render shows its NEXT rung instead (L1 -> L2, ~12 %; L2 -> L3, ~2.5 %; the last rung stays itself -
  // the cull's empty group is never cast), and the pass's end shows the seen rung again. Same frame, same material,
  // same place: the rungs are one mesh decimated (parked.js THE LADDER). The player's aeroplane is no LOD and is never
  // touched: its shadow, its cascade and its contact cues are as they were. Three updates an LOD (projectObject) before it
  // draws the shadow maps, so the LODs seen this render announce themselves there (the prototype's update, wrapped once
  // below - parked.js is left alone: its source is in the cook's signature) and the pass swaps only those.
  // ?parkshadow=0 (or S.parkShadow = false): every rung casts itself, as before - the A/B.
  const PARKSH = { live: new Set(), swapped: [], passes: 0, swaps: 0 };
  const POSED = { at: -1e9 };   // G3619: the last frame a queued passenger casting into the near map was posed (crowd.js)
  S.posedHz = (m => (m ? +m[1] : 60))(typeof location !== 'undefined' && /[?&]posedhz=(\d+)(?:&|$)/.exec(location.search || ''));
  const posed = () => { POSED.at = typeof performance !== 'undefined' ? performance.now() : 0; };
  S.parkShadow = !(typeof location !== 'undefined' && /[?&]parkshadow=0(?:&|$)/.test(location.search || ''));
  (function lodWatch() {
    const P = typeof THREE !== 'undefined' && THREE.LOD && THREE.LOD.prototype;
    if (!P || P.__parkSh) return;
    const up = P.update; P.__parkSh = true;
    // (by the NAME parked.js gives its LODs, 'parked:<key>': an animal's LOD carries a userData.parked of its own - animal_run's
    // out-of-reach flag - and its far rung is a prop mesh with no matrix walk: the 18 Oct GPU A/B drew ~5 M more triangles a
    // frame at the taxi when the swap took animals too)
    P.update = function (camera) { up.call(this, camera); if (S.parkShadow && this.name.startsWith('parked:')) PARKSH.live.add(this); };
  })();
  function parkIn() {
    if (!PARKSH.live.size) return;
    PARKSH.passes++;
    for (const lod of PARKSH.live) {
      const L = lod.levels; let k = -1;
      for (let i = 0; i < L.length; i++) if (L[i].object.visible) { k = i; break; }   // LOD.update shows one rung (none: culled / the fleet's gate)
      if (k < 0 || k + 1 >= L.length) continue;
      const a = L[k].object, b = L[k + 1].object;
      if (!b.children.length) continue;                                                  // the next is the cull's empty group: the seen rung casts
      a.visible = false; b.visible = true; PARKSH.swapped.push(a, b); PARKSH.swaps++;
    }
    PARKSH.live.clear();
  }
  function parkOut() { const s = PARKSH.swapped; for (let i = 0; i < s.length; i += 2) { s[i].visible = true; s[i + 1].visible = false; } s.length = 0; }
  function hook(renderer) {
    const SM = renderer && !renderer.isWebGPURenderer ? renderer.shadowMap : null;
    if (!SM || typeof SM.render !== 'function' || SM.__nearHook) return false;
    const r = SM.render;
    SM.render = function () { HOOK.passes++; parkIn(); try { return r.apply(this, arguments); } finally { parkOut(); unprune(); farUnhide(); } };
    SM.__nearHook = true; HOOK.on = true;
    return true;
  }
  function atlas(sh) {
    if (!sh || typeof sh._updateMatrix !== 'function' || !nearUniforms.uNearM1 || !THREE.Frustum) { S.on = false; return; }   // not this three: no near map rather than a wrong one
    sh._viewportCount = 2;
    sh._viewports = [new THREE.Vector4(0, 0, 1, 1), new THREE.Vector4(1, 0, 1, 1)];   // 0 (left): the craft's cascade, 1 (right): the 60 m box
    layout(sh);
    const cam1 = C1.cam = sh.camera.clone(); cam1.layers.set(NEAR_LAYER); cam1.layers.enable(CRAFT_LAYER);
    C1.frustum = new THREE.Frustum(); C1.pos = new THREE.Vector3(); C1.tgt = new THREE.Vector3(); C1.dir = new THREE.Vector3();
    const t0 = new THREE.Vector3();
    // three's loop: getCamera(i) then getFrustum(i) then the walk, for i = 0, 1 - the bracket round the craft's pass
    sh.getCamera = function (i) { if (i === 0) { if (S.prune) prune(); return cam1; } unprune(); pruneBox(); return this.camera; };   // G1125: viewport 1 its near casters alone
    sh.getFrustum = function (i) { return i ? this._frustum : C1.frustum; };
    sh.updateMatrices = function (light) {
      farUnhide();   // (G1080: the aeroplane hidden from the far map's pass only - shown again for the near map's)
      const c0 = this.camera;
      c0.position.setFromMatrixPosition(light.matrixWorld); t0.setFromMatrixPosition(light.target.matrixWorld);
      c0.lookAt(t0); c0.updateMatrixWorld();
      this._updateMatrix(c0, this.matrix, this._frustum, this._viewports[1]);
      if (cam1._reversedDepth !== c0._reversedDepth) { cam1._reversedDepth = c0._reversedDepth; cam1.updateProjectionMatrix(); }   // three flips its own camera; this one is ours
      cam1.position.copy(C1.pos); cam1.lookAt(C1.tgt); cam1.updateMatrixWorld();
      this._updateMatrix(cam1, nearUniforms.uNearM1.value, C1.frustum, this._viewports[0]);
    };
  }
  // G1410 layout(sh): the craft's viewport k x the box's side (k = S.craftK while that stays within S.craftMax texels, else 1):
  // the atlas (k + 1) x k boxes, the craft's k x k at the left, the box's 1 x 1 at the bottom right (a 1024 box: a 3072 x 2048
  // map, the craft at 2048). A change of k drops the map (three makes the new size at the next draw). Returns k.
  function craftK() { return 1; }   // G1414: the 2 x 1 atlas only - a k x k craft viewport needs the near rule's bounds generalised (uNearQ.z); that shader half is NOT landed (HANDOVER G1414)
  function layout(sh) {
    const k = craftK();
    if (sh._frameExtents.x !== k + 1 || sh._frameExtents.y !== k) {
      sh._frameExtents.set(k + 1, k);
      sh._viewports[0].set(0, 0, k, k); sh._viewports[1].set(k, 0, 1, 1);
      if (sh.map) { sh.map.dispose(); sh.map = null; }
    }
    // (G1410 wrote k into nearWindow[2] here; the slot is G1359's slope gain - fitCraft writes it every frame - and k is 1)
    return k;
  }
  // tag(o): a caster into the near map (the craft's group, a house, the pier)
  // (G1370: never a UI helper - ui_layer.js: its mask is its one layer, so photo mode's switch hides it; it casts nothing)
  const isUi = m => !!(m.userData && m.userData.uiLayer);
  function tag(o) { if (o && o.traverse) o.traverse(m => { if (!isUi(m)) m.layers.enable(NEAR_LAYER); }); }
  // tagCraft(group): the craft - a near caster, its materials near-only (the far map's stepping never on its skin)
  let craftGroup = null, craftFar = null, craftPose = null;
  const craftC = (typeof THREE !== 'undefined' && THREE.Vector3) ? new THREE.Vector3() : null;
  // tagCraft(group, pose): pose = the object that carries the aeroplane's pose (app.js model.grp); the craft's bounding
  // sphere is taken in its frame once, and carried by its matrixWorld every frame (fitCraft) - the cascade's fit
  function tagCraft(group, pose) {
    craftGroup = group; craftFar = null; craftPose = null; S.craftR = 0; C1.H = 0;
    if (!group) return;
    if (pose && pose.matrixWorld && THREE.Sphere && THREE.Matrix4) {
      pose.updateWorldMatrix(true, true);
      const inv = new THREE.Matrix4().copy(pose.matrixWorld).invert(), sp = new THREE.Sphere(), all = new THREE.Sphere(), m4 = new THREE.Matrix4();
      let n = 0;
      pose.traverse(m => {
        if (!m.isMesh || !m.castShadow || !m.geometry) return;
        if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
        sp.copy(m.geometry.boundingSphere).applyMatrix4(m4.multiplyMatrices(inv, m.matrixWorld));
        if (n++) all.union(sp); else all.copy(sp);
      });
      if (n) { craftPose = pose; craftC.copy(all.center); S.craftR = all.radius; }
    }
    group.traverse(m => {
      if (isUi(m)) return;   // G1370: the CG posts ride the craft's group, and are UI
      m.layers.enable(CRAFT_LAYER); m.layers.disable(NEAR_LAYER); m.userData.craft = true;   // render_world's near tagging leaves the craft's meshes alone
      const mats = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : [];
      // the craft RECEIVES its own shadow now (a wing on the fuselage, a strut on the wing): it never did - three's
      // default is off and the far map's half-metre texels would have been acne; the opaque casters only
      if (m.isMesh && m.castShadow && mats.length && !mats.some(x => x.transparent || x.opacity < 1)) m.receiveShadow = !!S.self;
      if (m.isMesh && mats.length && !mats.some(x => x.transparent || x.opacity < 1)) m.renderOrder = -1;   // an occluder before the ground (render_world.js ORDER_NOTE)
      for (const mat of mats) { if (!mat.defines) mat.defines = {}; if (!mat.defines.CRAFT_NEAR_ONLY) { mat.defines.CRAFT_NEAR_ONLY = 1; mat.needsUpdate = true; } }
    });
  }
  // follow(L, cg, sun, agl, snap, camera): the box round the CG each frame, snapped to its own texels (render_world's
  // snapToTexels), its DEPTH reaching the craft's ground shadow at any height (G650 below)
  //
  // G650 THE TRAILING GHOST (A2-SHADOW-SKY; playtest 2026-09-26: the aircraft's shadow "blurred, crawling, trailing").
  // The box's depth used to stop 70 m down-sun of the CG, so above ~40 m AGL the craft's ground shadow fell out of it
  // and the craft joined the FAR map - which redraws every 2nd frame (render_world SHADOW_RATE) at 0.2-1 m texels -
  // while the ground inside the box took min(near, far): a coarse, stale copy of the shadow, a frame behind, blinking
  // at 15 Hz under the 30 cap. But an orthographic light sees the craft and its ground shadow on the SAME ray: the
  // box never had to move sideways, only to see deeper. So the near camera's far plane now reaches the ground along
  // the sun (the height over the ground divided by the sun's elevation, plus a relief margin), the craft never joins
  // the far map while the near map is live, and there is no hand-over left to fade. The bias is held in METRES
  // (S.biasM) as the depth range grows, and the kernel widens a little with the slant - the sun's half-degree disc
  // blurs a shadow cast from high up (S.penumbra, capped at S.radiusMax texels; the grid kernel bands past that).
  const _t = (typeof THREE !== 'undefined' && THREE.Vector3) ? new THREE.Vector3() : null;
  // G874 (C4a, the train-13 settings freeze): APPLY THE DIAL NOW. The light's visibility and cast were asserted by
  // follow() alone, i.e. at the next world update - but the settings screen (app.js settleScreen) compiles every lit
  // program BEFORE the next frame, so a `shadows` change keyed them all with the OLD light set (off: two directional
  // lights, one casting, the shadow map on) and the first frame after the screen asked for the new one (one light, none
  // casting, the map off): every lit program linked twice, the craft's AEROSKIN ~1.1 s of a 2.8 s frame. gfx_settings
  // calls this where it sets S.on; follow() keeps asserting it every frame.
  function apply(L) {
    L = L || madeL;
    if (!L) return 0;
    const live = S.on ? 1 : 0;
    nearScalars[0] = live; L.visible = !!live; L.castShadow = !!live;
    const far = !live;   // the craft is on the far map only while the near map is off
    if (craftGroup && far !== craftFar) { craftFar = far; craftGroup.traverse(m => { if (isUi(m)) return; if (far) m.layers.enable(FAR_LAYER); else m.layers.disable(FAR_LAYER); }); }
    return live;
  }
  //
  // G1080 THE SHADOW FOLLOWS THE DRAWN AEROPLANE (SHADOW-EYES; the user, 2026-09-29: "there are a few situations where
  // pausing the simulation will simply leave the aircraft shadow in place, the aircraft will roll shadowless for a few
  // meters, then the blurry shadow will come first, then the clear crisp shadow"). Both viewports were aimed at the `cg`
  // render_world's worldUpdate receives - app.js passes the CAMERA there under the free camera and the world editor - and
  // the craft's cascade was sized from the drawn aeroplane's sphere as it stood a frame BEFORE (worldUpdate runs before
  // poseModel), measured from that point: whenever the two parted, the cascade stood where the aim was, and the aeroplane
  // left it: SHADOWLESS once it was past the 30 m cap, BLURRY while inside (the box grown to reach it, up to 60 m wide,
  // 6 cm texels), CRISP once they met again. Now (S.aimDrawn) the aim is the drawn aeroplane's own sphere centre - the
  // pose model.grp carries - in follow() (last frame's pose) and again in aim(), which app.js calls right after
  // poseModel() (this frame's pose, before the render): the box is fitted to the craft alone, whatever the camera does,
  // and a teleport (Restart, the line-up skip, Fly on) moves it with the aeroplane on the same frame. Only a craft that
  // is off the stage (the scenery mode lifts it out of the scene) leaves the aim with the point worldUpdate was given.
  const AIM = { L: null, sun: null, snap: null, camera: null, hAt: null, agl: 0, cg: [0, 0, 0], live: 0, n: 0, drawn: 0 };
  const _aimP = (typeof THREE !== 'undefined' && THREE.Vector3) ? new THREE.Vector3() : null;
  // the drawn aeroplane's sphere centre (world), into _aimP - false when there is no pose or it is off the stage
  function drawnCentre() {
    if (!craftPose || !(S.craftR > 0) || !_aimP || !C1.scene) return false;
    let top = craftPose; while (top.parent) top = top.parent;
    if (top !== C1.scene) return false;
    _aimP.copy(craftC).applyMatrix4(craftPose.matrixWorld);
    return Number.isFinite(_aimP.x + _aimP.y + _aimP.z);
  }
  const _aimA = [0, 0, 0];
  function follow(L, cg, sun, agl, snap, camera, hAt, floor) {
    if (!L) return;
    unprune();   // (a pass that threw between getCamera(0) and getCamera(1) must not leave the world hidden)
    farUnhide();
    const live = apply(L);
    AIM.L = L; AIM.sun = sun; AIM.snap = snap; AIM.camera = camera; AIM.hAt = typeof hAt === 'function' ? hAt : null; AIM.agl = agl; AIM.live = live;
    AIM.cg[0] = cg[0]; AIM.cg[1] = cg[1]; AIM.cg[2] = cg[2];
    if (floor !== undefined && floor !== BC.floorIn) setFloor(floor);   // B2: the world's floor (render_world)
    if (!live) return;
    if (S.aimDrawn && AIM.hAt && drawnCentre()) { _aimA[0] = _aimP.x; _aimA[1] = _aimP.y; _aimA[2] = _aimP.z; place(L, _aimA, Math.max(0, _aimP.y - AIM.hAt(_aimP.x, _aimP.z)), sun, snap, camera); AIM.drawn = 1; }
    else { place(L, cg, agl, sun, snap, camera); AIM.drawn = 0; }
  }
  // aim(): the craft's pose of THIS frame (app.js, right after poseModel) - both viewports re-aimed at it
  function aim() {
    if (!S.aimDrawn || !AIM.L || !AIM.live || !AIM.hAt || !craftPose) return false;
    craftPose.updateWorldMatrix(true, false);
    if (!drawnCentre()) return false;
    _aimA[0] = _aimP.x; _aimA[1] = _aimP.y; _aimA[2] = _aimP.z;
    place(AIM.L, _aimA, Math.max(0, _aimP.y - AIM.hAt(_aimP.x, _aimP.z)), AIM.sun, AIM.snap, AIM.camera);
    AIM.n++; AIM.drawn = 1;
    due(AIM.L);
    return true;
  }
  // ---- G1410 THE CACHED MAP: DRAWN WHEN WHAT IT IS DRAWN FROM CHANGED, NOT EVERY FRAME ----------------------------------
  // render_world asks for the near map every frame (worldUpdate: needsUpdate); aim() - this frame's pose, the last word
  // before the render - answers instead: the map is drawn when (a) a number it is drawn or read with changed (the held sun,
  // both viewports' aims, sizes and depths, the lookup's bias / radius / window, the map's size), (b) a part of the
  // aeroplane (a mesh that casts, a bone) moved more than S.poseEps at its bounding sphere since the map was drawn, or was
  // shown / hidden (the flown bake's band swap), (c) a near caster joined, left or moved, (d) the map is gone, or (e) it
  // is S.cacheMaxS old (what nothing above sees - a vertex-animated caster - is redrawn on that beat; a redraw of a still
  // scene is the same map to the bit). Otherwise the map AND its lookup (uNearM1, three's box matrix: both taken when the
  // map is drawn) stand as they were: a parked aeroplane's shadow is bit-identical frame to frame. Only with the renderer's
  // pass hooked (hook(): what the far pass hides is shown again at the pass's end, drawn or not).
  const CACHE = { boxNeed: true, mover: null, key: new Float64Array(32), cur: new Float64Array(32), parts: [], near: [], nearList: null, at: -1e9, partsAt: -1e9, group: null,
    stat: { frames: 0, drawn: 0, held: 0, why: '', whys: {} }, eps: 0 };
  // (PLANE-FOLD A, app.js shadowFoldBuild: a caster folded into the shadow fold casts through it - it still moves the map: userData.foldCast)
  function partsOf(g) {
    const out = [];
    g.traverse(o => { if ((o.isMesh && (o.castShadow || o.userData.foldCast)) || o.isBone) { const gs = o.geometry && (o.geometry.boundingSphere || (o.geometry.computeBoundingSphere(), o.geometry.boundingSphere)); out.push({ o, r: gs ? Math.max(0.01, gs.radius) : 1, m: new Float64Array(16), v: true }); } });
    return out;
  }
  function shown(o) { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; }
  // the largest move of any part since the snapshot (m at its sphere; Infinity: shown / hidden / new), and the snapshot taken when take
  function partMoved(list, take) {
    let worst = 0; CACHE.mover = null;
    for (let i = 0; i < list.length; i++) {
      const q = list[i], e = q.o.matrixWorld.elements, m = q.m, v = shown(q.o);
      if (take) { m.set(e); q.v = v; continue; }
      if (v !== q.v) { CACHE.mover = q.o; return Infinity; }
      if (!v) continue;
      let d = 0;
      for (let j = 0; j < 12; j++) { const x = Math.abs(e[j] - m[j]) * q.r; if (x > d) d = x; }
      for (let j = 12; j < 15; j++) { const x = Math.abs(e[j] - m[j]); if (x > d) d = x; }
      if (d > worst) { worst = d; CACHE.mover = q.o; }
    }
    return worst;
  }
  function keyOf(L, k) {
    const c0 = L.shadow.camera, c1 = C1.cam;
    let i = 0;
    const put = v => { k[i++] = v; };
    put(L.position.x); put(L.position.y); put(L.position.z); put(L.target.position.x); put(L.target.position.y); put(L.target.position.z);
    put(c0.far); put(c0.right); put(L.shadow.radius); put(L.shadow.bias); put(L.shadow.normalBias); put(L.shadow.mapSize.x);
    if (c1) { put(C1.pos.x); put(C1.pos.y); put(C1.pos.z); put(C1.tgt.x); put(C1.tgt.y); put(C1.tgt.z); put(c1.right); put(c1.far); }
    put(nearScalars[1]); put(nearScalars[2]); put(nearScalars[3]); put(nearWindow[0]); put(nearWindow[1]); put(nearWindow[2]);
    return i;
  }
  function due(L) {
    const st = CACHE.stat; st.frames++;
    if (!S.cache || !HOOK.on || !L || !L.shadow) { if (L && L.shadow) L.shadow.needsUpdate = true; st.drawn++; st.why = 'off'; return true; }
    const now = (typeof performance !== 'undefined') ? performance.now() : 0;
    if (craftGroup !== CACHE.group || now - CACHE.partsAt > 1000 * S.cacheMaxS) { if (craftGroup !== CACHE.group) CACHE.at = -1e9; CACHE.group = craftGroup; CACHE.parts = craftGroup ? partsOf(craftGroup) : []; CACHE.partsAt = now; }
    const n = keyOf(L, CACHE.cur);
    let why = '';
    if (!L.shadow.map) why = 'map';
    else if (now - CACHE.at > 1000 * S.cacheMaxS) why = 'age';
    else { for (let i = 0; i < n; i++) if (CACHE.cur[i] !== CACHE.key[i]) { why = 'key' + i; break; } }
    if (!why && nearSpheres !== CACHE.nearList) {   // nearTag's list re-made (every 30 frames): the same casters?
      const a = nearSpheres || [], b = CACHE.near;
      if (a.length !== b.length) why = 'near';
      else for (let i = 0; i < a.length; i++) if (a[i][4] !== b[i].o) { why = 'near'; break; }
      if (!why) CACHE.nearList = nearSpheres;
    }
    const eps = CACHE.eps = Math.max(S.poseEps, S.poseEpsTx * 2 * (C1.H || S.half) / (S.size * craftK()));   // a quarter of the craft's texel (3.4 mm for a Cub on the ground at 1024)
    if (!why && BC.need !== CACHE.boxNeed) why = 'boxCraft';   // B2: the box takes the craft in or leaves it out: its map changes
    if (!why && partMoved(CACHE.parts, false) > eps) why = 'craft';
    if (!why && partMoved(CACHE.near, false) > eps) why = 'nearMoved';
    // G3619 (the user 26 Oct: "make the idle shadows smooth if cheap"): a queue's people idle in place - their bones move,
    // no matrix does - so their shadows wait for the age redraw; while one is posed (crowd.js posed()) the map is redrawn
    // at S.posedHz (0 = the cache as it was; ?posedhz=N, the A/B). 60 by default since the 27 Oct table: at the stand the
    // near map was redrawn every frame in every row already (nearDrawn = frames), so smooth idles added no pass
    if (!why && S.posedHz > 0 && now - POSED.at < 250 && now - CACHE.at >= 1000 / S.posedHz - 2) why = 'posed';
    if (why) {
      CACHE.key.set(CACHE.cur); CACHE.at = now; CACHE.boxNeed = BC.need;
      partMoved(CACHE.parts, true);
      if (nearSpheres !== CACHE.nearList || why === 'near' || why === 'age') { CACHE.nearList = nearSpheres; CACHE.near = (nearSpheres || []).filter(q => q[4]).map(q => ({ o: q[4], r: Math.max(0.01, q[3]), m: new Float64Array(16), v: true })); }
      partMoved(CACHE.near, true);
      L.shadow.needsUpdate = true; st.drawn++; st.why = why; const w = /^key/.test(why) ? 'key' : why; st.whys[w] = (st.whys[w] || 0) + 1;
    } else { L.shadow.needsUpdate = false; st.held++; }
    return !!why;
  }
  // the aim point the near casters are tagged round (render_world nearTag): the drawn aeroplane, else the given point
  function aimPoint(cg) { return (S.aimDrawn && AIM.drawn && drawnCentre()) ? [_aimP.x, _aimP.y, _aimP.z] : cg; }
  function place(L, cg, agl, sunIn, snap, camera) {
    const sun = holdSun(sunIn);
    if (snap && S.anchor) { anchorAt(cg, sun); snap = snapA; }
    _t.set(cg[0], cg[1], cg[2]);
    if (snap) snap(_t, S.half, S.size, sun);
    L.target.position.copy(_t);
    L.position.set(_t.x + sun.x * 2 * S.half, _t.y + sun.y * 2 * S.half, _t.z + sun.z * 2 * S.half);
    if (camera && !camera.layers.isEnabled(NEAR_LAYER)) camera.layers.enable(NEAR_LAYER);
    if (camera && !camera.layers.isEnabled(CRAFT_LAYER)) camera.layers.enable(CRAFT_LAYER);
    // the depth: the box's own 2 x half above the target, down to the ground shadow (plus S.relief of terrain) below it
    const sy = Math.max(0.05, sun.y), slantNow = Math.min(S.slantMax, Math.max(0, agl) / sy);
    const slant = (HOLD.slant >= 0 && Math.abs(slantNow - HOLD.slant) <= S.slantHold) ? HOLD.slant : (HOLD.slant = slantNow);   // G1410: a still aeroplane keeps its radius and window to the bit
    const c = L.shadow.camera, want = Math.max(4 * S.half + 10, 2 * S.half + slant + S.relief / sy);
    if (Math.abs(c.far - want) > 0.05 * want) { c.far = want; c.updateProjectionMatrix(); }
    L.shadow.bias = -S.biasM / (c.far - c.near);
    const texel = 2 * S.half / S.size;
    // the normal offset in TEXELS (0.02 m was a third of the 1024 map's 6 cm texel: a faint diamond acne on a wing lit at
    // a grazing sun, measured G650 - 0.9 of a texel clears it and moves a receiver 5 cm, invisible on an aeroplane)
    L.shadow.normalBias = S.normalBiasTx * texel;
    L.shadow.radius = Math.max(1, Math.min(S.radiusMax, (slant * S.penumbra / texel - 1) / 2));
    S.slant = slant;
    if (C1.cam) { layout(L.shadow); fitCraft(cg, sun, slant, sy, snap); boxCheck(L); }   // B2: does the box still need the craft?
  }
  // ---- G1410 THE SUN HELD, THE GRID ANCHORED ON THE AEROPLANE -----------------------------------------------------------
  // holdSun(sun): the direction the near map is drawn with - the given one only once it has turned past S.sunEps degrees
  // from the one held (render_world re-reads the day's sun whenever the clouds' light at the eye moves 1 %: a few
  // thousandths of a degree, several times a second - every one a new map).
  const HOLD = { sun: (typeof THREE !== 'undefined' && THREE.Vector3) ? new THREE.Vector3() : null, has: false, n: 0, slant: -1, A: (typeof THREE !== 'undefined' && THREE.Vector3) ? new THREE.Vector3() : null, hasA: false, nA: 0, aSun: null };
  function holdSun(sun) {
    if (!S.sunHold || !HOLD.sun) return sun;
    if (!HOLD.has || HOLD.sun.dot(sun) < Math.cos(S.sunEps * Math.PI / 180)) { HOLD.sun.copy(sun).normalize(); HOLD.has = true; HOLD.n++; }
    return HOLD.sun;
  }
  // anchorAt(cg, sun): the point the texel grids are counted from. render_world's snap counts them from the world's
  // origin, a kilometre away: a turn of the sun of 0.005 deg slides that grid by ~5 cm at the aeroplane - the whole
  // staircase of every edge re-drawn on a new phase while the shadow itself moved a millimetre. Counted from the aeroplane,
  // the same turn moves the grid there by nothing: an edge's texels change only where the edge really moved. The anchor
  // is taken again when the held sun turns (at the aeroplane: nothing moves) or the aeroplane is 500 m from it; while the
  // sun holds, a still caster (a hangar) keeps its texels as the aeroplane taxis past it, as render_world's grid did.
  function anchorAt(cg, sun) {
    if (!HOLD.A) return;
    const far = HOLD.hasA && ((HOLD.A.x - cg[0]) ** 2 + (HOLD.A.y - cg[1]) ** 2 + (HOLD.A.z - cg[2]) ** 2) > 250000;
    if (!HOLD.hasA || far || HOLD.aSun !== HOLD.n) { HOLD.A.set(cg[0], cg[1], cg[2]); HOLD.hasA = true; HOLD.aSun = HOLD.n; HOLD.nA++; }
  }
  // snapA: render_world's snapToTexels (lookAt's basis: x = up x L, y = L x x), counted from the anchor - and on the light's axis too
  const _aR = _t ? new THREE.Vector3() : null, _aU = _t ? new THREE.Vector3() : null, _aUp = _t ? new THREE.Vector3() : null;
  function snapA(T, half, size, sun) {
    const texel = 2 * half / size, A = HOLD.A;
    _aUp.set(0, 1, 0); if (Math.abs(sun.y) > 0.999) _aUp.set(0, 0, 1);
    _aR.crossVectors(_aUp, sun).normalize(); _aU.crossVectors(sun, _aR);
    const a = (T.x - A.x) * _aR.x + (T.y - A.y) * _aR.y + (T.z - A.z) * _aR.z, b = (T.x - A.x) * _aU.x + (T.y - A.y) * _aU.y + (T.z - A.z) * _aU.z;
    const c = (T.x - A.x) * sun.x + (T.y - A.y) * sun.y + (T.z - A.z) * sun.z;   // (and along the light: a sub-texel creep must not move the depth range either)
    // rebuilt FROM the anchor (not T plus a correction): every point on one texel gives the same bits
    return T.copy(A).addScaledVector(_aR, Math.round(a / texel) * texel).addScaledVector(_aU, Math.round(b / texel) * texel).addScaledVector(sun, Math.round(c / texel) * texel);
  }
  // fitCraft: the craft's cascade (G1005) - its half-width the craft's sphere round the CG (the pose carried from the
  // frame before: the margin covers a frame's travel), grown so the sun's penumbra at this slant needs at most
  // radiusMax texels (tx >= slant x penumbra / (2 radiusMax + 1)); re-fitted only on a 20 % change (a new half re-snaps
  // the grid: a still aeroplane must keep its texels). The same up-sun reach and depth law as the 60 m box.
  const _c1 = (typeof THREE !== 'undefined' && THREE.Vector3) ? new THREE.Vector3() : null;
  function fitCraft(cg, sun, slant, sy, snap) {
    let H = S.half;
    C1.fitR = Infinity;   // B2: the craft's own disc in the cascade (its sphere + its centre's offset), Infinity while unknown
    if (S.craft && craftPose && S.craftR > 0) {
      _c1.copy(craftC).applyMatrix4(craftPose.matrixWorld);
      const off = Math.hypot(_c1.x - cg[0], _c1.y - cg[1], _c1.z - cg[2]);
      C1.fitR = S.craftR + off;
      const fit = S.craftR + off + S.fitMargin, pen = slant * S.penumbra * S.size * craftK() / (2 * S.penFitTx);   // G1410: grown for the penumbra only past penFitTx texels (at height) - at the stand the craft's own sphere
      H = Math.min(S.half, Math.max(S.fitMin, fit, pen));
    }
    if (!(C1.H > 0) || H > C1.H || H < 0.8 * C1.H) C1.H = Math.min(S.half, H * 1.1);
    const Hh = C1.H, reach = 2 * S.half, cam = C1.cam;
    _c1.set(cg[0], cg[1], cg[2]);
    if (snap) snap(_c1, Hh, S.size * craftK(), sun);
    C1.tgt.copy(_c1); C1.pos.set(_c1.x + sun.x * reach, _c1.y + sun.y * reach, _c1.z + sun.z * reach);
    // the window: from the light to just past the craft's own ground shadow (the CG's slant + the craft's sphere and a
    // 10 m relief + half the height, along the sun) - the cascade's FAR PLANE too, so its draw culls to what can matter
    // (the 330 m column drew every near caster along the sun: +1.2 ms at the stand with the walk unpruned); the lookup's
    // z window (uNearQ) is the same range, in the cascade's shadow-coordinate z - three's ortho z, biased as its matrix does
    C1.dir.set(sun.x, sun.y, sun.z);
    const dB = reach + slant + (S.craftR + S.windowRelief + 0.5 * Math.max(0, slant * sy)) / sy;
    const far = Math.max(reach + 2 * Hh + 10, dB);
    if (cam.right !== Hh || Math.abs(cam.far - far) > 0.05 * far) {
      cam.left = -Hh; cam.right = Hh; cam.top = Hh; cam.bottom = -Hh; cam.near = 1; cam.far = far; cam.updateProjectionMatrix();
    }
    C1.dB = Math.min(cam.far, dB);
    const e = cam.projectionMatrix.elements, zOf = d => { const z = -e[10] * d + e[14]; return cam._reversedDepth ? z : z * 0.5 + 0.5; };
    const zA = zOf(cam.near), zB = zOf(C1.dB);
    nearWindow[0] = Math.min(zA, zB) - 1e-4; nearWindow[1] = Math.max(zA, zB) + 1e-4;
    const tx = 2 * Hh / (S.size * craftK());
    nearScalars[1] = -S.biasTx * tx / (cam.far - cam.near);
    nearScalars[2] = Math.max(1, Math.min(S.radiusCraft, (slant * S.penumbra / tx - 1) / 2));
    nearScalars[3] = S.normalBiasTx * tx;
    // G1359: the craft's own receivers - the bias grows with the slope (what the kernel reaches across a grazing skin,
    // (0.5 radius + 1) texels x tan, over the base bias's own texels), the normal offset with 1 - N.L
    nearWindow[2] = S.slopeK * (0.5 * nearScalars[2] + 1) / Math.max(0.1, S.biasTx);
    nearWindow[3] = S.normalGraze;
    S.craftHalf = Hh;
  }
  // ---- BOX-CRAFT (B2; * Garage, 28 Dec 2026 - A0 for the user's 30 fps on the 3080, plans/PLANE-DRAWING-LIST-2026-12-28.md) --
  // The 60 m box (viewport 1) drew the craft's group whole (S.boxCraft, pruneBox above) for ONE reader: a receiver in the
  // craft's shadow column DEEPER than the cascade's window (C1.dB) - the lookup sends it to the box. Every other receiver
  // of the craft's shadow reads the cascade (its square holds the craft's sphere: the whole column, sideways). So the box
  // needs the craft only while such a receiver can exist, and boxCheck() asks the ground along the column:
  //   THE CRAFT INSIDE THE CASCADE: its disc (C1.fitR: its sphere + its centre's offset) within the lookup's square (in1's 1 %
  //     inset each side, BC.edgeK) with the box's PCF reach and a texel's snap to spare (BC.edgeM) - else ('wide') kept: a
  //     receiver in that edge band reads the box, and a craft wider than S.half overflows the cascade.
  //   THE COLUMN, WIDENED: the cascade's square grown by BC.moveM on every side, walked down-sun from BC.moveM short of the
  //     window's far plane to BC.moveM past the box's own far plane - so the verdict holds while the cascade's target stays
  //     within BC.moveM of where it was asked (and its half, window and box depth within the same, the held sun unturned).
  //   THE RAYS: BC.n x BC.n at most BC.lat m apart across it, stepped BC.step m down-sun. The craft stays OUT of the box only
  //     if every ray, all the way, is under the GROUND (terrainH - BC.margin: BC.margin covers the drawn ground's own
  //     departure from terrainH and the pavement's tuck; the carved bed under a lake or the sea counts too - a ray under the
  //     water but over its bed would meet the bed, seen through the water, so the water never shelters it),
  //     or under the world's floor (the lowest ground there is: the island's DEM minimum less BC.floorPad, from render_world).
  //   THE COST: sliced, BC.budget surface reads a frame; until a walk has finished, the craft is IN the box, as before; a
  //     ray still above the floor after BC.maxSteps steps keeps it in too. A verdict that changes redraws the map (due).
  // Objects stand on the ground, so a column under the ground meets none of them either (buildings, trees, props, aircraft).
  // The walk SAMPLES the ground (BC.step along, BC.lat across): the GPU pair (texel by texel where a receiver reads) proves it. On a flat field the box then draws
  // its near casters alone - the craft's shadow triangles and depth draws once a redraw instead of twice - and its texels
  // differ only under the craft, where no receiver reads them.
  // Dials: ?boxcraft=1 (or S.boxCraftAuto = false): the craft in the box always, as before; window.SHADOW_NEAR.BC the counts.
  const BC = { n: 5, lat: 4, step: 2, margin: 2, maxSteps: 160, moveM: 4, budget: 240, floor: -Infinity, floorPad: 5, edgeK: 0.025, edgeM: 0.25,
               need: true, cur: null, pend: null, checks: 0, done: 0, reads: 0, out: 0, kept: 0, why: 'start' };
  S.boxCraftAuto = !(typeof location !== 'undefined' && /[?&]boxcraft=1(?:&|$)/.test(location.search || ''));
  // render_world: the world's floor - its lowest ground (an island's DEM minimum), -Infinity where unknown (no ray then ends early)
  const setFloor = floor => { BC.floor = Number.isFinite(floor) ? floor - BC.floorPad : -Infinity; BC.cur = BC.pend = null; BC.floorIn = floor; };
  // the column now: the cascade's target, its half, the window's and the box's far planes (down-sun of the target), the sun held
  function bcNow(L) {
    const sun = C1.dir, T = C1.tgt;
    const bT = L.target.position;
    return { T: [T.x, T.y, T.z], H: C1.H, tB: C1.dB - 2 * S.half,
             tF: L.shadow.camera.far - 2 * S.half - ((bT.x - T.x) * sun.x + (bT.y - T.y) * sun.y + (bT.z - T.z) * sun.z), sunN: HOLD.n, s: [sun.x, sun.y, sun.z] };
  }
  // a walk covers the column now while its target is within `m` of the one it was asked at (half, window, box depth alike)
  const bcHolds = (W, c, m) => !!W && Math.hypot(c.T[0] - W.c.T[0], c.T[1] - W.c.T[1], c.T[2] - W.c.T[2]) <= m && c.H <= W.c.H
    && Math.abs(c.tB - W.c.tB) <= m && Math.abs(c.tF - W.c.tF) <= m && c.sunN === W.c.sunN;
  function bcWalk(c) {
    const s = c.s, up = Math.abs(s[1]) > 0.999 ? [0, 0, 1] : [0, 1, 0], M = BC.moveM;
    const R = [up[1] * s[2] - up[2] * s[1], up[2] * s[0] - up[0] * s[2], up[0] * s[1] - up[1] * s[0]], rl = Math.hypot(R[0], R[1], R[2]);
    R[0] /= rl; R[1] /= rl; R[2] /= rl;
    const U = [s[1] * R[2] - s[2] * R[1], s[2] * R[0] - s[0] * R[2], s[0] * R[1] - s[1] * R[0]];
    const Q = c.H + M, n = Math.max(BC.n, Math.ceil(2 * Q / BC.lat) + 1);
    BC.checks++;
    return { c, R, U, Q, n, t0: c.tB - M, t1: c.tF + M, i: 0, j: 0, t: c.tB - M, steps: 0, verdict: null };
  }
  // walk on, BC.budget surface reads at most; the verdict once every ray has ended: 'out' | 'receiver' | 'long'
  function bcStep(W) {
    const hAt = AIM.hAt, fl = BC.floor, s = W.c.s, o = W.c.T;
    let left = BC.budget;
    while (left > 0 && W.verdict === null) {
      if (W.i >= W.n) { W.verdict = 'out'; break; }
      const a = -W.Q + 2 * W.Q * W.i / (W.n - 1), b = -W.Q + 2 * W.Q * W.j / (W.n - 1), tt = Math.min(W.t, W.t1);
      const x = o[0] + a * W.R[0] + b * W.U[0] - tt * s[0], y = o[1] + a * W.R[1] + b * W.U[1] - tt * s[1], z = o[2] + a * W.R[2] + b * W.U[2] - tt * s[2];
      if (tt >= W.t1 || y < fl) { W.j++; if (W.j >= W.n) { W.j = 0; W.i++; } W.t = W.t0; W.steps = 0; continue; }   // the ray ends: the box's depth, or under the floor
      const h = hAt(x, z); BC.reads++; left--;
      if (!(y < h - BC.margin)) { W.verdict = 'receiver'; break; }                            // (a NaN ground keeps the craft too)
      W.t += BC.step;
      if (++W.steps > BC.maxSteps) { W.verdict = 'long'; break; }
    }
    if (W.verdict !== null) { BC.done++; if (W.verdict === 'out') BC.out++; else BC.kept++; }
    return W.verdict;
  }
  // boxCheck(L), from place(): does the box need the craft this frame? The finished walk (cur) answers while it covers the
  // column; a new one (pend) is begun at half that reach, so a taxiing aeroplane is always covered by a finished walk
  function boxCheck(L) {
    if (!S.boxCraftAuto || !AIM.hAt || !C1.cam || !L || !L.shadow || !L.target) { BC.need = true; BC.cur = BC.pend = null; BC.why = !S.boxCraftAuto ? 'dial' : 'no ground'; return true; }
    // the craft wholly inside the cascade's LOOKUP square (in1: 1 % inset each side), with the box's PCF reach and a texel's
    // snap to spare: else a receiver in that edge band (or past a craft wider than S.half) reads the box's craft - keep it
    if (!(C1.fitR + BC.edgeK * C1.H + BC.edgeM <= C1.H)) { BC.need = true; BC.cur = BC.pend = null; BC.why = 'wide'; return true; }
    const c = bcNow(L), M = BC.moveM;
    if (BC.pend && !bcHolds(BC.pend, c, M)) BC.pend = null;                                    // outrun before it finished
    if (!BC.pend && !bcHolds(BC.cur, c, M / 2)) BC.pend = bcWalk(c);
    if (BC.pend && bcStep(BC.pend) !== null) { BC.cur = BC.pend; BC.pend = null; }
    const ok = bcHolds(BC.cur, c, M);
    BC.need = !(ok && BC.cur.verdict === 'out'); BC.why = ok ? BC.cur.verdict : 'walking';
    return BC.need;
  }
  // the drawn aeroplane's sphere centre as [x, y, z] (render_world's far strip, the A/B), or null
  function drawnPoint() { return drawnCentre() ? [_aimP.x, _aimP.y, _aimP.z] : null; }
  // ---- G1080 SHADOW-EYES: THE LIVE A/B (?shadoweyes=1) ------------------------------------------------------------------
  // The user's eye decides (B11-EYES' method: one thing switched at a time, live, while taxiing - a still frame or a lossy
  // video cannot show a flicker). A label names the configuration; the top-row digits switch it (window.SHEYES(n) too).
  // Every configuration is the shipped state with ONE change; 1 is the state before G1080.
  const EYES_TEXT = {
    0: 'SHIPPED - both G1080 fixes: the aeroplane out of the world far map, its crisp shadow aimed at the drawn aeroplane',
    1: 'AS BEFORE G1080 - the aeroplane also drawn in the far map (the soft trailing halo), the crisp shadow aimed at the sim CG / the camera',
    2: 'THE SOFT HALO BACK - the aeroplane drawn in the far map again (0 without the soft-shadow fix)',
    3: 'CONTACT SHADOW OFF - the soft blobs under the tyres and the body blob (A6-GROUND G1002) gone (otherwise 0)',
    4: 'THE HALO AT 30 HZ - the aeroplane in the far map, the far map drawn every frame (key 4 of the first A/B)',
    5: 'THE AIM FIX ALONE - the crisp shadow aimed at the drawn aeroplane, the aeroplane still in the far map',
    6: 'FAR MAP OFF (diagnostic) - no world shadow at all: trees, houses gone; the own maps of the craft alone',
    7: 'CRAFT CASCADE OFF (diagnostic) - the craft in the 60 m box (6 cm texels): what "blurry" looks like',
    8: 'CONTACT OFF + FAR EVERY FRAME (otherwise 0)',
  };
  const EYES = { on: false, cfg: 0, box: null, base: null, info: '' };
  function eyesBase() {
    const W = window, CS = W.CONTACT_SHADOW, SR = W.SHADOW_RATE;
    return { aim: true, farHide: true, craft: S.craft, contact: CS ? CS.S.on : true, every: SR ? SR.every : 2, far: true };
  }
  function eyes(n) {
    if (typeof window === 'undefined') return '';
    n = n | 0; if (!EYES_TEXT[n]) return 'configurations: ' + Object.keys(EYES_TEXT).join(' ');
    const W = window, CS = W.CONTACT_SHADOW, SR = W.SHADOW_RATE, WF = W.WORLD;
    if (!EYES.base) EYES.base = eyesBase();
    const B = EYES.base, c = Object.assign({}, B);
    if (n === 1) { c.aim = false; c.farHide = false; }
    if (n === 2 || n === 4 || n === 9) c.farHide = false;
    if (n === 5) c.farHide = false;
    if (n === 3 || n === 8) c.contact = false;
    if (n === 4 || n === 8) c.every = 1;
    if (n === 6) c.far = false;
    if (n === 7) c.craft = false;
    S.farHide = c.farHide;
    S.aimDrawn = c.aim; S.craft = c.craft;
    if (!c.craft) C1.H = 0;   // (refit now)
    if (CS) CS.S.on = c.contact;
    if (SR) { SR.every = c.every; SR.n = 0; }
    if (WF && WF.sun && WF.sunw) {
      const want = c.far && WF.sunw.on;
      WF.sun.shadow.camera.layers.set(want ? FAR_LAYER : (WF.sunw.EMPTY || 31));
      WF.sun.shadow.needsUpdate = true;
    }
    EYES.cfg = n;
    eyesBox();
    return n + ': ' + EYES_TEXT[n];
  }
  function eyesBox() {
    if (typeof document === 'undefined' || !document.body) return;
    let d = EYES.box;
    if (!d) {
      d = EYES.box = document.createElement('div');
      d.style.cssText = 'position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:99999;pointer-events:none;max-width:80vw;text-align:center;' +
        'font:600 15px/1.35 system-ui,sans-serif;color:#fff;background:rgba(0,0,0,.72);padding:8px 14px;border-radius:6px;white-space:normal';
      document.body.appendChild(d);
    }
    d.textContent = 'SHADOW-EYES  ' + EYES.cfg + '  -  ' + EYES_TEXT[EYES.cfg] + '     [keys 0-8]' + (EYES.info ? '   ' + EYES.info : '');
  }
  function eyesInit() {
    if (typeof window === 'undefined' || typeof location === 'undefined' || !/[?&]shadoweyes=1/.test(location.search || '')) return;
    EYES.on = true;
    window.SHEYES = eyes;
    window.addEventListener('keydown', e => {
      const m = /^Digit(\d)$/.exec(e.code || '');
      if (!m || e.ctrlKey || e.altKey || e.metaKey || !EYES_TEXT[+m[1]]) return;
      const t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      e.preventDefault(); e.stopPropagation();
      eyes(+m[1]);
    }, true);
    const up = () => { if (document.body) eyesBox(); else setTimeout(up, 500); };
    up();
    // the frame pacing beside the label (the last 60 rendered intervals): the mean, and the share of intervals that differ
    // from the one before by a refresh or more - the judder an uneven every-2nd-frame far map could cause
    setInterval(() => {
      const P = window.FLYDIY_PACE, h = P && P.recent ? P.recent() : null;
      if (!h || h.length < 10) return;
      const a = h.slice(-60); let odd = 0; for (let i = 1; i < a.length; i++) if (Math.abs(a[i] - a[i - 1]) > 8) odd++;
      EYES.info = '| frames ' + (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1) + ' ms, uneven ' + Math.round(100 * odd / (a.length - 1)) + ' %';
      eyesBox();
    }, 500);
  }
  // ---- G1080 THE SOFT TRAILING SHADOW: THE AEROPLANE OUT OF THE WORLD'S FAR MAP -----------------------------------
  // The user (2026-09-29): "the soft shadow that trails the clean, crisp shadow ... the soft, still flickery soft shadow".
  // Their live A/B: only drawing the far map every frame changed it. The cause: THREE'S SHADOW WALK TESTS AN OBJECT'S
  // LAYERS AGAINST THE MAIN CAMERA, not the shadow camera (r186 WebGLShadowMap: renderObject(object, camera,
  // shadowCamera, ...) -> object.layers.test(camera.layers)), and every object shares layer 0 with the main camera - so the
  // layer scheme above (FAR_LAYER on the far map's camera, the craft off it since G601 / G650) never filtered a single
  // caster in any shadow pass. The aeroplane was in the world's 1 km map all along: a 0.2-1 m texel copy, drawn every 2nd
  // frame (render_world SHADOW_RATE) - a soft halo round the crisp shadow, a frame behind, blinking at 15 Hz. Measured
  // (tools/_sheyes_night.js B, paused, the far map drawn every frame): hiding the aeroplane from the far map's pass alone
  // changes 43 279 pixels round the wing and tail shadow (the halo); the control pair, 8.
  // Now the craft's top group is HIDDEN while the far map draws: the far light's updateMatrices (three calls it right
  // before that light's walk, and only on a frame that draws it) hides it; the near light's (next in the same pass - the
  // scene's order: render_world adds the sun first) and follow() show it again. Only while the near map is live: with it
  // off the craft's shadow IS the far map's (apply()).
  //
  // G1126 THE FAR MAP MEANT EMPTY. The same walk made G655's 'near' tier a no-op too: worldShadow false puts the far
  // camera on an EMPTY layer (render_world SUNW.EMPTY; the A/B's 6 the same) to draw nothing, and the pass drew the whole
  // world, once, into a 256^2 map over the far box (0.8-4 m texels) that then stood where it was drawn. Now a far camera
  // without FAR_LAYER walks nothing: every top-level child of the scene hidden for that pass (only while the renderer's
  // pass is hooked - the hook shows them again). With FAR_LAYER on, the far map's scheme is "everything but the craft"
  // (render_world nearWatch puts FAR_LAYER on every object that joins the scene), which is the walk less the craft's hide.
  const FARH = { hid: null, n: 0, L: null, all: [], empty: 0 };
  function farUnhide() { if (FARH.hid) { FARH.hid.visible = true; FARH.hid = null; } const a = FARH.all; for (let i = 0; i < a.length; i++) a[i].visible = true; a.length = 0; }
  function farLight(Lf) {
    if (!Lf || !Lf.shadow || FARH.L === Lf) return;
    FARH.L = Lf;
    const sh = Lf.shadow, um = sh.updateMatrices;
    sh.updateMatrices = function () {
      if (S.farEmpty && HOOK.on && C1.scene && !FARH.all.length && this.camera && !this.camera.layers.isEnabled(FAR_LAYER)) {   // G1126: an empty layer - nothing casts
        const ch = C1.scene.children;
        for (let i = 0; i < ch.length; i++) { const c = ch[i]; if (c.visible && !c.isLight) { c.visible = false; FARH.all.push(c); } }
        FARH.empty++;
      } else if (S.farHide && S.on && madeL && madeL.visible && madeL.castShadow && craftGroup && C1.scene) {
        let top = craftGroup; while (top.parent && top.parent !== C1.scene) top = top.parent;
        if (top.parent === C1.scene && top.visible) { top.visible = false; FARH.hid = top; FARH.n++; }
      }
      return um.apply(this, arguments);
    };
  }
  const API = { S, pcf, C1, AIM, BC, setFloor, boxCheck, EYES, FARH, HOOK, PARKSH, POSED, posed, HOLD, CACHE, due, layout, NEAR_LAYER, FAR_LAYER, CRAFT_LAYER, install, inject, make, tag, tagCraft, follow, aim, aimPoint, drawnPoint, farLight, hook, eyes, apply, setNear, unprune, get installed() { return installed; } };
  if (typeof window !== 'undefined') { window.SHADOW_NEAR = API; API.install(); eyesInit(); }
  return API;
})();
