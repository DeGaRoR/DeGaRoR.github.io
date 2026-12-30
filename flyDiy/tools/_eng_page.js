// ENGINE — THE PAGE MODEL, shared. Lifted VERBATIM out of _engine.html so
// the bench and the cage editor's engine layer read ONE palette, one default
// construction and one preset table — the _gear_page.js move (G21§2: a hand
// copy is exactly the second home this file exists to remove). Nothing here
// draws or knows about THREE: geometry is _eng_mesh.js, panels are each
// page's own.
//
// Load after _eng_gen.js and _eng_mesh.js.
'use strict';
(() => {
const EG = window.ENG_GEN, EMOD = window.ENG_MESH;

/* ---- the palette: realistic when `sections` is on, plain steel when off.
   One colour per module material, so the legend is the parts list. */
const COL = {
  emCase: '#8d949c', emRidge: '#7b828a', emSump: '#6a7078', emAcc: '#666d75',
  emPad: '#79818a',
  emBarrel: '#4a5058', emFin: '#585f67', emHead: '#9aa3ad', emRocker: '#b9a659',
  emHeadFin: '#585f67',                      // the head's fins: the barrel fins' colour, their own row (21 Dec)
  emRod: '#a3abb4', emIntake: '#7a8a5f', emExhaust: '#4b4844',
  emPlug: '#d8dde4', emCeramic: '#e9e4d8', emLead: '#31363d',
  emMag: '#4a525b', emMagCap: '#2e343b',
  emGen: '#59616a', emOil: '#c9a227', emCarb: '#7f8087', emAir: '#9ba3ab',
  emFilter: '#b0512b',
  emSpider: '#a08c4a', emFlange: '#c3cad2', emMount: '#2f6f3f',
  emPuck: '#1d2126', emFirewall: '#aab3bd', emMark: '#22262b',
  emFuel: '#b04a3a', emThrottle: '#20242a',
  emEsc: '#3a4148', emPhase: '#c4611f',      // HV orange, the real convention
  emBottle: '#ded9c4',                       // the translucent coolant bottle
  emCopper: '#b3622f',                       // the windings through the slots
};
const NEUTRAL = '#8d949c';

/* not everything is polished aluminium: pipes are scaled steel, leads and
   pucks are rubber — kill the metallic bloom that read exhaust as brass */
const PROPS = {
  emCeramic: [0.02, 0.32], emFilter: [0.0, 0.85], emAir: [0.30, 0.70],
  emExhaust: [0.30, 0.72], emLead: [0.05, 0.90], emPuck: [0.05, 0.95],
  emFuel: [0.10, 0.80], emThrottle: [0.10, 0.90], emIntake: [0.40, 0.60],
  emFirewall: [0.75, 0.35],
  emEsc: [0.30, 0.55], emPhase: [0.05, 0.80],    // anodised box, rubber HV
  emBottle: [0.0, 0.45],                          // plastic, a little sheen
  emCopper: [0.90, 0.38],                         // enamelled winding wire
};

/* ---- parameters ---------------------------------------------------------
   One dict drives engResolve AND the visual builder; unknown keys ride
   through, which is the module's own contract. */
const engDefaults = () => Object.assign(
  { bore: EG.ENG_DEFAULT.bore, stroke: EG.ENG_DEFAULT.stroke,
    rpm: EG.ENG_DEFAULT.rpm, cyl: 4, finN: EG.ENG_DEFAULT.finN,
    finR: EG.ENG_DEFAULT.finR,
    // the architecture axes are engResolve's OWN flags — mass and power
    // in the readout follow them because the physics reads the same dict
    twoStroke: EG.ENG_DEFAULT.twoStroke, liquid: EG.ENG_DEFAULT.liquid,
    inlineAim: EG.ENG_DEFAULT.inlineAim,
    geared: EG.ENG_DEFAULT.geared, arch: 'flat', finN: 14,
    // THE BLOWER AND THE V ANGLE (2026-09-06). EVERY ROW-BACKED KEY MUST
    // HAVE A DEFAULT HERE: applyEngPreset writes `defaults + preset` and
    // skips a key it finds undefined, so a key missing from this dict is
    // never RESET by the next preset — the 915's turbo (blower 1, boost
    // 1.35, 4 600 m) rode into a Rotax 582's dials, and the load audit
    // rightly read a blown 582 and flipped the build to custom. GATE ENGID
    // §0 now asserts the invariant for every panel row.
    blower: EG.ENG_DEFAULT.blower, boost: EG.ENG_DEFAULT.boost,
    critAlt: EG.ENG_DEFAULT.critAlt, vee: EG.ENG_DEFAULT.vee,
    bmepK: EG.ENG_DEFAULT.bmepK, massK: EG.ENG_DEFAULT.massK,
    // ENGINE-DIALS (2026-11-09): the reduction's ratio (1 = what a geared
    // custom engine flew before the row: the crank's speed at the prop), the
    // maximum rpm (0 = the rated) and the constant-speed propeller (off)
    gearRatio: 1, rpmMax: 0, cs: 0,
    // the electric fiche (G25) rides the same dict
    eStyle: EG.ENG_DEFAULT.eStyle, canD: EG.ENG_DEFAULT.canD,
    canL: EG.ENG_DEFAULT.canL, volts: EG.ENG_DEFAULT.volts,
    escOn: EG.ENG_DEFAULT.escOn,
    // the turboprop fiche (2026-09-05) rides the same dict
    tStyle: EG.ENG_DEFAULT.tStyle, tCanD: EG.ENG_DEFAULT.tCanD,
    tCanL: EG.ENG_DEFAULT.tCanL, gearK: EG.ENG_DEFAULT.gearK,
    flatK: EG.ENG_DEFAULT.flatK, tRpm: EG.ENG_DEFAULT.tRpm,
    stackStyle: EG.ENG_DEFAULT.stackStyle },
  JSON.parse(JSON.stringify(EMOD.ENGM_DEFAULT)));

const IN = 0.0254;
// bore/stroke are the manufacturers' (audited G24.12): A-65 3.875x3.625in,
// O-200 4.0625x3.875in, IO-360 5.125x4.375in, Jabiru 97.5x74, VW 2180
// 92x82 (=2180cc), 912 79.5x61 (=1211cc), 277 72x68 (=277cc), 582 76x64
// (=581cc)
const PRESETS = {
  'continental A-65': {},
  'continental O-200': { bore: 4.0625 * IN, stroke: 3.875 * IN, rpm: 2750 },
  // ENGINE WIDTH (21 Dec, the user: "they feel a little large ... I couldn't fit the Cherokee's engine in its cowl"):
  // the big-bore Lycomings and Continentals drew 4-5 in wider than their makers' figures (cylK 1.85 was set on the
  // A-65's small bore). Each takes the reach that draws its MAKER'S WIDTH (Lycoming installation manuals / TCDS):
  // (and THE MAKER'S ROCKER COVER, the user 21 Dec 22:08-22:21, "just a good cylinder plate, as flat as realistic":
  // coverStyle 1 Lycoming parallel valve, 2 Lycoming angle valve, 3 Continental - _eng_mesh.js COVER_REAL, sourced)
  // IO-360-L2A 33.37 in, O-320-E2D 32.24, O-540-A4E5 33.37 (the B2C5's sibling), IO-550-N 34.04, IO-720-A1A 34.25
  'lycoming IO-360': { bore: 5.125 * IN, stroke: 4.375 * IN, rpm: 2700,
    injected: 1, rodPos: 1, cylK: 1.352, coverStyle: 1 },
  'jabiru 2200': { bore: 0.0975, stroke: 0.074, rpm: 3300 },
  'VW 2180': { bore: 0.0922, stroke: 0.0818, rpm: 3200, genOn: 0,
    rockerSpan: 1 },
  'flat twin': { cyl: 2 },
  'flat six': { cyl: 6, exStyle: 2 },
  'rotax 912 (flat)': { bore: 0.0795, stroke: 0.0611, rpm: 5800, coverStyle: 4,
    liquid: 1, geared: 1, airStyle: 1 },
  'rotax 277': { arch: 'inline', cyl: 1, twoStroke: 1, geared: 1,
    exStyle: 3, bore: 0.072, stroke: 0.068, rpm: 6250, finR: 1.5 },
  'rotax 582': { arch: 'inline', cyl: 2, twoStroke: 1, geared: 1,
    liquid: 1, exStyle: 3, bore: 0.076, stroke: 0.064, rpm: 6500 },
  // SMALL-ENGINES (24 Nov, the registry's small end - its sources there): the singles. Bore x stroke published for the
  // Rotax 185 (62 x 61), the Hirth F-33 (76 x 69) and the Thor 202 (66 x 60); the others are their published
  // displacements over a near-square single (estimates: the Thor 250 244 cc, the 303 281 cc, the Mini 3 270 cc, the
  // Pioneer ~75 cc). The two Lazair engines turn their props direct.
  'rotax 185': { arch: 'inline', cyl: 1, twoStroke: 1, geared: 0, exStyle: 3, bore: 0.062, stroke: 0.061, rpm: 5800, finR: 1.5 },
  'Pioneer chainsaw 5.5 hp': { arch: 'inline', cyl: 1, twoStroke: 1, geared: 0, exStyle: 3, bore: 0.048, stroke: 0.041, rpm: 7500,
    finR: 1.6 },
  'Hirth F-33': { arch: 'inline', cyl: 1, twoStroke: 1, geared: 1, exStyle: 3, bore: 0.076, stroke: 0.069, rpm: 6500, finR: 1.5 },
  'Polini Thor 202': { arch: 'inline', cyl: 1, twoStroke: 1, geared: 1, exStyle: 3, bore: 0.066, stroke: 0.060, rpm: 9000, finR: 1.5 },
  'Polini Thor 250': { arch: 'inline', cyl: 1, twoStroke: 1, geared: 1, liquid: 1, exStyle: 3, bore: 0.072, stroke: 0.060, rpm: 8500 },
  'Polini Thor 303': { arch: 'inline', cyl: 1, twoStroke: 1, geared: 1, liquid: 1, exStyle: 3, bore: 0.076, stroke: 0.062, rpm: 8000 },
  'Simonini Mini 3': { arch: 'inline', cyl: 1, twoStroke: 1, geared: 1, exStyle: 3, bore: 0.072, stroke: 0.066, rpm: 7000, finR: 1.5 },
  // the 50 hp two-stroke (2026-09-05, the coverage fill): 72 x 72 = 497 cc
  'rotax 503': { arch: 'inline', cyl: 2, twoStroke: 1, geared: 1,
    exStyle: 3, bore: 0.072, stroke: 0.072, rpm: 6800 },
  // G157: the amateur radials. Bore and stroke are the real displacements
  // (2.25 L over seven, 3.61 L over nine — the published 2260 cc and 3600 cc),
  // and they take the R-1830's own radial treatment: no under-slung carb and
  // no airbox, because a radial breathes through its rear spider. The firewall
  // is sized from the engine the resolve actually builds — 0.59 m and 0.63 m
  // across the heads, measured, not guessed.
  // SINGLE-ROW RADIALS SAY SO (PROPER-COWLS, 8 Nov 2026): the mesh's radialRows defaults to 2, so a radial preset
  // naming no rows was DRAWN two-row (the M-14P as 5 + 4 at 36 deg). Every radial here but the R-1830 is one row.
  'Verner Scarlett 7U': { arch: 'radial', radialRows: 1, cyl: 7, exStyle: 2,
    bore: 0.092, stroke: 0.102, rpm: 2300, finR: 1.3,   // (ENGINE ROWS 22 Dec: 92 x 102 mm, vernermotor.com; was 80 x 64)
    fwW: 0.66, fwH: 0.66, carbOn: 0, airbox: 0, plumb: 0 },
  'Rotec R3600': { arch: 'radial', radialRows: 1, cyl: 9, exStyle: 2,
    bore: 0.080, stroke: 0.080, rpm: 3600, geared: 1, gearRatio: 1.5, finR: 1.3,   // (ENGINE ROWS 22 Dec: 80 x 80 mm, 3 600 rpm, 3:2)
    fwW: 0.72, fwH: 0.72, carbOn: 0, airbox: 0, plumb: 0 },
  // THE AMATEUR IN-LINES (G165). Both INVERTED, which is what an aero
  // in-line almost always is, and both FOUR-STROKE — the coercion that made
  // every in-line a two-stroke is a default now. Bore and stroke are the real
  // ones (2.44 L over four and 6.12 L over four, the published 2443 cc and
  // 6124 cc). The firewall is left at the default 0.80 x 0.70: unlike the
  // radials these engines are SMALLER than it (0.19 x 0.46 and 0.26 x 0.63
  // measured), so overriding it would be an opinion rather than a fit.
  'Walter Mikron III': { arch: 'inline', cyl: 4, twoStroke: 0, inlineAim: 0,
    bore: 0.090, stroke: 0.096, rpm: 2600, exStyle: 2 },
  'DH Gipsy Major': { arch: 'inline', cyl: 4, twoStroke: 0, inlineAim: 0,
    bore: 0.118, stroke: 0.140, rpm: 2100, exStyle: 2 },
  // THE AERO Vs (2026-09-05, the V test): both INVERTED, both air-cooled,
  // the two published NA Vs the family's kM was fitted on. Bore and stroke
  // are the real ones (105 x 115 over eight = 7.96 L; 120 x 140 = 12.67 L),
  // the bank angles theirs (60 and 90).
  'Hirth HM 508D': { arch: 'vee', cyl: 8, vee: 60, twoStroke: 0, inlineAim: 0,
    bore: 0.105, stroke: 0.115, rpm: 3000, exStyle: 2 },
  'Argus As 10C': { arch: 'vee', cyl: 8, vee: 90, twoStroke: 0, inlineAim: 0,
    bore: 0.120, stroke: 0.140, rpm: 2000, exStyle: 2 },
  // THE COVERAGE FILL (2026-09-05). Bore, stroke and rpm are the
  // manufacturers' (O-320 5.125 x 3.875 in, O-540 / IO-720 5.125 x 4.375,
  // IO-550 5.25 x 4.25, Ranger 4.125 x 5.5, W-670 5.125 x 4.625, R-755
  // 5.25 x 5.0, M-14P 105 x 130, R-1340 5.75 x 5.75, 915 84 x 61); the
  // blown ones carry the published take-off manifold pressure over ambient
  // and their ceiling. The firewalls of the radials follow the R-985's rule
  // of thumb (sized from the heads the resolve builds).
  'lycoming O-320': { bore: 5.125 * IN, stroke: 3.875 * IN, rpm: 2700,
    rodPos: 1, cylK: 1.393, coverStyle: 1 },
  'lycoming O-540': { cyl: 6, bore: 5.125 * IN, stroke: 4.375 * IN, rpm: 2575,
    rodPos: 1, exStyle: 2, cylK: 1.352, coverStyle: 1 },
  'continental IO-550': { cyl: 6, bore: 5.25 * IN, stroke: 4.25 * IN,
    rpm: 2700, injected: 1, exStyle: 2, cylK: 1.407, coverStyle: 3 },
  'lycoming IO-720': { cyl: 8, bore: 5.125 * IN, stroke: 4.375 * IN,
    rpm: 2650, injected: 1, rodPos: 1, exStyle: 2, cylK: 1.438, coverStyle: 2 },
  'rotax 915 iS': { bore: 0.084, stroke: 0.061, rpm: 5800, liquid: 1, coverStyle: 4,
    geared: 1, injected: 1, airStyle: 1, blower: 1, boost: 1.35,
    critAlt: 4600 },
  'Ranger L-440': { arch: 'inline', cyl: 6, twoStroke: 0, inlineAim: 0,
    bore: 4.125 * IN, stroke: 5.5 * IN, rpm: 2450, exStyle: 2 },
  'Continental W-670': { arch: 'radial', radialRows: 1, cyl: 7, exStyle: 2,
    bore: 5.125 * IN, stroke: 4.625 * IN, rpm: 2075, finR: 1.4,
    fwW: 1.05, fwH: 1.05, carbOn: 0, airbox: 0, plumb: 0 },
  'Jacobs R-755': { arch: 'radial', radialRows: 1, cyl: 7, exStyle: 2,
    bore: 5.25 * IN, stroke: 5.0 * IN, rpm: 2200, finR: 1.4,
    fwW: 1.10, fwH: 1.10, carbOn: 0, airbox: 0, plumb: 0 },
  'Vedeneyev M-14P': { arch: 'radial', radialRows: 1, cyl: 9, exStyle: 2, blower: 2,
    boost: 1.35, critAlt: 500, bore: 0.105, stroke: 0.130, rpm: 2900,
    finR: 1.4, fwW: 1.00, fwH: 1.00, carbOn: 0, airbox: 0, plumb: 0 },
  'P&W R-1340': { arch: 'radial', radialRows: 1, cyl: 9, exStyle: 2, blower: 2,
    boost: 1.20, critAlt: 300, bore: 5.75 * IN, stroke: 5.75 * IN,
    rpm: 2250, finR: 1.4, fwW: 1.25, fwH: 1.25, carbOn: 0, airbox: 0,
    plumb: 0 },
  // THE R-985 (2026-09-04): nine cylinders, 5.1875 in square, single row,
  // direct drive; the firewall is sized from the heads the resolve builds
  // SUPERCHARGED since the blower model (2026-09-05): boost is the published
  // take-off manifold pressure over ambient (36.5 inHg -> 1.22), the ceiling
  // its 5 000 ft rating; the R-1830's 48 inHg is 1.60 to 4 900 ft
  'P&W R-985': { arch: 'radial', radialRows: 1, cyl: 9, exStyle: 2, blower: 2, boost: 1.22,
    critAlt: 1500,
    bore: 5.1875 * IN, stroke: 5.1875 * IN, rpm: 2300, finR: 1.4,
    fwW: 1.10, fwH: 1.10, carbOn: 0, airbox: 0, plumb: 0 },
  'P&W R-1830': { arch: 'radial', cyl: 14, radialRows: 2, geared: 1,
    blower: 2, boost: 1.60, critAlt: 1500,
    exStyle: 2, bore: 5.5 * IN, stroke: 5.5 * IN, rpm: 2700,
    finR: 1.4, mountGap: 1.2, fwW: 1.35, fwH: 1.35,
    // a radial breathes through its rear spider — no under-slung carb
    carbOn: 0, airbox: 0, plumb: 0 },
  // THE ELECTRIC LADDER (G25) — the registry's seven new rows plus the
  // anchor. Can dims are the manufacturers' where published (2212 = 28x26,
  // EMRAX 228 = 228x86, 268 would be 268x91, E-811 268 dia, SP260D 418
  // dia); volts are the real pack classes (3S/12S/e-PPG 24S, FES 116 V,
  // EMRAX 400 V, Velis 345 V, SP260D 580 V). The plate is per-aeroplane:
  // a park flyer's ply square up to a trainer bulkhead.
  'RC 2212 outrunner': { arch: 'electric', eStyle: 0, canD: 0.0278,
    canL: 0.026, rpm: 8500, volts: 11.1, fwW: 0.16, fwH: 0.14 },
  'RC 6374 outrunner': { arch: 'electric', eStyle: 0, canD: 0.063,
    canL: 0.074, rpm: 4600, volts: 44.4, fwW: 0.22, fwH: 0.20 },
  'e-PPG 12 kW': { arch: 'electric', eStyle: 0, canD: 0.208, canL: 0.115,
    rpm: 2600, volts: 88.8, fwW: 0.42, fwH: 0.42 },
  // GLIDERS (WS-524): the Archaeopteryx E's drive (00_registry ruppert_e105) - the can the e-PPG's (an ESTIMATE: the
  // motor's size is not published), 3800 rpm, 14s at 58.8 V
  'Ruppert 10.5 kW': { arch: 'electric', eStyle: 0, canD: 0.208, canL: 0.115,
    rpm: 3800, volts: 58.8, fwW: 0.42, fwH: 0.42 },
  'FES sustainer': { arch: 'electric', eStyle: 0, canD: 0.20, canL: 0.09,
    rpm: 4500, volts: 116, fwW: 0.32, fwH: 0.32 },
  // SMALL-ENGINES (24 Nov): the E-Lazair's Joby JM1 - an outer-rotor can (~0.18 x 0.07 m: the can the model's 10 kW at 4550 rpm wants, an ESTIMATE), 16S at 63 V
  'Joby JM1': { arch: 'electric', eStyle: 0, canD: 0.182, canL: 0.07, rpm: 4550, volts: 63, fwW: 0.24, fwH: 0.24 },
  'EMRAX 228': { arch: 'electric', eStyle: 1, canD: 0.228, canL: 0.086,
    rpm: 5000, volts: 400, fwW: 0.60, fwH: 0.55 },
  'pipistrel E-811': { arch: 'electric', eStyle: 2, canD: 0.268, canL: 0.19,
    rpm: 2500, volts: 345, liquid: 1, fwW: 0.70, fwH: 0.65 },
  'SP260D-class': { arch: 'electric', eStyle: 2, canD: 0.418, canL: 0.30,
    rpm: 2500, volts: 580, liquid: 1, fwW: 0.85, fwH: 0.80 },
  // the 268 (2026-09-05): 268 x 91 published, the pancake style, 470 V
  'EMRAX 268': { arch: 'electric', eStyle: 1, canD: 0.268, canL: 0.091,
    rpm: 4500, volts: 470, fwW: 0.65, fwH: 0.60 },
  // THE TURBOPROPS (2026-09-05, TURBOPROP §3) — the two PT6A registry rows.
  // Can diameters are the calibration anchors (0.40 m -> 499 kW rated at
  // 1.26; 0.435 -> 559 at 1.33); prop rpm is each installation's (a
  // Caravan's 106 in prop turns 1900, a Kodiak's 96 in 2200). The firewall
  // is sized off the plenum the resolve builds, as the radials' are.
  'P&W PT6A-114A': { arch: 'turbine', tStyle: 0, tCanD: 0.40, tCanL: 1.05,
    gearK: 1.20, flatK: 1.26, tRpm: 1900, fwW: 0.80, fwH: 0.80,
    carbOn: 0, airbox: 0, plumb: 0 },
  'P&W PT6A-34': { arch: 'turbine', tStyle: 0, tCanD: 0.435, tCanL: 1.05,
    gearK: 1.15, flatK: 1.33, tRpm: 2200, fwW: 0.85, fwH: 0.85,
    carbOn: 0, airbox: 0, plumb: 0 },
  // THE MEDIUM PT6s (2026-09-05, the coverage fill). Power from geometry
  // (ruling 2): the can diameters are FITTED so the resolve makes the
  // rating at each engine's flat margin (0.447 m -> 634 kW at 1.24, 0.489
  // -> 783 kW at 1.20); the lengths are the published ones less the
  // gearbox; prop rpm a B200's 2 000 and a 350's 1 700.
  'P&W PT6A-42': { arch: 'turbine', tStyle: 0, tCanD: 0.4473, tCanL: 1.20,
    gearK: 1.20, flatK: 1.24, tRpm: 2000, fwW: 0.90, fwH: 0.90,
    carbOn: 0, airbox: 0, plumb: 0 },
  'P&W PT6A-60A': { arch: 'turbine', tStyle: 0, tCanD: 0.489, tCanL: 1.30,
    gearK: 1.20, flatK: 1.20, tRpm: 1700, fwW: 1.00, fwH: 1.00,
    carbOn: 0, airbox: 0, plumb: 0 },
  // ---- AFTER THE CUSTOM ENGINE (NEW-SHAPES-1, A0's T-P1 verdict) ----------------------------------------------
  // engPreset is a SAVED INDEX (cage.engPreset: every build file, the page's stock designs, procure's table). The
  // catalogue's first 41 entries and the custom engine's 41 are fixed by every file saved before these two; the
  // Clerget and the Merlin went in mid-list first and shifted them (the metal C172's index 18, the O-540, read the
  // Merlin; the stock C172's custom 41 read a PT6A). A new preset goes HERE, at the end, and into
  // PRESETS_AFTER_CUSTOM below, so presetNames() lists it after the custom engine and no saved index moves.
  // NEW-SHAPES-1: THE CLERGET 9B, the Camel's rotary - nine cylinders of 120 x 160 mm (16.3 L), ~1.0 m across the
  // heads; no carburettor and no airbox (a rotary breathes through its hollow crankshaft), long finned barrels
  'Clerget 9B': { arch: 'radial', radialRows: 1, cyl: 9, exStyle: 2,
    bore: 0.120, stroke: 0.160, rpm: 1250, finR: 1.25,
    fwW: 1.00, fwH: 1.00, carbOn: 0, airbox: 0, plumb: 0,
    mountGap: 0.40 },   // a rotary sits close on its bearer plate: the cylinders inside a short cowl, not ahead of it
  // THE MERLIN 66 (27 Oct, the Spitfire): a 60 deg UPRIGHT V12 of 5.4 x 6.0 in (27.0 L), liquid cooled, the
  // 0.477 reduction on the nose, the two-speed two-stage blower at +18 lb (2.22 of ambient) to 1 765 m; the
  // exhaust in ejector stubs out of the bank flanks, paired (the reference's three a side)
  'Rolls-Royce Merlin 66': { arch: 'vee', cyl: 12, vee: 60, twoStroke: 0, inlineAim: 1,
    liquid: 1, geared: 1, blower: 2, boost: 2.22, critAlt: 1765,
    bore: 0.1372, stroke: 0.1524, rpm: 3000, exStyle: 4, exPair: 1, exDrop: 1.2,
    mountGap: 6.9 },    // the bay behind the banks (blower, header tank): the firewall 2.35 m aft of the prop
  // FLAGSHIP (2 Nov, the user: "add the 916 iS engine row"): the 915's block (84 x 61 mm, 5 800 rpm, flyrotax.com) at
  // 117 kW for the 915's 105; Rotax publishes no boost figure, so the bench's is the 915's 1.35 x 117/105
  'rotax 916 iS': { bore: 0.084, stroke: 0.061, rpm: 5800, liquid: 1, coverStyle: 4,
    geared: 1, injected: 1, airStyle: 1, blower: 1, boost: 1.50,
    critAlt: 4600 },
  // HULL-B49: the 100 hp 912 (the Super Petrel LS's) - the 915's bore and stroke, injected, naturally aspirated
  'rotax 912 iS': { bore: 0.084, stroke: 0.0611, rpm: 5800, liquid: 1, coverStyle: 4,
    geared: 1, injected: 1, airStyle: 1 },
  // THE PC-6's PT6A-27 (12 Nov, FIT-PROCEDURE): the can FITTED to the rating at its flat margin, as the medium PT6s'
  // (ruling 2): 0.3592 m -> 410.1 kW (550 shp) rated at 680/550 = 1.236; the -34's small reduction gearbox (1.15)
  // and the PC-6's 2 200 rpm propeller. After the custom engine: PRESETS_AFTER_CUSTOM below (no saved index moves)
  'P&W PT6A-27': { arch: 'turbine', tStyle: 0, tCanD: 0.3592, tCanL: 1.05,
    gearK: 1.15, flatK: 1.236, tRpm: 2200, fwW: 0.80, fwH: 0.80,
    carbOn: 0, airbox: 0, plumb: 0 },
  // ---- THE ENGINE ROWS' PRESETS (WS-426, 22 Dec 2026, * Engine Rows): the top-10 engines, AFTER THE CUSTOM ENGINE
  // (PRESETS_AFTER_CUSTOM below: no saved index moves). Bore, stroke, cylinders and rpm are the makers' (the rows'
  // comments in 00_registry.js carry the sources). cylK by * Livery's width rule, cylK = ((W - 0.137 b)/2 - 1.55 s -
  // 0.51 b) / b with W the maker's width: the 5.125-in Lycomings 1.352 (the IO-360's / O-540's), the 5.319-in IO-390 and
  // AEIO-580 1.366 (870 mm, EASA IM.E.097 / IM.E.027 'Width'), the Continental IO-360 six 1.794 (840 mm, IM.E.005); the
  // small bores (C85, C90, O-235) keep the A-65's 1.85. The radials' firewalls follow the R-985's rule of thumb. The
  // PT6 cans are FITTED to each rating at its flat margin as the PT6A-27's (thermo power ~ tCanD^2 through the -27 / -114A
  // / -34 anchors); the can lengths are the published ones less the gearbox; flatK the row's.
  'rotax 912 ULS': { bore: 0.084, stroke: 0.061, rpm: 5800, liquid: 1, geared: 1, gearRatio: 2.4286, airStyle: 1 },
  'continental C85': { bore: 4.062 * IN, stroke: 3.625 * IN, rpm: 2575 },
  'continental C90': { bore: 4.0625 * IN, stroke: 3.875 * IN, rpm: 2625 },
  'lycoming O-235': { bore: 4.375 * IN, stroke: 3.875 * IN, rpm: 2800, rodPos: 1 },
  'lycoming O-360': { bore: 5.125 * IN, stroke: 4.375 * IN, rpm: 2700, rodPos: 1, cylK: 1.352 },
  // the CC363i: 363 cu in by its name; bore and stroke unpublished, the O-360's cylinder (k)
  'CubCrafters CC363i': { bore: 5.125 * IN, stroke: 4.375 * IN, rpm: 2700, rodPos: 1, injected: 1, cylK: 1.352 },
  'lycoming AEIO-360': { bore: 5.125 * IN, stroke: 4.375 * IN, rpm: 2700, rodPos: 1, injected: 1, cylK: 1.352 },
  'lycoming IO-390': { bore: 5.319 * IN, stroke: 4.375 * IN, rpm: 2700, rodPos: 1, injected: 1, cylK: 1.366 },
  'lycoming IO-540 230 hp': { cyl: 6, bore: 5.125 * IN, stroke: 4.375 * IN, rpm: 2400, rodPos: 1, injected: 1,
    exStyle: 2, cylK: 1.352 },
  'lycoming IO-540 260 hp': { cyl: 6, bore: 5.125 * IN, stroke: 4.375 * IN, rpm: 2700, rodPos: 1, injected: 1,
    exStyle: 2, cylK: 1.352 },
  'lycoming IO-540 300 hp': { cyl: 6, bore: 5.125 * IN, stroke: 4.375 * IN, rpm: 2700, rodPos: 1, injected: 1,
    exStyle: 2, cylK: 1.352 },
  'lycoming AEIO-540': { cyl: 6, bore: 5.125 * IN, stroke: 4.375 * IN, rpm: 2700, rodPos: 1, injected: 1,
    exStyle: 2, cylK: 1.352 },
  'lycoming AEIO-580': { cyl: 6, bore: 5.319 * IN, stroke: 4.375 * IN, rpm: 2700, rodPos: 1, injected: 1,
    exStyle: 2, cylK: 1.366 },
  'continental IO-360 six': { cyl: 6, bore: 4.438 * IN, stroke: 3.875 * IN, rpm: 2800, injected: 1, exStyle: 2,
    cylK: 1.794 },
  // the AI-14RA: the M-14P's cylinders (105 x 130 mm, s), geared 0.787; its blower's altitude unknown, flown 'na' as its row
  'Ivchenko AI-14RA': { arch: 'radial', radialRows: 1, cyl: 9, exStyle: 2, bore: 0.105, stroke: 0.130, rpm: 2350,
    geared: 1, gearRatio: 1.2706, finR: 1.4, fwW: 1.00, fwH: 1.00, carbOn: 0, airbox: 0, plumb: 0 },
  // the ASz-62IR: 140 kPa take-off manifold pressure over 101.3 = 1.38, single-speed to 1 500 m (EASA E.140)
  'PZL ASz-62IR': { arch: 'radial', radialRows: 1, cyl: 9, exStyle: 2, blower: 2, boost: 1.38, critAlt: 1500,
    bore: 0.1555, stroke: 0.1745, rpm: 2200, geared: 1, gearRatio: 1.4556, finR: 1.4, fwW: 1.40, fwH: 1.40,
    carbOn: 0, airbox: 0, plumb: 0 },
  'Warner Scarab': { arch: 'radial', radialRows: 1, cyl: 7, exStyle: 2, bore: 4.25 * IN, stroke: 4.25 * IN,
    rpm: 2050, finR: 1.4, fwW: 0.95, fwH: 0.95, carbOn: 0, airbox: 0, plumb: 0 },
  'Warner Super Scarab 165': { arch: 'radial', radialRows: 1, cyl: 7, exStyle: 2, bore: 4.625 * IN,
    stroke: 4.25 * IN, rpm: 2250, finR: 1.4, fwW: 1.00, fwH: 1.00, carbOn: 0, airbox: 0, plumb: 0 },
  'P&W PT6A-20': { arch: 'turbine', tStyle: 0, tCanD: 0.3264, tCanL: 1.05, gearK: 1.15, flatK: 1.021, tRpm: 2200,
    fwW: 0.80, fwH: 0.80, carbOn: 0, airbox: 0, plumb: 0 },
  'P&W PT6A-135A': { arch: 'turbine', tStyle: 0, tCanD: 0.3894, tCanL: 1.05, gearK: 1.20, flatK: 1.066, tRpm: 1900,
    fwW: 0.80, fwH: 0.80, carbOn: 0, airbox: 0, plumb: 0 },
  'P&W PT6A-140': { arch: 'turbine', tStyle: 0, tCanD: 0.4223, tCanL: 1.11, gearK: 1.20, flatK: 1.083, tRpm: 1900,
    fwW: 0.85, fwH: 0.85, carbOn: 0, airbox: 0, plumb: 0 },
  'P&W PT6A-25C': { arch: 'turbine', tStyle: 0, tCanD: 0.3873, tCanL: 1.08, gearK: 1.15, flatK: 1.054, tRpm: 2200,
    fwW: 0.80, fwH: 0.80, carbOn: 0, airbox: 0, plumb: 0 },
  'bare engine': { mount: 0, fwOn: 0, plumb: 0 },
};

// ---- the panel table (G31) ------------------------------------------------
// The bench's OWN groups, lifted verbatim so the cage editor's engine layer
// renders the same parameter surface — every row, same labels, same ranges.
// Row: [key, label, 'check' | 'drop' | lo, (opts | hi), step?, fmt?].
// A group may carry a `show` predicate over the parameter dict.
const mm = x => (x * 1000).toFixed(0);
const sFmt = x => x ? x : 'auto';
const isElec = p => p.arch === 'electric';
const isTurbine = p => p.arch === 'turbine';
const isPiston = p => p.arch !== 'electric' && p.arch !== 'turbine';
// THE LATENT ROWS (12 Nov, FIT-PROCEDURE; A0's L39a rule - "a latent field must be ABSENT at its default"): rows whose
// key is in NO default dict, so applyEngPreset never writes them and no saved build, preset or join gains a key; the
// mesh reads an absent key as the drawing before the row existed. These are the values their sliders SHOW while absent
// (the cage's `absent` row option, the bench page's own state). A key is written only when a page changes it.
const LATENT = { stackOut: 1, stackLen: 1, stackFlat: 0, stackR: 1, stackDrop: 0, stackSplit: 0, cylK: 1.85, coverStyle: 0,
                 coverW: 0, coverH: 0, coverD: 0, coverTop: 0, coverScrews: 0 };
const ENG_GROUPS = [
  // THE TURBOPROP (2026-09-05, TURBOPROP §3): its own keys, so no row is
  // rendered twice; NO aim row — a PT6's two stacks are left and right by
  // construction, and the ENG_AIM scan in _eng_check stays at two.
  ['turbine', [
    ['tStyle',  'style', 'drop', EG.TURB_STYLE.map((t, i) => [i, t.name])],
    ['tCanD',   'gas generator dia mm',    0.25, 0.60, 0.005, mm],
    ['tCanL',   'gas generator length mm', 0.50, 1.40, 0.01, mm],
    ['gearK',   'gearbox dia / can',       0.9, 1.5, 0.01],
    ['flatK',   'flat rating (core / rated)', 1.0, 1.6, 0.01],
    ['tRpm',    'prop rpm',                1500, 2700, 10],
    // ENGINE-DIALS: the same tune and build as the piston's (_eng_gen.js
    // ENG_DIAL_RANGE): the core's specific power, the mass over the law
    ['bmepK',   'tune (power / law)', 0.5, 2.0, 0.001, x => x.toFixed(3)],
    ['massK',   'build (mass / law)', 0.4, 2.2, 0.001, x => x.toFixed(3)],
    ['stackStyle', 'exhaust', 'drop', [[1, 'paired stacks (PT6)'],
                                       [0, 'none (bare)']]],
    // (12 Nov, FIT-PROCEDURE) the stacks' reach out, run aft and flattened outlet (1 / 1 / 0: as drawn before)
    ['stackOut',  'stacks: reach out ×',      0.6, 2.5, 0.01],
    ['stackLen',  'stacks: run aft ×',        0.5, 2.5, 0.01],
    ['stackFlat', 'stacks: flat outlet',      0, 0.8, 0.01],
    ['stackR',    'stacks: thickness ×',      0.5, 2.0, 0.01],
    ['stackDrop', 'stacks: outlet drop (case radii)', -1, 2, 0.01],
    ['stackSplit', 'stacks: one up, one down', 0, 2, 1, ['both up', 'left down', 'right down']],
  ], isTurbine],
  ['electric', [
    ['eStyle',  'style', 'drop', [[0, 'outrunner (RC / FES)'],
                                  [1, 'axial pancake (EMRAX)'],
                                  [2, 'housed (certified)']]],
    ['canD',    'can dia mm',    0.020, 0.450, 0.001, mm],
    ['canL',    'can length mm', 0.015, 0.350, 0.001, mm],
    ['rpm',     'rpm',           500, 12000, 50],
    ['volts',   'pack volts',    7, 800, 0.1, x => x.toFixed(0)],
    ['eFins',   'vents/ribs/fins', 0, 24, 1, sFmt],
    ['escOn',   'controller',    'check'],
    ['leads',   'phase cables',  'check'],
    ['plumb',   'DC pair',       'check'],
    ['liquid',  'liquid cooled', 'check'],
    ['geared',  'reduction drive', 'check'],
    ['gearRatio', 'reduction ratio (motor / prop)', 1.0, 3.5, 0.001, x => x.toFixed(3)],
    // ENGINE-DIALS: the tune is the shear stress over the style's, the build
    // the motor's mass over the torque law
    ['bmepK',   'tune (torque / law)', 0.5, 2.0, 0.001, x => x.toFixed(3)],
    ['massK',   'build (mass / law)', 0.4, 2.2, 0.001, x => x.toFixed(3)],
  ], isElec],
  ['polycount', [
    ['quality',    'density',      0.3, 2, 0.02],
    ['sideCyl',    'cyl sides',    0, 32, 2, sFmt],
    ['sideShaft',  'shaft sides',  0, 32, 2, sFmt],
    ['sideAcc',    'acc sides',    0, 32, 2, sFmt],
    ['sidePipe',   'pipe sides',   0, 32, 2, sFmt],
    ['sideDetail', 'detail sides', 0, 32, 2, sFmt],
    ['screws',     'screws',       'check'],
  ]],
  ['engine', [
    // APPEND-ONLY, both drops: the cage stores the INDEX (VALS in
    // _cage_eng.js), so a saved build's layout is the position in this list.
    // 'inline (2-stroke)' until 2026-09-05 — a two-stroke is a default there
    // since G165, not a law; the V joined the same day (the V test).
    ['arch',    'layout',    'drop', [['flat', 'flat (boxer)'],
                                      ['inline', 'inline'],
                                      ['radial', 'radial'],
                                      ['vee', 'V']]],
    ['cyl',     'cylinders', 'drop', [[1, 'single'], [2, 'twin'],
                                      [4, 'four'], [6, 'six'],
                                      [5, 'five (radial)'],
                                      [7, 'seven (radial)'],
                                      [9, 'nine (radial)'],
                                      [14, 'fourteen (radial)'],
                                      [8, 'eight (V)'],
                                      [12, 'twelve (V)']]],
    ['radialRows', 'two-row radial', 'drop', [[1, 'one row'],
                                              [2, 'two rows']]],
    // WHICH WAY AN IN-LINE'S BANK POINTS (G164, the user's own item). The
    // options are GENERATED from ENG_AIM rather than typed, for the same
    // reason the exhaust's are below: three copies of "down, up, left, right"
    // is three places for them to fall out of order, and an index that means
    // 'left' in one row and 'right' in another is a defect nothing would
    // catch. Only 'down' is annotated, because 'inverted' is what a builder
    // is actually looking for — a Gipsy Major.
    ['inlineAim', 'cylinders point', 'drop',
      EG.ENG_AIM.map((a, i) => [i, a.name === 'down' ? 'down (inverted)' : a.name])],
    // the V's own angle (2026-09-05): its two banks sit this far apart,
    // about the aim above — 60 on a Hirth, 90 on an Argus
    ['vee',     'V angle deg', 45, 120, 1, x => x.toFixed(0)],
    // (SMALL-ENGINES 24 Nov: from 0.04, a chainsaw's ~48 mm single - the Lazair's Pioneer)
    ['bore',    'bore mm',   0.04, 0.16, 0.001, mm],
    ['stroke',  'stroke mm', 0.04, 0.16, 0.001, mm],   // (to 0.16: the Merlin's 152.4)
    // (ENGINE-DIALS: 1000-7500, was 1800-6500 - the Clerget's 1 250 and the
    // Rotax 503's 6 800 are registry rows)
    // (SMALL-ENGINES 24 Nov: to 10 000 - the paramotor singles the Minimax lists, the Polini Thors at 8 000-9 000)
    ['rpm',     'rpm',       1000, 10000, 50],
    ['stagger', 'stagger',   0, 0.5, 0.01],
  ], isPiston],
  ['architecture', [
    ['twoStroke', 'two-stroke',    'check'],
    ['liquid',    'liquid cooled', 'check'],
    ['geared',    'gearbox (reduction drive)', 'check'],
    // ENGINE-DIALS: the gearbox's ratio (crank over prop: the 912's 2.27, the
    // 582's 2.62, the Twin Wasp's 16:9) - absent 1, what a geared custom
    // engine flew before the row; read only with the gearbox on (the row
    // stands beside it: a `when` on the gearbox made it a switch GATE PARTS'
    // reach probe cannot turn on from the stock aeroplane)
    ['gearRatio', 'gearbox ratio (engine turns per propeller turn)', 1.0, 3.5, 0.001, x => x.toFixed(3)],
    // the drivetrain's maximum (33_drive overspeed bands): 0 = the rated rpm;
    // the 582's 6 800 over its 6 500 rated
    ['rpmMax',  'maximum rpm for 5 minutes (0 = the rated rpm)', 0, 9000, 50, x => x > 0 ? x.toFixed(0) : 'rated'],
    // a governed propeller (the panel arc's cs: the shaft held at rated)
    ['cs',      'constant-speed propeller', 'check'],
    // THE BLOWER (2026-09-05): what holds the rating up to `critAlt`
    ['blower',  'induction',  'drop', [[0, 'naturally aspirated'],
                                       [1, 'turbocharger'],
                                       [2, 'supercharger']]],
    ['boost',   'boost (MAP / ambient)', 1.0, 2.5, 0.01, x => x.toFixed(2)],
    ['critAlt', 'critical altitude m', 0, 9000, 50, x => x.toFixed(0)],
    // THE TUNE (2026-11-09): rated bmep over the layout's own — the CC340's
    // 180 hp on 340 in3 is 1.09 of a boxer's 9.8 bar
    // (ENGINE-DIALS: widened to _eng_gen.js ENG_DIAL_RANGE, the registry's
    // own extremes; the step to 0.001 so a row's point is on the dial)
    ['bmepK',   'tune (bmep / layout)', 0.35, 2.0, 0.001, x => x.toFixed(3)],   // (SMALL-ENGINES: from 0.35, an industrial single)
    // and its build: mass over the swept-volume law (the CC340's 0.88)
    ['massK',   'build (mass / law)', 0.4, 2.2, 0.001, x => x.toFixed(3)],
  ], isPiston],
  ['cylinder dress', [
    ['finN',     'barrel fins', 4, 18, 1],
    ['finR',     'fin dia /b',  1.1, 1.7, 0.01],
    // CYL-REACH (16 Nov, the 172, the user: "modify the geometry of the engine a tad"): how far a cylinder stands out
    // beyond its stroke, x the bore (the drawing and the garage envelope; mass, power and the CG do not read it) -
    // the generic 1.85 draws an IO-360 0.98 m across, the real one is 0.85 m (latent: absent = 1.85, as drawn before)
    ['cylK',     'cylinder reach /b', 1.2, 2.2, 0.01],
    ['headFins', 'head fins',   0, 10, 1],
    ['rockerW',  'rocker w /b', 0.6, 1.2, 0.01],
    ['rockerH',  'rocker h /b', 0.4, 0.9, 0.01],
    ['rockerR',  'rocker corner', 0.10, 0.40, 0.01],
    ['rockerBoss', 'boss height', 0, 0.20, 0.01],
    ['rockerBossW', 'boss size', 0.30, 0.80, 0.01],
    ['rodPos',   'pushrods',    'drop', [[-1, 'below (Continental)'],
                                         [1, 'above (Lycoming)']]],
    ['finShape', 'barrel fin shape', 'drop', [[0, 'discs'],
                                              [1, 'square (912)']]],
    ['rockerSpan', 'bank rocker cover', 'check'],
    // THE MAKER'S PLATE (21 Dec, the user: "a good cylinder plate, as flat as realistic"; _eng_mesh.js COVER_REAL): a
    // flat engine's rocker cover as its maker draws it (latent: absent = the generic cover, as drawn before)
    // (a slider, not a drop: a latent row has no cage default to hold a drop's index)
    ['coverStyle', 'cover plate', 0, 4, 1, x => ['generic', 'octagon (Lycoming parallel valve)', 'trapezoid (Lycoming angle valve)', 'long (Continental)', 'Rotax'][Math.round(x)] || 'generic'],
    // the plate's own sizes (21 Dec, the user: "shape options go in the engine editor"): 0 = the shape's sourced size
    ['coverW', 'plate width /b', 0, 1.6, 0.01, x => x ? x.toFixed(2) : 'the shape\'s'],
    ['coverH', 'plate height /b', 0, 1.6, 0.01, x => x ? x.toFixed(2) : 'the shape\'s'],
    ['coverD', 'plate depth /b', 0, 0.5, 0.005, x => x ? x.toFixed(3) : 'the shape\'s'],
    ['coverTop', 'plate top / width', 0, 1, 0.01, x => x ? x.toFixed(2) : 'the shape\'s'],
    ['coverScrews', 'plate screws', 0, 12, 1, x => x ? String(Math.round(x)) : 'the shape\'s'],
    ['baseFins', 'barrel fins on', 'check'],
  ], isPiston],
  ['induction + exhaust', [
    ['injected','induction',  'drop', [[0, 'carburettor'],
                                       [1, 'fuel injection']]],
    ['airStyle','air filtration', 'drop', [[0, 'canister airbox'],
                                           [1, 'twin cones (912)']]],
    ['airbox',  'air filter', 'check'],
    ['intake',  'intake risers', 'check'],
    ['exStyle', 'exhaust',    'drop', [[0, 'off'], [1, 'stacks'],
                                       [2, 'collector'], [3, 'expansion'],
                                       [4, 'ejector stubs (side)']]],
    ['exDrop',  'stack drop', 0.6, 2.6, 0.02],
    ['exPair',  'stubs in pairs', 'check'],     // (ejector stubs: one per two cylinders)
    // G155: the collector's OUTLET. Where the pipe leaves is a real choice on
    // a real aeroplane and was one hardcoded point here.
    ['exOut',   'collectors', 'drop', [[2, 'one under each bank'],
                                       [1, 'one, both banks into it']]],
    ['exAim',   'outlet points', 'drop',
      EG.ENG_AIM.map((a, i) => [i, a.name])],
    ['exOutX',  'outlet left/right', -2, 2, 0.05],
    ['exOutY',  'outlet up/down',    -2, 2, 0.05],
    ['exOutZ',  'outlet fore/aft',   -2, 2, 0.05],
  ], isPiston],
  ['ignition + accessories', [
    ['leads',   'plug leads', 'check'],
    ['leadR',   'lead r /b',  0.02, 0.06, 0.002],
    ['mags',    'magnetos',   'check'],
    ['genOn',   'alternator', 'check'],
    ['oilFill', 'oil filler', 'check'],
  ], isPiston],
  ['radiator (liquid)', [
    ['radX', 'lateral',   -1.0, 1.0, 0.02],
    ['radY', 'height +/-', -1.5, 1.6, 0.02],
    ['radZ', 'fore-aft',  -0.5, 2.5, 0.02],
    ['radW', 'width',     1.2, 3.5, 0.02],
    ['radH', 'core height', 0.4, 1.6, 0.02],
    ['radD', 'depth',     0.2, 0.8, 0.02],
  ], isPiston],
  ['engine bay', [
    ['starter',   'starter motor', 'check'],
    ['oilFilter', 'oil filter',    'check'],
    ['battOn',    'battery',       'check'],
    ['ecuOn',     'ECU box',       'check'],
  ], isPiston],
  ['services (entry points)', [
    ['fuelX', 'fuel entry x',     -0.9, 0.9, 0.01],
    ['fuelY', 'fuel entry y',     -0.9, 0.9, 0.01],
    ['thrX',  'throttle entry x', -0.9, 0.9, 0.01],
    ['thrY',  'throttle entry y', -0.9, 0.9, 0.01],
  ], isPiston],
  ['mount + firewall', [
    ['mount',    'mount',      'check'],
    ['mountX',   'diagonals',  'check'],
    // (to 8 case radii, 27 Oct: a Merlin's bay behind its banks - the two-stage blower, the header tank - runs
    // 0.9 m to the firewall, and the bench draws no blower casing to fill it)
    ['mountGap', 'fore / aft (stand-off)', 0.4, 8.0, 0.01],
    ['mountR',   'tube radius ×', 0.5, 2.2, 0.02],
    ['fwOn',     'firewall',   'check'],
    ['fwW',      'fw width m', 0.4, 1.4, 0.01, x => x.toFixed(2)],
    ['fwH',      'fw height m', 0.4, 1.4, 0.01, x => x.toFixed(2)],
    // 0.8..3.6 (was 1.1..2.2 — G32, the cage wants a wide fixation cage;
    // the fwPtsOf clamp eased with it)
    ['fwSpread', 'fw spread',  0.8, 3.6, 0.01],
    ['ruler',    'metre strip', 'check'],
    ['plumb',    'fuel+throttle', 'check'],
  ]],
];

// THE CUSTOM ENGINE'S NAME (2026-09-05, the picker ruling) — the option the
// cage editor and the birth flow append after the catalogue; one keeper
const CUSTOM_ENGINE = 'custom engine';
// THE SAVED ORDER, ONE KEEPER (NEW-SHAPES-1): the names engPreset indexes - the catalogue as it stood when the custom
// engine took slot 41, the custom engine, then every preset added since (PRESETS_AFTER_CUSTOM, in the order added).
// Every list that turns an index into an engine or back reads this, never Object.keys(PRESETS) on its own.
// SMALL-ENGINES (24 Nov): the small end, after the custom engine and every older one - no saved index moves
const PRESETS_SMALL = ['rotax 185', 'Pioneer chainsaw 5.5 hp', 'Hirth F-33', 'Polini Thor 202', 'Polini Thor 250',
  'Polini Thor 303', 'Simonini Mini 3', 'Joby JM1'];
// THE ENGINE ROWS (WS-426, 22 Dec 2026): the top-10 engines, after every older one - no saved index moves
const PRESETS_ENGROWS = ['rotax 912 ULS', 'continental C85', 'continental C90', 'lycoming O-235', 'lycoming O-360',
  'CubCrafters CC363i', 'lycoming AEIO-360', 'lycoming IO-390', 'lycoming IO-540 230 hp', 'lycoming IO-540 260 hp', 'lycoming IO-540 300 hp',
  'lycoming AEIO-540', 'lycoming AEIO-580', 'continental IO-360 six', 'Ivchenko AI-14RA', 'PZL ASz-62IR',
  'Warner Scarab', 'Warner Super Scarab 165', 'P&W PT6A-20', 'P&W PT6A-135A', 'P&W PT6A-140', 'P&W PT6A-25C'];
// GLIDERS (WS-524, 23 Dec): after every older one, the engine rows included - no saved index moves (the Archaeopteryx's drive: 77)
const PRESETS_GLIDER = ['Ruppert 10.5 kW'];
const PRESETS_AFTER_CUSTOM = ['Clerget 9B', 'Rolls-Royce Merlin 66', 'rotax 916 iS', 'rotax 912 iS', 'P&W PT6A-27'].concat(PRESETS_SMALL, PRESETS_ENGROWS, PRESETS_GLIDER);
function presetNames() {
  const all = Object.keys(PRESETS).filter(n => n !== 'bare engine');
  return all.filter(n => !PRESETS_AFTER_CUSTOM.includes(n)).concat([CUSTOM_ENGINE],
    PRESETS_AFTER_CUSTOM.filter(n => all.includes(n)));
}
window.ENG_PAGE = { COL, NEUTRAL, PROPS, engDefaults, PRESETS,
                    GROUPS: ENG_GROUPS, isElec, isPiston, isTurbine,
                    CUSTOM_ENGINE, PRESETS_AFTER_CUSTOM, presetNames, LATENT };
})();
