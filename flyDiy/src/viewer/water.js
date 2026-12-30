// ============================================================
// WATER — ONE MATERIAL FOR EVERY WATER (H6, G460-G444, 2026-09-21).
//
// The sea, the island's lakes, the analytic world's rivers and lake cells and
// the premises editor's sheet were four stock MeshStandardMaterials: a flat
// colour with a probe reflection, painted plastic from altitude and glass at
// the dock. This module is the one material they all take, and the design
// (futureDesigns/WATER-2026-09-13.md §3, WATER-SHADER-2026-09-21.md) says why
// each term is where it is. The user's rulings on the day it was built:
//   - the WAVE MODEL IS NOT TOUCHED (ruling aq stands): the surface the
//     floats are pushed by is world.waterH(x, z, t) - two Gerstner trains in
//     SEA.W - and this shader evaluates THE SAME closed form from a uniform
//     array (GATE WATER transpiles the shipped GLSL to JS and holds it against
//     waterH to 1e-9). FFT is a slot, not a build (see detailNormal).
//   - INTERACTION IS A SAMPLER INPUT: setInteraction(tex, x0, z0, size) - a
//     world-locked texture of slope + foam the shader adds inside its box.
//     The field that will write it (a wake, a splash, a ripple) is H7.
//   - DEPTH IS ANALYTIC: the coast and lake signed-distance fields the ground
//     already carries (uGPackA.b / .a, 4 m a unit, 128 = the line) give the
//     water column - no depth buffer (the one we have is a frame stale, and
//     the water draws inside the MSAA pass, so it could not read its own).
//
// THREE BANDS, ONE NORMAL (Bruneton 2010, "seamless transitions from geometry
// to BRDF": a wave is geometry at 1 m, a normal at 200 m and roughness at
// 2 km, or it shimmers - the flight-sim sparkle):
//   1. THE FELT BAND - SEA.W, the trains a float feels. Height in the vertex
//      shader (the near patch only; the 400 km plane never moves), the
//      analytic normal and the fold (a virtual Gerstner Q, for the crest foam
//      mask only - waterH has no horizontal term, so neither has the mesh).
//   2. THE DETAIL BAND - detailNormal(xz): ONE function reading ONE tile
//      (uWDetail, baked at boot: a periodic sum of cosines, RG = slope, B =
//      crests, A = noise), twice, at two scales, each scrolled along the wind
//      at its own phase speed sqrt(g L / 2 pi). The physics does not feel it.
//      THE FFT PLUGS IN HERE: a live cascade sets uWDetail to its output and
//      uWDetailK.x to its patch length; not a line of this GLSL changes.
//   3. THE SUB-PIXEL BAND - wSigma2(footprint): the slope variance of every
//      wave finer than the pixel (Cox-Munk total 0.003 + 0.00512 U10, the
//      equilibrium tail's constant variance per octave, the unresolved
//      fraction from the screen-space footprint of the world xz) -> three's
//      own per-pixel ROUGHNESS, so the GGX sun and the PMREM sky do the BRDF:
//      a wide streak from 300 m, sparkles at the dock, no aliasing between.
//
// THE VEHICLE is MeshPhysicalMaterial (ior 1.333: F0 = 0.02, the water's own
// Fresnel) + ONE module-level onBeforeCompile - the AEROSKIN rule (aeroskin.js
// 7-29): scene.environment, the aerial perspective, the mist, the cloud
// shadow and the near shadow all come through three's chunks and ATMO's
// prototype accessor; a hand-written ShaderMaterial gets none. The cache key
// is the hook's SOURCE, so nothing per body is interpolated into the GLSL:
// the body (sea 0 / lake 1 / river 2 / premises 3) is a VERTEX ATTRIBUTE
// aWater = (body, wavy) set where the geometry is built, and every per-body
// number is a uniform row (uWAbs / uWSct / uWBody).
//
// THE CLOCK. The solver's simT is the wave's time (32_hydro reads waterH at
// it); render_world's own seaT accumulator drew the hull in a wave 1/60 s
// per frame away from the one that pushed it, pause or not (ruling ap was
// not honoured). app.js hands sim.t to setTime every step; frame() free-runs
// only when nobody has. The phase reaches the GPU REDUCED - mod(om t - ph,
// 2 pi) per train, in double - so a float32 cos never sees an 8000 rad
// argument (t = 1 h at om 2.3) and parity holds at any sim time.
'use strict';

