#!/usr/bin/env node
// GATE MEDIA — the external asset store (2026-09-01) against the manifests
// that reference it, and the artifact against the budget that was prose for
// a year.
//
//   node tools/_media_check.js            -> "GATE MEDIA: PASS|FAIL"
//   node tools/_media_check.js --selftest -> negative verification
//
// WHAT IT GUARDS, and why each one is a check rather than a habit:
//
//   REFERENCED -> PRESENT   every media/ path a baked manifest names exists
//              on disk. This is the check that fires when a bake and a commit
//              go out of step — the page would show a missing texture or a
//              prop that never lands, silently, because every consumer
//              degrades by design.
//   PRESENT -> REFERENCED   every file under media/ is named by some
//              manifest. Each baker prunes what it owns, so an orphan means a
//              baker's prune is broken or a file was dropped in by hand — and
//              orphans are how a 400 MB directory happens one forgotten file
//              at a time.
//   NO BASE64 CREEP   the externalized manifests carry zero data: URIs, and
//              index.html's total data: payload stays under what the fonts
//              cost (they are inlined by design — build.js inlineFonts). The
//              single-file artifact died at 97.83 MiB, 95.9% of it base64;
//              this is what keeps it dead.
//   THE NAMED CHUNKS   every <name>.<h8>.js index.html / dev.html names is on
//              disk and tracked by git (13 Nov: a (built) commit left the new
//              career chunk out; a branch served as it stands had no core).
//   THE BUDGET, MECHANICAL   index.html under a declared ceiling. The old
//              100 MiB limit was enforced by comments in build.js and a
//              hand-computed margin ("0.42 MiB under a limit FIVE OTHER
//              SESSIONS are committing towards"). Never again: the number
//              lives here and goes red. Since 2026-09-25 it is two numbers
//              (see WIRE_BUDGET_MIB / STEP_BUDGET_MIB below): what a player
//              downloads, and how much one build step may add.
//
// NEGATIVE-VERIFIED: --selftest breaks each rule in turn.
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const MEDIA = path.join(ROOT, 'media');

const fail = [];
const check = (ok, msg) => { if (!ok) fail.push(msg); return !!ok; };

