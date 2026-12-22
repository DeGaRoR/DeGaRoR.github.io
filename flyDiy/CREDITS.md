# Credits

## Piper PA-18 3D model (`assets/pa18/`, baked and served from media/)

- **Model**: Emmanuel BARANGER (helijah), created for FlightGear
  (Blender 2.77 / GIMP 2.8). Author's site: helijah.free.fr
- **Livery** (`texture.png`): Brett HARRISON, 2010.
- **License** — the author has published this model under two statements:
  - the FlightGear distribution's `Read-Me.txt` (kept verbatim in
    `assets/pa18/Read-Me.txt`): *"This files are GPL."*
  - the author's Sketchfab listing of the same model
    (https://skfb.ly/NvEt): **CC-BY 4.0**.

  Both statements originate from the author. This repo records both honestly:
  visible attribution is carried in the sim's footer (CC-BY's requirement),
  and the complete source model (OBJ + MTL + textures) ships in this public
  repository at `assets/pa18/` (GPL's source-availability requirement for the
  derived baked payload `src/models/pa18_model.js`).

- The baked payload carries a machine-readable provenance header (written by
  `tools/model_prep.py`); the served pages load that payload verbatim.

## Cessna 172SP 3D model (`assetsSketchfab/`, `assets/c172/`, baked and served from media/)