const WATER = (() => {
  // WATER-STEADY PROTOTYPES (G2831-G2833, the redesign's P0 look - D:/Dev/flydiy-notes/WATER-REDESIGN-PLAN-2026-10.md):
  // ?wrefl=b  the aircraft's own reflection - a hull-only planar capture (hullRender), the sea's planar mirror off
  // ?wrefl=c  transparency + the cast shadow - the sea receives the aircraft's shadow, the sea's planar mirror off
  // ?wrefl=bc both. Lakes keep today's mirror (the redesign's scissored lake capture is P3). Without the switch NOTHING
  // changes: the hull's sampler and shader block sit under #ifdef W_HULL, defined only then (the water program's sampler budget, G424)
  // ?wrefl=ring (G2836, THE RING STUDY - the user, 18 Oct: "the full mirror in a ring of 1 km from the shore, below 300 m
  //   above the water, blended smoothly by proximity, with one sky for both models"): the full mirror weighted by the eye's
  //   height and its distance to land (MIR.ring*), its capture with NO sky (alpha 0: the probe's sky through it, the same sky
  //   the plain water reflects - one sky for both); the hull's reflection (b) and the shadow (c) on every water; the cost's
  //   dials (MIR.res, MIR.nth, MIR.ringSkip, MIR.scissor) for the measurement
  // G2839 SHIPPED (the user, 22 Oct: "a stable version of the reflections to land this week"; the decided direction 18 / 20 Oct):
  //   the RING (the full mirror near land and low, dissolving outside 1 km / 300 m), the aircraft's own reflection (the hull) and its
  //   shadow on every water ARE the water now - no switch. ?wrefl stays for the rigs' A/B: 'legacy' = master's old AUTO (the
  //   mirror off over land, no hull, no shadow), b / c / bc = the P0 look's prototypes, 'ring' = the default
  const PROTO = (() => { const q = (typeof location !== 'undefined' && location.search && (/[?&]wrefl=(b|c|bc|ring|legacy)(?:&|$)/.exec(location.search) || [])[1]) || null;
    const legacy = q === 'legacy', seaOff = q === 'b' || q === 'c' || q === 'bc';
    return { mode: q, legacy, hull: !legacy && q !== 'c', shadow: !legacy && q !== 'b', seaOff, ring: !legacy && !seaOff }; })();
  // SUN-MIRROR (the user 26 Dec, live Brutus-3: 'reflections show some pixelated piece ... Pixel thing unacceptable'; the low sun behind the aeroplane): the water
  // receives the shadows, and three multiplies the shadow into the directional light - the analytic sun glint too. The craft's cascade cut the glint at
  // its texels (stretched along the grazing sun) and its viewport's edge: squares and stairs of ~25 px where the reflected wing stands in the sun's path
  // (3080 held frame ABBA: the water's receiveShadow off took them away; the mirror's mips and the sky's HDR did not). The glint is now lit UNSHADOWED and
  // dimmed by what the MIRROR sees on the reflected ray - the capture's scene against its sky, and the hull's capture (the aeroplane) - at the captures'
  // resolution: the wing still blocks the sun, without the shadow map's steps. Where the mirror's weight is under 1 (high, far, off) it falls back to the
  // shadow by that weight - exactly today's where the mirror is off. The column's diffuse keeps the shadow (the aeroplane's shadow on the water). ?sunmir=0 = before
  const SUNMIR = (typeof location !== 'undefined' && /[?&]sunmir=0(?:&|$)/.test(location.search || '')) ? 0 : 1;
  const NTR = 32;                                                 // trains the uniform array holds (seaFrom makes 32: a swell band and a wind sea drawn from the spectrum, G460.3)
  const TWO_PI = 2 * Math.PI;

  // ---- THE FELT BAND IN GLSL: a scalar subset the gate can transpile ----------------------------
  // (float / for / cos / sin / the uniform reads; no swizzles wider than .x .y .z .w, no vec math -
  // gerstnerFromGLSL below turns this exact string into the JS the buoys, the bench and GATE WATER
  // read, so the mirror IS the shader). uWTrA[i] = (A, k, phase, 0) with phase = mod(om t - ph, 2 pi);
  // uWTrD[i] = (dx, dz, Q, felt): waterH's  A cos(k (dx x + dz z) - om t + ph) over the FELT trains
  // (G460.6: the short wind sea is a slope only - the physics does not feel it, so the height does not lift it).
  const GLSL_GERSTNER = `
    float wGerstnerH(float x, float z) {
      float y = 0.0;
      for (int i = 0; i < 32; i++) {
        if (i >= uWTrN) break;
        if (uWTrD[i].w < 0.5) continue;
        y += uWTrA[i].x * cos(uWTrA[i].y * (uWTrD[i].x * x + uWTrD[i].y * z) - uWTrA[i].z);
      }
      return y;
    }`;
  // the slopes and the fold (not transpiled; the same terms differentiated)
  const GLSL_GERSTNER_N = `
    // dy/dx, dy/dz and the fold: J = sum A k Q cos(.) - the virtual Gerstner's horizontal compression,
    // 1 at a crest of the design's Q, negative where a real Gerstner would fold (foam)
    vec3 wGerstnerS(vec2 p, float fp) {
      vec3 s = vec3(0.0);
      for (int i = 0; i < 32; i++) {
        if (i >= uWTrN) break;
        // a train fades out of the SLOPE where its wavelength is under ~12 px and is gone under ~3 px - roughness
        // (wSigma2, which starts at 6 px) carries it from there (G460.7: the felt swell keeps a wider window, 6..2 px -
        // it is the sea's shape from altitude; the wind sea drops first, which is the 300 m eye's cost lever)
        float px = fp * uWTrA[i].y * 0.159155;                                      // footprint / wavelength
        float fade = uWTrD[i].w > 0.5 ? 1.0 - smoothstep(0.15, 0.5, px) : 1.0 - smoothstep(0.08, 0.3, px);
        if (fade <= 0.0) continue;                                                 // (no sin/cos for it: the short trains drop out first with distance)
        float ph = uWTrA[i].y * (uWTrD[i].x * p.x + uWTrD[i].y * p.y) - uWTrA[i].z;
        float ak = uWTrA[i].x * uWTrA[i].y * fade;
        float sn = sin(ph);
        s.x -= ak * uWTrD[i].x * sn;
        s.y -= ak * uWTrD[i].y * sn;
        s.z += ak * uWTrD[i].z * cos(ph);
      }
      // THE CRESTS ARE SHARP (G460.11, the user: "plastic on the surface"): a Gerstner wave's surface is steeper at
      // its crest than its trough by the horizontal motion's Jacobian, 1 / (1 - Q k A cos) - s.z holds that sum
      // (the fold); the slope is divided by it, clamped short of the fold (a rolling crest)
      float wJ = clamp(1.0 - s.z, 0.35, 1.0);
      s.x /= wJ; s.y /= wJ;
      return s;
    }`;

  // ---- the rest of the fragment vocabulary -----------------------------------------------------
  const GLSL_FRAG_PARS = `
    varying vec3 vWP;          // world position (displaced)
    varying vec3 vWP0;         // world position on the still plane (the footprint's: a displaced patch is faceted, and a derivative across its facets steps the roughness row by row in the sun's highlight)
    varying vec2 vWBody;       // (body, wavy) - the vertex attribute, flat across a mesh
    uniform vec4 uWTrA[32]; uniform vec4 uWTrD[32]; uniform int uWTrN;
    uniform vec4 uWWave;       // x: displacement on, y: the longest train's L (m), z: the near patch's half width (m; the displacement fades over its last 40), w: sigma on
    uniform vec4 uWWind;       // x: U10 (m/s), y: ln kMin, z: ln kMax, w: detail on
    uniform vec4 uWDetailK;    // x: tile 0 length (m), y: tile 1 length (m), z: strength, w: slope range of the tile (the bake's)
    uniform vec4 uWDrift;      // xy: tile 0 scroll (m, along the tile's own axes), zw: tile 1
    uniform vec4 uWDir;        // xy: the wind's unit direction (the tile's +x), z: 0, w: 0
    uniform vec4 uWAbs[4];     // rgb: absorption per metre, w: the column's opacity rate per metre
    uniform vec4 uWSct[4];     // rgb: the column's own colour at depth (linear), w: 0
    uniform vec4 uWBody[4];    // x: wave scale, y: detail scale, z: foam threshold, w: depth when there is no field (m)
    uniform vec4 uWMisc;       // x: shore fade width (m), y: lake depth per metre of field, z: lake depth cap (m), w: foam on
    uniform vec4 uWLook;       // G794: x: the reflection kept whole over a thin column, y: the column's slanted path (1 on, 0 = G460's); G798: z: the shore's lap foam (0 off); G799: w: the wet bed
    uniform sampler2D uWSdf; uniform vec4 uWGrid; uniform float uWSdfOn;
    uniform sampler2D uWCalm; uniform vec4 uWCalmG; uniform float uWCalmOn; uniform float uWRipple;   // BAY-MIRROR: the sea's shelter (28_island.js calmAt's bytes): x0, z0, 1 / the field's width and depth (m); the wind's ripple kept in a bay (its dials.ripple)
    uniform sampler2D uWDetail;
    uniform sampler2D uWInter; uniform vec4 uWInterBox;   // x0, z0, 1/size, on
    // SUBMERGED BODIES (SWIMMERS, ANIMALS 15 Nov 2026; LOOK-1's yes): up to 12 capsules - A: centre xyz, radius; B: unit axis
    // xyz, half-length; uWSubN live. Each is the trunk's INSCRIBED capsule (ANIMALS.seaCore), so wherever it is hit the
    // body's own opaque pixels are behind the water. The column over a body is the depth of the body under this point,
    // not of the bed: a whale 1 m down shows through 1 m of sea (G797's optics). THE STRAIGHT RAY, not the refracted one:
    // the framebuffer behind the water is the scene along the straight ray (nothing refracts it), so the window must open
    // where the body IS on screen - the refracted ray (the first slot, 15 Nov) opened it a body-length toward the eye, onto
    // the clear colour under the sea: a turquoise lozenge around every orca. A soft rim (the ray's miss distance over the
    // radius) closes the window toward the skin's edge, so the outline is the sea's, never the capsule's.
    uniform vec4 uWSubA[12]; uniform vec4 uWSubB[12]; uniform float uWSubN;
    // THE SLICKS (SWIMMERS, 16 Nov): up to 6 calm patches - x, z, radius, strength 0..1 - where a whale surfaced, blew or
    // dove: the upwelling smooths the wind's ripple into a glassy oval (a whale's 'footprint'), the swell untouched. The
    // ripple tile and the sub-pixel roughness drop under it, so it mirrors the sky as a bay does; its edge torn by the tile.
    uniform vec4 uWSlick[6]; uniform float uWSlickN;
    // a ray (ro, rd unit) on a capsule (pa..pb, r): (t of the nearest hit, how central: 1 on the axis .. 0 grazing), t -1: miss
    // (Quilez's capsule intersection; the centrality from the same discriminant: 1 - (miss distance / r)^2)
    vec2 wCapsule(vec3 ro, vec3 rd, vec3 pa, vec3 pb, float r) {
      vec3 ba = pb - pa, oa = ro - pa;
      float baba = dot(ba, ba), bard = dot(ba, rd), baoa = dot(ba, oa), rdoa = dot(rd, oa), oaoa = dot(oa, oa);
      float a = max(baba - bard * bard, 1.0e-6), b = baba * rdoa - baoa * bard, c = baba * oaoa - baoa * baoa - r * r * baba;
      float h = b * b - a * c;
      if (h >= 0.0) {
        float t = (-b - sqrt(h)) / a, y = baoa + t * bard;
        if (y > 0.0 && y < baba) return vec2(t, clamp(h / (a * baba * r * r), 0.0, 1.0));
        vec3 oc = (y <= 0.0) ? oa : ro - pb;
        b = dot(rd, oc); c = dot(oc, oc) - r * r; h = b * b - c;
        if (h > 0.0) return vec2(-b - sqrt(h), clamp(h / (r * r), 0.0, 1.0));
      }
      return vec2(-1.0, 0.0);
    }
    // the column under this surface point, over the bodies: the bed's (wD) pulled to the nearest body's depth by its rim
    float wSubDepth(vec3 wp, float wD) {
      vec3 rd = normalize(wp - cameraPosition);
      if (rd.y >= -0.01) return wD;                         // the eye under the surface, or the ray leaving it
      float best = wD;
      for (int i = 0; i < 12; i++) {
        if (float(i) >= uWSubN) break;
        vec3 c = uWSubA[i].xyz, ax = uWSubB[i].xyz * uWSubB[i].w;
        vec2 hit = wCapsule(wp, rd, c - ax, c + ax, uWSubA[i].w);
        // THE RIM (16 Nov eve, the user on the slot-3 stills: "the transparency seems random", the capsule's hard outline):
        // the sea's transmission falls as exp(-depth), so a linear mix of the column (40 m of bed to 1 m of body) went dark
        // as soon as the mix left 1 - the window was the capsule's core with a hard edge. The cube of the rim's weight
        // spreads the fade over the whole rim: 0.8 of the way in, the column is the body's plus 1 % of the rest.
        float wo = 1.0 - smoothstep(0.0, 0.85, hit.y), bd = hit.x * -rd.y;
        if (hit.x > 0.0) best = min(best, bd + (wD - bd) * wo * wo * wo);
      }
      return best;
    }
    float wSlick(vec2 xz) {
      float s = 0.0;
      for (int i = 0; i < 6; i++) {
        if (float(i) >= uWSlickN) break;
        vec4 q = uWSlick[i];
        float d = length(xz - q.xy) / max(q.z, 0.1);
        if (d < 1.4) {
          float tear = texture2D(uWDetail, xz / 9.0 + vec2(0.53, 0.19)).a;
          s = max(s, q.w * (1.0 - smoothstep(0.3, 1.0, d * (0.85 + 0.3 * tear))));   // a soft edge, torn a little
        }
      }
      return s;
    }
    // WS-181 THE DRY HULL (* World · water, 6 Dec 2026; the hull's lines are * Planes'): a flying boat's cabin floor sits
    // under its waterline, so the water plane - nearer the eye than the floor - drew INSIDE the boat. A water point inside
    // the hull is dropped: the point in the hull's water frame (32_hydro's: x aft of the step, y up from the step keel, z
    // across; uWDryM = world -> that frame, the hydro's own tetra) against the station table the hull is flown by
    // (spec.gear.hull, resampled to 16 even stations): inside iff the point is OVER THE BOTTOM at its own |z| (keel -> ridge
    // -> chine, straight lines), under the gunwale and within the topside (chine b -> gunwale bd), less the inset. The
    // bottom is read by height at |z|, not by width at y: a fluted bottom's ridge stands over its chine, and one width a
    // height cannot say that. The skin rounds the ridge off: the line is lowered there by a tent 0.3 zr wide, 0.12 of the
    // ridge's height over the straight chord deep (0 on a plain V). AN EYE ABOARD (over the hull's own plan, above the keel) cannot see the sea under the bottom,
    // an eye outside hardly the cabin's floor: aboard the bottom line goes one inset DOWN (no film of water on the floor),
    // outside three quarters of one up (no hole in the sea). S: (yk, yc, yd, b); B: bd, four stations a vec4; R: the ridge (zr, yr), two stations a vec4;
    // G: x0, 1 / dx, on, inset (m). No hull (G.z 0): one compare. setHullMask(); the CPU twin is hullMaskAt (GATE DRYHULL)
    uniform mat4 uWDryM; uniform vec4 uWDryS[16]; uniform vec4 uWDryB[4]; uniform vec4 uWDryR[8]; uniform vec4 uWDryG;
    float wDryBd(int k) {
      vec4 q = uWDryB[0];
      for (int j = 1; j < 4; j++) if (j == k / 4) q = uWDryB[j];
      int m = k - 4 * (k / 4);
      return m == 0 ? q.x : m == 1 ? q.y : m == 2 ? q.z : q.w;
    }
    vec2 wDryRg(int k) {
      vec4 q = uWDryR[0];
      for (int j = 1; j < 8; j++) if (j == k / 2) q = uWDryR[j];
      return k - 2 * (k / 2) == 0 ? q.xy : q.zw;
    }
    bool wDryIn(vec3 wp) {
      vec3 p = (uWDryM * vec4(wp, 1.0)).xyz;
      float u = (p.x - uWDryG.x) * uWDryG.y;
      if (u < 0.0 || u > 15.0) return false;
      float fi = min(floor(u), 14.0), t = u - fi;
      int i = int(fi);
      vec4 a = uWDryS[0], c = uWDryS[1];
      for (int k = 1; k < 15; k++) if (k == i) { a = uWDryS[k]; c = uWDryS[k + 1]; }
      vec4 s = mix(a, c, t);
      float bd = mix(wDryBd(i), wDryBd(i + 1), t);
      if (p.y <= s.x || p.y >= s.z) return false;
      float z = abs(p.z), hw = s.w + (bd - s.w) * max(p.y - s.y, 0.0) / max(s.z - s.y, 1.0e-4);
      if (z >= hw - uWDryG.w) return false;
      vec2 r = mix(wDryRg(i), wDryRg(i + 1), t);
      float yb = z < r.x ? mix(s.x, r.y, z / max(r.x, 1.0e-4)) : mix(r.y, s.y, min((z - r.x) / max(s.w - r.x, 1.0e-4), 1.0));
      yb -= 0.12 * max(r.y - s.x - (s.y - r.y) * r.x / max(s.w - r.x, 1.0e-4), 0.0) * max(1.0 - abs(z - r.x) / max(0.3 * r.x, 1.0e-4), 0.0);
      vec3 e = (uWDryM * vec4(cameraPosition, 1.0)).xyz;
      float ue = (e.x - uWDryG.x) * uWDryG.y;
      bool aboard = ue > 0.0 && ue < 15.0 && abs(e.z) < uWDryS[8].w && e.y > uWDryS[8].x;
      return p.y > yb + (aboard ? -1.0 : 0.75) * uWDryG.w;
    }
    #ifdef W_HULL
    uniform sampler2D uWHull; uniform mat4 uWHullVP; uniform vec4 uWHull4;   // G2831: the hull-only capture (x weight, y walk cap, z lod per roughness, w plane)
    #endif
    uniform sampler2D uWMirror; uniform mat4 uWMirrorVP; uniform vec4 uWMirror4; uniform vec2 uWRes; uniform vec4 uWSky; uniform vec4 uWNight; uniform vec4 uWNight2; uniform float uWStretch; uniform float uWSunMir; uniform vec4 uWGlint; uniform vec4 uWDisc; uniform vec2 uWStrL; uniform vec4 uWStar, uWStar2; uniform float uWMirMax; uniform vec4 uWDirN; uniform vec4 uWLampP[12]; uniform vec4 uWLampC[12]; uniform vec4 uWLampK;   // the planar mirror (G460.11): its capture's view-projection; x: the WEIGHT (G522: 1 under fadeFrom, easing to 0 at maxAgl), y: the slope's walk as a fraction of the view distance, z: the lod per roughness, w: the mirror's plane y (G460.11.9)
    vec3 wIblP;   // (G2839, debug view 14: the probe lookup itself, before the mirror's mix)
    float wIblR, wIblR0;   // (G2839, debug views 15 / 17: the lookup's roughness, the material's)
    uniform vec4 uWNear;       // ox, oz, half, on - the near patch's box (the far plane is cut out of it)
    uniform vec4 uWFoam;       // x: the fold's RMS Q sqrt(sum (A k)^2 / 2), y: the whitecap cover (Monahan, of the wind), z: the swell's A (m), w: 0
    uniform int uWDbg;
    ` + GLSL_GERSTNER + GLSL_GERSTNER_N + `
    // THE FIELDS: coast (b) and lake (a), signed metres, the line at 128
    vec2 wField(vec2 xz) {
      if (uWSdfOn < 0.5) return vec2(-1e4, 1e4);
      vec4 t = texture2D(uWSdf, (xz - uWGrid.xy) / uWGrid.zw);
      return vec2((t.b * 255.0 - 128.0) * 4.0, (t.a * 255.0 - 128.0) * 4.0);   // (coast: sea < 0, lake: inside > 0)
    }
    // THE SHELTER (BAY-MIRROR): the factor on the sea's waves - 1 on open water (the sea as it was), the wind's ripple
    // (uWRipple, 0.25) deep in a sheltered bay - 28_island.js waveK, the one waterH scales its felt trains by, from the same
    // bytes (texel centres at the cells' centres)
    float wCalm(vec2 xz) {
      if (uWCalmOn < 0.5) return 1.0;
      float c = texture2D(uWCalm, (xz - uWCalmG.xy) * uWCalmG.zw).r;
      return c >= 1.0 ? 1.0 : uWRipple + (1.0 - uWRipple) * c;
    }
    // the water column under this pixel: the sea's shelf (28_island.js seaFloor: -5 m at the line, -14 by
    // 500 m out) capped by a beach slope so the line itself is 0 deep; a lake by its field; else the body's own
    float wDepth(vec2 f, int b) {
      if (uWSdfOn < 0.5) return uWBody[b].w;
      if (b == 0) { float sd = -f.x; float t = clamp(sd / 500.0, 0.0, 1.0); return min(5.0 + 9.0 * t * t * (3.0 - 2.0 * t), max(sd, 0.0) * 0.08); }   // a 1:12 beach to the shelf (G460.5: the shallows read 60 m out)
      if (b == 1) return clamp(f.y * uWMisc.y, 0.0, uWMisc.z);
      return uWBody[b].w;
    }
    // the shore: the surface fades over uWMisc.x metres of the field on the water side of the line
    float wShoreA(vec2 f, int b) {
      if (uWSdfOn < 0.5) return 1.0;
      if (b == 0) return smoothstep(0.0, -uWMisc.x, f.x);
      if (b == 1) return smoothstep(-2.0, 2.0, f.y);   // G413: the lake's own edge (G460.4: centred on the line, over the bed's paint)
      return 1.0;
    }
    // THE DETAIL BAND: one tile, two scales, each scrolled along the wind at its phase speed; RG = slope
    // over [-w, w] (w = uWDetailK.w), B = crests, A = noise. Returns (slope x, slope z, crest, noise).
    // STOCHASTIC TILING (G460.2, the user: "the tiling is really obvious, a matrix"): a periodic tile read
    // straight repeats every L metres and the eye finds the lattice at once. Heitz & Neyret's hex tiling
    // instead: the plane is a lattice of hexagonal cells 1.4 L wide, every cell reads the tile at ITS OWN
    // random offset and turned by its own random angle, and a point blends the three cells round it by
    // its barycentric weights - no two cells agree, so nothing repeats; the blend's weights are normalised
    // by their length, which keeps a zero-mean slope's variance (a plain lerp would flatten the seams).
    // Three taps a tile instead of one; the tile's drift (the phase speed) rides under the cells.
    vec2 wHash2(vec2 c) { vec3 q = fract(vec3(c.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
    vec4 wTileTap(vec2 p, vec2 cellId, float L) {
      vec2 h = wHash2(cellId);
      // (G460.11.1: the turn is +-12 deg, not a full turn - the ripples are the WIND's, anisotropic, and a cell turned
      // 90 deg showed its streaks across its neighbours' as a patch with a hard edge, the user: "harsh transition
      // between the stretched water textures"; the offset alone breaks the lattice)
      float a = (h.x - 0.5) * 0.42, ca = cos(a), sa = sin(a);
      vec2 q = vec2(p.x * ca - p.y * sa, p.x * sa + p.y * ca) + h * 7.31;      // turned about the origin, shifted
      vec4 t = texture2D(uWDetail, q);
      vec2 sl = t.rg * 2.0 - 1.0;
      return vec4(sl.x * ca + sl.y * sa, -sl.x * sa + sl.y * ca, t.b, t.a);    // the slope turned back
    }
    vec4 wTile(vec2 xz, float L, vec2 drift, float rot) {
      vec2 d = vec2(uWDir.x * cos(rot) - uWDir.y * sin(rot), uWDir.x * sin(rot) + uWDir.y * cos(rot));   // the wind's frame, turned by rot
      vec2 p = vec2(dot(xz, d), dot(xz, vec2(-d.y, d.x)));
      vec2 u = (p - drift) / L;                                                  // tile units, drifting
      // the hex lattice over the UNDRIFTED plane (the cells stand still; the water runs through them)
      vec2 g = p / (1.4 * L);
      vec2 sk = vec2(g.x - 0.57735 * g.y, 1.1547 * g.y);
      vec2 b = floor(sk), f = sk - b;
      vec3 w; vec2 c0, c1, c2;
      if (f.x + f.y > 1.0) { w = vec3(1.0 - f.y, 1.0 - f.x, f.x + f.y - 1.0); c0 = b + vec2(1.0, 0.0); c1 = b + vec2(0.0, 1.0); c2 = b + vec2(1.0, 1.0); }
      else { w = vec3(1.0 - f.x - f.y, f.x, f.y); c0 = b; c1 = b + vec2(1.0, 0.0); c2 = b + vec2(0.0, 1.0); }
      w /= max(length(w), 1.0e-4);
      vec4 t = wTileTap(u, c0, L) * w.x + wTileTap(u, c1, L) * w.y + wTileTap(u, c2, L) * w.z;
      vec2 s = t.xy * uWDetailK.w;                                               // a slope is a slope at any length (the equilibrium tail: the same variance per octave)
      // back to world axes
      return vec4(s.x * d.x - s.y * d.y, s.x * d.y + s.y * d.x, t.z, t.w);
    }
    vec4 detailNormal(vec2 xz, float fp) {
      if (uWWind.w < 0.5) return vec4(0.0, 0.0, 0.0, 0.5);
      // a tile whose length is under twice the footprint is below the pixel: it fades out here and its
      // variance is already in wSigma2
      float f0 = 1.0 - smoothstep(0.15, 0.5, fp / uWDetailK.x), f1 = 1.0 - smoothstep(0.15, 0.5, fp / uWDetailK.y);
      vec4 a = wTile(xz, uWDetailK.x, uWDrift.xy, 0.0) * f0;
      vec4 b = wTile(xz, uWDetailK.y, uWDrift.zw, 0.65) * f1;
      // CAT'S PAWS: the wind is not even over the water - the ripples' strength wanders with a slow field
      // (the tile's own noise read at 45 m, 0.55..1.45), the dark and bright patches a gusty day shows
      float gust = 0.55 + 0.9 * texture2D(uWDetail, xz / 45.0 + vec2(0.37, 0.61)).a;
      return vec4((a.xy + b.xy * 0.6) * uWDetailK.z * gust, max(a.z * f0, b.z * f1), a.w);
    }
    // THE SUB-PIXEL BAND: the slope variance of the waves the pixel cannot resolve
    float wSigma2(float fp) {
      float tot = 0.003 + 0.00512 * uWWind.x;
      float lkc = log(1.0471976 / max(fp, 1.0e-4));   // 2 pi / (6 fp): a wave under 6 px is roughness (the slopes hand over between 12 and 3 px)
      float f = clamp((uWWind.z - lkc) / max(uWWind.z - uWWind.y, 1.0e-3), 0.0, 1.0);
      return tot * f;
    }
    // Cox-Munk's sigma^2 is the TOTAL mean-square slope (both axes); the Beckmann width m^2 = 2 sigma_x^2 = sigma^2;
    // GGX alpha ~ m; three's roughness = sqrt(alpha) -> sigma^(1/2) (G460.7: the 2 was counted twice before)
    float wRough(float s2) { return pow(max(s2, 1.0e-5), 0.25); }
    vec4 wInter(vec2 xz) {
      if (uWInterBox.w < 0.5) return vec4(0.0);
      vec2 uv = (xz - uWInterBox.xy) * uWInterBox.z;
      if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return vec4(0.0);
      vec4 t = texture2D(uWInter, uv);
      return vec4((t.rg * 2.0 - 1.0) * 2.0, t.b, t.a);   // slope over [-2, 2], foam
    }`;

  // ---- THE HOOK: one function object, the program's cache key ----------------------------------
  // STAR-DIRECT: the star field's GLSL for the reflected ray (ATMO.GLSL.STARS, the dome's own function) - a stub without ATMO
  const STAR_PARS = () => 'uniform mat3 uStarM; uniform vec4 uStarMag; uniform float uStarA; uniform vec2 uStarK;\n' + ((typeof ATMO !== 'undefined' && ATMO.GLSL && ATMO.GLSL.STARS) ? ATMO.GLSL.STARS
    : 'vec4 starField(vec3 d, float pxA, float wash, float pts, float fCap) { return vec4(0.0); }\n');
  function hook(sh) {
    if (typeof ATMO !== 'undefined') ATMO.inject(sh);
    Object.assign(sh.uniforms, U);
    // STAR-DIRECT: the star field's own uniforms, the dome's objects themselves (one source; stubs without ATMO)
    const AU = typeof ATMO !== 'undefined' && ATMO.U && ATMO.U.starM ? ATMO.U : null;
    sh.uniforms.uStarM = AU ? AU.starM : { value: new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]) }; sh.uniforms.uStarMag = AU ? AU.starMag : { value: { x: 1e5, y: 0.3, z: 0, w: 0 } };
    sh.uniforms.uStarA = AU ? AU.starA : { value: 0.8 }; sh.uniforms.uStarK = AU ? AU.starK : { value: { x: 1.5, y: 1.5e-4 } };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aWater; varying vec3 vWP; varying vec3 vWP0; varying vec2 vWBody;\nuniform vec4 uWTrA[32]; uniform vec4 uWTrD[32]; uniform int uWTrN; uniform vec4 uWWave; uniform vec4 uWNear;\nuniform sampler2D uWSdf; uniform vec4 uWGrid; uniform float uWSdfOn;\nuniform sampler2D uWCalm; uniform vec4 uWCalmG; uniform float uWCalmOn; uniform float uWRipple;' + GLSL_GERSTNER)
      .replace('#include <begin_vertex>', `vec3 transformed = vec3(position);
        vec3 wp0 = (modelMatrix * vec4(position, 1.0)).xyz;
        float wh = 0.0;
        if (aWater.y > 0.5 && uWWave.x > 0.5) {
          wh = wGerstnerH(wp0.x, wp0.z) * (1.0 - smoothstep(uWWave.z - 44.0, uWWave.z - 8.0, max(abs(wp0.x - uWNear.x), abs(wp0.z - uWNear.y))));   // flat 8 m before the box's edge: the last rows lap the far plane's cut at the level (G460.7 - the dashes)
          // G750 THE PATCH IS DRAWN OVER WATER ONLY: its waves flatten over the last 40 m of the sea to the coast field's line
          // (flat from 6 m out), so on a shore the displaced 3.8 m grid no longer saws the waterline across the beach - the
          // line is the far plane's own there, whatever the patch does further out
          if (uWSdfOn > 0.5) { float sd = (texture2D(uWSdf, (wp0.xz - uWGrid.xy) / uWGrid.zw).b * 255.0 - 128.0) * 4.0; wh *= smoothstep(-6.0, -40.0, sd); }
          // BAY-MIRROR: a sheltered bay's swell is scaled down by the shelter, as waterH scales the floats' (one source)
          if (uWCalmOn > 0.5) { float wc = texture2D(uWCalm, (wp0.xz - uWCalmG.xy) * uWCalmG.zw).r; wh *= wc >= 1.0 ? 1.0 : uWRipple + (1.0 - uWRipple) * wc; }
        }
        transformed.y += wh;
        vWP = vec3(wp0.x, wp0.y + wh, wp0.z); vWP0 = wp0; vWBody = aWater;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + GLSL_FRAG_PARS + STAR_PARS() + '\n#ifdef W_DOTS\nuniform vec4 uWDots;\n#endif\n')
      // the body colour: the column's own colour rising with depth, times what the surface lets in
      .replace('#include <map_fragment>', `
        int wB = int(vWBody.x + 0.5);
        // the far plane cut out of the near patch's box, and (G750) the near patch cut to it: its 4 m lap past the box
        // drew OVER the far plane, two transparent layers - a dark dashed line tracing the square round the aeroplane (the
        // playtest's "flickering square ahead of the plane", West Point). The two tests are exact complements on the still plane.
        if (wB == 0 && uWNear.w > 0.5) {
          bool wIn = abs(vWP0.x - uWNear.x) < uWNear.z && abs(vWP0.z - uWNear.y) < uWNear.z;
          if (vWBody.y < 0.5 ? wIn : !wIn) discard;
        }
        if (uWDryG.z > 0.5 && wDryIn(vWP)) discard;          // WS-181: no water inside a flying boat's hull
        #ifdef W_DOTS
        if (uWDots.z > 0.5 && ((int(gl_FragCoord.x) + int(gl_FragCoord.y) * int(uWDots.y)) % int(uWDots.z) != int(uWDots.x) || abs(vWP0.y - uWDots.w) > 3.0)) discard;
        #endif
        vec2 wF = wField(vWP.xz);
        float wD = wDepth(wF, wB);
        if (uWSubN > 0.5) wD = wSubDepth(vWP0, wD);        // SWIMMERS: a submerged body under this point (none: no cost)
        // THE FOOTPRINT (G460.7): the GEOMETRIC MEAN of the pixel's two axes on the water, not the longer one.
        // At a grazing eye the along-view axis runs to metres while the across-view axis stays centimetres;
        // the longer one put the horizon's roughness at the Cox-Munk total and the far sea reflected the
        // probe's whole hemisphere - a grey-white sheet under the sky. The mean is the isotropic footprint
        // the slope-variance law was written for (Bruneton's Jacobian norm), and the glitter stays sharp
        // along the horizon as it does on a real sea. The felt band's per-train fade reads it too.
        float wFp = clamp(sqrt(length(dFdx(vWP0.xz)) * length(dFdy(vWP0.xz))), 1.0e-4, 1.0e4);
        // BAY-MIRROR (the user, 3 Nov: "we would need to treat the bays as lakes for the reflections"): on the sea's body the
        // shelter blends the sea's row toward the lake's - the swell's slopes and the ripple tile - so a sheltered bay is a
        // lake's calm mirror and the open sea (wK 1) is exactly as it was; the colour, the depth and the shore stay the sea's
        float wK = wB == 0 ? wCalm(vWP0.xz) : 1.0;
        vec4 wRow = wB == 0 ? mix(uWBody[1], uWBody[0], wK) : uWBody[wB];
        vec3 wS = wGerstnerS(vWP.xz, wFp) * wRow.x;
        vec4 wDet = detailNormal(vWP.xz, wFp); wDet.xy *= wRow.y;
        // SWIMMERS: a whale's slick (none: no cost). Slot 3: at 0.85 the patch went mirror-flat and read as a white blob in
        // the horizon's sky; 0.55 calms the ripple, keeps a little of the sub-pixel roughness (a satin, not a mirror)
        float wSl = uWSlickN > 0.5 ? 0.55 * wSlick(vWP0.xz) : 0.0;
        wDet.xy *= 1.0 - wSl;
        vec4 wIn = wInter(vWP.xz);
        float wSig = uWWave.w > 0.5 ? wSigma2(wFp) * (1.0 - 0.7 * wSl) : 0.0;
        // foam: the fold's crests, the tile's crests where the fold is high, the shore's lap, the field's own
        float wFoam = 0.0;
        if (uWMisc.w > 0.5) {
          // WHITECAPS (G460.5): the fold normalised by the steepest crest the trains can make; the fraction
          // of the sea above the threshold is Monahan's cover 3.84e-6 U10^3.41 (7 m/s: 3 %, 10: 10 %, under
          // 4: none), the tile's crest pattern tearing the patch; a lake's threshold row (foam 2) never breaks
          // (the fold in units of its own RMS - 32 trains with random phases add as sqrt(N), so the norm is
          // the RMS, not the sum; the threshold is the Gaussian quantile of the cover, 0.85 sqrt(-2 ln c) - 0.35:
          // 3 % -> 1.9 sigma, 10 % -> 1.5, 0.4 % -> 2.5 - so the fraction of the sea in foam IS the cover)
          float foldN = wS.z / max(uWFoam.x, 1.0e-4);
          float cv = uWFoam.y * (uWBody[wB].z < 1.5 ? 1.0 : 0.0) * wK;   // (BAY-MIRROR: the whitecaps' cover thins with the shelter - none in a calm bay)
          float tq = 0.85 * sqrt(-2.0 * log(max(cv, 1.0e-4))) - 0.35;
          float crest = smoothstep(tq, tq + 0.6, foldN) * (0.45 + 0.55 * wDet.z) * step(0.001, cv);
          // THE SHORE'S LAP: a band of foam over the last 4 m of the field, breathing with the swell's height at
          // the line (the sum of the trains there), torn by the tile's noise
          // (the coast field is a 30 m texel: a band read straight off it is a staircase of bilinear
          // patches, so the band is wide and faint, torn by a 7 m noise and by the swell's pulse - a wash,
          // never a white line)
          float lap = 0.0;
          // G798 THE LAP IS OFF (the user on the harbour: "white bands next to the shore ... we see it's a moving band
          // texture, and it's not even oriented correctly. It has to go"): the band follows the 30 m coast field and its
          // 7 m tear scrolls with the swell, so from a low eye it reads as a sliding stripe, not as surf. Kept behind
          // uWLook.z (WATER.set({ lap: 1 })) for a proper version; the waterline is G794's reflection and G795's wet bed
          if (uWLook.z > 0.5 && uWSdfOn > 0.5 && wB == 0 && wF.x > -16.0) {
            float hh = clamp(wGerstnerH(vWP.x, vWP.z) / max(uWFoam.z, 0.03), -1.0, 1.0);
            float tear = texture2D(uWDetail, vWP.xz / 7.0 + vec2(0.13, 0.71)).a;
            lap = 0.55 * smoothstep(-14.0, -1.0, wF.x) * smoothstep(0.25, 0.85, tear * (0.65 + 0.35 * hh));
          }
          wFoam = clamp(crest + lap, 0.0, 1.0);
        }
        // THE FIELD'S FOAM (H7) is a coverage, not a paint: torn by the tile's noise at 2.3 m so a wake's
        // trail is a scatter of patches thinning as it decays (the untorn write was a solid white bar
        // 17 m long behind a hull, h7n/wake2.png), solid only where it is fresh.
        // G2835 (WATER-FX-FIX, objective 5: "no spray, wake or bubbles on float landings"): ON EVERY TIER. It sat inside
        // the 'full' tier's foam gate (uWMisc.w: the whitecaps and the shore's lap), so on gamer and every preset under
        // it ('simple' water) a hull's wake was never drawn - only its slope reached the reflection. The wake is the
        // aeroplane's own interaction, near it only (the field's box), not the sea's ambient foam: the whitecaps and the
        // lap stay the full tier's. A branch on the field's own value: no fetch where the field is empty
        if (wIn.z > 0.001) {
          float tearI = texture2D(uWDetail, vWP.xz / 2.3 + vec2(0.37, 0.11)).a;
          tearI = tearI * 0.7 + 0.3 * texture2D(uWDetail, vWP.xz / 0.65 + vec2(0.81, 0.29)).a;   // (G460.9) a second octave at 0.65 m: bubbles inside the patches
          float fieldFoam = wIn.z * smoothstep(0.15, 0.85, tearI * (0.55 + 0.9 * wIn.z));
          wFoam = clamp(wFoam + fieldFoam, 0.0, 1.0);
        }
        vec3 wV = normalize(vViewPosition);
        vec3 wUpV = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
        float wNoV = clamp(dot(wV, wUpV), 0.0, 1.0);
        float wFv = 0.02 + 0.98 * pow(1.0 - wNoV, 5.0);
        vec3 wCol = uWSct[wB].rgb * (1.0 - exp(-2.0 * uWAbs[wB].rgb * wD)) * (1.0 - wFv);
        diffuseColor.rgb = mix(wCol, vec3(0.85), wFoam);`)
      .replace('#include <alphamap_fragment>', `
        float wSA = wShoreA(wF, wB);
        wFoam *= wSA;                                                          // foam is on the water, never on the beach
        // G794 THE BED'S LIGHT CROSSES THE COLUMN TWICE, ON A SLANT: uWAbs.w is the two-way rate at normal incidence;
        // seen at an angle the ray refracts (n 1.333) and runs d / cos(theta_t) down to the bed, d back up toward the
        // sun: the mean of the two legs, x1 straight down, x1.26 at the grazing limit (theta_t 48.6 deg)
        float wCt = sqrt(max(1.0 - (1.0 - wNoV * wNoV) / 1.7769, 0.0));
        float wPath = mix(1.0, 0.5 * (1.0 + 1.0 / max(wCt, 0.6)), uWLook.y);
        diffuseColor.a = max(wSA * (1.0 - exp(-uWAbs[wB].w * wD * wPath)), wFoam);
        // G794 WHAT THE SURFACE HIDES OF THE BED is the column's opacity AND its reflectance: the bed reaches the eye
        // through (1 - F) of the surface and (1 - a) of the column - so the cover is a + F (1 - a), the Fresnel of the
        // still surface (wFv) inside the shore's fade
        float wAo = diffuseColor.a + (1.0 - diffuseColor.a) * wSA * wFv * uWLook.x;
        // G799 THE BED IS WET, DRAWN BY THE WATER (it was G795's line in the ground splat - and the splat links on EVERY
        // boot (Chrome never caches it, A5-LOAD), so a bigger splat spilled into the roll-out's worldCompile, 0.2 -> 11-13 s
        // on every warm boot, LOAD-COMPILE). A submerged grain reflects ~0.55 of its dry albedo (the water film's
        // refraction, Lekner & Dorf 1988); under a normal blend a darker bed is MORE COVER WITH NO COLOUR: the bed's
        // weight (1 - cover) times (1 - 0.45), the premultiplied colour unchanged. Inside the surface's shore fade, so it
        // ends at the line - the darker sand under the water against the dry sand above IS the waterline.
        // uWLook.w 0 = no wet bed; with the old blend (uWLook.x 0) it is off (it needs the premultiplied colour)
        wAo = 1.0 - (1.0 - wAo) * (1.0 - 0.45 * wSA * uWLook.w * uWLook.x);
        if (wAo <= 0.002) discard;`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = mix(max(roughness, wRough(wSig)), 0.9, wFoam);`)
      .replace('#include <normal_fragment_begin>', `
        float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
        vec3 wNw = normalize(vec3(-(wS.x + wDet.x + wIn.x), 1.0, -(wS.y + wDet.y + wIn.y)));
        vec3 normal = normalize((viewMatrix * vec4(wNw, 0.0)).xyz) * faceDirection;
        // (G460.7: the UP normal, not the swell's - three adds geometryRoughness = |dFdx(nonPerturbedNormal)| to the
        // material's roughness, and the swell's normal changes per pixel at a grazing eye: +0.2..0.3 of roughness on
        // top of the slope-variance law that already holds the sub-pixel swell; the readback read 0.73 where the
        // law said 0.5, and the horizon went a flat pale sheet)
        vec3 nonPerturbedNormal = wUpV * faceDirection;
        // the reflection never looks under the horizon (the probe's lower half is the ground cap)
        vec3 wR = reflect(-wV, normal);
        vec3 wIblN = normalize(mix(normal, wUpV * faceDirection, smoothstep(0.12, -0.05, dot(wR, wUpV))));`)
      // THE ROUGH REFLECTION STAYS ABOVE THE HORIZON (G460.7, the user: "the horizon looks like a grey-white sheet"):
      // three's getIBLRadiance reads the PMREM at the reflected ray with the lobe of `roughness`, and at a grazing
      // eye that lobe straddles the horizon - half the sky, half the probe's ground cap - a flat grey. A sea's
      // rough reflection at grazing is the horizon SKY blurred along the horizon, never the ground: the sample
      // ray is lifted by the lobe's own half-angle (the GGX alpha = roughness^2, ~ the cone's tangent), so the
      // cone's lower edge sits on the horizon, and the specular gets the sky's colour and brightness there.
      .replace('#include <lights_fragment_maps>', (typeof THREE !== 'undefined' && THREE.ShaderChunk && THREE.ShaderChunk.lights_fragment_maps || '')
        .replace(/getIBLRadiance\( geometryViewDir, geometryNormal,/g, 'getIBLRadiance( geometryViewDir, wIblN,'))
      .replace('vec3 iblRadiance = getIBLRadiance( geometryViewDir, wIblN, material.roughness );', `
        vec3 iblRadiance;
        { vec3 rr = reflect(-geometryViewDir, wIblN); float ry = dot(rr, wUpV * faceDirection);
          float lift = material.roughness * material.roughness * 0.9;                  // the lobe's half-angle, as a tangent
          float want = max(ry, lift);                                                  // the ray's up-component the cone needs
          vec3 rr2 = normalize(rr + wUpV * faceDirection * (want - ry));               // lifted along up
          // a normal that reflects the view into rr2: the half vector of (V, rr2)
          vec3 nn = normalize(geometryViewDir + rr2);
          // G2839 ONE SKY (the ring study, 20 Oct): the probe HAS the clouds (its cube and its atlas, dumped) - the water lost
          // them in the lookup: the GGX lobe of the Cox-Munk roughness (~0.4 at 5 m/s) is ~10x wider than the mirror's own
          // blur (a mip of roughness x lod on its capture), so where the capture is sky (alpha 0) the probe's clouds were
          // smeared flat beside a sharp mirrored shore. Under the mirror's weight the lobe is scaled by uWSky.x (MIR.skyK)
          iblRadiance = getIBLRadiance( geometryViewDir, nn, material.roughness * mix(1.0, uWSky.x, uWMirror4.x) );
          wIblR = material.roughness * mix(1.0, uWSky.x, uWMirror4.x); wIblR0 = material.roughness;
          // G2839 ONE SKY'S LEVEL (20 Oct 03:10, skyK changed nothing): the world's scene.environmentIntensity (0.5, the
          // aeroplane's skin's number) overrides every envMap-less material's intensity - the water's too - so the probe's
          // sky reached the water at HALF the radiance the mirror's capture draws it at: at a 2 % Fresnel its clouds sank
          // into the body colour (the flat navy). Under the mirror's weight the probe is lifted by uWSky.y (MIR.skyGain:
          // 1 / the scene's intensity under the ring, 1 elsewhere) - the two halves of one sky at one level
          iblRadiance *= mix(1.0, uWSky.y, uWMirror4.x);
          // NIGHT-SUN, A DISC IS REFLECTED ONCE (the user 21 Nov: "crazy red reflections in the sea of a sun which is not there"; the in-game stills of
          // 22 Nov, the open sea toward a moon 2.6 deg up): the probe holds the MOON'S DISC (the dome's own, deep orange through the air, ~4x the
          // moonlight's level) and the sea's wide Cox-Munk lobe read it as an orange block forty degrees across, beside the moonlight's own white
          // glitter path - the same disc reflected twice, in two colours. At night the disc's reflection is the direct highlight's alone (the
          // key light: its colour, its level, its visibility from the path): round the moon's direction the probe's lookup is held to the SKY's -
          // the same lookup mirrored to the far side of the moon's azimuth, where the sky has no disc - never raised (min). uWDisc: xyz the key
          // moon's direction (world), w the weight (frame(): the deep night's ramp while the moon is the key; 0 by day - the branch is not taken,
          // the sun's reflection is LOOK-GLINT's as it was). One more probe lookup on those pixels, none elsewhere
          if (uWDisc.w > 0.0) {
            vec3 wLd = normalize((viewMatrix * vec4(uWDisc.xyz, 0.0)).xyz), wUpF = wUpV * faceDirection;
            float wDm = smoothstep(0.64, 0.906, dot(rr2, wLd)) * uWDisc.w;   // whole inside 25 deg of the moon, none past 50
            if (wDm > 0.0) {
              vec3 wLh = wLd - wUpF * dot(wLd, wUpF); float wLhL = length(wLh);
              if (wLhL > 1.0e-3) {
                wLh /= wLhL;
                vec3 rr3 = normalize(rr2 - 2.0 * dot(rr2, wLh) * wLh);   // the same ray, mirrored to the far side of the moon's azimuth
                vec3 wSk = getIBLRadiance( geometryViewDir, normalize(geometryViewDir + rr3), material.roughness * mix(1.0, uWSky.x, uWMirror4.x) ) * mix(1.0, uWSky.y, uWMirror4.x);
                iblRadiance = mix(iblRadiance, min(iblRadiance, wSk), wDm);
              }
            }
          }
          wIblP = iblRadiance;
          // BRUNETON'S MEAN FRESNEL (2010, eq. for a rough sea): a prefiltered lookup has no masking - a rough sea at
          // grazing reflects a third of the mirror's sky, its facets shadowing each other and turning the eye toward
          // the higher, darker sky. meanFresnel = (1 - c)^(5 e^(-2.69 s)) / (1 + 22.7 s^1.5) against Schlick's (1 - c)^5:
          // the ratio, s = sqrt(sigma^2) of the sub-pixel band, applied to the sky's reflection (the sun's GGX has Smith)
          float wSg = sqrt(max(wSig, 0.0)), wC = clamp(dot(geometryViewDir, wUpV * faceDirection), 0.02, 1.0);
          float wF5 = pow(1.0 - wC, 5.0), wFm = pow(1.0 - wC, 5.0 * exp(-2.69 * wSg)) / (1.0 + 22.7 * pow(wSg, 1.5));
          // (G460.11.8: the factor is taken here and applied AFTER the mirror's mix below - with the sky
          // drawn into the capture the mirror supplies the WHOLE reflection, and a dim that rode only the
          // probe would have left the grazing sea a hard mirror again)
          float wMeanF = mix(1.0, clamp(wFm / max(wF5, 1.0e-4), 0.0, 1.0), smoothstep(0.55, 0.15, wC));
          // THE PLANAR MIRROR (G460.11, the user: "we can see tree reflections everywhere, while ours does not mirror
          // anything at all"): the decor - terrain, trees, the craft - captured from the eye mirrored about the water
          // plane (the sky left out: the probe carries the sky and its clouds, at the probe's own cadence), read where
          // this point projects in that capture, the lookup pushed by the wave slope, blurred by the roughness (the
          // capture's mips), and only where the capture has something (its alpha) - the probe's sky elsewhere
          if (uWMirror4.x > 0.001) {
            // THE PROJECTION IS FROM THE STILL SURFACE (G460.11.6, the user: "now for the seams"): the near patch is
            // a 3.75 m grid LIFTED by the swell, so vWP is faceted - and a capture projected through a faceted
            // position creases along every facet edge (straight world-axis lines across the near water, measured at
            // constant world x). The mirror's plane IS the still surface: the lookup comes from vWP0 (undisplaced)
            // and the wave's effect on the reflection is the slope's perturbation below, which is continuous
            // AND THE WAVE'S SLOPE MOVES THE POINT, NOT THE UV (G460.11.9, the user: "fix the perturbation
            // frame too"). The old push was muv += wNw.xz * k: a WORLD vector added to a CAPTURE uv whose x
            // axis is the NEGATIVE of the world's (lookAt with the reflected up re-orthonormalises to a
            // right-handed basis - measured, debug view 13), so a slope moved the reflection the wrong way
            // horizontally, by an amount that ignored the perspective, and in a frame nobody could name.
            // The honest form needs no frame at all. What the capture holds at the projection of a point Q on
            // the plane is the radiance arriving along the FLAT reflection of the eye-ray through Q - so to
            // read the radiance the TILTED facet sends to the eye, take its reflected ray R = reflect(V, n)
            // and follow it from the MIRRORED EYE back to the plane: Q = E' + R (h / R.y), h the eye's height
            // over the water. Q is vWP0 exactly when the surface is flat (proved in GATE WATER), the walk is
            // in metres on the water and so carries the perspective for free, and its direction is the
            // reflection's own. It is CAPPED at uWMirror4.y of the view distance: a facet at grazing has
            // R.y near zero and h / R.y near infinity, and an uncapped walk sends the lookup past the horizon
            vec3 mEye = cameraPosition;
            vec3 wVd = normalize(vWP0 - mEye); float wPxA = 0.5 * (length(dFdx(wVd)) + length(dFdy(wVd)));   // STAR-DIRECT: the screen pixel's footprint (rad), the sky's own
            vec3 mR = reflect(normalize(vWP0 - mEye), wNw);
            float mH = mEye.y - uWMirror4.w, mL = max(distance(vWP0, mEye), 1.0e-3);
            float mT = mH / max(mR.y, min(mH / mL, 0.02));   // the floor never bites the FLAT ray (whose R.y is mH / mL): flat water must give back the point, at any grazing
            float mLim = uWMirror4.y * mL;
            vec3 mD = vec3(mEye.x + mR.x * mT, vWP0.y, mEye.z + mR.z * mT) - vWP0;
            mD *= min(1.0, mLim / max(length(mD), 1.0e-4));
            vec4 mp = uWMirrorVP * vec4(vWP0 + mD, 1.0);
            if (mp.w > 0.0) {
              vec2 muv = mp.xy / mp.w * 0.5 + 0.5;
              if (muv.x > 0.0 && muv.x < 1.0 && muv.y > 0.0 && muv.y < 1.0) {
                vec4 mr = textureLod(uWMirror, muv, material.roughness * uWMirror4.z);
                // NIGHT-SHINE, THE SLOPES THE PIXEL CANNOT SHOW (the user 4 Nov: "they would really need to dance with the water"): under a pixel the ripples are a spread of slopes, and each slope
                // sees the capture higher or lower by twice its tilt, so a far light fills a long streak (Cox-Munk; Bruneton 2010's filtered ellipse). Seven reads along the capture's vertical from the already rippled point, a Gaussian in slope,
                // scaled by the unresolved variance: none where the ripples are drawn, whole in the far water, a per-pixel dither so the steps read as glitter and not as ghosts. Deep night only (frame()): 0 by day
                if (uWStretch > 0.0) { float sS = uWStretch * 6.0 * sqrt(max(wSig, 0.0)); if (sS > 1.0e-4) { float nS = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); mr = vec4(0.0); float wT = 0.0, lS = max(material.roughness * uWMirror4.z * uWStrL.y, uWStrL.x); for (int iS = -3; iS <= 3; iS++) { float qS = (float(iS) + nS - 0.5) / 3.0, gS = exp(-2.0 * qS * qS); mr += textureLod(uWMirror, muv + vec2(0.0, qS * sS), lS) * gS; wT += gS; } mr /= wT; } }
                float edge = smoothstep(0.0, 0.06, muv.x) * smoothstep(1.0, 0.94, muv.x) * smoothstep(0.0, 0.06, muv.y) * smoothstep(1.0, 0.94, muv.y);
                // THE CAPTURE IS PREMULTIPLIED (G460.11.2, the user: "there are strange reflections"): the foliage is
                // drawn with alphaToCoverage, so on the multisampled capture a half-covered canopy pixel RESOLVES to
                // alpha 0.5 and a colour weighted by it - blended as-is, half the probe's bright sky leaked through
                // every tree (pale blocky patches in the reflected forest, and blocky because 2 samples quantise the
                // coverage to 0 / 0.5 / 1). The colour is un-premultiplied (the mips filter it consistently) and the
                // canopy is made OPAQUE from a sixth of a sample up - a true gap between the trees (alpha 0) still
                // shows the sky, a thin twig no longer paints the sky over the wood
                vec3 mcol = mr.rgb / max(mr.a, 0.02);
                // STAR-DIRECT (the user 15 Nov: the reflected stars "still much too big"; 10 Nov: "I would rather blur something which is already
                // smaller from the start", "the more distorted, the better"): the capture is 40 % of the screen, so a star in it could never be under
                // ~5 px. The water now draws the stars itself along its OWN rippled reflected ray (mR) at the screen's resolution, the dome's function:
                // the sky's stars at the sky's size, moved by the drawn ripples, optionally jittered by the slopes the pixel cannot draw (uWStar.z).
                // Only where the capture is SKY (its pass writes alpha 2) - a tree or a ridge in the reflection hides them. x on, y the light
                // (uStars x the mirror's starsK x uScale x dK), w the moon's wash; uWStar2: x 1 / uScale (the day hide), y the flux cap
                if (uWStar.x > 0.5 && mR.y > -0.02) {
                  float skyF = smoothstep(1.2, 1.8, mr.a);
                  if (skyF > 0.0) {
                    float jS = uWStretch * 6.0 * sqrt(max(wSig, 0.0)) * uWStar.z;
                    float nJ = fract(52.9829189 * fract(dot(gl_FragCoord.xy + 17.0, vec2(0.06711056, 0.00583715))));
                    vec3 sR = normalize(mR + vec3(0.0, (nJ - 0.5) * 2.0 * jS, 0.0));
                    vec4 sf = starField(sR, wPxA, uWStar.w, 1.0, uWStar2.y);
                    float lumS = dot(mcol, vec3(0.2126, 0.7152, 0.0722)) * uWStar2.x;
                    mcol += sf.rgb * uWStar.y * skyF * (1.0 - smoothstep(0.0, 3e-6, lumS));
                  }
                }
                if (uWStretch > 0.0) mcol = min(mcol, vec3(uWMirMax));   // NIGHT-SHINE: a hot point in the capture must not become a white bar when it is stretched
                float mmask = smoothstep(0.06, 0.35, mr.a);
                wCapO = mmask * clamp(2.0 - mr.a, 0.0, 1.0);   // (SUN-MIRROR: what stands on the reflected ray - the scene is alpha 1, the capture's sky 2, nothing drawn 0)
                // ONE PLANE, ONE BODY (G2830): the capture is the reflection about ITS plane - a lake 38 m over the sea read
                // through the sea's capture shows the ground at the lake, the sea under a lake's plane is clipped out of
                // it. A body off the plane keeps the probe; the plane SLIDES between bodies (mirrorPlane), so this is a dissolve
                float mPlane = 1.0 - smoothstep(1.0, 3.0, abs(vWP0.y - uWMirror4.w));
                wCapK = edge * mPlane * uWMirror4.x;
                iblRadiance = mix(iblRadiance, mcol, mmask * edge * mPlane * uWMirror4.x);   // (G522: x is the altitude fade's weight, so the hand-over to the probe is a dissolve and not a pop)
              }
            }
          }
          // NIGHT-BRIGHT, THE SEA'S SHEEN (stylised; the user 4 Nov: "the water is completely black"): at a low eye the surface mirrors the ridge,
          // so at night it was as black as the ridge. Wave slopes do turn a grazing ray up to the higher, brighter sky - this says so at one
          // uniform's cost, in the reflection, so the Fresnel, the hull's mirror and the lamps' reflections stay over it. 0 by day
          // NIGHT-SUN (the user 22 Nov, on the aurora night's stills: "a little too blue ... when we have non-reflective water ... it starts looking like this big
          // blue carpet ... make it darker"): the sheen x uWNight2.x past the near water (uWNight2.y .. z metres from the eye) - near, the mirror's reflections carry the
          // surface; far, the sheen was all of it, one flat blue to the horizon. WATER.nightSea.k / col the level and the hue, farK / far the far water's share
          iblRadiance += uWNight.rgb * (uWNight.a + (1.0 - uWNight.a) * smoothstep(0.01, 0.09, length(wNw.xz))) * mix(1.0, uWNight2.x, smoothstep(uWNight2.y, uWNight2.z, distance(vWP0, cameraPosition)));   // a share flat, the rest on the ripples' slopes: a flat lift reads milky
          // NIGHT-SHINE, THE LAMPS' OWN STREAKS (the user 5 Nov: "there's nothing going down from the lights, and you have other things going down from nowhere"; Cox-Munk's glitter path, Podee 2021's elliptical Gaussian): each
          // listed lamp, in slope space: the half vector against this pixel's rippled normal, so it DANCES where the ripples are drawn, and the variance the pixel cannot draw (wSig) stretches it far out. The grazing geometry
          // makes the long narrow streak by itself, straight under its lamp. x: lamps, y: variance floor, z: share of wSig, w: the deep-night ramp (frame()); fed from the premises lamps (render_premises). Over the sheen, under the hull's mirror
          if (uWLampK.x > 0.5 && uWLampK.w > 0.0) {
            vec3 lV = normalize(cameraPosition - vWP0);
            vec2 lN = wNw.xz / max(wNw.y, 0.2);
            float lS2 = uWLampK.y + uWLampK.z * max(wSig, 0.0);
            for (int iL = 0; iL < 12; iL++) {
              if (float(iL) >= uWLampK.x) break;
              vec3 lH = normalize(normalize(uWLampP[iL].xyz - vWP0) + lV);
              vec2 lD = lH.xz / max(lH.y, 0.02) - lN;
              iblRadiance += uWLampC[iL].rgb * uWLampK.w * exp(-dot(lD, lD) / lS2);
            }
          }
          #ifdef W_HULL
          // THE AIRCRAFT'S OWN REFLECTION (G2831, prototype b): the hull-only capture, read like the mirror - the slope walks the
          // point from the mirrored eye (G460.11.9), one plane one body, blurred and faded by the roughness; alpha 0 around the hull
          if (uWHull4.x > 0.001) {
            vec3 hEye = cameraPosition;
            vec3 hR = reflect(normalize(vWP0 - hEye), wNw);
            float hH = hEye.y - uWHull4.w, hL = max(distance(vWP0, hEye), 1.0e-3);
            float hT = hH / max(hR.y, min(hH / hL, 0.02));
            vec3 hD = vec3(hEye.x + hR.x * hT, vWP0.y, hEye.z + hR.z * hT) - vWP0;
            hD *= min(1.0, uWHull4.y * hL / max(length(hD), 1.0e-4));
            vec4 hp = uWHullVP * vec4(vWP0 + hD, 1.0);
            if (hp.w > 0.0) {
              vec2 huv = hp.xy / hp.w * 0.5 + 0.5;
              if (huv.x > 0.0 && huv.x < 1.0 && huv.y > 0.0 && huv.y < 1.0) {
                vec4 hr = textureLod(uWHull, huv, material.roughness * uWHull4.z);
                // SOFT STRENGTH (the user 26 Dec, shown before / after on the water: 'Go with left on the water' - the prototype's look): the aeroplane's reflection
                // weighted x (1 - roughness)^2, as the prototype; and it is the ONLY source of the aeroplane's reflection while the hull is in the build (mirrorCull:
                // the aeroplane is never in the mirror's capture then), so its strength cannot step at 30 m, dry to wet or the eye turning (Astra 26 Dec) - it fades
                // with the hull's own weight from nearAgl to farAgl, a speck by then. The rest of the mirror's scene is unchanged
                float hk = smoothstep(0.06, 0.35, hr.a) * (1.0 - smoothstep(1.0, 3.0, abs(vWP0.y - uWHull4.w))) * (1.0 - material.roughness) * (1.0 - material.roughness) * uWHull4.x;
                iblRadiance = mix(iblRadiance, hr.rgb / max(hr.a, 0.02), hk);
                wCapO = max(wCapO, smoothstep(0.06, 0.35, hr.a) * (1.0 - smoothstep(1.0, 3.0, abs(vWP0.y - uWHull4.w))) * uWHull4.x);   // (SUN-MIRROR: the aeroplane, out of the mirror under PLANE EVERY FRAME, blocks the sun from the hull's capture)
              }
            }
          }
          #endif
          // LOOK-GLINT r3 (t52 17:10: a sun behind the ridge kept a sharp column under it - the probe carries the sun's disc and corona,
          // and a reflection reads it whatever stands between): the reflection's radiance OVER the sky's (uWGlint.z = GLINT.cap x the probe's mean over the upper
          // hemisphere, roughness 1) is scaled by the sun's visibility from the path (uWGlint.x). Day only (w), none under ?glint=0; a seen sun
          // (x 1) keeps every bit, a cloud or a lit shore under the cap is untouched
          if (uWGlint.w > 0.0 && uWGlint.x < 0.999) {
            float wCap = uWGlint.z * max(dot(getIBLRadiance( geometryViewDir, wUpV * faceDirection, 1.0 ), vec3(0.2126, 0.7152, 0.0722)), 1.0e-4);
            float wLr = dot(iblRadiance, vec3(0.2126, 0.7152, 0.0722));
            if (wLr > wCap) iblRadiance *= mix(1.0, (wCap + (wLr - wCap) * uWGlint.x) / wLr, uWGlint.w);
          }
          iblRadiance *= wMeanF; }`)
      .replace('#include <normal_fragment_maps>', '')
      // NIGHT-SHINE: the direct lights' glint faded on the FAR water at deep night (uWDirN.x, frame()): there the analytic highlight of a small moon fell on ripples a pixel cannot draw, white dashes along a far shore (the hero, 5 Nov); the near glitter path stays
      .replace('#include <aomap_fragment>', 'if (uWSunMir > 0.5) reflectedLight.directSpecular -= mix(wSunShd, wSunSp * wCapO, clamp(wCapK, 0.0, 1.0));   // (SUN-MIRROR)\nreflectedLight.directSpecular *= 1.0 - uWDirN.x * smoothstep(uWDirN.y, uWDirN.z, distance(vWP0, cameraPosition));\n#include <aomap_fragment>')
      // G794 THE REFLECTION IS THE SURFACE'S, NOT THE COLUMN'S (W-LOOK, the user on the harbour from 40 m: "water feels
      // much too transparent ... I can't even clearly see where the water line lies"). The water is ALPHA-BLENDED with
      // the column's opacity as its alpha, so everything it drew - the body's colour AND the sky's / the mirror's
      // reflection - was scaled by that alpha: over a 2.6 m column (the coast field's 1:12 beach; the bed is 4-8 m down
      // there) a = 0.54, half the reflection gone, and toward the line (a -> 0) it went with the body, so nothing marked
      // where the water begins. Light does not work so: the surface reflects F of the sky whatever lies under it, and the
      // column dims only what comes up from the bed. The blend is kept (src x alpha + dst x (1 - alpha), fog and the
      // aerial perspective on the straight colour as before) and the colour PREMULTIPLIED by hand: alpha = the cover
      // (wAo: a + F (1 - a)), colour = (a x body + the specular) / cover - the body as it was, the reflection whole, the
      // bed behind through (1 - F)(1 - a). No pass, no texture: one division a fragment. uWLook.x 0 = the old blend.
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
        if (uWLook.x > 0.5) gl_FragColor = vec4((totalDiffuse * diffuseColor.a + (outgoingLight - totalDiffuse) * wSA) / max(wAo, 1.0e-3), wAo);`)
      // THE BODY COLOUR IS NOT A LAMBERT SURFACE (G460.5, the user: "it looks very matte blue"): three lights
      // material.diffuseColor by dot(N, L) on the WAVE normal, so every ridge was a painted stripe and the
      // waves read as a matte relief instead of a reflection. The colour of water is light scattered INSIDE
      // it - it depends on the sun over the flat sea, not on the local slope - so the material's diffuse is
      // zeroed (the GGX specular and the IBL keep the wave normal) and the column colour is added lit by the
      // UP normal: each directional light's colour (its shadow and the cloud's already in it) x saturate(up . L)
      // x Lambert, and the ambient + sky irradiance after the loop. The waves now live only in the reflection.
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        vec3 wDiff = material.diffuseContribution; material.diffuseColor = vec3(0.0); material.diffuseContribution = vec3(0.0);
        vec3 wUpN = wUpV * faceDirection;`)
      // LOOK-GLINT (GLINT above): wGR is 0 in the point and spot loops, the day's weight from the directional loop on
      // NIGHT-SUN (21 Nov; the user: "crazy red reflections in the sea of a sun which is not there"): the visibility (uWGlint.x) was the day's
      // alone - x mix(1, vis x gain, the day's weight): at night a moon behind the ridge, or under the horizon, kept its whole glitter path.
      // It is the KEY light's now (app.js glintVis: the sun's, the moon's when the moon is the key; the terrain along the path x the disc's
      // share over the water's horizon) and it holds at every hour; the day's weight keeps what is the day's look (the lobe, the gain)
      .replace('#include <lights_fragment_begin>', `
        float wGR = 0.0, wGV = 1.0, wGlR = wRough(0.003 + 0.00512 * uWWind.x);
        float wDirF = 0.0, wCapO = 0.0, wCapK = 0.0; vec3 wSunC0 = vec3(0.0), wSunSp = vec3(0.0), wSunShd = vec3(0.0);   // (SUN-MIRROR, below: the glint unshadowed, then dimmed by what the mirror sees)   // (NIGHT-SUN: wGV the key light's visibility from the path, at every hour - 1 in the point and spot loops)
` + (typeof THREE !== 'undefined' && THREE.ShaderChunk && THREE.ShaderChunk.lights_fragment_begin || '')
        .replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); wGR = uWGlint.w; wGV = uWGlint.x; wDirF = 1.0; wSunC0 = directLight.color;')
        .replace(/RE_Direct\( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight \);/g,
          '{ float wR0 = material.roughness; vec3 wDS0 = reflectedLight.directSpecular; vec3 wCS = directLight.color; float wS = 1.0; bool wSM = wDirF > 0.5 && uWSunMir > 0.5; if (wSM) { wS = dot(wCS, vec3(1.0)) / max(dot(wSunC0, vec3(1.0)), 1.0e-6); directLight.color = wSunC0; } material.roughness = mix(wR0, max(wR0, wGlR), wGR); RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight ); vec3 wDd = (reflectedLight.directSpecular - wDS0) * (wGV * mix(1.0, uWGlint.y, wGR)); reflectedLight.directSpecular = wDS0 + wDd; if (wSM) { wSunSp += wDd; wSunShd += wDd * (1.0 - wS); directLight.color = wCS; } material.roughness = wR0; wDirF = 0.0; } reflectedLight.directDiffuse += directLight.color * saturate(dot(wUpN, directLight.direction)) * BRDF_Lambert(wDiff);'))
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.indirectDiffuse += (irradiance + iblIrradiance) * BRDF_Lambert(wDiff);`)
      // the debug views are the LAST word: a plain value, no light, no tone map, no AP (the rig reads them back)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
        if (uWDbg == 1) gl_FragColor = vec4(wNw * 0.5 + 0.5, 1.0);
        else if (uWDbg == 2) gl_FragColor = vec4(vec3(roughnessFactor), 1.0);
        else if (uWDbg == 14) gl_FragColor = vec4(wIblP / (1.0 + wIblP), 1.0);   // (G2839) the probe's lookup, Reinhard
        // (G2839, why skyK is inert) BANDS, not levels - they survive the tone map and the post: 15 the lookup's roughness and 17 the
        // material's (r > 0.1 / 0.2 / 0.3 in r / g / b); 16 the uniforms as the shader sees them (skyK > 0.5, the mirror's weight > 0.5, skyGain > 1.5)
        else if (uWDbg == 15) gl_FragColor = vec4(step(0.1, wIblR), step(0.2, wIblR), step(0.3, wIblR), 1.0);
        else if (uWDbg == 16) gl_FragColor = vec4(step(0.5, uWSky.x), step(0.5, uWMirror4.x), step(1.5, uWSky.y), 1.0);
        else if (uWDbg == 17) gl_FragColor = vec4(step(0.1, wIblR0), step(0.2, wIblR0), step(0.3, wIblR0), 1.0);
        else if (uWDbg == 3) gl_FragColor = vec4(vec3(wSig * 8.0), 1.0);
        else if (uWDbg == 4) gl_FragColor = vec4(vec3(wD / 20.0), 1.0);
        else if (uWDbg == 5) gl_FragColor = vec4(vec3(wFoam), 1.0);
        else if (uWDbg == 6) gl_FragColor = vec4(vec3(diffuseColor.a), 1.0);
        else if (uWDbg == 7) gl_FragColor = vec4(float(wB == 0), float(wB == 1), float(wB >= 2), 1.0);
        else if (uWDbg == 8) gl_FragColor = vec4(vec3(wGerstnerH(vWP.x, vWP.z) * 0.5 + 0.5), 1.0);
        else if (uWDbg == 9) { vec2 q = (vWP.xz - uWInterBox.xy) * uWInterBox.z; gl_FragColor = vec4(q, wIn.z, 1.0); }
        else if (uWDbg == 10) gl_FragColor = vec4(0.5 + 3.0 * wIn.x, 0.5 + 3.0 * wIn.y, wIn.z, 1.0);   // the field's slope (G460.10: the wake's V read straight off the sheet)
        else if (uWDbg == 13) { vec4 mp = uWMirrorVP * vec4(vWP, 1.0); vec2 muv = mp.xy / max(mp.w, 1.0e-4) * 0.5 + 0.5; vec2 suv = gl_FragCoord.xy / uWRes; vec2 d = muv - suv; gl_FragColor = vec4(0.5 + 20.0 * d.x, 0.5 + 20.0 * d.y, 0.5, 1.0); }   // (G460.11.4) the projected uv against the pixel's own: grey = they agree
        else if (uWDbg == 12) { vec2 muv = gl_FragCoord.xy / uWRes; vec4 mr = texture2D(uWMirror, muv); gl_FragColor = vec4(mr.rgb / max(mr.a, 0.02) * step(0.06, mr.a), 1.0); }   // (G460.11.4) the capture at the PIXEL'S OWN screen place: for a point on the water plane the projection must agree with it
        else if (uWDbg == 11) { vec4 mp = uWMirrorVP * vec4(vWP, 1.0); vec2 muv = mp.xy / max(mp.w, 1.0e-4) * 0.5 + 0.5; vec4 mr = texture2D(uWMirror, muv); gl_FragColor = vec4(mr.rgb * mr.a + vec3(0.0, 0.0, 0.3) * (1.0 - mr.a), 1.0); }   // the mirror's capture where it lands (G460.11.1: alpha 0 = blue)`);
  }

  // ---- THE PRESETS: one row per body ------------------------------------------------------------
  // abs: absorption per metre (linear rgb), opa: the column's opacity rate per metre; sct: the colour the
  // column shows at depth (linear); wave: the felt band's scale; detail: the tile's; foam: the fold at
  // which a crest breaks; depth: the column when there is no field (the analytic world, the editor)
  // THE COLOUR OF A WATER IS ITS CONSTITUENTS' (G460.11, the user: "you may need different colors for lakes and
  // sea - how to do that properly and principled?"): the bio-optical model of ocean colour (Morel & Prieur 1977,
  // Gordon 1988) - the upwelling reflectance R(lambda) = 0.33 b_b / (a + b_b), absorption a = pure water + CDOM
  // (the yellow substance: tannins, humics - the exponential a_g(440) e^(-0.014 (lambda - 440))) + chlorophyll,
  // backscatter b_b = pure water + particles (sediment); the diffuse attenuation Kd ~ a + b_b. Three bands
  // (620 / 550 / 450 nm for R / G / B). Pure water absorbs red 20 x more than blue (the blue of clear water);
  // CDOM absorbs blue (the brown of a muskeg lake); chlorophyll absorbs blue and red (the green of a bloom);
  // sediment scatters every band (the milk of a glacial river). The ARTIST'S numbers are three per body -
  // CDOM a_g(440) m^-1, chlorophyll mg/m^3, sediment g/m^3 - and the colour follows: a body is never a
  // painted colour. Jerlov's coastal type 3 for this sound (a_g 0.08, chl 1.5, a little sediment); a muskeg
  // lake at a_g 3 (the tannin of the bog: near-black, the reflection IS its colour, as on the photo); a
  // glacial river silted. The old presets painted the sea 10 % blue / 7 % green at depth - a lagoon; real
  // cold coastal water upwells 1-2 %, green over blue, and its blue is the SKY'S reflection.
  // G797 (W-LOOK 2, the user: "I still think it's a lot too transparent. IRL I think you'd have a max of 2 metres
  // depth visibility, if even"; and the turquoise "was too much like the Caribbean"). The sound is a Southeast Alaskan
  // inlet: the muskeg's humic runoff (a_g(440) 1.2), a plankton bloom's chlorophyll (6 mg/m^3), silt (3.5 g/m^3) ->
  // c(550) 1.09 /m, the column's two-way rate 2.17: the bed's image at 9 % under 1 m and 0.8 % under 2 m - gone, as the
  // user sees it (a WHITE disk would still read to ~6 m: the Secchi depth is the contrast limit of a target far brighter
  // than a bed). The ATTENUATION is mostly absorption, so the body still upwells under 2 %, green over blue (1.05 /
  // 1.38 / 0.42 %: G460.11's rule, GATE WATER) - a dark olive-green; silt alone (4 g/m^3) would have read milky at 3 %.
  // (G796 had 0.08 / 1.5 / 1 g/m^3: c 0.30, the bed at 27 % under 2 m.)
  const WATER_TYPES = {
    sea:      { cdom: 1.2,  chl: 6.0, sed: 3.5 },
    lake:     { cdom: 3.0,  chl: 2.0, sed: 0.3 },
    river:    { cdom: 1.2,  chl: 1.0, sed: 2.5 },
    premises: { cdom: 1.2,  chl: 6.0, sed: 3.5 },
  };
  function bodyOptics(w) {
    const AW = [0.28, 0.064, 0.0145];                   // pure water absorption, m^-1 (620 / 550 / 450 nm; Pope & Fry)
    const BBW = [0.0007, 0.0011, 0.0025];               // pure water backscatter (b_bw ~ lambda^-4.3)
    const CG = [Math.exp(-0.014 * (620 - 440)), Math.exp(-0.014 * (550 - 440)), Math.exp(-0.014 * (450 - 440))];   // CDOM's slope
    const APH = [0.012, 0.004, 0.035];                  // chlorophyll-specific absorption per mg/m^3 (the blue and red peaks)
    const BBP = 0.004;                                  // particle backscatter per g/m^3 of sediment, flat
    const sct = [], abs = [], beam = [];
    for (let c = 0; c < 3; c++) {
      const a = AW[c] + w.cdom * CG[c] + w.chl * APH[c], bb = BBW[c] + w.sed * BBP;
      sct.push(0.33 * bb / (a + bb)); abs.push(a + bb);
      // G796 THE BED'S IMAGE FADES WITH THE BEAM, not with the diffuse attenuation: every scattering removes a ray
      // from the image whichever way it goes, so the rate is c = a + b, b the TOTAL scattering - b_bw / 0.5 for the
      // water's own (Rayleigh-like, half back), b_bp / 0.019 for particles (Petzold's coastal backscatter ratio). The
      // old rate, 2.5 (a + b_b), counted only the backscattered part and floored at 0.3: the sound's bed showed through
      // 4-8 m of water half undimmed (the user: "water feels much too transparent")
      beam.push(a + BBW[c] / 0.5 + w.sed * BBP / 0.019);
    }
    // the column's opacity rate: the bed's light crosses the column twice (down and back up), 2c at normal incidence
    // (the shader adds the slant, G794)
    return { sct, abs, opa: Math.max(0.3, Math.min(3, 2 * beam[1])) };
  }
  const PRESETS = {};
  for (const k of ['sea', 'lake', 'river', 'premises']) PRESETS[k] = Object.assign(bodyOptics(WATER_TYPES[k]), { wave: 0, detail: 0.7, foam: 2.0, depth: 6 });
  Object.assign(PRESETS.sea, { wave: 1.0, detail: 1.0, foam: 0.62, depth: 14 });
  // a muskeg lake (Jolene's): the column from its field 1.2 m per metre of field to 8 m - the bed shows only along the very edge
  Object.assign(PRESETS.lake, { wave: 0.0, detail: 0.55, foam: 2.0, depth: 4 });
  Object.assign(PRESETS.river, { wave: 0.0, detail: 0.35, foam: 2.0, depth: 1.5 });
  Object.assign(PRESETS.premises, { wave: 0.0, detail: 0.7, foam: 2.0, depth: 6 });
  const BODIES = ['sea', 'lake', 'river', 'premises'];

  // ---- THE DIALS ------------------------------------------------------------------------------
  const S = {
    on: true, displace: true, detail: true, sigma: true, foam: true, dbg: 0,
    tier: 'full',                      // simple | full (gfx_settings); S.on is the dev kill switch (an A/B, not a tier)
    detailL: [3.2, 0.75],              // the two tile lengths (m)
    detailK: 1.0,                      // the detail band's strength
    driftK: 0.41,                      // the tiles' speed, x the phase speed of their own length (the user, 19 Dec: "the ripples are too fast"; was 1 - 0.41 = the speed of the waves drawn in the tile)
    shoreFade: 3.0,                    // m of field the sea fades over
    lakeK: 1.2, lakeCap: 8.0,          // a lake's depth per metre of its field, and its cap
    reflKeep: 1, slant: 1,             // G794: the reflection kept whole over a thin column; the column's slanted path (0, 0 = G460's)
    lap: 0,                            // G798: the shore's lap foam (1 = G460.5's band)
    wet: 0,                            // G799: the bed under the water darkened to x0.55 (the wet grain), drawn as cover by the water - OFF (the user, 2026-10-01: "drop the wet seabed entirely, I can't see a difference"; WATER.set({wet:1}) restores it)
    foldQ: 0.55,                       // the virtual Gerstner Q of the fold
  };

  // ---- the uniforms (one set; every material instance shares them by reference) -----------------
  let U = null, mat = null, T3 = null;
  const IN = { sdf: null, grid: null, wind: [0, 0], inter: null, box: [0, 0, 0], calm: null };   // the inputs, kept so a call before make() is not lost
  const T = { t: 0, set: false, seen: 0, free: 0 };   // the clock: t, whether setTime spoke this frame
  let seaKey = '', trains = [];                       // the trains as last packed
  function makeU(THREE) {
    const v4 = (x, y, z, w) => new THREE.Vector4(x || 0, y || 0, z || 0, w || 0);
    const arr = n => { const a = []; for (let i = 0; i < n; i++) a.push(v4()); return a; };
    U = {
      uWTrA: { value: arr(NTR) }, uWTrD: { value: arr(NTR) }, uWTrN: { value: 0 },
      uWWave: { value: v4(1, 12, 0, 0.5) }, uWWind: { value: v4(0, Math.log(TWO_PI / 20), Math.log(TWO_PI / 0.005), 1) },
      uWDetailK: { value: v4(S.detailL[0], S.detailL[1], S.detailK, 1) }, uWDrift: { value: v4() }, uWDir: { value: v4(1, 0, 0, 0) },
      uWAbs: { value: arr(4) }, uWSct: { value: arr(4) }, uWBody: { value: arr(4) },
      uWMisc: { value: v4(S.shoreFade, S.lakeK, S.lakeCap, 1) }, uWFoam: { value: v4(1, 0, 0, 0) },
      uWSdf: { value: null }, uWGrid: { value: v4(0, 0, 1, 1) }, uWSdfOn: { value: 0 },
      uWCalm: { value: null }, uWCalmG: { value: v4(0, 0, 1, 1) }, uWCalmOn: { value: 0 }, uWRipple: { value: 1 },   // BAY-MIRROR
      uWDetail: { value: null }, uWInter: { value: null }, uWInterBox: { value: v4() },
      uWMirror: { value: null }, uWMirrorVP: { value: new THREE.Matrix4() }, uWMirror4: { value: v4() }, uWRes: { value: new THREE.Vector2(1920, 1080) },
      uWHull: { value: null }, uWHullVP: { value: new THREE.Matrix4() }, uWHull4: { value: v4() },   // G2831 (prototype b)
      uWDisc: { value: new THREE.Vector4(0, 1, 0, 0) },   // NIGHT-SUN (frame()): xyz the key moon's direction, w the weight of "the disc out of the probe's reflection" (the deep night's ramp; 0 by day)
      uWGlint: { value: new THREE.Vector4(1, 1, 0, 0) },   // LOOK-GLINT (frame()): x the key light's visibility from the glint (NIGHT-SUN: at every hour), y gain, z the hidden sun's cap (r3), w the day's weight
      uWStretch: { value: 0 }, uWSunMir: { value: SUNMIR }, uWStar: { value: new THREE.Vector4(0, 0, 0, 0) }, uWStar2: { value: new THREE.Vector4(1, 25, 0, 0) }, uWStrL: { value: new THREE.Vector2(1, 1) }, uWMirMax: { value: 1e9 }, uWDirN: { value: new THREE.Vector4(0, 150, 600, 0) },   // NIGHT-SHINE (frame())
      uWLampP: { value: Array.from({ length: 12 }, () => new THREE.Vector4()) }, uWLampC: { value: Array.from({ length: 12 }, () => new THREE.Vector4()) }, uWLampK: { value: v4(0) },   // NIGHT-SHINE: lamps()
      uWNight: { value: v4(0) }, uWNight2: { value: new THREE.Vector4(1, 150, 1500, 0) },   // (NIGHT-SUN: uWNight2 the far water's share of the sheen, from / to metres)   // NIGHT-BRIGHT: the sheen's radiance (frame())
      uWSky: { value: v4(1) },   // G2839 x: the probe lookup's lobe scale under the mirror's weight (MIR.skyK; 1 = the GGX lobe of the roughness)
      uWNear: { value: v4() }, uWDbg: { value: 0 }, uWLook: { value: v4(S.reflKeep, S.slant, S.lap, S.wet) },
      uWSubA: { value: arr(SUB_N) }, uWSubB: { value: arr(SUB_N) }, uWSubN: { value: 0 },   // SWIMMERS: setSubmerged()
      uWSlick: { value: arr(SLICK_N) }, uWSlickN: { value: 0 },   // SWIMMERS: setSlicks()
      uWDryM: { value: new THREE.Matrix4() }, uWDryS: { value: arr(16) }, uWDryB: { value: arr(4) }, uWDryR: { value: arr(8) }, uWDryG: { value: v4(0) },   // WS-181: setHullMask()
    };
    subPack(); slickPack(); dryPack();
    applyPresets();
  }
  function applyPresets() {
    if (!U) return;
    BODIES.forEach((k, i) => { const p = PRESETS[k];
      U.uWAbs.value[i].set(p.abs[0], p.abs[1], p.abs[2], p.opa);
      U.uWSct.value[i].set(p.sct[0], p.sct[1], p.sct[2], 0);
      U.uWBody.value[i].set(p.wave, p.detail, p.foam, p.depth); });
  }

  // ---- THE TILE: a periodic sum of cosines, slopes exact, baked once ----------------------------
  // N x N texels over one tile length; integer wave numbers make it tile by construction; the spectrum
  // is an equilibrium k^-3 in height (k^-2 in slope) over wavelengths L/2 .. L/24 with a cos^2 spread
  // about +x (the wind); the crest channel is the height's own -Laplacian; the alpha a value noise.
  // Deterministic (its own LCG), ~2 ms at 256. `w` is the slope range the RG encode spans.
  // PERF-WORLDBUILD (23 Nov 2026): THE BAKE IN STEPS. 96 waves on 256^2 texels is ~190 ms in one task of the world build's
  // 'water' step (the dial above was a 64^2 tile's) - a frozen garage frame when the world is built behind it. bakeTileSteps
  // is the same arithmetic in the same order as a generator: it yields at a row's end when `due()` says so - the host's
  // budget (window.FLYDIY_WORLD_BUDGET.left() <= 0); with no host budget it never yields. bakeTile drains it: the same bytes
  // (GATE WATER 4).
  const hostDue = () => { const Bd = typeof window !== 'undefined' ? window.FLYDIY_WORLD_BUDGET : null; return !!(Bd && typeof Bd.left === 'function' && Bd.left() <= 0); };
  function bakeTile(N, seed) { const g = bakeTileSteps(N, seed, () => false); for (;;) { const r = g.next(); if (r.done) return r.value; } }
  function* bakeTileSteps(N, seed, due) {
    N = N || 256; due = due || hostDue;
    let s = (seed || 12345) >>> 0;
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    // a PEAKED spectrum (a Pierson-Moskowitz shape in k: k^-3 above the peak at kp cycles, a k^-4
    // roll-off under it - a single dominant long wave read as stripes), a wide cos^2 spread over
    // +-75 deg about +x, 96 waves; integer (ix, iz) keeps the tile periodic
    const waves = [], kp = 6;
    for (let m = 0; m < 96; m++) {
      const kk = 3 + rnd() * 25;                                    // |k| in tile cycles: 3..28
      const th = (rnd() - 0.5) * 2.6;                               // about +x, +-75 deg
      const ix = Math.round(kk * Math.cos(th)), iz = Math.round(kk * Math.sin(th));
      const k = Math.hypot(ix, iz);
      if (k < 2.5) continue;
      const amp = Math.pow(k, -3) * Math.exp(-1.25 * Math.pow(kp / k, 4)) * Math.pow(Math.cos(th), 2) * (0.7 + 0.6 * rnd());
      waves.push({ kx: ix * TWO_PI, kz: iz * TWO_PI, a: amp, ph: rnd() * TWO_PI, k2: k * k * TWO_PI * TWO_PI });
    }
    const h = new Float32Array(N * N), sx = new Float32Array(N * N), sz = new Float32Array(N * N), lap = new Float32Array(N * N);
    let hmax = 0;
    for (let j = 0, p = 0; j < N; j++) { if (j && due()) yield 'water: the tile'; for (let i = 0; i < N; i++, p++) {
      const u = i / N, v = j / N; let H = 0, X = 0, Z = 0, L = 0;
      for (const w of waves) { const ph = w.kx * u + w.kz * v + w.ph; const c = Math.cos(ph), sn = Math.sin(ph);
        H += w.a * c; X -= w.a * w.kx * sn; Z -= w.a * w.kz * sn; L -= w.a * w.k2 * c; }
      h[p] = H; sx[p] = X; sz[p] = Z; lap[p] = L; if (Math.abs(H) > hmax) hmax = Math.abs(H);
    } }
    if (due()) yield 'water: the tile';
    // THE CRESTS SHARPEN, THE TROUGHS FLATTEN (G460.11): a Stokes second-order profile h' = h + c h^2 / hmax
    // (c 0.4) - a sum of cosines is a gaussian sea, symmetric, and read as a soft plastic sheen up close;
    // the real chop is cusped. The slopes follow: s' = s (1 + 2 c h / hmax); the Laplacian (the crest mask)
    // keeps its own sign
    { const c = 0.4 / (hmax || 1); for (let p = 0; p < N * N; p++) { const k = 1 + 2 * c * h[p]; sx[p] *= k; sz[p] *= k; h[p] += c * h[p] * h[p]; } }
    // normalise: the tile's height RMS at its own length is set so the slope RMS is ~0.09 per unit
    // strength (a 5 m/s chop over a 3 m tile) - the strength dial and the wind scale it from there
    let srms = 0; for (let p = 0; p < N * N; p++) srms += sx[p] * sx[p] + sz[p] * sz[p];
    srms = Math.sqrt(srms / (N * N)); const g = 0.09 / (srms || 1);
    const W = 0.5;                                                   // the encode's slope range
    let lmin = 1e9, lmax = -1e9; for (let p = 0; p < N * N; p++) { const l = -lap[p] * g; if (l < lmin) lmin = l; if (l > lmax) lmax = l; }
    const data = new Uint8Array(N * N * 4);
    const noise = (i, j) => { const q = ((i * 73856093) ^ (j * 19349663)) >>> 0; return ((q * 2654435761) >>> 0) / 4294967296; };
    for (let j = 0, p = 0; j < N; j++) for (let i = 0; i < N; i++, p++) {
      const cx = Math.max(-W, Math.min(W, sx[p] * g)) / W * 0.5 + 0.5, cz = Math.max(-W, Math.min(W, sz[p] * g)) / W * 0.5 + 0.5;
      const cr = (-lap[p] * g - lmin) / (lmax - lmin || 1);
      const crest = Math.max(0, Math.min(1, (cr - 0.62) / 0.38));
      const n0 = noise(i >> 3, j >> 3), n1 = noise((i >> 3) + 1, j >> 3), n2 = noise(i >> 3, (j >> 3) + 1), n3 = noise((i >> 3) + 1, (j >> 3) + 1);
      const fx = (i & 7) / 8, fz = (j & 7) / 8;
      const nz = (n0 * (1 - fx) + n1 * fx) * (1 - fz) + (n2 * (1 - fx) + n3 * fx) * fz;
      data[p * 4] = Math.round(cx * 255); data[p * 4 + 1] = Math.round(cz * 255); data[p * 4 + 2] = Math.round(crest * 255); data[p * 4 + 3] = Math.round(nz * 255);
    }
    return { data, N, w: W, srms: 0.09, hmax: hmax * g };
  }
  let tile = null;
  function makeTile(THREE) { return tile || tileOf(THREE, bakeTile(256, 12345)); }
  // (PERF-WORLDBUILD: the tile made in steps ahead of the material - the world build's 'water' step under a host's budget)
  function* makeTileSteps(THREE, due) { if (tile || !THREE.DataTexture) return tile; const b = yield* bakeTileSteps(256, 12345, due); return tile || tileOf(THREE, b); }
  function tileOf(THREE, b) {
    const t = new THREE.DataTexture(b.data, b.N, b.N, THREE.RGBAFormat, THREE.UnsignedByteType);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true; t.flipY = false; t.anisotropy = 8; t.needsUpdate = true;
    tile = t; tile.userData.bake = { N: b.N, w: b.w };
    return t;
  }

  // THE SLOT'S TEST TEXTURE (the dev panel's, the bench's): a Kelvin V (19.47 deg) of 1.2 m ripples
  // astern of the box's centre, the foam fading astern - the shape H7 will write live. RG = slope
  // over [-2, 2], B = foam; `size` metres square, the aeroplane flying +x.
  function paintTestV(THREE, N, size) {
    N = N || 128; size = size || 80;
    const cell = size / N, H = new Float32Array(N * N), FM = new Float32Array(N * N), d = new Uint8Array(N * N * 4);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = (i / N - 0.5) * size, z = (j / N - 0.5) * size;
      for (const sgn of [-1, 1]) { const v2 = z + sgn * Math.tan(19.47 * Math.PI / 180) * x; if (x < 0 && x > -36 && Math.abs(v2) < 4.0) { const r = Math.exp(-v2 * v2 / 4.0); H[j * N + i] += 0.12 * r * Math.sin(x * 5.2 + v2 * 2.0); FM[j * N + i] = Math.max(FM[j * N + i], 0.9 * r * (1 + x / 36)); } }
    }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const q = j * N + i, p = q * 4;
      const sx = (H[j * N + Math.min(N - 1, i + 1)] - H[j * N + Math.max(0, i - 1)]) / (2 * cell), sz = (H[Math.min(N - 1, j + 1) * N + i] - H[Math.max(0, j - 1) * N + i]) / (2 * cell);
      d[p] = Math.round(Math.max(0, Math.min(1, 0.5 + sx / 4)) * 255); d[p + 1] = Math.round(Math.max(0, Math.min(1, 0.5 + sz / 4)) * 255); d[p + 2] = Math.round(FM[q] * 255); d[p + 3] = 255;
    }
    const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
    t.magFilter = t.minFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = false; t.flipY = false; t.needsUpdate = true;
    return t;
  }


  // ---- THE INTERACTION FIELD (H7, G460.8; dispersive + two levels G460.10): the wakes, the ripples, the splashes
  // A world-locked heightfield over FIELD_M = 192 m following the aeroplane (aft of the CG under way: a
  // quarter of the box ahead, three quarters of trail), in TWO LEVELS over the same box - a fine sheet of
  // 384^2 (0.5 m a texel: a splash's rings, the chines' short waves) and a coarse one of 96^2 (2 m: the
  // wake's long transverse and diverging waves) - stepped every frame by a DISPERSIVE deep-water step
  // (the user: "the wake of highest quality"): h_tt = -g sqrt(-lap) h, iWave's form (Tessendorf 2004),
  // the vertical derivative as a 13 x 13 convolution. Every wavelength travels at its own speed
  // (omega^2 = g k), so a moving press leaves KELVIN'S V of 19.47 deg with its transverse waves (2 pi
  // V^2 / g: 23 m at 6 m/s) and a ring spreads into a train; a single-speed sheet (the first cut, c =
  // 1.6 m/s) left a stripe of half-angle asin(c / V). THE KERNEL is not iWave's Bessel integral (its
  // truncation to 13 texels leaked a DC term that the usual zero-sum fix turned into a NEGATIVE response
  // at the short waves - exponential growth of the checkerboard): it is designed in the spectrum -
  // R(k) = k exp(-(k / 1.6)^2) inverse-transformed on a 96^2 lattice, Hann-windowed to the support,
  // its DC leak subtracted as a wide gaussian (not a delta), scaled so the response IS |k| at k = 0.5 a
  // texel; the response is then ~|k| over lambda 6..16 texels, half of it at 31, never negative, and
  // a little viscosity (nu lap h) holds the Nyquist modes. A finite kernel can never give |k| to waves
  // much longer than its support (a zero-sum kernel is a Laplacian there) - which is why there are two
  // levels: each takes the band its texel puts inside the kernel's window (3-8 m, 11-32 m), the coarse
  // one stamped with a broader, shallower press (the hull's whole displacement, not its chine).
  // An absorbing rim over the last 4 % of the box (an edge would ring), STAMPS folded into the step (up
  // to FIELD_MAXS a frame: a gaussian press toward a hull's draft, a ring for a splash, foam along a
  // chine), and a DERIVE pass that sums both levels' slopes into the slot's texture (RG the slope over
  // [-2, 2], B the foam - the fine level's own channel, decaying with a 2 s e-fold). The box moves
  // snapped to the fine texel and each step reads its previous state through the move's offset, so the
  // water stands still in the world while the box slides. The physics does not feel the field (a ripple
  // is not a wave the floats ride); the shader adds its slope to the normal and its foam to the mask
  // through the slot G460 opened (setInteraction); the near patch is NOT displaced by it. Cost: the fine
  // step's 169 taps over 384^2 (~25 M) + the coarse (1.5 M) + the derive, ~0.4 ms; the fine level's
  // highest mode has omega dt = 0.07 at 60 Hz (dt clamped at 1/30).
  const FIELD_M = 192, FIELD_MAXS = 16, KERN_P = 6;
  const LEVELS = [{ N: 384 }, { N: 96 }];
  const FIELD_N = LEVELS[0].N;
  // (the damping is PER SECOND - tau, foamTau - not per frame: a per-frame constant killed every wave in half a
  // second on the bench's unlimited 970 fps and let them live three times longer under the rig's 20)
  const F = { on: false, g: 9.81, tau: 8, foamTau: 2, rim: 0.04, nu: 0.04, aft: 0.25, ox: 0, oz: 0, ax: 0, az: 0, ready: false, stamps: [], t: 0,
    L: [], out: null, scene: null, cam: null, quad: null, stepMat: null, deriveMat: null, ready2: false, kern: null, gain: 1,
    coarse: { pressR: 3.5, pressA: 1.2, ringR: 2.5, ringA: 0.4 } };   // the coarse press: the hull's whole displacement (r x 3.5 = the float's length, deeper than the chine's)
  const FIELD_VERT = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
  const FIELD_STEP = `precision highp float; varying vec2 vUv;
    uniform sampler2D uPrev; uniform vec2 uShift;     // the box's move since the last step, in uv (the previous state read shifted)
    uniform vec4 uK;                                   // x: g dt^2 / dx x the kernel's gain, y: damp, z: foam decay, w: the rim (uv)
    uniform float uKern[${(KERN_P + 1) * (KERN_P + 1)}];   // the vertical-derivative kernel's 7 x 7 quadrant (radial: |i| * 7 + |j|)
    uniform float uNu;                                 // the viscosity on the Laplacian (the Nyquist modes' brake)
    uniform vec4 uStampA[${FIELD_MAXS}];               // x, z (uv), r (uv), amp (m)
    uniform vec4 uStampB[${FIELD_MAXS}];               // x: kind (0 press, 1 ring, 2 foam), y: foam, z: 0, w: 0
    uniform int uNStamp;
    uniform float uTexel;
    vec4 prev(vec2 uv) { vec2 q = uv + uShift; if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) return vec4(0.0); return texture2D(uPrev, q); }
    void main() {
      vec4 c = prev(vUv);
      float h = c.r, hp = c.g, foam = c.b;
      // the vertical derivative sqrt(-lap) h: the 13 x 13 convolution (a plane wave e^(ikx) comes back as |k| h)
      float vd = 0.0, lap = -4.0 * h;
      for (int i = -${KERN_P}; i <= ${KERN_P}; i++) for (int j = -${KERN_P}; j <= ${KERN_P}; j++) {
        int ai = i < 0 ? -i : i, aj = j < 0 ? -j : j;
        float hh = prev(vUv + vec2(float(i), float(j)) * uTexel).r;
        vd += uKern[ai * ${KERN_P + 1} + aj] * hh;
        if (ai + aj == 1) lap += hh;
      }
      float hn = (2.0 * h - hp) * uK.y - uK.x * vd + uNu * lap;
      // the absorbing rim: the amplitude eased to nothing over the last uK.w of uv on every side
      float e = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
      float rim = smoothstep(0.0, uK.w, e);
      hn *= mix(0.9, 1.0, rim);
      float fn = foam * uK.z, ds = 0.0;
      for (int i = 0; i < ${FIELD_MAXS}; i++) {
        if (i >= uNStamp) break;
        vec4 a = uStampA[i]; vec4 b = uStampB[i];
        vec2 d = vUv - a.xy; float r2 = dot(d, d) / max(a.z * a.z, 1.0e-8);
        if (r2 > 4.0) continue;
        float g = exp(-r2 * 1.5);
        if (b.x < 0.5) ds += (a.w - hn) * g * 0.5;                                  // a press: the surface pushed toward the hull's draft
        else if (b.x < 1.5) ds += a.w * (1.0 - 2.0 * r2) * g;                       // a ring: a crater with a rim (a splash's first instant)
        fn = max(fn, b.y * g);
      }
      // a stamp DISPLACES the surface - the new height AND the previous move together (no velocity in the
      // stamp itself), and the displacement radiates from there; a stamp on the height alone read as a
      // velocity to the leapfrog and the crater deepened instead of rebounding
      gl_FragColor = vec4(hn + ds, h + ds, clamp(fn, 0.0, 1.0), 1.0);
    }`;
  const FIELD_DERIVE = `precision highp float; varying vec2 vUv;
    uniform sampler2D uState; uniform float uTexel; uniform float uDx;      // the fine level: its texel in uv, in metres
    uniform sampler2D uState1; uniform float uTexel1; uniform float uDx1;   // the coarse level
    void main() {
      float hx = texture2D(uState, vUv + vec2(uTexel, 0.0)).r - texture2D(uState, vUv - vec2(uTexel, 0.0)).r;
      float hz = texture2D(uState, vUv + vec2(0.0, uTexel)).r - texture2D(uState, vUv - vec2(0.0, uTexel)).r;
      float hx1 = texture2D(uState1, vUv + vec2(uTexel1, 0.0)).r - texture2D(uState1, vUv - vec2(uTexel1, 0.0)).r;
      float hz1 = texture2D(uState1, vUv + vec2(0.0, uTexel1)).r - texture2D(uState1, vUv - vec2(0.0, uTexel1)).r;
      vec2 sl = vec2(hx, hz) / (2.0 * uDx) + vec2(hx1, hz1) / (2.0 * uDx1);   // the slope, m/m, both levels
      float foam = texture2D(uState, vUv).b;
      gl_FragColor = vec4(clamp(sl / 4.0 + 0.5, 0.0, 1.0), foam, 1.0);   // the slot's encode: (rg 2 - 1) 2
    }`;
  // fieldKernel(P): the vertical-derivative kernel designed in the spectrum (see the head note): R(k) =
  // k exp(-(k / kc)^2) inverse-transformed on a 96^2 lattice, Hann-windowed to radius P + 1, its DC
  // leak subtracted as a gaussian of 2.5 texels, then scaled (fieldKernelGain) so that a plane wave of
  // k = 0.5 rad per texel comes back as 0.5 x itself; returned as the (P + 1)^2 quadrant (radial)
  function fieldKernel(P, kc, sw) {
    kc = kc || 1.6; sw = sw || 2.5;
    const NG = 96, Q = P + 1, K = new Float32Array(Q * Q);
    for (let i = 0; i <= P; i++) for (let j = 0; j <= P; j++) {
      let v = 0;
      for (let m = -NG / 2; m < NG / 2; m++) for (let n = -NG / 2; n < NG / 2; n++) {
        const kx = 2 * Math.PI * m / NG, ky = 2 * Math.PI * n / NG, k = Math.hypot(kx, ky);
        v += k * Math.exp(-(k / kc) * (k / kc)) * Math.cos(kx * i + ky * j);
      }
      const r = Math.hypot(i, j), w = r <= P + 1 ? 0.5 * (1 + Math.cos(Math.PI * r / (P + 1))) : 0;
      K[i * Q + j] = v / (NG * NG) * w;
    }
    const sum = kernelSum(K, P);
    let gs = 0; for (let i = -P; i <= P; i++) for (let j = -P; j <= P; j++) gs += Math.exp(-(i * i + j * j) / (2 * sw * sw));
    for (let i = 0; i <= P; i++) for (let j = 0; j <= P; j++) K[i * Q + j] -= sum * Math.exp(-(i * i + j * j) / (2 * sw * sw)) / gs;
    return K;
  }
  function kernelSum(K, P) { let s = 0; for (let i = -P; i <= P; i++) for (let j = -P; j <= P; j++) s += K[Math.abs(i) * (P + 1) + Math.abs(j)]; return s; }
  // the kernel's response to a plane wave cos(k x) (k in rad per texel) - the dispersion the sheet actually has
  function kernelResponse(K, P, k) { let r = 0; for (let i = -P; i <= P; i++) for (let j = -P; j <= P; j++) r += K[Math.abs(i) * (P + 1) + Math.abs(j)] * Math.cos(k * i); return r; }
  function fieldKernelGain(K, P) { return 0.5 / kernelResponse(K, P, 0.5); }
  function fieldInit(THREE, renderer) {
    if (F.ready2) return true;
    if (!THREE.WebGLRenderTarget || !THREE.ShaderMaterial || !renderer) return false;
    const mk = (N, type) => { const rt = new THREE.WebGLRenderTarget(N, N, { type, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false });
      rt.texture.wrapS = rt.texture.wrapT = THREE.ClampToEdgeWrapping; return rt; };
    F.L = LEVELS.map(l => ({ N: l.N, dx: FIELD_M / l.N, rt: [mk(l.N, THREE.HalfFloatType), mk(l.N, THREE.HalfFloatType)], ping: 0 }));
    // (half float, not bytes: a byte slot's 0.5 is 127.5, rounded to 128 = a 0.45 deg tilt over the whole box - the glint
    // showed the box as a brighter rectangle with a seam at its edge from 120 m, G460.11)
    F.out = mk(FIELD_N, THREE.HalfFloatType);
    F.scene = new THREE.Scene(); F.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    F.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); F.quad.frustumCulled = false; F.scene.add(F.quad);
    F.kern = fieldKernel(KERN_P); F.gain = fieldKernelGain(F.kern, KERN_P);
    const v4 = () => new THREE.Vector4();
    F.stepMat = new THREE.ShaderMaterial({ userData: { progOwner: 'water / interaction field / step' }, vertexShader: FIELD_VERT, fragmentShader: FIELD_STEP, depthTest: false, depthWrite: false,
      uniforms: { uPrev: { value: null }, uShift: { value: new THREE.Vector2() }, uK: { value: v4() }, uKern: { value: F.kern }, uNu: { value: F.nu },
        uStampA: { value: Array.from({ length: FIELD_MAXS }, v4) }, uStampB: { value: Array.from({ length: FIELD_MAXS }, v4) }, uNStamp: { value: 0 }, uTexel: { value: 1 / FIELD_N } } });
    F.deriveMat = new THREE.ShaderMaterial({ userData: { progOwner: 'water / interaction field / derive' }, vertexShader: FIELD_VERT, fragmentShader: FIELD_DERIVE, depthTest: false, depthWrite: false,
      uniforms: { uState: { value: null }, uTexel: { value: 1 / F.L[0].N }, uDx: { value: F.L[0].dx }, uState1: { value: null }, uTexel1: { value: 1 / F.L[1].N }, uDx1: { value: F.L[1].dx } } });
    F.ready2 = true;
    return true;
  }
  // stamp(x, z, r, amp, foam, kind): a disturbance this frame - r in metres, amp in metres (a press: the
  // surface's target height; a ring: the crater's depth), foam 0..1, kind 'press' | 'ring' | 'foam'
  function stamp(x, z, r, amp, foam, kind) {
    if (F.stamps.length >= FIELD_MAXS) return false;
    F.stamps.push({ x, z, r, amp: amp || 0, foam: foam || 0, kind: kind === 'ring' ? 1 : kind === 'foam' ? 2 : 0 });
    return true;
  }
  // fieldStep(THREE, renderer, cx, cz, dt, vx, vz): the box to the CG (aft of it under way, snapped to the
  // fine texel), each level's previous state read through the move, the stamps folded in (the coarse level's
  // press broader and shallower), the slot's texture derived; called once a frame by app.js before the render
  function fieldStep(THREE, renderer, cx, cz, dt, vx, vz) {
    if (!F.on || !fieldInit(THREE, renderer)) { F.stamps.length = 0; return; }
    if (!(dt > 0)) { F.stamps.length = 0; return; }   // a paused sim is a frozen sheet (the slot keeps its last texture; a 1 ms floor stepped the rings out across a paused lake)
    const dx = F.L[0].dx;
    const sp = Math.hypot(vx || 0, vz || 0);
    if (sp > 0.5) { const k = Math.min(1, dt * 0.5); F.ax += (vx / sp - F.ax) * k; F.az += (vz / sp - F.az) * k; }
    const aft = F.aft * FIELD_M * Math.min(1, sp / 4);
    cx -= F.ax * aft; cz -= F.az * aft;
    const nx = Math.round((cx - FIELD_M / 2) / dx) * dx, nz = Math.round((cz - FIELD_M / 2) / dx) * dx;
    const shift = F.ready ? [(nx - F.ox) / FIELD_M, (nz - F.oz) / FIELD_M] : [0, 0];
    // the caller's target and clear state, read BEFORE the first-use clears (read after them, the first step
    // handed the app back the state target, and every frame after it drew the world into 256^2 - a frozen canvas)
    const prevT = renderer.getRenderTarget(), ac = renderer.autoClear;
    if (!F.ready) {   // a still sea: the state cleared to ZERO (renderer.clear() alone writes the sky's clear colour - the first field stood 0.67 m high everywhere)
      F.ready = true; F.ox = nx; F.oz = nz;
      const cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha();
      renderer.setClearColor(0x000000, 0);
      for (const L of F.L) { renderer.setRenderTarget(L.rt[0]); renderer.clear(true, false, false); renderer.setRenderTarget(L.rt[1]); renderer.clear(true, false, false); }
      renderer.setClearColor(cc, ca);
    }
    F.ox = nx; F.oz = nz;
    const U = F.stepMat.uniforms;
    // the vertical derivative's gain g dt^2 / dx x the kernel's; dt clamped at 1/30 (a long frame would over-step the kernel's highest mode)
    const dtc = Math.min(1 / 30, Math.max(dt, 1e-3));
    const n = Math.min(FIELD_MAXS, F.stamps.length);
    renderer.autoClear = false;
    for (let li = 0; li < F.L.length; li++) {
      const L = F.L[li], src = L.rt[L.ping], dst = L.rt[1 - L.ping], C = F.coarse;
      U.uPrev.value = src.texture; U.uShift.value.set(shift[0], shift[1]); U.uTexel.value = 1 / L.N;
      U.uK.value.set(F.g * dtc * dtc / L.dx * F.gain, Math.exp(-dtc / F.tau), Math.exp(-dtc / F.foamTau), F.rim);
      let m = 0;
      for (let i = 0; i < n; i++) { const st = F.stamps[i];
        if (li === 1 && st.kind === 2) continue;   // foam is the fine level's
        const rS = li === 1 ? (st.kind === 1 ? C.ringR : C.pressR) : 1, aS = li === 1 ? (st.kind === 1 ? C.ringA : C.pressA) : 1;
        U.uStampA.value[m].set((st.x - nx) / FIELD_M, (st.z - nz) / FIELD_M, Math.max(st.r * rS, L.dx) / FIELD_M, st.amp * aS);
        U.uStampB.value[m].set(st.kind, st.foam, 0, 0); m++; }
      U.uNStamp.value = m;
      F.quad.material = F.stepMat; renderer.setRenderTarget(dst); renderer.render(F.scene, F.cam);
      L.ping = 1 - L.ping;
    }
    F.stamps.length = 0;
    const D = F.deriveMat.uniforms;
    D.uState.value = F.L[0].rt[F.L[0].ping].texture; D.uState1.value = F.L[1].rt[F.L[1].ping].texture;
    F.quad.material = F.deriveMat; renderer.setRenderTarget(F.out); renderer.render(F.scene, F.cam);
    renderer.setRenderTarget(prevT); renderer.autoClear = ac;
    F.t += dt;
    setInteraction(F.out.texture, nx, nz, FIELD_M);
  }
  function fieldOn(on) { F.on = !!on; if (!F.on) { F.ready = false; setInteraction(null); } }
  // warmList(THREE, renderer) (G584's list; G2090): the field's two programs for the roll-out's compile step - a
  // landplane's first wet contact (WATER-LOOK) or a whale's ask would link them on that frame otherwise. The materials
  // only (fieldInit makes the targets' objects; nothing is allocated on the GPU until the field first steps)
  function warmList(THREE, renderer) { return fieldInit(THREE, renderer) ? [{ m: F.stepMat, to: 'rt' }, { m: F.deriveMat, to: 'rt' }] : []; }
  // fieldProbe(renderer, THREE, level): the state read back (a float buffer): max |h|, the centre row, the foam's mean
  function fieldProbe(renderer, THREE, level) {
    if (!F.ready2 || !renderer.readRenderTargetPixels) return null;
    const L = F.L[level || 0], N = L.N;
    // (a half-float target reads back as Uint16 halves - three refuses a Float32Array for it)
    const rt = L.rt[L.ping]; const raw = new Uint16Array(N * N * 4);
    try { renderer.readRenderTargetPixels(rt, 0, 0, N, N, raw); } catch (e) { return { err: String(e) }; }
    const h2f = h => { const sgn = (h >> 15) ? -1 : 1, ex = (h >> 10) & 31, m = h & 1023; if (ex === 0) return sgn * m * Math.pow(2, -24); if (ex === 31) return m ? NaN : sgn * Infinity; return sgn * (1 + m / 1024) * Math.pow(2, ex - 15); };
    const buf = new Float32Array(raw.length); for (let i = 0; i < raw.length; i++) buf[i] = h2f(raw[i]);
    let mx = 0, fm = 0, n = 0, nan = 0; const rows = [];
    for (let i = 0; i < N * N; i++) { const h = Math.abs(buf[i * 4]); if (h !== h) nan++; else if (h > mx) mx = h; fm += buf[i * 4 + 2]; n++; }
    const c = N >> 1, step = Math.max(1, N >> 5); for (let i = 0; i < N; i += step) rows.push(+buf[(c * N + i) * 4].toFixed(4));
    return { maxH: mx, nan, foamMean: fm / n, row: rows, box: [F.ox, F.oz, FIELD_M], N, dx: L.dx };
  }

  // ---- THE PLANAR MIRROR (G460.11): the decor's reflection, captured from the eye mirrored about the water
  // The IBL is the atmosphere's probe - the sky and its clouds, a flat ground cap: the water reflected NOTHING
  // of the world (the user, on a lake photo: "we can see tree reflections everywhere, while ours does not mirror
  // anything at all"). mirrorRender(THREE, renderer, scene, camera, waterY, opts) renders the scene with a camera
  // mirrored about y = waterY - THE SKY DOME DRAWN FIRST at the mirrored eye (G460.11.3: without it the capture's
  // clear sky was alpha 0 and the water took the PROBE's sky there - so the reflection switched source at every
  // cloud's edge, a hard line across the water, the user: "can't we have the tiles fade into each other? The hard
  // edge looks bad"; one dome draw makes the capture opaque and the reflection one source), the water meshes and
  // the spray hidden (opts.hide), the near plane made OBLIQUE so nothing under the water is captured - into a half-float target with mips, cleared to alpha 0:
  // the shader reads it where a point projects in that capture and keeps the probe's sky where the capture is
  // empty. The capture is AMORTISED: a 'periodic' mode (a rig's since G2830; the menu has off / live) re-captures when the eye has moved 4 m or
  // turned 3 deg or after `every` seconds (never under 0.25 s; a jump captures at once), 'live' every frame (the rigs that can afford it), 'off' never; only
  // when the eye is under `maxAgl` over the water - higher, the reflection is the sky. Cost: one scene render
  // at a quarter of the frame's pixels when it fires (measured in HANDOVER).
  // (measured under the rig: a capture is 13-22 ms of CPU submission - the world's draw calls + the clouds' march - and
  // 460 ms the first time (its targets and programs)).
  // THE CADENCE (G460.11.4): a capture is the reflection AS SEEN FROM ONE EYE, pasted on the water by projecting
  // through THAT eye's matrix - it stays right only while the eye is near where it was taken. 'periodic' is a
  // cadence for the WORLD's content (the clouds drift, a hull moves), never a licence to let the eye run: the
  // eye's own motion re-captures at 3 m / 3 deg, and a JUMP (over 15 m or 12 deg - a teleport, a camera cut)
  // captures at once whatever the gap. THE CLOCK IS REAL SECONDS: a fake 1/60-a-call clock ran at a fifth of the
  // wall clock under the rig, so a '3 s' refresh was 20 s and the water drew a capture taken 1500 m away - the
  // reflection stretched and smeared (the user: "reflections seem stretched, everything is twice as long")
  // WATER-STEADY (G2830, the user 10 Oct: "the water model switching from simple to reflective is really annoying ...
  // It changes the values of the scene fundamentally"): THREE MODES (the user's ruling 13 Oct, for train 54):
  //   'live' (the menu's ON): on wherever the eye is - no shore that drops it, no altitude that fades it, the plane slides;
  //   'auto' (the DEFAULT on gamer and ultra): master's behaviour - the plane is the water under the eye (else the CG), the
  //     mirror goes OFF over land and fades out from fadeFrom to maxAgl; captured every frame. The user: "if it ever gets
  //     good enough, it becomes default again" - ON is the redesign's to earn;
  //   'off': the probe's sky only. 'periodic' is kept for a rig (WATER.set({ mirror: 'periodic' })), never a menu's.
  //   the default is 'off' (the menu's; the GRAPHICS row hands its own on boot - an unknown value is 'off', never 'periodic')
  //   adoptAgl: the plane follows the water under the eye only while the eye is this low over it (a pond crossed at
  //     300 m does not take the plane from the sea); over land it STAYS (THE SHORE NEVER DROPS IT)
  //   slideS: a new plane is reached by a slide of this time constant, never a jump (a cut snaps: jumpM in one frame)
  //   seaY: the sea's drawn plane (render_world seaPlaneY), the plane before any water was under the eye
  //   res 0.4 (was 0.5; the user's pick 13 Oct, A0's option (b)): the capture at 0.4 of the frame each way x the guard band -
  //     ~36 % fewer pixels than 0.5; the pass was 4.2-5.9 ms GPU at 0.5 on gamer (frame_perf ABBA 13 Oct)
  //   res 0.8 + ringSamples 4 (the user, 19 Dec 2026, on a live page: "slower + sharper is the best"; were 0.4 and 0): the reflection of the
  //     trees changed abruptly at every few cm of the eye's move. maxPx caps the capture's pixels, so a very wide screen does not pay for
  //     it in full: at 5120x1440 an uncapped 0.8 cost about 12 ms more than 0.4 by the shore (57 against 45, RTX 3080, two passes)
  const MIR = { mode: 'off', every: 3.0, minGap: 0.25, moveM: 3, turnDeg: 3, jumpM: 15, jumpDeg: 12, fadeFrom: 500, maxAgl: 900, moveAgl: 0.05, guard: 1.25, res: 0.8, maxPx: 2e6, perturb: 0.15, lod: 5.0, far: 4000, w: 0, rt: null, cam: null, last: null, t: 0, lastT: -1e9, on: false, ms: 0,
    adoptAgl: 200, slideS: 0.35, seaY: 0, plane: null, planeT: null, eyePrev: null, skip: [], skipped: 0, captures: 0, calls: 0, capturing: false,
    // G2836 (?wrefl=ring): full to ringD0 m from land and ringH0 m over the water, gone by ringD1 / ringH1 (the fades OUTSIDE the
    // user's 1 km / 300 m - A0); the cost's dials: nth (a capture every nth frame), ringSkip (no grass / cover / route helpers in
    // the capture), scissor (only the rows under the water's horizon rasterised), ringSamples (no clouds in it: no MSAA needed)
    ringD0: 1000, ringD1: 1300, ringH0: 300, ringH1: 400, nth: 1, ringSkip: true, scissor: true, ringSamples: 4, ringW: 0, landD: Infinity, landAt: null, frameN: 0,
    // (round 2, 19 Oct: the capture is GEOMETRY-bound - 4.6-5.9 ms GPU at any resolution, ~11 M triangles): ringOffset narrows the mirror
    // camera's FRUSTUM to the rows under the water's horizon (setViewOffset: culling drops what no water pixel reads, not just the fill);
    // ringFar caps the capture's far plane
    ringOffset: false, ringFar: 4000, skyK: 1, skyGain: 0, ringSky: true,
    // (round 2, A0 19 Oct: 'a ring near the shore' - HOME must pay nothing) over land the ring fades by the eye's distance to WATER, gone by ringIn m inland
    ringIn: 150, waterD: 0,
    // (A0, 20 Dec; the user: '30 FPS comfortable at home') a LAKE's mirror is gone by lakeIn m from its shore, not 150: the Cub climbing out of HOME paid
    // the whole capture (770 draws, 14-26 ms) for a pond 126 m off that showed it at 7 %. Near and over a lake it is full, as it was. ?mirlakein=150 = before
    lakeIn: 105, lakeNear: 105, lakeInQ: false,   // (lakeInQ: ?mirlakein named it, the menu's row leaves it alone)
    // PERF-LEAD LAB (22 Nov, both OFF by default; the user: "look into an optimization method for that mirror ... one of the best
    // features of the game"). The journey's log: the capture ran 19 % of a normal flight, 62 % of that above 400 m (lakes and bays
    // keep it to 900 m), every frame, 8.8 ms of submission at the median and twice the frame's triangles.
    //   pace (?mirpace=1, or ?mirpace=<K in % of the height>): a LIVE capture is KEPT while the eye has moved less than paceK of its
    //     height over the water (0.5 %) and turned inside 0.8 of the guard band's margin, for paceMax frames at most (4). The water
    //     reads a capture through the capture's own view-projection (uWMirrorVP), so a kept one stays in place; the ripples are the
    //     water's shader's (perturb), at every frame. Low over the water one frame's move is over the limit: every frame, as today
    //   lean (?mirlean=1): a lake's / a bay's capture above leanAgl m leaves the cover ring and the grass out, as the sea ring's does
    pace: false, paceK: 0.005, paceMax: 4, paceN: 0, kept: 0, lean: false, leanAgl: 150, leaned: 0,
    // own (?mirown=1; PERF-LEAD, 10 Dec 2026; ON BY DEFAULT ON A REAL PAGE since 14 Dec - A0 on the WS-280 films: no visible lake lost its
    // reflection, the floatplane's identical, HOME's taxi 239 -> 0 captures; app.js sets it, ?mirdots=0 or ?mirown=0 turns it off; the node page keeps it off): a capture only for the water that can read it - THE WATER
    // THAT READS THE CAPTURE, below. ownS: the seconds its last capture outlives the water, and the seconds a new one takes to come in
    own: false, ownS: 0.25, ownK: 1, ownSkip: 0, ownOff: false,
    // THE WATER IN VIEW (A0 29 Dec: the mirror captured with the pond off screen): over a lake, a capture only while a lake that READS it (within
    // OWN_M of the plane) is in the camera's frustum; a lake NEWLY in frame captures at once (fresh in its first picture, no fade); in frame, it is
    // skipped only once an answered frame since its entry says that water drew no pixel (behind a hill, a hangar) - in doubt, a capture. The sea's
    // plane is today's. nearOut / nearHid / nearIn: the pictures skipped out of frame / hidden, the entries. ?mirnear=1 = on (a measuring build)
    near: false, nearOut: 0, nearHid: 0, nearIn: 0,
    // dots (?mirdots=1, with own; ON BY DEFAULT ON A REAL PAGE since 14 Dec, as own: ?mirdots=0 is the kill switch of both): no capture for a few dots of water - A FEW DOTS OF WATER, below.
    // dotsShare: the share of the canvas one grid point stands for; dotsS: the seconds its mean looks back over
    dots: false, dotsShare: 0.001, dotsS: 1, dotsSkip: 0,
    // MIR-CULL (A0, 20 Dec; the user: '30 FPS comfortable at home'): what a capture cannot show is not drawn in it - mirrorCull, below. ?mircull=0 = before.
    // smallPx: the least radius, in the capture's pixels; thinR: the radius (m) a guard rail or a cable is judged by; culled: the last capture's [seen, flat, outside, small]
    // MIRROR PARTS (A0, 20 Dec; the user: '30 FPS comfortable at home'): a capture is drawn over 2 to 5 frames (`parts` the most) - the
    // sky, the clouds and a share of the scene in the first, the rest after - into a picture of its own that is shown when it is whole (rtB: the one on
    // the water meanwhile). Nothing is left out of it; it is a few frames old. Only where that age cannot show: a capture is replaced 2 N frames after it was
    // begun, and over them the eye moves under splitK of its distance to the water (more, as the mirror's weight fades) - 4.5 m at 25 m, looked at
    // side by side, held against fresh: N is the most that allows, inside the capture's guard band; the first one, a cut, a fast turn
    // = whole at once, as before. Between the two, the read follows the eye (followK: what a pond shows stands beyond it). ?mirsplit=1 = on (off by default since 26 Dec, below)
    // MIRROR PARTS OFF BY DEFAULT (A0 26 Dec, the user's own rule: the mirror every frame at full resolution - parts broke it quietly since 20 Dec): with the
    // aeroplane out of the capture (PLANE EVERY FRAME) the whole mirror every frame cost LESS than the parts did (3080 HOME evening taxi ABBA: mirror
    // 15.6 / 15.9 ms against 17.9 / 18.1, captures shown 100 / 97 % of the frames against 91 / 77). ?mirsplit=1 = the parts, as above
    split: false, parts: 5, splitK: 0.18, followK: 0.6, part: null, rtB: null, calls0: 0, halves: 0, shown: null,
    // MIRROR EVERY N (WS-575, the user 23 Dec: 'did we try updating the mirror of the water less frequently than every frame?'): ?mirrorevery=N - a whole capture
    // every Nth frame where it would be taken every frame; the frames between show the last one, its read moved with the eye by everyK (mirrorFollow: 1 = the
    // aeroplane, which moves with the eye, stays exact; 0 = what stands still stays exact; ?mirfollow=k). A jump, a turn past the guard band or a new plane
    // captures at once. A split capture under way (MIRROR PARTS: parked or slow, one part a frame) WAITS on the frames between: Perf Lead's timing, 23 Dec,
    // found N = 2 / 3 never engaged parked on the water (the parts ran first, a part every frame). everyKept: the frames that showed the last one
    // N = 1 BY DEFAULT AGAIN (A0, 23 Dec 20:30): the user tried N3 in flight, "N3 is quite noticeable in flight" - the reused frames swim by the eye's move and
    // snap back on each capture. Every frame until the user has seen a reprojected N3; ?mirrorevery=3 = the user's N3 try (the parked fix stays)
    everyN: 1, everyC: 0, everyK: 1, everyKept: 0,
    // MIRROR FLAT LIST (WS-575, 24 Dec; Perf Lead's probe v2 on the floats over the sea: the capture's scene render 11-12 ms, ~5 of it three's walk of the
    // scene graph and its sort, ~2 more the cull's own walk, every frame - the user keeps the mirror every frame). The cull's walk (mirrorCull) already visits
    // every visible node: it now also lists the OUTERMOST things three would draw (a mesh, points, a line, a sprite on the mirror's layers; a light, an LOD, a group
    // with its own renderOrder: whole), and the capture's render walks that list in place of the scene's tree (mirrorRender: scene.children swapped for the
    // draw). The groups, the culled things and every hidden subtree are no longer walked twice; three draws the same objects with the same keys in the same
    // order (its sort ends on the objects' own ids). Only under MATRIX ONCE (the scene's matrix walk off). flatE: the list's length. ON BY DEFAULT (A0, 24 Dec: the node page's
    // same-frame proof drew the capture draw for draw identical both ways, 12 of 12 frames on two pages; the 1060's A/B took 0.9-1.45 ms off each rolling capture,
    // the cull's own cost unchanged): no look change. ?mirflat=0 = before
    flat: true, flatE: 0, flatN: 0,
    // THE KEPT LIST (cut (a), A0 28 Dec, the census at SEA: the cull read 2.4 ms of a 6.5 ms capture, ~1 100 meshes walked each capture, the premises 656 of
    // them): the scene's tree laid out ONCE in its walk order (each node, its depth, the end of its subtree, its name tests, the aeroplane's mark) and walked
    // as a list each capture - the same visit, the same entries, in the same order as flatWalk; what is hidden is still read live, its subtree skipped by
    // index. Built again when anything is added or taken away (Object3D add / remove, the scene's own count) and every keepEvery captures; past keepThrash
    // builds in 32 captures the walk comes back for 300. keepCheck: the walk run after the list, the culled set and the entries compared (keepBad).
    // ON BY DEFAULT (no look change: the same culled set and the same draws); ?mirkeep=0 = before
    reach: true, reachM: 300,   // WS-731 THE MIRROR'S LEVEL WITHIN REACH (render_world waterLevelFor, app.js; ?mirreach=0 = before)
    plainG: false, plainN: 0, plainSw: 0,   // THE MIRROR'S PLAIN GROUND (A0 27-28 Dec; render_world mirTwin; OFF until the user has seen the pictures, A0 28 Dec - ?mirplain=1 = on): a ground mesh wears its plain twin for the capture
    keep: true, keepEvery: 120, keepThrash: 8, keepB: 0, keepN: 0, keepOff: 0, keepCheck: false, keepBad: 0, keepLast: null,
    // MIRROR CUT (WS-575, A0 24 Dec: Perf Lead read the mirror at 15-22 ms of CPU a frame on the 3080, Cessna floats taxiing; the user rules the mirror refreshes
    // EVERY frame, so the capture's own draw list is the lever). ON BY DEFAULT - THE USER, 25 Dec 00:1x, after the stills: 'get rid of the plant's reflections for now,
    // behind an option in the UI, so we can change later, but priority to smoothness' (it replaces the rule of 20 Oct below). ?mircut=1 leaves out of the capture
    // the small things (MIR_CUT: animals, the life drums, buoys, poles, prop instances, contact blobs, runway lights), the cover ring and the grass (as the sea
    // ring's skip does), anything under cutPx of the capture's pixels (smallPx's test, raised), and the aeroplane's parts under cutCraftPx (they are never
    // frustum-culled, so no size test reached them). ?mircut=2: the same, the cover and the grass KEPT (= the menu's 'plants in lake reflections: on'); ?mircut=0 = before.
    // cutCover follows the menu row (gfx_settings mirPlants, WATER.set) unless the URL names ?mircut= (cutQ: a rig's word wins).
    // The far LODs and the big shapes stay: terrain patches and rings, far terrain, tree rungs and impostors, buildings, roads, rocks. culled[4]: the cut's count
    cut: true, cutCover: true, cutQ: false, cutPx: 6, cutCraftPx: 2,
    // ROCKS OUT OF A LAKE'S CAPTURE, HIGH (A0 30 Dec, the take-off read: at home's lift-off the lake comes into view, +330 draws, +10 M triangles, the
    // processor the limit): the rocks (render_world 'rocks:<id>' - their instanced / batched sets have big bounds, so the size test above never drops
    // them - and rock_ring.js's near ring) left out of a LAKE's capture once the eye is over rockAgl m above its water. OFF BY DEFAULT: on only if the
    // pictures are the same (A0). ?mirrocks=1 = on; rockN counts the meshes left out
    rockCut: false, rockAgl: 30, rockNow: false, rockN: 0,
    cull: true, matOnce: true, perLake: true, smallPx: 1.5, thinR: 0.5, culled: [0, 0, 0, 0, 0], cullMs: 0,
    overBox: false,   // (MIR-OVER: true = anywhere in a lake's bounding box counts as over the water, as before 16 Dec; ?mirover=0, or live for a paired window)
    starsK: 10, starPx: 0.75, craftHull: true,   // STAR-LOVE: the stars in the mirror's sky - x their level in the sky (10 x the dome's STAR_LVL 0.03 = 0.3 of the old field's light: the user's 'quite lower'), their discs' radius in capture pixels
    // FLAT PARTS OUT (tree 2, A0 29 Dec; the user 27 Dec: the reflected world simplified, plain ground first, buildings kept; the 3080 census 29 Dec at the home
    // pond, ABAB: capture 12.9/15.3 -> 10.1/10.1 ms, 581 -> 393 draws): the airfield's flat parts (render_premises' ground, lots, roads and traffic groups,
    // userData.mirFlatOut) hidden for the capture, and every road and pavement mesh, merged or not, counted FLAT (Game 29 Dec: road:<id> / pave:<id> slipped
    // past MIR_FLAT). The frame itself is untouched. ?mirprem=1 = on (OFF until A0 and the user have seen the lake). premN: the groups hidden, summed
    premFlat: false, premN: 0,
    // IMPOSTOR TREES (tree 2; the user 27 Dec: "impostor trees" in the reflected world; Perf's count 28 Dec, the DC-3 at home: the capture's 325 draws held
    // the tree library's 112 - 2.2 M triangles): the 3D trees (render_world's rungs and the fill's, userData.tree3d) out of the capture, and the trees' near
    // edge at 0 for it, so every tree's far picture (its impostor, which carries every tree of its chunk) stands in from the eye out. The frame's own trees
    // are untouched. ?mirimp=1 = on (OFF until A0 and the user have seen the pictures). impN: the 3D tree meshes left out
    impTrees: false, impN: 0 };
  // ?mirpace ON BY DEFAULT ON A REAL PAGE since 23 Nov 2026 (the user, 22:10: "turn on all switches leading to good results, we
  // can turn them off easily afterwards, when I'll have a look"): ?mirpace=0 turns it off. VISIBLE, not yet looked at by the
  // user: a reflection kept a little longer while the eye has barely moved. The node page (flydiy-node) keeps it off.
  // ?mirlean STAYS A SWITCH: it takes the grass and the cover out of a lake's reflection from high up, and the user's rule of
  // 20 Oct is that lakes keep the full mirror (GATE WATER) - on only with his word on that rule. (With ?farslots the three
  // took the journey from 55 to 72 % of seconds at 29+ frames, the card from 33 to 24 ms: the split between them not measured)
  // (the default itself is set by the page - app.js, FLYDIY_REAL_PAGE - on MIR.pace: no device test in this module, GATE GFX's rule)
  { const S = typeof location !== 'undefined' ? (location.search || '') : '';
    const qp = /[?&]mirpace=([0-9.]+)(?:&|$)/.exec(S);
    if (qp && +qp[1] > 0) { MIR.pace = true; if (+qp[1] !== 1) MIR.paceK = +qp[1] / 100; }
    MIR.cull = !/[?&]mircull=0(?:&|$)/.test(S); MIR.perLake = !/[?&]mirperlake=0(?:&|$)/.test(S);   // PER LAKE (mirrorCull)
    MIR.split = /[?&]mirsplit=1(?:&|$)/.test(S);   // MIRROR PARTS (off by default since 26 Dec, above; ?mirsplit=1 = on)
    MIR.matOnce = !/[?&]mirmat=0(?:&|$)/.test(S);   // MATRIX ONCE (WS-575, mirrorRender)
    MIR.craftWalk = /[?&]mirwalk=1(?:&|$)/.test(S);   // HULL-WALK (mirrorRender): the aeroplane's own walk only when the scene is not already held; ?mirwalk=1 = before
    MIR.premFlat = /[?&]mirprem=1(?:&|$)/.test(S);   // FLAT PARTS OUT (tree 2, off by default)
    MIR.impTrees = /[?&]mirimp=1(?:&|$)/.test(S);   // IMPOSTOR TREES (tree 2, off by default)
    MIR.flat = !/[?&]mirflat=0(?:&|$)/.test(S);   // MIRROR FLAT LIST (WS-575, mirrorCull + mirrorRender)
    MIR.plainG = /[?&]mirplain=1(?:&|$)/.test(S);
    MIR.rockCut = /[?&]mirrocks=1(?:&|$)/.test(S);   // ROCKS OUT OF A LAKE'S CAPTURE, HIGH (mirrorCull)
    MIR.reach = !/[?&]mirreach=0(?:&|$)/.test(S);   // WS-731   // THE MIRROR'S PLAIN GROUND (mirrorCull's visit, mirrorUncull)
    MIR.keep = !/[?&]mirkeep=0(?:&|$)/.test(S); MIR.keepCheck = /[?&]mirkeep=check(?:&|$)/.test(S);   // THE KEPT LIST (cut (a), mirrorCull)
    // PLANE EVERY FRAME (A0 26 Dec; the user: "the reflection in the water keeps feeling choppy at times", and the rule: the mirror every frame at full
    // resolution): MIRROR PARTS draws a capture over 2..5 frames, the aeroplane in it - a stale copy under the hull's fresh one (hullRender, every frame),
    // sliding and snapping under the chase eye. While the hull's capture is on at full weight, the aeroplane is OUT of the mirror's capture (mirrorCull)
    // and the hull's is drawn at the frame's resolution (HULL.res 1): its reflection is this frame's alone. 3080, HOME evening taxi, ABBA: mirror
    // 15.7 / 16.1 ms against 21.0 / 19.2 with it in the parts (its ~157 draws leave the big capture). ?mirhullcraft=0 = before (and HULL.res 0.5)
    if (/[?&]mirhullcraft=0(?:&|$)/.test(S)) MIR.craftHull = false;   // (HULL takes its old size from it, where HULL is made)
    { const c = (/[?&]mircut=([012])(?:&|$)/.exec(S) || [])[1]; MIR.cutQ = c != null; MIR.cut = c !== '0'; MIR.cutCover = c !== '2'; }   // MIRROR CUT (WS-575, mirrorCull + the skip, below): ON by default
    { const en = /[?&]mirrorevery=([0-9]+)(?:&|$)/.exec(S); if (en && +en[1] >= 1) MIR.everyN = Math.min(8, +en[1]);   // MIRROR EVERY N
      const ek = /[?&]mirfollow=([0-9.]+)(?:&|$)/.exec(S); if (ek) MIR.everyK = Math.max(0, Math.min(1, +ek[1])); }
    { const li = /[?&]mirlakein=([0-9.]+)(?:&|$)/.exec(S); if (li && +li[1] > 0) { MIR.lakeIn = Math.min(MIR.ringIn, +li[1]); MIR.lakeInQ = true; } }
    MIR.lean = /[?&]mirlean=1(?:&|$)/.test(S); MIR.dots = /[?&]mirdots=1(?:&|$)/.test(S); MIR.own = MIR.dots || /[?&]mirown=1(?:&|$)/.test(S);
    MIR.near = /[?&]mirnear=1(?:&|$)/.test(S); }   // THE WATER IN VIEW (a measuring build: off)
  let DOTS_PROG = null;   // (the grid's test is in the water's program only on a page that wants it: resolved at the first water material, after app.js's
  // real-page default - 14 Dec - set MIR.dots; null until then reads as off)
  // G2620 THE PRE-EXPOSURE: a capture holds the radiance of the P it was taken at - a switch re-captures at once
  if (typeof LIGHT_RIG !== 'undefined' && LIGHT_RIG.onPre) LIGHT_RIG.onPre(() => { MIR.last = null; MIR.part = null; });
  const mirrorTmp = {};
  // mirrorPlane(under, eye, dt): the plane the capture mirrors about (G2830). `under` is the drawn water's level under the
  // eye (else under the CG), null over land. The plane is ADOPTED from it only while the eye is low over that water,
  // KEPT over land and high up, and moved by a slide: the shader gates each body by its distance from the plane, so a
  // slide is a dissolve between two bodies' reflections and a jump would be the switch the user asked to be rid of.
  function mirrorPlane(under, eye, dt) {
    const hasUnder = under !== null && under !== undefined && Number.isFinite(under);
    if (hasUnder && eye.y - under > 0.1 && eye.y - under < MIR.adoptAgl) MIR.planeT = under;
    if (MIR.planeT === null) MIR.planeT = hasUnder && eye.y - under > 0.1 ? under : MIR.seaY;
    if (MIR.planeT > eye.y - 0.1 && eye.y - MIR.seaY > 0.1) MIR.planeT = MIR.seaY;   // an eye under a kept lake's level: the sea's plane
    const E = MIR.eyePrev, cut = !E || Math.hypot(eye.x - E[0], eye.y - E[1], eye.z - E[2]) > 100;   // a teleport, a camera cut, a new flight
    MIR.eyePrev = [eye.x, eye.y, eye.z];
    if (MIR.plane === null || cut || !(MIR.slideS > 0)) MIR.plane = MIR.planeT;
    else { MIR.plane += (MIR.planeT - MIR.plane) * (1 - Math.exp(-Math.max(0, dt) / MIR.slideS)); if (Math.abs(MIR.planeT - MIR.plane) < 0.01) MIR.plane = MIR.planeT; }
    return MIR.plane;
  }
  // THE WATER SEEN (G2830): the live capture is skipped while the main pass drew no water pixel. watch()'s hooks (round
  // every draw of a water mesh, already there for the GPU timer) put an ANY_SAMPLES_PASSED_CONSERVATIVE query round the
  // draw while the mirror is live; a frame's answer lands a frame or three later. A view with no water in it (the forest,
  // the stand with the sea behind a hangar) pays nothing; one where a sliver of water shows draws the last capture for
  // the frames its answer takes. A context with no queries (the node harness's recording GL) answers 'seen' - the
  // capture always runs there.
  // WS-395 (22 Dec): the 10.5 s freeze of the user's log (3kqf, 2591 s) and the rig's 15-19 s repro of it. The water's hooks asked a query on EVERY
  // water draw while the reflection was on, but only seenPoll (a capture's waterSeen) read and freed them - and no capture looks above the ceiling or
  // far from the sea. So a 12-26 min stretch without a capture piled up tens of thousands of queries, and the first capture after it walked and freed
  // them all: the GPU process busy ~15 s (renderer blocked on a full command buffer). Now a draw asks only while the answers are read (a poll in the
  // last second) and never past SEEN_CAP pending; the first capture after a gap answers "in doubt" as a fresh start does (seenDoubt: capture).
  const SEEN_CAP = 512, SEEN_FRESH_MS = 1000;
  const seen = { frame: 0, pending: [], issued: {}, any: {}, base: 0, lastAnswered: 0, lastTrue: -1, ok: null, mask: 0, pollT: -1e12, dropped: 0 };   // (frames up to `base` were never asked: no answer yet)
  function seenOk() {
    if (seen.ok === null) { const gl = timer.gl; seen.ok = !!(gl && typeof gl.createQuery === 'function' && typeof gl.beginQuery === 'function' && gl.ANY_SAMPLES_PASSED_CONSERVATIVE); }
    return seen.ok;
  }
  function seenPoll() {
    const gl = timer.gl, keep = []; seen.pollT = performance.now();
    for (const h of seen.pending) {
      if (gl.getQueryParameter(h.q, gl.QUERY_RESULT_AVAILABLE)) { if (gl.getQueryParameter(h.q, gl.QUERY_RESULT)) seen.any[h.f] |= h.k; gl.deleteQuery(h.q); seen.issued[h.f]--; }
      else keep.push(h);
    }
    seen.pending = keep;
    // a frame is answered when every query it issued has come back (a frame that drew no water issued none: answered, unseen)
    for (let f = seen.lastAnswered + 1; f < seen.frame; f++) {
      if (seen.issued[f] > 0) break;
      seen.lastAnswered = f; seen.mask = seen.any[f] | 0; if (seen.any[f]) seen.lastTrue = f;
      if (MIR.dots && f > seen.base) dotsStep(!!(seen.mask & 16));
      delete seen.issued[f]; delete seen.any[f];
    }
  }
  // waterSeen(): did the newest answered frame draw water (true while nothing has answered yet, or the context has no queries)
  function waterSeen() {
    if (!seenOk()) return true;
    seenPoll();
    seen.frame++;
    if (seenDoubt()) return true;   // no answer yet, or the answers stalled: capture
    return seen.lastTrue === seen.lastAnswered;
  }
  const seenDoubt = () => seen.lastAnswered <= seen.base || seen.frame - seen.lastAnswered > 8;
  // THE WATER THAT READS THE CAPTURE (?mirown=1; PERF-LEAD, 10 Dec 2026). A water pixel reads the capture only if its still surface is within
  // 3 m of the capture's plane (the shader's mPlane). THE WATER SEEN asks less: a pixel of ANY water - a far lake at another height, the
  // sea behind a lake - and the whole scene was drawn again for water that could not show it; and while the plane slides from one body
  // to the next (28 m at HOME's pond) the captures on the way are read by nobody. So the queries say WHICH water they saw:
  // 1 the sea, 2 the lakes within reach of the plane's target, 4 the other lakes, 8 anything else (the rivers: always counted), and a
  // capture is taken only for a body that was seen AND is within reach of the plane as it stands.
  // IN DOUBT, A CAPTURE: no answer yet, answers stalled, the target changed, the eye jumped (a camera cut): as before.
  // NO FLASH: past ownS without one the last capture is let go (it would show the place it was taken at), and the next comes in over
  // ownS from the probe's sky - the pixels that have just come into view dissolve, they never jump. After a cut it is there at once
  const OWN = { mesh: null, quads: null, idx: null, T: null, key: null, yT: [], yR: [], prev: null, back: -1e9 }, OWN_M = 3.05;
  // setLakeMesh(mesh, quads): every lake in one mesh, quads[i] (y its level) the i-th 6 indices - render_world, once
  function setLakeMesh(mesh, quads) { OWN.mesh = mesh; OWN.quads = quads; OWN.T = null; OWN.idx = mesh && mesh.geometry.index ? mesh.geometry.index.array.slice() : null; if (OWN.idx && OWN.idx.length !== quads.length * 6) OWN.mesh = null; }
  // the lakes within reach of the target first in the index, a group each: three draws a group at a time and gives the hook the group
  function ownGroups(T) {
    if (OWN.T === T || !OWN.mesh) return;
    const g = OWN.mesh.geometry, a = g.index.array, t = [], r = [], same = OWN.T; OWN.quads.forEach((q, i) => { (Math.abs(q.y - T) < OWN_M ? t : r).push(i); }); OWN.T = T;
    const key = t.join(); if (same !== null && key === OWN.key) return; OWN.key = key;   // (the target moved, the same lakes within its reach)
    OWN.yT = t.map(i => OWN.quads[i].y); OWN.yR = r.map(i => OWN.quads[i].y);
    let o = 0; for (const i of t.concat(r)) { for (let k = 0; k < 6; k++) a[o++] = OWN.idx[i * 6 + k]; }
    g.index.needsUpdate = true; g.clearGroups(); if (t.length) g.addGroup(0, t.length * 6, 0); if (r.length) g.addGroup(t.length * 6, r.length * 6, 1);
    const m = Array.isArray(OWN.mesh.material) ? OWN.mesh.material[0] : OWN.mesh.material; OWN.mesh.material = [m, m];
    seen.base = seen.frame;   // the answers on their way are the old groups'
  }
  function ownBit(kind, group) { return kind === 'sea' ? 1 : kind === 'lakes' ? (OWN.T === null || !group ? 6 : group.materialIndex === 0 ? 2 : 4) : 8; }
  // ownNeed(mask, waterY): does the water of these answers hold a body within reach of the plane
  function ownNeed(mask, waterY) {
    const near = y => Math.abs(y - waterY) < OWN_M;
    return !!(mask & 8) || (!!(mask & 1) && near(MIR.seaY)) || (!!(mask & 2) && (OWN.T === null || OWN.yT.some(near))) || (!!(mask & 4) && (OWN.T === null || OWN.yR.some(near)));
  }
  // A FEW DOTS OF WATER (?mirdots=1; PERF-LEAD, 10 Dec 2026). HOME's lift-off, an RTX 3080: 12 ms a frame for 17 to 244 pixels of water
  // between the trunks, of 5.3 million. A query only says yes or no, so the water is drawn once more with no colour, and only on a GRID
  // of single pixels: one in M (M = dotsShare of the canvas, so every screen is judged alike), only where the water can read the capture.
  // The grid is SLANTED (x + K y = s modulo M, K / M the golden ratio) and moved every frame: a square one puts its points in few rows, and
  // a lake right across the picture but 4 pixels high was missed 18 frames of 19 (GATE MIRROWN). The share of frames with a hit tells how much there is.
  // ON, quick: 3 hits in a row (a patch as large as the grid's cell hits every frame), or a mean over 0.6. OFF, slow: a mean under 0.08
  // over dotsS, which leaves a wide gap between the two. Both are a dissolve over ownS, captured to its end. After a cut: captured, and
  // the first 8 answers may say dots. OVER THE WATER (the eye or the aeroplane over it: afloat, taxiing along a shore, flying over it) the
  // switch does nothing, and for 2.5 s after. NO WATER IN THE LAST ANSWER: the grid is not drawn, so a view without any pays nothing
  const DOTS = { over: false, on: true, r: 1, run: 0, n: 0, hits: 0, k: 1, t: 0, v: null, size: null, w: 0, h: 0, g: null };
  function dotsReset() { DOTS.on = true; DOTS.r = 1; DOTS.run = DOTS.n = DOTS.hits = 0; DOTS.k = 1; }
  function dotsStep(hit, dt) {
    const D = DOTS, a = 1 - Math.exp(-(dt === undefined ? D.dt || 1 / 30 : dt) / MIR.dotsS); D.r += ((hit ? 1 : 0) - D.r) * a; D.run = hit ? D.run + 1 : 0; D.n++; if (hit) D.hits++;
    if (D.on) { if (D.r < 0.08 || (D.n === 8 && D.hits <= 1)) { D.on = false; D.r = Math.min(D.r, 0.08); } }
    else if (D.run >= 3 || D.r > 0.6) { D.on = true; D.r = 1; }
  }
  // dotsGridOf(w, h): [M, K] for a canvas, K the nearest to M / 1.618 that shares no factor with M
  const gcd = (a, b) => b ? gcd(b, a % b) : a, dotsGridOf = (w, h) => { const M = Math.max(64, Math.round(w * h * MIR.dotsShare)); let K = Math.round(M * 0.6180339887); while (gcd(M, K) !== 1) K++; return [M, K]; };
  // dotsGrid(...): the second draw, straight on the context: the program, the vertex arrays and the depth test are the draw's that has just ended
  function dotsGrid(renderer, geometry, material, group) {
    const gl = timer.gl, P = renderer.properties && renderer.properties.get(material).currentProgram, ix = geometry.index; if (!P || !ix || MIR.plane === null) return null;
    const D = DOTS, s = D.size || (D.size = new T3.Vector2()), v = D.v || (D.v = new T3.Vector4()), rt = renderer.getRenderTarget(); if (rt) s.set(rt.width, rt.height); else renderer.getDrawingBufferSize(s);
    if (D.w !== s.x || D.h !== s.y) { D.w = s.x; D.h = s.y; D.g = dotsGridOf(s.x, s.y); }
    const un = P.getUniforms(); v.set(Math.floor(D.g[0] * (((seen.frame % 4096) * 0.7548776662) % 1)), D.g[1], D.g[0], MIR.plane);
    const dr = geometry.drawRange, a0 = Math.max(dr.start, group ? group.start : 0), a1 = Math.min(ix.count, dr.start + dr.count, group ? group.start + group.count : Infinity); if (!(a1 > a0)) return null;
    const q = gl.createQuery(), A = ix.array, col = renderer.state.buffers.color;
    un.setValue(gl, 'uWDots', v); col.setMask(false); gl.beginQuery(gl.ANY_SAMPLES_PASSED, q);
    gl.drawElements(gl.TRIANGLES, a1 - a0, A.BYTES_PER_ELEMENT === 4 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, a0 * A.BYTES_PER_ELEMENT);
    gl.endQuery(gl.ANY_SAMPLES_PASSED); col.setMask(true); un.setValue(gl, 'uWDots', U.uWDots.value);
    return q;
  }
  // dotsFrame(): the dissolve's step; true = the capture is wanted
  function dotsFrame() {
    const D = DOTS, dt = Math.max(0, Math.min(0.1, MIR.t - D.t)); D.t = MIR.t; D.dt = dt;
    if (!MIR.dots || !DOTS_PROG) { D.k = 1; return true; }
    if (D.over || MIR.waterD === 0) { D.on = true; D.r = 1; D.n = 9; }   // (and the mean starts whole when it leaves the water: no flicker along a shore)
    D.k = Math.max(0, Math.min(1, D.k + (D.on ? dt : -dt) / MIR.ownS));
    return D.on || D.k > 0;
  }
  // ownFrame(pos, q, waterY): true = take a capture; false = none (the weight let go once the last one is ownS old)
  function ownFrame(pos, q, waterY) {
    ownGroups(MIR.planeT === null ? waterY : MIR.planeT);
    const P = OWN.prev, cut = !P || Math.hypot(pos.x - P[0], pos.y - P[1], pos.z - P[2]) > MIR.jumpM || 2 * Math.acos(Math.min(1, Math.abs(q.x * P[3] + q.y * P[4] + q.z * P[5] + q.w * P[6]))) > MIR.jumpDeg * Math.PI / 180;
    OWN.prev = [pos.x, pos.y, pos.z, q.x, q.y, q.z, q.w];
    if (cut) { seen.base = seen.frame; MIR.ownOff = false; OWN.back = -1e9; dotsReset(); }
    const any = waterSeen();   // (the poll and the frame's count, as without the switch)
    if (!dotsFrame() && (MIR.last || MIR.ownOff)) { MIR.dotsSkip++; MIR.ownOff = true; return false; }
    if ((!MIR.last && !MIR.ownOff) || (any && (!seenOk() || seenDoubt() || ownNeed(seen.mask, waterY)))) {   // (no last one: a new exposure, the mirror just on - at once, as without the switch)
      if (MIR.ownOff) { MIR.ownOff = false; OWN.back = MIR.t; MIR.last = null; }
      MIR.ownK = Math.max(0.02, Math.min(1, (MIR.t - OWN.back) / MIR.ownS, DOTS.k)); return true; }
    MIR.ownSkip++; if (MIR.t - MIR.lastT > MIR.ownS) MIR.ownOff = true;
    return false;
  }
  // THE WATER IN VIEW (see MIR.near): true = capture. The lakes within reach of the plane are the OWN groups (bit 2 of the answer), their boxes
  // the drawn surfaces (lakeQuads, 2 m round); the frustum is this picture's, so a turn of the head back is caught with no lag
  const NEAR = { fr: null, m: null, box: null, inPrev: false, enter: -1 };
  function nearFrame(camera, waterY) {
    const any = waterSeen();   // (the poll and the frame's count, as without the switch)
    if (!OWN.quads || !T3) return !(MIR.last && !any);
    ownGroups(MIR.planeT === null ? waterY : MIR.planeT); if (OWN.T === null) return !(MIR.last && !any);   // (no lake mesh to group: as without the switch)
    const N = NEAR; if (!N.fr) { N.fr = new T3.Frustum(); N.m = new T3.Matrix4(); N.box = new T3.Box3(); }
    camera.updateMatrixWorld(); N.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); N.fr.setFromProjectionMatrix(N.m);
    let inF = false; for (const qd of OWN.quads) { if (Math.abs(qd.y - OWN.T) >= OWN_M) continue;
      N.box.min.set(qd.x0 - 2, qd.y - 1, qd.z0 - 2); N.box.max.set(qd.x1 + 2, qd.y + 1, qd.z1 + 2); if (N.fr.intersectsBox(N.box)) { inF = true; break; } }
    const river = any && !seenDoubt() && !!(seen.mask & 8);   // (a river reads any plane's capture: as without the switch)
    if (!inF && !river) { N.inPrev = false; if (MIR.last) { MIR.nearOut++; return false; } return true; }
    if (inF && !N.inPrev) { N.inPrev = true; N.enter = seen.frame; MIR.nearIn++; return true; }   // newly in frame: at once
    if (!MIR.last || !seenOk() || seenDoubt() || seen.lastAnswered <= N.enter || (any && ownNeed(seen.mask, waterY))) return true;
    MIR.nearHid++; if (MIR.t - MIR.lastT > MIR.ownS) U.uWMirror4.value.x = 0;   // (hidden a while: a sliver that comes out shows the sky till the next picture, never a stale capture)
    return false;
  }
  // ringLandDist(eye, isLand): the eye's distance to the nearest land, out to MIR.ringD1 (Infinity past it) - 32 headings in 25 m
  // steps, cached until the eye has moved 40 m or 0.5 s went by (the weight it feeds is smooth over 300 m: a stale metre is nothing)
  const ringTmp = { at: null, t: -1e9 };
  // THE COAST FIELD ON THE CPU (G2839, FRAMECOST's census 23 Oct: the probe search below - ~500 terrainH / waterDrawY calls out to
  // 1.3 km - streamed the ground raster at the taxi: texSubImage2D doubled, 5 bufferData a frame). setCoast(grid, coast, lake): the
  // island's own fields (render_world: ISLA.coast and the drawn lakes' lakeR, signed metres x 4 round 128 - the water shader's
  // uWSdf, read here from the same bytes). Inland, exact (the dissolve is 150 m, the field 512); seaward, exact to ~480 m and past it
  // a coarse distance transform of the land mask (32 m cells, built once) - the ring's 1.0 -> 1.3 km
  const CO = { G: null, coast: null, lake: null, dt: null, dtW: 0, dtH: 0, dtK: 0 };
  function setCoast(grid, coast, lake) { CO.G = grid && coast ? grid : null; CO.coast = coast || null; CO.lake = lake || null; CO.dt = null; }
  function coField(A, x, z, out) {
    const G = CO.G, u = (x - G.x0) / G.cell - 0.5, v = (z - G.z0) / G.cell - 0.5;
    if (u < 0 || v < 0 || u > G.w - 1 || v > G.h - 1) return out;
    const i = Math.min(G.w - 2, Math.floor(u)), j = Math.min(G.h - 2, Math.floor(v)), fu = u - i, fv = v - j, q = j * G.w + i;
    return (((A[q] * (1 - fu) + A[q + 1] * fu) * (1 - fv) + (A[q + G.w] * (1 - fu) + A[q + G.w + 1] * fu) * fv) - 128) * 4;
  }
  function coDT() {   // the land mask's distance, once: a 2-pass chamfer on 32 m cells (land 0)
    const G = CO.G, k = Math.max(1, Math.round(32 / G.cell)), W2 = Math.ceil(G.w / k), H2 = Math.ceil(G.h / k), d = new Float32Array(W2 * H2), c = k * G.cell, cd = c * Math.SQRT2;
    for (let j = 0; j < H2; j++) for (let i = 0; i < W2; i++) { let land = false;
      for (let b = 0; b < k && !land; b++) for (let a = 0; a < k && !land; a++) { const ii = i * k + a, jj = j * k + b; if (ii < G.w && jj < G.h && CO.coast[jj * G.w + ii] > 128) land = true; }
      d[j * W2 + i] = land ? 0 : 1e9; }
    for (let j = 0; j < H2; j++) for (let i = 0; i < W2; i++) { const q = j * W2 + i; let v = d[q];
      if (i > 0) v = Math.min(v, d[q - 1] + c); if (j > 0) { v = Math.min(v, d[q - W2] + c); if (i > 0) v = Math.min(v, d[q - W2 - 1] + cd); if (i < W2 - 1) v = Math.min(v, d[q - W2 + 1] + cd); } d[q] = v; }
    for (let j = H2 - 1; j >= 0; j--) for (let i = W2 - 1; i >= 0; i--) { const q = j * W2 + i; let v = d[q];
      if (i < W2 - 1) v = Math.min(v, d[q + 1] + c); if (j < H2 - 1) { v = Math.min(v, d[q + W2] + c); if (i < W2 - 1) v = Math.min(v, d[q + W2 + 1] + cd); if (i > 0) v = Math.min(v, d[q + W2 - 1] + cd); } d[q] = v; }
    CO.dt = d; CO.dtW = W2; CO.dtH = H2; CO.dtK = c;
  }
  function ringFromField(eye, planeY) {
    const sd = coField(CO.coast, eye.x, eye.z, -1e4);   // the coast: + inland, - at sea (metres); off the grid = the open sea
    const lakePlane = Number.isFinite(planeY) && Math.abs(planeY - MIR.seaY) > 0.5;
    let best;
    if (sd >= 0) best = 0;
    else if (sd > -480) best = -sd;
    else { if (!CO.dt) coDT(); const G = CO.G, i = Math.floor((eye.x - G.x0) / CO.dtK), j = Math.floor((eye.z - G.z0) / CO.dtK);
      best = i >= 0 && j >= 0 && i < CO.dtW && j < CO.dtH ? Math.max(480, CO.dt[j * CO.dtW + i]) : Infinity; }
    // inland: the distance to the water ON THE MIRROR'S PLANE - the sea's line, or a lake's (+ inside, so - outside)
    let wd = 0;
    if (best === 0) { const lf = CO.lake ? coField(CO.lake, eye.x, eye.z, -1e4) : -1e4;
      wd = lakePlane ? (lf >= 0 ? 0 : -lf) : sd;
      if (!(wd <= MIR.ringIn)) wd = Infinity; }
    MIR.landD = best; MIR.waterD = wd;
    return best;
  }
  function ringLandDist(eye, isLand, now, planeY) {
    if (CO.G && CO.coast) return ringFromField(eye, planeY);
    if (typeof isLand !== 'function') return Infinity;
    if (ringTmp.at && Math.hypot(eye.x - ringTmp.at[0], eye.z - ringTmp.at[1]) < 40 && now - ringTmp.t < 0.5) return MIR.landD;
    let best = Infinity;
    if (isLand(eye.x, eye.z)) best = 0;
    else for (let k = 0; k < 32; k++) { const a = k / 32 * 2 * Math.PI, dx = Math.sin(a), dz = Math.cos(a);
      for (let r = 25; r <= MIR.ringD1 && r < best; r += 25) if (isLand(eye.x + dx * r, eye.z + dz * r)) { best = r; break; } }
    // (round 2) and inland: the distance to the nearest water, out to MIR.ringIn (Infinity past it) - 0 over the water.
    // G2839: only water ON THE MIRROR'S PLANE counts (MIR.waterAt: the drawn level, the sea's 0 where none) - a pond 110 m from
    // HOME's stand at 31 m kept the sea's capture running at weight 0.18 for nothing (the shader's one-plane gate shows the
    // pond the probe): FRAMECOST's census, 23 Oct
    const onPlane = (x, z) => { if (typeof MIR.waterAt !== 'function' || !Number.isFinite(planeY)) return true; const y = MIR.waterAt(x, z); return Math.abs((Number.isFinite(y) ? y : MIR.seaY) - planeY) < 3; };
    let wd = 0;
    if (best === 0) { wd = Infinity;
      for (let k = 0; k < 32 && wd > 0; k++) { const a = k / 32 * 2 * Math.PI, dx = Math.sin(a), dz = Math.cos(a);
        for (let r = 10; r <= MIR.ringIn && r < wd; r += 10) if (!isLand(eye.x + dx * r, eye.z + dz * r) && onPlane(eye.x + dx * r, eye.z + dz * r)) { wd = r; break; } } }
    ringTmp.at = [eye.x, eye.z]; ringTmp.t = now; MIR.landD = best; MIR.waterD = wd;
    return best;
  }
  // ringHorizon(THREE, camera, pos, waterY): the NDC y of the water plane's horizon across the frame (left / centre / right), Infinity
  // when the view looks straight down (no horizon in frame)
  function ringHorizon(THREE, camera, pos, waterY) {
    const hp = mirrorTmp.hp || (mirrorTmp.hp = new THREE.Vector3()), dir = mirrorTmp.hd || (mirrorTmp.hd = new THREE.Vector3());
    let yTop = -Infinity;
    for (const sx of [-1, 0, 1]) {
      dir.set(sx * Math.tan(Math.PI / 360 * camera.fov) * camera.aspect, 0, -1).applyQuaternion(camera.quaternion); dir.y = 0;
      if (dir.lengthSq() < 1e-8) return Infinity;
      dir.normalize(); hp.set(pos.x + dir.x * 2e4, waterY, pos.z + dir.z * 2e4).project(camera);
      if (hp.z < 1) yTop = Math.max(yTop, hp.y);
    }
    return yTop;
  }
  const sstep = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  function mirrorRender(THREE, renderer, scene, camera, under, opts) {
    opts = opts || {};
    if (U) { U.uWSky.value.x = MIR.skyK;   // (G2839: the probe's lobe and level under the mirror's weight; skyGain 0 = 1 / the scene's
      U.uWSky.value.y = MIR.skyGain > 0 ? MIR.skyGain : PROTO.ring && MIR.mode === 'auto' && !MIR.ringSky ? 1 / Math.max(0.05, (scene && scene.environmentIntensity) || 1) : 1; }   // intensity under a sky-less ring, 1 elsewhere)
    // THE RING IS AUTO (G2839): the menu's AUTO - gamer's and ultra's default - is the ring; ON is today's full mirror everywhere, never
    // fading; OFF the sky. ?wrefl=legacy brings master's old AUTO back for a rig's A/B
    const RING = PROTO.ring && MIR.mode === 'auto';
    if (MIR.mode === 'off') { if (MIR.on && U) { MIR.on = false; U.uWMirror4.value.x = 0; } MIR.w = 0; return false; }
    const auto = MIR.mode === 'auto', hasUnder = under !== null && under !== undefined && Number.isFinite(under);
    // MIR-OVER (PERF-LEAD 16 Dec 2026): 'under' is the mirror's plane, and it answers for a lake's whole bounding box. At The Pass (w15, dry, in the
    // box of a lake 175 m below and out of sight) that read as "over the water": a few dots had no say, and the scene was drawn again every fifth
    // frame, 10.5 ms each on a 3080 at 5K. opts.over: the caller's own answer, over the lake itself; not given, as before
    DOTS.over = hasUnder && (MIR.overBox || opts.over !== false);
    // LEGACY AUTO (master's behaviour until G2839, ?wrefl=legacy): no water under the eye or the CG = the mirror off. THE RING has no
    // such switch: its plane is kept over land (mirrorPlane) and its inland factor dissolves it over the first 150 m
    if (auto && !RING && !hasUnder) { if (MIR.on || MIR.last) mirrorOff(); MIR.w = 0; return false; }
    const now = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
    const dtc = MIR.t ? Math.min(0.5, now - MIR.t) : 0;
    MIR.t = now; const calls0 = MIR.calls0++;
    const waterY = auto && !RING ? under : mirrorPlane(under, camera.position, dtc);
    const eyeAgl = camera.position.y - waterY;
    const always = MIR.mode === 'live', live = always || auto;   // live: captured every frame; always: no ceiling either
    // THE CEILING IS A FADE, NOT A CLIFF (G522, the user: "do your planar mirror fix"). The mirror used to
    // switch OFF above 60 m over the water, on the reasoning that from the air a water reflects the sky and
    // the probe carries the sky. That is true of the water DIRECTLY BELOW and false of everything else: at
    // an eye height h a point at ground distance d is seen at atan(d/h) from the vertical, so the far half
    // of any water in frame is grazing, and what a grazing ray reflects is the FAR BANK - terrain, which the
    // probe does not have (its ground is a flat cap). A near-black muskeg lake from 250 m therefore went to
    // a flat black polygon with nothing in it, which is what the Metlakatla session reported of Skaters
    // Lake. And 60 m was a CLIFF: fly up through it and the reflection vanished between two frames.
    // So: full weight to `fadeFrom`, easing to nothing at `maxAgl`, and the weight rides uWMirror4.x - the
    // shader mixes by it rather than testing it, so the hand-over to the probe is a dissolve.
    // (G2830: 'periodic' only - a LIVE mirror has no ceiling: a dissolve is still the water changing its values as the
    // aeroplane climbs, and the live capture costs the same at any height; past MIR.far the capture holds the sky)
    const mirW = !(eyeAgl > 0.1) ? 0
      : always || eyeAgl <= MIR.fadeFrom ? 1
      : Math.max(0, 1 - (eyeAgl - MIR.fadeFrom) / Math.max(1, MIR.maxAgl - MIR.fadeFrom));
    // THE RING (G2836): the full mirror near land and low, dissolving outside 1 km / 300 m (a weight on the eye's own state:
    // it moves with the aeroplane, never a frame's switch) - no capture at all where it is 0
    // LAKES KEEP THE FULL MIRROR (the user, 20 Oct: "Lakes: keep full mirror for them"): a plane over the sea's level is a lake - its
    // weight is today's (the 500 -> 900 m height fade above), its capture today's (grass and cover in it); only the inland dissolve
    // is kept, so a lake's mirror never switches at its shore either
    let ringW = 1; const lake = Math.abs(waterY - MIR.seaY) > 0.5, RG = RING && !lake; MIR.lake = lake;
    // BAY-MIRROR (the user, 3 Nov: "treat the bays as lakes for the reflections"): over a sheltered bay (the sea's plane, the
    // shelter's calm at the eye under 1) the sea's ring gives way to the LAKE's rule - the inland dissolve alone, the 500 -> 900 m
    // height fade above - by the bay's own weight, so the mouth is a dissolve. The same capture, the same plane: only its
    // weight. Over open water (calm 1) the ring is exactly as it was
    const bay = lake ? 0 : 1 - calmAtCPU(camera.position.x, camera.position.z); MIR.bay = bay;
    if (RING) { const ld = ringLandDist(camera.position, opts.isLand || MIR.landAt, now, waterY);
      const inland = 1 - sstep(0, lake ? MIR.lakeIn : MIR.ringIn, MIR.waterD);
      const sea = (1 - sstep(MIR.ringH0, MIR.ringH1, eyeAgl)) * (1 - sstep(MIR.ringD0, MIR.ringD1, ld));
      ringW = lake ? inland : (bay > 0 ? sea + (1 - sea) * bay : sea) * inland; MIR.ringW = ringW; }   // (round 2: x the inland fade)
    MIR.w = mirW * ringW;
    if (!U || MIR.w <= 0.001) { if (MIR.on && U) { MIR.on = false; U.uWMirror4.value.x = 0; } return false; }
    if (RG && MIR.nth > 1 && MIR.last && (++MIR.frameN % MIR.nth) !== 0) { U.uWMirror4.value.x = MIR.w; return false; }   // (the guard: every nth frame - the weight still follows every frame)
    // (G2830) no water in the newest answered frame: no capture (the last one stays bound, its texture and its matrix together)
    const pos = camera.position, q = camera.quaternion;
    if (live && MIR.own) { if (!ownFrame(pos, q, waterY)) { if (MIR.ownOff) U.uWMirror4.value.x = 0; return false; } }   // (?mirown=1)
    else if (live && MIR.near && MIR.lake) { MIR.ownK = 1; if (!nearFrame(camera, waterY)) return false; }   // (THE WATER IN VIEW)
    else { MIR.ownK = 1; const vis = live ? waterSeen() : true; if (live && MIR.last && !vis) { MIR.skipped++; return false; } }
    const wK = MIR.w * MIR.ownK;
    let due = live || !MIR.last;
    // (PERF-LEAD LAB, ?mirpace) the live capture KEPT while the eye has barely moved for its height: the weight still follows every frame
    // MIRROR PARTS: the step of this eye, and the next part of a capture begun
    const EP = MIR.eyeP || (MIR.eyeP = { x: pos.x, y: pos.y, z: pos.z, n: -1 }), step = EP.n === calls0 - 1 ? Math.hypot(pos.x - EP.x, pos.y - EP.y, pos.z - EP.z) : Infinity;
    EP.x = pos.x; EP.y = pos.y; EP.z = pos.z; EP.n = calls0;
    const turnOf = L => 2 * Math.acos(Math.min(1, Math.abs(q.x * L.qx + q.y * L.qy + q.z * L.qz + q.w * L.qw)));
    const reach = MIR.splitK * Math.max(eyeAgl, MIR.waterD === Infinity ? 0 : MIR.waterD) / Math.max(0.2, wK), partsN = Math.min(MIR.parts, Math.floor(reach / Math.max(1e-6, 2 * step)));
    const halves = MIR.split && live && !!MIR.last && MIR.shown && partsN >= 2 && turnOf(MIR.last) <= 0.5 * (MIR.last.margin || 0) && Math.abs(waterY - MIR.last.wy) <= 0.05;
    const part = MIR.part; MIR.part = null;
    if (live && mirrorEveryKeep(pos, turnOf, waterY)) {   // MIRROR EVERY N (WS-575): before the parts, which wait (part.n moves on with the frame)
      if (part) { part.n = calls0; MIR.part = part; }
      mirrorFollow(pos, MIR.everyK); U.uWMirror4.value.x = wK; return false;
    }
    if (part && halves && part.n === calls0 - 1) { mirrorSecond(renderer, scene, opts, part); if (part.rest.length) { part.n = calls0; MIR.part = part; mirrorFollow(pos); U.uWMirror4.value.x = wK; } else mirrorShow(part, pos, wK, size0(renderer)); return true; }
    if (MIR.shown && MIR.last && live) mirrorFollow(pos);
    if (!part && live && MIR.pace && MIR.last && MIR.rt) {
      const L = MIR.last, moved = Math.hypot(pos.x - L.x, pos.y - L.y, pos.z - L.z), turned = 2 * Math.acos(Math.min(1, Math.abs(q.x * L.qx + q.y * L.qy + q.z * L.qz + q.w * L.qw)));
      if (++MIR.paceN < MIR.paceMax && moved <= eyeAgl * MIR.paceK && turned <= 0.8 * (L.margin || 0) && Math.abs(waterY - L.wy) <= 0.05) { U.uWMirror4.value.x = wK; MIR.kept++; return false; }
    }
    if (!due && MIR.last) {
      const L = MIR.last, moved = Math.hypot(pos.x - L.x, pos.y - L.y, pos.z - L.z), turned = 2 * Math.acos(Math.min(1, Math.abs(q.x * L.qx + q.y * L.qy + q.z * L.qz + q.w * L.qw)));
      const jump = moved > MIR.jumpM || turned > MIR.jumpDeg * Math.PI / 180 || Math.abs(waterY - L.wy) > 0.5;
      // THE MOVE THRESHOLD KNOWS ITS ALTITUDE (G522): a capture is stale when the eye has moved far enough
      // to change the parallax of what it reflects, and the nearest thing a mirrored eye at height h can
      // reflect is about h away - so 3 m at the dock and 3 m at 500 m are not the same error. Without this,
      // raising the ceiling would fire a capture almost every frame at cruise; with it, 500 m over the water
      // re-captures every 25 m. The TURN threshold does not scale: turning re-frames everything at any height.
      const moveLim = Math.max(MIR.moveM, eyeAgl * MIR.moveAgl);
      // G650 A TURN IS FREE INSIDE THE GUARD BAND: a planar reflection depends on the eye's POSITION only - the capture is
      // projected onto the water through its own view-projection, so it stays exact while the camera turns, as long as
      // the view stays inside what was captured. The capture is taken MIR.guard wider than the view (L.margin: the
      // smaller of its vertical and horizontal spare angle), and a turn re-captures only when it nears that edge - at
      // once, like a jump (a turn past the band would show the probe's sky at the frame's edge). An orbit used to fire a
      // capture every 3 deg, each one a visible step; now it is the eye's MOVE that paces them (3 m, or h x 5 % high).
      const turnLim = Math.max(MIR.turnDeg * Math.PI / 180, 0.8 * (L.margin || 0));
      due = jump || turned > turnLim || ((MIR.t - MIR.lastT > MIR.minGap) && (moved > moveLim || MIR.t - MIR.lastT > MIR.every || Math.abs(waterY - L.wy) > 0.05));
    }
    if (!due) return false;
    const size = renderer.getDrawingBufferSize ? renderer.getDrawingBufferSize(mirrorTmp.v2 || (mirrorTmp.v2 = new THREE.Vector2())) : { x: 1920, y: 1080 };
    const G = Math.max(1, MIR.guard || 1);   // (the guard band keeps the capture's texel density: the target grows with it)
    const rk = Math.min(MIR.res * G, Math.sqrt(MIR.maxPx / Math.max(1, size.x * size.y)));   // maxPx: the capture's pixels, guard band included
    const w = Math.max(64, Math.round(size.x * rk)), h = Math.max(64, Math.round(size.y * rk));
    const smp = RG ? MIR.ringSamples : 2;
    if (halves && MIR.rt && MIR.shown === MIR.rt) { const b = MIR.rtB; MIR.rtB = MIR.rt; MIR.rt = b; }   // (the one on the water is never drawn into by halves)
    if (!MIR.rt || MIR.rt.width !== w || MIR.rt.height !== h || MIR.rt.samples !== smp) {
      if (MIR.rt) MIR.rt.dispose();
      // (a depth texture: the clouds' march reads the capture's depth, as it reads the frame's - and the capture is
      // MULTISAMPLED x2 so that texture is the RESOLVE of the depth, not the attachment itself: the clouds' composite
      // samples it while drawing into the capture, and on a single-sampled target that is a feedback loop WebGL
      // drops the draw of - no cloud in any mirror, G460.11.1)
      MIR.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: true, stencilBuffer: true, samples: smp,
        depthTexture: THREE.DepthTexture ? new THREE.DepthTexture(w, h, renderer.capabilities && renderer.capabilities.reversedDepthBuffer ? THREE.FloatType : THREE.UnsignedInt248Type) : null });   // float under the reversed buffer (app.js, PERF 2026-09-23)
      if (MIR.rt.depthTexture) { MIR.rt.depthTexture.format = THREE.DepthStencilFormat; MIR.rt.depthTexture.minFilter = MIR.rt.depthTexture.magFilter = THREE.NearestFilter; }
      MIR.rt.texture.name = 'water mirror';   // PERF-TRACE: the target's name in the programs' table (metadata: a texture's name is in no program key)
      MIR.rt.resolveStencilBuffer = false;   // the capture's depth is read, its stencil never (aa_resolve.js: PERF 2026-09-23)
      MIR.rt.texture.wrapS = MIR.rt.texture.wrapT = THREE.ClampToEdgeWrapping;
    }
    if (!MIR.cam) MIR.cam = new THREE.PerspectiveCamera();
    const mc = MIR.cam;
    // G1370 (UI-LAYER, the user: the path ribbons "reflect"): the mirror never draws the UI layer (ui_layer.js) - the
    // camera is born on layer 0 alone; said here every capture, so nothing that copies the eye's layers brings it back
    if (typeof UI_LAYER !== 'undefined') UI_LAYER.blind(mc);
    // G650: THE MIRROR CAMERA IS REVERSED FROM ITS FIRST FRAME. Under the reversed depth buffer (app.js, PERF 2026-09-23)
    // three r186 turns a camera reversed the first time it draws (Camera._reversedDepth, then updateProjectionMatrix()
    // in the renderer) - which WIPED the oblique clip below on the first capture, and from then on every
    // updateProjectionMatrix here built a reversed [0,1] matrix that the OpenGL-form clip then bent the wrong way.
    const RZ = !!(renderer.capabilities && renderer.capabilities.reversedDepthBuffer);
    if (RZ) mc._reversedDepth = true;
    // the eye mirrored about the plane: position, look direction and up reflected in y about waterY
    const fwd = mirrorTmp.fwd || (mirrorTmp.fwd = new THREE.Vector3()), up = mirrorTmp.up || (mirrorTmp.up = new THREE.Vector3()), tgt = mirrorTmp.tgt || (mirrorTmp.tgt = new THREE.Vector3());
    camera.getWorldDirection(fwd); up.set(0, 1, 0).applyQuaternion(q);
    mc.position.set(pos.x, 2 * waterY - pos.y, pos.z);
    fwd.y = -fwd.y; up.y = -up.y;
    tgt.copy(mc.position).add(fwd); mc.up.copy(up); mc.lookAt(tgt);
    const tv = Math.tan(Math.PI / 360 * camera.fov), th = tv * camera.aspect;
    if (mc.view && mc.view.enabled) mc.clearViewOffset();   // (round 2: the offset is set below, per capture)
    mc.fov = 360 / Math.PI * Math.atan(tv * G); mc.aspect = camera.aspect; mc.near = camera.near; mc.far = camera.far;
    const margin = Math.min(Math.atan(tv * G) - Math.atan(tv), Math.atan(th * G) - Math.atan(th));
    mc.updateProjectionMatrix(); mc.updateMatrixWorld(true);
    // the capture: the water's own material, the spray's and the sky dome hidden; the shadow maps reused
    const hidden = [];
    for (const m of (opts.hideMaterials || [])) if (m && m.visible !== false) { m.visible = false; hidden.push(m); }
    const hiddenObj = [];
    for (const o of (opts.hide || [])) if (o && o.visible) { o.visible = false; hiddenObj.push(o); }
    if (MIR.premFlat) mirrorPremFlat(scene, hiddenObj);   // (FLAT PARTS OUT: the airfield's flat groups, back with the rest below)
    if (mat) { mat.visible = false; hidden.push(mat); }   // every water mesh shares the one material
    const prevT = renderer.getRenderTarget(), ac = renderer.autoClear, sm = renderer.shadowMap.autoUpdate;
    const cc = renderer.getClearColor(mirrorTmp.cc || (mirrorTmp.cc = new THREE.Color())), ca = renderer.getClearAlpha();
    const t0 = performance.now();
    renderer.shadowMap.autoUpdate = false;
    // THE LAKES' RECTANGLE FROM THE FIRST CLEAR ON (A0, 20 Dec): the sky, the clouds' composite and every resolve are bound by it too (a target's scissor binds
    // its blits), and the mips are made once, by the last draw - 4.5 ms of card at 5120 x 1440 went to the empty picture before a tree was in it
    const RB = MIR.cull ? mirrorRect(camera, waterY, G) : null; let sc = false; if (MIR.last) MIR.rt.texture.generateMipmaps = false;
    if (RB && RB.R) { const R = RB.R, px = v => Math.max(0, Math.min(1, (v + 1) / 2)), sx = Math.floor(px(R[0]) * w), sy = Math.floor(px(R[1]) * h);
      MIR.rt.scissor.set(sx, sy, Math.max(1, Math.ceil(px(R[2]) * w) - sx), Math.max(1, Math.ceil(px(R[3]) * h) - sy)); MIR.rt.scissorTest = true; sc = true; }
    renderer.setRenderTarget(MIR.rt); renderer.setClearColor(0x000000, 0); renderer.autoClear = false; renderer.clear();
    // THE SKY FIRST (G460.11.3): the dome is a small sphere parented to the MAIN camera, so it rides the wrong eye
    // during the capture and the oblique clip would kill it anyway (the mirrored eye is under the water plane).
    // It is drawn here in a scratch scene, placed at the mirrored eye, under the normal projection - the capture's
    // background, opaque, with the clouds composited over it
    // (G460.11.8: THE DOME IS IN opts.hide - it must be hidden from the SCENE draw, where it rides the
    // main camera - and the hide loop above had already set visible = false, so this pass drew NOTHING
    // and G460.11.3's fix never took effect: the capture's clear sky stayed alpha 0 and the water read
    // the PROBE there, a second sky pasted over the first at every cloud's edge. The dome is made visible
    // for its own draw and hidden again before the scene's. The user: "the cloud reflections look really
    // strange ... my brain does not reconcile it as being the mirrored sky")
    let skyPar = null;
    if (opts.sky && (!RG || MIR.ringSky)) {   // (G2836: MIR.ringSky false = no sky in the ring's capture, the probe's through it; G2839 (b), 20 Oct: the probe's lookup
      // loses the clouds (round 3, debug 14) - the ring keeps today's sky IN its capture, one sky within the ring, the probe's out past its fade)
      const sky = opts.sky;
      MIR.skyScene = MIR.skyScene || new THREE.Scene();
      skyPar = sky.parent;
      MIR.skyScene.add(sky);
      sky.position.copy(mc.position);
      const skyVis = sky.visible;
      sky.visible = true;
      renderer.autoClear = false;
      // STAR-LOVE (the user 8 Nov: "the reflections in the water from the stars should be quite lower, and the image should read quieter"): the mirror's sky
      // draws the stars at MIR.starsK of their light, as discs of MIR.starPx capture pixels (a capture pixel is 2.5 of the screen's; the ripples move the read)
      const SU = typeof ATMO !== 'undefined' && ATMO.U && ATMO.U.stars && ATMO.U.starK ? ATMO.U : null, st0 = SU ? SU.stars.value : 0, sp0 = SU ? SU.starK.value.x : 0;
      if (SU) { SU.stars.value = st0 * MIR.starsK; SU.starK.value.x = MIR.starPx; }
      // STAR-DIRECT: the water draws the points itself (NIGHT_SEA.direct) - the capture keeps the Milky Way's glow, no points; its sky is flagged (alpha 2)
      const sPts = SU && SU.starPts ? SU.starPts.value : 1; if (SU && SU.starPts && NIGHT_SEA.direct) SU.starPts.value = 0; if (SU && SU.skyA) SU.skyA.value = 2;
      // NIGHT-SUN: the aurora over the dome in the capture (aurora.js mirror(): its own sphere at the mirrored eye, drawn after the dome) - the mirror's sky
      // had the stars and the clouds and no aurora, so the near water never reflected it
      const aurM = typeof window !== 'undefined' && window.AURORA && window.AURORA.mirror ? window.AURORA.mirror() : null;
      if (aurM) { MIR.skyScene.add(aurM); aurM.position.copy(mc.position); aurM.renderOrder = (sky.renderOrder || 0) + 1; }
      renderer.render(MIR.skyScene, mc);
      if (aurM) MIR.skyScene.remove(aurM);
      if (SU) { SU.stars.value = st0; SU.starK.value.x = sp0; if (SU.starPts) SU.starPts.value = sPts; if (SU.skyA) SU.skyA.value = 1; }
      sky.visible = skyVis;
    }
    // THE CLOUDS ARE IN THE MIRROR (the user: "the lake needs to reflect an accurate sky"): the clouds' own march run
    // for the mirrored eye into this capture (opts.clouds = CLOUDS.draw), composited by the scene's cloud quad -
    // with the FRAME's far (the composite writes its depth against log2(far + 1): a cloud 10 km out under the
    // capture's capped far read as depth > 1 and was clipped - no cloud in the mirror, G460.11.1)
    // CLOUDS BEHIND (A0, 20 Dec): they are composited HERE, over the sky and under the scene. The quad used to be drawn in the scene's pass, its depth in the
    // ordinary projection against a scene whose depth is bent by the oblique plane below: a cloud low on the horizon won over the trees of the far bank,
    // and a pond showed white where the forest stood. The depth is cleared after it: nothing of it stands before the scene
    const cq = typeof CLOUDS !== 'undefined' && CLOUDS.compositeMesh ? CLOUDS.compositeMesh() : null;
    if (opts.clouds && (!RG || MIR.ringSky)) { try { opts.clouds(renderer, mc, MIR.rt); } catch (e) {}
      if (cq && cq.visible && cq.parent && MIR.cloudsFirst !== false) { const par = cq.parent, cs = MIR.cloudScene || (MIR.cloudScene = new THREE.Scene()); cs.add(cq); renderer.autoClear = false; renderer.setRenderTarget(MIR.rt); renderer.render(cs, mc); par.add(cq); cq.updateMatrixWorld(true); renderer.clear(false, true, true); cq.visible = false; } }
    // BLACK SKY (25 Dec): the sky's draw above left the dome's matrixWorld at the MIRRORED eye (its own scene walked it there); under MATONCE (app.js) the main
    // pass does not walk the scene again, so a frame with a capture drew the camera's 2 m dome round a point 2h under the eye - the eye outside it, the sky the
    // clear colour (black). The dome and the cloud quad are walked back under their own parents here, before anything else draws them
    if (skyPar) { const sky = opts.sky; sky.position.set(0, 0, 0); skyPar.add(sky); sky.updateMatrixWorld(true); }
    // the scene's own far CAPPED (the capture's cost is its draw calls; the decor past it is the sky's in the reflection)
    mc.far = Math.min(camera.far, RG ? MIR.ringFar : MIR.far); mc.updateProjectionMatrix();
    // (round 2) THE FRUSTUM OFFSET: only the rows under the water's horizon (+ the walk's margin) are read - the camera's frustum is
    // narrowed to them, so three's culling drops everything above (the target keeps its size: the projection maps the rows over it)
    if (RG && MIR.ringOffset) {
      const yTop = ringHorizon(THREE, camera, pos, waterY);
      if (Number.isFinite(yTop)) { const yC = Math.min(1, (yTop + 0.12) / G), frac = Math.max(0.05, (yC + 1) / 2);
        if (frac < 0.98) { const off = Math.round((1 - frac) * h); mc.setViewOffset(w, h, 0, off, w, h - off); MIR.rows = frac; } }
    }
    // the oblique near plane (Lengyel; three's Reflector): the clip plane y = waterY in the mirror camera's view
    obliqueClip(THREE, mc, waterY, RZ);
    const bg = scene.background; scene.background = null;
    // (G2830) the scene's draw alone, counted (renderer.info resets at each render) and flagged for a census rig's hook;
    // MIR.skip: objects left out of the scene's draw only (the culls a census names; the sky pass above keeps the dome)
    const skipped = [];
    // (G2836 ring guard) the small things out of the capture: the cover ring (grass, tufts, rocks, debris), the route helpers
    const lean = !RG && MIR.lean && eyeAgl > MIR.leanAgl; if (lean) MIR.leaned++;   // (PERF-LEAD LAB, ?mirlean: the lake's / the bay's capture, high up)
    const skipList = RG && MIR.ringSkip ? MIR.skip.concat(scene.children.filter(o => /^(coverRing|patternVis|grassField|grass)/.test(o.name || ''))) : MIR.skip;
    // (?mirlean=1, a SWITCH, off by default: the user's rule of 20 Oct stands - a lake keeps the grass and the cover in its mirror.
    //  GATE WATER pins the line above; the lab's first cut of 22 Nov had rewritten it and the gate was red on every perf-lead ready)
    const skipLean = lean ? MIR.skip.concat(scene.children.filter(o => /^(coverRing|patternVis|grassField|grass)/.test(o.name || ''))) : null;
    for (const o of (skipLean || skipList)) if (o && o.visible) { o.visible = false; skipped.push(o); }
    // MIRROR CUT (?mircut=1, off by default): the cover ring and the grass out of the capture, as the sea ring's skip does (?mircut=2 keeps them)
    if (MIR.cut && MIR.cutCover && !skipLean && !(RG && MIR.ringSkip)) for (const o of scene.children) if (o.visible && /^(coverRing|patternVis|grassField|grass)/.test(o.name || '')) { o.visible = false; skipped.push(o); }
    // (G2836 ring guard) THE SCISSOR: a water pixel reads the capture at its own screen row (G460.11.4: projected uv = pixel uv on y),
    // so only the rows under the water's horizon (+ a margin for the slope's walk and the edge fade) are ever read - the rest is not
    // rasterised. The horizon: the plane's far points along the view's left / centre / right headings, through the MAIN camera
    if (!sc && RG && MIR.scissor && !MIR.ringOffset) {
      const yTop = ringHorizon(THREE, camera, pos, waterY);
      if (Number.isFinite(yTop)) {
        const yC = Math.min(1, (yTop + 0.12) / G);   // the capture's NDC is the frame's / G (the guard band)
        const rows = Math.max(1, Math.min(h, Math.ceil((yC + 1) / 2 * h)));
        if (rows < h) { MIR.rt.scissor.set(0, 0, w, rows); MIR.rt.scissorTest = true; renderer.setRenderTarget(MIR.rt); sc = true; MIR.rows = rows / h; }   // (the TARGET's scissor: three applies it on binding)
      }
    }
    // MATRIX ONCE (WS-575, 23 Dec; the floats' takeoff run, Perf Lead's census run4: three's render walks every matrix of the scene, 2.5 ms a capture, every frame
    // low over the sea - and the main pass walked them all last frame and walks them again this one). The capture uses those: the aeroplane's own
    // subtree (it moves 0.7 m a frame on the run) is walked here, and a mesh the cull's walk meets for the first time (new since the last main pass:
    // a tile streamed in) is placed by its own chain (mirrorCull, MIR_SEEN). Everything else is at most one frame old in the reflection. ?mirmat=0 = before
    // HULL-WALK (A0 27 Dec, Astra's part 4; the 3080's ABBA at home, PC-6 floats, every capture: mirror -0.65 ms, work -1.05 ms): when the scene
    // comes in HELD (app.js MATONCE walked it after every writer of the frame, matrixWorldAutoUpdate off), the aeroplane's matrices are already this
    // frame's and nothing in here before the draw moves it, so its second walk is skipped - the same matrices, bit for bit. A scene that walks
    // itself (?matonce=0, the shed) still has its aeroplane walked here. ?mirwalk=1 = before
    const mwa = scene.matrixWorldAutoUpdate, once = MIR.matOnce && MIR.cull;
    if (once) { if (mwa || MIR.craftWalk) for (const c of scene.children) if (/^craft/.test(c.name || '')) c.updateMatrixWorld(true); scene.matrixWorldAutoUpdate = false; }
    MIR.rockNow = MIR.rockCut && lake && eyeAgl > MIR.rockAgl;   // (ROCKS OUT OF A LAKE'S CAPTURE, HIGH: a lake's plane, the eye over rockAgl)
    if (MIR.cull) mirrorCull(scene, camera, mc, waterY, G, h, RB);
    if (MIR.census) mirrorCensus(scene, eyeAgl, lake);   // (MEASURING BUILD meas-5: the capture's draws and triangles by kind - A0 30 Dec, the lift-off census)
    const rest = halves ? mirrorHalf(scene, partsN) : null; MIR.rt.texture.generateMipmaps = !rest;
    MIR.capturing = true;
    // MIRROR FLAT LIST (WS-575): the draw walks the cull's list in place of the scene's tree (its own children back in the finally)
    const kids = once && MIR.flat && MIR_FL.length ? scene.children : null, n0 = MIR_FL.length; if (kids) { scene.children = MIR_FL; MIR.flatN++; }
    // IMPOSTOR TREES: every far picture drawn from the eye out - the trees' near edge (render_world uNear, WORLD.treeLod.near) at 0 for the capture alone
    const TN = MIR.impTrees ? mirrorTreeNear() : null, tn0 = TN ? TN.value : 0; if (TN) TN.value = 0;
    try { renderer.render(scene, mc); } finally { if (kids) mirrorUnflat(scene, kids, n0); else MIR_FL.length = 0; if (TN) TN.value = tn0; scene.matrixWorldAutoUpdate = mwa; MIR.capturing = false; mirrorUncull(); for (const o of skipped) o.visible = true; if (sc) { MIR.rt.scissorTest = false; MIR.rows = MIR.rows || 1; } }
    MIR.calls = renderer.info && renderer.info.render ? renderer.info.render.calls : 0;
    scene.background = bg;
    renderer.setClearColor(cc, ca); renderer.setRenderTarget(prevT); renderer.autoClear = ac; renderer.shadowMap.autoUpdate = sm;
    for (const m of hidden) m.visible = true;
    for (const o of hiddenObj) o.visible = true;
    MIR.ms = performance.now() - t0;
    const P = { n: calls0, rest, sc, last: { x: pos.x, y: pos.y, z: pos.z, qx: q.x, qy: q.y, qz: q.z, qw: q.w, wy: waterY, margin } };
    if (rest) { MIR.part = P; U.uWMirror4.value.x = wK; return true; }   // (the water keeps the picture it has)
    mirrorShow(P, pos, wK, size);
    return true;
  }
  const size0 = renderer => renderer.getDrawingBufferSize ? renderer.getDrawingBufferSize(mirrorTmp.v2 || (mirrorTmp.v2 = U.uWRes.value.clone())) : { x: 1920, y: 1080 };
  // mirrorShow(P, pos, wK, size): the capture P is whole - it goes on the water, its texture, its matrix and its plane together
  function mirrorShow(P, pos, wK, size) { const mc = MIR.cam;
    MIR.captures++; MIR.paceN = 0; MIR.last = P.last; MIR.lastT = MIR.t; MIR.on = true; MIR.shown = MIR.rt;
    U.uWMirror.value = MIR.rt.texture;
    U.uWMirrorVP.value.multiplyMatrices(mc.projectionMatrix, mc.matrixWorldInverse); (MIR.vp || (MIR.vp = U.uWMirrorVP.value.clone())).copy(U.uWMirrorVP.value);
    U.uWMirror4.value.set(wK, MIR.perturb, MIR.lod, P.last.wy);   // x: the mirror's WEIGHT (G522, the altitude fade; ?mirown: coming in); w: the mirror's plane, which the slope's walk needs (G460.11.9)
    U.uWRes.value.set(size.x, size.y);
    mirrorFollow(pos); }
  // mirrorFollow(pos): the read of a capture taken from another place: what stands far behind the water keeps its direction from the eye, the water's
  // edge its place - followK between the two. (nothing at the eye it was taken from)
  // mirrorEveryKeep(pos, turnOf, waterY): MIRROR EVERY N - true on the frames that show the last capture (everyKept counts them), false on the frame that
  // captures (or goes on with a split capture), and at once on a jump, a turn past 0.8 of the guard band or a new plane. Pure on MIR, for GATE WATER
  function mirrorEveryKeep(pos, turnOf, waterY) {
    if (MIR.everyN <= 1 || !MIR.last || !MIR.shown || !MIR.rt) return false;
    const L = MIR.last, moved = Math.hypot(pos.x - L.x, pos.y - L.y, pos.z - L.z);
    if ((++MIR.everyC % MIR.everyN) !== 0 && moved <= MIR.jumpM && turnOf(L) <= 0.8 * (L.margin || 0) && Math.abs(waterY - L.wy) <= 0.05) { MIR.everyKept++; return true; }
    MIR.everyC = 0; return false;
  }
  function mirrorFollow(pos, kk) { const L = MIR.last, k = kk !== undefined ? kk : MIR.split ? MIR.followK : 0, M = MIR.vp; if (!M || !U) return; const e = U.uWMirrorVP.value.copy(M).elements;
    const x = -k * (pos.x - L.x), y = k * (pos.y - L.y), z = -k * (pos.z - L.z); if (x || y || z) for (let r = 0; r < 4; r++) e[12 + r] += e[r] * x + e[4 + r] * y + e[8 + r] * z; }
  // mirrorHalf(scene, N): what the cull left, in N parts of like weight (a draw, or 100 000 triangles); the see-through things and the points and lines wait
  // for the last, when all that is solid stands. The first stays in this draw; returns the others, a Set each
  function mirrorHalf(scene, N) { const rest = [], sum = [0]; for (let i = 1; i < N; i++) { rest.push(new Set()); sum.push(0); }
    scene.traverseVisible(o => { if (!o.layers.mask || !(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return;
      const g = o.geometry, n = g ? (g.index ? g.index.count : g.attributes.position ? g.attributes.position.count : 0) / 3 : 0, c = 1 + n * (o.isInstancedMesh ? o.count : 1) / 1e5;
      const late = !o.isMesh || (Array.isArray(o.material) ? o.material.some(m => m && m.transparent) : o.material && o.material.transparent);
      let k = N - 1; if (!late) for (let i = k = 0; i < N; i++) if (sum[i] < sum[k]) k = i;
      sum[k] += c; if (k) { rest[k - 1].add(o); CULLED.push(o, o.layers.mask); o.layers.mask = 0; } });
    return rest; }
  // mirrorSecond: the next part, over those before it, through the same eye
  function mirrorSecond(renderer, scene, opts, P) { const t0 = performance.now(), mc = MIR.cam, hidden = [], hiddenObj = [], now = P.rest.shift();
    for (const m of (opts.hideMaterials || [])) if (m && m.visible !== false) { m.visible = false; hidden.push(m); }
    if (mat && mat.visible) { mat.visible = false; hidden.push(mat); }
    for (const o of (opts.hide || [])) if (o && o.visible) { o.visible = false; hiddenObj.push(o); }
    if (MIR.premFlat) mirrorPremFlat(scene, hiddenObj);   // (FLAT PARTS OUT, the second part too)
    const prevT = renderer.getRenderTarget(), ac = renderer.autoClear, sm = renderer.shadowMap.autoUpdate, bg = scene.background;
    renderer.shadowMap.autoUpdate = false; renderer.autoClear = false; scene.background = null; CULLED.length = 0;
    scene.traverseVisible(o => { if (o.layers.mask && (o.isMesh || o.isPoints || o.isLine || o.isSprite) && !now.has(o)) { CULLED.push(o, o.layers.mask); o.layers.mask = 0; } });
    const mw = scene.matrixWorldAutoUpdate; scene.matrixWorldAutoUpdate = false;   // (where things stood when the first half was drawn)
    MIR.rt.texture.generateMipmaps = !P.rest.length; MIR.rt.scissorTest = P.sc; renderer.setRenderTarget(MIR.rt); MIR.capturing = true;
    try { renderer.render(scene, mc); } finally { MIR.capturing = false; scene.matrixWorldAutoUpdate = mw; mirrorUncull(); MIR.rt.scissorTest = false; scene.background = bg; renderer.setRenderTarget(prevT); renderer.autoClear = ac; renderer.shadowMap.autoUpdate = sm;
      for (const m of hidden) m.visible = true; for (const o of hiddenObj) o.visible = true; }
    MIR.calls = renderer.info && renderer.info.render ? renderer.info.render.calls : 0; MIR.halves++; MIR.ms = performance.now() - t0; }
  // MIR-CULL (A0, 20 Dec 2026; the Cub's climb-out of HOME at 5120 x 1440: 920 draws and 20 M triangles a capture, 17 ms of submission and 12 ms of
  // GPU, for a pond in a corner of the picture). Three things a capture cannot show are left out of it, for that draw alone:
  //   OUTSIDE - a lake's capture is read inside the lakes' own rectangles on the screen (+ the ripples' walk: the ring's 0.12 of the frame, the same
  //     angle across): what stands outside the cone of that rectangle is culled by its sphere, and the target's scissor is that rectangle. Lakes
  //     only, their levels within the shader's 3 m of the plane; a river or the sea on the plane = the whole frame, as before
  //   FLAT - a pavement, a paved or merged road, its depth skin: the mirrored eye is UNDER the plane and looks up, it never sees the top of a level slab
  //   SMALL - a thing under smallPx of the capture's pixels in radius (a guard rail, a cable: by thinR, not by its chunk's sphere)
  // By the layers mask, not `visible`: a mesh's children keep their own say. mirrorUncull gives every mask back (the capture's finally)
  const CULLED = [], MIR_FLAT0 = /^(road:merged|pave:merged|pavement:)/, MIR_THIN = /^(rail|poles):/, MIR_CUT = /^(animal:|animalFar:|life:|kit:buoys|propInst:|contact:|poles:)/, MIR_SEEN = new WeakSet();
  // FLAT PARTS OUT (MIR.premFlat): every road and pavement mesh is FLAT, merged or not (road:<id>, pave:<id>); the kinds kept per mesh are made anew when it flips
  const MIR_FLAT1 = /^(road:|pave:|pavement:)/; let MIR_FLAT = MIR_FLAT0, MIR_KIND = new WeakMap();
  function mirrorFlatKinds() { const f = MIR.premFlat ? MIR_FLAT1 : MIR_FLAT0; if (f !== MIR_FLAT) { MIR_FLAT = f; MIR_KIND = new WeakMap(); KEEP.v = -1; } }
  // mirrorPremFlat(scene, list): the airfield's flat groups (render_premises marks them userData.mirFlatOut) hidden, each pushed on the capture's own list
  function mirrorPremFlat(scene, list) { const ch = scene.children; for (let i = 0; i < ch.length; i++) { const r = ch[i]; if (r.name !== 'premises') continue;
    for (const o of r.children) if (o.userData.mirFlatOut && o.visible) { o.visible = false; list.push(o); MIR.premN++; } } }
  const MIR_ROCK = /^rocks:/;   // (ROCKS OUT OF A LAKE'S CAPTURE, HIGH)
  // lakesRect(camera, quads, T): the screen's rectangle (NDC) of the lakes within reach of the plane T, null when none is in view
  // (all: an array that takes each lake's own rectangle - PER LAKE, below)
  function lakesRect(camera, quads, T, all, G) {
    const A = camera.projectionMatrix.elements, B = camera.matrixWorldInverse.elements, V = [];
    for (let c = 0; c < 4; c++) for (const q of [0, 1, 3]) V.push(A[q] * B[c * 4] + A[4 + q] * B[c * 4 + 1] + A[8 + q] * B[c * 4 + 2] + A[12 + q] * B[c * 4 + 3]);   // (x, y, w) by column
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const SIDE = [p => p[2] - 0.2, p => G * p[2] + p[0], p => G * p[2] - p[0], p => G * p[2] + p[1], p => G * p[2] - p[1]];   // (the capture's own frame, G wider than the screen: a kept one is read while the eye turns)
    for (const q of quads) { if (Math.abs(q.y - T) >= OWN_M) continue;
      let a = [[q.x0, q.z0], [q.x1, q.z0], [q.x1, q.z1], [q.x0, q.z1]].map(([x, z]) => [0, 1, 2].map(r => V[r] * x + V[3 + r] * q.y + V[6 + r] * z + V[9 + r]));
      for (const f of SIDE) { const b = [];   // (clipped to the frame, the near side first)
        for (let i = 0; i < a.length; i++) { const p = a[i], n = a[(i + 1) % a.length], d = f(p), e = f(n); if (d >= 0) b.push(p); if ((d >= 0) !== (e >= 0)) { const t = d / (d - e); b.push([p[0] + (n[0] - p[0]) * t, p[1] + (n[1] - p[1]) * t, p[2] + (n[2] - p[2]) * t]); } }
        a = b; if (!a.length) break; }
      if (!a.length) continue;
      let a0 = Infinity, b0 = Infinity, a1 = -Infinity, b1 = -Infinity;
      for (const p of a) { const x = p[0] / p[2], y = p[1] / p[2]; a0 = Math.min(a0, x); a1 = Math.max(a1, x); b0 = Math.min(b0, y); b1 = Math.max(b1, y); }
      if (all) all.push([a0, b0, a1, b1]); x0 = Math.min(x0, a0); x1 = Math.max(x1, a1); y0 = Math.min(y0, b0); y1 = Math.max(y1, b1); }
    return x1 >= x0 ? [x0, y0, x1, y1] : null;
  }
  // mirrorRect(camera, waterY, G): {R, all} - the part of the capture that is ever read, in its own NDC (R, null: the whole of it), and each lake's own
  function mirrorRect(camera, waterY, G) {
    const lakesOnly = OWN.quads && Math.abs(waterY - MIR.seaY) >= OWN_M && !(MIR.own ? seen.mask & 8 : true);   // (the bodies seen: none of them a river's)
    const all = MIR.perLake ? [] : null, R = lakesOnly ? lakesRect(camera, OWN.quads, waterY, all, G) : null; if (!R) return { R: null, all: null };
    const mx = 0.12 / Math.max(1, camera.aspect) + 0.02, wide = R => [(R[0] - mx) / G, (R[1] - 0.12) / G, (R[2] + mx) / G, (R[3] + 0.12) / G];   // the capture's NDC is the frame's / G
    return { R: wide(R), all: all && all.length && all.length <= 8 ? all.map(wide) : null };
  }
  // mirrorCensus (MEASURING BUILD meas-5, never for a ready): what this capture will draw, by kind (a mesh's name up to ':' '#' or a space; nameless: its
  // parent's), meshes and triangles (an instanced set: x its count) - the flat list when there is one, the scene's visible tree otherwise; culled = mask 0
  function mirrorCensus(scene, eyeAgl, lake) {
    const K = {}; let n = 0, t = 0; const kind = o => { let nm = o.name, p = o.parent; while (!nm && p) { nm = p.name; p = p.parent; }   // (meas-6: the nearest named ancestor; none = the material's and geometry's types)
      if (!nm) { const m = Array.isArray(o.material) ? o.material[0] : o.material; nm = '?' + (m && (m.name || m.type) || '') + '/' + (o.geometry && o.geometry.type || '') + (o.userData && o.userData.patch != null ? '/patch' : ''); return nm; }
      const i = nm.search(/[:#\s]/); return i > 0 ? nm.slice(0, i) : nm; };
    const add = o => { if (!o.isMesh || !o.visible || !o.layers.mask) return; const g = o.geometry; if (!g) return; const tc = (g.index ? g.index.count : (g.attributes.position ? g.attributes.position.count : 0)) / 3 * (o.isInstancedMesh ? o.count : 1);
      const k = kind(o), e = K[k] || (K[k] = [0, 0]); e[0]++; e[1] += tc; n++; t += tc; };
    if (MIR_FL.length) for (const r of MIR_FL) r.traverseVisible(add); else scene.traverseVisible(add);
    const top = Object.entries(K).sort((a, b) => b[1][1] - a[1][1]).slice(0, 14).map(([k, v]) => [k, v[0], Math.round(v[1])]);
    MIR.censusLast = { agl: +eyeAgl.toFixed(1), lake, n, tris: Math.round(t), top, flat: !!MIR.premFlat, rocks: !!MIR.rockNow, culled: MIR.culled.slice() }; }
  function mirrorCull(scene, camera, mc, waterY, G, h, RB) {
    const t0 = performance.now(), N = MIR.culled; N[0] = N[1] = N[2] = N[3] = N[4] = 0; CULLED.length = 0; mirrorFlatKinds();
    if (!RB) RB = mirrorRect(camera, waterY, G); const R = RB.R; let L = null;
    if (R) {
      const A = mc.projectionMatrix.elements, B = mc.matrixWorldInverse.elements, at = (r, c) => A[r] * B[c * 4] + A[4 + r] * B[c * 4 + 1] + A[8 + r] * B[c * 4 + 2] + A[12 + r] * B[c * 4 + 3];
      const plane = (r, s, k) => { const p = [0, 1, 2, 3].map(c => s * (at(r, c) - k * at(3, c))), l = Math.hypot(p[0], p[1], p[2]) || 1; return p.map(v => v / l); };
      const cone = R => [plane(0, 1, R[0]), plane(0, -1, R[2]), plane(1, 1, R[1]), plane(1, -1, R[3])];
      // PER LAKE (A0, 20 Dec): two ponds at the two sides of the picture made one cone with everything between them in it - each has its own now, and
      // a thing outside every one of them is out (over 8 lakes in view: the one cone round them all)
      L = RB.all ? RB.all.map(cone) : [cone(R)]; }
    // THE AEROPLANE'S PARTS are never frustum-culled by three (their skins move): here each is judged by its own sphere + 4 m, so an aeroplane that
    // no pond can show costs the capture nothing (112 draws). Without a cone (a river, the sea) they all stay, as before
    const GP = MIR.plainG && scene.userData && typeof scene.userData.groundMirPlain === 'function' ? scene.userData.groundMirPlain : null; if (GP) MIR.plainN++;   // (THE MIRROR'S PLAIN GROUND)
    const craftOn = !!((L && MIR.perLake) || MIR.cut), KP = MIR.keep && MIR.flat && MIR.matOnce && !(MIR.keepOff > 0 && MIR.keepOff--) ? keepList(scene) : null;   // (THE KEPT LIST: the aeroplane's mark kept with it)
    const CRAFT = craftOn && (!KP || MIR.keepCheck) ? new Set() : null;   // (MIRROR CUT: the aeroplane's parts get a size test, below)
    if (CRAFT) for (const c of scene.children) if (/^craft/.test(c.name || '')) c.traverse(o => { if (o.isMesh) CRAFT.add(o); });
    const e0 = mc.matrixWorld.elements, cx = e0[12], cy = e0[13], cz = e0[14], foc = h / 2 / Math.tan(Math.PI / 360 * mc.fov), out = (o, k) => { CULLED.push(o, o.layers.mask); o.layers.mask = 0; N[k]++; };
    // (WS-575, 23 Dec: the cull ran 2.1 ms a capture over ~1 150 meshes, every frame low over the sea. The same tests, the names' two
    // regexes kept per mesh (MIR_KIND, again when the name changes) and no Math.hypot: the culled set is unchanged)
    const visit = (o, K, own0) => { if (MIR.matOnce && (o.isMesh || o.isPoints || o.isLine || o.isSprite) && !MIR_SEEN.has(o)) { MIR_SEEN.add(o); o.updateWorldMatrix(true, false); }   // (MATRIX ONCE, below)
      if (!o.isMesh || !o.layers.mask) return; N[0]++;
      if (GP && !Array.isArray(o.material)) { const tw = GP(o.material); if (tw) { SWAPPED.push(o, o.material, o.receiveShadow); o.material = tw; o.receiveShadow = false; MIR.plainSw++; } }   // (THE MIRROR'S PLAIN GROUND)
      if (!K) K = mirKind(o); else if (K.n !== o.name) Object.assign(K, mirKindOf(o));   // (THE KEPT LIST hands its own K: the same object as MIR_KIND's)
      if (K.flat) return out(o, 1);
      if (MIR.cut && K.cut) return out(o, 4);   // (MIRROR CUT)
      if (MIR.impTrees && o.userData.tree3d) { MIR.impN++; return out(o, 4); }   // (IMPOSTOR TREES: a 3D tree's mesh out of the capture; its far picture stands in)
      if (MIR.rockNow && (MIR_ROCK.test(o.name) || (o.parent && o.parent.name === 'rock-ring'))) { MIR.rockN++; return out(o, 4); }   // (ROCKS OUT OF A LAKE'S CAPTURE, HIGH: tested only while on)
      const own = own0 === undefined ? CRAFT && CRAFT.has(o) : own0; if (own && MIR.craftHull && PROTO.hull) return out(o, 4);   // (PLANE EVERY FRAME + SOFT STRENGTH: the hull's capture is the aeroplane's only reflection - never a second, stronger copy in the mirror)
      if (!o.frustumCulled && !own) return;
      const s = o.boundingSphere || (o.isInstancedMesh || o.isBatchedMesh || !o.geometry ? null : o.geometry.boundingSphere); if (!s) return;
      const e = o.matrixWorld.elements, c = s.center, x = e[0] * c.x + e[4] * c.y + e[8] * c.z + e[12], y = e[1] * c.x + e[5] * c.y + e[9] * c.z + e[13], z = e[2] * c.x + e[6] * c.y + e[10] * c.z + e[14];
      const r = (own ? 4 : 0) + s.radius * Math.sqrt(Math.max(e[0] * e[0] + e[1] * e[1] + e[2] * e[2], e[4] * e[4] + e[5] * e[5] + e[6] * e[6], e[8] * e[8] + e[9] * e[9] + e[10] * e[10]));
      if (L && L.every(C => C.some(p => p[0] * x + p[1] * y + p[2] * z + p[3] < -r))) return out(o, 2);
      if (!o.frustumCulled) { if (own && MIR.cut) { const dx = x - cx, dy = y - cy, dz = z - cz; if ((r - 4) * foc < MIR.cutCraftPx * Math.max(0.1, Math.sqrt(dx * dx + dy * dy + dz * dz))) out(o, 4); } return; }   // (MIRROR CUT: the aeroplane's small parts)
      const dx = x - cx, dy = y - cy, dz = z - cz, d = Math.sqrt(dx * dx + dy * dy + dz * dz), thin = K.thin;
      if ((thin ? MIR.thinR : r) * foc < (MIR.cut ? Math.max(MIR.smallPx, MIR.cutPx) : MIR.smallPx) * Math.max(0.1, thin ? d - r : d)) out(o, 3); };
    MIR_FL.length = 0;
    if (KP) { MIR.flatE = keepWalk(scene, KP, visit, mc.layers, craftOn).length; MIR.keepN++;   // (THE KEPT LIST)
      if (MIR.keepCheck) {   // (the walk after the list: the same culled set, the same entries in the same order - else keepBad, and the walk's own result stands)
        const fa = MIR_FL.slice(), ca = []; for (let i = 0; i < CULLED.length; i += 2) ca.push(CULLED[i]); const na = N.slice(0, 5);
        mirrorUncull(); N[0] = N[1] = N[2] = N[3] = N[4] = 0; mirrorFlatList(scene, visit, mc.layers); MIR.flatE = MIR_FL.length;
        let bad = fa.length !== MIR_FL.length || ca.length * 2 !== CULLED.length; for (let i = 0; !bad && i < fa.length; i++) bad = fa[i] !== MIR_FL[i]; for (let i = 0; !bad && i < ca.length; i++) bad = ca[i] !== CULLED[2 * i];
        if (bad) { MIR.keepBad++; MIR.keepLast = { fl: [fa.length, MIR_FL.length], cu: [ca.length, CULLED.length / 2], n: [na, N.slice(0, 5)] }; KEEP.v = -1; } } }
    else if (MIR.flat && MIR.matOnce) MIR.flatE = mirrorFlatList(scene, visit, mc.layers).length;   // (MIRROR FLAT LIST)
    else scene.traverseVisible(visit);
    MIR.cullMs = performance.now() - t0;
    return R;
  }
  function mirrorUncull() { for (let i = 0; i < CULLED.length; i += 2) CULLED[i].layers.mask = CULLED[i + 1]; CULLED.length = 0;
    for (let i = 0; i < SWAPPED.length; i += 3) { SWAPPED[i].material = SWAPPED[i + 1]; SWAPPED[i].receiveShadow = SWAPPED[i + 2]; } SWAPPED.length = 0; }   // (THE MIRROR'S PLAIN GROUND: the frame's own materials back)
  const SWAPPED = [];
  // MIRROR FLAT LIST (WS-575): flatWalk(o, visit, L, inE) - traverseVisible's own walk (the node, then its children, a hidden one and all under it skipped),
  // visit() on each node as before; and the list of what three's walk would start a draw at (its projectObject): an outermost mesh / points / line / sprite on
  // the layers L AFTER the cull had its say (a culled one is no entry: its children are walked for their own), a light, an LOD (three switches it for the mirror's
  // eye, as before) and a group with a renderOrder of its own (three hands that to every child) - each WHOLE, three walking under it as it did
  const MIR_FL = [];
  function flatWalk(o, visit, L, inE) {
    if (o.visible === false) return;
    visit(o);
    const e = !inE && (o.isLight || o.isLOD || (o.isGroup && o.renderOrder !== 0) || ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.layers.test(L)));
    if (e) MIR_FL.push(o);
    const ch = o.children; for (let i = 0; i < ch.length; i++) flatWalk(ch[i], visit, L, inE || e);
  }
  // mirrorFlatList(scene, visit, L): the walk from the scene (never an entry itself), the list filled anew
  function mirrorFlatList(scene, visit, L) { MIR_FL.length = 0; if (scene.visible !== false) { visit(scene); const ch = scene.children; for (let i = 0; i < ch.length; i++) flatWalk(ch[i], visit, L, false); } return MIR_FL; }
  // THE KEPT LIST (cut (a), MIR.keep above): mirKind(o) - a mesh's name tests, kept per mesh (MIR_KIND) and again when its name changes
  // IMPOSTOR TREES: the trees' near edge, the uniform every tree material reads (render_world uNear, published as WORLD.treeLod.near); null without a world
  function mirrorTreeNear() { const W = typeof window !== 'undefined' ? window.WORLD : null, T = W && W.treeLod && W.treeLod.near; return T && typeof T.value === 'number' ? T : null; }
  function mirKindOf(o) { return { n: o.name, flat: MIR_FLAT.test(o.name), thin: MIR_THIN.test(o.name), cut: MIR_CUT.test(o.name) || !!o.userData.rwyLight }; }
  function mirKind(o) { let K = MIR_KIND.get(o); if (!K || K.n !== o.name) MIR_KIND.set(o, K = mirKindOf(o)); return K; }
  // keepHook(scene): anything added to or taken from ANY object moves KEEP_V.v (three's Object3D add / remove: attach, clear and removeFromParent go
  // through them) - installed once, on the prototype that owns `add`
  const KEEP_V = { v: 0, on: false }, KEEP = { v: -1, scene: null, n0: -1, caps: 0, win: 0, winB: 0, o: [], d: [], sk: [], k: [], own: [] };
  function keepHook(scene) {
    if (KEEP_V.on) return; KEEP_V.on = true; let P = scene; while (P && !Object.prototype.hasOwnProperty.call(P, 'add')) P = Object.getPrototypeOf(P); if (!P) return;
    for (const k of ['add', 'remove']) { const f0 = P[k]; if (typeof f0 !== 'function') continue; P[k] = function () { KEEP_V.v++; return f0.apply(this, arguments); }; }
  }
  // keepList(scene): the tree in flatWalk's order - o (the node), d (its depth under the scene), sk (the index past its subtree), k (a mesh's kind), own (1: a mesh
  // of a top-level 'craft' child) - built again when the tree changed (KEEP_V), the scene's own count changed (a push past add), or every keepEvery captures
  function keepList(scene) {
    keepHook(scene);
    if (++KEEP.win >= 32) { if (KEEP.winB > MIR.keepThrash) MIR.keepOff = 300; KEEP.win = KEEP.winB = 0; }   // (a tree that changes every capture: the walk for 300)
    if (KEEP.scene === scene && KEEP.v === KEEP_V.v && KEEP.n0 === scene.children.length && ++KEEP.caps < MIR.keepEvery) return KEEP;
    const O = KEEP.o, D = KEEP.d, SK = KEEP.sk, KD = KEEP.k, OW = KEEP.own; O.length = D.length = SK.length = KD.length = OW.length = 0;
    const walk = (o, d, own) => { const i = O.length; O.push(o); D.push(d); SK.push(0); KD.push(o.isMesh ? mirKind(o) : null); OW.push(own && o.isMesh ? 1 : 0);
      const ch = o.children; for (let j = 0; j < ch.length; j++) walk(ch[j], d + 1, own); SK[i] = O.length; };
    const ch = scene.children; for (let j = 0; j < ch.length; j++) walk(ch[j], 0, /^craft/.test(ch[j].name || ''));
    KEEP.scene = scene; KEEP.v = KEEP_V.v; KEEP.n0 = ch.length; KEEP.caps = 0; KEEP.winB++; MIR.keepB++;
    return KEEP;
  }
  // keepWalk(scene, KP, visit, L, craftOn): flatWalk over the kept list - a hidden node and its subtree skipped (by index), visit() on each node, an entry
  // where flatWalk makes one (none under an entry) - MIR_FL filled anew, as mirrorFlatList fills it
  function keepWalk(scene, KP, visit, L, craftOn) {
    MIR_FL.length = 0; if (scene.visible === false) return MIR_FL; visit(scene);
    const O = KP.o, D = KP.d, SK = KP.sk, KD = KP.k, OW = KP.own, n = O.length; let inE = -1;
    for (let i = 0; i < n;) { const o = O[i], d = D[i]; if (inE >= 0 && d <= inE) inE = -1;
      if (o.visible === false) { i = SK[i]; continue; }
      visit(o, KD[i], craftOn && OW[i] === 1);
      if (inE < 0 && (o.isLight || o.isLOD || (o.isGroup && o.renderOrder !== 0) || ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.layers.test(L)))) { MIR_FL.push(o); inE = d; }
      i++; }
    return MIR_FL;
  }
  // mirrorUnflat(scene, kids, n0): the scene's own children back after the capture's draw. Nothing in a draw adds to or takes from the scene (its hooks were
  // read, 24 Dec); should one ever add (scene.add pushes on the list), its child is kept, and one taken away (parent no longer the scene) is dropped
  function mirrorUnflat(scene, kids, n0) {
    scene.children = kids;
    if (MIR_FL.length !== n0) { for (const o of MIR_FL) if (o.parent === scene && kids.indexOf(o) < 0) kids.push(o); for (let i = kids.length; i--;) if (kids[i].parent !== scene) kids.splice(i, 1); }
    MIR_FL.length = 0;
  }
  // obliqueClip(THREE, mc, waterY, RZ): mc's near plane made the water plane y = waterY (Lengyel; three's Reflector), so
  // nothing under the water is captured. (G650) Lengyel's form is for OpenGL's [-1, 1] clip: under the reversed buffer the
  // matrix is first made the OpenGL one (the same frustum, reversedDepth false), bent, then taken to reversed [0, 1]
  // exactly as three does it - the depth row becomes (w - z) / 2: the clip plane lands at depth 1 (the reversed near) and
  // the far corner at 0. GATE SHADOWSKY projects points through it.
  function obliqueClip(THREE, mc, waterY, RZ) {
    const P = mc.projectionMatrix, n = mirrorTmp.n || (mirrorTmp.n = new THREE.Vector4()), pl = mirrorTmp.pl || (mirrorTmp.pl = new THREE.Plane()), qv = mirrorTmp.qv || (mirrorTmp.qv = new THREE.Vector4());
    mirrorTmp.pn = mirrorTmp.pn || new THREE.Vector3(0, 1, 0); mirrorTmp.pp = mirrorTmp.pp || new THREE.Vector3(); mirrorTmp.pp.set(0, waterY, 0);
    pl.setFromNormalAndCoplanarPoint(mirrorTmp.pn, mirrorTmp.pp);
    pl.applyMatrix4(mc.matrixWorldInverse);
    n.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant);
    if (RZ) P.makePerspective(...perspBounds(mc), mc.near, mc.far, THREE.WebGLCoordinateSystem, false);
    const e = P.elements;
    qv.x = (Math.sign(n.x) + e[8]) / e[0]; qv.y = (Math.sign(n.y) + e[9]) / e[5]; qv.z = -1.0; qv.w = (1.0 + e[10]) / e[14];
    n.multiplyScalar(2.0 / n.dot(qv));
    e[2] = n.x; e[6] = n.y; e[10] = n.z + 1.0; e[14] = n.w;
    if (RZ) for (const c of [0, 4, 8, 12]) e[c + 2] = 0.5 * e[c + 3] - 0.5 * e[c + 2];
    mc.projectionMatrixInverse.copy(P).invert();
    return P;
  }
  // perspBounds(cam): the frustum's left, right, top, bottom at its near plane, as PerspectiveCamera.updateProjectionMatrix makes them (no view offset, no film offset - the mirror camera has neither)
  function perspBounds(cam) {
    let top = cam.near * Math.tan(Math.PI / 180 * 0.5 * cam.fov) / cam.zoom, h = 2 * top, w = cam.aspect * h, left = -0.5 * w;
    // (G2831) a view offset (setViewOffset: the hull capture's scissor) narrows the frustum exactly as
    // PerspectiveCamera.updateProjectionMatrix does - Lengyel's clip must bend THAT frustum
    const v = cam.view;
    if (v && v.enabled) { left += v.offsetX * w / v.fullWidth; top -= v.offsetY * h / v.fullHeight; w *= v.width / v.fullWidth; h *= v.height / v.fullHeight; }
    return [left, left + w, top, top - h];
  }
  function mirrorOff() { MIR.on = false; MIR.last = null; MIR.part = null; MIR.plane = MIR.planeT = null; MIR.eyePrev = null; OWN.prev = null; MIR.ownOff = false; if (U) U.uWMirror4.value.x = 0; }

  // ---- THE AIRCRAFT'S OWN REFLECTION (G2831, prototype b - ?wrefl=b / bc) ---------------------------------------------
  // The user (13 Oct): "all coastal screenshots are at risk of looking wrong without it". A second, tiny planar capture: the
  // mirrored eye (as the mirror's), the frustum narrowed by setViewOffset to the aircraft's rectangle as THAT eye sees it (+
  // a margin), the scene drawn with every top-level object hidden but the aircraft and the lights - alpha 0 around the hull,
  // so the shader keeps the sky (or the lake's mirror) there. Weighted by the aircraft's height over the water (full under
  // nearAgl, gone by farAgl: a speck the wind smears out) and, per pixel, by (1 - roughness)^2.
  const HULL = { res: 1, margin: 0.12, nearAgl: 30, farAgl: 200, perturb: 0.15, lod: 5.0, maxPx: 2048,   // (PLANE EVERY FRAME: res 1, maxPx 2048 - was 0.5 / 1024)
    w: 0, on: false, ms: 0, calls: 0, rt: null, cam: null, r: 0, rAt: -1e9, c: null, overBox: false, dry: 0, behind: 0 };
  if (!MIR.craftHull) { HULL.res = 0.5; HULL.maxPx = 1024; }   // (?mirhullcraft=0: the hull capture as before PLANE EVERY FRAME)
  // WS-730 THE HULL WHERE WATER IS DRAWN (A0 28 Dec: the aeroplane's own capture drew whenever the aeroplane was low and near water - on the grass beside a
  // pond, behind a bank, the seat's whole frame). CLIP (ON BY DEFAULT, ?hullclip=0 = before): over a lake its rectangle is cut to the lakes at its level
  // on the screen this frame (lakesRect, the mirror's own, + the ripples' margin mirrorRect gives) - none in view, no capture (nolake); the shader reads
  // the target only inside it, so nothing a lake can show is lost. SEEN (OFF, ?hullseen=1, for the user's stills): no capture after 3 answered frames whose
  // water queries saw none of the hull's body (the sea, the lakes, a river) - the answers come a frame or three late, so a reflection coming back may show
  // its last capture for those frames
  { const S = typeof location !== 'undefined' ? (location.search || '') : ''; HULL.clip = !/[?&]hullclip=0(?:&|$)/.test(S); HULL.seenSkip = /[?&]hullseen=1(?:&|$)/.test(S);
    HULL.nolake = 0; HULL.clipped = 0; HULL.unseen = 0; HULL.unseenRun = 0; HULL.why = '';
    // THE HULL'S OWN LIST (A0 28 Dec, the aeroplane's own capture cut, part 1: matrices reused; ?hullmat=0 = before): three's render walked every matrix
    // of the scene for this capture (scene.updateMatrixWorld: hidden objects too - the hiding only stops the draw), ~the main pass's own walk (2.9 ms at
    // the sea) a second time each frame. The capture now draws from its own short list (the aeroplane and the lights, in the scene's order) with the
    // scene's walk off; the aeroplane and each light are walked here as the scene's walk would (unforced, each auto-updating child), a light's target
    // where it hangs - so the same matrices as before, and nothing else needs one: it is not drawn
    HULL.matOnce = !/[?&]hullmat=0(?:&|$)/.test(S); HULL.list = []; HULL.listN = 0; }
  function hullUnseen(waterY) {
    if (!seenOk() || seenDoubt()) { HULL.unseenRun = 0; return false; }
    if (seen.mask & ((Math.abs(waterY - MIR.seaY) < OWN_M ? 1 : 6) | 8)) { HULL.unseenRun = 0; return false; }
    return ++HULL.unseenRun >= 3;
  }
  // hullClip(camera, waterY, size, r): r = [x0, y0, x1, y1] in the frame's pixels, cut to the lakes at waterY on the screen; null: none in view
  function hullClip(camera, waterY, size, r) {
    const all = []; if (!lakesRect(camera, OWN.quads, waterY, all, 1)) return null;
    const mxN = 0.12 / Math.max(1, camera.aspect) + 0.02; let a0 = 1e9, b0 = 1e9, a1 = -1e9, b1 = -1e9;
    for (const q of all) { const u0 = Math.max(r[0], Math.floor(((q[0] - mxN) * 0.5 + 0.5) * size.x)), u1 = Math.min(r[2], Math.ceil(((q[2] + mxN) * 0.5 + 0.5) * size.x));
      const v0 = Math.max(r[1], Math.floor((0.5 - (q[3] + 0.12) * 0.5) * size.y)), v1 = Math.min(r[3], Math.ceil((0.5 - (q[1] - 0.12) * 0.5) * size.y));
      if (u1 - u0 >= 2 && v1 - v0 >= 2) { a0 = Math.min(a0, u0); a1 = Math.max(a1, u1); b0 = Math.min(b0, v0); b1 = Math.max(b1, v1); } }
    return a1 > a0 ? [a0, b0, a1, b1] : null;
  }
  const hullTmp = {};
  const hullUnder = (o, root) => { for (let p = o.parent; p; p = p.parent) if (p === root) return true; return false; };   // (THE HULL'S OWN LIST: a light's target inside the aeroplane is walked with it)
  function hullOff() { HULL.on = false; HULL.w = 0; if (U && U.uWHull4) U.uWHull4.value.x = 0; }
  // HULL-OVER (perf lead, 16 Dec 2026; ?hullover=0 as before): IS THERE WATER WHERE THE REFLECTION WOULD LIE? waterY comes from waterDrawY, which
  // answers for a lake's whole bounding box: at The Pass (dry land, 177 m over a lake's level) the pilot's seat drew the aeroplane again every
  // frame, 7 ms, for a reflection no pixel could show. The spot that mirrors a point of the aeroplane lies on the straight line, seen from above,
  // from the eye to that point: so the drawn water is asked along it, over the aeroplane's width, and all round it. One yes is enough
  function hullWet(at, ex, ez, cx, cz, r) {
    let dx = cx - ex, dz = cz - ez; const d = Math.hypot(dx, dz), n = Math.max(1, Math.min(48, Math.ceil(d / 10)));
    if (d > 1e-6) { dx /= d; dz /= d; } else { dx = 1; dz = 0; }
    for (let i = 0; i <= n; i++) { const t = d * i / n, x = ex + dx * t, z = ez + dz * t, s = r * i / n;
      if (at(x, z) || at(x - dz * s, z + dx * s) || at(x + dz * s, z - dx * s)) return true; }
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; if (at(cx + r * Math.cos(a), cz + r * Math.sin(a))) return true; }
    return false;
  }
  function hullRender(THREE, renderer, scene, camera, waterY, root, opts) {
    opts = opts || {};
    if (!PROTO.hull || MIR.mode === 'off' || !U || !root || !root.parent || !(waterY !== null && waterY !== undefined && Number.isFinite(waterY))) { if (HULL.on) hullOff(); return false; }
    const t0 = performance.now();
    // the aircraft's sphere: its local box re-read every 2 s (a build can change), its centre every frame
    const M = opts.model || root;
    if (t0 - HULL.rAt > 2000 || !HULL.c) {
      // (G2836 fix) the AIRCRAFT's meshes only: the spray's batches ride the same group, never frustum-culled, their unused slots
      // parked at y = -1e4 - a box over them put the centre kilometres under the water (the weight read 1 at any height and the
      // rectangle took the whole frame: 2-12 ms of CPU in the 19 Oct ring study)
      const b = hullTmp.box || (hullTmp.box = new THREE.Box3()), mb = hullTmp.mb || (hullTmp.mb = new THREE.Box3()); b.makeEmpty();
      M.updateMatrixWorld(true);
      // (NIGHT-BRIGHT) THE SQUARE (the user 4 Nov, red circles on the reflections): every aircraft mesh is frustumCulled = false (app.js buildModel), so
      // G2836's filter left a stray 0.3 m part for the sphere: a 64 px capture of one piece of the plane, a hard rectangle on the water. The
      // box now reads the aeroplane's own group, and the centre rides it (the craft root stays at the origin)
      M.traverse(o => { if (!o.isMesh || !o.geometry) return;
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        mb.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld); if (mb.getSize(hullTmp.s2 || (hullTmp.s2 = new THREE.Vector3())).length() < 200) b.union(mb); });
      if (b.isEmpty()) { if (HULL.on) hullOff(); return false; }
      const c = b.getCenter(hullTmp.c || (hullTmp.c = new THREE.Vector3())); HULL.r = 0.5 * b.getSize(hullTmp.s || (hullTmp.s = new THREE.Vector3())).length();
      HULL.c = M.worldToLocal(c.clone()); HULL.rAt = t0;
    }
    const C = (hullTmp.cw || (hullTmp.cw = new THREE.Vector3())).copy(HULL.c); M.localToWorld(C);
    const agl = C.y - HULL.r * 0.3 - waterY;
    const w = agl <= HULL.nearAgl ? 1 : Math.max(0, 1 - (agl - HULL.nearAgl) / Math.max(1, HULL.farAgl - HULL.nearAgl));
    if (w <= 0.001 || camera.position.y - waterY <= 0.1) { if (HULL.on) hullOff(); return false; }
    if (opts.overAt && !HULL.overBox && !hullWet(opts.overAt, camera.position.x, camera.position.z, C.x, C.z, HULL.r)) { HULL.dry++; if (HULL.on) hullOff(); return false; }
    if (!HULL.cam) HULL.cam = new THREE.PerspectiveCamera();
    const mc = HULL.cam;
    if (typeof UI_LAYER !== 'undefined') UI_LAYER.blind(mc);
    const RZ = !!(renderer.capabilities && renderer.capabilities.reversedDepthBuffer);
    if (RZ) mc._reversedDepth = true;
    const pos = camera.position, q = camera.quaternion;
    const fwd = hullTmp.fwd || (hullTmp.fwd = new THREE.Vector3()), up = hullTmp.up || (hullTmp.up = new THREE.Vector3()), tgt = hullTmp.tgt || (hullTmp.tgt = new THREE.Vector3());
    camera.getWorldDirection(fwd); up.set(0, 1, 0).applyQuaternion(q);
    mc.position.set(pos.x, 2 * waterY - pos.y, pos.z);
    fwd.y = -fwd.y; up.y = -up.y;
    tgt.copy(mc.position).add(fwd); mc.up.copy(up); mc.lookAt(tgt);
    mc.fov = camera.fov; mc.aspect = camera.aspect; mc.near = camera.near; mc.far = camera.far; mc.clearViewOffset();
    mc.updateProjectionMatrix(); mc.updateMatrixWorld(true);
    // the rectangle: the sphere's box corners through the mirrored eye (no offset yet), in the frame's pixels
    const size = renderer.getDrawingBufferSize ? renderer.getDrawingBufferSize(hullTmp.v2 || (hullTmp.v2 = new THREE.Vector2())) : { x: 1920, y: 1080 };
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, behind = 0;
    const p = hullTmp.p || (hullTmp.p = new THREE.Vector3());
    for (let i = 0; i < 8; i++) {
      p.set(C.x + (i & 1 ? 1 : -1) * HULL.r, C.y + (i & 2 ? 1 : -1) * HULL.r, C.z + (i & 4 ? 1 : -1) * HULL.r);
      p.applyMatrix4(mc.matrixWorldInverse); if (p.z > -mc.near) { behind++; continue; }
      p.applyMatrix4(mc.projectionMatrix);
      const px = (p.x * 0.5 + 0.5) * size.x, py = (0.5 - p.y * 0.5) * size.y;
      x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
    }
    if (behind === 8 && !HULL.overBox) { HULL.behind++; if (HULL.on) hullOff(); return false; }   // (HULL-OVER: wholly behind the eye - it took the whole frame too)
    if (behind) { x0 = 0; y0 = 0; x1 = size.x; y1 = size.y; }   // the eye inside the sphere (the cockpit): the whole frame
    const mx = (x1 - x0) * HULL.margin, my = (y1 - y0) * HULL.margin;
    x0 = Math.max(0, Math.floor(x0 - mx)); y0 = Math.max(0, Math.floor(y0 - my)); x1 = Math.min(size.x, Math.ceil(x1 + mx)); y1 = Math.min(size.y, Math.ceil(y1 + my));
    if (x1 - x0 < 2 || y1 - y0 < 2) { if (HULL.on) hullOff(); return false; }   // the reflection is off the frame
    if (HULL.clip && OWN.quads && Math.abs(waterY - MIR.seaY) >= OWN_M) {   // (WS-730 CLIP: the lakes at its level on the screen)
      const k = hullClip(camera, waterY, size, [x0, y0, x1, y1]); if (!k) { HULL.nolake++; if (HULL.on) hullOff(); HULL.why = 'nolake'; return false; }
      if (k[2] - k[0] < x1 - x0 || k[3] - k[1] < y1 - y0) HULL.clipped++; x0 = k[0]; y0 = k[1]; x1 = k[2]; y1 = k[3]; }
    if (HULL.seenSkip && hullUnseen(waterY)) { HULL.unseen++; if (HULL.on) hullOff(); HULL.why = 'unseen'; return false; }   // (WS-730 SEEN)
    mc.setViewOffset(size.x, size.y, x0, y0, x1 - x0, y1 - y0);   // (updates the projection: the frustum is the rectangle's)
    mc.updateMatrixWorld(true);
    // the target: the rectangle at HULL.res, grown in steps of 64 px (never re-made every frame)
    const tw = Math.min(HULL.maxPx, Math.max(64, Math.ceil((x1 - x0) * HULL.res / 64) * 64)), th = Math.min(HULL.maxPx, Math.max(64, Math.ceil((y1 - y0) * HULL.res / 64) * 64));
    if (!HULL.rt || HULL.rt.width < tw || HULL.rt.height < th || HULL.rt.width > 2 * tw + 64 || HULL.rt.height > 2 * th + 64) {
      if (HULL.rt) HULL.rt.dispose();
      HULL.rt = new THREE.WebGLRenderTarget(tw, th, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: true, stencilBuffer: false, samples: 0 });
      HULL.rt.texture.wrapS = HULL.rt.texture.wrapT = THREE.ClampToEdgeWrapping; HULL.rt.texture.name = 'water hull reflection';
    }
    obliqueClip(THREE, mc, waterY, RZ);
    // the scene down to the aircraft and the lights (the sky dome rides the camera, a scene child: hidden with it)
    const hidden = [], once = !!HULL.matOnce, kids = once ? scene.children : null, HL = HULL.list || (HULL.list = []);
    if (once) { HL.length = 0; for (const o of kids) if (o === root || o.isLight) HL.push(o);   // (THE HULL'S OWN LIST: the scene's walk, for these alone)
      for (const o of HL) { if (o.matrixWorldAutoUpdate !== false) o.updateMatrixWorld(); const t = o.isLight && o.target;
        if (t && t.parent && t.parent !== scene && HL.indexOf(t) < 0 && !hullUnder(t, root)) t.updateWorldMatrix(true, false);
        else if (t && t.parent === scene && HL.indexOf(t) < 0 && t.matrixWorldAutoUpdate !== false) t.updateMatrixWorld(); } }
    else for (const o of scene.children) if (o !== root && o.visible && !o.isLight) { o.visible = false; hidden.push(o); }
    for (const m of (opts.hideMaterials || [])) if (m && m.visible !== false) { m.visible = false; hidden.push(m); }
    const prevT = renderer.getRenderTarget(), ac = renderer.autoClear, sm = renderer.shadowMap.autoUpdate;
    const cc = renderer.getClearColor(hullTmp.cc || (hullTmp.cc = new THREE.Color())), ca = renderer.getClearAlpha();
    const bg = scene.background; scene.background = null;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(HULL.rt); renderer.setClearColor(0x000000, 0); renderer.autoClear = false; renderer.clear();
    const mwa = scene.matrixWorldAutoUpdate, n0 = HL.length; if (once) { scene.children = HL; scene.matrixWorldAutoUpdate = false; HULL.listN++; }
    try { renderer.render(scene, mc); } finally {
      if (once) { scene.children = kids; scene.matrixWorldAutoUpdate = mwa;   // (a child added or taken away during the draw: kept as the scene has it)
        if (HL.length !== n0) { for (const o of HL) if (o.parent === scene && kids.indexOf(o) < 0) kids.push(o); for (let i = kids.length; i--;) if (kids[i].parent !== scene) kids.splice(i, 1); }
        HL.length = 0; }
      HULL.calls = renderer.info && renderer.info.render ? renderer.info.render.calls : 0;
      scene.background = bg;
      renderer.setClearColor(cc, ca); renderer.setRenderTarget(prevT); renderer.autoClear = ac; renderer.shadowMap.autoUpdate = sm;
      for (const o of hidden) o.visible = true;
    }
    U.uWHull.value = HULL.rt.texture;
    U.uWHullVP.value.multiplyMatrices(mc.projectionMatrix, mc.matrixWorldInverse);
    U.uWHull4.value.set(w, HULL.perturb, HULL.lod, waterY);
    HULL.w = w; HULL.on = true; HULL.ms = performance.now() - t0;
    return true;
  }

  // ---- THE GPU TIMER: the water's own draws, summed a frame (EXT_disjoint_timer_query_webgl2) ----
  // watch(mesh) puts a query round every draw of a water mesh; stats.gpuMs is the last frame's sum of the
  // queries that have come back (a query answers a few frames later). timer.on gates the cost (a query
  // a draw is not free); the perf rig switches it on, the game never does.
  const timer = { on: false, gl: null, ext: null, pending: [], frame: 0, issued: {} };
  const stats = { gpuMs: 0, draws: 0 };
  function watch(mesh, renderer, kind) {   // kind: 'sea', 'lakes', or anything else (ownBit)
    if (!timer.gl && renderer) { try { timer.gl = renderer.getContext(); timer.ext = timer.gl.getExtension('EXT_disjoint_timer_query_webgl2'); } catch (e) { timer.ext = null; } }
    let q = null, oq = null, ok = 8, ot = 0;
    // (G2830: the same hooks ask whether the draw left a pixel - THE WATER SEEN - while the mirror is live; one query of a
    // kind at a time, and the two kinds are different targets, so the timer and the occlusion nest freely)
    mesh.onBeforeRender = (r3, s3, c3, g3, m3, group) => {
      if ((MIR.mode === 'live' || MIR.mode === 'auto') && seenOk() && (seen.pending.length < SEEN_CAP && performance.now() - seen.pollT < SEEN_FRESH_MS || (seen.dropped++, false))) { const gl = timer.gl; oq = gl.createQuery(); ok = ownBit(kind, group); ot = MIR.own ? gl.ANY_SAMPLES_PASSED : gl.ANY_SAMPLES_PASSED_CONSERVATIVE; gl.beginQuery(ot, oq); }   // (?mirown: the exact answer)
      // (PERF-1 P1: the timer on the frames the flight recorder gives the subsystems - FLIGHT_REC.gpuMay)
      if (!timer.on || !timer.ext || !(typeof FLIGHT_REC === 'undefined' || !FLIGHT_REC.gpuMay || FLIGHT_REC.gpuMay())) return; q = timer.gl.createQuery(); timer.gl.beginQuery(timer.ext.TIME_ELAPSED_EXT, q); };
    mesh.onAfterRender = (r3, s3, c3, g3, m3, group) => {
      const ask = oq && DOTS_PROG && MIR.dots && MIR.own && m3 === mat && !!(seen.mask & 15);
      if (oq) { const gl = timer.gl; gl.endQuery(ot); seen.pending.push({ q: oq, f: seen.frame, k: ok }); seen.issued[seen.frame] = (seen.issued[seen.frame] || 0) + 1; oq = null; }
      if (ask) { const d = dotsGrid(r3, g3, m3, group); if (d) { seen.pending.push({ q: d, f: seen.frame, k: 16 }); seen.issued[seen.frame]++; } }
      if (!q) return; timer.gl.endQuery(timer.ext.TIME_ELAPSED_EXT); timer.pending.push({ q, f: timer.frame }); timer.issued[timer.frame] = (timer.issued[timer.frame] || 0) + 1; q = null; };
    return mesh;
  }
  // a frame's queries answer a few frames later, not all at once: a frame's sum is published only when
  // every query of that frame has come back
  function timerPoll() {
    timer.frame++;
    if (!timer.ext || !timer.pending.length) return;
    const gl = timer.gl, keep = [], done = {};
    for (const h of timer.pending) {
      if (gl.getQueryParameter(h.q, gl.QUERY_RESULT_AVAILABLE)) { const ms = gl.getParameter(timer.ext.GPU_DISJOINT_EXT) ? 0 : gl.getQueryParameter(h.q, gl.QUERY_RESULT) * 1e-6; gl.deleteQuery(h.q); (done[h.f] = done[h.f] || []).push(ms); }
      else keep.push(h);
    }
    timer.pending = keep;
    for (const f in done) { const all = timer.issued[f] || 0; const got = (timer.got = timer.got || {}); got[f] = (got[f] || []).concat(done[f]);
      if (got[f].length >= all) { stats.gpuMs = got[f].reduce((a, b) => a + b, 0); stats.draws = got[f].length; delete got[f]; delete timer.issued[f]; } }
  }

  // ---- THE MATERIAL --------------------------------------------------------------------------
  function make(THREE, opts) {
    T3 = THREE;
    if (mat) return mat;
    makeU(THREE);
    mat = new THREE.MeshPhysicalMaterial({ userData: { progOwner: 'water / sea / surface' },
      color: 0xffffff, roughness: 0.05, metalness: 0.0, ior: 1.333, specularIntensity: 1.0,
      transparent: true, depthWrite: true, side: THREE.DoubleSide, fog: true,
      envMapIntensity: (opts && opts.envMapIntensity != null) ? opts.envMapIntensity : 1.0,
    });
    mat.name = 'water';
    if (DOTS_PROG === null) DOTS_PROG = !!MIR.dots;
    if (DOTS_PROG) U.uWDots = { value: new THREE.Vector4() };   // (0 = the water's own draw)
    if (DOTS_PROG) mat.defines = Object.assign(mat.defines || {}, { W_DOTS: '' });   // (the grid's test under #ifdef W_DOTS: a define is in the program's cache key, nothing interpolated - GATE WATER)
    if (PROTO.hull) mat.defines = Object.assign(mat.defines || {}, { W_HULL: '' });   // (G2839: the default - its sampler fits the program: it linked and drew under ?wrefl=ring in every round)   // (G2831 prototype b: the hull's sampler and block exist only under ?wrefl=b / bc - the program's sampler budget)
    if (THREE.DataTexture) U.uWDetail.value = makeTile(THREE);
    U.uWDetailK.value.w = tile ? tile.userData.bake.w : 1;
    mat.onBeforeCompile = hook;   // through ATMO's accessor: the key is 'atmo.inject+' + this hook's source
    setTier(S.tier);
    setWind(IN.wind[0], IN.wind[1]); setSDF(IN.sdf, IN.grid && { x: IN.grid[0], y: IN.grid[1], z: IN.grid[2], w: IN.grid[3] }); setInteraction(IN.inter, IN.box[0], IN.box[1], IN.box[2]);
    setCalm(THREE, IN.calm);
    if (trains.length) setSea({ W: trains });
    return mat;
  }
  function material() { return mat; }
  // the vertex attribute: (body, wavy) on every vertex of a geometry
  function tag(THREE, geo, body, wavy) {
    const n = geo.attributes.position.count;
    const a = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { a[i * 2] = body; a[i * 2 + 1] = wavy ? 1 : 0; }
    geo.setAttribute('aWater', new THREE.Float32BufferAttribute(a, 2));
    return geo;
  }

  // ---- THE INPUTS ----------------------------------------------------------------------------
  function setTime(t) { T.t = t; T.set = true; }
  function time() { return T.t; }
  // the trains: packed when they change; the phases every frame (in double, reduced)
  function setSea(SEA) {
    const W = (SEA && SEA.W) || [];
    trains = W.slice(0, NTR).map(w => ({ A: w.A, k: w.k, om: w.om, dx: w.dx, dz: w.dz, ph: w.ph || 0, felt: w.felt !== false }));
    seaKey = trains.map(w => [w.A, w.k, w.om, w.dx, w.dz, w.ph].join(',')).join('|');
    if (!U) return;
    U.uWTrN.value = trains.length;
    trains.forEach((w, i) => { U.uWTrA.value[i].set(w.A, w.k, 0, 0); U.uWTrD.value[i].set(w.dx, w.dz, S.foldQ, w.felt ? 1 : 0); });
    let Lmax = 0; for (const w of trains) Lmax = Math.max(Lmax, TWO_PI / w.k);
    U.uWWave.value.y = Lmax || 20;
    let sAk2 = 0, Amax = 0; for (const w of trains) { sAk2 += w.A * w.k * w.A * w.k; Amax = Math.max(Amax, w.A); }
    U.uWFoam.value.x = S.foldQ * Math.sqrt(sAk2 / 2); U.uWFoam.value.z = Amax;
    U.uWWind.value.y = Math.log(TWO_PI / (Lmax || 20));
  }
  function seaChanged(SEA) {
    const W = (SEA && SEA.W) || [];
    if (W.length !== trains.length) return true;
    for (let i = 0; i < W.length; i++) { const a = W[i], b = trains[i]; if (a.A !== b.A || a.k !== b.k || a.om !== b.om || a.dx !== b.dx || a.dz !== b.dz || (a.ph || 0) !== b.ph || (a.felt !== false) !== b.felt) return true; }
    return false;
  }
  function setWind(U10, dir) {
    IN.wind = [Math.max(0, U10 || 0), dir || 0];
    if (!U) return;
    U.uWWind.value.x = IN.wind[0];
    U.uWFoam.value.y = Math.min(0.25, 3.84e-6 * Math.pow(IN.wind[0], 3.41));   // Monahan & O'Muircheartaigh's whitecap cover
    if (IN.wind[0] > 0.3) U.uWDir.value.set(Math.cos(IN.wind[1]), Math.sin(IN.wind[1]), 0, 0);
    // the detail band is the wind's: calm air, a glassy tile; the strength saturates by 8 m/s
    U.uWDetailK.value.z = S.detailK * Math.min(1, 0.12 + IN.wind[0] / 8);
  }
  function setSDF(tex, grid) {
    IN.sdf = tex || null; IN.grid = grid ? [grid.x, grid.y, grid.z, grid.w] : null;
    if (!U) return;
    U.uWSdf.value = IN.sdf; U.uWSdfOn.value = IN.sdf ? 1 : 0;
    if (IN.grid) U.uWGrid.value.set(IN.grid[0], IN.grid[1], IN.grid[2], IN.grid[3]);
  }
  // THE SHELTER (BAY-MIRROR): setCalm(THREE, field) - the world's calmField() ({ x0, z0, cell, w, h, calm: Uint8Array },
  // 28_island.js), the same bytes its waterH scales the felt trains by, as one R8 texture (linear, clamped: the cells'
  // centres are the texels' - the core's calmAt interpolates the same way) and, on the CPU, the ring's calm at the eye.
  // null: no shelter (the analytic world, the flat field) - uWCalmOn 0, the sea everywhere as it was
  const CALM = { field: null, tex: null };
  function calmAtCPU(x, z) {
    const S = CALM.field; if (!S) return 1;
    const u = Math.max(0, Math.min(S.w - 1, (x - S.x0) / S.cell - 0.5)), v = Math.max(0, Math.min(S.h - 1, (z - S.z0) / S.cell - 0.5));
    const i = Math.min(S.w - 2, Math.floor(u)), j = Math.min(S.h - 2, Math.floor(v)), fu = u - i, fv = v - j, q = j * S.w + i, A = S.calm;
    return ((A[q] * (1 - fu) + A[q + 1] * fu) * (1 - fv) + (A[q + S.w] * (1 - fu) + A[q + S.w + 1] * fu) * fv) / 255;
  }
  // the wind's ripple a bay keeps (the field's own dial: one number for the physics and the eye) and the wave factor on the CPU
  const calmRipple = () => CALM.field && CALM.field.dials && Number.isFinite(CALM.field.dials.ripple) ? CALM.field.dials.ripple : 1;
  function waveKCPU(x, z) { const c = calmAtCPU(x, z), r = calmRipple(); return c >= 1 ? 1 : r + (1 - r) * c; }
  function setCalm(THREE, field) {
    const F = field && field.calm && field.w > 1 && field.h > 1 ? field : null;
    IN.calm = F;
    if (CALM.field !== F) { if (CALM.tex) { CALM.tex.dispose(); CALM.tex = null; } CALM.field = F; }
    if (!U) return;
    if (F && !CALM.tex && THREE && THREE.DataTexture) {
      const t = new THREE.DataTexture(F.calm, F.w, F.h, THREE.RedFormat, THREE.UnsignedByteType);
      t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
      t.flipY = false; t.unpackAlignment = 1; t.needsUpdate = true; t.name = 'waterCalm';
      CALM.tex = t;
    }
    U.uWCalm.value = CALM.tex; U.uWCalmOn.value = F && CALM.tex ? 1 : 0;
    if (F) U.uWCalmG.value.set(F.x0, F.z0, 1 / (F.w * F.cell), 1 / (F.h * F.cell));
    U.uWRipple.value = F ? calmRipple() : 1;
  }
  // SUBMERGED BODIES (SWIMMERS, 15 Nov 2026): setSubmerged(owner, list) - each host (a runner of animals today, boats later)
  // hands its own list [{ x, y, z, r, ax, ay, az, h }] (centre, radius, unit axis, half-length; world metres), nearest
  // first, every frame it has any; an empty list or null clears that owner's. The nearest SUB_N over all owners go to the
  // shader (an owner that stops calling is dropped after a second). No body, uWSubN 0: the shader's branch costs nothing.
  const SUB_N = 12, SUB = new Map();
  function setSubmerged(owner, list) {
    if (!list || !list.length) SUB.delete(owner);
    else SUB.set(owner, { list, at: (typeof performance !== 'undefined' ? performance.now() : 0) });
    subPack();
  }
  function subPack() {
    if (!U) return;
    const now = typeof performance !== 'undefined' ? performance.now() : 0;
    let n = 0;
    for (const [k, e] of SUB) {
      if (now - e.at > 1000) { SUB.delete(k); continue; }
      for (const b of e.list) {
        if (n >= SUB_N) break;
        U.uWSubA.value[n].set(b.x, b.y, b.z, b.r);
        U.uWSubB.value[n].set(b.ax, b.ay, b.az, b.h);
        n++;
      }
    }
    U.uWSubN.value = n;
  }
  // THE SLICKS (SWIMMERS, 16 Nov): setSlicks(owner, list) - [{ x, z, r, k }] (centre, radius m, strength 0..1), the same
  // rules as setSubmerged: an owner's list every frame it has any, the first SLICK_N over all owners, dropped after a second.
  const SLICK_N = 6, SLK = new Map();
  function setSlicks(owner, list) {
    if (!list || !list.length) SLK.delete(owner);
    else SLK.set(owner, { list, at: (typeof performance !== 'undefined' ? performance.now() : 0) });
    slickPack();
  }
  function slickPack() {
    if (!U) return;
    const now = typeof performance !== 'undefined' ? performance.now() : 0;
    let n = 0;
    for (const [k, e] of SLK) {
      if (now - e.at > 1000) { SLK.delete(k); continue; }
      for (const b of e.list) {
        if (n >= SLICK_N) break;
        U.uWSlick.value[n].set(b.x, b.z, b.r, b.k);
        n++;
      }
    }
    U.uWSlickN.value = n;
  }
  // WS-181 THE DRY HULL: setHullMask(owner, table, T, Q, p) every frame a flying boat is drawn - table: { F, A } (32_hydro's
  // station table, the hull record's P.table: rows { x, yk, b, yc, bd, yd } in the hull's water frame), T: the hydro's
  // tetra (4 node indices, rec.tetra), Q: their hull-frame coordinates (rec.tetraLocal), p: the node positions (sim.p,
  // world); a null table clears that owner's. ONE hull (the flown aircraft's); dropped a second after its last call (frame()).
  // World -> hull frame is the tetra's own affine map, the one the hydro flies the hull by (tetraCtx), so the mask sits
  // where the water pushes. The table is resampled once per table to DRY_N even stations, raw rows (the gunwale's own bd,
  // not the flown max(b, bd): the drawn ring's). Between stations every number is a straight line. DRY.inset trims the
  // sides; the bottom's margin is the eye's (wDryIn): 0.75 of it up from outside, one down from aboard (GATE DRYHULL 6 and 7).
  // WS-181 (b) (10 Dec): THE BOTTOM IS THE DRAWN ONE, keel -> ridge (zr, yr) -> chine. As a straight V it passed the fluted
  // skin by up to 29 cm, and the sea was dropped OUTSIDE the hull: the backdrop showed beside the nose wheel. The ridge is
  // the row's RAW one (the hydro's fluteP is held under the chine). A row without one, on a table that has them (the
  // Petrel's five bow rows), takes the nearest ridged row's proportions: zr / b, and the rise over the chine's. IN THE MASK
  // ONLY: the table and the hydro are not touched. A table with no ridge at all keeps its straight V.
  const DRY_N = 16, DRY = { owner: null, at: 0, on: false, table: null, S: new Float32Array(DRY_N * 4), B: new Float32Array(DRY_N), R: new Float32Array(DRY_N * 2), x0: 0, idx: 0, inset: 0.02,   // (the inset agreed with * Planes 6 Dec: 2 cm off the table's sides)
    M: new Float64Array(12) };   // M: world -> hull frame, 3 rows of (a b c | t)
  function dryRidged(rows) {   // the rows with a ridge each (above); copies, the table stays as it is
    const bM = Math.max(...rows.map(r => r.b || 0));
    const has = rows.filter(r => r.zr != null && r.yr != null && r.b > 0.1 * bM && r.yc - r.yk > 1e-4);   // (a real section: the bow's tip, 7 mm wide, has a ridge whose proportions say nothing)
    return rows.map(r => {
      if (r.zr != null && r.yr != null) return r;
      let n = null; for (const q of has) if (!n || Math.abs(q.x - r.x) < Math.abs(n.x - r.x)) n = q;
      const kz = n ? n.zr / n.b : 0.5, ky = n ? (n.yr - n.yk) / (n.yc - n.yk) : 0.5;
      return Object.assign({}, r, { zr: kz * r.b, yr: r.yk + ky * (r.yc - r.yk) });
    });
  }
  function drySec(rows, x) {   // a raw row at x (32_hydro tableSection's stations and clamps, without its max(b, bd))
    const n = rows.length; let i = 0;
    if (x <= rows[0].x) i = 0; else if (x >= rows[n - 1].x) i = n - 2; else while (i + 2 < n && x > rows[i + 1].x) i++;
    const a = rows[Math.max(0, i)], c = rows[Math.min(n - 1, i + 1)];
    const t = c.x - a.x > 1e-9 ? Math.max(0, Math.min(1, (x - a.x) / (c.x - a.x))) : 0, L = k => a[k] + (c[k] - a[k]) * t;
    const yk = L('yk'), yc = Math.max(yk, L('yc')), yd = Math.max(yc + 0.01, L('yd'));
    const b = Math.max(1e-4, L('b'));
    return { yk, yc, yd, b, bd: Math.max(1e-4, L('bd')), zr: Math.min(0.98 * b, Math.max(0.02 * b, L('zr'))), yr: Math.max(yk, L('yr')) };
  }
  function drySample(table) {
    const F = dryRidged((table.F || []).slice().sort((a, b) => a.x - b.x)), A = dryRidged((table.A || []).slice().sort((a, b) => a.x - b.x));
    if (F.length < 2 || A.length < 2) return false;
    const x0 = F[0].x, x1 = A[A.length - 1].x, dx = (x1 - x0) / (DRY_N - 1);
    if (!(dx > 1e-4)) return false;
    for (let i = 0; i < DRY_N; i++) {
      const x = x0 + i * dx, s = drySec(x <= 0 ? F : A, x);
      DRY.S[i * 4] = s.yk; DRY.S[i * 4 + 1] = s.yc; DRY.S[i * 4 + 2] = s.yd; DRY.S[i * 4 + 3] = s.b; DRY.B[i] = s.bd; DRY.R[i * 2] = s.zr; DRY.R[i * 2 + 1] = s.yr;
    }
    DRY.x0 = x0; DRY.idx = 1 / dx; DRY.table = table;
    return true;
  }
  // world -> hull frame from the tetra: local = Q0 + E_Q inv(E_P) (world - P0), E the edges from node 0
  function dryFrame(T, Q, p) {
    const P = [0, 1, 2, 3].map(k => [p[T[k] * 3], p[T[k] * 3 + 1], p[T[k] * 3 + 2]]);
    const eP = [1, 2, 3].map(k => [P[k][0] - P[0][0], P[k][1] - P[0][1], P[k][2] - P[0][2]]);
    const eQ = [1, 2, 3].map(k => [Q[k][0] - Q[0][0], Q[k][1] - Q[0][1], Q[k][2] - Q[0][2]]);
    // EP (columns eP) inverted by cofactors
    const m = (r, c) => eP[c][r];
    const c00 = m(1, 1) * m(2, 2) - m(1, 2) * m(2, 1), c01 = m(1, 2) * m(2, 0) - m(1, 0) * m(2, 2), c02 = m(1, 0) * m(2, 1) - m(1, 1) * m(2, 0);
    const det = m(0, 0) * c00 + m(0, 1) * c01 + m(0, 2) * c02;
    if (!(Math.abs(det) > 1e-9) || !Number.isFinite(det)) return false;
    const inv = [[c00 / det, (m(0, 2) * m(2, 1) - m(0, 1) * m(2, 2)) / det, (m(0, 1) * m(1, 2) - m(0, 2) * m(1, 1)) / det],
                 [c01 / det, (m(0, 0) * m(2, 2) - m(0, 2) * m(2, 0)) / det, (m(0, 2) * m(1, 0) - m(0, 0) * m(1, 2)) / det],
                 [c02 / det, (m(0, 1) * m(2, 0) - m(0, 0) * m(2, 1)) / det, (m(0, 0) * m(1, 1) - m(0, 1) * m(1, 0)) / det]];
    for (let r = 0; r < 3; r++) {
      let t = Q[0][r];
      for (let c = 0; c < 3; c++) {
        let a = 0; for (let k = 0; k < 3; k++) a += eQ[k][r] * inv[k][c];   // (E_Q inv(E_P))[r][c]
        DRY.M[r * 4 + c] = a; t -= a * P[0][c];
      }
      DRY.M[r * 4 + 3] = t;
    }
    return true;
  }
  function setHullMask(owner, table, T, Q, p) {   // (positional: nothing allocated a frame)
    if (!table) { if (DRY.owner === owner) { DRY.on = false; DRY.owner = null; dryPack(); } return false; }
    const ok = !!(T && Q && p) && (DRY.table === table || drySample(table)) && dryFrame(T, Q, p);
    DRY.on = ok; DRY.owner = owner; DRY.at = typeof performance !== 'undefined' ? performance.now() : 0;
    dryPack();
    return ok;
  }
  function dryPack() {
    if (DRY.on && typeof performance !== 'undefined' && performance.now() - DRY.at > 1000) DRY.on = false;
    if (!U || !U.uWDryG) return;
    U.uWDryG.value.set(DRY.x0, DRY.idx, DRY.on ? 1 : 0, DRY.inset);
    if (!DRY.on) return;
    const M = DRY.M;
    U.uWDryM.value.set(M[0], M[1], M[2], M[3], M[4], M[5], M[6], M[7], M[8], M[9], M[10], M[11], 0, 0, 0, 1);
    for (let i = 0; i < DRY_N; i++) U.uWDryS.value[i].set(DRY.S[i * 4], DRY.S[i * 4 + 1], DRY.S[i * 4 + 2], DRY.S[i * 4 + 3]);
    for (let j = 0; j < 4; j++) U.uWDryB.value[j].set(DRY.B[j * 4], DRY.B[j * 4 + 1], DRY.B[j * 4 + 2], DRY.B[j * 4 + 3]);
    for (let j = 0; j < DRY_N / 2; j++) U.uWDryR.value[j].set(DRY.R[j * 4], DRY.R[j * 4 + 1], DRY.R[j * 4 + 2], DRY.R[j * 4 + 3]);
  }
  // the shader's wDryIn on the same packed numbers (GATE DRYHULL): true = this world point's water is dropped
  function hullMaskAt(x, y, z, eye) {   // eye: [x, y, z] world, the camera (absent: outside)
    if (!DRY.on) return false;
    const M = DRY.M, px = M[0] * x + M[1] * y + M[2] * z + M[3], py = M[4] * x + M[5] * y + M[6] * z + M[7], pz = M[8] * x + M[9] * y + M[10] * z + M[11];
    const u = (px - DRY.x0) * DRY.idx;
    if (u < 0 || u > DRY_N - 1) return false;
    const i = Math.min(Math.floor(u), DRY_N - 2), t = u - i, S = DRY.S, L = k => S[i * 4 + k] + (S[i * 4 + 4 + k] - S[i * 4 + k]) * t;
    const yk = L(0), yc = L(1), yd = L(2), b = L(3), bd = DRY.B[i] + (DRY.B[i + 1] - DRY.B[i]) * t;
    if (py <= yk || py >= yd) return false;
    const az = Math.abs(pz), hw = b + (bd - b) * Math.max(py - yc, 0) / Math.max(yd - yc, 1e-4);
    if (az >= hw - DRY.inset) return false;
    const R = DRY.R, zr = R[i * 2] + (R[i * 2 + 2] - R[i * 2]) * t, yr = R[i * 2 + 1] + (R[i * 2 + 3] - R[i * 2 + 1]) * t;
    const yb = az < zr ? yk + (yr - yk) * az / Math.max(zr, 1e-4) : yr + (yc - yr) * Math.min((az - zr) / Math.max(b - zr, 1e-4), 1);
    const rd = 0.12 * Math.max(yr - yk - (yc - yr) * zr / Math.max(b - zr, 1e-4), 0) * Math.max(1 - Math.abs(az - zr) / Math.max(0.3 * zr, 1e-4), 0);   // the rounded ridge
    let aboard = false;
    if (eye) {
      const ex = M[0] * eye[0] + M[1] * eye[1] + M[2] * eye[2] + M[3], ey = M[4] * eye[0] + M[5] * eye[1] + M[6] * eye[2] + M[7], ez = M[8] * eye[0] + M[9] * eye[1] + M[10] * eye[2] + M[11];
      const ue = (ex - DRY.x0) * DRY.idx;
      aboard = ue > 0 && ue < DRY_N - 1 && Math.abs(ez) < S[8 * 4 + 3] && ey > S[8 * 4];
    }
    return py > yb - rd + (aboard ? -1 : 0.75) * DRY.inset;
  }
  // THE INTERACTION SLOT (H7 writes it): a world-locked texture over [x0, x0+size] x [z0, z0+size];
  // RG = slope over [-2, 2] (0.5 = flat), B = foam, A unused. Linear, clamped, no mips.
  function setInteraction(tex, x0, z0, size) {
    IN.inter = tex || null; IN.box = [x0 || 0, z0 || 0, size || 0];
    if (!U) return;
    U.uWInter.value = IN.inter;
    U.uWInterBox.value.set(IN.box[0], IN.box[1], IN.box[2] ? 1 / IN.box[2] : 0, IN.inter ? 1 : 0);
  }
  function setNear(ox, oz, half, on) { if (U) { U.uWNear.value.set(ox, oz, half, on ? 1 : 0); U.uWWave.value.z = half; } }
  function setTier(k) {
    S.tier = k === 'simple' ? 'simple' : 'full';
    S.displace = S.tier === 'full'; S.detail = S.tier === 'full'; S.foam = S.tier === 'full';
    S.sigma = true;
    push();
  }
  function set(o) {
    if (!o) return;
    if ('tier' in o) setTier(o.tier);
    // (G2830: an unknown value is OFF - the menu offers off / auto / live ('on'); 'periodic' only when a rig names it)
    if ('mirPlants' in o && !MIR.cutQ) MIR.cutCover = o.mirPlants !== 'on';   // MIRROR CUT: the menu's 'plants in lake reflections' (gfx_settings), live
    if ('lakeReach' in o && !MIR.lakeInQ) MIR.lakeIn = o.lakeReach === 'far' ? MIR.ringIn : Math.min(MIR.ringIn, MIR.lakeNear);   // LAKE-REACH (gfx_settings)
    if ('mirror' in o) { const m0 = MIR.mode; MIR.mode = o.mirror === 'live' || o.mirror === 'auto' || o.mirror === 'periodic' ? o.mirror : 'off';
      if (MIR.mode === 'off' || MIR.mode !== m0) mirrorOff();   // (a change of mode starts from no capture, no plane)
      if (MIR.mode !== 'live' && MIR.mode !== 'auto') { if (timer.gl) for (const h of seen.pending) timer.gl.deleteQuery(h.q); seen.pending = []; seen.issued = {}; seen.any = {}; seen.base = seen.lastAnswered = seen.frame; seen.lastTrue = -1; } }
    for (const k of ['displace', 'detail', 'sigma', 'foam', 'dbg', 'detailK', 'driftK', 'shoreFade', 'lakeK', 'lakeCap', 'foldQ', 'reflKeep', 'slant', 'lap', 'wet']) if (k in o) S[k] = o[k];
    if ('on' in o) S.on = !!o.on;
    if ('timer' in o) timer.on = !!o.timer;
    if (o.detailL) S.detailL = o.detailL.slice();
    if (o.presets) { for (const k in o.presets) if (PRESETS[k]) Object.assign(PRESETS[k], o.presets[k]); applyPresets(); }
    push();
  }
  function push() {
    if (!U) return;
    U.uWWave.value.x = S.displace ? 1 : 0; U.uWWave.value.w = S.sigma ? 1 : 0;
    U.uWWind.value.w = S.detail ? 1 : 0;
    U.uWDetailK.value.x = S.detailL[0]; U.uWDetailK.value.y = S.detailL[1];
    U.uWMisc.value.set(S.shoreFade, S.lakeK, S.lakeCap, S.foam ? 1 : 0);
    U.uWDbg.value = S.dbg | 0;
    U.uWLook.value.set(S.reflKeep ? 1 : 0, S.slant ? 1 : 0, S.lap ? 1 : 0, S.wet ? 1 : 0);
    trains.forEach((w, i) => { U.uWTrD.value[i].z = S.foldQ; });
    { let sAk2 = 0; for (const w of trains) sAk2 += w.A * w.k * w.A * w.k; U.uWFoam.value.x = S.foldQ * Math.sqrt(sAk2 / 2); }
    if (mat) mat.visible = S.on;
  }
  // frame(dtWall): the clock (free-running only when setTime did not speak), the reduced phases, the drift
  // NIGHT-BRIGHT: the sheen, an exposed level (x P / the true exposure), in from dusk, none under an exposure of ~3 (the day's to the bit)
  // NIGHT-SHINE: the stretch, the hot points' cap (an exposed level), the far glint's fade, as judged in the hero; these and the lamps' streaks ride a DEEP-night ramp,
  // (the stretch SHIPS AT 0, the hero's was .1: on a calm lake seen from above at full night it smeared the stars' reflections into a curtain of bars - the user's call; 0 = no reads, no cap)
  // (NIGHT-STRETCH, the user 9 Nov, after the 1 m / 2 m low-water stills of STAR-LOVE's dim stars: "yes try 0,03 ... Don't forget to turn these on by default" - ON at 0.03:
  //  the far water's star reflections spread by the ripples a pixel cannot draw; .1 made every star a rain streak, 0 left them unmoved by the waves)
  // OFF SWITCHES, live (WATER.nightSea.<key> = 0 from the console or a rig): lamps 0 = no lamp streaks (the shader skips the loop), glintFar 0 = the far glint as master, stretch 0 = no stretch
  // log2(exposure) shine[0]..shine[1], later than the sheen's: the dusk's sun keeps its glitter path and its reflection as they were
  // LOOK-GLINT (the user 13 Nov, the golden lake: "you don't see the sun ... the references show a lower intensity reflection, a cone shape of
  // the reflection, only reflecting the visible sun (nothing if hidden behind a mountain)", "the water is never as calm as our screenshots"):
  // the SUN'S direct highlight only (the directional loop; the sky, the mirror and the lamps as they were), by day and at dusk (w = 1 - the night
  // ramp: the moon's glitter path as NIGHT-SHINE judged it):
  //   - its lobe is Cox-Munk's WHOLE slope variance (0.003 + 0.00512 U), resolved or not: the sun's glitter is every facet's, and a calm lake
  //     still has the capillary ripples a pixel cannot draw - the long mirror streak becomes the glitter path, its peak lower, its width the
  //     ripples' (the spread and the perspective make the cone);
  //   - x vis: the share of the sun seen from the glint's water (app.js: the terrain's profile along the sun from three points on the path) -
  //     a sun behind the ridge draws no path;
  //   - calm: the day's ripple floor (the detail tile's strength at no wind, 0.12 -> 0.3 of the body's detail; the night's ramp as it was):
  //     "there always is distortion of the reflection" - the mirror's shores waver and the path breaks into the ripples' own glints.
  // OFF SWITCH: ?glint=0 (a rig's A/B) = master to the bit; WATER.glint.<key> live.
  const GLINT = { vis: 1, gain: 1, calm: 0.3, cap: 6 };
  const GLINT_OFF = typeof location !== 'undefined' && /[?&]glint=0/.test(location.search || '');
  // NIGHT-SUN (the user, 22 Nov, on the aurora night's stills: "a little too blue there ... tone it down a little bit ... this big blue carpet ... make it
  // darker" - and their pick of the three levels shown): the sheen at 70 % (k 0.38 -> 0.266) and, on far water, at half of that (farK 1 -> 0.5)
  // WS-191 (the user, 6 Dec: "Our night sea blue is wrong ... that blue light layer on top, let's get it much more subtle, and the reflections should
  // do the rest" - their pick D of four in-game stills, ws191_side_by_side.jpg): the sheen nearly off, k 0.266 -> 0.02; the reflections do the rest
  const NIGHT_SEA_MASTER = { k: 0.38, farK: 1 };   // ?nightsun=0: the sea as it was
  const NIGHT_SEA = { k: 0.02, col: [0.25, 0.42, 1.0], flat: 0.7, stretch: 0.06, slod: 1, rmip: 0, direct: 1, dK: 1, dJit: 1, cap: 2.2, glintFar: 1, lamps: 1, disc: 1, farK: 0.5, far: [150, 1500], shine: [7, 10.5] };   // (the user: "a tad too milky": 30 % of it rides the ripples' slopes; bluer)
  function frame(dt) {
    if (DRY.on) dryPack();   // WS-181: a hull whose owner stopped calling is dropped after a second
    if (U && U.uWNight) {
      const Wn = typeof window !== 'undefined' ? window : {}, exN = (Wn.GFX && Wn.GFX.exposureBase && Wn.GFX.exposureBase()) || 1;
      const tN = Math.max(0, Math.min(1, (Math.log2(Math.max(1, exN)) - 1.5) / 3.5)), nsOffN = typeof ATMO !== 'undefined' && ATMO.NIGHTSUN_OFF, kN = (nsOffN ? NIGHT_SEA_MASTER.k : NIGHT_SEA.k) * tN * (typeof LIGHT_RIG !== 'undefined' && LIGHT_RIG.P ? LIGHT_RIG.P() : 1) / Math.max(0.92, exN);
      U.uWNight.value.set(NIGHT_SEA.col[0] * kN, NIGHT_SEA.col[1] * kN, NIGHT_SEA.col[2] * kN, NIGHT_SEA.flat);
      if (U.uWNight2) U.uWNight2.value.set(nsOffN ? NIGHT_SEA_MASTER.farK : NIGHT_SEA.farK, NIGHT_SEA.far[0], Math.max(NIGHT_SEA.far[0] + 1, NIGHT_SEA.far[1]), 0);
      // NIGHT-BRIGHT, the user 4 Nov: "more ripples on the water, because they make the beautiful reflections": up to 5 x at night, capped at the level seen in the shot (3.1).
      // NIGHT-RIPPLE: here, every frame, eased with the sheen: in setWind (which runs when the wind CHANGES) it latched through the next day or never came on at a calm dusk. The day's to the bit
      const zD = S.detailK * Math.min(1, 0.12 + IN.wind[0] / 8), zC = GLINT_OFF ? zD : S.detailK * Math.min(1, Math.max(0.12, GLINT.calm) + IN.wind[0] / 8);   // LOOK-GLINT: the day's calm floor, faded out on the night's ramp
      U.uWDetailK.value.z = Math.max(zC + (zD - zC) * tN, Math.min(3.1, zD * (1 + 4 * tN)));
      // NIGHT-SHINE: the stretch, its cap, the far glint's fade and the lamps' streaks on the deep-night ramp tS: by day and at dusk all four are off to the bit
      const tS = Math.max(0, Math.min(1, (Math.log2(Math.max(1, exN)) - NIGHT_SEA.shine[0]) / (NIGHT_SEA.shine[1] - NIGHT_SEA.shine[0])));
      const kE = (typeof LIGHT_RIG !== 'undefined' && LIGHT_RIG.P ? LIGHT_RIG.P() : 1) / Math.max(0.92, exN);
      // LOOK-GLINT r4 (t53 17:54: the column stood under the hidden sun at every cap and with the mirror off): the day's weight is 1 - the DEEP
      // night's ramp tS - on the sheen's tN (from dusk) the golden hour was half night, the path half hidden and half its old sharp lobe
      // NIGHT-SUN: x is the KEY light's visibility from its glitter path and the direct highlight takes it at every hour (the shader: wGV);
      // under ?nightsun=0 it is folded with the day's weight here, which is what master's shader did (the night untouched)
      const nsOff = typeof ATMO !== 'undefined' && ATMO.NIGHTSUN_OFF, wDay = GLINT_OFF ? 0 : 1 - tS;
      if (U.uWGlint) U.uWGlint.value.set(GLINT_OFF ? 1 : (nsOff ? 1 - wDay + GLINT.vis * wDay : GLINT.vis), GLINT_OFF ? 1 : GLINT.gain, GLINT.cap, wDay);
      // NIGHT-SUN: the moon's disc out of the probe's reflection (the shader, A DISC IS REFLECTED ONCE): on the deep night's ramp, while the moon is the key
      if (U.uWDisc) { const SN = typeof ATMO !== 'undefined' && ATMO.seen && !ATMO.NIGHTSUN_OFF ? ATMO.seen() : null, mv = SN && SN.keyMoon && ATMO.U && ATMO.U.moon ? ATMO.U.moon.value : null;
        if (mv && NIGHT_SEA.disc) U.uWDisc.value.set(mv.x, mv.y, mv.z, NIGHT_SEA.disc * tS); else U.uWDisc.value.w = 0; }
      if (U.uWStretch) { U.uWStretch.value = NIGHT_SEA.stretch * tS; U.uWMirMax.value = tS > 0 ? NIGHT_SEA.cap * kE : 1e9; U.uWDirN.value.x = NIGHT_SEA.glintFar * tS; if (U.uWStrL) U.uWStrL.value.set(NIGHT_SEA.slod, NIGHT_SEA.rmip);
        // STAR-DIRECT: the reflected stars' light = the dome's level x the mirror's starsK x the dome's scale x dK; the moon's wash as the dome's
        const AU = typeof ATMO !== 'undefined' && ATMO.U && ATMO.U.stars && ATMO.U.scale ? ATMO.U : null;
        if (U.uWStar && AU) { const st = AU.stars.value, sc = AU.scale.value, eM = AU.eMoon ? AU.eMoon.value : 0, mY = AU.moon && AU.moon.value ? AU.moon.value.y : -1;
          const sm = Math.min(1, Math.max(0, (mY + 0.02) / 0.12)), wash = Math.min(1, Math.max(0, eM / 2.5e-6)) * sm * sm * (3 - 2 * sm);
          U.uWStar.value.set(NIGHT_SEA.direct && st > 0 ? 1 : 0, st * MIR.starsK * sc * NIGHT_SEA.dK, NIGHT_SEA.dJit, wash); U.uWStar2.value.set(1 / Math.max(sc, 1e-30), 25, 0, 0); } U.uWLampK.value.w = NIGHT_SEA.lamps ? tS : 0; }
    }
    if (!T.set) T.t += (dt || 0); else T.seen++;
    T.set = false;
    if (timer.on) timerPoll();
    if (!U) return;
    const t = T.t;
    for (let i = 0; i < trains.length; i++) { const w = trains[i]; let p = (w.om * t - w.ph) % TWO_PI; if (p < 0) p += TWO_PI; U.uWTrA.value[i].z = p; }
    // each tile scrolls along the wind at the phase speed of its own length, wrapped to its tile
    const c0 = Math.sqrt(9.81 * S.detailL[0] / TWO_PI), c1 = Math.sqrt(9.81 * S.detailL[1] / TWO_PI);
    U.uWDrift.value.set((c0 * S.driftK * t) % S.detailL[0], 0, (c1 * S.driftK * t * 0.85) % S.detailL[1], 0.31 * S.detailL[1]);
  }

  // ---- THE MIRROR: the shipped GLSL, transpiled, is the JS the buoys and the gate read -------------
  // (the substitution table is fixed and small; anything the GLSL uses outside it is a gate failure)
  function gerstnerFromGLSL(src) {
    const js = src
      .replace(/float wGerstnerH\(float x, float z\)/, 'function (x, z, A, D, N)')
      .replace(/float y = 0\.0;/, 'let y = 0.0;')
      .replace(/for \(int i = 0; i < 32; i\+\+\)/, 'for (let i = 0; i < 32; i++)')
      .replace(/if \(i >= uWTrN\) break;/, 'if (i >= N) break;')
      .replace(/cos\(/g, 'Math.cos(')
      .replace(/uWTrA\[i\]\.x/g, 'A[i][0]').replace(/uWTrA\[i\]\.y/g, 'A[i][1]').replace(/uWTrA\[i\]\.z/g, 'A[i][2]')
      .replace(/uWTrD\[i\]\.x/g, 'D[i][0]').replace(/uWTrD\[i\]\.y/g, 'D[i][1]').replace(/uWTrD\[i\]\.w/g, 'D[i][3]');
    if (/uWTr|float |int /.test(js)) throw new Error('water: the Gerstner GLSL left the transpiler\'s subset');
    return new Function('return ' + js.trim())();
  }
  const gerstnerH = gerstnerFromGLSL(GLSL_GERSTNER);
  // waterH's own arguments: (x, z, t, W) -> the height, through the packed form the GPU sees
  function gerstnerJS(x, z, t, W) {
    const A = [], D = [];
    for (const w of W.slice(0, NTR)) { let p = (w.om * t - (w.ph || 0)) % TWO_PI; if (p < 0) p += TWO_PI; A.push([w.A, w.k, p, 0]); D.push([w.dx, w.dz, 0, w.felt === false ? 0 : 1]); }
    return gerstnerH(x, z, A, D, A.length);
  }
  // the sigma law in JS (the gate's monotonicity check reads the same numbers)
  function sigma2JS(fp, U10, Lmax) {
    const tot = 0.003 + 0.00512 * U10;
    const lkMin = Math.log(TWO_PI / (Lmax || 20)), lkMax = Math.log(TWO_PI / 0.005);
    const lkc = Math.log(Math.PI / Math.max(fp, 1e-4));
    const f = Math.max(0, Math.min(1, (lkMax - lkc) / Math.max(lkMax - lkMin, 1e-3)));
    return tot * f;
  }
  const roughJS = s2 => Math.pow(Math.max(s2, 1e-5), 0.25);

  // NIGHT-SHINE: lamps(list) - up to 12 lamps whose own streaks the sea draws, [{ p: [x, y, z] world, c: [r, g, b] radiance x P }], null or [] for none
  function lamps(list) {
    if (!U || !U.uWLampK) return 0;
    const n = list ? Math.min(12, list.length) : 0;
    for (let i = 0; i < n; i++) { const q = list[i]; U.uWLampP.value[i].set(q.p[0], q.p[1], q.p[2], 0); U.uWLampC.value[i].set(q.c[0], q.c[1], q.c[2], 0); }
    U.uWLampK.value.set(n, 0.0012, 0.05, U.uWLampK.value.w);
    return n;
  }
  const API = { lamps, nightSea: NIGHT_SEA, glint: GLINT, NTR, S, PRESETS, BODIES, GLSL: { gerstner: GLSL_GERSTNER, gerstnerN: GLSL_GERSTNER_N, frag: GLSL_FRAG_PARS },
    make, material, tag, hook, setTime, time, bodyOptics, WATER_TYPES, setSea, seaChanged, setWind, setSDF, setInteraction, setNear, set, setTier, frame,
    gerstnerJS, gerstnerFromGLSL, sigma2JS, roughJS, bakeTile, bakeTileSteps, makeTile, makeTileSteps, paintTestV, watch, stats,
    mirrorRender, mirrorOff, mirror: MIR, mirrorPremFlat, seenMask: () => seen.mask, seenDoubtNow: () => seenDoubt(), mirrorKind: o => { mirrorFlatKinds(); return mirKind(o); }, setCoast, setCalm, calmAt: calmAtCPU, waveK: waveKCPU, obliqueClip, mirrorPlane, waterSeen, seen, setLakeMesh, ownNeed, ownFrame, own: OWN, dots: DOTS, dotsGridOf, hullRender, hullOff, hull: HULL, proto: PROTO, perspBounds, lakesRect, mirrorCull, mirrorUncull, mirrorEveryKeep, mirrorFlatList, mirrorUnflat, keepList, keepWalk, keepState: KEEP, keepVer: KEEP_V, hullClip,   // (G2830: the plane's rule and THE WATER SEEN, for GATE WATER)
    stamp, fieldStep, fieldOn, fieldProbe, warmList, setSubmerged, SUB_N: 12, setSlicks, SLICK_N: 6, setHullMask, hullMaskAt, dry: DRY, DRY_N, field: F, FIELD_N, FIELD_M, FIELD_LEVELS: LEVELS, fieldKernel, fieldKernelGain, kernelResponse, kernelSum, KERN_P,
    get uniforms() { return U; }, get trains() { return trains; }, get clock() { return T; } };
  if (typeof window !== 'undefined') window.WATER = API;
  return API;
})();
if (typeof module !== 'undefined' && module.exports) module.exports = WATER;