// index.html budget. Code-only now: three.js + core + editor + viewer +
// styles + inlined fonts. THE HISTORY OF THE RAW CEILING (retired 2026-09-25,
// the last entry below says why); the two budgets that replaced it follow it.
//   6.0 -> 6.5 (W0c.29.1, 2026-09-12): the artifact reached 6.03 MiB on the
//   day the tree chantier closed - the ladder, the impostors and their shadow
//   cascades (render_world.js +86 KB, trees.js 21 KB), the F8 panel (12 KB),
//   the graphics settings menu (10 KB) and the tree manifest (17 KB, compact)
//   are 146 KB of code and one manifest, not data creeping back; the same day
//   G289-G294 grew the shed. DATA_BUDGET_KB below is the guard that matters.
//   6.5 -> 6.75 (W0.5a, 2026-09-13): three r128 -> r186 is +140 KB of vendor
//              (the node-material core rides in the same bundle), and a
//              CLEAN WORKTREE BUILDS CRLF (autocrlf): the same artifact
//              measures 6.44 MiB in the LF tree and 6.53 in a worktree, so
//              the budget carries the line-ending margin too.
//   6.75 -> 7.0 (G385, 2026-09-14): the premises composer (src/core/27_premises.js,
//              78 KB) joins the core - makeWorld composes the editor's record
//              in the physics' own frame, so it cannot ride as a ref; the
//              WORLD PACK it composes with (900 KB: the generators, their
//              textures, the cabin) ships as <script src> refs after the
//              viewer and stays outside this number by design.
//   7.0 -> 7.25 (G408, 2026-09-14): THE SKY CHANTIER is code - the almanac
//              (06_solar.js 9 KB), the day (07_day.js 11 KB), the clock
//              (day_clock.js 6 KB), then Hillaire's atmosphere (atmo.js 25 KB)
//              and the sky's light (sky_light.js 6 KB): ~60 KB, and the
//              worktree's CRLF margin measured the artifact at 7.01 MiB the
//              day the sun first moved. Nothing heavy; the 6.3 MB of graded
//              hangar sky LEAVES the media store when the shed takes this sky (S5).
//   7.25 -> 7.4 (G432, 2026-09-15): the everyday vehicles - 42 props' TABLES
//              (pier_auto.js 40 KB: parts, materials, boxes; the bins and maps
//              are in media/), their 70 levels of detail in pier_lods.js
//              (+50 KB of the same), the YARD_KIT mirror and the traffic
//              runner (~20 KB) - measured 7.17 -> 7.29 MiB in the worktree.
//              Nothing heavy: the geometry and the textures are refs.
//   7.4 -> 7.55 (G443, 2026-09-21): six days of code since G432 - the clouds (clouds.js
//              +30 KB, the field 08_cloud_field.js, clouds_ui.js / day_ui.js, shadow_near.js),
//              the playtest triage's A1-A5 (the camera, the rail, the garage room), the panel
//              arc's compact panel and gauge (G442-G442.4: _cage_panel / _panel_gen), the
//              runway lights (1.5 KB) - master's own LF build measured 7.419 MiB at G442.4,
//              over the line before this commit added its 5 KB. Nothing heavy: the data
//              payload is still 118 KB against its 400 (DATA_BUDGET_KB is the guard that matters).
//   7.55 -> 7.75 (G445.8, 2026-09-21): three STOCK DESIGNS on the shelf as whole
//              builds (the user's 172, Cub and Jodel D.112, ~60 KB of joined spec each in
//              tools/_cage_page5.js, 180 KB) - build data, not media; DATA_BUDGET_KB unchanged
//   7.75 holds (G448 post-FX, 2026-09-21): post_fx.js (28 KB: six shaders and their passes,
//              every one off by default) plus the six GRAPHICS rows (2 KB) - measured under
//              the line on the LF build. No data: the passes own no texture, no LUT.
//   7.75 -> 7.95 (G454.12, 2026-09-20): THE BIOMES - the vegetation payload is per
//              SPECIES now, 27 of them (deciduous, pines, shrubs, grasses, dead, rocks,
//              flowers) against five conifers: the MANIFEST (trees_pack.js 17 -> 80 KB:
//              every rung's part records, the file's materials once, the biome
//              table) plus 28c_biomes.js (4 KB) + cover_ring.js - measured +0.19 MiB.
//              Nothing heavy: 9.9 MB of geometry and 29 MB of maps are refs in media/.
//   7.95 -> 8.0 (G460, 2026-09-21): THE WATER SHADER is code - src/viewer/water.js
//              (45 KB: the GLSL of the three bands, the presets, the tile bake, the JS
//              mirror of the felt band). No media: the detail tile is baked at boot.
//   8.0 -> 8.1 (G470, 2026-09-21): THE FRAMES are code - the frame table, the lift and
//              the pax profile in tools/_cage_gen.js (+30 KB), the 52 rows and their
//              claims (_cage_page5.js, _cage_parts.js), the follow widget (_cage_ui.js),
//              the hover cut (editor.js), the certificate's deviation hash (bench.js):
//              46 KB, measured 7.957 -> 8.002 MiB on the LF build, 1.5 KB over the
//              line. No data: the corpus fixtures live in tools/fixtures/, never inlined.
//   8.1 -> 8.2 (G482, 2026-09-22): the T2 batches' rows are code - G480's cage-side
//              batch (the ease/collapse/joint/strut/beam/incidence rows, the stab pitch
//              in _fin_gen.js) and G482's game side (the lever's axes, the hinge finish
//              sync in _cage_ui.js, the bays' seating) on top of a peer's H7 water
//              field (G460.8): measured 8.096 -> 8.1005 MiB on the LF build, 0.5 KB
//              over the line. No data inlined.
//   8.2 -> 8.3 (G489, the PAVEMENT chantier, 2026-09-22): THE PAVEMENT is code - src/viewer/pavement.js
//              (the one material: the builders, the recorder, the GLSL, 77 KB) and the library's
//              manifest pavement_tex.js (35 sets x 4 maps of media/ paths, 20 KB): 97 KB. The maps
//              themselves are media/tex/pavement/ (13.7 MB, never inlined).
//   8.3 -> 8.4 (G491, coverAt, 2026-09-22): the cover's query is code - the index and the laws in
//              27_premises.js, the analytic roads' class in 23_world_settle.js, the zone's grass
//              rows in premises_ui.js: 12 KB, on a master already at 8.294 after G490's far forest.
//   8.4 -> 8.5 (G497, the guardrail, 2026-09-22): src/viewer/guardrail.js is code - the rule
//              (the warrant table, the bend's outside, the hysteresis), the W-beam's geometry and
//              the one steel material, 19 KB, on a master already at 8.391 after G490's far forest,
//              G493's rock map and G496's deadwood. It carries no texture at all (vertex colour),
//              so nothing of it is media.
//   8.5 -> 8.7 (G503, the climate, 2026-09-22): the wind field and its picture are code -
//              src/core/09_climate.js is the field itself (49 KB: the legacy column carried in
//              verbatim, the linearised sampler, the relief raster, the terrain terms, the
//              thermals and the breeze), src/viewer/weather_ui.js the panel both rails mount
//              (17 KB) and src/viewer/climate_link.js the one per-frame ask (8 KB), plus the
//              layered atmosphere and the day's front. Measured 8.44 -> 8.55 MiB on the LF
//              build against a master that already carried G498's animals, and the same
//              +0.11 against the 8.42 master this was first measured on - the growth is the
//              code, not the base it lands on. The headroom is the usual worktree CRLF
//              margin. It carries NO asset:
//              the data: payload is unmoved at 118 KB of the 400 it is allowed, which is the
//              tripwire this budget exists for.
//   8.7 -> 8.8 (G525, the tramway, 2026-09-23): master had grown to 8.699 MiB since (G504-G524:
//              the scenery life, the lakes, the mirror) and sat 589 bytes under the line, so the
//              next session's code was always going to cross it; G525 adds 5.7 KB of CODE (the
//              altiport's rules in 27_premises.js, its landing and departure in 43_pilot.js, the
//              lit cabins and the link's speed row) - 8.699 -> 8.705. It carries NO asset: the
//              data: payload is unmoved at 118 KB of its 400.
//   8.8 RETIRED (2026-09-25): red on master since G574 at 8.89 MiB, all of it code. The
//              ceiling had been raised 14 times in 11 days by 0.05-0.25 MiB against a page
//              that grows ~0.22 MiB a day (6.03 MiB on 09-12, 8.89 on 09-25), so every raise
//              bought a session or two and the gate was red more often than not - and a gate
//              that is always red is one nobody reads. It was answering two questions with
//              one number; each now has its own:
//                - IS THE PAGE TOO BIG FOR A PLAYER?  WIRE_BUDGET_MIB, the gzipped size, which
//                  is what GitHub Pages sends: 2.96 MiB that day against media/'s 310 MB. The
//                  line sits where a first load starts to hurt on a phone (a few seconds on
//                  4G), not a hair above today's size. Measured with the CRs removed, so an
//                  autocrlf worktree measures what master ships (no line-ending margin).
//                - DID SOMETHING HEAVY JUST MOVE IN?  STEP_BUDGET_MIB, the growth of this build
//                  over the one before it. The last 30 builds added 0-10 KB each and a merge
//                  carrying several landings ~94 KB; an inlined manifest, geometry table or
//                  asset is hundreds of KB to MBs in ONE step. Organic growth never trips it,
//                  so it never needs raising - it is the tripwire the raw ceiling meant to be.
//              DATA_BUDGET_KB (base64) is unchanged.
//
// WIRE: index.html gzipped (CRs removed), MiB. Raising this needs a reason written here.
// (back to 4.0 in train 44.1: CAREER-LAZY took the career-only core out of index.html; 4.05 stood for train 43 only)
// T41b (the user, 12 Oct ~18:05, BY NAME: "(a) now"): train 41's damage layer ACCEPTED, +160 KB gz (4.031 -> 4.187 MiB
// measured, this file's own method) - owed back by G3020 (skin_break / wreck_debris / skin_gpu / ground_scar as a lazy
// chunk loaded only with ?damage=1, ~-50 KB gz) and G3021 (the damage half of app.js, lazy too); both in the official
// backlog. (Before: 4.05, train 44's ~+30 KB, owed back by ROUTE-LAZY G3070.)
// Master's quote, kept: A0 12 Oct 22:10: the user ACCEPTED BY NAME SCENERY-SHIP's +10 KB (rev27: strip 12, roads, areas) - "ok". Before that, 12 Oct: the user ACCEPTED BY NAME train 44's ~+30 KB (route_draw + 44_vprofile + 38c_route: 4.03 MiB); owed back by ROUTE-LAZY G3070 (route_draw as a lazy chunk)
// MEDIA-BUDGET (A0 2 Nov, rule b - the user 14 Oct: no page-size work): 4.6 -> 5.0. Red on master since L28c: 4.68 MiB on L29f
// d1a754b94 (4.79 with L29g's FINISH-3 on top). Checked first for something heavy inlined by mistake - none: data: still 118 KB
// (the same four woff2 fonts as L25c), no ref model, the packs fetched (premises_packs / crowd_pack never inlined); the
// growth is CODE: L28-0 (missions p0, 73b), L28a (+187 KB raw: missions p1/p3/props, menus, story, hire, people), L28b
// (+281 KB raw: people-crowd, dmg-looks / dmg_members, bench, cert-rule, float-kit), L28c-L29f (+80 KB raw); app.js alone +153 KB
// since L25c. 5.0 = today + FINISH-3 + ~0.2 MiB of headroom. The per-train STEP row stays the heavy-move tripwire.
// MASTER-GREEN (A0 8 Nov, the user: "decide"): 5.0 -> 5.5. Red on master L35a 1bcd01d3e at 5.18 MiB gz - the cost, named: a
// player's first load (and every reload past the service worker's cache) is 5.18 MiB on the wire today. All code, no page-size
// work (the user's 14 Oct rule); the per-train STEP row stays the heavy-move tripwire.
// L37b (A0 10 Nov, under the user's 8 Nov "decide" and the 14 Oct no-page-size-work rule): 5.5 -> 6.0. Red at 5.54 MiB gz
// with L37b's code (forest mist, the season presets, the fiche, star sky, livery text, wing structure, Wilga gear): all code,
// nothing inlined by mistake (data: 118 KB, the same fonts). The cost, named: a first load is ~5.5 MiB on the wire today.
const WIRE_BUDGET_MIB = 7.5;   // was 7.0 (A0 22 Dec, hp-test-2: 7.01 MiB - the Lab's test field and look, the experience menu, names and the lite garage, all user-asked content; the user 14 Oct: no page-size work, raise the budget and say so)   // was 6.5 (A0 29 Nov, L40Q: 6.54 MiB, +120.6 KB raw over 6d624d1e - ref-wizard-1's blueprint view + ref block is most of it; the user 14 Oct: no page-size work, raise the budget and say so)   // was 6.0 (GROUND-FX 17 Nov: L40e at the line, the live mud + rain term +71 KB gz; the user 14 Oct: no page-size work, raise the budget and say so)   // was 5.5 (A0 8 Nov)   // was 5.0 (A0 2 Nov)   // was 4.6 (the user, 13 Oct ~13:10: "yes, raise the budget to 4.6 MiB"). - by-name asks only when ONE train adds > 50 KB gz (the per-train STEP row). Earlier acceptances:   // (T41b x SCENERY-SHIP, measured 4.2091: master 4.0530 (its own, accepted) + train 41's +160 KB (accepted))
// STEP: how much index.html (CRs removed) may grow over the build before it, MiB.
// "The build before" is git's: if the built page differs from HEAD's, HEAD (and
// its parents, when HEAD is a merge); if it IS HEAD's, the parents of the commit
// that last changed it - so the check reads the same before and after the
// "(built)" commit. The LARGEST of those candidates is the baseline, so merging
// a master that grew for days is not charged as this step's growth.
const STEP_BUDGET_MIB = 0.3;
// A STEP ACCEPTED BY NAME (the user's ruling, not a budget raise): one step from one exact baseline (its byte count,
// CRs removed) up to a ceiling. It covers that landing and nothing else - any other baseline meets the 0.3 MiB.
const STEP_ACCEPTED = [
  { name: 'train 43: the career features, user-accepted 8 Oct ("Have a sanity check, then accept. It is a major feature, expected to take some space.") - +422.8 KB over train 42.1',
    fromBytes: 12210701, upToBytes: 12660032 },
  { name: 'train 41: the damage layer, user-accepted 12 Oct by name ("(a) now") - +467 KB raw (+160 KB gz) over master (09683cb08, SCENERY-SHIP); owed back by G3020 / G3021',
    fromBytes: 12709352, upToBytes: 13200000 },
  { name: 'train L37b: forest mist + the season presets, the R3 fiche + its water runs, star sky, livery text, wing structure, Wilga gear, root darkening - user-accepted 10 Nov by name ("yes to defaults", the 0.30 MiB step asked at ~22:35; their 14 Oct no-page-size-work rule) - +308.8 KB raw over the merged HEAD',
    fromBytes: 16988608, upToBytes: 17350000 },
];
// index.html's allowed data: payload: the four woff2 fonts (~121 KB base64)
// plus the two svg select arrows. Anything past this is base64 creeping back.
const DATA_BUDGET_KB = 400;
// G2685 (CAREER-LAZY): the career-only core is its own file (career_core.<h8>.js, fetched only by a career / ?map=1 /
// ?freight=1 boot), measured here beside index.html and never counted in it. Its own tripwire: 305 KB at the split
// (8 Oct, train 43's nine modules); a career module past this ceiling is something heavy moving into the career's boot.
// MEDIA-BUDGET (A0 2 Nov, rule b): 512 -> 640. Red since L28a: 444 KB (L28-0) -> 553 KB (L28a: missions p1 - 73c_mission_run.js
// +454 lines, demo_p1.json +799, 74_career / 79_story / 73_contracts / 72_accept; all career CODE and mission data) -> 556.9 KB
// (L29f) -> 567.1 KB (L29g, belly-pod-2's 75_career_wire / 76_freight / 76_procure). 640 = that + ~70 KB of headroom.
// MEDIA-BUDGET (L40d, 15 Nov; the user 14 Oct: no page-size work, MEDIA only stays green - raise it and say so): 640 -> 720.
// 617.1 KB on L40c -> 654.3 KB on L40d: +37 KB of career code and mission data (MISSION-PACKS 73b_missions + the story's
// 79_story / 74_career + TUTORIAL-LOCK), all career-only, lazy (never in index.html). 720 = that + ~66 KB of headroom.
const CAREER_BUDGET_KB = 720;   // was 640 (512 before 2 Nov)
// G3070 (ROUTE-LAZY): the drawn route's drawing is its own file too (route_draw.<h8>.js, fetched on first demand or at
// boot for an armed route), measured beside index.html and never counted in it. Its tripwire: 31 KB at the split (12
// Oct, route_draw.js as train 44 landed it); past this, something heavy is riding the drawing.
const ROUTE_BUDGET_KB = 64;
// HANDBOOK-5 (20 Dec, A0: index.html at 7.03 MiB gzipped with the handbook inline, against the 7 above): the builder's
// handbook is its own file too (handbook.<h8>.js, asked for by an async tag, never while the lessons are hidden),
// measured beside index.html and never counted in it. Its tripwire: 153 KB at the split (30 chapters); past this,
// something heavy is riding the lessons (its pictures are media/handbook/, fetched per chapter, never in it).
const HB_BUDGET_KB = 224;

