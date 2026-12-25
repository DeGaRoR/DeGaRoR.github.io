// ===========================================================================
// THE GAME PREMISES — bases, hangars, and where every aeroplane stands.
// (G2095, futureDesigns/GAME-PREMISES-2026-10-06.md — the first slice: the
// data model and the rules, pure, node-tested by GATE GAMEPREM.)
// ===========================================================================
// THE WORDS. The player sees "premises" (the release's name). The code says
// `player*` / `hangar*` / `BASE_OFFERS`, because PREMISES_* is already the
// world editor's record (27_premises.js) and the two must never be confused:
// that one says where a field's buildings stand; this one says which of them
// the player HOLDS and what is parked inside.
//
// THE MODEL (all of it lives in the player document, 70_player.js v2):
//   a BASE      an aerodrome where the player holds at least one hangar —
//               DERIVED from the sheds' `base`, never stored twice.
//   a HANGAR    `doc.sheds[id]`: one of the three garage presets (SHELLS:
//               field / club / works) with its OWN dims, kits and dress — the
//               unique interior — plus `base`, `tenure` (own | rent). Its id
//               is the PLOT it stands on (BASE_OFFERS), so a plot is held at
//               most once by construction. HOME's starter is plot HOME.
//   the FLEET   `doc.fleet[slotName]` = { hangar, aero, foot? }: inside a
//               hangar (hangar set, aero = its base) or tied down outside at
//               an aerodrome (hangar null). A slot is one airframe — the
//               flydiy.build.* envelope stays the file cabinet.
//   MONEY       `doc.mode`: 'sandbox' records what things WOULD cost and
//               charges nothing (today's game, and every migrated profile);
//               'career' charges the wallet. The rules are the same in both.
//
// THE RULES THIS FILE HOLDS (GATE GAMEPREM proves each, and each refusal
// leaves the document exactly as it came — every operation works on a
// clone and returns { ok, doc, why }):
//   CAPACITY    an aeroplane is IN a hangar only if its span passes the
//               door and the whole set inside packs on the floor beside the
//               fit-out (hangarPark). Repacked from scratch every time — the
//               hangar crew shuffles; history never decides what fits.
//   STORING     wheel in / wheel out at the base the aeroplane stands at.
//   MOVING      only by flying it (playerArrive after a stop): into a hangar
//               of yours with room there, else tied down outside. A flight
//               that ends anywhere else (a crash, a field, the page closed)
//               moves nothing — the aeroplane is where it departed from
//               (playerRecover charges the trip home in career).
//   HOLDING     acquire a free plot (bought: the price), release an EMPTY
//               hangar (never the main one), upgrade shell / dims / kits only
//               while everything inside still fits.
//
// THE USER'S CALLS (6 Oct, GAME-2026-10-06.md §R; G2230 PREM-S2 amends S1's
// rules to them — no PLAYER_V step, the v2 shape holds):
//   GQ4     AT MOST TWO SIDE HANGARS. The MAIN hangar is HOME's starter shed
//           (plot HOME); a side hangar is any other held shed. playerAcquire
//           refuses a third, with a reason. An older document holding more
//           keeps them all (playerNormalise marks the extra ones `legacy`;
//           they still work, and the cap still counts them: refuse nothing).
//   GQ5     "BRING IT HOME" IS FREE in both modes: playerRecover charges 0
//           and still writes its ledger line; playerBringHome puts it back in
//           the hangar it last left, else the main hangar, else stationed at
//           HOME.
//   G-COST  NO RUNNING COSTS: no rent (tenure 'rent' is never offered and
//           playerAcquire refuses it; the field stays so v2 is unchanged and
//           an old rented shed is kept), no per-hour charge of any kind.
//   GQ7     SLOTS ON TOP OF GEOMETRY: the main hangar holds the build bay + 2
//           parked; a side hangar 1, or 2 if its shell is the club. An
//           aeroplane is inside only if a slot is free AND hangarPark packs
//           it — a slot is a cap, never a promise the room cannot keep.
//   GQ7     OUTSIDE WEAR, visual only: a fleet row stationed outside carries
//           `outSince` (the flown clock it went outside at) and `wearOut`
//           (0..1, frozen by a hangar stop, reset by Repair / Paint);
//           playerWearNow reads it, playerWearMacro hands it to the G345
//           weathering macros. No physics, no cost.
//
// Pure: no THREE, no DOM, no storage. Reads SHELLS / HANGAR_KITS / hangarFit
// / hangarFootprint / hangarCaps (26_hangar_fit.js), GP_PARKED_DEFAULT
// (25_airfield.js) and the document helpers of 70_player.js.
// ===========================================================================

// ---- WHAT CAN BE HELD -----------------------------------------------------
// Per aerodrome id (Jolene's, the island the game plays; the analytic world
// has HOME only): its plots, keyed by the HANGAR ID a holder gets. The first
// plot of a field is the field's own id, so v1's `sheds.HOME` IS plot HOME.
//   shells   which of the three presets that plot takes (a hill strip has
//            no room for a works; a seaplane base's slipway takes a timber
//            shed or a club)
//   kits     what comes with it — a derelict shed with a bench in it
//            (HANGARS §6's fantasy) is a plot whose kits say so
//   pf       the price factor on the shell's price: remote is cheaper
//   dims     per shell, the size this plot's shed is offered at (inside the
//            shell's lims) — the unique interior starts here: Tamgas Hill's
//            field shed is wide enough for a Cub's 10.8 m (door 12 m), the
//            mine's derelict one is the bare 14 m shed that takes a Jodel
//            and nothing wider, the seaplane bases' are tall enough for floats
// w2 (02/20) is HOME's own field and gets no plot of its own; East Point
// Clearing (150 m) has tie-downs and nothing to build on. The plot's
// PLACE in the world (x, z, door heading) is the premises record's —
// session 3 (GAME-PREMISES §5); HOME's is the club hangar G434 stood.
const BASE_OFFERS = {
  // G2743 (STORY, the user 18 Oct): THE CABIN STRIP - runway w1 'Cabin Strip' of the user's save 17 (gravel 383 m, an S up
  // a lake valley, one approach through a mountain gap); its base plot 'w1' at the flat top end (SCENERY-ED-2). The
  // story's start GRANTS it (79_story.js storyStart): the smallest shed, made comfortable. "The middle of nowhere."
  w1: {
    words: 'the Cabin Strip · gravel up a lake valley',
    // (G2745) the Field shed only (the smallest shed; its footprint fits the strip's flat top), 18 x 20 m (ED-2 places the plot for it) so a
    // Cub stands inside with its kits (GATE GAMEPREM: "the field as offered takes a cub")
    // (G3352, the user 22 Oct: "I liked it messy ... the wing in building, the plane in building, a couple of woodworking
    // machines and other props") the cabin is the cozy workshop: every kit but the office. The 'bench' KIT is the work
    // bench (decor); the certification bench (the TOOL) never stands here (app.js storyBenchRule)
    // (G3352, the user 22 Oct: "If all props do not fit the hangar, you may slightly increase its size") 10 x 11 (20 x 22 m,
    // the field shell's widest): with every kit the story's ultralight (Rufus, class ul1) stands inside; a Cub does not, and
    // the story never brings one here (its client Cub lives at HOME) - `takes` names the class the offer is held to
    plots: { w1: { shells: ['field'], kits: ['park', 'bench', 'wood', 'metal', 'store', 'handling', 'comfort', 'curio', 'wip'], pf: 0.6,
                   // (G3537, the user 25 Oct: "The shed should have a door exactly 10m wide, that was the brief and the
                   // constraint on the cabin strip" - then: "the pair of doors, keep the clutter and you may add a meter or 2
                   // on each side, for a total of 16-18m. Don't make it longer") the door 10.0 m, a bi-parting PAIR of 5.2 m
                   // leaves; Rufus's 9.8 m wing passes it with 0.1 m a side (doorClr - the door was cut for it); the width the
                   // smallest in 16-18 m where the fit drops none of the cozy kit AND the ultralight still parks: 18 m (25 Oct: hangarFit
                   // places 41 pieces as at 20 m from 17 m up - 16 m loses the engine stand and a propane bottle - but at 17 m the
                   // ultralight finds no room beside them, hangarRoomFor 0; GATE STORY); 22 m deep, as before
                   // (G3540, the user 25 Oct: "a hand-painted sign on a wood plank that says 'the Shed' ... hung on a visible
                   // wall inside the small shed, and also as a sign on top of the door. Ideally, it's a large one, 2m wide")
                   // the one plank twice: over the door pair, and inside under the eave - on the back wall the stand looks
                   // at or the flank beside it, wherever the room's fit leaves it clear (hangarSignSpot: never behind the
                   // hung wing or its straps, the user 25 Oct), from 3.5 m toward the person door outward
                   // (G3540 v3, the user 26 Oct: "the shed panel can be 4 times bigger, in and out"): 4 m wide, twice the
                   // first board each way (four times its face); over the door and inside alike
                   // (G3540 v4, the user 27 Oct: "about 8 meters total, and it should fit on the gambrel. Inside, maybe a
                   // 6 meters one, and no problem if it hangs low"): 8 m asked over the door - HANGAR_GEN fits it to the
                   // gable (~5.5 m on this 18 m front, clear of the leaf's track); 6 m inside, hung under the eave
                   // (G3541/G3542, the user 25 Oct: "the pavement in front: concrete in the garage and dirt in the world -
                   // aligned and the same materials"; "the building is not anchored"): ONE ground for the room and the world
                   // - the site's dirt, 14 m out of the door and a metre past each flank, a metre round the back, dark at the
                   // walls and gone a metre out; the walls' foot dark, gone a metre up
                   // (HANGAR-OUTDOORS 17 Nov, the user: "the small one is put on a dirt path": the set is the world's dirt road's own,
                   // 'dirtS' - the site library's 'dirt' read as a red-brown band in the room)
                   takes: 'ul1', dims: { field: { HW: 9, HD: 11, EAVE: 4.0, door: 10, doorClr: 0.1, leaves: 2,
                                                  sign: { key: 'the_shed', w: 8.0, inside: 3.5, inW: 6.0 },
                                                  ground: { set: 'dirtS', apron: 14, side: 1, ring: 1, fade: 2.5, ao: 0.55, foot: 0.5 } } },
                   // (G3353, the user 22 Oct: "get rid of the large router (the largest of the woodworking machines). Keep
                   // only the 2 smaller ones (the drill and another)") the two smallest machines stay - the pillar drill and
                   // the thicknesser; the panel saw (4.4 x 3.6 m), the band saw and the surface planer are left out
                   // (GARAGE-FIXES, the user 21 Nov: "Let's get rid of the wing in construction in the small hangar": the wing hung on the
                   // doors and the wing on its stands both go; the fuselage on its trestles stays)
                   omit: ['panelsaw', 'bandsaw', 'jointer', 'wipWingHang', 'wsWing'],
                   // (G3354, the user 22 Oct: "We need light in the cabin, right now it's a dark hole") a work lamp hung
                   // ahead of the stand, aimed into the ultralight's cockpit (hangar.js opts.workLamp)
                   workLamp: { cd: 40 },
                   // (G3354, the user 22 Oct: "Maybe the lamps are too directly on top of the wing") the field cross hung
                   // one fitting over the stand and two over the 9.8 m wing's tips: those three hang ahead of the leading
                   // edge instead (the 23 Oct stills' pick, d2), the fore and aft fittings stay. hangar.js LAMP_XZ units
                   lampXZ: [[-8, 0], [-3.1, 0], [8, 0], [-3.1, 7.6], [-3.1, -7.6]] } },
  },
  HOME: {
    words: 'Jolene AFB · the WWII field',
    plots: {
      HOME: { shells: ['club', 'works', 'field'], kits: null, pf: 1, starter: true,
              dims: { field: { HW: 9, HD: 10, EAVE: 4.0 } } },
      // DERELICT-HANGAR (the user 9 Nov: "in the story at some point you can buy that one ... it's actually restoring it,
      // from the state of the actual ... World War II hangar, which is currently derelict"): until it is held, HOME.2
      // stands the large hangar DERELICT (closedStage 0: DERELICT_GEN's stage, the world's derelictShell); held, it is the
      // player's - restored unless the story names its stage (dims.stage)
      // THE STORY'S (A0 9 Nov: "the removed long club hangar was the 'field' career track's payoff ... Your derelict's repair
      // IS that story"): in a career the unbought building stands at the field track's stage - HOME-DERELICT (the user 10 Nov,
      // "the 4 phases"): the track has 3 steps, each its own stage - 0 derelict, 1 made safe, 2 roofed, 3 restored; the sandbox
      // (no story) keeps it derelict
      'HOME.2': { shells: ['works', 'club', 'field'], kits: ['park'], pf: 1, closedShed: true, closedStage: 0,
                  closedTrack: { track: 'field', stages: [0, 1, 2, 3] },
                  dims: { field: { HW: 9, HD: 10, EAVE: 4.0 } } },
    },
  },
  w3: {
    words: GAME_NAMES.fields.w3 + ' · a strip above the trees',
    plots: { w3: { shells: ['field'], kits: ['park', 'bench'], pf: 0.8,
                   dims: { field: { HW: 8.5, HD: 9, EAVE: 3.6 } } } },
  },
  tw_ski: {
    words: 'Skyline Altiport · snow, and a short slope',
    plots: { tw_ski: { shells: ['field', 'club'], kits: ['park'], pf: 0.9,
                       dims: { field: { HW: 9, HD: 10, EAVE: 4.0 } } } },
  },
  mn_strip: {
    words: GAME_NAMES.mine + ' · a derelict shed on the street',
    plots: { mn_strip: { shells: ['field'], kits: ['park', 'bench', 'curio'], pf: 0.5, derelict: true, closedShed: true } },
  },
  SEA: {
    words: GAME_NAMES.fields.SEA + ' · a slipway',
    plots: { SEA: { shells: ['field', 'club'], kits: ['park', 'store'], pf: 1, water: true,
                    dims: { field: { HW: 9, HD: 10, EAVE: 4.4 } } } },
  },
  mk_sea: {
    words: GAME_NAMES.town + ' · the seaplane float',
    plots: { mk_sea: { shells: ['field'], kits: ['park'], pf: 0.8, water: true,
                       dims: { field: { HW: 9, HD: 10, EAVE: 4.4 } } } },
  },
  // CABIN-LAKE (the user, 25 Oct via A0: "add a seaplane lane on the lake in front of the cabin strip? Where I installed piers?"):
  // the lake below the Cabin Strip, a slipway shed on the north shore by the user's trestle pier
  cb_sea: {
    words: GAME_NAMES.fields.cb_sea + ' · a slipway by the cabin',
    plots: { cb_sea: { shells: ['field'], kits: ['park'], pf: 0.7, water: true,
                       dims: { field: { HW: 9, HD: 10, EAVE: 4.4 } } } },
  },
};

