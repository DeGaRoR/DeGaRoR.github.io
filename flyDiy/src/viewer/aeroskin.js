// AEROSKIN — ONE MATERIAL FOR THE WHOLE AEROPLANE (G67, ROADMAP P9).
//
// This replaces G38's uniform recipe, which was declared there as a
// placeholder: "the uniform recipe is the game editor's display treatment,
// and the right baseline until materials become a real chantier (P9)".
//
// THE VEHICLE IS MeshStandardMaterial + ONE onBeforeCompile, and in r128 that
// is not a preference. Read out of vendor/three.min.js, not recalled:
//
//   getParameters:  const w = r.isMeshStandardMaterial ? y.environment : null
//
// A hand-written ShaderMaterial is NOT isMeshStandardMaterial, so it never
// receives scene.environment — the PMREM bake of the hangar simply does not
// reach it, which is the same hole app.js already documents for the gear and
// the spinner. Three more reasons point the same way: refreshMaterialUniforms
// uploads envMapIntensity only for Standard/Physical (so hangar.js's mood
// pass keeps working), the encodings_fragment tail stays in the shader (the
// RGBE-black trap W18 paid for was a hand-written ShaderMaterial with none of
// three's chunks), and the depth/shadow path needs no customDepthMaterial.
//
//   Material.customProgramCacheKey() { return this.onBeforeCompile.toString() }
//
// ONE module-level function object therefore means ONE COMPILED PROGRAM for
// every section on the aeroplane. The corollary is the sharpest footgun here:
// NEVER interpolate a per-material value into the injected GLSL. The cache
// key is the function's SOURCE, not the generated source, so two materials
// with different source and the same .toString() silently share the first
// one's program. Every per-section number is a uniform; nothing of the skin's own varies in `defines` (SKIN-PROGRAMS,
// 24 Dec: AEROSKIN_SURF was the last, and it split every skin program in two).
//
// TWO COORDINATE BRANCHES, chosen by the UNIFORM uSurf (aeroU, per material, set from o.surf):
//   uSurf 1  the metric surface field (G66) — aStruct.xy is metres
//            along and around the body, so one tile number gives
//            every surface the same real texel density
//   uSurf 0  object-space triplanar with a whiteout blend, for
//            geometry that has no lattice (rim beads, interior
//            liners and frames, and every layer that is not the cage)
// An `if` on a UNIFORM is dynamically uniform control flow: every fragment of a draw takes the same path, so a
// texture2D or a derivative inside it is defined (GLSL ES 3.00 s8.9) and only the chosen path's fetches are made.
// What stays forbidden is a MIX of the two (four fetches everywhere) or a branch on a per-fragment value.
// (It was a #define until 24 Dec: the census on the 3080 read 92 skin programs, 81 with the fold.)
//
// THE ALBEDO IS THE PARAMETER, THE LOOK IS THE NORMAL (user's own ruling:
// "the look of the material would essentially come from its normal and
// roughness maps, because the albedo should be parametrizable, with a color
// picker"). So the finish carries no colour map at all — its detail sheet is
// normal + roughness + metalness, and the colour is the material's own
// `color`. That is also what keeps the sampler budget comfortable (see THE
// PACKING), and what lets the join snapshot the look unchanged.
//
// r128 notes, same as props.js and hangar.js: colour space is `encoding`, not
// `colorSpace`; there is no scene.environmentIntensity, so each material
// carries its own envMapIntensity for the moods to scale (aeroSetEnv).
'use strict';

// ---------------------------------------------------------------------------
// THE DECLARED FINISH TABLE
// ---------------------------------------------------------------------------
// One row per finish the aeroplane can wear. `base` is the colour a section
// takes before any tint — an sRGB hex, converted ONCE on the way to the
// shader (see THE COLOUR TRAP). `tile` is the real size of one repeat of the
// detail sheet, in METRES: it is the number that makes the scale coherent,
// and it is stated per finish because a fabric weave and a ply sheet are not
// the same size in the world.
//
// THE SHEET IS MICROSURFACE AND MUST NEVER PRODUCE A VISIBLE RIDGE. Anything
// you can see as a SHAPE belongs to the grammar (G68) — a rib tape, a frame,
// a rivet, a lap. Every time this rule was broken the result was the same
// failure with a different material's name on it: the alclad sheet came out
// CORRUGATED, and the ply came out as corrugated cardboard. So `hs` scales
// what the sheet does to the NORMAL and `bs` what it does to ROUGHNESS and
// (through uAlb) colour — separately, because wood is almost all colour grain
// and almost no height, and treating them as one number is what made a
// varnished ply sheet look like a roofing panel.
//
// `rough`/`metal` are the scalars the sheet MULTIPLIES, so the sheet can only
// ever roughen or darken from here — the same discipline garage.js's mr sheet
// used, and the reason G42's roughness multiplier ceiling had to be lifted
// above 1 for the hangar. METALNESS IS NOT SHININESS: paint over aluminium is
// a dielectric and stays at 0 however glossy it looks. Only genuinely bare
// metal goes high, or the livery turns grey and takes its colour from the sky.
//
// THE CLEAR LAYER (G206, the user: "more shiny when they have been painted
// and varnished"). Paint and varnish are a CLEAR COAT over a pigment layer —
// a broad soft sheen sitting on top of the body colour — and no roughness
// number gives that: at roughness 0.3 a pigment reads as satin plastic, not
// as a varnished ply. `cc` / `ccR` are MeshPhysicalMaterial's clearcoat and
// its roughness; a row with `cc` > 0 builds Physical (which is still
// isMeshStandardMaterial, so it receives scene.environment like the rest),
// a row without stays Standard. Bare metal and cloth have no clear layer.
//
// THE LARGE-SCALE FIELD (G206, the user: "something like a musgrave texture
// at large scale over the whole body ... mostly on metal sheets, medium on
// wood and low on fabric"). `fld` is its amplitude in METRES, `fldL` its
// wavelength in metres, `fldR` how much of it reaches the roughness. THE
// AMPLITUDES ARE WHAT READS, NOT WHAT A MICROMETER SAYS (G206.3): the first
// cut carried the honest half-millimetres and was invisible at any gain the
// eye tolerated elsewhere — measured on the stand, 3 mm at x25 is a set
// panel and 0.4 mm at x12 is nothing. So ply is 1.5 mm, alclad 2.5, fabric
// 0.8, at x15, and the lab is where they get set by eye. It is a
// NON-REPEATING noise evaluated in metres in the shader (aeroField), never a
// term in the tiling sheet — because a slow term inside a tile IS the visible
// repeat, which is what the sheets carried until G206 (see aeroHeight).
// Roughness re-baselined at the same time: a polished dope finish sits
// about 0.4, varnished ply 0.3, polyurethane over alloy 0.28.
const AERO_FINISH = {
  // DOPE FILLS THE WEAVE. Four coats of butyrate over Ceconite leaves a
  // surface you can only find the cloth in by looking for it — what you
  // actually see on a fabric aeroplane is the rib tapes and the sag, which
  // are the grammar's job, not the sheet's. The first cut ran 22 threads
  // across a 0.30 m tile (13 mm each, at full normal strength) and the
  // fuselage came out as basket-weave upholstery.
  // G206: the tile drops 0.14 -> 0.06 m (a 2 mm thread, not a 5 mm one) and
  // `hs` 0.5 -> 0.15 — under four coats of dope the weave is a roughness
  // speckle, not a relief; the clear layer and the low field do the rest
  // THE CROSS HATCH IS THE LOOK (G214, the user: "I've lost the cross hatch
  // pattern completely ... it was great, needed to be tweaked"). G206 had
  // flattened it (hs 0.15, "a doped weave is a speckle") and the 3 cm tile
  // with 30 threads a tile made a 1 mm thread — under a screen pixel, mipped
  // to nothing. So: 10 threads on the 3 cm tile (a 3 mm hatch, which reads),
  // the height back, and `weave` is a row field the lab can turn.
  // ...AND THE USER'S DIALS ARE THE NEW 1.0 (G214, "update the defaults to
  // screenshot"): on the wing skin, tile x2.10, roughness x4.00 (the ceiling
  // — a fully matte pigment under the clear coat), normal x2.60, sheen x2.10,
  // field x0.55, wear x1. Folded into the row exactly as the fireproof foil's
  // were, so a saved build carries no deviation it did not ask for; a
  // section still dialled from before this multiplies AGAIN and wants its
  // label double-clicked back to 1.
  fabric:    { name: 'doped fabric', base: 0xd8d4c8, tile: 0.0536,
               rough: 0.90, metal: 0.0, nrm: 1.87, alb: 0.13,
               hs: 0.45, bs: 0.8, bake: 'weave', weave: 10,
               cc: 1.00, ccR: 0.25, fld: 0.00056, fldL: 0.40, fldR: 0.3 },
  // alb 0.50 -> 0.80 with the scanned sheet (G125): the maple face's B span
  // is a quarter of the procedural stripes', so the compensation keeps the
  // ply's grain visible at all — same measurement as spruce's note below
  // THE USER'S OWN, off the lab (G217, "find the new defaults settings,
  // update"): a wide 0.59 m sheet, nearly matte under a full clear coat, the
  // grain carried almost entirely by COLOUR (hs 0 — no relief at all) and a
  // long slow field. That is a varnished ply flank, and it is the row now.
  ply:       { name: 'birch ply',    base: 0xc9a06a, tile: 0.59,
               rough: 0.21, metal: 0.0, nrm: 0.32, alb: 0.67,
               hs: 0.00, bs: 1.45, bake: 'grain', sheet: 'maple',
               cc: 1.00, ccR: 0.12, fld: 0.00075, fldL: 0.93, fldR: 0.78 },
  alclad:    { name: '2024 alclad',  base: 0xd2d6da, tile: 0.70,
               rough: 0.28, metal: 0.0, nrm: 0.35, alb: 0.10,
               hs: 0.8, bs: 0.5, bake: 'sheet',
               cc: 0.45, ccR: 0.15, fld: 0.0025, fldL: 0.90, fldR: 0.35 },
  composite: { name: 'carbon/epoxy', base: 0x2b2e33, tile: 0.10,
               rough: 0.20, metal: 0.0, nrm: 0.30, alb: 0.22,
               hs: 0.5, bs: 1.0, bake: 'twill',
               cc: 0.60, ccR: 0.10, fld: 0.0006, fldL: 1.0, fldR: 0.2 },
  // G2047 (DMG-COMPOSITE): E-glass under its gelcoat - a glider's white moulding: the weave buried under
  // 0.4-0.5 mm of gelcoat (no twill showing), the gloss of a polished mould
  gelcoat:   { name: 'glass/gelcoat', base: 0xf1f0ea, tile: 0.10,
               rough: 0.16, metal: 0.0, nrm: 0.05, alb: 0.08,
               hs: 0.3, bs: 1.0, bake: 'twill',
               cc: 0.75, ccR: 0.08, fld: 0.0004, fldL: 1.0, fldR: 0.2 },
  bareAlu:   { name: 'bare alloy',   base: 0xb6bcc3, tile: 0.45,
               rough: 0.26, metal: 0.90, nrm: 0.45, alb: 0.10,
               hs: 0.8, bs: 0.6, bake: 'sheet',
               fld: 0.0025, fldL: 0.90, fldR: 0.4 },
  // FLOATS-CLASSIC: OLD FLOAT ALLOY - an EDO that has seen forty summers: skins replaced one at a time (the
  // `panels` bake: two sheets a 2.4 m tile, each its own shade and sheen, a lapped seam between them), oxide-dulled (less
  // metal, more rough than new bare alloy), a slow field of dents (fld). One sheet texture like every finish's
  agedAlu:   { name: 'aged float alloy', base: 0xa9afb4, tile: 2.40,
               rough: 0.46, metal: 0.62, nrm: 0.55, alb: 0.42,
               hs: 0.9, bs: 1.5, bake: 'panels',
               fld: 0.0030, fldL: 0.55, fldR: 0.55 },
  steelTube: { name: '4130 tube',    base: 0x6f7780, tile: 0.30,
               rough: 0.48, metal: 0.80, nrm: 0.50, alb: 0.16,
               hs: 0.9, bs: 0.8, bake: 'sheet',
               fld: 0.0006, fldL: 0.3, fldR: 0.2 },
  // alb raised 0.55 -> 0.85 with the scanned sheet (G125): Wood091B's strip
  // boundaries are almost entirely COLOUR, and at 0.55 the laminations
  // vanished into the base — measured on the swatch strip, not guessed
  spruce:    { name: 'spruce',       base: 0xbb9560, tile: 0.30,
               rough: 0.40, metal: 0.0, nrm: 0.30, alb: 0.85,
               hs: 0.14, bs: 1.6, bake: 'grain', sheet: 'laminate',
               cc: 0.40, ccR: 0.20, fld: 0.0010, fldL: 0.5, fldR: 0.2 },

  // ---- THE SCANNED WOODS (G125) -------------------------------------------
  // The first baked CC0 payloads, landing the promise the sheet loader has
  // carried since G67 ("written so a baked CC0 payload can replace them
  // one-for-one"). `sheet` names a packed image in WOOD_TEX_SHEETS
  // (tools/wood_tex_import.py -> tools/wood_tex_prep.js -> wood_tex.js);
  // absent, unloaded, or in node, the procedural `bake` stands in, so the
  // gates and the first undecoded frame never notice. The pack keeps the
  // B channel's 0.80 mean — that number is a CONTRACT the wear pass reads
  // (see aeroHeight's caller), not a taste.
  //
  // `alb` above 1 is deliberate and only here: wood is almost all colour
  // grain (the rule G68 learned three times), and a scanned B spans the
  // full 0.60..0.94 the bake convention allows, where the procedural
  // grain's excursion was hundredths. The floor is 1 + alb*(B-0.85) at
  // B = 0.60: alb 1.3 still leaves 0.68 of the base, nowhere near zero.
  // ply and spruce above claim scanned sheets too (the maple face IS what
  // a birch ply skin shows; a built-up spruce member is glued strips).
  maple:     { name: 'maple',          base: 0xe3d4b9, tile: 0.90,
               rough: 0.42, metal: 0.0, nrm: 0.30, alb: 0.90,
               hs: 0.10, bs: 1.4, bake: 'grain', sheet: 'maple',
               cc: 0.30, ccR: 0.20, fld: 0.0008, fldL: 0.5, fldR: 0.2 },
  walnut:    { name: 'walnut',         base: 0xa98971, tile: 0.90,
               rough: 0.42, metal: 0.0, nrm: 0.30, alb: 1.10,
               hs: 0.10, bs: 1.6, bake: 'grain', sheet: 'walnut',
               cc: 0.30, ccR: 0.20, fld: 0.0008, fldL: 0.5, fldR: 0.2 },
  walnutFig: { name: 'figured walnut', base: 0x887e72, tile: 1.10,
               rough: 0.44, metal: 0.0, nrm: 0.30, alb: 1.30,
               hs: 0.10, bs: 1.6, bake: 'grain', sheet: 'walnutfig',
               cc: 0.30, ccR: 0.20, fld: 0.0008, fldL: 0.5, fldR: 0.2 },
  rubber:    { name: 'rubber',       base: 0x20222b, tile: 0.16,
               rough: 0.94, metal: 0.0, nrm: 0.55, alb: 0.20,
               hs: 0.7, bs: 0.9, bake: 'weave' },
  liner:     { name: 'cabin cloth',  base: 0x8d8578, tile: 0.16,
               rough: 0.88, metal: 0.0, nrm: 0.55, alb: 0.30,
               hs: 0.7, bs: 1.0, bake: 'weave' },
  // CABIN-INTERIOR (T1, the user 2-3 Nov: "more detail on the top of the cabin, which is currently a box ... what you
  // see through windows"): THE HEADLINER. A real light-aircraft headliner is a vinyl or brushed cloth stretched in
  // transverse channels between listing seams - so the `quilt` bake: two soft puffed channels a 0.36 m tile (a seam
  // every 18 cm, along the fuselage on the ceiling's projection), a stitched groove at each seam, a fine brushed nap.
  // The colour is the builder's (the section `headliner`); the base is the cabin cloth's own, a shade lighter.
  headliner: { name: 'quilted headliner', base: 0x9d968a, tile: 0.36,
               rough: 0.82, metal: 0.0, nrm: 0.85, alb: 0.30,
               hs: 0.9, bs: 0.8, bake: 'quilt', quilts: 2 },
  // T2: THE UPPER WALL TRIM - a moulded vinyl trim panel from the sill to the headliner: a fine pebble (the `hide`
  // bake, kept low so it reads as vinyl, never as leather), semi-matte
  trimVinyl: { name: 'vinyl trim',   base: 0xa29a8e, tile: 0.12,
               rough: 0.62, metal: 0.0, nrm: 0.30, alb: 0.25,
               hs: 0.6, bs: 0.7, bake: 'hide' },
  trim:      { name: 'painted trim', base: 0xd8dde4, tile: 0.40,
               rough: 0.28, metal: 0.10, nrm: 0.25, alb: 0.08,
               hs: 0.6, bs: 0.5, bake: 'sheet',
               cc: 0.40, ccR: 0.20, fld: 0.0012, fldL: 0.45, fldR: 0.3 },
  // THE FIREPROOF SHEET. A firewall is a structural bulkhead with a sheet of
  // stainless or aluminised foil on the ENGINE side of it, and the foil is
  // the only surface on the aeroplane whose whole appearance is a CRINKLE: it
  // is thin, it is bonded to a panel that flexes, and it is never flat again
  // after it is fitted. So the sheet is the whole material here — no grammar,
  // no geometry, no rivet line (there is none on a foil).
  //
  // THREE NUMBERS WERE MEASURED AND THEN MOVED, AND THE MOVES ARE THE ROW.
  // tools/skin_tex_import.py prints what ambientCG's Foil001 actually is:
  // basecolor flat grey 0x7f7f7f (span 121..134 of 255 — JPEG noise, no
  // signal), roughness mean 0.100.
  //   base   0x7f7f7f is 0.22 in LINEAR, and a metalness-1 surface takes its
  //          specular colour from `base`: that is a dark mirror, darker than
  //          any real metal's F0 and darker than every metal row in this
  //          table (bareAlu 0xb6bcc3, chrome 0xdfe5ec). The scan's grey has
  //          nothing to lose, so the base is a metal's.
  //   rough  0.100 is a mirror, and a mirror shows only what it reflects —
  //          which, for a firewall, is the inside of a cowling. RENDERED at
  //          0.16 the plate came back BLACK with sparkle (screenshots, the
  //          garage's own light). 0.40 is where it reads as metal, and it is
  //          also the honest number: a firewall foil is dulled by heat, oil
  //          and handling long before anyone looks at it.
  //   nrm    same failure from the other side. At 0.85 the crinkle scatters
  //          every reflection into the dark bay and the sheet goes black.
  // THEN THE USER SET THE LAST TWO WITH THE EDITOR'S OWN DIALS and told them
  // to become the datum: "Tiling x4 by default (make it the new 1) and normal
  // = 0.5 by default (make it the new one too)". So `tile` 0.70 -> 2.80 m
  // (the crinkle at about 80 mm, a foil laid over a panel rather than one
  // crushed in the hand) and `nrm` 0.40 -> 0.20. Both are folded into the row
  // rather than left as per-section overrides, which is what "the new 1"
  // means: a builder's dial starts from this and a saved build carries no
  // deviation it did not ask for. The first cut ran tile 0.26 and read as
  // gravel — the same failure every sheet in this table has had once.
  fireFoil:  { name: 'fireproof foil', base: 0xc6cace, tile: 2.80,
               rough: 0.40, metal: 0.92, nrm: 0.20, alb: 0.16,
               hs: 0.9, bs: 1.0, bake: 'sheet', sheet: 'foil' },

  // ---- THE DASHBOARD'S TWO SURFACES (2026-09-04) --------------------------
  // The user, giving the cage's `dash` a second material: "1 for the flat
  // face facing the pilot, and one for the rest, including the lip. The first
  // ... a metal panel, and the second ... dark leather". So the facia is bare
  // alloy and the shell round it is hide, which is also what a real light
  // aeroplane is: an unpainted instrument panel screwed into a padded
  // glareshield. _cage_gen.js emits the two as `dashFace` and `dash`.
  //
  // BOTH ARE SCANNED (ambientCG, CC0, via tools/skin_tex_import.py), and each
  // one's numbers were MEASURED off its own maps before being moved, the same
  // way fireFoil's were above — the import prints them:
  //   Metal050C   Color 245,246,245 (span 218..254 — no colour signal),
  //               Roughness mean 0.240 (span 0.10..0.62), Metalness a flat
  //               255. So B rides the ROUGHNESS, the metalness map is worth
  //               nothing over the row's own scalar, and the base is a
  //               metal's F0 rather than the scan's near-white.
  //   Leather027  Color mean 15,15,15 — it IS a dark leather already, and
  //               its Roughness is nearly flat (span 0.37..0.55 about a mean
  //               of 0.45), so B rides the LUMINANCE here, wood's rule: the
  //               crease pattern is where this hide's colour lives.
  // THE MOVES: `rough` 0.24 -> 0.38 on the panel, for fireFoil's reason one
  // shelf up — a mirror in a shaded cockpit shows the shaded cockpit — and
  // `metal` 1.0 -> 0.92, so a little diffuse survives where nothing is there
  // to reflect. On the hide, 0.45 -> 0.52: a glareshield is deliberately the
  // most matte surface in an aeroplane, because the alternative is looking at
  // it in the windscreen. The bases are the one honest lift: near-black at
  // 0x0f0f0f the leather has no colour left to tint, so it is a very dark
  // warm brown, and a builder who wants it blacker has the dial.
  panelMetal: { name: 'metal panel',   base: 0xd0d4d8, tile: 0.60,
                rough: 0.38, metal: 0.92, nrm: 0.35, alb: 0.20,
                hs: 0.8, bs: 0.5, bake: 'sheet', sheet: 'panel',
                fld: 0.0010, fldL: 0.4, fldR: 0.3 },
  // THE SILL SHOULDER'S ALLOY (G325.1, the user's own scan: Metal051C, a
  // hammered bright sheet). Its Color map is near-white (213..255) and its
  // facets live in the roughness (p1..p99 0.61..1.48 of the mean), so the
  // pack rides B on the roughness exactly as the panel's Metal050C does; the
  // base is the alloy's own grey, the albedo ride opened a little more than
  // the panel's so the facets read. 1k, like the panel: it is at the elbow.
  // tile 0.50 -> 0.25 (the user, off the first captures: "the textures need
  // to be mapped smaller, by half")
  sillAlu:   { name: 'hammered alloy', base: 0xcdd1d5, tile: 0.25,
               rough: 0.34, metal: 0.92, nrm: 0.55, alb: 0.30,
               hs: 0.8, bs: 0.5, bake: 'sheet', sheet: 'sillAlu',
               fld: 0.0010, fldL: 0.4, fldR: 0.3 },
  // THE DOOR PANEL'S HIDE (G3xx): pleated leather — the pleats are the
  // `pleat` bake (a normal map: rounded rolls with a stitched groove between
  // them, two a tile), the grain rides the scanned leather sheet's colour
  // and roughness. Tile 0.16 m = 8 cm pleats. Any finish can replace it per
  // section; the shell's dark leather is the natural second choice.
  // base 0x5a3a28 -> 0x8a5a3a: under the cabin's own darkening the first
  // read as the liner it covers, and a pleat you cannot see is not a pleat
  // ...and 0x8a5a3a -> 0xb8845a (the user: "too dark in flight")
  pleatLeather: { name: 'pleated leather', base: 0xb8845a, tile: 0.16,
                  rough: 0.55, metal: 0.0, nrm: 1.0, alb: 0.45,
                  hs: 1.0, bs: 0.7, bake: 'pleat', pleats: 2 },
  leatherDark: { name: 'dark leather', base: 0x2a2622, tile: 0.30,
                 rough: 0.52, metal: 0.0, nrm: 0.55, alb: 0.60,
                 hs: 0.8, bs: 0.9, bake: 'hide', sheet: 'leather' },

  // ---- THE HARDWARE VOCABULARY (G70) --------------------------------------
  // The eight rows above are what an airframe is COVERED in. These are what
  // the things bolted to it are MADE OF — the undercarriage, the engine, the
  // cowl, the cabin. They exist because G67 declared the gap in as many
  // words ("only the cage is AEROSKIN ... it wants a name->finish map for the
  // layers' own material names, which exist"), and because those layers were
  // wearing MeshLambert, which the G38 understudy then flattened to one grey.
  //
  // THE SAME MICROSURFACE RULE APPLIES AND IS EASIER TO BREAK HERE, because
  // hardware is small: a cast crankcase seen from 400 mm is the closest the
  // camera ever gets to any surface on this aeroplane, so a sheet that reads
  // as texture on a fuselage reads as gravel on a cylinder head. Every tile
  // below is therefore SMALL and every height gain is modest — the shape of a
  // fin, a lug or a boss belongs to the mesh, which already has it.
  //
  // METALNESS IS REAL HERE, unlike above. The rule the gate states — only
  // genuinely bare metal goes high — is not being relaxed: a cast crankcase,
  // a plated piston, a bronze bush and a copper winding ARE bare metal, and
  // they are the reason the rule needed an exemption list rather than a
  // ceiling. Anything PAINTED (a leg, a bracket, an engine mount, a firewall)
  // stays on `trim` and stays a dielectric.
  castAlu:   { name: 'cast alloy',   base: 0x9aa1a9, tile: 0.12,
               rough: 0.62, metal: 0.75, nrm: 0.55, alb: 0.18,
               hs: 0.9, bs: 0.9, bake: 'cast' },
  chrome:    { name: 'plated steel', base: 0xdfe5ec, tile: 0.50,
               rough: 0.10, metal: 0.95, nrm: 0.16, alb: 0.04,
               hs: 0.30, bs: 0.3, bake: 'sheet' },
  bronze:    { name: 'bronze',       base: 0xa8843c, tile: 0.10,
               rough: 0.40, metal: 0.85, nrm: 0.35, alb: 0.14,
               hs: 0.7, bs: 0.7, bake: 'cast' },
  // A SILENCER IS NOT A MIRROR. Mild steel that has been to 700 C is scaled,
  // straw-blue and half-matte, and the reason this is its own row rather than
  // steelTube is that the tube it is welded to has never been hot.
  exhaust:   { name: 'exhaust steel', base: 0x6b6259, tile: 0.20,
               rough: 0.62, metal: 0.55, nrm: 0.40, alb: 0.20,
               hs: 0.7, bs: 1.0, bake: 'sheet' },
  leather:   { name: 'leather',      base: 0x7a4f33, tile: 0.09,
               rough: 0.72, metal: 0.0, nrm: 0.55, alb: 0.26,
               hs: 0.8, bs: 0.9, bake: 'hide' },
  webbing:   { name: 'nylon webbing', base: 0x5a5d4c, tile: 0.06,
               rough: 0.86, metal: 0.0, nrm: 0.50, alb: 0.24,
               hs: 0.6, bs: 1.0, bake: 'weave' },
  plastic:   { name: 'moulded plastic', base: 0x2b3038, tile: 0.06,
               rough: 0.48, metal: 0.0, nrm: 0.22, alb: 0.10,
               hs: 0.5, bs: 0.6, bake: 'cast' },
  // THE COCKPIT'S HANDS-ON SURFACES (the panel arc, session 4f): five scans
  // the user delivered (assets/interior/, packed by skin_tex_import.py —
  // B rides the roughness on the plastics and the rubber, the luminance on
  // the hide). Each is a sheet the finish's own tint sits under: a black
  // scratched gloss for a throttle's ball, a grained matte plastic for a
  // knob, a scuffed semi-gloss for a bowl, a fine rubber for a grip, a
  // brown hide for a yoke's horns.
  plasticScr: { name: 'scratched gloss plastic', base: 0x1c1e22, tile: 0.08,
                rough: 0.30, metal: 0.0, nrm: 0.45, alb: 0.14,
                hs: 0.5, bs: 0.8, bake: 'cast', sheet: 'plasticScr' },
  plasticGrn: { name: 'grained plastic',   base: 0x2c2b29, tile: 0.06,
                rough: 0.55, metal: 0.0, nrm: 0.60, alb: 0.12,
                hs: 0.5, bs: 0.9, bake: 'cast', sheet: 'plasticGrn' },
  plasticWorn: { name: 'worn plastic',     base: 0x2a2d33, tile: 0.10,
                 rough: 0.42, metal: 0.0, nrm: 0.50, alb: 0.18,
                 hs: 0.5, bs: 0.9, bake: 'cast', sheet: 'plasticWorn' },
  rubberGrip: { name: 'grip rubber',       base: 0x202227, tile: 0.06,
                rough: 0.72, metal: 0.0, nrm: 0.70, alb: 0.16,
                hs: 0.6, bs: 0.9, bake: 'weave', sheet: 'rubberGrip' },
  hide:      { name: 'brown hide',         base: 0x7e543c, tile: 0.25,
               rough: 0.64, metal: 0.0, nrm: 0.55, alb: 0.40,
               hs: 0.8, bs: 0.9, bake: 'hide', sheet: 'hide' },
  copper:    { name: 'enamelled copper', base: 0xb3622f, tile: 0.06,
               rough: 0.38, metal: 0.90, nrm: 0.30, alb: 0.12,
               hs: 0.5, bs: 0.7, bake: 'sheet' },
  // THE ACRYLIC'S EDGE (G206.2): a sawn sheet edge lit by total internal
  // reflection reads as a bright green-white line, glossier than the pane's
  // face. Opaque — it is the one part of a pane that is — and a dielectric.
  acrylicEdge: { name: 'acrylic edge', base: 0xb9e8cf, tile: 0.10,
                 rough: 0.10, metal: 0.0, nrm: 0.10, alb: 0.04,
                 hs: 0.2, bs: 0.3, bake: 'sheet', cc: 0.6, ccR: 0.05 },
};

// THE TABLE AS WRITTEN (G206): the material lab edits AERO_FINISH in place
// and this is what "reset" and "deviation" are measured against.
const AERO_FINISH_DEF = JSON.parse(JSON.stringify(AERO_FINISH));

// ---------------------------------------------------------------------------
// THE ASSIGNMENT TABLE — construction x section ROLE -> finish
// ---------------------------------------------------------------------------
// The cage has ~30 section names and they must NOT become 30 dropdowns. They
// collapse to a handful of ROLES, and the construction type the spec already
// carries (GEN_MATERIALS: tubeFabric / wood / alloy / carbon — which already
// move cd0, and whose alloy row's own comment reads "flush rivets, but laps
// and oil-canning") picks the finish for each role. Per-section override sits
// on top, in the editor.
//
// _cage_ui.js's GLASSM / INTSKIN / INTSTRUCT sets are the seed of this and
// were already a degenerate version of it. Note `pasengerWindow` is misspelled
// and LOAD-BEARING — it is a material name from the user's Blender template
// and the fit verdict matches against it. Do not "fix" it.
const AERO_ROLE = {
  body: 'skin', taper: 'skin', taperPanel: 'skin',
  waistband: 'rail', ceilingLoop: 'rail', floorLoop: 'rail',
  pillarWindow: 'pillar', pillarCabin: 'pillar', pillarPassenger: 'pillar',
  pillarTail: 'pillar', pillarFront: 'pillar', pillarTaper: 'pillar',
  windshield: 'glass', pilotWindow: 'glass', pasengerWindow: 'glass', drawnPane: 'glass',
  skyWindows: 'glass',
  // THE WINDOW FRAME IS ALUMINIUM (G214, the user: "I have looked at cessna
  // and jodels, and the 'joint' would rather be a aluminium riveted frame
  // rather than a rubber joint"). `joint` is the riveted retaining strip
  // round every pane — role `bead`, bare alloy in every construction — and
  // the DOOR's own seal is its own section now, `doorSeal`, role `seal`,
  // which stays the rubber the bead used to be: a door gap is sealed, a
  // window is framed.
  joint: 'bead',
  doorSeal: 'seal',
  paneEdge: 'edge',        // G206.2: the acrylic's own edge, whatever the build
  // G245: the REVEAL of a drawn window — the return between the skin and
  // the recessed pane. Structure: it is the frame's own lip, so it follows
  // the construction like a bulkhead does (unfielded, the post-pass branch)
  reveal: 'struct',
  // RETRACT G4: THE WHEEL WELL - its walls and ceiling, cut into the belly round a stowed unit (_cage_ui wellApply):
  // structure, like a reveal (a well is a box of the frame's own sheet, primer-dark inside)
  wheelWell: 'struct',
  // THE FIREWALL IS TWO SURFACES AND A SEAL. `firewall` is the panel itself —
  // structure, so it follows the construction like every other bulkhead — and
  // `fireProof` is the sheet on its ENGINE side, which follows nothing: a
  // fireproof foil is a fireproof foil on a fabric taildragger and on a
  // carbon canard, so `fire` resolves to the same finish in all four
  // constructions. `fireSeal` is the band round its contour and it is the
  // same part as a window bead — an extruded rubber seal between two panels
  // that move against each other — so it takes `bead` and inherits that
  // role's one ruling (black by default, whatever the aeroplane is built of).
  fireProof: 'fire', fireSeal: 'bead',
  boomTube: 'struct', tube: 'struct', woodFrame: 'struct',
  // THE DASHBOARD IS TWO SURFACES, like the firewall above and for the same
  // kind of reason: `dashFace` is the instrument facia — the flat plate the
  // pilot looks at — and `dash` is the padded shell round it, the
  // glareshield, the sides, the border roll and the lip. Neither follows the
  // construction: an unpainted alloy panel in a leather-topped coaming is
  // what a light aeroplane has whether it is fabric, wood, alclad or carbon,
  // so both roles resolve to the same finish in all four columns. `panel` was
  // already the dash's own role and nothing else's, so it keeps the name and
  // now means the facia; `pad` is the shell's.
  aluminium: 'struct', bulkhead: 'struct', firewall: 'struct',
  dash: 'pad', dashFace: 'panel',
  // THE SHOULDER (G325): the sill trim is a bent alloy sheet on every
  // construction — "a piece of metal, for all planes" — so it has a role of
  // its own, `sill`, the hammered alloy in every column (the facia's `panel`
  // is the dark instrument plate, which read black along the window),
  // paintable per section like the rest.
  shoulder: 'sill',
  // THE DOOR INNER PANEL (G3xx): a padded trim board, its own role `doorPad`
  // so the pleated hide is the default in every column and any finish can
  // be set on it from the paint UI
  doorPanel: 'doorPad',
  // CABIN-INTERIOR (T1/T2): the liner's ceiling and its upper walls, their own sections once the rows split them
  // off (absent, every build keeps one liner): the headliner and the trim panel, the same in every column
  headliner: 'hdl', cabWall: 'wall',
  plywood: 'liner', cloth: 'liner', composite: 'liner', toele: 'liner',
  // AFT-BULKHEAD (3 Nov): the aft wall's light upper panel and its cloth (the cargo net, the Cub's sling) - linings
  // by name like the four above, the same finish whatever the aeroplane is built of
  bulkTrim: 'liner', baggage: 'liner',
};
// THE CABIN IS DARKER THAN THE DAY (G206.1, the audit's §1.1 item 4). The
// crew behind a pane were lit at the exterior's level — nothing in a
// forward renderer occludes the shed's rig inside the cabin — and that lack
// of contrast is half of what made a window read as a film rather than as
// a hole into a volume. What is INSIDE is a fact about the section: the
// liners, the frames and bulkheads, the dash, the fireproof sheet, the
// cabin fit (AERO_HARD.crew), the seats and the crew. The exterior skin's
// BACK FACE is inside too, which is what you see through a window on an
// aeroplane built without liners. `aeroIsInside` is the section rule; the
// factory takes `inside` and the shader scales every lit term by
// (1 - uCabin.x) on those fragments — sky, lamps and sun alike, because a
// roof and a skin stop all three.
const AERO_INSIDE_ROLES = new Set(['liner', 'struct', 'pad', 'panel', 'fire', 'sill', 'doorPad', 'hdl', 'wall']);
function aeroIsInside(section) {
  if (section === 'boomTube' || section === 'taperPanel') return false;
  return AERO_INSIDE_ROLES.has(AERO_ROLE[section]);
}
// the interior LINERS say what they are made of in their own name — that is
// the whole point of the construction dropdown reading "composite / steel
// tube / plywood / aluminium" — so they resolve by name, not by construction
const AERO_LINER = { plywood: 'ply', cloth: 'fabric', composite: 'composite',
                     toele: 'alclad',
                     bulkTrim: 'gelcoat', baggage: 'fabric' };   // AFT-BULKHEAD: a moulded panel, webbing / canvas
// THE BEAD IS A RUBBER SEAL (the user: "make the joints black by default,
// they're currently white, it's odd"). It was `trim` in all four rows, and
// painted trim's base is 0xd8dde4 — so every window and every door on every
// aeroplane was outlined in near-white, whatever it was built of. A window
// seal is an extruded rubber section; it is black on a fabric taildragger and
// black on a carbon canard, which is why this is the one role that does NOT
// vary with the construction. AERO_HARD said so already for the lamp bays
// ("the JOINT that fairs it to the skin is a rubber seal") — the cage's own
// rims are the same part and now wear the same finish. The builder can still
// paint them: `joint` is a section like any other and takes a tint.
// `fire` was the second row after `bead` that is the same in all four
// columns, and `panel` and `pad` — the dashboard's facia and its padded
// shell — are the third and fourth, all for the same kind of reason: they
// are not what the aeroplane is built of, they are what the part IS. Kept as
// roles rather than pinned by name so a builder's per-section override still
// lands on them the ordinary way.
const AERO_BY_CONS = {
  tubeFabric: { skin: 'fabric', rail: 'fabric', pillar: 'fabric',
                struct: 'steelTube', panel: 'panelMetal', pad: 'leatherDark',
                bead: 'bareAlu', seal: 'rubber', fire: 'fireFoil',
                edge: 'acrylicEdge', sill: 'sillAlu', doorPad: 'pleatLeather',
                hdl: 'headliner', wall: 'trimVinyl' },
  // WS-041 (EDITOR-WINS 5, the user 29 Nov: "Do exactly like the steel tubes and give Alu material"): the aluminium
  // tube is the steel tube's row - its fabric skin and its whole tube idiom (_cage_gen.js consG 4) - with bare alloy
  // for the tubes; it fell through to tubeFabric's steelTube before (no row of its own)
  aluTube:    { skin: 'fabric', rail: 'fabric', pillar: 'fabric',
                struct: 'bareAlu', panel: 'panelMetal', pad: 'leatherDark',
                bead: 'bareAlu', seal: 'rubber', fire: 'fireFoil',
                edge: 'acrylicEdge', sill: 'sillAlu', doorPad: 'pleatLeather',
                hdl: 'headliner', wall: 'trimVinyl' },
  wood:       { skin: 'ply', rail: 'ply', pillar: 'ply',
                struct: 'spruce', panel: 'panelMetal', pad: 'leatherDark',
                bead: 'bareAlu', seal: 'rubber', fire: 'fireFoil',
                edge: 'acrylicEdge', sill: 'sillAlu', doorPad: 'pleatLeather',
                hdl: 'headliner', wall: 'trimVinyl' },
  alloy:      { skin: 'alclad', rail: 'alclad', pillar: 'alclad',
                struct: 'bareAlu', panel: 'panelMetal', pad: 'leatherDark',
                bead: 'bareAlu', seal: 'rubber', fire: 'fireFoil',
                edge: 'acrylicEdge', sill: 'sillAlu', doorPad: 'pleatLeather',
                hdl: 'headliner', wall: 'trimVinyl' },
  carbon:     { skin: 'composite', rail: 'composite', pillar: 'composite',
                struct: 'composite', panel: 'panelMetal', pad: 'leatherDark',
                bead: 'bareAlu', seal: 'rubber', fire: 'fireFoil',
                edge: 'acrylicEdge', sill: 'sillAlu', doorPad: 'pleatLeather',
                hdl: 'headliner', wall: 'trimVinyl' },
  glass:      { skin: 'gelcoat', rail: 'gelcoat', pillar: 'gelcoat',
                struct: 'gelcoat', panel: 'panelMetal', pad: 'leatherDark',
                bead: 'bareAlu', seal: 'rubber', fire: 'fireFoil',
                edge: 'acrylicEdge', sill: 'sillAlu', doorPad: 'pleatLeather',
                hdl: 'headliner', wall: 'trimVinyl' },
  // (WEIGHT STUDY L4) the soft shell: a sewn ripstop skin (the fabric finish) over bare alloy poles
  softShell:  { skin: 'fabric', rail: 'fabric', pillar: 'fabric',
                struct: 'bareAlu', panel: 'panelMetal', pad: 'leatherDark',
                bead: 'bareAlu', seal: 'rubber', fire: 'fireFoil',
                edge: 'acrylicEdge', sill: 'sillAlu', doorPad: 'pleatLeather',
                hdl: 'headliner', wall: 'trimVinyl' },
  // THE FLYING SURFACES' OWN CONSTRUCTIONS (G213): fabric over wood, fabric
  // over steel tube — both wear doped fabric; what differs is the structure
  // showing through where a section is left open. Reached only from the
  // wing and tail layers (their cons tokens); a fuselage never says these.
  fabric:     { skin: 'fabric', rail: 'fabric', pillar: 'fabric',
                struct: 'spruce', panel: 'panelMetal', pad: 'leatherDark',
                bead: 'bareAlu', seal: 'rubber', fire: 'fireFoil',
                edge: 'acrylicEdge', sill: 'sillAlu', doorPad: 'pleatLeather',
                hdl: 'headliner', wall: 'trimVinyl' },
  steel:      { skin: 'fabric', rail: 'fabric', pillar: 'fabric',
                struct: 'steelTube', panel: 'panelMetal', pad: 'leatherDark',
                bead: 'bareAlu', seal: 'rubber', fire: 'fireFoil',
                edge: 'acrylicEdge', sill: 'sillAlu', doorPad: 'pleatLeather',
                hdl: 'headliner', wall: 'trimVinyl' },
};
const AERO_GLASS = new Set(['windshield', 'pilotWindow', 'pasengerWindow', 'drawnPane',
                            'skyWindows']);

// section name + construction -> finish key. ONE description of the mapping;
// the editor's per-section override is applied by the caller, not here.
// THE ONLY SURFACES STRUCTURE IS DRAWN ON. A rim bead, an interior liner, a
// frame, the trim and the glass are not skin: nothing is riveted through them
// and a frame pitch on them would be the decorative placement this whole
// grammar exists to avoid.
const AERO_SKIN_ROLES = new Set(['skin', 'rail', 'pillar']);
function aeroIsSkin(section) {
  return AERO_SKIN_ROLES.has(AERO_ROLE[section] || '') &&
         !AERO_LINER[section];
}

function aeroFinishFor(section, cons) {
  if (AERO_LINER[section]) return AERO_LINER[section];
  const role = AERO_ROLE[section] || 'skin';
  if (role === 'glass') return null;                 // glass is its own family
  const row = AERO_BY_CONS[cons] || AERO_BY_CONS.tubeFabric;
  return row[role] || row.skin;
}

// ---------------------------------------------------------------------------
// THE HARDWARE TABLE (G70) — every layer's own material names -> a finish
// ---------------------------------------------------------------------------
// G67 closed with "only the cage is AEROSKIN. The wing, fin, stab, gear,
// engine and cowl layers still take G38's uniform recipe, so a fabric
// fuselage sits beside a flat white wing"; G68.1 and G68.2 took the wing and
// the tail. This takes the rest, and it is the map that chantier said it
// would want: THE LAYERS ALREADY NAME THEIR MATERIALS, so nothing new has to
// be invented — `_gear_gen.js`'s MAT, `_eng_page.js`'s COL, `_cage_cowl.js`'s
// MATS and `_cage_crew.js`'s M are four vocabularies that were already
// describing what each piece is made of, in a Lambert colour.
//
// THE TABLE SAYS WHAT IT IS MADE OF; THE LAYER KEEPS SAYING WHAT COLOUR IT
// IS. That split is the same one the whole file is built on — "the albedo is
// the parameter, the look is the normal" — and it is what lets the engine
// bench's 30-colour legend go on being the parts list it was designed as
// while every one of those parts gains a real surface underneath.
//
// A NAME MAPPED TO null IS DELIBERATELY NOT DRESSED, and there are only three
// of them: the gear bench's ghost airframe and the two diagnostic markers.
// They are viewing aids, not parts of an aeroplane, and giving a red position
// marker a microsurface would be the same category error as riveting a
// windscreen.
const AERO_HARD = {
  // ---- the fittings (_cage_access.js, G83) --------------------------------
  // THREE NAMES AND NOT FIFTEEN, because a draw call is per material and a
  // fitting is a few hundred triangles: splitting further would cost more in
  // calls than it could ever buy in fidelity, and the snapshot merges by
  // material anyway. `paint` is anything painted with the aeroplane, so it
  // takes `trim` and ages with the airframe; `metal` is the bare turned and
  // plated hardware; `lens` is the beacon cover and nothing else — a coloured
  // dielectric with a specular. It takes `plastic` and NOT `glass`: glass is
  // its own factory here (aeroGlass) and is not a key in AERO_FINISH at all,
  // so naming it would hand aeroMaterial a finish that does not exist — and a
  // beacon lens really is a moulded polycarbonate, so the honest row is also
  // the working one.
  access: { paint: 'trim', metal: 'bareAlu', lens: 'plastic' },
  // G3470: the belly pod's hardware (tools/_pod_gen.js group 1 / 2): its stainless - the straps, the piano hinge, the pin
  // latches, the rivets, the vent - and its black rubber - the joint's seal, the traps' screws, the lock's keyway
  pod: { steel: 'bareAlu', rubber: 'rubber' },
  // ---- the control hardware (_cage_hinge.js) ------------------------------
  // Hinge straps, pins, horns, bellcranks and rod ends are STEEL — cadmium
  // plated, and the one place on a light aeroplane where nobody uses alloy,
  // because a hinge carries a fatigue load in bending. A fairing is painted.
  hinge: { metal: 'steelTube', fair: 'trim' },
  // ---- the undercarriage (_gear_gen.js MAT) -------------------------------
  gear: {
    // WS-241: the ROTOR is machined steel (the turned disc; a drum is cast in the wheel half, so it rides `hub`), the
    // caliper, torque plate and backing plate sand cast
    tyre: 'rubber', hub: 'castAlu', brake: 'steelTube', brakefix: 'castAlu',
    steel: 'steelTube',        // legs, blades, leaf springs
    alloy: 'bareAlu',          // machined fittings, the oleo cylinder
    chrome: 'chrome',          // the polished piston, and only that
    dark: 'rubber',            // boots, bungee, the rubber in compression
    bronze: 'bronze',          // bushes, the castor pivot
    fair: 'trim',              // a spat is painted, whatever it is made of
    // SKIS (13 Nov): the shell painted (gelcoat over the carbon), or the carbon weave itself; the UHMW skins, the
    // non-skid walk, the heel wheel's polyurethane
    skiWhite: 'trim', skiRed: 'trim', skiYellow: 'trim', skiBlack: 'trim', skiCarbon: 'composite',
    skiSole: 'plastic', skiPad: 'rubberGrip', skiHeel: 'plastic',
    body: null, mark: null,    // the bench's ghost airframe, and a marker
  },
  // ---- the powerplant (_eng_page.js COL) ----------------------------------
  // Sand casting is most of an engine: the case, its ridges, the sump, every
  // pad and boss, the heads and their fins. What is NOT cast is the short
  // list that matters — the pushrod tubes and the intake are drawn tube, the
  // exhaust has been to 700 C, the leads and pucks are rubber, and the
  // electric fiche (G25) brings anodising, moulded plastic and copper.
  eng: {
    emCase: 'castAlu', emRidge: 'castAlu', emSump: 'castAlu',
    emAcc: 'castAlu', emPad: 'castAlu',
    emBarrel: 'castAlu', emFin: 'castAlu', emHead: 'castAlu', emHeadFin: 'castAlu',
    emRocker: 'castAlu',
    emRod: 'steelTube', emIntake: 'steelTube', emExhaust: 'exhaust',
    emPlug: 'chrome', emCeramic: 'trim', emLead: 'rubber',
    emMag: 'castAlu', emMagCap: 'plastic',
    emGen: 'castAlu', emOil: 'trim', emCarb: 'castAlu', emAir: 'castAlu',
    emFilter: 'liner',         // pleated paper in a foam surround
    emSpider: 'bronze', emFlange: 'bareAlu',
    emMount: 'trim',           // a painted steel engine mount, a dielectric
    emPuck: 'rubber', emFirewall: 'bareAlu', emMark: 'plastic',
    emFuel: 'rubber', emThrottle: 'rubber',
    emEsc: 'bareAlu', emPhase: 'rubber', emBottle: 'plastic',
    emCopper: 'copper',
  },
  // ---- the cowl (_cage_cowl.js MATS) --------------------------------------
  // A COWL IS SHEET METAL ON EVERY AEROPLANE, including a fabric one: it is
  // the one panel that has to take heat, oil and a fastener every 100 mm, so
  // it is alclad over a fabric fuselage and nobody has ever covered one in
  // cloth. `host` is the stub fuselage the cowl bench sits on.
  cowl: {
    skin: 'alclad', host: 'trim', dark: 'rubber', steel: 'steelTube',
    prop: 'ply',
  },
  // ---- the aeroplane's own lights (_cage_light.js) ------------------------
  // A LAMP IS THREE THINGS and only two of them are hardware: the LODGE it
  // sits in is machined alloy, and the JOINT that fairs it to the skin is a
  // rubber seal. The LENS is neither — it is the emitter, it carries its own
  // material, and it must never take a finish that could dim it.
  light: { lodge: 'bareAlu', seal: 'rubber' },
  // ---- the instrument panel (_cage_panel.js MAT, the panel arc s3) -----
  // bezels and needles are painted alloy; the hub, the switch plates and
  // the knobs moulded; a toggle's bat, the lock barrel and the key are
  // bare metal; the FACE is the atlas material and takes no finish
  panel: { bezel: 'trim', bezelOld: 'trim', needle: 'trim', hub: 'plastic', symbol: 'trim',   // G371: bezelOld = old painted alloy (trim, dialled)
           ball: 'plastic', plate: 'plasticGrn', lever: 'chrome', knob: 'plasticGrn',
           rocker: 'plasticScr', key: 'chrome', barrel: 'chrome', bowl: 'plasticWorn',
           // the hardware kit's flat materials (the panel arc, session 4c)
           grip: 'plasticGrn', cap: 'plasticScr', amber: 'plastic', green: 'plastic',   // (SKIS: the selector's DOWN lens)
           // session 4d: the bats and the lock are plated, the screws steel
           screw: 'steelTube',
           face: null },
  // ---- the cabin (_cage_crew.js M) ----------------------------------------
  crew: {
    shellC: 'composite',
    cushion: 'leather', pipe: 'leather',
    belt: 'webbing',
    frame: 'steelTube', metal: 'bareAlu',
    knob: 'plastic', dark: 'plastic',
    ctrl: 'trim', console: 'plasticGrn', trim: 'trim',
    // THE PANEL (G94). A bezel is a painted alloy clamp ring and a needle is
    // painted too — both dielectrics; the dial FACE is a printed plastic disc,
    // and it is the one surface in the cabin that must stay matte, because a
    // glossy instrument face is unreadable in the one condition it exists for.
    bezel: 'trim', needle: 'trim', dial: 'plastic',
    board: 'ply',                 // floorboards: the same ply as a wood cabin
    // the controls' fittings (the panel arc, session 4e): a rubber grip and
    // boot, plated pins and collars, cast brackets, leather horns, a red button
    grip: 'rubberGrip', boot: 'rubberGrip', plated: 'chrome', cast: 'castAlu', hide: 'hide', ptt: 'plasticScr',
    seatAlu: 'bareAlu',           // G345: the seats' tube frame, drawn alloy
    ball: 'plasticScr', tread: 'rubberGrip', plateAl: 'panelMetal',
    brk: 'plasticScr',            // the sailplane's blue airbrake handle (LS4-alike): a moulded grip like the PTT, its blue from the layer
    tow: 'plasticScr',            // WS-496: the tow release's yellow knob, a moulded knob like the airbrake's, its yellow from the layer
  },
};
// the propeller's material is a CHOICE on the cowl bench (COWL_GEN.MATERIALS),
// not a name, so it maps by index — eight rows, six finishes. APPEND ONLY:
// the index is stored in presets and in every saved build (cw_material).
// The beech laminate wears spruce's sheet (glued honey-coloured strips —
// Wood091B is closer to a beech blank than the ply face is); maple and
// walnut are G125's scanned woods, and the reason the rows exist.
const AERO_PROP_FIN = ['ply', 'spruce', 'bareAlu', 'composite', 'composite',
                       'ply', 'maple', 'walnut'];

// HOW FAST EACH FINISH AGES, against the airframe's 1.0. One dial sets the
// condition of the aeroplane (aeroSetWear) and this is what stops that
// meaning "everything is equally dirty" — which is the single thing that
// makes a weathering pass read as a filter laid over the picture rather than
// as an aeroplane that has been flown. An exhaust is black by lunchtime, a
// tyre lives on the ground, and a spinner gets wiped every time somebody
// walks past it with a rag.
const AERO_WEAR_K = {
  fabric: 0.9,                    // G217: the user's own `wear x` on the wing
  exhaust: 2.2, rubber: 1.6, castAlu: 1.3, bronze: 1.2, copper: 1.2,
  steelTube: 1.1, webbing: 1.0, leather: 0.8, plastic: 0.7, chrome: 0.5,
};

// layer + the layer's own material name -> finish key, or null for "leave it
// alone". An UNKNOWN name is a fault, not a default: it means a layer grew a
// material nobody dressed, and answering it with a plausible finish is how
// that goes unnoticed for a year. The gate asserts every name resolves; at
// runtime the caller falls back to its own table and the part looks exactly
// as it did before, which is the harmless failure.
function aeroHardFinish(layer, name) {
  const row = AERO_HARD[layer];
  if (!row || !(name in row)) return undefined;
  return row[name];
}

// THE LAYERS' ONE-LINER, and the reason each layer keeps its own table.
// `null` back means "use what you already had", which happens in three
// honest cases: AEROSKIN is not loaded at all (the standalone gear, engine
// and cowl benches do not load it), the editor's material view is switched
// off, or this name is a viewing aid rather than a part. The layer therefore
// never has to know which of those it is in — it asks, and if the answer is
// nothing it draws what it drew before.
//
// THE COLOUR COMES FROM THE LAYER, sRGB, and is CONVERTED here (`tint`, not
// `tintLin`). Those palettes were picked by eye against an unconverted
// Lambert path, so they will read DARKER than they did — which is the colour
// trap running in the direction this file's header describes, and the
// darker picture is the correct one. Any row that turns out to want a
// different colour gets re-picked in its own layer's table, in daylight,
// rather than by cancelling the conversion here.
// ONE DESCRIPTION OF THE SWITCH. The editor's material view is the thing
// that decides whether the aeroplane wears its finishes or the diagnostic
// palette, and `_cage_ui.js` publishes it here rather than each layer
// reaching into the DOM for a select element it does not own. Absent (a
// bench page with no cage editor, or the game before the editor boots) means
// ON: aeroskin.js being loaded at all is the decision.
function aeroHardOn() {
  return !(typeof window !== 'undefined' && window.CAGE_AERO_ON) ||
         !!window.CAGE_AERO_ON();
}

function aeroHardMat(THREE, layer, name, tint, o) {
  if (!aeroHardOn()) return null;
  const fin = aeroHardFinish(layer, name);
  if (fin == null) return null;
  return aeroMaterial(THREE, {
    finish: fin, tint: tint,
    // NO SURFACE FIELD: none of this geometry carries a lattice, so it takes
    // the object-space triplanar branch — which is exactly what that branch
    // was built for (see TWO COORDINATE BRANCHES). fieldM is 1 because every
    // one of these layers already works in metres.
    surf: 0, fieldM: 1,
    side: (o && o.side != null) ? o.side : THREE.FrontSide,
    opacity: (o && o.opacity != null) ? o.opacity : 1,
    wearK: o && o.wearK,
    // G371: a hard material may dial its finish's own numbers (the panel's
    // old painted bezels: rougher, grainier, ageing faster)
    ...(o && o.roughK != null ? { roughK: o.roughK } : {}),
    ...(o && o.nrmK != null ? { nrmK: o.nrmK } : {}),
    // the cabin fit lives in the cabin (G206.1); a caller may say otherwise
    inside: (o && o.inside != null) ? o.inside : (layer === 'crew' ? 1 : 0),
    // hardware is not paintwork (G207): no marking lands on it
    decals: (o && o.decals != null) ? o.decals : 0,
  });
}
// WHICH SECTIONS TAKE A MARKING (G207): the cage's exterior skin by role,
// the flying surfaces by role, and the two painted layer parts by name.
const AERO_DEC_ROLES = new Set(['skin', 'rail', 'pillar']);
// G3470 (the user: "ensure this reacts to global livery and can get some decals cast onto it"): the belly pod takes
// markings like the spats - it was declined (a registration painted across a cargo pod); the user wants the pod's own
const AERO_DEC_LAYER = new Set(['cowlSkin', 'spat', 'pod']);
function aeroDecOk(section) {
  const row = AERO_SEC[section];
  // G267.1: a row may decline the marking — the twin booms lie outside the
  // fuselage's own projection box (aft of it, a metre outboard), so the
  // fuselage-class pattern painted them in whatever band its edge fell
  // in: the user set the master colour and the booms stayed the trim's.
  // They wear the base paint, plain.
  if (row && row.noDec) return 0;
  // LOOKS-ROUND2 (the user, 4 Nov, of a registration across the float: "Either remove or place elegantly"): a float keeps
  // its paint layers and declines the letters - the fuselage's marking only ever landed on it by the field's accident
  if (row && row.noLetters) return 0.5;
  if (row) return (row.role === 'skin' || AERO_DEC_LAYER.has(section)) ? 1 : 0;
  return AERO_DEC_ROLES.has(AERO_ROLE[section]) ? 1 : 0;
}

// ---------------------------------------------------------------------------
// THE LAYER SECTIONS — the per-part livery, and the chain it hangs from
// ---------------------------------------------------------------------------
// AERO_HARD above dresses hardware nobody paints. This table is the other
// half of the same split: the layer surfaces the builder DOES paint — a wing,
// a fin, a rudder — each declared once, with the section it FOLLOWS. The
// editor's five override maps (finish, tint, three dials) are keyed on these
// names exactly as they are on the cage's own sections, so `spec.finish`
// carries them with no new machinery: a section that says nothing walks up
// its parent chain, and a chain that says nothing falls back to the
// construction, which is precisely what `aeroFinishFor('body', cons)` — the
// literal every layer used to hardcode — meant all along.
//
// `parent: 'body'` is the one CAGE anchor a painted chain terminates at (a
// cage section is never a row HERE — its own overrides are simply the last
// stop on the walk). `role` feeds AERO_BY_CONS when the walk bottoms out;
// `fin` pins a bottom-out finish for parts whose material is not the
// airframe's (declared in later rows, e.g. hardware that joins the livery).
// `label` is what the editor's `auto (follows …)` read-out calls the parent.
//
// THESE NAMES ARE NOT CAGE MESH SECTIONS: they live on LAYER meshes, so the
// gear/tail placement filters (CAGE_MATS and its declared copies) must NOT
// learn them — that set is a cage-face filter, and a layer name in it would
// be a lie the tailwheel acts on.
const AERO_SEC = {
  wingSkin: { parent: 'body',     role: 'skin', label: 'the wing',
              layer: 'wing' },
  wingTip:  { parent: 'wingSkin', role: 'skin', label: 'the wing tips',
              layer: 'wing' },
  wingAil:  { parent: 'wingSkin', role: 'skin', label: 'the ailerons',
              layer: 'wing' },
  wingFlap: { parent: 'wingSkin', role: 'skin', label: 'the flaps',
              layer: 'wing' },
  // G2829: the STOL devices (the slat, the cuff, the VGs, the fences, the endplates) - their own paint, the wing's
  // until repainted (the user: "highlight through a different color the STOL elements")
  wingStol: { parent: 'wingSkin', role: 'skin', label: 'the STOL devices',
              layer: 'wing' },
  finSkin:  { parent: 'body',     role: 'skin', label: 'the fin',
              layer: 'fin' },
  finRud:   { parent: 'finSkin',  role: 'skin', label: 'the rudder',
              layer: 'fin' },
  // G271: the ventral fins under twin booms, their own paint (the user:
  // "ensure they have their own finish section, with their own material
  // and colour"); they follow the fin's until repainted
  finVentral: { parent: 'finSkin', role: 'skin', label: 'the ventral fins',
                layer: 'fin' },
  stabSkin: { parent: 'body',     role: 'skin', label: 'the stabiliser',
              layer: 'stab' },
  stabElev: { parent: 'stabSkin', role: 'skin', label: 'the elevators',
              layer: 'stab' },
  // G267: the twin booms wear the body's paint (they asked for `body`, a
  // cage section this table never had, and fell back to bare white)
  boomSkin: { parent: 'body',     role: 'skin', label: 'the twin booms',
              layer: 'boom', noDec: true },
  // CAR-3 (the user, 13 Nov: "just give it exactly the same material as the fuselage, then it can be reached by the
  // livery, it can be reached by the weathering system"): the mud guards and the step are the BODY'S skin - its paint,
  // its finish, its wear, its markings - until repainted
  fenderSkin: { parent: 'body',   role: 'skin', label: 'the mud guards and step',
              layer: 'gear' },
  // the wing radiators (27 Oct, the Spitfire's): the wing's paint until repainted
  radSkin:  { parent: 'wingSkin', role: 'skin', label: 'the wing radiators',
              layer: 'rad', noDec: true },
  // ---- the hardware the builder paints (phase C) --------------------------
  // A PINNED `fin` says what the part IS unless the builder repaints THAT
  // part: the fin channel stops at the section's own name (see the resolver),
  // while tint and the dials still walk — a spat stays painted trim when the
  // fuselage goes plywood, but it borrows the fuselage's colour. Rows with
  // `parent: null` follow nobody; the spinner follows the PROPELLER, whose
  // own bottom-out finish the engine layer passes per blade material
  // (cw_material stays the structure-tab choice, exactly as the prop always
  // worked — the section adds the override on top).
  // `wears: 'parent'` (G207): a PAINTED part with no colour of its own takes
  // the colour its parent actually WEARS — the parent's override if it has
  // one (that always walked), else the parent's own finish base — instead of
  // its pinned finish's base. The user: "the maintenance access on the side
  // should be colored like the fuselage"; a strut, a spat and a cowl are
  // painted with the fuselage on a light aeroplane, the fittings with it.
  // G238: THE CONTROL HARDWARE. A hinge, a horn, a pushrod and a cable are
  // STEEL out of the box, and steel is the construction's bottom-out
  // whatever the aeroplane is built from (the same reasoning that keeps a
  // gear leg from turning into plywood on a wooden aeroplane).
  // 2026-09-13, the user: "while the hinges are right to initialize with
  // this material, they should eventually become affected by the global
  // material selection" — so the row follows the FUSELAGE and the pin is
  // SOFT (`finFollows`): untouched, a hinge is cadmium-plated steel in its
  // own grey; the moment the builder picks a finish, a base colour, a
  // metallic or a roughness for the fuselage, the hardware takes it — the
  // per-part well still overrides, and the per-part reset drops it back to
  // steel. No `wears: 'parent'`: an untouched aeroplane's hinges must not
  // come out in the fuselage's paint (a gear leg is painted with it; a
  // hinge is bolted on bare).
  // The FAIRING is the other case entirely and is why it is a second row: a
  // gap seal is a painted strip on a painted surface, so it follows the
  // aeroplane and wears what its parent wears (G207).
  ctlHinge: { parent: 'body', fin: 'steelTube', label: 'the hinges & horns',
              layer: 'hinge', finFollows: true },
  ctlFair:  { parent: 'body', fin: 'trim',      label: 'the hinge fairings',
              layer: 'hinge', wears: 'parent' },
  // G307: the bolted saddles a tail meets on a bare tube boom (the fin's
  // root plates and collars, the stab's carry-through, the tailwheel's)
  rodSaddle: { parent: null, fin: 'steelTube', label: 'the boom saddles',
               layer: 'fin' },
  strut:    { parent: 'body', fin: 'trim',      label: 'the lift struts',
              layer: 'wing', wears: 'parent' },
  // G274: the carry-through drawn in a cut or removed centre section — a
  // spar, painted with the struts until repainted
  // T2.3 (48, the user: "proper tube/square section, raw metal"): a bare
  // alloy member, no longer painted with the struts; the finish tab repaints
  wingLongeron: { parent: 'strut', fin: 'alclad', label: 'the carry-through',
              layer: 'wing', wears: 'parent' },
  // G185: the truss follows the lift struts (paint, the fuselage's colour)
  cabane:   { parent: 'strut', fin: 'trim',     label: 'the cabane struts',
              layer: 'brace', wears: 'parent' },
  interplane: { parent: 'strut', fin: 'trim',   label: 'the interplane struts',
              layer: 'brace', wears: 'parent' },
  braceWire: { parent: null,   fin: 'steelTube', label: 'the bracing wires',
              layer: 'brace' },
  // the second plane follows the first by default; painting it re-paints
  // its own tips, ailerons and flaps and nothing of the first
  wingSkin2: { parent: 'wingSkin',  role: 'skin', label: 'the second wing',
              layer: 'wing2' },
  wingTip2:  { parent: 'wingSkin2', role: 'skin', label: 'the second wing tips',
              layer: 'wing2' },
  wingAil2:  { parent: 'wingSkin2', role: 'skin', label: 'the second ailerons',
              layer: 'wing2' },
  wingFlap2: { parent: 'wingSkin2', role: 'skin', label: 'the second flaps',
              layer: 'wing2' },
  spat:     { parent: 'body', fin: 'trim',      label: 'the wheel fairings',
              layer: 'gear', wears: 'parent' },
  // THE LEGS ARE PAINTED WITH THE AEROPLANE (2026-09-10, the user: "the base
  // colour misses ... elements of suspension such as the blades"). They stood
  // at `parent: null` on the same ruling as the crankcase — an engine's grey
  // is not the airframe's paint — and for a gear leg that ruling is simply
  // wrong: a bending blade, a leaf spring and a bungee V are SHEET AND TUBE
  // BOLTED TO THE FUSELAGE, and every light aeroplane in the reference folder
  // wears them in the fuselage's colour. The pin keeps the MATERIAL steel (a
  // leg is a leg whatever the fuselage is made of, exactly as a spat is
  // painted trim) and `wears: 'parent'` gives it the colour the fuselage
  // actually wears — so the base-colour pick reaches the mains, the nose leg
  // and the tailwheel's castor and spring at last, and a builder who wants
  // bare steel back still has the row.
  // THE BELLY POD (G2677, BELLY-POD-2): a moulded glassfibre pod, painted with the aeroplane - the spats' rule (trim
  // material, the body's colour); G3470: it takes markings (the user asked for decals on it - AERO_DEC_LAYER)
  pod:      { parent: 'body', fin: 'trim',      label: 'the belly pod',
              layer: 'pod', wears: 'parent' },
  gearLeg:  { parent: 'body', fin: 'steelTube', label: 'the gear legs',
              layer: 'gear', wears: 'parent' },
  // THE FLOATS (H2, G389): a pontoon is skinned like a fuselage and painted
  // with it — the body's own finish and colour unless the builder says so
  float:    { parent: 'body', role: 'skin', label: 'the floats',
              layer: 'gear', wears: 'parent', noLetters: true },
  // G451: the non-skid coating on a Wipline's flat deck — a grip rubber
  // over the paint, its own colour (the catalogue's decks are dark grey
  // or black); the painted margin at the gunwale is the float's
  floatDeck: { parent: 'float', fin: 'rubberGrip', label: 'the float decks (non-skid)',
              layer: 'gear', noDec: true, tintOwn: true },
  // FLOATS-CLASSIC (2026-11-03): an EDO-style float is BARE, AGED ALLOY whatever the aeroplane wears (the user's red
  // and white Cub sits on grey floats) - its own pinned finish and its own colour, paintable on its own row; and the
  // deck board laid across the spreader bars, spruce
  floatBare: { parent: 'float', fin: 'agedAlu', label: 'the floats (EDO bare alloy)',
              layer: 'gear', tintOwn: true, metalOwn: true, noLetters: true },
  floatBoard: { parent: 'float', fin: 'spruce', label: 'the float deck board',
              layer: 'gear', noDec: true, tintOwn: true, metalOwn: true },
  prop:     { parent: null,                     label: 'the propeller',
              layer: 'eng' },
  spinner:  { parent: 'prop',                   label: 'the spinner',
              layer: 'eng' },
  cowlSkin: { parent: 'body', fin: 'alclad',    label: 'the cowling',
              layer: 'cowl', wears: 'parent' },
  // ---- THE ENGINE (G113.4, the user: "get the material and color picker
  // from the engine, block and covers should be pickable... so we have
  // something for the engine") -------------------------------------------
  // THREE ROWS, NOT ONE, because that is how an engine is actually finished:
  // a crankcase in one colour, cylinders in another, and rocker covers as the
  // accent. The chain runs case -> jugs -> covers, so painting the block
  // reaches all three and each can be overridden in turn — the same
  // follows-its-parent idiom the spinner takes from the propeller.
  //
  // `parent: null` on the block: an engine's grey is not the airframe's
  // paint, and a green fuselage must not repaint the crankcase. Same ruling
  // as the gear legs and the crew.
  //
  // THE CYLINDERS ARE HERE THOUGH THE USER NAMED ONLY BLOCK AND COVERS: they
  // are the largest thing you see of an engine, and leaving them unpaintable
  // between two paintable neighbours would read as an oversight rather than
  // as a decision.
  engBlock: { parent: null,       fin: 'castAlu', label: 'the crankcase',
              layer: 'eng' },
  engJug:   { parent: 'engBlock', fin: 'castAlu', label: 'the cylinders',
              layer: 'eng' },
  engCover: { parent: 'engJug',   fin: 'castAlu', label: 'the rocker covers',
              layer: 'eng' },
  // THE HEADS ON THEIR OWN (the user, 21 Dec 22:11: the heads "are the most recognizable parts of the engine ... the
  // ability to color individually from the finish section"): the head castings and their fins apart from the barrels -
  // silver heads on dark barrels is how most flat engines leave the factory. Under the cylinders, so a save that never
  // set it paints its heads exactly as before (the cylinders' colour when set, each part's own when not).
  engHead:  { parent: 'engJug',   fin: 'castAlu', label: 'the cylinder heads',
              layer: 'eng' },
  // G156, the user: "Color selection engine braces". The MOUNT is the fourth
  // engine group and it is not a fourth castings group: AERO_HARD already
  // calls it `trim` — "a painted steel engine mount, a dielectric" — so it
  // bottoms out on paint, not on cast alloy, and it follows the BODY rather
  // than the crankcase. A mount is painted to match the aeroplane it is bolted
  // to, which is also why `accPaint` (the fittings) is written exactly this
  // way. The rubber pucks it holds are NOT included: a puck is rubber for what
  // it does, which is G104's own rule and the same reason a tyre is not
  // paintable.
  engMount: { parent: 'body',     fin: 'trim',    label: 'the engine mount',
              layer: 'eng' },
  // PETREL-LS (the user, 10 Nov: "the pylon... change the color of it, please. It is so dark, I cannot see it"): the
  // FAIRED pylons (the engine's blade, the cabane pylon) their own section - unset it follows the engine mount, as they
  // were dressed before
  pylon:    { parent: 'engMount', fin: 'trim',    label: 'the pylon fairing',
              layer: 'eng' },
  accPaint: { parent: 'body', fin: 'trim',      label: 'the fittings',
              layer: 'access', wears: 'parent' },
  // ---- the cabin and its crew (phase D) -----------------------------------
  // The seats follow NOBODY on purpose: a green fuselage does not force
  // green leather. The occupants wear their characters' own clothes (G3700),
  // so the crew has no livery section of its own.
  seatTrim: { parent: null,     fin: 'hide',      label: 'the seats\' base',    // G332: the user's scan
              layer: 'crew' },
  // SEATS (2026-11-02, the user: "a couple of configurable colors ... base, accent and seam"): a seat preset names its
  // own finish and tint as each section's bottom-out (tools/_seat_gen.js mat: `fin` / `tint0`), so with nothing picked
  // every seat wears its calibrated look; a pick here wins on every seat of the aeroplane
  seatAccent: { parent: null,   fin: 'liner',     label: 'the seats\' accent', layer: 'crew' },
  seatSeam:   { parent: null,   fin: 'leather',   label: 'the seams',          layer: 'crew' },
  seatFrame:  { parent: null,   fin: 'trim',      label: 'the seat frames',    layer: 'crew' },
  // G2795 (the user's garage review, 18 Oct: "the floor's material
  // editable"): the cabin floor's boards, plywood until picked
  cabFloor: { parent: null,     fin: 'ply',       label: 'the cabin floor',
              layer: 'crew' },
};

// the walk itself: section -> parent -> ... -> a cage anchor (which has no
// row and therefore ends it). Bounded, because a declared table can still
// hold a cycle and the gate that says it doesn't runs at commit time, not
// in the player's browser.
function aeroSecChain(sec) {
  const chain = [];
  for (let s = sec; s != null && chain.length < 9; ) {
    chain.push(s);
    const row = AERO_SEC[s];
    if (!row) break;
    s = row.parent;
  }
  return chain;
}

// THE RESOLVER, and it is pure on purpose: everything it reads walks in
// through its arguments, so the node gate exercises the same code the
// browser runs. `over` is the editor's five maps ({fin,tint,tile,rough,nrm},
// each keyed by section); `ctx` is what the LAYER knows — `cons` the part's
// construction token, `fin` an optional layer-decided bottom-out finish
// (the propeller's material choice). Each of the five channels walks the
// chain INDEPENDENTLY: a set value stops that channel and no other, so a
// white-tinted aileron still follows the wing's finish and dials. `src`
// names the section whose override supplied the finish (null when the
// construction did), which is all the `auto (follows …)` label needs.
function aeroSecResolve(sec, over, ctx) {
  const row = AERO_SEC[sec] || {};
  const chain = aeroSecChain(sec);
  const walk = (map, ch) => {
    if (map) for (const s of ch)
      if (map[s] != null && map[s] !== '') return { v: map[s], src: s };
    return { v: null, src: null };
  };
  // A PINNED fin walks its OWN name only: the pin says what the part IS —
  // a spat is painted trim whatever the fuselage is built from — so an
  // ancestor's FINISH never reaches it. Its COLOUR still does: tint and
  // the dials keep the full chain. A SOFT pin (`finFollows`, the control
  // hardware) is a bottom-out and not a pin: the finish channel walks the
  // whole chain, so the fuselage's own pick reaches it, and the `fin`
  // stands in only where nobody up the chain chose.
  const f = walk(over && over.fin, (row.fin && !row.finFollows) ? [sec] : chain);
  const byCons = AERO_BY_CONS[ctx && ctx.cons] || AERO_BY_CONS.tubeFabric;
  const fin = f.v != null ? f.v
    : (ctx && ctx.fin) || row.fin || byCons[row.role || 'skin'] || byCons.skin;
  // G451: a row may keep its OWN colour as well (`tintOwn`): a float's
  // non-skid deck is a coating whose colour is not the hull's paint, so a
  // tint set on the floats must not reach it — only its own row's does
  let tint = walk(over && over.tint, row.tintOwn ? [sec] : chain).v;
  // WEARS THE PARENT'S COLOUR (G207): no override anywhere up the chain, and
  // the row says it is painted with its parent — so the colour is the base
  // of the finish the PARENT resolves to (its own override having been the
  // walk's answer already). Bounded by the chain, like the walk.
  // G1912: what the parent WEARS is its own resolved colour when it has one —
  // a parent that wears ITS parent (the lift strut under the body) resolves a
  // tint of its own, and its finish's base was the wrong answer for the
  // cabane and interplane struts under it: trim's grey on a bare-alclad Cessna
  // whose lift struts wear the body's alclad.
  if (tint == null && row.wears === 'parent' && row.parent) {
    const pr = aeroSecResolve(row.parent, over, ctx);
    const pf = AERO_FINISH[pr.fin];
    if (pr.tint != null) tint = pr.tint;
    else if (pf) tint = pf.base;
  }
  return { fin, src: f.src,
           tint,
           tileK: walk(over && over.tile, chain).v,
           roughK: walk(over && over.rough, chain).v,
           nrmK: walk(over && over.nrm, chain).v,
           wearM: walk(over && over.wear, chain).v,
           // G206: the sheen and the field, same rule
           ccK: walk(over && over.cc, chain).v,
           fieldK: walk(over && over.field, chain).v,
           // G217: and the field's WAVELENGTH — the cowl's own, mostly
           fieldLK: walk(over && over.fieldL, chain).v,
           // G215: the metal flake in the paint - FLOATS-CLASSIC: a row that is not paint (`metalOwn`: an EDO's bare
           // alloy, its deck board) takes no flake from the paint up its chain, only its own row's (the user, 4 Nov:
           // "the cessna and dc3 show clear banding" - the Cessna's float paint was metallic, and the flake's read of
           // the detail sheet at a twelfth of its tile drew the aged alloy's two sheets as 0.2 m stripes)
           metalK: walk(over && over.metal, row.metalOwn ? [sec] : chain).v };
}

// THE STOCK CUB'S STRUT PIN (G1911 STRUT-LIVERY, the user, 5 Oct: "the struts
// seem not to be colored like the rest of the airplane anymore. The cub has
// grey struts, and also the baked planes outside"). The construction was never
// the cause: `strut` above has followed the body since phase C (painted trim,
// `wears: 'parent'`), and the resolver answered castAlu #ffffff for the Cub's
// struts at every master commit since the row existed (the G1910 bisect). The
// grey was DATA: d244cabf (G158-G160, 3 Sep) pasted My_finished_Cub.json into
// the stock 'piper cub' build with `finish.sections.strut = { fin: 'castAlu',
// tint: 0xffffff }` — bare cast alloy, metalness 0.75, under a white tint —
// G445.4 carried it into the Jodel's (tint = its body cream), and every Cub
// built from the stock since inherited it (builds/cub_2026-09-20*.json). A pin
// on its own name stops the finish walk there, so the lift struts, and the
// cabane and interplane struts that wear the strut's colour, stayed bare
// metal whatever the fuselage wore.
// The presets no longer carry it; THIS drops it from a saved build on load —
// only that exact pin (castAlu with nothing but a white or the body's own tint
// beside it), so a strut the builder repaints from the panel (a finish alone,
// or with a colour of their own) is theirs and is kept. Pure: a copy back,
// the spec untouched. `finishFromSpec` is its one caller, which is the door
// every load takes, live and into the flown bake and the parked cook (both
// capture the editor's own meshes).
function aeroFinishLegacy(sections) {
  if (!sections || typeof sections !== 'object') return { sections, dropped: [] };
  const r = sections.strut;
  const bodyT = sections.body && typeof sections.body.tint === 'number' ? sections.body.tint : null;
  const pin = r && typeof r === 'object' && r.fin === 'castAlu' && typeof r.tint === 'number' &&
              ((r.tint >>> 0) === 0xffffff || (bodyT != null && (r.tint >>> 0) === (bodyT >>> 0))) &&
              Object.keys(r).every(k => k === 'fin' || k === 'tint' || r[k] == null);
  if (!pin) return { sections, dropped: [] };
  const out = Object.assign({}, sections);
  delete out.strut;
  return { sections: out, dropped: ['strut'] };
}

// THE BASE PICK'S REACH (G214 / G468, hoisted pure here at G1320 so a node
// gate runs the code the bench runs). `map` is one of the editor's override
// maps (tint, metal, rough), keyed by section; `prev` the base the pick
// REPLACES (what the body wore), `next` the new one (null = clear), `neutral`
// the value that means "no override", `eq` the channel's equality, `names`
// the build's cage sections. Equal = it was following, and follows on;
// different = the builder's own, kept.
//   - every exterior cage section (skin, rail, pillar) and `body`: write;
//   - a parent-wearing / soft-pinned layer part: clear when it held `prev`;
//   - G1320 (the user: "changing the global colour leaves the Cub's rudder
//     in its old colour"): every OTHER layer section (the rudder, the wing,
//     its tips, the stab...) that holds `prev` was wearing the base too —
//     the stock Cub's rudder, the Jodel's wing and rudder carry the body's
//     yellow as an explicit tint the pick used to skip. One whose chain up
//     to `body` follows the base all the way is CLEARED (it follows the body
//     from here); one under a parent of its own colour (the Cessna's tips
//     under its own-coloured wing) is WRITTEN `next`. Read off the map as it
//     stood before the pick, so a parent cleared here does not change the
//     verdict on its child.
// G2750 (the user, 11 Oct: "the canopy sill band should also be affected by the global paint" and then "I don't think
// a band changed by hand should keep its color. Changing the global paint again should just plain repaint the
// aircraft"): THE GLOBAL PAINT REPAINTS what it covers - every exterior cage section (the skin, the rail bands, the
// frame bands: the stock Cub's black waist stripe, inherited by every build made from it, was the dark band round a
// bubble that no pick reached) and every part that wears the body (the cowl, the struts, the fairings, the
// fittings), set by hand or not. G468's "a hand colour survives the base" is withdrawn for these by that ruling; the
// wells still override a section AFTER a pick. ...AND THE WINGS AND THE TAIL (the user: "include wings and tail too" -
// one global paint is the whole aircraft): every layer part of the airframe's livery family (its chain reaches the
// body: the wings and their surfaces, the fin, the stab, the booms, the floats, the gear) drops its own colour and
// follows the body; a row that walks its own name only (tintOwn, the float's deck) takes the pick itself. What is not
// the airframe's paint (the propeller, the spinner, the engine, the seats, the crew) keeps G1320's rule: it follows
// only if it was following. Decals and the registration are not paint and are not touched.
// G3541 (AIRCRAFT-LOOKS, the user's playtest 24 Oct, Rufus: "global paint misses the rod boom and the tube structure"):
// ...AND WHAT IS OUTSIDE ON A BARE FRAME. The rod boom (boomTube) is never inside anything (aeroIsInside), so the pick
// repaints it; the welded truss (tube) is the aeroplane's outside only when the fuselage is OPEN (`opts.open`: the
// cage's skinOn 0, the spec's fuselage.covering 'open') - under a covering it is the cabin's frame and keeps its own.
function aeroBaseReach(map, prev, next, neutral, eq, names, opts) {
  const same = (a, b) => a == null ? b == null : (b != null && eq(a, b));
  const put = k => {
    if (next == null || (neutral != null && eq(next, neutral))) delete map[k]; else map[k] = next; };
  const reachesBody = k => {
    for (let s = AERO_SEC[k] && AERO_SEC[k].parent, n = 0; s != null && n < 9; n++) {
      if (s === 'body') return true;
      if (!AERO_SEC[s]) return false;
      s = AERO_SEC[s].parent;
    }
    return false;
  };
  // the airframe's livery family: repainted whatever it wore (G2750)
  for (const k in AERO_SEC) {
    const row = AERO_SEC[k];
    if (row.wears === 'parent' || row.finFollows || !reachesBody(k)) continue;
    if (row.tintOwn) put(k); else delete map[k];
  }
  // the layer verdicts for the rest, on the map as it stands
  const layer = [];
  for (const k in AERO_SEC) {
    const row = AERO_SEC[k];
    if (row.wears === 'parent' || row.finFollows || row.tintOwn || reachesBody(k)) continue;
    if (map[k] == null || !same(map[k], prev)) continue;
    let s = row.parent, toBody = false;
    for (let n = 0; s != null && n < 9; n++) {
      if (s === 'body') { toBody = true; break; }
      if (!AERO_SEC[s] || (map[s] != null && !same(map[s], prev))) break;
      s = AERO_SEC[s].parent;
    }
    layer.push([k, toBody]);
  }
  for (const nm of names || [])
    if (['skin', 'rail', 'pillar'].includes(AERO_ROLE[nm]) || nm === 'boomTube' || (nm === 'tube' && opts && opts.open)) put(nm);
  put('body');
  // the parent-wearing parts follow by having NO override: clear theirs - a hand colour too (G2750: the global paint
  // plainly repaints what it covers)
  for (const k in AERO_SEC)
    if ((AERO_SEC[k].wears === 'parent' || AERO_SEC[k].finFollows) && map[k] != null)
      delete map[k];
  for (const [k, toBody] of layer) {
    const v = next != null ? next : neutral;
    if (toBody || v == null) delete map[k]; else map[k] = v;
  }
  return map;
}
// G3549 (the user, 27 Oct: "the global livery does not reach the second wing"): A PLANE'S CLONE FOLLOWS ITS SOURCE.
// The second wing wears its own copy of the pooled section material (aeroPlane 2: the join buckets it apart, the game
// binds it apart - _cage_wing.js wingMat). The garage's repaint (_cage_ui.js) swaps the materials the section requests
// handed out, and the copy was never one of them: the reach was right, the second wing kept the old paint until the
// next full build. Each copy remembers its source here; a repaint hands the copy of the source's replacement to every
// mesh wearing the old copy (or the game's understudy of it), as the cowl's twins do (G1301).
// G3870 (the user, 29 Oct: "the extra wing in a biplane is not getting the same detailed normal map ... nor could
// receive the livery"): the copy was m.clone(), and three's Material.copy carries NEITHER the hook nor AEROSKIN's
// defines - Standard's copy() puts {STANDARD} back over {AEROSKIN_SURF}, and onBeforeCompile is never copied. So the
// second wing drew as a bare MeshStandardMaterial: no ribs or spars in the normal, no livery field, no weathering, no
// global dials. Copied here the way app.js's twins are (G680): userData kept out of copy()'s JSON clone (textures),
// the defines, the hook unwrapped from ATMO's accessor, the cache key - so the copy also shares the first wing's
// program (no extra link).
// aeroDupe: THE copy of a hooked material, exported so no layer reaches for clone() again (the same recipe lives
// hand-rolled in app.js compileXrayVariants, parked.js dupe, flown_bake.js copyMat and shader_warm.js twin).
const aeroOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
function aeroDupe(m) {
  const t = new m.constructor();
  { const ud = m.userData; m.userData = {}; try { t.copy(m); } finally { m.userData = ud; } }
  if (m.defines) t.defines = Object.assign({}, m.defines);
  const hook = aeroOwn(m, '_atmoHook') ? m._atmoHook : aeroOwn(m, 'onBeforeCompile') ? m.onBeforeCompile : undefined;
  if (hook !== undefined) t.onBeforeCompile = hook;
  if (aeroOwn(m, 'customProgramCacheKey')) t.customProgramCacheKey = m.customProgramCacheKey;
  t.userData = Object.assign({}, m.userData);
  return t;
}
const AERO_PLANE_SRC = new WeakMap();
function aeroPlaneClone(m, plane) {
  const m2 = aeroDupe(m);
  m2.userData.aeroPlane = plane;
  AERO_PLANE_SRC.set(m2, m);
  return m2;
}
function aeroPlaneRepaint(swap, scene) {
  const made = new Map();
  let n = 0;
  scene.traverse(o => {
    if (!o.isMesh || !o.material || Array.isArray(o.material)) return;
    const m = o.material, om = (m.userData && m.userData.cageUniOf) || m;
    const src = AERO_PLANE_SRC.get(om), nu = src && swap.get(src);
    if (!nu) return;
    if (!made.has(om)) made.set(om, aeroPlaneClone(nu, om.userData.aeroPlane));
    o.material = made.get(om); n++;
  });
  return n;
}

// ---------------------------------------------------------------------------
// THE COLOUR TRAP, stated in both directions (63_gen_skin.js:2957 has the
// measured pixel values). r128 feeds a material's flat `color` to the shader
// as LINEAR, while a texture declared sRGBEncoding IS converted. Every colour
// that arrives here came from a picker or a hex chosen by eye — i.e. sRGB —
// so it converts, ALWAYS, here, once.
//
// The other direction matters just as much, and it is worth being exact
// because it is easy to state backwards. A hex fed in unconverted is treated
// as LINEAR, so 0x8b95a2 goes to the shader as 0.545 instead of 0.256 and
// renders about twice as bright as the swatch looks. Converting therefore
// DARKENS the picture relative to the legacy path — it does not lighten it —
// and what it actually does is make the aeroplane the colour you chose.
//
// MEASURED, in the room, on the fuselage flank: the G38 understudy at
// SEC.body reads (138,110,115) and AEROSKIN at the same hex reads (94,68,79),
// a linear ratio of 0.43 against the 0.47-0.57 the conversion alone predicts.
// So the shading is right and the whole difference is this.
//
// The consequence for the palette: `_cage_ui.js`'s SEC hexes were picked
// against the unconverted path AND they are a DIAGNOSTIC palette (magenta
// waistband, green pillars) rather than a livery. New pickers convert;
// legacy hexes stay bit-exact until deliberately re-picked.
//
// THE r186 CORRECTION (12 Nov, FIT-PROCEDURE; the user on the PC-6: "the colour applied to the fin is not exactly the
// colour applied to the fuselage"). Everything above is r128's story. Under r186 and the MANAGED ruling
// (tools/vendor_three.js), `new THREE.Color(hex)` ALREADY decodes the hex as sRGB, so converting again decoded every
// tint TWICE - darker and redder than picked - while the decal atlas (decoded once since W0.5a) showed the picked
// colour: the same 0xf5862a measured (242,71,23) as a tint against (237,155,56) as a decal on one panel. Convert here
// only when colour management is OFF (the GRAPHICS menu's "as authored", flydiy.cm = '0'): once, in either mode.
function aeroLinear(THREE, hex) {
  const c = new THREE.Color(hex);
  return THREE.ColorManagement && THREE.ColorManagement.enabled ? c : c.convertSRGBToLinear();
}

// ---------------------------------------------------------------------------
// THE PACKING — one RGBA sheet, three maps
// ---------------------------------------------------------------------------
//   R,G   tangent-space normal xy (z reconstructed)
//   B     roughness multiplier
//   A     metalness multiplier
// This is props.js's ONE MATERIAL logic pushed one step further: there, one
// image serves aoMap/roughnessMap/metalnessMap; here the normal joins it, so
// the whole finish is a SINGLE fetch — which matters most on the triplanar
// branch, where separate maps would be nine fetches instead of three.
//
// THE SAMPLER BUDGET, and it is why this packing is not an optimisation but a
// requirement. The hangar's rig is 1 casting directional (2048) + 6 casting
// spots (1024, G60) = 7 shadow samplers, + 1 envMap. That leaves the material
// two of a realistic sixteen. One goes here.
//
// v1 BAKES THESE PROCEDURALLY on a canvas, at 512 (power-of-two: WebGL1
// enforces POT for RepeatWrapping with mipmaps, so it will work on this
// machine and fail on someone else's otherwise). They are LINEAR data, never
// sRGB — a normal map and a roughness map are numbers, not pictures, and
// putting them through the sRGB curve bends every one of them (garage.js's
// `linTex` discipline). The loader is written so a baked CC0 payload can
// replace them one-for-one: same packing, same names, same tile metres —
// and G125 landed the first four (the woods; `sheet:` on the finish row).
const AERO_TEX = 512;
const AERO_TEX_CACHE = {};

function aeroHeight(kind, S, row) {
  // a height field, sampled at S x S, tiling seamlessly (every term is
  // periodic in S) — the same technique garage.js's bump sheet uses, and the
  // reason a covered airframe reads as fabric at all: the shape is carried by
  // the ridge catching the light, not by painted line-work.
  const H = new Float32Array(S * S);
  const T = Math.PI * 2 / S;
  const h = (x, y) => {
    const u = x * T, v = y * T;
    switch (kind) {
      case 'weave': {
        // A REAL OVER-AND-UNDER. The first cut of this was
        //   sin(u*24)*cos(v*24) - sin(u*24+PI)*cos(v*24+PI)
        // described as "two out-of-phase combs", and it is IDENTICALLY ZERO:
        // shifting both terms by PI negates both factors, so the product is
        // unchanged and the difference cancels. The whole fabric weave was a
        // flat sheet and it took looking at it close up to notice, because
        // "no visible weave" and "a subtle weave" are the same screenshot at
        // any distance. Warp and weft each ride over the other in
        // alternating cells, which is what a plain weave is.
        // NO SLOW TERM (G206): this carried 0.12*sin(u*3+v*2), one swell per
        // tile, and one swell per tile IS a visible repeat — the "tiling too
        // coarse" the user saw was that blotch every 14 cm, not the threads.
        // A tiling sheet carries 8+ cycles per tile and nothing slower; the
        // slow undulation is aeroField's, in metres, and never repeats.
        const n = (row && row.weave > 0) ? row.weave : 30;   // threads a tile
        const warp = Math.abs(Math.sin(u * n));
        const weft = Math.abs(Math.sin(v * n));
        const over = Math.sin(u * n * 0.5) * Math.sin(v * n * 0.5) > 0;
        return 0.55 * (over ? warp : weft);
      }
      case 'twill': {
        // 2x2 carbon twill: the diagonal is what identifies it
        const d = Math.sin((u + v) * 26) * 0.5 + Math.sin((u - v) * 26) * 0.5;
        return 0.5 * d + 0.10 * Math.sin(u * 52) * Math.sin(v * 52);
      }
      case 'grain': {
        // Long fibres along u with figure crossing them. FINE — the first cut
        // ran 46 cycles across a 0.55 m tile, i.e. a ridge every 12 mm at full
        // height, and a varnished ply fuselage came out as corrugated
        // cardboard. Real grain is a millimetre or two and is almost entirely
        // colour, which is what `hs` 0.10 / `bs` 1.6 says on the row above.
        const f = Math.sin(v * 150 + 2.6 * Math.sin(u * 3)) * 0.5;
        return 0.55 * f + 0.30 * Math.sin(v * 37 + Math.sin(u * 2) * 1.6)
             + 0.10 * Math.sin(u * 90);
      }
      case 'cast': {
        // SAND CAST (G70). A crankcase, a caliper, a brake drum, a moulded
        // knob: not a pattern at all, which is the point — a cast surface is
        // ISOTROPIC pebble with no direction in it, and the moment you can
        // see a repeat you are looking at a fabric instead. Three octaves of
        // a product-of-sines lattice, each turned against the last so no two
        // share an axis and the tile does not read as a grid.
        const g = (a, b, k) => Math.sin(u * a + v * b) * Math.sin(u * -b + v * a) * k;
        return g(37, 21, 0.34) + g(59, -43, 0.18) + g(97, 71, 0.09);
      }
      case 'panels': {
        // FLOATS-CLASSIC: MISMATCHED SKINS. A tile holds 2 x 1 sheets (fore-aft x round), each its own shade from a
        // fixed hash - carried by the B channel into the roughness and the albedo (bs, alb), so one sheet reads a
        // shade duller or brighter than its neighbour, the way a re-skinned float does. The shade EASES across a
        // tenth of the sheet (smoothstep): the step is colour, not relief - a hard step turned every cell edge into a
        // ridge and the hull read as reptile scales (the first cut, 3 x 2 cells). The seam is a faint lap groove, and
        // the sheet's own mill grain and breakup over the lot. Periodic in S like every term here (the cells divide the
        // tile). No scuff lines: 37 narrow grooves a tile (2-3 texels) are under a pixel at garage distance. (The
        // stripes the user saw on the Cessna and the DC-3, 4 Nov, were the paint's FLAKE reading this sheet at a
        // twelfth of its tile - see aeroSecResolve's `metalOwn`; the cells' shade rides B, which the flake reads.)
        const NU = 2, NV = 1, cw = S / NU, ch = S / NV;
        const hsh = k => { const q = Math.sin(k * 12.9898 + 4.1414) * 43758.5453; return q - Math.floor(q); };
        const sh = (iu, iv) => (hsh(((iu % NU) + NU) % NU * 7 + (((iv % NV) + NV) % NV) * 13 + 1) - 0.5) * 0.7;
        const cu = Math.floor(x / cw), cv = Math.floor(y / ch);
        const fu = (x - cu * cw) / cw, fv = (y - cv * ch) / ch;
        const ease = t => t * t * (3 - 2 * t);
        const wu = fu < 0.1 ? 0.5 * ease(fu / 0.1) + 0.5 : fu > 0.9 ? 0.5 * ease((1 - fu) / 0.1) + 0.5 : 1;
        const nu = fu < 0.5 ? cu - 1 : cu + 1;
        const shade = wu * sh(cu, cv) + (1 - wu) * sh(nu, cv);
        const dEdge = Math.min(fu, 1 - fu, fv, 1 - fv);
        const lap = -0.10 * Math.exp(-Math.pow(dEdge / 0.006, 2));
        return shade + lap + 0.010 * Math.sin(v * 90.0 + Math.sin(u * 5.0) * 0.7)
             + 0.008 * Math.sin(u * 23 + v * 17) * Math.sin(u * 19 - v * 29);
      }
      case 'pleat': {
        // PLEATED UPHOLSTERY (the door panel, G3xx): `pleats` rounded rolls
        // a tile along v, each a half-cosine roll, a narrow stitched groove
        // between them (a row of small dips along u), and a faint hide
        // pebble over the roll so it still reads as leather up close.
        const n = (row && row.pleats > 0) ? row.pleats : 2;
        const ph = (v * n) % (Math.PI * 2);
        const roll = 0.5 + 0.5 * Math.cos(ph);                 // 1 on the roll's crown, 0 in the groove
        const groove = Math.exp(-Math.pow((ph - Math.PI) / 0.22, 2));
        const stitch = groove * 0.35 * Math.max(0, Math.sin(u * 40));
        const pebble = 0.06 * Math.sin(u * 23 + 1.3 * Math.sin(v * 17)) * Math.sin(v * 29 + 1.3 * Math.sin(u * 13));
        return 0.62 * roll - 0.25 * groove - stitch + pebble;
      }
      case 'quilt': {
        // THE HEADLINER (CABIN-INTERIOR T1): `quilts` channels a tile along v, each a full soft puff (the cosine
        // roll's square root - a stretched cloth over padding is round, then falls sharply into the seam), a
        // narrow listing seam between them with a row of stitches either side, and a brushed nap along u
        const n = (row && row.quilts > 0) ? row.quilts : 2;
        const ph = (v * n) % (Math.PI * 2);
        const puff = Math.sqrt(0.5 + 0.5 * Math.cos(ph));
        const d = (ph - Math.PI) / 0.16;
        const seam = Math.exp(-d * d);
        const st = o => Math.exp(-Math.pow((ph - Math.PI - o) / 0.06, 2)) * Math.max(0, Math.sin(u * 56));
        const nap = 0.05 * Math.sin(v * 3 + u * 97 + 1.1 * Math.sin(v * 41)) + 0.03 * Math.sin(u * 61 - v * 23);
        return 0.70 * puff - 0.30 * seam - 0.12 * (st(0.34) + st(-0.34)) + nap;
      }
      case 'hide': {
        // LEATHER. The grain is a broad, soft PEBBLE with fine pores in it,
        // and the failure mode is exactly the ply one: at full strength it
        // becomes a golf ball. Almost all of what says "leather" is the
        // roughness breakup (bs) and the wide low swell, not the height.
        const cell = Math.sin(u * 13 + 1.7 * Math.sin(v * 9))
                   * Math.sin(v * 11 + 1.7 * Math.sin(u * 7));
        return 0.45 * cell + 0.16 * Math.sin(u * 27 + v * 19)
             + 0.07 * Math.sin(u * 83) * Math.sin(v * 79);
      }
      default: {
        // Rolled sheet: NEARLY FLAT, and the discipline is to keep it that
        // way. The first cut ran 120 cycles of a 0.10-amplitude ripple across
        // the tile — one line every 6 mm at amplitude enough to see — and a
        // painted alloy fuselage came out CORRUGATED, which is precisely the
        // failure garage.js's own comment records ("the wing read as
        // corrugated iron rather than doped fabric"). Painted metal is smooth;
        // what stops it reading as plastic is a broad, very low undulation
        // and a mill grain you can only find by looking for it.
        // G206: the "broad, very low undulation" LEFT THE SHEET. At 0.06 over
        // two cycles of a 0.70 m tile it was a 35 cm ripple repeating every
        // 70 cm at hs 0.8 — the coarse repeat on every alloy fuselage. The
        // undulation is aeroField's now (metric, non-repeating, per finish);
        // what stays here is the mill grain and a fine isotropic breakup.
        return 0.010 * Math.sin(v * 90.0 + Math.sin(u * 5.0) * 0.7)
             + 0.008 * Math.sin(u * 23 + v * 17) * Math.sin(u * 19 - v * 29);
      }
    }
  };
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) H[y * S + x] = h(x, y);
  return H;
}

function aeroDetailTex(THREE, key) {
  const row = AERO_FINISH[key] || AERO_FINISH.fabric;
  // G1254 ONE TEXTURE PER SHEET (QUICK-BYTES): a baked sheet is cached under its SOURCE ('sheet:maple'), not the
  // finish - ply and maple both draw the maple sheet, and each held its own 512-square copy (1.33 MiB with mips).
  // The sheet's pixels and sampling are the same whichever row asks (wrap, linear, anisotropy below); a finish's
  // own scalars (tile, nrm, rough, hs/bs...) are its material's uniforms (aeroFinishU), never baked in here
  const sk = row.sheet ? 'sheet:' + row.sheet : key;
  if (AERO_TEX_CACHE[sk]) return AERO_TEX_CACHE[sk];
  if (sk !== key && AERO_TEX_CACHE[key]) return AERO_TEX_CACHE[key];   // a sheet row whose payload never loaded: its procedural bake
  // THE BAKED PAYLOAD PATH (G125): a row claiming a `sheet` takes the scanned
  // pack from wood_tex.js — same packing, same names, same tile metres, which
  // is the swap this loader promised at G67. The canvas starts NEUTRAL
  // (n = 0,0,1 and B at the 0.80 contract mean) so an undecoded first frame
  // is the flat material, not a black one; the draw lands with needsUpdate.
  // drawImage fills A with 255, the procedural bake's own constant — a sheet
  // with real metal variation cannot ride a JPEG payload, and none does.
  // TWO PAYLOAD TABLES, ONE NAMESPACE: wood_tex.js is the wood library,
  // skin_tex.js everything else the finish table asks for (the fireproof
  // foil, first). A row names a sheet, not a store — so a sheet that moves
  // library is not a change here — and either table may be absent (node, an
  // older page, a bench that loads one script and not the other), which is
  // why each is tested for existence rather than assumed.
  const pay = row.sheet && (
    (typeof SKIN_TEX_SHEETS !== 'undefined' && SKIN_TEX_SHEETS
      && SKIN_TEX_SHEETS[row.sheet]) ||
    (typeof WOOD_TEX_SHEETS !== 'undefined' && WOOD_TEX_SHEETS
      && WOOD_TEX_SHEETS[row.sheet]));
  if (pay) {
    const S = pay.px;
    const cv = document.createElement('canvas');
    cv.width = cv.height = S;
    const ctx = cv.getContext('2d');
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.LinearSRGBColorSpace;    // DATA, NOT A PICTURE, like the bake
    t.anisotropy = (typeof window !== 'undefined' && window.FLYDIY_ANISO) || 8;
    const draw = () => {
      ctx.drawImage(pay.img, 0, 0, S, S);
      t.needsUpdate = true;
    };
    if (typeof window !== 'undefined' && window.BOOT) window.BOOT.img(pay.img, 'skin');   // the loading screen waits for it
    if (pay.img.complete && pay.img.naturalWidth) draw();
    else {
      ctx.fillStyle = 'rgb(128,128,204)';   // 204 = the 0.80 mean, in bytes
      ctx.fillRect(0, 0, S, S);
      pay.img.addEventListener('load', draw);
    }
    return (AERO_TEX_CACHE[sk] = t);
  }
  const S = AERO_TEX;
  const H = aeroHeight(row.bake, S, row);
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(S, S);
  const at = (x, y) => H[((y % S) + S) % S * S + (((x % S) + S) % S)];
  // central differences -> tangent-space normal, wrapped so the sheet tiles
  const SC = 1.6 * (row.hs != null ? row.hs : 1);
  const BS = (row.bs != null ? row.bs : 1);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = (at(x + 1, y) - at(x - 1, y)) * SC;
    const dy = (at(x, y + 1) - at(x, y - 1)) * SC;
    const L = Math.hypot(dx, dy, 1);
    const i = (y * S + x) * 4;
    img.data[i]     = Math.round(255 * (0.5 - 0.5 * dx / L));
    img.data[i + 1] = Math.round(255 * (0.5 + 0.5 * dy / L));
    // roughness rides the height: a raised thread catches more light than the
    // valley beside it, and that correlation is most of what sells a weave
    const hh = at(x, y);
    img.data[i + 2] = Math.round(255 * Math.max(0, Math.min(1,
      0.80 + 0.20 * hh * BS)));
    img.data[i + 3] = 255;                       // metalness rides the scalar
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  // DATA, NOT A PICTURE: linear, always. Declaring this sRGB would bend every
  // normal and every roughness value in the sheet.
  t.colorSpace = THREE.LinearSRGBColorSpace;
  t.anisotropy = (typeof window !== 'undefined' && window.FLYDIY_ANISO) || 8;
  t.needsUpdate = true;
  return (AERO_TEX_CACHE[key] = t);
}

// ---------------------------------------------------------------------------
// THE SHADER
// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// DECALS (G69) — THE REGISTRATION, AND ANYTHING THAT MUST HOLD ITS SHAPE
// ---------------------------------------------------------------------------
// G4.5 built the first decal and recorded exactly why it needed one: the
// body's u is NORMALISED ANGLE, "so a glyph of fixed u-width covers less and
// less physical distance the further aft it sits", and "the decal mechanism
// is now the answer for any future marking that must hold its shape".
//
// THE SURFACE FIELD IS THAT MECHANISM, GENERALISED. sL and sC are METRES on
// the skin, so a decal is placed at a metric position with a metric size and
// holds its proportions by construction — on a fuselage, a wing or a fin,
// whatever the shape underneath. There is no projection matrix, no unwrap and
// no second geometry: it is two subtractions and a texture read.
//
// AND IT LANDS ON BOTH FLANKS, which is what a registration wants, but NOT
// the right way round on both without help. sC is |signed arc| up from the
// waist so the flanks share it; sL runs aft and is not mirrored at all — so
// the glyph is laid out along the same PHYSICAL direction on both sides, and
// seen from the far side that direction crosses the eye the other way. It
// reads backwards. That is G4.5's own trap ("the far side read backwards and
// upside down") arriving by a new route, and the answer is the same one:
// negate the along-body coordinate over there. See the shader.
//
// IT TOOK THREE LOOKS TO GET RIGHT, and the lesson is about the instrument
// rather than the code. The first fix went in on a hunch and flipped the
// WRONG flank; the second removed it again after the "correct" side was
// misread — the registration was six characters long and the frame had
// clipped the first, so a mirrored string looked like a correct one. It was
// only unambiguous once the test string was G-ABCD, which is not a
// palindrome and not clipped. A test whose FAILURE looks like its PASS is
// not a test.
//
// THE PRICE, declared: a decal is on BOTH sides or neither. An asymmetric
// marking needs a one-sided mask, which the field cannot supply.
// NINE, and the number is not a guess (LIVERY-5, 4 Nov): five kit layers, the
// registration, the registration on the wing, the certification strip and the
// master. FIFTEEN since LIVERY-STICKERS (9 Nov), AND A CAP, NOT A SUM (the user: "19 slots seems like a lot ... let's
// try 15"): the four fixed markings (the registration, its wing copy, the strip, the master) are always kept and the
// player's pieces - the kit's layers, the stickers (and LIVERY-TEXT's pieces when they land) - share the other eleven;
// aeroDecalsFor's trim decides what gives way. LIVERY-TEXT planned the same 15, so the two branches agree on this line. The image channels are gone (the user: "everything procedural and
// nothing rasterized"); their two pages carry kit layers 4 and 5. Every one of these is an unrolled iteration of a
// texture fetch in the fragment shader, so the array is sized to what the
// panel can actually turn on and not to a round number.
// LIVERY-TEXT (9 Nov, the user: several pieces of text a plane - a name, a slogan): +6, one slot a text piece. The
// loop breaks at uDecN (a uniform), so a plane wearing fewer pays for the slots it uses, not for fifteen.
// LIVERY-STICKERS (9 Nov, the user: "19 slots seems like a lot ... let's try 15"): the four stickers do NOT add slots - fifteen
// was a CAP (22 since LIVERY-10, below), shared: the fixed markings and the text pieces are kept, the kit then the stickers give way (aeroDecalsFor).
// LIVERY-10 (10 Dec, the user: "Let's go to 10 ... Chop off a couple of test or stickers slots if required"): 22 = ten kit layers,
// four texts, two stickers, the four fixed markings and the drop shadow's two. The packing (aeroDecPack) brought a slot from five
// vec4 to three, so 22 take 66 vectors where 15 took 75. The fullest build of before (5 + 6 + 4 + 4 + 2 = 21) fits whole.
const AERO_MAXD = 22;
const AERO_ATLAS_N = 4;              // 4x4 pages
// 1024 -> 4096 (G207, the user: "the current decals are too low resolution,
// the pixels are clearly visible"). A page was 256 px, stretched over a
// metre or two of flank: 6 mm per texel at a registration's size. 1024 px
// a page is 1.5 mm, and the text is now drawn to FILL its page rather than
// at a fixed font size scaled down only. 64 MB of RGBA on the GPU, which a
// desktop game carries; the envelope keeps a 512 px copy of an image page
// (aeroDecalImageData), not the page. Every pixel size below (dilation,
// the outline stroke) scales with the page.
// G1523 (POTATO-DEEP): the build budget's size (potato 2048: 21 MB, not 85) - taken when the atlas is first made (this script
// runs before gfx_settings.js); every reader below reads it after aeroAtlas() made the canvas
let AERO_ATLAS_PX = 4096;
const AERO_PAGE_REF = 256;           // what the pixel sizes were tuned at
// the fraction of page 0 the registration's glyph box occupies, written by
// aeroDecalText and read by the placement (G207)
let AERO_TEXT_FIT = { w: 0.86, h: 0.27 };
let AERO_ATLAS = null, AERO_ATLAS_CV = null;

function aeroAtlas(THREE) {
  if (AERO_ATLAS) return AERO_ATLAS;
  { const G = typeof window !== 'undefined' && window.GFX && typeof window.GFX.budget === 'function' ? window.GFX.budget() : null;
    if (G && G.aeroAtlas > 0) AERO_ATLAS_PX = G.aeroAtlas; }   // G1523: the budget's (a page 512 px at 2048)
  const S = AERO_ATLAS_PX;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  // G3798c: A CANVAS OF THE CPU'S. The registration's page is read back on every paint (its distance field), and a canvas
  // the browser keeps on the graphics card can come back BLANK: under SwiftShader the Cub's registration page was empty on
  // the first probe (2 Nov 15:40, inputs identical to the RTX's), drawn on the second, whose hook read the canvas back
  // every 250 ms - which moves it to the CPU. AERO_TEXT_SIG then skipped every repaint. willReadFrequently is the hint
  // for exactly this canvas (and its readbacks become a copy, not a GPU stall - the phone's); a restore still repaints.
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.clearRect(0, 0, S, S);
  AERO_ATLAS_CV = cv;
  if (typeof cv.addEventListener === 'function') cv.addEventListener('contextrestored', () => aeroAtlasRepaint());   // (the gates' mock canvas has none)
  const t = new THREE.CanvasTexture(cv);
  // flipY stays TRUE — the canvas convention this repo uses everywhere except
  // props.js, which sets false because glTF's uv origin is top-left. Mixing
  // the two is how a registration ends up mirrored, so the page rect below
  // does the v flip explicitly and once.
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.colorSpace = THREE.SRGBColorSpace;   // THE decode since r186 (sRGB8 storage) - see the atlas read
  t.anisotropy = (typeof window !== 'undefined' && window.FLYDIY_ANISO) || 8;
  t.needsUpdate = true;
  return (AERO_ATLAS = t);
}

// the page's rect in atlas uv, with the flipY accounted for once
function aeroPageRect(p) {
  const N = AERO_ATLAS_N, px = p % N, py = Math.floor(p / N);
  return [px / N, 1 - (py + 1) / N, 1 / N, 1 / N];
}

// DILATE THE COLOUR INTO THE TRANSPARENT SURROUND. The canvas is
// premultiplied, so a page whose clear pixels are black fringes DARK as soon
// as the mip chain averages a glyph edge against them — the same trap
// render_world.js records twice ("a white transparent clear comes back
// black"). Flooding the glyph's own colour outward leaves alpha carrying the
// coverage and RGB carrying no surprises, and mipmapping is then correct for
// nothing extra.
function aeroDilate(g, x0, y0, w, h, rounds) {
  const img = g.getImageData(x0, y0, w, h), d = img.data;
  for (let r = 0; r < (rounds || 4); r++) {
    const src = d.slice();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (src[i + 3] > 8) continue;
      let cr = 0, cg = 0, cb = 0, n = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        const j = (yy * w + xx) * 4;
        if (src[j + 3] <= 8 && !(r > 0 && src[j] + src[j+1] + src[j+2] > 0))
          continue;
        cr += src[j]; cg += src[j + 1]; cb += src[j + 2]; n++;
      }
      if (!n) continue;
      d[i] = cr / n; d[i + 1] = cg / n; d[i + 2] = cb / n;
    }
  }
  g.putImageData(img, x0, y0);
}

// draw a registration (or any short marking) into a page, and return the
// aspect so the caller can size it in metres without guessing
// THE FACES A MARKING MAY WEAR (G113.1, the user: "the registration also
// should offer... choice of police"). ONLY WHAT THE ARTIFACT SHIPS: this is a
// zero-network single-file build, and a livery that renders in a different
// face on somebody else's machine is not a livery — it is a suggestion. The
// vendored set is IBM Plex Mono at 400/500/600 and IBM Plex Sans as a
// 100-700 variable, so those are the four rows and no more.
//
// AND THE OLD DEFAULT ASKED FOR A WEIGHT THAT DOES NOT EXIST. Every
// registration since G69 has been drawn at `700 IBM Plex Mono` against a face
// that ships 400, 500 and 600 — a SYNTHESISED bold. `mono bold` is the real
// 600, which is what was being faked, and it is first so it stays the default.
const AERO_DEC_FONTS = [
  { name: 'mono bold',  css: '600 96px "IBM Plex Mono", ui-monospace, monospace',
    track: 8 },
  { name: 'mono light', css: '400 96px "IBM Plex Mono", ui-monospace, monospace',
    track: 10 },
  { name: 'sans bold',  css: '700 96px "IBM Plex Sans", ui-sans-serif, sans-serif',
    track: 4 },
  { name: 'sans light', css: '400 96px "IBM Plex Sans", ui-sans-serif, sans-serif',
    track: 6 },
];
// ---- LIVERY-TEXT (9 Nov): THE FACES A TEXT PIECE MAY WEAR ----------------------------------------------------------
// The user: several pieces a plane, "pick the fonts on their looks with a short why", "a very elegant handwritten one",
// real bold and italic where the face ships them, fonts from github.com/google/fonts only, each licence kept and
// credited (CREDITS.md, media/fonts/OFL-*.txt). Picked through a copy of the path below (the face study:
// flydiy-notes/evidence-2026-10-18/livery-text-2026-11-09), on the phone's 512 px page and the desktop's 1024.
//
// NOT IN THE PAGE: media/fonts/<stem>.<h8>.woff2|woff, one file a style, fetched the first time a piece asks for it
// (sw.js keeps media/ cache-first, the name is the content); until it has arrived a piece is drawn in IBM Plex Sans,
// then drawn again (aeroTxtArrived). Barlow, Jost and Great Vibes are CUT to Latin, Latin-1 and Latin Extended-A
// (12-29 KB a style); Alfa Slab One, Lobster Two and Stardos Stencil carry a Reserved Font Name, which a cut may not
// keep (OFL 3), so they ship WHOLE, their bytes untouched in a WOFF 1.0 (21-91 KB a style) - tools/livery_fonts_prep.js.
//
// A STYLE THE FACE DOES NOT SHIP IS NOT ASKED FOR: canvas would synthesise it (a smeared bold, a sheared italic), so
// `b` / `it` say what exists and aeroTxtStyle only ever names a real file. The slant is the builder's own shear, apart.
// `miss` = the letters the face lacks (the cut's own census): the browser draws those from IBM Plex Sans, and the panel
// says so. Plex Sans and Plex Mono are the page's own (vendor/fonts, inlined): no file to fetch, and no italic.
const AERO_TXT_FALLBACK = '"IBM Plex Sans", ui-sans-serif, sans-serif';
const AERO_TXT_FACES = [
  { key: 'barlow', ofl: 'media/fonts/OFL-barlowcondensed.txt', name: 'Barlow Condensed', fam: 'LT Barlow Condensed', r: 600, b: 700, it: true, track: 2,
    why: 'the airfield sign: tall and narrow, a long name fits; its bold italic is the racing look',
    files: { '600': 'media/fonts/barlow-condensed-600.85df76c1.woff2', '600i': 'media/fonts/barlow-condensed-600-italic.c8d60bac.woff2',
             '700': 'media/fonts/barlow-condensed-700.67219bf2.woff2', '700i': 'media/fonts/barlow-condensed-700-italic.fb39eb17.woff2' },
    miss: 'ĔĕĬĲĸĿŉŎſ' },
  { key: 'jost', ofl: 'media/fonts/OFL-jost.txt', name: 'Jost', fam: 'LT Jost', r: 500, b: 700, it: true, track: 3,
    why: 'the 1930s poster sans: round, clean, of the period',
    files: { '500': 'media/fonts/jost-500.77d6fb38.woff2', '500i': 'media/fonts/jost-500-italic.50c88745.woff2',
             '700': 'media/fonts/jost-700.ba69a796.woff2', '700i': 'media/fonts/jost-700-italic.e8c84b83.woff2' },
    miss: 'ſ' },
  { key: 'lobster2', ofl: 'media/fonts/OFL-lobstertwo.txt', name: 'Lobster Two', fam: 'LT Lobster Two', r: 400, b: 700, it: true, track: 0,
    why: 'the sign painter\'s bold script: a name on the cowl',
    files: { '400': 'media/fonts/lobster-two-400.1a128147.woff', '400i': 'media/fonts/lobster-two-400-italic.6b95c5b6.woff',
             '700': 'media/fonts/lobster-two-700.809cc3a9.woff', '700i': 'media/fonts/lobster-two-700-italic.356b1a2d.woff' },
    miss: '¯ĀāĂăĊċĎďĐĒēĔĕĖėĚěĜĝĠġĢģĤĥĦħĨĩĪīĬĭĮįİĴĵĶķĸĹĺĻļĽľĿŀŅņŇňŉŊŋŌōŎŏŔŕŖŗŘřŜŝŞşŢţŤťŦŧŨũŪūŬŭŮůŲųŴŵŶŷſ' },
  { key: 'greatvibes', ofl: 'media/fonts/OFL-greatvibes.txt', name: 'Great Vibes', fam: 'LT Great Vibes', r: 400, b: 0, it: false, track: 0,
    why: 'the elegant hand: large and short - a name; its fine strokes go first at a distance',
    files: { '400': 'media/fonts/great-vibes-400.7644eb75.woff2' },
    miss: 'ŉſ' },
  { key: 'stardos', ofl: 'media/fonts/OFL-stardosstencil.txt', name: 'Stardos Stencil', fam: 'LT Stardos Stencil', r: 400, b: 700, it: false, track: 4,
    why: 'the stencil: military and working markings',
    files: { '400': 'media/fonts/stardos-stencil-400.0aada258.woff', '700': 'media/fonts/stardos-stencil-700.fe037887.woff' },
    miss: 'ĀāĂăĄąĆćĈĉĊċČčĎďĐđĒēĔĕĖėĘęĚěĜĝĞğĠġĢģĤĥĦĪīĬĭĮįİĶĸĹĺĻļĽľŅņŇňŉŊŋŌōŎŏŐőŕŚśŜŝŞşŢţŤťŦŧŨũŪūŬŭŮůŰűŲųŴŵŶŷŹźŻżſ' },
  { key: 'alfa', ofl: 'media/fonts/OFL-alfaslabone.txt', name: 'Alfa Slab One', fam: 'LT Alfa Slab One', r: 400, b: 0, it: false, track: 3,
    why: 'the heavy slab: the boldest here, it reads furthest',
    files: { '400': 'media/fonts/alfa-slab-one-400.25afe043.woff' },
    miss: 'ſ' },
  // CARBON-CUB-LIVERY (the user 16 Nov: "change the police of the registration too, to match references"): the painted
  // registration of a modern bush aeroplane - bold, tall, a little condensed. One style (Bold); Reserved Font Name
  // "Saira", so it ships whole (45 KB). The census found no letter of the three Latin blocks missing.
  { key: 'saira', ofl: 'media/fonts/OFL-sairacondensed.txt', name: 'Saira Condensed', fam: 'LT Saira Condensed', r: 700, b: 0, it: false, track: 2,
    why: 'the sign writer\'s registration: bold, tall and a little condensed, as on the bush aeroplanes of today',
    files: { '700': 'media/fonts/saira-condensed-700.144b04aa.woff' },
    miss: '' },
  { key: 'plexsans', name: 'IBM Plex Sans', fam: 'IBM Plex Sans', r: 400, b: 700, it: false, track: 4,
    why: 'the game\'s own face: plain and clear', files: null, miss: '' },
  { key: 'plexmono', name: 'IBM Plex Mono', fam: 'IBM Plex Mono', r: 400, b: 600, it: false, track: 8,
    why: 'the registration\'s face: a legal marking, even letters', files: null, miss: '' },
];
// the registration's four old rows as faces (regFont 0-3): what a registration wears until its builder picks a face.
// REG-JOST (the user 16 Nov via A0: "I don't like the computer like font, can you remove it and change the planes using
// it?" - then, of the four faces on a sheet, "the last one is good, just bold"): IBM Plex Mono is gone from every
// registration. Rows 0 (the default, every plane that never picked a face) and 1 draw Jost, its bold 700 and its 500,
// through the pieces' path (`swap`); rows 2-3 (IBM Plex Sans) still draw exactly as before. No build file changes.
const AERO_DEC_FONT_FACE = [{ face: 'jost', b: 1, swap: 1, name: 'Jost bold' }, { face: 'jost', b: 0, swap: 1, name: 'Jost' },
                            { face: 'plexsans', b: 1, name: 'Plex sans bold' }, { face: 'plexsans', b: 0, name: 'Plex sans light' }];
const aeroTxtFace = k => AERO_TXT_FACES.find(f => f.key === k) || AERO_TXT_FACES[0];
// the style asked for that the face SHIPS: bold where a bold exists, italic where an italic does - never synthesised
function aeroTxtStyle(F, b, i) {
  const w = (b && F.b) ? F.b : F.r, it = !!(i && F.it);
  return { w, it, st: w + (it ? 'i' : '') };
}
const AERO_FONT_STATE = {};   // 'face:style' -> 'loading' | 'ok' | 'fail' (a file that will not come: Plex Sans for good)
function aeroTxtState(F, s) { return F.files ? (AERO_FONT_STATE[F.key + ':' + s.st] || 'new') : 'ok'; }
function aeroTxtLoad(F, s) {
  const k = F.key + ':' + s.st, url = F.files && F.files[s.st];
  if (!url || AERO_FONT_STATE[k]) return;
  if (typeof FontFace === 'undefined' || typeof document === 'undefined' || !document.fonts) { AERO_FONT_STATE[k] = 'fail'; return; }
  AERO_FONT_STATE[k] = 'loading';
  let ff = null;
  try { ff = new FontFace(F.fam, 'url(' + url + ')', { weight: String(s.w), style: s.it ? 'italic' : 'normal' }); }
  catch (e) { AERO_FONT_STATE[k] = 'fail'; return; }
  ff.load().then(f => { document.fonts.add(f); AERO_FONT_STATE[k] = 'ok'; aeroTxtArrived(); },
                 e => { AERO_FONT_STATE[k] = 'fail'; console.warn('flyDiy (livery face):', url, e && e.message); });
}
// what a text page is drawn with: { css, track, sl }. `font` is the registration's old row index (a number: exactly
// the old drawing) or a piece's { face, b, i, sl }
function aeroTxtFont(font) {
  if (font == null || typeof font !== 'object') {
    const F = AERO_DEC_FONTS[Math.max(0, Math.min(AERO_DEC_FONTS.length - 1, Math.round(+font || 0)))];
    return { css: F.css, track: F.track, sl: 0, key: String(Math.round(+font || 0)) };
  }
  const F = aeroTxtFace(font.face), s = aeroTxtStyle(F, font.b, font.i), st = aeroTxtState(F, s);
  if (st === 'new') aeroTxtLoad(F, s);
  const ready = aeroTxtState(F, s) === 'ok';
  const sl = Math.max(-0.45, Math.min(0.45, +font.sl || 0));
  const css = ready ? (s.it ? 'italic ' : '') + s.w + ' 96px "' + F.fam + '", ' + AERO_TXT_FALLBACK
                    : (s.w >= 600 ? 700 : 400) + ' 96px ' + AERO_TXT_FALLBACK;   // (the stand-in while the file comes)
  return { css, track: ready ? F.track : 4, sl, key: F.key + ':' + s.st + ':' + (ready ? 1 : 0) + ':' + sl.toFixed(3) };
}
// A FACE ARRIVED: the pages that asked for it are drawn again (their sig names the load state), and the last list the
// placement made is made again - a face's aspect is not its stand-in's, so the sizes move with it. Once per batch.
let AERO_LAST_FOR = null, AERO_LAST_LIST = null, aeroTxtSoon = null;
function aeroTxtArrived() {
  if (aeroTxtSoon) return;
  aeroTxtSoon = setTimeout(() => {
    aeroTxtSoon = null;
    try {
      const L = AERO_LAST_FOR;
      if (L && AERO_LAST_LIST && AERO_LAST_LIST === L.list) {
        const r = aeroDecalsFor(L.THREE, L.D, L.opts);
        aeroSetDecals(L.THREE, r.list);
      }
      if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent !== 'undefined')
        window.dispatchEvent(new CustomEvent('aero-face'));   // (the editor's rows: the width a lock derives)
    } catch (e) { console.warn('flyDiy (livery face):', e && e.message); }
  }, 0);
}
// ---- THE DISTANCE FIELD (G212) ---------------------------------------------
// Felzenszwalb & Huttenlocher's exact Euclidean distance transform, separable
// and O(n) per row: squared distance from every pixel to the nearest SET
// pixel of a mask. Run twice — to the inside and to the outside — the
// difference of their roots is the signed distance to the glyph edge, which
// is what the page's alpha carries and the shader thresholds. Float64: the
// "infinite" seed must survive the adds of squares up to a million.
function aeroEDT1(f, n, d, v, z) {
  let k = 0; v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) {
      k--;
      s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    }
    k++; v[k] = q; z[k] = s; z[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    d[q] = (q - v[k]) * (q - v[k]) + f[v[k]];
  }
}
function aeroEDT(set, w, h) {
  const INF = 1e12, g = new Float64Array(w * h);
  for (let i = 0; i < w * h; i++) g[i] = set[i] ? 0 : INF;
  const n = Math.max(w, h);
  const f = new Float64Array(n), d = new Float64Array(n);
  const v = new Int32Array(n), z = new Float64Array(n + 1);
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = g[y * w + x];
    aeroEDT1(f, h, d, v, z);
    for (let y = 0; y < h; y++) g[y * w + x] = d[y];
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) f[x] = g[y * w + x];
    aeroEDT1(f, w, d, v, z);
    for (let x = 0; x < w; x++) g[y * w + x] = d[x];
  }
  return g;
}
// the spread of the field either side of the edge, in page pixels — wide
// enough that the coarsest mip still holds a slope, narrow enough that two
// registrations' letters never share it
const AERO_SDF_SPREAD = P => Math.max(4, Math.round(P * 0.03));
// ONE BAKE PER MARKING, NOT PER SLIDER (G212): every decal slider re-applied
// the whole list and re-drew the registration with it; with a distance
// transform in the loop that would be a laggy slider. The page is redrawn
// only when what is on it changes.
const AERO_TEXT_SIG = {};
const AERO_TEXT_ASPECT = {};
// G3798c: WHAT EACH PAGE LAST WORE, to paint it again when the canvas comes back blank (its context restored): the
// arguments, not the pixels - a page is repainted by the same call that drew it
const AERO_PAGE_LAST = {};
// LIVERY-10: A PAGE CAN CHANGE HANDS (layers 6-10 take the pages a build leaves unused), and every painter keeps what it last
// drew there and skips a repaint that would draw the same. So the one that takes a page drops the others' memory of it: without
// this a text switched back on would find its own signature and leave the kit layer's paint under its letters.
const AERO_PAGE_OWNER = {};
function aeroPageClaim(page, kind) {
  if (AERO_PAGE_OWNER[page] === kind) return;
  AERO_PAGE_OWNER[page] = kind;
  delete AERO_TEXT_SIG[page];
  for (const k of [page, page + '.0', page + '.1', page + '.2', page + '.3']) { delete AERO_PAGE_LAST[k]; delete AERO_KIT_SIG[k]; }
  if (page === AERO_VINYL_PAGE) for (const k of Object.keys(AERO_VINYL_LAST)) { delete AERO_VINYL_LAST[k]; delete AERO_VINYL_SIG[k]; }
}
function aeroAtlasRepaint() {
  for (const p of Object.keys(AERO_PAGE_LAST)) {
    const L = AERO_PAGE_LAST[p];
    try {
      if (L.kind === 'text') { delete AERO_TEXT_SIG[p]; AERO_LINE_K = L.lk || 1; try { aeroDecalText.apply(null, L.args); } finally { AERO_LINE_K = 1; } }   // (WS-054: its own width)
      else if (L.kind === 'kit') { delete AERO_KIT_SIG[p]; aeroKitDraw.apply(null, L.args); }   // (p: the page, or page.cell)
    } catch (e) {}
  }
  // LIVERY-STICKERS: the sticker cells too (page 15's four, kept by slot)
  for (const p of Object.keys(AERO_VINYL_LAST)) try { delete AERO_VINYL_SIG[p]; aeroVinylDraw.apply(null, AERO_VINYL_LAST[p]); } catch (e) {}
  if (AERO_ATLAS) AERO_ATLAS.needsUpdate = true;
}

// WS-054: the outline's width factor for the next aeroDecalText (the registration's regLineW, a text piece's tNLineW)
let AERO_LINE_K = 1;
function aeroDecalText(THREE, page, text, colHex, outHex, font) {
  const t = aeroAtlas(THREE), S = AERO_ATLAS_PX, N = AERO_ATLAS_N;
  const P = S / N, px = (page % N) * P, py = Math.floor(page / N) * P;
  aeroPageClaim(page, 'text');
  // LIVERY-TEXT: the face as drawn (its load state in the key: the stand-in's page is drawn again when the face arrives)
  const F = aeroTxtFont(font);
  // WS-054 (2 Dec): THE OUTLINE'S WIDTH, x the keyline's own 14 px a page (AERO_LINE_K, set by the caller round the
  // call: 1 = as every build before; in the page's key only when it is not 1, so a 1 draws the old page from its cache)
  const LK = AERO_LINE_K > 0 ? +AERO_LINE_K : 1;
  const sig = [text, colHex, outHex, F.key, P].join('|') + (LK !== 1 ? '|lw' + LK : '');
  if (AERO_TEXT_SIG[page] === sig && AERO_TEXT_ASPECT[page]) {
    AERO_TEXT_FIT = AERO_TEXT_ASPECT[page].fit;
    return AERO_TEXT_ASPECT[page].aspect;
  }
  AERO_TEXT_SIG[page] = sig;
  AERO_PAGE_LAST[page] = { kind: 'text', args: [THREE, page, text, colHex, outHex, font], lk: LK };
  const g = AERO_ATLAS_CV.getContext('2d');
  g.save();
  g.clearRect(px, py, P, P);
  g.translate(px + P / 2, py + P / 2);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  // the default is still a monospaced legal marking rather than a logotype,
  // which is garage.js's own reasoning; the choice is the builder's now
  g.font = F.css;
  if ('letterSpacing' in g) g.letterSpacing = F.track + 'px';
  const mt = g.measureText(text || '');
  // TO FILL THE PAGE, up or down (G207): the marking's size in metres is the
  // placement's, so the page is only the glyph box and the glyphs may as well
  // use all of it — capped by the line's own height so two letters do not
  // climb out of the box
  const fh = Math.max(1, (mt.actualBoundingBoxAscent || 0) +
                         (mt.actualBoundingBoxDescent || 0) || 96);
  // LIVERY-TEXT: THE SLANT is a shear about the line's middle, so the box grows by the slant times the height
  const w = Math.max(1, mt.width) + Math.abs(F.sl) * fh;
  const sc = Math.min((P * 0.86) / w, (P * 0.86) / fh);
  // WHAT THE GLYPHS OCCUPY OF THE PAGE, for the placement: the marking's
  // height in metres is the GLYPHS' height (G207), not the page's
  AERO_TEXT_FIT = { w: (w * sc) / P, h: (fh * sc) / P };
  g.scale(sc, sc);
  if (F.sl) g.transform(1, 0, -F.sl, 1, 0, 0);   // (canvas y runs down: a positive slant leans the tops forward of the reading)
  const hex = v => '#' + ((v == null ? 0x1b3a5c : v) >>> 0).toString(16)
                          .padStart(6, '0');
  const R = AERO_SDF_SPREAD(P);
  // THE COLOUR UNDERLAY (G212): the field's alpha ramps R px OUTSIDE the
  // glyph, and the texels there must already wear a colour — the shader
  // reads RGB wherever the threshold lets it, and the mips average it. A
  // stroke 2R wide in the outline's colour (the ink's when there is none)
  // puts that colour under the whole ramp, where the old dilation walked.
  g.lineJoin = 'round';
  g.lineWidth = (2 * R + 14 * LK * (P / AERO_PAGE_REF)) / sc;
  g.strokeStyle = hex(outHex != null ? outHex : colHex);
  g.strokeText(text || '', 0, 0);
  if (outHex != null) {
    g.lineWidth = 14 * LK * (P / AERO_PAGE_REF) / sc;
    g.strokeStyle = hex(outHex);
    g.strokeText(text || '', 0, 0);
  }
  g.fillStyle = hex(colHex);
  g.fillText(text || '', 0, 0);
  g.restore();
  // THE FIELD: the marking's own coverage (fill + outline, no underlay) on a
  // scratch page, a distance transform each way, and the signed result laid
  // into the atlas page's alpha over the colours just drawn — 0.5 at the
  // edge, 1 at R px inside, 0 at R px outside.
  {
    const cv = document.createElement('canvas');
    cv.width = cv.height = P;
    const m = cv.getContext('2d');
    m.translate(P / 2, P / 2);
    m.textAlign = 'center'; m.textBaseline = 'middle';
    m.font = F.css;
    if ('letterSpacing' in m) m.letterSpacing = F.track + 'px';
    m.scale(sc, sc);
    if (F.sl) m.transform(1, 0, -F.sl, 1, 0, 0);
    m.fillStyle = '#fff'; m.strokeStyle = '#fff'; m.lineJoin = 'round';
    if (outHex != null) {
      m.lineWidth = 14 * LK * (P / AERO_PAGE_REF) / sc;
      m.strokeText(text || '', 0, 0);
    }
    m.fillText(text || '', 0, 0);
    const cov = m.getImageData(0, 0, P, P).data;
    const inside = new Uint8Array(P * P), outside = new Uint8Array(P * P);
    for (let i = 0; i < P * P; i++) {
      const on = cov[i * 4 + 3] > 127;
      inside[i] = on ? 1 : 0; outside[i] = on ? 0 : 1;
    }
    const dIn = aeroEDT(outside, P, P);    // from an inside pixel to the edge
    const dOut = aeroEDT(inside, P, P);    // from an outside pixel to the edge
    const img = g.getImageData(px, py, P, P), d = img.data;
    for (let i = 0; i < P * P; i++) {
      const sd = Math.sqrt(dIn[i]) - Math.sqrt(dOut[i]);
      const a = Math.max(0, Math.min(1, 0.5 + sd / (2 * R)));
      d[i * 4 + 3] = Math.round(a * 255);
    }
    g.putImageData(img, px, py);
  }
  t.needsUpdate = true;
  const aspect = w / fh;                            // glyph aspect, w:h
  AERO_TEXT_ASPECT[page] = { aspect, fit: AERO_TEXT_FIT };
  return aspect;
}

// LIVERY-5 (4 Nov): THE IMAGE PAGES ARE GONE (the user: "remove the images ... I just want everything to be procedural
// and nothing rasterized"). aeroDecalImage / aeroDecalImageData / aeroDecalImageFrom / aeroDecalImageClear and the
// envelope's `images` with them: pages 1 and 2 are kit layers 4 and 5 now. A save carrying image pages or img* / wim*
// rows loads and ignores them (aeroDecalsFor reads no such row; garage.js's unwrap drops the envelope's pages).

// A DECAL BELONGS TO THE AEROPLANE, NOT TO A SECTION, so these uniform
// objects are SHARED BY REFERENCE across every AEROSKIN material. One write
// to aeroSetDecals updates the whole aeroplane, including materials the
// editor builds later — the same reason props.js keeps its own env record.
// THE AEROPLANE-WIDE UNIFORMS, one object shared BY REFERENCE across every
// AEROSKIN material — the decals (G69) and the wear (G70). One write reaches
// the whole aeroplane, including materials the editor builds later and the
// ones the game builds for the aeroplane that flies: it is the same module in
// the same page, so the editor's marking and its wear arrive on the flown
// build without travelling through anything.
let AERO_DEC = null;
// THE WEATHERING MODULE (G345), read when asked and never at load: a page
// that loads aeroskin.js without aeroweather.js gets no weathering and no
// error. It MUST load before this file where it loads at all — r128 keys
// the program on the hook's source, so a late module would leave later
// materials on the weather-less program under the same key.
// ...and a page may switch it OFF for one load (window.AEROWX_OFF, the bench's
// ?nowx) — the program key is the hook's source, so the choice is per LOAD
function aeroWx() { return (typeof AEROWX !== 'undefined' && !(typeof window !== 'undefined' && window.AEROWX_OFF) && aeroPlaneMat() !== 'balanced') ? AEROWX : null; }
// C18 (the user 12 Dec: "ok, do that" - the plane shader study's test switch): ?planemat=full|balanced|lite, for ONE load,
// on any profile. lite = the phone's tier below (no weathering, no large-scale field, no structure grammar); balanced = the
// full skin without the weathering (the study's first rung, the phone's 109 -> 60 ms); full = the full skin, the phone too.
// Without it every profile compiles exactly as before (the desktop full, the phone lite). Decided once, like the tier: the
// hooks' source is the program key. The flight log's 'phmat' event says which skin the load compiled.
let AERO_PM_V;
function aeroPlaneMat() {
  if (AERO_PM_V !== undefined) return AERO_PM_V;
  AERO_PM_V = null;
  try {
    const q = (typeof window !== 'undefined' && window.location && window.location.search) || '', m = /[?&]planemat=(full|balanced|lite)(&|$)/.exec(q);
    if (m) AERO_PM_V = m[1];
    else {   // the graphics menu's row (gfx_settings.js planeMat; auto = as before)
      const g = JSON.parse((window.localStorage && window.localStorage.getItem('flydiy.gfx')) || 'null');
      const r = g && g.planeMat; AERO_PM_V = r === 'full' || r === 'balanced' ? r : r === 'simple' ? 'lite' : null;
    }
  } catch (e) {}
  return AERO_PM_V;
}
// PHONE-EDIT-PERF (B, the user 2 Nov: "for the phone ... the materials will be the things hitting it ... disabling the most
// costly ones"): THE PHONE'S MATERIAL TIER. Measured on the user's S20 FE (Adreno 650, the Twin busher on floats, the studio):
// the full skin 9.2 fps; the weathering compiled out 16.7; + the large-scale field (aeroField: 3 x 4-octave musgrave a
// fragment) 23.5; + the structure grammar (aeroStructure: members, tapes, laps, rivets) 30 solid (p90 34 ms). The paint, the
// decals and registration, the detail sheet, the lights, the IBL and the clear coat stay. On the phone profile only, decided
// once at the first compile (a page is one tier: the hooks' toString stays the program key); ?phmat=full or localStorage
// flydiy.phoneMat = 'full' keeps the full skin on a phone. The desktop compiles exactly as before
let AERO_LITE_V = null;
function aeroLite() {
  if (AERO_LITE_V !== null) return AERO_LITE_V;
  AERO_LITE_V = false;
  try {
    const W = typeof window !== 'undefined' ? window : null, pm = aeroPlaneMat();
    if (pm) AERO_LITE_V = pm === 'lite';   // C18: the test switch wins on any profile
    else if (W && W.PROFILE && W.PROFILE.name === 'phone') {
      const q = (W.location && W.location.search) || '', m = /[?&]phmat=(full|lite)(&|$)/.exec(q);
      const pref = (() => { try { return W.localStorage && W.localStorage.getItem('flydiy.phoneMat'); } catch (e) { return null; } })();
      AERO_LITE_V = m ? m[1] === 'lite' : pref !== 'full';
    }
    if (W) { W.AERO_LITE = AERO_LITE_V; if (W.FLIGHT_REC && W.FLIGHT_REC.event) W.FLIGHT_REC.event('phmat', null, AERO_LITE_V ? 'lite' : pm === 'balanced' ? 'balanced' : 'full'); }
  } catch (e) {}
  return AERO_LITE_V;
}
// the lite tier's two cuts in the skin's fragment text (the calls' own lines, AERO_SURFACE_FS)
function aeroLiteFS(fs) {
  return fs.replace('vec3 aeroSN = aeroStructure(aeroM, aeroRA);', 'vec3 aeroSN = vec3(0.0, 0.0, 1.0);')
    .replace(/aeroField\(aeroFC, aeroDF, aeroFR\);/g, '');
}
function aeroSharedU(THREE) {
  if (AERO_DEC) return AERO_DEC;
  const z4 = () => Array.from({ length: AERO_MAXD },
    () => new THREE.Vector4(0, 0, 0, 0));
  AERO_DEC = aeroSharedU0(THREE, z4);
  aeroLabGains(THREE);           // the saved gains, once the block exists
  return AERO_DEC;
}
// CANOPY-CRACKS: the crack sheet's stand-in, one texel of no crack (R 255: as far as the sheet reads; G 255: never arrives)
let AERO_CRACK_NONE = null;
function aeroCrackNone(THREE) {
  if (AERO_CRACK_NONE) return AERO_CRACK_NONE;
  const t = new THREE.DataTexture(new Uint8Array([255, 255, 128, 0]), 1, 1, THREE.RGBAFormat);
  t.needsUpdate = true;
  return (AERO_CRACK_NONE = t);
}
function aeroSharedU0(THREE, z4) {
  return ({
    tAtlas: { value: aeroAtlas(THREE) },
    uDecN:  { value: 0 },
    uDecA:  { value: z4() },     // xy centre (sL, sC) m, zw half-size m
    uDecB:  { value: z4() },     // atlas rect u0 v0 du dv
    // w: MIRRORS ON THE FAR FLANK (G162). 0 is what every decal did before —
    // the along-body axis is negated over there so a REGISTRATION reads
    // left-to-right from both sides. 1 keeps the physical direction, which is
    // what PAINT wants: a two-tone that rises aft must rise aft from both
    // sides, and mirroring it makes it rise aft on one flank and fore on the
    // other. Zero is the old behaviour, so nothing that existed changes.
    // LIVERY-10 (10 Dec): THREE VEC4 A SLOT, NOT FIVE. The switches (the mirror above, G108's mode and one flag per
    // surface class, G212's distance field, the one side) were eight floats holding eleven bits. They are one whole
    // number in uDecC.w now, the metallic share in its fraction (aeroDecPack / aeroDecUnpack below). G108 kept them
    // apart because bit tests in GLSL ES 1.0 were pow / mod; r186 compiles ES 3.00, where they are integer shifts.
    uDecC:  { value: z4() },     // x rot, y roughness delta, z opacity, w the switches + metal / 2
    // WORLD -> CRAFT: metres, x lateral, y aft, z up. SHARED, because it is a
    // fact about the AEROPLANE and not about any one material — the same
    // reason the decal list is shared.
    uCraftInv: { value: new THREE.Matrix4() },
    // G3623 (DMG-GLASS): THE IMPACT MARKS ON THE GLAZING, in craft space (src/viewer/dmg_glass.js: where the frame hit a
    // pane). SHARED for the reason uCraftInv is: a mark is a fact about the aeroplane flown, gated in the glass shader to
    // fragments within its reach of its point and facing its normal - another aeroplane's glass is metres off in this
    // frame and never shows it. uCrackN the marks in use (0: the block is skipped), P xyz the point + w the severity,
    // Q xyz the pane's normal + w the seed
    uCrackN: { value: 0 },
    uCrackP: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 0, 0)) },
    uCrackQ: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 1, 0)) },
    // CANOPY-CRACKS (12 Nov): the crack sheet (dmg_glass.js SHEET_*; app.js binds the flown aeroplane's own at the flight's
    // start) - until then a texel of no crack (R: far, G: never arrives), so a sampler is always bound and nothing shows;
    // uCrackMat which sheet it is (0 acrylic, 1 laminated: the whitened core's size)
    tCrack: { value: aeroCrackNone(THREE) },
    uCrackMat: { value: 0 },
    uInset: { value: 0.02 },
    // THE WEATHERING (G345, src/viewer/aeroweather.js). uWear carries the
    // FOUR MACROS now — x age, y flight, z bush, w rain — and the module
    // owns it, with the layers, the palette, the sources and the grunge
    // sheet, all spread in here so one write reaches every material. G70's
    // two field-space streak sources are gone: the plumes and the wheels are
    // craft-space sources in that block. Without the module (a bench that
    // does not load it) uWear still exists, and nothing reads it but the LE
    // wash-out.
    ...(aeroWx() ? aeroWx().aeroWxSharedU(THREE)
                 : { uWear: { value: new THREE.Vector4(0, 0, 0, 0) } }),
    // THE DISPLAY GAINS (G206), and there are THREE because one was the
    // waffle. uGGain was a single x4 over every gradient the grammar summed,
    // justified for the TAPE (a 0.6 deg slope is invisible and a real tape
    // has a pinked lip a Gaussian lacks) and applied, unjustified, to the
    // SAG and the DISH, which were declared as real dimensions and then
    // quadrupled — a 2.5 mm slack read as a 10 mm quilt. x = tape /
    // members / fasteners / seams, y = sag and dish, z = the large-scale
    // field. Shared, so the lab's one write reaches every material.
    uGain:  { value: new THREE.Vector3(AERO_GAIN_DEF.x, AERO_GAIN_DEF.y,
                                       AERO_GAIN_DEF.z) },
    // ...and the WING AND TAIL'S OWN (G206.3, the user: "we need it separate
    // for the body and the wing"). Picked in the shader by the surface class
    // in uG5.w, so one material serves both and nothing is rebuilt.
    uGainW: { value: new THREE.Vector3(AERO_GAIN_DEF.wx, AERO_GAIN_DEF.wy,
                                       AERO_GAIN_DEF.wz) },
    // THE CABIN'S DARKNESS (G206.1): x = how much of the light an inside
    // fragment loses, already times the aeroplane's glazing coverage
    uCabin: { value: new THREE.Vector4(AERO_CABIN_DEF, 0, 0, 0) },
    // THE FOOTWELL (G272): the dark under the dashboard, as one box in craft
    // space. A: x lateral half-width (m), y the dash's aft lip (along, aft
    // positive), z the cover's height (up) = the dash's bottom lip, w the
    // floor. B: x strength (0 = no footwell on this aeroplane), y the
    // lateral fade, z the run aft of the lip at cover height, w the run aft
    // of the lip on the floor. See AERO_CABIN_FS.
    uFootA: { value: new THREE.Vector4(0, 0, 0, 0) },
    uFootB: { value: new THREE.Vector4(0, AERO_FOOT.fade, AERO_FOOT.runTop, AERO_FOOT.runFloor) },
    // THE HOLES IN THE PLATE (G279): up to two discs cut out of the
    // instrument facia in the shader — xyz the centre in craft space, w the
    // radius (0 = none). A material with uHoleOk (the facia's) discards
    // inside them; the attitude ball sits behind, in its can. See aeroSetHoles.
    uHole: { value: [new THREE.Vector4(0, 0, 0, 0), new THREE.Vector4(0, 0, 0, 0)] },
  });
}
const aeroDecUniforms = aeroSharedU;    // the name G69 wrote it under

// ---------------------------------------------------------------------------
// THE WEAR (G70) — one dial, and every placement derived
// ---------------------------------------------------------------------------
// The user's ruling, in their own words: "wear 0.0 factory fresh / 0.4 flown:
// exhaust streak, boot scuffs at the root, tyre grime / 1.0 weathered:
// chalked paint, oil weep under the cowl, alloy dulled". ONE number, and
// WHERE it lands is computed from the aeroplane rather than authored — the
// same discipline as the structure grammar, and for the same reason: a
// hand-placed smudge is decoration, and decoration does not survive the
// aeroplane changing shape under it.
//
// FOUR THINGS HAPPEN, and each is a real mechanism rather than a filter:
//   GRIME settles in the valleys of the microsurface and nowhere else, which
//     is why a weave gets visibly dirty and a polished spinner does not.
//     It is read from the detail sheet's own height channel, so it costs no
//     extra fetch and it is automatically the right size for the material.
//   CHALKING is sun damage, so it is on UPWARD-FACING surfaces only: paint
//     oxidises pale and matte, which is the opposite of dirt and the reason
//     an old aeroplane reads as tired rather than merely dark.
//   METAL DULLS. Oxide and dirt are dielectrics, so metalness falls — this
//     is what stops a weathered bare-alloy cowl looking chrome-plated.
//   STREAKS run from SOURCES. Two, both measured: the exhaust exit and the
//     wheel that throws water and mud up the belly. They live in the surface
//     field, so they are on the fuselage and the flying surfaces only —
//     which is where you actually see them, and where a metric coordinate to
//     run them along exists at all.
// The hardware (gear, engine, cowl, cabin) takes the first three: it has no
// field to run a streak along, and an engine's own filth is the exhaust
// finish's `wearK`, which ages it faster than the airframe it hangs on.
// G345: a SHIM. The one dial meant "flown and aged together", which is the
// two macros age and flight; the sources are aeroweather's now. Kept so an
// older caller still moves the aeroplane, and so the name survives in the
// exports the gates read.
function aeroSetWear(THREE, o) {
  aeroSharedU(THREE);
  const w = Math.max(0, Math.min(1, (o && o.amount) || 0));
  if (aeroWx()) aeroWx().aeroWxSetMacro(THREE, { age: w, flight: w });
}

// THE LIST IS THE STATE. Callers hand over what the aeroplane wears; this
// writes it into the shared uniforms and every material sees it at once.
//   { page, sL, sC, w, h, rot, rough, opacity, on, mode }
//
//   on:   which SURFACE CLASSES it lands on — {body, wing, tail}, any subset.
//         It replaced a `target` scalar (0 fuselage / 1 flying surfaces /
//         2 both) that could not say "the body AND the tail but not the
//         wing", which is the one grouping the user asked for: "the fuselage
//         projection and the fin projection should be one... the wing and the
//         slabs another, fully independent one".
//   mode: 'field' — metres along and around the body, the G66 surface field.
//                   Right on a fuselage, where a marking must wrap.
//         'side'  — an ORTHOGRAPHIC projection through the craft, in the
//                   (along, up) plane. The projector G69's own gap list has
//                   owed since it landed.
//         'plan'  — the same, in the (lateral, along) plane: a stripe across
//                   both wings is one continuous thing.
const AERO_DEC_MODE = { field: 0, side: 1, plan: 2, part: 3 };   // WS-615: 3 'on the part' (the 2-bit mode's free value)
// WHERE THE AEROPLANE IS, as one matrix. The caller hands over the transform
// of the craft's own root; this inverts it and folds in the axis convention,
// so the shader gets metres in a frame it can rely on and no layer has to
// agree with any other about units or origin — which they do not.
let _craftP = null, _craftInv = null;   // REVIEW 2026-10-04: scratch, not two allocations a frame (made on first use: node harnesses load this file before THREE exists)
function aeroSetCraft(THREE, rootMatrixWorld, axes) {
  const U = aeroDecUniforms(THREE);
  const a = axes || {};
  const lat = a.lateral || 'x', along = a.along || 'z', up = a.up || 'y';
  const sgn = a.aft === false ? 1 : -1;
  const row = (ax, k) => (ax === 'x' ? [k, 0, 0] : ax === 'y' ? [0, k, 0] : [0, 0, k]);
  const r0 = row(lat, 1), r1 = row(along, sgn), r2 = row(up, 1);
  const P = _craftP || (_craftP = new THREE.Matrix4());
  P.set(r0[0], r0[1], r0[2], 0,
        r1[0], r1[1], r1[2], 0,
        r2[0], r2[1], r2[2], 0,
        0, 0, 0, 1);
  const inv = (_craftInv || (_craftInv = new THREE.Matrix4())).identity();
  if (rootMatrixWorld) inv.copy(rootMatrixWorld).invert();
  U.uCraftInv.value.copy(P).multiply(inv);
}
// WS-105 (the user 29 Nov: "a bigger black section below the glazing in the world than in the editor. Ensure the
// rotation is well taken into account, and all other parameters"): THE FLOWN MODEL'S CRAFT MAP, model -> craft. The
// garage reads the livery in the cage MOUNT's frame (x lateral, z forward, y up); a flown / parked model's vertices are
// mount-local carried by the bake's own map, the payload's cageM (row-major: -> (-z, y, x) -> the G54.2 / G337 basis,
// a turn and a shear), so the garage's frame on a model is P(the cage's axes) x cageM^-1. Every reader of a model's
// craft frame takes it from here: the flown bake's atlas, the parked bake's and each parked placement (app.js poseModel
// roots aeroSetCraft at model.grp x cageM, the same map). A payload with no cageM keeps the plain model axes (x aft,
// y up, z left) - the old map, which is this one exactly when the basis is square.
function aeroCraftOfModel(THREE, cageM, out) {
  const M = out || new THREE.Matrix4();
  if (Array.isArray(cageM) && cageM.length === 16 && cageM.every(Number.isFinite)) {
    const C = new THREE.Matrix4().set(...cageM);
    if (Math.abs(C.determinant()) > 1e-9) {
      const P = new THREE.Matrix4().set(1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1);   // aeroSetCraft's P for { lateral x, along z, aft, up y }
      return M.copy(P).multiply(C.invert());
    }
  }
  return M.set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1);
}
// ===========================================================================
// THE MARKINGS OF A GIVEN AEROPLANE, from its spec (G160).
// ===========================================================================
// THE BUG THIS EXISTS TO FIX, in the user's own words: "the registration did
// not make it in-game intact, my settings affected only the garage." It was
// exactly that, and the save was never the broken half — a build file carries
// `finish.decals` and the user's Cub carries a placed one (regH 0.6, regL 3.15,
// regC 0.14). What carried it onto an aeroplane was `applyDecals` in
// _cage_ui.js, and _cage_ui.js is the EDITOR: it is bundled into the editor's
// scripts, it runs when a slider moves, and nothing on the flight side has ever
// called it. So the markings existed, were saved, were reloaded — and were
// painted on only while you were looking at the aeroplane in the garage.
//
// ONE KEEPER FOR THE TRANSLATION. The obvious repair is to build the same list
// again on the flight side, and that is the repair this file refuses: two
// implementations of "what does `finish.decals` mean" is precisely how the
// registration ends up in one place in the garage and 30 cm further aft in
// flight. `aeroDecalsFor` is the only thing that turns a placement into a decal
// list. The editor calls it with its live working state so an un-saved slider
// still previews; the flight calls it with the spec merged over the defaults.
//
// AND THE DEFAULTS LIVE HERE for the same reason. `finish.decals` stores
// DEVIATIONS, so a deviation needs something to deviate from, and that
// something has to be reachable from both bundles — the editor's copy was not.
const AERO_DEC_DEF = {
  reg: null,              // filled from the spec's own meta on first build
  regH: 0.30,             // 300 mm is the legal marking height in most places
  regL: 2.10, regC: 0.28, // metres aft of the firewall, metres above the waist
  regTarget: 0,           // 0 fuselage, 1 flying surfaces, 2 both, 3 body+tail
  regMode: 0,             // 0 field, 1 box side view, 2 box plan view
  regRot: 0,
  regCol: null,                   // null follows spec.paint.trim (G113.4)
  // LIVERY-5: no keyline any more (the user: "get rid of the outline, because that one looks bad in every
  // circumstance") - an old save's keyline rows are read by nothing
  regMetal: 0,                    // G215: metal flake in the marking
  regW: 0.96, regLock: 1,         // locked: width follows height at the aspect
  regFont: 0,                     // an index into AERO_DEC_FONTS
  // LIVERY-TEXT (9 Nov, the user: "registration is just a dedicated text field"): the registration takes a text piece's
  // controls - a face of AERO_TXT_FACES (null: the old row regFont, drawn exactly as before), bold, italic, the slant,
  // an outline (null: none - a new key: LIVERY-5 retired the old keyline, whose rows stay unread) and the side it is on
  // (0 both, 1 the left (port), 2 the right (starboard))
  regFace: null, regB: 1, regI: 0, regSl: 0, regLine: null, regSide: 0, regLineW: null,   // (WS-054: the outline's width x; null = 1, as before)
  // CARBON-CUB-LIVERY (the user 16 Nov: "that option for the drop shadow effect they use as an outline"): THE DROP
  // SHADOW - the registration drawn a second time on its own page (AERO_REG_SHADOW_PAGE) in the shadow's colour, a
  // whole glyph each, set down and to the reader's right by fractions of the letters' height and laid UNDER them. Off
  // by default: every saved aeroplane wears what it wore. (Not the outline: an outline in the letters' own page shares
  // their texels, and a two-colour edge in one page is what drew as blocks.)
  regShd: 0, regShdCol: null, regShdX: 0.06, regShdY: 0.08,   // null colour = AERO_REG_SHADOW_DEF
  // G2829 (STOL-WING-2, the user 27 Oct: "put a large registration on the wing top as well"): THE SAME MARKING A
  // SECOND TIME, on the wing - the registration's own page (its text, colour, font), its own height and place, read
  // in the plan view; off unless a build asks
  wregOn: 0, wregH: 0.55, wregL: 2.6, wregC: 0.5, wregRot: 0, wregMode: 2,   // plan: L across the span, C fore / aft, radians
  // G208.2: WHERE THE CERTIFICATION STICKERS ARE WORN — a place (an index
  // into stickers.js's STICKER_PLACES: the rear fuselage, the cabin side,
  // the fin, the nose, the wing) plus fine tuning off that place's own
  // station, the roundel's size and turn, and whether they show at all.
  // In the decal block so they ride `finish.decals` like every marking —
  // cosmetic, so moving them never withdraws the certificate they picture.
  // THE FIN IS WHERE THEY GO (2026-09-11, the user: "stick them on the fin,
  // that's about the only part all planes share, and it's nice, flat and
  // visible"). Place 3 in STICKER_PLACES; the rear fuselage (0) was the first
  // cut and it is the one panel a pod, a rod boom or a twin boom may not have.
  // WS-071 (the user, 30 Nov: the leftmost clipped, "too much spacing between them ... options to move them and dispose
  // them better"): stkGap the gap between two (metres; 15 mm), stkRows 0 = the fin's fit picks one, two or three rows
  // (stickers.js stickerFit: never past the fin's edge), 1-3 = that many
  stkOn: 1, stkPlace: 3, stkL: 0, stkC: 0, stkSize: 0.12, stkRot: 0, stkGap: 0.015, stkRows: 0,
  // A9: THE MASTER — the AIRWORTHY roundel, worn when the whole certificate
  // is held, cosmetic like the strip's. WS-071 (the user: "it should be the same size as the other ones ... a little
  // colored logo inside"): 120 mm, its wings coloured, and IN THE STICKER ROW by default (place 5, stickers.js
  // STICKER_MASTER_ROW: the row's first cell, fitted with it). Places 0-4 are the strip's (0 the rear fuselage under the
  // registration, the A9 default at 250 mm).
  mstOn: 1, mstPlace: 5, mstL: 0, mstC: 0, mstSize: 0.12, mstRot: 0,
  // G345.1: THE SPINNER'S SPIRAL — a marking, painted by aeroweather.js in
  // the cone's own frame; null colour = white; hand 0 / 1
  spiralOn: 0, spiralCol: null, spiralHand: 0, spiralPitch: 0.10, spiralW: 0.30,
};
const AERO_DEC_ON = [
  { body: 1 },                        // 0 the fuselage
  { wing: 1, tail: 1 },               // 1 the flying surfaces
  { body: 1, wing: 1, tail: 1 },      // 2 both
  { body: 1, tail: 1 },               // 3 the body and the tail
  // G2870: one surface on its own — a sunburst FITTED to the flying surfaces
  // would size itself to the wing and leave the fin a corner of it
  { wing: 1 },                        // 4 the wings
  { tail: 1 },                        // 5 the tail
  // 27 Oct (the liveries: a rudder's tricolour, the fin flash): the fin alone, the stabiliser alone - the
  // tailplane is its own surface CLASS (3) since, and `tail` still means both (stab follows tail when unset)
  { tail: 1, stab: 0 },               // 6 the fin
  { stab: 1 },                        // 7 the stabiliser
];
// WS-615 (the user 25 Dec: "The wheel fairings should be able to receive the livery too"): 'part' paints a layer ON A
// PART, in that part's own area (aeroPartBake), so it fits the part and moves with it. Which parts: the slot's class bits
// (AERO_PART_KIND, bit kind-1) - a part-mode layer lands on no fuselage, wing or tail, and they on no part.
const AERO_DEC_MODES = ['field', 'side', 'plan', 'part'];
// ---- LIVERY-TEXT (9 Nov): THE TEXT PIECES ----------------------------------------------------------------------------
// The user's answers (9 Nov, via A0): up to six pieces besides the registration; one line, 24 characters; no curve;
// the livery layer's placement (where it goes, how it is projected, station, height on side, turn); both sides reading
// right, or one side only; an outline offered, off; real bold and italic where the face has them, and a slant. Each
// piece is a distance-field page of its own (8-13: the atlas's free row and a half) drawn by aeroDecalText, the
// registration's own path - so it is as sharp as the registration at any size. Off and empty by default: an aeroplane
// nobody lettered, and every official one, wears what it always wore.
const AERO_TXT_N = 6, AERO_TXT_MAX = 24;
const AERO_TXT_OFFER = 4;        // LIVERY-10: the panel offers four; 5 and 6 are still read, drawn and shown on a build that wears them
const AERO_TXT_PAGES = [8, 9, 10, 11, 12, 13];
// CARBON-CUB-LIVERY: the registration's drop shadow (regShd*) - the atlas's one free page (15 is the stickers'), its
// default colour (a near-black, as a shadow on paint reads), and which way "the reader's right" runs on the +x flank
const AERO_REG_SHADOW_PAGE = 14, AERO_REG_SHADOW_DEF = 0x1c1e22, AERO_REG_SHADOW_AFT = 1;
const AERO_WREG_TURN = Math.PI;   // the wing letters' half turn: tops to the leading edge (aeroDecalsFor, WING-REG TURN)
const AERO_TXT_LDEF = {
  On: 0, Txt: '', Face: 'barlow', B: 1, I: 0, Sl: 0,
  Col: null,                // null follows the paint's trim, as the registration's ink
  Line: null,               // the outline's colour; null = none
  H: 0.25,                  // the letters' height, metres
  L: 1.2, C: 0.0, Rot: 0, Tgt: 0, Mode: 0, Side: 0, Metal: 0,
};
const AERO_TXT_FIELDS = Object.keys(AERO_TXT_LDEF);
for (let i = 1; i <= AERO_TXT_N; i++) for (const k of AERO_TXT_FIELDS) AERO_DEC_DEF['t' + i + k] = AERO_TXT_LDEF[k];
// a piece's text as drawn: one line, 24 characters, nothing that is not a letter on a page
const aeroTxtClean = s => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, AERO_TXT_MAX);

// ===========================================================================
// THE MARKING KIT (G162) — READY-TO-APPLY LIVERY, DRAWN FROM A RECIPE
// ===========================================================================
// The user's ask, in their own words: "ready to apply decals, 2 to 3 colours,
// possible transparency, stripes, dual colour with bended transition (bend
// upwards aft/fore), etc. Possibly several layers, with transparency."
//
// A KIT PATTERN IS A RECIPE, NOT PIXELS, AND THAT IS THE WHOLE POINT. The two
// image channels above cannot reach the flown aeroplane and the file says so:
// `finish.decals` records WHERE a livery image sits and never what it looks
// like, so an imported picture lives exactly as long as the browser tab. A
// pattern is five numbers and three colours; it fits in the spec, it travels
// with the build, and `aeroDecalsFor` redraws it from that recipe on whichever
// side is asking. The kit is therefore the ONLY marking besides the
// registration that survives being saved, sent and flown.
//
// AND IT COSTS NOTHING NEW UNDERNEATH. A pattern is drawn into an atlas page
// and placed by the same eight numbers a registration is placed by — position,
// size, turn, opacity, surface class, projection. No shader branch, no second
// geometry, no unwrap. The only thing that had to grow is AERO_MAXD, because
// three layers plus a registration plus two images is six decals and the
// array held four.
//
// 256 PIXELS A PAGE IS ENOUGH, and the reason is worth writing down because it
// looks as though it should not be. A cheat line stretched 5 m along the body
// samples the page at 20 mm per pixel ALONG — and a stripe has no detail along
// its length. Across, the same page covers the 0.9 m the decal is tall, which
// is 3.5 mm per pixel, and across is where every edge in this kit runs. The
// resolution is in the direction the detail is in. A pattern whose interest
// ran the other way — a row of small badges down the flank — would need a page
// per badge, which is what the image channel is for.
//
// WHY EACH PATTERN CARRIES ITS OWN TWO KNOBS. `chequer` counts squares (2..16)
// and `sweep` measures a fraction of a page (0..0.6); one shared slider range
// cannot serve both, and a knob whose meaning changes silently under a fixed
// label is how a builder ends up with 8 metres of bend. The table declares the
// name, the range and the default, and the panel is generated from it — so a
// new pattern arrives complete with its controls and cannot arrive without
// them.
const AERO_KIT_PAGE0 = 3;        // 0 is the registration; layers 1-3 on pages 3-5 (as they always were)
const AERO_KIT_LAYERS = 10;      // LIVERY-10 (was 5)
// LIVERY-5: layers 4 and 5 take the image channels' old pages 1 and 2 - layers 1-3 do not move, so a page a saved
// build's layer drew on is the page it draws on now (6 is the stickers' strip, 7 the master)
const AERO_KIT_PAGES = [3, 4, 5, 1, 2];
// LIVERY-10: LAYERS 6-10 HAVE NO PAGE OF THEIR OWN (the atlas's sixteen are all spoken for): each takes a page THIS aeroplane
// leaves unused - a text it does not wear, the drop shadow, the stickers, a layer 1-5 that is off. When the pages run out the
// last of them are cut in four cells (as the stickers' page 15), so a layer is drawn smaller and never dropped: ten layers with
// four texts, a shadow and a sticker are six whole pages and one page of four cells. No bigger atlas, no memory. Layers 1-5
// alone are placed exactly as before. Pure arithmetic: [{ page, cell }], cell -1 = the whole page, one for each layer that is on.
function aeroKitPlaces(D) {
  const on = [];
  for (let i = 0; i < AERO_KIT_LAYERS; i++) if (D['m' + (i + 1) + 'On']) on.push(i);
  const own = on.filter(i => i < AERO_KIT_PAGES.length).map(i => AERO_KIT_PAGES[i]);
  if (own.length === on.length) return own.map(page => ({ page, cell: -1 }));
  const used = new Set(own);
  for (let i = 1; i <= AERO_TXT_N; i++)
    if (+D['t' + i + 'On'] && aeroTxtClean(D['t' + i + 'Txt']).trim()) used.add(AERO_TXT_PAGES[i - 1]);
  if (+D.regShd) used.add(AERO_REG_SHADOW_PAGE);
  for (let i = 1; i <= AERO_VINYL_N; i++) if (D['vn' + i + 'On']) used.add(AERO_VINYL_PAGE);
  const pool = own.concat([13, 12, 14, 15, 11, 10, 9, 8, 2, 1, 5, 4, 3].filter(p => !used.has(p)));
  const cut = Math.max(0, Math.ceil((on.length - pool.length) / 3)), whole = pool.length - cut;
  return on.map((_, j) => {
    if (j < whole) return { page: pool[j], cell: -1 };
    const c = j - whole, page = pool[whole + (c >> 2)];
    return page == null ? null : { page, cell: c & 3 };
  });
}
// where a place is on the atlas, in pixels of a side S: the corner and the side
function aeroKitBox(page, cell, S) {
  const N = AERO_ATLAS_N, P = S / N, C = cell >= 0 ? P / 2 : P;
  return { x: (page % N) * P + (cell > 0 ? cell % 2 : 0) * C, y: Math.floor(page / N) * P + (cell > 0 ? cell >> 1 : 0) * C, C };
}
function aeroKitRect(page, cell) {   // atlas uv, flipY once - as aeroPageRect
  const b = aeroKitBox(page, cell, 1);
  return [b.x, 1 - b.y - b.C, b.C, b.C];
}

// THE KIT'S THREE LAYERS (G162), generated rather than written out, because
// forty-eight hand-typed defaults is forty-eight chances for layer 3 to differ
// from layers 1 and 2 in one field nobody notices. Off by default: an
// aeroplane nobody has decorated wears what it always wore.
//
// THE KNOBS DEFAULT TO null AND THAT IS DELIBERATE — null means "this
// pattern's own default", which is the only thing a shared default CAN mean
// when the ranges are 2..16 for one pattern and 0..0.6 for the next.
const AERO_KIT_LDEF = {
  On: 0, Pat: 0,
  A: 0xb42d2d, B: 0xffffff, D: 0x1b3a5c,
  Alp: 1, P: null, Q: null, Metal: 0,
  L: 2.20, C: 0.10, W: 5.00, H: 0.90,
  // THE FIELD FRAME, and the default placement is written in it. `side` is a
  // box projection through the whole craft, so its station is measured from
  // the craft root and not from the firewall: the same 2.2 lands 4.85 m aft in
  // field terms — off the back of a light aeroplane. A layer must be ON the
  // aeroplane the moment it is switched on, which is what "ready to apply"
  // means; decReframe converts the placement for a builder who wants a box.
  Rot: 0, Tgt: 0, Mode: 0, Flip: 0,
  // TOP-DIR (24 Dec, the user: "when projecting from the top ... right now it's perpendicular to the plane, we need a
  // longitudinal option, in the direction of the plane"): 0 ACROSS (the page's length runs span-wise, as every layer saved
  // before this one), 1 ALONG (it runs nose to tail, its left end forward as in the side view). Read only from the top/below
  // (the plan box serves both faces); the side and the field ignore it.
  Dir: 0,
  // G2870 (LIVERY-PATTERNS): two more knobs for the patterns that need four
  // (a gradient's angle + start/middle/end, a sunburst's rays + width +
  // origin), the TRANSPARENT stops as a bit per colour slot (1 = A, 2 = B,
  // 4 = D), and FIT — the layer sized to its target surface by the editor.
  // All absent-means-off, so every build saved before them is unchanged.
  R: null, S: null, Clr: 0, Fit: 0,
  // LIVERY-STROKE (14 Dec, the user's lines that narrow, turn a corner and widen until they swallow the cowl): knobs
  // past the fourth are K4 .. K10 (the stroke takes eleven), and Fx is the typed width formula. Absent-means-default
  // like R and S, so every build saved before them is unchanged (the save door writes deviations only).
  K4: null, K5: null, K6: null, K7: null, K8: null, K9: null, K10: null, Fx: '',
};
const AERO_KIT_FIELDS = Object.keys(AERO_KIT_LDEF);
// the most knobs a pattern may declare, and the layer row each one is stored in (P Q R S, then K4 ..)
const AERO_KIT_KNOBS = 11;
function aeroKitKey(j) { return j < 4 ? 'PQRS'[j] : 'K' + j; }
// THE TRANSPARENT STOP (G2870, the user: "a gradient, where transparent can
// be picked as a color"). A slot whose Clr bit is set hands the draw this
// string instead of a hex, and `aeroKitInk` turns it into an ERASE rather than
// a fill of nothing: on a page that already holds a keyline, a see-through
// band must show the PAINT below the layer, not the keyline drawn under the
// band. In a gradient it is a stop of alpha 0, so the stop fades into
// whatever the section is painted — and a global repaint shows through it
// (A0, 12 Oct: the base colour keeps the patterns; they are markings).
const AERO_KIT_CLEAR = 'clear';
function aeroKitInk(g, c) {
  const t = c === AERO_KIT_CLEAR;
  g.globalCompositeOperation = t ? 'destination-out' : 'source-over';
  g.fillStyle = g.strokeStyle = t ? '#000' : c;
}
// a gradient stop: its own colour, or — transparent — its NEIGHBOUR's colour
// at alpha 0. Never rgba(0,0,0,0): a gradient that interpolates unpremultiplied
// would drag the fade through black on its way to nothing.
function aeroKitStop(o, slot, near) {
  const c = o.rgb[slot], n = o.rgb[near];
  if (!o.clr[slot]) return 'rgb(' + c.join(',') + ')';
  return 'rgba(' + (o.clr[near] ? c : n).join(',') + ',0)';
}
// THE PAGE IS A STRETCHED WINDOW: W metres across, H metres up, drawn square.
// A direction meant in METRES (a gradient's angle, a sunburst's rays) has to
// be pre-squashed by the aspect or a 45-degree ray on a 4 m x 1 m wing lands
// at 76 degrees. `o.asp` is W/H; this returns the page-space unit vector for
// a metric angle (canvas y runs DOWN, the field's across runs UP).
function aeroKitDir(o, a) {
  const x = Math.cos(a) / (o.asp || 1), y = -Math.sin(a);
  const l = Math.hypot(x, y) || 1;
  return [x / l, y / l];
}
// THE LINEAR GRADIENT BOTH FADES USE. The angle is metric (0 = along: nose to
// tail on the body, root to tip on a wing or a fin; 90 = across: up the flank,
// leading edge to trailing edge); start / end are fractions of the page's own
// extent along that direction, so 0..1 is always edge to edge whatever the
// angle and the surface. The gradient's direction is the NORMAL of its
// isolines, and a normal squashes the other way from a ray (x by W/H, not by
// H/W) — the isolines stay square to the metric angle on the aeroplane.
function aeroKitGrad(g, P, o, a, t0, t1) {
  const c = P / 2;
  const ex = Math.cos(a) * (o.asp || 1), ey = -Math.sin(a), el = Math.hypot(ex, ey) || 1;
  const e = [ex / el, ey / el];
  // the page's corners projected on the direction: the full run
  const pr = [[0, 0], [P, 0], [0, P], [P, P]].map(q => (q[0] - c) * e[0] + (q[1] - c) * e[1]);
  const lo = Math.min.apply(null, pr), hi = Math.max.apply(null, pr);
  let s0 = lo + (hi - lo) * t0, s1 = lo + (hi - lo) * t1;
  if (Math.abs(s1 - s0) < 0.5) s1 = s0 + (t1 >= t0 ? 0.5 : -0.5);
  return g.createLinearGradient(c + e[0] * s0, c + e[1] * s0, c + e[0] * s1, c + e[1] * s1);
}
for (let i = 1; i <= AERO_KIT_LAYERS; i++)
  for (const k of AERO_KIT_FIELDS) AERO_DEC_DEF['m' + i + k] = AERO_KIT_LDEF[k];

// LIVERY-STROKE: the stroke's width curves (its fifth knob picks one; 'formula' reads the layer's Fx)
const AERO_STROKE_CURVES = ['linear', 'square root', 'square', 'exponential', 'smooth', 'formula'];

const AERO_KIT = [
  // CANVAS ORIENTATION, once, because every draw below depends on it and it is
  // not obvious: q.x comes from the along-body coordinate and q.y from the
  // around/up one, and the page rect accounts for flipY — so on this canvas
  // LEFT IS FORWARD, RIGHT IS AFT and UP IS UP. Patterns overhang the ends by
  // a couple of pixels on purpose: the decal rect is a window, and a stripe
  // that stops short of it grows a keyline across its end.
  { name: 'cheat line', cn: ['band', 'keyline'],
    help: 'one band with a keyline above and below — the stripe that runs the ' +
          'length of nearly every light aeroplane',
    k: [{ n: 'band width', lo: 0.04, hi: 0.90, st: 0.01, def: 0.26 },
        { n: 'keyline width', lo: 0, hi: 0.40, st: 0.01, def: 0.14 }],
    draw(g, P, o) {
      const h = Math.max(2, o.p * P), y = (P - h) / 2, e = o.q * h * 0.5;
      if (e >= 0.5) { aeroKitInk(g, o.b); g.fillRect(-2, y - e, P + 4, h + 2 * e); }
      aeroKitInk(g, o.a); g.fillRect(-2, y, P + 4, h);
    } },

  { name: 'twin stripe', cn: ['upper band', 'lower band', 'keyline'],
    help: 'two bands and a gap, in two colours over a shared keyline — the ' +
          'second colour is what makes a livery read as a scheme',
    k: [{ n: 'band width', lo: 0.02, hi: 0.40, st: 0.01, def: 0.13 },
        { n: 'gap', lo: 0, hi: 0.50, st: 0.01, def: 0.09 }],
    draw(g, P, o) {
      const h = Math.max(2, o.p * P), gap = o.q * P;
      const top = (P - (2 * h + gap)) / 2;
      const e = Math.min(h * 0.35, Math.max(1, P * 0.014));
      // THE GAP IS A HOLE, NOT A THIRD STRIPE. Drawing one keyline rectangle
      // behind both bands is a line shorter and floods the gap with the
      // keyline colour, which is a solid three-colour block and not a twin
      // stripe at all.
      const band = (y, col) => {
        aeroKitInk(g, o.d); g.fillRect(-2, y - e, P + 4, h + 2 * e);
        aeroKitInk(g, col); g.fillRect(-2, y, P + 4, h);
      };
      band(top, o.a);
      band(top + h + gap, o.b);
    } },

  { name: 'sweep', cn: ['below the line', 'the line'],
    help: 'the two-tone split with a bent transition: everything below the ' +
          'line in one colour, the line rising aft — mirror it to rise fore. ' +
          'Give it enough DEPTH to swallow the belly: the fill stops at the ' +
          'bottom of the layer’s own rectangle, and that edge is a hard one',
    k: [{ n: 'level', lo: 0.05, hi: 0.95, st: 0.01, def: 0.44 },
        { n: 'bend', lo: 0, hi: 0.60, st: 0.01, def: 0.24 }],
    draw(g, P, o) {
      const y0 = (1 - o.p) * P, y1 = y0 - o.q * P;
      // FLAT, THEN RISING — both control points are weighted forward so the
      // line leaves the nose level and lifts over the back half. A straight
      // interpolation between the two heights gives a wedge, which is a racing
      // stripe and not the shape the user asked for.
      const line = () => {
        g.beginPath();
        g.moveTo(-2, y0);
        g.bezierCurveTo(P * 0.46, y0, P * 0.60, y1, P + 2, y1);
      };
      line();
      g.lineTo(P + 2, P + 4); g.lineTo(-2, P + 4); g.closePath();
      aeroKitInk(g, o.a); g.fill();
      g.lineWidth = Math.max(1.5, P * 0.016);
      aeroKitInk(g, o.b);
      line(); g.stroke();
    } },

  { name: 'flash', cn: ['band', 'keyline'],
    help: 'the kinked stripe — every stripe that steps up over the cabin ' +
          '(the Piper Cub\u2019s own lightning bolt is the Cub flash)',
    k: [{ n: 'band width', lo: 0.04, hi: 0.50, st: 0.01, def: 0.16 },
        { n: 'step', lo: 0, hi: 0.60, st: 0.01, def: 0.28 }],
    draw(g, P, o) {
      const w = Math.max(2, o.p * P), s = o.q * P;
      const yA = P * 0.5 + s * 0.5, yB = P * 0.5 - s * 0.5;
      const path = () => {
        g.beginPath();
        g.moveTo(-4, yA); g.lineTo(P * 0.34, yA);
        g.lineTo(P * 0.56, yB); g.lineTo(P + 4, yB);
      };
      g.lineCap = 'butt'; g.lineJoin = 'miter'; g.miterLimit = 8;
      aeroKitInk(g, o.b); g.lineWidth = w + Math.max(2, P * 0.03);
      path(); g.stroke();
      aeroKitInk(g, o.a); g.lineWidth = w;
      path(); g.stroke();
    } },

  // (LIVERY-STROKE, the user 14 Dec: "the max pattern we can get is quite small", then "essentially too few squares.
  // No real reason to limit so low" - along 2..16 -> 2..64, across 1..8 -> 1..64: 64 a page is 8 px a square on
  // potato's 512 px page, the kit's own floor (AERO_PAT_MINPX), 16 px at 1024. The defaults and every saved count
  // are inside the new range, so a saved chequer draws the same)
  { name: 'chequer', cn: ['squares', 'the others'],
    help: 'alternating squares — a rudder, a cowl band, a wing tip, or a fine racing chequer over a whole fuselage',
    k: [{ n: 'along', lo: 2, hi: 64, st: 1, def: 8 },
        { n: 'across', lo: 1, hi: 64, st: 1, def: 2 }],
    draw(g, P, o) {
      const nx = Math.max(1, Math.round(o.p)), ny = Math.max(1, Math.round(o.q));
      const cw = P / nx, ch = P / ny;
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        aeroKitInk(g, ((i + j) & 1) ? o.b : o.a);
        // the half-pixel overlap is not sloppiness: adjacent fills that meet
        // exactly leave an antialiased seam, and a seam through a chequer is
        // a grey grid the builder never asked for
        g.fillRect(i * cw - 0.5, j * ch - 0.5, cw + 1, ch + 1);
      }
    } },
  // ---- G2870, THE USER'S TWO (11 Oct): "a gradient, where transparent can be
  // picked as a color. And a sunburst pattern, especially nice for the fins
  // and wings." Both are aspect-aware (`asp: 1`): an angle or a ray is meant
  // in METRES on the aeroplane, and the page is a square stretched over W x H.
  // FIT (the layer's own flag) sizes that rectangle to the target surface, so
  // 0..1 on a knob is edge to edge of the fin or the wing, whatever its size.
  { name: 'fade', cn: ['from', 'to'], asp: 1,
    help: 'one colour blending into another. Tick TRANSPARENT on either end ' +
          'and it fades into the paint below — a global repaint shows through it',
    k: [{ n: 'angle', lo: -180, hi: 180, st: 5, def: 0 },
        { n: 'start', lo: 0, hi: 1, st: 0.01, def: 0 },
        { n: 'end', lo: 0, hi: 1, st: 0.01, def: 1 }],
    draw(g, P, o) {
      if (o.clr.a && o.clr.b) return;               // nothing to paint
      const gr = aeroKitGrad(g, P, o, o.p * Math.PI / 180, o.q, o.r);
      gr.addColorStop(0, aeroKitStop(o, 'a', 'b'));
      gr.addColorStop(1, aeroKitStop(o, 'b', 'a'));
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = gr; g.fillRect(-2, -2, P + 4, P + 4);
    } },

  { name: 'gradient', cn: ['start', 'middle', 'end'], asp: 1,
    help: 'three stops — any of them TRANSPARENT, so a band can fade in and ' +
          'out of the paint below, or two colours meet through a clear middle',
    k: [{ n: 'angle', lo: -180, hi: 180, st: 5, def: 0 },
        { n: 'start', lo: 0, hi: 1, st: 0.01, def: 0 },
        { n: 'middle', lo: 0.02, hi: 0.98, st: 0.01, def: 0.5 },
        { n: 'end', lo: 0, hi: 1, st: 0.01, def: 1 }],
    draw(g, P, o) {
      if (o.clr.a && o.clr.b && o.clr.d) return;
      const gr = aeroKitGrad(g, P, o, o.p * Math.PI / 180, o.q, o.s);
      gr.addColorStop(0, aeroKitStop(o, 'a', 'b'));
      // a CLEAR middle is two stops at one offset: each side fades out in its
      // own colour, so red-to-clear-to-blue never passes through purple
      if (o.clr.b) {
        gr.addColorStop(o.r, aeroKitStop(o, 'b', 'a'));
        gr.addColorStop(o.r, aeroKitStop(o, 'b', 'd'));
      } else gr.addColorStop(o.r, aeroKitStop(o, 'b', 'b'));
      gr.addColorStop(1, aeroKitStop(o, 'd', 'b'));
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = gr; g.fillRect(-2, -2, P + 4, P + 4);
    } },

  { name: 'sunburst', cn: ['rays', 'between'], asp: 1,
    help: 'rays from one point — the classic fin and wing scheme. The ORIGIN ' +
          'is a fraction of the layer: along 0 is its forward end (a wing or ' +
          'fin ROOT), across 0 its bottom (a leading edge). Tick TRANSPARENT ' +
          'between the rays to let the paint show',
    k: [{ n: 'rays', lo: 3, hi: 48, st: 1, def: 16 },
        { n: 'ray width', lo: 0.1, hi: 0.9, st: 0.01, def: 0.5 },
        { n: 'origin along', lo: 0, hi: 1, st: 0.01, def: 0 },
        { n: 'origin across', lo: 0, hi: 1, st: 0.01, def: 0.5 }],
    draw(g, P, o) {
      const n = Math.max(1, Math.round(o.p)), hw = Math.PI / n * o.q;
      const ox = o.r * P, oy = (1 - o.s) * P, R = 4 * P;
      aeroKitInk(g, o.b); g.fillRect(-2, -2, P + 4, P + 4);
      aeroKitInk(g, o.a);
      g.beginPath();
      // wedges cut in METRES: each edge is a metric angle squashed into the
      // page, so the rays fan evenly on a 9 m wing and a 1 m fin alike
      for (let i = 0; i < n; i++) {
        const a = i * 2 * Math.PI / n;
        const e0 = aeroKitDir(o, a - hw), e1 = aeroKitDir(o, a + hw);
        g.moveTo(ox, oy);
        g.lineTo(ox + e0[0] * R, oy + e0[1] * R);
        g.lineTo(ox + e1[0] * R, oy + e1[1] * R);
        g.closePath();
      }
      g.fill();
    } },
  // ---- THE ROUNDEL (27 Oct, the liveries of the Camel, the Tiger Moth and the Stearman): concentric discs - the
  // RFC's and the RAF's blue / white / red - or the US star (`star` 1: a white five-point star in the blue disc,
  // the red centre on it, the Army Air Corps' 1919-42 insignia). ONE in the middle of the layer (a fuselage side)
  // or TWO at the layer's two ends across (a pair of wings seen in plan: one layer, a roundel on each). Circles in
  // METRES (`asp`): the page is a square stretched over W x H, so each disc is drawn pre-squashed. Polygons, not
  // arcs: GATE SKINMAT's recording context draws paths.
  { name: 'roundel', cn: ['outer', 'ring', 'centre'], asp: 1,
    help: 'national markings: concentric discs, or the US star in its disc. Count 2 puts one at each end of the ' +
          'layer across - set the layer in plan over both wings and each wing gets its own',
    k: [{ n: 'count', lo: 1, hi: 2, st: 1, def: 1 },
        { n: 'ring (of the disc)', lo: 0.3, hi: 0.95, st: 0.01, def: 0.667 },
        { n: 'centre (of the disc)', lo: 0, hi: 0.9, st: 0.01, def: 0.333 },
        { n: 'star', lo: 0, hi: 1, st: 1, def: 0 }],
    draw(g, P, o) {
      const a = o.asp || 1, two = Math.round(o.p) >= 2;
      // the disc's radius in units of the layer's HEIGHT, then in pixels along x and y
      const rh = 0.5 * Math.min(a, two ? 0.5 : 1);
      const rx = rh / a * P, ry = rh * P;
      const disc = (cx, cy, k) => {
        g.beginPath();
        for (let i = 0; i <= 64; i++) {
          const t = i / 64 * 2 * Math.PI, x = cx + Math.cos(t) * rx * k, y = cy + Math.sin(t) * ry * k;
          if (i) g.lineTo(x, y); else g.moveTo(x, y);
        }
        g.closePath(); g.fill();
      };
      const star = (cx, cy, k) => {
        g.beginPath();
        for (let i = 0; i <= 10; i++) {
          const t = -Math.PI / 2 + i * Math.PI / 5, rr = (i & 1) ? 0.382 * k : k;
          const x = cx + Math.cos(t) * rx * rr, y = cy + Math.sin(t) * ry * rr;
          if (i) g.lineTo(x, y); else g.moveTo(x, y);
        }
        g.closePath(); g.fill();
      };
      const at = two ? [[P / 2, ry], [P / 2, P - ry]] : [[P / 2, P / 2]];
      for (const [cx, cy] of at) {
        aeroKitInk(g, o.a); disc(cx, cy, 1);
        aeroKitInk(g, o.b);
        if (Math.round(o.s) >= 1) star(cx, cy, 0.98); else disc(cx, cy, o.q);
        if (o.r > 0.001) { aeroKitInk(g, o.d); disc(cx, cy, o.r); }
      }
    } },
  // ---- THE BANDS (27 Oct): equal bands in one, two or three colours, cycling A, B, D - upright (along the
  // layer: the RFC's blue / white / red rudder, the RAF's fin flash, a banded fuselage) or lying (across: a US
  // Army rudder's red and white). A layer's turn is a small trim (+-0.6 rad): an upright stripe is the pattern's
  // own, as here, not a quarter turn.
  { name: 'bands', cn: ['first', 'second', 'third'],
    help: 'equal bands cycling through one, two or three colours - a tricolour rudder or fin flash (3 colours, 3 ' +
          'bands, upright), striped rudders and banded bodies (2 colours, many bands). Upright bands run fore to aft',
    k: [{ n: 'bands', lo: 1, hi: 64, st: 1, def: 3 },          // (LIVERY-STROKE: 16 -> 64, as the chequer)
        { n: 'colours', lo: 1, hi: 3, st: 1, def: 3 },
        { n: 'lying (across)', lo: 0, hi: 1, st: 1, def: 0 }],
    draw(g, P, o) {
      const n = Math.max(1, Math.round(o.p)), nc = Math.max(1, Math.min(3, Math.round(o.q)));
      const lying = Math.round(o.r) >= 1, w = P / n, cols = [o.a, o.b, o.d];
      for (let i = 0; i < n; i++) {
        aeroKitInk(g, cols[i % nc]);
        if (lying) g.fillRect(-2, i * w - 0.5, P + 4, w + 1);
        else g.fillRect(i * w - 0.5, -2, w + 1, P + 4);
      }
    } },
  // ---- LIVERY-5 (4 Nov), THE PATTERN GENERATOR (the user: "little stars, little dots ... little squares, little
  // triangles ... I wouldn't like these stars to be on a grid pattern. I would rather that they are like on an
  // hexagonal pattern ... or a grid pattern, but with shifted rows"). A shape repeated over a lattice, in METRES
  // (`asp`: the page is a square stretched over W x H, so every shape is drawn pre-squashed and stays round). Size is a
  // fraction of the layer's DEPTH; spacing is centre to centre in sizes. A: the shapes, D: every other row (set it to
  // A for one colour), B: the ground, TRANSPARENT when the pattern is picked (`clr0`). Polygons only (GATE SKINMAT's
  // recording context draws paths). THE FLOOR: no shape is drawn under AERO_PAT_MINPX page pixels across its narrower
  // axis - at 1024 px a page (512 on potato) a smaller one is mush - so a tiny size on a long layer is drawn at the floor
  // instead; and a page holds at most AERO_PAT_MAXN shapes (sizes and spacing scale up together past it).
  { name: 'pattern', cn: ['shapes', 'ground', 'every other row'], asp: 1, clr0: 2,
    help: 'small shapes repeated over the layer: stars, dots, squares, triangles, diamonds, crosses, rings, chevrons, ' +
          'hearts - on a grid, shifted rows, hexagonal (the default), diagonal or a scatter that is the same every ' +
          'time. Size is a fraction of the layer’s depth; the smallest shape drawn is ' + 8 + ' px of the page ' +
          '(1024 px a page, 512 on potato: about 4.7 cm on a 6 m long layer, 9.4 cm on potato) - asked smaller, it is ' +
          'drawn at that floor. The ground starts TRANSPARENT; give every other row the shapes’ colour for one colour',
    k: [{ n: 'shape', lo: 0, hi: 8, st: 1, def: 0,
          o: ['star', 'dot', 'square', 'triangle', 'diamond', 'cross', 'ring', 'chevron', 'heart'] },
        { n: 'layout', lo: 0, hi: 4, st: 1, def: 2, o: ['grid', 'shifted rows', 'hexagonal', 'diagonal', 'scatter'] },
        { n: 'size (of the depth)', lo: 0.02, hi: 0.6, st: 0.01, def: 0.12 },
        { n: 'spacing (in sizes)', lo: 1.1, hi: 6, st: 0.05, def: 2 }],
    draw(g, P, o) {
      const a = o.asp || 1, shape = Math.round(o.p), lay = Math.round(o.q);
      // metres -> page: x in units of the depth runs 0..a, y 0..1; a unit along is P / a pixels, up is P
      const kx = P / a, ky = P;
      let sz = Math.max(o.r, AERO_PAT_MINPX / Math.min(kx, ky));
      let pitch = sz * Math.max(1.1, o.s);
      const est = (a / pitch) * (1 / (pitch * (lay === 2 ? 0.866 : lay === 3 ? 0.707 : 1)));
      if (est > AERO_PAT_MAXN) { const f = Math.sqrt(est / AERO_PAT_MAXN); sz *= f; pitch *= f; }
      const pts = aeroPatLattice(lay, pitch, a);
      aeroKitInk(g, o.b); g.fillRect(-2, -2, P + 4, P + 4);
      for (const odd of [0, 1]) {
        aeroKitInk(g, odd ? o.d : o.a);
        g.beginPath();
        for (const q of pts) if ((q[2] & 1) === odd) aeroPatShape(g, shape, q[0] * kx, q[1] * ky, sz * 0.5 * kx, sz * 0.5 * ky);
        g.fill();
      }
    } },
  // ---- LIVERY-5: TARTAN (the user: "like a Scottish clothes pattern"). A ground in A, a wide band and a thin line in
  // B and a thin line in D, the same sett both ways, the bands translucent so the crossings mix. Square in metres.
  { name: 'tartan', cn: ['ground', 'bands', 'lines'], asp: 1,
    help: 'crossing translucent bands over a ground - a plaid. Repeats count the setts up the layer’s depth',
    k: [{ n: 'repeats (up the depth)', lo: 1, hi: 12, st: 1, def: 3 },
        { n: 'band width (of a sett)', lo: 0.05, hi: 0.5, st: 0.01, def: 0.3 },
        { n: 'line width (of a sett)', lo: 0.01, hi: 0.15, st: 0.01, def: 0.04 }],
    draw(g, P, o) {
      const a = o.asp || 1, n = Math.max(1, Math.round(o.p)), sy = P / n, sx = sy / a;
      const tr = (c, k) => o.clr[c] ? null : 'rgba(' + o.rgb[c].join(',') + ',' + k + ')';
      aeroKitInk(g, o.a); g.fillRect(-2, -2, P + 4, P + 4);
      // the sett: [start, width, colour], fractions of one repeat
      const sett = [[0.1, o.q, 'b'], [0.1 + o.q + 0.12, o.r, 'd'], [0.1 + o.q + 0.24 + o.r, o.r, 'b']];
      g.globalCompositeOperation = 'source-over';
      for (const [t0, w, c] of sett) {
        const st = tr(c, 0.55); if (!st) continue;
        g.fillStyle = st;
        for (let j = -1; j * sy < P + sy; j++) g.fillRect(-2, (j + t0) * sy, P + 4, Math.max(1, w * sy));
        for (let i = -1; i * sx < P + sx; i++) g.fillRect((i + t0) * sx, -2, Math.max(1, w * sx), P + 4);
      }
    } },
  // ---- LIVERY-5: THE FLAG (the user: "implement the flags and have also this option of having the rounded version").
  // A preset (AERO_FLAGS: tiny data - bands, crosses, a canton, a disc, stars - not art), drawn at its own ratio in
  // METRES (`asp`) and centred in the layer, as large as fits; shape: a rectangle, rounded corners, or a disc (the
  // round one: the flag's centre in a circle). Its colours are its own: the layer's wells are hidden (cn empty). On the
  // far flank (noMirror, as every layer) the hoist stays toward the NOSE - the flag reads reversed there, the way a
  // flag is worn on an aeroplane's right side. `fit: 0`: picking it keeps the layer's hand placement.
  { name: 'flag', cn: [], own: 1, asp: 1, fit: 0,
    help: 'a national flag (no coats of arms), its own colours, hoist toward the nose on both sides. As a rectangle, ' +
          'with rounded corners, or a disc',
    k: [{ n: 'flag', lo: 0, hi: 0, st: 1, def: 0, o: [] },
        { n: 'shape', lo: 0, hi: 2, st: 1, def: 0, o: ['rectangle', 'rounded', 'disc'] },
        { n: 'size (of the layer)', lo: 0.2, hi: 1, st: 0.01, def: 1 }],
    draw(g, P, o) {
      const F = AERO_FLAGS[Math.max(0, Math.min(AERO_FLAGS.length - 1, Math.round(o.p)))];
      const a = o.asp || 1, shape = Math.round(o.q), r = F.r || 1.5;
      // the flag's box in depth units (the layer is a x 1), as large as fits, then in pixels
      let fh = Math.min(1, a / r) * o.r, fw = fh * r;
      if (shape === 2) fw = fh = Math.min(fh, fw);                  // the disc: a circle of the flag's height
      const kx = P / a, x0 = (a - fw) / 2 * kx, y0 = (1 - fh) / 2 * P, W = fw * kx, H = fh * P;
      // the flag itself, over its full ratio box (a disc shows its centre)
      const FW = (shape === 2 ? fh * r : fw) * kx, FX = P / 2 - FW / 2;
      aeroFlagDraw(g, F, FX, y0, FW, H);
      // and everything outside the shape erased: the page rect, then the shape wound the other way (a hole)
      if (shape >= 1) {
        g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000';
        g.beginPath();
        g.moveTo(-2, -2); g.lineTo(P + 2, -2); g.lineTo(P + 2, P + 2); g.lineTo(-2, P + 2); g.closePath();
        // the corner's radius in METRES (12 % of the flag's shorter side), then in pixels each way
        const rm = 0.12 * Math.min(fw, fh);
        const pts = aeroRoundRect(x0, y0, W, H, shape === 2 ? W / 2 : rm * kx, shape === 2 ? H / 2 : rm * P);
        for (let i = pts.length - 1; i >= 0; i--) (i === pts.length - 1 ? g.moveTo : g.lineTo).call(g, pts[i][0], pts[i][1]);
        g.closePath(); g.fill();
        g.globalCompositeOperation = 'source-over';
      } else {
        g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000';
        g.fillRect(-2, -2, x0 + 2, P + 4); g.fillRect(x0 + W, -2, P - x0 - W + 2, P + 4);
        g.fillRect(-2, -2, P + 4, y0 + 2); g.fillRect(-2, y0 + H, P + 4, P - y0 - H + 2);
        g.globalCompositeOperation = 'source-over';
      }
    } },

  // CARBON-CUB-LIVERY (the user 16 Nov via A0: the yellow over metallic grey, "with pinstripe sweeps"): THE SWEEP'S OWN
  // LINE REPEATED as up to three stripes under it, the gaps closing up aft. Laid over a sweep layer with the same place,
  // level and bend they run with its line, whatever the aeroplane. Nothing is filled: the paint, or the sweep's colour
  // below, shows between the stripes. A stripe whose colour is transparent is left out (a two-stripe scheme).
  { name: 'sweep stripes', cn: ['first stripe', 'second stripe', 'third stripe'],
    help: 'the sweep’s line repeated as up to three stripes under it, closing up aft. Give it the same place, ' +
          'level and bend as a sweep layer and the stripes run with its line; a transparent colour leaves its stripe out',
    k: [{ n: 'level', lo: 0.05, hi: 0.95, st: 0.01, def: 0.44 },
        { n: 'bend', lo: 0, hi: 0.60, st: 0.01, def: 0.24 },
        { n: 'spacing', lo: 0.01, hi: 0.20, st: 0.005, def: 0.05 },
        { n: 'width', lo: 0.004, hi: 0.08, st: 0.002, def: 0.02 }],
    draw(g, P, o) {
      // the sweep's curve (its draw above), each stripe a spacing further down at the nose and 45 % of it at the tail
      const y0 = (1 - o.p) * P, y1 = y0 - o.q * P, sp = o.r * P, w = Math.max(1, o.s * P);
      const ink = [o.a, o.b, o.d], wk = [1, 0.45, 0.45];
      g.lineCap = 'butt';
      for (let i = 0; i < 3; i++) {
        if (ink[i] === AERO_KIT_CLEAR) continue;
        const d0 = sp * (i + 1), d1 = d0 * 0.45;
        g.beginPath(); g.moveTo(-2, y0 + d0);
        g.bezierCurveTo(P * 0.46, y0 + d0, P * 0.60, y1 + d1, P + 2, y1 + d1);
        g.lineWidth = Math.max(1, w * wk[i]); aeroKitInk(g, ink[i]); g.stroke();
      }
    } },
  // ---- CAR-3 (12 Nov, the user: "adding shapes to the livery editor, particularly the mountain shapes ... with colors
  // which are a little happier"): MOUNTAINS - one to three ranges rising from the layer's bottom edge, the far one
  // tallest and drawn first, each ridge a run of peaks and saddles (seeded: the same every time), rounded at the tops,
  // with finer crags as the roughness rises. A: the near range, B: the middle, D: the far. Above the ridges the page is
  // left empty, so the paint shows. LAST IN THE LIST: a saved layer's pattern is its index (14: after the sweep stripes, 13 - the merge onto master, 22 Nov).
  { name: 'mountains', cn: ['near range', 'middle range', 'far range'],
    help: 'layered mountain ranges rising from the layer’s bottom edge - the near range lowest, the far one tallest ' +
          '(1 to 3 ranges). Peaks count along the layer; height is the far range’s, of the layer’s depth; roughness ' +
          'adds crags to the ridges. Above the ridges the paint shows',
    k: [{ n: 'peaks', lo: 2, hi: 16, st: 1, def: 5 },
        { n: 'height (of the depth)', lo: 0.2, hi: 1, st: 0.01, def: 0.8 },
        { n: 'ranges', lo: 1, hi: 3, st: 1, def: 3 },
        { n: 'roughness', lo: 0, hi: 1, st: 0.01, def: 0.35 }],
    draw(g, P, o) {
      const n = Math.max(2, Math.round(o.p)), H = Math.max(0.05, Math.min(1, o.q || 0.8));
      const nr = Math.max(1, Math.min(3, Math.round(o.r || 3))), rough = Math.max(0, Math.min(1, o.s || 0));
      // a hash, not Math.random: the same layer draws the same ridge on every page and every reload
      const rnd = (i, j, k) => { const x = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return x - Math.floor(x); };
      const cols = [o.d, o.b, o.a].slice(3 - nr);            // far first; one range = the near colour alone
      const tops = [1, 0.72, 0.46].slice(3 - nr);
      for (let j = 0; j < nr; j++) {
        const top = H * tops[j], np = n + j * 2, base = top * 0.42, span = top - base;
        // the ridge: a saddle, a peak, a saddle ... from overhang to overhang
        const pts = [];
        for (let i = -1; i <= np; i++) {
          const xp = (i + 0.5 + (rnd(i, j, 1) - 0.5) * 0.5) / np, xs = (i + 1 + (rnd(i, j, 2) - 0.5) * 0.3) / np;
          pts.push([xp, base + span * (0.55 + 0.45 * rnd(i, j, 3))]);
          pts.push([xs, base + span * (0.05 + 0.3 * rnd(i, j, 4))]);
        }
        // the crags: each slope split, its points pushed up or down by the roughness
        const fine = [];
        for (let i = 0; i + 1 < pts.length; i++) {
          const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
          fine.push([x0, y0]);
          if (rough > 0) for (let k = 1; k < 4; k++) {
            const t = k / 4;
            fine.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + (rnd(i, j, 10 + k) - 0.5) * rough * span * 0.35]);
          }
        }
        fine.push(pts[pts.length - 1]);
        const X = q => q[0] * P, Y = q => P - q[1] * P;
        g.beginPath(); g.moveTo(-2, P + 4); g.lineTo(X(fine[0]), Y(fine[0]));
        // rounded tops: a quadratic through the midpoints, each point its control (sharper as the points crowd)
        for (let i = 1; i + 1 < fine.length; i++) {
          const mx = (X(fine[i]) + X(fine[i + 1])) / 2, my = (Y(fine[i]) + Y(fine[i + 1])) / 2;
          g.quadraticCurveTo(X(fine[i]), Y(fine[i]), mx, my);
        }
        const last = fine[fine.length - 1];
        g.lineTo(X(last), Y(last)); g.lineTo(P + 2, P + 4); g.closePath();
        aeroKitInk(g, cols[j]); g.fill();
      }
      g.globalCompositeOperation = 'source-over';
    } },
  // ---- LIVERY-STROKE (14 Dec, the user: lines like the dual lines that get NARROWER at one end; a line that makes an
  // ANGLE, sharp outside and rounded inside, mirrorable - the fin's base and leading edge at once, or the rudder; a line
  // that gets MUCH WIDER at one end, so it ENGULFS the cowl; a typed width function). ONE pattern answers the four: a
  // centreline across the layer (straight, or one corner), a width profile along it, 1-6 offsets of it. Everything in
  // METRES (`asp`): widths are fractions of the layer's DEPTH, the corner's angle is square on the aeroplane whatever
  // the box. Geometry in aeroStrokeGeom (pure, GATE LIVERYSTROKE), drawn as polygons (GATE SKINMAT's recording context).
  // LAST IN THE LIST: a saved layer's pattern is its index (stroke = 15).
  { name: 'stroke', cn: ['lines', 'every other line'], asp: 1, fit: 0, fx: 1,
    help: 'one to six lines along the layer that can narrow, widen (past a width of 1 the end fills the layer: a ' +
          'line that swallows the cowl) or turn one corner - sharp outside, rounded inside; past 90 degrees it turns ' +
          'back. A rudder’s foot and trailing edge: corner along 0.8, angle about 100. The fin’s base and ' +
          'leading edge: the same with MIRROR on. The width follows a curve, or a formula of t (0 at ' +
          'the start, 1 at the end), e.g. t^3 or sin(pi*t). Every other line takes the second colour',
    k: [{ n: 'lines', lo: 1, hi: 6, st: 1, def: 1 },
        { n: 'gap (of a line’s width)', lo: 0, hi: 3, st: 0.05, def: 0.6, when: v => v[0] >= 1.5 },
        { n: 'start width (of the depth)', lo: 0.005, hi: 1.5, st: 0.005, def: 0.16 },
        { n: 'end width (of the depth)', lo: 0.005, hi: 4, st: 0.005, def: 0.04 },
        { n: 'width curve', lo: 0, hi: AERO_STROKE_CURVES.length - 1, st: 1, def: 0, o: AERO_STROKE_CURVES },
        { n: 'steepness', lo: 0.5, hi: 12, st: 0.1, def: 4, when: v => Math.round(v[4]) === 3 },
        { n: 'start height (of the depth)', lo: 0, hi: 1, st: 0.01, def: 0.5 },
        { n: 'corner angle', lo: -170, hi: 170, st: 1, def: 0 },
        { n: 'corner along', lo: 0, hi: 1, st: 0.01, def: 0.5, when: v => Math.abs(v[7]) >= 0.5 },
        { n: 'inner radius (of the depth)', lo: 0, hi: 1, st: 0.01, def: 0.15, when: v => Math.abs(v[7]) >= 0.5 },
        { n: 'mirror across', lo: 0, hi: 1, st: 1, def: 0, o: ['no', 'yes'] }],
    draw(g, P, o) {
      const G = aeroStrokeGeom(o), kx = P / (o.asp || 1), up = !G.mir;
      for (const ink of ['a', 'b']) {
        const polys = G.polys.filter(q => q.ink === ink);
        if (!polys.length) continue;
        aeroKitInk(g, o[ink]);
        // ONE PATH A COLOUR, EVERY POLYGON WOUND THE SAME WAY: under the nonzero rule the union of a line's strips,
        // fillet and bevel is then one coverage - no antialiased seam where two pieces meet (two separate fills that
        // abut each leave half a pixel: a hairline), and no hole where two oppositely wound pieces overlap
        g.beginPath();
        for (const q of polys) {
          const pts = aeroStrokeArea(q.pts) < 0 ? q.pts.slice().reverse() : q.pts;
          pts.forEach((p, i) => (i ? g.lineTo : g.moveTo).call(g, p[0] * kx, (up ? 1 - p[1] : p[1]) * P));
          g.closePath();
        }
        g.fill();
      }
      g.globalCompositeOperation = 'source-over';
    } },
  // ---- THE SHARK MOUTH (the user's spec, 12 Nov, design note "Shark Mouth Livery"; built 21 Dec): a standard pattern
  // with standard behaviour, the placement free like every other (a cowl, under a radial, a twin's nose). The mouth
  // fills the layer: its tip at the FORWARD end (canvas left), the eye above its front third. PAINT, NOT LETTERING: the
  // kit holds the physical direction on both flanks (noMirror), so it bites forward on each. The look, from the user's
  // example: a black throat with a black outline, a red band of gums along the lower jaw tapering to nothing at the
  // corner and a thin red lining under the upper lip; white teeth raked aft with a slight backward curve, largest at
  // the front, each a little different (a FIXED seed: the same plane always shows the same teeth); a squinting white
  // eye, no eyebrow, its pupil looking where the knob says. Colours: the kit's three slots (A the throat, outline,
  // pupil and lid; B the gums and lining; D the teeth and the eye). Size: the P-40's, 2.10 m tip to corner and a 0.70 m
  // opening, set when the pattern is picked (`pick`), the layer then sized and moved by hand like any other.
  // Polygons only (GATE SKINMAT's recording context draws moveTo / lineTo / fill), every length in metres (`asp`).
  { name: 'shark mouth', cn: ['throat and outline', 'gums', 'teeth and eye'], asp: 1, fit: 0,
    pick: { A: 0x141210, B: 0xc23a2b, D: 0xfbfaf6, Clr: 0, W: 2.20, H: 1.18 },
    help: 'a warbird’s shark mouth and eye: the mouth fills the layer, its tip forward, and bites forward on both ' +
          'flanks. Picked, it comes at a P-40’s size (2.2 m long) in black, red and white - size and place it like ' +
          'any layer. Teeth length scales every tooth; look turns the eye (0 forward, 90 up)',
    k: [{ n: 'teeth length', lo: 0.3, hi: 2, st: 0.05, def: 1 },
        { n: 'look direction (degrees, 0 forward, 90 up)', lo: -180, hi: 180, st: 5, def: 0 },
        { n: 'mouth opening (of the height)', lo: 0.2, hi: 0.8, st: 0.01, def: 0.59 },
        { n: 'mouth length (of the length)', lo: 0.3, hi: 0.97, st: 0.01, def: 0.95 },
        { n: 'eye position (along the mouth)', lo: 0, hi: 0.9, st: 0.01, def: 0.3 }],
    draw(g, P, o) { aeroSharkDraw(g, P, o); } },

  // THE CUB FLASH (the user 24 Dec, the J-3's lightning bolt; aeroCubFlashGeom): one colour, black when picked, at a
  // Cub's size (the cowl's back edge to the tail, 5.2 m; the bolt's height, 0.27 m) - placed and sized like any layer
  { name: 'Cub flash', cn: ['bolt', 'keyline'], asp: 1, fit: 0,
    // placed as well as sized (24 Dec, the first stills): the field frame, its front edge on the firewall (L = half its 5.2 m) and
    // at a Cub's registration height (C -0.18 m, under the cabin windows: higher, the bolt falls on the glass, which takes no paint)
    pick: { A: 0x141210, B: 0xfbfaf6, Clr: 0, W: 5.2, H: 0.27, Mode: 0, L: 2.6, C: -0.18 },
    help: 'the Piper Cub\u2019s lightning bolt: a thin spear from the cowl, one sharp tooth pointing down, then the ' +
          'stripe to the tail - on both flanks, the spear forward on each. Picked, it comes black at a Cub\u2019s size ' +
          '(5.2 m long), just under the windows. Bolt length sets spear and tooth; the stripe\u2019s tail ' +
          'follows the layer\u2019s length. A keyline (off by default, as on the J-3) rings the whole bolt in the second colour; give the layer a little more height with it, or the page edge trims it at the stripe\u2019s top and the tooth\u2019s point',
    k: [{ n: 'stripe width (of the height)', lo: 0.15, hi: 0.6, st: 0.01, def: 0.40 },
        { n: 'bolt length (spear tip to tooth, of the height)', lo: 1, hi: 5, st: 0.05, def: 2.2 },
        { n: 'drop toward the tail (of the height)', lo: -1, hi: 1, st: 0.01, def: 0 },
        { n: 'keyline (of the height, 0 = none)', lo: 0, hi: 0.15, st: 0.005, def: 0 }],
    draw(g, P, o) { aeroCubFlashDraw(g, P, o); } },
];

// ---- THE CUB FLASH (AERO_KIT 'Cub flash', the user 24 Dec: "to finish the cub once and for all, I need this livery, the
// flash, or the lighting bolt"). The classic J-3 bolt, measured off the user's photo (its outline traced from the dark
// pixels, in units of the stripe's width w): a thin SPEAR from the cowl's back edge, its top edge level 1.22-1.27 w under
// the stripe's top, its bottom edge falling 0.207 w a w aft to the TOOTH's point (5.35 w aft of the spear's tip, 2.34 w
// down); the STRIPE starts 2.9 w aft of the tip, its forward end leaning forward at the top (it reaches the spear 0.8 w aft
// and 1.27 w down), and runs straight to the tail; the NOTCH climbs from the tooth's point to the stripe's bottom edge at
// 1.59 w aft (1.5 down for 1 along). One polygon, one colour. Worked in METRES-OVER-HEIGHT like the shark mouth: the
// layer is 1 high and `a` long, X forward (0) to aft (a), Y up; the bolt fills the height (3 % top and bottom), the
// knobs are fractions of the height so a longer or shorter layer only moves the stripe's tail, never the bolt. Every
// kit layer holds one physical direction on both flanks (noMirror), so the tooth points down on each and the spear
// leads from the cowl on each
function aeroCubFlashGeom(o) {
  const k = o.k || [];
  const kv = (j, d) => (k[j] == null || !isFinite(+k[j]) ? d : +k[j]);
  const a = o.asp || 1;
  const w = Math.max(0.15, Math.min(0.6, kv(0, 0.40)));      // the stripe's width, of the height
  const Lb = Math.max(1, Math.min(5, kv(1, 2.2)));            // the spear's tip to the tooth's point, of the height
  const drop = Math.max(-1, Math.min(1, kv(2, 0)));           // the stripe's fall toward the tail, of the height
  const top = 0.97, D = 0.94;                                  // the stripe's top; the tooth's point D below it
  const u = Lb / 5.35, x0 = 0.02;                              // along: one photo w of length; the spear's tip
  const X = t => x0 + t * u;
  const yS = t => D * t / 2.34;                                // down from the stripe's top, the photo's spear and tooth
  const xC = X(2.9), xEnd = a + 0.02, sl = drop / Math.max(1e-6, xEnd - xC);
  const fall = x => (x > xC ? (x - xC) * sl : 0);              // the stripe's own fall aft of its forward end
  const T = [X(5.35), top - D];
  const pts = [
    [x0, top - yS(1.22)],                                      // the spear's tip
    [X(3.7), top - yS(1.27)],                                  // the spear's top meets the stripe's forward end
    [xC, top],                                                 // the stripe's forward top corner
    [xEnd, top - drop],                                        // the tail
    [xEnd, top - drop - w],
    [X(4.49), top - w - fall(X(4.49))],                        // the notch's top, on the stripe's bottom edge
    T,                                                         // the tooth's point
  ];
  const kl = Math.max(0, Math.min(0.15, kv(3, 0)));
  return { a, w, D, top, pts, tip: pts[0], tooth: T, notch: pts[5], corner: pts[2], kl, ring: kl > 0 ? aeroPolyGrow(pts, kl, 3) : null };
}
// A POLYGON GROWN BY e (the keyline's outer edge): every edge pushed out by e, each corner the meeting of its two pushed
// edges (a mitre), the mitre held to `cap` times e - the spear's tip and the tooth are needles, and an unheld mitre there
// would run a keyline spike a metre past the bolt. Outward is read off the polygon's own winding (its signed area).
function aeroPolyGrow(pts, e, cap) {
  const n = pts.length; let ar = 0;
  for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; ar += p[0] * q[1] - q[0] * p[1]; }
  const s = ar >= 0 ? 1 : -1, nrm = (p, q) => { const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1; return [s * dy / l, -s * dx / l]; };
  return pts.map((p, i) => {
    const a = nrm(pts[(i + n - 1) % n], p), b = nrm(p, pts[(i + 1) % n]), d = 1 + a[0] * b[0] + a[1] * b[1];
    let mx = (a[0] + b[0]) / Math.max(d, 1e-6), my = (a[1] + b[1]) / Math.max(d, 1e-6); const m = Math.hypot(mx, my);
    if (m > cap) { mx *= cap / m; my *= cap / m; }
    return [p[0] + e * mx, p[1] + e * my];
  });
}
function aeroCubFlashDraw(g, P, o) {
  const G = aeroCubFlashGeom(o), kx = P / G.a;
  const fill = (pts, c) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo : g.moveTo).call(g, p[0] * kx, (1 - p[1]) * P)); g.closePath(); aeroKitInk(g, c); g.fill(); };
  if (G.ring) fill(G.ring, o.b);   // the keyline under the bolt: what shows is the ring
  fill(G.pts, o.a);
}

// ---- THE SHARK MOUTH'S DRAW (AERO_KIT 'shark mouth'). Worked in METRES-OVER-HEIGHT: the layer is 1 high and `a` (its
// aspect, W / H) long; X runs forward (0) to aft (a), Y up from the bottom; a point lands on the page at
// (X / a * P, (1 - Y) * P). Every shape below is a polygon, so the recording context of GATE SKINMAT sees it all.
const AERO_SHARK_TEETH = [11, 10];   // upper, lower (kept inside: the user's five knobs do not include them)
const AERO_SHARK_SEED = 1937;        // fixed: the same plane always shows the same teeth
function aeroSharkGeom(o) {
  const k = o.k || [];
  const kv = (j, d) => (k[j] == null || !isFinite(+k[j]) ? d : +k[j]);
  const a = o.asp || 1;
  const teeth = Math.max(0.3, Math.min(2, kv(0, 1)));
  const look = kv(1, 0) * Math.PI / 180;
  const op = Math.max(0.2, Math.min(0.8, kv(2, 0.59)));                  // the opening, of the height
  const Lm = Math.max(0.3, Math.min(0.97, kv(3, 0.95))) * a;             // the mouth's length, tip to corner
  const eyeAt = Math.max(0, Math.min(0.9, kv(4, 0.3)));
  const x0 = 0.03 * a + 0.08 * op;                                        // the tip (room for the front's bow)
  const vLow = 0.02 + 0.045 * op, vUp = vLow + op;                        // the jaw's and the lip's front points
  const X = t => x0 + t * Lm;
  // THE LIPS, fitted to the example: the upper lip falls 0.65 of the opening to the corner, slowly then faster; the
  // lower jaw bulges forward and down, then rises to the corner (0.35 t^2 - 0.4 t (1-t)^2.5, of the opening)
  const yU = t => vUp - 0.65 * op * Math.pow(t, 1.6);
  const yL = t => vLow + op * (0.35 * t * t - 0.4 * t * Math.pow(1 - t, 2.5));
  const N = 40, line = (lo, hi, f) => { const r = []; for (let i = 0; i <= N; i++) { const t = lo + (hi - lo) * i / N; r.push([X(t), f(t)]); } return r; };
  const bow = 0.075 * op, wOut = 0.02 * op;                                // the front edge's bow forward; the outline
  const front = []; for (let i = 1; i < N; i++) { const s = i / N; front.push([x0 - bow * Math.sin(Math.PI * s), vLow + (vUp - vLow) * s]); }
  const throat = line(0, 1, yU).concat(line(0, 1, yL).reverse(), front);
  // the gums along the lower jaw (0.17 of the opening at the front, nothing at the corner) and the lining under the
  // upper lip (0.05 to 0.01), each set in from the edge by the outline so the black shows round the mouth
  const gumTop = t => yL(t) + wOut + 0.17 * op * (1 - t);
  const linBot = t => yU(t) - wOut - op * (0.05 - 0.04 * t);
  const gums = line(0, 0.985, t => yL(t) + wOut).concat(line(0, 0.985, gumTop).reverse());
  const lining = line(0, 0.985, t => yU(t) - wOut).concat(line(0, 0.985, linBot).reverse());
  // THE TEETH: raked aft with a slight backward curve, front ones largest; each a little different (seeded)
  let sd = AERO_SHARK_SEED;
  const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  const out = [];
  const row = (n, base, sgn, len0, len1) => {
    const t0 = 0.035, t1 = 0.93, step = (t1 - t0) / n;
    for (let i = 0; i < n; i++) {
      const jw = 0.85 + 0.2 * rnd(), jl = 0.88 + 0.24 * rnd();
      const tm = t0 + (i + 0.5) * step, hw = 0.5 * step * 0.86 * jw;
      const ta = tm - hw, tb = tm + hw;
      const gap = Math.max(0, linBot(tm) - gumTop(tm));                  // the open mouth at this tooth
      const want = (len0 + (len1 - len0) * (i / Math.max(1, n - 1))) * op * teeth * jl;
      const len = Math.min(want, gap * (sgn < 0 ? 0.62 : 0.5));          // never through the other row
      const A0 = [X(ta), base(ta)], B0 = [X(tb), base(tb)];
      const rake = 0.45 * len, tip = [X(tm) + rake, base(tm) + sgn * len];
      const cv = [];                                                       // the front edge: a curve swept aft
      for (let j = 0; j <= 6; j++) {
        const u = j / 6, c = [(A0[0] + tip[0]) / 2 - 0.25 * rake, (A0[1] + tip[1]) / 2];
        cv.push([(1 - u) * (1 - u) * A0[0] + 2 * u * (1 - u) * c[0] + u * u * tip[0],
                 (1 - u) * (1 - u) * A0[1] + 2 * u * (1 - u) * c[1] + u * u * tip[1]]);
      }
      cv.push(B0);
      out.push(cv);
    }
  };
  row(AERO_SHARK_TEETH[0], linBot, -1, 0.40, 0.11);
  row(AERO_SHARK_TEETH[1], gumTop, +1, 0.27, 0.07);
  // THE EYE: an almond 0.25 of the mouth long, its middle `eyeAt` of the length back from the tip and 0.41 of the
  // opening above the lip's front; squinted - the top lid nearly flat, dropping toward the front - no eyebrow
  const le = 0.25 * Lm, ex = X(eyeAt), ey = vUp + 0.41 * op;
  const top = u => 0.107 * le * u + 0.034 * le * Math.sin(Math.PI * u);   // u 0 the front corner, 1 the rear
  const bot = u => 0.107 * le * u - 0.13 * le * Math.sin(Math.PI * Math.pow(u, 0.85));
  const EX = u => ex - le / 2 + u * le, EY = f => (u => ey - 0.03 * le + f(u));
  const eyeLine = (f, d) => { const r = []; for (let i = 0; i <= N; i++) { const u = i / N; r.push([EX(u), EY(f)(u) + d]); } return r; };
  const ow = 0.015 * op;
  const eyeRim = eyeLine(top, ow).concat(eyeLine(bot, -ow).reverse());
  const eyeWhite = eyeLine(top, 0).concat(eyeLine(bot, 0).reverse());
  // the pupil looks where the knob says, held inside the almond (its points clamped between the lids)
  const pr = 0.10 * le, pcx = ex - Math.cos(look) * 0.2 * le, pcy = ey - 0.01 * le + Math.sin(look) * 0.035 * le;
  const pupil = [];
  for (let i = 0; i < 48; i++) {
    const t = i / 48 * 2 * Math.PI;
    let x = pcx + Math.cos(t) * pr, y = pcy + Math.sin(t) * pr;
    const u = Math.max(0, Math.min(1, (x - (ex - le / 2)) / le));
    x = EX(u); const hi = EY(top)(u), lo = EY(bot)(u);
    pupil.push([x, Math.max(lo, Math.min(hi, y))]);
  }
  const lid = eyeLine(top, 0.045 * op).concat(eyeLine(top, -0.004 * op).reverse());
  return { a, throat, gums, lining, teeth: out, eyeRim, eyeWhite, pupil, lid, x0, Lm, op, vLow, vUp, ex, ey, le, pcx, pcy };
}
function aeroSharkDraw(g, P, o) {
  const G = aeroSharkGeom(o), kx = P / G.a;
  const poly = pts => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo : g.moveTo).call(g, p[0] * kx, (1 - p[1]) * P)); g.closePath(); g.fill(); };
  // THE OUTLINE IS THE THROAT'S OWN INK: the throat is filled black, and the gums and the lining are set in from its
  // edge, so the black runs round the mouth with no stroke (a stroke on this stretched page would be wider one way)
  aeroKitInk(g, o.a); poly(G.throat);
  aeroKitInk(g, o.b); poly(G.gums); poly(G.lining);
  aeroKitInk(g, o.d); for (const t of G.teeth) poly(t);
  aeroKitInk(g, o.a); poly(G.eyeRim);
  aeroKitInk(g, o.d); poly(G.eyeWhite);
  aeroKitInk(g, o.a); poly(G.pupil); poly(G.lid);
  g.globalCompositeOperation = 'source-over';
}

// ---- LIVERY-STROKE: the width formula, a tiny WHITELISTED parser ----------------------------------------------------
// NEVER eval, never new Function: the text is tokenised against a fixed list (numbers, t, pi, e, + - * / ^, ( ) , and
// nine functions), parsed by recursive descent into a tree of plain closures, and refused whole on anything else - a
// word off the list (constructor, this, alert ...), a dot outside a number, a quote, a bracket, = or ;. Bounded: 64
// characters, 48 nodes, 12 deep. A refused formula draws the linear curve and the panel says why.
const AERO_FX_MAXLEN = 64, AERO_FX_MAXNODES = 48, AERO_FX_MAXDEPTH = 12;
const AERO_FX_FN = Object.freeze(Object.assign(Object.create(null), {
  sqrt: [1, Math.sqrt], exp: [1, Math.exp], sin: [1, Math.sin], cos: [1, Math.cos], log: [1, Math.log],
  abs: [1, Math.abs], pow: [2, Math.pow], min: [2, Math.min], max: [2, Math.max],
}));
const AERO_FX_CONST = Object.freeze(Object.assign(Object.create(null), { pi: Math.PI, e: Math.E }));
function aeroFxParse(src) {
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const bad = m => ({ ok: false, err: m });
  src = String(src == null ? '' : src);
  if (!src.trim()) return bad('empty');
  if (src.length > AERO_FX_MAXLEN) return bad('longer than ' + AERO_FX_MAXLEN + ' characters');
  const toks = [], re = /\s*(?:((?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)|([A-Za-z]+)|([-+*/^(),]))/y;
  let i = 0;
  while (i < src.length) {
    if (!src.slice(i).trim()) break;
    re.lastIndex = i;
    const m = re.exec(src);
    if (!m) return bad('not understood: ' + src.slice(i).trim().slice(0, 8));
    i = re.lastIndex;
    if (m[1] != null) toks.push({ k: 'n', v: +m[1] });
    else if (m[2] != null) {
      const id = m[2].toLowerCase();
      if (id === 't') toks.push({ k: 't' });
      else if (own(AERO_FX_CONST, id)) toks.push({ k: 'n', v: AERO_FX_CONST[id] });
      else if (own(AERO_FX_FN, id)) toks.push({ k: 'f', v: id });
      else return bad('not understood: ' + m[2]);
    } else toks.push({ k: m[3] });
  }
  let p = 0, nodes = 0;
  const peek = () => toks[p] ? toks[p].k : null;
  const node = (fn, d) => {
    if (++nodes > AERO_FX_MAXNODES) throw 'too long (more than ' + AERO_FX_MAXNODES + ' parts)';
    if (d > AERO_FX_MAXDEPTH) throw 'nested too deep';
    return fn;
  };
  const want = k => { if (peek() !== k) throw (p < toks.length ? 'expected ' + k : 'unfinished'); p++; };
  let expr = null;
  const atom = d => {
    const tk = toks[p];
    if (!tk) throw 'unfinished';
    if (tk.k === 'n') { p++; const v = tk.v; return node(() => v, d); }
    if (tk.k === 't') { p++; return node(t => t, d); }
    if (tk.k === '(') { p++; const x = expr(d + 1); want(')'); return x; }
    if (tk.k === 'f') {
      p++; const [n, fn] = AERO_FX_FN[tk.v];
      want('(');
      const a = expr(d + 1);
      if (n === 2) { want(','); const b = expr(d + 1); want(')'); return node(t => fn(a(t), b(t)), d); }
      want(')'); return node(t => fn(a(t)), d);
    }
    throw 'not understood: ' + tk.k;
  };
  const unary = d => {
    if (peek() === '-') { p++; const x = unary(d + 1); return node(t => -x(t), d); }
    if (peek() === '+') { p++; return unary(d + 1); }
    const a = atom(d);
    if (peek() === '^') { p++; const b = unary(d + 1); return node(t => Math.pow(a(t), b(t)), d); }
    return a;
  };
  const term = d => {
    let a = unary(d);
    while (peek() === '*' || peek() === '/') {
      const op = toks[p++].k, x = a, b = unary(d);
      a = node(op === '*' ? t => x(t) * b(t) : t => x(t) / b(t), d);
    }
    return a;
  };
  expr = d => {
    if (d > AERO_FX_MAXDEPTH) throw 'nested too deep';
    let a = term(d);
    while (peek() === '+' || peek() === '-') {
      const op = toks[p++].k, x = a, b = term(d);
      a = node(op === '+' ? t => x(t) + b(t) : t => x(t) - b(t), d);
    }
    return a;
  };
  let root;
  try {
    root = expr(0);
    if (p < toks.length) throw 'not understood: ' + toks[p].k;
  } catch (e) { return bad(typeof e === 'string' ? e : 'not understood'); }
  return { ok: true, nodes, f: t => { const v = root(t); return typeof v === 'number' && isFinite(v) ? v : 0; } };
}

// ---- LIVERY-STROKE: the geometry -------------------------------------------------------------------------------------
const AERO_STROKE_N = 64;          // samples a leg
const AERO_STROKE_ARC = 16;        // segments in an inner fillet
const AERO_STROKE_MITRE = 6;       // a mitre longer than this many half-widths is bevelled (turns past ~160 deg)
const AERO_STROKE_WMAX = 6;        // the widest a line draws, in depths
// a polygon's signed area (the draw winds them all one way)
function aeroStrokeArea(p) {
  let A = 0;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) A += (p[j][0] - p[i][0]) * (p[j][1] + p[i][1]);
  return A / 2;
}
// the width curve f(t), 0..1 -> mostly 0..1 (a formula is NOT normalised: sin(pi*t) is a bulge)
function aeroStrokeCurve(kind, steep, fx) {
  if (kind === 1) return t => Math.sqrt(t);
  if (kind === 2) return t => t * t;
  if (kind === 3) { const k = Math.max(0.5, +steep || 4), d = Math.exp(k) - 1; return t => (Math.exp(k * t) - 1) / d; }
  if (kind === 4) return t => t * t * (3 - 2 * t);
  if (kind === 5) { const r = aeroFxParse(fx); if (r.ok) return r.f; }
  return t => t;
}
// THE POLYGONS, in the layer's metric frame: x 0..a along (a = W / H, 0 the forward end), y 0..1 up (0 the bottom);
// `mir` is the across mirror, applied at the draw. Each line is a UNION of fills in its one colour (the page is opaque
// ink, the layer's opacity is the shader's - overlaps leave no seam): leg 1's strip, leg 2's strip, both cut on the
// corner's BISECTOR (so every edge meets its twin there - the outside comes out sharp, a mitre, for free), a bevel
// wedge past the mitre cap, and on the inside a FILLET: the notch between the two inner edges filled up to an arc of
// the inner radius tangent to both. The fillet is held clear of the next line's sharp corner and of the legs' ends.
function aeroStrokeGeom(o) {
  const a = o.asp || 1, K = o.k || [];
  const kn = (j, d) => (K[j] == null || K[j] !== K[j]) ? d : +K[j];
  const n = Math.max(1, Math.min(6, Math.round(kn(0, 1)))), gap = Math.max(0, kn(1, 0.6));
  const w0 = kn(2, 0.16), w1 = kn(3, 0.04);
  const f = aeroStrokeCurve(Math.round(kn(4, 0)), kn(5, 4), o.fx);
  const W = t => { const v = w0 + (w1 - w0) * f(Math.max(0, Math.min(1, t)));
    return (typeof v === 'number' && isFinite(v)) ? Math.max(0, Math.min(AERO_STROKE_WMAX, v)) : 0; };
  const y0 = kn(6, 0.5), deg = kn(7, 0), turn = Math.abs(deg) >= 0.5;
  const th = deg * Math.PI / 180, cA = Math.max(0, Math.min(1, kn(8, 0.5))), r0 = Math.max(0, kn(9, 0.15));
  const mir = Math.round(kn(10, 0)) >= 1;
  const ov = 0.01 * Math.max(1, a);                     // overhang past the page: the clip trims it
  const dfac = i => (i - (n - 1) / 2) * (1 + gap);       // a line's centre offset, in its own widths
  const ink = i => (i & 1) ? 'b' : 'a';
  const polys = [];
  const sec = (A, d, N, s, o_) => [A[0] + d[0] * s + N[0] * o_, A[1] + d[1] * s + N[1] * o_];
  if (!turn) {
    // straight: one strip each, the full length, t over 0..a
    for (let i = 0; i < n; i++) {
      const L = [], R = [];
      for (let k = 0; k <= AERO_STROKE_N; k++) {
        const x = -ov + (a + 2 * ov) * k / AERO_STROKE_N, w = W(x / a);
        L.push([x, y0 + (dfac(i) + 0.5) * w]); R.push([x, y0 + (dfac(i) - 0.5) * w]);
      }
      polys.push({ ink: ink(i), line: i, part: 'strip', pts: L.concat(R.reverse()) });
    }
    return { polys, mir, turn: false, n, a };
  }
  // the corner and the second leg, to where it leaves the box (plus the end's half-bundle, so a slanted exit of a
  // wide line is not cut square inside the page)
  const C = [cA * a, y0], d1 = [1, 0], N1 = [0, 1], d2 = [Math.cos(th), Math.sin(th)], N2 = [-d2[1], d2[0]];
  const ex = (c, d, lo, hi) => d > 1e-9 ? (hi - c) / d : d < -1e-9 ? (lo - c) / d : Infinity;
  const Lx = Math.max(0, Math.min(ex(C[0], d2[0], -ov, a + ov), ex(C[1], d2[1], -ov, 1 + ov)));
  const L1 = C[0], Lvis = Math.max(1e-6, L1 + Lx);
  const tc = L1 / Lvis, wc = W(tc);
  const hbEnd = W(1) * (n + (n - 1) * gap) / 2;
  const L2 = Lx + hbEnd + ov;
  const sg = th > 0 ? 1 : -1;                            // the inside of the turn: +N (left) for a turn up
  const tn = Math.tan(th / 2);                           // an edge at offset o is cut at L1 - o tn on leg 1, o tn on leg 2
  const bevel = 1 / Math.cos(Math.abs(th) / 2) > AERO_STROKE_MITRE;
  const t1 = s => Math.max(0, Math.min(1, Math.min(s, L1) / Lvis));
  const t2 = s => Math.max(0, Math.min(1, (L1 + Math.max(0, s)) / Lvis));
  const P0 = [-ov, y0];
  for (let i = 0; i < n; i++) {
    const df = dfac(i), oc = e => (df + e) * wc;           // an edge's offset AT the corner (e = +-0.5)
    // leg 1: each edge from the start to its own cut on the bisector (the last sample uses the corner's width, so
    // both legs land on the same point); an outer edge past the mitre cap stops square at the corner instead
    const edge1 = e => {
      const o_ = oc(e), out = sg * o_ < 0, pts = [];
      const sEnd = Math.max(-ov * 0.5, (bevel && out) ? L1 : L1 - o_ * tn);   // a cut behind the start: a stub, not a fold
      for (let k = 0; k <= AERO_STROKE_N; k++) {
        const s = -ov + (sEnd + ov) * k / AERO_STROKE_N;
        const w = k === AERO_STROKE_N ? wc : W(t1(s));
        pts.push(sec(P0, d1, N1, s + ov, (df + e) * w));
      }
      return pts;
    };
    const edge2 = e => {
      const o_ = oc(e), out = sg * o_ < 0, pts = [];
      const sBeg = Math.min(L2 * 0.999, (bevel && out) ? 0 : o_ * tn);
      for (let k = 0; k <= AERO_STROKE_N; k++) {
        const s = sBeg + (L2 - sBeg) * k / AERO_STROKE_N;
        const w = k === 0 ? wc : W(t2(s));
        pts.push(sec(C, d2, N2, s, (df + e) * w));
      }
      return pts;
    };
    const hi1 = edge1(0.5), lo1 = edge1(-0.5), hi2 = edge2(0.5), lo2 = edge2(-0.5);
    polys.push({ ink: ink(i), line: i, part: 'leg1', pts: hi1.concat(lo1.slice().reverse()) });
    polys.push({ ink: ink(i), line: i, part: 'leg2', pts: hi2.concat(lo2.slice().reverse()) });
    // the bevel: the outer edge's two square ends and the inner edge's ends on the two legs (one point, on the
    // bisector, unless a wide hairpin's inner cut fell off a leg's end and was clamped there)
    const eOut = -0.5 * sg, eIn = 0.5 * sg;
    if (bevel && sg * oc(eOut) < 0) {
      const in1 = eIn > 0 ? hi1[hi1.length - 1] : lo1[lo1.length - 1], in2 = eIn > 0 ? hi2[0] : lo2[0];
      polys.push({ ink: ink(i), line: i, part: 'bevel',
                   pts: [in1, sec(C, d1, N1, 0, oc(eOut)), sec(C, d2, N2, 0, oc(eOut)), in2] });
    }
    // the fillet on the inner edge
    // (none where the bevel squared the inner edge off too - a line wholly outside a hairpin: its ends meet in the bevel)
    let r = (bevel && sg * oc(eIn) < 0) ? 0 : r0;
    if (r > 0) {
      const oi = oc(eIn), X = sec(C, d1, N1, -oi * tn, oi);      // the inner edge's corner, on the bisector
      const ta = Math.tan(Math.abs(th) / 2), ca = Math.cos(Math.abs(th) / 2);
      // clear of the next line inward (its outer corner sits gap*wc / cos(th/2) along the bisector from X)
      const j = i + sg;
      if (j >= 0 && j < n && 1 - ca > 1e-9) r = Math.min(r, 0.9 * gap * wc / (1 - ca));
      // and of the legs' ends: the tangent points must stay on the legs
      const room1 = L1 + ov - oi * tn, room2 = L2 - oi * tn;
      const td = Math.min(r * ta, 0.9 * Math.max(0, Math.min(room1, room2)));
      r = ta > 1e-9 ? td / ta : 0;
      if (r > 1e-6) {
        const T1 = [X[0] - d1[0] * td, X[1] - d1[1] * td], T2 = [X[0] + d2[0] * td, X[1] + d2[1] * td];
        let bx = -d1[0] + d2[0], by = -d1[1] + d2[1]; const bl = Math.hypot(bx, by) || 1; bx /= bl; by /= bl;
        const O = [X[0] + bx * r / ca, X[1] + by * r / ca];
        const a1 = Math.atan2(T1[1] - O[1], T1[0] - O[0]);
        let da = Math.atan2(T2[1] - O[1], T2[0] - O[0]) - a1;
        while (da > Math.PI) da -= 2 * Math.PI;
        while (da <= -Math.PI) da += 2 * Math.PI;
        const pts = [X];
        for (let k = 0; k <= AERO_STROKE_ARC; k++) {
          const u = a1 + da * k / AERO_STROKE_ARC;
          pts.push([O[0] + Math.cos(u) * r, O[1] + Math.sin(u) * r]);
        }
        polys.push({ ink: ink(i), line: i, part: 'fillet', pts, r, X, O, T1, T2 });
      }
    }
  }
  return { polys, mir, turn: true, n, a, C, d2, tc, wc, Lvis };
}

// ---- LIVERY-5: the pattern generator's lattice and shapes ----------------------------------------------------------
const AERO_PAT_MINPX = 8;          // the smallest shape a page draws, in page pixels across its narrower axis
const AERO_PAT_MAXN = 6000;        // the most shapes one page holds
// the centres, in depth units over an a x 1 layer, with the row index (for the alternate colour); one ring of
// overhang so the edges are covered. 0 grid, 1 shifted rows, 2 hexagonal, 3 diagonal, 4 scatter (seeded, no random)
function aeroPatLattice(lay, pitch, a) {
  const out = [];
  const dy = lay === 2 || lay === 4 ? pitch * 0.8660254 : lay === 3 ? pitch * 0.7071068 : pitch;
  const dx = lay === 3 ? pitch * 1.4142136 : pitch;
  const shift = lay === 1 || lay === 2 || lay === 3 || lay === 4;
  const h = (i, j, k) => { let x = (i * 374761393 + j * 668265263 + k * 2147483647) | 0;
    x = Math.imul(x ^ (x >>> 13), 1274126177); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
  for (let j = -1; j * dy <= 1 + dy; j++) {
    const off = shift && (j & 1) ? dx / 2 : 0;
    for (let i = -1; i * dx <= a + dx; i++) {
      let x = i * dx + off, y = j * dy;
      if (lay === 4) { x += (h(i, j, 1) - 0.5) * pitch * 0.6; y += (h(i, j, 2) - 0.5) * pitch * 0.6; }
      out.push([x, y, j & 1]);
    }
  }
  return out;
}
// one shape centred at (cx, cy), half-sizes rx (along) and ry (up) in page pixels, added to the current path
function aeroPatShape(g, k, cx, cy, rx, ry) {
  const poly = (pts) => { pts.forEach((q, i) => (i ? g.lineTo : g.moveTo).call(g, cx + q[0] * rx, cy + q[1] * ry)); g.closePath(); };
  const circ = (r, n, rev) => { const p = []; for (let i = 0; i < n; i++) { const t = (rev ? -1 : 1) * i / n * 2 * Math.PI; p.push([Math.cos(t) * r, Math.sin(t) * r]); } return p; };
  if (k === 0) { const p = []; for (let i = 0; i < 10; i++) { const t = -Math.PI / 2 + i * Math.PI / 5, r = (i & 1) ? 0.382 : 1; p.push([Math.cos(t) * r, Math.sin(t) * r]); } poly(p); }
  else if (k === 1) poly(circ(1, 24));
  else if (k === 2) poly([[-0.8, -0.8], [0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]]);
  else if (k === 3) poly([[0, -1], [0.866, 0.5], [-0.866, 0.5]]);
  else if (k === 4) poly([[0, -1], [0.75, 0], [0, 1], [-0.75, 0]]);
  else if (k === 5) poly([[-0.3, -1], [0.3, -1], [0.3, -0.3], [1, -0.3], [1, 0.3], [0.3, 0.3], [0.3, 1], [-0.3, 1], [-0.3, 0.3], [-1, 0.3], [-1, -0.3], [-0.3, -0.3]]);
  else if (k === 6) { poly(circ(1, 24)); poly(circ(0.6, 24, 1)); }
  else if (k === 7) poly([[-1, -0.2], [0, -0.9], [1, -0.2], [1, 0.35], [0, -0.35], [-1, 0.35]]);
  else {   // the heart: two lobes and a point, as a polygon
    const p = [];
    for (let i = 0; i <= 32; i++) { const t = i / 32 * 2 * Math.PI;
      const x = 16 * Math.pow(Math.sin(t), 3), y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      p.push([x / 17, -y / 17 - 0.1]); }
    poly(p);
  }
}
// a rounded rectangle as a polygon (radii in pixels; W/2, H/2 makes the ellipse that the disc is)
function aeroRoundRect(x, y, W, H, rx, ry) {
  const p = [], n = 10;
  const c = [[x + W - rx, y + ry, -Math.PI / 2], [x + W - rx, y + H - ry, 0], [x + rx, y + H - ry, Math.PI / 2], [x + rx, y + ry, Math.PI]];
  for (const [cx, cy, t0] of c) for (let i = 0; i <= n; i++) { const t = t0 + i / n * Math.PI / 2; p.push([cx + Math.cos(t) * rx, cy + Math.sin(t) * ry]); }
  return p;
}

// ---- LIVERY-5: THE FLAGS. A preset is data for a small composer, never pixels: `r` the ratio (w / h, 1.5 unless
// said), then elements in order, each in fractions of the flag (x 0 the HOIST, y 0 the top):
//   h: [colours]        horizontal bands, equal          v: [colours]   vertical bands, equal
//   hw: [[c, w], ...]   horizontal bands, weighted        nordic: [c, x, w]  a cross off-centre toward the hoist
//   cross: [c, w]       a centred cross (w of the height) canton: [c, w, h]  the upper hoist rectangle
//   disc: [c, x, y, r]  a disc (r of the height)          stars: [c, ...]   five-point stars, see aeroFlagDraw
//   saltire: [c, w]     the diagonals                     
const AERO_FLAGS = [
  { n: 'France', v: ['#002654', '#ffffff', '#ce1126'] },
  { n: 'Germany', r: 5 / 3, h: ['#000000', '#dd0000', '#ffce00'] },
  { n: 'Italy', v: ['#009246', '#ffffff', '#ce2b37'] },
  { n: 'Ireland', r: 2, v: ['#169b62', '#ffffff', '#ff883e'] },
  { n: 'Belgium', r: 15 / 13, v: ['#000000', '#fdda24', '#ef3340'] },
  { n: 'Netherlands', h: ['#ae1c28', '#ffffff', '#21468b'] },
  { n: 'Austria', h: ['#c8102e', '#ffffff', '#c8102e'] },
  { n: 'Poland', r: 8 / 5, h: ['#ffffff', '#dc143c'] },
  { n: 'Norway', r: 22 / 16, bg: '#ba0c2f', nordic: [['#ffffff', 8 / 22, 4 / 16], ['#00205b', 8 / 22, 2 / 16]] },
  { n: 'Sweden', r: 16 / 10, bg: '#006aa7', nordic: [['#fecc00', 6.5 / 16, 2 / 10]] },
  { n: 'Denmark', r: 37 / 28, bg: '#c8102e', nordic: [['#ffffff', 15 / 37, 4 / 28]] },
  { n: 'Finland', r: 18 / 11, bg: '#ffffff', nordic: [['#002f6c', 6.5 / 18, 3 / 11]] },
  { n: 'Iceland', r: 25 / 18, bg: '#02529c', nordic: [['#ffffff', 9 / 25, 4 / 18], ['#dc1e35', 9 / 25, 2 / 18]] },
  { n: 'Switzerland', r: 1, bg: '#da291c', cross: ['#ffffff', 6 / 32, 20 / 32] },
  { n: 'Greece', r: 1.5, hw: [['#0d5eaf', 1], ['#ffffff', 1], ['#0d5eaf', 1], ['#ffffff', 1], ['#0d5eaf', 1], ['#ffffff', 1], ['#0d5eaf', 1], ['#ffffff', 1], ['#0d5eaf', 1]],
    canton: ['#0d5eaf', 10 / 27, 5 / 9], ccross: ['#ffffff', 2 / 10] },
  { n: 'Japan', bg: '#ffffff', disc: ['#bc002d', 0.5, 0.5, 0.3] },
  { n: 'USA', r: 1.9, hw: Array.from({ length: 13 }, (_, i) => [i & 1 ? '#ffffff' : '#b22234', 1]),
    canton: ['#3c3b6e', 0.76 / 1.9, 7 / 13], stars: ['#ffffff', 'usa'] },
  { n: 'UK', r: 2, bg: '#012169', saltire: [['#ffffff', 0.2], ['#c8102e', 0.0667]], cross: ['#ffffff', 1 / 3, 9], cross2: ['#c8102e', 1 / 5] },
  { n: 'Big Dipper', r: 1.41, bg: '#0f204b', stars: ['#ffb612', 'alaska'] },   // (the shown name a fictional one - GATE NAMES; the row's place, which a save keeps, and its star pattern unchanged)
  { n: 'Ukraine', h: ['#0057b7', '#ffd700'] },
  { n: 'Estonia', r: 11 / 7, h: ['#0072ce', '#000000', '#ffffff'] },
  { n: 'Lithuania', r: 5 / 3, h: ['#fdb913', '#006a44', '#c1272d'] },
  { n: 'Bangladesh', r: 5 / 3, bg: '#006a4e', disc: ['#f42a41', 0.45, 0.5, 0.4] },
];
// a five-point star centred at (cx, cy), outer radius R (pixels), point up
function aeroStar5(g, cx, cy, R) {
  for (let i = 0; i < 10; i++) { const t = -Math.PI / 2 + i * Math.PI / 5, r = (i & 1) ? R * 0.382 : R;
    (i ? g.lineTo : g.moveTo).call(g, cx + Math.cos(t) * r, cy + Math.sin(t) * r); }
  g.closePath();
}
function aeroFlagDraw(g, F, X, Y, W, H) {
  g.globalCompositeOperation = 'source-over';
  const rect = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(X + x * W - 0.5, Y + y * H - 0.5, w * W + 1, h * H + 1); };
  if (F.bg) rect(F.bg, 0, 0, 1, 1);
  const bands = (L, hor) => { const tot = L.reduce((s, b) => s + b[1], 0); let t = 0;
    for (const [c, w] of L) { if (hor) rect(c, 0, t / tot, 1, w / tot); else rect(c, t / tot, 0, w / tot, 1); t += w; } };
  if (F.h) bands(F.h.map(c => [c, 1]), true);
  if (F.v) bands(F.v.map(c => [c, 1]), false);
  if (F.hw) bands(F.hw, true);
  if (F.saltire) for (const [c, w] of F.saltire) {
    // the two diagonals as quads, w a fraction of the height
    const t = w * H / 2, d = Math.hypot(W, H), ux = W / d, uy = H / d, nx = -uy * t, ny = ux * t;
    g.fillStyle = c;
    for (const [x0, y0, x1, y1] of [[X, Y, X + W, Y + H], [X, Y + H, X + W, Y]]) {
      const sx = (y1 > y0 ? 1 : -1);
      g.beginPath(); g.moveTo(x0 + nx, y0 + ny * sx); g.lineTo(x1 + nx, y1 + ny * sx); g.lineTo(x1 - nx, y1 - ny * sx); g.lineTo(x0 - nx, y0 - ny * sx); g.closePath(); g.fill();
    }
  }
  if (F.nordic) for (const [c, x, w] of F.nordic) { const ww = w * H / W;
    rect(c, x - ww / 2, 0, ww, 1); rect(c, 0, 0.5 - w / 2, 1, w); }
  if (F.cross) { const [c, w, len] = F.cross, ww = w * H / W;
    if (len && len < 1) { const lw = len * H / W; rect(c, 0.5 - ww / 2, 0.5 - len / 2, ww, len); rect(c, 0.5 - lw / 2, 0.5 - w / 2, lw, w); }
    else { rect(c, 0.5 - ww / 2, 0, ww, 1); rect(c, 0, 0.5 - w / 2, 1, w); } }
  if (F.cross2) { const [c, w] = F.cross2, ww = w * H / W; rect(c, 0.5 - ww / 2, 0, ww, 1); rect(c, 0, 0.5 - w / 2, 1, w); }
  if (F.canton) { const [c, cw, ch] = F.canton; rect(c, 0, 0, cw, ch);
    if (F.ccross) { const [cc, w] = F.ccross, ww = w * ch * H / W;
      rect(cc, cw / 2 - ww / 2, 0, ww, ch); rect(cc, 0, ch / 2 - w * ch / 2, cw, w * ch); } }
  if (F.disc) { const [c, x, y, r] = F.disc; g.fillStyle = c; g.beginPath();
    for (let i = 0; i < 48; i++) { const t = i / 48 * 2 * Math.PI; (i ? g.lineTo : g.moveTo).call(g, X + x * W + Math.cos(t) * r * H, Y + y * H + Math.sin(t) * r * H); }
    g.closePath(); g.fill(); }
  if (F.stars) { const [c, kind] = F.stars; g.fillStyle = c; g.beginPath();
    if (kind === 'usa') {          // 50 stars: 9 rows alternating 6 and 5 in the canton
      const cw = F.canton[1] * W, ch = F.canton[2] * H, R = 0.0616 * H / 2 * 1.0;
      for (let row = 0; row < 9; row++) { const n = row & 1 ? 5 : 6;
        for (let i = 0; i < n; i++) aeroStar5(g, X + cw * ((row & 1 ? 2 : 1) + 2 * i) / 12, Y + ch * (row + 1) / 10, R); }
    } else {                       // the Big Dipper and Polaris (hoist to the left)
      const S = [[0.07, 0.69], [0.19, 0.72], [0.29, 0.63], [0.37, 0.53], [0.49, 0.58], [0.53, 0.43], [0.43, 0.37], [0.85, 0.18]];
      S.forEach(([x, y], i) => aeroStar5(g, X + x * W, Y + y * H, (i === 7 ? 0.09 : 0.065) * H));
    }
    g.fill(); }
}

// the flag's preset knob runs over the table, and names its rows (LIVERY-5)
{ const fl = AERO_KIT.find(k => k.name === 'flag');
  if (fl) { fl.k[0].hi = AERO_FLAGS.length - 1; fl.k[0].o = AERO_FLAGS.map(f => f.n); } }

// A KNOB IS CLAMPED TO ITS OWN PATTERN'S RANGE, and an unset one takes that
// pattern's default rather than zero. Unset is the normal state: switching
// pattern CLEARS both knobs, because 8 squares and a 0.08 bend are not the
// same number wearing different labels.
function aeroKitKnob(pat, j, v) {
  const k = pat && pat.k && pat.k[j];
  if (!k) return 0;
  const x = (v == null || v === '') ? k.def : +v;
  return Math.max(k.lo, Math.min(k.hi, x !== x ? k.def : x));
}

// THE LAYERS OF A PLACEMENT, resolved and nothing drawn — so the arithmetic
// that decides which page a layer owns, what its knobs mean and where it lands
// can be proven in node, where there is no canvas. The draw is the half that
// needs one, and it is separate for exactly that reason.
// TOP-DIR: is this kit layer projected from the top (or below) AND set to run along the aeroplane? The one test the layer list and
// the panel's fit share.
function aeroKitAlong(D, q) {
  return AERO_DEC_MODES[Math.max(0, Math.min(2, +D[q + 'Mode'] || 0))] === 'plan' && Math.round(+D[q + 'Dir'] || 0) === 1 ? 1 : 0;
}
function aeroKitLayers(D) {
  const out = [];
  if (!D) return out;
  const onOf = t => AERO_DEC_ON[Math.max(0, Math.min(AERO_DEC_ON.length - 1, +t || 0))];
  const modeOf = m => AERO_DEC_MODES[Math.max(0, Math.min(3, +m || 0))];   // WS-615: 3 'part'
  const places = aeroKitPlaces(D); let at = 0;
  const TOPDIR_ALONG = -Math.PI / 2;                       // TOP-DIR: an ALONG layer's quarter turn (see Dir in AERO_KIT_LDEF)
  for (let i = 0; i < AERO_KIT_LAYERS; i++) {
    const q = 'm' + (i + 1);
    if (!D[q + 'On']) continue;
    const spot = places[at++];
    if (!spot) continue;                                  // (no page left at all: ten layers never get here - GATE LIVERY10)
    const pi = Math.max(0, Math.min(AERO_KIT.length - 1,
                 Math.round(+D[q + 'Pat'] || 0)));
    const pat = AERO_KIT[pi], page = spot.page, cell = spot.cell;
    const w = Math.max(0.02, +D[q + 'W'] || 0.02),
          h = Math.max(0.02, +D[q + 'H'] || 0.02);
    out.push({
      page, cell, pat: pi, name: pat.name,
      a: D[q + 'A'], b: D[q + 'B'], d: D[q + 'D'],
      p: aeroKitKnob(pat, 0, D[q + 'P']),
      q: aeroKitKnob(pat, 1, D[q + 'Q']),
      // G2870: the third and fourth knobs (0 where a pattern has none), the
      // transparent stops, and the page's metric aspect — 1 for a pattern
      // that does not read it, so dragging a stripe's length never redraws it
      r: aeroKitKnob(pat, 2, D[q + 'R']),
      s: aeroKitKnob(pat, 3, D[q + 'S']),
      // LIVERY-STROKE: every knob the pattern declares, P Q R S then K4 .., and the width formula (only for a pattern
      // that reads one: a stray Fx on a chequer is not part of its recipe)
      k: (pat.k || []).map((_, j) => aeroKitKnob(pat, j, D[q + aeroKitKey(j)])),
      fx: pat.fx ? String(D[q + 'Fx'] || '').slice(0, AERO_FX_MAXLEN) : '',
      clr: (+D[q + 'Clr'] || 0) & 7,
      asp: pat.asp ? +(w / h).toFixed(3) : 1,
      flip: D[q + 'Flip'] ? 1 : 0,
      place: {
        page, ...(cell >= 0 ? { rect: aeroKitRect(page, cell) } : null),
        sL: +D[q + 'L'] || 0, sC: +D[q + 'C'] || 0,
        w, h,
        // TOP-DIR: from the top, ALONG turns the page a quarter (the builder's own turn still adds); `along` says so to the fit
        ...(aeroKitAlong(D, q) ? { along: 1 } : null),     // (absent when across: an across layer is the very object it was)
        rot: (+D[q + 'Rot'] || 0) + (aeroKitAlong(D, q) ? TOPDIR_ALONG : 0),
        // a painted stripe is paint on paint: smoother than the weave under
        // it, and by less than a registration's ink is
        rough: -0.05,
        // PAINT, NOT LETTERING: hold the physical direction on both flanks.
        // Without this a sweep rises aft on one side of the aeroplane and
        // fore on the other, which is the picture that found the defect.
        noMirror: 1,
        opacity: Math.max(0, Math.min(1,
          D[q + 'Alp'] == null ? 1 : (+D[q + 'Alp'] || 0))),
        metal: +D[q + 'Metal'] || 0,                        // G215
        on: onOf(D[q + 'Tgt']), mode: modeOf(D[q + 'Mode']),
      },
    });
  }
  return out;
}

// REDRAWN ONLY WHEN THE RECIPE CHANGES. Every one of these pages costs a fill
// plus three dilation rounds over 65k pixels, and applyDecals runs on every
// frame of a slider drag — so three layers redrawn unconditionally would put
// a visible lag between the mouse and the picture. The signature is the whole
// recipe, which is the only version of this cache that cannot go stale:
// anything the draw reads is in it.
const AERO_KIT_SIG = {};
// WHAT A DRAW IS HANDED, from a resolved layer — pure, so GATE SKINMAT can
// run every pattern's draw against a recording context in node (G2870).
function aeroKitArgs(L) {
  const hex = v => '#' + ((v == null ? 0 : v) >>> 0).toString(16).padStart(6, '0');
  const rgb = v => { v = (v == null ? 0 : v) >>> 0; return [v >> 16 & 255, v >> 8 & 255, v & 255]; };
  const clr = { a: !!(L.clr & 1), b: !!(L.clr & 2), d: !!(L.clr & 4) };
  return { a: clr.a ? AERO_KIT_CLEAR : hex(L.a), b: clr.b ? AERO_KIT_CLEAR : hex(L.b),
           d: clr.d ? AERO_KIT_CLEAR : hex(L.d), p: L.p, q: L.q,
           r: L.r || 0, s: L.s || 0, asp: L.asp || 1, clr,
           k: L.k || [L.p, L.q, L.r || 0, L.s || 0], fx: L.fx || '',
           rgb: { a: rgb(L.a), b: rgb(L.b), d: rgb(L.d) } };
}
function aeroKitDraw(THREE, L) {
  const t = aeroAtlas(THREE), S = AERO_ATLAS_PX;
  const cell = L.cell >= 0 ? L.cell : -1, key = cell < 0 ? L.page : L.page + '.' + cell;
  aeroPageClaim(L.page, cell < 0 ? 'kit' : 'cells');
  const sig = [L.pat, L.a, L.b, L.d, L.p, L.q, L.flip,
               L.r, L.s, L.clr, L.asp, (L.k || []).slice(4).join(','), L.fx || ''].join('|');
  if (AERO_KIT_SIG[key] === sig) return false;
  AERO_KIT_SIG[key] = sig;
  AERO_PAGE_LAST[key] = { kind: 'kit', args: [THREE, L] };
  const { x: px, y: py, C: P } = aeroKitBox(L.page, cell, S);   // (P: the side it is drawn in, a page or a cell)
  const g = AERO_ATLAS_CV.getContext('2d');
  g.save();
  // CLIPPED, because a pattern overhangs its page on purpose and an overhang
  // that reached the neighbouring page would paint the registration's cell.
  g.beginPath(); g.rect(px, py, P, P); g.clip();
  g.clearRect(px, py, P, P);
  g.translate(px, py);
  // MIRRORED HERE AND NOWHERE ELSE: "bend upwards aft" and "bend upwards
  // fore" are one pattern seen two ways, and a second table row for the
  // mirror is a second thing to keep in step with the first.
  if (L.flip) { g.translate(P, 0); g.scale(-1, 1); }
  AERO_KIT[L.pat].draw(g, P, aeroKitArgs(L));
  g.restore();
  aeroDilate(g, px, py, P, P, Math.round(3 * P / AERO_PAGE_REF));
  t.needsUpdate = true;
  return true;
}

// ===========================================================================
// THE LIVERY STICKERS (LIVERY-STICKERS, 9 Nov 2026) — THE TWELVE ALASKA MARKS
// ===========================================================================
// The user approved twelve vinyl marks (assets-src/stickers: bold logo marks, one colour, no text) and wants them on
// the aeroplanes. A sticker is THE SAME KIND OF PIECE AS THE REGISTRATION and a kit layer, through the same door:
//   - a crisp mask per mark as a DISTANCE FIELD (the registration's G212 field: alpha 0.5 at the edge, the shader's
//     threshold one screen pixel wide at any zoom; `sdf: 2`, the field that is not lettering: floats take it), the ink's
//     own colour under the whole ramp;
//   - ONE colour the player picks (null follows the paint's trim, like the registration's ink);
//   - placed like a livery layer: goes on, projected as, station, height on side, turn (the kit's own rows and the
//     same AERO_DEC_ON / AERO_DEC_MODES), a size (the ink's height in metres; the width follows the mark), and
//   - SIDES: both, the right flank only, the left flank only (the slot's `one` 0 / 2 / 1 - LIVERY-TEXT's code: 1 the +x side, 2
//     the -x side, on the certification strip's one-side test), and MIRROR: off, a sticker reads as drawn on both flanks, as letters do; on, the left flank
//     wears the mirror image (the same physical direction both sides: a bear walks to the nose on both).
// THE ATLAS: page 15, cut in four cells (2 x 2), one per sticker slot - each slot draws its mark, in its colour, into
// its own cell, and the decal's rect is the cell's ink box (uDecB is any rect, not only a page). Pages 8-13 are
// LIVERY-TEXT's (AIRCRAFT-LOOKS, claude/livery-text) and 14 stays free; nothing here touches 0-7.
// THE GEOMETRY IS LAZY: src/viewer/livery_marks.js (tools/livery_marks_prep.js) is asked for the first time a sticker is
// drawn (window.FLYDIY_LAZY); the names and the ink boxes below are inline, so a placement never waits on the file and
// an absent file draws an empty cell - the sticker appears when the file lands (aeroVinylReady repaints the cells).
// DEFAULTS ABSENT: every row below is off / its default in AERO_DEC_DEF, `finish.decals` stores deviations, so a build
// saved before this - every official plane - carries none of them and is bit-identical.
const AERO_VINYL_N = 4;                // the sticker slots
const AERO_VINYL_OFFER = 2;            // LIVERY-10: the panel offers two; 3 and 4 are still read, drawn and shown on a build that wears them
const AERO_VINYL_PAGE = 15;            // the atlas page they share (2 x 2 cells)
// THE MARKS, inline: id, name, the ink box in the mark's own units (x0, y0, x1, y1) - livery_marks.js's own, held to
// it by GATE LIVERYSTICKERS (a mark added there and not here, or moved, is red)
const AERO_VINYL_MARKS = [
  { id: 'stol-river', name: 'Off the river bar', b: [4, 20, 240, 200.5] },
  { id: 'grizzly-range', name: 'Grizzly range', b: [8, 48, 229.3, 186] },
  { id: 'orca', name: 'Orca', b: [4, 58.1, 236, 224] },
  { id: 'winged-prop', name: 'Winged prop', b: [8, 10, 272, 138] },
  { id: 'midnight-valley', name: 'Midnight valley', b: [2, 2, 238, 238] },
  { id: 'northern-shield', name: 'Northern shield', b: [0, 0, 200, 262] },
  { id: 'bear-paw', name: 'Bear paw', b: [12.3, 11.6, 190.5, 208.9] },
  { id: 'true-north', name: 'True north', b: [18, 4, 222, 256] },
  { id: 'bull-moose', name: 'Bull moose', b: [29.7, 35, 234, 196] },
  { id: 'lighthouse', name: 'Lighthouse', b: [2, 26, 198, 244] },
  { id: 'glassy-panorama', name: 'Glassy panorama', b: [2, 14, 318, 148.8] },
  { id: 'alaska', name: 'North Coast', b: [9, 6, 256, 161.9] },   // (GATE NAMES, as the 'alaska' theme: the id stays - livery_marks.js and the tools name it; the shown name is fictional)
];
// A SLOT'S ROWS (`vn<i><field>` in AERO_DEC_DEF; 'stk' is the certification strip's prefix). Off by default. THE FIRST
// PLACE (the user, 9 Nov: "in the middle of the fuselage"): the editor puts a slot it switches on at the middle of the
// build's own fuselage (its field box's mid-length) on the waist line, in the field frame, 350 mm; these numbers are only
// the fallback when there is no geometry to measure.
const AERO_VINYL_LDEF = {
  On: 0, Mk: 0, Col: null,
  L: 2.5, C: 0, H: 0.35, Rot: 0,      // the editor places a slot switched on at ITS fuselage's middle (decVinylFirstPlace)
  Tgt: 0, Mode: 0,
  Side: 0,        // 0 both flanks, 1 the right flank only, 2 the left flank only
  Mir: 0,         // 1: the left flank wears the mirror image
};
const AERO_VINYL_FIELDS = Object.keys(AERO_VINYL_LDEF);
const AERO_VINYL_SIDES = ['both sides', 'the right side only', 'the left side only'];
for (let i = 1; i <= AERO_VINYL_N; i++)
  for (const k of AERO_VINYL_FIELDS) AERO_DEC_DEF['vn' + i + k] = AERO_VINYL_LDEF[k];
// WHICH FLANK IS WHICH, in craft space (x lateral, y aft, z up): +x is the LEFT (port) flank - MEASURED on the stand,
// not derived (the cage frame's handedness got the registration wrong twice): a sticker with `one` = +1 on the stock
// Cub showed only on the view whose nose points LEFT, i.e. the aeroplane's left side (stickers_shot.js --probe, 9 Nov;
// reports/evidence/LIVERY-STICKERS/probe_*.jpg; LIVERY-TEXT's comment agrees: "1 is the +x side, the cage's port"). So the
// RIGHT flank's sign is -1 (`one` code 2).
const AERO_VINYL_RIGHT = -1;
// ...and which flank reads a noMirror decal AS DRAWN (the other wears the mirror image): +x, the left one - measured in
// the same probe (the grizzly, head to the right in its art: noMirror 1 showed it head-right on the left flank and
// head-left on the right). The cell is drawn flipped when this is not the right flank (aeroVinylLayers' `flip`), so
// "mirror on the left" means exactly that: the right flank reads as drawn, the left wears the mirror.
const AERO_VINYL_TRUE = 1;

// THE STICKERS OF A PLACEMENT, resolved and nothing drawn (node can prove it): one per slot that is on
function aeroVinylLayers(D, trim) {
  const out = [];
  if (!D) return out;
  const onOf = t => AERO_DEC_ON[Math.max(0, Math.min(AERO_DEC_ON.length - 1, +t || 0))];
  const modeOf = m => AERO_DEC_MODES[Math.max(0, Math.min(2, +m || 0))];
  for (let i = 0; i < AERO_VINYL_N; i++) {
    const q = 'vn' + (i + 1);
    if (!D[q + 'On']) continue;
    const mk = Math.max(0, Math.min(AERO_VINYL_MARKS.length - 1, Math.round(+D[q + 'Mk'] || 0)));
    const M = AERO_VINYL_MARKS[mk];
    const side = Math.max(0, Math.min(2, Math.round(+D[q + 'Side'] || 0)));
    const mir = D[q + 'Mir'] ? 1 : 0;
    const col = D[q + 'Col'] != null ? (+D[q + 'Col'] >>> 0) : (trim != null ? trim >>> 0 : 0x1b3a5c);
    const h = Math.max(0.03, +D[q + 'H'] || 0.03);
    const asp = (M.b[2] - M.b[0]) / (M.b[3] - M.b[1]);
    // MIRROR = the paint's rule (noMirror 1: one physical direction on both flanks). The cell is drawn flipped when the
    // flank that reads a noMirror decal as drawn is the LEFT one, so that "mirror" always means the LEFT flank's copy.
    const flip = mir && AERO_VINYL_TRUE !== AERO_VINYL_RIGHT ? 1 : 0;
    out.push({
      slot: i, page: AERO_VINYL_PAGE, mk, id: M.id, name: M.name, col, flip, asp,
      place: {
        page: AERO_VINYL_PAGE, rect: null,                 // the cell's ink box, filled by aeroVinylRect
        sL: +D[q + 'L'] || 0, sC: +D[q + 'C'] || 0,
        w: h * asp, h,                                     // the INK's size; aeroVinylRect grows it by the cell's margin
        rot: +D[q + 'Rot'] || 0,
        // vinyl: the registration's ink. sdf 2 = a distance field that is NOT lettering - a float (aeroDecOk 0.5, `noLetters`)
        // declines the registration but takes a sticker (the user, 9 Nov: "I would like stickers to go to floats")
        rough: -0.06, sdf: 2, metal: 0,
        noMirror: mir,
        // LIVERY-TEXT's code for `one`: 1 the +x side, 2 the -x side (the flank's sign -> its code)
        one: side === 0 ? 0 : ((side === 1 ? AERO_VINYL_RIGHT : -AERO_VINYL_RIGHT) > 0 ? 1 : 2),
        on: onOf(D[q + 'Tgt']), mode: modeOf(D[q + 'Mode']),
      },
    });
  }
  return out;
}
// THE CELL: slot i's quarter of page 15, and inside it the box the ink is drawn in (aspect kept, a margin all round
// for the distance field's ramp and the mips). Pure arithmetic on the atlas size, so node can hold it.
function aeroVinylCell(slot, asp, S) {
  S = S || AERO_ATLAS_PX;
  const N = AERO_ATLAS_N, P = S / N, C = P / 2;
  const px = (AERO_VINYL_PAGE % N) * P + (slot % 2) * C, py = Math.floor(AERO_VINYL_PAGE / N) * P + Math.floor(slot / 2) * C;
  const M = AERO_SDF_SPREAD(C) + Math.max(2, Math.round(C * 0.03));
  const inner = C - 2 * M;
  const dw = asp >= 1 ? inner : inner * asp, dh = asp >= 1 ? inner / asp : inner;
  return { px, py, C, M, dw, dh, x: px + M, y: py + M,
           // the rect handed to the shader (atlas uv, flipY once - as aeroPageRect): the ink box plus its margin
           rect: [(px) / S, 1 - (py + dh + 2 * M) / S, (dw + 2 * M) / S, (dh + 2 * M) / S],
           grow: [(dw + 2 * M) / dw, (dh + 2 * M) / dh] };
}
function aeroVinylRect(L, S) {
  const c = aeroVinylCell(L.slot, L.asp, S);
  L.place.rect = c.rect;
  L.place.w = L.place.w * c.grow[0]; L.place.h = L.place.h * c.grow[1];
  return L.place;
}
// THE GEOMETRY: window.LIVERY_MARKS (the lazy file), or node's require
let AERO_VINYL_GEO = null, AERO_VINYL_ASKED = false;
function aeroVinylGeo() {
  if (AERO_VINYL_GEO) return AERO_VINYL_GEO;
  const W = typeof window !== 'undefined' ? window : null;
  if (W && W.LIVERY_MARKS) return (AERO_VINYL_GEO = W.LIVERY_MARKS);
  if (W && typeof W.FLYDIY_LAZY === 'function' && !AERO_VINYL_ASKED) {
    AERO_VINYL_ASKED = true;
    try { W.FLYDIY_LAZY('livery_marks').then(() => aeroVinylReady()); } catch (e) {}
  }
  return null;
}
// the file landed: every cell drawn while it was away is drawn again (the placements did not wait - same rects)
function aeroVinylReady() {
  if (!aeroVinylGeo()) return false;
  for (const p of Object.keys(AERO_VINYL_LAST)) {
    try { delete AERO_VINYL_SIG[p]; aeroVinylDraw.apply(null, AERO_VINYL_LAST[p]); } catch (e) {}
  }
  if (AERO_ATLAS) AERO_ATLAS.needsUpdate = true;
  return true;
}
// THE BAKES WAIT FOR IT: a spec that wears a sticker resolves once the geometry is in (at once when it is, or when the
// spec wears none, or with no lazy loader) - flown_bake.js awaits it before it draws, so a cached bake of the flown
// aeroplane (keyed by the build's content) never holds an empty sticker cell
function aeroVinylWait(spec) {
  const D = aeroDecalMerge(spec);
  let any = false;
  for (let i = 1; i <= AERO_VINYL_N; i++) if (D['vn' + i + 'On']) any = true;
  if (!any || aeroVinylGeo()) return Promise.resolve(true);
  const W = typeof window !== 'undefined' ? window : null;
  if (!W || typeof W.FLYDIY_LAZY !== 'function') return Promise.resolve(false);
  return W.FLYDIY_LAZY('livery_marks').then(() => aeroVinylReady(), () => false);
}
// a mark's rings in its own units, decoded (the lazy file's deltas)
function aeroVinylRings(G, mk) {
  const m = G && G.marks && G.marks[mk];
  if (!m) return null;
  if (m._rings) return m._rings;
  const u = G.unit || 0.1;
  return (m._rings = m.r.map(r => { let x = 0, y = 0;
    return r.split(' ').map((p, i) => { const [a, b] = p.split(',').map(Number);
      x = i ? x + a : a; y = i ? y + b : b; return [x * u, y * u]; }); }));
}
function aeroVinylPath(g, rings, b, sc, ox, oy, flip, dw) {
  g.beginPath();
  for (const r of rings) r.forEach(([x, y], i) => {
    let X = (x - b[0]) * sc; const Y = oy + (y - b[1]) * sc;
    X = ox + (flip ? dw - X : X);
    if (i) g.lineTo(X, Y); else g.moveTo(X, Y);
  });
  g.closePath();
}
// ONE BAKE PER STICKER, not per slider: the cell is redrawn only when its mark, colour or flip changes
const AERO_VINYL_SIG = {}, AERO_VINYL_LAST = {}, AERO_VINYL_FIELD = {};
function aeroVinylDraw(THREE, L) {
  const t = aeroAtlas(THREE), S = AERO_ATLAS_PX;
  const c = aeroVinylCell(L.slot, L.asp, S);
  aeroPageClaim(AERO_VINYL_PAGE, 'vinyl');
  const G = aeroVinylGeo();
  const sig = [L.mk, L.col, L.flip, S, G ? 1 : 0].join('|');
  if (AERO_VINYL_SIG[L.slot] === sig) return false;
  AERO_VINYL_SIG[L.slot] = sig;
  AERO_VINYL_LAST[L.slot] = [THREE, L];
  const g = AERO_ATLAS_CV.getContext('2d');
  g.save();
  g.beginPath(); g.rect(c.px, c.py, c.C, c.C); g.clip();
  g.clearRect(c.px, c.py, c.C, c.C);
  const rings = aeroVinylRings(G, L.mk);
  if (!rings) { g.restore(); t.needsUpdate = true; return true; }    // the file is on its way: an empty cell
  const b = AERO_VINYL_MARKS[L.mk].b, sc = c.dw / (b[2] - b[0]);
  const hex = '#' + (L.col >>> 0).toString(16).padStart(6, '0');
  const R = AERO_SDF_SPREAD(c.C);
  // THE COLOUR UNDER THE RAMP (G212's underlay): a stroke 2R wide in the ink's colour, then the fill
  aeroVinylPath(g, rings, b, sc, c.x, c.y, L.flip, c.dw);
  g.lineJoin = 'round'; g.lineWidth = 2 * R + 2; g.strokeStyle = hex; g.stroke();
  g.fillStyle = hex; g.fill('evenodd');
  g.restore();
  // THE FIELD over the ink box and its margin: the coverage on a scratch canvas, a distance transform each way. KEPT per
  // slot by its shape (mark, flip, atlas size): the transform is ~130 ms at 4096 (a 1024 px cell), and the colour well
  // fires on every step of a drag - a colour change repaints the colour and lays the kept field back
  const X0 = c.px, Y0 = c.py, w = Math.ceil(c.dw + 2 * c.M), h = Math.ceil(c.dh + 2 * c.M);
  const fk = [L.mk, L.flip, S].join('|');
  let F = AERO_VINYL_FIELD[L.slot];
  if (!F || F.key !== fk) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const m = cv.getContext('2d');
    m.fillStyle = '#fff';
    aeroVinylPath(m, rings, b, sc, c.M, c.M, L.flip, c.dw);
    m.fill('evenodd');
    const cov = m.getImageData(0, 0, w, h).data;
    const inside = new Uint8Array(w * h), outside = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) { const on = cov[i * 4 + 3] > 127; inside[i] = on ? 1 : 0; outside[i] = on ? 0 : 1; }
    const dIn = aeroEDT(outside, w, h), dOut = aeroEDT(inside, w, h);
    const al = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) {
      const sd = Math.sqrt(dIn[i]) - Math.sqrt(dOut[i]);
      al[i] = Math.round(Math.max(0, Math.min(1, 0.5 + sd / (2 * R))) * 255);
    }
    F = AERO_VINYL_FIELD[L.slot] = { key: fk, al };
  }
  const img = g.getImageData(X0, Y0, w, h), d = img.data;
  for (let i = 0; i < w * h; i++) d[i * 4 + 3] = F.al[i];
  g.putImageData(img, X0, Y0);
  t.needsUpdate = true;
  return true;
}

// D is a placement in AERO_DEC_DEF's shape; `opts` carries what the placement
// does NOT own — the registration string and the paint it defaults its colour
// to. Returns { list, aspect }: the caller gets the aspect back because the
// editor needs it to drive its own width lock, and a return value is how it
// gets it without this function knowing the editor exists.
function aeroDecalsFor(THREE, D, opts) {
  opts = opts || {};
  const trim = opts.trim != null ? opts.trim : 0x1b3a5c;
  const onOf = t => AERO_DEC_ON[Math.max(0, Math.min(AERO_DEC_ON.length - 1, +t || 0))];
  const modeOf = m => AERO_DEC_MODES[Math.max(0, Math.min(2, +m || 0))];
  // LIVERY-TEXT: the registration is a text piece with a fixed role - a face picked (regFace), a slant or an italic
  // draws it through the pieces' path; untouched, the old row (regFont) draws it as before - rows 0-1 in Jost (REG-JOST)
  const rf = AERO_DEC_FONT_FACE[Math.max(0, Math.min(3, Math.round(+D.regFont || 0)))];
  const regFontArg = (D.regFace || +D.regSl || +D.regI || rf.swap)
    ? { face: D.regFace || rf.face, b: D.regFace ? +D.regB : rf.b, i: +D.regI || 0, sl: +D.regSl || 0 } : D.regFont;
  AERO_LINE_K = D.regLine != null && +D.regLineW > 0 ? +D.regLineW : 1;   // WS-054: the outline's width
  const aspect = aeroDecalText(THREE, 0, opts.reg || D.reg || 'F-PGAR',
                   D.regCol != null ? D.regCol : trim,
                   // LIVERY-5: NO KEYLINE by default (G214's outline, defaulted on, is gone - the user: "it looks bad in
                   // every circumstance"); LIVERY-TEXT offers one again, off (regLine; the old regOut rows stay unread)
                   D.regLine != null ? D.regLine : null,
                   regFontArg) || 3.2;
  AERO_LINE_K = 1;
  const regFit = AERO_TEXT_FIT;   // (read now: the pieces' pages below set AERO_TEXT_FIT again)
  // LOCKED means the width is DERIVED, and it has to be derived here rather
  // than read off the spec: `regW` is only meaningful when the lock is off, and
  // a saved build that was locked carries whatever width the last font happened
  // to give it. Deriving it is what makes the flown marking the same shape as
  // the drawn one even when the two ran different fonts.
  const w = D.regLock ? D.regH * Math.max(1.2, aspect) : Math.max(0.02, D.regW);
  // THE PAGE IS BIGGER THAN THE GLYPHS (G207, the user: "the height slider
  // is far too limited"). `regH` was the PAGE's height and the glyphs filled
  // a quarter of it, so a 300 mm marking drew 80 mm letters. The page rect is
  // the glyph box divided by what the glyphs occupy of it, and the sliders
  // mean what they say.
  const fit = regFit || { w: 0.86, h: 0.27 };
  const pw = w / Math.max(0.05, fit.w), ph = D.regH / Math.max(0.05, fit.h);
  // THE KIT GOES ON FIRST because the shader mixes the list IN ORDER: a kit
  // layer is paint, and a registration painted under its own cheat line is a
  // registration you cannot read.
  // LIVERY-5: THE KIT IS WHAT GIVES WAY. aeroSetDecals keeps the first AERO_MAXD of the list, so the kit is trimmed
  // HERE to what the slots leave after the registration, its wing copy and the certification stickers: an overflow drops
  // the LAST kit layer, never a registration or a certificate (and then the last livery sticker - the budget, below)
  const kit = [], list = [];
  for (const L of aeroKitLayers(D)) { aeroKitDraw(THREE, L); kit.push(L.place); }
  // LIVERY-TEXT: THE PIECES, over the kit (letters are read, paint is under them) and under the registration; each its
  // own page, its height the letters' and its width the face's (no stretch: the user asked for the livery's placement)
  for (let i = 1; i <= AERO_TXT_N; i++) {
    const q = 't' + i, txt = aeroTxtClean(D[q + 'Txt']);
    if (!+D[q + 'On'] || !txt.trim()) continue;
    const page = AERO_TXT_PAGES[i - 1];
    AERO_LINE_K = D[q + 'Line'] != null && +D[q + 'LineW'] > 0 ? +D[q + 'LineW'] : 1;   // WS-054
    const asp = aeroDecalText(THREE, page, txt, D[q + 'Col'] != null ? D[q + 'Col'] : trim,
                              D[q + 'Line'] != null ? D[q + 'Line'] : null,
                              { face: D[q + 'Face'], b: +D[q + 'B'] || 0, i: +D[q + 'I'] || 0, sl: +D[q + 'Sl'] || 0 }) || 3;
    AERO_LINE_K = 1;
    const tf = (AERO_TEXT_ASPECT[page] && AERO_TEXT_ASPECT[page].fit) || AERO_TEXT_FIT;
    const h = Math.max(0.02, +D[q + 'H'] || AERO_TXT_LDEF.H);
    // (ink: the letters' own box - the page is the glyph box over the share the glyphs fill; STICKERFIT's clearance, WS-071)
    list.push({ page, sL: +D[q + 'L'] || 0, sC: +D[q + 'C'] || 0, w: h * asp / Math.max(0.05, tf.w), h: h / Math.max(0.05, tf.h), ink: [h * asp, h],
                rot: +D[q + 'Rot'] || 0, rough: -0.06, sdf: 1, metal: +D[q + 'Metal'] || 0,
                on: onOf(D[q + 'Tgt']), mode: modeOf(D[q + 'Mode']), one: Math.max(0, Math.min(2, Math.round(+D[q + 'Side'] || 0))) });
  }
  // LIVERY-STICKERS: THE STICKERS, over the kit (vinyl on paint) and under the text pieces and the registration; collected
  // here, placed in the list by the budget below
  const vinyl = [];
  for (const L of aeroVinylLayers(D, trim)) { aeroVinylDraw(THREE, L); vinyl.push(aeroVinylRect(L)); }
  // CARBON-CUB-LIVERY: THE DROP SHADOW, before the letters (the list is mixed in order: the shadow is under them). Its
  // page holds the same text in the same face and layout, so the registration's own rect fits it. "To the reader's
  // right" is AFT on the port flank and FORWARD on the starboard one, so a registration on both flanks takes one
  // shadow a side (one: 1 the +x flank, 2 the -x), each set its own way; down is down on both.
  const regOne = Math.max(0, Math.min(2, Math.round(+D.regSide || 0)));
  if (+D.regShd) {
    aeroDecalText(THREE, AERO_REG_SHADOW_PAGE, opts.reg || D.reg || 'F-PGAR',
                  D.regShdCol != null ? D.regShdCol : AERO_REG_SHADOW_DEF, null, regFontArg);
    const dx = (+D.regShdX || 0) * D.regH, dy = (+D.regShdY || 0) * D.regH;
    for (const one of (regOne ? [regOne] : [1, 2]))
      list.push({ page: AERO_REG_SHADOW_PAGE, sL: D.regL + (one === 1 ? dx : -dx) * AERO_REG_SHADOW_AFT, sC: D.regC - dy,
                  w: pw, h: ph, ink: [w, D.regH], rot: D.regRot, rough: -0.06, sdf: 1, metal: +D.regMetal || 0,
                  on: onOf(D.regTarget), mode: modeOf(D.regMode), one });
  }
  list.push({ page: 0, sL: D.regL, sC: D.regC, w: pw, h: ph, ink: [w, D.regH],   // (ink: the letters' box, w x regH; the page is larger)
                  rot: D.regRot, rough: -0.06, sdf: 1, metal: +D.regMetal || 0,
                  on: onOf(D.regTarget), mode: modeOf(D.regMode), one: Math.max(0, Math.min(2, Math.round(+D.regSide || 0))) });
  if (D.wregOn) {
    // WING-REG TURN (the user 16 Nov via A0: "Turn the wing registration on every plane ... It looked wrong"): the
    // letters' tops face the LEADING edge (FAA 45.25), half a turn from what the page drew (tops to the trailing
    // edge). The 'wing turn' row stays a trim on top of it.
    const ww = D.wregH * Math.max(1.2, aspect);
    list.push({ page: 0, sL: D.wregL, sC: D.wregC, w: ww / Math.max(0.05, fit.w), h: D.wregH / Math.max(0.05, fit.h),
                rot: (+D.wregRot || 0) + AERO_WREG_TURN, rough: -0.06, sdf: 1, metal: +D.regMetal || 0, on: { wing: 1 },
                mode: modeOf(D.wregMode) });
  }
  // G208: THE CERTIFICATION STICKERS — placements the bench's sticker module
  // hands over (page 6, one strip of roundels under the cockpit); it draws
  // its own page and returns nothing while the aeroplane holds no
  // certificate. Through a window hook so this file knows no bench.
  try {
    const X = (typeof window !== 'undefined' && typeof window.AERO_EXTRA_DECALS === 'function')
            ? window.AERO_EXTRA_DECALS(THREE, D, list.slice()) : null;   // (WS-071: the markings already placed, which the stickers keep clear of)
    if (X) for (const p of X) list.push(p);
  } catch (e) {}
  // THE BUDGET (LIVERY-STICKERS; 22 slots since LIVERY-10): the fixed markings and LIVERY-TEXT's pieces first (`list`, never
  // dropped), then in what is left THE STICKERS, then THE KIT - so THE KIT GIVES WAY FIRST (its last layers), THEN THE
  // STICKERS (their last slots). Worst case today: 4 fixed + 6 text = 10, leaving 12: all four stickers and eight kit layers
  // (CARBON-CUB-LIVERY: a drop shadow on both flanks is 2 more fixed - six kit layers). What the panel offers, all on - ten
  // layers, four texts, two stickers, the fixed four and the shadow's two - is exactly 22.
  // `dropped` says how many pieces found no slot, so a panel can say it. Paint order: the kit, the stickers, the rest.
  const room = Math.max(0, AERO_MAXD - list.length);
  const keepV = Math.min(vinyl.length, room), keepK = Math.min(kit.length, room - keepV);
  const out = { list: kit.slice(0, keepK).concat(vinyl.slice(0, keepV), list), aspect,
                dropped: (kit.length - keepK) + (vinyl.length - keepV) };
  AERO_LAST_FOR = { THREE, D, opts, list: out.list };   // (a face that arrives later makes this list again: aeroTxtArrived)
  return out;
}

// THE GLAZING A SPEC ASKS FOR (G216). `finish.glass` holds DEVIATIONS from
// the declared set, exactly as the sections and the decals do, so this is the
// one place that turns a saved build into the dial set aeroGlass takes — and
// the flight side calls it instead of guessing. Unknown keys (a dial a later
// chantier retired) are ignored rather than passed on.
function aeroGlassSpec(spec) {
  const out = {};
  for (const k in GLASS_DEF) out[k] = GLASS_DEF[k];
  // T2.2: the material's base numbers under the builder's deviations
  const mat = aeroGlassMat(spec && spec.cabin && spec.cabin.glazingMat);
  for (const k in mat) out[k] = mat[k];
  const s = spec && spec.finish && spec.finish.glass;
  if (s && typeof s === 'object')
    for (const k in GLASS_DEF) if (s[k] !== undefined) out[k] = s[k];
  return out;
}

// THE FLIGHT SIDE'S ONE CALL. Takes a resolved spec and puts that aeroplane's
// markings on it. A spec with no `finish` is not a mistake and is not skipped:
// it is an aeroplane with a factory marking, which is what the defaults ARE.
//
// THE IMAGE PAGES ARE DELIBERATELY NOT DRAWN HERE. `finish.decals` records
// where a livery image sits and never the pixels — 60_gen_spec.js calls that
// out as a deliberate gap — so a flown aeroplane shows the registration and
// any image the editor has already baked into the atlas this session. Painting
// a placeholder into pages 1 and 2 would put a wrong marking on the aeroplane,
// which is worse than the absence.
// THE MERGE, on its own so it can be proven without a canvas. `finish.decals`
// holds DEVIATIONS: a field the builder never touched is absent, and absent has
// to mean the default rather than zero — a missing `regH` read as 0 would give
// a marking no height at all and look exactly like the bug this arc just fixed.
function aeroDecalMerge(spec) {
  const D = {};
  for (const k in AERO_DEC_DEF) D[k] = AERO_DEC_DEF[k];
  const saved = (spec && spec.finish && spec.finish.decals) || {};
  for (const k in saved) if (saved[k] != null) D[k] = saved[k];
  return D;
}
function aeroApplySpecDecals(THREE, spec) {
  if (!spec) return;
  const D = aeroDecalMerge(spec);
  const paint = spec.paint || {};
  const reg = (spec.meta && spec.meta.reg) || spec.reg || null;
  const r = aeroDecalsFor(THREE, D, { reg, trim: paint.trim, base: paint.base });
  aeroSetDecals(THREE, r.list);
}

// LIVERY-10: A SLOT'S SWITCHES IN ONE FLOAT. Bits 0-3 the surface classes in uG5.w's own order (0 body, 1 wing, 2 fin,
// 3 stabiliser), 4-5 the mode, 6 paint that does not mirror, 7-8 the distance field, 9-10 the one side: a whole number
// under 2048. The metallic share (0..1) is halved into the fraction, so it never carries into the bits; a 32-bit float
// keeps it to within 1/8000. The shader's loop unpacks it with the same shifts.
function aeroDecPack(q) {
  return (q.body | q.wing << 1 | q.tail << 2 | q.stab << 3 | q.mode << 4 | q.noMirror << 6 | q.sdf << 7 | q.one << 9) + q.metal * 0.5;
}
function aeroDecUnpack(w) {
  const b = Math.floor(w);
  return { body: b & 1, wing: b >> 1 & 1, tail: b >> 2 & 1, stab: b >> 3 & 1, mode: b >> 4 & 3, noMirror: b >> 6 & 1, sdf: b >> 7 & 3, one: b >> 9 & 3, metal: (w - b) * 2 };
}
function aeroSetDecals(THREE, list) {
  const U = aeroDecUniforms(THREE);
  const n = Math.min(AERO_MAXD, (list || []).length);
  U.uDecN.value = n;
  AERO_LAST_LIST = list || null;
  for (let i = 0; i < n; i++) {
    const d = list[i], r = d.rect || aeroPageRect(d.page || 0);   // LIVERY-STICKERS: a sticker hands its cell's rect
    U.uDecA.value[i].set(d.sL || 0, d.sC || 0,
      Math.max(1e-4, (d.w || 0.5) * 0.5), Math.max(1e-4, (d.h || 0.3) * 0.5));
    U.uDecB.value[i].set(r[0], r[1], r[2], r[3]);
    // WS-615: ON A PART the class bits name the parts (bit kind-1: AERO_PART_KIND) - the wheel fairings (1) for now
    const on = d.mode === 'part' ? (d.parts || { body: 1, wing: 0, tail: 0, stab: 0 }) : (d.on || { body: 1 });
    U.uDecC.value[i].set(d.rot || 0, d.rough || 0, d.opacity != null ? d.opacity : 1, aeroDecPack({
      mode: AERO_DEC_MODE[d.mode] || 0,
      body: on.body ? 1 : 0, wing: on.wing ? 1 : 0, tail: on.tail ? 1 : 0,
      stab: (on.stab != null ? on.stab : on.tail) ? 1 : 0,   // the stabiliser (class 3)
      noMirror: d.noMirror ? 1 : 0,
      sdf: d.sdf === 2 ? 2 : d.sdf ? 1 : 0,   // LIVERY-STICKERS: 2 a field that is not letters (a sticker)
      one: d.one === true ? 1 : Math.max(0, Math.min(2, Math.round(+d.one || 0))),   // LIVERY-TEXT: one side only, 1 +x, 2 the other side
      metal: Math.max(0, Math.min(1, +d.metal || 0)) }));   // metallic (G215)
  }
  // the slots past n back to their first value (z4): the shader breaks at uDecN and never reads them, but a parked copy
  // clones the whole block (parked.js cloneBlock) - left as they were, they carried the PLAYER's decals into the parked
  // aeroplane's block (GATE PARKED 11, the capture leak: mine:parkC172's atlas digest moved with the flown build)
  for (let i = n; i < AERO_MAXD; i++)
    for (const k of ['uDecA', 'uDecB', 'uDecC']) if (U[k] && U[k].value[i]) U[k].value[i].set(0, 0, 0, 0);
}

const AERO_PARS_VS = `
attribute vec4 aStruct;
attribute float aCav;       // G345.5: the baked cavity (aeroweather), 0 where absent
attribute vec4 aRest;       // G2750: the vertex's REST place (w 2 = present; an unbound attribute reads w 1 - see aeroRestBake)
attribute vec4 aPart;       // WS-615: the part's own area (aeroPartBake: x aft, y up, metres about its middle; z half length; w 2 + kind)
varying vec4 vPart;
uniform mat4 uCraftInv;
varying vec4 vSurf;
varying float vCav;
varying vec3 vObjPos;
varying vec3 vObjNrm;
varying vec3 vCraftPos;
varying vec3 vCraftNrm;
`;

// beginnormal_vertex runs BEFORE begin_vertex, so objectNormal and transformed
// are both in hand here.
const AERO_MAIN_VS = `
  vSurf   = aStruct;
  vCav    = aCav;
  vPart   = aPart;   // WS-615 (unbound: w 1, on no part)
  vObjPos = transformed;
  vObjNrm = objectNormal;
  // THE PAINT RIDES THE SKIN (G2750, the user: "the decal is projected live, so when the control surfaces move ... the
  // moving part gets a shifting paintjob" and "the weathering 'dots' keep moving constantly, the texture gets stretched
  // and back"). In flight the rigs WRITE the vertices - the hinges turn a surface in its buffer, the flex bends every
  // skin vertex - so a craft place read off the posed position re-projected every box decal, every triplanar grunge read,
  // the holes and the detail sheet each frame across a moving surface. The place is the REST one (aeroRestBake, once
  // per flown geometry, before the first pose); a part that moves as a WHOLE (a wheel, an engine, a pivot group) still
  // carries its motion in modelMatrix, so it turns with its own paint as before. No rest (the editor, a bench): the posed one, as before.
  vec3 aeroRestP = aRest.w > 1.5 ? aRest.xyz : transformed;
  vCraftPos = (uCraftInv * modelMatrix * vec4(aeroRestP, 1.0)).xyz;
  if (aRest.w > 2.5) vCraftPos = aRest.xyz;   // WS-063: a spinning wheel's place, baked in craft space - its grime turns with it
  // ...AND WHICH WAY THE SURFACE FACES, IN THE SAME FRAME (2026-09-11). A
  // marking that must land on ONE SIDE of a thin surface cannot be decided
  // from the position: both faces of a centreline fin are the same 30 mm from
  // the craft's own plane, and both faces of a twin boom's fin are the same
  // 1.2 m out. The NORMAL is what separates them. Rotation only (uCraftInv is
  // orthonormal and the craft has no shear), so mat3 of the pair is enough —
  // this is a SIGN test, not a lighting normal.
  vCraftNrm = mat3(uCraftInv) * mat3(modelMatrix) * objectNormal;
`;

// G1493 (HYBRID-TRIPS): ...AND ON A SKINNED MESH, WHERE THE SKELETON PUT IT. AERO_MAIN_VS runs at begin_vertex, before
// skinning_vertex: `transformed` is still the BIND-space position. A plain mesh's object space is its part's own (the
// part's pivot in modelMatrix), so that is right; but C4b's moving folds and the hybrid's live views on them (G1170) are
// SkinnedMeshes whose part rides a BONE - their positions part-local about the pivot, modelMatrix the model group's. The
// craft position then lost the pivot: an aileron's or a flap's decal box was read near the fuselage - the cheat line and
// the registration painted on the control surfaces, live only (the bake places a part at its pivot: right). So a skinned
// program takes vCraftPos again after skinning (AERO_CABIN_HOOK's G272 rule for the crew's legs); vCraftNrm needs nothing
// (skinnormal_vertex has already turned objectNormal by begin_vertex). Only a skinned program's text changes - a plain
// one's source stays byte for byte (no program cache miss for it).
// G2750: THE REST PLACE, once per flown model, ONLY FOR FLIGHT (app.js restBake: when the craft is first shown in the
// world under the roll-out's screen, else on the first flight frame - never per garage change): the position array as
// it stands, w 2 marking it present, on every mesh drawn with an aeroskin material - the C4b folds' too (a skinned fold's
// array is bind space, its members' own, still at rest: the shader takes it through the same bone). The editor and the
// benches never call it: there nothing writes the vertices and the posed place IS the rest place.
function aeroRestBake(THREE, obj) {
  let done = 0;
  if (!obj || !obj.traverse) return 0;
  // WS-063 (the user's register: "wheel weathering remains stationary when the wheel rotates"): a WHEEL turns as a whole
  // in its modelMatrix, so its craft place - where the grime is read - turned under a pattern fixed to the aeroplane.
  // The objects the flown model lists as spinning (obj.userData.aeroSpin, app.js buildModel: its wheel parts) bake their
  // meshes' rest place IN CRAFT SPACE (w 3: the flight's frame, model.grp's axes as app.js aeroSetCraft hands them -
  // lateral z, along x, up y), read as it is: the grime rides the tyre round. Everything else: the object's rest, w 2
  const spin = obj.userData && Array.isArray(obj.userData.aeroSpin) && obj.userData.aeroSpin.length
    ? new Set(obj.userData.aeroSpin.filter(Boolean)) : null;
  let craftM = null;
  if (spin && THREE.Matrix4) {
    obj.updateWorldMatrix(true, true);
    craftM = new THREE.Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1)
      .multiply(new THREE.Matrix4().copy(obj.matrixWorld).invert());
  }
  const spun = o => { for (let q = o; q && q !== obj; q = q.parent) if (spin.has(q)) return true; return false; };
  obj.traverse(o => {
    if (!o.isMesh || !o.geometry) return;
    const a = o.geometry.attributes, pa = a && a.position;
    if (!pa || !pa.array || pa.isInterleavedBufferAttribute || pa.itemSize !== 3 || a.aRest) return;
    const ms = Array.isArray(o.material) ? o.material : [o.material];
    if (!ms.some(m => m && (m.userData || {}).aeroskin)) return;
    const p = pa.array, n = pa.count, r = new Float32Array(n * 4);
    if (craftM && !o.isSkinnedMesh && spun(o)) {
      const M = new THREE.Matrix4().multiplyMatrices(craftM, o.matrixWorld), e = M.elements;
      for (let i = 0; i < n; i++) { const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2];
        r[i * 4] = e[0] * x + e[4] * y + e[8] * z + e[12]; r[i * 4 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
        r[i * 4 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; r[i * 4 + 3] = 3; }
      o.geometry.setAttribute('aRest', new THREE.BufferAttribute(r, 4));
      done++;
      return;
    }
    for (let i = 0; i < n; i++) { r[i * 4] = p[i * 3]; r[i * 4 + 1] = p[i * 3 + 1]; r[i * 4 + 2] = p[i * 3 + 2]; r[i * 4 + 3] = 2; }
    o.geometry.setAttribute('aRest', new THREE.BufferAttribute(r, 4));
    done++;
  });
  return done;
}
// WS-615: THE PART'S OWN AREA. A part-mode layer (AERO_DEC_MODES 'part') is placed in the part's coordinate, not the
// aeroplane's: metres AFT of the part's middle (x) and ABOVE it (y), in the craft's axes (aeroSetCraft: x lateral, y aft,
// z up), with the part's half length (z) and 2 + its kind (w: AERO_PART_KIND; an unbound attribute reads 1, no part).
// Measured ONCE on the vertices as built, through the parents' own matrices to `root` and then `rootToCraft`: the
// garage bakes in the cage mount's frame (rootToCraft null: the mount's P), the flight in the model's
// (aeroCraftOfModel(cageM)) - the same craft axes the projector reads, so the garage and the air agree. The part's
// motion (a swinging leg, an exploded spat) rides the vertices; a rebuilt geometry is baked again.
// kindOf(mesh) names the part (0: none); absent, the mesh's own userData.aeroPart.
const AERO_PART_KIND = { spat: 1 };   // the wheel fairings (spats, trousers, leg shrouds: the 'spat' section)
function aeroPartBake(THREE, root, rootToCraft, kindOf) {
  if (!THREE || !THREE.Matrix4 || !root || !root.traverse) return 0;
  const C = rootToCraft || new THREE.Matrix4().set(1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1);   // aeroSetCraft's P: lateral x, along z, aft, up y
  const M = new THREE.Matrix4();
  let done = 0;
  root.traverse(o => {
    if (!o.isMesh || !o.geometry) return;
    const kind = Math.max(0, Math.min(4, Math.round(+(kindOf ? kindOf(o) : (o.userData && o.userData.aeroPart)) || 0)));
    if (!kind) return;
    const pa = o.geometry.attributes && o.geometry.attributes.position;
    if (!pa || !pa.array || pa.isInterleavedBufferAttribute || pa.itemSize !== 3 || !pa.count) return;
    M.identity();
    for (let q = o; q && q !== root; q = q.parent) { if (q.matrixAutoUpdate) q.updateMatrix(); M.premultiply(q.matrix); }
    M.premultiply(C);
    const e = M.elements, p = pa.array, n = pa.count, A = new Float32Array(n), V = new Float32Array(n);
    let a0 = Infinity, a1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (let i = 0; i < n; i++) {
      const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2];
      const a = e[1] * x + e[5] * y + e[9] * z + e[13], v = e[2] * x + e[6] * y + e[10] * z + e[14];
      A[i] = a; V[i] = v;
      if (a < a0) a0 = a; if (a > a1) a1 = a; if (v < v0) v0 = v; if (v > v1) v1 = v;
    }
    const am = (a0 + a1) / 2, vm = (v0 + v1) / 2, hl = (a1 - a0) / 2, r = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { r[i * 4] = A[i] - am; r[i * 4 + 1] = V[i] - vm; r[i * 4 + 2] = hl; r[i * 4 + 3] = 2 + kind; }
    o.geometry.setAttribute('aPart', new THREE.BufferAttribute(r, 4));
    done++;
  });
  return done;
}
function aeroSkinnedCraft(shader, vs) {
  if (!shader || !shader.skinning) return vs;
  // G2750: the REST place through the same bone (the fold's bone is the part's whole motion; the rigs' writes are what
  // the rest place leaves out)
  return vs.replace('#include <project_vertex>',
    'if (aRest.w > 1.5) { vec4 aeroRs = bindMatrix * vec4(aRest.xyz, 1.0);\n' +
    '  aeroRestP = (bindMatrixInverse * (boneMatX * aeroRs * skinWeight.x + boneMatY * aeroRs * skinWeight.y\n' +
    '    + boneMatZ * aeroRs * skinWeight.z + boneMatW * aeroRs * skinWeight.w)).xyz; } else aeroRestP = transformed;\n' +
    'vCraftPos = (uCraftInv * modelMatrix * vec4(aeroRestP, 1.0)).xyz;   // G1493: after skinning\n#include <project_vertex>');
}

// ---------------------------------------------------------------------------
// THE STRUCTURE GRAMMAR (G68)
// ---------------------------------------------------------------------------
// GEN_BUILD_GRAMMAR says, in metres, how each construction shows itself. This
// is where it is drawn, and the split is the one thing that makes it work:
//
//   THE MASKS DECIDE WHERE, ANALYTICALLY. Frames, stringers, panel lines,
//   laps and the mould parting line are 1-D step functions of the G66 surface
//   field, antialiased on fwidth() of a coordinate that is already in metres.
//   They carry ALL the structural meaning and none of the high frequency.
//
//   A MIPPED STAMP SUPPLIES THE PIXELS. A 4.8 mm rivet head on a 6 m
//   aeroplane filling half a 1920-wide frame is 6.25 mm per pixel — SMALLER
//   THAN ONE PIXEL at the game's ordinary framing, at a 24 mm pitch. An
//   analytic head samples that once per pixel and moires and crawls, and
//   fading it to the mean gives flat, where a real minified rivet row
//   converges to a faint continuous LINE and stays legible. A repeating tile
//   sampled through a coordinate that is continuous in metres gets correct
//   mips and anisotropy for free, and mip 5 of a rivet row IS that line.
//
// The user's objection — "not a decorative tiled texture" — is answered by
// the first half, not contradicted by the second: the objection is to
// decorative PLACEMENT. A tile stamped along a real stringer, at the real
// pitch, with the panel line beside it, is a rivet row.
// GEN_BUILD_GRAMMAR lives in src/core/60_gen_spec.js, beside GEN_MATERIALS,
// because it is the same fact seen from the other side — and it is reached
// the way every other core table is, not copied. A viewer that loads without
// the core (the headless smoke harness) simply gets no structure.
const AERO_GRAMMAR = () =>
  (typeof GEN_BUILD_GRAMMAR !== 'undefined' && GEN_BUILD_GRAMMAR) ||
  (typeof window !== 'undefined' && window.GEN_BUILD_GRAMMAR) || {};

const AERO_FAST_CACHE = {};
function aeroFastTex(THREE, gk, G) {
  if (AERO_FAST_CACHE[gk]) return AERO_FAST_CACHE[gk];
  const f = G && G.fastener;
  const S = 128;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(S, S);
  // ONE TILE IS ONE PITCH SQUARE OF SURFACE with a single head at its centre,
  // so sampling (alongRow/pitch, acrossRow/pitch + 0.5) puts a head every
  // pitch metres along the row and nowhere else. Repeat wrapping on both
  // axes; the row mask is what keeps them on the member.
  const R = f ? (f.dia * 0.5) / f.pitch : 0;      // head radius, tile units
  const RISE = f ? f.rise / f.pitch : 0;          // and its height, same units
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = (x + 0.5) / S - 0.5, v = (y + 0.5) / S - 0.5;
    const r = Math.hypot(u, v);
    let dx = 0, dy = 0, rg = 0.5;
    if (f && r < R && R > 0) {
      // a spherical cap: h = RISE * sqrt(1 - (r/R)^2), so dh/dr is
      // -RISE*(r/R^2)/sqrt(...) and the gradient points along (u,v)/r
      const t = 1 - (r / R) * (r / R);
      const dhdr = -RISE * (r / (R * R)) / Math.max(Math.sqrt(t), 0.08);
      dx = dhdr * (u / (r || 1e-6));
      dy = dhdr * (v / (r || 1e-6));
      // a driven head sits proud and polished at the crown, dirty in the ring
      rg = 0.5 + 0.16 * (r / R) - 0.08;
    }
    const L = Math.hypot(dx, dy, 1);
    const i = (y * S + x) * 4;
    img.data[i]     = Math.round(255 * (0.5 - 0.5 * dx / L));
    img.data[i + 1] = Math.round(255 * (0.5 + 0.5 * dy / L));
    img.data[i + 2] = Math.round(255 * Math.max(0, Math.min(1, rg)));
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.LinearSRGBColorSpace;
  t.anisotropy = (typeof window !== 'undefined' && window.FLYDIY_ANISO) || 8;
  t.needsUpdate = true;
  return (AERO_FAST_CACHE[gk] = t);
}

const AERO_PARS_FS = `
#define AERO_MAXD 22
varying vec4 vPart;   // WS-615: the part's own area (AERO_PARS_VS)
uniform sampler2D tDetail;
uniform sampler2D tFast;
uniform vec4 uG0;   // x framePitch  y stringerPitch  z panelAlong  w panelAround
uniform vec4 uG1;   // x tapeW  y tapeRise  z sagFrac  w sagExp
uniform vec4 uG2;   // x dish  y fastPitch  z fastRowW  w fastGain
uniform vec4 uG3;   // x seamW  y seamStep  z partingW  w seamRough
uniform float uGOn; // 0 = this section has no structure (trim, liners, glass)
// MEMBER SCREWS (G214, the user: "some subtle rivets along the pillars and
// rings ... painted in the appropriate color. Smaller than [the cowl's]
// too, maybe like little nails or small screws"). x pitch m, y row half-
// width m, z gain, w on. The stamp is tFastM; the rows are the REAL members
// — the cage's rings (integer stations) and rails (integer levels) — which
// is where a ply or alloy skin is actually screwed to the frame.
uniform vec4 uG6;
uniform sampler2D tFastM;
// METALLIC PAINT (G215, the user: "allow for metallic paint on the global
// fuselage and for the decals"). x = the flake, 0..1. A metallic paint is
// metal flake in a pigment under a clear coat: the material's metalness is
// raised toward the flake's (the factory does that), and the flake breaks
// the roughness up at a scale far below the sheet's so the reflection
// SPARKLES instead of reading as one polished plate.
uniform float uFlake;
uniform sampler2D tAtlas;
uniform int  uDecN;
uniform vec4 uDecA[AERO_MAXD];
uniform vec4 uDecB[AERO_MAXD];
uniform vec4 uDecC[AERO_MAXD];  // w: the switches and the metal (aeroDecPack)
uniform float uInset;
// THE THREE DISPLAY GAINS (G206) — shared; see aeroSharedU. x members and
// tapes, y sag and dish, z the large-scale field. uGGain was one x4 over
// everything, and that one number was most of the waffle.
uniform vec3 uGain;
uniform vec3 uGainW;     // the same three for the wing and the tail (G206.3)
// THE LARGE-SCALE FIELD (G206): x amplitude m, y wavelength m, z roughness
// gain. Per material, off the finish row times the section's own dial.
uniform vec4 uField;
// THE CABIN (G206.1): uCabin.x the darkening (shared); uInside.x this
// material is inside on both faces, uInside.y on its BACK face only (the
// exterior skin seen from within)
uniform vec4 uCabin;
uniform vec2 uInside;
uniform vec4 uFootA;     // THE FOOTWELL (G272), see aeroSharedU0
uniform vec4 uFootB;
uniform vec4 uHole[2];   // THE HOLES IN THE PLATE (G279), see aeroSharedU0
uniform float uHoleOk;   // 1 on the instrument facia only
// MARKINGS LAND ON PAINTWORK ONLY (G207, the user: "the box projection
// should exclude the engine, the prop, the landing gears, the interior, the
// fuel tanks and the truss"). 1 on the exterior skin, the flying surfaces,
// the cowl and the spats; 0 on everything else.
uniform float uDecOk;
uniform vec4 uG4;   // x realRise  y realHalfW(m)  z lePolish(chord frac)  w realFast
// uG5.w was a wing? FLAG and is a surface CLASS now (G108): 0 the body,
// 1 the wing, 2 the tail (the fin), 3 the stabiliser (27 Oct). Everything that tested > 0.5 for "is this a
// flying surface" still reads true for both 1 and 2, which is why the widening
// cost nothing — and the decal loop can finally tell a fin from a wing.
uniform vec4 uG5;   // x sparFront(chord frac)  y sparSpan  z tipStart  w class
uniform vec2  uTileM;      // metres per repeat of the detail sheet
uniform float uFieldM;     // metres per unit of aStruct.xy / of object space
uniform float uSurf;       // SKIN-PROGRAMS: 1 the metric surface field, 0 the triplanar (the header; was AEROSKIN_SURF)
uniform vec2  uDetail;     // x normal scale, y roughness gain
uniform float uAlb;        // how much the detail modulates the albedo
// TRANSPOSE THE TRIPLANAR DETAIL (G125.1): 1 swaps the sheet's axes, so a
// grain that runs along the image runs along the OTHER object axis. It
// exists for the propeller: a laminated blade's glue lines run SPANWISE,
// and the sheet's grain arrived chordwise on the blade face. Triplanar
// branch only — the metric field keeps its own frame. The sampled normal's
// xy is deliberately NOT re-swapped: wood sheets carry nrm 0.30 of an
// already-flat veneer map, and the error is below anything the eye finds.
uniform float uDetRot;
uniform vec4 uWear;        // THE FOUR MACROS (G345): x age  y flight  z bush  w rain
uniform float uWearK;      // how fast THIS material ages; 1.0 = the airframe
// written by the weathering block (aeroweather.js) and spent after it: the
// cover the clear coat loses, and what the grammar reports of its own
// cavities (rivet flanks, tape edges, seams) and its sag valleys
float aeroWxCov = 0.0;
float aeroCav = 0.0;
float aeroDep = 0.0;
// BOX-MAPPED DETAIL (G113.3, the user: "I would much rather have some box
// mapping for the slabs... we cannot rely on geometry for the mapping of
// these parts, but they are also very flat"). uBoxDet mixes the detail
// SHEET's coordinate from the surface field to a craft-space plane; uBoxPlane
// picks which plane, and the CALLER measures it off the panel's own normals
// rather than assuming - which is what makes a canted V-tail resolve itself.
// The STRUCTURE, the leading-edge wash-out and the field-mode decals all keep
// the field: they are different consumers of the same attribute and only the
// microsurface wanted moving.
uniform float uBoxDet;     // 0 the surface field, 1 a craft-space plane
uniform float uBoxPlane;   // 0 (along, up) the flank; 1 (lateral, along) plan
uniform vec4  uGlass;      // x scratch  y wipe  z grime  w rainbow
// computed in roughnessmap_fragment and SPENT in the clearcoat block, which
// runs after it. On a transmission 0.92 / clearcoat 1.0 material the BASE
// roughness barely shows - the clear layer owns the specular - so a scratch
// that only roughened the base was invisible, measured, in two renders that
// came back pixel-identical. A scratch is geometry: it perturbs the clear
// coat normal, and that is what makes it catch the light.
float aeroGDirt = 0.0;
vec3  aeroGRain = vec3(1.0);   // the rainbow, as a tint on the SPECULAR (G206)
uniform vec4  uGlassE;     // the pane's own extent in field metres: lo.xy hi.xy
// THE GLAZING'S BASE NUMBERS (G206): x how far the Fresnel closes the pane
// at the limb, y how much of a lit body colour an opaque pane shows
uniform vec4  uGlassB;
varying vec4 vSurf;
varying vec3 vObjPos;
varying vec3 vObjNrm;
// CRAFT SPACE (G108): metres, x lateral, y aft, z up, ONE frame for the whole
// aeroplane. vObjPos cannot do this job — every layer is in its own local
// frame and its own units (measured on the stock build: the cowl, the gear
// and the crew are in metres, the fin and stab in cage units at 0.745 m each)
// so a projector built on it changes scale at every layer boundary it crosses.
varying vec3 vCraftPos;
varying vec3 vCraftNrm;

// WHERE THE DETAIL SHEET IS READ FROM. The field on a fuselage, a flat plane
// through the craft on a tail surface - and a mix rather than a branch, so
// every fragment in a quad takes one path and the derivatives stay defined.
vec2 aeroDetST() {
  vec2 fieldC = vSurf.xy * uFieldM;
  vec2 boxC = mix(vec2(vCraftPos.y, vCraftPos.z),
                  vec2(vCraftPos.x, vCraftPos.y), step(0.5, uBoxPlane));
  return mix(fieldC, boxC, uBoxDet) / uTileM;
}

vec3 aeroUnpack(vec4 t, float s) {
  vec2 xy = (t.rg * 2.0 - 1.0) * s;
  return vec3(xy, sqrt(max(1.0 - dot(xy, xy), 0.0)));
}

// UDN: the cheap, stable blend for two normals that share a tangent frame —
// the weave of the cloth and the rib the cloth is stretched over. Their
// gradients add, which is what stacking surface features means. It is NOT the
// operator for the triplanar case, where the three samples live in three
// different frames and whiteout is what reorients them.
vec3 aeroUDN(vec3 a, vec3 b) {
  return normalize(vec3(a.xy + b.xy, a.z));
}

// r128's perturbNormal2Arb, split so the frame can be driven by ANY 2-D
// coordinate instead of the hard-coded vUv — which is the whole point, since
// this material binds no map and USE_UV is never defined. Same math, same
// faceDirection. det == 0 (a coordinate that does not vary, i.e. a pole or a
// group with no field) yields scale 0, so the normal is left alone rather
// than becoming NaN.
// signed distance, in metres, to the nearest multiple of p (0 = a member is
// here). p <= 0 means "this construction has none", answered as far away.
float aeroNear(float x, float p) {
  return (p > 0.0) ? (fract(x / p + 0.5) - 0.5) * p : 1e3;
}
// THE NEARER OF TWO MEMBERS (G222, the user: "I'd want the tape lines and the
// rivet lines to coincide. Is that possible?"). An airframe has TWO families
// of member and the grammar draws both: the REAL rings and rails the
// generator knows about (integer stations and levels — the bulkheads, the
// pillars, the longerons) and the METRIC pitch a construction has between
// them. Each family telegraphed its own line and carried its own fastener
// row, so heads landed on lines that were not there and lines ran with no
// heads on them. A skin is screwed to WHATEVER member is under it, so every
// fastener row now takes the nearer of the two — which puts a head on every
// line the grammar draws, and nowhere else. Signed, because the stamp needs
// which side of the row it is on. 1e3 is "this family has none", so the
// other one wins by construction.
float aeroNearer(float a, float b) {
  return (abs(a) < abs(b)) ? a : b;
}

// THE LARGE-SCALE FIELD (G206, the user: "something like a musgrave texture
// at large scale over the whole body"). What every real skin has and no
// tiling sheet can carry: the slow, NON-REPEATING undulation of rolled
// sheet and set panels on metal (0.3-1.5 m, 0.5-2 mm), sanding and glue-line
// ghosts on ply, the barely-there slack of fabric between its stringers.
// Musgrave's hybrid multifractal is the classic generator because it is
// HETEROGENEOUS — smooth in places, busy in others — which is what set
// panels look like, where plain fBm is uniformly busy.
//
// EVALUATED IN METRES, off the surface field (or a craft-space plane on the
// triplanar branch), so it never repeats and stays the same size on every
// layer. The gradient is a fixed METRIC step, not fwidth: a slope must be the
// same slope from every distance, or the undulation breathes with the zoom.
// The sin-hash is the same value noise the grammar's oil-canning seeds on.
float aeroHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
float aeroVNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(aeroHash(i), aeroHash(i + vec2(1.0, 0.0)), u.x),
             mix(aeroHash(i + vec2(0.0, 1.0)), aeroHash(i + vec2(1.0, 1.0)), u.x),
             u.y);
}
float aeroMusgrave(vec2 p) {
  float sum = 0.0, w = 1.0, amp = 1.0, f = 1.0;
  for (int i = 0; i < 4; i++) {
    float s = ((aeroVNoise(p * f) - 0.5) * 2.0 + 0.55) * amp;
    sum += w * s;
    w = clamp(sum, 0.0, 1.0);          // hybrid: the high ground gets busy
    amp *= 0.5; f *= 2.07;
  }
  return sum * 0.55 - 0.45;            // about -1 .. 1
}
// adds the field's height gradient (m/m) to dF and its roughness to rgh;
// returns the field's own value, which the oil-canning reads to vary the
// dish depth. No fetch inside, so the early return is uniform-safe.
float aeroField(vec2 m, inout vec2 dF, inout float rgh) {
  if (uField.x <= 0.0 || uField.y <= 0.0) return 0.0;
  float L = uField.y;
  vec2 p = m / L;
  float e = 0.02;
  float h0 = aeroMusgrave(p);
  float hx = aeroMusgrave(p + vec2(e, 0.0));
  float hy = aeroMusgrave(p + vec2(0.0, e));
  float k = uField.x / (e * L);
  dF.x += (hx - h0) * k;
  dF.y += (hy - h0) * k;
  rgh += h0 * uField.z * 0.12;
  return h0;
}

// THE GRAMMAR. Height GRADIENTS in metres per metre, which is what a
// tangent-space normal is, so every amplitude below is a real dimension and
// not a taste knob. Accumulated as dH and converted once at the end, because
// summing gradients is what stacking surface features actually means.
// THREE ACCUMULATORS SINCE G206, one per display gain: dH is what a member
// prints (tape, telegraphing, fasteners, seams), dS is what the covering does
// between members (sag, dish), dF is the large-scale field. They were one
// sum under one x4, and the sag and dish quadrupled were the waffle.
vec3 aeroStructure(vec2 m, inout float rgh) {
  vec2 dH = vec2(0.0);
  vec2 dS = vec2(0.0);
  vec2 dF = vec2(0.0);
  // the body's gains, or the flying surfaces' (uG5.w is the surface class)
  vec3 gn = (uG5.w > 0.5) ? uGainW : uGain;
  float fw = max(fwidth(m.x) + fwidth(m.y), 1e-6);   // ~metres per pixel
  // the field applies to every skin that declares one, structure or not: a
  // painted strut fairing has no frames and still has set panels
  float fldV = aeroField(m, dF, rgh);
  if (uGOn > 0.5) {

  // THE REAL MEMBERS (G68.1). The metric pitches below place the frames and
  // stringers a construction HAS; these place the ones the generator KNOWS
  // ABOUT — an integer station is a bulkhead or a rib, an integer rail is a
  // longeron or a SPAR. On the fuselage they are the pillars and the named
  // rails; on the wing they are the whole story, because ribs are not evenly
  // spaced across the span (61_gen_frame divides each panel separately) and
  // spars sit at 0.15 and 0.65 chord, which is not a pitch at all.
  //
  // The width is wanted in METRES and the coordinate is an index, so the two
  // derivatives give the conversion. It is well conditioned here — both vary
  // smoothly and near-linearly across a bay — and clamped anyway, because at
  // a silhouette the ratio is meaningless.
  // THE D-SKIN IS SMOOTH, AND NOT ONLY PALE (2026-09-04, the user: "the wing
  // spars are visible everywhere, while IRL the leading edge is smooth. Could
  // we limit the ribbed normal to the wing but the leading edge"). The band
  // below already existed — as a ROUGHNESS and an albedo feature, further
  // down — because a leading edge is a metal D-skin wrapped over the front of
  // the ribs and bonded to the front spar. That is a stressed shell, not
  // fabric pulled over stations: nothing telegraphs through it, there is no
  // sag between the ribs under it, and the front spar it is bonded to is the
  // one member on a wing that cannot print. So the same band that pales the
  // paint now also silences the RELIEF, over the same distance in metres from
  // the edge and off the same uniform, and everything aft of it is unchanged.
  //
  // AND IT IS A CUT, NOT A FADE (the user, on the first version, tracing the
  // line on a screenshot: "rather than a progressive disparition of the
  // normal, maybe we should just cut the marks from that line onwards? The
  // real things put a smooth semirigid thing in front of the spars, so it
  // starts sharp"). That is right, and for a physical reason: the D-skin's aft
  // edge is a LAP JOINT onto the covering, not a blend — the ribs print
  // through right up to it and not at all in front of it. A ramp over 120 mm
  // was a haze where a real wing has an edge. The transition is one fragment
  // wide (fw is this pixel's own footprint in metres), which is a hard line
  // that still does not crawl at a distance.
  // NO BACKTICKS IN HERE — this whole block is a template literal and a stray
  // one ends it mid-shader. It has now cost three debugging rounds.
  float leK = (uG4.z > 0.0 && uG5.w > 0.5)
    ? smoothstep(uG4.z - fw, uG4.z + fw, max(m.y, 0.0)) : 1.0;
  // BOTH FAMILIES' DISTANCES, IN ONE PLACE (G222). They were computed in two
  // scopes — the real members inside the branch below, the metric ones after
  // it — which is why nothing could put a fastener on both. 1e3 = absent.
  float dSt = 1e3, dLv = 1e3;
  float df = aeroNear(m.x, uG0.x);      // to the nearest metric frame
  float ds = aeroNear(m.y, uG0.y);      // to the nearest metric stringer
  // THE TAIL WEARS THE WING'S MEMBERS, ON ITS OWN METRIC RIBS (WS-158, the user 1 Dec: "The DC-3 and the PA-28 don't
  // show any normals on the fin and stabs"). A tail (class 2 the fin, 3 the stab) states its rib pitch in metres
  // (uG0.x, ribM - its field is too coarse for the index, G97), and that pitch carried only the grammar's TAPE: on
  // alloy 0.08 mm, a fourteenth of the 1.1 mm member print every wing rib wears - the metal tails drew flat beside
  // their wings. So a tail's rib IS the wing's member: the same print, the same rivets on it, the same LE cut,
  // at the metric distance; no index rail (the spars stay off: a fract of the coarse rail wanders), no index sag
  // (the metric sag below keeps the fabric's), and no tape on top (the wing has none: the print is the member).
  float aeroTailRib = (uG5.w > 1.5 && uG0.x > 0.0) ? 1.0 : 0.0;
  if (uG4.x > 0.0) {
    float mSt = clamp(fwidth(m.x) / max(fwidth(vSurf.z), 1e-5), 0.02, 4.0);
    float mLv = clamp(fwidth(m.y) / max(fwidth(vSurf.w), 1e-5), 0.02, 4.0);
    dSt = (aeroTailRib > 0.5) ? df : (fract(vSurf.z + 0.5) - 0.5) * mSt;   // metres to the ring
    dLv = (aeroTailRib > 0.5) ? 1e3 : (fract(vSurf.w + 0.5) - 0.5) * mLv;  // metres to the rail
    float w2 = max(uG4.y * uG4.y, 1e-8);
    dH.x += leK * uG4.x * (-2.0 * dSt / w2) * exp(-dSt * dSt / w2);
    dH.y += leK * uG4.x * (-2.0 * dLv / w2) * exp(-dLv * dLv / w2);
    // and the SAG between ribs, which on a fabric wing is the whole look:
    // the covering is pulled between them and the tape rides the ridge
    if (uG1.z > 0.0 && aeroTailRib < 0.5) {
      // amplitude is frac x the BAY (mSt metres); the chain rule then divides
      // by that same bay, because t is fract(station) and not metres. The
      // first cut multiplied by mSt again at the end, which cancelled the
      // division and left the sag ~2.7x too shallow to see.
      const float PI2 = 3.14159265;
      float t = fract(vSurf.z), sg = sin(PI2 * t);
      dS.x -= leK * uG1.z * uG1.w * pow(max(sg, 1e-4), uG1.w - 1.0)
            * cos(PI2 * t) * PI2;
      aeroDep = max(aeroDep, leK * pow(max(sg, 1e-4), uG1.w));   // G345
    }
    // MEMBER SCREWS (G214) along the real rings and rails of the BODY: the
    // same stamp discipline as the rivet rows (a head smaller than a pixel
    // must be a mipped stamp, not an analytic dome), painted — so they are
    // a normal and a little roughness, never a colour. Where a ring and a
    // rail cross, the stronger head wins rather than summing to a lump.
    if (uG6.w > 0.0 && uG6.x > 0.0 && uG5.w < 0.5) {
      float p3 = uG6.x;
      // G222: on the nearer member of either family, so a head lands on
      // every line the grammar draws
      vec4 fs2 = texture2D(tFastM, vec2(m.y / p3, aeroNearer(dSt, df) / p3 + 0.5));
      vec4 ff2 = texture2D(tFastM, vec2(m.x / p3, aeroNearer(dLv, ds) / p3 + 0.5));
      float ms2 = 1.0 - smoothstep(uG6.y - fw, uG6.y + fw, abs(aeroNearer(dSt, df)));
      float mf2 = 1.0 - smoothstep(uG6.y - fw, uG6.y + fw, abs(aeroNearer(dLv, ds)));
      vec2 g2 = (fs2.rg * 2.0 - 1.0) * ms2;
      vec2 g3 = (ff2.rg * 2.0 - 1.0) * mf2;
      vec2 gg2 = (dot(g2, g2) > dot(g3, g3)) ? g2 : g3;
      dH.x += -gg2.x * uG6.z;
      dH.y +=  gg2.y * uG6.z;
      rgh += ((fs2.b - 0.5) * ms2 + (ff2.b - 0.5) * mf2) * 0.25;
    }
    // fasteners along the real members: rib lacing, or the spar-cap rivets
    if (uG4.w > 0.0 && uG2.y > 0.0) {
      float p2 = uG2.y;
      vec4 fr = texture2D(tFast, vec2(m.y / p2, dSt / p2 + 0.5));
      float mr = (1.0 - smoothstep(uG2.z - fw, uG2.z + fw, abs(dSt))) * leK;
      vec2 gr = (fr.rg * 2.0 - 1.0) * mr;
      dH.x += -gr.x * uG4.w;
      dH.y +=  gr.y * uG4.w;
      rgh += (fr.b - 0.5) * mr * 0.5;
    }
  }

  // THE WASHED-OUT LEADING EDGE, which the user named as one of the three
  // things the old yellow plane got right. It is not a normal feature at
  // all: the LE is a metal D-skin on a fabric wing and bare polished alloy on
  // a metal one, so it is SMOOTHER and LIGHTER than the covering behind it.
  //
  // IN METRES FROM THE EDGE, not in chord fraction. A fraction makes the band
  // narrow where the chord is short and wide where it is long — on this
  // aeroplane's fin, whose dorsal carries a 3.9 m root chord against a 0.6 m
  // tip, that is narrow at the root and wide at the tip, which is the exact
  // opposite of a real D-skin. sC is already metres from the leading edge, so
  // the honest version is also the simpler one.
  if (uG4.z > 0.0 && uG5.w > 0.5)
    rgh -= (1.0 - smoothstep(0.0, uG4.z, max(m.y, 0.0))) * 0.30;

  // ...and the ONE distance each way that every fastener row rides (G222):
  // the nearer member, whichever family it belongs to
  float dA = aeroNearer(dSt, df);       // to the nearest frame, either kind
  float dB = aeroNearer(dLv, ds);       // to the nearest longeron, either kind

  // TAPE / TELEGRAPHING. On fabric this is the 50 mm surface tape doped over
  // every rib and former, and it is the single feature that makes a covered
  // airframe read as covered. On ply and alloy the same term is the member
  // itself printing faintly through the skin.
  if (uG1.y > 0.0 && uG1.x > 0.0 && aeroTailRib < 0.5) {
    float w2 = uG1.x * uG1.x;
    dH.x += uG1.y * (-2.0 * df / w2) * exp(-df * df / w2);
    dH.y += uG1.y * (-2.0 * ds / w2) * exp(-ds * ds / w2);
  }

  // SAG. Fabric slack between members, FLAT-BOTTOMED: the exponent is what
  // makes it a membrane under tension instead of a sine wave, and 1.4 is the
  // number the old bump sheet used because it read right.
  if (uG1.z > 0.0) {
    const float PI = 3.14159265;
    // ONE DIRECTION ON A FABRIC FUSELAGE (G206): a construction whose
    // framePitch is 0 (tube + fabric, since the covering touches only the
    // stringers) sags ACROSS the stringers and nowhere else — this is what
    // makes a Cub read as flat with long lines rather than as a quilt.
    if (uG0.x > 0.0) {
      float t = fract(m.x / uG0.x), s = sin(PI * t);
      dS.x -= uG1.z * uG0.x * uG1.w * pow(max(s, 1e-4), uG1.w - 1.0)
            * cos(PI * t) * PI / uG0.x;
      aeroDep = max(aeroDep, pow(max(s, 1e-4), uG1.w));   // G345
    }
    if (uG0.y > 0.0) {
      float t = fract(m.y / uG0.y), s = sin(PI * t);
      dS.y -= uG1.z * uG0.y * uG1.w * pow(max(s, 1e-4), uG1.w - 1.0)
            * cos(PI * t) * PI / uG0.y;
      aeroDep = max(aeroDep, pow(max(s, 1e-4), uG1.w));   // G345
    }
  }

  // OIL-CANNING. A dish per cell, seeded on the cell so it is stable frame to
  // frame, and it DISHES IN more than it bulges — which is what an unloaded
  // metal panel actually does, and what makes metal read as metal in raking
  // light. Nothing else in this file is doing that job.
  // ...AND IRREGULAR (G206). A dish in EVERY cell at a regular sin*sin is a
  // waffle by construction, whatever the depth. Real oil-canning is one bay
  // in two or three, each its own depth, and the large-scale field bends
  // the depth again so no two neighbours read alike.
  if (abs(uG2.x) > 0.0 && uG0.x > 0.0 && uG0.y > 0.0) {
    const float PI = 3.14159265;
    vec2 cell = floor(vec2(m.x / uG0.x, m.y / uG0.y));
    float h = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
    float on = smoothstep(0.40, 0.60, h);
    float a = uG2.x * (0.35 + 1.1 * h) * on
            * (0.6 + 0.8 * clamp(fldV + 0.5, 0.0, 1.0));
    float tx = fract(m.x / uG0.x), ty = fract(m.y / uG0.y);
    dS.x += a * PI / uG0.x * cos(PI * tx) * sin(PI * ty);
    dS.y += a * PI / uG0.y * sin(PI * tx) * cos(PI * ty);
  }

  // PANEL LINES and LAPS. The boundary is a groove; on alloy it also carries
  // a step of one sheet thickness, and the lap always faces AFT so the
  // airflow cannot lift the edge. A step is a delta in the gradient, so it is
  // spread over a ramp no narrower than a pixel or it aliases into confetti.
  float dpA = aeroNear(m.x, uG0.z), dpB = aeroNear(m.y, uG0.w);
  // ---------------------------------------------------------------------
  // A SHEET EDGE STOPS WHERE THE SHEET RUN STOPS (user, 2026-08-31: "the
  // bump line of the texturing riding along the waist should end at the
  // window pillar (the one in front of the pilot), and not extend into the
  // nose part").
  //
  // The line the user is looking at is the LONGITUDINAL LAP: measured on
  // their own build the skin grammar is wood — partingW 0, so it is not
  // the mould line — with panelAround 0.85 and a 0.4 mm step, three times
  // the tape's 0.12 mm rise, and at 850 mm round the section one of those
  // laps lands exactly on sC = 0, which IS the waist rail.
  //
  // sL = 0 is already the windscreen base ring, by the definition the join
  // has used since G49 (_cage_gen.js's own sLOf), so "stop it at the window
  // pillar" needs no new uniform and no new attribute: it is m.x >= 0.
  //
  // WHAT IS MASKED AND WHAT IS NOT, because they are different things:
  //   * the longitudinal LAP and the mould PARTING LINE are sheet edges, and
  //     the nose deck is a different sheet run — they stop.
  //   * the tape / telegraphing over the STRINGERS does not: a longeron runs
  //     forward through the firewall, and its print on the skin runs with it.
  //   * the circumferential lap (dpA, along the body) does not: the nose has
  //     its own frames and its own seams round the section.
  //
  // BODY ONLY. On a wing or a tail sL is a spanwise coordinate, not a
  // station aft of a firewall, so masking m.x < 0 there would strip the laps
  // off one half of the surface. uG5.w is the surface CLASS: 0 the body.
  float runFwd = (uG5.w < 0.5)
    ? smoothstep(-0.045, 0.005, m.x)
    : 1.0;
  if (uG3.x > 0.0) {
    // THE LINE IS THE SHEET EDGE, and a sheet edge is half a millimetre —
    // never the 22 mm of the lap itself. Widening the groove to the lap width
    // turned a panel line into a broad soft swell you had to be told about.
    // The lap's own width is what the STEP is spread over, below.
    float w = max(0.0006, fw * 0.8), w2 = w * w;
    float d = 0.00035;                       // groove depth, metres
    dH.x += 2.0 * d * dpA / w2 * exp(-dpA * dpA / w2);
    // the LONGITUDINAL groove fades out forward of the window pillar
    dH.y += runFwd * 2.0 * d * dpB / w2 * exp(-dpB * dpB / w2);
    // and the LAP STEP: one sheet thickness, spread over a ramp no narrower
    // than a pixel or it aliases into confetti. It faces AFT, so the forward
    // sheet lies on top and the airflow cannot lift the edge.
    float ramp = max(uG3.x * 0.5, fw * 1.5);
    if (uG0.z > 0.0 && abs(dpA) < ramp) dH.x -= uG3.y / ramp;
    rgh += uG3.w * (exp(-dpA * dpA / w2) + runFwd * exp(-dpB * dpB / w2));
    aeroCav += 0.8 * (exp(-dpA * dpA / w2) + runFwd * exp(-dpB * dpB / w2));   // G345
  }
  // THE MOULD PARTING LINE, and it needs no pitch at all: a moulded fuselage
  // splits at the waterline, and the waist rail IS sC = 0.
  if (uG3.z > 0.0) {
    float w2 = uG3.z * uG3.z;
    // and it stops at the same station, for the same reason: the nose is a
    // different moulding, so the shell's own split does not run through it
    dH.y += runFwd * 2.0 * 0.0004 * m.y / w2 * exp(-m.y * m.y / w2);
  }

  // FASTENERS. The row is ON the member; the panel edge is a few millimetres
  // away, which is the 2D edge-distance rule showing itself for free.
  if (uG2.w > 0.0 && uG2.y > 0.0) {
    float p = uG2.y, rw = uG2.z;
    // along a stringer the row runs ALONG the body; along a frame it runs
    // AROUND the section. Same tile, two orientations.
    // G222: the SAME two distances the tape and the member screws use — a
    // rivet row that rode only the metric pitch put heads where the user's
    // build (tape rise 0, the real rings carrying every visible line) drew
    // no line at all.
    vec4 fs = texture2D(tFast, vec2(m.x / p, dB / p + 0.5));
    vec4 ff = texture2D(tFast, vec2(m.y / p, dA / p + 0.5));
    float ms = 1.0 - smoothstep(rw - fw, rw + fw, abs(dB));
    float mf = 1.0 - smoothstep(rw - fw, rw + fw, abs(dA));
    // a row is silenced only when NEITHER family has a member that way
    if (uG0.y <= 0.0 && uG4.x <= 0.0) ms = 0.0;
    if (uG0.x <= 0.0 && uG4.x <= 0.0) mf = 0.0;
    vec2 gs = (fs.rg * 2.0 - 1.0) * ms;
    vec2 gf = (ff.rg * 2.0 - 1.0) * mf;
    // the two rows cross on a member intersection: take the stronger head
    // rather than summing, or the crossing grows a lump no aeroplane has
    vec2 gg = (dot(gs, gs) > dot(gf, gf)) ? gs : gf;
    dH.x += -gg.x * uG2.w;
    dH.y +=  gg.y * uG2.w;
    rgh += (fs.b - 0.5) * ms * 0.5 + (ff.b - 0.5) * mf * 0.5;
  }

  // A DISPLAY GAIN, AND IT IS NAMED AS ONE. Every amplitude above is a real
  // dimension, so dH is the true slope of the real surface — and the true
  // slope of a 0.65 mm rib tape over a 50 mm shoulder is 1.3 %, which is
  // 0.6 degrees and reads as nothing at all. Real tapes are legible across an
  // airfield anyway, because a doped tape has a pinked edge and a lip of dope
  // that a Gaussian does not, and because the sun is a harder source than six
  // shop lamps. Rather than corrupt the grammar's numbers to compensate — they
  // are the honest ones, and G68's whole claim is that they are real — the
  // exaggeration lives HERE, in one uniform, where it is visible and tunable.
  // Same posture as garage.js's nrmScale, which was 0.9 over a normalised
  // field for the same reason.
  //
  // THREE GAINS (G206), not one: the tape's exaggeration was never the sag's
  // to borrow. uGain.x exaggerates what a member prints, uGain.y what the
  // covering does between members (near 1: those numbers were honest and
  // were quadrupled), uGain.z the large-scale field. All three are the lab's.
  }
  // THE CAVITY (G345): the slope magnitude of what the members print is a
  // ring round every rivet head and a line along every tape edge and lap —
  // exactly where dirt gathers. The weathering block reads it.
  aeroCav = clamp(aeroCav + 6.0 * length(dH * gn.x + dS * gn.y), 0.0, 1.0);
  return normalize(vec3(-(dH.x * gn.x + dS.x * gn.y + dF.x * gn.z),
                         (dH.y * gn.x + dS.y * gn.y + dF.y * gn.z),
                         1.0));
}

void aeroFrame(vec3 eye, vec3 N, vec2 st, float fd, out vec3 T, out vec3 B) {
  vec3 q0 = vec3(dFdx(eye.x), dFdx(eye.y), dFdx(eye.z));
  vec3 q1 = vec3(dFdy(eye.x), dFdy(eye.y), dFdy(eye.z));
  vec2 s0 = dFdx(st), s1 = dFdy(st);
  vec3 q1p = cross(q1, N), q0p = cross(N, q0);
  T = q1p * s0.x + q0p * s1.x;
  B = q1p * s0.y + q0p * s1.y;
  float det = max(dot(T, T), dot(B, B));
  float sc = (det == 0.0) ? 0.0 : fd * inversesqrt(det);
  T *= sc; B *= sc;
}
`;

// THE ALBEDO. v1 of the layer stack the user specified — "base material from
// the configurator, per section -> color picker tinting the albedo ->
// orthographic projection -> decals". The first two land here; the projection
// and the decals are G69, and they composite on top of exactly this.
//
// There is no colour map, by design (see the header): the detail sheet
// modulates VALUE only, off the same roughness channel that already carries
// the weave, so a raised thread reads slightly differently from the valley
// beside it without a second sampler and without fighting the colour picker.
// THE COLOUR LIVES ON material.color, NOT IN A UNIFORM, and that is a join
// requirement rather than a style choice. `_cage_join.js`'s snapshot reads
// `m0.color.getHex()` off every material it freezes — it is how the flown
// aeroplane learns what the editor's aeroplane looked like — so a material
// that hides its albedo in a uniform snapshots as WHITE. Putting the
// resolved colour (the finish's base, or the section's pick) on `color`
// keeps that path working untouched, makes the material introspectable, and
// costs nothing: `diffuse` is already in the shader.
//
// It round-trips exactly, because r128 feeds `color` to the shader as linear
// and takes it back out the same way — so the value the join carries is the
// value the game re-applies.
// THE HOLE IN THE PLATE (G279, the user: "the band of the attitude
// indicator still sticks out ... it's unacceptable to have dozens of
// centimetres of extra visible geometry"). A real panel has a round cut-out
// per instrument and the case sits BEHIND it; this plate is one solid
// cage face, so the attitude ball had been stood in front of it, its drum
// oversize to fill the window from every seat, and the drum's rim showed
// above the bezel. Now the facia's own shader discards a disc round each
// AI (in craft space — the same frame the footwell and the box projector
// read), and the ball is an ordinary sphere in a closed can behind the
// plate, seen only through the window. Nothing stands proud, nothing can
// poke out: what is not in the hole is behind an opaque plate.
const AERO_HOLE_FS = `
  if (uHoleOk > 0.5) {
    for (int i = 0; i < 2; i++) {
      vec3 aeroHd = vCraftPos - uHole[i].xyz;
      if (uHole[i].w > 0.0 && dot(aeroHd, aeroHd) < uHole[i].w * uHole[i].w) discard;
    }
  }
`;
const AERO_ALBEDO_FS = `
  // declared HERE, and used again in the surface pass below: map_fragment
  // runs before normal_fragment_maps, so this is the earlier of the two and
  // the one that owns the name.
  vec2 aeroM = vSurf.xy * uFieldM;
  float aeroDecR = 0.0;
  float aeroDecM = 0.0;      // G215: how much of the pixel a METALLIC marking covers
  float aeroD = 0.0;
  if (uSurf > 0.5) {
    // (a branch on a UNIFORM: every fragment of the draw takes it, so the mip level stays defined - the header)
    aeroD = texture2D(tDetail, aeroDetST()).b;
  } else {
    vec3 aeroW0 = pow(abs(normalize(vObjNrm)), vec3(4.0));
    aeroW0 /= (aeroW0.x + aeroW0.y + aeroW0.z);
    vec3 aeroP0 = vObjPos * uFieldM;
    aeroD = texture2D(tDetail, aeroP0.zy / uTileM).b * aeroW0.x
          + texture2D(tDetail, aeroP0.xz / uTileM).b * aeroW0.y
          + texture2D(tDetail, aeroP0.xy / uTileM).b * aeroW0.z;
  }
  diffuseColor.rgb *= 1.0 + uAlb * (aeroD - 0.85);
  // THE DECALS, last in the albedo stack — "base material from the
  // configurator, per section -> color picker tinting the albedo ->
  // orthographic projection -> decals", in the user's own order.
  //
  // THE LOOP IS UNIFORM, deliberately. Its bound is a constant and its break
  // is on a UNIFORM, so every fragment in a quad takes the same path and
  // texture2D's derivatives are defined. A per-fragment continue for an
  // out-of-bounds decal would be the obvious way to write this and it is
  // wrong: divergent flow makes the mip level undefined, which shows up as
  // the decal's edge crawling and nowhere else.
  // THE BOX PROJECTOR WORKS IN CRAFT SPACE, and every axis convention is
  // baked into uCraftInv on the way in — so there is no axis juggling here,
  // no handedness to get wrong, and no uSideAxis. x is lateral, y runs AFT
  // (the same sense the surface field's sL runs, so the station slider means
  // one thing in both modes), z is up, all in metres.
  //
  // vObjPos CANNOT DO THIS JOB, and it took a picture to see why. Every layer
  // is in its own local frame and its own units: measured on the stock build,
  // the cowl, the gear and the crew are in metres (uFieldM 1) while the fin
  // and stab are in cage units (0.745). A projector built on vObjPos placed
  // the marking at a different scale on every layer it crossed — which is why
  // a registration walked up to the cowl seam and stopped dead there.
  vec3 aeroA = vCraftPos;
  float aeroSideF = (aeroA.x < 0.0) ? -1.0 : 1.0;
  for (int di = 0; di < AERO_MAXD; ++di) {
    // PHONE-EDIT-PERF (2 Nov, A0-approved desktop candidate 1): a section that takes no marking (uDecOk 0: the interior,
    // the hardware, the booms - aeroDecOk answers 0, 0.5 for paint without letters, or 1) leaves the loop at once. Its weight w was 0 on every pass, so
    // every pass added nothing (mix(x, dc, 0) is x; the accumulators start at 0): the same pixels, without 8 atlas
    // fetches and their SDF fwidth a fragment. uDecOk is a uniform, so the flow stays uniform (fwidth below is safe)
    if (di >= uDecN || uDecOk < 0.25) break;
    // WHICH SURFACES THIS ONE LANDS ON, by class rather than by a
    // fuselage/flying/both scalar — the fin belongs with the fuselage and the
    // wing does not, and the old scalar could not say so.
    // LIVERY-10: the slot's switches (aeroDecPack: bits 0-3 the classes in uG5.w's order - 2 the fin, 3 the stabiliser)
    int dBits = int(floor(uDecC[di].w));
    float dMetal = fract(uDecC[di].w) * 2.0;
    float dNoMir = float((dBits >> 6) & 1);
    float dSdf = float((dBits >> 7) & 3);
    float onMe = float((dBits >> int(clamp(uG5.w, 0.0, 3.0) + 0.5)) & 1);
    // THE FAR FLANK READS BACKWARDS unless its along-body axis is negated —
    // G4.5's trap, arriving by a new route. sL runs aft and is NOT mirrored,
    // so the glyph is laid out in the same physical direction on both sides;
    // seen from the other side that direction runs the other way across the
    // eye. CRAFT SPACE names the lateral axis for us now (G108 retired
    // uSideAxis, which had been declared, defaulted and never passed by any
    // caller since G69 — so it claimed "z in the flown model frame" and was
    // 0 everywhere), and the positive flank is the one to mirror. Same answer G4.5 reached — "walk the far
    // arc BACKWARDS and flip nothing" - applied to a coordinate. WHICH sign
    // is measured, not derived: on this build the flank whose registration
    // reads backwards is the one at negative x, and reasoning about the
    // handedness of the cage frame got it wrong twice before the picture
    // settled it.
    // THE COORDINATE, one of three, chosen by a uniform and MIXED rather than
    // branched: a per-fragment branch around a texture2D makes the mip level
    // undefined, and this loop's whole shape exists to avoid that.
    //
    //   FIELD  metres along and around the body. It wraps, which is what a
    //          fuselage marking must do, and it is meaningless where there is
    //          no field — so on the triplanar branch it is not offered.
    //   SIDE   an orthographic projection in (along, up): the flank view. A
    //          marking runs continuously from the fuselage onto the fin,
    //          which was the user's "the fuselage projection and the fin
    //          projection should be one".
    //   PLAN   the same in (lateral, along): a stripe crosses both wings as
    //          one thing, because that is what looking down at it does.
    float mode = float((dBits >> 4) & 3);
    // A REGISTRATION MIRRORS AND PAINT DOES NOT (G162). aeroSideF negates the
    // along-body axis on the far flank so a marking reads the right way round
    // from both sides — correct for letters, wrong for a livery: a sweep that
    // rises aft on this side would rise FORE on the other, which no aeroplane
    // has ever been painted. dNoMir picks, and 0 is the old behaviour.
    float mir = mix(aeroSideF, 1.0, step(0.5, dNoMir));
    vec2 fieldC = vec2((aeroM.x - uDecA[di].x) * mir,
                        aeroM.y - uDecA[di].y);
    // SIDE mirrors the far flank exactly as the field does, and for the same
    // reason: the glyph is laid out along one physical direction, and seen
    // from the other side that direction crosses the eye the other way.
    // PLAN does not — a plan view has one handedness and a stripe drawn
    // across the span is the same stripe from either wing tip.
    // G3542 (AIRCRAFT-LOOKS, the user's playtest 24 Oct: "a registration on the wing gives mirrored text on the other
    // side"): ...BUT IT HAS TWO FACES. The plan box paints through the wing, and seen from UNDER it the span crosses the
    // eye the other way - the letters on the lower face read backwards. A marking that mirrors (letters: dNoMir 0)
    // turns its lateral axis about its own centre on a face looking down (the craft normal's z); paint (noMirror)
    // keeps the one handedness, as before.
    float pmir = mix((vCraftNrm.z < 0.0) ? -1.0 : 1.0, 1.0, step(0.5, dNoMir));
    // G3547 (the user, 25 Oct: "the top side and bottom sides should be treated differently, and that should be the same
    // for the stabs and the fins"): the SIDE box's far flank is the face's, not the position's. Both faces of a fin stand
    // the same few cm (a twin boom's the same metre) off the craft's plane, so the position mirrored both or neither and
    // one face read backwards; the normal tells them apart, as aSide does below. Where the face looks up or down (a
    // fuselage's crown and belly) the position decides, as before, and on a flank the two agree.
    float nx = vCraftNrm.x / max(1e-4, length(vCraftNrm));
    float smir = mix((abs(nx) > 0.25) ? sign(nx) : aeroSideF, 1.0, step(0.5, dNoMir));
    vec2 sideC2 = vec2((aeroA.y - uDecA[di].x) * smir,
                        aeroA.z - uDecA[di].y);
    vec2 planC = vec2((aeroA.x - uDecA[di].x) * pmir, aeroA.y - uDecA[di].y);
    vec2 boxC = mix(sideC2, planC, step(1.5, mode));
    // WS-615 (the user 25 Dec: "The wheel fairings should be able to receive the livery too"): ON THE PART, mode 3. The
    // coordinate is the part's own (aeroPartBake: metres aft of the part's middle and above it, in the craft's axes), so
    // the layer fits the part and rides it; the far flank mirrors as SIDE does (smir). The slot's class bits name the parts
    // (bit kind-1), and a fragment on no part (vPart.w 1, the unbound attribute) takes none: a part layer stays off the
    // fuselage, and onMe keeps the other modes off the parts' classes as before.
    float isPart = step(2.5, mode);
    float pKind = floor(vPart.w + 0.5) - 2.0;
    float onPart = (pKind > 0.5) ? float((dBits >> int(clamp(pKind - 1.0, 0.0, 3.0))) & 1) : 0.0;
    onMe = mix(onMe, onPart, isPart);
    boxC = mix(boxC, vec2((vPart.x - uDecA[di].x) * smir, vPart.y - uDecA[di].y), isPart);
    // (SKIN-PROGRAMS: the AEROSKIN_SURF define is the uSurf uniform now. The field/box choice stays the MIX - GATE
    // SKINMAT's projector row: the fetch below must see one coordinate per quad - and the triplanar case is a UNIFORM
    // branch after it, which is uniform control flow, so the derivatives stay defined.)
    vec2 dd = mix(fieldC, boxC, step(0.5, mode));
    if (uSurf < 0.5) {
      // no field here: a triplanar surface has no aStruct to read, so the
      // only honest coordinate is the box one. This is what lets a marking
      // reach the COWL at all — the loop used to be inside the field's own
      // #if, and every analytic surface was outside it.
      dd = boxC;
      if (mode < 0.5) onMe = 0.0;
    }
    // REG-TURN-MIRROR (the user 21 Nov: "For the 2 sides registration, the turn parameter should be applied the other
    // direction to the other face, otherwise they drift in orientation"): a mirrored face (the far flank, the underside)
    // lays the letters along a negated axis, so the same turn tilts them the other way in space - one rising aft, the
    // other fore. The turn takes the face's own mirror sign (the one its coordinate used); paint (noMirror) keeps 1.
    float dsg = mix(mix(mix(mir, smir, step(0.5, mode)), pmir, step(1.5, mode)), smir, isPart);   // (WS-615: a part turns as SIDE)
    float cr = cos(uDecC[di].x), sr = sin(uDecC[di].x) * dsg;
    dd = vec2(dd.x * cr - dd.y * sr, dd.x * sr + dd.y * cr);
    vec2 q = dd / uDecA[di].zw * 0.5 + 0.5;
    vec2 ib = step(vec2(0.0), q) * step(q, vec2(1.0));
    // ONE SIDE, AND ONE BOOM (2026-09-11, the user, of the certification
    // stickers: "Only on 1 side, and only on 1 boom for the twin boom
    // configs"). A box projection paints THROUGH the aeroplane, so a marking
    // aimed at the fin lands on both of its faces — and on a twin boom, on
    // both fins' four faces. Two tests, and it takes BOTH:
    //   the POSITION picks the fin      (x < 0 is the other boom)
    //   the NORMAL picks the face       (x < 0 is the far side of this one)
    // On a centreline fin the first is nearly free (its faces straddle x = 0
    // by the skin's own half thickness) and the second does the work; on a
    // twin boom the first is what keeps the port boom bare. The -0.02 slack
    // is the centreline fin's own half thickness, so a fin ON the centreline
    // is not cut in half by a rounding error.
    float aOne = float((dBits >> 9) & 3);
    // LIVERY-TEXT (9 Nov, the user: "both sides reading right, plus a one-side switch"): 1 is the +x side (the
    // stickers' own, the cage's port), 2 the -x side - the same two tests, the sign turned
    float aSg = (aOne > 1.5) ? -1.0 : 1.0;
    float aSide = step(-0.02, aeroA.x * aSg) * step(0.0, vCraftNrm.x * aSg);
    // (dSdf marks the letters: the one sdf page. uDecOk 0.5, a float: paint yes, letters no)
    // LIVERY-STICKERS: dSdf 1 = letters (a distance field a float declines), 2 = a sticker's field (a float takes it)
    float aLet = step(0.5, dSdf) * step(dSdf, 1.5);
    float w = ib.x * ib.y * uDecC[di].z * onMe
            * (1.0 - aLet * step(uDecOk, 0.75))
            * mix(1.0, aSide, step(0.5, aOne));
    // INSET against mip bleed: at low mip a page averages into its
    // neighbours, and a gutter costs a page of atlas where an inset costs
    // nothing. Sampling always happens — w is what decides, not a branch.
    vec2 auv = uDecB[di].xy + uDecB[di].zw
             * (clamp(q, 0.0, 1.0) * (1.0 - 2.0 * uInset) + uInset);
    vec4 tx = texture2D(tAtlas, auv);
    // THE ATLAS IS AUTHORED sRGB, AND ON r186 THE FLAG IS THE CONVERSION (W0.5a):
    // texture.colorSpace = SRGBColorSpace gives the texture sRGB8 storage and
    // the sampler decodes it in hardware, hand-declared or not. On r128 the
    // flag was inert on a sampler of ours and this line did the decode by
    // hand (sRGBToLinear); keeping that on r186 decoded the atlas TWICE.
    // (No backticks in here: this whole block is a template literal, and a
    // stray one ends it mid-shader. It has cost two debugging rounds.)
    vec3 dc = tx.rgb;
    // THE REGISTRATION IS A DISTANCE FIELD (G212, the user: "either we need
    // higher resolution, or vectorial"). Its page's alpha is a signed
    // distance to the glyph edge, 0.5 AT the edge, so the edge is wherever
    // the threshold falls — at any zoom, one screen pixel wide (fwidth), and
    // the texels behind it can be as coarse as they like. MIXED, not
    // branched: the loop is uniform and fwidth wants every lane.
    float aSdf = step(0.5, dSdf);   // 1 or 2: a distance field
    float aSw = max(fwidth(tx.a) * 0.75, 0.003);
    float aCov = mix(tx.a, smoothstep(0.5 - aSw, 0.5 + aSw, tx.a), aSdf);
    float a = aCov * w;
    diffuseColor.rgb = mix(diffuseColor.rgb, dc, a);
    aeroDecR += a * uDecC[di].y;
    aeroDecM = max(aeroDecM, a * dMetal);
  }
  // and the leading edge is WASHED OUT, not merely polished — the other half
  // of the same feature, and the half garage.js did in its paint sheet
  // (mix toward 0xdfe3e8 at the very edge). Roughness alone reads as a
  // reflection change; the pale band is what makes it look like bare metal
  // ahead of painted fabric.
  // ...AND ONLY ON AN AEROPLANE THAT HAS FLOWN (G187, the user: "the leading
  // edge fading should only be there for weathered aircraft, not for factory
  // fresh"). The wash is paint worn off by rain and bugs, so it rides the
  // condition dial: nothing at factory fresh, full by 'flown' (0.35). The
  // roughness polish above stays — a smooth D-skin is how it is built.
  if (uSurf > 0.5 && uG4.z > 0.0 && uG5.w > 0.5)
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.88, 0.90),
      (1.0 - smoothstep(0.0, uG4.z, max(vSurf.y * uFieldM, 0.0))) * 0.30
      * clamp(uWear.x * uWearK / 0.35, 0.0, 1.0));
  // THE WEATHERING itself (G345) runs at the tail of the SURFACE pass, where
  // the grammar's cavity and the perturbed normal exist — see aeroweather.js.

`;

// THE SURFACE. Replaces normal_fragment_maps, which is where `normal` and
// `faceDirection` already exist and where a tangent frame belongs. It also
// writes roughnessFactor and metalnessFactor: the stock roughnessmap_fragment
// and metalnessmap_fragment run EARLIER (before faceDirection exists) and are
// left in place to declare them from the scalars, so this only has to modulate.
//
// The triplanar blend is WHITEOUT, not UDN. UDN is the right operator for
// stacking wrinkles that share a frame; across three planes the samples live
// in three DIFFERENT frames, and whiteout is the blend that reorients each
// into object space before mixing.
const AERO_SURFACE_FS = `
if (uSurf > 0.5) {
  vec2 aeroST = aeroDetST();
  vec4 aeroT = texture2D(tDetail, aeroST);
  vec3 aeroN = aeroUnpack(aeroT, uDetail.x);
  // THE STRUCTURE ON TOP OF THE MICROSURFACE, and UDN is the right operator
  // for it: both live in the SAME tangent frame — one is the weave of the
  // cloth, the other is the rib the cloth is stretched over — so their
  // gradients add, and one frame application converts the total.
  float aeroRA = 0.0;
  vec3 aeroSN = aeroStructure(aeroM, aeroRA);
  aeroN = aeroUDN(aeroN, aeroSN);
  vec3 aeroTan, aeroBit;
  aeroFrame(-vViewPosition, normal, aeroST, faceDirection, aeroTan, aeroBit);
  normal = normalize(aeroTan * aeroN.x + aeroBit * aeroN.y + normal * aeroN.z);
  roughnessFactor *= mix(1.0, aeroT.b / 0.85, uDetail.y);
  // a decal is a paint film: it is smoother than what it sits on, which is
  // most of why a vinyl registration reads as applied rather than printed
  roughnessFactor = clamp(roughnessFactor + aeroRA + aeroDecR, 0.02, 1.0);
  metalnessFactor *= aeroT.a;
  // THE FLAKE (G215): the detail sheet read at a twelfth of its tile is a
  // fine, stable, non-repeating-enough breakup; it opens the roughness where
  // a flake faces the light and closes it beside. A METALLIC MARKING raises
  // the metalness where it covers the pixel — the ink becomes flake too.
  {
    float aeroFl = texture2D(tDetail, aeroST * 12.0).b;
    float aeroFlake = max(uFlake, aeroDecM);
    roughnessFactor = mix(roughnessFactor,
      clamp(roughnessFactor * (0.55 + 1.6 * (aeroFl - 0.80) * 5.0 + 0.45), 0.02, 1.0),
      aeroFlake * 0.6);
    metalnessFactor = mix(metalnessFactor, 0.85, aeroDecM);
  }
} else {
  vec3 aeroGN = normalize(vObjNrm) * faceDirection;
  vec3 aeroW = pow(abs(aeroGN), vec3(4.0));
  aeroW /= (aeroW.x + aeroW.y + aeroW.z);
  vec3 aeroP = vObjPos * uFieldM;
  vec2 aeroMX = vec2(aeroP.z * sign(aeroGN.x), aeroP.y) / uTileM;
  vec2 aeroMY = vec2(aeroP.x * sign(aeroGN.y), aeroP.z) / uTileM;
  vec2 aeroMZ = vec2(-aeroP.x * sign(aeroGN.z), aeroP.y) / uTileM;
  aeroMX = mix(aeroMX, aeroMX.yx, uDetRot);
  aeroMY = mix(aeroMY, aeroMY.yx, uDetRot);
  aeroMZ = mix(aeroMZ, aeroMZ.yx, uDetRot);
  vec4 aeroTX = texture2D(tDetail, aeroMX);
  vec4 aeroTY = texture2D(tDetail, aeroMY);
  vec4 aeroTZ = texture2D(tDetail, aeroMZ);
  vec3 aeroNX = aeroUnpack(aeroTX, uDetail.x);
  vec3 aeroNY = aeroUnpack(aeroTY, uDetail.x);
  vec3 aeroNZ = aeroUnpack(aeroTZ, uDetail.x);
  aeroNX = vec3(aeroNX.xy + aeroGN.zy, abs(aeroNX.z) * aeroGN.x);
  aeroNY = vec3(aeroNY.xy + aeroGN.xz, abs(aeroNY.z) * aeroGN.y);
  aeroNZ = vec3(aeroNZ.xy + aeroGN.xy, abs(aeroNZ.z) * aeroGN.z);
  vec3 aeroON = normalize(aeroNX.zyx * aeroW.x + aeroNY.xzy * aeroW.y
                        + aeroNZ.xyz * aeroW.z);
  normal = normalize(normalMatrix * aeroON);
  float aeroR = aeroTX.b * aeroW.x + aeroTY.b * aeroW.y + aeroTZ.b * aeroW.z;
  float aeroMet = aeroTX.a * aeroW.x + aeroTY.a * aeroW.y + aeroTZ.a * aeroW.z;
  roughnessFactor *= mix(1.0, aeroR / 0.85, uDetail.y);
  metalnessFactor *= aeroMet;
  // G215: the flake on a triplanar surface (the cowl, the spats)
  {
    float aeroFl = aeroTX.b * aeroW.x + aeroTY.b * aeroW.y + aeroTZ.b * aeroW.z;
    float aeroFlake = max(uFlake, aeroDecM);
    roughnessFactor = mix(roughnessFactor,
      clamp(roughnessFactor * (0.55 + 1.6 * (aeroFl - 0.80) * 5.0 + 0.45), 0.02, 1.0),
      aeroFlake * 0.6);
    metalnessFactor = mix(metalnessFactor, 0.85, aeroDecM);
  }
  // THE FIELD ON A SURFACE WITH NO FIELD (G206): the cowl, the spats, the
  // struts, the gear legs. A craft-space plane stands in for the metric
  // field — the flank plane where the normal is sideways, the plan plane
  // where it faces up — MIXED, never branched, so every fragment in a quad
  // takes one path and the derivatives aeroFrame needs stay defined. The
  // frames are y-up (the wear pass relies on the same fact).
  {
    float aeroUp = clamp(abs(normalize(vObjNrm).y), 0.0, 1.0);
    vec2 aeroFC = mix(vCraftPos.yz, vCraftPos.xy, aeroUp * aeroUp);
    vec2 aeroDF = vec2(0.0);
    float aeroFR = 0.0;
    aeroField(aeroFC, aeroDF, aeroFR);
    vec3 aeroFT, aeroFB;
    aeroFrame(-vViewPosition, normal, aeroFC, faceDirection, aeroFT, aeroFB);
    vec3 aeroFN = normalize(vec3(-aeroDF.x * uGain.z, aeroDF.y * uGain.z, 1.0));
    normal = normalize(aeroFT * aeroFN.x + aeroFB * aeroFN.y + normal * aeroFN.z);
    roughnessFactor += aeroFR;
  }
}

`;

// normalMatrix is declared in the FRAGMENT prefix only under
// OBJECTSPACE_NORMALMAP, so the triplanar branch declares it here. That is
// safe ONLY while no normalMap is bound — and if anyone ever binds one for a
// quick test it is a compile error, not a wrong picture, which is the good
// failure.
const AERO_NMAT_FS = 'uniform mat3 normalMatrix;\n';

// ONE FUNCTION OBJECT, module scope. Its .toString() IS the program cache key
// (see the header), so every AEROSKIN material shares it by REFERENCE and the
// build compiles ONE program for both branches (uSurf, the header) — not two, not thirty.
const AEROSKIN_HOOK = function (shader) {
  if (typeof ATMO !== 'undefined') ATMO.inject(shader);   // S4: the aerial-perspective sampler (a hook of its own loses the prototype's)
  // THE WEATHERING (G345): read here, at compile, and spliced in as text —
  // the same text for every material, so the one-program rule holds
  const lite = aeroLite();                   // PHONE-EDIT-PERF: the phone's tier (above)
  const W = lite ? null : aeroWx();
  const u = this.userData.aeroU;
  for (const k in u) shader.uniforms[k] = u[k];
  // the aeroplane-wide ones, BY REFERENCE: one write reaches every section
  const d = this.userData.aeroD;
  if (d) for (const k in d) shader.uniforms[k] = d[k];
  shader.vertexShader = aeroSkinnedCraft(shader, shader.vertexShader
    .replace('#include <common>', AERO_PARS_VS + '\n#include <common>')
    .replace('#include <begin_vertex>',
             '#include <begin_vertex>\n' + AERO_MAIN_VS));
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>',
             AERO_NMAT_FS + AERO_PARS_FS + (W ? W.AERO_WX_PARS_FS : '')
             + '\n#include <common>')
    .replace('#include <map_fragment>', AERO_HOLE_FS + AERO_ALBEDO_FS)
    .replace('#include <normal_fragment_maps>',
             AERO_SURFACE_FS + (W ? W.AERO_WX_SURF_FS : ''))
    // the clear coat loses what the dirt covers (G345)
    .replace('#include <lights_physical_fragment>',
             '#include <lights_physical_fragment>\n' + (W ? W.AERO_WX_CC_FS : ''))
    // THE CLEAR LAYER FOLLOWS THE RELIEF (G206). three's own chunk puts the
    // clearcoat on nonPerturbedNormal — the smooth mesh — so varnish over a rib
    // tape would reflect the sky as if the tape were not there. A clear coat
    // is brushed ONTO the tapes and the set panels; it takes the perturbed
    // normal. Inert on a Standard material: the include is not in its shader.
    .replace('#include <clearcoat_normal_fragment_begin>',
             '#ifdef USE_CLEARCOAT\n  vec3 clearcoatNormal = normal;\n#endif')   // USE_CLEARCOAT since r13x (W0.5a)
    .replace('#include <lights_fragment_end>', AERO_CABIN_FS);
  if (lite) shader.fragmentShader = aeroLiteFS(shader.fragmentShader);
};

// THE CABIN'S DARKNESS, IN THE SHADER (G206.1). After every light has been
// summed and before the output: an inside fragment keeps (1 - uCabin.x) of
// all of it. Emissive is spared — a lit instrument face is the one thing
// that should glow in a dark cabin. faceDirection is r128's own (+1 front,
// -1 back), declared in normal_fragment_begin, long before this point.
const AERO_CABIN_FS = `
#include <lights_fragment_end>
{
  float aeroInK = max(uInside.x, uInside.y * step(faceDirection, 0.0));
  float aeroCab = 1.0 - uCabin.x * aeroInK;
  // THE FOOTWELL (G272, the user: "everything would normally be very dark
  // [under the dashboard] ... otherwise they will have glowing legs in a
  // dark place"). A box in craft space, the same frame the box projector
  // reads: under the dash's bottom lip (uFootA.z), forward of its aft lip
  // (uFootA.y), inside the cabin's width. Deeper is darker (the floor keeps
  // the whole strength, the lip's underside half of it), and the dark runs
  // aft of the lip further on the floor than at the lip — the seat and the
  // legs shadow the floor between the pedals and the seat, the knees stand
  // in the light. An inside fragment only, like the cabin's own darkness;
  // emissive is spared with it.
  {
    float aeroFdK = clamp((uFootA.z - vCraftPos.z) / max(uFootA.z - uFootA.w, 0.05), 0.0, 1.0);
    float aeroFx = 1.0 - smoothstep(uFootA.x, uFootA.x + uFootB.y, abs(vCraftPos.x));
    float aeroFz = 1.0 - smoothstep(uFootA.z - 0.08, uFootA.z, vCraftPos.z);
    float aeroFy = 1.0 - smoothstep(uFootA.y, uFootA.y + mix(uFootB.z, uFootB.w, aeroFdK), vCraftPos.y);
    float aeroFoot = uFootB.x * aeroFx * aeroFy * aeroFz * (0.5 + 0.5 * aeroFdK);
    aeroCab *= 1.0 - aeroFoot * aeroInK;
  }
  reflectedLight.directDiffuse *= aeroCab;
  reflectedLight.indirectDiffuse *= aeroCab;
  reflectedLight.directSpecular *= aeroCab;
  reflectedLight.indirectSpecular *= aeroCab;
}`;

// THE SAME DARKNESS ON A MATERIAL THAT IS NOT AEROSKIN'S (G206.1): the
// crew's own skinned materials (_cage_char.js) and the flown payload's
// textured buckets. ONE module-level function object, like the other hooks
// and for the same r128 reason (the cache key is its source). It reads the
// same shared block, attached the same way.
const AERO_CABIN_HOOK = function (shader) {
  if (typeof ATMO !== 'undefined') ATMO.inject(shader);   // S4: the aerial-perspective sampler (a hook of its own loses the prototype's)
  const u = this.userData.aeroU;
  for (const k in u) shader.uniforms[k] = u[k];
  const d = this.userData.aeroD;
  if (d) for (const k in d) shader.uniforms[k] = d[k];
  // G272: the footwell is a box in craft space, so this program carries
  // vCraftPos too — after skinning_vertex, so a person's legs are where
  // the skeleton put them, not where the bind pose had them
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>',
             'uniform mat4 uCraftInv;\nvarying vec3 vCraftPos;\n#include <common>')
    .replace('#include <project_vertex>',
             'vCraftPos = (uCraftInv * modelMatrix * vec4(transformed, 1.0)).xyz;\n#include <project_vertex>');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>',
             'uniform vec4 uCabin;\nuniform vec2 uInside;\nuniform vec4 uFootA;\nuniform vec4 uFootB;\nvarying vec3 vCraftPos;\n#include <common>')
    .replace('#include <lights_fragment_end>', AERO_CABIN_FS);
};
function aeroCabinHook(THREE, m, inside) {
  if (!m || !m.isMeshStandardMaterial) return m;
  m.userData.aeroU = Object.assign(m.userData.aeroU || {},
    { uInside: { value: new THREE.Vector2(inside != null ? +inside : 1, 0) } });
  m.userData.aeroD = aeroSharedU(THREE);
  m.userData.aeroInside = inside != null ? +inside : 1;
  m.onBeforeCompile = AERO_CABIN_HOOK;
  m.needsUpdate = true;
  return m;
}
// the aeroplane's coverage scales the darkness: an open cockpit still has a
// combing and a floor, so it keeps some, and the lab's `cabin` sets the rest
const AERO_CABIN_DEF = 0.81;      // G217: the user's own
const AERO_CABIN = { coverage: 1 };
// THE FOOTWELL (G272): how much of what the cabin's darkness leaves is lost
// again at the floor under the dash, and the box's soft edges (m). `strength`
// is the DEFAULT for an aeroplane that has a dash; `aeroSetFootwell(null)`
// is an aeroplane without one.
const AERO_FOOT = { strength: 0.78, fade: 0.05, runTop: 0.15, runFloor: 0.90 };
// { xHalf, yLip, zTop, zFloor, strength? } in CRAFT space — x lateral, y aft,
// z up, metres — the frame aeroSetCraft hands the shader; the crew layer
// publishes it off its anchors and the join carries it into the payload.
// THE HOLES (G279): [{ x, y, z, r }] in craft space, at most two (an
// aeroplane with both a vacuum and an electric AI); [] or null clears
function aeroSetHoles(THREE, list) {
  const U = aeroSharedU(THREE);
  for (let i = 0; i < 2; i++) {
    const h = list && list[i];
    if (h && h.r > 0) U.uHole.value[i].set(+h.x, +h.y, +h.z, +h.r);
    else U.uHole.value[i].set(0, 0, 0, 0);
  }
}
function aeroSetFootwell(THREE, fw) {
  const U = aeroSharedU(THREE);
  if (!fw || !(fw.zTop > fw.zFloor)) { U.uFootB.value.x = 0; return; }
  U.uFootA.value.set(+fw.xHalf || 0, +fw.yLip || 0, +fw.zTop, +fw.zFloor);
  U.uFootB.value.x = fw.strength != null ? Math.max(0, Math.min(1, +fw.strength))
                                         : AERO_FOOT.strength;
}
// WS-039 (the user's register, 27 Nov: "even a small piece of glazing (a windscreen on an otherwise open, skinless
// fuselage) darkens the entire fuselage structure, including fully exposed members. Apply interior darkening only to
// genuinely enclosed glazed structures"): THE COVERAGE, ONE RULE for the four doors that set it (the editor, the flown
// model, a parked one, the flown bake) - a skinned body with glass 1, a skinned body without 0.4 (the combing and the
// floor, G206.1), an OPEN frame (the covering off) 0: its members are outside whatever glass it carries.
// `spec` a build ({ cage, fuselage }) or a bare cage P; absent covering = skinned, as every build before
function aeroCabinCoverage(hasGlass, spec) {
  const c = spec && (spec.cage || spec);
  // (QOL 5 / WS-040, 2 Dec, the user via A0: "must NOT apply to open structures without skin ... only to enclosed skinned
  // and glazed cabins": an OPEN PIT - the pilot's (cpOpen, G3511) or a passenger bay's, open at the top - is not
  // enclosed either: 0, as the open frame)
  const pitOpen = !!(c && (+c.cpOpen || +c.paxOpen1 || +c.paxOpen2 || +c.paxOpen3 || +c.paxOpen4));
  const open = pitOpen || (c && c.skinOn != null && !+c.skinOn) || !!(spec && spec.fuselage && spec.fuselage.covering === 'open');
  return open ? 0 : hasGlass ? 1 : 0.4;
}
function aeroSetCabin(THREE, o) {
  if (o && o.coverage != null) AERO_CABIN.coverage = Math.max(0, Math.min(1, +o.coverage));
  const amt = AERO_LAB.gain.cabin != null ? AERO_LAB.gain.cabin : AERO_CABIN_DEF;
  aeroSharedU(THREE).uCabin.value.x = amt * AERO_CABIN.coverage;
}

// ---------------------------------------------------------------------------
// GLASS — its own family, its own hook, its own program
// ---------------------------------------------------------------------------
// r128's transmission is ONE line at the tail of meshphysical_frag:
//   diffuseColor.a *= mix(saturate(1. - totalTransmission
//     + linearToRelativeLuminance(directSpecular + indirectSpecular)),
//     1.0, metalness)
// i.e. alpha modulation that SPARES THE SPECULAR. That is the whole recipe:
// the specular IS the glass, so feed it. clearcoat adds a second sharp lobe
// which lands in indirectSpecular, which transmission then reads back to
// RAISE alpha — so the canopy goes near-invisible facing nothing and snaps to
// a hard glint on the roof lights. It is also the closest r128 gets to a
// two-layer model. There is no `thickness` before r132; opacity carries the
// slab, exactly as hangar.js:730 already documents for the shed's windows.
//
// The ripple goes on the CLEARCOAT normal only, leaving the base normal
// smooth: physically a wavy outer surface over a clean bulk, and it keeps the
// transmitted image from wobbling. r128's clearcoat_normal_fragment_begin is
// three lines, so replacing it is clean and needs no clearcoatNormalMap
// (which would demand vUv).
//
// NOT `sheen`: r128 only has the old crude `sheen: Color` API, useless for
// glass and a flat rim wash on fabric, and it is another program permutation.
// THE GLAZING'S OWN DIALS (G113.2, the user: "the glass material needs a lot
// more options, and the ability for a scratch roughness map... transparency,
// possibly edge detection for some corner dirt, reflection, possibly tinting
// or rainbow reflections. Be clever, see what we need and what the three.js
// materials allow.")
//
// WHAT r128 ALLOWS, and it is the reason this is a hook and not a material
// swap. MeshPhysicalMaterial here has `transmission`, `clearcoat`,
// `clearcoatRoughness` and `reflectivity` and NOTHING ELSE of the modern
// glass set: `ior` arrived in r137, `iridescence` far later, `thickness` and
// `attenuationColor` are not wired on this path. So tint, transparency and
// reflection are material fields; the scratches, the grime and the rainbow
// are drawn HERE, in the shader, out of the same analytic-mask discipline
// G68's structure grammar uses — no new bytes, and they scale with the pane
// instead of being a photograph stretched over it.
//
// THE SCRATCH SHEET IS PROCEDURAL ON PURPOSE. The user offered "which you can
// probably find online somewhere", and a downloaded map would be the only
// bitmap in a material system whose every other detail sheet is baked at
// runtime — it would also need re-encoding, a payload budget and a licence.
// A wiper arc and a field of fine scratches are cheap to describe and are
// PLACED rather than tiled: the arc sweeps from a real pivot, which is what
// makes it read as a wiper rather than as texture.
//
// THE BLEND, BY HAND (G206, the user: "I don't believe in our glass"). What
// was wrong was not a number but the blend model. Under three's ordinary
// alpha blend the whole outgoing light is scaled by alpha, so at clarity
// 0.38 SIXTY PERCENT OF EVERY REFLECTION WAS THROWN AWAY — and the reflection
// is the thing that IS glass. The pale `color` was a real Lambert diffuse at
// half alpha, lit by the room and laid over the crew: a milky plastic film,
// which is exactly what "cut paper" looks like. And alpha was constant over
// the pane, where real glass is 4 % reflective head-on and a mirror at the
// limb (Fresnel), so a flat pane at one alpha had no curvature to show.
//
// TWO DRAWS OF THE SAME PANE, each order-independent:
//   1. aeroGlassTint — a MULTIPLY pass (blend ZERO, SRC_COLOR): what is
//      behind the pane is darkened by the pane's transmission, tinted by
//      its colour, and CLOSED at the limb by Fresnel. Multiplies commute, so
//      two panes in line need no sorting.
//   2. aeroGlass — an ADD pass (blend ONE, ONE): the specular at FULL
//      strength whatever the clarity, plus a damped body colour scaled by
//      how opaque the pane is. Adds commute too; and three draws every
//      renderOrder -1 item before every renderOrder 0 item, so all the
//      multiplies land before all the adds: dst * PI(T) + SUM(spec), exact.
// r128's own `transmission` line was one alpha-restoration term trying to
// do pass 2 alone, and it was measured dead in the game (below). This is the
// same idea done where it can be seen.
const GLASS_DEF = {
  tint: 0xaec9d8,   // the pale blue-green of thick acrylic seen edge-on
  // G206: 0.5 -> 0.2. Under the old model half the light was the only way
  // to see the pane at all; a tinted acrylic canopy actually stops 10-30 %
  opacity: 0.2,
  // THE SCRATCHES AND THE WIPER ARC ARE GONE (G217, the user: "the window
  // scratches is pretty bad. Let's get rid of that, including in the
  // weathering slider, but let's add some roughness map like they have been
  // touched, and maybe rougher around the edges"). They were two families of
  // periodic stripes tilting the clear coat — corduroy, at any strength that
  // showed. WHAT REPLACES THEM IS ROUGHNESS AND NOTHING ELSE: hands, cuffs
  // and a cloth leave a broad soft smear with no relief at all, which is the
  // whole difference between a wiped pane and a scratched one — and a pane is
  // cleaned least where the frame holds it, so the edge goes rougher too.
  touch: 0.35,      // 0 straight off the mould .. 1 a thousand hands
  grime: 0.0,       // dirt gathering toward the frame
  refl: 1.0,        // x envMapIntensity, on top of the mood's own scale
  rainbow: 0.0,     // thin-film interference, an EFFECT and not physics
  // ---- THE BASE NUMBERS (G206), the lab's rather than the builder's ----
  // G217: the user's own, off the lab
  rough: 0.12,      // the bulk
  ccR: 0.13,        // the clear layer that carries the moulding ripple
  fresnel: 1.18,    // how far the limb closes to a mirror (0 = old flat pane)
  diffuse: 0.20,    // what an OPAQUE pane shows of a lit body colour
};

// THE GLAZING MATERIAL (T2.2, 2026-09-22): what the panes are made of, one
// choice for the whole aeroplane (spec.cabin.glazingMat, the cage's glazeMat
// row). Each is a set of BASE numbers over GLASS_DEF — the dials the builder
// owns (opacity, touch, grime, refl, rainbow) and the per-pane tint wells
// stay theirs on top:
//   acrylic        GLASS_DEF itself — the 3 mm sheet every light aeroplane flies
//   polycarbonate  a warm cast (it yellows), LESS CLEAR (the user: "less
//                  clear, and more scratched/weathered by default") — the
//                  bulk hazier, the clear layer rougher, more of the light
//                  stopped, the handling smear and the frame grime well up
//                  from the start (it scratches and never polishes out)
//   glass          the clearest bulk, a faint green edge, a harder limb
// The dials a builder MOVES still win (the editor applies the material under
// the dials that differ from their defaults; the flight side under
// finish.glass's deviations) — the material is the starting point.
const GLASS_MATS = {
  acrylic: {},
  polycarbonate: { tint: 0xd6c9a4, opacity: 0.34, rough: 0.32, ccR: 0.36, touch: 0.8, grime: 0.3, refl: 0.8 },
  glass: { tint: 0xa9cfc4, rough: 0.05, ccR: 0.06, fresnel: 1.26 },
  // SOFT GLAZING (WEIGHT STUDY L3): a stretched film - thin and clear, a faint haze, a soft limb, more of the frame's
  // grime and handling on it
  film: { tint: 0xeef3f4, opacity: 0.24, rough: 0.2, ccR: 0.22, touch: 0.6, grime: 0.2, refl: 0.85 },
};
const aeroGlassMat = m => GLASS_MATS[m] || GLASS_MATS.acrylic;

// G3623 (DMG-GLASS): THE CRACK MASK, the glass hook's - TEXTUALLY src/viewer/dmg_glass.js GLSL_CRACK (GATE DMGGLASS holds them
// equal; dmg_glass.js crackJS is its mirror). Here and not read from DMG_GLASS: the glass compiles at roll-out, whatever
// loads after it
const AERO_GLASS_CRACK_FS = [
  "float dgU1(int i, int seed) { uint x = (uint(i) * 0x27d4eb2du) ^ (uint(seed) * 0x165667b1u); x ^= x >> 15u; x *= 0x85ebca6bu; x ^= x >> 13u; x *= 0xc2b2ae35u; x ^= x >> 16u; return float(x) / 4294967296.0; }",
  "float dgSm(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }",
  "float dgLine(float dist, float w, float pw) { float we = max(w, pw); return (1.0 - dgSm(we * 0.5, we, dist)) * (w / we); }",
  "vec2 dgCrack(vec2 q, float sev, int seed, float px, vec2 vt) {",
  "  float r = length(q);",
  "  if (r > 0.44) return vec2(0.0);",
  "  float a = 6.2831853 * dgU1(1, seed), ca = cos(a), sa = sin(a);",
  "  vec2 p = vec2(ca * q.x - sa * q.y, sa * q.x + ca * q.y);",
  "  if (dgU1(2, seed) < 0.5) p.x = -p.x;",
  "  vec4 t = textureLod(tCrack, p / 0.9 + 0.5, max(0.0, log2(px / 0.00087890625)));",
  "  float d = max(0.0, t.r * 0.008 - 0.000263671875);",
  "  float vis = clamp((sev - t.g) * 40.0 + 1.0, 0.0, 1.0);",
  "  float tap = clamp(t.g / max(sev, 0.05), 0.0, 1.0);",
  "  float gl = 0.12 + 0.88 * pow(abs(sin(6.2831853 * t.b + 5.0 * vt.x + 3.0 * vt.y)), 10.0);",
  "  float line = dgLine(d, px * mix(1.3, 0.55, tap), px) * vis * gl * min(1.0, 0.0012 / px);",
  "  float rc = uCrackMat > 0.5 ? 0.010 + 0.016 * sev : 0.006 + 0.020 * sev;",
  "  float wh = t.a * (1.0 - dgSm(0.7 * rc, 1.6 * rc, r));",
  "  return vec2(line, wh);",
  "}",
].join('\n');
// ...its uniforms (aeroSharedU) and the fragment's mark, (line, haze) 0..1. CANOPY-CRACKS (12 Nov): the crack is READ from
// the flown aeroplane's crack sheet (tCrack: tools/crack_sheet_bake.js, bound by app.js glassMarks; uCrackMat 0 acrylic,
// 1 laminated), and the glint wants the eye in craft space (uCraftInv: the vertex side's, declared here for the fragment)
const AERO_GLASS_CRACK_PARS = `
uniform float uCrackN;
uniform vec4 uCrackP[4];
uniform vec4 uCrackQ[4];
uniform sampler2D tCrack;
uniform float uCrackMat;
uniform mat4 uCraftInv;
vec2 aeroCrack = vec2(0.0);
` + AERO_GLASS_CRACK_FS + '\n';

const AEROGLASS_HOOK = function (shader) {
  const W = aeroLite() ? null : aeroWx();   // G345, as in AEROSKIN_HOOK (PHONE-EDIT-PERF: none on the phone's tier)
  const u = this.userData.aeroU;
  for (const k in u) shader.uniforms[k] = u[k];
  const d = this.userData.aeroD;
  if (d) for (const k in d) shader.uniforms[k] = d[k];
  shader.vertexShader = aeroSkinnedCraft(shader, shader.vertexShader
    .replace('#include <common>', AERO_PARS_VS + '\n#include <common>')
    .replace('#include <begin_vertex>',
             '#include <begin_vertex>\n' + AERO_MAIN_VS));
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', AERO_PARS_FS + (W ? W.AERO_WX_PARS_FS : '')
             + AERO_GLASS_CRACK_PARS + '\n#include <common>')
    // G3623: the pane is DoubleSide for its cracks only - a back face with no mark in use is gone before anything runs
    .replace('void main() {', 'void main() {\n  if (!gl_FrontFacing && uCrackN < 0.5) discard;')
    .replace('#include <lights_physical_fragment>',
             '#include <lights_physical_fragment>\n' + (W ? W.AERO_WX_CC_FS : ''))
    .replace('#include <roughnessmap_fragment>', `
  float roughnessFactor = roughness;
  {
    vec2 g = (vSurf.xy * uFieldM) / uTileM;
    // orange peel off the sheet, plus a slow moulding ripple along the body
    float op = texture2D(tDetail, g).b - 0.85;
    roughnessFactor += op * 0.10 + 0.010 * sin(g.x * 5.0);
    // ---- WHAT A USED PANE LOOKS LIKE ---------------------------------
    // Metres on the pane, not tile units: a scratch is a real length and
    // must not resize when the tile does.
    vec2 mm = vSurf.xy * uFieldM;
    // A PANE THAT HAS BEEN TOUCHED (G217). Two reads of the same sheet at
    // two large scales — a quarter of a metre and most of one — added as a
    // ROUGHNESS and nothing else: no normal, no relief, no periodic family.
    // That is what a smeared pane is, and it is why this replaces the
    // scratches rather than joining them.
    if (uGlass.x > 0.0) {
      float sm  = texture2D(tDetail, mm * 4.0).b - 0.80;
      float sm2 = texture2D(tDetail, mm * 1.3 + vec2(0.37, 0.11)).b - 0.80;
      roughnessFactor += (sm * 2.2 + sm2 * 3.2) * uGlass.x;
    }
    // ...AND ROUGHER AROUND THE EDGES, where a pane is held, sealed and
    // cleaned least. uGlassE is its own extent in field metres (min sL,
    // min sC, max sL, max sC), measured off the drawn mesh — so "toward the
    // edge" is a real distance on a real pane and not a screen-space edge
    // detect, which would move when the camera did. The GRIME rides the same
    // distance, closer in, and is the only one of the two that is a colour.
    if (uGlassE.z > uGlassE.x) {
      vec2 lo = mm - uGlassE.xy, hi = uGlassE.zw - mm;
      float e = min(min(lo.x, lo.y), min(hi.x, hi.y));
      roughnessFactor += (1.0 - smoothstep(0.0, 0.11, max(e, 0.0)))
                       * (0.06 + 0.26 * uGlass.x);
      if (uGlass.z > 0.0) {
        aeroGDirt = (1.0 - smoothstep(0.0, 0.075, max(e, 0.0))) * uGlass.z;
        roughnessFactor += aeroGDirt * 0.35;
      }
    }
    // THE WEATHERING ON THE PANE (G345): roughness and the clear coat,
    // nothing on the albedo by table — spliced in as text, same for every pane
    ` + (W ? W.AERO_WX_GLASS_FS : '') + `
    // G3623 (DMG-GLASS): THE IMPACT MARKS (dmg_glass.js) - each mark gated to the fragments of ITS pane: within 4 cm of
    // its tangent plane and facing its normal; the crack in that plane round its point. A crack roughens the clear coat
    // (the reflection breaks up along it) and, at the output, scatters the light the pane receives (aeroCrack)
    if (uCrackN > 0.5) {
      float dgPx = max(fwidth(vCraftPos.x), max(fwidth(vCraftPos.y), fwidth(vCraftPos.z)));
      vec3 dgNf = normalize(vCraftNrm);
      vec3 dgE = normalize((uCraftInv * vec4(cameraPosition, 1.0)).xyz - vCraftPos);   // the eye, for the glint
      for (int i = 0; i < 4; i++) {
        if (float(i) >= uCrackN) break;
        vec3 dgD = vCraftPos - uCrackP[i].xyz;
        vec3 dgN = uCrackQ[i].xyz;
        if (abs(dot(dgD, dgN)) > 0.04 || dot(dgNf, dgN) < 0.5) continue;
        vec3 dgA = abs(dgN.z) < 0.9 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
        vec3 dgT1 = normalize(cross(dgN, dgA));
        vec3 dgT2 = cross(dgN, dgT1);
        aeroCrack = max(aeroCrack, dgCrack(vec2(dot(dgD, dgT1), dot(dgD, dgT2)), uCrackP[i].w, int(uCrackQ[i].w), dgPx, vec2(dot(dgE, dgT1), dot(dgE, dgT2))));
      }
      roughnessFactor += 0.6 * aeroCrack.x + 0.5 * aeroCrack.y;
    }
    roughnessFactor = clamp(roughnessFactor, 0.0, 1.0);
  }`)
    .replace('#include <clearcoat_normal_fragment_begin>', `
  vec3 clearcoatNormal = normal;
  {
    vec2 g = (vSurf.xy * uFieldM) / uTileM;
    vec3 T, B;
    aeroFrame(-vViewPosition, normal, g, faceDirection, T, B);
    vec3 cn = aeroUnpack(texture2D(tDetail, g), uDetail.x);
    clearcoatNormal = normalize(T * cn.x + B * cn.y + normal * cn.z);
    // NOTHING ELSE TILTS THE CLEAR COAT (G217). The scratches did, and that
    // was right for a scratch — a hairline shows by what it does to a
    // reflection — but a smear is not geometry, and the moulding ripple
    // above is the only relief a pane has.
  }
  // DIRT AT THE FRAME IS A PALE FILM, not only a rough patch: grime scatters,
  // so it lightens what you see through it. Same reason the wear system
  // lightens rather than darkens on the airframe.
  // RAIN ON THE GLASS (step 2 prototype): no refraction copy - a bead is a darker rim (it bends the darker world below into view) and a
  // touch of pale water, its gloss (roughness, above) catching the sky and the sun
  // (* Garage · phone UI, 8 Dec) only where the weather prelude declared them (aeroweather.js AERO_WX_PARS_FS, which
  // #defines AEROWX_NL): the phone's lite tier (aeroLite(), W null) has no prelude, and the glass program failed to
  // compile there ("'aeroRainD' : undeclared identifier") - no glass drawn on a phone. GATE PHONETAP (shaders)
#ifdef AEROWX_NL
  if (aeroRainD > 0.0) {
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.35, aeroRainR * 0.8);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.72, 0.78, 0.84), aeroRainD * 0.15);
  }
#endif
  if (aeroGDirt > 0.0)
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.60, 0.56),
                           aeroGDirt * 0.55);
  // RAINBOW REFLECTIONS, and they are an EFFECT rather than physics — said
  // plainly, because r128's MeshPhysicalMaterial has no iridescence (it
  // arrived many releases later) and pretending otherwise is the kind of
  // quiet lie this project keeps a ledger against. What this IS: a thin-film
  // hue driven by the grazing angle, which is what makes a laminated screen
  // or an anti-glare coating flare colour at the limb. It rides the ALBEDO,
  // where a transmissive material shows it, and leaves the specular alone.
  //
  // IT LIVES HERE AND NOT AT map_fragment, which is where it was written
  // first and where normal DOES NOT EXIST YET — the chunk that declares it
  // runs later, and the fragment shader would not compile. diffuseColor is
  // declared earlier and is still in scope, so this is the first point where
  // both are in hand.
  // ...AND ON THE SPECULAR (G206): with the diffuse damped to what an opaque
  // pane shows, a hue on the albedo would vanish; a coating flares in the
  // REFLECTION, which is where it always was on the real thing.
  if (uGlass.w > 0.0) {
    float ct = clamp(1.0 - abs(dot(normalize(normal),
                     normalize(vViewPosition))), 0.0, 1.0);
    float f = pow(ct, 2.2);
    vec3 hue = 0.5 + 0.5 * cos(6.28318 * (vec3(0.0, 0.33, 0.67) + ct * 2.4));
    aeroGRain = mix(vec3(1.0), hue * 1.7, f * uGlass.w * 0.55);
  }`)
    // THE OUTPUT, BY HAND (G206) — see the family header. The specular adds
    // at full strength; the body colour is scaled by how much of the pane is
    // NOT transmission, Fresnel-closed at the limb exactly as the multiply
    // pass closes it, so the two passes describe one pane. Alpha 1: the
    // blend is ONE, ONE and reads no alpha; the premultiply chunk is inert.
    // THE OUTPUT LINE LIVES IN <opaque_fragment> SINCE r15x (W0.5a): on r128 it
    // sat inline in the template and this anchored on the line itself; on
    // r186 the hook must take the include, or the pane draws the whole
    // outgoingLight additively and reads as milk (the user's eye, same frame)
    .replace('#include <opaque_fragment>', `
  float aeroNV = clamp(dot(normalize(normal), normalize(vViewPosition)),
                       0.0, 1.0);
  float aeroFr = pow(1.0 - aeroNV, 5.0) * uGlassB.x;
  float aeroT = (1.0 - diffuseColor.a) * (1.0 - aeroFr);
  vec3 aeroSpec = (reflectedLight.directSpecular
                 + reflectedLight.indirectSpecular) * aeroGRain;
  vec3 aeroDiff = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse
                + totalEmissiveRadiance;
  // G3623 (DMG-GLASS): a crack scatters what the pane receives - the diffuse light over the pane's own colour is its
  // irradiance (over pi): added near-white along the lines and over the whitened core (CANOPY-CRACKS: the crushed spot,
  // 0.55 - it was the crazed haze at 0.30). Zero without a mark
  vec3 aeroIrr = (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse) / max(diffuseColor.rgb, vec3(0.02));
  vec3 aeroCrk = aeroIrr * (0.85 * aeroCrack.x + 0.55 * aeroCrack.y) * vec3(0.93, 0.95, 0.97);
  // (the back face - the pane seen from the seat: the crack alone, nothing where there is none)
  if (!gl_FrontFacing && aeroCrack.x + aeroCrack.y <= 0.0) discard;
  gl_FragColor = vec4(gl_FrontFacing ? aeroDiff * (1.0 - aeroT) * uGlassB.y + aeroSpec + aeroCrk : aeroCrk, 1.0);`);
};

// THE MULTIPLY PASS (G206): pass 1 of the glass, see the family header. A
// ShaderMaterial on purpose — it needs no environment, no lights and no
// chunk of three's, only the view normal for the Fresnel. Pooled like the
// rest. What passes through: (1 - opacity), tinted toward the pane's colour
// as the pane thickens, and closed toward zero at the limb by the same
// Schlick term the add pass uses.
const AERO_GTINT_VS = `
varying vec3 vN; varying vec3 vV;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;
const AERO_GTINT_FS = `
uniform vec3 uTint; uniform float uA; uniform float uFres;
varying vec3 vN; varying vec3 vV;
void main() {
  float nv = clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0);
  float fr = pow(1.0 - nv, 5.0) * uFres;
  vec3 pass = mix(vec3(1.0), uTint, clamp(uA * 2.0, 0.0, 1.0));
  gl_FragColor = vec4(pass * (1.0 - uA) * (1.0 - fr), 1.0);
}`;
function aeroGlassTint(THREE, o) {
  const G = k => (o[k] != null ? +o[k] : GLASS_DEF[k]);
  // W0.5b: the multiply pass as a node material — the same three lines of
  // AERO_GTINT_FS (fresnel, the tint's pass, the alpha). The weathering's
  // grunge on the pane (AERO_WX_GTINT_FS) is not on this variant yet (§4h).
  if (typeof window !== 'undefined' && window.FLYDIY_TSL_ON && THREE.MeshBasicNodeMaterial) {
    const T = THREE.TSL;
    const col = o.tintLin != null ? new THREE.Color(o.tintLin)
              : aeroLinear(THREE, o.tint != null ? o.tint : GLASS_DEF.tint);
    const uTint = T.uniform(col), uA = T.uniform(G('opacity')), uFres = T.uniform(G('fresnel'));
    const m = new THREE.MeshBasicNodeMaterial({ userData: { progOwner: 'aircraft / glass / pane (TSL)' } });
    const nv = T.clamp(T.dot(T.normalView, T.positionViewDirection), 0.0, 1.0);
    const fr = T.pow(T.oneMinus(nv), 5.0).mul(uFres);
    const pass = T.mix(T.vec3(1.0), uTint, T.clamp(uA.mul(2.0), 0.0, 1.0));
    m.colorNode = pass.mul(T.oneMinus(uA)).mul(T.oneMinus(fr));
    m.transparent = true; m.depthWrite = false; m.side = THREE.FrontSide;
    m.blending = THREE.CustomBlending; m.blendEquation = THREE.AddEquation;
    m.blendSrc = THREE.ZeroFactor; m.blendDst = THREE.SrcColorFactor;
    m.uniforms = { uTint: uTint, uA: uA, uFres: uFres };
    if (o.exactSide) m.userData.exactSide = 1;   // (LINER-BACK: a one-sided half of a skin/liner pair)
   m.userData.aeroskin = 1; m.userData.aeroFinish = 'glassTint'; m.userData.env0 = 0;
    AERO_BUILT.push(m);
    return m;
  }
  const key = 'gtint|' + (o.tint != null ? o.tint : '') + 'L' +
              (o.tintLin != null ? o.tintLin : '') + '|' + G('opacity') +
              '|' + G('fresnel') + '|w' + (o.wear != null ? +o.wear : 1);
  const hit = AERO_POOL.get(key);
  if (hit) return hit;
  const col = o.tintLin != null ? new THREE.Color(o.tintLin)
            : aeroLinear(THREE, o.tint != null ? o.tint : GLASS_DEF.tint);
  const W = aeroWx();
  const m = new THREE.ShaderMaterial({ userData: { progOwner: 'aircraft / glass / pane (shader)' },
    uniforms: Object.assign({ uTint: { value: col }, uA: { value: G('opacity') },
                uFres: { value: G('fresnel') },
                uWearK: { value: o.wear != null ? Math.max(0, Math.min(1, +o.wear)) : 1 } },
      // G345: the shared block (the macros, the grunge) and the craft frame
      W ? W.aeroWxSharedU(THREE) : {},
      { uCraftInv: aeroSharedU(THREE).uCraftInv }),
    vertexShader: W ? W.AERO_WX_GTINT_VS : AERO_GTINT_VS,
    fragmentShader: W ? W.AERO_WX_GTINT_FS : AERO_GTINT_FS,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.ZeroFactor,
    blendDst: THREE.SrcColorFactor,
  });
  m.userData.aeroskin = 1;
  m.userData.aeroFinish = 'glassTint';
  m.userData.env0 = 0;
  AERO_POOL.set(key, m);
  AERO_BUILT.push(m);
  return m;
}
// the invisible stand-in for every non-glass group of a companion mesh —
// r128 skips a group whose material is not visible, so one shared object
// costs nothing per pane
let AERO_GNONE = null;
function aeroGlassNone(THREE) {
  if (!AERO_GNONE) {
    AERO_GNONE = new THREE.MeshBasicMaterial({ userData: { progOwner: 'aircraft / skin / hidden group (never drawn)' }, visible: false });  // pre-ok: invisible (visible: false)
    AERO_GNONE.userData.aeroskin = 1;
  }
  return AERO_GNONE;
}
// THE COMPANION (G206): the multiply pass as a second mesh sharing the
// pane's geometry, drawn one renderOrder EARLIER so every multiply lands
// before every add. `mats` is the host's material list (an array, or one);
// only the glass entries get the tint, the rest are invisible. Tagged
// `aeroCompanion` so the join's snapshot walks past it — it is the same
// faces the host already carries, not new skin.
function aeroGlassCompanion(THREE, host, mats, tintOf) {
  const list = Array.isArray(mats) ? mats : [mats];
  let any = false;
  const cm = list.map(m => {
    if (m && m.userData && m.userData.aeroFinish === 'glass') {
      any = true;
      return tintOf(m);
    }
    return aeroGlassNone(THREE);
  });
  if (!any) return null;
  const c = new THREE.Mesh(host.geometry, Array.isArray(mats) ? cm : cm[0]);
  c.renderOrder = (host.renderOrder || 0) - 1;
  c.castShadow = false; c.receiveShadow = false;
  c.userData.aeroCompanion = 1;
  c.userData.edHi = 1;             // and every other bake that skips overlays
  c.matrixAutoUpdate = host.matrixAutoUpdate;
  host.add(c);
  return c;
}

// ---------------------------------------------------------------------------
// THE FACTORY
// ---------------------------------------------------------------------------
// Materials are POOLED, not rebuilt. A spec apply already spends ~340 ms in
// buildGen + genSkin + the texture bakes; recreating thirty MeshStandard
// materials each time would add initMaterial and a full clone of
// ShaderLib.standard.uniforms per section for values that could be written
// directly. Pooling also keeps userData.env0 stable across applies, which is
// what aeroSetEnv reads — the same posture props.js takes.
const AERO_POOL = new Map();
const AERO_BUILT = [];
let AERO_ENV_F = 1;        // the last mood factor aeroSetEnv applied (G125.1)

// THE GRAMMAR'S UNIFORMS, WRITTEN BY ONE FUNCTION (G206). The factory wrote
// uG0..uG5 and tFast inline; the material lab needs to write them AGAIN on a
// built material when a grammar row moves, so the mapping lives here and both
// call it. `o` is what the factory was given, or what the material remembers
// of it on userData (grm, struct, wing, ribM). Creates the uniform objects
// on a fresh U, overwrites the values on an existing one — the uniform
// OBJECTS are shared with the compiled program by reference, so writing
// `.value` reaches the GPU without a recompile.
function aeroGrammarU(THREE, U, o) {
  aeroLabGramApply();          // the lab's deviations, once the core is here
  const GR = (o.struct && o.grm && AERO_GRAMMAR()[o.grm]) || null;
  const f = GR && GR.fastener;
  const v4 = (k, x, y, z, w) => {
    if (!U[k]) U[k] = { value: new THREE.Vector4() };
    U[k].value.set(x, y, z, w);
  };
  const v1 = (k, x) => { if (!U[k]) U[k] = { value: 0 }; U[k].value = x; };
  // the stamp's cache key carries the head's own numbers, so a lab edit to
  // the fastener row bakes a new stamp rather than finding the old one
  if (!U.tFast) U.tFast = { value: null };
  U.tFast.value = aeroFastTex(THREE,
    (o.grm || 'x') + (f ? f.kind : '-') +
    (f ? '|' + [f.pitch, f.dia, f.rise].join(',') : ''), GR);
  v4('uG0', GR ? GR.framePitch : 0, GR ? GR.stringerPitch : 0,
             GR ? (GR.panelAlong || 0) : 0, GR ? (GR.panelAround || 0) : 0);
  v4('uG1', GR ? GR.tape.w : 0, GR ? GR.tape.rise : 0,
             GR ? GR.sag.frac : 0, GR ? GR.sag.exp : 1);
  // uG2.w is the FASTENER's own gain, and it is small on purpose: a driven
  // head is already a 1.4 mm dome on a 2.4 mm radius — a genuinely steep
  // slope — so unlike the tape it does not need the display exaggeration,
  // and at the tape's gain it read as a row of ball bearings.
  v4('uG2', GR ? (GR.dish || 0) : 0, f ? f.pitch : 0, f ? f.rowW : 0,
             f ? 0.35 : 0);
  v4('uG3', GR && GR.seam ? GR.seam.width : 0,
             GR && GR.seam ? GR.seam.step : 0,
             GR ? (GR.partingAtWaist || 0) : 0,
             GR && GR.rough ? GR.rough.seam : 0);
  v1('uGOn', GR ? 1 : 0);
  // THE MEMBER SCREWS (G214): `memF` = [pitch m, head diameter m, rise m] or
  // null. Their stamp is the rivet baker's with the screw's own numbers;
  // the row half-width is a little more than the head so the mask does not
  // clip it. Only exterior skin with a grammar carries them.
  const mf = (GR && o.memF && o.memF[0] > 0) ? o.memF : null;
  if (!U.tFastM) U.tFastM = { value: null };
  U.tFastM.value = aeroFastTex(THREE,
    mf ? 'mem|' + mf.map(x => +x).join(',') : 'mem|-',
    mf ? { fastener: { kind: 'screw', pitch: mf[0], rowW: mf[1] * 0.6,
                       dia: mf[1], rise: mf[2] } } : null);
  v4('uG6', mf ? mf[0] : 0, mf ? mf[1] * 0.6 : 0, 0.5, mf ? 1 : 0);
  // THE WING'S MEMBERS ARE ITS OWN. On the fuselage the real rings take a
  // light extra line over the metric frames; on the wing they ARE the
  // structure, so the metric pitches are switched off entirely and the ribs
  // and spars carry it — see aeroStructure.
  v4('uG4', GR ? (o.wing ? 0.0011 : 0.0004) : 0,
             o.wing ? 0.030 : 0.016,
             o.wing ? 0.12 : 0,              // LE band, METRES aft of the edge
             (GR && f) ? (o.wing ? 0.30 : 0.0) : 0);
  // the surface CLASS rides uG5.w (G108) — 0 body, 1 wing, 2 tail — and is
  // never flattened to a flag; the literal form below is what GATE SKINMAT
  // reads for that promise
  if (!U.uG5) Object.assign(U, {
    uG5: { value: new THREE.Vector4(0.15, 0.50, 0.86, +o.wing || 0) } });
  else U.uG5.value.set(0.15, 0.50, 0.86, +o.wing || 0);
  if (o.wing && GR) {
    // a wing has ribs and spars, not frames and stringers
    U.uG0.value.set(0, 0, 0, 0);
    // ---- AND A COARSE SURFACE CANNOT CARRY AN INDEX (G97) -----------------
    // The index members (uG4.x) put a rib at every INTEGER STATION and a spar
    // at every integer rail, reading `fract(vSurf.z)` and `fract(vSurf.w)`.
    // That is exact on the WING, whose field is built from the real rib list
    // and interpolates over many chordwise vertices. It is NOISE on the TAIL,
    // whose mesh is far coarser.
    //
    // MEASURED on the fin: `lv` sweeps -0.81..2.05 across the chord while 91
    // of its 224 triangles span more than half a rail — and one spans 2.08,
    // a single triangle crossing two whole spars. `fract` of a value that
    // coarse crosses an integer wherever the LINEAR INTERPOLATION happens to
    // put it, so the lines wander with the triangulation and branch at its
    // edges. That is the dendritic pattern reported on the fins and slabs,
    // and no width tuning fixes it: the coordinate is not faithful there.
    //
    // A CALLER THAT KNOWS ITS OWN PITCH IN METRES SAYS SO. `ribM` puts the
    // members back on the METRIC path (`aeroNear(m.x, pitch)`), which reads
    // sL directly and is exact whatever the mesh does. The chordwise term
    // stays OFF: what prints through a fabric tail is the RIB TAPES, and one
    // spar does not telegraph as an evenly spaced pitch.
    // (WS-158: ...AND THE MEMBER PRINT STAYS ON. It was zeroed with the index, and the metric rib then carried only
    // the tape - flat metal tails; the shader puts uG4's print and rivets on the metric rib of a class 2/3 surface)
    if (o.ribM > 0) U.uG0.value.x = o.ribM;
  }
  return U;
}

// THE FINISH'S OWN NUMBERS ON A MATERIAL (G206), factory and lab alike: the
// row's tile / normal / albedo / field, each times the section's dial, and
// the scalars three reads off the material itself. `o` carries the dials
// (tileK, nrmK, roughK, ccK, fieldK); absent is 1.
function aeroFinishU(THREE, m, U, row, o) {
  const K = k => (o[k] != null ? o[k] : 1);
  if (!U.uTileM) U.uTileM = { value: new THREE.Vector2() };
  U.uTileM.value.set(row.tile * K('tileK'), row.tile * K('tileK'));
  if (!U.uDetail) U.uDetail = { value: new THREE.Vector2(0, 1) };
  U.uDetail.value.x = row.nrm * K('nrmK');
  if (!U.uAlb) U.uAlb = { value: 0 };
  U.uAlb.value = row.alb;
  if (!U.uField) U.uField = { value: new THREE.Vector4() };
  // A SHORT PART WANTS A SHORT FIELD (G217, the user: "there should be a
  // special field slider for the cowl"). The amplitude was dialled per
  // section since G206 and the WAVELENGTH was not, so a cowl — 700 mm of
  // tightly curved sheet — carried the fuselage's 0.8 m undulation and read
  // as flat. `fieldL x` multiplies the row's own wavelength; every section
  // has it, and the cowl is the one that needed it.
  U.uField.value.set((row.fld || 0) * K('fieldK'),
                     (row.fldL || 0.5) * K('fieldLK'),
                     row.fldR || 0, 0);
  if (m) {
    m.roughness = Math.max(0, Math.min(1, row.rough * K('roughK')));
    // G215: a metallic paint is flake under a clear coat — the metalness
    // rises toward the flake's with the dial, on any painted row
    const mk = Math.max(0, Math.min(1, +(o.metalK || 0)));
    m.metalness = row.metal + (0.85 - row.metal) * mk;
    if (U.uFlake) U.uFlake.value = mk;
    if (m.isMeshPhysicalMaterial) {
      m.clearcoat = Math.max(0, Math.min(1, (row.cc || 0) * K('ccK')));
      m.clearcoatRoughness = row.ccR != null ? row.ccR : 0.2;
    }
  }
  return U;
}

// TWO WAYS IN, AND THEY ARE NOT INTERCHANGEABLE. `tint` is an sRGB hex — a
// colour a human picked — and gets converted. `tintLin` is a hex ALREADY IN
// LINEAR SPACE, which is what comes back out of a snapshot (r128 stores
// material.color linearly and getHex hands it back the same way). Converting
// that a second time is the exact trap this file's header describes, and it
// would darken the flown aeroplane against the one in the editor by the
// square of the transfer — visible, and easy to misread as a lighting bug.
// THE FINISH MERGE (EXPERIMENTAL, ?finmerge=1 only; the user's picks on the shader ledger, 29 Nov: "walnutFig drop, maple drop,
// walnut drop, leatherDark merge, pleatLeather merge, alclad merge, agedAlu merge, panelMetal merge, rubberGrip merge, castAlu
// merge, liner merge, headliner merge, exhaust merge, plasticWorn merge ... This is experimental though, and we should assess the
// change visually on existing planes"). A dropped or merged finish draws as its nearest kept one (PERF-LEAD's targets, open to the
// user's word): the section keeps its own colour, dials and everything else; only the finish's row (its sheet, roughness, metal,
// clear coat) and its scuff class follow the target. Off, nothing here runs.
// (ON BY DEFAULT since 29 Nov ~15:00, the user on the v3 stills of six aeroplanes: "I'm fine with the new looks"; ?finmerge=0 the old way)
const AERO_FINISH_MERGE = (() => { try { return !(typeof location !== 'undefined' && /[?&]finmerge=0(?:&|$)/.test(location.search)); } catch (e) { return true; } })()
  // v2, the user's rules (29 Nov ~14:00): "keep each big skin material, and some inside material; dashboard; liner; seats, merge
  // all that can be merged. On the interior materials, only keep the hammered metal, a carbon finish ... a painted trim on top ...
  // get rid of the exotic metals, we keep a clean and a dirty plastic ... a good rubber too ... 2 transparent materials".
  // KEPT (16): the skins fabric, ply, alclad, composite (carbon), gelcoat, bareAlu, steelTube, spruce; inside sillAlu (hammered),
  // trim (painted), liner (one cloth: liner, headliner, vinyl, webbing), leather (the seats); plastic (clean), plasticWorn (dirty),
  // rubber; acrylicEdge (the transparent plastic; the glass is its own material). Interior woods go to painted trim.
  // v3 (the user, 29 Nov ~14:20): "keep the dash black material and the metal panel. Drop the hammered metal instead, and you may
  // only use the black vynil/leather material instead of the brown one for now" - leatherDark and panelMetal kept, sillAlu goes to
  // panelMetal, every leather and the vinyl go to the black leather AND take its colour (AERO_FINISH_ADOPT)
  ? { walnutFig: 'trim', maple: 'trim', walnut: 'trim',
      leather: 'leatherDark', pleatLeather: 'leatherDark', hide: 'leatherDark', trimVinyl: 'leatherDark',
      headliner: 'liner', webbing: 'liner', sillAlu: 'panelMetal',
      agedAlu: 'bareAlu', castAlu: 'bareAlu', fireFoil: 'bareAlu', chrome: 'bareAlu', bronze: 'bareAlu', copper: 'bareAlu',
      exhaust: 'steelTube',
      plasticScr: 'plasticWorn', plasticGrn: 'plastic',
      rubberGrip: 'rubber' }
  : null;
// ONE CLEAR-COAT CLASS ON BY DEFAULT (perf-lead-20, the user 30 Nov: "Yes, make the ready" on the 30 Nov bench; ?ccall=0 the old way)
const AERO_CC_ALL = (() => { try { return typeof location !== 'undefined' && !/[?&]ccall=0(?:&|$)/.test(location.search); } catch (e) { return false; } })();
const AERO_FINISH_ADOPT = new Set(['leather', 'pleatLeather', 'hide', 'trimVinyl']);
function aeroMaterial(THREE, o) {
  // (a section with no colour of its own keeps its OLD finish's colour - the 29 Nov stills: the C172's dark leather coaming came
  //  out brown as the merged leather; only the surface follows the target)
  if (AERO_FINISH_MERGE && AERO_FINISH_MERGE[o.finish]) {
    const src = AERO_FINISH[o.finish];
    const adopt = AERO_FINISH_ADOPT.has(o.finish);   // (the black leather's own colour, the user's word: no brown left)
    o = Object.assign({}, o, { finish: AERO_FINISH_MERGE[o.finish] }, (!adopt && o.tint == null && o.tintLin == null && src) ? { tint: src.base } : {});
  }
  // fieldM IS PART OF THE KEY, and leaving it out was a real bug: the cage
  // and the tail build in cage units and hand over CAGE_UNIT x planeScale,
  // while the wing and the flown payload are already metric and hand over 1.
  // Pooled on a key that ignored it, whichever asked first won and the other
  // got its neighbour's scale — the tail came out with the wing's, silently.
  const key = [o.finish, o.tint, 'L' + o.tintLin, o.surf ? 1 : 0, o.exactSide ? 'x' + o.side : (o.side || 0),
               o.opacity != null ? o.opacity : 1,
               o.struct ? (o.grm || '') : '', 'w' + (+o.wing || 0),
               o.boxDet ? 'B' + (+o.boxPlane || 0) : '',
               'M' + (o.fieldM != null ? o.fieldM : 1),
               'W' + (o.wearK != null ? o.wearK : ''),
               // the per-part CONDITION multiplier (G114) — G70's "no
               // per-part condition" answered: the one dial still sets the
               // aeroplane, this says how much of it THIS part shows
               'wm' + (o.wearM != null ? o.wearM : 1),
               // THE PER-SECTION DIALS (the user: "I'd want to be able to
               // control scaling, roughness and normal/bump size for every
               // material"). They multiply the finish's own numbers rather
               // than replacing them, so a dial at 1 is the material as
               // designed and the finish table stays the authority on what
               // alclad or doped fabric IS. They are IN THE KEY for the
               // reason fieldM had to be: two sections sharing a finish and
               // differing only by a dial would otherwise share a material,
               // and whichever asked first would win.
               'T' + (o.tileK != null ? o.tileK : 1),
               'R' + (o.roughK != null ? o.roughK : 1),
               'N' + (o.nrmK != null ? o.nrmK : 1),
               'B' + (o.ribM != null ? o.ribM : ''),
               'D' + (o.detRot ? 1 : 0),
               // G206: the sheen and the field dials, for the same reason
               'C' + (o.ccK != null ? o.ccK : 1),
               'F' + (o.fieldK != null ? o.fieldK : 1),
               'H' + (o.hole ? 1 : 0),                 // G279: the facia takes the holes
               'L' + (o.fieldLK != null ? o.fieldLK : 1),
               'I' + (+o.inside || 0),
               'K' + (o.decals != null ? +o.decals : 1),
               'S' + (o.memF ? o.memF.join(',') : ''),
               'Q' + (o.metalK != null ? o.metalK : 0),
               'P' + (o.spin || 0)].join('|');            // G345.1: a blade, the spinner
  const hit = AERO_POOL.get(key);
  if (hit) return hit;
  const row = AERO_FINISH[o.finish] || AERO_FINISH.fabric;
  const op = o.opacity != null ? o.opacity : 1;
  const U = {
    tDetail:  { value: aeroDetailTex(THREE, o.finish) },
    uFieldM:  { value: o.fieldM != null ? o.fieldM : 1 },
    // SKIN-PROGRAMS (24 Dec): the branch, a uniform (was the AEROSKIN_SURF define: two programs for one hook). A copy
    // that keeps userData.aeroU (aeroDupe, the twins, dmglook) keeps it by reference - a define was lost by every copy
    uSurf:    { value: o.surf ? 1 : 0 },
    // uTileM, uDetail, uAlb, uField: aeroFinishU below, shared with the lab
    // per material, because how fast a thing ages is a property of what it
    // is made of — the dial itself is aeroplane-wide and shared by reference
    uWearK:   { value: (o.wearK != null ? o.wearK
                     : (AERO_WEAR_K[o.finish] != null
                        ? AERO_WEAR_K[o.finish] : 1))
                     // ...times the part's own condition (G114): a rate is
                     // what the material IS, the multiplier is how this
                     // part has been treated
                     * (o.wearM != null ? o.wearM : 1) },
  };
  // THE GRAMMAR (G68). Only EXTERIOR SKIN carries structure: the rim beads,
  // the interior liners and frames, the trim and the glass are surfaces that
  // nothing is riveted through, and giving them frames would be exactly the
  // decorative placement this is built to avoid. `grm` names the
  // construction; `struct` says this section is skin. Written by
  // aeroGrammarU (G206) so the lab can write it again on a live material.
  Object.assign(U, {
    uBoxDet:   { value: o.boxDet ? 1 : 0 },
    uBoxPlane: { value: +o.boxPlane || 0 },
    uDetRot:   { value: o.detRot ? 1 : 0 },
    // G206.1: inside on both faces, or — exterior skin — on the back face
    uInside:   { value: new THREE.Vector2(+o.inside || 0,
                                          (!o.inside && o.struct) ? 1 : 0) },
    // G207: absent means yes, which is what every caller before G207 meant
    uDecOk:    { value: o.decals != null ? +o.decals : 1 },
    // G279: only the instrument facia is cut round the attitude ball
    uHoleOk:   { value: o.hole ? 1 : 0 },
    // G215: the metal flake in the paint, 0 for every paint before it
    uFlake:    { value: Math.max(0, Math.min(1, +o.metalK || 0)) },
  });
  aeroGrammarU(THREE, U, o);
  // the substrate under this finish's paint (G345): what a chip exposes
  if (aeroWx()) aeroWx().aeroWxFinishU(THREE, U, o.finish, o);   // + which turning part (G345.1)
  aeroFinishU(THREE, null, U, row, o);
  // ALPHA-TESTED CUT-OUTS ARE DELIBERATELY ABSENT. r128's getDepthMaterial
  // copies neither `map` nor `alphaTest` onto the depth variants, so an
  // alpha-tested cut-out casts a SOLID shadow anyway — and a registration
  // decal is paint on an opaque panel that must cut nothing. Keeping
  // alphaTest at 0 also keeps ALPHATEST out of the program cache key and
  // early-Z alive, which is worth having under logarithmicDepthBuffer.
  // THE CLEAR LAYER (G206): a finish with a clearcoat builds Physical, one
  // without stays Standard. Physical IS isMeshStandardMaterial in r128, so
  // scene.environment, envMapIntensity and the depth path all hold; what it
  // adds is the second lobe, and the PHYSICAL define that switches it on —
  // r128's meshphysical_frag turns CLEARCOAT on under `#ifdef PHYSICAL`, and
  // the constructor's own defines are replaced below, so it is put back by
  // hand. One more program per SURF value (the material type is in three's
  // program key), which is four, not thirty.
  const ccK = o.ccK != null ? o.ccK : 1;
  // THE ONE CLEAR-COAT CLASS (29 Nov, the shader lever 1, ?ccall=1 for now): a row with no clear coat made a MeshStandardMaterial and
  // the rows with one a MeshPhysicalMaterial with clearcoat - two programs for every part, flag and light layout (the key state:
  // bare / hammered / cast alloy, tube and leather apart from fabric, ply, spruce, trim and acrylic). With the switch every skin is
  // Physical with at least a 1e-4 coat: one class, the coat invisible where the row has none
  const Phys = AERO_CC_ALL || (row.cc || 0) * ccK > 0;
  const m = new (Phys ? THREE.MeshPhysicalMaterial
                      : THREE.MeshStandardMaterial)({
    // the section's pick, or the finish's own colour. sRGB in, linear out
    // (see THE COLOUR TRAP) — and this is also what the join snapshots.
    color: o.tintLin != null ? new THREE.Color(o.tintLin)
         : aeroLinear(THREE, o.tint != null ? o.tint : row.base),
    roughness: Math.max(0, Math.min(1,
      row.rough * (o.roughK != null ? o.roughK : 1))),
    // G249: THE FLAKE'S METALNESS WAS NEVER BUILT IN (the user: "the
    // metallic option does not seem to work on the paint material, only on
    // the decals"). aeroFinishU raises the metalness with the dial, but the
    // call above hands it no material, and this constructor pinned the row's
    // own number — so a painted section got the flake's roughness breakup
    // and none of the metal. A decal worked because the shader lifts
    // metalnessFactor from aeroDecM directly. Same formula as aeroFinishU.
    metalness: row.metal + (0.85 - row.metal) *
      Math.max(0, Math.min(1, +(o.metalK || 0))),
    envMapIntensity: 1.0,
    // o.exactSide (LINER-BACK, 9 Nov): THREE.FrontSide is ZERO, so `o.side || DoubleSide` turned a FrontSide request
    // into DoubleSide (_cage_cowl.js says so too). The lined skin must be FrontSide, its liner BackSide on the same
    // faces, or the two fight at one depth; every other caller keeps the old fallthrough (their draws unchanged).
    side: o.exactSide ? o.side : (o.side || THREE.DoubleSide),
    transparent: op < 1,
    opacity: op,
    depthWrite: op >= 1,
  });
  m.defines = {};      // (SKIN-PROGRAMS: no STANDARD for a plain Standard skin, as before; the branch is uSurf)
  if (Phys) {
    m.defines.STANDARD = ''; m.defines.PHYSICAL = '';
    m.clearcoat = Math.max(AERO_CC_ALL ? 1e-4 : 0, Math.min(1, (row.cc || 0) * ccK));
    m.clearcoatRoughness = row.ccR != null ? row.ccR : 0.2;
    m.transmission = 0;
  }
  // PERF-TRACE (program_id.js): whose programs these are - the aeroplane's skin, by what it is and its finish
  m.userData.progOwner = 'aircraft / skin / ' + (o.struct ? 'structure' : o.inside ? 'cabin liner' : 'surface') + ' (' + (o.finish || 'plain') + ')';
  m.userData.aeroU = U;
  m.userData.aeroD = aeroDecUniforms(THREE);
  m.userData.aeroskin = 1;             // the G38 understudy must skip this
  // what the join needs to rebuild this material on the other side: which
  // finish, and which shader branch. Carried on the MATERIAL because that is
  // what the snapshot walks.
  m.userData.aeroFinish = o.finish;
  m.userData.aeroSurf = o.surf ? 1 : 0;
  // G108: the SURFACE CLASS (0 body, 1 wing, 2 tail). The snapshot walks
  // materials, so anything the flown aeroplane needs to be painted the same
  // way has to be readable from one — and without this every flown surface
  // came back class 0, which is why a marking aimed at the wing landed on
  // the fuselage and one aimed at the fuselage landed on the lot.
  m.userData.aeroWing = +o.wing || 0;
  m.userData.aeroGrm = o.struct ? (o.grm || '') : '';
  // ...and the section's own DIALLED deviations (G113). The join walks
  // materials, so anything the flown aeroplane must keep has to be readable
  // off one — without these, a dialled section reverted to its finish's own
  // numbers in the air (true for the cage too, since G105). Stamped only
  // when they deviate, so an untouched material carries nothing.
  if (o.tileK != null && o.tileK !== 1) m.userData.aeroTileK = o.tileK;
  if (o.roughK != null && o.roughK !== 1) m.userData.aeroRoughK = o.roughK;
  if (o.nrmK != null && o.nrmK !== 1) m.userData.aeroNrmK = o.nrmK;
  if (o.ribM > 0) m.userData.aeroRibM = o.ribM;
  if (o.detRot) m.userData.aeroDetRot = 1;
  // G216: the BOX-MAPPED microsurface (G113.3) is a material fact too — the
  // tail asks for it, and without a stamp it could not cross the join: the
  // flown slabs fell back to the surface field and lost the mapping the
  // editor drew them with.
  if (o.boxDet) { m.userData.aeroBoxDet = 1;
                  m.userData.aeroBoxPlane = +o.boxPlane || 0; }
  if (o.ccK != null && o.ccK !== 1) m.userData.aeroCcK = o.ccK;
  if (o.fieldK != null && o.fieldK !== 1) m.userData.aeroFieldK = o.fieldK;
  if (o.fieldLK != null && o.fieldLK !== 1) m.userData.aeroFieldLK = o.fieldLK;
  // what the lab needs to re-derive the grammar uniforms on this material
  m.userData.aeroStruct = o.struct ? 1 : 0;
  if (o.inside) m.userData.aeroInside = 1;
  if (o.decals != null && !+o.decals) m.userData.aeroNoDec = 1;
  if (+o.decals === 0.5) m.userData.aeroNoLet = 1;
  if (o.memF) m.userData.aeroMemF = o.memF.slice();
  // THE FIELD'S OWN SCALE, REMEMBERED (G216). `aStruct` is in whatever unit
  // the layer that built it works in — the cage's is CAGE_UNIT x planeScale,
  // the wing's is metres, the tail's is its own — and `uFieldM` is what turns
  // it into metres. The join has to carry it or the flown aeroplane measures
  // its own skin in the wrong unit: on a 0.745-scale build the registration
  // sat a third of a metre forward of where it was placed, and every metric
  // pitch in the grammar was 34 % coarse. Stamped always, so the join reads
  // one number rather than inferring it from the layer.
  m.userData.aeroFieldM = o.fieldM != null ? +o.fieldM : 1;
  if (o.metalK != null && +o.metalK > 0) m.userData.aeroMetalK = +o.metalK;
  if (o.wearK != null) m.userData.aeroWearK = o.wearK;
  if (o.wearM != null && o.wearM !== 1) m.userData.aeroWearM = o.wearM;
  m.userData.env0 = m.envMapIntensity;
  // ...scaled to the mood the room is ALREADY in — see aeroSetEnv (G125.1)
  m.envMapIntensity = m.userData.env0 * AERO_ENV_F;
  m.onBeforeCompile = AEROSKIN_HOOK;
  AERO_POOL.set(key, m);
  AERO_BUILT.push(m);
  return m;
}

function aeroGlass(THREE, o) {
  // GLASS TAKES WEAR AT LAST (G113.4). G70 declared the gap in as many words
  // — "glass takes no wear" — and it has been open since. The condition dial
  // ADDS to the builder's own numbers rather than replacing them, which is
  // the only way to have both without one look answering to two masters: the
  // dials are the floor an aeroplane leaves the factory with, and the years
  // are added on top. A pane with `wearM` 0 ages at nothing, exactly as a
  // section of the airframe does.
  // G345: `wear` is the pane's own MULTIPLIER on the four macros (the
  // section's `wear x`), a uniform the weathering block reads live — the
  // G113.4 bake into touch/grime is gone, so a slider no longer rebuilds
  // the pane and the flown glass weathers with the airframe.
  const wr = Math.max(0, Math.min(1, o.wear != null ? +o.wear : 1));
  const G = k => (o[k] != null ? +o[k] : GLASS_DEF[k]);
  const ext = o.ext || [0, 0, 0, 0];
  // EVERY DIAL JOINS THE KEY, or two panes with different settings silently
  // share one material — the pool is keyed on LOOK, and these are the look.
  // (Before this the key was tint and opacity alone, which was true when
  // those were the only two things a pane could differ by.)
  const key = 'glass|' + (o.tint != null ? o.tint : '') + 'L' +
              (o.tintLin != null ? o.tintLin : '') + '|' + G('opacity') +
              '|' + G('touch') + ',' + G('grime') +
              ',' + G('refl') + ',' + G('rainbow') +
              '|' + G('rough') + ',' + G('ccR') + ',' + G('fresnel') +
              ',' + G('diffuse') +
              '|' + wr.toFixed(3) + 'S' + (o.screen ? 1 : 0) +
              '|' + ext.map(v => (+v).toFixed(3)).join(',') +
              '|' + (o.fieldM != null ? o.fieldM : 1);
  const hit = AERO_POOL.get(key);
  if (hit) return hit;
  const U = {
    tDetail: { value: aeroDetailTex(THREE, 'alclad') },
    uTileM:  { value: new THREE.Vector2(0.5, 0.5) },
    uFieldM: { value: o.fieldM != null ? o.fieldM : 1 },
    uDetail: { value: new THREE.Vector2(0.14, 1) },
    uAlb:    { value: 0 },
    // G217: x the handling smear, y spare, z the edge grime, w the rainbow
    // G345: y = 1 on the WINDSCREEN (the pane the pilot looks through)
    uGlass:  { value: new THREE.Vector4(G('touch'), o.screen ? 1 : 0,
                                        G('grime'), G('rainbow')) },
    uWearK:  { value: wr },
    uGlassE: { value: new THREE.Vector4(ext[0], ext[1], ext[2], ext[3]) },
    uGlassB: { value: new THREE.Vector4(G('fresnel'), G('diffuse'), 0, 0) },
  };
  const m = new THREE.MeshPhysicalMaterial({ userData: { progOwner: 'aircraft / glass / pane (physical)' },
    color: o.tintLin != null ? new THREE.Color(o.tintLin)
         : aeroLinear(THREE, o.tint != null ? o.tint : 0xaec9d8),
    // G206: the bulk is nearly a mirror and the clear layer carries the
    // ripple — two lobes with two jobs, not two copies of one highlight
    roughness: G('rough'),
    metalness: 0.0,
    // NO TRANSMISSION (2026-08-31, MEASURED — the family header's whole
    // "feed the specular" theory did not survive the game renderer). Pixel
    // bisection on the flown page: transmission 0.92 -> the pane contributes
    // ZERO pixels to the frame, with scene.environment set AND with an
    // explicit envMap forced onto the material; transmission 0, same
    // material -> the pane draws at full contribution. Whatever r128's
    // alpha-restoration line does on the bench, in the game it erases the
    // pane outright. So the slab is carried by OPACITY alone — which is the
    // recipe the shed's own windows have documented all along (hangar.js:
    // "opacity carries the slab") and the reason the clarity dial now maps
    // 1:1 onto what you see. The glint stays clearcoat + envMapIntensity.
    transmission: 0,
    transparent: true,
    opacity: o.opacity != null ? o.opacity : GLASS_DEF.opacity,
    reflectivity: 0.5,
    clearcoat: 1.0,
    clearcoatRoughness: G('ccR'),
    // THE ADD PASS (G206): the output block writes diffuse * (1 - T) +
    // specular and alpha 1; nothing here reads alpha. `opacity` still carries
    // the slab — the shader reads it as diffuseColor.a — it just no longer
    // scales the reflection. THE BLEND FOLLOWS THE COMPOSITING (G448.2/.3):
    //   linear (the default since G448.3): ONE, ONE. The target is radiance,
    //   the reflection SUMS with the cabin behind it and the blit's one tone
    //   map curves the sum - the honest glass.
    //   display (the GRAPHICS row's fallback, today's frame before G448.3):
    //   ONE, ONE-MINUS-SRC-COLOUR (screen). In a display-space target the
    //   reflection is tone-mapped on its own and then added to the already
    //   tone-mapped picture; toneMap(a) + toneMap(b) overshoots toneMap(a + b)
    //   wherever both are mid-high, and the sun's lobe over a lit cabin
    //   clipped to a hard white band (the user: "lights up like crazy ...
    //   burnt"). Screen - out = src + dst * (1 - src) - cannot clip.
    // aeroSetGlassBlend flips every pane when the row changes.
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: aeroGlassLinear() ? THREE.OneFactor : THREE.OneMinusSrcColorFactor,
    // THE MOOD STILL SCALES IT. aeroSetEnv multiplies every material by the
    // room's own factor off `userData.env0`, so the builder's dial has to be
    // folded into the BASE rather than written on top of it, or the two fight
    // and the last one to run wins.
    envMapIntensity: 1.4 * G('refl'),
    // FRONT SIDE FOR THE GLASS ITSELF: with DoubleSide transparency the far
    // side of a curved pane rendered through the near one and its limb read
    // as a phantom circle on the bubble (_cage_ui.js:231, the user's own
    // report). G3623 (DMG-GLASS, A0's 28 Oct page run: "FLYDIY_GLASS_TEST
    // returns a mark, NOTHING shows in the cockpit view"): the flown panes are
    // single sheets wound outward, so from the seat every one of their
    // triangles faces away and the pane - and a crack on it - was never drawn.
    // So the pane is DoubleSide, and its back faces draw the CRACK ALONE: the
    // hook discards a back face first thing while no mark is in use (an
    // intact pane draws exactly as before, its back faces cost a rasterised
    // discard), and with a mark writes only the crack's scatter - never the
    // reflection, so the phantom limb cannot come back. The side is set here,
    // at roll-out: a crash links no program. ONE pass (three draws a
    // transparent DoubleSide material back side then front side, two programs
    // and two draws; the pane adds light - the order is nothing to it)
    side: THREE.DoubleSide,
    forceSinglePass: true,
    depthWrite: false,
  });
  m.userData.aeroU = U;
  // G345: the pane reads the aeroplane-wide block (the macros, the sources,
  // the grunge) like every other material
  m.userData.aeroD = aeroSharedU(THREE);
  if (aeroWx()) aeroWx().aeroWxFinishU(THREE, U, 'glass');
  m.userData.aeroskin = 1;
  m.userData.aeroFinish = 'glass';
  // G216: WHAT THIS PANE IS, for the join — the six builder dials, the
  // pane's own extent and the field scale it was measured in. None of this
  // crossed before: the flown glazing was built from a colour and an opacity
  // (app.js's own call), so a scratched, dirty, tinted canopy flew clean.
  m.userData.aeroGlassD = { opacity: G('opacity'), grime: G('grime'),
                            refl: G('refl'), rainbow: G('rainbow'),
                            touch: G('touch'), wear: wr };
  m.userData.aeroGlassE = ext.slice();
  m.userData.aeroFieldM = o.fieldM != null ? +o.fieldM : 1;
  m.userData.env0 = m.envMapIntensity;
  // ...scaled to the mood the room is ALREADY in, like every material —
  // see aeroSetEnv (G125.1). A same-day exemption for glass existed for a
  // few hours while the pane's alpha still hung off the specular; with
  // transmission gone (measured out, above) the alpha is the opacity and
  // the exemption was unjustified complexity, so it went.
  m.envMapIntensity = m.userData.env0 * AERO_ENV_F * AERO_GLASS_K;   // (x the room's glass factor: aeroSetGlassRoom)
  if (AERO_GLASS_ENV) m.envMap = AERO_GLASS_ENV;                     // (the room's glass reflections, the studio's)
  m.onBeforeCompile = AEROGLASS_HOOK;
  m.fog = false;      // S4: the pane is an additive pass in the near field - no aerial perspective on it
  AERO_POOL.set(key, m);
  AERO_BUILT.push(m);
  return m;
}

// ---------------------------------------------------------------------------
// THE MATERIAL LAB (G206) — the tables, live
// ---------------------------------------------------------------------------
// The user: "it would be good to have an editor to these parameters (right
// now I can't access this layer)". Until G206 the builder had four per-
// section multipliers and six glazing dials; every number that decides what
// alclad or doped fabric IS — the finish rows, the grammar rows, the display
// gain, the glass base — was a constant in a table. This is the designer's
// bench over those tables.
//
// THE POSTURE: the lab edits the LIVE tables in place (AERO_FINISH,
// GEN_BUILD_GRAMMAR, GLASS_DEF, the gains) and remembers DEVIATIONS from the
// tables as written, in the person's own localStorage — never in the spec.
// A tuned set is EXPORTED as JSON and pasted back into the table, which is
// how "make it the new 1" has always landed here. The builder's per-section
// dials multiply whatever the lab says the finish is.
//
// LIVE means live: nearly every number is a uniform or a material scalar and
// is rewritten on every built material of that finish or construction (the
// pool keeps them; aeroFinishU / aeroGrammarU are the writers the factory
// itself uses). Two things need more than a write: `hs` / `bs` REBAKE the
// detail sheet, and a clear coat added to a row that had none changes the
// material CLASS, so the affected pooled materials are dropped and the next
// build makes Physical ones.
const AERO_LAB_KEY = 'flydiy.aeroLab';
// THE FIELD'S GAIN WAS INVISIBLE AT 3 (G206.3, the user: "I can't see the
// changes from ... field x"). Measured on the numbers: ply's 0.4 mm over
// 0.5 m through the multifractal's gradient is a slope of ~0.0016, and x3
// is a quarter of a degree — nothing. x12 puts ply at ~1 deg and alclad at
// ~3, which is a set panel under a reflection and not a wave. The honest
// amplitudes stay honest; the gain says how much the eye is helped, as the
// tape's does. `w*` are the wing and tail's own set.
// G217: the user's own, off the lab — the body reads quieter than the
// flying surfaces (a fuselage is stressed skin, a wing is fabric over ribs)
const AERO_GAIN_DEF = { x: 3.0, y: 1.15, z: 8.5, wx: 4.3, wy: 2.2, wz: 15.0 };
// field -> [min, max, step, label]
const AERO_LAB_FIELDS = {
  tile:  [0.005, 3.0, 0.005, 'tile (m)'],
  rough: [0.02, 1.0, 0.01, 'roughness'],
  metal: [0, 1, 0.01, 'metalness'],
  nrm:   [0, 3.0, 0.01, 'sheet normal'],
  alb:   [0, 1.5, 0.01, 'sheet albedo'],
  hs:    [0, 1.5, 0.01, 'sheet height (rebakes)'],
  bs:    [0, 2.0, 0.01, 'sheet roughness (rebakes)'],
  weave: [2, 60, 1, 'weave threads a tile (rebakes)'],
  cc:    [0, 1, 0.01, 'clear coat'],
  ccR:   [0, 1, 0.01, 'clear coat roughness'],
  fld:   [0, 0.003, 0.00005, 'field amplitude (m)'],
  fldL:  [0.1, 2.0, 0.01, 'field wavelength (m)'],
  fldR:  [0, 1, 0.01, 'field -> roughness'],
};
// dotted paths into a GEN_BUILD_GRAMMAR row
const AERO_LAB_GRAM = {
  framePitch:      [0, 1.0, 0.005, 'frame pitch (m)'],
  stringerPitch:   [0, 0.5, 0.005, 'stringer pitch (m)'],
  panelAlong:      [0, 3.0, 0.01, 'panel along (m)'],
  panelAround:     [0, 2.0, 0.01, 'panel around (m)'],
  'tape.w':        [0, 0.10, 0.001, 'tape width (m)'],
  'tape.rise':     [0, 0.002, 0.00001, 'tape rise (m)'],
  'sag.frac':      [0, 0.02, 0.0001, 'sag (frac of bay)'],
  'sag.exp':       [1, 3, 0.01, 'sag exponent'],
  dish:            [-0.003, 0.003, 0.00005, 'dish (m, - in)'],
  'seam.width':    [0, 0.05, 0.0005, 'lap width (m)'],
  'seam.step':     [0, 0.002, 0.00001, 'lap step (m)'],
  'fastener.pitch': [0.01, 0.10, 0.001, 'fastener pitch (m)'],
  'fastener.rowW': [0, 0.05, 0.0005, 'fastener row width (m)'],
  'fastener.dia':  [0.0005, 0.010, 0.0001, 'fastener head (m)'],
  'fastener.rise': [0, 0.003, 0.00005, 'fastener rise (m)'],
  partingAtWaist:  [0, 0.02, 0.0005, 'parting line (m)'],
  'rough.seam':    [0, 0.2, 0.005, 'seam roughness'],
};
const AERO_LAB_GAIN = {
  x:  [0, 8, 0.1, 'body: members & tapes x'],
  y:  [0, 4, 0.05, 'body: sag & dish x (fabric sags, alloy dishes; ply neither)'],
  z:  [0, 30, 0.5, 'body: field x'],
  wx: [0, 8, 0.1, 'wing & tail: members & tapes x'],
  wy: [0, 4, 0.05, 'wing & tail: sag x'],
  wz: [0, 30, 0.5, 'wing & tail: field x'],
  cabin: [0, 0.95, 0.01, 'cabin darkness'] };
// which shared vector a gain key writes, and which component
function aeroGainSlot(THREE, key) {
  const U = aeroSharedU(THREE);
  return key[0] === 'w' ? [U.uGainW.value, key[1]] : [U.uGain.value, key];
}
const AERO_LAB_GLASS = { rough:   [0.0, 0.5, 0.005, 'bulk roughness'],
                         ccR:     [0.0, 0.5, 0.005, 'coat roughness'],
                         fresnel: [0, 1.5, 0.01, 'limb closes (fresnel)'],
                         diffuse: [0, 1.5, 0.01, 'opaque body colour'] };
const GLASS_LAB_DEF = JSON.parse(JSON.stringify(GLASS_DEF));
// DEVIATIONS ONLY — the state that is saved and exported
const AERO_LAB = { gain: {}, finish: {}, grammar: {}, glass: {} };
let AERO_GRAM_DEF = null;
const pathGet = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
const pathSet = (o, p, v) => {
  const ks = p.split('.');
  let a = o;
  for (let i = 0; i < ks.length - 1; i++) {
    if (a[ks[i]] == null || typeof a[ks[i]] !== 'object') a[ks[i]] = {};
    a = a[ks[i]];
  }
  a[ks[ks.length - 1]] = v;
};
// the grammar table as written — frozen the first time it is seen, which is
// before any deviation is laid on it (aeroLabGramApply runs after this)
function aeroGramDef() {
  if (!AERO_GRAM_DEF) {
    const G = AERO_GRAMMAR();
    if (!Object.keys(G).length) return null;    // the core is not loaded yet
    AERO_GRAM_DEF = JSON.parse(JSON.stringify(G));
  }
  return AERO_GRAM_DEF;
}
let AERO_GRAM_APPLIED = false;
function aeroLabGramApply() {
  if (AERO_GRAM_APPLIED) return;
  const D = aeroGramDef();
  if (!D) return;
  const G = AERO_GRAMMAR();
  for (const c in AERO_LAB.grammar)
    if (G[c]) for (const p in AERO_LAB.grammar[c])
      pathSet(G[c], p, AERO_LAB.grammar[c][p]);
  AERO_GRAM_APPLIED = true;
}
function aeroLabGet(kind, key, field) {
  if (kind === 'gain') return AERO_LAB.gain[key] != null ? AERO_LAB.gain[key]
    : (key === 'cabin' ? AERO_CABIN_DEF : AERO_GAIN_DEF[key]);
  if (kind === 'finish') return AERO_FINISH[key] ? AERO_FINISH[key][field] : undefined;
  if (kind === 'grammar') { aeroLabGramApply();
    const G = AERO_GRAMMAR(); return G[key] ? pathGet(G[key], field) : undefined; }
  if (kind === 'glass') return GLASS_DEF[key];
  return undefined;
}
function aeroLabSave() {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(AERO_LAB_KEY, JSON.stringify(AERO_LAB));
  } catch (e) {}
}
function aeroLabLoad() {
  try {
    if (typeof localStorage === 'undefined') return;
    const j = JSON.parse(localStorage.getItem(AERO_LAB_KEY) || '{}');
    for (const k of ['gain', 'finish', 'grammar', 'glass'])
      if (j[k] && typeof j[k] === 'object') AERO_LAB[k] = j[k];
  } catch (e) {}
  // lay the deviations on the tables this file owns; the grammar's wait
  // for the core (aeroLabGramApply, called from aeroGrammarU)
  for (const k in AERO_LAB.finish)
    if (AERO_FINISH[k]) Object.assign(AERO_FINISH[k], AERO_LAB.finish[k]);
  for (const k in AERO_LAB.glass)
    if (k in GLASS_LAB_DEF) GLASS_DEF[k] = AERO_LAB.glass[k];
}
// THE GAINS COME BACK WITH THE PAGE (G206.3): the shared block is built
// lazily, so the saved gains are laid on it the first time it exists
function aeroLabGains(THREE) {
  const U = aeroSharedU(THREE);
  for (const k in AERO_LAB.gain) {
    if (k === 'cabin') continue;
    const [v, c] = aeroGainSlot(THREE, k);
    v[c] = AERO_LAB.gain[k];
  }
  aeroSetCabin(THREE);
  return U;
}
// write one number: the table, the deviation record, every live material
function aeroLabSet(THREE, kind, key, field, value) {
  value = +value;
  // a NaN in a shared uniform paints the aeroplane black (measured: one
  // four-argument call from a console); refuse it here, once
  if (!isFinite(value)) return;
  if (kind === 'gain') {
    const def = key === 'cabin' ? AERO_CABIN_DEF : AERO_GAIN_DEF[key];
    if (Math.abs(value - def) < 1e-9) delete AERO_LAB.gain[key];
    else AERO_LAB.gain[key] = value;
    if (key === 'cabin') aeroSetCabin(THREE);
    else { const [v, c] = aeroGainSlot(THREE, key); v[c] = value; }
  } else if (kind === 'finish') {
    const row = AERO_FINISH[key], def = AERO_FINISH_DEF[key];
    if (!row) return;
    const d = AERO_LAB.finish[key] || (AERO_LAB.finish[key] = {});
    const dv = def[field] != null ? def[field] : 0;
    if (Math.abs(value - dv) < 1e-9) delete d[field]; else d[field] = value;
    if (!Object.keys(d).length) delete AERO_LAB.finish[key];
    row[field] = value;
    aeroLabRefresh(THREE, 'finish', key, field);
  } else if (kind === 'grammar') {
    aeroLabGramApply();
    const G = AERO_GRAMMAR(), D = aeroGramDef();
    if (!G[key] || !D) return;
    const d = AERO_LAB.grammar[key] || (AERO_LAB.grammar[key] = {});
    const dv = pathGet(D[key], field);
    if (dv != null && Math.abs(value - dv) < 1e-9) delete d[field];
    else d[field] = value;
    if (!Object.keys(d).length) delete AERO_LAB.grammar[key];
    pathSet(G[key], field, value);
    aeroLabRefresh(THREE, 'grammar', key, field);
  } else if (kind === 'glass') {
    if (!(key in GLASS_LAB_DEF)) return;
    if (Math.abs(value - GLASS_LAB_DEF[key]) < 1e-9) delete AERO_LAB.glass[key];
    else AERO_LAB.glass[key] = value;
    GLASS_DEF[key] = value;
    aeroLabRefresh(THREE, 'glass', key, key);
  }
  aeroLabSave();
}
// back to the table as written: one kind + key, or everything
function aeroLabReset(THREE, kind, key) {
  const all = !kind;
  if (all || kind === 'gain') {
    AERO_LAB.gain = {};
    const U = aeroSharedU(THREE);
    U.uGain.value.set(AERO_GAIN_DEF.x, AERO_GAIN_DEF.y, AERO_GAIN_DEF.z);
    U.uGainW.value.set(AERO_GAIN_DEF.wx, AERO_GAIN_DEF.wy, AERO_GAIN_DEF.wz);
    aeroSetCabin(THREE);
  }
  if (all || kind === 'finish')
    for (const k of (all || !key) ? Object.keys(AERO_LAB.finish) : [key]) {
      delete AERO_LAB.finish[k];
      if (AERO_FINISH[k]) {
        for (const f in AERO_FINISH[k])
          if (!(f in AERO_FINISH_DEF[k])) delete AERO_FINISH[k][f];
        Object.assign(AERO_FINISH[k], AERO_FINISH_DEF[k]);
        aeroLabRefresh(THREE, 'finish', k, 'hs');
      }
    }
  if (all || kind === 'grammar') {
    aeroLabGramApply();
    const G = AERO_GRAMMAR(), D = aeroGramDef();
    for (const k of (all || !key) ? Object.keys(AERO_LAB.grammar) : [key]) {
      delete AERO_LAB.grammar[k];
      if (G[k] && D && D[k]) {
        for (const f in G[k]) delete G[k][f];
        Object.assign(G[k], JSON.parse(JSON.stringify(D[k])));
        aeroLabRefresh(THREE, 'grammar', k, '');
      }
    }
  }
  if (all || kind === 'glass') {
    AERO_LAB.glass = {};
    Object.assign(GLASS_DEF, GLASS_LAB_DEF);
    aeroLabRefresh(THREE, 'glass', '', '');
  }
  aeroLabSave();
}
function aeroLabExport() {
  return JSON.stringify(AERO_LAB, null, 2);
}
// the live materials learn the new number
function aeroLabRefresh(THREE, kind, key, field) {
  if (kind === 'finish') {
    const row = AERO_FINISH[key];
    const rebake = field === 'hs' || field === 'bs' || field === 'weave';
    if (rebake) delete AERO_TEX_CACHE[key];
    for (const m of AERO_BUILT) {
      const ud = m.userData || {};
      if (ud.aeroFinish !== key || !ud.aeroU) continue;
      aeroFinishU(THREE, m, ud.aeroU, row,
        { tileK: ud.aeroTileK, nrmK: ud.aeroNrmK, roughK: ud.aeroRoughK,
          ccK: ud.aeroCcK, fieldK: ud.aeroFieldK, fieldLK: ud.aeroFieldLK,
          metalK: ud.aeroMetalK });
      // A SWAPPED SAMPLER NEEDS A RECOMPILE (G206.3, measured): with a new
      // texture object in the uniform and nothing else changed, r128 drew
      // the fuselage BLACK and the wing white until needsUpdate — the
      // program is cached, so the recompile is a lookup, not a compile
      if (rebake) {
        ud.aeroU.tDetail.value = aeroDetailTex(THREE, key);
        m.needsUpdate = true;
      }
      // THE CLASS CHANGED: a clear coat on a row that had none (or gone from
      // one that had) — the material cannot become Physical in place, so it
      // leaves the pool and the next build makes the right one
      const wantPhys = AERO_CC_ALL || (row.cc || 0) * (ud.aeroCcK != null ? ud.aeroCcK : 1) > 0;
      if (wantPhys !== !!m.isMeshPhysicalMaterial)
        for (const [k, v] of AERO_POOL) if (v === m) AERO_POOL.delete(k);
    }
  } else if (kind === 'grammar') {
    for (const m of AERO_BUILT) {
      const ud = m.userData || {};
      if (ud.aeroGrm !== key || !ud.aeroStruct || !ud.aeroU) continue;
      aeroGrammarU(THREE, ud.aeroU, { grm: ud.aeroGrm, struct: 1,
                                       wing: ud.aeroWing, ribM: ud.aeroRibM,
                                       memF: ud.aeroMemF });
    }
  } else if (kind === 'glass') {
    for (const m of AERO_BUILT) {
      const ud = m.userData || {};
      if (ud.aeroFinish === 'glass' && ud.aeroU) {
        m.roughness = GLASS_DEF.rough;
        m.clearcoatRoughness = GLASS_DEF.ccR;
        ud.aeroU.uGlassB.value.set(GLASS_DEF.fresnel, GLASS_DEF.diffuse, 0, 0);
      } else if (ud.aeroFinish === 'glassTint' && m.uniforms)
        m.uniforms.uFres.value = GLASS_DEF.fresnel;
    }
  }
}
aeroLabLoad();

// THE MOODS REACH THE AEROPLANE (a gap found while building this: app.js set
// envMapIntensity once at :779 and nothing ever touched it, so under DUSK the
// room dimmed and the aeroplane kept reflecting a midday probe). Same shape
// as props.js's propSetEnv, and hangar.js's setMood calls both.
// THE FACTOR IS REMEMBERED (G125.1). aeroSetEnv only runs on a mood change,
// so a material built BETWEEN moods sat at envMapIntensity 1.0 until the
// next one — measured on a rebuilt propeller blade: 1.0 against the room's
// 0.155, six times the ambient every other material got, and a dark walnut
// blade rendered washed-out tan. The factory stamps new materials with the
// CURRENT factor instead (the posture props.js always had).
// THE COMPOSITING THE PANE IS BUILT FOR (G448.3): linear unless the GRAPHICS
// row says display; read at build (the menu's state is loaded at script eval,
// before any material is made) and re-applied live by aeroSetGlassBlend.
let AERO_GLASS_LINEAR = null;
function aeroGlassLinear() {
  if (AERO_GLASS_LINEAR != null) return AERO_GLASS_LINEAR;
  const G = (typeof window !== 'undefined') ? window.GFX : null;
  return !(G && G.get && G.get().compositing === 'display');
}
// aeroSetGlassBlend(linear): every pane built so far (the pool's, and the
// parked copies in the world scene, which are not in the pool) takes the blend
// of the compositing named; the panes built after take it at birth
function aeroSetGlassBlend(THREE, linear) {
  AERO_GLASS_LINEAR = !!linear;
  const dst = linear ? THREE.OneFactor : THREE.OneMinusSrcColorFactor;
  const fix = m => { if (m && m.userData && m.userData.aeroFinish === 'glass' && m.blendDst !== dst) { m.blendDst = dst; m.needsUpdate = true; } };
  for (const m of AERO_BUILT) fix(m);
  const W = (typeof window !== 'undefined') ? window.WORLD : null;
  if (W && W.scene && W.scene.traverse) W.scene.traverse(o => { if (o.isMesh) fix(o.material); });
  return AERO_GLASS_LINEAR;
}
function aeroSetEnv(f) {
  AERO_ENV_F = f;
  for (const m of AERO_BUILT)
    m.envMapIntensity = (m.userData.env0 || 1) * f * (m.userData.aeroFinish === 'glass' ? AERO_GLASS_K : 1);
}
// THE ROOM'S GLASS FACTOR (MOBILE-LOOP 2, WS-052; the user: "Glass is barely visible when using the phone interface").
// A pane is seen by what it reflects (the add pass) and what it darkens (the multiply pass). In the shed both have
// something to work on: a lit room to mirror, a lit cabin and floor behind. The phone's black studio (studio.js) has
// neither: the multiply darkens black, and the reflection is a near-black dome at the factor no room ever set (1) - so
// the glass vanished. Scaling that reflection alone did nothing (the K ladder 1-5 on the box's card, 29 Nov: under 25
// pixels of a 640 x 720 still moved - a multiple of black is black). So the studio gives the PANES their own, lighter
// reflections (a second bake: the same soft boxes in a grey dome - studio.js) while it stands, and puts the room's back
// when it goes; the metals keep the look the user tuned on the S20 (PHONE-1b). k still scales the panes' intensity.
// Every pane built after takes both at birth.
let AERO_GLASS_K = 1, AERO_GLASS_ENV = null;
function aeroGlassRoomOn(m) {
  m.envMapIntensity = (m.userData.env0 || 1) * AERO_ENV_F * AERO_GLASS_K;
  if ((m.envMap || null) !== AERO_GLASS_ENV) { m.envMap = AERO_GLASS_ENV; m.needsUpdate = true; }
}
// scene: the room's scene, walked too - a pane CLONED off the pool (app.js's per-mesh copies) is not in AERO_BUILT, and
// after a restored context it kept the old bake, disposed (GATE PHONEFX caught it, 29 Nov)
function aeroSetGlassRoom(k, env, scene) {
  AERO_GLASS_K = k > 0 ? +k : 1;
  AERO_GLASS_ENV = env || null;
  const fix = m => { if (m && m.userData && m.userData.aeroFinish === 'glass') aeroGlassRoomOn(m); };
  for (const m of AERO_BUILT) fix(m);
  if (scene && scene.traverse) scene.traverse(o => { if (o.isMesh) for (const m of (Array.isArray(o.material) ? o.material : [o.material])) fix(m); });
  return AERO_GLASS_K;
}

// the pool is keyed on look, so a rebuild reuses; this is for a teardown that
// really does want the GPU memory back
function aeroDispose() {
  for (const m of AERO_BUILT) m.dispose();
  AERO_BUILT.length = 0;
  AERO_POOL.clear();
}

if (typeof window !== 'undefined')
  window.AEROSKIN = { AERO_FINISH, AERO_ROLE, AERO_BY_CONS, AERO_LINER,
                      AERO_GLASS, AERO_SKIN_ROLES, aeroFinishFor, aeroIsSkin, GLASS_MATS, aeroGlassMat,
                      aeroMaterial, aeroGlass,
                      aeroGlassTint, aeroGlassCompanion, GLASS_DEF,
                      aeroGlassSpec, aeroSetGlassRoom, get glassRoomK() { return AERO_GLASS_K; }, get glassRoomEnv() { return AERO_GLASS_ENV; },
                      aeroIsInside, aeroCabinHook, aeroSetCabin, aeroCabinCoverage, aeroSetFootwell, aeroSetHoles,
                      aeroRestBake,   // G2750
                      aeroPartBake, AERO_PART_KIND,   // WS-615
                      AERO_CABIN_DEF, aeroDecOk,
                      aeroSetEnv, aeroSetGlassBlend, aeroGlassLinear, aeroDispose, aeroLinear, AERO_TEX,
                      aeroSetDecals, aeroSetCraft, aeroCraftOfModel,
                      aeroDecalsFor, aeroApplySpecDecals, AERO_DEC_DEF,
                      aeroDecalText,
                      aeroAtlas, aeroPageRect, AERO_MAXD, AERO_ATLAS_N, aeroDecPack, aeroDecUnpack,
                      AERO_DEC_FONTS, AERO_DEC_FONT_FACE,
                      AERO_TXT_FACES, AERO_TXT_N, AERO_TXT_OFFER, AERO_TXT_MAX, AERO_TXT_PAGES, AERO_TXT_LDEF, AERO_TXT_FIELDS, aeroTxtClean, aeroTxtStyle, aeroTxtFont,   // LIVERY-TEXT
                      AERO_KIT, AERO_KIT_LAYERS, AERO_KIT_PAGE0, AERO_KIT_PAGES, aeroKitPlaces, aeroKitAlong, aeroKitBox, aeroKitRect, AERO_FLAGS,
                      AERO_KIT_LDEF, AERO_KIT_FIELDS, AERO_KIT_KNOBS, aeroKitKey, aeroFxParse, aeroStrokeGeom, aeroStrokeCurve, AERO_STROKE_CURVES, aeroStrokeArea,
                      aeroKitKnob, aeroKitLayers, aeroKitDraw, aeroKitArgs, AERO_KIT_CLEAR,
                      // LIVERY-STICKERS
                      AERO_VINYL_N, AERO_VINYL_OFFER, AERO_VINYL_PAGE, AERO_VINYL_MARKS, AERO_VINYL_LDEF, AERO_VINYL_FIELDS, AERO_VINYL_SIDES,
                      AERO_VINYL_RIGHT, aeroDecalMerge,
                      aeroVinylLayers, aeroVinylCell, aeroVinylRect, aeroVinylDraw, aeroVinylGeo, aeroVinylReady, aeroVinylRings,
                      aeroVinylWait,
                      AERO_HARD, AERO_PROP_FIN, AERO_WEAR_K,
                      AERO_SEC, aeroSecResolve, aeroBaseReach, aeroFinishLegacy, aeroPlaneClone, aeroPlaneRepaint, aeroDupe,
                      aeroHardFinish, aeroHardMat, aeroHardOn, aeroSetWear,
                      aeroSharedU,          // G345: uCraftInv for the sources
                      // THE LAB (G206)
                      AERO_LAB, AERO_LAB_FIELDS, AERO_LAB_GRAM, AERO_LAB_GAIN,
                      AERO_LAB_GLASS, AERO_FINISH_DEF, AERO_GAIN_DEF,
                      aeroGramDef, aeroLabGet, aeroLabSet, aeroLabReset,
                      aeroLabExport };
if (typeof module !== 'undefined')
  module.exports = { aeroSharkGeom, AERO_SHARK_TEETH, AERO_SHARK_SEED,   // the shark mouth (GATE SKINMAT)
                     aeroCubFlashGeom,   // the Cub flash (GATE SKINMAT)
                     AERO_FINISH, AERO_ROLE, AERO_BY_CONS, AERO_LINER,
                     AERO_GLASS, AERO_SKIN_ROLES, aeroFinishFor, aeroIsSkin, GLASS_MATS, aeroGlassMat,
                     aeroLinear, AERO_TEX, AERO_MAXD, AERO_ATLAS_N, aeroDecPack, aeroDecUnpack,
                     aeroPageRect, AERO_DEC_FONTS, AERO_DEC_FONT_FACE,
                     AERO_TXT_FACES, AERO_TXT_N, AERO_TXT_OFFER, AERO_TXT_MAX, AERO_TXT_PAGES, AERO_TXT_LDEF, AERO_TXT_FIELDS, aeroTxtClean, aeroTxtStyle, aeroTxtFont,   // LIVERY-TEXT
                     AERO_HARD, AERO_PROP_FIN, AERO_WEAR_K, aeroHardFinish,
                     // AERO_DEC_DEF is exported to node so a gate can prove the
                     // MERGE without a canvas: `finish.decals` holds deviations,
                     // and "what does an unset field fall back to" is the half
                     // of G160 that a source regex cannot check.
                     AERO_DEC_DEF, aeroDecalMerge,
                     // and the kit's PLACEMENT half (G162) for the same
                     // reason: which page a layer owns, what its knobs resolve
                     // to and where it lands are all arithmetic, and node has
                     // no canvas to draw the other half with.
                     AERO_KIT, AERO_KIT_LAYERS, AERO_KIT_PAGE0, AERO_KIT_PAGES, aeroKitPlaces, aeroKitAlong, aeroKitBox, aeroKitRect, AERO_FLAGS,
                     AERO_KIT_LDEF, AERO_KIT_FIELDS, AERO_KIT_KNOBS, aeroKitKey, aeroFxParse, aeroStrokeGeom, aeroStrokeCurve, AERO_STROKE_CURVES, aeroStrokeArea,
                     aeroKitKnob, aeroKitLayers, aeroKitArgs, AERO_KIT_CLEAR,
                     // LIVERY-STICKERS: the placement half (the draw needs a canvas)
                     AERO_VINYL_N, AERO_VINYL_OFFER, AERO_VINYL_PAGE, AERO_VINYL_MARKS, AERO_VINYL_LDEF, AERO_VINYL_FIELDS, AERO_VINYL_SIDES,
                     AERO_VINYL_RIGHT, aeroVinylLayers, aeroVinylCell, aeroVinylRect, aeroVinylRings,
                     AERO_SEC, aeroSecResolve, aeroBaseReach, aeroFinishLegacy, aeroPlaneClone, aeroPlaneRepaint, aeroDupe,
                     AERO_FINISH_DEF, AERO_LAB_FIELDS, AERO_LAB_GRAM,
                     AERO_GAIN_DEF, GLASS_DEF, aeroIsInside, AERO_CABIN_DEF,
                     aeroDecOk, aeroRestBake, aeroCraftOfModel, aeroPartBake, AERO_PART_KIND };
