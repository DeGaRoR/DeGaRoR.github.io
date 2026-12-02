// CAGE PAGE 5 — the aeroplane the light editor opens on, and its curated
// panel. Lifted out of the (since deleted) _cage5 bench so every later bench
// and the game's editor are ONE page definition with layers over it: a
// slider added here appears everywhere the page is loaded (_cage8.html, the
// game's MANIFEST.editor).
//
// `CAGE_PAGE_SETUP()` is the page's derived selectors (nose configuration,
// seating starters). It is a function rather than a bare IIFE because it needs
// window.CAGE_UI, which only exists once _cage_ui.js has run — so each page
// calls it in a trailing script.
'use strict';
// THE SEAT TYPES' NAMES (SEATS, 2026-11-02): tools/_seat_gen.js SEAT_PRESETS order, the slider's labels (GATE SEATS
// holds this list, the design rows' SEAT_STYLES and the presets to one order)
const SEAT_TYPE_LABELS = ['tube & sling', 'carbon bucket', 'vintage airliner', 'touring', 'sculpted sport',
  'executive leather', 'ultralight sling', 'aerobatic recline', 'vintage crew', 'heavy-duty work', 'woven cane',
  'reclined tub', 'folding canvas', 'parachute bucket', 'bush utility'];
// who the co-pilot's select offers (G204.1; G3700): 0 = 'mixed crew' (the
// characters rotate through the seats, no two alike while there are enough
// of them), 1.. = one registered character (52_char_codec.js CHAR_REG; none
// in a page without them). The PILOT is not a choice: the racer, always
// (2026-09-07, the user: 'the car driver in red combi, with the helmet';
// 25 Oct: 'it will always be them by default') - _cage_crew.js seats them.
const CAB_NAMES = ['mixed crew (rotate)'].concat(
  typeof CHAR_REG !== 'undefined' ? CHAR_REG.order.map(k => CHAR_REG.chars[k].label) : []);
// WINDOWS-FREE (2026-10-27): THE FREE QUAD'S CORNER ROWS, one station and one height a corner (side view, absolute
// cage units like the row's own station), in the rounded rectangle's corner order so R1-R4 round them. Each follows
// the rectangle the row's width / height / top width / top shift draw (_cage_gen.js cageQuadRect) until it is
// unticked or dragged on the bench (_cage_ui.js: the corner handles); the keys are not defaults, so no file written
// before them carries them.
const QUAD_CORNER = ['fwd top', 'aft top', 'aft bottom', 'fwd bottom'];
const quadRows4 = pre => [1, 2, 3, 4].flatMap(c => ['Z', 'Y'].map(a => [
  pre + 'Q' + c + a, 'corner · ' + QUAD_CORNER[c - 1] + (a === 'Z' ? ' · station' : ' · height'),
  a === 'Z' ? -6.0 : -1.0, a === 'Z' ? 3.5 : 1.2, 0.005,
  { when: P => +P[pre + 'N'] > 0 && Math.round(+P[pre + 'Shape']) === 2, dim: 'len',
    follow: () => { const U = window.CAGE_UI, G2 = window.CAGE2;
                    return U && U.P && G2 && G2.cageQuadRect ? G2.cageQuadRect(U.P, pre)[c - 1][a === 'Z' ? 0 : 1] : null; },
    followTitle: 'follows the rectangle (width, height, top width, top shift); untick - or drag its handle on the ' +
                 'bench - to place this corner (tick again: back to the rectangle)' }]));
