// TEST PLANES (ARCHETYPES RETIRED, the user 24 Dec 2026: 'only new plane, or pick a plane from the default list'): the
// parametric planes the gates bake with designBake - tools only, never in the page bundle. T1 re-exported CAGE_DESIGN's
// table; T2 moved the literal HERE, byte for byte (the rows, the planform patches, the fitted stock tanks), with the two
// helpers that only ever read it (the inactive check and the icon). tools/tank_refit_apply.js writes STOCK_TANKS here.
//
//   const TPL = require('./_test_planes.js');
//   TPL.of(D).TEST_PLANES            the table, built against THAT design API (D = the CAGE_DESIGN instance the caller holds)
//   TPL.of(D).testPlane(key)         the row of that key, or null
//   TPL.of(D).keys()                 the rows' keys, in order
//   TPL.of(D).testInactive(a)        why a row cannot be flown (an inactive option it selects, or its `blocked`), or null
//   TPL.TEST_PLANES / testPlane / testInactive   the same, bound to require('./_cage_design.js')
//   in a page or a worker (no require): load this file after _cage_design.js; it publishes window.CAGE_TEST_PLANES
//   (= this API, of(window.CAGE_DESIGN) by default) - the drafting table's worker (dt_manifest OWN) and plane_shot.js
//
// WHY of(D): a tool holds ONE design instance and must keep it. Under node most tools require _cage_design.js after a
// panel loader (_bake_joined.js loadPanel, pilot_trace.js loadPanel, arch_fly.js's) has laid the window shim, so the
// module caches with the shim as its host; others run it in a vm context (_handle_check.js, drafting/dt_node.js) or read
// a page's own window (_naclag_check.js) - a different instance from require's. The table is built ONCE PER INSTANCE
// (a WeakMap on D) from that instance's own helpers (BODY_PAINT, OPEN_TANDEM, optionOf, rowByKey), so every caller keeps
// the very array it read before, as when it was D.ARCHETYPES. A mock design API carries its own table as TEST_PLANES
// (GATE DESIGN's breakers mutate their clone's table) and is read as it is, as is its own testInactive. This file requires NOTHING at load:
// requiring it before a panel loader cannot change the order _cage_design.js is first loaded in.
'use strict';
(function () {

// THE TABLE, against one design API. The literal below is the one _cage_design.js held (ARCHETYPES, section 7), moved
// whole; only its two outside names are read off D.
function build(D) {
const { BODY_PAINT, OPEN_TANDEM } = D;
// ---------------------------------------------------------------------------
// THE ARCHETYPES (§7) — a DECLARED LIST, not a cartesian product. Each is a
// selection over the rows above (class and role first, so later fractions see
// the class's chord), plus the odd direct write where a recognisable
// aeroplane needs one. GATE ARCHETYPES flies every archetype whose every
// option is live; the others are SKIPPED WITH THEIR REASON PRINTED, so the
// gate log is also the backlog.
//
// CORRECTED from the spec (2026-08-31): the "radial biplane-alike" is a
// radial MONOPLANE tourer — nothing in the generator builds a second wing,
// and an archetype must be a build the table can actually ask for.
// ---------------------------------------------------------------------------
// G140: the retired planform tiles' writes, kept as archetype wing patches
// (over.cage — resolved by designBake against the class's own chord)
const PLAN_RECT = { wgChordTip: P => +P.wgChord, wgTipX: 0 };
const PLAN_TAPER = { wgChordTip: P => +(+P.wgChord * 0.62).toFixed(2),
                     wgTipX: 0 };
// ...and the C172-alike finally wears its REAL wing: constant chord to the
// crank, taper and a small aft seat outboard — and the crank is where the
// strut lands (the frame's G140 ruling), which is what a C172 is
const PLAN_C172 = { wgCrankAt: 0.42, wgCrankChord: P => +P.wgChord,
                    wgCrankX: 0, wgDihedralOut: 3,
                    wgChordTip: P => +(+P.wgChord * 0.72).toFixed(2),
                    wgTipX: 0.30 };

const ARCHETYPES = [
  { key: 'cub', kind: 'recreation', name: 'Cub-alike', note: 'taildragger, strut-braced high ' +
      'wing, windscreen, tube & fabric, tandem',
    sel: { class: 'eab', role: 'bush', seatLayout: 0, paxCount: 1,
           canopy: 'screen', mirror: 0, intCons: 1, boomStyle: 0, section: 1,
           wgPos: 0, wgBrace: 0, wgTip: 2, wgFlapType: 0,
           engFamily: 'flat', engModel: 'continental A-65', engMount: 'nose',
           gearLayout: 'tail', suspension: 'bungee', s1Fair: 0,
           finArch: 'rounded', empennage: 'conv', scheme: 'sweep', base: 0xf2c437, trim: 0x1b3a5c },
    // 2026-09-04 (the user: "be a little more inventive with the liveries
    // ... use at least the preset decals"): the Cub's lightning flash
    // PERF STUDY chantier 0 (2026-09-15): THE J-3'S OWN WING. The card had
    // flown the class default (9.8 x 1.5 m, 14.7 m2, a 2412 at 1.5 deg):
    // Vs +15 % and an unstick at 1.28 Vs. The type is 10.7 x 1.6 m (16.6
    // m2) on a USA 35B (4.5 % camber, CLmax ~1.7): the nearest four-digit
    // is a 4412 (Cl0 0.31, CLmax 1.58 here). The 3 deg of incidence stand
    // in for the 2 deg of deck angle the stance cannot give (ours 9.2 on
    // its tailwheel, the J-3 11.5): wing-to-ground 12.2 deg against the
    // type's 13. MEASURED at the baked mass: Vs 61.7 km/h (real 61),
    // Vun/Vs 1.15, analytic roll 112 m (real 113).
    // THE CAPACITIES ARE THE DESIGN (PERF STUDY chantier 1, 2026-09-15):
    // the frame's gauge is sized for the design gross — every seat filled
    // and the tanks full — so a recreation card states the type's tankage
    // (and its bays: a bay seats a row as wide as the cockpit's). The J-3
    // carries 12 US gal (45 L) in the nose.
    // G445.4: THE CARD IS THE STOCK DESIGN — the user's Cub traced off the
    // PA-18 payload, measured within 7 % of the J-3 POH on every column
    // (futureDesigns/CUB-STUDY-2026-09-20.md); the tile-baked plan above
    // (10.7 x 1.6, a 4412 at 3 deg, the lightning flash) was the card until then
    over: { stock: 'piper cub' } },
  // G185: the parasol — the wing on a cabane, lift struts to the lower
  // longeron, wood, two open cockpits. The Air Camper is the type.
  { key: 'pietenpol', kind: 'recreation', name: 'Air Camper-alike', note: 'parasol wing ' +
      'on cabane struts, wood, tandem open cockpits',
    sel: { class: 'eab', role: 'touring', seatLayout: 0, paxCount: 1,
           canopy: 'screen', mirror: 0, intCons: 2, boomStyle: 0, section: 1,
           wgPos: 3, wgBrace: 0, wgTip: 2, wgFlapType: 0,
           engFamily: 'flat', engModel: 'continental A-65', engMount: 'nose',
           gearLayout: 'tail', suspension: 'bungee', s1Fair: 0,
           finArch: 'rounded', empennage: 'conv', scheme: 'trim', base: 0xb5342a, trim: 0xf4f2ea },
    // PERF STUDY chantier 0: the Air Camper's 1930s section is a thick
    // cambered one (a modified USA 35B / Clark Y family) - a 4412 stands in
    over: { cage: { wgSpan: 8.8, wgChord: 1.52, wgChordTip: 1.52, wgTipX: 0,
                    wgParaH: 0.50, wgCamber: 4 },
            spec: { fuel: { litres: 60 } } } },
  // G185: THE BIPLANES. A parasol first plane over a low second, N struts
  // and both wire sets; the DH.82's swept upper plane and lower-only
  // ailerons; the PT-17's radial and oleos; the aerobatic four-aileron
  // I-strut fiction; the sesquiplane fiction. Every value a panel key or a
  // live option (GATE DESIGN); every one flown (GATE ARCHETYPES).
  // (the DH.82's inverted Gipsy Major had no row in the join's engine map
  // until G195; PERF STUDY chantier 0 (2026-09-15) puts the card on it -
  // the study had flagged its power numbers as not comparable)
  // G3517 (NEW-SHAPES-1, the user 26 Oct: "Move the archetypes, the current ones are rubbish anyways"): the two
  // tandem trainers are BORN as what they are - the round body (the aero nose's full rings to the engine face,
  // topRound 1 over slab sides), both sections open with a coaming and a small screen ahead of each, the pilot in
  // the REAR seat (as both types are flown solo; the panel and the controls go with them). The rows are the ones
  // the proofs were measured and flown on (tools/newshapes_build.js, HANDOVER G3510): the keel set so a seated head
  // stands ~21 cm over the coaming, the mains dropped for a prop clearance over FAR 23.925's 0.229 m.
  { key: 'tigermoth', kind: 'recreation', name: 'Tiger Moth-alike', note: 'wood & fabric biplane, ' +
      'swept upper plane, lower ailerons, wires, round turtle-deck body, tandem open cockpits flown from the rear, inverted Gipsy Major',
    sel: { class: 'eab', role: 'trainer', seatLayout: 0, paxCount: 1,
           canopy: 'screen', mirror: 0, intCons: 2, boomStyle: 0, section: 1,
           wgPos: 3, wgBrace: 1, wgTip: 2, wgFlapType: 0, planes: 'biplane',
           engFamily: 'inline', engModel: 'DH Gipsy Major', engMount: 'nose',
           gearLayout: 'tail', suspension: 'bungee', s1Fair: 0,
           finArch: 'rounded', empennage: 'conv', scheme: 'trim', base: 0xf2c437, trim: 0x1b3a5c },
    over: { cage: { wgSpan: 8.94, wgChord: 1.37, wgChordTip: 1.37, wgTipX: 0.37,
                    // G3517: the front cockpit under the centre section, the rear one clear of the trailing edge (the
                    // DH.82A's), the upper plane higher; the planes' station: measured (STEP 1 below)
                    wgParaH: 0.58, wgDx: 0.35, w2Span: 8.94, w2Chord: 1.37, w2ChordTip: 1.37,
                    w2Pos: 2, w2Stagger: 0.56, wgAilOn: 0, w2AilOn: 1,
                    bpInter: 0, bpWires: 1, bpWireSec: 1, bpCabane: 0,
                    ...OPEN_TANDEM,
                    halfW: 0.54, roofHalfW: 0.42, roofY: 0.68, keelY: -0.58, waistY: 0.22, floorY: -0.32,
                    // G3519: the boom frame's top and bottom on the line from the rear cockpit to the tail post (the
                    // class's 0.78 / -0.765 stood the taper ring over the deck and under the keel: a hump top and bottom)
                    aftRoofY: 0.63, aftKeelY: -0.42, taperW: 0.92,   // (the class's 0.78 pinched the plan aft of the rear cockpit)
                    pilotLen: 1.04, paxLen: 1.06, s1Drop: 0.6,      // (a prop clearance of 0.25 m: FAR 23.925 0.229)
                    aeroWsLen: 0.59, aeroLen: 0.24, aeroTipW: 0.91, aeroTipH: 0.95, aeroDroop: 0.025,
                    // MEASURED (tools/REF_MATCH.md; the user's DH.82 model, Sketchfab 'Dh82' by manilov.ap, CC-BY-4.0, its
                    // 8.94 m span x 0.98, its length anchored at the type's 7.29 m; every station aft of the prop's plane): the body 2.3 m
                    // shorter, its sections station by station
                    boomLen: 3.36, cw_cowlLen: 0.85, cw_taperW: 0.45, cw_taperH: 0.84, engY: 0.21, frCabTopY: 0.64,
                    frCabBotY: -0.6, frCabWaistW: 0.525, frCabBotW: 0.5, frPaxTopY: 0.66, frPaxBotY: -0.52,
                    frPaxWaistW: 0.495, frPaxBotW: 0.47, frBoomWaistW: 0.485, frBoomTopW: 0.38, frBoomBotW: 0.45,
                    tailRoofY: 0.38, tailKeelY: 0.03, tailHalfW: 0.12, boomMidPinch: 1, w2Dy: 0.07,
                    cw_keelSweep: 0.04, s1X: 0.69, s1R: 0.22, wgDihedral: 3, w2Dihedral: 4,
                    // the tail outlines fitted (1 - IoU 0.15 / 0.11); the mains: STEP 3 below
                    s1Z: 2.08, s1AxZ: -0.29, finDorsal: 0, finHeight: 0.8, finChord: 0.85, finChordTip: 1.48,
                    finSweep: 27.5, finHinge: 0.255, finTipZ: -0.37, finTipY: -0.225, finAftZ: 0.125, finAftY: -0.78,
                    finBaseZ: -0.5, finBaseY: 0.345, finMidY: -0.155, finUY: -0.19, finLEZ: -0.315, finLEY: -0.02,
                    finShoulderZ: 0.285, finShoulderY: -0.03, finTopY: 0.085, finTERoot: 0.17, finTEU: -0.175,
                    finTEMid: -0.025, finSharpTip: 0, finSharpAft: 0, finSharpBase: 0.55, finSharpShoulder: 0.15,
                    finSharpLE: 1.45, finRootFwd: 0, stTipZ: -0.6, stTipY: -0.675, stAftZ: -0.185, stAftY: -0.71,
                    stBaseZ: 0.14, stBaseY: 0.01, stMidY: -0.455, stUY: -0.18, stRootFwd: 0, stLEZ: -0.575,
                    stLEY: -0.15, stShoulderZ: 0.445, stShoulderY: -0.08, stTopY: 0.175, stTERoot: 0.005,
                    stTEU: -0.195, stTEMid: -0.2, stSharpTip: 0, stSharpAft: 2.25, stSharpBase: 0,
                    stSharpShoulder: 0.85, stSharpLE: 1.75, stSpan: 1.36, stChord: 1.36, stChordTip: 0.75,
                    stSweep: 0, stHinge: 0.08,
                    // STEP 1/2 (prop datum, 27 Oct): the wings 0.44 aft and both swept as measured (LE within 1 cm), the keel
                    // and deck lines straight to the post, the boom full in plan and closing late (its own plan pinch)
                    w2TipX: 0.415, boomMidPinchW: 1.55,
                    // the tips by measurement (fit_tips: clipped 0.093 / 0.108 against rounded 0.135 / 0.147; the type's tip rounds
                    // its trailing corner, a shape the garage does not offer - the closest taken)
                    wgTip: 1, w2Tip: 1,
                    // STEP 3, the gear (prop datum): the V from the lower longeron 1.02 aft (the type's front strut) back to its rear
                    // leg, the wheel exact (1 mm / 4 mm); the split axle, as the type's hinges on a bracket under the belly
                    s1Root: 1, s1_linkSpread: 1,
                    // STEP 3, the cowl, in the user's order (27 Oct): waist and sizes fitted to the nose (fitNose); the top squarer,
                    // the bottom rounder; the barrel narrowed to the type's tapering nose and DROOPED to it (the face 0.21 under the thrust
                    // line, the inverted Gipsy's); no front inlet (the type's nose cap is closed); engY puts the thrust line back
                    cw_lidRise: -0.056, cw_faceRise: 0.006, cw_lidMode: 0, cw_sqFrontTop: 0.62, cw_sqFrontBot: 0.8,
                    cw_apMode: 0,
                    // the face by eye against the reference's head-on view: a tombstone - round on top, straight sides, flat bottom
                    cw_lidSqTop: 0.62, cw_lidSqBot: 0.8 },
            // the registration on the rear fuselage's side, clear of the cockpits (the user, 27 Oct)
            // THE LIVERY (27 Oct, the user: "a proper livery for each"): an RAF elementary trainer - trainer yellow
            // overall, the type A roundel (blue / white / red) on the fuselage and on all four wing panels, the fin
            // flash (red leading, white, blue), the serial in black on the rear fuselage. No trim line.
            spec: { fuel: { litres: 87 },                                              // 19 imp gal, the centre-section tank
                    paint: { job: 'full', sweep: 0, base: 0xf2c437, trim: 0xf2c437 },
                    finish: { decals: {
                      regL: 4.00, regC: 0.04, regH: 0.24, regCol: 0x20211f, regOutOn: 0,
                      // the fuselage roundel, between the rear cockpit and the serial
                      m1On: 1, m1Pat: 8, m1A: 0x23306b, m1B: 0xf4f2ea, m1D: 0xb5342a, m1P: 1, m1Q: 0.667, m1R: 0.333,
                      m1Tgt: 0, m1Mode: 0, m1L: 2.70, m1C: 0.0, m1W: 0.62, m1H: 0.62,
                      // the wing roundels, one on each panel (field: root to tip, leading to trailing edge)
                      m2On: 1, m2Pat: 8, m2A: 0x23306b, m2B: 0xf4f2ea, m2D: 0xb5342a, m2P: 1, m2Q: 0.667, m2R: 0.333,
                      m2Tgt: 4, m2Mode: 0, m2L: 3.10, m2C: 0.68, m2W: 1.00, m2H: 1.00,
                      // the fin flash: three upright bands (red leading, white, blue) on the fin alone (the fin target),
                      // stood in the side view on the fixed fin ahead of the rudder post
                      m3On: 1, m3Pat: 9, m3A: 0xb5342a, m3B: 0xf4f2ea, m3D: 0x23306b, m3P: 3, m3Q: 3, m3R: 0,
                      m3Tgt: 6, m3Mode: 1, m3L: 2.50, m3C: 0.70, m3W: 0.50, m3H: 0.60 },
                      // trainer yellow on the planes and the tail (the fabric's own cream otherwise)
                      sections: { ...BODY_PAINT(0xf2c437), wingSkin: { tint: 0xf2c437 }, finSkin: { tint: 0xf2c437 }, stabSkin: { tint: 0xf2c437 } } },
                    meta: { reg: 'T7230' } } } },
  // PERF STUDY chantier 0 (2026-09-15): the PT-17's engine is the 220 hp
  // W-670 (a row since G195), not the 450 hp R-985 the card flew (ROC
  // +156 %, V75 +35 % against the type - the engine, not the airframe)
  { key: 'stearman', kind: 'recreation', name: 'Stearman-alike', note: 'radial biplane trainer, ' +
      'oleo gear, wires and N struts, lower ailerons, round turtle-deck body, tandem open cockpits flown from the rear',
    sel: { class: 'n23', role: 'trainer', seatLayout: 0, paxCount: 1,
           canopy: 'screen', mirror: 0, intCons: 1, boomStyle: 0, section: 1,
           wgPos: 3, wgBrace: 1, wgTip: 2, wgFlapType: 0, planes: 'biplane',
           engFamily: 'radial', engModel: 'Continental W-670', engMount: 'nose',
           prop: 'alu2',                       // chantier 2: a 2.5 m two-blade metal, not the cage's 1.91
           gearLayout: 'tail', suspension: 'oleo', s1Fair: 0,
           // G3517: the Cub's rounded fin - the 'broad' one read vTaper 0.24 against the flown 0.35 floor (a join
           // ERRS row on the card itself)
           finArch: 'rounded', empennage: 'conv', scheme: 'trim', base: 0xf2c437, trim: 0x1b3a5c },
    over: { cage: { wgSpan: 9.80, wgChord: 1.52, wgChordTip: 1.52, wgTipX: 0,
                    // G3517: the cockpits stand AFT of the upper wing as on the PT-17 (the front opening under its trailing
                    // edge, the rear clear of it - the bench's first picture had the wing over both and the screens
                    // through its skin): a long forward deck (aeroWsLen), the wings 0.15 forward, the upper plane higher
                    wgDx: 0.55,      // (the planes' station now follows the shorter forward deck: measured below)
                    wgParaH: 0.44, w2Span: 9.5, w2Chord: 1.52, w2ChordTip: 1.52,
                    w2Pos: 2, w2Stagger: 0.66, wgAilOn: 0, w2AilOn: 1,
                    bpInter: 0, bpWires: 1, bpWireSec: 1, bpCabane: 0, cw_propD: 2.5,
                    // the PT-17's Continental radial runs UNCOWLED (the user, 27 Oct: "remove the cowl, there's a proper
                    // option for that" - the cowl part's own switch)
                    cowlOn: 0,
                    ...OPEN_TANDEM,
                    halfW: 0.74, roofHalfW: 0.59, roofY: 0.76, keelY: -0.63, waistY: 0.28, floorY: -0.30,
                    // G3519: the boom frame's top and bottom on the line from the rear cockpit to the tail post (the
                    // class's 0.78 / -0.765 stood the taper ring over the deck and under the keel: a hump top and bottom)
                    aftRoofY: 0.76, aftKeelY: -0.5, taperW: 0.92,   // (the class's 0.78 pinched the plan aft of the rear cockpit)
                    boomMidPinch: 1.2,    // (the class's 0.86 pod pinch sagged the deck and lifted the belly mid-boom)
                    pilotLen: 1.19, paxLen: 1.23,
                    // the mains measured (below): the wheel's centre 0.75 m aft of the firewall and 1.24 under the thrust
                    // line on R 0.285 (G3517's 0.80 drop / 2.30 station stood a 0.20 wheel 0.67 m further aft - the
                    // prop strike it cured is re-checked by the flown fixture)
                    s1Drop: 0.69, s1Z: 2.2,
                    aeroWsLen: 1.18, aeroLen: 0.55, aeroTipW: 0.78, aeroTipH: 0.72, aeroDroop: 0.0,
                    // MEASURED (tools/REF_MATCH.md; the user's PT-17 model, Sketchfab 'Boeing Stearman PT.17' by helijah,
                    // CC-BY-4.0, its 9.80 m span x 1.002): the body 0.87 m shorter, the planes 0.6 m forward and the upper
                    // 0.3 m lower, the wider oval body, bigger wheels (R 0.285) further out, the oleo legs on the fuselage
                    // side, and the tail outlines fitted (1 - IoU 0.16 / 0.16 against a reference merged by material)
                    boomLen: 3.5, w2Dy: 0.21, wgDihedral: 0.5, w2Dihedral: 0.5, s1R: 0.285, s1X: 0.87, s1AxZ: 0.23,
                    s1Root: 1, frBoomWaistW: 0.65, frBoomTopW: 0.52, frBoomBotW: 0.6, tailRoofY: 0.5,
                    tailKeelY: -0.15, tailHalfW: 0.04, s1_oleoAng: 60, finDorsal: 0, finKeel: 1, finHeight: 0.97,
                    finChord: 1.04, finChordTip: 0.57, finSweep: -10, finHinge: 0.205, finTipZ: -0.41,
                    finTipY: -0.645, finAftZ: -0.1, finAftY: -0.85, finBaseZ: -0.11, finBaseY: 0.41,
                    finMidY: -0.42, finUY: 0.2, finLEZ: -0.03, finLEY: -0.2, finShoulderZ: 0.5,
                    finShoulderY: -0.055, finTopY: 0.015, finTERoot: -0.25, finTEU: -0.4, finTEMid: -0.195,
                    finSharpTip: 0, finSharpAft: 1.05, finSharpBase: 0.2, finSharpShoulder: 0.85, finSharpLE: 1.9,
                    finRootFwd: -0.2, stTipZ: 0.23, stTipY: -0.495, stAftZ: 0.05, stAftY: -0.66, stBaseZ: 0.29,
                    stBaseY: 0.19, stMidY: -0.8, stUY: -0.115, stRootFwd: 0, stLEZ: -0.69, stLEY: 0.125,
                    stShoulderZ: 0.265, stShoulderY: -0.095, stTopY: 0.26, stTERoot: 0.055, stTEU: 0.125,
                    stTEMid: 0.05, stSharpTip: 0, stSharpAft: 0, stSharpBase: 0.55, stSharpShoulder: 1.6, stSharpLE: 0,
                    stSpan: 1.51, stChord: 1.57, stChordTip: 0.69, stSweep: -10, stHinge: 0.25,
                    stY: 0.54,
                    // re-anchored on the published PT-17 (the user: 'sources prevail'): 7.54 m long, the lower plane 31 ft 2 in
                    engY: -0.08,
                    s2Z: 0.5, s2Drop: 0.16,
                    wgTip: 4 },     // the tailplane 0.16 m over the thrust line, on the reference's
            // the registration on the rear fuselage's side, clear of the cockpits (the user, 27 Oct: "get them out
            // of the cockpit area"): the default 2.10 m aft of the round body's forward datum lands on the cockpits
            // THE LIVERY (27 Oct, the user: "a proper livery for each"): a US Army PT-17 of 1940 - true blue fuselage,
            // chrome yellow planes and tail, the rudder's blue upright band at the hinge and the thirteen red and white
            // stripes aft of it, the white star with its red centre in the blue disc on the wings, the serial in black
            spec: { fuel: { litres: 174 }, prop: { D: 2.5, blades: 2 },    // 46 US gal in the upper centre section
                    // the body's blue: the paint's base, and BODY_PAINT's sections (the global pick's reach)
                    paint: { job: 'full', sweep: 0, base: 0x23306b, trim: 0x23306b },
                    finish: { decals: {
                      regL: 4.40, regC: 0.05, regH: 0.26, regCol: 0xf4f2ea, regOutOn: 0,   // white on the blue
                      // the rudder's stripes, lying (across the layer), on the fin alone, in the side view
                      m1On: 1, m1Pat: 9, m1A: 0xb5342a, m1B: 0xf4f2ea, m1D: 0xf4f2ea, m1P: 13, m1Q: 2, m1R: 1,
                      m1Tgt: 6, m1Mode: 1, m1L: 3.60, m1C: 0.62, m1W: 0.44, m1H: 1.56,
                      // the blue band at the rudder's hinge
                      m2On: 1, m2Pat: 9, m2A: 0x23306b, m2B: 0x23306b, m2D: 0x23306b, m2P: 1, m2Q: 1, m2R: 0,
                      m2Tgt: 6, m2Mode: 1, m2L: 3.29, m2C: 0.62, m2W: 0.16, m2H: 1.56,
                      // the wing stars (field: root to tip, leading to trailing edge)
                      m3On: 1, m3Pat: 8, m3A: 0x23306b, m3B: 0xf4f2ea, m3D: 0xb5342a, m3P: 1, m3Q: 0.667, m3R: 0.22, m3S: 1,
                      m3Tgt: 4, m3Mode: 0, m3L: 3.55, m3C: 0.76, m3W: 1.20, m3H: 1.20 },
                      sections: { ...BODY_PAINT(0x23306b), wingSkin: { tint: 0xf2c437 }, finSkin: { tint: 0xf2c437 },
                                  stabSkin: { tint: 0xf2c437 } } },
                    meta: { reg: '40-1749' } } } },
  // NEW-SHAPES-1 (the user, 27 Oct: "the stearman and the moth are very similar, can you try a sopwith camel as a
  // third proof? And be careful on matching the actual dimensions as best you could?"): the Sopwith Camel F.1 - the
  // round body, ONE open cockpit under the upper plane's trailing edge, two equal 8.53 x 1.37 m planes, the upper flat,
  // the lower at 5 deg and 0.46 m aft, four ailerons, the Clerget 9B rotary up front (its own catalogue entry).
  // THE SHAPE IS MEASURED, NOT GUESSED (the user's reference model, 27 Oct: "here's a reference 3d model ... once
  // scaled, it should be the source of all the measurements you need" - Sketchfab 'Sopwith' by stealth86, CC-BY-4.0,
  // scaled to the 8.53 m span): every number below was read off it in its terms - metres AFT OF THE FIREWALL (the
  // cowl's back face) and ABOVE THE THRUST LINE - and matched on the built aeroplane by tools/ref_match (the method:
  // tools/REF_MATCH.md). Every row is a garage row; nothing here is out of a hand's reach.
  { key: 'camel', kind: 'recreation', name: 'Camel-alike', note: 'rotary scout biplane, ' +
      'equal planes, flat upper, lower dihedral, one open cockpit, round body',
    sel: { class: 'eab', role: 'touring', seatLayout: 0, paxCount: 0,
           canopy: 'screen', mirror: 0, intCons: 2,      // wood: the spruce and ash box girder
           boomStyle: 0, section: 1,
           wgPos: 3, wgBrace: 1, wgTip: 2, wgFlapType: 0, planes: 'biplane',
           engFamily: 'radial', engModel: 'Clerget 9B', engMount: 'nose', prop: 'wood2',
           gearLayout: 'tail', suspension: 'bungee', s1Fair: 0,
           finArch: 'rounded', empennage: 'conv', scheme: 'trim', base: 0x3d5c40, trim: 0xf4f2ea },   // PC10 khaki over clear-doped linen
    over: { cage: { wgSpan: 8.53, wgChord: 1.37, wgChordTip: 1.37, wgTipX: 0, wgDihedral: 0, cw_propD: 2.59,   // the 8 ft 6 in wooden propeller
                    w2Span: 8.53, w2Chord: 1.37, w2ChordTip: 1.37, w2Dihedral: 3,   // the reference measures 2.8 deg; the row steps 0.5 (the F.1 drawings say 5)
                    w2Pos: 2, w2Stagger: 0.48, wgAilOn: 1, w2AilOn: 1,
                    bpInter: 0, bpWires: 1, bpWireSec: 1, bpCabane: 0,
                    ...OPEN_TANDEM, paxCount: 0, paxOpen1: 0, pilotRear: 0,
                    // the upper centre section NOT cut (the user's review)
                    wgCentre: 0,
                    // THE WINGS (reference: upper LE 0.08 m AHEAD of the firewall at 1.19 m over the thrust line, lower LE
                    // 0.41 m aft with its root in the fuselage's bottom line, the gap 1.5 m)
                    wgDx: 0.4, wgParaH: 0.58, w2Dy: 0.15,   // wgDx: the row's step nearest the reference (the LE 2.6 cm
                    // aft; the envelope opened 27 Oct no longer holds it); the stagger takes the lower plane to its own station
                    // THE BODY (cage units, x 0.745 = m; the reference station by station: 1.02 m deep and 0.68 m wide at
                    // the cockpit, 1.05 m wide at the cowl, the top 0.61 over the thrust line, the bottom flat 0.41 under it
                    // to the cockpit, then ONE straight taper top and bottom to the tail post 4.50 m aft - the user, 27 Oct:
                    // "keep the continuous line front to back")
                    halfW: 0.67, roofHalfW: 0.55, roofY: 0.945, keelY: -0.425, waistY: 0.22, floorY: -0.25,
                    pilotLen: 1.15, frCabTopY: 0.945, frCabBotY: -0.425, frCabWaistW: 0.45, frCabTopW: 0.37, frCabBotW: 0.45,
                    paxLen: 0.54, taperOn: 0,
                    aftRoofY: 0.88, aftKeelY: -0.37, frBoomWaistW: 0.42, frBoomTopW: 0.34, frBoomBotW: 0.42,
                    boomLen: 3.87, boomMidPinch: 1.25,
                    tailRoofY: 0.405, tailKeelY: -0.05, tailHalfW: 0.06,
                    // THE NOSE: the deck rises behind the cowl into the gun hump (the user's sketch), the front ring meets the
                    // cowl at the top and the sides, the bottom stays flat above the cowl's lower lip, and the sections round
                    // off toward the front ("blends from rounded rectangle to more fully rounded in the nose section")
                    // ONE LINE, FEW EXCEPTIONS (the user, 27 Oct: "the nose part of your fuselage has become a little ugly
                    // with time ... rework that one with as little exceptions as possible"): the cockpit ring carries the
                    // body's full width, the front holds it to the cowl (no flare, no windscreen-frame widening), and the
                    // cockpit and boom frames take the one taper aft
                    aeroWsLen: 0.50, aeroLen: 0.24, aeroTipW: 1.04, aeroTipH: 0.92, aeroDroop: 0.065, aeroRound: 0.5,
                    // THE COWL: free of the fuselage (it is bigger than the nose it sits on - "in reality, they don't fit in
                    // size"), ONE diameter fore to aft ("the cowl does not extend in diameter fore"), 1.10 m across (the
                    // reference's 1.05, and the Clerget's heads need 1.06 + clearance: 0 vertices through), round about the
                    // thrust line, so it laps the nose's top and sides and hangs below its bottom ("where it hangs lower");
                    // the engine 6 cm under the face's centre carries the thrust line there
                    fitNose: 0, cw_aftW: 0.555, cw_aftH: 0.555, cw_deckH: 0.90, cw_keelH: 1.10, cw_waist: -0.10,
                    cw_taperW: 1.0, cw_taperH: 1.0, cw_cowlLen: 0.34, engY: -0.06,
                    // the engine drawn back into the barrel (the stand-off the engine bench calls fore / aft): 0 vertices of
                    // the Clerget outside the cowl, measured
                    eng_mountGap: 0.40,
                    // THE TAIL, fitted to the reference's outline (1 - IoU 0.070 side, 0.063 plan; tools/ref_match/fit_tail.js): a small fin and a big D
                    // rudder hinged on the tail post, no dorsal; a square-ended tailplane with rounded tips, the elevators
                    // notched at the root. Drawn areas 0.70 m2 (fin + rudder; the Camel's 0.28 + 0.455) and 2.22 m2 (the
                    // Camel's 1.30 + 0.98). The card states the macro rows, so the birth's seed keeps them.
                    finDorsal: 0,
                    finHeight: 0.5, finChord: 1.11, finChordTip: 1.17, finSweep: 14.5, finHinge: 0.21,
                    finTipZ: -0.37, finTipY: -0.61, finAftZ: 0.075, finAftY: -0.405, finBaseZ: -0.155, finBaseY: -0.045,
                    finMidY: -0.8, finUY: -0.1, finLEZ: -0.71, finLEY: -0.055, finShoulderZ: 0.425, finShoulderY: -0.1,
                    finTopY: 0.07, finTERoot: -0.22, finTEU: -0.23, finTEMid: -0.215, finRootFwd: -0.05,
                    finSharpTip: 0, finSharpAft: 0.3, finSharpBase: 0, finSharpShoulder: 0.1, finSharpLE: 1.15,
                    stSpan: 1.08, stChord: 1.08, stChordTip: 0.75, stSweep: 0, stHinge: 0.16,
                    stTipZ: -0.07, stTipY: -0.65, stAftZ: -0.275, stAftY: -0.595, stBaseZ: -0.03, stBaseY: 0.005,
                    stMidY: -0.12, stUY: -0.14, stLEZ: -0.8, stLEY: -0.2, stShoulderZ: 0.43, stShoulderY: 0.095,
                    stTopY: 0.04, stTERoot: 0.315, stTEU: -0.185, stTEMid: -0.155, stRootFwd: 0,
                    stSharpTip: 1.55, stSharpAft: 0.9, stSharpBase: 0.85, stSharpShoulder: 0, stSharpLE: 0.9,
                    stY: 0.535,     // the tailplane 0.24 m over the thrust line, on the reference's (x 0.745 = m)
                    // THE GEAR (reference: the wheels' centre 0.35 m aft of the firewall, their bottom 1.46 m under the
                    // thrust line): big thin wheels (700 x 75 mm, covered) on a V each side and one cross axle, bungee at
                    // the apexes
                    // (the wheel placed by itself - s1X / s1AxZ / s1Drop - and the V's roots by the station and its base: the
                    // user, 27 Oct: "you can manipulate the suspension anchor point and the wheel separately")
                    // the V on the FUSELAGE (s1Root 1: its feet on the lower longerons, 0.07 and 0.87 m aft of the firewall
                    // - the low-wing rule would bolt it to the lower plane), the wheel then put back on its own spot
                    s1Root: 1, s1Z: 2.01, s1_linkSpread: 0.81, s1_linkAng: 43,
                    s1X: 0.525, s1AxZ: -0.12, s1Drop: 0.70,
                    s1R: 0.35, whProfile: 2, whBulge: 0.85, whRim: 0, whCap: 2,
                    // the cross axle and the X of bracing wires between the two V's (the reference's)
                    s1Leg: 1, s1_linkVee: 1, s1_linkX: 0, s1_linkPanel: 0, s1_linkAxle: 1, s1_linkAxleX: 1, s1_shockKind: 1,
                    // the tips chosen by tools/ref_match/fit_tips.py (elliptic: the closest the garage has, both planes)
                    wgTip: 3, w2Tip: 3 },
            // THE LIVERY (27 Oct, the user: "a proper livery for each" - the bands chosen by the user): the PC10 khaki
            // planes and tail, the fuselage aft of the cockpit in yellow and dark grey bands, the cowl and the front panels
            // grey, the rudder's RFC tricolour (blue leading, white, red), the type A roundels on the planes
            spec: { fuel: { litres: 136 },
                    paint: { job: 'full', sweep: 0, base: 0x8a8d8f, trim: 0x8a8d8f },
                    finish: { decals: {
                      regL: 3.75, regC: 0.10, regH: 0.16, regCol: 0xf4f2ea, regOutOn: 0,
                      // the bands, upright, wrapped round the rear fuselage (field: metres aft of the firewall)
                      m1On: 1, m1Pat: 9, m1A: 0xf2c437, m1B: 0x3a3d40, m1D: 0x3a3d40, m1P: 8, m1Q: 2, m1R: 0,
                      m1Tgt: 0, m1Mode: 0, m1L: 2.35, m1C: 0.0, m1W: 1.90, m1H: 3.00,
                      // the rudder's tricolour on the fin alone, aft of the post, in the side view
                      m2On: 1, m2Pat: 9, m2A: 0x23306b, m2B: 0xf4f2ea, m2D: 0xb5342a, m2P: 3, m2Q: 3, m2R: 0,
                      m2Tgt: 6, m2Mode: 1, m2L: 2.33, m2C: 0.40, m2W: 0.62, m2H: 1.10,
                      // the wing roundels
                      m3On: 1, m3Pat: 8, m3A: 0x23306b, m3B: 0xf4f2ea, m3D: 0xb5342a, m3P: 1, m3Q: 0.667, m3R: 0.333,
                      m3Tgt: 4, m3Mode: 0, m3L: 3.20, m3C: 0.68, m3W: 1.05, m3H: 1.05 },
                      sections: { ...BODY_PAINT(0x8a8d8f), cowlSkin: { tint: 0x8a8d8f }, wingSkin: { tint: 0x3d5c40 },
                                  finSkin: { tint: 0x3d5c40 }, finRud: { tint: 0xf4f2ea }, stabSkin: { tint: 0x3d5c40 } } },
                    meta: { reg: 'B6313' } } } },
  { key: 'pittsAlike', kind: 'fiction', name: 'aerobatic biplane', note: 'short-span four-aileron ' +
      'biplane on I struts and wires, spring gear, flat six',
    sel: { class: 'eab', role: 'touring', seatLayout: 0, paxCount: 0,
           canopy: 'screen', mirror: 0, intCons: 1, boomStyle: 0, section: 1,
           wgPos: 3, wgBrace: 1, wgTip: 0, wgFlapType: 0, planes: 'biplane',
           engFamily: 'flat', engModel: 'lycoming IO-360', engMount: 'nose',
           gearLayout: 'tail', suspension: 'spring', s1Fair: 1,
           finArch: 'rounded', empennage: 'conv', scheme: 'trim', base: 0xb5342a, trim: 0xf4f2ea },
    over: { cage: { wgSpan: 6.5, wgChord: 1.15, wgChordTip: 1.15, wgTipX: 0,
                    wgDx: 0.40,      // wings forward over the short fuselage (CG 25 % MAC, margin 21 %)
                    wgParaH: 0.35, w2Span: 6.5, w2Chord: 1.15, w2ChordTip: 1.15,
                    w2Pos: 2, w2Stagger: 0.30, wgAilOn: 1, w2AilOn: 1,
                    bpInter: 1, bpWires: 1, bpCabane: 0 } } },
  { key: 'sesqui', kind: 'fiction', name: 'sesquiplane', note: 'a short lower plane under a ' +
      'long upper one, leaning struts, wires',
    sel: { class: 'eab', role: 'touring', seatLayout: 0, paxCount: 1,
           canopy: 'screen', mirror: 0, intCons: 1, boomStyle: 0, section: 1,
           wgPos: 3, wgBrace: 1, wgTip: 2, wgFlapType: 0, planes: 'biplane',
           engFamily: 'flat', engModel: 'continental O-200', engMount: 'nose',
           gearLayout: 'tail', suspension: 'bungee', s1Fair: 0,
           finArch: 'straight', empennage: 'conv', scheme: 'trim', base: 0xefe6cf, trim: 0x7c3327 },
    over: { cage: { wgSpan: 10.0, wgChord: 1.45, wgChordTip: 1.45, wgTipX: 0,
                    wgParaH: 0.45, w2Span: 6.5, w2Chord: 1.15, w2ChordTip: 1.15,
                    w2Pos: 2, w2Stagger: 0.35, wgAilOn: 1, w2AilOn: 0,
                    bpInter: 0, bpWires: 1, bpCabane: 0 } } },
  // PERF STUDY chantier 1: two seats side by side is the cockpit alone (no
  // bay); a bay had given the D.119-, RV-7- and Savannah-alikes four seats
  { key: 'jodel', kind: 'recreation', name: 'Jodel-alike', note: 'cantilever wood wing, ' +
      'side-by-side, the page’s own aeroplane reborn',
    sel: { class: 'eab', role: 'touring', seatLayout: 1, paxCount: 0,
           canopy: 'screen', mirror: 0, intCons: 2, boomStyle: 0, section: 1,
           wgPos: 2, wgBrace: 1, wgTip: 2, wgFlapType: 1,
           engFamily: 'flat', engModel: 'continental A-65', engMount: 'nose',
           gearLayout: 'tail', suspension: 'spring', s1Fair: 1,
           finArch: 'straight', empennage: 'conv', scheme: 'trim', base: 0xefe6cf, trim: 0x7c3327 },
    // G445.4: THE CARD IS THE STOCK DESIGN 'jodel D112' — the user's Jodel,
    // taken back from its DR.1050 mix to the D.112's two seats, A-65 and 45 L
    // (futureDesigns/JODEL-STUDY-2026-09-20.md); the page's own aeroplane
    // (PLAN_TAPER, the cheat line along the waist) was the card until then
    over: { stock: 'jodel D112' } },
  { key: 'c172', kind: 'recreation', name: 'C172-alike', note: 'alloy, tricycle, 2+2 cabin, ' +
      'slotted flaps — the shed’s own 172, measured against the 172R (G445)',
    // PERF STUDY chantier 1: ONE bay — a bay seats a row as wide as the
    // cockpit, so a 2+2 is one; three bays had given the card eight seats
    sel: { class: 'n23', role: 'touring', seatLayout: 1, paxCount: 1,
           canopy: 'screen', mirror: 0, intCons: 3, boomStyle: 0, section: 1,
           wgPos: 0, wgBrace: 0, wgTip: 1, wgFlapType: 2,
           // G445.3: the picker's CUSTOM ENGINE — the build's IO-360 dials at
           // 2450 rpm (159 hp, the L2A's 160), the identity rule's own answer
           engFamily: 'flat', engModel: 'custom engine', engMount: 'nose',
           gearLayout: 'trike', suspension: 'spring', s1Fair: 1,
           finArch: 'swept', empennage: 'conv', scheme: 'sweep', base: 0xefe6cf, trim: 0x2c4a31 },
    // G445.3: THE CARD IS THE STOCK DESIGN — the user's 172 corrected to
    // the 172R type sheet (futureDesigns/C172-STUDY-2026-09-20.md), the
    // shelf's 'cessna 172' row, verbatim; the tile-baked C172 plan
    // (PLAN_C172, the seventies' twin stripe, 200 L in the wings) was the
    // card until then and stays in the file for the other cards that read it
    over: { stock: 'cessna 172' } },
  // THE CHINOOK (G461, 2026-09-21): the user's birdman.json, "the architecture
  // from the birdman chinook 2S", corrected to the Chinook Plus 2 / Rotax 582
  // sheet through the headless join (futureDesigns/CHINOOK-STUDY-2026-09-21.md)
  // and the shelf's 'chinook' row, verbatim — the fourth validated aeroplane
  { key: 'chinook', kind: 'recreation', name: 'Chinook-alike', note: 'tube-and-Dacron pod, ' +
      'the 582 pushing over the wing, tandem, tailwheel — the shed’s own Chinook (G461)',
    sel: { class: 'ulm', role: 'trainer', seatLayout: 0, paxCount: 1,
           canopy: 'bubble', mirror: 0, intCons: 1, boomStyle: 1, section: 1,
           wgPos: 0, wgBrace: 0, wgTip: 1, wgFlapType: 3,
           engFamily: 'inline', engModel: 'rotax 582', engMount: 'pusher',
           gearLayout: 'tail', suspension: 'oleo', s1Fair: 0,
           finArch: 'tall', empennage: 'conv', scheme: 'trim', base: 0xf2c437, trim: 0x1b3a5c },
    over: { stock: 'chinook' } },
  // THE TURBOPROP SINGLE (2026-09-05, TURBOPROP §9 — the reason the arc
  // exists): a PT6A-114A on a strutted high-wing tricycle with the most
  // bays the class allows. On `n23` by the user's ruling (`util` stays
  // inactive until this card lands its circuit). THE WING IS THE
  // MEASUREMENT: on the C172 plan's 11 x 1.6 m the card cruised 61.9 m/s
  // against the role's 50, and the test pilot went around twice on terrain
  // and was still going around at 420 s; at the slider's full 14 m and a
  // 1.9 m chord (a Caravan's is 15.9 x 1.8) it cruises 50.3, stalls 22.5,
  // and completes the circuit with a full stop at 334 s (sink 1.86 m/s).
  // The fuel is what the raised cap allows a card to declare.
  { key: 'caravan', kind: 'recreation', name: 'Caravan-alike', note: 'turboprop single, ' +
      'strut-braced high wing, four bays, tricycle',
    sel: { class: 'n23', role: 'touring', seatLayout: 1, paxCount: 4,
           canopy: 'screen', mirror: 0, intCons: 3, boomStyle: 0, section: 1,
           wgPos: 0, wgBrace: 0, wgTip: 1, wgFlapType: 2,
           engFamily: 'turbine', engModel: 'P&W PT6A-114A', engMount: 'nose',
           gearLayout: 'trike', suspension: 'spring', s1Fair: 1,
           // the prop through the TILE (its rows outrank spec.prop in the
           // editor — a spec-only prop was born as the cage's 2-blade 1.91)
           prop: 'carbon3',
           // the palette's own silver and night blue — a card must pick
           // from the six the rows list (GATE DESIGN checks)
           finArch: 'swept', empennage: 'conv', scheme: 'sweep', base: 0xc7c9cc, trim: 0x1b3a5c },
    over: { cage: Object.assign({}, PLAN_C172,
                                { wgSpan: 14, wgChord: 1.9, wgChordTip: 1.5,
                                  cw_propD: 2.7,
                                  // the wing 0.10 m aft (the cgFwd half-session,
                                  // 2026-09-05): with the PT6's mass at its true
                                  // CG, 8.6 cm further aft than the flange lump,
                                  // the card went around on terrain and was
                                  // still on approach at 420 s; at wgDx 0.10 it
                                  // completes at 340 s (sink 2.0), at 0.20 at 347
                                  wgDx: 0.10 }),
            spec: { fuel: { litres: 1257, tank: 'wing' }, prop: { D: 2.7, blades: 3 },   // 332 US gal in the wings
                    finish: { decals: { m1On: 1, m1Pat: 1, m1A: 0x1b3a5c,
                                        m1B: 0x7fa8c9, m1D: 0xc7c9cc } } } } },
  { key: 'rv', kind: 'recreation', name: 'RV-alike', note: 'low wing, bubble, cantilever alloy, fast',
    sel: { class: 'eab', role: 'touring', seatLayout: 1, paxCount: 0,
           canopy: 'bubble', mirror: 1, intCons: 3, boomStyle: 0, section: 3,
           wgPos: 2, wgBrace: 1, wgTip: 1, wgFlapType: 1,
           engFamily: 'flat', engModel: 'lycoming IO-360', engMount: 'nose',
           gearLayout: 'trike', suspension: 'spring', s1Fair: 1,
           finArch: 'straight', empennage: 'conv', scheme: 'sweep', base: 0xc7c9cc, trim: 0x7c3327 },
    // the RV's two-tone sweep, bent up aft
    // PERF STUDY chantier 0: the type's legs are faired (the drag model
    // prices a bare leg at Cd 1.0, a faired one 0.30)
    // PERF STUDY chantier 2: the RV's cowl ENCLOSES its IO-360 (the derived
    // cowl, tapered off this narrow firewall, left the cylinders 8 cm in the
    // wind at 0.11 m2 — a cowl is not obliged to cover its engine, a card is)
    over: { cage: Object.assign({}, PLAN_TAPER, { s1LegFair: 1 }),
            spec: { fuel: { litres: 159, tank: 'wing' },            // 42 US gal in the wings
                    cowl: { halfW: 0.42 },
                    finish: { decals: { m1On: 1, m1Pat: 2, m1A: 0x7c3327,
                                        m1B: 0xc7c9cc, m1D: 0x7c3327 } } } } },
  { key: 'spitfire', kind: 'recreation', name: 'Spitfire-alike (WIP)', note: 'elliptic-wing fighter, ' +
      'Merlin V12 on the nose, radiators under the wings, one seat under a blown hood',
    // THE SPITFIRE LF Mk IX (the user, 27 Oct: "I would want a spitfire"), built to the user's reference model by
    // tools/REF_MATCH.md (refs/spitfire.json; Sketchfab 'Spitfire Highpoly' by Renafox, CC-BY-4.0), its span on
    // the published 36 ft 10 in and its length on the museum's 9.5 m. THE BODY: a lofted alloy monocoque, round in
    // section, its ROOF RUNNING AFT as the high spine to the fin (the cabin body: a turtledeck pod falls away behind
    // its hood and thins to a boom - the RV's line, not this one's: drawn both, 27 Oct); the windscreen and the blown
    // hood are the cabin's own glazing (a skylight with the bubble glass over it); the Merlin in a long faired bonnet
    // WORK IN PROGRESS (the user, 27 Oct: "drop your efforts on the spitfire, we're starting from too far ... deliver
    // the spitfire as a WIP"): step 1 half done - the firewall, the wing's station and height, the windscreen and
    // the tail post placed; the sections, the cowl, the tail and the gear are not matched, and it has not been
    // flown. Blocked from the birth list and the gates until it is.
    blocked: 'WIP: the Spitfire is half-matched (tools/REF_MATCH.md section 10) and not flown',
    sel: { class: 'eab', role: 'aerobatic', seatLayout: 0, paxCount: 0,
           canopy: 'screen', mirror: 0, intCons: 3, boomStyle: 0, section: 3,
           wgPos: 2, wgBrace: 1, wgTip: 3, wgFlapType: 4, planes: 'mono',
           engFamily: 'vee', engModel: 'Rolls-Royce Merlin 66', engMount: 'nose', prop: 'wood2',
           gearLayout: 'tail', suspension: 'oleo', s1Fair: 0,
           finArch: 'rounded', empennage: 'conv', scheme: 'trim', base: 0x3d5c40, trim: 0x20211f },
    over: { cage: { // THE ELLIPTIC WING (genPlanLaw): 2.55 m on the centreline, the 30 % chord line straight, 6 deg
                    wgPlan: 1, wgPlanAxis: 0.30, wgSpan: 11.23, wgChord: 2.55, wgTipX: 0,
                    wgDihedral: 6, wgIncidence: 2, wgWashout: 2.5, wgCamber: 2, wgThick: 13,
                    // the windscreen and the hood: the cabin's skylight, bulged
                    skylight: 1, skyExt: 2, bubble: 1,
                    // STEP 1 so far (prop datum, refs/spitfire.json): the firewall 2.35 m aft of the prop (the bonnet
                    // 1.8 m over the Merlin and its bay), the wing's LE 2.0 aft and its chord line 0.60 under the
                    // thrust line (exact), the windscreen at 3.4, the hood to 4.7, the tail post at 9.24
                    cw_cowlLen: 1.30, cw_lidLen: 0.50, wgDx: 1.05, wgDy: -0.5, boomLen: 5.22,
                    halfW: 0.62, roofHalfW: 0.52, roofY: 0.85, keelY: -1.15,
                    noseLen: 1.40, wsRun: 0.60, pilotLen: 1.10, paxLen: 0.30,
                    // the radiators under the wings, the Mk IX's pair (the reference's: 0.55 - 0.95 m out)
                    radMode: 1, radX: 0.75, radAt: 0.35, radLen: 1.30, radW: 0.42, radH: 0.24,
                    // the Rotol four-blade on the Merlin's reduction
                    cw_bladeN: 4, cw_material: 0 },
            spec: { prop: { blades: 4, material: 'wood', pitch: 'cruise' },
                    fuel: { litres: 386 } } } },          // 85 imp gal, the two fuselage tanks
  // CAR-1 (the user, 12 Nov 2026: "build a car in Fly DIY ... one of these 1930 cars ... start from the Flying Moth ...
  // get rid of the propeller, get rid of the wings, reuse the mechanics that we have for powering the wheels from the
  // engine ... four wheels and directional wheels ... the front face of these old cars ... avoid having to do wheel wells
  // ... no boom at all, an aeropod instead, and that would be the trunk"). THE FIRST CAR: the Tiger Moth-alike's body
  // (its sections and its tandem open cockpits, aeroscreens and all) with no wing, no tail, no propeller and no cone; a
  // ROD-AND-POD body whose tube is off (rodOn 0) so the pod ends at its bulkhead and the AERO AFT closes it - the
  // boat-tail trunk; the nose a long bonnet ending in a tall square radiator opening (the cowl's own inlet, squared);
  // FOUR WHEELS - the mains are the rear axle, the third station is the FRONT AXLE drawn as a pair (s2X off the
  // centreline), short spring-blade stubs, open wheels (no wells, no fairings); the Argus As 10C, a 1930s inverted V8.
  // It DRIVES, it does not fly: its physics is the ground vehicle's shell (src/vehicle/vehicle.js, the AI car's - the
  // driven rear wheels, Ackermann front, tyres, springs), fed from this card by tools/car_sheet.js
  // (futureDesigns/CAR-1-2026-11.md). Blocked from the birth list and the flying gates.
  { key: 'roadster', kind: 'fiction', name: 'Boat-tail roadster (car, WIP)', note: '1930s single-seat roadster: the ' +
      'Moth\'s body on four wheels, a V8 under a long bonnet, an aeropod trunk - drives, does not fly',
    blocked: 'WIP: a car (CAR-1) - it drives on the ground vehicle\'s physics (tools/car_sheet.js), it does not fly',
    sel: { class: 'eab', role: 'trainer', seatLayout: 0, paxCount: 0,
           canopy: 'screen', mirror: 0, intCons: 2, boomStyle: 1, section: 1,
           wgPos: 3, wgBrace: 1, wgTip: 2, wgFlapType: 0, planes: 'mono',
           engFamily: 'vee', engModel: 'Argus As 10C', engMount: 'nose',
           gearLayout: 'tail', suspension: 'bungee', s1Fair: 0,
           finArch: 'rounded', empennage: 'conv', scheme: 'trim', base: 0x7fa8c9, trim: 0xc96f2a },
    over: { cage: { ...OPEN_TANDEM, paxCount: 0, paxOpen1: 0, pilotRear: 0, cabOcc: 1,   // ONE SEAT ("do a 1 seater"), the driver in
                    // it (OPEN_TANDEM's cabOcc 0 is the Moth's empty front seat)
                    // THE BODY: the Tiger Moth-alike's section (its card, MEASURED off the DH.82 reference) HELD STRAIGHT -
                    // the user (12 Nov): "straighten all the lines you can. The cabin bottom is wavy": one keel, one roof
                    // and one width from the firewall to the bulkhead (the Moth's frames step them station by station)
                    halfW: 0.54, roofHalfW: 0.42, roofY: 0.66, keelY: -0.56, waistY: 0.22, floorY: -0.32,
                    aftRoofY: 0.66, aftKeelY: -0.56, taperW: 1, pilotLen: 1.04, paxLen: 1.06,
                    frCabTopY: 0.66, frCabBotY: -0.56, frCabWaistW: 0.54, frCabBotW: 0.5, frPaxTopY: 0.66,
                    frPaxBotY: -0.56, frPaxWaistW: 0.54, frPaxBotW: 0.5, frBoomWaistW: 0.54, frBoomTopW: 0.42,
                    frBoomBotW: 0.5, boomLen: 3.36, boomMidPinch: 1, boomMidPinchW: 1.55,
                    tailRoofY: 0.38, tailKeelY: 0.03, tailHalfW: 0.12, cw_keelSweep: 0,
                    // the nose section between the cockpit and the cowl: the Moth's length (the class's runs a long closed
                    // cone), its pinch and droop held STRAIGHT (1, 1, 0) - the body meets the bonnet at its own section
                    aeroWsLen: 0.59, aeroLen: 0.24, aeroTipW: 1, aeroTipH: 1, aeroDroop: 0,
                    // THE PILLARS' BREAKS (the user: "chase the little breaks in the profile ... around your pillars"): the
                    // windscreen frame's keel was 6.6 cm over the others (-0.494: the bottom stepped at the front pillar,
                    // measured -0.425 against -0.416 m) - -0.481 lands it on the line; the pillar and frame rings drawn
                    // without their creases (crPillar / crFrame 3 -> 0: a ring crease folds the subdivided skin at every
                    // pillar even when the sections agree). Measured after: the bottom -0.415 +- 0.001 m from the rear
                    // pillar to the firewall, the top 0.499
                    frWinBotY: -0.481, crPillar: 0, crFrame: 0,
                    // NOTHING THAT FLIES: no wing, no fin, no stab, no blades, no cone, no tube
                    wingOn: 0, w2On: 0, finOn: 0, stOn: 0, propOn: 0, spinOn: 0, rodOn: 0,
                    // THE TRUNK: the pod's aero aft, a long teardrop drooping to a low boat tail
                    boomStyle: 1, aeroAftOn: 1, aeroAftLen: 1.9, aeroAftTip: 0.35, aeroAftDroop: 0.15,   // (one seat: the trunk longer, past the rear axle)
                    // THE BONNET AND THE RADIATOR: the user (12 Nov): "ensure that the cowl keeps a constant shape over its
                    // profile ... a constant cross section until the radiator part" - the barrel end's section IS the
                    // firewall's (taper 1 x 1, the fitted squareness carried forward, no rise, no sweep, the widest line
                    // held), the nose bowl short and blunt, carrying the barrel line to the radiator's face; the inlet a
                    // tall rectangle in it
                    cw_cowlLen: 1.2, cw_taperW: 1, cw_taperH: 1, cw_lidRise: 0, cw_faceRise: 0, cw_lidMode: 0,
                    cw_deckSweep: 0, cw_waistSweep: 0, cw_lidLen: 0.06, cw_lidShoulder: 0.92, cw_lidRound: 1,
                    // THE BONNET'S SECTION IS THE BODY'S, SET, NOT FITTED (the user, 12 Nov: "disable the auto fitting of the
                    // cowl at the firewall ... You have raised the waist at the front, not at the firewall"): the birth fit
                    // (fitNose 1) wrote its own firewall waist (-0.59) over the card's, so the widest line sloped up along
                    // the bonnet. Off; the firewall section given: the body's half-width and height there (0.398 / 0.460 m,
                    // measured off the drawn airframe), its widest line at the body's waistline (0.263 of the half-height
                    // over the middle = y 0.162 m, waistY 0.22 x the plane's scale), held to the front; the squareness
                    // searched against the body's own section at the joint (top 0.38 round like the body's turtle deck,
                    // bottom 0.92 boxy like its floor: a mean 7-8 mm apart, from 22-50); the Gipsy's two head lobes off
                    // (they swelled the bonnet 2.5 cm mid-length)
                    fitNose: 0, cw_aftW: 0.3977, cw_aftH: 0.457, cw_lobeN: 0,
                    cw_waist: 0.263, cw_waistF: 0.263,
                    cw_sqAftTop: 0.38, cw_sqFrontTop: 0.38, cw_lidSqTop: 0.38,
                    cw_sqAftBot: 0.92, cw_sqFrontBot: 0.92, cw_lidSqBot: 0.92,
                    // THE CUT AT THE WAISTLINE, STRAIGHT ("an option so the cut at the bonnet waistline is drawn straight
                    // and nice"): the split held LEVEL (partLevel, PROPER-COWLS' option) with an even groove, ON the widest
                    // line (partY 0) - the waistline
                    cw_partOn: 1, cw_partArc: 1, cw_partY: 0,   // (the split is always level since L40d: cw_partLevel has no row)
                    // THE LOUVRES under the cut, each flank ("shark fins on the cowls"): the side gills, a long panel of
                    // slanted slots
                    // (the user: "the side grill higher up, and if you can straight and longer, like the cars of that era"):
                    // upright slots, a long panel, high in the band under the cut (gillUp, gillL / gillN's wider ranges)
                    cw_gillOn: 1, cw_gillN: 22, cw_gillZ: 0.85, cw_gillL: 0.72, cw_gillH: 0.24, cw_gillSlant: 0, cw_gillUp: 0.8,
                    // THE FACE (the user, 12 Nov: "the front face ... looks a little goofy. Look at the inlet options,
                    // especially a lip ... another shape of opening, and the modeling of a grill, and maybe a radiator cap"):
                    // a tall rounded opening, a ROLLED LIP standing proud round it (the shell's surround), a grille of
                    // upright chrome bars with a cross bar over a dark core (grilleOn, new), a filler cap on top (capOn, new)
                    cw_apMode: 1, cw_apW: 0.26, cw_apH: 0.37, cw_apSq: 0.78, cw_apOffY: -0.01,
                    cw_lipMode: 1, cw_lipThick: 0.014, cw_lipDepth: 0.06, cw_lipRound: 0.85, cw_lipProtrude: 1.2, cw_lipInset: 0.025,
                    cw_grilleOn: 1, cw_grilleN: 30, cw_grilleBar: 0.007, cw_grilleSet: 0.04, cw_grilleHBar: 0, cw_grilleRows: 22,
                    // ("a simple grill with a number will do the trick"): nine bars, the race number on a plate over them
                    cw_grilleNum: 28, cw_grilleNumH: 0.42,   // (the number painted ON the grille, the user's '28': a sticker on a fine open mesh)
                    // ("little lamps like the ones in the wing of the aircraft, just give them a backface in fuselage
                    // material"): a pair beside the radiator, their shells in the body's livery section
                    cw_lampOn: 1, cw_lampR: 0.085, cw_lampGap: 0.07, cw_lampY: 0.10, cw_lampBack: 0.12,
                    // the radiator shell shorter ("make this part a little less long"): the bonnet's panel joint forward
                    cw_seamPos: 0.81,
                    cw_capOn: 1, cw_capR: 0.03, cw_capBack: 0.08,
                    // THE ENGINE (the user, 12 Nov: "an enormous engine for that car ... an engine that would be more
                    // appropriate"): the CUSTOM engine on the Argus's V8 layout (90 deg, eight cylinders) at a 1930s car
                    // V8's size - a 3.6 L flathead's 77.8 x 95.3 mm - turning 3000 rpm: the engine model gives ~86 kW and
                    // 89 kg (an air-cooled aero model: a cast-iron car V8 of the size is ~65 kW and ~250 kg - a GAP: no
                    // car-engine family)
                    engPreset: 41, eng_arch: 3, eng_cyl: 8, eng_vee: 90, eng_inlineAim: 0, eng_exStyle: 2,   // (the Argus's layout dials:
                    eng_bore: 0.0778, eng_stroke: 0.0953, eng_rpm: 3000, engY: 0.05,                   //  the custom's own defaults are a twin)
                    // FOUR WHEELS (metres): the rear axle on the mains, the front axle on the third station as a pair;
                    // 0.72 m wheels on short spring stubs, the body low between them (track 1.5 m, wheelbase 2.8 m). THE
                    // FRONT AXLE UNDER THE RADIATOR, the rear 0.3 m ahead of the Moth's tail: at 3.05 / 0.15 the car stood
                    // 64 % on its front wheels, the driven axle's tyres filled their friction ellipse at a third of the
                    // throttle and a 0.9 g lane change spun it (car_sheet.js LANE); the period's cars put the axle there
                    // THE SUSPENSION (the user, 12 Nov: "a triangle suspension with shocks"): the swinging link - a
                    // triangle (the arm and its V strut) on a coil-over shock - at all four, swinging level
                    s1On: 1, s1Leg: 1, s1Z: 0.55, s1X: 0.75, s1R: 0.40, s1Drop: 0.08, s1Brake: 1, s1Steer: 0,
                    s2On: 1, s2Leg: 1, s2Z: 3.45, s2AxZ: 0.30,   // ("push the wheels max to the front": the axle at the radiator's
                    // face, 3.75 - its mounts just behind the polished shell, the arm reaching forward: "stay clear with the
                    // support of the metallic part")
                    s2X: 0.75, s2R: 0.40, s2Drop: 0.08, s2Brake: 1, s2Steer: 1,
                    // (the user: "put the shock mount point on the sides of the body, not below ... a proper triangle
                    // suspension setup, with the shock anchoring higher up"): the wishbone's two feet on the body's lower
                    // side (linkAng 55, spread 0.5 m), the coil-over's top on the body's SIDE at the same station
                    // (shockAng 90, the row's limit: the side at mid-height), its foot near the wheel end of the arm, on
                    // its own side (linkX 0: the Cub's crossed X put the tops under the belly)
                    s1_shockKind: 0, s2_shockKind: 0, s1_linkSwing: 0, s2_linkSwing: 0, s1_linkPanel: 0, s2_linkPanel: 0,
                    s1_linkAng: 55, s2_linkAng: 55, s1_linkSpread: 0.5, s2_linkSpread: 0.5, s1_linkX: 0, s2_linkX: 0,
                    s1_shockAng: 90, s2_shockAng: 90, s1_shockAt: 0.85, s2_shockAt: 0.85, s1_shockZ: 0, s2_shockZ: 0,
                    // THE CONTROLS ("give it a yoke for now"; then, 13 Nov: "let's also model a full wheel ... for both the van
                    // and the roadster", "for a car, we'll deactivate the throttle control, and we'll keep the pedals"):
                    // the steering wheel (ctlStick 4), no throttle lever (ctlThr 3); the pedals stay
                    ctlStick: 4, ctlThr: 3,
                    whBrake: 2,   // (13 Nov, the user: "redo the brake sizing for the speedster too": the car's drum inside the rim)
                    whTex: 1, whTexPat: 1, whTexDirt: 0.15,   // (WHEEL-TEX: textured tyres - the speedster's wavy ribs, a little dust)
                    s1Fair: 0, s2Fair: 0, whProfile: 2,
                    // (the user: "can we increase the rim size?"): spoked, the rim 0.64 of the wheel - an 18" wire wheel in a
                    // 28" tyre (whRimD, the new row)
                    whRim: 1, whRimD: 0.64, whWide: 0.8,   // ("a little bigger and a little narrower": 0.80 m wheels, 80 % of the slim tyre's width)
                    // ("put a spare wheel on one of the sides, at the back, like the ref picture"): behind the cockpit
                    isCar: 1, carDrive: 0, spareOn: 1, spareZ: 1.15, spareSide: 1, spareY: 0.0 },   // (a little lower: its crown under the body's top line)
            // THE TANK (the user, 12 Nov: "Where did you place the tank? Let's do something realistic"): none was
            // drawn - the 60 L rode the ledger at the firewall's station. A 1930s racer carries it in the tail: one
            // box tank in the 'behind the cabin' bay, the boat tail just aft of the seat
            // (50 L: the 60 L box, refitted to 57 L, stood 12 mm into the skin - GATE TANKMOUNT)
            tanks: [{ bay: 'aftCabin', capacity: 50, rot: 0, form: 'box' }],
            spec: { fuel: { litres: 50 },
                    // THE DASH (the user, 12 Nov: "make a dashboard that makes sense for a car out of what we have"): a custom
                    // fit, centred, metric - the speedometer (the airspeed dial's face reads km/h; a car's would read the
                    // wheels - a gap), the tachometer, oil pressure and temperature, the fuel gauge, the volt / ammeter, the
                    // clock; a battery, a generator and a starter, no vacuum, no radios
                    systems: { fit: 'custom', units: 'metric', side: 'centre',
                               items: ['asi', 'tacho', 'oilP', 'oilT', 'fuel', 'volts', 'clock'],
                               elec: { battery: 'lead', alternator: 'gen20', starter: 'yes', vac: 'none' },
                               avionics: { com: 'none', xpdr: 'none', nav: 'none', gps: 'none' } },
                    cabin: { baggage: 40 },
                    // THE LIVERY (the user, 12 Nov: "a nice livery ... some metallic shades in there please, and not too
                    // dark"): a light METALLIC STEEL-BLUE body (half metal: a full metal mirrors the dark studio navy - the first
                    // phone render), the bonnet POLISHED ALUMINIUM, a METALLIC COPPER cheat line
                    // along the waistline (on the bonnet's level cut and on along the body), an ivory racing roundel ringed
                    // in copper on the flank behind the bonnet, its number in black. (The markings' stations run aft from the
                    // FIREWALL: the first placement, 2.35 m, landed on the boat tail; the cheat line's band is m2P of its H)
                    paint: { job: 'full', sweep: 0, base: 0x7fa8c9, trim: 0xc96f2a },
                    finish: { decals: {   // (the roadster's 0.01 weathering rides its saved build, builds/candidates/roadster_2026-11.json: a card's finish carries no wear - GATE DESIGN)
                      regL: 0.45, regC: -0.10, regH: 0.26, regCol: 0x20211f, regOutOn: 0,
                      // THE RADIATOR SHELL POLISHED, THE BONNET BLUE (the user, 12 Nov: "the blue up till the end ... restore
                      // the metallic only for the tip, like in the attached picture. Maybe make this part a little less long"):
                      // the bonnet section takes the body's blue (below), the shell - the face back to the panel joint, now at
                      // z 3.58 - a polished-metal marking in SIDE projection (side / plan markings live in the craft's frame,
                      // along = aft from the craft root, the garage's -z)
                      m1On: 1, m1Pat: 0, m1A: 0xd5d9de, m1B: 0xd5d9de, m1D: 0xd5d9de, m1P: 1, m1Q: 0, m1Metal: 1,
                      m1Tgt: 0, m1Mode: 1, m1L: -3.76, m1C: 0.04, m1W: 0.36, m1H: 1.4,
                      // the copper cheat line at the waistline, the radiator nose to the boat tail
                      m2On: 1, m2Pat: 0, m2A: 0xb87333, m2B: 0xb87333, m2D: 0xb87333, m2Metal: 1,
                      m2Tgt: 0, m2Mode: 1, m2L: 0.9, m2C: 0.0, m2W: 5.0, m2H: 0.07, m2P: 0.6, m2Q: 0.25,
                      // the racing roundel behind the number
                      m3On: 1, m3Pat: 8, m3A: 0xb87333, m3B: 0xefe6cf, m3D: 0xefe6cf, m3P: 1, m3Q: 0.9, m3R: 0.333,
                      m3Tgt: 0, m3Mode: 0, m3L: 0.45, m3C: -0.10, m3W: 0.56, m3H: 0.56,
                      // twin copper pinstripes along the top, bonnet to tail
                      m4On: 1, m4Pat: 1, m4A: 0xb87333, m4B: 0xb87333, m4D: 0xefe6cf, m4Metal: 1,
                      m4Tgt: 0, m4Mode: 2, m4L: 0.9, m4C: 0.0, m4W: 5.0, m4H: 0.30,
                      // her name, in script, on the tail's flank (LIVERY-TEXT; the user: "it should be american, call it something in english")
                      t1On: 1, t1Txt: 'Lady Luck', t1Face: 'greatvibes', t1B: 0, t1I: 0, t1Col: 0xefe6cf, t1Line: 0xb87333,
                      t1H: 0.20, t1L: 1.45, t1C: 0.12, t1Tgt: 0, t1Mode: 0 },
                      sections: { ...Object.fromEntries(Object.keys(BODY_PAINT(0)).map(k => [k, { tint: 0x8fb0d4, metal: 1, rough: 0.32 }])),
                                  cowlSkin: { tint: 0x8fb0d4, metal: 1, rough: 0.32 } } },   // (the bonnet blue to the shell)
                    meta: { reg: '28' } } } },
  { key: 'savannah', kind: 'recreation', name: 'Savannah-alike', note: 'STOL microlight, high ' +
      'wing, big flaps, bush role',
    sel: { class: 'ulm', role: 'bush', seatLayout: 1, paxCount: 0,
           canopy: 'screen', mirror: 0, intCons: 3, boomStyle: 0, section: 0,
           wgPos: 0, wgBrace: 0, wgTip: 0, wgFlapType: 3,
           engFamily: 'flat', engModel: 'rotax 912 (flat)', engMount: 'nose',
           gearLayout: 'tail', suspension: 'spring', s1Fair: 0,
           finArch: 'rounded', empennage: 'conv', scheme: 'trim', base: 0x7fa8c9, trim: 0xf4f2ea },
    over: { cage: PLAN_RECT, spec: { fuel: { litres: 68, tank: 'wing' } } } },
  { key: 'ul1', kind: 'fiction', name: 'Single-seat ultralight', note: 'the smallest ' +
      'buildable, minimum systems',
    sel: { class: 'ul1', role: 'trainer', seatLayout: 0, paxCount: 0,
           canopy: 'screen', mirror: 0, intCons: 1, boomStyle: 1, section: 0,
           wgPos: 0, wgBrace: 0, wgTip: 0, wgFlapType: 0,
           engFamily: 'inline', engModel: 'rotax 582', engMount: 'nose',
           gearLayout: 'tail', suspension: 'spring', s1Fair: 0,
           finArch: 'straight', empennage: 'conv', scheme: 'bare' },
    over: { cage: PLAN_RECT } },
  // THE FLOATPLANE (WATER H1-H4, G396; the user: "register that plane as a
  // default game plane, along the cub and the jodel"). The single-seat
  // ultralight on TWO 582s at the front spar and a pair of floats — the
  // build GATE FLOATS and GATE SEAPLANE fly (tools/fixtures/build_v7_
  // ultralight_2026-09-05.json with gear.type 'floats'), as a card: the
  // fixture's own wing (11.8 x 1.5, its pod-and-rod, its twin) so the card
  // bakes the aeroplane that is proven over the hump (0.41 W of thrust; the
  // single 582 at 0.23 W never gets on the step). Lives on the SEA lane:
  // GATE ARCHETYPES departs a float card from the water.
  { key: 'floatplane', kind: 'fiction', name: 'Twin-582 floatplane', note: 'the single-seat ' +
      'ultralight on floats, a 582 a side, pod and rod',
    sel: { class: 'ul1', role: 'trainer', seatLayout: 0, paxCount: 0,
           canopy: 'screen', mirror: 0, intCons: 1, boomStyle: 1, section: 0,
           wgPos: 0, wgBrace: 0, wgTip: 0, wgFlapType: 1,
           engFamily: 'inline', engModel: 'rotax 582', engMount: 'nose',
           engCount: 2, gearLayout: 'floats', suspension: 'spring', s1Fair: 0,
           finArch: 'straight', empennage: 'conv', scheme: 'trim', base: 0xc7c9cc, trim: 0x1b3a5c },
    // ...and the fixture's ENGINE BLOCK: the user's twin sits 0.51 m aft and
    // 0.09 m down from the layer's default nacelle (engBlockZ/Y). Measured:
    // at the default the thrust line is 0.72 m over the CG and the card
    // noses over into the sea in the first second of full power (pitch -16
    // at 1 s, -52 at 2, capsized); at the fixture's it rides the hump at -5
    // and is on the step in 4 s. THE THRUST LINE IS A SEAPLANE'S FIRST
    // NUMBER, and the fixture's is the one that flies.
    over: { cage: Object.assign({}, PLAN_RECT, { wgSpan: 11.8, wgChord: 1.5,
                                                  engBlockZ: -0.51, engBlockY: -0.09, engNacAt: 0.28 }) } },
  // 2026-09-04: LIVE. The pod ends at the aft bulkhead (no mirror — a
  // mirrored pod has no bulkhead face, its aft half is a second nose), the
  // rod runs from there and the engine sits on the bulkhead's back.
  { key: 'pusherPod', kind: 'fiction', name: 'Pod-and-boom pusher', note: 'rod + pusher',
    sel: { class: 'ulm', role: 'trainer', canopy: 'bubble', mirror: 0,
           boomStyle: 1, engFamily: 'inline', engModel: 'rotax 582',
           engMount: 'pusher', gearLayout: 'trike', suspension: 'spring',
           finArch: 'tall' } },
  // 2026-09-04: LIVE with the sail class — a cantilever mid wing on a round
  // slender body, T-tail, the electric sustainer in the nose, a tailwheel.
  { key: 'motorglider', kind: 'fiction', name: 'Motorglider', note: '15 m cantilever wing, ' +
      'electric sustainer, T-tail',
    sel: { class: 'sail', role: 'glider', seatLayout: 0, paxCount: 0,
           canopy: 'bubble', mirror: 1, intCons: 0, boomStyle: 0, section: 3,
           wgPos: 1, wgBrace: 1, wgTip: 2, wgFlapType: 0,
           engFamily: 'electric', engModel: 'pipistrel E-811', engMount: 'nose',
           gearLayout: 'tail', suspension: 'spring', s1Fair: 1,
           finArch: 'tall', empennage: 't', scheme: 'trim', base: 0xefe6cf, trim: 0x1b3a5c },
    // MEASURED (2026-09-04): at the class's 15 m the test pilot reports
    // 'wont-climb' at 88 s and never completes the circuit; at 13 m x 1.15
    // (AR 11) it completes in 330 s, sink 0.79. The 15 m wing's flight is a
    // debt of the opened envelope (HANDOVER G176), not of the card.
    // THE WING 0.30 m AFT (2026-09-06, the flight-test pass): with the E-811
    // at its true CG the card baked at a static margin of -3.1 % (the plaque's
    // red) and still flew; the sweep read +5 % of margin per 10 cm of wing
    // station, and at wgDx -0.30 it is 12.0 % (circuit 314 s, sink 0.36).
    // What the wing station does not fix: at full throttle the pilot holds
    // 33.6 m/s at 150 m against the sheet's 39.5 cruise (cant-hold-speed) —
    // the sheet's cruise solve and the flown aeroplane disagree on this card
    // alone, and that is owed to the shakedown, not to the card.
    over: { cage: Object.assign({}, PLAN_TAPER, { wgSpan: 13.0, wgChord: 1.15,
                                                   wgChordTip: 0.65, wgDx: -0.30 }),
            spec: { fuel: { litres: 0 } } } },
  // MEASURED OUT (2026-08-31): the R-1830 tourer FLIES (TORun 187 m,
  // VCruise 67 m/s) and cannot be LANDED — the test pilot gave up still
  // INBOUND at 900 s; carded circuits refuse (cant-hold-speed at 45 and a
  // clamped 38 m/s); fowler flaps do not tip it. 895 kW at idle outruns the
  // pattern on any airframe the wing clamps allow — which is the spec's own
  // finding 3 ("an R-1830 has an engine and no airframe that can carry it")
  // arriving as a flight result. Unblocks with the `util` class, i.e. the
  // envelope chantier. `blocked` is archetype-level backlog: the family and
  // the engine stay live on the tiles.
  // 2026-09-04: LIVE on an AMATEUR radial (the user: "we have more radial
  // engines now") — the Rotec R3600, 150 hp, on the touring airframe the
  // R-1830 could not be landed on; the R-1830 stays on the family list.
  { key: 'radial', kind: 'fiction', name: 'Radial tourer', note: 'a nine-cylinder Rotec on ' +
      'a low-wing tourer, oleo legs, trousers',
    sel: { class: 'n23', role: 'touring', seatLayout: 1, paxCount: 1,
           canopy: 'screen', mirror: 0, intCons: 3, boomStyle: 0, section: 3,
           wgPos: 2, wgBrace: 1, wgTip: 2, wgFlapType: 1,
           engFamily: 'radial', engModel: 'Rotec R3600', engMount: 'nose',
           gearLayout: 'tail', suspension: 'oleo', s1Fair: 2,
           finArch: 'broad', empennage: 'conv', scheme: 'sweep', base: 0x3d5c40, trim: 0xf4f2ea },
    over: { cage: PLAN_TAPER } },
  { key: 'etrainer', kind: 'fiction', name: 'Electric trainer', note: 'no fuel; the altitude ' +
      'model’s other branch',
    sel: { class: 'lsa', role: 'trainer', seatLayout: 1, paxCount: 1,
           canopy: 'bubble', mirror: 0, intCons: 0, boomStyle: 0, section: 3,
           wgPos: 2, wgBrace: 1, wgTip: 3, wgFlapType: 1,
           engFamily: 'electric', engModel: 'pipistrel E-811', engMount: 'nose',
           gearLayout: 'trike', suspension: 'spring', s1Fair: 1,
           finArch: 'straight', empennage: 'conv', scheme: 'sweep', base: 0xefe6cf, trim: 0xc96f2a },
    // the wing 0.30 m aft (2026-09-06, the flight-test pass): margin -2.6 %
    // as drawn (the E-811 is light for the nose it sits in), and the circuit
    // arrived at 5.1 m/s of sink; at wgDx -0.30 the margin is 10.9 % and the
    // sink 1.05 (circuit 227 s, the card held 39.5 of 39.0 at 150 m)
    over: { cage: Object.assign({}, PLAN_TAPER, { wgDx: -0.30 }),
            spec: { fuel: { litres: 0 } } } },
  // 2026-09-04: LIVE — the stab rides the fin tip (G173's seat); the
  // retraction it once asked for stays declared and is not asked for
  { key: 'ttail', kind: 'fiction', name: 'T-tail tourer', note: 'stab on the fin tip, low ' +
      'cantilever wing, half bubble',
    sel: { class: 'n23', role: 'touring', seatLayout: 1, paxCount: 1,
           canopy: 'bubble', mirror: 0, intCons: 3, boomStyle: 0, section: 3,
           wgPos: 2, wgBrace: 1, wgTip: 1, wgFlapType: 1,
           engFamily: 'flat', engModel: 'lycoming IO-360', engMount: 'nose',
           gearLayout: 'trike', suspension: 'spring',
           s1Fair: 1, finArch: 'swept', empennage: 't', scheme: 'sweep',
           base: 0xefe6cf, trim: 0x1b3a5c },
    over: { cage: PLAN_TAPER } },
  { key: 'vtail', kind: 'fiction', name: 'V-tail tourer', note: 'two canted panels, no fin — ' +
      'ruddervators',
    sel: { class: 'n23', role: 'touring', canopy: 'bubble', mirror: 0,
           wgPos: 2, wgBrace: 1, engFamily: 'flat',
           engModel: 'lycoming IO-360', gearLayout: 'trike',
           finArch: 'straight', empennage: 'v' } },
  // 2026-09-04 (the user): "a more-than-ultra-light, basically a suspended
  // cabin, bare metal tubes, and the engine mounted on top of the wing.
  // Maybe even a swept wing. I'm thinking of the Whittaker MW5/6" — an
  // assembly of wing + rod + engine with a suspended nacelle: the open
  // frame (no covering, the truss in the wind), a strut-braced high wing
  // with a little sweep, the two-stroke on a pylon over the centre section
  // pushing, a rod boom, a trike.
  { key: 'mw5', kind: 'recreation', name: 'Whittaker-alike', note: 'open-frame nacelle, engine ' +
      'over a swept high wing, rod boom',
    sel: { class: 'ul1', role: 'trainer', seatLayout: 0, paxCount: 0,
           canopy: 'screen', mirror: 0, intCons: 1, covering: 'open',
           boomStyle: 1, section: 0,
           wgPos: 0, wgBrace: 0, wgTip: 0, wgFlapType: 0,
           // PERF STUDY chantier 0 (2026-09-15): the MW5's engine is the
           // 503 (a row since G195), not the 582 the card flew
           engFamily: 'inline', engModel: 'rotax 503', engMount: 'wingTop',
           gearLayout: 'trike', suspension: 'spring', s1Fair: 0,
           finArch: 'straight', empennage: 'conv', scheme: 'bare' },
    // (the sweep is the tip's own station since G140 — wgTipX walks the tip aft)
    // THE PYLON AT 0.15 m (2026-09-06, the flight-test pass): the 582 on a
    // 0.32 m pylon over a high wing pushes the nose DOWN, and a tricycle
    // rolls on a fixed elevator (41_test_pilot ROLL: rotateTD is the
    // taildragger's alone) until the wing floats it off — measured 76 s and
    // 35 m/s on three wheels against the sheet's 123 m run; the same 582 on
    // the ultralight's nose lifts at 12 s. At 0.15 m the roll is 32 s, at
    // 0.05 m 27 s; the engine stays over the wing. The rest is the trike's
    // rotation, which is the pilot's and is flagged, not the card's.
    // PERF STUDY chantier 0: the MW5's wing is sailcloth over aluminium
    // tubes - the wing's own construction row (2 = steel tube + fabric,
    // cover 0.42 kg/m2), not the ply D-box the wood default billed (0.80)
    over: { cage: Object.assign({}, PLAN_RECT, { wgTipX: 0.30, engPylonH: 0.15,
                                                  wgCons: 2 }),
            // day VFR, no battery: the trainer role seeds 'basic' over the
            // class's 'minimal', and a 503 microlight has neither starter
            // nor alternator (17 kg of electrics on a 160 kg aeroplane)
            spec: { systems: { fit: 'minimal' } } } },
  // ...and "the Archaeopteryx is probably one of the strangest designs out
  // there. Rod almost directly on the high wing, a suspended cabin with aero
  // nose, and an electric engine in pusher config, at the bottom" — the pod
  // keeps its skin and its full canopy, the aero nose follows from the
  // mount, the rod rides high on the bulkhead and the electric pusher hangs
  // LOW on the bulkhead's back (engY down).
  // THE PROPORTIONS, TO THE MAKER'S THREE-VIEW (2026-11-10, the user: "get the proportions all right on the
  // archaeopteryx existing card, so I have a reasonable starting point"): the 'Class 2 Hang Glider, 2005' drawing,
  // traced and matched with tools/ref_match/blueprint.py (refs/archaeopteryx_bp.json; REF_MATCH.md section 12). The
  // wing (cantilever, 13.4 m to the winglets' tops, the trailing edge straight and the taper on the leading edge - a
  // crank for the drawing's curve -, winglets; LE 1.08 m behind the nose), the rod (0.22 m, at the wing, to the aft
  // bulkhead) and the tail (the stab 2.66 m on the rod at the fin's foot, the fin's outline by fit_tail.js, no dorsal)
  // are the drawing's: IoU plan 0.90, front 0.55. The cabin is the Chinook's (below): the user shapes it from here.
  // The aft bulkhead about mid-chord (the user: "you don't see it really well on your drawing, but it's sitting at the
  // middle of the wing"). Left as it was: the E-811 and its fuel (the study's chantier, futureDesigns/archaeopteryx/
  // STUDY.md). The gear: one sunk bicycle wheel, a faired nose skid and wingtip skids (CONFIG_STUDY.md stage 1); the rod
  // in the wing's hub (stage 2). Not flown since (stage 4 rebuilds and flies it).
  { key: 'archaeopteryx', kind: 'recreation', name: 'Archaeopteryx-alike', note: 'suspended pod, ' +
      'rod on the wing, electric pusher low on the bulkhead',
    sel: { class: 'ul1', role: 'glider', seatLayout: 0, paxCount: 0,
           // (WEIGHT STUDY L4: the soft shell - poles + ripstop, GEN_MATERIALS.softShell; the mast, the keel tubes and
           // the hub's box hard (carbon), the rod named carbon below: the pod 25.0 -> 4.5 kg)
           canopy: 'screen', mirror: 0, intCons: 6, covering: 'skin',
           boomStyle: 1, section: 3,
           wgPos: 0, wgBrace: 1, wgTip: 5, wgFlapType: 1,
           // (L7 OF THE WEIGHT PATH, 12 Nov: the real drive - the e-PPG 12 kW direct drive, 7 kg, the real one's ~10.5 kW;
           // it was the Velis's 57.6 kW, 30 kg E-811. GLIDERS WS-524, 23 Dec: THE REAL ONE - 00_registry ruppert_e105, 10.5 kW,
           // its manual's 370 N at 75 km/h flown by the pitch row's 'maker' (spec.prop.pitch below))
           engFamily: 'electric', engModel: 'Ruppert 10.5 kW', engMount: 'pusher',
           gearLayout: 'mono', suspension: 'spring', s1Fair: 0,
           finArch: 'tall', empennage: 'conv', scheme: 'trim', base: 0xefe6cf, trim: 0xc96f2a },
    over: { cage: { rodY: 0.8129, rodD: 0.27, boomLen: 4.326,
                    // THE REPROJECTION (12 Nov, the user: "time for a reprojection on the blueprints ... the rod's diameter
                    // is a little high ... get the waist up ... our cabin is not long enough ... the angle of the cabin is
                    // much more than ours ... ensure that we have the pillar where it should be ... really at the back of the
                    // wing"; tools/ref_match/blueprint.py on refs/archaeopteryx_bp, our parts drawn over the drawing): the rod
                    // 0.20 m (rodD 0.30 -> 0.27; rodY the hump's refit); the waist up (waistY -0.4 -> -0.2: the side window's
                    // sill 0.38 m over the keel, the drawing's ~0.35); more nose and a longer windscreen run (noseLen 0.38 ->
                    // 0.61, wsRun 1.28 -> 1.75: the window's front edge from 0.61 m aft of the nose at its sill to 1.71 at
                    // the wing, the drawing's 0.57 / 1.72 - 31 deg, it was 42); the cabin's aft frame at 2.07 m (pilotLen
                    // 0.52; the drawing's window ends at 2.07); the wing put back on the drawing (wgDx 0.5: LE 1.08, TE 2.26);
                    // the mast at the back of the wing (hangAt 0.86: 2.00 - 2.21 m), the cabin's aft frame on it; the aft
                    // section to 2.97 m (aeroAftLen 1.0; the drawing's aft face 3.0), the shaft 0.41 (the prop just past its
                    // tip); the tail where it was (boomLen 4.46). IoU side 0.805 -> 0.831, plan 0.902 -> 0.908, the length
                    // 6.01 as the drawing's. THE CG goes aft with the cabin: 73 % of the root chord, the static margin -14 %
                    // - the masses' chantier (stage 4: the 54 kg, the battery beside the pilot) brings it forward
                    // THE HUB (the study's stage 2, 11 Nov): the rod slots into the wing's centre section, the top skin
                    // raised over it in a Gaussian hump, the rod's crown at the wing's highest point - rodY is the hump's
                    // own fit on this wing (_cage_wing.js hubHump), a ring with screws where the rod leaves the TE
                    rodHub: 1,
                    // THE FOOT-LAUNCH D-TUBE WING (12 Nov, the user: "I'm definitely okay to change the wing of the
                    // Archaeopteryx, but I want to keep track of the path"; WEIGHT_STUDY.md THE PATH): the Wing structure
                    // tile's 9th option - the wing 47.9 -> 34.7 kg, the empty 169.1 -> 155.0 kg, certified (built for 250 kg)
                    wgCons: 8,
                    // (WEIGHT STUDY L4: the rod's own row named - carbon, as it was - so the soft shell is the pod's alone)
                    rodMat: 1,
                    // (WEIGHT STUDY, the user 13 Nov: no dashboard - the three gauges in glider size, 57 mm, on a small pod)
                    intDash: 0, instPod: 1,
                    // (A0 for the user, 13 Nov: the tow hook, the Archaeopteryx first - a CG release ahead of the wheel: the
                    //  auto-tow behind the car and the winch)
                    // GLIDERS (WS-524, the user 22 Dec: 'the hook point of the archeopteryx does not match its real one at all'):
                    // the real one is a NOSE release - the maker, ruppert-composite.ch/en/ 'Launching': an aviation-certified
                    // nose release coupling (the Flughandbuch v2.2's station is not public). The car tow and the winch pull
                    // there now (tow.js / winch.js: the build's own release first)
                    towHook: 1,
                    // (GLIDERS WS-524: its line force, the maker's - 80 daN, the ideal pull of its car tow and winch; the weak link
                    //  GEN_RULES.towLine.weakK x it)
                    towLine: 80,
                    // (GLIDERS WS-524: the maker's quick-release auxiliary wheel under the nose skid - its take-off on grass)
                    s2LaunchWheel: 1,
                    // THE DRIVE (the user, 10-11 Nov: the engine "right in the back of the pilot at the bottom", on the aft
                    // bulkhead - "the pillar is where the aft bulkhead is where the engine is"): the pusher on the
                    // bulkhead, no cowl; a shaft aft (cw_noseOff) to the small prop just past the aft pod's tip, its
                    // disc 0.24 m off the ground and ~0.19 m under the rod (engY)
                    cw_propD: 0.95, cowlOn: 0,     // (engY, cw_noseOff: A SMALL ENGINE, below)
                    // THE DRIVE PARED DOWN (12 Nov, the user: "limit the engine mount to the minimum ... the nose cone
                    // slimmer, the prop blades with a lower chord and the whole assembly in carbon fiber, including the
                    // shaft"): the mount at the engine bench's least (stand-off 0.4 of the case, tubes x0.5, no diagonals);
                    // the cone 6 cm in radius (10.1), the blades 0.10 / 0.035 m of chord (0.165 / 0.05); blades, cone and
                    // shaft carbon / epoxy (the cone and its shaft are one part, worn as the blades: spinMat 0)
                    eng_mountGap: 0.4, eng_mountR: 0.5, eng_mountX: 0,
                    // ...AND NO MOUNT AT ALL (12 Nov, the user: "on the real thing it really bolts into it, so we don't even
                    // have the support there"): the engine bolted on the mast's back face; the thrust line midway between
                    // the ground and the rod's underside (engY -0.38 -> -0.318: 0.60 m either way), so a bigger prop
                    // ("a slightly bigger propeller"): 0.75 -> 0.95 m, 12 cm clear of the rod and of the ground
                    eng_mount: 0,
                    cw_material: 3, spinMat: 0,     // (the cone and the chords: A SMALL ENGINE, below)
                    // A SMALL ENGINE, A SMALL PROP (12 Nov, the user: "the rod is much smaller. The nose cone is much smaller,
                    // it's actually not even a cone ... the chord of the blades is even smaller. This is really a small
                    // engine ... adapt the length so that there is no clipping ... move it up a notch ... Make all the nose
                    // cones and the blades and everything thinner"): the cone at the row's least and short and round - a
                    // hub, not a cone (cw_spinR 0.04, cw_spinLen 0.25 -> 0.07, cw_spinRound 1) - and the shaft it grows
                    // back to the engine with it (its radius is a third of the cone's: 20 -> 14 mm); the blades narrower and
                    // thinner (chord 0.07 / 0.03, t/c 0.12 / 0.06, the shank 45 -> 20 mm, the cuff 0.10); the thrust line
                    // up a notch (engY -0.343 -> -0.29, ~4 cm); the shaft 0.41 -> 0.50 m so the blades, now further
                    // forward on the short hub, clear the aft pod's tip (0.46 still cut it: the join's own check)
                    engY: -0.29, cw_noseOff: 0.58, cw_spinR: 0.04, cw_spinLen: 0.07, cw_spinRound: 1, cw_bladeStation: 0.45,
                    cw_rootChord: 0.07, cw_tipChord: 0.03, cw_thickRoot: 0.12, cw_thickTip: 0.06, cw_shankR: 0.02, cw_cuff: 0.1,
                    // THE AFT POD: THE AERO AFT OVER THE PUSHER (11 Nov, the user: "try again with the aero aft instead of
                    // the cowl ... the real thing is straight tapers; the cowl looks odd and bulby"). aeroAftOver is a row
                    // of this branch (_cage_gen.js, _cage_cowl.js): the aero aft drawn over a pusher's bulkhead, the engine
                    // staying on it; a page without the row draws no aft pod. The blade, 0.89 m (to ~2.99 m behind the
                    // nose; the plans' aft face 2.95), continuous skin from the pillar (no gap): its width tapers straight
                    // to a 4 cm edge (aeroAftTip 0.85 - 0.5 bows in, 1.0 sags), its tip 0.75 of the height raised to the rod
                    // (aeroAftDroop -0.2): the bottom line climbs 0.25 m to the tip, near straight (the fin shape climbs
                    // dead straight, but from the pillar and 0.5 m: too steep)
                    aeroAftOver: 1, aeroAftOn: 1, aeroAftShape: 1, aeroAftLen: 1.0, aeroAftTip: 0.85, aeroAftEdge: 0.75,
                    aeroAftDroop: -0.2,
                    // THE HANGING NACELLE (the study's stage 3; the user's photo of the real one, 11 Nov: the cabin, then the
                    // aft section with "the pillar and the wheel ... at the back of the cabin pillar"): one mast from the hub
                    // down to the keel inside the aft section, at 0.85 of the root chord (its middle ~1.79 m behind the nose,
                    // about the CG; 0.30 of the chord, 0.36 m), the wheel hung from its foot, the pusher on its back face.
                    // The cabin slides free of it: pulled 0.30 m forward (pilotLen 1.05 -> 0.75, the rod as much longer,
                    // boomLen 4.63 -> 4.93, the aft section 1.2 -> 1.5 so its tip stays where it was)
                    // (12 Nov, the user: "make the main pillar 40% less wide": 0.30 -> 0.18 of the chord, 0.21 m)
                    // (SUPERSEDED by THE REPROJECTION above: the mast at the back of the wing, as drawn - what follows was the
                    // first placement) ON THE CG (12 Nov, the user: "compute the CG already and put the pillar just on the CG ... to get the
                    // engine a little further forward"): the mast's middle on the loaded CG (genShakedown, 1.38 m behind the
                    // nose, 0.50 of the root chord; it was 1.79) - the cabin brought forward with it to its least, the
                    // Chinook's own (pilotLen 0.42), the rod as much longer (boomLen 5.26), the aft section 1.33 m (its
                    // tip 7 cm ahead of the prop); the cabin's aft pillar bolts onto the mast's front (its depth of
                    // overlap). The static margin -4 % -> +11 %. The wheel 6 cm aft of the mast's middle (s1AxZ, under its
                    // chord): at the CG exactly it rocked back onto the tail post; 6 cm aft it parks on the nose skid
                    // the keel as the real one's (12 Nov, the user: "it's actually 2 of them and the pilot fits between, mounted
                    // at the level of the bottom of the pilot window"): twin carbon tubes at the sill, nose to mast
                    hangKeels: 2,
                    hangOn: 1, hangAt: 0.80, hangLen: 0.18,
                    // THE WING 20 cm AFT (8 Dec, the user via A0, asks/TOW-archaeopteryx-margin.md option A: wgDx 0.50 -> 0.30): the
                    // CG sat behind the neutral point (static margin -8.4 %), so GATE TOW's glider circuit was never flown round;
                    // at 0.30 the margin is +4.7 % (CG 1.324, MAC LE 0.825), no weight added. The wing sits 20 cm off the drawing
                    // (LE 1.28 at the root); the mast rides the root chord (hangAt), so it follows the wing. THE MAST RE-FITTED UNDER IT
                    // (9 Dec, GATE ULTRALIGHT C): at hangAt 0.86 the mast met the pod 20 cm aft of where it stood (1.74-1.96 m) and a drop
                    // at the limit sink (0.22 m) broke 4 of the pod's soft-shell members over its opening (master 0); at 0.80 (1.67-1.88 m)
                    // none break (0.75 and 0.69 none too), the mast still at the back of the wing (71-89 % of the root chord).
                    // the wing: LE 1.08 / TE 2.30 behind the nose at the root, chord 1.19 -> 1.09 at the crank -> 0.56
                    wgSpan: 13.0, wgChord: 1.19, wgCrankAt: 0.48, wgCrankChord: 1.09, wgCrankX: 0.08,
                    wgChordTip: 0.56, wgTipX: 0.52, wgDihedral: 1, wgDihedralOut: 1, wgDx: 0.3,
                    // THE CABIN IS THE CHINOOK'S (the user, 10 Nov: "take the setting of the Birdman Chinook for the
                    // cabin only ... the architecture, and in particular the very low waistline ... a pax out; you
                    // are not allowed to modify how it looks, you are just allowed to scale it"): the shape rows of
                    // builds/chinook_2026-09-21_corrected.json verbatim (its planeScale is this card's 0.745 and its
                    // pod is this one's size, 0.72 x 1.14 m: no scaling), the pax bay off (sel paxCount 0); the
                    // covering and the material stay this card's.
                    halfW: 0.48, roofHalfW: 0.195, keelY: -0.576, floorY: -0.446, ceilInset: 0.2, waistY: -0.2,
                    bandH: 0.052, ringPullIn: 0, wsRun: 1.75, wsBaseBow: 0.48, wsCeilBow: 0.115, wsBaseLift: 0,
                    noseLen: 0.61, noseW: 0.8, noseH: 0.06, noseCrown: 0, noseDroop: 0.15,
                    topRound: 0, topAngCeil: 52, crSill: 3, crCeil: 3, crFrontCap: 0.65, crKeel: 3, crSillNose: 3,
                    cowlLoops: 2,
                    // no taper section (11 Nov, the user: "remove the taper section"): the rod straight off the aft pillar
                    taperOn: 0,
                    // doorless, as the Chinook (11 Nov, the user: "the window joint is drawing wrong, as a staircase
                    // across the window" - the door's front edge, cut along the lattice where it crossed the long
                    // raked windscreen run)
                    doorOn: 0,
                    // THE STANCE (11 Nov, the user: "the main wheels on the back pillar as far back as you can, and the
                    // front wheel almost at the tip ... as little as you can ... if not, we just push the back pillar
                    // back a little bit until it stands"): the mains on the aft pillar, the nose wheel 0.2 m behind the
                    // tip, both at the row's 0.05 m minimum; the pillar pushed 0.47 m aft (pilotLen 0.42 -> 1.05) with
                    // the wing and the tail held where they were (boomLen). THEN (the
                    // user: "it really looks toyish"): the wheels a little bigger (0.13 / 0.10 m), the mains' anchor
                    // on the pillar kept and the wheels 0.2 m aft of it, the legs as short as the pod floor allows
                    // (0.15 m clear; a 45-deg leg from that anchor would put the axle above the floor): ~19 deg from
                    // vertical, level. Measured: the mains 2.23 m behind the nose, the CG empty 1.93, loaded 1.77
                    // ...AND WITH THE ENGINE ON THE BULKHEAD the mains 0.2 m further back: 0.40 m aft of the anchor (the
                    // user's 45 deg max), angled legs
                    // THE SECTION STRAIGHT TO THE PILLAR (11 Nov, the user: "a little thing that is going downwards just
                    // aft of the cabin ... the section should remain straight"): with no taper section the aft rows act
                    // at the pillar, and the original card's aftKeelY (-0.765) / aftRoofY (0.78) stood off the Chinook
                    // cabin's keelY / roofY - the last ring dipped 4 cm. Equal now
                    aftKeelY: -0.576, aftRoofY: 0.815,
                    // THE CABIN 10 CM LESS DEEP (12 Nov, the user: "our cabin is still a little too high, let's chop off 10
                    // cm out of it, to match the drawing"): its bottom up 0.10 m (keelY, floorY, aftKeelY and the windscreen
                    // frame's bottom frWinBotY up 0.134), the nose a touch more droop (noseDroop 0.08 -> 0.15: its tip on the
                    // drawing's), the wing, the rod and the window's sill where the drawing has them; the bottom now on the
                    // drawing's from 0.75 to 2.25 m (side IoU 0.832 -> 0.847). The wheel and the skid rise with it
                    frWinBotY: -0.538,
                    // ...THEN ON ONE WHEEL (the study's stage 1, 11 Nov, the user's photo of the real one: "for gliders,
                    // we need to allow super light wheels ... sunk wheels"): the Undercarriage tile's Monowheel - the main
                    // on the centreline under the mast (below), a bicycle wheel (whProfile 3, 0.20 m) half sunk
                    // through a square cut in the skin (s1Sink), the nose unit a skid 0.45 m behind the nose faired as the
                    // nose grown down (s2Fair) - its shoe level with the wheel's contact (12 Nov, the user: "the skid so
                    // it's at the same level as the wheel": s2_twLegDrop 0.09 -> 0, within 7 mm), a skid under each wingtip
                    // (wgTipSkid)
                    pilotLen: 0.52, s1Z: 1.13, s1X: 0, s1AxZ: -0.06, s1R: 0.2, s1Drop: 0.05, s1Root: 1, s1Sink: 0.45, s1Ul: 1,   /* (WEIGHT STUDY L6: the ultralight monowheel) */
                    whProfile: 3,
                    s2Leg: 3, s2Nose: 1, s2Z: 0.45, s2Steer: 4, s2Fair: 1, s2R: 0.10, s2Drop: 0.05, s2_twLegDrop: 0.055,
                    wgTipSkid: 1,
                    // the tail: the stab's size and station, the fin's outline (fit_tail.js), no dorsal fillet
                    stSpan: 0.98, stChord: 0.44, stChordTip: 1.35, stZ: 0.262,
                    finDorsal: 0, finDorsalTube: 0,
                    finHeight: 1.25, finChord: 1.05, finChordTip: 0.7, finSweep: 0, finHinge: 0.29,
                    finTipZ: 0, finTipY: -0.3, finAftZ: -0.12, finAftY: -0.275, finBaseZ: 0, finBaseY: 0.2,
                    // THE CONTROL SURFACES ON THE DRAWING (12 Nov, the user: "the fin-rudder proportion is still a little
                    // off, and the length of the beam too, as I assume it stop at the rudder leading edge ... the rudder to
                    // go below, covering the boom's height ... matching the control surfaces is not [optional]"): the rod
                    // ends on the hinge (boomLen 4.46 -> 4.326, its end 5.57 m from the nose, the drawing's 5.57), the fin
                    // slid aft on it (finZ, the fin's station row - master's DRAFTING TABLE; this branch's finShiftZ merged into it) with its leading edge upright (finSweep 0: 5.24 vs 5.25), the
                    // hinge vertical (finHinge 0.29, finAftZ: 5.57 / 5.57), the trailing edge 5.99 / 5.92 (drawing 6.00 /
                    // 5.94), the rudder down over the rod's height (finRudBelow, the new row: its foot 0.21 m under the
                    // rod's top, the drawing's 0.20); the stab unswept (stSweep 0) at the drawing's station (stZ, stTipZ,
                    // stChordTip), then on the PLAN (the user: "also fix the stab shape pls, so it matches well"): the root chord
                    // 0.47 -> 0.44 and the stab swept 2 deg forward so the trailing edge comes forward to the tip as drawn -
                    // LE 4.93 -> 5.06 (drawing 4.93 -> 5.07), TE 5.54 -> 5.53 (5.55 -> 5.53), the elevator 0.10 m deep (stHinge)
                    // the rudder's foot raked up to its trailing edge as drawn, a crisp corner (finBaseY 0.05 -> 0.2,
                    // finSharpBase), within a pixel of the drawing's diagonal
                    finZ: -0.134, finRudBelow: 1, stSweep: -2, stTipZ: -0.12, stHinge: 0.15, finSharpBase: 3,
                    // THE PILOT LAID BACK, THE BELLY FLATTER, THE WING'S SURFACES, NO LIGHTS (12 Nov, the user: "the bottom of
                    // our fuselage is still too rounded ... the pilot barely fits ... You may choose another one, like a
                    // sports recline ... a much bigger recline ... put the feet much further forward ... into the nose";
                    // "the flaps, which are, I think, acting as aero brakes ... from the center section to half of the
                    // wing ... the rest is for the ailerons"; "You can remove the lights in the wings. That thing probably
                    // has no electrics"): the belly flatter (botRound 1 -> 0.3); the aerobatic recline seat (seatType 7)
                    // laid back 42 deg on the floor (seatRake, seatH 0), slid forward (seatZ 0.205 -> 0.32) with the
                    // pedals 1.0 m off its back (pedalZ, pedalH 0.25): the feet in the nose, the head clear of the roof.
                    // Past ~1.3 m from the cockpit's aft ring the nose's floor falls away and the feet stand through the
                    // skin, so that is where they stop. Plain flaps from the centre section to mid-span (wgFlapType 1 - the
                    // garage has no airbrake flap: a GARAGE GAP, REF_MATCH section 7), the ailerons the rest (0.54 / 0.55 meet);
                    // the lights off (lightOn 0); the windows' joint thin (rimW 0.012 -> 0.008: under ~6 mm the bead draws dotted)
                    botRound: 0.3, seatType: 11, seatRake: 42, seatTilt: 3, seatH: 0, seatZ: 0.32, pedalZ: 1.0, pedalH: 0.25,
                    // L3 OF THE WEIGHT PATH - THE FIXED ITEMS (12 Nov, the user: "we have already very light seats ... the
                    // controls ... should be fitted in the tubes ... no central levers. There should be no dashboard ...
                    // an even lighter glazing option, like soft glazing"; WEIGHT_STUDY.md THE PATH): the reclined tub
                    // (seatType 11, 3.0 kg, the aerobatic recline's 6.0), the soft film glazing (glazeMat 3, 0.7 kg/m2),
                    // the light control runs (ctlRuns 1: push-pull carbon rods and Dyneema, 0.15 kg/m of reach), the stick
                    // at the side, on the right keel tube (ctlStick 2, stickX 0.1 inboard: at its default the side
                    // stick's console stood through this narrow pod's skin) and three instruments (spec.systems.items:
                    // airspeed, altimeter, vario). The DASHBOARD STAYS (0.2 kg): without it the instruments float in the
                    // air - a GARAGE GAP, an instrument mount with no dashboard (the real one's varios on the shoulders)
                    glazeMat: 3, ctlRuns: 1, ctlStick: 2, stickX: 0.1,   // (and seatType 11, above)
                    wgFlapType: 1, wgFlapSpan: 0.54, wgAilOn: 1, wgAilSpan: 0.55, lightOn: 0, rimW: 0.008,
                    // THE TWO AFT WINDOWS (12 Nov, the user with a photo of the real aeroplane: "draw these 2 little windows
                    // at the back, with their subtleties (the bottom one has an angle)"): two drawn windows (4b) side by side
                    // on the aft section under the rod, between the pilot's window and the engine's face - the upper a
                    // free quad (its corners placed in the side view, so they land as drawn on the tapering skin), the
                    // lower the same with the new fifth corner (win2Q5On, THE KINK): its bottom edge level aft, then
                    // rising forward from 65 % of its length as on the photo; the proportions read off the photo
                    paxWinN: 1, paxWinShape: 2, paxWinZ: 1.56, paxWinPitch: 0.5, paxWinY: 0.52, paxWinW: 1.06, paxWinH: 0.26,
                    paxWinR: 0.02, paxWinQ1Z: 2.089, paxWinQ1Y: 0.647, paxWinQ2Z: 1.033, paxWinQ2Y: 0.647,
                    paxWinQ3Z: 1.033, paxWinQ3Y: 0.392, paxWinQ4Z: 2.089, paxWinQ4Y: 0.392,
                    // (the merge with master's fifth corner, FIT-PROCEDURE: master's Q5 sits between Q4 and Q1, so the
                    // same pentagon is written round from its top-aft corner - Q1 top-aft, Q2 bottom-aft, Q3 the kink,
                    // Q4 bottom-fwd, Q5 top-fwd: the outline and its winding unchanged)
                    win2N: 1, win2Shape: 2, win2Z: 1.56, win2Pitch: 0.5, win2Y: 0.24, win2W: 1.08, win2H: 0.23, win2R: 0.02,
                    win2Q1Z: 1.021, win2Q1Y: 0.345, win2Q2Z: 1.021, win2Q2Y: 0.125, win2Q3Z: 1.398, win2Q3Y: 0.116,
                    win2Q4Z: 2.102, win2Q4Y: 0.212, win2Q5On: 1, win2Q5Z: 2.102, win2Q5Y: 0.345,
                    finMidY: 0, finUY: -0.4, finLEZ: -0.65, finLEY: -0.09, finShoulderZ: 0,
                    finShoulderY: 0, finTopY: 0, finTERoot: -0.055, finTEU: -0.075, finTEMid: 0.01,
                    finSharpShoulder: 0, finSharpTip: 3, finSharpLE: 3, finSharpAft: 3,
                    // THE FIN SQUARED (12 Nov, the user, drawing it in red: "fix the inelegant shape up top of the fin. Make
                    // everything perfectly straight over there"): the shoulder straight under the tip on the mid row
                    // (finShoulderZ / Y 0, finTipZ 0, finMidY 0), the top flat (finTopY 0), its corners crisp - the leading
                    // edge straight within 2 mm from the root to the tip, the trim's line level across fin and rudder
                    },
            // THE LIVERY (12 Nov, the user: "do a little nice livery"; then "keep it white ... I can't really judge the
            // volumes ... get rid of the livery. You may keep the registration"): the real aeroplane's gloss white
            // overall, no cheat line, the registration in navy low on the nose's flank, clear of
            // the windows' and the cheat line's lines (on the fin it fought the hinge: 12 Nov, the user: "messy where it is")
            // L7 OF THE WEIGHT PATH (12 Nov, the user: "Let's go next weight level. You might also save on engine mount"):
            // the e-PPG 12 kW (sel) on a 2 kWh NMC pack under the floor (the real one's ~2 kWh; the nose bay holds 1.2),
            // no fuel - the card's avgas nose tank under an electric motor was a stage-1 leftover; the shaft 0.50 ->
            // 0.58 m (the shorter case brought the blades into the aft pod). And the motor BOLTED ON THE MAST in the frame
            // (61_gen_frame: a hanging nacelle's pusher ties to the mast's back face, no 4130 bearers billed: -3.6 kg)
            spec: { fuel: { litres: 0 }, prop: { pitch: 'maker' },   // (GLIDERS WS-524: the maker's curve, the drive's manual)
                    // THE PACKS WHERE THE REAL ONES ARE (15 Nov, the user: "at the level of the thighs of the pilot"; then
                    // the photos: TWO packs standing on the cabin's side walls, left and right of the pilot's legs, below the
                    // sill, forward of the seat). It had no station (L7: 'under the floor', settled by the bay at 1.18 m, 0.13 m
                    // AFT of the seat); now the cabin bay, one 1 kWh pack a side at 0.85 m aft of the datum (the photo's
                    // box: ~0.71-1.14 m against the nose and the wheel, ~0.3 m ahead of the hip), mid-wall (lv 0.35: floor
                    // to sill). A real figure, not a re-tune
                    energy: { kind: 'battery', cell: 'nmc', vessels: [{ bay: 'cabin', capacity: 1, along: 0.85, lv: 0.35 },
                                                                      { bay: 'cabin', capacity: 1, along: 0.85, lv: 0.35 }] },
                    // THE NOSE WATER TANK (the user, 15 Nov: "add 5 kg weight ballast in nose", then "remove the ballast
                    // option and replace with the tanks, including for the archaeopteryx"): 5 L of water in the very nose,
                    // full - standing for the rescue parachute and the kit stowed there, which nothing else bills - and
                    // the pilot can dump it (GEN_RULES.water: the outlet straight down, the valve, the shower). The nose bay
                    // (this pod's datum, x 0, is the panel's ring; the nose cone runs to -0.43): a long slim cylinder
                    // 0.52 x 0.115 x 0.12 m centred 0.06 m ahead of it - the pod's nose is tight, the layer reads it 1 mm
                    // into the nose's shoulder (a cubic 5 L tank 17-47 mm; a slimmer one fits and holds 4 L)
                    water: { vessels: [{ bay: 'nose', capacity: 5, fill: 1, along: -0.06, lv: 0.3, form: 'cyl', dims: { L: 0.52, W: 0.115, H: 0.12 } }] },
                    systems: { fit: 'minimal', items: ['asi', 'alt', 'vsi'] },   // (L3: airspeed, altimeter, vario)
                    // (WEIGHT STUDY: white from the gelcoat and the cloth - no paint, 5.1 -> 0 kg; the registration is vinyl)
                    paint: { job: 'self', sweep: 0, base: 0xf3f4f1, trim: 0x17325e },
                    finish: { decals: {
                      regTarget: 0, regMode: 0, regL: 0.95, regC: -0.30, regH: 0.12 },
                      sections: { ...BODY_PAINT(0xf3f4f1), wingSkin: { tint: 0xf3f4f1 }, finSkin: { tint: 0xf3f4f1 },
                                  stabSkin: { tint: 0xf3f4f1 }, boomTube: { tint: 0xf3f4f1 }, boomSkin: { tint: 0xf3f4f1 } } },
                    meta: { reg: 'HB-WXA' } } } },
  // THE LS4-ALIKE (the user 13-15 Nov: the LS4 from the motorglider - the sailplane preset's pod, engineless, the
  // LS4's wing and tail fitted to the factory sheet 1U-87 and the 0-4 m three-view (tools/ref_match/refs/ls4/), the
  // retracting ultralight monowheel, the wingtip skids, the clear canopy; then: the wing at 15 % (the LS4's thin-section
  // Wortmann mod., the FX 67-K-150's thickness), 170 L of water in the wings (2 x 85 L, the LS4-a / -b's bags) dumped by
  // 20 mm outlets in ~3.4 min, the CG tow release, the sailplane category (+5.3 g, CS-22), Schempp-Hirth airbrakes
  // (0.30-0.46 of the semispan, 0.2 c plates). The card is the motorglider's tiles and the rows the build
  // builds/ls4_2026-11-13.json differs by (the fit's own record: born_ls4.js + prototype_cage.json + the later rows).
  // Open: the mass (204 kg empty against the LS4-b's 238), the drag (L/D ~17 here: the drag study)
  { key: 'ls4', kind: 'recreation', name: 'LS4-alike', note: 'Standard Class sailplane, 15 m, ' +
      'water ballast, airbrakes, retracting monowheel',
    sel: {class: "sail",role: "glider",seatLayout: 0,paxCount: 0,canopy: "bubble",mirror: 1,intCons: 5,boomStyle: 0,section: 3,wgPos: 1,wgBrace: 1,wgTip: 2,wgFlapType: 0,engFamily: "electric",engModel: "pipistrel E-811",engMount: "nose",gearLayout: "tail",suspension: "spring",s1Fair: 1,empennage: "t",scheme: "trim",base: 15722191,trim: 1784412},
    over: { cage: {
                    planeScale: 0.595, boomLen: 6.14, cabPillarW: 0.085, paxPillarW: 0.115, pillarW: 0.085,
                    halfW: 0.43, roofHalfW: 0.41, roofY: 0.625, keelY: -0.74, ceilInset: 0.2, waistY: -0.05,
                    bandH: 0.084, aftRoofY: 0.47, aftKeelY: -0.635, tailRoofY: 0.18, tailKeelY: 0.08, ringPullIn: 0,
                    apilW: 1.12, noseLen: 0.97, noseW: 0.9, pfW: 1.21, topComp: 1.15, bubble: 0, crFrontCap: 0,
                    crNoseCap: 0, botRound: 0.36, cowlEase: 0.53, cowlBulge: 0.975, noseFinish: 1, aeroNose: 1,
                    aeroLen: 1, aeroDroop: 0, aeroTipW: 0.08, aeroTipH: 0.08, boomMidPinch: 0.75, bubH: 0.9,
                    bubAt: 0.55, canLoops: 3, bubH2: 0.56, bubAt2: 0.18, bubH3: 0.5, bubAt3: 0.78, noseTip: 0.98,
                    aftNoseTip: 0.21, noseJointOn: 0, aftRingWinW: 0.08, aftRingScrW: -0.03, aftRingCowl1W: 0,
                    aftRingCowl2W: 0, aftPilotLen: 0.42, aftWsRun: 0.95, aftNoseLen: 0.75, aftNoseW: 0.98,
                    aftNoseH: 1.2, aftDroop: -0.005, aftNoseCrown: 0.585, aftCowlEase: 0.03, aftCowlBulge: 0.985,
                    aftWsBaseLift: 0.255, aftWsTopOff: 0.081824, aftWsBaseBow: 0.45, aftWsCeilBow: 0.3,
                    aftCowlLoops: 2, aftRingNoseTop: 0.285, aftRingNoseBot: -0.14, frNoseTopY: -0.39999999999999997,
                    frWinBotY: -0.68329950868154, frPostWaistW: 0.545, frPostBotW: 0.545, frCabWaistW: 0.545,
                    frCabBotW: 0.545, rimW: 0.01, doorSill: 0.094, dashHood: 1, canClear: 1,
                    stY: -0.06, stZ: 0.25, stSpan: 1.027, stChord: 0.59, finVentralOn: 0, finFillet: 0.04,
                    finDorsal: 0, finTipZ: 0.25, finTipY: -0.3, finAftZ: 0, finAftY: -0.3, finBaseZ: 0, finBaseY: 0,
                    finMidY: -0.2, finUY: 0, finLEZ: -0.1, finShoulderZ: 0.15, finSharpBase: 3, finSharpLE: 3,
                    finHeight: 0.98, finChord: 1.12, finChordTip: 0.8, finSweep: 4, wgSpan: 15, wgChord: 0.9,
                    wgChordTip: 0.36, wgTipX: 0.09, wgCrankChord: 0.72, wgCrankX: 0.05, wgWashout: 2.1, wgThick: 15,
                    wgTipSkid: 1, wgTipSkidH: 0.06, wgSparCap: 2, wgLaminar: 1, wgFillet: 0.08, tailDrawn: 1,   /* GLIDERS WS-558 (A0 23 Dec): the FX-class laminar section and the moulded wing-root fairing (the existing fillet row, a full one) - the LS4 flew ~22:1 where the type does ~40 */   /* GLIDERS WS-524 (Deform 22 Dec): the root spar caps to CS-22 +5.3 g x 1.5 (the row is x the class rule, set by the destroy bench), the T-tail on its fin (the drawn tail) */ wgCrankAt: 0.6, wgDx: -1.04, wgCons: 6, engOn: 0, cowlOn: 0,
                    s1Z: 0.6, s1X: 0, s1R: 0.155, s1Drop: 0.05, s1Fair: 0, s2Drop: 0.05, s2Fair: 0, whProfile: 3,
                    s2_twSpringLen: 0.12, s2_twSpringDrop: 0.02, s2_twLegDrop: 0, gearRetract: 1, gearRetT: 3,
                    gearRetAct: 2, gearFold: 0, gearFoldNose: 0, gearRetFrac: 1, gearWellCut: 0, gearDoors: 2,
                    gearLegDoor: 1, gearNacFit: 1, gearNacPod: 0, gearShort: 0, gearShortNose: 0, gearKneeDoor: 0,
                    gm1Ax: 0, gm1Ang: 90, gm2Ax: 1, gm2Ang: 0, gmTwist: 0, gn1Ax: 1, gn1Ang: 90, gn2Ax: 0, gn2Ang: 0,
                    gnTwist: 0, seatType: 11, seatH: 0, seatGap: 0.285, pedalSpread: 0.09, pilElbows: 0,
                    pilRecline: 6,
                    // THE PILOT LYING BACK (the user 16 Nov: "the pilot is still sitting a little forward. In the
                    // pictures, the head is really at the back of the canopy ... ensure that the pedals and the controls
                    // and all that stuff do not poke through"): the seat 0.44 m aft of the cabin's aft ring (the mirrored
                    // section - nothing holds it in the cabin), its back at 50 deg, the boards 25 mm up off the keel; the
                    // head in the canopy's rear third, 3 cm under the glass; the stick between the knees (aft, its pivot
                    // inside the belly), the feet on the pedals under the panel; no throttle (an engineless glider) and so
                    // the airbrakes' blue handle on the LEFT wall in the left hand; no centre console. Every crew part
                    // inside the skin (the cut and the poke check: scratchpad tools, HANDOVER 16 Nov)
                    seatZ: -0.40, seatRake: 50, floorLift: 0.025, consoleOn: 0, ctlThr: 3,
                    stickZ: -0.15, stickY: 0.02, stickLen: 0.33, pedalZ: 1.03, pedalH: 0.15,
                    // THE INSTRUMENT POD (the user 16 Nov: "The dash in the real plane really protrudes ... maybe 40,
                    // even 50 centimeters ... have this thing go slightly up and bulge a little"; "bring the pedals ...
                    // closer to the feet ... extend his feet a tad more"): the moulded hood 0.42 m further aft (dashBack
                    // 0.10 -> 0.70 cage, its range opened to 1.00), crowned 0.18 m, its face shallow (dashDepth 0.42 ->
                    // 0.12) so the extended legs run under it, the seat 4 cm forward again; no clash of the body with the
                    // pod (the clash check), nothing through the skin. The portable GPS finds no room for its cradle under
                    // the glass: named, not drawn (still billed)
                    dashBack: 0.70, dashCrown: 0.30, dashDepth: 0.12,
                    noseDome: 0.3, s1Sink: 0.5, finZ: -0.25, s1Ul: 0, hgHorn: 0,   /* (WS-558: a 525 kg sailplane's wheel - not the 250 kg ultralight one: its retraction is any monowheel's now) */ hgFamily: 2, towHook: 2, certCat: 2, brkHold: 4,
                    wgBrake: 1, wgBrakeAt: 0.3, wgBrakeLen: 0.16, wgBrakeH: 0.2,
                    },
            // THE KIT (the user 15 Nov: "let's try to bridge the weight gap ... More avionics, heavier batteries? Paint,
            // seat?"): a sailplane's panel - the airspeed, the altimeter, the vario, the compass - a VHF radio, a Mode-S
            // transponder (the competition glider's), a portable GPS in a cradle standing for the flight computer, the
            // glider's batteries (one lead-acid 16 Ah row, ~7 kg: two 12 V 7 Ah gel cells are ~5), a moulded seat pan with
            // its cushion and harness. No paint: the white is the gelcoat, already in the glass row's cover
            spec: { systems: { fit: 'minimal', items: ['asi', 'alt', 'vsi', 'compass'], elec: { battery: 'lead' },
                               avionics: { com: 'compact', xpdr: 'modeS', gps: 'portable' } },
                    outfit: { seats: 'basic' },
                    paint: {job: "self",sweep: 0,base: 15987953,trim: 1520222}, finish: {sections: {body: {tint: 15987953}}},
                    water: {vessels: [{bay: "wingRoot",capacity: 140,fill: 1,outletD: 0.02},{bay: "wingPanel",capacity: 30,fill: 1,outletD: 0.02}]} } } },
  // 2026-09-04 (the user): "We need a twin engine aircraft archetype, maybe
  // a couple of them. I'm thinking a luxury, small tourer, like the Diamond
  // DA62 or the Beechcraft Baron, and a larger plane (maybe our first)".
  // THE LUXURY TWIN: a low cantilever composite wing carrying an IO-360 a
  // side, four seats under a half bubble, a T-tail, spatted trike gear, a
  // 14 m span. Count and placement are one fact — the ENGINES row writes
  // the pair (engMount 3) after the mount row's nose, in row order.
  { key: 'da62', kind: 'recreation', name: 'DA62-alike', note: 'luxury twin: ' +
      'low composite wing, an engine a side, T-tail, four seats',
    sel: { class: 'n23', role: 'touring', seatLayout: 1, paxCount: 3,
           canopy: 'bubble', mirror: 0, intCons: 0, boomStyle: 0, section: 3,
           wgPos: 2, wgBrace: 1, wgTip: 1, wgFlapType: 1,
           engFamily: 'flat', engModel: 'lycoming IO-360', engMount: 'nose',
           engCount: 2, gearLayout: 'trike', suspension: 'oleo', s1Fair: 1,
           finArch: 'swept', empennage: 't', scheme: 'trim', base: 0xefe6cf, trim: 0x1b3a5c },
    over: { cage: Object.assign({}, PLAN_TAPER, { wgSpan: 14.0, wgChord: 1.55,
                                                   wgChordTip: 0.95,
                                                   // the wing 0.10 m aft (G198, the
                                                   // cgFwd half-session): with both
                                                   // engines' mass at their true CG
                                                   // (8.2 cm aft, 6.4 % MAC — the
                                                   // largest shift of any card) the
                                                   // twin was still in TURNBACK at
                                                   // 420 s; at wgDx 0.10 (SM 14.7 %)
                                                   // it completes at 279 s, sink 1.13
                                                   wgDx: 0.10 }),
            spec: { fuel: { litres: 320, tank: 'wing' },            // 86 US gal (the DA62's 76 usable + reserve)
                    finish: { decals: { m1On: 1, m1Pat: 2, m1A: 0x1b3a5c,
                                        m1B: 0xefe6cf, m1D: 0x1b3a5c } } } } },
  // THE LARGER TWIN — the first "larger plane": a strut-braced high wing on
  // a boxy alloy body, four bays, an IO-360 a side at the front spar, fixed
  // trike gear, a conventional tail; the Twin Otter's shape at the size the
  // registry's pistons can lift.
  { key: 'twinBush', kind: 'fiction', name: 'Twin bush hauler', note: 'the ' +
      'first larger aeroplane: high strut wing, an engine a side, four bays',
    sel: { class: 'n23', role: 'cargo', seatLayout: 1, paxCount: 4,
           canopy: 'screen', mirror: 0, intCons: 3, boomStyle: 0, section: 0,
           wgPos: 0, wgBrace: 0, wgTip: 0, wgFlapType: 2,
           engFamily: 'flat', engModel: 'lycoming IO-360', engMount: 'nose',
           engCount: 2, gearLayout: 'trike', suspension: 'oleo', s1Fair: 0,
           finArch: 'broad', empennage: 'conv', scheme: 'trim', base: 0xefe6cf, trim: 0xc96f2a },
    over: { cage: Object.assign({}, PLAN_RECT, { wgSpan: 16.0, wgChord: 1.95,
                                                  wgChordTip: 1.95,
                                                  // G351: the rear fuselage's gauge took 14 kg off
                                                  // the tail and the CG went 5 cm forward (margin
                                                  // 10.5 -> 13.3 %): on approach the elevator sat
                                                  // at 0.25 of its 0.35 holding 4.7 deg, could not
                                                  // climb back to the slope, and the card went
                                                  // around twice for terrain and gave up. Wings
                                                  // 8 cm forward: margin 11.8 %, lands at -25 m.
                                                  // ENGROWS-1 (WS-425, 23 Dec): the engines weigh DRY now
                                                  // (the starter and the alternator are the electrical
                                                  // ledger's) and the user keeps that in the release; the
                                                  // two IO-360s at the front spar took the CG aft and the
                                                  // shakedown's static margin fell to 1.9 % MAC: the card
                                                  // bounced 1 m off its touchdown, went around at 16.6 m/s
                                                  // and rolled over in GOAROUND (GATE ARCHETYPES capsized).
                                                  // The wing 4 cm further forward gives the margin back
                                                  // (2.7 %): it lands and stops at 314 s. At 0.06 it still
                                                  // capsizes; at 0.04 the elevator already holds the flap
                                                  // back to 0.75 on final (its verdict, not a failure).
                                                  wgDx: 0.04 }),
            spec: { finish: { decals: { m1On: 1, m1Pat: 0, m1A: 0xc96f2a,
                                        m1B: 0x1b3a5c, m1D: 0xc96f2a } } } } },
  // TWIN BOOMS (2026-09-04, spec §3): the 337's shape (its rear pusher since
  // ENGINE-CONFIGS-2, below) and a small P-38: two pullers on the booms' own
  // stations.
  // ENGINE-CONFIGS-2 (G3493, 22 Oct): THE REAR PUSHER IS PAID - the Engines row's Push-pull tile (G2790): the nose engine
  // and a second IO-360 pushing behind the cabin, its prop between the booms (boomX 1.25 is the rear disc's radius +
  // 0.31 m), the two turning opposite ways
  // ENGINE-CONFIGS-2 (the user, 25 Oct: "you can rebalance the skymaster"): THE CARD BALANCES. It read a static margin
  // of -0.52 as drawn (-0.94 at the worst corner; -0.16 already as a nose-only single on master): paxCount 3 drew a
  // 2.4 m cabin of EIGHT seats (the note says four) whose full load sat 0.5 m further aft, and the wing stood ahead
  // of an aeroplane whose 144 kg pusher hangs off the aft bulkhead. Now the note's four seats (paxCount 1, the C172's
  // 2 + 2) and the wing 0.5 m aft: CG 23-32 % MAC over the four corners, the neutral point 37-38 %, the design check
  // PASS, the rear disc clear of the wing (0.7 m aft puts the wing into it)
  // ENGINE-CONFIGS-2 (the user, 27 Oct: "updated archetypes for the push-pull (your twin boom)"): THE SKYMASTER'S
  // BOOMS, 0.24 x 0.34 m at the wing and 0.16 x 0.22 at the tail (they were 0.18 x 0.27 and 0.126 x 0.189, rods
  // beside the cabin), a 0.7 m fairing forward. The wing takes LIFT STRUTS: its cantilever already held the bench's
  // 5.7 g only past yield, and with the real booms' 6 kg more it BROKE UP at 4.9 g at the root fitting (0.21 x 0.30
  // booms: 5.1 g); strut-braced it holds with no yield, 23 kg lighter. And the stab 1.2 x span / 1.1 x chord: on
  // the strut wing the rule's stab between the heavier booms yielded from the downwind's 61 m/s on (damage on, 1.1 g
  // level) until a member kinked at 70 s; this one flies the circuit with no yield (the Push-pull starter's 1.4 /
  // 1.25 too). Design check PASS, the bench's 5.7 g HELD with no yield
  { key: 'skymaster', kind: 'recreation', name: 'Skymaster-alike', note: 'twin ' +
      'booms off a strut-braced high wing, four seats, an engine in the nose and one pushing behind the cabin',
    sel: { class: 'n23', role: 'touring', seatLayout: 1, paxCount: 1,
           canopy: 'screen', mirror: 0, intCons: 3, boomStyle: 0, booms: 'twin',
           section: 3,
           wgPos: 0, wgBrace: 0, wgTip: 1, wgFlapType: 1,
           engFamily: 'flat', engModel: 'lycoming IO-360', engMount: 'nose', engCount: 'pushPull',
           gearLayout: 'trike', suspension: 'oleo', s1Fair: 0,
           finArch: 'straight', empennage: 'conv', scheme: 'trim', base: 0xefe6cf, trim: 0x1b3a5c },
    // RETRACT P2 (the user, 5 Nov: "you may change the skymaster. It has never been authored"): THE 337's GEAR - the
    // mains under the pod (0.43 m half track, 0.17 m tyres) at 1.7 m, folding aft and in with the wheel turned flat
    // (the 210's twist-and-tuck) into one belly well ahead of the rear engine, their legs shortening 30 % on the way;
    // the nose aft, shortened 30 % (its own well); the cabin floor at -0.25 for the belly's room
    over: { cage: Object.assign({}, PLAN_TAPER, { boomX: 1.25, boomLen: 3.2,
                                                   boomWf: 0.24, boomHf: 0.34,
                                                   boomWa: 0.16, boomHa: 0.22, boomNoseLen: 0.7,
                                                   stSpan: 1.2, stChord: 1.1, wgDx: -0.5 }),
            // SEA-OFF (SEAPLANES-LAND 8 Nov, RETRACT-ROBUST X3): the 337's gear is the RETRACT-LAB's - off, the card is
            // master's to the row (fixed gear, master's mains and floor); on (node, the rigs, ?retract=lab) the gear above
            labCage: { gearRetract: 1, gearFold: 3, gearShort: 0.3, gearShortNose: 0.3,
                       s1X: 0.43, s1Z: 1.7, s1R: 0.17, floorY: -0.25 },
            spec: { finish: { decals: { m1On: 1, m1Pat: 0, m1A: 0x1b3a5c,
                                        m1B: 0xefe6cf, m1D: 0x1b3a5c } } } } },
  { key: 'p38', kind: 'recreation', name: 'P-38-alike', note: 'a puller a boom, ' +
      'mid wing, one seat under a bubble, twin booms and fins',
    sel: { class: 'eab', role: 'aerobatic', seatLayout: 0, paxCount: 0,
           canopy: 'bubble', mirror: 0, intCons: 3, boomStyle: 1, booms: 'twin',
           section: 3,
           wgPos: 1, wgBrace: 1, wgTip: 2, wgFlapType: 1,
           engFamily: 'flat', engModel: 'rotax 912 (flat)', engMount: 'nose',
           engCount: 2, engAim: 'puller', gearLayout: 'trike',
           suspension: 'oleo', s1Fair: 0,
           finArch: 'swept', empennage: 'conv', scheme: 'bare' },
    over: { cage: Object.assign({}, PLAN_TAPER, { wgSpan: 11.0, wgChord: 1.55,
                                                   wgChordTip: 0.95,
                                                   boomX: 1.35, boomLen: 3.0,
                                                   boomWf: 0.22, boomHf: 0.33,
                                                   boomWa: 0.154, boomHa: 0.231,
                                                   engNacAt: 0.245 }) } },
  // THE LAYOUT STARTERS (ENGINE-CONFIGS-2, the user, 27 Oct: "updated archetypes for the push-pull ... and starting
  // points for 3- and 4-engine layouts"): the Engines row's Push-pull, Three and Four over the C172-alike's own
  // choices (its tiles, not its stock cage), the straight fin (the swept fin's ventral strake draws detached under a
  // twin boom's fins). These three cards ARE tools/fixtures/build_v10_engcfg_{pushpull,trimotor,four}_2026-10-22.json
  // (tools/engconfig_fixtures.js bakes the files from them; GATE ENGCONFIG 9 holds the files to the game's load, the
  // design check, a circuit with an engine cut and the bench's 5.7 g).
  // Push-pull: two IO-360s on the Skymaster's booms (0.24 x 0.34 m at the wing, a 0.7 m fairing forward); the wing
  // 0.45 m aft and the stab 1.40 x span / 1.25 x chord for the pusher's 144 kg behind the cabin (the C172's wing
  // station left a static margin of -0.16); the wing keeps its struts (a cantilever one broke up at 5.7 g)
  { key: 'pushPull', kind: 'fiction', name: 'Push-pull starter', note: 'an IO-360 in the ' +
      'nose and one pushing between twin booms; strut-braced high wing, four seats',
    sel: { class: 'n23', role: 'touring', seatLayout: 1, paxCount: 1,
           canopy: 'screen', mirror: 0, intCons: 3, boomStyle: 0, section: 1,
           wgPos: 0, wgBrace: 0, wgTip: 1, wgFlapType: 2,
           engFamily: 'flat', engModel: 'lycoming IO-360', engMount: 'nose', engCount: 'pushPull',
           gearLayout: 'trike', suspension: 'spring', s1Fair: 1,
           finArch: 'straight', empennage: 'conv', scheme: 'sweep', base: 0xefe6cf, trim: 0x2c4a31 },
    over: { cage: { wgDx: -0.45, stSpan: 1.4, stChord: 1.25,
                    boomWf: 0.24, boomHf: 0.34, boomWa: 0.16, boomHa: 0.22, boomNoseLen: 0.7 } } },
  // Three and Four: Rotax 912s, the wing MID and strut-braced: on the C172's high wing the nacelles' thrust line
  // stands 1.5 m up and full power tips the aeroplane onto its nosewheel; on a low wing the nacelle discs clear the
  // grass by 2 cm; a cantilever mid wing lets go at its root on the bench's 5.7 g. Each wing a little aft for its
  // nacelles' mass
  { key: 'trimotor', kind: 'fiction', name: 'Trimotor', note: 'three Rotax 912s, ' +
      'one in the nose and one on each wing; mid strut-braced wing, four seats',
    sel: { class: 'n23', role: 'touring', seatLayout: 1, paxCount: 1,
           canopy: 'screen', mirror: 0, intCons: 3, boomStyle: 0, section: 3,
           wgPos: 1, wgBrace: 0, wgTip: 1, wgFlapType: 2,
           engFamily: 'flat', engModel: 'rotax 912 (flat)', engMount: 'nose', engCount: 3,
           gearLayout: 'trike', suspension: 'spring', s1Fair: 1,
           finArch: 'straight', empennage: 'conv', scheme: 'sweep', base: 0xefe6cf, trim: 0x2c4a31 },
    over: { cage: { wgDx: -0.15 } } },
  { key: 'fourEngine', kind: 'fiction', name: 'Four-engine starter', note: 'four ' +
      'Rotax 912s in wing nacelles, two a side; mid strut-braced wing, four seats',
    sel: { class: 'n23', role: 'touring', seatLayout: 1, paxCount: 1,
           canopy: 'screen', mirror: 0, intCons: 3, boomStyle: 0, section: 1,
           wgPos: 1, wgBrace: 0, wgTip: 1, wgFlapType: 2,
           engFamily: 'flat', engModel: 'rotax 912 (flat)', engMount: 'nose', engCount: 4,
           gearLayout: 'trike', suspension: 'spring', s1Fair: 1,
           finArch: 'straight', empennage: 'conv', scheme: 'sweep', base: 0xefe6cf, trim: 0x2c4a31 },
    over: { cage: { wgDx: -0.2 } } },
  // "a mono engine larger aircraft ... something like the Beaver now that we
  // have large radial engines": the R-985 Wasp Junior (this batch's registry
  // row) on a strut-braced high wing, four bays, a taildragger on oleos.
  { key: 'beaver', kind: 'recreation', name: 'Beaver-alike', note: 'the bush ' +
      'radial: R-985, strut high wing, four bays, taildragger',
    sel: { class: 'n23', role: 'bush', seatLayout: 1, paxCount: 3,   // eight seats (the DHC-2's 7-8)
           canopy: 'screen', mirror: 0, intCons: 3, boomStyle: 0, section: 1,
           wgPos: 0, wgBrace: 0, wgTip: 0, wgFlapType: 2,
           engFamily: 'radial', engModel: 'P&W R-985', engMount: 'nose',
           // PERF STUDY chantier 2: the prop through the TILE (the caravan's
           // rule) — the card flew the cage's 1.91 m two-blade wood on a 450
           // hp radial: T0/W 0.19 and a 575 m roll. The 2B20 is 2.59 m.
           prop: 'alu2',
           gearLayout: 'tail', suspension: 'oleo', s1Fair: 0,
           finArch: 'broad', empennage: 'conv', scheme: 'sweep', base: 0xf2c437, trim: 0x2c4a31 },
    // PERF STUDY chantier 0: the DHC-2's wing is 14.6 x 1.59 m (23.2 m2);
    // the card had 28.5 m2 and stalled 24 % slow at its real mass
    // WS-333 (* Deform for A0, 13 Dec): THE LEG FOR THE 2B20. The PERF STUDY's 2.59 m disc stood on the cage's default
    // leg, 11-15 cm INTO the ground three-point: a braked taxi circle tipped it 4 cm more, the drive struck, a blade went
    // and its imbalance shook the mount off (Pilot's taxi-4, The Ridge). s1Drop 0.60 stands the disc 0.245 m clear
    // three-point (the DHC-2's ~25 cm), pitch 6.9 deg (5.6 on the default leg) - GATE PROPCLEAR
    over: { cage: Object.assign({}, PLAN_RECT, { wgSpan: 14.6, wgChord: 1.59,
                                                  wgChordTip: 1.59, cw_propD: 2.59, s1Drop: 0.60 }),
            spec: { fuel: { litres: 360 }, prop: { D: 2.59, blades: 2 },   // 95 US gal in the belly tanks
                    finish: { decals: { m1On: 1, m1Pat: 1, m1A: 0x3d5c40,
                                        m1B: 0xefe6cf, m1D: 0x3d5c40 } } } } },
];

// THE STOCK TANKS, FITTED (G1109, CUB-COCKPIT 2026-10-01; the user: "refit the
// tanks"). Every stock design's default tank must FIT its bay - the energy
// layer's own verdict, crew included - and most did not (HANDOVER G1105-G1109).
// tools/tank_refit.js searched each one with the smallest change first: a
// shape and station inside the bay at the design's capacity, then the largest
// capacity that fits. A design is listed here when today's shapes reach
// within 15 % of what a deck-following tank could hold (tank_bay_probe); the
// rest (the Cub's nose bay among them) wait for the deck form (G1150-G1154)
// and keep G1108's state - the fuel in the ledger, the tank not drawn. The
// table is GENERATED (tools/tank_refit_apply.js) from the search's output:
// edit the search, not the numbers. Each entry is the card's whole vessel
// list, its refitted body tanks in place.
const STOCK_TANKS = {
  stearman: [{"bay":"wingRoot","capacity":174,"rot":0,"form":"box"}],
  tigermoth: [{"bay":"wingRoot","capacity":87,"rot":0,"form":"box"}],
  skymaster: [{"bay":"wingRoot","capacity":90,"rot":0,"form":"box"}],
  pietenpol: [{"bay":"wingRoot","capacity":60,"rot":0,"form":"box"}],
  sesqui: [{"bay":"wingRoot","capacity":90,"rot":0,"form":"box"}],
  jodel: [{"bay":"nose","capacity":22,"along":-0.2012,"lv":0.6566,"rot":0,"form":"deck","dims":{"L":0.19,"W":0.829,"H":0.194,"profile":[1,1,1,0.9899,0.9194,0.8306,0.7417,0.6069,0.5413]}}],
  ul1: [{"bay":"nose","capacity":13,"along":-0.1517,"lv":0.6088,"rot":0,"form":"deck","dims":{"L":0.172,"W":0.498,"H":0.228,"profile":[1,0.9985,0.9808,0.9272,0.8739,0.7659,0.6319,0.4622,0.3829]}}],
  // TANK-FIT (the user, 3 Nov: "Yes"): the refitted 13 L deck tank stood 3 mm into a frame tube (the drawn clearance);
  // the card's nose tank is the nose's own auto-fit now (_cage_energy.js noseAuto), shaped on the card as built
  floatplane: [{"bay":"nose","capacity":13,"along":null,"lv":null,"rot":0,"form":"box","dims":null,"fit":"auto"}],
  pusherPod: [{"bay":"nose","capacity":29,"along":-0.2454,"lv":0.5,"rot":0,"form":"box","dims":{"L":0.399,"W":0.58,"H":0.15}}],
  radial: [{"bay":"nose","capacity":44,"along":-0.1636,"lv":0.5435,"rot":0,"form":"deck","dims":{"L":0.217,"W":0.809,"H":0.303,"profile":[1,1,1,1,1,0.9943,0.9773,0.9038,0.8796]}}],
  ttail: [{"bay":"nose","capacity":56,"along":-0.1513,"lv":0.571,"rot":0,"form":"deck","dims":{"L":0.302,"W":0.808,"H":0.275,"profile":[1,1,1,1,1,0.9925,0.9701,0.8983,0.8743]}}],
  vtail: [{"bay":"nose","capacity":58,"along":-0.1515,"lv":0.615,"rot":0,"form":"deck","dims":{"L":0.302,"W":1.045,"H":0.236,"profile":[1,1,1,1,1,0.9414,0.8326,0.6878,0.5971]}}],
};
for (const a of ARCHETYPES)
  if (STOCK_TANKS[a.key]) a.over = Object.assign({}, a.over || {}, { tanks: STOCK_TANKS[a.key] });

return ARCHETYPES;
}

const BUILT = new WeakMap();
function tableOf(D) {
  if (!D) return [];
  if (Array.isArray(D.TEST_PLANES)) return D.TEST_PLANES;          // a mock design API's own table
  let t = BUILT.get(D);
  if (!t) { t = build(D); BUILT.set(D, t); }
  return t;
}

// an archetype is skippable exactly when one of its selected options is
// inactive — DERIVED, never declared, so the two cannot disagree. The one
// exception is `blocked`: a MEASURED archetype-level reason (every option
// live, the combination un-flyable — the radial tourer). It is declared
// prose because the measurement cannot be re-taken cheaply; the guard on it
// going stale is loud, not silent — deleting the field makes GATE ARCHETYPES
// fly the build and fail. (It was CAGE_DESIGN.archInactive; it walks THAT instance's rows.)
function inactiveOf(D, a) {
  if (a.blocked) return a.blocked;
  for (const rowKey in a.sel) {
    const opt = D.optionOf(rowKey, a.sel[rowKey]);
    if (opt && opt.inactive)
      return D.rowByKey[rowKey].label + ' · ' + opt.label + ': ' + opt.inactive;
  }
  return null;
}

function of(D) {
  return {
    get TEST_PLANES() { return tableOf(D); },
    testPlane: key => tableOf(D).find(a => a.key === key) || null,
    keys: () => tableOf(D).map(a => a.key),
    // (a mock design API may carry its own: GATE DESIGN's clone answers with the REAL instance's, as it did)
    testInactive: a => (typeof D.testInactive === 'function' ? D.testInactive(a) : inactiveOf(D, a)),
  };
}

// the default instance: node's module cache (the very object every `require('./_cage_design.js')` returns - the
// design file publishes itself on the window SHIM, never on global, so global.CAGE_DESIGN is not read), else a page's.
// Resolved at every call, never cached here, so it follows the cache exactly as a plain require would.
const host = () => (typeof require === 'function' && typeof module !== 'undefined' ? require('./_cage_design.js')
  : (typeof window !== 'undefined' ? window.CAGE_DESIGN : null));

const API = {
  of,
  get TEST_PLANES() { return tableOf(host()); },
  testPlane: key => of(host()).testPlane(key),
  testInactive: a => inactiveOf(host(), a),
};
if (typeof module !== 'undefined' && module.exports) module.exports = API;
else if (typeof window !== 'undefined') window.CAGE_TEST_PLANES = API;
})();