// ---------------------------------------------------------------------------
// the manifests that may reference media/ — one list, so a new externalized
// payload is one line here and the orphan check covers it from then on
// ---------------------------------------------------------------------------
function manifestFiles() {
  const v = ['hangar_walls.js', 'hangar_floor.js',
             'wood_tex.js', 'skin_tex.js', 'vessel_tex.js', 'hangar_sky.js',
             'house_tex.js', 'panel_tex.js', 'sign_tex.js',
             'ground_tex.js',   // THE GROUND LIBRARY (G910): the site's, the splat's, the pavement's and the lot's sets, once, + the cooked layers (+ AS3's KTX2 planes)
             'ktx2_twins.js',   // AS3 (G916): the KTX2 twins of the plain maps (tools/ktx2_twins.js, media/tex/ktx2/<family>/)
             'cabin_livery.js',   // the tram cabin's liveries (G343)
             'blueprint_library.js',   // the blueprint library's sheets (G573.2, media/blueprints/)
             'map_pack.js',   // the island map's projection, its bake and the user's painting (G2250 / G2324, media/map/)
             'dust_atlas.js',   // DIRT-DUST V2 (11 Nov): the dust puff's six-way atlas (tools/dust_atlas_bake.js, media/tex/dust/)
             'crack_sheet.js',   // CANOPY-CRACKS (12 Nov): the glazing's crack sheets (tools/crack_sheet_bake.js, media/tex/crack/)
             'trees.js']   // ROCK-CLIFF (hotfix 166, WS-218): the rocks' cliff pictures, its table names them bare under media/tex/trees/ (tools/rock_cliff_bake.py prints it)
    .map(f => path.join(ROOT, 'src', 'viewer', f));
  const packs = JSON.parse(fs.readFileSync(
    path.join(ROOT, 'src', 'props', 'props_packs.json'), 'utf8'))
    .map(f => path.join(ROOT, 'src', 'props', f));
  // the pier kit (G252): the hangar baker's second table, its own packs and
  // its own media directories (media/geo/pier, media/tex/pier)
  const pierMf = path.join(ROOT, 'src', 'pier', 'pier_packs.json');
  const pier = fs.existsSync(pierMf)
    ? JSON.parse(fs.readFileSync(pierMf, 'utf8'))
        .map(f => path.join(ROOT, 'src', 'pier', f))
    : [];
  // the totem poles (2026-09-13): the baker's table for the scanned poles,
  // its own pack cut by tools/totem_lod.js from a STAGED as-is bake (the
  // stage lives under bench/, never media/) - media/geo/totems, media/tex/totems
  const totemMf = path.join(ROOT, 'src', 'totems', 'totems_packs.json');
  const totems = fs.existsSync(totemMf)
    ? JSON.parse(fs.readFileSync(totemMf, 'utf8'))
        .map(f => path.join(ROOT, 'src', 'totems', f))
    : [];
  // the panel hardware kit (the panel arc, session 4c): the baker's third
  // table — the switches, knobs, buttons and the key — its own packs and
  // media (media/geo/panelhw, media/tex/panelhw)
  const hwMf = path.join(ROOT, 'src', 'panelhw', 'panelhw_packs.json');
  const panelhw = fs.existsSync(hwMf)
    ? JSON.parse(fs.readFileSync(hwMf, 'utf8'))
        .map(f => path.join(ROOT, 'src', 'panelhw', f))
    : [];
  // the tram cabin (G343): the baker's fourth table - the user's cable car,
  // its own pack and media (media/geo/cabin; media/tex/cabin holds the liveries)
  const cabinMf = path.join(ROOT, 'src', 'cabin', 'cabin_packs.json');
  const cabin = fs.existsSync(cabinMf)
    ? JSON.parse(fs.readFileSync(cabinMf, 'utf8'))
        .map(f => path.join(ROOT, 'src', 'cabin', f))
    : [];
  // the freight loads (FREIGHT-ASSETS, G2405): the baker's table for the
  // loads and the camp dressing, its own packs + levels (media/geo/loads,
  // media/geo/loads_lod, media/tex/loads)
  const loadsMf = path.join(ROOT, 'src', 'loads', 'loads_packs.json');
  const loads = fs.existsSync(loadsMf)
    ? JSON.parse(fs.readFileSync(loadsMf, 'utf8'))
        .map(f => path.join(ROOT, 'src', 'loads', f))
    : [];
  // the October scenery kit and the driveable cars (ASSETS-OCT G2904 / G2908): their bakers' tables (tools/scenery_table.py,
  // tools/car_table.py), their own packs + levels (media/geo/scenery, scenery_lod, media/tex/scenery; media/geo/cars,
  // cars_lod, media/tex/cars). The scenery packs load ON DEMAND (build.js MANIFEST.lazy); the cars' wait on the car system
  const kitPacks = (dir, json) => { const mf = path.join(ROOT, 'src', dir, json);
    return fs.existsSync(mf) ? JSON.parse(fs.readFileSync(mf, 'utf8')).map(f => path.join(ROOT, 'src', dir, f)) : []; };
  const scenery = kitPacks('scenery', 'scenery_packs.json');
  const cars = kitPacks('cars', 'cars_packs.json');
  // the camping kit and the infrastructure kit (ASSETS-OCT G3140-G3149): the tents (tools/camp_kit.py: media/geo/camp,
  // camp_lod, media/tex/camp) and the pylons (tools/infra_gen.js: media/geo/infra, no maps) - lazy like the scenery
  const camp = kitPacks('camp', 'camp_packs.json');
  const infra = kitPacks('infra', 'infra_packs.json');
  // EVERY payload on disk, not build.js's publish list: the table is the
  // CATALOGUE and MANIFEST.models the published subset (GATE REF's own
  // distinction). draco is baked-but-unpublished — no spec holds its scale —
  // and its bin is not an orphan, it is a catalogued aeroplane waiting on a
  // spec. A payload .js deleted from disk DOES orphan its bin, and that is
  // exactly when this gate should go red.
  const models = fs.readdirSync(path.join(ROOT, 'src', 'models'))
    .filter(f => f.endsWith('_model.js'))
    .map(f => path.join(ROOT, 'src', 'models', f));
  // the rigged characters (G204): every manifest on disk, the same
  // catalogue-not-publish-list reasoning as the models above
  const chars = fs.existsSync(path.join(ROOT, 'src', 'chars'))
    ? fs.readdirSync(path.join(ROOT, 'src', 'chars'))
      .filter(f => /_(?:char|anim)\.js$|^chars_ktx2\.js$/.test(f))   // + AS6's budget table (G935)
      .map(f => path.join(ROOT, 'src', 'chars', f))
    : [];
  // THE CROWD (CHARACTERS G2970): src/chars/crowd_pack.json names the clips' bins, the cast's budget KTX2 and each cast
  // member's manifest - a media file itself (media/chars/<key>.<h8>.json), read as a manifest too (its bin, its maps)
  const crowdP = path.join(ROOT, 'src', 'chars', 'crowd_pack.json');
  if (fs.existsSync(crowdP)) {
    chars.push(crowdP);
    try {
      for (const c of JSON.parse(fs.readFileSync(crowdP, 'utf8')).cast || [])
        if (c.man && fs.existsSync(path.join(ROOT, c.man))) chars.push(path.join(ROOT, c.man));
    } catch (e) {}
  }
  // the animals (2026-09-22): the baked skins and their clip libraries, plus
  // the levels pack tools/animal_lod.js cuts - every manifest on disk, the
  // same catalogue-not-publish-list reasoning as the models above
  // (media/geo/animals, media/geo/animal_lod, media/tex/animals/<key>)
  const animals = fs.existsSync(path.join(ROOT, 'src', 'animals'))
    ? fs.readdirSync(path.join(ROOT, 'src', 'animals'))
      .filter(f => f.endsWith('.js'))
      .map(f => path.join(ROOT, 'src', 'animals', f))
    : [];
  // the baked trees (W0b): one manifest, listing one bin per collection
  const trees = fs.existsSync(path.join(ROOT, 'src', 'core', 'trees_pack.json'))
    ? [path.join(ROOT, 'src', 'core', 'trees_pack.json')] : [];
  // the loading screen's pictures (LOADING S1): tools/shots_prep.py bakes the
  // user's captures into media/tex/shots and names them in this manifest
  const shots = fs.existsSync(path.join(ROOT, 'src', 'viewer', 'shots_pack.json'))
    ? [path.join(ROOT, 'src', 'viewer', 'shots_pack.json')] : [];
  // the shipped worlds: one manifest per repository, naming every gzipped
  // payload of every island under media/world/<id> - baked by
  // tools/world_prep.js out of the gitignored bench/. Jolene is the default
  // map and until this landed none of its data was in git at all.
  const worlds = fs.existsSync(path.join(ROOT, 'src', 'core', 'world_packs.json'))
    ? [path.join(ROOT, 'src', 'core', 'world_packs.json')] : [];
  // the premises' cook (G835): tools/premises_cook.js writes media/world/<id>/premises (its own subdirectory -
  // world_prep's prune is not recursive, so neither bake prunes the other's) and names every cell here
  if (fs.existsSync(path.join(ROOT, 'src', 'core', 'premises_packs.json'))) worlds.push(path.join(ROOT, 'src', 'core', 'premises_packs.json'));
  // the parked aeroplanes' cook (G805): tools/parked_cook.js owns media/parked (one gzip stream per arch: / stock: key)
  if (fs.existsSync(path.join(ROOT, 'src', 'core', 'parked_packs.json'))) worlds.push(path.join(ROOT, 'src', 'core', 'parked_packs.json'));
  // the cooked towns (CITY-A, G3400): tools/city_cook.js owns media/city/<island>/<town> and names every cell here
  if (fs.existsSync(path.join(ROOT, 'src', 'core', 'city_packs.json'))) worlds.push(path.join(ROOT, 'src', 'core', 'city_packs.json'));
  // the town kit (G850): the archetype pack and the instance tables, baked by tools/town_kit.js --media (not
  // shipped yet - the manifest appears with the first bake the user approves)
  const townkit = fs.existsSync(path.join(ROOT, 'src', 'core', 'townkit_pack.json'))
    ? [path.join(ROOT, 'src', 'core', 'townkit_pack.json')] : [];
  // THE SOUND (G1636): the recorded sounds (tools/audio/prep_sfx.js owns media/audio/sfx) and the music
  // (the coordinator's prep owns media/audio/music) - each named by its inlined catalogue
  const sound = ['sfx_catalogue.json', 'music_catalogue.json', 'voice_catalogue.json'].map(f => path.join(ROOT, 'src', 'viewer', 'audio', f))
    .filter(f => fs.existsSync(f));
  // G3380 (STORY-INTRO): the opening's track (an OGG, CC0) is named by its lazy module (src/viewer/story_intro.js MUSIC)
  if (fs.existsSync(path.join(ROOT, 'src', 'viewer', 'story_intro.js'))) sound.push(path.join(ROOT, 'src', 'viewer', 'story_intro.js'));
  // G1701 (SND-RADIO-3): Radio Jolene's takes are named by the broadcast script the voice catalogue points at (a media
  // file itself, fetched lazily by the game): it is read as a manifest too
  try {
    const vc = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'audio', 'voice_catalogue.json'), 'utf8'));
    if (vc.script && vc.script.file && fs.existsSync(path.join(ROOT, vc.script.file))) sound.push(path.join(ROOT, vc.script.file));
  } catch (e) {}
  // the 2-D island map (G2250 MAP-MENU): tools/map_bake.js owns media/map, named by the generated map pack (G2203: was missing,
  // so the map's two files read as orphans)
  const mapp = path.join(ROOT, 'src', 'viewer', 'map_pack.js'), maps = fs.existsSync(mapp) ? [mapp] : [];
  // THE PEOPLE (G3615 / G3620): tools/portrait_prep.py owns media/people; its generated tables name each file BARE
  // (72_people.js prefixes PEOPLE_FACE_DIR), so collectRefs reads them through BARE_DIRS below
  const people = ['72_people_faces.js', '72_people_bgs.js'].map(f => path.join(ROOT, 'src', 'core', f)).filter(f => fs.existsSync(f));
  // LIVERY-TEXT (9 Nov): the livery's faces - aeroskin.js's AERO_TXT_FACES names each style's file and the family's
  // licence (tools/livery_fonts_prep.js owns media/fonts)
  const faces = [path.join(ROOT, 'src', 'viewer', 'aeroskin.js')];
  // GARAGE-VIEW (22 Nov): tools/garage_view/install.js owns media/garage_view; the pack list names every file of every cooked scene
  // (its row's `files`), and install prunes what a scene no longer names
  const gviewp = path.join(ROOT, 'src', 'core', 'garage_view_packs.json'), gview = fs.existsSync(gviewp) ? [gviewp] : [];
  // THE BUILDER'S HANDBOOK (BUILDERS-HANDBOOK-1, 16 Dec): the loading screen's chapters name their pictures BARE
  // (boot_hb.js prefixes media/handbook/), so collectRefs reads them through BARE_DIRS below; GATE HANDBOOK checks the rest
  const hbDir = path.join(ROOT, 'src', 'viewer', 'handbook');
  const hb = fs.existsSync(hbDir) ? fs.readdirSync(hbDir).filter(f => /^page\d.*\.js$/.test(f)).sort().map(f => path.join(hbDir, f)) : [];
  return v.concat(packs, pier, totems, panelhw, cabin, loads, scenery, cars, camp, infra, models, chars, animals, trees, shots, worlds, townkit, sound, maps, people, faces, gview, hb);
}