// (12 Nov, FIT-PROCEDURE: "the very special pilot window that the PC-6 does have") A FIFTH CORNER, between the fwd-bottom
// corner and the fwd-top one: on, placed (it shows the middle of that edge until set), its own radius
const quadRows = pre => quadRows4(pre).concat([
  [pre + 'Q5On', 'corner 5 (on the fwd edge)', 0, 1, 1,
   { when: P => +P[pre + 'N'] > 0 && Math.round(+P[pre + 'Shape']) === 2, absent: 0 }],
  ...['Z', 'Y'].map(a => [pre + 'Q5' + a, 'corner 5 · ' + (a === 'Z' ? 'station' : 'height'),
    a === 'Z' ? -6.0 : -1.0, a === 'Z' ? 3.5 : 1.2, 0.005,
    { when: P => +P[pre + 'N'] > 0 && Math.round(+P[pre + 'Shape']) === 2 && +P[pre + 'Q5On'] > 0, dim: 'len',
      follow: () => { const U = window.CAGE_UI, G2 = window.CAGE2;
                      if (!(U && U.P && G2 && G2.cageQuadRect)) return null;
                      const R = G2.cageQuadRect(U.P, pre); return (R[3][a === 'Z' ? 0 : 1] + R[0][a === 'Z' ? 0 : 1]) / 2; },
      followTitle: 'the middle of the fwd edge until placed (there it lies in line and the window waits - move it out)' }]),
  [pre + 'R5', 'radius · corner 5', -0.01, 0.45, 0.005,
   { when: P => +P[pre + 'N'] > 0 && Math.round(+P[pre + 'Shape']) === 2 && +P[pre + 'Q5On'] > 0, dim: 'len',
     link: { sentinel: -1, from: pre + 'R', test: v => v == null || v < 0 } }],
]);
// MORE ROWS (11 Nov, FIT-PROCEDURE; the user: "more than 3 possible rows of windows ... a lot of personality"): rows
// 4-6 are row 3's controls on win4*-win6*, every key absent until the row is used (_cage_gen.js CAGE_WIN_ABSENT: the
// value a row shows while absent), so no saved build carries them or moves
const winRowMore = (n) => {
  const pre = 'win' + n, A = (window.CAGE2 && window.CAGE2.CAGE_WIN_ABSENT) ||
    { N: 0, Shape: 0, Z: 1.6, Pitch: 0.75, Y: 0.40, W: 0.40, H: 0.32, R: 0.06, Depth: 0.006, TopK: 1, Skew: 0, R1: -1, R2: -1, R3: -1, R4: -1 };
  const on = P => +P[pre + 'N'] > 0, ab = k => ({ absent: A[k] });
  const rad = (k, lab) => [pre + k, 'radius · ' + lab, -0.01, 0.45, 0.005,
    Object.assign({ when: P => on(P) && +P[pre + 'Shape'] !== 1, dim: 'len', link: { sentinel: -1, from: pre + 'R', test: v => v == null || v < 0 } }, ab(k))];
  return ['row ' + n, [
    [pre + 'N', 'windows', 0, 24, 1, Object.assign({   // (DC3-USER: no fixed 4)
      note: P => { const R = (window.CAGE_UI && window.CAGE_UI.windowsRefused) || [];
                   const own = R.filter(w => w.row === n && /^quad:/.test(w.refused || ''));
                   if (own.length) return own.map(w => 'window ' + (w.i + 1) + ': ' + w.refused.slice(6)).join('; ');
                   const k = R.filter(w => w.row === n).length;
                   return k ? k + (k > 1 ? ' overlap earlier windows' : ' overlaps an earlier window') + ' — not cut until moved' : ''; } }, ab('N'))],
    [pre + 'Shape', 'shape', 0, 2, 1, ['rounded', 'oval', 'quad'], Object.assign({ when: on }, ab('Shape'))],
    ...quadRows(pre),
    [pre + 'Z',     'first station',  -6.0, 3.5, 0.01, Object.assign({ when: on, dim: 'len' }, ab('Z'))],
    [pre + 'Pitch', 'pitch',           0.2, 1.5, 0.01, Object.assign({ when: P => +P[pre + 'N'] > 1, dim: 'len' }, ab('Pitch'))],
    [pre + 'Y',     'centre height',  -1.0, 1.2, 0.01, Object.assign({ when: on, dim: 'len' }, ab('Y'))],
    [pre + 'W',     'width',           0.05, 1.5, 0.01, Object.assign({ when: on, dim: 'len' }, ab('W'))],
    [pre + 'H',     'height',          0.05, 1.0, 0.01, Object.assign({ when: on, dim: 'len' }, ab('H'))],
    [pre + 'TopK',  'top width ×',     0.0, 2.0, 0.01, Object.assign({ when: P => on(P) && !+P[pre + 'Shape'] }, ab('TopK'))],
    [pre + 'Skew',  'top shift',      -0.6, 0.6, 0.005, Object.assign({ when: P => on(P) && !+P[pre + 'Shape'], dim: 'len' }, ab('Skew'))],
    [pre + 'R',     'corner radius',   0.0, 0.45, 0.005, Object.assign({ when: P => on(P) && +P[pre + 'Shape'] !== 1, dim: 'len' }, ab('R'))],
    rad('R1', 'fwd top'), rad('R2', 'aft top'), rad('R3', 'aft bottom'), rad('R4', 'fwd bottom'),
    [pre + 'Depth', 'reveal depth',    0.0, 0.03, 0.001, Object.assign({ when: on, dim: 'len' }, ab('Depth'))],
    [pre + 'Bulge', 'bubble',          0.0, 0.2, 0.005, { when: on, absent: 0, dim: 'len' }],
    // WIN-TOP (16 Nov, the 172): the row drawn in plan and cut down onto the roof (Y = its lateral centre)
    [pre + 'Proj', 'projected', 0, 1, 1, ['from the side', 'from the top'], { when: P => on(P) && Math.round(+P[pre + 'Shape']) !== 2, absent: 0 }],
  ], {}];
};
// AFT-BULKHEAD (3 Nov): the aft wall's rows show with the panel on; the wall's own rows give way to the sling, which
// is the tube construction's (intCons 1, 'tube' in the generator's consG) and draws no wall
const bhSling = P => +P.intOn && +P.intBulk && Math.round(+P.intCons || 0) === 1 && !!+P.bhSling;
const bhWall = P => +P.intOn && +P.intBulk && !bhSling(P);
// Jodel-ish defaults: near-semicircular top, full roundness, glass canopy.
window.CAGE_PAGE = {
  defaultStep: 'crease',
  // THE DEFAULT AEROPLANE — the user's own build, imported verbatim from
  // their export (newDefaultJodel.json, 2026-08-25; supersedes newDefault
  // 2026-08-24 and jodelSeating 2026-08-19). Now carries the full tail
  // (angular fin with the dorsal back ON, their re-tuned stabilizer using
  // stRootFwd/stBaseY) and the dressed cowl's parameter set. Opening any
  // cage page lands on THIS aeroplane; the scale slider reads x1.000
  // against it; keys for layers a page has not loaded are simply inert —
  // one default aeroplane, each page showing the parts it has loaded.
  defaults: {
    // ---- THE AEROPLANE — cage ----
    planeScale: 0.745, paxLen: 0.91, pilotLen: 0.42, cabPillarW: 0.115,
    paxPillarW: 0.11, pillarW: 0.1, halfW: 0.795, roofY: 0.815, waistY: 0.04,
    aftRoofY: 0.78, aftKeelY: -0.765, tailRoofY: 0.3, wsRun: 0.95,
    wsBaseBow: 0.45, wsCeilBow: 0.3, apilW: 0.92, apilPerp: 1, noseLen: 0.44,
    noseW: 0.97, pfW: 0.3, topRound: 1, topAngRoof: 81, topComp: 1.03,
    bubble: 1, skylight: 0, crSill: 0, crBand: 3, crCap: 3, crNoseCap: 3,
    noseCrown: 0.16, noseH: 1.07, wsBaseLift: 0.05, cowlEase: 0.29,
    cowlBulge: 0.99, noseTip: 0.25, ringCowl2W: -0.02,
    // T2.1: ringScrBot is a RETIRED row kept here as an OFFSET SEED — the
    // windscreen frame's bottom 15 mm under its derived line on every
    // aeroplane born from these defaults, whatever keel the class gives it.
    // The first build lifts it (cageLiftLegacy) into the frame's absolute
    // row against that aeroplane's own derivation; a save never carries it.
    ringScrBot: -0.015,
    // G214: the door gap is DRAWN by default (the user asked for it twice)
    // rimDoor 0 (2026-09-11, the user: "disable draw gap by default"). G214
    // turned it on because the door was invisible without it; the door has a
    // real recess and a seal now, and a painted-on gap line on every build
    // read as a decal. The row is still there, under Cabin fit > doors.
    rimDoor: 0, intOn: 1, intCons: 2, dashCrease: 3,
    // ---- TAIL — stabilizer & elevator (_cage_stab.js) ----
    // stY is measured FROM THE BOOM/ROD UNDERSIDE (G26.5) — 0.408 here
    // reproduces the old absolute 0.33 over the jodel's -0.078 keel
    stOn: 1, stCut: 1, stCutGap: 0.012, stSolid: 1, stThick: 0.05,
    stThickTE: 0.012, stX: 0.05, stY: 0.408, stZ: -0.035, stRootGuard: 1,
    stTipZ: 0.22, stTipY: -0.05, stAftZ: -0.06, stAftY: -0.09, stBaseZ: -0.14,
    stBaseY: 0.335, stMidY: -0.14, stUY: 0.4, stRootFwd: -0.745,
    stLEZ: -0.015, stLEY: -0.2, stShoulderZ: 0.02, stShoulderY: 0.065,
    stTopY: -0.01, stTERoot: 0, stTEU: 0, stTEMid: 0, stSharpTip: 0.65,
    stSharpAft: 2.75, stSharpBase: 3, stSharpShoulder: 0.3, stSharpLE: 1.4,
    // ---- TAIL — fin & rudder (_cage_fin.js) ----
    // fin heights CONVERTED for the G26.5 vertical rebase (+0.204 =
    // the jodel deck's own offset from the sketch root): the fin now
    // TRANSLATES with the deck — same displayed tail as before, and
    // the rod height slider carries it whole
    finOn: 1, finProject: 1, finCut: 1, finCutGap: 0.012, finSolid: 1,
    finThick: 0.06, finThickTE: 0.015, finDorsal: 1, finRootGuard: 1,
    finKeel: 1, finCrA: 0, finCrB: 0, finTipZ: -0.45, finTipY: -0.246,
    finAftZ: 0.1, finAftY: -0.416, finBaseZ: -0.05, finBaseY: 0.15,
    finMidY: -0.096, finUY: 0.104, finRootFwd: 0, finLEZ: -0.25, finLEY: 0,
    finShoulderZ: 0.323, finShoulderY: 0, finTopY: 0, finTERoot: 0, finTEU: 0,
    finTEMid: 0, finSharpTip: 3, finSharpAft: 3, finSharpBase: 2.5,
    finSharpShoulder: 0, finSharpLE: 2.5,
    // ---- COWL + PROPELLER (_cage_cowl.js) ----
    // cw_cowlLen 0.455 (user, G29 playtest): the shell drawn out around
    // the dressed engine — the manual-fit era's first number
    cowlOn: 1, fitNose: 1, cowlGap: 0, propOn: 1, cw_cowlLen: 0.455,
    cw_aftW: 0.5346006505551372, cw_aftH: 0.3406349704887502, cw_taperW: 0.82,
    cw_taperH: 0.78, cw_lidRise: 0.06, cw_faceRise: 0.018, cw_lidLen: 0.125,
    cw_lidShoulder: 0.45, cw_keelSweep: 0.55, cw_deckSweep: 0,
    cw_waistSweep: 0, cw_lidRound: 0.53, cw_lidMode: 1, cw_lidR: 0.17,
    cw_lidGap: 0.009, cw_deckH: 1, cw_waist: 0.05337383734191484,
    cw_keelH: 1, cw_sqAftTop: 0.5329149083978864,
    cw_sqAftBot: 0.5639850552920584, cw_sqFrontTop: 0.54, cw_sqFrontBot: 0.48,
    cw_lidSqTop: 0.62, cw_lidSqBot: 0.6, cw_detail: 1, cw_seamOn: 1,
    cw_seamType: 1, cw_seamPos: 0.745, cw_seamWidth: 0.005,
    cw_seamDepth: 0.0022, cw_apMode: 1, cw_apW: 0.296, cw_apH: 0.108,
    cw_apSq: 0.47, cw_pairX: 0.2, cw_pairW: 0.08, cw_pairH: 0.048,
    cw_apOffX: 0, cw_apOffY: 0, cw_pairY: 0.012, cw_pairSq: 0.625,
    cw_lipMode: 0, cw_lipThick: 0.009, cw_lipDepth: 0.055, cw_ductLen: 0.12,
    cw_lipProtrude: 0.5, cw_lipInset: 0.028, cw_lipRound: 0.55,
    cw_ductFlare: 0, cw_noseOff: -0.04, cw_spinR: 0.101, cw_spinLen: 0.25,
    cw_spinRound: 0.6, cw_bladeStation: 0.42, cw_shaftR: 0.045,
    cw_shaftLen: 0.3, cw_bladeN: 2, cw_propD: 1.91, cw_material: 0,
    cw_rpm: 2400, cw_tas: 205, cw_power: 160, cw_rootChord: 0.165,
    cw_tipChord: 0.05, cw_chordBulge: 0.18, cw_sweep: 0, cw_thickRoot: 0.2,
    cw_thickTip: 0.09, cw_camb: 0.04, cw_tipRound: 0.1, cw_cuff: 0.22,
    cw_shankR: 0.045, cw_slip: 12, cw_lobeN: 2, cw_lobeAmp: 0.022,
    cw_lobeT: 0.45, cw_cutSpan: 0, cw_lobeAz: 0, cw_lobeSig: 34,
    cw_lobeTSig: 0.3, cw_cutAz: 270, cw_scoopOn: 1, cw_scoopLen: 0.22,
    cw_scoopW: 0.065, cw_scoopH: 0.055, cw_scoopSq: 0.5, cw_scoopLipH: 0.011,
    cw_scoopDrop: 0.7, cw_scoopRake: 0.18, cw_scoopAp: 0.68,
    cw_scoopLipDepth: 0.032, cw_scoopDuct: 0.125,
    // ---- UNDERCARRIAGE (_cage_gear.js / _gear_page.js) ----
    mass: 620, cgZ: 1.17, cgY: 0.05, propR: 0.875, propZ: 2.96, s1On: 1,
    s1Z: 2.04, s1X: 0.8, s1Leg: 1, s1R: 0.2, s1Drop: 0.33, s1Brake: 1,
    // s2Z is TAIL-RELATIVE for tailwheel legs (G26.4): fwd of the aft
    // extremity, so the wheel follows the boom length
    s1Steer: 0, s1Fair: 0, s2On: 1, s2Z: 0.06, s2X: 0, s2Leg: 3, s2R: 0.07,
    s2Drop: 0.22, s2Brake: 0, s2Steer: 1, s2Fair: 0, whProfile: 0, whTread: 0,
    whRibs: 3, whRim: 0, whBolts: 6, whCap: 1, whValve: 1, whBrake: 0,
    beamAng: 62, beamW: 0.075, beamT: 0.02, beamTaper: 0.72, beamBow: 1.06,
    beamRake: 0.1, linkAng: 58, linkArmW: 0.042, linkSwing: -42, linkVee: 1,
    linkSpread: 0.46, linkX: 0, linkPanel: 1, linkPanelT: 0.004, shockKind: 1,
    shockAt: 0.72, shockZ: 0.34, shockAng: 30, bungeeSpan: 0.26, oleoAng: 40,
    oleoDia: 0.058, oleoCyl: 0.55, oleoScissor: 0.052, oleoBrace: 1,
    oleoBraceZ: 0.42, twR: 0.1, twSpringLen: 0.52, twSpringDrop: 0.3,
    twSpringW: 0.052, twSpringT: 0.009, twLeaves: 3, twRake: 18,
    twTrail: 0.052, twLegDrop: 0.1, twSteer: 0, twSteerVis: 1,
    s1_beamAng: 62, s1_beamW: 0.075, s1_beamT: 0.02,
    s1_beamTaper: 0.72, s1_beamBow: 1.06, s1_beamRake: 0.1, s1_linkAng: 25,
    s1_linkSwing: 17, s1_linkArmW: 0.042, s1_linkVee: 1, s1_linkSpread: 0.49,
    s1_linkX: 1, s1_linkPanel: 0, s1_shockKind: 1, s1_shockAt: 0.72,
    s1_shockZ: 0.17, s1_shockAng: 30, s1_bungeeSpan: 0.26, s1_oleoAng: 40,
    s1_oleoDia: 0.058, s1_oleoCyl: 0.55, s1_oleoScissor: 0.052,
    s1_oleoBrace: 1, s1_oleoBraceZ: 0.42, s1_twSpringLen: 0.55,
    s1_twSpringDrop: 0.3, s1_twSpringW: 0.052, s1_twSpringT: 0.009,
    s1_twLeaves: 3, s1_twRake: 18, s1_twTrail: 0.052, s1_twLegDrop: 0.1,
    s1_twSteer: 0, s1_twSteerVis: 1,
    s2_beamAng: 62, s2_beamW: 0.075, s2_beamT: 0.02, s2_beamTaper: 0.72,
    s2_beamBow: 1.06, s2_beamRake: 0.1, s2_linkAng: 58, s2_linkSwing: -42,
    s2_linkArmW: 0.042, s2_linkVee: 1, s2_linkSpread: 0.46, s2_linkX: 0,
    s2_linkPanel: 1, s2_shockKind: 1, s2_shockAt: 0.72, s2_shockZ: 0.34,
    s2_shockAng: 30, s2_bungeeSpan: 0.26, s2_oleoAng: 40, s2_oleoDia: 0.058,
    s2_oleoCyl: 0.55, s2_oleoScissor: 0.052, s2_oleoBrace: 1,
    s2_oleoBraceZ: 0.42, s2_twSpringLen: 0.32, s2_twSpringDrop: 0.09,
    s2_twSpringW: 0.072, s2_twSpringT: 0.008, s2_twLeaves: 1, s2_twRake: 0,
    s2_twTrail: 0.048, s2_twLegDrop: 0.175, s2_twSteer: 0, s2_twSteerVis: 1,
    gearOn: 1, gearSit: 1,
    // ---- CREW + COCKPIT (_cage_crew.js) ----
    crewOn: 1, seatLayout: 1, seatTilt: 3, seatBelt: 0,
    seatType: 0, seatZ: 0.205, seatH: 0.08, seatRake: 13,
    seatGap: 0.23, seat2H: -1, seat2Rake: -1, seat2Tilt: -1, ctlStick: 0,
    ctlThr: 0, ctlPed: 1, consoleOn: 0, stickX: 0, stickY: 0, stickZ: 0, yokeGap: 0.16,
    floorOn: 1, floorLift: 0,                    // G331: the floor, over the door sill
    trimX: 0, trimY: 0, trimZ: 0,                // G331: the trim wheel's place
    parkX: 0, parkY: 0, parkZ: 0,                // G2791: the parking brake's place (offsets; 0 = its dash seat)
    fselX: 0, fselY: 0, fselZ: 0,                // G2791: the fuel selector's place (offsets; 0 = its wall seat)
    flapCtl: 1,                                  // G335: the flaps' control — a floor lever or a dash switch (G442.3: the switch by default, the user's "initialize the flaps as a dash switch"; a saved build keeps its own)
    stickLen: 0.44, stickCrank: 0, thrX: 0, thrY: 0, thrZ: 0, thrLen: 0.16, pedalZ: 0.9,
    pedalH: 0.18, pedalSpread: 0.10, pedalAngle: 25, pilOn: 1,
    pilElbows: 0.08, pilKnees: 0, pilRecline: 0,
    cabWho: 0, pilFist: 0.5, pilIdle: 1,
    swMaster: 0, swAlt: 0, swAvionics: 0,      // G311/G318: the shed's button states (off, unlit)
    paxFeetOn: 1, paxFeetZ: 0.55, paxFeetY: 0, paxFeetX: 0.14, paxIdle: 1,
    pilHandGrip: 0.075,
    pilStickFwd: 0,              // G3875: the stick hand fore/aft (0 = where the grip puts it)
    // SEAT-WIDTH / SIT-OFFSET (the user 21 Nov): the seat's width x and the bottom's place on the seat (CAGE_DEFAULT_ABSENT)
    seatW: 1, pilSitZ: 0, pilSitY: 0, paxSitZ: 0, paxSitY: 0,
    // G2797: the hands apart (0 = one setting for both, as always)
    pilHandsApart: 0, pilFistL: 0.5, pilFistR: 0.5, pilGripL: 0.075, pilGripR: 0.075,
    // G180 — WHO IS ABOARD, per section, and the passengers' own seat and
    // pose. THE PILOT ALONE by default (2026-09-07, the user: 'by default,
    // there is only the pilot'); it was full — what the retired all-seats
    // switch (migrated in cageFromSpec) drew and billed — until then. A saved
    // design keeps whatever it says. `seatPitch` is gone with the tandem
    // layout — a bay's length is its pitch.
    cabOcc: 0, paxOcc1: 0, paxOcc2: 0, paxOcc3: 0, paxOcc4: 0,
    pilotRear: 0,                                // G3515: absent from spec.cage at 0 (CAGE_ZERO_ABSENT)
    paxAbreast: 0, flapX: 0, flapZ: 0,                                   // T2.3 (132), (18)
    paxSeatZ: 0, paxRecline: 0,
  },

  // THE CURATED TREE — cage4's game-panel preview + the crew group.
  // Numbering matches the target layout; 6 wings / 8 tail / 9 wheels
  // live game-side. "don't touch" = frozen values, constants-to-be.
  groupsOverride: [
    // =====================================================================
    // THE FRAMES (T2.1, 2026-09-21). The fuselage's transverse rings, nose
    // to tail, each with nine rows: height / half-width / fore-aft at the
    // top, the waist and the bottom. Heights and widths FOLLOW the reference
    // section (the "follows" tick; untick or drag to set your own, metres);
    // fore/aft rows are offsets from the frame's station. The rows a frame
    // already had keep their keys (the boom's aft roof/keel, the tail's
    // cone rows, the windscreen's run and top offset, the nose length).
    // =====================================================================
    ['0 · frames', [
      ['reference section', [
        ['roofY',     'roof height',    0.40, 1.60, 0.005, { dim: 'len' }],
        ['keelY',     'keel height',   -1.60, -0.30, 0.005, { dim: 'len' }],
        ['waistY',    'waist height',   -0.40, 0.50, 0.005, { dim: 'len' }],
        ['halfW',     'half width',     0.20, 1.00, 0.005, { dim: 'len' }],
        ['roofHalfW', 'roof half-width', 0.15, 0.90, 0.005, { dim: 'len' }],
      ], 'open'],
      ['nose frame', [
        ['frNoseTopY', 'deck height',     -1.60, 1.80, 0.005, { dim: 'len', follow: 'nose.topY' }],
        ['frNoseBotY', 'bottom height',   -1.60, 1.80, 0.005, { dim: 'len', follow: 'nose.botY' }],
        ['frNoseTopW', 'deck half-width',  0.00, 1.20, 0.005, { dim: 'len', follow: 'nose.topW' }],
        ['frNoseBotW', 'bottom half-width', 0.00, 1.20, 0.005, { dim: 'len', follow: 'nose.botW' }],
        // G2790 (the user's garage review, 18 Oct: "the slider 'deck fore/aft'
        // is really the section's LENGTH"): the nose's size row, labelled so
        ['noseLen',    'length', 0.20, 2.50, 0.01, { dim: 'len' }],
        ['frNoseBotZ', 'bottom fore/aft', -0.60, 0.60, 0.005, { dim: 'len' }],
        // NOSE-DECK (the user 10 Nov, the Ruckus): an open frame (fuselage skin off) keeps the nose's top skin, firewall
        // bar to windscreen-base bar, on the surface the cage computes (cageNoseDeck)
        ['noseDeck',   'deck skin (open frame)', 0, 1, 1, { when: P => P.skinOn != null && !+P.skinOn }],
      ], 'open'],
      ['windscreen frame', [
        ['frWinTopY',   'top height',      -1.60, 1.80, 0.005, { dim: 'len', follow: 'win.topY' }],
        ['frWinWaistY', 'waist height',    -1.60, 1.80, 0.005, { dim: 'len', follow: 'win.waistY' }],
        ['frWinBotY',   'bottom height',   -1.60, 1.80, 0.005, { dim: 'len', follow: 'win.botY' }],
        ['frWinTopW',   'top half-width',   0.00, 1.20, 0.005, { dim: 'len', follow: 'win.topW',
                                                                  when: P => !(+P.topRound >= 1) }],
        ['frWinWaistW', 'waist half-width', 0.00, 1.20, 0.005, { dim: 'len', follow: 'win.waistW' }],
        ['frWinBotW',   'bottom half-width', 0.00, 1.20, 0.005, { dim: 'len', follow: 'win.botW' }],
        ['wsTopOff',    'top fore/aft (offset)', 0.00, 0.50, 0.005, { dim: 'len' }],
        ['wsRun',       'waist fore/aft (windscreen run)', 0.20, 2.00, 0.01, { dim: 'len' }],
        ['frWinBotZ',   'bottom fore/aft', -0.60, 0.60, 0.005, { dim: 'len' }],
      ], 'open'],
      // the quarter-bay post between the windscreen and cabin frames: it
      // owns the door's forward edge; expert, since it follows the reference
      // section by the template's own fractions and rarely wants a hand
      ['door-post frame', [
        ['frPostTopY',   'top height',      -1.60, 1.80, 0.005, { dim: 'len', follow: 'post.topY' }],
        ['frPostWaistY', 'waist height',    -1.60, 1.80, 0.005, { dim: 'len', follow: 'post.waistY' }],
        ['frPostBotY',   'bottom height',   -1.60, 1.80, 0.005, { dim: 'len', follow: 'post.botY' }],
        ['frPostTopW',   'top half-width',   0.00, 1.20, 0.005, { dim: 'len', follow: 'post.topW',
                                                                   when: P => !(+P.topRound >= 1) }],
        ['frPostWaistW', 'waist half-width', 0.00, 1.20, 0.005, { dim: 'len', follow: 'post.waistW' }],
        ['frPostBotW',   'bottom half-width', 0.00, 1.20, 0.005, { dim: 'len', follow: 'post.botW' }],
        ['frPostTopZ',   'top fore/aft',    -0.60, 0.60, 0.005, { dim: 'len' }],
        ['frPostWaistZ', 'waist fore/aft',  -0.60, 0.60, 0.005, { dim: 'len' }],
        ['frPostBotZ',   'bottom fore/aft', -0.60, 0.60, 0.005, { dim: 'len' }],
      ], { level: 'expert' }],
      ['cabin frame', [
        ['frCabTopY',   'top height',      -1.60, 1.80, 0.005, { dim: 'len', follow: 'cab.topY' }],
        ['frCabWaistY', 'waist height',    -1.60, 1.80, 0.005, { dim: 'len', follow: 'cab.waistY' }],
        ['frCabBotY',   'bottom height',   -1.60, 1.80, 0.005, { dim: 'len', follow: 'cab.botY' }],
        ['frCabTopW',   'top half-width',   0.00, 1.20, 0.005, { dim: 'len', follow: 'cab.topW',
                                                                  when: P => !(+P.topRound >= 1) }],
        ['frCabWaistW', 'waist half-width', 0.00, 1.20, 0.005, { dim: 'len', follow: 'cab.waistW' }],
        ['frCabBotW',   'bottom half-width', 0.00, 1.20, 0.005, { dim: 'len', follow: 'cab.botW' }],
        ['frCabTopZ',   'top fore/aft',    -0.60, 0.60, 0.005, { dim: 'len' }],
        ['frCabWaistZ', 'waist fore/aft',  -0.60, 0.60, 0.005, { dim: 'len' }],
        ['frCabBotZ',   'bottom fore/aft', -0.60, 0.60, 0.005, { dim: 'len' }],
      ], 'open'],
      // (with no passenger bay the frame stands at the cabin's aft ring: the
      // aft shoulder still runs from it to the boom frame)
      ['passenger frame', [
        ['frPaxTopY',   'top height',      -1.60, 1.80, 0.005, { dim: 'len', follow: 'pax.topY' }],
        ['frPaxWaistY', 'waist height',    -1.60, 1.80, 0.005, { dim: 'len', follow: 'pax.waistY' }],
        ['frPaxBotY',   'bottom height',   -1.60, 1.80, 0.005, { dim: 'len', follow: 'pax.botY' }],
        ['frPaxTopW',   'top half-width',   0.00, 1.20, 0.005, { dim: 'len', follow: 'pax.topW',
                                                                  when: P => !(+P.topRound >= 1) }],
        ['frPaxWaistW', 'waist half-width', 0.00, 1.20, 0.005, { dim: 'len', follow: 'pax.waistW' }],
        ['frPaxBotW',   'bottom half-width', 0.00, 1.20, 0.005, { dim: 'len', follow: 'pax.botW' }],
        ['frPaxTopZ',   'top fore/aft',    -0.60, 0.60, 0.005, { dim: 'len' }],
        ['frPaxWaistZ', 'waist fore/aft',  -0.60, 0.60, 0.005, { dim: 'len' }],
        ['frPaxBotZ',   'bottom fore/aft', -0.60, 0.60, 0.005, { dim: 'len' }],
        // THE RUN'S PROFILE: how the rings between this frame and the cabin
        // frame interpolate (second and later bays, the mid frames)
        ['frPaxProfile', 'run profile',    0, 1, 1, ['straight', 'curve']],
        ['frPaxEase',    'run ease (0 linear, 1 smooth S)', 0.00, 1.00, 0.01,
         { when: P => +P.frPaxProfile }],
        ['frPaxBias',    'run bias (-1 hold cabin, +1 hold aft)', -1.00, 1.00, 0.01,
         { when: P => +P.frPaxProfile }],
        ['frPaxBulgeH',  'run bulge, heights', -0.30, 0.30, 0.005,
         { when: P => +P.frPaxProfile }],
        ['frPaxBulgeW',  'run bulge, widths', -0.30, 0.30, 0.005,
         { when: P => +P.frPaxProfile }],
        ['frPaxLoops',   'former loops per bay', 0, 2, 1,
         { when: P => +P.frPaxProfile }],
      ], 'open'],
      // the boom-root ring: the tightening's aft pair with a taper, the aft
      // ring of the passenger band without. On a rod boom with a taper the
      // truss replaces the section and the rows go inert (measured, G26)
      // (PETREL-LS, measured on the Super Petrel V4.2: on a HULL the rod's taper is the buoyant FLOAT section, skinned
      // (HULL-B23) - these rows shape it (its deck, bottom, widths, fore/aft) and were hidden while active; hidden now
      // only for the bare rod's truss)
      ['boom frame', [
        // WS-011 (29 Nov): the top height follows the cabin's roof as the bottom follows its keel (null = following)
        ['aftRoofY',     'top height',      -0.60, 1.40, 0.005,
         { when: P => !(+P.boomStyle && +P.taperOn && !+P.hullOn), dim: 'len', follow: 'boom.topY',
           followTitle: "follows the reference section's roof; untick to set the boom's own top height" }],
        ['frBoomWaistY', 'waist height',    -1.60, 1.80, 0.005,
         { when: P => !(+P.boomStyle && +P.taperOn && !+P.hullOn), dim: 'len', follow: 'boom.waistY' }],
        // WS-011 (the user's register, 27 Nov): the bottom height FOLLOWS the reference section's keel as the waist and
        // the widths follow theirs (null = following, _cage_gen cageFollowRows); a saved build's number is its own
        ['aftKeelY',     'bottom height',   -1.40, 0.60, 0.005,
         { when: P => !(+P.boomStyle && +P.taperOn && !+P.hullOn), dim: 'len', follow: 'boom.botY',
           followTitle: "follows the reference section's keel; untick to set the boom's own bottom height" }],
        // BOOM-CORNER (the user, 15 Nov, the 172: the boom's bottom rounds differently from the cabin's): the boom frame's
        // bottom corner (its floor level) moved off the template's fraction, so its corner can match the cabin's. Absent = 0
        ['aftFloorDy',   'bottom corner height', -0.80, 0.80, 0.005,
         { when: P => !(+P.boomStyle && +P.taperOn && !+P.hullOn), dim: 'len', absent: 0 }],
        ['frBoomTopW',   'top half-width',   0.00, 1.20, 0.005,
         { when: P => !(+P.boomStyle && +P.taperOn && !+P.hullOn) && !(+P.topRound >= 1), dim: 'len', follow: 'boom.topW' }],
        ['frBoomWaistW', 'waist half-width', 0.00, 1.20, 0.005,
         { when: P => !(+P.boomStyle && +P.taperOn && !+P.hullOn), dim: 'len', follow: 'boom.waistW' }],
        ['frBoomBotW',   'bottom half-width', 0.00, 1.20, 0.005,
         { when: P => !(+P.boomStyle && +P.taperOn && !+P.hullOn), dim: 'len', follow: 'boom.botW' }],
        ['frBoomTopZ',   'top fore/aft',    -0.60, 0.60, 0.005,
         { when: P => !(+P.boomStyle && +P.taperOn && !+P.hullOn), dim: 'len' }],
        ['frBoomWaistZ', 'waist fore/aft',  -0.60, 0.60, 0.005,
         { when: P => !(+P.boomStyle && +P.taperOn && !+P.hullOn), dim: 'len' }],
        ['frBoomBotZ',   'bottom fore/aft', -0.60, 0.60, 0.005,
         { when: P => !(+P.boomStyle && +P.taperOn && !+P.hullOn), dim: 'len' }],
      ], 'open'],
      // the tail frame: the cone's roof and keel may go NEGATIVE now (the
      // playtest's 172: a tail cone below the datum)
      ['tail frame', [
        ['tailRoofY',    'top height',      -0.60, 1.20, 0.005,
         { when: P => !+P.boomStyle, dim: 'len' }],
        ['frTailWaistY', 'waist height',    -1.60, 1.80, 0.005,
         { when: P => !+P.boomStyle, dim: 'len', follow: 'tail.waistY' }],
        ['tailKeelY',    'bottom height',   -1.00, 0.60, 0.005,
         { when: P => !+P.boomStyle, dim: 'len' }],
        ['frTailTopW',   'top half-width',   0.00, 1.20, 0.005,
         { when: P => !+P.boomStyle && !(+P.topRound >= 1), dim: 'len', follow: 'tail.topW' }],
        ['tailHalfW',    'waist half-width', 0.02, 0.40, 0.002,
         { when: P => !+P.boomStyle, dim: 'len' }],
        // DC3-USER (the user, 1 Dec: the tail cone "was only a pillar originally, just aft the boom. Therefore it did not
        // have the ability to independently control its fore and aft edge loops"): THE CONE'S END on its own - its top,
        // bottom and half-width (the cap's loop); off (absent) = the end follows the front, as every build before
        ['tailEndOn',    'cone end on its own', 0, 1, 1, ['follows the front', 'its own'], { when: P => !+P.boomStyle, absent: 0 }],
        ['tailEndRoofY', 'end top height',   -0.60, 1.20, 0.005, { when: P => !+P.boomStyle && +P.tailEndOn, dim: 'len' }],
        ['tailEndKeelY', 'end bottom height', -1.00, 0.60, 0.005, { when: P => !+P.boomStyle && +P.tailEndOn, dim: 'len' }],
        ['tailEndHalfW', 'end half-width',   0.01, 0.40, 0.002, { when: P => !+P.boomStyle && +P.tailEndOn, dim: 'len' }],
        ['frTailBotW',   'bottom half-width', 0.00, 1.20, 0.005,
         { when: P => !+P.boomStyle, dim: 'len', follow: 'tail.botW' }],
        ['frTailTopZ',   'top fore/aft',    -0.60, 0.60, 0.005,
         { when: P => !+P.boomStyle, dim: 'len' }],
        ['frTailWaistZ', 'waist fore/aft',  -0.60, 0.60, 0.005,
         { when: P => !+P.boomStyle, dim: 'len' }],
        ['frTailBotZ',   'bottom fore/aft', -0.60, 0.60, 0.005,
         { when: P => !+P.boomStyle, dim: 'len' }],
      ], 'open'],
    ]],
    ['1 · global', [
      ['longerons', [
        ['bandH',     'waistband height', 0.01, 0.30, 0.002, { dim: 'len' }],
        ['crSill',    'sill crease',     0, 3, 0.05],
        ['crKeel',    'keel crease',     0, 3, 0.05],
        ['crCeil',    'roof crease',     0, 3, 0.05],
        ['ceilInset', 'ceiling inset ×', 0.20, 3.00, 0.01],
        ['ringPullIn','sill pull-in',    0.00, 0.15, 0.002],
      ], 'open'],
      // (THE RING EDITOR's per-ring offsets stood here until T2.1 — the
      // frames group above is their successor. Global roundness shapes
      // every section; the cowl loops keep their own widths.)
      ['rings', [
        ['topRound',  'top roundness',   0.00, 1.00, 0.01],
        ['botRound',  'bottom roundness',0.00, 1.00, 0.01],
        // the arc angles + CC compensation only act on a rounded section
        // (measured: inert at roundness 0/0 — G28 audit probe)
        ['topAngCeil','ceiling angle',   25, 70, 1,
         { when: P => +P.topRound > 0 || +P.botRound > 0 }],
        ['topAngRoof','roof angle',      55, 88, 1,
         { when: P => +P.topRound > 0 || +P.botRound > 0 }],
        ['ringCowl1W', 'cowl loop 1 width', -0.25, 0.25, 0.005],
        ['ringCowl2W', 'cowl loop 2 width', -0.25, 0.25, 0.005],
      ], 'open'],
      // HULL-B1 (futureDesigns/HULL-TYPES-2026-11.md): THE BOAT HULL - a reading of the same frames, not a second
      // body. The frames' bottom heights are the KEEL, their bottom widths the CHINE's half-beam, the waist the
      // gunwale; these rows are the boat's own (absent from spec.cage while the hull is off). The Undercarriage
      // tile's Hull option is the usual way in; the switch is here so the hull is reachable without it.
      ['boat hull', [
        ['hullOn',      'boat hull (the bottom planes)', 0, 1, 1, ['fuselage', 'boat hull']],
        ['hullBeta',    'deadrise at the step °',     0, 40, 0.5, { when: P => +P.hullOn }],
        ['hullBetaBow', 'deadrise at the bow °',      0, 60, 0.5, { when: P => +P.hullOn }],
        ['hullBetaA',   'deadrise aft of the step °', 0, 40, 0.5, { when: P => +P.hullOn }],
        ['hullSteps',   'step',                       0, 2, 1, ['stepless', 'one step', 'two steps'], { when: P => +P.hullOn }],
        // (HULL-B31: the second step - the Dornier Wal's)
        ['hullStep2Z',  'second step aft of the first', 0.2, 5, 0.01, { when: P => +P.hullOn && Math.round(+P.hullSteps) === 2, dim: 'len' }],
        ['hullHs2',     'second step depth', 0, 0.3, 0.005, { when: P => +P.hullOn && Math.round(+P.hullSteps) === 2, dim: 'len' }],
        // (HULL-B37: the range reaches the buoyant taper - the step on the hull or under the taper, one slider)
        ['hullStepZ',   'step, aft of the cabin frame', -1.50, 4.50, 0.01,
         { when: P => +P.hullOn && +P.hullSteps > 0, dim: 'len' }],
        ['hullHs',      'step depth',                 0.00, 0.25, 0.002,
         { when: P => +P.hullOn && +P.hullSteps > 0, dim: 'len' }],
        // HULL-B39: THE FLUTED BOTTOM (the EDO's "Batman", the Super Petrel's): concave arcs a side and a sharp keel ridge
        ['hullFlute',    'fluted bottom (ridge drop, of the half-beam)', 0, 0.45, 0.005, { when: P => +P.hullOn }],
        ['hullFluteN',   'flutes a side', 1, 2, 1, ['one arc, keel to chine', 'two arcs and a ridge'], { when: P => +P.hullOn && +P.hullFlute > 0 }],
        ['hullFluteAt',  'ridge across (of the half-beam)', 0.3, 0.8, 0.01, { when: P => +P.hullOn && +P.hullFlute > 0 }],   // (HULL-B46: one arch - its crown's station)
        ['hullFluteBow', 'flutes fade out by (of the forebody)', 0.35, 1, 0.01, { when: P => +P.hullOn && +P.hullFlute > 0 }],
        ['hullFluteAft', 'flutes kept aft of the step', 0, 1, 0.01, { when: P => +P.hullOn && +P.hullFlute > 0 }],
        // HULL-B39: the spray strakes on the forebody's bottom (_cage_float.js drawStrakes)
        ['hullStrakes',   'spray strakes a side', 0, 3, 1, { when: P => +P.hullOn }],
        ['hullStrakeW',   'strake width', 0.01, 0.10, 0.005, { when: P => +P.hullOn && +P.hullStrakes > 0, dim: 'm' }],
        ['hullStrakeLen', 'strakes run aft (of the forebody)', 0.2, 1, 0.01, { when: P => +P.hullOn && +P.hullStrakes > 0 }],
        // HULL-B12: the afterbody keel's run behind the step (the fit's; shallower carries a tail-heavy boat's stern)
        ['hullAftDeg',  'afterbody keel run °',       2, 12, 0.5, { when: P => +P.hullOn }],
        // HULL-B43: the belly's rocker - the keel rising from the cabin to a step under the buoyant taper
        ['hullRocker',  'belly rocker (rise to the step)', 0, 0.5, 0.005, { when: P => +P.hullOn && +P.hullSteps > 0, dim: 'len' }],
        // HULL-B44: the skirt - the chine standing out past the topsides, a lip overhanging the water
        ['hullSkirt',   'skirt (chine reach, of the half-beam)', 0, 0.3, 0.005, { when: P => +P.hullOn }],
        // HULL-B18: the tub's afterbody under the boom (a pod ending at its aft face: the Icon's, the SeaRey's)
        ['hullTubLen',  'afterbody under the boom', 0, 3, 0.01, { when: P => +P.hullOn, dim: 'len' }],
        ['hullTailCut', 'float tail cut straight (off its tip)', 0, 1.5, 0.005, { when: P => +P.hullOn && +P.boomStyle === 1 && !+P.boomTwin && +P.taperOn, dim: 'len', absent: 0 }],   // PETREL-LS
        // HULL-B19: sponsons on the hull's sides (the Icon's, the Seastar's, the Wal's)
        // (HULL-B29: 'planing wing roots' - a low wing's inner panel planes and floats: the Be-103's, the Equator's)
        ['hullSpon',    'sponsons', 0, 3, 1, ['none', 'stub wings', 'floats on the sides', 'planing wing roots (a low wing\'s own)'], { when: P => +P.hullOn }],
        ['hullSponC',   'stub mean chord', 0, 4, 0.01, { when: P => +P.hullOn && Math.round(+P.hullSpon) === 1, dim: 'len' }],
        ['hullSponK',   'stub / planing root span (of its chord)', 0.3, 2, 0.01, { when: P => +P.hullOn && [1, 3].includes(Math.round(+P.hullSpon)) }],
        ['hullSponT',   'stub thickness (of its chord)', 0.08, 0.4, 0.005, { when: P => +P.hullOn && Math.round(+P.hullSpon) === 1 }],
        ['hullSponTaper', 'stub tip taper', 0.2, 1, 0.01, { when: P => +P.hullOn && Math.round(+P.hullSpon) === 1 }],
        ['hullSponDih', 'stub dihedral °', -15, 15, 0.5, { when: P => +P.hullOn && Math.round(+P.hullSpon) === 1 }],
        ['hullSponX',   'sponsons forward of the step', -1.5, 2.5, 0.01, { when: P => +P.hullOn && [1, 2].includes(Math.round(+P.hullSpon)), dim: 'len' }],
        ['hullSponW',   'side floats outboard of the side', 0.1, 1.5, 0.01, { when: P => +P.hullOn && Math.round(+P.hullSpon) === 2, dim: 'len' }],
        ['hullSponKg',  'side float, each (displacement)', 0, 800, 1, { when: P => +P.hullOn && Math.round(+P.hullSpon) === 2, dim: 'kg' }],
        ['hullSponY',   'sponson keel over the step keel', -1, 2, 0.005, { when: P => +P.hullOn && [1, 2].includes(Math.round(+P.hullSpon)), dim: 'len' }],
        ['hullTubRise', 'its keel rise °', 0, 25, 0.5, { when: P => +P.hullOn && +P.hullTubLen > 0 }],
        ['hullTubEnd',  'its end beam (of the pod\'s)', 0.05, 1, 0.01, { when: P => +P.hullOn && +P.hullTubLen > 0 }],
        ['hullTubH',    'its depth (of the pod\'s)', 0.1, 1, 0.01, { when: P => +P.hullOn && +P.hullTubLen > 0 }],
        ['hullNoseBase', 'bow before the fit (0: not moved)', 0, 4, 0.01, { when: P => +P.hullOn && +P.hullNoseBase > 0, dim: 'len' }],
        // the boat's lateral stability (HULL-B3): strut tip floats under the wing - flown; not yet drawn here
        // (HULL-B26: 'buoyant wing tips' - the wing's own tip is the float: Wings > tip length / drop / fullness shape it,
        // the boat's fit sets them; the strut float's rows stand down)
        // (HULL-B28: 'outrigger hulls' - the Adventurer 333's pontoons, the Seagull's and MVP's side hulls: a bigger float
        // inboard, resting in the water, on a faired blade)
        ['hullTips',    'tip floats',                 0, 3, 1, ['none', 'on struts', 'buoyant wing tips (the wing\'s own tip)', 'outrigger hulls (on a faired blade)'], { when: P => +P.hullOn }],
        ['hullTipAt',   'tip floats at (of the semispan)', 0.30, 0.98, 0.01, { when: P => +P.hullOn && [1, 3].includes(Math.round(+P.hullTips)) }],
        // HULL-B45: under which plane the strut floats hang (a biplane: the second - the Super Petrel's lower wing)
        ['hullTipPlane', 'tip floats under', 0, 1, 1, ['the first plane', 'the second plane'], { when: P => +P.hullOn && +P.w2On && [1, 3].includes(Math.round(+P.hullTips)) }],
        ['hullTipLen',  'tip float length (0 = the family\'s own)', 0, 2.5, 0.01, { when: P => +P.hullOn && Math.round(+P.hullTips) === 1, absent: 0 }],   // (PETREL-LS)
        ['hullTipKg',   'tip float, each (displacement)', 0, 600, 1, { when: P => +P.hullOn && [1, 3].includes(Math.round(+P.hullTips)), dim: 'kg' }],
        ['hullTipY',    'tip float keel over the step keel', -1, 2.5, 0.005, { when: P => +P.hullOn && [1, 3].includes(Math.round(+P.hullTips)), dim: 'len' }],
      ], 'open'],
      ['conception', [
        // THE INTERIOR MASTER + its element flags. They live in the
        // BASE panel (_cage_ui) but this page REPLACES the tree, so
        // they were unreachable here — and the piper-cub preset sets
        // intOn 0, which then could not be undone (user 2026-08-19).
        ['intOn',     'interior',        0, 1, 1],
        ['intCons',   'construction',    0, 6, 1, ['composite', 'steel tube',
                                                  'plywood', 'aluminium', 'aluminium tube', 'glassfibre', 'soft shell']],   // G2047
        // ZERO SKIN (G26.4): the fuselage family omitted outright —
        // beyond the alpha slider; glass and all structure stay
        ['skinOn',    'fuselage skin',   0, 1, 1],
        ['glazeOn',   'glazing',         0, 1, 1],
        ['shellT',    'shell thickness', 0.01, 0.10, 0.002, { dim: 'len' }],
        ['skinT',     'skin thickness',  0, 0.06, 0.001, { dim: 'len' }],
        // G214: the skin's screws along the rings and rails (metres)
        ['memFast',   'member screws',   0, 1, 1],
        ['memPitch',  'screw pitch (m)', 0.01, 0.10, 0.001,
         { when: P => +P.memFast }],
        ['memDia',    'screw head (m)',  0.001, 0.008, 0.0001,
         { when: P => +P.memFast }],
        ['memRise',   'screw rise (m)',  0, 0.002, 0.00005,
         { when: P => +P.memFast }],
        ['intPillars','pillar bodies',   0, 1, 1],
        ['intFire',   'firewall',        0, 1, 1],
        // the fireproof sheet's seal band on the engine side (2026-09-03) —
        // a sealant joint, so the range is the one a sealant is applied in;
        // 0 retires it and takes the sheet out to the plate's own outline
        ['fireSealW', 'fire seal',       0, 0.04, 0.002,
         { dim: 'len', when: P => +P.intOn && +P.intFire }],
        ['intDash',   'dashboard',       0, 1, 1],
        // WEIGHT STUDY: no dash, the dials (57 mm) on a small pod on a stalk ahead of the stick (GEN_INSTR_POD)
        ['instPod',   'instrument pod (no dash)', 0, 1, 1, ['off', 'on'], { when: P => +P.intOn && !+P.intDash, absent: 0 }],
        // moved from "7 · boom" (user, G28): a conception concern
        ['intBulk',   'aft bulkhead',    0, 1, 1],
        // WITHIN THE PILLAR, as a fraction of it: -1 the forward face,
        // 0 where it has always sat, +1 the aft face.
        ['bulkZ',     'bulkhead station', -1, 1, 0.05,
         { when: P => +P.intOn && +P.intBulk }],
        // BULK-AT (the user 15 Nov, the C172 refit): the wall on the passengers' aft pillar (as always) or on the
        // taper's aft pillar - the baggage bay through the taper section. Absent at 0: no build changes
        ['bulkAt',    'bulkhead at',      0, 1, 1, ["the passengers' aft pillar", "the taper's aft pillar"],
         { when: P => +P.intOn && +P.intBulk, absent: 0 }],
        // AFT-BULKHEAD (the user 3 Nov: "focus on the aft bulkhead ... design interesting aft bulkheads"): the aft
        // wall's own rows (_cage_gen.js bulkWall; the lamp is _cage_light.js's). NOT IN THE DEFAULTS TABLE (G3570):
        // a build that never sets one saves no key and draws the plain panel as before
        ['bhStep',    'hat shelf (stepped)', 0, 1, 1, { when: P => bhWall(P), absent: 0 }],
        ['bhShelfY',  'shelf height over the waist', 0, 0.60, 0.005,
         { when: P => (bhWall(P) && (+P.bhStep || +P.bhTwoTone || +P.bhNet)) || bhSling(P), absent: 0.15, dim: 'len' }],
        ['bhShelfD',  'shelf depth',         0.05, 0.60, 0.005,
         { when: P => (bhWall(P) && +P.bhStep) || bhSling(P), absent: 0.25, dim: 'len' }],
        ['bhBevel',   'moulded bevel',       0, 0.15, 0.005, { when: P => bhWall(P), absent: 0, dim: 'len' }],
        ['bhTwoTone', 'light upper panel',   0, 1, 1, { when: P => bhWall(P), absent: 0 }],
        ['bhRelief',  'bas-relief',          0, 3, 1, ['none', 'pressed beads', 'rolled upholstery', 'framed panel'],
         { when: P => bhWall(P), absent: 0 }],
        ['bhReliefH', 'relief depth',        0.004, 0.03, 0.001, { when: P => bhWall(P) && +P.bhRelief, absent: 0.014, dim: 'len' }],
        ['bhFast',    'fasteners',           0, 2, 1, ['none', 'screws', 'rivets'], { when: P => bhWall(P), absent: 0 }],
        ['bhNet',     'cargo net',           0, 1, 1, { when: P => bhWall(P), absent: 0 }],
        ['bhLamp',    'wall lamp',           0, 3, 1, ['none', 'dome', 'LED strip', 'dome + strip'],
         { when: P => bhWall(P) && +P.lightOn, absent: 0 }],
        ['bhLampY',   'wall lamp drop',      0.02, 0.4, 0.005,
         { when: P => bhWall(P) && +P.lightOn && +P.bhLamp, absent: 0.035, dim: 'len' }],
        ['bhSling',   'open frame + sling',  0, 1, 1,
         { when: P => +P.intOn && +P.intBulk && Math.round(+P.intCons || 0) === 1, absent: 0 }],
        // (`cutParts` had a row here — retired 2026-09-14: the cut is
        // always on, and the stock cub had been born with it off)
      ]],
    ], 'open'],
    ['2 · engine', [
      // THE NOSE'S OWN ROWS MOVED TO THE NOSE (2026-09-11). The front finish
      // and the three loft curves shape the CAGE's nose cap — they exist
      // whether or not an engine is bolted to it, and _cage_parts has filed
      // them under the nose PART since 2026-09-03 while the panel kept them
      // here. The derived `configuration` select that used to be injected at
      // the top of this group went with them.
    ]],
    ['3 · nose', [
      ['noseW',     'width ×',         0.50, 1.50, 0.01],
      ['noseH',     'height ×',         0.05, 1.20, 0.01],
      ['noseDroop', 'droop',          -0.20, 0.60, 0.005],
      ['noseCrown', 'deck crown',      0.00, 1.00, 0.005],
      // (12 Nov, FIT-PROCEDURE: "the bottom roundness of the nose") the nose ring's bottom corners, chamfered (0) to square
      // (1) - a square cowl seals onto a square face; the top corners are the deck crease's ('deck crease', crSillNose)
      // QOL 1 (the user, 2 Dec): the nose ring's own roundness, the fuselage's 'rings' scale and names (0 the box, 1
      // round); the squareness and the crease below still shape its corners (absent 0: every nose as before)
      ['noseTopRound', 'top roundness',    0.00, 1.00, 0.01, { absent: 0 }],
      ['noseBotRound', 'bottom roundness', 0.00, 1.00, 0.01, { absent: 0 }],
      ['noseKeelSq', 'bottom squareness',  0.00, 1.00, 0.01, { absent: 0 }],
      // (QOL 1, the user 2 Dec: the nose's section shape grouped - its bottom and its deck corners side by side, the
      // windscreen's base after them)
      ['crSillNose','deck crease',     -1, 3, 0.05],
      ['wsBaseLift','windscreen base lift', 0.00, 0.80, 0.005],
      // THE TIP (user 2026-08-19: "the aero nose remains quite pointy").
      // The rows that decide it, inline (G28: less nesting): how far the
      // last ring collapses, how the taper curves into it, and whether
      // the cap edge is a CREASE — a fully-sharp cap edge on a
      // collapsed ring is the spike.
      ['noseTip',   'tip collapse',   0.00, 0.98, 0.01],
      // T2.3 (135): the collapse split — noseTip is the horizontal one
      ['noseTipV',  'tip collapse · vertical (-1 = same)', -1, 0.98, 0.01],
      // T2.3 (134): the nose joint band — the frame band between the twin
      // and the nose ring; off paints it as skin with no crease
      ['noseJointOn', 'nose joint band', 0, 1, 1],
      ['crNoseCap', 'tip sharpness',  0, 3, 0.05],
      ['crFrontCap','front cap crease', 0, 3, 0.05],
      // WHAT THE FRONT OF THE NOSE IS (2026-09-11, the user: "it should be
      // associated to the nose section, and should rather say firewall or
      // aerodynamic nose"). `noseFinish` was written by ONE derived selector
      // buried under `2 - engine` and labelled "engine nose-mounted / aero
      // nose" — a nose question filed under the engine, named after the
      // engine. It is a row here now, in the words the shape is in:
      //   firewall      the twin ring, the pillarFront band and the flat-ish
      //                 cap the game's cowl assembly bolts to
      //   aerodynamic   no aperture band; the loft ends in a small drooped
      //                 ring and a domed cap — the FINAL nose
      // The loft forces `aerodynamic` anyway wherever the engine is not on
      // the nose (cageSpec), so this row says what a nose-mounted build is
      // and gets out of the way of the ones that have no choice.
      ['noseFinish', 'nose front',    0, 1, 1, ['firewall', 'aerodynamic']],
      // G3510 (NEW-SHAPES-1): THE ROUND BODY — G19's aero nose, a row again.
      // The fuselage's full rings run on through the windscreen zone to the
      // front: no fold, no deck, one shapable cylinder (the frames and the
      // roundness rows act on every ring of it). A firewall front ends in the
      // engine face, an aerodynamic one in G19's point. The key keeps its
      // G19 name (`aeroNose`: it rides every saved build); the label says
      // what it builds.
      ['aeroNose',  'body front',     0, 1, 1, ['windscreen fold', 'full rings (round body)']],
      ['aeroWsLen', 'forward section length', 0.20, 2.50, 0.01, { when: P => +P.aeroNose, dim: 'len' }],
      ['aeroLen',   'front cone length', 0.10, 2.50, 0.01, { when: P => +P.aeroNose, dim: 'len' }],
      ['aeroTipW',  'front width ×',  0.05, 1.20, 0.01, { when: P => +P.aeroNose }],
      ['aeroTipH',  'front height ×', 0.05, 1.20, 0.01, { when: P => +P.aeroNose }],
      ['aeroDroop', 'front droop',   -0.30, 0.60, 0.005, { when: P => +P.aeroNose, dim: 'len' }],
      // NEW-SHAPES-1: the front's own bottom roundness (no default: a build that never set it keeps the shell's)
      ['aeroRound', 'front roundness (bottom)', 0, 1, 0.01, { when: P => +P.aeroNose }],
      // THE CAP'S LOFT, moved out of `2 - engine` with it: how many rings the
      // front closes with, how they ease into the last one and how far they
      // bulge on the way. `cowlLoops` runs to 5 now — an aerodynamic nose is
      // SEVERAL rings and two was not several.
      ['cowlLoops', 'front rings',    0, 5, 1],
      ['cowlEase',  'ring ease',      0.00, 1.00, 0.01],
      // T2.3 (84): the bottom's own ease (-1 = the deck's)
      ['cowlEaseBot', 'ring ease · bottom (-1 = same)', -1, 1.00, 0.01],
      ['cowlBulge', 'ring bulge',     0.85, 1.30, 0.005],
      // G3579 (DC3-2, the user 28 Oct): THE NOSE'S ROUNDNESS, one dial from a cone (0, the loft as it always was) to a
      // soft dome (1: the rings on a quarter-ellipse, spaced along the arc); with the tip collapsed and 'tip sharpness' 0
      // the tip has no point and no crease. Absent 0: every build before, ring for ring
      ['noseDome',  'nose roundness (cone → dome)', 0, 1, 0.01, { when: P => +P.noseFinish, absent: 0 }],
    ]],
    ['4 · cabin', [
      ['dimensions', [
        // seating starter select injected below
        // (11 Nov, FIT-PROCEDURE: from 0.10 - the pilot door is the quarter bay PLUS this bay, and a long windscreen
        // run (the PC-6's 45 deg A-pillar) left a door 0.92 m wide, through the first cabin window; the generator
        // always took any length - only the slider stopped at 0.30)
        ['pilotLen',  'length',         0.10, 2.00, 0.01, { dim: 'len' }],
        // (halfW / roofHalfW / roofY / keelY are the frames' REFERENCE
        // SECTION since T2.1; the lean rows became the frames' fore/aft)
        // WS-010: this is the section's bottom CORNER (the ring's floor level, the chine), not the cabin floor - that
        // is 'floor height' (floorUp) beside the length
        ['floorY',    'bottom corner height',  -1.20, 0.00, 0.005, { dim: 'len' }],
      ], 'open'],
      ['windows', [
        // (wsRun / wsTopOff are the windscreen frame's waist / top fore-aft)
        ['wsBaseBow', 'base bow',       0.00, 1.20, 0.01],
        ['wsCeilBow', 'ceiling bow',    0.00, 0.60, 0.005],
        // WS-TO-WAIST (15 Nov, the 172): the windscreen's strip under the glass (its waistband) glazed down to the waist
        ['wsToWaist', 'windscreen reaches', 0, 1, 1, ['the waistband', 'the waist (no strip)'], { absent: 0 }],
        // WS-SHOULDER (15 Nov, the 172: "a V ... the original is very much a U"): a shoulder column each side of the
        // screen - how far forward it comes (0 = on the straight pillar-to-centre line, 1 = level with the centre: a
        // flat front), and how far out it sits (a fraction of the pillar's half-width)
        ['wsShoulder',  'shoulders forward', 0, 1, 0.01, { absent: 0 }],
        ['wsShoulderX', 'shoulders out',     0.30, 0.95, 0.01, { when: P => +P.wsShoulder > 0, absent: 0.65 }],
        ['wsShoulderTop', 'shoulders at the top x', 0, 1, 0.01, { when: P => +P.wsShoulder > 0, absent: 1 }],
        // (16 Nov) how far forward at the screen's BASE (absent 1: full) - 0 keeps the base corner on the deck
        ['wsShoulderBase', 'shoulders at the base x', 0, 1, 0.01, { when: P => +P.wsShoulder > 0, absent: 1 }],
        // G2770 (the user: "the bubble glass option is misleading. It's more
        // like an additional adjourning, that should be hidden in real canopy
        // bubble mode"): the row hides under a bubble canopy (its value kept)
        // G3579 (DC3-2, the user 28 Oct: "the not so well-named 'bubble canopy' ... rename that option ... into 'glass
        // ceiling'"): the label only - the key stays `bubble` (it rides every saved build), and the canopy's own
        // 'bubble' (canopy 3) is the one that builds a bubble canopy
        ['bubble',    'glass ceiling',  0, 1, 1,
         { when: P => Math.round(+P.canopy || 0) !== 3 }],
        // T2.2: the glazing MATERIAL, one for the whole aeroplane (the look
        // and the ledger read it; the join carries it as cabin.glazingMat)
        ['glazeMat',  'glazing material', 0, 3, 1, ['acrylic', 'polycarbonate', 'glass', 'soft film (WEIGHT STUDY: a fifth of the sheet)']],
        ['skylight',  'skylight',       0, 1, 1],
        ['skyExt',    'sky extent',     0, 5, 1,
         { when: P => +P.skylight }],
        ['winSillPilot', 'window sill', 0, 0.9, 0.01],
        // (12 Nov, FIT-PROCEDURE) the pilot's glass a plain panel, to cut a DRAWN window through (4b · drawn windows)
        ['winPilotPanel', 'pilot window: a panel (draw it as a drawn window)', 0, 1, 1, { absent: 0 }],
        ['canopy',    'canopy',         0, 3, 1, ['closed', 'convertible',
                                                  'open', 'bubble']],
        // (the LS4, 13 Nov: the arch between the panes drawn as glass - a look only, the geometry and the physics untouched)
        ['canClear',  'canopy arch',    0, 1, 1, ['framed', 'clear (drawn as glass)'], { absent: 0 }],
        // THE CONSTRUCTION'S STRENGTH (GEN_CATEGORY, the user 15 Nov: "a category of rigidity the player should choose,
        // and not a slider ... clear options"): four words, the structure built and certified to it - normal (most light
        // aircraft), very light (an ultralight's own risk), strong (sailplanes), aerobatic; stronger is heavier
        ['certCat',   'construction', 0, 3, 1, ['normal', 'very light', 'strong (sailplanes)', 'aerobatic'],
         { absent: 0, note: 'how strong the structure is built: the loads it is made for and certified at (normal +3.8 g, very light +3.0, strong +5.3, aerobatic +6.0) - stronger is heavier' }],
        // THE LABEL IS THE SHAPE, NOT THE MECHANISM (NEW-AIRCRAFT §5.3):
        // a builder chooses what the top of the fuselage does behind the
        // cockpit — cabin roof running aft, or a turtledeck falling away.
        // THE KEY STAYS `mirror`: it names the machinery (the aft body gets
        // the nose's own control set), CAGE_AFT_SUB and the forever-split
        // read it, and it rides spec.cage into every saved build — renaming
        // the key is a migration, renaming the label is a string. Do not
        // "fix" the mismatch.
        ['mirror',    'body & deck',    0, 1, 1, ['cabin roof',
                                                  'turtledeck']],
        // measured (G28 audit): only acts on a bubble canopy over a
        // mirrored pod — the sailplane arceau
        ['arcFit',    'arceau fit',     0, 1, 1,
         { when: P => +P.canopy === 3 && +P.mirror }],
        ['bubH',      'bubble height',  0.2, 1.4, 0.01,
         { when: P => +P.canopy === 3 }],
        ['bubAt',     'bubble apex',    0.15, 0.85, 0.01,
         { when: P => +P.canopy === 3 }],
        ['bubW',      'bubble width',   0.8, 1.5, 0.01,
         { when: P => +P.canopy === 3 }],
        ['canLoops',  'canopy loops',   1, 3, 1,
         { when: P => +P.canopy === 3 }],
        // G439: a VIEW row (opts.view) - draws the loops as guide arcs; off by default
        ['_viewLoops', 'show loops',     0, 1, 1,
         { when: P => +P.canopy === 3, view: 'loops' }],
        ['bubH2',     'loop2 height',   0, 1.4, 0.01,
         { when: P => +P.canopy === 3 && +P.canLoops >= 2 }],
        ['bubAt2',    'loop2 apex',     0.15, 0.85, 0.01,
         { when: P => +P.canopy === 3 && +P.canLoops >= 2 }],
        ['bubW2',     'loop2 width',    0.8, 1.5, 0.01,
         { when: P => +P.canopy === 3 && +P.canLoops >= 2 }],
        ['bubH3',     'loop3 height',   0, 1.4, 0.01,
         { when: P => +P.canopy === 3 && +P.canLoops >= 3 }],
        ['bubAt3',    'loop3 apex',     0.15, 0.85, 0.01,
         { when: P => +P.canopy === 3 && +P.canLoops >= 3 }],
        ['bubW3',     'loop3 width',    0.8, 1.5, 0.01,
         { when: P => +P.canopy === 3 && +P.canLoops >= 3 }],
        ['rimW',      'joint size',     0.00, 0.04, 0.001, { dim: 'len' }],
        // G206: the strip's rise (x rimW) and the pane's step down behind it
        ['rimRise',   'rim rise',       0.05, 1, 0.01],
        ['paneInset', 'pane inset',     -0.01, 0.01, 0.0005, { dim: 'len' }],
        ['paneThick', 'pane edge',      0, 0.01, 0.0005, { dim: 'len' }],
        ['rimRivet',  'frame rivets',    0, 0.10, 0.005, { dim: 'len' }],
        // THE REVEAL. `winFrameW` gates the whole frame/recess pass, so it and
        // `winDepth` were unreachable and `doorDepth` did nothing while it sat
        // at 0. At 0 the windows are flush, as they were before this row.
        ['winFrameW', 'window frame',   0.00, 0.05, 0.002, { dim: 'len' }],
        ['winDepth',  'window recess',  0.00, 0.06, 0.002,
         { when: P => +P.winFrameW > 0, dim: 'len' }],
      ], 'open'],
      // G3511 (NEW-SHAPES-1, the user: "the sections holding the pilot and
      // second person should be identified as proper sections, and the
      // fuselage openings should be clean"): THE COCKPIT'S OWN OPENING, and the
      // rows every opening shares (each passenger bay opens on its own row).
      // (The shared rows show for the cockpit and bays 1-3: a 4th bay opened
      // alone keeps them hidden — GATE PARTS' one-flip sweep cannot reach a
      // switch that needs four bays AND reads as a discriminator.)
      ['opening', [
        ['cpOpen',    'open at the top', 0, 1, 1, ['closed', 'open']],
        ['openCut',   'opening cut',    0, 1, 1, ['above the ceiling rail', 'above the waistband'],
         { when: P => ['cpOpen', 'paxOpen1', 'paxOpen2', 'paxOpen3'].some(k => +P[k] > 0) }],
        ['openFore',  'decking ahead',  0.00, 0.60, 0.005, { when: P => ['cpOpen', 'paxOpen1', 'paxOpen2', 'paxOpen3'].some(k => +P[k] > 0), dim: 'len' }],
        ['openAft',   'decking behind', 0.00, 0.60, 0.005, { when: P => ['cpOpen', 'paxOpen1', 'paxOpen2', 'paxOpen3'].some(k => +P[k] > 0), dim: 'len' }],
        ['openRim',   'coaming roll',   0.00, 0.05, 0.001, { when: P => ['cpOpen', 'paxOpen1', 'paxOpen2', 'paxOpen3'].some(k => +P[k] > 0), dim: 'len' }],
        ['openScreen','screens',        0, 1, 1, { when: P => ['cpOpen', 'paxOpen1', 'paxOpen2', 'paxOpen3'].some(k => +P[k] > 0) }],
        ['openScreenH', 'screen height', 0.05, 0.50, 0.005,
         { when: P => (P => ['cpOpen', 'paxOpen1', 'paxOpen2', 'paxOpen3'].some(k => +P[k] > 0))(P) && +P.openScreen, dim: 'len' }],
        ['openScreenRake', 'screen rake', 0, 70, 1,
         { when: P => (P => ['cpOpen', 'paxOpen1', 'paxOpen2', 'paxOpen3'].some(k => +P[k] > 0))(P) && +P.openScreen }],
      ], 'open'],
      ['doors', [
        ['doorOn',    'pilot door',     0, 1, 1],
        ['doorSill',  'door sill',      0, 0.25, 0.002,
         { when: P => +P.doorOn, dim: 'len' }],
        // THE GAP, filed under the DOOR. `rimW` (the seal's gauge, in the
        // glazing group above) was the only control over how visible a door
        // is, which is why the user could not find it from the door.
        ['doorRim',   'door gap',       0.004, 0.06, 0.001,
         { when: P => +P.doorOn, dim: 'len' }],
        ['rimDoor',   'draw the gap',   0, 1, 1,
         { when: P => +P.doorOn }],
        // G207: the recess is the cut door's step back now (and still the
        // reveal's depth when that pass is on)
        ['doorDepth', 'door recess',    0, 0.06, 0.001,
         { when: P => +P.doorOn, dim: 'len' }],
        // G2770: the label says what it does (it was 'deep jamb' - the user
        // asked what that is): the door cut on down through the floor band
        ['doorDeep',  'door reaches the floor', 0, 1, 1, { when: P => +P.doorOn }],
        // define the door, then take it away: the open doorway stays,
        // jambs and structure built as if it were hung
        ['doorGone',  'door removed',   0, 1, 1,
         { when: P => +P.doorOn }],
      ]],
      ['cockpit', [
        // (16 Nov 2026, the LS4 - the user: "The dash in the real plane really protrudes ... maybe 40, even 50
        // centimeters": a sailplane's instrument pod reaches back over the pilot's knees - the range 0.30 -> 1.00; a
        // range only clamps the slider)
        ['dashBack',  'dash setback',   0.01, 1.00, 0.005,
         { when: P => +P.intOn && +P.intDash, dim: 'len' }],
        ['dashLip',   'dash lip',       0.01, 0.10, 0.002,
         { when: P => +P.intOn && +P.intDash }],
        ['dashDepth', 'dash depth',     0.05, 0.80, 0.01,
         { when: P => +P.intOn && +P.intDash, dim: 'len' }],
        ['dashCrown', 'dash crown',     0, 0.30, 0.005,
         { when: P => +P.intOn && +P.intDash }],
        // G3340 THE ARCH: the glareshield, its lip and two cheeks with a
        // straight forward edge, open underneath (the default for new
        // builds); 'box' is the closed dash every older build keeps
        ['dashStyle', 'dash style',     0, 1, 1, ['box', 'arch'],
         { when: P => +P.intOn && +P.intDash }],
        ['dashLegs',  'arch legs',      0, 2, 1, ['to the panel', 'to a rail', 'to the floor'],
         { when: P => +P.intOn && +P.intDash && +P.dashStyle === 1 }],
        // THE INSTRUMENT HOOD (GEN_OUTFIT.hoodKgM2, the user 16 Nov: "like the real LS4 hood"): the panel and the
        // glareshield moulded as one deep glass hood - weighed as the shell the depth row draws, not a flat board
        ['dashHood',  'instrument hood (moulded)', 0, 1, 1, ['off', 'on'], { when: P => +P.intOn && +P.intDash, absent: 0 }],
      ]],
      // THE SHOULDER (G325): the sill trim — an L-section sheet from the
      // window transition W inboard and H down, from the dash aft. On for
      // every build; the run says where it stops (the cabin pillar behind
      // the pilot, or through the passenger bays).
      ['sill shoulder', [
        ['shoulderOn',  'sill shoulder',  0, 1, 1],
        ['shoulderW',   'shoulder lip',   0.03, 0.14, 0.005,
         { when: P => +P.shoulderOn, dim: 'len' }],
        ['shoulderH',   'shoulder drop',  0.05, 0.60, 0.01,
         { when: P => +P.shoulderOn, dim: 'len' }],
        ['shoulderT',   'shoulder gauge', 0.001, 0.004, 0.0005,
         { when: P => +P.shoulderOn, dim: 'len' }],
        ['shoulderLip', 'bottom lip',     0, 0.06, 0.002,
         { when: P => +P.shoulderOn, dim: 'len' }],
        ['shoulderRun', 'shoulder run',   0, 1, 1, ['pilot bay', 'whole cabin'],
         { when: P => +P.shoulderOn }],
      ]],
      // THE DOOR INNER PANEL (G3xx): the user's second option, off by
      // default — a padded board inside each door from the shoulder's leg
      // (or the glass) to the door's bottom, standing off whatever the
      // door's inside is, with a map pocket.
      ['door panel', [
        ['doorPanelOn',     'door panel',     0, 1, 1, { when: P => +P.doorOn || +P.doorPax }],
        ['doorPanelT',      'panel gauge',    0.003, 0.02, 0.001,
         { when: P => +P.doorPanelOn, dim: 'len' }],
        ['doorPanelGap',    'panel stand-off', 0.002, 0.03, 0.001,
         { when: P => +P.doorPanelOn, dim: 'len' }],
        ['doorPanelMargin', 'edge margin',    0.01, 0.10, 0.005,
         { when: P => +P.doorPanelOn, dim: 'len' }],
        ['doorPanelPocket', 'map pocket',     0, 1, 1, { when: P => +P.doorPanelOn }],
      ]],
      // CABIN-INTERIOR (the user 2-3 Nov: "more detail on the top of the cabin, which is currently a box ... what you
      // see through windows"; the first cut, 3 Nov 08:40: the headliner, the upper wall trim, the overhead console).
      // NOT IN THE DEFAULTS TABLE (G3570, as floorUp): a build that never turns one on saves no key and draws as before
      ['headliner', [
        ['hdlOn',       'headliner',        0, 1, 1, { when: P => +P.intOn, absent: 0 }],
        ['hdlDepth',    'headliner depth (padded, m; 0 = the skin)', 0, 0.15, 0.005, { when: P => +P.intOn && +P.hdlOn, absent: 0, dim: 'len' }],   // CAR-3
        ['wallTrimOn',  'upper wall trim',  0, 1, 1, { when: P => +P.intOn, absent: 0 }],
        ['ohConsoleOn', 'overhead console', 0, 1, 1,
         { when: P => +P.crewOn && Math.round(+P.canopy || 0) === 0, absent: 0 }],
      ]],
    ], 'open'],
    // aft half of the mirrored pod — the FULL front control set,
    // duplicated (user ruling). FOREVER-SPLIT: the aft params take a
    // one-shot copy of the front when the pod comes on; the "= front"
    // button each row now carries is that same gesture made visible
    // (the rows only exist with the pod on — rec §2's `when`)
    ['3b · aft deck', [
      ['aftNoseLen',  'length',        -1, 2.5, 0.01],
      ['aftNoseW',    'width ×',       -1, 1.5, 0.01],
      ['aftNoseH',    'height ×',       -1, 1.2, 0.01],
      ['aftDroop',    'droop',         -1, 0.6, 0.005],
      ['aftNoseCrown','deck crown',    -1, 1.0, 0.005],
      ['aftWsBaseLift','w/s base lift',-1, 0.8, 0.005],
      ['aftRingNoseTop','deck end lift',-1, 0.6, 0.005],
      ['aftRingNoseBot','deck end bottom',-1, 0.35, 0.005],
      ['aftNoseTip', 'tip point',      -1, 0.98, 0.01],
      ['aftNoseTipV', 'tip point · vertical', -1, 0.98, 0.01],
      ['aftCrSillNose','deck crease',  -1, 3, 0.05],
      ['aftRingCowl1W','cowl 1 width', -1, 0.25, 0.005],
      ['aftRingCowl2W','cowl 2 width', -1, 0.25, 0.005],
      ['aftCowlLoops','cowl loops',    -1, 2, 1],
      ['aftCowlEase', 'cowl ease',     -1, 1.0, 0.01],
      ['aftCowlEaseBot', 'cowl ease · bottom', -1, 1.0, 0.01],
      ['aftCowlBulge','cowl bulge',    -1, 1.3, 0.005],
    ], { when: P => +P.mirror }],
    ['4b · aft cabin', [
      ['aftPilotLen', 'cockpit len',   -1, 2.0, 0.01],
      ['aftWsRun',    'screen run',    -1, 2.0, 0.01],
      ['aftWsTopOff', 'screen top off',-1, 0.5, 0.005],
      ['aftWsBaseBow','base bow',      -1, 1.2, 0.01],
      ['aftWsCeilBow','ceil bow',      -1, 0.6, 0.005],
      ['aftRingWinW','window width',   -1, 0.25, 0.005],
      ['aftRingScrW','screen width',   -1, 0.25, 0.005],
    ], { when: P => +P.mirror }],
    // THE CREW LAYER (cage5): seats, controls, occupants — a disjoint THREE
    // layer over the cage (never in the mesh, the gates or the OBJ).
    ['4c · crew & controls', [
      ['seats', [
        ['crewOn',    'crew layer',     0, 1, 1],
        // SEATS (2026-11-02): the seat library's presets, SEAT_PRESETS order (tools/_seat_gen.js; GATE SEATS)
        ['seatType',  'seat type',      0, 14, 1, SEAT_TYPE_LABELS],
        // G180: the ROW — one abreast or two — in the cockpit AND in every
        // passenger bay. Tandem is retired: it is 'single' with a bay
        // (cageFromSpec reads an older file's 2 as 0).
        ['seatLayout','row',            0, 1, 1, ['single', 'side-by-side']],
        // G3515 (NEW-SHAPES-1, the user: "have an option in the seat section to
        // designate back seat as pilot seat"): a tandem's PILOT IN BAY 1 - the
        // stick, the pedals, the throttle and the panel go with them; the front
        // seat takes bay 1's passenger ('bay 1 seated'), with nothing in front
        ['pilotRear', 'pilot\'s seat', 0, 1, 1, ['the front (cockpit)', 'the rear (bay 1)'],
         { when: P => +P.seatLayout !== 1 && +P.paxCount >= 1 }],
        // DC3-2 (G3573, the user 25 Oct: "a very flexible seat height ... for such a big plane, big freedom on the seat
        // arrangements and sliders"): the ranges a 29 m airliner's cockpit needs (a high cockpit floor, a long one), the
        // light aeroplanes' values inside them - a range only clamps the slider, so no saved build moves
        ['seatZ',     'fore / aft', -1.50, 1.50, 0.005],
        ['seatH',     'up / down (squab height)', 0.00, 1.50, 0.005],
        ['seatRake',  'back recline',   0, 60, 0.5],
        ['seatTilt',  'squab recline',  -10, 40, 0.5],
        // SEAT-WIDTH (the user 21 Nov: "Seats lack a width setting"): the preset's calibrated width x, every seat aboard;
        // the cabin's room still caps it (absent at 1)
        ['seatW',     'seat width ×',   0.60, 1.60, 0.01],
        ['seatGap',   'sbs seat gap',   0.18, 1.20, 0.005,
         { when: P => +P.seatLayout === 1 }],
      ], 'open'],
      // the second seat's own set — the sentinel (-1 = follows the front
      // seat, resolved live by the crew layer) is now a visible LINK
      // checkbox; unticking writes the front seat's value into the slider
      // G180: these are the PASSENGER seats' rows — every seat in a passenger
      // bay, one set for all of them (the cockpit's two seats are the set
      // above). `paxSeatZ` places the row inside its bay off the bay's own
      // aft ring, the way `seatZ` places the pilot's off the cockpit's.
      ['passenger seats', [
        // SEATS (2026-11-02, the user: "maybe that should be a flag too, pilot and passenger seats"): the cabin's own
        // seat type. NOT IN THE DEFAULTS TABLE (absent = -1 = as the pilots', or the pilots' preset's own cabin seat):
        // a build that never moved it saves no key
        ['paxSeatType', 'seat type', -1, 14, 1, ['as the pilots\''].concat(SEAT_TYPE_LABELS),
         { when: P => +P.crewOn && +P.paxCount > 0, absent: -1 }],
        ['paxSeatZ',  'fore / aft in bay', -1.50, 1.50, 0.005,
         { when: P => +P.crewOn && +P.paxCount > 0 }],
        ['paxGap',    'sbs seat gap (passengers; absent = the pilots\')', 0.18, 1.20, 0.005,
         { when: P => +P.crewOn && +P.paxCount > 0 && +P.paxAbreast >= 2 }],   // CAR-3
        ['seat2H',    'squab height',  -1, 1.50, 0.005,
         { link: { sentinel: -1, from: 'seatH', test: v => v < 0 } }],
        ['seat2Rake', 'back recline',  -1, 60, 0.5,
         { link: { sentinel: -1, from: 'seatRake', test: v => v < 0 } }],
        ['seat2Tilt', 'squab recline', -1, 40, 0.5,
         { link: { sentinel: -1, from: 'seatTilt', test: v => v < 0 } }],
        // G3573: ROWS IN A BAY - a bay seated one row (its back off the bay's aft ring) is every build before; an airliner's
        // bay holds several at a pitch (the DC-3's 0.86-0.97 m, 7 rows of 2 + 1 in 9 m). Rows that would stand past the
        // bay's front ring are not drawn. NOT IN THE DEFAULTS TABLE (absent = one row, the pitch 0.86 m, the aisle 0.45 m,
        // a seat 0.50 m wide): a build that never moved them saves no key
        ['paxRows',   'rows in a bay',  1, 8, 1, { when: P => +P.crewOn && +P.paxCount > 0, absent: 1 }],
        ['paxPitch',  'row pitch',      0.55, 1.50, 0.005, { when: P => +P.crewOn && +P.paxCount > 0 && +P.paxRows > 1, absent: 0.86 }],
        ['paxAisle',  'aisle width',    0.20, 1.20, 0.005, { when: P => +P.crewOn && +P.paxCount > 0 && +P.paxAbreast >= 4, absent: 0.45 }],
        ['paxSeatW',  'seat width',     0.38, 0.80, 0.005, { when: P => +P.crewOn && +P.paxCount > 0 && +P.paxAbreast >= 4, absent: 0.50 }],
      ], { when: P => +P.crewOn && +P.paxCount > 0 }],
      // ONE controls folder (G28: the three position subfolders merged —
      // each control's position rows sit right under its selector,
      // existing only while that control is fitted). 3-axis shifts off
      // the auto-laced place: +x pilot's left, +y up, +z toward the
      // nose. 0 = as laced.
      ['controls', [
        // WEIGHT STUDY L3 (12 Nov, the user: "they should be fitted in the tubes ... no central levers"): the runs' kind -
        // the billed rate per metre of reach (GEN_OUTFIT.ctlKgM / ctlKgMLight); latent at 0
        ['ctlRuns',   'control runs',   0, 1, 1, ['cables and torque tubes', 'light: push-pull carbon rods, Dyneema'], { absent: 0 }],
        ['ctlStick',  'pitch/roll',     0, 4, 1, ['stick between legs',
                                                  'yoke', 'side stick R',
                                                  'none', 'steering wheel (car)']],
        // CAR-3: the steering wheel's size, its column's rake up toward the driver, the hub's reach off the dash
        ['steerD',    'steering wheel diameter', 0.25, 0.60, 0.005,
         { when: P => +P.crewOn && +P.ctlStick === 4, absent: 0.42, dim: 'len' }],
        ['steerRake', 'steering column rake (deg up)', 0, 70, 1,
         { when: P => +P.crewOn && +P.ctlStick === 4, absent: 22 }],
        ['steerReach', 'steering hub off the dash', 0.08, 0.80, 0.005,
         { when: P => +P.crewOn && +P.ctlStick === 4, absent: 0.34, dim: 'len' }],
        // (G3573: the controls follow a seat that may now stand a metre higher and further: their ranges doubled)
        ['stickX',    'stick left',    -0.90, 0.90, 0.005,
         { when: P => +P.crewOn && +P.ctlStick !== 3 }],
        ['stickY',    'stick up',      -0.60, 1.20, 0.005,
         { when: P => +P.crewOn && +P.ctlStick !== 3 }],
        ['stickZ',    'stick fwd',     -0.80, 1.00, 0.005,
         { when: P => +P.crewOn && +P.ctlStick !== 3 }],
        ['stickLen',  'stick length',   0.10, 1.20, 0.005,
         { when: P => +P.crewOn && +P.ctlStick !== 3 }],
        // G446.2: the wheel's stand-off from the dash face (the hub's face to the plate)
        ['yokeGap',   'yoke off the dash', 0.02, 0.80, 0.005,
         { when: P => +P.crewOn && +P.ctlStick === 1 }],
        // WS-148: the whole yoke up or down the panel (collar, column, wheel); ABSENT = 0, the yoke where it always was
        ['yokeH',     'yoke height',   -0.40, 0.40, 0.005,
         { when: P => +P.crewOn && +P.ctlStick === 1, absent: 0, dim: 'len' }],
        // a double bend: the grip this much nearer the seat than the base
        ['stickCrank', 'stick crank',   0, 0.20, 0.005,
         { when: P => +P.crewOn && +P.ctlStick === 0 }],
        ['ctlThr',    'throttle',       0, 5, 1, ['left wall lever',
                                                  'dash push-pull',
                                                  'console quadrant',
                                                  'none',
                                                  'on the shoulder',       // G344
                                                  'through the shoulder']],
        ['thrX',      'throttle left', -1.20, 1.20, 0.005,
         { when: P => +P.crewOn && +P.ctlThr !== 3 }],
        ['thrY',      'throttle up',   -0.70, 1.20, 0.005,
         { when: P => +P.crewOn && +P.ctlThr !== 3 }],
        ['thrZ',      'throttle fwd',  -1.00, 1.20, 0.005,
         { when: P => +P.crewOn && +P.ctlThr !== 3 }],
        ['thrLen',    'lever length',   0.04, 0.80, 0.005,
         { when: P => +P.crewOn && +P.ctlThr !== 3 }],
        ['ctlPed',    'pedals',         0, 2, 1, ['none', 'tube on a bar',   // G331
                                                  'pierced alloy plate']],
        ['pedalZ',    'pedal distance', 0.40, 2.00, 0.005,
         { when: P => +P.crewOn && +P.ctlPed }],
        ['pedalH',    'pedal height',   0.00, 1.20, 0.005,
         { when: P => +P.crewOn && +P.ctlPed }],
        ['pedalSpread','pedal spread',  0.05, 0.60, 0.005,
         { when: P => +P.crewOn && +P.ctlPed }],
        ['pedalAngle','pedal angle',    0, 60, 1,
         { when: P => +P.crewOn && +P.ctlPed }],
        // G335; WS-030: shown only where flaps are fitted (the crew layer's CAGE_FLAPS_FITTED)
        ['flapCtl',   'flaps',           0, 1, 1, ['floor lever', 'dash switch'],
         { when: P => !window.CAGE_FLAPS_FITTED || window.CAGE_FLAPS_FITTED(P) }],
        // T2.3 (18): the floor lever's two axes — offsets from its default
        // spot beside the seat (+x the pilot's left, +z forward); the height
        // follows the floor at the new station, the base plate stays inside
        // the wall
        ['flapX',     'flap lever left', -0.80, 0.80, 0.005,
         { when: P => +P.crewOn && +P.flapCtl === 0 && (!window.CAGE_FLAPS_FITTED || window.CAGE_FLAPS_FITTED(P)), dim: 'len' }],
        ['flapZ',     'flap lever fore', -0.80, 0.80, 0.005,
         { when: P => +P.crewOn && +P.flapCtl === 0 && (!window.CAGE_FLAPS_FITTED || window.CAGE_FLAPS_FITTED(P)), dim: 'len' }],
        // G331: the trim wheel's own place (offsets from its wall seat: +x
        // the pilot's left, +y up, +z forward)
        ['trimX',     'trim wheel left', -0.60, 0.60, 0.005],
        ['trimY',     'trim wheel up',   -0.60, 1.20, 0.005],
        ['trimZ',     'trim wheel fwd',  -0.90, 0.90, 0.005],
        // G2791 (the user's garage review, 18 Oct: "controls for the parking
        // brake's location, and for any other dashboard control"): the two
        // that had no place of their own, as offsets from where they are
        // drawn today (+x the pilot's left, +y up, +z forward)
        ['parkX',     'parking brake left', -0.60, 0.60, 0.005, { when: P => +P.crewOn }],
        ['parkY',     'parking brake up',   -0.40, 0.80, 0.005, { when: P => +P.crewOn }],
        ['parkZ',     'parking brake fwd',  -0.40, 0.60, 0.005, { when: P => +P.crewOn }],
        ['fselX',     'fuel selector left', -0.60, 0.60, 0.005, { when: P => +P.crewOn }],
        ['fselY',     'fuel selector up',   -0.60, 0.80, 0.005, { when: P => +P.crewOn }],
        ['fselZ',     'fuel selector fwd',  -1.20, 1.20, 0.005, { when: P => +P.crewOn }],
        ['consoleOn', 'centre console', 0, 1, 1],
        // G331: THE FLOOR — cut from the cabin at the sill's height (+ the
        // lift); every seat, pedal and console stands on it
        ['floorOn',   'floor',          0, 1, 1],
        ['floorLift', 'boards over the sill (fine)', -0.10, 0.20, 0.005,
         { when: P => +P.crewOn && +P.floorOn }],
        // G3570 (DC3-2, the user 24 Oct: "in such plane, I guess the floor is quite high up in the fuselage, with the
        // storage below ... a control to get the floor higher up. Right now, pilots and passengers are buried"): THE
        // CABIN FLOOR'S HEIGHT, metres. It lifts the door sills (so the doors, the floor cut at the sill, every seat,
        // pedal and occupant on it follow), the step's climb, and the flown occupants' and floor's mass with them
        // (cabin.floorUp, 61_gen_frame). NOT IN THE DEFAULTS TABLE: a build that never moved it carries no key (G377's
        // re-save writes every row the page knows - this one only once it is set), so no saved build changes by a byte;
        // the row shows 0 while it is absent (`absent`, _cage_ui mkRow / syncSliders)
        ['floorUp',   'floor height', 0, 1.20, 0.005, { when: P => +P.crewOn, absent: 0 }],
      ], 'open'],
      // G180: WHO IS ABOARD is per SECTION. The cockpit's second seat is
      // here with the pilot; each passenger bay's row is the bay's own
      // (`5 · passengers` below). A filled seat is a body drawn AND 80 kg
      // billed where the seat is; the retired all-seats switch (every seat
      // filled or none) is migrated in cageFromSpec.
      ['aboard', [
        // the pilot (the racer, G3700: no select) is seated and billed
        ['pilOn',     'pilot aboard',   0, 1, 1],
        // WHO SITS BESIDE THEM (G204/G204.1): mixed crew (the characters
        // rotate through every seat aboard, the passengers included) or one
        // declared character (src/chars/, tools/chars_table.py order — the
        // manifests load ahead of this page, so the list is read here, once)
        ['cabOcc',    'co-pilot seated', 0, 1, 1,
         { when: P => +P.crewOn && +P.seatLayout === 1 }],
        ['cabWho',    'co-pilot',       0, CAB_NAMES.length - 1, 1, CAB_NAMES,
         { when: P => +P.crewOn && +P.seatLayout === 1 && +P.cabOcc }],
      ], 'open', { when: P => +P.crewOn }],
      ['pilot pose', [
        // G3700: no stature row - every character sits at its own height
        ['pilElbows', 'elbows in/out', -0.25, 0.25, 0.005],
        ['pilKnees',  'knees in/out',  -0.25, 0.25, 0.005],
        ['pilRecline','recline offset',-15, 25, 0.5],
        ['pilHandGrip','hand on grip',  0, 0.16, 0.005,
         { when: P => !+P.pilHandsApart }],
        // G205: how far the fingers close (0 flat, 1 a fist; a character
        // only), and the pilot's breathing/glancing amplitude off the
        // sitting-idle clip (0 = a statue)
        ['pilFist',   'fist closed',    0, 1, 0.05,
         { when: P => !+P.pilHandsApart }],
        // G3875 (the user, 29 Oct: "the hand control for the stick should allow for some fore-aft adjustment,
        // because right now the stick is not perfectly held"): metres along the pilot's own forward, the stick hand only
        ['pilStickFwd', 'stick hand fore/aft', -0.08, 0.08, 0.005],
        // SIT-OFFSET (the user 21 Nov: "seat the pilot correctly in any seat, the position of his bottom"): metres on
        // the seat, fore / aft (+ forward) and up / down; the hands and feet follow onto the controls (absent at 0)
        ['pilSitZ',   'bottom fore/aft', -0.15, 0.15, 0.005],
        ['pilSitY',   'bottom up/down',  -0.10, 0.10, 0.005],
        // G2797 (the user's garage review, 18 Oct: "hand controls applied per
        // hand"): the two hands set apart - each one's fist and its place on
        // the grip; off, both follow the two rows above
        ['pilHandsApart', 'each hand its own', 0, 1, 1],
        ['pilFistL',  'left fist closed',  0, 1, 0.05, { when: P => !!+P.pilHandsApart }],
        ['pilFistR',  'right fist closed', 0, 1, 0.05, { when: P => !!+P.pilHandsApart }],
        ['pilGripL',  'left hand on grip',  0, 0.16, 0.005, { when: P => !!+P.pilHandsApart }],
        ['pilGripR',  'right hand on grip', 0, 0.16, 0.005, { when: P => !!+P.pilHandsApart }],
        // G2798 (the user, 19 Oct: "put the movement at 1 by default, and it's
        // fine"): the pilot's idle motion is 1 in the defaults and every preset
        // (it was 0.5); a build that saved its own value keeps it
        ['pilIdle',   'idle motion',    0, 1, 0.05],
      ], 'open', { when: P => +P.crewOn }],
      // one pose for every passenger (G180, the user: every passenger sits
      // the same way); a passenger holds no control, so the reach rows above
      // do not apply
      ['passenger pose', [
        ['paxRecline','recline offset',-15, 25, 0.5],
        // SIT-OFFSET: the co-pilot's and every passenger's bottom on the seat (absent at 0)
        ['paxSitZ',   'bottom fore/aft', -0.15, 0.15, 0.005],
        ['paxSitY',   'bottom up/down',  -0.10, 0.10, 0.005],
        // G205: the feet, placed without pedals — fore-aft from the seat
        // back, height over the bay floor, half-spread (metres); and the
        // upper-body idle clip's weight
        ['paxFeetOn', 'feet placed',    0, 1, 1],
        ['paxFeetZ',  'feet forward',   0.15, 0.95, 0.01,
         { when: P => +P.crewOn && +P.paxCount > 0 && +P.paxFeetOn }],
        ['paxFeetY',  'feet height',    0, 0.45, 0.01,
         { when: P => +P.crewOn && +P.paxCount > 0 && +P.paxFeetOn }],
        ['paxFeetX',  'feet apart',     0, 0.35, 0.005,
         { when: P => +P.crewOn && +P.paxCount > 0 && +P.paxFeetOn }],
        ['paxIdle',   'idle motion',    0, 1, 0.05],
      ], 'open', { when: P => +P.crewOn && +P.paxCount > 0 }],
    ], 'open'],
    // =====================================================================
    // THE DRAWN WINDOWS (T2.2, 2026-09-22): three independent rows of windows
    // knife-cut anywhere on the shell — the taper and the boom included —
    // each a rounded QUAD by construction (width, top width x, top shift,
    // four corner radii) or an oval, at absolute stations. Row 1 is the
    // passenger bay's old drawn-windows keys; a window that overlaps an
    // earlier one is refused (never cut) until it is moved.
    // =====================================================================
    ['4b · drawn windows', [
      ['row 1', [
        ['paxWinN',     'windows',         0, 24, 1,   // (DC3-USER 1 Dec: no fixed 4 - the DC-3 has 7; an overlap is refused, never cut)
         { note: P => { const R = (window.CAGE_UI && window.CAGE_UI.windowsRefused) || [];
                        const own = R.filter(w => w.row === 1 && /^quad:/.test(w.refused || ''));
                        if (own.length) return own.map(w => 'window ' + (w.i + 1) + ': ' + w.refused.slice(6)).join('; ');
                        const k = R.filter(w => w.row === 1).length;
                        return k ? k + (k > 1 ? ' overlap earlier windows' : ' overlaps an earlier window') + ' — not cut until moved' : ''; } }],
        ['paxWinShape', 'shape',           0, 2, 1, ['rounded', 'oval', 'quad'], { when: P => +P.paxWinN > 0 }],
        // WINDOWS-FREE: the free quad's four corners, side view, each following the rectangle until moved
        ...quadRows('paxWin'),
        ['paxWinZ',     'first station',  -6.0, 3.5, 0.01, { when: P => +P.paxWinN > 0, dim: 'len' }],
        ['paxWinPitch', 'pitch',           0.2, 1.5, 0.01, { when: P => +P.paxWinN > 1, dim: 'len' }],
        ['paxWinY',     'centre height',  -1.0, 1.2, 0.01, { when: P => +P.paxWinN > 0, dim: 'len' }],
        ['paxWinW',     'width',           0.05, 1.5, 0.01, { when: P => +P.paxWinN > 0, dim: 'len' }],
        ['paxWinH',     'height',          0.05, 1.0, 0.01, { when: P => +P.paxWinN > 0, dim: 'len' }],
        ['paxWinTopK',  'top width ×',     0.0, 2.0, 0.01, { when: P => +P.paxWinN > 0 && !+P.paxWinShape }],
        ['paxWinSkew',  'top shift',      -0.6, 0.6, 0.005, { when: P => +P.paxWinN > 0 && !+P.paxWinShape, dim: 'len' }],
        ['paxWinR',     'corner radius',   0.0, 0.45, 0.005, { when: P => +P.paxWinN > 0 && +P.paxWinShape !== 1, dim: 'len' }],
        ['paxWinR1',    'radius · fwd top',   -0.01, 0.45, 0.005,
         { when: P => +P.paxWinN > 0 && +P.paxWinShape !== 1, dim: 'len', link: { sentinel: -1, from: 'paxWinR', test: v => v == null || v < 0 } }],
        ['paxWinR2',    'radius · aft top',   -0.01, 0.45, 0.005,
         { when: P => +P.paxWinN > 0 && +P.paxWinShape !== 1, dim: 'len', link: { sentinel: -1, from: 'paxWinR', test: v => v == null || v < 0 } }],
        ['paxWinR3',    'radius · aft bottom', -0.01, 0.45, 0.005,
         { when: P => +P.paxWinN > 0 && +P.paxWinShape !== 1, dim: 'len', link: { sentinel: -1, from: 'paxWinR', test: v => v == null || v < 0 } }],
        ['paxWinR4',    'radius · fwd bottom', -0.01, 0.45, 0.005,
         { when: P => +P.paxWinN > 0 && +P.paxWinShape !== 1, dim: 'len', link: { sentinel: -1, from: 'paxWinR', test: v => v == null || v < 0 } }],
        ['paxWinDepth', 'reveal depth',    0.0, 0.03, 0.001, { when: P => +P.paxWinN > 0, dim: 'len' }],
        // BUBBLE-WINDOWS (the user 7 Nov): blown out into a blister this far at its centre (0 = the flat pane, set in)
        ['paxWinBulge', 'bubble',          0.0, 0.2, 0.005, { when: P => +P.paxWinN > 0, absent: 0, dim: 'len' }],
        // WIN-TOP (16 Nov, the 172): the row drawn in plan and cut down onto the roof (Y = its lateral centre)
        ['paxWinProj', 'projected', 0, 1, 1, ['from the side', 'from the top'], { when: P => +P.paxWinN > 0 && Math.round(+P.paxWinShape) !== 2, absent: 0 }],
      ], 'open'],
      ['row 2', [
        ['win2N',     'windows',         0, 4, 1,
         { note: P => { const R = (window.CAGE_UI && window.CAGE_UI.windowsRefused) || [];
                        const own = R.filter(w => w.row === 2 && /^quad:/.test(w.refused || ''));
                        if (own.length) return own.map(w => 'window ' + (w.i + 1) + ': ' + w.refused.slice(6)).join('; ');
                        const k = R.filter(w => w.row === 2).length;
                        return k ? k + (k > 1 ? ' overlap earlier windows' : ' overlaps an earlier window') + ' — not cut until moved' : ''; } }],
        ['win2Shape', 'shape',           0, 2, 1, ['rounded', 'oval', 'quad'], { when: P => +P.win2N > 0 }],
        // WINDOWS-FREE: the free quad's four corners, side view, each following the rectangle until moved
        ...quadRows('win2'),
        ['win2Z',     'first station',  -6.0, 3.5, 0.01, { when: P => +P.win2N > 0, dim: 'len' }],
        ['win2Pitch', 'pitch',           0.2, 1.5, 0.01, { when: P => +P.win2N > 1, dim: 'len' }],
        ['win2Y',     'centre height',  -1.0, 1.2, 0.01, { when: P => +P.win2N > 0, dim: 'len' }],
        ['win2W',     'width',           0.05, 1.5, 0.01, { when: P => +P.win2N > 0, dim: 'len' }],
        ['win2H',     'height',          0.05, 1.0, 0.01, { when: P => +P.win2N > 0, dim: 'len' }],
        ['win2TopK',  'top width ×',     0.0, 2.0, 0.01, { when: P => +P.win2N > 0 && !+P.win2Shape }],
        ['win2Skew',  'top shift',      -0.6, 0.6, 0.005, { when: P => +P.win2N > 0 && !+P.win2Shape, dim: 'len' }],
        ['win2R',     'corner radius',   0.0, 0.45, 0.005, { when: P => +P.win2N > 0 && +P.win2Shape !== 1, dim: 'len' }],
        ['win2R1',    'radius · fwd top',   -0.01, 0.45, 0.005,
         { when: P => +P.win2N > 0 && +P.win2Shape !== 1, dim: 'len', link: { sentinel: -1, from: 'win2R', test: v => v == null || v < 0 } }],
        ['win2R2',    'radius · aft top',   -0.01, 0.45, 0.005,
         { when: P => +P.win2N > 0 && +P.win2Shape !== 1, dim: 'len', link: { sentinel: -1, from: 'win2R', test: v => v == null || v < 0 } }],
        ['win2R3',    'radius · aft bottom', -0.01, 0.45, 0.005,
         { when: P => +P.win2N > 0 && +P.win2Shape !== 1, dim: 'len', link: { sentinel: -1, from: 'win2R', test: v => v == null || v < 0 } }],
        ['win2R4',    'radius · fwd bottom', -0.01, 0.45, 0.005,
         { when: P => +P.win2N > 0 && +P.win2Shape !== 1, dim: 'len', link: { sentinel: -1, from: 'win2R', test: v => v == null || v < 0 } }],
        ['win2Depth', 'reveal depth',    0.0, 0.03, 0.001, { when: P => +P.win2N > 0, dim: 'len' }],
        // BUBBLE-WINDOWS (the user 7 Nov): blown out into a blister this far at its centre (0 = the flat pane, set in)
        ['win2Bulge',   'bubble',          0.0, 0.2, 0.005, { when: P => +P.win2N > 0, absent: 0, dim: 'len' }],
        // WIN-TOP (16 Nov, the 172): the row drawn in plan and cut down onto the roof (Y = its lateral centre)
        ['win2Proj', 'projected', 0, 1, 1, ['from the side', 'from the top'], { when: P => +P.win2N > 0 && Math.round(+P.win2Shape) !== 2, absent: 0 }],
      ], {}],
      ['row 3', [
        ['win3N',     'windows',         0, 4, 1,
         { note: P => { const R = (window.CAGE_UI && window.CAGE_UI.windowsRefused) || [];
                        const own = R.filter(w => w.row === 3 && /^quad:/.test(w.refused || ''));
                        if (own.length) return own.map(w => 'window ' + (w.i + 1) + ': ' + w.refused.slice(6)).join('; ');
                        const k = R.filter(w => w.row === 3).length;
                        return k ? k + (k > 1 ? ' overlap earlier windows' : ' overlaps an earlier window') + ' — not cut until moved' : ''; } }],
        ['win3Shape', 'shape',           0, 2, 1, ['rounded', 'oval', 'quad'], { when: P => +P.win3N > 0 }],
        // WINDOWS-FREE: the free quad's four corners, side view, each following the rectangle until moved
        ...quadRows('win3'),
        ['win3Z',     'first station',  -6.0, 3.5, 0.01, { when: P => +P.win3N > 0, dim: 'len' }],
        ['win3Pitch', 'pitch',           0.2, 1.5, 0.01, { when: P => +P.win3N > 1, dim: 'len' }],
        ['win3Y',     'centre height',  -1.0, 1.2, 0.01, { when: P => +P.win3N > 0, dim: 'len' }],
        ['win3W',     'width',           0.05, 1.5, 0.01, { when: P => +P.win3N > 0, dim: 'len' }],
        ['win3H',     'height',          0.05, 1.0, 0.01, { when: P => +P.win3N > 0, dim: 'len' }],
        ['win3TopK',  'top width ×',     0.0, 2.0, 0.01, { when: P => +P.win3N > 0 && !+P.win3Shape }],
        ['win3Skew',  'top shift',      -0.6, 0.6, 0.005, { when: P => +P.win3N > 0 && !+P.win3Shape, dim: 'len' }],
        ['win3R',     'corner radius',   0.0, 0.45, 0.005, { when: P => +P.win3N > 0 && +P.win3Shape !== 1, dim: 'len' }],
        ['win3R1',    'radius · fwd top',   -0.01, 0.45, 0.005,
         { when: P => +P.win3N > 0 && +P.win3Shape !== 1, dim: 'len', link: { sentinel: -1, from: 'win3R', test: v => v == null || v < 0 } }],
        ['win3R2',    'radius · aft top',   -0.01, 0.45, 0.005,
         { when: P => +P.win3N > 0 && +P.win3Shape !== 1, dim: 'len', link: { sentinel: -1, from: 'win3R', test: v => v == null || v < 0 } }],
        ['win3R3',    'radius · aft bottom', -0.01, 0.45, 0.005,
         { when: P => +P.win3N > 0 && +P.win3Shape !== 1, dim: 'len', link: { sentinel: -1, from: 'win3R', test: v => v == null || v < 0 } }],
        ['win3R4',    'radius · fwd bottom', -0.01, 0.45, 0.005,
         { when: P => +P.win3N > 0 && +P.win3Shape !== 1, dim: 'len', link: { sentinel: -1, from: 'win3R', test: v => v == null || v < 0 } }],
        ['win3Depth', 'reveal depth',    0.0, 0.03, 0.001, { when: P => +P.win3N > 0, dim: 'len' }],
        // BUBBLE-WINDOWS (the user 7 Nov): blown out into a blister this far at its centre (0 = the flat pane, set in)
        ['win3Bulge',   'bubble',          0.0, 0.2, 0.005, { when: P => +P.win3N > 0, absent: 0, dim: 'len' }],
        // WIN-TOP (16 Nov, the 172): the row drawn in plan and cut down onto the roof (Y = its lateral centre)
        ['win3Proj', 'projected', 0, 1, 1, ['from the side', 'from the top'], { when: P => +P.win3N > 0 && Math.round(+P.win3Shape) !== 2, absent: 0 }],
      ], {}],
      winRowMore(4), winRowMore(5), winRowMore(6),
    ]],
    ['5 · passengers', [
      // (G3578: up to twelve - a bay a row or two, the user's DC-3; 5-12 absent at 0, every build before to the bit)
      ['paxCount',  'pax bays',        0, 12, 1],
      ['paxLen',    'bay length',      0.4, 3.0, 0.01,
       { when: P => +P.paxCount > 0, dim: 'len' }],
      // (12 Nov, FIT-PROCEDURE) each bay its own length: bay 2, 3, ... (counted from the AFT bay, the generator's order:
      // bay 1 is the one ahead of the boom) follow the bay length until unticked
      ...[2, 3, 4, 5, 6].map(n => ['paxLen' + n, 'bay ' + n + ' length (counted from the aft bay)', 0.4, 3.0, 0.01,
        { when: P => +P.paxCount >= n, dim: 'len',
          follow: () => { const U = window.CAGE_UI; return U && U.P ? +U.P.paxLen : null; },
          followTitle: 'follows the bay length; untick to give this bay its own' }]),
      // T2.3 (132): the bays' own seating — 'as the cockpit' is every build
      // before (a bay seats the cockpit's row); a single seat behind a
      // side-by-side cockpit, a pair behind a tandem one, or a bench of three
      // G3573: AN AIRLINER'S ROW - two blocks either side of an aisle (2 + 1 the DC-3's, 2 + 2, 3 + 2, 3 + 3), the seat width
      // and the aisle their own rows ('4c · crew & controls' passenger seats); 0-3 are every build before, to the bit
      ['paxAbreast','bay seating',     0, 7, 1, ['as the cockpit', 'single', 'pair', 'bench of three',
                                              '2 + 1, an aisle', '2 + 2, an aisle', '3 + 2, an aisle', '3 + 3, an aisle'],
       { when: P => +P.paxCount > 0 }],
      ['winSillPax','win sill',        0, 0.9, 0.01,
       { when: P => +P.paxCount > 0 && !+P.paxWinN }],
      // DRAWN WINDOWS (G245): 0 = the glazed band; else this many windows
      // drawn in the side view and knife-cut into the skin (_knife_gen.js).
      // Stations are ABSOLUTE (user ruling) — a window stays where it was
      // drawn when the cabin moves.
      // (the drawn windows moved to '4b · drawn windows', T2.2)
      ['doorPax',   'pax doors',       0, 1, 1,
       { when: P => +P.paxCount > 0 }],
      // CAR-4: a window in the rearmost wall, looking aft (absent = none); its sizes as a side window's
      ['rearWinOn', 'rear window', 0, 1, 1],
      ['rearWinW', 'rear window width', 0.1, 2.0, 0.005, { when: P => +P.rearWinOn, dim: 'len' }],
      ['rearWinH', 'rear window height', 0.05, 1.2, 0.005, { when: P => +P.rearWinOn, dim: 'len' }],
      ['rearWinY', 'rear window centre height', -1.0, 1.2, 0.005, { when: P => +P.rearWinOn, dim: 'len' }],
      ['rearWinR', 'rear window corner radius', 0, 0.3, 0.005, { when: P => +P.rearWinOn, dim: 'len' }],
      ['rearWinN', 'rear windows (one / a pair)', 1, 2, 1, { when: P => +P.rearWinOn }],
      ['rearWinGap', 'rear pair centre to centre', 0.1, 2.0, 0.005, { when: P => +P.rearWinOn && +P.rearWinN === 2, dim: 'len' }],
      // (12 Nov, FIT-PROCEDURE) doors on the front bays only: 0 = every bay (as always)
      ['doorPaxFront', 'pax doors: front bays only (0 = all)', 0, 12, 1,
       { when: P => +P.paxCount > 0 && +P.doorPax > 0, absent: 0 }],
      ['doorSillPax','door sill',      0, 0.25, 0.002,
       { when: P => +P.paxCount > 0 && +P.doorPax, dim: 'len' }],
      // G180: WHO SITS IN EACH BAY, bays counted front to back from the
      // cockpit. A bay seats the cockpit's row (one abreast or two), so
      // 'two' on a single-row aeroplane seats the one seat there is — the
      // crew layer clamps, and the join bills the seats actually filled.
      // (T2.3 (132): 'three' fills a bench; the crew layer clamps to the
      // bay's own seating as before)
      // G3511: each bay its own opening (the coaming and the screens are the
      // cabin's 'opening' rows, shared)
      ['paxOpen1',  'bay 1 open at the top', 0, 1, 1, ['closed', 'open'], { when: P => +P.paxCount >= 1 }],
      ['paxOpen2',  'bay 2 open at the top', 0, 1, 1, ['closed', 'open'], { when: P => +P.paxCount >= 2 }],
      ['paxOpen3',  'bay 3 open at the top', 0, 1, 1, ['closed', 'open'], { when: P => +P.paxCount >= 3 }],
      ['paxOpen4',  'bay 4 open at the top', 0, 1, 1, ['closed', 'open'], { when: P => +P.paxCount >= 4 }],
      // (G3573: a COUNT, 0-48 - rows x the row's seats - filled from the bay's first row (by its aft ring) forward, each row from the aisle out; the old
      // dropdown's 0-3 are the same numbers)
      // (DC3-USER 1 Dec: to 12, the bays' own cap - the user's DC-3 seats 7 of 8; 4 stopped it)
      ['paxSeatBays', 'bays with seats (from the front)', 0, 12, 1, { when: P => +P.paxCount > 0 }],   // CAR-3: absent = all
      // DC3-USER (the user, 1 Dec: "Ideally I would need an empty bay as the first one"): the first passenger bay seatless
      // (a galley, the door's bay) - the seated bays start behind it; absent = 0, every bay as before
      ['paxBay1Empty', 'first bay empty (galley / door)', 0, 1, 1, ['seats', 'empty'], { when: P => +P.paxCount > 1, absent: 0 }],
      ['paxOcc1',   'bay 1 seated',    0, 48, 1,
       { when: P => +P.crewOn && +P.paxCount >= 1 }],
      ['paxOcc2',   'bay 2 seated',    0, 48, 1,
       { when: P => +P.crewOn && +P.paxCount >= 2 }],
      ['paxOcc3',   'bay 3 seated',    0, 48, 1,
       { when: P => +P.crewOn && +P.paxCount >= 3 }],
      ['paxOcc4',   'bay 4 seated',    0, 48, 1,
       { when: P => +P.crewOn && +P.paxCount >= 4 }],
      ['paxOcc5',   'bay 5 seated',    0, 48, 1,
       { when: P => +P.crewOn && +P.paxCount >= 5, absent: 0 }],
      ['paxOcc6',   'bay 6 seated',    0, 48, 1,
       { when: P => +P.crewOn && +P.paxCount >= 6, absent: 0 }],
      ['paxOcc7',   'bay 7 seated',    0, 48, 1,
       { when: P => +P.crewOn && +P.paxCount >= 7, absent: 0 }],
      ['paxOcc8',   'bay 8 seated',    0, 48, 1,
       { when: P => +P.crewOn && +P.paxCount >= 8, absent: 0 }],
      ['paxOcc9',   'bay 9 seated',    0, 48, 1,
       { when: P => +P.crewOn && +P.paxCount >= 9, absent: 0 }],
      ['paxOcc10',  'bay 10 seated',   0, 48, 1,
       { when: P => +P.crewOn && +P.paxCount >= 10, absent: 0 }],
      ['paxOcc11',  'bay 11 seated',   0, 48, 1,
       { when: P => +P.crewOn && +P.paxCount >= 11, absent: 0 }],
      ['paxOcc12',  'bay 12 seated',   0, 48, 1,
       { when: P => +P.crewOn && +P.paxCount >= 12, absent: 0 }],
    ]],
    ['7 · boom', [
      // G26 — the dedicated tightening section + the rod boom. The
      // taper is an EXPLICIT section (taperOn), gated aft by its own
      // pillar; with it on, aft roof/keel y shape its aft ring (the
      // boom root) and the pax pillar reverts to the full cabin
      // section. Rod: the tube IS the boom and the tail — bare, fin
      // and stab clamp straight onto it; no skin over the tightening.
      // TWIN BOOMS (2026-09-04, TWIN-BOOM spec §1.3): the pod ends at the
      // bulkhead as on a rod, two tapering tubes leave the wing's trailing
      // edge at ±boomX and carry a fin each, the stab between them
      // TWO AXES (2026-09-04, the user: "lofted or rod, and dual or single
      // boom"): the construction and the count. Twin booms of either
      // construction leave the wing's trailing edge; the pod ends at the
      // bulkhead either way (the rod's table).
      ['boomStyle', 'boom style',      0, 1, 1, ['lofted skin',
                                                 'rod (tube)']],
      ['boomTwin',  'twin booms',      0, 1, 1],
      ['boomX',     'boom half-track', 0.6, 3.0, 0.01,
       { when: P => +P.boomTwin, dim: 'len' }],
      // G271 (the user: "nothing allowing me to control the position of the
      // booms relative to the wing. Can't go up, down"): the root's height
      // against the wing's trailing edge, metres, up positive
      ['boomDy',    'up / down (from the trailing edge)', -0.6, 0.6, 0.005,
       { when: P => +P.boomTwin, dim: 'len' }],
      // G274.1 (the user: "I still miss the option to get the booms fore/aft
      // relative to the wing"): the root's station against the trailing
      // edge, metres, aft positive (the frame reads the drawn root, boomX0)
      // FLAGSHIP (the user, 2 Nov: "for the twin booms, I need sliders fore-aft going further ... getting the tip of
      // the boom to the wing leading edge"): -1.0 was a number, not a reason. The slider runs to -3.5; the wing layer
      // holds the root to BOOM_REACH ahead of the wing's own leading edge at the boom's station (_cage_wing.js)
      ['boomDz',    'fore / aft (from the trailing edge)', -3.5, 1.0, 0.005,
       { when: P => +P.boomTwin, dim: 'len' }],
      // CAR-4 (the user, 12 Nov: "use the double boom to emulate a chassis"): with the WING OFF the booms root on the
      // body - the station (cage z, metres, forward positive) and the axis height; absent = no booms without a wing
      ['boomBodyZ', 'root station on the body (no wing)', -2.0, 6.0, 0.005,
       { when: P => +P.boomTwin && !+P.wingOn, dim: 'len' }],
      ['boomBodyY', 'root height on the body (no wing)', -1.2, 1.0, 0.005,
       { when: P => +P.boomTwin && !+P.wingOn, dim: 'len' }],
      // G267: THE LOFT (the user: "their vertical and horizontal thickness
      // at fore and aft ends", "their profile (square, round)", each end
      // "profiled ... from ogival to conical" with "the type of cap")
      ['boomWf',    'width, wing end',   0.05, 0.60, 0.005,
       { when: P => +P.boomTwin, dim: 'len' }],
      ['boomHf',    'height, wing end',  0.05, 0.80, 0.005,
       { when: P => +P.boomTwin, dim: 'len' }],
      ['boomWa',    'width, tail end',   0.04, 0.60, 0.005,
       { when: P => +P.boomTwin, dim: 'len' }],
      ['boomHa',    'height, tail end',  0.04, 0.80, 0.005,
       { when: P => +P.boomTwin, dim: 'len' }],
      ['boomSquare', 'section (round → square)', 0, 1, 0.01,
       { when: P => +P.boomTwin }],
      ['boomIncl',  'inclination (tail up)', -12, 12, 0.1,
       { when: P => +P.boomTwin }],
      ['boomCollar', 'collar at the wing', 0, 1, 0.01,
       { when: P => +P.boomTwin }],
      ['boomNoseLen', 'wing-end fairing length', 0, 1.5, 0.01,
       { when: P => +P.boomTwin, dim: 'len' }],
      ['boomNoseK', 'wing-end profile (cone → ogive)', 0, 1, 0.01,
       { when: P => +P.boomTwin }],
      ['boomNoseCap', 'wing-end cap', 0, 2, 1, ['point', 'flat', 'round'],
       { when: P => +P.boomTwin }],
      ['boomTailLen', 'tail-end fairing length', 0, 1.5, 0.01,
       { when: P => +P.boomTwin, dim: 'len' }],
      ['boomTailK', 'tail-end profile (cone → ogive)', 0, 1, 0.01,
       { when: P => +P.boomTwin }],
      ['boomTailCap', 'tail-end cap', 0, 2, 1, ['point', 'flat', 'round'],
       { when: P => +P.boomTwin }],
      ['taperOn',   'taper section',   0, 1, 1],
      // (12 Nov, FIT-PROCEDURE: the user, "Match to cabin size" - the boom root is the cabin's aft frame, no step)
      ['boomMatch', 'match to cabin size', 0, 1, 1, { when: P => !+P.taperOn, absent: 0 }],
      // (REAL-CANON, A0 13 Nov: PETREL-LS's drawn-tail rules made LATENT - the tail's taper read as the straight planform
      // through its 25 % / 75 % chords (floor 0.15, the tail post's gap to 0.05), a stab raised up the fin hung on the fin,
      // a swept fin root tied to the bay under it. Absent at 0: on the Super Petrel V4.2's card only, until the user rules
      // on the fleet with pictures)
      ['tailDrawn', 'tail as drawn (true taper, stab on the fin, swept root)', 0, 1, 1, { absent: 0 }],
      // the `when` rules below are MEASURED, not assumed (P1 probe,
      // 2026-08-26): each hidden row was varied through the full display
      // pipeline in the mode that hides it and the mesh hash did not
      // move. Cone shape + pod ring are loft-only; aft roof/keel go
      // inert only when the rod's tightening TRUSS replaces the taper
      // bay; panels exist only on that truss.
      ['taperLen',  'taper length (on a hull: the aft float)', 0.08, 4, 0.01,   // (PETREL-LS: 1.6 -> 4, the Petrel's float is 2.06)
       { when: P => +P.taperOn, dim: 'len' }],
      ['taperPanels','taper panels',   0, 1, 1,
       { when: P => +P.taperOn && +P.boomStyle === 1 }],
      // WS-103 (the user 29 Nov, the Chinook: "the top height of this section comes under the engine, allowing for
      // cleaner placement"): the rod truss's CABIN-SIDE heights - FOLLOW (absent: the bulkhead's ceiling / floor
      // corners, _cage_gen.js cageInterior's truss); a set height slides the truss's root down (up) the bulkhead wall
      ['taperRootTopY', 'truss top height (cabin side)', -1.40, 1.40, 0.005,
       { when: P => +P.taperOn && +P.boomStyle === 1 && !+P.hullOn, dim: 'len',
         follow: () => window.CAGE_UI && window.CAGE_UI.taperRoot ? window.CAGE_UI.taperRoot.topY : null,
         followTitle: "follows the bulkhead's ceiling corners; untick to bring the truss's top down the wall" }],
      ['taperRootBotY', 'truss bottom height (cabin side)', -1.40, 1.40, 0.005,
       { when: P => +P.taperOn && +P.boomStyle === 1 && !+P.hullOn, dim: 'len',
         follow: () => window.CAGE_UI && window.CAGE_UI.taperRoot ? window.CAGE_UI.taperRoot.botY : null,
         followTitle: "follows the bulkhead's floor corners; untick to bring the truss's bottom up the wall" }],
      // THE AERO AFT (2026-09-04, TWIN-BOOM spec §1.2, cut 1): the pod's tail
      // when nothing sits on the bulkhead — off by a pusher (its cowl does
      // the job). Length, droop, and the tip from a rounded dome to a teardrop.
      // (2026-09-04: wherever the pod ENDS at the bulkhead — a rod boom or twin
      // booms of either construction — and no pusher sits on it)
      // ARCHAEOPTERYX (11 Nov): over a pusher too, when aeroAftOver asks for it (the pod drawn over the engine's face)
      ['aeroAftOver', 'aero aft over the pusher (drawing only)', 0, 1, 1,
       { when: P => (+P.boomStyle === 1 || +P.boomTwin) && [1, 4].includes(Math.round(P.engMount || 0)) }],
      ['aeroAftOn', 'aero aft',        0, 1, 1,
       { when: P => (+P.boomStyle === 1 || +P.boomTwin) && (![1, 4].includes(Math.round(P.engMount || 0)) || +P.aeroAftOver) }],
      ['aeroAftLen', 'aero aft length', 0.3, 2.0, 0.01,
       { when: P => (+P.boomStyle === 1 || +P.boomTwin) && +P.aeroAftOn, dim: 'len' }],
      ['aeroAftDroop', 'aero aft droop', -0.3, 0.3, 0.005,
       { when: P => (+P.boomStyle === 1 || +P.boomTwin) && +P.aeroAftOn, dim: 'len' }],
      ['aeroAftTip', 'aero aft tip (dome → teardrop)', 0, 1, 0.01,
       { when: P => (+P.boomStyle === 1 || +P.boomTwin) && +P.aeroAftOn }],
      // G339: the shape — the cone, or one axis squeezed to an edge (a
      // vertical blade, a flat beaver tail, a fin the crown holds) — and
      // how much of its base the held axis keeps at the tip (> 1 on the
      // fin: the crown rises past the roof)
      ['aeroAftShape', 'aero aft shape', 0, 3, 1, ['cone', 'blade', 'flat', 'fin'],
       { when: P => (+P.boomStyle === 1 || +P.boomTwin) && +P.aeroAftOn }],
      ['aeroAftEdge', 'aero aft edge (of the base)', 0.05, 1.5, 0.01,
       { when: P => (+P.boomStyle === 1 || +P.boomTwin) && +P.aeroAftOn && +P.aeroAftShape }],
      // CAR-1: the tube drawn or not (0: the pod alone, ended by the aero aft - a car's trunk)
      ['rodOn',     'rod tube',        0, 1, 1, ['off', 'on'],
       { when: P => +P.boomStyle === 1 && !+P.boomTwin }],
      ['rodY',      'rod height',     -1.5, 0.9, 0.005,   // (HULL-B20: -1.5 - a rod under a deep hull's disc)
       { when: P => +P.boomStyle === 1 && !+P.boomTwin, dim: 'len' }],
      ['rodD',      'rod diameter',    0.04, 0.32, 0.002,
       { when: P => +P.boomStyle === 1 && !+P.boomTwin, dim: 'len' }],
      // G267.1: the rod's inclination against the body, tail up positive,
      // about the bulkhead flange (the user: "set inclination for the twin
      // boom and boom rod options, compared to the body")
      ['rodIncl',   'rod inclination (tail up)', -12, 20, 0.1,   // (PETREL-LS: the LS boom climbs ~12-13 deg; 12 was the cap)
       { when: P => +P.boomStyle === 1 && !+P.boomTwin }],
      // THE HUB'S REAR SOCKET (the Archaeopteryx study's stage 2; the user: "the centre section is the heart of the plane
      // ... a rear socket for the rod to slot in"): the rod's root tied into the wing's centre section, a streamlined
      // socket from the rod up to the wing's underside (the engine pylon's hugging blade, _cage_eng)
      ['rodHub',    'rod rooted in', 0, 1, 1, ['the aft bulkhead', 'the wing (the hub\'s rear socket)'],
       { when: P => +P.boomStyle === 1 && !+P.boomTwin && +P.wingOn }],
      // THE ROD ROW (WEIGHT STUDY L2b, 12 Nov; the user: "an ultralight rod that would also break somehow, that would have
      // different stiffness"): the tube's material and wall - its stiffness (EI, GJ) and its breaking moment follow the
      // section, nothing hidden: a thin rod is light and soft, and on a heavier aeroplane it parts at its root.
      // Latent: as the fuselage at 1.2 mm writes nothing
      ['rodMat',    'rod material',  0, 4, 1, ['as the fuselage', 'carbon', 'steel tube (4130)', 'aluminium (6061)', 'glassfibre'],
       { when: P => +P.boomStyle === 1 && !+P.boomTwin, absent: 0 }],
      ['rodWallMm', 'rod wall (mm)', 0.3, 3.0, 0.05,
       { when: P => +P.boomStyle === 1 && !+P.boomTwin, absent: 1.2 }],
      // THE HANGING NACELLE (the Archaeopteryx study's stage 3; the user, 11 Nov: "the pylon is structural and should go
      // down to the bottom of the plane, where the supporting beam will go, making the fuselage as we see it now not the
      // central piece anymore"): the cabin hung on ONE mast from the wing's centre section through a cut in the roof to
      // the keel, a monowheel hung from its foot, the pusher on its back face; its station and chord on the root chord -
      // the hub's: the cabin slides free of it ("the whole cabin should be able to move relative to the pillar"). A wing
      // above the cabin (high or parasol) only
      ['hangOn',    'the cabin',       0, 1, 1, ['carries the wing', 'hangs on a mast from the wing'],
       { when: P => +P.wingOn && (Math.round(+P.wgPos || 0) === 0 || Math.round(+P.wgPos || 0) === 3) }],
      ['hangAt',    'mast station on the chord (its middle)', 0.10, 0.95, 0.01,
       { when: P => +P.hangOn && +P.wingOn }],
      // THE KEEL (the user, 12 Nov: "it's actually 2 of them and the pilot fits between, mounted at the level of the bottom
      // of the pilot window ... offer both options ... tubes when there are 2, and a square section for a single one")
      ['hangKeels', 'keel beam', 1, 2, 1, ['single (a square box on the centreline)', 'twin tubes (either side of the pilot, at the sill)'],
       { when: P => +P.hangOn && +P.wingOn }],
      ['hangLen',   'mast chord (of the chord)', 0.10, 0.60, 0.01,
       { when: P => +P.hangOn && +P.wingOn }],
      // PETREL-LS (the user, 10 Nov: the rod "stops a little before" the bulkhead, and "the boom cut through that part ...
      // enlarge the cut slightly and extrude it in the direction of the boom ... bevel the edges"): the tube's root aft of
      // the bulkhead (the axis still read there), and the SOCKET where it enters the body - a bevelled sleeve of the
      // body's skin round it, found where the axis meets the skin (_cage_access.js)
      ['rodRootAft', 'rod root aft of the bulkhead (0 = the bulkhead, or in a hull\'s float section)', 0, 3, 0.005,
       { when: P => +P.boomStyle === 1 && !+P.boomTwin, dim: 'len', absent: 0 }],
      ['rodSocket', 'socket where the rod enters', 0, 2, 1, ['auto (with a hull\'s float section)', 'bevelled sleeve', 'none'],
       { when: P => +P.boomStyle === 1 && !+P.boomTwin, absent: 0 }],
      ['rodSocketLen', 'socket sleeve length past the skin (m)', 0, 0.5, 0.005,
       { when: P => +P.boomStyle === 1 && !+P.boomTwin && Math.round(+P.rodSocket || 0) !== 2, absent: 0.12 }],
      ['rodSocketWall', 'socket wall (x the rod radius)', 0.05, 1, 0.01,
       { when: P => +P.boomStyle === 1 && !+P.boomTwin && Math.round(+P.rodSocket || 0) !== 2, absent: 0.33 }],
      ['rodSocketGap', 'socket clearance round the rod (m)', 0.002, 0.06, 0.001,
       { when: P => +P.boomStyle === 1 && !+P.boomTwin && Math.round(+P.rodSocket || 0) !== 2, absent: 0.012 }],
      ['boomLen',   'length',          1.0, 6.0, 0.01, { dim: 'len' }],
      // (aft roof/keel = the boom frame; the cone's section = the tail
      // frame, both in 0 · frames since T2.1)
      ['tailLen',   'cone length',     0.05, 0.6, 0.005, { dim: 'len' }],
      ['boomMidOn', 'pod ring',        0, 1, 1,
       { when: P => !+P.boomStyle }],
      ['boomMidT',  'pod ring station', 0.1, 0.9, 0.01,
       { when: P => !+P.boomStyle && +P.boomMidOn }],
      ['boomMidPinch','pod pinch',     0.2, 1.4, 0.01,
       { when: P => !+P.boomStyle && +P.boomMidOn }],
      // the pinch in plan alone (unset = the pod pinch): a boom whose side lines run straight to the post while its
      // sides stay full and close late (the DH.82's, measured against its reference model)
      ['boomMidPinchW','pod pinch (plan)', 0.2, 1.6, 0.01,
       { when: P => !+P.boomStyle && +P.boomMidOn }],
    ]],
    // POLYCOUNT (user, G28): every density dial in one place — grouped,
    // not merged. The subsurf selector joins this folder at runtime
    // (moved out of the header by _cage_ui); the cowl's own detail dial
    // renders here instead of inside the cowl folder (its lock/hide
    // machinery still owns it).
    ['polycount', [
      ['rimSides',  'seal sides',       4, 10, 1],
      ['rimArc',    'seal corner arcs', 1, 6, 1],
      ['cw_detail', 'cowl detail',      0.35, 2, 0.05,
       { when: P => +P.cowlOn }],
    ]],
    // rec §2's `level`: the frozen constants exist and are inspectable,
    // but sit behind the global "expert rows" switch instead of a name
    // that begs to be ignored. SCALE moved here (user, G28): it was the
    // recalibration tool, not a native design parameter — metres = cage
    // units × CAGE_UNIT × planeScale, slider shown relative to the
    // loaded design (see _cage_ui's sizeRef).
    ["don't touch", [
      ['planeScale','size ×',          0.50, 1.60, 0.005],
      ['pillarW',   'pillar width',    0.00, 0.30, 0.005],
      ['cabPillarW','cabin pillar',    0.02, 0.30, 0.005],
      ['paxPillarW','pax pillar',      0.02, 0.30, 0.005],
      // PILLAR-FOLLOW (the user 15 Nov, the C172 refit: "the pillars stay straight whatever, even though they're part
      // of a curved profile ... an option so they too follow nicely the curvature, so they don't generate steps"):
      // each pillar's section held at its centre, its two rings on the runs to their neighbours. Absent at 0
      ['pillarFollow', 'pillars follow the profile', 0, 1, 1, ['straight (as built)', 'follow the profile'], { absent: 0 }],
      ['apilW',     'A-pillar w ×',    0.20, 3.00, 0.01],
      ['apilPerp',  'A-pillar perp',   0, 1, 0.05],
      ['pfW',       'front pillar ×',  0.30, 3.00, 0.01],
      ['topComp',   'CC compensation', 1.00, 1.15, 0.005,
       { when: P => +P.topRound > 0 || +P.botRound > 0 }],
      ['crPillar',  'pillar crease',   0, 3, 0.05],
      ['crBand',    'band crease',     0, 3, 0.05],
      ['crCap',     'cap crease',      0, 3, 0.05],
      ['crFrame',   'frame crease',    0, 3, 0.05],
      ['dashCrease','dash crease',     0, 3, 0.05],
    ], { level: 'expert' }],
  ],

  // THE PRESETS. 'jodel' is the page default itself, so its override
  // set is empty; the other two carry the user's own builds verbatim.
  presets: {
    'jodel': {},
    'sailplane': {
      aftCowlBulge: 0.985, aftCowlEase: 0.03, aftCowlLoops: 2,
      aftDroop: -0.005, aftKeelY: -0.765, aftNoseCrown: 0.585,
      aftNoseH: 1.2, aftNoseLen: 0.75, aftNoseTip: 0.21, aftNoseW: 0.98,
      aftPilotLen: 0.42, aftRingCowl1W: 0, aftRingCowl2W: 0,
      aftRingNoseBot: -0.14, aftRingNoseTop: 0.285, aftRingScrW: -0.03,
      aftRingWinW: 0.08, aftRoofY: 0.665, aftWsBaseBow: 0.45,
      aftWsBaseLift: 0.255, aftWsCeilBow: 0.3, aftWsRun: 0.95,
      aftWsTopOff: 0.081824, apilPerp: 1, apilW: 1.12, bandH: 0.084,
      botRound: 0.36, bubble: 0, bubAt: 0.55, bubAt2: 0.18,
      bubAt3: 0.78, bubH: 0.9,
      bubH2: 0.56, bubH3: 0.5, cabPillarW: 0.085, canLoops: 3, canopy: 3,
      ceilInset: 0.2, consoleOn: 1, cowlBulge: 0.975, cowlEase: 0.53,
      cowlLoops: 2, crBand: 3, crCap: 3, crNoseCap: 3, crSill: 0,
      crewOn: 1, ctlPed: 1, ctlStick: 0, ctlThr: 2,
      dashBack: 0.1, dashCrease: 3, dashDepth: 0.13, doorSill: 0.094,
      cabOcc: 0, pilElbows: 0, pilKnees: 0, pilOn: 1,
      pilRecline: 0, explodeD: 0, halfW: 0.525, intCons: 0,
      intOn: 1, mirror: 1, noseCrown: 0.16, noseFinish: 1, noseH: 1.07,
      noseLen: 0.97, noseTip: 0.97, noseW: 0.9, paxLen: 0.91,
      paxPillarW: 0.115, pedalH: 0.27, pedalSpread: 0.09, pedalZ: 0.965,
      pfW: 1.21, pillarW: 0.085, pilotLen: 0.42, planeScale: 0.595,
      rimDoor: 0, rimW: 0.01, ringCabW: 0.115, ringNoseTop: -0.35,
      ringPullIn: 0, ringWinW: 0.115, roofHalfW: 0.41, roofY: 0.79,
      seatBelt: 0, seatGap: 0.285, seatH: 0.06, seatLayout: 0,
      seatRake: 44, seatTilt: 3, seatZ: 0, skylight: 0,
      stickX: 0, stickY: -0.095, stickZ: 0, tailRoofY: 0.3, thrX: 0,
      thrY: 0, thrZ: 0, topAngRoof: 81, topComp: 1.15, topRound: 1,
      waistY: -0.05, wsBaseBow: 0.45, wsBaseLift: 0.05, wsCeilBow: 0.3,
      wsRun: 0.95,
    },
    // THE CESSNA 172 (G445.1, 2026-09-20): the user's own 172, corrected to
    // the 172R type sheet through the headless join and measured against it
    // (futureDesigns/C172-STUDY-2026-09-20.md; builds/cessna172_2026-09-20_
    // corrected.json is the file this row was imported from, verbatim).
    // The cage here; the whole aeroplane in `builds` below, like the cub.
    'cessna 172': {
      _base: "template", planeScale: 0.745, paxCount: 1, paxLen: 1,
      pilotLen: 0.57, boomLen: 4.15, tailLen: 0.169815, cabPillarW: 0.095,
      paxPillarW: 0.085, pillarW: 0.1, leanPaxDeg: 0, leanCabDeg: 0,
      leanPivot: "floor", halfW: 0.67, roofHalfW: 0.64, roofY: 1,
      keelY: -0.995, floorY: -0.54, ceilInset: 1, waistY: 0.125, bandH: 0.032,
      // 2026-09-22 (the user): the passenger frame's roof steps down behind
      // the wing (0.85 vs the cabin's 1.0) so it no longer pokes through the
      // wing root at the trailing edge; the cabin frame keeps the wing seat
      frPaxTopY: 0.85,
      aftRoofY: 0.295, aftKeelY: -0.92, tailHalfW: 0.122, tailRoofY: 0.1,
      tailKeelY: -0.5, ringPullIn: 0.023043, wsRun: 0.71, wsTopOff: 0.081824,
      wsBaseBow: 0.35, wsCeilBow: 0.545, apilW: 0.92, apilPerp: 1,
      noseLen: 0.45, noseW: 1, pfW: 0.3, topRound: 0.17, topAngCeil: 41,
      topAngRoof: 78, topComp: 1.15, bubble: 1, skylight: 0, skyExt: 1,
      winSillPilot: 0, winSillPax: 0, paxWinN: 2, paxWinShape: 0,
      paxWinZ: 0.75, paxWinPitch: 0.75, paxWinY: 0.5, paxWinW: 0.52,
      paxWinH: 0.4, paxWinR: 0.08, paxWinDepth: 0.006, crPillar: 3, crSill: 3,
      crBand: 0, crCeil: 0, crFrame: 3, crCap: 0, crFrontCap: 0.3,
      crNoseCap: 3, crKeel: 0, botRound: 0.16, noseCrown: 0.475, noseH: 1.1,
      noseDroop: 0, wsBaseLift: 0.01, cowlLoops: 0, cowlEase: 0.29,
      cowlBulge: 0.99, noseFinish: 0, aeroNose: 0, aeroWsLen: 0.9,
      aeroLen: 1.5, aeroDroop: 0.3, aeroTipW: 0.1, aeroTipH: 0.12,
      rearAperture: 0, boomMidOn: 0, boomMidT: 0.35, boomMidPinch: 0.6,
      taperOn: 1, taperLen: 0.99, taperW: 0.84, taperPanels: 0, boomStyle: 0,
      rodY: 0, rodD: 0.12, rodIncl: 0, boomTwin: 0, boomX: 1.2, boomWf: 0.16,
      boomHf: 0.24, boomWa: 0.112, boomHa: 0.168, boomSquare: 0, boomIncl: 0,
      boomCollar: 0.5, boomDy: 0, boomDz: 0, boomNoseLen: 0.35,
      boomNoseK: 0.7, boomNoseCap: 2, boomTailLen: 0.45, boomTailK: 0.7,
      boomTailCap: 2, aeroAftOn: 0, aeroAftLen: 0.9, aeroAftDroop: 0,
      aeroAftTip: 0.5, aeroAftShape: 0, aeroAftEdge: 0.6, crestH: 0,
      crestAt: 0.55, crestLoops: 1, canopy: 0, bubH: 0.79, bubAt: 0.45,
      bubW: 1, canLoops: 1, bubH2: 0.7, bubAt2: 0.25, bubW2: 1, bubH3: 0.6,
      bubAt3: 0.7, bubW3: 1, arcFit: 1, noseTip: 0.25, aftNoseTip: -1,
      crSillNose: -1, aftCrSillNose: -1, ringCabW: 0, ringWinW: 0,
      ringScrW: 0, ringCowl1W: 0, ringCowl2W: -0.02, aftRingWinW: -1,
      aftRingScrW: -1, aftRingCowl1W: -1, aftRingCowl2W: -1, mirror: 0,
      aftPilotLen: -1, aftWsRun: -1, aftNoseLen: -1, aftNoseW: -1,
      aftNoseH: -1, aftDroop: -1, aftNoseCrown: -1, aftCowlEase: -1,
      aftCowlBulge: -1, aftWsBaseLift: -1, aftWsTopOff: -1, aftWsBaseBow: -1,
      aftWsCeilBow: -1, aftCowlLoops: -1, ringNoseBot: 0, ringScrBot: 0,
      ringWinTop: 0, ringWinBot: 0.04, ringCabTop: 0, ringCabBot: 0,
      ringNoseTop: 0, aftRingNoseTop: -1, aftRingNoseBot: -1, winFrameW: 0,
      winDepth: 0.015, winBlow: 0, crGlass: 3, rimW: 0.012, rimWin: 1,
      rimWs: 1, rimDoor: 0, rimSides: 8, rimArc: 3, rimRise: 0.22,
      paneInset: 0.0025, rimRivet: 0.04, memFast: 1, memPitch: 0.03,
      memDia: 0.0025, memRise: 0.0004, paneThick: 0.004, doorOn: 1,
      doorPax: 0, doorDeep: 1, doorSill: 0.146, doorSillPax: 0.088,
      doorDepth: 0.004, doorRim: 0.02, bulkZ: 0, doorGone: 0, skinOn: 1,
      glazeOn: 1, intOn: 1, intBulk: 1, intFire: 1, intPillars: 1,
      shellT: 0.035, fireSealW: 0.018, skinT: 0.015, intCons: 3, intDash: 1,
      dashBack: 0.115, dashLip: 0.035, dashDepth: 0.35, dashCrease: 3,
      dashCrown: 0.03, shoulderOn: 1, shoulderW: 0.07, shoulderH: 0.135,
      shoulderT: 0.003, shoulderLip: 0.027, shoulderRun: 0, doorPanelOn: 1,
      doorPanelT: 0.008, doorPanelGap: 0.008, doorPanelMargin: 0.04,
      doorPanelPocket: 1, cutParts: 1, hgOn: 1, hgFamily: 0, hgCount: 0,
      hgOut: 0.06, hgHorn: 1, hgHornAt: 0, hgHornLen: 0.085, hgSize: 1,
      hgFair: 0, hgLink: 1, hgDetail: 1, hgDoor: 1, hgDoorEdge: 0, lightOn: 1,
      lightSw: 1, li_bayFrac: 0.24, li_bayHalf: 0.17, li_bayChord: 0.13,
      li_bayDepth: 0.06, li_lampSize: 1, li_beaconRpm: 45, li_podLen: 1,
      li_podGirth: 1, li_beaconSink: 0.04, li_navSpan: 0, li_navChord: 0,
      li_navRise: 0, li_plane: 0, li_reflect: 1, li_taxi: 0, li_beacon: 0,
      li_land: 0, li_nav: 0, li_flood: 0, li_instr: 0, li_pedal: 0, li_pax: 0,
      accOn: 1, accFluids: 1, accAccess: 1, accInstr: 1, accAerials: 1,
      accHandling: 1, accDetail: 1, stOn: 1, stCut: 1, stCutGap: 0.012,
      stSolid: 1, stThick: 0.05, stThickTE: 0.012, stX: 0.05, stY: 0.408,
      stZ: 0.21, stCons: 0, stOver: 0, stMount: 0, stCant: 0, stRootGuard: 1,
      stTipZ: 0.6, stTipY: -0.3, stAftZ: 0, stAftY: -0.3, stBaseZ: -0.2,
      stBaseY: 0.19, stMidY: -0.2, stUY: 0, stRootFwd: 0, stLEZ: -0.1,
      stLEY: 0, stShoulderZ: 0.035, stShoulderY: 0, stTopY: 0, stTERoot: 0,
      stTEU: 0, stTEMid: 0, stSharpTip: 3, stSharpAft: 3, stSharpBase: 3,
      stSharpShoulder: 0, stSharpLE: 3, stSpan: 1.19, stChord: 0.95,
      stChordTip: 0.62, stSweep: 3, stHinge: 0.4, finOn: 1, finProject: 1,
      finCut: 2, finVentralOn: 1, finVentralH: 0.4, finVentralC: 0.6,
      finCutGap: 0.01, finSolid: 1, finThick: 0.06, finThickTE: 0.015,
      tailRimN: 4, finFillet: 0.035, finCons: 0, finDorsal: 1,
      finRootGuard: 1, finKeel: 1, finCrA: 0, finCrB: 0, finTipZ: -0.135,
      finTipY: -0.3, finAftZ: 0, finAftY: -0.3, finBaseZ: 0, finBaseY: 0,
      finMidY: -0.02, finUY: 0, finRootFwd: 0, finLEZ: -0.1, finLEY: 0,
      finShoulderZ: 0.17, finShoulderY: 0.04, finTopY: 0, finTERoot: 0,
      finTEU: 0, finTEMid: 0, finSharpTip: 3, finSharpAft: 3, finSharpBase: 3,
      finSharpShoulder: 0, finSharpLE: 1.25, finHeight: 0.87, finChord: 1.02,
      finChordTip: 1.09, finSweep: 19.5, finHinge: 0.345, mass: 620,
      cgZ: 1.17, cgY: 0.05, propR: 0.875, propZ: 2.96, s1On: 1, s1Z: 1.15,
      s1X: 1.27, s1Leg: 0, s1R: 0.185, s1Drop: 0.33, s1Brake: 1, s1Steer: 0,
      s1Fair: 1, s1FairSkirt: 0, s1FairTail: 1, s1FairRake: 0, s1FairW: 1,
      s1LegFair: 1, s2On: 1, s2Z: 2.6, s2X: 0, s2Leg: 2, s2R: 0.14,
      s2Drop: 0.37, s2Brake: 0, s2Steer: 1, s2Fair: 1, s2FairSkirt: 0,
      s2FairTail: 1, s2FairRake: 0, s2FairW: 1, s2LegFair: 1, s1AxZ: 0,
      s2AxZ: 0.24, fairCons: 0, whProfile: 0, whTread: 0, whRibs: 3, whRim: 0,
      whBolts: 6, whCap: 1, whValve: 1, whBrake: 0, whBulge: 1, beamAng: 62,
      beamW: 0.075, beamT: 0.02, beamTaper: 0.72, beamBow: 1.06,
      beamRake: 0.1, linkAng: 58, linkArmW: 0.042, linkSwing: -42, linkVee: 1,
      linkSpread: 0.46, linkX: 0, linkPanel: 1, linkPanelT: 0.004,
      shockKind: 1, shockAt: 0.72, shockZ: 0.34, shockAng: 30,
      bungeeSpan: 0.26, oleoAng: 40, oleoDia: 0.058, oleoCyl: 0.55,
      oleoScissor: 0.052, oleoBrace: 1, oleoBraceZ: 0.42, twR: 0.1,
      twSpringLen: 0.52, twSpringDrop: 0.3, twSpringW: 0.052,
      twSpringT: 0.009, twLeaves: 3, twRake: 18, twTrail: 0.052,
      twLegDrop: 0.1, twSteer: 0, twSteerVis: 1, s1_beamAng: 38,
      s1_beamW: 0.075, s1_beamT: 0.02, s1_beamTaper: 0.72, s1_beamBow: 0.6,
      s1_beamRake: 0.1, s1_linkAng: 25, s1_linkSwing: 17, s1_linkArmW: 0.042,
      s1_linkVee: 1, s1_linkSpread: 0.49, s1_linkX: 1, s1_linkPanel: 0,
      s1_shockKind: 0, s1_shockAt: 0.72, s1_shockZ: 0.17, s1_shockAng: 30,
      s1_bungeeSpan: 0.26, s1_oleoAng: 40, s1_oleoDia: 0.058,
      s1_oleoCyl: 0.55, s1_oleoScissor: 0.052, s1_oleoBrace: 1,
      s1_oleoBraceZ: 0.42, s1_twSpringLen: 0.55, s1_twSpringDrop: 0.3,
      s1_twSpringW: 0.052, s1_twSpringT: 0.009, s1_twLeaves: 3, s1_twRake: 18,
      s1_twTrail: 0.052, s1_twLegDrop: 0.1, s1_twSteer: 0, s1_twSteerVis: 1,
      s2_beamAng: 62, s2_beamW: 0.075, s2_beamT: 0.02, s2_beamTaper: 0.72,
      s2_beamBow: 1.06, s2_beamRake: 0.1, s2_linkAng: 58, s2_linkSwing: -42,
      s2_linkArmW: 0.042, s2_linkVee: 1, s2_linkSpread: 0.46, s2_linkX: 0,
      s2_linkPanel: 1, s2_shockKind: 1, s2_shockAt: 0.72, s2_shockZ: 0.34,
      s2_shockAng: 30, s2_bungeeSpan: 0.26, s2_oleoAng: 32, s2_oleoDia: 0.058,
      s2_oleoCyl: 0.55, s2_oleoScissor: 0.056, s2_oleoBrace: 1,
      s2_oleoBraceZ: 0.14, s2_twSpringLen: 0.32, s2_twSpringDrop: 0.09,
      s2_twSpringW: 0.072, s2_twSpringT: 0.008, s2_twLeaves: 1, s2_twRake: 0,
      s2_twTrail: 0.048, s2_twLegDrop: 0.09, s2_twSteer: 0, s2_twSteerVis: 1,
      gearOn: 1, gearSit: 1, gearFloats: 0, bpCabane: 0, bpStrutZ: 0,
      bpStrutX: 0, bpInter: 0, bpInterAt: 0.62, bpInterZ: 0, bpWires: 1,
      bpWireD: 5, wingOn: 1, wgSpan: 11, wgChord: 1.63, wgChordTip: 1.12,
      wgTipX: 0.15, wgCrankChord: 1.63, wgCrankX: 0, wgDihedral: 1.7,
      wgIncidence: 1.5, wgWashout: 3, wgCamber: 2, wgThick: 14, wgTip: 0,
      wgPos: 0, wgCentre: 2, wgCentreW: 1.05, wgBrace: 0, wgCrankAt: 0.45,
      wgDihedralOut: 1.7, wgPanels: 3, wgDx: 0.13, wgDy: -0.1, wgParaH: 0.45,
      wgStrutZ: 0.2, wgStrutX: -0.06, wgFlapType: 2, wgFlapSpan: 0.55,
      // G776: ONE STRUT A SIDE, as a 172 has (the V pair was the page's
      // default, never the aeroplane's). Drawing only: T2.3 (83) keeps the
      // rear member as a hidden fan member, so the truss that flies is the same
      wgStruts: 1,
      wgFlapChord: 0.2, wgAilOn: 1, wgAilSpan: 0.35, wgAilChord: 0.22,
      wgCons: 0, w2On: 0, w2Pos: 2, w2ParaH: 0.45, w2Stagger: 0.35, w2Dy: 0,
      w2Span: 10, w2Chord: 1.6, w2ChordTip: 1.6, w2TipX: 0, w2CrankAt: 0,
      w2CrankChord: 1.6, w2CrankX: 0, w2DihedralOut: 6, w2Dihedral: 3,
      w2Incidence: 1.5, w2Washout: 1.5, w2Camber: 2, w2Thick: 12, w2Tip: 2,
      w2Centre: 0, w2Panels: 3, w2Cons: 0, w2FlapType: 0, w2FlapSpan: 0.5,
      w2FlapChord: 0.2, w2AilOn: 1, w2AilSpan: 0.38, w2AilChord: 0.22,
      engOn: 1, engPreset: 41, engPower: 0, engDetail: 0.8, eng_screws: 1,
      engY: 0, propOn: 1, engMount: 0, engNacAt: 0.35, engPylonH: 0.3,
      engBlockZ: 0, engBlockY: 0, engAim: 0, engRotate: 0, eng_tStyle: 0,
      eng_tCanD: 0.4, eng_tCanL: 1.05, eng_gearK: 1.2, eng_flatK: 1.26,
      eng_tRpm: 1900, eng_stackStyle: 0, eng_eStyle: 0, eng_canD: 0.0278,
      eng_canL: 0.026, eng_rpm: 2450, eng_volts: 11.1, eng_eFins: 0,
      eng_escOn: 1, eng_leads: 1, eng_plumb: 1, eng_liquid: 0, eng_geared: 0,
      eng_arch: 0, eng_cyl: 2, eng_radialRows: 1, eng_inlineAim: 1,
      eng_vee: 60, eng_bore: 0.13017499999999999, eng_stroke: 0.111125,
      eng_stagger: 0.5, eng_twoStroke: 0, eng_blower: 0, eng_boost: 1,
      eng_critAlt: 0, eng_finN: 14, eng_finR: 1.34, eng_headFins: 8,
      eng_rockerW: 0.95, eng_rockerH: 0.66, eng_rockerR: 0.24,
      eng_rockerBoss: 0.05, eng_rockerBossW: 0.52, eng_rodPos: 1,
      eng_finShape: 0, eng_rockerSpan: 0, eng_baseFins: 1, eng_injected: 1,
      eng_airStyle: 0, eng_airbox: 1, eng_intake: 1, eng_exStyle: 2,
      eng_exDrop: 1.5, eng_exOut: 0, eng_exAim: 0, eng_exOutX: 0,
      eng_exOutY: 0, eng_exOutZ: 0, eng_leadR: 0.034, eng_mags: 1,
      eng_genOn: 1, eng_oilFill: 1, eng_radX: 0, eng_radY: 0.55,
      eng_radZ: 0.55, eng_radW: 2, eng_radH: 0.75, eng_radD: 0.42,
      eng_starter: 1, eng_oilFilter: 1, eng_battOn: 1, eng_ecuOn: 0,
      eng_fuelX: 0, eng_fuelY: 0, eng_thrX: 0, eng_thrY: 0, eng_mount: 1,
      eng_mountX: 1, eng_mountGap: 1.76, eng_mountR: 1.88, eng_fwSpread: 2.4,
      spinMat: 0, cowlOn: 1, fitNose: 0, cowlGap: 0, cw_fwLipOn: 1,
      cw_fwLipR: 0.004, cw_fwLipRise: 0, cw_fwLipIn: 0.025, cw_cowlLen: 0.9,
      cw_aftW: 0.5706504994905939, cw_aftH: 0.445, cw_taperW: 0.76,
      cw_taperH: 0.69, cw_lidRise: 0.22, cw_lidLen: 0.095,
      cw_lidShoulder: 0.13, cw_lidRound: 0.06, cw_faceRise: -0.026,
      cw_deckSweep: 0.95, cw_keelSweep: 0.3, cw_waistSweep: 0.95,
      cw_lidMode: 1, cw_lidR: 0.17, cw_lidGap: 0.013, cw_deckH: 1.09,
      cw_keelH: 1.13, cw_waist: 0.54, cw_sqAftTop: 0.42, cw_sqAftBot: 0.57,
      cw_sqFrontTop: 0.71, cw_sqFrontBot: 0.69, cw_lidSqTop: 0.74,
      cw_lidSqBot: 0.28, cw_detail: 1, cw_lobeN: 2, cw_lobeAmp: 0.024,
      cw_lobeT: 0.56, cw_lobeAz: 0, cw_lobeSig: 34, cw_lobeTSig: 0.31,
      cw_cutSpan: 0, cw_cutAz: 270, cw_apMode: 1, cw_apW: 0.35, cw_apH: 0.12,
      cw_apSq: 0.48, cw_apOffX: 0, cw_apOffY: 0, cw_pairX: 0.2,
      cw_pairW: 0.08, cw_pairH: 0.048, cw_pairY: 0.012, cw_pairSq: 0.625,
      cw_lipMode: 0, cw_lipThick: 0.009, cw_lipDepth: 0.055,
      cw_lipRound: 0.55, cw_lipProtrude: 0.5, cw_lipInset: 0.028,
      cw_ductLen: 0.12, cw_ductFlare: 0, cw_scoopOn: 1, cw_scoopZ: 0,
      cw_scoopLen: 0.22, cw_scoopW: 0.065, cw_scoopH: 0.055, cw_scoopSq: 0.5,
      cw_scoopDrop: 0.7, cw_scoopRake: 0.18, cw_scoopAp: 0.68,
      cw_scoopLipH: 0.011, cw_scoopLipDepth: 0.032, cw_scoopDuct: 0.125,
      cw_seamOn: 1, cw_seamType: 1, cw_seamPos: 0.745, cw_seamWidth: 0.005,
      cw_seamDepth: 0.0024, cw_partOn: 1, cw_partY: 0, cw_partW: 0.0022,
      cw_fastOn: 1, cw_fastPitch: 0.11, cw_fastD: 0.016, cw_oilOn: 1,
      cw_oilZ: 0.42, cw_oilW: 0.13, cw_oilL: 0.16, cw_oilSq: 1,
      cw_noseOff: 0.07, cw_spinR: 0.101, cw_spinLen: 0.44, cw_spinRound: 1,
      cw_bladeStation: 0.42, cw_shaftR: 0.045, cw_shaftLen: 0.3, cw_bladeN: 2,
      cw_propD: 1.905, cw_material: 2, cw_rpm: 2400, cw_tas: 205,
      cw_power: 160, cw_rootChord: 0.165, cw_tipChord: 0.105,
      cw_chordBulge: 0.04, cw_sweep: 0, cw_thickRoot: 0.2, cw_thickTip: 0.09,
      cw_camb: 0.044, cw_tipRound: 0.1, cw_cuff: 0.22, cw_shankR: 0.045,
      cw_slip: 12, cw_aftMode: 0, cw_tailLen: 1.5, cw_tailDrop: 0.02,
      crewOn: 1, seatLayout: 1, seatTilt: 3, seatType: 0, seatZ: 0.205,
      seatH: 0.15, seatRake: 13, seatGap: 0.18, seat2H: -1, seat2Rake: -1,
      seat2Tilt: -1, ctlStick: 1, ctlThr: 1, ctlPed: 1, consoleOn: 0,
      stickX: 0, stickY: 0, stickZ: 0, floorOn: 1, floorLift: 0, trimX: 0,
      trimY: 0, trimZ: 0, flapCtl: 1, stickLen: 0.44, stickCrank: 0, thrX: 0,
      thrY: 0, thrZ: 0, thrLen: 0.16, pedalZ: 0.9, pedalH: 0.18,
      pedalSpread: 0.1, pedalAngle: 25, pilOn: 1, pilElbows: 0.08,
      pilKnees: 0, pilRecline: 0, cabWho: 4,
      fpLegacy: { pilotWho: 2 },   // G3700: the retired pilot pick, kept for this design's fingerprint (bench.js)
      pilFist: 0.5, pilIdle: 1, swMaster: 0, swAlt: 0, swAvionics: 0,
      paxFeetOn: 1, paxFeetZ: 0.55, paxFeetY: 0, paxFeetX: 0.14, paxIdle: 1,
      pilHandGrip: 0.075, cabOcc: 1, paxOcc1: 0, paxOcc2: 0, paxOcc3: 0,
      paxOcc4: 0, paxSeatZ: 0, paxRecline: 0, fltL: 6.95,
      fltStep: 0.53, fltB: 0.68, fltBeta: 29, fltBetaA: 12.5, fltHs: 0.115,
      fltAft: 8.5, fltFlat: 0.59, fltBow: 0.43, fltBowB: 0.39, fltStern: 0.73,
      fltSide: 0.5, fltZ: -0.22, fltDrop: 1.08, fltInc: -0.5, fltTrack: 0.8,
      fltStrutR: 0.018, fltWires: 1, fltStrutAng: 55, fltSpread: 1,
      acc_fuelCap_sL: 0, acc_fuelCap_lv: 0, acc_fuelCapWing_sL: 0,
      acc_fuelCapWing_lv: 0, acc_fuelDrain_sL: 0, acc_fuelDrain_lv: 0,
      acc_oilDoor_sL: 0, acc_oilDoor_lv: 0, acc_staticDrain_sL: 0,
      acc_staticDrain_lv: 0, acc_inspTail_sL: 0, acc_inspTail_lv: 0,
      acc_inspBelly_sL: 0, acc_inspBelly_lv: 0, acc_inspAileron_sL: 0,
      acc_inspAileron_lv: 0, acc_fuelCapWing2_sL: 0, acc_fuelCapWing2_lv: 0,
      acc_inspAileron2_sL: 0, acc_inspAileron2_lv: 0, acc_baggageDoor_sL: 0,
      acc_baggageDoor_lv: 0, acc_staticPort_sL: 0, acc_staticPort_lv: 0,
      acc_venturi_sL: 0, acc_venturi_lv: 0, acc_oatProbe_sL: 0,
      acc_oatProbe_lv: 0, acc_commAerial_sL: 0, acc_commAerial_lv: 0,
      acc_navAerial_sL: 0, acc_navAerial_lv: 0, acc_xpdrAerial_sL: 0,
      acc_xpdrAerial_lv: 0, acc_beacon_sL: 0, acc_beacon_lv: 0,
      acc_step_sL: 0, acc_step_lv: 0, acc_doorHandle_sL: 0,
      acc_doorHandle_lv: 0, acc_grabHandle_sL: 0, acc_grabHandle_lv: 0,
      acc_tieDownTail_sL: 0, acc_tieDownTail_lv: 0, cw_stubDeckH: 1.27,
      cw_stubWaist: -0.07, cw_stubKeelH: 0.83, cw_stubSqTop: 0.53,
      cw_stubSqBot: 0.35,
    },
    // THE PIPER CUB (G445.4, 2026-09-20): the user's NewCub.json — the airframe
    // traced off the PA-18 reference payload — measured against the J-3C-65
    // (futureDesigns/CUB-STUDY-2026-09-20.md) and corrected on three rows:
    // the stab span to the payload's own 2.88 m (stSpan 1.41; the sketch had
    // 2.04), the tank to the type's 12 US gal, the prop to the registry's
    // 1.83 m at standard pitch. Every column within 7 % of the POH. Imported
    // verbatim from builds/cub_2026-09-20_corrected.json (supersedes
    // My_finished_Cub.json of 2026-09-02). _base: 'template' — see the note
    // that used to sit here: a saved cage is DEVIATIONS FROM THE TEMPLATE, and
    // both consumers (applyPreset, the shelf's stock bake) start it there.
    'piper cub': {
      _base: "template", planeScale: 0.68, paxCount: 1, paxLen: 1.75667,
      pilotLen: 0.662567, boomLen: 3.983966, tailLen: 0.169815,
      cabPillarW: 0.1, paxPillarW: 0.075041, pillarW: 0, leanPaxDeg: 0,
      leanCabDeg: 0, leanPivot: "floor", halfW: 0.554104, roofHalfW: 0.431009,
      roofY: 1, keelY: -0.921275, floorY: -0.49759, ceilInset: 1,
      waistY: 0.095, bandH: 0.062549, aftRoofY: 0.677945, aftKeelY: -0.656475,
      tailHalfW: 0.053446, tailRoofY: 0.5, tailKeelY: -0.07775,
      ringPullIn: 0.023043, wsRun: 0.793755, wsTopOff: 0.081824,
      wsBaseBow: 0.55888, wsCeilBow: 0.129299, apilW: 1, apilPerp: 0,
      noseLen: 0.48, noseW: 1, pfW: 1, topRound: 0, topAngCeil: 52,
      topAngRoof: 76, topComp: 1.045, bubble: 0, skylight: 0, skyExt: 5,
      winSillPilot: 0, winSillPax: 0, paxWinN: 0, paxWinShape: 0,
      paxWinZ: 0.45, paxWinPitch: 0.75, paxWinY: 0.5, paxWinW: 0.52,
      paxWinH: 0.4, paxWinR: 0.08, paxWinDepth: 0.006, crPillar: 3, crSill: 2,
      crBand: 1, crCeil: 0, crFrame: 3, crCap: 2, crFrontCap: 0.3,
      crNoseCap: 2, crKeel: 0, botRound: 0, noseCrown: 0.28, noseH: 1,
      noseDroop: 0, wsBaseLift: 0, cowlLoops: 0, cowlEase: 0, cowlBulge: 1.05,
      noseFinish: 0, aeroNose: 0, aeroWsLen: 0.9, aeroLen: 1.5,
      aeroDroop: 0.3, aeroTipW: 0.1, aeroTipH: 0.12, rearAperture: 0,
      boomMidOn: 0, boomMidT: 0.35, boomMidPinch: 0.6, taperOn: 0,
      taperLen: 0.6, taperW: 1, taperPanels: 0, boomStyle: 0, rodY: 0,
      rodD: 0.12, rodIncl: 0, boomTwin: 0, boomX: 1.2, boomWf: 0.16,
      boomHf: 0.24, boomWa: 0.112, boomHa: 0.168, boomSquare: 0, boomIncl: 0,
      boomCollar: 0.5, boomDy: 0, boomDz: 0, boomNoseLen: 0.35,
      boomNoseK: 0.7, boomNoseCap: 2, boomTailLen: 0.45, boomTailK: 0.7,
      boomTailCap: 2, aeroAftOn: 0, aeroAftLen: 0.9, aeroAftDroop: 0,
      aeroAftTip: 0.5, aeroAftShape: 0, aeroAftEdge: 0.6, crestH: 0,
      crestAt: 0.55, crestLoops: 1, canopy: 0, bubH: 0.79, bubAt: 0.45,
      bubW: 1, canLoops: 1, bubH2: 0.7, bubAt2: 0.25, bubW2: 1, bubH3: 0.6,
      bubAt3: 0.7, bubW3: 1, arcFit: 1, noseTip: 0.25, aftNoseTip: -1,
      crSillNose: 0.9, aftCrSillNose: -1, ringCabW: 0, ringWinW: 0,
      ringScrW: 0, ringCowl1W: 0, ringCowl2W: -0.02, aftRingWinW: -1,
      aftRingScrW: -1, aftRingCowl1W: -1, aftRingCowl2W: -1, mirror: 0,
      aftPilotLen: -1, aftWsRun: -1, aftNoseLen: -1, aftNoseW: -1,
      aftNoseH: -1, aftDroop: -1, aftNoseCrown: -1, aftCowlEase: -1,
      aftCowlBulge: -1, aftWsBaseLift: -1, aftWsTopOff: -1, aftWsBaseBow: -1,
      aftWsCeilBow: -1, aftCowlLoops: -1, ringNoseBot: 0, ringScrBot: -0.015,
      ringWinTop: 0, ringWinBot: 0, ringCabTop: 0, ringCabBot: 0,
      ringNoseTop: 0, aftRingNoseTop: -1, aftRingNoseBot: -1, winFrameW: 0,
      winDepth: 0.015, winBlow: 0, crGlass: 3, rimW: 0.012, rimWin: 1,
      rimWs: 1, rimDoor: 0, rimSides: 8, rimArc: 3, rimRise: 0.22,
      paneInset: 0.0025, rimRivet: 0.04, memFast: 1, memPitch: 0.03,
      memDia: 0.0025, memRise: 0.0004, paneThick: 0.004, doorOn: 1,
      doorPax: 0, doorDeep: 1, doorSill: 0, doorSillPax: 0.06,
      doorDepth: 0.004, doorRim: 0.006, bulkZ: 0, doorGone: 0, skinOn: 1,
      glazeOn: 1, intOn: 1, intBulk: 1, intFire: 1, intPillars: 1,
      shellT: 0.035, fireSealW: 0.018, skinT: 0, intCons: 1, intDash: 1,
      dashBack: 0.115, dashLip: 0.035, dashDepth: 0.39, dashCrease: 1.5,
      dashCrown: 0, shoulderOn: 1, shoulderW: 0.07, shoulderH: 0.135,
      shoulderT: 0.003, shoulderLip: 0.027, shoulderRun: 0, doorPanelOn: 0,
      doorPanelT: 0.008, doorPanelGap: 0.008, doorPanelMargin: 0.04,
      doorPanelPocket: 1, cutParts: 1, hgOn: 1, hgFamily: 0, hgCount: 0,
      hgOut: 0.06, hgHorn: 1, hgHornAt: 0, hgHornLen: 0.085, hgSize: 1,
      hgFair: 0, hgLink: 1, hgDetail: 1, hgDoor: 1, hgDoorEdge: 4, lightOn: 1,
      lightSw: 1, li_bayFrac: 0.24, li_bayHalf: 0.17, li_bayChord: 0.13,
      li_bayDepth: 0.06, li_lampSize: 1, li_beaconRpm: 45, li_podLen: 1,
      li_podGirth: 1, li_beaconSink: 0.04, li_navSpan: 0, li_navChord: 0,
      li_navRise: 0, li_plane: 0, li_reflect: 1, li_taxi: 0, li_beacon: 0,
      li_land: 0, li_nav: 0, li_flood: 0, li_instr: 0, li_pedal: 0, li_pax: 0,
      accOn: 1, accFluids: 1, accAccess: 1, accInstr: 1, accAerials: 1,
      accHandling: 1, accDetail: 1, stOn: 1, stCut: 1, stCutGap: 0.012,
      stSolid: 1, stThick: 0.05, stThickTE: 0.012, stX: 0.05, stY: 0.25,
      stZ: 0, stCons: 0, stOver: 0, stMount: 0, stCant: 0, stRootGuard: 1,
      stTipZ: -0.371031, stTipY: -0.601326, stAftZ: 0.072501,
      stAftY: -0.780444, stBaseZ: -0.358237, stBaseY: 0.140736,
      stMidY: -0.455461, stUY: -0.191163, stRootFwd: 0, stLEZ: -0.349707,
      stLEY: 0, stShoulderZ: 0.284833, stShoulderY: 0, stTopY: 0.082651,
      stTERoot: -0.146812, stTEU: -0.177424, stTEMid: -0.153038,
      stSharpTip: 0, stSharpAft: 0, stSharpBase: 0, stSharpShoulder: 0,
      stSharpLE: 0, stSpan: 1.41, stChord: 1, stChordTip: 1, stSweep: 0,
      stHinge: 0.20742366048889416, finOn: 1, finProject: 1, finCut: 2,
      finVentralOn: 1, finVentralH: 0.4, finVentralC: 0.6, finCutGap: 0.012,
      finSolid: 1, finThick: 0.06, finThickTE: 0.015, tailRimN: 4,
      finFillet: 0.035, finCons: 0, finDorsal: 0, finRootGuard: 1, finKeel: 1,
      finCrA: 0, finCrB: 0, finTipZ: -0.371031, finTipY: -0.601326,
      finAftZ: 0.072501, finAftY: -0.780444, finBaseZ: -0.358237,
      finBaseY: 0.140736, finMidY: -0.455461, finUY: -0.191163, finRootFwd: 0,
      finLEZ: -0.349707, finLEY: 0, finShoulderZ: 0.284833, finShoulderY: 0,
      finTopY: 0.082651, finTERoot: -0.146812, finTEU: -0.177424,
      finTEMid: -0.153038, finSharpTip: 0, finSharpAft: 0, finSharpBase: 0,
      finSharpShoulder: 0, finSharpLE: 0, finHeight: 1, finChord: 1,
      finChordTip: 1, finSweep: 0, finHinge: 0.20742366048889416, mass: 620,
      cgZ: 1.17, cgY: 0.05, propR: 0.875, propZ: 2.96, s1On: 1, s1Z: 1.6,
      s1X: 0.89, s1Leg: 1, s1R: 0.22, s1Drop: 0.46, s1Brake: 1, s1Steer: 0,
      s1Fair: 0, s1FairSkirt: 0, s1FairTail: 1, s1FairRake: 0, s1FairW: 1,
      s1LegFair: 0, s2On: 1, s2Z: 0.12, s2X: 0, s2Leg: 3, s2R: 0.08,
      s2Drop: 0.27, s2Brake: 0, s2Steer: 1, s2Fair: 0, s2FairSkirt: 0,
      s2FairTail: 1, s2FairRake: 0, s2FairW: 1, s2LegFair: 0, s1AxZ: 0,
      s2AxZ: 0, fairCons: 0, whProfile: 0, whTread: 1, whRibs: 3, whRim: 0,
      whBolts: 6, whCap: 1, whValve: 1, whBrake: 0, whBulge: 1, beamAng: 62,
      beamW: 0.075, beamT: 0.02, beamTaper: 0.72, beamBow: 1.06,
      beamRake: 0.1, linkAng: 58, linkArmW: 0.042, linkSwing: -42, linkVee: 1,
      linkSpread: 0.46, linkX: 0, linkPanel: 1, linkPanelT: 0.004,
      shockKind: 1, shockAt: 0.72, shockZ: 0.34, shockAng: 30,
      bungeeSpan: 0.26, oleoAng: 40, oleoDia: 0.058, oleoCyl: 0.55,
      oleoScissor: 0.052, oleoBrace: 1, oleoBraceZ: 0.42, twR: 0.1,
      twSpringLen: 0.52, twSpringDrop: 0.3, twSpringW: 0.052,
      twSpringT: 0.009, twLeaves: 3, twRake: 18, twTrail: 0.052,
      twLegDrop: 0.1, twSteer: 0, twSteerVis: 1, s1_beamAng: 62,
      s1_beamW: 0.075, s1_beamT: 0.02, s1_beamTaper: 0.72, s1_beamBow: 1.06,
      s1_beamRake: 0.1, s1_linkAng: 26, s1_linkSwing: 33, s1_linkArmW: 0.042,
      s1_linkVee: 1, s1_linkSpread: 0.55, s1_linkX: 1, s1_linkPanel: 1,
      s1_shockKind: 1, s1_shockAt: 0.95, s1_shockZ: 0.29, s1_shockAng: 24,
      s1_bungeeSpan: 0.26, s1_oleoAng: 40, s1_oleoDia: 0.058,
      s1_oleoCyl: 0.55, s1_oleoScissor: 0.052, s1_oleoBrace: 1,
      s1_oleoBraceZ: 0.42, s1_twSpringLen: 0.55, s1_twSpringDrop: 0.3,
      s1_twSpringW: 0.052, s1_twSpringT: 0.009, s1_twLeaves: 3, s1_twRake: 18,
      s1_twTrail: 0.052, s1_twLegDrop: 0.1, s1_twSteer: 0, s1_twSteerVis: 1,
      s2_beamAng: 62, s2_beamW: 0.075, s2_beamT: 0.02, s2_beamTaper: 0.72,
      s2_beamBow: 1.06, s2_beamRake: 0.1, s2_linkAng: 58, s2_linkSwing: -42,
      s2_linkArmW: 0.042, s2_linkVee: 1, s2_linkSpread: 0.46, s2_linkX: 0,
      s2_linkPanel: 1, s2_shockKind: 1, s2_shockAt: 0.72, s2_shockZ: 0.34,
      s2_shockAng: 30, s2_bungeeSpan: 0.26, s2_oleoAng: 40, s2_oleoDia: 0.058,
      s2_oleoCyl: 0.55, s2_oleoScissor: 0.052, s2_oleoBrace: 1,
      s2_oleoBraceZ: 0.42, s2_twSpringLen: 0.4, s2_twSpringDrop: 0.05,
      s2_twSpringW: 0.072, s2_twSpringT: 0.008, s2_twLeaves: 1, s2_twRake: 0,
      s2_twTrail: 0.08, s2_twLegDrop: 0.105, s2_twSteer: 0, s2_twSteerVis: 1,
      gearOn: 1, gearSit: 1, gearFloats: 0, bpCabane: 0, bpStrutZ: 0,
      bpStrutX: 0, bpInter: 0, bpInterAt: 0.62, bpInterZ: 0, bpWires: 1,
      bpWireD: 5, wingOn: 1, wgSpan: 10.7, wgChord: 1.7, wgChordTip: 1.75,
      wgTipX: 0, wgCrankChord: 1.6, wgCrankX: 0, wgDihedral: 1,
      wgIncidence: 2.4, wgWashout: 0, wgCamber: 5, wgThick: 12, wgTip: 2,
      wgPos: 0, wgCentre: 2, wgCentreW: 0, wgBrace: 0, wgCrankAt: 0,
      wgDihedralOut: 6, wgPanels: 3, wgDx: 0, wgDy: -0.1, wgParaH: 0.45,
      wgStrutZ: 0, wgStrutX: 0, wgFlapType: 3, wgFlapSpan: 0.38,
      wgFlapChord: 0.29, wgAilOn: 1, wgAilSpan: 0.55, wgAilChord: 0.29,
      wgCons: 0, w2On: 0, w2Pos: 2, w2ParaH: 0.45, w2Stagger: 0.35, w2Dy: 0,
      w2Span: 10, w2Chord: 1.6, w2ChordTip: 1.6, w2TipX: 0, w2CrankAt: 0,
      w2CrankChord: 1.6, w2CrankX: 0, w2DihedralOut: 6, w2Dihedral: 3,
      w2Incidence: 1.5, w2Washout: 1.5, w2Camber: 2, w2Thick: 12, w2Tip: 2,
      w2Centre: 0, w2Panels: 3, w2Cons: 0, w2FlapType: 0, w2FlapSpan: 0.5,
      w2FlapChord: 0.2, w2AilOn: 1, w2AilSpan: 0.38, w2AilChord: 0.22,
      engOn: 1, engPreset: 0, engPower: 0, engDetail: 0.8, eng_screws: 1,
      engY: 0.035, propOn: 1, engMount: 0, engNacAt: 0.35, engPylonH: 0.3,
      engBlockZ: 0, engBlockY: 0, engAim: 0, engRotate: 0, eng_tStyle: 0,
      eng_tCanD: 0.4, eng_tCanL: 1.05, eng_gearK: 1.2, eng_flatK: 1.26,
      eng_tRpm: 1900, eng_stackStyle: 0, eng_eStyle: 0, eng_canD: 0.0278,
      eng_canL: 0.026, eng_rpm: 2300, eng_volts: 11.1, eng_eFins: 0,
      eng_escOn: 1, eng_leads: 1, eng_plumb: 1, eng_liquid: 0, eng_geared: 0,
      eng_arch: 0, eng_cyl: 2, eng_radialRows: 1, eng_inlineAim: 1,
      eng_vee: 60, eng_bore: 0.0983, eng_stroke: 0.0921, eng_stagger: 0.5,
      eng_twoStroke: 0, eng_blower: 0, eng_boost: 1, eng_critAlt: 0,
      eng_finN: 14, eng_finR: 1.34, eng_headFins: 8, eng_rockerW: 0.95,
      eng_rockerH: 0.66, eng_rockerR: 0.24, eng_rockerBoss: 0.05,
      eng_rockerBossW: 0.52, eng_rodPos: 0, eng_finShape: 0,
      eng_rockerSpan: 0, eng_baseFins: 1, eng_injected: 0, eng_airStyle: 0,
      eng_airbox: 1, eng_intake: 1, eng_exStyle: 2, eng_exDrop: 2.36,
      eng_exOut: 0, eng_exAim: 0, eng_exOutX: 0, eng_exOutY: -2,
      eng_exOutZ: -1.3, eng_leadR: 0.034, eng_mags: 1, eng_genOn: 1,
      eng_oilFill: 1, eng_radX: 0, eng_radY: 0.55, eng_radZ: 0.55,
      eng_radW: 2, eng_radH: 0.75, eng_radD: 0.42, eng_starter: 1,
      eng_oilFilter: 1, eng_battOn: 1, eng_ecuOn: 0, eng_fuelX: 0,
      eng_fuelY: 0, eng_thrX: 0, eng_thrY: 0, eng_mount: 1, eng_mountX: 1,
      eng_mountGap: 0.98, eng_mountR: 1.56, eng_fwSpread: 2.07, spinMat: 0,
      cowlOn: 1, fitNose: 0, cowlGap: 0, cw_fwLipOn: 1, cw_fwLipR: 0.004,
      cw_fwLipRise: 0, cw_fwLipIn: 0.025, cw_cowlLen: 0.54, cw_aftW: 0.395,
      cw_aftH: 0.34, cw_taperW: 0.99, cw_taperH: 0.77, cw_lidRise: 0.042,
      cw_lidLen: 0.125, cw_lidShoulder: 0.42, cw_lidRound: 0.58,
      cw_faceRise: 0.006, cw_deckSweep: 0.1, cw_keelSweep: 0.85,
      cw_waistSweep: 0, cw_lidMode: 1, cw_lidR: 0.191, cw_lidGap: 0.014,
      cw_deckH: 1, cw_keelH: 1.23, cw_waist: 0.37,
      cw_sqAftTop: 0.3527385134304043, cw_sqAftBot: 0.5470688563755504,
      cw_sqFrontTop: 0.54, cw_sqFrontBot: 0.48, cw_lidSqTop: 0.62,
      cw_lidSqBot: 0.6, cw_detail: 1, cw_lobeN: 2, cw_lobeAmp: 0.022,
      cw_lobeT: 0.45, cw_lobeAz: 0, cw_lobeSig: 53, cw_lobeTSig: 0.3,
      cw_cutSpan: 0, cw_cutAz: 270, cw_apMode: 2, cw_apW: 0.344, cw_apH: 0.17,
      cw_apSq: 0.73, cw_apOffX: 0, cw_apOffY: 0.028, cw_pairX: 0.295,
      cw_pairW: 0.124, cw_pairH: 0.082, cw_pairY: 0.056, cw_pairSq: 0.86,
      cw_lipMode: 0, cw_lipThick: 0.007, cw_lipDepth: 0.078, cw_lipRound: 0.6,
      cw_lipProtrude: 0.46, cw_lipInset: 0.046, cw_ductLen: 0.22,
      cw_ductFlare: 0, cw_scoopOn: 1, cw_scoopZ: 0, cw_scoopLen: 0.34,
      cw_scoopW: 0.065, cw_scoopH: 0.088, cw_scoopSq: 0.5, cw_scoopDrop: 0.7,
      cw_scoopRake: 0.18, cw_scoopAp: 0.68, cw_scoopLipH: 0.011,
      cw_scoopLipDepth: 0.032, cw_scoopDuct: 0.125, cw_seamOn: 1,
      cw_seamType: 1, cw_seamPos: 0.745, cw_seamWidth: 0.005,
      cw_seamDepth: 0.0026, cw_partOn: 1, cw_partY: 0, cw_partW: 0.0022,
      cw_fastOn: 1, cw_fastPitch: 0.11, cw_fastD: 0.016, cw_oilOn: 1,
      cw_oilZ: 0.42, cw_oilW: 0.13, cw_oilL: 0.16, cw_oilSq: 1,
      cw_noseOff: 0.06, cw_spinR: 0.101, cw_spinLen: 0.25, cw_spinRound: 0.6,
      cw_bladeStation: 0.42, cw_shaftR: 0.045, cw_shaftLen: 0.3, cw_bladeN: 2,
      cw_propD: 1.91, cw_material: 0, cw_rpm: 2400, cw_tas: 205,
      cw_power: 160, cw_rootChord: 0.165, cw_tipChord: 0.05,
      cw_chordBulge: 0.18, cw_sweep: 0, cw_thickRoot: 0.2, cw_thickTip: 0.09,
      cw_camb: 0.04, cw_tipRound: 0.1, cw_cuff: 0.22, cw_shankR: 0.045,
      cw_slip: 12, cw_aftMode: 0, cw_tailLen: 1.5, cw_tailDrop: 0.02,
      crewOn: 1, seatLayout: 0, seatTilt: 13, seatType: 0, seatZ: 0.12,
      seatH: 0.21, seatRake: 25.5, seatGap: 0.27, seat2H: -0.145,
      seat2Rake: 34.5, seat2Tilt: 2, ctlStick: 0, ctlThr: 0, ctlPed: 1,
      consoleOn: 0, stickX: 0, stickY: 0, stickZ: 0, floorOn: 1, floorLift: 0,
      trimX: 0, trimY: 0, trimZ: 0, flapCtl: 0, stickLen: 0.44, stickCrank: 0,
      thrX: 0, thrY: 0, thrZ: 0, thrLen: 0.16, pedalZ: 0.88, pedalH: 0.17,
      pedalSpread: 0.1, pedalAngle: 47, pilOn: 1, pilElbows: 0.01,
      pilKnees: 0, pilRecline: 0, cabWho: 0,
      fpLegacy: { pilotWho: 0 },   // G3700: the retired pilot pick, kept for this design's fingerprint (bench.js)
      pilFist: 0.5, pilIdle: 1, swMaster: 0, swAlt: 0, swAvionics: 0,
      paxFeetOn: 1, paxFeetZ: 0.55, paxFeetY: 0, paxFeetX: 0.14, paxIdle: 1,
      pilHandGrip: 0.075, cabOcc: 0, paxOcc1: 0, paxOcc2: 0, paxOcc3: 0,
      paxOcc4: 0, paxSeatZ: 0, paxRecline: 0, fltL: 4.3,
      fltStep: 0.54, fltB: 0.67, fltBeta: 20, fltBetaA: 20, fltHs: 0.045,
      fltAft: 6.5, fltFlat: 0.3, fltBow: 0.36, fltBowB: 0.15, fltStern: 0.75,
      fltSide: 0.22, fltZ: 0, fltDrop: 0.55, fltInc: 0, fltTrack: 0.8,
      fltStrutR: 0.018, fltWires: 1, fltStrutAng: 55, fltSpread: 1,
      acc_fuelCap_sL: 0, acc_fuelCap_lv: 0, acc_fuelCapWing_sL: 0,
      acc_fuelCapWing_lv: 0, acc_fuelDrain_sL: 0, acc_fuelDrain_lv: 0,
      acc_oilDoor_sL: 0, acc_oilDoor_lv: 0, acc_staticDrain_sL: 0,
      acc_staticDrain_lv: 0, acc_inspTail_sL: 0, acc_inspTail_lv: 0,
      acc_inspBelly_sL: 0, acc_inspBelly_lv: 0, acc_inspAileron_sL: 0,
      acc_inspAileron_lv: 0, acc_fuelCapWing2_sL: 0, acc_fuelCapWing2_lv: 0,
      acc_inspAileron2_sL: 0, acc_inspAileron2_lv: 0, acc_baggageDoor_sL: 0,
      acc_baggageDoor_lv: 0, acc_staticPort_sL: 0, acc_staticPort_lv: 0,
      acc_venturi_sL: 0, acc_venturi_lv: 0, acc_oatProbe_sL: 0,
      acc_oatProbe_lv: 0, acc_commAerial_sL: 0, acc_commAerial_lv: 0,
      acc_navAerial_sL: 0, acc_navAerial_lv: 0, acc_xpdrAerial_sL: 0,
      acc_xpdrAerial_lv: 0, acc_beacon_sL: 0, acc_beacon_lv: 0,
      acc_step_sL: 0, acc_step_lv: 0, acc_doorHandle_sL: 0,
      acc_doorHandle_lv: 0, acc_grabHandle_sL: 0, acc_grabHandle_lv: 0,
      acc_tieDownTail_sL: 0, acc_tieDownTail_lv: 0, cw_stubDeckH: 1.27,
      cw_stubWaist: -0.07, cw_stubKeelH: 0.83, cw_stubSqTop: 0.53,
      cw_stubSqBot: 0.35,
    },
    // THE JODEL D.112 (G445.4, 2026-09-20): the user's Jodel1050v1.json —
    // "should be a D112, even though I sometimes mixed it a bit with a
    // DR1050" — with the DR's rear bench, O-200 and 98 L taken back to the
    // D.112's two seats, A-65 and 45 L (futureDesigns/JODEL-STUDY-2026-09-20.md).
    // The page's own 'jodel' row above stays the template.
    'jodel D112': {
      _base: "template", planeScale: 0.745, paxCount: 0, paxLen: 0.46,
      pilotLen: 0.3, boomLen: 3.983966, tailLen: 0.169815, cabPillarW: 0.115,
      paxPillarW: 0.11, pillarW: 0.1, leanPaxDeg: 30, leanCabDeg: 0,
      leanPivot: "floor", halfW: 0.72, roofHalfW: 0.565, roofY: 0.755,
      keelY: -0.75, floorY: -0.49759, ceilInset: 1, waistY: 0.04,
      bandH: 0.062549, aftRoofY: 0.76, aftKeelY: -0.65, tailHalfW: 0.1,
      tailRoofY: 0.485, tailKeelY: -0.065, ringPullIn: 0.023043, wsRun: 0.95,
      wsTopOff: 0.5, wsBaseBow: 0.45, wsCeilBow: 0.3, apilW: 0.92,
      apilPerp: 1, noseLen: 0.58, noseW: 0.97, pfW: 0.3, topRound: 0.4,
      topAngCeil: 35, topAngRoof: 65, topComp: 1.03, bubble: 1, skylight: 0,
      skyExt: 5, winSillPilot: 0, winSillPax: 0, paxWinN: 0, paxWinShape: 0,
      paxWinZ: 0.45, paxWinPitch: 0.75, paxWinY: 0.5, paxWinW: 0.52,
      paxWinH: 0.4, paxWinR: 0.08, paxWinDepth: 0.006, crPillar: 3, crSill: 0,
      crBand: 3, crCeil: 0, crFrame: 3, crCap: 3, crFrontCap: 0.3,
      crNoseCap: 3, crKeel: 0, botRound: 0, noseCrown: 0.245, noseH: 1.07,
      noseDroop: 0.045, wsBaseLift: 0.05, cowlLoops: 0, cowlEase: 0.29,
      cowlBulge: 0.99, noseFinish: 0, aeroNose: 0, aeroWsLen: 0.9,
      aeroLen: 1.5, aeroDroop: 0.3, aeroTipW: 0.1, aeroTipH: 0.12,
      rearAperture: 0, boomMidOn: 0, boomMidT: 0.35, boomMidPinch: 0.6,
      taperOn: 0, taperLen: 0.6, taperW: 1, taperPanels: 0, boomStyle: 0,
      rodY: 0, rodD: 0.12, rodIncl: 0, boomTwin: 0, boomX: 1.2, boomWf: 0.16,
      boomHf: 0.24, boomWa: 0.112, boomHa: 0.168, boomSquare: 0, boomIncl: 0,
      boomCollar: 0.5, boomDy: 0, boomDz: 0, boomNoseLen: 0.35,
      boomNoseK: 0.7, boomNoseCap: 2, boomTailLen: 0.45, boomTailK: 0.7,
      boomTailCap: 2, aeroAftOn: 0, aeroAftLen: 0.9, aeroAftDroop: 0,
      aeroAftTip: 0.5, aeroAftShape: 0, aeroAftEdge: 0.6, crestH: 0,
      crestAt: 0.55, crestLoops: 1, canopy: 0, bubH: 0.79, bubAt: 0.45,
      bubW: 1, canLoops: 1, bubH2: 0.7, bubAt2: 0.25, bubW2: 1, bubH3: 0.6,
      bubAt3: 0.7, bubW3: 1, arcFit: 1, noseTip: 0.27, aftNoseTip: 0.25,
      crSillNose: 0.9, aftCrSillNose: -1, ringCabW: 0.005, ringWinW: 0,
      ringScrW: 0, ringCowl1W: 0, ringCowl2W: -0.02, aftRingWinW: 0,
      aftRingScrW: 0, aftRingCowl1W: 0, aftRingCowl2W: -0.02, mirror: 0,
      aftPilotLen: 0.42, aftWsRun: 0.95, aftNoseLen: 0.44, aftNoseW: 0.97,
      aftNoseH: 1.07, aftDroop: 0, aftNoseCrown: 0.16, aftCowlEase: 0.29,
      aftCowlBulge: 0.99, aftWsBaseLift: 0.05, aftWsTopOff: 0.081824,
      aftWsBaseBow: 0.45, aftWsCeilBow: 0.3, aftCowlLoops: 0, ringNoseBot: 0,
      ringScrBot: -0.015, ringWinTop: 0, ringWinBot: 0, ringCabTop: 0.005,
      ringCabBot: 0.005, ringNoseTop: 0.105, aftRingNoseTop: 0,
      aftRingNoseBot: 0, winFrameW: 0, winDepth: 0.015, winBlow: 0,
      crGlass: 3, rimW: 0.012, rimWin: 1, rimWs: 1, rimDoor: 0, rimSides: 8,
      rimArc: 3, rimRise: 0.22, paneInset: 0.0025, rimRivet: 0.04, memFast: 1,
      memPitch: 0.03, memDia: 0.0025, memRise: 0.0004, paneThick: 0.004,
      doorOn: 1, doorPax: 0, doorDeep: 1, doorSill: 0, doorSillPax: 0.06,
      doorDepth: 0.004, doorRim: 0.023, bulkZ: 0, doorGone: 0, skinOn: 1,
      glazeOn: 1, intOn: 1, intBulk: 1, intFire: 1, intPillars: 1,
      shellT: 0.035, fireSealW: 0.018, skinT: 0, intCons: 2, intDash: 1,
      dashBack: 0.065, dashLip: 0.035, dashDepth: 0.14, dashCrease: 3,
      dashCrown: 0.05, shoulderOn: 1, shoulderW: 0.07, shoulderH: 0.135,
      shoulderT: 0.003, shoulderLip: 0.027, shoulderRun: 0, doorPanelOn: 0,
      doorPanelT: 0.008, doorPanelGap: 0.008, doorPanelMargin: 0.04,
      doorPanelPocket: 1, cutParts: 1, hgOn: 1, hgFamily: 0, hgCount: 0,
      hgOut: 0.06, hgHorn: 1, hgHornAt: 0, hgHornLen: 0.085, hgSize: 1,
      hgFair: 0, hgLink: 1, hgDetail: 1, hgDoor: 1, hgDoorEdge: 0, lightOn: 1,
      lightSw: 1, li_bayFrac: 0.34, li_bayHalf: 0.17, li_bayChord: 0.13,
      li_bayDepth: 0.06, li_lampSize: 1, li_beaconRpm: 45, li_podLen: 1,
      li_podGirth: 1, li_beaconSink: 0.04, li_navSpan: 0, li_navChord: 0,
      li_navRise: 0, li_plane: 0, li_reflect: 1, li_taxi: 0, li_beacon: 0,
      li_land: 0, li_nav: 0, li_flood: 0, li_instr: 0, li_pedal: 0, li_pax: 0,
      accOn: 1, accFluids: 1, accAccess: 1, accInstr: 1, accAerials: 1,
      accHandling: 1, accDetail: 1, stOn: 1, stCut: 1, stCutGap: 0.012,
      stSolid: 1, stThick: 0.05, stThickTE: 0.012, stX: 0.05, stY: 0.595,
      stZ: 0.145, stCons: 0, stOver: 0, stMount: 0, stCant: 0, stRootGuard: 1,
      stTipZ: 0.145, stTipY: -0.295, stAftZ: -0.17, stAftY: -0.28,
      stBaseZ: -0.19, stBaseY: 0.285, stMidY: -0.565, stUY: -0.385,
      stRootFwd: -0.745, stLEZ: -0.005, stLEY: 0.22, stShoulderZ: 0.035,
      stShoulderY: 0.12, stTopY: -0.005, stTERoot: 0.4, stTEU: 0.005,
      stTEMid: 0.005, stSharpTip: 1.45, stSharpAft: 1.15, stSharpBase: 0,
      stSharpShoulder: 0.45, stSharpLE: 1.05, stSpan: 1, stChord: 1,
      stChordTip: 1, stSweep: 0, stHinge: 0.20742366048889416, finOn: 1,
      finProject: 1, finCut: 1, finVentralOn: 1, finVentralH: 0.4,
      finVentralC: 0.6, finCutGap: 0.009, finSolid: 1, finThick: 0.058,
      finThickTE: 0.015, tailRimN: 4, finFillet: 0.035, finCons: 0,
      finDorsal: 0, finRootGuard: 1, finKeel: 1, finCrA: 0, finCrB: 0,
      finTipZ: -0.42, finTipY: -0.8, finAftZ: -0.16, finAftY: -0.665,
      finBaseZ: 0.1, finBaseY: 0.035, finMidY: -0.315, finUY: -0.26,
      finRootFwd: -0.035, finLEZ: -0.53, finLEY: 0.27, finShoulderZ: 0.17,
      finShoulderY: -0.065, finTopY: -0.005, finTERoot: -0.315, finTEU: -0.31,
      finTEMid: -0.07, finSharpTip: 0, finSharpAft: 3, finSharpBase: 3,
      finSharpShoulder: 3, finSharpLE: 3, finHeight: 1, finChord: 1,
      finChordTip: 1, finSweep: 0, finHinge: 0.20742366048889416, mass: 620,
      cgZ: 1.17, cgY: 0.05, propR: 0.875, propZ: 2.96, s1On: 1, s1Z: 2.43,
      s1X: 0.98, s1Leg: 2, s1R: 0.2, s1Drop: 0.55, s1Brake: 1, s1Steer: 0,
      s1Fair: 0, s1FairSkirt: 0, s1FairTail: 1, s1FairRake: 0, s1FairW: 1,
      s1LegFair: 0, s2On: 1, s2Z: 0.06, s2X: 0, s2Leg: 3, s2R: 0.07,
      s2Drop: 0.22, s2Brake: 0, s2Steer: 1, s2Fair: 0, s2FairSkirt: 0,
      s2FairTail: 1, s2FairRake: 0, s2FairW: 1, s2LegFair: 0, s1AxZ: 0,
      s2AxZ: 0, fairCons: 0, whProfile: 0, whTread: 1, whRibs: 3, whRim: 0,
      whBolts: 6, whCap: 1, whValve: 1, whBrake: 0, whBulge: 1, beamAng: 62,
      beamW: 0.075, beamT: 0.02, beamTaper: 0.72, beamBow: 1.06,
      beamRake: 0.1, linkAng: 58, linkArmW: 0.042, linkSwing: -42, linkVee: 1,
      linkSpread: 0.46, linkX: 0, linkPanel: 1, linkPanelT: 0.004,
      shockKind: 1, shockAt: 0.72, shockZ: 0.34, shockAng: 30,
      bungeeSpan: 0.26, oleoAng: 40, oleoDia: 0.058, oleoCyl: 0.55,
      oleoScissor: 0.052, oleoBrace: 1, oleoBraceZ: 0.42, twR: 0.1,
      twSpringLen: 0.52, twSpringDrop: 0.3, twSpringW: 0.052,
      twSpringT: 0.009, twLeaves: 3, twRake: 18, twTrail: 0.052,
      twLegDrop: 0.1, twSteer: 0, twSteerVis: 1, s1_beamAng: 62,
      s1_beamW: 0.075, s1_beamT: 0.02, s1_beamTaper: 0.72, s1_beamBow: 1.06,
      s1_beamRake: 0.1, s1_linkAng: 26, s1_linkSwing: 33, s1_linkArmW: 0.042,
      s1_linkVee: 1, s1_linkSpread: 0.55, s1_linkX: 1, s1_linkPanel: 1,
      s1_shockKind: 1, s1_shockAt: 0.95, s1_shockZ: 0.29, s1_shockAng: 24,
      s1_bungeeSpan: 0.26, s1_oleoAng: 40, s1_oleoDia: 0.058,
      s1_oleoCyl: 0.55, s1_oleoScissor: 0.052, s1_oleoBrace: 1,
      s1_oleoBraceZ: 0.42, s1_twSpringLen: 0.55, s1_twSpringDrop: 0.3,
      s1_twSpringW: 0.052, s1_twSpringT: 0.009, s1_twLeaves: 3, s1_twRake: 18,
      s1_twTrail: 0.052, s1_twLegDrop: 0.1, s1_twSteer: 0, s1_twSteerVis: 1,
      s2_beamAng: 62, s2_beamW: 0.075, s2_beamT: 0.02, s2_beamTaper: 0.72,
      s2_beamBow: 1.06, s2_beamRake: 0.1, s2_linkAng: 58, s2_linkSwing: -42,
      s2_linkArmW: 0.042, s2_linkVee: 1, s2_linkSpread: 0.46, s2_linkX: 0,
      s2_linkPanel: 1, s2_shockKind: 1, s2_shockAt: 0.72, s2_shockZ: 0.34,
      s2_shockAng: 30, s2_bungeeSpan: 0.26, s2_oleoAng: 40, s2_oleoDia: 0.058,
      s2_oleoCyl: 0.55, s2_oleoScissor: 0.052, s2_oleoBrace: 1,
      s2_oleoBraceZ: 0.42, s2_twSpringLen: 0.25, s2_twSpringDrop: 0.05,
      s2_twSpringW: 0.072, s2_twSpringT: 0.008, s2_twLeaves: 1, s2_twRake: 0,
      s2_twTrail: 0.056, s2_twLegDrop: 0.145, s2_twSteer: 0, s2_twSteerVis: 1,
      gearOn: 1, gearSit: 1, gearFloats: 0, bpCabane: 0, bpStrutZ: 0,
      bpStrutX: 0, bpInter: 0, bpInterAt: 0.62, bpInterZ: 0, bpWires: 1,
      bpWireD: 5, wingOn: 1, wgSpan: 8.3, wgChord: 1.8, wgChordTip: 1.1,
      wgTipX: 0, wgCrankChord: 1.8, wgCrankX: 0, wgDihedral: 0,
      wgIncidence: -1, wgWashout: 1.5, wgCamber: 2, wgThick: 14, wgTip: 0,
      wgPos: 2, wgCentre: 0, wgCentreW: 0, wgBrace: 1, wgCrankAt: 0.55,
      wgDihedralOut: 17.5, wgPanels: 3, wgDx: 0.45, wgDy: -0.16,
      wgParaH: 0.45, wgStrutZ: 0, wgStrutX: 0, wgFlapType: 3, wgFlapSpan: 0.5,
      wgFlapChord: 0.2, wgAilOn: 1, wgAilSpan: 0.38, wgAilChord: 0.22,
      wgCons: 0, w2On: 0, w2Pos: 2, w2ParaH: 0.45, w2Stagger: 0.35, w2Dy: 0,
      w2Span: 10, w2Chord: 1.6, w2ChordTip: 1.6, w2TipX: 0, w2CrankAt: 0,
      w2CrankChord: 1.6, w2CrankX: 0, w2DihedralOut: 6, w2Dihedral: 3,
      w2Incidence: 1.5, w2Washout: 1.5, w2Camber: 2, w2Thick: 12, w2Tip: 2,
      w2Centre: 0, w2Panels: 3, w2Cons: 0, w2FlapType: 0, w2FlapSpan: 0.5,
      w2FlapChord: 0.2, w2AilOn: 1, w2AilSpan: 0.38, w2AilChord: 0.22,
      engOn: 1, engPreset: 0, engPower: 0, engDetail: 0.8, eng_screws: 1,
      engY: -0.015, propOn: 1, engMount: 0, engNacAt: 0.35, engPylonH: 0.3,
      engBlockZ: 0, engBlockY: 0, engAim: 0, engRotate: 0, eng_tStyle: 0,
      eng_tCanD: 0.4, eng_tCanL: 1.05, eng_gearK: 1.2, eng_flatK: 1.26,
      eng_tRpm: 1900, eng_stackStyle: 0, eng_eStyle: 0, eng_canD: 0.0278,
      eng_canL: 0.026, eng_rpm: 2300, eng_volts: 11.1, eng_eFins: 0,
      eng_escOn: 1, eng_leads: 1, eng_plumb: 1, eng_liquid: 0, eng_geared: 0,
      eng_arch: 0, eng_cyl: 2, eng_radialRows: 1, eng_inlineAim: 1,
      eng_vee: 60, eng_bore: 0.0983, eng_stroke: 0.0921, eng_stagger: 0.5,
      eng_twoStroke: 0, eng_blower: 0, eng_boost: 1, eng_critAlt: 0,
      eng_finN: 14, eng_finR: 1.34, eng_headFins: 8, eng_rockerW: 0.95,
      eng_rockerH: 0.66, eng_rockerR: 0.24, eng_rockerBoss: 0.05,
      eng_rockerBossW: 0.52, eng_rodPos: 0, eng_finShape: 0,
      eng_rockerSpan: 0, eng_baseFins: 1, eng_injected: 0, eng_airStyle: 0,
      eng_airbox: 1, eng_intake: 1, eng_exStyle: 1, eng_exDrop: 1.5,
      eng_exOut: 0, eng_exAim: 0, eng_exOutX: 0, eng_exOutY: 0, eng_exOutZ: 0,
      eng_leadR: 0.034, eng_mags: 1, eng_genOn: 1, eng_oilFill: 1,
      eng_radX: 0, eng_radY: 0.55, eng_radZ: 0.55, eng_radW: 2,
      eng_radH: 0.75, eng_radD: 0.42, eng_starter: 1, eng_oilFilter: 1,
      eng_battOn: 1, eng_ecuOn: 0, eng_fuelX: 0, eng_fuelY: 0, eng_thrX: 0,
      eng_thrY: 0, eng_mount: 1, eng_mountX: 1, eng_mountGap: 0.85,
      eng_mountR: 1, eng_fwSpread: 1.5, spinMat: 0, cowlOn: 1, fitNose: 0,
      cowlGap: 0, cw_fwLipOn: 1, cw_fwLipR: 0.004, cw_fwLipRise: 0,
      cw_fwLipIn: 0.025, cw_cowlLen: 0.525, cw_aftW: 0.485, cw_aftH: 0.345,
      cw_taperW: 0.84, cw_taperH: 0.66, cw_lidRise: 0.018, cw_lidLen: 0.125,
      cw_lidShoulder: 0.92, cw_lidRound: 0.56, cw_faceRise: 0.014,
      cw_deckSweep: 0.05, cw_keelSweep: 0.19, cw_waistSweep: 0.79,
      cw_lidMode: 1, cw_lidR: 0.191, cw_lidGap: 0.009, cw_deckH: 1.05,
      cw_keelH: 1.27, cw_waist: 0.31, cw_sqAftTop: 0.41, cw_sqAftBot: 0.6,
      cw_sqFrontTop: 0.51, cw_sqFrontBot: 0.5, cw_lidSqTop: 0.5,
      cw_lidSqBot: 0.6, cw_detail: 1, cw_lobeN: 2, cw_lobeAmp: 0.022,
      cw_lobeT: 0.45, cw_lobeAz: 0, cw_lobeSig: 53, cw_lobeTSig: 0.3,
      cw_cutSpan: 0, cw_cutAz: 270, cw_apMode: 1, cw_apW: 0.366,
      cw_apH: 0.202, cw_apSq: 0.42, cw_apOffX: 0, cw_apOffY: -0.024,
      cw_pairX: 0.3, cw_pairW: 0.124, cw_pairH: 0.082, cw_pairY: 0.104,
      cw_pairSq: 0.86, cw_lipMode: 0, cw_lipThick: 0.007, cw_lipDepth: 0.078,
      cw_lipRound: 0.6, cw_lipProtrude: 0.46, cw_lipInset: 0.046,
      cw_ductLen: 0.22, cw_ductFlare: 0, cw_scoopOn: 1, cw_scoopZ: 0,
      cw_scoopLen: 0.72, cw_scoopW: 0.12, cw_scoopH: 0.056, cw_scoopSq: 1,
      cw_scoopDrop: 0.88, cw_scoopRake: 0, cw_scoopAp: 0.94,
      cw_scoopLipH: 0.007, cw_scoopLipDepth: 0.024, cw_scoopDuct: 0,
      cw_seamOn: 1, cw_seamType: 1, cw_seamPos: 0.745, cw_seamWidth: 0.005,
      cw_seamDepth: 0.0026, cw_partOn: 1, cw_partY: 0, cw_partW: 0.0022,
      cw_fastOn: 1, cw_fastPitch: 0.11, cw_fastD: 0.016, cw_oilOn: 1,
      cw_oilZ: 0.42, cw_oilW: 0.13, cw_oilL: 0.16, cw_oilSq: 1,
      cw_noseOff: 0.06, cw_spinR: 0.101, cw_spinLen: 0.25, cw_spinRound: 0.6,
      cw_bladeStation: 0.42, cw_shaftR: 0.045, cw_shaftLen: 0.3, cw_bladeN: 2,
      cw_propD: 1.83, cw_material: 0, cw_rpm: 2400, cw_tas: 205,
      cw_power: 160, cw_rootChord: 0.165, cw_tipChord: 0.05,
      cw_chordBulge: 0.18, cw_sweep: 0, cw_thickRoot: 0.2, cw_thickTip: 0.09,
      cw_camb: 0.04, cw_tipRound: 0.1, cw_cuff: 0.22, cw_shankR: 0.045,
      cw_slip: 12, cw_aftMode: 0, cw_tailLen: 1.5, cw_tailDrop: 0.02,
      crewOn: 1, seatLayout: 1, seatTilt: 13, seatType: 0, seatZ: 0.215,
      seatH: 0.13, seatRake: 27, seatGap: 0.215, seat2H: 0.13,
      seat2Rake: 34.5, seat2Tilt: 2, ctlStick: 0, ctlThr: 1, ctlPed: 1,
      consoleOn: 0, stickX: 0, stickY: 0, stickZ: 0, floorOn: 1, floorLift: 0,
      trimX: 0, trimY: 0, trimZ: 0, flapCtl: 0, stickLen: 0.44, stickCrank: 0,
      thrX: 0.04, thrY: 0.14, thrZ: 0, thrLen: 0.16, pedalZ: 0.945,
      pedalH: 0.165, pedalSpread: 0.1, pedalAngle: 47, pilOn: 1,
      pilElbows: 0.01, pilKnees: 0, pilRecline: 0,
      cabWho: 0, pilFist: 0.5, pilIdle: 1, swMaster: 0, swAlt: 0,
      fpLegacy: { pilotWho: 0 },   // G3700: the retired pilot pick, kept for this design's fingerprint (bench.js)
      swAvionics: 0, paxFeetOn: 1, paxFeetZ: 0.55, paxFeetY: 0,
      paxFeetX: 0.14, paxIdle: 1, pilHandGrip: 0.075, cabOcc: 0, paxOcc1: 0,
      paxOcc2: 0, paxOcc3: 0, paxOcc4: 0, paxSeatZ: 0.045,
      paxRecline: 0, fltL: 4.3, fltStep: 0.54, fltB: 0.67, fltBeta: 20,
      fltBetaA: 20, fltHs: 0.045, fltAft: 6.5, fltFlat: 0.3, fltBow: 0.36,
      fltBowB: 0.15, fltStern: 0.75, fltSide: 0.22, fltZ: 0, fltDrop: 0.55,
      fltInc: 0, fltTrack: 0.8, fltStrutR: 0.018, fltWires: 1,
      fltStrutAng: 55, fltSpread: 1, acc_fuelCap_sL: 0, acc_fuelCap_lv: 0,
      acc_fuelCapWing_sL: 0, acc_fuelCapWing_lv: 0, acc_fuelDrain_sL: 0,
      acc_fuelDrain_lv: 0, acc_oilDoor_sL: 0, acc_oilDoor_lv: 0,
      acc_staticDrain_sL: 0, acc_staticDrain_lv: 0, acc_inspTail_sL: 0,
      acc_inspTail_lv: 0, acc_inspBelly_sL: 0, acc_inspBelly_lv: 0,
      acc_inspAileron_sL: 0, acc_inspAileron_lv: 0, acc_fuelCapWing2_sL: 0,
      acc_fuelCapWing2_lv: 0, acc_inspAileron2_sL: 0, acc_inspAileron2_lv: 0,
      acc_baggageDoor_sL: 0, acc_baggageDoor_lv: 0, acc_staticPort_sL: 0,
      acc_staticPort_lv: 0, acc_venturi_sL: 0, acc_venturi_lv: 0,
      acc_oatProbe_sL: 0, acc_oatProbe_lv: 0, acc_commAerial_sL: 0,
      acc_commAerial_lv: 0, acc_navAerial_sL: 0, acc_navAerial_lv: 0,
      acc_xpdrAerial_sL: 0, acc_xpdrAerial_lv: 0, acc_beacon_sL: 0,
      acc_beacon_lv: 0, acc_step_sL: 0, acc_step_lv: 0, acc_doorHandle_sL: 0,
      acc_doorHandle_lv: 0, acc_grabHandle_sL: 0, acc_grabHandle_lv: 0,
      acc_tieDownTail_sL: 0, acc_tieDownTail_lv: 0, s2_twHornY: 0.11,
      cw_stubDeckH: 1.27, cw_stubWaist: -0.07, cw_stubKeelH: 0.83,
      cw_stubSqTop: 0.53, cw_stubSqBot: 0.35,
    },
    // THE CHINOOK (G461, 2026-09-21): the user's birdman.json — "the
    // architecture from the birdman chinook 2S, eyeballed" — measured against
    // the Chinook Plus 2 / Rotax 582 sheet and corrected through the headless
    // join (futureDesigns/CHINOOK-STUDY-2026-09-21.md; builds/chinook_2026-09-21_
    // corrected.json is the file this row was imported from, verbatim).
    "chinook": {
      _base: "template", planeScale: 0.745, paxCount: 1, paxLen: 0.7,
      pilotLen: 0.42, boomLen: 3.3, tailLen: 0.169815, cabPillarW: 0.115,
      paxPillarW: 0.11, pillarW: 0.1, leanPaxDeg: 0, leanCabDeg: 0,
      leanPivot: "floor", halfW: 0.48, roofHalfW: 0.195, roofY: 0.815,
      keelY: -0.71, floorY: -0.58, ceilInset: 0.2, waistY: -0.4, bandH: 0.052,
      aftRoofY: 0.78, aftKeelY: -0.765, tailHalfW: 0.053446, tailRoofY: 0.3,
      tailKeelY: -0.07775, ringPullIn: 0, wsRun: 1.28, wsTopOff: 0.081824,
      wsBaseBow: 0.48, wsCeilBow: 0.115, apilW: 0.92, apilPerp: 1, noseLen: 0.38,
      noseW: 0.8, pfW: 0.3, topRound: 0, topAngCeil: 52, topAngRoof: 81,
      topComp: 1.03, bubble: 1, skylight: 0, skyExt: 5, winSillPilot: 0,
      winSillPax: 0, paxWinN: 0, paxWinShape: 0, paxWinZ: 0.45,
      paxWinPitch: 0.75, paxWinY: 0.5, paxWinW: 0.52, paxWinH: 0.4,
      paxWinR: 0.08, paxWinDepth: 0.006, crPillar: 3, crSill: 3, crBand: 3,
      crCeil: 3, crFrame: 3, crCap: 3, crFrontCap: 0.65, crNoseCap: 3, crKeel: 3,
      botRound: 1, noseCrown: 0, noseH: 0.06, noseDroop: 0.08, wsBaseLift: 0,
      cowlLoops: 2, cowlEase: 0.62, cowlBulge: 1.06, noseFinish: 1, aeroNose: 0,
      aeroWsLen: 0.9, aeroLen: 1.5, aeroDroop: 0.3, aeroTipW: 0.1,
      aeroTipH: 0.12, rearAperture: 0, boomMidOn: 1, boomMidT: 0.38,
      boomMidPinch: 0.86, taperOn: 1, taperLen: 0.25, taperW: 0.78,
      taperPanels: 1, boomStyle: 1, rodY: -0.415, rodD: 0.12, rodIncl: 6,
      boomTwin: 0, boomX: 1.2, boomWf: 0.16, boomHf: 0.24, boomWa: 0.112,
      boomHa: 0.168, boomSquare: 0, boomIncl: 0, boomCollar: 0.5, boomDy: 0,
      boomDz: 0, boomNoseLen: 0.35, boomNoseK: 0.7, boomNoseCap: 2,
      boomTailLen: 0.45, boomTailK: 0.7, boomTailCap: 2, aeroAftOn: 0,
      aeroAftLen: 0.9, aeroAftDroop: 0, aeroAftTip: 0.5, aeroAftShape: 0,
      aeroAftEdge: 0.6, crestH: 0, crestAt: 0.55, crestLoops: 1, canopy: 0,
      bubH: 0.79, bubAt: 0.45, bubW: 1.25, canLoops: 1, bubH2: 0.7, bubAt2: 0.25,
      bubW2: 1, bubH3: 0.6, bubAt3: 0.7, bubW3: 1, arcFit: 1, noseTip: 0.98,
      aftNoseTip: -1, crSillNose: 3, aftCrSillNose: -1, ringCabW: 0, ringWinW: 0,
      ringScrW: 0, ringCowl1W: 0, ringCowl2W: -0.02, aftRingWinW: -1,
      aftRingScrW: -1, aftRingCowl1W: -1, aftRingCowl2W: -1, mirror: 0,
      aftPilotLen: -1, aftWsRun: -1, aftNoseLen: -1, aftNoseW: -1, aftNoseH: -1,
      aftDroop: -1, aftNoseCrown: -1, aftCowlEase: -1, aftCowlBulge: -1,
      aftWsBaseLift: -1, aftWsTopOff: -1, aftWsBaseBow: -1, aftWsCeilBow: -1,
      aftCowlLoops: -1, ringNoseBot: 0, ringScrBot: -0.015, ringWinTop: 0,
      ringWinBot: 0, ringCabTop: 0, ringCabBot: 0, ringNoseTop: 0,
      aftRingNoseTop: -1, aftRingNoseBot: -1, winFrameW: 0, winDepth: 0.015,
      winBlow: 0, crGlass: 3, rimW: 0.012, rimWin: 1, rimWs: 1, rimDoor: 0,
      rimSides: 8, rimArc: 3, rimRise: 0.22, paneInset: 0.0025, rimRivet: 0.04,
      memFast: 1, memPitch: 0.03, memDia: 0.0025, memRise: 0.0004,
      paneThick: 0.004, doorOn: 0, doorPax: 0, doorDeep: 1, doorSill: 0.06,
      doorSillPax: 0.06, doorDepth: 0.004, doorRim: 0.02, bulkZ: 0, doorGone: 0,
      skinOn: 1, glazeOn: 1, intOn: 1, intBulk: 1, intFire: 1, intPillars: 1,
      shellT: 0.035, fireSealW: 0.018, skinT: 0, intCons: 4, intDash: 1,
      dashBack: 0.05, dashLip: 0.035, dashDepth: 0.12, dashCrease: 3,
      dashCrown: 0.175, shoulderOn: 1, shoulderW: 0.07, shoulderH: 0.135,
      shoulderT: 0.003, shoulderLip: 0.027, shoulderRun: 0, doorPanelOn: 0,
      doorPanelT: 0.008, doorPanelGap: 0.008, doorPanelMargin: 0.04,
      doorPanelPocket: 1, cutParts: 1, hgOn: 1, hgFamily: 0, hgCount: 0,
      hgOut: 0.06, hgHorn: 1, hgHornAt: 0, hgHornLen: 0.085, hgSize: 1,
      hgFair: 0, hgLink: 1, hgDetail: 1, hgDoor: 1, hgDoorEdge: 0, lightOn: 1,
      lightSw: 1, li_bayFrac: 0.24, li_bayHalf: 0.17, li_bayChord: 0.13,
      li_bayDepth: 0.06, li_lampSize: 1, li_beaconRpm: 45, li_podLen: 1,
      li_podGirth: 1, li_beaconSink: 0.04, li_navSpan: 0.02, li_navChord: 0.1,
      li_navRise: 0, li_plane: 0, li_reflect: 1, li_taxi: 0, li_beacon: 0,
      li_land: 0, li_nav: 0, li_flood: 0, li_instr: 0, li_pedal: 0, li_pax: 0,
      accOn: 1, accFluids: 0, accAccess: 1, accInstr: 1, accAerials: 1,
      accHandling: 1, accDetail: 1, stOn: 1, stCut: 1, stCutGap: 0.012,
      stSolid: 1, stThick: 0.05, stThickTE: 0.012, stX: 0.05, stY: -0.03,
      stZ: -0.145, stCons: 0, stOver: 0, stMount: 0, stCant: 0, stRootGuard: 1,
      stTipZ: -0.2, stTipY: -0.3, stAftZ: 0, stAftY: -0.3, stBaseZ: 0,
      stBaseY: 0, stMidY: -0.2, stUY: 0, stRootFwd: 0, stLEZ: -0.1, stLEY: 0,
      stShoulderZ: 0.305521, stShoulderY: 0, stTopY: 0, stTERoot: 0, stTEU: 0,
      stTEMid: 0, stSharpTip: 3, stSharpAft: 3, stSharpBase: 3,
      stSharpShoulder: 0, stSharpLE: 3, stSpan: 1.1616124712157891,
      stChord: 1.1616124712157891, stChordTip: 0.5, stSweep: 4, stHinge: 0.31,
      finOn: 1, finProject: 1, finCut: 1, finVentralOn: 1, finVentralH: 0.4,
      finVentralC: 0.6, finVentralZ: 0.08, finVentralTip: 0.35, finCutGap: 0.013,
      finSolid: 1, finThick: 0.06, finThickTE: 0.015, tailRimN: 4,
      finFillet: 0.075, finCons: 0, finDorsal: 1, finRootGuard: 1, finKeel: 1,
      finCrA: 0, finCrB: 0, finTipZ: -0.2, finTipY: -0.305, finAftZ: 0,
      finAftY: -0.3, finBaseZ: -0.04, finBaseY: 0.325, finMidY: -0.02,
      finUY: -0.015, finRootFwd: 0.015, finLEZ: -0.1, finLEY: 0,
      finShoulderZ: 0.305521, finShoulderY: 0, finTopY: 0, finTERoot: 0,
      finTEU: 0, finTEMid: 0, finSharpTip: 3, finSharpAft: 3, finSharpBase: 3,
      finSharpShoulder: 0, finSharpLE: 3, finHeight: 1.03, finChord: 1.32,
      finChordTip: 0.54, finSweep: -2, finHinge: 0.38, mass: 620, cgZ: 1.17,
      cgY: 0.05, propR: 0.875, propZ: 2.96, s1On: 1, s1Z: 1.85, s1X: 0.8,
      s1Leg: 1, s1R: 0.2, s1Drop: 0.22, s1Brake: 1, s1Steer: 0, s1Fair: 0,
      s1FairSkirt: 0, s1FairTail: 1, s1FairRake: 0, s1FairW: 1, s1LegFair: 0,
      s2On: 1, s2Z: 0.06, s2X: 0, s2Leg: 3, s2R: 0.07, s2Drop: 0.37, s2Brake: 0,
      s2Steer: 1, s2Fair: 0, s2FairSkirt: 0, s2FairTail: 1, s2FairRake: 0,
      s2FairW: 1, s2LegFair: 0, s1AxZ: -0.12, s2AxZ: 0, fairCons: 0,
      whProfile: 0, whTread: 0, whRibs: 3, whRim: 0, whBolts: 6, whCap: 1,
      whValve: 1, whBrake: 0, whBulge: 1, beamAng: 62, beamW: 0.075, beamT: 0.02,
      beamTaper: 0.72, beamBow: 1.06, beamRake: 0.1, linkAng: 58,
      linkArmW: 0.042, linkSwing: -42, linkVee: 1, linkSpread: 0.46, linkX: 0,
      linkPanel: 1, linkPanelT: 0.004, shockKind: 1, shockAt: 0.72, shockZ: 0.34,
      shockAng: 30, bungeeSpan: 0.26, oleoAng: 40, oleoDia: 0.058, oleoCyl: 0.55,
      oleoScissor: 0.052, oleoBrace: 1, oleoBraceZ: 0.42, twR: 0.1,
      twSpringLen: 0.52, twSpringDrop: 0.3, twSpringW: 0.052, twSpringT: 0.009,
      twLeaves: 3, twRake: 18, twTrail: 0.052, twLegDrop: 0.1, twSteer: 0,
      twSteerVis: 1, s1_beamAng: 62, s1_beamW: 0.075, s1_beamT: 0.02,
      s1_beamTaper: 0.72, s1_beamBow: 1.06, s1_beamRake: 0.1, s1_linkAng: 25,
      s1_linkSwing: 17, s1_linkArmW: 0.042, s1_linkVee: 1, s1_linkSpread: 0.49,
      s1_linkX: 0, s1_linkPanel: 0, s1_shockKind: 2, s1_shockAt: 0.92,
      s1_shockZ: 0.01, s1_shockAng: 90, s1_bungeeSpan: 0.26, s1_oleoAng: 40,
      s1_oleoDia: 0.058, s1_oleoCyl: 0.55, s1_oleoScissor: 0.052,
      s1_oleoBrace: 1, s1_oleoBraceZ: 0.42, s1_twSpringLen: 0.55,
      s1_twSpringDrop: 0.3, s1_twSpringW: 0.052, s1_twSpringT: 0.009,
      s1_twLeaves: 3, s1_twRake: 18, s1_twTrail: 0.052, s1_twLegDrop: 0.1,
      s1_twSteer: 0, s1_twSteerVis: 1, s2_beamAng: 62, s2_beamW: 0.075,
      s2_beamT: 0.02, s2_beamTaper: 0.72, s2_beamBow: 1.06, s2_beamRake: 0.1,
      s2_linkAng: 58, s2_linkSwing: -42, s2_linkArmW: 0.042, s2_linkVee: 1,
      s2_linkSpread: 0.46, s2_linkX: 0, s2_linkPanel: 1, s2_shockKind: 1,
      s2_shockAt: 0.72, s2_shockZ: 0.34, s2_shockAng: 30, s2_bungeeSpan: 0.26,
      s2_oleoAng: 40, s2_oleoDia: 0.058, s2_oleoCyl: 0.55, s2_oleoScissor: 0.052,
      s2_oleoBrace: 1, s2_oleoBraceZ: 0.42, s2_twSpringLen: 0.32,
      s2_twSpringDrop: 0.09, s2_twSpringW: 0.072, s2_twSpringT: 0.008,
      s2_twLeaves: 1, s2_twRake: 0, s2_twTrail: 0.048, s2_twLegDrop: 0.09,
      s2_twSteer: 0, s2_twSteerVis: 1, gearOn: 1, gearSit: 1, gearFloats: 0,
      bpCabane: 0, bpStrutZ: 0, bpStrutX: 0, bpInter: 0, bpInterAt: 0.62,
      bpInterZ: 0, bpWires: 1, bpWireD: 5, wingOn: 1, wgSpan: 9.75,
      wgChord: 1.47, wgChordTip: 1.47, wgTipX: 0, wgCrankChord: 1.47,
      wgCrankX: 0, wgDihedral: 3, wgIncidence: 1.5, wgWashout: 1.5, wgCamber: 2,
      wgThick: 12, wgTip: 1, wgPos: 0, wgCentre: 3, wgCentreW: 1.9, wgBrace: 0,
      wgCrankAt: 0, wgDihedralOut: 6, wgPanels: 3, wgDx: -0.2, wgDy: -0.06,
      wgParaH: 0.45, wgStrutZ: 0, wgStrutX: 0, wgFlapType: 3, wgFlapSpan: 0.5,
      wgFlapChord: 0.2, wgAilOn: 1, wgAilSpan: 0.38, wgAilChord: 0.22, wgCons: 0,
      w2On: 0, w2Pos: 2, w2ParaH: 0.45, w2Stagger: 0.35, w2Dy: 0, w2Span: 10,
      w2Chord: 1.6, w2ChordTip: 1.6, w2TipX: 0, w2CrankAt: 0, w2CrankChord: 1.6,
      w2CrankX: 0, w2DihedralOut: 6, w2Dihedral: 3, w2Incidence: 1.5,
      w2Washout: 1.5, w2Camber: 2, w2Thick: 12, w2Tip: 2, w2Centre: 0,
      w2Panels: 3, w2Cons: 0, w2FlapType: 0, w2FlapSpan: 0.5, w2FlapChord: 0.2,
      w2AilOn: 1, w2AilSpan: 0.38, w2AilChord: 0.22, engOn: 1, engPreset: 9,
      engPower: 0, engDetail: 0.8, eng_screws: 1, engY: 0.355, propOn: 1,
      engMount: 1, engNacAt: 0.35, engPylonH: 0.3, engBlockZ: 0.35,
      engBlockY: 0.4, engAim: 0, engTilt: 0, engRotate: 0, eng_tStyle: 0,
      eng_tCanD: 0.4, eng_tCanL: 1.05, eng_gearK: 1.2, eng_flatK: 1.26,
      eng_tRpm: 1900, eng_stackStyle: 0, eng_eStyle: 0, eng_canD: 0.0278,
      eng_canL: 0.026, eng_rpm: 6500, eng_volts: 11.1, eng_eFins: 0,
      eng_escOn: 1, eng_leads: 1, eng_plumb: 1, eng_liquid: 1, eng_geared: 1,
      eng_arch: 1, eng_cyl: 1, eng_radialRows: 1, eng_inlineAim: 1, eng_vee: 60,
      eng_bore: 0.076, eng_stroke: 0.064, eng_stagger: 0.5, eng_twoStroke: 1,
      eng_blower: 0, eng_boost: 1, eng_critAlt: 0, eng_finN: 14, eng_finR: 1.34,
      eng_headFins: 8, eng_rockerW: 0.95, eng_rockerH: 0.66, eng_rockerR: 0.24,
      eng_rockerBoss: 0.05, eng_rockerBossW: 0.52, eng_rodPos: 0,
      eng_finShape: 0, eng_rockerSpan: 0, eng_baseFins: 1, eng_injected: 0,
      eng_airStyle: 0, eng_airbox: 1, eng_intake: 1, eng_exStyle: 3,
      eng_exDrop: 1.5, eng_exOut: 0, eng_exAim: 0, eng_exOutX: 0, eng_exOutY: 0,
      eng_exOutZ: 0, eng_leadR: 0.034, eng_mags: 1, eng_genOn: 1, eng_oilFill: 1,
      eng_radX: 0, eng_radY: 0.55, eng_radZ: 0.55, eng_radW: 2, eng_radH: 0.75,
      eng_radD: 0.42, eng_starter: 1, eng_oilFilter: 1, eng_battOn: 1,
      eng_ecuOn: 0, eng_fuelX: 0, eng_fuelY: 0, eng_thrX: 0, eng_thrY: 0,
      eng_mount: 1, eng_mountX: 1, eng_mountGap: 0.85, eng_mountR: 1,
      eng_fwSpread: 1.5, spinMat: 0, cowlOn: 0, fitNose: 1, cowlGap: 0,
      cw_fwLipOn: 1, cw_fwLipR: 0.004, cw_fwLipRise: 0, cw_fwLipIn: 0.025,
      cw_cowlLen: 0.455, cw_aftW: 0.5346006505551372,
      cw_aftH: 0.3406349704887502, cw_taperW: 0.82, cw_taperH: 0.78,
      cw_lidRise: 0.06, cw_lidLen: 0.125, cw_lidShoulder: 0.45,
      cw_lidRound: 0.53, cw_faceRise: 0.018, cw_deckSweep: 0, cw_keelSweep: 0.55,
      cw_waistSweep: 0, cw_lidMode: 1, cw_lidR: 0.17, cw_lidGap: 0.009,
      cw_deckH: 1, cw_keelH: 1, cw_waist: 0.05337383734191484,
      cw_sqAftTop: 0.5329149083978864, cw_sqAftBot: 0.5639850552920584,
      cw_sqFrontTop: 0.54, cw_sqFrontBot: 0.48, cw_lidSqTop: 0.62,
      cw_lidSqBot: 0.6, cw_detail: 1, cw_lobeN: 2, cw_lobeAmp: 0.022,
      cw_lobeT: 0.45, cw_lobeAz: 0, cw_lobeSig: 34, cw_lobeTSig: 0.3,
      cw_cutSpan: 0, cw_cutAz: 270, cw_apMode: 1, cw_apW: 0.296, cw_apH: 0.108,
      cw_apSq: 0.47, cw_apOffX: 0, cw_apOffY: 0, cw_pairX: 0.2, cw_pairW: 0.08,
      cw_pairH: 0.048, cw_pairY: 0.012, cw_pairSq: 0.625, cw_lipMode: 0,
      cw_lipThick: 0.009, cw_lipDepth: 0.055, cw_lipRound: 0.55,
      cw_lipProtrude: 0.5, cw_lipInset: 0.028, cw_ductLen: 0.12, cw_ductFlare: 0,
      cw_scoopOn: 1, cw_scoopZ: 0, cw_scoopLen: 0.22, cw_scoopW: 0.065,
      cw_scoopH: 0.055, cw_scoopSq: 0.5, cw_scoopDrop: 0.7, cw_scoopRake: 0.18,
      cw_scoopAp: 0.68, cw_scoopLipH: 0.011, cw_scoopLipDepth: 0.032,
      cw_scoopDuct: 0.125, cw_seamOn: 1, cw_seamType: 1, cw_seamPos: 0.745,
      cw_seamWidth: 0.005, cw_seamDepth: 0.0022, cw_partOn: 1, cw_partY: 0,
      cw_partW: 0.0022, cw_fastOn: 1, cw_fastPitch: 0.11, cw_fastD: 0.016,
      cw_oilOn: 1, cw_oilZ: 0.42, cw_oilW: 0.13, cw_oilL: 0.16, cw_oilSq: 1,
      cw_noseOff: -0.04, cw_spinR: 0.101, cw_spinLen: 0.25, cw_spinRound: 0.6,
      cw_bladeStation: 0.42, cw_shaftR: 0.045, cw_shaftLen: 0.3, cw_bladeN: 3,
      cw_propD: 1.73, cw_material: 0, cw_rpm: 2400, cw_tas: 205, cw_power: 160,
      cw_rootChord: 0.165, cw_tipChord: 0.05, cw_chordBulge: 0.18, cw_sweep: 0,
      cw_thickRoot: 0.2, cw_thickTip: 0.09, cw_camb: 0.04, cw_tipRound: 0.1,
      cw_cuff: 0.22, cw_shankR: 0.045, cw_slip: 12, cw_aftMode: 0,
      cw_tailLen: 1.5, cw_tailDrop: 0.02, crewOn: 1, seatLayout: 0, seatTilt: 3,
      seatBelt: 0, seatType: 1, seatZ: 0.205, seatH: 0.08, seatRake: 13,
      seatGap: 0.23, seat2H: -1, seat2Rake: -1, seat2Tilt: -1, ctlStick: 0,
      ctlThr: 5, ctlPed: 1, consoleOn: 0, stickX: 0, stickY: 0, stickZ: 0,
      yokeGap: 0.16, floorOn: 1, floorLift: 0, trimX: 0, trimY: 0, trimZ: 0,
      flapCtl: 1, stickLen: 0.44, stickCrank: 0, thrX: 0, thrY: 0, thrZ: 0,
      thrLen: 0.16, pedalZ: 0.9, pedalH: 0.18, pedalSpread: 0.1, pedalAngle: 25,
      pilOn: 1, pilElbows: 0.08, pilKnees: 0, pilRecline: 0,
      cabWho: 0, pilFist: 0.75, pilIdle: 1,
      fpLegacy: { pilotWho: 2 },   // G3700: the retired pilot pick, kept for this design's fingerprint (bench.js)
      swMaster: 0, swAlt: 0, swAvionics: 0, paxFeetOn: 1, paxFeetZ: 0.67,
      paxFeetY: 0.18, paxFeetX: 0.14, paxIdle: 1, pilHandGrip: 0.045, cabOcc: 0,
      paxOcc1: 0, paxOcc2: 0, paxOcc3: 0, paxOcc4: 0, paxSeatZ: 0.185,
      paxRecline: 0, fltPreset: 15, fltDetail: 1, fltPaddle: 1,
      fltRudder: 1, fltL: 4.3, fltStep: 0.54, fltB: 0.67,
      fltH: 0.45454545454545453, fltBeta: 20, fltBetaBow: 30.21892547607422,
      fltBetaA: 20, fltHs: 0.045, fltAft: 6.5, fltAftCurve: 0.020273656845092775,
      fltFlat: 0.3, fltStem: 0.1578107452392578, fltRake: 12, fltNoseR: 0.1,
      fltPlan: 3.958951473236084, fltStern: 0.75, fltFlare: 4,
      fltMass: 27.200000000000003, fltSpreadAft: 0.36, fltZ: 0, fltDrop: 0.55,
      fltInc: 0, fltTrack: 0.8, fltStrutR: 0.018, fltWires: 1, fltStrutAng: 55,
      fltSpread: 1, acc_fuelCap_sL: 0, acc_fuelCap_lv: 0, acc_fuelCapWing_sL: 0,
      acc_fuelCapWing_lv: 0, acc_fuelDrain_sL: 0, acc_fuelDrain_lv: 0,
      acc_oilDoor_sL: 0, acc_oilDoor_lv: 0, acc_staticDrain_sL: 0,
      acc_staticDrain_lv: 0, acc_inspTail_sL: 0, acc_inspTail_lv: 0,
      acc_inspBelly_sL: 0, acc_inspBelly_lv: 0, acc_inspAileron_sL: 0,
      acc_inspAileron_lv: 0, acc_fuelCapWing2_sL: 0, acc_fuelCapWing2_lv: 0,
      acc_inspAileron2_sL: 0, acc_inspAileron2_lv: 0, acc_baggageDoor_sL: 0,
      acc_baggageDoor_lv: 0, acc_staticPort_sL: 0, acc_staticPort_lv: 0,
      acc_venturi_sL: 0, acc_venturi_lv: 0, acc_oatProbe_sL: 0,
      acc_oatProbe_lv: 0, acc_commAerial_sL: 0, acc_commAerial_lv: 0,
      acc_navAerial_sL: 0, acc_navAerial_lv: 0, acc_xpdrAerial_sL: 0,
      acc_xpdrAerial_lv: 0, acc_beacon_sL: 0, acc_beacon_lv: 0, acc_step_sL: 0,
      acc_step_lv: 0, acc_doorHandle_sL: 0, acc_doorHandle_lv: 0,
      acc_grabHandle_sL: 0, acc_grabHandle_lv: 0, acc_tieDownTail_sL: 0,
      acc_tieDownTail_lv: 0, fltBow: 0.36, fltBowB: 0.15, fltSide: 0.22,
      cw_stubDeckH: 1.27, cw_stubWaist: -0.07, cw_stubKeelH: 0.83,
      cw_stubSqTop: 0.53, cw_stubSqBot: 0.35,
    },
  },

  // THE WHOLE AEROPLANE, for the stock rows that are a BUILD and not just a
  // shape. `presets` above is the cage — it is what the bench's preset menu
  // applies, and a cage is all a bench can use. The shelf's stock list is
  // the GAME's, and a player picking "piper cub" out of it wants the
  // aeroplane the cage was drawn for: its wing, its tail, its undercarriage,
  // its engine and propeller, its paint and its finish. Keyed by the same
  // name, merged over the baked cage by garage.js; a preset with no entry
  // here stays what it always was, so nothing else moves.
  //
  // SECTIONS ONLY, never `cage`: one declaration of the shape, above.
  // NULLS ARE KEPT AND ARE LOAD-BEARING — a null field is one the generator
  // DERIVES, and freezing the derived number here would stop it following
  // what it was derived from (garage.js, "WHAT IS SAVED IS THE SPEC, NULLS
  // AND ALL").
  builds: {
    'cessna 172': {
      wings: [{
          span: 11,
          chord: 1.63,
          taper: 0.687116564417178,
          sweep: null,
          dihedral: 1.7,
          position: "high",
          tip: "square",
          incidence: 1.5,
          washout: 3,
          naca: 2414,
          panels: 3,
          crankAt: 0.45,
          dihedralOut: 1.7,
          crankChord: 1.63,
          crankX: 0,
          tipX: 0.15,
          cuts: [1.15, 1.49],
          centre: "open",
          cabaneH: null,
          xLE: 0.15444999999999984,
          place: { dx: 0, dy: 0 },
          centreW: 1.05,
          yRoot: 1.4203374513171196 }],
      bracing: { type: "strut", struts: 1, interplane: "none", interplaneAt: 0.62, wires: "both", cabane: "N" },   // G776: the cage row's wgStruts 1
      controls: {
        flap: { type: "slotted", span: 0.55, chord: 0.2 },
        aileron: { span: 0.35, chord: 0.22 },
        elevator: { chord: 0.43955146126067945 },
        rudder: { chord: 0.5546841611226784 } },
      engines: [{
          type: "a65_sensenich74",
          mount: "nose",
          place: { dx: 0, dy: 0 },
          x: -1.1015481419851607,
          custom: {
            mass: 144.1447732668502,
            powerW: 118366.20763871097,
            rpm: 2450,
            gear: 1,
            torque: 461.3526622222656,
            aspiration: "na",
            family: "four",
            cooling: "air",
            cgAft: 0.243,
            name: "custom Flat (boxer) 4-cyl 5.9 L" },
          sense: 1 }],
      meta: { class: "n23", role: "touring", name: "cessna172", reg: "F-GCES" },
      fuel: { litres: 212, tank: "wing" },
      systems: {
        fit: "custom",
        units: "aviation",
        items: ["asi", "alt", "vsi", "ai", "aiE", "dg", "turn", "tacho", "gmeter", "oilP", "oilT", "fuel", "fuelSight", "volts", "clock", "hobbs", "compass"],
        elec: { battery: "lead", alternator: "alt60", starter: "yes", vac: "pump" },
        avionics: { com: "compact", xpdr: "modeS", nav: "vor", gps: "none" },
        side: "pilot",
        look: { bezel: "plastic", sw: "toggle" } },
      cabin: {
        baggage: 40,
        seating: "side2",
        glazing: "bubble",
        pilots: 2,
        pax: 0,
        halfW: 0.4923159414290095,
        h: 1.5103374513171195,
        len: 0.894,
        noseGap: 0.9535999999999998,
        seatX: 0,
        seatY: 0.1,
        seatPitch: 0.86,
        seatsX: [0.49859999999999965, 0.49859999999999965, 1.5231, 1.5231],
        seats: 4,
        occupied: [1, 1, 0, 0],
        panel: { on: true, depth: 0.27, inset: 0.06, wrap: 0.5 },
        pilot: {
          show: true,
          stature: 1.75,
          lean: 17,
          thigh: -9,
          shank: 10,
          armDown: 40,
          fore: 6,
          head: -11,
          armIn: 26,
          ankle: 40,
          toeOut: 7,
          hipOut: 0,
          kneeOut: 3 },
        canopy: {
          height: 0,
          sill: 0.3,
          skew: 0.42,
          bubble: 0.7,
          lid: 1,
          width: 1,
          x0: null,
          x1: null,
          reach: null,
          joint: "square",
          jointRun: 3,
          facet: false,
          sun: 0,
          sunStart: 0.38,
          sides: false,
          sideTop: 0.34,
          sideDepth: 0.5,
          sideReach: 1,
          sideGap: 0.1,
          wsAngle: null,
          wsCurve: 1,
          style: "screen" } },
      gear: {
        type: "tricycle",
        suspension: "spring",
        fairing: "spat",
        twFairing: "spat",
        legFair: "fair",
        twLegFair: "fair",
        fairTail: 1,
        twFairTail: 1,
        fairMat: "glass",
        track: 2.54,
        x: 1.272364295,
        y: -0.3404224458240612,
        wheelR: 0.185,
        twX: -0.33663570499999995,
        twY: -0.36318158922768484,
        twR: 0.14,
        stiffness: 1,
        legDrop: null,
        twLeg: null,
        camber: 0,
        place: { dx: 0, dtrack: 0 },
        floats: {
          L: 6.95,
          xs: 3.6835000000000004,
          B: 0.68,
          beta: 29,
          betaA: 12.5,
          hs: 0.115,
          aftAngle: 8.5,
          xFlat: 2.1732650000000002,
          yBow: 0.43,
          bBow: 0.26520000000000005,
          bStern: 0.73,
          hSide: 0.5,
          y: -1.0904224458240612,
          track: 0.8,
          volDeck: 1.887071424779946,
          inc: -0.5,
          x: 1.6374914473618898 } },
      paint: { job: "full", sweep: 0.65, base: 15722191, trim: 2902577, gloss: 0.42, regX: 0.3 },
      finish: {
        sections: {
          float: { fin: "composite", tint: 14870507 },
          spat: { tint: 13734731 },
          wingSkin: { rough: 0.65, metal: 1 },
          body: { metal: 1 },
          ceilingLoop: { metal: 1 },
          floorLoop: { metal: 1 },
          pillarCabin: { metal: 1 },
          pillarFront: { metal: 1 },
          pillarPassenger: { metal: 1 },
          pillarTail: { metal: 1 },
          pillarTaper: { metal: 1 },
          pillarWindow: { metal: 1 },
          taper: { metal: 1 },
          waistband: { metal: 1 } },
        decals: {
          regH: 0.28,
          regL: 3.6,
          regC: -0.27,
          regCol: 0,
          regMetal: 1,
          regW: 1.5972171683933425,
          m1On: 1,
          m1Pat: 1,
          m1A: 2902577,
          m1B: 13201194,
          m1D: 15722191,
          m1Metal: 1,
          m1L: -1.65,
          m1C: 0.02,
          m1W: 11.4,
          m1H: 0.99,
          m1Rot: 0.04,
          m1Tgt: 2,
          m1Mode: 1 },
        wear: 0 },
      cargo: { len: 0, kg: 0 },
      energy: {
        kind: "fuel",
        fuel: "avgas100LL",
        cell: "lifepo4",
        kWh: 0,
        vessel: null,
        finish: null,
        hue: 0,
        tint: null,
        vessels: [{
            bay: "wingRoot",
            capacity: 212,
            along: 0.28,
            lv: null,
            rot: 0,
            form: "box",
            finish: null,
            hue: null,
            tint: null }] },
      outfit: { seats: "sling" },
      fuselage: {
        material: "alloy",
        shape: "straight",
        covering: "skin",
        tailArm: 5.7514,
        postGap: 0.12641217500000002,
        tailBays: 4,
        tailW: 0.0894607724513216,
        tailBot: 0.3679362687224861,
        tailTop: 0.8255364705444412,
        boom: "loft",
        profile: [{ t: 0, w: 0.495234508044387, yb: -0.009343480978522556, yt: 1.501328981758137 }, { t: 0.125, w: 0.43817835932765725, yb: 0.032196769670364, yt: 1.1545020346241868 }, { t: 0.25, w: 0.3895401514315414, yb: 0.07065278666412778, yt: 0.9647111634219824 }, { t: 0.375, w: 0.33978229966227325, yb: 0.12024939548359592, yt: 0.9414922723069288 }, { t: 0.5, w: 0.28993247194995575, yb: 0.16984600430306407, yt: 0.9182733811918751 }, { t: 0.625, w: 0.23997202602227002, yb: 0.21944261312253233, yt: 0.8950544900768215 }, { t: 0.75, w: 0.18987842249487194, yb: 0.2690392219420005, yt: 0.8718355989617678 }, { t: 0.875, w: 0.13962023792697975, yb: 0.3186358307614686, yt: 0.8486167078467141 }, { t: 1, w: 0.0894607724513216, yb: 0.3679362687224861, yt: 0.8255364705444412 }],
        tailY: 0,
        cowlDeck: 0.7691804744677179,
        windRun: 0.26,
        crownTop: 0.72,
        crownSide: 0.07 },
      cowl: { fillet: 0.1, taper: 0.94, halfW: null, top: null, bot: null, intake: "chin" },
      prop: {
        D: 1.905,
        blades: 2,
        material: "alu",
        pitch: "standard",
        chord: 0.1,
        root: 0.16,
        spinner: { shape: "ogive", len: 2.2, dia: 0.17 } },
      tail: {
        type: "conventional",
        vAngle: 33,
        Sh: 3.11198165656872,
        Sv: 1.4579166647690527,
        Svt: null,
        hSpan: 3.4092135429382324,
        hChord: 0.9128151162648078,
        hX: 5.443862079137726,
        hTaper: 0.733686780215239,
        tip: "rounded",
        tipV: null,
        tipH: null,
        vSweep: 0,
        stabH: 0.04673885555395872,
        dorsal: { len: 0.34, height: 0.16, width: 0.55, angle: null, area: 0.11896522017949966 },
        vHeight: 1.4041700990346622,
        vChord: 1.0382763924195082,
        vX: 5.821198721879883,
        vTaper: 0.6733361264080304,
        place: { dx: 0 },
        boomX: null,
        boomLen: null,
        boomR: null,
        boomX0: null,
        boomTaper: null,
        boomOval: null,
        boomIncl: 0,
        boomDy: 0,
        stabY: null },
    },
    'piper cub': {
      meta: { name: "Piper Cub", reg: "F-BCUB", role: null, class: null },
      cabin: {
        seating: "tandem2",
        pilots: 1,
        pax: 0,
        baggage: 10,
        halfW: 0.371911655568052,
        h: 1.3048818182739685,
        len: 1.31356348,
        noseGap: 0.9902989600000001,
        seatX: 0,
        seatY: 0.1,
        seatPitch: 0.86,
        glazing: "bubble",
        panel: { on: true, depth: 0.27, inset: 0.06, wrap: 0.5 },
        pilot: {
          show: true,
          stature: 1.75,
          lean: 17,
          thigh: -9,
          shank: 10,
          armDown: 40,
          fore: 6,
          head: -11,
          armIn: 26,
          ankle: 40,
          toeOut: 7,
          hipOut: 0,
          kneeOut: 3 },
        canopy: {
          height: 0,
          sill: 0.3,
          skew: 0.42,
          bubble: 0.7,
          lid: 1,
          width: 1,
          x0: null,
          x1: null,
          reach: null,
          joint: "square",
          jointRun: 3,
          facet: false,
          sun: 0,
          sunStart: 0.38,
          sides: false,
          sideTop: 0.34,
          sideDepth: 0.5,
          sideReach: 1,
          sideGap: 0.1,
          wsAngle: null,
          wsCurve: 1,
          style: "screen" },
        seatsX: [0.6202989600000002, 2.00283456],
        seats: 2,
        occupied: [1, 0] },
      cargo: { len: 0, kg: 0 },
      fuel: { litres: 45, tank: "nose" },
      systems: { fit: "basic" },
      controls: {
        flap: { type: "fowler", span: 0.38, chord: 0.29 },
        aileron: { span: 0.55, chord: 0.29 },
        elevator: { chord: 0.41824692581388634 },
        rudder: { chord: 0.6071718956766589 } },
      fuselage: {
        material: "tubeFabric",
        shape: "straight",
        tailArm: 5.01295932,
        postGap: 0.11537419999999976,
        tailBays: 4,
        tailW: 0.03653992300985376,
        tailBot: 0.5717755395722337,
        tailTop: 0.964955688448873,
        profile: [{ t: 0, w: 0.3752804623131992, yb: 0.18516342924926094, yt: 1.085347639067249 }, { t: 0.125, w: 0.33423479000000006, yb: 0.23335626327396836, yt: 1.0707590932739686 }, { t: 0.25, w: 0.29167886, yb: 0.2817356282739685, yt: 1.0556337682739685 }, { t: 0.375, w: 0.24912293000000008, yb: 0.3301149932739684, yt: 1.0405084432739686 }, { t: 0.5, w: 0.2055661869686438, yb: 0.3784943582739684, yt: 1.0253831182739686 }, { t: 0.625, w: 0.16225743794287772, yb: 0.42687372327396844, yt: 1.0102577932739685 }, { t: 0.75, w: 0.11930762519927884, yb: 0.47525308827396845, yt: 0.9951324682739686 }, { t: 0.875, w: 0.07721732340563646, yb: 0.5236324532739685, yt: 0.9800071432739685 }, { t: 1, w: 0.03653992300985376, yb: 0.5717755395722337, yt: 0.964955688448873 }],
        tailY: 0,
        cowlDeck: 0.707739400386603,
        windRun: 0.26,
        crownTop: 0.72,
        crownSide: 0.07,
        covering: "skin",
        boom: "loft" },
      cowl: { fillet: 0.1, taper: 0.94, halfW: null, top: null, bot: null, intake: "chin" },
      engines: [{
          type: "a65_sensenich74",
          mount: "nose",
          place: { dx: 0, dy: 0 },
          x: -0.8919589349855195,
          sense: 1 }],
      prop: {
        D: 1.91,
        blades: 2,
        material: "wood",
        pitch: "standard",
        chord: 0.1,
        root: 0.16,
        spinner: { shape: "ogive", len: 2.2, dia: 0.17 } },
      wings: [{
          span: 10.7,
          chord: 1.7,
          taper: 1,
          dihedral: 1,
          incidence: 2.4,
          washout: 0,
          naca: 5412,
          panels: 3,
          position: "high",
          sweep: 0,
          tip: "rounded",
          crankAt: 0,
          dihedralOut: null,
          crankChord: null,
          crankX: null,
          tipX: 0,
          centre: "open",
          xLE: 0.28475339999999993,
          place: { dx: 0, dy: 0 },
          cuts: [1.114, 1.454],
          cabaneH: null,
          centreW: null,
          yRoot: 1.2148818182739687 }],
      bracing: { type: "strut", interplane: "none", interplaneAt: 0.62, wires: "both", cabane: "N" },
      tail: {
        type: "conventional",
        vAngle: 33,
        hSpan: 2.8391359901428226,
        hChord: 0.866395108782037,
        hX: 5.0700244207547005,
        hTaper: 0.5564609794929307,
        tip: "rounded",
        tipV: null,
        tipH: null,
        vSweep: 0,
        stabH: 0,
        dorsal: { len: 0.34, height: 0.16, width: 0.55, angle: null, area: 0 },
        vHeight: 1.2084655255893142,
        vChord: 0.8133108435080637,
        vX: 5.068657629029541,
        place: { dx: 0 },
        Sh: 2.459813535026787,
        Sv: 0.9828581159674606,
        Svt: null,
        vTaper: 0.5881591308812331,
        boomX: null,
        boomLen: null,
        boomR: null },
      gear: {
        type: "taildragger",
        fairing: "none",
        twFairing: "none",
        legFair: "none",
        twLegFair: "none",
        fairTail: 1,
        twFairTail: 1,
        fairMat: "glass",
        suspension: "bungee",
        track: 1.78,
        x: 0.3750670186633971,
        y: -0.4570995196467612,
        wheelR: 0.22,
        twX: 5.488333519999999,
        twY: 0.4161345006233944,
        twR: 0.08,
        stiffness: 1,
        legDrop: null,
        twLeg: null,
        camber: 0,
        place: { dx: 0, dtrack: 0 } },
      paint: { job: "full", base: 15909943, trim: 1784412, sweep: 0.55, gloss: 0.42, regX: 0.3 },
      finish: {
        sections: {
          // G1911: no `strut` row - the lift struts wear the body's paint (the bare-alloy pin of 3 Sep is gone; aeroskin.js aeroFinishLegacy)
          body: { tint: 16764160 },
          waistband: { tint: 2500134 },
          ceilingLoop: { tint: 16764160 },
          pillarFront: { tint: 16764160 },
          pillarCabin: { tint: 16764160 },
          floorLoop: { tint: 16764160 },
          gearLeg: { tint: 16764160 },
          pillarWindow: { tint: 16764160 },
          pillarPassenger: { tint: 16764160 },
          pillarTail: { tint: 16764160 },
          joint: { tint: 7368816 },
          wingTip: { tint: 0 },
          finRud: { tint: 16764160 },
          spinner: { tint: 3684408 } },
        wear: 0.15,
        decals: {
          regH: 0.3,
          regL: 3.66,
          regC: -0.18,
          regW: 1,
          regLock: 1,
          imgW: 0.15,
          imgH: 0.15,
          wimL: 0.65,
          regCol: 1315860,
          regOutOn: 0,
          m1On: 1,
          m1Pat: 3,
          m1A: 1315860,
          m1B: 16765568,
          m1D: 16765568,
          m1L: -1.3,
          m1C: 0.3,
          m1W: 8.6,
          m1H: 0.28,
          m1Rot: 0.02,
          m1Tgt: 0,
          m1Mode: 1 },
        glass: { opacity: 0.35, rainbow: 0.5 } },
      energy: {
        kind: "fuel",
        fuel: "avgas100LL",
        cell: "lifepo4",
        kWh: 0,
        vessel: null,
        finish: null,
        hue: 0,
        tint: null,
        vessels: [{
            bay: "nose",
            capacity: 45,
            along: null,
            lv: 0.9,
            rot: 0,
            form: "box",
            finish: null,
            hue: null,
            tint: null }] },
      outfit: { seats: "sling" },
    },
    'jodel D112': {
      meta: { name: "Jodel D112", reg: "F-PJDL", role: null, class: null },
      cabin: {
        seating: "single",
        pilots: 1,
        pax: 0,
        baggage: 10,
        halfW: 0.5334078811410423,
        h: 1.04683717817479,
        len: 0.1625545524645866,
        noseGap: 0.8567499999999995,
        seatX: 0,
        seatY: 0.1,
        seatPitch: 0.86,
        glazing: "bubble",
        panel: { on: true, depth: 0.27, inset: 0.06, wrap: 0.5 },
        pilot: {
          show: true,
          stature: 1.75,
          lean: 17,
          thigh: -9,
          shank: 10,
          armDown: 40,
          fore: 6,
          head: -11,
          armIn: 26,
          ankle: 40,
          toeOut: 7,
          hipOut: 0,
          kneeOut: 3 },
        canopy: {
          height: 0,
          sill: 0.3,
          skew: 0.42,
          bubble: 0.7,
          lid: 1,
          width: 1,
          x0: null,
          x1: null,
          reach: null,
          joint: "square",
          jointRun: 3,
          facet: false,
          sun: 0,
          sunStart: 0.38,
          sides: false,
          sideTop: 0.34,
          sideDepth: 0.5,
          sideReach: 1,
          sideGap: 0.1,
          wsAngle: null,
          wsCurve: 1,
          style: "screen" },
        seatsX: [0.46624999999999955, 0.46624999999999955, 1.1158009413370966, 1.1158009413370966],
        seats: 2,
        occupied: [1, 0] },
      cargo: { len: 0, kg: 0 },
      fuel: { litres: 45, tank: "nose" },
      systems: { fit: "basic" },
      controls: {
        flap: { type: "fowler", span: 0.5, chord: 0.2 },
        aileron: { span: 0.38, chord: 0.22 },
        elevator: { chord: 0.4487992316570134 },
        rudder: { chord: 0.5327483060766903 } },
      fuselage: {
        material: "wood",
        shape: "straight",
        tailArm: 3.97380467,
        postGap: 0.12641217500000002,
        tailBays: 4,
        tailW: 0.07375654346035021,
        tailBot: 0.43092896310652107,
        tailTop: 0.842762501027201,
        profile: [{ t: 0, w: 0.5324780631423192, yb: 0.004396546862195871, yt: 1.04683717817479 }, { t: 0.125, w: 0.4749410561771378, yb: 0.06020049996515253, yt: 1.0227272934454201 }, { t: 0.25, w: 0.4164519032628088, yb: 0.11337424388663647, yt: 0.9969148653792204 }, { t: 0.375, w: 0.3570764409820404, yb: 0.1665479878081204, yt: 0.9711024373130204 }, { t: 0.5, w: 0.2981272595012579, yb: 0.21972173172960446, yt: 0.9452900092468206 }, { t: 0.625, w: 0.23997263335217286, yb: 0.2728954756510884, yt: 0.9194775811806206 }, { t: 0.75, w: 0.1827985765706644, yb: 0.3260692195725724, yt: 0.8936651531144207 }, { t: 0.875, w: 0.12676537615682723, yb: 0.3792429634940564, yt: 0.8678527250482209 }, { t: 1, w: 0.07375654346035021, yb: 0.43092896310652107, yt: 0.842762501027201 }],
        tailY: 0,
        cowlDeck: 0.7324025851107449,
        windRun: 0.26,
        crownTop: 0.72,
        crownSide: 0.07,
        covering: "skin",
        boom: "loft" },
      cowl: { fillet: 0.1, taper: 0.94, halfW: null, top: null, bot: null, intake: "chin" },
      engines: [{
          type: "a65_sensenich74",
          mount: "nose",
          place: { dx: 0, dy: 0 },
          x: -0.9855131445824625,
          sense: 1 }],
      prop: {
        D: 1.83,
        blades: 2,
        material: "wood",
        pitch: "cruise",
        chord: 0.1,
        root: 0.16,
        spinner: { shape: "ogive", len: 2.2, dia: 0.17 } },
      wings: [{
          span: 8.3,
          chord: 1.8,
          taper: 0.6111111111111112,
          dihedral: 0,
          incidence: -1,
          washout: 1.5,
          naca: 2414,
          panels: 3,
          position: "low",
          sweep: 0,
          tip: "square",
          crankAt: 0.55,
          dihedralOut: 17.5,
          crankChord: 1.8,
          crankX: 0,
          tipX: 0,
          centre: "solid",
          xLE: -0.012250000000000372,
          place: { dx: 0, dy: 0 },
          cuts: [1.241, 1.581],
          cabaneH: null,
          y: 0.08639259204344141,
          centreW: null,
          yRoot: 0.07030417919845383 }],
      bracing: {
        type: "cantilever",
        interplane: "none",
        interplaneAt: 0.62,
        wires: "both",
        cabane: "N" },
      tail: {
        type: "conventional",
        vAngle: 33,
        hSpan: 2.7136949479579924,
        hChord: 0.8329211702360629,
        hX: 3.940170714062614,
        hTaper: 0.9754593174589672,
        tip: "rounded",
        tipV: null,
        tipH: null,
        vSweep: 0,
        stabH: 0.17861247896892268,
        dorsal: { len: 0.34, height: 0.16, width: 0.55, angle: null, area: 0 },
        vHeight: 1.254351533090614,
        vChord: 0.8178907980434644,
        vX: 4.4933750937403865,
        place: { dx: 0 },
        boomX: null,
        boomLen: null,
        boomR: null,
        Sh: 2.260293971716863,
        Sv: 1.0259225764265254,
        vTaper: 0.6861910821140647 },
      gear: {
        type: "taildragger",
        fairing: "none",
        twFairing: "none",
        legFair: "none",
        twLegFair: "none",
        fairTail: 1,
        twFairTail: 1,
        fairMat: "glass",
        suspension: "oleo",
        track: 1.96,
        x: 0.20416429499999955,
        y: -0.5969199395618683,
        wheelR: 0.2,
        twX: 4.346216845,
        twY: 0.23741670741554044,
        twR: 0.07,
        stiffness: 1,
        legDrop: null,
        twLeg: null,
        camber: 0,
        place: { dx: 0, dtrack: 0 } },
      paint: { job: "full", base: 15854296, trim: 8134444, sweep: 0.55, gloss: 0.42, regX: 0.3 },
      finish: {
        sections: {
          body: { tint: 15854296 },
          waistband: { tint: 15854296 },
          ceilingLoop: { tint: 15854296 },
          pillarFront: { tint: 15854296 },
          pillarCabin: { tint: 15854296 },
          floorLoop: { tint: 15854296 },
          gearLeg: { tint: 15854296 },
          pillarWindow: { tint: 15854296 },
          pillarPassenger: { tint: 15854296 },
          pillarTail: { tint: 15854296 },
          joint: { tint: 7368816 },
          wingTip: { tint: 15854296 },
          finRud: { tint: 15854296 },
          spinner: { tint: 8134444 },
          pillarTaper: { tint: 15854296 },
          taper: { tint: 15854296 },
          wingSkin: { tint: 15854296 } },
        wear: 0.1,
        decals: {
          regH: 0.28,
          regL: 2.5,
          regC: 0.3,
          regW: 1,
          regLock: 1,
          imgW: 0.15,
          imgH: 0.15,
          wimL: 0.65,
          wimH: 2,
          regCol: 8134444,
          m1On: 1,
          m1Pat: 2,
          m1A: 8134444,
          m1B: 14263361,
          m1D: 15854296,
          m1L: -1.3,
          m1C: 0,
          m1W: 7.6,
          m1H: 0.8,
          m1Rot: 0.03,
          m1Tgt: 2,
          m1Mode: 1,
          regOutOn: 0 } },
      energy: {
        kind: "fuel",
        fuel: "avgas100LL",
        cell: "lifepo4",
        kWh: 0,
        vessel: null,
        finish: null,
        hue: 0,
        tint: null,
        vessels: [{
            bay: "nose",
            capacity: 45,
            along: null,
            lv: 0.9,
            rot: 0,
            form: "box",
            finish: null,
            hue: null,
            tint: null }] },
      outfit: { seats: "sling" },
    },
    "chinook": {
      wings: [{
          span: 9.75,
          chord: 1.47,
          taper: 1,
          sweep: null,
          dihedral: 3,
          position: "high",
          tip: "clipped",
          naca: 2412,
          incidence: 1.5,
          washout: 1.5,
          panels: 3,
          crankAt: 0,
          dihedralOut: null,
          crankChord: null,
          crankX: null,
          tipX: 0,
          cuts: [1, 1.34],
          centre: "cutout",
          centreW: 1.9,
          cabaneH: null,
          xLE: 0.9330999999999995,
          yRoot: 1.0920513574197308,
          place: {
            dx: 0,
            dy: 0 } }],
      bracing: {
        type: "strut",
        interplane: "none",
        interplaneAt: 0.62,
        wires: "both",
        cabane: "N" },
      controls: {
        flap: {
          type: "fowler",
          span: 0.5,
          chord: 0.2 },
        aileron: {
          span: 0.38,
          chord: 0.22 },
        elevator: {
          chord: 0.3748882570167869 },
        rudder: {
          chord: 0.42084992133587495 } },
      engines: [{
          type: "rotax582_ivo",
          mount: "pusher",
          place: {
            dx: 0,
            dy: 0 },
          x: 2.0613078703703716,
          y: 1.403995377763946,
          z: 0,
          sense: 1 }],
      fuselage: {
        material: "aluTube",
        shape: "straight",
        covering: "open",
        tailArm: 4.521912174999999,
        postGap: 0.67,
        tailBays: 4,
        tailW: 0.04478801538872068,
        tailBot: 0.4473359920651644,
        tailTop: 0.5369267340123522,
        boom: "rod",
        profile: null,
        tailY: 0,
        cowlDeck: 0.28018116354391487,
        windRun: 0.26,
        crownTop: 0.72,
        crownSide: 0.07 },
      cabin: {
        canopy: {
          style: "screen",
          height: 0,
          sill: 0.3,
          skew: 0.42,
          bubble: 0.7,
          lid: 1,
          width: 1,
          x0: null,
          x1: null,
          reach: null,
          joint: "square",
          jointRun: 3,
          facet: false,
          sun: 0,
          sunStart: 0.38,
          sides: false,
          sideTop: 0.34,
          sideDepth: 0.5,
          sideReach: 1,
          sideGap: 0.1,
          wsAngle: null,
          wsCurve: 1 },
        baggage: 10,
        seating: "tandem2",
        glazing: "bubble",
        pilots: 1,
        pax: 0,
        halfW: 0.27725669248588014,
        h: 1.1420513574197306,
        len: 0.6705000000000002,
        noseGap: 1.2664999999999995,
        seatX: 0,
        seatY: 0.1,
        seatPitch: 0.86,
        seatsX: [0.8114999999999994, 1.5019999999999998],
        seats: 2,
        occupied: [1, 0],
        panel: {
          on: true,
          depth: 0.27,
          inset: 0.06,
          wrap: 0.5 },
        pilot: {
          show: true,
          stature: 1.75,
          lean: 17,
          thigh: -9,
          shank: 10,
          armDown: 40,
          fore: 6,
          head: -11,
          armIn: 26,
          ankle: 40,
          toeOut: 7,
          hipOut: 0,
          kneeOut: 3 } },
      gear: {
        fairing: "none",
        twFairing: "none",
        legFair: "none",
        twLegFair: "none",
        type: "taildragger",
        suspension: "oleo",
        fairTail: 1,
        twFairTail: 1,
        fairMat: "glass",
        track: 1.6,
        x: 1.058268443143255,
        y: -0.21910278880456324,
        wheelR: 0.2,
        twX: 4.829912175,
        twY: 0.2662849497125076,
        twR: 0.07,
        stiffness: 1,
        legDrop: null,
        twLeg: null,
        camber: 0,
        floats: null,
        place: {
          dx: 0,
          dtrack: 0 } },
      fuel: {
        litres: 38,
        tank: "nose" },
      systems: {
        fit: "basic",
        units: "aviation",
        items: null,
        elec: {
          battery: null,
          alternator: null,
          starter: null,
          vac: null },
        avionics: {
          com: null,
          xpdr: null,
          nav: null,
          gps: null },
        side: "pilot",
        look: {
          bezel: "plastic",
          sw: "toggle" } },
      meta: {
        name: "chinook",
        reg: "C-ICHK" },
      cargo: {
        len: 0,
        kg: 0 },
      energy: {
        kind: "fuel",
        fuel: "avgas100LL",
        cell: "lifepo4",
        kWh: 0,
        vessel: "wet",
        finish: null,
        hue: 0,
        tint: null,
        vessels: [{
            bay: "strut",
            capacity: 38,
            along: 0.5,
            lv: null,
            rot: 0,
            form: "ogive",
            dims: null,
            finish: null,
            hue: null,
            tint: null }] },
      outfit: {
        seats: "sling" },
      cowl: {
        fillet: 0.1,
        taper: 0.94,
        halfW: null,
        top: null,
        bot: null,
        intake: "chin" },
      prop: {
        D: 1.73,
        blades: 3,
        material: "wood",
        pitch: "standard",
        chord: 0.1,
        root: 0.16,
        spinner: {
          shape: "ogive",
          len: 2.2,
          dia: 0.17 } },
      tail: {
        type: "conventional",
        vAngle: 33,
        Sh: 2.8551894901619317,
        Sv: 1.451660000974531,
        Svt: null,
        hSpan: 3.124329469203949,
        hChord: 0.9138567229561126,
        hX: 4.271161945331258,
        hTaper: 0.5014912895158303,
        tip: "rounded",
        tipV: null,
        tipH: null,
        vSweep: 0,
        stabH: 0.052796259541614876,
        dorsal: {
          len: 0.34,
          height: 0.16,
          width: 0.55,
          angle: null,
          area: 0 },
        vHeight: 1.641148377411558,
        vChord: 0.8845391562121332,
        vX: 4.170660066026611,
        vTaper: 0.5368937338480295,
        place: {
          dx: 0 },
        boomX: null,
        boomLen: null,
        boomR: null,
        boomX0: null,
        boomTaper: null,
        boomOval: null,
        boomIncl: 0,
        boomDy: 0,
        stabY: null },
      paint: {
        job: "full",
        base: 15909943,
        trim: 1784412,
        sweep: 0.55,
        gloss: 0.42,
        regX: 0.3 },
      finish: {
        sections: {
          body: {
            tint: 13017115 },
          ceilingLoop: {
            tint: 13017115 },
          floorLoop: {
            tint: 13017115 },
          pillarCabin: {
            tint: 13017115 },
          pillarFront: {
            tint: 13017115 },
          pillarPassenger: {
            tint: 13017115 },
          pillarTail: {
            tint: 13017115 },
          pillarTaper: {
            tint: 13017115 },
          pillarWindow: {
            tint: 13017115 },
          taper: {
            tint: 13017115 },
          taperPanel: {
            tint: 13017115 },
          waistband: {
            tint: 13017115 },
          wingSkin: {
            tint: 12983067 },
          wingTip: {
            tint: 13017115 },
          finSkin: {
            tint: 12983067 },
          finRud: {
            tint: 12983067 },
          stabSkin: {
            tint: 12983067 },
          boomTube: {
            tint: 13017115 } },
        decals: {
          regH: 0.18,
          regL: 1.5,
          regC: 0.22,
          regTarget: 2,
          regMode: 1,
          regCol: 13017115,
          regOutOn: 0,
          regW: 1.02678246539572 } },
    },
  },
};

