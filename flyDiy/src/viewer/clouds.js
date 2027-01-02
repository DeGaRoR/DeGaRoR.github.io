// ============================================================
// THE CLOUDS — a volumetric layer over the world (CLOUDS C1 + C2, 2026-09-15).
//
// Not voxel meshes: a density FIELD sampled by rays, the Guerrilla / Nubis
// method (Schneider 2015, 2017). The weather map (08_cloud_field.js: the
// day's cover and type, the wind's drift) drives 3D Perlin-Worley noise;
// one ray a pixel marches the layer between the day's base and the type's
// top, extinction by Beer-Lambert, a short light march toward the sun at
// every step for the self-shadow, a dual-lobe phase, the multi-scatter
// octaves (Wrenninge 2013), ambient from the sky's irradiance above and the
// ground's below - all in the sun's units (E_sun = 1, ATMO's tables), the
// SAME aerial perspective and mist the scene gets (ATMO.GLSL) at the
// cloud's own mean distance, then tone-mapped in the composite because the
// resolve target is display-space (aa_resolve.js).
//
// THE MARCH runs at half resolution (GRAPHICS `clouds`: off / half / full)
// into its own two-target (the radiance + alpha, and the scene depth it saw),
// stopped at the scene's depth (the resolve target's depth texture - the
// mountains poke through the layer, the aeroplane in front of a cloud is in
// front of it), then composites over the frame before the resolve
// (aa.setOverlay) through a DEPTH-AWARE upsample: each full pixel takes the
// four half texels weighted by how close their depth is to its own, so the
// ridge line keeps its edge and no cloud halo bleeds over the hill (C2).
//
// THE SHADOW (C2, pulled forward from C3 at the user's ask): a top-down bake
// of the layer's transmittance over the weather tile (512^2, twelve heights
// through the layer, the same density the march sees), re-baked as the drift
// moves, INTO THE AERIAL-PERSPECTIVE ATLAS (its upper rows, atmo.js AP_TILE):
// the island's ground program already stands at the 16-sampler limit, and one
// more sampler broke it (measured: the terrain vanished) - so the tile rides
// the one texture every fogged material already binds. ONE chunk splice puts
// it on every lit, fogged material - lights_pars_begin declares cloudShadow()
// (the world point from the fog varying, projected along the sun to the
// layer's middle), lights_fragment_begin multiplies the sun's colour by it -
// so the terrain, the water, the houses, the trees (their own leaf terms take
// it too) and the aeroplane stand in the clouds' shadows; the flare reads the
// same transmittance at the eye (CLOUDS.sunT, the CPU column calibrated to
// the tile). The scalars ride a shared Float32Array through ShaderLib and
// ATMO.inject - the aerial perspective's own paths.
//
// The noise is baked on the GPU into two 3D textures at first use, a few
// slices a frame. A GPU timer (EXT_disjoint_timer_query_webgl2) times the
// pass - the headless frame time was noise; this is the number.
//
// THE UNITS BUG, guarded: a cloud's radiance is E_sun x phase (up to ~4 at
// the silver lining) - in sun units, x U.scale, tone-mapped with the scene;
// never judged at exposure ~1. The moon lights it through eMoon like the dome.
// ============================================================
var CLOUDS = (function () {
  'use strict';
  const S = { overcast: 1, ovcRho: 0.1,   // ovcRho (RAIN 13): a full deck's mean density for its diffuse light (tau = sigma x ovcRho x thickness); 0.1 (was 0.35): THE USER 23 Nov, "the lighter grey option definitely, maybe even less than this"
                // THE OVERCAST (17 Nov): a deck at cover >= 0.85 - a solid base, darker under its thickness (0 = as before)
    rainExt: 1, rainLight: 0.6, rainKm: 30, rainSteps: 6,   // RAIN step 1c (16 Nov): the shafts' density (x the 07d law), the sky light in them, their reach (km), the steps (lean 4)
    mode: 'half', steps: 48, lightSteps: 5, sigma: 0.08, seed: 7, base: 0, thick: 0, driftK: 1, powder: 0.6, ambK: 1, sunK: 1,   // period 0 = the type's (A6)
              detail: 0.55, g: 0.75, period: 0, detailPeriod: 700, ms: 0.5, bakeSlices: 6, maxKm: 60, curl: 0.3,
              shadow: 0.8, shadowSoft: 0.6, shadowSteps: 12, shadowEvery: 2, upsample: 1, shimmer: 0, driftWrap: 1, depthCopy: 1, columnK: 0.15, jitter: 0.6, depthK: 1, probeMoveM: 400, shadowHold: 1, noiseMips: 0, temporal: 1, tBlend: 0.1, tGamma: 1, tSub: 1, tLod: 0.5, hemiUnderCloud: 0.7, inShed: false, veil: 1, veilKm: 9, inCloud: 1,
              erodeK: 1, covGain: 1, calCover: 1, ambDepth: 0.12 };
  const NB = 128, ND = 64;                 // the base and detail noise sides (the shadow tile's side is ATMO.AP.TILE)
  let renderer = null, ready = false, noiseRT = null, detailRT = null, bakeAt = 0, bakeMat = null, fsScene = null, fsCam = null, quad = null;
  const uSkip = { value: 0 }, uSkipM = { value: null }, uSkipN = { value: null };   // CLOUD-SKIP (cloudSkipMask)
  let map = null, mapKey = '', weatherTex = null, rt = null, rtPool = null, rtW = 0, rtH = 0, marchMat = null, compMat = null, compMesh = null, underMat = null, underMesh = null, overMat = null, overMesh = null, frame = 0;
  let maps = [], lays = [];                // the decks (A6): one weather map and one layer per deck; map / lay stay the first's
  let shadowRT = null, shadowMat = null, shadowDirty = true, shadowDrift = [1e9, 1e9], shadowBaked = false;   // G1353: a tile exists (the shadows hold through a re-bake)
  let lay = null, dayRef = null, lastCover = 0, stats = { ms: 0, gpuMs: 0, shadowMs: 0, slicesBaked: 0, cover: 0 };
  const drift = [0, 0];
  const U = {
    uNoise: { value: null }, uDetail: { value: null }, uWeather: { value: null }, uDepth: { value: null },
    uInvProj: { value: null }, uCamMat: { value: null }, uCamPos: { value: null }, uRes: { value: null },
    uLogFar: { value: 1 }, uDZ: { value: null }, uGlob: { value: null }, uLayerA: { value: new Float32Array(12) }, uMarchK: { value: new Float32Array(12).fill(1) }, uProfA: { value: new Float32Array(12) }, uDriftA: { value: new Float32Array(12) },
    uSun: { value: null }, uSunCol: { value: null }, uMoon: { value: null }, uMoonCol: { value: null },
    uAmbTop: { value: null }, uAmbBot: { value: null }, uScale: { value: 1 }, uSteps: { value: null }, uFrame: { value: 0 },
    uDials: { value: null }, uCloudTex: { value: null }, uKeyTex: { value: null }, uTexel: { value: null }, uUp: { value: 1 }, uPM: { value: 0 }, uKSel: { value: 1 },
    uShadowK: { value: null }, uDials2: { value: null }, uDepthK: { value: 1 }, uEye: { value: null }, uShape: { value: null },
    uRain: { value: null }, uRainW: { value: null },   // RAIN step 1c: (the day's rain or 0, the density dial, steps, reach m) / (wind x / vFall, wind z / vFall, the sky light, 0)
  };
  // THE SHADOW'S SHARED UNIFORM: the scalars by reference through ShaderLib and inject(); the tile itself is
  // in ATMO's atlas (uApAtlas, already on every fogged program)
  // uCloudP[0] = (drift x, drift z, span, on), [1] = (sun dir xyz, the layer's middle y), [2] = (strength x fade, 0, 0, 0)
  const cloudScalars = new Float32Array(12);
  const cloudUniforms = { uCloudP: { value: cloudScalars } };
  const AT = () => (typeof ATMO !== 'undefined' && ATMO.AP && ATMO.AP.TILE) ? ATMO.AP : { N: 32, W: 64, H: 32, TILE: 512, TILE_Y: 34, ATLAS_H: 546 };
  // the tile's place in the atlas, in GLSL: u over the tile's 512 of the atlas's width, v over its rows, half a texel in from every edge (no seam bleed)
  const TILE_UV = () => { const a = AT(); return `vec2((0.5 + fract(tuv.x) * ${a.TILE - 1}.0) / ${a.N * a.W}.0, (${a.TILE_Y}.0 + 0.5 + fract(tuv.y) * ${a.TILE - 1}.0) / ${a.ATLAS_H}.0)`; };

  // ---- the noise bake (into a 3D target a slice at a time) ------------------
  const NOISE_GLSL = `
    vec3 hash33(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
    // inverted Worley, tiling with period F (p in cells)
    float worley(vec3 p, float F) {
      vec3 i = floor(p), f = fract(p); float d = 1.0;
      for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
        vec3 o = vec3(float(x), float(y), float(z)); vec3 c = mod(i + o + F, F);
        vec3 r = o + hash33(c) - f; d = min(d, dot(r, r));
      }
      return 1.0 - sqrt(d);
    }
    float worleyFbm(vec3 p, float F) { return worley(p * F, F) * 0.625 + worley(p * F * 2.0, F * 2.0) * 0.25 + worley(p * F * 4.0, F * 4.0) * 0.125; }
    // gradient (Perlin) noise, tiling with period F
    float perlin(vec3 p, float F) {
      vec3 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
      float n = 0.0;
      for (int x = 0; x <= 1; x++) for (int y = 0; y <= 1; y++) for (int z = 0; z <= 1; z++) {
        vec3 o = vec3(float(x), float(y), float(z)); vec3 g = hash33(mod(i + o, F)) * 2.0 - 1.0;
        float w = (x == 0 ? 1.0 - u.x : u.x) * (y == 0 ? 1.0 - u.y : u.y) * (z == 0 ? 1.0 - u.z : u.z);
        n += w * dot(g, f - o);
      }
      return n * 0.5 + 0.5;
    }
    float perlinFbm(vec3 p, float F) { return perlin(p * F, F) * 0.5 + perlin(p * F * 2.0, F * 2.0) * 0.25 + perlin(p * F * 4.0, F * 4.0) * 0.125 + perlin(p * F * 8.0, F * 8.0) * 0.0625; }
    float remap(float v, float a, float b, float c, float d) { return c + (clamp((v - a) / (b - a), 0.0, 1.0)) * (d - c); }`;
  const BAKE_VERT = `void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`;
  const BAKE_FRAG = `precision highp float; uniform vec3 uBake; /* x: slice z (0..1), y: size, z: detail? */
    ${NOISE_GLSL}
    void main() {
      vec3 p = vec3((gl_FragCoord.xy) / uBake.y, uBake.x);     // [0,1)^3, tiling
      // THE SLAB (A6, 2026-09-20): as first baked, the Perlin-Worley sat at p5 0.63 / p95 0.85 (a CPU port of this
      // text, then the probe's percentiles: the same numbers), and the density's erosion lifted that to 0.75-0.89 -
      // ABOVE the coverage threshold (1 - cov) of every column past a quarter cover, so the noise carved nothing:
      // a cloud was its weather texel extruded between the profile's base and cap, a flat-topped slab with
      // straight edges (the user: "blocky shapes, clear bands"). Every octave is stretched to the byte by its
      // measured p2/p98 (perlin fbm 0.366-0.579, worley fbm 0.258-0.720, the dilated pair 0.274-1.0) so the
      // 8-bit texture carries a full-contrast field with its median near a half; the density's erosion SUBTRACTS
      // the worley fbm (uShape.x) instead of remapping from lf - 1, which could only raise the floor.
      if (uBake.z < 0.5) {
        float pf = remap(perlinFbm(p, 4.0), 0.366, 0.579, 0.0, 1.0), w4 = remap(worleyFbm(p, 4.0), 0.258, 0.720, 0.0, 1.0);
        float pw = remap(remap(pf, 0.0, 1.0, w4, 1.0), 0.274, 1.0, 0.0, 1.0);   // Perlin-Worley: the Worley fills the Perlin's lows
        gl_FragColor = vec4(pw, remap(worleyFbm(p, 8.0), 0.258, 0.720, 0.0, 1.0), remap(worleyFbm(p, 16.0), 0.258, 0.720, 0.0, 1.0), remap(worleyFbm(p, 32.0), 0.258, 0.720, 0.0, 1.0));
      } else gl_FragColor = vec4(remap(worleyFbm(p, 2.0), 0.258, 0.720, 0.0, 1.0), remap(worleyFbm(p, 4.0), 0.258, 0.720, 0.0, 1.0), remap(worleyFbm(p, 8.0), 0.258, 0.720, 0.0, 1.0), 1.0);
    }`;

  // ---- THE DENSITY, one text for the march and the shadow --------------------
  // GLSL3 (sampler3D): three defines varying/texture2D for us but NOT gl_FragColor - the out is ours
  const GLSL3_OUT = `layout(location = 0) out highp vec4 outC;
    #define gl_FragColor outC`;
  // SEVERAL DECKS (A6, 2026-09-20): every per-layer number is an array of MAXL, the weather maps a 2D array
  // texture (one slice a deck: a sampler array cannot be indexed by a loop counter in ESSL 3.00, a slice can),
  // and density() takes the deck's index. The globals (sigma, the span, the detail period) are one vec4.
  const MAXL = 3;
  // HI-DECK (WS-638, A0 25 Dec; the user judged the stills): a deck high and thin (base >= 2000 m, <= 1200 m thick: altocumulus,
  // altostratus, the cirrus family) marched on half the samples at the same optical depth - the floor, the ceiling and the distance
  // growth of the step x2 (each step's extinction is exp(-rho dt): the same integral, half the taps). uMarchK[li] = (step k, growth k,
  // 0, 0). The proven tiers only (cutsAllowed: Retro / Potato, ~1.1 ms on the 1060 at the cockpit): decided once, when the SCREEN march is
  // first built (clouds.js loads before gfx_settings.js) - every other tier, the sky fit and the dome get the march's text exactly as it was,
  // and a live switch away from Retro sets the factor to 1 (a multiply by 1.0 and the same clamp: the same numbers). ?hideck=0: off
  const HIDECK = (() => { try { return new URLSearchParams(location.search).get('hideck') === '0' ? 0 : 1; } catch (e) { return 1; } })();
  let HD_TXT = null; const hdText = (hd) => !!hd && (HD_TXT === null ? (HD_TXT = !!HIDECK && cutsAllowed()) : HD_TXT);
  const HD_K = (lay) => (HD_TXT && lay && lay.base >= 2000 && lay.thick <= 1200 && cutsAllowed()) ? 2 : 1;
  const DENSITY_GLSL = `
    #define MAXL ${MAXL}
    uniform sampler3D uNoise, uDetail; uniform sampler2DArray uWeather;
    uniform vec4 uGlob;             // sigma (/m at full density), the map's span (m), detail period (m), the deck count
    uniform vec4 uLayerA[MAXL];     // per deck: base (m), thickness (m), on (1 / 0), the base noise's period (m)
    uniform vec4 uProfA[MAXL];      // per deck: bot, top, erode (the worley fbm's share subtracted from the base), coverage gain
    uniform vec4 uDriftA[MAXL];     // per deck: drift x, drift z (m, the wind at the deck x the clock), the deck's cover (THE OVERCAST, 17 Nov), 0
    uniform vec4 uShape;            // detail strength, curl, the overcast's strength (17 Nov), 0
    // THE OVERCAST (17 Nov; the user: "the cloud coverage is not there" - a storm's cb 98 % drew a wispy, pale-blue base that read as
    // cirrus over a blue sky): how overcast deck li is, 0 below cover 0.85 (fair and broken skies untouched), x the dial
    float ovcOf(int li) { return smoothstep(0.70, 0.90, uDriftA[li].z) * uShape.z; }   // (RAIN 15, 23 Nov: from 70 % cover - an ordinary 86 % stratus day kept the clear sky's blue deck under 0.85 - 1.0)
    // THE NOISE'S LEVELS (LOOK-1 2a, the study's C4): both 3D textures carry mips, and a ray has no useful derivatives, so every read names its
    // level. The main march sets these from the pixel's footprint; the shadow, the sky fit and the probes stay at level 0, as they were
    float gLodB = 0.0, gLodD = 0.0;
    float remap(float v, float a, float b, float c, float d) { return c + (clamp((v - a) / (b - a), 0.0, 1.0)) * (d - c); }
    // the profile: 08_cloud_field.js profile(), the same shape (h the fraction of the layer, hs the column's top)
    float profile(int li, float h, float hs) { if (h <= 0.0 || h >= hs) return 0.0; return smoothstep(0.0, uProfA[li].x, h) * (1.0 - smoothstep(uProfA[li].y * hs, hs, h)); }
    vec4 weather(int li, vec3 p) { return texture(uWeather, vec3((p.xz + uDriftA[li].xy) / uGlob.y, float(li))); }
    // density at p in deck li (0..1 x coverage); cheap = no detail (the light march, the shadow)
    float density(int li, vec3 p, vec4 w, bool cheap) {
      float h = (p.y - uLayerA[li].x) / uLayerA[li].y - 0.12 * (w.z - 0.5);   // the base wobbles a twelfth of the deck with the map's lumpiness: one condensation level, not one plane
      float prof = profile(li, h, w.y);
      if (prof <= 0.0 || w.x <= 0.0) return 0.0;
      vec3 q = (p + vec3(uDriftA[li].x, 0.0, uDriftA[li].y)) / uLayerA[li].w;
      vec4 n = textureLod(uNoise, q, gLodB);
      float lf = n.g * 0.625 + n.b * 0.25 + n.a * 0.125;
      float base = remap(n.r, lf * uProfA[li].z, 1.0, 0.0, 1.0) * prof;   // the worley fbm erodes (subtracts), see the bake's note
      float cov = w.x * mix(0.85, 1.0, w.z) * uProfA[li].w;
      base = remap(base, 1.0 - cov, 1.0, 0.0, 1.0) * min(cov, 1.0);
      if (cheap || base <= 0.0 || uShape.x <= 0.0) return base;
      vec3 qd = (p + vec3(uDriftA[li].x, 0.0, uDriftA[li].y)) / uGlob.z;
      qd.xz += uShape.y * vec2(n.b - 0.5, n.a - 0.5) * 2.0;   // a curl the base noise lends the wisps
      vec3 dn = textureLod(uDetail, qd, gLodD).rgb;
      float hf = dn.r * 0.625 + dn.g * 0.25 + dn.b * 0.125;
      hf = mix(hf, 1.0 - hf, clamp(h * 8.0, 0.0, 1.0));           // wispy at the bottom, billowy above
      hf = mix(hf, 0.5, smoothstep(0.5, 2.5, gLodD));             // beyond the texel the erosion goes to its mean (what the levels converge on): the far cloud keeps its mass and loses the alias
      return remap(base, hf * uShape.x * (1.0 - 0.85 * ovcOf(li)), 1.0, 0.0, 1.0);   // (an overcast's base stays solid: the erosion fades out)
    }`;

  // ---- the march --------------------------------------------------------------
  const QUAD_VERT = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
  // FOG-OVER: just short of the far plane (dzSky's own line): reversed z has 0 there, the log depth 1 (clip z -1..1)
  const OVER_VERT = `uniform vec3 uDZ; varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, uDZ.x > 0.5 ? 1e-7 : 0.99998, 1.0); }`;
  // FOREST-MIST A (prototype, ?fmist=a; futureDesigns/FOREST-MIST-STUDY-2026-11.md): the pockets in the forest marched
  // FIRST, ahead of the decks (they lie under all of them), on steps that lengthen with distance, to the march's reach
  // or the scene, lit by this pass's own sun and sky with a two-tap shadow toward the key. The density is the veil's
  // (forest_mist.js fmDens, inside ATMO's MIST_GLSL). Off, the march's text is exactly what it was.
  const FM_A = typeof FMIST !== 'undefined' && FMIST.A;
  const FM_MARCH = FM_A ? `
      float tE = min(min(tMax, tScene), uMist[11].x);
      if (uMist[8].w > 0.5 && tE > 1.0) {
        float Np = ${FMIST.S.marchN}.0;
        for (int i = 0; i < 64; i++) {
          if (float(i) >= Np || T < 0.01) break;
          float u0 = (float(i) + j) / Np, tp = tE * u0 * u0, dtp = tE * (2.0 * u0 + 1.0 / Np) / Np;
          vec3 p = o + d * tp;
          float rho = fmDens(p);
          if (rho <= 1e-6) continue;
          float odl = (fmDens(p + L * 12.0) * 24.0 + fmDens(p + L * 48.0) * 48.0) * step(-0.1, L.y);
          vec3 Ls = uSunCol * exp(-odl) * phase(cosT, 0.55) * max(0.0, sign(uSun.y + 0.05));
          if (uMoon.w > 0.0) Ls += uMoonCol * phase(cosM, 0.55);
          Ls += mix(uAmbBot, uAmbTop, 0.6);
          float Tstep = exp(-rho * dtp), a = 1.0 - Tstep;
          col += T * Ls * a; tw += T * a * tp; tsum += T * a; T *= Tstep;
        }
      }
      gFm = 1.0 - T;` : '';
  const MARCH_GLSL = (hd) => `
    uniform vec4 uSun, uMoon;   // direction xyz, w: the moon lit?
    uniform vec3 uSunCol, uMoonCol, uAmbTop, uAmbBot;   // sun units
    uniform vec4 uRain, uRainW;   // RAIN step 1c: x the day's rain (0 = dry: the march is what it was), y the density dial, z steps, w reach (m) / the slant per metre of fall, the sky light
    uniform float uScale, uFrame; uniform vec2 uSteps; uniform vec4 uDials, uDials2;   // dials: powder, g, ms decay, maxKm | jitter, the upper decks' shadow softness, the ambient's depth fall-off, 0
    // set by the screen march's main() only: the angle of a march texel (rad, 0 = the dome and the sky fit: level 0, as they were)
    float gPix = 0.0, gFullJ = 0.0, gTm = 0.0;   // gFullJ: the history is on: a whole step's jitter, per frame, at every distance; gTm: out: the cloud's mean distance (m)
    ${FM_A ? 'float gFm = 0.0;   // FOREST-MIST A (WS-056): out: the opacity the forest\'s pockets laid on this ray (they are marched first), for the history\'s reprojection' : ''}
    ${DENSITY_GLSL}
${hdText(hd) ? '    uniform vec4 uMarchK[MAXL];     // HI-DECK: per deck (step k, growth k, 0, 0); a zero (a material without it) reads as 1\n    float mkS(int li) { return uMarchK[li].x > 0.0 ? uMarchK[li].x : 1.0; } float mkG(int li) { return uMarchK[li].y > 0.0 ? uMarchK[li].y : 1.0; }\n' : ''}    ${ATMO_GLSL()}
    // RAIN 13: the light falling on a full deck's top, as a grey (the sun x its height / pi + the sky); x 1 / (1 + 0.75 tau (1 - g)) below it
    float ovcTop() { vec3 E = uSunCol * (max(uSun.y, 0.0) * 0.3183099) + uAmbTop; return dot(E, vec3(0.2126, 0.7152, 0.0722)); }
    float hg(float c, float g) { float g2 = g * g; return (1.0 - g2) / (12.5663706 * pow(1.0 + g2 - 2.0 * g * c, 1.5)); }
    float phase(float c, float g) { return 0.7 * hg(c, g) + 0.3 * hg(c, -0.3 * g); }
    // the light march: optical depth toward the sun from p, within deck li (its self-shadow)
    float lightOD(int li, vec3 p, vec3 L) {
      float od = 0.0, t = 0.0, ds = uLayerA[li].y / (uSteps.y * 1.6);
      for (float i = 0.0; i < 8.0; i += 1.0) {
        if (i >= uSteps.y) break;
        t += ds * (0.5 + i);                                       // steps that lengthen with distance
        vec3 q = p + L * t;
        if (q.y > uLayerA[li].x + uLayerA[li].y * 1.05 || q.y < uLayerA[li].x - 20.0) break;
        od += density(li, q, weather(li, q), true) * ds * (0.5 + i);
      }
      return od * uGlob.x;
    }
    // the decks ABOVE li along the light (A6): three cheap steps through each - the deck below stands in the
    // upper deck's shadow; asked once per deck segment per pixel, not per step (a deck's shadow varies slowly
    // over a cloud below it)
    float upperOD(int li, vec3 p, vec3 L) {
      if (L.y < 0.05) return 0.0;
      float od = 0.0;
      for (int j = 0; j < MAXL; j++) {
        if (j == li || uLayerA[j].z < 0.5 || uLayerA[j].x <= uLayerA[li].x) continue;
        float ta = (uLayerA[j].x - p.y) / L.y, ds = uLayerA[j].y / (3.0 * L.y);
        for (int k = 0; k < 3; k++) { vec3 q = p + L * (ta + (float(k) + 0.5) * ds); od += density(j, q, weather(j, q), true) * ds; }
      }
      return od * uGlob.x;
    }
    // the multi-scatter octaves (Wrenninge): sum a^i exp(-od b^i) phase(g c^i), a = b = c = decay
    vec3 sunLight(float od, float cosT, float rho, float dt) {
      float a = 1.0, s = 0.0, k = uDials.z;
      for (int i = 0; i < 3; i++) { s += a * exp(-od * a) * phase(cosT, uDials.y * a); a *= k; }
      float powder = mix(1.0, 1.0 - exp(-2.0 * rho * uGlob.x * dt * 4.0), uDials.x * (0.5 - 0.5 * cosT));   // darker cores away from the sun
      return uSunCol * s * powder;
    }
    // march(o, d, tScene, jitterK): the decks along the ray from o - (radiance / alpha, alpha), or alpha 0.
    // SEVERAL DECKS (A6): each live deck's slab is cut by the ray into a segment [t0, t1]; the segments are
    // walked in the order of their entry (the decks never overlap in height, so along a ray they never
    // interleave), the transmittance carried from one to the next, the step budget shared.
    // deckEntry(o, d): how far along the ray the first live deck begins (0 inside one, 1e9 if none is met)
    float deckEntry(vec3 o, vec3 d) {
      float tIn = 1e9;
      for (int li = 0; li < MAXL; li++) {
        if (uLayerA[li].z < 0.5) continue;
        float yb = uLayerA[li].x, yt = yb + uLayerA[li].y;
        if (abs(d.y) < 1e-5) { if (o.y >= yb && o.y <= yt) tIn = 0.0; continue; }
        float ta = (yb - o.y) / d.y, tb = (yt - o.y) / d.y;
        if (max(ta, tb) > 0.0) tIn = min(tIn, max(0.0, min(ta, tb)));
      }
      return tIn;
    }
    // RAIN SHAFTS AND THE VEIL (RAIN step 1c, LOOK-1, 16 Nov 2026; RAIN-STUDY-2026-11-16 section 3 (a)). The ray's stretch BELOW the
    // lowest live deck's base, to the scene or the reach, in uRain.z steps: each reads the decks' rain potential (the weather map's
    // A) up-wind by the fall from each base (the shafts slant), x the day's rain; the extinction is the game's own law (07d: R =
    // 12 rain^1.5 mm/h, 0.25 R^0.63 per km) x a dial; lit by the sky's light and the sun the raining deck lets through. Seen from
    // afar it is the shaft under the shower; from inside it, the grey of the near distance (the veil) - the same integral, clipped
    // at the scene's depth. The screen march only (gPix > 0): the dome and the sky's fit never see it.
    void rainSeg(vec3 o, vec3 d, float r0, float r1, float j, float cosT, inout vec3 col, inout float T, inout float tw, inout float tsum) {
      float ns = uRain.z, dt = (r1 - r0) / ns;
      for (int i = 0; i < 8; i++) {
        if (float(i) >= ns || T < 0.01) break;
        float t = r0 + (float(i) + j) * dt;
        vec3 p = o + d * t;
        float A = 0.0, cov = 0.0, ovR = 0.0, thR = 0.0;
        for (int li = 0; li < MAXL; li++) {
          if (uLayerA[li].z < 0.5 || p.y >= uLayerA[li].x) continue;
          vec3 ps = p - vec3(uRainW.x, 0.0, uRainW.y) * (uLayerA[li].x - p.y);
          vec4 w = weather(li, ps);
          if (w.w > A) { A = w.w; cov = w.x; ovR = ovcOf(li); thR = uLayerA[li].y; }
        }
        if (A <= 0.0) continue;
        float R = 12.0 * pow(A * uRain.x, 1.5), ext = 0.00025 * pow(R, 0.63) * uRain.y;
        float Tstep = exp(-ext * dt), a = 1.0 - Tstep;
        vec3 Ls = mix(uAmbBot, uAmbTop, 0.5) * uRainW.z + uSunCol * phase(cosT, 0.5) * exp(-cov * 3.0) * step(-0.05, uSun.y);
        if (ovR > 0.0) Ls = mix(Ls, vec3(ovcTop() / (1.0 + 0.1125 * uGlob.x * uShape.w * thR)), ovR);   // RAIN 13b: under a full deck the veil is lit by its diffused light
        col += T * Ls * a; tw += T * a * t; tsum += T * a; T *= Tstep;
      }
    }
    vec4 march(vec3 o, vec3 d, float tScene, float jitterK) {
      float tMax = min(tScene, uDials.w * 1000.0);
      float s0[MAXL], s1[MAXL]; int ord[MAXL]; int n = 0;
      for (int li = 0; li < MAXL; li++) {
        if (uLayerA[li].z < 0.5) continue;
        float yb = uLayerA[li].x, yt = yb + uLayerA[li].y, t0, t1;
        if (abs(d.y) < 1e-5) { if (o.y < yb || o.y > yt) continue; t0 = 0.0; t1 = tMax; }
        else { float ta = (yb - o.y) / d.y, tb = (yt - o.y) / d.y; t0 = max(0.0, min(ta, tb)); t1 = max(ta, tb); if (t1 <= 0.0) continue; }
        t1 = min(t1, tMax);
        if (t1 <= t0) continue;
        // insertion by the entry distance
        int k = n;
        for (; k > 0; k--) { if (s0[k - 1] <= t0) break; s0[k] = s0[k - 1]; s1[k] = s1[k - 1]; ord[k] = ord[k - 1]; }
        s0[k] = t0; s1[k] = t1; ord[k] = li; n++;
      }
      float r0 = 0.0, r1 = -1.0;
      if (uRain.x > 0.0 && gPix > 0.0) {
        float yb = 1e9; for (int li = 0; li < MAXL; li++) if (uLayerA[li].z > 0.5) yb = min(yb, uLayerA[li].x);
        float rEnd = min(tScene, uRain.w);
        if (o.y < yb) { r1 = d.y > 1e-5 ? min(rEnd, (yb - o.y) / d.y) : rEnd; }
        else if (d.y < -1e-5) { r0 = (yb - o.y) / d.y; r1 = rEnd; }
      }
      bool rainOn = r1 > r0 + 1.0;
      ${FM_A ? '' : 'if (n == 0 && !rainOn) return vec4(0.0);'}
      vec3 col = vec3(0.0); float T = 1.0, tw = 0.0, tsum = 0.0;
      vec3 L = uSun.xyz; float cosT = dot(d, L), cosM = dot(d, uMoon.xyz);
      float N = uSteps.x, budget = N * 4.0 + 64.0, used = 0.0;   // the step budget, shared by the decks
      // a jitter per PIXEL (interleaved gradient noise) breaks the banding. Without a history it is frozen to the screen (uFrame 0): the
      // clouds slide under a fixed grain, the "smoke pattern" (the study's C1). With one (the main view) it moves per frame and the history averages it
      float j = fract(52.9829189 * fract(0.06711056 * gl_FragCoord.x + 0.00583715 * gl_FragCoord.y) + uFrame * 0.618034);
${FM_A ? FM_MARCH : ''}      if (rainOn && (n == 0 || r0 <= s0[0])) { rainSeg(o, d, r0, r1, j, cosT, col, T, tw, tsum); rainOn = false; }
      for (int s = 0; s < MAXL; s++) {
        if (s >= n || T < 0.01) break;
        int li = ord[s]; float t0 = s0[s], t1 = s1[s];
        // THE STEP: N steps over the slab when the path is short; a floor and a ceiling on the step so a
        // grazing path (tens of km through the layer) is marched at a length that resolves a cloud, then
        // 0.4 % of the distance (a far cloud is small on screen; 4N steps reach the horizon); empty air is crossed in strides -
        // three steps where the weather map is clear, one and a half where the column is but the noise
        // is not - and the march stops when the light is gone (T < 1 %) or the path ends
${hdText(hd) ? '        float hdS = mkS(li), hdG = mkG(li);   // HI-DECK\n        float dt0 = clamp((t1 - t0) / N, 24.0 * hdS, 60.0 * hdS);\n' : '        float dt0 = clamp((t1 - t0) / N, 24.0, 60.0);\n'}        // with the history the sample positions are averaged over a whole step at every distance: nothing is anchored to the ray's entry any more (the study's C2)
        float t = gFullJ > 0.5 ? t0 + max(dt0, t0 * 0.004${hdText(hd) ? ' * hdG' : ''}) * j : t0 + dt0 * j * jitterK * smoothstep(8000.0, 1500.0, t0);   // the jitter's amplitude (a dial: grain against banding) - near only: far, the fine steps need none and the grain read as blocks
        float upOD = -1.0;                                          // the decks above, asked at the first dense step
        float stride = 0.0, fine = 0.0;                             // LOOK-1 2a (the study's C3): the screen march steps back on a hit: a stride that lands in cloud may have jumped its edge, so a wisp thinner than the stride came and went with the camera (Schneider 2015)
        for (int i = 0; i < 320; i++) {
          if (used >= budget || T < 0.01 || t > t1) break;
          used += 1.0;
          float dt = max(dt0, t * 0.004${hdText(hd) ? ' * hdG' : ''});                          // never finer than ~an eighth of a pixel's footprint: a far cloud is small
          vec3 p = o + d * t;
          vec4 w = weather(li, p);
          if (w.x <= 0.0 && fine <= 0.0) { t += dt * 3.0; stride = 3.0; continue; }
          // the footprint against the texel: beyond ~5 km a pixel covers more than a detail texel, and sampling below its own frequency re-dealt the rims at every sub-pixel move
          if (gPix > 0.0) { float fp = t * gPix; gLodD = max(0.0, log2(fp * ${ND}.0 / uGlob.z)); gLodB = max(0.0, log2(fp * ${NB}.0 / uLayerA[li].w)); }
          float rho = w.x <= 0.0 ? 0.0 : density(li, p, w, false);
          gLodD = 0.0; gLodB = 0.0;
          if (rho <= 0.0) { if (fine > 0.0) { fine -= 1.0; t += dt; stride = 0.0; continue; } t += dt * 1.5; stride = 1.5; continue; }
          if (stride > 0.0 && gPix > 0.0) { t = max(t0, t - dt * stride); stride = 0.0; fine = 3.0; continue; }
          stride = 0.0;
          if (upOD < 0.0) upOD = upperOD(li, p, L) * uDials2.y;   // softened like the ground's tile: the light that scatters through and round the deck above
          float h = clamp((p.y - uLayerA[li].x) / uLayerA[li].y, 0.0, 1.0);
          float Tstep = exp(-rho * uGlob.x * dt);
          vec3 Ls = vec3(0.0); float odS = 0.0;
          if (uSun.y > -0.1) { odS = lightOD(li, p, L); Ls += sunLight(odS + upOD, cosT, rho, dt); }
          if (uMoon.w > 0.0) Ls += uMoonCol * exp(-lightOD(li, p, uMoon.xyz)) * phase(cosM, uDials.y);
          // the sky's light: dimmed under a deck above (to half at most - the sides see round it), and inside the
          // cloud by the depth toward the sun (the sun's march, a proxy for the depth under the top: a core is
          // darker than a fringe - the flat grey underside had no such gradation), never below a third
          // THE OVERCAST'S LIGHT (RAIN 13, 21 Nov; the 18 Nov shoot read the march itself: the storm deck's radiance ~0.01, blue, the same
          // with the sky's light off or the sun off - the deck was nearly BLACK and the thin haze before it was all the eye saw). The
          // march carries the sun's light only along near-straight paths (the octaves: exp(-od a)), which 4 km of cloud kills; a real
          // overcast is bright because the light DIFFUSES down through it - a plane-parallel cloud of optical depth tau passes
          // ~1 / (1 + 0.75 tau (1 - g)) of what falls on its top (the two-stream result; g 0.85 for droplets), and the many scatterings
          // mix the hues: neutral. So on a full deck (ovcOf) the sky light term is that diffuse light: the sun and the sky on the top
          // (uSunCol x the sun's height / pi + uAmbTop), through the cloud ABOVE the sample (tau x (1 - h): brighter toward the top),
          // grey. tau = sigma x the column's mean density (S.ovcRho, 0.1 since the user's look) x the deck's thickness: a 300 m stratus passes 0.79, a 4 km
          // storm ~7 %. A fair or broken sky (ovcOf 0) is exactly as it was. No new program: two lines in the march.
          float ovG = ovcOf(li);
          vec3 ambL = mix(uAmbBot, uAmbTop, h) * (0.5 + 0.5 * exp(-upOD)) * (0.35 + 0.65 * exp(-odS * uDials2.z));
          if (ovG > 0.0) { float tauA = uGlob.x * uShape.w * uLayerA[li].y * (1.0 - h);
            ambL = mix(ambL, vec3(ovcTop() / (1.0 + 0.1125 * tauA)), ovG); }
          Ls += ambL;
          float a = 1.0 - Tstep;
          col += T * Ls * a;
          tw += T * a * t; tsum += T * a;
          T *= Tstep;
          t += dt;
        }
      }
      if (rainOn) rainSeg(o, d, r0, r1, j, cosT, col, T, tw, tsum);
      float alpha = 1.0 - T;
      if (alpha < 0.002) return vec4(0.0);
      // the aerial perspective and the mist at the cloud's transmittance-weighted mean distance
      float tm = tsum > 0.0 ? tw / tsum : s0[0];
      gTm = tm;
      vec3 c = col / max(alpha, 1e-4);
      // THE OVERCAST'S AIR (RAIN 12b, 17 Nov; the 18:05 shoot: the storm deck OPAQUE at the screen's centre, alpha 0.997, and still blue):
      // the haze was taken at the cloud's MEAN distance - kilometres deep in a 4 km deck whose thin base lets the eye in - so the clear
      // sky's blue in-scatter of kilometres of air was laid over a cloud that IS that air. The clear air ends at the deck: on a full deck
      // (ovcOf) the haze is taken at the first deck's entry (after gTm: the history keeps the cloud's mean distance). Every fair and
      // broken sky keeps the mean distance, exactly as it was
      float ovA = 0.0;
      if (n > 0) { ovA = ovcOf(ord[0]); if (ovA > 0.0) tm = mix(tm, s0[0], ovA); }
      // (RAIN 13b) and the air under a full deck is lit by the deck, not by the sun and the blue dome: there the haze's in-scatter takes
      // the cloud's own neutral light (its transmittance kept) - the 18 Nov read: the blue the eye saw was this in-scatter
      if (uAtmoAP.z > 0.5) { vec4 ap = apScaled(apSample(d, tm * 0.001)); c = c * ap.a + mix(ap.rgb, vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))) * (1.0 - ap.a), ovA); c = mistApply(c * uScale, d, tm, o.y) / uScale; }
      return vec4(c * uScale, alpha);
    }`;
  // the fullscreen march: the ray from the inverse projection, the scene's depth from the resolve target
  // THE SCENE'S DEPTH, EITHER CONVENTION (PERF 2026-09-23, app.js): the renderer's buffer is REVERSED
  // float (1 at the near plane, 0 at the far; w = n f / (d (f - n) + n)) where EXT_clip_control is,
  // else logarithmic (w = (far + 1)^d - 1). uDZ = (1 when reversed, near, far); the three reads below
  // are the only places the clouds touch the convention.
  const DZ_GLSL = `uniform vec3 uDZ;
    float dzW1(float dz) { return uDZ.x > 0.5 ? uDZ.y * uDZ.z / (dz * (uDZ.z - uDZ.y) + uDZ.y) + 1.0 : exp2(dz * uLogFar); }   // 1 + the view-axis distance
    bool dzSky(float dz) { return uDZ.x > 0.5 ? dz <= 0.0 : dz >= 0.99999; }
    float wDz(float w) { return uDZ.x > 0.5 ? uDZ.y * (uDZ.z - w) / (max(w, uDZ.y) * (uDZ.z - uDZ.y)) : log2(1.0 + w) / uLogFar; }`;
  // WS-149 THE DEPTH WHERE THIS RAY WAS LAST FRAME (the user, 1 Dec, dusk: "the outline of the trees seem to lag behind the
  // sky"). The march and the composite read the PREVIOUS frame's depth (they run before the scene / inside it). Where the
  // march stops at that depth - every texel while the forest mist is live (no G650 march-through), or an eye inside a
  // deck - a turning eye cut the clouds out in the trees' LAST pose: a strip of bare sky trailing every crown, and the
  // composite's depth-aware upsample, weighing by the same stale depth, kept it. The depth is read where this ray met that
  // frame: the direction first (exact for a turn), then the point at that depth (the eye's move, the parallax). Two reads
  // and two products a texel. uRP.x 0 (a mirror, a capture, the first frame, ?cldrp=0): the plain read as it was.
  // A RAY THAT WAS OFF THE SCREEN last frame (the strip a turn brings in at the leading edge: ~250 px a frame at 5K on a
  // 3 deg turn) has no depth to read: it is SKY (rpDepth), as G650 marches what it cannot trust - the clouds marched whole,
  // the key the far plane, the composite's depth test against THIS frame's scene hiding them behind a crown. (The first cut
  // read the plain stale depth there: the box's 05:13 run, a block of cut-out cloud at the leading edge, 1.7 px.)
  const RP_GLSL = `
    uniform vec4 uRP; uniform mat4 uPrevD;   // x: on; yzw: this eye less the depth frame's | that frame's view-projection, relative to its eye
    uniform float uRPNear;   // WS-405: nearer than this (view-axis metres) the depth stays where it was on the screen - it rides with the eye
    vec2 rpUv(vec3 p, float w) { vec4 c = uPrevD * vec4(p, w); if (c.w <= 1e-6) return vec2(-1.0); vec2 u = c.xy / c.w * 0.5 + 0.5; return (u.x >= 0.0 && u.x <= 1.0 && u.y >= 0.0 && u.y <= 1.0) ? u : vec2(-1.0); }
    // FOG-DISC (the user, 19 Dec): the depth read there is along LAST frame's view axis, from LAST frame's eye. The point this ray met is eye + d t,
    // and its last-frame axis distance is a t + b (a, b: the old matrix's w row on d and on the eye's move) - so t is exact, and so is the distance
    // along THIS view's axis. Read as it was, a turn put the mist of the side it left behind its own ground, and the depth test dropped it
    float rpW1(float z, vec3 d, vec3 dv) {
      float w1 = dzW1(z); if (uRP.x < 0.5 || dzSky(z)) return w1;
      float a = (uPrevD * vec4(d, 0.0)).w, b = (uPrevD * vec4(uRP.yzw, 1.0)).w; if (a < 1e-3) return w1;
      return 1.0 + max(0.0, (w1 - 1.0 - b) / a) * max(1e-4, -dv.z);
    }
    // WS-405 (the user, 21 Dec: "the clouds render on top", the twin-boom aeroplane torn apart by cloud in the chase view): the move above
    // takes the world as standing still, but the aeroplane in the chase view (the cockpit in the pilot's) moves WITH the eye: last frame
    // it stood on the same pixels, and the moved read of its wing landed on the sky beside it. The march then saw the cloud behind the
    // wing and FOG-UNDER (depth test GREATER: what stands before the cloud) laid that cloud over it. A surface nearer than uRPNear on the
    // pixel's own spot is that aeroplane: the plain read, never the move
    float rpDepth(vec3 d, vec3 dv, vec2 uv) {
      float z0 = texture(uDepth, uv).r;
      if (uRP.x < 0.5 || (!dzSky(z0) && dzW1(z0) - 1.0 < uRPNear)) return z0;
      float zSky = uDZ.x > 0.5 ? 0.0 : 1.0;
      vec2 u = rpUv(d, 0.0); if (u.x < 0.0) return zSky;
      float z = texture(uDepth, u).r;
      vec2 u2 = rpUv(d * (dzSky(z) ? 1e5 : (rpW1(z, d, dv) - 1.0) / max(1e-4, -dv.z)) + uRP.yzw, 1.0);
      return u2.x < 0.0 ? z : texture(uDepth, u2).r;
    }`;
  const marchFrag = () => `precision highp float; precision highp sampler3D; precision highp sampler2DArray;
    ${GLSL3_OUT}
    layout(location = 1) out highp vec4 outK;
    varying vec2 vUv;
    uniform sampler2D uDepth;
    uniform mat4 uInvProj, uCamMat; uniform vec3 uCamPos; uniform vec2 uRes; uniform float uLogFar;
    uniform vec2 uMT;   // the history on (1 / 0), the texel's angle (rad)
    uniform float uThruN;   // CRAFT-THRU (WS-955, 2 Jan 2027; live depth only, 0 = off): what stands nearer than this - the aeroplane, the cabin - never ends the march. Where it ended, the fog behind the aeroplane was empty: each turn uncovered a hole that filled up again over a dozen pictures (a grid beside the wing), and its thin-fog texels met the thick ones at every edge (the cockpit's outline in cloud). The fog in front of it is COMP_FRAG('UNDER')'s, by its distance
    uniform vec2 uMJ;   // the ray's sub-texel offset this frame (uv); the depth and the key stay on the texel's centre, so the ridge's edge does not wobble
    ${DZ_GLSL}
    ${RP_GLSL}
    ${MARCH_GLSL(true)}
    void main() {
      gPix = uMT.y; gFullJ = uMT.x;
      vec2 ndc = vUv * 2.0 - 1.0;
      vec4 v = uInvProj * vec4(ndc, 1.0, 1.0); vec3 dv = normalize(v.xyz / v.w);
      vec3 d = normalize(mat3(uCamMat) * dv), o = uCamPos;
      vec3 dr = d;
      if (uMT.x > 0.5) { vec4 vj = uInvProj * vec4(ndc + uMJ * 2.0, 1.0, 1.0); dr = normalize(mat3(uCamMat) * normalize(vj.xyz / vj.w)); }
      // the scene's depth (logarithmic: w = (far + 1)^depth - 1, the clip w = the view depth), where this ray was last frame (WS-149)
      float dz = rpDepth(d, dv, vUv);
      float w1 = rpW1(dz, d, dv), tScene = dzSky(dz) ? 1e9 : (w1 - 1.0) / max(1e-4, -dv.z);
      // G650 THE STALE DEPTH NEARER THAN THE CLOUDS IS SKY: this depth is the PREVIOUS frame's (the march runs before the
      // scene), and while the camera orbits a near silhouette (the aeroplane 15 m away) stood a frame behind - the march
      // stopped at it where there is sky now, a hole in the clouds in the aeroplane's last pose, trailing it. What stands
      // nearer than the first deck can hide a cloud but never sit in front of one inside the march, so such a texel is
      // marched to the end and its key (the composite's depth, below) is the FAR plane: the composite's depth test against
      // THIS frame's scene hides whatever is really there (a key at the object's own distance passed the equal test and
      // painted clouds over the treetops - the first cut).
      bool thru = ${FM_A ? 'uMist[8].w < 0.5 && ' : ''}tScene < deckEntry(o, d); 
      // (only in a band along its edge, where a turn can uncover the sky within a picture or two: behind the middle of a wing or a cabin wall nobody sees the fog, and the 1060 paid
      // 10 ms for it in the cockpit in rain. 24 depth reads, on the aeroplane's own texels alone)
      if (!thru && tScene < uThruN) for (int i = 0; i < 24; i++) { float a = 0.7853982 * float(i); int q = i / 8;
        float zb = texture(uDepth, clamp(vUv + vec2(cos(a), sin(a)) * (q == 0 ? 4.0 : q == 1 ? 12.0 : 28.0) / uRes, 0.0, 1.0)).r; if (dzSky(zb) || dzW1(zb) - 1.0 > uThruN) { thru = true; break; } }   // (FOREST-MIST A: the pockets begin at the eye, so a live pocket never marches through)
      vec4 mc = march(o, dr, thru ? 1e9 : tScene, uDials2.x);
      outK = vec4((thru ? dzW1(uDZ.x > 0.5 ? 0.0 : 1.0) : w1) * 0.001, gTm * 0.001, ${FM_A ? 'mc.a > 0.002 ? min(gFm / mc.a, 1.0) : 0.0' : '0.0'}, 1.0);    // r: the distance (km) this texel saw, for the upsample - a half float holds a distance to 0.1 %, a log depth only to 2 %; g: the cloud's own mean distance (km), for the reprojection; b (FOREST-MIST A): the forest mist's share of the texel's opacity
      gl_FragColor = mc;
    }`;
  // THE TEMPORAL PASS (LOOK-1 2a; the study's T1 and F2, Schneider & Vos 2015, Karis 2014, Salvi 2016). The march had no history, so a thin edge was re-cut on every camera
  // move. Per march texel: where this cloud was last frame (the ray x the cloud's mean distance, against the previous frame's matrix, the drift's advance added), the history read
  // there (bilinear), kept inside the current 3x3's mean +- sigma in YCoCg so a real change gets through, and blended in. THE HISTORY IS NEVER RESET BECAUSE THE CAMERA MOVED: that is the
  // flicker this exists to cure. The current frame only weighs more off-screen (all of it) and where the scene's depth steps inside the 3x3 (a ridge, the aeroplane: half), where
  // the texel's history may be another surface. An empty neighbourhood reprojects at 8 km: a turn does not care how far, and a slow eye moves little at that range. The output is
  // premultiplied: a bilinear read of a straight colour bleeds the empty texels' black into every rim.
  const HIST_FRAG = () => `precision highp float; precision highp sampler2D;
    ${GLSL3_OUT}
    varying vec2 vUv; uniform sampler2D uCur, uKT, uHist; uniform mat4 uInvProj, uCamMat, uPrevVP; uniform vec3 uDelta; uniform vec4 uTK;   // uTK: a history exists, the current's weight, the unit's ratio (the night's pre-exposure), gamma
    ${FM_A ? 'uniform float uFmW; uniform vec3 uDeltaM;   // FOREST-MIST A (WS-056): the eye\'s move plus the MIST\'s own drift (its pockets sit on the land; deck 0\'s wind is the clouds\')' : ''}
    vec3 toY(vec3 c) { return vec3(0.25 * c.r + 0.5 * c.g + 0.25 * c.b, 0.5 * c.r - 0.5 * c.b, -0.25 * c.r + 0.5 * c.g - 0.25 * c.b); }
    vec3 fromY(vec3 c) { return vec3(c.x + c.y - c.z, c.x + c.z, c.x - c.y - c.z); }
    void main() {
      ivec2 p = ivec2(gl_FragCoord.xy), sz = textureSize(uCur, 0);
      // FOG-UNDER: the bounds the history is kept inside come from THIS surface's texels alone (a key within twice the centre's). Beside the strip a
      // turn brings in, the far-marched neighbours opened the bounds and last frame's own strip came through: a white line at the old screen's edge
      float kc = max(1e-6, texelFetch(uKT, p, 0).r), nS = 0.0;
      vec4 m1 = vec4(0.0), m2 = vec4(0.0), cen = vec4(0.0); float bestA = -1.0, bestT = 0.0, k0 = 1e9, k1 = 0.0;${FM_A ? ' float bestM = 0.0;' : ''}
      for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
        ivec2 q = clamp(p + ivec2(i, j), ivec2(0), sz - 1);
        vec4 s = texelFetch(uCur, q, 0); ${FM_A ? 'vec3 k = texelFetch(uKT, q, 0).rgb;' : 'vec2 k = texelFetch(uKT, q, 0).rg;'}
        vec4 y = vec4(toY(s.rgb * s.a), s.a);
        if (i == 0 && j == 0) cen = y;
        k0 = min(k0, k.x); k1 = max(k1, k.x);
        if (k.x > 2.0 * kc || k.x < 0.5 * kc) continue;
        m1 += y; m2 += y * y; nS += 1.0;
        if (s.a > bestA) { bestA = s.a; bestT = k.y;${FM_A ? ' bestM = k.z;' : ''} }
      }
      vec4 o = cen;
      if (uTK.x > 0.5) {
        nS = max(nS, 1.0); vec4 mu = m1 / nS, sg = sqrt(max(m2 / nS - mu * mu, vec4(0.0)));
        vec4 v = uInvProj * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
        vec3 d = normalize(mat3(uCamMat) * normalize(v.xyz / v.w));
        // (WS-056: the forest mist was reprojected with deck 0's drift - its history slid downwind of the land it sits on, at a
        // few hundred metres where a metre is many texels: the fog drifting. A texel is moved by its mist's share of the mist's
        // own drift and the rest by the deck's)
        vec4 cp = uPrevVP * vec4(d * (bestA > 0.002 && bestT > 0.0 ? bestT * 1000.0 : 8000.0) + ${FM_A ? 'mix(uDelta, uDeltaM, bestM)' : 'uDelta'}, 1.0);
        vec2 up = cp.xy / max(cp.w, 1e-4) * 0.5 + 0.5;
        if (cp.w > 0.0 && up.x >= 0.0 && up.x <= 1.0 && up.y >= 0.0 && up.y <= 1.0) {
          vec4 h = texture(uHist, up); h.rgb *= uTK.z; h = vec4(toY(h.rgb), h.a);
          h = clamp(h, mu - uTK.w * sg, mu + uTK.w * sg);
          float w = k1 / max(k0, 1e-3) > 1.15 ? max(uTK.y, 0.5) : uTK.y;
          ${FM_A ? '// WS-056: the mist spans the eye to the ground - no one depth reprojects it, so its history is kept shorter (it lagged a moving eye)\n          w = mix(w, max(w, uFmW), bestM);' : ''}
          o = mix(h, cen, w);
        }
      }
      gl_FragColor = vec4(max(fromY(o.rgb), vec3(0.0)), clamp(o.a, 0.0, 1.0));
    }`;
  // THE DOME MARCH (C3): the same layer on a sphere round the eye - for the reflection probe (the
  // water and the skin reflect the clouds) and the shed's backdrop (one sky) - no scene depth, the
  // eye a uniform (the craft's place in the world; the shed stands at the field), a frame yaw like the
  // dome's, fewer steps (a probe texel is coarse), blended over the dome in linear radiance
  const DOME_VERT = `varying vec3 vD; void main(){ vD = (modelMatrix * vec4(position,1.0)).xyz - cameraPosition; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
  const domeFrag = () => `precision highp float; precision highp sampler3D; precision highp sampler2DArray;
    ${GLSL3_OUT}
    varying vec3 vD; uniform vec3 uEye;
    ${MARCH_GLSL()}
    void main() {
      vec3 d = normalize(vD);
      { float c = cos(uFrame), s = sin(uFrame); d = vec3(d.x * c + d.z * s, d.y, -d.x * s + d.z * c); }   // into the world's frame
      vec4 m = march(uEye, d, 1e9, 0.0);
      if (m.a < 0.002) discard;
      gl_FragColor = m;
    }`;
  // THE SKY FRACTION (A6): the share of the celestial dome a deck covers as an observer on the ground sees
  // it - the cover a METAR reports (a 4/8 cumulus sky is half cloud to the eye, sides included, though its
  // shadow takes a third of the ground). Four eyes across the tile, each a 64 x 32 lat-long hemisphere
  // (azimuth along u, elevation along v), the decks marched from 2 m up, the alpha written; read back and
  // weighted by solid angle. The cover fit bisects each deck's coverage gain onto it.
  const SKY_W = 64, SKY_H = 32, SKY_EYES = 4;
  const skyFrag = () => `precision highp float; precision highp sampler3D; precision highp sampler2DArray;
    ${GLSL3_OUT}
    varying vec2 vUv; uniform vec4 uSkyEye;   // the tile's span, the ground height, 0, 0
    ${MARCH_GLSL()}
    void main() {
      float eye = floor(vUv.y * ${SKY_EYES}.0), v = fract(vUv.y * ${SKY_EYES}.0);
      float az = vUv.x * 6.2831853, el = v * 1.5707963;
      vec3 d = vec3(cos(el) * cos(az), sin(el), cos(el) * sin(az));
      vec2 q = (vec2(mod(eye, 2.0), floor(eye * 0.5)) * 0.5 + 0.25) * uSkyEye.x - uDriftA[0].xy;
      vec4 m = march(vec3(q.x, uSkyEye.y + 2.0, q.y), d, 1e9, 0.0);
      gl_FragColor = vec4(m.a, 0.0, 0.0, 1.0);
    }`;
  let skyMat = null, skyRT = null;
  // skyFraction(r): the solid-angle-weighted share of the four hemispheres with alpha over a half
  function skyMats() {
    if (skyMat) return;
    const uni = Object.assign({}, U, { uSkyEye: { value: new THREE.Vector4(40000, 0, 0, 0) } });
    if (typeof ATMO !== 'undefined' && ATMO.apUniforms) { uni.uApAtlas = ATMO.apUniforms.uApAtlas; uni.uAtmoAP = ATMO.apUniforms.uAtmoAP; uni.uMist = ATMO.apUniforms.uMist; if (ATMO.apUniforms.uApK) uni.uApK = ATMO.apUniforms.uApK; }
    else { uni.uAtmoAP = { value: new Float32Array(4) }; uni.uApK = { value: new Float32Array([1, 0]) }; }
    skyMat = (typeof MATLIB !== 'undefined' ? MATLIB : require('./matlib.js')).make(THREE, 'shader', { uniforms: uni, vertexShader: QUAD_VERT, fragmentShader: skyFrag(), glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, toneMapped: false }, 'sky / clouds / sky map');
    skyRT = new THREE.WebGLRenderTarget(SKY_W, SKY_H * SKY_EYES, { type: THREE.FloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
  }
  // the sky pass drawn once without a readback while the noise still bakes: its program compiles then (a
  // 260 ms step measured when the first fit compiled it mid-flight), not on the first fit
  function warmSky(r) {
    skyMats();
    const prev = r.getRenderTarget();
    quad.material = skyMat; r.setRenderTarget(skyRT); r.render(fsScene, fsCam);
    r.setRenderTarget(prev);
  }
  function skyRender(r) {
    skyMats();
    skyMat.uniforms.uSkyEye.value.set(map ? map.span : 40000, 0, 0, 0);
    const prev = r.getRenderTarget();
    quad.material = skyMat; r.setRenderTarget(skyRT); r.render(fsScene, fsCam);
    r.setRenderTarget(prev);
  }
  function skyShare(px) {
    let s = 0, w = 0;
    for (let j = 0; j < SKY_H * SKY_EYES; j++) { const el = ((j % SKY_H) + 0.5) / SKY_H * Math.PI / 2, sa = Math.cos(el);   // the ring's solid angle
      for (let i = 0; i < SKY_W; i++) { w += sa; if (px[(j * SKY_W + i) * 4] > 0.5) s += sa; } }
    return w > 0 ? s / w : 0;
  }
  // the synchronous read (the rig's instrument: CLOUDS.skyFraction()) - it drains the GPU queue
  function skyFraction(r) {
    skyRender(r);
    const px = new Float32Array(4 * SKY_W * SKY_H * SKY_EYES);
    const prev = r.getRenderTarget(); r.setRenderTarget(skyRT); r.readRenderTargetPixels(skyRT, 0, 0, SKY_W, SKY_H * SKY_EYES, px); r.setRenderTarget(prev);
    return skyShare(px);
  }
  // the fit's read: ASYNC (a PBO and a fence, r186's readRenderTargetPixelsAsync) - the frame never waits on the
  // GPU; the share lands a frame or two later (the synchronous read cost 20-47 ms a step, the frame serialised)
  function skyFractionAsync(r) {
    skyRender(r);
    const px = new Float32Array(4 * SKY_W * SKY_H * SKY_EYES);
    return r.readRenderTargetPixelsAsync(skyRT, 0, 0, SKY_W, SKY_H * SKY_EYES, px).then(b => skyShare(b || px));
  }
  // ATMO's own GLSL: the AP atlas sample + the mist (the splice's functions, verbatim)
  const ATMO_GLSL = () => (typeof ATMO !== 'undefined' && ATMO.GLSL) ? ATMO.GLSL.AP + (ATMO.GLSL.MIST_CLOUD || ATMO.GLSL.MIST) : 'uniform vec4 uAtmoAP; vec4 apSample(vec3 d, float k) { return vec4(0.0, 0.0, 0.0, 1.0); } vec4 apScaled(vec4 a) { return a; } vec3 mistApply(vec3 c, vec3 d, float D, float y) { return c; }';
  // THE COMPOSITE: the march's radiance tone-mapped like the dome, alpha over the frame in display
  // space, through a depth-aware upsample - the four half texels round the pixel weighted by the
  // bilinear weight x the nearness of the depth they saw to the pixel's own (both logarithmic depths
  // turned back into distances), so the ridge keeps its edge; where no texel agrees, plain bilinear
  // INSIDE THE SCENE PASS (A6, 2026-09-20 - the playtest: "a 1-px sky line round the plane over clouds"):
  // the composite was a draw over the RESOLVED frame, and a resolved pixel on the aeroplane's silhouette
  // is a blend of skin and sky whose ONE depth says "skin" - so no cloud was laid there and the sky half
  // of the blend stayed blue over a grey cloud: the line. The composite is a fullscreen quad IN the world
  // scene now, drawn last, depth-tested per MSAA sample against the scene at the cloud's own distance
  // (gl_FragDepth from the march's key, in the renderer's logarithmic convention): the skin's samples
  // reject it, the sky's take it, the resolve blends - the edge is anti-aliased like any other. One draw
  // in the pass, no second resolve (the 7 ms of G425 was a draw into the target AFTER its resolve).
  // FOG-UNDER (the user, 19 Dec: the mist "lagging behind the trees swaying ... still a marked outline", bare strips at the screen's edge on a fast
  // turn): the mist's distance is last frame's, so a sample that has something NEARER now (a leaf that swayed in, a crown past a ridge, the strip
  // a turn brings in) rejects it and stood bare. COMP_FRAG('UNDER') is a second quad with the OPPOSITE depth test at the very same depth: each sample
  // gets exactly one of the two. It lays the mist a nearer neighbour has: the 3x3's, else a wider ring's; in the strip the nearest texel that was
  // on the screen; with none, this pixel's forest mist alone (a cloud far behind is never laid on a leaf)
  // FOG-IN (the user, 20 Dec, from inside a cloud: "tree rims still visible in places"): the ground beyond HALF the far plane was taken for the sky and its
  // crowns' rims stood bare; from inside a cloud the far plane is 3 km, so that was a whole hillside. The sky starts at 0.9 of it now, as FOG-OVER has it,
  // and a rim against the sky with no nearer neighbour gets the sky's mist by its own distance (6400 bright dots in the user's view -> 0)
  // FOG-OVER (the user, 19 Dec, at dawn: "a light line" along every treetop): at a crown's rim the pixel's mist is the crown's, thin, and the samples
  // of the pixel that see the SKY got that too: the cloud that covers the sky beside them was missing, and the bright dawn behind it stood bare. A
  // third quad just short of the far plane (its own flat depth, no gl_FragDepth: the ground is refused before the shader runs): the sky samples of a
  // pixel whose mist is the ground's get the cloud of the nearest texel that saw the sky, less what the first quad laid. In the open sky (the five
  // keys all the sky's) it ends after five reads
  const COMP_FRAG = kind => `${kind ? '#define ' + kind + ' 1\n' : ''}varying vec2 vUv; uniform sampler2D uCloudTex, uKeyTex, uDepth, uSkipM; uniform vec2 uTexel, uSkipN; uniform float uSkip; uniform float uUp, uLogFar, uDepthK, uPM, uKSel, uCabM, uThruN; uniform mat4 uInvProj, uCamMat;
    ${DZ_GLSL}
    ${RP_GLSL}
    float dist(float dz) { return dzW1(dz); }
    void main() {
      // CLOUD-SKIP (A0 25 Dec, batch 2: the composites cost as much as the march on the 1060, 5.5-9 ms with it): this quad writes gl_FragDepth, so no
      // early depth test spares it - every pixel ran the 3x3 upsample and its depth math, the empty sky and the ground included. A pixel whose
      // 3x3 blocks of 8x8 march texels round its texel all hold alpha < 0.002 (uSkipM, the max per block, cloudSkipMask) ends here: the reads it
      // would take are inside them (the 3x3 at +-1, FOG-UNDER's rings at +-8), its alpha is a weighted mean of theirs (never above the largest)
      // and the line 'c.a < 0.002 -> discard' below throws it away anyway: the same picture, sample for sample. FOG-UNDER's strip a turn
      // brings in reads far off (ov): such a pixel is never skipped. ?cldskip=0: off, as before
      #ifndef OVER
      if (uSkip > 0.5 && uDepthK > -0.5) {
        bool farR = false;
        #if defined(UNDER)
        { vec2 n0 = vUv * 2.0 - 1.0; vec4 v0 = uInvProj * vec4(n0, 1.0, 1.0); vec3 w0 = normalize(mat3(uCamMat) * normalize(v0.xyz / v0.w));
          vec4 p0 = uPrevD * vec4(w0, 0.0); vec2 u0 = p0.xy / max(p0.w, 1e-4) * 0.5 + 0.5; farR = uRP.x > 0.5 && p0.w > 0.0 && (u0.x < 0.0 || u0.x > 1.0 || u0.y < 0.0 || u0.y > 1.0); }
        #endif
        if (!farR) { vec2 cell = floor(floor(vUv / uTexel - 0.5) / 8.0); float m = 0.0;
          for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 cc = clamp(cell + vec2(float(i), float(j)), vec2(0.0), uSkipN - 1.0); m = max(m, texture2D(uSkipM, (cc + 0.5) / uSkipN).r); }
          if (m < 0.5) discard; }
      }
      #endif
      // the cloud's depth: the key (the transmittance-weighted mean distance along this pixel's ray) as the
      // renderer's log depth - log2(1 + w) / log2(far + 1), w the view-axis distance
      // WS-304 (the user 12 Dec: a dashed outline of a mountain's peak hidden in the clouds, and a thin line inset from the screen's
      // edge on a fast turn): THE DEPTH FOLLOWS THE COLOUR. The upsample below takes the colour from the march texels whose key
      // agrees with this pixel's own depth, but the depth was the NEAREST texel's key - at a half-res edge the other side's half the
      // time. A pixel on the hidden peak took the sky's far key: the cloud over it was rejected by the mountain, the bare rock showed
      // (the dots). A pixel off the screen last frame (sky, the strip a turn brings in) took a crown's key: its whole-marched mist
      // passed in front of the crown (the line). The key is now the one of the texel the colour leans on most (kSel below)
      float kSel = texture2D(uKeyTex, vUv).r;
      #ifdef OVER
      float kSky = 0.0009 * dzW1(uDZ.x > 0.5 ? 0.0 : 1.0);
      { float k0 = kSel; for (int i = 0; i < 4; i++) k0 = min(k0, texture2D(uKeyTex, vUv + vec2(i < 2 ? -1.0 : 1.0, i == 0 || i == 2 ? -1.0 : 1.0) * uTexel).r); if (k0 > kSky) discard; }
      #endif
      vec4 c;
      if (uUp < 0.5) { c = texture2D(uCloudTex, vUv); if (uPM > 0.5) c.rgb /= max(c.a, 1e-4); }
      else {
        // the 3x3 march texels round the pixel, each weighted by a tent on its distance x the nearness
        // of the depth it saw to this pixel's: the jitter's grain averages out, the ridge keeps its edge
        vec2 q = vUv / uTexel - 0.5, b = (floor(q) + 0.5) * uTexel, f = fract(q);
        // (WS-149: the pixel's depth where its ray was last frame - the march's keys are, so the two agree on where a crown is)
        vec2 ndcP = vUv * 2.0 - 1.0; vec4 vP = uInvProj * vec4(ndcP, 1.0, 1.0); vec3 dvP = normalize(vP.xyz / vP.w);
        vec3 dW = normalize(mat3(uCamMat) * dvP); float dm = rpW1(rpDepth(dW, dvP, vUv), dW, dvP);
        vec4 acc = vec4(0.0); float wsum = 0.0; vec4 lin = vec4(0.0); float lsum = 0.0, wTop = -1.0, kTop = kSel, rTop = 0.0; vec4 sTop = vec4(0.0);
        for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
          vec2 o = vec2(float(i), float(j));
          vec2 uv = b + o * uTexel;
          vec2 dd = abs(o - f);                                         // texel centre to pixel, in texels
          float tw = max(0.0, 1.5 - dd.x) * max(0.0, 1.5 - dd.y);
          vec4 s = texture2D(uCloudTex, uv); if (uPM < 0.5) s.rgb *= s.a;           // premultiplied (the history already is): an empty texel must not darken its neighbour's colour
          float dk = texture2D(uKeyTex, uv).r * 1000.0;
          float rd = abs(dm - dk) / max(dm, dk), w = tw / (0.02 + uDepthK * rd);
          if (uKSel > 2.5 && rd > 0.5) w *= 0.05;   // FOG-UNDER: a texel that saw something twice as far is another surface - its thick mist drew a white line along the strip a turn brings in
          acc += s * w; wsum += w; lin += s * tw; lsum += tw;
          if (w > wTop) { wTop = w; kTop = dk * 0.001; rTop = rd; sTop = s; }
        }
        c = wsum > 1e-4 ? acc / wsum : lin / max(lsum, 1e-4);
        if (uKSel > 2.5 && rTop > 0.5) c = sTop;   // FOG-UNDER: no texel saw this pixel's surface - the key's own texel, never a blend of two surfaces (the white line along the strip)
        if (wsum > 1e-4 && uDepthK > 0.0 && uKSel > 0.5) kSel = kTop;   // (the plain bilinear fallback, equal weights (depthK 0) and ?cldsel=0: the nearest key as before)
        // THE AEROPLANE'S OWN FOG (CRAFT-THRU): on anything nearer than uThruN both quads lay only the FOREST MIST's share of the ray (key.b), by the distance as below. The deck the
        // eye is in fogs the aeroplane evenly in its own materials (ATMO's slab, MIST.cloud); read off this ray it was thin wherever the cloud BEHIND was thin: dark patches on the DC-3
        bool craft = uThruN > 0.0 && dm - 1.0 < uThruN;
        #ifndef OVER
        if (craft) { float tc = texture2D(uKeyTex, vUv).g * 1000.0, fm = texture2D(uKeyTex, vUv).b, a = c.a * fm; if (tc < 0.5) tc = 1e6;
          c *= fm * (1.0 - pow(1.0 - min(a, 0.865), dm / max(2.0 * tc, 1.0))) / max(a, 1e-3); }
        #endif
        #ifdef UNDER
        // CABIN-CLEAR: from the seat no fog and no cloud lies on anything inside the cabin (uCabM: the eye's reach to the cabin's far end; 0 outside). The pixel's own depth or a
        // neighbour's one pixel off: a frame's edge is half cabin, half sky, and its one depth may be the sky's
        if (uCabM > 0.0) { vec2 px = 1.0 / vec2(textureSize(uDepth, 0)); float w5 = dist(texture2D(uDepth, vUv).r);
          w5 = min(w5, min(min(dist(texture2D(uDepth, vUv + vec2(px.x, 0.0)).r), dist(texture2D(uDepth, vUv - vec2(px.x, 0.0)).r)), min(dist(texture2D(uDepth, vUv + vec2(0.0, px.y)).r), dist(texture2D(uDepth, vUv - vec2(0.0, px.y)).r))));
          if (w5 - 1.0 < uCabM) discard; }
        if (!craft) { float lim = min(0.9 * kSel, 0.002 * dm), best = -1.0, own = 0.0005 * dm; vec4 u4 = vec4(0.0);   // own (WS-955, 2 Jan 2027): a texel that saw something less than HALF as far as this pixel is another thing - the aeroplane in front of a wood: its thin air, laid on the trees up to 8 texels off, was a fringe of dark dots round the aeroplane
          vec4 cp = uPrevD * vec4(dW, 0.0); vec2 up = cp.xy / max(cp.w, 1e-4) * 0.5 + 0.5, ov = uRP.x > 0.5 && cp.w > 0.0 ? up - clamp(up, 0.0, 1.0) : vec2(0.0);
          if (abs(ov.x) + abs(ov.y) > 0.0) {
            vec2 uv = clamp(vUv - ov * 1.02 - sign(ov) * 3.0 * uTexel, vec2(0.0), vec2(1.0)); float k = texture2D(uKeyTex, uv).r;
            if (k < lim && k > own) { best = k; u4 = texture2D(uCloudTex, uv); if (uPM < 0.5) u4.rgb *= u4.a; }
          }
          if (best < 0.0) { float near = lim; vec2 at = vec2(0.0);
            for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 uv = b + vec2(float(i), float(j)) * uTexel; float k = texture2D(uKeyTex, uv).r; if (k < near && k > own) { near = k; best = k; at = uv; } }
            for (int n = 0; n < 2; n++) { if (best >= 0.0) break; float R = n == 0 ? 3.0 : 8.0;
              for (int i = 0; i < 8; i++) { float a = 0.7853982 * float(i); vec2 uv = b + floor(vec2(cos(a), sin(a)) * R + 0.5) * uTexel; float k = texture2D(uKeyTex, uv).r; if (k < lim && k > own && k > best) { best = k; at = uv; } } }
            if (best >= 0.0) { u4 = texture2D(uCloudTex, at); if (uPM < 0.5) u4.rgb *= u4.a; } }
          float tk = texture2D(uKeyTex, vUv).g * 1000.0;   // the sky texel's cloud: its mean distance (m, the march's gTm)
          if (tk < 0.5) tk = 1e6;   // CABIN-CLEAR (WS-800, the user's video of 26 Dec): an EMPTY texel beside a cloud's edge holds no distance (0) while the 3x3 above already brings the cloud: read as 0 m it stood in front of everything near - every cloud's outline drawn across the cabin
          float W = dzW1(uDZ.x > 0.5 ? 0.0 : 1.0);
          // a surface less than half as far as what its texel saw (a crown before a far hill): the mist up to ITS distance, even from the eye: 1 - (1 - a)^(d / 2 tk), tk the
          // ray's mean distance, a held at 1 - e^-2
          if (best < 0.0 && dm < 500.0 * kSel) c *= (1.0 - pow(1.0 - min(c.a, 0.865), dm / max(2.0 * tk, 1.0))) / max(c.a, 1e-3); else
          c = best >= 0.0 ? u4 : kSel < 0.0009 * W ? c : c * max(texture2D(uKeyTex, vUv).b, (1.0 - pow(max(1e-3, 1.0 - c.a), clamp(dm / W, 0.0, 1.0))) / max(c.a, 1e-3) * clamp((dm - 0.5 * tk) / max(0.5 * tk, 1.0), 0.0, 1.0)); }   // (ground a little further: its own mist; the sky: the forest mist, or the share of the sky's own that this pixel's distance earns - only the part of the cloud IN FRONT of it: none while the pixel is nearer than half the cloud's mean distance tk (key.g), all from tk on. WS-405 (21 Dec): the whole share painted a column lying BEYOND a ridge 25-40 km off (82 km far plane) on it - a pale band cut at a fixed angle where the key turns from ridge to sky, "the clouds showing through" the mountains)
        #endif
        #ifdef OVER
        if (kSel > kSky) discard;   // the first quad laid the sky's own
        { float n = 0.0; vec4 cf = vec4(0.0);
          for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 uv = b + vec2(float(i), float(j)) * uTexel; if (texture2D(uKeyTex, uv).r < kSky) continue;
            vec4 s = texture2D(uCloudTex, uv); if (uPM < 0.5) s.rgb *= s.a; cf += s; n += 1.0; }
          for (int m = 0; m < 4; m++) { if (n > 0.0) break; float R = m == 0 ? 2.0 : m == 1 ? 4.0 : m == 2 ? 9.0 : 20.0;
            for (int i = 0; i < 8; i++) { float a = 0.7853982 * float(i) + 0.39 * float(m); vec2 uv = clamp(b + floor(vec2(cos(a), sin(a)) * R + 0.5) * uTexel, vec2(0.0), vec2(1.0)); if (texture2D(uKeyTex, uv).r < kSky) continue;
              vec4 s = texture2D(uCloudTex, uv); if (uPM < 0.5) s.rgb *= s.a; cf += s; n += 1.0; } }
          if (n < 0.5) discard;
          cf /= n; float A = clamp(1.0 - (1.0 - cf.a) / max(1e-3, 1.0 - c.a), 0.0, 1.0);
          c = vec4(max(vec3(0.0), cf.rgb - (1.0 - A) * c.rgb), A); }
        #endif
        c.rgb /= max(c.a, 1e-4);
      }
      #ifndef OVER
      // the cloud's depth: the chosen key (the distance its texel saw) as the renderer's depth - wDz(w), w the view-axis distance
      { vec2 ndc = vUv * 2.0 - 1.0; vec4 v = uInvProj * vec4(ndc, 1.0, 1.0); vec3 dv = normalize(v.xyz / v.w);
        float w = max(0.0, kSel * 1000.0 * (-dv.z));
        // FOG-DISC (the user, 19 Dec: "a central circle that appears when traveling fast through the fog, and sometimes remaining"): the key is 1 + the
        // distance along the view axis (dzW1), and it was used as a distance along the ray: too far by 1 m, too near by the cosine - so in a disc
        // round the middle of the view, d (1 - cos) < 1 m, the mist stood BEHIND the ground it ends on and the depth test dropped it. Its own metre
        // and its own axis now (rpW1 has brought it to this frame's eye and axis), and a hair forward for the half float's step (0.1 %)
        if (uKSel > 1.5) { w = max(0.0, kSel * 1000.0 - 1.0); w = max(0.0, 0.997 * w - 0.05); }
        gl_FragDepth = wDz(w); }
      #endif
      if (uDepthK < -0.5) { gl_FragColor = vec4(c.aaa, 1.0); return; }   // a debug view: the alpha as grey
      if (c.a < 0.002) discard;
      gl_FragColor = vec4(c.rgb, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.a = c.a;
    }`;
  // THE SHADOW BAKE: the layer's transmittance straight down over the weather tile, uv = (xz + drift) / span
  // THE SHADOW BAKE: the decks' transmittance over the weather tile, in the FIRST deck's drifted uv space
  // (uv = (xz + drift0) / span - the splice projects a ground point along the sun to the first deck's middle
  // and reads there); an upper deck is read where the sun's ray through the first deck's middle crosses ITS
  // middle (the relative shift along the sun), so two decks' shadows land where each really falls
  const shadowFrag = () => `precision highp float; precision highp sampler3D; precision highp sampler2DArray;
    ${GLSL3_OUT}
    varying vec2 vUv; uniform vec2 uShadowK; uniform vec4 uSun;   // steps, sigma gain; the sun for the decks' relative shift
    ${DENSITY_GLSL}
    void main() {
      vec2 xz = vUv * uGlob.y - uDriftA[0].xy;
      float n = max(1.0, uShadowK.x), od = 0.0, mid0 = uLayerA[0].x + 0.5 * uLayerA[0].y;
      for (int li = 0; li < MAXL; li++) {
        if (uLayerA[li].z < 0.5) continue;
        float midj = uLayerA[li].x + 0.5 * uLayerA[li].y;
        vec2 xzj = xz + (uSun.y > 0.05 ? uSun.xz * ((midj - mid0) / uSun.y) : vec2(0.0));
        vec4 w = weather(li, vec3(xzj.x, 0.0, xzj.y));
        if (w.x <= 0.0) continue;
        float dh = uLayerA[li].y / n;
        for (float k = 0.0; k < 32.0; k += 1.0) { if (k >= n) break; vec3 p = vec3(xzj.x, uLayerA[li].x + (k + 0.5) * dh, xzj.y); od += density(li, p, w, true) * dh; }
      }
      gl_FragColor = vec4(exp(-od * uGlob.x * uShadowK.y), 0.0, 0.0, 1.0);
    }`;
  // THE SPLICE (the shadow on every lit, fogged material): the world point from the fog varying
  // (vAtmoV, atmo.js's), projected along the sun to the layer's middle, the tile sampled there
  const shadowPars = () => `
    #ifdef USE_FOG
    #define CLOUD_SHADOW 1
    uniform vec4 uCloudP[3];
    float cloudShadow() {
      if (uCloudP[0].w < 0.5) return 1.0;
      vec3 L = uCloudP[1].xyz; if (L.y < 0.04) return 1.0;
      vec3 wp = cameraPosition + (vec4(vAtmoV, 0.0) * viewMatrix).xyz;
      vec2 xz = wp.xz + L.xz * ((uCloudP[1].w - wp.y) / L.y);
      vec2 tuv = (xz + uCloudP[0].xy) / uCloudP[0].z;
      float T = texture2D(uApAtlas, ${TILE_UV()}).r;
      return mix(1.0, T, uCloudP[2].x);
    }
    #endif`;
  const SHADOW_APPLY = `
    #ifdef CLOUD_SHADOW
    directLight.color *= cloudShadow();
    #endif`;
  let installed = false;
  function install() {
    if (installed || typeof THREE === 'undefined' || !THREE.ShaderChunk) return false;
    const SC = THREE.ShaderChunk, key = 'getDirectionalLightInfo( directionalLight, directLight );';
    if (!SC.lights_pars_begin || !SC.lights_fragment_begin || SC.lights_fragment_begin.indexOf(key) < 0) return false;
    SC.lights_pars_begin = (SC.lights_pars_begin || '') + '\n' + shadowPars();
    SC.lights_fragment_begin = SC.lights_fragment_begin.replace(key, key + SHADOW_APPLY);
    for (const k of ['basic', 'lambert', 'phong', 'standard', 'physical', 'toon', 'matcap', 'points', 'sprite']) {  // pre-ok: a list of material kinds, not a writer
      const lib = THREE.ShaderLib[k]; if (lib && lib.uniforms) lib.uniforms.uCloudP = cloudUniforms.uCloudP;
    }
    installed = true;
    return true;
  }
  // inject(shader): the shadow's scalars for a fogged program (called by ATMO.inject - the prototype hook and the explicit calls)
  function inject(sh) {
    if (!sh || !sh.uniforms || sh.uniforms.uCloudP) return;
    if (!/fog_pars_fragment|USE_FOG/.test(sh.fragmentShader || '')) return;
    sh.uniforms.uCloudP = cloudUniforms.uCloudP;
  }

  // domeMat(frameYaw, steps): the dome march for a sphere round the eye (the probe, the shed)
  const domeMats = [];
  // domeMat(frameYaw, steps, opts): opts.depthTest - the SHED's sphere is depth-tested (A6, 2026-09-20, the
  // playtest: "in the garage the clouds render on top of the aircraft and the hangar"): drawn after the opaques
  // with no test it painted over the walls and the aeroplane; tested, the walls at 12 m hide it and it shows
  // through the door and the windows, in front of the sky dome at 600 m (the same standard depth the sky
  // writes - neither carries the log-depth chunk, so the two agree with each other and sit behind every
  // opaque). The world's probe keeps no test (its sphere is 20 m round the eye).
  function domeMat(frameYaw, steps, opts) {
    if (!ready) return null;
    const uni = Object.assign({}, U, { uSteps: { value: new THREE.Vector2(steps || 24, 3) }, uFrame: { value: frameYaw || 0 }, uEye: U.uEye });
    if (typeof ATMO !== 'undefined' && ATMO.apUniforms) { uni.uApAtlas = ATMO.apUniforms.uApAtlas; uni.uAtmoAP = ATMO.apUniforms.uAtmoAP; uni.uMist = ATMO.apUniforms.uMist; if (ATMO.apUniforms.uApK) uni.uApK = ATMO.apUniforms.uApK; }
    else { uni.uAtmoAP = { value: new Float32Array(4) }; uni.uApK = { value: new Float32Array([1, 0]) }; }
    const m = new THREE.ShaderMaterial({ userData: { progOwner: 'sky / clouds / dome' }, uniforms: uni, vertexShader: DOME_VERT, fragmentShader: domeFrag(), glslVersion: THREE.GLSL3, side: THREE.BackSide,
      transparent: true, blending: THREE.NormalBlending, depthTest: !!(opts && opts.depthTest), depthWrite: false, toneMapped: false, fog: false });
    domeMats.push(m);
    return m;
  }
  // domeMesh(frameYaw, radius, steps, opts): the sphere itself, drawn after the dome (renderOrder 1)
  function domeMesh(frameYaw, radius, steps, opts) {
    const m = domeMat(frameYaw, steps, opts); if (!m) return null;
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius || 20, 32, 20), m);
    mesh.renderOrder = 1; mesh.frustumCulled = false;
    return mesh;
  }
  // probeDirty(): has the layer moved enough since the probe last baked it (the drift, the map, the layer)
  let probeDrift = [1e9, 1e9], probeKey = '';
  function probeDirty() {
    if (!active()) return probeKey !== '';
    const key = mapKey + '|' + layKey;
    const moved = Math.abs(drift[0] - probeDrift[0]) + Math.abs(drift[1] - probeDrift[1]) > S.probeMoveM;
    return key !== probeKey || moved;
  }
  function probeBaked() { probeDrift[0] = drift[0]; probeDrift[1] = drift[1]; probeKey = active() ? mapKey + '|' + layKey : ''; }
  function init(r) {
    if (ready || !r || typeof THREE === 'undefined' || !THREE.WebGL3DRenderTarget) return ready;
    renderer = r;
    // (with S.noiseMips the levels are built once, after the bake, not by three after each of its 129 passes)
    const mk3 = n => { const t = new THREE.WebGL3DRenderTarget(n, n, n, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, minFilter: S.noiseMips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter,
      wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: false, depthBuffer: false, stencilBuffer: false }); t.texture.wrapR = THREE.RepeatWrapping; return t; };
    noiseRT = mk3(NB); detailRT = mk3(ND);
    fsScene = new THREE.Scene(); fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); quad.frustumCulled = false; fsScene.add(quad);
    bakeMat = new THREE.ShaderMaterial({ userData: { progOwner: 'sky / clouds / noise bake' }, uniforms: { uBake: { value: new THREE.Vector3(0, NB, 0) } }, vertexShader: BAKE_VERT, fragmentShader: BAKE_FRAG, depthTest: false, depthWrite: false, toneMapped: false });
    U.uNoise.value = noiseRT.texture; U.uDetail.value = detailRT.texture;
    U.uInvProj.value = new THREE.Matrix4(); U.uCamMat.value = new THREE.Matrix4(); U.uCamPos.value = new THREE.Vector3(); U.uRes.value = new THREE.Vector2(1, 1);
    U.uGlob.value = new THREE.Vector4(S.sigma, 40000, S.detailPeriod, 1);
    U.uSun.value = new THREE.Vector4(0, 1, 0, 0); U.uMoon.value = new THREE.Vector4(0, 1, 0, 0);
    U.uSunCol.value = new THREE.Vector3(1, 1, 1); U.uMoonCol.value = new THREE.Vector3(); U.uAmbTop.value = new THREE.Vector3(); U.uAmbBot.value = new THREE.Vector3();
    U.uSteps.value = new THREE.Vector2(S.steps, S.lightSteps); U.uDials.value = new THREE.Vector4(S.powder, S.g, S.ms, S.maxKm); U.uTexel.value = new THREE.Vector2();
    U.uShadowK.value = new THREE.Vector2(S.shadowSteps, 1); U.uDials2.value = new THREE.Vector4(S.jitter, 0, 0, 0); U.uEye.value = new THREE.Vector3();
    U.uShape.value = new THREE.Vector4(S.detail, S.curl, 0, 0); U.uDZ.value = new THREE.Vector3(0, 0.5, 1e5);
    U.uRain.value = new THREE.Vector4(0, 1, 6, 30000); U.uRainW.value = new THREE.Vector4(0, 0, 0.6, 0);
    const uni = Object.assign({}, U);
    if (typeof ATMO !== 'undefined' && ATMO.apUniforms) { uni.uApAtlas = ATMO.apUniforms.uApAtlas; uni.uAtmoAP = ATMO.apUniforms.uAtmoAP; uni.uMist = ATMO.apUniforms.uMist; if (ATMO.apUniforms.uApK) uni.uApK = ATMO.apUniforms.uApK; }
    else { uni.uAtmoAP = { value: new Float32Array(4) }; uni.uApK = { value: new Float32Array([1, 0]) }; }
    uni.uMT = uMT; uni.uMJ = uMJ; uni.uRP = uRP; uni.uPrevD = uPrevD; uni.uRPNear = uRPNear; uni.uThruN = uThruN;
    marchMat = new THREE.ShaderMaterial({ userData: { progOwner: 'sky / clouds / march' }, uniforms: uni, vertexShader: QUAD_VERT, fragmentShader: marchFrag(), glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, toneMapped: false, transparent: false });
    // one site for the three composites (GATE ASSETS, MATS): the cloud layer itself, FOG-UNDER behind what stands before it, FOG-OVER on top
    const compOf = (owner, own) => new THREE.ShaderMaterial(Object.assign({ userData: { progOwner: owner }, uniforms: { uCloudTex: U.uCloudTex, uKeyTex: U.uKeyTex, uDepth: U.uDepth, uTexel: U.uTexel, uUp: U.uUp, uLogFar: U.uLogFar, uDZ: U.uDZ, uDepthK: U.uDepthK, uPM: U.uPM, uKSel: U.uKSel, uInvProj: U.uInvProj, uSkip: uSkip, uSkipM: uSkipM, uSkipN: uSkipN, uCabM: uCabM, uThruN: uThruN, uCamMat: U.uCamMat, uRP: uRP, uPrevD: uPrevD, uRPNear: uRPNear }, depthTest: true, depthWrite: false, transparent: true, toneMapped: true, blending: THREE.NormalBlending }, own));
    uSkipN.value = new THREE.Vector2(1, 1);   // CLOUD-SKIP: a size before the first mask
    compMat = compOf('sky / clouds / composite', { vertexShader: QUAD_VERT, fragmentShader: COMP_FRAG() });
    underMat = compOf('sky / clouds / composite under', { vertexShader: QUAD_VERT, fragmentShader: COMP_FRAG('UNDER'), depthFunc: THREE.GreaterDepth });
    overMat = compOf('sky / clouds / composite over', { vertexShader: OVER_VERT, fragmentShader: COMP_FRAG('OVER'), depthTest: true });
    compMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), compMat); compMesh.frustumCulled = false; compMesh.renderOrder = 1e6; compMesh.visible = false; compMesh.name = 'cloudComposite'; compMesh.onBeforeRender = (rr, sc, cam) => liveMarch(rr, cam);   // LIVE-DEPTH
    underMesh = new THREE.Mesh(compMesh.geometry, underMat); underMesh.frustumCulled = false; underMesh.renderOrder = 1e6 + 1; underMesh.name = 'cloudUnder'; compMesh.add(underMesh);   // FOG-UNDER
    overMesh = new THREE.Mesh(compMesh.geometry, overMat); overMesh.frustumCulled = false; overMesh.renderOrder = 1e6 + 2; overMesh.name = 'cloudOver'; compMesh.add(overMesh);   // FOG-OVER
    shadowMat = new THREE.ShaderMaterial({ userData: { progOwner: 'sky / clouds / shadow map' }, uniforms: Object.assign({}, U), vertexShader: QUAD_VERT, fragmentShader: shadowFrag(), glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, toneMapped: false });
    shadowRT = (typeof ATMO !== 'undefined' && ATMO.G && ATMO.G.rtAP) ? ATMO.G.rtAP : null;   // the tile lives in the atlas (the flag stays off without it)
    // the GPU timer
    try { const gl = renderer.getContext(); timer.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'); timer.gl = gl; } catch (e) { timer.ext = null; }
    ready = true;
    return true;
  }
  // ---- the GPU timer: one query round the pass, read back when it lands ----------
  const timer = { ext: null, gl: null, pending: [], on: true };
  // PERF-1 P1: on the frames the flight recorder gives the subsystems (FLIGHT_REC.gpuMay) - its whole-frame timer owns the rest
  function tBegin(tag) { if (!timer.ext || !timer.on || !(typeof FLIGHT_REC === 'undefined' || !FLIGHT_REC.gpuMay || FLIGHT_REC.gpuMay())) return null; const q = timer.gl.createQuery(); timer.gl.beginQuery(timer.ext.TIME_ELAPSED_EXT, q); return { q, tag }; }
  function tEnd(h) { if (!h) return; timer.gl.endQuery(timer.ext.TIME_ELAPSED_EXT); timer.pending.push(h); }
  function tPoll() {
    if (!timer.ext || !timer.pending.length) return;
    const gl = timer.gl, keep = [];
    for (const h of timer.pending) {
      if (gl.getQueryParameter(h.q, gl.QUERY_RESULT_AVAILABLE)) {
        if (!gl.getParameter(timer.ext.GPU_DISJOINT_EXT)) { const ms = gl.getQueryParameter(h.q, gl.QUERY_RESULT) / 1e6; if (h.tag === 'shadow') { stats.shadowMs = stats.shadowMs * 0.8 + 0.2 * ms; stats.shadowLast = ms; } else if (h.tag === 'pass') { stats.gpuMs = stats.gpuMs * 0.8 + 0.2 * ms; stats.gpuLast = ms; } else stats[h.tag + 'Ms'] = (stats[h.tag + 'Ms'] || 0) * 0.8 + 0.2 * ms; }
        gl.deleteQuery(h.q);
      } else keep.push(h);
    }
    timer.pending = keep.length > 8 ? keep.slice(-8) : keep;
  }
  const uMT = { value: (typeof THREE !== 'undefined' && THREE.Vector2) ? new THREE.Vector2() : null }, uMJ = { value: (typeof THREE !== 'undefined' && THREE.Vector2) ? new THREE.Vector2() : null };
  // WS-149 (RP_GLSL): the main eye's last frame - its view-projection relative to its eye, the eye, the target it drew - for
  // the depth's read. rpN 0 (the first frame, a pause of the pass, a new target size): the plain read. ?cldrp=0: off, for an A/B
  const uRP = { value: (typeof THREE !== 'undefined' && THREE.Vector4) ? new THREE.Vector4() : null }, uPrevD = { value: (typeof THREE !== 'undefined' && THREE.Matrix4) ? new THREE.Matrix4() : null };
  // (S.depthRP: live, a rig's A/B in one page)
  // WS-405 (rpDepth): the plain read nearer than a limit - the aeroplane and the cockpit, which ride with the eye. S.rpNear -1 (the default):
  // the limit FOLLOWS THE AEROPLANE - S.rpNearAuto, which the game sets every frame to the eye's distance to it plus its half-span plus a
  // margin (A0 21 Dec: a DC-3 zoomed out to 120 m is covered, the cockpit too); RP_NEAR_DEF (80 m: a DC-3's chase + its far wingtip) until
  // the game has said. 0 or ?cldnear=0: every depth moved, as before (the A/B); ?cldnear=N: a fixed N metres
  const RP_NEAR_DEF = 80;
  S.rpNear = -1; S.rpNearAuto = 0; try { const v = new URLSearchParams(location.search).get('cldnear'); if (v !== null) S.rpNear = +v; } catch (e) {}
  const rpNearOf = () => (S.rpNear < 0 ? (S.rpNearAuto > 0 ? S.rpNearAuto : RP_NEAR_DEF) : Math.max(0, +S.rpNear || 0));
  const uRPNear = { value: rpNearOf() }, uThruN = { value: 0 }, uCabM = { value: 0 };   // (uCabM: CABIN-CLEAR, CLOUDS.S.cabM, the game's each frame)
  S.cabM = 0;   // (CRAFT-THRU: S.craftThru 0 / ?cldthru=0 = off, live)
  S.craftThru = 1; try { if (new URLSearchParams(location.search).get('cldthru') === '0') S.craftThru = 0; } catch (e) {}
  let rpN = 0, rpW = 0, rpH = 0; const rpEye = [0, 0, 0];
  S.depthRP = 1; try { if (new URLSearchParams(location.search).get('cldrp') === '0') S.depthRP = 0; } catch (e) {}
  // WS-304 (COMP_FRAG kSel): the composite's depth from the texel its colour leans on; ?cldsel=0 (or S.depthSel 0, live) the nearest texel's, as before; 1: no FOG-DISC, 2: no FOG-UNDER, 3: no FOG-OVER - the A/B
  S.depthSel = 4; try { if (new URLSearchParams(location.search).get('cldsel') === '0') S.depthSel = 0; } catch (e) {}
  // THE HISTORY: two half-res targets ping-ponged, the previous frame's matrix (relative to its eye: world coordinates in a float lose the sub-texel), eye, drift and unit.
  let histMat = null, hN = 0, hI = 0, hW = 0, hH = 0, hFrame = 0, hScale = 1; const hRT = [null, null], hEye = [0, 0, 0], hDrift = [0, 0], hDriftM = [0, 0];
  // WS-056 (histResolve): ?fmrep=0 the mist reprojected by deck 0's drift as before; ?fmtw=<0..1> the current frame's weight on a mist
  // texel (0.25: about 3 frames of history in place of 9 - the deck's tBlend 0.1 - for a little more grain; ?fmtw=0.1 = as before)
  let FM_REP = true, FM_W = 0.25;
  try { const q = new URLSearchParams(location.search); FM_REP = q.get('fmrep') !== '0'; const v = parseFloat(q.get('fmtw')); if (v >= 0 && v <= 1) FM_W = v; } catch (e) {}
  const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
  // CLOUD-SKIP: the composites' block mask - one texel per 8x8 march texels, 1 where any of them holds alpha >= 0.002 (the composite's own
  // discard), read exactly (texelFetch, no filtering). Drawn after the history, from the very texture the composite reads. ?cldskip=0: off
  S.skip = 1; try { if (new URLSearchParams(location.search).get('cldskip') === '0') S.skip = 0; } catch (e) {}
  // THE TIERS THE SKIP IS PROVEN ON (A0, 25 Dec): the probe drew the same picture byte for byte on Retro (Potato rides the same
  // pass). Gamer and above keep it OFF until the 3080's pixel verdict says SAME; ?cldcuts=all lifts it for that probe. The preset
  // is read every 120 draws (the menu can change it in flight)
  let cutsN = 0, cutsOk = false; const CUTS_ALL = (() => { try { return new URLSearchParams(location.search).get('cldcuts') === 'all'; } catch (e) { return false; } })();
  const cutsAllowed = () => { if (CUTS_ALL) return true; if (cutsN-- <= 0) { cutsN = 120; try { const G = window.GFX && window.GFX.get ? window.GFX.get() : null; cutsOk = !!G && /^(retro|potato)$/.test(G.preset || ''); } catch (e) { cutsOk = false; } } return cutsOk; };
  let skipMat = null; const skipPool = new Map();   // one mask per march size (the mirror and the captures march at their own)
  function cloudSkipMask(r, src, w, h) {
    const mw = Math.ceil(w / 8), mh = Math.ceil(h / 8);
    if (!skipMat) skipMat = (typeof MATLIB !== 'undefined' ? MATLIB : require('./matlib.js')).make(THREE, 'shader', { glslVersion: THREE.GLSL3, uniforms: { uSrc: { value: null }, uN: { value: new THREE.Vector2() } },
      vertexShader: QUAD_VERT, fragmentShader: `precision highp float; precision highp sampler2D; layout(location = 0) out highp vec4 outC; uniform sampler2D uSrc; uniform vec2 uN;
        void main() { ivec2 b = ivec2(gl_FragCoord.xy) * 8; float m = 0.0;
          for (int j = 0; j < 8; j++) for (int i = 0; i < 8; i++) { ivec2 p = b + ivec2(i, j); if (p.x < int(uN.x) && p.y < int(uN.y)) m = max(m, texelFetch(uSrc, p, 0).a); }
          outC = vec4(m >= 0.002 ? 1.0 : 0.0, 0.0, 0.0, 1.0); }`, depthTest: false, depthWrite: false, toneMapped: false, transparent: false }, 'sky / clouds / composite skip mask');   // (AS4a: made in matlib.js, its owner as make's 4th argument)
    let skipRT = skipPool.get(mw + 'x' + mh); if (!skipRT) { if (skipPool.size >= 3) { const k0 = skipPool.keys().next().value; skipPool.get(k0).dispose(); skipPool.delete(k0); } skipRT = new THREE.WebGLRenderTarget(mw, mh, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false }); skipPool.set(mw + 'x' + mh, skipRT); }
    skipMat.uniforms.uSrc.value = src; skipMat.uniforms.uN.value.set(w, h);
    const q = tBegin('skip'); r.setRenderTarget(skipRT); quad.material = skipMat; r.render(fsScene, fsCam); tEnd(q);
    uSkipM.value = skipRT.texture; uSkipN.value = uSkipN.value || new THREE.Vector2(); uSkipN.value.set(mw, mh);
  }
  function histMats() {
    if (histMat) return;
    histMat = new THREE.ShaderMaterial({ userData: { progOwner: 'sky / clouds / temporal history' }, glslVersion: THREE.GLSL3, uniforms: { uCur: { value: null }, uKT: { value: null }, uHist: { value: null }, uInvProj: U.uInvProj, uCamMat: U.uCamMat, uPrevVP: { value: new THREE.Matrix4() }, uDelta: { value: new THREE.Vector3() }, uDeltaM: { value: new THREE.Vector3() }, uFmW: { value: FM_W }, uTK: { value: new THREE.Vector4() } },
      vertexShader: QUAD_VERT, fragmentShader: HIST_FRAG(), depthTest: false, depthWrite: false, toneMapped: false, transparent: false });
  }
  function histResolve(r, camera, w, h) {
    histMats();
    if (!hRT[0] || hW !== w || hH !== h) {
      for (let i = 0; i < 2; i++) { if (hRT[i]) hRT[i].dispose(); hRT[i] = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false }); hRT[i].texture.name = 'cloudHistory' + i; }
      hW = w; hH = h; hN = 0;
    }
    const u = histMat.uniforms, e = U.uCamPos.value, sc = U.uScale.value;
    u.uCur.value = rt.textures[0]; u.uKT.value = rt.textures[1]; u.uHist.value = hRT[hI].texture;
    // this cloud sits where last frame's ray ended, plus the drift's advance: p_prev = p + (drift_now - drift_prev) (density: q = (p + drift) / period), deck 0's: a metre a frame at most
    u.uDelta.value.set(e.x - hEye[0] + drifts[0][0] - hDrift[0], e.y - hEye[1], e.z - hEye[2] + drifts[0][1] - hDrift[1]);
    // WS-056: the forest mist's texels move by the eye and the MIST's drift (forest_mist.js: q = (p + drift) / period, the same
    // sign as a deck's), never by deck 0's wind. ?fmrep=0 puts the old reprojection back for an A/B
    const fd = FM_A ? (FM_REP && FMIST.driftNow ? FMIST.driftNow() : null) : null;
    if (fd) u.uDeltaM.value.set(e.x - hEye[0] + fd[0] - hDriftM[0], e.y - hEye[1], e.z - hEye[2] + fd[1] - hDriftM[1]);
    else u.uDeltaM.value.copy(u.uDelta.value);
    u.uTK.value.set(hN > 0 ? 1 : 0, S.tBlend, hN > 0 && hScale > 0 ? sc / hScale : 1, S.tGamma);
    const q = tBegin('hist');
    r.setRenderTarget(hRT[1 - hI]); quad.material = histMat; r.render(fsScene, fsCam);
    tEnd(q);
    hI = 1 - hI; hN++;
    // the matrix for NEXT frame's reprojection, written after the draw: the shader read last frame's
    _hm.copy(camera.matrixWorld); _hm.setPosition(0, 0, 0); _hm.invert(); u.uPrevVP.value.multiplyMatrices(camera.projectionMatrix, _hm);
    hEye[0] = e.x; hEye[1] = e.y; hEye[2] = e.z; hDrift[0] = drifts[0][0]; hDrift[1] = drifts[0][1]; hScale = sc;
    if (fd) { hDriftM[0] = fd[0]; hDriftM[1] = fd[1]; }
    return hRT[hI];
  }
  // both cubes' levels, once, when the last slice is in. OFF (S.noiseMips 0, ?cloudmip=1 for a bench): THE FREEZE OF 5 NOV (L32f): this one call stalled the GPU process 1-9 s,
  // intermittently, no long task on the main thread, in the taxi row when the bake ended inside it (MB_TRACE: the gap straight after the detail cube; none with the chain off). The
  // erosion's fade to its mean in density() does the far clouds' job without a chain
  function noiseMips(r) {
    const gl = r.getContext(); if (!gl.generateMipmap || !r.properties || !r.state) return;
    for (const t of [noiseRT.texture, detailRT.texture]) { const p = r.properties.get(t); if (!p || !p.__webglTexture) continue; r.state.bindTexture(gl.TEXTURE_3D, p.__webglTexture); gl.generateMipmap(gl.TEXTURE_3D); }
    r.state.unbindTexture();
  }
  // a few noise slices a frame until both textures are whole (NB + 1 passes: the detail cube is one)
  function bakeStep() {
    if (bakeAt >= NB + 1) return true;
    const prev = renderer.getRenderTarget();
    quad.material = bakeMat;
    for (let k = 0; k < S.bakeSlices && bakeAt < NB + 1; k++) {
      if (bakeAt < NB) { bakeMat.uniforms.uBake.value.set((bakeAt + 0.5) / NB, NB, 0); renderer.setRenderTarget(noiseRT, bakeAt); renderer.render(fsScene, fsCam); bakeAt++; }
      else { for (let z = 0; z < ND; z++) { bakeMat.uniforms.uBake.value.set((z + 0.5) / ND, ND, 1); renderer.setRenderTarget(detailRT, z); renderer.render(fsScene, fsCam); } bakeAt++; }
    }
    if (bakeAt >= NB + 1 && S.noiseMips) { renderer.setRenderTarget(prev); noiseMips(renderer); }
    if (bakeAt >= NB + 1 && !skyMat) { try { warmSky(renderer); } catch (e) { /* the fit compiles it then */ } }   // the sky pass's program, compiled among the bake's frames
    renderer.setRenderTarget(prev);
    stats.slicesBaked = bakeAt;
    shadowDirty = true;
    return bakeAt >= NB + 1;
  }
  // the weather maps as ONE 2D array texture (a slice a deck), rebuilt when any deck's (seed, cover, type) changes
  const N_MAP = 256;
  const inflate = [1, 1, 1];               // per deck: the map's cover over the day's (the cover fit below raises it when the noise carves too much)
  const mapCache = [{}, {}, {}];           // per deck: the weather noise (08_cloud_field caches per seed / type; a re-threshold is a millisecond)
  // THE SKY'S SEED IS THE DAY'S (CLIMATE K3, made true 2026-09-23): the climate draws the thermals from the weather map of
  // day.cloudSeed, and the renderer drew its own from S.seed (7) - the lift sat under clouds of another sky. The renderer
  // reads the day's seed now (S.seed only where a host has no day)
  const seedOf = () => (dayRef && dayRef.cloudSeed != null ? dayRef.cloudSeed : S.seed);
  function mapsFor(L) {
    const key = L.map(l => seedOf() + l.index * 1000 + '|' + l.cover.toFixed(3) + '|' + l.type).join(';');
    if (key === mapKey && maps.length === L.length) return maps;
    if (typeof CLOUD_FIELD === 'undefined') return null;
    for (let i = 0; i < MAXL; i++) inflate[i] = 1;
    maps = L.map(l => CLOUD_FIELD.weatherMap({ seed: seedOf() + l.index * 1000, cover: l.cover, type: l.type, N: N_MAP, cache: mapCache[l.index] }));
    map = maps[0]; mapKey = key;
    uploadMaps();
    shadowDirty = true; needCal = true; needColumnCal = true; calDueAt = now() + 300; fit = null;   // the fit waits for a slider to settle
    return maps;
  }
  // prepMaps(day, rows) -> true once every deck of the day has its weather noise in mapCache (WS-635, Perf Lead's HP profile 25 Dec:
  // mapsFor's three decks of noise were 3.6 s in ONE frame of the HP's loading, worldAtRest). The loading screen calls it in slices
  // (app.js, step 'weather'), `rows` rows of one deck a call; mapsFor then finds the noise made and only thresholds it - the same maps
  // to the bit (CLOUD_FIELD.weatherPrep: the one noiseRows text). Its decks and seeds are update()'s own (layers, seedOf)
  function prepMaps(day, rows) {
    if (!day || typeof CLOUD_FIELD === 'undefined' || !CLOUD_FIELD.weatherPrep) return true;
    const seed0 = day.cloudSeed != null ? day.cloudSeed : S.seed;
    const L = CLOUD_FIELD.layers(day, { base: S.base > 0 ? S.base : null, thick: S.thick > 0 ? S.thick : null });
    for (const l of L) if (!CLOUD_FIELD.weatherPrep({ seed: seed0 + l.index * 1000, type: l.type, N: N_MAP, cache: mapCache[l.index] }, rows)) return false;
    return true;
  }
  const now = () => (typeof performance !== 'undefined' ? performance.now() : 0);   // a debounce only - never the drift (GATE CLOUD: no wall clock)
  let calDueAt = 0;
  // the decks' maps into the array texture (8-bit: a float texture filters linearly only by extension)
  function uploadMaps() {
    if (weatherTex) weatherTex.dispose();
    const u8 = new Uint8Array(N_MAP * N_MAP * 4 * MAXL);
    maps.forEach((m, li) => { const o = li * N_MAP * N_MAP * 4; for (let i = 0; i < m.data.length; i++) u8[o + i] = Math.round(Math.max(0, Math.min(1, m.data[i])) * 255); });
    weatherTex = new THREE.DataArrayTexture(u8, N_MAP, N_MAP, MAXL); weatherTex.format = THREE.RGBAFormat; weatherTex.type = THREE.UnsignedByteType;
    weatherTex.wrapS = weatherTex.wrapT = THREE.RepeatWrapping; weatherTex.minFilter = weatherTex.magFilter = THREE.LinearFilter; weatherTex.needsUpdate = true;
    U.uWeather.value = weatherTex;
    stats.cover = CLOUD_FIELD.coverFraction(map);
    stats.covers = maps.map(m => +CLOUD_FIELD.coverFraction(m).toFixed(3));
  }
  // refit(): the maps back at the day's cover and the fit asked again (a dial moved what the sky's share measures)
  function refit() {
    if (!maps.length) return;
    for (let i = 0; i < MAXL; i++) inflate[i] = 1;
    for (let i = 0; i < maps.length; i++) remapDeck(i);
    shadowDirty = true; needCal = true; needColumnCal = true; calDueAt = now() + 300; fit = null;
  }
  // one deck's map regenerated at an inflated cover (the cover fit)
  function remapDeck(i) {
    const l = lays[i]; if (!l) return;
    maps[i] = CLOUD_FIELD.weatherMap({ seed: seedOf() + l.index * 1000, cover: Math.min(1, l.cover * inflate[i]), type: l.type, N: N_MAP, cache: mapCache[l.index] });
    if (i === 0) map = maps[0];
    uploadMaps();
  }
  // update(day, camera, world): every frame from the world's dayApply - the layer, the map, the light, the drift
  const _T = [0, 0, 0], _E = [0, 0, 0], _Em = [0, 0, 0], _Eg = [0, 0, 0], _Tv = [0, 0, 0], _Ev = [0, 0, 0], _Egv = [0, 0, 0], _w4 = [0, 0, 0, 0];
  const _cc = (typeof THREE !== 'undefined' && THREE.Color) ? new THREE.Color() : null;
  const _hm = (typeof THREE !== 'undefined' && THREE.Matrix4) ? new THREE.Matrix4() : null, _rpM = _hm ? new THREE.Matrix4() : null;
  const _vp = (typeof THREE !== 'undefined' && THREE.Vector4) ? new THREE.Vector4() : null, _sc = _vp ? new THREE.Vector4() : null;
  let sunEl = 0, layKey = '', sunKey = 0, keyDir = [0, 1, 0];   // sunEl: the KEY's elevation (G2600: the moon's when it is the key)
  const drifts = [[0, 0], [0, 0], [0, 0]], winds = [[3, 1], [3, 1], [3, 1]];
  // THE DRIFT IS WRAPPED TO THE SPAN BEFORE IT IS UPLOADED (G1050, the user: "the clouds do flicker ... they seem to
  // regenerate slightly different every frame", "the RIM of the clouds in particular"). The drift is wind x the clock,
  // and the clock's seconds carry (jdn % 97) days: ~3e6 s, so a deck's drift ran 1e7-5e7 m - in a float32 uniform a
  // 1-4 m grid, and the shader's p + drift the same. Every clock step re-snapped every sample by metres against the
  // ~11 m detail: the noise was re-dealt and the rims speckled (tools/cloud_flicker.js case D: 1.5 % of edge pixels
  // > 8 levels per step with the camera held still). Everything the GPU samples with the drift is periodic in the
  // span - the weather map (/ span), the deck's noise and the detail (their periods divide the span, per() and uGlob.z),
  // the shadow tile (fract) - so (drift mod span) draws the identical field with mm of float. The CPU keeps the double
  // drift (CLOUD_FIELD's samples, the probe's and the shadow's moved tests); the veil (atmo.js vfbm: x2.03 octaves and
  // a hash, NOT periodic) keeps its own - its 8 m of float is nothing against streaks of 9 km.
  // (S.driftWrap 0 = the old unwrapped upload: the A/B dial, for the eye and tools/cloud_flicker.js)
  const wrapSpan = (d, span) => (span > 0 && S.driftWrap ? d - Math.floor(d / span) * span : d);
  function update(day, camera, world) {
    if (!ready || !day) return;
    dayRef = day;
    const L = CLOUD_FIELD.layers(day, { base: S.base > 0 ? S.base : null, thick: S.thick > 0 ? S.thick : null });
    if (!mapsFor(L)) return;
    lays = L; lay = L[0];
    // the decks' key: the slabs, and every dial that moves what the sky's share measures (the fit reruns on it)
    const lk = L.map(l => l.base + '|' + l.thick + '|' + l.type + '|' + (l.cover > 0.003 ? 1 : 0)).join(';') + '|' + S.erodeK + '|' + S.period + '|' + S.detail + '|' + S.sigma + '|' + S.calCover + '|' + S.steps;
    if (lk !== layKey) { const first = !layKey; layKey = lk; if (!first) refit(); else { shadowDirty = true; needCal = true; needColumnCal = true; } }
    // the clock's seconds for the drift: the day's UT seconds plus a per-date offset (97 days' worth wraps) - a
    // small number, so the noise coordinates keep their precision (a 5e7 m drift left 4 m of float, and the
    // 11 m detail jittered); continuous through a day, a jump at the date's roll
    const secs = (day.utc || 0) + ((day.jdn || 0) % 97) * 86400;
    // the decks' arrays: the slab, the profile (the type's erode x the dial, the coverage gain), the drift (the wind
    // at each deck's base x the clock - an upper deck drifts on its own wind), the noise's period (the type's, or the dial's)
    const LA = U.uLayerA.value, PA = U.uProfA.value, DA = U.uDriftA.value;
    for (let i = 0; i < MAXL; i++) {
      const l = L[i], T = l ? CLOUD_FIELD.TYPES[l.type] : null, o = i * 4;
      if (!l) { LA[o] = LA[o + 1] = LA[o + 2] = LA[o + 3] = 0; continue; }
      let wx = 3, wz = 1;
      if (world && typeof world.wind === 'function') { const w = world.wind(0, l.base, 0, 0); if (w) { wx = w[0] * 1.5; wz = w[2] * 1.5; } }
      winds[i][0] = wx; winds[i][1] = wz;
      // THE DRIFT IS AN INTEGRAL, not a product (CLIMATE K4). `wind x secs` is a
      // POSITION computed from the wind NOW, so the instant the wind changes the
      // whole deck jumps by (dw) x secs - and secs is sixty thousand by the
      // afternoon, which is hundreds of kilometres for a metre per second. With
      // a wind that moves on its own (a front veers 55 deg over two hours) that
      // is no longer tolerable. The link accumulates it over the day's clock
      // instead; for a CONSTANT wind it returns exactly this product, which is
      // how a boot still draws the sky it always drew.
      const LK = (typeof window !== 'undefined') ? window.CLIMATE_LINK : null;
      const dr = (LK && LK.pub.on) ? LK.cloudDrift(i, l.base, S.driftK, secs) : null;
      if (dr) { drifts[i][0] = dr.x; drifts[i][1] = dr.z; }
      else { drifts[i][0] = wx * secs * S.driftK; drifts[i][1] = wz * secs * S.driftK; }
      // THE NOISE PERIOD DIVIDES THE SPAN (G460.4, the user: "a clear seam" - a straight line across the sea
      // from 1000 m): the weather map tiles over the span, but the deck's noise did not, so the shadow tile's
      // two edges disagreed and its wrap line (it drifts with the clouds - it crosses anywhere) was a step in
      // the transmittance. span / round(span / period) is under 1 % from the period asked for.
      const per = q => map.span / Math.max(1, Math.round(map.span / q));
      if (HD_TXT) { const k = HD_K(l), MK = U.uMarchK.value; MK[o] = k; MK[o + 1] = k; MK[o + 2] = 0; MK[o + 3] = 0; }   // HI-DECK (proven tiers: 2)
      LA[o] = l.base; LA[o + 1] = l.thick; LA[o + 2] = l.cover > 0.003 ? 1 : 0; LA[o + 3] = per(S.period > 0 ? S.period : T.period);
      PA[o] = T.bot; PA[o + 1] = T.top; PA[o + 2] = T.erode * S.erodeK; PA[o + 3] = S.calCover ? coverGain[i] : S.covGain;
      DA[o] = wrapSpan(drifts[i][0], map.span); DA[o + 1] = wrapSpan(drifts[i][1], map.span); DA[o + 2] = l.cover; DA[o + 3] = 0;   // G1050: wrapped (below); z the deck's cover (THE OVERCAST)
    }
    U.uGlob.value.set(S.sigma, map.span, map.span / Math.max(1, Math.round(map.span / S.detailPeriod)), L.length);   // the detail's period divides the span too
    // the clock's seconds for the drift: the day's UT seconds plus a per-date offset (97 days' worth wraps) - a
    // small number, so the noise coordinates keep their precision (a 5e7 m drift left 4 m of float, and the
    // 11 m detail jittered); continuous through a day, a jump at the date's roll
    drift[0] = drifts[0][0]; drift[1] = drifts[0][1];
    const wx = winds[0][0], wz = winds[0][1];   // the first deck's wind (the veil's is scaled from it)
    // RAIN (step 1, 16 Nov): the local rain at the eye - what the near rain, the glass, the sound and the airframe's wash read
    if (camera && camera.position) rainEye = rainAt(camera.position.x, camera.position.z, camera.position.y); else rainEye = rainAt(0, 0, 0);
    // the light: the sun's transmittance at the layer's middle, the sky's irradiance at its top, the ground's light below
    const midKm = (lay.base + lay.thick * 0.5) / 1000, topKm = lay.top / 1000;
    const sun = day.sun, moon = day.moon, A = (typeof ATMO !== 'undefined') ? ATMO : null;
    // G2600 MOONLIGHT: the layer's SHADOW (the splice) and its column (sunT) along the KEY - the moon when the moon is
    // the key (sky_light's hysteresis). Both were the sun's at every hour, and the sun's fade below took them away at
    // night: an overcast let the full moon through to the ground. By day the key is the sun: nothing moves.
    keyDir = (typeof SKY_LIGHT !== 'undefined' && SKY_LIGHT.isMoon) ? moon : sun;
    sunEl = keyDir[1];
    U.uSun.value.set(sun[0], sun[1], sun[2], 0);
    if (A) {
      const tw = A.twilight ? A.twilight(day.sunEl) : 1;   // NIGHT-SUN (atmo.js THE LIGHT SEEN): the sun's sky light through the astronomical twilight
      A.sunTransmittance(midKm, sun[1], _T); A.skyIrradiance(topKm, sun, _E, tw);
      const sy = Math.max(0, sun[1]);
      U.uSunCol.value.set(_T[0] * S.sunK, _T[1] * S.sunK, _T[2] * S.sunK);
      const mE = A.U.eMoon.value;
      if (mE > 0 && moon[1] > 0) { A.sunTransmittance(midKm, moon[1], _Em); U.uMoonCol.value.set(_Em[0] * mE, _Em[1] * mE, _Em[2] * mE); U.uMoon.value.set(moon[0], moon[1], moon[2], 1); A.skyIrradiance(topKm, moon, _Eg); }
      else { U.uMoon.value.set(moon[0], moon[1], moon[2], 0); _Eg[0] = _Eg[1] = _Eg[2] = 0; }
      // ambient: the sky's radiance (E/pi) at the top; below, half the sky's (the sides see it) + the ground's reflected light
      const alb = day.groundAlbedo != null ? day.groundAlbedo : 0.15, k = S.ambK / Math.PI;
      const gnd = i => alb * (_T[i] * sy + _E[i]) * 0.5;
      U.uAmbTop.value.set((_E[0] + _Eg[0] * mE) * k, (_E[1] + _Eg[1] * mE) * k, (_E[2] + _Eg[2] * mE) * k);
      U.uAmbBot.value.set((0.5 * _E[0] + gnd(0)) * k, (0.5 * _E[1] + gnd(1)) * k, (0.5 * _E[2] + gnd(2)) * k);
      U.uScale.value = A.U.scale.value;
    } else { U.uSunCol.value.set(1, 1, 1); U.uAmbTop.value.set(0.2, 0.25, 0.35); U.uAmbBot.value.set(0.1, 0.1, 0.1); }
    U.uSteps.value.set(S.steps, S.lightSteps); U.uDials.value.set(S.powder, S.g, S.ms, S.maxKm); U.uDials2.value.set(S.jitter, S.shadowSoft, S.ambDepth, 0);
    U.uShape.value.set(S.detail, S.curl, S.overcast, S.ovcRho);
    if (U.uRain.value) {
      const G = typeof window !== 'undefined' && window.GFX && window.GFX.get ? window.GFX.get() : null, q = typeof location !== 'undefined' && /[?&]rain=0(?![.0-9]*[1-9])/.test(location.search || '');
      const tier = G && G.rain === 'off' ? 'off' : (G && (G.rain === 'lean' || (G.rain !== 'full' && /^(laptop|potato|retro)$/.test(G.preset || ''))) ? 'lean' : 'full');
      const r = !q && tier !== 'off' && dayRef && +dayRef.rain > 0 ? Math.min(1, +dayRef.rain) : 0, vF = (typeof CLOUD_FIELD !== 'undefined' && CLOUD_FIELD.VFALL) || 6.5;
      U.uRain.value.set(r, S.rainExt, tier === 'lean' ? Math.min(4, S.rainSteps) : S.rainSteps, S.rainKm * 1000);
      U.uRainW.value.set(winds[0][0] / 1.5 / vF, winds[0][1] / 1.5 / vF, S.rainLight, 0);
    }
    lastCover = L.reduce((m, l) => Math.max(m, l.cover), 0);   // any deck with cover keeps the pass live
    // THE VEIL (C4): cirrus over the low layer - a share of the cover by type (a cumulus day carries a thin
    // one, an overcast a fuller), drifted by the upper wind (twice the surface's, veered), lit by the sun's
    // transmittance at its height and the sky's radiance there - ATMO's dome draws it
    if (A && A.U.veil) {
      const VEIL_K = { st: 0.55, sc: 0.4, cu: 0.35, cb: 0.7 };
      const vc = Math.max(0, Math.min(1, day.cloudCover * (VEIL_K[lay.type] || 0.35) * S.veil)) * (S.mode !== 'off' ? 1 : 0);
      const km = S.veilKm, vT = _Tv, vE = _Ev;
      A.sunTransmittance(km, sun[1], vT); A.skyIrradiance(km, sun, vE, A.twilight ? A.twilight(day.sunEl) : 1);
      const sy = Math.max(0, sun[1]), mE = A.U.eMoon.value;
      if (mE > 0 && moon[1] > 0) { A.skyIrradiance(km, moon, _Egv); vE[0] += _Egv[0] * mE; vE[1] += _Egv[1] * mE; vE[2] += _Egv[2] * mE; }
      const v = A.U.veil.value; v[0] = vc; v[1] = -wz * 2.2 * secs * S.driftK; v[2] = wx * 2.2 * secs * S.driftK; v[3] = km * 1000;
      const vs = A.U.veilSun.value, vk = A.U.veilSky.value;
      vs[0] = vT[0] * sy; vs[1] = vT[1] * sy; vs[2] = vT[2] * sy;
      vk[0] = vE[0] / Math.PI; vk[1] = vE[1] / Math.PI; vk[2] = vE[2] / Math.PI;
    }
    // IN CLOUD (C4): the eye inside the layer - the field's density there (the column's proxy: the map's
    // coverage x the profile at the eye's height x the fitted columnK) as a uniform slab in the mist
    if (A && A.MIST && A.MIST.cloud) {
      const c = A.MIST.cloud, ey = U.uEye.value;
      let rho = 0;
      let inL = lay;
      if (S.inCloud && S.mode !== 'off' && ey) for (let i = 0; i < L.length; i++) {   // the deck the eye is in, if any
        const l = L[i];
        if (l.cover > 0.003 && ey.y > l.base && ey.y < l.top) {
          const w = CLOUD_FIELD.sample(maps[i], ey.x, ey.z, drifts[i], _w4), h = (ey.y - l.base) / l.thick;
          rho = S.sigma * w[0] * CLOUD_FIELD.profile(l.type, h, w[1]) * S.columnK * 2.5; inL = l; break;
        }
      }
      c.rho = rho; c.base = inL.base; c.top = inL.top;
    }
    // the shadow's scalars: on only when the layer is live and baked (the tile sampler reads white until then)
    if (U.uEye.value) { if (camera && camera.position) U.uEye.value.copy(camera.position); else if (S.inShed) { const e = S.shedEye; if (e) U.uEye.value.set(e[0], e[1], e[2]); else U.uEye.value.set(0, 0, 0); } }   // the shed stands at the field (HANGAR-VIEW C: at the real shed's place when hangar.js has it)
    // with a deck above the first, the tile's relative shift rides on the sun: re-bake as it moves (a third of a degree)
    const sk = Math.round(sun[1] * 170) * 1000 + Math.round(Math.atan2(sun[2], sun[0]) * 170);
    if (sk !== sunKey) { sunKey = sk; if (L.length > 1) shadowDirty = true; }
    // G1353 THE SHADOWS HOLD THROUGH A RE-BAKE (LIGHT-SMOOTH, 2026-10-03; the user: "frequent white flashes, single
    // frame, looks like thunder"). `on` was also off while the tile was DIRTY - and the tile is re-baked inside the
    // frame's render (draw -> bakeShadow), after this line: every frame that set it dirty (a third of a degree of sun
    // with an upper deck, a map or a deck change, the cover fit's dozen frames + its 300 ms debounce) drew the whole
    // ground in FULL SUN, the clouds' shadows gone - a flash over the frame, and the eye's exposure with it. A tile that
    // has been baked once is kept on until the new one lands (it is the shadow of a sky a frame or a fit old);
    // S.shadowHold 0 is the old cut.
    if (!active() || S.inShed) shadowBaked = false;
    const on = active() && bakeAt >= NB + 1 && S.shadow > 0 && (!shadowDirty || (S.shadowHold && shadowBaked)) && !S.inShed ? 1 : 0;
    const fade = Math.max(0, Math.min(1, (keyDir[1] - 0.02) / 0.13));
    cloudScalars[0] = wrapSpan(drift[0], map.span); cloudScalars[1] = wrapSpan(drift[1], map.span); cloudScalars[2] = map.span; cloudScalars[3] = on;   // G1050
    cloudScalars[4] = keyDir[0]; cloudScalars[5] = keyDir[1]; cloudScalars[6] = keyDir[2]; cloudScalars[7] = lay.base + lay.thick * 0.5;   // G2600: the key's
    cloudScalars[8] = S.shadow * fade; cloudScalars[9] = 0; cloudScalars[10] = 0; cloudScalars[11] = 0;
  }
  const active = () => ready && S.mode !== 'off' && !!dayRef && (lastCover > 0.003 || (FM_A && fmLive())) && !!map;
  // FOREST-MIST A: the pockets keep the pass live on a clear morning (radiation fog is a CLEAR night's)
  const fmLive = () => { try { const L = ATMO.apUniforms.uMist.value; return L.length >= 48 && L[35] > 0.5; } catch (e) { return false; } };
  // the shadow tile: re-baked when the map, the layer or the noise changed, or the drift moved (every S.shadowEvery frames)
  function bakeShadow(r) {
    if (needCal && now() >= calDueAt) shadowDirty = true;   // the fit is due (a paused clock drifts nothing: the bake would never come round)
    const moved = Math.abs(drift[0] - shadowDrift[0]) + Math.abs(drift[1] - shadowDrift[1]) > 0.5;
    if (!shadowDirty && !(moved && (frame % Math.max(1, S.shadowEvery)) === 0)) return;
    if (!shadowRT) return;
    if (needCal && now() >= calDueAt) { calibrateCover(r); if (needCal) return; }   // a fit step a frame; the tile once it is done
    const h = tBegin('shadow');
    bakeTile(r); shadowBaked = true;
    tEnd(h);
    shadowDrift[0] = drift[0]; shadowDrift[1] = drift[1]; shadowDirty = false;
    if (needColumnCal) calibrateColumn(r);
  }
  // one bake of the tile into the atlas (the viewport and the scissor on the tile's rows, the AP rows untouched)
  function bakeTile(r) {
    const a = AT();
    U.uShadowK.value.set(S.shadowSteps, S.shadowSoft);   // the softness: the light that scatters through and round a cloud (a sigma gain < 1)
    const prev = r.getRenderTarget(), ac = r.autoClear;
    r.getViewport(_vp); r.getScissor(_sc); const st = r.getScissorTest();
    r.setRenderTarget(shadowRT); { const k = 1 / r.getPixelRatio(); r.setViewport(0, a.TILE_Y * k, a.TILE * k, a.TILE * k); r.setScissor(0, a.TILE_Y * k, a.TILE * k, a.TILE * k); } r.setScissorTest(true); r.autoClear = false;   // a render target's rectangle is in ITS OWN pixels, and setViewport / setScissor multiply by the canvas's pixel ratio whatever is bound
    quad.material = shadowMat; r.render(fsScene, fsCam);
    r.setScissorTest(st); r.setViewport(_vp); r.setScissor(_sc); r.autoClear = ac;
    r.setRenderTarget(prev);
  }
  // THE COVER IS THE COVER (A6, 2026-09-20): the weather map's covered fraction is the day's cover to the texel
  // THE COVER IS THE COVER (A6, 2026-09-20): the weather map's covered fraction is the day's cover to the texel
  // (GATE CLOUD), but what the eye calls cover is the share of the sky the cloud takes - and the noise, now
  // carving the columns, takes far less of it (a 45 % cumulus map made a 21 % sky). So per deck, once per map
  // (300 ms after the last change - a slider settles first): the deck marched alone over four hemispheres
  // from the ground (skyFraction: the METAR's cover, the share of the dome to an observer's eye, sides
  // included - measured to track the tile's straight-down share within a point), and the MAP'S cover bisected
  // (inflate: 1 .. 1/cover, six regenerations of the deck's map) until the sky's share is the day's. The map,
  // not a coverage gain: a gain saturates the columns and the noise stops carving - the slab comes back
  // (measured: gain 1.9 made a 45 % day a grey ceiling). The gain stays a dial (covGain, 1).
  const coverGain = [1, 1, 1];
  // ONE STEP A FRAME (the user: "are we still safe on the performance side?"): the synchronous fit stalled the
  // frame 200-860 ms (seven readbacks and six map regenerations in a row, each readback draining the GPU
  // queue). It is a state machine now - one march + readback (and at most one 17 ms map) per frame, a dozen
  // frames in all, the on-flags set for the measured deck and restored before the frame's own march.
  let fit = null;
  function calibrateCover(r) {
    const PA = U.uProfA.value, LA = U.uLayerA.value;
    if (!fit) {
      for (let i = 0; i < MAXL; i++) { coverGain[i] = S.covGain; PA[i * 4 + 3] = S.covGain; }
      if (!S.calCover) { needCal = false; return; }
      fit = { i: -1, state: 'next', t0: now(), bakes: 0, pending: false };
    }
    if (fit.pending) return;                        // the read is in flight: the GPU answers in its own time
    if (fit.state === 'next') {
      fit.i++;
      while (fit.i < lays.length && fit.i < MAXL && !(lays[fit.i].cover > 0.003)) fit.i++;
      if (fit.i >= lays.length || fit.i >= MAXL) {   // every deck fitted: the tile next frame
        stats.inflate = inflate.map(v => +v.toFixed(3)); stats.calMs = +(now() - fit.t0).toFixed(1); stats.calBakes = fit.bakes;
        fit = null; needCal = false; needColumnCal = true; shadowDirty = true;
        return;
      }
      fit.state = 'probe'; fit.want = lays[fit.i].cover; fit.lo = 1; fit.hi = Math.min(4, 1 / fit.want); fit.it = 0;
    }
    const on = [LA[2], LA[6], LA[10]], ts = now(), me = fit;
    for (let j = 0; j < MAXL; j++) LA[j * 4 + 2] = j === fit.i ? 1 : 0;
    // the read lands later: the state moves on in its callback, only if this fit is still the live one
    const ask = then => { me.pending = true; me.bakes++; skyFractionAsync(r).then(got => { if (fit !== me) return; me.pending = false; then(got); }, () => { if (fit === me) { me.pending = false; me.state = 'next'; } }); };
    try {
      if (fit.state === 'probe') ask(got => { me.state = got >= me.want ? 'next' : 'bisect'; });
      else if (fit.state === 'bisect') {
        if (fit.it > 0) { if (fit.got < fit.want) fit.lo = inflate[fit.i]; else fit.hi = inflate[fit.i]; }
        if (fit.it >= 6 || fit.hi - fit.lo <= 0.02) { inflate[fit.i] = 0.5 * (fit.lo + fit.hi); remapDeck(fit.i); fit.state = 'next'; }
        else { inflate[fit.i] = 0.5 * (fit.lo + fit.hi); remapDeck(fit.i); ask(got => { me.got = got; me.it++; }); }
      }
    } catch (e) { fit.state = 'next'; fit.pending = false; }   // a read that fails leaves the deck's map
    for (let j = 0; j < MAXL; j++) LA[j * 4 + 2] = on[j];
    (stats.fitSteps = stats.fitSteps || []).push(+(now() - ts).toFixed(1)); if (stats.fitSteps.length > 32) stats.fitSteps.shift();   // each step's ms (the frame's hitch)
  }
  // THE COLUMN CALIBRATED: the CPU column (coverage x the profile's fill x height x sigma) is the
  // field without its noise - it overstates the optical depth ~7x (the noise empties most of a
  // column). Once per map, the GPU tile is read back and columnK fitted so the CPU's mean
  // transmittance over the tile equals the GPU's; sunT (the flare's dimmer) then agrees with the
  // shadow the ground shows.
  let needCal = true, needColumnCal = true;
  function calibrateColumn(r) {
    needColumnCal = false;
    try {
      const gpuMean = tileMean(r);
      if (!(gpuMean >= 0)) return;
      // the CPU column summed over the decks (the tile holds their product; a mean over the tile needs no sun shift)
      const ods = []; for (let j = 0; j < 48; j++) for (let i = 0; i < 48; i++) { let od = 0;
        for (let k = 0; k < lays.length; k++) if (lays[k].cover > 0.003) od += CLOUD_FIELD.columnOD(maps[k], (i + 0.5) / 48 * map.span - drifts[k][0], (j + 0.5) / 48 * map.span - drifts[k][1], lays[k], S.sigma, drifts[k]);
        ods.push(od); }
      const meanT = k => { let t = 0; for (const od of ods) t += Math.exp(-k * od); return t / ods.length; };
      let lo = 0.001, hi = 4;
      for (let it = 0; it < 40; it++) { const mid = 0.5 * (lo + hi); if (meanT(mid) > gpuMean) lo = mid; else hi = mid; }
      S.columnK = 0.5 * (lo + hi); stats.calGpuMean = gpuMean; stats.calCpuMean = meanT(S.columnK);
    } catch (e) { /* a readback that fails leaves the default */ }
  }
  // G1532 (POTATO-DEEP) THE COMPOSITE NEVER SAMPLES THE DEPTH IT IS DRAWN INTO. The composite quad draws INSIDE the scene
  // pass into the target and reads the scene's depth. Multisampled, the pass renders into a renderbuffer and the depth
  // texture only receives the resolve - legal. At ZERO samples (the AA row 'off' - 'current' since train 25 -, the laptop
  // budget's MSAA cap 0, a software renderer) the depth texture IS the bound attachment: a feedback loop, every composite
  // draw GL_INVALID_OPERATION (1282 on 15/15 draws, the box), no cloud on screen while the pass reports itself live.
  // At zero samples the march and the composite read a COPY, blitted here before the scene pass - the previous frame's
  // depth, which is what both read when multisampled too (the resolve is the end of the last frame's pass). The MSAA
  // path never comes here. The copy: the target's depth format (a blit needs it), a 1-byte colour beside it.
  let dcp = null;
  try { const v = new URLSearchParams(location.search).get('clouddc'); if (v !== null) S.depthCopy = +v; } catch (e) {}
  try { const v = new URLSearchParams(location.search).get('cloudt'); if (v !== null) S.temporal = +v; } catch (e) {}   // ?cloudt=0: no history, the A/B dial
  try { const v = new URLSearchParams(location.search).get('cloudmip'); if (v !== null) S.noiseMips = +v; } catch (e) {}   // ?cloudmip=0: no level chain on the noise, the A/B dial (the freeze of 5 Nov)
  function depthFor(r, target) {
    if (target.samples > 0 || !S.depthCopy) return target.depthTexture;   // S.depthCopy 0 (?clouddc=0): the old read, an A/B dial
    const D = target.depthTexture, w = target.width, h = target.height;
    if (!dcp || dcp.width !== w || dcp.height !== h || dcp.depthTexture.type !== D.type || dcp.depthTexture.format !== D.format) {
      if (dcp) dcp.dispose();
      const dt = new THREE.DepthTexture(w, h, D.type); dt.format = D.format; dt.minFilter = dt.magFilter = THREE.NearestFilter;
      dcp = new THREE.WebGLRenderTarget(w, h, { format: THREE.RedFormat, type: THREE.UnsignedByteType, depthBuffer: true, stencilBuffer: D.format === THREE.DepthStencilFormat, depthTexture: dt, generateMipmaps: false });
      dcp.texture.name = dt.name = 'cloudDepthCopy';
      r.initRenderTarget(dcp);
    }
    // AA-OFF-LIVE (LOOK-1, 5 Nov): a live switch to a zero-sample tier builds a new target, and this copy runs before anything has drawn into it:
    // r186's depth copy reads the target off the depth texture's properties, unset until the target is set up ("Invalid value used as weak map
    // key"), the throw took the frame before the scene pass, so the target was never set up and every frame threw: no world on screen
    r.initRenderTarget(target);
    // WS-224 (World, 6 Dec; found by * World · night sea on SwiftShader, gamer, the first frames after the roll-out): it STILL threw
    // "Invalid value used as weak map key" every frame. The copy looks up the depth texture's link back to its target (`__renderTarget`),
    // set only when three attaches that texture; a target whose depth texture was swapped or disposed after its framebuffer was made has
    // no link, and initRenderTarget is a no-op once the framebuffer exists (proved on real three, _cloud_check row 9d). Binding the target
    // re-attaches it (three's own check of the bound depth texture) - so when the link is missing the target is bound once here and the
    // previous one restored. The copy's own target (dcp, the destination - looked up the same way) gets the same check. A copy that
    // still throws skips the clouds for that frame (null), counted (stats.depthCopyErr, GATE CLOUDSOFT reads it) and said once -
    // never a throw a frame. ?clouddc=0 stays the old read.
    const q = tBegin('depthCopy');
    try {
      const P = r.properties;
      if (P.get(D).__renderTarget !== target || P.get(dcp.depthTexture).__renderTarget !== dcp) {
        const pr = r.getRenderTarget(), pf = r.getActiveCubeFace(), pm = r.getActiveMipmapLevel();
        if (P.get(D).__renderTarget !== target) r.setRenderTarget(target);
        if (P.get(dcp.depthTexture).__renderTarget !== dcp) r.setRenderTarget(dcp);
        r.setRenderTarget(pr, pf, pm); stats.depthRebind = (stats.depthRebind || 0) + 1;
      }
      r.copyTextureToTexture(D, dcp.depthTexture);
    } catch (e) {
      tEnd(q); stats.depthCopyErr = (stats.depthCopyErr || 0) + 1;
      if (stats.depthCopyErr === 1) console.warn('clouds: the zero-sample depth copy could not run (' + (e && e.message) + '): no clouds this frame');
      return null;
    }
    tEnd(q);
    stats.depthCopies = (stats.depthCopies || 0) + 1;
    return dcp.depthTexture;
  }
  // LIVE-DEPTH (WS-955; the user, 26 Dec and 2 Jan 2027: the aeroplane's shape left standing in cloud and fog on a fast turn, clouds over the
  // hangars' roofs). The march read the PREVIOUS frame's depth, because it ran before the scene; every cure since WS-149 moved that old depth to
  // where things should be now, and an aeroplane, a post and a swaying crown each move their own way. The player's view now marches from inside
  // the scene pass: the composite quad is the pass's last object, so when its turn comes everything solid is drawn. Its onBeforeRender resolves the
  // depth as it stands, marches, and the quad lays the result - one picture, one depth, nothing to move (uRP off). The shadow and the noise bakes
  // stay before the scene, which reads them. The pass's own depth resolve at its end would copy the same depth again: it is skipped that frame.
  // ?cldlive=0 (or CLOUDS.S.liveDepth = 0, live): the march before the scene, as it was
  S.liveDepth = 1; try { if (new URLSearchParams(location.search).get('cldlive') === '0') S.liveDepth = 0; } catch (e) {}
  let pend = null;
  function resolveDepthNow(r, target) {
    if (!(target.samples > 0)) return true;   // (zero samples: depthFor copies the bound depth itself)
    const P = r.properties.get(target), gl = r.getContext(), A = P.__webglMultisampledFramebuffer, B = P.__webglFramebuffer;
    if (!A || !B || !r.state || !r.state.bindFramebuffer) return false;
    r.state.bindFramebuffer(gl.READ_FRAMEBUFFER, A); r.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, B);
    gl.blitFramebuffer(0, 0, target.width, target.height, 0, 0, target.width, target.height, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    return true;
  }
  function liveMarch(r, camera) {
    const p = pend; if (!p || r.getRenderTarget() !== p.target) return;
    pend = null;
    const ok = resolveDepthNow(r, p.target);
    if (ok) { stats.live = (stats.live || 0) + 1; if (p.target.samples > 0) { p.target.resolveDepthBuffer = false; p.target.__cldResolved = true; } }
    const on = timer.on; timer.on = false;   // (the scene pass's own GPU timer may be running: one query at a time)
    try { march2(r, p.camera, p.target, true, ok); } finally { timer.on = on; }
  }
  // draw(renderer, camera, target, main): the aa overlay - the march at its resolution, then the composite over the target.
  // main: the player's view (the only one with a history: the water's mirror and the hangar's captures march for other eyes through this same function)
  function draw(r, camera, target, main, inScene) {
    if (compMesh) compMesh.visible = false;
    pend = null; if (target && target.__cldResolved) { target.__cldResolved = false; target.resolveDepthBuffer = true; }
    if (!active() || !target || !target.depthTexture) { if (main) rpN = 0; if (main) hN = 0; return; }
    // WS-637: the garage boot's first link of the march still running - no clouds this frame. Only that first link: marchReady starts
    // true, only warmDraw's async start clears it, it is set again for good (linked, failed, or past WARM_MAX: then the old link, at once)
    // (nothing was marched yet - warmAsync refuses once one was - so the history and the reprojection have nothing to drop)
    if (!marchReady) { if (perfNow0() - warmT0 > WARM_MAX) marchReady = true; else return; }
    const t0 = (typeof performance !== 'undefined') ? performance.now() : 0;
    if (!bakeStep()) return;
    frame++;
    tPoll();
    bakeShadow(r);
    if (main && inScene && S.liveDepth && compMesh) {   // LIVE-DEPTH: the quad's turn, at the end of this scene pass
      pend = { camera, target }; compMesh.visible = true;
      underMesh.visible = S.depthSel > 2.5 && !!S.upsample && S.mode !== 'full'; overMesh.visible = S.depthSel > 3.5 && !!S.upsample && S.mode !== 'full';
      if (t0) stats.ms = stats.ms * 0.9 + 0.1 * ((performance.now()) - t0);
      return;
    }
    march2(r, camera, target, main, false);
    if (t0) stats.ms = stats.ms * 0.9 + 0.1 * ((performance.now()) - t0);
  }
  function march2(r, camera, target, main, live) {
    const k = S.mode === 'full' ? 1 : 0.5;
    const w = Math.max(8, Math.round(target.width * k)), h = Math.max(8, Math.round(target.height * k));
    if (!rt || rtW !== w || rtH !== h) {
      // the march targets are KEPT PER SIZE (G460.11.1): the water's mirror marches the clouds for its own capture
      // at half the frame's size every capture, and a dispose + allocate per call cost more than the march
      rtPool = rtPool || new Map(); const key = w + 'x' + h;
      rt = rtPool.get(key);
      if (!rt) { rt = new THREE.WebGLRenderTarget(w, h, { count: 2, type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false });
        if (rtPool.size >= 3) { const k0 = rtPool.keys().next().value; rtPool.get(k0).dispose(); rtPool.delete(k0); } rtPool.set(key, rt); }
      rtW = w; rtH = h; U.uCloudTex.value = rt.textures[0]; U.uKeyTex.value = rt.textures[1]; U.uTexel.value.set(1 / w, 1 / h);
    }
    const dep = depthFor(r, target);   // G1532: a copy at zero samples (never the attachment the composite draws into)
    if (!dep) { if (main) { rpN = 0; hN = 0; } return; }   // WS-224: the copy could not run - no clouds this frame, never the feedback loop
    U.uDepth.value = dep;
    U.uInvProj.value.copy(camera.projectionMatrixInverse);
    U.uCamMat.value.copy(camera.matrixWorld);
    U.uCamPos.value.setFromMatrixPosition(camera.matrixWorld);
    // WS-149: the depth the march and this frame's composite read is the main eye's last frame: its matrix and eye, then this
    // frame's kept for the next (the composite draws after this, inside the scene pass, so the swap happens here)
    if (main) {
      const e = U.uCamPos.value, rpOk = !live && !!S.depthRP && rpN > 0 && rpW === target.width && rpH === target.height;
      if (rpOk) uPrevD.value.copy(_rpM);
      uRP.value.set(rpOk ? 1 : 0, e.x - rpEye[0], e.y - rpEye[1], e.z - rpEye[2]); uRPNear.value = rpNearOf();
      _rpM.copy(camera.matrixWorld); _rpM.setPosition(0, 0, 0); _rpM.invert(); _rpM.premultiply(camera.projectionMatrix);
      rpEye[0] = e.x; rpEye[1] = e.y; rpEye[2] = e.z; rpW = target.width; rpH = target.height; rpN++;
    } else uRP.value.x = 0;
    const hist = !!main && !!S.temporal;
    if (hist) hFrame++;
    U.uRes.value.set(w, h); U.uFrame.value = (S.shimmer || hist) ? ((hist ? hFrame : frame) % 64) : 0;
    uMT.value.set(hist ? 1 : 0, (hist ? S.tLod : 1) * 2 / (camera.projectionMatrix.elements[5] * h));   // tLod: the history's sub-texel jitter resolves finer than a march texel
    if (hist && S.tSub) uMJ.value.set((halton((hFrame % 16) + 1, 2) - 0.5) / w, (halton((hFrame % 16) + 1, 3) - 0.5) / h); else uMJ.value.set(0, 0);
    U.uLogFar.value = Math.log2(camera.far + 1);
    U.uDZ.value.set(r.capabilities && r.capabilities.reversedDepthBuffer ? 1 : 0, camera.near, camera.far);
    U.uUp.value = (S.upsample && k < 1) ? 1 : 0; uCabM.value = main ? Math.max(0, +S.cabM || 0) : 0; uThruN.value = main && live && S.craftThru && S.depthSel > 2.5 && U.uUp.value > 0.5 ? rpNearOf() : 0;   // (without FOG-UNDER's quad nobody would lay the fog before the aeroplane) U.uDepthK.value = S.depthK; U.uKSel.value = S.depthSel;
    r.getClearColor(_cc); const prevCA = r.getClearAlpha();
    let q = tBegin('bind'); r.setRenderTarget(rt); r.setClearColor(0x000000, 0); r.clear(true, false, false); tEnd(q);
    q = tBegin('pass'); quad.material = marchMat; r.render(fsScene, fsCam); tEnd(q);
    U.uCloudTex.value = hist ? histResolve(r, camera, w, h).texture : rt.textures[0]; U.uPM.value = hist ? 1 : 0;
    const skipOn = !!S.skip && cutsAllowed();
    if (skipOn) cloudSkipMask(r, U.uCloudTex.value, w, h); uSkip.value = skipOn ? 1 : 0;   // CLOUD-SKIP (proven tiers only: cutsAllowed)
    r.setRenderTarget(target); r.setClearColor(_cc, prevCA);
    marched = true;
    if (compMesh) { compMesh.visible = true; underMesh.visible = S.depthSel > 2.5 && U.uUp.value > 0.5; overMesh.visible = S.depthSel > 3.5 && U.uUp.value > 0.5; }
  }
  // compositeMesh(): the fullscreen quad the WORLD scene holds (render_world adds it), drawn last in the
  // pass at the cloud's depth - see COMP_FRAG. composite(r) is kept as a no-op for the old post hook.
  let marched = false;
  function compositeMesh() { return compMesh; }
  function composite() {}
  // sunT(x, y, z): the layer's transmittance toward the sun from a world point (the CPU column, the flare's dimmer)
  function sunT(x, y, z) {
    if (!active() || !lay || !map || sunEl < 0.04 || S.shadow <= 0) return 1;
    const s = keyDir; let od = 0;   // G2600: along the key (the sun's by day)
    for (let i = 0; i < lays.length; i++) {   // every deck whose middle is above the point, along the sun
      const l = lays[i]; if (l.cover <= 0.003) continue;
      const k = (l.base + l.thick * 0.5 - y) / s[1]; if (k < 0) continue;
      od += CLOUD_FIELD.columnOD(maps[i], x + s[0] * k, z + s[2] * k, l, S.sigma, drifts[i]);
    }
    return Math.exp(-od * S.columnK);
  }
  // probe(): what the pass sees - the march target's mean alpha, a noise slice's mean, the depth at the centre, the shadow tile
  let probeMat = null, probeRT = null;
  const PROBE_N = 64;
  function probeMats() {
    if (probeMat) return;
    probeMat = new THREE.ShaderMaterial({ userData: { progOwner: 'sky / clouds / light probe' }, glslVersion: THREE.GLSL3, uniforms: { uNoise: U.uNoise, uDetail: U.uDetail, uWeather: U.uWeather, uDepth: U.uDepth, uShadow: { value: null }, uWhat: { value: 0 } },
      vertexShader: QUAD_VERT, fragmentShader: `precision highp float; precision highp sampler3D; precision highp sampler2DArray; ${GLSL3_OUT}
        varying vec2 vUv; uniform sampler3D uNoise, uDetail; uniform sampler2DArray uWeather; uniform sampler2D uDepth, uShadow; uniform float uWhat;
        void main() { vec2 tuv = vUv; if (uWhat < 0.5) gl_FragColor = textureLod(uNoise, vec3(vUv, 0.5), 0.0); else if (uWhat < 1.5) gl_FragColor = textureLod(uDetail, vec3(vUv, 0.5), 0.0); else if (uWhat < 2.5) gl_FragColor = texture(uWeather, vec3(vUv, uWhat - 2.0)); else if (uWhat < 3.5) gl_FragColor = vec4(texture(uDepth, vUv).r, 0.0, 0.0, 1.0); else gl_FragColor = texture(uShadow, ${TILE_UV()}); }`,
      depthTest: false, depthWrite: false, toneMapped: false });
    probeRT = new THREE.WebGLRenderTarget(PROBE_N, PROBE_N, { type: THREE.FloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
  }
  function probeRead(r, what, px) {
    probeMats();
    probeMat.uniforms.uWhat.value = what; probeMat.uniforms.uShadow.value = shadowRT ? shadowRT.texture : null; quad.material = probeMat;
    const prev = r.getRenderTarget();
    r.setRenderTarget(probeRT); r.render(fsScene, fsCam); r.readRenderTargetPixels(probeRT, 0, 0, PROBE_N, PROBE_N, px);
    r.setRenderTarget(prev);
  }
  // the tile's mean transmittance, read through the probe (the atlas is half float; the probe target is float)
  function tileMean(r) { return tileStat(r).mean; }
  // the tile's mean transmittance and its opaque fraction (texels passing less than half the light)
  function tileStat(r) {
    const px = new Float32Array(4 * PROBE_N * PROBE_N); probeRead(r, 4, px);
    let s = 0, o = 0; for (let i = 0; i < PROBE_N * PROBE_N; i++) { s += px[i * 4]; if (px[i * 4] < 0.5) o++; }
    return { mean: s / (PROBE_N * PROBE_N), opaque: o / (PROBE_N * PROBE_N) };
  }
  function probe() {
    if (!ready || !renderer) return null;
    const out = {};
    if (rt) { const px = new Uint16Array(4 * 16 * 16); renderer.readRenderTargetPixels(rt, (rtW >> 1) - 8, (rtH >> 1) - 8, 16, 16, px);
      let a = 0, c = 0, g = 0, b = 0; for (let i = 0; i < 256; i++) { a += px[i * 4 + 3]; c += px[i * 4]; g += px[i * 4 + 1]; b += px[i * 4 + 2]; } out.marchA = a / 256; out.marchR = c / 256; out.marchG = g / 256; out.marchB = b / 256; }   // (RAIN 12c: G and B - the overcast's hue, read straight from the march)
    const px = new Float32Array(4 * PROBE_N * PROBE_N);
    for (const [k, w] of [['noise', 0], ['detail', 1], ['weather', 2], ['depth', 3], ['shadow', 4]]) {
      probeRead(renderer, w, px);
      const m = [0, 0, 0, 0]; let mn = 1e9; for (let i = 0; i < PROBE_N * PROBE_N; i++) { for (let c = 0; c < 4; c++) m[c] += px[i * 4 + c] / (PROBE_N * PROBE_N); if (px[i * 4] < mn) mn = px[i * 4]; }
      out[k] = m.map(v => +v.toFixed(4)); if (k === 'shadow') out.shadowMin = +mn.toFixed(4);
      if (k === 'noise' || k === 'detail') {   // the distribution, not just the mean: a base noise whose p10 sits at 0.6 carves nothing (the slab)
        const r = new Float32Array(PROBE_N * PROBE_N); for (let i = 0; i < r.length; i++) r[i] = px[i * 4]; r.sort();
        out[k + 'P'] = [0.05, 0.25, 0.5, 0.75, 0.95].map(q => +r[Math.floor(q * (r.length - 1))].toFixed(3));
      }
    }
    out.scalars = Array.from(cloudScalars).map(v => +v.toFixed(3));
    return out;
  }
  // hemiUnder(T): the hemisphere's gain under a cloud of transmittance T at the eye - the diffuse light rises as the sun is lost
  // (an overcast day's diffuse is ~1.7x a clear day's), a dial
  const hemiUnder = T => 1 + S.hemiUnderCloud * (1 - Math.max(0, Math.min(1, T)));
  // warmList() (G584): the full-screen passes' programs (the noise bake, the sky fit, the shadow map, the march) for the
  // roll-out's compile step (shader_warm.js); all draw into targets of their own. The composite is in the world scene.
  // G680: listed whenever the layer exists (ready, not 'off') - not only while active(): under the roll-out screen the
  // day's cover was not measured yet (lastCover 0), the list came back empty, and the march linked on the first world
  // frame (0.5-1.4 s at the Jolene reveal, found by rollout_perf's program census). Its key reads no map and no cover.
  // B9 (G1020): and the probe's (tileStat / tileMean read the shadow tile through it: it linked on the first flight frames)
  function warmList() { if (!ready || S.mode === 'off') return []; skyMats(); probeMats(); histMats(); return [bakeMat, skyMat, shadowMat, marchMat, probeMat, histMat].filter(Boolean).map(m => ({ m, to: 'rt' })); }
  // warmDraw(r) (G1998e, HWCOV CLOUD-MRT-WARM): THE MARCH'S FIRST DRAW, under the loading screen. The march writes two
  // targets (outC, outK - the cloud and its key, `rt` count 2), and ANGLE on D3D11 links a program's pixel shader for its
  // FIRST output only: the warm's compile (warmList, into a one-target PLAIN_RT) never builds the two-output variant, and the
  // first real march compiled it on the GPU process's main thread, synchronously - 481-495 ms of D3DCompile plus ~3 s of the
  // driver, a 3.55-3.58 s flush that held every frame 8.6-12 s after the roll-out click, on a cold profile (the s28-g8h GPU
  // trace; the warm disk cache hid it). One 4x4 draw into a target of the same layout builds it; the program is the
  // session's from then on (marchMat is kept). Returns whether it drew
  // WS-637 (Perf Lead 25 Dec, the HP garage: 'sky / clouds / march' blocked 4.8 s at garage:recheck on every boot): the march's program
  // is compiled in the background (compileAsync, KHR_parallel_shader_compile) against a 4 x 4 two-output target like the draw's, and
  // draw() skips the march - no clouds that frame, the way a missing depth copy does - until it is ready: the garage's loading goes
  // on instead of waiting for the link. ?cloudwarm=sync: the old synchronous first draw (and draw() never waits)
  const WARM_ASYNC = (() => { try { return new URLSearchParams(location.search).get('cloudwarm') !== 'sync'; } catch (e) { return true; } })();
  // (A0's conditions: the skip is for the garage boot's FIRST link only - once true marchReady never goes back, a later variant links
  // the old way; and a way out - not linked after WARM_MAX ms (?cloudwarmmax=, default 8000), or compileAsync throws or is missing:
  // the next draw links it the old way, never a garage without clouds for good)
  const WARM_MAX = (() => { try { const v = +new URLSearchParams(location.search).get('cloudwarmmax'); return v > 0 ? v : 8000; } catch (e) { return 8000; } })();
  const perfNow0 = () => (typeof performance !== 'undefined' ? performance.now() : 0);   // (never the wall clock: GATE CLOUD's rule)
  let marchReady = true, marchAsync = null, warmStarted = false, warmT0 = 0;
  function warmAsync(r) {
    if (warmStarted) return marchAsync;
    warmStarted = true;
    if (marched || !marchMat || !quad || !r || typeof r.compileAsync !== 'function') return null;   // (already drawn once: linked, nothing to wait for)
    marchReady = false; warmT0 = perfNow0();
    const t = new THREE.WebGLRenderTarget(4, 4, { count: 2, type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, stencilBuffer: false });
    const prev = r.getRenderTarget();
    try { r.setRenderTarget(t); quad.material = marchMat; marchAsync = r.compileAsync(fsScene, fsCam); }
    catch (e) { marchReady = true; marchAsync = null; return null; }
    finally { r.setRenderTarget(prev); }
    marchAsync = Promise.resolve(marchAsync).then(() => { marchReady = true; }, () => { marchReady = true; }).then(() => { t.dispose(); });
    return marchAsync;
  }
  function warmDraw(r) {
    if (!ready || S.mode === 'off' || !marchMat || !quad || !r) return false;
    if (WARM_ASYNC) { warmAsync(r); return 'async'; }
    const t = new THREE.WebGLRenderTarget(4, 4, { count: 2, type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false });
    const prev = r.getRenderTarget();
    try { r.setRenderTarget(t); quad.material = marchMat; r.render(fsScene, fsCam); } finally { r.setRenderTarget(prev); t.dispose(); }
    return true;
  }
  // RAIN (step 1, LOOK-1, 16 Nov 2026; RAIN-STUDY-2026-11-16 section 3.0): the rain rate 0..1 at (x, z, h) from the DRAWN decks -
  // the same fitted maps and drifts the march samples, so you fly into the shower you saw. Each deck's A channel (its rain
  // potential) x the day's rain, read up-wind below the base (the shafts slant: the wind at the base, not the 1.5 x the
  // clouds ride); the wettest deck wins. A dry day reads nothing and returns 0. With the cloud pass off (a phone tier) there
  // is no drawn deck to rain from: the day's rain, uniform.
  let rainEye = 0;
  const _rw = [0, 0];
  function rainAt(x, z, h) {
    const r = dayRef && +dayRef.rain > 0 ? Math.min(1, +dayRef.rain) : 0;
    if (!r) return 0;
    if (S.mode === 'off' || !maps.length || typeof CLOUD_FIELD === 'undefined' || !CLOUD_FIELD.rainAt) return r;
    let best = 0;
    for (let i = 0; i < lays.length && i < maps.length; i++) {
      const l = lays[i]; if (!(l.cover > 0.003)) continue;
      _rw[0] = winds[i][0] / 1.5; _rw[1] = winds[i][1] / 1.5;
      const v = CLOUD_FIELD.rainAt(maps[i], l, x, z, h, { rain: r, drift: drifts[i], wind: _rw }); if (v > best) best = v;
    }
    return best;
  }
  const API = { hiDeck: () => HD_TXT, S, init, rainAt, prepMaps, get rain() { return rainEye; }, install, inject, update, draw, composite, warmList, warmDraw, compositeMesh, bakeStep, probe, sunT, hemiUnder, skyFraction: () => (renderer ? skyFraction(renderer) : NaN), tileStat: () => (renderer ? tileStat(renderer) : null), refit, domeMat, domeMesh, probeDirty, probeBaked, rt: () => rt, get active() { return active(); }, get ready() { return ready; }, get marchReady() { return marchReady; }, get layer() { return lay; }, get layers() { return lays; }, get map() { return map; }, get maps() { return maps; }, stats, get baked() { return bakeAt >= NB + 1; }, get installed() { return installed; }, get shadowOn() { return cloudScalars[3]; } };
  if (typeof window !== 'undefined') { window.CLOUDS = API; API.install(); }   // BEFORE any program compiles, like ATMO.install
  return API;
})();