// The money's rules (the PRICES are THE PRICE BOOK's since G2260 ECONOMY, P5a:
// 76_economy.js ECON_BOOK - shells, kits, as ratios of the ledger's Cub).
const PREM_RATES = {
  // (G2260 ECONOMY: a shell's price is THE PRICE BOOK's - 76_economy.js econShellPrice - `clubPrice` went with it)
  // (G-COST, G2230: no rent - `rentPerHour` is gone with every per-hour charge; hangars are bought, never rented)
  resale: 0.5,           // an owned hangar released returns this share of what it cost
  rebuildCredit: 0.5,    // a shell swapped in place credits this share of the old shell's price
  recoverBase: 0,        // GQ5 (G2230): "bring it home" is FREE in both modes - the ledger line is still written...
  recoverKm: 0,          // ...at 0, so the history says it happened
  labourFit: 0.8,        // repairs / edits in a hangar that has every verb the aeroplane wants
  labourShort: 1.0,      // ...that lacks one
  labourAway: 1.25,      // ...with no hangar of yours (a field's mechanic)
  ledgerMax: 200,
};
// what a kit costs to fit (the starter's kits came with it); nothing refunds a kit: KIT_PRICES is THE PRICE
// BOOK's (G2260 ECONOMY, 76_economy.js: the kits as ratios of the ledger's Cub)

// THE THREE CONCEPTS, AS NUMBERS (GAME §R GQ4 / GQ7; G2230). The main hangar
// is HOME's starter shed - the workshop, the only place an aeroplane is built
// (GQ3). Its slots: the build bay + 2 parked. A side hangar: 1, or 2 for a
// club shell (a field shed is honestly a one-aeroplane shed). At most two
// side hangars. Checked ON TOP of hangarPark: an aeroplane is inside only if
// a slot is free AND the floor packs it.
const PREM_MAIN = 'HOME';
const PREM_SIDE_MAX = 2;
// mainClub (G2319.1): a CAREER's main hangar that is today's club takes the bay + 1 - its fully kitted floor holds the
// stand and one more in tandem (the garage's club + 1), never two beside it; the sandbox's ledger keeps `main`
const PREM_SLOTS = { bay: 1, main: 2, mainClub: 1, side: 1, sideClub: 2 };
// HANGAR-STORAGE (G2690, futureDesigns/game/HANGAR-STORAGE-2026-10-10.md, the user's OK of 10 Oct): A BUILDING HAS
// SLOTS - `inside` (shown, numbered, beside the floor: the garage's residents) and `outside` (its apron: the fleet's
// tie-down spots) - taken from its SHELL (data, not code) unless the shed itself says otherwise (`sheds[id].slots =
// { inside?, outside? }`: the hook a derelict hangar uses - 0 inside until restored; nothing builds one yet). PREM_SLOTS
// above is the S2 table these supersede (kept for an older reader): every held building has ONE floor (the stand)
// plus its inside slots. Outside, per AERODROME: the sum of its held buildings' aprons, capped by the aerodrome's
// COOKED fleet spots (`spots`, the counts of src/viewer/fleet_spots_pack.js - GATE STORAGE holds them to the pack) and
// by `outsideMax` (the drawn cap, FLEET-PROPS' 6). LONG-TERM is unlimited and never drawn. A CAREER's club MAIN hangar
// has PREM_SLOTS.mainClub (1) inside, not the shell's 2 (G2319.1, the user: keep today's club; the sandbox keeps 2).
const PREM_STORE = {
  shells: { club: { inside: 2, outside: 6 }, works: { inside: 4, outside: 6 }, field: { inside: 0, outside: 2 } },
  outsideMax: 6,
  // w5-w8: the field club's and SHIP-2's contract fields, cooked since train 52 / 53 (GATE STORAGE caught the pack ahead of this table);
  // w4 strip 9 + w1 the Cabin Strip (G3097, SCENERY-ED-2's cook); mt_strip Ardent Altiport (OBSERVATORY-SITE: 0 - the flat top is the
  // stand and the helipad, no tie-down row fits, as tw_ski)
  // (SCENERY-SHIP-23, the user's Jolene AFB (23) save 30 Nov: + its six strips as the fleet's cook stands them - w10 Cove Sea's lane
  //  and w12 The Ridge's 15 m have no room: 0; the AFB (24) export's w15 as cooked)
  // (SCENERY-SHIP-30, 1 Dec: the user's AFB (30) made nv_strip 6 m and w6 14 m wide - the cook stands nv_strip 3, w6 3)
  // MASTER-GREEN (22 Nov): the pack ahead of this table again since L40f - w4 12
  // (AFB-0220-B2's cook), tw_ski 2 (SKYLINE-RESORT's parking area), xw_rough 0 (AFB-0220's 02R/20L, a lane: no row)
  //  (train L40U: w4 12 and xw_rough 0 as the pack cooks them, the rest as SCENERY-SHIP-23/30)
  // (SCENERY-CLEANUP, the user's 1 Dec clean-up: the summit's glider hangar back off Skyline Altiport's parking - the cook stands tw_ski 1)
  // (map rev 40, 14 Dec, the user's AFB (41) save as cooked: w4 12 -> 11 - their new gravel road r66 runs 13 m past an apron row's
  //  spot; w1 3 -> 4 - r46's bed as they re-drew it frees a ring spot; w11 12 -> 9 - Cabin Lake Meadow made an altiport, its apron
  //  re-cut, and the cook's flat test now the census's (25_airfield fleetSpots: every footprint's corners); w24 Deer's Bar new, 1)
  // (ZONES, World 25 Dec, brutus-3's STORAGE red: zones-1's cook (zones-fix-2, 591c53b14) undrew the 14 plane parks - no disc,
  //  no wheels surface - and the fleet cook stands its spots on what is left: w5 7 -> 8, w12 0 -> 1, w15 3 -> 8, w16 1 -> 4,
  //  w18 12 -> 11, w24 1 -> 2; this table had not followed. T2's re-cook (archetypes retired) keeps every count)
  spots: { w2: 12, HOME: 12, w3: 12, SEA: 12, mk_sea: 12, nv_strip: 3, mn_strip: 0, tw_ski: 0, w5: 8, w6: 3, w7: 12, w8: 12, w4: 11, w1: 4, cb_sea: 12, mt_strip: 0,
           w9: 12, w10: 0, w11: 9, w12: 1, w13: 12, w14: 12, w15: 8, w16: 4, w17: 0, w18: 11, w19: 0, xw_rough: 0,
           // (AFB39, 10 Dec, the user's AFB (39) save as cooked: Skyline's one spot went with its car park; w11, w13 and w15 reshaped; w20-w23 new)
           w20: 12, w21: 12, w22: 0, w23: 12, w24: 2 },
  kinds: ['floor', 'inside', 'outside', 'long', 'away'],
};
// THE OUTSIDE WEAR (GQ7): visible chalking and streaks after ~10 flown hours
// stationed outside. `age` carries the chalk and the fade (aeroweather.js
// AERO_WX_LAYERS: chalk 0.70 x age -> 0.42 at full wear), `rain` the drips.
// `step` quantises what a bake is signed with (a prop re-bakes per step, not
// per flown second).
const PREM_WEAR = { hours: 10, age: 0.6, rain: 0.5, step: 0.05 };

// ---- THE ROOM, AS A FLOOR --------------------------------------------------
// A hangar's dims: the shell's defaults under the shed's own, per key (the
// page's setShell always writes them explicitly; the starter's absent dims
// are the club's, which is the site's declaration too — playerShedDims).
function hangarDims(shed) {
  const sh = (typeof SHELLS !== 'undefined' && SHELLS[shed && shed.shell]) || SHELLS.club;
  const d = (shed && shed.dims) || {};
  const pick = k => (typeof d[k] === 'number' && isFinite(d[k]) && d[k] > 0) ? d[k] : sh.dims[k];
  const out = { HW: pick('HW'), HD: pick('HD'), EAVE: pick('EAVE') };
  // G3537: a shed's own door (the cabin's 10 m) and its clearance through it, when it names them
  if (typeof d.door === 'number' && isFinite(d.door) && d.door > 0) out.door = d.door;
  if (typeof d.doorClr === 'number' && isFinite(d.doorClr) && d.doorClr >= 0) out.doorClr = d.doorClr;
  if (d.leaves === 2) out.leaves = 2;   // a bi-parting pair (hangar.js, the timber shed)
  // G3540: a shed's own sign ({ key, w, inside }: HANGAR_GEN signDials - over the door, and on the back wall inside)
  if (d.sign && typeof d.sign.key === 'string' && d.sign.key) out.sign = Object.assign({}, d.sign);
  if (d.ground && typeof d.ground.set === 'string' && d.ground.set) out.ground = Object.assign({}, d.ground);   // G3541/G3542
  // DERELICT-HANGAR: the large hangar's restoration stage (0 derelict .. 3 restored; the story's to set - absent, restored)
  if (Number.isFinite(d.stage)) out.stage = Math.max(0, Math.min(3, Math.round(d.stage)));
  return out;
}
// THE DOOR, hangar.js's own two lines (GATE GAMEPREM source-scans them so the
// two cannot drift): nearly the whole gable end; the portal's header takes
// 1.4 m under the eave (6.4 at most), the timber lintel 0.5.
function hangarDoor(shed) {
  const D = hangarDims(shed);
  const sh = (typeof SHELLS !== 'undefined' && SHELLS[shed && shed.shell]) || SHELLS.club;
  const timber = sh.frame === 'timber', FRAME = sh.frame;
  const D0 = D, HW = D.HW;   // (G3537: hangar.js's own expression, read with the same names; DERELICT-HANGAR: the steel frame's door)
  return { w: (D0.door > 0) ? Math.min(D0.door, 2 * HW - 1) : FRAME === 'steel' ? 0.8 * (2 * HW - 2) - 0.34 : Math.max(6, 2 * HW - 5), h: timber ? D.EAVE - 0.5 : FRAME === 'steel' ? Math.min(7.6, D.EAVE - 1.9) : Math.min(6.4, D.EAVE - 1.4),
           z: (typeof hangarBay === 'function' && hangarBay(shed && shed.shell, D)) ? hangarBay(shed && shed.shell, D).doorZ : 0 };
}
// What the fit-out stands on the floor: every prop and recipe hangarFit
// PLACED (an unplaced one stands nowhere), as a plan rectangle at its
// footprint — full height, conservatively: a high wing passing over a low
// bench is a later refinement (GAME-PREMISES Q9), and it can only add room.
function hangarObstacles(shed, reg) {
  if (typeof hangarFit !== 'function') return [];
  const kits = (shed && Array.isArray(shed.kits) && shed.kits.length) ? shed.kits : ['park'];
  // G2315: the shed's LAYOUT (cozy: the career's works) stands the kits elsewhere - its rows are the floor's obstacles
  const fit = hangarFit(hangarDims(shed), kits, { shell: (shed && shed.shell) || 'club', reg, layout: shed && shed.layout,
    omit: shed && shed.omit });   // G3353
  const orient = (f, ry) => (Math.round((ry || 0) / (Math.PI / 2)) & 1) ? [f[1], f[0]] : [f[0], f[1]];
  const out = [];
  for (const p of fit.placed) {
    const f = orient(hangarFootprint(p.prop, reg), p.ry);
    out.push({ key: p.prop, x0: p.x - f[0], x1: p.x + f[0], z0: p.z - f[1], z1: p.z + f[1] });
  }
  for (const r of fit.recipes) {
    const K = HANGAR_KITS[r.kit], row = K && K.recipes.find(q => q.recipe === r.recipe);
    const foot = r.foot || (row && row.foot);          // the placed row's own (a layout's rows are not the kit's)
    if (!foot) continue;
    const f = orient(foot, r.ry);
    out.push({ key: r.recipe, x0: r.x - f[0], x1: r.x + f[0], z0: r.z - f[1], z1: r.z + f[1] });
  }
  return out;
}

