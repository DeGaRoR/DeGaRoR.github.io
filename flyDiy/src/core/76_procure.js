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
  // FIN-KEEL (21 Dec) the same way: the join writes tail.keel null where no keel tab is drawn - absent, as every card
  // before it (found 25 Dec, Deform's keel re-cut: without it every keel-less card's key moved)
  if (c.tail && typeof c.tail === 'object' && c.tail.keel == null) delete c.tail.keel;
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
