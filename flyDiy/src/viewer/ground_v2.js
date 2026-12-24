// ===========================================================================
// THE GROUND, v2 (WS-216, the user 4 Dec: the ground shader "has a disproportionate impact") - the island ground's
// program rebuilt in stages, each DORMANT until * Perf Lead measures it and the user sees it in game. The plan, its
// numbers and its ladder: flydiy-notes/lanes/WORLD.md "WS-216 ground shader v2".
// ===========================================================================
// WHY: the splat (splat_ground.js) decides everything PER PIXEL every frame - a 5 x 5 code vote (25 texelFetch on a
// border), then per voted type x per set x 3 hex taps x 2 arrays (colour + height, normal + rough), twice in the
// near / far band, three times on a triplanar face. lean 2.8-5.4 ms of the ground's own GPU time at 1080p on a 3080,
// the full programs 3.5-7.4, plain ~0.75 (GROUND-COST G2075-G2078).
// THE RULE: bake or table what does not change per frame; one set per pixel until a stage pays for more.
//
// S0 (this file, today): ALPHA-SPLAT TO PLAIN COLOURS, ONE TEXTURE, HEX, SMALL TEXTURES
//   - the weights: a 2 x 2 BILINEAR of the code grid (4 texelFetch on uGPackB; 1 on a one-code cell - bit 7, the
//     window is one code), the splat's own position jitter (splatWobble) keeping the borders ragged. No 5 x 5 vote.
//   - the colour: a per-code PLAIN COLOUR table (uV2Col) baked on the CPU - each code's near set's mean as the splat
//     grades it (splat_ground gradedMean: the gain x the imagery's normalisation, the saturation, the forest floor's
//     grass pull, the hue turn), the derived codes (cliff, old forest, dense scrub) blended by their splits, the bank
//     (17, slot 1) by the carved bank's slope ramp in ALU. The macro (the lit stack) tints it as the splat does.
//   - ONE texture: the DOMINANT code's single set, hex-tiled (3 taps), read one mip down (uV2K.x = 1: the cooked
//     512 sets' 256 px level - no new asset), applied as the texel over its set's mean (luminance: the grain, not a
//     colour), faded out where a tile spans a few pixels and across a border (where the dominant code changes, the
//     2 x 2 quad's derivatives would mix two scales: the grain is off there anyway). No normal array, no roughness:
//     the ring's material is lit as the plain ground's is.
//   - one projection a pixel: the facet's dominant plane (top, or the side it faces) - no triplanar sum.
//   NOT IN S0 (named, each a later stage's): the normals and roughness (S1), the second code's set (S2; the pools: WS-364, stage 2, below),
//   the far sets and the near / far band (S3), a type's 2nd / 3rd sets, the per-texel recolour, R1's rock (S4), the
//   beach's sea-facing turn, the wet margins of the banks.
//
// WHAT THIS FILE OWNS
//   GROUND_V2.uniforms()                    the uV2* uniforms (splat_ground make() merges them into its own: one
//                                           uniforms object for every ground program, G1531)
//   GROUND_V2.fill(U, R, LIB, gradedMean, SETS, BANK, BANK_SLOT)  the colour table from the splat's recipe (push())
//   GROUND_V2.glslCommon(stage, G)          the helpers, spliced where the splat's glslCommon goes (G: GROUND_FIELDS, stage 1's noise)
//   GROUND_V2.glslMap(stage)                the call, spliced where the splat's glslMap goes (under the apron skip)
//   GROUND_V2.stageOf(search)               ?ground=v2s<N> -> N, else -1 (the strip 'v2s<N>' does the same live)
// THE HOOK (render_world islandGroundHookFor) splices this text in place of the splat's when the splat's api.v2() >= 0,
// keyed ':v2s<N>' apart. THE SHADER'S RULES are the splat's (GATE SPLAT 3b holds them for this text): implicit texture()
// on the array (textureGrad / textureLod on a sampler2DArray is an fxc INTERNAL ERROR under ANGLE/D3D), no local arrays
// (indexable temps spill to memory on D3D), no loop, few call sites, no ?: on a struct, the colour decoded in the shader.
'use strict';
const GROUND_V2 = (() => {
  const NCODE = 17;   // = splat_ground's NCODE: the per-code uniform arrays' width (17 the bank rides slot 1)
  // 0 = S0.1 (TERRAIN STEP 1, 'quick'); 1 = S0.2 (TERRAIN STEP 2's first piece, 'quick+': the user 9 Dec, "the plain green is
  // still looking odd ... the little patches breaking the full uniformity") - the splat's own breakup on the plain colours:
  // each code's sets mixed per pixel by the fields' mask (28b mixK, today's period / bias / sharpness) and its hue /
  // brightness vary (28b shade, today's uSVary), both noise in registers - no fetch more than S0.1
  // 2 = S0.3 ('textured', the user 9 Dec: "what's the best we can do with textures? ... we need to have a level doing that"):
  // stage 1 with the dominant set's texture worn in COLOUR, not its luminance alone - the same 3 fetches at the 256 px level,
  // the texel over its set's mean rgb (uV2Set.w packs the mean's chroma), so the plain colour stays the area's mean and the
  // texture's own colours (the moss in the gravel, the needles on the floor) show near
  // THE BOG'S PONDS (WS-364, the user's pictures of 16 Dec: whole ponds beside HOME were dry meadow on 'textured'): stage 2 draws them as the splat
  // does - the same mask (gfPoolAt, its edge and margin with the distance, the level-place ramp), the same still water, the same 0.03 gloss - on the
  // pixel's share of muskeg (3) and scrub (7; not its dense part, 14, nor the bank). Registers only, no fetch. Stages 0 and 1 have none yet
  const POOLS = [2];
  const STAGES = [0, 1, 2];
  // the set mean's chroma (rgb over its luminance; g follows from the luminance) packed in one float: r8 x 256 + b8, 4 / 255 a step
  const chromaPack = c => { const l = Math.max(1e-4, lumOf(c)), q = v => Math.max(0, Math.min(255, Math.round(v / l * 63.75))); return q(c[0]) * 256 + q(c[2]); };
  const lumOf = c => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];   // = the hook's gLuma: the texel over this mean is 1 on average
  // THE MASK NOISE FROM A TEXTURE (Plateau 30, 23 Dec - the 1060 probe at w15: stage 1's two mask noises were ~2.4 of its ~3.3 ms over
  // stage 0 - 4 x 4 octaves x 4 integer hashes a pixel). The same noise (28b's gfMixNoise: its hash, its octaves, its weights) BAKED ON
  // THE GPU by the shader's own functions (a CPU copy of a GPU noise does not match), over K x K of its units with each octave's lattice
  // wrapped (N x K cells: the texture tiles seamlessly - a code's period x K, 0.5-1.5 km on the island); read at the pixel's (u, w)
  // / K at level 0 (no mips: the same detail at every distance, as the noise drawn). R x R half floats, one channel: R 1024 = 2 MiB,
  // ~2.7 texels a cell of the finest octave (6 % of the sum), linear between them. Behind ?v2noise=1 until the A/B (off: the text as it was)
  // THE VARY'S NOISE FROM A TEXTURE too (item 2: the vary - 28b gfShade's 4 value noises, 16 hashes - and its hue turn were ~0.8 ms at w15):
  // one gfVnoise wrapped every P cells, 8 texels a cell (P 64: 512^2 half floats, 0.5 MiB), read where gfShade read it - the function's
  // own text with gfVnoise( -> v2VN( (so its octaves, offsets and weights stay 28b's). Behind ?v2vary=1, apart from ?v2noise=1
  // LAZY COLOUR (item 4a, A0 24 Dec; ?v2lazy=1 until the 1060 A/B): stage 1's colour block computes only what the pixel keeps - the bank's
  // row (v2C(1)) once a pixel and only where bank > 0 (it was one a slot everywhere: mix(a, b, 0) is a), a derived code's row (12 / 13 / 14)
  // only where its split is over 0 (and its own alone at 1), the near or far triple alone outside the detail band (gV2fb 0 / 1). The
  // arithmetic kept is the same; off, the text is as it was
  const NOISE = { on: false, K: 8, R: 1024, tex: null, vary: false, P: 64, RV: 512, vtex: null, ms: 0, lazy: false, hoist: false };
  try { NOISE.on = /[?&]v2noise=1(&|$)/.test(location.search); NOISE.vary = /[?&]v2vary=1(&|$)/.test(location.search); NOISE.lazy = /[?&]v2lazy=1(&|$)/.test(location.search); NOISE.hoist = /[?&]v2lazy=2(&|$)/.test(location.search); } catch (e) {}
  const BKV = '\n  float bkV(float px, float pz, int P){   // gfVnoise, the lattice wrapped every P cells\n' +
    '    int iu = int(floor(px)), iw = int(floor(pz)); float tu = px - float(iu), tw = pz - float(iw);\n' +
    '    tu = tu * tu * (3.0 - 2.0 * tu); tw = tw * tw * (3.0 - 2.0 * tw);\n' +
    '    int a0 = ((iu % P) + P) % P, b0 = ((iw % P) + P) % P, a1 = (a0 + 1) % P, b1 = (b0 + 1) % P;\n' +
    '    float a = gfHash2(a0 + 16384, b0 + 16384), b = gfHash2(a1 + 16384, b0 + 16384), c = gfHash2(a0 + 16384, b1 + 16384), d = gfHash2(a1 + 16384, b1 + 16384);\n' +
    '    return (a + (b - a) * tu) + ((c + (d - c) * tu) - (a + (b - a) * tu)) * tw;\n  }\n';
  // one R x R half-float texture, tiling, filled by a fragment body over vUv (0..1) on the GPU; null if it cannot be made
  const bakeTex = (renderer, G, R, name, body) => {
    const rt = new THREE.WebGLRenderTarget(R, R, { type: THREE.HalfFloatType, format: THREE.RedFormat, depthBuffer: false, stencilBuffer: false,
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: false });
    rt.texture.name = name;
    const mat = new THREE.RawShaderMaterial({ userData: { progOwner: 'terrain / ground v2 / noise bake (once)' }, glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false,
      vertexShader: 'in vec3 position; out vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: 'precision highp float; precision highp int; in vec2 vUv; out vec4 oC;\n' + G.glsl + BKV + '  void main(){ ' + body + ' }' });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); quad.frustumCulled = false;
    const sc = new THREE.Scene(); sc.add(quad); const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const old = renderer.getRenderTarget(), oldAuto = renderer.autoClear;
    try { renderer.setRenderTarget(rt); renderer.autoClear = false; renderer.render(sc, cam); }
    catch (e) { console.warn('ground v2: ' + name + ' did not bake', e); rt.dispose(); NOISE.why = String(e); return null; }
    finally { renderer.setRenderTarget(old); renderer.autoClear = oldAuto; mat.dispose(); quad.geometry.dispose(); }
    return rt.texture;
  };
  const noiseBake = (renderer, U, G) => {
    if (!(NOISE.on || NOISE.vary) || !renderer || !U || !G || !G.glsl || !G.C || !G.C.mix) { NOISE.on = NOISE.vary = false; return null; }
    if (NOISE.tex || NOISE.vtex) { U.uV2Noise.value = NOISE.tex; U.uV2VNoise.value = NOISE.vtex; return NOISE.tex || NOISE.vtex; }
    const ex = renderer.extensions;   // a half-float target must be renderable, else the noise stays drawn by the ALU (both off before any link)
    if (!ex || !(ex.has('EXT_color_buffer_float') || ex.has('EXT_color_buffer_half_float'))) { NOISE.on = NOISE.vary = false; NOISE.why = 'no half-float target'; return null; }
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now(), C = G.C.mix, K = NOISE.K;
    if (NOISE.on) {
      const oct = C.oct.map(([N, k, du, dw]) => k.toFixed(4) + ' * bkV(u * ' + N.toFixed(1) + ' + ' + du.toFixed(4) + ', w * ' + N.toFixed(1) + ' + ' + dw.toFixed(4) + ', ' + Math.round(N * K) + ')').join(' + ');
      NOISE.tex = bakeTex(renderer, G, NOISE.R, 'ground v2: mask noise', 'float u = vUv.x * ' + K.toFixed(1) + ', w = vUv.y * ' + K.toFixed(1) + '; oC = vec4((' + oct + ') / ' + C.norm.toFixed(4) + ', 0.0, 0.0, 1.0);');
      if (!NOISE.tex) NOISE.on = false; U.uV2Noise.value = NOISE.tex;
    }
    if (NOISE.vary) {
      NOISE.vtex = bakeTex(renderer, G, NOISE.RV, 'ground v2: vary noise', 'oC = vec4(bkV(vUv.x * ' + NOISE.P.toFixed(1) + ', vUv.y * ' + NOISE.P.toFixed(1) + ', ' + NOISE.P + '), 0.0, 0.0, 1.0);');
      if (!NOISE.vtex) NOISE.vary = false; U.uV2VNoise.value = NOISE.vtex;
    }
    NOISE.ms = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;
    return NOISE.tex || NOISE.vtex;
  };

  // the uniforms: x the code's plain colour (linear rgb) + w its set's layer (-1: none) | its set's tile (m), its set's
  // RAW mean luminance (the texel over it is the grain), its orientation (1: the beach, tiled plainly), 0 | the knobs
  const uniforms = () => {
    const V4 = (x, y, z, w) => new THREE.Vector4(x, y, z, w);
    return {
      uV2Noise: { value: null },   // (NOISE: the baked mask noise, set by noiseBake)
      uV2VNoise: { value: null },  // (NOISE: the vary's value noise, set by noiseBake)
      uV2Col: { value: Array.from({ length: NCODE }, () => V4(0.2, 0.2, 0.2, -1)) },
      // S0.1 (the user 8 Dec: "S0 turns a lot of the green into brown"): the code's FAR colour - its far sets as the splat's
      // far tier draws them (rgb; w unused), crossed from uV2Col over the splat's detail band (uSDist.x .. y)
      uV2Far: { value: Array.from({ length: NCODE }, () => V4(0.2, 0.2, 0.2, 0)) },
      uV2Set: { value: Array.from({ length: NCODE }, () => V4(1, 0.2, 0, 0)) },
      // x the mip bias over the splat's (1 = the 256 px level), y the grain's strength, z / w the tile's span in pixels
      // where the grain fades in (none under z, whole from w), so a tile of a few pixels costs no fetch
      uV2K: { value: V4(1, 1, 4, 10) },
      // FAR-DETAIL (WS-392, the user 19 Dec: "drops detail far too quickly, and we end up with visible plain colours"): past the
      // distance where a tile is small on the screen the same texture goes on at 4 x its size, then 16 x ... two sizes crossed, so a
      // tile always spans some pixels. x on / off, y the pixels a tile spans at least (pixE below), z the strength kept on the larger sizes, w the largest size (a power of 4)
      uV2O: { value: V4(1, 64, 1.35, 4) },
      uV2On: { value: 0 },   // the splat's R.on: off = the stack alone (F8's splat switch)
      // S0.2: each code's sets as the splat resolves them (near: uSMatA under uSNearN; far: uSMatF, an absent far set its
      // near one, under uSFarN) - rgb the set's graded mean, w 1 when the set is drawn (A's always, -1 for no code)
      uV2NA: { value: Array.from({ length: NCODE }, () => V4(0.2, 0.2, 0.2, -1)) },
      uV2NB: { value: Array.from({ length: NCODE }, () => V4(0.2, 0.2, 0.2, 0)) },
      uV2NC: { value: Array.from({ length: NCODE }, () => V4(0.2, 0.2, 0.2, 0)) },
      uV2FA: { value: Array.from({ length: NCODE }, () => V4(0.2, 0.2, 0.2, -1)) },
      uV2FB: { value: Array.from({ length: NCODE }, () => V4(0.2, 0.2, 0.2, 0)) },
      uV2FC: { value: Array.from({ length: NCODE }, () => V4(0.2, 0.2, 0.2, 0)) },
    };
  };

  // THE COLOUR TABLE: the splat's recipe through its own grading (gradedMean - the same numbers meanAt hands the grass
  // field), one row per shader slot (the bank's row 17 in slot 1, as splat_ground push() does)
  // S0.1: a code's colour is no longer its FIRST set alone. The splat draws the A | B pair by the fields' mask (28b mixK)
  // when its near blend has more than one set (uSNearN; the 'lean' ground row has one), and its far tier draws the FAR
  // sets (uSFarN the same) - the moor's (7) mud is green grassRock in the far, the lush (15), the scrub's (14) and the
  // forest edge's (16) the same. shareOf(m, far) is the B set's mean share under the mask (splat_ground: mixK averaged
  // over a grid, cached per mix row), so the table is the pair's area mean.
  const fill = (U, R, LIB, gradedMean, SETS, BANK, BANK_SLOT, shareOf) => {
    if (!U.uV2Col) return;
    const meanOf = k => (SETS.find(s => s.key === k) || {}).mean || [0.2, 0.2, 0.2];
    const nearN = U.uSNearN ? U.uSNearN.value : 3, farN = U.uSFarN ? U.uSFarN.value : 3;
    const pair = (a, b, n, m, far) => { const ca = gradedMean(a); if (!b || n < 1.5 || !shareOf) return ca;
      const cb = gradedMean(b), s = shareOf(m, far); return [ca[0] + (cb[0] - ca[0]) * s, ca[1] + (cb[1] - ca[1]) * s, ca[2] + (cb[2] - ca[2]) * s]; };
    for (let i = 0; i < NCODE; i++) {
      const m = R.codes[i === BANK_SLOT ? BANK : i], C = U.uV2Col.value[i], S = U.uV2Set.value[i], FC = U.uV2Far ? U.uV2Far.value[i] : null;
      const k = m && m.tex && m.tex[0];
      if (!k) { C.set(0.2, 0.2, 0.2, -1); S.set(1, 0.2, 0, 0); if (FC) FC.set(0.2, 0.2, 0.2, 0); continue; }
      const c = pair(k, m.tex[1], nearN, m, false);
      C.set(c[0], c[1], c[2], LIB.indexOf(k));
      if (FC) { const f = m.far && m.far[0] ? pair(m.far[0], m.far[1], farN, m, true) : c; FC.set(f[0], f[1], f[2], 0); }
      S.set(Math.max(0.01, (m.scale && m.scale[0]) || 1), Math.max(1e-3, lumOf(meanOf(k))), m.orient === 'sea' ? 1 : 0, chromaPack(meanOf(k)));
    }
    // S0.2: the sets per code, read back from the splat's own rows (push() filled uSMatA / uSMatF before this), resolved as
    // its sMat does: the near B / C out under uSNearN 1, an absent far set takes the near one, the far B / C out under uSFarN 1
    if (U.uV2NA && U.uSMatA && U.uSMatF) {
      const col = (V, j, on) => { if (j >= 0 && LIB[j]) { const c = gradedMean(LIB[j]); V.set(c[0], c[1], c[2], on); } else V.set(0.2, 0.2, 0.2, on < 0 ? -1 : 0); };
      for (let i = 0; i < NCODE; i++) {
        const A = U.uSMatA.value[i], F = U.uSMatF.value[i];
        const ax = A.x | 0, ay = nearN < 1.5 ? -1 : A.y | 0, az = nearN < 1.5 ? -1 : A.z | 0;
        let fx = F.x < 0 ? ax : F.x | 0, fy = F.y < 0 ? ay : F.y | 0, fz = F.z < 0 ? az : F.z | 0;
        if (farN < 1.5) { fy = -1; fz = -1; }
        col(U.uV2NA.value[i], ax, ax >= 0 ? 1 : -1); col(U.uV2NB.value[i], ay, ay >= 0 ? 1 : 0); col(U.uV2NC.value[i], ay >= 0 ? az : -1, ay >= 0 && az >= 0 ? 1 : 0);
        col(U.uV2FA.value[i], fx, fx >= 0 ? 1 : -1); col(U.uV2FB.value[i], fy, fy >= 0 ? 1 : 0); col(U.uV2FC.value[i], fy >= 0 ? fz : -1, fy >= 0 && fz >= 0 ? 1 : 0);
      }
    }
    U.uV2On.value = R.on ? 1 : 0;
  };

  // ---- THE GLSL ------------------------------------------------------------------------------------------------------
  // inputs the hook already has at map_fragment: vWPi, gA, can, lsd, gN (the facet), vNormal, uGPackB, uGGrid, uGCell,
  // gVnoise, gLuma, cameraPosition; the splat's knobs it shares (uSSplit, uSSplit2, uSDist, uSDist2, uSHex, uSFilt,
  // uSCon, uSBank, uSBank2, uSSeam) - declared here, the splat's text is not in a v2 program
  // S0.2's mask noise: 28b's gfMixK before its bias and sharpness (the same constants, so the same blotches as the splat's)
  // the vary's shade read from the vary noise texture: 28b's gfShade text itself, renamed, each value noise a fetch (NOISE.vary)
  const v2ShadeTex = G => { const m = /vec2 gfShade\(vec2 xz, float cell\)\{[\s\S]*?\n  \}/.exec(G.glsl); if (!m) throw new Error('ground v2: gfShade not found in 28b');
    return `
  uniform sampler2D uV2VNoise;   // the vary's value noise, baked (NOISE above)
  float v2VN(float px, float pz){ return textureLod(uV2VNoise, vec2(px, pz) * ${(1 / NOISE.P).toFixed(6)}, 0.0).r; }
  `
      + m[0].replace('vec2 gfShade(', 'vec2 v2Shade(').split('gfVnoise(').join('v2VN(') + '\n'; };
  const mixN = C => `
  float v2MixN(vec2 xz, float period){
    float u = xz.x / period, w = xz.y / period;
    float u2 = (${C.mix.rot[0].toFixed(4)} * u + ${C.mix.rot[1].toFixed(4)} * w) * ${C.mix.scale2.toFixed(4)} + ${C.mix.off2[0].toFixed(4)};
    float w2 = (${C.mix.rot[2].toFixed(4)} * u + ${C.mix.rot[3].toFixed(4)} * w) * ${C.mix.scale2.toFixed(4)} + ${C.mix.off2[1].toFixed(4)};
    return ${NOISE.on ? `${C.mix.w1.toFixed(4)} * textureLod(uV2Noise, vec2(u, w) * ${(1 / NOISE.K).toFixed(6)}, 0.0).r + ${C.mix.w2.toFixed(4)} * textureLod(uV2Noise, vec2(u2, w2) * ${(1 / NOISE.K).toFixed(6)}, 0.0).r`
      : `${C.mix.w1.toFixed(4)} * gfMixNoise(u, w) + ${C.mix.w2.toFixed(4)} * gfMixNoise(u2, w2)`};
  }`;
  // G: GROUND_FIELDS (its GLSL and constants) - stage 1 needs it; without it stage 1 compiles as stage 0
  const glslCommon = (stage, G) => {
    const patch = stage >= 1 && G && G.glsl && G.C && G.C.mix, pools = patch && POOLS.includes(stage);
    return `${stage >= 2 ? '\n#define V2_TEX' : ''}
  uniform highp sampler2DArray uSplat;
  uniform float uSplatOn, uV2On;
  uniform vec4 uSSplit, uSSplit2, uSDist, uSDist2, uSHex, uSFilt, uSCon, uSBank, uSBank2;
  uniform vec2 uSSeam;
  uniform vec4 uV2Col[${NCODE}], uV2Set[${NCODE}], uV2Far[${NCODE}];
  uniform vec4 uV2K, uV2O;
  float gV2fb = 0.0;   // S0.1: the near -> far crossing at this pixel (the splat's detail band, uSDist.x .. y)
${patch ? `#define V2_PATCH
  uniform vec4 uSMatM[${NCODE}], uSVary[${NCODE}];
  uniform vec4 uV2NA[${NCODE}], uV2NB[${NCODE}], uV2NC[${NCODE}], uV2FA[${NCODE}], uV2FB[${NCODE}], uV2FC[${NCODE}];
${NOISE.on ? '  uniform sampler2D uV2Noise;   // the mask noise, baked (NOISE above)\n' : ''}  ${G.glsl}${NOISE.vary ? v2ShadeTex(G) : ''}
  ${mixN(G.C)}
  // the pixel's two mask noises and its vary (h, v), once, at the DOMINANT code's period and cell (v2Ground, before the sum)
  float gV2n1 = 0.5, gV2n2 = 0.5; vec2 gV2sh = vec2(0.0);
  vec3 v2Tri(vec4 a, vec4 b, vec4 c, float m1, float m2){
    if (b.w < 0.5) return a.rgb;
    if (c.w < 0.5) return mix(a.rgb, b.rgb, m1);
    return a.rgb * ((1.0 - m1) * (1.0 - m2)) + b.rgb * (m1 * (1.0 - m2)) + c.rgb * m2;
  }
  // a code's colour here: its sets by the mask (the splat's sMat: bias 0.52 - M.z | M.w, sharpness 2 M.y), near -> far, then
  // its hue turn and brightness (the splat's uSVary: x the turn, y the brightness)
  vec3 v2C(int i){
    vec4 M = uSMatM[i]; float sh = M.y * 2.0;
    float m1 = clamp((gV2n1 - (0.52 - M.z)) * sh + 0.5, 0.0, 1.0), m2 = clamp((gV2n2 - (0.52 - M.w)) * sh + 0.5, 0.0, 1.0);
    // (PLATEAU-30 PROBE STRIPS, 23 Dec - dormant, a strip each: GS_V2NOTRI one set per code (no triple), GS_V2NOVARY no hue turn,
    //  GS_V2ONECODE the dominant slot's colour only - what stage 1's patch costs, part by part)
#ifdef GS_V2NOTRI
    vec3 c = mix(uV2NA[i].rgb, uV2FA[i].rgb, gV2fb);
#else
    ${NOISE.lazy ? `vec3 c;
    if (gV2fb <= 0.0) c = v2Tri(uV2NA[i], uV2NB[i], uV2NC[i], m1, m2);
    else if (gV2fb >= 1.0) c = v2Tri(uV2FA[i], uV2FB[i], uV2FC[i], m1, m2);
    else c = mix(v2Tri(uV2NA[i], uV2NB[i], uV2NC[i], m1, m2), v2Tri(uV2FA[i], uV2FB[i], uV2FC[i], m1, m2), gV2fb);`
    : 'vec3 c = mix(v2Tri(uV2NA[i], uV2NB[i], uV2NC[i], m1, m2), v2Tri(uV2FA[i], uV2FB[i], uV2FC[i], m1, m2), gV2fb);'}
#endif
#ifndef GS_V2NOVARY
    vec4 V = uSVary[i];
    if (V.y > 0.0 || V.x > 0.0) c = gfHueTurn(c, gV2sh.x * V.x) * (1.0 + gV2sh.y * V.y);
#endif
    return c;
  }` : `
  vec3 v2C(int i){ return mix(uV2Col[i].rgb, uV2Far[i].rgb, gV2fb); }`}
${pools ? `#define V2_POOLS
  uniform vec4 uSPud, uSPud2;
  uniform vec2 uSNrm;
  float gV2pool = 0.0, gV2poolR = 0.05;   // the open water's share here and its roughness: the hook reads them (glslRough)
` : ''}  // (the splat's outputs the hook's normal / roughness splices would read: a v2 program has none of those splices)
  // THE FOUR SLOTS of the 2 x 2 kernel (code, weight), in registers: no array written at a computed index
  int gV2k0 = -1, gV2k1 = -1, gV2k2 = -1, gV2k3 = -1;
  float gV2w0 = 0.0, gV2w1 = 0.0, gV2w2 = 0.0, gV2w3 = 0.0, gV2sea = 0.0;
  void v2Add(int c, float w){
    if (w <= 0.0) return;
    if (c == 0) { gV2sea += w; return; }   // the sea: its share is split below (dry: the land's codes; wet: the bed's sand)
    if (c == 1) c = 3;                      // a lake cell is its shore, muskeg (the splat's vote does the same)
    if (c == gV2k0) gV2w0 += w; else if (c == gV2k1) gV2w1 += w; else if (c == gV2k2) gV2w2 += w; else if (c == gV2k3) gV2w3 += w;
    else if (gV2k0 < 0) { gV2k0 = c; gV2w0 = w; } else if (gV2k1 < 0) { gV2k1 = c; gV2w1 = w; } else if (gV2k2 < 0) { gV2k2 = c; gV2w2 = w; } else { gV2k3 = c; gV2w3 = w; }
  }
  int v2CodeAt(ivec2 cell, ivec2 gmax){ return int(texelFetch(uGPackB, clamp(cell, ivec2(0), gmax), 0).g * 255.0 + 0.5); }
  // a slot's colour: the derived codes (6 -> 12 cliff by slope, 8 -> 13 old forest and 7 -> 14 dense scrub by canopy)
  // blended by their splits, the bank's share (non-mineral codes only: scree and rock keep theirs) given to slot 1's row
${patch && NOISE.lazy ? `  vec3 gV2bankC = vec3(0.0);   // (LAZY: the bank's row, once a pixel where bank > 0 - v2Ground)
  vec3 v2ColOf(int c, float sC, float sO, float sD, float bank){
    vec3 a;
    if (c == 6) { if (sC >= 1.0) a = v2C(12); else if (sC > 0.0) a = mix(v2C(6), v2C(12), sC); else a = v2C(6); }
    else if (c == 8) { if (sO >= 1.0) a = v2C(13); else if (sO > 0.0) a = mix(v2C(8), v2C(13), sO); else a = v2C(8); }
    else if (c == 7) { if (sD >= 1.0) a = v2C(14); else if (sD > 0.0) a = mix(v2C(7), v2C(14), sD); else a = v2C(7); }
    else a = v2C(c);
    if (c != 5 && c != 6 && bank > 0.0) a = mix(a, gV2bankC, bank);
    return a;
  }` : patch && NOISE.hoist ? `  vec3 gV2bankC = vec3(0.0);   // (HOIST: the bank's row, once a pixel - v2Ground; v2C(1) reads only the pixel's globals)
  vec3 v2ColOf(int c, float sC, float sO, float sD, float bank){
    vec3 a = v2C(c);
    if (c == 6) a = mix(a, v2C(12), sC); else if (c == 8) a = mix(a, v2C(13), sO); else if (c == 7) a = mix(a, v2C(14), sD);
    if (c != 5 && c != 6) a = mix(a, gV2bankC, bank);
    return a;
  }` : `  vec3 v2ColOf(int c, float sC, float sO, float sD, float bank){
    vec3 a = v2C(c);
    if (c == 6) a = mix(a, v2C(12), sC); else if (c == 8) a = mix(a, v2C(13), sO); else if (c == 7) a = mix(a, v2C(14), sD);
    if (c != 5 && c != 6) a = mix(a, v2C(1), bank);
    return a;
  }`}
  int v2DomOf(int c, float sC, float sO, float sD, float bank){
    if (bank > 0.5 && c != 5 && c != 6) return 1;
    if (c == 6 && sC > 0.5) return 12; if (c == 8 && sO > 0.5) return 13; if (c == 7 && sD > 0.5) return 14;
    return c;
  }
  vec2 sHash2v(vec2 p){ return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
  // THE GRAIN: one set, hex-tiled (3 taps, the splat's lattice - each fetch keeps its corner across a triangle edge,
  // GROUND-LOOK G2610), height-blended; its colour (linear) out - stages 0 / 1 take its luminance, stage 2 the colour
  vec3 v2Grain(float layer, vec2 st, bool hex){
    // (one exit: an early return made fxc warn X4000 on the probe; the first corner's fetch is the plain tile's too - 3 sites)
    float bias = uSFilt.x + uV2K.x;
    vec2 sk = mat2(1.0, 0.0, -0.57735027, 1.15470054) * (st * uSHex.z);
    vec2 base = floor(sk); vec3 t = vec3(fract(sk), 0.0); t.z = 1.0 - t.x - t.y;
    float s = step(0.0, -t.z), s2 = 2.0 * s - 1.0;
    vec3 w = vec3(-t.z * s2, s - t.y * s2, s - t.x * s2);
    vec2 v1 = base + vec2(s, s), v2 = base + vec2(s, 1.0 - s), v3 = base + vec2(1.0 - s, s);
    { float cb = base.x - base.y; cb -= 3.0 * floor((cb + 0.5) / 3.0);
      float c2 = cb + s2; c2 -= 3.0 * floor((c2 + 0.5) / 3.0);
      vec3 cc = vec3(cb, c2, 3.0 - cb - c2);
      vec2 q0 = cc.x < 0.5 ? v1 : (cc.y < 0.5 ? v2 : v3), q1 = abs(cc.x - 1.0) < 0.5 ? v1 : (abs(cc.y - 1.0) < 0.5 ? v2 : v3), q2 = cc.x > 1.5 ? v1 : (cc.y > 1.5 ? v2 : v3);
      w = vec3(cc.x < 0.5 ? w.x : (cc.y < 0.5 ? w.y : w.z), abs(cc.x - 1.0) < 0.5 ? w.x : (abs(cc.y - 1.0) < 0.5 ? w.y : w.z), cc.x > 1.5 ? w.x : (cc.y > 1.5 ? w.y : w.z));
      v1 = q0; v2 = q1; v3 = q2; }
    vec2 r1 = sHash2v(v1);
    float a1 = (r1.x - 0.5) * 2.0 * uSHex.w;
    vec4 c1 = texture(uSplat, vec3(hex ? mat2(cos(a1), sin(a1), -sin(a1), cos(a1)) * st + r1 * 7.3 : st, layer), bias);
    vec3 rgb = c1.rgb;
    if (hex) {
      vec2 r2 = sHash2v(v2), r3 = sHash2v(v3);
      float a2 = (r2.x - 0.5) * 2.0 * uSHex.w, a3 = (r3.x - 0.5) * 2.0 * uSHex.w;
      vec4 c2 = texture(uSplat, vec3(mat2(cos(a2), sin(a2), -sin(a2), cos(a2)) * st + r2 * 7.3, layer), bias);
      vec4 c3 = texture(uSplat, vec3(mat2(cos(a3), sin(a3), -sin(a3), cos(a3)) * st + r3 * 7.3, layer), bias);
      vec3 hl = vec3(c1.a + w.x, c2.a + w.y, c3.a + w.z);
      vec3 hb = max(hl - (max(max(hl.x, hl.y), hl.z) - uSHex.x), 0.0); hb /= max(hb.x + hb.y + hb.z, 1e-5);
      rgb = c1.rgb * hb.x + c2.rgb * hb.y + c3.rgb * hb.z;
    }
    return sRGBTransferEOTF(vec4(rgb, 1.0)).rgb;
  }
  vec3 v2Ground(vec3 macro, vec3 nGeo, vec3 nTri, float canopy, float sd, float lsd){
    if (uV2On < 0.5) return macro;
    vec2 xz = vWPi.xz, p = xz;
    float slope = degrees(acos(clamp(nGeo.y, 0.0, 1.0)));
    float pixM = max(length(fwidth(vWPi.xz)), 1e-4);   // here, before any branch: the derivative is the whole quad's
    // FAR-DETAIL: the footprint as the sampler sees it (16 x anisotropic): its long side over 8, never under its short one - at a
    // grazing angle (a runway's sides from the cockpit) the tile keeps its own size further out
    float pixE; { vec2 ax = dFdx(vWPi.xz), ay = dFdy(vWPi.xz); float ll = max(length(ax), length(ay)); pixE = max(max(ll * 0.125, abs(ax.x * ay.y - ax.y * ay.x) / max(ll, 1e-5)), 1e-4); }
    if (uSSplit2.z > 0.0) { vec2 q = xz / 23.0; p += (vec2(gVnoise(q), gVnoise(q + 77.0)) - 0.5) * 2.0 * uSSplit2.z; }
    // THE 2 x 2 KERNEL: the four cell centres round the point, bilinear (one tap on a one-code cell)
    vec2 g = (p - uGGrid.xy) / uGCell - 0.5;
    vec2 b = floor(g), f = g - b;
    ivec2 gmax = ivec2(uGGrid.zw / uGCell + 0.5) - 1, ib = ivec2(b);
    int c00 = v2CodeAt(ib, gmax);
    if (c00 >= 128) v2Add(min(c00 - 128, 16), 1.0);
    else {
      v2Add(min(c00, 16), (1.0 - f.x) * (1.0 - f.y));
      v2Add(min(v2CodeAt(ib + ivec2(1, 0), gmax) & 127, 16), f.x * (1.0 - f.y));
      v2Add(min(v2CodeAt(ib + ivec2(0, 1), gmax) & 127, 16), (1.0 - f.x) * f.y);
      v2Add(min(v2CodeAt(ib + ivec2(1, 1), gmax) & 127, 16), f.x * f.y);
    }
    // THE SEA'S SHARE (the splat's SHORES G1503): over the waterline it goes to the land's codes round the point (the
    // normaliser); under it, to the bed's sand (4)
    float landF = 1.0 - gV2sea;
    float dry = smoothstep(-0.8, 0.3, vWPi.y) * smoothstep(0.02, 0.3, landF);
    float inv = 1.0 / max(1.0 - gV2sea * dry, 1e-4);
    gV2w0 *= inv; gV2w1 *= inv; gV2w2 *= inv; gV2w3 *= inv;
    { float sea = gV2sea * inv * (1.0 - dry);
      if (sea > 0.0) { if (gV2k0 == 4) gV2w0 += sea; else if (gV2k1 == 4) gV2w1 += sea; else if (gV2k2 == 4) gV2w2 += sea; else if (gV2k3 == 4) gV2w3 += sea;
        else if (gV2k0 < 0) { gV2k0 = 4; gV2w0 = sea; } else if (gV2k1 < 0) { gV2k1 = 4; gV2w1 = sea; } else if (gV2k2 < 0) { gV2k2 = 4; gV2w2 = sea; } else { gV2k3 = 4; gV2w3 = sea; } } }
    float sC = smoothstep(uSSplit.x, uSSplit.y, slope), sO = smoothstep(uSSplit.z, uSSplit.w, canopy), sD = smoothstep(uSSplit2.x, uSSplit2.y, canopy);
    // THE CARVED BANK (the splat's SHORES G1500 / SHORES-2 G1956): within the bank's reach of a lake's line or the coast,
    // rock where it is steep, along a ragged line (three octaves of noise swinging the slope)
    float bR = max(uSBank.x, 1.0);
    float bankZ = step(0.5, uSBank.x) * max((1.0 - smoothstep(0.6 * bR, bR, -lsd)) * (1.0 - step(1.0, lsd)),
                                            (1.0 - smoothstep(0.6 * bR, bR, sd)) * step(-8.0, sd));
    float bank = 0.0, bankM = 0.0;
    if (bankZ > 0.0) {
      vec2 q = (xz + vWPi.y * vec2(0.71, -0.59)) / max(uSBank2.z, 0.5);
      float bn = gVnoise(q * 0.21 - 5.1) * 0.45 + gVnoise(q) * 0.35 + gVnoise(q * 2.71 + 17.3) * 0.2 - 0.5;
      float sj = slope + bn * uSBank2.y;
      bank = bankZ * smoothstep(uSBank.y - uSBank2.x, uSBank.z + uSBank2.x, sj);
      bankM = bankZ * smoothstep(uSBank.y - 4.0 - uSBank2.x, uSBank.y + 4.0, sj);
    }
    // THE PLAIN COLOUR: the slots' table colours by their weights (near -> far across the detail band); THE DOMINANT slot's set wears the grain
    float d = distance(vWPi, cameraPosition);
    gV2fb = smoothstep(uSDist.x, max(uSDist.y, uSDist.x + 1.0), d);
#ifdef V2_PATCH
    { int dk = gV2k0; float dw = gV2w0;
      if (gV2k1 >= 0 && gV2w1 > dw) { dk = gV2k1; dw = gV2w1; }
      if (gV2k2 >= 0 && gV2w2 > dw) { dk = gV2k2; dw = gV2w2; }
      if (gV2k3 >= 0 && gV2w3 > dw) { dk = gV2k3; dw = gV2w3; }
      int dc = dk >= 0 ? v2DomOf(dk, sC, sO, sD, bank) : 0;
      float per = max(uSMatM[dc].x, 0.5) * 6.0;   // (the splat's period: 2x of the recipe's, sMat)
      gV2n1 = v2MixN(xz, per); gV2n2 = v2MixN(xz + vec2(101.0, -77.0), per * 1.61);
      gV2sh = ${NOISE.vary ? 'v2Shade' : 'gfShade'}(xz, uSVary[dc].z);${patch && NOISE.lazy ? ' if (bank > 0.0) gV2bankC = v2C(1);' : patch && NOISE.hoist ? ' gV2bankC = v2C(1);' : ''} }   // (no #if inside this block: GATE SPLAT strips it to its first #endif)
#endif
    vec3 col = vec3(0.0); float wt = 0.0, wd = -1.0; int dom = -1;
#ifdef GS_V2ONECODE
    if (gV2k0 >= 0) { wt += gV2w0; if (gV2w0 > wd) { wd = gV2w0; dom = gV2k0; } }
    if (gV2k1 >= 0) { wt += gV2w1; if (gV2w1 > wd) { wd = gV2w1; dom = gV2k1; } }
    if (gV2k2 >= 0) { wt += gV2w2; if (gV2w2 > wd) { wd = gV2w2; dom = gV2k2; } }
    if (gV2k3 >= 0) { wt += gV2w3; if (gV2w3 > wd) { wd = gV2w3; dom = gV2k3; } }
    if (dom >= 0) col = v2ColOf(dom, sC, sO, sD, bank) * wt;
#else
    if (gV2k0 >= 0) { col += v2ColOf(gV2k0, sC, sO, sD, bank) * gV2w0; wt += gV2w0; if (gV2w0 > wd) { wd = gV2w0; dom = gV2k0; } }
    if (gV2k1 >= 0) { col += v2ColOf(gV2k1, sC, sO, sD, bank) * gV2w1; wt += gV2w1; if (gV2w1 > wd) { wd = gV2w1; dom = gV2k1; } }
    if (gV2k2 >= 0) { col += v2ColOf(gV2k2, sC, sO, sD, bank) * gV2w2; wt += gV2w2; if (gV2w2 > wd) { wd = gV2w2; dom = gV2k2; } }
    if (gV2k3 >= 0) { col += v2ColOf(gV2k3, sC, sO, sD, bank) * gV2w3; wt += gV2w3; if (gV2w3 > wd) { wd = gV2w3; dom = gV2k3; } }
#endif
    if (wt < 1e-4) return macro;
    col /= wt; wd /= wt;
    float rel = 1.0;
#ifdef V2_TEX
    vec3 relC = vec3(1.0);
#endif
    if (dom >= 0 && uSplatOn > 0.5) {
      int dc = v2DomOf(dom, sC, sO, sD, bank);
      vec4 L = uV2Col[dc], S = uV2Set[dc];
      // the grain fades in where a tile spans uV2K.z .. w pixels, and out across a border (the dominant's share 0.45 .. 0.65)
      // (FAR-DETAIL: f = how many times 4 x the tile must grow to span uV2O.y pixels; size A takes the even powers, B the odd ones, each
      // changes only where the other one has the whole weight - no seam in the derivatives)
      float f = uV2O.x > 0.5 ? clamp(0.5 * log2(max(pixE * uV2O.y / S.x, 1.0)), 0.0, uV2O.w) : 0.0, fl = min(floor(f), uV2O.w - 1.0);
      float fr = smoothstep(0.25, 0.75, f - fl), odd = mod(fl, 2.0), oA = fl + odd, oB = fl + 1.0 - odd, wB = odd > 0.5 ? 1.0 - fr : fr;
      float sA = S.x * exp2(2.0 * oA), sB = S.x * exp2(2.0 * oB);
      float k = uV2K.y * (uV2O.x > 0.5 ? mix(1.0, uV2O.z, min(f, 1.0)) : smoothstep(uV2K.z, uV2K.w, S.x / pixM)) * smoothstep(0.45, 0.65, wd);
      if (L.w >= 0.0 && k > 0.01) {
        // ONE PROJECTION: the facet's dominant plane (flat ground: the top)
        vec3 an = abs(nTri);
        vec2 st = an.y >= max(an.x, an.z) * 1.2 ? vWPi.xz : (an.x > an.z ? vWPi.zy : vWPi.xy);
        bool hx = S.z < 0.5 && uSHex.y > 0.5;
        vec3 tx = vec3(0.0);
        if (wB < 0.999) tx = v2Grain(L.w, st / sA, hx);
        if (wB > 0.001) tx = mix(tx, v2Grain(L.w, st / sB, hx), wB);
        float r = gLuma(tx) / S.y;
        float ck = mix(uSCon.x, uSCon.y, smoothstep(uSCon.z, max(uSCon.w, uSCon.z + 1.0), d));
        rel = mix(1.0, pow(max(r, 1e-3), ck), k);
#ifdef V2_TEX
        // S0.3: the texel over its set's mean rgb (the chroma unpacked: r8 x 256 + b8, 4 / 255 a step; g from the luminance)
        { float cr = floor(S.w / 256.0), cb = S.w - 256.0 * cr; cr /= 63.75; cb /= 63.75;
          vec3 mc = max(vec3(cr, (1.0 - 0.299 * cr - 0.114 * cb) / 0.587, cb) * S.y, vec3(1e-3));
          relC = mix(vec3(1.0), pow(max(tx / mc, vec3(1e-3)), vec3(ck)), k); rel = gLuma(relC); }
#endif
      }
    }
#ifdef V2_TEX
    col *= relC;
#else
    col *= rel;
#endif
#ifdef V2_POOLS
    // (the splat's sPools + its 'the pools' lines in sMatPass, the weights the kernel's)
    if (uSPud.y > 0.0) {
      float wp = ((gV2k0 == 3 ? gV2w0 : gV2k0 == 7 ? gV2w0 * (1.0 - sD) : 0.0) + (gV2k1 == 3 ? gV2w1 : gV2k1 == 7 ? gV2w1 * (1.0 - sD) : 0.0)
               + (gV2k2 == 3 ? gV2w2 : gV2k2 == 7 ? gV2w2 * (1.0 - sD) : 0.0) + (gV2k3 == 3 ? gV2w3 : gV2k3 == 7 ? gV2w3 * (1.0 - sD) : 0.0)) / wt * (1.0 - bank);
      float lev = uSPud2.w > 0.01 ? clamp((uSPud2.w - slope) / (uSPud2.w * 0.5), 0.0, 1.0) : 1.0;
      if (wp > 0.004 && lev > 0.0) {
        float pf = clamp(distance(xz, cameraPosition.xz) / 500.0, 0.0, 1.0);
        float pm = gfPoolAt((xz + vec2(uSPud.x)) * uSPud.w, uSPud.y, uSPud.z * (1.0 + uSPud2.x * pf)) * lev, rim = uSPud2.y * pf;
        float deep = rim > 0.001 ? smoothstep(rim, 1.0, pm) : 1.0;
        col = mix(col, mix(col * uSPud2.z, vec3(0.022, 0.030, 0.034), deep), pm * wp);
        rel = mix(rel, 1.0, pm * deep * wp); gV2pool = pm * deep * wp;
        // its gloss dulls with the pixel's footprint and is gone in the far tier, as the splat's (its gSRough line): without it a far pond shone sky-blue
        gV2poolR = mix(clamp(max(0.03, min(1.0, uSFilt.y * sqrt(pixM))), 0.05, 1.0), 1.0, uSDist2.x * smoothstep(uSDist.z, uSDist.w, d));
      } }
#endif
    // THE MACRO (the splat's: the imagery's colour and brightness wearing the grain, less on a face and on the bank's rock),
    // then the far tier dissolving into it
    vec3 mac = macro * uSSeam.y;
    if (uSDist2.y > 0.0) { float lc = gLuma(col); vec3 tinted = mac * mix(lc / max(gLuma(mac), 1e-3), rel, uSDist2.w);
      col = mix(col, tinted, uSDist2.y * (1.0 - 0.7 * max(bankM, smoothstep(30.0, 48.0, slope)))); }
    float mw = uSDist2.x * smoothstep(uSDist.z, uSDist.w, d);
    return mix(col, mac, mw);
  }
`; };
  // in the map_fragment block, right after the stack's t (the hook wraps it in the apron skip)
  const glslMap = stage => `
  { vec3 gNs = inverseTransformDirection(normalize(vNormal), viewMatrix); gNs *= gNs.y < 0.0 ? -1.0 : 1.0;
    t = v2Ground(t, gNs, gN, can, (gA.b * 255.0 - 128.0) * 4.0, lsd); }
`;
  // after roughnessmap_fragment (a Standard ring): the open water's gloss, the splat's 0.03 and its dulling with distance (gV2poolR), under its 'sheen' lever (uSNrm.y); '' for a stage without
  const glslRough = stage => POOLS.includes(stage) ? `
  if (gV2pool > 0.0) roughnessFactor = mix(roughnessFactor, 1.0 - (1.0 - gV2poolR) * uSNrm.y, gV2pool);
` : '';
  const stageOf = search => { const m = /[?&]ground=v2s(\d+)(?:&|$)/.exec(search || ''); const n = m ? +m[1] : -1; return STAGES.includes(n) ? n : -1; };
  return { NCODE, STAGES, POOLS, NOISE, noiseBake, uniforms, fill, glslCommon, glslMap, glslRough, stageOf };
})();
if (typeof window !== 'undefined') window.GROUND_V2 = GROUND_V2;
if (typeof module !== 'undefined' && module.exports) module.exports = GROUND_V2;