// ---- PARKING ----------------------------------------------------------------
// An aeroplane's plan footprint is 25_airfield.js's: { half (the half-span),
// fwd (nose and prop ahead of the engine mount), aft (the tail behind it),
// h? (the height, when measured) }. A build nobody measured yet is the
// default single (GP_PARKED_DEFAULT: 12 m span) — wrong for a microlight, but
// wrong in the safe direction.
const PARK_CLR = 0.5;        // round every parked aeroplane: 1 m wingtip to wingtip, 0.5 m to a wall
const PARK_DOOR_CLR = 0.3;   // each side of the span, through the door
const PARK_STEP = 0.5;       // the packer's scan, metres
function parkFoot(f) {
  const d = (typeof GP_PARKED_DEFAULT !== 'undefined') ? GP_PARKED_DEFAULT : [6.0, 1.6, 6.6];
  const n = (v, def) => (typeof v === 'number' && isFinite(v) && v > 0) ? v : def;
  const o = { half: n(f && f.half, d[0]), fwd: n(f && f.fwd, d[1]), aft: n(f && f.aft, d[2]) };
  if (f && typeof f.h === 'number' && isFinite(f.h) && f.h > 0) o.h = f.h;
  return o;
}
// does it pass the door? -> '' or why not
function hangarDoorWhy(shed, foot) {
  const door = hangarDoor(shed), f = parkFoot(foot);
  const span = 2 * f.half;
  // G3537: a door cut for one aeroplane names its own clearance (the cabin's: Rufus's 9.8 m through 10 m)
  const D = hangarDims(shed), clr = D.doorClr !== undefined ? D.doorClr : PARK_DOOR_CLR;
  if (span + 2 * clr > door.w)
    return 'the span (' + span.toFixed(1) + ' m) does not pass the ' + door.w.toFixed(1) + ' m door';
  if (f.h && f.h > door.h - 0.1)
    return 'the height (' + f.h.toFixed(1) + ' m) does not pass the ' + door.h.toFixed(1) + ' m door';
  return '';
}
// THE PACKER. hangarPark(shed, planes[{ name, foot }], opts{ reg }) ->
//   { placed[{ name, x, z, rect }], unplaced[{ name, why }], door, dims, area, used, how }
// with placed.length + unplaced.length === planes.length, always (opts.bail,
// hangarRoomFor's own, stops at the first miss and does not hold that).
// In the room's frame (hangar.js): doors at -x, x across the depth (+-HD),
// z across the width (+-HW). Every aeroplane is parked NOSE TO THE DOOR.
// First fit, biggest first (keep-out area, then name — deterministic), each
// scanned from the BACK wall forward. Two orders across the width, the better
// kept (more placed; a tie keeps the first): from the CENTRE line outward —
// a lone aeroplane stands in the middle of the bay, as the garage shows it —
// and from the WALL across, which packs a bare shed two abreast. The scan is
// a 0.5 m grid plus every position flush against a wall, the fit-out or an
// aeroplane already parked (the corner points a hand would try first).
function hangarPark(shed, planes, opts) {
  const D = hangarDims(shed), door = hangarDoor(shed);
  const BAY = typeof hangarBay === 'function' ? hangarBay((shed && shed.shell) || 'club', D) : null;
  // opts.keep (G2315, the garage's residents): floor already taken - the build stand's aeroplane, { x0, x1, z0, z1 } in
  // the room's frame - packed around like the fit-out
  const obs = hangarObstacles(shed, opts && opts.reg).concat((opts && Array.isArray(opts.keep)) ? opts.keep : []);
  const list = (planes || []).map(p => {
    const f = parkFoot(p.foot);
    return { name: p.name, f, lx: f.fwd + f.aft + 2 * PARK_CLR, lz: 2 * (f.half + PARK_CLR) };
  });
  list.sort((a, b) => (b.lx * b.lz - a.lx * a.lz) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const hit = (r, q) => r.x0 < q.x1 - 1e-9 && r.x1 > q.x0 + 1e-9 && r.z0 < q.z1 - 1e-9 && r.z1 > q.z0 + 1e-9;
  const run = how => {
    const placed = [], unplaced = [], rects = [];
    for (const p of list) {
      const why = hangarDoorWhy(shed, p.f);
      if (why) { unplaced.push({ name: p.name, why }); continue; }
      // the engine mount's range: the keep-out rectangle inside the walls
      const cxHi = D.HD - p.f.aft - PARK_CLR, cxLo = -D.HD + p.f.fwd + PARK_CLR;
      // DERELICT-HANGAR: the clear bay and the door's line (the large hangar's gallery and facade; the club: +-HW and 0)
      const czHi = (BAY ? BAY.z1 : D.HW) - p.f.half - PARK_CLR, czLo = BAY ? BAY.z0 + p.f.half + PARK_CLR : -czHi, zc0 = BAY ? BAY.doorZ : 0;
      let got = null;
      if (cxHi >= cxLo - 1e-9 && czHi >= czLo - 1e-9) {
        const near = obs.concat(rects);
        const xs = new Set(), zs = new Set();
        for (let x = cxHi; x >= cxLo - 1e-9; x -= PARK_STEP) xs.add(+x.toFixed(3));
        for (let k = 0; k * PARK_STEP <= Math.max(czHi - zc0, zc0 - czLo) + 1e-9; k++) { zs.add(+(zc0 + k * PARK_STEP).toFixed(3)); zs.add(+(zc0 - k * PARK_STEP).toFixed(3)); }
        xs.add(+cxLo.toFixed(3)); zs.add(+czHi.toFixed(3)); zs.add(+czLo.toFixed(3));
        for (const o of near) {
          xs.add(+(o.x0 - p.f.aft - PARK_CLR).toFixed(3)); xs.add(+(o.x1 + p.f.fwd + PARK_CLR).toFixed(3));
          zs.add(+(o.z0 - p.f.half - PARK_CLR).toFixed(3)); zs.add(+(o.z1 + p.f.half + PARK_CLR).toFixed(3));
        }
        const X = Array.from(xs).filter(x => x <= cxHi + 1e-9 && x >= cxLo - 1e-9).sort((a, b) => b - a);
        const Z = Array.from(zs).filter(z => z <= czHi + 1e-9 && z >= czLo - 1e-9)
          .sort(how === 'centre' ? ((a, b) => (Math.abs(a - zc0) - Math.abs(b - zc0)) || (b - a)) : ((a, b) => a - b));
        for (const cx of X) {
          const x0 = cx - p.f.fwd - PARK_CLR, x1 = cx + p.f.aft + PARK_CLR;
          const band = near.filter(o => x0 < o.x1 - 1e-9 && x1 > o.x0 + 1e-9);   // what this depth meets
          for (const cz of Z) {
            const r = { x0, x1, z0: cz - p.f.half - PARK_CLR, z1: cz + p.f.half + PARK_CLR };
            if (band.some(o => hit(r, o))) continue;
            got = { name: p.name, x: cx, z: cz, rect: r };
            break;
          }
          if (got) break;
        }
      }
      if (got) { placed.push(got); rects.push(got.rect); }
      else {
        unplaced.push({ name: p.name, why: 'no floor left' + (obs.length ? ' beside the fit-out' : '') });
        if (opts && opts.bail) break;     // hangarRoomFor's yes / no: the first miss answers it
      }
    }
    return { placed, unplaced, rects, how };
  };
  let best = run('centre');
  if (best.unplaced.length) {
    const w = run('wall');
    if (w.placed.length > best.placed.length) best = w;
  }
  const area = 4 * D.HW * D.HD;
  const used = best.rects.reduce((s, r) => s + (r.x1 - r.x0) * (r.z1 - r.z0), 0);
  return { placed: best.placed, unplaced: best.unplaced, door, dims: D, area, used, how: best.how };
}
// how many of THIS aeroplane the hangar takes beside what is in it (the
// premises screen's "room for 2 more Cubs"): the largest n for which the
// residents and n copies all pack — a binary search, five packs not twenty
// (the packer is monotone in practice: one more copy never makes room).
// Capped at 24: it is a readout, not a census.
function hangarRoomFor(shed, foot, residents, opts) {
  if (hangarDoorWhy(shed, foot)) return 0;
  const base = (residents || []).slice();
  const fits = n => {
    const extra = [];
    for (let i = 0; i < n; i++) extra.push({ name: '\u0000room' + String(i).padStart(2, '0'), foot });
    return !hangarPark(shed, base.concat(extra), Object.assign({}, opts, { bail: true })).unplaced.length;
  };
  if (!fits(1)) return 0;
  let lo = 1, hi = 2;                       // doubling, then halving: a full shed answers in a few packs
  while (hi <= 24 && fits(hi)) { lo = hi; hi *= 2; }
  if (hi > 24) { if (fits(24)) return 24; hi = 24; }
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (fits(m)) lo = m; else hi = m; }
  return lo;
}

// ---- THE DOCUMENT -----------------------------------------------------------
const pbClone = o => JSON.parse(JSON.stringify(o));
const pbNo = (doc, why) => ({ ok: false, doc, why });
// G3260 (ROUTES): the refusal every door gives an aeroplane locked on a route (78b_routes.js routeSign; routeEnd frees it)
const pbOnRoute = (doc, name) => { const e = doc.fleet[name] || {};
  return name + ' flies the route ' + placeWord(e.a) + ' – ' + placeWord(e.b) + ': end the route first (free, no penalty)'; };   // (WS-232: the names)
// the hangars held at an aerodrome, sorted (the order a choice is made in)
function playerHangarsAt(doc, aero) {
  const S = (doc && doc.sheds) || {};
  return Object.keys(S).filter(id => S[id] && S[id].base === aero).sort();
}
// the bases: the aerodromes the player holds a hangar at, sorted
function playerBaseIds(doc) {
  const S = (doc && doc.sheds) || {}, out = new Set();
  for (const id of Object.keys(S)) if (S[id] && typeof S[id].base === 'string') out.add(S[id].base);
  return Array.from(out).sort();
}
// what stands in a hangar: its floor and its inside slots (G2690: a LONG-TERM row is kept there, never on its floor -
// the slot cap and the packer do not count it)
function playerResidents(doc, hangarId) {
  const F = (doc && doc.fleet) || {};
  return Object.keys(F).filter(n => F[n] && F[n].hangar === hangarId && F[n].kind !== 'long').sort();
}
function playerFootOf(doc, name, foots) {
  return parkFoot((foots && foots[name]) || (doc && doc.fleet && doc.fleet[name] && doc.fleet[name].foot));
}
// where an aeroplane stands -> { kind: 'in' | 'out' (tied down at a base of
// yours) | 'away' (tied down where you hold nothing) | 'none', hangar, aero }
function playerWhere(doc, name) {
  const e = doc && doc.fleet && doc.fleet[name];
  if (!e) return { kind: 'none', hangar: null, aero: null };
  // G3260 (ROUTES): an aeroplane on a route stands nowhere of yours: 'route' (78b_routes.js locks it there)
  if (e.kind === 'route') return { kind: 'route', hangar: null, aero: e.aero || null };
  if (e.hangar && doc.sheds[e.hangar]) return { kind: 'in', hangar: e.hangar, aero: doc.sheds[e.hangar].base };
  const aero = e.aero || null;
  return { kind: aero && playerHangarsAt(doc, aero).length ? 'out' : 'away', hangar: null, aero };
}
// would this set stand in that hangar? (the residents + the newcomers)
function playerPack(doc, hangarId, names, foots, opts) {
  const shed = doc.sheds[hangarId];
  return hangarPark(shed, names.map(n => ({ name: n, foot: playerFootOf(doc, n, foots) })), opts);
}
// the money door: career charges, sandbox records what it would have cost
function playerCharge(doc, amt, k, ref) {
  amt = Math.round(amt || 0);
  if (!amt) return doc;
  const free = doc.mode !== 'career';
  if (!free) doc.wallet -= amt;
  doc.ledger.push({ k, amt, ref: ref || null, clock: Math.round(doc.clock || 0), free });
  if (doc.ledger.length > PREM_RATES.ledgerMax) doc.ledger.splice(0, doc.ledger.length - PREM_RATES.ledgerMax);
  return doc;
}
const pbAfford = (doc, cost) => doc.mode !== 'career' || doc.wallet >= cost;
// a line the history must hold even at 0 (GQ5: a free "bring it home" still
// says it happened) - playerCharge writes nothing for a 0
function playerLedger(doc, k, amt, ref) {
  amt = Math.round(amt || 0);
  if (amt) return playerCharge(doc, amt, k, ref);
  doc.ledger.push({ k, amt: 0, ref: ref || null, clock: Math.round(doc.clock || 0), free: doc.mode !== 'career' });
  if (doc.ledger.length > PREM_RATES.ledgerMax) doc.ledger.splice(0, doc.ledger.length - PREM_RATES.ledgerMax);
  return doc;
}