- **Model**: "FREE Cessna 172SP" by **NLM** (https://sketchfab.com/NLM-Group).
  Source listing:
  https://sketchfab.com/3d-models/free-cessna-172sp-c9cadc2f026946da8cf9715a683739e9
- **License**: **CC-BY 4.0** (http://creativecommons.org/licenses/by/4.0/),
  as declared in the GLB's own `asset.extras` block.
- CC-BY requires visible attribution: it is carried in the sim's footer and in
  the provenance header of the baked payload `src/models/c172_model.js`
  (written by `tools/model_prep.py`).
- The GLB as delivered lives at `assetsSketchfab/free_cessna_172sp.glb`,
  which since 2026-09-05 is a LOCAL INPUT rather than a tracked file (the
  external-asset ruling: the shipped store is `media/`, the raw sets are
  re-fetched from the listing above). The model-frame OBJ + MTL + textures at
  `assets/c172/` are *generated* from it by `python tools/glb_extract.py c172`
  — regenerate rather than edit. (Contrast the PA-18, whose OBJ is the
  delivered source and stays committed for GPL source availability.)
- Modifications made, as CC-BY asks to be indicated: axis/scale conversion to
  the sim's model frame, removal of the "remove before flight" ribbons and
  ground tie-downs, splitting the fused flap and aileron meshes into left and
  right, and mirroring the (single, right-hand) wing strut to give the left
  one. The mesh and the textures are otherwise unaltered — no decimation and
  no re-encoding.

## Reference aeroplanes (`assetsSketchfab/`, baked and served from media/)

The garage's REFERENCE PLANE (`src/viewer/refplane.js`) stands a real
aeroplane beside your build. These eleven are all by the same modeller as the
PA-18 above, delivered as Sketchfab GLBs and baked to reference-only payloads
by `python tools/ref_prep.py --all` from the declared table in
`tools/ref_table.py`. They are **display only** — never flown, never an input
to the spec, and GATE REF asserts both. Since the hand-written fleet retired
(2026-09-05) the PA-18 and the C172 above are reference planes too: their
payloads still carry the rigging they were baked with, but nothing flies them.
The delivered GLBs are local inputs (not tracked — see `.gitignore`); each
listing below is where a fresh clone re-fetches its file.

- **Model**: Emmanuel BARANGER (**helijah**, https://sketchfab.com/helijah),
  created for FlightGear.
- **Licence is recorded verbatim.** It is recorded here exactly as
  each GLB's own `asset.extras` block declares it, and each baked payload
  carries its own `lic` field so `tools/_ref_check.js` can hold the artifact
  to it:

  **CC-BY 4.0** — attribution required, carried in the sim's footer:

  | key | title | listing |
  |---|---|---|
  | `d112` | Jodel D.112 (D11 variant) | https://sketchfab.com/3d-models/jodel-d112-d11-variant-747c7684ec8645398ff8e00e280a5f97 |
  | `pio200` | Alpi Pioneer 200 | https://sketchfab.com/3d-models/alpi-pioneer-200-b655fc12d7784997987fdb2a6c8961b0 |
  | `c195` | Cessna 195 Businessliner (wheels version) | https://sketchfab.com/3d-models/cessna-195-businessliner-wheels-version-3cbe7fa4514e48c9a204b5565dfe4dbb |
  | `da40` | Diamond DA40 | https://sketchfab.com/3d-models/diamond-da40-dfda5fad07c24c12be13a23562fe83e3 |
  | `g115` | Grob G 115 | https://sketchfab.com/3d-models/grob-g-115-64bc0e98d56a4f88a2833dbefa2ca975 |
  | `stemme` | Stemme Sky Sportster S6 | https://sketchfab.com/3d-models/stemme-sky-sportster-s6-3444184089ea443bb2ad006e9129a750 |
  | `guepard` | Super Guepard 912 | https://sketchfab.com/3d-models/super-guepard-912-207f2678545f4b66ac1b1e1dbc3904e7 |
  | `yak18t` | Yak 18 T | https://sketchfab.com/3d-models/yak-18-t-zM1VKOfkihgOEdx09hsGd6qnp5q |
  | `draco` | PZL 104 Wilga 2000 "Draco" | https://sketchfab.com/3d-models/pzl-104-wilga-2000-draco-70402e1b9c9147b199d1497ccd0b3e84 |
  | `eiii` | Fokker Eindecker E.III | https://sketchfab.com/3d-models/fokker-eindecker-eiii-bf1ab0a7b7a64f5d9a825ac2fddf35dd |
  | `pa28` | Piper PA-28 "Cadet" | https://sketchfab.com/3d-models/piper-pa-28-cadet-ba310f1e1ba349c7a54ab9db92e48970 |

  All eleven ride in the served pages — see `build.js` MANIFEST.models, which
  is the publish list. The size ceiling that used to hold most of them back
  died when the artifact went multi-file (2026-09-01).

  **"SKETCHFAB Standard" imports were deleted outright** (2026-09-01, user
  ruling): four of helijah's listings (`a22` Aeroprakt A22 Foxbat, `p68`
  Partenavia P.68, `rv8` Van's RV-8, `sr22` Cirrus SR22) carried that licence,
  which does **not** permit redistribution. They could never ship, so their
  GLBs, payloads and presets were removed rather than kept local. GATE REF
  still fails the build if a non-CC-BY payload ever lands on the publish list.

  helijah's FlightGear aircraft are GPL-2.0 at source (the FGMEMBERS
  repositories on GitHub); what a given **Sketchfab listing** carries is a
  separate per-upload choice, and `tools/ref_table.py` records what each file
  actually says rather than what the set as a whole is assumed to say.

- **Modifications made**, as CC-BY asks to be indicated: none to the geometry
  — no decimation, no welding, no parts dropped, and where base-colour maps
  are carried at all (`tex='copy'`) they are carried byte-for-byte as
  delivered. The payload is a re-container:
  positions quantised to 0.2 mm over the model's own bounding box, triangles
  grouped by the source's own materials (and split where a material exceeds
  the container's 65 535-vertex index limit), and constant metalRough maps
  folded into the scalars they already were. The frame is unchanged — these
  exports already arrive in the sim's model frame (x aft, y up, z left).
- **Dimensions checked against published specifications**, which is what makes
  the reference worth measuring against. GATE REF holds each decoded payload
  to the type's published span and length within 1.5%; all but two are inside
  1%. The exceptions are noted on their own rows in `refplane.js`: the Pioneer
  200, whose published figures disagree with *each other* by more than the
  model differs from any of them, and the Super Guépard, where English
  Wikipedia's 8.5 m span is 15% under both the model and every French source.
- **One of the eleven has NO PRESET**: `draco`. Mike Patey's turbine Wilga is
  a one-off with a lengthened nose and a re-spanned wing, and nobody has
  published its dimensions — so nothing can hold its scale, and a reference
  whose scale nothing holds is worse than no reference at all. It is baked and
  credited here; it is not offered as something to measure against.

## Hangar skies and surfaces (`assets/hangar_sky/`, `assets/hangar_walls/`, `assets/concrete_floor_damaged_01/`, baked and served from media/)

**Poly Haven, CC0** — no attribution required, recorded here anyway because a
repository that cannot say where its art came from is a repository that cannot
re-derive it (https://polyhaven.com).

- **Skies** (`assets/hangar_sky/`, 4k HDRIs): `alps_field`, and the Kloppenheim
  time-of-day series — `kloppenheim_05` (noon), `kloppenheim_03` (afternoon,
  covered), `kloppenheim_01` (sunset), `kloppenheim_02` (night). The four
  Kloppenheim panoramas are the same place at four times, which is what lets
  the hangar's moods be one day rather than four unrelated looks.
- **Wall sets** (`assets/hangar_walls/`, 1k PBR): `factory_wall`,
  `rusty_metal_02`, `rusty_metal_sheet`, `concrete_004`, `concrete_008`,
  `concrete_wall_slabs`, `sandstone_blocks`, `brown_planks_09`,
  `raw_plank_wall`.
- **Floor** (`assets/concrete_floor_damaged_01/`, 1k PBR).

Modifications made:

- **Skies: tone-mapped and measured, never geometrically altered.** Each `.hdr`
  is the file as delivered. `tools/sky_prep.py` writes two derivatives from it:
  a display equirect (`<key>.jpg`, 4096x2048, straight exposure into sRGB at
  JPEG q82) for the backdrop sphere, since browsers read no Radiance; and
  `skies.json`, the light rig integrated off the float radiance — sun
  direction, sun colour, sky and ground colour, and how directional the light
  is. The panorama is not cropped, rotated in place, or retouched; the room
  turns its backdrop sphere instead, by a per-sky yaw recorded in that file.
- **Surfaces: converted, not resampled.** The EXR normal and roughness maps
  were converted once to PNG/JPG with ImageMagick — browsers read no EXR — at
  the delivered 1k resolution.

## Airfield ground surfaces (`assets/airfield/`, baked and served from media/)

Ten CC0 PBR sets, from two libraries, for the surfaces of the base aerodrome —
the apron and taxiway, the mown strip, and the field they stand in. They are one
library shared by both scenes: the same material dresses the ground you taxi on
in the world and the ground you see through the hangar door.

**Poly Haven, CC0** (https://polyhaven.com) — `anti_slip_concrete`,
`cracked_concrete_02`, `brushed_concrete_04`, `dirt_floor`, `leafy_grass`,
`asphalt_02`, `aerial_asphalt_01`.

**ambientCG, CC0** (https://ambientcg.com) — `Ground003`, `Grass004`,
`Grass005`.

Neither licence requires attribution; both are recorded for the same reason as
the sets above — a repository that cannot say where its art came from cannot
re-derive it.

Modifications made:

- **Normalised, not retouched.** The three delivered shapes — Poly Haven's
  packed `arm`, Poly Haven's plain `rough`, and ambientCG's own naming — become
  one contract (`diff` / `nor_gl` / `rough`) in `tools/site_tex_import.py`. The
  only channel work is lifting roughness out of `arm`'s GREEN, which is where
  the format puts it; R is ambient occlusion and B is metalness, and both are
  discarded. Nothing is recoloured, sharpened or tiled.
- **Resampled, and reversibly.** Each set is written twice: a 1k archive and a
  512 working copy. The game serves 512 (~3.2 MB of files, under
  `media/tex/site/` until G910 and in the one ground library's `media/tex/ground/`
  since, for all ten against ~15 MB at 1k), because ground read at
  grazing angles across hundreds of metres does not resolve 1k. Pointing a
  set at its 1k copy in `tools/ground_sets.json` and re-running
  `tools/ground_tex_prep.js` restores the full resolution with no re-import — the same budget rule the prop baker uses.
- **Normals stay JPEG**, unlike `assets/hangar_walls/`, which keeps PNG. These
  are ground planes, and PNG would cost about half a megabyte a set for a
  difference nothing in this scene can show.
- **Geometry discarded.** Every Poly Haven set is delivered as a glTF preview
  sphere. Only the maps are imported; the sphere is not.

## The pavement library (`assets/pavement/`, baked and served from media/)

The sets the pavement material (`src/viewer/pavement.js`, 2026-09-21) draws
roads and runways with: concrete, asphalt, gravel, dirt, sand, the shoulders'
tracks and the moss. Fourteen fetched STRAIGHT OFF Poly Haven by
`tools/pavement_tex_import.py --fetch` (the API names each map's 1k jpg and the
texture's real size in millimetres, which is what the shader tiles it by), plus
six of the airfield's and the lot's five as the importer's flattened copies (their
own sets in the one ground library, `<key>Pv`: `media/tex/ground/`, G910; under
`media/tex/pavement/` before).

**Poly Haven, CC0** (https://polyhaven.com) — `damaged_concrete_floor`,
`damaged_concrete_floor_02`, `concrete_moss`, `dirty_concrete`, `worn_asphalt`,
`road_damaged`, `gravel_road`, `rocky_gravel`, `sandy_gravel_02`, `park_dirt`,
`muddy_tracks`, `aerial_mud_1`, `dirt_aerial_02`, `coast_sand_04`; and again
`cracked_concrete_02`, `brushed_concrete_04`, `asphalt_02`, `aerial_asphalt_01`.

**ambientCG, CC0** (https://ambientcg.com) — again `Grass001`, `Grass004`,
`Gravel022`, `Ground081`, `Ground110` (the lot's five).

Modifications made:

- **Normalised, not retouched** — the site library's contract (`diff` /
  `nor_gl` / `rough`) plus a `height` (Poly Haven's own displacement map for
  every fetched set; integrated from the normal map for the four airfield sets,
  which were imported without one). Roughness read from `Rough` where the pack
  has it, `arm`'s green otherwise.
- **Resampled, and reversibly** — 1k archive, 512 served (~8 MB for 23 sets).
- **Graded in the shader, not in the files** — the shipped maps are the
  delivered pixels; a per-set gain/saturation lives in the material's recipe
  (the South African gravels are desaturated there, the dark concrete lifted).
- **Geometry discarded** — the preview spheres are not fetched at all.

## Wood detail sheets (`assets/wood/`, baked and served from media/)

Four CC0 PBR wood sets for the AEROSKIN material library (G125) — the scanned
grain the wooden propellers and the wood-construction airframe finishes wear.

**Poly Haven, CC0** (https://polyhaven.com) — `white_maple_veneer` (the
`maple` finish, and the `ply` skin's face), `walnut_veneer_02` (`walnut`),
`natural_walnut_veneer` (`walnutFig`).

**ambientCG, CC0** (https://ambientcg.com) — `Wood091B` (the `laminate`
sheet: `spruce` structure and the beech laminate blade).

Neither licence requires attribution; recorded for the usual reason.

Modifications made:

- **Normalised AND packed.** `tools/wood_tex_import.py` writes the same
  `diff` / `nor_gl` / `rough` contract as the airfield sets, then packs each
  into AEROSKIN's own detail-sheet layout (`aero_*.jpg`): R,G are the normal's
  tangent xy taken verbatim from `nor_gl`, B is the diffuse's luminance
  recentred on the sheet convention's 0.80 mean — wood grain is colour, not
  height (G68), so the diffuse is the grain signal, and the albedo itself
  stays the player's colour picker, exactly as the material system rules.
- **Resampled, and reversibly.** 1k archive beside the 512 working copy, the
  same budget rule as every other import; all four sheets cost 0.15 MB of
  files under `media/tex/wood/`.
- **Geometry discarded.** The Poly Haven sets deliver glTF preview spheres;
  only the maps are imported.

## House materials (`assets/house/`, baked and served from media/)

Twenty-seven CC0 PBR sets for the WOODEN HOUSE library (G230, G234, G236) — the painted planks,
the metal roofing and the weathered timber the generated Alaskan houses wear.
The user delivered nineteen; four were left out with a reason (below).

**Poly Haven, CC0** (https://polyhaven.com) — `box_profile_metal_sheet`
(`boxprof`, the painted metal roof), `worn_corrugated_iron` (`corrworn`),
`rusty_corrugated_iron` (`corrrust`), `grey_roof_01` (`shingle`),
`rust_coarse_01` (`rust`), `blue_painted_planks` (`paintwood`),
`green_rough_planks` (`greenwood`), `wood_cabinet_worn_long` (`board`, the
trim), `wooden_rough_planks` (`roughwood`), `brown_planks_08` (`brownwood`),
`weathered_planks` (`greywood`), `weathered_brown_planks` (`wornwood`),
`wood_floor_deck` (`deckwood`), `concrete_floor_damaged_01` (`concrete`), and
from G234 `cracked_concrete_02` (`concretec`) — the SECOND foundation, coarser
in the grain and darker in every channel than the first, because a footing and
a stem wall are never poured the same day. G236 adds the THREE PLAIN TIMBERS
the frame is made of, delivered by the user for exactly that: `rough_wood`
(`rough`), `moss_wood` (`mossy`) and `fever_tree_bark` (`feverbark`). None of
them has a joint in it, which is the whole point — a post is one stick, and a
plank scan draws three joints across it.

**The sky the house is lit by** (G234) is Poly Haven's `grasslands_sunset`
(CC0), delivered by the user as a 2k Radiance equirect. It is not shipped as
the .hdr: `tools/house_sky_prep.py` writes a 512x256 RGBE PNG for the
environment (lighting and every reflection, kept linear) and a tone-mapped 2k
JPEG for the backdrop, both under `media/tex/house/`, plus the measured sun
vector, its colour and its share of the sphere's light.

**ambientCG, CC0** (https://ambientcg.com) — `Metal037` (`galv`, the
galvanised sheet the gutters, the downpipe and the stove pipe are made of),
and from the second delivery (G232): `Planks025A` (`darkwood`),
`Planks025C` (`stain` — dark stained boards, and from G234 the one set in the
library that is never recoloured: a stain is a finish that shows the wood, and
neutralising it to take a tint is no longer a stain at all),
`WoodSiding010` (`shakes`, the weathered shake siding),
and `Bark015` (`bark`, G232.4 — a driven pile is a tree with its skin still
on, and it is the only `log`-kind set in the library); and from the tram
(G342): `Metal041B` (`steelgrey`) and `Metal041C` (`steelrust`), the same
painted plate weathered two ways, which the tram's structure mixes in the
shader by geometry - rust where rain sits and streaks down, paint under.

**The two VENEERS are not a new import.** `veneer` and `veneerdark` are
`assets/wood/maple` and `assets/wood/walnutfig` — the aeroplane's own CC0
wood library (Poly Haven `white_maple_veneer` and `natural_walnut_veneer`,
credited under *Wood detail sheets* above) — copied into the house contract at
a house scale. A casing, a corner board and a barge board are MILLED stock:
tiling a plank-wall scan onto a 100 mm board puts three plank joints across a
board that has none, which is what made the first cut's finish read as
cladding rather than as trim.

Neither licence requires attribution; recorded for the usual reason.

**Not imported**, and the reason is the theme rather than the quality:
`natural_walnut_veneer` (a cabinet veneer — it is already in `assets/wood/` as
the aeroplane's `walnutFig`, and no Alaskan house is clad in figured walnut),
`clay_roof_tiles` and `roof_3` (Mediterranean tile; southeast Alaska roofs are
metal or shake), and clean `corrugated_iron` (`box_profile_metal_sheet` covers
a new metal roof, and the two worn corrugated sets are the characterful ones).

Modifications made:

- **Normalised.** `tools/house_tex_import.py` writes the same
  `diff` / `nor_gl` / `rough` contract as the airfield and wood sets. The two
  Poly Haven packings (a plain `rough` map, or roughness in `arm`'s green) are
  told apart by looking in the zip, because this delivery mixes them.
- **Neutralised, for the ones the house paints.** `boxprof`, `paintwood`,
  `greenwood` and `board` also leave as a `paint_*.jpg`: hue removed,
  luminance re-based on 0.78 of white with a soft knee, so `map * color`
  reproduces a bright paint colour at any hue instead of the mud a red tint on
  a blue scan gives. The peeling, the knots and the plank shadows survive; only
  the hue leaves.
- **Resampled to a texel density, not to a budget.** Each set declares `tile`,
  the metres of building one repeat covers, and the payload size is the power
  of two nearest 320 px/m — so a 1.2 m plank sheet and a 2 m shingle sheet do
  NOT both land at 512. Achieved: 256-427 px/m, a 1.67:1 spread across the
  library, held by GATE HOUSE. 1k archives stay beside the payload, so
  promoting a set is one number and a re-run.
- **Geometry discarded.** The Poly Haven sets deliver glTF preview spheres;
  only the maps are imported.
- **One set is generated, not scanned** (G273): `endgrain`, the end of a log,
  drawn by `tools/house_endgrain_gen.py` — nine log ends per 1.25 m tile,
  rings, drying checks, a greyed rim — because no library on hand had one and
  a ring scan tiled onto a disc puts the pith anywhere but the middle. No
  licence to carry.

## The lot's ground (`assets/groundTextures/` → `assets/lot/`, baked and served from media/)

The five ground scans the village's lots are splatted with (G290): all
**ambientCG, CC0** (https://ambientcg.com) — `Grass001` (`lush`, the dense
grass by the fences), `Grass004` (`grass`), `Gravel022` (`pebble`, the
seafront), `Ground081` (`dry`, under the buildings), `Ground110` (`dirt`, the
paths). Normalised by `tools/lot_tex_import.py` to diff / nor_gl / rough (1k
archive + 512 working copy), baked by `tools/ground_tex_prep.js` (the one
ground library, G910; `tools/lot_tex_prep.js` before) into `src/viewer/ground_tex.js` +
`media/tex/ground/` - the same files the splat's sets of those names are.

The village bench also carries the hangar's own panorama (`alps`, from
`assets/hangar_sky/alps_field_8k.hdr`, credited under the hangar skies) baked
the house way — env, backdrop, measured rig — since G293.

## The bank's rock (`assets/splat/darkRock/`, baked and served from media/)

**Poly Haven, CC0** (https://polyhaven.com/a/dark_rock_02) — `dark_rock_02` by Amal
Kumar (2 m), the island's lake banks and coast faces (the splat's derived code 17,
SHORES-2 G1955). The 1k diff / nor_gl / rough / disp fetched straight off Poly Haven's
file list, resized to 512 (the displacement is the height), baked by
`tools/ground_tex_prep.js` into `media/tex/ground/` with its KTX2 planes.

## The snow (`assets/splat/snowNear/`, `assets/splat/snowAir/`, baked and served from media/)

**Poly Haven, CC0**, both by Rob Tuytel: `snow_01` (https://polyhaven.com/a/snow_01, 2 m), the snow near the eye
(`snowNear`, the splat's snow type at 2.5 m a repeat, WS-488), its 1k diff / nor_gl / rough / disp fetched off Poly
Haven's file list and resized to 512 (the displacement is the height); and `snow_field_aerial`
(https://polyhaven.com/a/snow_field_aerial, 80 x 80 m), the snow from the air (`snowAir`, the far tier at 81 m),
traced 22 Dec 2026 from the API's record. Baked by `tools/ground_tex_prep.js` into `media/tex/ground/` with their KTX2 planes.

## Skin sheets (`assets/skin/`, baked and served from media/)

The CC0 PBR sets the AEROSKIN material library wears that are not wood: the
fireproof sheet on the engine side of the firewall (2026-09-03), and the
dashboard's two surfaces (2026-09-04) — the bare alloy instrument facia and
the dark hide of the coaming round it.

**ambientCG, CC0** (https://ambientcg.com) — `Foil001` (the `foil` sheet, worn
by the `fireFoil` finish), `Metal051C` (the `sillAlu` sheet, worn by the `sillAlu` finish — the sill shoulder, G325.1), `Metal050C` (the `panel` sheet, worn by
`panelMetal`), `Leather027` (the `leather` sheet, worn by `leatherDark`);
and the cockpit's hands-on surfaces (the panel arc, 2026-09-12, the user's
own picks): `Plastic007` (`plasticScr`, a throttle's ball, the buttons),
`Plastic012A` (`plasticGrn`, the knobs and the console), `Plastic017B`
(`plasticWorn`, the compass bowl), `Rubber004` (`rubberGrip`, the stick's
grip and boot, the pedal treads).

**Poly Haven, CC0** (https://polyhaven.com/a/fabric_leather_01) —
`fabric_leather_01` (the `hide` sheet, worn by the `hide` finish: a yoke's
horns, the console's armrest).

The licence does not require attribution; recorded for the usual reason.

Modifications made:

- **Normalised AND packed.** `tools/skin_tex_import.py` writes the same
  `diff` / `nor_gl` / `rough` contract as the wood sets, then packs the set
  into AEROSKIN's detail-sheet layout (`aero_*.jpg`): R,G are the normal's
  tangent xy taken verbatim from `NormalGL`, B is the ROUGHNESS map recentred
  on the sheet convention's 0.80 mean. B rides roughness rather than the
  diffuse here because Foil001's Color map is flat grey (span 121..134 of
  255) while its roughness follows the crinkle — a metal is the opposite of a
  wood in exactly that respect.
- **Metalness map dropped.** It is 255 everywhere (measured); the finish row's
  own `metal` scalar carries it, and the packed sheet's A channel is the
  drawImage constant.
- **B rides a different map per set, and the choice is measured.** Leather027
  is the mirror image of the foil: its roughness is nearly flat (p1..p99 spans
  0.90..1.12 of its own mean) while its Color carries the crease pattern
  (0.65..1.76), so B rides the diffuse's luminance there, the wood rule.
  Metal050C is a foil's case again — Color 218..254 of 255, roughness
  0.62..1.70 of its mean — so B rides roughness.
- **Resampled, and reversibly.** 1k archive beside every working copy, the
  same budget rule as every other import. `foil` and `leather` ship the 512;
  `panel` ships the 1k, because the instrument facia is the surface the camera
  spends the most time nearest to. 0.47 MB in all under `media/tex/skin/`.

## Vessel surfaces (`assets/vessel/`, baked and served from media/)

The CC0 PBR sets the fuel tanks and battery packs are made of (2026-09-04).
These are NOT aeroskin sheets: a tank is an object in the scene with a
MeshStandardMaterial of its own, so the import writes the hangar props'
three-map recipe instead — `diff` (sRGB), `arm` (R ao, G roughness, B
metalness) and `nor` (GL tangent normal).

**Poly Haven, CC0** (https://polyhaven.com) — `green_metal_rust`, the painted
metal a tank or a case wears, and the one the editor's hue row recolours.

**ambientCG, CC0** (https://ambientcg.com) — `Metal038` (the steel hardware:
filler necks, sender plates, drain sumps, strap buckles, terminal posts),
`Plastic002` (moulded tanks and rubber bladders).

The bare-alloy set is **not a fourth download**: it is built from
`assets/skin/panel/` (ambientCG `Metal050C`), already in store for the
instrument facia. A welded aluminium tank is that same rolled sheet.

The licence does not require attribution; recorded for the usual reason.

Modifications made:

- **Repacked, not re-encoded in kind.** `tools/vessel_tex_import.py` merges
  roughness and metalness into one `arm` image (R is white — none of these
  sets ships a baked occlusion, so no material binds `aoMap`). Metal038's own
  metalness map rides B; the other three declare a constant there.
- **Plastic002's diffuse is renormalised to a pale mean (0.78) and the others
  are not.** A material's `color` MULTIPLIES its map, so a dark map can only
  ever be darkened — Plastic002's measured colour is a dark red-brown
  (48, 39, 38) and no tint reaches natural white polythene from there. The
  painted, steel and alloy sets keep their measured colour, because a hue
  rotation, a steel fitting and bare alloy are all things whose colour is a
  fact of the material.
- **The hue row is a measurement.** `green_metal_rust` puts 94% of its pixels
  in one fifteen-degree hue bin (90–105°) at a saturation of 0.325 ± 0.02 —
  there is no second hue in the sheet to protect — which is why a flat hue
  rotation is enough and needs no mask.
- **Resampled, and reversibly.** 1k archive beside every working copy, the
  usual budget rule; the payload ships the 512. 0.74 MB in all under
  `media/tex/vessel/`.

## Jodel DR1050 structures (`assets/jodel_structure/`, baked and served from media/)

- **Model**: the author of this repository, in Blender 4.0. A DR1050 fuselage
  structure (spruce formers and longerons, welded steel tube cockpit frame) and
  the cranked DR1050 wing structure (32 rib stations on two spars).
- **Licence**: own work. No third-party attribution applies.
- Baked by `tools/jodel_prep.py` into `src/props/props_airframe.js`, in the
  same pack format the Poly Haven / Sketchfab props use.
- Modifications: **geometry none** — no decimation, no welding, no retopology.
  The delivered OBJs are the author's own optimized exports and every triangle
  in them is in the payload; the only transform is the rigid one that puts each
  origin where the piece meets the world. **Materials assigned, not read**: the
  MTL ships `Kd 0 0 0` for `jojo_wood` (Blender writes black when the colour
  lives in a node graph), so the four material names are mapped to spruce and
  three steels in the baker rather than taken at face value.

## Hangar props (`assets/props/`, baked and served from media/)

The shed's furniture. Every row of the declared table in `tools/props_table.py`
names its source folder, and that table's `SOURCES` block is the machine-readable
version of what follows; the baked payloads (`src/props/props_*.js`) each carry
the same title/author/licence/url on every prop, and the prop bench
(`tools/_props.html`) shows it beside whatever is selected.

**Poly Haven, CC0** — no attribution required, recorded here anyway because a
repository that cannot say where its art came from is a repository that cannot
re-derive it: `barrel_02`, `barrel_03`, `barrel_stove`, `bench_vice_01`,
`cardboard_box_01`, `covered_car`, `desk_lamp_arm_01`,
`garden_hose_wall_mounted_01`, `hand_truck`, `hanging_industrial_lamp`,
`industrial_storage_cart`, `metal_office_desk`, `metal_tool_chest`,
`metal_trash_can`, `mid_century_lounge_chair`, `old_drill_press`,
`old_military_compressor`, `old_tyre`, `painted_wooden_stool`,
`painted_wooden_table`, `plastic_jerrycan`, `portable_welding_cart`,
`propane_tank`, `scandinavian_masonry_heater`, `small_lpg_tank`, `tool_cart`,
`vintage_radio_transceiver`, `vintage_spacecraft_instrument`, `wooden_ladder`,
`worn_metal_rack` (https://polyhaven.com).

**Sketchfab, CC-BY 4.0** — attribution REQUIRED, and carried in the sim's
footer alongside the aircraft credits:


- "Tools Pack" by **MadeByYeshe** (https://sketchfab.com/MadeByYeshe) —
  https://sketchfab.com/3d-models/tools-pack-9b5b474257fd4a789353556bf8134b14
- "Wood Table PBR Low-poly" by **Rectan** (https://sketchfab.com/Rectan) —
  https://sketchfab.com/3d-models/wood-table-pbr-low-poly-3b7d4b3081b14517b1fb3a55f8522a31
- "Wood Crate" by **Pedro Silva** (https://sketchfab.com/pxdrosilva) —
  https://sketchfab.com/3d-models/wood-crate-d331f79189704cd49ba013752f2b8d80
- "Complete Tool Pack - Realistic 3D Toolbox" by **GAMICO** (https://sketchfab.com/gamico) —
  https://sketchfab.com/3d-models/complete-tool-pack-realistic-3d-toolbox-1e5dfcb2c0314eb38c105ffc0029b8a1
- "Tool Cart" by **jimbogies** (https://sketchfab.com/jimbogies) —
  https://sketchfab.com/3d-models/tool-cart-16ceecf05f3e453e96c050f4c43f86b5
- "Signed Persian Qum Carpet" by **mfb64** (https://sketchfab.com/mfb64) —
  https://sketchfab.com/3d-models/signed-persian-qum-carpet-3d72e11edc964f21aadbd2d41d699527

The machine shop (added 2026-08-30) — four photogrammetry scans of the same
real workshop, by the same author:

- "Scie a format - Lycee pro de Fourchambault" by **Yannoid** (https://sketchfab.com/y.decouessin) —
  https://sketchfab.com/3d-models/scie-a-format-lycee-pro-de-fourchambault-aac60fce483a4ec0859a802e91a24b46
- "Scie a ruban - Lycee pro de Fourchambault" by **Yannoid** (https://sketchfab.com/y.decouessin) —
  https://sketchfab.com/3d-models/scie-a-ruban-lycee-pro-de-fourchambault-d40ef066d71e4ab8add3c795044e1a40
- "Degauchisseuse - Lycee pro de Fourchambault" by **Yannoid** (https://sketchfab.com/y.decouessin) —
  https://sketchfab.com/3d-models/degauchisseuse-lycee-pro-de-fourchambault-8671b197c39a40a7b654dd37d4600857
- "Raboteuse - Lycee professionnel de Fourchambault" by **Yannoid** (https://sketchfab.com/y.decouessin) —
  https://sketchfab.com/3d-models/raboteuse-lycee-professionnel-de-fourchambault-b0d579ac5d744497b74177d0ee141cbe

**The player's own, no licence needed** — `plan_avion` (added 2026-09-01): the
hand-drawn general-arrangement plan pinned to the shop wall, "Avion de
Plaisance — monomoteur 2 places", plan 78-05-14. Supplied by the player as an
IMAGE, not a model; the two triangles that hold it (`plan_avion.gltf`) are
authored in this repository, which is the one row of the prop table whose
geometry is not an author's mesh.

> **OPEN, and not fixed here.** The line above says this list is "carried in
> the sim's footer". It is not: `#credit` in `src/viewer/body.html` names the
> aircraft authors only, and nothing appends the prop authors to it. That was
> already true before these four scans, and they make it four names worse. It
> is left alone deliberately - `body.html` was being edited by another session
> at the time - but CC-BY's attribution clause is not satisfied by a file in
> the repo, so the footer needs the list (or a credits panel that shows it).

Modifications made, as CC-BY asks to be indicated (and applied to the CC0
assets identically):

- **Geometry: none.** Every triangle, normal and uv the author shipped is in
  the payload. No decimation, no welding, no removal of unseen faces. The only
  transforms are rigid ones declared per row in `tools/props_table.py`: a
  uniform scale where an export arrived in millimetres (`wood_crate`), a
  quarter turn to stand a wheel on the game's axis (`old_tyre`), and a
  translation putting each origin where the prop meets the world. The one
  row with no author's mesh to keep is `plan_avion`, which arrived as a
  picture: its quad is written here, and the picture itself is untouched.
- **Selection.** Where one delivered file holds several objects, whole
  primitives are selected by material name into separate props —
  `metal_trash_can` becomes two bins, `wood_crate` becomes three crates.
  Nothing is cut. The same mechanism leaves one primitive unused: the Persian
  carpet ships 631 556 triangles of which 630 456 are its two 3 cm fringes,
  modelled thread by thread and carrying no texture; `rug_persian` keeps the
  carpet's own 1 100-triangle primitive, whole, and does not instantiate the
  fringe primitive, which is likewise untouched.
- **Textures: re-encoded.** 1k source maps are resampled to 512 (256 for props
  under half a metre) and re-compressed; a map channel found to be constant is
  folded to a scalar and dropped. Spec-gloss materials are converted to
  metallic-roughness. The delivered maps ship unaltered at full resolution in
  `assets/props/`, so the quality comes back by re-running the baker with a
  larger budget.

## Pier kit and boats (`assets/woodenPierBoats/`, baked and served from media/)

The modular pier the houses on the water grow off their jetties, and the boats
that tie up to it (G252). Declared in `tools/pier_table.py`, baked by
`tools/pier_prep.py` (the hangar prop baker's own runner pointed at this
table) into `src/pier/` + `media/geo/pier/` + `media/tex/pier/`. Geometry is
imported AS-IS — every triangle the author shipped, the author's normals and
uvs; the only transforms are the rigid ones the table declares (a scale for an
export in centimetres, a quarter turn to lie along z) and two conversions the
baker already knew (spec-gloss to metal-rough; a skinned mesh baked at its bind
pose). Textures are re-encoded to the table's budget.

**Poly Haven, CC0** (https://polyhaven.com) — `modular_wooden_pier`, seven
modules in one file (`pier_run`, `pier_ledge`, `pier_step`, `pier_head`,
`pier_gate`, `pier_piles`, `pier_deck`).

**Sketchfab, CC-BY-4.0** (https://creativecommons.org/licenses/by/4.0/) — the
boats. Attribution is a condition of the licence and must stay visible
wherever these are shown:

- `boat_painted` — **"boat"** by rohithbunty
  (https://sketchfab.com/3d-models/boat-4af3074fb1224751b0758be164a66f9b)
- `boat_clinker` — **"Old Boat"** by donnichols
  (https://sketchfab.com/3d-models/old-boat-a9ce4ca0cac14f448c72bb94ad193437)
- `boat_runabout` — **"Wooden Boat"** by usedm
  (https://sketchfab.com/3d-models/wooden-boat-e5ee1cfb648549b78b374ae706bfc121)
- `boat_tirola` — **"Docked venetian boat - low poly from scan - free"** by boat_dfk
  (https://sketchfab.com/3d-models/docked-venetian-boat-low-poly-from-scan-free-53af885edaf044ac8d375b29305fe9ac)
- `boat_grady` — **"Freedom 325 Grady White"** by BoatUS Foundation
  (https://sketchfab.com/3d-models/freedom-325-grady-white-71ca8a73f97d44a98f92dd785e151b93)
- `boat_assault` — **"Assault Boat"** by tnnv
  (https://sketchfab.com/3d-models/assault-boat)
- `boat_progress` — **"Progress" motorboat** by isiosiusin
  (https://sketchfab.com/3d-models/progress-motorboat)

**The yard** (`assets/propsHouse/`, G273) — what stands around a house,
declared in the same table under the `yard` group and baked into
`src/pier/pier_yard.js`. All **Poly Haven, CC0**: `industrial_wall_lamp`
(`lamp_wall`, the porch light), `compost_bags` (four arrangements in one
file: `bags_stack`, `bags_lean`, `bags_flat`, `bags_stand`), `compost_bag_02`
(`bag_compost`), `metal_jerrycan_green` (`jerrycan_green`), `planter_box_03`
(`planter`); and (G285) `wooden_picnic_table` (`picnic_table`),
`painted_wooden_chair_02` (`chair_wood`), `wooden_stool_01` (`stool_wood2`),
`folding_wooden_stool` (`stool_fold`), `oil_tin` (`oil_tin`) and
`modular_electricity_poles` (three presets: `pole_a`, `pole_b`, `pole_c`). The bins, gas bottles, drums, crates, ladder, compressor,
trestle, hand truck, tyre, hose reel and barrel stove the yard also uses are
the hangar's own props, credited above.

**The old fence** (`fence_old`, G275) — **"Old fence"** by Yury Misiyuk
(https://sketchfab.com/3d-models/old-fence-3a98eabc0aa9475db5fcf7fab235751b),
**Sketchfab, CC-BY-4.0**: attribution is a condition of the licence and must
stay visible wherever it is shown. One 4.6 m stretch of green pickets on
leaning posts, delivered in centimetres; the village lays it end to end on
some plots and draws its own fence on the rest.

**The abandoned cars** (`assets/abandonedCars/`, G276, the `car` group of the
same table, baked into `src/pier/pier_car.js`) — all **Sketchfab,
CC-BY-4.0**; attribution is a condition of the licence and must stay visible
wherever they are shown. Imported as-is with a rigid scale or a quarter turn:

- `car_junk` — **"Abandoned & junk Car"** by Plexus Game Assets
  (https://sketchfab.com/3d-models/abandoned-junk-car-8bc4f3b8b7d94b6bb1e1ab0b8a2d0f42)
- `car_fiat` — **"Abandoned Car - Fiat 132"** by ROH3D
  (https://sketchfab.com/3d-models/abandoned-car-fiat-132)
- `car_hudson` — **"Abandoned Car - Hudson Hornet"** by ROH3D
  (https://sketchfab.com/3d-models/abandoned-car-hudson-hornet)
- `car_multicab` — **"Abandoned car / vehicle (Multicab) 3D Scan"** by Alben Tan
  (https://sketchfab.com/3d-models/abandoned-car-vehicle-multicab-3d-scan)
- `car_crashed` — **"Crashed Abandoned Car - Game Ready"** by Rashad Ibrahimli
  (https://sketchfab.com/3d-models/crashed-abandoned-car-game-ready)
- `car_buick` — **"FREE Abandoned 1950s American Car (Buick)"** by Libau Media
  (https://sketchfab.com/3d-models/free-abandoned-1950s-american-car-buick)
- `car_kcar` — **"Reliant K Car"** by Renafox
  (https://sketchfab.com/3d-models/reliant-k-car)

`cars.glb` in the same folder ("Cars" by local.yany, CC-BY-4.0, eight cars
in one 577k-triangle file) is not baked.

**The fire trucks** (`assets/vehicles/`, G414; baked into
`src/pier/pier_vehicle.js`) — two Sketchfab exports delivered by the user,
both uploads of game assets whose page, author and licence the pipeline
could not read. **Provenance to be completed by the user before any public
build**:

- `truck_fire` — **"Fire Truck (Burnout Legends)"**, author and licence to be
  confirmed (`fire_truck_burnout_legends.glb`)
- `truck_fire_small` — **"Firetruck (On The Run)"**, author and licence to be
  confirmed (`on_the_run_-_firetruck.glb`)

**The everyday vehicles** (`assets/vehicles/orchids_simulator_traffic_car_pack.glb`,
G432, the `auto` group of the pier table, baked into `src/pier/pier_auto.js`) —
**"Orchids Simulator Traffic Car Pack"** by Oren garage
(https://sketchfab.com/3d-models/orchids-simulator-traffic-car-pack-2fc5970d5ba2415fa98ec98b8801e794),
**Sketchfab, CC-BY-4.0** (the provenance is written in the file's own
`asset.extras`); attribution is a condition of the licence and must stay
visible wherever they are shown. One file of 43 traffic-sim vehicles, of
which 42 are baked as props (`auto_*`: saloons, hatchbacks, coupes, estates,
pickups, SUVs, vans, a minibus, box trucks, flatbeds, two semis, a city bus,
a police 4x4, a rusty saloon); the second, eight-material copy of the police
4x4 is left out. Imported as-is, selected by node, no scale and no turn.

**The construction machines** (`assets/vehicles/construction/`, ASSETS-OCT,
the `construction` group of the pier table, baked into
`src/pier/pier_construction.js`) — **Sketchfab, CC-BY-4.0**, the provenance
read out of each file's own `asset.extras`; attribution is a condition of the
licence and must stay visible wherever they are shown. The CAT and JCB marks
are painted over at the bake (the user, 25 Oct), the crane's GROVE marks with
them; the delivered files are untouched.

- `machine_excavator` — **"Excavator (CAT)"** by sarvesh12
  (https://sketchfab.com/3d-models/excavator-cat-5f195244108c46e495a1e78040f02f7e)
- `machine_backhoe` — **"JCB Backhoe Loader 3CX Tractor"** by Kyle Burton
  (https://sketchfab.com/3d-models/jcb-backhoe-loader-3cx-tractor-5b2d02e1c1c14deba0f9c8d75fff54b6)
- `machine_loader` — **"Bulldozer"** (a wheel loader) by RobbyHollister
  (https://sketchfab.com/3d-models/bulldozer-2137d93b5a804161bc65b44d583aa68e)
- `machine_crane` — **"Components of Crane"** by Steven Mai
  (https://sketchfab.com/3d-models/components-of-crane-08b8b4f1bb7a46e9892e08bd9517f992)
- `machine_loader_rusty` — **"Escavadeira Tractor"** (a wheel loader) by LuizZed36
  (https://sketchfab.com/3d-models/escavadeira-tractor-7e297dc563d24ae3aa9e95ce899e0f4f)
- `machine_skidsteer` — **"Skid Steer Loader"** by Adelprince69
  (https://sketchfab.com/3d-models/skid-steer-loader-09c5ac66e1074d29ae1e7699001555ed)
- `tractor_farm` — **"Tractor"** by sheldon.bean
  (https://sketchfab.com/3d-models/tractor-e9e844f2f9364044a181ce8f38a83dc3)
- `tractor_scan` — **"Tractor"** by selfie 3D scan (bevadek)
  (https://sketchfab.com/3d-models/tractor-1b258bcc01bf4ed0935ef73e80442c30)

**The clutter** (`assets/propsHouse/`, G293) — **Sketchfab, CC-BY-4.0**,
attribution required:

- `pallets_stack`, `pallets_three`, `pallet_one` — **"pallets"** by local.yany
  (https://sketchfab.com/3d-models/pallets), three things out of one file
- `cinder_pallet` — **"Cinder Block Pallet"** by Pixel Life
  (https://sketchfab.com/3d-models/cinder-block-pallet)
- `cement_bags` — **"Cement bags Low-poly"** by Dmytro Nikonov
  (https://sketchfab.com/3d-models/cement-bags-low-poly)
- `chair_plastic` — **"Plastic Chair"** by Jazavac
  (https://sketchfab.com/3d-models/plastic-chair)

`brick_totem.glb` ("Brick Totem" by zombieapple, CC-BY-4.0, a 145k-triangle
photogrammetry pile) is not baked.

**The two people** (`person_andrew`, `person_john`, G255) are the user's own
static export from `assets/blendkitPeople/blendkitPeople.blend` — BlenderKit
figures, under whatever licence BlenderKit granted for that pack (this file
cannot read it; confirm before shipping them beyond the bench). They stand in
the bench as the scale reference: 1.82 m and 1.84 m as delivered. **Three
more** (`person_charles`, `person_luke`, `person_koky`, G280) come from the
same source, one whole-scene export (`charles.glb`) selected by node — same
licence, same caveat.

## Freight loads and camp dressing (`assets/loads/`, baked and served from media/)

The freight's own models (FREIGHT-ASSETS, G2405; the user, 7 Oct: "The loads
will need their own models. You are allowed to use polyhaven"). Declared in
`tools/load_table.py` (its `SOURCES` block is the machine-readable version of
this list, its `CATALOGUE` maps these and the existing props to freight item
kinds), fetched as delivered by `tools/polyhaven_fetch.py`, baked as-is by
`tools/load_prep.py` (the prop baker's runner pointed at this table) into
`src/loads/` + `media/geo/loads/` + `media/tex/loads/`, levels cut beside the
as-is by `tools/prop_lod.js --kit loads`.

**Poly Haven, CC0** — no attribution required, recorded here anyway:
`medical_box` (Ulan Cabanilla), `plastic_crate_02` (Fabi_G),
`industrial_pastic_container` (Galo Benivegna), `plastic_container` and
`cement_bag` and `life_jacket` (PierreB3D), `wooden_crate_01`,
`portable_generator`, `outdoor_table_chair_set_01` and `wooden_lantern_01`
(James Ray Cock), `ammo_box` (DanKit), `vintage_suitcase` (Maximilian
Schuster), `stone_fire_pit` (Sebastian Platen) (https://polyhaven.com/a/<id>).

## Tram cabin (`assets/cabin/`, baked and served from media/)

The aerial tramway's cabin (`src/viewer/cabin.js`, G343): the user's
`cable_car.glb`, declared in `tools/cabin_table.py`, baked as-is by
`tools/cabin_prep.py` (the prop baker's runner pointed at this table) into
`src/cabin/` + `media/geo/cabin/`, at a declared scale (3.4 m across) and
without its two modelled rope nodes. The file ships flat colours and no map;
the cabin wears the house library instead (`steelgrey`, `galv`, `deckwood`,
the house's glass), a swept gasket round every window, and the user's two
banners as liveries (`assets/cabin/livery_*.png` -> `media/tex/cabin/`,
manifest `src/viewer/cabin_livery.js`). **Provenance of the model: delivered
by the user; author and licence to be recorded here.**

## Totem poles (`assets/totems/`, baked and served from media/)

Six photogrammetry scans of carved poles for the totem park
(`tools/_totem_gen.js`; 2026-09-13). Declared in `tools/totem_table.py`,
baked by `tools/totem_prep.py` (the prop baker's runner pointed at this table)
and CUT by `tools/totem_lod.js` into `src/totems/` + `media/geo/totems/` +
`media/tex/totems/`. **These are the one library the pipeline decimates**, by
the user's ruling for this batch: a scan is 144-438k triangles a pole and the
detail is in its photograph, so what ships is a quadric cut to 12k with two
levels under it (3k past 20 m, 700 past 120 m), every surviving vertex, normal and uv the
scanner's own and the 1k map re-encoded but not remade. The delivered files
stay under `assets/totems/` unmodified, and the as-is bake is staged under
`bench/totems/` for the bench to compare against. All six arrive unit-less
at 1.9 m and are stood at a declared height (6-9 m).

**Sketchfab, CC-BY-4.0** (https://creativecommons.org/licenses/by/4.0/) —
attribution is a condition of the licence and must stay visible wherever
these are shown:

- `totem_claws` — **"Claws of the Cloud-Watcher - totem"** by Brian Trepanier
  (https://sketchfab.com/3d-models/claws-of-the-cloud-watcher-totem-6dfdd64d0fb1471fb9236126072235cd)
- `totem_eyes` — **"Eyes of the Skycaller - totem"** by Brian Trepanier
  (https://sketchfab.com/3d-models/eyes-of-the-skycaller-totem-467240b79a6547fea405e0bd1ba4e8be)
- `totem_flight` — **"Flight of the Linekeepers - totem"** by Brian Trepanier
  (https://sketchfab.com/3d-models/flight-of-the-linekeepers-totem-04953dee70e94df9bee97546943318c1)
- `totem_sentinel` — **"Sentinel of the Storm-Eyed Kin - totem"** by Brian Trepanier
  (https://sketchfab.com/3d-models/sentinel-of-the-storm-eyed-kin-totem-c68da9e155924fb8b6e7c02e0a3e8c8f)
- `totem_voice` — **"Voice of the Raven's Descent - totem"** by Brian Trepanier
  (https://sketchfab.com/3d-models/voice-of-the-ravens-descent-totem-44a80dd9dbb041838ba7c9f84a5c0171)
- `totem_wings` — **"Wings of the Silent Herald - totem"** by Brian Trepanier
  (https://sketchfab.com/3d-models/wings-of-the-silent-herald-totem-a2734e34adf64a65bba3ce591700e40c)

`totem_pole.glb` (**"Totem Pole"** by jfactory, CC-BY-4.0,
https://sketchfab.com/3d-models/totem-pole-a2b21162ea3f4630b78a4aff893d269e)
is not baked (G341.1): a one-sided scan whose back is a flat untextured
sheet.

Modifications made, as CC-BY asks to be indicated: a uniform scale on the six
Trepanier poles (unit-less exports stood at a declared height), a rigid
re-origin to the footprint's centre on the ground, mesh decimation to the
budgets above (quadric edge collapse; no vertex moved to a new position), and
the base-colour maps re-encoded at 1024 px JPEG.

## The October scenery (`assets/sceneryOctober/`, baked and served from media/)

Landmarks, ships, wrecks and a crowd for new locations (ASSETS-OCT, G2900-G2909, 2026-10-11).
Declared in `tools/scenery_table.py`; the licence and spec tables are
`futureDesigns/SCENERY-OCT-2026-10-11.md`. The raw scans are CUT and REPROJECTED by
`tools/scenery_prep.py` (Blender: a quadric cut to the row's budget, one clean atlas, the scan's
colour and relief baked onto it - the woodworking machines' route, G1240); the observatory, delivered
without a single map, is textured from the game's own house material library by
`tools/observatory_prep.py`; the modelled game assets (the fishing boat, the crowd, the Sky Rest's
author-cut scan) are AS-IS. `tools/scenery_kit.py` bakes them into `src/scenery/` + `media/geo/scenery/` +
`media/tex/scenery/`; `tools/prop_lod.js --kit scenery` cuts the far levels. Every model is modified
(scaled, cut, re-textured); the delivered files stay under `assets/sceneryOctober/` unmodified.

**Sketchfab, CC-BY-4.0** (https://creativecommons.org/licenses/by/4.0/) - attribution is a condition
of the licence and must stay visible wherever these are shown (`src/scenery/scenery_credits.json`
carries the same lines for the game's credits screen):

- `heating_plant` - **"Abandoned Heating Plant - Scan"** by illusoXR
  (https://sketchfab.com/3d-models/abandoned-heating-plant-scan-67ce905f1f9643ff8c5b31424467e9ec)
- `bunker` - **"Devil's Slide Bunker - Pacifica, CA"** by Azad Balabanian
  (https://sketchfab.com/3d-models/devils-slide-bunker-pacifica-ca-52982f5a24834be48dab4057d2df1c3d)
- `sky_rest` - **"Abandoned New Muroto Sky Rest resort, Japan"** by Raiz
  (https://sketchfab.com/3d-models/abandoned-new-muroto-sky-rest-resort-japan-14cbb0fa1a4d4be2af20c910e10beb0d)
- `observatory` - **"Tutor TV Observatory"** by Tommen
  (https://sketchfab.com/3d-models/tutor-tv-observatory-28a2c1ff61304e6eb36b6840b43e2fc1);
  textured with the game's own house material library (its CC0 sets, credited above)
- `alma_base`, `alma_fork`, `alma_dish` - **"Antena Alma / Modelo norteamericano."** by fundacionastromania
  (https://sketchfab.com/3d-models/antena-alma-modelo-norteamericano-84a46f3691c84cec97e3031033b482af)
- `ferry_merituuli` - **"Hailuoto car ferry L/A Merituuli"** by Snowsoup
  (https://sketchfab.com/3d-models/hailuoto-car-ferry-la-merituuli-6e3a4f3513bd4529854552b7afb0a7ac)
- `fishing_boat` - **"Boat Fishing"** by mortalityrexotable
  (https://sketchfab.com/3d-models/boat-fishing-1874f9a9e58a408d988f8a09771886a5)
- `starfighter` - **"F-104 G Starfighter"** by fhernand
  (https://sketchfab.com/3d-models/f-104-g-starfighter-5cdfee92623e4b59bc967be7537b1372)
- `loader_wreck` - **"Abandoned bulldozer"** by lebeden
  (https://sketchfab.com/3d-models/abandoned-bulldozer-3ee4f4ffb57e4a66a968dd3491e48711)
- `crowd_1` ... `crowd_6` - **"WIP - Lowpoly People - 2"** by Loïc Norgeot
  (https://sketchfab.com/3d-models/wip-lowpoly-people-2-4cf6f452719c4363bab5faddbc221391)

- the small hydro plants' switchyard (`utility/hydro powerhouse`, `tools/_navaid_gen.js`: one lattice takeoff mast and
  one small transformer cut out of the pack by `tools/hydro_prep.py`, decimated, worn in our own materials) -
  **"Substation"** by One80 Solar (https://sketchfab.com/3d-models/substation-8f4e54879b664104bece03d8e7236c15)

NOT SHIPPED: "Satellite \ radio telescope from VotV" (delivered in the same folder) - its file is an
extraction from the commercial game *Voices of the Void* (Unreal's own WorldGridMaterial in it), so its
Sketchfab CC BY label cannot stand; blocked, and dropped by the user (2026-10-11).

## The driveable cars (`assets/vehicles/driveable/`, baked and served from media/)

The first driveable car (ASSETS-OCT G2908, 2026-10-11): declared in `tools/car_table.py`, baked AS-IS by
`tools/car_prep.py` (the prop baker's runner) into `src/cars/` + `media/geo/cars/` + `media/tex/cars/`, the
parts split by node (body with its interior and glass, the wheels, the steering wheel, the lamp groups), the
whole car levelled 0.45 deg; its data sheet `src/cars/car_conquer.json` carries the credit line.

**Sketchfab, CC-BY-4.0** (https://creativecommons.org/licenses/by/4.0/) - attribution is a condition of the
licence and must stay visible wherever it is shown:

- `car_conquer_*` - **"Conquer '89 Pickup - Low poly model"** by Daniel Zhabotinsky
  (https://sketchfab.com/3d-models/conquer-89-pickup-low-poly-model-6c48c94be8974dc7a5932f697c0ba68f)

Candidates delivered beside it, not shipped yet: "Car Scene" by toivo (car #2, later), "Pickup Truck" by
00amza (a parked / traffic prop candidate), "Dirty car" by 3D Error 404 (dropped) - all CC-BY-4.0.

## The camping kit (`assets/camp/`, baked and served from media/)

The user's four tents (ASSETS-OCT G3145, 2026-10-13), the first assets through the pipeline's spine: declared
in `tools/camp_table.py`, baked AS-IS by `tools/camp_kit.py` (the prop baker's runner) into `src/camp/` +
`media/geo/camp/` + `media/tex/camp/`, their far levels cut by `tools/prop_lod.js --kit camp`, KTX2 twins
beside the maps; `src/camp/camp_credits.json` carries each line.

**Sketchfab, CC-BY-4.0** (https://creativecommons.org/licenses/by/4.0/) - attribution is a condition of the
licence and must stay visible wherever it is shown:

- `tent_hiking` - **"Hiking Tent"** by rileylane
  (https://sketchfab.com/3d-models/hiking-tent-441cd8395bf84bf9908375c35e07f809)
- `tent_frame` - **"Tent"** by alexxx_xarchenko
  (https://sketchfab.com/3d-models/tent-f6fef44f1e11487e8aec68123042cf03)
- `tent_big` - **"Tent"** by marsh_tt (https://sketchfab.com/3d-models/tent-e85539fc03a24eb3abc7cdb8699e52f2)
- `tent_small` - **"Tent"** by Tactical_Gamer
  (https://sketchfab.com/3d-models/tent-9006af5d7af4491dbb573fdddaf8b30b)

## The infrastructure kit (procedural, `tools/infra_gen.js`)

The high-voltage pylons (ASSETS-OCT G3140, 2026-10-13) - four lattice towers and a wooden 115 kV H-frame - are
written by `tools/infra_gen.js` from their dimensions: no source model, nothing to credit.

## The animals (`assets/animals/`, baked and served from media/)

Six rigged, animated animals for Jolene (2026-09-22): three land animals with
their own clip libraries, two whales and a gull. Declared in
`tools/animals_table.py`, baked by `tools/animal_prep.py` into
`src/animals/<key>_animal.js` + `media/geo/animals/` + `media/tex/animals/`,
and their static LEVELS cut by `tools/animal_lod.js` into
`src/animals/animals_lods.js` + `media/geo/animal_lod/`. GATE ANIMALS
(`tools/_animal_check.js`) holds the table against the payload.

**Sketchfab, CC-BY-4.0** (https://creativecommons.org/licenses/by/4.0/) —
attribution is a condition of the licence and must stay visible wherever
these are shown:

- `bear` — **"Realistic Animated Bear 3D Model"** by WildMesh 3D
  (https://skfb.ly/pwvXN) - 7 508 triangles, 37 joints, 81 delivered clips
- `elk` — **"Realistic Animated Elk 3D Model"** by WildMesh 3D
  (https://skfb.ly/pFGDA) - 7 886 triangles, 38 joints, 53 delivered clips
- `doe` — **"Realistic Animated Doe 3D Model"** by WildMesh 3D
  (https://skfb.ly/pKFFs) - 5 216 triangles, 38 joints, 55 delivered clips
- `bird` — **"Bird"** by Blender Artist
  (https://sketchfab.com/3d-models/bird-e93a906eb38343c4a14458a637136329)
  - 810 triangles, 435 vertices as the listing states: five gulls in one
  file, of which ONE is baked - 162 triangles a bird, 10 joints, one
  0.67 s flap
- `whale` — **"Blue Whale - Textured"** by Bohdan Lvov
  (https://skfb.ly/67RFV) - 2 424 triangles, 24 joints, one swim loop
- `orca` — **"Killer Whale"** by Trouvaille
  (https://skfb.ly/6SI7C) - 3 072 triangles, 12 joints, one swim loop

Modifications made, as CC-BY asks to be indicated: a uniform scale per animal
(each export arrives in its own unit; the baker measures the rest mesh and
scales it to a declared real length - a bear at 2.20 m, a blue whale at 25 m),
the delivered clips resampled onto a uniform grid at 10-24 fps with the root's
travel extracted so the game drives the world position, mesh decimation for
the levels only (quadric edge collapse on a posed copy; no vertex moved to a
new position, the base mesh untouched), the base-colour and normal maps
re-encoded at 1024 px, and for the gull the selection of ONE of the five birds
the file holds. No geometry of any delivered mesh was edited.

## Design-tile silhouettes (the birth flow)

- **What**: the inline SVG silhouettes and glyphs on the macro-row tiles
  (`tools/_cage_design.js` — side/front/top-view builders plus the engine,
  gear and scheme glyphs). The section, planform and tip thumbnails are
  GENERATED from the build functions and are not artwork.
- **Licence**: own work. No third-party attribution applies; no icon set was
  imported (deliberately — see the standing footer gap noted above).

Note: this repository has no top-level LICENSE file; the statements above
apply to the PA-18, the C172, the hangar props and their derivatives only.

## Rigged characters (the crew models, G204)

- **What**: the skinned characters the crew layer can seat in place of the
  ATD-01 dummy — `Ch42` so far (`tools/chars_table.py` is the declared list;
  `src/chars/<key>_char.js` + `media/geo/chars/`, `media/tex/chars/`).
- **Source**: Adobe Mixamo (mixamo.com) characters, downloaded as FBX
  ("nonPBR" texture set: diffuse, normal, specular, glossiness).
- **Licence**: the Mixamo terms — royalty-free use of the characters within a
  project, including a published web page; the raw assets are NOT
  redistributed as such (`assets/chars/` is gitignored; what ships is the
  baked payload the game needs).
- **Imported as-is**: Blender headless converts FBX to GLB
  (`tools/fbx_to_glb.py`), `tools/char_prep.py` bakes every primitive, every
  vertex (float32) and the author's PNG textures byte-exact. Nothing is
  decimated or re-encoded; the spec/gloss maps ride along but are not used as
  roughness (a glossiness map is the inverse of one).
- **Clips (G205)**: "Sitting Idle" and "Piloting" animations by Adobe Mixamo
  (mixamo.com), Mixamo licence; baked as sampled joint rotations
  (`src/chars/*_anim.js`, `media/geo/chars/anim_*.bin`). Ch20 is the preview
  character those downloads carry, imported like the others.
- **The passengers (G2970, G3617, G3619)**: the crowd's cast, Adobe Mixamo
  characters Ch26 (Elizabeth), Ch06 (James), Ch27 (Martha), Ch31 (Leonard),
  Ch28 (David), Ch08 (Adam), Ch37 (Jody), Ch21 (Kate) and Ch17 (Pete), and
  the clips "Walking", "Neutral Idle", "Look Around", "Texting While
  Standing", "Talking On A Cell Phone", "Standing W_Briefcase Idle", "Happy
  Idle", "Sad Idle", "Swatting Bugs" and "Pacing And Talking On A Phone",
  by Adobe Mixamo (mixamo.com), Mixamo licence; imported as-is like the crew
  (`tools/chars_table.py` CAST / CROWD_CLIPS, lazy media files named by
  `src/chars/crowd_pack.json`).

## Trees, billboards and terrain (`assets/treesRaw/`, W0a — candidates)

The tree ladder's near asset (`futureDesigns/WORLD-V2.md` §8.3 R1) and the
layers around it. CANDIDATES under evaluation on `tools/_trees.html`; none has
been baked into `media/` and none ships yet. Written now rather than at the
bake, so a chosen asset arrives already attributed.

`assets/*` is gitignored — LOCAL INPUTS, re-fetched from the listings below.
What ships is the baked payload. Assets set aside live in
`assets/treesRaw/_dismissed/`; nothing was deleted.

Author, licence and source are **read from each file's own `asset.extras`
block** by `tools/tree_inspect.js`, never transcribed — the same provenance
route the Cessna 172SP uses above. That tool also CLASSIFIES the licence: a
file whose licence forbids redistribution is dismissed rather than kept.

FOUR KINDS: tree, shrub, billboard, terrain. A BILLBOARD is a tree too — one
already drawn as a card — and the two coexist in the world; it keeps its own
kind only so the ladder can tell which rung an asset already is. A ROCK is
part of the GROUND, so the rock layer belongs to the terrain. TERRAIN is
everything that is not a plant, and it is kept in its own coordinates because
it is the surface the trees are scattered onto.

The `leaves H S L` figure is MEASURED, not judged: the alpha-weighted mean of
every cutout texture a collection carries, over the pixels its alpha test
keeps. `tools/_trees_tuning.json` holds those measurements and the correction
that equalises them.


### THE MIX (near and medium views, settled 2026-09-09)

Six collections carry the near and medium stand. The rest stay on disk,
measured and loadable, at `proportion: 0` — the scatter plants none of them
until somebody raises the dial. `pine_trees_pack_lowpoly_game_ready_lods` is
out of the near mix but is still the ONLY collection shipping a real LOD chain
and billboards, so it remains the candidate for the far tier.

| collection | hue | sat | light | bark | alpha | size | sink | share |
|---|---|---|---|---|---|---|---|---|
| `cedar_tree` | 0.03 | 1 | 0.59 | 1 | 0.4 | 1 | 2 m | **14%** |
| `fir_tree_georgeous` | 0.06 | 1 | 0.43 | 1 | 0.4 | 1 | 1.5 m | **14%** |
| `larch_tree` | 0.03 | 0.48 | 0.61 | 1 | 0.4 | 1 | 2 m | **14%** |
| `spruce_tree` | -0.01 | 1.1 | 0.54 | 1 | 0.35 | 1.08 | 0.5 m | **14%** |
| `mountain_trees` | -0.13 | 0.68 | 1.1 | 0.38 | 0.4 | 0.64 | 0 m | **1%** |
| `realistic_fir_trees_pack_lods_gameready` | 0.08 | 0.47 | 1.3 | 1 | 0.4 | 1.7 | 0 m | **41%** |

Every value is per COLLECTION and applies to its LEAF materials, except
`bark` (trunk lightness only) and `size` / `sink` (geometry). The full set,
with the measurements it was derived from, is `tools/_trees_tuning.json`.

### Sketchfab — CC-BY 4.0 (attribution required, may ship)

- **Cedar tree** — `cedar_tree.glb`
  - author: Georgeous (https://sketchfab.com/intice184)
  - licence: CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)
  - source: https://sketchfab.com/3d-models/cedar-tree-adf5bdebd05340659dae92219a63f62d
  - 1 tree · 20,695 tris · tallest 17.4 m · leaves **82° 17% 25%**

- **Fir tree** — `fir_tree_georgeous.glb`
  - author: Georgeous (https://sketchfab.com/intice184)
  - licence: CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)
  - source: https://sketchfab.com/3d-models/fir-tree-0965de5def1342cd8b8b1a0fa5643e27
  - 1 tree · 7,784 tris · tallest 13.4 m · leaves **98° 11% 38%**

- **Larch tree** — `larch_tree.glb`
  - author: Georgeous (https://sketchfab.com/intice184)
  - licence: CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)
  - source: https://sketchfab.com/3d-models/larch-tree-d027dae8c92544d79b946edcea98deca
  - 1 tree · 12,201 tris · tallest 19.2 m · leaves **79° 34% 30%**

- **Low Poly Forest Tree Pack** — `low_poly_forest_tree_pack.glb`
  - author: 99.Miles (https://sketchfab.com/99.Miles)
  - licence: CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)
  - source: https://sketchfab.com/3d-models/low-poly-forest-tree-pack-5ff5a51e74324845a4e4905f182dfb2b
  - 4 trees, 13 billboards, 9 terrain pieces · 3,747 tris · tallest 25.4 m · leaves **63° 21% 22%**

- **Mountain Trees** — `mountain_trees.glb`
  - author: Jagobo (https://sketchfab.com/Jagobo)
  - licence: CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)
  - source: https://sketchfab.com/3d-models/mountain-trees-b914384f931d4b3585bd4f0bf48f0da3
  - 8 trees, 2 terrain pieces · 168,967 tris · tallest 53.8 m · leaves **66° 24% 39%**

- **Pine tree** — `pine_tree_georgeous.glb`
  - author: Georgeous (https://sketchfab.com/intice184)
  - licence: CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)
  - source: https://sketchfab.com/3d-models/pine-tree-6c0ca146235e49529828136cd0cee63a
  - 1 tree · 20,517 tris · tallest 14.3 m · leaves **56° 25% 25%**

- **Pine trees pack (lowpoly, game ready, LODs)** — `pine_trees_pack_lowpoly_game_ready_lods.glb`
  - author: LOLIPOP (https://sketchfab.com/lolipop_1707)
  - licence: CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)
  - source: https://sketchfab.com/3d-models/pine-trees-pack-lowpoly-game-ready-lods-e1e9c07b8e2e445c943fec660beefba2
  - 12 trees, 3 shrubs, 4 terrain pieces · 127,813 tris · **12 shipped LOD chains** · tallest 31.8 m · leaves **75° 32% 35%**

- **Realistic Fir Trees Pack (LODS, gameready)** — `realistic_fir_trees_pack_lods_gameready.glb`
  - author: LOLIPOP (https://sketchfab.com/lolipop_1707)
  - licence: CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)
  - source: https://sketchfab.com/3d-models/realistic-fir-trees-pack-lods-gameready-f58e8b6d733e4b0586e5b7db847b89e7
  - 2 trees, 1 shrub · 36,973 tris · **2 shipped LOD chains** · tallest 9.3 m · leaves **91° 36% 23%**

- **Spruce tree** — `spruce_tree.glb`
  - author: Georgeous (https://sketchfab.com/intice184)
  - licence: CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)
  - source: https://sketchfab.com/3d-models/spruce-tree-7a5db417827244d98827459bce0cc944
  - 1 tree · 10,387 tris · tallest 17.4 m · leaves **64° 10% 34%**

- **[UPDATE] Dirt Road Through Forest** — `update_dirt_road_through_forest.glb`
  - author: 99.Miles (https://sketchfab.com/99.Miles)
  - licence: CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)
  - source: https://sketchfab.com/3d-models/update-dirt-road-through-forest-c4676cdf7715484382400ff63faffd45
  - 2 trees, 1 billboard, 24 terrain pieces · 341,109 tris
  - **welded by material** — 11,771 triangle islands across its tree meshes; a subject is one representative with its island count, because a scattered instance is randomly rotated and cannot be deduplicated

### Second batch (2026-09-15) — `assets/vegetation/`, candidates

The deciduous pack, the muskeg pines and the grass prototypes, under
evaluation on the same bench (`node tools/tree_inspect.js --credits=vegetation`
prints these rows). None baked yet. Three of the pine downloads are the same
model twice: `pine_tree (4)` is byte-identical to `(3)`, and `(2)` is
b4_cobra's re-upload of evolveduk's tree (`(5)`, which is also the
`treesRaw/_dismissed/pine_tree.glb` of W0a) — the attribution for that
geometry belongs to evolveduk.

- **Dry grass** — `vegetation/grass/dry_grass.glb`
  - author: Pixel-bit (https://sketchfab.com/Pixel-bit)
  - licence: CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)
  - source: https://sketchfab.com/3d-models/dry-grass-d1484537470441b999d37077aeb9b47a
  - 7 cover · 112 tris · tallest 0.9 m

- **Grass patches** — `vegetation/grass/grass_patches.glb`
  - author: DJMaesen (https://sketchfab.com/bumstrum)
  - licence: CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)
  - source: https://sketchfab.com/3d-models/grass-patches-6952780b80594a31aab2dedf7249a47a
  - 3 cover · 1,910 tris · tallest 129.5 m · **units: x0.0077 to a metre**

- **fern grass 02** — `vegetation/grass/fern_grass_02.glb` (the lake-shore reeds, `reed_marsh`; ASSETS wk44, 2026-10-24)
  - author: Digital screen official (https://sketchfab.com/ck212575)
  - licence: CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)
  - source: https://sketchfab.com/3d-models/fern-grass-02-93d1f6a261e24b8394d0ea41cf985ef9
  - 1 cover · 2,128 tris · bakes 0.019 m tall (a x0.001 wrapper): size 62 stands a 1.2 m clump

- **Realtime Grass** — `vegetation/grass/realtime_grass.glb`
  - author: mfhscoobydoo (https://sketchfab.com/mfhscoobydoo)
  - licence: CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)
  - source: https://sketchfab.com/3d-models/realtime-grass-07d38555cae844f7abdeace9d19c4777
  - 12 cover, 1 terrain piece · 14,120 tris · tallest 4.9 m

- **Simple grass chunks** — `vegetation/grass/simple_grass_chunks.glb`
  - author: 3dhdscan (https://sketchfab.com/3dhdscan)
  - licence: CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)
  - source: https://sketchfab.com/3d-models/simple-grass-chunks-eb4f6dc9d4e3455ea3435385faf58b60
  - 5 cover · 77,966 tris · tallest 0.8 m

- **Pine** — `vegetation/pine/pine.glb`
  - author: Lampi (https://sketchfab.com/lampilamp)
  - licence: CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)
  - source: https://sketchfab.com/3d-models/pine-0289b4ff919448c195cd4b8309ac6f34
  - 1 tree · 12,197 tris · tallest 10.9 m

- **pine_tree** — `vegetation/pine/pine_tree (2).glb`
  - author: b4_cobra (https://sketchfab.com/sultanbaddad3)
  - licence: CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)
  - source: https://sketchfab.com/3d-models/pine-tree-7409d6a0c54d44af927489936f71441c
  - 1 tree · 5,627 tris · tallest 5.3 m

- **Pine tree** — `vegetation/pine/pine_tree (3).glb`
  - author: Georgeous (https://sketchfab.com/intice184)
  - licence: CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)
  - source: https://sketchfab.com/3d-models/pine-tree-6c0ca146235e49529828136cd0cee63a
  - 1 tree · 20,517 tris · tallest 14.3 m

- **Pine tree** — `vegetation/pine/pine_tree (4).glb` — duplicate of `vegetation/pine/pine_tree (3).glb` (identical bytes)
  - author: Georgeous (https://sketchfab.com/intice184)
  - licence: CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)
  - source: https://sketchfab.com/3d-models/pine-tree-6c0ca146235e49529828136cd0cee63a
  - 1 tree · 20,517 tris · tallest 14.3 m

- **Pine Tree** — `vegetation/pine/pine_tree (5).glb` — duplicate of `vegetation/pine/pine_tree (2).glb` (same geometry, another export)
  - author: evolveduk (https://sketchfab.com/evolveduk)
  - licence: CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)
  - source: https://sketchfab.com/3d-models/pine-tree-d45218a3fab349e5b1de040f29e7b6f9
  - 1 tree · 5,627 tris · tallest 5.3 m

- **Various Forest Assets Pack** — `vegetation/treesNew/various_forest_assets_pack.glb`
  - author: Dari (https://sketchfab.com/dariiiii)
  - licence: CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)
  - source: https://sketchfab.com/3d-models/various-forest-assets-pack-cf138b8eb2d340cda643ed59f824989c
  - 24 trees, 3 shrubs, 7 terrain pieces · 130,487 tris · tallest 22.1 m
- **Free Rock Assets Pack** — `vegetation/rocks/free_rock_assets_pack.glb`
  - author: JonhGillessen (https://sketchfab.com/JonhGillessen)
  - licence: CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)
  - source: https://sketchfab.com/3d-models/free-rock-assets-pack-227f976b7675401e978858ddcb7fc0b1
  - use: the biomes' rocks (the tree bench, 2026-09-20) - half-buried boulders sized per biome
- **Poly Haven coast rock scans** — `vegetation/rocks/coast_land_rocks_02.glb`, `coast_land_rocks_03.glb`,
  `coast_land_rocks_04.glb`, `coast_rocks_05.glb`, `sand_rocks_small_01.glb`, `coast_rocks_03.glb`
  - author: Poly Haven (https://polyhaven.com) — the smugglers_cove collection
  - licence: CC0 (https://creativecommons.org/publicdomain/zero/1.0/)
  - source: https://polyhaven.com/a/<name> (the 1k gltf packs, fetched from api.polyhaven.com/files/<name>)
  - use: THE ROCKY SHORE (2026-09-22) - photoscanned foreshore strips and rock groups, decimated to 1 500 tris
    by tools/coast_rocks_prep.py (Blender), planted on `11 shingle` by the `shingle` mix, sunk to their own
    ground level and tilted to the terrain; the raw scans (300-1 300 k tris) stay under assets/coastRocks/

- **Poly Haven deadwood scans** — `vegetation/branches/dry_branches_medium_01.glb`,
  `dead_tree_trunk_02.glb`, `tree_stump_01.glb`
  - author: Poly Haven (https://polyhaven.com) · licence: CC0
  - use: THE DEADWOOD (2026-09-22, G496) - decimated to 900-1 200 tris by tools/coast_rocks_prep.py
    --group branches; planted with the user's own log and stick packs as the `debris` kind
- **Poly Haven cliff scans** — `vegetation/cliffs/coastal_cliff_02.glb`, `coastal_cliff_04.glb`,
  `namaqualand_cliff_02.glb`
  - author: Poly Haven (https://polyhaven.com) · licence: CC0
  - use: THE CLIFF TRIAL (2026-09-22) - 0.2-1.5 M triangles decimated to 8 000 each; 41 x 8.9 m,
    87 x 9.7 m and 20 x 6 m of real rock face

### Poly Haven — CC0 (may ship, no attribution required)

Offline-render trees, 1.5–17.2 M triangles each in a `.bin` of up to 900 MB.
NOT near-asset candidates; their place in §8.3's ladder is as the bake source
for the impostor atlas (R2) and the canopy shell (R3), and as the reference
for what the near asset should look like. **The licence is not in these
files** — CC0 is claimed from Poly Haven's site-wide licence, not from the
file. Confirm at the listing before any of these is baked.

- `assets/treesRaw/fir_sapling_medium_1k.gltf.zip` — 3 trees, tallest 8.8 m, 1,533,513 tris, 74.44 MB (70.72 MB geometry). Poly Haven, CC0 (unconfirmed in-file).

- `assets/treesRaw/fir_tree_01_1k.gltf.zip` — 3 trees, tallest 18.9 m, 6,982,937 tris, 464.78 MB (456.3 MB geometry). Poly Haven, CC0 (unconfirmed in-file).

- `assets/treesRaw/pine_sapling_medium_1k.gltf.zip` — 3 trees, tallest 11.5 m, 6,038,139 tris, 255.42 MB (251.28 MB geometry). Poly Haven, CC0 (unconfirmed in-file).

- `assets/treesRaw/pine_tree_01_1k.gltf.zip` — 3 trees, tallest 20.4 m, 17,182,252 tris, 913.74 MB (904.89 MB geometry). Poly Haven, CC0 (unconfirmed in-file).

### Dismissed

`assets/treesRaw/_dismissed/` — kept on disk, not inspected, never baked.
On LICENCE grounds (SKETCHFAB Standard, which forbids redistribution):
`the_landscape_is_a_forest_in_the_mountains.glb`, `grass.glb`.
By the author's choice: `fir_tree.glb`, `pine_tree.glb`,
`pine_tree_low-poly.glb`, `vegetation_set_pine.glb`, `low_poly_trees_free.glb`.

**Modifications intended**, as CC-BY asks to be indicated: none to the
geometry — the rule is IMPORT AS-IS, and where a pack ships an LOD chain that
chain is used rather than replaced. The changes are material-side and
transform-side only: foliage in `BLEND` converted to alpha test (`MASK`); a
per-collection hue / saturation / lightness / alpha correction on the LEAF
materials only, computed from measurement and recorded in
`tools/_trees_tuning.json` (bark and ground untouched); a unit-scale
correction for any export measured far from a real conifer's height; and
textures transcoded by the bake, as every other `*_prep` tool already does.

## The painted signs (`assets/billboards/`, G313)

The village's signs — the store's board, the roadside billboards — are the
user's own: generated by the user (ChatGPT image), delivered as sheets of
signs on a clear ground (`assets/billboards/signs_sheet_1.png`), cut by
`tools/sign_import.py` and baked by `tools/sign_prep.js` into
`media/tex/signs/`. Admiralty Air Taxi, Harbor Fuel & Bait, Kootz Landing
General Store, Tidal Cup Cafe, Bear Coast Tours, Sitka Spruce Lumber, North
Channel Motel, Tongass Marine Supply. No third-party licence applies.
The cabin shed's plank, "The Shed" (G3540), is the user's own too: one sign to
a file (`assets/billboards/The Shed - sign.png`), cut to its alpha by the same
`tools/sign_import.py` (its SINGLES table) and shipped as a 1024-wide webp.

## The world's data — Jolene Island (raw in `assets/island/raw/jolene/` (local, gitignored); SHIPPED as `media/world/jolene/`)

Jolene Island is Annette Island, Southeast Alaska, taken whole from public
data and renamed (`futureDesigns/ISLAND-ANNETTE.md`). **This section is that
asset's attribution.** The world ships since 2026-09-23: `tools/world_prep.js`
takes the seventeen layers the game reads out of the local bench bake, gzips
them under content-hashed names into `media/world/jolene/` (~35 MB), and names
every one in `src/core/world_packs.json`. The ~7 GB of raw USGS and ESA
downloads underneath remain local and gitignored — a build input, never
published; `tools/island_fetch.js` re-fetches them, listing by listing.

GATE WORLD checks that each source named below still has its line here, so a
layer cannot lose its credit quietly.

- **Elevation** — USGS 3DEP Alaska IFSAR 5 m DTM (GeoSAR, Fugro EarthData
  for USGS, 2012). **US federal public domain**; USGS asks for citation as a
  courtesy: *U.S. Geological Survey, 3D Elevation Program, Alaska IFSAR.*
  Also the IFSAR DSM and ORI (radar intensity) cells, same programme.
- **Land cover** — ESA WorldCover 10 m 2021 v200. **CC-BY 4.0.**
  Attribution: *© ESA WorldCover project 2021 / Contains modified Copernicus
  Sentinel data (2021) processed by ESA WorldCover consortium.*
- **Canopy height** — Meta / World Resources Institute global canopy height
  map (1 m, Tolan et al. 2024), tiles from the `dataforgood-fb-data` public
  bucket. **CC-BY 4.0.** Attribution: *Canopy height data © Meta and WRI
  (2024), CC BY 4.0.*
- **Macro tint** — USGS Landsat 8 Collection 2 Level-2 surface reflectance,
  scenes LC08_L2SP_055022_20220727 and LC08_L2SP_055021_20220727. **US
  federal public domain.** Courtesy: *Landsat-8 image courtesy of the U.S.
  Geological Survey.* The bytes were read through Microsoft's Planetary
  Computer mirror (a route, not a source).
- Modifications, as CC-BY asks to be indicated: cropped to the island, the
  neighbours drowned, resampled to 5/10 m on Alaska Albers, WorldCover's
  water overridden by the DEM's coast, the canopy decimated from 1 m, all
  layers used as masks and weights — never drawn as imagery.

## The island map's painting (`futureDesigns/game/map-mock/map_ai2.jpg`; SHIPPED as `media/map/jolene_art.<h8>.jpg`, G2324 MAP-SIMPLE)

The picture the MAP screen shows is **the user's own AI-generated painting of
the island** ("Vibrant Mountainous Island Map", 7 Oct 2026): the user made it
with an AI image generator from the game's own clean map bake (the HD bases,
`futureDesigns/game/map-mock/map_hd.js`), and ruled it in (GAME-2026-10-06.md
§R.2, "KEEP THE AI MAP"). It is the user's, made for this game; no third-party
artwork is in it beyond what the generator produced from that bake.
- Modifications: upscaled, then rubber-sheeted onto the real coastline
  (`futureDesigns/game/map-mock/rubbersheet.py`: per-block shifts matching its
  land mask to the bake's, smoothed, a bilinear remap; median drift 60 m) into
  the map's frame exactly (2167 x 2834 px at 12 m/px, x0 -11000, z0 -27000,
  north up). `tools/map_bake.js` ships those bytes as they are, named by their
  hash; GATE MAPBAKE holds its frame to the projection's.
- Its own painted runways are not used: the game draws every site, runway,
  place and wildlife hotspot over it from the projection and the island record.

## Sound (SOUND-2026-10-04; raw in `assets/audio/raw/` (local, gitignored); SHIPPED as `media/audio/`)

The design and the rules are in `futureDesigns/SOUND-2026-10-04.md` §1.4 and §7. What ships is **CC0** or
**CC-BY with a row here**; NC, ND, share-alike, AI-generated, GPL (FlightGear) and Sonniss files are never
shipped (this repository is public and served raw). Every shipped file has a row in `tools/audio/shipped.json`
(source URL, author, licence, the date its licence line was re-checked); GATE AUDIO fails a file without one.
Recordings used only as tuning references (real Cub / C172 / Rotax engines) stay local and are listed in the
local ledger, never shipped.

### The engine synthesiser (code — `src/viewer/audio/engine_worklet.js`, SND-ENGINE G1610)

The piston engine's voice is a PORT of two MIT-licensed programs (SOUND-2026-10-04
ruling s2): no recording ships, the sound is computed from the aeroplane.

- **engine-sound-generator** by **Antonio-R1** — the JavaScript AudioWorklet
  (`src/engine_sound_generator/engine_sound_generator_worklet.js` and
  `waveguide.js`) our worklet starts from: the cylinder / intake / exhaust /
  extractor waveguides, the straight pipe, the parallel-waveguide muffler and
  the outlet. https://github.com/Antonio-R1/engine-sound-generator —
  **MIT**, *Copyright (c) 2021-2022 Antonio-R1*.
- **enginesound** by **DasEtwas** — the Rust reference implementation
  Antonio-R1 ported: per-cylinder crank offsets and pipes, the valve and
  ignition functions, the waveguide soft limit, the DC filter and the seeded
  xorshift noise. https://github.com/DasEtwas/enginesound — **MIT**,
  *Copyright (c) 2020 DasEtwas*.
- Both after S. Baldan, S. Delle Monache et al., *"Physically informed car
  engine sound synthesis for virtual and augmented environments"*, SIVE
  workshop at IEEE VR 2015 (the model; cited, no code).
- MIT requires the copyright and permission notice in copies: both notices
  and the full MIT text are kept verbatim at the head of
  `src/viewer/audio/engine_worklet.js`, which also lists every change made in
  the port (sample-rate independence, per-instance parameters, the zero-mean
  crank noise, the reference's ignition phase, the two-stroke, allocation-free
  processing, and the flight-sim life: load, jitter, misfire, starter, catch,
  run-down, ticking, blower whistle).

### The propeller, turbine and electric voices (code — `src/viewer/audio/prop_worklet.js`, SND-PROP G1620)

Written for flyDiy: **no code is ported**, so there is no licence to carry. The methods it follows, cited:

- **L. Gutin**, *"On the sound field of a rotating propeller"* (1936; NACA TM 1195, 1948) — the steady-loading
  tones at m·B·Ω, their level through the Bessel factor J_mB(m·B·M·sin θ): why the levels rise with tip Mach and
  the roll-off flattens toward sonic.
- **R. Selfridge, D. Moffat and J. D. Reiss**, *"Physically derived sound synthesis model of a propeller"*, Audio
  Mostly 2017 (doi 10.1145/3123514.3123524) — the blade as compact sources along its span, each shedding at the
  Strouhal frequency of its own section speed (the broadband). The paper's full text was not reachable from the
  build box; the method is used as SOUND-2026-10-04 §1.2 summarises it.
- **Miller's backward recurrence** for J_n(x) (J. C. P. Miller, 1952; as described in *Numerical Recipes*
  §6.5) — the algorithm, written anew for the audio thread.
- **A. Farnell**, *Designing Sound* (MIT Press 2010), the jet-engine and motor practicals — the turbine's tone
  stack + roar and the electric motor's whine, as methods.
- The nominal numbers (the Rotax gearboxes' teeth, the PT6's Ng and stage blade counts, the motors' pole pairs
  and PWM rates) are declared in `src/viewer/audio/prop_config.js` as starting points for the ear (SND-TUNE).

### Music (candidates under review — the shipped list is written here when the user picks)

<!-- MUSIC:BEGIN (generated by tools/audio/music_credits.js from src/viewer/audio/music_catalogue.json - do not edit) -->
The music that ships (57 tracks):

- "Yet Again" by HoliznaCC0 (Public Domain Lofi) — CC0 — https://freemusicarchive.org/music/holiznacc0/public-domain-lofi/yet-again-lofi-peaceful/ (`media/audio/music/holiznacc0_yet_again.ae80f04f.mp3`; garage, welcome)
- "Break From Reality" by HoliznaCC0 (Public Domain Lofi) — CC0 — https://freemusicarchive.org/music/holiznacc0/public-domain-lofi/break-from-reality-lofi-peaceful-mp3/ (`media/audio/music/holiznacc0_break_from_reality.6cd41edd.mp3`; garage, welcome, cruise)
- "The Best Of Times" by HoliznaCC0 (Public Domain Lofi) — CC0 — https://freemusicarchive.org/music/holiznacc0/public-domain-lofi/the-best-of-times-lofi-relaxing-mp3/ (`media/audio/music/holiznacc0_the_best_of_times.4c1984ae.mp3`; garage)
- "Faded in the Sunlight" by HoliznaCC0 (Summer Air ( Lo-fi )) — CC0 — https://freemusicarchive.org/music/holiznacc0/summer-air-lo-fi/faded-in-the-sunlight/ (`media/audio/music/holiznacc0_faded_in_the_sunlight.4ce1349b.mp3`; garage, welcome)
- "Peaceful Drift" by HoliznaCC0 (Public Domain Lofi) — CC0 — https://freemusicarchive.org/music/holiznacc0/public-domain-lofi/peaceful-drift-lofi-nostalgic-calm/ (`media/audio/music/holiznacc0_peaceful_drift.55118944.mp3`; garage)
- "Ease into Night" by HoliznaCC0 (Public Domain Lofi) — CC0 — https://freemusicarchive.org/music/holiznacc0/public-domain-lofi/ease-into-night-lofi-relax-chill/ (`media/audio/music/holiznacc0_ease_into_night.32448511.mp3`; garage)
- "Washed Up" by HoliznaCC0 (OCEAN MEMORY ( Lo-fi Chill )) — CC0 — https://freemusicarchive.org/music/holiznacc0/ocean-memory-lo-fi-chill/washed-up/ (`media/audio/music/holiznacc0_washed_up.eca2e877.mp3`; garage)
- "Down Time" by HoliznaCC0 (Public Domain Lofi) — CC0 — https://freemusicarchive.org/music/holiznacc0/public-domain-lofi/down-time-lofi-peaceful-mp3/ (`media/audio/music/holiznacc0_down_time.c1f35243.mp3`; garage)
- "Ocean Breeze" by HoliznaCC0 (Public Domain Lofi) — CC0 — https://freemusicarchive.org/music/holiznacc0/public-domain-lofi/ocean-breeze-lofi-ukulele-peaceful-mp3/ (`media/audio/music/holiznacc0_ocean_breeze.1c28251e.mp3`; garage, cruise)
- "Traveling in your mind" by Loyalty Freak Music (TO CHILL AND STAY AWAKE) — CC0 — https://freemusicarchive.org/music/Loyalty_Freak_Music/TO_CHILL_AND_STAY_AWAKE/Loyalty_Freak_Music_-_TO_CHILL_AND_STAY_AWAKE_-_05_Traveling_in_your_mind/ (`media/audio/music/loyalty_freak_music_traveling_in_your_mind.993d471f.mp3`; cruise, welcome, garage)
- "Beach" by Loyalty Freak Music (MELODIES WITH A BEAT) — CC0 — https://freemusicarchive.org/music/Loyalty_Freak_Music/MELODIES_WITH_A_BEAT/Loyalty_Freak_Music_-_MELODIES_WITH_A_BEAT_-_08_Beach/ (`media/audio/music/loyalty_freak_music_beach.b048753f.mp3`; garage)
- "Kodama" by HoliznaCC0 (Nature Spirit) — CC0 — https://freemusicarchive.org/music/holiznacc0/nature-spirit/kodama/ (`media/audio/music/holiznacc0_kodama.566d47aa.mp3`; garage)
- "As Above So Below" by Ketsa — CC-BY 4.0 — https://freemusicarchive.org/music/Ketsa/soul-sighs/as-above-so-below-1/ (`media/audio/music/ketsa_as_above_so_below.89e379ac.mp3`; garage)
- "Time Runs Like The Thames" by Ketsa — CC-BY 4.0 — https://freemusicarchive.org/music/Ketsa/vintage-modernity/time-runs-like-the-thames/ (`media/audio/music/ketsa_time_runs_like_the_thames.6ff984d7.mp3`; garage)
- "Shreveport Stomp" by Jelly Roll Morton (1924) — Public domain — https://archive.org/details/shreveport-stomp-jelly-roll-morton-1924 (`media/audio/music/jelly_roll_morton_shreveport_stomp.e54398f1.mp3`; garage)
- "Wolverine Blues" by Benson Orchestra of Chicago (Jelly Roll Morton) (1923, Library of Congress National Jukebox) — Public domain — https://archive.org/details/loc-jukebox-67806-wolverine-blues (`media/audio/music/benson_orchestra_of_chicago_jelly_roll_morton_wolverine_blues.1d938bf6.mp3`; garage)
- "Generic Sloppy Dub" by Tommaso Croce — CC-BY 4.0 — https://freemusicarchive.org/music/Dilating_Times/backwards/generic-sloppy-dub/ (`media/audio/music/tommaso_croce_generic_sloppy_dub.9cc4f5ec.mp3`; garage, cruise)
- "Greenery" by 1000 Handz — CC-BY 4.0 — https://freemusicarchive.org/music/1000-handz/cc-by-free-to-use-chillstudylounge-instrumentals/greenery/ (`media/audio/music/1000_handz_greenery.6b82d1b4.mp3`; garage, cruise)
- "Return To Our Home" by Guided Levitation — CC-BY 4.0 — https://freemusicarchive.org/music/guided-levitation/eternal/return-to-our-home/ (`media/audio/music/guided_levitation_return_to_our_home.763873e2.mp3`; garage, cruise)
- "Calming Royalty Free Piano - "A Season of Change"" by Matthew C. Wright — CC-BY 4.0 — https://freemusicarchive.org/music/matthew-c-wright/slow-royalty-free-piano-away-for-autumn/calming-royalty-free-piano-a-season-of-change/ (`media/audio/music/matthew_c_wright_calming_royalty_free_piano_a_season_of_change.1228ba10.mp3`; garage, welcome)
- "Gentle Royalty Free Piano - "Autumn Sunshine"" by Matthew C. Wright — CC-BY 4.0 — https://freemusicarchive.org/music/matthew-c-wright/slow-royalty-free-piano-away-for-autumn/gentle-royalty-free-piano-autumn-sunshine/ (`media/audio/music/matthew_c_wright_gentle_royalty_free_piano_autumn_sunshine.cfc128af.mp3`; garage, welcome)
- "Gentle Royalty Free Piano - "Rustling"" by Matthew C. Wright — CC-BY 4.0 — https://freemusicarchive.org/music/matthew-c-wright/slow-royalty-free-piano-away-for-autumn/gentle-royalty-free-piano-rustling/ (`media/audio/music/matthew_c_wright_gentle_royalty_free_piano_rustling.3ea1a7a8.mp3`; garage, welcome)
- "Goldberg Variations, BWV 988: Variatio 13" by Kimiko Ishizaka (J. S. Bach) (The Open Goldberg Variations) — CC0 — https://archive.org/details/OpenGoldbergVariations (`media/audio/music/kimiko_ishizaka_j_s_bach_goldberg_variations_bwv_988_variatio_13.e46289fd.mp3`; garage, welcome)
- "Goldberg Variations, BWV 988: Variatio 19" by Kimiko Ishizaka (J. S. Bach) (The Open Goldberg Variations) — CC0 — https://archive.org/details/OpenGoldbergVariations (`media/audio/music/kimiko_ishizaka_j_s_bach_goldberg_variations_bwv_988_variatio_19.024a83f6.mp3`; garage, welcome)
- "Goldberg Variations, BWV 988: Variatio 24, Canone all'Ottava" by Kimiko Ishizaka (J. S. Bach) (The Open Goldberg Variations) — CC0 — https://archive.org/details/OpenGoldbergVariations (`media/audio/music/kimiko_ishizaka_j_s_bach_goldberg_variations_bwv_988_variatio_24_canone_a.38d27e77.mp3`; garage, welcome)
- "Goldberg Variations, BWV 988: Variatio 26" by Kimiko Ishizaka (J. S. Bach) (The Open Goldberg Variations) — CC0 — https://archive.org/details/OpenGoldbergVariations (`media/audio/music/kimiko_ishizaka_j_s_bach_goldberg_variations_bwv_988_variatio_26.cb2b4f50.mp3`; garage, welcome)
- "Goldberg Variations, BWV 988: Aria da capo" by Kimiko Ishizaka (J. S. Bach) (The Open Goldberg Variations) — CC0 — https://archive.org/details/OpenGoldbergVariations (`media/audio/music/kimiko_ishizaka_j_s_bach_goldberg_variations_bwv_988_aria_da_capo.b65c85c5.mp3`; garage, welcome)
- "Goldberg Variations, BWV 988: Aria" by Kimiko Ishizaka (J. S. Bach) (The Open Goldberg Variations) — CC0 — https://archive.org/details/OpenGoldbergVariations (`media/audio/music/kimiko_ishizaka_j_s_bach_goldberg_variations_bwv_988_aria.8a525c07.mp3`; garage, welcome)
- "Peaceful Royalty Free Guitar - "I'm Callin' Late"" by Matthew C. Wright — CC-BY 4.0 — https://freemusicarchive.org/music/matthew-c-wright/simple-royalty-free-guitar-endless-skyway/peaceful-royalty-free-guitar-im-callin-late/ (`media/audio/music/matthew_c_wright_peaceful_royalty_free_guitar_i_m_callin_late.73576f4b.mp3`; garage, cruise)
- "Ranchero" by Mr Smith — CC-BY 4.0 — https://freemusicarchive.org/music/mr-smith/synchromatic/ranchero/ (`media/audio/music/mr_smith_ranchero.03b7fda8.mp3`; garage, cruise)
- "Calming Royalty Free Guitar - "A Cloudy Life"" by Matthew C. Wright — CC-BY 4.0 — https://freemusicarchive.org/music/matthew-c-wright/simple-royalty-free-guitar-endless-skyway/calming-royalty-free-guitar-a-cloudy-life/ (`media/audio/music/matthew_c_wright_calming_royalty_free_guitar_a_cloudy_life.5400048e.mp3`; garage)
- "Ships" by Mr Smith — CC-BY 4.0 — https://freemusicarchive.org/music/mr-smith/a-new-roar/ships/ (`media/audio/music/mr_smith_ships.d2277b62.mp3`; garage, cruise)
- "Quidi Vidi" by Mr Smith — CC-BY 4.0 — https://freemusicarchive.org/music/mr-smith/kerplunk/quidi-vidi/ (`media/audio/music/mr_smith_quidi_vidi.94325e9a.mp3`; garage, cruise)
- "In the Mist" by Mr Smith — CC-BY 4.0 — https://freemusicarchive.org/music/mr-smith/kerplunk/in-the-mist/ (`media/audio/music/mr_smith_in_the_mist.4ca7d4da.mp3`; garage, cruise)
- "Whispers of the Glen" by Maarten Schellekens — CC0 — https://freemusicarchive.org/music/maarten-schellekens/public-domain-1/whispers-of-the-glen/ (`media/audio/music/maarten_schellekens_whispers_of_the_glen.a0af8efe.mp3`; garage, cruise)
- "Ghostman Blues, part 1" by Daniel William Lawrence (Ghostman Blues - Full Album (Traditional, Instrumental Blues)) — CC0 — https://freemusicarchive.org/music/daniel-william-lawrence/ghostman-blues-full-album-traditional-instrumental-blues/ghostman-blues-full-album-traditional-instrumental-blues-album/ (`media/audio/music/daniel_william_lawrence_ghostman_blues_full_album_part_1.cc7cdbdd.mp3`; garage)
- "Ghostman Blues, part 3" by Daniel William Lawrence (Ghostman Blues - Full Album (Traditional, Instrumental Blues)) — CC0 — https://freemusicarchive.org/music/daniel-william-lawrence/ghostman-blues-full-album-traditional-instrumental-blues/ghostman-blues-full-album-traditional-instrumental-blues-album/ (`media/audio/music/daniel_william_lawrence_ghostman_blues_full_album_part_3.0ee810e4.mp3`; garage)
- "A Land of Corn and Wine, part 2" by Daniel William Lawrence (A Land of Corn and Wine) — CC0 — https://freemusicarchive.org/music/daniel-william-lawrence/a-land-of-corn-and-wine/a-land-of-corn-and-wine-traditional-instrumental-blues-full-album/ (`media/audio/music/daniel_william_lawrence_a_land_of_corn_and_wine_part_2.1a3e2a6e.mp3`; garage)
- "Time falls like Autumn Leaves" by Ketsa — CC-BY 4.0 — https://freemusicarchive.org/music/Ketsa/soul-sighs/time-falls-like-autumn-leaves/ (`media/audio/music/ketsa_time_falls_like_autumn_leaves.0b326725.mp3`; garage, cruise)
- "Neighbor" by 1000 Handz — CC-BY 4.0 — https://freemusicarchive.org/music/1000-handz/cc-by-free-to-use-chillstudylounge-instrumentals/neighbor/ (`media/audio/music/1000_handz_neighbor.194f378e.mp3`; garage, cruise)
- "Busted Tape" by 1000 Handz — CC-BY 4.0 — https://freemusicarchive.org/music/1000-handz/cc-by-free-to-use-chillstudylounge-instrumentals/busted-tape/ (`media/audio/music/1000_handz_busted_tape.8ac88609.mp3`; garage)
- "Beloved" by Pamela Yuen — CC-BY 4.0 — https://freemusicarchive.org/music/pamela-yuen/ambient-music-1/beloved-1/ (`media/audio/music/pamela_yuen_beloved.95635664.mp3`; garage, cruise)
- "The Newfie" by Mr Smith — CC-BY 4.0 — https://freemusicarchive.org/music/mr-smith/a-new-roar/the-newfie/ (`media/audio/music/mr_smith_the_newfie.010088ef.mp3`; garage, cruise)
- "Da Rock" by Mr Smith — CC-BY 4.0 — https://freemusicarchive.org/music/mr-smith/a-new-roar/da-rock/ (`media/audio/music/mr_smith_da_rock.f15eeafe.mp3`; garage, cruise)
- "NFLD" by Mr Smith — CC-BY 4.0 — https://freemusicarchive.org/music/mr-smith/a-new-roar/nfld/ (`media/audio/music/mr_smith_nfld.ba344a97.mp3`; garage, cruise)
- "The Newfie Pt 2" by Mr Smith — CC-BY 4.0 — https://freemusicarchive.org/music/mr-smith/kerplunk/the-newfie-pt-2/ (`media/audio/music/mr_smith_the_newfie_pt_2.6d0e2be2.mp3`; garage, cruise)
- "Sun Glitter" by Mr Smith — CC-BY 4.0 — https://freemusicarchive.org/music/mr-smith/kerplunk/sun-glitter/ (`media/audio/music/mr_smith_sun_glitter.0a050709.mp3`; garage, cruise)
- "Birchy Nap" by Mr Smith — CC-BY 4.0 — https://freemusicarchive.org/music/mr-smith/kerplunk/birchy-nap/ (`media/audio/music/mr_smith_birchy_nap.e91e17e6.mp3`; garage, cruise)
- "Quiet Royalty Free Guitar - "Brown Hair and Chacos"" by Matthew C. Wright — CC-BY 4.0 — https://freemusicarchive.org/music/matthew-c-wright/simple-royalty-free-guitar-endless-skyway/quiet-royalty-free-guitar-brown-hair-and-chacos/ (`media/audio/music/matthew_c_wright_quiet_royalty_free_guitar_brown_hair_and_chacos.53071383.mp3`; garage, cruise)
- "Slow Royalty Free Guitar - "How About Forever"" by Matthew C. Wright — CC-BY 4.0 — https://freemusicarchive.org/music/matthew-c-wright/simple-royalty-free-guitar-endless-skyway/slow-royalty-free-guitar-how-about-forever/ (`media/audio/music/matthew_c_wright_slow_royalty_free_guitar_how_about_forever.19ea0bdb.mp3`; garage, cruise)
- "Relaxing Royalty Free Guitar - "Just a Flight Away"" by Matthew C. Wright — CC-BY 4.0 — https://freemusicarchive.org/music/matthew-c-wright/simple-royalty-free-guitar-endless-skyway/relaxing-royalty-free-guitar-just-a-flight-away/ (`media/audio/music/matthew_c_wright_relaxing_royalty_free_guitar_just_a_flight_away.b39b38a7.mp3`; garage, cruise)
- "Peaceful Royalty Free Guitar - "Montana"" by Matthew C. Wright — CC-BY 4.0 — https://freemusicarchive.org/music/matthew-c-wright/simple-royalty-free-guitar-endless-skyway/peaceful-royalty-free-guitar-montana/ (`media/audio/music/matthew_c_wright_peaceful_royalty_free_guitar_montana.ac8ceebf.mp3`; garage, cruise)
- "Soothing Royalty Free Guitar - "Old Steel"" by Matthew C. Wright — CC-BY 4.0 — https://freemusicarchive.org/music/matthew-c-wright/simple-royalty-free-guitar-endless-skyway/soothing-royalty-free-guitar-old-steel/ (`media/audio/music/matthew_c_wright_soothing_royalty_free_guitar_old_steel.a75dce3f.mp3`; garage, cruise)
- "Relaxing Royalty Free Guitar - "So Proud of You"" by Matthew C. Wright — CC-BY 4.0 — https://freemusicarchive.org/music/matthew-c-wright/simple-royalty-free-guitar-endless-skyway/relaxing-royalty-free-guitar-so-proud-of-you/ (`media/audio/music/matthew_c_wright_relaxing_royalty_free_guitar_so_proud_of_you.dd50ab59.mp3`; garage, cruise)
- "Quiet Royalty Free Guitar - "This Here House"" by Matthew C. Wright — CC-BY 4.0 — https://freemusicarchive.org/music/matthew-c-wright/simple-royalty-free-guitar-endless-skyway/quiet-royalty-free-guitar-this-here-house/ (`media/audio/music/matthew_c_wright_quiet_royalty_free_guitar_this_here_house.560c1a4a.mp3`; garage, cruise)
- "Calming Royalty Free Guitar - "Time to Let Go"" by Matthew C. Wright — CC-BY 4.0 — https://freemusicarchive.org/music/matthew-c-wright/simple-royalty-free-guitar-endless-skyway/calming-royalty-free-guitar-time-to-let-go/ (`media/audio/music/matthew_c_wright_calming_royalty_free_guitar_time_to_let_go.c14ebc99.mp3`; garage, cruise)
- "Simple Royalty Free Guitar - "Village on the Lake"" by Matthew C. Wright — CC-BY 4.0 — https://freemusicarchive.org/music/matthew-c-wright/simple-royalty-free-guitar-endless-skyway/simple-royalty-free-guitar-village-on-the-lake/ (`media/audio/music/matthew_c_wright_simple_royalty_free_guitar_village_on_the_lake.b92784aa.mp3`; garage, cruise)

<!-- MUSIC:END -->

The story's opening (G3380 STORY-INTRO, the user's pick of 19 Oct; not on the radio - played once, by a New career's
cinematic, named by `src/viewer/story_intro.js`):

- "Sunset Plains" by Yoiyami — CC0 (licence read on its page on 2026-10-19:
  http://creativecommons.org/publicdomain/zero/1.0/) — https://opengameart.org/content/sunset-plains
  (`media/audio/music/yoiyami_sunset_plains_intro.cfae36cd.ogg`: the first 40 s of the 330 s WAV, a 3 s fade-out at its
  end, Ogg Vorbis 48 kHz stereo ~96 kbps, 480 KB)

The candidates the user picks from (the listening board): all from the **Free Music Archive**, each album's licence line read on its page on 2026-10-04 and each
track's re-checked at download:

- **HoliznaCC0** (https://freemusicarchive.org/music/holiznacc0/) — *Public Domain Lofi*, *Ocean Memory*,
  *Summer Air*, *Spring Woke Me Up*, *Lullabies For The End Of The World*, *Nature Spirit*, *We Drove All
  Night*. **CC0 1.0.**
- **Monplaisir** (https://freemusicarchive.org/music/Monplaisir/) — *Sur Tout Le Trajet*, *Unraveling
  Chords*, *American Dreams Soundtrack*. **CC0 1.0.**
- **Loyalty Freak Music** (https://freemusicarchive.org/music/Loyalty_Freak_Music/) — *To Chill And Stay
  Awake*, *Minimal Ambient Bounce*, *Melodies With A Beat*. **CC0 1.0.**
- **Komiku** (https://freemusicarchive.org/music/Komiku/) — *It's time for adventure !*, *Tale on the Late*,
  *Captain Glouglou's Incredible Week Soundtrack*. **CC0 1.0.**
  (Monplaisir, Loyalty Freak Music and Komiku are aliases of the French musician Rrrrrose Azerty.)

CC0 asks for nothing; the artists are credited here and on the game's credits screen because they should be.

### Recorded sounds (`media/audio/sfx/`)

From **freesound.org**, searched with the **Creative Commons 0** filter; each sound's licence re-checked on its
own page before download, chosen by the user on the listening board (three gap fills by the Sound Coordinator are
marked). Processing, for the record: mixed to mono, high-passed, cut (a bed to its steadiest 32 s, a loop to 10 s, a
shot to its event), levelled, MP3-encoded (`tools/audio/prep_sfx.js`). CC0 asks for nothing; every author is named.

<!-- SFX:BEGIN (generated by tools/audio/prep_sfx.js from tools/audio/sfx_selection_v1.json - do not edit) -->
- `amb.forest.day` — *Rocky Mountain Outdoors:  wind and birds* by **petebuchwald** (freesound #288899, https://freesound.org/people/petebuchwald/sounds/288899/), CC0 1.0
- `amb.forest.night` — *Night Crickets Back Porch.aiff* by **hdfreema** (freesound #333221, https://freesound.org/people/hdfreema/sounds/333221/), CC0 1.0
- `amb.wind.light` — *Wind blowing in an antenna on the High Atlas mountain (Morocco).* by **felix.blume** (freesound #160469, https://freesound.org/people/felix.blume/sounds/160469/), CC0 1.0
- `amb.wind.clear` — *Wind blowing into some cactus spine, on the top of the mountain, in the desert of Atacama (Chile).* by **felix.blume** (freesound #156414, https://freesound.org/people/felix.blume/sounds/156414/), CC0 1.0
- `amb.wind.mountain` — *Wind singing in the mountain, some night cricket in background* by **felix.blume** (freesound #165526, https://freesound.org/people/felix.blume/sounds/165526/), CC0 1.0
- `amb.wind.storm` — *Wind howling in an electric transformer box on the High Atlas mountain (Morocco).* by **felix.blume** (freesound #157280, https://freesound.org/people/felix.blume/sounds/157280/), CC0 1.0
- `amb.shore.surf` — *Ocean waves crushing on the chilean shore. * by **felix.blume** (freesound #155641, https://freesound.org/people/felix.blume/sounds/155641/), CC0 1.0
- `amb.shore.rocks` — *Ocean wave crushing into the rocks. Aquatic Sound.* by **felix.blume** (freesound #155895, https://freesound.org/people/felix.blume/sounds/155895/), CC0 1.0
- `amb.lake.near` — *SummerLakeCampingMay.wav* by **kvgarlic** (freesound #135046, https://freesound.org/people/kvgarlic/sounds/135046/), CC0 1.0
- `amb.lake.lap` — *wave loop 1.wav* by **klangfabrik** (freesound #428088, https://freesound.org/people/klangfabrik/sounds/428088/), CC0 1.0
- `amb.stream` — *Creek - Moderate Flow* by **easy_thunder** (freesound #264180, https://freesound.org/people/easy_thunder/sounds/264180/), CC0 1.0
- `amb.harbour` — *Rusty old boat.wav* by **Berwitz** (freesound #339440, https://freesound.org/people/Berwitz/sounds/339440/), CC0 1.0
- `amb.village` — *Quiet-UK-Suburban-Seaside-Town-Light-Rain-Distant-Thunder_StereoNOS-96000.wav* by **Sonicquinn** (freesound #435819, https://freesound.org/people/Sonicquinn/sounds/435819/), CC0 1.0
- `amb.airfield` — *llegada coches.wav* by **Soojay** (freesound #319102, https://freesound.org/people/Soojay/sounds/319102/), CC0 1.0
- `amb.hangar` — *Roomtone Warehouse Fans Vents Large* by **leonelmail** (freesound #427861, https://freesound.org/people/leonelmail/sounds/427861/), CC0 1.0
- `amb.rain.roof` — *dribbling rain (snow melt from roof) [4]* by **pillonoise** (freesound #329578, https://freesound.org/people/pillonoise/sounds/329578/), CC0 1.0
- `amb.frogs.night` — *Toads and frogs are singing at night in the pond, in the center of the small village of Diafarabe, on the Niger river. (Africa, Mali)* by **felix.blume** (freesound #135561, https://freesound.org/people/felix.blume/sounds/135561/), CC0 1.0
- `amb.loons` — *loonsnippets.ogg* by **stackpool** (freesound #39339, https://freesound.org/people/stackpool/sounds/39339/), CC0 1.0
- `amb.meadow` — *summer meadow with wind* by **Garuda1982** (freesound #639459, https://freesound.org/people/Garuda1982/sounds/639459/), CC0 1.0 — coordinator's gap fill
- `bird.eagle` — *Eagle Cry.wav* by **kaydinhamby** (freesound #381200, https://freesound.org/people/kaydinhamby/sounds/381200/), CC0 1.0
- `bird.eagle` — *The Eagle Has Landed* by **jjwallace** (freesound #392212, https://freesound.org/people/jjwallace/sounds/392212/), CC0 1.0
- `bird.gull` — *seagull 2 fx.wav* by **Snapper4298** (freesound #166710, https://freesound.org/people/Snapper4298/sounds/166710/), CC0 1.0
- `bird.crow` — *U.S. National Park Service - American Crow.flac* by **qubodup** (freesound #182090, https://freesound.org/people/qubodup/sounds/182090/), CC0 1.0
- `bird.owl` — *Owl Hoot* by **Breviceps** (freesound #465697, https://freesound.org/people/Breviceps/sounds/465697/), CC0 1.0 — coordinator's gap fill
- `dog` — *Dogs_Barking.aif* by **ikbenraar** (freesound #160366, https://freesound.org/people/ikbenraar/sounds/160366/), CC0 1.0
- `gnd.gravel` — *Tires on Gravel Road 1* by **OBXJohn** (freesound #251661, https://freesound.org/people/OBXJohn/sounds/251661/), CC0 1.0
- `mech.creak` — *Metal Creak 4.wav* by **ingudios** (freesound #119468, https://freesound.org/people/ingudios/sounds/119468/), CC0 1.0
- `mech.creak` — *Long Metal Creak* by **LoafDV** (freesound #238289, https://freesound.org/people/LoafDV/sounds/238289/), CC0 1.0
- `mech.door` — *CAR DOOR CLOSING FROM INSIDE.wav* by **metrostock99** (freesound #345066, https://freesound.org/people/metrostock99/sounds/345066/), CC0 1.0
- `mech.switch` — *light switch flick on off* by **dr19** (freesound #361371, https://freesound.org/people/dr19/sounds/361371/), CC0 1.0
- `mech.switch` — *Toggle Switch* by **pillwave** (freesound #423957, https://freesound.org/people/pillwave/sounds/423957/), CC0 1.0
- `water.drip` — *Two_Drips_001.wav* by **jamesabels** (freesound #166986, https://freesound.org/people/jamesabels/sounds/166986/), CC0 1.0
- `ui.click` — *Soft UI Button Click* by **Jummit** (freesound #528561, https://freesound.org/people/Jummit/sounds/528561/), CC0 1.0 — coordinator's gap fill
- `vehicle.pickup` — *truck pickup pass slow gravel crunchy snow.flac* by **kyles** (freesound #450227, https://freesound.org/people/kyles/sounds/450227/), CC0 1.0
- `amb.rain.outside` — *Forest, light rain.wav* by **Anya_Media** (freesound #523391, https://freesound.org/people/Anya_Media/sounds/523391/), CC0 1.0 — coordinator's gap fill
- `amb.birds.open` — *Birds Ambience Atmosphere early morning field slight breeze.wav* by **WavJunction.com** (freesound #456766, https://freesound.org/people/WavJunction.com/sounds/456766/), CC0 1.0 — coordinator's gap fill
- `amb.lake.shore` — *Gentle small waves lapping on shore.wav* by **Alex_hears_things** (freesound #352356, https://freesound.org/people/Alex_hears_things/sounds/352356/), CC0 1.0 — coordinator's gap fill
- `amb.sea.open` — *sailboat underway.wav* by **canoeCG** (freesound #460061, https://freesound.org/people/canoeCG/sounds/460061/), CC0 1.0 — coordinator's gap fill
- `bird.loon` — *loonsnippets.ogg* by **stackpool** (freesound #39339, https://freesound.org/people/stackpool/sounds/39339/), CC0 1.0 — coordinator's gap fill
- `tram.bell` — *11-3 Tram bell* by **16HPanskaWillheimova_Sara** (freesound #497561, https://freesound.org/people/16HPanskaWillheimova_Sara/sounds/497561/), CC0 1.0 — coordinator's gap fill
- `tram.hum` — *Funicular cable car.wav* by **BonnyOrbit** (freesound #442493, https://freesound.org/people/BonnyOrbit/sounds/442493/), CC0 1.0 — coordinator's gap fill
- `boat.idle` — *outboard motor boat idle or slow rattly4 pass slow left to right recorded from shore.flac* by **kyles** (freesound #637743, https://freesound.org/people/kyles/sounds/637743/), CC0 1.0 — coordinator's gap fill
- `bird.crow` — *Crow Caw* by **Jofae** (freesound #361470, https://freesound.org/people/Jofae/sounds/361470/), CC0 1.0 — coordinator's gap fill
- `bird.crow` — *crow.wav* by **nigelcoop** (freesound #75162, https://freesound.org/people/nigelcoop/sounds/75162/), CC0 1.0 — coordinator's gap fill
- `bird.gull` — *Seagull single call* by **steaq** (freesound #263786, https://freesound.org/people/steaq/sounds/263786/), CC0 1.0 — coordinator's gap fill
- `bird.gull` — *Gull.wav* by **nigelcoop** (freesound #73497, https://freesound.org/people/nigelcoop/sounds/73497/), CC0 1.0 — coordinator's gap fill
- `animal.bear` — *Grizzly bear vocalizations* by **National Park Service (Yellowstone)** (https://www.nps.gov/subjects/bears/sounds.htm), public domain (a US National Park Service recording) — coordinator's gap fill
- `animal.bear` — *Grizzly bear vocalizations* by **National Park Service (Yellowstone)** (https://www.nps.gov/subjects/bears/sounds.htm), public domain (a US National Park Service recording) — coordinator's gap fill
- `animal.bear` — *Grizzly bear* by **National Park Service (Yellowstone)** (https://www.nps.gov/subjects/bears/sounds.htm), public domain (a US National Park Service recording) — coordinator's gap fill
- `animal.elk` — *Elk bugle 1* by **National Park Service (Yellowstone)** (https://www.nps.gov/yell/learn/photosmultimedia/sounds-elk.htm), public domain (a US National Park Service recording) — coordinator's gap fill
- `animal.elk` — *Elk bugle 2* by **National Park Service (Yellowstone)** (https://www.nps.gov/yell/learn/photosmultimedia/sounds-elk.htm), public domain (a US National Park Service recording) — coordinator's gap fill
- `animal.elk` — *Elk bugle 2* by **National Park Service (Yellowstone)** (https://www.nps.gov/yell/learn/photosmultimedia/sounds-elk.htm), public domain (a US National Park Service recording) — coordinator's gap fill
- `animal.deer` — *Deer Meewing 01.wav* by **msantoro11** (freesound #351113, https://freesound.org/people/msantoro11/sounds/351113/), CC0 1.0 — coordinator's gap fill
- `animal.deer` — *Deer Meewing 01.wav* by **msantoro11** (freesound #351113, https://freesound.org/people/msantoro11/sounds/351113/), CC0 1.0 — coordinator's gap fill
- `animal.whale.blow` — *Humpback whale trumpet blows* by **National Park Service (Glacier Bay)** (https://home.nps.gov/glba/learn/nature/name-that-tune.htm), public domain (a US National Park Service recording) — coordinator's gap fill
- `animal.whale.blow` — *Humpback whale trumpet blows* by **National Park Service (Glacier Bay)** (https://home.nps.gov/glba/learn/nature/name-that-tune.htm), public domain (a US National Park Service recording) — coordinator's gap fill
- `animal.whale.blow` — *Humpback whale trumpet blows* by **National Park Service (Glacier Bay)** (https://home.nps.gov/glba/learn/nature/name-that-tune.htm), public domain (a US National Park Service recording) — coordinator's gap fill
- `animal.orca.blow` — *Harbor porpoise breaths* by **National Park Service (Glacier Bay)** (https://home.nps.gov/glba/learn/nature/name-that-tune.htm), public domain (a US National Park Service recording) — coordinator's gap fill
- `animal.orca.blow` — *Harbor porpoise breaths* by **National Park Service (Glacier Bay)** (https://home.nps.gov/glba/learn/nature/name-that-tune.htm), public domain (a US National Park Service recording) — coordinator's gap fill
- `animal.orca.blow` — *Harbor porpoise breaths* by **National Park Service (Glacier Bay)** (https://home.nps.gov/glba/learn/nature/name-that-tune.htm), public domain (a US National Park Service recording) — coordinator's gap fill
- `bird.thrush` — *Varied thrush* by **National Park Service (Glacier Bay)** (https://home.nps.gov/glba/learn/nature/name-that-tune.htm), public domain (a US National Park Service recording) — coordinator's gap fill
- `bird.thrush` — *Varied thrush* by **National Park Service (Glacier Bay)** (https://home.nps.gov/glba/learn/nature/name-that-tune.htm), public domain (a US National Park Service recording) — coordinator's gap fill
- `bird.thrush` — *Varied thrush* by **National Park Service (Glacier Bay)** (https://home.nps.gov/glba/learn/nature/name-that-tune.htm), public domain (a US National Park Service recording) — coordinator's gap fill
- `bird.crow` — *Common raven, Black Sand Basin* by **National Park Service (Yellowstone)** (https://www.nps.gov/yell/learn/photosmultimedia/sounds-raven.htm), public domain (a US National Park Service recording) — coordinator's gap fill
- `bird.eagle` — *Golden eagle* by **National Park Service (Yellowstone)** (https://www.nps.gov/yell/learn/photosmultimedia/sounds-goldeneagle.htm), public domain (a US National Park Service recording) — coordinator's gap fill
- `bird.loon` — *Common loon* by **National Park Service (Yellowstone)** (https://www.nps.gov/yell/learn/photosmultimedia/sounds-commonloon.htm), public domain (a US National Park Service recording) — coordinator's gap fill
- `bird.loon` — *Common loon* by **National Park Service (Yellowstone)** (https://www.nps.gov/yell/learn/photosmultimedia/sounds-commonloon.htm), public domain (a US National Park Service recording) — coordinator's gap fill
- `bird.owl` — *R01-27-Great Horned Owl Hoot.wav* by **craigsmith** (freesound #479588, https://freesound.org/people/craigsmith/sounds/479588/), CC0 1.0 — coordinator's gap fill
- `bird.owl` — *owl_hooting_000102_0145S3 002-070 000-002 068-074.wav* by **Gerent** (freesound #558396, https://freesound.org/people/Gerent/sounds/558396/), CC0 1.0 — coordinator's gap fill
- `mill.stamp` — *Kivimurskaamo, kivilouhos / Quarry, crushing plant, crusher, breaker, big jaws crushing, pounding rocks* by **YleArkisto** (freesound #322871, https://freesound.org/people/YleArkisto/sounds/322871/), CC BY 4.0 — coordinator's gap fill

<!-- SFX:END -->

### Radio Jolene's voice (`media/audio/voice/`)

A neural text-to-speech voice, rendered OFFLINE into clips (ruling s12): the engine's licence and the voice's training-data licence are both checked clean (`reports/evidence/SND-VOICE/README.md` has the comparison and the voices turned down). The weather is assembled from recorded words, the way real automated stations work.

<!-- VOICE:BEGIN (generated by tools/audio/prep_voice.js from src/viewer/audio/voice_catalogue.json - do not edit) -->
Radio Jolene's talk (`media/audio/voice/`, 352 takes, 35 minutes), rendered offline with Piper 1.2.0 (rhasspy/piper) + piper-phonemize 1.1.0 - MIT; a render tool only, nothing of it ships:
- **Norman, the host**: the Piper voice **en_US-norman-medium** (male, US, low and even; model MIT (the rhasspy/piper-voices repository), https://huggingface.co/rhasspy/piper-voices/tree/main/en/en_US/norman/medium), trained on LibriVox readings by one reader, ~15.5 h, compiled by Bryce Beattie - public domain (https://librivox.org); trained from scratch (1200 epochs, medium).
- **Chief Walt Brennan (the interview)**: the Piper voice **en_US-john-medium** (male, US; model MIT (the rhasspy/piper-voices repository), https://huggingface.co/rhasspy/piper-voices/tree/main/en/en_US/john/medium), trained on LibriVox readings by one reader, ~12.5 h, compiled by Bryce Beattie - public domain (https://librivox.org); fine-tuned (600 epochs) from en_US-kristin-medium, itself trained from scratch on public-domain LibriVox.
- **Officer Dana Hale (recorded messages)**: the Piper voice **en_US-kristin-medium** (female, US; model MIT (the rhasspy/piper-voices repository), https://huggingface.co/rhasspy/piper-voices/tree/main/en/en_US/kristin/medium), trained on LibriVox readings by one reader, ~11.5 h, compiled by Bryce Beattie - public domain (https://librivox.org); trained from scratch (2000 epochs, medium).
- **the residents who phone in**: the Piper voice **en_US-libritts-high** (US, 904 speakers (LibriTTS); model MIT (the rhasspy/piper-voices repository), https://huggingface.co/rhasspy/piper-voices/tree/main/en/en_US/libritts/high), trained on LibriTTS train-clean-360 (Zen et al. 2019; from LibriSpeech, from LibriVox) - CC BY 4.0 (http://www.openslr.org/60/); trained from scratch on train-clean-360. Credit: LibriTTS corpus by Heiga Zen et al. (Google), CC BY 4.0, http://www.openslr.org/60/.

<!-- VOICE:END -->

## Blueprint library (`media/blueprints/`, `src/viewer/blueprint_library.js`)

- `chinook2s.cec14f3e.png` — a three-view of the Birdman Chinook 2S. **Source and licence unknown**: supplied by the
  user to refine the shed's Chinook (G573.1). Marked `release: false` in the library; GATE BLUEPRINT lists it on every
  run. **Delete the image, its library row and this line before a release.**

## Livery lettering faces (`media/fonts/`, fetched on first use)

Seven typefaces for the text pieces of a livery (LIVERY-TEXT, 9 Nov 2026; Saira Condensed 16 Nov 2026), all
from github.com/google/fonts and all under the **SIL Open Font License 1.1**; each family's licence is kept verbatim
beside its files (`media/fonts/OFL-<family>.txt`).

- **Barlow Condensed** (SemiBold, Bold and their italics) — Copyright 2017 The Barlow Project Authors
  (https://github.com/jpt/barlow).
- **Jost** (Medium, Bold and their italics, cut from the variable font) — Copyright 2020 The Jost Project Authors
  (https://github.com/indestructible-type).
- **Great Vibes** — Copyright 2015 The Great Vibes Pro Project Authors (https://github.com/googlefonts/great-vibes).
- **Lobster Two** (Regular, Bold and their italics) — Copyright (c) 2011, Pablo Impallari (www.impallari.com),
  Copyright (c) 2011, Igino Marini (www.ikern.com), with Reserved Font Names "Lobster" and "Lobster Two".
- **Stardos Stencil** (Regular, Bold) — Copyright (c) 2011 by vernon adams, with Reserved Font Names "Stardos" and
  "Stardos Stencil".
- **Alfa Slab One** — Copyright 2016 The Alfa Slab One Project Authors (http://www.jmsole.cl), with Reserved Font
  Name "Alfa Slab".
- **Saira Condensed** (Bold) — Copyright 2016 The Saira Project Authors (omnibus.type@gmail.com), with Reserved Font
  Name "Saira".

Modifications, as the licence asks to be stated: Barlow Condensed, Jost and Great Vibes are **subset** (Basic Latin,
Latin-1, Latin Extended-A, common punctuation; hinting removed; Jost instanced at 500 and 700) and converted to WOFF2
by `fontTools` (the cutter is kept in the project notes beside the faces' study). The four families with a Reserved
Font Name are **not modified**: their original files ship whole, only wrapped as WOFF 1.0 by
`tools/livery_fonts_prep.js`, which proves every table unwraps to the original bytes. The IBM Plex faces the game
already uses (`vendor/fonts/`) are also OFL 1.1, Copyright IBM Corp.