const REF_RE = /media\/[A-Za-z0-9_\-./]+?\.(?:jpg|png|webp|bin|ktx2|mp3|ogg|json|woff2|woff|txt)/g;   // webp: LOADING S4's texture prep; ktx2: AS3's (G916); mp3: the sound (G1636); json: Radio Jolene's broadcast script (G1701); ogg: the story's opening (G3380); woff2/woff/txt: LIVERY-TEXT's faces and their licences

// the manifests that name their files bare, under one media directory (the generated table: '<key>': '<file>')
const BARE_DIRS = { '72_people_faces.js': 'media/people/', '72_people_bgs.js': 'media/people/', 'trees.js': 'media/tex/trees/' };
for (const f of manifestFiles()) if (/[\\/]handbook[\\/]page\d[^\\/]*\.js$/.test(f)) BARE_DIRS[path.basename(f)] = 'media/handbook/';   // the handbook's chapters
const BARE_RE = /'([A-Za-z0-9_\-.]+?\.(?:jpg|png|webp))'/g;

function collectRefs(files) {
  const refs = new Map();               // rel path -> first manifest naming it
  for (const f of files) {
    const txt = fs.readFileSync(f, 'utf8'), dir = BARE_DIRS[path.basename(f)];
    for (const m of txt.match(REF_RE) || [])
      if (!refs.has(m)) refs.set(m, path.relative(ROOT, f));
    if (dir) for (const m of txt.matchAll(BARE_RE))
      if (!refs.has(dir + m[1])) refs.set(dir + m[1], path.relative(ROOT, f));
  }
  return refs;
}