// ---- THE THREE CONCEPTS (GAME §R GQ4 / GQ7; G2230) ---------------------------
const playerIsMain = (doc, id) => id === PREM_MAIN && !!(doc && doc.sheds && doc.sheds[id]);
// the side hangars held: every shed but the main one, oldest first (`since`,
// then the id) - the order the cap keeps them in (playerNormalise's legacy)
function playerSideIds(doc) {
  const S = (doc && doc.sheds) || {};
  return Object.keys(S).filter(id => id !== PREM_MAIN && S[id] && typeof S[id] === 'object')
    .sort((a, b) => ((+S[a].since || 0) - (+S[b].since || 0)) || (a < b ? -1 : a > b ? 1 : 0));
}
// the slots of a hangar: { bay, parked, total, inside, outside } - G2690 (HANGAR-STORAGE): every held building its
// floor (the bay) + its shell's inside slots (playerStoreSlots: the club 1 + 2 = S2's main hangar, a field shed 1 + 0 =
// S2's side shed; a side club now 1 + 2, a works 1 + 4), and its apron
function playerSlots(doc, id) {
  const s = doc && doc.sheds && doc.sheds[id];
  if (!s) return { bay: 0, parked: 0, total: 0, inside: 0, outside: 0 };
  const T = playerStoreSlots(doc, id);
  return { bay: 1, parked: T.inside, total: 1 + T.inside, inside: T.inside, outside: T.outside };
}
// ---- HANGAR-STORAGE (G2690): SLOTS, WHERE, ONE MOVE -----------------------------------------------------------------
// A building's slots, from its shell (PREM_STORE.shells) unless the shed says otherwise (`slots`, the derelict hook)
function playerStoreSlots(doc, id) {
  const s = doc && doc.sheds && doc.sheds[id];
  if (!s || typeof s !== 'object') return { inside: 0, outside: 0 };
  const sh = PREM_STORE.shells[s.shell] || PREM_STORE.shells.club;
  const o = (s.slots && typeof s.slots === 'object') ? s.slots : {};
  const n = (v, d) => (Number.isInteger(v) && v >= 0) ? v : d;
  // G2319.1: a career's club MAIN hangar - the stand and one more in tandem (mainClub), the sandbox's club its shell's 2
  const ins = (id === PREM_MAIN && doc.mode === 'career' && (s.shell || 'club') === 'club') ? PREM_SLOTS.mainClub : sh.inside;
  return { inside: n(o.inside, ins), outside: Math.min(PREM_STORE.outsideMax, n(o.outside, sh.outside)) };
}
// the apron of an aerodrome: its held buildings' outside slots, summed, capped by its cooked fleet spots and the drawn
// cap (0 where nothing is held, or the cook found no spot: the mine's street, the altiport)
function playerBaseOutside(doc, aero) {
  const ids = playerHangarsAt(doc, aero);
  if (!ids.length) return 0;
  const sum = ids.reduce((a, id) => a + playerStoreSlots(doc, id).outside, 0);
  const sp = PREM_STORE.spots[aero];
  // (an aerodrome the cook does not know - another world's, the analytic rigs' - is not capped by it: nothing is drawn
  // there anyway, FLEET_STAND's pack being Jolene's)
  return Math.max(0, Math.min(PREM_STORE.outsideMax, sum, Number.isInteger(sp) ? sp : PREM_STORE.outsideMax));
}
// the free places (on a document; `except` is the aeroplane being moved, its own place counts as free)
function pbTakenIn(d, id, except) {
  const F = d.fleet || {}, t = new Set();
  for (const n of Object.keys(F)) { const e = F[n]; if (n !== except && e && e.hangar === id && e.kind === 'inside' && Number.isInteger(e.slot)) t.add(e.slot); }
  return t;
}
function pbTakenOut(d, aero, except) {
  const F = d.fleet || {}, t = new Set();
  for (const n of Object.keys(F)) { const e = F[n]; if (n !== except && e && !e.hangar && e.aero === aero && e.kind === 'outside' && Number.isInteger(e.slot)) t.add(e.slot); }
  return t;
}
const pbFirstFree = (taken, N) => { for (let k = 0; k < N; k++) if (!taken.has(k)) return k; return null; };
const pbFreeIn = (d, id, except) => pbFirstFree(pbTakenIn(d, id, except), playerStoreSlots(d, id).inside);
const pbFreeOut = (d, aero, except) => pbFirstFree(pbTakenOut(d, aero, except), playerBaseOutside(d, aero));
function pbFloorOf(d, id, except) {
  const F = d.fleet || {};
  for (const n of Object.keys(F).sort()) { const e = F[n]; if (n !== except && e && e.hangar === id && e.kind === 'floor') return n; }
  return null;
}
// WHERE AN AEROPLANE IS (exactly one place): { kind: 'floor' | 'inside' | 'outside' | 'long' | 'away' | 'none', hangar,
// aero, slot }. floor / inside / long: in building `hangar` (the stand, a numbered inside slot, kept long-term);
// outside: an apron slot of aerodrome `aero` (`hangar` its first held building); away: stopped at a field where nothing
// is held. Read off the row's `kind` / `slot`, else derived as playerStoreSettle would place it (a hand-made row).
function playerStoreWhere(doc, name) {
  const e = doc && doc.fleet && doc.fleet[name];
  const S = (doc && doc.sheds) || {};
  if (!e) return { kind: 'none', hangar: null, aero: null, slot: null };
  // G3260 (ROUTES): ON A ROUTE - the sixth place: no building, no slot; the route's two ends on the row (78b_routes.js)
  if (e.kind === 'route') return { kind: 'route', hangar: null, aero: e.aero || null, slot: null, route: e.route || null, a: e.a || null, b: e.b || null };
  const int = v => Number.isInteger(v) ? v : null;
  if (e.hangar && S[e.hangar]) {
    const k = (e.kind === 'floor' || e.kind === 'inside' || e.kind === 'long') ? e.kind : 'inside';
    return { kind: k, hangar: e.hangar, aero: S[e.hangar].base, slot: k === 'inside' ? int(e.slot) : null };
  }
  const aero = e.aero || null;
  if (!aero) return { kind: 'none', hangar: null, aero: null, slot: null };
  const ids = playerHangarsAt(doc, aero);
  if (!ids.length) return { kind: 'away', hangar: null, aero, slot: null };
  return { kind: 'outside', hangar: ids[0], aero, slot: e.kind === 'outside' ? int(e.slot) : null };
}
// THE SETTLE (the PLAYER_V 2 -> 3 step, and every normalise after it: a fixpoint). Every row made consistent, in two
// passes - the rows already in a valid, unique place keep it; the rest are placed by name: IN a building -> an inside
// slot while one is free, else its floor if it stands empty (a field shed's one aeroplane: it has no inside slot), else
// long-term there; at an aerodrome where a building is held -> an apron slot while one is free, else long-term in its
// first building (the wear frozen, as any hangar stop); elsewhere -> away. NOTHING IS LOST: a row only changes place.
// Mutates `d` (the migrator's and playerNormalise's way) and returns it.
function playerStoreSettle(d) {
  if (!d || typeof d !== 'object' || !d.fleet || typeof d.fleet !== 'object' || !d.sheds || typeof d.sheds !== 'object') return d;
  const F = d.fleet, S = d.sheds;
  const names = Object.keys(F).sort().filter(n => F[n] && typeof F[n] === 'object');
  const takenIn = {}, takenOut = {}, floorOf = {}, bad = [];
  const set = (m, k) => (m[k] || (m[k] = new Set()));
  for (const n of names) {
    const e = F[n];
    if (e.kind === 'route') { e.hangar = null; delete e.slot; continue; }               // G3260: on a route, kept there
    if (e.hangar && !(S[e.hangar] && typeof S[e.hangar] === 'object')) e.hangar = null;   // a hangar gone: where it stood
    if (e.hangar) {
      if (typeof e.aero !== 'string' || e.aero !== S[e.hangar].base) e.aero = S[e.hangar].base;
      const N = playerStoreSlots(d, e.hangar).inside;
      if (e.kind === 'long') { delete e.slot; continue; }
      if (e.kind === 'floor' && !floorOf[e.hangar]) { floorOf[e.hangar] = n; delete e.slot; continue; }
      if (e.kind === 'inside' && Number.isInteger(e.slot) && e.slot >= 0 && e.slot < N && !set(takenIn, e.hangar).has(e.slot)) {
        set(takenIn, e.hangar).add(e.slot); continue;
      }
      bad.push(n); continue;
    }
    if (!e.aero) { delete e.kind; delete e.slot; continue; }
    if (!playerHangarsAt(d, e.aero).length) { e.kind = 'away'; delete e.slot; continue; }
    const M = playerBaseOutside(d, e.aero);
    if (e.kind === 'outside' && Number.isInteger(e.slot) && e.slot >= 0 && e.slot < M && !set(takenOut, e.aero).has(e.slot)) {
      set(takenOut, e.aero).add(e.slot); continue;
    }
    bad.push(n);
  }
  for (const n of bad) {
    const e = F[n];
    if (e.hangar) {
      const id = e.hangar, k = pbFirstFree(set(takenIn, id), playerStoreSlots(d, id).inside);
      if (k != null) { e.kind = 'inside'; e.slot = k; set(takenIn, id).add(k); }
      else if (!floorOf[id]) { e.kind = 'floor'; delete e.slot; floorOf[id] = n; }
      else { e.kind = 'long'; delete e.slot; }
      continue;
    }
    const k = pbFirstFree(set(takenOut, e.aero), playerBaseOutside(d, e.aero));
    if (k != null) { e.kind = 'outside'; e.slot = k; set(takenOut, e.aero).add(k); if (typeof e.outSince !== 'number') e.outSince = Math.round(d.clock || 0); continue; }
    pbIn(d, n, playerHangarsAt(d, e.aero)[0], 'long');
  }
  return d;
}
// would this set stand in that hangar? A slot each (the cap), THEN the floor
// (hangarPark): -> { ok, why, P }
function playerFits(doc, id, names, foots, opts) {
  const sl = playerSlots(doc, id);
  if (names.length > sl.total)
    return { ok: false, why: id + ' has ' + sl.total + ' slot' + (sl.total === 1 ? '' : 's') + ' (' + names.length + ' asked)', P: null };
  const P = playerPack(doc, id, names, foots, opts);
  if (P.unplaced.length) return { ok: false, why: 'no room in ' + playerHangarWord(doc, id) + ' (' + P.unplaced.map(u => u.name + ': ' + u.why).join('; ') + ')', P };
  return { ok: true, why: '', P };
}

// ---- THE OUTSIDE WEAR (GQ7) ----------------------------------------------------
// 0..1: what was frozen at the last hangar stop, plus the flown hours since
// it was stationed outside (none while it stands inside)
function playerWearNow(doc, name) {
  const e = doc && doc.fleet && doc.fleet[name];
  if (!e) return 0;
  let w = (typeof e.wearOut === 'number' && isFinite(e.wearOut)) ? Math.max(0, e.wearOut) : 0;
  if (!e.hangar && typeof e.outSince === 'number' && isFinite(e.outSince))
    w += Math.max(0, (+doc.clock || 0) - e.outSince) / (PREM_WEAR.hours * 3600);
  return Math.min(1, w);
}
// a row stationed outside (on a clone): the wear starts running now, unless
// it was outside already (it keeps running from when it went out)
// G2690: at an aerodrome where a building is held it takes an apron slot (`slot`, else the first free) - with the apron
// full it is kept LONG-TERM in the first building there instead (nothing is refused: an arrival always lands somewhere);
// elsewhere it is away. -> the kind it got
function pbOut(d, name, aero, slot) {
  const e = d.fleet[name];
  const ids = playerHangarsAt(d, aero);
  let k = null;
  if (ids.length) {
    k = Number.isInteger(slot) ? slot : pbFreeOut(d, aero, name);
    if (k == null) { pbIn(d, name, ids[0], 'long'); return 'long'; }
  }
  if (e.hangar || typeof e.outSince !== 'number') e.outSince = Math.round(d.clock || 0);
  e.hangar = null;
  e.aero = aero;
  e.kind = ids.length ? 'outside' : 'away';
  if (ids.length) e.slot = k; else delete e.slot;
  return e.kind;
}
// a row put inside (on a clone): the wear freezes where it stands. G2690: `kind` says where in building `id` (floor /
// inside / long; `slot` for inside); none asked -> an inside slot while one is free, else the floor if it stands empty,
// else long-term. -> the kind it got
function pbIn(d, name, id, kind, slot) {
  const e = d.fleet[name];
  if (!e.hangar && typeof e.outSince === 'number') {
    const w = playerWearNow(d, name);
    if (w > 0) e.wearOut = +w.toFixed(4);
  }
  delete e.outSince;
  if (!kind) {
    const k = pbFreeIn(d, id, name);
    if (k != null) { kind = 'inside'; slot = k; }
    else kind = pbFloorOf(d, id, name) ? 'long' : 'floor';
  } else if (kind === 'inside' && !Number.isInteger(slot)) {
    slot = pbFreeIn(d, id, name);
    if (slot == null) kind = 'long';
  }
  e.hangar = id;
  e.aero = d.sheds[id].base;
  e.kind = kind;
  if (kind === 'inside') e.slot = slot; else delete e.slot;
  return kind;
}
// Repair / Paint: the airframe comes back clean (still outside: it starts again)
function playerWearReset(doc, name) {
  const e = doc.fleet[name];
  if (!e) return pbNo(doc, name + ' is not in the fleet');
  const d = pbClone(doc), r = d.fleet[name];
  delete r.wearOut;
  if (!r.hangar) r.outSince = Math.round(d.clock || 0);
  return { ok: true, doc: d, why: '' };
}
// the G345 macros { age, flight, bush, rain } with the outside wear laid on:
// chalk and fade ride `age`, the drips `rain` (pure; aeroweather reads them)
function playerWearMacro(macro, w) {
  const c = v => Math.max(0, Math.min(1, +v || 0));
  const m = macro || {}, k = c(w);
  return { age: c(c(m.age) + PREM_WEAR.age * k), flight: c(m.flight), bush: c(m.bush), rain: c(c(m.rain) + PREM_WEAR.rain * k) };
}
// ...and a spec that WEARS it, for a bake or a prop to draw: a copy whose
// `finish.weather` carries the worn macros (the spec's own read as
// aeroWxMacroFromSpec reads it). Quantised to PREM_WEAR.step, so a cache
// signed by the finish re-bakes per step. Visual only: what flies is the
// saved spec, untouched; w 0 hands back the spec itself.
function playerWearSpec(spec, w) {
  const q = Math.round(Math.max(0, Math.min(1, +w || 0)) / PREM_WEAR.step) * PREM_WEAR.step;
  if (!spec || !(q > 0)) return spec;
  const s = pbClone(spec), f = (s.finish && typeof s.finish === 'object') ? s.finish : (s.finish = {});
  const base = { age: 0, flight: 0, bush: 0, rain: 0 };
  if (f.weather && typeof f.weather === 'object') { for (const k of Object.keys(base)) if (f.weather[k] != null) base[k] = +f.weather[k] || 0; }
  else if (f.wear != null) base.age = base.flight = +f.wear || 0;
  const m = playerWearMacro(base, q), out = {};
  for (const k of Object.keys(m)) if (m[k]) out[k] = +m[k].toFixed(4);
  f.weather = out;
  delete f.wear;
  return s;
}

// ---- THE FOOTPRINT, MEASURED (S2: at save and at roll-out) ---------------------
// A built aeroplane's plan box from its own nodes in the design frame (x aft,
// y up, z across; the origin the engine mount) - GATE TAXICLEAR's reading of
// GP_PARKED_FOOT (half-span, nose + 0.3 m of propeller, tail), plus the
// height (the lowest node to the highest, + 0.3 for the wheels' and the
// fin's skins), each rounded UP to 0.1 m. null when there are no nodes.
function playerFootOfDef(def) {
  const N = def && def.nodes;
  if (!N || !N.length) return null;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, zm = 0;
  for (const nd of N) {
    const p = nd && nd.p;
    if (!p) continue;
    x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]);
    y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]);
    zm = Math.max(zm, Math.abs(p[2]));
  }
  if (!isFinite(x0) || !(zm > 0)) return null;
  const up = v => Math.ceil(v * 10 - 1e-9) / 10;
  return { half: up(zm), fwd: up(Math.max(0.3, -x0 + 0.3)), aft: up(Math.max(0.3, x1)), h: up(y1 - y0 + 0.3) };
}

// ---- THE PLACE, IN WORDS (the fleet popup's badge, the premises screen) -------
// WS-232 (the user 6 Dec: "none should remain unnamed"): a hangar's words - its own name, else its building's
// ("the medium hangar") - at its field's name (placeWord, 01_names.js); the id stays the key, never the text
function playerHangarWord(doc, h, world) {
  const S = doc && doc.sheds && h ? doc.sheds[h] : null;
  if (!S) return h ? placeWord(h, world) : '?';
  const sh = typeof SHELLS === 'object' && SHELLS[S.shell];
  // two hangars at one field are told apart as the base picker tells them (app.js hangarNth): by the place in the
  // field's own list (flightBasesOf's order: HOME first, then by id) - ' (the second)'; the first and an only one add nothing
  const L = Object.keys(doc.sheds).filter(k => doc.sheds[k] && typeof doc.sheds[k] === 'object' && doc.sheds[k].base === S.base)
    .sort((a, b) => (a === 'HOME' ? -1 : b === 'HOME' ? 1 : (a < b ? -1 : a > b ? 1 : 0)));
  const i = L.indexOf(h), nth = i > 0 ? ' (the ' + (['second', 'third', 'fourth', 'fifth'][i - 1] || (i + 1) + 'th') + ')' : '';
  return (S.name || 'the ' + ((sh && sh.name) || 'hangar').toLowerCase() + nth) + ' at ' + placeWord(S.base, world);
}
// -> { kind, aero, hangar, text: 'in the medium hangar at Jolene AFB 13/31' | 'out at Fishing Village Strip' |
//      'away at Copperhead Mine Street' | 'on route Cabin Strip – Fishing Village Strip' (WS-232: the names, never
//      the ids it carried: 'in HOME', 'out at w3', 'on route w1-w3'), here: standing at the garage's base, wear }
function playerPlace(doc, name, world) {
  const W = playerWhere(doc, name);
  if (W.kind === 'none') return { kind: 'none', aero: null, hangar: null, text: '', here: true, wear: 0 };
  const text = W.kind === 'in' ? 'in ' + playerHangarWord(doc, W.hangar, world)
    : W.kind === 'route' ? 'on route ' + placeWord(doc.fleet[name].a, world) + ' – ' + placeWord(doc.fleet[name].b, world)
    : (W.kind === 'out' ? 'out at ' : 'away at ') + placeWord(W.aero, world);
  const hereBase = doc.sheds[doc.here] ? doc.sheds[doc.here].base : PREM_MAIN;
  return { kind: W.kind, aero: W.aero, hangar: W.hangar, text, here: W.aero === hereBase, wear: playerWearNow(doc, name),
           store: playerStoreWhere(doc, name).kind };     // G2690: floor | inside | outside | long | away
}