window.CAGE_PAGE_SETUP = () => {
// Page-level DERIVED SELECTORS — one intent writes several raw params
// (the ride-along philosophy: high-level choice, derived details, manual
// override still possible afterwards in the sliders).
(() => {
  const CU = window.CAGE_UI, P = CU.P;
  const $g = sel => document.querySelector(`details[data-g="${sel}"]`);
  const mkSel = (host, label, opts, apply) => {
    if (!host) return;
    const d = document.createElement('div'); d.className = 'r';
    d.innerHTML = `<span class="k">${label}</span><select style="flex:1">` +
      opts.map(o => `<option>${o}</option>`).join('') + '</select>';
    host.querySelector('summary').after(d);
    d.querySelector('select').onchange = e => {
      apply(e.target.value); CU.syncSliders(); CU.build();
    };
  };
  // (THE NOSE CONFIGURATION SELECT IS GONE, 2026-09-11. It was the only
  // writer of `noseFinish`, it lived under `2 - engine` because its two
  // options were named after the engine, and the user could not find it:
  // "the aeronose option you found is a deprecated one I did not even know
  // existed". `noseFinish` is a row in `3 - nose` now, saying firewall or
  // aerodynamic. The other two things the select set were both no-ops —
  // `rearAperture` 0 and `crCap` 2 are the defaults on both branches.)
  // SEATING STARTERS: template application — writes section values ONCE,
  // everything stays editable after (plays with the save system).
  // DECOUPLED from the crew layout (user 2026-08-19): the starter sizes
  // the CABIN, the seat layout is its own control — one intent per
  // slider, and you can put a tandem pair in a wide cabin if you want.
  // DOWNGRADED at the same time: the old widths came from the oversized
  // template (0.45 halfW = a 0.90 m cabin for a single-seater). These
  // are real light-aircraft cabins measured across the seats — Cub-class
  // 0.66 m for single/tandem, ~1.05 m side-by-side.
  //
  // ...AND THEY WERE NOT (2026-09-11, the user: "you underestimate
  // systematically the required cabin width by about 50 cm"). The paragraph
  // above is the bug written down: `halfW` is a CAGE length and metres are
  // halfW x CAGE_UNIT x planeScale, and the page's aeroplane is authored at
  // planeScale 0.745 — so 0.33 was not "0.66 m across", it was 0.49 m, and
  // 0.525 was not 1.05 m but 0.78 m. Every starter, and the birth flow's
  // class seeds that were copied from them, built a cabin a quarter narrower
  // than the number being reasoned about. Corrected AND widened to what the
  // drawn occupants need, in metres across the waist: 0.70 single, 0.78
  // tandem, 1.27 side-by-side, 1.37 for the four-seater.
  const START = {
    'single':         { halfW: 0.47, roofHalfW: 0.38, pilotLen: 0.42,
                        paxCount: 0 },
    'tandem 2':       { halfW: 0.52, roofHalfW: 0.42, pilotLen: 0.42,
                        paxCount: 1, paxLen: 0.85 },
    'side-by-side 2': { halfW: 0.85, roofHalfW: 0.71,
                        pilotLen: 0.42, paxCount: 1, paxLen: 0.91 },
    'passenger':      { halfW: 0.92, roofHalfW: 0.77, pilotLen: 0.45,
                        paxCount: 3, paxLen: 0.95, boomLen: 4.6 },
  };
  mkSel($g('4 · cabin/dimensions'), 'starter',
    ['—'].concat(Object.keys(START)), v => {
      if (START[v]) Object.assign(P, START[v]);
    });
})();
};