function walkMedia(dir, out) {
  out = out || [];
  if (!fs.existsSync(dir)) return out;
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) walkMedia(p, out);
    else out.push(path.relative(ROOT, p).split(path.sep).join('/'));
  }
  return out;
}

function checkStore(refs, present) {
  check(refs.size > 0, 'zero media references found — every baker has ' +
        'regressed to base64, or the scan is broken');
  for (const [rel, who] of refs)
    check(present.includes(rel),
      `${who} references ${rel}, which is not on disk — bake and commit ` +
      'went out of step');
  const refSet = new Set(refs.keys());
  for (const rel of present)
    check(refSet.has(rel),
      `orphan: ${rel} is referenced by no manifest — a baker's prune is ` +
      'broken, or the file was dropped in by hand');
}

function checkNoCreep(files) {
  for (const f of files) {
    const txt = fs.readFileSync(f, 'utf8');
    check(txt.indexOf('data:image') < 0,
      `${path.relative(ROOT, f)} carries a data:image URI — base64 is ` +
      'creeping back into an externalized manifest');
  }
}

function dataBytes(html) {
  let n = 0;
  for (const m of html.match(/data:[a-z0-9/+.-]+;base64,[A-Za-z0-9+/=]+/g) || [])
    n += m.length;
  return n;
}

// the page as master ships it: an autocrlf worktree's CRs are not the player's bytes
const noCR = buf => buf.includes(13) ? buf.filter(b => b !== 13) : buf;
const MiB = n => n / 1048576;

// compared in whole bytes: 0.3 MiB as a float difference is 0.30000000000000007
const WIRE_BUDGET_B = Math.round(WIRE_BUDGET_MIB * 1048576);
const STEP_BUDGET_B = Math.round(STEP_BUDGET_MIB * 1048576);

function checkWire(gzBytes) {
  return check(gzBytes <= WIRE_BUDGET_B,
    `index.html is ${MiB(gzBytes).toFixed(2)} MiB gzipped against a declared ` +
    `${WIRE_BUDGET_MIB} MiB budget — the first load is getting heavy for a player`);
}

function checkStep(nowBytes, baseBytes, baseAt) {
  const step = MiB(nowBytes - baseBytes);
  const ok = STEP_ACCEPTED.find(a => a.fromBytes === baseBytes && nowBytes <= a.upToBytes);
  if (ok && nowBytes - baseBytes > STEP_BUDGET_B) { console.log('  step accepted by name: ' + ok.name); return true; }
  return check(nowBytes - baseBytes <= STEP_BUDGET_B,
    `index.html grew ${step.toFixed(2)} MiB over ${baseAt} against the ` +
    `${STEP_BUDGET_MIB} MiB one build may add — something heavy moved inside the artifact`);
}

// index.html in git (CRs removed) at a revision, or null (none there, no git,
// a shallow clone's missing history)
function gitPage(rev) {
  try {
    return noCR(execFileSync('git', ['show', `${rev}:./index.html`],
      { cwd: ROOT, maxBuffer: 256 << 20, stdio: ['ignore', 'pipe', 'ignore'] }));
  } catch (e) { return null; }
}
function gitRevs(args) {
  try {
    return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
      .split('\n').map(s => s.trim()).filter(Boolean);
  } catch (e) { return []; }
}
const parentsOf = rev => gitRevs(['rev-parse', `${rev}^@`]);

// the build before this one (see STEP_BUDGET_MIB): { bytes, at } or { why }
function stepBaseline(page) {
  const head = gitPage('HEAD');
  if (!head) return { why: 'no index.html at HEAD (or no git)' };
  let cands;
  if (!head.equals(page)) cands = ['HEAD'].concat(parentsOf('HEAD'));
  else {
    const last = gitRevs(['log', '-1', '--format=%H', '--', 'index.html'])[0];
    if (!last) return { why: 'no commit changed index.html' };
    cands = parentsOf(last);
  }
  let best = null;
  for (const rev of cands) {
    const b = gitPage(rev);
    if (b && (!best || b.length > best.bytes))
      best = { bytes: b.length, at: rev === 'HEAD' ? 'HEAD' : rev.slice(0, 8) };
  }
  return best || { why: 'no earlier build in reach (shallow clone?)' };
}

