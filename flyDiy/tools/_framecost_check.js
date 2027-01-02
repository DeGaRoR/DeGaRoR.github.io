#!/usr/bin/env node
// _framecost_check.js - GATE FRAMECOST (G1010-G1014): what a frame and a boot step cost, COUNTED, and ratcheted.
//
// WHY (2026-09-27): the render CPU at the Jolene taxi grew from 11.0 to 14.7 ms (48 -> 43 fps delivered, the old stock
// plane, pinned 60) across eight landings, each with a green battery. The draw counts had not moved (1184 main, 429
// shadow, 252 programs); a live profile spread the cost over three's per-draw path (uniformMatrix4fv 65 ms a second of
// taxi, the renderer's internals ~140, updateMatrixWorld 46, onBeforeRender 12, the frustum 12, terrainH + grHeight
// 27). No gate counted per-frame WORK, so any session could add some in silence. This one counts it.
//
// HOW. THE PAGE ITSELF, IN NODE (tools/_page_node.js): dev.html's scripts in their order, the real three.js r186 on a
// RECORDING WebGL2 (tools/_fake_gl.js makeGL: every call, the uniform / buffer / texture bytes, the programs reflected
// off their GLSL so three uploads what a driver would make it upload), a small document (tools/_page_dom.js) and a
// VIRTUAL clock (every timer and frame on it, Math.random seeded) - deterministic, node only, no GPU. For each build
// (the default Cub - the first boot, no working build - and the metal Cessna, builds/cessna172r_2026-11-08.json) the
// garage boots, `Roll out` is pressed, the roll-out screen runs, the flight is PAUSED (the pause button: FLYDIY_HELD,
// every clock still) and two VIEWS are rendered N frames each through the page's own loop:
//   stand   the aeroplane on HOME's stand, the chase camera settled;
//   taxi    the aeroplane put on a PINNED pose half-way along the taxi route the pilot plans from that stand (TAXI_PIN:
//           patternPath as DEPART plans it, 951 m, s = 475; placed as the skip-to-line-up places it), the chase
//           camera settled. The live route's half-way point is reported beside the pin.
// PER FRAME (the MEDIAN of N frames after a warm-up, counter by counter) it counts: draws by pass (main, shadow, other), every GL call, programs used and switched,
// texture binds, uniform uploads by kind (calls and bytes), buffer and texture uploads (calls and bytes),
// renderer.render calls, Object3D.updateMatrixWorld and updateMatrix calls, custom onBeforeRender / onAfterRender /
// onBeforeShadow callbacks (object and material), frustum tests, the world's terrainH and the raster's grHeight
// (premises terrainFast) calls. PER BOOT STEP (BOOT.run's own list: the garage boot and the roll-out screen, plus the
// scripts' evaluation) the same GL units and the program links.
//
// THE AEROPLANE'S SHADOW (G3110, 14 Dec): the views run paused, so the craft's cascade stands cached and draws nothing in
// their medians; a last window at the taxi pose ('craftsh') draws every shadow map every frame and counts the aeroplane's
// shadow draws - all, the fold's (PLANE-FOLD A), the casters casting themselves, by pass and by owner - ratcheted like a view.
// THE RATCHET: tools/perf/framecost_baseline.json. A count above its baseline by more than the tolerance (TOL: 1 %
// and a small absolute slack) is RED; a fall is reported ("ratchet down: run --update"). A rise is admitted only by an
// ALLOW entry below, with its reason and its G-number (GATE ASSETS' rule). `--update` rewrites the baseline and prints
// the diff. Every run prints the table: view x counter, baseline vs now.
// THE GATE PROVES IT CAN SEE: after the views, on the Cub's stand, three injected regressions are measured through the
// same comparison and each must be RED - (a) an onBeforeRender on 100 drawn meshes, (b) a uniform set per frame on
// every material, (c) matrixAutoUpdate forced on the static props.
//
//   node tools/_framecost_check.js              the gate (two builds in parallel child processes)
//   node tools/_framecost_check.js --update     rewrite the baseline, print the diff
//   node tools/_framecost_check.js --json out   also write the whole census
//   node tools/_framecost_check.js --census cub|cessna [--frames N]   one build's census as JSON (the child)
//   FRAMECOST_WORKERS=1   the census with the page's house worker on (G830; the harness's Worker shim, a cold cache)
//   node tools/_framecost_check.js --compare a.json b.json   which counts differ between two censuses (the bisect's)
//   FRAMECOST_QUERY='raster=1'  a URL query for the page (hold a default equal across commits in a bisect)
//   FRAMECOST_METLAKATLA=1  a view in the middle of Metlakatla (with FRAMECOST_QUERY=town=1; the kit's A/B: &townkit=0), C3c
//   FRAMECOST_FLEET=1   (G2225, FLEET-PROPS B) THE FLEET STOOD: the six validated airframes saved and tied down outside at
//                       HOME (tools/perf/fleet_b_set.js), ?fleet=1, their bakes from tools/_fleet_synth.js (no GPU here: a box
//                       soup as each rung - a real bake's draws, uploads and programs, its own triangles); the census
//                       gains `fleet` (stood, decoded, each prop's level per view). A census of an option, never the
//                       gate's verdict: compare it with the plain census (--compare a.json b.json) to NAME the fleet's cost
//   FRAMECOST_RASTER_TRACE=f    every premises raster read to f (tools/_rastercache_bench.js --trace, G735)
// READING THE COUNTS. They are the page's work on THIS harness: exact and repeatable, not a browser's. What the page
// budgets in milliseconds (the forest fill, the premises stream, the prewarms) runs on the virtual clock, where
// performance.now() moves 10 us a call - so a streamer does its work in fewer, fuller frames than in Chrome, and the
// first frames after the reveal carry streaming (the fill's terrainH) the browser spreads wider. Two runs of one tree
// give the same numbers to the last digit (checked: 0 of 433 values differ); the page's own JS dominates the wall
// (~3 min a build on the 4-core cloud box, ~3.6 GB each: the shakedown's solver, the editor, the parked captures
// without a Worker, the world step).
'use strict';
const fs = require('fs'), path = require('path');
const { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..');
const BASE_FILE = path.join(__dirname, 'perf', 'framecost_baseline.json');
// THE SHEETS (REDS 24 Dec; the user's yes via A0 to the harness fix of reds-fcld-1). The recording GL draws nothing, so the
// forest bake's async read-back of each impostor sheet came back all zeros, every sheet was judged EMPTY and baked again up
// to 4 times (LADDER-2 49b2979a0: the retries, one a frame) - the landing rows' draws, gl.calls and pixel-pack uploads were
// those retries, a cost no browser pays (a 3080 and a 1060 log: 54 sheets, 54 GOOD at try 0). The GL now answers the sheet
// reads with the median real sheet (tools/perf/imp_sheet_stats.json) and plants ONE empty read on the Cub, so the retry path
// still runs here: the sheet row below holds that every read was the sheet's and answered, that the planted read was judged
// EMPTY and baked again once, and no other sheet was. The baseline moved DOWN with this change (the user's ruling, 24 Dec).
const SHEET_STATS = JSON.parse(fs.readFileSync(path.join(__dirname, 'perf', 'imp_sheet_stats.json'), 'utf8'));
// a held row's own words (the baseline's namedRed): 'NAMED RED <owner>: <why> - '
const namedRed = (build, key) => { try { const B = JSON.parse(fs.readFileSync(BASE_FILE, 'utf8')); const r = B.namedRed && (B.namedRed.rows || []).find(x => x.build === build && x.key === key);
  return r ? 'NAMED RED ' + r.ws + ': ' + r.why + ' - ' : ''; } catch (e) { return ''; } };
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const flag = k => argv.includes('--' + k);
const UPDATE = argv.includes('--update');
const FRAMES = +opt('frames', 12), WARM = +opt('warm', 6);
const BUILDS = { cub: null, cessna: 'builds/cessna172r_2026-11-08.json' };

// THE TOLERANCE: the counts are exact on one tree (the clock is virtual); the slack absorbs a frame whose periodic
// work (a probe, a cascade every other frame) lands on the other side of the window after an unrelated change
const TOL = { rel: 0.01, abs: 2 };
// ALLOW: a rise admitted, with its reason and its G-number - { key: 'view/counter' or 'boot/step/counter' (a prefix
// ending in '/' admits the whole row), build: 'cub'|'cessna'|'*', upTo: the admitted value (or Infinity) - or rise: the
// admitted rise over the baseline (G1119: a cost measured as a difference, held whatever baseline the assembly re-takes) -, why, g }.
// e.g. { key: 'stand/draws.shadow', build: '*', upTo: 760, why: 'the craft-only cascade: the aeroplane drawn into its own map', g: 'G1100' }
//      { key: 'boot/rollout:compile/', build: '*', why: 'the contact-shadow pass links its programs under the screen', g: 'G1101' }
// An entry admits a rise until the next --update takes it into the baseline; then it is dead and should go.
// THE RE-BASELINE OF 2 DEC 2026 (PERF-LEAD, A0-approved; the master red since ~7 Nov tied step by step - the bisect,
// D:/Dev/flydiy-notes/evidence/fc-bisect-1201, MASTER-RED-LEDGER.md). Taken on master 6db7c7313 (L40U). ACCEPTED into it,
// each with its reason and date:
//   - the restored old hangar and its field (restore-steps, L40a 13 Nov): premises +32, rail +20, roads +15, cabin +9 draws;
//   - the user's bumpiness ribbons (afb-0220-b3-2, L40F 17 Nov): +1.16 M stand triangles (TERRAINMATCH named them, A0 accepted);
//   - scenery-ship-24/30 (L40T 1 Dec): the new sites' triangles (+1.6 M), the town step's samples, the world build's;
//   - perf-lead-20 (L40T): the programs cut moved links into garage:compile (the boot's total 578 -> 537);
//   - perf-lead-24 (L40U 2 Dec): the herds' far levels instanced - bufferSubData +10 calls / +18 KB a frame, the scene hook;
//   - ws138-kit-5 (L40U): two runway glow Points on the shared rwyGlowBefore (onBeforeRender +2);
//   - the winch (WS-126), the buoys (perf-lead-22), the herds' draws: FIXED - their falls are in it.
//   - ACCEPTED 2 DEC 2026 (PERF-LEAD, A0 "yes to (a)"; perf-lead-29): the L40T uniform rise, TIED BY VALUE to perf-lead-20 - the
//     user's approved cut (30 Nov, "Yes, make the ready"): its one-state scuff (scuffopt: cub gl.uniform4fv +138 stand / taxi,
//     cessna +78 stand - fewer programs, the same uniforms uploaded per draw) and its one clear-coat class (ccall: cub
//     gl.uniform2f +14 stand / taxi, cessna gl.uniform4f +14 stand, gl.uniform2f +17 taxi). The bisect's censuses
//     (fc-bisect-1201: pl20_on_master_cub, pl20_off_scuffopt / _ccall) put each rise on its option to the count. The 7 rows
//     left namedRed and their baselines are the counts measured on L40U.
// THE STEADY VIEWS: the views count once the cover rings' grows have ended (ringsIdle reads `growing`), the grow's cost in its
// own row (grow.texSubImage2D). The named reds (the baseline's namedRed - held RED until they close) are ALL CLOSED (6 Dec,
// the baseline's `fixed`): WS-154's walk (perf-lead-31: the far and parked animals' rigs out of the walk, the strip stones
// frozen - updateMatrixWorld 16 538 -> 10 270, updateMatrix 5 114 -> 4 277 on the cub's stand) and the roll-out click's links
// (perf-lead-28: the prop library's cube variants prelinked, 7 -> 3). A new held row goes back in namedRed the same way.
const ALLOW = [
  // WS-955 LIVE-DEPTH (2 Jan 2027, the user: "get the patch out"): the clouds march at the composite quad's turn, inside the scene pass - ONE callback a frame (clouds.js
  // compMesh.onBeforeRender -> liveMarch), the same march as before at another moment (3080 / 1060: no more work a frame). On top of each build's own row above it (8 and 14)
  { key: 'stand/cb.onBeforeRender', build: 'cub', rise: 5, why: 'LIVE-DEPTH: the cloud composite marches at its own turn, one callback a frame, over the crew rows (4)', g: 'WS-955' },
  { key: 'stand/cb.onBeforeRender', build: 'cessna', rise: 11, why: 'LIVE-DEPTH: the cloud composite marches at its own turn, one callback a frame, over the crew rows (10)', g: 'WS-955' },
  { key: 'taxi/cb.onBeforeRender', build: 'cub', rise: 5, why: 'LIVE-DEPTH: the cloud composite marches at its own turn, one callback a frame, over the crew rows (4)', g: 'WS-955' },
  { key: 'taxi/cb.onBeforeRender', build: 'cessna', rise: 11, why: 'LIVE-DEPTH: the cloud composite marches at its own turn, one callback a frame, over the crew rows (10)', g: 'WS-955' },
  // WS-206 + WS-298 (A0 25 Dec; every callback named by the harness's owner trace, 9882a6fff8 (the baseline's 4) vs 00457e2f3 (7)):
  // lakes:under (LAKE-UNDER fcb51b4308), road:merged + pavement:under (the ROAD-CULL guard 72f6308b1e), each once per frame. Bound to 4 -> 7
  { key: 'stand/cb.onBeforeRender', build: '*', rise: 3, why: 'three per-frame callbacks, each named by the owner trace: LAKE-UNDER lakes:under (fcb51b4308, WS-206) +1; ROAD-CULL guard road:merged + pavement:under (72f6308b1e, WS-298) +1 each, on master since 23 Dec', g: 'WS-206' },
  { key: 'taxi/cb.onBeforeRender', build: '*', rise: 3, why: 'three per-frame callbacks, each named by the owner trace: LAKE-UNDER lakes:under (fcb51b4308, WS-206) +1; ROAD-CULL guard road:merged + pavement:under (72f6308b1e, WS-298) +1 each, on master since 23 Dec', g: 'WS-206' },
  // G4180 (GRASS-CARDS, the user 16 Nov: "all mown grass needs to be addressed through grass cards"; variant B on by default, page
  // NfFjULHhqZg4itbvcgQBAS): the lawn ring's cells ask the ground's height at their squares - measured lawn ON vs OFF on one tree
  // (claude/grass-cards on L40e + grass-edge, 17 Nov 06:30): the stand +8 (Cub) / +10 (Cessna) grHeight, the only counter the lawn
  // alone turns red. Its other rises ride keys already red from L40e / grass-edge: stand draws.main +21, taxi draws.main +30, taxi
  // uniform1f +12, stand terrainH +4.5; and it LOWERS the taxi's triangles by 4.8 M and the roll-out's ground lookups by 48 000
  // (17 Nov 13:10, on grass-edge-2 with the D default - 4 m cells: lawn ON vs OFF on one tree, +13 Cub / +15 Cessna over the baseline 17 / 15)
  { key: 'stand/world.grHeight', build: '*', rise: 16, why: 'the lawn ring (grass cards on the mown ground) asks the ground under its squares', g: 'G4180' },
  // ...and the cards' own models in the reachable catalogue (trees.js treeReachOf: grass_plates, 6 models, 3 maps of 512x256) are warmed
  // and parked with the roll-out like every species: the landing step's +40 frustum tests (lawn ON and OFF alike, absent on untouched
  // grass-edge-2 fc7583c8c; its +39 draws / +516 GL calls ride keys grass-edge-2 already turns red), the stand's +70 KB of map uploads
  { key: 'boot/rollout:landing/three.frustumTests', build: '*', rise: 48, why: 'the grass cards (grass_plates) warmed with the reachable catalogue at the roll-out', g: 'G4180' },
  // G3774 (DMG-LOOKS ON BY DEFAULT, the user 10 Nov: "absolutely no reason not to"): the member pools and their slot
  // textures parked with the world (worldSettle) - measured OFF (?dmglook=0) vs ON on one build (Deform 10 Nov 22:08):
  // the Cub's boot +10 GL calls in garage:images and +11 in garage:worldCompile, +2 MiB; no draw, program or frame
  // counter moved at the stand or the taxi (Cub and Cessna)
  { key: 'boot/garage:images/gl.calls', build: '*', rise: 12, why: 'the wreck members pools parked (DMG-LOOKS on by default)', g: 'G3774' },
  { key: 'boot/garage:worldCompile/gl.calls', build: '*', rise: 12, why: 'the wreck members pools parked (DMG-LOOKS on by default)', g: 'G3774' },
  // G3961 (HOME-LAYOUT, the user validated the plan 9 Nov ~20:10 via A0; L36d's red): SCENERY - the start's stand moved 60 m along
  // HOME's row and its ways out were redrawn down the taxiways' Y, so the taxi view is measured at ANOTHER place on ANOTHER route
  // (now on 13/31 at (263.5, 727.6), heading 0.716): a different scene, not the old one costing more - its triangles fell
  // (13.04 -> 12.89 M) and its shadow draws with them; the main draws rose 844 -> 1068 (Cub) / 854 -> 1084 (Cessna) and the
  // Cub's uniform2f 45 -> 95 with what that place sees
  { key: 'taxi/draws.main', build: 'cub', rise: 260, why: 'the taxi view measured at another place: HOME\'s start moved with the user\'s layout (SCENERY)', g: 'G3961' },
  { key: 'taxi/draws.main', build: 'cessna', rise: 260, why: 'the taxi view measured at another place: HOME\'s start moved with the user\'s layout (SCENERY)', g: 'G3961' },
  { key: 'taxi/gl.uniform2f', build: 'cub', rise: 60, why: 'the taxi view measured at another place: HOME\'s start moved with the user\'s layout (SCENERY)', g: 'G3961' },
  // G3340-G3341 (DASH-REDESIGN, the user validated it 18 Oct): the arch dash and the flexible dial layout - the Cub's
  // garage seed walks +704 matrix updates (17652 -> 18356, +4 %) and its restore +28 (778 -> 806): the dash's new pieces
  // and the dials that now fit the plate instead of overflowing (this branch is master + the dash alone; the
  // Cessna's restore 2269 -> 4553 is master's own, not admitted here)
  { key: 'boot/garage:seed/three.updateMatrixWorld', build: 'cub', rise: 900, why: 'the arch dash and the dials that now fit (G3341 flexible layout)', g: 'G3340' },
  { key: 'boot/garage:restore/', build: 'cub', rise: 40, why: 'the arch dash and the dials that now fit (G3341 flexible layout)', g: 'G3340' },
  // G2802 (AVIONICS-GPS phase 2, the user 22 Oct: "the electrics as real 3D parts ... breakers"): the breaker row on the
  // dash - five scene objects a breaker (its seat on the plate, the collar, the moving button group, the button, the
  // band), 9 on the Cub (45 objects) and 15 on the Cessna (75), walked ~28 times in the garage seed. Measured 22 Oct on
  // the same box against a clean origin/master worktree: the Cub's seed 18356 (master, G3340 admitted) -> 19625
  // (+1269), its restore 806 -> 853 (+47); the Cessna's seed ~25365 (master, in tolerance) -> 27361 (+1996). The
  // Cessna's restore (master 4553, here 4841) stays master's own red, not admitted here (G3340's note).
  { key: 'boot/garage:seed/three.updateMatrixWorld', build: 'cub', rise: 2050, why: 'the breaker row as real parts (G2802) on top of the arch dash (G3340: +704)', g: 'G2802' },
  { key: 'boot/garage:restore/', build: 'cub', rise: 90, why: 'the breaker row as real parts (G2802) on top of the arch dash (G3340: +28)', g: 'G2802' },
  // COMMS-SECTION + COMMS-GPS-ELT (L36a, 9 Nov; AVIONICS): the FRAMECOST Cessna (cessnaMetal, a flatPair GPS) walks +3842 matrix
  // updates in its garage seed (25365 -> 29207): the aerials re-hung under the Communications part and the roof GPS puck
  // drawn for a panel GPS - a one-off garage seed walk, no frame cost (the Cub +1078, inside its slack)
  { key: 'boot/garage:seed/three.updateMatrixWorld', build: 'cessna', rise: 3900, why: 'the Communications part re-hung aerials (comms-section) and the roof GPS puck for a panel GPS (comms-gps-elt): a one-off garage seed walk, no frame cost', g: 'COMMS-SECTION' },
  { key: 'boot/garage:seed/three.updateMatrixWorld', build: 'cessna', rise: 2100, why: 'the breaker row as real parts (G2802): 15 breakers, 75 objects', g: 'G2802' },
  // G2808.2 (the user 25 Oct: "Fix everything. Wysiwyg"): the billed things drawn on the Cessna's dash - the NAV head and
  // the hour meter (two dials with their bezels, posts and screws), the slip ball, the ammeter's needle, the tapes
  { key: 'boot/garage:seed/three.updateMatrixWorld', build: 'cessna', rise: 2750, why: 'the breakers (G2802, 2100) and the NAV head, the hour meter, the slip ball, the ammeter needle drawn (G2808.2)', g: 'G2808' },
  // G1975.2 (DEADWOOD-BRIGHT, the user's call 2026-10-07): the snags dealt by the MIXES' own dead share (TREE_MIX.mixDead ON;
  // pine_georgeous was 53 % dead off its collection's share): the living trees that replace the snags carry 2-4x their
  // triangles - the Cub's stand +84 141 tris (+0.48 % of the frame) against the same code with ?mixdead=0 (census pair,
  // 2026-10-07); taxi unchanged (-480), draws -2. The near tier at the stand moves 0..+11 % with what the streamer has dealt
  { key: 'stand/tris.main', build: 'cub', upTo: 17710000, why: 'the snags by the mixes own share: living trees in place of snags (+84 141 at the stand vs ?mixdead=0)', g: 'G1975.2' },
  { key: 'stand/tris.main', build: 'cessna', upTo: 17835000, why: 'the snags by the mixes own share: living trees in place of snags (+84 141 at the Cub stand vs ?mixdead=0)', g: 'G1975.2' },
  // G2055 (WHEEL-AO, 2026-10-06): the contact blobs' per-instance attribute is a vec4 (halo, core, the core's radii) where
  // G1002's was a float: 8 x 16 B in place of 8 x 4 B uploaded a frame while a wheel is down (+96 B, Cub and Cessna, the
  // same draws and programs - against a master whose parked cook was made stale alike, tools/perf A/B in HANDOVER G2055)
  { key: 'stand/bytes.bufferSubData', build: '*', rise: 100, why: 'the contact blobs vec4 instance attribute (G1002 had a float)', g: 'G2055' },
  { key: 'taxi/bytes.bufferSubData', build: '*', rise: 100, why: 'the contact blobs vec4 instance attribute (G1002 had a float)', g: 'G2055' },
  // G2090 (WATER-LOOK): THE WET BODY'S SPRAY POOL - one instanced sprite batch for every landplane, made with the build and kept
  // HIDDEN in the world scene (no draw, nothing per frame: stand / taxi unchanged to the count), its program linked by the
  // garage's world compiles (the town step's prewarm, the snapshot's) instead of on a ditching's first contact: +1 link and
  // +11 GL calls at garage:town, +2 links at garage:snapshot (Cub and Cessna, both-stale A/B against 068584d6)
  { key: 'boot/garage:town/gl.calls', build: '*', rise: 14, why: 'the wet-body spray pool linked by the town step world compile (hidden, never drawn dry)', g: 'G2090' },
  { key: 'boot/garage:town/links', build: '*', rise: 1, why: 'the wet-body spray pool linked by the town step world compile', g: 'G2090' },
  { key: 'boot/garage:snapshot/links', build: '*', rise: 2, why: 'the wet-body spray pool in the snapshot compile states', g: 'G2090' },
  { key: 'boot/garage:snapshot/gl.calls', build: '*', rise: 30, why: 'the same two links', g: 'G2090' },
  // G2115-G2119 (TERRAIN-MATCH, 2026-10-06): the 1 m contact tier under the aeroplane (ground_tier.js: one draw of the patch's
  // material at the stand and the taxi pin - its maps bound, its uTier and the hook's uniforms), its per-frame read of the ground
  // under the craft, and at the world step the pavement rows refined where the ground curves (pavement.js REFINE: heightAt at
  // every tested midpoint) and the over-runs' patch chunks. Measured against a base with an equally stale parked cook (A0
  // re-cooks at the train; the stale cook alone is the other 24 rows on any source branch). The patch's skirts between the
  // chunks of a block went (bufferData -9.8 MB at the world step; tris down)
  { key: 'stand/gl.bindTexture', build: '*', rise: 14, why: 'the contact tier: one draw of the patch material', g: 'G2118' },
  { key: 'taxi/gl.bindTexture', build: '*', rise: 14, why: 'the contact tier: one draw of the patch material', g: 'G2118' },
  { key: 'stand/gl.uniform1fv', build: '*', rise: 4, why: 'the contact tier\'s draw', g: 'G2118' },
  { key: 'taxi/gl.uniform1fv', build: '*', rise: 4, why: 'the contact tier\'s draw', g: 'G2118' },
  { key: 'stand/gl.uniform4f', build: '*', rise: 6, why: 'the contact tier\'s draw (uTier, the patch\'s own and the tier\'s)', g: 'G2118' },
  { key: 'taxi/gl.uniform4f', build: '*', rise: 6, why: 'the contact tier\'s draw (uTier, the patch\'s own and the tier\'s)', g: 'G2118' },
  // VEG-ROOT (10 Nov, A/B on the box: median and p99 unchanged on gamer and laptop): each plant species of the stand's ring carries
  // its own uRoot (its height sets where the root shade ends), so a switch between two of them uploads one vec4 - +6 uniform4f a
  // frame at HOME's stand. One entry holds both rises (G2118's 6 + these 6): entries do not add.
  { key: 'stand/gl.uniform4f', build: '*', rise: 12, why: 'the contact tier\'s draw (G2118, 6) + the plants\' root shade, one uRoot per species (6)', g: 'G2571' },
  { key: 'boot/garage:frames/world.terrainH', build: '*', rise: 10, why: 'the contact tier\'s per-frame read of the ground under the craft (its height over it)', g: 'G2118' },
  { key: 'boot/garage:frames/bytes.uniforms', build: '*', rise: 30000, why: 'the contact tier\'s draw in the garage step\'s frames', g: 'G2118' },
  { key: 'boot/garage:world/world.terrainH', build: '*', rise: 75000, why: 'the pavement rows refined where the ground curves (REFINE\'s tested midpoints) and the over-runs\' chunks', g: 'G2117' },
  { key: 'boot/garage:world/world.grHeight', build: '*', rise: 240000, why: 'the same reads through the premises raster', g: 'G2117' },
  // PILOT-REDS recut-5 (DESTTO, 97f60c686e) + GROUND-CEIL (28428f22f7 / 2a9af94182): THE PATTERN OVERLAY'S LONGER WAY OUT.
  // HOME's declared way out meets the centreline past hold0, so out[0] now backtracks to the end's U-turn (stand>tx0>tx1>tx2>c0
  // >l0a>l0b>l0c>d0>hold0, was ...>c0>hold0). app.js patternVisFor (hidden by default) samples every route at 1 m, one
  // world.terrainH a sample: 2689 -> 2873, +184 (JOB bootreads-1, W6). It is built at every applyRoute: at script load (app.js
  // 24045 setAircraft -> applyRoute, the census's 'scripts' phase), in the 'aircraft' step (25505), and in 'spec' and the
  // roll-out's 'click' (both rows already open: G1021, G1027). Counted by JOB ringprobe-1 (W6) on 96ec1b2c (P8) -> 97f60c68 (P9),
  // P9 = v4 to the read; GROUND-CEIL's share = P8 - this baseline:
  //   aircraft terrainH  cub 2948 -> 2952 (GROUND-CEIL +4) -> 3136 (DESTTO +184); cessna 2968 -> 2972 (+4) -> 3156 (+184)
  //   aircraft grHeight  cub  502 ->  505 (GROUND-CEIL +3) ->  542 (DESTTO +37);  cessna  522 ->  526 (+4) ->  563 (+37)
  //   scripts  terrainH  cub and cessna 2949 -> 2953 (GROUND-CEIL +4) -> 3137 (DESTTO +184)
  // The grHeight rise is the memo misses of those reads. Once per applyRoute, never per frame. Not admitted here because already
  // open, and named so they are not hidden: garage:ring +376,836 terrainH is MOVED, not added (garage:settle -375,792: the last
  // grant of the ring's fill ends one unit later on the harness's virtual clock, the Cub now as the Cessna always was); the
  // Cub's stand tris.main +164,891 is that cover ring one step further grown at the census (coverRing 2,565,560 -> 2,731,726, the
  // Cessna's 2,736,038 unchanged). Small wins on the pile (A0 27 Dec): the overlay built only when a layer is on, and once a boot
  { key: 'boot/garage:aircraft/world.terrainH', build: '*', rise: 188, why: 'the hidden pattern overlay at 1 m on HOME\'s longer way out (DESTTO +184) and GROUND-CEIL\'s +4', g: 'DESTTO + GROUND-CEIL' },
  { key: 'boot/garage:aircraft/world.grHeight', build: 'cub', rise: 40, why: 'the memo misses of those reads (DESTTO +37) and GROUND-CEIL\'s +3', g: 'DESTTO + GROUND-CEIL' },
  { key: 'boot/garage:aircraft/world.grHeight', build: 'cessna', rise: 41, why: 'the memo misses of those reads (DESTTO +37) and GROUND-CEIL\'s +4', g: 'DESTTO + GROUND-CEIL' },
  { key: 'boot/garage:scripts/world.terrainH', build: '*', rise: 188, why: 'the same overlay built at script load (setAircraft -> applyRoute, app.js 24045): DESTTO +184 and GROUND-CEIL\'s +4', g: 'DESTTO + GROUND-CEIL' },
  // G1710 (SND-BOOMBOX, train 34 2026-10-05): the garage radio - the boombox prop and its halo in the shed - drawn at the
  // editor step: +56 GL calls, +328 B of uniforms (Cub and Cessna alike)
  { key: 'boot/garage:editor/gl.calls', build: '*', rise: 60, why: 'the boombox prop and its halo in the shed', g: 'G1710' },
  { key: 'boot/garage:editor/bytes.uniforms', build: '*', rise: 400, why: 'the boombox prop and its halo in the shed', g: 'G1710' },
  // G1335 (LAKE-HOLES, train 30 2026-10-04): THE LAKEBEDS CARVED, THE GROUND DRAWN WHOLE - no hole cut at the shore, the
  // carved bed and its skirts drawn as ground: taxi main triangles +185.8 k (+1.4 %, Cub and Cessna, the cook fresh); the
  // strict gate's taxi render / loop rows in slack
  { key: 'taxi/tris.main', build: '*', rise: 190000, why: 'the carved lakebeds and their skirts drawn as ground (no holes at the shore)', g: 'G1335' },
  // G1357 v2 (LIGHT-SMOOTH, 2026-10-04): THE FRAME CATCHER decides on the GPU - two tiny draws a frame (the 64 x 36 copy into
  // its ring slot, the one-pixel decision into a 1 x 1 target inside an occlusion query) instead of v1's readback a frame:
  // +2 quads (4 triangles) and their target binds, measured +3.5 bindFramebuffer / +4 tris.other at the Cub's taxi
  { key: 'taxi/gl.bindFramebuffer', build: '*', rise: 4, why: 'the two draws a frame of the frame catcher bind their small targets (no readback a frame)', g: 'G1357' },
  { key: 'taxi/tris.other', build: '*', rise: 4, why: 'the two fullscreen quads of the frame catcher (64 x 36 and 1 x 1)', g: 'G1357' },
  // (G1119.1: the four G1119 REVEALCAM rise rows are gone. The stand's +36 shadow draws were never a reveal-eye cost but
  // the OLD baseline's undercount: before G1119 the stand's near casters streamed in late and render_world's 30-frame
  // nearTag pass put them in the near map INSIDE the counted window (odd frames 29 -> 63 at frame 8); with the eye
  // placed at once they are tagged before it - the same count at --warm 6 and 300, both builds. HANDOVER G1119.1)
  // B1-LAG (2026-09-28): the parked tree rungs' stand-ins compiled lit and through their depth variants under the roll-out
  // screen - two tree materials and their two depth programs no warm-up had met (R1's +32 s link in the taxi, 567 ms)
  { key: 'boot/rollout:images/links', build: '*', upTo: 6, why: 'the parked rungs\' programs linked under the screen (rungPrelink), not in the taxi', g: 'G730' },
  { key: 'boot/rollout:images/gl.calls', build: '*', upTo: 80, why: 'the rung prelink\'s compile slices (render targets bound per slice)', g: 'G730' },
  // ...their maps and the textures an onBeforeCompile hook hands the shaders, uploaded a slice a task before first light,
  // not by the first world frame (the 'frames' task's texSubImage: 325 MB of 2D, 80 MB of array data in this census)
  { key: 'boot/rollout:upload/gl.calls', build: '*', upTo: 4700, why: 'the stand-ins\' maps and the compiled uniforms\' textures uploaded in the upload step', g: 'G730/G732' },
  { key: 'boot/rollout:frames/gl.calls', build: '*', upTo: 51500, why: 'the catch-up upload of the hooks\' textures and the sliced depth variants before first light', g: 'G732' },
  { key: 'boot/rollout:bake/', build: '*', why: 'the flown aeroplane texture bake, a roll-out step under the screen (cached: an IndexedDB hit reads and uploads only)', g: 'G870' },
  // AS3 (G918): a KTX2 texture uploads EVERY mip level itself (texStorage + one compressedTexSubImage per level: 10 for a
  // 512^2 map) where an image made two calls (texImage2D + generateMipmap) and let the GPU build the chain: more calls,
  // far fewer bytes (the shed's maps in the garage's compile step 411 -> 293 MiB, the ground's arrays and the placed
  // props in the roll-out's upload step 892 -> 705 MiB, Cub). The views are unchanged. ?ktx2=0 gives the old calls back.
  { key: 'boot/garage:compile/gl.calls', build: '*', upTo: 105400, why: 'the shed props\' KTX2 twins upload their mips level by level (103.2 k -> 104.9 k calls; 118 MiB fewer bytes)', g: 'G918' },
  { key: 'boot/rollout:upload/gl.calls', build: '*', upTo: 6300, why: 'the ground\'s compressed arrays and the placed props\' KTX2 twins upload their mips level by level (4.5 k -> 6.1 k calls; 187 MiB fewer bytes)', g: 'G918' },
  // AS4a-rest (G941-G944): MATLIB's ARRAY SHAPES - a prop's opaque records are ROWS and its parts ONE draw (taxi main draws
  // 1071.5 -> 982.5, Cub). Each such draw's geometry carries its row per vertex (`mlRow`, 2 bytes): the shed's props upload
  // that attribute with their merged vertices in the editor step, once (the vertices themselves are one copy - the parts are
  // views of the merged arrays; arrayBuffers after the roll-out -21 MiB)
  { key: 'boot/garage:editor/bytes.bufferData', build: '*', upTo: 37300000, why: 'the shed props\' array draws carry their row per vertex (2 bytes; 35.3 -> 37.2 MB, once)', g: 'G944' },
  // C4b (G875-G878): the census now sees the flown bake as the game runs it (the step's read-back returns written texels
  // here: before, it bowed out at 0 % and the census measured an aeroplane no player sees); the bake step's row is G870's above
  { key: 'boot/rollout:compile/links', build: '*', upTo: 72, why: 'the folds\' programs linked under the screen: the skinned variant of the baked material, the cabin\'s baked material and its skinned variant', g: 'G875' },
  { key: 'boot/rollout:compile/gl.calls', build: '*', upTo: 800, why: 'the same three links', g: 'G875' },
  { key: 'stand/gl.texSubImage2D', build: '*', upTo: 102, why: 'the folds\' bone textures: one small upload per skinned fold a frame (four on a Cessna)', g: 'G875' },
  { key: 'taxi/gl.texSubImage2D', build: '*', upTo: 100, why: 'the folds\' bone textures (above)', g: 'G875' },
  { key: 'stand/bytes.texSubImage2D', build: '*', upTo: 496000, why: 'the folds\' bone textures (~1.5 KB each a frame)', g: 'G875' },
  { key: 'taxi/bytes.texSubImage2D', build: '*', upTo: 490000, why: 'the folds\' bone textures (above)', g: 'G875' },
  { key: 'taxi/world.terrainH', build: 'cub', upTo: 42000, why: 'the Cub\'s taxi view only (the Cessna\'s did not move): the terrain fill\'s calls rose once the bake runs in the census - not traced further', g: 'G878' },
  { key: 'taxi/world.grHeight', build: 'cub', upTo: 56000, why: 'the raster behind that terrainH (above)', g: 'G878' },
  // G923 (AS4a M3): the strip stones are BatchedMeshes per (map, casts) in a cell - taxi main draws 1097 -> 982, shadow
  // 533 -> 495 (Cub) - and a batch binds its matrix and index textures and re-uploads its visible-instance list
  // (three's per-instance culling) at each of its draws: a small texSubImage2D and two binds where a stone part was a
  // whole draw
  { key: 'stand/gl.bindTexture', build: '*', upTo: 1390, why: 'the strip stones\' batches bind their matrix / index textures', g: 'G923' },
  { key: 'taxi/gl.bindTexture', build: '*', upTo: 1080, why: 'the strip stones\' batches bind their matrix / index textures', g: 'G923' },
  { key: 'stand/gl.texSubImage2D', build: '*', upTo: 130, why: 'a strip-stone batch uploads its visible-instance list at each draw', g: 'G923' },
  { key: 'taxi/gl.texSubImage2D', build: '*', upTo: 165, why: 'a strip-stone batch uploads its visible-instance list at each draw', g: 'G923' },
  { key: 'stand/bytes.texSubImage2D', build: '*', upTo: 500000, why: 'the strip-stone batches\' instance lists (~3 KB a frame)', g: 'G923' },
  { key: 'taxi/bytes.texSubImage2D', build: '*', upTo: 470000, why: 'the strip-stone batches\' instance lists (~3 KB a frame)', g: 'G923' },
  // B8/B9 (G1020-G1026) ON TRAIN 14 (G1027): ONE LOADING FOR THE WHOLE GAME. The world's steps left the roll-out screen for
  // the garage boot (world, town, parking, trees, ring, the new settle, images, upload, worldCompile, frames), the build's
  // commit split in three (snapshot / bake / spec) after them, the aeroplane's programs in the world's light ('craft') and a
  // final 'recheck'; the base's boot had none of these rows (0), and its 'boot/rollout:*' rows fall to nothing (ratchet
  // down): the work moved under the one loading, the roll-out itself runs no step.
  { key: 'boot/garage:world/', build: '*', why: 'the world scene built in the one loading (was the roll-out screen\'s \'world\')', g: 'G1020' },
  { key: 'boot/garage:town/', build: '*', why: 'the town round the stand and the world\'s prelink in the one loading (keyed with the craft\'s lights)', g: 'G1020' },
  { key: 'boot/garage:parking/', build: '*', why: 'the parked aeroplanes the town placed, captured in the one loading', g: 'G1020' },
  { key: 'boot/garage:ring/', build: '*', why: 'the forest ring round the stand, grown in the one loading', g: 'G1020' },
  { key: 'boot/garage:settle/', build: '*', why: 'B9\'s settle: the world\'s own update at the stand until its streamers rest (~1 130 updates) - no background loading in flight', g: 'G1020' },
  { key: 'boot/garage:parked/', build: '*', why: 'the shed\'s parked captureAll also takes the aeroplanes the settle\'s stream placed', g: 'G1020' },
  { key: 'boot/garage:snapshot/', build: '*', why: 'the build\'s commit cut in three (snapshot / bake / spec), after the world\'s steps (was one \'sync\')', g: 'G1021' },
  { key: 'boot/garage:bake/', build: '*', why: 'C4a/C4b\'s flown bake in the one loading, between the snapshot and the spec (was the roll-out\'s \'bake\')', g: 'G1021' },
  { key: 'boot/garage:spec/', build: '*', why: 'the flown spec applied once, on the bake', g: 'G1021' },
  { key: 'boot/garage:images/', build: '*', why: 'the world\'s pictures, and G730\'s parked rungs prelinked there (2 lit + 2 depth programs), in the one loading', g: 'G1020/G730' },
  { key: 'boot/garage:upload/', build: '*', why: 'the world\'s textures and the rungs\' maps uploaded in the one loading', g: 'G1020/G730' },
  { key: 'boot/garage:worldCompile/', build: '*', why: 'the world\'s programs compiled in the one loading, the craft\'s lights counted', g: 'G1020' },
  { key: 'boot/garage:frames/', build: '*', why: 'first light under the boot\'s overlay: G732.1\'s sliced catch-up, G732\'s hook textures and programsReady, the six-view warm draw', g: 'G1020/G732' },
  { key: 'boot/garage:spec/links', build: '*', upTo: 146, why: 'the band twins\' programs (the baked band program, its skinned variant, the live band variant: G1123) linked by the early craft compile under the loading screen (140 -> 143)', g: 'G1123' },
  { key: 'boot/garage:craft/bytes.bufferData', build: '*', upTo: 52000000, why: 'their vertex buffers made resident: 37.8 MB Cub, 47.3 MB Cessna - the hybrid\'s kept live meshes drawn once under the screen (G1122 warm draw: their buffers and first draws, so the band\'s first crossing in flight uploads and links nothing)', g: 'G1122' },
  { key: 'boot/garage:craft/draws.total', build: '*', upTo: 400, why: 'two stand-in draws each (its own material and its band twin, G1123) plus the folds\' band twins: 329 Cub, 345 Cessna - the hybrid\'s kept live meshes drawn once under the screen (G1122 warm draw: their buffers and first draws, so the band\'s first crossing in flight uploads and links nothing)', g: 'G1122' },
  { key: 'boot/garage:craft/gl.calls', build: '*', upTo: 17000, why: 'the stand-in draws and the uploads: 14 774 Cub, 15 493 Cessna - the hybrid\'s kept live meshes drawn once under the screen (G1122 warm draw: their buffers and first draws, so the band\'s first crossing in flight uploads and links nothing)', g: 'G1122' },
  { key: 'boot/garage:craft/bytes.uniforms', build: '*', upTo: 430000, why: 'the stand-in draws\' uniforms - the hybrid\'s kept live meshes drawn once under the screen (G1122 warm draw: their buffers and first draws, so the band\'s first crossing in flight uploads and links nothing)', g: 'G1122' },
  { key: 'boot/garage:craft/three.updateMatrixWorld', build: '*', upTo: 70000, why: 'the warm\'s sliced renders walk the world scene (~4 slices x ~10 k objects) - the hybrid\'s kept live meshes drawn once under the screen (G1122 warm draw: their buffers and first draws, so the band\'s first crossing in flight uploads and links nothing)', g: 'G1122' },
  { key: 'boot/garage:craft/', build: '*', why: 'the aeroplane\'s programs in the world\'s light, and the shed dressed as the roll-out shot draws it (the mesh and its own lights: every room program re-keyed)', g: 'G1020/G1027' },
  { key: 'boot/garage:recheck/', build: '*', why: 'the aircraft\'s keyed steps re-planned once after the commit settled', g: 'G1020' },
  { key: 'boot/garage:firstFrame/links', build: '*', upTo: 26, why: 'G441\'s see-through variants under the boot\'s screen (their 1.5 s timer fired into the first roll-out\'s shot)', g: 'G1027' },
  // THE ROLL-OUT: no step runs (every key unchanged) and nothing links; the row now spans B10's shot (rollanim.js, B9's
  // phase 2): ~360 frames of the shed, the eye going out through the door, 4-6 s - the shed's own frames; G1064: after
  // ~200 frames of the control check before it (3.3 s, the aeroplane at rest, its surfaces re-posed as they move)
  { key: 'boot/rollout:click/', build: '*', why: 'the roll-out shot\'s ~560 shed frames (G1064\'s control check ~200, then B10\'s roll ~360, via B9\'s phase 2); no step, no link', g: 'G1027/G1035/G1064' },
  // THE STAND AND THE TAXI: the world as the flight finds it, now arrived in the loading - the settle's stream placed three
  // parked aeroplanes by the taxi route (a C172, a Jodel, a Cub: captured in the loading, not in flight - FRAMECOST_WHAT=taxi),
  // the scenery's life standing, the craft's lights counted; B9's HANDOVER has the like-for-like (FRAMECOST_PROBE=600)
  { key: 'stand/gl.bufferData', build: '*', upTo: 32, why: 'the world at rest at the stand: ~24 small buffers (13-14 KB) re-sent inside three\'s render a frame (FRAMECOST_WHO; not traced to an object) - the bytes fell 227 -> 117 KB', g: 'G1020' },
  { key: 'stand/gl.bindBuffer', build: '*', upTo: 60, why: 'the same ~24 buffers re-sent at the stand, each bound (31 -> 55; hidden behind the aircraft\'s per-frame re-upload until G1028 took that out; 59 on train 16: the trains 14-16 merge added ~2 more of the same untraced re-sends while bytes, draws and uniforms all fell)', g: 'G1020/G1028' },
  { key: 'stand/programs', build: '*', upTo: 115, why: 'the programs the settled world uses at the stand (the life, the parked captures, the craft\'s lights keyed in)', g: 'G1020' },
  { key: 'stand/three.frustumTests', build: '*', upTo: 2650, why: 'the objects the settled world stands at the stand', g: 'G1020' },
  { key: 'taxi/bytes.texSubImage2D', build: '*', upTo: 505000, why: 'the parked aeroplanes the settle placed and the loading captured (their folds\' bone textures)', g: 'G1020' },
  { key: 'taxi/bytes.uniforms', build: '*', upTo: 487000, why: 'three parked aeroplanes by the taxi route, captured in the loading - their skins\' uniforms', g: 'G1020' },
  { key: 'taxi/gl.bindTexture', build: '*', upTo: 1190, why: 'the same parked aeroplanes\' maps', g: 'G1020' },
  { key: 'taxi/gl.calls', build: '*', upTo: 13150, why: 'the same parked aeroplanes\' draws', g: 'G1020' },
  { key: 'taxi/gl.uniform1f', build: '*', upTo: 590, why: 'the same parked aeroplanes\' draws', g: 'G1020' },
  { key: 'taxi/gl.uniform3f', build: '*', upTo: 180, why: 'the same parked aeroplanes\' draws (G1028: 178.5 on the Cessna against the train 16 baseline)', g: 'G1020' },
  { key: 'taxi/gl.uniform4f', build: '*', upTo: 402, why: 'the same parked aeroplanes\' draws', g: 'G1020' },
  { key: 'taxi/gl.uniform4fv', build: '*', upTo: 2840, why: 'the same parked aeroplanes\' draws', g: 'G1020' },
  { key: 'taxi/programs', build: '*', upTo: 99.5, why: 'the same parked aeroplanes\' programs', g: 'G1020' },
  { key: 'taxi/three.frustumTests', build: '*', upTo: 2410, why: 'the same parked aeroplanes and the life', g: 'G1020' },
  // C0 (2026-09-28, G800-G802): the houses' lod 1 past 150 m, the outbuildings at lod 1, the dithered band. Measured apart
  // (FRAMECOST_QUERY=outlod=0 and houselod=0 censuses, and 40 warm-up frames instead of 6):
  //  - THE OUTBUILDINGS AT LOD 1 draw another set of bags (the pane for the glass; the per-house size cut keeps others),
  //    whose programs interleave in the sort: +12 program switches at the stand and the taxi, and the camera uniforms
  //    each switch re-uploads (gone with ?outlod=0; triangles -12 k at the stand);
  ...['stand/gl.useProgram:372', 'stand/gl.uniform3f:300', 'taxi/gl.useProgram:260', 'taxi/gl.uniform3f:168', 'taxi/gl.uniformMatrix4fv:2105']
    .map(e => ({ key: e.split(':')[0], build: '*', upTo: +e.split(':')[1], why: 'the outbuildings at lod 1: another bag set, their programs interleave (+12 switches)', g: 'G800' })),
  //  - the band's three programs (the lod-1 town arriving at 150 m, the town material's plain and glass leaving there) and
  //    the lod-1 houses' G566 clone, linked by hlodWarm as the village's cells bake, in the frames before the lift;
  // CABINFAR (WS-299, A0 ASSIST 19 Dec): the simple cabin is readied behind the roll-out's screen (app.js cabinWarm). To the byte what left the
  // first flight frames (GATE ROUNDTRIP, first 40 frames: Cub 15 936 186 -> 15 305 594, Cessna 23 889 282 -> 23 116 446 = master's own)
  { key: 'boot/rollout:landing/bytes.bufferData', build: 'cub', upTo: 630592, why: 'the simple cabin\'s mesh goes up behind the roll-out\'s screen, not in flight', g: 'CABINFAR' },
  { key: 'boot/rollout:landing/bytes.bufferData', build: 'cessna', upTo: 772836, why: 'the simple cabin\'s mesh goes up behind the roll-out\'s screen, not in flight', g: 'CABINFAR' },
  { key: 'boot/rollout:landing/three.updateMatrixWorld', build: 'cub', upTo: 11036, why: 'that one off-screen draw walks the world scene once, behind the screen', g: 'CABINFAR' },
  { key: 'boot/rollout:landing/three.updateMatrixWorld', build: 'cessna', upTo: 11743, why: 'that one off-screen draw walks the world scene once, behind the screen', g: 'CABINFAR' },
  { key: 'boot/rollout:landing/links', build: '*', upTo: 4, why: 'the band\'s programs linked as the cells bake, under the screen', g: 'G801' },
  //  - THE VIRTUAL CLOCK: the town step's 84 lod-1 house builds take harness time, and what the page budgets in milliseconds
  //    (the ring's planting, the forest fill, the cover's grow) lands in other frames: the rest. With 40 warm-up frames the
  //    stand's draws are equal (1268 / 726 both); a ?houselod=0 census reproduces the baseline to the last count.
  ...['stand/draws.total:2215', 'stand/gl.bindVertexArray:2090', 'stand/gl.uniform1f:985', 'stand/gl.uniform2f:295', 'stand/gl.uniformMatrix3fv:590', 'stand/three.frustumTests:2595',
      'stand/bytes.texSubImage2D:515000', 'taxi/draws.total:1705', 'taxi/gl.bindVertexArray:1585', 'taxi/world.grHeight:54000', 'taxi/world.terrainH:41000',
      'boot/rollout:frames/world.grHeight:336000', 'boot/rollout:frames/world.terrainH:345000', 'boot/rollout:landing/world.grHeight:146000', 'boot/rollout:landing/world.terrainH:150000',
      'boot/rollout:ring/world.grHeight:210000', 'boot/rollout:ring/world.terrainH:210000']
    .map(e => ({ key: e.split(':').slice(0, -1).join(':'), build: '*', upTo: +e.split(':').pop(), why: 'the streaming moved by the lod-1 builds\' harness time (the virtual clock), not per-frame work', g: 'G800' })),
  // B1b-rest (2026-09-29, G738): THE RASTER TILE CACHE AN LRU. It evicts other tiles, so the page bakes / decodes a different
  // number of them, and each one's two grNow() stamps are performance.now() calls - 10 us each on the virtual clock - so the
  // settle's 40 ms slices and the budgeted streamers cut at other points (settle n 1147 -> 1074). With grNow() taken off the
  // clock in BOTH trees the two censuses are equal to the last count (1333 values, 0 differ): no new work. The Cessna's taxi
  // then shows another share of strip-stone instance lists / bone textures (495 712 -> 506 560 B; the Cub's 500 160)
  { key: 'taxi/bytes.texSubImage2D', build: 'cessna', upTo: 508000, why: 'the LRU\'s fewer decode stamps move where the settle and the streamers cut (the virtual clock), not per-frame work', g: 'G738' },
  // AS5b (2026-09-29, G933-G934): the hangar's 45 props with their cut levels (props_lods.js) and the premises' repeated
  // dressing instanced per (key, level). Measured on the Cub, origin/claude/train-16 -> the AS5b branch (HANDOVER G933):
  //  - every hangar prop's THREE.LOD holds two or three more level groups: more nodes for every whole-scene
  //    updateMatrixWorld (the shed's, the world's), in every step that updates the scene - never a draw;
  ...['garage:compile', 'garage:editor', 'garage:firstFrame', 'garage:garage', 'garage:landing', 'garage:spec', 'garage:world', 'rollout:click']
    .map(st => ({ key: 'boot/' + st + '/three.updateMatrixWorld', build: '*', upTo: Infinity, why: 'the hangar props\' cut levels are nodes of the scene (+~570)', g: 'G933' })),
  //  - a level's geometry is uploaded the first time it is drawn: the garage's first frame (the far wall past 20 m),
  //    the roll-out shot's (the eye leaving the shed: +0.72 MB over 360 frames)
  { key: 'boot/garage:firstFrame/bytes.bufferData', build: '*', upTo: Infinity, why: 'the cut levels\' geometry, uploaded when first drawn (+4.3 MB)', g: 'G933' },
  { key: 'boot/garage:firstFrame/gl.calls', build: '*', upTo: Infinity, why: 'the same uploads (+1.7 k calls)', g: 'G933' },
  { key: 'boot/rollout:click/bytes.bufferData', build: '*', upTo: Infinity, why: 'the roll-out shot: the far levels uploaded as the eye leaves the shed (+0.72 MB in all)', g: 'G933' },
  //  - the instanced dressing: its records' INSTANCED programs (+3 at the stand; linked under the loading screen, in the
  //    world compile), a VAO and an instance buffer bound per batch, and a batch drawn into a cascade wherever one of its
  //    instances stands in it (the world's warm-up frames of the one loading: +3 shadow draws a render)
  { key: 'stand/programs', build: '*', upTo: 119, why: 'the repeated dressing\'s instanced programs (+3)', g: 'G934' },
  { key: 'stand/gl.bindBuffer', build: '*', upTo: 80, why: 'the dressing batches\' instance buffers (+8)', g: 'G934' },
  { key: 'taxi/gl.bindBuffer', build: 'cessna', upTo: 32, why: 'train 17 (fresh parked cook): the Cessna\'s taxi view sees the repeated dressing\'s instanced batches too - their instance buffers bound (+4, 26 -> 30)', g: 'G934' },
  // train 18 (A0): gamer's 'minimum' tree step (the user's choice) - whole trees to 30 m and the light rung to 60 m cast
  // into the stand's shadow maps. Attributed by an A/B on the train tree (both sides ?parkcook=0): 'minimum' vs 'near' =
  // stand shadow +18 / +21 draws, +134 k / +143 k tris; timed within the ratchet's slack (taxi equal; the low pass -0.6 fps)
  { key: 'stand/draws.shadow', build: 'cub', upTo: 203, why: 'train 18: gamer draws \'minimum\' trees - the near trees cast at the stand (189.5 -> 201.5)', g: 'G1113' },
  { key: 'stand/draws.shadow', build: 'cessna', upTo: 213, why: 'train 18: gamer draws \'minimum\' trees - the near trees cast at the stand (196.5 -> 211.5)', g: 'G1113' },
  { key: 'stand/tris.shadow', build: 'cub', upTo: 2690000, why: 'train 18: gamer draws \'minimum\' trees - their tris in the stand\'s shadow maps (2.548 -> 2.679 M)', g: 'G1113' },
  { key: 'stand/tris.shadow', build: 'cessna', upTo: 2825000, why: 'train 18: gamer draws \'minimum\' trees - their tris in the stand\'s shadow maps (2.679 -> 2.814 M)', g: 'G1113' },
  { key: 'boot/garage:worldCompile/links', build: '*', upTo: 150, why: 'the dressing\'s instanced programs, linked under the screen (+3)', g: 'G934' },
  ...['boot/garage:frames/draws.total', 'boot/garage:frames/three.frustumTests', 'boot/garage:settle/draws.total', 'boot/garage:settle/gl.calls',
      'boot/garage:settle/bytes.uniforms', 'boot/garage:images/world.grHeight']
    .map(k => ({ key: k, build: '*', upTo: Infinity, why: 'the world\'s warm-up frames in the one loading: the dressing batches drawn per cascade (+2-4 % draws)', g: 'G934' })),
  // AS6 (G937): the crew's maps are the characters' KTX2 budget set - transcoded in the workers, they land in the garage's
  // COMPILE step where their images landed in SYNC, and the editor's redraw on a landing (CHAR_TEX_LANDED -> CAGE_UI.draw)
  // moves with them: garage:sync falls by exactly the count compile gains (Cub 3108, Cessna 7952). The same work, one
  // step later; the views and every other boot row unchanged, the crew's GPU bytes 85.3 -> 5.3 MiB (Cub).
  { key: 'boot/garage:compile/three.updateMatrixWorld', build: 'cub', upTo: 63900, why: 'the crew\'s landing redraw moved from sync (-3108) to compile (+3108): its KTX2 maps land from the workers', g: 'G937' },
  { key: 'boot/garage:compile/three.updateMatrixWorld', build: 'cessna', upTo: 97100, why: 'the crew\'s landing redraw moved from sync (-7952) to compile (+7952): its KTX2 maps land from the workers', g: 'G937' },
  // G1136 (C0c): the shed's day applied in the compile step (shedDayTick before the passes), so the first frame no longer
  // re-bakes the probe - garage:firstFrame draws 21 340 -> 7 006 (Cub) / 22 658 -> 8 324 (Cessna), gl.calls halved, links
  // 2 -> 0; compile links 3 -> 5 are LOAD-COMPILE's two dome programs moving in, not new ones. The one rise is below.
  { key: 'boot/garage:compile/bytes.bufferData', build: '*', upTo: 1520000, why: 'applyDay moved into the compile step: the cloud dome\'s geometry uploads here instead of at first light; firstFrame -14k draws, -2 links (1489760 -> 1519232, 1d11c6c7)', g: 'G1136' },
  // G1078 (LOAD-SETTLE, B1b's LRU G735 taken verbatim): bisected on three censuses with the parked cook stale alike -
  // master -> master + the LRU alone: the Cessna's taxi shadow +51 389.5 tris; the LRU -> the whole G1075-G1078 branch:
  // +0. The LRU makes fewer decode timestamps (fewer performance.now() calls on the harness's virtual clock), so the
  // streaming stands otherwise at the taxi frames; no draw or byte of the frame's own work rose (draws, bufferData down)
  { key: 'taxi/tris.shadow', build: 'cessna', upTo: 2395000, why: 'the streaming moved by the raster LRU\'s harness time (the virtual clock): master + the LRU alone gives the same +51 389.5', g: 'G1078/G735' },
  // G1114.2 (TREES-NEAR, the user's choice, 2026-10-01: "Ship mid now"): gamer draws 'mid' (the full tree to 50 m, its
  // light rung to 120 m) where train 18 drew 'minimum' (30 / 60). Measured by a census pair on c7dc34e4 + this change,
  // 'mid' against 'minimum' over the gamer pin (FRAMECOST_GFX), the parked cook equally stale on both sides: the near
  // trees round the stand and the taxi drawn and cast as meshes (the stand +24-26 main / +12-13 shadow draws,
  // +0.65 M main / +0.32 M shadow tris; the taxi +21 / +10.5). Timed (G1114.1): the low pass 37.5 fps against master's
  // 31.2, the taxi equal in fps, the Cub's unevenness 11.8 -> 13.6 % on one run - inside the slack, accepted by the user.
  { key: 'stand/gl.bindTexture', build: 'cub', upTo: 801, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +15.5 over \'minimum\' (census pair)', g: 'G1114.2' },
  { key: 'stand/gl.useProgram', build: 'cub', upTo: 219, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +12 over \'minimum\' (census pair)', g: 'G1114.2' },
  { key: 'stand/gl.uniform1f', build: 'cub', upTo: 330, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +27.5 over \'minimum\' (census pair)', g: 'G1114.2' },
  { key: 'stand/gl.bindVertexArray', build: 'cub', upTo: 1021, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +39 over \'minimum\' (census pair)', g: 'G1114.2' },
  { key: 'stand/gl.calls', build: 'cub', upTo: 8073, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +186.5 over \'minimum\' (census pair)', g: 'G1114.2' },
  { key: 'stand/draws.shadow', build: 'cub', upTo: 139, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +13 over \'minimum\' (census pair)', g: 'G1114.2' },
  // DEFAULTS-1 (World, 16 Dec 2026; A0's ruling): the new rocks are every preset's style. The ground cover's stones draw as one batch per (rock kind,
  // picture, casts a shadow or not), and a batch draws only while one of its stones is in view. The new style lays its stones elsewhere (clusters), so
  // at the stand one more batch has a stone in view: 1044 -> 1045 in every frame of the median, on one tree, rock style classic against new - with
  // 119 297 FEWER triangles (18 485 149 -> 18 365 852), so nothing is drawn twice. At the taxi the same law goes the other way: 1120 -> 1119
  { key: 'stand/draws.main', build: 'cub', upTo: 1045, why: 'DEFAULTS-1: the new rock style lies in other places - one more batch of stones has a stone in view at the stand (119 297 fewer triangles; taxi one draw fewer)', g: 'DEFAULTS-1' },
  { key: 'stand/draws.main', build: 'cub', upTo: 934, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +26 over \'minimum\' (census pair)', g: 'G1114.2' },
  { key: 'stand/draws.total', build: 'cub', upTo: 1104, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +39 over \'minimum\' (census pair)', g: 'G1114.2' },
  { key: 'stand/tris.shadow', build: 'cub', upTo: 1761950, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +324652 over \'minimum\' (census pair)', g: 'G1114.2' },
  { key: 'stand/tris.main', build: 'cub', upTo: 17555663, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +649304 over \'minimum\' (census pair)', g: 'G1114.2' },
  { key: 'stand/three.frustumTests', build: 'cub', upTo: 1323, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +39 over \'minimum\' (census pair)', g: 'G1114.2' },
  { key: 'taxi/gl.bindTexture', build: 'cub', upTo: 769, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +23 over \'minimum\' (census pair)', g: 'G1114.2' },
  { key: 'taxi/gl.useProgram', build: 'cub', upTo: 168, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +20 over \'minimum\' (census pair)', g: 'G1114.2' },
  { key: 'taxi/gl.uniform1f', build: 'cub', upTo: 262, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +27 over \'minimum\' (census pair)', g: 'G1114.2' },
  { key: 'taxi/gl.bindVertexArray', build: 'cub', upTo: 921, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +31.5 over \'minimum\' (census pair)', g: 'G1114.2' },
  { key: 'taxi/gl.calls', build: 'cub', upTo: 7416, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +209 over \'minimum\' (census pair)', g: 'G1114.2' },
  { key: 'taxi/draws.shadow', build: 'cub', upTo: 103, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +10.5 over \'minimum\' (census pair)', g: 'G1114.2' },
  { key: 'taxi/draws.main', build: 'cub', upTo: 861, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +21 over \'minimum\' (census pair)', g: 'G1114.2' },
  { key: 'taxi/draws.total', build: 'cub', upTo: 997, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +31.5 over \'minimum\' (census pair)', g: 'G1114.2' },
  { key: 'taxi/tris.shadow', build: 'cub', upTo: 1592836, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +86384 over \'minimum\' (census pair)', g: 'G1114.2' },
  { key: 'taxi/tris.main', build: 'cub', upTo: 13184989, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +172768 over \'minimum\' (census pair)', g: 'G1114.2' },
  { key: 'taxi/three.frustumTests', build: 'cub', upTo: 1291, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +31.5 over \'minimum\' (census pair)', g: 'G1114.2' },
  { key: 'taxi/programs', build: 'cub', upTo: 85, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +3 over \'minimum\' (census pair)', g: 'G1114.2' },
  { key: 'stand/gl.bindTexture', build: 'cessna', upTo: 805, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +14.5 over \'minimum\' (census pair)', g: 'G1114.2' },
  { key: 'stand/gl.useProgram', build: 'cessna', upTo: 221, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +11 over \'minimum\' (census pair)', g: 'G1114.2' },
  { key: 'stand/gl.uniform1f', build: 'cessna', upTo: 340, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +27 over \'minimum\' (census pair)', g: 'G1114.2' },
  { key: 'stand/gl.bindVertexArray', build: 'cessna', upTo: 1038, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +36 over \'minimum\' (census pair)', g: 'G1114.2' },
  { key: 'stand/gl.calls', build: 'cessna', upTo: 8193, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +176.5 over \'minimum\' (census pair)', g: 'G1114.2' },
  { key: 'stand/draws.shadow', build: 'cessna', upTo: 145, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +12 over \'minimum\' (census pair)', g: 'G1114.2' },
  { key: 'stand/draws.main', build: 'cessna', upTo: 946, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +24 over \'minimum\' (census pair)', g: 'G1114.2' },
  { key: 'stand/draws.total', build: 'cessna', upTo: 1121, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +36 over \'minimum\' (census pair)', g: 'G1114.2' },
  { key: 'stand/tris.shadow', build: 'cessna', upTo: 1893809, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +326327 over \'minimum\' (census pair)', g: 'G1114.2' },
  { key: 'stand/tris.main', build: 'cessna', upTo: 17679663, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +652654 over \'minimum\' (census pair)', g: 'G1114.2' },
  { key: 'stand/three.frustumTests', build: 'cessna', upTo: 1323, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +36 over \'minimum\' (census pair)', g: 'G1114.2' },
  { key: 'taxi/gl.bindTexture', build: 'cessna', upTo: 775, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +23 over \'minimum\' (census pair)', g: 'G1114.2' },
  { key: 'taxi/gl.useProgram', build: 'cessna', upTo: 171, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +20 over \'minimum\' (census pair)', g: 'G1114.2' },
  { key: 'taxi/gl.uniform1f', build: 'cessna', upTo: 272, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +27 over \'minimum\' (census pair)', g: 'G1114.2' },
  { key: 'taxi/gl.bindVertexArray', build: 'cessna', upTo: 933, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +31.5 over \'minimum\' (census pair)', g: 'G1114.2' },
  { key: 'taxi/gl.calls', build: 'cessna', upTo: 7716, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +209 over \'minimum\' (census pair)', g: 'G1114.2' },
  { key: 'taxi/draws.shadow', build: 'cessna', upTo: 109, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +10.5 over \'minimum\' (census pair)', g: 'G1114.2' },
  { key: 'taxi/draws.main', build: 'cessna', upTo: 871, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +21 over \'minimum\' (census pair)', g: 'G1114.2' },
  { key: 'taxi/draws.total', build: 'cessna', upTo: 1009, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +31.5 over \'minimum\' (census pair)', g: 'G1114.2' },
  { key: 'taxi/tris.shadow', build: 'cessna', upTo: 1690602, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +86384 over \'minimum\' (census pair)', g: 'G1114.2' },
  { key: 'taxi/tris.main', build: 'cessna', upTo: 13305790, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +172768 over \'minimum\' (census pair)', g: 'G1114.2' },
  { key: 'taxi/three.frustumTests', build: 'cessna', upTo: 1275, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +31.5 over \'minimum\' (census pair)', g: 'G1114.2' },
  { key: 'taxi/programs', build: 'cessna', upTo: 85, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice, 2026-10-01) - +3 over \'minimum\' (census pair)', g: 'G1114.2' },
  // (A0, train 20's landing: the census pair missed these two - the 'mid' stand's ~+25 draws upload their uniforms)
  { key: 'stand/gl.uniform4fv', build: 'cub', upTo: 745, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice) - the stand\'s extra tree draws\' uniforms (717 -> 737, cooked)', g: 'G1114.2' },
  { key: 'stand/gl.uniform4fv', build: 'cessna', upTo: 757, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice) - the stand\'s extra tree draws\' uniforms (729 -> 749, cooked)', g: 'G1114.2' },
  { key: 'stand/bytes.uniforms', build: 'cub', upTo: 206300, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice) - the stand\'s extra tree draws\' uniforms (201 254 -> 204 242 B, cooked)', g: 'G1114.2' },
  { key: 'stand/bytes.uniforms', build: 'cessna', upTo: 209850, why: 'train 20: gamer draws \'mid\' trees (the user\'s choice) - the stand\'s extra tree draws\' uniforms (204 778 -> 207 766 B, cooked)', g: 'G1114.2' },
  // A0 2026-10-12 (train 47 landing): rows red since 44.1 + 44.3 landed together (f353a0f89), not ROAD-GRAPH's.
  { key: 'stand/three.updateMatrix', build: 'cub', upTo: 3500, why: 'trains 44.1 + 44.3 (the parked fleet republished G2227 + the dense grass G2560): part of the +1.2-1.6 ms main-thread loop the user ACCEPTED BY NAME 11 Oct 23:12 (option a); the Tue 13 Oct 06:00 split attributes it', g: 'G2227/G2560' },
  { key: 'taxi/three.updateMatrix', build: 'cub', upTo: 3875, why: 'trains 44.1 + 44.3 (the parked fleet republished G2227 + the dense grass G2560): part of the +1.2-1.6 ms main-thread loop the user ACCEPTED BY NAME 11 Oct 23:12 (option a); the Tue 13 Oct 06:00 split attributes it', g: 'G2227/G2560' },
  { key: 'stand/three.updateMatrix', build: 'cessna', upTo: 4850, why: 'trains 44.1 + 44.3 (the parked fleet republished G2227 + the dense grass G2560): part of the +1.2-1.6 ms main-thread loop the user ACCEPTED BY NAME 11 Oct 23:12 (option a); the Tue 13 Oct 06:00 split attributes it', g: 'G2227/G2560' },
  { key: 'stand/world.grHeight', build: '*', upTo: 21, why: 'trains 44.1 + 44.3 (the parked fleet republished G2227 + the dense grass G2560): part of the +1.2-1.6 ms main-thread loop the user ACCEPTED BY NAME 11 Oct 23:12 (option a); the Tue 13 Oct 06:00 split attributes it', g: 'G2227/G2560' },
  // G2830 (WATER-STEADY, the user 10 Oct: "turn it on for game and ultra, off for the rest, and not auto switching"): THE LIVE
  // MIRROR on gamer - the capture's draws, uniforms, matrices and its few per-object hooks (grHeight); measured 13 Oct 11:25 with
  // gamer = ON. Since the user's 13 Oct ruling gamer is AUTO (master's behaviour: a capture only with water under the eye or
  // the CG) - if the stand / taxi views read no capture the rows below are dead: drop them at the next --update
  { key: 'stand/bytes.uniforms', build: 'cub', rise: 213115, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'stand/draws.other', build: 'cub', rise: 892, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'stand/gl.bindFramebuffer', build: 'cub', rise: 17, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'stand/gl.bindTexture', build: 'cub', rise: 708, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'stand/gl.calls', build: 'cub', rise: 8097, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'stand/gl.generateMipmap', build: 'cub', rise: 6, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'stand/gl.texSubImage2D', build: 'cub', rise: 72, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'stand/gl.uniform1fv', build: 'cub', rise: 19, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'stand/gl.uniform1i', build: 'cub', rise: 7, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'stand/gl.uniform1iv', build: 'cub', rise: 7, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'stand/gl.uniform3f', build: 'cub', rise: 1130, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'stand/gl.uniform4fv', build: 'cub', rise: 651, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'stand/gl.uniformMatrix3fv', build: 'cub', rise: 388, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'stand/gl.uniformMatrix4fv', build: 'cub', rise: 1605, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'stand/three.renders', build: 'cub', rise: 7, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'stand/three.updateMatrix', build: 'cub', rise: 2258, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'stand/three.updateMatrixWorld', build: 'cub', rise: 8328, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'stand/tris.other', build: 'cub', rise: 9177763, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'stand/world.grHeight', build: 'cub', rise: 6, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'taxi/draws.other', build: 'cub', rise: 902, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'taxi/draws.total', build: 'cub', rise: 829, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'taxi/gl.bindFramebuffer', build: 'cub', rise: 19, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'taxi/gl.bindTexture', build: 'cub', rise: 730, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'taxi/gl.bindVertexArray', build: 'cub', rise: 753, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'taxi/gl.calls', build: 'cub', rise: 10743, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'taxi/gl.generateMipmap', build: 'cub', rise: 6, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'taxi/gl.texSubImage2D', build: 'cub', rise: 113, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'taxi/gl.uniform1fv', build: 'cub', rise: 19, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'taxi/gl.uniform1iv', build: 'cub', rise: 7, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'taxi/gl.uniform2f', build: 'cub', rise: 48, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'taxi/gl.uniform3f', build: 'cub', rise: 1019, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'taxi/gl.uniformMatrix3fv', build: 'cub', rise: 395, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'taxi/gl.uniformMatrix4fv', build: 'cub', rise: 1643, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'taxi/gl.useProgram', build: 'cub', rise: 131, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'taxi/three.renders', build: 'cub', rise: 8, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'taxi/three.updateMatrix', build: 'cub', rise: 2648, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'taxi/three.updateMatrixWorld', build: 'cub', rise: 8702, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'taxi/tris.other', build: 'cub', rise: 8632705, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'stand/bytes.uniforms', build: 'cessna', rise: 215441, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'stand/draws.other', build: 'cessna', rise: 904, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'stand/gl.bindFramebuffer', build: 'cessna', rise: 17, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'stand/gl.bindTexture', build: 'cessna', rise: 712, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'stand/gl.calls', build: 'cessna', rise: 8150, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'stand/gl.generateMipmap', build: 'cessna', rise: 6, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'stand/gl.texSubImage2D', build: 'cessna', rise: 73, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'stand/gl.uniform1fv', build: 'cessna', rise: 19, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'stand/gl.uniform1i', build: 'cessna', rise: 7, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'stand/gl.uniform1iv', build: 'cessna', rise: 7, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'stand/gl.uniform3f', build: 'cessna', rise: 1115, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'stand/gl.uniform4f', build: 'cessna', rise: 11, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'stand/gl.uniform4fv', build: 'cessna', rise: 664, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'stand/gl.uniformMatrix3fv', build: 'cessna', rise: 384, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'stand/gl.uniformMatrix4fv', build: 'cessna', rise: 1622, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'stand/three.renders', build: 'cessna', rise: 7, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'stand/three.updateMatrix', build: 'cessna', rise: 2365, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'stand/three.updateMatrixWorld', build: 'cessna', rise: 8449, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'stand/tris.other', build: 'cessna', rise: 9310181, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'stand/world.grHeight', build: 'cessna', rise: 8, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'taxi/draws.other', build: 'cessna', rise: 912, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'taxi/draws.total', build: 'cessna', rise: 832, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'taxi/gl.bindFramebuffer', build: 'cessna', rise: 17, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'taxi/gl.bindTexture', build: 'cessna', rise: 732, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'taxi/gl.bindVertexArray', build: 'cessna', rise: 756, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'taxi/gl.calls', build: 'cessna', rise: 8394, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'taxi/gl.generateMipmap', build: 'cessna', rise: 6, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'taxi/gl.texSubImage2D', build: 'cessna', rise: 114, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'taxi/gl.uniform1fv', build: 'cessna', rise: 19, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'taxi/gl.uniform1iv', build: 'cessna', rise: 7, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'taxi/gl.uniform2f', build: 'cessna', rise: 54, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'taxi/gl.uniform3f', build: 'cessna', rise: 1004, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'taxi/gl.uniformMatrix3fv', build: 'cessna', rise: 388, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'taxi/gl.uniformMatrix4fv', build: 'cessna', rise: 1655, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'taxi/gl.useProgram', build: 'cessna', rise: 131, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'taxi/three.renders', build: 'cessna', rise: 7, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'taxi/three.updateMatrix', build: 'cessna', rise: 2750, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'taxi/three.updateMatrixWorld', build: 'cessna', rise: 8811, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'taxi/tris.other', build: 'cessna', rise: 8755562, why: 'the LIVE water mirror on the gamer pin: the capture (a second scene draw into its target, mips) runs every frame here - the recording GL answers no occlusion query, so THE WATER SEEN never skips it (on a GPU it runs only while water is drawn)', g: 'G2830' },
  { key: 'stand/world.grHeight', build: '*', upTo: 21, why: 'trains 44.1 + 44.3 (the parked fleet republished G2227 + the dense grass G2560): part of the +1.2-1.6 ms main-thread loop the user ACCEPTED BY NAME 11 Oct 23:12 (option a); the Tue 13 Oct 06:00 split attributes it', g: 'G2227/G2560' },
  // TRAIN 52ab (A0 14 Oct, the split run 04:20 on master 750d85b86: 45 rows red, the water branch alone 28 - none from card-source):
  // the user's rev 28 HOME (the stand moved among the airfield's props, taxiOut1 along the apron past the club) + the parked
  // aircraft by the stand (five within 71 m, three moved onto the pad by SCENERY-ED-1's patch G2893). The strict light gate
  // PASSED 52ab: the frame time is in slack. upTo = the measured value + 5 %.
  // PERF LEAD (A0, for the Metlakatla chantier, not chased now): taxi gl.uniform4fv x8 (626 -> 5176), uniform4f 6 -> 484,
  // bytes.uniforms 187 k -> 646 k - per-draw uniforms at HOME's taxi, likely the parked aircraft / props' materials uploaded a draw
  // PERF-1 P3a (17 Oct, FRAMECOST_UNIFORMS on 85857a1e8): GONE - the 54 master already read 524 (D:/Dev/m54_gates.log), tonight
  // 530, every one of the three split runs 5176: the whole step (draws, shadow, every uniform kind) came and went at once - most
  // likely the stale-cook signature (parked aeroplanes captured live in the split trees; not proven), not content. Its uniform / draw / call
  // ALLOWs (28) are taken out: they would admit a x8 again. Tonight's 530: uMist[] 192 + uCloudP[] 188 (the atmosphere's and the
  // cloud shadow's vec4 arrays, the same values in every program, re-sent at every material switch) - the next uniform lever
  { key: 'stand/three.updateMatrix', build: 'cub', upTo: 4363, why: '52ab: the user\'s rev28 HOME content + parked aircraft by the stand; frame time in slack (strict gate 52ab PASS) (3429 -> 4155)', g: 'G3020' },
  { key: 'stand/three.updateMatrixWorld', build: 'cub', upTo: 13338, why: '52ab: the user\'s rev28 HOME content + parked aircraft by the stand; frame time in slack (strict gate 52ab PASS) (8349 -> 12702)', g: 'G3020' },
  { key: 'taxi/bytes.texSubImage2D', build: 'cub', upTo: 619497, why: '52ab: the user\'s rev28 HOME content + parked aircraft by the stand; frame time in slack (strict gate 52ab PASS) (288108 -> 589997)', g: 'G3020' },
  { key: 'taxi/three.updateMatrix', build: 'cub', upTo: 4750, why: '52ab: the user\'s rev28 HOME content + parked aircraft by the stand; frame time in slack (strict gate 52ab PASS) (3803 -> 4523.5)', g: 'G3020' },
  { key: 'taxi/three.updateMatrixWorld', build: 'cub', upTo: 13722, why: '52ab: the user\'s rev28 HOME content + parked aircraft by the stand; frame time in slack (strict gate 52ab PASS) (8727 -> 13068.5)', g: 'G3020' },
  { key: 'taxi/tris.shadow', build: 'cub', upTo: 3483411, why: '52ab: the user\'s rev28 HOME content + parked aircraft by the stand; frame time in slack (strict gate 52ab PASS) (1782437 -> 3317534)', g: 'G3020' },
  { key: 'boot/garage:compile/bytes.bufferData', build: 'cub', upTo: 1637328, why: '52ab: the user\'s rev28 HOME content + parked aircraft by the stand; frame time in slack (strict gate 52ab PASS) (1519232 -> 1559360)', g: 'G3020' },
  { key: 'boot/garage:landing/bytes.bufferData', build: 'cub', upTo: 807, why: '52ab: the user\'s rev28 HOME content + parked aircraft by the stand; frame time in slack (strict gate 52ab PASS) (0 -> 768)', g: 'G3020' },
  { key: 'stand/three.updateMatrix', build: 'cessna', upTo: 5782, why: '52ab: the user\'s rev28 HOME content + parked aircraft by the stand; frame time in slack (strict gate 52ab PASS) (4782 -> 5506)', g: 'G3020' },
  { key: 'stand/three.updateMatrixWorld', build: 'cessna', upTo: 13916, why: '52ab: the user\'s rev28 HOME content + parked aircraft by the stand; frame time in slack (strict gate 52ab PASS) (8902 -> 13253)', g: 'G3020' },
  { key: 'stand/world.grHeight', build: 'cessna', upTo: 24, why: '52ab: the user\'s rev28 HOME content + parked aircraft by the stand; frame time in slack (strict gate 52ab PASS) (15 -> 21.5)', g: 'G3020' },
  { key: 'taxi/bytes.texSubImage2D', build: 'cessna', upTo: 626217, why: '52ab: the user\'s rev28 HOME content + parked aircraft by the stand; frame time in slack (strict gate 52ab PASS) (294508 -> 596397)', g: 'G3020' },
  { key: 'taxi/three.updateMatrix', build: 'cessna', upTo: 6169, why: '52ab: the user\'s rev28 HOME content + parked aircraft by the stand; frame time in slack (strict gate 52ab PASS) (5156 -> 5874.5)', g: 'G3020' },
  { key: 'taxi/three.updateMatrixWorld', build: 'cessna', upTo: 14301, why: '52ab: the user\'s rev28 HOME content + parked aircraft by the stand; frame time in slack (strict gate 52ab PASS) (9280 -> 13619.5)', g: 'G3020' },
  { key: 'taxi/tris.shadow', build: 'cessna', upTo: 3551597, why: '52ab: the user\'s rev28 HOME content + parked aircraft by the stand; frame time in slack (strict gate 52ab PASS) (1908541 -> 3382473)', g: 'G3020' },
  { key: 'boot/garage:compile/bytes.bufferData', build: 'cessna', upTo: 1637328, why: '52ab: the user\'s rev28 HOME content + parked aircraft by the stand; frame time in slack (strict gate 52ab PASS) (1519232 -> 1559360)', g: 'G3020' },
  { key: 'boot/garage:landing/bytes.bufferData', build: 'cessna', upTo: 807, why: '52ab: the user\'s rev28 HOME content + parked aircraft by the stand; frame time in slack (strict gate 52ab PASS) (0 -> 768)', g: 'G3020' },
  // G3534 (HANGARS-LOOK, A0 25 Oct): the garage room wears HANGAR_GEN's polish, uploaded once at compile (bakeHangarEnv's
  // render of the room); proven by A/B - the polish off in source gives master's 1559360 back; upTo = measured + 5 %
  { key: 'boot/garage:compile/bytes.bufferData', build: 'cub', upTo: 1736000, why: 'G3534 the room\'s polish (the user\'s 24 Oct ask: the garages\' outsides match the scenery\'s buildings): its casings, gutters, downpipes and ground skirt uploaded once at compile (1559360 -> 1653300)', g: 'G3534' },
  { key: 'boot/garage:compile/bytes.bufferData', build: 'cessna', upTo: 1736000, why: 'G3534 the room\'s polish (the user\'s 24 Oct ask: the garages\' outsides match the scenery\'s buildings): its casings, gutters, downpipes and ground skirt uploaded once at compile (1559360 -> 1653300)', g: 'G3534' },
  // G3543 (VEHICLE PRINTS, A0 26 Oct): the traffic's prints follow the posed cars, only the drawn matrices uploaded (an update
  // range): 544 -> 768 B a frame at the bench, both builds; upTo 800
  { key: 'stand/bytes.bufferSubData', build: '*', upTo: 800, why: 'G3543 the moving cars\' ground prints: ~3.5 traffic matrices per frame (the user asked for car shadows)', g: 'G3543' },
  { key: 'taxi/bytes.bufferSubData', build: '*', upTo: 800, why: 'G3543 the moving cars\' ground prints: ~3.5 traffic matrices per frame (the user asked for car shadows)', g: 'G3543' },
  // G3023 (RWYTREES-MAP, train 56 e21d9c7fc): 'mapx' the default - the woods to the strip's edge, the user's fans and own clears
  // standing: the taxi's shadow pass carries the new tree line (A0's FRAMECOST on master); upTo = measured + 5 %
  { key: 'taxi/tris.shadow', build: 'cub', upTo: 3848164, why: 'rwyTrees \'mapx\' (G3023): the trees reach the strip, the user\'s trees-on-the-strip ruling (train 56) (1782437 -> 3664917.5)', g: 'G3023' },
  { key: 'taxi/gl.bindBuffer', build: 'cub', upTo: 10, why: 'rwyTrees \'mapx\' (G3023): the trees reach the strip, the user\'s trees-on-the-strip ruling (train 56) (2 -> 7)', g: 'G3023' },
  // G3097 (CABIN STRIP, L19b): the fixture's new plots shift the stream queue's virtual-clock schedule - at --warm 6 other HOME
  // objects are built by the taxi frame; at --warm 300 before and after are identical (HWCOV's bisect, 19 Oct: 3 564 622 at the gate)
  { key: 'taxi/tris.shadow', build: 'cessna', upTo: 3600000, why: 'G3097 fixture shifts the stream schedule; equal at --warm 300 (HWCOV 19 Oct)', g: 'G3097' },
  // G2991 (WORLD-LOOK debris, the user 26 Oct "keep the 131 debris"): the cover ring's debris are BatchedMeshes with
  // perObjectFrustumCulled (G585) - each uploads its visible-instance list at every draw, per camera (main + cascades):
  // taxi ~588 K -> ~779 K bytes a frame (Cub, 23:55 fold measure); upTo = measured + 5 %. The fix is ticket debris-batch-uploads
  { key: 'taxi/bytes.texSubImage2D', build: 'cub', upTo: 818000, why: 'the 131 debris (the user 26 Oct): G585 BatchedMesh visible-list uploads per draw (ticket debris-batch-uploads)', g: 'G2991' },
  { key: 'taxi/bytes.texSubImage2D', build: 'cessna', upTo: 825000, why: 'the 131 debris (the user 26 Oct): G585 BatchedMesh visible-list uploads per draw (ticket debris-batch-uploads)', g: 'G2991' },
  // GATE ROUNDTRIP (22 Dec, A0): THE SIDE HANGARS AT THEIR STAGES IN THE BOOT - MOVED, NOT ADDED. The roll-out's 'restore' trip step
  // (RESTORE, 13 Nov: restoreSettleNow, WF.setPlayerSheds, shedTexWarm) joined TRIP_STEPS but never the old boot's list (garage-first's
  // GF_IDS - the real page's default - always ran it before the first roll-out), so roll-out 1 after the boot ran it: ROUNDTRIP's
  // 'runs NO step' red. The boot now runs it (step 'hangars', a new row: 244 GL calls). Measured on W4 a0-rt-fix-2, c4c17a7b0 vs
  // master 8dec759d6, both sides of this gate: every other boot/garage row equal (firstFrame 4180 / 4840 draws, landing 13189 / 15169
  // draws on BOTH - those reds are master's own) and the garage landing's GL calls LOWER (68405 -> 63431 Cub, 77141 -> 71200
  // Cessna); roll-out 1's restore (116 GL calls) and landing (90 draws, 1162 GL calls) fall to 0
  { key: 'boot/garage:hangars/gl.calls', build: '*', upTo: 260, why: 'the side hangars at their stages, run by the boot - moved from roll-out 1\'s restore step (its landing gl.calls fall by more); PERF-LEAD yes 22 Dec', g: 'ROUNDTRIP' },
  // WS-549 (brutus-1, 24 Dec, A0 Assist's go: * World airfields' wx-warm ready): the rows REDS bisected to wx-menu-1 (ca8a19153), red on the bare
  // brutus-1 tip ca43f895e6 (W8 wxbase-3) and on the pre-warm (wxwarm-3) to the count: cub/cessna stand/world.terrainH 137.5->149.5; cub garage:compile bytes.uniforms 990844->1024952, draws.total 6367->6636; cessna 990844->1023700, 6367->6634. (FRAMECOST's garage:landing rows are master's own red - not re-pinned here)
  { key: 'stand/world.terrainH', build: '*', rise: 12, why: 'WS-549: the game boots into the showcase evening the user asked for (red on the bare brutus-1 tip ca43f895e6 too, the same values: brutus-1\'s own, not the pre-warm)', g: 'WS-549' },
  { key: 'boot/garage:compile/bytes.uniforms', build: 'cub', rise: 34272, why: '(+ 164 bytes, the patch of 2 Jan 2027: ONE draw more in the whole phase, 6636 -> 6637, between the tips 8f7e853840 and c43ee8b30f - EYE-GUARD / the cabin volume) WS-549: the game boots into the showcase evening the user asked for (red on the bare brutus-1 tip ca43f895e6 too, the same values: brutus-1\'s own, not the pre-warm)', g: 'WS-549' },
  { key: 'boot/garage:compile/bytes.uniforms', build: 'cessna', rise: 32856, why: 'WS-549: the game boots into the showcase evening the user asked for (red on the bare brutus-1 tip ca43f895e6 too, the same values: brutus-1\'s own, not the pre-warm)', g: 'WS-549' },
  { key: 'boot/garage:compile/draws.total', build: 'cub', rise: 270, why: '(+ ONE draw, the patch of 2 Jan 2027: 6636 -> 6637, EYE-GUARD / the cabin volume, bisected) WS-549: the game boots into the showcase evening the user asked for (red on the bare brutus-1 tip ca43f895e6 too, the same values: brutus-1\'s own, not the pre-warm)', g: 'WS-549' },
  { key: 'boot/garage:compile/draws.total', build: 'cessna', rise: 267, why: 'WS-549: the game boots into the showcase evening the user asked for (red on the bare brutus-1 tip ca43f895e6 too, the same values: brutus-1\'s own, not the pre-warm)', g: 'WS-549' },
  { key: 'boot/garage:compile/three.frustumTests', build: '*', rise: 225, why: 'WS-549: the game boots into the showcase evening the user asked for (green on master 9bc7a13a5 - fcmaster-1 - and red by +225 on the brutus-1 tip 3456d75dfa in wx-warm-7, cub and cessna alike: brutus-1\'s own compile, A0 Assist\'s standing go)', g: 'WS-549' },
  // G4183 (SMALL-SKIN, b04 - the user's demo 26 Dec: "the co-pilot's face jitters, worse with flight time"; claude/ready/picfix-skin-1,
  // Brutus-4): each crew SkinnedMesh draws with its bind inverse in the character's root (_cage_char.js smallSkinMesh), set by an
  // onBeforeRender / onBeforeShadow and put back by an onAfterRender / onAfterShadow around every draw of every body part - one pair
  // per part drawn (Cub: one person, 4 parts; Cessna: two people, 10). Three uploads bindMatrix / bindMatrixInverse on every skinned
  // draw already: no GL call is added. Measured (box CPU, three r186): 0.20 us a pair, 2 us a frame for the Cessna's ten
  { key: 'stand/cb.onBeforeRender', build: 'cub', rise: 4, why: 'SMALL-SKIN (b04): the crew\'s bind inverse in the root around each body part\'s draw - 1 person, 4 parts', g: 'G4183' },
  { key: 'stand/cb.onAfterRender', build: 'cub', rise: 3, why: 'SMALL-SKIN (b04): the crew\'s bind inverse put back after each body part\'s draw - 1 person', g: 'G4183' },
  { key: 'taxi/cb.onBeforeRender', build: 'cub', rise: 4, why: 'SMALL-SKIN (b04): the crew\'s bind inverse in the root around each body part\'s draw - 1 person, 4 parts', g: 'G4183' },
  { key: 'taxi/cb.onAfterRender', build: 'cub', rise: 3, why: 'SMALL-SKIN (b04): the crew\'s bind inverse put back after each body part\'s draw - 1 person', g: 'G4183' },
  { key: 'stand/cb.onBeforeRender', build: 'cessna', rise: 10, why: 'SMALL-SKIN (b04): the crew\'s bind inverse in the root around each body part\'s draw - 2 people, 10 parts', g: 'G4183' },
  { key: 'stand/cb.onAfterRender', build: 'cessna', rise: 9, why: 'SMALL-SKIN (b04): the crew\'s bind inverse put back after each body part\'s draw - 2 people', g: 'G4183' },
  { key: 'taxi/cb.onBeforeRender', build: 'cessna', rise: 10, why: 'SMALL-SKIN (b04): the crew\'s bind inverse in the root around each body part\'s draw - 2 people, 10 parts', g: 'G4183' },
  { key: 'taxi/cb.onAfterRender', build: 'cessna', rise: 9, why: 'SMALL-SKIN (b04): the crew\'s bind inverse put back after each body part\'s draw - 2 people', g: 'G4183' },
];