// ---- THE FLEET LIFT (the first load of a v2 game, and every load after) ------
// Every saved slot is an airframe the player owns, so it must stand
// somewhere: a slot the ledger does not know is lifted to the `here` hangar's
// base — inside while a slot is free and the packer finds room, then any
// other hangar there, then the tie-downs outside (its outside wear starts
// there). NOTHING IS REFUSED: an old save with forty builds keeps all forty
// at HOME, every one flyable from the stand as today. A ledger row whose slot
// is gone (deleted, in this tab or another) goes too. A row stationed outside
// with no `outSince` (an S1 document) starts its wear clock here. Idempotent:
// reconciling a reconciled document changes nothing.
function playerFleetReconcile(doc, slotNames, opts) {
  const d = pbClone(doc), names = Array.from(new Set(slotNames || [])).sort();
  const want = new Set(names), lifted = [], dropped = [];
  for (const n of Object.keys(d.fleet).sort())
    if (!want.has(n)) { delete d.fleet[n]; dropped.push(n); }
  for (const n of Object.keys(d.fleet)) {
    const e = d.fleet[n];
    if (e && !e.hangar && typeof e.outSince !== 'number') e.outSince = Math.round(d.clock || 0);
  }
  const home = d.sheds[d.here] ? d.sheds[d.here].base : 'HOME';
  const order = [d.here].concat(playerHangarsAt(d, home).filter(id => id !== d.here));
  const foots = opts && opts.foots;
  for (const n of names) {
    if (d.fleet[n]) continue;
    d.fleet[n] = { hangar: null, aero: home };
    if (foots && foots[n]) d.fleet[n].foot = parkFoot(foots[n]);
    let at = null;
    for (const id of order) {
      if (!d.sheds[id]) continue;
      if (playerFits(d, id, playerResidents(d, id).concat([n]), foots, opts).ok) { at = id; break; }
    }
    // G2690: inside (an inside slot, else the floor standing empty), else the apron, else long-term there
    const got = at ? pbIn(d, n, at) : pbOut(d, n, home);
    lifted.push({ name: n, kind: got === 'outside' || got === 'away' ? 'out' : 'in', store: got,
                  hangar: d.fleet[n].hangar || null, aero: home });
  }
  playerStoreSettle(d);
  return { ok: true, doc: d, lifted, dropped };
}

// ---- STORING: in and out, at the base it stands at ----------------------------
function playerStore(doc, name, hangarId, foots, opts) {
  const e = doc.fleet[name], shed = doc.sheds[hangarId];
  if (!e) return pbNo(doc, name + ' is not in the fleet');
  if (!shed) return pbNo(doc, 'no hangar ' + placeWord(hangarId));
  const W = playerWhere(doc, name);
  if (W.kind === 'route') return pbNo(doc, pbOnRoute(doc, name));
  if (W.aero !== shed.base) return pbNo(doc, name + ' is at ' + placeWord(W.aero) + ': fly it to ' + placeWord(shed.base) + ' first');
  if (e.hangar === hangarId && e.kind !== 'long') return { ok: true, doc, why: 'already inside' };   // (G2690: long-term comes back in)
  const why = hangarDoorWhy(shed, playerFootOf(doc, name, foots));
  if (why) return pbNo(doc, why);
  const F = playerFits(doc, hangarId, playerResidents(doc, hangarId).concat([name]), foots, opts);
  if (!F.ok) return pbNo(doc, F.why);
  const d = pbClone(doc);
  pbIn(d, name, hangarId);
  return { ok: true, doc: d, why: '' };
}
// G2690: onto an apron slot - refused with the reason when the apron is full (playerMove's 'outside')
function playerWheelOut(doc, name) {
  const e = doc.fleet[name];
  if (!e) return pbNo(doc, name + ' is not in the fleet');
  if (!e.hangar) return { ok: true, doc, why: 'already outside' };
  return playerMove(doc, name, { kind: 'outside' });
}

// ---- MOVING: only by flying it ---------------------------------------------------
// The flight STOPPED on aerodrome `aero` (flightWhere's aero id; the page
// calls this only for a named build that stopped on an aerodrome, whole).
// Back at the base it left, it goes back into the hangar it left (its room
// was never given away — nothing moves in the document while it flies).
// Anywhere else: the first hangar of yours there with a free slot and the
// floor for it (opts.prefer first), else the tie-downs (its wear runs).
// The hangar it leaves is remembered (`left`): "bring it home" goes back there.
// -> { ok, doc, kind: 'in' | 'out' | 'away', hangar }
function playerArrive(doc, name, aero, opts) {
  opts = opts || {};
  const e = doc.fleet[name];
  if (!e) return pbNo(doc, name + ' is not in the fleet');
  if (!aero) return pbNo(doc, 'no aerodrome: an aeroplane stopped off-field is recovered, not arrived');
  const W = playerWhere(doc, name);
  if (W.kind === 'route') return pbNo(doc, pbOnRoute(doc, name));
  if (W.aero === aero && W.kind === 'in') return { ok: true, doc, kind: 'in', hangar: W.hangar, why: 'back where it left' };
  // G2690: back on the apron it left, it is back in its own apron slot (nothing moves while it flies)
  const SW = playerStoreWhere(doc, name);
  if (SW.aero === aero && SW.kind === 'outside' && Number.isInteger(SW.slot) && SW.slot < playerBaseOutside(doc, aero))
    return { ok: true, doc, kind: 'out', hangar: null, why: 'back where it left' };
  const d = pbClone(doc);
  if (W.kind === 'in') d.fleet[name].left = W.hangar;
  if (opts.foots && opts.foots[name]) d.fleet[name].foot = parkFoot(opts.foots[name]);
  const ids = playerHangarsAt(d, aero);
  const order = (opts.prefer && ids.includes(opts.prefer)) ? [opts.prefer].concat(ids.filter(i => i !== opts.prefer)) : ids;
  for (const id of order) {
    if (hangarDoorWhy(d.sheds[id], playerFootOf(d, name, opts.foots))) continue;
    if (playerFits(d, id, playerResidents(d, id).filter(n => n !== name).concat([name]), opts.foots, opts).ok) {
      const got = pbIn(d, name, id);
      return { ok: true, doc: d, kind: 'in', store: got, hangar: id, why: '' };
    }
  }
  // G2690: the apron while a slot is free, else kept long-term in the first building there; no building: away
  const got = pbOut(d, name, aero);
  if (got === 'long') return { ok: true, doc: d, kind: 'in', store: 'long', hangar: d.fleet[name].hangar,
                               why: 'no slot or no room inside, the apron full: kept long-term' };
  return { ok: true, doc: d, kind: ids.length ? 'out' : 'away', store: got, hangar: null,
           why: ids.length ? 'no slot or no room inside: tied down outside' : 'no hangar of yours here: tied down' };
}
// A flight that ended off an aerodrome, in a wreck, or was abandoned: the
// aeroplane never left the document's place for it, so recovery moves
// nothing. GQ5: it is FREE in both modes - the ledger line is still written
// (at 0: PREM_RATES.recoverBase / recoverKm are 0), so the history says so.
function playerRecover(doc, name, opts) {
  if (!doc.fleet[name]) return pbNo(doc, name + ' is not in the fleet');
  const km = Math.max(0, (opts && +opts.km) || 0);
  const fee = PREM_RATES.recoverBase + PREM_RATES.recoverKm * km;
  const d = playerLedger(pbClone(doc), 'recover', fee, name);
  return { ok: true, doc: d, fee: Math.round(fee), why: '' };
}
// "BRING IT HOME" (GAME §3.4, GQ5): wherever it stands (or stopped: a field,
// a wreck), back into the hangar it last left, else the main hangar - a slot
// free and the floor for it, as any arrival - else stationed outside at
// HOME. Free and instant in both modes; the recovery line is written at 0.
// G2743 (STORY): a held shed may be LOCKED - the story's HOME before beat T1 (the user: the start owns ONLY the cabin; the
// WWII field is the hub you fly to). A locked shed stays in the document (HOME is the main hangar everywhere) but is never a
// destination: not here, not home, not a send-to, not a move's target. The beat that grants it clears the lock.
const playerShedLocked = (doc, id) => !!(doc && doc.sheds && doc.sheds[id] && doc.sheds[id].locked);
// the held, unlocked sheds, the main hangar first (the order "bring it home" falls back through)
const playerShedsOpen = doc => Object.keys(doc.sheds || {}).filter(id => doc.sheds[id] && typeof doc.sheds[id] === 'object' && !doc.sheds[id].locked)
  .sort((a, b) => (a === PREM_MAIN ? -1 : b === PREM_MAIN ? 1 : 0));
function playerBringHome(doc, name, opts) {
  opts = opts || {};
  const e = doc.fleet[name];
  if (!e) return pbNo(doc, name + ' is not in the fleet');
  const W = playerWhere(doc, name);
  if (W.kind === 'route') return pbNo(doc, pbOnRoute(doc, name));
  const order = [];
  // (G2743) a SEND-TO names the one hangar; else the one it left, then the main hangar, then any other open one
  const cand = opts.to ? [opts.to] : [e.left, PREM_MAIN].concat(playerShedsOpen(doc));
  for (const id of cand) if (id && doc.sheds[id] && !doc.sheds[id].locked && !order.includes(id)) order.push(id);
  if (opts.to && !order.length) return pbNo(doc, playerShedLocked(doc, opts.to) ? playerHangarWord(doc, opts.to) + ' is not yours yet' : 'no hangar ' + placeWord(opts.to));
  // inside a hangar of yours already: it is home (a resident is never shuffled by this door)
  // (G2744) a send-to another hangar moves it even from inside one (or long-term in one); bring-home leaves it be
  if (W.kind === 'in' && (!opts.to || W.hangar === opts.to)) return { ok: true, doc, kind: 'in', hangar: W.hangar, why: 'already inside ' + playerHangarWord(doc, W.hangar) };
  const d = pbClone(doc);
  let at = null;
  for (const id of order) {
    if (hangarDoorWhy(d.sheds[id], playerFootOf(d, name, opts.foots))) continue;
    if (playerFits(d, id, playerResidents(d, id).concat([name]), opts.foots, opts).ok) { at = id; break; }
  }
  // the apron it falls back to: the named hangar's (send-to), else the main hangar's, else the first open hangar's
  const fall = order[0] && (opts.to || !d.sheds[PREM_MAIN] || d.sheds[PREM_MAIN].locked) ? order[0] : PREM_MAIN;
  const homeAero = d.sheds[fall] ? d.sheds[fall].base : PREM_MAIN;
  // G2690: no room inside -> the home apron (its own slot kept when it stands there already), else long-term at home
  const SW = playerStoreWhere(d, name);
  const got = at ? pbIn(d, name, at)
    : (SW.kind === 'outside' && SW.aero === homeAero && Number.isInteger(SW.slot)) ? 'outside' : pbOut(d, name, homeAero);
  playerLedger(d, 'recover', 0, name);
  if (!at && got === 'long') return { ok: true, doc: d, kind: 'in', store: 'long', hangar: d.fleet[name].hangar,
    why: 'no slot or no room in ' + (order.map(h => playerHangarWord(d, h)).join(' or ') || 'a hangar') + ', the apron full: kept long-term at ' + placeWord(homeAero) };
  return { ok: true, doc: d, kind: at ? 'in' : 'out', store: got, hangar: at,
           why: at ? '' : 'no slot or no room in ' + (order.join(' or ') || 'a hangar') + ': stationed outside at ' + homeAero };
}