function checkArtifact() {
  const f = path.join(ROOT, 'index.html');
  if (!check(fs.existsSync(f), 'index.html is not built')) return;
  const page = noCR(fs.readFileSync(f));
  const mib = MiB(page.length);
  const gz = zlib.gzipSync(page).length;
  checkWire(gz);
  const base = stepBaseline(page);
  if (base.bytes != null) checkStep(page.length, base.bytes, base.at);
  const kb = dataBytes(page.toString('utf8')) / 1024;
  check(kb <= DATA_BUDGET_KB,
    `index.html carries ${kb.toFixed(0)} KB of data: URIs against the ` +
    `${DATA_BUDGET_KB} KB the fonts are allowed — base64 is creeping back`);
  // G2685: the career's core, separately (one file, this build's)
  const cn = fs.readdirSync(ROOT).filter(n => /^career_core\.[0-9a-f]{8}\.js$/.test(n));
  let career = null;
  if (check(cn.length === 1, `one career_core.<h8>.js beside index.html (${cn.join(', ') || 'none'})`)) {
    const c = noCR(fs.readFileSync(path.join(ROOT, cn[0])));
    career = { name: cn[0], kb: c.length / 1024, gzKb: zlib.gzipSync(c).length / 1024 };
    check(career.kb <= CAREER_BUDGET_KB, `${cn[0]} is ${career.kb.toFixed(1)} KB against the career core's ${CAREER_BUDGET_KB} KB`);
  }
  // G3070: the drawn route's drawing, separately (one file, this build's)
  const rn = fs.readdirSync(ROOT).filter(n => /^route_draw\.[0-9a-f]{8}\.js$/.test(n));
  let route = null;
  if (check(rn.length === 1, `one route_draw.<h8>.js beside index.html (${rn.join(', ') || 'none'})`)) {
    const c = noCR(fs.readFileSync(path.join(ROOT, rn[0])));
    route = { name: rn[0], kb: c.length / 1024, gzKb: zlib.gzipSync(c).length / 1024 };
    check(route.kb <= ROUTE_BUDGET_KB, `${rn[0]} is ${route.kb.toFixed(1)} KB against the route drawing's ${ROUTE_BUDGET_KB} KB`);
  }
  // HANDBOOK-5: the handbook's file, separately (one file, this build's)
  const hn = fs.readdirSync(ROOT).filter(n => /^handbook\.[0-9a-f]{8}\.js$/.test(n));
  let hb = null;
  if (check(hn.length === 1, `one handbook.<h8>.js beside index.html (${hn.join(', ') || 'none'})`)) {
    const c = noCR(fs.readFileSync(path.join(ROOT, hn[0])));
    hb = { name: hn[0], kb: c.length / 1024, gzKb: zlib.gzipSync(c).length / 1024 };
    check(hb.kb <= HB_BUDGET_KB, `${hn[0]} is ${hb.kb.toFixed(1)} KB against the handbook's ${HB_BUDGET_KB} KB`);
  }
  return { mib, gz: MiB(gz), base, step: base.bytes != null ? MiB(page.length - base.bytes) : null, kb, bytes: page.length, gzBytes: gz, career, route, hb };
}

// ---------------------------------------------------------------------------
const files = manifestFiles();
for (const f of files)
  check(fs.existsSync(f), `manifest ${path.relative(ROOT, f)} does not exist`);
const refs = collectRefs(files.filter(f => fs.existsSync(f)));
const present = walkMedia(MEDIA);
// SCENERY VERSIONS (ED-2, 25 Oct): media/scenery/<island>/index.json is the scenery editor's list of named versions - world_boot.js
// fetches it by the island's id (no literal path to scan) - and it names its own version files (tools/scenery_version.js add)
// (MEDIA-ADDR, 27 Dec: or through the build's content address, getSync(window.FLYDIY_ADDR('media/scenery/' + ISL_ID + '/index.json')))
const sceneryIndexRead = WB => /getSync\('media\/scenery\/' \+ ISL_ID \+ '\/index\.json'\)/.test(WB) ||
  /getSync\(\(window\.FLYDIY_ADDR \? window\.FLYDIY_ADDR\('media\/scenery\/' \+ ISL_ID \+ '\/index\.json'\) : 'media\/scenery\/' \+ ISL_ID \+ '\/index\.json'\)\)/.test(WB);
