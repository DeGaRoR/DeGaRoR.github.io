// ===========================================================================
// THE ISLAND'S SPLAT, IN THE GAME (alpha splatting, 2026-09-20) — the bench's
// tools/_island.html `splat` source ported into the island ground hook of
// render_world.js: the ground drawn by terrain type from the library
// (the ground library, src/viewer/ground_tex.js: its sets in two texture arrays), height-blended,
// hex-tiled, triplanar, with the shared micro-fields (28b_ground_fields.js)
// and the macro tiers - the detail gives way to the aerial packs, then to the
// stack the game already ships (the lit Landsat albedo IS the macro here).
// ===========================================================================
// WHAT THIS FILE OWNS
//   SPLAT_GROUND.make(gU, isla)  -> { uniforms, glslCommon, glslMap, glslNormal, glslRough, api }
//     uniforms    the u S* uniforms (two arrays, the per-code tables, the knobs)
//     glslCommon  the functions, spliced after the hook's own helpers
//     glslMap     the call, spliced into the map_fragment block after the
//                 stack's `t` (the stack is the macro it fades to)
//     glslNormal  the normal's perturbation, spliced after normal_fragment_maps
//     glslRough   the sets' roughness, spliced after roughnessmap_fragment (the
//                 near ring is a MeshStandardMaterial since 2026-09-21 - the
//                 muskeg pools 0.03, wet mud, bare rock catch the sun and the
//                 probe; a Lambert ring has no such include and ignores it)
//     api         F8's handle: get/set knobs, code rows, grades, the library
//   The arrays are assembled from the sets' COOKED layers (SPLAT_TEX_SETS[i].layers,
//   G911: GROUND_LIB fetches and copies them - no canvas) once they have landed; the
//   ground draws the stack alone until then (uSplatOn).
//
// SAMPLERS (measured, tools/sampler_census.js, 2026-09-20): the near ring
// spent 8 units, the outer ring 12, the premises patch 13, of 16; the two
// arrays make that 10 / 14 / 15; the Standard near ring (envMap + dfgLUT,
// 2026-09-21) 12 / 14 / 15 - the patch clones a Lambert twin. Nothing else
// may be added to the island's ground programs without a census (GATE SPLAT
// --gpu holds these numbers as the ratchet).
//
// THE SHADER'S RULES (learned on the bench, ANGLE/D3D):
//   - implicit texture() on the arrays: textureGrad/textureLod on a
//     sampler2DArray is an fxc INTERNAL ERROR (links unoptimised on the third
//     retry and took the GPU process down);
//   - loop bounds are UNIFORMS: a constant-bound loop with the material chain
//     inside is unrolled fourteen times;
//   - one struct through the chain, no `out` parameters;
//   - an oriented set (the beach facing the sea) tiles plainly, never turned;
//   - FEW CALL SITES, NO LOOP IN THE SAMPLE CHAIN (G568): HLSL inlines every
//     call (144 inlined fetches were a 110-220 s COLD compile), and a loop of
//     sets nested in the candidate loop drew the ground 1.5-2x slower (GATE SPLAT 3);
//   - no ?: on a struct (WebGL refuses it: the ground drew flat grey).
// THE ISLAND'S OWN ROCK (ROCK-STUDY R1, Nov 2026; futureDesigns/ROCK-STUDY-2026-11.md, reports/evidence/ROCK-STUDY/r1): under
// the dial (uTrOn, ?rocks=0 off) the rock codes WEAR the trondhjemite tiles as their own sets - push() points code 6 at the
// SLAB (trondSlab, 16 m) and code 12 (the steep split, 42-58 deg under the dial) at the slab at 24 m, or the FACE tile
// (rockFaceTile) - so the hex tiling, the triplanar, the far set, the grade and the recolour are the material chain's, with
// no fetch site of their own. R1's own text: THE EXPOSURE (sTrExpo, in the vote, once a pixel) rewrites the vote's rock share -
// rock on the high, convex, steep ground and where the imagery is not green (NDVI), vegetation down the drainage and in every
// pocket, a 3-40 m mosaic; its terrain bias rides the TINT's alpha (render_world ROCK_BIAS, in a worker); and sTrPost on a
// rock candidate's sample: the far fade to the slab's mean, the PBR micro detail (the 'cliff' layer at 6.86 m, one plain
// read on the dominant plane), the macro colour (zones, two joint sets' dirt, hollows, the margin, wet streaks), the green
// growth (the ground's grassRock, desaturated) filling the low texels first, the roughness. No new sampler; three plain
// texture reads (GS_TRLITE: one - the outer ring and the premises patch, no micro, no joints). The first R1 (its own sample
// chain, 7 more inlined sFetch) linked every ground program ~15 s slower on D3D11 (A0's box, 16 Nov).
'use strict';
const SPLAT_GROUND = (() => {
  // NCODE is the WIDTH of the per-code uniform arrays, so it must exceed the highest
  // code: 15 lush (authored by a premises cover polygon) made it 16 on 2026-09-22.
  const NCODE = 17, NLIB = 24;   // 16 residential is a code now (2026-09-23); 17 the bank (SHORES-2 G1955, derived)
  const G = (typeof GROUND_FIELDS !== 'undefined') ? GROUND_FIELDS : null;
  const BANK = 17, BANK_SLOT = 1;

  // ---- the state: the recipe (the module's default under the browser's copy) --
  // THE FILTERING KNOBS (the world rail, 2026-09-24): defaults that sit under the recipe's own knobs until the recipe
  // carries them - the mip bias (+ blurs), the anisotropy, the specular anti-alias, the normal's fade and the detail's
  // contrast near and far. The fades' defaults are the answer to "how noisy detailed textures appear": the relief and
  // the grain give way where a texel is under a pixel and can only alias.
  // aniso 16 (G662): three clamps it to the GPU's own maximum; 8 blurred the grain at grazing angles (the playtest's 142931)
  // conFar 0.6 (LOOK-1, the user 8 Nov: the "strong" far softening): the far detail's contrast LOWERED, not boosted (1.14 before) -
  // the air takes contrast away with the path; the haze (atmo.js) does the colour, this the texture.
  const FILTER_DEFAULTS = { lodBias: 0, aniso: 16, specAA: 0.35, nrmFadeFrom: 250, nrmFadeTo: 1400, conNear: 1.1, conFar: 0.6, conFrom: 180, conTo: 700 };
  const load = () => {
    const R = JSON.parse(JSON.stringify(G.RECIPE));
    R.knobs = Object.assign({}, FILTER_DEFAULTS, R.knobs);
    let sv0 = null;
    try { const sv = JSON.parse(localStorage.getItem('flydiy.ground.splat.v1') || 'null'); sv0 = sv;
      if (sv) { if (sv.codes) for (const k in sv.codes) R.codes[k] = Object.assign(R.codes[k] || {}, sv.codes[k]);
        if (sv.knobs) Object.assign(R.knobs, sv.knobs); if (sv.grade) R.grade = sv.grade; if (sv.on !== undefined) R.on = sv.on; } } catch (e) {}
    if (R.on === undefined) R.on = 1;
    try { if (!/[?&]rocks=1(?:&|$)/.test(location.search)) R.knobs.rocks = 0; } catch (e) {}   // R1 DORMANT (the user, 21 Nov): the previous texture recipes, not saved; ?rocks=1 wakes it
    R.macroExpSaved = !!(sv0 && sv0.knobs && sv0.knobs.macroExp);   // an override sticks; else the auto value (make)
    return R;
  };
  // R1's four sets (code 6's row: slab, face, micro + the boulders' photograph, green) - the rail picks them, the export carries them
  const TROND_DEF = ['trondSlab', 'trondFace', 'cliff', 'grassRock'];
  const trondOf = R => { const t = R && R.codes && R.codes[6] && R.codes[6].trond; return Array.isArray(t) && t.length === 4 ? t.map((k, i) => k || TROND_DEF[i]) : TROND_DEF.slice(); };
  const save = R => { try { localStorage.setItem('flydiy.ground.splat.v1', JSON.stringify({ codes: R.codes, knobs: R.knobs, grade: R.grade, on: R.on })); } catch (e) {} };

  // ---- the GLSL: the bench's splat, on the game's fields ----------------------
  // inputs the hook already has at map_fragment: vWPi (world), gA (ori, canopy,
  // coast, lake), uGPackB (ndvi, terrain type), uGGrid, uGCell, gVnoise, gLuma,
  // gN (the slope normal off the screen derivatives), cameraPosition
  // full: the inspection's text too (the recolour's magenta mask) - the ground's production / full line (render_world
  // groundFull, COLD-LINKS G1311); the mask's uniform stays declared either way
  const glslCommon = full => `
  uniform highp sampler2DArray uSplat, uSplatN;
  uniform float uSplatOn;
  uniform vec4 uSMatA[${NCODE}], uSMatS[${NCODE}], uSMatF[${NCODE}], uSMatFS[${NCODE}], uSMatM[${NCODE}], uSVary[${NCODE}];
  uniform vec4 uSGrade[${NLIB}];
  uniform float uSGloss[${NLIB}];
  uniform float uSLum[${NLIB}];   // each set's mean luminance after its grade (linear): the detail's texel over it is pure TEXTURE
  uniform float uSGrass[${NLIB}];   // per set: how far its DARK texels are pulled to the open ground's grass (the forest floor's, 2026-09-23)
  uniform vec4 uSGrassC;            // that grass, MEASURED - the mean of the open-ground sets after their own normalisation
  // THE RECOLOUR per set (the world rail, 2026-09-24): x hue turn (rad), y the selected hue (rad), z its half width (rad,
  // 0 = no selection), w the selection's hue turn (rad) | x the selection's saturation, y its lightness, z the set's
  // contrast about its mean, w the selection's softness (0 hard .. 1 soft)
  uniform vec4 uSRecol[${NLIB}], uSRecol2[${NLIB}];
  uniform vec4 uSFilt;    // x the mip bias, y the specular anti-alias, z/w the normal's fade from / gone by (m; 0 = no fade)
  uniform float uSSnowD;  // WS-488: how much of the texel's own detail (rel) the far snow keeps (0 = the flat stack colour, as before)
  uniform vec4 uSCon;     // the detail's contrast: x near, y far, z from (m), w to (m)
  uniform float uSMaskL;  // the recolour's selection shown in magenta on this set (-1 = off)
  uniform float uSRecolOn;   // 1 when any set is recoloured or a mask is shown: the recolour is one uniform branch per set otherwise
  float gSSnow = 0.0;  // WS-488: the stack's snow cover at this pixel (render_world snowA x the snow layer's opacity), set by glslMap before sSplat
  float gSRel = 1.0;   // sMat's texel over its set's mean, read by sSplat per candidate
  uniform vec4 uSSplit, uSSplit2, uSDist, uSDist2, uSHex, uSPud, uSPud2, uSVeg;
  uniform float uSSkip;   // SET-SKIP: how far (of the mask, 0..1) a set may trail the leading one and still be read (sTriplet)
  uniform float uSWin, uSOne;   // WINNER-ONLY (sTile): 1 = every hex corner's relief read, as before; ONE-CODE (sSplat): 0 = the 25-cell vote everywhere, as before
  uniform float uSFarN, uSNearN;   // PERF 2026-09-23: how many sets a terrain type blends, far (past the detail fade) and near: 3 = its recipe's, 1 = its first
  float gSPixM = 1.0;      // the fragment's footprint on the ground, metres a pixel (sSplat, in uniform flow)
  float gSSlope = 0.0;     // the ground's slope in degrees at this fragment (sSplat, before the candidates): a puddle needs a level place
  uniform vec2 uSSeam, uSNrm, uSLakeE;
  uniform vec4 uSBank;   // SHORES G1500: the carved bank - x its reach (m), y/z the slope (deg) its rock takes over between, w the wet band (m)
  uniform float uSBankLip;   // SHORES-2 G1959: the sea's step crest - how far (m) the bank's rock spills over it, ragged (0 = off)
  uniform vec4 uSBank2;  // SHORES-2 G1956: the bank's blend - x the ramp's widening each side (deg), y the noise's swing (deg), z its cell (m), w the sea's wet band (m of height)
  uniform float uSBeachRot;
  uniform int uSNCode, uSNCand, uSNSlot, uSVoteR;   // uSNCand: the full programs' candidates (C[8]); G2075's lean program: uSNSlot the
                                                    // candidate loop's bound (the codes x 2 passes), uSVoteR the vote's half width (2: 5 x 5)
  vec3 gSN = vec3(0.0); float gSRough = 0.9; float gSHexRot;   // (defined for a pixel that skips the splat: G2075's apron)
  float gSFarOn = 0.0, gSNrmOn = 1.0;   // (GROUND-COST's hexfar / nrmcut measuring strips)
  ${G.glsl}
  struct Smp { vec4 c; vec4 n; };
  vec3 sHweights3(float ha, float wa, float hb, float wb, float hc, float wc, float depth){
    float ma = max(max(ha + wa, hb + wb), hc + wc) - depth;
    vec3 b = max(vec3(ha + wa, hb + wb, hc + wc) - ma, 0.0);
    return b / (b.x + b.y + b.z);
  }
  vec2 sHweights2(float ha, float wa, float hb, float wb, float depth){
    float ma = max(ha + wa, hb + wb) - depth;
    vec2 b = max(vec2(ha + wa, hb + wb) - ma, 0.0);
    return b / (b.x + b.y);
  }
  vec2 sHash2(vec2 p){ return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
  // hue of a linear colour about the grey axis (0 red, +2pi/3 green, -2pi/3 blue), the angle gfHueTurn turns
  float sHueOf(vec3 c){ return atan(1.7320508 * (c.g - c.b), 2.0 * c.r - c.g - c.b); }
  // the set's recolour: the whole set's hue turn and contrast, then the selected hue band's turn, saturation, lightness
  vec3 sRecolour(vec3 c, int L, float mean){
    vec4 A = uSRecol[L], B = uSRecol2[L];
    if (B.z != 1.0) c = max(vec3(mean) + (c - vec3(mean)) * B.z, vec3(0.0));   // the contrast about the set's mean
    if (A.x != 0.0) c = gfHueTurn(c, A.x);
    if (A.z > 0.0) {
      float l = gLuma(c), ch = length(c - vec3(l));
      float dh = abs(mod(sHueOf(c) - A.y + 3.14159265, 6.2831853) - 3.14159265);
      float w = (1.0 - smoothstep(A.z * (1.0 - B.w), A.z, dh)) * smoothstep(0.0, 0.02 + 0.1 * B.w, ch / max(l, 1e-3));
      ${full ? 'if (int(uSMaskL + 0.5) == L && uSMaskL >= 0.0) return mix(c, vec3(1.0, 0.0, 1.0), w);' : '// (the magenta mask: a full program only - COLD-LINKS G1311)'}
      vec3 t = gfHueTurn(c, A.w * w);
      float lt = gLuma(t);
      t = vec3(lt) + (t - vec3(lt)) * mix(1.0, B.x, w);
      c = max(t * mix(1.0, B.y, w), vec3(0.0));
    }
    return c;
  }
  Smp sFetch(vec4 tx, float layer, vec2 uv, vec2 cs){   // tx: the colour texel, read (sTile): its decode, grade and the relief here - WINNER-ONLY
    Smp o;
    o.c = tx;
#ifdef GS_NOSRGB
    o.c.rgb *= o.c.rgb;
#else
    o.c.rgb = sRGBTransferEOTF(vec4(o.c.rgb, 1.0)).rgb;
#endif
    // (above) the colour is sRGB bytes decoded here (an sRGB array texture is refused - GL 1281); the height in alpha is linear
#if defined(GS_NONRM)
    vec4 nr = vec4(0.5, 0.5, 1.0, 0.9);
#elif defined(GS_NRMCUT)
    // (a measuring strip, G2077: past the normal's fade (nrmFadeTo) its relief is multiplied by 0 - the array is not read there, a matte
    // stand-in for its roughness. Measured 2026-10-07: pulled in to 800 / 400 m it saves ~nothing - the normals' cost is inside 400 m)
    vec4 nr = vec4(0.5, 0.5, 1.0, 0.85);
    if (gSNrmOn > 0.5) nr = texture(uSplatN, vec3(uv, layer), uSFilt.x);
#else
    vec4 nr = texture(uSplatN, vec3(uv, layer), uSFilt.x);
#endif
    vec2 t = nr.xy * 2.0 - 1.0;
    t = vec2(cs.x * t.x + cs.y * t.y, -cs.y * t.x + cs.x * t.y);
    o.n = vec4(t, nr.z * 2.0 - 1.0, 1.0 - (1.0 - nr.a) * uSGloss[int(layer + 0.5)]);   // the rough map through the set's gloss grade (1 = the map's, 0 = matte)
#ifndef GS_NOGRADE
    vec4 g = uSGrade[int(layer + 0.5)];
    o.c.rgb *= g.rgb; float l = gLuma(o.c.rgb); o.c.rgb = mix(vec3(l), o.c.rgb, g.a);
    // THE GRASS UNDER THE TREES IS THE SAME GRASS (the user, 2026-09-23, circling the forest
    // floor beside an open slope: "move the forest texture to match better the surrounding grass.
    // Not perfectly, but better. So we can believe that the grass in between the rocks is the same
    // as the grass on flat planes. On the forest floor texture, the brightest areas are rock, the
    // darkest are grass. If you can selectively edit only the grass, that would be ace").
    // THE MASK IS LUMINANCE, NOT HUE - that is the user's own observation about THIS photograph, and
    // it is why the green-dominance mask below cannot do this job: the floor's grass is a dark
    // brown-green and its rock is the bright part, so hue tells them apart badly and value perfectly.
    // The pivot is the set's OWN mean luminance (uSLum), so the split follows the photograph rather
    // than a number someone typed. The pull is a RECOLOUR AT CONSTANT VALUE: the texel keeps its own
    // light and dark - the texture's whole structure - and only its colour walks toward uSGrassC,
    // which is MEASURED from the open-ground sets the user is comparing it against.
    { float gr = uSGrass[int(layer + 0.5)];
      if (gr > 0.001) {
        float l = gLuma(o.c.rgb), lm = max(uSLum[int(layer + 0.5)], 1e-4);
        float dark = 1.0 - smoothstep(lm * 0.55, lm * 1.25, l);   // 1 on the darkest texels (the grass), 0 on the brightest (the rock)
        vec3 hue = uSGrassC.rgb / max(gLuma(uSGrassC.rgb), 1e-4);
        o.c.rgb = mix(o.c.rgb, hue * l, dark * gr);
      } }
    // THE GRASS INSIDE A TEXTURE, AND ONLY IT (the user, 2026-09-23: "restore only the rock
    // texture to its original tone, then very slightly tune the grass part of the texture to
    // get more lush green, without modifying the rock color. Ever so subtle"). A set is one
    // photograph of ground: rocksA is boulders WITH vegetation between them, grassRock is the
    // pair in one image. A per-SET gain cannot tell them apart - it moves the boulders with the
    // moss. This is per TEXEL: how far the green channel stands over the other two, which is 0
    // on anything grey or brown (rock, sand, peat) and rises on leaf and moss. uSVeg.x is the
    // whole strength, and at its shipped value the greenest texel moves about 3 %.
    if (uSVeg.x > 0.001) {
      float veg = clamp((o.c.g - max(o.c.r, o.c.b)) / max(max(o.c.r, max(o.c.g, o.c.b)), 1e-4) * 3.0, 0.0, 1.0);
      o.c.rgb = mix(o.c.rgb, o.c.rgb * vec3(0.96, 1.08, 0.92), veg * uSVeg.x);
    }
#endif
    return o;
  }
  // FEW FETCHES IN THE PROGRAM (G568, 2026-09-24): HLSL has no calls - fxc inlines every call site. sMat's three
  // branches (near triplet, far triplet, the band's six sets) were 12 sSet -> 36 sTile -> 144 sFetch of straight
  // code in the candidate loop: 412 KB of bytecode, 110-220 s to compile COLD per ground program under ANGLE/D3D11
  // (six at the roll-out). Now ONE triplet (sTriplet, three sSet) is inlined once and the candidate loop runs it
  // twice per terrain type in the band (sMatPass), and sTile's plain tile shares the first hex vertex's fetch:
  // 27 fetch sites. NO LOOP INSIDE the candidate loop: a nested loop holding the sets (tried: the fetches in one
  // loop, 3 s to compile) drew the ground 1.5-2x slower on the GPU even where it ran zero times.
  Smp sTile(float layer, vec2 st){
#ifdef GS_NOHEX
    bool hex = false;
#elif defined(GS_HEXFAR)
    bool hex = !(uSHex.y < 0.5 || gSHexRot < 0.0) && gSFarOn < 0.5;   // (the far ground: the plain tile, one tap)
#else
    bool hex = !(uSHex.y < 0.5 || gSHexRot < 0.0);
#endif
    vec2 sk = mat2(1.0, 0.0, -0.57735027, 1.15470054) * (st * uSHex.z);
    vec2 base = floor(sk); vec3 t = vec3(fract(sk), 0.0); t.z = 1.0 - t.x - t.y;
    float s = step(0.0, -t.z), s2 = 2.0 * s - 1.0;
    vec3 w = vec3(-t.z * s2, s - t.y * s2, s - t.x * s2);
    vec2 v1 = base + vec2(s, s), v2 = base + vec2(s, 1.0 - s), v3 = base + vec2(1.0 - s, s);
    // EACH FETCH KEEPS ITS VERTEX ACROSS A TRIANGLE EDGE (GROUND-LOOK G2610 - the user, 8 Oct, from crash stills over the forest:
    // "there are 1 pixel lines in the textures ... we had fixed it for the runway"; B11-PAVEGRAIN G1030, pavement.js pvTile). The
    // three reads were handed out by the triangle: crossing the diagonal SWAPS v2 and v3, crossing a cell edge moves all three, so a
    // 2 x 2 quad astride an edge fed one texture() two vertices' coordinates (offsets 7.3 tiles apart) and its implicit derivative
    // took the smallest mip - a 1-2 px line of wrong-mip texels along every edge of the hex lattice. The lattice (edges (1,0), (0,1),
    // (1,-1)) is three-coloured by (i - j) mod 3 - every triangle holds one corner of each colour - so fetch k reads THE CORNER OF
    // COLOUR k: across an edge the two shared corners stay in their fetch and the third comes in at weight 0. (Explicit gradients on
    // an array are an fxc internal error.) The weights follow their corners; the height blend is symmetric in them.
    {
      float cb = base.x - base.y; cb -= 3.0 * floor((cb + 0.5) / 3.0);   // v1's colour, 0..2 (v2 is cb + s2, v3 cb - s2)
      float c2 = cb + s2; c2 -= 3.0 * floor((c2 + 0.5) / 3.0);
      vec3 cc = vec3(cb, c2, 3.0 - cb - c2);
      vec2 q0 = cc.x < 0.5 ? v1 : (cc.y < 0.5 ? v2 : v3), q1 = abs(cc.x - 1.0) < 0.5 ? v1 : (abs(cc.y - 1.0) < 0.5 ? v2 : v3), q2 = cc.x > 1.5 ? v1 : (cc.y > 1.5 ? v2 : v3);
      w = vec3(cc.x < 0.5 ? w.x : (cc.y < 0.5 ? w.y : w.z), abs(cc.x - 1.0) < 0.5 ? w.x : (abs(cc.y - 1.0) < 0.5 ? w.y : w.z), cc.x > 1.5 ? w.x : (cc.y > 1.5 ? w.y : w.z));
      v1 = q0; v2 = q1; v3 = q2;
    }
    vec2 r1 = sHash2(v1);
    float a1 = (r1.x - 0.5) * 2.0 * gSHexRot;
    mat2 R1 = mat2(cos(a1), sin(a1), -sin(a1), cos(a1));
    // the first vertex's fetch is the plain tile's too (one call site): no hex = the tile as it lies
    vec2 u1 = hex ? R1 * st + r1 * 7.3 : st, u2 = u1, u3 = u1, k1 = hex ? vec2(cos(a1), sin(a1)) : vec2(1.0, 0.0), k2 = k1, k3 = k1;
    vec4 c1 = texture(uSplat, vec3(u1, layer), uSFilt.x), c2t = c1, c3t = c1;
    vec3 hw = vec3(1.0, 0.0, 0.0), hq = hw;
    if (hex) {
      vec2 r2 = sHash2(v2), r3 = sHash2(v3);
      float a2 = (r2.x - 0.5) * 2.0 * gSHexRot, a3 = (r3.x - 0.5) * 2.0 * gSHexRot;
      mat2 R2 = mat2(cos(a2), sin(a2), -sin(a2), cos(a2)), R3 = mat2(cos(a3), sin(a3), -sin(a3), cos(a3));
      u2 = R2 * st + r2 * 7.3; u3 = R3 * st + r3 * 7.3; k2 = vec2(cos(a2), sin(a2)); k3 = vec2(cos(a3), sin(a3));
      c2t = texture(uSplat, vec3(u2, layer), uSFilt.x); c3t = texture(uSplat, vec3(u3, layer), uSFilt.x);
      hw = sHweights3(c1.a, w.x, c2t.a, w.y, c3t.a, w.z, uSHex.x);
      hq = hw + fwidth(hw) + uSWin;
    }
    // WINNER-ONLY (the user, 20 Dec: '30 FPS comfortable at home'): the three corners' heights settle who shows BEFORE anything else is read of
    // them - over nearly all the ground one corner has the whole weight (the blend's depth is 0.02) and the other two had their relief
    // fetched, decoded and graded to be multiplied by 0. The same sum, its zero terms not computed. (fwidth: a 2 x 2 quad astride a seam
    // reads the corner whole, so its mip is right. uSWin 1 = every corner, as before)
    Smp o; o.c = vec4(0.0); o.n = vec4(0.0);
    if (hq.x > 0.0) { Smp t1 = sFetch(c1, layer, u1, k1); o.c += t1.c * hw.x; o.n += t1.n * hw.x; }
    if (hq.y > 0.0) { Smp t2 = sFetch(c2t, layer, u2, k2); o.c += t2.c * hw.y; o.n += t2.n * hw.y; }
    if (hq.z > 0.0) { Smp t3 = sFetch(c3t, layer, u3, k3); o.c += t3.c * hw.z; o.n += t3.n * hw.z; }
    return o;
  }
  Smp sSet(float layer, float scale, vec3 P, vec3 tw, float ang){
    scale = max(scale, 0.01);
    vec2 p = P.xz; float ca = 1.0, sa = 0.0;
    gSHexRot = ang != 0.0 ? -1.0 : uSHex.w;
    // THE HEX CUT WAS A DIAL LEFT AT 0 (PERF 2026-09-23): the hex tiling dropped where a set's tile spans under
    // uSHexPx pixels. At 4 it showed the tiles repeating as a checker over the far field (a tile of 4-16 px
    // still has its low frequencies, and they repeat), and its 'saving' was the mip-0 bug below (NO CONTINUE):
    // with the mips honoured the far samples are cheap and the hex costs nothing measurable. Nothing ever set it
    // off 0, and its test was inlined at every sSet call site: out of the program (COLD-LINKS G1311).
    if (ang != 0.0) { ca = cos(ang); sa = sin(ang); mat2 R = mat2(ca, sa, -sa, ca); p = R * p; }
    Smp t = sTile(layer, p / scale);
    vec2 tt = vec2(ca * t.n.x + sa * t.n.y, -sa * t.n.x + ca * t.n.y);
    Smp o; o.c = t.c * tw.y; o.n = vec4(tt.x, 0.0, tt.y, t.n.a) * tw.y;
    if (tw.x > 0.01) { Smp u = sTile(layer, P.zy / scale); o.c += u.c * tw.x; o.n += vec4(0.0, u.n.y, u.n.x, u.n.a) * tw.x; }
    if (tw.z > 0.01) { Smp u = sTile(layer, P.xy / scale); o.c += u.c * tw.z; o.n += vec4(u.n.x, u.n.y, 0.0, u.n.a) * tw.z; }
    // THE RECOLOUR ONCE PER SET (2026-09-25): after the triplanar sum, not per projection - one inlined copy per sSet call
    // site instead of three (ANGLE/fxc inlines every call; the ground program's compile is the long pole on D3D). The
    // weights sum to 1, so a recolour of the blend is the blend of the recolours up to the recolour's curvature.
#ifndef GS_NORECOL
    if (uSRecolOn > 0.5) { int Li = int(layer + 0.5); o.c.rgb = sRecolour(o.c.rgb, Li, uSLum[Li]); }
#endif
    return o;
  }
  // the triplet's height blend of its (up to) three sampled sets; A says which exist
  Smp sBlend(vec4 A, Smp a, Smp b, Smp c, float m1, float m2){
    if (A.y < 0.0) return a;
    Smp o;
    if (A.z < 0.0) { vec2 w = sHweights2(a.c.a, 1.0 - m1, b.c.a, m1, uSHex.x); o.c = a.c * w.x + b.c * w.y; o.n = a.n * w.x + b.n * w.y; return o; }
    vec3 w = sHweights3(a.c.a, (1.0 - m1) * (1.0 - m2), b.c.a, m1 * (1.0 - m2), c.c.a, m2, uSHex.x);
    o.c = a.c * w.x + b.c * w.y + c.c * w.z; o.n = a.n * w.x + b.n * w.y + c.n * w.z;
    return o;
  }
  Smp sTriplet(vec4 A, vec4 S, vec3 P, vec3 tw, float ang, float m1, float m2){
    // SET-SKIP (the user, 20 Dec: '30 FPS comfortable at home'): A SET THAT CANNOT SHOW IS NOT READ. The mask is sharp: over most of the
    // ground one set has all of it and the height blend (depth 0.02) gives the others nothing - a set shows only where its height stands over
    // the winner's by the mask's lead. Past uSSkip of lead no two texels of the sets differ by that much: its fetches were read and multiplied
    // by 0. (Its stand-in height is -9: the same blend, the same 0.) uSSkip 9 = every set read, as before
    float q1 = A.y < 0.0 ? 0.0 : m1, q2 = A.z < 0.0 ? 0.0 : m2;
    vec3 W = vec3((1.0 - q1) * (1.0 - q2), q1 * (1.0 - q2), q2); float top = max(W.x, max(W.y, W.z)) - uSSkip;
    Smp a; a.c = vec4(0.0, 0.0, 0.0, -9.0); a.n = vec4(0.0); Smp b = a, c = a;
    if (W.x > top) a = sSet(A.x, S.x, P, tw, ang);
#ifdef SPLAT_ONE
    return a;   // (one set a type, near and far - 'lean': the second and third sets and their blend out of the program)
#endif
    if (A.y >= 0.0 && W.y > top) b = sSet(A.y, S.y, P, tw, ang);
    if (A.z >= 0.0 && W.z > top) c = sSet(A.z, S.z, P, tw, ang);
    return sBlend(A, a, b, c, m1, m2);
  }
  // ONE TERRAIN TYPE IN ONE OR TWO PASSES (G568): pass 0 samples the near triplet, pass 1 the far one; a pixel
  // under the detail fade needs only the near, past it only the far, in the band (detailFrom-To) both - and a far
  // triplet IDENTICAL to the near (forest, old forest, sand, snow, shingle, dense scrub) is not sampled twice. The
  // pass that completes the type returns true with it in gSOut; the other returns false. Same sets, same blend,
  // same mix as the three branches it replaced.
  // THE POOLS' MASK, ONCE A PIXEL, BEFORE THE CANDIDATE LOOP (COLD-LINKS G1312): it reads the ground's position, the eye
  // and the slope - never the terrain type - so it was the same number for muskeg and for scrub, yet it was computed inside
  // sMatPass, in the loop; FXC took ~14 of the near ring's ~30 s cold link to compile it there (tools/perf/cold_links_bench.js,
  // 2026-10-04: the ring with the block cut 16.1 s, with it 29.8 s). The same expressions in the same order, run before the loop
  // when a pool-bearing type votes here (sSplat): the picture is the same and no pixel computes it twice.
  float gSPoolM = 0.0, gSPoolD = 1.0;
  void sPools(vec3 P){
    // A POND IS A SHORE AND A MARGIN, NOT A SPOT (the user, 2026-09-23, from 400 m
    // over the strip: "puddles just look too harsh seen from there. They look like
    // speckles on a surface, not like puddles"). Two reasons it read as a speckle:
    //   THE SHORE WAS UNDER A PIXEL. pudEdge is 0.01 noise units = 1.33 m of ground,
    //   which is right at walking distance and invisible at altitude, so the mask's
    //   0..1 ramp fell inside one pixel and every pond had a hard, aliasing rim.
    //   uSPud2.x widens it with distance (the 0.5 contour is fixed - the ramp is
    //   centred on the threshold - so the pond neither grows nor shrinks).
    //   AND IT HAD NO MARGIN. Real muskeg water sits in a wet hollow: peat-stained
    //   shallows over the bed, then open water. uSPud2.y is where the open water
    //   starts in the mask; under it the ground's own colour goes dark and wet and
    //   KEEPS ITS ROUGHNESS, so only the middle of a pond is a mirror.
    // BOTH RIDE THE SAME DISTANCE TERM, and both are ZERO at the eye: a pond you
    // taxi past keeps the hard shoreline and the open water it has today (which is
    // what it looks like from the bank), and only the pond a kilometre off becomes
    // a soft wet hollow. The complaint was about altitude; the close view was not
    // broken and must not be traded away to fix it.
    float pd = distance(P.xz, cameraPosition.xz);
    float far = clamp(pd / 500.0, 0.0, 1.0);
    float e = uSPud.z * (1.0 + uSPud2.x * far);
    float m = gfPoolAt((P.xz + vec2(uSPud.x)) * uSPud.w, uSPud.y, e);
    // A PUDDLE NEEDS A LEVEL PLACE (2026-09-23, the user: "real puddles would be distributed along
    // terrain depressions ... here you splatter them everywhere"). Measured on Jolene before this:
    // 42 % of the pools stood on ground steeper than 10 degrees, because the field never asked the
    // terrain anything. Full water under half of uSPud2.w degrees, none above it - and the same ramp
    // runs on the CPU in render_world's poolAt, so the tufts and the debris agree with what is drawn.
    if (uSPud2.w > 0.01) m *= clamp((uSPud2.w - gSSlope) / (uSPud2.w * 0.5), 0.0, 1.0);
    float rim = uSPud2.y * far;
    float deep = rim > 0.001 ? smoothstep(rim, 1.0, m) : 1.0;
    gSPoolM = m; gSPoolD = deep;
  }
  // ---- THE ISLAND'S OWN ROCK (R1): see the header ------------------------------------------------------------------
  // (vRM, vRX: the relief's macro - rock_ring.js - DECLARED BY THE HOST's hook, render_world's: (0,0,0,1) on the ground's own meshes)
  uniform float uTrOn;           // the dial: 1 = the trondhjemite on the rock codes, 0 = the recipe's sets (?rocks=0)
  uniform vec4 uTrL;             // the layers: slab, face, cliff (the micro detail), grassRock (the green)
  uniform vec4 uTrK;             // the far fade from / full by (m), the micro detail on, brightness
  uniform vec4 uTrE;             // the exposure: height window lo / hi (m), the raster's rock weight, the offset
  uniform vec4 uTrMeanS;         // the slab's mean colour (linear rgb, graded): the far fade's (off by default: the far set carries the distance)
  uniform vec4 uTrJ;             // the joints: density (x the network's frequency), the soil they hold (exposure cut), their dirt, the hollows' dirt
  uniform vec4 uTrG;             // the green: amount, its roughness, its saturation, the bare stone's roughness (x the tile's)
  uniform vec4 uTrF;             // the micro detail from / to (m), the joints gone by (m), the wet streaks
  uniform vec4 uTrS;             // the slab -> face split under the dial: from / full by (deg); the micro photo's raw mean luminance
  uniform vec4 uTrX;             // the grass in the rock: its share of the macro tint x (the open heath's = 1), its brightness
  uniform vec4 uTrW;             // the rock's film: the grass's hue (rgb, over its luminance), its amount (the weathering); uTrS.w the value match
  uniform vec4 uTrM;             // the micro detail: brightness strength, normal strength; the NDVI's pull on the exposure, its midpoint
  // R1 RIDES THE MATERIAL CHAIN (A0's box, 16 Nov: the first R1's own sample chain - 7 more inlined sFetch - linked every ground
  // program ~15 s slower). The tiles are the rock codes' own sets (push() points codes 6 / 12 at them under the dial: hex, the
  // triplanar, the far set, the grade and recolour are the chain's); R1's own text is the exposure in the vote (sTrExpo, once a
  // pixel) and sTrPost on a rock candidate's sample (the macro colour, the joints, the green, the micro detail, the far fade):
  // ALU and three plain texture reads (the green's colour, the micro's colour + normal). GS_TRLITE (the outer ring, the premises
  // patch: render_world) leaves the micro and the joints out.
  float gTrR0 = 0.0, gTrR = 0.0, gTrBias = 0.0, gTrJ = 0.0;
  float gTrGw = 0.0;   // the GRASS's share of the rock's sample (sTrPost's green): the macro tint keeps it (below, the macro in the near ground)   // the raster's rock share, the exposed share, the terrain bias, the joints
  float gTrBand = 0.0, gTrCell = 0.5, gTrCell2 = 0.5;   // the last joint line's band (sTrLine), the slab's two hashes (sTrJoints)
  float gTrPx = 0.0;   // the pixel's footprint on the ground (m): the joints' anti-alias, taken where the flow is uniform (sSplat)
  vec3 gTrN = vec3(0.0, 1.0, 0.0);                            // the smooth normal (sSplat's nGeo)
  float sTrH1(float n){ return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
  // ---- V1'S OWN NOISE, EXACT (17 Nov, the user far away: "still no detail texture"): rock_ring_core's hh / vn2 / fbm / jset, bit for
  // bit (the 32-bit hash in uint: Math.imul's low bits), so the pixel draws the very joints and fine terms the macro texture's 1 m level
  // holds - past its 500 m, every distance. Each octave and each line under the pixel gives way to its mean (sTrFbm's px, jset's we)
  float sTrHh(int x, int y, int z){
    uint h = (uint(x) * 0x27d4eb2du) ^ ((uint(y) + 0x632be5abu) * 0x165667b1u) ^ ((uint(z) + 0x7f4a7c15u) * 0x9e3779b1u);
    h ^= h >> 16u; h *= 0x85ebca6bu; h ^= h >> 13u; h *= 0xc2b2ae35u; h ^= h >> 16u; return float(h) * 2.3283064e-10; }
  float sTrVn(float x, float y, int s){ float X = floor(x), Y = floor(y), u = x - X, v = y - Y; u = u * u * (3.0 - 2.0 * u); v = v * v * (3.0 - 2.0 * v);
    int i = int(X), j = int(Y); float a = sTrHh(i, j, s), b = sTrHh(i + 1, j, s), c = sTrHh(i, j + 1, s), d = sTrHh(i + 1, j + 1, s);
    return (a + (b - a) * u) * (1.0 - v) + (c + (d - c) * u) * v; }
  // fbm_at: n cells over 2048 m, gain 0.5 - an octave whose cell is under ~1.5 pixels is its mean (0.5): no fizz, no moire
  float sTrFbm(vec2 xz, float n, int seed, int oct){ float sm = 0.0, a = 1.0, w = 0.0, f = n / 2048.0;
    for (int o = 0; o < 3; o++) { if (o >= oct) break; float k = smoothstep(0.6, 1.5, gTrPx * f);
      sm += a * mix(sTrVn(xz.x * f, xz.y * f, seed * 31 + o), 0.5, k); w += a; a *= 0.5; f *= 2.0; } return sm / w; }
  vec4 gTrJs = vec4(0.0); float gTrJw = 0.0;   // jset's result: (distance to the nearest line, its index, the band, open) + its width
  void sTrJset(vec2 xz, float th, float smin, float smax, int seed, float warpA, float shift){
    float nx = cos(th), nz = sin(th);
    float c = xz.x * -nz + xz.y * nx + (sTrFbm(xz, 16.0, seed, 3) - 0.5) * 2.0 * warpA + (sTrFbm(xz, 64.0, seed + 1, 2) - 0.5) * 0.5 * warpA + shift;
    float t = xz.x * nx + xz.y * nz, S = (smin + smax) * 0.5, J = (smax - smin) / S * 0.5, b = floor(c / S);
    float best = 1e9, li = 0.0, lo = -1e9;
    for (int k = 0; k < 4; k++) { float kk = b - 1.0 + float(k), pp = (kk + (sTrHh(int(kk), 0, seed + 2) - 0.5) * J) * S, dd = abs(c - pp);
      if (dd < best) { best = dd; li = kk; } if (pp <= c && pp > lo) lo = pp; }
    float op = smoothstep(0.45, 0.6, sTrVn(t / 160.0 + li * 13.1, 0.5, seed + 3));
    gTrJs = vec4(best, li, floor(lo / S + 0.5), op); gTrJw = 0.8 + 1.7 * sTrHh(int(li), 1, seed); }
  float sTrGl(float o, float d, float w){ float we = max(w, gTrPx * 0.75); return o * (1.0 - smoothstep(0.3, 1.0, d / we)) * (w / we); }
  // v1's fine terms on a field E (the soft levels' and the map's: Ef without them) -> the exposure, as macroAt: the 8 / 3.2 m mottle,
  // the threshold, then the 4.9 / 2 m speckles of green (the joints' cut is the vote's, after)
  float sTrFineE(float E, vec2 xz, float d){
    float fine = sTrFbm(xz, 256.0, 78, 3), ufine = sTrFbm(xz, 640.0, 79, 2), sw = 0.04 + 2.5e-5 * d;
    float e = smoothstep(0.46 - sw, 0.46 + sw, E + (fine - 0.5) * 0.5 + (ufine - 0.5) * 0.35);
    float sp1 = sTrFbm(xz, 420.0, 80, 3), sp2 = sTrFbm(xz, 1000.0, 81, 2);
    return e * (1.0 - min(1.0, smoothstep(0.56, 0.63, sp1) + smoothstep(0.6, 0.66, sp2) * 0.8) * (0.55 + 0.45 * smoothstep(0.3, 0.7, fine))); }
  // ONE JOINT SET: warped parallel lines S apart, open in segments along them, widened to the pixel and faded by the same ratio
  float sTrLine(vec2 xz, float th, float S, float wid, float seed){
    vec2 nn = vec2(cos(th), sin(th)), pp = vec2(-nn.y, nn.x);
    float c = dot(xz, pp) + (gVnoise(xz / 260.0 + seed) - 0.5) * 0.35 * S;   // (a gentle warp: slab edges run straight)
    float b = floor(c / S), dm = abs(c - (b + 0.5) * S); gTrBand = b;
    float op = smoothstep(0.40, 0.55, gVnoise(vec2(dot(xz, nn) / 240.0, b * 1.37 + seed))) * step(0.4, sTrH1(b * 2.3 + seed));   // (long open runs; 6 lines in 10)
    float w = wid * (0.7 + 0.9 * sTrH1(b + seed)), we = max(w, gTrPx * 0.9);
    return op * (w / we) * (1.0 - smoothstep(0.3, 1.0, dm / we));
  }
  // THE NETWORK: the slabs' edges - two sets (150 and 60 deg, ~38 / 46 m apart x the density: sparse, long, straight - A0's box,
  // 16 Nov), gone by uTrF.z (a line under a pixel only fizzes)
  float sTrJoints(vec2 xz){
#ifdef GS_TRLITE
    return 0.0;
#else
    float d = distance(vWPi, cameraPosition); if (d > uTrF.z) return 0.0;
    vec2 q = xz * uTrJ.x;
    // (17 Nov: v1's network itself - macroAt's four jsets, the regional 150 / 60 deg and the secondary 105 / 15 deg, their open runs and
    // their gating by the bands - the very lines of the macro texture's 1 m level, so the pattern runs on past it unchanged)
    sTrJset(q, 2.6179939, 10.0, 30.0, 8, 22.0, 0.0); vec4 A = gTrJs; float wA = gTrJw * 0.65;
    sTrJset(q, 1.0471976, 12.0, 38.0, 18, 18.0, sTrHh(int(A.z), 5, 7) * 150.0); vec4 B = gTrJs; float wB = gTrJw * 0.65;
    sTrJset(q, 1.8325957, 3.5, 10.0, 28, 6.0, sTrHh(int(A.z) * 7 + int(B.z), 7, 7) * 80.0); vec4 C = gTrJs; float wC = gTrJw * 0.4;
    sTrJset(q, 0.2617994, 4.5, 12.0, 38, 6.0, sTrHh(int(B.z) * 5 + int(A.z), 8, 7) * 80.0); vec4 D = gTrJs; float wD = gTrJw * 0.35;
    float oB = B.w * step(sTrHh(int(A.z) * 97 + int(B.y), 6, 7), 0.65), oC = C.w * step(sTrHh(int(A.z) * 31 + int(C.y), 9, 7), 0.7), oD = D.w * step(sTrHh(int(B.z) * 17 + int(D.y), 10, 7), 0.6);
    float g = max(max(sTrGl(A.w, A.x, wA) * (0.6 + 0.9 * sTrHh(int(A.y), 2, 7)), sTrGl(oB, B.x, wB) * (0.5 + 0.8 * sTrHh(int(B.y), 3, 7))),
                  max(sTrGl(oC, C.x, wC) * (0.35 + 0.5 * sTrHh(int(C.y), 4, 7)), sTrGl(oD, D.x, wD) * (0.3 + 0.45 * sTrHh(int(D.y), 5, 7))));
    gTrBand = B.z; gTrCell = sTrHh(int(A.z), int(B.z), 12); gTrCell2 = sTrHh(int(A.z), int(B.z), 13);   // (the slab between the two regional sets' lines)
    return g * (1.0 - smoothstep(uTrF.z * 0.5, uTrF.z, d));
#endif
  }
  // THE EXPOSURE: the share of rock that shows, from the raster's own rock share r - rock on the high, convex, steep ground,
  // less the valleys and the hollows (the tint's alpha: the terrain bias) and where the imagery sees green (pack B's NDVI, 10 m:
  // Ardent's rock cells are mostly vegetated, median 0.79); a mosaic of 40 / 8 m, speckles of green at 3-5 m, the joints' soil
  float sTrExpo(float r, vec2 xz, float slope, vec2 uv){
    // THE ISLAND'S MAP CARRIES THE MACRO (17 Nov, the user: "nothing in the game should have the macro pattern fade ... almost baked
    // into the image map of the map"): the tint's alpha is v1's exposure FIELD over the whole island (rock_ring_core bakeIsland, at
    // the map's texel; 0 = no rock within ~30 m) - thresholded here a pixel at a time with v1's fine terms as noise, exactly as the
    // macro texture's soft levels are (sTrMac): the same mosaic past the texture's 2 km, in the far tier and the outer ring
    float a = texture2D(uGTint, uv).a;
    gTrBias = 0.0;
    if (a < 0.004) return 0.0;
    float d = distance(vWPi, cameraPosition);
    return sTrFineE(a * 1.5 - 0.3, xz, d) * (1.0 - clamp(gTrJ / 0.5, 0.0, 1.0) * uTrJ.y);   // (v1's fine terms, exact: sTrFineE)
  }
  // THE MACRO TEXTURE (16 Nov, the user: "I'm really missing your macro textures" - the far ground "patchy, pixely"): the bench
  // v1's macro (trond_gen: the colour multiplier, the exposure, the green's chance, the height and its normal), which v1's
  // ground read A PIXEL AT A TIME over its patch; rock_ring.js computes it round the eye in three levels (1 / 2 / 4 m to
  // +-0.5 / 1 / 2 km) of one array, toroidal (uv = xz / the level's extent): uTrMR[L] the valid square, uTrMX (extents, on).
  // Read once a pixel in the vote (sTrMac: two reads a level, the finest valid level first, the next under its edge's fade);
  // where it lies the macro IS the rock's exposure (v1: the macro over the raster) and sTrPost's colour, green and height
  uniform highp sampler2DArray uTrMT; uniform vec4 uTrMR[4]; uniform vec4 uTrMX;   // (uTrMX: the extents of the levels 0-2, on; the 4th's is twice the 3rd's)
  vec4 gTrMA = vec4(0.0), gTrMB = vec4(0.0); float gTrIn = 0.0, gTrSoft = 0.0;
  float sTrMacW(vec2 xz, vec4 R){ vec2 d = min(xz - R.xy, R.zw - xz); return smoothstep(0.0, 0.06 * (R.z - R.x) + 1.0, min(d.x, d.y)); }
  float sTrMac(vec2 xz){
#ifdef GS_TRLITE
    return 0.0;
#else
    gTrMA = vec4(0.0); gTrMB = vec4(0.0); gTrIn = 0.0; gTrSoft = 0.0;
    if (uTrMX.w < 0.5) return 0.0;
    float w0 = sTrMacW(xz, uTrMR[0]), w1 = (1.0 - w0) * sTrMacW(xz, uTrMR[1]), w2 = (1.0 - w0 - w1) * sTrMacW(xz, uTrMR[2]), w3 = (1.0 - w0 - w1 - w2) * sTrMacW(xz, uTrMR[3]);
    vec4 a0 = vec4(0.0), b0 = vec4(0.0), aS = vec4(0.0), bS = vec4(0.0);
    if (w0 > 0.0) { vec2 u = xz / uTrMX.x; a0 = texture(uTrMT, vec3(u, 0.0)); b0 = texture(uTrMT, vec3(u, 1.0)); }
    if (w1 > 0.0) { vec2 u = xz / uTrMX.y; aS += texture(uTrMT, vec3(u, 2.0)) * w1; bS += texture(uTrMT, vec3(u, 3.0)) * w1; }
    if (w2 > 0.0) { vec2 u = xz / uTrMX.z; aS += texture(uTrMT, vec3(u, 4.0)) * w2; bS += texture(uTrMT, vec3(u, 5.0)) * w2; }
    if (w3 > 0.0) { vec2 u = xz / (uTrMX.z * 2.0); aS += texture(uTrMT, vec3(u, 6.0)) * w3; bS += texture(uTrMT, vec3(u, 7.0)) * w3; }
    float wS = w1 + w2 + w3; gTrIn = w0 + wS; if (gTrIn <= 0.0) return 0.0;
    // THE SOFT LEVELS (2 / 4 m, past the relief's reach - the user, 17 Nov: "low definition, high pixels"): they hold the exposure's
    // FIELD (rock_ring_core macroTile soft), not the decision - it is thresholded HERE, a pixel at a time, with v1's fine terms
    // added as value noise at their own cells (the 8 / 3.2 m mottle, the 4.9 / 2 m green speckles) and the edge widened with the
    // distance (an anti-aliased threshold, not a shimmer): crisp edges at any texel, no memory, no read
    if (wS > 0.0) { aS /= wS; bS /= wS;
      float e = sTrFineE(aS.a * 1.5 - 0.3, xz, distance(vWPi, cameraPosition));   // (v1's fine terms, exact: the 1 m level's own pattern past it)
      aS.a = e; bS.b = max(bS.b, 1.0 - e); }
    gTrMA = (a0 * w0 + aS * wS) / gTrIn; gTrMB = (b0 * w0 + bS * wS) / gTrIn; gTrSoft = wS / gTrIn;
    return gTrIn;
#endif
  }
  // the exposure a pixel: the macro texture's where it lies (mw), else the relief vertex's, else the procedural law
  float sTrE(float r, vec2 xz, float slope, vec2 uv, float mw){
    if (vRM.w > 3.5) return 1.0;   // (a BOULDER - rock_ring.js, vRM.w 4: rock, whatever the ground round it)
    float e0 = mw > 0.999 ? 0.0 : (vRM.w > 1.5 ? vRX.x : sTrExpo(r, xz, slope, uv));
    return mix(e0, gTrMA.a, mw);
  }
  // THE ROCK CANDIDATE'S SAMPLE, AFTER THE CHAIN: the far fade to the slab's mean, the micro detail (the 'cliff' photograph at
  // its own 6.86 m: brightness over its mean and its normal, biplanar - the top and the dominant side), the macro colour
  // (weathering zones, the joints' dirt, the hollows, the outcrop's margin, wet streaks), the green (the macro's chance, the
  // tile's cracks - its low texels - and what faces the sky; the ground's own grassRock, desaturated), the roughness, brightness
  // the micro detail's hex read (the splat's sTile): three rotated, offset taps on a triangle lattice, height-blended - one read
  // site (sTrTapM), inlined three times a plane; no 'out' on the sample chain (these are R1's own functions)
  vec2 sTrVst(vec2 v){ return vec2(v.x + 0.5 * v.y, v.y * 0.8660254) * 0.5; }
  vec4 gTrMC = vec4(0.0), gTrMN = vec4(0.0), gTrHN = vec4(0.0);   // (the hex read's normal: a global - no 'out' on the chain)
  void sTrTapM(vec2 uv){ gTrMC = texture(uSplat, vec3(uv, uTrL.z), uSFilt.x); gTrMC.rgb *= gTrMC.rgb; gTrMN = texture(uSplatN, vec3(uv, uTrL.z), uSFilt.x); }
  vec4 sTrHexM(vec2 st){
    vec2 sk = mat2(1.0, 0.0, -0.57735027, 1.15470054) * (st * 2.0);
    vec2 base = floor(sk); vec3 t = vec3(fract(sk), 0.0); t.z = 1.0 - t.x - t.y;
    float s = step(0.0, -t.z), s2 = 2.0 * s - 1.0;
    vec3 w = vec3(-t.z * s2, s - t.y * s2, s - t.x * s2);
    vec2 V1 = base + vec2(s, s), V2 = base + vec2(s, 1.0 - s), V3 = base + vec2(1.0 - s, s);
    vec2 r1 = sHash2(V1), r2 = sHash2(V2), r3 = sHash2(V3);
    float a1 = r1.x * 6.2832, a2 = r2.x * 6.2832, a3 = r3.x * 6.2832;
    sTrTapM(mat2(cos(a1), sin(a1), -sin(a1), cos(a1)) * (st - sTrVst(V1)) + r1 * 7.3); vec4 c1 = gTrMC, n1 = gTrMN;
    sTrTapM(mat2(cos(a2), sin(a2), -sin(a2), cos(a2)) * (st - sTrVst(V2)) + r2 * 7.3); vec4 c2 = gTrMC, n2 = gTrMN;
    sTrTapM(mat2(cos(a3), sin(a3), -sin(a3), cos(a3)) * (st - sTrVst(V3)) + r3 * 7.3); vec4 c3 = gTrMC, n3 = gTrMN;
    vec3 h = sHweights3(c1.a, w.x, c2.a, w.y, c3.a, w.z, 0.2);
    gTrHN = n1 * h.x + n2 * h.y + n3 * h.z; return c1 * h.x + c2 * h.y + c3 * h.z; }
  Smp sTrPost(Smp o, vec3 P, float slope){
    vec3 nG = gTrN; float d = distance(P, cameraPosition); vec2 xz = P.xz;
    o.n.xyz /= max(uSNrm.x, 1e-3);   // (the tiles' relief is at its own scale: sSplat multiplies every set's by nrmK, 3 - made for the aerials' weak normals; x3 here drew every groove black)
    { float fd = 0.8 * smoothstep(uTrK.x, max(uTrK.y, uTrK.x + 1.0), d); o.c.rgb = mix(o.c.rgb, uTrMeanS.rgb, fd); o.n.xyz *= 1.0 - fd; }
    float fx = nG.x * nG.x, fz = nG.z * nG.z;
    bool rg = vRM.w > 1.5;   // a RELIEF vertex (rock_ring.js): the macro is its own (the bench v1's macro texture, per vertex)
    // A BOULDER (vRM.w 4, 17 Nov, the user: "the mesh rocks are much too white ... the weathering has not gone through"): drawn with
    // the ground's own material so it wears the rock's whole look - its tone is its vertex's, not the ground's macro under it
    float mtw = vRM.w > 3.5 ? 0.0 : gTrIn;
#ifndef GS_TRLITE
    // THE PBR MICRO DETAIL (the bench v1's): the 'cliff' photograph at its natural 6.86 m, HEX-tiled and TRIPLANAR on the smooth
    // normal (weights ^8) - its luminance over its raw mean modulates the colour, its normal is added (x0.6); out by 60-180 m
    float kd = (1.0 - smoothstep(uTrF.x, max(uTrF.y, uTrF.x + 1.0), d)) * step(0.5, uTrK.z);
    if (kd > 0.01) {
      vec2 a8 = pow(vec2(length(nG.xz), abs(nG.y)), vec2(8.0)); vec2 h2 = nG.xz * nG.xz; h2 *= h2;
      float f8 = h2.y / max(h2.x + h2.y, 1e-8); vec3 tw = vec3(a8.x * (1.0 - f8), a8.y, a8.x * f8) / max(a8.x + a8.y, 1e-6);
      vec4 tc = vec4(0.0); vec3 tn = vec3(0.0);
      if (tw.y > 0.01) { tc += sTrHexM(xz / 6.86) * tw.y; vec2 q = gTrHN.xy * 2.0 - 1.0; tn += vec3(q.x, 0.0, q.y) * tw.y; }
      if (tw.x > 0.01) { tc += sTrHexM(P.zy / 6.86) * tw.x; vec2 q = gTrHN.xy * 2.0 - 1.0; tn += vec3(0.0, q.y, q.x) * tw.x; }
      if (tw.z > 0.01) { tc += sTrHexM(P.xy / 6.86) * tw.z; vec2 q = gTrHN.xy * 2.0 - 1.0; tn += vec3(q.x, q.y, 0.0) * tw.z; }
      float rel = clamp(gLuma(tc.rgb) / max(uTrS.z, 1e-3), 0.35, 2.2);
      o.c.rgb *= mix(1.0, rel, uTrM.x * kd);
      o.n.xyz += tn * uTrM.y * kd;
      o.c.a = mix(o.c.a, o.c.a * 0.75 + tc.a * 0.25, kd);
    }
#endif
    // THE MACRO: on a relief vertex the worker's (v1's own law: zones, the film, the joints' dirt, the hollows, the margin, the wet
    // streaks); elsewhere its procedural stand-in (the far ground)
    float jf = clamp(gTrJ / 0.5, 0.0, 1.0), hollow = clamp(-gTrBias * 2.0, 0.0, 1.0);
    float edgeR = smoothstep(0.15, 0.35, gTrR0) * (1.0 - smoothstep(0.45, 0.8, gTrR0));
    vec3 mult;
    if (rg) mult = vRM.rgb;
    else {
      mult = vec3(0.55 + 0.40 * smoothstep(0.3, 0.75, gVnoise(xz / 170.0 + 1.3)));
      mult = mix(mult, mult * vec3(1.06, 1.0, 0.9), smoothstep(0.6, 0.8, gVnoise(xz / 340.0 + 7.0)) * 0.7);
      mult = mix(mult, vec3(0.40, 0.38, 0.30), jf * uTrJ.z);
      mult = mix(mult, vec3(0.55, 0.50, 0.40), hollow * uTrJ.w);
      mult = mix(mult, vec3(0.50, 0.46, 0.36), edgeR * 0.7);
      float st = smoothstep(0.55, 0.85, gVnoise(vec2((fx > fz ? P.z : P.x) / 2.2, P.y / 26.0)) * 0.7 + hollow * 0.45) * smoothstep(38.0, 55.0, slope);
      mult = mix(mult, vec3(0.38, 0.38, 0.34), st * uTrF.w);
    }
    mult = mix(mult, gTrMA.rgb * 1.5, mtw);
    mult = mix(mult, vec3(0.40, 0.38, 0.30), jf * uTrJ.z * mtw * gTrSoft);   // (the soft levels' joints: the pixel's own lines, as the exposure's cut above)   // (the macro texture where it lies: v1's own, a pixel at a time)
    o.c.rgb *= mult;
    o.c.rgb *= mix(vec3(1.0), uTrW.rgb, uTrW.a) * uTrS.w;   // (uTrW.rgb is neutral now: the film is the imagery's tint, laid on in the macro step below)   // THE BLEND WITH THE GRASS (16 Nov, the user: "a value issue"): the rock's value in proportion to the game's grass, a film of its hue
    { float hN = mix(rg ? vRX.y : 0.0, gTrMB.a, mtw), wh = max(rg ? 1.0 : 0.0, mtw);   // the macro's height into the blend's (v1)
      o.c.a = mix(o.c.a, clamp(o.c.a * 0.6 + hN * 0.6 - 0.1, 0.0, 1.0), wh); }
    if (!rg) o.n.xyz += vec3(gTrMB.r * 2.0 - 1.0, 0.0, gTrMB.g * 2.0 - 1.0) * mtw;   // its normal off the relief (v1: on the displaced mesh the geometry IS it)
    // THE GREEN (v1): the macro's chance, the tile's cracks (its low texels; on the relief the masses' crevices too) and what faces
    // the sky, broken by two noises, filling the LOW texels first; the ground's own grass set read from above, moss where thin
    float hm = o.c.a;
    float n1g = gVnoise(xz / 7.0 + 3.1), n2g = gVnoise(xz / 1.7 - 9.4);
    float vegM = rg ? (vRM.w > 3.5 ? 0.0 : vRM.w - 2.0) : clamp(jf + hollow * 0.6 + (1.0 - smoothstep(14.0, 30.0, slope)) * 0.55 + edgeR * 0.6, 0.0, 1.0) * (0.55 + 0.45 * gVnoise(xz / 21.0 + 5.0));
    vegM = mix(vegM, gTrMB.b, mtw);
    float crackM = 1.0 - smoothstep(0.10, 0.32, hm);
    if (rg) { crackM = max(crackM, vRX.z * 0.9); o.c.rgb *= mix(1.0, 0.55, vRX.z) * (0.9 + 0.2 * vRX.w); }   // the masses' crevices darker, each mass its own tone
    float up = smoothstep(0.80, 0.96, nG.y) * (0.35 + 0.65 * n1g);
    float Gv = clamp((vegM * 1.15 + crackM * 0.6 + up * 0.55) * uTrG.x, 0.0, 1.0) * (0.55 + 0.6 * n2g);
    float gw = clamp((Gv * 1.35 - hm) * 3.0, 0.0, 1.0);
    if (gw > 0.003) {
      vec3 gr = texture(uSplat, vec3(xz / 5.0, uTrL.w), uSFilt.x).rgb;
      gr *= gr;   // (sRGB -> linear, the square: a green's colour, not a set's texel)
      gr *= uSGrade[int(uTrL.w + 0.5)].rgb;   // (the game's own grass, graded as the game grades it - the user: "use the same textures as the game already uses": the green in the rock is the grass around it)
      vec3 green = mix(vec3(0.045, 0.058, 0.022) * (0.8 + 0.6 * n2g), gr, smoothstep(0.3, 0.8, Gv));
      green = mix(vec3(gLuma(green)), green, uTrG.z);   // (the green's saturation: 1 = the bench v1's)
      gTrGw = max(gTrGw, gw);
      green *= uTrX.y;   // (17 Nov, IN THE GAME: the green in the rock 2.3 x v1's moss under the game's light - its brightness, rockGreenK)
      o.c.rgb = mix(o.c.rgb, green, gw); o.n.xyz *= 1.0 - 0.6 * gw; o.n.w = mix(o.n.w, uTrG.y, gw); o.c.a = mix(o.c.a, 0.2, gw);
    }
    o.n.w = clamp(o.n.w * uTrG.w, 0.02, 1.0);   // the bare stone's roughness (the tile's maps x the dial)
    o.c.rgb *= uTrK.w;
    return o;
  }
  Smp gSNear, gSFar, gSOut;
  bool sMatPass(int i, int pass, vec3 P, vec3 tw, float seaAng, float fw, float slope){
    vec4 A = uSMatA[i]; vec4 S = uSMatS[i]; vec4 M = uSMatM[i];
    // THE BLEND'S DEPTH, A DIAL (PERF 2026-09-23): a type's 2nd and 3rd sets are its dearest pixels (each set hex-tiled,
    // colour + normal, triplanar on a slope: one set per type measured 8-10 ms cheaper at 5120 x 1440). uSNearN 1 =
    // one set everywhere (the lower tiers), uSFarN 1 = one set past the detail fade, where a blotch is a few pixels
#ifdef SPLAT_ONE
    A.y = -1.0; A.z = -1.0;
#else
    if (uSNearN < 1.5) { A.y = -1.0; A.z = -1.0; }
#endif
    Smp o; o.c = vec4(0.5, 0.5, 0.5, 0.5); o.n = vec4(0.0, 0.0, 0.0, 0.8);
    if (A.x < 0.0) { gSOut = o; return pass == 0; }
    float ang = A.w > 1.5 ? 1e-4 : (A.w > 0.5 ? seaAng : 0.0);   // (2: PLAIN - never turned, no hex: R1's face tile, its streaks; v1 drew it plain - the hex chopped them into chevrons)
    float period = max(M.x, 0.5) * 6.0, sharp = M.y * 2.0;   // 2x (4x cut the sets into hard blotches once lit in the game)
#ifdef SPLAT_ONE
    float m1 = 0.0, m2 = 0.0;
#else
    float m1 = A.y >= 0.0 ? gfMixK(P.xz, period, 0.52 - M.z, sharp) : 0.0;
    float m2 = A.z >= 0.0 ? gfMixK(P.xz + vec2(101.0, -77.0), period * 1.61, 0.52 - M.w, sharp) : 0.0;
#endif
    vec4 F = uSMatF[i], FS = uSMatFS[i];
    if (F.x < 0.0) { F.x = A.x; FS.x = S.x; } if (F.y < 0.0) { F.y = A.y; FS.y = S.y; } if (F.z < 0.0) { F.z = A.z; FS.z = S.z; }
#ifdef SPLAT_ONE
    F.y = -1.0; F.z = -1.0;
#else
    if (uSFarN < 1.5) { F.y = -1.0; F.z = -1.0; }
#endif
    // THE SAME SETS ARE THE SAME (GROUND-COST G2075): the near and far triplets compared on the sets a pixel can wear - an absent
    // set's scale slot (forest's near 81 / 3 / 0 against its far 81 / 0 / 0, one set each at 'lean') no longer makes two
    // identical samples of the band (100-400 m) - and a scale within 1 % (heath's 15.04 near, 15 far) is the same tile
    vec3 sm = vec3(1.0, A.y >= 0.0 ? 1.0 : 0.0, A.z >= 0.0 ? 1.0 : 0.0);
    bool same = F.xyz == A.xyz && all(lessThanEqual(abs(FS.xyz - S.xyz) * sm, 0.01 * abs(S.xyz) + 1e-4));
    bool needN = fw < 0.999, needF = fw > 0.001 && !(same && needN);
    bool run = pass == 0 ? needN : needF, last = pass == 0 ? !needF : needF;   // exactly one pass completes a type
    if (!run && !last) return false;
    if (run) { Smp r = sTriplet(pass == 0 ? A : F, pass == 0 ? S : FS, P, tw, ang, m1, m2); if (pass == 0) gSNear = r; else gSFar = r; }
    if (!last) return false;
    Smp fb = gSNear; if (needF) fb = gSFar;   // (no ?: on a struct in WebGL)
    if (fw <= 0.001) o = gSNear;
    else if (fw >= 0.999) o = fb;
    else { o.c = (1.0 - fw) * gSNear.c + fw * fb.c; o.n = (1.0 - fw) * gSNear.n + fw * fb.n; }
    vec4 V = uSVary[i];
    if (V.y > 0.0 || V.x > 0.0) { vec2 gf = gfShade(P.xz, V.z); o.c.rgb = gfHueTurn(o.c.rgb, gf.x * V.x) * (1.0 + gf.y * V.y); }
    gSRel = gLuma(o.c.rgb) / max(uSLum[int(A.x + 0.5)], 1e-3);   // the texel over its set's mean: the texture alone, no set colour
    if ((i == 3 || i == 7) && uSPud.y > 0.0) {   // the pools: muskeg AND scrub (the user, 2026-09-21: the scrub is the muskeg)
      o.c.rgb = mix(o.c.rgb, mix(o.c.rgb * uSPud2.z, vec3(0.022, 0.030, 0.034), gSPoolD), gSPoolM);   // still water, linear (the mask: sPools)
      o.n = mix(o.n, vec4(0.0, 0.0, 0.0, 0.03), gSPoolM * gSPoolD);
    }
    gSOut = o; return true;
  }
  // the cell's code as the vote reads it: clamped to the grid (an edge cell repeats, as the old linear read's clamp did), bit 7
  // (G2075's one-code flag) masked, 15 the ceiling not 11 (a premises cover polygon stamps 15 lush; a byte over it read as shingle)
  int sCodeAt(ivec2 cell, ivec2 gmax){
    return min(int(texelFetch(uGPackB, clamp(cell, ivec2(0), gmax), 0).g * 255.0 + 0.5) & 127, 16);
  }
  // THE SPLAT: macro = the stack's colour (lit by the game's sun after)
  vec3 sSplat(vec3 macro, vec3 nGeo, vec3 nTri, float canopy, vec2 uv, float sd, float lsd){
    gSN = vec3(0.0); gSRough = 0.9;
    gTrN = nGeo; gTrR0 = 0.0; gTrR = 0.0; gTrJ = 0.0; gTrBias = 0.0; gTrPx = length(fwidth(vWPi.xz)) * uTrJ.x;
#ifdef GS_FLAT
    return macro;
#endif
    gSPixM = max(length(fwidth(vWPi.xz)), 1e-4);   // here, before any branch: the derivative is the whole quad's
    vec2 xz = vWPi.xz, p = xz;
    float slope = degrees(acos(clamp(nGeo.y, 0.0, 1.0)));
    gSSlope = slope;   // the pools read it in sMat (2026-09-23)
    if (uSSplit2.z > 0.0) { vec2 q = xz / 23.0; p += (vec2(gVnoise(q), gVnoise(q + 77.0)) - 0.5) * 2.0 * uSSplit2.z; }
#ifdef SPLAT_ONE
    // (G2075: THE LEAN PROGRAM'S VOTE - the full programs keep the arrays below: in a program with three sets a type the
    // registers linked 4-5 s slower cold under ANGLE/D3D (cold_links_bench 2026-10-06, the reason not yet bisected) - lean only)
    // THE VOTE IN REGISTERS (GROUND-COST G2075): the 5 x 5 kernel's codes gathered into five (code, weight) slots - no array
    // written at a computed index (w[code] += k: an indexable temp, local memory on D3D), the cell read by texelFetch (no
    // filter, no derivative). A sea cell is its own sum (its dry share, below); a lake cell votes as muskeg at once (it did
    // after the normalisation: the same, the sums are linear). A sixth distinct code in one kernel is dropped (the blend
    // normalises by what it keeps).
    int k0 = -1, k1 = -1, k2 = -1, k3 = -1, k4 = -1; float v0 = 0.0, v1 = 0.0, v2 = 0.0, v3 = 0.0, v4 = 0.0, w0r = 0.0;
    vec2 g = (p - uGGrid.xy) / uGCell - 0.5;
    vec2 b = floor(g), f = g - b;
    float R = max(uSSplit2.w, 0.3), wsum = 0.0;
    ivec2 gmax = ivec2(uGGrid.zw / uGCell + 0.5) - 1;
    // THE ONE-CODE CELL (render_world ttFlagged: bit 7 = every cell of this window is one code): one tap, the same weights - a
    // land code all of the kernel (1 after the normalisation), or the sea all of it (its share, the bed's sand)
    int cc = int(texelFetch(uGPackB, clamp(ivec2(b), ivec2(0), gmax), 0).g * 255.0 + 0.5);
    if (cc >= 128) { int c = min(cc - 128, 16); if (c == 1) c = 3; wsum = 1.0; if (c == 0) w0r = 1.0; else { k0 = c; v0 = 1.0; } }
    else
    // (the bounds a uniform, 2: tried against the full program's +4 s cold link - no help there, harmless here; texelFetch takes
    // no derivative, so a real loop is free to diverge)
    for (int j = -uSVoteR; j <= uSVoteR; j++) for (int i = -uSVoteR; i <= uSVoteR; i++) {
      vec2 o = vec2(float(i), float(j));
      float dk = length(o - f) / R;
      if (dk < 1.0) {
        float k = (1.0 - dk) * (1.0 - dk);
        int c = sCodeAt(ivec2(b + o), gmax);
        wsum += k;
        if (c == 0) w0r += k;
        else {
          if (c == 1) c = 3;
          if (c == k0) v0 += k; else if (c == k1) v1 += k; else if (c == k2) v2 += k; else if (c == k3) v3 += k; else if (c == k4) v4 += k;
          else if (k0 < 0) { k0 = c; v0 = k; } else if (k1 < 0) { k1 = c; v1 = k; } else if (k2 < 0) { k2 = c; v2 = k; } else if (k3 < 0) { k3 = c; v3 = k; } else if (k4 < 0) { k4 = c; v4 = k; }
        }
      }
    }
    // THE BANK'S ZONE AND ITS NOISE (SHORES-2 G1956): within the bank's reach of a lake's line or of the coast. The noise
    // (two octaves of the hook's value noise, -0.5..0.5) breaks every edge the shore draws - the slope's ramp, the wet line,
    // the sea's sand under the water - so none of them is a ruler line along a row of the mesh or a height over the water
    float bR = max(uSBank.x, 1.0);
    float bankZ = step(0.5, uSBank.x) * max((1.0 - smoothstep(0.6 * bR, bR, -lsd)) * (1.0 - step(1.0, lsd)),
                                            (1.0 - smoothstep(0.6 * bR, bR, sd)) * step(-8.0, sd));
    float bn = 0.0;
    // (SHORES G1503, below: the sea's dry share is taken out of the normaliser)
    float landF = (wsum - w0r) / max(wsum, 1e-4);
    float dry = smoothstep(-0.8, 0.3, vWPi.y) * smoothstep(0.02, 0.3, landF);
    float inv = 1.0 / max(wsum - w0r * dry, 1e-4);
    v0 *= inv; v1 *= inv; v2 *= inv; v3 *= inv; v4 *= inv;
    // the sea's wet share is the bed's sand (4): into code 4's slot, else the first free one
    { float sea = w0r * inv * (1.0 - dry);
      if (sea > 0.0) { if (k0 == 4) v0 += sea; else if (k1 == 4) v1 += sea; else if (k2 == 4) v2 += sea; else if (k3 == 4) v3 += sea; else if (k4 == 4) v4 += sea;
        else if (k0 < 0) { k0 = 4; v0 = sea; } else if (k1 < 0) { k1 = 4; v1 = sea; } else if (k2 < 0) { k2 = 4; v2 = sea; } else if (k3 < 0) { k3 = 4; v3 = sea; } else if (k4 < 0) { k4 = 4; v4 = sea; } } }
    float lakeM = 0.0;
    if (uSLakeE.y > 0.5) lakeM = smoothstep(-uSLakeE.x * 0.5, uSLakeE.x * 0.5, lsd);
    float sCliff = uTrOn > 0.5 ? smoothstep(uTrS.x, uTrS.y, slope) : smoothstep(uSSplit.x, uSSplit.y, slope);   // (R1: the rock's own slab -> face split)
    float sOld   = smoothstep(uSSplit.z, uSSplit.w, canopy);
    float sDense = smoothstep(uSSplit2.x, uSSplit2.y, canopy);
    // THE CARVED BANK IS ROCK WHERE IT IS STEEP (SHORES G1500, the user 2026-10-04: the lake banks "read as steep, stretched
    // slopes"). LAKE-HOLES carves the bed and its bank into the DEM (28_island lakeBed): within the bank's reach of a lake's
    // line a face the carve made steep wore the hill's own grass or forest floor, and the macro's 10 m imagery (the tint, the
    // radar) was laid on it from above - stretched down the face. There, past the slope's lo..hi, every code that is not
    // already mineral hands its weight to the rocky shore (11: the dark foreshore, its pale stones and tufted upper shore - the island's own
    // shore material; the cliff's pale rock read as a quarry ring round a lake); the macro gives way on it below
    // (a texture from above has nothing to say about a face). A bank the carve left gentle keeps its ground.
    // (SHORES G1503: and the sea's own rise - the DEM climbs off a coast the shelf meets at -5 m; its steep first metres wore
    // the sea's sand, then the forest floor laid from above)
    // SHORES-2 (the user, 2026-10-05: "the transitions with the other ground materials are much too harsh ... it's like you simply
    // apply a setting to a cell, with no management of transitions and blending"): THE BANK IS ITS OWN CODE (17: its own rock,
    // the world rail's) and its WEIGHT IS A SOFT RAMP - the slope it reads is the SMOOTH one (the vertex normals, glslMap: the
    // flat facet's had cut the rock along the mesh's triangles - the user's sea_rocky saw-teeth and sea_shingle's straight top),
    // widened by bankSoft each side and swung by the noise (bankJit deg), so the rock thins into the cover over metres along a
    // ragged line; the codes' own height blend (the candidates below) then lets the taller texel win inside that ramp
    float gSBank = 0.0, gSBankM = 0.0;
#ifdef GS_NOBANK
    bankZ = 0.0;
#endif
    if (bankZ > 0.0) {
      vec2 q = (xz + vWPi.y * vec2(0.71, -0.59)) / max(uSBank2.z, 0.5);   // (the height in it: on a face a noise of xz alone runs in vertical streaks)
      bn = gVnoise(q * 0.21 - 5.1) * 0.45 + gVnoise(q) * 0.35 + gVnoise(q * 2.71 + 17.3) * 0.2 - 0.5;   // (three octaves: a far bank's edge is ragged too)
      float sj = slope + bn * uSBank2.y;
      gSBank = bankZ * smoothstep(uSBank.y - uSBank2.x, uSBank.z + uSBank2.x, sj);
      // THE CREST OF THE SEA'S STEP (G1959): the land keeps its own height to the coastline and the shelf drops to -5 m just
      // past it (28_island seaFloor), so the face's top is the first row of land vertices - a long line at one height. The
      // rock spills over it by up to bankLip m, ragged, where the ground stands over the water (a real step, not a flat beach)
      gSBank = max(gSBank, step(0.01, uSBankLip) * step(-8.0, sd) * (1.0 - smoothstep(uSBankLip * 0.35, max(uSBankLip, 0.02), sd + bn * uSBankLip * 1.2))
                           * smoothstep(0.3, 1.0, vWPi.y) * 0.95);   // (no branch of its own: a branch is link time, COLD-LINKS)
      gSBankM = bankZ * smoothstep(uSBank.y - 4.0 - uSBank2.x, uSBank.y + 4.0, sj);   // the macro gives way as the rock comes
      // (G2075: the handover per slot, BEFORE the derived splits - every slot's whole weight but scree's and rock's (5, 6) gives gSBank of
      // itself to the bank, which rides slot 1 (BANK_SLOT: a lake's raster code, muskeg in the vote - never a slot, never handing to itself);
      // rock keeps its full weight and its cliff (12) is cut from it after, 13 / 14 lose their parent's share - SHORES-2's loop, in slots)
      float mv = 0.0, kb = 1.0 - gSBank;
      if (k0 > 1 && k0 != 5 && k0 != 6) { mv += v0 * gSBank; v0 *= kb; }
      if (k1 > 1 && k1 != 5 && k1 != 6) { mv += v1 * gSBank; v1 *= kb; }
      if (k2 > 1 && k2 != 5 && k2 != 6) { mv += v2 * gSBank; v2 *= kb; }
      if (k3 > 1 && k3 != 5 && k3 != 6) { mv += v3 * gSBank; v3 *= kb; }
      if (k4 > 1 && k4 != 5 && k4 != 6) { mv += v4 * gSBank; v4 *= kb; }
      if (mv > 0.0) { if (k0 < 0) { k0 = 1; v0 = mv; } else if (k1 < 0) { k1 = 1; v1 = mv; } else if (k2 < 0) { k2 = 1; v2 = mv; } else if (k3 < 0) { k3 = 1; v3 = mv; } else if (k4 < 0) { k4 = 1; v4 = mv; }
 }   // (all five full - 0.03 % of kernels: the share is dropped, the blend normalises by what it keeps)
    }
#ifndef GS_NOTROND
    // R1: THE EXPOSURE rewrites the rock slot's share where the raster has rock (sTrExpo); the others scale to make room, and a
    // kernel all rock hands what it frees to heath (2) and forest (8) - new slots if they are not there
    if (uTrOn > 0.5) {
      float r = (k0 == 6 ? v0 : 0.0) + (k1 == 6 ? v1 : 0.0) + (k2 == 6 ? v2 : 0.0) + (k3 == 6 ? v3 : 0.0) + (k4 == 6 ? v4 : 0.0);
      gTrR0 = r; gTrR = r;
      float mw = sTrMac(xz);
      bool rgv = vRM.w > 1.5 || mw > 0.0;   // a relief vertex or the macro texture: the macro's exposure IS the rock (v1: the macro over the raster), a slot made if the raster had none
      if (rgv && r <= 0.02) { if (k4 < 0) { k4 = 6; v4 = 0.0; } else if (k3 < 0) { k3 = 6; v3 = 0.0; } r = 0.0; }
      if (r > 0.02 || rgv) {
        // (17 Nov, the user: "still no detail texture" far away - v1's stone is POLYGONS: its exposure cut by the joints' soil at every
        // distance (its 0.78 m texture); the soft levels (2-8 m) and the map's field had no joints past 900 m - soft blotches. The joints
        // are drawn here once a pixel (widened to the pixel, faded by the same ratio: sTrLine) and cut the soft share's exposure)
        if (mw < 0.999 || gTrSoft > 0.0) { gTrJ = sTrJoints(xz); gTrMA.a *= 1.0 - clamp(gTrJ / 0.5, 0.0, 1.0) * uTrJ.y * gTrSoft; }   // (the 1 m level holds its own)
        float e = sTrE(r, xz, slope, uv, mw), ko = (1.0 - e) / max(1.0 - r, 1e-3);
        v0 = k0 == 6 ? e : v0 * ko; v1 = k1 == 6 ? e : v1 * ko; v2 = k2 == 6 ? e : v2 * ko; v3 = k3 == 6 ? e : v3 * ko; v4 = k4 == 6 ? e : v4 * ko;
        float fr = 1.0 - r < 1e-3 ? 1.0 - e : 0.0;
        if (fr > 0.0) {   // (a kernel all rock fills from k0: the last two slots are free - fewer lines in the program than a search)
          if (k4 < 0) { k4 = 8; v4 = fr * 0.7; } if (k3 < 0) { k3 = 2; v3 = fr * 0.3; }
        }
        gTrR = e;
      }
    }
#endif
#else
    float w[${NCODE}]; for (int i = 0; i < uSNCode; i++) w[i] = 0.0;
    vec2 g = (p - uGGrid.xy) / uGCell - 0.5;
    vec2 b = floor(g), f = g - b;
    float R = max(uSSplit2.w, 0.3), wsum = 0.0;
    ivec2 gmax = ivec2(uGGrid.zw / uGCell + 0.5) - 1;
    // ONE-CODE (20 Dec; the lean program's since G2075): a cell flagged bit 7 (oneCode: all of its vote window is one code) is one tap, the same weights
    int cc = int(texelFetch(uGPackB, clamp(ivec2(b), ivec2(0), gmax), 0).g * 255.0 + 0.5);
    if (cc >= 128 && uSOne > 0.5) { w[min(cc - 128, 16)] = 1.0; wsum = 1.0; }
    else for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
      vec2 o = vec2(float(i), float(j));
      float d = length(o - f) / R;
      if (d >= 1.0) continue;
      float k = (1.0 - d) * (1.0 - d);
      w[sCodeAt(ivec2(b + o), gmax)] += k; wsum += k;
    }
    // THE BANK'S ZONE AND ITS NOISE (SHORES-2 G1956): within the bank's reach of a lake's line or of the coast. The noise
    // (two octaves of the hook's value noise, -0.5..0.5) breaks every edge the shore draws - the slope's ramp, the wet line,
    // the sea's sand under the water - so none of them is a ruler line along a row of the mesh or a height over the water
    float bR = max(uSBank.x, 1.0);
    float bankZ = step(0.5, uSBank.x) * max((1.0 - smoothstep(0.6 * bR, bR, -lsd)) * (1.0 - step(1.0, lsd)),
                                            (1.0 - smoothstep(0.6 * bR, bR, sd)) * step(-8.0, sd));
    float bn = 0.0;
    // (SHORES G1503, below: the sea's dry share is taken out of the normaliser - no loop of its own)
    float w0r = w[0], landF = (wsum - w0r) / max(wsum, 1e-4);
    float dry = smoothstep(-0.8, 0.3, vWPi.y) * smoothstep(0.02, 0.3, landF);
    float wnrm = max(wsum - w0r * dry, 1e-4);
    for (int i = 0; i < uSNCode; i++) w[i] /= wnrm;
    // THE SEA VOTES AS SAND UNDER THE WATER ONLY (SHORES G1503, the user 2026-10-04: the island's banks against the sea "blend
    // with an unknown texture/color reminding the sand, but without material. Messy, everything needs to have a proper ground
    // cover"). A sea cell voted as the beach (4) everywhere: the 5 x 5 kernel carried that sand up to ~30 m onto EVERY coast -
    // under the forest, over the rock, on the coast's steep rise, where its pale rippled set stretched. Over the waterline the
    // sea's share now goes to the land's own codes round the pixel (shingle stays shingle, rock rock, the forest floor runs
    // down to the water, a beach is the beach code's own); under it the bed is the sand it was (G460.5: the shallows show it)
    // (the land's codes were normalised over wsum less the sea's dry share above: they carry it; the rest is the bed's sand)
    w[4] += w[0] * (1.0 - dry); w[0] = 0.0;
    float lakeM = 0.0;
    if (uSLakeE.y > 0.5) lakeM = smoothstep(-uSLakeE.x * 0.5, uSLakeE.x * 0.5, lsd);
    // a LAKE cell votes as its shore (muskeg, a muddy margin): the ground under and round the water is ground;
    // the bed paint and the surface quad do the water (a voteless cell fell back to the stack's pale blue - the
    // stair-step band round every lake)
    w[3] += w[1]; w[1] = 0.0;
    float sCliff = uTrOn > 0.5 ? smoothstep(uTrS.x, uTrS.y, slope) : smoothstep(uSSplit.x, uSSplit.y, slope);   // (R1: the rock's own slab -> face split)
    float sOld   = smoothstep(uSSplit.z, uSSplit.w, canopy);
    float sDense = smoothstep(uSSplit2.x, uSSplit2.y, canopy);
    w[12] = w[6] * sCliff; w[6] *= 1.0 - sCliff;
    w[13] = w[8] * sOld;   w[8] *= 1.0 - sOld;
    w[14] = w[7] * sDense; w[7] *= 1.0 - sDense;
    // THE CARVED BANK IS ROCK WHERE IT IS STEEP (SHORES G1500, the user 2026-10-04: the lake banks "read as steep, stretched
    // slopes"). LAKE-HOLES carves the bed and its bank into the DEM (28_island lakeBed): within the bank's reach of a lake's
    // line a face the carve made steep wore the hill's own grass or forest floor, and the macro's 10 m imagery (the tint, the
    // radar) was laid on it from above - stretched down the face. There, past the slope's lo..hi, every code that is not
    // already mineral hands its weight to the rocky shore (11: the dark foreshore, its pale stones and tufted upper shore - the island's own
    // shore material; the cliff's pale rock read as a quarry ring round a lake); the macro gives way on it below
    // (a texture from above has nothing to say about a face). A bank the carve left gentle keeps its ground.
    // (SHORES G1503: and the sea's own rise - the DEM climbs off a coast the shelf meets at -5 m; its steep first metres wore
    // the sea's sand, then the forest floor laid from above)
    // SHORES-2 (the user, 2026-10-05: "the transitions with the other ground materials are much too harsh ... it's like you simply
    // apply a setting to a cell, with no management of transitions and blending"): THE BANK IS ITS OWN CODE (17: its own rock,
    // the world rail's) and its WEIGHT IS A SOFT RAMP - the slope it reads is the SMOOTH one (the vertex normals, glslMap: the
    // flat facet's had cut the rock along the mesh's triangles - the user's sea_rocky saw-teeth and sea_shingle's straight top),
    // widened by bankSoft each side and swung by the noise (bankJit deg), so the rock thins into the cover over metres along a
    // ragged line; the codes' own height blend (the candidates below) then lets the taller texel win inside that ramp
    float gSBank = 0.0, gSBankM = 0.0;
    if (bankZ > 0.0) {   // (a uniform-bound loop under a branch most pixels skip: it linked faster than the same handover
                         // written out code by code - cold_links_bench, SHORES G1505)
      vec2 q = (xz + vWPi.y * vec2(0.71, -0.59)) / max(uSBank2.z, 0.5);   // (the height in it: on a face a noise of xz alone runs in vertical streaks)
      bn = gVnoise(q * 0.21 - 5.1) * 0.45 + gVnoise(q) * 0.35 + gVnoise(q * 2.71 + 17.3) * 0.2 - 0.5;   // (three octaves: a far bank's edge is ragged too)
      float sj = slope + bn * uSBank2.y;
      gSBank = bankZ * smoothstep(uSBank.y - uSBank2.x, uSBank.z + uSBank2.x, sj);
      // THE CREST OF THE SEA'S STEP (G1959): the land keeps its own height to the coastline and the shelf drops to -5 m just
      // past it (28_island seaFloor), so the face's top is the first row of land vertices - a long line at one height. The
      // rock spills over it by up to bankLip m, ragged, where the ground stands over the water (a real step, not a flat beach)
      gSBank = max(gSBank, step(0.01, uSBankLip) * step(-8.0, sd) * (1.0 - smoothstep(uSBankLip * 0.35, max(uSBankLip, 0.02), sd + bn * uSBankLip * 1.2))
                           * smoothstep(0.3, 1.0, vWPi.y) * 0.95);   // (no branch of its own: a branch is link time, COLD-LINKS)
      gSBankM = bankZ * smoothstep(uSBank.y - 4.0 - uSBank2.x, uSBank.y + 4.0, sj);   // the macro gives way as the rock comes
      for (int i = 2; i < uSNCode; i++) if (i != 5 && i != 6 && i != 12) { w[1] += w[i] * gSBank; w[i] *= 1.0 - gSBank; }   // (the bank rides slot 1: BANK_SLOT)
    }
#ifndef GS_NOTROND
    // R1: THE EXPOSURE (the lean path's twin, above)
    if (uTrOn > 0.5) {
      // (17 Nov, IN THE GAME: the cliff (12) was split off the rock above, BEFORE this - the exposure rewrote the slab's part alone
      // and a face over uTrS.y kept its whole share as the face tile: no mosaic, no green on any steep face (Skyline's face, the
      // summit's bowl at A0's far eye) - the lean path splits after the exposure. Here the exposure takes the rock whole, then splits)
      float r = w[6] + w[12]; gTrR0 = r; gTrR = r;
      float mw = sTrMac(xz);
      bool rgv = vRM.w > 1.5 || mw > 0.0;
      if (r > 0.02 || rgv) {
        // (17 Nov, the user: "still no detail texture" far away - v1's stone is POLYGONS: its exposure cut by the joints' soil at every
        // distance (its 0.78 m texture); the soft levels (2-8 m) and the map's field had no joints past 900 m - soft blotches. The joints
        // are drawn here once a pixel (widened to the pixel, faded by the same ratio: sTrLine) and cut the soft share's exposure)
        if (mw < 0.999 || gTrSoft > 0.0) { gTrJ = sTrJoints(xz); gTrMA.a *= 1.0 - clamp(gTrJ / 0.5, 0.0, 1.0) * uTrJ.y * gTrSoft; }   // (the 1 m level holds its own)
        float e = sTrE(r, xz, slope, uv, mw), ko = (1.0 - e) / max(1.0 - r, 1e-3);
        for (int i = 0; i < uSNCode; i++) if (i != 6 && i != 12) w[i] *= ko;
        w[6] = e * (1.0 - sCliff); w[12] = e * sCliff;
        if (1.0 - r < 1e-3) { w[8] += (1.0 - e) * 0.7; w[2] += (1.0 - e) * 0.3; }
        gTrR = e;
      }
    }
#endif
#endif
#ifdef GS_NOCOAST
    float seaAng = uSBeachRot;
#else
    vec2 e = vec2(1.0 / uGGrid.z, 1.0 / uGGrid.w) * 1.5;
    vec2 gr = vec2(texture2D(uGPackA, uv + vec2(e.x, 0.0)).b - texture2D(uGPackA, uv - vec2(e.x, 0.0)).b,
                   texture2D(uGPackA, uv + vec2(0.0, e.y)).b - texture2D(uGPackA, uv - vec2(0.0, e.y)).b);
    float seaAng = uSBeachRot - atan(gr.x, gr.y);
#endif
    float d = distance(vWPi, cameraPosition);
#ifdef GS_HEXFAR
    gSFarOn = d > 300.0 ? 1.0 : 0.0;
#endif
#ifdef GS_NRMCUT
    gSNrmOn = uSFilt.w > uSFilt.z && d >= uSFilt.w ? 0.0 : 1.0;
#endif
    float fw = smoothstep(uSDist.x, uSDist.y, d);
    float mw = uSDist2.x * smoothstep(uSDist.z, uSDist.w, d);
    // THE TOP PLANE STAYS OFF A FACE (SHORES-2 G1957, the user: "a good cliff texture, ideally oriented with respect to the
    // slope"): the weights were pow(|n|, k) per axis - on a 45-degree face turned between x and z the TOP plane won (0.64^8
    // over two of 0.54^8) and smeared the set down the face. Now the side is ONE weight, |n.xz| against |n.y|, split between
    // the x and z planes by nx^4 : nz^4 - a face is read from the side. (Planes turned to the slope's own azimuth - two of four
    // fixed 45-degree ones, atan / floor / cos / sin a pixel - read diagonals square-on too, but linked the ground's programs
    // 1.5-2 s slower cold: cold_links_bench, G1962; this form is within noise.) Read on the facet (nTri); flat ground: one fetch.
    vec3 tw = vec3(0.0, 1.0, 0.0);
#ifndef GS_NOTRI
    if (uSDist2.z > 0.5) { vec2 a = pow(vec2(length(nTri.xz), abs(nTri.y)), vec2(uSDist2.z)); vec2 h = nTri.xz * nTri.xz; h *= h;
      float f = h.y / max(h.x + h.y, 1e-8); tw = vec3(a.x * (1.0 - f), a.y, a.x * f) / max(a.x + a.y, 1e-6); }
#endif
#ifdef SPLAT_ONE
    // THE CANDIDATES IN REGISTERS (GROUND-COST G2075): the loop runs the CODES, two passes each (sMatPass: near, far), the bound a
    // uniform (uSNSlot = 17 codes x 2) - a code's weight read off the slots by comparison (no array), the derived codes (6 -> 12
    // cliff, 8 -> 13 old growth, 7 -> 14 dense scrub) their parent's share. BY CODE, NOT BY SLOT: a texture's derivatives are taken
    // across the 2 x 2 pixel quad, and a loop by slot sampled different sets at different scales in the same iteration where two
    // neighbours' kernels saw their codes in another order - a wrong level at every border pixel (2.5 % of the ground from 300 m,
    // the box's first stills); by code, neighbours sample a type in the same iteration, as the arrays' loop did.
    // Up to six sampled types kept in registers for the height blend (four
    // dropped a light type whose tall texels won a pixel at a forest edge: the original kept eight, first come - 0.03 % of
    // kernels hold more than five codes, and a code and its derived one are two types)
    float ma = -10.0;
    vec4 C0 = vec4(0.0), C1 = vec4(0.0), C2 = vec4(0.0), C3 = vec4(0.0), C4 = vec4(0.0), C5 = vec4(0.0);
    vec4 N0 = vec4(0.0), N1 = vec4(0.0), N2 = vec4(0.0), N3 = vec4(0.0), N4 = vec4(0.0), N5 = vec4(0.0);
    float W0 = -1.0, W1 = -1.0, W2 = -1.0, W3 = -1.0, W4 = -1.0, W5 = -1.0, R0 = 0.0, R1 = 0.0, R2 = 0.0, R3 = 0.0, R4 = 0.0, R5 = 0.0;
    gSPoolM = 0.0; gSPoolD = 1.0;
#ifndef GS_NOPOOLS
    { float w3 = (k0 == 3 ? v0 : 0.0) + (k1 == 3 ? v1 : 0.0) + (k2 == 3 ? v2 : 0.0) + (k3 == 3 ? v3 : 0.0) + (k4 == 3 ? v4 : 0.0);
      float w7 = ((k0 == 7 ? v0 : 0.0) + (k1 == 7 ? v1 : 0.0) + (k2 == 7 ? v2 : 0.0) + (k3 == 7 ? v3 : 0.0) + (k4 == 7 ? v4 : 0.0)) * (1.0 - sDense);
      if (uSPud.y > 0.0 && (w3 >= 0.004 || w7 >= 0.004)) sPools(vWPi); }
#endif
    for (int j = 0; j < uSNSlot; j++) {
      int code = j / 2;
      int pc = code == 12 ? 6 : (code == 13 ? 8 : (code == 14 ? 7 : code));   // the slot a derived code's weight comes from
      float spl = pc == 6 ? sCliff : (pc == 8 ? sOld : (pc == 7 ? sDense : 0.0));
      float kv = (k0 == pc ? v0 : 0.0) + (k1 == pc ? v1 : 0.0) + (k2 == pc ? v2 : 0.0) + (k3 == pc ? v3 : 0.0) + (k4 == pc ? v4 : 0.0);
      float wt = kv * (code == pc ? 1.0 - spl : spl);
      // the six heaviest types are kept (an empty register reads -1): a seventh replaces the lightest when it weighs more
#ifdef GS_CAND4
      float wmin = min(min(W0, W1), min(W2, W3));
#else
      float wmin = min(min(min(W0, W1), min(W2, W3)), min(W4, W5));
#endif
      if (wt >= 0.004 && wt > wmin && sMatPass(code, j - code * 2, vWPi, tw, seaAng, fw, slope)) {
        Smp m = gSOut;
#ifndef GS_NOTROND
        if (uTrOn > 0.5 && (code == 6 || code == 12)) m = sTrPost(m, vWPi, slope);   // R1
#endif
        if (W0 == wmin) { C0 = m.c; N0 = m.n; W0 = wt; R0 = gSRel; }
        else if (W1 == wmin) { C1 = m.c; N1 = m.n; W1 = wt; R1 = gSRel; }
        else if (W2 == wmin) { C2 = m.c; N2 = m.n; W2 = wt; R2 = gSRel; }
        else if (W3 == wmin) { C3 = m.c; N3 = m.n; W3 = wt; R3 = gSRel; }
#ifndef GS_CAND4
        else if (W4 == wmin) { C4 = m.c; N4 = m.n; W4 = wt; R4 = gSRel; }
        else { C5 = m.c; N5 = m.n; W5 = wt; R5 = gSRel; }
#endif
      }
    }
    if (W0 >= 0.0) ma = max(ma, C0.a + W0); if (W1 >= 0.0) ma = max(ma, C1.a + W1);
    if (W2 >= 0.0) ma = max(ma, C2.a + W2); if (W3 >= 0.0) ma = max(ma, C3.a + W3);
    if (W4 >= 0.0) ma = max(ma, C4.a + W4); if (W5 >= 0.0) ma = max(ma, C5.a + W5);
    ma -= uSSeam.x;
    float b0 = W0 >= 0.0 ? max(C0.a + W0 - ma, 0.0) : 0.0, b1 = W1 >= 0.0 ? max(C1.a + W1 - ma, 0.0) : 0.0;
    float b2 = W2 >= 0.0 ? max(C2.a + W2 - ma, 0.0) : 0.0, b3 = W3 >= 0.0 ? max(C3.a + W3 - ma, 0.0) : 0.0;
    float b4 = W4 >= 0.0 ? max(C4.a + W4 - ma, 0.0) : 0.0, b5 = W5 >= 0.0 ? max(C5.a + W5 - ma, 0.0) : 0.0;
    float tot = b0 + b1 + b2 + b3 + b4 + b5;
    vec3 col = C0.rgb * b0 + C1.rgb * b1 + C2.rgb * b2 + C3.rgb * b3 + C4.rgb * b4 + C5.rgb * b5;
    vec4 nrm = N0 * b0 + N1 * b1 + N2 * b2 + N3 * b3 + N4 * b4 + N5 * b5;
    float rel = R0 * b0 + R1 * b1 + R2 * b2 + R3 * b3 + R4 * b4 + R5 * b5;
    rel = tot > 1e-5 ? rel / tot : 1.0;
    col = tot > 1e-5 ? col / tot : macro;
    nrm = tot > 1e-5 ? nrm / tot : vec4(0.0, 0.0, 0.0, 0.9);
#else
    vec4 C[8]; vec4 NN[8]; float Wt[8]; float Rl[8]; int n = 0; float ma = -10.0;
    // NO CONTINUE IN THIS LOOP (PERF 2026-09-23): ANGLE's D3D back end makes a gradient-free copy ('Lod0',
    // SampleLevel 0) of every function that samples a texture when it is called inside a loop holding a break or
    // a continue - the splat's every set was read at MIP 0 at every distance: shimmer, and a texture cache blown
    // on every ground pixel past a few hundred metres. The same test as an if-block keeps the derivatives.
    // two passes a terrain type (sMatPass: near, far), the bound still a uniform
    gSPoolM = 0.0; gSPoolD = 1.0;
    if (uSPud.y > 0.0 && (w[3] >= 0.004 || w[7] >= 0.004)) sPools(vWPi);   // the pools' mask (G1312: out of the loop)
    for (int j = 0; j < uSNCode * 2; j++) {
      int i = j / 2;
      if (w[i] >= 0.004 && n < uSNCand && sMatPass(i, j - i * 2, vWPi, tw, seaAng, fw, slope)) {
        Smp m = gSOut;
#ifndef GS_NOTROND
        if (uTrOn > 0.5 && (i == 6 || i == 12)) m = sTrPost(m, vWPi, slope);   // R1
#endif
        C[n] = m.c; NN[n] = m.n; Wt[n] = w[i]; Rl[n] = gSRel; ma = max(ma, m.c.a + w[i]); n++;
      }
    }
    ma -= uSSeam.x;
    vec3 col = vec3(0.0); vec4 nrm = vec4(0.0); float tot = 0.0, rel = 0.0;
    for (int j = 0; j < uSNCand; j++) {
      if (j >= n) break;
      float bb = max(C[j].a + Wt[j] - ma, 0.0);
      col += C[j].rgb * bb; nrm += NN[j] * bb; rel += Rl[j] * bb; tot += bb;
    }
    rel = tot > 1e-5 ? rel / tot : 1.0;
    col = tot > 1e-5 ? col / tot : macro;
    nrm = tot > 1e-5 ? nrm / tot : vec4(0.0, 0.0, 0.0, 0.9);
#endif
    // THE DETAIL'S CONTRAST BY DISTANCE (the world rail, 2026-09-24; the user: "how noisy detailed textures appear"):
    // the texel over its set's mean (rel) raised to a power - 1 as shipped, under 1 the texture's grain flattens toward
    // the set's own colour. Near and far values, faded between two distances: the pebbles keep their grain at the wheel
    // and stop fizzing at 300 m, where a texel is a fraction of a pixel and the grain is only aliasing.
    { float ck = mix(uSCon.x, uSCon.y, smoothstep(uSCon.z, max(uSCon.w, uSCon.z + 1.0), d));
      if (ck != 1.0 && tot > 1e-5) { float r2 = pow(max(rel, 1e-3), ck); col *= r2 / max(rel, 1e-3); rel = r2; } }
    // THE NORMAL'S FADE (2026-09-24): the sets' relief is a sub-pixel pattern past a few hundred metres - under the
    // sun's lobe it crawls as the eye moves (the frame-to-frame 'noise'); it gives way between uSFilt.z and .w
    float nf = uSFilt.w > uSFilt.z ? 1.0 - smoothstep(uSFilt.z, uSFilt.w, d) : 1.0;
    gSN = nrm.xyz * uSNrm.x * (1.0 - mw) * (1.0 - lakeM) * nf;
    // SPECULAR ANTI-ALIAS (2026-09-24): the roughness widened by the pixel's footprint (Kaplanyan-style, on the
    // footprint rather than the normal's variance - the arrays refuse textureGrad), so a glossy set does not sparkle
    gSRough = mix(clamp(max(nrm.a, min(1.0, uSFilt.y * sqrt(gSPixM))), 0.05, 1.0), 1.0, mw);   // the far tier is the lit stack: no sheen out there
    vec3 mac = macro * uSSeam.y;
    // THE MACRO IN THE NEAR GROUND (the user, 2026-09-21: "the whole island looks yellow, while the colour data
    // gives mostly green and brown and there is little macro contrast remaining once the detailed textures show"):
    // 'tinted' was the imagery's HUE at the detail's own brightness - the imagery's light and dark (the
    // green valley, the brown slope, the pale flat) were thrown away. macroLum (uSDist2.w) keeps them: the
    // detail's texel over its set's mean is the texture alone (rel), and mac * rel is the imagery's colour AND
    // brightness wearing that texture. macroNear (uSDist2.y) is still how much of the detail's own colour gives way.
    // (SHORES-2 G1957: AND ON ANY FACE - the macro is a 10 m image read from above: down a steep face it is one colour per
    // column, a vertical streak (it2, sea_rocky: green fingers down the rock wherever the bank's weight thinned))
    if (uSDist2.y > 0.0) { float lc = gLuma(col); vec3 tinted = mac * mix(lc / max(gLuma(mac), 1e-3), rel, uSDist2.w); col = mix(col, tinted, uSDist2.y * mix((1.0 - 0.7 * max(gSBankM, smoothstep(30.0, 48.0, slope))) * (1.0 - gTrR * (1.0 - uTrW.a)), uTrX.x, gTrGw)); }   // (R1: the macro gives way to the STONE, not to the grass growing in it - the grass's share takes the tint IN FULL, as the open heath (the face's
    // 70 % cut is for a 10 m image streaking down a whole face, not a patch of grass in it) - the user, 17 Nov: "the grass inside the rock ... quite olive rather than green": untinted, it was the photograph's olive beside the tinted heath)   // (a third kept: the face takes the land's hue, not a dark outline from the air)
    // THE WATERLINE IS WET (SHORES G1500): the bank's first metres over a lake - the shelf the carve leaves - darken toward a
    // wet margin (a submerged grain keeps ~0.55 of its albedo, water.js G799's number) and take a little gloss
    // (SHORES-2 G1956: its line broken by the noise; and THE SEA'S, by height over the water - the bank's foot, a ragged band)
    { float wet = step(1e-3, uSBank.w) * (1.0 - step(1.0, lsd)) * (1.0 - smoothstep(0.0, max(uSBank.w, 1e-3), -lsd + bn * uSBank.w * 0.8));
      float wsH = max(uSBank2.w, 1e-3);
      float wsea = step(1e-3, uSBank2.w) * (1.0 - smoothstep(0.6 * bR, bR, sd)) * step(-8.0, sd) * smoothstep(-0.8, -0.1, vWPi.y)
                 * (1.0 - smoothstep(wsH * 0.25, wsH, vWPi.y + bn * wsH * 0.9));
      col *= (1.0 - 0.45 * wet) * (1.0 - 0.3 * wsea); gSRough = mix(gSRough, min(gSRough, 0.45), wet); }   // (the sea's band darkens only: any gloss on its steep face caught the sun as a white line at the foot, it2/it3)
#ifdef GS_TRDBG
    return vec3(gTrR, gTrGw, mw);   // (ROCK-STUDY's probe strip 'trdbg': red the rock's share after the exposure, green the grass's share inside the rock's sample, blue the far tier's weight)
#endif
    // THE FAR SNOW KEEPS ITS GRAIN (WS-488, the user 22 Dec: "the snow textures are really low resolution and lacking detail"): above
    // the snowline the stack is ONE flat colour (render_world's snow layer), and from 800 m out the far tier dissolves the ground into it
    // (macroMix 0.85) - the snowy peaks seen from the air were 85 % flat white. Under snow only, the macro wears the texel's own detail
    // (rel: the sample this pixel ALREADY read over its set's mean) - no fetch more, and no other surface's far look moves (gSSnow 0)
    mac *= mix(1.0, rel, uSSnowD * gSSnow);
    return mix(col, mac, mw * (1.0 - gTrR));   // (R1, 17 Nov: the far tier dissolves the ground into the map's colour - never the ROCK: "nothing should have the macro pattern fade")
  }
`;
  // in the map_fragment block, right after the stack's t (before the water and the shore)
  const glslMap = () => `
  // (SHORES-2 G1957: the slope the splat reads is the SMOOTH normal - the vertex normals, interpolated - not the facet's
  // gN: a code switched by slope followed the mesh's triangles; the lighting has always used this one)
  if (uSplatOn > 0.5) { vec3 gNs = inverseTransformDirection(normalize(vNormal), viewMatrix); gNs *= gNs.y < 0.0 ? -1.0 : 1.0;
    gSSnow = uLOn[4] != 0 ? snowA * uLOp[4] : 0.0;   // (WS-488: the stack's snow cover, for the far snow's grain)
    t = sSplat(t, gNs, gN, can, guv, (gA.b * 255.0 - 128.0) * 4.0, lsd); }
`;
  // after normal_fragment_maps: the sets' relief bends the shading normal (view space)
  const glslNormal = () => `
  if (uSplatOn > 0.5) { vec3 pw = (viewMatrix * vec4(gSN, 0.0)).xyz; normal = normalize(normal + pw); }
`;
  // after roughnessmap_fragment (a Standard ring): the sets' roughness, the `sheen` knob its lever
  // (1 = the sets' own, 0 = matte everywhere - the old Lambert look)
  const glslRough = () => `
  if (uSplatOn > 0.5) roughnessFactor = 1.0 - (1.0 - gSRough) * uSNrm.y;
`;

  // ---- the arrays: the sets the map reaches, from the COOKED layers ----------
  // colour + height (rgb + a) and normal + rough (rgb + a): four maps per set, packed OFFLINE (G911, AS2:
  // tools/ground_tex_prep.js, byte for byte what this function's canvas loop packed in the page - GATE GROUNDLIB)
  // -> done(colour array, normal array); the caller puts them on the uniforms (G908: a grown library swaps them whole).
  // `prev` { keys, A, N }: the arrays a grow replaces lend the layers they hold (only the new sets are fetched).
  // A set whose file fails takes its mean colour over a flat normal (was: black), and never stalls the ground.
  function buildArrays(sets, U, R, done, prev) {
    if (!sets.length) { done(null, null); return; }
    if (typeof GROUND_LIB === 'undefined') { done(null, null); return; }
    const N = sets.length, px = sets[0].px;
    const lend = prev && prev.A && prev.N ? { urls: prev.keys.map(k => { const s = SPLAT_TEX_SETS.find(x => x.key === k); return s && s.layers; }), A: prev.A, N: prev.N } : null;
    GROUND_LIB.pack(sets.map(m => ({ layers: m.layers, ktx: m.ktx, mean: m.mean, label: m.key })), (data, dataN, failed) => {
      if (!data) { done(null, null); return; }
      for (const k of failed) console.warn('splat: ' + k + ' layers failed - its mean colour stands in');
      // NOT colorSpace = sRGB: an SRGB8_ALPHA8 array upload came back GL_INVALID_VALUE (2026-09-20) - the shader decodes.
      // AS3 (G917): the planes may arrive as KTX2 (a compressed array; the colour's mips averaged on the stored values,
      // as the GPU's own generateMipmap on this non-sRGB texture averaged them); GROUND_LIB.arrayTexture makes either kind
      const mk = dd => GROUND_LIB.arrayTexture(THREE, dd, N, { srgb: false, aniso: Math.max(1, R.knobs.aniso | 0) || 16 });
      done(mk(data), mk(dataN));
    }, lend);
  }

  // THE MACRO'S EXPOSURE, MEASURED (2026-09-21, the user: "the far colour does not match our close
  // colours ... we should stay within the same luminosity"): the map's albedo is a shaded July
  // image, ~0.035 linear over land where the sets sit at ~0.105 - three times darker. The far
  // tier (the stack) is lifted by the ratio of the sets' mean luminance (weighted by the codes'
  // shares of the land) to the map's, so the far and the near are one luminance by construction.
  function autoExposure(isla, R) {
    try {
      const T = isla.ttype, A = isla.albedo, n = T.length; if (!T || !A) return 1;
      const cnt = new Float64Array(16); let lm = 0, nm = 0;
      const lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
      for (let i = 0; i < n; i += 37) { const t = T[i]; if (t < 2) continue; cnt[t]++;
        lm += 0.2126 * lin(A[i * 3]) + 0.7152 * lin(A[i * 3 + 1]) + 0.0722 * lin(A[i * 3 + 2]); nm++; }
      const mean = {}; for (const s of SPLAT_TEX_SETS) mean[s.key] = s.mean;
      let ls = 0, ns = 0;
      for (let c = 2; c < 16; c++) { const row = R.codes[c]; if (!row || !cnt[c]) continue;
        const keys = row.tex.filter(k => k && mean[k]); if (!keys.length) continue;
        const L = keys.reduce((a, k) => a + 0.2126 * mean[k][0] + 0.7152 * mean[k][1] + 0.0722 * mean[k][2], 0) / keys.length;
        ls += L * cnt[c]; ns += cnt[c]; }
      if (!nm || !ns) return 1;
      return Math.min(6, Math.max(1, (ls / ns) / (lm / nm)));
    } catch (e) { return 1; }
  }
  // THE SETS NORMALISED TO THE IMAGERY (2026-09-22, the user: "the whole island looks yellow, while the
  // colour data gives mostly green and brown ... do the per-set albedo normalisation to the imagery").
  // The imagery (isla.albedo, the Landsat composite the stack is built on) is the colour authority:
  // per terrain type its mean linear rgb is measured (forest 0.017/0.030/0.009, heath 0.056/0.064/0.028,
  // scrub 0.041/0.055/0.020 on Jolene - the sets ship at 3-10x that: dry 0.30/0.25/0.12, forestAir
  // 0.13/0.08/0.03). Each set gets one gain per channel so that, over the codes it stands on (weighted
  // by the code's cells and the set's slot in the code's mix: first 0.6, second 0.3, third 0.1), its
  // mean lands on the imagery's. A derived code (cliff / old forest / dense scrub) takes its parent's
  // imagery. Clamped 0.15-2.5. albedoNorm (knob, 0..1) is how far the gain is applied; at 1 the
  // macro's exposure is 1 as well (the imagery as it is - autoExposure lifted it to the OLD sets).
  function normGains(isla, R) {
    const out = {};
    try {
      const T = isla.ttype, A = isla.albedo, n = T.length; if (!T || !A) return out;
      const lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
      const acc = {};
      for (let i = 0; i < n; i += 7) { const t = T[i]; if (t < 2) continue; const a = acc[t] || (acc[t] = [0, 0, 0, 0]);
        a[0] += lin(A[i * 3]); a[1] += lin(A[i * 3 + 1]); a[2] += lin(A[i * 3 + 2]); a[3]++; }
      const target = {}; for (const k in acc) { const a = acc[k]; target[k] = [a[0] / a[3], a[1] / a[3], a[2] / a[3], a[3]]; }
      // THE WORLD'S MEAN ALBEDO, off the same pass (2026-09-22): the cell-weighted mean of every
      // LAND cell's imagery (t >= 2, the convention above - water and no-data are not the ground the
      // hemisphere's lower half stands for). The hemisphere's ground term is derived from it in
      // render_world, so it is measured ONCE, here, where the raster is already being walked.
      { let r = 0, g = 0, b = 0, n2 = 0; for (const k in acc) { const a = acc[k]; r += a[0]; g += a[1]; b += a[2]; n2 += a[3]; }
        if (n2) R.albedoMean = [r / n2, g / n2, b / n2]; }
      const parent = { 12: 6, 13: 8, 14: 7 };
      const mean = {}; for (const st of SPLAT_TEX_SETS) mean[st.key] = st.mean;
      const num = {}, den = {}, SLOT = [0.6, 0.3, 0.1];
      for (let c = 2; c < 16; c++) {
        const row = R.codes[c]; if (!row) continue;
        const tg = target[parent[c] || c]; if (!tg) continue;
        row.tex.forEach((k, si) => { if (!k || !mean[k]) return;
          const w = tg[3] * SLOT[si]; const N = num[k] || (num[k] = [0, 0, 0]);
          for (let ch = 0; ch < 3; ch++) N[ch] += w * tg[ch] / Math.max(mean[k][ch], 1e-4);
          den[k] = (den[k] || 0) + w; });
      }
      // WS-488: A SET DRAWN ONLY AS A FAR TIER (snowAir, since the snow took a near set) takes its gain from the codes it is the far
      // set of - on master it was code 9's near set and took code 9's (the same ratio: one code, the weight cancels). Left out it
      // shipped ungraded (0.25, bluish) under the graded near snowNear, and light/dark tiles showed on the peaks wherever the near
      // and far tiers met, on every ground step (1060 stills, 23 Dec). A set some code draws near keeps the near pass's gain alone
      { const inTex = new Set(Object.keys(num));
        for (let c = 2; c < 16; c++) {
          const row = R.codes[c]; if (!row || !row.far) continue;
          const tg = target[parent[c] || c]; if (!tg) continue;
          row.far.forEach((k, si) => { if (!k || !mean[k] || inTex.has(k)) return;
            const w = tg[3] * SLOT[si]; const N = num[k] || (num[k] = [0, 0, 0]);
            for (let ch = 0; ch < 3; ch++) N[ch] += w * tg[ch] / Math.max(mean[k][ch], 1e-4);
            den[k] = (den[k] || 0) + w; });
        } }
      // A MINERAL SET KEEPS ITS HUE (the user, 2026-09-22: "you have coloured the rocks a little too much"):
      // the imagery's rock cells are forested rock (green) and its scree a bright grey - a per-channel
      // gain turned the boulders green-blue. Rock, cliff, shingle, sand, dirt take ONE luminance gain,
      // floored at 0.5 (the muskeg reference shows its boulders pale tan, not dark); the vegetation
      // sets take the imagery's colour.
      // AND `mud` IS A MINERAL SURFACE (2026-09-23, the user on the Jumbo Mine shot: "the rock assets
      // have been fully colored green and they look real bad ... revert at least for this texture").
      // It was left out of the list above and it is the worst offender of all: measured on Jolene its
      // gain is 0.29/0.55/0.29 - the green channel nearly twice the other two, a GREEN PULL OF 1.92,
      // which turns bare peat and dirt the colour of algae. It matters more than any other set because
      // it is the FIRST (0.6 weight) set of muskeg AND scrub and the second of forest, so it is most of
      // the ground the eye sees between the trees. With it on the luminance path the rock-and-dirt
      // surfaces all keep their hue and only the vegetation sets take the imagery's colour, which is
      // what the rule was for.
      // AND A ROCK SET IS NOT NORMALISED AT ALL (2026-09-23, the user, after the luminance gain
      // was not enough: "fix for the rock color not working at all ... restore only the rock
      // texture to its original tone"). One gain kept the hue and still moved the tone - rocksA
      // and rocksB and cliff were all halved (0.50) and rockyB pushed to the clamp (2.50), so the
      // boulders were as dark, or as bright, as the island's mean vegetation asked them to be.
      // The photograph of a rock IS its tone; there is nothing in the imagery that knows better,
      // because at 10 m a pixel the imagery's rock cells are rock WITH TREES ON THEM. So the rock
      // sets take no gain: 1/1/1, the texture as it shipped. The rest of the mineral list (sand,
      // shingle, dirt, peat, snow) keeps the single luminance gain - those surfaces do vary with
      // the place, and the imagery is a fair judge of how light they are.
      // AND THE FOREST FLOOR IS NOT THE CANOPY (2026-09-23, the user, circling the ground under and
      // between the trees round the Jumbo Mine: "that's the rock texture, but used for the forest
      // ground. And this one has become terribly green. That is the one I want restored to original
      // tones ... that's the same terrain going on under the trees"). The set is `forestAir`, and it
      // was the clearest case of all: it SHIPS BROWN - 0.126/0.083/0.026, red highest, blue almost
      // nothing - and the gain 0.15/0.36/0.35 turned it into 0.019/0.030/0.009, GREEN highest and six
      // times darker. THE REASON IS A CONFUSION THE WHOLE NORMALISATION MAKES HERE: the imagery's
      // colour for a forest cell is the CANOPY seen from orbit, and `forestAir` is the GROUND UNDER
      // that canopy - which this game then covers with its own drawn trees. Painting the floor with
      // the canopy's colour and standing the trees on top counts the canopy twice, and what is left
      // showing between the trunks is a green that belongs to the leaves. So the forest floor takes
      // no gain either: it is the photograph's own brown, and the trees over it are the green.
      const ROCK = /^(rocks[A-Z]|rocky[A-Z]|cliff|pebble|forestAir|darkRock)$/;   // (darkRock: the bank, SHORES-2)
      const MINERAL = /^(beach|coast[A-Za-z]*|dirt|mud|snowAir|snowNear)$/;   // (snowNear: snow near the eye, WS-488 - one luminance gain, as the aerial)
      for (const k in num) {
        const g = num[k].map(v => v / den[k]);
        if (ROCK.test(k)) { out[k] = [1, 1, 1]; }   // rock, and the forest floor: the photograph's own tone
        else if (MINERAL.test(k)) { const L = 0.2126 * g[0] + 0.7152 * g[1] + 0.0722 * g[2]; const l = Math.min(2.5, Math.max(0.5, L)); out[k] = [l, l, l]; }
        else out[k] = g.map(v => Math.min(2.5, Math.max(0.15, v)));
      }
    } catch (e) {}
    return out;
  }
  // GROUND-COST G2075: THE ONE-TYPE CELLS, FLAGGED IN THE TYPE'S BYTE (bit 7, the GPU copy only - ISLA.ttype is untouched): a
  // cell whose whole 5 x 5 window (the splat's vote, clamped at the grid's edges as the shader clamps) is one code as the vote
  // reads it (a lake as muskeg, over 16 as 16) - 36 % of Jolene's land - votes with one tap instead of 25 (sSplat,
  // the same weights exactly). Two O(n) run passes (rows, then columns of the row-even cells): 151 ms on Jolene's 12.1 M cells
  // in node. Every reader of the byte masks the bit (sCodeAt and the vote here, render_world gTT). GATE SPLAT proves it against the brute force.
  // PERF-WORLDBUILD (23 Nov 2026): IN STEPS. oneCodeSteps is the same passes in the same order as a generator: it yields
  // every 32 rows (columns in the second pass) when `due()` says so - the host's budget (window.FLYDIY_WORLD_BUDGET.left()
  // <= 0); with no host budget it never yields. oneCode drains it: the same bytes (GATE SPLAT).
  const hostDue = () => { const Bd = typeof window !== 'undefined' ? window.FLYDIY_WORLD_BUDGET : null; return !!(Bd && typeof Bd.left === 'function' && Bd.left() <= 0); };
  function oneCode(T, w, h) { const g = oneCodeSteps(T, w, h, () => false); for (;;) { const r = g.next(); if (r.done) return r.value; } }
  function* oneCodeSteps(T, w, h, due) {
    due = due || hostDue;
    const n = w * h, m = new Uint8Array(n), ok = new Uint8Array(n);
    for (let k0 = 0; k0 < n; k0 += 1048576) { if (k0 && due()) yield 'island ground: the types';
      for (let k = k0, k1 = Math.min(n, k0 + 1048576); k < k1; k++) { let v = T[k]; if (v > 16) v = 16; if (v === 1) v = 3; m[k] = v; } }
    for (let y = 0; y < h; y++) { if (y && !(y & 31) && due()) yield 'island ground: the types'; const r = y * w; let s = 0;
      for (let x = 1; x <= w; x++) { if (x < w && m[r + x] === m[r + s]) continue;
        const e = x - 1; for (let i = s; i <= e; i++) if ((i - s >= 2 || s === 0) && (e - i >= 2 || e === w - 1)) ok[r + i] = 1;
        s = x; } }
    if (due()) yield 'island ground: the types';
    const out = new Uint8Array(T);   // a copy: the bit set where the window is one code (a raw byte >= 128 never flags)
    for (let x = 0; x < w; x++) { if (x && !(x & 31) && due()) yield 'island ground: the types'; let s = 0; const val = y => ok[y * w + x] ? m[y * w + x] : 255;
      for (let y = 1; y <= h; y++) { if (y < h && val(y) !== 255 && val(y) === val(s)) continue;
        const e = y - 1;
        if (val(s) !== 255) for (let i = s; i <= e; i++) if ((i - s >= 2 || s === 0) && (e - i >= 2 || e === h - 1) && out[i * w + x] < 128) out[i * w + x] |= 128;
        s = y; } }
    return out;
  }
  // opts.plain (G1521, POTATO-DEEP): the ground starts PLAIN - the host's programs carry none of this file's code (api.plain()
  // says so; render_world keys them ':plain') and the arrays are not fetched until a step asks for the sets (api.plain(false))
  function make(gU, isla, opts) {
    if (!G || typeof SPLAT_TEX_SETS === 'undefined' || !SPLAT_TEX_SETS) return null;
    // ?splat=0: the ground without the splat's code at all (a clean A/B, and the compile-time control)
    try { if (/[?&]splat=0/.test(location.search)) return null; } catch (e) {}
    const R = load();
    const trondKeys = () => trondOf(R);
    const BLEND = { from: 0, to: 0 };   // the GRAPHICS row's detail fade (0 = the recipe's), kept over a knob re-apply
    if (R.knobs.albedoNorm === undefined) R.knobs.albedoNorm = RECIPE.knobs.albedoNorm === undefined ? 1 : RECIPE.knobs.albedoNorm;
    R.norm = isla ? normGains(isla, R) : {};
    if (!R.macroExpSaved && isla) { const auto = autoExposure(isla, R); R.knobs.macroExp = +(auto + (1 - auto) * R.knobs.albedoNorm).toFixed(2); }
    if (Object.keys(R.norm).length) console.log('splat: the sets normalised to the imagery (gain r/g/b): ' + Object.keys(R.norm).map(k => k + ' ' + R.norm[k].map(v => v.toFixed(2)).join('/')).join(', '));
    // THE SETS THE MAP CAN REACH (AS1, G908). The arrays held every set of the library (19 x 4 maps, fetched,
    // decoded, drawn into two CPU arrays and uploaded); on Jolene three are named by no code the ground can show
    // (leaves, pebble, lush - 15 is a premises stamp, Metlakatla's). The codes a pixel can wear are the grid's
    // (the premises' stamps in: the world is composed before the ring is built), less the two the shader hands
    // on (sea votes as 4, a lake as 3 - sSplat), plus the three it derives (6 -> 12 cliff, 8 -> 13 forest old,
    // 7 -> 14 scrub dense); their near and far sets are the arrays' layers, in the library's order. LIB is the
    // layers' keys: an index into it is a layer (li below). An edit that gives a code on the map a set not in the
    // arrays (setCode, load, a premises re-stamp then api.reach()) GROWS them: rebuilt with the union, swapped in
    // whole when the new arrays are ready (the old layers keep drawing until then). A code the map lacks draws
    // nothing, edited or not (the rail's previews read the set's own images). No island (a harness): every set.
    const reachKeys = () => {
      const T = isla && isla.ttype; if (!T) return null;
      const seen = new Uint8Array(256); for (let k = 0; k < T.length; k++) seen[T[k]] = 1;
      if (seen[0] || seen[1]) seen[17] = 1;   // a lake or the sea: its steep banks wear the bank (SHORES-2 G1955; G1500's 11 was tested after the zeroing and never fired)
      if (seen[0]) seen[4] = 1; if (seen[1]) seen[3] = 1; seen[0] = seen[1] = 0;
      if (seen[6]) seen[12] = 1; if (seen[8]) seen[13] = 1; if (seen[7]) seen[14] = 1;
      const keys = new Set();
      // R1: the island's own rock - its two tiles, the micro detail's photograph and the green's grass - where the map has rock
      if (seen[6] && R.knobs.rocks) for (const k of trondKeys()) keys.add(k);
      for (let c = 0; c < 32; c++) { const m = seen[c] && R.codes[c]; if (!m) continue;
        for (const k of (m.tex || []).concat(m.far || [])) if (k) keys.add(k); }
      return keys;
    };
    const setsFor = keys => SPLAT_TEX_SETS.filter(s => !keys || keys.has(s.key));
    let LIB = setsFor(reachKeys()).map(s => s.key);
    let building = null;   // the keys an array build in flight carries
    let plain = !!(opts && opts.plain), asked = false;
    // GROUND-COST G2075: THE LEAN PROGRAM - one set a type near and far (the GRAPHICS 'ground' row's lean, uSNearN = uSFarN = 1) is
    // compiled in (SPLAT_ONE: the second and third sets, their blend and the mix noise out of the text); the host keys it apart
    let lean = !!(opts && opts.lean);   // G1521: the plain ground (no splat code drawn) and whether the arrays were ever asked for
    // GROUND-COST G2075: THE STRIPS - parts of the ground's program cut at COMPILE time (#define GS_<NAME>), a measuring tool
    // (tools/perf/ground_cost.js): ?gstrip=vote4,nohex,... at the load or api.strip([...]) live (the programs re-key: a cold
    // compile each). Empty by default: no define, the key unchanged - the production programs are the same text.
    const GS_OK = /^(flat|nohex|notri|nocoast|norecol|nosrgb|nonrm|nograde|nopools|nobank|noibl|nostack|hexfar|cand4|nrmcut|notrond|trlite|trdbg|v2s0|v2s1|v2s2|v2notri|v2novary|v2onecode)$/;   // (notrond / trlite: R1's text out / its lite text - the box's bisect)
    let strips = [];
    try { const m = /[?&]gstrip=([^&]*)/.exec(location.search); if (m) strips = decodeURIComponent(m[1]).split(',').filter(x => GS_OK.test(x)); } catch (e) {}
    if (opts && opts.v2 && GS_OK.test(opts.v2) && !strips.some(x => /^v2s\d+$/.test(x))) strips = strips.concat(opts.v2).sort();   // WS-378: the GRAPHICS row's ground v2 strip, from the build on (what gfx_settings' apply would set later)
    // WS-216 GROUND v2 (ground_v2.js): the stage drawn in place of the splat's text - ?ground=v2s<N> at the load, or the strip
    // 'v2s<N>' live (the measuring rig's form, tools/perf/ground_cost.js --variants "base=;v2s0=v2s0"); -1 = the splat as it was.
    // DORMANT: on no GRAPHICS step until * Perf Lead measures it and the user sees it (WORLD.md WS-216). It needs the arrays
    // (the grain) whatever the 'ground' row says: plain() reads false under it
    const V2 = typeof GROUND_V2 !== 'undefined' ? GROUND_V2 : null;
    let v2Url = -1; try { if (V2) v2Url = V2.stageOf(location.search); } catch (e) {}
    const v2Stage = () => { if (!V2) return -1; const s = strips.find(x => /^v2s\d+$/.test(x)); const n = s ? +s.slice(3) : v2Url; return V2.STAGES.includes(n) ? n : -1; };
    let v2Fill = null;   // the colour table's fill (after gradedMean, below; push() calls it once it exists)
    const grow = () => {
      const want = new Set(LIB.concat(building || []));
      const need = reachKeys(); if (need) for (const k of need) want.add(k);
      const keys = setsFor(want).map(s => s.key);
      if (keys.length === LIB.length && (!building || keys.length === building.length)) return false;
      if (!asked) { LIB = keys; return true; }   // G1521: nothing built yet (a plain ground) - the first build takes the union
      building = keys;
      const cur = U.uSplat.value, curN = U.uSplatN.value;   // G911: the arrays standing lend their layers to the grown ones
      const prev = cur && curN && cur.image && cur.image.depth > 1 && curN.image ? { keys: LIB.slice(), A: GROUND_LIB.planeOf(cur), N: GROUND_LIB.planeOf(curN) } : null;
      buildArrays(setsFor(new Set(keys)), U, R, (a, n) => {
        if (building !== keys) { for (const t of [a, n]) if (t) t.dispose(); return; }   // a later grow superseded this one
        const old = [U.uSplat.value, U.uSplatN.value];
        if (a) { U.uSplat.value = a; U.uSplatN.value = n; for (const t of old) if (t && t.image && t.image.depth > 1) t.dispose(); }
        LIB = keys; building = null; ready = true; push(); }, prev);
      return true;
    };
    const V4 = () => new THREE.Vector4();
    const blank = new THREE.DataArrayTexture(new Uint8Array([128, 128, 128, 255]), 1, 1, 1); blank.needsUpdate = true;
    const blankN = new THREE.DataArrayTexture(new Uint8Array([128, 128, 255, 230]), 1, 1, 1); blankN.needsUpdate = true;
    const U = {
      uSplat: { value: blank }, uSplatN: { value: blankN }, uSplatOn: { value: 0 },
      uSMatA: { value: Array.from({ length: NCODE }, () => new THREE.Vector4(-1, -1, -1, 0)) },
      uSMatS: { value: Array.from({ length: NCODE }, () => new THREE.Vector4(1, 1, 1, 0)) },
      uSMatF: { value: Array.from({ length: NCODE }, () => new THREE.Vector4(-1, -1, -1, 0)) },
      uSMatFS: { value: Array.from({ length: NCODE }, () => new THREE.Vector4(1, 1, 1, 0)) },
      uSMatM: { value: Array.from({ length: NCODE }, () => new THREE.Vector4(30, 1, 0, 0)) },
      uSVary: { value: Array.from({ length: NCODE }, () => new THREE.Vector4(0, 0, 20, 0)) },
      uSGrade: { value: Array.from({ length: NLIB }, () => new THREE.Vector4(1, 1, 1, 1)) },
      uSRecol: { value: Array.from({ length: NLIB }, () => new THREE.Vector4(0, 0, 0, 0)) },
      uSRecol2: { value: Array.from({ length: NLIB }, () => new THREE.Vector4(1, 1, 1, 0.5)) },
      uSFilt: { value: V4() }, uSCon: { value: new THREE.Vector4(1, 1, 0, 1) }, uSSnowD: { value: 0 }, uSMaskL: { value: -1 }, uSRecolOn: { value: 0 },
      uSGloss: { value: new Float32Array(NLIB).fill(1) }, uSLum: { value: new Float32Array(NLIB).fill(0.2) },
      uSGrass: { value: new Float32Array(NLIB).fill(0) }, uSGrassC: { value: V4() },
      uSSplit: { value: V4() }, uSSplit2: { value: V4() }, uSDist: { value: V4() }, uSDist2: { value: V4() }, uSHex: { value: V4() }, uSPud: { value: V4() }, uSPud2: { value: V4() }, uSVeg: { value: V4() },
      uSFarN: { value: 3 }, uSNearN: { value: 3 },   // the blend's depth (sMat): 3 = the recipe's, 1 = one set (the GRAPHICS 'ground' row)
      uSSeam: { value: new THREE.Vector2() }, uSNrm: { value: new THREE.Vector2() }, uSLakeE: { value: new THREE.Vector2(1, 1) },
      uSBank: { value: V4() }, uSBank2: { value: V4() }, uSBankLip: { value: 0 },
      uSBeachRot: { value: 0 }, uSNCode: { value: NCODE }, uSNCand: { value: 8 }, uSNSlot: { value: NCODE * 2 }, uSVoteR: { value: 2 },
      // R1: the island's own rock (sTrExpo, sTrPost; the tiles ride the rock codes' sets)
      uTrOn: { value: 0 }, uTrL: { value: new THREE.Vector4(-1, -1, -1, -1) }, uTrK: { value: new THREE.Vector4(400, 1200, 1, 0.5) },
      uTrE: { value: new THREE.Vector4(250, 760, 0.3, 0.08) }, uTrMeanS: { value: new THREE.Vector4(0.3, 0.27, 0.2, 1) }, uTrS: { value: new THREE.Vector4(42, 58, 0, 0) },
      uTrJ: { value: new THREE.Vector4(1, 0.7, 0.6, 0.5) }, uTrG: { value: new THREE.Vector4(1, 0.97, 0.6, 1) }, uTrF: { value: new THREE.Vector4(60, 180, 450, 0.2) }, uTrM: { value: new THREE.Vector4(0.65, 0.6, 0, 0.74) }, uTrW: { value: new THREE.Vector4(1, 1, 1, 0) }, uTrX: { value: new THREE.Vector4(1, 0.6, 0, 0) },
      uTrMT: { value: null }, uTrMR: { value: [V4(), V4(), V4(), V4()] }, uTrMX: { value: V4() },   // the macro texture (rock_ring.js fills it)
    };
    if (V2) Object.assign(U, V2.uniforms());   // WS-216: v2's table and knobs - in every state, like every uniform here (G1531)
    let ready = false;
    const push = () => {
      const K = R.knobs;
      for (let i = 0; i < NCODE; i++) {
        const m = R.codes[i === BANK_SLOT ? BANK : i], A = U.uSMatA.value[i], S = U.uSMatS.value[i], F = U.uSMatF.value[i], FS = U.uSMatFS.value[i], M = U.uSMatM.value[i], Vv = U.uSVary.value[i];
        if (!m) { A.set(-1, -1, -1, 0); continue; }
        const li = k => k ? LIB.indexOf(k) : -1;
        A.set(li(m.tex[0]), li(m.tex[1]), li(m.tex[2]), m.orient === 'sea' ? 1 : 0);
        S.set(m.scale[0] || 1, m.scale[1] || 1, m.scale[2] || 1, 0);
        const far = m.far || [null, null, null], fs = m.farScale || [0, 0, 0];
        F.set(li(far[0]), li(far[1]), li(far[2]), 0); FS.set(fs[0] || 1, fs[1] || 1, fs[2] || 1, 0);
        M.set(m.mix[0], m.mix[1], m.mix[2], m.mix[3]);
        const v = m.vary || [0, 0, 20]; Vv.set(v[0] * Math.PI / 180, v[1], v[2], 0);
      }
      LIB.forEach((k, i) => { const g = R.grade[k] || {}; const c = new THREE.Color(g.gain || '#ffffff');
        const nm = (R.norm && R.norm[k]) || [1, 1, 1], kA = K.albedoNorm === undefined ? 1 : K.albedoNorm;
        c.r *= 1 + (nm[0] - 1) * kA; c.g *= 1 + (nm[1] - 1) * kA; c.b *= 1 + (nm[2] - 1) * kA;   // the normalisation rides on the hand grade
        U.uSGrade.value[i].set(c.r, c.g, c.b, g.sat === undefined ? 1 : g.sat);
        U.uSGloss.value[i] = g.gloss === undefined ? 1 : +g.gloss;
        U.uSGrass.value[i] = g.grass === undefined ? 0 : +g.grass;   // the forest floor's dark texels toward the open grass
        // the set's mean luminance after its grade (the import's linear mean x the gain; the saturation leaves luma alone)
        const mn = (SPLAT_TEX_SETS.find(x => x.key === k) || {}).mean || [0.2, 0.2, 0.2];
        U.uSLum.value[i] = Math.max(1e-3, 0.2126 * mn[0] * c.r + 0.7152 * mn[1] * c.g + 0.0722 * mn[2] * c.b);
        // the recolour (degrees in the record, radians in the shader)
        const d2r = Math.PI / 180;
        U.uSRecol.value[i].set((g.hue || 0) * d2r, (g.selHue || 0) * d2r, (g.selWidth || 0) * d2r, (g.selShift || 0) * d2r);
        U.uSRecol2.value[i].set(g.selSat === undefined ? 1 : +g.selSat, g.selLight === undefined ? 1 : +g.selLight,
                                g.contrast === undefined ? 1 : +g.contrast, g.selSoft === undefined ? 0.5 : +g.selSoft); });
      { let on = U.uSMaskL.value >= 0 ? 1 : 0;
        for (const k of LIB) { const g = R.grade[k]; if (g && ((g.hue || 0) !== 0 || (g.contrast !== undefined && +g.contrast !== 1) || (g.selWidth || 0) > 0)) on = 1; }
        U.uSRecolOn.value = on; }
      U.uSFilt.value.set(K.lodBias || 0, K.specAA || 0, K.nrmFadeFrom || 0, K.nrmFadeTo || 0);
      U.uSSnowD.value = K.snowDetail === undefined ? 0 : +K.snowDetail;   // WS-488
      U.uSCon.value.set(K.conNear === undefined ? 1 : K.conNear, K.conFar === undefined ? 1 : K.conFar, K.conFrom || 0, K.conTo || 1);
      const an = Math.max(1, K.aniso | 0);
      for (const t of [U.uSplat.value, U.uSplatN.value]) if (t && t.image && t.image.depth > 1 && t.anisotropy !== an) { t.anisotropy = an; t.needsUpdate = true; }
      // THE OPEN GROUND'S GRASS, MEASURED (2026-09-23): the mean of the sets the eye compares the forest
      // floor against - the heath's `grass` and `dry` and the scrub's `grassRock` - each after its own
      // normalisation, so the target moves with the island rather than being a colour someone picked.
      { const kA2 = K.albedoNorm === undefined ? 1 : K.albedoNorm; let gc = [0, 0, 0], gn = 0;
        for (const gk of ['grass', 'grassRock', 'dry']) {
          const mn2 = (SPLAT_TEX_SETS.find(x => x.key === gk) || {}).mean; if (!mn2) continue;
          const g2 = R.grade[gk] || {}, cc = new THREE.Color(g2.gain || '#ffffff');
          const nm2 = (R.norm && R.norm[gk]) || [1, 1, 1], gg = [cc.r, cc.g, cc.b];
          for (let ch = 0; ch < 3; ch++) gc[ch] += mn2[ch] * gg[ch] * (1 + (nm2[ch] - 1) * kA2);
          gn++;
        }
        if (gn) U.uSGrassC.value.set(gc[0] / gn, gc[1] / gn, gc[2] / gn, 1);
      }
      U.uSSplit.value.set(K.cliffLo, K.cliffHi, K.oldLo, K.oldHi);
      U.uSSplit2.value.set(K.denseLo, K.denseHi, K.splatWobble, K.splatBlend);
      U.uSDist.value.set(BLEND.from || K.detailFrom, BLEND.to || K.detailTo, K.macroFrom, K.macroTo);   // the blend row may pull the detail fade in (blend below)
      U.uSDist2.value.set(K.macroMix, K.macroNear, K.triK, K.macroLum === undefined ? 0 : K.macroLum);
      U.uSHex.value.set(K.hDepth, K.hexOn, K.hexN, K.hexRot * Math.PI / 180);
      U.uSSeam.value.set(K.seamDepth, K.macroExp);
      U.uSNrm.value.set(K.nrmK, K.sheen === undefined ? 1 : K.sheen);   // (.y was the bench's specK, unused in the game; the game's lever is `sheen`)
      U.uSPud.value.set(K.pudCell, K.pudCover, K.pudEdge, K.pudSlope);
      // the pond's shore at altitude and where its open water starts (2026-09-23)
      U.uSPud2.value.set(K.pudFar === undefined ? 0 : K.pudFar, K.pudRim === undefined ? 0 : K.pudRim, K.pudWet === undefined ? 0.5 : K.pudWet, K.pudFlat === undefined ? 0 : K.pudFlat);
      U.uSVeg.value.set(K.vegLush === undefined ? 0 : K.vegLush, 0, 0, 0);   // the green INSIDE a texture, per texel (2026-09-23)
      U.uSLakeE.value.set(K.lakeEdge, 1);
      U.uSBank.value.set(K.bankReach === undefined ? 0 : K.bankReach, K.bankLo || 0, K.bankHi || 1, K.bankWet || 0);   // SHORES G1500
      U.uSBank2.value.set(K.bankSoft || 0, K.bankJit || 0, K.bankCell || 4, K.bankWetSea || 0);   // SHORES-2 G1956
      U.uSBankLip.value = (K.bankReach || 0) > 0 ? (K.bankLip || 0) : 0;   // G1959 (off with the bank)
      U.uSBeachRot.value = K.beachRot * Math.PI / 180;
      U.uSplatOn.value = (ready && R.on) ? 1 : 0;
      // R1: the rock's layers (all four in the arrays, or the dial stays off); under the dial the rock codes WEAR the tiles (the
      // per-code rows written above are overwritten for 6 and 12: the chain samples them - no fetch of R1's own); the knobs
      { const T4 = trondKeys(), L4 = T4.map(k => LIB.indexOf(k)), lib = k => SPLAT_TEX_SETS.find(x => x.key === k) || {};
        const kv = (k, d) => (K[k] === undefined ? d : +K[k]);   // (the world rail's 'rock & cliffs' rows)
        U.uTrL.value.set(L4[0], L4[1], L4[2], L4[3]);
        const on = !!(ready && K.rocks && L4.every(i => i >= 0));
        U.uTrOn.value = on ? 1 : 0;
        if (on) {
          const slabM = kv('rockSlabM', 16), faceM = kv('rockFaceM', 24), face = kv('rockFaceTile', 1) > 0.5 ? L4[1] : L4[0];
          // NEAR only: the far triplet stays the recipe's (its aerial / stretched photographs read as rock from altitude - A0's
          // box, 16 Nov: "fade to a textured far set, not a mean"), its first set named explicitly (an absent far would take the slab)
          // THE FAR SET IS THE ROCK ITSELF (17 Nov, IN THE GAME: the user, "a white carpet ... the detail is lost"): the desktop's
          // default row ('gamer': ground 'lean far', gfx_settings blend(3, 1, 100, 400)) hands a type's near sets to its ONE far set
          // between 100 and 400 m - and the rock's far set was the recipe's ('cliff', the Poly Haven photograph at 79 m, graded grey
          // and x2 contrast): from 100 m the trondhjemite turned into it (the bench, lean, never did). The far set is now the rock's
          // own tile at 2.5 x its scale (v1 had only its tiles and the macro): any row's fade stays in the same stone, R1's far
          // fade and the macro carry the distance
          for (const [c, L, m] of [[6, L4[0], slabM], [12, face, faceM]]) {
            U.uSMatA.value[c].set(L, -1, -1, c === 12 && L === L4[1] ? 2 : 0); U.uSMatS.value[c].set(m, 1, 1, 0);
            U.uSMatF.value[c].set(L, -1, -1, 0); U.uSMatFS.value[c].set(m * kv('rockFarScale', 2.5), 1, 1, 0); U.uSVary.value[c].set(0, 0, 20, 0); }
        }
        { const mc = lib(T4[2]).mean || [0.2, 0.2, 0.2]; U.uTrS.value.set(kv('rockFaceLo', 42), kv('rockFaceHi', 58), 0.2126 * mc[0] + 0.7152 * mc[1] + 0.0722 * mc[2], 1); }
        // THE BLEND WITH THE GRASS (16 Nov, the user: "the new grass is a lot darker than the grass you had used ... the rock would
        // need to be modified in proportion"): v1's bench drew its green as grassRock x (0.78, 1, 0.62); the game grades it by the
        // imagery (~0.26 / 0.47 / 0.90: half v1's value, bluer). The rock's value follows the ratio to the power rockGrassMatch
        // (0 = v1's rock as is, 1 = v1's proportion exactly); rockWeather lays a film of the grass's hue on it
        { const gm = lib(T4[3]).mean, gG = L4[3] >= 0 ? U.uSGrade.value[L4[3]] : null, lu = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
          if (gm && gG) { let gc = [gm[0] * gG.x, gm[1] * gG.y, gm[2] * gG.z]; const l0 = lu(gc); gc = gc.map(v => l0 + (v - l0) * gG.w);
            const lg = Math.max(lu(gc), 1e-4), ratio = Math.min(2, Math.max(0.2, lg / Math.max(lu([gm[0] * 0.78, gm[1], gm[2] * 0.62]), 1e-4)));
            U.uTrS.value.w = Math.pow(ratio, kv('rockGrassMatch', 0.5));
            // THE FILM IS THE LAND'S OWN TINT (17 Nov, the user's far shot: the rock area khaki beside green grass): the grass set's
            // graded hue is itself olive - the open heath is green by the imagery's macro tint - so the film is that tint, laid on
            // the stone by rockWeather in the macro step (sSplat); its hue here stays neutral (the boulders take the value match alone)
            U.uTrW.value.set(1, 1, 1, kv('rockWeather', 0.25)); } }
        U.uTrX.value.set(Math.min(1 / Math.max(K.macroNear || 0.5, 0.05), kv('rockGreenTint', 1)), kv('rockGreenK', 0.6), 0, 0);   // (capped: the tint's whole, 1, at most)
        U.uTrK.value.set(kv('rockFarFrom', 400), kv('rockFarTo', 2500), kv('rockMicro', 1), kv('rockK', 0.45));   // (0.72 = 1 / the ground's uGLight 1.38: the bench v1's brightness)
        U.uTrE.value.set(kv('rockHLo', 250), kv('rockHHi', 760), kv('rockBias', 0.3), kv('rockOff', 0.08));
        const mS = lib(T4[0]).mean, gS = L4[0] >= 0 ? U.uSGrade.value[L4[0]] : null;   // the far fade's colour: the slab's mean, graded
        if (mS) U.uTrMeanS.value.set(mS[0] * (gS ? gS.x : 1), mS[1] * (gS ? gS.y : 1), mS[2] * (gS ? gS.z : 1), 1);
        U.uTrJ.value.set(kv('rockJoint', 1), kv('rockJointSoil', 0.7), kv('rockJointDirt', 0.85), kv('rockHollow', 0.5));
        U.uTrG.value.set(kv('rockGreen', 1), kv('rockGreenRough', 0.97), kv('rockGreenSat', 1), kv('rockRough', 1));
        U.uTrF.value.set(kv('rockMicroFrom', 60), kv('rockMicroTo', 180), kv('rockJointFar', 900), kv('rockWet', 0.75));
        U.uTrM.value.set(kv('rockMicroK', 0.65), kv('rockMicroN', 0.6), kv('rockNdvi', 0), kv('rockNdviMid', 0.74)); }
      if (v2Fill) v2Fill();
    };
    push();
    // ---- THE GROUND'S COLOUR AS DRAWN, ON THE CPU (GRASS-DENSE G2562; GRASS-STUDY §4.5.1, agreed with GROUND-LOOK G2610) ------
    // meanAt(x, z, code, slopeDeg) -> linear rgb: what sSplat draws at a point of terrain code `code` NEAR THE EYE, less the
    // texture's own detail (each texel over its set's mean, rel, taken as 1): the code's near sets - one at the lean blend
    // (uSNearN 1: tex[0] alone), the A | B pair by the fields' mask otherwise (28b mixK on this recipe's live mix row) - each
    // GRADED as push() hands uSGrade (the hand gain x the imagery's normalisation x albedoNorm, the saturation about luma, the
    // set's hue turn, the forest floor's grass pull at its mean texel), turned and lit by the code's vary (28b shade), then
    // pulled toward the 10 m imagery (bilinear, x macroExp) by macroNear / macroLum as sSplat does (less on a steep face). The
    // tufts stand on it (cover_ring.js, the grass field), so the field takes the ground's colour, not a set's catalogue mean.
    // Not mirrored (named): the third near set, the wet margins and banks, the derived codes' blend across their split (the
    // caller passes the derived code), the far sets (the field ends within ~120 m, inside the detail fade).
    const gradeCache = new Map();
    let gradeSig = '';
    const gradedMean = k => {
      const sig = JSON.stringify(R.grade) + '|' + (R.knobs.albedoNorm === undefined ? 1 : R.knobs.albedoNorm);
      if (sig !== gradeSig) { gradeCache.clear(); gradeSig = sig; }
      let c = gradeCache.get(k); if (c) return c;
      const mn = (SPLAT_TEX_SETS.find(s => s.key === k) || {}).mean || [0.15, 0.15, 0.08];
      const g = R.grade[k] || {}, col = new THREE.Color(g.gain || '#ffffff'), nm = (R.norm && R.norm[k]) || [1, 1, 1];
      const kA = R.knobs.albedoNorm === undefined ? 1 : R.knobs.albedoNorm, gn = [col.r * (1 + (nm[0] - 1) * kA), col.g * (1 + (nm[1] - 1) * kA), col.b * (1 + (nm[2] - 1) * kA)];
      c = [mn[0] * gn[0], mn[1] * gn[1], mn[2] * gn[2]];
      const lum = v => 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
      const sat = g.sat === undefined ? 1 : +g.sat, l = lum(c); c = [l + (c[0] - l) * sat, l + (c[1] - l) * sat, l + (c[2] - l) * sat];
      if (g.grass > 0) {   // the forest floor's pull at the mean texel (l = uSLum: dark = 1 - smoothstep(0.55, 1.25, 1))
        const gc = U.uSGrassC.value, gl = Math.max(lum([gc.x, gc.y, gc.z]), 1e-4), lm = lum(c), t = 0.45 / 0.7, dark = 1 - t * t * (3 - 2 * t);
        const w = dark * +g.grass; c = [c[0] + (gc.x / gl * lm - c[0]) * w, c[1] + (gc.y / gl * lm - c[1]) * w, c[2] + (gc.z / gl * lm - c[2]) * w];
      }
      if (g.hue) c = G.hueTurn(c, g.hue * Math.PI / 180);
      gradeCache.set(k, c); return c;
    };
    // S0.1 (8 Dec): the B set's MEAN SHARE under the fields' mask - mixK (as meanAt reads it) averaged over a 48 x 48 grid of
    // a 6 km square, cached per mix row: the colour table's A | B pair is the area's mean, as the splat draws it on average
    const shareCache = new Map();
    const shareOf = m => { const mx = m.mix || [30, 3, 0, 0], key = mx.join(','); let v = shareCache.get(key); if (v !== undefined) return v;
      let sum = 0, n = 0; const P = Math.round(mx[0] * 6), b = 0.52 - mx[2], sh = mx[1] * 2;
      for (let j = 0; j < 48; j++) for (let i = 0; i < 48; i++) { sum += G.mixK(-3000 + i * 125 + 31, -3000 + j * 125 + 17, P, b, sh); n++; }
      v = n ? sum / n : 0.5; shareCache.set(key, v); return v; };
    if (V2) { v2Fill = () => V2.fill(U, R, LIB, gradedMean, SPLAT_TEX_SETS, BANK, BANK_SLOT, shareOf); v2Fill(); }
    const imageryAt = (x, z) => {   // the island's albedo, linear, bilinear between its cells' centres
      const M = isla && isla.grid && isla.grid.meta, A = isla && isla.albedo; if (!M || !A) return null;
      const fx = (x - M.x0) / M.cell - 0.5, fz = (z - M.z0) / M.cell - 0.5, i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j;
      const lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
      const out = [0, 0, 0]; let wsum = 0;
      for (const [di, dj, w] of [[0, 0, (1 - tx) * (1 - tz)], [1, 0, tx * (1 - tz)], [0, 1, (1 - tx) * tz], [1, 1, tx * tz]]) {
        const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= M.w || jj >= M.h || w <= 0) continue;
        const k = jj * M.w + ii; out[0] += lin(A[k * 3]) * w; out[1] += lin(A[k * 3 + 1]) * w; out[2] += lin(A[k * 3 + 2]) * w; wsum += w; }
      return wsum > 0 ? [out[0] / wsum, out[1] / wsum, out[2] / wsum] : null;
    };
    function meanAt(x, z, code, slopeDeg) {
      const m = R.codes[code]; if (!m || !m.tex || !m.tex[0]) return null;
      const lean = U.uSNearN.value < 1.5 || !m.tex[1];
      let c = gradedMean(m.tex[0]);
      if (!lean) { const b = gradedMean(m.tex[1]), k = G.mixK(x, z, Math.round(m.mix[0] * 6), 0.52 - m.mix[2], m.mix[1] * 2);
        c = [c[0] + (b[0] - c[0]) * k, c[1] + (b[1] - c[1]) * k, c[2] + (b[2] - c[2]) * k]; }
      const v = m.vary || [0, 0, 20];
      if (v[0] || v[1]) { const sh = G.shade(x, z, v[2]); c = G.hueTurn(c, sh.hue * v[0] * Math.PI / 180); const kv = 1 + sh.value * v[1]; c = [c[0] * kv, c[1] * kv, c[2] * kv]; }
      const K = R.knobs, near = K.macroNear || 0;
      if (near > 0) { const im = imageryAt(x, z);
        if (im) { const e = K.macroExp === undefined ? 1 : K.macroExp, mac = [im[0] * e, im[1] * e, im[2] * e], L = q => 0.2126 * q[0] + 0.7152 * q[1] + 0.0722 * q[2];
          const lum = K.macroLum === undefined ? 0 : K.macroLum, f = (L(c) / Math.max(L(mac), 1e-3)) * (1 - lum) + lum;
          const s = slopeDeg > 30 ? Math.min(1, (slopeDeg - 30) / 18) : 0, wN = near * (1 - 0.7 * s * s * (3 - 2 * s));
          c = [c[0] + (mac[0] * f - c[0]) * wN, c[1] + (mac[1] * f - c[1]) * wN, c[2] + (mac[2] * f - c[2]) * wN]; } }
      return c;
    }
    const ensure = () => { if (asked) return; asked = true;
      buildArrays(setsFor(new Set(LIB)), U, R, (a, n) => { if (a && !building) { U.uSplat.value = a; U.uSplatN.value = n; } else if (a) { a.dispose(); n.dispose(); return; } ready = true; push(); }); };
    if (!plain || v2Stage() >= 0) ensure();   // G1521: a plain ground fetches no set (potato: ~22 MB of KTX2 arrays never downloaded, transcoded or held)
    const api = {
      on: () => !!R.on,
      ready: () => ready,
      library: () => SPLAT_TEX_SETS.map(s => ({ key: s.key, metres: s.metres })),
      layers: () => LIB.slice(),   // the sets the arrays hold, in layer order (AS1, G908: what the map can reach)
      arrays: () => [U.uSplat.value, U.uSplatN.value],   // the live colour / normal arrays (G913: tools/ground_ab.js reads them back off the GPU)
      reach: () => grow(),         // re-read the grid's codes (a premises re-stamp); true when the arrays grow
      names: () => Object.assign({}, G.RECIPE.names),
      knobs: () => Object.assign({}, R.knobs),
      knobsLive: () => R.knobs,   // REVEAL-HITCH: the live knobs, read only - a per-sample reader (render_world poolAt) copied them every call
      norm: () => Object.assign({}, R.norm || {}),   // the per-set gains the imagery asked for (see normGains)
      albedoMean: () => (R.albedoMean ? R.albedoMean.slice() : null),   // the world's mean LAND albedo, linear rgb (the hemisphere's ground half reads it)
      meanAt: (x, z, code, slopeDeg) => meanAt(x, z, code, slopeDeg),   // GRASS-DENSE G2562: the ground's colour as drawn, less its texture (below)
      // GRASS-ON-GREEN (16 Nov; the user: 'several ground layers use the same texture'): the near sets drawn at a point of code
      // `code` and their weights, as meanAt blends them (tex[0] alone at the lean blend; else the A | B pair by the fields' mask)
      setsAt: (x, z, code) => { const m = R.codes[code]; if (!m || !m.tex || !m.tex[0]) return null; if (U.uSNearN.value < 1.5 || !m.tex[1]) return [[m.tex[0], 1]];
        const k = G.mixK(x, z, Math.round(m.mix[0] * 6), 0.52 - m.mix[2], m.mix[1] * 2); return [[m.tex[0], 1 - k], [m.tex[1], k]]; },   // GRASS-DENSE G2562: the ground's colour as drawn, less its texture (below)
      // R1: the rock dial live (a uniform: no program re-keys); turning it on grows the arrays by the rock's sets if the load had it off
      // (OFF, the programs carry none of R1's text - GS_NOTROND, keyed ':norock': ?rocks=0 links master's program; a live turn re-keys them once)
      rocks: v => { if (v === undefined) return !!R.knobs.rocks; const was = !!R.knobs.rocks; R.knobs.rocks = v ? 1 : 0; grow(); push();
        if (was !== !!R.knobs.rocks && api.onInspect) api.onInspect(); return !!R.knobs.rocks; },
      set: o => { for (const k in o) { if (k === 'on') R.on = o[k] ? 1 : 0; else if (k in R.knobs) R.knobs[k] = +o[k]; } push(); save(R); return api.knobs(); },
      // WS-392: the textured ground's detail ahead (ground_v2.js uV2O), live: { on, px, k, max }
      farDetail: o => { const v = U.uV2O && U.uV2O.value; if (!v) return null; if (o) { if (o.on !== undefined) v.x = +o.on; if (o.px !== undefined) v.y = +o.px; if (o.k !== undefined) v.z = +o.k; if (o.max !== undefined) v.w = +o.max; } return { on: v.x, px: v.y, k: v.z, max: v.w }; },
      // the sets a type blends and where its near sets give way to the far one (GRAPHICS 'ground blend', PERF 2026-09-23):
      // from / to 0 = the recipe's detailFrom / detailTo. 'lean far' pulls the fade in to 100-400 m: with one far set,
      // the screenshots at 30 / 100 / 300 m showed no difference from the recipe's 150-900 m, and 1-2 ms more came back
      blend: (near, far, from, to) => { U.uSNearN.value = near; U.uSFarN.value = far; BLEND.from = from || 0; BLEND.to = to || 0; if (v2Fill) v2Fill();   // (S0.1: v2's table follows the blend's depth)
        { const l = near < 1.5 && far < 1.5; if (l !== lean) { lean = l; if (api.onInspect) api.onInspect(); } }   // (G2075: the lean program re-keys)
        const K = R.knobs; U.uSDist.value.x = BLEND.from || K.detailFrom; U.uSDist.value.y = BLEND.to || K.detailTo; if (api.farRow) api.farRow(near > 1.5 && far < 1.5 && !!to); return [near, far, U.uSDist.value.x, U.uSDist.value.y]; },
      code: i => R.codes[i] ? JSON.parse(JSON.stringify(R.codes[i])) : null,
      trond: () => trondKeys(),
      rockBlend: () => [U.uTrS.value.w, U.uTrW.value.x, U.uTrW.value.y, U.uTrW.value.z, U.uTrW.value.w],   // the value match, the film's hue and amount (the rail's note, the ring's boulders)   // R1's four sets: slab, face, micro (+ the boulders), green
      setCode: (i, o) => { const c = R.codes[i] || (R.codes[i] = { tex: [null, null, null], scale: [1, 1, 1], far: [null, null, null], farScale: [0, 0, 0], mix: [30, 3, 0, 0], vary: [0, 0, 20] });
        for (const k in o) c[k] = o[k]; grow(); push(); save(R); return api.code(i); },
      grade: k => Object.assign({ gain: '#ffffff', sat: 1, gloss: 1, grass: 0, hue: 0, contrast: 1, selHue: 0, selWidth: 0, selShift: 0, selSat: 1, selLight: 1, selSoft: 0.5 }, R.grade[k] || {}),
      // the recolour's selection shown in magenta on one set (its key), or off (null)
      showMask: k => { U.uSMaskL.value = k ? LIB.indexOf(k) : -1; push(); if (api.onInspect) api.onInspect(); return U.uSMaskL.value; },
      masking: () => U.uSMaskL.value >= 0,   // the mask is shown: the ground's programs carry it (G1311)
      // G1521 (POTATO-DEEP): THE PLAIN GROUND - the GRAPHICS 'ground' row's cheapest step. plain() reads it; plain(v) sets it,
      // asks for the arrays the first time the sets are wanted, and re-keys the host's programs (onInspect: groundSync)
      // GROUND-COST G2075: the strips (above) - strip() reads them, strip([..]) sets them and re-keys the host's programs
      strip: v => { if (v === undefined) return strips.slice(); strips = [].concat(v).filter(x => GS_OK.test(x)).sort(); if (v2Stage() >= 0) ensure(); if (api.onInspect) api.onInspect(); return strips.slice(); },
      pools: () => v2Stage() < 0 ? !plain : !!(V2 && V2.POOLS && V2.POOLS.includes(v2Stage())),   // WS-364: does the ground drawn now paint the bog's ponds (render_world poolAt, gfx_settings)
      v2: () => v2Stage(),   // WS-216: the ground v2 stage drawn (-1: the splat) - the host splices v2Common / v2Map and keys ':v2s<N>'
      lean: () => lean,   // G2075: the lean program (one set a type compiled in) - the host keys ':lean' and defines SPLAT_ONE
      stripKey: () => (api.farLight && api.farLight() ? ':farl' : '') + (strips.length ? ':gs-' + strips.join('-') : '') + (R.knobs.rocks ? '' : ':norock') + (v2Stage() >= 0 ? ':v2s' + v2Stage() : ''),
      stripDefs: () => strips.map(x => '#define GS_' + x.toUpperCase() + ' 1\n').join('') + (R.knobs.rocks || strips.includes('notrond') ? '' : '#define GS_NOTROND 1\n'),
      plain: v => { if (v === undefined) return plain && v2Stage() < 0; v = !!v; if (v === plain) return plain; plain = v; if (!plain) ensure(); if (api.onInspect) api.onInspect(); return plain; },
      onInspect: null,                        // the host's re-key (render_world groundSync)
      // the set's images (the rail's previews): diff / nor / height / rough, lazily-made Images
      images: k => SPLAT_TEX_SETS.find(x => x.key === k) || null,
      filterDefaults: () => Object.assign({}, FILTER_DEFAULTS),
      // replace the whole state at once (an imported world look): codes, knobs, grade, on
      load: o => { if (!o) return; if (o.codes) for (const k in o.codes) R.codes[k] = JSON.parse(JSON.stringify(o.codes[k]));
        if (o.knobs) for (const k in o.knobs) R.knobs[k] = +o.knobs[k]; if (o.grade) R.grade = JSON.parse(JSON.stringify(o.grade));
        if (o.on !== undefined) R.on = o.on ? 1 : 0; grow(); push(); save(R); },
      setGrade: (k, o) => { R.grade[k] = Object.assign(api.grade(k), o); push(); save(R); return api.grade(k); },
      reset: () => { try { localStorage.removeItem('flydiy.ground.splat.v1'); } catch (e) {} Object.assign(R, load()); grow(); push(); },
      export: () => JSON.stringify({ codes: R.codes, knobs: R.knobs, grade: R.grade }),
      state: () => JSON.parse(JSON.stringify({ codes: R.codes, knobs: R.knobs, grade: R.grade, on: R.on })),
    };
    // FAR-LIGHT (the user, 20 Dec: '30 FPS comfortable at home'): THE FAR GROUND IN THE LIGHT TEXT. The pixel past U.uV2F metres is drawn
    // by ground v2's stage 2 (ground_v2.js: the same colour tables, under this very blend) and the splat's text is not run for it; nearer,
    // the splat as it was. Only where the row gives the far tier ONE set (the 'high' step: past its fade's end the two are the same sets) -
    // 'highest' keeps its own far tier, the lower steps are not this text. uSDist.y (the fade's end) is the line. ?farlight=0 = before
    // The stage's common is written to stand ALONE: here the names the splat already declares, and ground_fields' text, are left out of it
    const FARL = { on: true, stage: 2, row: !!(opts && opts.farLight) };   // row: the GRAPHICS row asks one far set inside a fade of its own (known before the first link: opts)
    try { FARL.on = !/[?&]farlight=0(&|$)/.test(location.search); } catch (e) {}
    let farText = null;
    const farCommon = () => { if (farText !== null) return farText; if (!V2) return (farText = '');
      const have = new Set(), UNI = /^([ \t]*uniform\s+(?:highp\s+)?\w+\s+)([^;]+);/gm, nameOf = x => x.trim().replace(/\[.*$/, '');
      glslCommon(false).replace(UNI, (m, t, l) => { for (const x of l.split(',')) have.add(nameOf(x)); return m; });
      return (farText = V2.glslCommon(FARL.stage, G).split(G.glsl).join('').replace(UNI, (m, t, l) => { const k = l.split(',').filter(x => !have.has(nameOf(x))); return k.length ? t + k.map(x => x.trim()).join(', ') + ';' : ''; })
        + '\n  uniform float uV2F;   // FAR-LIGHT: from how far (m) the light text draws\n'); };
    const farMap = () => V2 ? '\n  if (distance(vWPi, cameraPosition) >= uV2F) {' + V2.glslMap(FARL.stage) + '    gSN = vec3(0.0); gSRough = mix(1.0, gV2poolR, gV2pool);\n  } else {' + glslMap() + '  }\n' : glslMap();
    api.farLight = v => { if (v !== undefined) { FARL.on = !!v; if (api.onInspect) api.onInspect(); } return !!(V2 && FARL.on && !plain && !lean && v2Stage() < 0 && FARL.row); };
    api.farRow = v => { FARL.row = v; U.uV2F.value = U.uV2F.pin || U.uSDist.value.y; if (api.onInspect) api.onInspect(); };
    api.farLightAt = m => { if (m !== undefined) { U.uV2F.pin = m === null ? 0 : +m; U.uV2F.value = U.uV2F.pin || U.uSDist.value.y; } return U.uV2F.value; };
    U.uSSkip = { value: 0.85 }; try { if (/[?&]setskip=0(&|$)/.test(location.search)) U.uSSkip.value = 9; } catch (e) {}
    api.setSkip = v => { if (v !== undefined) U.uSSkip.value = +v; return U.uSSkip.value; };
    U.uSWin = { value: 0 }; U.uSOne = { value: 1 }; try { if (/[?&]winonly=0(&|$)/.test(location.search)) U.uSWin.value = 1; if (/[?&]onecode=0(&|$)/.test(location.search)) U.uSOne.value = 0; } catch (e) {}
    api.winOnly = v => { if (v !== undefined) U.uSWin.value = v ? 0 : 1; return !U.uSWin.value; }; api.oneCell = v => { if (v !== undefined) U.uSOne.value = v ? 1 : 0; return !!U.uSOne.value; };
    U.uV2F = { value: U.uSDist.value.y };
    return { uniforms: U, get farCommon() { return farCommon(); }, get farMap() { return farMap(); }, glslCommon: glslCommon(false), glslCommonFull: glslCommon(true), glslMap: glslMap(), glslNormal: glslNormal(), glslRough: glslRough(), api,
      get v2Common() { return V2 ? V2.glslCommon(Math.max(0, v2Stage()), G) : ''; },   // WS-216: the stage drawn (S0.1 | S0.2 - the host keys ':v2s<N>')
      get v2Rough() { return V2 && V2.glslRough ? V2.glslRough(Math.max(0, v2Stage())) : ''; },   // WS-364: the open water's gloss, '' for a stage that draws no ponds
      v2Map: V2 ? V2.glslMap(0) : '' };
  }
  return { make, oneCode, oneCodeSteps };
})();
if (typeof window !== 'undefined') window.SPLAT_GROUND = SPLAT_GROUND;