// ---- HANGAR-STORAGE (G2690): THE ONE MOVE -------------------------------------------------------------------------
// playerMove(doc, name, to, opts) - to = { kind: 'floor' | 'inside' | 'outside' | 'long', hangar?, slot? } - floor /
// inside / outside / long-term WITHIN THE BASE the aeroplane stands at; free and instant in sandbox and career (nothing
// charged, no ledger line: a hangar crew's shuffle). Between bases it is a flight, or "bring it home" (unchanged).
//   floor    the stand of building `hangar` (default: the garage's own, `here`, when it stands at this base; else the
//            base's first). Always taken: the aeroplane on the floor before goes to the mover's old place (a SWAP - an
//            inside slot only while the floor still packs, else the apron, else long-term).
//   inside   a numbered slot of `hangar` (`slot`, else the first free): refused when the building has none, when they
//            are all taken, when the door is too narrow / low or the floor does not pack (S2's slots ON TOP of geometry).
//   outside  an apron slot of the base (`slot`, else the first free): refused when the base has no apron or it is full.
//   long     kept in `hangar`, never drawn; unlimited.
// A long-term aeroplane comes back only into a free slot (or the floor). An away one cannot move (fly it to a base of
// yours, or bring it home). Every refusal hands the document back untouched with its reason.
// -> { ok, doc, why, where (playerStoreWhere after), swapped: { name, where } | null }
function playerMove(doc, name, to, opts) {
  opts = opts || {};
  to = to || {};
  const e = doc && doc.fleet && doc.fleet[name];
  if (!e) return pbNo(doc, name + ' is not in the fleet');
  if (!PREM_STORE.kinds.includes(to.kind) || to.kind === 'away') return pbNo(doc, 'no such place: ' + to.kind);
  const W = playerStoreWhere(doc, name);
  if (W.kind === 'route') return pbNo(doc, pbOnRoute(doc, name));
  if (W.kind === 'away') return pbNo(doc, name + ' is away at ' + placeWord(W.aero) + ': fly it to a base of yours, or bring it home');
  if (W.kind === 'none') return pbNo(doc, name + ' stands nowhere yet');
  const base = W.aero, ids = playerHangarsAt(doc, base);
  const hereB = doc.sheds[doc.here] && doc.sheds[doc.here].base === base ? doc.here : null;
  const H = to.hangar || (to.kind === 'floor' ? (hereB || ids[0]) : (W.hangar && doc.sheds[W.hangar] && to.kind !== 'outside' && W.kind !== 'outside' ? W.hangar : (hereB || ids[0])));
  if (to.kind !== 'outside') {
    if (!doc.sheds[H]) return pbNo(doc, 'no hangar ' + placeWord(H));
    if (doc.sheds[H].base !== base) return pbNo(doc, name + ' stands at ' + placeWord(base) + ', ' + playerHangarWord(doc, H) + ': fly it there first');
  }
  const has = Number.isInteger(to.slot);
  const same = to.kind === W.kind && (to.kind === 'outside' || W.hangar === H) && (!has || to.slot === W.slot);
  if (same) return { ok: true, doc, why: 'already there', where: W, swapped: null };
  const done = (d, swapped) => ({ ok: true, doc: d, why: '', where: playerStoreWhere(d, name), swapped: swapped || null });
  const foot = n => playerFootOf(doc, n, opts.foots);
  if (to.kind === 'long') {
    const d = pbClone(doc);
    pbIn(d, name, H, 'long');
    return done(d);
  }
  if (to.kind === 'outside') {
    const M = playerBaseOutside(doc, base);
    if (!M) return pbNo(doc, 'no apron at ' + placeWord(base) + ': no tie-down spot there');
    const taken = pbTakenOut(doc, base, name);
    if (has && (to.slot < 0 || to.slot >= M)) return pbNo(doc, 'the apron at ' + placeWord(base) + ' has slots 1-' + M);
    if (has && taken.has(to.slot)) return pbNo(doc, 'apron slot ' + (to.slot + 1) + ' at ' + placeWord(base) + ' is taken');
    const k = has ? to.slot : pbFirstFree(taken, M);
    if (k == null) return pbNo(doc, 'OUTSIDE at ' + placeWord(base) + ' is full (' + M + '/' + M + ')');
    const d = pbClone(doc);
    if (d.fleet[name].hangar) d.fleet[name].left = d.fleet[name].hangar;
    pbOut(d, name, base, k);
    return done(d);
  }
  if (to.kind === 'inside') {
    const N = playerStoreSlots(doc, H).inside;
    if (!N) return pbNo(doc, playerHangarWord(doc, H) + ' has no inside slot (its floor, the apron and long-term)');
    const taken = pbTakenIn(doc, H, name);
    if (has && (to.slot < 0 || to.slot >= N)) return pbNo(doc, playerHangarWord(doc, H) + ' has inside slots 1-' + N);
    if (has && taken.has(to.slot)) return pbNo(doc, 'inside slot ' + (to.slot + 1) + ' of ' + playerHangarWord(doc, H) + ' is taken');
    const k = has ? to.slot : pbFirstFree(taken, N);
    if (k == null) return pbNo(doc, 'INSIDE ' + playerHangarWord(doc, H) + ' is full (' + N + '/' + N + ')');
    const door = hangarDoorWhy(doc.sheds[H], foot(name));
    if (door) return pbNo(doc, door);
    const F = playerFits(doc, H, playerResidents(doc, H).filter(n => n !== name).concat([name]), opts.foots, opts);
    if (!F.ok) return pbNo(doc, F.why);
    const d = pbClone(doc);
    pbIn(d, name, H, 'inside', k);
    return done(d);
  }
  // the floor: a swap with the aeroplane standing there
  const d = pbClone(doc);
  const O = pbFloorOf(d, H, name);
  if (O) pbIn(d, O, H, 'long');                    // aside while the mover takes the stand
  pbIn(d, name, H, 'floor');
  let swapped = null;
  if (O) {
    let put = false;
    if (W.kind === 'inside' && doc.sheds[W.hangar] && !hangarDoorWhy(d.sheds[W.hangar], foot(O))
        && playerFits(d, W.hangar, playerResidents(d, W.hangar).filter(n => n !== O).concat([O]), opts.foots, opts).ok) {
      pbIn(d, O, W.hangar, 'inside', W.slot); put = true;
    } else if (W.kind === 'floor' && W.hangar !== H) { pbIn(d, O, W.hangar, 'floor'); put = true; }
    else if (W.kind === 'long') { pbIn(d, O, W.hangar, 'long'); put = true; }
    else if (W.kind === 'outside') { pbOut(d, O, base, W.slot); put = true; }
    if (!put) pbOut(d, O, base);                   // the apron, else long-term
    swapped = { name: O, where: playerStoreWhere(d, O) };
  }
  return done(d, swapped);
}
// THE STAND FOLLOWS THE GARAGE (the page, on a slot load and a save): the build on the stand goes onto `here`'s floor
// when it stands at that base (a swap, as any floor move); anything else is left where it is (an aeroplane at another
// base is flown there, or brought home).
function playerFloorSync(doc, name, opts) {
  const e = name && doc && doc.fleet && doc.fleet[name];
  const h = doc && doc.sheds && doc.sheds[doc.here];
  if (!e || !h) return { ok: true, doc, why: 'not in the fleet', where: null, swapped: null };
  const W = playerStoreWhere(doc, name);
  if (W.kind === 'route') return { ok: true, doc, why: 'on a route', where: W, swapped: null };
  if (W.aero !== h.base || W.kind === 'away' || W.kind === 'none') return { ok: true, doc, why: 'at another base', where: W, swapped: null };
  return playerMove(doc, name, { kind: 'floor', hangar: doc.here }, opts);
}
// FLY FROM WHERE IT STANDS: -> { ok, why, kind, start: 'door' | 'lineup' | 'stand', aero, hangar }
//   floor   'door'    today's roll-out (out of the room's door, the shot; the stand, then the taxi)
//   inside  'lineup'  LINED UP on the base's runway, the take-off direction by the wind (the pilot's DEPART plan: the
//                     page's placeLinedUp, G771) - no tow yet
//   outside 'stand'   from the apron (today's stand logic: cut to the stand, the taxi out)
//   away    'stand'   where it stopped (PREM-S2's roll-out away)
//   long    refused   load it first (a free slot or the floor)
function playerFlyStart(doc, name) {
  const W = playerStoreWhere(doc, name);
  const r = (start, why) => ({ ok: !!start, why: why || '', kind: W.kind, start: start || null, aero: W.aero, hangar: W.hangar });
  if (W.kind === 'none') return r(null, name + ' is not in the fleet');
  if (playerBroken(doc, name)) return r(null, name + ' is broken and grounded: repair it on the WEAR tab');   // WEAR-PRICE
  if (W.kind === 'long') return r(null, name + ' is kept long-term: load it first (a free slot, or the floor)');
  if (W.kind === 'route') return r(null, pbOnRoute(doc, name));
  return r(W.kind === 'floor' ? 'door' : W.kind === 'inside' ? 'lineup' : 'stand');
}
// WEAR-PRICE (the user 5 Nov: "We ruled that we were not carrying the visual damage into the shed, and I think it's right,
// since planes can really explode. So we should probably simply have the plane model, maybe greyed out and listed as
// broken and grounded, and an option in the new tab allows paying for repair. The option is free in sandbox mode"):
// BROKEN AND GROUNDED. What a flight broke (playerBreakBill: 76_ econRepairBill off the def and sim.damage()) is left on
// the airframe's fleet row as `damage` = { damaged, writeOff: false, bill, cost, why, at } - dm10's record: econFlyable,
// playerFlyStart and the roll-out refuse it, the bench greys its certificate (R5), the rack greys its row. The shed
// stands the whole model (no visual damage carried). The repair returns it: 76_ econRepair in a career (its bill paid),
// playerRepairFree in the sandbox (free). The TUTORIAL records nothing (the crash's reset repairs it, as before).
function playerBreakBill(def, dm) {
  if (!def || !def.parts || !dm || typeof econRepairBill !== 'function') return { cost: 0, lines: [] };
  return econRepairBill(def.spec, def.parts.ledger, def.parts.dmg && def.parts.dmg.groups,
    { groups: dm.groups || [], drive: dm.drive || [], crashed: !!dm.crashed, brokeUp: !!dm.brokeUp });
}
function playerBreak(doc, slot, bill) {
  const e = doc && doc.fleet && doc.fleet[slot];
  if (!e || !bill || !(bill.cost > 0)) return { ok: true, doc, why: 'nothing broken' };
  if (typeof econWorkFreeWhy === 'function' && econWorkFreeWhy(doc) === 'free during the tutorial') return { ok: true, doc, why: 'the tutorial: repaired as before' };
  const d = pbClone(doc);
  d.fleet[slot].damage = { damaged: true, writeOff: false, bill: bill.lines.slice(), cost: bill.cost,
    why: 'broken: ' + bill.lines.map(l => l.what).join(', '), at: Math.round(d.clock || 0) };
  return { ok: true, doc: d, why: '' };
}
function playerBroken(doc, slot) {
  const e = doc && doc.fleet && doc.fleet[slot], D = e && e.damage;
  return D && D.damaged ? D : null;
}
function playerRepairFree(doc, slot) {
  if (!playerBroken(doc, slot)) return pbNo(doc, slot + ' is not broken');
  let d = pbClone(doc);
  delete d.fleet[slot].damage;
  d = playerWearReset(d, slot).doc;
  return { ok: true, doc: d, cost: 0, why: '' };
}
// THE STORAGE SCREEN'S VIEW of a base (the garage's: `here`'s building and its aerodrome): -> { aero, hangar, shell,
// floor, inside: { N, slots: [name | null] }, outside: { M, slots: [name | null] }, long: [names], others: [names in
// another building here], routes: [names on a route with an end here (G3260: not movable until the route ends)] }
function playerStoreView(doc, hangarId) {
  const id = hangarId || (doc && doc.here);
  const shed = doc && doc.sheds && doc.sheds[id];
  if (!shed) return null;
  const aero = shed.base, F = doc.fleet || {};
  const N = playerStoreSlots(doc, id).inside, M = playerBaseOutside(doc, aero);
  const ins = new Array(N).fill(null), outs = new Array(M).fill(null), long = [], others = [], routes = [];
  let floor = null;
  for (const n of Object.keys(F).sort()) {
    const W = playerStoreWhere(doc, n);
    if (W.kind === 'route') { if (W.a === aero || W.b === aero) routes.push(n); continue; }   // G3260: on a route from here
    if (W.aero !== aero) continue;
    if (W.kind === 'outside') { if (Number.isInteger(W.slot) && W.slot < M && !outs[W.slot]) outs[W.slot] = n; else long.push(n); continue; }
    if (W.kind === 'long') { long.push(n); continue; }
    if (W.hangar !== id) { others.push(n); continue; }
    if (W.kind === 'floor') { if (!floor) floor = n; else long.push(n); continue; }
    if (W.kind === 'inside' && Number.isInteger(W.slot) && W.slot < N && !ins[W.slot]) ins[W.slot] = n; else others.push(n);
  }
  // (WS-232: + words, what a screen calls this hangar: 'the medium hangar at Jolene AFB 13/31' - the ids stay keys)
  return { aero, hangar: id, words: playerHangarWord(doc, id), shell: shed.shell || 'club', floor, inside: { N, slots: ins }, outside: { M, slots: outs }, long, others, routes };
}

// THE DRAWN RESIDENTS of a building (the garage's L2 props beside the stand, WORKS-COZY): its INSIDE slots in slot
// order, then the floor's aeroplane when the stand holds another build (it stands in the room too); never the build on
// the stand, never a long-term one; at most `max`
function playerResidentsShown(doc, id, stand, max) {
  const F = (doc && doc.fleet) || {}, ins = [], floor = [];
  for (const n of Object.keys(F).sort()) {
    const e = F[n];
    if (!e || e.hangar !== id || n === stand) continue;
    if (e.kind === 'inside') ins.push(n);
    else if (e.kind === 'floor') floor.push(n);
    else if (e.kind !== 'long' && e.kind !== 'outside' && e.kind !== 'away') ins.push(n);   // an unsettled row: inside
  }
  ins.sort((a, b) => ((Number.isInteger(F[a].slot) ? F[a].slot : 99) - (Number.isInteger(F[b].slot) ? F[b].slot : 99)) || (a < b ? -1 : a > b ? 1 : 0));
  return ins.concat(floor).slice(0, Math.max(0, max == null ? Infinity : max));
}
// A STORAGE CARD's words off the saved spec: { name, gear (stripGear: wheels / floats / amphibian / skis), seats (the
// cabin's capacity, else its seating's crew) }
function playerCardOf(name, spec) {
  const cab = (spec && spec.cabin && typeof spec.cabin === 'object') ? spec.cabin : {};
  const SE = typeof GEN_SEATING !== 'undefined' ? GEN_SEATING : {};
  const sk = SE[cab.seating] ? cab.seating : 'tandem2';
  const seats = (Number.isInteger(cab.seats) && cab.seats > 0) ? cab.seats : (SE[sk] ? SE[sk].crew : 2);
  return { name, gear: typeof stripGear === 'function' ? stripGear(spec || null) : 'wheels', seats };
}