const WB_SRC = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'world_boot.js'), 'utf8');
{ const WB = WB_SRC;
  const fetches = sceneryIndexRead(WB);
  for (const rel of present.filter(r => /^media\/scenery\/[a-z0-9_-]+\/index\.json$/.test(r))) {
    if (fetches && !refs.has(rel)) refs.set(rel, 'src/viewer/world_boot.js (SCN.versions)');
    let J = null; try { J = JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8')); } catch (e) {}
    check(!!(J && Array.isArray(J.versions)), `${rel} is a scenery versions index ({versions: [...]})`);
    for (const v of (J && J.versions) || []) { const f = rel.slice(0, -'index.json'.length) + (v && v.file); if (v && v.file && !refs.has(f)) refs.set(f, rel); } } }
// THE PLANE PICTURES (PLANE-RENDERS, 8 Nov): media/thumbs/index.json - and media/heroes/index.json - are the bakes' own lists
// (tools/thumb_bake.js { thumbs | heroes: { key: file } }), fetched by plane_thumb.js through a constant + 'index.json' (no
// literal media/ path to scan), naming the folder's files; thumb_bake's whole bake prunes the folder to its list. Red since
// THUMBS-ROUND3 (5 Nov) for want of this reading: 43 'orphans', every one of them named by the index
// MEDIA-ADDR (27 Dec, PICADDR + PICHEAL): the lists' indexes stay at media/<dir>/index.json, and the game asks for them through
// the build's content address (window.FLYDIY_ADDR: the same file, ?h=<8 hex>) - plane_thumb.js by its loadIndex(<CONST> +
// 'index.json', ...) whose fetch is fetch(addr(file)), fiche_board.js by fetch(window.FLYDIY_ADDR(BAKED + 'index.json')).
// The plain fetch(<CONST> + 'index.json') is read too. A reader that fetches the index by none of these reads nothing, and its
// pictures are orphans (the selftest's two rows)
function thumbsIndexRead(PT, dir) {
  if (!PT.includes("'media/" + dir + "/'")) return false;
  return /fetch\([A-Z]+ \+ 'index\.json'/.test(PT) || (/loadIndex\([A-Z]+ \+ 'index\.json'/.test(PT) && /function loadIndex\([^)]*\) \{\s*fetch\(addr\(file\)/.test(PT));
}
function fichesIndexRead(FB) {
  if (!FB.includes("'media/fiches/'")) return false;
  return /fetch\(BAKED \+ 'index\.json'\)/.test(FB) || /fetch\(\(window\.FLYDIY_ADDR \? window\.FLYDIY_ADDR\(BAKED \+ 'index\.json'\) : BAKED \+ 'index\.json'\)\)/.test(FB);
}
const PT_SRC = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'plane_thumb.js'), 'utf8');
const FB_SRC = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'fiche_board.js'), 'utf8');
{ const PT = PT_SRC;
  for (const dir of ['thumbs', 'heroes']) {
    const rel = 'media/' + dir + '/index.json';
    if (!present.includes(rel)) continue;
    const fetched = thumbsIndexRead(PT, dir);
    if (fetched && !refs.has(rel)) refs.set(rel, 'src/viewer/plane_thumb.js');
    let J = null; try { J = JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8')); } catch (e) {}
    check(!!(J && J[dir] && typeof J[dir] === 'object'), `${rel} is a plane-picture index ({${dir}: {key: file}})`);
    if (fetched) for (const f of Object.values((J && J[dir]) || {})) { const r = 'media/' + dir + '/' + f; if (!refs.has(r)) refs.set(r, rel); } } }
// PLANE-RENDERS R3: media/fiches/index.json, the official planes' baked fiches (tools/fiche_bake.js { fiches: { key: { pics: { view:
// file } } } }), fetched by fiche_board.js the same way; its pictures are named by it
{ const FB = FB_SRC, rel = 'media/fiches/index.json';
  if (present.includes(rel)) {
    const fetched = fichesIndexRead(FB);
    if (fetched && !refs.has(rel)) refs.set(rel, 'src/viewer/fiche_board.js');
    let J = null; try { J = JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8')); } catch (e) {}
    check(!!(J && J.fiches && typeof J.fiches === 'object'), `${rel} is a fiche index ({fiches: {key: {pics}}})`);
    if (fetched) for (const b of Object.values((J && J.fiches) || {})) for (const f of Object.values((b && b.pics) || {})) { const r = 'media/fiches/' + f; if (!refs.has(r)) refs.set(r, rel); }
    // PHYSICS-PAGES (12 Nov): the fiche's physics sections fetch, beside each fiche's side picture, its physics.json
    // (tools/fiche_physics_bake.js: one per fiche the index names), and once, media/fiches/references.json
    // (tools/fiche_reference_bake.js) - named by fiche_physics.js, so held both ways: each one present, none orphaned
    const FPs = path.join(ROOT, 'src', 'viewer', 'fiche_physics.js'), FP = fs.existsSync(FPs) ? fs.readFileSync(FPs, 'utf8') : '';
    if (fetched && /'physics\.json'/.test(FP))
      for (const b of Object.values((J && J.fiches) || {})) { const side = b && b.pics && b.pics.side; if (typeof side === 'string' && side.includes('/')) { const r = 'media/fiches/' + (typeof b.physicsAt === 'string' && b.physicsAt ? b.physicsAt : side.replace(/[^/]*$/, 'physics.json')); if (!refs.has(r)) refs.set(r, 'src/viewer/fiche_physics.js'); } }
    if (/'media\/fiches\/references\.json'/.test(FP) && !refs.has('media/fiches/references.json')) refs.set('media/fiches/references.json', 'src/viewer/fiche_physics.js'); } }
// EVERY OFFICIAL PLANE HAS ITS PICTURES AND ITS FICHE (WS-073, the user's register: "Some bundled aircraft (e.g.
// Archaeopteryx) have never had pictures generated; most new aircraft get side views, but several certified aircraft still
// lack fiches"). The official planes' pictures and fiches are BAKED (thumb_bake.js, fiche_bake.js), and nothing asked for
// them when a row joined the list: list:53/54 (the Ruckus pair), list:61, list:85 (the Archaeopteryx-alike), the LS4-alike
// and the two PC-6 cards came in after the last fiche bake (14-18 Nov) and shipped without one. So: every row of the player
// classes (fiche_bake's: reproduction, story, original, wip) whose file is in the tree has its thumb, its hero and its baked
// fiche under its picture key (fleet_screen / fiche_bake: p.thumb || 'list:' + n). A row without a file (an arch: picture
// alone) is the bakers' to skip, and so is this.
const OFFICIAL = ['reproduction', 'story', 'original', 'wip'];
function checkOfficialPlanes(rows, idx, exists) {
  let n = 0;
  for (const p of rows || []) {
    if (!p || OFFICIAL.indexOf(p.list) < 0 || !p.file || !exists(p.file)) continue;
    const k = p.thumb || (p.n != null ? 'list:' + p.n : null);
    if (!k) continue;
    n++;
    const miss = ['thumbs', 'heroes', 'fiches'].filter(d => !(idx[d] && idx[d][k]));
    check(!miss.length, `${k} (${p.name}, ${p.list}): no ${miss.join(' / ')} - bake it (tools/thumb_bake.js --keys ${k} [--hero]; tools/fiche_bake.js --only ${k})`);
  }
  return n;
}
const readIdx = (rel, field) => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'))[field] || {}; } catch (e) { return {}; } };
const PLANE_ROWS = (() => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'builds', 'lists', 'plane_lists.json'), 'utf8')).planes; } catch (e) { return null; } })();
const PLANE_IDX = { thumbs: readIdx('media/thumbs/index.json', 'thumbs'), heroes: readIdx('media/heroes/index.json', 'heroes'), fiches: readIdx('media/fiches/index.json', 'fiches') };
const fileIn = f => fs.existsSync(path.join(ROOT, f));
check(Array.isArray(PLANE_ROWS), 'builds/lists/plane_lists.json reads (the official planes)');
const officialN = checkOfficialPlanes(PLANE_ROWS, PLANE_IDX, fileIn);
console.log(`  the official planes: ${officialN} rows with a file, each with its thumb, hero and fiche asked`);
checkStore(refs, present);
// MEDIA ACCEPTED BY NAME (a media file the user accepted by its size; the gate holds it to that size - a re-encode that
// grows it is a new ask, not a silent pass)
const MEDIA_ACCEPTED = [
  { file: 'media/audio/music/yoiyami_sunset_plains_intro.cfae36cd.ogg', upToBytes: 479530,
    name: "G3380 STORY-INTRO: the opening's music, 'Sunset Plains' by Yoiyami (CC0), 40 s Ogg Vorbis, 468 KB - the user via the Game coordinator, 20 Oct ~16:30: \"Sunset plains is good\"" },
];
for (const a of MEDIA_ACCEPTED) {
  const f = path.join(ROOT, ...a.file.split('/'));
  check(fs.existsSync(f) && fs.statSync(f).size <= a.upToBytes, `${a.file}: accepted by name up to ${a.upToBytes} B (${a.name}) - ` +
    (fs.existsSync(f) ? fs.statSync(f).size + ' B now' : 'not on disk'));
}
checkNoCreep(files.filter(f => fs.existsSync(f)));
const art = checkArtifact();
// THE NAMED CHUNKS ARE IN THE TREE (A0 + Game, 13 Nov: a branch's (built) commit named career_core.<h8>.js in index.html
// and left the chunk out - `git add` of the built files without the new chunk: the trains rebuild, so master was safe,
// but a branch served as it stands (git archive, a preview) booted a career with no core). Every <name>.<h8>.js that
// index.html or dev.html names must be on disk AND tracked by git (in the index: a (built) commit that adds it passes;
// an untracked one is the trap). Outside a git checkout (an archive served) only the disk is asked.
function chunkNames(html) { return [...new Set((String(html).match(/\b[a-z][a-z0-9_]*\.[0-9a-f]{8}\.js\b/g) || []))].sort(); }
function checkChunks(pages, onDisk, tracked) {
  let n = 0;
  for (const [page, html] of pages) for (const name of chunkNames(html)) {
    n++;
    check(onDisk(name), `${page} names ${name}: not on disk beside it`);
    if (tracked) check(tracked.has(name), `${page} names ${name}: not tracked by git (git add it with the (built) commit - quote the glob so the old chunk's deletion goes in too)`);
  }
  return n;
}
let chunkTracked = null;
try { chunkTracked = new Set(execFileSync('git', ['ls-files', '--', '*.js'], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
  .split(/\r?\n/).filter(f => /^[a-z][a-z0-9_]*\.[0-9a-f]{8}\.js$/.test(f))); } catch (e) { chunkTracked = null; }
const chunkPages = ['index.html', 'dev.html'].filter(f => fs.existsSync(path.join(ROOT, f))).map(f => [f, fs.readFileSync(path.join(ROOT, f), 'utf8')]);
const chunkN = checkChunks(chunkPages, n => fs.existsSync(path.join(ROOT, n)), chunkTracked);
console.log(`  the named chunks: ${chunkN} (${chunkPages.map(([f, h]) => f + ': ' + (chunkNames(h).join(', ') || 'none')).join(' · ')})` +
  (chunkTracked ? ', each on disk and tracked by git' : ', on disk (no git checkout: tracking not asked)'));

// ---------------------------------------------------------------------------
if (process.argv.includes('--selftest')) {
  console.log('  --selftest: breaking each rule in turn');
  const cases = [
    ['an official plane with no fiche (WS-073)', () => {
      const before = fail.length;
      const row = (PLANE_ROWS || []).find(p => OFFICIAL.indexOf(p.list) >= 0 && p.file && fileIn(p.file) && PLANE_IDX.fiches[p.thumb || 'list:' + p.n]);
      const idx = Object.assign({}, PLANE_IDX, { fiches: Object.assign({}, PLANE_IDX.fiches) });
      if (row) delete idx.fiches[row.thumb || 'list:' + row.n];
      checkOfficialPlanes(row ? [row] : [], idx, fileIn);
      const caught = !!row && fail.length > before;
      fail.length = before;
      return caught; }],
    ['an official plane with no picture (WS-073)', () => {
      const before = fail.length;
      const row = (PLANE_ROWS || []).find(p => OFFICIAL.indexOf(p.list) >= 0 && p.file && fileIn(p.file) && PLANE_IDX.thumbs[p.thumb || 'list:' + p.n]);
      const idx = Object.assign({}, PLANE_IDX, { thumbs: {} });
      checkOfficialPlanes(row ? [row] : [], idx, fileIn);
      const caught = !!row && fail.length > before;
      fail.length = before;
      return caught; }],
    ['a manifest referencing a file that is not on disk', () => {
      const before = fail.length;
      checkStore(new Map([['media/tex/nothing.deadbeef.jpg', 'synthetic']]),
                 present);
      const caught = fail.length > before;
      fail.length = before;
      return caught; }],
    ['an orphan file no manifest references', () => {
      const before = fail.length;
      checkStore(refs, present.concat(['media/tex/planted.00000000.jpg']));
      const caught = fail.length > before;
      fail.length = before;
      return caught; }],
    // MEDIA-ADDR: with the addressed reading in, a true orphan beside the lists' pictures is still red ...
    ['an orphan dropped among the lists\' pictures (media/thumbs, media/fiches)', () => {
      const before = fail.length;
      checkStore(refs, present.concat(['media/thumbs/planted_orphan.webp', 'media/fiches/planted_orphan.webp']));
      const caught = fail.length >= before + 2;
      fail.length = before;
      return caught; }],
    // ... and a reader that stops asking for the index (no plain fetch, no loadIndex through addr, no FLYDIY_ADDR) reads nothing
    ['the lists\' readers asking for no index (the pictures would be orphans)', () => {
      const PT0 = PT_SRC.replace(/fetch\(addr\(file\)/g, 'fetch(file + 1').replace(/loadIndex\(([A-Z]+) \+ 'index\.json'/g, 'loadIndex($1 + \'x.json\'');
      const FB0 = FB_SRC.replace(/FLYDIY_ADDR\(BAKED \+ 'index\.json'\)/g, 'FLYDIY_ADDR(BAKED)').replace(/fetch\(BAKED \+ 'index\.json'\)/g, 'fetch(BAKED)');
      const live = thumbsIndexRead(PT_SRC, 'thumbs') && thumbsIndexRead(PT_SRC, 'heroes') && fichesIndexRead(FB_SRC);
      return live && !thumbsIndexRead(PT0, 'thumbs') && !thumbsIndexRead(PT0, 'heroes') && !fichesIndexRead(FB0); }],
    ['the scenery versions asked for by no index (its index would be an orphan)', () => {
      const WB0 = WB_SRC.split("'/index.json'").join("'/versions.json'");
      return sceneryIndexRead(WB_SRC) && !sceneryIndexRead(WB0); }],
    ['a scan that finds nothing at all', () => {
      const before = fail.length;
      checkStore(new Map(), []);
      const caught = fail.length > before;
      fail.length = before;
      return caught; }],
    ['base64 creeping back into a manifest', () => {
      const tmp = path.join(__dirname, '_media_selftest.tmp.js');
      fs.writeFileSync(tmp, 'const X = "data:image/png;base64,AAAA";');
      const before = fail.length;
      checkNoCreep([tmp]);
      const caught = fail.length > before;
      fail.length = before;
      fs.unlinkSync(tmp);
      return caught; }],
    ['an artifact too heavy on the wire', () => {
      const before = fail.length;
      const quiet = checkWire(WIRE_BUDGET_B);
      checkWire(WIRE_BUDGET_B + 1);
      const caught = quiet && fail.length === before + 1;
      fail.length = before;
      return caught; }],
    ['one build step that grows the page too much', () => {
      const before = fail.length;
      const quiet = checkStep(9e6, 9e6 - STEP_BUDGET_B, 'synthetic');
      checkStep(9e6, 9e6 - STEP_BUDGET_B - 1, 'synthetic');
      const caught = quiet && fail.length === before + 1;
      fail.length = before;
      return caught; }],
    ['the gzip measure on a real page', () =>
      // the wire number is the compressed page, not the raw one
      !!(art && art.gz > 0.1 && art.gz < art.mib * 0.6)],
    ['a chunk index.html names removed from the tree', () => {
      const before = fail.length;
      const gone = chunkNames(chunkPages.length ? chunkPages[0][1] : '')[0] || 'career_core.00000000.js';
      const pages = chunkPages.length && chunkNames(chunkPages[0][1]).length ? chunkPages : [['index.html', '"' + gone + '"']];
      const quiet = (() => { const b = fail.length; checkChunks(pages, () => true, new Set(chunkNames(pages[0][1]))); const q = fail.length === b; fail.length = b; return q; })();
      checkChunks(pages, n => n !== gone, new Set(chunkNames(pages[0][1]).filter(n => n !== gone)));
      const caught = quiet && fail.length === before + 2;   // (gone from the disk and from git: both rows red)
      fail.length = before;
      return caught; }],
    ['a data: payload past what the fonts cost', () =>
      dataBytes('data:font/woff2;base64,' + 'A'.repeat(500 * 1024)) / 1024
        > DATA_BUDGET_KB],
  ];
  let bad = 0;
  for (const [name, run] of cases) {
    let ok = false;
    try { ok = !!run(); } catch (e) { ok = false; }
    console.log(`  selftest ${ok ? 'caught  ' : 'MISSED  '}${name}`);
    if (!ok) bad++;
  }
  check(bad === 0, `${bad} rule(s) cannot be broken — those checks are inert`);
}

// ---------------------------------------------------------------------------
const byDir = {};
for (const rel of present) {
  const d = rel.split('/').slice(0, 3).join('/');
  const st = fs.statSync(path.join(ROOT, ...rel.split('/')));
  (byDir[d] = byDir[d] || { n: 0, b: 0 }).n++;
  byDir[d].b += st.size;
}
for (const d of Object.keys(byDir).sort())
  console.log(`  ${d}: ${byDir[d].n} files, ${(byDir[d].b / 1048576).toFixed(2)} MB`);
console.log(`  ${refs.size} references from ${files.length} manifests, ` +
  `${present.length} files in media/` +
  (art ? ` · index.html ${art.mib.toFixed(2)} MiB, ` +
         `${art.gz.toFixed(2)} MiB gzipped (budget ${WIRE_BUDGET_MIB}), ` +
         (art.step != null
           ? `${art.step >= 0 ? '+' : ''}${(art.step * 1024).toFixed(1)} KB over ${art.base.at} (budget ${STEP_BUDGET_MIB * 1024} KB), `
           : `step not measured: ${art.base.why}, `) +
         `data: ${art.kb.toFixed(0)} KB (budget ${DATA_BUDGET_KB})` : ''));
if (art) console.log(`  index.html ${art.bytes} B (${(art.bytes / 1024).toFixed(1)} KB, ${(art.gzBytes / 1024).toFixed(1)} KB gzipped)` +
  (art.career ? ` · the career core ${art.career.name} ${art.career.kb.toFixed(1)} KB (${art.career.gzKb.toFixed(1)} KB gzipped; budget ${CAREER_BUDGET_KB} KB), fetched by a career / ?map=1 / ?freight=1 boot alone` : '') +
  (art.route ? ` · the route drawing ${art.route.name} ${art.route.kb.toFixed(1)} KB (${art.route.gzKb.toFixed(1)} KB gzipped; budget ${ROUTE_BUDGET_KB} KB), fetched when the drawing is opened or a route is armed` : '') +
  (art.hb ? ` · the handbook ${art.hb.name} ${art.hb.kb.toFixed(1)} KB (${art.hb.gzKb.toFixed(1)} KB gzipped; budget ${HB_BUDGET_KB} KB), fetched by an async tag on the loading screen, never while the lessons are hidden` : ''));
if (fail.length) {
  for (const f of fail) console.log('  FAIL ' + f);
  console.log('GATE MEDIA: FAIL');
  process.exit(1);
}
console.log('GATE MEDIA: PASS');
