// GENERATED FILE - DO NOT EDIT. Built from src/core/ (MANIFEST.career) by tools/build.js (G2685 CAREER-LAZY).
// The career-only core: fetched by index.html's career loader with ?career=1 / ?map=1 / ?freight=1 or the career mode,
// run right after the page's core. tools/flight_core.js carries these modules too (the gates, the workers).
// ===========================================================================
// THE CONTRACT DATA (G2240 CONTRACT-MODEL) — the five providers, their goods,
// job tables and arcs; the fields the work runs between; the five validated
// designs the work is judged against; and every word as a TEXT KEY.
// futureDesigns/GAME-2026-10-06.md §R (G-PROV, G-COST, GQ26/GQ31), §6, §7,
// §11.2, §12.3. GATE CONTRACTS (tools/_contracts_check.js) holds it.
// ===========================================================================
// THE TEXT IS KEYS. No prose lives in a record: a record names keys
// (`title: 'ct.minedock.02.title'`), and CONTRACT_TEXT holds the plain DRAFT
// English beside each key, marked `draft: true`. The narrative pack
// (futureDesigns/game/NARRATIVE-PROMPT-PACK-2026-10-06.md, Block 5) replaces it
// later through contractImportPack (73_contracts.js), which keeps the keys.
// A `{slot}` in a text is filled at read time (contractText): {from} {to}
// {load} {at} {n}.
//
// THE PEOPLE AND ORGANISATIONS ARE FICTIONAL (GQ20, a hard constraint): the
// working names below are placeholders for the pack, and the island's real
// community is not depicted. So are the PLACES (G3240 NAMES, GAME-PLAN §13): a
// field's name and every place a text names are GAME_NAMES' (01_names.js, the one
// table). CONTRACT_FIELDS mirrors tools/fixtures/island_jolene.json through
// contractFieldsOf, whose names are fieldName's; the gate holds it to the record.
//
// Pure data: no DOM, no THREE, no storage. Read by 73_contracts.js and
// 74_career.js at call time.
// ===========================================================================

// ---- THE FIELDS (the 28 runways of Jolene; GATE CONTRACTS holds every row to the record) -------------------
//   x, z     the strip's centre (the record's `c`, metres) — distances are centre to centre
//   len      the strip's length (m); surf the vocabulary word (25_airfield.js stripSurface)
//   alti     an altiport (the record's `altiport`): sloped, high, a surface bonus
//   lit      (G2665 NIGHT-OPS) the strip carries edge lights at night: 25_airfield.js runwayLightStrips' rule - every land
//            strip is lit, a water lane is not (contractFieldsOf derives it off the record, so a new site says it too)
//   glide    the record's glideslope lights (`papi`): 'vasi' (Jolene AFB's two-bar VASI) | 'papi'; absent: none
const CONTRACT_FIELDS = {
  HOME:     { id: 'HOME',     name: GAME_NAMES.fields.HOME,            x: -301,  z: 221,    len: 2325, surf: 'concrete', lit: true, glide: 'vasi' },
  w2:       { id: 'w2', name: GAME_NAMES.fields.w2, x: 599, z: -130, len: 1758, surf: 'concrete', lit: false },
  w3:       { id: 'w3',       name: GAME_NAMES.fields.w3,              x: -811,  z: -2397,  len: 543,  surf: 'gravel', lit: true, glide: 'papi' },   // (rev 28: moved)
  SEA:      { id: 'SEA',      name: GAME_NAMES.fields.SEA,             x: 361,   z: -3661,  len: 1500, surf: 'water', lit: false },
  mk_sea:   { id: 'mk_sea',   name: GAME_NAMES.fields.mk_sea,          x: -3980, z: -9420,  len: 1500, surf: 'water', lit: false },
  mn_strip: { id: 'mn_strip', name: GAME_NAMES.fields.mn_strip,        x: 7250,  z: -15429, len: 250,  surf: 'gravel', lit: true },
  nv_strip: { id: 'nv_strip', name: GAME_NAMES.fields.nv_strip, x: 10030, z: -11660, len: 150, surf: 'grass', lit: false },
  tw_ski:   { id: 'tw_ski', name: GAME_NAMES.fields.tw_ski, x: 266, z: -7729, len: 334, surf: 'grass', alti: true, lit: true },
  // (G3014, the user 12 Oct: 'add them' - their rev 26 strips 10 and 11, contracts may land there)
  w5:       { id: 'w5',       name: GAME_NAMES.fields.w5,        x: 3055,  z: -2837,  len: 310,  surf: 'gravel', lit: true, glide: 'papi' },
  w6:       { id: 'w6',       name: GAME_NAMES.fields.w6,        x: -4180, z: -22110, len: 294,  surf: 'gravel', lit: true },   // (the user's AFB (30): gravel, 294 x 14 m)
  w7:       { id: 'w7',       name: GAME_NAMES.fields.w7,        x: -3554, z: -23721, len: 1020, surf: 'dirt', lit: true },   // (rev 27: the user's North East strip)
  // (G3020, rev 28: 'I have fixed the altiports ... I have added a few runways; they need integrating in the trunk')
  w4:       { id: 'w4',       name: GAME_NAMES.fields.w4,        x: -1404, z: -17699, len: 216,  surf: 'gravel', alti: true, lit: true, glide: 'papi' },
  w8:       { id: 'w8',       name: GAME_NAMES.fields.w8,        x: 4359,  z: -16248, len: 390,  surf: 'dirt', lit: true },   // (map rev 40, the user's AFB (41): resized)
  // (G2745, the user's save 17, 18 Oct: the Cabin Strip - the story's start, an S of gravel up a lake valley)
  w1:       { id: 'w1',       name: GAME_NAMES.fields.w1,        x: 2646,  z: -16040, len: 383,  surf: 'gravel', lit: true },   // (22 Oct, the user: no PAPI at the Cabin Strip - a bush strip, no glideslope lights)
  cb_sea:   { id: 'cb_sea',   name: GAME_NAMES.fields.cb_sea,          x: 1459,  z: -18066, len: 1384, surf: 'water', lit: false },   // (CABIN-LAKE 26 Oct: the lake below the Cabin Strip; no job flies there yet - CABIN-LAKE-JOBS; map rev 40, the user's AFB (41): the lane moved ~500 m)
  // (OBSERVATORY-SITE 13 Nov: the observatory's altiport on Mount Ardent, 210 m landed uphill to 1 039 m - in no provider's
  //  fields yet: the Game coordinator joins it to the jobs; OBSERVATORY-2 15 Nov: SNOW-MUD's powder - surf 'snow', skis)
  mt_strip: { id: 'mt_strip', name: GAME_NAMES.fields.mt_strip,      x: 9317,  z: -5962,  len: 210,  surf: 'snow', alti: true, lit: true },
  // (AFB-0220, 13 Nov: 02/20 divided - the bumpy lane east of the old concrete band; contracts may land there - STOL work)
  xw_rough: { id: 'xw_rough', name: GAME_NAMES.fields.xw_rough,  x: 634,   z: -167,   len: 1000, surf: 'gravel', lit: true },   // (WS-114, the user 29 Nov: "plain bumpy gravel" - firm mud until then)
  // (SCENERY-SHIP-23, the user's Jolene AFB (23) save, 30 Nov: the evening's six strips - fields of the island, in NO provider's
  //  `fields` yet, so no job flies there: their story is the story session's, asked later; w11 / w14 named by the user 1 Dec, SCENERY-CLEANUP)
  w9:       { id: 'w9', name: GAME_NAMES.fields.w9, x: 4044, z: -20553, len: 1566, surf: 'gravel', lit: true, glide: 'papi' },
  w10:      { id: 'w10',      name: GAME_NAMES.fields.w10,       x: 6585,  z: -18675, len: 2150, surf: 'water', lit: false },
  w11:      { id: 'w11',      name: GAME_NAMES.fields.w11,       x: 194,   z: -15935, len: 235,  surf: 'grass', alti: true, lit: true, glide: 'papi' },   // (map rev 40, the user's AFB (41): an altiport)
  w12:      { id: 'w12',      name: GAME_NAMES.fields.w12,       x: -3868, z: -15815, len: 324,  surf: 'grass', lit: true, glide: 'papi' },
  w13:      { id: 'w13',      name: GAME_NAMES.fields.w13,       x: 3276,  z: -6175,  len: 344,  surf: 'grass', lit: true },
  w14:      { id: 'w14',      name: GAME_NAMES.fields.w14,       x: -4923, z: -13413, len: 1629, surf: 'asphalt', lit: true, glide: 'papi' },
  // (the user's Jolene AFB (24) save, 30 Nov, cumulative with (23): + w15 - in no provider's fields either)
  w15:      { id: 'w15', name: GAME_NAMES.fields.w15, x: 782, z: -9000, len: 746, surf: 'grass', lit: false },
  // (the user's Jolene AFB (30) save, 1 Dec, merged on (24): + w16-w19 - in no provider's fields either)
  w16:      { id: 'w16',      name: GAME_NAMES.fields.w16,       x: -617,  z: -17238, len: 176,  surf: 'grass', alti: true, lit: true },
  w17:      { id: 'w17',      name: GAME_NAMES.fields.w17,       x: 10830, z: -5725,  len: 217,  surf: 'grass', lit: true, glide: 'papi' },
  w18:      { id: 'w18',      name: GAME_NAMES.fields.w18,       x: 8103,  z: 149,    len: 151,  surf: 'sand', lit: true },
  w19:      { id: 'w19',      name: GAME_NAMES.fields.w19,       x: 6325,  z: -6163,  len: 1036, surf: 'water', lit: false },
  w20:      { id: 'w20', name: GAME_NAMES.fields.w20, x: -8390, z: -19056, len: 1335, surf: 'asphalt', lit: true },
  w21:      { id: 'w21', name: GAME_NAMES.fields.w21, x: -8407, z: -19014, len: 1002, surf: 'sand', lit: false },
  w22:      { id: 'w22', name: GAME_NAMES.fields.w22, x: 3779, z: -7838, len: 2127, surf: 'water', lit: false },
  w23:      { id: 'w23', name: GAME_NAMES.fields.w23, x: -1602, z: -8019, len: 378, surf: 'grass', lit: false },
  // (map rev 40, the user's Jolene AFB (41) save: + w24 Deer's Bar - in no provider's fields either)
  w24:      { id: 'w24', name: GAME_NAMES.fields.w24, x: -4719, z: -15535, len: 248, surf: 'grass', lit: false },
};

// ---- THE VALIDATED DESIGNS (the user's five; HANDOVER G1985's LB.VALIDATED, _treecrash_lib's BUILDS) -------
// The certificate's numbers, as genShakedown reads the build FILE (GATE CONTRACTS re-derives every number from
// the file each run, within 3 %, so this table cannot drift from the aeroplanes):
//   gear       'wheels' | 'floats' (stripGear's words)
//   seats      the cabin's seats (genShakedown envelope.seats); one is the pilot's
//   bagKg      the baggage allowance (spec.cabin.baggage)
//   massKg     the take-off mass solo with full fuel (genShakedown mass) — the TORun's mass
//   emptyKg    nobody aboard, no fuel (genShakedown empty)
//   toM        the take-off distance at massKg (genShakedown TORun: the roll + the air segment)
//              (FLOAT-DECK 10 Nov: the two float rows re-read, 1207 -> 243 and 310 -> 53 - the rest deck was 75-80 deg
//              nose-up on floats; on water this analytic figure is optimistic, the readers' fix brings the hydro run)
//   cruiseKmh  VCruise × 3.6; rangeKm genShakedown rangeKm; spanM span; cost the ledger (genShakedown cost)
//   tankL      the vessel's litres (energyL); power the energy kind (fuel | electric)
// What a design CAN DO is judged from these alone (contractCanDo, 73_): the load against the cabin, the loaded
// take-off distance against both strips, the gear against both surfaces, the range against the leg.
// SNAPSHOTS-OF 78f57a0df9712358 (tools/snapshots.js: CONTRACT_DESIGNS, FREIGHT_CARDS and PROCURE eff measured off these build files)
const CONTRACT_DESIGNS = {
  cub:    { id: 'cub',    label: 'Cub',             build: 'builds/cub_2026-09-20_corrected.json',
            gear: 'wheels', seats: 2, bagKg: 10, massKg: 476, emptyKg: 354, toM: 157,
            cruiseKmh: 113, rangeKm: 375, spanM: 10.7, cost: 44396, tankL: 47.7, power: 'fuel' },
  jodel:  { id: 'jodel',  label: 'Jodel',           build: 'builds/jodel_2026-09-20_corrected.json',
            gear: 'wheels', seats: 2, bagKg: 10, massKg: 464, emptyKg: 341, toM: 206,
            cruiseKmh: 127, rangeKm: 424, spanM: 8.3, cost: 45895, tankL: 47.7, power: 'fuel' },
  c172:   { id: 'c172',   label: 'Cessna 172',      build: 'builds/cessna172r_2026-11-08.json',
            gear: 'wheels', seats: 4, bagKg: 40, massKg: 1006, emptyKg: 653, toM: 351,
            cruiseKmh: 195, rangeKm: 1250, spanM: 11, cost: 120195, tankL: 224.7, power: 'fuel' },
  // (WS-233, the user 7 Dec: "Yes, add it" - their own STOL Cessna, the career's short-strip Cessna; the numbers are snapshots.js')
  c172stol: { id: 'c172stol', label: 'Cessna STOL', build: 'builds/cessna_stol_2026-12-07.json',
            gear: 'wheels', seats: 4, bagKg: 40, massKg: 1132, emptyKg: 780, toM: 168,
            cruiseKmh: 172, rangeKm: 747, spanM: 11, cost: 156371, tankL: 224.7, power: 'fuel' },
  c172f:  { id: 'c172f',  label: 'Cessna floats',   build: 'bugReports/cessnaFloatsWOrks.json',
            gear: 'floats', seats: 4, bagKg: 40, massKg: 1018, emptyKg: 800, toM: 240,
            cruiseKmh: 204, rangeKm: 104, spanM: 11, cost: 202874, tankL: 26.5, power: 'fuel' },
  twinf:  { id: 'twinf',  label: 'twin floatplane', build: 'tools/fixtures/build_v7_ultralight_2026-09-05.json',
            patch: 'floats',
            gear: 'floats', seats: 1, bagKg: 0, massKg: 477, emptyKg: 383, toM: 53,
            cruiseKmh: 130, rangeKm: 111, spanM: 11.8, cost: 68961, tankL: 20.1, power: 'fuel' },
};

// ---- THE TRACKS (§11.2 as amended by §R G-PROV: the mine and the dock are ONE track, two projects) ----------
// Each track's stages in order, as text keys (the construction look and the finished look; STAGES draws them).
const CONTRACT_TRACKS = {
  field:    { max: 3, stages: ['trk.field.1', 'trk.field.2', 'trk.field.3'] },   // (HOME-DERELICT 10 Nov: the derelict's four phases, the user)
  minedock: { max: 4, stages: ['trk.minedock.1', 'trk.minedock.2', 'trk.minedock.3', 'trk.minedock.4'] },
  resort:   { max: 3, stages: ['trk.resort.1', 'trk.resort.2', 'trk.resort.3'] },
  survey:   { max: 3, stages: ['trk.survey.1', 'trk.survey.2', 'trk.survey.3'] },
  clients:  { max: 2, stages: ['trk.clients.1', 'trk.clients.2'] },
  // OBSERVATORY-SITE (13 Nov, the user: "the observatory PROJECT builds them ONE AT A TIME"): the Mount Ardent station's three
  // buildings, one per step (the tower, the drum, the hall; the pillar stands from the start) - a PROJECT's track, no provider's:
  // nothing in play advances it yet (ECON_BOOK.landmarks 'observatory' is data only); the Game coordinator wires the project
  observatory: { max: 3, stages: ['trk.observatory.1', 'trk.observatory.2', 'trk.observatory.3'] },
  // STORY-REVAMP (22 Nov, the user's backbone stories of the large missions): four PROJECT tracks, no provider's - a project's
  // steps advance them (73b careerProjectsTick). The SANDBOX stands every one at its max: the final state the user edits;
  // a story stage is that state minus what its band removes. No element of the record wears these tracks yet (the scenery
  // is owed: reports/STORY-REVAMP.md, the gaps) - until then a step counts and its reveal says so (76_ world: false).
  //   home       the player's own place (Cabin Strip w1, Cabin Lake cb_sea): 1 the strip made safe + a parking area, 2 the new
  //              cabin across the strip, 3 the road to the lake, 4 the lake dock + the ATV cabin, 5 the larger dock + the
  //              lakeside cabin, 6 the hangar enlarged
  //   community  the remote community's new strip (w7; the old one is w6): 1 200 m of mud, 2 400 m past the worst of it,
  //              3 graded (one bump level less), 4 1 km of gravel, 5 the tower, 6 the hangar, 7 the terminal
  //   heritage   the totem site (East Point, nv_strip - never lengthened): 1 room to turn round, 2 the new totem raised
  //   lumber     the camp north of Cedar Harbour (mk_sea): 1 the landing, 2 the camp, 3 the mill
  home:      { max: 6, stages: ['trk.home.1', 'trk.home.2', 'trk.home.3', 'trk.home.4', 'trk.home.5', 'trk.home.6'] },
  community: { max: 7, stages: ['trk.community.1', 'trk.community.2', 'trk.community.3', 'trk.community.4', 'trk.community.5', 'trk.community.6', 'trk.community.7'] },
  heritage:  { max: 2, stages: ['trk.heritage.1', 'trk.heritage.2'] },
  lumber:    { max: 3, stages: ['trk.lumber.1', 'trk.lumber.2', 'trk.lumber.3'] },
};

// ---- THE PROVIDERS (§R G-PROV: five) ----------------------------------------------------------------------
// id, name / desc (keys), fields (its OWN fields, its yard first), track, base (the job pay's provider base,
// credits), goods (what its jobs carry: kind kg | pax | bulk, the draw range), jobs (the job TABLE, below), arc
// (its authored contracts, in order), builds (its standalone build contracts, offered beside the arc).
//
// THE JOB TABLE (G2430 CONTRACT-ROUTES, §R.3: "most missions should involve 2 destinations, or more ... not
// everything should start from Jolene AFB"). A template names WHERE its legs may run as POOLS, never as route
// pairs, and the SHAPES it comes in (weights); the generator (73_ contractJob) draws a shape, then a route of
// that shape among the pools that ONE validated design can fly end to end, then a load per leg:
//   from / to / on   the pools of the pickup (A), the first stop (B) and the onward stop (C):
//                    'own'  the provider's `fields`        'away'  the island's job fields that are not its own
//                    'all'  the island's job fields         [ids]   a list (an overflight site may be any field)
//   back             the goods of the SECOND leg (a backhaul / an onward load; default: the same goods)
//   shapes           p2p    A -> B                          one leg
//                    back   A -> B, then goods `back` B -> A   ("maybe take that back")
//                    onward A -> B, then goods `back` B -> C   (picked up at B)
//                    milk   A -> B -> C: part of the load left at B, the rest on to C
//   survey           { from, at, to }: a survey template's pools, its shapes
//                    loop   over X from A, back to A        pair   over X and Y, back to A
//                    transit over X from A, land at B (pool `to`)
// THE ISLAND'S JOB FIELDS are every provider's `fields`, in provider order (73_ contractSites): A NEW SITE JOINS
// THE JOBS BY DATA ALONE - its row in CONTRACT_FIELDS (the island record's runway, held by GATE CONTRACTS), then
// its id in the `fields` of each provider that works there (the lake cabins: the clients' and the survey's).
// The Field Trust's second runway (w2) and East Point (no validated design lands there) are in no provider's list.
// THE NIGHT WORK (G2665 NIGHT-OPS, §R.3 "do we have some night missions? Night VFR is terrorizing"): a provider's
// `night` list holds its AUTHORED night contracts (a time-of-day window on the sim clock: after dusk, before dawn,
// arrive hh-hh), offered beside the arc once their `needs` are met, each once. The generated jobs carry night windows
// too (73_ CONTRACT_NIGHT: a share of the carry jobs, weighted toward moonlit nights). A night contract no validated
// design can fly is HELD OUT (74_ careerOfferIds), as the aerobatic box is: the stretcher case waits for a door.
const C_ = (o) => o;   // (a marker: an authored record)
const CONTRACT_PROVIDERS = {
  field: {
    id: 'field', name: 'prov.field.name', desc: 'prov.field.desc', track: 'field', base: 250,
    fields: ['HOME', 'w3', 'w5', 'w6', 'w7'],   // (+ the user's strips 10-12, SCENERY-SHIP rev27: the field club works them too)
    goods: [
      { id: 'mail',  kind: 'kg',  kg: [10, 40],  word: 'goods.mail' },
      { id: 'tools', kind: 'kg',  kg: [20, 80],  word: 'goods.tools' },
      { id: 'crew',  kind: 'pax', pax: [1, 2],   word: 'goods.crew' },
    ],
    jobs: [
      { id: 'mail',  goods: 'mail',  w: 3, title: 'job.field.mail.title',  brief: 'job.field.mail.brief',
        from: 'all', to: 'all', shapes: { p2p: 1, back: 2, milk: 2 } },
      { id: 'tools', goods: 'tools', w: 2, title: 'job.field.tools.title', brief: 'job.field.tools.brief',
        from: 'own', to: 'all', back: 'mail', shapes: { p2p: 1, back: 1, onward: 2 } },
      { id: 'crew',  goods: 'crew',  w: 2, title: 'job.field.crew.title',  brief: 'job.field.crew.brief',
        from: 'own', to: 'all', shapes: { p2p: 1, back: 2, milk: 1 } },
    ],
    arc: [
      C_({ id: 'field.01', provider: 'field', kind: 'contract', title: 'ct.field.01.title', brief: 'ct.field.01.brief',
           stages: [{ subs: [{ do: 'land', to: 'w3' }] }, { subs: [{ do: 'land', to: 'HOME' }] }],
           pay: { base: 1200 }, rep: { provider: 'field', gain: 0.5 } }),
      C_({ id: 'field.02', provider: 'field', kind: 'contract', title: 'ct.field.02.title', brief: 'ct.field.02.brief',
           stages: [{ subs: [{ do: 'carry', from: 'w3', to: 'HOME', load: { kg: 40, pax: 0 } }] }],
           pay: { base: 1800 }, rep: { provider: 'field', gain: 0.5 }, needs: { after: ['field.01'] } }),
      C_({ id: 'field.03', provider: 'field', kind: 'contract', title: 'ct.field.03.title', brief: 'ct.field.03.brief',
           stages: [{ subs: [{ do: 'carry', from: 'HOME', to: 'w3', load: { kg: 25, pax: 0 } },
                             { do: 'carry', from: 'HOME', to: 'tw_ski', load: { kg: 25, pax: 0 } }] }],
           pay: { base: 2600 }, rep: { provider: 'field', gain: 0.75 }, unlock: { stage: 'field:1' },
           needs: { after: ['field.02'] } }),
      C_({ id: 'field.04', provider: 'field', kind: 'contract', title: 'ct.field.04.title', brief: 'ct.field.04.brief',
           stages: [{ subs: [{ do: 'carry', from: 'HOME', to: 'w3', load: { kg: 0, pax: 1 } }] },
                    { subs: [{ do: 'carry', from: 'w3', to: 'HOME', load: { kg: 0, pax: 1 } }] }],
           pay: { base: 3000 }, rep: { provider: 'field', gain: 0.75 }, unlock: { stage: 'field:2' }, needs: { after: ['field.03'] } }),
      C_({ id: 'field.05', provider: 'field', kind: 'contract', title: 'ct.field.05.title', brief: 'ct.field.05.brief',
           stages: [{ subs: [{ do: 'carry', from: 'w3', to: 'HOME', load: { kg: 120, pax: 0 } }] }],
           pay: { base: 4500 }, rep: { provider: 'field', gain: 1 }, unlock: { stage: 'field:3' },
           needs: { rep: 1, after: ['field.04'] } }),
    ],
    builds: [],
    // (G2665) THE NIGHT MAIL into the lit field (its VASI): the boat's sacks from Tamgas Hill, arriving past midnight
    night: [
      C_({ id: 'field.n1', provider: 'field', kind: 'contract', title: 'ct.field.n1.title', brief: 'ct.field.n1.brief',
           stages: [{ subs: [{ do: 'carry', from: 'w3', to: 'HOME', goods: 'goods.mail', load: { kg: 30, pax: 0 }, when: { arrive: [0, 1] } }] }],
           pay: { base: 1900 }, rep: { provider: 'field', gain: 0.25 }, needs: { after: ['field.02'] } }),
    ],
  },

  minedock: {
    id: 'minedock', name: 'prov.minedock.name', desc: 'prov.minedock.desc', track: 'minedock', base: 400,
    fields: ['mn_strip', 'SEA', 'mk_sea'],
    goods: [
      { id: 'parts',   kind: 'kg',   kg: [20, 160], word: 'goods.parts' },
      { id: 'samples', kind: 'kg',   kg: [15, 60],  word: 'goods.samples' },
      { id: 'crew',    kind: 'pax',  pax: [1, 2],   word: 'goods.crew' },
      { id: 'rods',    kind: 'bulk', kg: [60, 110], word: 'goods.rods' },
      { id: 'mail',    kind: 'kg',   kg: [10, 60],  word: 'goods.mail' },
      { id: 'fish',    kind: 'none',                word: 'goods.fish' },
    ],
    jobs: [
      { id: 'parts',   goods: 'parts',   w: 3, title: 'job.minedock.parts.title',   brief: 'job.minedock.parts.brief',
        from: 'away', to: 'own', back: 'samples', shapes: { p2p: 1, back: 2 } },
      { id: 'samples', goods: 'samples', w: 2, title: 'job.minedock.samples.title', brief: 'job.minedock.samples.brief',
        from: 'own', to: 'away', back: 'parts', shapes: { p2p: 1, back: 2, onward: 1 } },
      { id: 'crew',    goods: 'crew',    w: 2, title: 'job.minedock.crew.title',    brief: 'job.minedock.crew.brief',
        from: 'own', to: 'away', shapes: { p2p: 1, back: 2, milk: 1 } },
      { id: 'rods',    goods: 'rods',    w: 1, title: 'job.minedock.rods.title',    brief: 'job.minedock.rods.brief',
        from: 'away', to: 'all', shapes: { p2p: 1 } },
      { id: 'mail',    goods: 'mail',    w: 2, title: 'job.minedock.mail.title',    brief: 'job.minedock.mail.brief',
        from: 'own', to: 'own', shapes: { p2p: 1, back: 2 } },
      { id: 'fish',    goods: 'fish',    w: 2, title: 'job.minedock.fish.title',    brief: 'job.minedock.fish.brief',
        survey: { from: 'own', at: ['SEA', 'mk_sea', 'w3'] }, shapes: { loop: 1, pair: 2 } },
    ],
    arc: [
      C_({ id: 'minedock.01', provider: 'minedock', kind: 'contract', title: 'ct.minedock.01.title', brief: 'ct.minedock.01.brief',
           stages: [{ subs: [{ do: 'survey', from: 'HOME', at: 'mn_strip' }] }, { subs: [{ do: 'land', to: 'HOME' }] }],
           pay: { base: 2200 }, rep: { provider: 'minedock', gain: 0.5 } }),
      C_({ id: 'minedock.02', provider: 'minedock', kind: 'contract', title: 'ct.minedock.02.title', brief: 'ct.minedock.02.brief',
           // (CONTRACTS-MINE, the user 6 Dec: reroute to the Cub. The real C172 needs 417 m with 40 kg aboard (contractCanDo);
           //  the mine street is 250 m, the altiport 280 m. The STOL Cessna (c172stol, WS-233, the user 7 Dec) flies them but is
           //  TECH STAGE 3, and an offer has no tech gate (a `needs: { tech }` rule is parked, after beta, the user's call) - so
           //  the legs are sized for the Cub (tech 1): one seat and 90 kg a flight, one flight a stage; the STOL Cessna does
           //  every leg too)
           stages: [{ subs: [{ do: 'carry', from: 'HOME', to: 'mn_strip', load: { kg: 0, pax: 1 } }] },
                    { subs: [{ do: 'carry', from: 'HOME', to: 'mn_strip', load: { kg: 0, pax: 1 } }] }],
           pay: { base: 3500 }, rep: { provider: 'minedock', gain: 0.75 }, unlock: { stage: 'minedock:1' },
           needs: { after: ['minedock.01'] } }),
      C_({ id: 'minedock.03', provider: 'minedock', kind: 'contract', title: 'ct.minedock.03.title', brief: 'ct.minedock.03.brief',
           // (CONTRACTS-MINE: the pump goes up in two loads of 60 kg - the Cub's; see minedock.02)
           stages: [{ subs: [{ do: 'carry', from: 'HOME', to: 'mn_strip', load: { kg: 60, pax: 0 } }] },
                    { subs: [{ do: 'carry', from: 'HOME', to: 'mn_strip', load: { kg: 60, pax: 0 } }] },
                    { subs: [{ do: 'carry', from: 'mn_strip', to: 'w3', load: { kg: 40, pax: 0 } }] }],
           pay: { base: 5200 }, rep: { provider: 'minedock', gain: 0.75 }, needs: { after: ['minedock.02'] } }),
      C_({ id: 'minedock.04', provider: 'minedock', kind: 'build', title: 'ct.minedock.04.title', brief: 'ct.minedock.04.brief',
           stages: [{ subs: [{ do: 'deliver', to: 'mn_strip', crit: [
             { k: 'seats', op: '>=', v: 4 },
             { k: 'tasKmh', op: '>=', v: 200, at: { pax: 3, kg: 0 } },
             { k: 'landAt', op: '==', v: 'mn_strip', at: { pax: 3, kg: 0 } }] }] }],
           pay: { base: 52000, bonus: [{ crit: 'tasKmh', by: 0.1, pct: 10 }] },
           rep: { provider: 'minedock', gain: 1 }, unlock: { stage: 'minedock:2' },
           needs: { rep: 1, after: ['minedock.03'] }, followUp: { prefer: ['tasKmh', 'seats'] } }),
      C_({ id: 'minedock.05', provider: 'minedock', kind: 'contract', title: 'ct.minedock.05.title', brief: 'ct.minedock.05.brief',
           stages: [{ subs: [{ do: 'carry', from: 'SEA', to: 'mk_sea', load: { kg: 30, pax: 0 } },
                             { do: 'survey', from: 'mk_sea', at: 'SEA' }] }],
           pay: { base: 4200 }, rep: { provider: 'minedock', gain: 0.75 }, unlock: { stage: 'minedock:3' },
           needs: { after: ['minedock.04'] } }),
      C_({ id: 'minedock.06', provider: 'minedock', kind: 'contract', title: 'ct.minedock.06.title', brief: 'ct.minedock.06.brief',
           stages: [{ subs: [{ do: 'carry', from: 'mk_sea', to: 'SEA', load: { kg: 60, pax: 0 } }] }],
           pay: { base: 6000 }, rep: { provider: 'minedock', gain: 1 }, unlock: { stage: 'minedock:4' },
           needs: { rep: 2, after: ['minedock.05'] } }),
    ],
    builds: [
      C_({ id: 'minedock.b1', provider: 'minedock', kind: 'build', title: 'ct.minedock.b1.title', brief: 'ct.minedock.b1.brief',
           stages: [{ subs: [{ do: 'deliver', to: 'SEA', crit: [
             { k: 'hydro', op: '==', v: true },
             { k: 'landAt', op: '==', v: 'SEA', at: { pax: 0, kg: 150 } }] }] }],
           pay: { base: 48000 }, rep: { provider: 'minedock', gain: 1 }, needs: { rep: 1 },
           followUp: { prefer: ['tankL', 'costMax'], add: [{ k: 'costMax', op: '<=', v: 157500 }] } }),
      C_({ id: 'minedock.b2', provider: 'minedock', kind: 'build', title: 'ct.minedock.b2.title', brief: 'ct.minedock.b2.brief',
           stages: [{ subs: [{ do: 'deliver', to: 'mn_strip', crit: [
             { k: 'takeoffAt', op: '==', v: 'mn_strip', at: { pax: 0, kg: 200 } },
             { k: 'landAt', op: '==', v: 'mn_strip', at: { pax: 0, kg: 200 } }] }] }],
           pay: { base: 56000 }, rep: { provider: 'minedock', gain: 1 }, needs: { rep: 2 },
           followUp: { add: [{ k: 'costMax', op: '<=', v: 171800 }, { k: 'rangeKm', op: '>=', v: 150 }] } }),
    ],
    // (G2665) A LATE RETURN from the mine: the shift's engineer down to the field after dusk
    night: [
      C_({ id: 'minedock.n1', provider: 'minedock', kind: 'contract', title: 'ct.minedock.n1.title', brief: 'ct.minedock.n1.brief',
           stages: [{ subs: [{ do: 'carry', from: 'mn_strip', to: 'HOME', load: { kg: 0, pax: 1 }, when: { after: 'dusk' } }] }],
           pay: { base: 2400 }, rep: { provider: 'minedock', gain: 0.25 }, needs: { after: ['minedock.02'] } }),
    ],
  },

  resort: {
    id: 'resort', name: 'prov.resort.name', desc: 'prov.resort.desc', track: 'resort', base: 350,
    fields: ['tw_ski'],
    goods: [
      { id: 'guests',   kind: 'pax', pax: [1, 3],  word: 'goods.guests' },
      { id: 'supplies', kind: 'kg',  kg: [20, 90], word: 'goods.supplies' },
      { id: 'sights',   kind: 'none',              word: 'goods.sights' },
    ],
    jobs: [
      { id: 'guests',   goods: 'guests',   w: 3, title: 'job.resort.guests.title',   brief: 'job.resort.guests.brief',
        from: 'own', to: 'away', shapes: { p2p: 1, back: 2, milk: 1 } },
      { id: 'supplies', goods: 'supplies', w: 2, title: 'job.resort.supplies.title', brief: 'job.resort.supplies.brief',
        from: ['HOME', 'w3'], to: 'own', back: 'guests', shapes: { p2p: 1, back: 2 } },
      { id: 'sights',   goods: 'sights',   w: 2, title: 'job.resort.sights.title',   brief: 'job.resort.sights.brief',
        survey: { from: 'own', at: ['w3', 'mk_sea', 'mn_strip', 'SEA'], to: 'away' }, shapes: { loop: 1, pair: 1, transit: 1 } },
    ],
    arc: [
      C_({ id: 'resort.01', provider: 'resort', kind: 'contract', title: 'ct.resort.01.title', brief: 'ct.resort.01.brief',
           stages: [{ subs: [{ do: 'carry', from: 'HOME', to: 'tw_ski', load: { kg: 0, pax: 1 } }] }],
           pay: { base: 1800 }, rep: { provider: 'resort', gain: 0.5 } }),
      C_({ id: 'resort.02', provider: 'resort', kind: 'contract', title: 'ct.resort.02.title', brief: 'ct.resort.02.brief',
           stages: [{ subs: [{ do: 'carry', from: 'w3', to: 'tw_ski', load: { kg: 80, pax: 0 } }] }],
           pay: { base: 2800 }, rep: { provider: 'resort', gain: 0.75 }, unlock: { stage: 'resort:1' },
           needs: { after: ['resort.01'] } }),
      C_({ id: 'resort.03', provider: 'resort', kind: 'contract', title: 'ct.resort.03.title', brief: 'ct.resort.03.brief',
           stages: [{ subs: [{ do: 'survey', from: 'tw_ski', at: 'w3' }] }, { subs: [{ do: 'land', to: 'tw_ski' }] }],
           pay: { base: 2400 }, rep: { provider: 'resort', gain: 0.5 }, needs: { after: ['resort.02'] } }),
      C_({ id: 'resort.04', provider: 'resort', kind: 'build', title: 'ct.resort.04.title', brief: 'ct.resort.04.brief',
           stages: [{ subs: [{ do: 'deliver', to: 'tw_ski', crit: [
             { k: 'powertrain', op: '==', v: 'electric' },
             { k: 'seats', op: '>=', v: 2 },
             { k: 'enduranceMin', op: '>=', v: 30, at: { pax: 1, kg: 0, reserveMin: 10 } },
             { k: 'landAt', op: '==', v: 'tw_ski', at: { pax: 1, kg: 0 } }] }] }],
           pay: { base: 46000, bonus: [{ crit: 'enduranceMin', by: 0.2, pct: 10 }] },
           rep: { provider: 'resort', gain: 1 }, unlock: { stage: 'resort:2' },
           needs: { rep: 1, after: ['resort.03'] }, followUp: { prefer: ['enduranceMin', 'seats'] } }),
      C_({ id: 'resort.05', provider: 'resort', kind: 'contract', title: 'ct.resort.05.title', brief: 'ct.resort.05.brief',
           // (CONTRACTS-MINE: one guest a flight - the Cub's; see minedock.02)
           stages: [{ subs: [{ do: 'carry', from: 'HOME', to: 'tw_ski', load: { kg: 0, pax: 1 } },
                             { do: 'carry', from: 'w3', to: 'tw_ski', load: { kg: 40, pax: 0 } }] },
                    { subs: [{ do: 'carry', from: 'HOME', to: 'tw_ski', load: { kg: 0, pax: 1 } }] }],
           pay: { base: 5800 }, rep: { provider: 'resort', gain: 1 }, unlock: { stage: 'resort:3' },
           needs: { rep: 2, after: ['resort.04'] } }),
    ],
    builds: [
      C_({ id: 'resort.b1', provider: 'resort', kind: 'build', title: 'ct.resort.b1.title', brief: 'ct.resort.b1.brief',
           stages: [{ subs: [{ do: 'deliver', to: 'tw_ski', crit: [
             { k: 'seats', op: '>=', v: 4 },
             { k: 'landAt', op: '==', v: 'tw_ski', at: { pax: 3, kg: 0 } },
             { k: 'takeoffAt', op: '==', v: 'tw_ski', at: { pax: 3, kg: 0 } }] }] }],
           pay: { base: 50000 }, rep: { provider: 'resort', gain: 1 }, needs: { rep: 1 },
           followUp: { prefer: ['seats'], add: [{ k: 'tasKmh', op: '>=', v: 180, at: { pax: 3, kg: 0 } }] } }),
      C_({ id: 'resort.b2', provider: 'resort', kind: 'build', title: 'ct.resort.b2.title', brief: 'ct.resort.b2.brief',
           stages: [{ subs: [{ do: 'deliver', to: 'tw_ski', crit: [
             { k: 'xwindKt', op: '>=', v: 15 },
             { k: 'landAt', op: '==', v: 'tw_ski', at: { pax: 1, kg: 0 } }] }] }],
           pay: { base: 38000 }, rep: { provider: 'resort', gain: 1 }, needs: { rep: 2 },
           followUp: { prefer: ['xwindKt'], add: [{ k: 'costMax', op: '<=', v: 85900 }] } }),
    ],
  },

  survey: {
    id: 'survey', name: 'prov.survey.name', desc: 'prov.survey.desc', track: 'survey', base: 300,
    fields: ['HOME', 'w3', 'mk_sea', 'SEA'],
    goods: [
      { id: 'count',   kind: 'none',             word: 'goods.count' },
      { id: 'samples', kind: 'kg',   kg: [10, 40], word: 'goods.water' },
      { id: 'gear',    kind: 'kg',   kg: [20, 70], word: 'goods.gear' },
    ],
    jobs: [
      { id: 'count',   goods: 'count',   w: 3, title: 'job.survey.count.title',   brief: 'job.survey.count.brief',
        survey: { from: 'own', at: ['nv_strip', 'mn_strip', 'mk_sea', 'tw_ski'], to: 'all' }, shapes: { loop: 1, pair: 2, transit: 1 } },
      { id: 'samples', goods: 'samples', w: 2, title: 'job.survey.samples.title', brief: 'job.survey.samples.brief',
        from: 'own', to: 'own', shapes: { p2p: 1, back: 2 } },
      { id: 'gear',    goods: 'gear',    w: 2, title: 'job.survey.gear.title',    brief: 'job.survey.gear.brief',
        from: 'own', to: 'all', back: 'samples', shapes: { p2p: 1, back: 1, milk: 1 } },
    ],
    arc: [
      C_({ id: 'survey.01', provider: 'survey', kind: 'survey', title: 'ct.survey.01.title', brief: 'ct.survey.01.brief',
           stages: [{ subs: [{ do: 'survey', from: 'HOME', at: 'nv_strip' }] }, { subs: [{ do: 'land', to: 'HOME' }] }],
           pay: { base: 2000 }, rep: { provider: 'survey', gain: 0.5 } }),
      C_({ id: 'survey.02', provider: 'survey', kind: 'contract', title: 'ct.survey.02.title', brief: 'ct.survey.02.brief',
           stages: [{ subs: [{ do: 'carry', from: 'mk_sea', to: 'SEA', load: { kg: 20, pax: 0 } }] }],
           pay: { base: 2600 }, rep: { provider: 'survey', gain: 0.5 }, needs: { after: ['survey.01'] } }),
      C_({ id: 'survey.03', provider: 'survey', kind: 'survey', title: 'ct.survey.03.title', brief: 'ct.survey.03.brief',
           stages: [{ subs: [{ do: 'survey', from: 'HOME', at: 'nv_strip' }, { do: 'survey', from: 'HOME', at: 'mn_strip' }] },
                    { subs: [{ do: 'land', to: 'HOME' }] }],
           pay: { base: 3400 }, rep: { provider: 'survey', gain: 0.75 }, unlock: { stage: 'survey:1' },
           needs: { after: ['survey.02'] } }),
      C_({ id: 'survey.04', provider: 'survey', kind: 'build', title: 'ct.survey.04.title', brief: 'ct.survey.04.brief',
           stages: [{ subs: [{ do: 'deliver', to: 'nv_strip', crit: [
             { k: 'takeoffAt', op: '==', v: 'nv_strip', at: { pax: 0, kg: 0, fuelMin: 60 } },
             { k: 'landAt', op: '==', v: 'nv_strip', at: { pax: 0, kg: 0, fuelMin: 60 } }] }] }],
           pay: { base: 44000 }, rep: { provider: 'survey', gain: 1 }, unlock: { stage: 'survey:2' },
           needs: { rep: 1, after: ['survey.03'] },
           followUp: { add: [{ k: 'seats', op: '>=', v: 2 }, { k: 'emptyKg', op: '<=', v: 380 }] } }),
      C_({ id: 'survey.05', provider: 'survey', kind: 'contract', title: 'ct.survey.05.title', brief: 'ct.survey.05.brief',
           stages: [{ subs: [{ do: 'carry', from: 'HOME', to: 'w3', load: { kg: 100, pax: 0 } }] },
                    { subs: [{ do: 'carry', from: 'w3', to: 'HOME', load: { kg: 20, pax: 0 } }] }],
           pay: { base: 4800 }, rep: { provider: 'survey', gain: 1 }, unlock: { stage: 'survey:3' },
           needs: { rep: 2, after: ['survey.04'] } }),
    ],
    builds: [],
  },

  clients: {
    id: 'clients', name: 'prov.clients.name', desc: 'prov.clients.desc', track: 'clients', base: 300,
    fields: ['HOME', 'w3', 'tw_ski', 'SEA', 'mk_sea'],
    goods: [
      { id: 'pax',   kind: 'pax', pax: [1, 3],  word: 'goods.pax' },
      { id: 'kit',   kind: 'kg',  kg: [15, 60], word: 'goods.kit' },
      { id: 'canoe', kind: 'bulk', kg: [40, 70], word: 'goods.canoe' },
    ],
    jobs: [
      { id: 'charter', goods: 'pax',   w: 3, title: 'job.clients.charter.title', brief: 'job.clients.charter.brief',
        from: 'own', to: 'all', shapes: { p2p: 1, back: 2, milk: 1, onward: 1 } },
      { id: 'kit',     goods: 'kit',   w: 2, title: 'job.clients.kit.title',     brief: 'job.clients.kit.brief',
        from: 'all', to: 'all', shapes: { p2p: 1, onward: 1, milk: 1 } },
      { id: 'canoe',   goods: 'canoe', w: 1, title: 'job.clients.canoe.title',   brief: 'job.clients.canoe.brief',
        from: 'own', to: 'all', shapes: { p2p: 1, back: 1 } },
    ],
    arc: [
      C_({ id: 'clients.01', provider: 'clients', kind: 'contract', title: 'ct.clients.01.title', brief: 'ct.clients.01.brief',
           stages: [{ subs: [{ do: 'carry', from: 'HOME', to: 'w3', load: { kg: 0, pax: 1 } }] },
                    { subs: [{ do: 'carry', from: 'w3', to: 'tw_ski', load: { kg: 0, pax: 1 } }] }],
           pay: { base: 1500 }, rep: { provider: 'clients', gain: 0.5 } }),
      C_({ id: 'clients.02', provider: 'clients', kind: 'build', title: 'ct.clients.02.title', brief: 'ct.clients.02.brief',
           stages: [{ subs: [{ do: 'deliver', to: 'HOME', crit: [
             { k: 'emptyKg', op: '<=', v: 300 },
             { k: 'spanM', op: '<=', v: 9 },
             { k: 'seats', op: '>=', v: 1 }] }] }],
           pay: { base: 30000, bonus: [{ crit: 'emptyKg', by: 0.1, pct: 10 }] },
           rep: { provider: 'clients', gain: 1 }, needs: { after: ['clients.01'] },
           followUp: { prefer: ['emptyKg', 'spanM'], add: [{ k: 'costMax', op: '<=', v: 43000 }] } }),
      C_({ id: 'clients.03', provider: 'clients', kind: 'challenge', title: 'ct.clients.03.title', brief: 'ct.clients.03.brief',
           stages: [{ subs: [{ do: 'fly', from: 'tw_ski', to: 'HOME',
                               medals: [{ medal: 'gold', le: 300 }, { medal: 'silver', le: 420 }, { medal: 'bronze', le: 540 }] }] }],
           pay: { base: 2000, bonus: [{ crit: 'medal', by: 'gold', pct: 100 }, { crit: 'medal', by: 'silver', pct: 50 }] },
           rep: { provider: 'clients', gain: 0.75 }, unlock: { stage: 'clients:1' }, needs: { after: ['clients.02'] } }),
      C_({ id: 'clients.04', provider: 'clients', kind: 'build', title: 'ct.clients.04.title', brief: 'ct.clients.04.brief',
           stages: [{ subs: [{ do: 'deliver', to: 'HOME', crit: [
             { k: 'costMax', op: '<=', v: 45800 },   // (the user, 22 Oct: "raise the clients.04 cap" - 25 000 was under every validated design; 32 000 let the stock Cub (31 203) qualify, the Jodel (34 363) not. PRICE-CAL: every costMax x1.432, the pay's scale - the Cub 44 683 qualifies, the Jodel 45 992 not)
             { k: 'xwindKt', op: '>=', v: 12 },
             { k: 'seats', op: '>=', v: 2 }] }] }],
           pay: { base: 26000 }, rep: { provider: 'clients', gain: 1 }, needs: { rep: 1, after: ['clients.03'] },
           followUp: { prefer: ['costMax', 'xwindKt'] } }),
      C_({ id: 'clients.05', provider: 'clients', kind: 'build', title: 'ct.clients.05.title', brief: 'ct.clients.05.brief',
           stages: [{ subs: [{ do: 'deliver', to: 'HOME', crit: [
             { k: 'ultimateG', op: '>=', v: 6 },
             { k: 'tasKmh', op: '>=', v: 160, at: { pax: 0, kg: 0 } }] }] }],
           pay: { base: 42000 }, rep: { provider: 'clients', gain: 1 }, unlock: { stage: 'clients:2' },
           needs: { rep: 2, after: ['clients.04'] }, followUp: { prefer: ['ultimateG', 'tasKmh'] } }),
    ],
    builds: [
      C_({ id: 'clients.b1', provider: 'clients', kind: 'build', title: 'ct.clients.b1.title', brief: 'ct.clients.b1.brief',
           stages: [{ subs: [{ do: 'deliver', to: 'HOME', crit: [
             { k: 'tankL', op: '<=', v: 20 },
             { k: 'enduranceMin', op: '>=', v: 60, at: { pax: 0, kg: 0, reserveMin: 15, tasKmh: 110 } }] }] }],
           pay: { base: 34000, bonus: [{ crit: 'enduranceMin', by: 0.15, pct: 10 }] },
           rep: { provider: 'clients', gain: 1 }, needs: { rep: 0.5 },
           followUp: { prefer: ['tankL', 'enduranceMin'], add: [{ k: 'hydro', op: '==', v: true }] } }),
    ],
    // (G2665) THE NIGHT MEDEVAC (FREIGHT §4b; the lake cabins are not built yet, so from Tamgas Hill Strip): the doctor up,
    // then the patient and the doctor down to the ambulance at Jolene AFB before dawn. The patient SITS: no validated
    // design's door takes the 2.0 m stretcher (GATE FREIGHT), so the stretcher case (n2, FREIGHT_STRETCHER's item) is
    // authored and HELD OUT until a door takes it - never a job the player cannot fly
    night: [
      C_({ id: 'clients.n1', provider: 'clients', kind: 'contract', title: 'ct.clients.n1.title', brief: 'ct.clients.n1.brief',
           stages: [{ subs: [{ do: 'carry', from: 'HOME', to: 'w3', load: { kg: 0, pax: 1 } }] },
                    { subs: [{ do: 'carry', from: 'w3', to: 'HOME', load: { kg: 0, pax: 2 }, when: { before: 'dawn' } }] }],
           pay: { base: 2800 }, rep: { provider: 'clients', gain: 0.5 }, needs: { after: ['clients.01'] } }),
      C_({ id: 'clients.n2', provider: 'clients', kind: 'contract', title: 'ct.clients.n2.title', brief: 'ct.clients.n2.brief',
           stages: [{ subs: [{ do: 'carry', from: 'w3', to: 'HOME', when: { before: 'dawn' },
                               load: { kg: 95, pax: 1, items: [{ id: 'stretcher', kind: 'stretcher', kg: 95, dims: [2.0, 0.6, 0.5] }] } }] }],
           pay: { base: 3400 }, rep: { provider: 'clients', gain: 0.5 }, needs: { after: ['clients.n1'] } }),
    ],
  },
};

// ---- THE TEXT (draft English, every key; the narrative pack replaces it, keeping the keys) ------------------
const CT_ = t => ({ t, draft: true });
const CONTRACT_TEXT = {
  // the providers (working names; GQ20: fictional)
  'prov.field.name': CT_('The Field Trust'),
  'prov.field.desc': CT_('The old Army field\'s landlord. They lease it to anyone who will bring it back to life.'),
  'prov.minedock.name': CT_(GAME_NAMES.mineCo),
  'prov.minedock.desc': CT_('One company reopening the old mine up the street strip and shipping through ' + GAME_NAMES.fields.SEA + '.'),
  'prov.resort.name': CT_('Skyline Resort'),
  'prov.resort.desc': CT_('A small lodge above the hill, with a sloped strip and guests who want to see it all.'),
  'prov.survey.name': CT_('The Survey Office'),
  'prov.survey.desc': CT_('Two desks and a lot of coast. Counts, samples, and new places to land.'),
  'prov.clients.name': CT_('Private clients & the Club'),
  'prov.clients.desc': CT_('People who want an aeroplane nobody sells, and a club that likes a challenge.'),
  // (G2320 CAREER-WIRE) the providers' short names (the MAP's tabs)
  'prov.field.short': CT_('Trust'), 'prov.minedock.short': CT_('Mine & Dock'), 'prov.resort.short': CT_('Resort'),
  'prov.survey.short': CT_('Survey'), 'prov.clients.short': CT_('Clients'),
  // the tracks' stages (what goes up; STAGES draws them)
  'trk.field.1': CT_('The old wartime hangar, made safe'),
  'trk.field.2': CT_('The old wartime hangar, under its new roof'),
  'trk.field.3': CT_('The old wartime hangar restored and the old tower lit'),
  'trk.minedock.1': CT_('The headframe\'s frame on the hill'),
  'trk.minedock.2': CT_('The headframe and the ore shed'),
  'trk.minedock.3': CT_('The pier extension, under way'),
  'trk.minedock.4': CT_('The cold store and the slipway'),
  'trk.resort.1': CT_('The lodge\'s frame'),
  'trk.resort.2': CT_('The lodge'),
  'trk.resort.3': CT_('The strip lengthened'),
  'trk.survey.1': CT_('A windsock and tie-downs at East Point'),
  'trk.survey.2': CT_('East Point becomes a station'),
  'trk.survey.3': CT_('The weather mast on ' + GAME_NAMES.hill),
  'trk.clients.1': CT_('The club house'),
  'trk.clients.2': CT_('A small museum hangar for your best design'),
  'trk.observatory.1': CT_('The observatory\'s instrument tower on ' + GAME_NAMES.mountain),
  'trk.observatory.2': CT_('The observatory\'s station'),
  'trk.observatory.3': CT_('The observatory\'s hall'),
  'trk.home.1': CT_('Your strip, smoothed and drained, with room to park'),
  'trk.home.2': CT_('The new cabin across the strip'),
  'trk.home.3': CT_('The road down to the lake'),
  'trk.home.4': CT_('The lake dock and the little cabin with the ATV garage'),
  'trk.home.5': CT_('The long dock and the lakeside cabin'),
  'trk.home.6': CT_('Your hangar, big enough for the big ones'),
  'trk.community.1': CT_('The community\'s first two hundred metres, in the mud'),
  'trk.community.2': CT_('Four hundred metres, round the worst of the mud'),
  'trk.community.3': CT_('The strip graded: one bump less'),
  'trk.community.4': CT_('A kilometre of gravel on the muskeg'),
  'trk.community.5': CT_('The community\'s little tower'),
  'trk.community.6': CT_('The community\'s hangar'),
  'trk.community.7': CT_('The community\'s terminal'),
  'trk.heritage.1': CT_('Room to turn round at the totem site'),
  'trk.heritage.2': CT_('The new totem, raised'),
  'trk.lumber.1': CT_('The lumber camp\'s landing'),
  'trk.lumber.2': CT_('The lumber camp'),
  'trk.lumber.3': CT_('The camp\'s mill'),
  // goods (the load words)
  'goods.mail': CT_('mail'), 'goods.tools': CT_('tools'), 'goods.crew': CT_('crew'),
  'goods.parts': CT_('parts'), 'goods.samples': CT_('ore samples'), 'goods.rods': CT_('drill rods'),
  'goods.fish': CT_('fish spotting'), 'goods.guests': CT_('guests'), 'goods.supplies': CT_('supplies'),
  'goods.sights': CT_('sightseeing'), 'goods.count': CT_('a wildlife count'), 'goods.water': CT_('water samples'),
  'goods.gear': CT_('survey gear'), 'goods.pax': CT_('passengers'), 'goods.kit': CT_('a client\'s kit'),
  'goods.canoe': CT_('a canoe'),
  // the load as a line ({n}: a number)
  'load.kg': CT_('{n} kg of {what}'), 'load.pax1': CT_('1 passenger'), 'load.pax': CT_('{n} passengers'),
  'load.bulk': CT_('{what} ({n} kg, the cabin cleared)'), 'load.none': CT_('{what}'),
  // the job table (templates; {from} {to} {load} {at})
  'job.field.mail.title': CT_('Mail to {to}'), 'job.field.mail.brief': CT_('{load}, {from} to {to}.{then}'),
  'job.field.tools.title': CT_('Tools for {to}'), 'job.field.tools.brief': CT_('The Trust needs {load} at {to}, from {from}.{then}'),
  'job.field.crew.title': CT_('A lift to {to}'), 'job.field.crew.brief': CT_('{load} from {from} to {to}.{then}'),
  'job.minedock.parts.title': CT_('Parts for the mine'), 'job.minedock.parts.brief': CT_('{load} from {from} up to {to}.{then}'),
  'job.minedock.samples.title': CT_('Samples out'), 'job.minedock.samples.brief': CT_('{load} from {from} to {to}.{then}'),
  'job.minedock.crew.title': CT_('Crew change'), 'job.minedock.crew.brief': CT_('{load}, {from} to {to}.{then}'),
  'job.minedock.rods.title': CT_('Drill rods'), 'job.minedock.rods.brief': CT_('{load}. Long and awkward: {from} to {to}.{then}'),
  'job.minedock.mail.title': CT_('Mail off the water'), 'job.minedock.mail.brief': CT_('{load}, {from} to {to}.{then}'),
  'job.minedock.fish.title': CT_('Spot the fish'), 'job.minedock.fish.brief': CT_('Fly out over {at}{then} Tell the boats what you see.'),
  'job.resort.guests.title': CT_('Guests for the lodge'), 'job.resort.guests.brief': CT_('{load}, {from} to {to}.{then}'),
  'job.resort.supplies.title': CT_('Supplies uphill'), 'job.resort.supplies.brief': CT_('{load} for the kitchen, {from} to {to}.{then}'),
  'job.resort.sights.title': CT_('A sightseeing loop'), 'job.resort.sights.brief': CT_('Over {at}, slowly{then}'),
  'job.survey.count.title': CT_('Count over {at}'), 'job.survey.count.brief': CT_('Fly over {at} for the count{then}'),
  'job.survey.samples.title': CT_('Water samples'), 'job.survey.samples.brief': CT_('{load}, {from} to {to}. Keep them upright.{then}'),
  'job.survey.gear.title': CT_('Gear to {to}'), 'job.survey.gear.brief': CT_('{load} for a field team at {to}, from {from}.{then}'),
  'job.clients.charter.title': CT_('A charter to {to}'), 'job.clients.charter.brief': CT_('{load}, {from} to {to}.{then}'),
  'job.clients.kit.title': CT_('A parcel for {to}'), 'job.clients.kit.brief': CT_('{load}, {from} to {to}.{then}'),
  'job.clients.canoe.title': CT_('A canoe to {to}'), 'job.clients.canoe.brief': CT_('{load}. Do not ask why. {from} to {to}.{then}'),
  // (G2430 CONTRACT-ROUTES) a job's next leg, as its brief's {then} (73_ contractVars: {from} {to} {load} {at} are
  // the NEXT leg's; a one-leg job's {then} is empty)
  'job.then.back': CT_(' Then {load} back to {to}.'),
  'job.then.onward': CT_(' Then {load} from {from} on to {to}.'),
  'job.then.milk': CT_(' Part of it stays at {from}; {load} on to {to}.'),
  'job.then.loop': CT_(', then back to {from}.'),
  'job.then.pair': CT_(', then over {at}, then back to {from}.'),
  'job.then.transit': CT_(', then land at {to}.'),
  // the arcs
  'ct.field.01.title': CT_('Wake the field'), 'ct.field.01.brief': CT_('Show us the old field still flies: over to ' + GAME_NAMES.fields.w3 + ' and back.'),
  'ct.field.01.done': CT_('Two landings, no drama. The Trust is listening.'),
  'ct.field.02.title': CT_('Tools from the hill'), 'ct.field.02.brief': CT_('A crate of hand tools waits at ' + GAME_NAMES.fields.w3 + '. Bring it home.'),
  'ct.field.02.done': CT_('The bench has tools again.'),
  'ct.field.03.title': CT_('The first mail run'), 'ct.field.03.brief': CT_('Two mail sacks: one for the hill, one for the lodge. Any order.'),
  'ct.field.03.done': CT_('The Trust starts on the old wartime hangar.'),
  'ct.field.04.title': CT_('The inspector'), 'ct.field.04.brief': CT_('Take the Trust\'s inspector to the hill, and bring her back.'),
  'ct.field.04.done': CT_('She signed the form without looking up.'),
  'ct.field.05.title': CT_('Light the tower'), 'ct.field.05.brief': CT_('The tower\'s new lamp is at ' + GAME_NAMES.fields.w3 + ', and it is heavy.'),
  'ct.field.05.done': CT_('The tower is lit and the old wartime hangar stands restored.'),
  'ct.minedock.01.title': CT_('Look at the road'), 'ct.minedock.01.brief': CT_('Fly over the mine street and tell us if it is still a strip.'),
  'ct.minedock.01.done': CT_('Rough, short, landable. The company is in.'),
  'ct.minedock.02.title': CT_('Engineers in'), 'ct.minedock.02.brief': CT_('Two engineers, from the field to the mine street.'),
  'ct.minedock.02.done': CT_('The headframe\'s frame goes up.'),
  'ct.minedock.03.title': CT_('The pump'), 'ct.minedock.03.brief': CT_('Take the pump up to the mine, then bring the first samples down to ' + GAME_NAMES.fields.w3 + ', for the boat.'),
  'ct.minedock.03.done': CT_('The pump runs. The samples look good.'),
  'ct.minedock.04.title': CT_('Four of us, fast'), 'ct.minedock.04.brief': CT_('I need to get my team of four to the mine fast.'),
  'ct.minedock.04.follow': CT_('The team loves it. Same again, with one thing changed.'),
  'ct.minedock.04.done': CT_('The headframe and the ore shed are finished.'),
  'ct.minedock.05.title': CT_('The dock side'), 'ct.minedock.05.brief': CT_('Mail to the seaplane base, then a look over the dock on the way back.'),
  'ct.minedock.05.done': CT_('The pier extension starts.'),
  'ct.minedock.06.title': CT_('The cold store'), 'ct.minedock.06.brief': CT_('The cold store\'s fittings, from the seaplane base to the dock.'),
  'ct.minedock.06.done': CT_('The cold store and the slipway are open.'),
  'ct.minedock.b1.title': CT_('Mail off the water'), 'ct.minedock.b1.brief': CT_('Mail to the dock, every week, off the water.'),
  'ct.minedock.b1.follow': CT_('The mail never missed. One more thing, though.'),
  'ct.minedock.b2.title': CT_('Ore out of the street'), 'ct.minedock.b2.brief': CT_('Two hundred kilos out of the mine street, in one go.'),
  'ct.minedock.b2.follow': CT_('It works. Now the accountant has a request.'),
  'ct.resort.01.title': CT_('The first guest'), 'ct.resort.01.brief': CT_('Our first guest is at the field. Bring her up.'),
  'ct.resort.01.done': CT_('She wants to stay a week.'),
  'ct.resort.02.title': CT_('A kitchen uphill'), 'ct.resort.02.brief': CT_('The kitchen\'s first order came in on the boat: from ' + GAME_NAMES.fields.w3 + ' to the altiport.'),
  'ct.resort.02.done': CT_('The lodge\'s frame goes up.'),
  'ct.resort.03.title': CT_('Show them the hill'), 'ct.resort.03.brief': CT_('Fly our photographer over ' + GAME_NAMES.hill + ', and back to the altiport.'),
  'ct.resort.03.done': CT_('The brochure has a cover.'),
  'ct.resort.04.title': CT_('Quiet, please'), 'ct.resort.04.brief': CT_('Electric. The guests hate the noise.'),
  'ct.resort.04.follow': CT_('The guests noticed. Can it do a little more?'),
  'ct.resort.04.done': CT_('The lodge is finished.'),
  'ct.resort.05.title': CT_('The VIP weekend'), 'ct.resort.05.brief': CT_('Two guests from the field, and their luggage from the hill. Any order.'),
  'ct.resort.05.done': CT_('The strip is lengthened.'),
  'ct.resort.b1.title': CT_('Four guests at once'), 'ct.resort.b1.brief': CT_('A family of four, up the hill and back down, in one aeroplane.'),
  'ct.resort.b1.follow': CT_('The family is back, and brought friends.'),
  'ct.resort.b2.title': CT_('Every day, any wind'), 'ct.resort.b2.brief': CT_('The wind on the slope is never straight. We need to land anyway.'),
  'ct.resort.b2.follow': CT_('It landed every day. Now the budget.'),
  'ct.survey.01.title': CT_('A look at East Point'), 'ct.survey.01.brief': CT_('Fly over East Point Clearing and come back with what you saw.'),
  'ct.survey.01.done': CT_('The clearing is real. Short, but real.'),
  'ct.survey.02.title': CT_('Water samples'), 'ct.survey.02.brief': CT_('Samples from the seaplane base to the dock, upright.'),
  'ct.survey.02.done': CT_('The lab is happy.'),
  'ct.survey.03.title': CT_('Two sites'), 'ct.survey.03.brief': CT_('Over East Point and over the mine street, any order, then home.'),
  'ct.survey.03.done': CT_('East Point gets a windsock.'),
  'ct.survey.04.title': CT_('In and out of East Point'), 'ct.survey.04.brief': CT_('A plane for the East Point clearing: in and out, with an hour of fuel.'),
  'ct.survey.04.follow': CT_('It works. Could it take a second person?'),
  'ct.survey.04.done': CT_('East Point is a station.'),
  'ct.survey.05.title': CT_('The weather mast'), 'ct.survey.05.brief': CT_('The mast\'s sections, from the field to ' + GAME_NAMES.fields.w3 + ', and the old instruments back to the office.'),
  'ct.survey.05.done': CT_('The mast is up.'),
  'ct.clients.01.title': CT_('A ride for the doctor'), 'ct.clients.01.brief': CT_('The doctor has a clinic on the hill today, and an evening call at the lodge.'),
  'ct.clients.01.done': CT_('The doctor tells everyone.'),
  'ct.clients.02.title': CT_('Push it out alone'), 'ct.clients.02.brief': CT_('Something I can push out of my shed alone. The door is nine metres.'),
  'ct.clients.02.follow': CT_('I love it. Could the next one be even lighter?'),
  'ct.clients.02.done': CT_('A happy owner with a small shed.'),
  'ct.clients.03.title': CT_('Skyline to home'), 'ct.clients.03.brief': CT_('The club\'s oldest challenge: from the altiport to the field, as fast as you dare.'),
  'ct.clients.03.done': CT_('The club house goes up.'),
  'ct.clients.04.title': CT_('A trainer for the club'), 'ct.clients.04.brief': CT_('A trainer for the club, cheap and forgiving.'),
  'ct.clients.04.follow': CT_('The students love it. The treasurer has a wish.'),
  'ct.clients.04.done': CT_('The club has a trainer.'),
  'ct.clients.05.title': CT_('The aerobatic box'), 'ct.clients.05.brief': CT_('Something that will take the aerobatic box, and get there quickly.'),
  'ct.clients.05.follow': CT_('The crowd wants more. So do I.'),
  'ct.clients.05.done': CT_('A museum hangar for your best design.'),
  'ct.clients.b1.title': CT_('A ridiculous tank'), 'ct.clients.b1.brief': CT_('An hour in the air on a ridiculous tank: twenty litres, no more.'),
  'ct.clients.b1.follow': CT_('An hour was fun. One more thing.'),
  // (G2665 NIGHT-OPS) the night work
  'ct.field.n1.title': CT_('The night mail'), 'ct.field.n1.brief': CT_('The boat\'s mail sacks wait at ' + GAME_NAMES.fields.w3 + '. Into the field between midnight and one: the runway lights and the VASI are on.'),
  'ct.field.n1.done': CT_('The mail made the morning sort.'),
  'ct.minedock.n1.title': CT_('The late shift'), 'ct.minedock.n1.brief': CT_('The shift engineer is stuck at the mine street. Bring them down to the field after dusk.'),
  'ct.minedock.n1.done': CT_('Home for supper, late.'),
  'ct.clients.n1.title': CT_('Night medevac'), 'ct.clients.n1.brief': CT_('A climber fell on ' + GAME_NAMES.hill + '. Fly the doctor up to ' + GAME_NAMES.fields.w3 + ', then bring them both down to the ambulance at the field before dawn. The patient can sit.'),
  'ct.clients.n1.done': CT_('The ambulance was waiting on the apron.'),
  'ct.clients.n2.title': CT_('A stretcher case'), 'ct.clients.n2.brief': CT_('This one cannot sit: a stretcher and the doctor, from ' + GAME_NAMES.fields.w3 + ' to the ambulance at the field, before dawn.'),
  'ct.clients.n2.done': CT_('The stretcher went straight into the ambulance.'),
  // the criteria (labels; {v} the value, {at} the load or the strip)
  'crit.seats': CT_('{v} seats occupied'), 'crit.emptyKg': CT_('empty mass at most {v} kg'),
  'crit.powertrain': CT_('{v} power'), 'crit.tankL': CT_('a tank of at most {v} L'),
  'crit.batteryKWh': CT_('a battery of at most {v} kWh'), 'crit.spanM': CT_('a span of at most {v} m'),
  'crit.costMax': CT_('costs at most {v} credits'), 'crit.ultimateG': CT_('strong to {v} g'),
  'crit.xwindKt': CT_('its rudder holds {v} kt of crosswind'), 'crit.hydro': CT_('operates from water'),
  'crit.tasKmh': CT_('cruises at {v} km/h or more {at}'), 'crit.enduranceMin': CT_('{v} min in the air plus a reserve {at}'),
  'crit.rangeKm': CT_('{v} km on a tank'), 'crit.takeoffAt': CT_('takes off from {v} {at}'),
  'crit.landAt': CT_('lands at {v} {at}'),
  // the follow-up's change lines (GQ26)
  'follow.more': CT_('{k}: more than before'), 'follow.less': CT_('{k}: less than before'), 'follow.add': CT_('and now: {k}'),
  // medals
  'medal.gold': CT_('gold'), 'medal.silver': CT_('silver'), 'medal.bronze': CT_('bronze'),
  // (G2320 CAREER-WIRE) a flight's stop, as the arrival card says it ({t} the contract, {n} a number or a reason, {at} a field)
  'ev.picked': CT_('{t}: loaded at {at}'), 'ev.sub': CT_('{t}: done at stage {n}'), 'ev.stage': CT_('{t}: stage {n} done'),
  'ev.done': CT_('{t}: complete, paid {n}'), 'ev.unlock': CT_('built: {n}'), 'ev.follow': CT_('the client asks again: {t}'),
  'ev.pending': CT_('{t}: acceptance pending - {n}'), 'ev.none': CT_('{t}: {n}'), 'ev.wallet': CT_('wallet {n}'),
  // (G2705 CAREER-DAMAGE) a crash in the career: back where the flight departed from ({n} the place), repaired, free
  'ev.crash': CT_('crashed - back at {n}, repaired'),
  // (MISSIONS-P1/P2) a mission failed by its rules (and offered again), a lap timed, the airframe handed over, the profit,
  // the damage assessed ({t} the mission, {n} a reason / a time / a name, {c} the cost, {p} the profit)
  'ev.failed': CT_('{t}: failed - {n}'), 'ev.restart': CT_('You can start it again.'),
  'ev.timer': CT_('{t}: {n}'), 'ev.strikes': CT_('{n} hit, +{s} s'), 'ev.handover': CT_('handed over to the client; the blueprint is saved as {n}'),
  'ev.handback': CT_('the client\'s aeroplane ({n}) is back with its owner'),
  'ev.profit': CT_('paid {n}, it cost {c} to build: {p} profit'),
  'ev.assess.ok': CT_('the client checked the airframe: not a scratch'), 'ev.assess.bent': CT_('the client noted the damage: {n}'),
  // (MISSIONS-P3) a step's pay, a site's new state ({n} the site)
  'ev.bonus': CT_('{t}: +{n}'), 'ev.site.planned': CT_('{n}: planned'), 'ev.site.building': CT_('{n}: building has started'),
  'ev.site.built': CT_('{n}: built'),
};
// ===========================================================================
// THE CONTRACTS (G2240 CONTRACT-MODEL) — the record, its kinds and criteria,
// what a validated design can physically do, the pay, the seeded job
// generator, the follow-up build contract, and a stage's acceptance from a
// flight's end. futureDesigns/GAME-2026-10-06.md §R, §6, §7.3, §11, §12.3.
// ===========================================================================
// THE RECORD (§7.3, exactly):
//   { id, provider, kind: 'contract'|'job'|'challenge'|'build'|'survey',
//     title, brief,                                    text KEYS (72_'s CONTRACT_TEXT)
//     stages: [ { subs: [ { do, from?, to?, at?, load?: {kg, pax, bulk?}, when?: (G2650 windows), crit?: [...],
//                           medals? } ] } ],           stages IN ORDER, a stage's subs in ANY order
//     pay: { base, perKm?, km?, total?, bonus?: [ {crit, by, pct} ] },
//     rep: { provider, gain },
//     unlock?: { stage: '<track>:<n>' },              §11: a construction stage
//     needs?: { rep?, after?: [id] },
//     repeat?: false | { every: <contracts done> },
//     followUp?: { prefer?: [k], add?: [crit], changed: [ {k, how, from, to} ], n } }   build contracts (GQ26)
//   `do`: carry (a load from -> to) | fly (from? -> to, a challenge's medals) | land (at `to`) |
//         survey (over `at`, departing `from`) | deliver (a build contract: the airframe lands at `to`, its
//         `crit` judged by ACCEPT's hook) | accept (the criteria alone, judged by the hook, anywhere).
// (MISSIONS-P0) A MISSION PACK (src/missions/*.json, 73b_missions.js) is read INTO this record: its legs are `stages`,
// its steps `subs`; its new fields (places, new verbs and criteria, rules, timers, people) ride along, validated with
// contractValidate(rec, { mission: true }), and contractRuntimeOk says whether this runtime can run the record yet.
//
// RULINGS THIS FILE HOLDS (GATE CONTRACTS proves each, --selftest breaks each):
//   G-COST  pay depends on the JOB, never on the aeroplane: contractPay reads the job and the fields, and
//           nothing else. No running costs anywhere.
//   az      no validated design does every job class — through PHYSICAL gates only (contractCanDo): the
//           gear against the surface, the loaded take-off distance against the strip, the cabin against
//           the load, the bulk against the cabin, the range against the leg.
//   GQ26    one build contract = one delivery; a happy client offers a FOLLOW-UP with ONE criterion
//           changed (contractFollowUp), paid +15 % (GQ31), never repeating a change.
//   (g1)    a build contract states performance, never a configuration (CONTRACT_CONFIG_WORDS).
//   GQ17    no wall-clock deadlines: a `when` is a condition of the flight ("before dusk"); amended (§R.3, G2650):
//           a time-of-day window on the sim clock ("after dusk", "arrive 06:00-08:00"), met by flying or waiting.
//
// Pure: no DOM, no THREE, no storage. Reads 72_'s tables, and (when present) 25_'s stripAllows /
// 70_-71_'s player helpers at call time.
// ===========================================================================

const CONTRACT_KINDS = ['contract', 'job', 'challenge', 'build', 'survey'];
const CONTRACT_DO = ['carry', 'fly', 'land', 'survey', 'deliver', 'accept'];
const CONTRACT_OPS = ['>=', '<=', '=='];
// (MISSIONS-P0, futureDesigns/MISSIONS-2026-10-25.md §3.2) THE MISSION VERBS a pack's record may carry whose runtime is a
// later phase (photo over a point, pass a gate / ring, park on a spot, wait, talk): contractValidate takes them only with
// opts.mission (73b_missions.js), and a record holding one is never run (contractRuntimeOk) until its phase lands
const CONTRACT_DO_NEXT = ['photo', 'pass', 'park', 'wait', 'talk'];

// ---- THE CRITERION KINDS (data: ACCEPT implements each kind, MAP labels each) -----------------------------
//   k        the key a criterion names            unit   the value's unit ('' for a word, 'strip' for a field id)
//   when     'static' (judged without flying: the phone may do it, GQ19) | 'flown' (a flight decides it)
//   how      'spec' | 'ledger' | 'cert' (the structural certificate) | 'design' (the design check's rows, no flight) |
//            'bench' (a BENCH_TESTS run) |
//            'leg' (the flown acceptance leg) | 'strip' (flown at that strip: the delivery or a demonstration)
//   src      where today's number comes from (GAME §6.2)
//   op       the operators the kind takes; band the sane values [lo, hi] (a criterion outside is invalid)
//   at       the conditions the kind may carry: pax / kg (the load it is judged at), reserveMin, fuelMin, tasKmh
//   follow   the follow-up's change (GQ26): `mul` or `add` toward the harder side, `round` its step; null =
//            this kind is never the one changed (a strip, a powertrain: the follow-up ADDs those)
//   values   the words a word-valued kind takes
const CONTRACT_CRIT_KINDS = {
  seats:        { k: 'seats',        unit: 'seats', when: 'static', how: 'spec',   src: 'cabin.seats + the occupied stations',
                  op: ['>='], band: [1, 8], follow: { add: 1 } },
  emptyKg:      { k: 'emptyKg',      unit: 'kg',    when: 'static', how: 'ledger', src: 'genShakedown empty (nobody aboard, no fuel)',
                  op: ['<='], band: [150, 2500], follow: { mul: 0.9, round: 5 } },
  powertrain:   { k: 'powertrain',   unit: '',      when: 'static', how: 'spec',   src: 'the energy module (60c_gen_energy.js) energyKind',
                  op: ['=='], values: ['electric', 'fuel', 'diesel'], follow: null },
  tankL:        { k: 'tankL',        unit: 'L',     when: 'static', how: 'spec',   src: 'the vessel litres (genShakedown energyL)',
                  op: ['<='], band: [5, 400], follow: { mul: 0.8, round: 1 } },
  batteryKWh:   { k: 'batteryKWh',   unit: 'kWh',   when: 'static', how: 'spec',   src: 'the cells\' kWh (60c_gen_energy.js)',
                  op: ['<='], band: [2, 200], follow: { mul: 0.85, round: 1 } },
  spanM:        { k: 'spanM',        unit: 'm',     when: 'static', how: 'spec',   src: 'genShakedown span (and GAME-PREMISES\' door rule)',
                  op: ['<='], band: [5, 20], follow: { add: -0.5, round: 0.5 } },
  costMax:      { k: 'costMax',      unit: 'credits', when: 'static', how: 'ledger', src: 'genShakedown cost (the bill)',
                  op: ['<='], band: [5000, 300000], follow: { mul: 0.9, round: 500 } },
  ultimateG:    { k: 'ultimateG',    unit: 'g',     when: 'static', how: 'cert',   src: 'the structural certificate (66_gen_cert.js ultimate)',
                  op: ['>='], band: [3, 12], follow: { add: 0.5, round: 0.5 } },
  xwindKt:      { k: 'xwindKt',      unit: 'kt',    when: 'static', how: 'design', src: 'genDesignCheck ctl.rudder (64b_gen_design: full rudder\'s sideslip at 1.3 Vs; G2735)',
                  op: ['>='], band: [5, 30], follow: { add: 3, round: 1 } },
  hydro:        { k: 'hydro',        unit: '',      when: 'flown',  how: 'bench',  src: 'BENCH_TESTS hydro + the delivery on water',
                  op: ['=='], values: [true], follow: null },
  tasKmh:       { k: 'tasKmh',       unit: 'km/h',  when: 'flown',  how: 'leg',    src: 'the acceptance leg: TAS in a stabilised cruise at the load (`at`)',
                  op: ['>='], band: [60, 450], at: ['pax', 'kg'], follow: { mul: 1.1, round: 5 } },
  enduranceMin: { k: 'enduranceMin', unit: 'min',   when: 'flown',  how: 'leg',    src: 'the acceptance leg: the measured flow x the tank, less the reserve',
                  op: ['>='], band: [10, 600], at: ['pax', 'kg', 'reserveMin', 'tasKmh'], follow: { add: 15, round: 5 } },
  rangeKm:      { k: 'rangeKm',      unit: 'km',    when: 'flown',  how: 'leg',    src: 'the acceptance leg: groundspeed x the measured endurance, calm air',
                  op: ['>='], band: [20, 3000], at: ['pax', 'kg', 'reserveMin'], follow: { mul: 1.2, round: 10 } },
  takeoffAt:    { k: 'takeoffAt',    unit: 'strip', when: 'flown',  how: 'strip',  src: 'flown at that strip: the logbook row\'s departure',
                  op: ['=='], at: ['pax', 'kg', 'fuelMin'], follow: null },
  landAt:       { k: 'landAt',       unit: 'strip', when: 'flown',  how: 'strip',  src: 'flown at that strip: the delivery\'s arrival',
                  op: ['=='], at: ['pax', 'kg', 'fuelMin'], follow: null },
};
// (MISSIONS-P0 §3.6) THE AIRCRAFT ORDER'S NEW CRITERIA: the same row shape, taken only by a pack's record (contractCritWhy
// with opts.mission). ACCEPT does not judge them yet (phase 2: acceptVerdict's kinds), so a record naming one is never run
// (contractRuntimeOk); the bench / leg each will read is named in `src`
const CONTRACT_CRIT_NEXT = {
  climbMs:  { k: 'climbMs',  unit: 'm/s',  when: 'flown',  how: 'bench', src: 'genShakedown climb at the load (the bench\'s best rate)',
              op: ['>='], band: [0.5, 20], at: ['pax', 'kg'], follow: { add: 0.5, round: 0.5 } },
  stallKmh: { k: 'stallKmh', unit: 'km/h', when: 'static', how: 'design', src: 'genShakedown Vs x 3.6, flaps down, at the load',
              op: ['<='], band: [30, 200], at: ['pax', 'kg'], follow: { add: -5, round: 1 } },
  toDistM:  { k: 'toDistM',  unit: 'm',    when: 'flown',  how: 'bench', src: 'genShakedown TORun at the load (the roll + the air segment to 15 m)',
              op: ['<='], band: [30, 2000], at: ['pax', 'kg', 'fuelMin'], follow: { mul: 0.9, round: 5 } },
  ldgDistM: { k: 'ldgDistM', unit: 'm',    when: 'flown',  how: 'bench', src: 'the landing distance from 15 m at the load (the bench, phase 2)',
              op: ['<='], band: [30, 2000], at: ['pax', 'kg', 'fuelMin'], follow: { mul: 0.9, round: 5 } },
  fuelLph:  { k: 'fuelLph',  unit: 'L/h',  when: 'flown',  how: 'leg',   src: 'the acceptance leg: the measured flow in a stabilised cruise',
              op: ['<='], band: [2, 200], at: ['pax', 'kg', 'tasKmh'], follow: { mul: 0.9, round: 0.5 } },
  cargoL:   { k: 'cargoL',   unit: 'L',    when: 'static', how: 'spec',  src: 'the hold\'s volume (FREIGHT_CARDS, measured off the mesh)',
              op: ['>='], band: [10, 5000], follow: { mul: 1.2, round: 10 } },
  pax:      { k: 'pax',      unit: 'pax',  when: 'static', how: 'spec',  src: 'the seats beside the pilot (genShakedown envelope.seats - 1)',
              op: ['>='], band: [0, 7], follow: { add: 1 } },
  // THE SIZE (the user, 26 Oct: "the orders could specify requests in terms of plane dimensions, so they fit in their sheds:
  // width, height and length") - the width is spanM (above); the airframe's parked footprint is 71_'s parkFoot frame
  // { half, fwd, aft, h }; a shed is a SHELLS row (26_hangar_fit.js), its door 71_ hangarDoor
  heightM:  { k: 'heightM',  unit: 'm',    when: 'static', how: 'spec',  src: 'the parked height: the footprint\'s h (the fin or the wing\'s top, off the mesh; 71_ hangarDoorWhy reads it)',
              op: ['<='], band: [1, 8], follow: { add: -0.2, round: 0.1 } },
  lengthM:  { k: 'lengthM',  unit: 'm',    when: 'static', how: 'spec',  src: 'nose and propeller to tail: the footprint\'s fwd + aft (25_ GP_PARKED_FOOT\'s frame)',
              op: ['<='], band: [3, 25], follow: { mul: 0.95, round: 0.1 } },
  fitsShed: { k: 'fitsShed', unit: 'shell', when: 'static', how: 'spec', src: 'through the shed\'s door (71_ hangarDoorWhy) and parked inside it with its fit-out stood (hangarPark); at.dims: the client\'s own shed { HW, HD, EAVE } (half-width, half-depth, eave, m), else the shell\'s',
              op: ['=='], at: ['dims'], follow: null },
};

// ---- (g1) A BUILD CRITERION NEVER NAMES A CONFIGURATION ---------------------------------------------------
// The words (whole words, any case) no build contract's criteria or text may hold: wing positions, gear
// layouts, engine and airframe makers and models, structures. "floats" / "water" are an OPERATION (hydro),
// not a configuration, and are allowed (GQ26 names "floats" as a follow-up change).
const CONTRACT_CONFIG_WORDS = ['high wing', 'high-wing', 'low wing', 'low-wing', 'mid wing', 'shoulder wing',
  'parasol', 'tricycle', 'nosewheel', 'nose wheel', 'nose-wheel', 'taildragger', 'tail dragger', 'tail-dragger',
  'tailwheel', 'tail wheel', 'conventional gear', 'biplane', 'monoplane', 'canard', 'pusher', 'tractor',
  'twin boom', 'twin-boom', 'twin engine', 'twin-engine', 'retractable', 'strut', 'struts', 'braced',
  'cantilever', 'tube-and-fabric', 'rotax', 'lycoming', 'continental', 'jabiru', 'cessna', 'piper', 'cub',
  'jodel', 'beaver', 'cherokee', 'citabria', 'super cub', 'two-stroke', 'four-stroke', 'flat four', 'flat-four'];

// ---- THE FIT RULES (what a validated design can physically do; az through physical gates) ------------------
//   occKg    an occupant's mass (the envelope's station mass: 80 kg)
//   surf     the take-off distance's factor on each surface (a soft or rough strip lengthens the run)
//   bulkSeats a bulk load needs the rear seats out of a cabin of at least this many seats
//   rangeUse the share of the certified range a leg may use (the rest is the reserve)
// The loaded take-off distance is the certificate's toM scaled by (W / W0)^2 — the textbook first-order law
// (the run goes as W^2 / (rho S CLmax T)); it is the conservative side of genTORunAt's lift-only probe.
// BOTH ends are held to it: the aeroplane lands there loaded and must leave again.
const CONTRACT_FIT = {
  occKg: 80,
  surf: { concrete: 1.0, asphalt: 1.0, paved: 1.0, gravel: 1.1, dirt: 1.1, sand: 1.25, grass: 1.15, snow: 1.3, water: 1.0 },
  bulkSeats: 4,
  rangeUse: 0.75,
  // ALTIPORT CREDIT (SKYLINE-RESORT 13-17 Nov; Game: yes 14 Nov at 0.75, yes 17 Nov at 0.85, via A0): an altiport is left
  // downhill whatever the wind (43_pilot GTRAM), so its take-off run is the flat run x altiK. FLOWN (GATE ALTIPORT 5: the game's
  // pilot and day, 709 m, brake release to 2.5 m up as genTORunAt ends it, at the contract's load) ON THE 280 x 6 m tw_ski
  // (17 Nov), released where today's pilot lines up, 69 m below the top end: the Cub + 1 passenger 122.7 m, 0.511 of the flat
  // law's run (240 m); the metal Cessna + 2 passengers + 40 kg (184 kg of the 200 aboard - its baggage caps) 201.1 m, 0.806 of
  // 249 m. 0.85 is above both (Game: 0.75 under-predicted the Cessna's measured roll - offers would be built on a number too
  // kind). (On the 190 m strip, 14 Nov: 0.528 / 0.635 - the ground fell away past its low end and flattered the 2.5 m point.)
  // No density-altitude term: the flown run has it.
  // THE LIMIT, named: ONE constant for every f.alti row - tw_ski (280 m grass, ~1 % top then 9-10 %), w4 ('strip 9', 216 m
  // gravel, steeper: ~21 % on average - cautious there) and mt_strip (Ardent, 210 m snow, L40d). A gentler or steeper altiport
  // needs its own factor, a / (a + g x grade) on the aeroplane's mean roll acceleration a - next round. 0.75 -> 0.85 moved no
  // tw_ski / w4 offer (every stage's doers the same); at mt_strip the Jodel's empty law goes 200 -> 227 m of 210 (no stage
  // flies there today)
  altiK: 0.85,
};

// ---- THE PAY (§12.3 as amended by G-COST: net, no running costs) -----------------------------------------
//   job pay = base(provider) + perKm x km x (1 + payload factor) + surface bonus + conditions
//   payload factor = kg / kgUnit + pax x paxF (+ bulkF for a bulk load)
//   surface bonus per distinct field the job touches: short (a strip <= shortM), water, snow, altiport
//   conditions: a `when` adds condPct of the rest
//   (G2665 NIGHT-OPS) the NIGHT: a night window adds nightPct of the rest (§R.3 "a night premium"), and a job drawn for
//   a MOONLESS night (its stamped `night.dark`: the moon down, new, or under an overcast) adds darkPct more - the
//   named factors `night` and `dark` of contractPay
//   (G2430 CONTRACT-ROUTES) PER LEG: each stage pays its own km x (1 + its own load's factor), and a job with more
//   than one destination (contractDests) adds chainPct % of the legs' pay per destination beyond the first. A
//   one-leg job pays exactly what it did. The positioning flight to the first stop is the player's, never paid.
// Arcs and build contracts carry an authored base; a follow-up pays followPct more (GQ31).
// G2260 (ECONOMY owns these numbers: the calibration, 76_economy.js ECON_BANDS, GATE ECON):
//   baseF   the provider's job base (CONTRACT_PROVIDERS[p].base, its relative weight) x this
//   story   an authored contract / survey / challenge's base x this (a build contract's base is priced against
//           the airframe it asks for and is paid as written)
const CONTRACT_PAY = {
  perKm: 160, kgUnit: 150, paxF: 0.5, bulkF: 0.5,
  surf: { short: 1100, water: 800, snow: 950, altiport: 1350 }, shortM: 400,
  condPct: 15, round: 10,
  nightPct: 15, darkPct: 20,
  chainPct: 10,
  followPct: 15,
  baseF: 2.7, story: 2.6,
};
// an authored record's base as paid (the story factor on everything but a build contract)
const contractStoryBase = rec => ((rec.pay && rec.pay.base) || 0) * (rec.kind === 'build' ? 1 : CONTRACT_PAY.story);

// ---- THE GENERATOR (seeded: the career seed + the completed count) ---------------------------------------
//   refreshEvery  the offers refresh after this many completed contracts (the epoch = floor(done / it))
//   perProvider   jobs offered per provider per epoch
//   tries         a drawn job no validated design can do is shrunk (its load halved, a passenger dropped) or
//                 redrawn up to this many times
//   condP         the chance a job carries a condition (before dusk)
//   repLoad       the load drawn grows with the provider's reputation: lo + (hi-lo) x (repLoad[0] + repLoad[1] x rep/5)
const CONTRACT_GEN = { refreshEvery: 3, perProvider: 3, tries: 8, condP: 0.25, repLoad: [0.4, 0.6], repMax: 5 };
const CONTRACT_DUSK_H = 19.5;          // "before dusk": the world's local hour at the stop (stopRecord.hour)
const CONTRACT_DAWN_H = 5;             // (G2650) "before dawn" / the end of "after dusk": the same local hour
// ---- THE TIME-OF-DAY WINDOWS (G2650 SIM-CLOCK; GQ17 amended, §R.3: no wall-clock deadline, but a window on the
// sim clock, met by flying or by WAITING it out on the ground). A sub's `when` is one of:
//   { before: 'dusk' }      arrive while it is still day: the hour < dusk                     (as since G2240)
//   { after: 'dusk' }       arrive in the night: the hour >= dusk or < dawn (the night wraps midnight)
//   { before: 'dawn' }      arrive in the small hours: midnight <= the hour < dawn
//   { arrive: [h0, h1] }    arrive between two LOCAL hours, h0 <= hour < h1 (h0 > h1 wraps midnight: [22, 2])
// judged on stop.hour (the world's local hour at the stop) against dusk / dawn: the stop's own `duskH` / `dawnH`
// when it carries them (the almanac's, 07b_clock.js dayDuskDawnH - NIGHT-OPS' call to pass them), else the
// constants above. An unknown hour refuses nothing (the decision needs the fact).
const CONTRACT_WHEN_KINDS = ['before:dusk', 'after:dusk', 'before:dawn', 'arrive'];
const ctHours = v => typeof v === 'number' && isFinite(v) && v >= 0 && v <= 24;
// '' when the window is one of the vocabulary's, else why not
function contractWhenWhy(w) {
  if (!w || typeof w !== 'object' || Array.isArray(w)) return '`when` must be an object';
  const k = Object.keys(w);
  if (k.length !== 1) return '`when` takes one time of day, got ' + (k.join(', ') || 'none');
  if (w.before === 'dusk' || w.after === 'dusk' || w.before === 'dawn') return '';
  if ('arrive' in w) {
    const a = w.arrive;
    if (!Array.isArray(a) || a.length !== 2 || !a.every(ctHours) || a[0] === a[1]) return '`when.arrive` must be two different local hours [h0, h1] in 0-24';
    return '';
  }
  return '`when` must be {before: \'dusk\'}, {after: \'dusk\'}, {before: \'dawn\'} or {arrive: [h0, h1]} (a time of day, never a deadline: GQ17)';
}
const ctPad2 = n => String(n).padStart(2, '0');
const ctHhmm = h => { const m = Math.round(h * 60) % 1440; return ctPad2(Math.floor(m / 60)) + ':' + ctPad2(m % 60); };
// the window in words, for the paragraph and the route line: "before dusk", "arrive 06:00-08:00"
function contractWhenWords(w) {
  if (!w || contractWhenWhy(w)) return '';
  if (w.before === 'dusk') return 'before dusk';
  if (w.after === 'dusk') return 'after dusk';
  if (w.before === 'dawn') return 'before dawn';
  return 'arrive ' + ctHhmm(w.arrive[0]) + '-' + ctHhmm(w.arrive[1]);
}
// '' when the stop's hour is inside the window (or unknown), else why not ("after dusk (21.0 h)")
function contractWhenOk(w, stop) {
  const h = stop && stop.hour;
  if (!w || typeof h !== 'number' || !isFinite(h)) return '';
  const dusk = typeof stop.duskH === 'number' && isFinite(stop.duskH) ? stop.duskH : CONTRACT_DUSK_H;
  const dawn = typeof stop.dawnH === 'number' && isFinite(stop.dawnH) ? stop.dawnH : CONTRACT_DAWN_H;
  const at = ' (' + h.toFixed(1) + ' h)';
  if (w.before === 'dusk') return h >= dusk ? 'after dusk' + at : '';
  if (w.after === 'dusk') return (h >= dusk || h < dawn) ? '' : 'before dusk' + at;
  if (w.before === 'dawn') return h < dawn ? '' : 'after dawn' + at;
  if (Array.isArray(w.arrive)) {
    const a = w.arrive[0], b = w.arrive[1];
    const inside = a < b ? (h >= a && h < b) : (h >= a || h < b);
    return inside ? '' : 'outside ' + ctHhmm(a) + '-' + ctHhmm(b) + at;
  }
  return '';
}

// ---- THE NIGHT (G2665 NIGHT-OPS, §R.3: night jobs; the route line says lit / unlit; the moon) -----------------------
// The user: "do we have some night missions? Night VFR is terrorizing" - and (via A0) full-moon nights make night VFR
// possible though dangerous; a moonless or overcast night stays truly dark. RULED (§R.3): night jobs (a night medevac,
// the night mail into the lit field, late returns), an unlit strip at night is the player's call (never a ✗), a night
// premium, the job states the moon; night jobs weighted toward moonlit nights, a premium for moonless ones.
//   p          the chance a generated CARRY job is a night one, before the moon's weight (a survey counts by day)
//   moonW      the moon's weight on it: p x (moonW[0] + moonW[1] x light) - light the moon's at the night's middle
//              (its illuminated fraction while it is up, 0 down or under an overcast): a full moon up ~3x a dark night
//   overcast   the day's cloud cover (07_day.js cloudCover) at or above which no moon light reaches the ground
//   darkLight  a night window whose light is under this is MOONLESS (the dark premium, CONTRACT_PAY.darkPct)
//   kinds      the night window's kind (weights): after dusk, before dawn, or an hour's arrival inside the night
//   sky0       the local date a generator call without a sky draws under: the game's first day (74_ CAREER_DAY0)
// THE SKY OF AN OFFER (contractSky): a local date + the day's cloud cover -> that night's dusk / dawn (07b's almanac,
// dayDuskDawnH) and the moon at any hour of it (07b dayMoonAt; an hour before noon is the next morning's). A job is
// drawn under its offer's sky (74_ careerOfferSky: the career's clock when its offers were made) and STAMPS the night it
// was drawn for (`rec.night`): the window's hours, the moon at the window's middle, overcast, dark - the pay reads it.
// The window itself is a time of day (GQ17): flown on any night it is met; the job line states the moon of the NEXT
// opening from the career's clock (75_ careerNightLine).
const CONTRACT_NIGHT = { p: 0.2, moonW: [0.5, 1.0], overcast: 0.75, darkLight: 0.1,
                         kinds: { 'after:dusk': 3, 'before:dawn': 1, arrive: 2 }, sky0: '2026-07-15' };   // the career's first LOCAL day (74_ CAREER_DAY0, 15 Jul since WEATHER-DAYS)
// the window's local hours [h0, h1) on a night of this dusk / dawn (h0 > h1 wraps midnight)
function contractWhenSpan(w, duskH, dawnH) {
  if (!w || contractWhenWhy(w)) return null;
  const dusk = typeof duskH === 'number' ? duskH : CONTRACT_DUSK_H, dawn = typeof dawnH === 'number' ? dawnH : CONTRACT_DAWN_H;
  if (w.before === 'dusk') return [0, dusk];
  if (w.after === 'dusk') return [dusk, dawn];
  if (w.before === 'dawn') return [0, dawn];
  return [w.arrive[0], w.arrive[1]];
}
const ctMod24 = h => ((h % 24) + 24) % 24;
// the window's middle hour (the hour its moon is told at)
function contractWhenMid(w, duskH, dawnH) {
  const S = contractWhenSpan(w, duskH, dawnH);
  return S ? ctMod24(S[0] + ctMod24(S[1] - S[0]) / 2) : null;
}
// is the window a NIGHT one: after dusk / before dawn always; an arrival whose middle is in the night
function contractWhenNight(w, duskH, dawnH) {
  if (!w || contractWhenWhy(w)) return false;
  if (w.after === 'dusk' || w.before === 'dawn') return true;
  if (w.before === 'dusk') return false;
  const dusk = typeof duskH === 'number' ? duskH : CONTRACT_DUSK_H, dawn = typeof dawnH === 'number' ? dawnH : CONTRACT_DAWN_H;
  const m = contractWhenMid(w, dusk, dawn);
  return m >= dusk || m < dawn;
}
// WAIT IT OUT (§R.3, the career's Wait "until the window opens"): at the local hour `hour`, null when the window is
// open now, else { target, h0 } - what DAY_CLOCK.wait takes: 'dusk' (the presets' own civil dusk, the almanac's) for
// after dusk, else the opening's local hours
function contractWhenWait(w, hour, duskH, dawnH) {
  const S = contractWhenSpan(w, duskH, dawnH);
  if (!S || typeof hour !== 'number' || !isFinite(hour)) return null;
  if (!contractWhenOk(w, { hour, duskH, dawnH })) return null;
  return { target: w.after === 'dusk' ? 'dusk' : S[0], h0: S[0] };
}
// THE SKY OF A NIGHT: the local date's dusk / dawn and its moon, memoised per date + cover (pure arithmetic on a
// scratch DAY on Jolene's geo: 07_day.js makeDay, 07b_clock.js dayDuskDawnH / dayMoonAt)
const ctSkyMemo = new Map();
function contractSky(date, cover) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date)) || typeof DAY === 'undefined' || typeof dayMoonAt !== 'function') return null;
  const cv = Math.max(0, Math.min(1, +cover || 0)), key = date + '|' + cv;
  if (ctSkyMemo.has(key)) return ctSkyMemo.get(key);
  // the scratch day at the local date's noon (the offset of the default geo: AKDT in summer, AKST in winter)
  const day = DAY.makeDay({ date, utc: 72000 });
  const dd = dayDuskDawnH(day);
  const sky = { date, cover: cv, overcast: cv >= CONTRACT_NIGHT.overcast, duskH: +dd.duskH.toFixed(2), dawnH: +dd.dawnH.toFixed(2), day };
  if (ctSkyMemo.size > 512) ctSkyMemo.clear();
  ctSkyMemo.set(key, sky);
  return sky;
}
// the next local date
const ctDateNext = date => dayFromAbs(dayAbs({ date, utc: 43200 }) + 86400).date;
// THE MOON AT AN HOUR OF THE NIGHT that starts on the sky's date (an hour before noon is the next morning's):
// { date, hour, phase, illum, up, light, dark } - light the moon's on the ground (0 when down or overcast)
function contractMoonAt(sky, hour) {
  if (!sky) return null;
  const h = ctMod24(hour), date = h < 12 ? ctDateNext(sky.date) : sky.date;
  const m = dayMoonAt(sky.day, date, h);
  const light = sky.overcast || !m.up ? 0 : m.illum;
  return { date, hour: +h.toFixed(2), phase: m.phase, illum: +m.illum.toFixed(3), up: m.up, overcast: sky.overcast,
           light: +light.toFixed(3), dark: light < CONTRACT_NIGHT.darkLight };
}
// the moon in words (the job line): "full moon, up", "half moon, down", "no moon", "overcast: no moon light"
function contractMoonWords(m) {
  if (!m) return '';
  if (m.overcast) return 'overcast: no moon light';
  if (m.phase === 'new') return 'no moon';
  return m.phase + ' moon, ' + (m.up ? 'up' : 'down');
}
// THE NIGHT A JOB IS DRAWN FOR (its own rng: the rest of the draw is the same with or without it) -> null (a day job)
// or { when, night: { date, h0, h1, duskH, dawnH, hour, phase, illum, up, overcast, light, dark } }
function ctNightOf(key, sky) {
  if (!sky) return null;
  const N = CONTRACT_NIGHT, rng = contractRng(key + '|night');
  const mid = ctMod24(sky.duskH + ctMod24(sky.dawnH - sky.duskH) / 2);
  const m0 = contractMoonAt(sky, mid);
  if (rng() >= N.p * (N.moonW[0] + N.moonW[1] * m0.light)) return null;
  const kind = ctPick(rng, Object.keys(N.kinds), k => N.kinds[k]);
  let when;
  if (kind === 'after:dusk') when = { after: 'dusk' };
  else if (kind === 'before:dawn') when = { before: 'dawn' };
  else {
    // an hour's arrival wholly inside this night: a whole hour from the first after dusk to the last before dawn
    const hs = [];
    for (let h = Math.ceil(sky.duskH); ; h++) { const a = ctMod24(h); if (ctMod24(a + 1 - sky.duskH) > ctMod24(sky.dawnH - sky.duskH)) break; hs.push(a); if (hs.length > 24) break; }
    if (!hs.length) when = { after: 'dusk' };
    else { const a = ctPick(rng, hs); when = { arrive: [a, ctMod24(a + 1)] }; }
  }
  const S = contractWhenSpan(when, sky.duskH, sky.dawnH), hour = contractWhenMid(when, sky.duskH, sky.dawnH);
  const m = contractMoonAt(sky, hour);
  return { when, night: { date: sky.date, h0: +S[0].toFixed(2), h1: +S[1].toFixed(2), duskH: sky.duskH, dawnH: sky.dawnH,
                          hour: m.hour, phase: m.phase, illum: m.illum, up: m.up, overcast: m.overcast, light: m.light, dark: m.dark } };
}
const CONTRACT_FOLLOW_MAX = 3;         // a chain of follow-ups stops after this many (or when no change is left)

// ---- small pure helpers ------------------------------------------------------------------------------------
const ctClone = o => JSON.parse(JSON.stringify(o));
// FNV-1a 32 over a string, then mulberry32: the same string, the same numbers, on every machine
function contractHash(s) {
  let h = 0x811c9dc5;
  s = String(s);
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}
function contractRng(key) {
  let a = contractHash(key);
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const ctField = (id, fields) => (fields || CONTRACT_FIELDS)[id] || null;
function contractKm(a, b, fields) {
  const A = ctField(a, fields), B = ctField(b, fields);
  if (!A || !B) return NaN;
  return Math.hypot(A.x - B.x, A.z - B.z) / 1000;
}
const ctWet = f => !!f && f.surf === 'water';
// (MISSIONS-P0 §3.1) A PLACE's plan position: a field id or { field } (its strip's centre), { pt: [x, z] }, { gate } (the
// posts' middle), { ring: [x, y, z] }, { site, at: {x, z} } (73b_missions.js resolves a site's position onto the step);
// null when it has none (a spot is its field's: { spot: '<field>:<id>' })
function contractPlaceXZ(p, fields) {
  const F = fields || CONTRACT_FIELDS;
  if (typeof p === 'string') { const f = F[p]; return f ? [f.x, f.z] : null; }
  if (!p || typeof p !== 'object') return null;
  if (typeof p.field === 'string') return contractPlaceXZ(p.field, F);
  if (Array.isArray(p.pt)) return [+p.pt[0], +p.pt[1]];
  if (Array.isArray(p.gate) && p.gate.length === 2) return [(+p.gate[0][0] + +p.gate[1][0]) / 2, (+p.gate[0][1] + +p.gate[1][1]) / 2];
  if (Array.isArray(p.ring)) return [+p.ring[0], +p.ring[2]];
  if (p.at && typeof p.at === 'object') return [+p.at.x, +p.at.z];
  if (typeof p.spot === 'string') return contractPlaceXZ(p.spot.split(':')[0], F);
  return null;
}
// a field to a place, km (NaN when either has no position)
function contractPlaceKm(a, p, fields) {
  const A = contractPlaceXZ(a, fields), B = contractPlaceXZ(p, fields);
  return A && B ? Math.hypot(A[0] - B[0], A[1] - B[1]) / 1000 : NaN;
}

// THE FIELDS OF A WORLD: the same rows off the world's aerodromes (a premises record's runways or
// world.aerodromes: `c` or x/z, len, the surface through 25_'s stripSurface). GATE CONTRACTS holds
// CONTRACT_FIELDS equal to this over Jolene's record.
// (G3240 NAMES) a row's name is fieldName's (01_names.js): the table's name for a field it names, else the record's own
function contractFieldsOf(aerodromes) {
  const out = {};
  for (const a of (aerodromes || [])) {
    if (!a || !a.id || a.kind === 'meadow') continue;
    const x = Array.isArray(a.c) ? a.c[0] : a.x, z = Array.isArray(a.c) ? a.c[1] : a.z;
    const S = typeof stripSurface === 'function' ? stripSurface(a) : null;
    const row = { id: a.id, name: typeof fieldName === 'function' ? fieldName(a.id, a.name) : (a.name || a.id), x: Math.round(x), z: Math.round(z), len: Math.round(a.len || 0),
                  surf: S ? S.key : (+a.surface === 4 ? 'water' : 'grass') };
    if (a.altiport) row.alti = true;
    // (G2665 NIGHT-OPS) lit at night: 25_'s rule (runwayLightStrips - a land strip; a water lane none); the record's
    // glideslope lights: a VASI, else a PAPI at either end
    const wet = row.surf === 'water';
    row.lit = typeof runwayLightStrips === 'function' ? runwayLightStrips([{ kind: a.kind || (wet ? 'water' : 'strip'), len: a.len, wid: a.wid || 1 }]).length > 0 : !wet;
    // (WS-138) the runway kit: a strip whose `kit.lights` is off (or 'auto' on an unlit class) is not lit; a record that never
    // says is lit as before - no field of today's takes or loses a night job. Its aids resolved ('auto', an APAPI is a PAPI)
    const KO = typeof runwayKitOf === 'function' && !wet ? runwayKitOf(a) : null;
    if (KO && !KO.lights) row.lit = false;
    const pp = KO ? KO.papi : Array.isArray(a.papi) ? a.papi : [];
    if (row.lit && pp.includes('vasi')) row.glide = 'vasi'; else if (row.lit && (pp.includes(true) || pp.includes('apapi'))) row.glide = 'papi';
    out[a.id] = row;
  }
  return out;
}

// ---- THE TEXT ----------------------------------------------------------------------------------------------
// a key's words with its {slots} filled; an unknown key reads as the key itself in brackets (visible, never a
// crash) and contractTextOk says so
function contractText(key, vars, text) {
  const T = text || CONTRACT_TEXT;
  const e = T[key];
  let s = e ? e.t : '[' + key + ']';
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? String(vars[k]) : m));
  return s;
}
const contractTextOk = (key, text) => typeof key === 'string' && !!(text || CONTRACT_TEXT)[key]
  && typeof (text || CONTRACT_TEXT)[key].t === 'string';
// the load as words: "40 kg of tools", "2 passengers", "drill rods (80 kg, the cabin cleared)"
function contractLoadWords(load, goodsWord, text) {
  const what = goodsWord ? contractText(goodsWord, null, text) : '';
  if (!load) return what;
  if (load.bulk) return contractText('load.bulk', { what, n: load.kg || 0 }, text);
  if (load.pax > 0 && !(load.kg > 0)) return load.pax === 1 ? contractText('load.pax1', null, text) : contractText('load.pax', { n: load.pax }, text);
  if (load.kg > 0) return contractText('load.kg', { n: load.kg, what }, text);
  return contractText('load.none', { what }, text);
}
// every key a record names (title, brief, a build's follow-up line, its criteria's labels, the goods word)
function contractKeys(rec) {
  const ks = [rec.title, rec.brief];
  if (rec.goods) ks.push(rec.goods);
  if (rec.shape && CONTRACT_THEN[rec.shape]) ks.push(CONTRACT_THEN[rec.shape]);
  for (const st of rec.stages || []) for (const s of st.subs || []) if (s.goods) ks.push(s.goods);
  if (rec.kind === 'build') ks.push(contractFollowKey(rec));
  const ch = rec.followUp && rec.followUp.changed && rec.followUp.changed[rec.followUp.changed.length - 1];
  if (ch) ks.push('follow.' + ch.how);
  for (const st of rec.stages || []) for (const s of st.subs || []) for (const c of s.crit || []) ks.push('crit.' + c.k);
  return ks;
}
const contractFollowKey = rec => 'ct.' + String(rec.base || rec.id).split('+')[0] + '.follow';
// a criterion as words (MAP's card): its label with the value (a strip by its name) and the load it is judged at
function contractCritWords(c, fields, text) {
  const F = fields || CONTRACT_FIELDS, K = CONTRACT_CRIT_KINDS[c.k] || CONTRACT_CRIT_NEXT[c.k] || {};
  const v = K.unit === 'strip' ? (F[c.v] ? F[c.v].name : fieldName(c.v))
    : K.unit === 'shell' ? ((typeof SHELLS !== 'undefined' && SHELLS[c.v] ? SHELLS[c.v].name : c.v) + (c.at && c.at.dims ? ' (' + 2 * c.at.dims.HW + ' x ' + 2 * c.at.dims.HD + ' m, eave ' + c.at.dims.EAVE + ' m)' : ''))
    : (c.v === true ? '' : c.v);
  let at = '';
  if (c.at && (c.at.pax || c.at.kg)) at = 'with ' + contractLoadWords({ kg: c.at.kg || 0, pax: c.at.pax || 0 }, 'goods.kit', text);
  return contractText('crit.' + c.k, { v, at }, text).replace(/\s+$/, '');
}
// a follow-up's change as words (GQ26): "and now: ...", or "<criterion>: more / less than before"
function contractFollowLine(rec, text) {
  const ch = rec && rec.followUp && rec.followUp.changed && rec.followUp.changed[rec.followUp.changed.length - 1];
  if (!ch) return '';
  const c = contractCrit(rec).find(x => x.k === ch.k);
  return contractText('follow.' + ch.how, { k: c ? contractCritWords(c, null, text) : ch.k }, text);
}

// ---- THE NORMALISER --------------------------------------------------------------------------------------
// Fills what is missing, carries what is present verbatim (unknown fields ride along: a newer game's field
// survives a round trip). Pure: returns a new object.
function contractNormalise(r) {
  const o = (r && typeof r === 'object') ? ctClone(r) : {};
  if (typeof o.id !== 'string') o.id = '';
  if (typeof o.provider !== 'string') o.provider = '';
  if (!CONTRACT_KINDS.includes(o.kind)) o.kind = 'contract';
  if (typeof o.title !== 'string') o.title = '';
  if (typeof o.brief !== 'string') o.brief = '';
  if (!Array.isArray(o.stages)) o.stages = [];
  o.stages = o.stages.map(st => {
    const S = (st && typeof st === 'object') ? st : {};
    S.subs = Array.isArray(S.subs) ? S.subs.map(s => {
      const u = (s && typeof s === 'object') ? s : {};
      if (u.load && typeof u.load === 'object') {
        u.load.kg = Math.max(0, +u.load.kg || 0);
        u.load.pax = Math.max(0, Math.round(+u.load.pax || 0));
        if (u.load.bulk == null) delete u.load.bulk;
        // (G2340 FREIGHT) a load's items ride along, each normalised (76_freight.js freightItem)
        if (u.load.items != null) {
          if (Array.isArray(u.load.items) && typeof freightItem === 'function') u.load.items = u.load.items.map(freightItem);
          else if (!Array.isArray(u.load.items)) delete u.load.items;
        }
      }
      if (u.crit != null && !Array.isArray(u.crit)) u.crit = [];
      return u;
    }) : [];
    return S;
  });
  if (!o.pay || typeof o.pay !== 'object') o.pay = { base: 0 };
  if (typeof o.pay.base !== 'number' || !isFinite(o.pay.base)) o.pay.base = 0;
  if (!o.rep || typeof o.rep !== 'object') o.rep = { provider: o.provider, gain: 0 };
  if (typeof o.rep.provider !== 'string') o.rep.provider = o.provider;
  if (typeof o.rep.gain !== 'number' || !isFinite(o.rep.gain)) o.rep.gain = 0;
  if (o.needs != null && typeof o.needs !== 'object') delete o.needs;
  if (o.needs) {
    if (!Array.isArray(o.needs.after)) o.needs.after = [];
    if (typeof o.needs.rep !== 'number' || !isFinite(o.needs.rep)) o.needs.rep = 0;
  }
  if (o.repeat == null) o.repeat = o.kind === 'job' ? { every: CONTRACT_GEN.refreshEvery } : false;
  if (o.kind === 'build') {
    if (!o.followUp || typeof o.followUp !== 'object') o.followUp = {};
    if (!Array.isArray(o.followUp.changed)) o.followUp.changed = [];
    if (!Array.isArray(o.followUp.prefer)) o.followUp.prefer = [];
    if (!Array.isArray(o.followUp.add)) o.followUp.add = [];
    if (typeof o.followUp.n !== 'number') o.followUp.n = o.followUp.changed.length;
  }
  return o;
}

// ---- THE VALIDATOR -----------------------------------------------------------------------------------------
// -> [ 'reason', ... ] (empty = valid). opts.text: the text table; opts.fields; opts.ids: the ids `after` may name
// (MISSIONS-P0) opts.mission: a pack's record, which may also name CONTRACT_CRIT_NEXT's kinds
function contractCritWhy(c, opts) {
  const K = c && (CONTRACT_CRIT_KINDS[c.k] || (opts && opts.mission && CONTRACT_CRIT_NEXT[c.k]));
  if (!K) return 'unknown criterion kind ' + (c && c.k);
  if (!K.op.includes(c.op)) return c.k + ': operator ' + c.op + ' not one of ' + K.op.join(' ');
  if (K.unit === 'strip') { if (!ctField(c.v)) return c.k + ': no field ' + c.v; }
  else if (K.unit === 'shell') { if (typeof SHELLS === 'undefined' || !SHELLS[c.v]) return c.k + ': no shed shell ' + c.v + ' (26_hangar_fit.js SHELLS)'; }
  else if (K.values) { if (!K.values.includes(c.v)) return c.k + ': ' + c.v + ' not one of ' + K.values.join(' '); }
  else if (typeof c.v !== 'number' || !isFinite(c.v) || c.v < K.band[0] || c.v > K.band[1])
    return c.k + ': ' + c.v + ' outside ' + K.band[0] + '..' + K.band[1] + ' ' + K.unit;
  if (c.at != null) {
    if (typeof c.at !== 'object') return c.k + ': `at` is not an object';
    for (const a of Object.keys(c.at)) if (!(K.at || []).includes(a)) return c.k + ': `at.' + a + '` not a condition of this kind';
    const D = c.at.dims;
    if (D != null && (!D || typeof D !== 'object' || ['HW', 'HD', 'EAVE'].some(k => !(typeof D[k] === 'number' && D[k] > 0 && D[k] <= 60))))
      return c.k + ': at.dims is the shed\'s { HW, HD, EAVE } (half-width, half-depth, eave: m, 0-60)';
  }
  return '';
}
function contractConfigWord(s) {
  const t = ' ' + String(s || '').toLowerCase().replace(/[^a-z0-9-]+/g, ' ') + ' ';
  for (const w of CONTRACT_CONFIG_WORDS) if (t.includes(' ' + w + ' ')) return w;
  return '';
}
function contractValidate(rec, opts) {
  opts = opts || {};
  const T = opts.text || CONTRACT_TEXT, F = opts.fields || CONTRACT_FIELDS;
  const why = [];
  const r = rec || {};
  const id = r.id || '(no id)';
  if (typeof r.id !== 'string' || !r.id) why.push(id + ': no id');
  if (!CONTRACT_KINDS.includes(r.kind)) why.push(id + ': kind ' + r.kind + ' is not one of ' + CONTRACT_KINDS.join(' '));
  const PV = opts.providers || CONTRACT_PROVIDERS;                 // (STORY-REVAMP: + the pack's own clients, 73b)
  if (!PV[r.provider]) why.push(id + ': no provider ' + r.provider);
  for (const k of ['title', 'brief']) if (!contractTextOk(r[k], T)) why.push(id + ': ' + k + ' key ' + r[k] + ' does not resolve');
  if (!Array.isArray(r.stages) || !r.stages.length) why.push(id + ': no stages');
  (r.stages || []).forEach((st, i) => {
    if (!st || !Array.isArray(st.subs) || !st.subs.length) { why.push(id + ': stage ' + i + ' has no subs'); return; }
    st.subs.forEach((s, j) => {
      const at = id + ' ' + i + '.' + j;
      if (!CONTRACT_DO.includes(s.do) && !(opts.mission && CONTRACT_DO_NEXT.includes(s.do))) { why.push(at + ': do ' + s.do + ' is not one of ' + CONTRACT_DO.join(' ')); return; }
      for (const f of ['from', 'to', 'at']) if (s[f] != null && !F[s[f]]) why.push(at + ': no field ' + s[f]);
      if ((s.do === 'carry' || s.do === 'fly') && (!(s.to || (opts.mission && s.place)) || (s.do === 'carry' && !s.from))) why.push(at + ': ' + s.do + ' needs from and to');
      if (s.goods != null && !contractTextOk(s.goods, T)) why.push(at + ': goods key ' + s.goods + ' does not resolve');
      if ((s.do === 'land' || s.do === 'deliver') && !s.to) why.push(at + ': ' + s.do + ' needs to');
      if (s.do === 'survey' && (!s.at || !s.from)) why.push(at + ': survey needs at and from');
      if (s.do === 'carry') {
        const L = s.load;
        if (!L || !(L.kg >= 0) || !(L.pax >= 0) || !(L.kg > 0 || L.pax > 0)) why.push(at + ': carry needs a load (kg or pax)');
        // (G2340 FREIGHT) items, when the load has them: known kinds, three dims, and they ARE the load's kilos
        if (L && L.items != null) {
          if (!Array.isArray(L.items)) why.push(at + ': load.items is not a list');
          else {
            if (L.items.some(it => !it || !(typeof FREIGHT_KINDS === 'undefined' || FREIGHT_KINDS[it.kind]) || !Array.isArray(it.dims) || it.dims.length !== 3 || !it.dims.every(v => v > 0)))
              why.push(at + ': an item with an unknown kind or no dims');
            const sum = L.items.reduce((a, it) => a + (+(it && it.kg) || 0), 0);
            if (Math.abs(sum - (L.kg || 0)) > 0.01) why.push(at + ': the items weigh ' + sum + ' kg, the load is ' + L.kg + ' kg');
          }
        }
      }
      if (s.crit != null) {
        if (r.kind !== 'build') why.push(at + ': criteria on a ' + r.kind + ' (build contracts only)');
        for (const c of s.crit) { const w = contractCritWhy(c, opts); if (w) why.push(at + ': ' + w); }
      }
      if ((s.do === 'deliver' || s.do === 'accept') && r.kind !== 'build') why.push(at + ': ' + s.do + ' on a ' + r.kind);
      if (s.when != null) { const ww = contractWhenWhy(s.when); if (ww) why.push(at + ': ' + ww); }
      if (s.medals != null) {
        if (r.kind !== 'challenge' || s.do !== 'fly') why.push(at + ': medals on a non-challenge');
        else if (!s.medals.length || s.medals.some(m => !['gold', 'silver', 'bronze'].includes(m.medal) || !(m.le > 0)))
          why.push(at + ': a medal is {medal: gold|silver|bronze, le: seconds}');
      }
    });
  });
  if (r.kind === 'build') {
    const crit = contractCrit(r);
    if (!crit.length) why.push(id + ': a build contract with no criteria');
    if (!(r.stages || []).some(st => (st.subs || []).some(s => s.do === 'deliver'))) why.push(id + ': a build contract with no delivery');
    if (!r.followUp || !Array.isArray(r.followUp.changed)) why.push(id + ': a build contract with no followUp');
    if (!contractTextOk(contractFollowKey(r), T)) why.push(id + ': follow-up key ' + contractFollowKey(r) + ' does not resolve');
    const seen = {};
    for (const c of crit) { if (seen[c.k]) why.push(id + ': criterion ' + c.k + ' named twice'); seen[c.k] = 1; }
    // (g1) never a configuration: the criteria, and the words the client says
    for (const c of crit) { const w = contractConfigWord(JSON.stringify(c)); if (w) why.push(id + ': criterion ' + c.k + ' names a configuration (' + w + ')'); }
    // (MISSIONS-P0, the user 25 Oct: "If I wanted 2 engines, I would be upset with 1 only") a pack's order that states
    // its configuration as PREFERENCES (`prefs`, each bonus | mandatory) may say it in its words; the criteria never do
    const prefs = opts.mission && Array.isArray(r.prefs) && r.prefs.length > 0;
    for (const k of (prefs ? [] : [r.title, r.brief, contractFollowKey(r)])) {
      const w = T[k] && contractConfigWord(T[k].t);
      if (w) why.push(id + ': ' + k + ' names a configuration (' + w + ')');
    }
    for (const c of crit) if (!contractTextOk('crit.' + c.k, T)) why.push(id + ': no label crit.' + c.k);
  }
  if (!r.pay || typeof r.pay.base !== 'number' || !isFinite(r.pay.base) || r.pay.base < 0) why.push(id + ': pay.base must be >= 0');
  for (const b of ((r.pay && r.pay.bonus) || [])) {
    if (b.crit === 'medal') { if (!['gold', 'silver', 'bronze'].includes(b.by)) why.push(id + ': a medal bonus by ' + b.by); }
    else if (!contractCrit(r).some(c => c.k === b.crit)) why.push(id + ': a bonus on ' + b.crit + ', which is not a criterion');
    if (!(b.pct > 0)) why.push(id + ': a bonus with no pct');
  }
  if (!r.rep || !PV[r.rep.provider] || !(r.rep.gain >= 0)) why.push(id + ': rep {provider, gain >= 0}');
  if (r.unlock != null) {
    const m = /^(\w+):(\d+)$/.exec((r.unlock && r.unlock.stage) || '');
    if (!m || !CONTRACT_TRACKS[m[1]] || +m[2] < 1 || +m[2] > CONTRACT_TRACKS[m[1]].max) why.push(id + ': unlock ' + JSON.stringify(r.unlock) + ' is not <track>:<1..max>');
  }
  if (r.needs != null) {
    if (r.needs.after != null && !Array.isArray(r.needs.after)) why.push(id + ': needs.after is not a list');
    for (const a of ((r.needs && r.needs.after) || [])) if (opts.ids && !opts.ids.includes(a)) why.push(id + ': needs.after names ' + a + ', which does not exist');
  }
  return why;
}

// every criterion of a record, in stage / sub order
function contractCrit(rec) {
  const out = [];
  for (const st of (rec && rec.stages) || []) for (const s of st.subs || []) for (const c of s.crit || []) out.push(c);
  return out;
}

// ---- WHAT THE CERTIFICATE CAN SAY (G2320, §R's follow-up to ACCEPT) ------------------------------------------
// The structural certificate is the NORMAL category only (65_gen_loadtest.js: +3.8 g limit, 5.7 g ultimate for every
// certified build): a criterion asking a stronger ultimate (the aerobatic box, "+6 g") is unwinnable until the
// certificate takes a category. Such a contract is HELD OUT: never offered (74_career.js careerOfferIds), so never
// accepted. It stays in the data, ready for the day the certificate can answer it.
const contractCertUlt = () => (typeof GEN_LOAD_ULT === 'number' ? GEN_LOAD_ULT : 5.7);
function contractCertifiable(rec) {
  const ult = contractCertUlt();
  return !contractCrit(rec).some(c => c.k === 'ultimateG' && typeof c.v === 'number' && c.v > ult + 1e-9);
}

// (G2665 NIGHT-OPS) A NIGHT CONTRACT NO VALIDATED DESIGN CAN FLY is held out the same way (74_ careerOfferIds: the
// stretcher case, until a door takes the 2.0 m stretcher) - the ✗ stays the hard no-no of the player's own fleet only
const contractFlyable = (rec, fields) => contractDoers(contractSubsOf(rec).filter(s => s.do !== 'deliver' && s.do !== 'accept'), fields).length > 0;

// (MISSIONS-P0/P1/P2) CAN THIS RUNTIME RUN THIS RECORD AS WRITTEN? '' yes, else why not. A pack's mission rides into a
// contract record with its new fields (73b_missions.js missionToContract); those not judged yet keep it OUT of the career
// (73b missionPackInstall) until their phase lands - never a mission that cannot be completed, or one completed against
// rules it does not apply. Presentation rides along freely: the client, the speakers (say), the done line, the
// passengers' names (load.who), a step's id, the embedded route and the pack's tree.
//   RUNS (73c_mission_run.js): rules, timers, startFrom, prefs, delivery; photo / pass / fly to a point, a gate, a ring
//           (the in-flight tracker), park on a spot, wait (require.waitMin), talk; a leg's steps in order seq, any or
//           choose:N; (P3) embark / disembark, require.maxMin / depart, a site served by a strip (`field`), an onDone
//           that speaks, pays or moves a site; the new criteria ACCEPT answers (72_accept.js ACCEPT_KINDS)
//   WAITS:  legs in an order other than seq, a site with no strip to serve it, a criterion ACCEPT does not answer
//           (ldgDistM, cargoL)
const CONTRACT_RUNTIME_PENDING = [];
const CONTRACT_RUNTIME_WAITS = [];
const CONTRACT_ONDONE = ['say', 'pay', 'site', 'gives'];
function contractRuntimeOk(rec) {
  const r = rec || {};
  for (const k of CONTRACT_RUNTIME_PENDING) if (r[k] != null && !(Array.isArray(r[k]) && !r[k].length)) return k + ': no runtime yet';
  if (typeof missionStepOnStop !== 'function' && ['rules', 'timers', 'startFrom', 'prefs'].some(k => r[k] != null)) return 'no mission runtime (73c_mission_run.js)';
  if (r.order != null && r.order !== 'seq') return 'legs in order ' + r.order + ' (no runtime yet)';
  for (const st of r.stages || []) {
    if (st.order != null && !/^(any|seq|choose:\d+)$/.test(st.order)) return 'steps in order ' + st.order + ' (no runtime yet)';
    for (const s of st.subs || []) {
      if (!CONTRACT_DO.includes(s.do) && !CONTRACT_DO_NEXT.includes(s.do)) return 'do ' + s.do + ' (no runtime yet)';
      if (CONTRACT_DO_NEXT.includes(s.do) && typeof missionStepOnStop !== 'function') return 'do ' + s.do + ' (no mission runtime)';
      if (s.place != null && s.place.site != null && !s.to && !s.at) return s.do + ' at a site no strip serves (no runtime yet)';
      for (const k of CONTRACT_RUNTIME_WAITS) if (s[k] != null) return s.do + ': ' + k + ' (no runtime yet)';
      if (s.require != null && Object.keys(s.require).some(k => !['waitMin', 'maxMin', 'depart'].includes(k))) return s.do + ': require.' + Object.keys(s.require).join(', ') + ' (no runtime yet)';
      if (s.onDone != null && Object.keys(s.onDone).some(k => !CONTRACT_ONDONE.includes(k))) return s.do + ': onDone.' + Object.keys(s.onDone).filter(k => !CONTRACT_ONDONE.includes(k)).join(', ') + ' (no runtime yet)';
      for (const c of s.crit || []) if (!CONTRACT_CRIT_KINDS[c.k] && !(typeof ACCEPT_KINDS !== 'undefined' && ACCEPT_KINDS[c.k])) return 'criterion ' + c.k + ' (ACCEPT does not judge it yet)';
    }
  }
  if (r.onDone != null && Object.keys(r.onDone).some(k => !CONTRACT_ONDONE.includes(k))) return 'onDone.' + Object.keys(r.onDone).filter(k => !CONTRACT_ONDONE.includes(k)).join(', ') + ' (no runtime yet)';
  return '';
}

// ---- THE AUTHORED CONTRACTS (the arcs, the standalone builds and the night work, normalised, by id) ---------------
function contractAuthored() {
  const out = {};
  for (const p of Object.keys(CONTRACT_PROVIDERS)) {
    const P = CONTRACT_PROVIDERS[p];
    for (const r of P.arc.concat(P.builds || [], P.night || [])) out[r.id] = contractNormalise(r);
  }
  return out;
}

// ---- WHAT A VALIDATED DESIGN CAN DO (az: physical gates only) ------------------------------------------------
// the gear on a field: floats on water only, wheels anywhere but water (25_'s stripAllows; GATE CONTRACTS
// holds this to it on every field x gear)
function contractGearOk(gear, f) {
  if (!f) return false;
  if (gear === 'amphibian') return true;
  if (gear === 'floats') return ctWet(f);
  if (gear === 'skis') return f.surf === 'snow' || f.surf === 'grass';
  return !ctWet(f);
}
// the loaded take-off distance on a field (the certificate's toM, (W/W0)^2, the surface's factor)
function contractTakeoffM(design, loadKg, f) {
  const W0 = design.massKg, W = W0 + Math.max(0, loadKg || 0);
  return design.toM * (W / W0) * (W / W0) * ((f && CONTRACT_FIT.surf[f.surf]) || 1.2) * (f && f.alti ? CONTRACT_FIT.altiK : 1);
}
const ctCapKg = D => Math.max(0, D.seats - 1) * CONTRACT_FIT.occKg + (D.bagKg || 0);
// one sub, one design -> { ok, why }
function contractSubFit(D, s, fields) {
  const F = fields || CONTRACT_FIELDS;
  const no = why => ({ ok: false, why: D.label + ': ' + why });
  const ends = [];
  let kg = 0, km = 0;
  if (s.do === 'carry') {
    const L = s.load || {};
    kg = (L.kg || 0) + (L.pax || 0) * CONTRACT_FIT.occKg;
    if ((L.pax || 0) > D.seats - 1) return no((L.pax || 0) + ' passengers, ' + (D.seats - 1) + ' seats beside the pilot');
    if (kg > ctCapKg(D)) return no(kg + ' kg aboard, the cabin takes ' + ctCapKg(D) + ' kg');
    if (L.bulk && D.seats < CONTRACT_FIT.bulkSeats) return no('a bulk load needs a cabin of ' + CONTRACT_FIT.bulkSeats + ' seats cleared');
    // (G2340 FREIGHT) THE VOLUME: a load's items pass a door of this design and pack in its hold with the
    // passengers seated (the empty seats out if need be: the player's call) - the card measured off its mesh
    if (Array.isArray(L.items) && L.items.length && typeof freightFits === 'function') {
      const card = freightCardOf(D);
      if (card) { const v = freightFits(card, L.items, { pax: L.pax || 0 }); if (!v.ok) return no(v.why); }
    }
    ends.push(s.from, s.to); km = contractKm(s.from, s.to, F);
  } else if (s.do === 'fly') { if (s.from) ends.push(s.from); ends.push(s.to); km = s.from ? contractKm(s.from, s.to, F) : 0; }
  else if (s.do === 'land') { ends.push(s.to); }
  else if (s.do === 'survey') { ends.push(s.from); km = 2 * contractKm(s.from, s.at, F); }
  else return { ok: true, why: '' };   // deliver / accept: the delivered design is judged by ACCEPT, not here
  for (const e of ends) {
    const f = F[e];
    if (!f) return no('no field ' + e);
    if (!contractGearOk(D.gear, f)) return no(D.gear + ' cannot use ' + f.name + ' (' + f.surf + ')');
    const run = contractTakeoffM(D, kg, f);
    if (run > f.len) return no('take-off ' + Math.round(run) + ' m with ' + kg + ' kg, ' + f.name + ' is ' + f.len + ' m');
  }
  if (km > D.rangeKm * CONTRACT_FIT.rangeUse) return no(km.toFixed(1) + ' km, the range allows ' + Math.round(D.rangeKm * CONTRACT_FIT.rangeUse));
  return { ok: true, why: '' };
}
// a list of subs (a stage, or a whole job) by ONE design
function contractCanDo(D, subs, fields) {
  for (const s of subs) { const r = contractSubFit(D, s, fields); if (!r.ok) return r; }
  return { ok: true, why: '' };
}
// the validated designs that can fly these subs -> [id]
function contractDoers(subs, fields, designs) {
  const DS = designs || CONTRACT_DESIGNS;
  return Object.keys(DS).filter(k => contractCanDo(DS[k], subs, fields).ok);
}
const contractSubsOf = rec => [].concat(...((rec && rec.stages) || []).map(st => st.subs || []));
const ctFlying = s => s.do !== 'deliver' && s.do !== 'accept';

// ---- THE JOB CLASSES (az: every class has a doer, no design does every class) ---------------------------------
const CONTRACT_JOB_CLASSES = {
  water:    { test: (subs, F) => subs.some(s => ['from', 'to', 'at'].some(k => s[k] && ctWet(F[s[k]]) && !(k === 'at' && s.do === 'survey'))) },
  short:    { test: (subs, F) => subs.some(s => ['from', 'to'].some(k => s[k] && F[s[k]] && !ctWet(F[s[k]]) && F[s[k]].len <= 300)) },
  altiport: { test: (subs, F) => subs.some(s => ['from', 'to'].some(k => s[k] && F[s[k]] && F[s[k]].alti)) },
  group:    { test: subs => subs.some(s => s.load && s.load.pax >= 2) },
  heavy:    { test: subs => subs.some(s => s.load && (s.load.kg || 0) + (s.load.pax || 0) * CONTRACT_FIT.occKg >= 120) },
  bulk:     { test: subs => subs.some(s => s.load && s.load.bulk) },
  survey:   { test: subs => subs.some(s => s.do === 'survey') },
};
function contractClasses(rec, fields) {
  const F = fields || CONTRACT_FIELDS, subs = contractSubsOf(rec);
  return Object.keys(CONTRACT_JOB_CLASSES).filter(k => CONTRACT_JOB_CLASSES[k].test(subs, F));
}

// ---- THE PAY (G-COST: the job's, never the aeroplane's) ----------------------------------------------------
// -> { base, perKm, km, factor, surface, chain, cond, night, dark, total }. Reads the record and the fields. Nothing else.
function contractPay(rec, fields) {
  const F = fields || CONTRACT_FIELDS, P = CONTRACT_PAY;
  const prov = CONTRACT_PROVIDERS[rec.provider];
  let km = 0, factor = 0, legs = 0, cond = false, night = false;
  const NT = rec.night && typeof rec.night === 'object' ? rec.night : null;
  const touched = {};
  // (G2430) each stage is a leg: its km x (1 + its own load's factor)
  for (const st of rec.stages || []) {
    let skm = 0, kg = 0, pax = 0, bulk = false;
    for (const s of st.subs || []) {
      if (s.do === 'carry' || (s.do === 'fly' && s.from)) skm += s.to || !s.place ? contractKm(s.from, s.to, F) : contractPlaceKm(s.from, s.place, F);
      if (s.do === 'survey') skm += 2 * contractKm(s.from, s.at, F);
      for (const k of ['from', 'to']) if (s[k]) touched[s[k]] = 1;
      if (s.load) { kg = Math.max(kg, s.load.kg || 0); pax = Math.max(pax, s.load.pax || 0); bulk = bulk || !!s.load.bulk; }
      if (s.when) { cond = true; if (contractWhenNight(s.when, NT ? NT.duskH : null, NT ? NT.dawnH : null)) night = true; }
    }
    const f = kg / P.kgUnit + pax * P.paxF + (bulk ? P.bulkF : 0);
    km += skm; factor = Math.max(factor, f); legs += skm * (1 + f);
  }
  // PRICE-CAL: every money term at today's prices (76_economy econPayScale: the pay rides the reference Cub's ledger)
  const PS = typeof econPayScale === 'function' ? econPayScale() : 1;
  let surface = 0;
  for (const id of Object.keys(touched)) {
    const f = F[id];
    if (!f) continue;
    if (ctWet(f)) surface += P.surf.water * PS;
    else if (f.len <= P.shortM) surface += P.surf.short * PS;
    if (f.surf === 'snow') surface += P.surf.snow * PS;
    if (f.alti) surface += P.surf.altiport * PS;
  }
  // (the scaled base rounded to the pay's unit, as the unscaled bases were whole: a medal's x2 stays exact)
  const base = Math.round((rec.kind === 'job' ? ((prov && prov.base) || 0) * P.baseF : contractStoryBase(rec)) * PS / P.round) * P.round;
  const perKm = rec.kind === 'job' ? P.perKm * PS : 0;
  const legPay = perKm * legs;
  const chain = rec.kind === 'job' ? legPay * P.chainPct / 100 * Math.max(0, contractDests(rec) - 1) : 0;
  const rest = base + legPay + chain + (rec.kind === 'job' ? surface : 0);
  const condAdd = cond ? rest * P.condPct / 100 : 0;
  const nightAdd = night ? rest * P.nightPct / 100 : 0;
  const darkAdd = night && NT && NT.dark ? rest * P.darkPct / 100 : 0;
  let total = Math.round((rest + condAdd + nightAdd + darkAdd) / P.round) * P.round;
  // G2260 (ECONOMY, GQ6): the Trust's loan job pays what it was offered at (76_ econLoanJob), not a job's rate
  // (CERT-GATES) and the shady job its risk money (76_ econShadyJob: ECON_SHADY.payX the board's pay for the same record)
  if ((rec.loan || rec.shady) && rec.pay && typeof rec.pay.total === 'number' && isFinite(rec.pay.total)) total = rec.pay.total;
  return { base, perKm, km: +km.toFixed(2), factor: +factor.toFixed(3), surface: rec.kind === 'job' ? surface : 0,
           chain: Math.round(chain), cond: Math.round(condAdd), night: Math.round(nightAdd), dark: Math.round(darkAdd), total };
}

// ---- THE ROUTES (G2430 CONTRACT-ROUTES, §R.3: two destinations or more, not everything from Jolene AFB) ----------
// THE ISLAND'S JOB FIELDS: every provider's `fields`, in provider order, each once - 72_'s one table to edit (a new
// site named there joins the jobs; one named in no provider's list joins none)
function contractSites(fields) {
  const F = fields || CONTRACT_FIELDS, out = [];
  for (const p of Object.keys(CONTRACT_PROVIDERS)) for (const f of CONTRACT_PROVIDERS[p].fields || []) if (F[f] && !out.includes(f)) out.push(f);
  return out;
}
// a template's pool -> [field id]: 'own' (the provider's fields), 'away' (the job fields not its own), 'all', [ids]
function ctPool(P, pool, F) {
  if (Array.isArray(pool)) return pool.filter(f => F[f]);
  const own = (P.fields || []).filter(f => F[f]);
  if (pool === 'own') return own;
  const sites = contractSites(F);
  return pool === 'away' ? sites.filter(f => !own.includes(f)) : sites;
}
// THE STOPS a record sends the aeroplane to, in order -> [{ at, what: pick|depart|drop|over|land, stage }]. A stage's
// pickups (its departure) come first, then its drops / overflights / landings as written (a stage's subs are in any
// order: this is one order that does them); the same field twice in a row is ONE stop (the chain's hinge: the load
// dropped at B and the next one taken on at B). The positioning flight to the first stop is not a stop: the job
// starts where its first load waits.
function contractStops(rec) {
  const out = [], rank = { pick: 0, depart: 0, land: 1, over: 2, drop: 2 };
  const put = (at, what, stage) => {
    if (!at) return;
    const last = out[out.length - 1];
    if (last && last.at === at) { if (rank[what] > rank[last.what]) last.what = what; return; }
    out.push({ at, what, stage });
  };
  ((rec && rec.stages) || []).forEach((st, i) => {
    const subs = st.subs || [], seen = [];
    for (const s of subs) {
      const f = (s.do === 'carry' || s.do === 'survey' || s.do === 'fly') ? s.from : null;
      if (f && !seen.includes(f)) { seen.push(f); put(f, s.do === 'carry' ? 'pick' : 'depart', i); }
    }
    for (const s of subs) {
      if (s.do === 'carry') put(s.to, 'drop', i);
      else if (s.do === 'survey') put(s.at, 'over', i);
      else if (s.do === 'fly' || s.do === 'land' || s.do === 'deliver') put(s.to, 'land', i);
    }
  });
  return out;
}
// THE DESTINATIONS: the stops after the first, a plain landing back where the job began not counted (a survey's
// "and back to the dock" is the way home; a backhaul's load delivered there IS a destination)
function contractDests(rec) {
  const S = contractStops(rec);
  return S.slice(1).filter(x => !(x.what === 'land' && x.at === S[0].at)).length;
}
const CONTRACT_SHAPES = { carry: ['p2p', 'back', 'onward', 'milk'], survey: ['loop', 'pair', 'transit'] };
// a shape's {then} text key (the brief's next leg; p2p has none)
const CONTRACT_THEN = { back: 'job.then.back', onward: 'job.then.onward', milk: 'job.then.milk',
                        loop: 'job.then.loop', pair: 'job.then.pair', transit: 'job.then.transit' };
// a route of a shape -> its stages' subs. A carry route is [A, B] (p2p), [A, B, A] (back) or [A, B, C]; L1 / L2 the
// two legs' loads (L2: the second leg's, null on a one-leg job); g2 the second leg's goods word when it differs
function ctCarryStages(shape, r, L1, L2, g2) {
  const leg = (from, to, load, goods) => Object.assign({ do: 'carry', from, to, load }, goods ? { goods } : {});
  if (shape === 'p2p') return [[leg(r[0], r[1], L1)]];
  return [[leg(r[0], r[1], L1)], [leg(r[1], r[2], L2, g2)]];
}
// a survey route: loop [A, X], pair [A, X, Y] (over both, back to A), transit [A, X, B] (over X, land at B)
function ctSurveyStages(shape, r) {
  if (shape === 'pair') return [[{ do: 'survey', from: r[0], at: r[1] }, { do: 'survey', from: r[0], at: r[2] }], [{ do: 'land', to: r[0] }]];
  return [[{ do: 'survey', from: r[0], at: r[1] }], [{ do: 'land', to: shape === 'transit' ? r[2] : r[0] }]];
}
const ctGoods = (P, id) => P.goods.find(g => g.id === id) || { kind: 'none' };
const ctFloor = G => ({ kg: G.kind === 'kg' || G.kind === 'bulk' ? G.kg[0] : 0, pax: G.kind === 'pax' ? G.pax[0] : 0 });
// THE ROUTES a template may draw in a shape: every route of the shape among its pools, no leg from a field to
// itself, no stop twice in a row, that ONE validated design flies end to end at the goods' floor (the ✗ rule: never
// a wheels / water mix no single aeroplane can do). In pool order (deterministic); memoised per fields table.
const ctRouteMemo = new WeakMap();
function ctRoutes(P, tpl, shape, F) {
  let m = ctRouteMemo.get(F);
  if (!m) ctRouteMemo.set(F, m = new Map());
  const key = P.id + '|' + tpl.id + '|' + shape;
  if (m.has(key)) return m.get(key);
  const raw = [];
  let subsOf;
  if (tpl.survey) {
    const S = tpl.survey, A = ctPool(P, S.from || 'own', F), X = ctPool(P, S.at || 'all', F), B = ctPool(P, S.to || 'own', F);
    for (const a of A) X.forEach((x, xi) => {
      if (x === a) return;
      if (shape === 'loop') raw.push([a, x]);
      else if (shape === 'pair') { for (const y of X.slice(xi + 1)) if (y !== a) raw.push([a, x, y]); }
      else if (shape === 'transit') { for (const b of B) if (b !== a && b !== x) raw.push([a, x, b]); }
    });
    subsOf = r => [].concat(...ctSurveyStages(shape, r));
  } else {
    const A = ctPool(P, tpl.from || 'own', F), B = ctPool(P, tpl.to || 'all', F), C = ctPool(P, tpl.on || 'all', F);
    for (const a of A) for (const b of B) {
      if (a === b) continue;
      if (shape === 'p2p') raw.push([a, b]);
      else if (shape === 'back') raw.push([a, b, a]);
      else for (const c of C) if (c !== a && c !== b) raw.push([a, b, c]);
    }
    const G = ctGoods(P, tpl.goods), G2 = tpl.back ? ctGoods(P, tpl.back) : G;
    subsOf = r => [].concat(...ctCarryStages(shape, r, ctFloor(G), ctFloor(shape === 'milk' ? G : G2)));
  }
  const out = raw.filter(r => contractDoers(subsOf(r), F).length > 0);
  m.set(key, out);
  return out;
}
// a load drawn from goods G (the reputation's share of its range); its items (FREIGHT: the goods gain dims). `tag`
// prefixes the item ids of a second, separate load (a backhaul of the same goods is other crates, not the same ones)
function ctLoadOf(rng, G, frac) {
  const L = { kg: 0, pax: 0 };
  if (G.kind === 'pax') L.pax = ctDraw(rng, G.pax[0], G.pax[1], frac, 1);
  else if (G.kind === 'kg' || G.kind === 'bulk') L.kg = ctDraw(rng, G.kg[0], G.kg[1], frac, 5);
  if (G.kind === 'bulk') L.bulk = G.id;
  return L;
}
function ctItemsOf(L, G, tag) {
  if (L.kg > 0 && typeof freightItems === 'function') {
    L.items = freightItems(L, G.word);
    if (tag) L.items = L.items.map(it => Object.assign(it, { id: tag + it.id }));
  } else delete L.items;
  return L;
}
// a load shrunk one step toward the goods' floor (a passenger dropped, else the kilos halved); false at the floor
function ctShrink(L, G) {
  if (L.pax > (G.pax ? G.pax[0] : 0)) { L.pax--; return true; }
  const lo = G.kg ? G.kg[0] : 0;
  if (L.kg > lo) { L.kg = Math.max(lo, Math.round(L.kg / 2 / 5) * 5); return true; }
  return false;
}
// THE MILK RUN'S SECOND LEG: part of the first leg's load goes on (the later half of its items, or all but one of its
// passengers); null when the load does not split (one item, one passenger)
function ctMilkPart(L1) {
  if (L1.pax >= 2) return { kg: 0, pax: L1.pax - 1 };
  if (Array.isArray(L1.items) && L1.items.length >= 2) {
    const items = ctClone(L1.items.slice(Math.ceil(L1.items.length / 2)));
    const L = { kg: freightKg(items), pax: 0, items };
    if (L1.bulk) L.bulk = L1.bulk;
    return L;
  }
  return null;
}

// ---- THE JOB GENERATOR (seeded, deterministic, order-independent) ------------------------------------------
// A job is f(seed, provider, epoch, index) and NOTHING else (the provider's reputation scales its load: a
// value of the career that changes only when the completed count does). Its id says so: job:<prov>:<epoch>:<i>,
// so a job is regenerated from its id (contractJobById) — no job is stored until it is accepted.
// (G2430) A draw: the template (its weight), the condition, the SHAPE (its weight, among the shapes the template
// has a flyable route in), the ROUTE (uniform among ctRoutes), then the loads, leg by leg; shrunk until one
// validated design flies the whole chain, else redrawn. The record says its shape (`shape`); a second leg of other
// goods names them (`sub.goods`).
// (G2665 NIGHT-OPS) opts.sky: the offer's sky (contractSky: its date's dusk / dawn / moon / overcast) the night work is
// drawn under; undefined: the game's first day (CONTRACT_NIGHT.sky0); null: no night work at all
function contractEpoch(done) { return Math.floor(Math.max(0, done || 0) / CONTRACT_GEN.refreshEvery); }
function ctPick(rng, list, w) {
  if (!w) return list[Math.floor(rng() * list.length) % list.length];
  const tot = list.reduce((a, x) => a + (w(x) || 0), 0);
  let r = rng() * tot;
  for (const x of list) { r -= (w(x) || 0); if (r < 0) return x; }
  return list[list.length - 1];
}
function ctDraw(rng, lo, hi, frac, round) {
  const top = lo + (hi - lo) * Math.min(1, frac);
  const v = lo + (top - lo) * rng();
  return Math.max(lo, Math.round(v / round) * round);
}
function contractJob(seed, providerId, epoch, i, opts) {
  opts = opts || {};
  const P = CONTRACT_PROVIDERS[providerId];
  if (!P || !P.jobs || !P.jobs.length) return null;
  const F = opts.fields || CONTRACT_FIELDS;
  const rep = Math.max(0, Math.min(CONTRACT_GEN.repMax, +opts.rep || 0));
  const frac = CONTRACT_GEN.repLoad[0] + CONTRACT_GEN.repLoad[1] * rep / CONTRACT_GEN.repMax;
  const id = 'job:' + providerId + ':' + epoch + ':' + i;
  for (let t = 0; t < CONTRACT_GEN.tries; t++) {
    const rng = contractRng(seed + '|' + id + '|' + t);
    const tpl = ctPick(rng, P.jobs, x => x.w || 1);
    const G = ctGoods(P, tpl.goods);
    const cond = rng() < CONTRACT_GEN.condP;
    const W = tpl.shapes || { p2p: 1 };
    const shapes = Object.keys(W).filter(k => W[k] > 0 && ctRoutes(P, tpl, k, F).length);
    if (!shapes.length) continue;
    let shape = ctPick(rng, shapes, k => W[k]);
    const route = ctPick(rng, ctRoutes(P, tpl, shape, F));
    let subs, g2 = null;
    if (tpl.survey) subs = ctSurveyStages(shape, route);
    else {
      const G2 = shape === 'milk' ? G : (tpl.back ? ctGoods(P, tpl.back) : G);
      if (G2 !== G) g2 = G2.word;
      const L1 = ctItemsOf(ctLoadOf(rng, G, frac), G);
      const L2 = shape === 'back' || shape === 'onward' ? ctItemsOf(ctLoadOf(rng, G2, frac), G2, 'leg2.') : null;
      // (G2340 FREIGHT) THE GOODS GAIN DIMS: each leg's load is its items, re-made at every shrink
      const build = () => {
        let second = L2;
        if (shape === 'milk' || (shape === 'onward' && !L2)) {
          second = ctMilkPart(L1);
          // a load that does not split rides on as a fresh one of the same goods, picked up at B
          if (!second) { shape = 'onward'; second = ctItemsOf(ctFloor(G), G, 'leg2.'); }
          else shape = 'milk';
        }
        return ctCarryStages(shape, route, L1, second, g2);
      };
      subs = build();
      // shrink until a validated design can fly the chain: a passenger dropped, the kilos halved (never below the
      // goods' floor) - the job keeps its route and its kind
      for (let k = 0; k < 6 && !contractDoers([].concat(...subs), F).length; k++) {
        const a = ctShrink(L1, G), b = L2 ? ctShrink(L2, G2) : false;
        if (!a && !b) break;
        ctItemsOf(L1, G);
        if (L2) ctItemsOf(L2, G2, 'leg2.');
        subs = build();
      }
    }
    // (G2665 NIGHT-OPS) a share of the carry jobs is NIGHT work: the last leg's arrival in a night window, drawn under
    // the offer's sky (its own rng: the rest of this draw is the same either way); else the day's condition as before
    const nt = tpl.survey ? null : ctNightOf(seed + '|' + id + '|' + t, opts.sky !== undefined ? opts.sky : contractSky(CONTRACT_NIGHT.sky0, 0));
    if (nt) subs[subs.length - 1][0].when = nt.when;
    else if (cond) subs[subs.length - 1][0].when = { before: 'dusk' };
    if (!contractDoers([].concat(...subs), F).length) continue;
    const rec = contractNormalise(Object.assign({
      id, provider: providerId, kind: 'job', title: tpl.title, brief: tpl.brief, goods: G.word, tpl: tpl.id, shape,
      stages: subs.map(s => ({ subs: s })),
      pay: { base: 0 }, rep: { provider: providerId, gain: 0.1 }, repeat: { every: CONTRACT_GEN.refreshEvery },
      seed: String(seed), epoch, i,
    }, nt ? { night: nt.night } : {}));
    rec.pay = contractPay(rec, F);
    return rec;
  }
  return null;
}
// the jobs a provider offers at a completed count -> [record]
function contractJobs(seed, providerId, done, opts) {
  const e = contractEpoch(done), out = [];
  for (let i = 0; i < CONTRACT_GEN.perProvider; i++) {
    const j = contractJob(seed, providerId, e, i, opts);
    if (j) out.push(j);
  }
  return out;
}
function contractJobById(seed, id, opts) {
  const m = /^job:(\w+):(\d+):(\d+)$/.exec(id || '');
  return m ? contractJob(seed, m[1], +m[2], +m[3], opts) : null;
}
// the vars a record's text fills: {from} {to} {at} {load} of its first leg, and (G2430) {then}: the next leg as words
// (job.then.<shape> with THAT leg's {from} {to} {load} {at}; empty on a one-leg job or an authored record)
function contractVars(rec, fields, text) {
  const F = fields || CONTRACT_FIELDS, subs = contractSubsOf(rec);
  const s = subs.find(x => x.do === 'carry') || subs.find(x => x.do === 'survey') || subs[0] || {};
  const nm = id => (F[id] ? F[id].name : fieldName(id));
  const words = u => contractLoadWords(u.load, u.goods || rec.goods, text);
  const v = { from: nm(s.from), to: nm(s.to), at: nm(s.at), load: words(s), then: '' };
  const key = rec && rec.shape && CONTRACT_THEN[rec.shape];
  if (key) {
    const st = rec.stages || [];
    let n = null;
    if (rec.shape === 'pair') { const u = (st[0] && st[0].subs[1]) || {}; n = { from: nm(u.from), to: '', at: nm(u.at), load: '' }; }
    else if (rec.shape === 'loop' || rec.shape === 'transit') { const u = (st[1] && st[1].subs[0]) || {}; n = { from: nm(s.from), to: nm(u.to), at: nm(s.at), load: '' }; }
    else { const u = (st[1] && st[1].subs[0]) || null; if (u) n = { from: nm(u.from), to: nm(u.to), at: '', load: words(u) }; }
    if (n) v.then = contractText(key, n, text);
  }
  return v;
}

// ---- THE FOLLOW-UP BUILD CONTRACT (GQ26, GQ31) --------------------------------------------------------------
// The same story with ONE criterion changed: the first of `followUp.prefer`, then the kind order, whose kind
// has a `follow` rule and has not been changed before in this chain; else the first `followUp.add` not yet
// present. Paid +followPct % on the delivered contract's base. Never repeats a change (the chain's `changed`
// list rides on every follow-up). null when nothing is left to change or the chain is CONTRACT_FOLLOW_MAX long.
function contractFollowUp(rec) {
  const r = contractNormalise(rec);
  if (r.kind !== 'build') return null;
  const fu = r.followUp;
  if (fu.changed.length >= CONTRACT_FOLLOW_MAX) return null;
  const done = new Set(fu.changed.map(c => c.k));
  const crit = contractCrit(r);
  const order = fu.prefer.concat(Object.keys(CONTRACT_CRIT_KINDS)).filter((k, i, a) => a.indexOf(k) === i);
  let pick = null;
  for (const k of order) {
    const c = crit.find(x => x.k === k), K = CONTRACT_CRIT_KINDS[k];
    if (!c || !K || !K.follow || done.has(k)) continue;
    let v = K.follow.mul ? c.v * K.follow.mul : c.v + K.follow.add;
    const st = K.follow.round || 1;
    v = Math.round(v / st) * st;
    if (v === c.v) v = c.v + (K.follow.mul ? (K.follow.mul > 1 ? st : -st) : Math.sign(K.follow.add) * st);
    if (v < K.band[0] || v > K.band[1]) continue;
    pick = { k, how: (K.follow.mul ? K.follow.mul > 1 : K.follow.add > 0) ? 'more' : 'less', from: c.v, to: v };
    break;
  }
  let add = null;
  if (!pick) {
    add = fu.add.find(a => a && CONTRACT_CRIT_KINDS[a.k] && !crit.some(c => c.k === a.k) && !done.has(a.k)) || null;
    if (!add) return null;
    pick = { k: add.k, how: 'add', from: null, to: add.v };
  }
  const n = ctClone(r);
  const base = String(r.base || r.id).split('+')[0];
  n.base = base;
  n.id = base + '+' + (fu.changed.length + 1);
  n.follows = r.id;
  n.followUp = Object.assign({}, fu, { changed: fu.changed.concat([pick]), n: fu.changed.length + 1 });
  // the change, in the one sub that holds it (a new criterion joins the delivery)
  if (add) {
    const dv = n.stages.map(st => st.subs.find(s => s.do === 'deliver')).find(Boolean);
    dv.crit = (dv.crit || []).concat([ctClone(add)]);
  } else {
    for (const st of n.stages) for (const s of st.subs) for (const c of s.crit || []) if (c.k === pick.k) c.v = pick.to;
  }
  n.pay = Object.assign({}, r.pay, { base: Math.round(r.pay.base * (1 + CONTRACT_PAY.followPct / 100) / CONTRACT_PAY.round) * CONTRACT_PAY.round });
  delete n.unlock;                               // the stage was the first delivery's
  n.needs = { rep: 0, after: [r.id] };
  return n;
}
// a follow-up by id ('<build>+<n>'), regenerated down its chain from the authored contract
function contractFollowById(id, authored) {
  const m = /^(.+)\+(\d+)$/.exec(id || '');
  if (!m) return null;
  let r = (authored || contractAuthored())[m[1]];
  for (let i = 0; r && i < +m[2]; i++) r = contractFollowUp(r);
  return r && r.id === id ? r : null;
}
// the one difference between a contract and its follow-up -> [ {k, from, to} ] (the gate's row: exactly one)
function contractCritDiff(a, b) {
  const A = {}, B = {}, out = [];
  for (const c of contractCrit(a)) A[c.k] = JSON.stringify(c);
  for (const c of contractCrit(b)) B[c.k] = JSON.stringify(c);
  for (const k of Object.keys(Object.assign({}, A, B))) if (A[k] !== B[k]) out.push({ k, from: A[k] || null, to: B[k] || null });
  return out;
}

// ---- A STAGE'S ACCEPTANCE FROM A FLIGHT'S END ------------------------------------------------------------------
// THE STOP RECORD (what the page hands over at DEST-TO's STOPPED; app.js playerFlightEnd is where it is made):
//   { how: 'stopped', aero: '<aerodrome id>' | null (flightWhere's id when flightCanDepart),
//     wrecked?: bool, slot?: '<fleet slot>', gear?: 'wheels'|'floats',
//     load: { kg, pax, bulk?, items? }    what is aboard at the stop (cargo kg beside the pilot, passengers; the
//                                         loaded items when there are any - G2340 FREIGHT: then they are the load)
//     row: { from, to, t, ... }           the logbook row (logFlight): `from` the leg's departure, `t` seconds
//     overflew?: [aerodrome id]           the sites the flight passed over (a survey's evidence)
//     hour?: number                       the world's local hour at the stop (a `when` is judged on it)
//     duskH?, dawnH?: number              (G2650) the day's dusk / dawn as local hours (else the constants)
//     accept?: { ... }                    ACCEPT's recording, passed through to the hook untouched }
// THE HOOK (supplied by ACCEPT, G2270): hooks.acceptVerdict(contract, sub, stopRecord, career) ->
//   { ok: true, got?: {k: value} } | { ok: false, why } | { ok: null, why } (pending). A missing hook = pending.
//
// One sub against one stop -> { st: 'done'|'picked'|'no', why, got?, medal? }
function contractSubOnStop(rec, sub, prog, stop, hooks, career) {
  const at = stop.aero, row = stop.row || {}, aboard = stop.load || {};
  const F = CONTRACT_FIELDS;
  const nm = id => (F[id] ? F[id].name : fieldName(id) || 'nowhere');
  // (G2340 FREIGHT) THE LOAD ABOARD IS THE LOADED ITEMS when the stop carries them: every item of the job's load
  // (by id) is aboard; with no items loaded, the typed kilos stand in (the fallback, as before)
  const itemsMissing = L => (Array.isArray(L.items) && L.items.length && Array.isArray(aboard.items))
    ? L.items.filter(it => !aboard.items.some(a => a && a.id === it.id)).map(it => it.id) : null;
  const loadOk = L => {
    const miss = itemsMissing(L);
    if (miss) return !miss.length && (aboard.pax || 0) >= (L.pax || 0);
    return (aboard.kg || 0) >= (L.kg || 0) && (aboard.pax || 0) >= (L.pax || 0) && (!L.bulk || aboard.bulk === L.bulk);
  };
  const loadWhy = L => { const miss = itemsMissing(L); return miss && miss.length ? 'not aboard: ' + miss.join(', ') + ' (' + aboard.items.length + ' items loaded)'
    : 'aboard ' + (aboard.kg || 0) + ' kg / ' + (aboard.pax || 0) + ' pax' + (aboard.bulk ? ' / ' + aboard.bulk : '')
    + ', the job is ' + (L.kg || 0) + ' kg / ' + (L.pax || 0) + ' pax' + (L.bulk ? ' / ' + L.bulk : ''); };
  const whenWhy = () => (sub.when ? contractWhenOk(sub.when, stop) : '');
  // (G2705 CAREER-DAMAGE) AN ACCEPTANCE FLOWN BENT FAILS: a build contract's acceptance ('accept' / 'deliver' with
  // crit) and a timed challenge ('fly' with medals) judge the airframe as it stopped - stop.structural, the stop
  // record's { damaged, why } (Deform's sim.damage().structural; absent = not damaged). A transport job that
  // arrives damaged still delivers (the repair is free).
  const S = stop.structural;
  // (MISSIONS-P1) the mission verbs and a flight to a point / a gate / a ring: 73c_mission_run.js judges them off the stop
  if (CONTRACT_DO_NEXT.includes(sub.do) || (sub.do === 'fly' && sub.place)) {
    if (typeof missionStepOnStop !== 'function') return { st: 'no', why: 'no mission runtime on this page' };
    return missionStepOnStop(rec, sub, prog, stop);
  }
  const bentWhy = () => (S && S.damaged && (rec.kind === 'build' || rec.kind === 'challenge')
    && (((sub.do === 'accept' || sub.do === 'deliver') && Array.isArray(sub.crit) && sub.crit.length) || (sub.do === 'fly' && sub.medals)))
    ? 'flown with structural damage' + (S.why ? ' (' + S.why + ')' : '') : '';
  if (sub.do === 'carry') {
    if (at === sub.to) {
      if (!(prog.picked || row.from === sub.from)) return { st: 'no', why: 'the load was not taken on at ' + nm(sub.from) };
      // G3464 (BELLY-POD-2): the belly pod tore off on the way - its freight is on the ground behind, not delivered
      if (S && S.podLost > 0) return { st: 'no', why: 'the freight in the belly pod (' + S.podLost + ' kg) was lost with it' };
      if (!loadOk(sub.load)) return { st: 'no', why: loadWhy(sub.load) };
      const w = whenWhy(); if (w) return { st: 'no', why: w };
      return { st: 'done', why: '' };
    }
    if (at === sub.from) {
      if (prog.picked) return { st: 'no', why: 'already loaded' };
      if (!loadOk(sub.load)) return { st: 'no', why: loadWhy(sub.load) };
      return { st: 'picked', why: 'loaded at ' + nm(at) };
    }
    return { st: 'no', why: 'stopped at ' + nm(at) + ': the job runs ' + nm(sub.from) + ' to ' + nm(sub.to) };
  }
  if (sub.do === 'land') {
    if (at !== sub.to) return { st: 'no', why: 'stopped at ' + nm(at) + ', not ' + nm(sub.to) };
    const w = whenWhy(); if (w) return { st: 'no', why: w };
    return { st: 'done', why: '' };
  }
  if (sub.do === 'fly') {
    if (at !== sub.to) return { st: 'no', why: 'stopped at ' + nm(at) + ', not ' + nm(sub.to) };
    if (sub.from && row.from !== sub.from) return { st: 'no', why: 'the leg left ' + nm(row.from) + ', not ' + nm(sub.from) };
    const w = whenWhy(); if (w) return { st: 'no', why: w };
    const b = bentWhy(); if (b) return { st: 'no', why: b };
    if (sub.medals) {
      const t = +row.t;
      if (!isFinite(t)) return { st: 'no', why: 'no time in the logbook row' };
      const m = sub.medals.slice().sort((a, b) => a.le - b.le).find(x => t <= x.le);
      if (!m) return { st: 'no', why: t + ' s: ' + Math.max(...sub.medals.map(x => x.le)) + ' s or less for a medal' };
      return { st: 'done', why: '', medal: m.medal };
    }
    return { st: 'done', why: '' };
  }
  if (sub.do === 'survey') {
    if (at === sub.at || (Array.isArray(stop.overflew) && stop.overflew.includes(sub.at))) return { st: 'done', why: '' };
    return { st: 'no', why: nm(sub.at) + ' was not overflown' };
  }
  if (sub.do === 'deliver' || sub.do === 'accept') {
    if (sub.do === 'deliver' && at !== sub.to) return { st: 'no', why: 'delivered at ' + nm(sub.to) + ', stopped at ' + nm(at) };
    // (MISSIONS-P2) THE CLIENT'S OWN AIRFRAME (startFrom): only the one the client handed over is delivered
    const own = prog && prog.start;
    if (own && !own.slot) return { st: 'no', pending: true, why: 'the client\'s airframe has not arrived yet' };
    if (own && stop.slot !== own.slot) return { st: 'no', why: 'not the client\'s airframe (' + own.slot + ')' };
    const b = bentWhy(); if (b) return { st: 'no', why: 'refused: ' + b };
    const H = hooks && typeof hooks.acceptVerdict === 'function' ? hooks.acceptVerdict : null;
    if (!H) return { st: 'no', pending: true, why: 'acceptance pending: no verdict yet' };
    let v;
    try { v = H(rec, sub, stop, career); } catch (e) { v = { ok: null, why: 'the verdict failed: ' + (e && e.message) }; }
    if (!v || v.ok == null) return { st: 'no', pending: true, why: (v && v.why) || 'acceptance pending' };
    if (v.ok === false) return { st: 'no', why: 'refused: ' + (v.why || 'a criterion is not met') };
    // (MISSIONS-P2) THE PREFERENCES (§7: each bonus | mandatory), judged off the delivered spec (stop.spec)
    if (Array.isArray(rec.prefs) && rec.prefs.length && typeof missionPrefsJudge === 'function') {
      if (!stop.spec) return { st: 'no', pending: true, why: 'the delivered spec is not on the stop record (the preferences)' };
      const P = missionPrefsJudge(rec.prefs, stop.spec);
      if (!P.ok) return { st: 'no', why: 'refused: ' + P.why };
      return { st: 'done', why: '', got: Object.assign({}, v.got || {}, P.got) };
    }
    return { st: 'done', why: '', got: v.got || {} };
  }
  return { st: 'no', why: 'unknown do ' + sub.do };
}

// the pay a completed contract earns: the total (a job) or the base, plus the bonuses its margins and medal earn
function contractPayTotal(rec, got, medal, base) {
  const P = rec.pay || {};
  // (PRICE-CAL: a job's total was fixed by contractPay at today's prices when offered; an authored base is scaled here)
  let total = (typeof P.total === 'number' && isFinite(P.total)) ? P.total
    : Math.round(contractStoryBase(rec) * (typeof econPayScale === 'function' ? econPayScale() : 1) / CONTRACT_PAY.round) * CONTRACT_PAY.round;
  // (PRICE-CAL: a build contract's delivered airframe at its value to the client, handed in by careerComplete)
  if (rec.kind === 'build' && typeof base === 'number' && isFinite(base) && base > 0) total = base;
  const crit = contractCrit(rec);
  let pct = 0;
  for (const b of P.bonus || []) {
    if (b.crit === 'medal') { if (medal === b.by) pct += b.pct; continue; }
    const c = crit.find(x => x.k === b.crit), g = got && got[b.crit];
    if (!c || typeof g !== 'number' || typeof c.v !== 'number') continue;
    const beat = c.op === '>=' ? g >= c.v * (1 + b.by) : c.op === '<=' ? g <= c.v * (1 - b.by) : false;
    if (beat) pct += b.pct;
  }
  // (MISSIONS-P2) a bonus preference met (missionPrefsJudge's got['pref.<k>']) pays its pct
  for (const p of rec.prefs || []) if (p && p.need === 'bonus' && got && got['pref.' + p.k]) pct += p.pct || 0;
  return Math.round(total * (1 + pct / 100) / CONTRACT_PAY.round) * CONTRACT_PAY.round;
}

// ---- THE NARRATIVE PACK'S IMPORT (Block 5's JSON shape; a bonus) -------------------------------------------
// -> { ok, text: a new text table (the old keys kept, the pack's words over them, draft: false), why: [] }.
// Every airfield id must exist, every contract / build id must be ours, no build text names a configuration,
// and a job title's slots are {from} {to} {load} {at} {then} only. Pure: the table handed in is not changed.
function contractImportPack(pack, text) {
  const T = ctClone(text || CONTRACT_TEXT), why = [];
  const ids = contractAuthored();
  const put = (k, s, check) => {
    if (typeof s !== 'string' || !s) return;
    if (check) { const w = contractConfigWord(s); if (w) { why.push(k + ' names a configuration (' + w + ')'); return; } }
    T[k] = { t: s, draft: false };
  };
  const P = (pack && typeof pack === 'object') ? pack : {};
  for (const p of P.providers || []) {
    if (!CONTRACT_PROVIDERS[p.id]) { why.push('no provider ' + p.id); continue; }
    put('prov.' + p.id + '.name', p.name); put('prov.' + p.id + '.desc', p.desc);
  }
  for (const c of P.contracts || []) {
    if (!ids[c.id]) { why.push('no contract ' + c.id); continue; }
    for (const st of c.stages || []) for (const f of ['from', 'to']) if (st[f] && !CONTRACT_FIELDS[st[f]]) why.push(c.id + ': no airfield ' + st[f]);
    const b = ids[c.id].kind === 'build';
    put('ct.' + c.id + '.title', c.title, b); put('ct.' + c.id + '.brief', c.brief, b); put('ct.' + c.id + '.done', c.done, b);
  }
  for (const b of P.builds || []) {
    if (!ids[b.id] || ids[b.id].kind !== 'build') { why.push('no build contract ' + b.id); continue; }
    for (const s of b.criteria || []) { const w = contractConfigWord(s); if (w) why.push(b.id + ': a criterion names a configuration (' + w + ')'); }
    put('ct.' + b.id + '.brief', b.brief, true);
    if (b.followUp) put('ct.' + b.id + '.follow', b.followUp.brief, true);
  }
  const seen = {};
  for (const j of P.jobs || []) {
    const Pr = CONTRACT_PROVIDERS[j.provider];
    if (!Pr) { why.push('no provider ' + j.provider + ' for a job'); continue; }
    const slots = (String(j.title || '') + ' ' + String(j.brief || '')).match(/\{(\w+)\}/g) || [];
    const bad = slots.filter(s => !['{from}', '{to}', '{load}', '{at}', '{then}'].includes(s));
    if (bad.length) { why.push(j.provider + ' job: unknown slot ' + bad.join(' ')); continue; }
    // the pack's jobs are matched to the provider's templates in order, by the load's word where it names one
    const n = seen[j.provider] = (seen[j.provider] || 0);
    const tpl = Pr.jobs.find(t => t.goods === j.load) || Pr.jobs[n % Pr.jobs.length];
    seen[j.provider]++;
    put(tpl.title, j.title); put(tpl.brief, j.brief);
  }
  return { ok: !why.length, text: T, why };
}
// ===========================================================================
// THE MISSION PACKS (MISSIONS-P0) — the authored missions as a JSON pack, read
// INTO today's contract record: the pack's format, its normaliser and
// validator, the two-way conversion with 73_contracts.js's record, the
// install over CONTRACT_PROVIDERS, the rally's derived checkpoints and the
// tutorial's read-only listing. futureDesigns/MISSIONS-2026-10-25.md (the
// design, §7 the user's decisions, §8 the people addendum). GATE MISSIONS
// (tools/_missions_check.js) holds it; tools/mission_editor.html edits it.
// ===========================================================================
// NOT A PARALLEL SYSTEM: a pack's mission IS a contract record once read (missionToContract) - the legs are its
// `stages`, the steps its `subs` - judged by contractValidate (opts.mission), paid by contractPay, run by the career
// (74_career.js) when installed (missionPackInstall). The new fields ride along until their phase adds the runtime;
// contractRuntimeOk (73_) keeps a record the runtime cannot judge yet out of the career. The world construction
// "stages" (76_stages.js) keep their name: here a contract stage is a LEG and a sub a STEP.
//
// THE PACK (structure B, the user 25 Oct: "YES"):
//   { what: 'flydiy-missions', v: 1, id, title,
//     campaigns: [ { id, title, provider?, order, needs?, tutorial?, readonly?, phase?,
//                    chapters: [ { id, title, order, needs?, missions: [mission id] } ] } ],
//     missions:  [ mission ],                       a mission in no chapter is campaign-less
//     sites:     [ { id, asset, at: { x, z, hdg }, state, track? } ],     §3.5 (the construction project's hook)
//     text:      { key: { t, draft? } },             the pack's own words (a record names KEYS: 72_'s rule)
//     legacy?:   { retrofitted: [id], dropped: [ { id, why } ] } }        the built-in pack's account of 72_'s contracts
//   order      'seq' | 'any' | 'choose:N' on every container (campaign: its chapters, chapter: its missions, mission:
//              its legs, leg: its steps); needs { after: [ids], rep? } the cross-links (a mission's after names missions,
//              a container's names containers)
// THE MISSION: today's record's fields (id provider kind title brief pay rep unlock needs repeat followUp goods) and
//   client     the owner: a GAME_PEOPLE id (72_people.js; peopleClientOf(provider) by default) - the card's portrait
//   legs       [ { order?, steps: [ step ] } ]                           (today's stages)
//   order?     the legs' order (seq)
//   onDone?    { say: { who, text } }                 the completion line (72_'s ct.<id>.done)
//   rules?     { crash, injury, freight, damage, strike }   §3.4: 'fail' | 'reset' | 'assess' | 'ignore'; injury may be
//                                                     { fail: <band> } (34_occupant GEN_OCC.bands: the index or the word)
//                                                     strike: 'penalty' (+3 s on the laps running) | { penalty: s } | 'fail' | 'ignore'
//   timers?    [ { id, start, stop, target: s | { refKmh }, splits?, medals?: [ { medal, le } ] } ]          §3.3
//   stol? course?  (COMPETE: HANDOVER COMPETE-SCORE; timers' regularity tol ghost too)
//   startFrom? 'player' | <CONTRACT_DESIGNS id> | { build: 'path.json' }                                      §3.6
//   prefs?     [ { k, v, need: 'bonus' | 'mandatory', pct? } ]   a configuration the client would like (bonus: +pct)
//                                                     or insists on (mandatory: no delivery without it)        §7
//   delivery?  { sold, blueprint }   a build's airframe sold to the client (leaves the fleet), its blueprint saved;
//                                    the model's default for every build (§7) - written only to say otherwise
//   route?     a 38c_route.js record, EMBEDDED (its pts; never a localStorage id): the rally's hidden course
//   rally?     { refKmh, r }   the course's reference speed and checkpoint radius (missionRallyDerive)
//   tutorial?  '<beat>'        a TUTORIAL listing: { id: 'story.<beat>', tutorial } and nothing else (read-only)
// THE STEP (today's sub):
//   { id?, do, place?, from?, load?: { kg, pax: n | [person ids], bulk?, items? }, goods?, embark?, disembark?,
//     require?: { when, maxMin, depart, plane: [criterion] }, medals?, say?: { who, text }, onDone?, split?, auto? }
//   do         carry | fly | land | photo | pass | park | deliver | accept | wait | talk
//   place      { field } | { pt: [x, z], r, alt? } | { gate: [[x1, z1], [x2, z2]], alt?, prop?, dir? }
//              | { ring: [x, y, z], r, dir?, pitch?, prop? } | { spot: '<field>:<spot id>' } | { site: '<site id>' }
//              (a field may be written as its id: 'w3'); alt { min?, max?, ref: 'agl' | 'msl' }
//   from       where a carry is picked up / a fly or a photo departs (a field)
//   photo over a FIELD is today's survey (the 450 m overflight); over a point it is phase 1's (the shutter + a line)
// Pure: no DOM, no storage, no clock, no random. Reads 72_people.js, 72_ / 73_ (and, when present, 79_story.js,
// 38c_route.js, 34_occupant.js, the GEN tables, the map / spot packs handed in) at call time.
// ===========================================================================

const MISSION_PACK_WHAT = 'flydiy-missions';
const MISSION_PACK_V = 1;
const MISSION_DO = ['carry', 'fly', 'land', 'photo', 'pass', 'park', 'deliver', 'accept', 'wait', 'talk'];
const MISSION_PLACE_KINDS = ['field', 'pt', 'gate', 'ring', 'spot', 'site'];
// the places each verb takes ('' = it may have none)
const MISSION_PLACES_OF = {
  carry: ['field', 'site'], fly: ['field', 'pt'], land: ['field'], photo: ['field', 'pt'], pass: ['gate', 'ring', 'pt'],
  park: ['spot'], deliver: ['field'], accept: [''], wait: ['', 'field', 'pt', 'spot', 'site'], talk: ['', 'field', 'spot', 'site'],
};
const MISSION_PLACE_R = { pt: 150, ring: 8 };                  // m: a point's / a ring's radius when none is written
const MISSION_PROPS = { gate: ['balloons', 'pylons'], ring: ['donut'] };
const MISSION_RULES = { crash: ['fail', 'reset'], injury: ['fail', 'ignore'], freight: ['fail', 'ignore'], damage: ['assess', 'fail', 'ignore'],
                        strike: ['penalty', 'fail', 'ignore'] };   // a gate post / a ring touched (73c missionStrikeTest); { penalty: s } too
// §3.4's rules for a NEW mission that states none (the built-in pack states none: today's crash resets, keeps it live)
const MISSION_RULES_NEW = { crash: 'fail', injury: 'fail', freight: 'fail', damage: 'assess', strike: 'penalty' };
const MISSION_SITE_STATES = ['planned', 'building', 'built'];
const MISSION_REQUIRE = ['when', 'maxMin', 'depart', 'plane', 'waitMin'];
// THE PREFERENCES (§3.6, §7): a configuration word set, each read off the spec in phase 2 (`of`). Values are the GEN
// vocabulary (60_gen_spec.js); a live table, when present, is the authority (missionPrefValues)
const MISSION_PREF_KINDS = {
  engines:    { of: 'spec.engines.length',   values: [1, 2, 3, 4] },
  thrust:     { of: 'spec.engines[].mount',  values: ['tractor', 'pusher'] },
  wing:       { of: 'spec.wing.position',    values: ['high', 'mid', 'low', 'parasol'] },
  tail:       { of: 'spec.tail.type',        values: ['conventional', 'v', 'twinBoom'] },
  gear:       { of: 'spec.gear.type',        values: ['taildragger', 'tricycle', 'floats', 'hull'] },
  canopy:     { of: 'spec.cabin.canopy.style', values: ['screen', 'bubble'] },
  suspension: { of: 'spec.gear.suspension',  values: ['bungee'] },
};
const MISSION_NEED = ['bonus', 'mandatory'];
// the record's fields a mission adds (the legacy projection strips them: missionStrip)
const MISSION_RIDE = { rec: ['client', 'onDone', 'rules', 'timers', 'startFrom', 'prefs', 'delivery', 'route', 'rally', 'order', 'pack', 'campaign', 'chapter',
                             'stol', 'course'],
                       stage: ['order'], sub: ['id', 'say', 'onDone', 'embark', 'disembark', 'require', 'split', 'auto', 'place'], load: ['who'] };
// THE PEOPLE are 72_people.js's (GAME_PEOPLE, the one list - §8): a person in a pack is its id, never a free name; the
// provider's client is peopleClientOf's. '' when `id` names a person, else why not
function missionPersonWhy(id, as) {
  if (typeof id !== 'string' || !/^[a-z][a-z0-9_]*$/.test(id)) return (as || 'a person') + ' must be a person id (72_people.js), got ' + JSON.stringify(id);
  if (!GAME_PEOPLE[id]) return (as || 'a person') + ' ' + id + ' is not in the people table';
  if (as === 'a passenger' && GAME_PEOPLE[id].voice) return id + ' is a voice, never aboard';
  return '';
}
// the mission model's own words (merged under the pack's text and over CONTRACT_TEXT: missionText)
const MT_ = t => ({ t, draft: true });
const MISSION_TEXT = {
  'crit.climbMs': MT_('climbs at {v} m/s or more {at}'), 'crit.stallKmh': MT_('stalls at {v} km/h or less {at}'),
  'crit.toDistM': MT_('takes off in {v} m or less {at}'), 'crit.ldgDistM': MT_('lands in {v} m or less {at}'),
  'crit.fuelLph': MT_('burns {v} L/h or less {at}'), 'crit.cargoL': MT_('a hold of {v} L or more'),
  'crit.pax': MT_('{v} passengers beside the pilot'),
  'crit.heightM': MT_('at most {v} m high'), 'crit.lengthM': MT_('at most {v} m long'),
  'crit.fitsShed': MT_('fits their {v}: through the door, parked inside'),
  'pref.engines': MT_('engines: {v}'), 'pref.thrust': MT_('a {v} propeller'), 'pref.wing': MT_('a {v} wing'),
  'pref.tail': MT_('a {v} tail'), 'pref.gear': MT_('{v} gear'), 'pref.canopy': MT_('a {v} canopy'),
  'pref.suspension': MT_('{v} suspension'),
  'pref.bonus': MT_('a bonus: {p}'), 'pref.mandatory': MT_('a must: {p}'),
  // the built-in pack's containers (missionPackFromContracts)
  'ms.chapter.arc': MT_('The arc'), 'ms.chapter.builds': MT_('Aircraft orders'), 'ms.chapter.night': MT_('Night work'),
  'ms.campaign.tutorial': MT_('Tutorial / phase 0'), 'ms.chapter.tutorial': MT_('The story (79_story.js, as it is)'),
};
const msClone = o => JSON.parse(JSON.stringify(o));
const msObj = o => !!o && typeof o === 'object' && !Array.isArray(o);
const msNum = v => typeof v === 'number' && isFinite(v);
// the text a pack reads: today's table, the model's words, the pack's own over both
const missionText = pack => Object.assign({}, typeof CONTRACT_TEXT !== 'undefined' ? CONTRACT_TEXT : {}, MISSION_TEXT, (pack && msObj(pack.text)) ? pack.text : {});
// a preference kind's values: the live GEN table when present (the suspensions), else the vocabulary's
function missionPrefValues(k) {
  const K = MISSION_PREF_KINDS[k];
  if (!K) return null;
  if (k === 'suspension' && typeof GEN_SUSPENSION !== 'undefined' && GEN_SUSPENSION) return Object.keys(GEN_SUSPENSION);
  if (k === 'gear' && typeof TECH_GEAR_TYPES !== 'undefined') return TECH_GEAR_TYPES.slice();
  if (k === 'canopy' && typeof TECH_CANOPY_STYLES !== 'undefined') return TECH_CANOPY_STYLES.slice();
  return K.values.slice();
}
// an order word -> { kind: 'seq' | 'any' | 'choose', n } or null
function missionOrder(o) {
  if (o === 'seq' || o === 'any') return { kind: o, n: 0 };
  const m = /^choose:(\d+)$/.exec(String(o || ''));
  return m && +m[1] >= 1 ? { kind: 'choose', n: +m[1] } : null;
}

// ---- THE PLACE ---------------------------------------------------------------------------------------------------
// a place's kind ('' none, null not a place)
function missionPlaceKind(p) {
  if (p == null) return '';
  if (typeof p === 'string') return 'field';
  if (!msObj(p)) return null;
  const ks = MISSION_PLACE_KINDS.filter(k => p[k] != null);
  return ks.length === 1 ? ks[0] : null;
}
// one spelling: a field id becomes { field }, a point / ring gets its radius
function missionPlaceNorm(p) {
  if (p == null) return null;
  if (typeof p === 'string') return { field: p };
  if (!msObj(p)) return p;
  const o = msClone(p), k = missionPlaceKind(o);
  if ((k === 'pt' || k === 'ring') && o.r == null) o.r = MISSION_PLACE_R[k];
  return o;
}
const msFieldOf = p => (typeof p === 'string' ? p : (msObj(p) && typeof p.field === 'string' && missionPlaceKind(p) === 'field' ? p.field : null));
function msAltWhy(a) {
  if (a == null) return '';
  if (!msObj(a)) return 'alt must be { min?, max?, ref }';
  if (a.ref != null && !['agl', 'msl'].includes(a.ref)) return 'alt.ref is agl | msl';
  if (a.min != null && !msNum(a.min)) return 'alt.min is not a number';
  if (a.max != null && !msNum(a.max)) return 'alt.max is not a number';
  if (msNum(a.min) && msNum(a.max) && a.min >= a.max) return 'alt.min must be below alt.max';
  if (a.min == null && a.max == null) return 'alt names neither min nor max';
  return '';
}
const msXZ = q => Array.isArray(q) && q.length === 2 && q.every(v => msNum(v) && Math.abs(v) < 60000);
const msIn = (v, a, b) => msNum(v) && v >= a && v <= b;
const MS_ATT = { hdg: [0, 360], pitch: [-90, 90], roll: [-180, 180], tol: [1, 90], pen: [0, 60] };
function msAttWhy(a) {
  if (a == null) return '';
  if (!msObj(a) || !['hdg', 'pitch', 'roll'].some(k => a[k] != null)) return 'att asks one angle at least';
  for (const k of Object.keys(a)) if (!MS_ATT[k] || !msIn(a[k], ...MS_ATT[k])) return 'att.' + k + (MS_ATT[k] ? ' is ' + MS_ATT[k].join('..') : ' is unknown');
  return '';
}
const msMedalsOk = L => Array.isArray(L) && L.length > 0 && L.every(x => msObj(x) && ['gold', 'silver', 'bronze'].includes(x.medal) && msNum(x.le) && x.le > 0);
function msGhostOk(G, k, more, at, why) {
  if (!msObj(G) || !msIn(G[k], 0, 1e5) || Object.keys(G).some(x => ![k, 'who'].concat(more).includes(x))) { why.push(at + ': ghost is { ' + [k, 'who?'].concat(more).join(', ') + ' }'); return false; }
  const w = G.who != null && missionPersonWhy(G.who, 'the ghost');
  if (w) why.push(at + ': ' + w);
  return true;
}
// '' when the place is well formed (a known field, a site of the pack, a spot of the field), else why not.
// ctx: { fields, sites: { id: site }, spots: { field: [[x, z, ry, id]] } (src/viewer/fleet_spots_pack.js's `aero`) }
function missionPlaceWhy(p, ctx) {
  ctx = ctx || {};
  const F = ctx.fields || CONTRACT_FIELDS, k = missionPlaceKind(p);
  if (k === null) return 'a place is one of ' + MISSION_PLACE_KINDS.join(' | ') + ', got ' + JSON.stringify(p);
  if (k === '') return '';
  if (k === 'field') { const f = msFieldOf(p); return F[f] ? '' : 'no field ' + f; }
  if (k === 'pt') {
    if (!msXZ(p.pt)) return 'pt must be [x, z] in world metres';
    if (!(msNum(p.r) && p.r > 0 && p.r <= 5000)) return 'pt.r must be 0-5000 m';
    return msAltWhy(p.alt);
  }
  if (k === 'gate') {
    if (!Array.isArray(p.gate) || p.gate.length !== 2 || !p.gate.every(msXZ)) return 'gate must be two posts [[x1, z1], [x2, z2]]';
    const w = Math.hypot(p.gate[0][0] - p.gate[1][0], p.gate[0][1] - p.gate[1][1]);
    if (!(w >= 5 && w <= 2000)) return 'a gate is 5-2000 m wide, got ' + Math.round(w);
    if (p.prop != null && !MISSION_PROPS.gate.includes(p.prop)) return 'gate.prop is ' + MISSION_PROPS.gate.join(' | ');
    if (p.dir != null && !msNum(p.dir)) return 'gate.dir is a heading in degrees';
    return msAltWhy(p.alt) || msAttWhy(p.att);
  }
  if (k === 'ring') {
    if (!Array.isArray(p.ring) || p.ring.length !== 3 || !p.ring.every(msNum) || !msXZ([p.ring[0], p.ring[2]])) return 'ring must be [x, y, z] (y the altitude, m MSL)';
    if (!(msNum(p.r) && p.r >= 2 && p.r <= 100)) return 'ring.r must be 2-100 m';
    if (p.dir != null && !msNum(p.dir)) return 'ring.dir is a heading in degrees';
    if (p.pitch != null && !(msIn(p.pitch, -90, 90) && p.dir != null)) return 'ring.pitch is -90..90, with a dir';
    if (p.prop != null && !MISSION_PROPS.ring.includes(p.prop)) return 'ring.prop is ' + MISSION_PROPS.ring.join(' | ');
    return msAttWhy(p.att);
  }
  if (k === 'spot') {
    const m = /^([^:]+):(.+)$/.exec(String(p.spot));
    if (!m || !F[m[1]]) return 'spot must be <field>:<spot id> on a known field, got ' + p.spot;
    const S = ctx.spots && ctx.spots[m[1]];
    if (S && !S.some(s => s[3] === m[2])) return 'no spot ' + m[2] + ' at ' + m[1];
    return '';
  }
  if (k === 'site') return ctx.sites && ctx.sites[p.site] ? '' : 'no site ' + p.site + ' in the pack';
  return '';
}

// ---- THE NORMALISER (fills what is missing, carries what is present: unknown fields ride along) --------------------
function missionStepNorm(s) {
  const o = msObj(s) ? msClone(s) : {};
  if (o.place != null) o.place = missionPlaceNorm(o.place);
  if (typeof o.from === 'string') o.from = { field: o.from };
  return o;
}
function missionNormalise(m) {
  const o = msObj(m) ? msClone(m) : {};
  if (typeof o.id !== 'string') o.id = '';
  if (o.tutorial != null) return o;                             // a tutorial listing is read-only: as it is
  if (typeof o.provider !== 'string') o.provider = '';
  if (typeof o.kind !== 'string') o.kind = 'contract';
  for (const k of ['title', 'brief']) if (typeof o[k] !== 'string') o[k] = '';
  if (o.client == null && o.provider) { const c = peopleClientOf(o.provider); if (c) o.client = c; }
  if (!Array.isArray(o.legs)) o.legs = [];
  o.legs = o.legs.map(L => { const l = msObj(L) ? L : {}; l.steps = Array.isArray(l.steps) ? l.steps.map(missionStepNorm) : []; return l; });
  if (!msObj(o.pay)) o.pay = { base: 0 };
  if (!msObj(o.rep)) o.rep = { provider: o.provider, gain: 0 };
  return o;
}
function missionPackNormalise(p) {
  const o = msObj(p) ? msClone(p) : {};
  o.what = MISSION_PACK_WHAT;
  if (!msNum(o.v)) o.v = MISSION_PACK_V;
  if (typeof o.id !== 'string') o.id = '';
  if (typeof o.title !== 'string') o.title = '';
  for (const k of ['campaigns', 'missions', 'sites']) if (!Array.isArray(o[k])) o[k] = [];
  if (!msObj(o.text)) o.text = {};
  o.campaigns = o.campaigns.map(c => {
    const C = msObj(c) ? c : {};
    if (C.order == null) C.order = 'any';
    C.chapters = Array.isArray(C.chapters) ? C.chapters.map(h => { const H = msObj(h) ? h : {}; if (H.order == null) H.order = 'seq';
      H.missions = Array.isArray(H.missions) ? H.missions : []; return H; }) : [];
    return C;
  });
  o.missions = o.missions.map(missionNormalise);
  // PROJECTS (13 Nov, the user: projects = ordered steps tied to a site and its meshes, configuration not coding):
  // { id, name, client, requires: { projects, rep: { provider: n }, abilities }, offer, steps: [{ id, order, missions,
  //   works: { cost, days } | null, site: { id, state } | null }], onDone: { abilities, projects, missions, clients } }
  o.projects = (Array.isArray(o.projects) ? o.projects : []).map(missionProjectNormalise);
  if (o.rules != null) o.rules = missionPackRulesNorm(o.rules);   // STORY-REVAMP: the career's rules ride on the pack (below)
  // ...and its own CLIENTS (missionClientNormalise); a mission of one, with no client of its own, is its person's
  if (o.start != null && !msObj(o.start)) o.start = {};
  if (o.clients != null) { o.clients = (Array.isArray(o.clients) ? o.clients : []).map(missionClientNormalise);
    for (const m of o.missions) { const K = o.clients.find(c => c.id === m.provider); if (K && K.person && m.client == null && m.tutorial == null) m.client = K.person; } }
  return o;
}

// ---- THE CONVERSION: a mission <-> today's contract record ----------------------------------------------------------
// the pack's sites by id (a mission's site place resolves its position onto the step)
const msSites = pack => { const out = {}; for (const s of (pack && pack.sites) || []) if (msObj(s) && s.id) out[s.id] = s; return out; };
// (MISSIONS-P3) an onDone's site carries its world construction stage (the pack's site `track`), so the record alone
// reveals it when the site is built (74_ careerOnDone)
function msSiteTrack(od, sites) { if (od && od.site && sites && sites[od.site.id] && sites[od.site.id].track) od.site.track = sites[od.site.id].track; return od; }
// one step -> one sub
function missionStepToSub(st, sites) {
  const s = missionStepNorm(st), sub = { do: s.do }, P = s.place, kind = missionPlaceKind(P), f = msFieldOf(P);
  const from = msFieldOf(s.from);
  const put = () => { if (kind === 'site') { const S = sites && sites[P.site]; sub.place = Object.assign({}, P, S && S.at ? { at: { x: S.at.x, z: S.at.z } } : {}); } else sub.place = P; };
  // (MISSIONS-P3) a site served by a strip (`field`): the step is flown to that strip, the site rides along (the marker)
  const served = kind === 'site' && sites && sites[P.site] && sites[P.site].field ? sites[P.site].field : null;
  if (s.do === 'carry') { if (from) sub.from = from; if (f) sub.to = f; else if (P) { put(); if (served) sub.to = served; } }
  else if (s.do === 'fly') { if (from) sub.from = from; if (f) sub.to = f; else if (P) put(); }
  else if (s.do === 'land' || s.do === 'deliver') { if (f) sub.to = f; else if (P) put(); }
  else if (s.do === 'photo') {
    if (f) { sub.do = 'survey'; if (from) sub.from = from; sub.at = f; }   // today's survey: the overflight of a field
    else { if (from) sub.from = from; if (P) put(); }
  } else if (s.do !== 'accept') { if (f) sub.at = f; else if (P) { put(); if (served) sub.at = served; } }
  if (s.goods != null) sub.goods = s.goods;
  if (msObj(s.load)) {
    const L = msClone(s.load);
    if (Array.isArray(L.pax)) { L.who = L.pax.slice(); L.pax = L.pax.length; }
    sub.load = L;
  }
  const R = msObj(s.require) ? s.require : {};
  if (R.when != null) sub.when = msClone(R.when);
  if (R.plane != null) sub.crit = msClone(R.plane);
  const rest = {};
  for (const k of Object.keys(R)) if (k !== 'when' && k !== 'plane') rest[k] = msClone(R[k]);
  if (Object.keys(rest).length) sub.require = rest;
  for (const k of ['medals', 'id', 'say', 'onDone', 'embark', 'disembark', 'split', 'auto']) if (s[k] != null) sub[k] = msClone(s[k]);
  msSiteTrack(sub.onDone, sites);
  return sub;
}
// one mission -> a contract record (normalised: what the career runs). ctx: { pack }
function missionToContract(m, ctx) {
  const M = missionNormalise(m), sites = msSites(ctx && ctx.pack);
  const r = { id: M.id, provider: M.provider, kind: M.kind, title: M.title, brief: M.brief };
  if (M.goods != null) r.goods = M.goods;
  r.stages = M.legs.map(L => { const st = { subs: L.steps.map(s => missionStepToSub(s, sites)) }; if (L.order != null && L.order !== 'any') st.order = L.order; return st; });
  for (const k of ['pay', 'rep', 'unlock', 'needs', 'repeat', 'followUp']) if (M[k] != null) r[k] = msClone(M[k]);
  for (const k of MISSION_RIDE.rec) if (k !== 'order' && M[k] != null) r[k] = msClone(M[k]);
  msSiteTrack(r.onDone, sites);
  if (r.timers == null && Array.isArray(M.stol) && M.stol.length) r.timers = [];
  if (M.order != null && M.order !== 'seq') r.order = M.order;
  return contractNormalise(r);
}
// one sub -> one step (the retrofit: a contract record read into the model)
function missionSubToStep(u) {
  const s = { do: u.do };
  if (u.do === 'survey') { s.do = 'photo'; if (u.from) s.from = { field: u.from }; s.place = { field: u.at }; }
  else {
    if (u.from) s.from = { field: u.from };
    if (u.to) s.place = { field: u.to };
    else if (u.at) s.place = { field: u.at };
    else if (u.place) s.place = msClone(u.place);
  }
  if (u.goods != null) s.goods = u.goods;
  if (u.load) { const L = msClone(u.load); if (Array.isArray(L.who)) { L.pax = L.who; delete L.who; } s.load = L; }
  const R = {};
  if (u.when != null) R.when = msClone(u.when);
  if (u.crit != null) R.plane = msClone(u.crit);
  if (msObj(u.require)) Object.assign(R, msClone(u.require));
  if (Object.keys(R).length) s.require = R;
  for (const k of ['medals', 'id', 'say', 'onDone', 'embark', 'disembark', 'split', 'auto']) if (u[k] != null) s[k] = msClone(u[k]);
  return s;
}
const MS_REPEAT_DEFAULT = rec => (rec.kind === 'job' ? null : false);
function missionFromContract(rec) {
  const r = contractNormalise(rec);
  const m = { id: r.id, provider: r.provider, kind: r.kind, title: r.title, brief: r.brief };
  if (r.goods != null) m.goods = r.goods;
  m.legs = r.stages.map(st => { const L = { steps: st.subs.map(missionSubToStep) }; if (st.order != null) L.order = st.order; return L; });
  m.pay = msClone(r.pay); m.rep = msClone(r.rep);
  if (r.unlock != null) m.unlock = msClone(r.unlock);
  if (rec.needs != null) m.needs = msClone(rec.needs);
  if (rec.repeat != null && rec.repeat !== MS_REPEAT_DEFAULT(r)) m.repeat = msClone(rec.repeat);
  if (r.kind === 'build' && rec.followUp) { const f = {}; for (const k of ['prefer', 'add']) if (rec.followUp[k] && rec.followUp[k].length) f[k] = msClone(rec.followUp[k]); if (Object.keys(f).length) m.followUp = f; }
  for (const k of MISSION_RIDE.rec) if (r[k] != null) m[k] = msClone(r[k]);
  if (Array.isArray(m.timers) && !m.timers.length && Array.isArray(m.stol) && m.stol.length) delete m.timers;
  return m;
}
// THE LEGACY PROJECTION: a record with the mission's ride-along fields taken off - what today's code reads (the gate
// holds the built-in pack's records to 72_'s, through this, key order aside)
function missionStrip(rec) {
  const r = msClone(rec);
  for (const k of MISSION_RIDE.rec) delete r[k];
  for (const st of r.stages || []) {
    for (const k of MISSION_RIDE.stage) delete st[k];
    for (const s of st.subs || []) { for (const k of MISSION_RIDE.sub) delete s[k]; if (s.load) for (const k of MISSION_RIDE.load) delete s.load[k]; }
  }
  return r;
}
// a canonical JSON (sorted keys): two records are the same record whatever order their keys were written in
function missionCanon(o) {
  if (Array.isArray(o)) return '[' + o.map(missionCanon).join(',') + ']';
  if (msObj(o)) return '{' + Object.keys(o).sort().filter(k => o[k] !== undefined).map(k => JSON.stringify(k) + ':' + missionCanon(o[k])).join(',') + '}';
  return JSON.stringify(o);
}

// ---- THE VALIDATOR ------------------------------------------------------------------------------------------------
// a mission's new fields -> [why]. ctx: { pack, fields, sites, spots, text }
function missionWhy(m, ctx) {
  ctx = ctx || {};
  const why = [], id = (m && m.id) || '(no id)', T = ctx.text || missionText(ctx.pack), F = ctx.fields || CONTRACT_FIELDS;
  const sites = ctx.sites || msSites(ctx.pack);
  const say = (v, at) => {
    if (!msObj(v)) { why.push(at + ': say is { who, text }'); return; }
    const w = missionPersonWhy(v.who, 'a speaker'); if (w) why.push(at + ': ' + w);
    if (!contractTextOk(v.text, T)) why.push(at + ': say.text key ' + v.text + ' does not resolve');
  };
  const people = (L, at, as) => {
    if (typeof L === 'number') { if (!(L >= 0 && L === Math.round(L))) why.push(at + ': a count of people must be a whole number'); return; }
    if (!Array.isArray(L)) { why.push(at + ': a list of person ids or a count'); return; }
    for (const p of L) { const w = typeof p === 'number' ? (p >= 1 && p === Math.round(p) ? '' : 'a count must be >= 1') : missionPersonWhy(p, as); if (w) why.push(at + ': ' + w); }
  };
  if (m.client != null) { const w = missionPersonWhy(m.client, 'the client'); if (w) why.push(id + ': ' + w); }
  const O = missionOrder(m.order || 'seq');
  if (!O) why.push(id + ': order ' + m.order + ' is not seq | any | choose:N');
  else if (O.kind === 'choose' && O.n > (m.legs || []).length) why.push(id + ': choose:' + O.n + ' of ' + (m.legs || []).length + ' legs');
  const stepIds = {}, stepLeg = {}, stepPos = {};
  (m.legs || []).forEach((L, i) => {
    const lo = missionOrder(L.order || 'any');
    if (!lo) why.push(id + ' leg ' + i + ': order ' + L.order + ' is not seq | any | choose:N');
    else if (lo.kind === 'choose' && lo.n > (L.steps || []).length) why.push(id + ' leg ' + i + ': choose:' + lo.n + ' of ' + (L.steps || []).length + ' steps');
    (L.steps || []).forEach((s, j) => {
      const at = id + ' ' + i + '.' + j;
      if (!MISSION_DO.includes(s.do)) { why.push(at + ': do ' + s.do + ' is not one of ' + MISSION_DO.join(' ')); return; }
      if (s.id != null) { if (typeof s.id !== 'string' || !s.id) why.push(at + ': a step id is a string'); else if (stepIds[s.id]) why.push(at + ': step id ' + s.id + ' twice'); else { stepIds[s.id] = 1; stepLeg[s.id] = i; stepPos[s.id] = j; } }
      const k = missionPlaceKind(s.place), allow = MISSION_PLACES_OF[s.do];
      if (k === null || !allow.includes(k)) why.push(at + ': ' + s.do + ' takes ' + allow.map(x => x || 'no place').join(' | ') + ', got ' + (k === null ? JSON.stringify(s.place) : (k || 'no place')));
      else { const w = missionPlaceWhy(s.place, { fields: F, sites, spots: ctx.spots }); if (w) why.push(at + ': ' + w); }
      if (s.from != null) { const f = msFieldOf(s.from); if (!f || !F[f]) why.push(at + ': from must be a field, got ' + JSON.stringify(s.from)); }
      if (s.do === 'photo' && missionPlaceKind(s.place) === 'field' && s.from == null) why.push(at + ': a photo over a field departs from a field (`from`: today\'s survey)');
      // (MISSIONS-P1) an IN-FLIGHT step (a pass, a photo or a fly to a point / gate / ring) is judged off the flight's
      // evidence by its id, and a timer starts / stops on ids: it needs one
      if (['pass', 'photo', 'fly'].includes(s.do) && ['pt', 'gate', 'ring'].includes(missionPlaceKind(s.place)) && !s.id) why.push(at + ': an in-flight ' + s.do + ' needs an id (its evidence, its timers)');
      if (s.do === 'wait' && !(s.require && s.require.waitMin != null)) why.push(at + ': wait needs require.waitMin');
      if (s.load && Array.isArray(s.load.pax)) people(s.load.pax, at + ' load.pax', 'a passenger');
      for (const e of ['embark', 'disembark']) if (s[e] != null) people(s[e], at + ' ' + e, 'a passenger');
      if (s.require != null) {
        if (!msObj(s.require)) why.push(at + ': require is an object');
        else {
          for (const q of Object.keys(s.require)) if (!MISSION_REQUIRE.includes(q)) why.push(at + ': require.' + q + ' is not one of ' + MISSION_REQUIRE.join(' '));
          const R = s.require;
          if (R.maxMin != null && !(msNum(R.maxMin) && R.maxMin > 0 && R.maxMin <= 1440)) why.push(at + ': require.maxMin is 1-1440 minutes');
          if (R.waitMin != null && !(msNum(R.waitMin) && R.waitMin > 0 && R.waitMin <= 1440)) why.push(at + ': require.waitMin is 1-1440 minutes');
          if (R.waitMin != null && s.do !== 'wait') why.push(at + ': require.waitMin on a ' + s.do + ' (wait only)');
          if (R.depart != null) {
            const D = R.depart, h = v => msNum(v) && v >= 0 && v <= 24;
            const ok = msObj(D) && Object.keys(D).length === 1 && ((D.after != null && h(D.after)) || (D.before != null && h(D.before)) || (Array.isArray(D.at) && D.at.length === 2 && D.at.every(h) && D.at[0] !== D.at[1]));
            if (!ok) why.push(at + ': require.depart is { after: h } | { before: h } | { at: [h0, h1] } (local hours)');
          }
          if (R.plane != null && !Array.isArray(R.plane)) why.push(at + ': require.plane is a list of criteria');
        }
      }
      if (s.say != null) say(s.say, at + ' say');
      if (s.do === 'talk' && s.say == null) why.push(at + ': talk needs a say');
      if (s.onDone != null) {
        if (!msObj(s.onDone)) why.push(at + ': onDone is an object');
        else {
          if (s.onDone.say != null) say(s.onDone.say, at + ' onDone.say');
          if (s.onDone.site != null) { const S = s.onDone.site; if (!msObj(S) || !sites[S.id] || !MISSION_SITE_STATES.includes(S.state)) why.push(at + ': onDone.site is { id (a pack site), state: ' + MISSION_SITE_STATES.join(' | ') + ' }'); }
          if (s.onDone.pay != null && !(msNum(s.onDone.pay) && s.onDone.pay >= 0)) why.push(at + ': onDone.pay is credits >= 0');
        }
      }
      if (s.split != null && !(msNum(s.split) && s.split >= 0)) why.push(at + ': split is seconds >= 0 (from the first checkpoint)');
    });
  });
  if (m.onDone != null) {
    if (!msObj(m.onDone)) why.push(id + ': onDone is an object');
    else {
      if (m.onDone.say != null) say(m.onDone.say, id + ' onDone.say');
      if (m.onDone.site != null) { const S = m.onDone.site; if (!msObj(S) || !sites[S.id] || !MISSION_SITE_STATES.includes(S.state)) why.push(id + ': onDone.site is { id (a pack site), state: ' + MISSION_SITE_STATES.join(' | ') + ' }'); }
      if (m.onDone.pay != null && !(msNum(m.onDone.pay) && m.onDone.pay >= 0)) why.push(id + ': onDone.pay is credits >= 0');
    }
  }
  if (m.rules != null) {
    if (!msObj(m.rules)) why.push(id + ': rules is an object');
    else for (const k of Object.keys(m.rules)) {
      const v = m.rules[k];
      if (!MISSION_RULES[k]) { why.push(id + ': rules.' + k + ' is not one of ' + Object.keys(MISSION_RULES).join(' ')); continue; }
      if (k === 'injury' && msObj(v)) {
        const B = typeof GEN_OCC !== 'undefined' && GEN_OCC.bands ? GEN_OCC.bands : null;
        const b = v.fail, okB = (msNum(b) && b >= 1 && b <= 4 && b === Math.round(b)) || (typeof b === 'string' && (!B || B.indexOf(b) >= 1));
        if (!okB) why.push(id + ': rules.injury.fail is a band 1-4 or its word (34_occupant GEN_OCC.bands)');
      } else if (k === 'strike' && msObj(v)) {
        if (!(msNum(v.penalty) && v.penalty >= 0 && v.penalty <= 60)) why.push(id + ': rules.strike.penalty is seconds, 0-60');
      } else if (!MISSION_RULES[k].includes(v)) why.push(id + ': rules.' + k + ' is ' + MISSION_RULES[k].join(' | '));
    }
  }
  if (m.timers != null) {
    if (!Array.isArray(m.timers)) why.push(id + ': timers is a list');
    else {
      const seen = {};
      m.timers.forEach((t, i) => {
        const at = id + ' timer ' + ((t && t.id) || i);
        if (!msObj(t) || typeof t.id !== 'string' || !t.id) { why.push(at + ': a timer has an id'); return; }
        if (seen[t.id]) why.push(at + ': timer id twice'); seen[t.id] = 1;
        for (const e of ['start', 'stop']) if (!stepIds[t[e]]) why.push(at + ': ' + e + ' names no step of the mission (' + t[e] + ')');
        // (MISSIONS-P1) a lap is flown in one flight over one leg (the tracker arms one leg at a time): start and stop
        // in the same leg, the start first
        if (stepIds[t.start] && stepIds[t.stop] && (stepLeg[t.start] !== stepLeg[t.stop] || stepPos[t.start] > stepPos[t.stop])) why.push(at + ': starts and stops in one leg, the start first');
        if (t.start === t.stop) why.push(at + ': starts and stops on the same step');
        const tg = t.target, inCourse = msObj(m.course) && Array.isArray(m.course.timers) && m.course.timers.includes(t.id);
        if (!(inCourse && tg == null) && !((msNum(tg) && tg > 0) || (msObj(tg) && msNum(tg.refKmh) && tg.refKmh > 0))) why.push(at + ': target is seconds or { refKmh }');
        if (t.medals != null && (!Array.isArray(t.medals) || !t.medals.length || t.medals.some(x => !['gold', 'silver', 'bronze'].includes(x && x.medal) || !(x.le > 0))))
          why.push(at + ': a medal is { medal: gold|silver|bronze, le: seconds }');
        if (t.regularity != null && t.regularity !== true) why.push(at + ': regularity is true');
        if (t.regularity && tg == null) why.push(at + ': a regularity lap needs its target');
        if (t.regularity && t.medals == null && !msIn(t.tol, 0.1, 600)) why.push(at + ': a regularity lap needs medals or tol');
        if (!t.regularity && t.tol != null) why.push(at + ': tol is a regularity lap\'s');
        if (t.ghost != null && msGhostOk(t.ghost, 's', ['splits'], at, why) && t.ghost.splits != null)
          for (const [k, v] of Object.entries(msObj(t.ghost.splits) ? t.ghost.splits : { '?': -1 }))
            if (!(stepLeg[k] === stepLeg[t.start] && stepPos[k] > stepPos[t.start] && stepPos[k] < stepPos[t.stop] && msIn(v, 0, t.ghost.s))) why.push(at + ': ghost.splits.' + k + ' is no step / time inside the lap');
      });
    }
  }
  if (m.course != null) {   // COMPETE
    const C = m.course, at = id + ' course', T = Array.isArray(m.timers) ? m.timers : [];
    if (!msObj(C) || !Array.isArray(C.timers) || C.timers.length < 2) why.push(at + ': course is { timers: [2+ ids], medals?, ghost? }');
    else {
      let prev = -1;
      for (const tid of C.timers) {
        const t = T.find(x => x && x.id === tid), leg = t && stepLeg[t.start];
        if (!t) why.push(at + ': ' + tid + ' is no timer of the mission');
        else if (leg != null && !(leg > prev)) why.push(at + ': ' + tid + ' not in a later leg');
        if (leg != null) prev = Math.max(prev, leg);
      }
      if (C.medals != null && !msMedalsOk(C.medals)) why.push(at + ': a medal is { medal, le }');
      const G = C.ghost, L = G && G.legs;
      if (G != null && msGhostOk(G, 's', ['legs'], at, why) && L != null && (!Array.isArray(L) || L.length !== C.timers.length || !L.every(v => msIn(v, 0, 1e5)) || Math.abs(L.reduce((a, v) => a + v, 0) - G.s) > 0.5))
        why.push(at + ': ghost.legs must add up');
    }
  }
  if (m.stol != null) {   // COMPETE
    const seen = {};
    for (const S of Array.isArray(m.stol) ? m.stol : [null]) {
      const at = id + ' stol ' + (S && S.id), ln = S && S.line;
      if (!msObj(S) || !S.id || seen[S.id]) { why.push(at + ': a STOL line has an id of its own'); continue; }
      seen[S.id] = 1;
      if (!['takeoff', 'landing', 'spot'].includes(S.kind)) why.push(at + ': kind is takeoff | landing | spot');
      if (!stepIds[S.stop]) why.push(at + ': stop names no step (' + S.stop + ')');
      if (S.medals != null ? !msMedalsOk(S.medals) || S.max != null : S.max != null && !msIn(S.max, 1, 2000)) why.push(at + ': medals or max (m), not both');
      if (S.ghost != null) msGhostOk(S.ghost, 'm', [], at, why);
      if (!Array.isArray(ln) || ln.length !== 2 || !ln.every(msXZ)) { why.push(at + ': line is [[x1, z1], [x2, z2]]'); continue; }
      const dx = ln[1][0] - ln[0][0], dz = ln[1][1] - ln[0][1], off = Math.abs((((S.dir - Math.atan2(dx, -dz) * 180 / Math.PI) % 180) + 180) % 180 - 90);
      if (!msIn(Math.hypot(dx, dz), 5, 200)) why.push(at + ': a line is 5-200 m long');
      if (!msIn(S.dir, 0, 360) || off > 15) why.push(at + ': dir is 15 deg off square at most');
    }
  }
  if (m.startFrom != null) {
    const S = m.startFrom, DS = typeof CONTRACT_DESIGNS !== 'undefined' ? CONTRACT_DESIGNS : {};
    if (!(S === 'player' || (typeof S === 'string' && DS[S]) || (msObj(S) && typeof S.build === 'string' && /\.json$/.test(S.build))))
      why.push(id + ': startFrom is player | a validated design id | { build: <file>.json }');
    if (m.kind !== 'build') why.push(id + ': startFrom on a ' + m.kind + ' (an aircraft order starts from a plane)');
  }
  if (m.prefs != null) {
    if (!Array.isArray(m.prefs)) why.push(id + ': prefs is a list');
    else {
      if (m.kind !== 'build') why.push(id + ': prefs on a ' + m.kind + ' (aircraft orders only)');
      const seen = {};
      for (const p of m.prefs) {
        const V = p && missionPrefValues(p.k), at = id + ' pref ' + (p && p.k);
        if (!V) { why.push(at + ': not one of ' + Object.keys(MISSION_PREF_KINDS).join(' ')); continue; }
        if (seen[p.k]) why.push(at + ': named twice'); seen[p.k] = 1;
        if (!V.includes(p.v)) why.push(at + ': ' + p.v + ' is not one of ' + V.join(' '));
        if (!MISSION_NEED.includes(p.need)) why.push(at + ': need is bonus | mandatory (the user: each item marked by the author)');
        if (p.need === 'bonus' && !(msNum(p.pct) && p.pct > 0 && p.pct <= 100)) why.push(at + ': a bonus pays pct (1-100)');
        if (p.need === 'mandatory' && p.pct != null) why.push(at + ': a mandatory preference pays no bonus');
      }
    }
  }
  if (m.delivery != null) {
    if (m.kind !== 'build') why.push(id + ': delivery on a ' + m.kind + ' (aircraft orders only)');
    if (!msObj(m.delivery) || Object.keys(m.delivery).some(k => !['sold', 'blueprint'].includes(k) || typeof m.delivery[k] !== 'boolean')) why.push(id + ': delivery is { sold: bool, blueprint: bool }');
  }
  if (m.route != null) {
    const R = typeof routeNormalise === 'function' ? routeNormalise(m.route) : (msObj(m.route) && Array.isArray(m.route.pts) ? m.route : null);
    if (!R || R.pts.length < 2) why.push(id + ': route is a drawn route record (38c_route.js) with 2+ points');
    else if (R.pts.length !== m.route.pts.length) why.push(id + ': the route has points routeNormalise drops');
  }
  if (m.rally != null) {
    if (!msObj(m.rally) || !(msNum(m.rally.refKmh) && m.rally.refKmh > 20) || (m.rally.r != null && !(msNum(m.rally.r) && m.rally.r > 0))) why.push(id + ': rally is { refKmh > 20, r? }');
    if (m.route == null) why.push(id + ': a rally needs its embedded route');
  }
  return why;
}
// THE PACK -> [why] (empty = valid). opts: { fields, spots, ids (contract ids `needs.after` may name besides the pack's) }
function missionPackValidate(pack, opts) {
  opts = opts || {};
  const why = [], P = pack || {};
  if (P.what !== MISSION_PACK_WHAT) why.push('what must be ' + MISSION_PACK_WHAT);
  if (P.v !== MISSION_PACK_V) why.push('v must be ' + MISSION_PACK_V + ' (got ' + P.v + ')');
  for (const k of ['campaigns', 'missions']) if (!Array.isArray(P[k])) why.push(k + ' is not a list');
  if (P.projects != null && !Array.isArray(P.projects)) why.push('projects is not a list');
  else if (Array.isArray(P.projects)) why.push(...missionProjectsWhy(Object.assign({}, P, { projects: P.projects.map(missionProjectNormalise) })));
  if (P.rules != null) why.push(...missionPackRulesWhy(P.rules));
  if (why.length) return why;
  const T = missionText(P), F = opts.fields || CONTRACT_FIELDS;
  if (P.clients != null) why.push(...missionClientsWhy(P.clients, T, F));
  if (P.start != null) why.push(...missionStartWhy(P.start));
  const PV = missionProvidersWith(P.clients);
  for (const k of Object.keys(P.text || {})) if (!msObj(P.text[k]) || typeof P.text[k].t !== 'string') why.push('text ' + k + ' is not { t }');
  // the sites
  const sites = {};
  for (const s of P.sites || []) {
    const at = 'site ' + (s && s.id);
    if (!msObj(s) || typeof s.id !== 'string' || !s.id) { why.push('a site has an id'); continue; }
    if (sites[s.id]) why.push(at + ': twice'); sites[s.id] = s;
    if (typeof s.asset !== 'string' || !s.asset) why.push(at + ': an asset (what stands there)');
    if (!msObj(s.at) || !msXZ([s.at.x, s.at.z]) || (s.at.hdg != null && !msNum(s.at.hdg))) why.push(at + ': at is { x, z, hdg? }');
    if (!MISSION_SITE_STATES.includes(s.state)) why.push(at + ': state is ' + MISSION_SITE_STATES.join(' | '));
    if (s.field != null && !(opts.fields || CONTRACT_FIELDS)[s.field]) why.push(at + ': field ' + s.field + ' is not a field (the strip that serves it)');
    if (s.track != null) { const m = /^(\w+):(\d+)$/.exec(s.track); if (!m || typeof CONTRACT_TRACKS === 'undefined' || !CONTRACT_TRACKS[m[1]] || +m[2] < 1 || +m[2] > CONTRACT_TRACKS[m[1]].max) why.push(at + ': track is <track>:<1..max> (76_stages)'); }
  }
  // the missions: ids once, each valid as a contract record and in its new fields
  const byId = {};
  for (const m of P.missions) {
    if (!msObj(m) || typeof m.id !== 'string' || !m.id) { why.push('a mission with no id'); continue; }
    if (byId[m.id]) why.push(m.id + ': mission id twice'); byId[m.id] = m;
  }
  const ids = Object.keys(byId).concat(opts.ids || []);
  const beats = typeof STORY_BEATS !== 'undefined' ? STORY_BEATS.map(b => b.id) : null;
  for (const m of P.missions) {
    if (!msObj(m) || !m.id) continue;
    if (m.tutorial != null) {
      const extra = Object.keys(m).filter(k => !['id', 'tutorial'].includes(k));
      if (extra.length) why.push(m.id + ': a tutorial listing is read-only (id, tutorial) - it carries ' + extra.join(', '));
      if (m.id !== 'story.' + m.tutorial) why.push(m.id + ': a tutorial listing is story.<beat>');
      if (beats && !beats.includes(m.tutorial)) why.push(m.id + ': no beat ' + m.tutorial + ' in 79_story.js');
      continue;
    }
    const n = missionNormalise(m);
    const rec = missionToContract(n, { pack: P });
    for (const w of contractValidate(rec, { mission: true, text: T, fields: F, ids, providers: PV })) why.push(w);
    for (const w of missionWhy(n, { pack: P, text: T, fields: F, sites, spots: opts.spots })) why.push(w);
    // (STORY-REVAMP) what its done, or a step's, gives: abilities (missionAbilityWhy)
    for (const od of [n.onDone].concat(...n.legs.map(L => L.steps.map(s => s.onDone)))) if (od && od.gives != null)
      for (const g of Array.isArray(od.gives) ? od.gives : [od.gives]) { const w = missionAbilityWhy(g); if (w) why.push(m.id + ': gives - ' + w); }
  }
  // the tree: containers once, their orders, every mission in one chapter at most, the cross-links resolve
  const boxes = {}, placed = {};
  for (const c of P.campaigns) {
    const at = 'campaign ' + (c && c.id);
    if (!msObj(c) || typeof c.id !== 'string' || !c.id) { why.push('a campaign has an id'); continue; }
    if (boxes[c.id] || byId[c.id]) why.push(at + ': id twice'); boxes[c.id] = c;
    if (c.title && !contractTextOk(c.title, T)) why.push(at + ': title key ' + c.title + ' does not resolve');
    if (c.provider != null && !PV[c.provider]) why.push(at + ': no provider ' + c.provider);
    const O = missionOrder(c.order);
    if (!O) why.push(at + ': order ' + c.order + ' is not seq | any | choose:N');
    else if (O.kind === 'choose' && O.n > (c.chapters || []).length) why.push(at + ': choose:' + O.n + ' of ' + (c.chapters || []).length + ' chapters');
    for (const h of c.chapters || []) {
      const hat = 'chapter ' + (h && h.id);
      if (!msObj(h) || typeof h.id !== 'string' || !h.id) { why.push(at + ': a chapter has an id'); continue; }
      if (boxes[h.id] || byId[h.id]) why.push(hat + ': id twice'); boxes[h.id] = h;
      if (h.title && !contractTextOk(h.title, T)) why.push(hat + ': title key ' + h.title + ' does not resolve');
      const HO = missionOrder(h.order);
      if (!HO) why.push(hat + ': order ' + h.order + ' is not seq | any | choose:N');
      else if (HO.kind === 'choose' && HO.n > (h.missions || []).length) why.push(hat + ': choose:' + HO.n + ' of ' + (h.missions || []).length + ' missions');
      for (const id of h.missions || []) {
        if (!byId[id]) why.push(hat + ': no mission ' + id);
        else if (placed[id]) why.push(hat + ': ' + id + ' is already in chapter ' + placed[id]);
        else placed[id] = h.id;
        const m = byId[id];
        if (m && c.tutorial && m.tutorial == null) why.push(hat + ': ' + id + ' in the tutorial campaign is not a tutorial listing');
        if (m && !c.tutorial && m.tutorial != null) why.push(hat + ': tutorial listing ' + id + ' outside the tutorial campaign');
        if (m && c.provider && m.tutorial == null && m.provider !== c.provider && !c.mixed) why.push(hat + ': ' + id + ' is ' + m.provider + '\'s, the campaign ' + c.provider + '\'s (mixed: true to allow)');
      }
    }
    // THE TUTORIAL (§7: it stays exactly as it is): read-only, phase 0, every beat once and in the story's order
    if (c.tutorial) {
      if (c.readonly !== true) why.push(at + ': the tutorial campaign is readonly');
      const listed = [].concat(...(c.chapters || []).map(h => h.missions || [])).map(id => byId[id] && byId[id].tutorial);
      if (beats && listed.join() !== beats.join()) why.push(at + ': lists ' + listed.join(' ') + ', the story is ' + beats.join(' '));
    }
  }
  for (const c of P.campaigns) for (const B of [c].concat((c && c.chapters) || [])) if (B && B.needs != null) {
    if (!msObj(B.needs) || !Array.isArray(B.needs.after)) why.push(B.id + ': needs is { after: [container ids] }');
    else for (const a of B.needs.after) if (!boxes[a]) why.push(B.id + ': needs.after names ' + a + ', no campaign or chapter');
  }
  // the built-in pack's account of 72_'s contracts
  if (P.legacy != null) {
    const L = P.legacy;
    if (!msObj(L) || !Array.isArray(L.retrofitted) || !Array.isArray(L.dropped)) why.push('legacy is { retrofitted: [id], dropped: [{ id, why }] }');
    else {
      for (const id of L.retrofitted) if (!byId[id]) why.push('legacy: retrofitted ' + id + ' is not a mission of the pack');
      for (const d of L.dropped) if (!msObj(d) || typeof d.id !== 'string' || typeof d.why !== 'string' || !d.why) why.push('legacy: a drop is { id, why }');
        else if (byId[d.id]) why.push('legacy: ' + d.id + ' is dropped and still a mission');
    }
  }
  return why;
}

// ---- THE PACK AS THE CAREER READS IT --------------------------------------------------------------------------------
// every (non-tutorial) mission as a contract record, by id
function missionPackContracts(pack) {
  const P = missionPackNormalise(pack), out = {};
  for (const m of P.missions) if (m.tutorial == null && m.id) out[m.id] = missionToContract(m, { pack: P });
  return out;
}
// THE INSTALL: a providers table (CONTRACT_PROVIDERS' shape) with each provider's authored lists filled from the pack's
// campaigns - a SEQ chapter of the provider's campaign is its `arc` (offered one at a time, in order: 74_ careerOfferIds),
// an ANY or a CHOOSE:N chapter's aircraft orders its `builds` and its other missions its `night` list (each offered once
// its needs are met: the night list's check - a validated design flies it - is the one a flying mission needs).
// (MISSIONS-P3) THE CONTAINERS ride on the records: a container is DONE when all its missions are (a choose:N chapter: N
// of them; a campaign: every chapter) -> `needs.of: [{ ids, n }]` on every mission behind it - a chapter's or a campaign's
// `needs.after`, the chapter before in a seq campaign; a choose:N chapter's missions carry `closed: { ids, n }` (offered
// only while fewer than n are done). 74_ careerNeedsOk reads both. HELD OUT, with the reason: a mission the runtime
// cannot run yet (contractRuntimeOk), a choose:N CAMPAIGN (N chapters of many: not expressible yet), a mission of
// another provider in a seq chapter (its arc is per provider).
// Pure: returns { providers, held: [{ id, why }], text }; the table handed in is not changed (its jobs, goods, fields
// kept). `text` is the pack's own words over the model's labels (MISSION_TEXT): the boot merges it into CONTRACT_TEXT
// with the providers, or the card reads a pack mission's keys as [keys].
function missionPackInstall(pack, providers) {
  const P = missionPackNormalise(pack), base = missionProvidersWith(P.clients, providers || CONTRACT_PROVIDERS), out = {}, held = [];
  const recs = missionPackContracts(P);
  const PN = missionProjectNeeds(P);   // PROJECTS: a step's missions offered while their project stands at that step
  // ...installed as one campaign per project (its steps as chapters, any order: needs.project does the gating)
  const CAMPS = P.campaigns.concat((P.projects || []).map(pj => ({ id: 'project:' + pj.id, provider: pj.client || '', order: 'any', needs: null,
    chapters: pj.steps.map(s => ({ id: 'project:' + pj.id + ':' + s.id, order: 'any', missions: s.missions.slice() })) })));
  for (const p of Object.keys(base)) out[p] = Object.assign({}, base[p], { arc: [], builds: [], night: [] });
  const boxes = {};
  for (const c of CAMPS) { boxes[c.id] = c; for (const h of c.chapters) boxes[h.id] = h; }
  // a container's DONE as conditions [{ ids, n }] (null: not expressible - a choose:N campaign)
  const chDone = h => { const O = missionOrder(h.order); return [{ ids: h.missions.slice(), n: O && O.kind === 'choose' ? O.n : h.missions.length }]; };
  const doneOf = id => { const B = boxes[id]; if (!B) return []; if (!B.chapters) return chDone(B);
    const O = missionOrder(B.order); return O && O.kind === 'choose' ? null : [].concat(...B.chapters.map(chDone)); };
  const needsOf = N => { if (!N || !Array.isArray(N.after)) return []; const L = N.after.map(doneOf); return L.some(x => x == null) ? null : [].concat(...L); };
  for (const c of CAMPS) {
    if (c.tutorial) continue;
    const all = [].concat(...c.chapters.map(h => h.missions)), CO = missionOrder(c.order);
    if (CO && CO.kind === 'choose') { for (const id of all) held.push({ id, why: 'campaign ' + c.id + ' is ' + c.order + ' (N chapters of many: no runtime yet)' }); continue; }
    const c0 = needsOf(c.needs);
    c.chapters.forEach((h, k) => {
      const O = missionOrder(h.order);
      const conds = c0 == null ? null : c0.concat(needsOf(h.needs) || [], CO && CO.kind === 'seq' && k > 0 ? chDone(c.chapters[k - 1]) : []);
      const closed = O && O.kind === 'choose' ? { ids: h.missions.slice(), n: O.n } : null;
      for (const id of h.missions) {
        let r = recs[id];
        if (!r) continue;
        if (conds == null || needsOf(h.needs) == null) { held.push({ id, why: 'its needs name a choose:N campaign (no runtime yet)' }); continue; }
        const rw = contractRuntimeOk(r);
        if (rw) { held.push({ id, why: rw }); continue; }
        const T = out[r.provider];
        if (!T) { held.push({ id, why: 'no provider ' + r.provider }); continue; }
        if (PN[id]) { r = msClone(r); r.needs = Object.assign({}, r.needs || { after: [], rep: 0 }, PN[id]); }
        if (conds.length || closed) {
          r = msClone(r);
          if (conds.length) r.needs = Object.assign({}, r.needs || { after: [], rep: 0 }, { of: msClone(conds) });
          if (closed) r.closed = closed;
        }
        if (O.kind === 'seq') { if (c.provider && r.provider !== c.provider) { held.push({ id, why: 'a seq chapter of ' + c.provider + ' holds ' + r.provider + '\'s mission (its arc is per provider)' }); continue; } T.arc.push(r); }
        else (r.kind === 'build' ? T.builds : T.night).push(r);
      }
    });
  }
  return { providers: out, held, text: Object.assign({}, MISSION_TEXT, msClone(P.text || {})) };
}

// ---- PROJECTS (13 Nov) ---------------------------------------------------------------------------------------------------
const MISSION_PROJECT_ORDERS = ['any', 'seq'];
function missionProjectNormalise(p) {
  const P = msObj(p) ? msClone(p) : {}, arr = v => (Array.isArray(v) ? v.filter(x => typeof x === 'string') : []);
  const R = msObj(P.requires) ? P.requires : {}, D = msObj(P.onDone) ? P.onDone : {};
  return { id: typeof P.id === 'string' ? P.id : '', name: typeof P.name === 'string' ? P.name : '', client: typeof P.client === 'string' ? P.client : '',
    requires: { projects: arr(R.projects), rep: msObj(R.rep) ? msClone(R.rep) : {}, abilities: arr(R.abilities) },
    offer: msObj(P.offer) ? msClone(P.offer) : null,
    steps: (Array.isArray(P.steps) ? P.steps : []).map((s, i) => { const S = msObj(s) ? s : {};
      const W = msObj(S.works) && msNum(S.works.days) ? { cost: msNum(S.works.cost) ? +S.works.cost : 0, days: +S.works.days } : null;
      const st = msObj(S.site) && typeof S.site.id === 'string' ? { id: S.site.id, state: S.site.state } : null;
      const o = { id: typeof S.id === 'string' && S.id ? S.id : 's' + (i + 1), order: MISSION_PROJECT_ORDERS.includes(S.order) ? S.order : 'any', missions: arr(S.missions), works: W, site: st };
      if (S.track != null) o.track = S.track;                    // STORY-REVAMP: the world stage this step builds ('<track>:<n>', 76_stages)
      if (S.gives != null) o.gives = arr(S.gives);               // ...and the machinery it gives (abilities: careerAbilityGrant)
      return o; }),
    onDone: { abilities: arr(D.abilities), projects: arr(D.projects), missions: arr(D.missions), clients: arr(D.clients) } };
}
// the projects' own refusals (missionPackValidate adds them): ids, steps, missions that exist, projects named that exist
function missionProjectsWhy(P) {
  const why = [], ids = new Set((P.missions || []).map(m => m.id)), pids = new Set();
  for (const p of P.projects || []) {
    if (!p.id) { why.push('a project without an id'); continue; }
    if (pids.has(p.id)) why.push('project ' + p.id + ' twice');
    pids.add(p.id);
    if (!p.steps.length) why.push('project ' + p.id + ' has no step');
    for (const s of p.steps) for (const m of s.missions) if (!ids.has(m)) why.push('project ' + p.id + ' step ' + s.id + ' names no mission ' + m);
    // STORY-REVAMP: a step's world stage is a track's value (never going down along the steps), what it gives an ability
    const at = {};
    for (const s of p.steps) {
      if (s.track != null) { const m = /^(\w+):(\d+)$/.exec(s.track), T = m && typeof CONTRACT_TRACKS !== 'undefined' ? CONTRACT_TRACKS[m[1]] : null;
        if (!m || !T || +m[2] < 1 || +m[2] > T.max) why.push('project ' + p.id + ' step ' + s.id + ': track is <track>:<1..max> (76_stages), got ' + JSON.stringify(s.track));
        else { if (+m[2] <= (at[m[1]] || 0)) why.push('project ' + p.id + ' step ' + s.id + ': track ' + s.track + ' does not go up'); at[m[1]] = +m[2]; } }
      for (const g of s.gives || []) { const w = missionAbilityWhy(g); if (w) why.push('project ' + p.id + ' step ' + s.id + ': ' + w); }
    }
    for (const g of p.onDone.abilities) { const w = missionAbilityWhy(g); if (w) why.push('project ' + p.id + ': ' + w); }
  }
  for (const p of P.projects || []) for (const r of p.requires.projects.concat(p.onDone.projects)) if (!pids.has(r)) why.push('project ' + p.id + ' names no project ' + r);
  return why;
}
// a project step's missions, as the install marks them: needs.project { id, step } (offered while the project stands at
// that step) and needs.projects (the projects it requires, done) - 74_ careerNeedsOk reads both
function missionProjectNeeds(P) {
  const out = {};
  for (const p of P.projects || []) p.steps.forEach((s, k) => { for (const m of s.missions) out[m] = { project: { id: p.id, step: k }, projects: p.requires.projects.slice() }; });
  return out;
}
// careerProjectsTick(doc, projects, now) -> { doc, events }: each open project's current step - its missions all done:
// its works start (their cost charged, ready `days` later on the career's clock); the works ready (or none): the step is
// done, its site takes its state (career.sites), the next step opens; the last step done: the project is done and its
// onDone applies (abilities into career.abilities; the projects it opens and its missions follow from being done).
// Pure; `now` the career's clock (seconds). A project is open when its requires are met (projects done, rep, abilities).
const MISSION_DAY_S = 86400;
function careerProjectsTick(doc, projects, now) {
  const d = msClone(doc), c = d.career, events = [];
  if (!c) return { doc, events };
  c.projects = msObj(c.projects) ? c.projects : {}; c.sites = msObj(c.sites) ? c.sites : {};
  c.abilities = Array.isArray(c.abilities) ? c.abilities : [];
  const done = new Set(((c.contracts && c.contracts.done) || []).map(r => r.id)), t = +now || 0;
  const open = p => p.requires.projects.every(id => (c.projects[id] || {}).done) && p.requires.abilities.every(a => c.abilities.includes(a))
    && Object.keys(p.requires.rep).every(k => ((c.providers && c.providers[k]) || { rep: 0 }).rep + 1e-9 >= +p.requires.rep[k]);
  let moved = true, guard = 0;
  while (moved && guard++ < 64) {
    moved = false;
    for (const p of projects || []) {
      const S = c.projects[p.id] || (c.projects[p.id] = { step: 0 });
      if (S.done || !open(p)) continue;
      const st = p.steps[S.step | 0];
      if (!st) { S.done = true; moved = true; continue; }
      if (!st.missions.every(id => done.has(id))) continue;
      if (st.works && !S.works) {
        S.works = { start: t, ready: t + st.works.days * MISSION_DAY_S, cost: st.works.cost };
        if (st.works.cost && typeof playerCharge === 'function') playerCharge(d, st.works.cost, 'works', p.id + ':' + st.id);
        events.push({ k: 'works', project: p.id, step: st.id, ready: S.works.ready, cost: st.works.cost });
        moved = true; continue;
      }
      if (st.works && t < S.works.ready) continue;
      S.step = (S.step | 0) + 1; S.works = null;
      if (st.site) { c.sites[st.site.id] = st.site.state; events.push({ k: 'site', id: st.site.id, state: st.site.state, project: p.id }); }
      // STORY-REVAMP: the step's world stage (the track moves like a contract's unlock: 74_ careerComplete) and its machinery
      const tm = /^(\w+):(\d+)$/.exec(st.track || '');
      if (tm) { c.tracks = msObj(c.tracks) ? c.tracks : {}; if ((c.tracks[tm[1]] || 0) < +tm[2]) { c.tracks[tm[1]] = +tm[2]; events.push({ k: 'unlock', unlock: st.track, project: p.id, step: st.id }); } }
      for (const g of st.gives || []) careerAbilityGrant(d, g, events, p.id + ':' + st.id);
      events.push({ k: 'step', project: p.id, step: st.id });
      if (S.step >= p.steps.length) {
        S.done = true;
        for (const a of p.onDone.abilities) careerAbilityGrant(d, a, events, p.id);
        events.push({ k: 'projectDone', project: p.id, abilities: p.onDone.abilities.slice(), projects: p.onDone.projects.slice(), missions: p.onDone.missions.slice(), clients: p.onDone.clients.slice() });
      }
      moved = true;
    }
  }
  return { doc: d, events };
}

// THE PROJECTS BOARD, AS A RECORD (STORY-REVAMP; the page draws it): every project of the pack as the career stands -
// -> [{ id, name, client, state: 'locked' | 'open' | 'done', needs: [project ids not done], step (index), steps: [{ id,
//      state: 'done' | 'current' | 'works' | 'later', missions: [{ id, done }], works: { days, cost } | null, ready (the
//      works' end, s) | null, track, gives, site }] }]. Pure.
function careerProjectsBoard(doc, projects, now) {
  const c = (doc && doc.career) || {}, P = c.projects || {}, done = new Set(((c.contracts && c.contracts.done) || []).map(r => r.id));
  return (projects || []).map(p => {
    const S = P[p.id] || { step: 0 }, needs = p.requires.projects.filter(id => !(P[id] || {}).done), k = S.done ? p.steps.length : (S.step | 0);
    return { id: p.id, name: p.name, client: p.client, state: S.done ? 'done' : needs.length ? 'locked' : 'open', needs, step: k,
      steps: p.steps.map((st, i) => ({ id: st.id, state: i < k ? 'done' : i > k ? 'later' : S.works ? 'works' : 'current',
        missions: st.missions.map(id => ({ id, done: done.has(id) })), works: st.works ? { days: st.works.days, cost: st.works.cost } : null,
        ready: i === k && S.works ? S.works.ready : null, track: st.track || null, gives: (st.gives || []).slice(), site: st.site ? st.site.id : null })) };
  });
}

// ---- THE PACK IN USE (MISSIONS-LIVE switch, 13 Nov: "the switch to mission packs: the loader") ----------------------------
// missionPackUse(pack, providers?, text?) -> { ok, n, held, why }: the pack installed (missionPackInstall) OVER the live
// tables - every provider's arc / builds / night replaced by the pack's, the pack's words merged into the text - so the
// career's offers, records and pay read the pack from then on (the generated jobs and the goods stay the providers').
// A pack that does not validate changes nothing. The page calls it once, before the career's first offers (?pack=).
function missionPackUse(pack, providers, text) {
  const base = providers || CONTRACT_PROVIDERS, T = text || CONTRACT_TEXT;
  const why = missionPackValidate(pack);
  if (why && why.length) return { ok: false, n: 0, held: [], why: why.slice(0, 5).join('; ') };
  // (STORY-REVAMP) the pack's own clients stand in the live table while it is in use (the pack before's leave)
  const N = missionPackNormalise(pack), mine = (N.clients || []).map(c => c.id);
  for (const p of Object.keys(base)) if (base[p].pack && !mine.includes(p)) delete base[p];
  const I = missionPackInstall(pack, base);
  let n = 0;
  for (const p of mine) if (I.providers[p] && I.providers[p].pack) base[p] = Object.assign({}, I.providers[p], { arc: [], builds: [], night: [] });
  for (const p of Object.keys(I.providers)) {
    if (!base[p]) continue;
    for (const k of ['arc', 'builds', 'night']) { base[p][k] = I.providers[p][k] || []; n += base[p][k].length; }
  }
  Object.assign(T, I.text || {});
  MISSION_RULES_LIVE = N.rules || null;                       // STORY-REVAMP: the career reads the pack's rules from now on
  MISSION_ID_LIVE = N.id || null;
  return { ok: true, n, held: I.held, why: '', projects: N.projects, rules: MISSION_RULES_LIVE, id: N.id, start: N.start || null };   // (PROJECTS: the page ticks them)
}

// ---- THE PACK'S RULES (STORY-REVAMP, the user 13 Nov: "NO GENERATED JOBS at all: everything deterministic") --------------
// pack.rules { jobs: 'generated' | 'none', shady: true | false, unflyable: 'hold' | 'offer' } - how the career fills its
// board while this pack is in use (74_ careerOfferIds). jobs 'none': no job is drawn from the seed - the board is the
// pack's missions and nothing else; shady false: no drawn "no questions asked" job either (an authored one is a mission
// like any other); unflyable 'offer': a mission no validated design can fly is offered all the same (the user 16 Nov:
// "this is a game about building planes" - the player builds the plane; 'hold' keeps it off the board, as today). A pack
// that states no rules keeps today's board (the built-in pack). The Trust's loan job stays: one fixed errand, not a draw.
const MISSION_PACK_RULES = { jobs: ['generated', 'none'], shady: [true, false], unflyable: ['hold', 'offer'] };
let MISSION_RULES_LIVE = null, MISSION_ID_LIVE = null;
const missionPackRules = () => MISSION_RULES_LIVE;
const missionPackId = () => MISSION_ID_LIVE;                    // the pack in use (null: none yet - the tables as built)
function missionPackRulesNorm(r) {
  const R = msObj(r) ? r : {}, o = {};
  for (const k of Object.keys(MISSION_PACK_RULES)) if (R[k] !== undefined) o[k] = R[k];
  return o;
}
function missionPackRulesWhy(r) {
  if (!msObj(r)) return ['rules is not an object'];
  const why = [];
  for (const k of Object.keys(r)) {
    if (!MISSION_PACK_RULES[k]) why.push('rules.' + k + ' is not a rule (' + Object.keys(MISSION_PACK_RULES).join(', ') + ')');
    else if (!MISSION_PACK_RULES[k].includes(r[k])) why.push('rules.' + k + ' is ' + MISSION_PACK_RULES[k].join(' | ') + ', got ' + JSON.stringify(r[k]));
  }
  return why;
}
// THE PACK'S OWN CLIENTS (STORY-REVAMP; the user 13 Nov: "AERO CLUB (new client)"): pack.clients [{ id, name, desc, track?,
// fields, person?, colour? }] - a provider that exists while the pack is in use (CONTRACT_PROVIDERS' row shape: no job
// table, no goods; its words are the pack's: `name`, `desc` and prov.<id>.short). person: a GAME_PEOPLE id, its face
function missionClientNormalise(c) {
  const C = msObj(c) ? c : {}, id = typeof C.id === 'string' ? C.id : '';
  const o = { id, name: typeof C.name === 'string' ? C.name : 'prov.' + id + '.name', desc: typeof C.desc === 'string' ? C.desc : 'prov.' + id + '.desc',
    track: typeof C.track === 'string' ? C.track : null, fields: Array.isArray(C.fields) ? C.fields.filter(f => typeof f === 'string') : [] };
  if (C.person != null) o.person = C.person;
  if (C.colour != null) o.colour = C.colour;
  return o;
}
function missionClientsWhy(L, T, F) {
  if (!Array.isArray(L)) return ['clients is not a list'];
  const why = [], seen = {};
  for (const c0 of L) {
    const c = missionClientNormalise(c0), at = 'client ' + c.id;
    if (!/^[a-z][a-z0-9]*$/.test(c.id)) { why.push('a client has an id (a lowercase word), got ' + JSON.stringify(c.id)); continue; }
    if (seen[c.id]) why.push(at + ': twice'); seen[c.id] = 1;
    const B = typeof CONTRACT_PROVIDERS !== 'undefined' ? CONTRACT_PROVIDERS[c.id] : null;
    if (B && !B.pack) why.push(at + ': a provider of the game already (72_contract_data.js)');
    for (const k of [c.name, c.desc, 'prov.' + c.id + '.short']) if (!contractTextOk(k, T)) why.push(at + ': text key ' + k + ' does not resolve');
    for (const f of c.fields) if (!F[f]) why.push(at + ': field ' + f + ' is not a field');
    if (c.track != null && (typeof CONTRACT_TRACKS === 'undefined' || !CONTRACT_TRACKS[c.track])) why.push(at + ': no track ' + c.track);
    if (c.person != null) { const w = missionPersonWhy(c.person, 'its person'); if (w) why.push(at + ': ' + w); }
    if (c.colour != null && !/^#[0-9a-f]{6}$/i.test(c.colour)) why.push(at + ': colour is #rrggbb');
  }
  return why;
}
// a providers table with the pack's clients in it (the table handed in is not changed)
function missionProvidersWith(clients, base) {
  const B = base || (typeof CONTRACT_PROVIDERS !== 'undefined' ? CONTRACT_PROVIDERS : {});
  if (!Array.isArray(clients) || !clients.length) return B;
  const out = Object.assign({}, B);
  for (const c0 of clients) { const c = missionClientNormalise(c0); if (c.id && !(B[c.id] && !B[c.id].pack)) out[c.id] = Object.assign({ base: 0, goods: [], jobs: [], arc: [], builds: [], night: [], pack: true }, c); }
  return out;
}
// THE START (STORY-REVAMP; the user 13 Nov: "no buying machinery ... Start = tube and fabric ... Old hangar -> metal shop"):
// pack.start { sheds: { <hangar id>: { without: [kit ids] } } } - the kits a career on this pack does NOT start with in
// that hangar; a 'kit:<id>' ability puts one back (careerAbilityGrant). careerPackAdopt(doc, use) applies it ONCE a
// career (career.pack { id, without }), and drops an accepted mission no table knows any more (a career begun on
// another pack) -> { doc, notes: [..] }; the same document when there is nothing to do.
function missionStartWhy(S) {
  const why = [], H = msObj(S.sheds) ? S.sheds : {};
  for (const k of Object.keys(S)) if (k !== 'sheds') why.push('start.' + k + ' is not known (sheds)');
  for (const h of Object.keys(H)) {
    const W = H[h] && H[h].without;
    if (!Array.isArray(W) || !W.length) { why.push('start.sheds.' + h + ': without is a list of kits'); continue; }
    for (const k of W) if (k === 'park' || (typeof HANGAR_KITS !== 'undefined' && !HANGAR_KITS[k])) why.push('start.sheds.' + h + ': ' + (k === 'park' ? 'the bare shed stays' : 'no hangar kit ' + k));
  }
  return why;
}
function careerPackAdopt(doc, use) {
  const c = doc && doc.career, U = use || {};
  if (!c || doc.mode !== 'career' || !U.id) return { doc, notes: [] };
  const notes = [], d = msClone(doc), C = d.career.contracts;
  if (!d.career.pack || d.career.pack.id !== U.id) {
    const without = {}, H = (U.start && U.start.sheds) || {}, has = Array.isArray(d.career.abilities) ? d.career.abilities : [];
    for (const h of Object.keys(H)) {
      const S = d.sheds && d.sheds[h];
      if (!S) continue;
      without[h] = H[h].without.slice();
      const out = without[h].filter(k => (S.kits || []).includes(k) && !has.includes('kit:' + k));
      if (out.length) { S.kits = S.kits.filter(k => !out.includes(k)); notes.push(h + ': starts without ' + out.join(', ')); }
    }
    d.career.pack = { id: U.id, without };
  }
  if (C && typeof careerContract === 'function') {
    const gone = C.accepted.filter(id => !careerContract(d, id));
    if (gone.length) { C.accepted = C.accepted.filter(id => !gone.includes(id)); for (const id of gone) delete C.live[id];
      if (gone.includes(C.tracked)) C.tracked = C.accepted[0] || null; notes.push('no longer on any board: ' + gone.join(', ')); }
  }
  return notes.length || !doc.career.pack || doc.career.pack.id !== U.id ? { doc: d, notes } : { doc, notes };
}
// THE ABILITIES (what a project, a step or a mission GIVES - the user 13 Nov: "no buying machinery. A contract/project
// GIVES the machinery"): a word kept once in career.abilities. 'tech:<n>' opens the machine shop's segment n (79b: never
// down); 'kit:<id>' a hangar kit's machines (26_ HANGAR_KITS); any other word is the pack's own (a requires.abilities key)
function missionAbilityWhy(a) {
  if (typeof a !== 'string' || !/^[a-z][\w.-]*(:[\w.-]+)?$/.test(a)) return 'an ability is a word or <kind>:<id>, got ' + JSON.stringify(a);
  const m = /^(tech|kit):(.+)$/.exec(a);
  if (m && m[1] === 'tech' && !(typeof TECH_SEGS !== 'undefined' ? TECH_SEGS[m[2]] : /^[1-3]$/.test(m[2]))) return 'no machine shop segment ' + m[2];
  if (m && m[1] === 'kit' && typeof HANGAR_KITS !== 'undefined' && !HANGAR_KITS[m[2]]) return 'no hangar kit ' + m[2];
  return '';
}
function careerAbilityGrant(d, a, events, from) {
  const c = d.career;
  c.abilities = Array.isArray(c.abilities) ? c.abilities : [];
  if (c.abilities.includes(a)) return false;
  c.abilities.push(a);
  const m = /^tech:(\d+)$/.exec(a);
  if (m && c.tech && typeof techNormalise === 'function') { const t = techNormalise(c.tech); t.seg = Math.max(t.seg, Math.min(TECH_MAX, +m[1])); c.tech = t; }
  // 'kit:<id>': the kit's machines stand in every hangar the career's start took them out of (careerPackAdopt), in the
  // kits' own order - "a contract/project gives the machinery ... popping up in the hangar"
  const k = /^kit:(.+)$/.exec(a), W = k && c.pack && c.pack.without;
  if (k && W && d.sheds) for (const h of Object.keys(W)) {
    const S = d.sheds[h];
    if (!S || !W[h].includes(k[1]) || (S.kits || []).includes(k[1])) continue;
    const all = (S.kits || []).concat([k[1]]), order = typeof HANGAR_KITS_DEFAULT !== 'undefined' ? HANGAR_KITS_DEFAULT : all;
    S.kits = order.filter(x => all.includes(x)).concat(all.filter(x => !order.includes(x)));
  }
  if (events) events.push({ k: 'gives', what: a, from: from || null });
  return true;
}

// ---- THE REWARD (the editor's live line) ----------------------------------------------------------------------------
// -> { pay: contractPay's parts (what the map's card shows), paid: contractPayTotal with no bonus (what careerComplete
//      pays), best: every bonus earned (the gold medal, each criterion beaten by its margin), prefs: the bonus
//      preferences' pct (phase 2 pays them), why: contractRuntimeOk's ('' = the runtime runs it today) }
function missionReward(m, ctx) {
  const rec = missionToContract(m, ctx), pay = contractPay(rec, ctx && ctx.fields), crit = contractCrit(rec), got = {};
  for (const b of (rec.pay && rec.pay.bonus) || []) {
    const c = crit.find(x => x.k === b.crit);
    if (c && msNum(c.v) && msNum(b.by)) got[c.k] = c.op === '>=' ? c.v * (1 + b.by) + 1e-6 : c.v * (1 - b.by) - 1e-6;
  }
  const medals = contractSubsOf(rec).some(s => s.medals) || (rec.timers || []).some(t => t.medals);
  const prefs = (rec.prefs || []).filter(p => p.need === 'bonus').reduce((a, p) => a + (p.pct || 0), 0);
  return { pay, paid: contractPayTotal(rec, {}, null), best: contractPayTotal(rec, got, medals ? 'gold' : null), prefs, why: contractRuntimeOk(rec) };
}

// ---- THE RALLY (§3.3, §7: "checkpoints and split targets are worked out automatically from the hidden route, and the
// author can override them") -----------------------------------------------------------------------------------------
// -> a new mission: its rally leg's checkpoints rebuilt from the embedded route - one `pass` over each route point
// (a point place of the rally's radius, the drawn altitude as a band of +-alt), a split (s from the first checkpoint) at
// the reference speed along the route, and the `rally` timer from the first to the last. An AUTHORED checkpoint (auto
// absent or false, same id) keeps its place and split; an authored split on an auto checkpoint is kept too (`split`
// written with auto: 'place'). Other legs are untouched. opts: { refKmh, r, band (m), leg (the leg index) }
function missionRallyDerive(m, opts) {
  const M = missionNormalise(m), R = M.route && (typeof routeNormalise === 'function' ? routeNormalise(M.route) : M.route);
  if (!R || !Array.isArray(R.pts) || R.pts.length < 2) return M;
  const o = Object.assign({ refKmh: 150, r: 300, band: 150 }, M.rally || {}, opts || {});
  const v = o.refKmh / 3.6;
  let li = o.leg != null ? o.leg : M.legs.findIndex(L => L.rally);
  if (li < 0) { M.legs.push({ rally: true, order: 'seq', steps: [] }); li = M.legs.length - 1; }
  const L = M.legs[li], old = {};
  for (const s of L.steps || []) if (s.id) old[s.id] = s;
  let d = 0;
  L.rally = true; L.order = 'seq';
  L.steps = R.pts.map((p, i) => {
    if (i) d += Math.hypot(p.x - R.pts[i - 1].x, p.z - R.pts[i - 1].z);
    const id = 'cp' + (i + 1), was = old[id];
    if (was && !was.auto) return was;                           // authored: kept whole
    const s = { id, do: 'pass', place: { pt: [Math.round(p.x), Math.round(p.z)], r: o.r, alt: { min: Math.round(p.alt - o.band), max: Math.round(p.alt + o.band), ref: p.ref } },
                split: Math.round(d / v), auto: true };
    if (was && was.auto === 'place' && msNum(was.split)) { s.split = was.split; s.auto = 'place'; }
    return s;
  });
  const timers = (M.timers || []).filter(t => t.id !== 'rally');
  timers.push({ id: 'rally', start: 'cp1', stop: 'cp' + R.pts.length, target: L.steps[L.steps.length - 1].split || Math.round(d / v), splits: true });
  M.timers = timers;
  M.rally = { refKmh: o.refKmh, r: o.r };
  return M;
}

// ---- THE TUTORIAL (§7: the tutorial missions stay exactly as they are - listed, marked "tutorial / phase 0", read-only)
// -> [{ id, beat, title, brief, goal, tim, readonly: true, phase: 0 }] off 79_story.js's beats (empty without it)
function missionTutorial() {
  if (typeof STORY_BEATS === 'undefined') return [];
  return STORY_BEATS.map(b => ({ id: 'story.' + b.id, beat: b.id, title: b.title, brief: b.brief, goal: msClone(b.goal),
    tim: (typeof STORY_TIM !== 'undefined' && STORY_TIM[b.id]) ? STORY_TIM[b.id].slice() : [], readonly: true, phase: 0 }));
}

// ---- THE BUILT-IN PACK, FROM TODAY'S CONTRACTS (the retrofit; tools/_missions_retrofit.js writes it) ----------------
// One campaign per provider (its client the owner of every mission): the arc a SEQ chapter, the standalone aircraft
// orders and the night work ANY chapters; each mission read from its record (missionFromContract), its completion line
// (72_'s ct.<id>.done, when written) said by the client; the tutorial a read-only campaign. opts.dropped: [{ id, why }]
function missionPackFromContracts(opts) {
  opts = opts || {};
  const drop = {};
  for (const d of opts.dropped || []) drop[d.id] = d.why;
  const T = typeof CONTRACT_TEXT !== 'undefined' ? CONTRACT_TEXT : {};
  const pack = { what: MISSION_PACK_WHAT, v: MISSION_PACK_V, id: 'builtin', title: 'The built-in missions (72_contract_data.js, retrofitted)',
                 campaigns: [], missions: [], sites: [], text: {}, legacy: { retrofitted: [], dropped: (opts.dropped || []).map(msClone) } };
  for (const p of Object.keys(CONTRACT_PROVIDERS)) {
    const Pr = CONTRACT_PROVIDERS[p], client = peopleClientOf(p);
    const C = { id: 'prov.' + p, title: Pr.name, provider: p, order: 'any', chapters: [] };
    const lists = [['arc', 'seq'], ['builds', 'any'], ['night', 'any']];
    for (const [k, order] of lists) {
      const recs = (Pr[k] || []).filter(r => !(r.id in drop));
      if (!recs.length) continue;
      C.chapters.push({ id: p + '.' + k, title: 'ms.chapter.' + k, order, missions: recs.map(r => r.id) });
      for (const r of recs) {
        const m = missionFromContract(r);
        if (client) m.client = client;
        const done = 'ct.' + r.id + '.done';
        if (client && T[done]) m.onDone = { say: { who: client, text: done } };
        pack.missions.push(m);
        pack.legacy.retrofitted.push(r.id);
      }
    }
    pack.campaigns.push(C);
  }
  const tut = missionTutorial();
  if (tut.length) {
    pack.campaigns.push({ id: 'tutorial', title: 'ms.campaign.tutorial', tutorial: true, readonly: true, phase: 0, order: 'seq',
                          chapters: [{ id: 'tutorial.beats', title: 'ms.chapter.tutorial', order: 'seq', missions: tut.map(t => t.id) }] });
    for (const t of tut) pack.missions.push({ id: t.id, tutorial: t.beat });
  }
  return pack;
}
// ===========================================================================
// THE MISSION RUNTIME (MISSIONS-P1/P2) — what a mission record (73b_missions.js
// read it into 73_contracts.js's record) needs at run time, beyond today's
// stop-by-stop contract: the aircraft order's preferences, its delivery (the
// airframe sold to the client, the blueprint kept) and its profit; the failure
// rules; the timers on step groups; the IN-FLIGHT TRACKER (point places, gates,
// rings: hit between two samples of the flight); the at-stop judges of the new
// verbs (photo pass park wait talk); the map's marker data.
// futureDesigns/MISSIONS-2026-10-25.md §3.1-§3.6, §7. GATE MISSIONS holds it.
// ===========================================================================
// THE SEAMS (pure everywhere; the page feeds samples and draws):
//   the flight   the page runs missionTrackNew(rec, live) at departure for each accepted contract with in-flight
//                objectives, missionTrackStep(T, sample) every sample (sample: { t s, x, z, y m MSL, agl? m }), shows
//                the step's events (a photo's shutter + its line, a gate passed, a split), and hands
//                missionTrackEvidence(T) in the stop record (`tracks: { <contract id>: evidence }`, 75_ careerStopRecord)
//   the stop     73_ contractSubOnStop asks missionStepOnStop for the new verbs and for a fly to a point; 74_
//                contractOnStop asks missionTimerOnSub for a step a timer stops on (the medal, the target); 74_
//                careerOnStop asks missionRulesJudge first (a mission failed: careerFail, offered again: the restart)
//   the order    73_ contractSubOnStop asks missionPrefsJudge of a delivery (the delivered spec on the stop record);
//                74_ careerComplete hands the airframe over (contractDelivery) and states the profit (contractProfit)
//   the map      missionMarkers(rec, live) -> what the map and the 3-D world draw (a local session draws them)
// HEADINGS are compass degrees on the island's map: 0 = north = -z, 90 = east = +x (MAP_PACK's rule: -z is north).
// COMPETE: HANDOVER COMPETE-SCORE (a sample may add gnd v hdg pitch roll)
// ===========================================================================

const MISSION_RUN_V = 1;
// the in-flight verbs: hit between two samples of the flight, judged at the next stop from the stop's evidence
const MISSION_FLIGHT_KINDS = ['pt', 'gate', 'ring'];
const msrClone = o => JSON.parse(JSON.stringify(o));
const msrNum = v => typeof v === 'number' && isFinite(v);
const msrDeg = (dx, dz) => ((Math.atan2(dx, -dz) * 180 / Math.PI) + 360) % 360;   // the compass heading of a motion
const msrDiff = (a, b) => { const d = Math.abs(((a - b) % 360 + 540) % 360 - 180); return d; };
const msrKind = p => (!p || typeof p !== 'object' ? null : ['pt', 'gate', 'ring', 'spot', 'site', 'field'].find(k => p[k] != null) || null);
// is a sub an in-flight objective (its place a point, a gate or a ring)
const missionInFlight = s => !!s && ['pass', 'photo', 'fly'].includes(s.do) && MISSION_FLIGHT_KINDS.includes(msrKind(s.place));

// ---- THE PREFERENCES (§3.6, §7: each item bonus | mandatory) ------------------------------------------------------------
// a spec's value for a preference kind (73b MISSION_PREF_KINDS' `of`), or null
function missionPrefOf(spec, k) {
  const S = spec || {}, E = Array.isArray(S.engines) ? S.engines : [];
  if (k === 'engines') return E.length || null;
  if (k === 'thrust') { if (!E.length) return null; const e = E[0]; return (e.mount === 'pusher' || e.aim === 'pusher') ? 'pusher' : 'tractor'; }
  if (k === 'wing') return (S.wing && S.wing.position) || null;
  if (k === 'tail') return (S.tail && S.tail.type) || null;
  if (k === 'gear') return typeof stripGear === 'function' && stripGear(S) === 'floats' ? 'floats' : ((S.gear && S.gear.type) || null);
  if (k === 'canopy') return (S.cabin && S.cabin.canopy && S.cabin.canopy.style) || null;
  if (k === 'suspension') return (S.gear && S.gear.suspension) || null;
  return null;
}
// a delivered spec against the order's preferences -> { ok, why, got: { 'pref.<k>': true }, pct, rows }. A mandatory one
// unmet refuses the delivery; a bonus one met adds its pct to the pay (73_ contractPayTotal reads got)
function missionPrefsJudge(prefs, spec) {
  const rows = [], got = {}, miss = [];
  let pct = 0;
  for (const p of prefs || []) {
    const v = missionPrefOf(spec, p.k), met = v != null && String(v) === String(p.v);
    rows.push({ k: p.k, want: p.v, got: v, need: p.need, met });
    if (met) { got['pref.' + p.k] = true; if (p.need === 'bonus') pct += p.pct || 0; }
    else if (p.need === 'mandatory') miss.push(p.k + ' ' + p.v + ' (built: ' + (v == null ? 'none' : v) + ')');
  }
  return { ok: !miss.length, why: miss.length ? 'a must: ' + miss.join(', ') : '', got, pct, rows };
}

// ---- THE DELIVERY AND THE PROFIT (§7: "we paid to manufacture the plane; it is sold to the client at a higher price
// and is no longer ours"; "the BLUEPRINT is saved automatically") -----------------------------------------------------------
// an order's delivery: the record's, else the build kind's default (sold, the blueprint kept); null for anything else
// THE HAND-OVER WAITS FOR THE PAGE (Game + A0, 27 Oct): selling the airframe takes it out of the save, so until the page
// also takes it out of the world and saves its blueprint (MUST-WIRE 5) nothing is sold - an order is delivered, paid
// and completed, and the airframe stays ours. The page calls missionHandoverWired(true) once it does both; opts.wired
// overrides it for one call (the gate, the editor's card).
let MISSION_HANDOVER_WIRED = false;
function missionHandoverWired(on) { if (on !== undefined) MISSION_HANDOVER_WIRED = !!on; return MISSION_HANDOVER_WIRED; }
function contractDelivery(rec, opts) {
  if (!rec || rec.kind !== 'build') return null;
  const D = rec.delivery && typeof rec.delivery === 'object' ? rec.delivery : {};
  const wired = opts && opts.wired != null ? !!opts.wired : MISSION_HANDOVER_WIRED;
  return { sold: wired && D.sold !== false, blueprint: wired && D.blueprint !== false, wired };
}
// the profit line: what the client pays less what the airframe cost us (the economy's price when it was made: 76_
// econMaterialise's `paid`); cost unknown -> profit null
const contractProfit = (pay, cost) => ({ pay, cost: msrNum(cost) ? cost : null, profit: msrNum(cost) ? pay - cost : null });
// the blueprint's name: the career slot's without its career tag (74_ CAREER_SLOT_TAG ' @<id>')
const missionBlueprintName = slot => String(slot || '').replace(/ @[\w.-]+$/, '');

// ---- THE FAILURE RULES (§3.4: a full crash, anyone harmed, the freight harmed -> fail; damage assessed) ---------------------
// the stop record's facts: wrecked / how 'crashed'; occ [{ name, band }] (34_occupant genOccWire's bands, 0 unharmed ..
// 4); freight { harmed } (or a wreck with a load aboard); structural { damaged, why }. -> { fail: '' | why, assess }
function missionRulesJudge(rec, stop) {
  const R = rec && rec.rules, S = stop || {};
  if (!R || typeof R !== 'object') return { fail: '', assess: null };
  const crashed = !!S.wrecked || S.how === 'crashed';
  if (R.crash === 'fail' && crashed) return { fail: 'the aeroplane crashed', assess: null };
  if (R.injury != null && R.injury !== 'ignore') {
    const B = typeof GEN_OCC !== 'undefined' && GEN_OCC.bands ? GEN_OCC.bands : null;
    let thr = R.injury === 'fail' ? 1 : (R.injury && R.injury.fail);
    if (typeof thr === 'string') thr = B ? B.indexOf(thr) : -1;
    const worst = Array.isArray(S.occ) ? S.occ.reduce((a, o) => Math.max(a, (o && msrNum(o.band)) ? o.band : 0), 0) : 0;
    if (thr >= 1 && worst >= thr) return { fail: 'someone aboard was hurt' + (B ? ' (' + B[worst].toLowerCase() + ')' : ''), assess: null };
  }
  if (R.freight === 'fail') {
    const L = S.load || {}, aboard = (L.kg || 0) > 0 || (Array.isArray(L.items) && L.items.length > 0);
    if ((S.freight && S.freight.harmed) || (crashed && aboard)) return { fail: 'the freight was damaged', assess: null };
  }
  if (R.strike === 'fail') {
    const ev = S.tracks && rec && S.tracks[rec.id], n = ev && Array.isArray(ev.strikes) ? ev.strikes.length : 0;
    if (n) return { fail: n === 1 ? 'a gate or a ring was hit' : n + ' gates or rings were hit', assess: null };
  }
  const dmg = S.structural && S.structural.damaged;
  if (R.damage === 'fail' && dmg) return { fail: 'the airframe was damaged' + (S.structural.why ? ' (' + S.structural.why + ')' : ''), assess: null };
  return { fail: '', assess: R.damage === 'assess' ? { damaged: !!dmg, why: (S.structural && S.structural.why) || null } : null };
}

// ---- THE TIMERS (§3.3: a group of steps timed from a start step to a stop step) --------------------------------------------
// the subs of a record in mission order (stage by stage), with their stage and index
const msrSubs = rec => [].concat(...((rec && rec.stages) || []).map((st, i) => (st.subs || []).map((s, j) => ({ s, i, j }))));
// a place's plan point (73_ contractPlaceXZ; a ring's centre; a site's position)
const msrXZ = (p, F) => (typeof contractPlaceXZ === 'function' ? contractPlaceXZ(p, F) : null);
// a timer's target in seconds: written, or { refKmh }: the steps' places from start to stop, in order, at that speed
function missionTimerTarget(rec, t, fields) {
  if (!t) return null;
  if (msrNum(t.target)) return t.target;
  if (!t.target || !msrNum(t.target.refKmh) || !(t.target.refKmh > 0)) return null;
  const L = msrSubs(rec), a = L.findIndex(x => x.s.id === t.start), b = L.findIndex(x => x.s.id === t.stop);
  if (a < 0 || b < a) return null;
  let d = 0, prev = null;
  for (const x of L.slice(a, b + 1)) {
    const q = msrXZ(x.s.place || x.s.to || x.s.at, fields);
    if (q && prev) d += Math.hypot(q[0] - prev[0], q[1] - prev[1]);
    if (q) prev = q;
  }
  return Math.round(d / (t.target.refKmh / 3.6));
}
// ONE STEP a timer STOPS on, done at a stop, judged from the flight's lap (stop.tracks[rec.id].timers): the medal (its
// best band), or the target to beat (no medals) - over it, or no lap timed, the step is NOT done (fly it again).
// r: contractSubOnStop's result -> the result (r itself when no timer stops on the step)
const msrBand = (medals, v) => medals.slice().sort((a, b) => a.le - b.le).find(x => v <= x.le) || null;
function msrJudge(r, M, v, cap, why, add) {
  if (M && M.length) { const m = msrBand(M, v); return m ? Object.assign({}, r, add, { medal: m.medal }) : { st: 'no', why: why + ', ' + Math.max(...M.map(x => x.le)) + ' or less for a medal' }; }
  return msrNum(cap) && v > cap ? { st: 'no', why: why + ', ' + cap + ' allowed' } : Object.assign({}, r, add);
}
const msrGhost = (g, v, o) => Object.assign(o, { beat: v < g, by: msrR1(v - g) });
function missionTimerOnSub(rec, sub, r, stop, fields) {
  if (!r || r.st !== 'done' || !sub || !sub.id) return r;
  const ev = stop && stop.tracks && stop.tracks[rec.id];
  for (const t of (rec && rec.timers) || []) {
    if (t.stop !== sub.id) continue;
    const E = ev && ev.timers && ev.timers[t.id];
    if (!E || !msrNum(E.s)) return { st: 'no', why: 'the ' + t.id + ' timer ran no lap (' + t.start + ' to ' + t.stop + ' in one flight)' };
    const target = missionTimerTarget(rec, t, fields), timer = Object.assign({ id: t.id, s: E.s, target, splits: E.splits || [] },
      E.pen ? { raw: E.raw, pen: E.pen, strikes: E.strikes || 0, atts: E.atts } : {});
    const G = t.ghost && msrNum(t.ghost.s) ? t.ghost.s : null;
    if (t.regularity) {
      if (!msrNum(target)) return { st: 'no', why: t.id + ': no target' };
      const dev = timer.dev = msrR1(Math.abs(E.s - target));
      const gd = msrR1(Math.abs(G - target));
      if (G != null) timer.ghost = msrGhost(gd, dev, { s: G, dev: gd });
      r = msrJudge(r, t.medals, dev, t.tol, t.id + ': ' + dev + ' s off ' + target + ' s', { timer });
      if (r.st === 'no') return r;
      continue;
    }
    if (G != null) timer.ghost = msrGhost(G, E.s, { s: G });
    if (Array.isArray(t.medals) && t.medals.length) {
      const m = t.medals.slice().sort((a, b) => a.le - b.le).find(x => E.s <= x.le);
      if (!m) return { st: 'no', why: t.id + ': ' + E.s + ' s, ' + Math.max(...t.medals.map(x => x.le)) + ' s or less for a medal' };
      r = Object.assign({}, r, { medal: m.medal, timer });
    } else if (msrNum(target) && E.s > target) return { st: 'no', why: t.id + ': ' + E.s + ' s, the target is ' + target + ' s' };
    else r = Object.assign({}, r, { timer });
  }
  return missionScoreOnSub(rec, sub, r, stop);
}
const missionScored = rec => !!rec && ((Array.isArray(rec.stol) && rec.stol.length > 0) || !!rec.course);
function missionScoreOnSub(rec, sub, r, stop) {
  if (!r || r.st !== 'done' || !sub || !sub.id || !rec) return r;
  const ev = (stop && stop.tracks && stop.tracks[rec.id]) || {};
  for (const S of rec.stol || []) {
    if (S.stop !== sub.id) continue;
    const E = ev.stol && ev.stol[S.id];
    if (!E) return { st: 'no', why: 'the ' + S.id + ' ' + S.kind + ' was not measured' };
    if (E.foul) return { st: 'no', why: 'the ' + S.id + ' landing touched down ' + -E.td + ' m short' };
    const sc = Object.assign({ id: S.id, kind: S.kind, m: E.m }, E.short ? { short: true } : {});
    if (S.ghost) sc.ghost = msrGhost(S.ghost.m, E.m, { m: S.ghost.m });
    r = msrJudge(r, S.medals, E.m, S.max, S.id + ': ' + E.m + ' m', { scores: (r.scores || []).concat([sc]) });
    if (r.st === 'no') return r;
  }
  const C = rec.course, ids = (C && C.timers) || [], lt = (rec.timers || []).find(t => t.id === ids[ids.length - 1]);
  if (lt && lt.stop === sub.id) {
    const legs = [], GL = (C.ghost && C.ghost.legs) || [];
    for (const id of ids) {
      const T = ev.timers && ev.timers[id], s = T && msrNum(T.s) ? T.s : ev.course && ev.course[id], i = legs.length;
      if (!msrNum(s)) return { st: 'no', why: 'the course: leg ' + (i + 1) + ' (' + id + ') has no time' };
      legs.push(msrNum(GL[i]) ? { id, s, ghost: msrR1(s - GL[i]) } : { id, s });
    }
    const course = { s: msrR1(legs.reduce((a, L) => a + L.s, 0)), legs };
    if (C.ghost) course.ghost = msrGhost(C.ghost.s, course.s, { s: C.ghost.s });
    r = msrJudge(r, C.medals, course.s, null, 'the course: ' + course.s + ' s', { course });
  }
  return r;
}
// A TIMED GROUP IS FLOWN WHOLE: when a timer's stop step is not done at this stop, every step of its group (start .. stop,
// in this stage) done at this stop is not done either - else the start would be spent and the lap could never be flown
// again. Mutates and returns res (74_ contractOnStop's)
function missionTimerGroups(rec, stage, res) {
  const st = rec && rec.stages && rec.stages[stage];
  if (!st) return res;
  for (const t of (rec.timers || [])) {
    const a = st.subs.findIndex(s => s.id === t.start), b = st.subs.findIndex(s => s.id === t.stop);
    if (a < 0 || b < a || !res[b] || res[b].st === 'done' || res[b].st === 'was') continue;
    for (let j = a; j < b; j++) if (res[j] && res[j].st === 'done') res[j] = { st: 'no', why: res[b].why || ('the ' + t.id + ' lap is flown whole') };
  }
  return res;
}
// a whole stage's results (each step a timer stops on through missionTimerOnSub); mutates and returns res
function missionTimersOnStop(rec, stage, res, stop, fields) {
  const st = rec && rec.stages && rec.stages[stage];
  if (st) st.subs.forEach((s, j) => { res[j] = missionTimerOnSub(rec, s, res[j], stop, fields); });
  return res;
}

// ---- THE IN-FLIGHT TRACKER (§3.1: point places, gates, rings) -------------------------------------------------------------
// the alt band of a place against a sample: '' inside (or no band, or the sample lacks the height asked: an unknown
// refuses nothing), else why not
function msrAltWhy(alt, smp) {
  if (!alt) return '';
  const v = alt.ref === 'msl' ? smp.y : smp.agl;
  if (!msrNum(v)) return '';
  if (msrNum(alt.min) && v < alt.min) return 'too low (' + Math.round(v) + ' m ' + (alt.ref || 'agl') + ')';
  if (msrNum(alt.max) && v > alt.max) return 'too high (' + Math.round(v) + ' m ' + (alt.ref || 'agl') + ')';
  return '';
}
const msrLerp = (a, b, u) => { const o = { t: a.t + (b.t - a.t) * u, x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u };
  for (const k of ['y', 'agl']) if (msrNum(a[k]) && msrNum(b[k])) o[k] = a[k] + (b[k] - a[k]) * u; else if (msrNum(b[k])) o[k] = b[k];
  for (const k of ['hdg', 'pitch', 'roll']) if (msrNum(b[k])) {
    if (!msrNum(a[k])) { o[k] = b[k]; continue; }
    const P = k === 'pitch', v = a[k] + (P ? b[k] - a[k] : ((b[k] - a[k]) % 360 + 540) % 360 - 180) * u;
    o[k] = P ? v : k === 'hdg' ? (v % 360 + 360) % 360 : ((v + 180) % 360 + 360) % 360 - 180;
  }
  return o; };
// a ring's frame: n its facing, l level across it, u its up
function msrRingFrame(p) {
  const r = p.dir * Math.PI / 180, e = (msrNum(p.pitch) ? p.pitch : 0) * Math.PI / 180;
  const z = v => (Math.abs(v) < 1e-12 ? 0 : v);
  const sr = z(CORE_MATH.sin(r)), cr = z(CORE_MATH.cos(r)), se = z(CORE_MATH.sin(e)), ce = z(CORE_MATH.cos(e));
  return { pitched: msrNum(p.pitch) && p.pitch !== 0,
           n: [sr * ce, se, -cr * ce], l: [-cr, 0, -sr], u: [-sr * se, ce, cr * se] };
}
const msrDot3 = (v, x, y, z) => v[0] * x + v[1] * y + v[2] * z;
// one objective between two samples a -> b: the crossing (an interpolated sample) or null
function missionHitTest(p, a, b) {
  const k = msrKind(p), dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz;
  if (k === 'pt') {
    const cx = +p.pt[0], cz = +p.pt[1];
    const u = L2 > 0 ? Math.max(0, Math.min(1, ((cx - a.x) * dx + (cz - a.z) * dz) / L2)) : 1;
    const q = msrLerp(a, b, u);
    return Math.hypot(q.x - cx, q.z - cz) <= p.r && !msrAltWhy(p.alt, q) ? q : null;
  }
  if (k === 'gate') {
    const [[x1, z1], [x2, z2]] = p.gate, ex = x2 - x1, ez = z2 - z1, den = dx * ez - dz * ex;
    if (Math.abs(den) < 1e-9) return null;
    const u = ((x1 - a.x) * ez - (z1 - a.z) * ex) / den, w = ((x1 - a.x) * dz - (z1 - a.z) * dx) / den;
    if (u < 0 || u > 1 || w < 0 || w > 1) return null;
    const q = msrLerp(a, b, u);
    if (msrAltWhy(p.alt, q)) return null;
    if (msrNum(p.dir) && msrDiff(msrDeg(dx, dz), p.dir) > 90) return null;
    return q;
  }
  if (k === 'ring') {
    const [cx, cy, cz] = p.ring.map(Number), ya = msrNum(a.y) ? a.y : cy, yb = msrNum(b.y) ? b.y : cy;
    if (!msrNum(p.dir)) {
      // no facing: a sphere of the ring's radius, its closest approach on the segment (3-D)
      const dy = yb - ya, M2 = L2 + dy * dy;
      const u = M2 > 0 ? Math.max(0, Math.min(1, ((cx - a.x) * dx + (cy - ya) * dy + (cz - a.z) * dz) / M2)) : 1, q = msrLerp(a, b, u);
      return Math.hypot(q.x - cx, (msrNum(q.y) ? q.y : cy) - cy, q.z - cz) <= p.r ? q : null;
    }
    const R = msrRingFrame(p);
    if (R.pitched && !(msrNum(a.y) && msrNum(b.y))) return null;
    const sa = msrDot3(R.n, a.x - cx, ya - cy, a.z - cz), sb = msrDot3(R.n, b.x - cx, yb - cy, b.z - cz);
    if (!(sa < 0 && sb >= 0)) return null;                                     // through it, the way it faces
    const u = sa / (sa - sb), q = msrLerp(a, b, u), qy = (msrNum(q.y) ? q.y : cy) - cy;
    const lat = msrDot3(R.l, q.x - cx, qy, q.z - cz), up = msrDot3(R.u, q.x - cx, qy, q.z - cz);
    return Math.hypot(lat, up) <= p.r ? q : null;
  }
  return null;
}

// ---- THE STRIKE: A POST OR A RING TOUCHED (MISSIONS-PROPS) -----------------------------------------------------------------
// The gate posts and the rings are fabric (tools/_mission_gen.js draws them: the air-race pylon, the balloon column, the
// helium torus): a touch NEVER harms the aeroplane - there is no collider in the flight model - it TEARS the prop (the
// page swaps in the generator's torn variant for `rearm` s; a torn prop cannot be hit again) and the mission's
// rules.strike decides: 'penalty' (the default: +pen s on every lap running then - the air race's +3 s a pylon),
// { penalty: s }, 'fail' (the mission fails at the next stop: 74_ careerOnStop's rules pass), or 'ignore'.
// The dimensions are the generator's (GATE MISSIONPROPS holds the two tables equal): a pylon is a cone h tall, r0 at its
// foot, r1 at its top; a balloon column a cylinder of the balls' radius up to the band's top (alt.max; none: h); a ring
// a torus of tube radius round its hole (the place's r). `reach` is the aeroplane's half-span (the page's, else this):
// the wing is level, so it reaches sideways - a pass a wingtip too close is a pass AND a strike.
const MISSION_PROP_DIMS = { pylons: { h: 25, r0: 2.5, r1: 0.375 }, balloons: { h: 60, r: 0.9 }, donut: { tube: 1.2 }, reach: 5, pen: 3, rearm: 30 };
const MISSION_GATE_PROP = 'pylons';                            // a gate that names no prop is an air-race gate
// a mission's strike rule -> { mode: 'penalty' | 'fail' | 'ignore', pen }
function missionStrikeRule(rec) {
  const v = rec && rec.rules && rec.rules.strike, D = MISSION_PROP_DIMS.pen;
  if (v && typeof v === 'object' && msrNum(v.penalty)) return { mode: 'penalty', pen: v.penalty };
  if (v === 'fail' || v === 'ignore') return { mode: v, pen: 0 };
  return { mode: 'penalty', pen: D };
}
// the height of a sample over a post's foot in the frame the post is measured in: AGL (a post stands on the ground)
const msrAgl = q => (msrNum(q.agl) ? q.agl : null);
// one place's posts / ring against the segment a -> b -> [{ post: 0 | 1 | 'ring', t, x, z, y }] (touched: within reach)
function missionStrikeTest(p, a, b, reach) {
  const k = msrKind(p), R = msrNum(reach) ? reach : MISSION_PROP_DIMS.reach, out = [];
  const dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz;
  if (k === 'gate') {
    const prop = p.prop || MISSION_GATE_PROP;
    p.gate.forEach((g, i) => {
      const px = +g[0], pz = +g[1];
      const u = L2 > 0 ? Math.max(0, Math.min(1, ((px - a.x) * dx + (pz - a.z) * dz) / L2)) : 1, q = msrLerp(a, b, u);
      const d = Math.hypot(q.x - px, q.z - pz), h = msrAgl(q);
      if (prop === 'balloons') {
        const D = MISSION_PROP_DIMS.balloons, top = p.alt && msrNum(p.alt.max) ? p.alt.max : D.h, msl = p.alt && p.alt.ref === 'msl';
        const v = msl ? q.y : h;
        if (!msrNum(v) || v > top || d > D.r + R) return;
      } else {
        const D = MISSION_PROP_DIMS.pylons, Rh = msrNum(q.roll) ? R * Math.abs(CORE_MATH.cos(q.roll * Math.PI / 180)) : R;
        if (!msrNum(h) || h > D.h || d > D.r0 + (D.r1 - D.r0) * Math.max(0, h) / D.h + Rh) return;
      }
      out.push({ post: i, t: q.t, x: q.x, z: q.z, y: msrNum(q.y) ? q.y : null });
    });
    return out;
  }
  if (k === 'ring' && msrNum(p.dir)) {
    const [cx, cy, cz] = p.ring.map(Number), F = msrRingFrame(p);
    if (!msrNum(a.y) || !msrNum(b.y)) return out;
    const sa = msrDot3(F.n, a.x - cx, a.y - cy, a.z - cz), sb = msrDot3(F.n, b.x - cx, b.y - cy, b.z - cz);
    if ((sa < 0) === (sb < 0)) return out;
    const u = sa / (sa - sb), q = msrLerp(a, b, u);
    const l0 = msrDot3(F.l, q.x - cx, q.y - cy, q.z - cz), u0 = msrDot3(F.u, q.x - cx, q.y - cy, q.z - cz);
    const ph = msrNum(q.roll) ? q.roll * Math.PI / 180 : 0, cph = ph ? CORE_MATH.cos(ph) : 1, sph = ph ? CORE_MATH.sin(ph) : 0;
    const lat = l0 * cph + u0 * sph, up = -l0 * sph + u0 * cph, tube = MISSION_PROP_DIMS.donut.tube, Rc = p.r + tube;
    // the wing: lat - R .. lat + R across the ring's plane at height up; its nearest and farthest reach from the centre
    const lo = lat - R, hi = lat + R, xn = lo <= 0 && hi >= 0 ? 0 : Math.min(Math.abs(lo), Math.abs(hi)), xf = Math.max(Math.abs(lo), Math.abs(hi));
    const dn = Math.hypot(xn, up), df = Math.hypot(xf, up);
    const gap = Rc >= dn && Rc <= df ? 0 : Math.min(Math.abs(dn - Rc), Math.abs(df - Rc));
    if (gap <= tube) out.push({ post: 'ring', t: q.t, x: q.x, z: q.z, y: q.y });
  }
  return out;
}
function msrPenalise(T, t, pen, what) {
  const ids = [];
  for (const lid of Object.keys(T.laps)) {
    const L = T.laps[lid];
    if (L.t0 > t || (L.t1 != null && L.t1 < t)) continue;
    L.pen = Math.round(((L.pen || 0) + pen) * 10) / 10; L[what] = (L[what] || 0) + 1;
    if (L.s != null) L.s = Math.round((L.raw + L.pen) * 10) / 10;
    ids.push(lid);
  }
  return ids;
}
function msrStopEv(tm, lap) {
  const e = { k: 'timer', id: tm.id, state: 'stop', s: lap.s };
  if (tm.ghost && msrNum(tm.ghost.s)) e.ghost = Math.round((lap.s - tm.ghost.s) * 10) / 10;
  return e;
}

const MISSION_ATT = { tol: 20, pen: 2 };
function missionAttJudge(att, q) {
  if (!att || !q || !['hdg', 'pitch', 'roll'].some(k => msrNum(att[k]))) return null;
  const err = {}, unknown = [], V = x => msrNum(x) && Math.abs(x) > 70;
  let miss = false;
  for (const k of ['hdg', 'pitch', 'roll']) {
    if (!msrNum(att[k]) || (k === 'hdg' && (V(att.pitch) || V(q.pitch)))) continue;
    if (!msrNum(q[k])) { unknown.push(k); continue; }
    const e = err[k] = msrR1(k === 'pitch' ? Math.abs(q.pitch - att.pitch) : msrDiff(q[k], att[k]));
    if (e > (msrNum(att.tol) ? att.tol : MISSION_ATT.tol)) miss = true;
  }
  return unknown.length ? { unknown } : { err, miss };
}

const MISSION_STOL = { gap: 3, still: 1, hold: 1, flown: 5, zone: 300 };
function msrLineFrame(S) {
  const [[x1, z1], [x2, z2]] = S.line, mx = (x1 + x2) / 2, mz = (z1 + z2) / 2, L = Math.hypot(x2 - x1, z2 - z1) || 1;
  const ux = (x2 - x1) / L, uz = (z2 - z1) / L, r = S.dir * Math.PI / 180;
  let nx = -uz, nz = ux;
  if (nx * CORE_MATH.sin(r) - nz * CORE_MATH.cos(r) < 0) { nx = -nx; nz = -nz; }
  return { s: (x, z) => (x - mx) * nx + (z - mz) * nz, c: (x, z) => (x - mx) * ux + (z - mz) * uz, half: L / 2 };
}
const msrGnd = q => (q.gnd == null ? null : msrNum(q.gnd) ? q.gnd > 0 : !!q.gnd);
const msrR1 = v => Math.round(v * 10) / 10;
function msrStolStep(T, a, b, out) {
  const ga = msrGnd(a), gb = msrGnd(b), K = MISSION_STOL;
  if (ga == null || gb == null) return;
  const dx = b.x - a.x, dz = b.z - a.z, dt = b.t - a.t, v = msrNum(b.v) ? b.v : dt > 0 ? Math.hypot(dx, dz) / dt : 0;
  const m = { t: (a.t + b.t) / 2, x: a.x + dx / 2, z: a.z + dz / 2 }, r2 = x => Math.round(x * 100) / 100;
  if (ga === false && T.airSince == null) T.airSince = a.t;
  const lift = ga && !gb, tdn = !ga && gb, flown = tdn && T.airSince != null ? m.t - T.airSince : 0;
  const put = (S, r) => { T.stolRes[S.id] = r; out.push(Object.assign({ k: 'stol', id: S.id, kind: S.kind }, r)); };
  for (const S of T.stol) {
    if (T.stolRes[S.id]) continue;
    const F = msrLineFrame(S), st = T.stolSt[S.id] || (T.stolSt[S.id] = { ph: 'wait' });
    if (S.kind === 'takeoff') {
      if (gb && v < K.still) { const s = F.s(b.x, b.z); st.ph = s >= -K.gap && s <= 0 && Math.abs(F.c(b.x, b.z)) <= F.half ? 'armed' : 'wait'; st.s0 = s; }
      else if (st.ph === 'armed' && lift) { st.ph = 'lift'; st.lift = m; }
      else if (st.ph === 'lift' && gb) st.ph = 'armed';
      else if (st.ph === 'lift' && b.t - st.lift.t >= K.hold) { const s = F.s(st.lift.x, st.lift.z); if (s > st.s0) put(S, { m: msrR1(Math.max(0, s)), t: r2(st.lift.t) }); else st.ph = 'wait'; }
    } else if (st.ph === 'wait' && tdn && flown >= K.flown && (dx || dz) && msrDiff(msrDeg(dx, dz), S.dir) <= 90) {
      const s = F.s(m.x, m.z), t = r2(m.t);
      if (Math.abs(F.c(m.x, m.z)) > F.half || Math.abs(s) > K.zone) continue;
      if (S.kind === 'spot') put(S, Object.assign({ m: msrR1(Math.abs(s)), t }, s < 0 ? { short: true } : {}));
      else if (s < 0) put(S, { foul: 'short', td: msrR1(s), t });
      else { st.ph = 'roll'; st.td = msrR1(s); }
    } else if (st.ph === 'roll') {
      if (!gb && T.airSince != null && b.t - T.airSince >= K.flown) st.ph = 'wait';
      else if (gb && v < K.still) put(S, { m: msrR1(Math.max(0, F.s(b.x, b.z))), td: st.td, t: r2(b.t) });
    }
  }
  if (lift) T.airSince = m.t;
  if (gb) T.airSince = null;
}

// the objectives of a contract's CURRENT leg (stage) not done yet -> [{ key, j, do, place, split?, say? }]; `seq` when the
// leg's steps run in order (only the next one is armed)
function missionObjectives(rec, live) {
  const L = live || { stage: 0, subs: [] }, st = rec && rec.stages && rec.stages[L.stage];
  if (!st) return { seq: false, objs: [] };
  const objs = [];
  st.subs.forEach((s, j) => { if (!(L.subs || [])[j] && missionInFlight(s) && s.id) objs.push(Object.assign({ key: s.id, j, do: s.do, place: s.place },
    s.split != null ? { split: s.split } : {}, s.say ? { say: s.say } : {})); });
  return { seq: st.order === 'seq', objs };
}
// a tracker for one contract's flight (the page makes one at departure, per accepted contract with objectives)
// opts.reach: the aeroplane's half-span (m; MISSION_PROP_DIMS.reach when the page gives none)
function missionTrackNew(rec, live, opts) {
  const O = missionObjectives(rec, live), o = opts || {};
  const T = { v: MISSION_RUN_V, id: rec.id, stage: (live && live.stage) || 0, seq: O.seq, objs: O.objs, timers: msrClone(rec.timers || []),
           hits: {}, laps: {}, last: null, reach: msrNum(o.reach) && o.reach >= 0 ? o.reach : MISSION_PROP_DIMS.reach,
           strike: missionStrikeRule(rec), strikes: [], torn: {} };
  const st = rec && rec.stages && rec.stages[T.stage], open = {};
  if (st) st.subs.forEach((s, j) => { if (s.id && !((live && live.subs) || [])[j]) open[s.id] = 1; });
  T.stol = (Array.isArray(rec.stol) ? rec.stol : []).filter(S => S && open[S.stop]).map(msrClone);
  T.stolSt = {}; T.stolRes = {}; T.airSince = null; T.atts = [];
  if (rec.course) { T.prior = {}; const LT = (live && live.timers) || {}; for (const id of rec.course.timers || []) if (LT[id] && msrNum(LT[id].s)) T.prior[id] = LT[id].s; }
  return T;
}
// one sample of the flight -> the events it made [{ k: 'hit' | 'photo' | 'split' | 'timer', key, ... }]. Mutates T.
// In a seq leg only the first objective not yet hit is armed; after a hit the REST of the segment is tested against the
// next one (a fast sample across two close gates counts both, in order). Any order: every objective on the segment.
function missionTrackStep(T, smp) {
  if (!T || !smp || !msrNum(smp.t) || !msrNum(smp.x) || !msrNum(smp.z)) return [];
  const a = T.last, out = [];
  T.last = { t: smp.t, x: smp.x, z: smp.z, y: smp.y, agl: smp.agl };
  for (const k of ['gnd', 'v', 'hdg', 'pitch', 'roll']) if (smp[k] != null) T.last[k] = smp[k];
  if (!a) return out;
  if (T.stol && T.stol.length) msrStolStep(T, a, T.last, out);
  let from = a;
  for (const o of T.objs) {
    if (T.hits[o.key]) continue;
    const q = missionHitTest(o.place, from, T.last);
    if (!q) { if (T.seq) break; continue; }
    {
      const t = Math.round(q.t * 100) / 100;
      T.hits[o.key] = { t, x: Math.round(q.x), z: Math.round(q.z), y: msrNum(q.y) ? Math.round(q.y) : null };
      out.push({ k: o.do === 'photo' ? 'photo' : 'hit', key: o.key, do: o.do, t, say: o.say || null });
      for (const tm of T.timers) {
        const lap = T.laps[tm.id];
        if (tm.start === o.key && !lap) { T.laps[tm.id] = { t0: t, splits: [] }; out.push({ k: 'timer', id: tm.id, state: 'start', t }); }
        else if (lap && lap.s == null && tm.stop === o.key) { lap.raw = Math.round((t - lap.t0) * 10) / 10; lap.t1 = t; lap.s = Math.round((lap.raw + (lap.pen || 0)) * 10) / 10; out.push(msrStopEv(tm, lap)); }
        else if (lap && lap.s == null && (o.split != null || (tm.ghost && tm.ghost.splits && msrNum(tm.ghost.splits[o.key])))) {
          const sp = Object.assign({ key: o.key, s: Math.round((t - lap.t0) * 10) / 10 }, o.split != null ? { target: o.split } : {}), G = tm.ghost && tm.ghost.splits;
          if (G && msrNum(G[o.key])) sp.ghost = Math.round((sp.s - G[o.key]) * 10) / 10;
          lap.splits.push(sp); out.push(Object.assign({ k: 'split', id: tm.id }, sp));
        }
      }
      const aj = missionAttJudge(o.place && o.place.att, q);
      if (aj) {
        T.hits[o.key].att = aj;
        const pen = aj.miss ? (msrNum(o.place.att.pen) ? o.place.att.pen : MISSION_ATT.pen) : 0, laps = pen ? msrPenalise(T, t, pen, 'atts') : [];
        if (aj.miss) T.atts.push({ key: o.key, t, err: aj.err });
        out.push(Object.assign({ k: 'attitude', key: o.key, t, err: aj.err }, aj.miss ? { pen, laps } : { ok: true }));
        for (const e of out) if (e.state === 'stop' && laps.includes(e.id)) Object.assign(e, msrStopEv(T.timers.find(x => x.id === e.id), T.laps[e.id]));
      }
    }
    if (T.seq) from = q;                                       // the rest of the segment, for the next one in order
  }
  // THE STRIKES: every post and ring of this leg's objectives (passed or not: they still stand), not torn now
  if (T.strikes) for (const o of T.objs) {
    for (const h of missionStrikeTest(o.place, a, T.last, T.reach)) {
      const id = o.key + ':' + h.post, t = Math.round(h.t * 100) / 100;
      if (T.torn[id] != null && T.torn[id] > t) continue;
      T.torn[id] = t + MISSION_PROP_DIMS.rearm;
      const e = { k: 'strike', key: o.key, post: h.post, t, prop: msrKind(o.place) === 'ring' ? (o.place.prop || 'donut') : (o.place.prop || MISSION_GATE_PROP), until: T.torn[id] };
      if (T.strike.mode === 'penalty' && T.strike.pen > 0) {
        // every lap running at that moment (started at or before it, not stopped before it) takes the penalty
        const laps = msrPenalise(T, t, T.strike.pen, 'strikes');
        if (laps.length) { e.pen = T.strike.pen; e.laps = laps; }
      }
      if (T.strike.mode === 'fail') e.fail = true;
      T.strikes.push({ key: o.key, post: h.post, t });
      out.push(e);
    }
  }
  return out;
}
// what the stop record carries for this contract (75_ careerStopRecord `tracks[id]`)
function missionTrackEvidence(T) {
  if (!T) return null;
  const timers = {};
  for (const id of Object.keys(T.laps)) timers[id] = msrClone(T.laps[id]);
  const ev = { v: MISSION_RUN_V, id: T.id, stage: T.stage, hits: msrClone(T.hits), timers };
  if (T.strikes && T.strikes.length) ev.strikes = msrClone(T.strikes);
  if (T.atts && T.atts.length) ev.atts = msrClone(T.atts);
  if (T.stolRes && Object.keys(T.stolRes).length) ev.stol = msrClone(T.stolRes);
  if (T.prior) ev.course = msrClone(T.prior);
  return ev;
}

// ---- THE NEW VERBS AT A STOP (73_ contractSubOnStop asks) -------------------------------------------------------------------
// -> { st: 'done' | 'no', why, say? }. In flight (pass, a photo or a fly to a point / gate / ring): the flight's evidence
// (stop.tracks[rec.id].hits[step id]); park: the stop's tie-down spot (stop.spot '<field>:<spot id>', the page's nearest
// by 25_ fleetSpotDist); wait: a stop at its field after waiting require.waitMin (stop.waitedMin, the page's Wait); talk:
// a stop at its field (or anywhere without one): its line is the event
function missionStepOnStop(rec, sub, prog, stop) {
  const S = stop || {}, nm = id => (typeof CONTRACT_FIELDS !== 'undefined' && CONTRACT_FIELDS[id] ? CONTRACT_FIELDS[id].name : fieldName(id) || 'nowhere');
  if (missionInFlight(sub)) {
    const ev = S.tracks && S.tracks[rec.id], h = sub.id && ev && ev.hits && ev.hits[sub.id];
    return h ? { st: 'done', why: '', at: h } : { st: 'no', why: sub.do + ' ' + (sub.id || '') + ': not flown yet' };
  }
  if (sub.do === 'park') {
    const want = sub.place && sub.place.spot;
    return S.spot === want ? { st: 'done', why: '' } : { st: 'no', why: 'parked ' + (S.spot ? 'at ' + S.spot : 'on no tie-down spot') + ', not ' + want };
  }
  if (sub.do === 'wait') {
    if (sub.at && S.aero !== sub.at) return { st: 'no', why: 'stopped at ' + nm(S.aero) + ', not ' + nm(sub.at) };
    const need = (sub.require && sub.require.waitMin) || 0, got = msrNum(S.waitedMin) ? S.waitedMin : 0;
    return got >= need ? { st: 'done', why: '' } : { st: 'no', why: 'waited ' + got + ' min of ' + need };
  }
  if (sub.do === 'talk') {
    if (sub.at && S.aero !== sub.at) return { st: 'no', why: 'stopped at ' + nm(S.aero) + ', not ' + nm(sub.at) };
    return { st: 'done', why: '', say: sub.say || null };
  }
  return { st: 'no', why: 'no runtime for ' + sub.do + ' at a ' + (msrKind(sub.place) || 'place') };
}

// ---- THE STOP'S OWN CONDITIONS ON A STEP (MISSIONS-P3: the bush missions) ------------------------------------------------------
// A step done at a stop is judged further, when it says so (74_ contractOnStop asks):
//   require.maxMin   the flight that ended here took at most that many minutes (the logbook row's t)
//   require.depart   that flight left inside a local-hour window: { after: h } | { before: h } | { at: [h0, h1] } (wraps
//                    midnight); its departure hour is stop.departHour (the page's), else the stop's hour less the flight
//   embark           these people got on here (stop.people.on: [person ids]; a number: that many got on)
//   disembark        these people got off here (stop.people.off)
// -> the result (r when nothing fails), or { st: 'no', why }
const msrHourIn = (h, D) => { if (!D) return true; if (msrNum(D.after)) return h >= D.after; if (msrNum(D.before)) return h < D.before;
  if (Array.isArray(D.at)) { const [a, b] = D.at; return a < b ? h >= a && h < b : h >= a || h < b; } return true; };
function missionStopChecks(rec, sub, r, stop) {
  if (!r || r.st !== 'done' || !sub) return r;
  const S = stop || {}, R = sub.require || {}, row = S.row || {};
  if (msrNum(R.maxMin) && msrNum(row.t) && row.t > R.maxMin * 60) return { st: 'no', why: 'the flight took ' + Math.round(row.t / 60) + ' min, ' + R.maxMin + ' allowed' };
  if (R.depart) {
    const h = msrNum(S.departHour) ? S.departHour : (msrNum(S.hour) && msrNum(row.t) ? ((S.hour - row.t / 3600) % 24 + 24) % 24 : null);
    if (h != null && !msrHourIn(h, R.depart)) return { st: 'no', why: 'it left at ' + h.toFixed(1) + ' h, outside its departure window' };
  }
  const P = S.people || {};
  for (const [k, list] of [['embark', P.on], ['disembark', P.off]]) {
    const want = sub[k];
    if (want == null) continue;
    const got = Array.isArray(list) ? list : [];
    const ids = (Array.isArray(want) ? want : []).filter(x => typeof x === 'string'), n = Array.isArray(want) ? want.filter(x => typeof x === 'number').reduce((a, x) => a + x, 0) : +want || 0;
    const miss = ids.filter(id => !got.includes(id)), name = id => (typeof peopleName === 'function' ? peopleName(id) : id);
    if (miss.length) return { st: 'no', why: (k === 'embark' ? 'waiting for ' : 'still aboard: ') + miss.map(name).join(', ') };
    if (got.length < ids.length + n) return { st: 'no', why: (k === 'embark' ? 'on board here: ' : 'off here: ') + got.length + ' of ' + (ids.length + n) };
  }
  return r;
}
// a leg's steps all done - or, a choose:N leg, N of them (MISSIONS-P3)
function missionLegDone(st, subsDone) {
  const m = /^choose:(\d+)$/.exec(String((st && st.order) || ''));
  const n = (subsDone || []).filter(Boolean).length;
  return m ? n >= +m[1] : (st.subs || []).every((s, j) => (subsDone || [])[j]);
}

// ---- THE MAP'S MARKERS (what a local session draws: the map's symbols, the 3-D props) -------------------------------------
// -> [{ key, n, do, kind, x, z, y?, r?, posts?, dir?, prop?, alt?, spot?, site?, field?, split?, label, state }]: every
// step of every leg with a place, in mission order; state 'done' (its sub done), 'next' (the current leg's armed one: the
// first open step of a seq leg, every open step of an any leg), 'later' (a leg still to come). opts.spots: the fleet
// spot pack's `aero` table (a spot's position), opts.fields
function missionMarkers(rec, live, opts) {
  opts = opts || {};
  const L = live || { stage: 0, subs: [] }, out = [], F = opts.fields;
  let n = 0;
  ((rec && rec.stages) || []).forEach((st, i) => {
    let armed = false;
    (st.subs || []).forEach((s, j) => {
      const p = s.place || (s.to ? { field: s.to } : s.at ? { field: s.at } : null), k = msrKind(p);
      if (!k) return;
      n++;
      const done = i < L.stage || (i === L.stage && (L.subs || [])[j]);
      let state = done ? 'done' : i > L.stage ? 'later' : 'next';
      if (state === 'next' && st.order === 'seq') { if (armed) state = 'later'; armed = true; }
      const m = { key: s.id || ('s' + i + '.' + j), n, do: s.do, kind: k, state, label: (s.id || s.do) };
      const q = msrXZ(p, F);
      if (q) { m.x = q[0]; m.z = q[1]; }
      if (k === 'pt') { m.r = p.r; if (p.alt) m.alt = msrClone(p.alt); }
      if (k === 'gate') { m.posts = msrClone(p.gate); if (p.alt) m.alt = msrClone(p.alt); m.prop = p.prop || MISSION_GATE_PROP; if (msrNum(p.dir)) m.dir = p.dir; }
      if (k === 'ring') { m.y = +p.ring[1]; m.r = p.r; if (msrNum(p.dir)) m.dir = p.dir; if (msrNum(p.pitch)) m.pitch = p.pitch; m.prop = p.prop || 'donut'; }
      if ((k === 'gate' || k === 'ring') && p.att) m.att = msrClone(p.att);
      if (k === 'spot') { m.spot = p.spot; const i0 = String(p.spot).indexOf(':'), a = String(p.spot).slice(0, i0), id = String(p.spot).slice(i0 + 1), sp = opts.spots && opts.spots[a] && opts.spots[a].find(z => z[3] === id); if (sp) { m.x = sp[0]; m.z = sp[1]; m.dir = sp[2]; } }
      if (k === 'site') m.site = p.site;
      if (k === 'field') m.field = p.field;
      if (s.split != null) m.split = s.split;
      out.push(m);
    });
  });
  for (const S of (rec && rec.stol) || []) {
    const i = (rec.stages || []).findIndex(st => st.subs.some(s => s.id === S.stop));
    if (i < 0) continue;
    const j = rec.stages[i].subs.findIndex(s => s.id === S.stop), ln = S.line;
    out.push({ key: 'stol:' + S.id, do: 'stol', kind: 'line', stol: S.kind, posts: msrClone(ln), dir: S.dir, x: (ln[0][0] + ln[1][0]) / 2, z: (ln[0][1] + ln[1][1]) / 2,
               state: i < L.stage || (i === L.stage && (L.subs || [])[j]) ? 'done' : i > L.stage ? 'later' : 'next', label: S.id });
  }
  return out;
}
// ===========================================================================
// THE CAREER DOCUMENT (G2240 CONTRACT-MODEL) — `flydiy.career.<id>`: a player
// document (70_player.js) with mode 'career' and a `career` block; its
// creation from the grant, its normaliser, the offers, accepting and tracking,
// and a flight's end applied to it. futureDesigns/GAME-2026-10-06.md §13.2,
// §R (GQ23 the grant, GQ26 the follow-up, GQ28 per-provider reputation,
// G-COST net pay), §11 (the tracks).
// ===========================================================================
// THE SHAPE (§13.2; the player document's v2 fields untouched, PLAYER_V unchanged — the `career` block rides
// along a v2 document exactly as any unknown field does, so no version step is spent here):
//   { what: 'flydiy-player', v, wallet, mode: 'career', here, clock, sheds, fleet, ledger,
//     career: {
//       id, seed, started, name, cv: CAREER_V,
//       day: { date: 'YYYY-MM-DD', utc: s },                            G2650 the sim clock's instant (forward only)
//       voucher: { kind: 'maker', model: 'cub', used: false },          GQ23
//       providers: { <id>: { rep: 0..5, arc: <arc contracts done> } },  GQ28
//       contracts: { offered: [id], accepted: [id], tracked: id|null, done: [ {id, at, pay, medal?} ],
//                    live: { <id>: { stage, subs: [bool], picked: [bool], got: {} } },
//                    sky: { epoch, date, cover } },                    G2665 the offers' sky (the night work's)
//       cover: 0..1,                                                    G2665 the day's cloud cover, as the page saw it
//       tracks: { field, minedock, resort, survey, clients },            §11.2 (mine + dock = one track)
//       pilots: {}, roster: [], market: { used: [], seen: 0 }, airframes: {} } }   (PILOTS / PROCURE fill these)
// A contract is NEVER stored whole: an authored one is looked up by id, a job regenerated from its id and the
// career seed, a follow-up from its chain (careerContract). `live` holds progress only.
//
// Pure: every operation works on a clone and returns { ok, doc, why, ... }; a refusal hands back the very
// document it was given, untouched. No DOM, no storage (app.js owns the localStorage glue, a later session).
// ===========================================================================
// v2 (G2650 SIM-CLOCK): the career carries its DAY - `career.day: { date, utc }`, the sim clock's instant (07_day.js
// DAY's date + UT second) - saved at a flight's end, a wait, a stop: the next session starts where the last one stopped.
// A v1 career had none; its day is the one its flown clock implies (CAREER_DAY0 + doc.clock seconds: the clock ran
// with flown time from the game's first day), lifted once by the normaliser. The career's day only moves FORWARD
// (careerDaySet refuses an earlier instant); the sandbox keeps its pref (day_clock.js) and every control.
const CAREER_V = 2;
// the career's first day: 15 JULY, 16:00 AKDT, as UT (WEATHER-DAYS, the user's call of 3 Nov via A0: a new moon on the
// 14th, so the career's first fortnight runs from the darkest, starriest nights to a full moon on the 29th; 16.8 h of
// day, a dark core of 2.3 h past -12 deg, the aurora near full strength - futureDesigns/WEATHER-DAYS-STUDY-2026-11.md
// §9.2). The hour is the game's own (viewer/day_clock.js GAME_DAY, 16:00 local, the sun side-lighting the island); the
// DATE is the career's alone: the sandbox's GAME_DAY and every gate's day keep 21 June.
const CAREER_DAY0 = Object.freeze({ date: '2026-07-16', utc: 0 });
const CAREER_KEY = 'flydiy.career.';
const CAREER_GRANT = 60000;
// PRICE-CAL: the grant at today's prices (76_economy econPay: the pay rides the reference Cub's ledger)
const careerGrant = () => (typeof econPay === 'function' ? econPay(CAREER_GRANT) : CAREER_GRANT);                                   // GQ23: the grant ...
const CAREER_VOUCHER = { kind: 'maker', model: 'cub' };      // ... and a free maker's Cub
const careerKey = id => CAREER_KEY + (id || 'main');
const crClone = o => JSON.parse(JSON.stringify(o));
const crNo = (doc, why) => ({ ok: false, doc, why });

function careerBlockDefault(o) {
  o = o || {};
  const providers = {};
  for (const p of Object.keys(CONTRACT_PROVIDERS)) providers[p] = { rep: 0, arc: 0 };
  const tracks = {};
  for (const t of Object.keys(CONTRACT_TRACKS)) tracks[t] = 0;
  return {
    id: o.id || 'main', seed: String(o.seed != null ? o.seed : 'jolene'), started: o.started || null,
    name: o.name || '', cv: CAREER_V,
    day: careerDayOk(o.day) ? careerDayNorm(o.day) : { date: CAREER_DAY0.date, utc: CAREER_DAY0.utc },
    voucher: Object.assign({}, CAREER_VOUCHER, { used: false }),
    providers,
    contracts: { offered: [], accepted: [], tracked: null, done: [], live: {} },
    tracks,
    pilots: {}, roster: [], market: { used: [], seen: 0 }, airframes: {},
  };
}

// THE CAREER'S MAIN HANGAR (G2315 WORKS-COZY; GAME-2026-10-06 §R GQ22: "it should be updated to the largest hangar
// probably, even though I find the medium one less intimidating and warmer. Main garage should be cozy"): the WORKS
// shell at its own 40 x 40 m, every kit, stood in the `cozy` layout (26_hangar_fit HANGAR_LAYOUTS) - the bench corner,
// the woodshop bay, the office, the lounge round the build bay. The sandbox keeps today's club (GQ29).
// G2318: the HEARTH (the cozy works with the life brought to the stand) was the default; 'cozy' (the rooms along the
// walls) kept beside it for the user's pick (GARAGE_ENV.setLayout in a career).
// G2319.1 (train 44; the user, 10 Oct, on the stills: "not sure what the hearth adds" - KEEP TODAY'S HANGAR for now, the
// hearth later; long term a derelict giant beside a small good hangar, HANGAR-STORAGE): the career's main hangar is
// TODAY'S CLUB again (the player default's: no layout, careerMainShed null), with its resident (the garage's club + 1:
// the room moved under the stand). The works' layouts stay selectable (GARAGE_ENV.setLayout takes the shell with it).
const CAREER_MAIN = { shell: 'club', layout: null };
// the train-43 default, recognised so a dev career made under it comes back to the club (careerNormalise, once)
const CAREER_MAIN_T43 = { shell: 'works', layout: 'hearth' };
function careerMainShed() {
  if (!CAREER_MAIN.layout) return null;                        // today's club: the player default's main hangar stands
  const L = (typeof HANGAR_LAYOUTS !== 'undefined') ? HANGAR_LAYOUTS[CAREER_MAIN.layout] : null;
  const S = (typeof SHELLS !== 'undefined') ? SHELLS[CAREER_MAIN.shell] : null;
  if (!L || !S) return null;                                   // a core without the hangar tables: the default stands
  return { shell: CAREER_MAIN.shell, dims: Object.assign({}, S.dims), kits: L.kits.slice(), layout: CAREER_MAIN.layout,
           base: 'HOME', tenure: 'own' };
}
// a main hangar nobody has touched yet: the player default's club (no dims, no dress, the default kits, no layout) -
// what every career made before G2315 holds; careerNormalise hands it the career's main hangar, once
function careerMainUntouched(h) {
  if (!h || typeof h !== 'object' || h.shell !== 'club' || h.layout || h.dims || h.parts) return false;
  const def = (typeof HANGAR_KITS_DEFAULT !== 'undefined') ? HANGAR_KITS_DEFAULT : null;
  return !!def && Array.isArray(h.kits) && h.kits.join() === def.join();
}
// ...and the train-43 default nobody touched (the works at its own dims, every kit, the hearth, no dress): a dev career
// made under it (?career=1, train 43 only) is handed today's club back, once (G2319.1)
function careerMainT43Untouched(h) {
  if (!h || typeof h !== 'object' || h.shell !== CAREER_MAIN_T43.shell || h.layout !== CAREER_MAIN_T43.layout || h.parts) return false;
  const S = (typeof SHELLS !== 'undefined') ? SHELLS[h.shell] : null, def = (typeof HANGAR_KITS_DEFAULT !== 'undefined') ? HANGAR_KITS_DEFAULT : null;
  return !!S && !!def && !!h.dims && h.dims.HW === S.dims.HW && h.dims.HD === S.dims.HD && h.dims.EAVE === S.dims.EAVE &&
    Array.isArray(h.kits) && h.kits.join() === def.join();
}

// A NEW CAREER (GQ23): a fresh player document in career mode — the main hangar at HOME, an empty fleet —
// the grant written into the ledger as income (so the history says where the money came from), the voucher
// unspent, every track at 0, and the first offers.
function careerNew(o) {
  o = o || {};
  const d = playerDefault();
  d.mode = 'career';
  const main = careerMainShed();
  if (main) d.sheds.HOME = main;
  d.career = careerBlockDefault(o);
  playerCharge(d, -careerGrant(), 'grant', null);
  // G2290 (PILOTS): the companion arrives with the career (76_pilots.js; §9.2 "the first pilot comes with the opening")
  if (typeof pilotsCompanion === 'function') pilotsCompanion(d);
  return careerRefresh(d);
}

// G3612 (the user 25 Oct, item 39: "a career starts only with its own plane. Any imported plane in the career costs
// money"; then: "old careers are reset to only their own planes, and yes, once a plane is imported into a career, it
// becomes its own plane. What you import is a design, then making it exist in game requires money and freezes the
// design, until the next edit. At that point, it is its own copy, and will live its life as an individual object"):
// THE CAREER'S OWN SLOTS. The saved builds (flydiy.build.*) are one shelf; of them a career holds the ones it has an
// airframe row for (career.airframes: the story's starter and client, a maker's or a used airframe bought, a build
// materialised - paid - in its garage, an import bought). The lift (playerFleetReconcile) is handed these, never the whole
// shelf - so an older career's rows for anything else leave at its next load (the reset, once: the lift drops a row whose
// slot it was not handed). The sandbox: every slot but a career's copies (careerSlotTag).
const CAREER_SLOT_TAG = / @(main|dev|c[0-9a-z]{1,16})$/;
const careerSlotTag = name => typeof name === 'string' && CAREER_SLOT_TAG.test(name);
function careerOwnSlots(doc, names) {
  const L = Array.isArray(names) ? names : [];
  if (!doc || doc.mode !== 'career') return L.filter(n => !careerSlotTag(n));
  const A = (doc.career && doc.career.airframes) || {}, has = Object.prototype.hasOwnProperty;
  return L.filter(n => has.call(A, n));
}
// the sandbox's designs a career may buy in: the shelf's slots that are neither its own nor any career's copy
function careerImportable(doc, names) {
  const own = careerOwnSlots(doc, names);
  return (Array.isArray(names) ? names : []).filter(n => own.indexOf(n) < 0 && !careerSlotTag(n));
}
// THE COPY'S NAME: the design's name, tagged with the career's id (' @<id>' - the sandbox never lists it, no other career
// holds it); a second copy of the same design numbered before the tag
function careerCopyName(doc, name, taken) {
  const id = doc && doc.career && typeof doc.career.id === 'string' && /^(main|dev|c[0-9a-z]{1,16})$/.test(doc.career.id) ? doc.career.id : 'main';
  const T = new Set(taken || []);
  let n = name + ' @' + id, i = 2;
  while (T.has(n) || (doc && doc.fleet && doc.fleet[n])) n = name + ' ' + i++ + ' @' + id;
  return n;
}
// a build SAVED in the career's garage: a name the career holds (its airframe row: the story's slots, a re-save) or a
// copy's tagged name stays; a new name becomes the career's own slot, tagged as a copy is (the sandbox never edits it)
function careerSaveKey(doc, name, taken) {
  if (!doc || doc.mode !== 'career' || careerSlotTag(name)) return name;
  if (doc.career && doc.career.airframes && doc.career.airframes[name]) return name;
  return careerCopyName(doc, name, taken);
}
// ...and a design BROUGHT IN is a purchase: the economy's airframe price over its ledger (the main hangar's labour, as a
// build materialised there - 76_economy.js econMaterialise, its row's how 'import', `of` the design it was copied from),
// on the COPY's slot (the page writes the copy's envelope: the design frozen there); refused short of the cash
function careerImport(doc, design, copy, cost, wants) {
  if (!doc || doc.mode !== 'career') return { ok: false, doc, why: 'not a career' };
  if (careerSlotTag(design)) return { ok: false, doc, why: design + ' is a career\u2019s own airframe, not a design' };
  if (!careerSlotTag(copy) || (doc.career.airframes && doc.career.airframes[copy])) return { ok: false, doc, why: 'no copy to make' };
  const r = econMaterialise(doc, copy, cost, wants, { how: 'import' });
  if (r.ok) r.doc.career.airframes[copy].of = design;
  return r;
}

// THE NORMALISER: the player document's own (its walk first), then the career block filled where missing and
// carried verbatim where present (unknown fields ride along).
function careerNormalise(r) {
  const d = playerNormalise(playerMigrate(r && typeof r === 'object' ? r : null));
  d.mode = 'career';
  // G2315: a career made before the cozy works holds the player default's untouched club - it becomes the career's
  // main hangar (the base, the tenure and anything else on the record kept); a touched one is the player's, kept
  if (careerMainUntouched(d.sheds.HOME)) { const m = careerMainShed(); if (m) d.sheds.HOME = Object.assign({}, d.sheds.HOME, m, { base: d.sheds.HOME.base, tenure: d.sheds.HOME.tenure }); }
  // G2319.1: the train-43 works back to today's club when that is the main hangar again (the base, the tenure kept)
  else if (!CAREER_MAIN.layout && careerMainT43Untouched(d.sheds.HOME)) {
    const h = d.sheds.HOME, c = playerDefault().sheds.HOME;
    d.sheds.HOME = Object.assign({}, h, { shell: c.shell, kits: c.kits.slice() }, { base: h.base, tenure: h.tenure });
    delete d.sheds.HOME.dims; delete d.sheds.HOME.layout;
  }
  const def = careerBlockDefault();
  const c = (d.career && typeof d.career === 'object') ? d.career : (d.career = def);
  for (const k of ['id', 'seed', 'name']) if (typeof c[k] !== 'string') c[k] = def[k];
  if (typeof c.cv !== 'number') c.cv = 1;
  // v1 -> v2 (G2650): the day the flown clock implies, when the career has none of its own
  if (!careerDayOk(c.day)) c.day = careerDayNorm(dayFromAbs(dayAbs(CAREER_DAY0) + Math.max(0, +d.clock || 0)));
  else c.day = careerDayNorm(c.day);
  // (WEATHER-SEASON) a day outside the flying season - an old save past 30 Sep - is lifted to the next opening
  { const L = careerSeasonLand(c.day); if (L.layup) c.day = careerDayNorm(L); }
  if (c.cv < CAREER_V) c.cv = CAREER_V;
  if (!c.voucher || typeof c.voucher !== 'object') c.voucher = def.voucher;
  if (!c.providers || typeof c.providers !== 'object') c.providers = {};
  for (const p of Object.keys(def.providers)) {
    const P = c.providers[p] = (c.providers[p] && typeof c.providers[p] === 'object') ? c.providers[p] : { rep: 0, arc: 0 };
    if (typeof P.rep !== 'number' || !isFinite(P.rep)) P.rep = 0;
    P.rep = Math.max(0, Math.min(CONTRACT_GEN.repMax, P.rep));
    if (typeof P.arc !== 'number' || !isFinite(P.arc) || P.arc < 0) P.arc = 0;
  }
  const C = c.contracts = (c.contracts && typeof c.contracts === 'object') ? c.contracts : def.contracts;
  for (const k of ['offered', 'accepted', 'done']) if (!Array.isArray(C[k])) C[k] = [];
  if (C.failed != null && !Array.isArray(C.failed)) C.failed = [];      // (MISSIONS-P2) kept when present: the failures
  if (c.sold != null && !Array.isArray(c.sold)) c.sold = [];             // ... and the airframes handed over
  if (c.sites != null && (typeof c.sites !== 'object' || Array.isArray(c.sites))) c.sites = {};   // (P3) the sites' states
  if (typeof C.tracked !== 'string' || !C.accepted.includes(C.tracked)) C.tracked = C.accepted[0] || null;
  if (!C.live || typeof C.live !== 'object') C.live = {};
  for (const id of C.accepted) if (!C.live[id] || typeof C.live[id] !== 'object') C.live[id] = { stage: 0, subs: [], picked: [], got: {} };
  if (!c.tracks || typeof c.tracks !== 'object') c.tracks = {};
  for (const t of Object.keys(def.tracks))
    if (typeof c.tracks[t] !== 'number' || !isFinite(c.tracks[t]) || c.tracks[t] < 0) c.tracks[t] = 0;
  for (const k of ['pilots', 'airframes']) if (!c[k] || typeof c[k] !== 'object' || Array.isArray(c[k])) c[k] = {};
  if (!Array.isArray(c.roster)) c.roster = [];
  if (!c.market || typeof c.market !== 'object') c.market = def.market;
  // G2290 (PILOTS): the roster's rows (76_pilots.js pilotsBlock: unknown ids dropped, a hired pilot always has a row)
  if (typeof pilotsBlock === 'function') pilotsBlock(d);
  // G3260 (ROUTES): the routes kept well-formed, the fleet's and the pilots' route marks agreeing with them (78b_routes.js)
  if (typeof routesBlock === 'function') routesBlock(d);
  // G3230 (TECH-MASK): the machine shop kept well-formed WHEN PRESENT (79b_tech.js); a career without one stays without
  if (c.tech !== undefined && typeof techNormalise === 'function') c.tech = techNormalise(c.tech);
  return d;
}

// ---- THE CAREER'S DAY (G2650 SIM-CLOCK) ---------------------------------------------------------------------------
const careerDayOk = o => !!(o && typeof o === 'object' && /^\d{4}-\d{2}-\d{2}$/.test(o.date) && typeof o.utc === 'number' && isFinite(o.utc));
// one instant, one spelling: the utc in [0, 86400) on its own UT date (whole seconds: the document is a save)
const careerDayNorm = o => { const r = dayFromAbs(Math.round(dayAbs(o))); return { date: r.date, utc: r.utc }; };
function careerDay(doc) {
  const c = doc && doc.career;
  return careerDayOk(c && c.day) ? careerDayNorm(c.day) : careerDayNorm(dayFromAbs(dayAbs(CAREER_DAY0) + Math.max(0, +(doc && doc.clock) || 0)));
}
// the career's day moves to `o` ({date, utc}) - FORWARD ONLY: an earlier instant is refused (the career never goes
// back; a wait, a flight's end, a stop all move it on). The same instant is a no-op that still answers ok.
function careerDaySet(doc, o) {
  if (!doc || !doc.career) return crNo(doc, 'not a career');
  if (!careerDayOk(o)) return crNo(doc, 'not a day: ' + JSON.stringify(o));
  const now = careerDay(doc);
  let to = careerDayNorm(o);
  // (WEATHER-SEASON) an instant past the season's close lands on the next opening: the winter layup, forward
  const L = careerSeasonLand(to);
  if (L.layup) to = careerDayNorm(L);
  const dt = dayAbs(to) - dayAbs(now);
  if (dt < 0) return crNo(doc, 'the career\'s clock only moves forward (' + now.date + ' ' + Math.round(now.utc) + ' s UT, asked ' + to.date + ' ' + Math.round(to.utc) + ' s)');
  const d = crClone(doc);
  d.career.day = to;
  return { ok: true, doc: d, why: '', dt, layup: L.layup };
}

// ---- THE FLYING SEASON AND THE WINTER LAYUP (WEATHER-SEASON, the user's call of 3 Nov; study §5.3, §9.1) -----------
// The career lives inside the season (20 May - 30 Sep, WEATHER_PLAN.SEASON: no snow, the crafted days' dates). An
// instant whose LOCAL date is past the close lands on the next year's opening at civil dawn; one before the opening
// (an old save, a hand-edited one) on that year's opening. Always FORWARD: the landing is later than the instant. The
// story tells it (the page's 'flydiy:layup' event, day_clock.js).
//   careerSeasonLand({date, utc}) -> { date, utc, layup: bool, season: the opening's year }
const CAREER_SEASON = Object.freeze({ open: '05-20', close: '09-30' });
function careerSeasonLand(o) {
  const S = (typeof WEATHER_PLAN !== 'undefined' && WEATHER_PLAN.SEASON) || CAREER_SEASON;
  const p = DAY.makeDay({ date: o.date, utc: o.utc });
  const ld = p.localDate, md = ld.slice(5), y = +ld.slice(0, 4);
  if (md >= S.open && md <= S.close) return { date: o.date, utc: o.utc, layup: false, season: y };
  const yy = md > S.close ? y + 1 : y;
  const q = DAY.makeDay({ date: yy + '-' + S.open, utc: 43200 });
  const u = dayPresetUtc(q, 'dawn');
  const r = dayFromAbs(q.jdn * 86400 + u);
  return { date: r.date, utc: r.utc, layup: true, season: yy };
}

// ---- THE OFFERS' SKY (G2665 NIGHT-OPS) -----------------------------------------------------------------------------
// The night work is drawn under the sky of the day the offers were made (73_ contractSky): the career's LOCAL date
// when this epoch's offers came, and the day's cloud cover as the page last saw it (`career.cover`, 0..1: overcast = no
// moon light). Stamped as `contracts.sky = { epoch, date, cover }` by careerRefresh (a refresh that keeps the epoch keeps
// the stamp), so an offer holds while the clock moves on; a career with no stamp (or a new epoch not yet refreshed)
// reads it live off its clock. careerOfferSky(doc) -> 73_'s sky (or null: no night work).
function careerLocalDate(doc) {
  const d = careerDay(doc);
  try { return DAY.makeDay({ date: d.date, utc: d.utc }).localDate; } catch (e) { return d.date; }
}
function careerSkyStamp(doc) {
  const c = doc.career, e = contractEpoch(careerDoneIds(doc).length), S = c.contracts && c.contracts.sky;
  if (S && S.epoch === e && /^\d{4}-\d{2}-\d{2}$/.test(S.date) && typeof S.cover === 'number') return S;
  const cover = Math.max(0, Math.min(1, +c.cover || 0));
  return { epoch: e, date: careerLocalDate(doc), cover: Math.round(cover * 100) / 100 };
}
function careerOfferSky(doc) {
  if (!doc || !doc.career || typeof contractSky !== 'function') return null;
  const S = careerSkyStamp(doc);
  return contractSky(S.date, S.cover);
}

// ---- WHICH CONTRACT AN ID IS --------------------------------------------------------------------------------
const careerDoneIds = doc => doc.career.contracts.done.map(x => x.id);
function careerContract(doc, id) {
  if (!id) return null;
  const A = contractAuthored();
  if (A[id]) return A[id];
  const c = doc && doc.career;
  // an ACCEPTED generated job is the record as it was offered (its load drew on the reputation of that moment;
  // a later contract moving the reputation must not change a job already taken)
  const L = c && c.contracts && c.contracts.live && c.contracts.live[id];
  if (L && L.rec && typeof L.rec === 'object') return L.rec;
  if (/^job:/.test(id)) {
    const m = /^job:(\w+):/.exec(id);
    return contractJobById(c ? c.seed : '', id, { rep: c && m && c.providers[m[1]] ? c.providers[m[1]].rep : 0, sky: careerOfferSky(doc) });
  }
  if (/\+\d+$/.test(id)) return contractFollowById(id, A);
  // G2260 (ECONOMY, GQ6): the Field Trust's loan job, offered below the wallet's floor (76_ econLoanJob)
  if (/^loan:/.test(id) && typeof econLoanJob === 'function') return econLoanJob(doc, id);
  // CERT-GATES: the "no questions asked" job, one per refresh (76_ econShadyJob)
  if (/^shady:/.test(id) && typeof econShadyJob === 'function') return econShadyJob(doc, id);
  return null;
}
function careerNeedsOk(doc, rec) {
  const N = rec.needs || {}, P = doc.career.providers[rec.provider] || { rep: 0 };
  if ((N.rep || 0) > P.rep + 1e-9) return false;
  const done = careerDoneIds(doc);
  // (MISSIONS-P3) the pack's containers (73b missionPackInstall): `needs.of` [{ ids, n }] - at least n of those done (a
  // chapter, a campaign before this one); `closed` { ids, n } - a choose:N chapter that has had its n: the rest close
  const nOf = c => (c.ids || []).filter(i => done.includes(i)).length;
  if ((N.of || []).some(c => nOf(c) < c.n)) return false;
  if (rec.closed && nOf(rec.closed) >= rec.closed.n) return false;
  // (PROJECTS, 13 Nov) a project step's mission (73b missionPackInstall from a pack's projects): offered while its project
  // stands at that step (career.projects[id].step === the step's index: the steps before done, their works finished), and
  // once the projects it requires are done
  if (N.project) { const S = (doc.career.projects || {})[N.project.id] || { step: 0 }; if (S.done || (S.step | 0) !== (N.project.step | 0)) return false; }
  if ((N.projects || []).some(id => !((doc.career.projects || {})[id] || {}).done)) return false;
  return (N.after || []).every(a => done.includes(a));
}

// ---- CERT-GATES: WHAT A MISSION NEEDS, WHAT A PLANE HOLDS ----------------------------------------------------------
// (the user 3 Nov: "you can fly an uncertified plane, but you cannot engage it in any mission in the story mode";
// "All passenger, freight, competition and order jobs should have it for sure"; A: every board job needs the
// COMMERCIAL certificate, surveys included; B: an accepted job is KEPT - nothing of it moves until a certified plane
// flies it. briefs/cert-gates-design-2026-11-03.md)
// THE CERTIFICATE OF A CAREER PLANE, per slot: career.airframes[slot].sign { fp, safe, comm, when, why } - the bench's
// signature (app.js careerSignNow) on the build's f3 (bench.js BENCH_FP), its two verdicts from BENCH_STATE() (the
// airworthiness one: every gating test held; the commercial one: 64b genCertTiers' comm, 'pass' | 'warn' | 'fail' - a
// warn is still a certificate). A maker's airframe (factory, not modified) and the story's starter (the tutor's
// "pre-certified") hold both until modified; procureOnSaveCert drops a signature a new f3 outgrew.
const CERT_NEED_WORDS = { safe: 'an airworthiness certificate', comm: 'a commercial certificate' };
// a contract record -> 'comm' | 'safe' | null: a shady job ("no questions asked") needs nothing; every board job, the
// Trust's loan job, every client order, every timed competition, anything that pays, carries or flies people for a
// client needs the commercial one; what is left (an unpaid flight with nothing aboard) the airworthiness one
function contractCertNeed(rec) {
  if (!rec) return null;
  if (rec.shady) return null;
  if (rec.kind === 'job' || rec.loan || rec.kind === 'build' || rec.timers) return 'comm';
  const P = rec.pay || {};
  const pays = (typeof P.total === 'number' && P.total > 0) || (+P.base || 0) > 0 || (P.bonus || []).length > 0;
  const carries = contractSubsOf(rec).some(s => s.load && ((+s.load.kg || 0) > 0 || (+s.load.pax || 0) > 0));
  return pays || carries ? 'comm' : 'safe';
}
// an airframe row (+ the fingerprint of the build that flies, when known) -> { safe, comm, why }
function careerCertOf(A, fp) {
  if (!A) return { safe: false, comm: false, why: 'not an airframe of the career' };
  if (!A.modified && (A.factory || (A.from === 'story' && A.story === 'starter')))
    return { safe: true, comm: true, why: A.factory ? 'the maker\'s certificate' : 'pre-certified' };
  const S = A.sign;
  if (!S || !S.fp) return { safe: false, comm: false, why: 'not certified: run the bench' };
  if (fp != null && fp !== S.fp) return { safe: false, comm: false, why: 'changed since the bench signed it: run the bench' };
  const safe = S.safe === 'pass' || S.safe === 'warn', comm = safe && (S.comm === 'pass' || S.comm === 'warn');
  return { safe, comm, why: !safe ? 'not airworthy' + (S.why ? ' (' + S.why + ')' : ': the bench check fails')
                                  : !comm ? 'no commercial certificate' + (S.why ? ' (' + S.why + ')' : '') : '' };
}
// does any plane of the fleet hold `need` (its signature as it stands: the bench re-signs at every roll-out). A fleet
// with no plane at all (a new career before its voucher) is not refused: the voucher buys a maker's plane, and the stop
// judges every flight
function careerFleetHolds(doc, need) {
  if (!need) return true;
  const af = (doc && doc.career && doc.career.airframes) || {}, F = Object.keys((doc && doc.fleet) || {});
  return !F.length || F.some(n => careerCertOf(af[n])[need]);
}
// the fleet card's line: "airworthy ✓ · commercial ✗ (doors)" / "not certified: run the bench"
function careerCertLine(A, fp) {
  const C = careerCertOf(A, fp);
  if (!C.safe) return C.why.charAt(0).toUpperCase() + C.why.slice(1);
  return 'airworthy ✓ · commercial ' + (C.comm ? '✓' : '✗' + (A && A.sign && A.sign.why ? ' (' + A.sign.why + ')' : ''));
}
// the bench's state -> a signature (null while the bench has no current check: nothing to sign). Pure: the page hands
// BENCH_STATE() and BENCH_FP() in. `why` names the commercial fails (their row ids, as the bench reports them)
function careerSignOfBench(st, fp, when) {
  if (!st || !fp || !st.comm) return null;
  const C = st.comm, air = !!st.passed;
  const fails = (C.fails || []).map(id => String(id).replace(/^[a-z]+\./, ''));
  return { fp, safe: air ? 'pass' : 'fail', comm: !air ? 'fail' : C.verdict === 'fail' ? 'fail' : C.verdict, when: when || null,
           why: !air ? 'the airworthiness tests are not all held' : C.verdict === 'fail' ? fails.join(', ') : '' };
}
// write it on the slot's airframe (a clone; the same document when it is the same signature)
function careerSign(doc, slot, sign) {
  const A = doc && doc.career && doc.career.airframes && doc.career.airframes[slot];
  if (!A || !sign) return { ok: false, doc, why: A ? 'nothing to sign' : 'not an airframe of the career' };
  const S = A.sign;
  if (S && S.fp === sign.fp && S.safe === sign.safe && S.comm === sign.comm && S.why === sign.why) return { ok: true, doc, why: 'the same signature' };
  const d = crClone(doc);
  d.career.airframes[slot].sign = Object.assign({}, sign);
  return { ok: true, doc: d, why: '' };
}

// ---- THE OFFERS -------------------------------------------------------------------------------------------------
// Per provider: the NEXT arc contract (its needs met), its standalone build contracts (needs met, not done),
// a follow-up for each delivered build contract (GQ26: the happy client comes back), and the jobs of this
// epoch (seed + completed count). Nothing accepted or done is offered again (a job's id carries its epoch, so
// the next epoch's jobs are new ones). Reputation never hides a tab (g7): it scales the jobs' loads.
function careerOfferIds(doc) {
  const c = doc.career, C = c.contracts;
  // (STORY-REVAMP) a career that ADOPTED a pack (73b careerPackAdopt) has a board only while that pack is in use: a page
  // that could not load it offers nothing, rather than another pack's missions or a drawn job
  if (c.pack && c.pack.id && typeof missionPackId === 'function' && missionPackId() !== c.pack.id) return [];
  const done = careerDoneIds(doc), taken = new Set(done.concat(C.accepted));
  const out = [];
  const A = contractAuthored(), sky = careerOfferSky(doc);
  // STORY-REVAMP (the user 13 Nov: "NO GENERATED JOBS at all: everything deterministic"): the pack in use states the
  // board's rules (73b missionPackRules; none stated = today's board). An authored mission that REPEATS
  // (repeat: { every: n }) is free again once n other contracts are done after its last time - the board's regular work
  const R = typeof missionPackRules === 'function' ? missionPackRules() : null;
  const again = id => { const r = A[id], e = r && r.kind !== 'job' && r.repeat ? +r.repeat.every : 0; return e >= 1 && done.length - 1 - done.lastIndexOf(id) >= e; };
  const free = id => !C.accepted.includes(id) && (!done.includes(id) || again(id));
  for (const p of Object.keys(CONTRACT_PROVIDERS)) {
    const P = CONTRACT_PROVIDERS[p];
    const next = P.arc.find(r => !done.includes(r.id));
    // (G2320) a contract the certificate cannot answer is HELD OUT (73_ contractCertifiable: the aerobatic box)
    if (next && !taken.has(next.id) && careerNeedsOk(doc, A[next.id]) && contractCertifiable(A[next.id])) out.push(next.id);
    for (const b of P.builds || []) if (free(b.id) && careerNeedsOk(doc, A[b.id]) && contractCertifiable(A[b.id])) out.push(b.id);
    // (G2665 NIGHT-OPS) the provider's authored night work, each once its needs are met - held out while no validated
    // design can fly it (73_ contractFlyable: the stretcher case)
    for (const r of P.night || []) if (free(r.id) && careerNeedsOk(doc, A[r.id]) && ((R && R.unflyable === 'offer') || contractFlyable(A[r.id]))) out.push(r.id);
    if (!R || R.jobs !== 'none') for (const j of contractJobs(c.seed, p, done.length, { rep: (c.providers[p] || { rep: 0 }).rep, sky })) if (!taken.has(j.id)) out.push(j.id);
  }
  // TUTORIAL v2 (TUTORIAL-LOCK): the story's own job is offered while its beat holds, whatever its chain's `after` says
  // (field.02 waits for field.01 in the career; the tutorial teaches it alone) - first on the list
  // (STORY-REVAMP: in a pack whose contracts come in any order it is on the list already - moved to the front all the same)
  if (typeof storyJobIds === 'function') for (const id of storyJobIds(doc).slice().reverse()) if (!taken.has(id)) { const i = out.indexOf(id); if (i >= 0) out.splice(i, 1); out.unshift(id); }
  // G2260 (ECONOMY, GQ6): no bankruptcy - below the floor the Field Trust offers its loan job (76_ econLoanOffer)
  const loan = typeof econLoanOffer === 'function' ? econLoanOffer(doc) : null;
  if (loan && !taken.has(loan)) out.unshift(loan);
  // CERT-GATES: the "no questions asked" job, from the second refresh on (76_ econShadyOffer)
  const shady = typeof econShadyOffer === 'function' && !(R && (R.shady === false || (R.jobs === 'none' && R.shady !== true))) ? econShadyOffer(doc) : null;
  if (shady && !taken.has(shady) && careerContract(doc, shady)) out.push(shady);
  // follow-ups: the last of each delivered build contract's chain
  const builds = done.filter(id => { if (/^job:/.test(id)) return false; const r = careerContract(doc, id); return r && r.kind === 'build'; });
  for (const id of builds) {
    const r = careerContract(doc, id), f = contractFollowUp(r);
    if (f && !taken.has(f.id) && contractCertifiable(f)) out.push(f.id);
  }
  return out;
}
function careerRefresh(doc) {
  doc.career.contracts.sky = careerSkyStamp(doc);          // (G2665) the offers' sky, held for the epoch
  doc.career.contracts.offered = careerOfferIds(doc);
  return doc;
}
function careerOffers(doc) {
  const d = careerRefresh(crClone(doc));
  return { ok: true, doc: d, offers: d.career.contracts.offered.map(id => careerContract(d, id)).filter(Boolean), why: '' };
}

// ---- ACCEPT, TRACK, ABANDON ---------------------------------------------------------------------------------------
// Accept many, track one (§8.2): accepting puts the contract in the list and, when none is tracked, tracks it.
function careerAccept(doc, id) {
  const C = doc.career && doc.career.contracts;
  if (!C) return crNo(doc, 'not a career');
  if (C.accepted.includes(id)) return crNo(doc, id + ' is already accepted');
  if (!careerOfferIds(doc).includes(id)) return crNo(doc, id + ' is not on offer');
  const rec = careerContract(doc, id);
  if (!rec) return crNo(doc, 'no contract ' + id);
  // CERT-GATES: refused while no plane of the fleet holds the certificate it needs (a client order's plane is built
  // after the accept: its delivery is judged at the stop)
  const need = contractCertNeed(rec);
  if (need && rec.kind !== 'build' && !careerFleetHolds(doc, need))
    return crNo(doc, 'This job needs ' + CERT_NEED_WORDS[need] + ', and none of your aeroplanes holds one: run the bench');
  const d = crClone(doc), D = d.career.contracts;
  D.accepted.push(id);
  D.live[id] = { stage: 0, subs: rec.stages[0].subs.map(() => false), picked: rec.stages[0].subs.map(() => false), got: {} };
  if (rec.kind === 'job') D.live[id].rec = rec;            // the job as offered (careerContract reads it back)
  // (MISSIONS-P2) an order that starts from the CLIENT'S airframe (startFrom: a validated design or a build file): the
  // page brings it (the effect) and binds it (careerOrderBind); only that airframe is delivered
  const effects = [];
  if (rec.kind === 'build' && rec.startFrom != null && rec.startFrom !== 'player') {
    D.live[id].start = { from: crClone(rec.startFrom), slot: null };
    effects.push({ k: 'clientPlane', id, from: crClone(rec.startFrom) });
  }
  if (!D.tracked) D.tracked = id;
  careerRefresh(d);
  return { ok: true, doc: d, why: '', effects };
}
function careerTrack(doc, id) {
  const C = doc.career && doc.career.contracts;
  if (!C || (id !== null && !C.accepted.includes(id))) return crNo(doc, id + ' is not accepted');
  const d = crClone(doc);
  d.career.contracts.tracked = id;
  return { ok: true, doc: d, why: '' };
}
function careerAbandon(doc, id) {
  const C = doc.career && doc.career.contracts;
  if (!C || !C.accepted.includes(id)) return crNo(doc, id + ' is not accepted');
  const d = crClone(doc), D = d.career.contracts;
  D.accepted = D.accepted.filter(x => x !== id);
  delete D.live[id];
  if (D.tracked === id) D.tracked = D.accepted[0] || null;
  careerRefresh(d);
  return { ok: true, doc: d, why: '' };
}

// ---- A FLIGHT'S END, ON ONE CONTRACT ------------------------------------------------------------------------------
// contractOnStop(career, contract, stopRecord, hooks) -> { ok, doc, why, events }
//   ok true: the document ADVANCED (a sub done or a load picked up, a stage, the contract completed: paid, the
//   reputation, the stage unlock, the follow-up offered); ok false: the very document handed in, untouched,
//   with the reason. A build contract's criteria are never judged here: hooks.acceptVerdict (ACCEPT) is asked,
//   and a missing hook is "pending" (events carry { k: 'pending' }).
function contractOnStop(doc, contract, stop, hooks) {
  if (!doc || !doc.career) return crNo(doc, 'not a career');
  const id = typeof contract === 'string' ? contract : contract && contract.id;
  const C = doc.career.contracts;
  if (!id || !C.accepted.includes(id)) return crNo(doc, (id || 'no contract') + ' is not accepted');
  const rec = (typeof contract === 'object' && contract) ? contractNormalise(contract) : careerContract(doc, id);
  if (!rec) return crNo(doc, 'no contract ' + id);
  if (!stop || typeof stop !== 'object') return crNo(doc, 'no stop record');
  if (stop.wrecked) return crNo(doc, 'the aeroplane is wrecked: nothing is delivered');
  if (!stop.aero) return crNo(doc, 'stopped off an aerodrome: nothing is delivered');
  // CERT-GATES (B: the job is KEPT): a plane not certified for the job moves nothing of it - no load picked up, nothing
  // delivered, no step done - and the job waits, accepted, for a certified plane (a stop without the certificate facts
  // is an older caller's: judged as before)
  const need = contractCertNeed(rec);
  if (need && stop.cert && !stop.cert[need])
    return crNo(doc, 'not certified for this job (it needs ' + CERT_NEED_WORDS[need] + (stop.cert.why ? '; ' + stop.cert.why : '') + '): nothing picked up, nothing delivered');
  const L = C.live[id] || { stage: 0, subs: [], picked: [], got: {} };
  const st = rec.stages[L.stage];
  if (!st) return crNo(doc, id + ' has no stage ' + L.stage);
  // (MISSIONS-P1) a leg whose steps run in ORDER (seq) is judged in order: the first step not done stops the rest; a
  // step a timer stops on is judged by its lap (73c missionTimersOnStop: the medal, the target)
  const seq = st.order === 'seq';
  let blocked = false;
  const res = st.subs.map((s, j) => {
    if (L.subs[j]) return { st: 'was' };
    if (blocked) return { st: 'no', why: 'after an earlier step of this leg' };
    let r = contractSubOnStop(rec, s, { picked: !!L.picked[j], start: L.start || null }, stop, hooks, doc);
    if (rec.timers && typeof missionTimerOnSub === 'function') r = missionTimerOnSub(rec, s, r, stop);
    // (MISSIONS-P3) the stop's own conditions on the step: the flight's time, its departure, who got on and off
    if ((s.require || s.embark != null || s.disembark != null) && typeof missionStopChecks === 'function') r = missionStopChecks(rec, s, r, stop);
    if (seq && r.st !== 'done') blocked = true;
    return r;
  });
  if (rec.timers && typeof missionTimerGroups === 'function') missionTimerGroups(rec, L.stage, res);
  if (!res.some(r => r.st === 'done' || r.st === 'picked')) {
    const r = res.find(x => x.st === 'no') || { why: 'nothing to do here' };
    const out = crNo(doc, r.why);
    if (r.pending) out.events = [{ k: 'pending', id, why: r.why }];
    return out;
  }
  const d = crClone(doc), D = d.career.contracts;
  const live = D.live[id] = D.live[id] || { stage: 0, subs: [], picked: [], got: {} };
  const events = [];
  let medal = live.medal || null;
  res.forEach((r, j) => {
    if (r.st === 'done') {
      live.subs[j] = true; live.picked[j] = false;
      Object.assign(live.got, r.got || {});
      if (r.medal) medal = live.medal = r.medal;
      events.push({ k: 'sub', id, stage: live.stage, sub: j });
      // (MISSIONS-P1/P2) the airframe a delivery handed over (the handover's), a lap timed, a line said
      if (st.subs[j].do === 'deliver' && stop.slot) live.slot = stop.slot;
      if (r.timer) { live.timers = Object.assign({}, live.timers || {}); live.timers[r.timer.id] = r.timer; events.push({ k: 'timer', id, timer: r.timer, medal: r.medal || null }); }
      // (STORY-REVAMP: COMPETE's seam 1) the STOL metres and the course's sum, kept for the card and the done row
      if (r.scores) { live.scores = (live.scores || []).filter(x => !r.scores.some(y => y.id === x.id)).concat(r.scores); events.push({ k: 'scores', id, scores: r.scores, medal: r.medal || null }); }
      if (r.course) { live.course = r.course; events.push({ k: 'course', id, course: r.course, medal: r.medal || null }); }
      // (MISSIONS-P3) every step's line, and what its done does (onDone: say, pay, a site's state)
      const sy = st.subs[j].say || r.say;
      if (sy) events.push({ k: 'say', id, say: sy });
      if (st.subs[j].onDone) careerOnDone(d, rec, st.subs[j].onDone, events);
    } else if (r.st === 'picked') {
      live.picked[j] = true;
      events.push({ k: 'picked', id, stage: live.stage, sub: j, at: stop.aero });
    }
  });
  if (typeof missionLegDone === 'function' ? missionLegDone(st, live.subs) : st.subs.every((s, j) => live.subs[j])) {   // (P3: choose:N)
    events.push({ k: 'stage', id, stage: live.stage });
    live.stage++;
    if (live.stage < rec.stages.length) {
      live.subs = rec.stages[live.stage].subs.map(() => false);
      live.picked = rec.stages[live.stage].subs.map(() => false);
    } else {
      // (MISSIONS-P2) damage ASSESSED at the end (§3.4: the rules' damage: 'assess'), off the stop that completed it
      if (rec.rules && typeof missionRulesJudge === 'function') { const a = missionRulesJudge(rec, stop).assess; if (a) live.assess = a; }
      careerComplete(d, rec, live, medal, events);
    }
  }
  return { ok: true, doc: d, why: '', events };
}
// the contract completed: paid net (G-COST), the provider's reputation (GQ28), the arc, the stage unlock (§11),
// the done list (the completed count the generator reads), and the offers refreshed (the follow-up among them)
function careerComplete(d, rec, live, medal, events) {
  const c = d.career, C = c.contracts;
  // PRICE-CAL: a build contract pays what the delivered airframe is worth to its client - its NEW price (76_economy
  // econDeliveredValue: the zero-days value + the new bonus; a used one at its used value) - unless the contract is a
  // FIXED price (rec.pay.fixed: its authored base, as before). Its ledger unknown: the authored base stands.
  const A = live && live.slot && c.airframes ? c.airframes[live.slot] : null;
  const dv = rec.kind === 'build' && !(rec.pay && rec.pay.fixed) && typeof econDeliveredValue === 'function' ? econDeliveredValue(A) : null;
  const pay = contractPayTotal(rec, live.got, medal, dv);
  playerCharge(d, -pay, rec.loan ? 'loan' : 'contract', rec.id);   // G2260: the Trust's loan job writes a `loan` line
  const P = c.providers[rec.rep.provider] || (c.providers[rec.rep.provider] = { rep: 0, arc: 0 });
  P.rep = Math.max(0, Math.min(CONTRACT_GEN.repMax, +(P.rep + (rec.rep.gain || 0)).toFixed(3)));
  const prov = CONTRACT_PROVIDERS[rec.provider];
  if (prov && prov.arc.some(r => r.id === rec.id)) c.providers[rec.provider].arc++;
  let unlocked = null;
  if (rec.unlock && rec.unlock.stage) {
    const m = /^(\w+):(\d+)$/.exec(rec.unlock.stage);
    if (m) { c.tracks[m[1]] = Math.max(c.tracks[m[1]] || 0, +m[2]); unlocked = rec.unlock.stage; }
  }
  const row = { id: rec.id, at: Math.round(d.clock || 0), pay };
  if (medal) row.medal = medal;
  // (STORY-REVAMP) a competition's result on its done row: every lap's seconds, the course's sum, the STOL metres - the
  // club's records are read off the done list (careerBest)
  if (live.timers) { row.laps = {}; for (const k of Object.keys(live.timers)) if (typeof live.timers[k].s === 'number') row.laps[k] = live.timers[k].s; }
  if (live.course && typeof live.course.s === 'number') row.course = live.course.s;
  if (live.scores) { row.stol = {}; for (const x of live.scores) if (typeof x.m === 'number') row.stol[x.id] = x.m; }
  C.done.push(row);
  C.accepted = C.accepted.filter(x => x !== rec.id);
  delete C.live[rec.id];
  if (C.tracked === rec.id) C.tracked = C.accepted[0] || null;
  // (MISSIONS-P2) THE DELIVERY (§7: "it is sold to the client at a higher price and is no longer ours"; "the BLUEPRINT is
  // saved automatically"): an aircraft order's delivered airframe leaves the fleet and the career's airframes, like a
  // sale; the event names its blueprint (the page saves the design to the sandbox under it) and the profit line
  if (rec.onDone) careerOnDone(d, rec, rec.onDone, events);             // (MISSIONS-P3) the mission's own done: its line, pay, a site
  const dl = typeof contractDelivery === 'function' ? contractDelivery(rec) : null;
  const handover = dl && dl.sold && live.slot && d.fleet && d.fleet[live.slot] ? careerHandover(d, live.slot, rec, pay, dl) : null;
  careerRefresh(d);
  const ev = { k: 'done', id: rec.id, pay, medal: medal || null, unlock: unlocked,
               followUp: rec.kind === 'build' ? ((contractFollowUp(rec) || {}).id || null) : null };
  if (handover) ev.handover = handover;
  if (live.assess) ev.assess = live.assess;
  if (live.timers) ev.timers = live.timers;
  if (live.scores) ev.scores = live.scores;
  if (live.course) ev.course = live.course;
  events.push(ev);
}
// (STORY-REVAMP) THE PLAYER'S BEST at a competition flown more than once: over its done rows, the least of each lap, of
// the course's sum and of each STOL line's metres (a regularity lap's least deviation is its medal's business, not this)
// -> { n, medal, laps: { id: s }, course: s | null, stol: { id: m } } | null
function careerBest(doc, id) {
  const rows = ((doc && doc.career && doc.career.contracts.done) || []).filter(r => r.id === id);
  if (!rows.length) return null;
  const rank = { gold: 3, silver: 2, bronze: 1 }, out = { n: rows.length, medal: null, laps: {}, course: null, stol: {} };
  for (const r of rows) {
    if (r.medal && (rank[r.medal] || 0) > (rank[out.medal] || 0)) out.medal = r.medal;
    for (const k of Object.keys(r.laps || {})) if (out.laps[k] == null || r.laps[k] < out.laps[k]) out.laps[k] = r.laps[k];
    for (const k of Object.keys(r.stol || {})) if (out.stol[k] == null || r.stol[k] < out.stol[k]) out.stol[k] = r.stol[k];
    if (typeof r.course === 'number' && (out.course == null || r.course < out.course)) out.course = r.course;
  }
  return out;
}
// (MISSIONS-P3) WHAT A DONE DOES (a step's or the mission's onDone): its line (an event), its pay (a ledger line, the
// contract's), a site's new state (career.sites; a site whose `track` is a world construction stage reveals it when
// built: the tracks move like an unlock). Mutates d.
function careerOnDone(d, rec, od, events) {
  if (od.say) events.push({ k: 'say', id: rec.id, say: od.say });
  if (typeof od.pay === 'number' && isFinite(od.pay) && od.pay > 0) { playerCharge(d, -od.pay, 'contract', rec.id); events.push({ k: 'bonus', id: rec.id, pay: od.pay }); }
  // STORY-REVAMP: what the done GIVES (machinery: 73b careerAbilityGrant - "a contract/project gives the machinery")
  if (Array.isArray(od.gives) && typeof careerAbilityGrant === 'function') for (const g of od.gives) careerAbilityGrant(d, g, events, rec.id);
  const S = od.site;
  if (S && typeof S.id === 'string') {
    const c = d.career;
    c.sites = Object.assign({}, c.sites || {}, { [S.id]: S.state });
    const m = /^(\w+):(\d+)$/.exec(S.track || '');
    if (m && S.state === 'built') c.tracks[m[1]] = Math.max(c.tracks[m[1]] || 0, +m[2]);
    events.push({ k: 'site', id: rec.id, site: S.id, state: S.state, unlock: m && S.state === 'built' ? S.track : null });
  }
}
// (MISSIONS-P2) THE HANDOVER: the airframe `slot` out of the fleet (71_ playerFleetReconcile: the canonical drop, the
// storage settled) and out of career.airframes; a pilot bound to it freed, a route on it ended (78b_ routesBlock); the
// sale on record (career.sold). Mutates d (careerComplete's clone) -> { slot, blueprint (the sandbox name) | null, cost,
// profit, client } - cost the economy's price when we made it (76_ econMaterialise `paid`); a client's own airframe
// (startFrom) was never ours: no cost, the pay is the profit
function careerHandover(d, slot, rec, pay, dl) {
  const c = d.career, A = (c.airframes && c.airframes[slot]) || {};
  const r = playerFleetReconcile(d, Object.keys(d.fleet).filter(n => n !== slot));
  for (const k of Object.keys(r.doc)) if (k !== 'career') d[k] = r.doc[k];   // the player's half; the career is ours
  delete c.airframes[slot];
  for (const p of Object.keys(c.pilots || {})) if (c.pilots[p] && c.pilots[p].plane === slot) c.pilots[p].plane = null;
  if (typeof routesBlock === 'function') routesBlock(d);
  const P = typeof contractProfit === 'function' ? contractProfit(pay, A.client ? 0 : A.paid) : { pay, cost: null, profit: null };
  c.sold = (Array.isArray(c.sold) ? c.sold : []).concat([{ slot, id: rec.id, at: Math.round(d.clock || 0), pay, cost: P.cost }]);
  return { slot, blueprint: dl && dl.blueprint && !A.client ? missionBlueprintName(slot) : null, cost: P.cost, profit: P.profit, client: !!A.client };
}
// (MISSIONS-P2) A MISSION FAILED (§3.4, its rules broken; or the page's give-up): out of the accepted list, its progress
// gone, on record (contracts.failed); offered again as long as its needs hold - the RESTART is accepting it again
// (careerRestart). A client's airframe (startFrom) goes back to the client. -> { ok, doc, why, events }
function careerFail(doc, id, why) {
  const C = doc && doc.career && doc.career.contracts;
  if (!C || !C.accepted.includes(id)) return crNo(doc, id + ' is not accepted');
  const d = crClone(doc), D = d.career.contracts, live = D.live[id] || {};
  if (live.start && live.start.slot && d.fleet[live.start.slot]) {
    const r = playerFleetReconcile(d, Object.keys(d.fleet).filter(n => n !== live.start.slot));
    for (const k of Object.keys(r.doc)) if (k !== 'career') d[k] = r.doc[k];
    delete d.career.airframes[live.start.slot];
  }
  D.accepted = D.accepted.filter(x => x !== id);
  delete D.live[id];
  if (D.tracked === id) D.tracked = D.accepted[0] || null;
  D.failed = (Array.isArray(D.failed) ? D.failed : []).concat([{ id, at: Math.round(d.clock || 0), why: String(why || 'failed') }]);
  careerRefresh(d);
  return { ok: true, doc: d, why: '', events: [{ k: 'failed', id, why: String(why || 'failed'), restart: D.offered.includes(id) }] };
}
// (MISSIONS-P2) THE RESTART: a failed mission accepted again, from its first step
function careerRestart(doc, id) {
  const C = doc && doc.career && doc.career.contracts;
  if (!C || !(C.failed || []).some(f => f.id === id)) return crNo(doc, id + ' has not failed');
  const r = careerAccept(doc, id);
  if (r.ok) r.events = [{ k: 'restart', id }];
  return r;
}
// (MISSIONS-P2) THE CLIENT'S AIRFRAME ARRIVED: the page brought it (the accept's clientPlane effect) into the fleet as
// `slot`; it is bound to the order (only it is delivered) and stands in career.airframes as the CLIENT'S (no price, not
// ours: the handover gives it back with no cost)
function careerOrderBind(doc, id, slot) {
  const C = doc && doc.career && doc.career.contracts, L = C && C.live && C.live[id];
  if (!L || !L.start) return crNo(doc, id + ' waits for no client airframe');
  if (typeof slot !== 'string' || !slot) return crNo(doc, 'no slot');
  const d = crClone(doc);
  d.career.contracts.live[id].start.slot = slot;
  d.career.airframes[slot] = Object.assign({}, d.career.airframes[slot] || {}, { client: id, paid: 0, how: 'client', at: Math.round(d.clock || 0) });
  return { ok: true, doc: d, why: '' };
}

// ---- A FLIGHT'S END, ON THE CAREER -----------------------------------------------------------------------------------
// Every accepted contract (the tracked one first) meets the stop; the document comes back advanced by each that
// moved, with every event and, for those that did not move, why.
function careerOnStop(doc, stop, hooks) {
  if (!doc || !doc.career) return crNo(doc, 'not a career');
  let C = doc.career.contracts;
  let d = doc, moved = false;
  const events = [], why = {};
  // CERT-GATES: A CRASH WITH A "NO QUESTIONS ASKED" JOB ACCEPTED fails it, and the word gets around: every provider
  // loses ECON_SHADY.crashRep (76_)
  if (stop && stop.wrecked && typeof ECON_SHADY !== 'undefined') for (const id of C.accepted.filter(x => /^shady:/.test(x))) {
    const f = careerFail(d, id, 'crashed on a job nobody asked questions about');
    if (!f.ok) continue;
    d = f.doc; moved = true;
    for (const p of Object.keys(d.career.providers)) { const P = d.career.providers[p]; P.rep = Math.max(0, +((P.rep || 0) - ECON_SHADY.crashRep).toFixed(3)); }
    events.push(...f.events, { k: 'rep', id, all: -ECON_SHADY.crashRep, why: 'the word gets around' });
  }
  C = d.career.contracts;
  // (MISSIONS-P2) THE FAILURE RULES FIRST (§3.4): a mission in progress on this flight (the tracked one, or one with a
  // step done or a load aboard) whose rules the stop breaks - a crash, someone hurt, the freight harmed, the airframe
  // damaged where it says fail - FAILS, and is offered again (the restart). The page hands a crash's stop here too.
  if (typeof missionRulesJudge === 'function') for (const id of C.accepted.slice()) {
    const rec = careerContract(d, id), L = d.career.contracts.live[id] || {};
    if (!rec || !rec.rules) continue;
    const busy = id === d.career.contracts.tracked || (L.picked || []).some(Boolean) || (L.subs || []).some(Boolean) || (L.stage || 0) > 0
      || !!(stop && stop.tracks && stop.tracks[id]);                         // the flight tracked it (its gates, its strikes)
    const v = busy ? missionRulesJudge(rec, stop) : null;
    if (v && v.fail) { const f = careerFail(d, id, v.fail); if (f.ok) { d = f.doc; moved = true; events.push(...f.events); } }
  }
  C = d.career.contracts;
  const order = (C.tracked ? [C.tracked] : []).concat(C.accepted.filter(x => x !== C.tracked));
  for (const id of order) {
    const r = contractOnStop(d, id, stop, hooks);
    if (r.ok) { d = r.doc; moved = true; events.push(...r.events); }
    else { why[id] = r.why; if (r.events) events.push(...r.events); }
  }
  return moved ? { ok: true, doc: d, why: '', events, untouched: why } : { ok: false, doc, why: 'no contract moved', events, untouched: why };
}
// ===========================================================================
// THE CAREER, WIRED TO THE PAGE (G2320 CAREER-WIRE) — the pure half of the
// wiring: the MAP's record built off the career document (careerMapRecord), a
// certificate's facts off a validated design or a saved build's shakedown, the
// stop record a flight's end hands to careerOnStop (careerStopRecord), the
// sites a flight passed over (careerOverflewAdd), ACCEPT's verdict as
// CONTRACT-MODEL's hook (careerAcceptHook), and the events as words for the
// arrival card (careerEventLines). futureDesigns/GAME-2026-10-06.md §R, §7.3,
// §8.3, §13.2; HANDOVER G2240 / G2250 / G2270 "OPEN / FOR THE COORDINATOR".
// ===========================================================================
// THE RECORD THE MAP READS (map_menu.js mapAdapt; the shape of tools/fixtures/contracts_sample.json, §7.3):
//   { what: 'flydiy-career-map', v, source: 'career',
//     providers: [ { id, name, short, colour, home, line, rep, track, client: { id, name, face, faceBig, bg } | null } ],
//                  (G3616 PEOPLE: the provider's face - 72_people.js peopleClientOf; face 128 / faceBig 256 px cuts; G3620 bg: the
//                  background the big portrait alone layers behind the head - the small face stays transparent)
//     contracts: [ the accepted (in order) then the offers: { id, provider, kind, title, brief (RESOLVED words),
//                  stages: [ { subs: [ {do, from?, to?, at?, load?, when?, crit?: [ {k, op, v, at?, words} ]} ] } ],
//                  pay: contractPay(rec) + { bonus }, rep, unlock?, followLine?, classes,
//                  mark: { ok, gear: {ok, why}, door: {ok, why, items} } | null (G2340: the ✓ / ✗, freightMark) } ],
//     career: { accepted, tracked, stage: {id: n}, live: {id: {stage, subs, picked}}, wallet, clock, done, voucher },
//     fleet: [ { slot, name, where: playerWhere, cert | null } ],    the player document's own airframes
//     board: [ { name, cert } ] }                                     (opts.board: designs not materialised)
// A certificate (`cert`, the map's facts): { seats, payloadKg, emptyKg, toRunM, gear, power, tasKmh, enduranceMin,
// spanM, cost, tankL, ult, from } — from the career's own airframe row (`career.airframes[slot].design`, a
// CONTRACT_DESIGNS id: the voucher's maker Cub, PROCURE's purchases), else the page's reading of the saved build's
// shakedown (opts.certs[slot], careerDesignOfShake's row), else null: "certificate not read yet".
//
// Pure: no DOM, no storage, no clock (the gate scans this file as it scans 72-74).
// ===========================================================================

// THE LOOK of the providers on the map (a UI colour per tab; the names are text keys)
const CAREER_MAP_LOOK = { field: '#d9a441', minedock: '#c2603e', resort: '#5f9fd0', survey: '#79a86a', clients: '#a98bc4' };
const CAREER_MAP_V = 1;
const cwClone = o => JSON.parse(JSON.stringify(o));

// ---- A CERTIFICATE'S FACTS --------------------------------------------------------------------------------
// a CONTRACT_DESIGNS-shaped row -> the facts the map's card states (the cabin's payload is CONTRACT-MODEL's own
// rule: the seats beside the pilot x the station mass + the baggage)
function careerDesignCert(D, from) {
  if (!D || typeof D !== 'object') return null;
  const seats = D.seats | 0;
  return {
    seats, payloadKg: Math.max(0, seats - 1) * CONTRACT_FIT.occKg + (D.bagKg || 0),
    emptyKg: D.emptyKg, toRunM: D.toM, gear: D.gear || 'wheels', power: D.power || 'fuel',
    tasKmh: D.cruiseKmh, enduranceMin: D.cruiseKmh > 0 ? Math.round(D.rangeKm / D.cruiseKmh * 60) : null,
    spanM: D.spanM, cost: D.cost, tankL: D.tankL, ult: contractCertUlt(), massKg: D.massKg, rangeKm: D.rangeKm,
    from: from || D.id || null,
  };
}
// a saved build's shakedown (genShakedown's object, as the page's memo keeps it) -> a CONTRACT_DESIGNS row,
// measured the way GATE CONTRACTS measures the five validated designs
function careerDesignOfShake(s, spec, label) {
  if (!s || !s.envelope) return null;
  const floats = s.gearType === 'floats' || (spec && typeof stripGear === 'function' && stripGear(spec) === 'floats');
  return { id: null, label: label || '', gear: floats ? 'floats' : 'wheels', seats: s.envelope.seats,
           bagKg: (spec && spec.cabin && spec.cabin.baggage) || 0, massKg: s.mass, emptyKg: s.empty, toM: s.TORun,
           cruiseKmh: s.VCruise * 3.6, rangeKm: s.rangeKm, spanM: s.span, cost: s.cost, tankL: s.energyL, power: s.energyKind };
}

// ---- THE MAP'S RECORD -----------------------------------------------------------------------------------------
function cwSub(u, F) {
  const s = cwClone(u);
  if (s.crit) s.crit = s.crit.map(c => Object.assign({}, c, { words: contractCritWords(c, F) }));
  return s;
}
function careerMapContract(doc, id, F, opts) {
  const rec = careerContract(doc, id);
  if (!rec) return null;
  const vars = contractVars(rec, F);
  const pay = Object.assign(contractPay(rec, F), { bonus: cwClone((rec.pay && rec.pay.bonus) || []) });
  const out = {
    id: rec.id, provider: rec.provider, kind: rec.kind,
    title: contractText(rec.title, vars), brief: contractText(rec.brief, vars),
    stages: rec.stages.map(st => ({ subs: st.subs.map(u => cwSub(u, F)) })),
    pay, rep: cwClone(rec.rep || null), classes: contractClasses(rec, F),
  };
  if (rec.unlock) out.unlock = cwClone(rec.unlock);
  if (rec.kind === 'build') out.followLine = contractFollowLine(rec);
  // (G2665 NIGHT-OPS) the window, the runways lit / unlit, the moon: the job line's facts (careerNightLine)
  const nl = careerNightLine(doc, rec, Object.assign({ fields: F }, opts || {}));
  if (nl) out.night = nl;
  // (MISSIONS-P1/P2) a mission's places as marker data (73c missionMarkers: what the map and the world draw), its
  // preferences and its delivery - only on a record that has them (today's contracts' map record is unchanged)
  const L = doc && doc.career && doc.career.contracts && doc.career.contracts.live && doc.career.contracts.live[id];
  if (typeof missionMarkers === 'function' && contractSubsOf(rec).some(s => s.place)) out.markers = missionMarkers(rec, L, { fields: F, spots: opts && opts.spots });
  if (Array.isArray(rec.prefs) && rec.prefs.length) out.prefs = cwClone(rec.prefs);
  if (rec.client) out.client = rec.client;
  if (rec.rules) out.rules = cwClone(rec.rules);
  return out;
}

// ---- THE NIGHT ON THE JOB LINE (G2665 NIGHT-OPS; §R.3: "the route line says lit / unlit", the job states the moon) -----
// A contract whose route has a time-of-day window -> the line's facts, or null (no window):
//   { when: 'after dusk', night: bool, open: bool (the window is open at the career's hour), opens: 'HH:MM',
//     date: the night's local date (the NEXT opening from the career's clock, or tonight's while it is open),
//     stops: [{ id, name, lit, glide }] (every runway of the route: 25_airfield's rule - land strips lit, water lanes
//     not; an unlit strip at night is the player's call, never a ✗), moon: 73_ contractMoonAt at the window's middle
//     | null (a day window), moonWords, pay: { night, dark } (the premiums the job's pay holds), line: the words }
// opts: { day: a DAY (the page's world.day; else the career's own instant on the default geo), cover: the day's cloud
// cover now (else the career's last seen), fields }
const cwBase = n => String(n || '').replace(/\s+\d{2}[LRC]?\/\d{2}[LRC]?$/, '');
const cwHhmm = h => { const m = Math.round((((h % 24) + 24) % 24) * 60) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
// the career's local date and hour (the page's day when handed, else a scratch day at the career's instant)
function careerLocalNow(doc, day) {
  let d = day;
  if (!d || !d.localDate) { const o = careerDay(doc); try { d = DAY.makeDay({ date: o.date, utc: o.utc }); } catch (e) { return null; } }
  return { date: d.localDate, hour: d.localSeconds / 3600 };
}
const cwDateAdd = (date, n) => dayFromAbs(dayAbs({ date, utc: 43200 }) + n * 86400).date;
// the night (its evening's local date) the window next stands open in, from the local date + hour: the current one while
// it is open, else the next to open. A night N's hours >= 12 are N's evening, < 12 the next morning's.
function careerWindowNight(w, now, cover) {
  let best = null;
  for (const k of [-1, 0, 1, 2]) {
    const N = cwDateAdd(now.date, k), sky = contractSky(N, cover);
    if (!sky) return null;
    const S = contractWhenSpan(w, sky.duskH, sky.dawnH);
    const at = h => k * 24 + (h >= 12 ? h : h + 24);            // hours from the start of today, local
    let t0 = at(S[0]), len = ((S[1] - S[0]) % 24 + 24) % 24;
    if (w.before === 'dusk') { t0 = k * 24; len = S[1]; }        // the day's window: midnight to dusk of that date
    const t1 = t0 + len, T = now.hour;
    if (T >= t0 && T < t1) return { N, sky, open: true, h0: S[0] };
    if (t0 > T && !best) best = { N, sky, open: false, h0: S[0] };
  }
  return best;
}
function careerNightLine(doc, rec, opts) {
  opts = opts || {};
  const F = opts.fields || CONTRACT_FIELDS;
  const subs = contractSubsOf(rec), u = subs.find(x => x.when && !contractWhenWhy(x.when));
  if (!u || typeof contractSky !== 'function') return null;
  const w = u.when, now = careerLocalNow(doc, opts.day);
  const cover = typeof opts.cover === 'number' ? opts.cover : +((doc && doc.career && doc.career.cover) || 0);
  const nt = now ? careerWindowNight(w, now, cover) : null;
  const sky = nt ? nt.sky : contractSky(CONTRACT_NIGHT.sky0, cover);
  const night = contractWhenNight(w, sky ? sky.duskH : null, sky ? sky.dawnH : null);
  const stops = [];
  for (const st of contractStops(rec)) {
    if (st.what === 'over' || stops.some(x => x.id === st.at)) continue;
    const f = F[st.at]; if (!f) continue;
    stops.push({ id: st.at, name: cwBase(f.name), lit: f.lit != null ? !!f.lit : f.surf !== 'water', glide: f.glide || null });
  }
  const moon = night && sky ? contractMoonAt(sky, contractWhenMid(w, sky.duskH, sky.dawnH)) : null;
  const P = contractPay(rec, F);
  const out = { when: contractWhenWords(w), night, open: !!(nt && nt.open), opens: nt ? cwHhmm(nt.h0) : '', date: nt ? nt.N : null,
                stops, moon, moonWords: contractMoonWords(moon), pay: { night: P.night || 0, dark: P.dark || 0 } };
  const parts = [out.when + (nt ? (nt.open ? ' · open now' : (w.arrive ? '' : ' · opens ' + out.opens)) : '')];
  if (night) {
    for (const x of stops) parts.push(x.name + (x.lit ? ' lit' + (x.glide ? ' (' + x.glide.toUpperCase() + ')' : '') : ' unlit'));
    if (out.moonWords) parts.push(out.moonWords);
    if (P.night) parts.push('night pay +' + CONTRACT_PAY.nightPct + ' %' + (P.dark ? ', moonless +' + CONTRACT_PAY.darkPct + ' %' : ''));
  }
  out.line = parts.join(' · ');
  return out;
}
// THE TRACKED CONTRACT'S WINDOW NOW (G2665): the first open sub of its current stage that carries a `when` -> { id, sub,
// when, words, to } or null - the route row's "until the window opens" wait and the night-shy pilot's leg read it
function careerTrackedWhen(doc) {
  const C = doc && doc.career && doc.career.contracts;
  if (!C || !C.tracked) return null;
  const rec = careerContract(doc, C.tracked), L = C.live[C.tracked] || { stage: 0, subs: [] };
  const st = rec && rec.stages[L.stage];
  if (!st) return null;
  const j = st.subs.findIndex((s, i) => !L.subs[i] && s.when && !contractWhenWhy(s.when));
  if (j < 0) return null;
  const s = st.subs[j];
  return { id: rec.id, sub: j, when: cwClone(s.when), words: contractWhenWords(s.when), to: s.to || null, from: s.from || null };
}
// the Wait "until the window opens" for the tracked contract at the page's day -> null (nothing tracked with a window,
// or the window is open now) | { target (DAY_CLOCK.wait's: 'dusk' or local hours), words: 'after dusk', h0, id }
function careerWaitWindow(doc, day) {
  const T = careerTrackedWhen(doc);
  if (!T) return null;
  const now = careerLocalNow(doc, day);
  if (!now) return null;
  const sky = contractSky(now.date, 0), dd = day && typeof dayDuskDawnH === 'function' ? dayDuskDawnH(day) : sky;
  const r = contractWhenWait(T.when, now.hour, dd.duskH, dd.dawnH);
  return r ? { target: r.target, h0: r.h0, words: T.words, id: T.id } : null;
}
// (G2340 FREIGHT) THE MARK (§R.2: ✓ / ✗ only for the hard no-no's - surface vs gear, and NO DOOR FITS: an item that
// passes no door of any of the player's planes; a build contract carries none). The fleet's designs: the career's
// airframe rows (CONTRACT_DESIGNS + their FREIGHT_CARDS), opts.certs' shakedown rows (no card: their doors are not
// known, so they never make a ✗), opts.cards[slot] (a card the page measured) -> freightMark's { ok, gear, door }
function careerMapMark(doc, id, fleet, F) {
  const rec = careerContract(doc, id);
  return rec && typeof freightMark === 'function' ? freightMark(rec, fleet, F) : null;
}
// THE SKY'S COVER FOR THE MOON (WEATHER-FIXES F7, 2026-11-03): the EFFECTIVE cover (07_day cloudCoverEff - a front's
// overcast hides the moon as a declared one does), else the declared, else undefined (no day: the job's own stamp)
function careerSkyCover(day) {
  if (!day) return undefined;
  if (typeof day.cloudCoverEff === 'number' && isFinite(day.cloudCoverEff)) return day.cloudCoverEff;
  return typeof day.cloudCover === 'number' ? day.cloudCover : undefined;
}
// careerMapRecord(careerDoc, world, opts) -> the record above. `world` names the fleet's places (playerPlace);
// opts: { certs: {slot: design row}, board: [{name, design}], fields, cards: {slot: freight card} }.
function careerMapRecord(doc, world, opts) {
  opts = opts || {};
  const F = opts.fields || CONTRACT_FIELDS;
  const c = doc && doc.career;
  if (!c) return { what: 'flydiy-career-map', v: CAREER_MAP_V, source: 'career', providers: [], contracts: [], fleet: [], board: [], career: {} };
  const C = c.contracts;
  const providers = Object.keys(CONTRACT_PROVIDERS).map(id => {
    const P = CONTRACT_PROVIDERS[id];
    const who = P.person || (typeof peopleClientOf === 'function' ? peopleClientOf(id) : null);   // (STORY-REVAMP: a pack's client names its person)
    return { id, name: contractText(P.name), short: contractText('prov.' + id + '.short'), colour: P.colour || CAREER_MAP_LOOK[id] || '#888',
             home: (P.fields && P.fields[0]) || null, line: contractText(P.desc),
             rep: (c.providers[id] || {}).rep || 0, track: (c.tracks || {})[P.track] || 0,
             client: who && typeof peopleName === 'function'
               ? { id: who, name: peopleName(who), face: peopleFace(who, 128), faceBig: peopleFace(who, 256), bg: peopleBg(who) } : null };
  });
  const offered = careerOfferIds(doc).filter(id => !C.accepted.includes(id));
  const nightOpts = { day: opts.day || (world && world.day) || null, cover: typeof opts.cover === 'number' ? opts.cover : careerSkyCover(world && world.day) };
  const contracts = C.accepted.concat(offered).map(id => careerMapContract(doc, id, F, nightOpts)).filter(Boolean);
  const stage = {}, live = {};
  for (const id of C.accepted) {
    const L = C.live[id] || { stage: 0, subs: [], picked: [] };
    stage[id] = L.stage | 0;
    live[id] = { stage: L.stage | 0, subs: (L.subs || []).slice(), picked: (L.picked || []).slice() };
  }
  const af = c.airframes || {}, certs = opts.certs || {};
  const certOf = n => {
    const A = af[n];
    // (G2280 PROCURE) a maker's or a used airframe carries its own certificate (the options' measured effects); a
    // MODIFIED one has none (withdrawn): its facts are the saved build's shakedown, if this browser read it
    if (A && A.modified) return certs[n] ? careerDesignCert(certs[n], 'the saved build\'s shakedown') : null;
    if (A && A.cert && typeof A.cert === 'object') return careerDesignCert(A.cert, A.design || null);
    if (A && A.design && CONTRACT_DESIGNS[A.design]) return careerDesignCert(CONTRACT_DESIGNS[A.design], A.design);
    if (certs[n]) return careerDesignCert(certs[n], 'the saved build\'s shakedown');
    return null;
  };
  const fleet = Object.keys(doc.fleet || {}).sort().map(n => {
    const W = typeof playerWhere === 'function' ? playerWhere(doc, n) : { kind: 'none', aero: null, hangar: null };
    // (CERT-GATES) the fleet card's certificate line (74_ careerCertLine: airworthy ✓ · commercial ✗ (doors))
    return { slot: n, name: n, where: { kind: W.kind, aero: W.aero, hangar: W.hangar }, cert: certOf(n),
             certLine: typeof careerCertLine === 'function' ? careerCertLine(af[n]) : '' };
  });
  // the designs the mark reads, per airframe: the career's design row (its card), else the shakedown's row
  const cards = opts.cards || {};
  const markFleet = Object.keys(doc.fleet || {}).sort().map(n => {
    const A = af[n];
    const design = (A && A.design && CONTRACT_DESIGNS[A.design]) || certs[n] || null;
    return { slot: n, design, card: cards[n] || (A && A.design && typeof freightCardOf === 'function' ? freightCardOf(CONTRACT_DESIGNS[A.design]) : null) };
  });
  for (const c of contracts) c.mark = careerMapMark(doc, c.id, markFleet, F);
  const board = (opts.board || []).map(b => ({ name: b.name, cert: careerDesignCert(b.design, b.name) }));
  return {
    what: 'flydiy-career-map', v: CAREER_MAP_V, source: 'career',
    providers, contracts,
    career: { accepted: C.accepted.slice(), tracked: C.tracked || null, stage, live, wallet: doc.wallet, clock: doc.clock || 0,
              done: C.done.length, voucher: cwClone(c.voucher || null) },
    fleet, board,
    // G2290 (PILOTS): the Pilots tab - the hired pilots and the 2-3 looking for work (76_pilots.js pilotsCard: text
    // resolved, the place by the fleet ledger)
    pilots: typeof pilotsCard === 'function' ? PILOTS_ORDER.map(id => pilotsCard(doc, id, world)).filter(p => p && (p.hired || p.onOffer)) : [],
  };
}

// ---- THE FLIGHT'S EVIDENCE: the sites it passed over, and the stop record ----------------------------------------
// the aerodromes within their field radius (38b_dest.js FLIGHT_FIELD_R, from the strip's rectangle) of (x, z),
// added to `set` (an array of ids, kept in the order first passed) -> set
function careerOverflewAdd(world, x, z, set) {
  const out = set || [];
  for (const a of ((world && world.aerodromes) || [])) {
    if (!a || !a.id || a.kind === 'meadow' || out.includes(a.id)) continue;
    if (flightStripGeom(a, x, z).d <= FLIGHT_FIELD_R) out.push(a.id);
  }
  return out;
}
// THE STOP RECORD (74_career.js contractOnStop's): o = { how, aero (flightWhere's id when flightCanDepart, else null),
// wrecked, slot, gear, occupants (everyone aboard, the pilot counted), cargoKg, items, row: {from, to, t}, overflew,
// hour, duskH?, dawnH?, structural } -> { how, aero, wrecked, structural: {damaged, why}, slot, gear, load: {kg, pax, items?},
// row, overflew, hour, duskH?, dawnH? }. (G2705) `structural` is Deform's sim.damage().structural as the page read it
// ({ damaged, broken, separated, why }; absent before train 41 = not damaged): an acceptance or a challenge flown bent fails
// (73_ contractSubOnStop). Only a STOP delivers:
// an ending that is not 'stopped' carries no aerodrome. (G2340 FREIGHT) THE LOAD IS THE LOADED ITEMS: with items
// aboard (FREIGHT-LOAD's accepted packing), `load.items` is them and `load.kg` their sum; with none, the typed
// cargo kg stands (the fallback).
function careerStopRecord(o) {
  o = o || {};
  const occ = Math.max(0, Math.round(+o.occupants || 0));
  const items = Array.isArray(o.items) && o.items.length && typeof freightItem === 'function' ? freightSplit(o.items) : null;
  const load = items ? { kg: freightKg(items), pax: Math.max(0, occ - 1), items }
                     : { kg: Math.max(0, Math.round(+o.cargoKg || 0)), pax: Math.max(0, occ - 1) };
  const out = {
    how: o.how || 'stopped',
    aero: (o.how === 'stopped' || o.how == null) && o.aero ? o.aero : null,
    wrecked: !!o.wrecked, slot: o.slot || null, gear: o.gear || null,
    structural: { damaged: !!(o.structural && o.structural.damaged), why: (o.structural && o.structural.why) || null },
    load,
    row: { from: (o.row && o.row.from) || null, to: (o.row && o.row.to) || null, t: Math.max(0, Math.round(+(o.row && o.row.t) || 0)) },
    overflew: Array.isArray(o.overflew) ? o.overflew.slice() : [],
    hour: (typeof o.hour === 'number' && isFinite(o.hour)) ? Math.round(o.hour * 100) / 100 : null,
  };
  // (G2650 SIM-CLOCK) the day's own dusk / dawn (07b_clock.js dayDuskDawnH), only when the page hands them in: a
  // time-of-day window is judged on them (73_ contractWhenOk), else on the constants as before
  for (const k of ['duskH', 'dawnH']) if (typeof o[k] === 'number' && isFinite(o[k])) out[k] = Math.round(o[k] * 100) / 100;
  // (MISSIONS-P1/P2) what a mission judges, only when the page hands it in (a stop without them is today's, to the byte):
  //   tracks     { <contract id>: 73c missionTrackEvidence } - the flight's points, gates and rings, its timers' laps
  //   spot       '<field>:<spot id>' the tie-down spot it stopped on (25_ fleetSpotDist <= 0)    (park)
  //   waitedMin  minutes waited there (the page's Wait)                                         (wait)
  //   spec       the delivered airframe's spec                                                  (an order's preferences)
  //   occ        [{ name, band }] the seats' injury bands (34_ genOccWire)                      (the rules: injury)
  //   freight    { harmed }                                                                     (the rules: freight)
  if (o.tracks && typeof o.tracks === 'object') out.tracks = JSON.parse(JSON.stringify(o.tracks));
  if (typeof o.spot === 'string' && o.spot) out.spot = o.spot;
  if (typeof o.waitedMin === 'number' && isFinite(o.waitedMin)) out.waitedMin = Math.max(0, Math.round(o.waitedMin));
  if (o.spec && typeof o.spec === 'object') out.spec = o.spec;
  if (Array.isArray(o.occ)) out.occ = o.occ.filter(x => x && typeof x === 'object').map(x => ({ name: x.name || null, band: Math.max(0, Math.min(4, Math.round(+x.band || 0))) }));
  if (o.freight && typeof o.freight === 'object') out.freight = { harmed: !!o.freight.harmed };
  // (CERT-GATES) the flying plane's certificates (74_ careerCertOf off its airframe and the roll-out's fingerprint): a job it
  // is not certified for moves nothing at this stop (contractOnStop)
  if (o.cert && typeof o.cert === 'object') out.cert = { safe: !!o.cert.safe, comm: !!o.cert.comm, why: String(o.cert.why || '') };
  // (MISSIONS-P3) who got on and off here ({ on: [person ids], off: [...] } - the crowd's boarding), the flight's local
  // departure hour (else the stop's hour less the flight)
  if (o.people && typeof o.people === 'object') out.people = { on: (Array.isArray(o.people.on) ? o.people.on : []).filter(x => typeof x === 'string'), off: (Array.isArray(o.people.off) ? o.people.off : []).filter(x => typeof x === 'string') };
  if (typeof o.departHour === 'number' && isFinite(o.departHour)) out.departHour = Math.round((((o.departHour % 24) + 24) % 24) * 100) / 100;
  // (G3464, BELLY-POD-2) THE BELLY POD TORN OFF TOOK ITS FREIGHT: the kilos of the items that rode in it (the damage
  // layer's verdict, sim.damage().structural.pod: freight 'lost') - only then a key (every other record as it was)
  if (o.structural && o.structural.podFreight === 'lost' && Array.isArray(o.items)) {
    const kg = o.items.filter(p => p && p.space === 'pod').reduce((a, p) => a + (+p.kg || 0), 0);
    if (kg > 0) out.structural.podLost = Math.round(kg * 1000) / 1000;
  }
  return out;
}
// (G2705 CAREER-DAMAGE, §R.4: "free repair everywhere, but after a crash you reset to your STARTING PLACE") A CRASH
// IN THE CAREER: the aeroplane is back where the flight departed from, repaired. Nothing moves in the document while
// it flies (71_ playerArrive), so the row normally stands there already; a departure aerodrome `from` it does not
// stand at puts it there through playerArrive (the hangar it left when it fits, else tied down). The damage record
// (D5's, a write-off too) is cleared and the wear reset - free, no ledger line; GQ5's recovery line at 0 says what
// happened. The clock is not touched (playerClock already took the flown time). The stop itself delivers nothing
// (contractOnStop: wrecked). (doc, slot, from) -> { ok, doc, why, where: playerWhere, line: { k: 'crash', ok: false, text } }
function careerCrashReset(doc, slot, from) {
  if (!doc || !doc.career) return { ok: false, doc, why: 'not a career' };
  if (!slot || !doc.fleet || !doc.fleet[slot]) return { ok: false, doc, why: (slot || 'no airframe') + ' is not in the fleet' };
  let d = doc;
  const W0 = playerWhere(d, slot);
  if (from && W0.aero !== from) { const r = playerArrive(d, slot, from, {}); if (r.ok) d = r.doc; }
  d = playerRecover(d, slot, {}).doc;                          // a clone: the free recovery line (GQ5, at 0)
  delete d.fleet[slot].damage;
  if (typeof playerWearReset === 'function') d = playerWearReset(d, slot).doc;
  const W = playerWhere(d, slot);
  const place = W.aero ? (CONTRACT_FIELDS[W.aero] ? CONTRACT_FIELDS[W.aero].name : fieldName(W.aero)) : 'its hangar';
  return { ok: true, doc: d, why: '', where: W, line: { k: 'crash', ok: false, text: contractText('ev.crash', { n: place }) } };
}
// the load the tracked contract asks for now (the plate's default cargo): the first open sub's load
function careerTrackedLoad(doc) {
  const C = doc && doc.career && doc.career.contracts;
  if (!C || !C.tracked) return null;
  const rec = careerContract(doc, C.tracked), L = C.live[C.tracked] || { stage: 0, subs: [] };
  const st = rec && rec.stages[L.stage];
  if (!st) return null;
  const j = st.subs.findIndex((s, i) => !L.subs[i] && s.load);
  if (j < 0) return null;
  const out = { kg: st.subs[j].load.kg || 0, pax: st.subs[j].load.pax || 0, sub: j };
  // (G2340 FREIGHT) the items the job's load is (what FREIGHT-LOAD packs and the stop record carries)
  if (typeof freightSubItems === 'function') { const it = freightSubItems(st.subs[j], rec); if (it.length) out.items = it; }
  return out;
}
// the tracked build contract's criteria that need the acceptance LEG (a cruise flown: tasKmh, enduranceMin,
// rangeKm) -> [crit] (empty when nothing tracked, not a build, or none flown)
function careerLegCrit(doc) {
  const C = doc && doc.career && doc.career.contracts;
  if (!C || !C.tracked) return [];
  const rec = careerContract(doc, C.tracked);
  if (!rec || rec.kind !== 'build') return [];
  return contractCrit(rec).filter(c => c.k === 'tasKmh' || c.k === 'enduranceMin' || c.k === 'rangeKm');
}

// ---- ACCEPT AS THE HOOK (G2270's acceptVerdict -> G2246's hooks.acceptVerdict) -------------------------------------
// verdictOf(crit[]) -> acceptVerdict's { rows, ok, needsFlight, needsTest } over the build that flew (the page:
// ACCEPT_REC.verdict). Every criterion met -> { ok: true, got: {k: measured} } (the margins feed the bonus);
// any criterion failed -> { ok: false, why }; otherwise pending (a flight or a test still to do) -> { ok: null, why }.
function careerAcceptHook(verdictOf) {
  return function (rec, sub, stop) {
    if (typeof verdictOf !== 'function') return { ok: null, why: 'no acceptance evidence on this page' };
    const crit = (sub && sub.crit) || [];
    if (!crit.length) return { ok: true, got: {} };
    let v;
    try { v = verdictOf(crit, stop); } catch (e) { return { ok: null, why: 'the verdict failed: ' + (e && e.message) }; }
    if (!v || !Array.isArray(v.rows)) return { ok: null, why: 'no verdict' };
    const got = {};
    for (const r of v.rows) if (r.ok && typeof r.value === 'number') got[r.k] = r.value;
    if (v.ok) return { ok: true, got };
    const bad = v.rows.filter(r => r.status === 'fail');
    if (bad.length) return { ok: false, why: bad.map(r => r.k + ' ' + (r.value != null ? r.value : '?') + ' (needs ' + (r.need || (r.op + ' ' + r.v)) + ')').join('; ') };
    const todo = v.rows.filter(r => r.status === 'needs-flight' || r.status === 'needs-test');
    return { ok: null, why: todo.map(r => r.k + ': ' + (r.status === 'needs-flight' ? 'needs a flight' : 'needs a test') + (r.source ? ' (' + r.source + ')' : '')).join('; ') };
  };
}

// ---- THE EVENTS AS WORDS (the arrival card) ----------------------------------------------------------------------
// events (careerOnStop's) -> [{ k, ok, text }]: a load taken on, a sub done, a stage done, the contract done and
// paid (a medal, a building unlocked, the follow-up offered), pending; then the wallet line.
function careerEventLines(res, before, after) {
  const out = [], T = contractText;
  const title = id => { const r = careerContract(after || before, id) || careerContract(before, id); return r ? T(r.title, contractVars(r)) : id; };
  const nm = id => (CONTRACT_FIELDS[id] ? CONTRACT_FIELDS[id].name : fieldName(id));
  const ev = (res && res.events) || [];
  // one line for what moved: a sub inside its finished stage says nothing more, a finished stage inside its finished
  // contract neither
  const has = (k, id, stage) => ev.some(x => x.k === k && x.id === id && (stage == null || x.stage === stage));
  for (const e of ev) {
    if ((e.k === 'sub' && has('stage', e.id, e.stage)) || (e.k === 'stage' && has('done', e.id))) continue;
    if (e.k === 'picked') out.push({ k: e.k, ok: true, text: T('ev.picked', { t: title(e.id), at: nm(e.at) }) });
    else if (e.k === 'sub') out.push({ k: e.k, ok: true, text: T('ev.sub', { t: title(e.id), n: e.stage + 1 }) });
    else if (e.k === 'stage') out.push({ k: e.k, ok: true, text: T('ev.stage', { t: title(e.id), n: e.stage + 1 }) });
    else if (e.k === 'done') {
      out.push({ k: e.k, ok: true, text: T('ev.done', { t: title(e.id), n: cwMoney(e.pay) }) + (e.medal ? ' · ' + T('medal.' + e.medal) : '') });
      if (e.unlock) {
        const m = /^(\w+):(\d+)$/.exec(e.unlock), tr = m && CONTRACT_TRACKS[m[1]];
        out.push({ k: 'unlock', ok: true, text: T('ev.unlock', { n: tr ? T(tr.stages[+m[2] - 1]) : e.unlock }) });
      }
      if (e.followUp) out.push({ k: 'follow', ok: true, text: T('ev.follow', { t: title(e.followUp) }) });
    } else if (e.k === 'pending') out.push({ k: e.k, ok: null, text: T('ev.pending', { t: title(e.id), n: e.why || '' }) });
    // (MISSIONS-P1/P2) a mission failed (and its restart), a lap timed, a line said
    else if (e.k === 'failed') out.push({ k: e.k, ok: false, text: T('ev.failed', { t: title(e.id), n: e.why || '' }) + (e.restart ? ' ' + T('ev.restart') : '') });
    else if (e.k === 'timer') out.push({ k: e.k, ok: true, text: T('ev.timer', { t: title(e.id), n: e.timer.s + ' s' + (e.timer.target != null ? ' / ' + e.timer.target + ' s' : '') }) + (e.timer.pen ? ' · ' + T('ev.strikes', { n: e.timer.strikes, s: e.timer.pen }) : '') + (e.medal ? ' · ' + T('medal.' + e.medal) : '') });
    else if (e.k === 'say' && e.say) out.push({ k: e.k, ok: true, text: (typeof peopleName === 'function' ? peopleName(e.say.who) : e.say.who) + ': ' + T(e.say.text) });
    else if (e.k === 'bonus') out.push({ k: e.k, ok: true, text: T('ev.bonus', { t: title(e.id), n: cwMoney(e.pay) }) });
    else if (e.k === 'site') out.push({ k: e.k, ok: true, text: T('ev.site.' + e.state, { n: e.site }) });
    if (e.k === 'done' && e.handover) {
      const H = e.handover, n = H.profit != null ? T('ev.profit', { n: cwMoney(e.pay), c: cwMoney(H.cost), p: (H.profit < 0 ? '−' : '') + cwMoney(Math.abs(H.profit)) }) : '';
      out.push({ k: 'handover', ok: true, text: T(H.client ? 'ev.handback' : 'ev.handover', { n: H.blueprint || H.slot }) + (n ? ' · ' + n : '') });
    }
    if (e.k === 'done' && e.assess) out.push({ k: 'assess', ok: !e.assess.damaged, text: T(e.assess.damaged ? 'ev.assess.bent' : 'ev.assess.ok', { n: e.assess.why || '' }) });
  }
  if (!out.length && res && res.untouched) {
    const C = before && before.career && before.career.contracts;
    const id = (C && C.tracked) || Object.keys(res.untouched)[0];
    if (id && res.untouched[id]) out.push({ k: 'none', ok: false, text: T('ev.none', { t: title(id), n: res.untouched[id] }) });
  }
  if (after && before && typeof after.wallet === 'number') {
    const d = after.wallet - (before.wallet || 0);
    out.push({ k: 'wallet', ok: d > 0 ? true : null, text: T('ev.wallet', { n: cwMoney(after.wallet) }) + (d ? ' (' + (d > 0 ? '+' : '−') + cwMoney(Math.abs(d)) + ')' : '') });
  }
  return out;
}
const cwMoney = n => String(Math.round(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
// ===========================================================================
// THE ECONOMY (G2260 ECONOMY, P5a) — ONE PRICE BOOK, THE CAREER WALLET'S
// RULES, THE CALIBRATION AS DATA, AND THE REFERENCE CAREER THAT HOLDS IT.
// futureDesigns/GAME-2026-10-06.md §R (binding: G-COST no running costs,
// contracts pay net, hangars bought never rented, a pilot's one-time sign-on
// fee, GQ5 bring-it-home free, GQ6 no bankruptcy + the Trust's loan job below
// -20 000, GQ23 the 60 000 grant + a Cub voucher), §12, §15 row 8;
// DEFORM-AND-BREAK §10 + dm9-dm12 (the repair bill); §R.4 of 10 Oct (G2705
// CAREER-DAMAGE: REPAIR IS FREE everywhere - the bill is read, never charged).
// ===========================================================================
// CREDITS ARE NOT DOLLARS. Every price here is a RATIO to the one number the
// game already prices honestly: the ledger's airframe (genFrame's bill of
// materials, genShakedown `cost`). The reference is the stock Cub's ledger
// (CONTRACT_DESIGNS.cub.cost, re-derived from its build file by GATE
// CONTRACTS each run): a field shed, a kit, a sign-on fee, a maker's margin
// are so many Cubs, and move with it.
//
// WHAT COSTS MONEY (G-COST): airframes (materialised from the drawing board,
// or a maker's catalogue), hangars (bought), kits and upgrades, a pilot's
// sign-on fee. NOTHING ELSE: no repair (§R.4, G2705: free), no fuel, no
// maintenance reserve, no wage, no rent, no landing fee, no recovery (GQ5).
// A career's ledger holds grant / contract / loan lines (income) and purchase
// lines (spending; the book keeps its `repair` kind, which nothing writes
// since G2705); `econLedgerClass` names each line's class, and a line of any
// other class is a running cost (GATE ECON refuses one).
//
// THE WALLET'S RULE (GQ6): a PURCHASE needs the cash (refused, the same
// document handed back, with why). A repair is free (G2705), so nothing takes
// the wallet below 0 by itself any more. Below ECON_BOOK.loanBelow
// (-20 000) the Field Trust offers its LOAN JOB: a CONTRACT-MODEL record,
// kind 'job', provider 'field', that any airframe can fly, paying the wallet
// back to ECON_BOOK.loanTo.
//
// THE SANDBOX RECORDS, NEVER CHARGES (71_ playerCharge): every rule below in
// a sandbox document writes its "would cost" line `free: true` and leaves the
// wallet alone; the page's sandbox calls none of them (byte for byte today's).
//
// Pure: no DOM, storage, THREE, clock or random (GATE ECON scans for each).
// ===========================================================================
const ECON_V = 1;

// ---- THE PRICE BOOK ---------------------------------------------------------------------------------------------
//   ref          the reference airframe: CONTRACT_DESIGNS[ref].cost (the ledger's stock Cub, ~31 200)
//   shells       a hangar shell bought on a plot: x the reference, x the plot's price factor (BASE_OFFERS pf).
//                A field shed (one aeroplane, honestly) is ~1.5 Cubs, a club ~3, the works ~5 - property costs
//                more than the aeroplane it shelters, and is never rented (G-COST)
//   kits         a kit fitted (nothing refunds a kit): x the reference. The workshop kits are what buys the
//                labour factor (PREM_RATES.labourFit 0.8 against 1.0) - the metal shop pays for itself within
//                its first C172-class airframe, the woodshop within its first few wooden ones
//   makerMargin  a maker's catalogue price = the scratch price (the ledger in a fully fitted works: x labourFit)
//                x this margin - PROCURE's catalogue; what you pay a maker for not building it yourself
//   signOn       a pilot's ONE-TIME sign-on fee by tier (G-COST: no wage), x the reference - PILOTS' roster
//   round        every price rounds to this
//   loanBelow    GQ6: the Trust's loan job is offered while the wallet is BELOW this
//   loanTo       ...and pays the wallet back up to this (rounded up to `loanRound`)
const ECON_BOOK = {
  ref: 'cub',
  // (G3359 ECON-APPLY, the user 23 Oct: "apply the economics table, keep demo time as it is for now"; ECON-SIM G3250 HANDOVER): the shells re-priced
  // (field 1.8 -> 3.6, club 3.2 -> 5.6, works 5.4 -> 8.6 Cubs) - a side field shed at Tamgas Hill 44 960 -> 89 840
  shells: { field: 3.6, club: 5.6, works: 8.6 },
  // THE TABLE'S SINKS NOT YET BUILT INTO THE GAME (G3359: data only, read by nothing in play; tools/econ_sim.js plays them):
  //   landmarks  the co-funding in Cubs; a keystone opens the next segment, the others are optional
  //   rungs      the machine shop's rung of a segment, bought once it opens (its designs cannot be built before)
  //   comps      competitions: entry in Cubs by segment, prizes x the entry for gold / silver / bronze
  landmarks: [
    { id: 'observatory', seg: 1, keystone: true,  cubs: 2.5 }, { id: 'mine-village', seg: 1, keystone: false, cubs: 1.5 },
    { id: 'hydro',       seg: 2, keystone: true,  cubs: 6 },   { id: 'sky-tram',     seg: 2, keystone: false, cubs: 3 },
    { id: 'long-runway', seg: 3, keystone: true,  cubs: 12 },  { id: 'community',    seg: 3, keystone: false, cubs: 5 } ],
  rungs: { 2: { cubs: 0.25, words: 'Sheets and bolts' }, 3: { cubs: 2.5, words: 'Composite and electronics' } },
  comps: { entry: { 1: 0.08, 2: 0.15, 3: 0.25 }, prizes: [3, 1.6, 0.8] },
  kits: { park: 0, bench: 0.05, wood: 0.16, metal: 0.24, store: 0.02, handling: 0.05,
          office: 0.1, comfort: 0.06, curio: 0, wip: 0 },
  // PRICE-CAL 2026-11: ONE maker's margin, over the LEDGER (the core had two: PROCURE's 1.15 over the ledger and this
  // row's 1.35 over a fitted build, 1.08 - a Cub read 35 900 or 33 700 depending on who asked). PROCURE_MARGIN reads it.
  makerMargin: 1.15,
  // PRICE-CAL: THE PAY RIDES THE PRICES. Every absolute money number - CONTRACT_PAY, ROUTES_PAY.perKm, T6's fee,
  // careerNew's grant, the Trust's loan threshold, a maker's delivery - was tuned (G2261, G3359) when the reference
  // Cub's ledger was `payRef`. econPayScale() = econRefPrice() / payRef multiplies each of them, so a re-priced ledger
  // moves the pay with it and the career's paces, which ECON-SIM measured in CONTRACTS, hold by construction.
  payRef: 31203,
  // PRICE-CAL: THE MARKET TIERS, ONE BASE (the user 4 Nov: "the new ones, at the zero damage, plus a new bonus ... that
  // is also the price we'd sell our planes, except if a build contract is fixed price ... even the fixed price may be
  // evaluated using the same method"):
  //   zero     the ZERO-DAYS value: an airframe the day it left the shop, no damage = the ledger x `zeroK`
  //   used     zero x econAgeFactor(age) x (1 - its deductions): the curve 1 at zero days, falling toward `floor` with
  //            `tau` years (fitted on same-type new/used pairs, futureDesigns/price-study/age_curve.js, rms x1.12)
  //   new      zero x (1 + `newBonus`): the first owner's premium, 25 % - the real market's nearly-new plane sells at
  //            ~0.8 of new (the fit's step). zero x 1.25 = the ledger x makerMargin: the makers' catalogue is NEW
  //   sale     the fleet card's Sell: the USED price at its age (`sellK` 1), never more than the player paid - a build in
  //            a fitted hangar (0.8) is worth 0.92 at zero days, and without the cap building to sell would print money
  //   build    a build contract's fixed price is evaluated the same way: the NEW price of the cheapest validated design
  //            that meets it (tools/_price_check.js holds the authored bases to it)
  // The used market draws its listings' ages inside `listAges` (step 2: age now costs performance, 60_ GEN_AGING, so
  // the old planes are back: 1-40 years, their condition held to PROCURE_COND).
  zeroK: 0.92, newBonus: 0.25,
  age: { floor: 0.14, tau: 27.5, listAges: [1, 40], kgPerYear: 0.4, kgMax: 15, olderPerYear: 1 / 30,
         hoursPerYear: [50, 120], weatherAt: 40 },
  sellK: 1,
  signOn: { rookie: 0.08, pilot: 0.16, ace: 0.32 },
  round: 100,
  loanBelow: -20000,
  loanTo: 0,
  loanRound: 1000,
};
const econRound = v => Math.round((+v || 0) / ECON_BOOK.round) * ECON_BOOK.round;
// the reference airframe's ledger price (the unit every ratio is in)
function econRefPrice() {
  const D = (typeof CONTRACT_DESIGNS !== 'undefined') && CONTRACT_DESIGNS[ECON_BOOK.ref];
  return D ? D.cost : 31203;
}
// a hangar shell's price before the plot's factor (71_ shellPrice reads this: the club is the starter at HOME,
// and a club bought elsewhere is priced like any other shell)
function econShellPrice(shell) {
  const r = ECON_BOOK.shells[shell];
  return typeof r === 'number' ? econRound(r * econRefPrice()) : NaN;
}
// what a kit costs to fit (71_ playerUpgradeCost reads KIT_PRICES): the book's ratios, as credits
const KIT_PRICES = (() => {
  const o = {};
  for (const k of Object.keys(ECON_BOOK.kits)) o[k] = econRound(ECON_BOOK.kits[k] * econRefPrice());
  return o;
})();

// ---- AIRFRAMES -------------------------------------------------------------------------------------------------
// the ledger's total: genFrame's bill per section (def.parts.ledger: { <section>: { mass, cost } }) - what
// genShakedown reports as `cost`
function econLedgerCost(ledger) {
  let c = 0;
  for (const k of Object.keys(ledger || {})) { const e = ledger[k]; if (e && isFinite(+e.cost)) c += +e.cost; }
  return Math.round(c);
}
// THE AIRFRAME PRICE: a design materialised from the drawing board in the main hangar = the ledger x the main
// hangar's labour factor for what the design wants (hangarWants: wood, tube, metal, composite) - a fully fitted
// works builds at 0.8, a shed short of the verb at 1.0
function econAirframePrice(cost, shed, wants) {
  const L = typeof playerLabourFactor === 'function' ? playerLabourFactor(shed || null, wants || []) : 1;
  return econRound((+cost || 0) * L);
}
// THE MAKERS' CATALOGUE PRICE (PROCURE): V0, the new value = the ledger x the one maker's margin
function econCatalogPrice(cost, margin) {
  const m = typeof margin === 'number' && margin > 0 ? margin : ECON_BOOK.makerMargin;
  return econRound((+cost || 0) * m);
}
// THE PAY'S SCALE (PRICE-CAL): the reference Cub's ledger over the one the pay was tuned at
function econPayScale() {
  const r = econRefPrice() / ECON_BOOK.payRef;
  return isFinite(r) && r > 0 ? r : 1;
}
// an absolute money number of the tables (pay, a fee, a grant) at today's prices, rounded as the book rounds
const econPay = v => econRound((+v || 0) * econPayScale());
// THE AGE CURVE (PRICE-CAL): the used value over the zero-days value - 1 at zero days, floor + (1 - floor) e^(-age/tau)
function econAgeFactor(age) {
  const A = ECON_BOOK.age, a = Math.max(0, +age || 0);
  return A.floor + (1 - A.floor) * Math.exp(-a / A.tau);
}
// the zero-days value of a ledger, and the NEW price (zero x (1 + newBonus) = the makers' catalogue)
const econZeroValue = cost => (+cost || 0) * ECON_BOOK.zeroK;
const econNewPrice = cost => econRound(econZeroValue(cost) * (1 + ECON_BOOK.newBonus));
// A USED PLANE'S VALUE: the zero-days value (or { v0 }: a NEW price, its listing's catalogue, taken back to zero days)
// x the age curve x (1 - the deductions: a repair, an older panel, the extra kilos) - { cost } | { v0 }, age, ded
function econUsedValue(o) {
  o = o || {};
  const z = o.v0 != null ? +o.v0 / (1 + ECON_BOOK.newBonus) : econZeroValue(o.cost);
  return econRound(z * econAgeFactor(o.age) * (1 - Math.max(0, Math.min(1, +o.ded || 0))));
}
// WHAT A FLEET AIRFRAME SELLS FOR (the fleet card's Sell): min(sellK x its used value at its age, what the player paid)
// - a story airframe (paid 0) sells for nothing. (doc, slot, cost: its ledger) -> { value, paid, cap, age, why }
// `why` is the refusal when it cannot be sold now: the tutorial (until T6's route is signed - the user 4 Nov: "no sales
// during the tuto, ends when we commit to the cub floats route"), a route flown on it, a story airframe, not ours
function econSaleWhy(doc, slot) {
  const A = doc && doc.career && doc.career.airframes && doc.career.airframes[slot];
  if (!doc || doc.mode !== 'career' || !A) return 'not an airframe of the career';
  if (typeof storyOf === 'function') {
    const st = storyOf(doc);
    if (st && !st.open && ['T0', 'T1', 'T2', 'T3', 'T4', 'T5', 'T6'].includes(st.beat)) return 'no sales during the tutorial';
  }
  if (typeof routeOfPlane === 'function' && routeOfPlane(doc, slot)) return 'it flies a route: end the route first';
  if (A.from === 'story' || A.client) return 'a story aeroplane is not for sale';
  if (!(+A.paid > 0)) return 'it cost you nothing: not for sale';
  return '';
}
function econSaleValue(doc, slot, cost) {
  const A = doc && doc.career && doc.career.airframes && doc.career.airframes[slot];
  if (!A) return { value: 0, paid: 0, cap: 'not an airframe of the career', age: 0, why: 'not an airframe of the career' };
  const now = typeof econAgingNow === 'function' ? econAgingNow(doc, slot) : null;   // WEAR-PRICE: its age on the clock
  const age = now ? now.years : Math.max(0, +A.age || 0);
  const ded = Math.min(0.5, 0.08 * (+A.repairs || 0) + (A.damage ? 0.1 : 0));
  const v = econRound(ECON_BOOK.sellK * econUsedValue({ v0: A.v0 != null ? A.v0 : null, cost, age, ded }));
  const paid = Math.max(0, Math.round(+A.paid || 0));
  return { value: Math.min(v, paid), paid, cap: v > paid ? 'what it cost you' : '', age: +age.toFixed(2), why: econSaleWhy(doc, slot) };
}
// WHAT A CLIENT PAYS FOR A DELIVERED AIRFRAME (PRICE-CAL; the user 4 Nov: "the new ones, at the zero damage, plus a new
// bonus ... that is also the price we'd sell our planes, except if a build contract is fixed price"): its NEW price
// (the zero-days value + the new bonus) when it is the player's own making (no age), else its USED value at its age (a
// used plane bought cheap and handed over is not a new one). null when its ledger is not on record: the contract's
// authored base stands (the offer's estimate). (A: a career.airframes row)
function econDeliveredValue(A) {
  if (!A) return null;
  const cost = +A.cost > 0 ? +A.cost : (A.v0 != null ? +A.v0 / ECON_BOOK.makerMargin : 0);
  if (!(cost > 0)) return null;
  if (+A.age > 0) return econUsedValue({ cost, age: +A.age, ded: Math.min(0.5, 0.08 * (+A.repairs || 0)) });
  return econNewPrice(cost);
}
// THE SALE (the fleet card's Sell): the airframe out of the fleet and out of career.airframes (74_ careerHandover's
// canonical drop: playerFleetReconcile, its pilot freed), on record (career.sold, `how: 'market'`), the wallet credited
// with its sale value, a `sale` ledger line (income). Refused (the same document) with econSaleWhy's reason.
// (doc, slot, cost: its ledger) -> { ok, doc, why, value }
function econSell(doc, slot, cost) {
  const why = econSaleWhy(doc, slot);
  if (why) return ecNo(doc, why);
  const sv = econSaleValue(doc, slot, cost);
  if (!(sv.value > 0)) return ecNo(doc, 'it is worth nothing on the market');
  const d = ecClone(doc), c = d.career;
  if (d.fleet && d.fleet[slot] && typeof playerFleetReconcile === 'function') {
    const r = playerFleetReconcile(d, Object.keys(d.fleet).filter(n => n !== slot));
    for (const k of Object.keys(r.doc)) if (k !== 'career') d[k] = r.doc[k];
  }
  delete c.airframes[slot];
  for (const p of Object.keys(c.pilots || {})) if (c.pilots[p] && c.pilots[p].plane === slot) c.pilots[p].plane = null;
  c.sold = (Array.isArray(c.sold) ? c.sold : []).concat([{ slot, how: 'market', at: Math.round(d.clock || 0), pay: sv.value, cost: sv.paid }]);
  playerCharge(d, -sv.value, 'sale', slot);
  return { ok: true, doc: d, why: '', value: sv.value };
}
// A PILOT'S SIGN-ON FEE (PILOTS): one time, by tier ('rookie' | 'pilot' | 'ace'); unknown tiers cost a pilot's
function econSignOn(tier) {
  const r = ECON_BOOK.signOn[tier];
  return econRound((typeof r === 'number' ? r : ECON_BOOK.signOn.pilot) * econRefPrice());
}
// THE REPAIR (dm9; G2705 CAREER-DAMAGE). It WAS free (the user's ruling of 10 Oct, §R.4); WEAR-PRICE (the user, 5 Nov:
// "start putting money on the repair and refresh tasks. The repair on breakage should also be there") prices it at the
// parts bill: the bill's lines summed (econRepairBill below writes them; DMG-D5's [{ section | event, line, cost }] has
// the same shape). A crash still resets the aeroplane to where the flight departed from (75_ careerCrashReset); the
// stop now also pays what broke (app.js playerFlightEnd -> econRepairCharge). (bill, labour) -> the sum.
function econRepairCost(bill, labour) {
  return Math.round((Array.isArray(bill) ? bill : (bill && bill.lines) || []).reduce((a, l) => a + Math.max(0, +(l && l.cost) || 0), 0));
}

// ---- THE LEDGER'S CLASSES (G-COST: no running cost anywhere) ---------------------------------------------------
// Every ledger kind the game writes, by class. income: grant, contract, loan. purchase: an airframe, a hangar
// (acquire), its upgrades / kits (upgrade), a sign-on fee. repair: a bill paid. free: a "bring it home" (GQ5:
// always 0) and a hangar released (a refund). Anything else is a running cost.
const ECON_LEDGER = {
  grant: 'grant', contract: 'contract', loan: 'loan',
  airframe: 'purchase', acquire: 'purchase', upgrade: 'purchase', signon: 'purchase', catalogue: 'purchase',
  repair: 'repair',
  restore: 'repair',                                // WEAR-PRICE: a refresh task bought (a repaint, an overhaul)
  sale: 'sale',                                     // PRICE-CAL: an airframe sold on the market (econSell): income
  story: 'grant',                                   // the story's sign-on top-up (T6): money given, like a grant
  recover: 'free', release: 'free',
};
const econLedgerClass = k => ECON_LEDGER[k] || null;

// ---- THE WALLET'S DOORS (pure; { ok, doc, why, cost }; a refusal hands back the very document) -----------------
const ecClone = o => JSON.parse(JSON.stringify(o));
const ecNo = (doc, why) => ({ ok: false, doc, why });
// can the wallet take this purchase? (the sandbox always can: it records)
const econAfford = (doc, cost) => !doc || doc.mode !== 'career' || doc.wallet >= cost;
// A PURCHASE: needs the cash in a career (GQ6); the sandbox records it free. k: a purchase kind of ECON_LEDGER.
function econBuy(doc, cost, k, ref) {
  cost = Math.max(0, Math.round(+cost || 0));
  if (econLedgerClass(k) !== 'purchase') return ecNo(doc, k + ' is not a purchase');
  if (!econAfford(doc, cost)) return ecNo(doc, 'the wallet holds ' + Math.round(doc.wallet) + ', this costs ' + cost);
  const d = ecClone(doc);
  playerLedger(d, k, cost, ref);
  return { ok: true, doc: d, cost, why: '' };
}
// MATERIALISING A DESIGN (the first Save of a new airframe): the airframe price, from the ledger and the main
// hangar; the career's airframe row remembers what it cost (`paid`) and how it was made (PROCURE: 'catalogue')
function econMaterialise(doc, slot, cost, wants, opts) {
  opts = opts || {};
  const main = doc && doc.sheds && doc.sheds[PREM_MAIN];
  const price = opts.price != null ? Math.round(opts.price) : econAirframePrice(cost, main, wants);
  const r = econBuy(doc, price, opts.k || 'airframe', slot);
  if (!r.ok) return r;
  const C = r.doc.career;
  if (C && C.airframes && typeof C.airframes === 'object')
    // (PRICE-CAL: `cost` its LEDGER - what a client pays for it delivered, and the market for it sold, read it)
    C.airframes[slot] = Object.assign({}, C.airframes[slot] || {}, { paid: price, cost: Math.round(+cost || 0), how: opts.how || 'scratch', at: Math.round(r.doc.clock || 0) },
      opts.podPaid > 0 ? { podPaid: Math.round(opts.podPaid) } : {});   // G3465: its belly pod is in that price (76_procure: not billed twice)
  return { ok: true, doc: r.doc, cost: price, why: '' };
}
// a hangar bought (71_ playerAcquire: needs the cash) / changed (playerUpgrade: shell, size, kits)
const econAcquire = (doc, aero, plot, shell) => playerAcquire(doc, aero, plot, shell, 'own');
const econUpgrade = (doc, hangarId, change, opts) => playerUpgrade(doc, hangarId, change, opts);
// the airframes in the fleet that could fly now (a damaged one is grounded until repaired: dm10)
const econFlyable = doc => Object.keys((doc && doc.fleet) || {}).filter(n => !(doc.fleet[n] && doc.fleet[n].damage && doc.fleet[n].damage.damaged));
// THE REPAIR (dm9, dm10; G2705: FREE): an explicit Repair, in both modes, wherever it stands - nothing in the
// wallet, no ledger line (the sandbox records no "would cost" either: there is no cost). A write-off has no
// Repair (dm10). The fleet row's `damage` (D5's record) is cleared; the wear resets (G2230). (opts: unused, kept)
function econRepair(doc, slot, opts) {
  const e = doc && doc.fleet && doc.fleet[slot];
  if (!e) return ecNo(doc, slot + ' is not in the fleet');
  const D = e.damage;
  if (!D || !D.damaged) return ecNo(doc, slot + ' is not damaged');
  if (D.writeOff) return ecNo(doc, slot + ' is a write-off: scrap it or sell it as salvage');
  let d = ecClone(doc);
  delete d.fleet[slot].damage;
  if (typeof playerWearReset === 'function') d = playerWearReset(d, slot).doc;
  // WEAR-PRICE: the bill paid (the sandbox records it free; the tutorial bills nothing - econWorkFreeWhy)
  const cost = econWorkFreeWhy(d) && d.mode === 'career' ? 0 : econRepairCost(D.bill);
  if (cost > 0) playerCharge(d, cost, 'repair', slot);
  return { ok: true, doc: d, cost, why: '' };
}

// ---- WEAR-PRICE (2026-11-05; futureDesigns/WEAR-SYSTEM-2026-11.md §8, the user's answers: "1. Yes [your own planes age
// on the career's clock], and when building, you can set the age of the plane. 2. No [age withdraws no certificate].
// 3. No running costs for now. 4. Parts price. 5. Yes [rough use acts through the damage model] - and you can start
// putting money on the repair and refresh tasks. The repair on breakage should also be there.") ----------------------
// THE AIRFRAME'S AGE, ON THE CAREER'S CLOCK. The career's airframe row carries `aging` (econAgingNow below): its age
// and its engine's hours since overhaul when it joined the fleet (a build: what the builder set on the WEAR tab; a used
// listing: its age and hours), growing with the clock and the hours flown at its upkeep's rate.
// No running cost: nothing is billed for time passing (the user's ruling 3); the age costs power and drag (60_
// GEN_AGING) and value (econAgeFactor), and a restore buys them back.
// THE PRICES ARE THE PARTS BILL (ruling 4; PRICE-STUDY's convention: the labour free). Every number is the ledger's
// own row or a row of POWERPLANTS / the prop's; the factors below are JUDGEMENT where marked.
const ECON_WEAR = {
  year: 365.25 * 86400, flownPerYear: 100,
  // an overhaul: the engine row (an overhauled / exchange price) x ovhK - anchored on the A-65: a shop overhaul ~9.5k
  // against its 11k row (Aviation Consumer, PRICE-STUDY §B); JUDGEMENT beyond that anchor
  ovhK: 0.85,
  // a teardown inspection after a strike or an overspeed's 'inspect' band (Lycoming SB 533 / SB 369: the engine
  // opened, no internal damage found): JUDGEMENT, the parts of a teardown (gaskets, bolts, the crank flange's check)
  teardownK: 0.1,
  // an engine mount group broken: a welded mount ~ a tenth of the engine row (a J-3 mount new ~1-3k): JUDGEMENT
  mountK: 0.1,
  // a crash's fuselage share when no group parted but the airframe came to rest wrecked (skin, longerons dented):
  // JUDGEMENT; a break-up (the fuselage parted) bills the whole fuselage section
  crashK: 0.25,
  // the upkeep's rate on the age and the engine's wear (econCareK): JUDGEMENT
  care: { perfect: 0.5, normal: 1, poor: 2 },
  // a rebuild's frame work: this share of the structure's ledger (fuselage, wings, bracing, tail, gear): JUDGEMENT
  rebuildK: 0.3,
};
// the resolved spec's engine and prop prices: each engine's row and each prop's (60_ resolveSpec writes prop.price)
function econPowerPrices(R) {
  const engs = (R && Array.isArray(R.engines) && R.engines.length) ? R.engines : (R && R.engine ? [R.engine] : []);
  // (ENGINE-DIALS: a custom engine is priced as its own row - resolveSpec's market curve - never the registry row of its
  // fallback key, the A-65's 11 000 for every custom engine)
  const one = e => { if (e && typeof e === 'object' && e.custom && isFinite(+e.custom.price)) return +e.custom.price;
                     const k = typeof e === 'string' ? e : e && (e.type || e.engine); const P = k && POWERPLANTS[k]; return P ? +P.price || 0 : 0; };
  const n = Math.max(1, engs.length);
  const eng = engs.map(one);
  return { n, engine: eng.length ? eng : [0], prop: Math.round(+(R && R.prop && R.prop.price) || 0) };
}
// which ledger section a damage group bills (61_ parts.dmg.groups keys: 'wing0R:root', 'wing0L:strut', 'gearL:gear',
// 'tw:gear', 'stab:attach', 'fin:attach', 'eng:mount' ...)
function econGroupSection(key) {
  const k = String(key || '');
  if (/^wing\d*[LR]?:strut/.test(k)) return 'bracing';
  if (/^wing/.test(k)) return 'wings';
  if (/^(gear|tw|nose|float)/.test(k)) return 'gear';
  if (/^(stab|fin|tail|elev|rud)/.test(k)) return 'tail';
  if (/^eng/.test(k)) return 'engines';
  return 'fuselage';
}
// THE BREAKAGE'S BILL (ruling 5: "the repair on breakage should also be there"): what the flight broke, at the parts
// price. R the resolved spec, ledger def.parts.ledger, groups the def's damage groups (def.parts.dmg.groups), dmg =
// { groups: [key] the groups broken (sim.damage().groups), drive: [state] (sim.damage().drive), crashed, brokeUp }.
// A broken group bills its section's ledger shared by the groups that section holds (a Cub's wing root: half the
// wings); the engine mount, the strike's teardown or overhaul and a new prop are the powerplant's rows. Nothing broken:
// nothing billed. -> { cost, lines: [{ what, cost }] }
function econRepairBill(R, ledger, groups, dmg) {
  const L = ledger || {}, D = dmg || {}, lines = [];
  const per = {};
  for (const g of (groups || [])) { const s = econGroupSection(g && g.key != null ? g.key : g); per[s] = (per[s] || 0) + 1; }
  const PP = econPowerPrices(R);
  const engAvg = PP.engine.reduce((a, b) => a + b, 0) / PP.engine.length;
  const seen = new Set();
  for (const g of (D.groups || [])) {
    const key = g && g.key != null ? g.key : g;
    if (seen.has(key)) continue; seen.add(key);
    const s = econGroupSection(key);
    const c = s === 'engines' ? engAvg * ECON_WEAR.mountK : ((L[s] && +L[s].cost) || 0) / Math.max(1, per[s] || 1);
    if (c > 0) lines.push({ what: String(key), cost: Math.round(c) });
  }
  if (D.brokeUp) lines.push({ what: 'fuselage', cost: Math.round((L.fuselage && +L.fuselage.cost) || 0) });
  else if (D.crashed) lines.push({ what: 'fuselage (dents)', cost: Math.round(((L.fuselage && +L.fuselage.cost) || 0) * ECON_WEAR.crashK) });
  (D.drive || []).forEach((st, i) => {
    if (!st) return;
    const e = PP.engine[Math.min(i, PP.engine.length - 1)] || engAvg;
    const over = st.os === 'overhaul' || st.os === 'failed' || st.failed || st.internal;
    if (over) lines.push({ what: 'engine ' + (i + 1) + ' overhaul', cost: Math.round(e * ECON_WEAR.ovhK) });
    else if (st.teardown || st.os === 'inspect' || (st.strike && st.strike !== 'brush'))
      lines.push({ what: 'engine ' + (i + 1) + ' teardown', cost: Math.round(e * ECON_WEAR.teardownK) });
    if (st.strike && st.strike !== 'brush') lines.push({ what: 'propeller ' + (i + 1), cost: Math.round(PP.prop / PP.n) });
  });
  const kept = lines.filter(l => l.cost > 0);
  return { cost: kept.reduce((a, l) => a + l.cost, 0), lines: kept };
}
// is this airframe's work free now? the sandbox records it free (playerCharge); the TUTORIAL (until T6's route is
// signed, as the sale's rule) bills nothing, so a crash cannot sink the story's budget. '' = billed
function econWorkFreeWhy(doc) {
  if (!doc || doc.mode !== 'career') return 'the sandbox';
  if (typeof storyOf === 'function') { const st = storyOf(doc); if (st && !st.open && ['T0', 'T1', 'T2', 'T3', 'T4', 'T5', 'T6'].includes(st.beat)) return 'free during the tutorial'; }
  return '';
}
// THE MAINTENANCE (the user, 5 Nov: "rate of decay should offer 3 options; perfect maintenance, normal maintenance,
// poor maintenance, and that's about it"): how fast the clock and the hours wear the airframe - the years' drag and the
// engine's hours both accrue x `care[k]` (JUDGEMENT: half as fast kept to the book and hangared, twice as fast skipped;
// the physics itself, 60_ GEN_AGING, reads only years and hours). AUTHORED (the user: "the idea with the rate selector
// is rather to author second hand planes and set this myself, then publish and locked in career"): set on the WEAR tab
// while building, carried in spec.aging.care, started with the row and LOCKED in a career. Rough use is not a rate: it
// acts through the damage model (the repair). Absent = normal. No running cost (ruling 3).
const ECON_CARE = ['perfect', 'normal', 'poor'];
const econCareK = c => ECON_WEAR.care[c] != null ? ECON_WEAR.care[c] : 1;
// THE ROW'S RECORD: aging = { years, engineHours, care, at, fl } - the age and the engine's (as-worn) hours SETTLED at
// clock `at`, with `fl` the seconds flown since that settle. Now: years + k x max(calendar years since `at`, hours
// flown since / flownPerYear) (whichever runs first: a career's clock runs days, the hours lead); hours + k x flown.
function econAgingNow(doc, slot) {
  const A = doc && doc.career && doc.career.airframes && doc.career.airframes[slot];
  const g = A && A.aging;
  if (!g || typeof g !== 'object') return null;
  const W = ECON_WEAR, k = econCareK(g.care), flH = Math.max(0, +g.fl || 0) / 3600;
  const dt = Math.max(0, (+(doc.clock) || 0) - (+g.at || 0)) / W.year;
  const years = Math.max(0, +g.years || 0) + k * Math.max(dt, flH / W.flownPerYear);
  const engineHours = Math.max(0, +g.engineHours || 0) + k * flH;
  return { years: Math.round(years * 10) / 10, engineHours: Math.round(engineHours), care: ECON_CARE.includes(g.care) ? g.care : 'normal' };
}
// the record settled to now (the accrued folded in at its rate; `at` the clock, nothing flown since)
function econAgingSettle(doc, slot) {
  const n = econAgingNow(doc, slot);
  if (!n) return doc;
  const d = ecClone(doc), g = d.career.airframes[slot].aging;
  g.years = n.years; g.engineHours = n.engineHours; g.at = Math.round(d.clock || 0); g.fl = 0;
  return d;
}
// the age a spec carries now: its own `aging` replaced by the row's (absent when the row's age is 0 at normal upkeep)
function econAgingSpec(spec, now) {
  if (!spec || typeof spec !== 'object' || !now) return spec;
  const s = Object.assign({}, spec);
  const care = ECON_CARE.includes(now.care) && now.care !== 'normal' ? now.care : null;
  if (!(now.years > 0) && !(now.engineHours > 0) && !care) delete s.aging;
  else s.aging = Object.assign({ years: now.years || 0, engineHours: now.engineHours || 0 }, care ? { care } : {});
  return s;
}
// the row starts its age: a build at what the builder set (spec.aging, its upkeep too), a used airframe at its listing's
function econAgingStart(doc, slot, aging) {
  const A = doc && doc.career && doc.career.airframes && doc.career.airframes[slot];
  if (!A) return doc;
  const d = ecClone(doc);
  // (no age given: the row's own - a used airframe bought before WEAR-PRICE carries `age` and `hours`; else new)
  const a = aging || { years: A.age || 0, engineHours: A.hours || 0 };
  d.career.airframes[slot].aging = { years: Math.max(0, +a.years || 0), engineHours: Math.max(0, +a.engineHours || 0),
    care: ECON_CARE.includes(a.care) ? a.care : 'normal', at: Math.round(d.clock || 0), fl: 0 };
  return d;
}
// a flight's seconds on the row (a row with no age record starts one at its own age)
function econAgingFlown(doc, slot, seconds) {
  const A = doc && doc.career && doc.career.airframes && doc.career.airframes[slot];
  const s = Math.max(0, +seconds || 0);
  if (!A || !(s > 0)) return doc;
  const d = A.aging ? ecClone(doc) : econAgingStart(doc, slot, null);
  d.career.airframes[slot].aging.fl = Math.round((+d.career.airframes[slot].aging.fl || 0) + s);
  return d;
}
// THE REFRESH TASKS (ruling 5's "refresh"; the study §4): their price at the parts bill, off the areas the frame built
// (61_ parts.cover: painted m2, cloth m2) and the powerplant rows. On a CAREER airframe only (the sandbox sets the age
// and the look itself, free); refused while it is broken (the repair first).
//   repaint   the paint (GEN_PRICES.paintM2 x the painted area): the LOOK new - a repaint is not a restoration: the
//             age, the engine and the value do not move
//   recover   (a fabric aeroplane) the cloth's materials (coverM2 x its area) and its paint: the airframe's condition
//             years to 0 (old fabric, dope and rigging are the years' drag) and the look new; the engine untouched
//   overhaul  each engine row x ovhK: the engine's hours to 0 (its power back to rated)
//   rebuild   recover (or repaint, on metal) + overhaul + `rebuildK` of the structure's ledger (the frame inspected, its
//             corrosion and old repairs made good: JUDGEMENT): the years and the hours to 0, the look new
// The value reads the condition years (econSaleValue), and the sale stays capped at what was paid: no loop prints money.
// -> { cost, what } (cost 0: nothing to buy - a recover on a metal aeroplane)
const ECON_RESTORES = ['repaint', 'recover', 'overhaul', 'rebuild'];
const ECON_STRUCT_SECS = ['fuselage', 'wings', 'bracing', 'tail', 'gear'];
function econRestoreCost(kind, R, ledger, cover) {
  const L = ledger || {}, C = cover || null;
  const paint = C ? GEN_PRICES.paintM2 * (+C.paintA || 0) : ((L.paint && +L.paint.cost) || 0);
  const cloth = C ? GEN_PRICES.coverM2 * (+C.clothA || 0) : 0;
  const ovh = econPowerPrices(R).engine.reduce((a, b) => a + b, 0) * ECON_WEAR.ovhK;
  const struct = ECON_STRUCT_SECS.reduce((a, k) => a + ((L[k] && +L[k].cost) || 0), 0) * ECON_WEAR.rebuildK;
  if (kind === 'repaint') return { cost: Math.round(paint), what: 'a fresh paint job (the paint, at the parts price)' };
  if (kind === 'recover') return cloth > 0 ? { cost: Math.round(cloth + paint), what: 'new fabric and its paint (the airframe\'s years back to 0)' }
                                           : { cost: 0, what: 'no fabric to recover' };
  if (kind === 'overhaul') return { cost: Math.round(ovh), what: 'the engine overhauled (zero hours)' };
  if (kind === 'rebuild') return { cost: Math.round(cloth + paint + ovh + struct), what: 'a rebuild: the frame, the covering, the engine (the airframe as new)' };
  return { cost: 0, what: kind + ' is not a refresh task' };
}
// a refresh task done: needs the cash in a career (a refusal hands the document back); the row records it. The PAGE
// applies its look / spec. -> { ok, doc, cost, why }
function econRestore(doc, slot, kind, cost) {
  if (!ECON_RESTORES.includes(kind)) return ecNo(doc, kind + ' is not a refresh task');
  const A = doc && doc.career && doc.career.airframes && doc.career.airframes[slot];
  if (doc && doc.mode === 'career' && !A) return ecNo(doc, slot + ' is not an airframe of the career');
  if (typeof playerBroken === 'function' && playerBroken(doc, slot)) return ecNo(doc, slot + ' is broken: repair it first');
  cost = Math.max(0, Math.round(+cost || 0));
  if (!(cost > 0)) return ecNo(doc, 'nothing to buy');
  if (!econAfford(doc, cost)) return ecNo(doc, 'the wallet holds ' + Math.round(doc.wallet) + ', this costs ' + cost);
  const d = ecClone(doc);
  playerCharge(d, cost, 'restore', slot);
  let out = d;
  if (A) {
    if (kind !== 'repaint') {
      out = A.aging ? econAgingSettle(d, slot) : econAgingStart(d, slot, null);
      const g = out.career.airframes[slot].aging;
      if (kind === 'overhaul' || kind === 'rebuild') g.engineHours = 0;
      if (kind === 'recover' || kind === 'rebuild') g.years = 0;
    }
    const R2 = out.career.airframes[slot];
    R2.restored = Object.assign({}, R2.restored || {}, { [kind]: Math.round(out.clock || 0) });
  }
  if (typeof playerWearReset === 'function' && out.fleet && out.fleet[slot] && kind !== 'overhaul') out = playerWearReset(out, slot).doc;
  return { ok: true, doc: out, cost, why: '' };
}
// ---- THE TRUST'S LOAN JOB (GQ6) ----------------------------------------------------------------------------------
// Offered while the wallet is below ECON_BOOK.loanBelow (74_ careerOfferIds asks econLoanOffer). A job record
// (CONTRACT-MODEL's shape, kind 'job', provider 'field'): a short errand from HOME to Tamgas Hill that every
// validated design on wheels can fly, paying the wallet back up to loanTo. Its id carries the loans taken
// (`loan:field:<n>`), so a second loan is a new job; its pay is fixed when it is offered (careerAccept snapshots a
// job as offered), and completed it writes a `loan` ledger line (74_ careerComplete reads rec.loan).
const ECON_TEXT = {
  'job.field.loan.title': { t: 'The Trust stands by you', draft: true },
  'job.field.loan.brief': { t: 'The Field Trust has an errand to {to}, and an advance against it. Fly it and start again.', draft: true },
};
if (typeof CONTRACT_TEXT !== 'undefined') for (const k of Object.keys(ECON_TEXT)) if (!CONTRACT_TEXT[k]) CONTRACT_TEXT[k] = ECON_TEXT[k];
const econLoans = doc => ((doc && doc.ledger) || []).filter(l => l && l.k === 'loan').length;
function econLoanOffer(doc) {
  if (!doc || doc.mode !== 'career' || !(doc.wallet < ECON_BOOK.loanBelow * econPayScale())) return null;
  return 'loan:field:' + (econLoans(doc) + 1);
}
function econLoanPay(wallet) {
  const R = ECON_BOOK.loanRound;
  return Math.max(R, Math.ceil((ECON_BOOK.loanTo - (+wallet || 0)) / R) * R);
}
function econLoanJob(doc, id) {
  if (!/^loan:field:\d+$/.test(id || '')) return null;
  const rec = contractNormalise({
    id, provider: 'field', kind: 'job', title: 'job.field.loan.title', brief: 'job.field.loan.brief', loan: true,
    stages: [{ subs: [{ do: 'carry', from: 'HOME', to: 'w3', load: { kg: 10, pax: 0 } }] }],
    pay: { base: 0 }, rep: { provider: 'field', gain: 0 }, repeat: false,
  });
  rec.pay = Object.assign(contractPay(rec), { total: econLoanPay(doc ? doc.wallet : 0) });
  return rec;
}

// ---- CERT-GATES: THE SHADY CONTRACTS ("no questions asked") ---------------------------------------------------------
// (the user 3 Nov: "a few contracts which are a little more shady where the certification is not required"; C: they
// pay MORE than normal work - risk money - give NO reputation, and cost reputation on a crash.) At most one per offer
// refresh, from the second on (epoch >= 1), on the existing board under an unnamed contact (the Field Trust's tab holds
// the card: no new world content). Never passengers: a parcel with no paperwork (5-20 kg), a survey "for a private
// client", or a part-built aeroplane ferried (flown, nothing aboard). It leans to the far and the short (a strip of 400 m
// or less, the longer routes) and to the dark (a night or dawn arrival at 70 %, the board's own night windows).
// WHY THE CERTIFICATE STAYS WORTH HAVING: one such job per refresh against the board's fifteen; no reputation from it;
// a crash with one accepted costs EVERY provider 0.5 (rep runs 0-5, a board job gains 0.1: five jobs each); and the
// stories, the orders and the passengers stay closed to an uncertified plane.
const ECON_SHADY = { payX: 1.5, crashRep: 0.5, kg: [5, 20], nightP: 0.7, fromEpoch: 1, shortM: 400, tries: 12,
                     kinds: { parcel: 0.5, survey: 0.3, ferry: 0.2 } };
const ECON_SHADY_TEXT = {
  'job.shady.parcel.title': { t: 'No questions asked: a parcel', draft: true },
  'job.shady.parcel.brief': { t: 'A parcel for {to}, no paperwork, no names. Land, leave it by the hangar, leave.', draft: true },
  'job.shady.survey.title': { t: 'No questions asked: a look', draft: true },
  'job.shady.survey.brief': { t: 'A private client wants pictures of {at}. Fly over it, come back, forget the place.', draft: true },
  'job.shady.ferry.title': { t: 'No questions asked: a ferry', draft: true },
  'job.shady.ferry.brief': { t: 'Someone\'s half-finished aeroplane has to be at {to}. Fly it there; nobody asks what it is.', draft: true },
};
if (typeof CONTRACT_TEXT !== 'undefined') for (const k of Object.keys(ECON_SHADY_TEXT)) if (!CONTRACT_TEXT[k]) CONTRACT_TEXT[k] = ECON_SHADY_TEXT[k];
function econShadyOffer(doc) {
  const c = doc && doc.career;
  if (!c || doc.mode !== 'career' || typeof contractEpoch !== 'function') return null;
  const e = contractEpoch(c.contracts.done.length);
  if (e < ECON_SHADY.fromEpoch) return null;
  const id = 'shady:' + e;
  if ((c.contracts.failed || []).some(f => f.id === id)) return null;   // crashed once: not offered again
  return id;
}
function econShadyJob(doc, id) {
  const m = /^shady:(\d+)$/.exec(id || '');
  if (!m || typeof contractRng !== 'function') return null;
  const c = doc && doc.career, seed = c ? c.seed : '';
  const sky = c && typeof careerOfferSky === 'function' ? careerOfferSky(doc) : undefined;
  const F = CONTRACT_FIELDS, land = Object.keys(F).filter(k => F[k].surf !== 'water');
  for (let t = 0; t < ECON_SHADY.tries; t++) {
    const rng = contractRng(seed + '|' + id + '|' + t);
    const kind = ctPick(rng, Object.keys(ECON_SHADY.kinds), k => ECON_SHADY.kinds[k]);
    const from = ctPick(rng, land, k => (F[k].len > ECON_SHADY.shortM ? 1 : 0));
    // the far and the short: a short strip weighs three times, and every strip by its distance
    const to = ctPick(rng, land.filter(k => k !== from), k => (F[k].len <= ECON_SHADY.shortM ? 3 : 1) * (contractKm(from, k, F) || 0));
    if (!from || !to) continue;
    let stages;
    if (kind === 'survey') stages = [{ subs: [{ do: 'survey', from, at: to }] }, { subs: [{ do: 'land', to: from }] }];
    else if (kind === 'ferry') stages = [{ subs: [{ do: 'fly', from, to }] }];
    else stages = [{ subs: [{ do: 'carry', from, to, load: { kg: ctDraw(rng, ECON_SHADY.kg[0], ECON_SHADY.kg[1], 1, 1), pax: 0 } }] }];
    if (!contractDoers([].concat(...stages.map(s => s.subs)), F).length) continue;
    // the dark: a night or dawn arrival at 70 % (the board's own windows, 73_ ctNightOf, drawn until one opens)
    let nt = null;
    if (sky !== null && kind !== 'survey' && rng() < ECON_SHADY.nightP)
      for (let k = 0; k < 16 && !nt; k++) nt = ctNightOf(seed + '|' + id + '|' + t + '|' + k, sky !== undefined ? sky : contractSky(CONTRACT_NIGHT.sky0, 0));
    if (nt) stages[stages.length - 1].subs[0].when = nt.when;
    const rec = contractNormalise(Object.assign({
      id, provider: 'field', kind: 'job', title: 'job.shady.' + kind + '.title', brief: 'job.shady.' + kind + '.brief', shady: kind,
      stages, pay: { base: 0 }, rep: { provider: 'field', gain: 0 }, repeat: false, seed: String(seed), epoch: +m[1],
    }, nt ? { night: nt.night } : {}));
    const P = contractPay(rec, F);
    rec.pay = Object.assign(P, { total: Math.round(P.total * ECON_SHADY.payX / CONTRACT_PAY.round) * CONTRACT_PAY.round, shadyX: ECON_SHADY.payX });
    return rec;
  }
  return null;
}

// ---- THE CALIBRATION (stated as data, held by GATE ECON) ---------------------------------------------------------
// With CONTRACT-MODEL's pay (CONTRACT_PAY: ECONOMY's since G2260), a career that flies the matched validated
// design reaches, in CONTRACTS COMPLETED (not hours: there are no running costs):
// (G2430 CONTRACT-ROUTES, RE-DERIVED) most jobs are now chains of two legs (73_ contractJob's shapes), so a contract
// is ~1.7 legs where it was ~1.35, and pays per leg (+ a 10 % chain bonus). Measured on the reference careers below,
// THE PACE IN LEGS FLOWN DID NOT MOVE (the first hangar at 12 legs, the C172 at 27-31 before / 30-31 after, the
// arc at 28-32 / 31-32, the second hangar at 35-38 / 36-38); only the unit did. The brief's bands (G2260: 6-10,
// 15-25, 25-35, 20-40) are scaled by the measured contracts-per-leg ratio, 0.78 (the reference's 21-22 / 26-28 / 22-23
// contracts at the airframe / hangar2 / arc before, 17-18 / 21-22 / 18-19 after); the first hangar is unchanged (it
// is bought inside the arc-only opening, 8 contracts both ways).
// (G3359 ECON-APPLY: the user's table re-priced the shells x2 - the reference career, measured on the applied tree on 24
// Oct over the 8 seeds: hangar1 13-14, airframe 20-21, arc 21-22, hangar2 27-30; the bands re-derived around them, the
// table speaking, not a regression. Before: hangar1 6-10, airframe 12-20, hangar2 20-27)
const ECON_BANDS = {
  hangar1:  [11, 16],    // the first side hangar
  airframe: [16, 24],    // a C172-class airframe (CONTRACT_DESIGNS.c172, materialised in the main hangar)   (G2260: 15-25)
  hangar2:  [24, 33],    // the second side hangar                                                         (G2260: 25-35)
  arc:      [16, 31],    // a full arc: the first provider whose whole arc is complete (its track at its last stage) (G2260: 20-40)
};
// THE REFERENCE CAREER the bands are measured on (econReference). Stated, so the numbers mean something:
//   start   careerNew (GQ23: the 60 000 grant, the voucher Cub - the fleet's first airframe, free)
//   float   the grant is the career's FLOAT - its first airframe of its own, a build contract's airframe (a
//           repair was one; free since G2705) - and the milestones are bought from what contracts pay: a purchase is made the moment the
//           wallet would keep the float after it. (A player may spend the grant on a hangar on day one - the
//           wallet allows it; the bands measure the pace of the work, not the grant.)
//   fly     each completed contract is ONE contract: the next arc contract the fleet can physically fly (the
//           providers in order: the story is what a player follows), else the best-paying job the fleet can fly
//           (ties by id); flown by the design that can do it (contractDoers within the fleet). Build contracts
//           are left out (their airframe is the player's own design: their pay is held against it separately)
//   buy     in order: a field shed at Tamgas Hill (w3), the C172-class airframe (scratch in the main hangar),
//           a field shed at Skyline (tw_ski)
//   seeds   the bands hold on every one of these career seeds
const ECON_REF = {
  seeds: ['jolene', 'dev', 'econ-a', 'econ-b', 'econ-c', 'econ-d', 'econ-e', 'econ-f'],
  max: 60,
  wish: [
    { m: 'hangar1', k: 'acquire', aero: 'w3', plot: 'w3', shell: 'field' },
    { m: 'airframe', k: 'airframe', design: 'c172' },
    { m: 'hangar2', k: 'acquire', aero: 'tw_ski', plot: 'tw_ski', shell: 'field' },
  ],
  // what each validated design wants of a hangar (hangarWants on its build file; GATE ECON re-derives it)
  wants: { cub: ['tube'], jodel: ['wood'], c172: ['metal'], c172stol: ['metal'], c172f: ['metal'], twinf: ['tube'] },
  hour: 12,
};

// the stops that fly one sub (the journey's synthesis: GATE CONTRACTS' own)
function ecStopsFor(sub, hour) {
  const stop = (aero, o) => Object.assign({ how: 'stopped', aero, load: { kg: 0, pax: 0 }, row: { from: null, to: aero, t: 600 }, hour }, o || {});
  const ld = () => ecClone(sub.load || { kg: 0, pax: 0 });
  if (sub.do === 'carry') return [stop(sub.from, { load: ld(), row: { from: 'HOME', to: sub.from, t: 600 } }), stop(sub.to, { load: ld(), row: { from: sub.from, to: sub.to, t: 600 } })];
  if (sub.do === 'land') return [stop(sub.to, { row: { from: 'HOME', to: sub.to, t: 600 } })];
  if (sub.do === 'fly') return [stop(sub.to, { row: { from: sub.from, to: sub.to, t: sub.medals ? Math.min(...sub.medals.map(m => m.le)) - 1 : 600 } })];
  if (sub.do === 'survey') return [stop(sub.from, { row: { from: sub.from, to: sub.from, t: 600 }, overflew: [sub.at] })];
  return [stop(sub.to, { row: { from: 'HOME', to: sub.to, t: 600 } })];
}
const ecFlying = rec => contractSubsOf(rec).filter(s => s.do !== 'deliver' && s.do !== 'accept');
function ecCanFly(rec, fleet) {
  if (!rec || rec.kind === 'build') return null;
  const DS = {};
  for (const k of fleet) if (CONTRACT_DESIGNS[k]) DS[k] = CONTRACT_DESIGNS[k];
  for (const st of rec.stages) { if (!contractDoers(st.subs.filter(s => s.do !== 'deliver' && s.do !== 'accept'), null, DS).length) return null; }
  return contractDoers(ecFlying(rec), null, DS)[0] || Object.keys(DS)[0];
}
// THE POLICY: the next arc contract the fleet can fly (providers in order), else the best-paying job
function econRefPick(doc, fleet) {
  const ids = careerOfferIds(doc), A = contractAuthored();
  for (const p of Object.keys(CONTRACT_PROVIDERS)) {
    const id = ids.find(x => A[x] && CONTRACT_PROVIDERS[p].arc.some(r => r.id === x));
    if (id && ecCanFly(A[id], fleet)) return id;
  }
  let best = null, bp = -1;
  for (const id of ids.slice().sort()) {
    const r = careerContract(doc, id);
    if (!r || r.kind !== 'job' || !ecCanFly(r, fleet)) continue;
    const p = contractPay(r).total;
    if (p > bp) { best = id; bp = p; }
  }
  return best;
}
// fly one contract to its completion (synthesised stops; ACCEPT's hook approving) -> the document. (G2665 NIGHT-OPS) A
// leg with a time-of-day window is flown at its window's middle - the reference WAITS IT OUT, as a player does - on the
// night the job was drawn for (its stamped dusk / dawn) or the constants
function econRefFly(doc, id, hour) {
  let d = careerAccept(doc, id).doc;
  const rec = careerContract(d, id), hooks = { acceptVerdict: () => ({ ok: true, got: {} }) };
  const NT = rec.night || null, alm = NT ? { duskH: NT.duskH, dawnH: NT.dawnH } : {};
  const at = sub => (sub.when && typeof contractWhenMid === 'function' ? contractWhenMid(sub.when, alm.duskH, alm.dawnH) : hour);
  for (const st of rec.stages) for (const sub of st.subs) for (const s of ecStopsFor(sub, at(sub)).map(x => Object.assign(x, sub.when ? alm : {}))) {
    const q = contractOnStop(d, id, s, hooks);
    if (q.ok) d = q.doc;
  }
  return d;
}
// THE REFERENCE CAREER -> { at: { hangar1, airframe, hangar2, arc } (the completed count at each), arcBy, pays,
// spent, doc }. Deterministic: f(seed) and the tables.
function econReference(seed, opts) {
  opts = opts || {};
  const R = Object.assign({}, ECON_REF, opts.ref || {});
  let d = careerNew({ id: 'ref', seed });
  const fleet = ['cub'];
  const float = careerGrant(), at = {}, pays = [];
  let wi = 0, spent = 0, arcBy = null;
  const priceOf = w => w.k === 'acquire' ? plotPrice(w.aero, w.plot, w.shell)
    : econAirframePrice(CONTRACT_DESIGNS[w.design].cost, d.sheds[PREM_MAIN], R.wants[w.design]);
  for (let n = 0; n < R.max; n++) {
    const id = econRefPick(d, fleet);
    if (!id) break;
    const before = d.career.contracts.done.length;
    d = econRefFly(d, id, R.hour);
    const done = d.career.contracts.done;
    if (done.length !== before + 1) break;                      // a contract the synthesis could not complete
    pays.push(done[done.length - 1].pay);
    if (at.arc == null) {
      for (const p of Object.keys(CONTRACT_PROVIDERS)) {
        const arc = CONTRACT_PROVIDERS[p].arc.filter(r => contractCertifiable(contractAuthored()[r.id]));
        if (arc.length && arc.every(r => done.some(x => x.id === r.id))) { at.arc = done.length; arcBy = p; break; }
      }
    }
    while (wi < R.wish.length) {
      const w = R.wish[wi], price = priceOf(w);
      if (d.wallet - price < float) break;
      const r = w.k === 'acquire' ? econAcquire(d, w.aero, w.plot, w.shell)
        : econBuy(d, price, 'airframe', w.design);
      if (!r.ok) break;
      d = r.doc; spent += price; at[w.m] = done.length;
      if (w.k === 'airframe') fleet.push(w.design);
      wi++;
    }
  }
  return { at, arcBy, pays, spent, fleet, doc: d };
}
// every band, on every reference seed -> [{ seed, at, arcBy, ok, why }]
function econCalibration(opts) {
  return ((opts && opts.seeds) || ECON_REF.seeds).map(seed => {
    const r = econReference(seed, opts);
    const why = Object.keys(ECON_BANDS).filter(k => !(r.at[k] >= ECON_BANDS[k][0] && r.at[k] <= ECON_BANDS[k][1]))
      .map(k => k + ' at ' + (r.at[k] == null ? 'never' : r.at[k]) + ', the band ' + ECON_BANDS[k].join('-'));
    return { seed, at: r.at, arcBy: r.arcBy, ok: !why.length, why, wallet: r.doc.wallet, pays: r.pays };
  });
}
// ===========================================================================
// PROCUREMENT (G2280 PROCURE) — the three routes to an aeroplane in one pure
// file: the MAKERS' catalogues over the validated builds (an options sheet
// per model, priced, factory-certified, delivered to a hangar of yours), the
// DRAWING BOARD (designs vs airframes) and the USED MARKET (seeded listings,
// each standing at an aerodrome, bought where it stands).
// futureDesigns/GAME-2026-10-06.md §R (binding: GQ2 the options sheet and
// "modified", G-DESIGN, GQ5 a free "bring it home", GQ12 found aeroplanes
// later, GQ20 fictional organisations), §5.1-§5.4.
// ===========================================================================
// THE RULES THIS FILE HOLDS (GATE PROCURE, tools/_procure_check.js, proves each):
//   VALIDATED ONLY  a model's every design is one of CONTRACT_DESIGNS' five (the user's validated builds, 1 Oct;
//                   72_contract_data.js, re-derived from the files by GATE CONTRACTS). procureCatalogue() filters on
//                   it again, so an unvalidated archetype never reaches a screen even if a row slips into the data.
//   THE OPTIONS     every option value writes EXISTING spec rows — the rows the editor's join reads back, so a bought
//                   aeroplane is the same aeroplane after the garage opens it (the engine: cage.engPreset + the
//                   registry row in spec.engines, _cage_join.js's CAGE_JOIN_ENGINES; the tank: energy.vessels[0]
//                   (capacity, and its drawn box scaled with it); the seats: cage.paxAbreast + the cabin's seat
//                   list; the gear: the other validated BUILD (wheels / floats), or the tyre rows (s1R, whProfile)
//                   + gear.wheelR; the avionics: systems.fit (GEN_SYSTEMS' tiers); the finish: finish.sections'
//                   tints; the registration: meta.reg). A customised model is an ordinary spec.
//   THE PRICE       ECONOMY (G2260) owns the price book: every price is asked of `econPrice(kind, item)` when that
//                   function exists, else of procureEconStub (same signature, this file's stand-in: the ledger ×
//                   the maker's margin, rounded to 100). The option rows carry their MEASURED ledger delta (`eff`),
//                   so the stub needs no simulation.
//   CERTIFIED       a model arrives with its certificate: the validated design's numbers (CONTRACT_DESIGNS) plus
//                   each chosen option's MEASURED effect (`eff`, genShakedown on the file with that one option —
//                   GATE PROCURE re-derives every one) — exact for the stock model and any one option, the sum of
//                   the effects for several (the gate holds the sum within its tolerance of the measured combination).
//   MODIFIED        the certificate is signed by procureFp (the bench's rule: the spec minus its cosmetic blocks, the
//                   GEN_SPEC_V / PHYSICS_V tag folded in); a saved spec under another fingerprint is MODIFIED - the
//                   factory certificate withdrawn, the change billed at build price (dm11: every ledger line the
//                   edit rebuilt, at its own build price). Paint and registration change nothing.
//   THE BOARD       designs = the flydiy.build.* slots read as a library (free, shared by the sandbox and careers);
//                   airframes = the career's `airframes` rows over the fleet ledger (PREM-S2). "Build this design"
//                   makes an airframe (the ledger's price through econPrice), "Save as design" files an airframe's
//                   spec. In the sandbox every slot is both (nothing changes there).
//   THE USED MARKET listings = f(career seed, epoch = floor(completed / 3)) — FNV-1a + mulberry32 (73_'s contractRng),
//                   at most 4; each a validated model with seeded variations (hours and a past repair: words and
//                   price only; an older avionics tier and +0-15 kg carried: real spec rows; the paint, the
//                   registration, a seller line), standing at an aerodrome it can fly from (73_'s gear / strip
//                   rules on its own certificate), priced catalogue × condition (0.4-0.8).
//   BUYING          a maker's model is delivered to the main hangar or a side hangar of yours (a delivery fee for a
//                   side hangar); a used one becomes an airframe STATIONED WHERE IT STOOD (playerArrive: 'away'
//                   where you hold nothing there), to be flown home or brought home (free, GQ5). The career pays
//                   (the ledger line `buy`); the sandbox takes it free (the line written at its would-be price,
//                   `free`, as playerCharge records any sandbox cost). The voucher (GQ23) pays for one stock Cub.
//
// Pure: no DOM, no storage, no clock, no random (the gate scans for each). The page (app.js, map_menu.js) hands in
// the build files' specs, the slot names and the ledgers it measured.
// ===========================================================================
const PROCURE_V = 1;
const PROCURE_MARGIN = ECON_BOOK.makerMargin;   // PRICE-CAL: the ONE maker's margin over the ledger (76_economy), 1.15
const PROCURE_USED_MAX = 4;            // at most four listings at once
const PROCURE_USED_EVERY = 3;          // refreshed after every three completed contracts (CONTRACT_GEN.refreshEvery)
const PROCURE_COND = [0.2, 0.8];       // a used aeroplane's price: catalogue × condition (PRICE-CAL: the condition is the
                                        // age curve over the new price, 76_economy, less the deductions - held to this band;
                                        // step 2: 0.2 at the bottom, the 40-year-olds that age now slows down)
const PROCURE_DELIVERY = { main: 0, side: 400, perKm: 25 };   // a maker's delivery to a side hangar (the stub's)
const PROCURE_COSMETIC = ['paint', 'finish', 'meta'];          // bench.js BENCH_COSMETIC
// ...and the READOUTS the editor derives a frame after a load: `fuel` (the energy arc's legacy litres, re-derived from
// energy.vessels by the energy layer - measured on the page, G2280: the stock Cub's 45 came back 29 a frame after the
// load with no edit). A readout is not a choice, so it never signs or withdraws a certificate.
const PROCURE_READOUTS = ['fuel', 'cooling'];   // ENGINE-COOLING: the join's measurement of the cowl's openings (66b CERT_MEASURED_BLOCKS)
const PROCURE_LOOK = { energy: ['finish', 'hue', 'tint'], vessel: ['finish', 'hue', 'tint'], systems: ['look'] };
// G3852: whSlick (a tundra's lugs or smooth) is drawing only, as bench.js counts it
const PROCURE_STATE_ROWS = /^_view|^(explodeD|pilOn|cabOcc|paxOcc\d+|lightOn|li_reflect|li_beaconRpm|accDetail|accBeacon|whSlick)$|^hgDr[A-Z]/;
const prClone = o => JSON.parse(JSON.stringify(o));
const prNo = (doc, why) => ({ ok: false, doc, why });
const prR100 = n => Math.round((+n || 0) / 100) * 100;

// ---- THE TEXT (keys; plain DRAFT English beside each — the narrative pack replaces it, the keys stay) -------
const PRT_ = t => ({ t, draft: true });
const PROCURE_TEXT = {
  // the makers (GQ20: fictional organisations; no real brand: the gate holds every word against CONTRACT_CONFIG_WORDS)
  'mk.bramble.name':   PRT_('Bramble Light Aircraft'),
  'mk.bramble.line':   PRT_('Fabric over steel tube, built for short fields and long days. Two seats, one behind the other.'),
  'mk.vernier.name':   PRT_('Ateliers Vernier'),
  'mk.vernier.line':   PRT_('A wood shop that builds aeroplanes: light, quick and kind to its pilot.'),
  'mk.northline.name': PRT_('Northline Aero'),
  'mk.northline.line': PRT_('Metal four-seaters for real work, on wheels or on water.'),
  'mk.driftwood.name': PRT_('Driftwood Ultralights'),
  'mk.driftwood.line': PRT_('Two small engines, one seat and a pair of floats: the bay is the runway.'),
  // the models
  'mdl.scout.name':    PRT_('Bramble Scout'),
  'mdl.scout.line':    PRT_('The two-seat bush hauler: slow, forgiving, at home on gravel.'),
  'mdl.pinson.name':   PRT_('Vernier Pinson'),
  'mdl.pinson.line':   PRT_('Two seats side by side in a wooden fuselage; quicker than it looks.'),
  'mdl.meridian.name': PRT_('Northline Meridian'),
  'mdl.meridian.line': PRT_('Four seats and a baggage bay; wheels for the strips, floats for the dock.'),
  'mdl.tern.name':     PRT_('Driftwood Tern'),
  'mdl.tern.line':     PRT_('A single seat between two engines, on floats: fish-spotting and survey work.'),
  // the option rows
  'opt.engine': PRT_('engine'), 'opt.tank': PRT_('fuel tank'), 'opt.seats': PRT_('seats'), 'opt.gear': PRT_('gear'),
  'opt.avionics': PRT_('panel and radios'), 'opt.finish': PRT_('finish'), 'opt.reg': PRT_('registration'),
  'opt.engine.v': PRT_('{n} kW ({k} hp), {c}'),
  'opt.tank.std': PRT_('standard tank'), 'opt.tank.long': PRT_('long-range: wing-root tanks (+50 %)'),
  'opt.seats.n': PRT_('{n} seats'), 'opt.seats.3': PRT_('3 seats (one rear seat out, more room for bags)'),
  'opt.gear.wheels': PRT_('wheels'), 'opt.gear.tundra': PRT_('tundra tyres'), 'opt.gear.floats': PRT_('floats'),
  'opt.avionics.minimal': PRT_('minimal: day VFR, no radio'), 'opt.avionics.basic': PRT_('basic VFR, a radio'),
  'opt.avionics.ifr': PRT_('IFR panel and radios'), 'opt.avionics.custom': PRT_('the factory\'s working panel'),
  'opt.finish.factory': PRT_('factory colours'), 'opt.finish.red': PRT_('signal red'), 'opt.finish.blue': PRT_('harbour blue'),
  'opt.finish.green': PRT_('forest green'), 'opt.finish.white': PRT_('plain white'),
  'opt.cool.air': PRT_('air-cooled'), 'opt.cool.liquid': PRT_('liquid-cooled'),
  // the used market
  'used.title': PRT_('{m}, {h} hours'),
  'used.hours': PRT_('{h} hours on the engine since its last overhaul'),
  'used.built': PRT_('built {y}, {a} years old'),
  'used.aged': PRT_('the engine gives {p} % of its rated power; {d} % more drag than new'),
  'used.repair.none': PRT_('no damage history'),
  'used.repair.gear': PRT_('the gear was replaced after a hard landing'),
  'used.repair.prop': PRT_('a new propeller after a prop strike'),
  'used.repair.wing': PRT_('a wing tip rebuilt after a hangar rash'),
  'used.repair.skin': PRT_('a skin panel patched after hail'),
  'used.older': PRT_('an older panel than the factory\'s'),
  'used.kg': PRT_('{k} kg of extra equipment fitted over the years'),
  'used.seller.0': PRT_('"She never let me down. I just don\'t fly enough any more."'),
  'used.seller.1': PRT_('"Selling for a bigger one. Logbooks all there."'),
  'used.seller.2': PRT_('"It sat a winter outside, but it starts on the second blade."'),
  'used.seller.3': PRT_('"My late uncle\'s. Make me a fair offer and fly it away."'),
  'used.seller.4': PRT_('"A club aeroplane, flown hard, looked after."'),
  'used.seller.5': PRT_('"Bought it for a job that never came. Hardly used."'),
  'used.where': PRT_('stands at {a}'),
};
function procureText(key, vars) {
  const e = PROCURE_TEXT[key] || (typeof CONTRACT_TEXT !== 'undefined' ? CONTRACT_TEXT[key] : null);
  let s = e ? e.t : '[' + key + ']';
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? String(vars[k]) : m));
  return s;
}

// ---- THE MAKERS AND THEIR MODELS --------------------------------------------------------------------------
// A model: { id, maker, name/line (keys), designs: { <gear value>: CONTRACT_DESIGNS id } (the validated build the
// options apply to — the first is the stock gear), opts: { <row>: { def, vals: { <value>: { ... } } } } }.
// An option value: what it writes (`eng`, `tank`, `seats`, `fit`, `tyre`, `tint`, or a gear value naming a
// design) and `eff`: { <design id>: the MEASURED effect against that design's file (GATE PROCURE re-derives it):
// { cost, emptyKg, massKg, toM, cruiseKmh, rangeKm, tankL, seats } as deltas }. A value with no `eff` for a
// design is not offered on it.
const PROCURE_MAKERS = {
  bramble:   { id: 'bramble',   name: 'mk.bramble.name',   line: 'mk.bramble.line',   colour: '#d9a441' },
  vernier:   { id: 'vernier',   name: 'mk.vernier.name',   line: 'mk.vernier.line',   colour: '#b0763f' },
  northline: { id: 'northline', name: 'mk.northline.name', line: 'mk.northline.line', colour: '#6f93b8' },
  driftwood: { id: 'driftwood', name: 'mk.driftwood.name', line: 'mk.driftwood.line', colour: '#7fa88f' },
};
// the engines a maker lists: the panel's catalogue index (_cage_eng.js PRESET_NAMES) and the registry row the join
// writes for it (_cage_join.js CAGE_JOIN_ENGINES) — GATE PROCURE holds both to the panel's own tables
const PROCURE_ENGINES = {
  a65:   { preset: 'continental A-65',  idx: 0,  type: 'a65_sensenich74' },
  o200:  { preset: 'continental O-200', idx: 1,  type: 'o200_eprops' },
  vw:    { preset: 'VW 2180',           idx: 4,  type: 'vw2180_wood' },
  r912:  { preset: 'rotax 912 (flat)',  idx: 7,  type: 'rotax912_warp' },
  r582:  { preset: 'rotax 582',         idx: 9,  type: 'rotax582_ivo' },
  r503:  { preset: 'rotax 503',         idx: 10, type: 'rotax503_wood' },
  io360: { preset: 'lycoming IO-360',   idx: 2,  type: 'io360_mccauley' },
  o320:  { preset: 'lycoming O-320',    idx: 17, type: 'o320_mccauley' },
  o540:  { preset: 'lycoming O-540',    idx: 18, type: 'o540_hartzell' },
};
// ...AND THEIR DIALS: the panel's own preset dict (_cage_eng.js applyEngPreset - what choosing the engine in the
// editor writes), as the A-65's dict + each engine's differences. Without them the panel's load audit reads the old
// engine's dials under the new index and turns the engine "custom" (measured on the page, G2280); GATE PROCURE holds
// every dict byte-equal to applyEngPreset's
const PROCURE_ENG_BASE = {engPower: 0, eng_tStyle: 0, eng_tCanD: 0.4, eng_tCanL: 1.05, eng_gearK: 1.2, eng_flatK: 1.26, eng_tRpm: 1900, eng_bmepK: 1, eng_massK: 1, eng_stackStyle: 0, eng_eStyle: 0, eng_canD: 0.0278, eng_canL: 0.026, eng_rpm: 2300, eng_volts: 11.1, eng_eFins: 0, eng_escOn: 1, eng_leads: 1, eng_plumb: 1, eng_liquid: 0, eng_geared: 0, eng_gearRatio: 1, eng_arch: 0, eng_cyl: 2, eng_radialRows: 1, eng_inlineAim: 1, eng_vee: 60, eng_bore: 0.0983, eng_stroke: 0.0921, eng_stagger: 0.5, eng_twoStroke: 0, eng_rpmMax: 0, eng_cs: 0, eng_blower: 0, eng_boost: 1, eng_critAlt: 0, eng_finN: 14, eng_finR: 1.34, eng_headFins: 8, eng_rockerW: 0.95, eng_rockerH: 0.66, eng_rockerR: 0.24, eng_rockerBoss: 0.05, eng_rockerBossW: 0.52, eng_rodPos: 0, eng_finShape: 0, eng_rockerSpan: 0, eng_baseFins: 1, eng_injected: 0, eng_airStyle: 0, eng_airbox: 1, eng_intake: 1, eng_exStyle: 1, eng_exDrop: 1.5, eng_exPair: 0, eng_exOut: 0, eng_exAim: 0, eng_exOutX: 0, eng_exOutY: 0, eng_exOutZ: 0, eng_leadR: 0.034, eng_mags: 1, eng_genOn: 1, eng_oilFill: 1, eng_radX: 0, eng_radY: 0.55, eng_radZ: 0.55, eng_radW: 2, eng_radH: 0.75, eng_radD: 0.42, eng_starter: 1, eng_oilFilter: 1, eng_battOn: 1, eng_ecuOn: 0, eng_fuelX: 0, eng_fuelY: 0, eng_thrX: 0, eng_thrY: 0, eng_mount: 1, eng_mountX: 1, eng_mountGap: 0.85, eng_mountR: 1, eng_fwSpread: 1.5, eng_screws: 1};
const PROCURE_ENG_DIALS = {
  a65: {},
  o200: {eng_rpm: 2750, eng_bore: 0.1031875, eng_stroke: 0.098425},
  vw: {eng_rpm: 3200, eng_bore: 0.0922, eng_stroke: 0.0818, eng_rockerSpan: 1, eng_genOn: 0},
  r912: {eng_rpm: 5800, eng_liquid: 1, eng_geared: 1, eng_bore: 0.0795, eng_stroke: 0.0611, eng_airStyle: 1, eng_coverStyle: 4},
  r582: {eng_rpm: 6500, eng_liquid: 1, eng_geared: 1, eng_arch: 1, eng_cyl: 1, eng_bore: 0.076, eng_stroke: 0.064, eng_twoStroke: 1, eng_exStyle: 3},
  r503: {eng_rpm: 6800, eng_geared: 1, eng_arch: 1, eng_cyl: 1, eng_bore: 0.072, eng_stroke: 0.072, eng_twoStroke: 1, eng_exStyle: 3},
  // (WIDTH-1, 21 Dec: the big-bore Lycomings drawn to their makers' widths - the preset's latent cylK, _eng_page.js)
  io360: {eng_rpm: 2700, eng_bore: 0.13017499999999999, eng_stroke: 0.111125, eng_rodPos: 1, eng_injected: 1, eng_cylK: 1.352, eng_coverStyle: 1},
  o320: {eng_rpm: 2700, eng_bore: 0.13017499999999999, eng_stroke: 0.098425, eng_rodPos: 1, eng_cylK: 1.393, eng_coverStyle: 1},
  o540: {eng_rpm: 2575, eng_cyl: 3, eng_bore: 0.13017499999999999, eng_stroke: 0.111125, eng_rodPos: 1, eng_exStyle: 2, eng_cylK: 1.352, eng_coverStyle: 1},
};
// the liveries: a body tint and a wing tint (cosmetic: no fingerprint, no price)
const PROCURE_TINTS = { red: [0xb5342a, 0xf4f2ea], blue: [0x2b5d8a, 0xe8edf2], green: [0x3f6b45, 0xe9e4d4], white: [0xf2f0ea, 0xf2f0ea] };
const PROCURE_FINISH = {
  factory: { tint: null }, red: { tint: 'red' }, blue: { tint: 'blue' }, green: { tint: 'green' }, white: { tint: 'white' },
};
const PE_ = o => o;   // (a marker: a measured effect row — GATE PROCURE re-derives it; `--emit` prints the table)
const PROCURE_MODELS = {
  scout: {
    id: 'scout', maker: 'bramble', name: 'mdl.scout.name', line: 'mdl.scout.line', designs: { wheels: 'cub' },
    opts: {
      engine:   { def: 'a65', vals: { a65: { eng: 'a65', eff: { cub: {} } },
                                      o200: { eng: 'o200', eff: { cub: PE_({cost: 32091, emptyKg: 10, massKg: 10, toM: -57, cruiseKmh: 17, rangeKm: -94, tankL: 0, seats: 0}) } },
                                      r912: { eng: 'r912', eff: { cub: PE_({cost: 10855, emptyKg: -34, massKg: -34, toM: -55, cruiseKmh: 8, rangeKm: -47, tankL: 0, seats: 0}) } } } },
      tank:     { def: 'std', vals: { std: { tank: 1, eff: { cub: {} } },
                                      long: { tank: 1.5, eff: { cub: PE_({cost: 814, emptyKg: 8, massKg: 24, toM: 24, cruiseKmh: 0, rangeKm: 187, tankL: 23.8, seats: 0}) } } } },
      gear:     { def: 'wheels', vals: { wheels: { eff: { cub: {} } },
                                         tundra: { tyre: 'tundra', eff: { cub: PE_({cost: 15, emptyKg: 3, massKg: 3, toM: 2, cruiseKmh: -2, rangeKm: -6, tankL: 0, seats: 0}) } } } },
      avionics: { def: 'basic', vals: { basic: { fit: 'basic', eff: { cub: {} } },
                                        minimal: { fit: 'minimal', eff: { cub: PE_({cost: -9118, emptyKg: -24, massKg: -24, toM: -23, cruiseKmh: 1, rangeKm: 2, tankL: 0, seats: 0}) } },
                                        ifr: { fit: 'ifr', eff: { cub: PE_({cost: 10652, emptyKg: 7, massKg: 7, toM: 6, cruiseKmh: 0, rangeKm: 0, tankL: 0, seats: 0}) } } } },
      finish:   { def: 'factory', cosmetic: true, vals: PROCURE_FINISH },
    } },
  pinson: {
    id: 'pinson', maker: 'vernier', name: 'mdl.pinson.name', line: 'mdl.pinson.line', designs: { wheels: 'jodel' },
    opts: {
      engine:   { def: 'a65', vals: { a65: { eng: 'a65', eff: { jodel: {} } },
                                      o200: { eng: 'o200', eff: { jodel: PE_({cost: 32133, emptyKg: 10, massKg: 10, toM: -67, cruiseKmh: 24, rangeKm: -96, tankL: 0, seats: 0}) } },
                                      vw: { eng: 'vw', eff: { jodel: PE_({cost: -2473, emptyKg: -18, massKg: -18, toM: 3, cruiseKmh: -5, rangeKm: 25, tankL: 0, seats: 0}) } } } },
      tank:     { def: 'std', vals: { std: { tank: 1, eff: { jodel: {} } },
                                      long: { tank: 1.5, eff: { jodel: PE_({cost: 919, emptyKg: 9, massKg: 25, toM: 30, cruiseKmh: -3, rangeKm: 196, tankL: 23.8, seats: 0}) } } } },
      avionics: { def: 'basic', vals: { basic: { fit: 'basic', eff: { jodel: {} } },
                                        minimal: { fit: 'minimal', eff: { jodel: PE_({cost: -9224, emptyKg: -25, massKg: -25, toM: -27, cruiseKmh: 3, rangeKm: 8, tankL: 0, seats: 0}) } },
                                        ifr: { fit: 'ifr', eff: { jodel: PE_({cost: 10681, emptyKg: 7, massKg: 7, toM: 10, cruiseKmh: -1, rangeKm: -4, tankL: 0, seats: 0}) } } } },
      finish:   { def: 'factory', cosmetic: true, vals: PROCURE_FINISH },
    } },
  // PHYSICS-AUDIT (22 Nov): five effects re-emitted (the gate's own measured figures) for PHYSICS_V 10 - the Cessna on
  // floats' two engine swaps (cruise -29 -> -22 and -16 -> -9 km/h, range 36 -> 41 and 21 -> 26 km: its floats now pay
  // their own drag and each propeller is cut for its aeroplane, so a smaller engine costs less speed than it did) and
  // the Pinson's O-200 (range -94 -> -97 km)
  // REAL-CANON (15 Nov): twelve effects re-emitted (_procure_check.js --emit) for PHYSICS_V 9 - PHYS-SCALE's masses and
  // drag (the take-off deltas, the tundra tyres 7 -> 3 kg) and ELEC-SYSTEMS' harness (the avionics fits' kilos and cost)
  // FLOAT-DECK (10 Nov): the c172f and twinf effects' toM re-emitted (_procure_check.js --emit) - the float designs' base
  // TORun left the 75-80 deg rest deck (c172f 1207 -> 243, twinf 310 -> 53), so each option's take-off delta moved with it
  // CABIN-1 (24 Dec, planes-cabin-1-2): the c172f io360 effect re-pinned to the measured (toM 21 -> 25, cruiseKmh -7 -> -8,
  // cost -13136 -> -13137) - the cabin limits moved the float design's base mass and take-off, so the engine option's delta moved
  // with it (Livery's bisect: first red at merge 6f3555491; the same take-off family as cabin-1's STOL re-take)
  meridian: {
    id: 'meridian', maker: 'northline', name: 'mdl.meridian.name', line: 'mdl.meridian.line', designs: { wheels: 'c172', floats: 'c172f' },
    opts: {
      gear:     { def: 'wheels', vals: { wheels: { design: 'c172', eff: { c172: {}, c172f: {} } }, floats: { design: 'c172f', eff: { c172: {}, c172f: {} } } } },
      engine:   { def: 'o540', vals: { o540: { eng: 'o540', eff: { c172: {}, c172f: {} } },
                                       o320: { eng: 'o320', eff: { c172: PE_({cost: 7845, emptyKg: -50, massKg: -50, toM: -25, cruiseKmh: -3, rangeKm: 51, tankL: 0, seats: 0}),
                                                                   c172f: PE_({cost: -13499, emptyKg: -86, massKg: -86, toM: 60, cruiseKmh: -20, rangeKm: 42, tankL: 0, seats: 0}) } },
                                       io360: { eng: 'io360', eff: { c172: PE_({cost: 8299, emptyKg: -30, massKg: -30, toM: -64, cruiseKmh: 5, rangeKm: -117, tankL: 0, seats: 0}),
                                                                     c172f: PE_({cost: -13137, emptyKg: -66, massKg: -66, toM: 25, cruiseKmh: -8, rangeKm: 27, tankL: 0, seats: 0}) } } } },
      tank:     { def: 'std', vals: { std: { tank: 1, eff: { c172: {}, c172f: {} } },
                                      long: { tank: 1.5, eff: { c172: PE_({cost: 3715, emptyKg: 31, massKg: 108, toM: 102, cruiseKmh: -5, rangeKm: 580, tankL: 112.4, seats: 0}),
                                                                c172f: PE_({cost: 809, emptyKg: 7, massKg: 16, toM: 8, cruiseKmh: 2, rangeKm: 53, tankL: 13.3, seats: 0}) } } } },
      seats:    { def: '4', vals: { 4: { seats: null, eff: { c172: {}, c172f: {} } },
                                    3: { seats: 1, eff: { c172: PE_({cost: -1990, emptyKg: -17, massKg: -17, toM: -17, cruiseKmh: 1, rangeKm: 5, tankL: 0, seats: -1}),
                                                          c172f: PE_({cost: -1535, emptyKg: -15, massKg: -15, toM: -9, cruiseKmh: -1, rangeKm: -1, tankL: 0, seats: -1}) } } } },
      avionics: { def: 'custom', vals: { custom: { fit: null, eff: { c172: {}, c172f: {} } },
                                         basic: { fit: 'basic', eff: { c172: PE_({cost: -13236, emptyKg: -9, massKg: -9, toM: -11, cruiseKmh: 0, rangeKm: 2, tankL: 0, seats: 0}),
                                                                       c172f: PE_({cost: -13193, emptyKg: -9, massKg: -9, toM: -6, cruiseKmh: -1, rangeKm: 0, tankL: 0, seats: 0}) } } } },
      finish:   { def: 'factory', cosmetic: true, vals: PROCURE_FINISH },
    } },
  tern: {
    id: 'tern', maker: 'driftwood', name: 'mdl.tern.name', line: 'mdl.tern.line', designs: { floats: 'twinf' },
    opts: {
      engine:   { def: 'r582', vals: { r582: { eng: 'r582', eff: { twinf: {} } },
                                       r503: { eng: 'r503', eff: { twinf: PE_({cost: -8803, emptyKg: -14, massKg: -14, toM: 10, cruiseKmh: -2, rangeKm: 30, tankL: 0, seats: 0}) } } } },
      tank:     { def: 'std', vals: { std: { tank: 1, eff: { twinf: {} } },
                                      long: { tank: 1.5, eff: { twinf: PE_({cost: 983, emptyKg: 7, massKg: 13, toM: 5, cruiseKmh: 2, rangeKm: 58, tankL: 10.1, seats: 0}) } } } },
      finish:   { def: 'factory', cosmetic: true, vals: PROCURE_FINISH },
    } },
};
const PROCURE_EFF_KEYS = ['cost', 'emptyKg', 'massKg', 'toM', 'cruiseKmh', 'rangeKm', 'tankL', 'seats'];

// ---- VALIDATED ONLY ---------------------------------------------------------------------------------------
const procureValidated = id => !!(typeof CONTRACT_DESIGNS !== 'undefined' && CONTRACT_DESIGNS[id] && CONTRACT_DESIGNS[id].build);
// the catalogue the screens read: the makers, each with the models whose every design is a validated build; an
// option value whose effect names no validated design of its model is dropped (never offered). (G3230 TECH-MASK) With a
// career document, only the models whose stock stage is at or below its machine shop's segment (79b_tech.js techModelOk);
// no document, or no machine shop, lists them all
function procureCatalogue(doc) {
  const out = [];
  const techOk = id => !doc || typeof techModelOk !== 'function' || techModelOk(doc, id);
  for (const mk of Object.keys(PROCURE_MAKERS)) {
    const models = Object.keys(PROCURE_MODELS).filter(id => PROCURE_MODELS[id].maker === mk)
      .filter(id => Object.values(PROCURE_MODELS[id].designs).every(procureValidated)).filter(techOk);
    if (models.length) out.push({ maker: mk, models });
  }
  return out;
}
const procureModelIds = () => [].concat(...procureCatalogue().map(m => m.models));

// ---- THE OPTIONS SHEET --------------------------------------------------------------------------------------
function procureDefaults(modelId) {
  const M = PROCURE_MODELS[modelId], o = {};
  if (!M) return null;
  for (const r of Object.keys(M.opts)) o[r] = M.opts[r].def;
  o.reg = '';
  return o;
}
// the design an option set flies on: the gear row's design, else the model's first
function procureDesignOf(modelId, opts) {
  const M = PROCURE_MODELS[modelId];
  if (!M) return null;
  const g = M.opts.gear, v = g && opts && g.vals[opts.gear];
  return (v && v.design) || Object.values(M.designs)[0];
}
// the gear row of a model whose values name designs is a SWITCH between validated builds (priced by the model line,
// never as an option); otherwise (the tundra tyres) it is an option like any other
const prSwitch = (M, r) => r === 'gear' && Object.values(M.opts.gear.vals).some(v => v.design);
// a value is offered on a design when its effect row names that design
const prOffered = (M, row, val, design) => !!(M.opts[row] && M.opts[row].vals[val] && (M.opts[row].cosmetic || (M.opts[row].vals[val].eff && M.opts[row].vals[val].eff[design])));
// a registration: letters, digits and one or two dashes, 3-9 characters
const procureRegOk = r => typeof r === 'string' && /^[A-Z0-9]{1,3}-?[A-Z0-9]{1,6}$/.test(r) && r.length >= 3 && r.length <= 9;
// -> { ok, opts (filled: every row a value offered on its design; reg upper-cased), why }
function procureOpts(modelId, opts) {
  const M = PROCURE_MODELS[modelId];
  if (!M || !procureModelIds().includes(modelId)) return { ok: false, opts: null, why: 'no such model on sale: ' + modelId };
  const o = procureDefaults(modelId), why = [];
  opts = opts || {};
  if (opts.gear != null && M.opts.gear && M.opts.gear.vals[opts.gear]) o.gear = String(opts.gear);
  const design = procureDesignOf(modelId, o);
  for (const r of Object.keys(M.opts)) {
    if (opts[r] == null || r === 'gear') continue;
    const v = String(opts[r]);
    if (prOffered(M, r, v, design)) o[r] = v;
    else why.push(r + ' ' + v + ' is not offered on the ' + procureText(M.name) + (M.opts[r] ? ' (' + Object.keys(M.opts[r].vals).join(' / ') + ')' : ''));
  }
  for (const r of Object.keys(M.opts)) if (!prOffered(M, r, o[r], design)) o[r] = M.opts[r].def;
  if (opts.reg) { const g = String(opts.reg).toUpperCase().trim(); if (procureRegOk(g)) o.reg = g; else why.push('registration ' + opts.reg + ' is not a registration'); }
  return { ok: !why.length, opts: o, why: why.join('; ') };
}
// the rows a value writes, on a clone of the design's file spec -> the spec. `base` is the build file's spec
// (CONTRACT_DESIGNS[design].build; the twin's floats patch applied by procureBaseSpec)
function procureBaseSpec(design, fileSpec) {
  const s = prClone(fileSpec && fileSpec.spec ? fileSpec.spec : fileSpec);
  const D = CONTRACT_DESIGNS[design];
  if (D && D.patch === 'floats') { s.gear = Object.assign({}, s.gear, { type: 'floats' }); s.cage = Object.assign({}, s.cage, { gearFloats: 1 }); }
  return s;
}
function prWrite(s, row, val) {
  if (val.eng) {
    const E = PROCURE_ENGINES[val.eng];
    s.cage = Object.assign({}, s.cage, PROCURE_ENG_BASE, PROCURE_ENG_DIALS[val.eng], { engPreset: E.idx });
    s.engines = (s.engines || [{ mount: 'nose', place: { dx: 0, dy: 0 } }]).map(e => { const o = Object.assign({}, e, { type: E.type }); delete o.custom; delete o.sound; return o; });
  }
  if (val.tank != null && val.tank !== 1) {
    // THE LONG-RANGE TANK IS A SECOND TANK IN THE WING ROOTS (GEN_BAYS.wingRoot), never a bigger nose tank: the nose
    // bay is the cowl deck in front of the pilot's knees, and the energy layer caps a vessel to what fits there
    // (measured on the page, G2280: a 67.5 L Cub nose tank came back 29 L). The wing roots are where these
    // aeroplanes carry their extra fuel.
    s.energy = prClone(s.energy || {});
    const V = s.energy.vessels = s.energy.vessels || [];
    const v = V[0];
    if (v) V.push({ bay: 'wingRoot', capacity: +((+v.capacity || 0) * (val.tank - 1)).toFixed(1), along: null, lv: null, rot: 0, form: 'box',
                    finish: null, hue: null, tint: null });
  }
  if (val.seats != null) {
    // the rear bay's own abreast (_cage_join.js: perBay = paxAbreast): one seat where the row had two
    s.cage = Object.assign({}, s.cage, { paxAbreast: val.seats });
    const c = s.cabin = prClone(s.cabin || {});
    const n = Math.max(1, (c.seats || 2) - 1);
    c.seats = n;
    if (Array.isArray(c.seatsX)) c.seatsX = c.seatsX.slice(0, n);
    if (Array.isArray(c.seatsKg)) c.seatsKg = c.seatsKg.slice(0, n);
    if (Array.isArray(c.occupied)) c.occupied = c.occupied.slice(0, n);
  }
  if (val.fit) {
    const t = (typeof GEN_SYSTEMS !== 'undefined' && GEN_SYSTEMS[val.fit]) || null;
    s.systems = Object.assign({}, s.systems || {}, { fit: val.fit });
    delete s.systems.items; delete s.systems.elec; delete s.systems.avionics;
    if (!t) s.systems.fit = 'basic';
  }
  if (val.tyre === 'tundra') {
    // the bush tyre: the tundra balloon carcass, smooth, a bigger radius (the join measures gear.wheelR off s1R)
    const r = +(((s.cage && +s.cage.s1R) || (s.gear && s.gear.wheelR) || 0.2) * 1.25).toFixed(3);
    s.cage = Object.assign({}, s.cage, { whProfile: 1, whTread: 1, s1R: r });
    s.gear = Object.assign({}, s.gear, { wheelR: r });
  }
  if (row === 'finish' && val.tint && PROCURE_TINTS[val.tint]) {
    const [body, wing] = PROCURE_TINTS[val.tint];
    s.finish = prClone(s.finish || {});
    const S = s.finish.sections = s.finish.sections || {};
    for (const k of ['body', 'waistband', 'ceilingLoop', 'floorLoop', 'pillarFront', 'pillarCabin', 'pillarWindow', 'pillarPassenger', 'pillarTail', 'cowlSkin', 'finSkin', 'stabSkin', 'tube', 'boomTube'])
      S[k] = Object.assign({}, S[k] || {}, { tint: body });
    S.wingSkin = Object.assign({}, S.wingSkin || {}, { tint: wing });
  }
  return s;
}
// THE CUSTOMISED SPEC: the design's file + every chosen value's rows + the registration. opts already filled
// (procureOpts). An ordinary spec: the garage loads it as it loads any build.
function procureSpec(modelId, opts, fileSpec) {
  const M = PROCURE_MODELS[modelId], design = procureDesignOf(modelId, opts);
  let s = procureBaseSpec(design, fileSpec);
  for (const r of Object.keys(M.opts)) {
    if (r === 'gear') { const v = M.opts.gear.vals[opts.gear]; if (v) s = prWrite(s, r, v); continue; }
    const v = M.opts[r].vals[opts[r]];
    if (v && opts[r] !== M.opts[r].def) s = prWrite(s, r, v);
  }
  s.meta = Object.assign({}, s.meta || {}, { name: procureText(M.name) });
  if (opts.reg) s.meta.reg = opts.reg;
  return s;
}

// ---- THE CERTIFICATE AND ITS FINGERPRINT ---------------------------------------------------------------------
// a CONTRACT_DESIGNS-shaped row: the design's numbers + every non-default value's measured effect
function procureCert(modelId, opts) {
  const M = PROCURE_MODELS[modelId], design = procureDesignOf(modelId, opts), D = CONTRACT_DESIGNS[design];
  if (!M || !D) return null;
  const c = prClone(D);
  let n = 0;
  for (const r of Object.keys(M.opts)) {
    if (M.opts[r].cosmetic || prSwitch(M, r) || opts[r] === M.opts[r].def) continue;
    const e = ((M.opts[r].vals[opts[r]] || {}).eff || {})[design];
    if (!e) continue;
    n++;
    // the masses, the cost, the speed and the tank add; the take-off run and the range COMPOUND (a longer tank on
    // a thirstier engine): each value's ratio to the design's own, multiplied
    c.cost += e.cost || 0; c.emptyKg += e.emptyKg || 0; c.massKg += e.massKg || 0; c.toM *= 1 + (e.toM || 0) / D.toM;
    c.cruiseKmh += e.cruiseKmh || 0; c.rangeKm *= 1 + (e.rangeKm || 0) / D.rangeKm; c.tankL = +((c.tankL || 0) + (e.tankL || 0)).toFixed(1); c.seats += e.seats || 0;
  }
  c.toM = Math.round(c.toM); c.rangeKm = Math.round(c.rangeKm);
  c.id = design; c.label = procureText(M.name); c.model = modelId; c.exact = n <= 1;
  return c;
}
function prCanon(v) {
  if (v === null || typeof v !== 'object') return JSON.stringify(v === undefined ? null : v);
  if (Array.isArray(v)) return '[' + v.map(prCanon).join(',') + ']';
  const ks = Object.keys(v).filter(k => v[k] !== undefined).sort();
  return '{' + ks.map(k => JSON.stringify(k) + ':' + prCanon(v[k])).join(',') + '}';
}
// G3780 CERT-RULE (the user 26 Oct: "R1-R6 yes"; CERT-REVIEW M3): the factory certificate is signed with the bench's
// MAJOR fingerprint - ONE list (66b_cert_rule.js certMajor: no version tag, no minor or measured row), so a game update,
// a passenger, a GPS or the cabin's light switches never make a bought aeroplane MODIFIED or bill it again (the
// PROCURE_STATE_ROWS copy below had drifted from the bench's: the G3449 switches billed). The old `p1` hash stays only
// to recognise an airframe signed under it (procureP1Matches).
function procureFp(spec) {
  if (!spec || typeof spec !== 'object') return null;
  const M = (typeof certMajor === 'function') ? certMajor(spec) : null;
  return M ? M.fp : procureFpP1(spec);
}
function procureFpP1(spec, sv, pv) {
  if (!spec || typeof spec !== 'object') return null;
  const c = prClone(spec);
  for (const k of PROCURE_COSMETIC.concat(PROCURE_READOUTS)) delete c[k];
  if (c.energy && typeof c.energy === 'object') {
    for (const k of PROCURE_LOOK.energy) delete c.energy[k];
    for (const v of (c.energy.vessels || [])) if (v && typeof v === 'object') for (const k of PROCURE_LOOK.vessel) delete v[k];
  }
  if (c.systems && typeof c.systems === 'object') for (const k of PROCURE_LOOK.systems) delete c.systems[k];
  if (c.cage && typeof c.cage === 'object') for (const k of Object.keys(c.cage)) if (PROCURE_STATE_ROWS.test(k)) delete c.cage[k];
  // G2820: a STOL record at "every device off" (null) is the absent key (bench.js's rule)
  if (Array.isArray(c.wings)) for (const w of c.wings) if (w && typeof w === 'object') { if (w.stol == null) delete w.stol; if (w.tipShape == null) delete w.tipShape; }   // (HULL-B26: the tip's own shape, null = the kind's - as stol)
  // PHYSICS-AUDIT step 2 (2026-11-22): the join STATES the flying wires' section and the tail's bracing in both states
  // (A3: null when the row is back at its default, so the garage's merge takes it off). A null is the absent key every
  // build before the rows carried - it hashes as absent, so no certificate is withdrawn for a row nobody touched
  // (found red: GATE BENCH, "the load door still builds the body that was stamped" on the shipped Rufus)
  if (c.bracing && typeof c.bracing === 'object' && c.bracing.wireSection == null) delete c.bracing.wireSection;
  if (c.tail && typeof c.tail === 'object' && c.tail.brace == null) delete c.tail.brace;
  if (c.cage && typeof genStolCageOff === 'function') c.cage = genStolCageOff(c.cage);   // G2827: the rows at "off" are absent
  if (sv == null) sv = typeof GEN_SPEC_V !== 'undefined' ? GEN_SPEC_V : 0;
  if (pv == null) pv = typeof PHYSICS_V !== 'undefined' ? PHYSICS_V : 0;
  const tag = 'p1|v' + sv + '|p' + pv + '|';
  return ('0000000' + contractHash(tag + prCanon(c)).toString(16)).slice(-8);
}
// M3: was `h` this same spec's p1 signature under ANY version the game ever had? (then the airframe never changed)
function procureP1Matches(spec, h) {
  if (!spec || !h) return false;
  const SV = Math.max(10, typeof GEN_SPEC_V !== 'undefined' ? GEN_SPEC_V : 0), PV = Math.max(6, typeof PHYSICS_V !== 'undefined' ? PHYSICS_V : 0);
  // G3780 CERT-POD: the pod is a bolt-on outside the certificate - an airframe signed before its pod was fitted is the same
  const bodies = [spec];
  if (spec.pod !== undefined) { const np = prClone(spec); delete np.pod; bodies.push(np); }
  for (const b of bodies) for (let sv = 0; sv <= SV; sv++) for (let pv = 0; pv <= PV; pv++) if (procureFpP1(b, sv, pv) === h) return true;
  return false;
}
// a ledger (buildGen's parts.ledger) as the airframe row keeps it: { key: [mass kg 0.01, cost 1] }
function procureLedgerOf(L) {
  const out = {};
  for (const k of Object.keys(L || {}).sort()) if (L[k] && typeof L[k] === 'object') out[k] = [Math.round((+L[k].mass || 0) * 100) / 100, Math.round(+L[k].cost || 0)];
  return out;
}
// dm11: an edit is billed at BUILD price - every ledger line the edit rebuilt (its mass or its cost moved, or it
// is new) at its own new build price; a line removed bills nothing -> { cost, lines: [{ k, cost }] }
function procureEditBill(L0, L1) {
  const a = L0 || {}, b = L1 || {}, lines = [];
  for (const k of Object.keys(b).sort()) {
    const o = a[k], n = b[k];
    if (!o || Math.abs(o[0] - n[0]) > 0.05 || Math.abs(o[1] - n[1]) > 1) lines.push({ k, cost: n[1] });
  }
  return { cost: lines.reduce((s, l) => s + l.cost, 0), lines };
}

// ---- THE PRICES (ECONOMY's book; the stub until it lands) ---------------------------------------------------
// procureEconStub(kind, item): 'model' { model, design, cost } -> the stock model (the ledger x the margin);
// 'option' { model, row, value, design, cost } -> the value's ledger delta x the margin (a credit when cheaper);
// 'delivery' { to: 'main' | 'side', km } ; 'build' { cost } (a design materialised: the ledger, no margin);
// 'used' { catalogue, condition } -> catalogue x condition; 'edit' { cost } -> the dm11 bill
function procureEconStub(kind, item) {
  item = item || {};
  if (kind === 'model') return prR100((+item.cost || 0) * PROCURE_MARGIN);
  if (kind === 'option') return prR100((+item.cost || 0) * PROCURE_MARGIN);
  if (kind === 'delivery') return item.to === 'side' ? prR100((PROCURE_DELIVERY.side + PROCURE_DELIVERY.perKm * (+item.km || 0)) * (typeof econPayScale === 'function' ? econPayScale() : 1)) : PROCURE_DELIVERY.main;
  if (kind === 'build') return prR100(+item.cost || 0);
  if (kind === 'used') return prR100((+item.catalogue || 0) * (+item.condition || 0));
  if (kind === 'edit') return Math.round(+item.cost || 0);
  return NaN;
}
// THE DOOR: ECONOMY's econPrice when it exists (same signature), else the stub - asked at call time
function procureEcon(kind, item) {
  if (typeof econPrice === 'function') { const v = econPrice(kind, item); if (typeof v === 'number' && isFinite(v)) return v; }
  return procureEconStub(kind, item);
}
const procureEconSource = () => (typeof econPrice === 'function' ? 'econPrice' : 'stub');
// the price sheet of a model + options -> { total, lines: [{ row, value, price }], design }
function procurePrice(modelId, opts) {
  const M = PROCURE_MODELS[modelId], design = procureDesignOf(modelId, opts), D = CONTRACT_DESIGNS[design];
  const lines = [{ row: 'model', value: modelId, price: procureEcon('model', { model: modelId, design, cost: D.cost }) }];
  for (const r of Object.keys(M.opts)) {
    if (M.opts[r].cosmetic || prSwitch(M, r) || opts[r] === M.opts[r].def) continue;
    const e = ((M.opts[r].vals[opts[r]] || {}).eff || {})[design];
    if (e) lines.push({ row: r, value: opts[r], price: procureEcon('option', { model: modelId, row: r, value: opts[r], design, cost: e.cost || 0 }) });
  }
  return { total: lines.reduce((s, l) => s + l.price, 0), lines, design };
}
// the words of an option value (the sheet's labels)
function procureOptWord(modelId, row, val) {
  const M = PROCURE_MODELS[modelId], v = M && M.opts[row] && M.opts[row].vals[val];
  if (!v) return '';
  if (row === 'engine') {
    const E = PROCURE_ENGINES[v.eng], R = (typeof POWERPLANTS !== 'undefined' && POWERPLANTS[E.type]) || null;
    const kw = R ? R.engine.powerW / 1000 : 0;
    return procureText('opt.engine.v', { n: Math.round(kw), k: Math.round(kw * 1.341), c: procureText(R && R.engine.cooling === 'liquid' ? 'opt.cool.liquid' : 'opt.cool.air') });
  }
  if (row === 'seats') return val === '3' ? procureText('opt.seats.3') : procureText('opt.seats.n', { n: val });
  return procureText('opt.' + row + '.' + val);
}
// THE SHEET a screen draws: rows with every value offered on the chosen design (its word, its price, chosen?)
function procureSheet(modelId, opts) {
  const F = procureOpts(modelId, opts);
  if (!F.opts) return null;
  const M = PROCURE_MODELS[modelId], o = F.opts, design = procureDesignOf(modelId, o);
  const rows = Object.keys(M.opts).map(r => ({
    row: r, word: procureText('opt.' + r), cosmetic: !!M.opts[r].cosmetic,
    vals: Object.keys(M.opts[r].vals).filter(v => r === 'gear' || prOffered(M, r, v, design)).map(v => {
      const e = ((M.opts[r].vals[v] || {}).eff || {})[design];
      const price = (M.opts[r].cosmetic || prSwitch(M, r) || v === M.opts[r].def || !e) ? 0 : procureEcon('option', { model: modelId, row: r, value: v, design, cost: e.cost || 0 });
      return { val: v, word: procureOptWord(modelId, r, v), price, on: o[r] === v };
    }),
  }));
  return { model: modelId, maker: M.maker, name: procureText(M.name), line: procureText(M.line), makerName: procureText(PROCURE_MAKERS[M.maker].name),
           design, opts: o, rows, price: procurePrice(modelId, o), cert: procureCert(modelId, o), why: F.why };
}

// ---- THE DRAWING BOARD (§5.4, G-DESIGN) ---------------------------------------------------------------------
// designs: every saved slot (the library; free, shared); airframes: the career's rows over the fleet ledger.
// -> { designs: [{ name, airframe: bool }], airframes: [{ slot, design?, model?, factory, modified, from }] }
function procureBoard(doc, slotNames) {
  const names = Array.from(new Set(slotNames || [])).sort();
  const c = doc && doc.career, af = (c && c.airframes) || {};
  const career = !!c;
  // the sandbox: every slot is both a design and an airframe (today's game)
  const isAf = n => (career ? !!af[n] : !!(doc && doc.fleet && doc.fleet[n]));
  return {
    mode: career ? 'career' : 'sandbox',
    designs: names.map(n => ({ name: n, airframe: isAf(n) })),
    airframes: Object.keys(career ? af : ((doc && doc.fleet) || {})).sort().map(n => {
      const A = af[n] || {};
      return { slot: n, design: A.design || null, model: A.model || null, factory: !!A.factory, modified: !!A.modified, from: A.from || (career ? null : 'slot') };
    }),
  };
}
// a fleet row for a new airframe at a base: inside a hangar of yours there if one has a slot and the floor (the
// hangar asked for first), else tied down (playerArrive's own rule and words)
function prStation(d, slot, aero, opts) {
  d.fleet[slot] = { hangar: null, aero };
  if (opts && opts.foot) d.fleet[slot].foot = parkFoot(opts.foot);
  const r = playerArrive(d, slot, aero, { prefer: opts && opts.hangar, foots: opts && opts.foot ? { [slot]: opts.foot } : null });
  const e = r.doc.fleet[slot];
  if (e && !e.hangar && typeof e.outSince !== 'number') e.outSince = Math.round(r.doc.clock || 0);
  return r;
}
const prSlotFree = (doc, slotNames, slot) => !!slot && !(doc.fleet && doc.fleet[slot]) && !(slotNames || []).includes(slot);
// "BUILD THIS DESIGN": a design (a slot of the library) materialised as an airframe in the main hangar's base.
// o: { cost (the design's ledger, genShakedown.cost, measured by the page), ledger?, fp?, hangar? } -> { ok, doc, price }
function procureBuildDesign(doc, slot, o) {
  o = o || {};
  if (!doc || !doc.career) return prNo(doc, 'the sandbox builds nothing: every saved design is already an aeroplane');
  if (doc.career.airframes[slot]) return prNo(doc, slot + ' is an airframe already');
  if (!(o.cost > 0)) return prNo(doc, 'the design\'s ledger is not read yet: open it in the garage');
  const price = procureEcon('build', { cost: o.cost, slot });
  if (doc.wallet < price) return prNo(doc, 'the wallet holds ' + Math.round(doc.wallet) + ', building it costs ' + price);
  const home = doc.sheds[PREM_MAIN] ? doc.sheds[PREM_MAIN].base : PREM_MAIN;
  const d = prClone(doc);
  let r = { doc: d };
  if (!d.fleet[slot]) r = prStation(d, slot, home, { hangar: o.hangar || PREM_MAIN, foot: o.foot });
  const D2 = r.doc;
  D2.career.airframes[slot] = { from: 'board', design: null, model: null, factory: false, modified: false, fp: o.fp || null,
                                ledger: o.ledger || null, price, at: Math.round(D2.clock || 0) };
  playerCharge(D2, price, 'build', slot);
  return { ok: true, doc: D2, price, why: '' };
}
// "SAVE AS DESIGN": an airframe's spec filed under a new slot name (free; the page writes the slot). The airframe
// row is untouched; the career's new slot is a DESIGN (no airframes row: the page's lift stations it nowhere ->
// procureDesignRows keeps it off the fleet). -> { ok, name, envelope }
function procureSaveDesign(doc, slot, spec, name, slotNames) {
  if (!spec) return { ok: false, why: 'no spec for ' + slot };
  const n = String(name || '').trim();
  if (!n) return { ok: false, why: 'a design needs a name' };
  if ((slotNames || []).includes(n)) return { ok: false, why: n + ' is a design already' };
  const s = prClone(spec);
  s.meta = Object.assign({}, s.meta || {}, { name: n });
  return { ok: true, name: n, why: '', envelope: procureEnvelope(n, s, { design: true, of: slot }) };
}
// the career's fleet ledger holds airframes only: a slot that is a design (no airframes row) is not an aeroplane
// that stands anywhere. -> the slot names the page's lift should treat as airframes (the sandbox: all of them)
function procureAirframeSlots(doc, slotNames) {
  const names = (slotNames || []).slice().sort();
  if (!doc || !doc.career) return names;
  const af = doc.career.airframes || {};
  return names.filter(n => !!af[n]);
}
// the slot envelope (garage.js `envelope`'s shape) a purchase writes; the log carries the factory record
function procureEnvelope(name, spec, factory) {
  return { what: 'flydiy-build', v: (typeof GEN_SPEC_V === 'number' ? GEN_SPEC_V : null), name, spec,
           plaque: null, log: { built: null, tests: [], flights: [], factory: factory || null } };
}

// ---- BUYING FROM A MAKER ------------------------------------------------------------------------------------
// procureBuyModel(doc, modelId, opts, o) — o: { slot (the new slot's name), slotNames (the shelf), fileSpec (the
// design's build file), hangar (the hangar it is delivered to: the main hangar by default, or a side hangar of
// yours: a delivery fee), ledger (buildGen's of the customised spec, for dm11 later; optional), foot? }
// -> { ok, doc, slot, envelope, price: { total, lines, delivery, voucher }, cert, why }
function procureBuyModel(doc, modelId, opts, o) {
  o = o || {};
  const F = procureOpts(modelId, opts);
  if (!F.ok) return prNo(doc, F.why);
  // G3230 (TECH-MASK): a maker sells what the machine shop can keep - the model with these options at or below the segment
  const stage = typeof techStageOfModel === 'function' && careerTechOf(doc) ? techStageOfModel(modelId, F.opts) : null;
  if (stage != null && stage > careerTechSeg(doc)) return prNo(doc, techWhy(stage) + ': not in your machine shop yet');
  if (!o.fileSpec) return prNo(doc, 'the design\'s build file is not loaded');
  const slot = String(o.slot || '').trim();
  if (!prSlotFree(doc, o.slotNames, slot)) return prNo(doc, slot ? slot + ' is taken: name the aeroplane differently' : 'name the aeroplane');
  const hid = o.hangar || PREM_MAIN, shed = doc.sheds[hid];
  if (!shed) return prNo(doc, 'no hangar ' + hid + ' of yours to deliver to');
  const career = !!(doc.career);
  const opt = F.opts, spec = procureSpec(modelId, opt, o.fileSpec), cert = procureCert(modelId, opt), P = procurePrice(modelId, opt);
  const side = hid !== PREM_MAIN;
  const km = side ? contractKm(shed.base, PREM_MAIN) : 0;
  const delivery = procureEcon('delivery', { to: side ? 'side' : 'main', km: Math.round(km * 10) / 10, hangar: hid });
  // GQ23: the voucher pays for one STOCK model of its design (the maker's Cub): the options and a delivery are paid
  const V = career && doc.career.voucher;
  const stock = Object.keys(PROCURE_MODELS[modelId].opts).every(r => PROCURE_MODELS[modelId].opts[r].cosmetic || opt[r] === PROCURE_MODELS[modelId].opts[r].def);
  const voucher = !!(V && !V.used && V.kind === 'maker' && V.model === P.design && stock);
  const total = (voucher ? 0 : P.total) + delivery;
  if (career && doc.wallet < total) return prNo(doc, 'the wallet holds ' + Math.round(doc.wallet) + ', the ' + procureText(PROCURE_MODELS[modelId].name) + ' costs ' + total);
  const d = prClone(doc);
  const r = prStation(d, slot, shed.base, { hangar: hid, foot: o.foot });
  const D2 = r.doc;
  const fp = procureFp(spec);
  const row = { from: 'maker', maker: PROCURE_MODELS[modelId].maker, model: modelId, design: P.design, opts: prClone(opt), fp,
                cert: prClone(cert), factory: true, modified: false, price: total, at: Math.round(D2.clock || 0),
                ledger: o.ledger ? procureLedgerOf(o.ledger) : null,
                // PRICE-CAL: what it cost, and its ledger (a delivery and a sale read them): a maker's is new, age 0
                paid: total, cost: o.ledger ? econLedgerCost(o.ledger) : (CONTRACT_DESIGNS[P.design] ? Math.round(CONTRACT_DESIGNS[P.design].cost) : 0) };
  if (career) {
    D2.career.airframes[slot] = row;
    if (voucher) D2.career.voucher = Object.assign({}, D2.career.voucher, { used: true, slot });
  }
  playerCharge(D2, total, 'buy', slot);
  return { ok: true, doc: D2, slot, kind: r.kind, hangar: r.hangar || null, envelope: procureEnvelope(slot, spec, row), cert,
           price: { total, lines: P.lines, delivery, voucher }, why: '' };
}

// ---- THE USED MARKET (§5.3) ---------------------------------------------------------------------------------
// the listing's place: an aerodrome it can FLY FROM on its own certificate (CONTRACT-MODEL's gear and strip rules:
// contractCanDo on a take-off from there, the extra kilos counted)
function procureUsedCert(L) {
  const c = procureCert(L.model, L.opts);
  if (!c) return null;
  const x = L.kg || 0, w0 = c.massKg;
  c.emptyKg += x; c.massKg += x; c.toM = Math.round(c.toM * ((w0 + x) / w0) * ((w0 + x) / w0));
  c.exact = c.exact && !x;
  return c;
}
const procureFlyableAt = (cert, aero) => !!cert && contractCanDo(cert, [{ do: 'land', to: aero }]).ok;
const procureUsedEpoch = done => Math.floor(Math.max(0, done || 0) / PROCURE_USED_EVERY);
const PROCURE_REPAIRS = ['none', 'none', 'gear', 'prop', 'wing', 'skin'];
// one listing: f(seed, epoch, i) and nothing else
function procureUsedListing(seed, epoch, i) {
  const id = 'used:' + epoch + ':' + i;
  const rng = contractRng(String(seed) + '|' + id);
  const pick = a => a[Math.floor(rng() * a.length) % a.length];
  const models = procureModelIds();
  const model = pick(models), M = PROCURE_MODELS[model];
  const o = procureDefaults(model);
  if (M.opts.gear) o.gear = pick(Object.keys(M.opts.gear.vals));
  const design = procureDesignOf(model, o);
  // the engine and the tank as the first owner chose them (any value offered on its design)
  for (const r of ['engine', 'tank']) if (M.opts[r]) o[r] = pick(Object.keys(M.opts[r].vals).filter(v => prOffered(M, r, v, design)));
  // PRICE-CAL: THE AGE (whole years, ECON_BOOK.age.listAges): the price's term (econAgeFactor), and what comes with it
  // ITS OWN STREAM: the listing's draws (model, options, panel, registration, where it stands) are the ones they were -
  // an age drawn from the listing's stream shifted every pick after it, and the world stood other aeroplanes on its
  // aprons (GATE FRAMECOST's stand: +131 draws)
  const AG = ECON_BOOK.age, rngA = contractRng(String(seed) + '|' + id + '|age');
  const age = Math.round(AG.listAges[0] + rngA() * (AG.listAges[1] - AG.listAges[0]));
  // an older panel: one tier below the factory's, where the sheet has one - likelier the older the aeroplane
  const AV = M.opts.avionics, tiers = ['minimal', 'basic', 'ifr'];
  let older = false;
  if (AV && rng() < Math.min(0.9, age * AG.olderPerYear)) {
    const cur = AV.vals[o.avionics].fit, ix = tiers.indexOf(cur || 'ifr');
    const down = tiers.slice(0, Math.max(0, ix)).reverse().find(t => Object.keys(AV.vals).some(v => AV.vals[v].fit === t && prOffered(M, 'avionics', v, design)));
    if (down) { o.avionics = Object.keys(AV.vals).find(v => AV.vals[v].fit === down); older = true; }
  }
  o.finish = pick(Object.keys(PROCURE_FINISH));
  const L3 = 'ABCDEFGHJKLMNPRSTUVWXYZ';
  o.reg = 'N' + (100 + Math.floor(rng() * 900)) + L3[Math.floor(rng() * L3.length)] + L3[Math.floor(rng() * L3.length)];
  // the engine's hours since its last overhaul: the years at a club's rate, short of the next overhaul
  const hpy = AG.hoursPerYear[0] + rng() * (AG.hoursPerYear[1] - AG.hoursPerYear[0]);   // (the old hours' draw, in its place)
  const hours = 50 * Math.round(Math.max(150, Math.min(2950, (age * hpy) % 2000 + 150)) / 50);
  const repair = pick(PROCURE_REPAIRS);
  // the kilos of equipment fitted over the years (a real spec row: the cargo it carries)
  const kg = Math.round(Math.min(AG.kgMax, AG.kgPerYear * age * (0.5 + rng())));     // (the old kilos' draw, in its place)
  const seller = Math.floor(rng() * 6);
  // condition (over the NEW price): the age curve at zero days is 1 / (1 + newBonus) = 0.8, then falling; less a repair,
  // an older panel and the kilos, held to PROCURE_COND
  let cond = econAgeFactor(age) / (1 + ECON_BOOK.newBonus) - (repair !== 'none' ? 0.08 : 0) - (older ? 0.03 : 0) - 0.04 * kg / 15;
  cond = Math.round(Math.max(PROCURE_COND[0], Math.min(PROCURE_COND[1], cond)) * 100) / 100;
  const built = (+String(CAREER_DAY0.date).slice(0, 4) || 2026) - age;
  const L = { id, model, design, opts: o, age, built, hours, repair, older, kg, seller: 'used.seller.' + seller, condition: cond };
  // where it stands: an aerodrome it can fly from, drawn in the listing's own order
  const cert = procureUsedCert(L);
  const fields = Object.keys(CONTRACT_FIELDS).sort();
  const can = fields.filter(f => procureFlyableAt(cert, f));
  if (!can.length) return null;
  L.aero = can[Math.floor(rng() * can.length) % can.length];
  const cat = procurePrice(model, o).total;
  L.catalogue = cat;
  L.price = procureEcon('used', { catalogue: cat, condition: cond, model, id });
  return L;
}
// the listings on offer: the epoch's draws (at most PROCURE_USED_MAX, 3 or 4 of them), the ones sold gone
function procureMarket(seed, done, sold) {
  const epoch = procureUsedEpoch(done);
  const n = 3 + (contractHash(String(seed) + '|used|' + epoch) % 2);
  const out = [];
  for (let i = 0; i < Math.min(PROCURE_USED_MAX, n); i++) {
    const L = procureUsedListing(seed, epoch, i);
    if (L && !(sold || []).includes(L.id)) out.push(L);
  }
  return out;
}
const procureUsedById = (seed, id) => { const m = /^used:(\d+):(\d+)$/.exec(id || ''); return m ? procureUsedListing(seed, +m[1], +m[2]) : null; };
// the market of a document: the career's seed and completed count; the sandbox's own seed ('sandbox', epoch 0).
// (G2742 STORY-PAGE) A story's occasions first (79_story.js storyOccasionListings: authored, one-time; none without a story)
// (G3230 TECH-MASK) A career with a machine shop sees the listings at or below its segment; an occasion (the story's
// three: `occasion: true`) may stand one above (79b_tech.js techListingOk). No machine shop: every listing, as before
function procureMarketOf(doc) {
  const c = doc && doc.career;
  const occ = (c && c.story && typeof storyOccasionListings === 'function') ? storyOccasionListings(doc) : [];
  const all = occ.concat(procureMarket(c ? c.seed : 'sandbox', c ? c.contracts.done.length : 0, procureSold(doc)));
  return typeof techListingOk === 'function' ? all.filter(L => techListingOk(doc, L)) : all;
}
function procureSold(doc) {
  const m = doc && ((doc.career && doc.career.market) || doc.market);
  return (m && Array.isArray(m.sold)) ? m.sold : [];
}
// the listing's words: its title, its facts, its seller
function procureUsedWords(L) {
  const M = PROCURE_MODELS[L.model];
  return {
    title: procureText('used.title', { m: procureText(M.name), h: L.hours }),
    facts: (L.age ? [procureText('used.built', { y: L.built, a: L.age })] : [])
      .concat((() => { if (!L.age || typeof genAgingOf !== 'function') return [];
        const G = genAgingOf({ aging: { years: L.age, engineHours: L.hours } });
        return [procureText('used.aged', { p: Math.round(100 * G.powerK), d: Math.round(100 * (G.dragK - 1)) })]; })())
      .concat([procureText('used.hours', { h: L.hours }), procureText('used.repair.' + L.repair)])
      .concat(L.older ? [procureText('used.older')] : []).concat(L.kg ? [procureText('used.kg', { k: L.kg })] : []),
    seller: procureText(L.seller),
    where: procureText('used.where', { a: CONTRACT_FIELDS[L.aero] ? CONTRACT_FIELDS[L.aero].name : fieldName(L.aero) }),
  };
}
// the listing's spec: the model's, with its kilos carried (cargo.kg: fixed equipment, aboard on every flight)
function procureUsedSpec(L, fileSpec) {
  const s = procureSpec(L.model, L.opts, fileSpec);
  if (L.kg) s.cargo = Object.assign({}, s.cargo || { len: 0, kg: 0 }, { kg: ((s.cargo && +s.cargo.kg) || 0) + L.kg });
  // PRICE-CAL step 2: AGE COSTS PERFORMANCE - its years and its engine's hours since overhaul (60_ GEN_AGING: power, drag)
  if (L.age > 0) s.aging = { years: L.age, engineHours: L.hours || 0 };
  // PRICE-CAL: it LOOKS its age - the weathering the parked fleet already wears (71_ playerWearSpec, visual only: the
  // finish is cosmetic, outside the certificate's fingerprint)
  if (L.age > 0 && typeof playerWearSpec === 'function') return playerWearSpec(s, Math.min(1, L.age / ECON_BOOK.age.weatherAt));
  return s;
}
// BUY IT WHERE IT STANDS: an airframe stationed at the listing's aerodrome (in a hangar of yours there if one has
// room, else tied down; 'away' where you hold nothing), the listing gone from the market.
// o: { slot, slotNames, fileSpec, ledger?, foot? } -> { ok, doc, slot, kind, envelope, price, why }
function procureBuyUsed(doc, listingId, o) {
  o = o || {};
  const seed = doc && doc.career ? doc.career.seed : 'sandbox';
  const L = procureMarketOf(doc).find(x => x.id === listingId);
  if (!L) return prNo(doc, listingId + ' is not for sale (sold, or the market has moved on)');
  if (!o.fileSpec) return prNo(doc, 'the design\'s build file is not loaded');
  const slot = String(o.slot || '').trim();
  if (!prSlotFree(doc, o.slotNames, slot)) return prNo(doc, slot ? slot + ' is taken: name the aeroplane differently' : 'name the aeroplane');
  const career = !!doc.career;
  if (career && doc.wallet < L.price) return prNo(doc, 'the wallet holds ' + Math.round(doc.wallet) + ', the seller asks ' + L.price);
  const spec = procureUsedSpec(L, o.fileSpec), cert = procureUsedCert(L);
  const d = prClone(doc);
  const r = prStation(d, slot, L.aero, { foot: o.foot });
  const D2 = r.doc;
  const row = { from: 'used', listing: L.id, seed, model: L.model, maker: PROCURE_MODELS[L.model].maker, design: L.design, opts: prClone(L.opts),
                fp: procureFp(spec), cert: prClone(cert), factory: true, modified: false, price: L.price, at: Math.round(D2.clock || 0),
                hours: L.hours, repair: L.repair, kg: L.kg, ledger: o.ledger ? procureLedgerOf(o.ledger) : null,
                // PRICE-CAL: what the sale reads (76_economy econSaleValue) - what was paid, its age, its new value, its repairs
                paid: L.price, age: L.age || 0, built: L.built || null, v0: L.catalogue || null, repairs: L.repair && L.repair !== 'none' ? 1 : 0,
                cost: o.ledger ? econLedgerCost(o.ledger) : (CONTRACT_DESIGNS[L.design] ? Math.round(CONTRACT_DESIGNS[L.design].cost) : 0),
                // WEAR-PRICE: its age runs on the career's clock from the listing's (76_economy econAgingNow)
                aging: L.age > 0 ? { years: L.age, engineHours: L.hours || 0, care: 'normal', at: Math.round(D2.clock || 0), fl: 0 } : null };
  const mk = career ? (D2.career.market = D2.career.market || { used: [], seen: 0 }) : (D2.market = D2.market || {});
  mk.sold = (Array.isArray(mk.sold) ? mk.sold : []).concat([L.id]);
  if (career) D2.career.airframes[slot] = row;
  playerCharge(D2, L.price, 'buy', slot);
  return { ok: true, doc: D2, slot, kind: r.kind, aero: L.aero, envelope: procureEnvelope(slot, spec, row), cert, price: L.price, why: '' };
}

// ---- SIGNED ON THE AEROPLANE THE GARAGE BUILDS --------------------------------------------------------------------
// The validated build FILES are not the editor's fixpoint: the garage's join re-measures their rows when it first
// builds them, and on the heavier builds it keeps settling for a few seconds (measured on the page, G2280: the C172's
// cabin box and seat stations, the twin's drawn engine stations and the floats' station move after the load door). So
// the factory certificate is signed on the aeroplane AS THE GARAGE BUILDS IT: PROVISIONALLY while it settles (the page
// re-signs until the build is stable or the player first touches an input), then FINAL, once. A final signature is
// never moved again; every later save is held to it. opts.provisional -> the signature stays open. -> { ok, doc, why }
function procureAnchor(doc, slot, spec, opts) {
  const A = doc && doc.career && doc.career.airframes && doc.career.airframes[slot];
  if (!A || !A.factory || A.anchored) return { ok: true, doc, why: A ? (A.anchored ? 'signed already' : 'not factory-certified') : 'not an airframe of the career' };
  const fp = procureFp(spec), fin = !(opts && opts.provisional);
  if (fp === A.fp && !fin) return { ok: true, doc, why: 'unchanged' };
  const d = prClone(doc), R = d.career.airframes[slot];
  if (!R.fpFile) R.fpFile = R.fp;
  R.fp = fp;
  if (fin) R.anchored = true;
  return { ok: true, doc: d, why: '' };
}

// ---- MODIFIED (GQ2): the full editor is allowed; the certificate goes, the change is billed -----------------------
// The page calls this on every SAVE of a slot (garage.js -> app.js playerSlotsChanged) with the saved spec and the
// ledger it measured (buildGen). An airframe whose spec no longer carries its certificate's fingerprint is MODIFIED:
// `factory` false, the certificate withdrawn (kept, struck, with the reason), the change billed (dm11) once; a save
// that only repainted it (the fingerprint unmoved) changes nothing. -> { ok, doc, modified, bill, why }
// G3465 / G3780 (BELLY-POD-2; the user 27 Oct: "Belly pod should indeed be excluded from certificates"): THE POD IS A
// BOLT-ON OUTSIDE THE CERTIFICATE. Fitting, resizing or removing it never withdraws, re-checks or re-stamps one: the
// certificate's rule below (procureOnSaveCert - the cert rule's own, unchanged) is handed the aeroplane WITHOUT its pod
// and the ledger without the pod's line (the cert rule's procureFp leaves the pod out too - claude/ready/cert-pod;
// stripping it here keeps that true on any base). The pod is billed as ITS OWN LEDGER LINE (60d: the moulding, the
// fittings, the hatch), on every airframe alike: a save whose pod costs more than was paid for a pod before
// (`podPaid`) pays the difference ('upgrade'); a smaller or removed pod refunds nothing; a pod fitted again is paid
// again. (A pod billed before this rule sits in the airframe's ledger: that line counts as paid.) -> { ok, doc,
// modified, bill, why }, the pod's line joined to the certificate side's bill
function procureOnSave(doc, slot, spec, ledger) {
  const A0 = doc && doc.career && doc.career.airframes && doc.career.airframes[slot];
  if (!A0) return procureOnSaveCert(doc, slot, spec, ledger);
  const podNow = ledger && ledger.pod ? Math.round(+ledger.pod.cost || 0) : 0;
  const paid = A0.podPaid != null ? A0.podPaid : (A0.ledger && A0.ledger.pod ? Math.round(+A0.ledger.pod[1] || 0) : 0);
  let d0 = doc, podBill = null;
  if (podNow !== paid || (A0.ledger && A0.ledger.pod)) {
    d0 = prClone(doc);
    const R = d0.career.airframes[slot], cost = Math.max(0, podNow - paid);
    R.podPaid = podNow;
    if (R.ledger && R.ledger.pod) delete R.ledger.pod;        // (the certificate side's ledger never carries the pod)
    if (cost > 0) { playerCharge(d0, cost, 'upgrade', slot); podBill = { cost, lines: [{ k: 'pod', cost }] }; }
  }
  const specC = spec && typeof spec === 'object' ? Object.assign({}, spec, { pod: undefined }) : spec;
  let ledgerC = ledger;
  if (ledger && ledger.pod) { ledgerC = Object.assign({}, ledger); delete ledgerC.pod; }
  const r = procureOnSaveCert(d0, slot, specC, ledgerC);
  if (!podBill) return r;
  const b = r.bill;
  return Object.assign({}, r, { bill: b ? { cost: (b.cost || 0) + podBill.cost, lines: (b.lines || []).concat(podBill.lines) } : podBill });
}
function procureOnSaveCert(doc, slot, spec, ledger) {
  const c = doc && doc.career, A = c && c.airframes && c.airframes[slot];
  if (!A) return { ok: true, doc, modified: false, bill: null, why: 'not an airframe of the career' };
  const fp = procureFp(spec);
  // a save while the signature is still open (the garage settling, no input touched yet) is the aeroplane the garage
  // built: it signs, it does not withdraw
  if (A.factory && !A.anchored) return Object.assign(procureAnchor(doc, slot, spec), { modified: false, bill: null, why: 'signed on the garage\'s aeroplane' });
  if (!A.fp || fp === A.fp) return { ok: true, doc, modified: !!A.modified, bill: null, why: A.fp ? 'the same aeroplane (a repaint is not a change)' : 'no certificate to withdraw' };
  // TIP-ROW (WS-274): SIGNED WITH A TIP ROW WIDER THAN ITS ROOT, SAVED WITH IT WRITTEN BACK TO THE ROOT (or the other way): the
  // same wing flies (66b certTipKeys) - re-signed, nothing withdrawn, nothing billed
  if (typeof certTipKeys === 'function' && certTipKeys(spec).has(A.fp)) {
    const d = prClone(doc), R = d.career.airframes[slot];
    R.fp = fp;
    return { ok: true, doc: d, modified: !!R.modified, bill: null, why: 're-signed: the tip row as the wing flies it (WS-274)' };
  }
  // WEAR-PRICE M4: SIGNED WHILE THE AGE HASHED (a used airframe bought PRICE-CAL step 2 -> WEAR-PRICE: its spec carried
  // the listing's `aging`, and the structure group hashed it). The same aeroplane if the old rule, on this spec with the
  // listing's age and some listing's hours (50 h steps, 150-2 950: 76_ procureUsedListing), gives the stored fingerprint:
  // re-signed, nothing withdrawn, nothing billed; a bench signature on that fingerprint follows it
  if (A.age > 0 && typeof certMajorOf === 'function' && typeof certStrip === 'function') {
    const base = Object.assign({}, spec);
    let hit = false;
    for (let h = 150; h <= 2950 && !hit; h += 50) {
      base.aging = { years: A.age, engineHours: h };
      const M = certMajorOf(certStrip(base, { condition: true }));
      hit = !!M && M.fp === A.fp;
    }
    if (hit) {
      const d = prClone(doc), R = d.career.airframes[slot];
      if (R.sign && R.sign.fp === R.fp) R.sign.fp = fp;
      R.fp = fp;
      return { ok: true, doc: d, modified: !!R.modified, bill: null, why: 're-signed: the age is outside the certificate now (WEAR-PRICE)' };
    }
  }
  // G3780 M3: SIGNED UNDER THE OLD HASH, THE SAME AEROPLANE: re-signed with the major fingerprint, nothing withdrawn,
  // nothing billed - and an airframe an earlier update alone had made MODIFIED (its file's own p1 under another
  // version) gets its maker's certificate back (that bill was nothing: an update moves no ledger row)
  if (A.fps !== 'p2' && procureP1Matches(spec, A.fp)) {
    const d = prClone(doc), R = d.career.airframes[slot];
    R.fp = fp; R.fps = 'p2';
    return { ok: true, doc: d, modified: !!R.modified, bill: null, why: 're-signed under the certificate rule (G3780)' };
  }
  if (A.modified && !A.factory && A.withdrawn && A.withdrawn.cert && A.fps !== 'p2' && A.fpFile && procureP1Matches(spec, A.fpFile)) {
    const d = prClone(doc), R = d.career.airframes[slot];
    R.factory = true; R.modified = false; R.cert = R.withdrawn.cert; delete R.withdrawn; R.fp = fp; R.fps = 'p2';
    return { ok: true, doc: d, modified: false, bill: null, why: "the maker's certificate restored: only a game update had moved it (G3780)" };
  }
  const L1 = ledger ? procureLedgerOf(ledger) : null;
  const B = procureEditBill(A.ledger || null, L1 || A.ledger || null);
  const cost = (A.ledger && L1) ? procureEcon('edit', { cost: B.cost, slot }) : 0;
  const d = prClone(doc), R = d.career.airframes[slot];
  if (R.factory) R.withdrawn = { cert: R.cert, why: 'modified in the editor: the maker\'s certificate is withdrawn', at: Math.round(d.clock || 0) };
  R.factory = false; R.modified = true; R.fp = fp; R.cert = null;
  if (R.sign && R.sign.fp !== fp) delete R.sign;          // CERT-GATES: the bench signed another aeroplane
  if (L1) R.ledger = L1;
  if (cost > 0) playerCharge(d, cost, 'edit', slot);
  return { ok: true, doc: d, modified: true, bill: { cost, lines: B.lines }, why: '' };
}
// ===========================================================================
// FREIGHT (G2340-G2344 FREIGHT-MODEL) — WEIGHT AND VOLUME, FITTED INSIDE THE AIRFRAME.
// futureDesigns/game/FREIGHT-2026-10-07.md §1, §2, §4 (RULED by the user, 7 Oct).
// ===========================================================================
// A LOAD IS ITEMS: { id, kind: crate|box|bag|drum|long|bulk|stretcher, kg, dims: [L, W, H] m, rigid, stack }.
// A contract's goods carry their dims (FREIGHT_GOODS), so "120 kg of crated parts" is two crates; a BULK load is
// split into bags (ruled). An item goes aboard only through a DOOR, in some orientation, and then packs into the
// HOLD beside the others and the occupants.
//
// THE AIRFRAME'S SIDE IS MEASURED, NOT RULED HERE. A FREIGHT CARD (FREIGHT_CARDS, below) is what
// tools/_freight_site.js reads off the airframe's own mesh with the fuel path's machinery: the hold is
// _bay_site.js's inset sections (GEN_BAY_WALL off along the edge normals) swept from the front row's seat pan to
// GEN_BAYS.aftCabin's end, the doors are _cage_gen.js cageDoorEdges' outlines, the seats the join's measured
// stations, the mass and the CERTIFIED CG RANGE the plaque's (designGross, the four corners). GATE FREIGHT
// re-measures every validated build's card from its build file each run and holds this table to it.
//
// THE RULES ARE HERE, AND THEY ARE STATED:
//   the door      an item passes a door if, held at some axis and roll, its slice in the door's plane fits one of
//                 the door's clear rectangles AND, once wholly inside, it fits the hold's section at the door
//                 (the swing-in: a long item goes in at a slant and is laid down inside; straight in is the case
//                 of an axis square to the door). The fuel tank never needed this; freight is all about it.
//   the hold      a placed item is a box that stands inside the inset section at every station it spans, on the
//                 highest floor under it, clear of the seats (an empty seat is geometry the packer works around,
//                 unless the player takes it out: ruled), the occupants and the other items.
//   the limits    FREIGHT_FLOOR kg/m2 under each item (and what is stacked on it), the baggage placard on the
//                 baggage bay, the MTOW and the CERTIFIED CG RANGE. The packer keeps to them when it can and SAYS
//                 when it cannot: a placement out of range is REPORTED, NEVER FORBIDDEN (the spine: the aeroplane
//                 flies what you loaded, and you find out).
//   the packer    first fit, biggest and heaviest first, low, then near the CG the range wants, then the middle.
//                 Deterministic: no clock, no random, a fixed candidate order; a tie goes to the first candidate.
//
// Pure: no DOM, storage, clock or random (GATE FREIGHT scans for each). Reads CONTRACT_DESIGNS / CONTRACT_FIT
// (72_), contractGearOk (73_) where the map's mark asks.
// ===========================================================================

const FREIGHT_V = 1;

// ---- THE ITEMS -----------------------------------------------------------------------------------------------
// what each kind is: rigid (a box keeps its shape), stack (things may go on top), upright (its H stays vertical:
// a full drum is not laid down), flat (its H stays vertical once placed: a stretcher with a patient), split (never
// placed itself: split into bags, the ruling), squeeze (a soft item gives: its dims times this through a door)
const FREIGHT_KINDS = {
  crate:     { rigid: true,  stack: true },
  box:       { rigid: true,  stack: true },
  bag:       { rigid: false, stack: true, squeeze: 0.85 },
  drum:      { rigid: true,  stack: false, upright: true },
  long:      { rigid: true,  stack: true },
  bulk:      { rigid: false, stack: true, split: true, squeeze: 0.85 },
  stretcher: { rigid: true,  stack: false, flat: true },
};
// THE BAG a bulk load is split into: a 25 kg sack (what one person carries from the strip)
const FREIGHT_BAG = { kg: 25, dims: [0.60, 0.40, 0.15] };
// THE GOODS GAIN DIMS (CONTRACT-MODEL's goods words -> what one unit is). `unit` is the most one item weighs; a
// load is split into ceil(kg / unit) items of equal mass. The parts row is the study's own example (120 kg of
// crated parts = 2 crates 0.8 x 0.6 x 0.5 m). The canoe is a FOLDING canoe in its two packs: a rigid canoe is an
// external load (BELLY-POD, later). Supplies are the bulk row: flour, sugar and feed, split into sacks.
const FREIGHT_GOODS = {
  'goods.mail':     { kind: 'bag',   unit: 20, dims: [0.65, 0.40, 0.30] },
  'goods.tools':    { kind: 'box',   unit: 25, dims: [0.60, 0.35, 0.30] },
  'goods.parts':    { kind: 'crate', unit: 60, dims: [0.80, 0.60, 0.50] },
  'goods.samples':  { kind: 'box',   unit: 20, dims: [0.40, 0.30, 0.25] },
  'goods.rods':     { kind: 'long',  unit: 30, dims: [1.50, 0.20, 0.20] },
  'goods.supplies': { kind: 'bulk',  unit: 90, dims: [0.60, 0.40, 0.45] },
  'goods.water':    { kind: 'box',   unit: 15, dims: [0.45, 0.30, 0.30] },
  'goods.gear':     { kind: 'bag',   unit: 15, dims: [0.80, 0.35, 0.30] },
  'goods.kit':      { kind: 'bag',   unit: 20, dims: [0.70, 0.35, 0.35] },
  'goods.canoe':    { kind: 'bag',   unit: 25, dims: [0.95, 0.40, 0.30] },
};
// a load with no goods word (an authored arc's "40 kg"): boxes
const FREIGHT_GENERIC = { kind: 'box', unit: 20, dims: [0.50, 0.40, 0.30] };
// THE MEDEVAC LOAD (§4b, listed, not built): a stretcher with the patient
const FREIGHT_STRETCHER = { id: 'stretcher', kind: 'stretcher', kg: 95, dims: [2.0, 0.6, 0.5] };

// ---- THE LIMITS (stated) ----------------------------------------------------------------------------------
//   floor     kg/m2 under an item (with what is stacked on it): the cabin's floorboards, the baggage bay's
//             lighter floor (the light-aircraft placards' order: ~100 lb/ft2 cabin, ~20 lb/ft2 baggage)
//   seat      an empty seat is its pan (`pan` deep, `panH` high) and its back (`backD` deep, `seatH` high); an
//             occupant is one envelope from the legs (`legs` ahead of the back) to `occH`, `occW` wider than the seat
const FREIGHT_FLOOR = { cabin: 300, baggage: 100 };
const FREIGHT_SEAT = { pan: 0.50, panH: 0.40, backD: 0.12, legs: 0.95, backT: 0.05, seatH: 1.00, occH: 1.30, occW: 0.06 };
const FREIGHT_PACK = { step: 0.05, zStep: 0.025, eps: 1e-6 };

const frR3 = v => Math.round(v * 1000) / 1000;
const frClone = o => JSON.parse(JSON.stringify(o));

// one item, normalised: kind known, kg >= 0, three positive dims, the kind's rigid / stack
function freightItem(it) {
  const K = FREIGHT_KINDS[it && it.kind] ? it.kind : 'box';
  const T = FREIGHT_KINDS[K];
  const d = (Array.isArray(it && it.dims) ? it.dims : []).slice(0, 3).map(v => Math.max(0.01, +v || 0.01));
  while (d.length < 3) d.push(0.3);
  return { id: String((it && it.id) || K), kind: K, kg: Math.max(0, frR3(+(it && it.kg) || 0)), dims: d.map(frR3),
           rigid: it && it.rigid != null ? !!it.rigid : T.rigid, stack: it && it.stack != null ? !!it.stack : T.stack };
}
// a load's kg split into n equal items (kg to 0.5, the rest on the last: the sum is the load exactly)
function frSplitKg(kg, unit) {
  const n = Math.max(1, Math.ceil(kg / Math.max(1e-9, unit) - 1e-9));
  const each = Math.floor(kg / n * 2) / 2, out = [];
  for (let k = 0; k < n; k++) out.push(k < n - 1 ? each : frR3(kg - each * (n - 1)));
  return out;
}
// BULK SPLITS INTO BAGS (ruled): a bulk item -> 25 kg sacks
function freightSplit(items) {
  const out = [];
  for (const raw of items || []) {
    const it = freightItem(raw);
    if (!FREIGHT_KINDS[it.kind].split) { out.push(it); continue; }
    frSplitKg(it.kg, FREIGHT_BAG.kg).forEach((kg, k) =>
      out.push(freightItem({ id: it.id + '.' + (k + 1), kind: 'bag', kg, dims: FREIGHT_BAG.dims })));
  }
  return out;
}
// A LOAD -> ITEMS: { kg, pax, bulk? } and the goods word (the job's `goods`) -> [item]. Deterministic: a load is
// always the same items. Passengers are seats, not items (they board, they don't fit).
function freightItems(load, goods) {
  const kg = Math.max(0, +(load && load.kg) || 0);
  if (!(kg > 0)) return [];
  const G = FREIGHT_GOODS[goods] || FREIGHT_GENERIC;
  const tag = (goods && FREIGHT_GOODS[goods] ? goods.replace(/^goods\./, '') : 'load');
  if (G.kind === 'bulk') return freightSplit([{ id: tag, kind: 'bulk', kg, dims: G.dims }]);
  return frSplitKg(kg, G.unit).map((m, k) => freightItem({ id: tag + '.' + (k + 1), kind: G.kind, kg: m, dims: G.dims }));
}
const freightKg = items => frR3((items || []).reduce((s, it) => s + (+it.kg || 0), 0));

// ---- THE HOLD ------------------------------------------------------------------------------------------------
const frHoldX1 = H => H.x0 + H.n * H.dx;
const frFloorAt = (H, i) => H.y0 + H.floor[i] / 100;
// the stations a box over [x0, x1] spans (the bracketing ones included: the conservative side)
function frStations(H, x0, x1) {
  const a = Math.floor((x0 - H.x0) / H.dx + 1e-9), b = Math.ceil((x1 - H.x0) / H.dx - 1e-9);
  if (a < 0 || b > H.n) return null;
  const out = [];
  for (let i = a; i <= b; i++) out.push(i);
  return out;
}
// the floor a box over [x0, x1] rests on: the highest floor under it
function freightRestY(card, x0, x1) {
  const H = card && card.hold, st = H && frStations(H, x0, x1);
  if (!st) return null;
  return Math.max(...st.map(i => frFloorAt(H, i)));
}
// the clear half-width a box over [x0, x1] x [y0, y1] may reach at every station it spans (m), or -1 when it cannot
// stand there at all (off the hold's ends, below a floor, above the roof)
function frZMax(card, x0, x1, y0, y1) {
  const H = card && card.hold;
  if (!H) return -1;
  const a = Math.floor((x0 - H.x0) / H.dx + 1e-9), b = Math.ceil((x1 - H.x0) / H.dx - 1e-9);
  if (a < 0 || b > H.n) return -1;
  const j0 = Math.floor((y0 - H.y0) / H.dy + 1e-6), j1 = Math.ceil((y1 - H.y0) / H.dy - 1e-6) - 1;
  if (j0 < 0 || j1 >= H.ny) return -1;
  let m = Infinity;
  for (let i = a; i <= b; i++) {
    if (y0 < H.y0 + H.floor[i] / 100 - 1e-6) return -1;
    const row = H.half[i];
    for (let j = j0; j <= j1; j++) if (row[j] < m) m = row[j];
  }
  return m / 100;
}
// does a box { x0, x1, y0, y1, z0, z1 } stand inside the hold's clear section at every station it spans?
function freightHoldFits(card, b) {
  const zm = frZMax(card, b.x0, b.x1, b.y0, b.y1);
  return zm >= 0 && Math.max(Math.abs(b.z0), Math.abs(b.z1)) <= zm + 1e-8;
}
// the clear width of the hold at station i over a band of height h above its floor (m)
function frRoomW(H, i, h) {
  const row = H.half[i], f = frFloorAt(H, i);
  const j0 = Math.floor((f - H.y0) / H.dy + 1e-6), j1 = Math.ceil((f + h - H.y0) / H.dy - 1e-6) - 1;
  if (j0 < 0 || j1 >= H.ny) return 0;
  let m = Infinity;
  for (let j = j0; j <= j1; j++) m = Math.min(m, row[j]);
  return isFinite(m) ? 2 * m / 100 : 0;
}

// ---- THE DOOR --------------------------------------------------------------------------------------------------
// One door, one item -> { ok, how: 'straight' | 'swung', axis } . The door's plane is (x aft, y up), its normal z
// inward. The item is held with its long axis u (phi from the door's plane, psi round it) and a roll rho; its
// slice in the door's plane is the parallelogram of its two cross dims projected along u — that must fit one of the
// door's clear rectangles. Wholly inside, its depth across the hold and its height must fit the hold's section at
// the door (frRoomW): then it is laid down along the hold. A deterministic grid, coarse enough to be cheap and
// memoised by the item's dims (kg plays no part in a door).
const FREIGHT_DOOR_GRID = { phi: 3, psi: 10, rho: 15 };
const frDoorMemo = new Map();
function freightDoorPass(card, door, item) {
  const H = card && card.hold;
  if (!door || !H || !door.rects || !door.rects.length) return { ok: false, why: 'no door' };
  const it = freightItem(item), K = FREIGHT_KINDS[it.kind];
  // keyed by what decides it (the openings, the hold at the door, the dims): a pair of mirrored doors asks once
  const key = (card.id || '') + '|' + JSON.stringify(door.rects) + '|' + door.st + '|' + it.dims.join(',') + '|' + (K.upright ? 'u' : '') + (K.squeeze || '');
  if (frDoorMemo.has(key)) return frDoorMemo.get(key);
  const st = door.st == null ? 0 : door.st;
  const hMax = (() => { let h = 0; for (let k = 1; k <= H.ny; k++) if (frRoomW(H, st, k * H.dy) > 0) h = k * H.dy; return h; })();
  const rects = door.rects;
  const holeOk = (X, Y) => rects.some(r => X <= r[0] + 1e-9 && Y <= r[1] + 1e-9);
  const D = it.dims.map(v => v * (K.squeeze || 1)), G = FREIGHT_DOOR_GRID, rad = Math.PI / 180;
  let res = { ok: false, why: it.id + ' (' + D.join(' x ') + ' m) passes no opening of ' + door.id };
  // which dim runs along the axis (the other two are the cross section); an upright item keeps its H vertical and
  // goes in straight (a full drum is not tipped)
  const axes = K.upright ? [[0, 1, 2], [1, 0, 2]] : [[0, 1, 2], [1, 2, 0], [2, 0, 1]];
  search:
  for (const [ia, ib, ic] of axes) {
    const L = D[ia], w = D[ib], d = D[ic];
    if (K.upright) {
      // straight in, H vertical: the hole w x d(H), the depth L across the hold at d's height
      if (holeOk(w, d) && L <= frRoomW(H, st, d) + 1e-9 && d <= hMax + 1e-9) { res = { ok: true, how: 'straight', axis: ia }; break; }
      continue;
    }
    for (let phi = 90; phi >= G.phi; phi -= G.phi) {
      const sp = CORE_MATH.sin(phi * rad), cp = CORE_MATH.cos(phi * rad);
      for (let psi = 0; psi < 180; psi += (phi === 90 ? 180 : G.psi)) {
        const ss = CORE_MATH.sin(psi * rad), cs = CORE_MATH.cos(psi * rad);
        const u = [cp * cs, cp * ss, sp];
        const e1 = [-ss, cs, 0];
        const e2 = [u[1] * e1[2] - u[2] * e1[1], u[2] * e1[0] - u[0] * e1[2], u[0] * e1[1] - u[1] * e1[0]];
        for (let rho = 0; rho < 180; rho += G.rho) {
          const cr = CORE_MATH.cos(rho * rad), sr = CORE_MATH.sin(rho * rad);
          const a2x = cr * e1[0] + sr * e2[0], a2y = cr * e1[1] + sr * e2[1], a2z = cr * e1[2] + sr * e2[2];
          const a3x = -sr * e1[0] + cr * e2[0], a3y = -sr * e1[1] + cr * e2[1], a3z = -sr * e1[2] + cr * e2[2];
          // the slice in the door's plane: v = a - (a_z / u_z) u, its (x, y)
          const X = w * Math.abs(a2x - a2z / sp * u[0]) + d * Math.abs(a3x - a3z / sp * u[0]);
          const Y = w * Math.abs(a2y - a2z / sp * u[1]) + d * Math.abs(a3y - a3z / sp * u[1]);
          if (!holeOk(X, Y)) continue;
          // wholly inside at this attitude: its depth across the hold and its height
          const Zx = L * Math.abs(u[2]) + w * Math.abs(a2z) + d * Math.abs(a3z);
          const Yx = L * Math.abs(u[1]) + w * Math.abs(a2y) + d * Math.abs(a3y);
          if (Yx > hMax + 1e-9 || Zx > frRoomW(H, st, Yx) + 1e-9) continue;
          res = { ok: true, how: (phi === 90 && rho % 90 === 0) ? 'straight' : 'swung', axis: ia };
          break search;
        }
      }
    }
  }
  frDoorMemo.set(key, res);
  return res;
}
// an item against every door of a card -> { ok, door, how } (the first door that takes it, in the card's order)
function freightDoorAny(card, item) {
  for (const d of (card && card.doors) || []) { const r = freightDoorPass(card, d, item); if (r.ok) return Object.assign({ door: d.id }, r); }
  if (card && card.pod) { const r = freightPodDoor(card.pod, item); if (r.ok) return { ok: true, door: 'pod', how: r.how, pod: true }; }   // G3464
  return { ok: false, door: null, why: freightItem(item).id + ' passes no door' };
}

// ---- THE BELLY POD AS A SPACE (G3464, BELLY-POD-2; FREIGHT §1 "later a belly pod") ----------------------------------
// freightCardPod(card, def, yD) -> the card with `pod`: the def's belly pod (60d genPodSpace) in the CARD'S frame (x m aft
// of the firewall and z the lateral as they are; y the cage sheet's, gen y + yD - the join's keel datum, as FREIGHT-STRAP
// reads it), its side hatch, its floor limit and rated load, and its shell (its kilograms at its centroid: the card's
// base was measured without one). A card without a def pod is returned as it is. `sig` keys the memos.
function freightCardPod(card, def, yD) {
  const R = def && def.parts && def.parts.pod;
  if (!card || !R || typeof genPodSpace !== 'function') return card;
  const sp = genPodSpace(def.spec, def.parts.ST, R), y = +yD || 0, B = sp.box, D = sp.door;
  const pod = { box: { x0: frR3(B.x0), x1: frR3(B.x1), y0: frR3(B.y0 + y), y1: frR3(B.y1 + y), halfW: frR3(B.halfW) },
                door: { side: D.side, x0: frR3(D.x0), x1: frR3(D.x1), y0: frR3(D.y0 + y), y1: frR3(D.y1 + y), w: frR3(D.w), h: frR3(D.h) },
                kgM2: sp.floorKgM2, maxKg: sp.maxKg, litres: frR3(sp.litres), shell: { kg: frR3(R.shellKg), x: frR3(R.xShell) } };
  return Object.assign({}, card, { pod, sig: (card.sig || card.id || '') + '|pod:' + [pod.box.x0, pod.box.x1, pod.box.y1 - pod.box.y0, pod.box.halfW].join(',') });
}
// THE POD'S HATCH: a side door (FREIGHT §1: "an item must pass the door"), entered sideways and level. An orientation
// passes if its height fits the hatch and the hold, its width the hold's, its length the hold's, and its length gets
// through the hatch either straight (length <= the hatch's width) or SWUNG IN, end first, round the corner from the hatch
// into the hold: the ladder-round-a-corner bound for a plank of the item's width t, L <= ((W - t)^(2/3) + (w - t)^(2/3))^(3/2)
// with W the hold's width and w the hatch's (exact for a line, a little generous for a plank; a pod has only its side
// hatch, so a 1.9 m pair of skis needs a long hatch or a wide pod). -> { ok, how: [lx, ly, lz] }
const frPodSwing = (W, w, t) => (W > t && w > t) ? CORE_MATH.pow(CORE_MATH.pow(W - t, 2 / 3) + CORE_MATH.pow(w - t, 2 / 3), 1.5) : 0;
function freightPodDoor(pod, item) {
  const it = freightItem(item), K = FREIGHT_KINDS[it.kind], q = K.squeeze || 1, B = pod.box, D = pod.door;
  for (const [lx, ly, lz] of frOrients(it)) {
    if (!(ly * q <= D.h + 1e-9 && ly <= B.y1 - B.y0 + 1e-9 && lz <= 2 * B.halfW + 1e-9 && lx <= B.x1 - B.x0 + 1e-9)) continue;
    if (lx * q <= D.w + 1e-9 || lx <= frPodSwing(2 * B.halfW, D.w, lz * q) + 1e-9) return { ok: true, how: [lx, ly, lz] };
  }
  return { ok: false, why: it.id + ' (' + it.dims.join(' x ') + ' m) passes neither a door nor the pod\'s hatch' };
}
// one item into the pod beside the pod's items already there (placed rows with space 'pod'): the floor first, then on a
// stackable item, low, nearest the station xt, nearest the middle - the cabin packer's own order. -> a placed row | null
function frPodPlace(pod, placed, it, xt) {
  const P = FREIGHT_PACK, B = pod.box, mine = placed.filter(p => p.space === 'pod');
  let best = null;
  for (const [lx, ly, lz] of frOrients(it)) {
    const q = FREIGHT_KINDS[it.kind].squeeze || 1;            // (this orientation through the hatch, as freightPodDoor)
    if (ly * q > pod.door.h + 1e-9 || lz > 2 * B.halfW + 1e-9 || (lx * q > pod.door.w + 1e-9 && lx > frPodSwing(2 * B.halfW, pod.door.w, lz * q) + 1e-9)) continue;
    const xs = [];
    for (let x0 = B.x0; x0 + lx <= B.x1 + 1e-9; x0 += P.step) xs.push(frR3(x0));
    xs.sort((a, b) => Math.abs(a + lx / 2 - xt) - Math.abs(b + lx / 2 - xt) || a - b);
    const zs = [];
    for (let k = 0; k * P.zStep <= B.halfW; k++) { zs.push(frR3(-lz / 2 + k * P.zStep)); if (k) zs.push(frR3(-lz / 2 - k * P.zStep)); }
    for (const x0 of xs) {
      const x1 = frR3(x0 + lx), ys = [{ y: B.y0, on: null, level: 0 }];
      for (const p of mine) if (p.stack && p.at.x0 <= x0 + 1e-9 && p.at.x1 >= x1 - 1e-9) ys.push({ y: p.at.y1, on: p.id, sup: p, level: 1 });
      for (const { y, on, sup, level } of ys) {
        if (y + ly > B.y1 + 1e-9) continue;
        for (const z0 of zs) {
          const z1 = frR3(z0 + lz);
          if (z0 < -B.halfW - 1e-9 || z1 > B.halfW + 1e-9) continue;
          if (sup && (z0 < sup.at.z0 - 1e-9 || z1 > sup.at.z1 + 1e-9)) continue;
          const b = { x0, x1, y0: y, y1: y + ly, z0, z1 };
          if (mine.some(q => frOverlap(b, q.at))) continue;
          const sc = [level, frR3(y - B.y0), frR3(Math.abs(0.5 * (x0 + x1) - xt)), frR3(Math.abs(0.5 * (z0 + z1)))];
          let better = !best;
          for (let k = 0; !better && k < sc.length; k++) { if (sc[k] < best.sc[k] - 1e-9) better = true; else if (sc[k] > best.sc[k] + 1e-9) break; }
          if (better) best = { sc, row: { id: it.id, kind: it.kind, kg: it.kg, dims: it.dims, stack: it.stack && FREIGHT_KINDS[it.kind].stack,
            at: { x0: frR3(x0), x1, y0: frR3(y), y1: frR3(y + ly), z0: frR3(z0), z1 }, on, door: 'pod', how: [lx, ly, lz], space: 'pod' } };
          break;
        }
      }
    }
  }
  return best ? best.row : null;
}
// THE HARD NO-NO: the items of a load that pass no door of this card -> [id]
function freightNoDoor(card, items) {
  return freightSplit(items).filter(it => !freightDoorAny(card, it).ok).map(it => it.id);
}

// ---- THE SEATS, THE OCCUPANTS, THE SPACES --------------------------------------------------------------------
// who sits where: the pilot in seat 0, `pax` passengers in the next seats in order; `seatsOut` the seats the player
// took out (only an empty seat can go). -> [{ i, x, back, z, w, occ, out }]
function freightSeats(card, opts) {
  const o = opts || {}, pax = Math.max(0, o.pax | 0), out = new Set(o.seatsOut || []);
  return ((card && card.seats) || []).map(s => {
    const occ = s.i === 0 || (s.i <= pax);
    return Object.assign({}, s, { occ, out: !occ && out.has(s.i) });
  });
}
// the obstacles in the hold: each seat still in (its pan and its back), an occupant's envelope on an occupied one
function freightObstacles(card, seats) {
  const F = FREIGHT_SEAT, H = card.hold, ob = [];
  const box = (id, s, fore, aft, h, w) => {
    const x0 = Math.max(fore, H.x0), x1 = Math.min(aft, frHoldX1(H));
    if (!(x1 > x0)) return;
    const y = freightRestY(card, x0, x1), y0 = y == null ? H.y0 : y;
    ob.push({ id, seat: s.i, x0, x1, y0, y1: y0 + h, z0: s.z - w / 2, z1: s.z + w / 2 });
  };
  for (const s of seats) {
    if (s.out) continue;
    if (s.occ) { box('occupant ' + s.i, s, s.back - F.legs, s.back + F.backT, F.occH, s.w + F.occW); continue; }
    box('seat ' + s.i, s, s.back - F.pan, s.back + F.backT, F.panH, s.w);
    box('seat back ' + s.i, s, s.back - F.backD, s.back + F.backT, F.seatH, s.w);
  }
  return ob;
}
// the spaces: the cabin floor behind the crew (to the cabin's aft ring), the baggage bay aft of it — each with its
// floor limit and its station (where its floor's middle is: the CG lever of what sits in it)
function freightSpaces(card) {
  const H = card && card.hold;
  if (!H) return [];
  const xb = Math.min(Math.max(card.cabinX1, H.x0), frHoldX1(H));
  const sp = [{ id: 'cabin', x0: H.x0, x1: xb, kgM2: FREIGHT_FLOOR.cabin }];
  if (frHoldX1(H) - xb > 0.05) sp.push({ id: 'baggage', x0: xb, x1: frHoldX1(H), kgM2: FREIGHT_FLOOR.baggage, maxKg: card.mass && card.mass.bagKg });
  for (const s of sp) s.station = frR3(0.5 * (s.x0 + s.x1));
  return sp;
}
const frSpaceOf = (spaces, x) => (spaces.find(s => x >= s.x0 - 1e-9 && x < s.x1 - 1e-9) || spaces[spaces.length - 1] || { id: null }).id;

// ---- THE REPORT: a set of placed items -> the CG, the mass, the margins ----------------------------------------
// placed: [{ id, kg, at: {x0,x1,y0,y1,z0,z1}, on? }]. Everything said, nothing refused.
function freightReport(card, placed, opts) {
  const o = opts || {}, Mm = card.mass, occKg = (typeof CONTRACT_FIT !== 'undefined' && CONTRACT_FIT.occKg) || 80;
  const seats = freightSeats(card, o), spaces = freightSpaces(card);
  const pax = seats.filter(s => s.occ && s.i > 0);
  const paxWanted = Math.max(0, o.pax | 0);
  let kg = Mm.base.kg, mx = Mm.base.kg * Mm.base.x;
  if (card.pod) { kg += card.pod.shell.kg; mx += card.pod.shell.kg * card.pod.shell.x; }   // G3464: the pod's own shell
  for (const s of pax) { kg += occKg; mx += occKg * s.x; }
  for (const p of placed) { const xc = 0.5 * (p.at.x0 + p.at.x1); kg += p.kg; mx += p.kg * xc; }
  const x = mx / kg;
  const pct = v => (Mm.mac && Mm.mac[1]) ? frR3((v - Mm.mac[0]) / Mm.mac[1] * 100) : null;
  const [fwd, aft] = Mm.cg;
  const cgMargin = Math.min(x - fwd, aft - x);
  // the floor: each item resting on the floor carries itself and everything on it
  const load = {};
  for (const p of placed) {
    let b = p; const seen = new Set();
    while (b.on && !seen.has(b.on)) { seen.add(b.on); const s = placed.find(q => q.id === b.on); if (!s) break; b = s; }
    load[b.id] = (load[b.id] || 0) + p.kg;
  }
  const floor = [];
  for (const p of placed) {
    if (p.on) continue;
    const A = (p.at.x1 - p.at.x0) * (p.at.z1 - p.at.z0);
    const space = p.space === 'pod' ? 'pod' : frSpaceOf(spaces, 0.5 * (p.at.x0 + p.at.x1)), S = p.space === 'pod' && card.pod ? { kgM2: card.pod.kgM2 } : spaces.find(s => s.id === space);
    const kgM2 = A > 0 ? (load[p.id] || 0) / A : Infinity;
    floor.push({ id: p.id, space, kgM2: frR3(kgM2), limit: S ? S.kgM2 : null, ok: !S || kgM2 <= S.kgM2 + 1e-9 });
  }
  const bagS = spaces.find(s => s.id === 'baggage');
  const bagKg = frR3(placed.filter(p => bagS && p.space !== 'pod' && frSpaceOf(spaces, 0.5 * (p.at.x0 + p.at.x1)) === 'baggage').reduce((s, p) => s + p.kg, 0));
  const podKg = frR3(placed.filter(p => p.space === 'pod').reduce((s, p) => s + p.kg, 0));   // G3464
  const out = {
    mass: { kg: frR3(kg), mtow: Mm.mtow, margin: frR3(Mm.mtow - kg), ok: kg <= Mm.mtow + 1e-6 },
    cg: { x: frR3(x), pct: pct(x), range: [fwd, aft], pctRange: [pct(fwd), pct(aft)], margin: frR3(cgMargin), ok: cgMargin >= -1e-6,
          side: x < fwd ? 'forward' : x > aft ? 'aft' : null },
    floor, floorOk: floor.every(f => f.ok),
    baggage: { kg: bagKg, limit: bagS ? (bagS.maxKg || 0) : 0, ok: !bagS || bagKg <= (bagS.maxKg || 0) + 1e-9 },
    seats: { pax: pax.length, wanted: paxWanted, ok: pax.length >= paxWanted, out: seats.filter(s => s.out).map(s => s.i) },
    cargoKg: freightKg(placed),
  };
  // G3464: the belly pod's rated load (its floor limit x its floor), when the card carries one (no pod: no key)
  if (card.pod) out.pod = { kg: podKg, limit: card.pod.maxKg, ok: podKg <= card.pod.maxKg + 1e-9 };
  out.ok = out.mass.ok && out.cg.ok && out.floorOk && out.baggage.ok && out.seats.ok && (!out.pod || out.pod.ok);
  out.why = [];
  if (!out.seats.ok) out.why.push(paxWanted + ' passengers, ' + pax.length + ' seats beside the pilot');
  if (!out.mass.ok) out.why.push(frR3(kg - Mm.mtow) + ' kg over the MTOW (' + Mm.mtow + ' kg)');
  if (!out.cg.ok) out.why.push('the CG ' + out.cg.pct + ' % MAC is ' + out.cg.side + ' of the certified ' + out.cg.pctRange.join('-') + ' %');
  for (const f of floor) if (!f.ok) out.why.push(f.id + ': ' + Math.round(f.kgM2) + ' kg/m2 on the ' + f.space + ' floor (' + f.limit + ')');
  if (!out.baggage.ok) out.why.push(bagKg + ' kg in the baggage bay, the placard says ' + out.baggage.limit);
  if (out.pod && !out.pod.ok) out.why.push(podKg + ' kg in the belly pod, rated ' + out.pod.limit);
  return out;
}

// ---- THE PACKER -------------------------------------------------------------------------------------------------
// the orientations a kind allows -> [[lx, ly(height), lz]] (deduplicated, in a fixed order)
function frOrients(it) {
  const K = FREIGHT_KINDS[it.kind], [a, b, c] = it.dims;
  const all = (K.upright || K.flat) ? [[a, c, b], [b, c, a]] : [[a, c, b], [b, c, a], [a, b, c], [c, b, a], [b, a, c], [c, a, b]];
  return all.filter((o, i) => all.findIndex(q => q[0] === o[0] && q[1] === o[1] && q[2] === o[2]) === i);
}
const frOverlap = (p, q) => p.x0 < q.x1 - 1e-6 && q.x0 < p.x1 - 1e-6 && p.y0 < q.y1 - 1e-6 && q.y0 < p.y1 - 1e-6 && p.z0 < q.z1 - 1e-6 && q.z0 < p.z1 - 1e-6;
// freightPack(card, items, opts) -> { ok, placed, unplaced, report, how }
//   opts: { pax (passengers beside the pilot), seatsOut ([seat i] the player took out), limits: false (geometry only),
//           doors: false (the room alone, no door asked: a report's "would it fit inside") }
// ok = every item placed (the geometry); report.ok = and within every limit. An item no door takes, or no room
// holds, is `unplaced` with why; a limit not met is in report.why. Nothing is refused.
function freightPack(card, itemsIn, opts) {
  const o = opts || {}, P = FREIGHT_PACK;
  const items = freightSplit(itemsIn);
  const res = { ok: false, placed: [], unplaced: [], report: null };
  if (!card || !card.hold) {
    res.unplaced = items.map(it => ({ id: it.id, why: 'this aeroplane has no hold' }));
    res.report = card && card.mass ? freightReport(card, [], o) : null;
    return res;
  }
  const H = card.hold, spaces = freightSpaces(card);
  const seats = freightSeats(card, o), obst = freightObstacles(card, seats);
  const Mm = card.mass, occKg = (typeof CONTRACT_FIT !== 'undefined' && CONTRACT_FIT.occKg) || 80;
  // biggest, then heaviest, then by id: a fixed order
  const order = items.slice().sort((p, q) => (q.dims[0] * q.dims[1] * q.dims[2]) - (p.dims[0] * p.dims[1] * p.dims[2]) || q.kg - p.kg || (p.id < q.id ? -1 : p.id > q.id ? 1 : 0));
  // the running mass and moment (the base, the passengers), so "near the CG" is near where the range wants it
  let kg = Mm.base.kg, mx = Mm.base.kg * Mm.base.x;
  for (const s of seats) if (s.occ && s.i > 0) { kg += occKg; mx += occKg * s.x; }
  // NEAR THE CG: an item goes where it moves the CG least - at the CG itself while the CG is in the certified
  // range; when it is out, where it brings the CG back to the nearer limit
  const xHi = frHoldX1(H);
  const placed = [];
  // the strict pass's running sums: the load on each floor-standing item (itself and its stack), the baggage bay's
  const baseLoad = {}, baseOf = id => { let p = placed.find(q => q.id === id); while (p && p.on) p = placed.find(q => q.id === p.on); return p ? p.id : id; };
  const bagS = spaces.find(q => q.id === 'baggage');
  let bagKg = 0;
  for (const it of order) {
    // (opts.doors === false: the room alone - "would it fit if it could get in", a report's question)
    const door = o.doors === false ? { ok: true, door: null, how: null } : freightDoorAny(card, it);
    if (!door.ok) { res.unplaced.push({ id: it.id, why: door.why || 'passes no door' }); continue; }
    const cgNow = mx / kg, cgWant = Math.min(Mm.cg[1], Math.max(Mm.cg[0], cgNow));
    const xt = ((kg + it.kg) * cgWant - mx) / Math.max(1e-9, it.kg);
    // G3464: the belly pod - what only its hatch takes goes there, and what the cabin finds no room for tries it
    const toPod = () => {
      if (!card.pod || !freightPodDoor(card.pod, it).ok) return false;
      const row = frPodPlace(card.pod, placed, it, xt);
      if (!row) return false;
      if (o.limits !== false && placed.filter(q => q.space === 'pod').reduce((a, q) => a + q.kg, 0) + it.kg > card.pod.maxKg + 1e-9) return false;
      placed.push(row); kg += it.kg; mx += it.kg * 0.5 * (row.at.x0 + row.at.x1);
      return true;
    };
    if (door.pod) { if (!toPod()) res.unplaced.push({ id: it.id, why: it.id + ' (' + it.dims.join(' x ') + ' m) finds no room in the belly pod' }); continue; }
    let best = null;
    let inPod = false;
    for (const strict of (o.limits === false ? [false] : [true, false])) {
      // (G3464: the cabin within its limits first, then the pod, and only then the cabin out of its limits)
      if (!strict && o.limits !== false && toPod()) { inPod = true; break; }
      for (const [lx, ly, lz] of frOrients(it)) {
        // x candidates: the whole hold at the pack step, nearest the target first (ties: forward first)
        const xs = [];
        for (let x0 = H.x0; x0 + lx <= xHi + 1e-9; x0 += P.step) xs.push(frR3(x0));
        xs.sort((a, b) => Math.abs(a + lx / 2 - xt) - Math.abs(b + lx / 2 - xt) || a - b);
        // z candidates: the middle outward, at the z step
        const zs = [];
        for (let k = 0; k * P.zStep <= 1.2; k++) { zs.push(frR3(-lz / 2 + k * P.zStep)); if (k) zs.push(frR3(-lz / 2 - k * P.zStep)); }
        let floorHit = false, stackHit = false;
        for (const x0 of xs) {
          if (floorHit) break;                       // a farther x can only score worse
          const x1 = x0 + lx;
          // the floor first, then the top of each stackable item already placed under the whole footprint
          const ys = [];
          const rest = freightRestY(card, x0, x1);
          if (rest != null) ys.push({ y: rest, on: null, level: 0 });
          if (!stackHit) for (const p of placed) if (p.stack && p.space !== 'pod' && p.at.x0 <= x0 + 1e-9 && p.at.x1 >= x1 - 1e-9) ys.push({ y: p.at.y1, on: p.id, sup: p, level: 1 });
          for (const { y, on, sup, level } of ys) {
            if (level && stackHit) continue;
            const zm = frZMax(card, x0, x1, y, y + ly);
            if (zm < lz / 2 - 1e-8) continue;          // not even the middle is wide enough here
            for (const z0 of zs) {
              const z1 = z0 + lz;
              if (Math.max(-z0, z1) > zm + 1e-8) continue;   // the hold's walls (freightHoldFits, at this x and y)
              if (sup && (z0 < sup.at.z0 - 1e-9 || z1 > sup.at.z1 + 1e-9)) continue;   // wholly on its support
              const b = { x0, x1: frR3(x1), y0: y, y1: y + ly, z0, z1: frR3(z1) };
              if (obst.some(q => frOverlap(b, q)) || placed.some(q => frOverlap(b, q.at))) continue;
              const cand = { id: it.id, kind: it.kind, kg: it.kg, dims: it.dims, stack: it.stack && FREIGHT_KINDS[it.kind].stack,
                             at: { x0: frR3(b.x0), x1: frR3(b.x1), y0: frR3(b.y0), y1: frR3(b.y1), z0: frR3(b.z0), z1: frR3(b.z1) },
                             on, door: door.door, how: door.how };
              if (strict) {
                // the floor under it (or under the item at the bottom of its stack) and the baggage placard, kept
                // incrementally: the same numbers freightReport states
                const baseId = on ? baseOf(on) : it.id;
                const bp = on ? placed.find(q => q.id === baseId) : cand;
                const A = (bp.at.x1 - bp.at.x0) * (bp.at.z1 - bp.at.z0);
                const S = spaces.find(q => q.id === frSpaceOf(spaces, 0.5 * (bp.at.x0 + bp.at.x1)));
                if (S && ((baseLoad[baseId] || 0) + it.kg) / A > S.kgM2 + 1e-9) continue;
                const inBag = frSpaceOf(spaces, 0.5 * (b.x0 + b.x1)) === 'baggage';
                if (inBag && bagS && bagKg + it.kg > (bagS.maxKg || 0) + 1e-9) continue;
              }
              // the score: on the floor before stacked, LOW (its middle's height, to the cell), near the target
              // station, near the middle - compared in that order, a tie keeping the first candidate
              const sc = [level, Math.round((0.5 * ly + b.y0 - H.y0) / H.dy), frR3(Math.abs(0.5 * (b.x0 + b.x1) - xt)), frR3(Math.abs(0.5 * (b.z0 + b.z1)))];
              let better = !best;
              for (let k = 0; !better && k < sc.length; k++) { if (sc[k] < best.sc[k] - 1e-9) better = true; else if (sc[k] > best.sc[k] + 1e-9) break; }
              if (better) best = { sc, cand };
              if (level) stackHit = true; else floorHit = true;
              break;    // the nearest z at this x and this level
            }
          }
        }
      }
      if (best) break;
    }
    if (inPod) continue;
    if (!best) { if (!toPod()) res.unplaced.push({ id: it.id, why: it.id + ' (' + it.dims.join(' x ') + ' m) finds no room in the hold' }); continue; }
    best.cand.space = frSpaceOf(spaces, 0.5 * (best.cand.at.x0 + best.cand.at.x1));
    placed.push(best.cand);
    const bId = best.cand.on ? baseOf(best.cand.on) : it.id;
    baseLoad[bId] = (baseLoad[bId] || 0) + it.kg;
    if (best.cand.space === 'baggage') bagKg += it.kg;
    kg += it.kg; mx += it.kg * 0.5 * (best.cand.at.x0 + best.cand.at.x1);
  }
  res.placed = placed;
  res.ok = res.unplaced.length === 0;
  res.report = freightReport(card, placed, o);
  return res;
}

// ---- WHAT A DESIGN CAN CARRY (the contracts' physical gate gains the volume) --------------------------------------
// freightFits(card, items, {pax}) -> { ok, seatsOut, why, room }: the load has a LEGAL loading on this design -
// every item through a door, the whole load packed with the passengers seated, and the packer's proposal within
// every limit (the MTOW, the certified CG range, the floors, the baggage placard) - with the seats in, else with
// the empty seats taken out (the player's call, ruled). `room` says whether it fits at all (the geometry), so a
// caller can tell "no room" from "only out of limits". Memoised by the load and the passengers.
const frFitMemo = new Map();
function freightFits(card, items, opts) {
  const pax = Math.max(0, (opts && opts.pax) | 0);
  const its = freightSplit(items);
  if (!its.length) return { ok: true, seatsOut: [], why: '', room: true };
  if (!card || !card.hold) return { ok: false, seatsOut: [], why: 'no hold', room: false };
  const key = (card.sig || card.id || JSON.stringify(card.mass)) + '|' + pax + '|' + its.map(i => i.id + ':' + i.kind + ':' + i.kg + ':' + i.dims.join(',')).sort().join(';');
  if (frFitMemo.has(key)) return frFitMemo.get(key);
  let r;
  const nd = its.filter(it => !freightDoorAny(card, it).ok);
  if (nd.length) r = { ok: false, seatsOut: [], why: nd.map(i => i.id).join(', ') + ' (' + nd[0].dims.join(' x ') + ' m) passes no door', room: false };
  else {
    const empty = (card.seats || []).filter(s => s.i > pax).map(s => s.i);
    const tries = empty.length ? [[], empty] : [[]];
    let room = false, why = '';
    for (const out of tries) {
      const a = freightPack(card, its, { pax, seatsOut: out });
      if (a.ok) room = true;
      if (a.ok && a.report.ok) { r = { ok: true, seatsOut: out, why: '', room: true }; break; }
      why = a.ok ? 'loaded only out of limits: ' + a.report.why.join('; ') : a.unplaced.map(u => u.why).join('; ');
    }
    if (!r) r = { ok: false, seatsOut: empty, why, room };
  }
  frFitMemo.set(key, r);
  return r;
}
// a design row (CONTRACT_DESIGNS) -> its card, or null (no card measured: the volume is not known)
const freightCardOf = D => (D && D.id && typeof FREIGHT_CARDS !== 'undefined' && FREIGHT_CARDS[D.id]) || null;
// the items a sub carries (a job's own list; an authored load's kilos as boxes)
function freightSubItems(sub, rec) {
  if (!sub || !sub.load) return [];
  if (Array.isArray(sub.load.items)) return freightSplit(sub.load.items);
  return freightItems(sub.load, rec && rec.goods);
}

// ---- THE MAP'S MARK (§R.2: ✓ / ✗ only for the hard no-no's; build contracts carry no mark) ------------------------
// rec (a contract record) + the fleet's designs ([{ slot, design: CONTRACT_DESIGNS row | null, card }]) ->
//   { ok: true | false | null, gear: {ok, why}, door: {ok, why, items} }
// gear: some airframe's gear uses both ends of every flying sub (water vs wheels, land vs floats-only);
// door: every item passes some door of one airframe that also takes the gear (THE HARD NO-NO: an item that passes
// no door of any of your planes). null when nothing about the fleet is known; a build contract -> null.
function freightMark(rec, fleet, fields) {
  if (!rec || rec.kind === 'build') return null;
  const F = fields || CONTRACT_FIELDS;
  const subs = [].concat(...((rec.stages || []).map(st => st.subs || [])));
  const ends = [];
  for (const s of subs) for (const k of ['from', 'to']) if (s[k] && F[s[k]] && (s.do === 'carry' || s.do === 'fly' || s.do === 'land' || (s.do === 'survey' && k === 'from'))) ends.push(F[s[k]]);
  const items = [].concat(...subs.map(s => freightSubItems(s, rec)));
  const known = (fleet || []).filter(f => f && f.design);
  if (!known.length) return { ok: null, gear: { ok: null, why: 'no airframe with a certificate' }, door: { ok: null, why: '', items: [] } };
  const gearOk = f => ends.every(e => contractGearOk(f.design.gear, e));
  const gearers = known.filter(gearOk);
  const gear = gearers.length ? { ok: true, why: '' }
    : { ok: false, why: 'no airframe of yours uses ' + ends.filter((e, i, a) => a.indexOf(e) === i).map(e => e.name + ' (' + e.surf + ')').join(', ') };
  let door = { ok: true, why: '', items: [] };
  if (items.length) {
    const pool = gearers.length ? gearers : known;
    const cards = pool.map(f => f.card || freightCardOf(f.design));
    if (cards.some(c => !c)) {
      door = cards.some(c => c && !freightNoDoor(c, items).length) ? { ok: true, why: '', items: [] } : { ok: null, why: 'a hold not measured yet', items: [] };
    } else {
      const bad = items.filter(it => cards.every(c => !freightDoorAny(c, it).ok)).map(it => it.id);
      // the same airframe must take every item through its doors
      const one = cards.some(c => !freightNoDoor(c, items).length);
      door = one ? { ok: true, why: '', items: [] }
        : { ok: false, items: bad.length ? bad : items.map(i => i.id),
            why: 'no door fits: ' + (bad.length ? bad.join(', ') : 'no one airframe of yours takes every item through its doors') };
    }
  }
  return { ok: gear.ok === false || door.ok === false ? false : (gear.ok && door.ok) ? true : null, gear, door };
}

// REAL-CANON (15 Nov 2026): the five cards re-written for ELEC-SYSTEMS' harness (614822358): only their mass blocks
// moved (+0.7 to +1.6 kg, the CG 1-2 mm forward); the holds, seats and doors are the same bytes.
// FREIGHT_CARDS-BEGIN (written by `node tools/_freight_site.js --write`; GATE FREIGHT re-measures each from its build)
const FREIGHT_CARDS = {
  cub: {"v":1,"id":"cub","label":"Cub","hold":{"x0":0.3,"dx":0.1,"n":24,"y0":-0.35,"dy":0.05,"ny":21,"floor":[5,5,4,4,4,3,3,3,3,4,5,6,7,7,8,9,10,11,12,12,13,14,15,15,16],"half":[[0,33,33,33,33,33,32,32,32,31,31,30,30,29,29,28,28,27,27,7,0],[33,33,33,33,33,33,33,32,32,31,31,30,30,29,29,28,28,27,27,7,0],[33,33,33,33,33,33,33,33,32,31,31,30,30,29,29,28,28,27,27,7,0],[33,33,33,33,33,33,33,33,32,32,31,31,30,29,29,28,28,27,27,7,0],[33,33,33,33,33,33,33,33,32,32,31,31,30,30,29,28,28,27,27,7,0],[34,34,34,33,33,33,33,33,33,32,32,31,30,30,29,29,28,27,27,7,0],[34,34,34,34,34,34,34,34,33,32,32,31,31,30,29,29,28,27,27,7,0],[34,34,34,34,34,34,34,34,34,33,32,32,31,30,30,29,28,27,27,7,0],[34,34,34,34,34,34,34,34,34,32,32,31,30,30,29,28,28,27,27,7,0],[34,34,34,34,34,34,34,34,34,32,32,31,30,30,29,28,27,27,26,7,0],[34,34,34,34,34,34,34,34,34,32,32,31,30,29,29,28,27,27,9,7,0],[0,34,34,34,34,34,34,34,34,32,32,31,30,29,29,28,27,27,7,0,0],[0,34,34,34,34,34,34,34,34,32,32,31,30,29,28,28,27,26,7,0,0],[0,34,34,34,34,34,34,34,34,32,32,31,30,29,28,27,27,0,0,0,0],[0,34,34,34,34,34,34,34,34,32,31,31,30,29,28,27,27,7,0,0,0],[0,34,34,34,34,34,34,34,34,32,31,31,30,29,28,27,26,0,0,0,0],[0,34,34,34,34,34,34,34,34,32,31,30,29,29,28,27,0,0,0,0,0],[0,0,34,34,34,34,34,34,34,32,31,30,29,28,27,27,0,0,0,0,0],[0,0,34,34,34,34,34,34,34,33,32,31,29,28,27,23,7,0,0,0,0],[0,0,34,34,34,34,34,34,34,32,31,30,29,28,27,7,0,0,0,0,0],[0,0,34,34,34,34,34,34,34,32,31,30,29,28,27,7,0,0,0,0,0],[0,0,33,33,33,33,33,33,32,31,30,29,28,27,26,7,0,0,0,0,0],[0,0,32,32,32,32,32,32,31,30,29,28,27,26,25,7,0,0,0,0,0],[0,0,0,30,30,30,30,30,30,29,28,27,26,25,24,0,0,0,0,0,0],[0,0,0,29,29,29,29,29,29,28,27,26,25,24,23,6,0,0,0,0,0]]},"cabinX1":2.304,"seats":[{"i":0,"x":0.62,"back":0.82,"row":0,"z":0,"w":0.5},{"i":1,"x":2.003,"back":2.203,"row":1,"z":0,"w":0.5}],"doors":[{"id":"pilot:M","side":-1,"x0":0.031,"x1":0.989,"y0":-0.53,"y1":0.561,"rects":[[0.916,0.1],[0.916,0.22],[0.916,0.36],[0.916,0.48],[0.831,0.66],[0.737,0.78],[0.627,0.92],[0.534,1.04]],"st":2},{"id":"pilot:P","side":1,"x0":0.031,"x1":0.989,"y0":-0.53,"y1":0.561,"rects":[[0.916,0.1],[0.916,0.22],[0.916,0.36],[0.916,0.48],[0.831,0.66],[0.737,0.78],[0.627,0.92],[0.534,1.04]],"st":2}],"mass":{"mtow":556.138,"base":{"kg":466.138,"x":0.632},"cg":[0.632,0.917],"mac":[0.285,1.7],"bagKg":10,"seats":2}},
  jodel: {"v":1,"id":"jodel","label":"Jodel","hold":{"x0":0.2,"dx":0.1,"n":19,"y0":-0.35,"dy":0.05,"ny":19,"floor":[4,4,4,3,3,2,2,2,7,10,11,12,13,13,14,15,16,17,18,18],"half":[[49,49,49,49,48,48,48,48,47,44,40,37,34,31,28,24,21,0,0],[49,49,49,49,49,48,48,48,46,43,40,37,34,31,27,24,21,0,0],[49,49,49,49,49,48,48,48,46,43,40,37,34,31,27,24,21,0,0],[49,49,49,49,49,48,48,48,46,43,40,37,34,31,27,24,21,6,0],[49,49,49,49,49,49,48,48,46,43,40,37,34,30,27,24,21,6,0],[49,49,49,49,49,49,49,48,46,43,40,37,34,31,28,24,21,0,0],[50,50,50,50,50,49,49,49,46,43,40,37,34,31,28,25,22,6,0],[51,51,51,50,50,50,50,50,49,48,46,45,43,41,39,34,25,0,0],[0,50,50,50,50,50,50,50,49,48,46,45,43,41,38,34,24,6,0],[0,0,49,49,49,49,49,49,48,46,45,44,42,40,37,33,22,6,0],[0,0,47,47,47,47,47,47,46,45,44,42,41,38,36,31,18,6,0],[0,0,46,46,46,46,46,46,45,43,42,41,39,37,34,29,13,5,0],[0,0,44,44,44,44,44,44,43,42,41,39,38,36,33,27,8,5,0],[0,0,43,43,43,43,43,42,42,40,39,38,36,34,31,25,5,0,0],[0,0,41,41,41,41,41,41,40,39,38,36,35,33,30,23,5,0,0],[0,0,0,40,40,40,40,39,39,37,36,35,33,31,28,21,5,0,0],[0,0,0,38,38,38,38,38,37,36,35,34,32,30,27,19,5,0,0],[0,0,0,37,37,37,37,36,36,34,33,32,31,28,25,16,4,0,0],[0,0,0,35,35,35,35,35,34,33,32,31,29,27,24,12,4,0,0],[0,0,0,33,33,33,33,33,33,32,31,29,28,26,22,8,0,0,0]]},"cabinX1":1.457,"seats":[{"i":0,"x":0.466,"back":0.666,"row":0,"z":-0.241,"w":0.482},{"i":1,"x":0.466,"back":0.666,"row":0,"z":0.241,"w":0.482}],"doors":[{"id":"pilot:M","side":-1,"x0":0.035,"x1":0.851,"y0":-0.487,"y1":0.401,"rects":[[0.77,0.1],[0.77,0.28],[0.769,0.36],[0.765,0.46],[0.733,0.56],[0.65,0.66],[0.586,0.74],[0.512,0.84]],"st":2},{"id":"pilot:P","side":1,"x0":0.035,"x1":0.851,"y0":-0.487,"y1":0.401,"rects":[[0.77,0.1],[0.77,0.28],[0.769,0.36],[0.765,0.46],[0.733,0.56],[0.65,0.66],[0.586,0.74],[0.512,0.84]],"st":2}],"mass":{"mtow":543.847,"base":{"kg":453.847,"x":0.411},"cg":[0.411,0.477],"mac":[-0.012,1.672],"bagKg":10,"seats":2}},
  c172: {"v":1,"id":"c172","label":"Cessna 172","hold":{"x0":0.2,"dx":0.1,"n":29,"y0":-0.4,"dy":0.05,"ny":25,"floor":[2,2,2,3,3,5,6,8,9,10,11,12,14,15,16,17,19,20,22,23,24,26,27,28,30,31,32,33,35,36],"half":[[44,45,47,48,48,49,49,50,50,50,50,50,50,50,50,49,49,49,48,48,47,47,44,10,0],[44,45,47,48,48,49,49,50,50,50,50,50,50,50,50,49,49,49,48,48,47,47,44,10,0],[44,45,47,48,48,49,49,50,50,50,50,51,50,50,50,49,49,49,48,48,47,47,44,10,0],[44,45,47,48,48,49,49,50,50,50,50,51,50,50,50,49,49,49,48,48,47,46,43,10,0],[44,45,47,48,48,49,50,50,50,50,50,51,50,50,50,49,49,49,48,48,47,46,43,0,0],[45,45,46,48,48,49,50,50,50,50,51,51,50,50,50,49,49,49,48,48,47,46,42,10,0],[0,44,46,47,48,49,49,50,50,50,51,51,50,50,50,49,49,49,48,48,47,46,40,10,0],[0,44,45,47,48,49,49,50,50,50,51,51,50,50,50,50,50,49,49,48,47,45,36,10,0],[0,44,45,47,48,49,50,50,50,51,51,51,51,51,50,50,50,49,49,48,47,44,16,10,0],[0,0,44,46,48,49,49,50,50,50,51,51,51,50,50,50,49,49,48,47,46,42,10,0,0],[0,0,44,46,47,48,49,50,50,50,51,51,51,50,50,49,49,48,48,47,45,38,0,0,0],[0,0,44,45,47,48,49,50,50,50,51,51,51,50,50,49,49,48,47,46,44,12,10,0,0],[0,0,43,44,46,48,49,49,50,50,50,51,50,50,50,49,49,48,47,46,42,0,0,0,0],[0,0,43,43,46,47,48,49,50,50,50,51,50,50,50,49,48,48,47,45,37,0,0,0,0],[0,0,0,43,45,47,48,49,49,50,50,50,50,50,49,49,48,47,46,44,0,0,0,0,0],[0,0,0,42,44,46,47,48,48,49,49,49,49,49,48,48,47,46,45,36,0,0,0,0,0],[0,0,0,41,42,44,46,47,47,48,48,48,48,48,47,47,46,45,41,9,0,0,0,0,0],[0,0,0,0,40,43,44,45,46,47,47,47,47,47,46,45,44,42,37,0,0,0,0,0,0],[0,0,0,0,39,41,43,44,45,45,46,46,46,45,45,44,43,40,9,0,0,0,0,0,0],[0,0,0,0,38,39,42,43,44,44,45,45,45,44,44,43,41,37,0,0,0,0,0,0,0],[0,0,0,0,37,37,40,41,42,43,44,44,43,43,42,41,40,29,0,0,0,0,0,0,0],[0,0,0,0,0,35,38,40,41,42,42,43,42,42,41,40,38,25,8,0,0,0,0,0,0],[0,0,0,0,0,34,37,38,40,40,41,41,41,40,40,39,37,24,8,0,0,0,0,0,0],[0,0,0,0,0,33,35,37,38,39,39,40,40,39,38,38,36,23,8,0,0,0,0,0,0],[0,0,0,0,0,32,32,35,37,37,38,39,38,38,37,36,35,21,7,0,0,0,0,0,0],[0,0,0,0,0,0,31,34,35,36,37,37,37,36,36,35,34,20,7,0,0,0,0,0,0],[0,0,0,0,0,0,29,32,34,35,35,36,36,35,35,34,32,19,7,0,0,0,0,0,0],[0,0,0,0,0,0,28,30,32,33,34,34,34,34,33,33,31,18,7,0,0,0,0,0,0],[0,0,0,0,0,0,27,27,30,32,32,33,33,33,32,31,30,17,6,0,0,0,0,0,0],[0,0,0,0,0,0,0,26,29,30,31,32,32,31,31,30,29,17,6,0,0,0,0,0,0]]},"cabinX1":1.8,"seats":[{"i":0,"x":0.499,"back":0.699,"row":0,"z":-0.248,"w":0.496},{"i":1,"x":0.499,"back":0.699,"row":0,"z":0.248,"w":0.496},{"i":2,"x":1.523,"back":1.723,"row":1,"z":-0.25,"w":0.5},{"i":3,"x":1.523,"back":1.723,"row":1,"z":0.25,"w":0.5}],"doors":[{"id":"pilot:M","side":-1,"x0":0.705,"x1":1.596,"y0":-0.316,"y1":0.625,"rects":[[0.847,0.1],[0.847,0.2],[0.847,0.28],[0.837,0.54],[0.771,0.62],[0.655,0.72],[0.562,0.8],[0.446,0.9]],"st":10},{"id":"pilot:P","side":1,"x0":0.705,"x1":1.596,"y0":-0.316,"y1":0.625,"rects":[[0.847,0.1],[0.847,0.2],[0.847,0.28],[0.837,0.54],[0.771,0.62],[0.655,0.72],[0.562,0.8],[0.446,0.9]],"st":10}],"mass":{"mtow":1166.056,"base":{"kg":886.056,"x":0.955},"cg":[0.917,1.026],"mac":[0.603,1.496],"bagKg":40,"seats":4}},
  c172stol: {"v":1,"id":"c172stol","label":"Cessna STOL","hold":{"x0":0.8,"dx":0.1,"n":23,"y0":-0.35,"dy":0.05,"ny":24,"floor":[2,3,4,5,6,7,9,10,11,12,14,15,17,18,19,21,22,23,25,26,27,28,30,31],"half":[[44,46,47,50,52,54,54,55,55,55,55,55,55,55,54,54,54,52,49,47,46,40,10,0],[44,45,47,48,49,49,50,50,50,51,51,50,50,50,50,50,49,49,48,47,45,36,10,0],[44,45,47,48,49,50,50,50,51,51,51,51,51,50,50,50,49,49,48,47,44,16,10,0],[0,44,46,48,49,49,50,50,50,51,51,51,50,50,50,49,49,48,47,46,42,10,0,0],[0,44,46,47,48,49,50,50,50,51,51,51,50,50,49,49,48,48,47,45,38,0,0,0],[0,44,45,47,48,49,50,50,50,51,51,51,50,50,49,49,48,47,46,44,12,10,0,0],[0,43,44,46,48,49,49,50,50,50,51,50,50,50,49,49,48,47,46,42,10,0,0,0],[0,43,43,46,47,48,49,50,50,50,51,50,50,50,49,48,48,47,45,37,10,0,0,0],[0,0,43,45,47,48,49,49,50,50,50,50,50,49,49,48,47,46,44,0,0,0,0,0],[0,0,42,44,46,47,48,48,49,49,49,49,49,48,48,47,46,45,36,0,0,0,0,0],[0,0,41,42,44,46,47,47,48,48,48,48,48,47,47,46,45,41,9,0,0,0,0,0],[0,0,0,40,43,44,45,46,47,47,47,47,47,46,45,44,42,37,0,0,0,0,0,0],[0,0,0,39,41,43,44,45,45,46,46,46,45,45,44,43,40,9,0,0,0,0,0,0],[0,0,0,38,39,42,43,44,44,45,45,45,44,44,43,41,37,0,0,0,0,0,0,0],[0,0,0,37,37,40,41,42,43,44,44,43,43,42,41,40,29,8,0,0,0,0,0,0],[0,0,0,0,35,38,40,41,42,42,43,42,42,41,40,38,25,0,0,0,0,0,0,0],[0,0,0,0,34,37,38,40,40,41,41,41,40,40,39,37,24,8,0,0,0,0,0,0],[0,0,0,0,33,35,37,38,39,39,40,40,39,38,38,36,23,8,0,0,0,0,0,0],[0,0,0,0,32,32,35,37,37,38,39,38,38,37,36,35,21,7,0,0,0,0,0,0],[0,0,0,0,0,31,34,35,36,37,37,37,36,36,35,34,20,7,0,0,0,0,0,0],[0,0,0,0,0,29,32,34,35,35,36,36,35,35,34,32,19,7,0,0,0,0,0,0],[0,0,0,0,0,28,30,32,33,34,34,34,34,33,33,31,18,7,0,0,0,0,0,0],[0,0,0,0,0,27,27,30,32,32,33,33,33,32,31,30,17,6,0,0,0,0,0,0],[0,0,0,0,0,0,26,29,30,31,32,32,31,31,30,29,17,6,0,0,0,0,0,0]]},"cabinX1":1.8,"seats":[{"i":0,"x":1.147,"back":1.347,"row":0,"z":-0.251,"w":0.5},{"i":1,"x":1.147,"back":1.347,"row":0,"z":0.251,"w":0.5},{"i":2,"x":1.978,"back":2.178,"row":1,"z":-0.234,"w":0.467},{"i":3,"x":1.978,"back":2.178,"row":1,"z":0.234,"w":0.467}],"doors":[{"id":"pilot:M","side":-1,"x0":0.705,"x1":1.596,"y0":-0.366,"y1":0.327,"rects":[[0.74,0.12],[0.67,0.18],[0.578,0.26],[0.497,0.32],[0.39,0.4],[0.336,0.46],[0.229,0.54],[0.127,0.6]],"st":4},{"id":"pilot:P","side":1,"x0":0.705,"x1":1.596,"y0":-0.366,"y1":0.327,"rects":[[0.74,0.12],[0.67,0.18],[0.578,0.26],[0.497,0.32],[0.39,0.4],[0.336,0.46],[0.229,0.54],[0.127,0.6]],"st":4}],"mass":{"mtow":1282.595,"base":{"kg":1002.595,"x":1.021},"cg":[0.999,1.173],"mac":[0.603,1.496],"bagKg":40,"seats":4}},
  c172f: {"v":1,"id":"c172f","label":"Cessna floats","hold":{"x0":0.2,"dx":0.1,"n":29,"y0":-0.4,"dy":0.05,"ny":24,"floor":[6,5,5,4,4,3,2,1,1,1,1,1,1,1,1,1,1,1,2,2,3,3,4,4,5,5,5,5,6,6],"half":[[0,52,52,53,53,54,54,54,54,54,0,0,0,0,0,0,0,0,0,0,0,0,0,0],[0,52,53,53,54,54,54,54,54,54,0,0,0,0,0,0,0,0,0,0,0,0,0,0],[52,52,53,53,54,54,54,54,54,54,54,0,0,0,0,0,0,0,0,0,0,0,0,0],[52,52,53,53,54,54,54,54,55,55,54,0,0,0,0,0,0,0,0,0,0,0,0,0],[52,52,53,53,54,54,54,55,55,55,55,0,0,0,0,0,0,0,0,0,0,0,0,0],[52,52,53,54,54,54,55,55,55,55,55,0,0,0,0,0,0,0,0,0,0,0,0,0],[52,53,53,54,54,55,55,55,55,55,55,0,0,0,0,0,0,0,0,0,0,0,0,0],[52,53,54,54,55,55,55,55,56,56,56,56,0,0,0,0,0,0,0,0,0,0,0,0],[53,53,54,55,55,56,56,56,56,56,56,56,55,55,55,54,54,53,52,51,49,42,10,0],[53,53,54,55,55,56,56,56,56,56,56,55,53,51,49,47,45,43,41,39,37,35,10,0],[53,53,54,55,55,56,56,56,56,56,56,55,53,51,49,47,45,43,41,39,37,35,10,0],[53,53,54,55,55,56,56,56,56,56,56,55,53,51,49,47,45,43,41,39,37,35,10,0],[53,53,54,55,55,56,56,56,56,56,56,55,53,51,49,47,45,43,41,39,37,35,10,0],[53,53,54,55,55,56,56,56,56,56,56,55,53,51,49,47,45,43,41,39,37,35,10,0],[53,53,54,55,55,56,56,56,56,56,56,55,53,51,49,47,45,43,41,39,37,35,10,0],[53,53,54,55,55,56,56,56,56,56,56,55,53,51,49,47,45,43,41,39,37,35,10,0],[53,53,54,55,55,56,56,56,56,56,56,56,55,55,55,54,54,53,52,51,49,42,10,0],[52,53,54,54,54,55,55,55,56,56,55,55,55,54,54,53,53,52,51,49,45,0,0,0],[51,52,52,53,53,54,54,54,54,54,54,54,53,53,52,52,51,49,47,38,10,0,0,0],[50,50,51,51,52,52,53,53,53,53,53,52,52,51,51,50,48,45,0,0,0,0,0,0],[48,49,50,50,51,51,51,51,52,52,51,51,50,49,48,47,41,10,0,0,0,0,0,0],[47,48,48,49,49,50,50,50,50,51,50,49,49,47,45,9,0,0,0,0,0,0,0,0],[46,46,47,48,48,48,49,49,49,49,49,48,46,43,9,0,0,0,0,0,0,0,0,0],[45,45,46,46,47,47,47,48,48,48,47,45,32,0,0,0,0,0,0,0,0,0,0,0],[44,44,45,45,46,46,46,46,47,47,45,9,0,0,0,0,0,0,0,0,0,0,0,0],[43,43,44,45,45,45,46,46,46,46,44,9,0,0,0,0,0,0,0,0,0,0,0,0],[0,42,43,43,44,44,44,45,45,45,43,8,0,0,0,0,0,0,0,0,0,0,0,0],[0,41,42,42,43,43,43,43,44,44,41,8,0,0,0,0,0,0,0,0,0,0,0,0],[0,40,40,41,41,42,42,42,42,42,40,0,0,0,0,0,0,0,0,0,0,0,0,0],[0,38,39,40,40,40,41,41,41,41,38,0,0,0,0,0,0,0,0,0,0,0,0,0]]},"cabinX1":1.848,"seats":[{"i":0,"x":0.499,"back":0.699,"row":0,"z":-0.272,"w":0.5},{"i":1,"x":0.499,"back":0.699,"row":0,"z":0.272,"w":0.5},{"i":2,"x":1.523,"back":1.723,"row":1,"z":-0.279,"w":0.5},{"i":3,"x":1.523,"back":1.723,"row":1,"z":0.279,"w":0.5}],"doors":[{"id":"pilot:M","side":-1,"x0":0.035,"x1":0.949,"y0":-0.507,"y1":0.591,"rects":[[0.869,0.1],[0.869,0.22],[0.869,0.34],[0.858,0.58],[0.781,0.68],[0.69,0.8],[0.598,0.92],[0.508,1.04]],"st":3},{"id":"pilot:P","side":1,"x0":0.035,"x1":0.949,"y0":-0.507,"y1":0.591,"rects":[[0.869,0.1],[0.869,0.22],[0.869,0.34],[0.858,0.58],[0.781,0.68],[0.69,0.8],[0.598,0.92],[0.508,1.04]],"st":3}],"mass":{"mtow":1166.666,"base":{"kg":887.85,"x":0.838},"cg":[0.838,0.951],"mac":[0.336,1.68],"bagKg":40,"seats":4}},
  twinf: {"v":1,"id":"twinf","label":"twin floatplane","hold":null,"cabinX1":1.546,"seats":[{"i":0,"x":0.491,"back":0.691,"row":0,"z":0,"w":0.5}],"doors":[],"mass":{"mtow":472.775,"base":{"kg":476.532,"x":0.944},"cg":[0.944,0.968],"mac":[0.483,1.5],"bagKg":0,"seats":1}},
};
// FREIGHT_CARDS-END
// ===========================================================================
// THE PILOTS YOU HIRE (G2290 PILOTS) — the roster, hiring, who flies, refusals
// by trait, a pilot's place, and skill growth from the logbook.
// futureDesigns/GAME-2026-10-06.md §9 (the spec), §R (binding: GQ13 four
// recruits on the existing bodies, no download; G-COST a one-time sign-on fee,
// no wages; GQ14 pilots are physical, the free boat home; GQ30 refusals by
// trait only, no morale); futureDesigns/game/NARRATIVE-PROMPT-PACK-2026-10-06.md
// Block 3 (the four pilots' FIXED knobs and traits: THIS FILE'S DATA, gated
// against the pack by GATE PILOTS).
// ===========================================================================
// A PILOT IS A PERSON WRAPPED AROUND A PROFILE (§9.1): the flying is PILOT-PERSONA's profile (43_pilot.js
// PILOT_PROFILES + PILOT_PROFILE_KNOBS, clamped through pilotProfile / pilotProfileSpec), one pilot, never a fork.
// The body is a Mixamo character already in the game (tools/chars_table.py; the crew's `pilotWho`): ch20 stays the
// TEST PILOT and ch02 is kept for the user's own purposes, so neither is a recruit. The words (name, tagline, bio,
// barks, "flies like", the pitch) are TEXT KEYS: draft until the user's external-AI run (GQ21) is imported
// (pilotsImportPack, Block 5's "pilots"). The portrait is null until that run too.
//
// THE CAREER BLOCK (74_career.js reserved `pilots: {}` and `roster: []` for this session; PLAYER_V / CAREER_V
// unchanged, the fields ride along):
//   career.roster: [id]              the hired pilots, in hiring order (the companion first)
//   career.pilots: { <id>: {         one row per pilot ever hired (a fired pilot keeps the row: the logbook stays)
//       hired: <clock s> | null,     null: not on the roster now (fired)
//       fee:   <the sign-on paid>,
//       aero:  <aerodrome id>,       where the pilot was left (the boat home: HOME; a flight flown: where it stopped)
//       plane: <slot> | null,        the aeroplane the pilot is WITH: their place follows it (the fleet ledger)
//       log:   [ { n, at, slot, from, to, landed, tw, t } ] } }   their logbook: every flight they flew
//   career.pilotPick: <id> | 'me'    who flies the next flight ('me' = by hand / the expert, "I fly")
//   career.pilotN: <count>           flights logged by hired pilots (the row number `n`)
//
// Pure: every operation works on a clone and returns { ok, doc, why, ... }; a refusal hands back the very document
// it was given, untouched (74_career.js's contract). No DOM, no storage, no clock, no random.
// ===========================================================================
const PILOTS_V = 1;
// G3614 (PEOPLE, the user 25 Oct): the pilots are PEOPLE (72_people.js GAME_PEOPLE, role 'pilot'): the pack's four
// tuned persons on the bodies they always wore - kit -> Brian (ch01), rafe -> Bryce (ch42), remy -> Remy, sky -> Megan
// (ch22); the names and the portraits are the official ones. The companion stays Brian until HIRE (G3618) retires it
// with the tutorial's first hire ("we were always flying solo").
const PILOTS_ORDER = peopleOf('pilot');
const PILOTS_COMPANION = PEOPLE_FROM_PACK.kit;        // arrives with the player (§9.2, the pack's COMPANION) - until G3618
const PILOTS_RESERVED = peopleOf('reserved').filter(id => GAME_PEOPLE[id].char)
  .reduce((o, id) => (o[GAME_PEOPLE[id].char] = GAME_PEOPLE[id].why, o), {});   // GQ13: not recruits (ch20 Stig, ch02 Sophie)
const PILOTS_MARKET = { all: true };                  // G3618 (HIRE, the user 25 Oct: "All 4 available"): every pilot not hired is on offer
const PILOTS_GROW = { fast: 30, steady: 60 };         // logged landings to reach the ceiling (§9.4)
const PILOTS_WEATHER = { windKt: 18 };                // a cautious pilot's limit: the surface wind at the decision
const PILOTS_SHORT_M = 300;                           // short-strip nerves: refuses strips under this (m)
const PILOTS_PAVED = ['concrete', 'asphalt'];         // paved-only: the surfaces it will use
// G-COST: the one-time sign-on fee. ECONOMY (G2260) owns the price book (econPrice('signon', id)); until it lands,
// this stub - the order is the pack's (remy the cheapest, sky the priciest; the companion comes with the opening).
const PILOTS_SIGNON_STUB = { brian: 2500, remy: 1500, bryce: 4000, megan: 7000 };
// G3618 (HIRE, the user 25 Oct: "a signing fee plus recurring cost, so we have the same model as the contract itself";
// "sign-on only, first day paid at the end of the first day, like classic paycheck"): THE WAGE, per sim day, paid at
// the END of each day a pilot is on the roster (pilotsPayroll) - never at the hire. The companion (until STORY's T6b
// retires it) works for nothing. ECONOMY's price book wins when it prices them (econPrice('wage', id)).
const PILOTS_WAGE_STUB = { brian: 250, remy: 150, bryce: 300, megan: 450 };
const PILOTS_DAY_S = 86400;
const PILOTS_PAY_UT_S = 3 * 3600;   // the payday's hour: 03:00 UT = 18:00 on the island (UT-9), the end of the working day
// G3618: THE EXPERIENCE LEVEL the hire card states (the user: "We'll state their experience level, and their skills
// ... and we'll let the player discover. It shouldn't be fully fail safe") - by the person's base profile
const PILOTS_LEVEL = { student: 'pilot.level.student', club: 'pilot.level.club', hamfist: 'pilot.level.hamfist', bush: 'pilot.level.bush', expert: 'pilot.level.expert' };

// ---- THE TRAITS: hooks, never prose (§9.3). Each names what it does; the pack's phrase is its label key. --------------
//   refuse     a refusal kind (pilotsRefusal): 'weather' | 'night' | 'short' | 'unpaved' | 'water' | 'snow'
//   keeps      the refusals this trait switches OFF ('*' every one)
//   labourK    x the repair LABOUR on an aeroplane the pilot is with, in the field (no hangar of yours around it)
//   billK      x the whole repair bill on an aeroplane the pilot is with
//   fixes      the knobs the trait holds (growth never moves them)
//   growOn     the landings that count for growth ('tw': tailwheel types only)
const PILOTS_TRAITS = {
  mechanic:             { labourK: 0.9 },
  cautious:             { refuse: 'weather' },
  'night-shy':          { refuse: 'night' },
  fearless:             { keeps: ['weather'] },
  'hard-on-airframes':  { billK: 1.1 },
  eager:                {},
  'short-field':        { fixes: ['field', 'slip'] },
  'loves-taildraggers': { growOn: 'tw' },
  'refuses-nothing':    { keeps: '*' },
  // the hooks no recruit carries today (a later pilot, or the user's text, may): GATE PILOTS fires each of them
  'short-strip-nerves': { refuse: 'short' },
  'paved-only':         { refuse: 'unpaved' },
  'no-water':           { refuse: 'water' },
  'no-snow':            { refuse: 'snow' },
};
const PILOTS_REFUSALS = ['weather', 'night', 'short', 'unpaved', 'water', 'snow'];

// ---- THE ROSTER: the pack's Block 3, verbatim in numbers (GATE PILOTS parses the pack and compares) ----------------
//   who       the chars_table key (the body; tools/chars_table.py)
//   profile   { base: a PILOT_PROFILES name, knobs: the pack's overrides } -> pilotsProfile clamps it
//   style     PILOT_STYLES name
//   traits    PILOTS_TRAITS ids (the pack's TRAITS column)
//   grow      { rate: PILOTS_GROW key, ceiling: a PILOT_PROFILES name } | null (the pack: "grows ... (ceiling: X)")
//   signOn    'stub' (the price book's, pilotsSignOn) - the companion's is 0
//   pack      what the pack left unsaid that this table decided (HANDOVER G2290 lists them)
const PILOTS_ROSTER = PILOTS_ORDER.reduce((o, id) => {
  const P = GAME_PEOPLE[id], F = P.fly;
  o[id] = Object.assign({ id, who: P.char }, id === PILOTS_COMPANION ? { companion: true } : {},
    { profile: { base: F.profile.base, knobs: Object.assign({}, F.profile.knobs) }, style: F.style, traits: F.traits.slice(),
      grow: F.grow ? Object.assign({}, F.grow) : null, portrait: peopleFace(id, 256), from: P.from },
    F.pack ? { pack: Object.assign({}, F.pack) } : {});
  return o;
}, {});

// ---- THE TEXT: draft keys until the user's AI run (GQ21); the same { t, draft } shape as CONTRACT_TEXT ------------
const PLT_ = t => ({ t, draft: true });
const PILOTS_TEXT = {
  // (G3614) the names are the people's, official (not drafts, set below); the lines stay drafts, keyed by person
  'pilot.brian.tagline': PLT_('Fixes engines, flies a little.'),
  'pilot.bryce.tagline': PLT_('Loud, brave, rough on the stick.'),
  'pilot.remy.tagline': PLT_('A brand-new licence and no hours.'),
  'pilot.megan.tagline': PLT_('Grew up landing on gravel bars.'),
  'pilot.brian.bio': PLT_('[draft] A mechanic first, a pilot second. The text comes from the narrative run.'),
  'pilot.bryce.bio': PLT_('[draft] Ex-crop-duster and airshow ground crew turned pilot.'),
  'pilot.remy.bio': PLT_('[draft] Just finished the commercial licence. Wants hours.'),
  'pilot.megan.bio': PLT_('[draft] A bush pilot from the gravel bars.'),
  'pilot.brian.pitch': PLT_('[draft] I believed in this before you did.'),
  'pilot.bryce.pitch': PLT_('[draft] Weather? I fly in it.'),
  'pilot.remy.pitch': PLT_('[draft] Give me the hours, I\'ll give you the landings.'),
  'pilot.megan.pitch': PLT_('[draft] Show me the strip. Any strip.'),
  // the eight barks (Block 3), one draft line per moment, shared until the pack writes each pilot's own
  'pilot.bark.hired': PLT_('{name} is on the roster.'),
  'pilot.bark.takeoff': PLT_('{name}: rolling.'),
  'pilot.bark.goodLanding': PLT_('{name}: nice and soft.'),
  'pilot.bark.badLanding': PLT_('{name}: that one bounced.'),
  'pilot.bark.refuse': PLT_('{name} won\'t fly this one.'),
  'pilot.bark.weather': PLT_('{name}: look at that sky.'),
  'pilot.bark.idle': PLT_('{name} is waiting by the aeroplane.'),
  'pilot.bark.longDay': PLT_('{name}: long day.'),
  // THE REFUSALS (GQ30: by trait only), one line per kind; {name} {to} {len} {hour} {wind}
  'pilot.refuse.weather': PLT_('{name} won\'t fly in this wind ({wind} kt).'),
  'pilot.refuse.night': PLT_('{name} won\'t fly a leg that ends in the dark ({hour} h).'),
  'pilot.refuse.short': PLT_('{name} won\'t land on a {len} m strip.'),
  'pilot.refuse.unpaved': PLT_('{name} only flies from paved runways.'),
  'pilot.refuse.water': PLT_('{name} won\'t land on water.'),
  'pilot.refuse.snow': PLT_('{name} won\'t land on snow.'),
  'pilot.refuse.away': PLT_('{name} is at {at}, not with the aeroplane.'),
  'pilot.refuse.boat': PLT_('{name} is at {at}: take the boat home first.'),
  // the traits' chips
  'pilot.trait.mechanic': PLT_('mechanic'), 'pilot.trait.cautious': PLT_('cautious'), 'pilot.trait.night-shy': PLT_('night-shy'),
  'pilot.trait.fearless': PLT_('fearless'), 'pilot.trait.hard-on-airframes': PLT_('hard on airframes'), 'pilot.trait.eager': PLT_('eager'),
  'pilot.trait.short-field': PLT_('short-field'), 'pilot.trait.loves-taildraggers': PLT_('loves taildraggers'),
  'pilot.trait.refuses-nothing': PLT_('refuses nothing'), 'pilot.trait.short-strip-nerves': PLT_('short-strip nerves'),
  'pilot.trait.paved-only': PLT_('paved runways only'), 'pilot.trait.no-water': PLT_('no water'), 'pilot.trait.no-snow': PLT_('no snow'),
  'pilot.trait.mechanic.how': PLT_('field repairs: labour x0.9'), 'pilot.trait.hard-on-airframes.how': PLT_('repair bills x1.1'),
  'pilot.trait.cautious.how': PLT_('refuses strong wind'), 'pilot.trait.night-shy.how': PLT_('refuses legs ending after dusk'),
  'pilot.trait.fearless.how': PLT_('no weather refusals'), 'pilot.trait.eager.how': PLT_('the cheapest sign-on, grows fast'),
  'pilot.trait.short-field.how': PLT_('short-field technique, slips'), 'pilot.trait.loves-taildraggers.how': PLT_('grows on tailwheel types'),
  'pilot.trait.refuses-nothing.how': PLT_('flies anything'),
  // G3618: the hire card's experience level and its skill chips (what a pilot is good at, never a promise)
  'pilot.level.student': PLT_('Novice: a fresh licence, few hours'), 'pilot.level.club': PLT_('Weekend pilot: some hours, gentle'),
  'pilot.level.hamfist': PLT_('Experienced, rough hands'), 'pilot.level.bush': PLT_('Bush pilot: many hours off rough strips'),
  'pilot.level.expert': PLT_('Expert'),
  'pilot.skill.short-field': PLT_('short landings'), 'pilot.skill.fearless': PLT_('big weather'), 'pilot.skill.refuses-nothing': PLT_('flies anything'),
  'pilot.skill.loves-taildraggers': PLT_('taildraggers'), 'pilot.skill.mechanic': PLT_('field repairs'), 'pilot.skill.eager': PLT_('learns fast'),
  'pilot.skill.cautious': PLT_('careful in wind'), 'pilot.skill.night-shy': PLT_('day flying only'), 'pilot.skill.hard-on-airframes': PLT_('rough on planes'),
  'pilot.wage': PLT_('{name}\'s wage'),
  'pilot.me': PLT_('I fly'), 'pilot.me.how': PLT_('by hand, or the expert autopilot'),
  'pilot.boat': PLT_('takes the boat home'),
};
for (const id of PILOTS_ORDER) PILOTS_TEXT['pilot.' + id + '.name'] = { t: peopleName(id), draft: false };
const pilotsText = (key, vars, text) => contractText(key, vars, Object.assign({}, PILOTS_TEXT, text || {}));
const pilotsName = id => pilotsText('pilot.' + id + '.name');
// an older save's pilot id (the pack's: kit / rafe / remy / sky) -> the person wearing it today
const pilotsId = id => (PILOTS_ROSTER[id] ? id : (PEOPLE_FROM_PACK[id] || id));

const plClone = o => JSON.parse(JSON.stringify(o));
const plNo = (doc, why, extra) => Object.assign({ ok: false, doc, why }, extra || {});
const plHome = doc => (doc && doc.sheds && doc.sheds[PREM_MAIN] && doc.sheds[PREM_MAIN].base) || PREM_MAIN;

// ---- THE PROFILE: base + the pack's knobs (+ growth), clamped -------------------------------------------------------
// The knob -> section map is PILOT_PROFILE_KNOBS' own when PILOT-PERSONA is in the core (train 40); before it, the
// same eleven names in PILOT-ONE's sections (43's pilotProfile reads both shapes).
const PILOTS_KNOB_SEC = { reaction: 'skill', smooth: 'skill', hamFist: 'skill', gain: 'skill', overRotate: 'quirks', flareK: 'quirks',
                          bankK: 'limits', comfortG: 'limits', field: 'technique', slip: 'technique', stepHold: 'technique', stol: 'technique' };
function pilotsKnobs() {
  if (typeof PILOT_PROFILE_KNOBS !== 'undefined') return PILOT_PROFILE_KNOBS.map(K => ({ k: K.k, sec: K.sec, kind: K.kind, lo: K.lo, hi: K.hi, d: K.d }));
  return Object.keys(PILOTS_KNOB_SEC).map(k => ({ k, sec: PILOTS_KNOB_SEC[k], kind: k === 'field' ? 'pick' : (k === 'slip' || k === 'stepHold' || k === 'stol') ? 'bool' : 'range',
                                                  d: pilotProfile('expert')[k] }));
}
// the flat knobs (pilotProfile's shape) of the pilot as signed on: the base person, the pack's knobs over it
function pilotsBaseFlat(id) {
  const R = PILOTS_ROSTER[id];
  if (!R) return null;
  const F = Object.assign({}, pilotProfile(R.profile.base));
  for (const k of Object.keys(R.profile.knobs)) F[k] = R.profile.knobs[k];
  return F;
}
// flat -> what makePilot is handed: an OBJECT profile { name, active, skill, quirks, limits, technique }, clamped
// to the knobs by pilotProfile (PILOT-PERSONA) and written back as the knobs that differ from the expert's
// (pilotProfileSpec). Before PILOT-PERSONA: the same object unclamped (the roster is in range: GATE PILOTS proves it
// against PILOT-PERSONA's own clamp).
function pilotsProfile(flat, name) {
  const o = { name: name || 'custom', active: true };
  for (const K of pilotsKnobs()) {
    const v = flat[K.k];
    if (v === undefined) continue;
    if (v === K.d || (K.d == null && v == null) || (K.d === false && !v)) continue;
    (o[K.sec] || (o[K.sec] = {}))[K.k] = v;
  }
  if (typeof pilotProfileSpec === 'function') return Object.assign({ name: o.name, active: true }, pilotProfileSpec(pilotProfile(o)));
  return o;
}

// ---- SKILL GROWTH (§9.4, PILOT-PERSONALITY §4.9): deterministic from the logbook ------------------------------------
// Each logged landing (a flight that stopped on an aerodrome, whole) moves the knobs a step toward the CEILING (a
// PILOT_PROFILES name): f = min(1, landings / PILOTS_GROW[rate]). A numeric knob moves s -> s + (c - s) f, ONLY when
// the ceiling's value is nearer the expert's than the start (a pilot never grows away from the expert: the ceiling
// caps, it never drags back; one on the far side of the expert stops at the expert's); a pick / bool takes the ceiling's at f >= 1/2; a knob a trait fixes never moves; a
// null (comfort g off: no cap) ceiling is reached through the knob's top and becomes null at f = 1. No ceiling: no
// growth. Rounded to 1e-4 so a replay is the same bytes.
function pilotsLandings(rec, R) {
  const on = (R.traits || []).map(t => (PILOTS_TRAITS[t] || {}).growOn).find(Boolean);
  return ((rec && rec.log) || []).filter(r => r && r.landed && (!on || (on === 'tw' && r.tw))).length;
}
function pilotsGrowth(id, landings) {
  const R = PILOTS_ROSTER[id];
  const s = pilotsBaseFlat(id);
  if (!R || !R.grow || !(landings > 0)) return { flat: s, f: 0 };
  const c = pilotProfile(R.grow.ceiling), E = pilotProfile('expert');
  const f = Math.min(1, landings / (PILOTS_GROW[R.grow.rate] || PILOTS_GROW.steady));
  const fixed = new Set([].concat(...(R.traits || []).map(t => (PILOTS_TRAITS[t] || {}).fixes || [])));
  const out = Object.assign({}, s);
  for (const K of pilotsKnobs()) {
    const k = K.k;
    if (fixed.has(k) || !(k in s)) continue;
    if (K.kind === 'range') {
      const top = K.hi != null ? K.hi : (k === 'comfortG' ? 2 : null);
      const num = v => (v == null ? top : v);
      const sv = num(s[k]), ev = num(E[k]);
      let cv = num(c[k]);
      if (sv == null || cv == null || ev == null) continue;
      if ((sv - ev) * (cv - ev) < 0) cv = ev;                                  // a ceiling past the expert: the expert's
      if (!(Math.abs(cv - ev) < Math.abs(sv - ev) - 1e-9)) continue;          // the ceiling must be nearer the expert
      if (f >= 1 && c[k] == null) { out[k] = null; continue; }
      out[k] = Math.round((sv + (cv - sv) * f) * 1e4) / 1e4;
    } else if (f >= 0.5 && c[k] !== s[k]) out[k] = c[k];   // the ceiling's technique (the expert's: the strip decides)
  }
  return { flat: out, f };
}
// the pilot as they fly today (the career's logbook): what makePilot is handed
function pilotsFlatOf(doc, id) {
  const rec = doc && doc.career && doc.career.pilots && doc.career.pilots[id];
  return pilotsGrowth(id, pilotsLandings(rec, PILOTS_ROSTER[id])).flat;
}
function pilotsProfileOf(doc, id) {
  const F = pilotsFlatOf(doc, id);
  return F ? pilotsProfile(F, id) : null;
}

// "FLIES LIKE": the profile in plain words (the card's line; the pack's "fliesLike" replaces it when imported)
function pilotsFliesLike(F) {
  if (!F) return '';
  const w = [];
  w.push(F.reaction <= 0.15 ? 'quick' : F.reaction <= 0.3 ? 'a beat late' : 'slow to react');
  w.push(F.smooth >= 1.3 ? 'snatchy hands' : F.smooth <= 0.85 ? 'gentle hands' : 'steady hands');
  if (F.hamFist >= 0.02) w.push('never still on the stick');
  if (F.overRotate >= 0.02) w.push('over-rotates');
  if (F.flareK <= 0.9) w.push('flares late');
  const t = [];
  if (F.field === 'short') t.push('short fields');
  if (F.field === 'normal') t.push('a normal approach everywhere');
  if (F.slip) t.push('slips every final');
  if (F.stol === true) t.push('STOL-qualified');
  if (F.glider === true) t.push('glider-rated');   // PILOT-UNIFY: the glider rating   // STOL-PILOT: the qualification (the bush pilot's; earned growing toward a qualified ceiling)
  const l = [];
  l.push(F.bankK >= 1.1 ? 'steep turns' : F.bankK <= 0.9 ? 'shallow turns' : 'normal turns');
  if (F.comfortG != null) l.push('pulls ' + F.comfortG.toFixed(2).replace(/0$/, '') + ' g at most');
  return [w.join(', '), t.join(', '), l.join(', ')].filter(Boolean).join('; ');
}

// ---- THE SIGN-ON (G-COST: one-time, no wages) --------------------------------------------------------------------
function pilotsSignOn(id) {
  if (PILOTS_ROSTER[id] && PILOTS_ROSTER[id].companion) return 0;
  if (typeof econPrice === 'function') { const p = econPrice('signon', id); if (typeof p === 'number' && isFinite(p)) return Math.max(0, Math.round(p)); }
  return PILOTS_SIGNON_STUB[id] || 0;
}

function pilotsWage(id) {
  if (!PILOTS_ROSTER[id] || PILOTS_ROSTER[id].companion) return 0;
  if (typeof econPrice === 'function') { const p = econPrice('wage', id); if (typeof p === 'number' && isFinite(p)) return Math.max(0, Math.round(p)); }
  return PILOTS_WAGE_STUB[id] || 0;
}
// the career's instant (s) - the routes' clock (78b_routes.js routeNow: the career's own day) when it is loaded, else
// the document's clock; the day number a wage counts by
const pilotsNow = (doc, now) => (typeof routeNow === 'function' ? routeNow(doc, now) : (typeof now === 'number' && isFinite(now) ? now : ((doc && doc.clock) || 0)));
const pilotsDay = (doc, now) => Math.floor((pilotsNow(doc, now) - PILOTS_PAY_UT_S) / PILOTS_DAY_S);

// ---- THE CAREER BLOCK ----------------------------------------------------------------------------------------------
function pilotsBlock(doc) {
  const c = doc.career;
  if (!c.pilots || typeof c.pilots !== 'object' || Array.isArray(c.pilots)) c.pilots = {};
  if (!Array.isArray(c.roster)) c.roster = [];
  // G3614: an older career's pack ids (kit / rafe / sky) become the people wearing them - the roster, the rows, the
  // pick and the routes' pilots (their logbooks and routes carry on)
  c.roster = c.roster.map(pilotsId);
  for (const id of Object.keys(c.pilots)) { const n = pilotsId(id); if (n !== id && !c.pilots[n]) { c.pilots[n] = c.pilots[id]; delete c.pilots[id]; } }
  if (typeof c.pilotPick === 'string' && c.pilotPick !== 'me') c.pilotPick = pilotsId(c.pilotPick);
  if (Array.isArray(c.routes)) for (const r of c.routes) if (r && typeof r.pilot === 'string') r.pilot = pilotsId(r.pilot);
  c.roster = c.roster.filter((id, i, a) => PILOTS_ROSTER[id] && a.indexOf(id) === i);
  for (const id of Object.keys(c.pilots)) {
    const P = c.pilots[id];
    if (!PILOTS_ROSTER[id] || !P || typeof P !== 'object') { delete c.pilots[id]; continue; }
    if (!Array.isArray(P.log)) P.log = [];
    if (typeof P.aero !== 'string' || !P.aero) P.aero = plHome(doc);
    if (P.plane !== null && typeof P.plane !== 'string') P.plane = null;
  }
  for (const id of c.roster) if (!c.pilots[id]) c.pilots[id] = { hired: 0, fee: 0, aero: plHome(doc), plane: null, log: [] };
  for (const id of Object.keys(c.pilots)) if (!c.roster.includes(id)) c.pilots[id].hired = null;
  if (c.pilotPick !== 'me' && !c.roster.includes(c.pilotPick)) c.pilotPick = c.roster[0] || 'me';
  if (typeof c.pilotN !== 'number' || !isFinite(c.pilotN) || c.pilotN < 0) c.pilotN = 0;
  return doc;
}
// the companion arrives with a new career (careerNew calls this; §9.2 "the first pilot comes with the opening")
function pilotsCompanion(doc) {
  const c = doc.career;
  c.roster = [PILOTS_COMPANION];
  c.pilots = { [PILOTS_COMPANION]: { hired: Math.round(doc.clock || 0), fee: 0, aero: plHome(doc), plane: null, log: [], paidDay: pilotsDay(doc) } };
  c.pilotPick = PILOTS_COMPANION;
  c.pilotN = 0;
  return doc;
}
const pilotsHired = doc => (doc && doc.career && Array.isArray(doc.career.roster)) ? doc.career.roster.filter(id => PILOTS_ROSTER[id]) : [];
// G3260 (ROUTES): a pilot on a route (78b_routes.js routeSign marks the row `route`): flies it alone - never picked, fired
// or boated home until the route ends (routeEnd frees them)
const pilotsOnRoute = (doc, id) => !!(doc && doc.career && doc.career.pilots && doc.career.pilots[id] && doc.career.pilots[id].route);

// ---- THE MARKET (G3618, the user 25 Oct: "All 4 available"): every pilot not on the roster ------------------------------
function pilotsOffers(doc) {
  const c = doc && doc.career;
  if (!c) return [];
  const hired = new Set(pilotsHired(doc));
  return PILOTS_ORDER.filter(id => !hired.has(id));
}

// ---- HIRE / FIRE --------------------------------------------------------------------------------------------------
function pilotsHire(doc, id) {
  if (!doc || !doc.career) return plNo(doc, 'not a career');
  if (!PILOTS_ROSTER[id]) return plNo(doc, 'no pilot ' + id);
  if (pilotsHired(doc).includes(id)) return plNo(doc, pilotsName(id) + ' is already on the roster');
  if (!pilotsOffers(doc).includes(id)) return plNo(doc, pilotsName(id) + ' is not looking for work right now');
  const fee = pilotsSignOn(id);
  if (doc.mode === 'career' && (doc.wallet || 0) < fee) return plNo(doc, 'the sign-on is ' + fee + ' credits; the wallet holds ' + Math.round(doc.wallet || 0));
  const d = pilotsBlock(plClone(doc)), c = d.career;
  c.roster.push(id);
  const old = c.pilots[id];
  c.pilots[id] = { hired: Math.round(d.clock || 0), fee, aero: plHome(d), plane: null, log: old ? old.log : [], paidDay: pilotsDay(d) };
  if (fee) playerCharge(d, fee, 'signon', id);
  return { ok: true, doc: d, fee, wage: pilotsWage(id), why: '' };   // (G3618: the sign-on only; the wage at each day's end)
}
// G3618: THE PAYDAY - each hired pilot is paid the wage for every day ENDED since the last payday (the first at the end
// of the hiring day), a ledger line per pilot ('wage'). A wallet that cannot cover it goes below zero: the wage is owed
// all the same (the economy's loan offer is the way out, ECON). No day ended, or nobody on wages: the same document back.
// -> { ok, doc, paid, lines: [{ id, days, sum }] }
function pilotsPayroll(doc, now) {
  if (!doc || !doc.career) return { ok: false, doc, why: 'not a career', paid: 0, lines: [] };
  const today = pilotsDay(doc, now), owed = [];
  for (const id of pilotsHired(doc)) {
    const P = doc.career.pilots && doc.career.pilots[id], w = pilotsWage(id);
    if (!P || !w) continue;
    const from = typeof P.paidDay === 'number' && isFinite(P.paidDay) ? P.paidDay : today;
    if (today > from) owed.push({ id, days: today - from, sum: w * (today - from) });
  }
  const fix = pilotsHired(doc).filter(id => doc.career.pilots[id] && typeof doc.career.pilots[id].paidDay !== 'number');
  if (!owed.length && !fix.length) return { ok: true, doc, paid: 0, lines: [] };
  const d = plClone(doc);
  for (const id of fix) d.career.pilots[id].paidDay = today;   // (a pilot hired before G3618: the payday starts now)
  let paid = 0;
  for (const o of owed) { d.career.pilots[o.id].paidDay = today; playerCharge(d, o.sum, 'wage', o.id); paid += o.sum; }
  return { ok: true, doc: d, paid, lines: owed };
}
// firing is free (G-COST); the logbook stays with the row (a re-hire brings their hours back); the next flight's
// pick falls to the roster's first, else "I fly"
function pilotsFire(doc, id) {
  if (!doc || !doc.career) return plNo(doc, 'not a career');
  if (!pilotsHired(doc).includes(id)) return plNo(doc, (PILOTS_ROSTER[id] ? pilotsName(id) : id) + ' is not on the roster');
  if (pilotsOnRoute(doc, id)) return plNo(doc, pilotsName(id) + ' flies a route: end it first');
  const d = pilotsBlock(plClone(doc)), c = d.career;
  c.roster = c.roster.filter(x => x !== id);
  c.pilots[id].hired = null; c.pilots[id].plane = null;
  if (c.pilotPick === id) c.pilotPick = c.roster[0] || 'me';
  return { ok: true, doc: d, why: '' };
}
function pilotsPick(doc, id) {
  if (!doc || !doc.career) return plNo(doc, 'not a career');
  if (id !== 'me' && !pilotsHired(doc).includes(id)) return plNo(doc, id + ' is not on the roster');
  if (id !== 'me' && pilotsOnRoute(doc, id)) return plNo(doc, pilotsName(id) + ' flies a route');
  const d = plClone(doc);
  d.career.pilotPick = id;
  return { ok: true, doc: d, why: '' };
}
const pilotsPicked = doc => {
  const c = doc && doc.career;
  if (!c) return 'me';
  const free = pilotsHired(doc).filter(id => !pilotsOnRoute(doc, id));     // (G3260: a route's pilot flies it alone)
  return c.pilotPick === 'me' ? 'me' : (free.includes(c.pilotPick) ? c.pilotPick : (free[0] || 'me'));
};

// ---- PILOTS ARE PHYSICAL (GQ14) ------------------------------------------------------------------------------------
// A pilot is where their last aeroplane is: with `plane` set, the fleet ledger's place of that aeroplane (it follows
// it: "bring it home" brings them too); else where they were left (`aero`). -> aerodrome id
function pilotsPlace(doc, id) {
  const P = doc && doc.career && doc.career.pilots && doc.career.pilots[id];
  if (!P) return plHome(doc);
  if (P.plane && doc.fleet && doc.fleet[P.plane]) { const W = playerWhere(doc, P.plane); if (W.aero) return W.aero; }
  return P.aero || plHome(doc);
}
// "TAKES THE BOAT HOME": free, to HOME, between flights (never while flying: the page offers it on the ground only)
function pilotsBoatHome(doc, id) {
  if (!pilotsHired(doc).includes(id)) return plNo(doc, id + ' is not on the roster');
  if (pilotsOnRoute(doc, id)) return plNo(doc, pilotsName(id) + ' flies a route: end it first');
  const home = plHome(doc);
  if (pilotsPlace(doc, id) === home) return plNo(doc, pilotsName(id) + ' is already at ' + placeWord(home));
  const d = plClone(doc), P = d.career.pilots[id];
  P.aero = home; P.plane = null;
  return { ok: true, doc: d, why: '' };
}

// ---- REFUSALS (GQ30: by trait only) ----------------------------------------------------------------------------------
// leg: { to: CONTRACT_FIELDS row (len, surf, alti) | id, from?: row | id, gear: stripGear's word, windKt?, endHour?,
//        duskH?, dawnH? (G2665: the day's almanac), night?: true + nightHour? (G2665: the leg is a night job's window) }
// -> null (flies it) | { kind, trait, key, vars, why }. In the pilot's trait order; 'refuses-nothing' keeps every
// one; 'fearless' keeps the weather. An unknown wind or hour refuses nothing (the decision needs the fact).
function pilotsRefusal(id, leg) {
  const R = PILOTS_ROSTER[id];
  if (!R || !leg) return null;
  const T = R.traits.map(t => PILOTS_TRAITS[t] || {});
  if (T.some(t => t.keeps === '*')) return null;
  const kept = new Set([].concat(...T.map(t => Array.isArray(t.keeps) ? t.keeps : [])));
  const F = x => (typeof x === 'string' ? (CONTRACT_FIELDS[x] || null) : x) || null;
  const to = F(leg.to), from = F(leg.from), gear = leg.gear || 'wheels';
  const ends = [to, from].filter(Boolean);
  const name = pilotsName(id);
  const fires = {
    weather: () => typeof leg.windKt === 'number' && leg.windKt > PILOTS_WEATHER.windKt ? { wind: Math.round(leg.windKt) } : null,
    // (G2665 NIGHT-OPS) the night is the almanac's when the leg carries it (07b dayDuskDawnH: duskH / dawnH), else the
    // constants; the hour wraps midnight (a leg ending at 01:00 ends in the night); `night: true` - the leg is a night
    // job's (its window: the tracked contract asks for a night arrival), refused whatever the hour now
    night: () => {
      const dusk = typeof leg.duskH === 'number' ? leg.duskH : CONTRACT_DUSK_H, dawn = typeof leg.dawnH === 'number' ? leg.dawnH : CONTRACT_DAWN_H;
      if (leg.night === true) return { hour: typeof leg.nightHour === 'number' ? (((leg.nightHour % 24) + 24) % 24).toFixed(1) : dusk.toFixed(1) };
      if (typeof leg.endHour !== 'number' || !isFinite(leg.endHour)) return null;
      const h = ((leg.endHour % 24) + 24) % 24;
      return h >= dusk || h < dawn ? { hour: h.toFixed(1) } : null;
    },
    short: () => { const s = ends.find(e => e.surf !== 'water' && e.len > 0 && e.len < PILOTS_SHORT_M); return s ? { len: s.len, to: s.name } : null; },
    unpaved: () => { const s = ends.find(e => e.surf !== 'water' && !PILOTS_PAVED.includes(e.surf)); return s ? { to: s.name } : null; },
    water: () => (gear === 'floats' || gear === 'amphibian' || ends.some(e => e.surf === 'water')) ? {} : null,
    snow: () => (gear === 'skis' || ends.some(e => e.alti || e.surf === 'snow')) ? {} : null,
  };
  for (let i = 0; i < R.traits.length; i++) {
    const k = T[i].refuse;
    if (!k || kept.has(k)) continue;
    const v = fires[k]();
    if (v) {
      const vars = Object.assign({ name }, v);
      return { kind: k, trait: R.traits[i], key: 'pilot.refuse.' + k, vars, why: pilotsText('pilot.refuse.' + k, vars) };
    }
  }
  return null;
}
// can THIS pilot fly THIS aeroplane now? The refusals, then the place: the pilot must be where the aeroplane is
// (`at`: its aerodrome; the page passes playerRollFrom's). Away from it: refused, and when the aeroplane is at HOME
// the boat brings them (`boat: true`). "I fly" ('me') is never refused.
function pilotsCanFly(doc, id, at, leg) {
  if (id === 'me') return { ok: true, why: '' };
  if (!pilotsHired(doc).includes(id)) return { ok: false, kind: 'roster', why: id + ' is not on the roster' };
  if (pilotsOnRoute(doc, id)) return { ok: false, kind: 'route', why: pilotsName(id) + ' flies a route' };
  const r = pilotsRefusal(id, leg);
  if (r) return { ok: false, kind: r.kind, trait: r.trait, key: r.key, vars: r.vars, why: r.why };
  const here = pilotsPlace(doc, id);
  if (at && here !== at) {
    const boat = at === plHome(doc);
    const F = CONTRACT_FIELDS[here];
    const vars = { name: pilotsName(id), at: F ? F.name : fieldName(here) };
    const key = boat ? 'pilot.refuse.boat' : 'pilot.refuse.away';
    return { ok: false, kind: 'away', key, vars, boat, why: pilotsText(key, vars) };
  }
  return { ok: true, why: '' };
}

// ---- THE FLIGHT'S END: the logbook, the place, growth ---------------------------------------------------------------
// f: { pilot: id | 'me', slot, from, to, landed (stopped on an aerodrome, whole), tw (a tailwheel type), t (s) }.
// Call it AFTER the fleet ledger moved the aeroplane (playerArrive): the flyer goes WITH the aeroplane (plane = slot,
// aero = where it now stands); anyone else who was with that aeroplane stays where it left from. An unsaved build
// (no slot): the flyer is left at the stop, or at the field it left from.
function pilotsOnFlightEnd(doc, f) {
  if (!doc || !doc.career || !f) return plNo(doc, 'not a career');
  const d = pilotsBlock(plClone(doc)), c = d.career;
  const who = f.pilot && f.pilot !== 'me' && c.roster.includes(f.pilot) ? f.pilot : null;
  const fromAero = f.from || null;
  if (f.slot) for (const id of c.roster) {
    const P = c.pilots[id];
    if (id !== who && P.plane === f.slot && !P.route) { P.aero = fromAero || pilotsPlace(doc, id); P.plane = null; }   // (G3260: a route's pilot stays bound)
  }
  if (!who) return { ok: true, doc: d, why: '', logged: null };
  const P = c.pilots[who];
  const row = { n: ++c.pilotN, at: Math.round(d.clock || 0), slot: f.slot || null, from: f.from || null, to: f.to || null,
                landed: !!f.landed, tw: !!f.tw, t: Math.max(0, Math.round(+f.t || 0)) };
  P.log.push(row);
  if (f.slot && d.fleet && d.fleet[f.slot]) { P.plane = f.slot; P.aero = playerWhere(d, f.slot).aero || P.aero; }
  else { P.plane = null; P.aero = (f.landed && f.to) || f.from || P.aero; }
  return { ok: true, doc: d, why: '', logged: row };
}

// ---- THE TRAITS' MONEY HOOKS: the repair bill (DMG-D5's labour lines x playerLabourFactor) --------------------------
// -> { labour, bill }: the factors for a repair on `slot`, from the pilot WITH it (pilots.plane). The mechanic's
// labour counts in the field only (no hangar of yours around the aeroplane: playerWhere kind 'out' / 'away').
function pilotsRepairK(doc, slot) {
  const out = { labour: 1, bill: 1, pilot: null };
  const c = doc && doc.career;
  if (!c || !slot) return out;
  const id = pilotsHired(doc).find(x => c.pilots[x] && c.pilots[x].plane === slot);
  if (!id) return out;
  out.pilot = id;
  const field = playerWhere(doc, slot).kind !== 'in';
  for (const t of PILOTS_ROSTER[id].traits) {
    const T = PILOTS_TRAITS[t] || {};
    if (T.labourK && field) out.labour *= T.labourK;
    if (T.billK) out.bill *= T.billK;
  }
  return out;
}

// ---- THE CARD (the Pilots tab's model; text resolved, nothing the DOM computes) ------------------------------------
function pilotsCard(doc, id, world) {
  const R = PILOTS_ROSTER[id];
  if (!R) return null;
  const hired = pilotsHired(doc).includes(id);
  const rec = doc && doc.career && doc.career.pilots && doc.career.pilots[id];
  const landings = pilotsLandings(rec, R);
  const G = pilotsGrowth(id, landings);
  const at = hired ? pilotsPlace(doc, id) : null;
  const L = (world && world.aerodromes) || [];
  const atRow = at ? (L.find(a => a.id === at) || CONTRACT_FIELDS[at] || null) : null;
  const name = pilotsName(id);
  const initials = name.split(/\s+/).map(s => s[0] || '').join('').slice(0, 2).toUpperCase();
  return {
    id, who: R.who, name, initials, portrait: R.portrait || null, companion: !!R.companion,
    bg: typeof peopleBg === 'function' ? peopleBg(id) : null,   // G3620: behind the head in a LARGE display only
    tagline: pilotsText('pilot.' + id + '.tagline'), bio: pilotsText('pilot.' + id + '.bio'), pitch: pilotsText('pilot.' + id + '.pitch'),
    fliesLike: (PILOTS_TEXT['pilot.' + id + '.flies'] && !PILOTS_TEXT['pilot.' + id + '.flies'].draft) ? pilotsText('pilot.' + id + '.flies') : pilotsFliesLike(G.flat),
    style: R.style,
    traits: R.traits.map(t => ({ id: t, label: pilotsText('pilot.trait.' + t), how: PILOTS_TEXT['pilot.trait.' + t + '.how'] ? pilotsText('pilot.trait.' + t + '.how') : '' })),
    level: pilotsText(PILOTS_LEVEL[R.profile.base] || 'pilot.level.club'),
    skills: R.traits.map(t => (PILOTS_TEXT['pilot.skill.' + t] ? pilotsText('pilot.skill.' + t) : pilotsText('pilot.trait.' + t))),
    signOn: pilotsSignOn(id), wage: pilotsWage(id), hired, onOffer: !hired && pilotsOffers(doc).includes(id),
    at, atName: atRow ? (atRow.name || fieldName(at)) : null, atXZ: atRow ? [atRow.c ? atRow.c[0] : atRow.x, atRow.c ? atRow.c[1] : atRow.z] : null,
    plane: rec && hired ? rec.plane || null : null, route: rec && hired ? rec.route || null : null,
    flights: rec ? rec.log.length : 0, landings, grown: Math.round(G.f * 100), ceiling: R.grow ? R.grow.ceiling : null,
    picked: pilotsPicked(doc) === id,
  };
}

// ---- THE IMPORT (Block 5's "pilots"): the user's AI run over the draft keys; ids must be the roster's ---------------
function pilotsImportPack(pack, text) {
  const T = plClone(text || PILOTS_TEXT), why = [];
  const put = (k, s) => { if (typeof s === 'string' && s) T[k] = { t: s, draft: false }; };
  for (const p of ((pack && pack.pilots) || [])) {
    const id = p && pilotsId(p.id);
    if (!p || !PILOTS_ROSTER[id]) { why.push('no pilot ' + (p && p.id)); continue; }
    const b = 'pilot.' + id + '.';
    // (G3614: the name is the person's own, never the pack's)
    put(b + 'tagline', p.tagline); put(b + 'bio', p.backstory); put(b + 'voice', p.voice);
    put(b + 'flies', p.fliesLike); put(b + 'pitch', p.pitch);
    for (const k of Object.keys(p.barks || {})) put(b + 'bark.' + k, p.barks[k]);
  }
  return { ok: !why.length, text: T, why };
}
// ===========================================================================
// FREIGHT-LOAD (G2345-G2349) — THE FITTING INTERFACE'S PURE HALF: THE PLAYER'S HAND ON THE PACKER'S PROPOSAL.
// futureDesigns/game/FREIGHT-2026-10-07.md §2 and §4 (RULED by the user, 7 Oct): no loading time, no crew, no load
// failure - but THE FITTING INTERFACE. The packer proposes (76_freight.js freightPack); the player may move an item,
// leave it on the ground, turn it, take an EMPTY seat out or put it back ("if the load fits, nobody cares whether a
// seat is there"), and ask for the packer's answer again. The report is freightReport's, live. Out of range (the
// CG, the MTOW, a floor) is REPORTED, NEVER REFUSED: the aeroplane flies what you loaded.
//
// WHAT IS REFUSED is only what is physically impossible (each refusal says why):
//   the door     an item no door of this aeroplane takes never goes aboard (freightDoorAny)
//   the hold     a box stands inside the hold's clear section at every station it spans (freightHoldFits), on the
//                highest thing under it: the floor, or WHOLLY on one stackable item (the packer's own rule - an
//                overhang or a bridge does not stand); nothing on a drum or a stretcher
//   the room     clear of the seats still in, the occupants and the other items
//   the stack    an item carrying another is not pulled from under it (move the top one first)
//   the seats    the pilot's seat and an occupied seat stay in; a seat goes back only where nothing stands
// THE SNAP: an item's fore end on the hold's stations and their middles (FREIGHT_PACK.step, the packer's grid built
// on card.hold.dx), across on FREIGHT_PACK.zStep; a drop near a wall slides off it to the clear section (the room at
// that height), a drop on a stackable item stays wholly on it.
//
// THE SESSION (a plain object, the view's state; nothing here mutates its inputs):
//   { v, card: id, pax, seatsOut: [i], items: [freightItem] (the whole load, bulk split), placed: [row] }
//   a row is freightPack's placed row: { id, kind, kg, dims, stack, at: {x0..z1}, on, door, how, space }
//   the items not placed are ON THE GROUND (freightLoadAshore)
// ACCEPT (freightLoadRecord / freightLoadAccept) writes THE PLACEMENT into the career document (`career.load`):
// the items aboard with their boxes, the seats out, the passengers, the contract / stage / sub it was loaded for and
// the airframe's slot and design. CAREER-WIRE's stop (careerStopRecord's `items`) reads it - the load is the items,
// not a typed number - and FREIGHT-STRAP (G2400) reads `freightAccepted(doc)`: every item's box and centre in the
// card's frame (the gen frame: x m aft of the windscreen-base ring, y up, z to the right - the frame def.nodes are
// built in) and its kilos, which become the point masses and the strapped props.
//
// Pure: no DOM, storage, clock or random (GATE FREIGHT scans for each). Reads 76_freight.js, 74_ / 75_.
// ===========================================================================

const FREIGHT_LOAD_V = 1;
const flR3 = v => Math.round(v * 1000) / 1000;
const flClone = o => JSON.parse(JSON.stringify(o));
const flNo = (why, extra) => Object.assign({ ok: false, why }, extra || {});
const flBox = r => ({ x0: r.at.x0, x1: r.at.x1, y0: r.at.y0, y1: r.at.y1, z0: r.at.z0, z1: r.at.z1 });
const flOverXZ = (p, q) => p.x0 < q.x1 - 1e-6 && q.x0 < p.x1 - 1e-6 && p.z0 < q.z1 - 1e-6 && q.z0 < p.z1 - 1e-6;
const flSameDims = (a, b) => Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6 && Math.abs(a[2] - b[2]) < 1e-6;
// the seats the player may take out: empty ones (never the pilot's, never a passenger's)
function flSeatsOutOk(card, pax, out) {
  const ok = new Set(((card && card.seats) || []).filter(s => s.i > 0 && s.i > pax).map(s => s.i));
  return [...new Set((out || []).map(v => v | 0))].filter(i => ok.has(i)).sort((a, b) => a - b);
}

// ---- THE SESSION ---------------------------------------------------------------------------------------------
// freightLoadNew(card, items, { pax, seatsOut }) -> the session, the packer's proposal placed
function freightLoadNew(card, items, opts) {
  const o = opts || {}, pax = Math.max(0, o.pax | 0);
  const its = freightSplit(items || []);
  const seatsOut = flSeatsOutOk(card, pax, o.seatsOut);
  const P = freightPack(card, its, { pax, seatsOut });
  return { v: FREIGHT_LOAD_V, card: (card && card.id) || null, pax, seatsOut, items: its, placed: P.placed };
}
// G2404 (SEATS-OUT; the user, 4 Nov: "cargo missions should allow for removing the back seats temporarily"): THE PROPOSAL
// THE VIEW OPENS ON AND A STOP TAKES. Every seat in when the whole load fits legally that way; else only the EMPTY seats it
// needs come out, the back row first (seat order runs front to back), when that makes the whole load legal - within the
// MTOW, the certified CG range, the floors and the placard (freightFits). A loading only possible out of limits is never
// PROPOSED: the seats stay in, what does not fit stays on the ground, and the player's hand may still take a seat out (red and
// allowed). A passenger's seat never goes. The seats out live in the session and its record only, never in the build:
// they come back when the record leaves (freightLoadSettle).
function freightLoadBest(card, items, opts) {
  const o = opts || {}, pax = Math.max(0, o.pax | 0);
  const base = freightLoadNew(card, items, { pax });
  const F = freightFits(card, base.items, { pax });
  if (!F.ok || !F.seatsOut.length) return base;
  const empty = flSeatsOutOk(card, pax, F.seatsOut).sort((a, b) => b - a);
  for (let k = 1; k <= empty.length; k++) {
    const st = freightLoadNew(card, base.items, { pax, seatsOut: empty.slice(0, k) });
    if (st.placed.length === st.items.length && freightLoadReport(card, st).ok) return st;
  }
  return freightLoadNew(card, base.items, { pax, seatsOut: F.seatsOut });
}
// "Propose again": the packer's answer for the load, the passengers and the seats as they are now
function freightLoadPropose(card, st) {
  return freightLoadNew(card, st.items, { pax: st.pax, seatsOut: st.seatsOut });
}
// the items on the ground (not aboard), each with why the packer left it (no door / no room) when it did
function freightLoadAshore(card, st) {
  const on = new Set(st.placed.map(p => p.id));
  return st.items.filter(it => !on.has(it.id)).map(it => {
    const d = card && card.hold ? freightDoorAny(card, it) : { ok: false, why: 'this aeroplane has no hold' };
    return Object.assign({}, it, { door: !!d.ok, why: d.ok ? '' : (d.why || it.id + ' passes no door') });
  });
}
// THE REPORT: freightReport's own (the parity GATE FREIGHT holds), plus what stays on the ground
function freightLoadReport(card, st) {
  const R = freightReport(card, st.placed, { pax: st.pax, seatsOut: st.seatsOut });
  const ash = freightLoadAshore(card, st);
  return Object.assign(R, { ashore: ash.map(a => a.id), ashoreKg: freightKg(ash), aboard: st.placed.length, items: st.items.length });
}

// ---- THE HAND: where an item would go, and why not ------------------------------------------------------------
// freightLoadTarget(card, st, id, want) -> { ok, row, why }
//   want: { x, z } the item's middle the pointer asks for (card frame, m), turn: true for a quarter turn about the
//   vertical from its present orientation (or the kind's first, from the ground)
function freightLoadTarget(card, st, id, want) {
  const H = card && card.hold;
  if (!H) return flNo('this aeroplane has no hold');
  const it = st.items.find(q => q.id === id);
  if (!it) return flNo('no item ' + id);
  const door = freightDoorAny(card, it);
  if (!door.ok) return flNo(it.id + ' (' + it.dims.join(' x ') + ' m) passes no door of this aeroplane', { door: false });
  const cur = st.placed.find(p => p.id === id);
  const atop = st.placed.filter(p => p.on === id);
  if (atop.length) return flNo(atop.map(p => p.id).join(', ') + ' is on it: move that first');
  let L = cur ? [flR3(cur.at.x1 - cur.at.x0), flR3(cur.at.y1 - cur.at.y0), flR3(cur.at.z1 - cur.at.z0)] : frOrients(it)[0];
  if (want && want.turn) L = [L[2], L[1], L[0]];
  if (!frOrients(it).some(o => flSameDims(o, L))) return flNo(it.id + ' does not lie that way');   // (a turn keeps the height: always one of the kind's)
  const [lx, ly, lz] = L, P = FREIGHT_PACK, xHi = H.x0 + H.n * H.dx;
  if (lx > xHi - H.x0 + 1e-9) return flNo(it.id + ' is longer than the hold');
  const wx = want && isFinite(want.x) ? +want.x : 0.5 * (H.x0 + xHi), wz = want && isFinite(want.z) ? +want.z : 0;
  // THE SNAP: the fore end on the packer's grid (the stations and their middles), inside the hold's length
  let x0 = H.x0 + Math.round((wx - lx / 2 - H.x0) / P.step) * P.step;
  x0 = flR3(Math.max(H.x0, Math.min(x0, H.x0 + Math.floor((xHi - lx - H.x0) / P.step + 1e-9) * P.step)));
  const x1 = flR3(x0 + lx);
  let z0 = flR3(Math.round((wz - lz / 2) / P.zStep) * P.zStep);
  const others = st.placed.filter(p => p.id !== id);
  // WHAT IT RESTS ON: the highest thing under its footprint - the floor, or the top of an item
  const floorY = freightRestY(card, x0, x1);
  if (floorY == null) return flNo('off the hold');
  const fp = { x0, x1, z0, z1: z0 + lz };
  const under = others.filter(p => flOverXZ(fp, p.at));
  let y0 = floorY, sup = null;
  const top = under.reduce((m, p) => Math.max(m, p.at.y1), -Infinity);
  if (top > floorY + 1e-6) {
    // on the item under its middle (the largest overlap): wholly on it, so the footprint slides onto it
    const ov = p => Math.max(0, Math.min(fp.x1, p.at.x1) - Math.max(fp.x0, p.at.x0)) * Math.max(0, Math.min(fp.z1, p.at.z1) - Math.max(fp.z0, p.at.z0));
    sup = under.filter(p => p.at.y1 > top - 1e-6).sort((a, b) => ov(b) - ov(a))[0];
    if (!sup.stack) return flNo('nothing goes on the ' + sup.id + ' (' + sup.kind + ')');
    if (lx > sup.at.x1 - sup.at.x0 + 1e-6 || lz > sup.at.z1 - sup.at.z0 + 1e-6) return flNo(it.id + ' is bigger than the ' + sup.id + ' under it: it would not stand');
    if (fp.x0 < sup.at.x0 - 1e-9 || fp.x1 > sup.at.x1 + 1e-9) return flNo(it.id + ' overhangs the ' + sup.id + ': it would not stand');
    z0 = flR3(Math.max(sup.at.z0, Math.min(z0, sup.at.z1 - lz)));
    y0 = sup.at.y1;
  }
  const y1 = flR3(y0 + ly);
  // THE HOLD'S WALLS at that height: off the wall to the clear section
  const zm = frZMax(card, x0, x1, y0, y1);
  if (zm < 0) return flNo('no room for ' + it.id + ' there: the hold closes above it');
  if (zm < lz / 2 - 1e-8) return flNo('no room for ' + it.id + ' there: ' + (zm < 0.05 ? 'the roof is too low' : 'the hold is ' + Math.round(200 * zm) + ' cm wide at that height'));
  z0 = flR3(Math.max(-zm, Math.min(z0, zm - lz)));
  if (sup && (z0 < sup.at.z0 - 1e-9 || z0 + lz > sup.at.z1 + 1e-9)) return flNo('the ' + sup.id + ' is against the wall there: ' + it.id + ' would not stand on it');
  const at = { x0, x1, y0: flR3(y0), y1, z0, z1: flR3(z0 + lz) };
  if (!freightHoldFits(card, at)) return flNo('no room for ' + it.id + ' there');
  // CLEAR OF THE SEATS STILL IN, THE OCCUPANTS AND THE OTHER ITEMS
  const ob = freightObstacles(card, freightSeats(card, st)).find(q => frOverlap(at, q));
  if (ob) return flNo(/^occupant/.test(ob.id) ? (ob.seat === 0 ? 'the pilot is there' : 'the passenger in seat ' + ob.seat + ' is there') : 'seat ' + ob.seat + ' is there (an empty seat can be taken out)');
  const hit = others.find(q => frOverlap(at, q.at));
  if (hit) return flNo('the ' + hit.id + ' is there');
  const spaces = freightSpaces(card);
  return { ok: true, why: '', row: { id: it.id, kind: it.kind, kg: it.kg, dims: it.dims, stack: it.stack && FREIGHT_KINDS[it.kind].stack,
                                     at, on: sup ? sup.id : null, door: door.door, how: door.how,
                                     space: frSpaceOf(spaces, 0.5 * (at.x0 + at.x1)) } };
}
// the move itself -> { ok, st, row, why } (the session unchanged on a refusal)
function freightLoadMove(card, st, id, want) {
  const t = freightLoadTarget(card, st, id, want);
  if (!t.ok) return Object.assign({ st }, t);
  const placed = st.placed.filter(p => p.id !== id).concat([t.row]);
  return { ok: true, why: '', row: t.row, st: Object.assign({}, st, { placed }) };
}
// LEFT ON THE GROUND: an item taken out of the aeroplane (refused only from under another)
function freightLoadUnload(card, st, id) {
  if (!st.placed.some(p => p.id === id)) return { ok: true, why: '', st };
  const atop = st.placed.filter(p => p.on === id);
  if (atop.length) return { ok: false, why: atop.map(p => p.id).join(', ') + ' is on it: move that first', st };
  return { ok: true, why: '', st: Object.assign({}, st, { placed: st.placed.filter(p => p.id !== id) }) };
}
// A SEAT OUT / IN (ruled: the player chooses; only an empty seat goes, and it goes back only where nothing stands)
function freightLoadSeat(card, st, i, out) {
  const s = ((card && card.seats) || []).find(q => q.i === (i | 0));
  if (!s) return { ok: false, why: 'no seat ' + i, st };
  const isOut = st.seatsOut.includes(s.i), want = out == null ? !isOut : !!out;
  if (want === isOut) return { ok: true, why: '', st };
  if (want) {
    if (s.i === 0) return { ok: false, why: 'the pilot\'s seat stays', st };
    if (s.i <= st.pax) return { ok: false, why: 'a passenger sits in seat ' + s.i, st };
    return { ok: true, why: '', st: Object.assign({}, st, { seatsOut: flSeatsOutOk(card, st.pax, st.seatsOut.concat([s.i])) }) };
  }
  const back = Object.assign({}, st, { seatsOut: st.seatsOut.filter(v => v !== s.i) });
  const ob = freightObstacles(card, freightSeats(card, back)).filter(q => q.seat === s.i);
  const hit = st.placed.find(p => ob.some(q => frOverlap(p.at, q)));
  if (hit) return { ok: false, why: 'the ' + hit.id + ' stands where seat ' + s.i + ' goes: move it first', st };
  return { ok: true, why: '', st: back };
}

// ---- ACCEPT: THE PLACEMENT INTO THE CAREER'S RECORD ------------------------------------------------------------
// freightLoadRecord(card, st, ctx) -> the accepted load: ctx { slot, contract, stage, sub } (the airframe and the
// job's open sub it was loaded for). The items aboard keep their boxes; the ones left on the ground are named.
function freightLoadRecord(card, st, ctx) {
  const c = ctx || {}, R = freightLoadReport(card, st);
  const ash = freightLoadAshore(card, st);
  return {
    v: FREIGHT_LOAD_V, slot: c.slot != null ? String(c.slot) : null, design: (card && card.id) || st.card || null,
    contract: c.contract || null, stage: c.stage != null ? c.stage | 0 : null, sub: c.sub != null ? c.sub | 0 : null,
    pax: st.pax, seatsOut: st.seatsOut.slice(),
    items: st.placed.map(p => ({ id: p.id, kind: p.kind, kg: p.kg, dims: p.dims.slice(), at: Object.assign({}, p.at), on: p.on || null, space: p.space || null })),
    ashore: ash.map(a => ({ id: a.id, kind: a.kind, kg: a.kg, dims: a.dims.slice() })),
    kg: R.cargoKg, mass: R.mass.kg, cg: { x: R.cg.x, pct: R.cg.pct }, ok: R.ok, why: R.why.slice(),
  };
}
// -> { ok, doc, rec, why }: the career document with `career.load` = the record (a copy; the input untouched)
function freightLoadAccept(doc, card, st, ctx) {
  if (!doc || !doc.career) return { ok: false, doc, rec: null, why: 'not a career' };
  const rec = freightLoadRecord(card, st, ctx);
  const d = flClone(doc);
  d.career.load = rec;
  return { ok: true, doc: d, rec, why: '' };
}
// THE ACCEPTED LOAD, AS FREIGHT-STRAP READS IT: a career document (or the record itself, the sandbox's) ->
// { slot, design, contract, stage, sub, pax, seatsOut, items: [{ id, kind, kg, dims, at, c: [x, y, z], on, space }],
//   ashore, kg, cg, ok } or null. `c` is the box's centre in the card's frame (the gen frame of def.nodes).
function freightAccepted(doc) {
  const r = doc && (doc.career ? doc.career.load : (Array.isArray(doc.items) && doc.v ? doc : null));
  if (!r || typeof r !== 'object' || !Array.isArray(r.items)) return null;
  const out = flClone(r);
  out.items = out.items.filter(p => p && p.at && isFinite(p.kg)).map(p =>
    Object.assign(p, { c: [flR3(0.5 * (p.at.x0 + p.at.x1)), flR3(0.5 * (p.at.y0 + p.at.y1)), flR3(0.5 * (p.at.z0 + p.at.z1))] }));
  out.kg = freightKg(out.items);
  if (!Array.isArray(out.ashore)) out.ashore = [];
  if (!Array.isArray(out.seatsOut)) out.seatsOut = [];
  return out;
}
// the session again from an accepted record (the view reopened on the same job): the items aboard where they were,
// the rest on the ground
function freightLoadFromRecord(card, rec) {
  const items = freightSplit((rec.items || []).concat(rec.ashore || []));
  const pax = Math.max(0, rec.pax | 0), spaces = freightSpaces(card);
  const placed = (rec.items || []).map(p => {
    const it = items.find(q => q.id === p.id) || freightItem(p);
    const d = freightDoorAny(card, it);
    return { id: it.id, kind: it.kind, kg: it.kg, dims: it.dims, stack: it.stack && FREIGHT_KINDS[it.kind].stack, at: Object.assign({}, p.at),
             on: p.on || null, door: d.door, how: d.how, space: p.space === 'pod' ? 'pod' : frSpaceOf(spaces, 0.5 * (p.at.x0 + p.at.x1)) };   // (G3464: the pod's own)
  });
  return { v: FREIGHT_LOAD_V, card: card.id, pax, seatsOut: flSeatsOutOk(card, pax, rec.seatsOut), items, placed };
}

// ---- THE CAREER'S SIDE --------------------------------------------------------------------------------------------
// the airframe's card: the career's airframe row (PROCURE's design), else a build envelope's factory row (a model
// taken in the sandbox), else null (a player's own build: its hold is not measured - FREIGHT-MODEL's open point)
function freightLoadCard(doc, slot, env) {
  const A = doc && doc.career && doc.career.airframes && slot != null ? doc.career.airframes[slot] : null;
  const id = (A && A.design) || (env && env.log && env.log.factory && env.log.factory.design) || null;
  return (id && typeof FREIGHT_CARDS !== 'undefined' && FREIGHT_CARDS[id]) || null;
}
// what the loading view opens on in the career: the tracked contract's current stage's load -> { items, pax, ctx,
// rec (the accepted placement for this very sub and airframe, to reopen on), why }
function freightLoadJob(doc, slot) {
  const L = typeof careerTrackedLoad === 'function' ? careerTrackedLoad(doc) : null;
  if (!L) return { items: [], pax: 0, ctx: null, rec: null, why: 'no tracked contract with a load: open the MAP' };
  const C = doc.career.contracts, live = C.live[C.tracked] || { stage: 0 };
  const ctx = { slot: slot != null ? String(slot) : null, contract: C.tracked, stage: live.stage | 0, sub: L.sub };
  const r = doc.career.load;
  const same = r && r.contract === ctx.contract && r.stage === ctx.stage && r.sub === ctx.sub && r.slot === ctx.slot;
  return { items: L.items || [], pax: L.pax || 0, kg: L.kg || 0, ctx, rec: same ? r : null,
           why: (L.items && L.items.length) ? '' : (L.pax ? 'passengers only: they board, they don\'t fit' : 'no items in this load') };
}
// the stop record's items: the accepted load when it rides THIS airframe (else null: the typed kilos, the fallback)
function freightStopItems(doc, slot) {
  const A = freightAccepted(doc);
  if (!A || (slot != null && A.slot != null && A.slot !== String(slot))) return null;
  return A.items.map(p => (p.space === 'pod' ? { id: p.id, kind: p.kind, kg: p.kg, dims: p.dims, space: 'pod' } : { id: p.id, kind: p.kind, kg: p.kg, dims: p.dims }));   // (G3464: the pod's items say so)
}
// after a stop: the accepted load leaves the record once the sub it was loaded for is done (delivered), its contract
// is no longer accepted or its stage has moved on -> the document (a copy when it changes)
function freightLoadSettle(doc) {
  const r = doc && doc.career && doc.career.load;
  if (!r) return doc;
  const C = doc.career.contracts, L = C && C.live && C.live[r.contract];
  const open = C && C.accepted.includes(r.contract) && L && (L.stage | 0) === r.stage && !(L.subs && L.subs[r.sub]);
  if (open) return doc;
  const d = flClone(doc);
  delete d.career.load;
  return d;
}
// ===========================================================================
// THE ROUTES (G3260-G3269 ROUTES) - a plane + a hired pilot + an A <-> B schedule, paid on the sim clock.
// futureDesigns/game/GAME-PLAN-2026-10-15.md §R (the user: "pay per trip or round trip, with a first down payment"),
// §3 T6 (the water job: "assign this plane to a route?" with a pilot and a big commitment fee; the Cub leaves for its
// route, "the cub disappears and you're back with only the ultralight"), §5.3 (the mechanism).
// ===========================================================================
// THE SHAPE: `career.routes: [route]` rides the career block (74_career.js careerNormalise calls routesBlock; CAREER_V
// unchanged: a field added, an older game carries it untouched). A route:
//   { id: 'rt<n>', plane: <fleet slot>, pilot: <hired id>, a, b: <aerodrome ids>, home: <the end the plane comes back
//     to>, signedAt: <career instant, s (dayAbs of careerDay)>, trips: <round trips paid>, settled: <instant last
//     settled, s>, km, cruiseKmh, tripS (one round trip, s), pay (per round trip), down (the down payment), earned,
//     ended: <instant> | absent }
// THE LOCK: signing moves the plane's fleet row to kind 'route' (71_player_bases.js: playerStoreWhere's sixth kind -
// no hangar, no slot, `a` / `b` / `route` on the row; playerMove, playerSendTo, bring-home, an arrival and a flight
// refuse it) and the pilot's row gets `route` (76_pilots.js: not picked, not fired, not boated, never unbound by a
// flight's end). The ROUTE only pays as the sim clock moves: routeSettle at the player's landings and waits counts the
// round trips completed since the signing (each 2 x the distance at the plane's cruise + a 30 min turnaround) and pays
// the ones not paid yet - no sim time, no pay. routeEnd frees both, free, no penalty: the plane back at the route's
// home field (inside when there is room, as any arrival), the pilot with it.
// Pure: every operation works on a clone and returns { ok, doc, why, ... }; a refusal hands back the very document it
// was given, untouched (74_career.js's contract). No DOM, no storage, no wall clock, no random.
// ===========================================================================
const ROUTES_V = 1;
// THE TERMS (a starting hypothesis for the economy simulation, §12): per round trip, the distance both ways at perKm,
// x (1 + the plane's payload / kgUnit) - a bigger plane earns more per trip, a faster one more trips a day: the route
// rewards the design. The down payment is downTrips round trips' pay, paid on signing. turnS: the turnaround at the
// ends, per round trip (§5.3 "plus a turnaround"). minKm: a route shorter than this pays as this.
// (G3359 ECON-APPLY, the user 23 Oct: "apply the economics table, keep demo time as it is for now"; ECON-SIM G3250 HANDOVER) perKm 100 -> 30, downTrips 8 -> 6,
// and a TIMETABLE: at most dayTrips round trips a sim day (a round trip takes at least 86400 / dayTrips, the plane waiting
// at its home end the rest) - waits no longer pay a fortune. The router's route share: 66 % -> 13 % (econ_sim, 20 seeds)
const ROUTES_PAY = { perKm: 30, kgUnit: 150, turnS: 1800, downTrips: 6, dayTrips: 6, minKm: 1, round: 10 };
const rtClone = o => JSON.parse(JSON.stringify(o));
const rtNo = (doc, why, extra) => Object.assign({ ok: false, doc, why }, extra || {});
const rtRound = v => Math.round(v / ROUTES_PAY.round) * ROUTES_PAY.round;
const routesList = doc => (doc && doc.career && Array.isArray(doc.career.routes)) ? doc.career.routes : [];
const routesActive = doc => routesList(doc).filter(r => r && !r.ended);
const routeOfPlane = (doc, slot) => routesActive(doc).find(r => r.plane === slot) || null;
const routeOfPilot = (doc, id) => routesActive(doc).find(r => r.pilot === id) || null;
// the career's instant in seconds: a number as given, a { date, utc } day, else the career's own day (74_ careerDay)
function routeNow(doc, now) {
  if (typeof now === 'number' && isFinite(now)) return now;
  if (now && typeof now === 'object' && typeof now.utc === 'number') return dayAbs(now);
  return dayAbs(careerDay(doc));
}
// the plane's numbers: the page's own (o.design: a CONTRACT_DESIGNS-shaped row, e.g. 75_ careerDesignOfShake of its
// shakedown), else a validated design by id (o.designId, else its airframe row's `design`, else the story's Cub for the
// story's client / gift plane) -> the row, or null (not known yet: open it in the garage)
function routeDesignOf(doc, plane, o) {
  o = o || {};
  const D = typeof CONTRACT_DESIGNS !== 'undefined' ? CONTRACT_DESIGNS : {};
  if (o.design && typeof o.design === 'object' && o.design.cruiseKmh > 0) return o.design;
  if (o.designId && D[o.designId]) return D[o.designId];
  const A = doc && doc.career && doc.career.airframes && doc.career.airframes[plane];
  if (A && A.design && D[A.design]) return D[A.design];
  if (A && A.from === 'story' && (A.story === 'client' || A.gift) && D.cub) return D.cub;
  return null;
}
// the terms of a route of `km` (one way) flown by design row D -> { km, cruiseKmh, seats, payloadKg, tripS, pay, down }
function routeTerms(km, D) {
  const P = ROUTES_PAY, seats = Math.max(1, D.seats | 0);
  const payloadKg = Math.max(0, seats - 1) * CONTRACT_FIT.occKg + (+D.bagKg || 0);
  // flyS: the round trip as flown (both legs + the turnarounds); tripS: as timetabled (G3359: at least a day / dayTrips)
  const flyS = Math.round(2 * km / D.cruiseKmh * 3600 + P.turnS);
  const tripS = P.dayTrips > 0 ? Math.max(flyS, Math.round(86400 / P.dayTrips)) : flyS;
  // PRICE-CAL: per km at today's prices (76_economy econPayScale)
  const PS = typeof econPayScale === 'function' ? econPayScale() : 1;
  const pay = rtRound(2 * Math.max(P.minKm, km) * P.perKm * PS * (1 + payloadKg / P.kgUnit));
  return { km: Math.round(km * 100) / 100, cruiseKmh: Math.round(D.cruiseKmh), seats, payloadKg, flyS, tripS, pay, down: pay * P.downTrips };
}
// the end the plane comes back to: the end where a hangar of yours stands (b first, the story's HOME), else b
function routeHomeOf(doc, a, b) {
  const held = id => typeof playerHangarsAt === 'function' && playerHangarsAt(doc, id).some(h => !doc.sheds[h].locked);
  return held(b) ? b : held(a) ? a : b;
}
// THE OFFER: the terms for `plane` on a <-> b (nothing changes in the document). o: { design | designId (the plane's
// numbers), gear (the plane's: stripGear's word - a water end refuses wheels, a land end floats), fields (a world's
// CONTRACT_FIELDS) } -> { ok, doc, offer, why }
function routeOffer(doc, a, b, plane, o) {
  o = o || {};
  if (!doc || doc.mode !== 'career' || !doc.career) return rtNo(doc, 'routes are a career\'s');
  if (!doc.fleet || !doc.fleet[plane]) return rtNo(doc, (plane || 'no plane') + ' is not in the fleet');
  if (routeOfPlane(doc, plane)) return rtNo(doc, plane + ' flies a route already');
  if (!a || !b || a === b) return rtNo(doc, 'a route joins two different aerodromes');
  const F = o.fields || CONTRACT_FIELDS;
  const km = contractKm(a, b, F);
  if (!isFinite(km)) return rtNo(doc, 'no route between ' + placeWord(a) + ' and ' + placeWord(b) + ' (an aerodrome unknown)');   // (WS-232: the names)
  if (o.gear) {
    const wet = id => !!(F[id] && F[id].surf === 'water');
    for (const id of [a, b]) {
      if (wet(id) && (o.gear === 'wheels' || o.gear === 'skis')) return rtNo(doc, (F[id].name || fieldName(id)) + ' is water: ' + plane + ' is on ' + o.gear);
      if (!wet(id) && o.gear === 'floats') return rtNo(doc, (F[id].name || fieldName(id)) + ' is a land strip: ' + plane + ' is on floats');
    }
  }
  const D = routeDesignOf(doc, plane, o);
  if (!D) return rtNo(doc, plane + '\'s numbers are not read yet: open it in the garage (its certificate)');
  const T = routeTerms(km, D);
  const offer = Object.assign({ k: 'routeOffer', plane, a, b, home: routeHomeOf(doc, a, b), design: D.id || D.label || null }, T);
  return { ok: true, doc, offer, why: '' };
}
// THE SIGNATURE: the down payment paid (an income line in the ledger), the plane and the pilot LOCKED on the route.
// The plane must stand at one of its ends (its aerodrome: a flight brings it there); the pilot must be hired and free.
// o: { now (the career instant: a number or a day; default careerDay) } -> { ok, doc, route, why }
function routeSign(doc, offer, plane, pilot, o) {
  o = o || {};
  if (!doc || doc.mode !== 'career' || !doc.career) return rtNo(doc, 'routes are a career\'s');
  if (!offer || offer.k !== 'routeOffer' || !(offer.tripS > 0) || !(offer.pay >= 0)) return rtNo(doc, 'no route offer to sign');
  plane = plane || offer.plane;
  if (offer.plane && plane !== offer.plane) return rtNo(doc, 'the offer is for ' + offer.plane + ', not ' + plane);
  if (!doc.fleet || !doc.fleet[plane]) return rtNo(doc, (plane || 'no plane') + ' is not in the fleet');
  if (routeOfPlane(doc, plane)) return rtNo(doc, plane + ' flies a route already');
  const hired = typeof pilotsHired === 'function' ? pilotsHired(doc) : [];
  if (!hired.includes(pilot)) return rtNo(doc, (pilot || 'nobody') + ' is not on the roster: a route needs a hired pilot');
  if (routeOfPilot(doc, pilot)) return rtNo(doc, (typeof pilotsName === 'function' ? pilotsName(pilot) : pilot) + ' flies a route already');
  const W = playerStoreWhere(doc, plane);
  if (W.kind === 'none') return rtNo(doc, plane + ' stands nowhere yet');
  if (W.aero !== offer.a && W.aero !== offer.b) return rtNo(doc, plane + ' is at ' + placeWord(W.aero) + ': it starts the route from ' + placeWord(offer.a) + ' or ' + placeWord(offer.b));   // (WS-232)
  const now = routeNow(doc, o.now), d = rtClone(doc), c = d.career;
  if (!Array.isArray(c.routes)) c.routes = [];
  c.routeN = (typeof c.routeN === 'number' && isFinite(c.routeN) ? c.routeN : c.routes.length) + 1;
  const route = { id: 'rt' + c.routeN, plane, pilot, a: offer.a, b: offer.b, home: offer.home || routeHomeOf(d, offer.a, offer.b),
                  signedAt: Math.round(now), trips: 0, settled: Math.round(now), km: offer.km, cruiseKmh: offer.cruiseKmh,
                  tripS: offer.tripS, flyS: offer.flyS > 0 ? offer.flyS : offer.tripS, pay: offer.pay, down: offer.down, earned: offer.down };
  c.routes.push(route);
  // the plane: on the route, standing nowhere of yours (its wear runs as outside: it flies)
  const e = d.fleet[plane];
  if (e.hangar || typeof e.outSince !== 'number') e.outSince = Math.round(d.clock || 0);
  if (e.hangar) e.left = e.hangar;
  e.hangar = null; e.aero = W.aero; e.kind = 'route'; e.route = route.id; e.a = route.a; e.b = route.b;
  delete e.slot;
  // the pilot: with the plane, on the route
  const P = c.pilots && c.pilots[pilot];
  if (P) { P.route = route.id; P.plane = plane; P.aero = W.aero; }
  playerCharge(d, -route.down, 'route', route.id);
  return { ok: true, doc: d, route: rtClone(route), why: '' };
}
// THE SETTLE (at the player's landings and waits): every route's round trips completed by `now` since its signing,
// the ones not paid yet paid now (a ledger line each route). Time only moves forward: an instant before the last
// settle pays nothing. -> { ok, doc, paid, trips, lines: [{ id, plane, a, b, trips, amt }], why }
function routeSettle(doc, now) {
  if (!doc || !doc.career) return rtNo(doc, 'not a career', { paid: 0, trips: 0, lines: [] });
  const live = routesActive(doc);
  if (!live.length) return { ok: true, doc, paid: 0, trips: 0, lines: [], why: '' };
  const t = routeNow(doc, now);
  const d = rtClone(doc), lines = [];
  let paid = 0, trips = 0;
  for (const r of d.career.routes) {
    if (!r || r.ended || !(r.tripS > 0)) continue;
    if (t <= r.settled) continue;
    const n = Math.max(0, Math.floor((t - r.signedAt) / r.tripS)), add = n - (r.trips | 0);
    r.settled = Math.round(t);
    if (add <= 0) continue;
    const amt = add * r.pay;
    r.trips = n; r.earned = (+r.earned || 0) + amt;
    playerCharge(d, -amt, 'routePay', r.id);
    paid += amt; trips += add;
    lines.push({ id: r.id, plane: r.plane, a: r.a, b: r.b, trips: add, amt });
  }
  return { ok: true, doc: d, paid, trips, lines, why: '' };
}
// THE END: the round trips flown so far paid (a settle), the plane back at the route's home field - free, instant,
// inside a hangar of yours there when one has room (71_ playerArrive), else its apron, else kept long-term - and the
// pilot freed with it. No penalty: only the income stops. o: { now } -> { ok, doc, route, where, why }
function routeEnd(doc, id, o) {
  o = o || {};
  const R = routesActive(doc).find(r => r.id === id);
  if (!R) return rtNo(doc, 'no route ' + id + ' running');
  const s = routeSettle(doc, o.now);
  const d = s.ok ? s.doc : rtClone(doc), now = routeNow(d, o.now);
  const r = d.career.routes.find(x => x.id === id);
  r.ended = Math.round(now);
  let D = d;
  const e = D.fleet[r.plane];
  if (e) {
    delete e.kind; delete e.route; delete e.a; delete e.b; delete e.slot;
    e.hangar = null; e.aero = r.home;
    const A = playerArrive(D, r.plane, r.home, {});
    if (A.ok) D = A.doc;
  }
  const P = D.career.pilots && D.career.pilots[r.pilot];
  if (P) { delete P.route; P.aero = r.home; P.plane = null; }
  playerLedger(D, 'routeEnd', 0, id);
  return { ok: true, doc: D, route: rtClone(r), where: e ? playerStoreWhere(D, r.plane) : null, paid: s.paid || 0, why: '' };
}
// THE NORMALISER (careerNormalise): the routes kept well-formed; a route whose plane left the fleet ended; the fleet's
// route rows and the pilots' marks made to agree with the running routes (an unlocked row is placed again by the
// settle). Mutates `doc` (careerNormalise's way) and returns it.
function routesBlock(doc) {
  const c = doc && doc.career;
  if (!c) return doc;
  // (a career that never signed one has no `routes`: nothing is added, so its save is byte for byte what it was)
  if ('routes' in c && !Array.isArray(c.routes)) delete c.routes;
  if (Array.isArray(c.routes)) c.routes = c.routes.filter(r => r && typeof r === 'object' && typeof r.id === 'string' && typeof r.plane === 'string' &&
    typeof r.a === 'string' && typeof r.b === 'string' && r.tripS > 0 && isFinite(r.signedAt));
  const L = c.routes || [];
  const F = doc.fleet || {};
  for (const r of L) {
    if (r.ended) continue;
    if (!F[r.plane]) { r.ended = Math.round(+r.settled || +r.signedAt || 0); continue; }
    if (typeof r.home !== 'string' || !r.home) r.home = r.b;
    if (!Number.isInteger(r.trips) || r.trips < 0) r.trips = 0;
    if (!isFinite(r.settled)) r.settled = r.signedAt;
    const e = F[r.plane];
    if (e.kind !== 'route' || e.route !== r.id) { e.hangar = null; e.kind = 'route'; e.route = r.id; e.a = r.a; e.b = r.b; delete e.slot;
      if (typeof e.aero !== 'string' || (e.aero !== r.a && e.aero !== r.b)) e.aero = r.a; }
  }
  const live = new Set(L.filter(r => !r.ended).map(r => r.id));
  let loose = false;
  for (const n of Object.keys(F)) {
    const e = F[n];
    if (e && e.kind === 'route' && !live.has(e.route)) { delete e.kind; delete e.route; delete e.a; delete e.b; loose = true; }
  }
  if (loose && typeof playerStoreSettle === 'function') playerStoreSettle(doc);
  for (const id of Object.keys(c.pilots || {})) {
    const P = c.pilots[id];
    if (P && P.route && !live.has(P.route)) delete P.route;
  }
  return doc;
}
// WHERE THE PLANE IS ON ITS ROUTE at `now`: the cycle a -> b, the turnaround at b, b -> a, the turnaround at a (each
// turnaround half of turnS) -> { leg: 'out' | 'atB' | 'back' | 'atA', f: 0..1 along a -> b }
function routePos(r, now) {
  // (G3359: the legs take the FLOWN time; a timetabled trip's rest is spent at the home end, atA)
  const turn = ROUTES_PAY.turnS / 2, fly = Math.max(1, (Math.min(r.tripS, r.flyS > 0 ? r.flyS : r.tripS) - ROUTES_PAY.turnS) / 2);
  const t = ((Math.max(0, (now == null ? r.settled : now) - r.signedAt) % r.tripS) + r.tripS) % r.tripS;
  if (t < fly) return { leg: 'out', f: t / fly };
  if (t < fly + turn) return { leg: 'atB', f: 1 };
  if (t < 2 * fly + turn) return { leg: 'back', f: 1 - (t - fly - turn) / fly };
  return { leg: 'atA', f: 0 };
}
// an aerodrome's name in words (its runway's numbers off, as the map's): the world's aerodromes, else CONTRACT_FIELDS
const routeAeroName = (id, aeros) => { const a = (aeros || []).find(x => x && x.id === id);
  const n = (a && a.name) || (typeof CONTRACT_FIELDS !== 'undefined' && CONTRACT_FIELDS[id] && CONTRACT_FIELDS[id].name) || fieldName(id);
  return String(n).replace(/\s+\d{2}[LRC]?\/\d{2}[LRC]?$/, ''); };
const routeWords = (r, aeros) => routeAeroName(r.a, aeros) + ' – ' + routeAeroName(r.b, aeros);
const routeMoney = n => Math.round(n).toLocaleString('en-GB').replace(/,/g, ' ');
// THE ARRIVAL CARD'S LINES of a settle -> [{ k: 'route', ok, text }]
function routeSettleLines(res, aeros) {
  return ((res && res.lines) || []).map(l => ({ k: 'route', ok: true,
    text: 'Route ' + routeWords(l, aeros) + ' (' + l.plane + '): ' + l.trips + ' round trip' + (l.trips === 1 ? '' : 's') + ', +' + routeMoney(l.amt) }));
}
// THE MAP'S ROWS: every running route, the plane where it is on it now -> [{ id, plane, pilot, pilotName, a, b, home,
// leg, f, trips, pay, tripS, down, words }]
function routesMapOf(doc, now, aeros) {
  const t = routeNow(doc, now);
  return routesActive(doc).map(r => Object.assign({ id: r.id, plane: r.plane, pilot: r.pilot,
    pilotName: typeof pilotsName === 'function' ? pilotsName(r.pilot) : r.pilot, a: r.a, b: r.b, home: r.home,
    trips: r.trips, pay: r.pay, tripS: r.tripS, down: r.down, words: routeWords(r, aeros) }, routePos(r, t)));
}
// THE WORDS OF AN OFFER (the page's confirmation, the story's line)
function routeOfferWords(offer, aeros, pilot) {
  const h = Math.floor(offer.tripS / 3600), m = Math.round((offer.tripS % 3600) / 60);
  return routeAeroName(offer.a, aeros) + ' – ' + routeAeroName(offer.b, aeros) + ' (' + offer.km.toFixed(1) + ' km)' +
    (pilot ? ', flown by ' + (typeof pilotsName === 'function' ? pilotsName(pilot) : pilot) : '') +
    ': a down payment of ' + routeMoney(offer.down) + ' on signing, then ' + routeMoney(offer.pay) + ' a round trip (' +
    (h ? h + ' h ' : '') + m + ' min each, the turnaround included), paid at your landings and waits';
}
// ===========================================================================
// THE STORY (G2741 STORY-CORE) — the career's tutorial on rails, then open:
// the beats T0-T7 as data, the story's state in the career document, one
// pure step per event, and the story's places found by ROLE.
// futureDesigns/game/GAME-PLAN-2026-10-15.md §3 (the beats), §R (the user's
// rulings of 15 Oct), §10 Q1 (the job list held until the three occasions).
// ===========================================================================
// THE SHAPE: `career.story` rides the career block (74_career.js); careerNormalise leaves it as it finds it, so a
// career WITHOUT a story (every career made before this, the dev career) has no rails and nothing here applies to it.
//   story: { v: STORY_V, beat: 'T0'..'T7' | 'open', done: ['T0', ...], planes: { starter, client, gift }: fleet slots,
//            base: { client: <spec snapshot as it arrived> }, jobs: <tutorial jobs delivered>, open: false }
// THE STEP: storyStep(doc, ev, ctx) -> { ok, doc, advanced: [beat ids], effects: [...], why }. Pure, on a clone; a
// refusal hands back the very document it was given. EFFECTS are what the page must do to the world (a plane appears,
// a hangar is ours, a route is offered, the occasions are listed); the core only records that the beat moved on.
// The page answers a plane's arrival with a 'bind' event: { k: 'bind', role: 'client', slot }.
// ===========================================================================
const STORY_V = 1;

// ---- THE STORY'S PLACES, BY ROLE ------------------------------------------------------------------------------------
// The user names the cabin strip in the scenery editor (18 Oct): any aerodrome whose record says `role: 'cabin'` (or
// lists it in `roles`), else whose NAME matches, else the first of the fallback ids present on the island. A role that
// resolves to nothing returns null and the beat that needs it is refused with its reason (never a guess).
const STORY_ROLES = {
  // the user, 18 Oct: "the start of the game should really feel like you're in the middle of nowhere" - with no strip named
  // Cabin yet, the story starts at a REMOTE strip (East Point Clearing, 150 m gravel; Rufus B needs 62 m), else Tamgas
  // Hill; never HOME (the hub you fly to later)
  cabin:  { name: /\bcabin\b/i, ids: ['nv_strip', 'w3'], words: 'the cabin strip' },
  home:   { name: null, ids: ['HOME'], words: 'the WWII field' },
  client: { name: /\bowner\b/i, ids: ['w6', 'w7', 'w5'], words: "the owner's strip" },        // long and easy (§3 T3)
  water:  { name: null, kinds: ['water'], ids: ['SEA', 'mk_sea'], words: 'the seaplane base' },
  // T6's route is water to water (the floats Cub never lands on HOME's tarmac; G3760 pilotCanFly refuses floats into a
  // land strip): the OTHER water field - never the one 'water' picked; none on the island -> null (the offer refused)
  harbour: { name: null, kinds: ['water'], ids: ['mk_sea', 'SEA'], not: 'water', words: 'the harbour seaplane base' },
};
function storySite(role, aeros) {
  const R = STORY_ROLES[role], L0 = Array.isArray(aeros) ? aeros.filter(a => a && typeof a.id === 'string') : [];
  if (!R) return null;
  const other = R.not ? storySite(R.not, L0) : null, L = other ? L0.filter(a => a.id !== other) : L0;
  const tagged = L.find(a => a.role === role || (Array.isArray(a.roles) && a.roles.includes(role)));
  if (tagged) return tagged.id;
  if (R.name) { const n = L.find(a => typeof a.name === 'string' && R.name.test(a.name)); if (n) return n.id; }
  for (const id of R.ids) if (L.some(a => a.id === id && (!R.kinds || R.kinds.includes(a.kind)))) return id;
  if (R.kinds) { const k = L.find(a => R.kinds.includes(a.kind)); if (k) return k.id; }
  return null;
}

// ---- THE CLIENT'S CHECKLIST (T2: the friends turn the client's wishes into clear objectives) -------------------------
// Each item compares the delivered design with the plane as it ARRIVED (story.base.client), so "upgrade" means changed
// from the arrival, never an absolute spec - performance contracts keep their rule; these are §R's special requests.
const storyFitRank = S => { const f = S && S.systems && S.systems.fit; return f === 'minimal' ? 0 : f === 'basic' ? 1 : f === 'ifr' ? 2 : f === 'custom' ? 1.5 : 1; };
const storyBattery = S => { try { return genSystemsResolve(S).elec.battery !== 'none'; } catch (e) { return storyFitRank(S) >= 1; } };
const STORY_CHECKS = {
  engine: { words: 'a stronger engine', ok: (S, B) => !!(S.engines && S.engines[0] && B.engines && B.engines[0] && S.engines[0].type !== B.engines[0].type) },
  flaps:  { words: 'flaps fitted', ok: (S, B) => !!(S.controls && S.controls.flap && S.controls.flap.type && S.controls.flap.type !== 'none') &&
                                                  !(B.controls && B.controls.flap && B.controls.flap.type && B.controls.flap.type !== 'none') },
  tyres:  { words: 'fat tyres (a quarter bigger)', ok: (S, B) => !!(S.gear && B.gear && +S.gear.wheelR >= 1.25 * +B.gear.wheelR) },
  // the aeroplane's lights hang on its electrics (the game draws nav / landing lights where a battery feeds them):
  // "lights" = an electrical system where the plane arrived with none
  lights: { words: 'lights (an electrical system)', ok: (S, B) => storyBattery(S) && !storyBattery(B) },
  panel:  { words: 'a better panel', ok: (S, B) => storyFitRank(S) > storyFitRank(B) },
  paint:  { words: 'a fresh paint job', ok: (S, B) => { const p = S.paint || {}, q = B.paint || {};
                                                       return p.job !== 'bare' && (p.job !== q.job || p.base !== q.base || p.trim !== q.trim); } },
};
function storyChecklist(spec, base, items) {
  const S = spec || {}, B = base || {};
  return (items || []).map(k => { const C = STORY_CHECKS[k];
    let ok = false; try { ok = !!(C && C.ok(S, B)); } catch (e) { ok = false; }
    return { k, words: C ? C.words : k, ok }; });
}

// ---- THE EXACT BUILDS (TUTORIAL v2, the user 13 Nov: "fully deterministic - each tutorial build ends EXACTLY on a
// reference file, 4-5 modifications from its start; the tutor points at the exact row and value") ----------------------
// TUTORIAL-CUBS (claude/ready/tutorial-cubs 3830b08f9): tools/tutorial_cubs.js UPGRADE / FLOATS are the one place the edit
// lists are written and proven (the page moves each row through its own widget and lands on the target STRICTLY); these
// rows are theirs (GATE TUTORLOCK holds them equal). A row: the part that owns it (the editor's tree), its data-k, ONE
// value (a catalogue row by its index, `name` the entry picked; propPitch is the pitch row, spec.prop.pitch, never a cage
// key), Tim's words. The full spec diff of start -> target is 253 leaves (a catalogue row writes its dials once): the steps
// are the ROWS, each checked on the live plane by its value (storyBuildDone).
// `parts`: the target's tech keys above the story's segment 1 (Wood and fabric) - the client's parts: while the beat
// stands the page adds them to the machine shop's entries (app.js techMaskSync), so the rows are open; after the
// tutorial the Cub keeps them as an occasion does (yours to fly, those rows not to modify). GATE TUTORLOCK: = techOver.
const STORY_BUILDS = {
  T3: { plane: 'client', start: 'builds/cub_2026-09-20.json', target: 'builds/client_cub_upgraded_2026-11-13.json',
    parts: ['eng:rotax915_carbon', 'kit:stol', 'surf:fabricAlu'],
    rows: [
      { part: 'engine', k: 'engPreset', v: 21, name: 'rotax 915 iS', say: 'The engine first: pick the Rotax 915 iS in the engine row.' },
      { part: 'main wheels > size', k: 's1R', v: 0.37, say: 'Bush tyres: set the main wheel radius to 0.37 m.' },
      { part: 'wing > devices', k: 'wgVG', v: 1, say: 'On the wing: tick the vortex generators.' },
      { part: 'wing > structure', k: 'wgCons', v: 7, name: 'fabric on aluminium spar', say: 'Still the wing: construction, fabric on aluminium spar.' },
      { part: 'stabiliser > size', k: 'stSpan', v: 1.59, say: 'Last, the tail: set the stabiliser span to 1.59.' },
    ] },
  T7: { plane: 'gift', start: 'builds/client_cub_upgraded_2026-11-13.json', target: 'builds/client_cub_floats_2026-11-13.json',
    parts: ['eng:rotax915_carbon', 'kit:stol', 'surf:fabricAlu'],
    rows: [
      { part: 'floats > catalogue', k: 'gearFloats', v: 1, say: 'Floats instead of wheels: tick the floats row.' },
      { part: 'floats > catalogue', k: 'fltPreset', v: 0, name: 'Wipline 1450', say: 'Pick the float model: the Wipline 1450.' },
      { part: 'floats > placement', k: 'fltDrop', v: 1, say: 'Set the keel 1.00 m below the belly.' },
      { part: 'propeller', k: 'propPitch', v: 4, name: 'seaplane', say: 'And the propeller: the seaplane pitch.' },
    ] },
};
// storyBuildDone(spec, rows) -> [true|false per row]: the row's setting at its value on `spec` (the cage's key; the pitch
// row reads spec.prop.pitch)
function storyBuildDone(spec, rows) {
  const S = spec || {}, c = S.cage || {};
  return (rows || []).map(r => r.k === 'propPitch' ? ((S.prop && S.prop.pitch) || 'standard') === r.name
    : (typeof r.v === 'number' ? (c[r.k] !== undefined && c[r.k] !== null && Math.abs(+c[r.k] - r.v) <= 1e-6) : c[r.k] === r.v));
}
// the beat's build rows as checklist rows { words, ok } (the card, the certificate's goal)
function storyBuildList(beat, spec) {
  const B = STORY_BUILDS[beat];
  if (!B) return [];
  const done = storyBuildDone(spec, B.rows);
  return B.rows.map((r, i) => ({ k: r.k, words: r.part + ': ' + (r.name || r.v), ok: !!done[i] }));
}
// the tutor's steps of a build: one waiting step per row (the fact 'build:<beat>:<i>', the control 'buildRow')
const storyBuildSteps = beat => STORY_BUILDS[beat].rows.map((r, i) => ({ id: 'row' + (i + 1), wait: 'build:' + beat + ':' + i,
  allow: 'buildRow', build: beat, row: i, say: (i + 1) + ' of ' + STORY_BUILDS[beat].rows.length + ' - ' + r.say }));
// the client's parts the machine shop takes while a build beat stands (app.js techMaskSync adds them to the entries)
const storyBuildEntries = doc => { const s = storyOf(doc); const B = s && !s.open ? STORY_BUILDS[s.beat] : null; return B ? B.parts.slice() : []; };

// ---- THE BEATS (§3; the words are placeholders for the narrative pack, keyed by id) ---------------------------------
// goal: what moves the beat on. enter / done: the effects handed to the page on entering / completing it. mask: the
// tutorial mode of the tech mask (TECH-MASK G3230) while the beat stands - 'finish' = the finish only.
const STORY_BEATS = [
  // TUTORIAL v2 (TUTORIAL-LOCK, the user 13 Nov): fully deterministic, one day, no choices; the ids stay T0-T7 (the page's
  // wiring keys on them), their meaning moved: T2 the SWAP (new), T3 the build, T4 the delivery, T5 the gift, T6 ONE job, T7
  // the floats, and the END writes the one checkpoint (storyCheckpoint). No route, no hire, no occasions any more.
  { id: 'T0', title: 'The cabin', mask: 'finish',
    brief: 'Your ultralight waits in the cabin’s shed. Make it yours - a colour, a name - then come and read the letter.',
    goal: { k: 'ack' } },
  { id: 'T1', title: 'The move', brief: 'The old WWII field is our base now - its hangar is ours already. Fly the ultralight there.',
    goal: { k: 'stop', at: 'home', plane: 'starter' },
    done: [{ k: 'hangar', at: 'home', shell: 'club' }] },
  { id: 'T2', title: 'The swap', brief: 'A client brought a Cub. Put the ultralight away and bring the Cub onto the floor.',
    enter: [{ k: 'clientPlane', at: 'home' }], goal: { k: 'ack' } },
  { id: 'T3', title: "The client's plane", mask: 'checklist',
    brief: 'The work, step by step: Tim shows each change, then certify it at the bench.',
    // TUTORIAL v2: the goal is the build's exact rows (STORY_BUILDS.T3), certified; no budget (the rows are the work - a
    // deterministic build has nothing to overspend; the old checklist and its costCap 40 000 retired with the old T3)
    goal: { k: 'certified', plane: 'client', build: 'T3' } },
  { id: 'T4', title: 'The delivery', brief: "Certified. Fly it to its owner's strip.",
    goal: { k: 'stop', at: 'client', plane: 'client' } },
  { id: 'T5', title: 'The gift', brief: '"I can’t pay you. Keep it." The Cub is yours.',
    enter: [{ k: 'giftPlane', plane: 'client' }], goal: { k: 'ack' } },
  { id: 'T6', title: 'A job', brief: 'One job to learn the ropes: tools to bring back from the hill.',
    goal: { k: 'jobs', n: 1 } },
  { id: 'T7', title: 'The water job', brief: 'Fit floats to the Cub and land it at the seaplane base. Then, a well-deserved rest.',
    goal: { k: 'stop', at: 'water', plane: 'gift', gear: 'floats' },
    done: [{ k: 'open' }, { k: 'checkpoint' }] },
];
const STORY_IDS = STORY_BEATS.map(b => b.id);
// G3350 (STORY-TIM, the user 19 Oct): TIM - "your friend and business partner" - speaks each beat in the band at the
// bottom of the screen (app.js #stTim), a line at a time. Draft English, keyed by beat: the narrative pack rewrites
// them. The corner card stays the OBJECTIVE; Tim is the voice.
const STORY_TIM = {
  name: 'Tim', role: 'your friend and business partner',
  T0: ['Morning! The ultralight has sat in the cabin’s shed all winter. Let\u2019s dust it off.',
       'Give it a fresh coat and a registration of your own. The structure stays as it is for now: paint, liveries and colours only.',
       'Click the plane once, twice or three times to climb to the top of its tree. Up there you change the global colour, add liveries, or recolour any single piece.',
       'It\u2019s pre-certified, so no bench needed here (this shed has none anyway). When it looks right, tap OK on the card.'],
  T1: ['Good news: the old WWII airport is ready for us. It\u2019s our base of operations now. Come and join me there.',
       'You can take the controls yourself whenever you like, but you never have to. The autopilot flies every normal mission just as well.'],
  // TUTORIAL v2 (TUTORIAL-LOCK): the band's lines follow the beats' new meaning (the same words, re-keyed: T2 the swap, T3
  // the build, T4 the delivery, T5 the gift, T6 one job, T7 the floats and the rest; no route, no occasions)
  T2: ['A client brought us a Cub. Let’s swap it with the ultralight: Storage keeps every plane you own.'],
  T3: ['Here is what the client wants: five changes, I\u2019ll show you each one. Then certify it at the bench here, and we fly it to them.'],
  T4: ['Certified? Then fly it over to its owner.'],
  T5: ['He can’t pay us... so he’s giving us the Cub. Not a bad trade.'],
  T6: ['One quick job with the Cub: tools to bring back from the hill. Nothing fancy, just get it done.'],
  T7: ['We promised this one: floats on the Cub, and land it at the seaplane base. Then a well-deserved rest.'],
};
// G3370 (TUTO-FLIGHT, GAME-PLAN §R2, the user 19 Oct: "a few cards covering the basics of the game, and the basics of
// building a plane"): THE LADDER on T1's flight - one card per stretch of the flight, in Tim's band (app.js #stTim) as text
// (and an image when `img` names one; none yet), keyed to the pilot's own phases (43_pilot PILOT_PHASES). Draft English,
// keyed for the narrative pack. `at`: the phases that call the card; `build`: no phase of its own - it follows the cruise
// card once the cruise has run STORY_LADDER_RULE.cruiseS of sim time or half the way to HOME is flown
const STORY_LADDER = [
  { id: 'roll', key: 'story.ladder.roll', title: 'Take-off', img: null, at: ['DEPART', 'TAXI', 'LINEUP', 'STOP', 'HOLD', 'ROLL', 'ABORT', 'LIFTOFF', 'PUTDOWN'],
    text: 'The autopilot flies the whole trip: the taxi, the line-up, the take-off roll and the climb. The phase bar names what it is doing. Sit back and watch.' },
  { id: 'climb', key: 'story.ladder.climb', title: 'The map and the route', img: null, at: ['CLIMB', 'CROSSWIND'],
    text: 'The map (on the left rail) shows where you are and the line the autopilot follows to the WWII field. Every job is a flight like this one: from A to B, stopped and whole at the end.' },
  { id: 'cruise', key: 'story.ladder.cruise', title: 'The work', img: null, at: ['ENROUTE', 'ROUTE', 'DOWNWIND', 'BOX', 'LOITER'],
    text: 'That is the game: clients post jobs on the map, you fly them, they pay. The money buys parts, aeroplanes and hangars, and hired pilots fly what you cannot. The jobs open once we have moved in.' },
  { id: 'build', key: 'story.ladder.build', title: 'Building a plane', img: null, at: [],
    text: 'In the hangar you change your aeroplanes. Click a part, then again to climb the tree to the whole plane. More wing lands slower and shorter, more power climbs faster, every kilo costs both. A changed plane passes the bench before it flies for money.' },
  { id: 'approach', key: 'story.ladder.approach', title: 'The approach', img: null, at: ['INBOUND', 'BASE', 'FINAL', 'GOAROUND', 'GLIDE'],
    text: 'The approach: the autopilot lines up with the runway, slows down and holds the glide. If it does not like it, it goes round and tries again. A slower plane needs a shorter strip.' },
  { id: 'landing', key: 'story.ladder.landing', title: 'The WWII field', img: null, at: ['FLARE', 'ROLLOUT', 'STOPPED'],
    text: 'The flare, the roll-out, and we are home. Stop it on the field and the hangar is ours: our first client is already on the way.' },
];
// hold: s of sim time each card stands before the next (one card at a time, never skipped); cruiseS / half: the build
// card's call (the cruise's time, or the share of the way to HOME still to fly)
const STORY_LADDER_RULE = { hold: 10, cruiseS: 25, half: 0.5 };
// WS-255 (9 Dec, walk 4): a flight that STARTS part-way - the skip to the final - opens on its own phase's card (L.jump:
// the first card is the one the phase calls, the approach), not the take-off and the four after it; from there one card
// at a time as ever
const storyLadderNew = () => ({ i: -1, at: 0, cruise: null, d0: null, off: false, jump: false });
// one tick of the ladder (pure): L its state, o { phase (ap.phase), t (s of sim time), dHome (m to HOME, or null), manual }
// -> { L, card } (card: STORY_LADDER[L.i], or null - none yet, or off). MANUAL ENDS IT: once the player takes the
// controls, off for the rest of the flight (a hand-back does not bring it back)
function storyLadderStep(L, o) {
  L = Object.assign(storyLadderNew(), L || {}); o = o || {};
  if (L.off || o.manual) { L.off = true; return { L, card: null }; }
  const t = +o.t || 0, ids = STORY_LADDER.map(c => c.id), R = STORY_LADDER_RULE;
  let want = STORY_LADDER.findIndex(c => c.at.includes(o.phase));
  if (want === ids.indexOf('cruise')) {
    if (L.cruise == null) L.cruise = t;
    if (L.d0 == null && typeof o.dHome === 'number' && isFinite(o.dHome)) L.d0 = o.dHome;
    if (t - L.cruise >= R.cruiseS || (L.d0 > 0 && typeof o.dHome === 'number' && o.dHome <= R.half * L.d0)) want = ids.indexOf('build');
  }
  if (L.jump && want >= 0) { L.jump = false; if (want > L.i) { L.i = want; L.at = t; } }
  if (want > L.i && (L.i < 0 || t - L.at >= R.hold)) { L.i++; L.at = t; }
  return { L, card: L.i >= 0 ? STORY_LADDER[L.i] : null };
}
// ---- G3580 (STORY-TUTOR): TIM IS THE TUTORIAL (the user, playtest 24 Oct: "Each step checks that the action was done
// before moving on, tutorial-style. Tim replaces all cards. For now you've made Tim optional."). A beat's lines become
// STEPS: { id, say, wait?, allow?, pass?, free?, ack? } -
//   say    Tim's words (draft English, for the narrative pack)
//   wait   the page's predicate (app.js STORY_TUTOR_FACTS): the step stands until it is true - no Next, the band not
//          closable. No wait: just words, a Next (the last step's OK; `ack` sends the beat's { k: 'ack' } on it)
//   allow  the one control (or panel) the step needs (app.js STORY_TUTOR_ALLOW): while the step stands ONLY it works -
//          every other click, tap, drag and key is held at the window - and it is lit
//   pass   a second button that passes the step as it stands ('Keep N47RF'); free: the step waits but locks nothing (the
//          taxi after the landing is the player's hands)
// T1's flight is the LADDER's (STORY_LADDER: its own check is the pilot's phase; off when manual, G3370). A beat with no
// steps speaks its STORY_TIM lines as before.
const STORY_REG = 'N47RF';          // G3586: Rufus's own registration (fictional; the generator's meta.reg is F-PGAR)
// WS-551: STORAGE PARKED (the user 23 Dec: "Get rid of storage for now (that functionality is dead) and export all"). The
// player's storage panel is parked (storage_ui.js STORAGE_PARKED), so T2's swap goes through the Load screen (the client's
// Cub loaded onto the stand), and the step that put the ultralight into an INSIDE slot is out while storage is parked
// (A0 23 Dec). False brings the storage steps back, word for word.
const STORY_STORAGE_PARKED = true;
const STORY_TUTOR = {
  T0: [
    { id: 'hello', say: 'Morning! The ultralight has sat in the cabin’s shed all winter. Let’s dust it off.' },
    { id: 'paint', wait: 'painted', allow: 'finish',
      say: 'Click the plane once, twice or three times to climb to the top of its tree. Up there you change the global colour, add a livery, or recolour any single piece. Give it a fresh coat: change any colour.' },
    { id: 'reg', wait: 'registered', allow: 'reg', pass: 'Keep ' + STORY_REG,
      say: 'Now a registration of its own: type it in the registration box and press Enter. It came as ' + STORY_REG + '.' },
    { id: 'cert', ack: true,
      say: 'It’s pre-certified, so it flies as it is. No test bench in here, mind - certification happens at the WWII field’s hangar.' },
  ],
  T1: [
    { id: 'news', say: 'Good news: the old WWII airport is ready for us. It’s our base of operations now. Come and join me there.' },
    { id: 'ap', say: 'You can take the controls yourself whenever you like, but you never have to. The autopilot flies every normal mission just as well.' },
    { id: 'roll', wait: 'flying', allow: 'rollout',
      say: 'Roll it out when you’re ready. Or skip the flight: you start on the final at the WWII field.' },
  ],
  // the WWII arrival (the user 24 Oct: "land at the WWII field with Rufus, then the taxi (skippable); we naturally see Rufus
  // in the new hangar. Then the new Tim ... tells us about the new contract, that the Cub is parked outside, and to swap it
  // with the ultralight. Only that control is allowed ... The ultralight should be put on a storage, visible place")
  T2: [
    { id: 'down', wait: 'inHangar', allow: 'shed', free: true,
      say: 'We’re down - welcome to the WWII field! Taxi over to the hangar if you like, or go straight in with The shed.' },
    { id: 'hangar', say: 'There it is, in our own hangar. Not bad for an old army field.' },
    { id: 'contract', say: 'And our first contract is here already: a client brought us an unfinished Cub. It’s parked outside.' },
    ...(STORY_STORAGE_PARKED ? [
      { id: 'store', wait: 'loadOpen', allow: 'load', say: 'Let’s swap it with the ultralight. Open Load: tap the aeroplane’s name at the top, then Load.' },
      { id: 'swap', wait: 'clientOnStand', allow: 'loadClient',
        say: 'Tap the Cub, then Load. The ultralight steps off the stand and waits in the hangar.' },
      { id: 'swapped', ack: true, say: 'That’s the swap: any plane you own comes onto the stand the same way. Now the client’s work.' },
    ] : [
      { id: 'store', wait: 'storeOpen', allow: 'store', say: 'Let’s swap it with the ultralight. Open Storage: tap the aeroplane’s name at the top, then Storage.' },
      { id: 'swap', wait: 'clientOnStand', allow: 'storeClient',
        say: 'Drag the Cub onto the floor, or tap its "work on". The ultralight steps off the stand to make room.' },
      { id: 'park', wait: 'starterInside', allow: 'storeStarter',
        say: 'Now put the ultralight where we can see it: drag it into an INSIDE slot. Storage keeps every plane you own - inside, on the apron, or long-term.' },
      { id: 'swapped', ack: true, say: 'That’s the swap: any plane you own goes on the floor the same way. Now the client’s work.' },
    ]),
  ],
  // T3 THE BUILD (TUTORIAL-LOCK): the exact changes come from storyEditDiff (the start file -> its target) once the
  // reference files land (TUTORIAL-CUBS); until then the list and the budget
  T3: [
    { id: 'list', rows: true, say: 'Here is what the client wants: five changes, I\u2019ll show you each one. Then certify it at the bench here, and we fly it to them.' },
    ...storyBuildSteps('T3'),
    { id: 'certify', rows: true, say: 'That\u2019s the client\u2019s list. Now the bench: certify it, and we fly it to them.' },
  ],
  // T7 THE FLOATS (TUTORIAL v2): the Cub on floats, four rows (STORY_BUILDS.T7), then the water
  T7: [
    { id: 'floats', say: 'Floats for the water job: four changes on the Cub, I\u2019ll show you each one.' },
    ...storyBuildSteps('T7'),
    { id: 'water', free: true, say: 'On floats. Now fly it to the seaplane base and land on the water.' },
  ],
};
const storyTutorSteps = id => STORY_TUTOR[id] || null;
// one tick of the tutor (pure): T { beat, i }, the beat now, fact(name) -> bool (the page's predicates) -> { T, step }.
// A new beat starts at its first step; a step whose wait is already true is passed at once (a reload, a skip, an action
// done early); words wait for next(). step null: the beat's steps are done (or it has none).
function storyTutorTick(T, beat, fact) {
  T = (T && T.beat === beat) ? { beat, i: T.i | 0 } : { beat, i: 0 };
  const L = storyTutorSteps(beat) || [];
  while (T.i < L.length && L[T.i].wait && typeof fact === 'function' && fact(L[T.i].wait)) T.i++;
  return { T, step: L[T.i] || null };
}
// the step's Next / OK / pass: words move on; a waiting step moves only by its `pass`
function storyTutorNext(T, how) {
  const L = storyTutorSteps(T && T.beat) || [], s = L[T ? T.i : 0];
  if (!s || (s.wait && !(how === 'pass' && s.pass))) return T;
  return { beat: T.beat, i: T.i + 1 };
}
// G3584 "SKIP THE FLIGHT" ON THE FINAL (the user 24 Oct: "put the plane on its final, not landed"): the pose a skip starts
// from - on the runway's extended centreline `d` m before the aim point (60 m in from the threshold), on a `gs` slope
// over the field (never under `floor` m over the ground beneath), flying along the landing heading at V m/s and sinking
// on the slope. a: the aerodrome record (x, z, hdg: the take-off heading, len, elev; spawn: the take-off end), groundH(x,
// z) -> m or null -> { x, y, z, hdg, vx, vy, vz }: hdg in placeAtAerodrome's sense (the nose along (cos hdg, sin hdg)).
// 3 km out, not 1.5 (the 25 Oct page run): the pilot takes a lined-up arrival STRAIGHT IN only from 300 m before its IAF
// (43_pilot planFromHere: the FAF at the circuit height on the slope, the IAF 400 m before it - ~2.3 km out on a 105 m
// circuit); nearer, it joined the circuit (1.5 km out: a downwind, 227 s to the wheels; 3 km: the final at 40 s, 147 s)
// o.way -1: the final of the OTHER end (landing against a.hdg; the threshold the take-off end's mirror about the centre)
function storyFinalPose(a, o) {
  o = o || {};
  const d = o.d || 3000, gs = o.gs || 0.06, V = o.V || 22, floor = o.floor || 60, sg = o.way === -1 ? -1 : 1;
  const ux = sg * CORE_MATH.cos(a.hdg), uz = sg * CORE_MATH.sin(a.hdg);
  const sp0 = a.spawn || [a.x || 0, a.z || 0], elev = +a.elev || 0;
  const sp = sg > 0 ? sp0 : [2 * (a.x || 0) - sp0[0], 2 * (a.z || 0) - sp0[1]];
  const ax = sp[0] + 60 * ux, az = sp[1] + 60 * uz;            // the aim point, 60 m in from the landing end
  const x = ax - d * ux, z = az - d * uz;
  const g = typeof o.groundH === 'function' ? o.groundH(x, z) : null;
  const y = Math.max(elev + d * gs, (Number.isFinite(g) ? g : elev) + floor);
  const cg = CORE_MATH.cos(Math.atan(gs));
  return { x, y, z, hdg: sg > 0 ? a.hdg : a.hdg + Math.PI, vx: V * cg * ux, vy: -V * CORE_MATH.sin(Math.atan(gs)), vz: V * cg * uz };
}
// THE WAY THE PILOT WILL LAND IT (the 25 Oct 20:15 page run, 8 kt on the day: posed on a.hdg's final, the pilot given back
// in the air re-plans the arrival (43_pilot G3473) on the SCORED direction - the wind, the slope, the approach - and flew
// round to the other end's circuit, 5 min): the skip is posed on that same direction. The runway model's two ways scored
// as dirAt scores them (25_airfield siteScoreDirections; its default limits - the sheet's only move a steep or short
// strip's score), the wind at 30 m over the field at the pilot's t; +1 along a.hdg, -1 against it; no model: +1
function storyFinalWay(a, world, t) {
  // ONE-WAY-LAND (15 Dec): a one-way strip's final is on its one way in (landHdg), as the pilot lands it - scored on the strip's own heading and
  // the default limits it was posed on the closed way at w2, w4, w5, w23 and the two short strips (GATE ONEWAYLAND 3)
  if (a && typeof a.landHdg === 'number') return CORE_MATH.cos(a.landHdg) * CORE_MATH.cos(a.hdg) + CORE_MATH.sin(a.landHdg) * CORE_MATH.sin(a.hdg) >= 0 ? 1 : -1;
  if (!a || !world || typeof siteRunwayModel !== 'function' || typeof siteScoreDirections !== 'function') return 1;
  try {
    const M = siteRunwayModel(a, world);
    if (!M || !Array.isArray(M.dir) || M.dir.length < 2) return 1;
    const wv = typeof world.wind === 'function' ? world.wind(a.x, (+a.elev || 0) + 30, a.z, t || 0) : null;
    const u = [CORE_MATH.cos(a.hdg), CORE_MATH.sin(a.hdg)];
    const sc = siteScoreDirections(M, wv ? [wv[0], wv[2]] : [0, 0], { mode: 'land' }, u, typeof a.landHdg === 'number');
    const D = M.dir[sc.k].u;
    return D[0] * u[0] + D[1] * u[1] >= 0 ? 1 : -1;
  } catch (e) { return 1; }
}
// (G3260 ROUTES: at T7, with the story's route signed, Tim names it and its down payment first)
const storyTimLines = (id, doc) => { const L = (STORY_TIM[id] || []).slice(), r = id === 'T7' && doc ? storyRoute(doc) : null;
  if (r) L.unshift((typeof pilotsName === 'function' ? pilotsName(r.pilot) : r.pilot) + ' flies the Cub on ' + routeWords(r) + ' now. The client paid ' +
    routeMoney(r.down) + ' down, and every round trip pays ' + routeMoney(r.pay) + ' when you land or wait.');
  return L; };
const storyBeatOf = id => STORY_BEATS.find(b => b.id === id) || null;

// ---- THE STATE --------------------------------------------------------------------------------------------------------
function storyNew() {
  return { v: STORY_V, beat: 'T0', done: [], planes: { starter: null, client: null, gift: null }, base: {}, jobs: 0, open: false };
}
function storyNormalise(s) {
  const d = storyNew();
  if (!s || typeof s !== 'object') return d;
  const beat = (s.beat === 'open' || STORY_IDS.includes(s.beat)) ? s.beat : 'T0';
  const done = Array.isArray(s.done) ? STORY_IDS.filter(id => s.done.includes(id)) : [];
  const planes = {};
  for (const k of Object.keys(d.planes)) planes[k] = (s.planes && typeof s.planes[k] === 'string') ? s.planes[k] : null;
  const base = (s.base && typeof s.base === 'object' && !Array.isArray(s.base)) ? s.base : {};
  const jobs = (typeof s.jobs === 'number' && isFinite(s.jobs) && s.jobs > 0) ? Math.floor(s.jobs) : 0;
  const out = { v: STORY_V, beat, done, planes, base, jobs, open: beat === 'open' || !!s.open };
  // (G2742 STORY-PAGE) what the page recorded, carried when present: where the story began (`cabin`: the strip and the
  // shed, or null with `note` - no cabin on the island yet), the offers it recorded (`offers`: the route stub), the
  // occasions listed (`occasions`: the authored listings' ids) - absent on a story that has none
  if (s.cabin === null || (s.cabin && typeof s.cabin === 'object' && typeof s.cabin.aero === 'string')) out.cabin = s.cabin ? { aero: s.cabin.aero, hangar: typeof s.cabin.hangar === 'string' ? s.cabin.hangar : null } : null;
  if (typeof s.note === 'string' && s.note) out.note = s.note;
  if (Array.isArray(s.offers)) out.offers = s.offers.filter(o => o && typeof o === 'object').map(o => JSON.parse(JSON.stringify(o)));
  if (Array.isArray(s.occasions)) out.occasions = s.occasions.filter(id => typeof id === 'string');
  return out;
}
// the story of a career document, or null (the sandbox, a career without one)
const storyOf = doc => (doc && doc.mode === 'career' && doc.career && doc.career.story) ? storyNormalise(doc.career.story) : null;
// G2743 THE CABIN, GRANTED: the shed on the cabin's plot (BASE_OFFERS[aero].plots[plot]) is the player's, free - the
// story's gift, no ledger charge. HOME's club stays yours and open (STORY-1, the user 29 Oct: the start owns BOTH - the
// Shed for you, the club for the business; the lock until T1 was an overreach). `here` is the cabin. A cabin with no
// plot on offer -> refused with the reason (the start stays at HOME's garage and the page says why; never a guess).
function storyGrantCabin(d, aero, plot) {
  const O = typeof BASE_OFFERS !== 'undefined' && BASE_OFFERS[aero], P = O && O.plots[plot || aero];
  if (!P) return 'no shed to hold at ' + placeWord(aero);
  const id = plot || aero, shell = P.shells[0];
  if (!d.sheds[id]) d.sheds[id] = { shell, kits: (P.kits || []).slice(), base: aero, tenure: 'own',
    dims: Object.assign({}, SHELLS[shell].dims, (P.dims && P.dims[shell]) || {}), price: 0, since: 0, story: true };
  d.here = id;
  return null;
}
// a new career WITH the story (STORY-PAGE calls this once, at New career): the starter plane's slot is bound by the page;
// o.cabin = { aero, plot } (storySite('cabin') and its base plot) grants the cabin (HOME stays yours: STORY-1)
function storyStart(doc, starterSlot, o) {
  if (!doc || doc.mode !== 'career' || !doc.career) return { ok: false, doc, why: 'not a career' };
  if (doc.career.story) return { ok: false, doc, why: 'the story has already started' };
  const d = JSON.parse(JSON.stringify(doc)), s = storyNew();
  if (typeof starterSlot === 'string') s.planes.starter = starterSlot;
  let note = null;
  if (o && o.cabin && o.cabin.aero) note = storyGrantCabin(d, o.cabin.aero, o.cabin.plot);
  d.career.story = s;
  return { ok: true, doc: d, effects: storyEnterEffects('T0'), why: note };
}
// Q1 (§10, accepted): the generated job list is held until the three occasions; the story's own jobs are offered
const storyJobsOpen = doc => { const s = storyOf(doc); return !s || s.open; };
const storyMask = doc => { const s = storyOf(doc); const B = s && !s.open ? storyBeatOf(s.beat) : null; return (B && B.mask) || null; };
function storyEnterEffects(id) { const B = storyBeatOf(id); return B && B.enter ? B.enter.map(e => Object.assign({ beat: id }, e)) : []; }

// ---- THE STEP ---------------------------------------------------------------------------------------------------------
// ev: { k: 'ack' } | { k: 'bind', role, slot, spec? } | { k: 'stop', stop (careerStopRecord), slot, gear? }
//     | { k: 'certified', slot, spec, cost } | { k: 'jobDone', id }
// ctx: { aeros: world.aerodromes } (the roles' places)
function storyStep(doc, ev, ctx) {
  const no = why => ({ ok: false, doc, advanced: [], effects: [], why });
  const s0 = storyOf(doc);
  if (!s0) return no('no story in this document');
  if (s0.open) return no('the story is open: nothing on rails');
  if (!ev || typeof ev.k !== 'string') return no('no event');
  const d = JSON.parse(JSON.stringify(doc)), s = storyNormalise(d.career.story);
  const B = storyBeatOf(s.beat), G = B.goal, aeros = (ctx && ctx.aeros) || [];
  // a plane the page put in the world for the story: its slot, and (the client's) the spec it arrived with
  if (ev.k === 'bind') {
    if (!(ev.role in s.planes) || typeof ev.slot !== 'string') return no('bind: an unknown role or no slot');
    s.planes[ev.role] = ev.slot;
    if (ev.role === 'client' && ev.spec && typeof ev.spec === 'object') s.base.client = JSON.parse(JSON.stringify(ev.spec));
    d.career.story = s;
    return { ok: true, doc: d, advanced: [], effects: [], why: null };
  }
  let met = false, why = null;
  if (G.k === 'ack') { met = ev.k === 'ack'; why = met ? null : 'this beat waits for the player to read it'; }
  else if (G.k === 'stop') {
    if (ev.k !== 'stop' || !ev.stop) why = 'this beat waits for a landing';
    else {
      const at = storySite(G.at, aeros), plane = G.plane === 'gift' ? s.planes.gift : s.planes[G.plane];
      if (!at) why = 'no aerodrome plays ' + STORY_ROLES[G.at].words + ' on this island yet';
      else if (ev.stop.wrecked || ev.stop.how !== 'stopped') why = 'the flight did not end stopped and whole';
      else if (ev.stop.aero !== at) why = 'not at ' + STORY_ROLES[G.at].words;
      else if (plane && ev.slot !== plane) why = 'not with the story’s plane';
      else if (G.gear && ev.gear !== G.gear && (ev.stop.gear || null) !== G.gear) why = 'not on ' + G.gear;
      else met = true;
    }
  }
  else if (G.k === 'certified') {
    if (ev.k !== 'certified') why = 'this beat waits for the certified build';
    else if (s.planes.client && ev.slot !== s.planes.client) why = 'not the client’s plane';
    else {
      const list = G.build ? storyBuildList(G.build, ev.spec) : storyChecklist(ev.spec, s.base.client, G.checklist), miss = list.filter(r => !r.ok);
      if (miss.length) why = 'the checklist: ' + miss.map(r => r.words).join(', ');
      else if (G.costCap && typeof ev.cost === 'number' && ev.cost > storyCostCap(G)) why = 'over budget (' + Math.round(ev.cost) + ' > ' + storyCostCap(G) + ')';
      else met = true;
    }
  }
  else if (G.k === 'jobs') {
    if (ev.k !== 'jobDone') why = 'this beat waits for delivered jobs';
    else { s.jobs++; met = s.jobs >= G.n; if (!met) why = s.jobs + ' of ' + G.n + ' jobs'; }
  }
  if (!met) {
    // a counted job is progress even when the beat is not met yet
    if (G.k === 'jobs' && ev.k === 'jobDone') { d.career.story = s; return { ok: true, doc: d, advanced: [], effects: [], why }; }
    return no(why);
  }
  // the beat is done: its done-effects, the next beat and its enter-effects
  const effects = (B.done || []).map(e => Object.assign({ beat: B.id }, e));
  s.done.push(B.id);
  if (B.id === 'T5' && s.planes.client) s.planes.gift = s.planes.client;          // the gift (T5 in v2): the client's Cub is ours
  const i = STORY_IDS.indexOf(B.id), next = STORY_IDS[i + 1] || null;
  if (effects.some(e => e.k === 'open') || !next) { s.beat = 'open'; s.open = true; }
  else { s.beat = next; for (const e of storyEnterEffects(next)) effects.push(e); }
  d.career.story = s;
  return { ok: true, doc: d, advanced: [B.id], effects, why: null };
}

// ===========================================================================
// THE PAGE'S HALF, PURE (G2742-G2749 STORY-PAGE): what app.js does to the document for the story - the new career at the
// cabin, the client's Cub as it arrives, each effect applied, the occasions listed, the beat card's words, the job list
// held. The page owns the fetches, the slots and the DOM; everything that decides lives here, so GATE STORY's page half
// asks it in node. Every function works on a clone and returns { ok, doc, why, ... }; a refusal hands the document back.
// ===========================================================================
// THE STORY'S PLANES' FILES (fetched by the page, relative to the game's folder). The starter is the user's Rufus (18 Oct):
// RUFUS-CERT (G3270) moves its certified file into builds/ - the page asks builds/ first, then the archived candidate.
const STORY_FILES = {
  starter: ['builds/rufus_2026-10-18_certified.json', 'builds/rufus_2026-10-18.json', 'builds/rufus_2026-10-18_corrected.json', 'builds/rufus.json'],   // (the futureDesigns copy: CANON-CLEAN 13 Nov, one file per plane)
  client: ['builds/cub_2026-09-20.json'],          // the validated Cub, unfinished by storyClientSpec
};
const STORY_SLOTS = { starter: 'Rufus', client: 'Client Cub' };
// THE CABIN'S SHED: the smallest shell (the field's), sized as HOME's own field option so the Rufus's 10.9 m passes its
// door; a plot the cabin's aerodrome offers (BASE_OFFERS) gives its own id, kits and dims instead
const STORY_CABIN_SHED = { shell: 'field', dims: { HW: 9, HD: 10, EAVE: 4.0 }, kits: ['park', 'bench'] };
const STORY_NO_CABIN = 'No strip on the island is the cabin yet (name one "Cabin…" in the scenery editor): the story starts at ' + fieldName('HOME') + '.';
// T5 (Q1: the generated list is held, the story's own goals shown instead): the story's three quick jobs are the authored
// openers of three contractors - a pickup, a survey, a small load (72_contract_data.js; the narrative pack may re-author)
const STORY_JOBS = ['field.02'];   // TUTORIAL v2: ONE job (STORY_JOB below), not three
// T7: THE THREE OCCASIONS - one-time listings in the used market, AUTHORED BY HAND (the user's rule: a missing plane is
// authored, never generated). PLACEHOLDERS until the user authors the two planes the story names (HANDOVER G2742): the
// fabric 4-seater stands as the validated metal Cessna (meridian), the Jodel-class one as the validated Jodel (pinson);
// the Cub is the story's own. `price` is the occasion's factor on the maker's catalogue (well under a used listing's).
// (G3359 ECON-APPLY, the user 23 Oct: "apply the economics table, keep demo time as it is for now"; ECON-SIM G3250 HANDOVER): THE STORY'S MONEY. The story career
// starts without careerNew's grant (STORY_GRANT 0: the Rufus, not 60 000) and T6 pays a commitment fee beside the route's
// own down payment - the first real money, enough for any one of T7's occasions.
const STORY_GRANT = 0, STORY_T6_FEE = 20000;
// PRICE-CAL: a beat's budget (T2's costCap) is money of the table it was written in, at today's prices like the pay
const storyCostCap = G => (typeof econPay === 'function' ? econPay(G.costCap) : G.costCap);
const STORY_OCCASIONS = [
  { id: 'occ:fabric4', model: 'meridian', opts: { avionics: 'basic', finish: 'white', reg: 'N4OCC' }, hours: 2400, repair: 'skin',
    seller: 'used.seller.3', aero: 'HOME', price: 0.35, placeholder: 'the fabric 4-seater (stands as the metal Cessna until authored)' },   // G3359: 0.30 -> 0.35, the table's
  { id: 'occ:jodel', model: 'pinson', opts: { engine: 'a65', finish: 'red', reg: 'N2OCC' }, hours: 1150, repair: 'none',
    seller: 'used.seller.0', aero: 'HOME', price: 0.35, placeholder: 'the Jodel-class one (stands as the validated Jodel until authored)' },
  { id: 'occ:cub', model: 'scout', opts: { engine: 'a65', avionics: 'minimal', finish: 'green', reg: 'N3OCC' }, hours: 1800, repair: 'gear',
    seller: 'used.seller.2', aero: 'HOME', price: 0.35, placeholder: null },
];
const stClone = o => JSON.parse(JSON.stringify(o));
const stNo = (doc, why) => ({ ok: false, doc, why });
// an aerodrome's name in words, its runway's numbers off ('Jolene AFB 13/31' -> 'Jolene AFB', as the map's cwBase)
const storyAeroName = (id, aeros) => { const a = (aeros || []).find(x => x && x.id === id);
  const n = (a && a.name) || (typeof CONTRACT_FIELDS !== 'undefined' && CONTRACT_FIELDS[id] && CONTRACT_FIELDS[id].name) || fieldName(id);
  return String(n).replace(/\s+\d{2}[LRC]?\/\d{2}[LRC]?$/, ''); };

// the cabin's shed: the plot its aerodrome offers a field shell on (its id, dims and kits), else the aerodrome's own id
function storyCabinShed(aero, clock) {
  const O = (typeof BASE_OFFERS !== 'undefined' && BASE_OFFERS[aero]) || null;
  const plot = O ? Object.keys(O.plots).find(k => O.plots[k].shells.includes('field')) : null;
  const P = plot ? O.plots[plot] : null;
  const S = (typeof SHELLS !== 'undefined' && SHELLS.field) ? SHELLS.field.dims : {};
  return { id: plot || aero, shed: { shell: 'field', kits: ((P && P.kits) || STORY_CABIN_SHED.kits).slice(), base: aero, tenure: 'own',
    dims: Object.assign({}, S, STORY_CABIN_SHED.dims, (P && P.dims && P.dims.field) || {}), since: Math.round(clock || 0), story: 'cabin',
    ...(P && Array.isArray(P.omit) ? { omit: P.omit.slice() } : {}),   // G3353: the props the plot leaves out
    ...(P && P.workLamp && typeof P.workLamp === 'object' ? { workLamp: Object.assign({}, P.workLamp) } : {}),   // G3354
    ...(P && Array.isArray(P.lampXZ) ? { lampXZ: P.lampXZ.map(p => p.slice()) } : {}) } };   // G3354: the fittings off the wing line
}
// A NEW CAREER WITH THE STORY (the welcome's New career, the player's career 'main' only): storyStart with the starter's
// slot, then the cabin - the strip that plays the cabin (storySite, never a guess) gets the smallest shed, the garage opens
// in it, and the WWII field's hangar stays yours and open (STORY-1, the user 29 Oct: both from the start). No cabin on the
// island yet: the story starts at HOME, the reason recorded for the beat card. The starter's airframe row is written here;
// its slot (the envelope) is the page's, and the page's lift stands it in the cabin's shed once the slot exists.
// o: { aeros: world.aerodromes, starter? } -> { ok, doc, effects, cabin, why }
function storyNewCareer(doc, o) {
  o = o || {};
  const slot = o.starter || STORY_SLOTS.starter;
  const r = storyStart(doc, slot);
  if (!r.ok) return r;
  const d = r.doc, s = storyNormalise(d.career.story), cabin = storySite('cabin', o.aeros);
  // G3359: careerNew's grant is not the story career's - its ledger line goes and the wallet holds STORY_GRANT instead
  if (d.mode === 'career' && typeof CAREER_GRANT === 'number' && Array.isArray(d.ledger)) {
    const G = typeof careerGrant === 'function' ? careerGrant() : CAREER_GRANT;
    const i = d.ledger.findIndex(e => e && e.k === 'grant' && e.amt === -G);
    if (i >= 0) { d.ledger.splice(i, 1); d.wallet -= G; if (STORY_GRANT) playerCharge(d, -STORY_GRANT, 'grant', 'story'); }
  }
  if (cabin && cabin !== 'HOME') {
    const C = storyCabinShed(cabin, d.clock);
    d.sheds[C.id] = C.shed;
    d.here = C.id;
    s.cabin = { aero: cabin, hangar: C.id };
  } else { s.cabin = null; s.note = STORY_NO_CABIN; }
  d.career.story = s;
  // G3230 (TECH-MASK): a new story career opens its machine shop at the first segment, Wood and fabric (79b_tech.js)
  if (typeof techNew === 'function') d.career.tech = techNew();
  // TUTORIAL-LOCK (the user 13 Nov: "the tutorial fits in ONE DAY"): a story career's first morning, 15 July 08:00 AKDT
  // (2026-07-15 16:00 UT) - its flights fit in that daylight; the checkpoint ends it on day 3, 08:00
  if (typeof careerDayNorm === 'function') d.career.day = careerDayNorm(STORY_DAY1);
  d.career.airframes[slot] = { from: 'story', story: 'starter', factory: false, modified: false, paid: 0, at: Math.round(d.clock || 0) };
  return { ok: true, doc: d, effects: r.effects, cabin: s.cabin, why: null };
}
// THE CLIENT'S CUB AS IT ARRIVES (T2): TUTORIAL v2 (TUTORIAL-CUBS) - file 1 EXACTLY (builds/cub_2026-09-20.json: the
// validated J-3 in its own battered white and blue, N1938J), so the five rows land on file 2 exactly; only the slot's name
// is written. (The old T3's flaps-off and minimal panel went with its checklist: they would have left the build two
// settings off its target.) GATE STORY: nothing else of the file is touched.
function storyClientSpec(cub) {
  const s = stClone(cub || {});
  // PLANE-LIST (the user 10 Nov): the Client Cub is handed over in its own battered white and blue (CLIENT-CUB-LOOK, N1938J) -
  // a 'bare' job hid that livery; a fresh paint job stays the player's later work (STORY_CHECKS.paint)
  s.meta = Object.assign({}, s.meta || {}, { name: STORY_SLOTS.client });
  return s;
}
// EACH EFFECT, APPLIED (storyStep hands them; the page fetches what a plane needs first and passes it in o):
//   hangar      the WWII field's hangar: its ledger line at 0 (it has been yours from the start - STORY-1; an older
//               career's lock is lifted here and by playerNormalise, and only then the line says so)
//   clientPlane the client's Cub in the HOME hangar (o.slot: its slot, already written): stationed there, its airframe row
//               the client's; the page then binds it ({ k: 'bind', role: 'client', slot, spec })
//   giftPlane   the Cub is ours: the client's mark lifted, a ledger line at 0 (no money)
//   routeOffer  G3260 (ROUTES): the route SIGNED - routeOffer + routeSign (78b_routes.js) with the gift Cub on the seaplane
//               base <-> HOME and the career's companion (else the first free hired pilot): the down payment paid, the Cub
//               and the pilot locked on the route; recorded on the story (`offers`: the route's id, the down payment).
//               o.design: the Cub's own numbers (the page's shakedown row), else the validated Cub's
//   occasions   the three authored listings on the used market (one-time: a sale removes it for good)
//   open        the rails end (nothing to the world)
// -> { ok, doc, why, line } (line: the words for the beat card / the arrival card, or null)
function storyApply(doc, e, o) {
  o = o || {};
  if (!storyOf(doc)) return stNo(doc, 'no story in this document');
  if (!e || typeof e.k !== 'string') return stNo(doc, 'no effect');
  const d = stClone(doc), s = storyNormalise(d.career.story), clock = Math.round(d.clock || 0);
  let line = null;
  if (e.k === 'hangar') {
    const id = PREM_MAIN;
    if (!d.sheds[id]) return stNo(doc, 'no hangar at ' + storyAeroName('HOME'));
    const was = !!d.sheds[id].locked;
    delete d.sheds[id].locked;
    // STORY-HOME-FIX (F3): the hangar has been the player's since the start (STORY-1): the handing over - its ledger line,
    // its words - only for an old save that still held it locked
    if (was) { playerLedger(d, 'story', 0, id); line = 'The WWII field’s hangar is yours.'; }
  } else if (e.k === 'clientPlane') {
    const slot = o.slot || STORY_SLOTS.client;
    if (d.fleet[slot] && s.planes.client === slot) return { ok: true, doc, why: 'the client’s plane is here already', line: null };
    d.fleet[slot] = { hangar: null, aero: PREM_MAIN };
    if (o.foot) d.fleet[slot].foot = parkFoot(o.foot);
    const r = playerArrive(d, slot, PREM_MAIN, { prefer: PREM_MAIN, foots: o.foot ? { [slot]: o.foot } : null });
    let D = r.ok ? r.doc : d;
    // G3585 (the WWII arrival, the user 24 Oct: "the Cub is parked outside"): tied down on HOME's apron, where the swap
    // finds it (Tim's storage steps); no apron there - it stays where the arrival put it
    const out = r.ok ? playerMove(D, slot, { kind: 'outside' }, { foots: o.foot ? { [slot]: o.foot } : null }) : null;
    if (out && out.ok) D = out.doc;
    D.career.airframes[slot] = { from: 'story', story: 'client', owner: 'client', factory: false, modified: false, paid: 0, at: clock };
    D.career.story = s;
    const outside = !!(out && out.ok);
    return { ok: true, doc: D, why: '', line: outside ? 'The client’s Cub is parked outside the hangar at ' + storyAeroName('HOME') + '.' : 'The client’s Cub is in the hangar at ' + storyAeroName('HOME') + '.',
             where: outside ? 'outside' : r.ok ? (r.hangar || r.kind) : null };
  } else if (e.k === 'giftPlane') {
    const slot = s.planes.gift || s.planes.client;
    if (!slot || !d.career.airframes[slot]) return stNo(doc, 'no client plane to give');
    delete d.career.airframes[slot].owner;
    d.career.airframes[slot].gift = true;
    playerLedger(d, 'gift', 0, slot);
    line = 'The Cub is yours.';
  } else if (e.k === 'routeOffer') {
    // G3260 (ROUTES): "the cub disappears and you're back with only the ultralight" (the user) - the route signed now
    const plane = s.planes.gift || s.planes.client || null, a = storySite(e.a, o.aeros) || e.a, b = storySite(e.b, o.aeros) || e.b;
    const pilot = storyRoutePilot(d);
    const O = routeOffer(d, a, b, plane, { design: o.design });
    const R = !O.ok ? O : !pilot ? { ok: false, why: 'no free hired pilot to fly it' } : routeSign(d, O.offer, plane, pilot, { now: o.now });
    const offer = { k: 'route', plane, a, b, at: clock, pilot: pilot || null, signed: !!R.ok };
    if (!R.ok) {
      // (never a guess: the offer is kept with its reason; the beat has moved on)
      offer.why = R.why;
      s.offers = (s.offers || []).filter(x => x.k !== 'route').concat([offer]);
      d.career.story = s;
      return { ok: true, doc: d, why: R.why, line: 'The route could not be signed: ' + R.why + '.' };
    }
    const D = R.doc;
    Object.assign(offer, { route: R.route.id, down: R.route.down, pay: R.route.pay, tripS: R.route.tripS });
    s.offers = (s.offers || []).filter(x => x.k !== 'route').concat([offer]);
    const fee = typeof econPay === 'function' ? econPay(STORY_T6_FEE) : STORY_T6_FEE;   // PRICE-CAL: at today's prices
    if (fee > 0) { playerCharge(D, -fee, 'story', 'T6:fee'); offer.fee = fee; }   // G3359: the commitment fee
    D.career.story = s;
    return { ok: true, doc: D, why: '', route: R.route, line: storyRouteLine(R.route, o.aeros) };
  } else if (e.k === 'occasions') {
    s.occasions = STORY_OCCASIONS.slice(0, e.n || STORY_OCCASIONS.length).map(L => L.id);
    line = 'Three aeroplanes on offer, once only: see the Market.';
  } else if (e.k === 'open') {
    line = 'The island is open: every contractor’s work is on the map.';
  } else if (e.k === 'checkpoint') {
    // TUTORIAL v2's END: the one state every career starts from (storyCheckpoint), the client's Cub back to its owner's family
    d.career.story = s;
    const K = storyCheckpoint(d);
    if (!K.ok) return K;
    return { ok: true, doc: K.doc, why: '', line: 'A well-deserved rest. The Cub went back to its owner’s family; new planes come from the market, or from your own bench.' };
  } else return stNo(doc, 'an unknown effect ' + e.k);
  d.career.story = s;
  return { ok: true, doc: d, why: '', line };
}
// G3260 (ROUTES): T6's pilot - the one you hired (T6b: the latest free hire that is not the companion), else the career's
// companion while free on the roster, else the first free hired pilot (or null)
function storyRoutePilot(doc) {
  const free = (typeof pilotsHired === 'function' ? pilotsHired(doc) : []).filter(id => !routeOfPilot(doc, id));
  const own = free.filter(id => id !== PILOTS_COMPANION);
  return own.length ? own[own.length - 1] : free.includes(PILOTS_COMPANION) ? PILOTS_COMPANION : (free[0] || null);
}
// T6's words for the arrival card, the beat card and Tim: the route, its pilot, the down payment in the wallet
function storyRouteLine(r, aeros) {
  return 'Route signed: ' + r.plane + ' flies ' + routeWords(r, aeros) + ' with ' + (typeof pilotsName === 'function' ? pilotsName(r.pilot) : r.pilot) +
    '. The down payment, ' + routeMoney(r.down) + ', is in the wallet; then ' + routeMoney(r.pay) + ' a round trip, paid at your landings and waits.';
}
// the route the story signed (T6), as its record stands now, or null
function storyRoute(doc) {
  const s = storyOf(doc), o = s && (s.offers || []).find(x => x.k === 'route' && x.signed && x.route);
  return o ? (routesList(doc).find(r => r.id === o.route) || null) : null;
}
// THE OCCASIONS ON OFFER (procureMarketOf lists them before the generated ones): the authored listings the story listed,
// minus the sold, in the used market's shape (76_procure.js procureUsedListing's), priced at the occasion's factor
function storyOccasionListings(doc) {
  const s = storyOf(doc);
  if (!s || !s.occasions || !s.occasions.length || typeof procureDefaults !== 'function') return [];
  const sold = typeof procureSold === 'function' ? procureSold(doc) : [];
  const out = [];
  for (const A of STORY_OCCASIONS) {
    if (!s.occasions.includes(A.id) || sold.includes(A.id) || !PROCURE_MODELS[A.model]) continue;
    const o = Object.assign(procureDefaults(A.model), A.opts);
    const design = procureDesignOf(A.model, o);
    if (!procureValidated(design)) continue;
    const cat = procurePrice(A.model, o).total;
    out.push({ id: A.id, model: A.model, design, opts: o, hours: A.hours, repair: A.repair, older: false, kg: 0, seller: A.seller,
               condition: A.price, aero: A.aero, catalogue: cat, price: Math.round(cat * A.price / 100) * 100, occasion: true,
               placeholder: A.placeholder || null });
  }
  return out;
}
// Q1: THE JOB LIST HELD - the story's own jobs (T5's) are the only ones offered while the rails run
const storyJobIds = doc => { const s = storyOf(doc); return s && !s.open && s.beat === 'T6' ? STORY_JOBS.filter(id => !doc.career.contracts.done.some(x => x.id === id)) : []; };
const storyJobHeld = (doc, id) => !storyJobsOpen(doc) && !storyJobIds(doc).includes(id);
// THE BEAT CARD'S WORDS: the beat's title and brief, its goal's state, the button. o: { aeros, spec (the client plane's
// spec as it stands now, T2), cost (its edit bill), jobs: { id: title } } -> null (no story, or open) | { beat, title,
// brief, rows: [{ words, ok }], ack (an OK sends { k: 'ack' }), note }
function storyCard(doc, o) {
  o = o || {};
  const s = storyOf(doc);
  if (!s || s.open) return null;
  const B = storyBeatOf(s.beat), G = B.goal, rows = [];
  const plane = k => s.planes[k] || (k === 'gift' ? s.planes.client : null);
  if (G.k === 'stop') {
    const at = storySite(G.at, o.aeros), P = plane(G.plane);
    rows.push({ words: at ? 'Land at ' + storyAeroName(at, o.aeros) + (P ? ' with ' + P : '') + (G.gear ? ', on ' + G.gear : '') + ', stopped and whole'
                          : 'No aerodrome plays ' + STORY_ROLES[G.at].words + ' on this island yet', ok: false });
  } else if (G.k === 'certified') {
    for (const r of (G.build ? storyBuildList(G.build, o.spec || s.base.client) : storyChecklist(o.spec || s.base.client, s.base.client, G.checklist))) rows.push({ words: r.words, ok: r.ok });
    if (G.costCap) rows.push({ words: 'on budget: ' + (typeof o.cost === 'number' ? Math.round(o.cost) + ' of ' : 'at most ') + storyCostCap(G), ok: typeof o.cost === 'number' && o.cost <= storyCostCap(G) });
    rows.push({ words: 'certified in the garage (the bench)', ok: false });
  } else if (G.k === 'jobs') {
    rows.push({ words: s.jobs + ' of ' + G.n + ' jobs', ok: s.jobs >= G.n });
    const T = o.jobs || {};
    for (const id of STORY_JOBS) rows.push({ words: T[id] || id, ok: doc.career.contracts.done.some(x => x.id === id) });
  }
  const notes = [];
  if (s.note) notes.push(s.note);
  return { beat: B.id, title: B.title, brief: B.brief, rows, ack: G.k === 'ack', note: notes.join(' ') || null,
           step: STORY_IDS.indexOf(B.id) + 1, of: STORY_IDS.length };
}

// ---- THE TUTORIAL LOCK (TUTORIAL-LOCK, the user 13 Nov ~12:40: "now that we want a fixed state, we have to lock all of
// this; that's the very first task") ------------------------------------------------------------------------------------
// THE END-OF-TUTORIAL CHECKPOINT: whatever was flown (or skipped), the career starts from ONE state - the story open, every
// beat done, the one teaching job done, a fixed wallet, a fixed day ("a well-deserved rest": day 3, 08:00 AKDT), the world's
// one seed (no per-career randomness), the starter alone in the fleet (the client's Cub went back to its owner's family),
// the first tech segment. What carries over is the player's own: paint, registration, names, the sheds they hold.
//   storyCheckpoint(doc) -> { ok, doc }   (pure; a second checkpoint of its result is the same document)
//   storySkip(doc, o)    -> { ok, doc }   storyNewCareer then storyCheckpoint: the New career's "start the career" choice
const STORY_DAY1 = Object.freeze({ date: '2026-07-15', utc: 57600 });   // a story career's first morning (08:00 AKDT)
const STORY_JOB = 'field.02';   // the tutorial's ONE job (Tools from the hill: 40 kg Fishing Village -> HOME)
const STORY_CHECKPOINT = Object.freeze({ day: Object.freeze({ date: '2026-07-17', utc: 57600 }), wallet: 12000, seed: 'jolene', job: STORY_JOB });
function storyCheckpoint(doc, o) {
  o = o || {};
  if (!doc || doc.mode !== 'career' || !doc.career) return stNo(doc, 'not a career');
  const d = stClone(doc), c = d.career, s = storyNormalise(c.story), K = STORY_CHECKPOINT;
  const starter = s.planes.starter || STORY_SLOTS.starter;
  s.beat = 'open'; s.open = true; s.done = STORY_IDS.slice(); s.jobs = 1;
  delete s.offers; delete s.occasions;
  s.planes = { starter, client: null, gift: null };
  c.story = s;
  c.seed = K.seed;
  c.day = (typeof careerDayNorm === 'function') ? careerDayNorm(K.day) : Object.assign({}, K.day);
  // the one job: done once, paid its base, its provider's reputation and arc as a stop would leave them
  const rec = typeof contractAuthored === 'function' ? (contractAuthored()[K.job] || null) : null;
  const C = c.contracts || (c.contracts = { offered: [], accepted: [], tracked: null, done: [], live: {} });
  C.done = [{ id: K.job, at: 0, pay: rec && rec.pay ? (+rec.pay.base || 0) : 0 }];
  C.accepted = []; C.offered = []; C.tracked = null; C.live = {};
  for (const p of Object.keys(c.providers || {})) c.providers[p] = { rep: 0, arc: 0 };
  if (rec && rec.rep && c.providers) { const P = c.providers[rec.rep.provider] || (c.providers[rec.rep.provider] = { rep: 0, arc: 0 }); P.rep = +(+rec.rep.gain || 0).toFixed(3); P.arc = 1; }
  if (c.tracks) for (const t of Object.keys(c.tracks)) c.tracks[t] = 0;
  // the fleet: the starter alone (every other airframe row and fleet row of the tutorial goes)
  if (d.fleet) for (const k of Object.keys(d.fleet)) if (k !== starter) delete d.fleet[k];
  if (c.airframes) for (const k of Object.keys(c.airframes)) if (k !== starter) delete c.airframes[k];
  c.pilots = {}; c.roster = []; c.routes = [];
  if (typeof techNew === 'function') c.tech = techNew();
  // the wallet: fixed, the difference written to the ledger as the checkpoint's
  // (a checkpoint already written - its line undone first, so a second checkpoint writes the very same line)
  if (!Array.isArray(d.ledger)) d.ledger = [];
  const prev = d.ledger.find(e => e && e.k === 'story' && e.ref === 'checkpoint');
  const before = (+d.wallet || 0) + (prev ? +prev.amt || 0 : 0), clock0 = prev ? prev.clock : Math.round(d.clock || 0);
  d.ledger = d.ledger.filter(e => e !== prev);
  const want = K.wallet, dw = Math.round(want - before);
  if (dw) d.ledger.push({ k: 'story', amt: -dw, ref: 'checkpoint', clock: clock0, free: false });
  d.wallet = want;
  return { ok: true, doc: d };
}
function storySkip(doc, o) {
  const r = storyNewCareer(doc, o);
  if (!r.ok) return r;
  return storyCheckpoint(r.doc, o);
}
// THE EXACT BUILD: the tutor's build steps are the DIFFERENCES between the build's start file and its target file (the
// client's J-3 -> toward the Carbon Cub, 4-5 changes; that Cub -> on floats) - one step per changed setting, checked on the
// live plane by its value. storyEditDiff(start, target, { skip, eps }) -> [{ path: 'a.b.c', from, to }] (sorted by path);
// a list of objects (wings) walked by index (wings.0.span), any other array whole; the identity and the cosmetic keys are skipped (the player's paint and name are theirs).
// storyEditDone(spec, steps, eps) -> [true|false per step]: the step's setting at its target value on `spec`.
const STORY_EDIT_SKIP = /^(meta|log|plaque|what|v|cert|wear|name|finish|paint|thumb)(\.|$)/;
function storyEditDiff(a, b, o) {
  o = o || {};
  const skip = o.skip || STORY_EDIT_SKIP, eps = o.eps === undefined ? 1e-6 : +o.eps, out = [];
  // a leaf: a value, or an array that is not a same-length list of objects (wings, panels: walked element by element)
  const leaf = v => v === null || typeof v !== 'object' || (Array.isArray(v) && !v.every(q => q && typeof q === 'object' && !Array.isArray(q)));
  const same = (x, y) => (typeof x === 'number' && typeof y === 'number') ? Math.abs(x - y) <= eps : JSON.stringify(x) === JSON.stringify(y);
  (function walk(x, y, p) {
    if (p && skip.test(p)) return;
    if (leaf(x) || leaf(y) || (Array.isArray(x) !== Array.isArray(y)) || (Array.isArray(x) && x.length !== y.length)) { if (!same(x === undefined ? null : x, y === undefined ? null : y)) out.push({ path: p, from: x === undefined ? null : x, to: y === undefined ? null : y }); return; }
    const keys = new Set(Object.keys(x || {}).concat(Object.keys(y || {})));
    for (const k of [...keys].sort()) walk(x ? x[k] : undefined, y ? y[k] : undefined, p ? p + '.' + k : k);
  })(a || {}, b || {}, '');
  return out;
}
const storyEditAt = (o, path) => path.split('.').reduce((v, k) => (v === null || v === undefined ? undefined : v[k]), o);
function storyEditDone(spec, steps, eps) {
  const e = eps === undefined ? 1e-6 : +eps;
  return (steps || []).map(s => { const v = storyEditAt(spec, s.path), t = s.to;
    return (typeof v === 'number' && typeof t === 'number') ? Math.abs(v - t) <= e : JSON.stringify(v === undefined ? null : v) === JSON.stringify(t); });
}
// ===========================================================================
// THE TECH MASK (G3230 TECH-MASK) — the machine shop's three segments, one
// table: every build option -> the segment that unlocks it. The editor greys
// what is above the player's segment, the market and the makers list what is
// at or below it (an occasion one above), and a design's stage is the highest
// segment of any option it uses — computed, never stored.
// futureDesigns/game/GAME-PLAN-2026-10-15.md §R (binding: MACHINE-SHOP, no
// eras, "a segmented tech tree"), §4.1-§4.4.
// ===========================================================================
// THE SHAPE: `career.tech = { seg: 1..3, entries: [key] }` rides the career block (74_career.js careerNormalise
// normalises it when present). A NEW story career gets `{ seg: 1, entries: [] }` (79_story.js storyNewCareer). A career
// without the key (every career made before this, the dev career ?career=1) and the sandbox have NO machine shop:
// everything is open, exactly as before. `entries` is §4.2's later split of a segment into individual entries: a key
// of TECH_TABLE listed there is open whatever the segment (v1 never writes one).
// THE KEYS are '<group>:<option>' over the GEN tables' own option lists (GATE TECH walks every table both ways: every
// option has a row, every row names an option that exists). The groups:
//   mat     fuselage construction        GEN_MATERIALS        spec.fuselage.material
//   surf    a flying surface's own        GEN_SURF_MATERIALS   wings[].material, tail.finMaterial / stabMaterial
//   eng     the engine                    POWERPLANTS          engines[].type
//   cfg     twin                          (engines.length)     more than one engine
//   prop    the blades' material          GEN_PROP_MATS        prop.material
//   pitch   the fixed pitch               GEN_PROP_PITCH       prop.pitch
//   fit     the panel's tier              GEN_SYSTEMS          systems.fit
//   elec.*  battery / alternator / ...    GEN_ELEC             genSystemsResolve(spec).elec
//   av.*    com / xpdr / nav / gps        GEN_AVIONICS         genSystemsResolve(spec).avionics
//   gear    the undercarriage's type      clampSpec's list     gear.type
//   susp    the mains' springing          GEN_SUSPENSION       gear.suspension
//   fair    the fairings' layup           GEN_FAIR_MATS        gear.fairMat, when a fairing is fitted
//   glaze   the glazing's material        GEN_OUTFIT.glassKgM2By  cabin.glazingMat, when glazed
//   canopy  a flat screen or a bubble     clampSpec's list     cabin.canopy.style
//   fuel    the liquid                    GEN_FUELS            energy.fuel (a fuel build)
//   cell    the pack's chemistry          GEN_CELLS            energy.cell (a battery build)
//   kit     the STOL kit (G2820)          GEN_SLATS / GEN_STOL wings[].stol, any device fitted (the kit is on
//                                                             claude/stol-wing-g2820, not on master yet: the row
//                                                             waits for it and reads nothing until then)
// NOT MASKED IN v1 (not in §4.1's columns): flaps, seats, tips, the tail's type, booms, the instrument items of a
// custom fit (the fit's own electrics and avionics are masked), the glazing route (an open cockpit or a screen).
// Pure: no DOM, no storage, no clock.
// ===========================================================================
const TECH_V = 1;
const TECH_MAX = 3;
// §R: the three segments, by material; v1 = the three unlocks
const TECH_SEGS = {
  1: { seg: 1, name: 'Wood and fabric' },
  2: { seg: 2, name: 'Sheets and bolts' },
  3: { seg: 3, name: 'Composite and electronics' },
};
// THE TABLE (a ruling per option, for the user to review: HANDOVER G3230 prints it). The rules it follows:
//   steel tube, wood, fabric = 1; aluminium in any form = 2; carbon and glassfibre = 3.
//   a naturally aspirated piston up to 115 kW (the O-320's 112 kW, the Super Cub's) = 1; a bigger or supercharged one
//   = 2; the modern turbocharged Rotax 915 iS ("economical engines"), every electric motor and every turbine = 3.
//   twins = 2. A tricycle = 2; the taildragger and floats = 1. A bubble canopy and polycarbonate = 2. Fairings: glassfibre
//   = 1 (a homebuilt's wheel spats), alloy = 2, carbon = 3.
//   the steam-gauge panels (minimal / basic) = 1; the IFR panel's 60 A alternator, vacuum pump, transponder and VOR = 2;
//   GPS of any kind, the glass cockpit and a lithium battery = 3 (electronics). Suspension: all 1 (the Jodel's oleo legs).
//   the propeller is bought off the shelf, not built of the airframe's material: every blade material and pitch = 1
//   (the user's Rufus, the story's starter, flies a carbon prop on a wood-and-fabric airframe).
const TECH_TABLE = {
  // ---- materials
  'mat:tubeFabric': 1, 'mat:wood': 1, 'mat:alloy': 2, 'mat:aluTube': 2, 'mat:carbon': 3, 'mat:glass': 3, 'mat:softShell': 1,
  'surf:fabric': 1, 'surf:steel': 1, 'surf:alloy': 2, 'surf:aluFabric': 2, 'surf:carbon': 3, 'surf:glass': 3, 'surf:fabricAlu': 2, 'surf:dtube': 3,
  // ---- engines
  'eng:a65_sensenich74': 1, 'eng:vw2180_wood': 1, 'eng:rotax277_pusher': 1, 'eng:rotax185_direct': 1, 'eng:pioneer55_chainsaw': 1, 'eng:hirthf33_belt': 1,
  'eng:thor202_belt': 1, 'eng:thor250_belt': 1, 'eng:thor303_belt': 1, 'eng:simonini_mini3': 1, 'eng:rotax503_wood': 1, 'eng:rotax582_ivo': 1,
  'eng:jabiru2200_std': 1, 'eng:rotax912_warp': 1, 'eng:o200_eprops': 1, 'eng:mikron3_wood': 1, 'eng:gipsymajor1_wood': 1,
  'eng:verner7u_wood': 1, 'eng:rotec3600_std': 1, 'eng:clerget9b_wood': 1, 'eng:o320_mccauley': 1,
  'eng:io360_mccauley': 2, 'eng:o540_hartzell': 2, 'eng:io550_hartzell3': 2, 'eng:io720_hartzell3': 2, 'eng:ranger440_wood': 2,
  'eng:hirth508_wood': 2, 'eng:argus10c_wood': 2, 'eng:w670_hs2b': 2, 'eng:r755_hs2b': 2, 'eng:m14p_v530': 2,
  'eng:r985_hs2b20': 2, 'eng:r1340_hs12d40': 2, 'eng:r1830_hs23e50': 2, 'eng:merlin66_rotol4': 2,
  'eng:rotax915_carbon': 3, 'eng:rotax916_carbon': 3, 'eng:rotax912is_warp': 2,
  'eng:emrax268_carbon': 3, 'eng:emrax228_3blade': 3, 'eng:e811_velis': 3, 'eng:sp260d_class': 3, 'eng:eppg_direct_130': 3, 'eng:jobyjm1_direct': 3,
  'eng:fes_folding_100': 3, 'eng:outrunner2212_9x47': 3, 'eng:outrunner3548_12x6': 3, 'eng:outrunner6374_18x10': 3,
  'eng:pt6a114a_hartzell3': 3, 'eng:pt6a34_hartzell4': 3, 'eng:pt6a42_hartzell4': 3, 'eng:pt6a60a_hartzell4': 3, 'eng:pt6a27_hartzell3': 3,
  // ENGINE ROWS (WS-426, 22 Dec 2026): the classic flats and radials as their siblings (the A-65 / O-320 era 1, the
  // injected and aerobatic Lycomings and the big radial 2), the Rotax 912 ULS as the 912 UL, the small PT6As 3
  'eng:rotax912uls_3blade': 1, 'eng:c85_wood': 1, 'eng:c90_wood': 1, 'eng:o235_mccauley': 1, 'eng:o360_sensenich': 1,
  'eng:scarab_wood': 1, 'eng:superscarab165_wood': 1, 'eng:cc363i_catto': 2, 'eng:aeio360_mt3': 2, 'eng:io390_hartzell': 2,
  'eng:io540ab_hartzell3': 2, 'eng:io540d_hartzell3': 2, 'eng:io540k_hartzell3': 2, 'eng:aeio540_mt3': 2, 'eng:aeio580_mt4': 2,
  'eng:io360c_mccauley': 2, 'eng:ai14ra_us122': 2, 'eng:asz62ir_aw4': 2,
  'eng:pt6a20_hartzell3': 3, 'eng:pt6a135a_hartzell3': 3, 'eng:pt6a140_hartzell3': 3, 'eng:pt6a25c_hartzell3': 3,
  'cfg:twin': 2,
  'prop:wood': 1, 'prop:maple': 1, 'prop:walnut': 1, 'prop:alu': 1, 'prop:carbon': 1,
  'pitch:climb': 1, 'pitch:standard': 1, 'pitch:cruise': 1,
  'pitch:seaplane': 1,   // (G3445 FLOAT-KIT, 22 Oct: the float prop's fine pitch, added after the table - off the shelf as every pitch, and floats are 1)
  'pitch:auto': 1,   // (ENGINE-DIALS B: the pitch row's automatic pick - off the shelf, as every pitch)
  // ---- systems / avionics
  'fit:minimal': 1, 'fit:basic': 1, 'fit:custom': 1, 'fit:ifr': 2,
  'elec.battery:none': 1, 'elec.battery:lead': 1, 'elec.battery:lithium': 3,
  'elec.alternator:none': 1, 'elec.alternator:gen20': 1, 'elec.alternator:alt60': 2,
  'elec.starter:none': 1, 'elec.starter:yes': 1,
  // ELEC-SYSTEMS (9 Nov): the class rows - lead and copper are wood-and-fabric technology, a lithium brick electronics,
  // the 912's integrated generator rides with the 912 UL (1)
  'elec.battery:leadSmall': 1, 'elec.battery:leadHeavy': 1, 'elec.battery:lifeSmall': 3,
  'elec.alternator:coil12': 1, 'elec.alternator:int18': 1, 'elec.alternator:genHeavy': 1,
  'elec.starter:ul': 1, 'elec.starter:heavy': 1,
  'elec.vac:none': 1, 'elec.vac:venturi': 1, 'elec.vac:pump': 2,
  'av.com:none': 1, 'av.com:compact': 1,
  'av.xpdr:none': 1, 'av.xpdr:modeS': 2,
  // ELEC-SYSTEMS (9 Nov, the user: "do what you think is best"): the ELT is certified avionics on its own battery, the
  // transponder's tier - not GPS-era electronics
  'av.elt:none': 1, 'av.elt:fitted': 2,
  'av.nav:none': 1, 'av.nav:vor': 2,
  'av.gps:none': 1, 'av.gps:portable': 3, 'av.gps:panel': 3, 'av.gps:glass': 3, 'av.gps:flat': 3, 'av.gps:flatPair': 3,   // G2815
  // ---- gear
  'gear:taildragger': 1, 'gear:floats': 1, 'gear:tricycle': 2, 'gear:hull': 2,
  'susp:bungee': 1, 'susp:spring': 1, 'susp:oleo': 1, 'susp:lever': 2,   // (WILGA-GEAR: the trailing-link oleo leg, the tricycle's stage)
  'fair:glass': 1, 'fair:alloy': 2, 'fair:carbon': 3,
  // ---- canopy / glazing
  'glaze:acrylic': 1, 'glaze:glass': 1, 'glaze:polycarbonate': 2, 'glaze:film': 1,
  'canopy:screen': 1, 'canopy:bubble': 2,
  // ---- energy (the liquid follows the engine; a pack is electric)
  'fuel:avgas100LL': 1, 'fuel:mogas': 1, 'fuel:jetA': 3,
  'cell:lifepo4': 3, 'cell:nmc': 3, 'cell:nca': 3,
  // ---- the STOL kit (G2820: slats, VGs, cuffs, fences, drooped ailerons)
  'kit:stol': 3,
};
// the gear types and canopy styles clampSpec accepts (60_gen_spec.js clampSpec: an unknown is rewritten to the first);
// GATE TECH probes clampSpec with each and with an unknown, so this list cannot drift from it
const TECH_GEAR_TYPES = ['taildragger', 'tricycle', 'floats', 'hull'];
const TECH_CANOPY_STYLES = ['screen', 'bubble'];
// the powertrain families of the editor's `engPower` row (piston / electric / turbine), read off POWERPLANTS: a family
// opens with the first of its engines
const TECH_FAMILIES = { piston: ['four', 'two'], electric: ['electric'], turbine: ['turbine'] };

const techName = seg => (TECH_SEGS[seg] ? TECH_SEGS[seg].name : '');
// the words written next to a greyed row (nothing hover-only, §4.3)
const techWhy = seg => 'Machine shop: ' + techName(seg);
// a key's segment: the table's row, or a family's (its first engine), or null (an option the mask does not know is
// never greyed)
function techSegOf(key) {
  if (typeof key !== 'string') return null;
  if (TECH_TABLE[key] != null) return TECH_TABLE[key];
  const m = /^fam:(\w+)$/.exec(key);
  if (m && TECH_FAMILIES[m[1]] && typeof POWERPLANTS !== 'undefined') {
    let s = null;
    for (const k of Object.keys(POWERPLANTS)) {
      if (!TECH_FAMILIES[m[1]].includes(POWERPLANTS[k].engine.family)) continue;
      const v = TECH_TABLE['eng:' + k];
      if (v != null && (s == null || v < s)) s = v;
    }
    return s;
  }
  return null;
}

// ---- A DESIGN'S STAGE -------------------------------------------------------------------------------------------------
// every option a spec uses, as table keys (deduplicated, in group order). Raw or resolved: an absent row reads as
// GEN_DEFAULT's (what clampSpec would fill), the systems through genSystemsResolve (the one reader the ledger uses)
function techKeysOfSpec(spec) {
  const S = spec && spec.spec && !spec.engines ? spec.spec : (spec || {});
  const out = [], add = k => { if (!out.includes(k)) out.push(k); };
  const D = typeof GEN_DEFAULT !== 'undefined' ? GEN_DEFAULT : {};
  const fu = S.fuselage || {};
  add('mat:' + (fu.material || (D.fuselage && D.fuselage.material) || 'tubeFabric'));
  const surf = v => (v == null ? null : (typeof GEN_SURF_MATERIALS !== 'undefined' && GEN_SURF_MATERIALS[v]) ? v
    : ((typeof GEN_SURF_LEGACY !== 'undefined' && GEN_SURF_LEGACY[v]) || null));
  for (const w of (Array.isArray(S.wings) ? S.wings : [])) { const m = w && surf(w.material); if (m) add('surf:' + m); }
  for (const f of ['finMaterial', 'stabMaterial']) { const m = S.tail && surf(S.tail[f]); if (m) add('surf:' + m); }
  const E = Array.isArray(S.engines) && S.engines.length ? S.engines : (D.engines || []);
  // (ENGINE-DIALS: a custom engine is its FAMILY's - the shop that can build that kind of engine - never the registry row
  // of the join's fallback key, the A-65's, which put a custom turbine in the first segment)
  const famOf = cu => { const f = cu.family || (cu.aspiration === 'electric' ? 'electric' : cu.aspiration === 'turbine' ? 'turbine' : 'four');
                        return Object.keys(TECH_FAMILIES).find(g => TECH_FAMILIES[g].includes(f)) || 'piston'; };
  for (const e of E) if (e && e.custom && typeof e.custom === 'object') add('fam:' + famOf(e.custom)); else if (e && e.type) add('eng:' + e.type);
  if (E.length > 1) add('cfg:twin');
  const pr = S.prop || {};
  add('prop:' + (pr.material || 'wood'));
  add('pitch:' + (pr.pitch || 'standard'));
  for (const k of techKeysOfSystems(S)) add(k);
  const g = S.gear || {};
  add('gear:' + (TECH_GEAR_TYPES.includes(g.type) ? g.type : 'taildragger'));
  add('susp:' + ((typeof GEN_SUSPENSION !== 'undefined' && GEN_SUSPENSION[g.suspension]) ? g.suspension : 'bungee'));
  const faired = (g.fairing && g.fairing !== 'none') || (g.twFairing && g.twFairing !== 'none') || g.legFair === 'fair' || g.twLegFair === 'fair';
  if (faired) add('fair:' + (g.fairMat || 'glass'));
  const cb = S.cabin || {};
  if (cb.glazing !== 'none') add('glaze:' + (cb.glazingMat || 'acrylic'));
  add('canopy:' + (cb.canopy && cb.canopy.style === 'bubble' ? 'bubble' : 'screen'));
  const en = S.energy || {};
  if (en.kind === 'battery') add('cell:' + (en.cell || 'lifepo4'));
  else add('fuel:' + (en.fuel || 'avgas100LL'));
  for (const w of (Array.isArray(S.wings) ? S.wings : [])) if (w && techStolOn(w.stol)) add('kit:stol');
  return out;
}
// the panel's keys: the tier, and the electrics and avionics it resolves to (genSystemsResolve: a radio without a bus
// is dropped, so it is not counted)
function techKeysOfSystems(S) {
  const out = [];
  let R = null;
  try { R = typeof genSystemsResolve === 'function' ? genSystemsResolve(S || {}) : null; } catch (e) { R = null; }
  if (!R) return ['fit:' + ((S && S.systems && S.systems.fit) || 'basic')];
  out.push('fit:' + R.tier);
  for (const k of ['battery', 'alternator', 'starter', 'vac']) out.push('elec.' + k + ':' + R.elec[k]);
  for (const k of ['com', 'xpdr', 'nav', 'gps']) out.push('av.' + k + ':' + R.avionics[k]);
  return out;
}
// a wing's STOL devices: G2820's own reader when it is in the core, else any device that is not 'none' / 0
function techStolOn(st) {
  if (!st || typeof st !== 'object') return false;
  if (typeof genStolOf === 'function') { try { return !!genStolOf(st); } catch (e) { return false; } }
  return Object.keys(st).some(k => !/Span$/.test(k) && st[k] && st[k] !== 'none');
}
// THE STAGE: the highest segment of any option the spec uses (1 for an empty spec). Computed, never stored.
function techStageOfSpec(spec) {
  let s = 1;
  for (const k of techKeysOfSpec(spec)) { const v = techSegOf(k); if (v != null && v > s) s = v; }
  return s;
}
// the keys of a spec above a segment, each with its own: [{ key, seg }]
function techOver(spec, seg) {
  return techKeysOfSpec(spec).map(key => ({ key, seg: techSegOf(key) })).filter(r => r.seg != null && r.seg > seg);
}

// ---- THE CAREER'S MACHINE SHOP ----------------------------------------------------------------------------------------
const techNew = () => ({ seg: 1, entries: [] });
function techNormalise(t) {
  const d = techNew();
  if (!t || typeof t !== 'object') return d;
  const s = Math.round(+t.seg);
  d.seg = Number.isFinite(s) ? Math.max(1, Math.min(TECH_MAX, s)) : 1;
  if (Array.isArray(t.entries)) for (const k of t.entries) if (typeof k === 'string' && TECH_TABLE[k] != null && !d.entries.includes(k)) d.entries.push(k);
  return d;
}
// the machine shop of a document: null = no mask (the sandbox, a career without one)
const careerTechOf = doc => (doc && doc.mode === 'career' && doc.career && doc.career.tech) ? techNormalise(doc.career.tech) : null;
// the player's segment (TECH_MAX when nothing is masked)
const careerTechSeg = doc => { const t = careerTechOf(doc); return t ? t.seg : TECH_MAX; };
// may this career use this option? (an unknown key is never refused)
function careerTechAllows(doc, key) {
  const t = careerTechOf(doc);
  if (!t) return true;
  const s = techSegOf(key);
  return s == null || s <= t.seg || t.entries.includes(key);
}
// may this career own a design of this stage? an OCCASION may stand one segment above (§4.4: own it and fly it, the
// parts above the segment not modifiable)
const careerTechStageOk = (doc, stage, occasion) => stage <= careerTechSeg(doc) + (occasion ? 1 : 0);
// a segment unlocked (the keystone landmark's effect, §4.2): never down, never past TECH_MAX -> { ok, doc, why }
function careerTechUnlock(doc, seg) {
  const t = careerTechOf(doc);
  if (!t) return { ok: false, doc, why: 'no machine shop in this document' };
  const s = Math.max(1, Math.min(TECH_MAX, Math.round(+seg) || 1));
  if (s <= t.seg) return { ok: false, doc, why: 'segment ' + s + ' is open already' };
  const d = JSON.parse(JSON.stringify(doc));
  d.career.tech = Object.assign(techNormalise(d.career.tech), { seg: s });
  return { ok: true, doc: d, why: null };
}

// ---- THE EDITOR'S ROWS --------------------------------------------------------------------------------------------------
// the cage rows that choose an option, each option index -> its key (null = not masked). The join's own vocabularies
// (_cage_join.js: intCons' order, the surfaces' CONS4 after 'as the aeroplane', glazeMat, the canopy tile, fairCons, the
// nacelle mount, the powertrain). Two rows read the page's tables, handed in by the editor: `engPreset` (the row's
// names through CAGE_JOIN_ENGINES) and `cw_material` (CAGE_JOIN_PROP_MATS). GATE TECH holds every list to the join.
const TECH_SURF_ROW = [null, 'surf:carbon', 'surf:steel', 'surf:fabric', 'surf:alloy', 'surf:aluFabric', 'surf:glass', 'surf:fabricAlu'];
// the WING's row has a ninth stop the tail's do not: the foot-launch D-tube (WEIGHT STUDY) - built for a weight, and the
// certificate holds only the wing to it (66_gen_cert), so a tail in it would be a light part with no price
const TECH_WING_ROW = TECH_SURF_ROW.concat(['surf:dtube']);
const TECH_ROWS = {
  intCons: ['mat:carbon', 'mat:tubeFabric', 'mat:wood', 'mat:alloy', 'mat:aluTube', 'mat:glass', 'mat:softShell'],
  // (the second plane's row is the wing row's own: its options, the D-tube's with them)
  wgCons: TECH_WING_ROW, w2Cons: TECH_WING_ROW, finCons: TECH_SURF_ROW, stCons: TECH_SURF_ROW,
  glazeMat: ['glaze:acrylic', 'glaze:polycarbonate', 'glaze:glass', 'glaze:film'],
  canopy: ['canopy:screen', 'canopy:screen', 'canopy:screen', 'canopy:bubble'],
  fairCons: ['fair:glass', 'fair:carbon', 'fair:alloy'],
  // (ENGINE-CONFIGS-2: 4 push-pull, 5 three, 6 four - several engines, the twin's segment, as techKeysOf reads any
  // spec with more than one engine)
  engMount: [null, null, null, 'cfg:twin', 'cfg:twin', 'cfg:twin', 'cfg:twin', 'cfg:twin', null],   // (HULL-B22: 8 the fin)   // (HULL-B15: 7 the tandem)
  engPower: ['fam:piston', 'fam:electric', 'fam:turbine'],
  // WILGA-GEAR: the mains' leg row - only the trailing-link option is gated (the other four keep their reading by the
  // spec's suspension, unchanged)
  s1Leg: [null, null, null, null, 'susp:lever'],
  // ENGINE-DIALS B: the propeller's pitch row (_cage_eng.js PROP_PITCHES, in its order)
  propPitch: ['pitch:auto', 'pitch:climb', 'pitch:standard', 'pitch:cruise', 'pitch:seaplane'],
};
// a row's keys, per option index; ctx: { names (the row's own option names), engines (CAGE_JOIN_ENGINES), propMats
// (CAGE_JOIN_PROP_MATS) } -> [key | null] or null (a row the mask does not read)
function techRowKeys(k, ctx) {
  ctx = ctx || {};
  if (TECH_ROWS[k]) return TECH_ROWS[k].slice();
  if (k === 'engPreset' && Array.isArray(ctx.names) && ctx.engines)
    return ctx.names.map(n => (ctx.engines[n] ? 'eng:' + ctx.engines[n] : null));
  if (k === 'cw_material' && Array.isArray(ctx.propMats)) return ctx.propMats.map(m => (m ? 'prop:' + m : null));
  return null;
}
// a spec PATCH's keys (a design tile's spec writes): the rows it names, only
function techKeysOfPatch(p) {
  const out = [];
  if (!p || typeof p !== 'object') return out;
  if (p.gear && TECH_GEAR_TYPES.includes(p.gear.type)) out.push('gear:' + p.gear.type);
  if (p.gear && p.gear.suspension === 'lever') out.push('susp:lever');                // WILGA-GEAR (the design tile's option)
  if (p.systems && p.systems.fit) out.push('fit:' + p.systems.fit);
  if (Array.isArray(p.engines)) { for (const e of p.engines) if (e && e.type) out.push('eng:' + e.type); if (p.engines.length > 1) out.push('cfg:twin'); }
  if (p.fuselage && p.fuselage.material) out.push('mat:' + p.fuselage.material);
  if (p.cabin && p.cabin.canopy && p.cabin.canopy.style) out.push('canopy:' + p.cabin.canopy.style);
  return out;
}

// ---- THE MARKET AND THE MAKERS ------------------------------------------------------------------------------------------
// THE VALIDATED DESIGNS' KEYS, as their build files are (CONTRACT_DESIGNS[id].build; the twin's floats patch applied).
// A MEASURED table, never typed: GATE TECH re-derives every row from the file with techKeysOfSpec and fails on any
// difference (`node tools/_tech_check.js --emit` prints the table) - the core cannot read a file, the gate can.
const TECH_DESIGNS = {
  cub: ['mat:tubeFabric', 'eng:a65_sensenich74', 'prop:wood', 'pitch:standard', 'fit:basic', 'elec.battery:lead', 'elec.alternator:gen20', 'elec.starter:yes', 'elec.vac:venturi', 'av.com:compact', 'av.xpdr:none', 'av.nav:none', 'av.gps:none', 'gear:taildragger', 'susp:bungee', 'glaze:acrylic', 'canopy:screen', 'fuel:avgas100LL'],
  jodel: ['mat:wood', 'eng:a65_sensenich74', 'prop:wood', 'pitch:cruise', 'fit:basic', 'elec.battery:lead', 'elec.alternator:gen20', 'elec.starter:yes', 'elec.vac:venturi', 'av.com:compact', 'av.xpdr:none', 'av.nav:none', 'av.gps:none', 'gear:taildragger', 'susp:oleo', 'glaze:acrylic', 'canopy:screen', 'fuel:avgas100LL'],
  c172: ['mat:alloy', 'fam:piston', 'prop:alu', 'pitch:standard', 'fit:custom', 'elec.battery:lead', 'elec.alternator:alt60', 'elec.starter:yes', 'elec.vac:pump', 'av.com:compact', 'av.xpdr:modeS', 'av.nav:vor', 'av.gps:none', 'gear:tricycle', 'susp:spring', 'fair:glass', 'glaze:acrylic', 'canopy:screen', 'fuel:avgas100LL'],
  c172stol: ['mat:alloy', 'eng:o540_hartzell', 'prop:carbon', 'pitch:climb', 'fit:custom', 'elec.battery:lead', 'elec.alternator:alt60', 'elec.starter:yes', 'elec.vac:pump', 'av.com:none', 'av.xpdr:none', 'av.nav:none', 'av.gps:flatPair', 'gear:tricycle', 'susp:spring', 'glaze:acrylic', 'canopy:screen', 'fuel:avgas100LL', 'kit:stol'],
  c172f: ['mat:alloy', 'eng:o540_hartzell', 'prop:alu', 'pitch:standard', 'fit:custom', 'elec.battery:lead', 'elec.alternator:alt60', 'elec.starter:yes', 'elec.vac:pump', 'av.com:compact', 'av.xpdr:modeS', 'av.nav:vor', 'av.gps:none', 'gear:floats', 'susp:spring', 'fair:glass', 'glaze:acrylic', 'canopy:screen', 'fuel:avgas100LL'],
  twinf: ['mat:tubeFabric', 'eng:rotax582_ivo', 'cfg:twin', 'prop:carbon', 'pitch:standard', 'fit:basic', 'elec.battery:lead', 'elec.alternator:gen20', 'elec.starter:yes', 'elec.vac:venturi', 'av.com:compact', 'av.xpdr:none', 'av.nav:none', 'av.gps:none', 'gear:floats', 'susp:spring', 'canopy:screen', 'fuel:avgas100LL'],
};
// a maker's model with its options, as keys: the design's keys with the rows its options write replaced (76_procure.js
// prWrite: the engine -> every engine's type; the avionics -> the tier's own electrics and avionics). Exact: GATE TECH
// holds it to techKeysOfSpec(procureSpec(...)) for every model and every option value.
function techKeysOfModel(modelId, opts) {
  if (typeof PROCURE_MODELS === 'undefined' || !PROCURE_MODELS[modelId]) return null;
  const M = PROCURE_MODELS[modelId], o = opts || procureDefaults(modelId), design = procureDesignOf(modelId, o);
  const base = TECH_DESIGNS[design];
  if (!base) return null;
  let keys = base.slice();
  const val = r => (M.opts[r] && o[r] != null && o[r] !== M.opts[r].def) ? M.opts[r].vals[o[r]] : null;
  const ev = val('engine');
  if (ev && ev.eng && PROCURE_ENGINES[ev.eng]) {
    // (ONE-CESSNA 15 Nov: a stock engine replaces the design's engine, a stock one (eng:) or a custom one (fam:) - THE Cessna,
    //  list:50, flies a custom engine: its techKeysOfSpec says fam:, the stock engine's spec says eng: alone)
    const at = keys.findIndex(k => k.startsWith('eng:') || k.startsWith('fam:'));
    keys = keys.filter(k => !k.startsWith('eng:') && !k.startsWith('fam:'));
    keys.splice(Math.max(0, at), 0, 'eng:' + PROCURE_ENGINES[ev.eng].type);
  }
  const av = val('avionics');
  if (av && av.fit) {
    const at = keys.findIndex(k => /^(fit|elec\.|av\.)/.test(k));
    keys = keys.filter(k => !/^(fit|elec\.|av\.)/.test(k));
    keys.splice(Math.max(0, at), 0, ...techKeysOfSystems({ systems: { fit: av.fit } }));
  }
  return keys;
}
function techStageOfKeys(keys) {
  let s = 1;
  for (const k of keys || []) { const v = techSegOf(k); if (v != null && v > s) s = v; }
  return s;
}
const techStageOfModel = (modelId, opts) => { const k = techKeysOfModel(modelId, opts); return k ? techStageOfKeys(k) : null; };
// a listing (used, or a story occasion) of this career: its stage <= the segment, one above for an occasion; a stage the
// table cannot read (a design with no row) is never shown in a masked career
function techListingOk(doc, L) {
  if (!careerTechOf(doc)) return true;
  const s = L ? techStageOfModel(L.model, L.opts) : null;
  return s != null && careerTechStageOk(doc, s, !!(L && L.occasion));
}
// a maker's model in the catalogue: its STOCK model at or below the segment
const techModelOk = (doc, modelId) => { if (!careerTechOf(doc)) return true; const s = techStageOfModel(modelId); return s != null && s <= careerTechSeg(doc); };
// an option value on the sheet: the model with that one value at or below the segment
const techOptionOk = (doc, modelId, opts, row, val) => {
  if (!careerTechOf(doc)) return true;
  const s = techStageOfModel(modelId, Object.assign({}, opts || procureDefaults(modelId), { [row]: val }));
  return s != null && s <= careerTechSeg(doc);
};

//# sourceURL=career_core.js