// ---- HOLDING: acquire, release, upgrade -----------------------------------------
function shellPrice(shell) {
  const S = (typeof SHELLS !== 'undefined') && SHELLS[shell];
  if (!S) return NaN;
  return econShellPrice(shell);           // G2260 (ECONOMY): THE PRICE BOOK (the ledger's Cub x the shell's ratio)
}
function plotPrice(aero, plotId, shell) {
  const P = BASE_OFFERS[aero] && BASE_OFFERS[aero].plots[plotId];
  return P ? Math.round(shellPrice(shell) * (P.pf || 1)) : NaN;
}
// the offers this world has, each plot with its state: held | free; `capped`
// when two side hangars are held already (GQ4: a third is refused), and no
// rent (G-COST: bought only)
function playerOffers(doc, world) {
  const L = (world && world.aerodromes) || null;
  const out = [];
  const capped = playerSideIds(doc).length >= PREM_SIDE_MAX;
  for (const aero of Object.keys(BASE_OFFERS)) {
    const a = L ? L.find(x => x.id === aero && x.kind !== 'meadow') : null;
    if (L && !a) continue;
    const O = BASE_OFFERS[aero];
    for (const plot of Object.keys(O.plots)) {
      const P = O.plots[plot];
      const held = !!(doc && doc.sheds && doc.sheds[plot]);
      out.push({ aero, plot, name: placeWord(aero, world), words: O.words, held,
                 capped: !held && plot !== PREM_MAIN && capped,
                 shells: P.shells.map(s => ({ shell: s, price: plotPrice(aero, plot, s) })),
                 kits: P.kits ? P.kits.slice() : null, water: !!P.water, derelict: !!P.derelict,
                 // G2310: WHERE it stands - the premises record's plot (the site's `plots`, contract v1.34); `placed`
                 // false when this world's record has no plot for it (Jolene's tw_ski: the summit has no free flat
                 // ground - PREM-S3's HANDOVER); null without a world or a site registry to ask
                 placed: plotPlaced(aero, plot, L) });
    }
  }
  return out;
}
// G2310: is the plot placed in this world's premises record? (the site's `plots`; the main plot is the site's hangar)
function plotPlaced(aero, plot, L) {
  if (!L || typeof siteOf !== 'function') return null;
  const st = siteOf(aero);
  if (!st) return false;
  if (plot === aero && st.hangar && !st.plots) return true;
  return !!(st.plots && st.plots.some(p => p.id === plot));
}
function playerAcquire(doc, aero, plotId, shell, tenure) {
  const O = BASE_OFFERS[aero], P = O && O.plots[plotId];
  if (!P) return pbNo(doc, 'no such hangar to hold at ' + placeWord(aero));
  if (doc.sheds[plotId]) return pbNo(doc, playerHangarWord(doc, plotId) + ' is already yours');
  if (!P.shells.includes(shell) || !SHELLS[shell] || SHELLS[shell].status !== 'live')
    return pbNo(doc, 'a ' + shell + ' does not stand on that plot at ' + placeWord(aero));
  // G-COST (G2230): no running costs - a hangar is bought, never rented
  if (tenure === 'rent') return pbNo(doc, 'hangars are bought, never rented: there are no running costs');
  // GQ4 (G2230): the main hangar and at most two side hangars
  const sides = playerSideIds(doc);
  if (plotId !== PREM_MAIN && sides.length >= PREM_SIDE_MAX)
    return pbNo(doc, 'two side hangars are held already (' + sides.map(h => playerHangarWord(doc, h)).join(', ') + '): release one first');
  tenure = 'own';
  const price = plotPrice(aero, plotId, shell);
  const cost = price;
  if (!pbAfford(doc, cost)) return pbNo(doc, 'the wallet holds ' + Math.round(doc.wallet) + ', the ' + shell + ' costs ' + cost);
  const d = pbClone(doc);
  d.sheds[plotId] = {
    shell, kits: (P.kits || HANGAR_KITS_DEFAULT).slice(), base: aero, tenure,
    dims: Object.assign({}, SHELLS[shell].dims, (P.dims && P.dims[shell]) || {}), price, since: Math.round(d.clock || 0),
  };
  // RESTORE (13 Nov): a building with a restoration track is bought AS IT STANDS (the story's stage, else the plot's own)
  if (P.closedTrack && shell === P.shells[0]) d.sheds[plotId].dims.stage = Math.max(Number.isFinite(P.closedStage) ? P.closedStage : 0, restoreTrack(doc, P));
  playerCharge(d, cost, 'acquire', plotId);
  return { ok: true, doc: d, hangar: plotId, cost, why: '' };
}
// HANGAR-SWITCH (the user 22 Nov: "There should be a way to swap between the three hangars of the game, at least in sandbox mode,
// where the three hangars should be constructed, renovated, and all the stuff"; the rule SANDBOX = THE FINAL STAGE, 17 Nov): THE
// SANDBOX HOLDS THE GAME'S THREE HANGARS - the club at HOME (its main, as ever), the Shed at the Cabin Strip (w1, the field shed)
// and the large hangar at HOME (HOME.2, the works, RESTORED: its track's last stage). Given, never bought (no wallet, no story);
// the same records playerAcquire writes (the offer's kits and dims), so the world, storage and the garage read them as held. A
// career is never touched (its hangars are the story's). Pure; idempotent: a hangar the document holds stays as it is.
const SANDBOX_HANGARS = [['w1', 'w1', 'field'], ['HOME', 'HOME.2', 'works']];
function playerSandboxHangars(doc) {
  if (!doc || doc.mode === 'career' || !doc.sheds || typeof doc.sheds !== 'object') return doc;
  let d = doc;
  for (const [aero, id, shell] of SANDBOX_HANGARS) {
    if (d.sheds[id]) continue;
    const O = BASE_OFFERS[aero], P = O && O.plots && O.plots[id];
    if (!P || !Array.isArray(P.shells) || !P.shells.includes(shell) || !SHELLS[shell] || SHELLS[shell].status !== 'live') continue;
    if (d === doc) d = pbClone(doc);
    d.sheds[id] = { shell, kits: (P.kits || HANGAR_KITS_DEFAULT).slice(), base: aero, tenure: 'own',
                    dims: Object.assign({}, SHELLS[shell].dims, (P.dims && P.dims[shell]) || {}), price: 0, since: 0, sandbox: true };
    if (P.closedTrack && shell === P.shells[0]) d.sheds[id].dims.stage = restoreTrack(d, P);   // (the sandbox: the track's last)
  }
  // WS-156 (the user 1 Dec: "If I load the DC-3 from the club hangar, it updates to the large hangar, but also updates the
  // OUTSIDE mesh rather than transferring me"): G3507's old move re-shelled HOME itself as the works for a wide build, so the
  // world stood a second large hangar on the club's plot, beside HOME.2. The sandbox's HOME is the club: a works HOME beside
  // the sandbox's own works (HOME.2) is that re-shell, and the club comes back (its dims the club's; its dress kept)
  const H = d.sheds.HOME, H2 = d.sheds['HOME.2'];
  if (H && typeof H === 'object' && H.shell === 'works' && H2 && H2.sandbox && H2.shell === 'works') {
    if (d === doc) d = pbClone(doc);
    d.sheds.HOME.shell = 'club'; delete d.sheds.HOME.dims; delete d.sheds.HOME.layout;
  }
  return d;
}
// WS-156: A BUILD THE ROOM'S DOOR CANNOT TAKE GOES TO A HANGAR OF YOURS THAT TAKES IT, and the player with it - no building
// is re-shelled for it (G3507's setShell('works') was). -> that hangar's id (the room's own aerodrome first, then by id), or
// null: the room's door takes it, or no held, unlocked hangar's does
function playerWideHangar(doc, foot) {
  const S = (doc && doc.sheds) || {}, here = doc && doc.here, h = here && S[here];
  if (!h || typeof h !== 'object' || !foot || !hangarDoorWhy(h, foot)) return null;
  const near = id => (S[id].base === h.base ? 0 : 1);
  const ids = Object.keys(S).filter(id => id !== here && S[id] && typeof S[id] === 'object' && !S[id].locked && !hangarDoorWhy(S[id], foot));
  ids.sort((a, b) => near(a) - near(b) || (a < b ? -1 : a > b ? 1 : 0));
  return ids.length ? ids[0] : null;
}
function playerRelease(doc, hangarId) {
  const shed = doc.sheds[hangarId];
  if (!shed) return pbNo(doc, 'no hangar ' + placeWord(hangarId));
  if (hangarId === PREM_MAIN) return pbNo(doc, 'the main hangar is the workshop: it cannot go');
  const inside = playerResidents(doc, hangarId);
  if (inside.length) return pbNo(doc, playerHangarWord(doc, hangarId) + ' is not empty: ' + inside.join(', '));
  const ids = Object.keys(doc.sheds).filter(id => doc.sheds[id] && typeof doc.sheds[id] === 'object');
  if (ids.length <= 1) return pbNo(doc, 'the last hangar cannot go: a player always has a door to open');
  const d = pbClone(doc);
  delete d.sheds[hangarId];
  if (d.here === hangarId) {
    const same = playerHangarsAt(d, shed.base);
    d.here = same.length ? same[0] : Object.keys(d.sheds).sort()[0];
  }
  const back = shed.tenure === 'own' ? (+shed.price || 0) * PREM_RATES.resale : 0;
  playerCharge(d, -back, 'release', hangarId);
  return { ok: true, doc: d, refund: Math.round(back), why: '' };
}
// what a change costs: { cost, lines[{ what, cost }] }
// change = { shell?, dims?: { HW?, HD?, EAVE? }, kits?: [...] }; `plotId` (the
// hangar's id) applies its plot's price factor to the building work — a shed
// extended at the mine costs what the mine's shed cost; kits are the same
// price everywhere
function playerUpgradeCost(shed, change, plotId) {
  const lines = [];
  const next = pbNextShed(shed, change);
  const O = BASE_OFFERS[shed.base], P = O && plotId && O.plots[plotId], pf = (P && P.pf) || 1;
  const price = sk => shellPrice(sk) * pf;
  if (change.shell && change.shell !== shed.shell) {
    const c = price(next.shell) - PREM_RATES.rebuildCredit * (+shed.price || price(shed.shell));
    lines.push({ what: 'rebuild as ' + SHELLS[next.shell].name, cost: Math.max(0, Math.round(c)) });
  } else {
    const a0 = hangarDims(shed), a1 = hangarDims(next), d0 = SHELLS[next.shell].dims;
    const grow = 4 * (a1.HW * a1.HD - a0.HW * a0.HD);
    if (grow > 1e-6) lines.push({ what: 'extend by ' + Math.round(grow) + ' m²',
                                  cost: Math.round(price(next.shell) * grow / (4 * d0.HW * d0.HD)) });
    if (a1.EAVE > a0.EAVE + 1e-6) lines.push({ what: 'raise the eave',
                                               cost: Math.round(price(next.shell) * 0.1 * (a1.EAVE - a0.EAVE) / d0.EAVE) });
  }
  const had = new Set(shed.kits || []);
  for (const k of next.kits) if (!had.has(k)) lines.push({ what: 'fit the ' + (HANGAR_KITS[k] ? HANGAR_KITS[k].name : k), cost: KIT_PRICES[k] || 0 });
  return { cost: lines.reduce((s, l) => s + l.cost, 0), lines: lines.filter(l => l.cost > 0) };
}
function pbNextShed(shed, change) {
  const n = pbClone(shed);
  if (change.shell && change.shell !== shed.shell) { n.shell = change.shell; n.dims = Object.assign({}, SHELLS[change.shell].dims); }
  if (change.dims) n.dims = Object.assign(hangarDims(n), change.dims);
  if (Array.isArray(change.kits)) n.kits = HANGAR_KITS_DEFAULT.filter(k => k === 'park' || change.kits.includes(k));
  return n;
}
function playerUpgrade(doc, hangarId, change, opts) {
  const shed = doc.sheds[hangarId];
  if (!shed) return pbNo(doc, 'no hangar ' + placeWord(hangarId));
  change = change || {};
  if (change.shell && (!SHELLS[change.shell] || SHELLS[change.shell].status !== 'live')) return pbNo(doc, 'no shell ' + change.shell);
  const O = BASE_OFFERS[shed.base], P = O && O.plots[hangarId];
  if (change.shell && P && !P.shells.includes(change.shell)) return pbNo(doc, 'a ' + change.shell + ' does not stand on that plot at ' + placeWord(shed.base));
  if (Array.isArray(change.kits) && change.kits.some(k => !HANGAR_KITS[k])) return pbNo(doc, 'no such kit');
  const next = pbNextShed(shed, change);
  const L = shellLims(next.shell), D = hangarDims(next);
  for (const k of ['HW', 'HD', 'EAVE'])
    if (D[k] < L[k][0] - 1e-9 || D[k] > L[k][1] + 1e-9) return pbNo(doc, k + ' ' + D[k] + ' is outside the ' + next.shell + "'s " + L[k][0] + '..' + L[k][1]);
  const inside = playerResidents(doc, hangarId);
  if (inside.length) {
    const R = hangarPark(next, inside.map(n => ({ name: n, foot: playerFootOf(doc, n, opts && opts.foots) })), opts);
    if (R.unplaced.length) return pbNo(doc, 'it would no longer hold ' + R.unplaced.map(u => u.name).join(', ') + ': wheel them out first');
    // GQ7: a club side hangar rebuilt as a field shed loses a slot
    const sl = playerSlots({ sheds: { [hangarId]: next } }, hangarId);
    if (inside.length > sl.total) return pbNo(doc, 'it would no longer hold ' + inside.slice(sl.total).join(', ') + ' (' + sl.total + ' slot' + (sl.total === 1 ? '' : 's') + '): wheel them out first');
  }
  const C = playerUpgradeCost(shed, change, hangarId);
  if (!pbAfford(doc, C.cost)) return pbNo(doc, 'the wallet holds ' + Math.round(doc.wallet) + ', the work costs ' + C.cost);
  const d = pbClone(doc);
  if (change.shell && change.shell !== shed.shell) next.price = P ? plotPrice(shed.base, hangarId, change.shell) : shellPrice(change.shell);
  d.sheds[hangarId] = next;
  playerCharge(d, C.cost, 'upgrade', hangarId);
  return { ok: true, doc: d, cost: C.cost, lines: C.lines, why: '' };
}