// ---- the census: one build, the page in node ---------------------------------------------------------------
function ringsIdle(fill) {
  for (const key of ['cover', 'grass']) {
    const ring = fill && typeof fill[key] === 'function' ? fill[key]() : null;
    const s = ring && ring.stat ? ring.stat() : null;
    // (+ growing, PERF-LEAD 1 Dec, A0's approval: THE STEADY VIEWS WAIT FOR THE GROWS. A cell built near the aeroplane grows
    //  for S.grow (0.8 s), its batches' matrices re-uploaded whole every frame (cover_ring growTick); the views counted inside
    //  that window (6 + 12 frames after the placement): the stand's texSubImage2D 1.81 MB a frame against 0.13 MB once the
    //  grows end. The window's cost is not dropped: it is its own row, grow.texSubImage2D, below)
    if (s && (s.queued > 0 || s.dirty > 0 || s.building || s.tierUp > 0 || s.growing > 0)) return false;
  }
  return true;
}
async function settleUploads(frames, idle, uploaded, cap = 120, quietFrames = 30) {
  let more = 0, quiet = 0, previous = uploaded();
  while (more < cap && quiet < quietFrames) {
    await frames(1); more++;
    const current = uploaded();
    quiet = idle() && current === previous ? quiet + 1 : 0;
    previous = current;
  }
  return more; // A permanent allocation still reaches the original cap and is measured/reported, never exempted.
}
async function census(build) {
  const { openPage } = require('./_page_node.js');
  const C = bootMark.C = { who: null, obr: 0, oar: 0, obs: 0, mobr: 0, umw: 0, um: 0, frustum: 0, terrainH: 0, grHeight: 0, renders: 0, hb0: 0, hb1: 0, ht0: 0, ht1: 0, hms0: 0, hms1: 0, pick: null };
  const storage = {};
  if (BUILDS[build]) storage['flydiy.wip'] = fs.readFileSync(path.join(ROOT, BUILDS[build]), 'utf8');
  const FLEETQ = !!process.env.FRAMECOST_FLEET;   // G2225: the six tied down outside at HOME, the flag on
  if (FLEETQ) Object.assign(storage, require('./perf/fleet_b_set.js').storage());
  let mainCam = null;
  const hooks = pageHooks(C, () => mainCam);
  const t0 = Date.now();
  // FRAMECOST_WORKERS=1 (G830): the page's house worker on (the harness's Worker shim and a fake IndexedDB in a fresh
  // directory - a cold cache), as the browser runs it; without it the page takes its no-Worker path, the inline build
  const wk = process.env.FRAMECOST_WORKERS ? { workers: /house_worker\.js/, idb: fs.mkdtempSync(path.join(require('os').tmpdir(), 'fc-idb-')), workerWaitMs: 900000 } : {};
  // (METLA-ON: the census is the field's - Metlakatla cut, as its baseline was taken - unless the query names the town itself)
  const Q0 = (q => /(^|&)town=/.test(q) ? q : (q ? q + '&' : '') + 'town=0')(process.env.FRAMECOST_QUERY || '');
  // THE SHEETS (the user 24 Dec via A0, REDS - see SHEET_STATS): the forest bake's read-backs answer a real GPU's stats; the
  // Cub's first sheet read is PLANTED EMPTY, so its retry runs and is counted (the Cessna: none planted)
  const sheetStats = { cover: SHEET_STATS.answer.cover, mean: SHEET_STATS.answer.mean, plantEmpty: build === 'cub' ? [0] : [] };
  const P = await openPage(Object.assign({ quiet: true, storage, hooks, sheetStats, query: FLEETQ ? (Q0 ? Q0 + '&' : '') + 'fleet=1' : Q0 }, wk));
  const W = P.win;
  const snap = bootMark.snap;
  // the boot's LANDING (every step ran; the frames until the overlay lifts) is its own row, not the last step's
  let cur = null, rows = null;
  const landing = () => { const B = W.BOOT; if (bootMark.cur && B && B.state === 'landing' && !/:landing$/.test(bootMark.cur)) bootMark.open(bootMark.cur.split(':')[0] + ':landing'); };
  P.onFrame((ph) => {
    if (ph === 'start') { landing(); if (C.injectFrame) C.injectFrame(P.frameNo); if (C.uni) { C.uni.on = !!rows; if (rows && !rows.length) { C.uni.t = {}; C.uni.n = 0; } if (rows) C.uni.n++; } wrapPremises(FP && FP.world(), C); P.rec.resetUsed(); C.drawn = rows ? [] : null; C.drawnShadow = rows ? [] : null; C.shadowPass = rows && SHADOW_PASSES ? [] : null; if (C.shadowPass && !rows.length) C.lastPasses = {}; cur = snap(); }
    else if (ph === 'end' && rows && cur) { const r = diff(cur, snap()); r.programs = P.rec.progUsed.size; rows.push(r); if (C.drawn) { C.lastDrawn = C.drawn; C.lastShadow = C.drawnShadow; if (C.shadowPass) Object.assign(C.lastPasses, shadowPassList(C.drawnShadow, C.shadowPass)); } }
  });
  let FP = null;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
  bootMark.close();
  const tGarage = Date.now() - t0;
  const bGo = W.document.getElementById('bGo');
  bootMark.open('rollout:click'); bGo.click();
  // B9 (G1020): a roll-out that changes nothing shows no screen at all - the trip's own log says when it is done
  // (window.FLYDIY_TRIPS); a tree before B9 has none and lifts its roll-out screen
  const tripDone = () => { const T = W.FLYDIY_TRIPS; const t = T && T[T.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); };
  await P.until(() => W.FLYDIY_TRIPS ? tripDone() : (W.BOOT.state === 'gone' && W.BOOT.set === 'rollout'), 900000);
  bootMark.close();
  const tRoll = Date.now() - t0 - tGarage;
  // THE PAGE'S MEMORY after the roll-out (G905, reported, never ratcheted): a full gc first when the child has one
  // (--expose-gc); heapUsed is the JS heap, arrayBuffers the typed arrays' backing stores (the grids, the bins, the
  // textures' image.data) - the harness's own (the recording GL keeps no data) is a constant beside them
  const mem = () => { if (global.gc) { global.gc(); global.gc(); } const m = process.memoryUsage(); const MB = x => +(x / 1048576).toFixed(1); return { heapUsed: MB(m.heapUsed), arrayBuffers: MB(m.arrayBuffers), external: MB(m.external), rss: MB(m.rss) }; };
  const memRoll = mem();
  FP = W.FLIGHT_PROBE;
  mainCam = typeof FP.camera === 'function' ? FP.camera() : FP.camera;
  // THE FLIGHT HELD: the pause button, the world's clocks with it
  const bP = W.document.getElementById('bPause'); if (bP) bP.click();
  // G1119 (ROLLOUT-REAL): A VIEW IS COUNTED ONCE THE COVER RING IS IDLE. A view placed far from the last (the taxi pin, 420 m off the
  // stand) has the ring (cells round the EYE, planted 4 ms a frame, its blocks rebuilt two a frame) dropping and planting
  // for many frames: at WARM 6 the counts measured where that transient happened to stand - the taxi's gl.bufferData 15 on
  // master, 30.5 with the reveal's eye placed right (G1119), 0 / 0 at WARM 60 (four Cub censuses, parkcook=0). So after its
  // WARM frames a view warms on until the ring's queue is empty and no block is left to rebuild, 120 frames at most
  const ringIdle = () => ringsIdle(W.TREE_FILL);
  // FRAMECOST_SETTLE=<max frames> (off by default: the gate's own counts are unchanged): LIKE WITH LIKE. The census runs on
  // a virtual clock, so a tree whose boot does more (a warm draw, a compile) reaches the view with the world's streaming
  // elsewhere - the houses and props drawn at the counted frame differ (C4b's cockpit census: houses 4 vs 2, props 9 vs 8,
  // and the frame's program switches with them, the aeroplane identical). This advances the view in 30-frame windows
  // until a window builds no house and draws the same main-pass median as the one before, then counts - two trees
  // compared at rest. Reported on stderr (SETTLE <view> ...) and in the census's settled map
  const SETTLE = +(process.env.FRAMECOST_SETTLE || 0), settled = {};
  const settle = async tag => {
    if (!SETTLE) return;
    let prev = null, n = 0;
    while (n < SETTLE) {
      rows = []; cur = null; await P.frames(30); const R = rows; rows = null; n += 30;
      const builds = R.reduce((q, r) => q + (r['house.build0'] || 0) + (r['house.build1'] || 0), 0);
      const mains = R.map(r => r['draws.main'] || 0).sort((x, y) => x - y), med = mains.length ? mains[mains.length >> 1] : 0;
      if (!builds && prev === med) { settled[tag] = { frames: n, main: med }; process.stderr.write('SETTLE ' + tag + ' at rest after ' + n + ' frames (main ' + med + ')\n'); return; }
      prev = med;
    }
    settled[tag] = { frames: n, unsettled: true }; process.stderr.write('SETTLE ' + tag + ' still moving after ' + n + ' frames\n');
  };
  let viewTag = 'stand';
  // THE GROW ROW (PERF-LEAD 1 Dec, A0: "a transient that gets worse stays visible"): grow.texSubImage2D = the texture bytes
  // uploaded between the view's placement and its rings at rest (the warm frames and the settle) - the near cells' grow
  // after a placement, the 0.8 s every near cell built while taxiing pays. A ratcheted row like the others
  const texUp = () => (P.rec.bytes && P.rec.bytes.texSubImage2D) || 0;
  const measure = async (warm, frames) => { rows = null; FP.camSettle(); await settle(viewTag); const tex0 = texUp(); await P.frames(warm === undefined ? WARM : warm);
    const more = await settleUploads(n => P.frames(n), ringIdle, () => P.rec.bytes.bufferData || 0);
    if (more) console.error('  (framecost: ' + more + ' more warm frame' + (more > 1 ? 's' : '') + ' for both cover rings to go idle)');
    const grow = texUp() - tex0;
    rows = []; await P.frames(frames || FRAMES); const r = median(rows); rows = null; for (const k of Object.keys(r)) if (/^house\.ms/.test(k)) delete r[k]; r['grow.texSubImage2D'] = grow; return r; };
  const views = {};
  C.phase = () => P.rec.phase;
  if (SHADOW_PASSES) shadowPassHooks(W, C);
  if (UNIFORMS) uniInstall(P, C);
  await debugAids(W, P, FP, C, () => rows, v => { rows = v; });
  // FRAMECOST_PROBE=<file.js> (G1531, a debugging aid, never the gate's): module.exports = async (W, P, FP) => ..., run here, before
  // the views - a repro's live switch and its read-back (stderr)
  if (process.env.FRAMECOST_PROBE) { try { await require(path.resolve(process.env.FRAMECOST_PROBE))(W, P, FP); } catch (e) { process.stderr.write('PROBE threw ' + (e && e.stack) + '\n'); } }
  views.stand = await measure();
  const craft = { stand: await craftCensus(W, P, FP, C) };
  const detail = { stand: drawnDetail(C) };
  if (C.who) { for (const [k, m] of Object.entries(C.who)) { process.stderr.write('WHO ' + k + '\n'); const w = e => e[1] * (+((/\[(\d+) B\]$/.exec(e[0]) || [0, 1])[1]) || 1); for (const [st, n] of Object.entries(m).sort((a, b) => w(b) - w(a)).slice(0, 8)) process.stderr.write('   ' + n + '  ' + st + '\n'); } C.who = null; P.rec.onCall = null; }
  // THE PROOF (on the Cub's stand, where the baseline view is fresh): three regressions injected, each measured
  const selftest = build === 'cub' ? await injections(W, FP, C, views.stand, measure) : null;
  // THE TAXI: a PINNED pose, half-way along the route the pilot plans from HOME's stand (patternPath, 951 m, measured
  // G1010). Pinned so the view is the render's question alone: a change to the pilot's planning must not move the camera
  // (the live route's half-way point is still computed and its distance to the pin reported); and a tree older than
  // G771 (no lineupPose) is measured at the same place - the bisect's case
  const route = taxiPose(W, FP);
  const pose = Object.assign({}, TAXI_PIN, { off: route ? +Math.hypot(route.x - TAXI_PIN.x, route.z - TAXI_PIN.z).toFixed(1) : null });
  placeAt(W, FP, pose);
  // FRAMECOST_CAM=cockpit (a debugging aid, never the gate's): the taxi view from the pilot's head (C4b's cockpit census)
  if (process.env.FRAMECOST_CAM === 'cockpit' && FP.camMode) { FP.camMode('cockpit'); if (W.HEAD_CAM) { W.HEAD_CAM.yaw = 0; W.HEAD_CAM.pitch = -0.3; } }
  if (process.env.FRAMECOST_WHAT === 'taxi') { FP.camSettle(); await P.frames(WARM); await debugAids(W, P, FP, C, () => rows, v => { rows = v; }, 'taxi'); }
  viewTag = 'taxi';
  views.taxi = await measure();
  detail.taxi = drawnDetail(C);
  views.taxi.pose = [pose.x, pose.z, pose.hdg, pose.off === null ? 'no route' : 'route ' + pose.off + ' m off'];
  // FRAMECOST_VILLAGE=1 (AS5b, G934; a third view, never in the verdict or the baseline): the aeroplane stood where the
  // premises' repeated dressing props stand thickest - found from the placements themselves (a LOD or an instanced
  // proxy, both named prop:<key>), so a tree with and a tree without the instancer are measured at the same place
  if (process.env.FRAMECOST_VILLAGE) {
    const vp = villagePose(W);
    if (vp) { placeAt(W, FP, vp); views.village = await measure(); detail.village = drawnDetail(C); views.village.pose = [vp.x, vp.z, vp.hdg, vp.n + ' props within 120 m']; }
  }
  let metlakatla = null;
  // FRAMECOST_METLAKATLA=1 (C3c, G864; a view never in the verdict or the baseline, for FRAMECOST_QUERY=town=1 [&townkit=0]):
  // the aeroplane stood in the middle of Metlakatla's built plots (the median of their groups - a unique house's or a kit
  // lot's, both where the plot's house stands), so the town's unique and kit arms are counted at the same place
  // - everything queued within FRAMECOST_METLAKATLA_R (700 m) of it built first (the renderer's drainNear), then 60
  // frames for the far town's cell bakes and the merges before the counted window
  if (process.env.FRAMECOST_METLAKATLA) {
    const mp = metPose(W, FP);
    if (mp) {
      placeAt(W, FP, mp);
      const R = W.WORLD.premises, t = Date.now();
      const left = R.drainNear(mp.x, mp.z, +(process.env.FRAMECOST_METLAKATLA_R || 700));
      await P.frames(60);
      views.metlakatla = await measure(); detail.metlakatla = drawnDetail(C);
      views.metlakatla.pose = [mp.x, mp.z, mp.hdg, mp.n + ' Metlakatla plots, the drain ' + ((Date.now() - t) / 1000).toFixed(0) + ' s wall, ' + left + ' left queued'];
      metlakatla = { premises: { houses: R.stats.houses, objects: R.stats.objects, queued: R.stats.queued, houseTris: R.stats.houseTris, obstacles: R.stats.obstacles }, kitTown: R.kitTownStats ? R.kitTownStats() : null };
    }
  }
  // FRAMECOST_EYES=<eyes.json> (G3015 SCENERY-SHIP; the user: "you'll also need to check that my manual edits have
  // acceptable impact on performance"; never in the verdict or the baseline - the census's own `eyes` field): their
  // edits SEEN WHERE THEY ARE - each eye { name, x, z, hdg, why } in WORLD metres (tools/perf/eyes_<rev>.json, made from
  // the shipped record by tools/scenery_eyes.js, the SAME file on master and on the ship, so every count reads as a
  // delta): what is queued within 700 m built first (the renderer's drainNear), then CHASE - the aeroplane stood there,
  // the chase camera settled - and AIR - a free camera 300 m over the ground there, looking down - each the frames'
  // median as the views' rows, with the premises' own counts beside (R.stats: houses, objects, the fine patch's chunks, tris, roads kept ...).
  // --compare a.json b.json prints them eye by eye.
  const eyes = {};
  if (process.env.FRAMECOST_EYES && build === (process.env.FRAMECOST_EYES_BUILD || 'cub')) {   // one build's eyes (the Cub's): the scenery is the question, not the aeroplane
    let list = [];
    try { const J = JSON.parse(fs.readFileSync(path.resolve(process.env.FRAMECOST_EYES), 'utf8')); list = J.eyes || J; } catch (e) { process.stderr.write('EYES: ' + e.message + '\n'); }
    const measureFree = async () => { rows = null; await P.frames(WARM); rows = []; await P.frames(FRAMES); const r = median(rows); rows = null; for (const k of Object.keys(r)) if (/^house\.ms/.test(k)) delete r[k]; return r; };
    const premOf = () => { const R = W.WORLD && W.WORLD.premises, s = (R && R.stats) || {}, o = {}; for (const [k, v] of Object.entries(s)) if (typeof v === 'number' && k !== 'ms') o[k] = v; return o; };   // every count the renderer keeps (chunks = the fine patch's)
    for (const e of list) {
      const t = Date.now(), E = eyes[e.name] = { pose: [e.x, e.z, e.hdg || 0, e.why || ''] };
      try {
        // the aeroplane on the nearest DRY ground (a harbour's eye is on the water), within 600 m, then facing the eye
        // (the stand's law, (cos hdg, sin hdg) - 27_premises' taxi-out); the air camera ~150 m back of the eye on
        // that line, 300 m over the ground or the water there, pitched down 1.1 rad (63 deg): the eye mid-frame
        const wo = FP.world(), wet = (x, z) => (wo.waterH ? wo.waterH(x, z) : -1e9) > wo.terrainH(x, z) - 0.3;
        let sx = e.x, sz = e.z, hdg = e.hdg || 0;
        if (wet(sx, sz)) { let got = null; for (let r = 25; r <= 600 && !got; r += 25) for (let k = 0; k < 24 && !got; k++) { const a = k / 24 * 2 * Math.PI, x = e.x + r * Math.cos(a), z = e.z + r * Math.sin(a); if (!wet(x, z)) got = [x, z]; }
          if (got) { sx = got[0]; sz = got[1]; hdg = Math.atan2(e.z - sz, e.x - sx); E.stood = [+sx.toFixed(1), +sz.toFixed(1), +Math.hypot(e.x - sx, e.z - sz).toFixed(0) + ' m from the eye (dry ground)']; } }
        placeAt(W, FP, { x: sx, z: sz, hdg });
        const R = W.WORLD && W.WORLD.premises; const left = R && R.drainNear ? R.drainNear(e.x, e.z, 700) : null;
        await P.frames(60);
        if (FP.camMode) FP.camMode('chase');
        viewTag = 'eye:' + e.name;
        E.chase = await measure(); E.chasePrem = premOf(); E.chaseDetail = drawnDetail(C);
        if (FP.devFree) {
          const gy = Math.max(wo.terrainH(e.x, e.z), wo.waterH ? wo.waterH(e.x, e.z) : -1e9), back = 300 / Math.tan(1.1);
          const dx = Math.cos(hdg), dz = Math.sin(hdg);
          FP.devFree(e.x - dx * back, gy + 300, e.z - dz * back, Math.atan2(dx, -dz), -1.1);   // devCam: fwd = (sin yaw, -cos yaw)
          E.air = await measureFree(); E.airPrem = premOf(); E.airDetail = drawnDetail(C);
          if (FP.camMode) FP.camMode('chase');
        }
        E.left = left; E.wall = Date.now() - t;
        process.stderr.write('EYE ' + e.name + ' main ' + (E.chase['draws.main'] || 0) + ' / air ' + (E.air ? E.air['draws.main'] || 0 : '-') + ' (' + (E.wall / 1000).toFixed(0) + ' s wall)\n');
      } catch (err) { E.failed = String(err && err.message || err); process.stderr.write('EYE ' + e.name + ' threw ' + E.failed + '\n'); }
    }
  }
  // THE ISLAND TEXTURES ARE THE GPU'S (G906): after the roll-out not one keeps its image.data; the class weights were
  // never built (the default stack starts past the class layer); a lost context's re-derive (the canvas's
  // webglcontextrestored handler, called here directly - three's own restore is not run on the recording GL) gives
  // every one its bytes back, and the next frames' uploads drop them again
  const release = await (async () => {
    const GA = W.WORLD && W.WORLD.ground; const G = GA && GA.gpuTex ? GA.gpuTex() : null; if (!G) return null;
    const held = () => G.list.filter(t => t.image && t.image.data).length;
    const r = { n: G.list.length, big: G.list.filter(t => t.image && t.image.width > 1).length, heldAfterRollout: held(), classWeights: GA.classWeights ? GA.classWeights() : null };
    r.rederived = G.restore(); r.heldAfterRestore = held();
    await P.frames(2); r.heldAfterReupload = held();
    return r;
  })();
  // TRANS-FREE (PERF-LEAD 15 Dec): the shed glass's transmission target (three's, the drawing buffer's size, 4x, half float, mipmapped) holds
  // no storage in flight - freed at the roll-out's reveal (app.js freeShedTransmission)
  const transFree = (() => { const T = W.FLYDIY_TRANSFREE; if (!T) return null; return { seen: T.seen, freed: T.freed, px: T.px, err: T.err || null, liveInFlight: typeof T.live === 'function' ? T.live() : 'no live()' }; })();
  craft.taxi = await craftCensus(W, P, FP, C);
  rtraceWrite();
  // THE HYBRID'S CROSSING (flown_bake.js, 2026-09-30): at the taxi's frame the flown model forced near (the live meshes),
  // then into the dithered band (both), then back (the bake) - the first frames after each flip counted one by one:
  // a crossing must link nothing, create no buffer and upload no texture beyond what the taxi's frame does anyway (its
  // median), because the live meshes were drawn once under the roll-out's screen (the craft step's warm draw)
  const FBK = W.FLOWN_BAKE;
  if (!process.env.FRAMECOST_CAM && FBK && FBK.FB && FBK.FB.hybrid && FBK.folds && FBK.folds().some(F => F.set === 'ext')) {
    const flip = async t => { FBK.FB.hyForce = t; rows = []; cur = null; await P.frames(3); const L = rows; rows = null; return L; };
    const near = await flip(1); craft.near = await craftCensus(W, P, FP, C);
    const band = await flip(0.5); craft.band = await craftCensus(W, P, FP, C);
    const back = await flip(0);
    FBK.FB.hyForce = null;
    const T = views.taxi, per = L => L.map(r => ({ bufferData: r['gl.bufferData'] || 0, texImage: (r['gl.texImage2D'] || 0) + (r['gl.texImage3D'] || 0), links: r.links || 0,
      subBytes: r['bytes.bufferSubData'] || 0, draws: r['draws.total'] || 0 }));
    const HW = W.__hyWarm; craft.warm = HW ? { n: HW.n, drawn: HW.drawn, sameModel: HW.model === FP.model(), live: FBK.folds().reduce((k, F) => k + F.live.length, 0) } : null;
    craft.cross = { near: per(near), band: per(band), back: per(back), taxi: { bufferData: T['gl.bufferData'] || 0, texImage: (T['gl.texImage2D'] || 0) + (T['gl.texImage3D'] || 0), links: T.links || 0 } };
  }
  // CRAFT-SHADOW (G3110, PERF-LEAD 14 Dec, A0: "the census counts craft SHADOW draws as 0 on both sides, so the fold's
  // 2580 -> 900 shadow draw saving isn't seen by any gate"): THE AEROPLANE'S SHADOW DRAWS, BY OWNER, ITS MAP DRAWN EVERY
  // FRAME. The views run paused and still, so shadow_near's cache (G1410) redraws the craft's cascade only on its 2 s beat
  // and the views' medians hold no shadow draw at all. Here, LAST (nothing is measured after it; at the taxi pose), the
  // cache is off (SHADOW_NEAR.S.cache = false: every map due every frame) for WARM + FRAMES frames and each shadow draw of
  // a mesh of model.grp is counted (craftShDraw): draws, draws.fold (app.js shadowFoldBuild's shadow-only mesh), draws.own
  // (a caster casting itself: rig-written, skinned, its own depth material, alone in its depth state), pass.<light:viewport>,
  // owner.<the program owner of its material>. The medians are the ratchet's view 'craftsh': a change that undoes the fold
  // (each folded caster drawn on its own again) is RED. THE PROOF (the Cub): the fold undone for a window (each fold
  // hidden, its casters casting again) must turn draws / draws.own RED against the window before it (selftest d).
  const craftShWindow = async () => {
    const SN = W.SHADOW_NEAR, m = FP.model && FP.model();
    if (!SN || !SN.S || !m || !m.grp) return null;
    const set = new Set(); m.grp.traverse(o => { if (o.isMesh || o.isLine || o.isPoints) set.add(o); });
    const own = W.PROGRAMS && W.PROGRAMS.ownersOf;
    const ownerOf = o => { const mt = [].concat(o.material)[0]; let w = null; try { w = own && mt ? own(mt)[0] : null; } catch (e) { w = null; } return w || famOf(o); };
    shadowPassHooks(W, C);
    const cache0 = SN.S.cache, L = [], all = [];
    SN.S.cache = false;
    try {
      rows = null; await P.frames(WARM);
      for (let i = 0; i < FRAMES; i++) {
        const R = { draws: 0, 'draws.fold': 0, 'draws.own': 0 };
        C.craftSh = { set, R, ownerOf, owners: C.craftShOwners || (C.craftShOwners = new Map()) };
        rows = []; cur = null; await P.frames(1); all.push(...rows); rows = null;
        L.push(R);
      }
    } finally { C.craftSh = null; SN.S.cache = cache0; rows = null; }
    const r = median(L), a = median(all);
    return { row: r, shadowAll: a['draws.shadow'] || 0, folds: m.shadowFold ? { from: m.shadowFold.from, to: m.shadowFold.to, verts: m.shadowFold.verts, skip: m.shadowFold.skip } : null };
  };
  const csw = await craftShWindow();
  if (csw) { views.craftsh = csw.row; craft.shadowWindow = { shadowAll: csw.shadowAll, folds: csw.folds }; }
  if (csw && selftest) {
    const folds = (FP.model().shadowFold || {}).folds || [], back = [];
    for (const F of folds) { back.push([F, F.visible]); F.visible = false; for (const b of (F.skeleton && F.skeleton.bones) || []) { back.push([b, null, b.castShadow]); b.castShadow = true; } }
    const inj = folds.length ? await craftShWindow() : null;
    for (const [o, vis, cs] of back) { if (vis !== null) o.visible = vis; else o.castShadow = cs; }
    const red = inj ? compare(csw.row, inj.row, '', '*', true).filter(x => x.state === 'RED' && /^draws(\.own)?$/.test(x.key)) : [];
    selftest['d_foldUndone_x' + folds.length] = { red: red.length, rows: red.map(x => x.key + ' ' + x.base + ' -> ' + x.now) };
  }
  const wd = FP.world();
  const health = { metlakatla, premises: !!(wd.premises && wd.premises.rec), townCut: (W.FLYDIY_TOWN && W.FLYDIY_TOWN.n) || 0, raster: !!(wd.premises && wd.premises.overlay && wd.premises.overlay.raster && wd.premises.overlay.raster.on),
    world: W.FLYDIY_WORLD, depth: W.FLYDIY_DEPTH, gfx: W.GFX && W.GFX.get ? (g => ({ preset: g.preset, shadows: g.shadows }))(W.GFX.get()) : null,
    thrown: P.errors.filter(e => /^(script |timer: |frame: |FLYDIY_BOOT)/.test(e)).slice(0, 5),
    // G1532: draws that sample a texture attached to their own framebuffer (the fake GL's feedback tracker) - the GPU refuses them
    feedbacks: P.rec.feedbacks || 0, feedback: (P.rec.feedback || []).slice(0, 4),
    // (C3c, G864) Metlakatla with the town on (FRAMECOST_QUERY=town=1): the premises' own count and the town kit's state
    premisesStats: (R => (R && R.stats ? { houses: R.stats.houses, objects: R.stats.objects, queued: R.stats.queued, houseTris: R.stats.houseTris, lights: R.stats.lights, obstacles: R.stats.obstacles } : null))(W.WORLD && W.WORLD.premises),
    kitTown: (R => (R && R.kitTownStats ? R.kitTownStats() : null))(W.WORLD && W.WORLD.premises) };
  craft.bake = W.FLOWN_BAKE ? (W.FLOWN_BAKE.FB.last || null) : undefined;
  detail.scene = matCensus(W.WORLD && W.WORLD.scene);
  // (G1528, POTATO-DEEP) the premises patch's own numbers: its level-0 / all-level triangles, the sunk vertices, the deepened sink
  detail.patch = (() => { let g = null; if (W.WORLD && W.WORLD.scene) W.WORLD.scene.traverse(o => { if (!g && o.name === 'premises:patch' && o.userData && o.userData.blocks) g = o; });
    return g ? { tris0: g.userData.tris, trisAll: g.userData.trisAll, blocks: g.userData.blocks, sunk: g.userData.sunk, sinkDeep: g.userData.sinkDeep } : null; })();
  if (process.env.FRAMECOST_WHAT) process.stderr.write('DETAIL ' + JSON.stringify(detail, null, 1) + '\n');
  if (UNIFORMS) process.stderr.write('UNIFORMS ' + JSON.stringify(Object.fromEntries(Object.entries(detail).map(([v, d]) => [v, d && d.uniforms])), null, 1) + '\n');
  // AS3 (G918): the KTX2 path (reported): the ground library's packs (KTX2 or raw, why not), the transcodes, the worker ms
  const ktx2 = { ground: W.GROUND_LIB && W.GROUND_LIB.stats ? W.GROUND_LIB.stats() : null, loader: W.KTX2 && W.KTX2.stats ? W.KTX2.stats() : null, workerMsgs: P.io.workerMsgs };
  // AS6 (G937): THE CREW at the stand (reported, never ratcheted): the characters seated in the flown aeroplane, the
  // textures their materials hold and what those cost on the GPU (= what they uploaded, once each): an image as RGBA8 +
  // the GPU's mips, a KTX2 its transcoded levels (BC7 here: the recording GL answers as a desktop)
  const crew = (() => {
    let root = FP.model && FP.model() && FP.model().grp; if (!root) return null;
    while (root.parent) root = root.parent;
    const people = new Set(), mats = new Set(), texs = new Map();
    root.traverse(o => { const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : []; for (const m of ms) if (m.userData && m.userData.charKey) {
      people.add(m.userData.charKey); mats.add(m);
      for (const slot of ['map', 'normalMap', 'roughnessMap', 'metalnessMap']) { const t = m[slot]; if (t && !texs.has(t)) texs.set(t, { key: m.userData.charKey, slot }); } } });
    const r = { people: [...people].sort(), materials: mats.size, budget: [...mats].filter(m => m.userData.charBudget).length, textures: texs.size, ktx2: 0, images: 0, pending: 0, gpuBytes: 0, byChar: {} };
    for (const [t, w] of texs) {
      let b = 0;
      if (t.isCompressedTexture && t.mipmaps) { r.ktx2++; for (const mp of t.mipmaps) b += mp.data ? mp.data.byteLength : 0; }
      else if (t.image && t.image.width) { r.images++; b = Math.round(t.image.width * t.image.height * 4 * 4 / 3); }
      else r.pending++;
      r.gpuBytes += b; r.byChar[w.key] = (r.byChar[w.key] || 0) + b;
    }
    return r;
  })();
  // G2225: the fleet as it stood (FRAMECOST_FLEET=1 only - the plain census carries no such field)
  const fleet = FLEETQ ? (() => { const S = W.FLEET_STAND && W.FLEET_STAND.state, F = W.PARKED && W.PARKED.fleet;
    return { on: !!(W.PARKED && W.PARKED.fleetOn()), stood: S ? S.holders.length : 0, filled: S ? S.holders.filter(h => h.children.length).length : 0, held: S && S.plan ? S.plan.held.length : null,
      miss: S && S.plan ? S.plan.miss.length : null, decodes: F ? F.stats.decodes : 0, captures: F ? F.stats.captures : 0, queued: F ? F.stats.queued : 0, store: W.__fcFleetStore ? { gets: W.__fcFleetStore.gets, made: W.__fcFleetStore.made } : null,
      levels: S ? S.holders.map(h => { const l = h.children[0]; return h.userData.fleetSlot + ':' + (l ? l.levels.findIndex(v => v.object.visible) : 'empty'); }) : [] }; })() : undefined;
  return { build, health, release, transFree, ktx2, crew, frames: FRAMES, warm: WARM, views, eyes, craft, detail, settled, boot: bootMark.rows, selftest, fleet, mem: { rollout: memRoll, end: mem() }, programsTotal: W.FLYDIY_RENDERER.info.programs.length,
    wall: { garage: tGarage, rollout: tRoll, total: Date.now() - t0 }, errors: P.errors.slice(0, 20), errorsN: P.errors.length,
    sheet: P.sheet ? { reads: P.sheet.reads, answered: P.sheet.answered, planted: P.sheet.planted, planned: sheetStats.plantEmpty.length,
      empty: P.errors.filter(e => /impostor bake: .* sheet EMPTY/.test(e)).length, retried: P.errors.filter(e => /impostor bake: .* sheet (EMPTY|BLACK) .* - retry \d/.test(e)).length } : null };
}
// the page's hooks for a census (B9: shared with GATE ROUNDTRIP): the three counters, the boot's step marks, the
// graphics the census holds (gamer, shadows full), the world's terrainH and the renderer's passes
function pageHooks(C, getCam) {
  return {
    afterScript(name, P) {
      const W = P.win;
      if (name === 'vendor/three.min.js') installThree(W.THREE, C);
      if (name === 'src/viewer/boot.js' && W.BOOT) wrapBoot(W, P);
      if (name === 'src/viewer/gfx_settings.js' && W.GFX) { W.GFX.set('preset', 'gamer'); W.GFX.set('shadows', 'full');
        // FRAMECOST_GFX='{"bands":"mid"}' (G1110): graphics rows over the gamer pin - a census of an option, never the gate's
        if (process.env.FRAMECOST_GFX) { const o = JSON.parse(process.env.FRAMECOST_GFX); for (const k in o) W.GFX.set(k, o[k]); } }
      // G800: the house generator's builds by level of detail (calls, triangles built) - the town step's build work
      if (name === 'tools/_house_gen.js' && W.HOUSE_GEN && !W.HOUSE_GEN.__fc) { const HG = W.HOUSE_GEN, b = HG.build; HG.__fc = true;
        HG.build = function (P, lod) { const t0 = process.hrtime.bigint(), r = b.apply(this, arguments), l = lod ? 1 : 0; C['hms' + l] += Number(process.hrtime.bigint() - t0) / 1e6; C['hb' + l]++; C['ht' + l] += (r && r.stats && r.stats.tris) || 0; return r; }; }
      // C4b (G875): THE FLOWN BAKE ENGAGES HERE AS IT DOES IN THE GAME. The recording GL draws nothing, so the bake's
      // read-back is all zeros and the step bows out (0 % of the atlas written: the live shader flies) - the census
      // then measured an aeroplane no player sees. During the step only, its read-back returns a written mid-grey texel.
      // G2225 (FRAMECOST_FLEET=1): the fleet's bakes from the synthetic store (no GPU, no IndexedDB in node)
      if (name === 'src/viewer/parked.js' && W.PARKED && process.env.FRAMECOST_FLEET) W.PARKED.fleet.store = W.__fcFleetStore = require('./_fleet_synth.js').fleetStore(W);
      if (name === 'src/viewer/flown_bake.js' && W.FLOWN_BAKE) { const FBk = W.FLOWN_BAKE, st = FBk.step;
        FBk.step = async function () { C.fbFill = true; try { return await st.apply(this, arguments); } finally { C.fbFill = false; } }; }
    },
    beforeScript(name, P) {
      const W = P.win;
      if (name === 'src/viewer/app.js') {
        // the world's terrainH, counted where every caller reads it (the world object's own property)
        if (typeof W.makeWorld === 'function') { const mk = W.makeWorld; W.makeWorld = function () { const w = mk.apply(this, arguments); wrapWorld(w, C); return w; }; }
        // the renderer: its render (the pass it draws) and its shadow pass, once app.js makes it
        let R = null;
        Object.defineProperty(W, 'FLYDIY_RENDERER', { configurable: true, get: () => R, set: v => { R = v; if (v && !v.__fc) wrapRenderer(v, P, C, getCam); } });
      }
    },
  };
}
// ---- the debugging aids (stderr only, never in the verdict) ------------------------------------------------------
//   FRAMECOST_WHO=1     the callers of terrainH and of the buffer / texture / matrix uploads, sampled, over the stand's
//                       frames; the premises overlay's state
//   FRAMECOST_WHAT=1    what the main pass drew in one frame, by object path and material (=taxi: at the taxi pose)
//   FRAMECOST_VILLAGE=1 a third view, `village`: the aeroplane by the thickest cluster of the premises' repeated
//                       dressing props (G934's instancer) - for a --compare, never in the verdict
//   FRAMECOST_UNIFORMS=1  every uniform upload of the measured frames by call, uniform, pass, program and drawn object
//   FRAMECOST_PROBE=N   N frames at the stand, a line every 10 (draws, GL calls, terrainH, ...): how the world settles
async function debugAids(W, P, FP, C, getRows, setRows, at) {
  const E = process.env;
  if (E.FRAMECOST_WHO) {
    Error.stackTraceLimit = 60;
    C.who = {}; P.rec.onCall = (n, b) => { if (!/SubData|SubImage|bufferData/.test(n)) return;
      // the first frames outside three and this harness: the page's line that asked for the upload, and the bytes
      const st = (new Error().stack || '').split('\n').slice(1).map(l => l.trim()).filter(l => !/three\.min\.js|_fake_gl\.js|_framecost_check\.js|_page_node\.js|node:/.test(l)).slice(0, 3).map(l => l.replace(/^at /, '').replace(/\(.*[\/\\]/, '(')).join(' < ');
      const m = C.who[n] || (C.who[n] = {}); const k = st + ' [' + b + ' B]'; m[k] = (m[k] || 0) + 1; };
    // who marks a buffer attribute dirty (its upload next draw): the setter's caller and the attribute's bytes
    for (const K of ['BufferAttribute', 'InterleavedBuffer']) { const pr = W.THREE[K] && W.THREE[K].prototype, d = pr && Object.getOwnPropertyDescriptor(pr, 'needsUpdate');
      if (d && d.set) Object.defineProperty(pr, 'needsUpdate', { configurable: true, get: d.get, set(v) { if (v === true && C.who) { const b = this.array ? this.array.byteLength : 0; const st = (new Error().stack || '').split('\n').slice(2, 4).map(l => l.trim().replace(/^at /, '').replace(/\(.*[\/\\]/, '(')).join(' < '); const m = C.who['dirty ' + K] || (C.who['dirty ' + K] = {}); const k = st + ' [' + b + ' B]'; m[k] = (m[k] || 0) + 1; } d.set.call(this, v); } }); }
    const w = FP.world(), PM = w.premises && w.premises.overlay;
    process.stderr.write('PREMISES rec ' + !!(w.premises && w.premises.rec) + ' town cut ' + (W.FLYDIY_TOWN && W.FLYDIY_TOWN.n) + ' raster flag ' + W.FLYDIY_GROUND_RASTER + ' overlay ' + !!PM + ' raster ' + JSON.stringify(PM && PM.raster) + '\n');
  }
  if (E.FRAMECOST_PROBE) {
    setRows([]);
    for (let i = 0; i < +E.FRAMECOST_PROBE; i++) {
      await P.frames(1);
      if (i % 10 === 9) { const r = getRows()[getRows().length - 1]; process.stderr.write('PROBE ' + (i + 1) + ' ' + JSON.stringify({ d: r['draws.total'], dm: r['draws.main'], ds: r['draws.shadow'], gl: r['gl.calls'], th: r['world.terrainH'], gr: r['world.grHeight'], umw: r['three.updateMatrixWorld'], ft: r['three.frustumTests'] }) + '\n'); }
    }
    setRows(null);
  }
  if (E.FRAMECOST_WHAT && (E.FRAMECOST_WHAT === 'taxi') === !!at) {
    setRows([]); await P.frames(1); setRows(null);
    const by = {};
    for (const o of C.lastDrawn || []) { let n = o; const pth = []; while (n && pth.length < 3) { if (n.name) pth.push(n.name); n = n.parent; }
      const m = [].concat(o.material)[0]; const k = (o.isInstancedMesh ? 'I:' : o.isBatchedMesh ? 'B:' : '') + (pth.reverse().join('/') || o.type) + ' | ' + (m && (m.name || m.type)); by[k] = (by[k] || 0) + 1; }
    process.stderr.write('WHAT ' + (C.lastDrawn || []).length + '\n' + Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 60).map(([k, v]) => '  ' + v + ' ' + k).join('\n') + '\n');
  }
}
// ---- WHAT A VIEW DREW, AND THE MATERIALS BY UUID AND BY SIGNATURE (AS4a, G920) --------------------------------------
// Read off the last measured frame's own draw list (the hooks above record the drawn meshes; nothing is drawn for it): the
// draws by FAMILY (the nearest named ancestor's name, cut at its first ':' '#' or digit) in the main and shadow passes, and
// the distinct materials drawn, by object (uuid) and by SIGNATURE (the type and every value three uploads or keys a program
// on: maps by texture, colours, scalars, the program key, and the uniforms a hook hands in). Reported in the census
// (`detail`), never ratcheted: the gap uuid - sig is what a signature dedupe can still take.
const famOf = o => { for (let n = o; n; n = n.parent) if (n.name) return n.name.split(/[:#]/)[0].replace(/[0-9_.-]+$/, '') || n.name; return o.type; };
const MAT_KEYS = ['side', 'transparent', 'opacity', 'alphaTest', 'alphaToCoverage', 'depthWrite', 'depthTest', 'blending', 'vertexColors', 'flatShading', 'wireframe', 'fog', 'toneMapped',
  'roughness', 'metalness', 'emissiveIntensity', 'envMapIntensity', 'aoMapIntensity', 'lightMapIntensity', 'bumpScale', 'displacementScale', 'clearcoat', 'transmission', 'sheen', 'ior', 'reflectivity', 'dithering', 'polygonOffset', 'polygonOffsetFactor', 'polygonOffsetUnits', 'colorWrite', 'visible'];
function matSig(m) {
  if (!m) return 'none';
  const t = [m.type];
  for (const k of MAT_KEYS) if (m[k] !== undefined) t.push(k + '=' + (typeof m[k] === 'number' ? +m[k].toFixed(5) : m[k]));
  for (const k of Object.keys(m)) { const v = m[k]; if (v && v.isTexture) t.push(k + '@' + v.uuid); else if (v && v.isColor) t.push(k + '#' + v.getHexString()); else if (v && v.isVector2) t.push(k + '<' + v.x + ',' + v.y); }
  try { t.push('key:' + (m.customProgramCacheKey ? m.customProgramCacheKey() : '')); } catch (e) {}
  if (m.defines) t.push('def:' + JSON.stringify(m.defines));
  // a hook's own uniforms (a material's userData holds the objects its onBeforeCompile hands to the program)
  const ud = m.userData || {};
  for (const k of Object.keys(ud).sort()) { const v = ud[k]; if (v && typeof v === 'object' && 'value' in v) t.push('u.' + k + '=' + (typeof v.value === 'number' ? +v.value.toFixed(5) : v.value && v.value.uuid ? v.value.uuid : JSON.stringify(v.value))); }
  if (m.uniforms) for (const k of Object.keys(m.uniforms).sort()) { const v = m.uniforms[k] && m.uniforms[k].value; t.push('U.' + k + '=' + (v && v.uuid ? v.uuid : v && v.isColor ? v.getHexString() : typeof v === 'number' ? +v.toFixed(5) : v && v.toArray ? v.toArray().map(x => +(+x).toFixed(5)).join(',') : typeof v)); }
  return t.join('|');
}
function matTally(objs) {
  const uu = new Set(), sg = new Set(), fam = {};
  for (const o of objs) for (const m of [].concat(o.material)) { if (!m) continue; uu.add(m.uuid); const s = matSig(m); sg.add(s);
    const f = famOf(o), F = fam[f] || (fam[f] = { uu: new Set(), sg: new Set() }); F.uu.add(m.uuid); F.sg.add(s); }
  const byFam = {}; for (const [f, F] of Object.entries(fam)) byFam[f] = [F.uu.size, F.sg.size];
  // the trees' materials (trees.js hookLeaf: userData.uLeaf) by uuid, by signature, and by MAP alone - the last is
  // what a tint carried per instance (not per material) would leave
  const leaf = { uu: new Set(), sg: new Set(), map: new Set() };
  for (const o of objs) for (const m of [].concat(o.material)) if (m && m.userData && m.userData.uLeaf) { leaf.uu.add(m.uuid); leaf.sg.add(matSig(m)); leaf.map.add((m.map ? m.map.uuid : '-') + '|' + m.userData.uLeaf.value + '|' + (m.userData.uCut ? m.userData.uCut.value : 0) + '|' + (m.customProgramCacheKey ? m.customProgramCacheKey() : '')); }
  return { uuid: uu.size, sig: sg.size, byFam, leaf: [leaf.uu.size, leaf.sg.size, leaf.map.size] };
}
function drawnDetail(C) {
  const count = list => { const r = {}; for (const o of list || []) { const f = famOf(o); r[f] = (r[f] || 0) + 1; } return r; };
  // FRAMECOST_WHAT: the main pass's draws by the nearest name and the material (the families' members), stderr only
  let names = null;
  if (process.env.FRAMECOST_WHAT) { names = {}; for (const o of C.lastDrawn || []) { let n = o; while (n && !n.name) n = n.parent; const m = [].concat(o.material)[0];
    const k = (o.isInstancedMesh ? 'I:' : o.isBatchedMesh ? 'B:' : o.isSkinnedMesh ? 'S:' : '') + (n ? n.name : '-') + ' | ' + (m ? (m.name || m.type) + (m.map ? ' map' : '') : '-'); names[k] = (names[k] || 0) + 1; }
    names = Object.fromEntries(Object.entries(names).sort((a, b) => b[1] - a[1]).slice(0, 80)); }
  // (G1527, POTATO-DEEP) FRAMECOST_WHAT also tallies the main pass's TRIANGLES by the drawn object's named path from the scene
  // (its first three named ancestors): which owner a weak card's taxi pays for - stderr only, never in the verdict
  let tris = null;
  if (process.env.FRAMECOST_WHAT) { tris = {}; const seen = new Set();
    for (const o of C.lastDrawn || []) { if (seen.has(o)) continue; seen.add(o); const g = o.geometry; if (!g || !o.isMesh) continue;
      let n = g.index ? g.index.count : (g.attributes.position ? g.attributes.position.count : 0);
      if (g.drawRange && g.drawRange.count !== Infinity) n = Math.min(n, g.drawRange.count);
      const inst = o.isInstancedMesh ? o.count : (g.isInstancedBufferGeometry && g.instanceCount !== Infinity ? g.instanceCount : 1);
      const path = []; for (let p = o; p && p.parent; p = p.parent) if (p.name) path.unshift(p.name);
      const k = path.slice(0, +(process.env.FRAMECOST_TRIS_DEPTH || 3)).join('/') || (o.type + ':' + ([].concat(o.material)[0] || {}).type); tris[k] = (tris[k] || 0) + n / 3 * inst; }
    tris = Object.fromEntries(Object.entries(tris).sort((a, b) => b[1] - a[1]).slice(0, 60).map(([k, v]) => [k, Math.round(v)])); }
  return { main: count(C.lastDrawn), shadow: count(C.lastShadow), mats: matTally(C.lastDrawn || []), names, tris, shadowPasses: C.lastPasses || undefined, uniforms: uniDetail(C) };
}
// FRAMECOST_UNIFORMS=1 (PERF-1 P3a, a debugging aid, never in the verdict): WHO SENDS THE UNIFORMS. Every uniform* call of
// the measured frames, tagged by the call, the uniform's name, the pass, the program (its SHADER_NAME) and the object three
// was drawing - the last one whose onBeforeRender / onBeforeShadow it read: three uploads a draw's uniforms right after
// (a program's first draw in a pass also carries the camera's and lights' uniforms). Per frame (calls, bytes), rolled up
// several ways, in the census's detail.<view>.uniforms and on stderr ('UNIFORMS'). The question it answers: the taxi's
// gl.uniform4fv 626 -> 5176 at 52ab (three re-uploads a vec4 ARRAY uniform at every material switch, with no value cache).
const UNIFORMS = !!process.env.FRAMECOST_UNIFORMS;
function uniInstall(P, C) {
  C.uni = { on: false, n: 0, t: {} };
  P.rec.onUni = (name, b, loc) => {
    const U = C.uni; if (!U.on) return;
    const o = C.cur, m = o && [].concat(o.material)[0], pth = [];
    for (let q = o; q && pth.length < 3; q = q.parent) if (q.name) pth.unshift(q.name);
    const k = [name, loc && loc.name ? loc.name.replace(/\[0\]$/, '[]') : '?', P.rec.phase, loc ? P.rec.progNames.get(loc.p) || '?' : '?',
      o ? famOf(o) : '-', pth.join('/') || (o ? o.type : '-'), m ? m.name || m.type : '-'].join('\t');
    const e = U.t[k] || (U.t[k] = [0, 0]); e[0]++; e[1] += b || 0;
  };
}
// the tally rolled up by some of its fields ([calls, bytes] a frame, the top `top` by calls); `only` keeps those calls
function uniDetail(C) {
  const U = C.uni; if (!U || !U.n) return undefined;
  const roll = (idx, top, only) => { const r = {};
    for (const [k, [c, b]] of Object.entries(U.t)) { const f = k.split('\t'); if (only && !only.test(f[0])) continue;
      const kk = idx.map(i => f[i]).join(' | '), e = r[kk] || (r[kk] = [0, 0]); e[0] += c; e[1] += b; }
    return Object.fromEntries(Object.entries(r).sort((a, b) => b[1][0] - a[1][0]).slice(0, top).map(([k, [c, b]]) => [k, [+(c / U.n).toFixed(1), Math.round(b / U.n)]])); };
  const V4 = /^uniform4f/;
  return { frames: U.n, fields: 'call | uniform | pass | program | family | path | material', byCall: roll([0], 30), byCallPass: roll([0, 2], 40),
    v4ByFamily: roll([0, 2, 4], 40, V4), v4ByUniform: roll([0, 1], 60, V4), v4ByProgramUniform: roll([0, 3, 1], 60, V4),
    v4ByPathMaterial: roll([0, 2, 5, 6], 80, V4), v4Rows: roll([0, 1, 2, 3, 4, 5, 6], 150, V4), allByFamily: roll([2, 4], 40) };
}
// FRAMECOST_SHADOW_PASSES=1 (G1125, NEAR-LAYER; a debugging aid, never in the verdict): the last measured frame's shadow
// draws BY PASS (each pass as the last measured frame that drew it had it: the far map draws every 2nd frame) - the light and the viewport three asked getCamera for ('sun:0' the world's far map, 'sunNear:0' the
// craft's cascade, 'sunNear:1' the 60 m box) - each draw keyed by the object's child-index path from the scene, its
// family and its layers (N near, C craft, F far) as they stood: tools/_nearlayer_compare.js diffs two censuses' lists
const SHADOW_PASSES = !!process.env.FRAMECOST_SHADOW_PASSES;
function shadowPassHooks(W, C) {
  const sc = W.WORLD && W.WORLD.scene; if (!sc) return;
  sc.traverse(o => { if (!o.isLight || !o.castShadow || !o.shadow || o.shadow.__fcPass) return;
    const sh = o.shadow, g = sh.getCamera, name = o.name || 'sun'; sh.__fcPass = true;
    sh.getCamera = function (i) { C.shCur = name + ':' + (i | 0); return g.apply(this, arguments); }; });
}
function shadowPassList(D, P) {
  if (!D || !P || D.length !== P.length) return {};
  const out = {};
  for (let i = 0; i < D.length; i++) {
    const o = D[i], ix = []; for (let n = o; n.parent; n = n.parent) ix.push(n.parent.children.indexOf(n));
    const lay = (o.layers.isEnabled(3) ? 'N' : '') + (o.layers.isEnabled(5) ? 'C' : '') + (o.layers.isEnabled(2) ? 'F' : '');
    const k = ix.reverse().join('.') + ' ' + famOf(o) + (o.isInstancedMesh ? ' I' : o.isBatchedMesh ? ' B' : '') + ' [' + lay + ']';
    const R = out[P[i] || '?'] || (out[P[i] || '?'] = { n: 0, keys: {} }); R.n++; R.keys[k] = (R.keys[k] || 0) + 1;
  }
  return out;
}
function matCensus(scene) {
  if (!scene) return null;
  const objs = []; scene.traverse(o => { if (o.material && (o.isMesh || o.isPoints || o.isLine || o.isSprite)) objs.push(o); });
  return matTally(objs);
}
// ---- the counters inside three -------------------------------------------------------------------------------
function installThree(T, C) {
  const O = T.Object3D.prototype, M = T.Material.prototype;
  const umw = O.updateMatrixWorld, um = O.updateMatrix;
  O.updateMatrixWorld = function (f) { C.umw++; return umw.call(this, f); };
  O.updateMatrix = function () { C.um++; return um.call(this); };
  // the per-draw hooks: three reads object.onBeforeRender / onAfterRender (and material.onBeforeRender) once per draw,
  // onBeforeShadow / onAfterShadow once per shadow draw - a read of a CUSTOM one is a callback run
  const hook = (proto, k, ctr, pick) => {
    const DEF = proto[k], slot = '__fc_' + k;
    Object.defineProperty(proto, k, { configurable: true,
      get() { const f = this[slot]; if (pick) C.cur = this; if (pick && C.drawn && this.isMesh && (!C.phase || C.phase() === pick)) { (pick === 'shadow' ? C.drawnShadow : C.drawn).push(this); if (pick === 'shadow' && C.shadowPass) C.shadowPass.push(C.shCur); }
        if (C.craft && (pick || k === 'onBeforeShadow') && C.craft.set.has(this)) craftDraw(C, this, k === 'onBeforeShadow' ? 'shadow' : C.phase ? C.phase() : 'main');
        if (C.craftSh && k === 'onBeforeShadow' && C.craftSh.set.has(this)) craftShDraw(C, this);
        if (f) { C[ctr]++; return f; } return DEF; },
      set(f) { Object.defineProperty(this, slot, { value: f === DEF ? undefined : f, writable: true, configurable: true, enumerable: false }); } });
  };
  hook(O, 'onBeforeRender', 'obr', 'main'); hook(O, 'onAfterRender', 'oar'); hook(O, 'onBeforeShadow', 'obs', 'shadow'); hook(O, 'onAfterShadow', 'obs');
  hook(M, 'onBeforeRender', 'mobr');
  const F = T.Frustum.prototype;
  for (const k of ['intersectsObject', 'intersectsSprite']) { const f = F[k]; F[k] = function (o) { C.frustum++; return f.call(this, o); }; }
}
// C4b (G875): THE AEROPLANE'S OWN SHARE - its draws by pass, the materials and programs its main-pass draws use
// (a census field beside the views, never in the ratchet's rows: the whole frame's counts already carry it)
function craftDraw(C, o, ph) {
  const K = C.craft; K[ph] = (K[ph] || 0) + 1;
  if (ph !== 'main') return;
  for (const m of [].concat(o.material)) if (m) K.mats.add(m);
  if (o.isSkinnedMesh) K.skinned++;
}
// CRAFT-SHADOW (G3110, PERF-LEAD 14 Dec, A0 after hotfix 175's PLANE-FOLD A): one shadow draw of a mesh of the aeroplane -
// the fold (app.js shadowFoldBuild's shadow-only SkinnedMesh) or a caster casting itself - by the pass (the light and
// viewport three asked getCamera for) and by its owner (the program owner of its material, the recorder census's word)
function craftShDraw(C, o) {
  const K = C.craftSh, R = K.R, fold = !!o.userData.shadowFoldMesh;
  R.draws++; R[fold ? 'draws.fold' : 'draws.own']++;
  const p = 'pass.' + (C.shCur || '?'); R[p] = (R[p] || 0) + 1;
  let w = K.owners.get(o); if (w === undefined) { w = fold ? 'shadow fold' : K.ownerOf(o); K.owners.set(o, w); }
  const ok = 'owner.' + w; R[ok] = (R[ok] || 0) + 1;
}
async function craftCensus(W, P, FP, C, n) {
  const m = FP.model && FP.model(), set = new Set();
  if (m && m.grp) m.grp.traverse(o => { if (o.isMesh || o.isLine || o.isPoints) set.add(o); });
  let r = null;
  for (let i = 0; i < (n || 3); i++) {
    C.craft = { set, main: 0, shadow: 0, other: 0, skinned: 0, mats: new Set() };
    await P.frames(1);
    r = C.craft;
  }
  C.craft = null;
  // FRAMECOST_CRAFT=1: every mesh the aeroplane drew, by the payload bucket it came from (stderr, a debugging aid)
  if (process.env.FRAMECOST_CRAFT && m && m.data) {
    const who = new Map(), D = m.data, mats = D.mats || {};
    for (const k in D.groups || {}) who.set(D.groups[k].pos, { k, part: '' });
    for (const pt of D.parts || []) for (const k in pt.groups) who.set(pt.groups[k].pos, { k, part: pt.kind });
    const rows = {};
    for (const o of set) { const g = o.geometry, pa = g && g.attributes && g.attributes.position; const w = pa && who.get(pa.array);
      const mt = [].concat(o.material)[0] || {}, rec = w ? (mats[w.k] || {}) : {};
      const cls = w ? [w.part || 'grp', rec.fin || '-', rec.inside ? 'in' : '', rec.spin ? 'spin' + rec.spin : '', rec.char ? 'char' : '', rec.lamp || rec.lampCup ? 'lamp' : '', rec.panel ? 'panel' : '', rec.ves ? 'ves' : '', rec.propMat ? 'kit' : '', rec.opacity < 1 ? 'clear' : '', rec.sec === 'dashFace' ? 'facia' : ''].filter(Boolean).join(' ') : (o.name || o.type) + ' ' + (o.userData.still ? 'still' : '');
      const key = cls + ' | ' + (mt.name || mt.type); rows[key] = (rows[key] || 0) + 1; }
    process.stderr.write('CRAFT ' + set.size + '\n' + Object.entries(rows).sort((a, b) => b[1] - a[1]).map(([k, v]) => '  ' + v + ' ' + k).join('\n') + '\n');
  }
  const R = W.FLYDIY_RENDERER, progs = new Set(), names = {};
  for (const mt of r.mats) { const pr = R.properties.get(mt), cp = pr && pr.currentProgram; if (cp) progs.add(cp.id);
    const k = mt.name || mt.type; names[k] = (names[k] || 0) + 1; }
  return { meshes: set.size, draws: { main: r.main, shadow: r.shadow, other: r.other }, skinnedDraws: r.skinned, materials: r.mats.size, programs: progs.size,
           byMaterial: Object.entries(names).sort((a, b) => b[1] - a[1]).slice(0, 40) };
}
function wrapWorld(w, C) {
  if (!w || w.__fc) return; w.__fc = true;
  if (typeof w.terrainH === 'function') { const f = w.terrainH; w.terrainH = function (x, z) { C.terrainH++; if (C.who && C.terrainH % 97 === 0) who(C, 'terrainH'); return f.call(this, x, z); }; }
  // the premises' overlay (the raster behind terrainH) is recomposed through world.premises.set: wrapped as it is made
  wrapPremises(w, C);
  if (w.premises && typeof w.premises.set === 'function') { const set = w.premises.set; w.premises.set = function () { const r = set.apply(this, arguments); wrapPremises(w, C); return r; }; }
}
// FRAMECOST_RASTER_TRACE=<file>: every read of the premises raster (x, z, h: Float64 triples, in the page's order) written
// to <file> at the end of the census - the page's own reads, for tools/_rastercache_bench.js --trace (G735)
const RTRACE = process.env.FRAMECOST_RASTER_TRACE || null;
let rtBuf = RTRACE ? new Float64Array(3 << 20) : null, rtN = 0;
function rtrace(x, z, h) {
  if (rtN + 3 > rtBuf.length) { const b = new Float64Array(rtBuf.length * 2); b.set(rtBuf); rtBuf = b; }
  rtBuf[rtN++] = x; rtBuf[rtN++] = z; rtBuf[rtN++] = h;
}
function rtraceWrite() { if (RTRACE) fs.writeFileSync(RTRACE, Buffer.from(rtBuf.buffer, 0, rtN * 8)); }
// FRAMECOST_WHO=1: the callers of a counter, sampled (a debugging aid, never in the verdict)
function who(C, k) { const st = (new Error().stack || '').split('\n').slice(3, 6).map(l => l.trim().replace(/^at /, '').replace(/\(.*[\/\\]/, '(')).join(' < '); const m = C.who[k] || (C.who[k] = {}); m[st] = (m[st] || 0) + 1; }
// the raster's reads (G614): every world terrainH that misses its cache reaches PM.terrainFast -> grHeight
function wrapPremises(w, C) {
  const PM = w && w.premises && w.premises.overlay;
  if (!PM || PM.__fc) return; PM.__fc = true;
  if (typeof PM.terrainFast === 'function') { const f = PM.terrainFast; PM.terrainFast = function (x, z, h) { C.grHeight++; if (RTRACE) rtrace(x, z, h); return f.call(this, x, z, h); }; }
}
function wrapRenderer(R, P, C, cam) {
  R.__fc = true;
  const rr = R.render;
  R.render = function (scene, camera) {
    C.renders++;
    const prev = P.rec.phase;
    if (prev !== 'shadow') { const W = P.win, main = (W.WORLD && scene === W.WORLD.scene) || (W.FLIGHT_PROBE && W.FLIGHT_PROBE.hangarScene && scene === W.FLIGHT_PROBE.hangarScene());
      P.rec.phase = main && camera === cam() ? 'main' : 'other'; }
    try { return rr.apply(this, arguments); } finally { P.rec.phase = prev; }
  };
  for (const k of ['readRenderTargetPixels', 'readRenderTargetPixelsAsync']) { const f = R[k]; if (typeof f !== 'function') continue;
    R[k] = function (rt, x, y, w, h, buf) { const r = f.apply(this, arguments); const fill = () => { if (C.fbFill && buf && buf.fill) buf.fill(128); return buf; };
      return r && typeof r.then === 'function' ? r.then(v => { fill(); return v; }) : (fill(), r); }; }
  const SM = R.shadowMap, sr = SM.render;
  SM.render = function () { const prev = P.rec.phase; P.rec.phase = 'shadow'; try { return sr.apply(this, arguments); } finally { P.rec.phase = prev; } };
}
// ---- the boot's steps: BOOT.run's list, each step from its start to the next one's --------------------------
const bootMark = {
  rows: {}, cur: null, at: null, snap: null, C: null,
  open(label) { this.close(); this.cur = label; this.at = this.snap(); this.io0 = this.io ? this.io() : null; this.w0 = Date.now(); },
  close() { if (!this.cur) return; const d = diff(this.at, this.snap()); d.wallMs = Date.now() - this.w0;
    if (this.io0) { const b = this.io(); for (const k of Object.keys(IO_NAMES)) { const v = (b[k] || 0) - (this.io0[k] || 0); if (v) d[IO_NAMES[k]] = v; } }   // G912: reported, never ratcheted (not in BOOT_KEYS)
    const k = this.cur; this.rows[k] = this.rows[k] ? add(this.rows[k], d) : d; this.cur = null; },
};
function wrapBoot(W, P) {
  const mark = (steps, set) => { for (const s of steps || []) { if (s.__fc) continue; const fn = s.fn; s.__fc = true;
    s.fn = function () { bootMark.open(set + ':' + s.id); return typeof fn === 'function' ? fn.apply(this, arguments) : undefined; }; } };
  // run() takes the garage boot's list; show() (the roll-out screen, the way back, a settings screen) calls the inner run
  const run = W.BOOT.run, show = W.BOOT.show;
  W.BOOT.run = function (steps, o) { mark(steps, (o && o.set) || 'boot'); return run.apply(this, arguments); };
  if (typeof show === 'function') W.BOOT.show = function (set, o) { if (o && o.steps) mark(o.steps, o.set || set); return show.apply(this, arguments); };
  // the scripts' own evaluation (the world made inside app.js's, the core, the editor) is the boot's first row
  bootMark.snap = () => ({ rec: P.rec.snapshot(), c: Object.assign({}, bootMark.C, { pick: null, drawn: null, lastDrawn: null }) });
  bootMark.io = () => Object.assign({}, P.io || {});   // G912: the page's reads, for the boot rows only
  bootMark.open('garage:scripts');
}
// ---- one row of counts: a snapshot's difference ----------------------------------------------------------------
const GL_SKIP = new Set(['getParameter', 'getExtension', 'getSupportedExtensions', 'getShaderPrecisionFormat', 'getContextAttributes', 'getError', 'isContextLost', 'getProgramParameter', 'getShaderParameter', 'getUniformLocation', 'getAttribLocation', 'getActiveUniform', 'getActiveAttrib', 'getProgramInfoLog', 'getShaderInfoLog', 'getShaderSource', 'checkFramebufferStatus', 'getUniformBlockIndex']);
function diff(a, b) {
  const r = {};
  const d = (k, x, y) => { const v = (y || 0) - (x || 0); if (v) r[k] = v; };
  let gl = 0;
  for (const k of Object.keys(b.rec.calls)) { const v = b.rec.calls[k] - (a.rec.calls[k] || 0); if (!v) continue; if (!GL_SKIP.has(k)) gl += v;
    if (/^uniform/.test(k) || /^(bufferData|bufferSubData|bindTexture|useProgram|bindFramebuffer|bindVertexArray|bindBuffer|texImage2D|texSubImage2D|texImage3D|texSubImage3D|compressedTexImage2D|compressedTexSubImage2D|compressedTexImage3D|compressedTexSubImage3D|texStorage2D|texStorage3D|generateMipmap|readPixels|drawBuffers|blitFramebuffer|invalidateFramebuffer|renderbufferStorageMultisample)$/.test(k)) r['gl.' + k] = v; }
  r['gl.calls'] = gl;
  let ub = 0; for (const k of Object.keys(b.rec.bytes)) { const v = b.rec.bytes[k] - (a.rec.bytes[k] || 0); if (!v) continue; if (/^uniform/.test(k)) ub += v; else r['bytes.' + k] = v; }
  if (ub) r['bytes.uniforms'] = ub;
  let draws = 0; for (const k of Object.keys(b.rec.draws)) { const v = b.rec.draws[k] - (a.rec.draws[k] || 0); if (v) { r['draws.' + k] = v; draws += v; } }
  r['draws.total'] = draws;
  // G800: the triangles handed to the GPU, by pass (the house LOD's measure; a count, not a cost)
  if (b.rec.tris) for (const k of Object.keys(b.rec.tris)) { const v = b.rec.tris[k] - ((a.rec.tris || {})[k] || 0); if (v) r['tris.' + k] = v; }
  d('links', a.rec.links, b.rec.links);
  // the house builds' own wall time (ms, this machine; reported beside wallMs, never ratcheted)
  for (const l of [0, 1]) { const v = (b.c['hms' + l] || 0) - (a.c['hms' + l] || 0); if (v > 0.05) r['house.ms' + l] = Math.round(v); }
  for (const k of ['umw', 'um', 'obr', 'oar', 'obs', 'mobr', 'frustum', 'terrainH', 'grHeight', 'renders', 'hb0', 'hb1', 'ht0', 'ht1']) d(NAMES[k], a.c[k], b.c[k]);
  return r;
}
const IO_NAMES = { fetches: 'io.fetches', fetchBytes: 'io.fetchBytes', imgLoads: 'io.imgLoads', imgBytes: 'io.imgBytes', c2dDraw: 'io.c2d.drawImage', c2dRead: 'io.c2d.getImageData', c2dReadBytes: 'io.c2d.readBytes', c2dPut: 'io.c2d.putImageData',
  workerMsgs: 'io.worker.messages' };   // AS3 (G918): the transcoder workers' messages (the only worker the node page runs)
const NAMES = { umw: 'three.updateMatrixWorld', um: 'three.updateMatrix', obr: 'cb.onBeforeRender', oar: 'cb.onAfterRender', obs: 'cb.onShadow', mobr: 'cb.material.onBeforeRender', frustum: 'three.frustumTests', terrainH: 'world.terrainH', grHeight: 'world.grHeight', renders: 'three.renders',
  hb0: 'house.build0', hb1: 'house.build1', ht0: 'house.tris0', ht1: 'house.tris1' };
const add = (a, b) => { const r = Object.assign({}, a); for (const k of Object.keys(b)) if (typeof b[k] === 'number') r[k] = (r[k] || 0) + b[k]; return r; };
// the MEDIAN of the frames, counter by counter: a frame's burst (a chunk the streamer finishes, a probe re-shot) is not
// the frame; a period-2 alternation (a cascade every other frame) reads as its midpoint
function median(rows) {
  const keys = new Set(); for (const row of rows) for (const k of Object.keys(row)) if (typeof row[k] === 'number') keys.add(k);
  const r = {};
  for (const k of keys) { const a = rows.map(x => x[k] || 0).sort((p, q) => p - q), n = a.length; const m = n % 2 ? a[n >> 1] : (a[n / 2 - 1] + a[n / 2]) / 2; if (m) r[k] = Math.round(m * 10) / 10; }
  return r;
}
function mean(rows) {
  const r = {}, n = rows.length || 1;
  for (const row of rows) for (const k of Object.keys(row)) if (typeof row[k] === 'number') r[k] = (r[k] || 0) + row[k];
  for (const k of Object.keys(r)) r[k] = Math.round(r[k] / n * 10) / 10;
  return r;
}
// ---- the taxi pose: half-way along the pilot's own route out of the stand ------------------------------------
const TAXI_PIN = { x: 263.5, z: 727.6, hdg: 0.716 };   // Jolene, HOME: stand -> hold, s = 475 of 951 m (G1010)
// the aeroplane put on a pose the way the game's skip-to-line-up does (app.js placeLinedUp: a fresh reset, the one
// transform, the wheels seated on the ground they meet), with the older primitives where placeAtLineup is absent
function placeAt(W, FP, pose) {
  const sim = FP.sim(), ap = FP.ap(), def = FP.def(), world = FP.world();
  const from = ap && ap.route && ap.route.from;
  sim.reset(0); if (typeof sim.stance === 'function') sim.stance();
  if (typeof W.placeAtLineup === 'function') return W.placeAtLineup(sim, from, pose, world, def.refs);
  W.placeAtAerodrome(sim, { hdg: pose.hdg, spawn: [pose.x, pose.z], elev: (from && from.elev) || 0 });
  if (typeof W.seatOnGround === 'function') W.seatOnGround(sim, (x, z) => world.terrainH(x, z), def.refs);
}
function taxiPose(W, FP) {
  const ap = FP.ap(), sim = FP.sim();
  if (!ap || typeof ap.lineupPose !== 'function' || !ap.route) return null;
  let path = null; const pp = W.patternPath;
  if (typeof pp === 'function') W.patternPath = function () { const r = pp.apply(this, arguments); path = r; return r; };
  let hold = null; try { hold = ap.lineupPose(); } finally { if (typeof pp === 'function') W.patternPath = pp; }
  const cg = sim.cgPos();
  if (process.env.FRAMECOST_WHO) process.stderr.write('TAXI cg ' + cg.map(v => v.toFixed(1)) + ' hold ' + JSON.stringify(hold) + ' path ' + (path ? path.pts.length + ' ' + JSON.stringify(path.pts[0]) + ' .. ' + JSON.stringify(path.pts[path.pts.length - 1]) + ' ids ' + path.ids : 'none') + '\n');
  if (path && path.pts && path.pts.length > 1) {
    const pts = path.pts; let L = 0; const acc = [0];
    for (let i = 1; i < pts.length; i++) { L += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z); acc.push(L); }
    const half = L / 2; let i = 1; while (i < pts.length - 1 && acc[i] < half) i++;
    const a = pts[i - 1], b = pts[i], f = (half - acc[i - 1]) / Math.max(1e-6, acc[i] - acc[i - 1]);
    return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, hdg: Math.atan2(b.z - a.z, b.x - a.x), how: 'route' };
  }
  if (hold) return { x: (cg[0] + hold.x) / 2, z: (cg[2] + hold.z) / 2, hdg: Math.atan2(hold.z - cg[2], hold.x - cg[0]), how: 'midway' };
  return null;
}
// the village view's pose (FRAMECOST_VILLAGE): the placement of a repeated dressing key (props.js PROP_INST_REPEAT's
// list) with the most such placements within 120 m, the aeroplane 25 m south of it facing north across them
const VILLAGE_KEYS = /^prop:(drum_steel|barrel_plastic|crate_wood_[abc]|tyre|work_trestle|handtruck|box_cardboard|compressor|jerrycan|jerrycan_green|oil_tin|bottle_propane|bottle_lpg|bin_metal|bin_metal_rust|stepladder|stove_barrel|pallets_stack|pallets_three|pallet_one|cinder_pallet|cement_bags|bags_stack|bags_lean|bags_flat|bags_stand|bag_compost|planter|stool_wood|stool_wood2|stool_fold|chair_wood|chair_plastic|table_wood|picnic_table|person_[a-z]+)$/;
function villagePose(W) {
  const pts = [], v = new W.THREE.Vector3();
  W.WORLD.scene.traverse(o => { if (VILLAGE_KEYS.test(o.name || '')) { o.updateWorldMatrix(true, false); v.setFromMatrixPosition(o.matrixWorld); pts.push([Math.round(v.x * 10) / 10, Math.round(v.z * 10) / 10]); } });
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let best = null;
  for (const p of pts) { let n = 0; for (const q of pts) if (Math.hypot(q[0] - p[0], q[1] - p[1]) < 120) n++; if (!best || n > best.n) best = { x: p[0], z: p[1] + 25, hdg: -Math.PI / 2, n }; }
  return best;
}
function metPose(W, FP) {
  const R = W.WORLD && W.WORLD.premises; if (!R || !R.plots || !W.PREMISES_GEN) return null;
  const F = W.PREMISES_GEN.frameOf(R.record, FP.world()), pts = [];
  for (const p of R.plots()) if (/^mk_/.test(String(p.zone)) && p.poly && p.poly.length) { let x = 0, z = 0; for (const q of p.poly) { x += q[0]; z += q[1]; } pts.push(F.toWorld(x / p.poly.length, z / p.poly.length)); }
  if (!pts.length) return null;
  const med = k => { const a = pts.map(p => p[k]).sort((x, y) => x - y); return a[a.length >> 1]; };
  const mx = med(0), mz = med(1);
  let best = pts[0]; for (const p of pts) if (Math.hypot(p[0] - mx, p[1] - mz) < Math.hypot(best[0] - mx, best[1] - mz)) best = p;
  return { x: Math.round(best[0] * 10) / 10, z: Math.round(best[1] * 10) / 10 + 25, hdg: -Math.PI / 2, n: pts.length };
}
// ---- the proof: three regressions, each must be red against the view it was injected into ---------------------
async function injections(W, FP, C, base, measure) {
  const scene = W.WORLD.scene, out = {};
  // each injection: its window (2 + 4 frames), then the same window with it removed (the CONTROL: the world streams
  // on between windows, so the injected counter must rise against the control as well as against the view)
  const probe = async (name, target, on, off) => {
    const n = on();
    const inj = await measure(2, 4);
    off();
    const ctl = await measure(2, 4);
    const red = compare(base, inj, '', '*', true).filter(x => x.state === 'RED');
    const vsCtl = compare(ctl, inj, '', '*', true).filter(x => x.state === 'RED' && target.test(x.key));
    out[name + '_x' + n] = { red: red.filter(x => target.test(x.key)).length && vsCtl.length ? red.length : 0,
      rows: red.filter(x => target.test(x.key)).slice(0, 3).map(x => x.key + ' ' + x.base + ' -> ' + x.now) };
  };
  // (a) an onBeforeRender on 100 of the meshes the main pass drew
  let drawn = [];
  const noop = function () {};
  await probe('a_onBeforeRender', /^cb\.onBeforeRender$/,
    () => { drawn = [...new Set(C.lastDrawn || [])].filter(o => !o.__fc_onBeforeRender).slice(0, 100); for (const o of drawn) o.onBeforeRender = noop; return drawn.length; },
    () => { for (const o of drawn) o.onBeforeRender = undefined; });
  // (b) a uniform set on every material, every frame: its colour nudged (a uniform3f per draw), or its first number uniform
  let list = [];
  await probe('b_uniformPerFrame', /^(gl\.uniform|bytes\.uniforms)/,
    () => { const mats = new Set(); scene.traverse(o => { if (o.material) for (const m of [].concat(o.material)) if (m) mats.add(m); }); list = [...mats];
      C.injectFrame = n => { const v = (n % 2) ? 1e-4 : -1e-4;
        for (const m of list) { if (m.color && m.color.isColor) m.color.r += v; if (m.emissive && m.emissive.isColor) m.emissive.r += v;
          if (m.uniforms) for (const k in m.uniforms) { const u = m.uniforms[k]; if (u && typeof u.value === 'number') u.value += v; } } };
      return list.length; },
    () => { C.injectFrame = null; });
  // (c) matrixAutoUpdate forced on the static props (everything the world set static)
  let stat = [];
  await probe('c_matrixAutoUpdate', /^three\.updateMatrix$/,
    () => { stat = []; scene.traverse(o => { if (o.matrixAutoUpdate === false) stat.push(o); }); for (const o of stat) o.matrixAutoUpdate = true; return stat.length; },
    () => { for (const o of stat) o.matrixAutoUpdate = false; });
  return out;
}
// ---- the comparison: baseline vs now, with the tolerance and the ALLOW list ---------------------------------------
// counters a baseline older than them does not carry (G800: the triangles by pass, the house builds by lod): 'new' until
// the next --update takes them in, never RED for being absent from it
const NEW_KEYS = /(^|\/)(tris\.[a-z]+|house\.(build|tris)[01])$/;
function allowed(key, build, now, base) {
  return ALLOW.find(a => (a.key === key || (a.key.endsWith('/') && key.startsWith(a.key))) && (a.build === '*' || a.build === build) &&
    now <= (a.upTo !== undefined ? a.upTo : a.rise !== undefined ? (+base || 0) + a.rise : Infinity));
}
function compare(base, now, prefix, build, noAllow) {
  const out = [];
  const keys = new Set(Object.keys(base || {}).concat(Object.keys(now || {})));
  for (const k of [...keys].sort()) {
    const b = base && typeof base[k] === 'number' ? base[k] : 0, n = now && typeof now[k] === 'number' ? now[k] : 0;
    if (!(base && k in base) && !(now && k in now)) continue;
    if (typeof (base || {})[k] === 'object' || typeof (now || {})[k] === 'object') continue;
    const slack = Math.max(TOL.abs, Math.abs(b) * TOL.rel);
    let state = 'ok';
    if (!(base && k in base) && NEW_KEYS.test(k)) state = 'new';
    // (a NAMED RED - the baseline's namedRed, PERF-LEAD 2 Dec - is not admitted by an older ALLOW: its open rise stays red)
    else if (n > b + slack) { const a = !noAllow && !namedRed(build, prefix + k) && allowed(prefix + k, build, n, b); state = a ? 'ALLOW' : 'RED'; }
    else if (n < b - slack) state = 'down';
    out.push({ key: prefix + k, base: b, now: n, state });
  }
  return out;
}

// ---- the table ---------------------------------------------------------------------------------------------------
const VIEW_ROWS = ['draws.main', 'draws.shadow', 'draws.other', 'draws.total', 'tris.main', 'tris.shadow', 'gl.calls', 'programs', 'gl.useProgram', 'gl.bindTexture', 'gl.bindVertexArray',
  'gl.uniformMatrix4fv', 'gl.uniformMatrix3fv', 'gl.uniform4fv', 'gl.uniform3fv', 'gl.uniform2fv', 'gl.uniform1f', 'gl.uniform1fv', 'gl.uniform1i', 'bytes.uniforms',
  'gl.bufferData', 'gl.bufferSubData', 'bytes.bufferData', 'bytes.bufferSubData', 'gl.texImage2D', 'gl.texSubImage2D', 'three.renders', 'three.updateMatrixWorld', 'three.updateMatrix',
  'cb.onBeforeRender', 'cb.onAfterRender', 'cb.onShadow', 'cb.material.onBeforeRender', 'three.frustumTests', 'world.terrainH', 'world.grHeight'];
function printTable(rows, title) {
  console.log('  ' + title);
  const lab = x => x.state === 'ok' ? '' : UPDATE && x.state === 'RED' ? 'up (taken)' : UPDATE && x.state === 'down' ? 'down (taken)' : x.state;
  for (const r of rows) console.log('    ' + r.key.padEnd(44) + String(r.base).padStart(11) + String(r.now).padStart(11) + '  ' + lab(r));
}

// ---- the parent: two children, the ratchet ----------------------------------------------------------------------
function child(build) {
  return new Promise((res) => {
    const args = [__filename, '--census', build, '--frames', String(FRAMES), '--warm', String(WARM)];
    const p = spawn(process.execPath, ['--max-old-space-size=6144', '--expose-gc'].concat(args), { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '', err = '';
    p.stdout.on('data', d => out += d); p.stderr.on('data', d => err += d);
    p.on('close', code => { const line = out.trim().split('\n').pop(); try { res(JSON.parse(line)); } catch (e) { res({ build, failed: 'exit ' + code + ': ' + (err || out).slice(-800) }); } });
  });
}
// G912: the boot's reads by set of steps (garage:*, rollout:*): fetches + bytes, Images + bytes, 2D-canvas draws / reads
function ioSum(boot) {
  const o = {};
  for (const [step, row] of Object.entries(boot || {})) { const set = step.split(':')[0]; const t = o[set] || (o[set] = {});
    for (const k of Object.keys(row)) if (k.startsWith('io.')) t[k] = (t[k] || 0) + row[k]; }
  return o;
}
const ioLine = t => { t = t || {}; const M = b => ((b || 0) / 1048576).toFixed(1) + ' MiB';
  return (t['io.fetches'] || 0) + ' fetches ' + M(t['io.fetchBytes']) + ', ' + (t['io.imgLoads'] || 0) + ' images ' + M(t['io.imgBytes']) + ', canvas drawImage ' + (t['io.c2d.drawImage'] || 0) + ' / getImageData ' + (t['io.c2d.getImageData'] || 0) + ' (' + M(t['io.c2d.readBytes']) + ')'; };
// AS6 (G937): the crew's textures at the stand, one line (the census's `crew`)
const crewLine = c => !c ? 'not measured' : c.people.length + ' character(s) (' + c.people.join(', ') + '), ' + c.materials + ' materials (' + c.budget + ' on the budget set), ' + c.textures + ' textures (' + c.ktx2 + ' KTX2, ' + c.images + ' images, ' + c.pending + ' pending): '
  + (c.gpuBytes / 1048576).toFixed(1) + ' MiB on the GPU (' + Object.entries(c.byChar).map(([k, b]) => k + ' ' + (b / 1048576).toFixed(1)).join(', ') + ')';
function flatBoot(boot) { const r = {}; for (const [step, row] of Object.entries(boot || {})) for (const [k, v] of Object.entries(row)) r[step + '/' + k] = v; return r; }
const BOOT_KEYS = /\/(gl\.calls|draws\.total|links|bytes\.bufferData|bytes\.texImage2D|bytes\.uniforms|three\.updateMatrixWorld|three\.frustumTests|world\.terrainH|world\.grHeight|house\.build[01]|house\.tris[01])$/;

async function main() {
  if (flag('census')) { const r = await census(opt('census', 'cub')); process.stdout.write('\n' + JSON.stringify(r) + '\n'); process.exit(0); }
  if (flag('compare')) {
    // a whole census (--json) or one build's (--census's stdout: its last line)
    const load = f => { const t = fs.readFileSync(f, 'utf8').trim(), j = JSON.parse(t.startsWith('{') && !t.includes('\n{') ? t : t.split('\n').pop()); return j.builds ? j : { builds: { [j.build]: j } }; };
    const [a, b] = argv.slice(argv.indexOf('--compare') + 1, argv.indexOf('--compare') + 3).map(load);
    for (const build of Object.keys(b.builds || {})) {
      const A = a.builds[build], B = b.builds[build]; if (!A) continue;
      for (const v of Object.keys(B.views)) printTable(compare(A.views[v], B.views[v], v + '/', build, true).filter(r => r.state !== 'ok'), build + ' ' + v + ' (a -> b, what moved)');
      // (G3015) the eyes, eye by eye and view by view, with the premises' own counts (a -> b)
      for (const [name, eb] of Object.entries(B.eyes || {})) { const ea = (A.eyes || {})[name]; if (!ea) continue;
        for (const k of ['chase', 'air']) if (ea[k] && eb[k]) printTable(compare(ea[k], eb[k], 'eye:' + name + '/' + k + '/', build, true).filter(r => r.state !== 'ok'), build + ' eye ' + name + ' ' + k + ' (a -> b)');
        for (const k of ['chasePrem', 'airPrem']) { const pa = ea[k] || {}, pb = eb[k] || {}, mv = [...new Set([...Object.keys(pa), ...Object.keys(pb)])].filter(q => pa[q] !== pb[q]).map(q => q + ' ' + pa[q] + ' -> ' + pb[q]);
          console.log('  ' + build + ' eye ' + name + ' ' + k.replace('Prem', '') + ' premises: ' + (mv.length ? mv.join(', ') : 'no count moved')); }
        if (ea.failed || eb.failed) console.log('  ' + build + ' eye ' + name + ' FAILED: a ' + (ea.failed || 'ok') + ' / b ' + (eb.failed || 'ok')); }
      printTable(compare(flatBoot(A.boot), flatBoot(B.boot), 'boot/', build, true).filter(r => r.state !== 'ok' && (BOOT_KEYS.test(r.key) || /\/io\./.test(r.key) || /\/bytes\.(compressedT|t)exSubImage3D$|\/gl\.(compressedT|t)exSubImage3D$|\/gl\.texImage2D$|\/gl\.texStorage3D$/.test(r.key))), build + ' boot (a -> b, what moved)');
      if (A.ktx2 || B.ktx2) console.log('  ' + build + ' KTX2 (a -> b): ' + JSON.stringify(A.ktx2 && A.ktx2.ground) + ' -> ' + JSON.stringify(B.ktx2 && B.ktx2.ground) + '; loader ' + JSON.stringify(B.ktx2 && B.ktx2.loader) + '; worker messages ' + (B.ktx2 && B.ktx2.workerMsgs));
      // the texture upload bytes by boot step (reported: the ratchet's boot keys carry no texture bytes)
      // (AS3: the compressed uploads too - compressedTex(Sub)Image2D/3D, a KTX2 texture's blocks)
      const TEXK = ['texImage2D', 'texSubImage2D', 'texImage3D', 'texSubImage3D', 'compressedTexImage2D', 'compressedTexSubImage2D', 'compressedTexImage3D', 'compressedTexSubImage3D'];
      const texB = boot => { const o = {}; let t = 0; for (const [k, r] of Object.entries(boot || {})) { const v = TEXK.reduce((a, n) => a + (r['bytes.' + n] || 0), 0); if (v) { o[k] = v; t += v; } } o.total = t; return o; };
      { const ta = texB(A.boot), tb = texB(B.boot), M = x => ((x || 0) / 1048576).toFixed(1);
        console.log('  ' + build + ' texture upload MiB by step (a -> b): ' + Object.keys(Object.assign({}, ta, tb)).filter(k => ta[k] !== tb[k] || k === 'total').map(k => k + ' ' + M(ta[k]) + ' -> ' + M(tb[k])).join(', ')); }
      if (A.crew || B.crew) console.log('  ' + build + ' crew at the stand (a -> b): ' + crewLine(A.crew) + '  ->  ' + crewLine(B.crew));   // AS6 (G937)
      if (A.mem && B.mem) for (const at of Object.keys(B.mem)) console.log('  ' + build + ' memory after ' + at + ' (MiB, a -> b): ' + Object.keys(B.mem[at]).map(k => k + ' ' + A.mem[at][k] + ' -> ' + B.mem[at][k]).join(', '));
      for (const v of ['stand', 'taxi']) { if (!(B.craft || {})[v]) continue; const a2 = (A.craft || {})[v] || {}, b2 = B.craft[v];
        const row = k => ({ 'draws.main': k.draws && k.draws.main, 'draws.shadow': k.draws && k.draws.shadow, 'draws.other': k.draws && k.draws.other, skinnedDraws: k.skinnedDraws, materials: k.materials, programs: k.programs, meshes: k.meshes });
        printTable(compare(row(a2), row(b2), 'craft.' + v + '/', build, true), build + ' the aeroplane at ' + v + ' (a -> b)'); }
    }
    return;
  }
  console.log('GATE FRAMECOST');
  const t0 = Date.now();
  const res = await Promise.all(Object.keys(BUILDS).map(child));
  const CEN = { date: new Date().toISOString().slice(0, 10), frames: FRAMES, warm: WARM, builds: {} };
  let fails = 0;
  const ok = (c, msg, extra) => { console.log((c ? '  ok   ' : '  FAIL ') + msg + (extra !== undefined ? '  (' + extra + ')' : '')); if (!c) fails++; };
  // G2310 (PREM-S3): THE SIDE HANGARS' COST, by source (the GPU number is A0's, on the box: tools/gameprem_world_shot.js).
  // The census above boots the SANDBOX (HOME alone): no side shed is built, so these rows hold what a held one may cost.
  {
    const RWs = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'render_world.js'), 'utf8'), APs = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'app.js'), 'utf8');
    const sps = RWs.slice(RWs.indexOf('function setPlayerSheds(list)'), RWs.indexOf('playerSheds = setPlayerSheds;'));
    ok(/shedNodeAt\(/.test(sps) && /const merged = SHELL\.merge \? mergeShell\(shed\.group, SHELL\.castMin\) : null;/.test(RWs.slice(RWs.indexOf('function shedNodeAt('), RWs.indexOf('standShed(shedDims);'))),
       'S3 source: a side hangar is HOME\'s build - merged by material, its coarse rung and LOD (shedNodeAt), ~ the club shed\'s draws each');
    ok(/\.slice\(0, 2\)/.test(sps) && /q\.id !== 'HOME'/.test(sps), 'S3 source: at most two side sheds, never HOME\'s twice');
    ok(/had && had\.key === key\) continue;/.test(sps), 'S3 source: a shed is built again only when its place, dims, shell or dress change (nothing per frame)');
    ok(!/setPlayerSheds|worldSideSheds/.test(APs.slice(APs.indexOf('function frame('), APs.indexOf('function frame(') + 20000)) || APs.indexOf('function frame(') < 0, 'S3 source: nothing of it runs in the frame loop');
    ok(!/premResidentsDrawn|playerResidents/.test(sps), 'S3 source: no resident is drawn by the world\'s sheds (shut doors: premResidentsDrawn is FLEET-PROPS\' to call)');
  }
  for (const r of res) {
    ok(!r.failed, r.build + ': the page booted, rolled out and rendered its views', r.failed || ('garage ' + (r.wall.garage / 1000).toFixed(1) + ' s, roll-out ' + (r.wall.rollout / 1000).toFixed(1) + ' s, total ' + (r.wall.total / 1000).toFixed(1) + ' s wall; ' + r.programsTotal + ' programs; page errors ' + r.errorsN));
    if (!r.failed && r.mem) console.log('       memory after the roll-out (MiB, reported): ' + JSON.stringify(r.mem.rollout) + '; at the end ' + JSON.stringify(r.mem.end));
    if (!r.failed) ok(!!(r.views && r.views.craftsh && r.views.craftsh.draws), r.build + ': the aeroplane\'s shadow drawn in the craft-shadow window (G3110)', r.craft && r.craft.shadowWindow ? 'craft ' + ((r.views.craftsh || {}).draws || 0) + ' of ' + r.craft.shadowWindow.shadowAll + ' shadow draws a frame, map drawn every frame; fold ' + JSON.stringify(r.craft.shadowWindow.folds) : 'no window (no SHADOW_NEAR or no model)');
    if (!r.failed && r.boot) { const io = ioSum(r.boot);   // G912: reported, never ratcheted
      console.log('       reads (reported): garage ' + ioLine(io.garage) + '; roll-out ' + ioLine(io.rollout));
      if (r.ktx2 && r.ktx2.ground) { const g = r.ktx2.ground;   // AS3 (G918): reported
        console.log('       KTX2 (reported): ground packs ' + g.ktx2Packs + ' KTX2 (' + g.ktx2Layers + ' planes transcoded, ' + g.ktx2Lent + ' lent, ' + (g.ktx2Bytes / 1048576).toFixed(1) + ' MiB) / ' + g.packs + ' raw' + (g.ktx2Why ? ' (' + g.ktx2Why + ')' : '') + '; fallbacks ' + g.ktx2Fallbacks + '; target format ' + (r.ktx2.loader && r.ktx2.loader.target) + ', ' + r.ktx2.workerMsgs + ' worker messages'); } }
    if (!r.failed && r.crew) console.log('       crew (reported, AS6): ' + crewLine(r.crew));
    if (r.failed) continue;
    ok(!!(r.views.stand && r.views.taxi), r.build + ': both views measured (stand, taxi)', r.views.taxi ? 'taxi at ' + r.views.taxi.pose.join(' ') : 'no taxi pose');
    // THE HYBRID'S CROSSING: no link, no new buffer, no texture upload past the taxi's own frame (above, census)
    if (r.craft && r.craft.cross) { const X = r.craft.cross, T = X.taxi, all = [...X.near, ...X.band, ...X.back];
      const over = all.filter(f => f.links > T.links || f.bufferData > T.bufferData || f.texImage > T.texImage);
      console.log('  info ' + r.build + ' the hybrid warm: ' + JSON.stringify(r.craft.warm));
      ok(!over.length, r.build + ": the hybrid's crossing (near, band, back: 3 frames each) links, creates and uploads nothing past the taxi's frame",
        'per frame bufferData ' + all.map(f => f.bufferData).join('/') + ' (taxi ' + T.bufferData + '), texImage ' + all.map(f => f.texImage).join('/') + ' (taxi ' + T.texImage + '), links ' + all.map(f => f.links).join('/') + '; bufferSubData KB ' + all.map(f => Math.round(f.subBytes / 1024)).join('/'));
      for (const v of ['near', 'band']) { const k = r.craft[v]; if (k) console.log('  info ' + r.build + ' ' + v + ' (the hybrid, forced): the aeroplane draws ' + k.draws.main + ' main + ' + k.draws.shadow + ' shadow + ' + k.draws.other + ' other (' + k.skinnedDraws + ' skinned), ' + k.materials + ' materials, ' + k.programs + ' programs'); } }
    if (r.craft) for (const v of ['stand', 'taxi']) { const k = r.craft[v]; if (!k) continue; console.log('  info ' + r.build + ' ' + v + ': the aeroplane draws ' + k.draws.main + ' main + ' + k.draws.shadow + ' shadow + ' + k.draws.other + ' other (' + k.skinnedDraws + ' skinned), ' + k.materials + ' materials, ' + k.programs + ' programs, ' + k.meshes + ' meshes'); }
    const H = r.health || {};
    ok(H.world === 'jolene' && H.premises && H.townCut > 0 && H.raster, r.build + ': the scene is the page\'s - Jolene, its premises composed with Metlakatla cut, the ground raster on', 'world ' + H.world + ', premises ' + H.premises + ', ' + H.townCut + ' mk_ entries cut, raster ' + H.raster + ', depth ' + H.depth);
    ok(H.gfx && H.gfx.preset === 'gamer' && H.gfx.shadows === 'full', r.build + ': graphics gamer, shadows full', JSON.stringify(H.gfx));
    const RL = r.release;
    ok(RL && RL.n >= 4 && RL.heldAfterRollout === 0 && RL.classWeights === false && RL.rederived === RL.n && RL.heldAfterRestore === RL.n && RL.heldAfterReupload === 0,
       r.build + ': the island textures keep no CPU copy after upload, the class weights are unbuilt, a lost context re-derives every one (G906)', JSON.stringify(RL));
    { const TF = r.transFree;
      ok(TF && TF.seen >= 1 && TF.freed >= 1 && TF.px > 1 && TF.liveInFlight === false && !TF.err,
         r.build + ": the shed glass's transmission target (three's: drawing-buffer size, 4x, half float, mipmapped) is freed when the flight shows and holds no storage in flight (TRANS-FREE)", JSON.stringify(TF)); }
    ok(!(H.thrown || []).length, r.build + ': no script, timer or frame of the page threw', (H.thrown || []).join(' | ') || undefined);
    ok(H.feedbacks === 0, r.build + ': no draw samples a texture attached to the framebuffer it draws into (a feedback loop: GL_INVALID_OPERATION, nothing drawn - G1532)',
       H.feedbacks === undefined ? 'no count' : H.feedbacks + ' feedback draws, first ' + JSON.stringify(H.feedback));
    { const S = r.sheet;   // THE SHEETS (SHEET_STATS above): every read the bake's and answered but the planted; the planted EMPTY baked again once
      ok(S && S.reads >= 1 && S.planted === S.planned && S.answered === S.reads - S.planted && S.empty === S.planned && S.retried === 0 && S.reads > S.planned,
         r.build + ": the forest bake's sheet reads answer a real GPU's stats (" + SHEET_STATS.sources.join(' / ') + ' logs: cover ' + SHEET_STATS.answer.cover + ', mean ' + SHEET_STATS.answer.mean + ')' +
         (r.build === 'cub' ? '; the one planted EMPTY sheet is judged EMPTY and baked again once, GOOD on its retry' : '; none planted, none EMPTY'),
         S ? S.reads + ' reads, ' + S.answered + ' answered, ' + S.planted + ' planted (of ' + S.planned + '), ' + S.empty + ' judged EMPTY, ' + S.retried + ' bad on a retry' : 'no sheet counts (the census ran without sheetStats)'); }
    CEN.builds[r.build] = r;
  }
  const base = fs.existsSync(BASE_FILE) ? JSON.parse(fs.readFileSync(BASE_FILE, 'utf8')) : null;
  // the proof first: each injected regression is RED
  const cub = CEN.builds.cub;
  { const a = cub && cub.sheet, b = CEN.builds.cessna && CEN.builds.cessna.sheet;   // THE SHEETS: the planted sheet's retry RAN (one bake, one read more)
    if (a && b) ok(a.reads === b.reads + a.planned && b.planned === 0, "the planted EMPTY sheet was baked again: the Cub reads " + a.planned + " sheet more than the Cessna (the same forest, none planted there)",
      'cub ' + a.reads + ' reads, cessna ' + b.reads); }
  if (cub && cub.selftest) for (const [k, v] of Object.entries(cub.selftest)) ok(v.red > 0, 'SELF-TEST ' + k + ' turns the gate red', v.red + ' counters: ' + v.rows.join('; '));
  else ok(false, 'SELF-TEST: the injections ran');
  const newBase = { note: 'GATE FRAMECOST baseline (tools/_framecost_check.js): per-frame MEDIANS over ' + FRAMES + ' frames per view (after ' + WARM + ' warm-up frames), and per boot step. Rewrite with --update.', date: CEN.date, frames: FRAMES, warm: WARM, builds: {} };
  let downs = 0, reds = 0, allows = 0;
  for (const [build, r] of Object.entries(CEN.builds)) {
    const nb = newBase.builds[build] = { views: {}, boot: {} };
    for (const [v, row] of Object.entries(r.views)) { nb.views[v] = Object.assign({}, row); delete nb.views[v].pose; }
    const fb = flatBoot(r.boot); for (const k of Object.keys(fb)) if (BOOT_KEYS.test('/' + k.split('/').slice(1).join('/')) || BOOT_KEYS.test(k)) nb.boot[k] = fb[k];
    const B = base && base.builds && base.builds[build];
    for (const v of Object.keys(nb.views)) {
      const rows = compare(B && B.views[v], nb.views[v], v + '/', build);
      const shown = rows.filter(x => v === 'craftsh' || VIEW_ROWS.includes(x.key.slice(v.length + 1)) || x.state !== 'ok');   // (G3110: the aeroplane's shadow rows, every one)
      printTable(shown, build + ' · ' + v + (r.views[v].pose ? ' (' + r.views[v].pose.join(', ') + ')' : '') + ' · per frame: counter, baseline, now');
      for (const x of rows) { if (x.state === 'RED') reds++; if (x.state === 'down') downs++; if (x.state === 'ALLOW') allows++; }
      if (B && !UPDATE) for (const x of rows.filter(y => y.state === 'RED')) ok(false, namedRed(build, x.key) + build + ' ' + x.key + ' rose ' + x.base + ' -> ' + x.now + ' (tolerance ' + (TOL.rel * 100) + ' % / ' + TOL.abs + '; admit with an ALLOW entry: reason + G-number)');
    }
    const brow = compare(B && B.boot, nb.boot, 'boot/', build);
    const bshown = brow.filter(x => x.state !== 'ok' || /\/(gl\.calls|links)$/.test(x.key));
    printTable(bshown, build + ' · boot steps: counter, baseline, now');
    for (const x of brow) { if (x.state === 'RED') reds++; if (x.state === 'down') downs++; if (x.state === 'ALLOW') allows++; }
    if (B && !UPDATE) for (const x of brow.filter(y => y.state === 'RED')) ok(false, namedRed(build, x.key) + build + ' ' + x.key + ' rose ' + x.base + ' -> ' + x.now);
  }
  if (flag('json')) { fs.writeFileSync(opt('json'), JSON.stringify(CEN, null, 1)); console.log('  census -> ' + opt('json')); }
  if (flag('update') && fails) console.log('  baseline NOT rewritten: ' + fails + ' checks failed above (a census that did not run whole is no baseline)');
  else if (flag('update')) {
    // THE NAMED REDS SURVIVE AN UPDATE (PERF-LEAD 2 Dec, the re-baseline): a row held at its count before a named, open rise
    // (base.namedRed - WS-154's unfrozen statics, the rises still to tie) keeps its held value unless the new count fell
    // under it (the rise closed) - an --update never absorbs an open red
    if (base && base.namedRed && Array.isArray(base.namedRed.rows)) {
      const keep = [];
      for (const r of base.namedRed.rows) {
        const nb = newBase.builds[r.build]; if (!nb) continue;
        const boot = r.key.startsWith('boot/'), k = boot ? r.key.slice(5) : r.key.slice(r.key.indexOf('/') + 1), v = boot ? null : r.key.split('/')[0];
        const tbl = boot ? nb.boot : nb.views[v]; if (!tbl || tbl[k] == null) continue;
        if (tbl[k] > r.baseline * (1 + TOL.rel) + TOL.abs) { keep.push(Object.assign({}, r, { now: tbl[k] })); tbl[k] = r.baseline; }
      }
      if (keep.length) newBase.namedRed = Object.assign({}, base.namedRed, { rows: keep });
      console.log('  named reds held: ' + keep.length + ' of ' + base.namedRed.rows.length + ' (the rest closed)');
    }
    // (base.accepted - the rises taken in with the user's words and a date, perf-lead-29: carried, never re-written)
    if (base && Array.isArray(base.accepted)) newBase.accepted = base.accepted;
    if (base && Array.isArray(base.fixed)) newBase.fixed = base.fixed;   // (the closed named reds, by value: perf-lead-31)
    fs.mkdirSync(path.dirname(BASE_FILE), { recursive: true });
    fs.writeFileSync(BASE_FILE, JSON.stringify(newBase, null, 1) + '\n');
    console.log('  baseline rewritten -> ' + path.relative(ROOT, BASE_FILE) + (base ? ' (' + reds + ' rises, ' + downs + ' falls taken in)' : ' (the first)'));
  } else {
    ok(!!base, 'the baseline exists (tools/perf/framecost_baseline.json; --update writes it)');
    if (downs) console.log('  ratchet down: ' + downs + ' counters fell below the baseline - run `node tools/_framecost_check.js --update` to keep the gain');
    if (allows) console.log('  ALLOWED: ' + allows + ' rises admitted by the ALLOW list');
  }
  console.log('  wall ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
  // train 18 (A0): the commonest false red, seen on five branches in one night - an edit to app.js or any inlined viewer
  // script moves FLYDIY_BUILD, the parked cook goes STALE and every parked aeroplane is captured live in the node page
  if (fails) console.log('  HINT: stand/taxi draws.shadow/main, uniforms up after an app.js / viewer edit? run `node tools/parked_cook.js --check` first - a STALE cook captures the parked aeroplanes live (re-cook with parked_cook.js; the train re-cooks on its final build)');
  console.log('GATE FRAMECOST: ' + (fails ? 'FAIL (' + fails + ')' : 'PASS'));
  process.exit(fails ? 1 : 0);
}
if (require.main !== module) module.exports = { ringsIdle, settleUploads, census, compare, diff, mean, median, pageHooks, bootMark, NAMES }; else main().catch(e => { console.log('  FAIL ' + (e && e.stack || e)); console.log('GATE FRAMECOST: FAIL'); process.exit(1); });
