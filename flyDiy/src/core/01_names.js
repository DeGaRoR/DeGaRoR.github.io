// ===========================================================================
// THE NAMES (G3240 NAMES, 2026-10-22; GAME-PLAN-2026-10-15 §R and §13). The user, 15 Oct: "Everything should have a
// fictional name, I don't want to get in hot waters with some Indian community thing." Every PERSON, ORGANISATION and
// PLACE the game SHOWS is fictional, real geographic names included; the island's terrain shape stays.
//
// THIS IS THE ONE TABLE: a name the game shows is written here once, so renaming a place is a one-line edit. The words
// below are read where the text is made (72_contract_data's fields and briefs, 71_player_bases' plot words, 38_nav's
// beacon, the boot's cards, the map bake's labels) and where the island's runways become aerodromes (27_premises
// runwayAerodrome and 73_ contractFieldsOf through fieldName), so the user's own saved scenery, whose record may still
// carry an older name, shows these too. A field that is not in GAME_NAMES.fields shows its record's own name (the strips
// the user names in the scenery editor: the Cabin Strip, strips 9-13).
//
// INTERNAL IDS NEVER CHANGE (HOME, w1-w8, SEA, mk_sea, mn_strip, nv_strip, tw_ski ...): a save, a contract or a route
// names ids, never these words, so an edit here breaks nothing. GATE NAMES (tools/_names_check.js) holds that no real
// name it lists is shown: the source's text, this table, the island record and the built page's text.
//
// `var`, not const: the loading screen's cards (src/viewer/boot_cards.js) read it before the core runs, so build.js
// puts this file in the BOOT block too and the core's own copy re-declares the same table (a const would throw).
// Pure data and one lookup: no DOM, no THREE, no storage.
// ===========================================================================
var GAME_NAMES = {
  // ---- the game itself (WINGSMITH, the user 9 Nov: "Wingsmith is the name of the game instead of flyDiy"; a placeholder in
  // plain text, no logo or typeface yet - every place a player reads the game's name reads THIS, so a logo swaps in once:
  // the page title and the loading screen (tools/build.js fills their name mark), the welcome card, the Back box, the build
  // import, the clean download, the self-test, the AIRWORTHY sticker, the fiche's signature; the manifest's name is checked
  // against it, GATE WINGSMITH). The repo, its folder, URLs, files, storage keys and save formats keep "flydiy") ----
  game:     'Wingsmith',
  // ---- the island and its places (shown in the briefs, the plot words, the cards, the map) ----
  island:   'Jolene',                         // the island (was Annette)
  town:     'Cedar Harbour',                  // the town on the west shore (was Metlakatla)
  hill:     'Ridgeback',                      // the hill of the w3 strip (was Tamgas Hill)
  mountain: 'Mount Ardent',                   // the island's summit, 1 096 m (was Mount Tamgas)
  mine:     'Copperhead Mine',                // the mine up the mountain (was Jumbo Mine)
  vor:      'Jolene VOR/DME',                 // the radio beacon by the field (was Annette Island VOR/DME)
  // ---- the organisations ----
  mineCo:   'Copperhead Mine & Dock Co.',     // the mine-and-dock provider (was Jumbo Mine & Dock Co.)
  // ---- the fields, by internal id (the contracts, the map, the arrival card, the plot list) ----
  fields: {
    HOME:     'Jolene AFB 13/31',
    w2:       'Jolene AFB 02/20',
    w3:       'Fishing Village Strip',        // (the user, 9 Nov: was Ridgeback Strip, was Tamgas Hill Strip)
    SEA:      'Greywater Dock',               // (was Annette Dock)
    mk_sea:   'Cedar Harbour Seaplane Base',  // (was Metlakatla Seaplane Base)
    mn_strip: 'Copperhead Mine Street',       // (was Jumbo Mine Street)
    nv_strip: 'East Point Clearing',
    tw_ski:   'Skyline Altiport',
    // (DIRT-STRIP, the user 9 Nov on the strip map: the unnamed strips named - by where they are)
    w4:       'Mountainside Strip',           // high in the mountains, 21 % (was strip 9)
    w5:       'Cannery Runway',               // by the buildings on the south bay (was strip 10)
    w6:       'Old Community Runway',         // (was strip 11)
    w7:       'New Community Runway',         // the 1 km one (was strip 12)
    w8:       'Hiking Strip',                 // in a little valley east of the Cabin Strip (was strip 13)
    w1:       'Cabin Strip',
    cb_sea:   'Cabin Lake',                   // (CABIN-LAKE 26 Oct: the seaplane lane in front of the Cabin Strip, by the user's piers)
    mt_strip: 'Ardent Altiport',              // (OBSERVATORY-SITE 13 Nov: the observatory's strip on Mount Ardent's north-east spur, landed uphill)
    xw_rough: 'Jolene AFB 02R/20L',           // (AFB-0220, 13 Nov: 02/20's bumpy lane, right of the old concrete band landing 02 - STOL practice; the map's place is Jolene AFB's; gravel since WS-114, 29 Nov)
    // (SCENERY-SHIP-23, the user's Jolene AFB (23) save, 30 Nov: the strips they named; w11 'strip 20' and w14 'strip 23' carry the
    //  editor's numbers and stay off this table - the record's own name shows, so the user's own naming in the editor reaches the game;
    //  SCENERY-CLEANUP 1 Dec: the user named them - below)
    w9:       'Cove Land',                    // 1 566 m of gravel by the cove (the user's rev 39; was 527 m of concrete)
    w10:      'Cove Sea',                     // the cove's 2.15 km seaplane lane
    // (SCENERY-CLEANUP, the user 1 Dec: "give them names" - the two strips that carried the editor's numbers)
    w11:      'Cabin Lake Meadow',            // 235 m of grass in the woods, 2.5 km west of Cabin Lake and the Cabin Strip (was strip 20)
    w14:      'Forest Air Club',              // the user's own name: 1 629 m of asphalt, the island's second big runway (was strip 23)
    w12:      'The Ridge',                    // 324 m of grass on a ridge
    w13:      'Bear Hilltop',                 // 344 m of grass on a hilltop (grasswx: the weather's), a camp beside it
    w15:      'Plateau Wild Strip',           // (the user's Jolene AFB (24) save, 30 Nov) 831 m of grass up a plateau
    // (the user's Jolene AFB (30) save, 1 Dec, merged on (24): its four strips, renumbered from its w9-w12)
    w16:      'Top of the World Strip',       // 176 x 5 m of grass, an altiport
    w17:      'Barely A Strip',               // 217 x 5 m of grass (weather)
    w18:      'Sand Bar',                     // 151 x 5 m of sand (weather)
    w19:      'High Lake',                    // a 1 036 m floats lane on a lake
    w20:      'Pacific Airfield',
    w21:      'Pacific Airfield Gravel',
    w22:      'Long Lake',
    w23:      'Glider Field',
    // (map rev 40, the user's Jolene AFB (41) save; the user 14 Dec: "I'd rather call this one Deer's Bar" - was strip 29)
    w24:      'Deer\'s Bar',                   // 248 x 5 m of grass, 900 m from The Ridge; an elk and a bear beside it
  },
};

// the name a field shows: the table's, else the record's own, else its id
function fieldName(id, recName) {
  const F = GAME_NAMES.fields;
  return (id && Object.prototype.hasOwnProperty.call(F, id)) ? F[id] : (recName || id);
}
// WS-232 (the user 6 Dec: "none should remain unnamed"): THE WORDS A SCREEN SHOWS FOR A FIELD ID IT HOLDS - a logbook
// row's from / to, a fleet place, a storage line, a route's ends. The stored data keeps its ids (saves, logs, routes);
// only the text builders read through here: the world's own aerodrome's name when a world is handed (`world`: any
// { aerodromes }; an island's already went through fieldName - 27_premises runwayAerodrome - and a procedural strip keeps
// its own), else the table's, else the id. GATE NAMES (5) holds that no screen prints an id
function placeWord(id, world) {
  if (id == null || id === '') return '?';
  const L = world && Array.isArray(world.aerodromes) ? world.aerodromes : null;
  const a = L ? L.find(q => q && q.id === id) : null;
  return (a && a.name) || fieldName(id, null);
}