// ---- THE GARAGE'S DOOR, THE CLOCK, THE LABOUR ------------------------------------
// which hangar the garage opens in (the premises screen's "go there"):
// instant — the pilot travels with the aeroplanes (GAME-PREMISES Q7)
// G2743 (STORY, the user 18 Oct: "keep it simple: a 'send to' pick between the owned hangars"): an aeroplane of yours to
// the named hangar, free and instant like "bring it home" (GQ5) - inside when its door and a slot take it, else that
// field's apron, else long-term there. Refused: a hangar you do not hold, or one still locked by the story.
function playerSendTo(doc, name, hangarId, opts) {
  return playerBringHome(doc, name, Object.assign({}, opts || {}, { to: hangarId }));
}
function playerGoTo(doc, hangarId) {
  if (!doc.sheds[hangarId]) return pbNo(doc, 'no hangar ' + placeWord(hangarId));
  if (doc.sheds[hangarId].locked) return pbNo(doc, playerHangarWord(doc, hangarId) + ' is not yours yet');
  const d = pbClone(doc);
  d.here = hangarId;
  return { ok: true, doc: d, why: '' };
}
// TIME RUNS IN FLIGHT (GAME-LAYER ruling ax): the page hands every flight's
// seconds here at its end. G-COST (G2230): nothing accrues on them - no rent,
// no per-hour charge; the clock only ages what stands outside (playerWearNow).
function playerClock(doc, seconds) {
  const s = Math.max(0, +seconds || 0);
  const d = pbClone(doc);
  d.clock = (d.clock || 0) + s;
  return { ok: true, doc: d, dues: 0, why: '' };
}
// what the hangar's fit-out does to a repair / an edit's labour (DMG-D5's
// bill multiplies its labour lines by this): every verb the aeroplane wants
// (hangarWants) present -> labourFit; one missing -> labourShort; no hangar
// of yours (an aeroplane away) -> labourAway
function playerLabourFactor(shed, wants) {
  if (!shed) return PREM_RATES.labourAway;
  const caps = new Set(typeof hangarCaps === 'function' ? hangarCaps(shed) : []);
  return (wants || []).every(w => caps.has(w)) ? PREM_RATES.labourFit : PREM_RATES.labourShort;
}

// ---- WHERE THE NEXT ROLL-OUT STARTS (S2) --------------------------------------
// The aerodrome the build on the stand stands at (its fleet row: in a hangar,
// that hangar's base; tied down, that field - "out at w3" rolls out at w3),
// else - an unsaved build, a stock design - the garage's own base (`here`).
// The page plans the stand / apron from it (applyRoute); the rigs' spawn
// still overrides it there.
function playerRollFrom(doc, name) {
  const W = name ? playerWhere(doc, name) : { kind: 'none' };
  if (W.kind !== 'none' && W.aero) return W.aero;
  const h = doc && doc.sheds && doc.sheds[doc.here];
  return h && typeof h.base === 'string' ? h.base : PREM_MAIN;
}

// ---- THE WORLD AND THE BLEND AT ANY BASE (G2310, PREM-S3) --------------------------
// GAME §4.4 / GAME-PREMISES §5. The premises record places every PLOT a field offers (27_premises.js runwayPlots,
// contract v1.34: the site's `plots`, HOME's the club hangar verbatim). These rules say which of them the world stands
// a shed on and where a roll-out leaves from; the page (render_world.js setPlayerSheds, app.js) does the drawing.
//   GQ8   a plot you do not hold shows NOTHING new: only held hangars are listed.
//   GQ4   at most three player hangars ever stand: the main one and the two side hangars the cap keeps (playerSideIds'
//         order); a legacy extra (an older document's) still works in the rules and is not drawn.
//   §4.4  residents inside a shed are drawn only when its door is open AND the camera is within 60 m.
const PREM_WORLD = { maxSheds: 1 + PREM_SIDE_MAX, residentsR: 60 };
// the hangars the world stands, main first: [{ id, base, shell, dims (hangarDims), kits, parts, main }]
function playerWorldSheds(doc) {
  const S = (doc && doc.sheds) || {}, out = [];
  const one = (id, main) => {
    const s = S[id]; if (!s || typeof s !== 'object') return;
    const dims = hangarDims(s);
    const rs = restoreStage(doc, id); if (rs != null) dims.stage = rs;   // (RESTORE: its own stage or the story's, the higher)
    out.push({ id, base: typeof s.base === 'string' ? s.base : id, shell: s.shell || 'club', dims,
               kits: Array.isArray(s.kits) ? s.kits.slice() : [], parts: s.parts ? pbClone(s.parts) : null, main: !!main });
  };
  if (S[PREM_MAIN]) one(PREM_MAIN, true);
  for (const id of playerSideIds(doc).slice(0, PREM_SIDE_MAX)) one(id, false);
  return out.slice(0, PREM_WORLD.maxSheds);
}
// CLOSED-SHED (the user 28 Oct: an unowned plot draws "a closed shed", so the mine street reads as a compound): a plot
// flagged `closedShed` that the player does NOT hold stands its offer's shed, shut - the shed playerAcquire would give
// (the offer's first shell, the shell's dims under the plot's own), so buying it changes nothing in the world but the
// dress. Its own list, never in playerWorldSheds' GQ4 count: [{ id, base, shell, dims (hangarDims), closed: true }]
function playerClosedSheds(doc) {
  const S = (doc && doc.sheds) || {}, out = [];
  for (const aero of Object.keys(BASE_OFFERS)) {
    const O = BASE_OFFERS[aero];
    for (const id of Object.keys(O.plots)) {
      const P = O.plots[id], shell = P.shells && P.shells[0];
      if (!P.closedShed || S[id] || !shell || typeof SHELLS === 'undefined' || !SHELLS[shell]) continue;
      const dims = hangarDims({ shell, dims: Object.assign({}, SHELLS[shell].dims, (P.dims && P.dims[shell]) || {}) });
      if (Number.isFinite(P.closedStage)) dims.stage = P.closedStage;   // (DERELICT-HANGAR: the plot's building as it stands unbought)
      // ...and at its story track's stage (closedTrack: the track's value -> the building's stage); the sandbox at the track's
      // last (restoreTrack: SANDBOX = THE FINAL STAGE, the user 17 Nov)
      if (P.closedTrack && Array.isArray(P.closedTrack.stages) && P.closedTrack.stages.length && typeof stageTracksOf === 'function') dims.stage = restoreTrack(doc, P);
      out.push({ id, base: aero, shell, dims, closed: true });
    }
  }
  return out;
}
// ---- RESTORE: THE OLD HANGAR, STEP BY STEP (HOME-DERELICT; the user 13 Nov, via A0: "the old hangar ... the mechanics for its
// STEP-BY-STEP RESTORATION. Not yet to be included in the story, just have the assets ready and clear") ----------------------
// A plot whose building has a restoration track (BASE_OFFERS closedTrack: HOME.2, DERELICT_GEN's four stages) keeps its
// STAGE once it is held: bought as it stands (playerAcquire writes dims.stage), it is restored one step at a time - a step is
// STARTED here (its price paid, its days counted on the career's clock: routeNow) and FINISHED when its days are up
// (playerRestoreSettle, pure: the page calls it where it reads the document). The building the world draws is the higher of
// its own stage and the story's track (the field arc still raises it: 76_stages / careerComplete), so the story can drive
// the same four stages later without a second path. The sandbox (doc.mode !== 'career', nothing is charged) finishes a step
// at once. The prices are shares of the plot's price; the days are the works' - both a first guess, tuned in one place.
const RESTORE_WORDS = ['derelict', 'made safe', 'roofed', 'restored'];
const RESTORE_STEPS = [
  { to: 1, share: 0.06, days: 2, what: 'the rubble cleared, the holes fenced, the dead wiring cut' },
  { to: 2, share: 0.18, days: 5, what: 'a new roof and gutters, the doors freed and hung' },
  { to: 3, share: 0.30, days: 9, what: 'the walls clad, the floor poured, the lamps and the old tower lit' },
];
const RESTORE_DAY_S = 86400;
// the plot's offer when its HELD building restores (its track, and the shell the derelict is: the offer's first)
function restorePlot(doc, id) {
  const s = doc && doc.sheds && doc.sheds[id];
  if (!s) return null;
  for (const aero of Object.keys(BASE_OFFERS)) {
    const P = BASE_OFFERS[aero].plots[id];
    if (P && P.closedTrack && P.shells && s.shell === P.shells[0]) return P;
  }
  return null;
}
const restoreNow = (doc, now) => (typeof now === 'number' && isFinite(now) ? now
  : typeof routeNow === 'function' ? routeNow(doc) : ((doc && doc.clock) || 0));
// SANDBOX = THE FINAL STAGE (the user 17 Nov via A0: "in the sandbox mode, the default scenery should be with everything
// constructed ... to reconstruct the step of construction, you just have to remove"): the SANDBOX (no tracks, doc.mode not
// 'career') is the track's LAST stage - the old hangar restored; a career reads its track's value (none yet: the first)
const restoreTrack = (doc, P) => {
  const T = P && P.closedTrack, has = !!(T && Array.isArray(T.stages) && T.stages.length);
  if (!has || typeof stageTracksOf !== 'function') return 0;
  const tr = stageTracksOf(doc);
  if (tr) return T.stages[Math.max(0, Math.min(T.stages.length - 1, tr[T.track] || 0))];
  return doc && doc.mode === 'career' ? T.stages[0] : T.stages[T.stages.length - 1];   // (the sandbox: doc.mode !== 'career', as RESTORE reads it)
};
// the stage a held building stands at: its own (dims.stage; absent = an older document's, restored) or the story's, the higher
function restoreStage(doc, id) {
  const P = restorePlot(doc, id), s = doc.sheds[id];
  if (!P) return null;
  const own = s.dims && Number.isFinite(s.dims.stage) ? s.dims.stage : 3;
  return Math.max(0, Math.min(3, Math.max(own, restoreTrack(doc, P))));
}
// what the hangar's card says: null (nothing to restore here) | { stage, word, max, next: { to, word, price, days, what } | null,
// works: { to, word, until, left (s) } | null, why: '' (why the next step cannot start now) }
function playerRestoreState(doc, id, now) {
  const P = restorePlot(doc, id);
  if (!P) return null;
  const stage = restoreStage(doc, id), s = doc.sheds[id], t = restoreNow(doc, now);
  const step = RESTORE_STEPS.find(x => x.to === stage + 1) || null;
  // the price paid for the plot, on the hangar's own record (playerAcquire); the price book only when an older record has
  // none (the sandbox page loads no economy - 76_economy's econShellPrice is the career's lazy pack: the page check, 13 Nov)
  let plotP = Number.isFinite(s.price) ? s.price : 0;
  if (!plotP) try { plotP = plotPrice(s.base || id, id, s.shell) || 0; } catch (e) { plotP = 0; }
  const next = step ? { to: step.to, word: RESTORE_WORDS[step.to], price: Math.round((plotP || 0) * step.share), days: step.days, what: step.what } : null;
  const w = s.restore && Number.isFinite(s.restore.until) ? s.restore : null;
  const works = w ? { to: w.to, word: RESTORE_WORDS[w.to] || '', until: w.until, left: Math.max(0, w.until - t) } : null;
  let why = '';
  if (!next) why = 'restored';
  else if (works) why = 'the works are under way';
  else if (!pbAfford(doc, next.price)) why = 'the wallet holds ' + Math.round(doc.wallet) + ', the step costs ' + next.price;
  return { stage, word: RESTORE_WORDS[stage], max: 3, next, works, why };
}
// START the next step: paid now, finished when its days are up (the sandbox: at once) -> { ok, doc, cost, why }
function playerRestoreStart(doc, id, now) {
  const st = playerRestoreState(doc, id, now);
  if (!st) return pbNo(doc, id + ' has nothing to restore');
  if (st.why) return pbNo(doc, st.why);
  const d = pbClone(doc), s = d.sheds[id], t = restoreNow(doc, now);
  s.dims = Object.assign({}, s.dims, { stage: st.stage });           // (the story's stage, if higher, becomes the building's own)
  const career = d.mode === 'career';
  s.restore = { to: st.next.to, since: t, until: t + (career ? st.next.days * RESTORE_DAY_S : 0), price: st.next.price };
  playerLedger(d, 'restore', st.next.price, id);
  return { ok: true, doc: playerRestoreSettle(d, t).doc, cost: career ? st.next.price : 0, why: '' };
}
// FINISH every step whose days are up (pure): -> { doc (the same object when nothing changed), done: [ids] }
function playerRestoreSettle(doc, now) {
  const S = (doc && doc.sheds) || {}, t = restoreNow(doc, now), due = [];
  for (const id of Object.keys(S)) { const w = S[id] && S[id].restore; if (w && Number.isFinite(w.until) && w.until <= t) due.push(id); }
  if (!due.length) return { doc, done: [] };
  const d = pbClone(doc);
  for (const id of due) { const s = d.sheds[id]; s.dims = Object.assign({}, s.dims, { stage: Math.max(0, Math.min(3, s.restore.to)) }); delete s.restore; }
  return { doc: d, done: due };
}
// may a shed's residents be drawn? (GAME §4.4: an open door and the camera within 60 m; a shut shed costs nothing)
function premResidentsDrawn(doorOpen, camDist) {
  return !!doorOpen && +camDist <= PREM_WORLD.residentsR;
}
// THE HANGAR THE NEXT ROLL-OUT LEAVES FROM: the hangar its fleet row says it is in; a build with no row (unsaved, a
// stock design) leaves from the garage's own (`here`); an aeroplane tied down outside leaves from no door (null: the
// page cuts to the field's stand, as PREM-S2 did for 'away').
function playerRollHangar(doc, name) {
  const W = name ? playerWhere(doc, name) : { kind: 'none' };
  if (W.kind === 'in') return W.hangar;
  if (W.kind !== 'none') return null;
  return doc && doc.sheds && doc.sheds[doc.here] ? doc.here : (doc && doc.sheds && doc.sheds[PREM_MAIN] ? PREM_MAIN : null);
}
// THE SITE A ROLL-OUT FROM THAT HANGAR PLANS ON: the field's site with the plot's shed as its `hangar` (at the hangar's own
// dims - the stand authored for it is not walked) and, when the plot has its own way out, its stand / taxiOut / taxiOut1
// (an authored pattern is the field's own way and is dropped for the plot's; the parked list is kept). The main plot
// (the field's `hangar`) and a plot with no stand return the field's site as it is - HOME byte for byte.
// -> { site, plot, own } (own: the plot's own way out is used)
function playerPlotSite(site, hangarId, shed) {
  const P = site && Array.isArray(site.plots) ? site.plots.find(p => p.id === hangarId) : null;
  if (!P || P.main) return { site, plot: P || null, own: false };
  const D = shed ? hangarDims(shed) : null;
  const out = Object.assign({}, site);
  out.hangar = Object.assign({ x: P.x, z: P.z, hdg: P.hdg, ry: P.ry }, D || {}, P.y !== undefined ? { y: P.y } : {});
  if (!P.stand) return { site: out, plot: P, own: false };
  out.stand = Object.assign({}, P.stand);
  if (P.taxiOut) out.taxiOut = P.taxiOut.map(q => q.slice()); else delete out.taxiOut;
  if (P.taxiOut1) out.taxiOut1 = P.taxiOut1.map(q => q.slice()); else delete out.taxiOut1;
  delete out.pattern;
  delete out.plots;
  return { site: out, plot: P, own: true };
}
