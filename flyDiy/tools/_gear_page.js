// GEAR — THE PARAMETER MODEL, shared. Lifted VERBATIM out of _gear.html so
// the bench and the cage editor's gear layer read ONE set of defaults, one
// per-station key expansion and one preset table. Nothing here draws or knows
// about THREE: the geometry is _gear_gen.js and the panel is each page's own.
//
// Extracted mechanically rather than retyped. The labels and ranges below are
// the bench's own, and a hand copy of them is exactly the second home this
// move exists to remove — a first attempt at this file was typed out and had
// drifted in six rows before it was compared.
'use strict';
(() => {
// ---- parameters -----------------------------------------------------------
// Stations are a FLAT set (st1..st4) so the panel, presets and the JSON
// export all work the way the cage pages do. x = 0 is a single
// centreline wheel; x > 0 is a mirrored pair.
const DEF = {
  // the stub airframe (a stand-in for the cage's contract)
  afLen: 6.20, afHalfW: 0.42, afHeight: 0.46, afKeelY: -0.42, afKeelRise: 0.55,
  mass: 620, cgZ: 1.25, cgY: 0.05, propR: 0.89, propZ: 3.85,
  // station 1 — the mains
  s1On: 1, s1Z: 0.62, s1X: 0.86, s1Leg: 1, s1R: 0.22, s1Drop: 0.62,
  s1Brake: 1, s1Steer: 0, s1Fair: 0,
  // ...the fairing's own instruments (G133): every default reproduces the
  // pre-G133 shell exactly, so an old save wears the same spat
  s1FairSkirt: 0, s1FairTail: 1, s1FairRake: 0, s1FairW: 1, s1LegFair: 0,
  // station 2 — the tail (or nose) wheel
  s2On: 1, s2Z: -3.05, s2X: 0, s2Leg: 3, s2R: 0.10, s2Drop: 0.20,
  s2Brake: 0, s2Steer: 1, s2Fair: 0,
  s2FairSkirt: 0, s2FairTail: 1, s2FairRake: 0, s2FairW: 1, s2LegFair: 0,
  // THE WHEEL'S OWN FORE/AFT (2026-09-04, the user: "tune the point of
  // attachment and where the wheels fall independently"). s<i>Z sites the
  // FITTING on the body; this moves the AXLE alone, on every leg family, so
  // a leg rakes without its root moving. 0 = each family's own law as before.
  s1AxZ: 0, s2AxZ: 0,
  // one build material for all of them — a set of spats is laid up as one job
  fairCons: 0,
  // the wheel
  whProfile: 0, whTread: 0, whRibs: 3, whRim: 0, whBolts: 6, whCap: 1,
  whValve: 1, whBrake: 0,
  // THE BRAKES' HOLD (GEN_BRAKES, 9 Nov): 0 as it always was (the surface's friction, no mass), 1 heel drums, 2 single-
  // caliper discs, 3 double-caliper discs - a PHYSICS row: the join writes gear.brakes from it
  brkHold: 0,
  whSlick: 0,        // G3852: a tundra's tread - 0 the bush lugs, 1 smooth, 2 the bevelled lugs (G3851b)
                     // (a look: the fingerprints skip it, bench.js)
  whBulge: 1,        // sidewall inflation x (G33: the balloon look, on
                     // top of the carcass profile; 1 = as drawn before)
  // (a) bending beam
  beamAng: 62, beamW: 0.075, beamT: 0.020, beamTaper: 0.72, beamBow: 1.06,
  beamRake: 0.10,
  // (b) swinging link
  linkAng: 58, linkArmW: 0.042, linkSwing: -42,
  linkVee: 1, linkSpread: 0.46, linkX: 0, linkPanel: 1, linkPanelT: 0.004,
  shockKind: 1, shockAt: 0.72, shockZ: 0.34, shockAng: 30,
  bungeeSpan: 0.26,
  // (c) telescopic oleo
  oleoAng: 40, oleoDia: 0.058, oleoCyl: 0.55, oleoScissor: 0.052,
  oleoBrace: 1, oleoBraceZ: 0.42,
  // (e) WILGA-GEAR: the trailing-link leg (the PZL-104 Wilga's: futureDesigns/WILGA-GEAR-STUDY-2026-11.md; the core's
  // GEN_RULES.lever holds the same reference) - the arm, its angle extended and at full stroke, the strut's upper eye
  // up the leg, the axle ahead of the fitting, the static deflection at gross (the strut's charge), the leg's fairing
  // chord, the fitting round the body. Every row is ABSENT AT ITS DEFAULT (_cage_gen CAGE_DEFAULT_ABSENT): no saved
  // build gains a key
  // ANGLED-LEG (WS-482, the user 22 Dec: "This angled leg should be considered the leg and be a new option in the leg
  // types, with settings for the length of both section before and after the angle. Then the whole assembly moves"):
  // the mains' leg 5 - an inner section from the root on the body's side out to a bend, an outer section from the bend
  // down to the axle, one rigid piece; the angle between them and the inner section's lean from level; the outer
  // section's suspension (0 a telescopic oleo inside it - the one kind for now; the retract week's blade and rotating
  // kinds slot in here, WS-483). Every row ABSENT AT ITS DEFAULT (_cage_gen CAGE_DEFAULT_ABSENT, the core's GEN_LEVER_ROW_OFF)
  agIn: 0.40, agOut: 0.45, agBend: 90, agTilt: 0, agSusp: 0,
  lvArm: 0.400, lvAng: 62, lvComp: 12, lvTop: 0.72, lvReach: 0.45, lvStat: 0.070, lvLegW: 0.090, lvRootAng: 80, lvBoot: 0, lvJoint: 0,
  // the tailwheel assembly
  twR: 0.10, twSpringLen: 0.52, twSpringDrop: 0.30, twSpringW: 0.052,
  twSpringT: 0.009, twLeaves: 3, twRake: 18, twTrail: 0.052,
  twLegDrop: 0.10, twSteer: 0, twSteerVis: 1,
  // PC6-TAILWHEEL (15 Nov, the user: "a different, much more robust back wheel ... mounted vertically on the aft back of
  // the fuselage"): the tailwheel's STYLE - 0 the leaf spring (as ever), 1 a stout vertical POST under the tail's aft end,
  // a trailing ARM from its foot to the castor, a SHOCK closing the V between them and a GUARD triangle ahead of the
  // tyre (the Pilatus PC-6's). The castor and the wheel stand where the leaf spring put them: the same contact, so the
  // flight is the spring's. Every row ABSENT AT ITS DEFAULT (_cage_gen CAGE_DEFAULT_ABSENT, the core's GEN_LEVER_ROW_OFF)
  twStyle: 0, twPostLen: 0.28, twPostD: 0.07, twGuard: 1, twNode: 0,
};
// EVERY LEG OPTION EXISTS PER STATION. The flat keys above are the base
// values; each station gets its own copy (s1_beamW, s2_beamW, ...) so the
// two are independent. The leg builders still read the plain names — a
// station composes its own view of P before building.
const LEG_ROWS = {
  0: [
    ['beamAng', 'attach angle', 0, 90, 1],
    ['beamW', 'blade width', 0.03, 0.16, 0.002],
    ['beamT', 'blade thick', 0.008, 0.05, 0.001],
    ['beamTaper', 'tip taper', 0.35, 1, 0.01],
    ['beamBow', 'bow out', 0.6, 1.6, 0.01],
    ['beamRake', 'axle rake', -0.8, 0.8, 0.01],
  ],
  1: [
    ['linkAng', 'pivot angle', 0, 90, 1],
    ['linkSwing', 'wheel angle', -75, 75, 1],
    ['linkArmW', 'tube dia', 0.02, 0.10, 0.002],
    ['linkVee', 'V-strut', 0, 1, 1],
    ['linkSpread', 'V base', 0.10, 1.00, 0.01],
    ['linkX', 'crossed struts (Cub X)', 0, 1, 1],
    ['linkPanel', 'V panel', 0, 1, 1],
    // NEW-SHAPES-1: the old fixed gear's cross axle - one bar wheel to wheel, the bungee at the V's apex, no strut
    ['linkAxle', 'cross axle (one bar)', 0, 1, 1],
    ['linkAxleX', 'cross-bracing wires (X)', 0, 1, 1],
    // (12 Nov, FIT-PROCEDURE) 3 the piston - the Wilga's strut (an oleo in the physics)
    ['shockKind', 'shock', 0, 3, 1, ['coil-over', 'bungee', 'rubber stack', 'piston (oleo strut)']],
    // (12 Nov, FIT-PROCEDURE; the user on the PC-6: the shock's foot must meet the V where the tubes do) up to 1.0:
    // the foot ON the axle knuckle; every saved build stays put (the row stopped at 0.95)
    ['shockAt', 'shock on arm (1 = at the axle)', 0.15, 1.00, 0.01],
    ['shockZ', 'shock top z', -0.6, 1.0, 0.01],
    // (12 Nov, FIT-PROCEDURE: to 170 - the PC-6's shock is anchored high on the side, below the windscreen; the
    // fitting is a ray from the section's centre, 0 the keel, so past 90 it climbs the flank; a range widening)
    ['shockAng', 'shock top ang', 0, 170, 1],
    ['bungeeSpan', 'bungee wrap', 0.10, 0.70, 0.01],
  ],
  2: [
    ['oleoAng', 'attach angle', 0, 90, 1],
    ['oleoDia', 'cylinder dia', 0.03, 0.14, 0.002],
    ['oleoCyl', 'cylinder frac', 0.30, 0.80, 0.01],
    ['oleoScissor', 'scissor throw', 0.02, 0.12, 0.002],
    ['oleoBrace', 'drag brace', 0, 1, 1],
    ['oleoBraceZ', 'brace top z', -0.8, 0.8, 0.02],
  ],
  // WILGA-GEAR (the mains only: the third wheel's row stops at 3)
  4: [
    ['lvArm', 'trailing arm length', 0.20, 0.70, 0.005],
    ['lvAng', 'arm angle, extended (deg below level)', 30, 80, 0.5],
    ['lvComp', 'arm angle, full stroke (deg)', 0, 40, 0.5],
    // (the strut's upper mount as a share of the leg from the pivot to the fitting - the user, 10 Nov: "how far on the leg does
    // the shock mount ... as the default setting, definitely V2": 0.72, the photographs' long strut under the fairing's root;
    // ~0.13 is the derived short strut, v1)
    ['lvTop', 'strut mount up the leg (share)', 0.10, 0.85, 0.01],
    ['lvReach', 'axle ahead of the fitting', -0.30, 1.00, 0.01],
    ['lvStat', 'static deflection at gross (the charge)', 0.02, 0.20, 0.005],
    ['lvLegW', 'leg fairing chord', 0.04, 0.16, 0.002],
    ['lvRootAng', 'fitting round the body', 40, 120, 1],
    // (the leg fairing's shape - shown with the leg-fairing row: _cage_gear legRowWhen)
    ['lvBoot', 'leg fairing shape', 0, 2, 1, ['trailing (Wilga)', 'tapered', 'flared']],
    ['lvJoint', 'leg fairing root', 0, 2, 1, ['plain', 'fitted to the body, riveted strip', 'fitted to the body, no strip']],   // (the user, 10 Nov: "trailing should be the default")
  ],
  // ANGLED-LEG (WS-482, the mains only: the third wheel's row stops at 3): the sections' lengths and their angle SET the
  // wheel's place - the half track follows (the station's s1X is written by the gear layer), the drop stays the ride height
  5: [
    ['agIn', 'inner section (root to bend)', 0.05, 1.20, 0.001],
    ['agOut', 'outer section (bend to axle)', 0.10, 1.50, 0.001],
    ['agBend', 'angle between the sections (90 an L)', 60, 170, 0.5],
    ['agTilt', 'inner section lean (deg above level)', -30, 45, 0.5],
    // (agSusp, the outer section's suspension, is a field with one kind - the oleo - and no row until the retract week
    // gives it a second kind, WS-483: a one-value slider is no control)
  ],
  3: [
    ['twSpringLen', 'spring length', 0.20, 1.00, 0.01],
    // DC3-EDITABLE: a spring tip a little above its fitting (the DC-3's -0.025), a long castor's drop and trail (its 0.42)
    ['twSpringDrop', 'spring drop', -0.10, 0.70, 0.005],
    ['twSpringW', 'spring width', 0.02, 0.10, 0.002],
    ['twSpringT', 'leaf thick', 0.004, 0.020, 0.001],
    ['twLeaves', 'leaves (stiffer with more)', 1, 4, 1],   // WS-237: the pack stiffens the spring (61_gen_frame LEAF)
    ['twRake', 'castor rake', 0, 50, 0.5],
    ['twTrail', 'castor trail', 0.01, 0.25, 0.002],
    ['twLegDrop', 'swivel drop', 0.03, 0.60, 0.005],
    ['twSteer', 'steer angle', -40, 40, 1],
    ['twSteerVis', 'springs+chains', 0, 1, 1],
    // PC6-TAILWHEEL: the oleo style (the DEF note above); its three rows with it (the fork, the V horn and the guard are the castor's)
    ['twStyle', 'tailwheel style', 0, 1, 1, ['leaf spring', 'oleo strut, trailing leg (PC-6)']],
    ['twPostLen', 'oleo length', 0.10, 1.20, 0.005],
    ['twPostD', 'oleo cylinder', 0.03, 0.14, 0.002],
    ['twGuard', 'stabiliser truss', 0, 1, 1],
    ['twNode', 'truss node', 0, 1, 1, ['welded', 'bolted gussets']],
    // G330: the rudder-horn rows are gone — the horn is the RUDDER'S (G326,
    // the hinge layer draws it at the rudder's foot); the castor's own
    // picture, kept for a bench without that layer, uses fixed offsets
  ],
};
const LEG_KEYS = [];
for (const rows of Object.values(LEG_ROWS))
  for (const r of rows) if (LEG_KEYS.indexOf(r[0]) < 0) LEG_KEYS.push(r[0]);
for (let i = 1; i <= 2; i++)
  for (const k of LEG_KEYS) DEF['s' + i + '_' + k] = DEF[k];

const LEGS = ['beam', 'link', 'oleo', 'tailwheel', 'trailing-link (Wilga type)', 'angled leg (bent, one piece)'];   // (WILGA-GEAR: 4, ANGLED-LEG: 5, the mains' row only)
// G3575 (DC3-2, the user 26 Oct: "do the swivelling tailwheel ... if no one uses castor, you may ... replace it with your full
// swivel mechanics"): 'castor' was the picture's only (every third wheel flew linked); its slot is now the FULL SWIVEL
// wheel, the one of the three the physics reads (_cage_join gear.twSwivel) - no saved build carried it
const STEERS = ['fixed', 'linked', 'full swivel'];   // (the MAINS' row - picture only; the third wheel's is TW_STEERS)
// G3800 (TAILWHEELS, the user 29 Oct / 3 Nov): THE TAIL CONTACT, four kinds that fly (30_solver twLine): 1 the steerable
// Scott-type wheel (the Cub's, the default), 2 the lockable wheel (the DC-3's: locked straight for the runway, a free
// castor to taxi), 3 fixed straight, 4 the tail skid, 5 the free castor (WS-915: no link, no lock). Every index keeps its number: 0 (an old 'fixed' that flew linked)
// is shown as 1 and flies 1; G3575's 2 ('full swivel', the DC-3's) is the lockable wheel
const TW_STEERS = ['steerable', 'steerable', 'lockable', 'fixed', 'skid', 'castor'];   // (WS-915: 5 the free castor)

// THE WHEEL ROWS, shared (G33 — the cage panel had lost this group
// entirely; the port-the-full-surface rule again). Lifted verbatim from
// the bench's own group + the new sidewall bulge.
// MONOWHEEL: the bicycle wheel (3) draws its own spokes, rim and hub - the aircraft wheel's rows step aside for it
const notCycle = { when: P => Math.round(+P.whProfile || 0) !== 3 };
// LAZAIR: THE V HUNG DOWN - a single body's stab canted at -20 or below (on twin booms the stab layer reads no negative
// cant: the booms' own inverted V is mount 4) - and its tip wheels' rows, read with their absent defaults
const vDownOf = P => !!P && !+P.boomTwin && Math.round(P.stOn === undefined ? 1 : +P.stOn) !== 0 && +P.stCant <= -20;
const vtModeOf = P => { const m = Math.round(+(P && P.vtWheels) || 0); return m === 1 || m === 2 ? m : 0; };
// the tip wheels as drawn and flown (null: none): mode, radius (m), tyre width (x the carcass's, 0 its own), the fork
// (the hub's drop past the tyre under the tip, m), castoring (the extra wheels' only)
const vTipOf = P => {
  const mode = vDownOf(P) ? vtModeOf(P) : 0;
  if (!mode) return null;
  const cl = (v, a, b, d) => { const x = v == null || !isFinite(+v) ? d : +v; return Math.max(a, Math.min(b, x)); };
  return { mode, R: 0.5 * cl(P.vtD, 0.06, 0.50, 0.20), wide: cl(P.vtWide, 0, 1.5, 0), fork: cl(P.vtFork, 0, 0.40, 0.03),
           castor: !Math.round(+P.vtCastor || 0) };
};
// WS-240: the brakes' own words (* Planes, 7 Dec - every torque INFERRED until a maker's rating is sourced) and the control
// a brake comes with (drums: heel, discs: toe, the sailplane drum: the hand lever on the airbrake handle)
const BRAKE_TEXT = [null, 'about 120 N·m a wheel at the hub (estimated); cable or heel-operated drums, the J-3 / D.112 era',
  'about 250 N·m a wheel (estimated, Cleveland 30-9 class)', 'about 650 N·m a wheel (estimated, Beringer / Grove class)',
  'about 80 N·m (estimated, Tost class); pulled by the airbrake handle, both wheels together'];
const BRAKE_CTL_OF_HOLD = [0, 1, 0, 0, 2];
// A0 (7 Dec: "no control may sit on master doing nothing"): the two rows, their tiles and these texts show only once the
// physics carries the brake model (* Planes' WS-240 join + core: GEN_BRAKES gives each brake its control, sailplane.ctl);
// before that the core reads neither row, so neither is offered
const brakeModel = () => { let B = null; try { B = typeof GEN_BRAKES !== "undefined" ? GEN_BRAKES : null; } catch (e) {}
  if (!B && typeof window !== "undefined") B = window.GEN_BRAKES || null;
  return !!(B && B.sailplane && B.sailplane.ctl); };
const brakeCtlOf = P => (P.brkCtl != null ? Math.round(+P.brkCtl) : BRAKE_CTL_OF_HOLD[Math.round(+P.brkHold || 0)] || 0);
const WHEEL_ROWS = [
  ['whProfile', 'carcass', 0, 4, 1, ['standard', 'tundra balloon', 'slim', 'bicycle (light)', 'military lug (1940s)']],
  // G3852: the 'tread' row (ribbed / smooth / blocked) is gone - each carcass draws its own; whTread stays in DEF
  // and in every file as loaded (a hashed cage row); the tundra keeps a choice of its own (the user: "a Tundra tyre
  // with no pattern"), shown only on that carcass
  ['whSlick', 'tundra tread', 0, 2, 1, ['bush lugs', 'smooth', 'bevelled lugs'], { when: P => Math.round(+P.whProfile || 0) === 1 }],
  ['whBulge', 'sidewall bulge ×', 0.85, 1.40, 0.01, notCycle],
  ['whRibs', 'ribs', 1, 5, 1, notCycle],
  ['whRim', 'rim', 0, 4, 1, ['cast disc', 'spoked', 'lightened', 'steel disc + lock ring', 'pressed, round holes'], notCycle],
  ['whRimD', 'rim diameter (× the wheel\'s; 0 = the carcass\'s own)', 0, 0.85, 0.01, notCycle],   // CAR-1
  ['whWide', 'tyre width (× the carcass\'s; 0 = its own)', 0, 1.5, 0.01, notCycle],   // CAR-1
  ['whBolts', 'rim bolts', 3, 10, 1, notCycle],
  ['whCap', 'hub cap', 0, 2, 1, ['none', 'domed', 'flat'], notCycle],
  ['whValve', 'valve stem', 0, 1, 1, notCycle],
  ['whBrake', 'brake type', 0, 2, 1, ['disc', 'drum', 'car drum (inside the rim)'], notCycle],
  ['brkHold', 'brakes (hold, mass)', 0, 4, 1, ['as it was', 'heel drums', 'single-caliper discs', 'double-caliper discs', 'sailplane wheel drum'],
    // WS-240 (* Planes' texts, 7 Dec; A0's rule: a torque not sourced from a maker says it is estimated)
    { note: P => { const i = Math.round(+P.brkHold || 0); return i && brakeModel() ? BRAKE_TEXT[i] + ' - torque ratings estimated; a bigger wheel holds less per N·m of brake. ' +
        'A brake that asks more than the tyre’s grip locks the wheel: it slides and stops steering' : ''; } }],
  // WS-240 (the user via A0 + * Planes, 7 Dec: a pro brake model, a model per option): HOW the brakes are worked and WHAT
  // carries the force - shown once a brake is chosen (brkHold > 0), absent = toe brakes on hydraulic lines (no key, no saved
  // build moves). The join (* Planes, WS-240) writes spec.gear.brakeCtl ('heel' | 'hand') and spec.gear.brakeLine ('cable')
  // (absent, the control FOLLOWS the brakes chosen - drums are heel brakes, discs toe brakes - a display only, no key
  // written; the sailplane drum is on the airbrake handle whatever this says (GEN_BRAKES.sailplane.ctl), so no row there)
  ['brkCtl', 'brake control', 0, 2, 1, ['toe brakes (each main on its own)', 'heel brakes (each main on its own)', 'hand lever (both together, no differential)'],
    { when: P => brakeModel() && +P.brkHold > 0 && Math.round(+P.brkHold) !== 4, follow: () => brakeCtlOf((window.CAGE_UI && window.CAGE_UI.P) || {}),
      followTitle: 'follows the brakes chosen (drums: heel brakes, discs: toe brakes) - untick to choose' }],
  ['brkLine', 'brake line', 0, 1, 1, ['hydraulic', 'cable / mechanical (0.7 of the torque, a dead band, slower)'],
    { when: P => brakeModel() && +P.brkHold > 0, absent: 0 }],
  // CAR-3 (WHEEL-TEX): the tyres' and rims' own PBR maps - the tread, the sidewall's lettering, the wear and the dirt
  // (absent = the plain materials); the pattern (auto: a car all-season, an aeroplane ribbed) and the dirt. Not on the
  // bicycle wheel (wheelCycle draws its own)
  ['whTex', 'textured tyres and rims (PBR)', 0, 1, 1, { when: notCycle.when, absent: 0 }],
  ['whTexPat', 'tread pattern', 0, 3, 1, ['auto', 'vintage wavy ribs', 'modern all-season', 'aviation ribbed'], { when: P => notCycle.when(P) && +P.whTex === 1, absent: 0 }],
  ['whTexDirt', 'tyre and rim dirt', 0, 1, 0.01, { when: P => notCycle.when(P) && +P.whTex === 1, absent: 0.4 }],
  // CAR (12 Nov): THE CAR SWITCH and the car-only rows (absent = an aeroplane; nothing changes for one)
  ['isCar', 'this build is a car', 0, 1, 1, ['no (an aeroplane)', 'yes (a car)']],
  ['carDrive', 'driven wheels', 0, 1, 1, ['rear', 'all four (4WD)'], { when: P => +P.isCar }],
  // CAR-3: the rear station as a car's beam axle on leaf springs (absent = the leg as drawn)
  ['carBeamR', 'rear suspension', 0, 1, 1, ['the leg as drawn', 'beam axle on leaf springs'], { when: P => +P.isCar || +P.carBeamR, absent: 0 }],
  ['carChassisKg', 'chassis mass (frame, axles, transfer case) kg', 0, 600, 5, { when: P => +P.isCar }],
  ['archOn', 'wheel arches (cut in the body)', 0, 3, 1, ['none', 'rear', 'front', 'rear and front'], { when: P => +P.isCar || +P.archOn }],
  ['archGap', 'wheel arch clearance (m)', 0.01, 0.15, 0.005, { when: P => +P.archOn }],
  // CAR-3: the trailer's tail lamps on the rear corners (absent = none)
  ['carTail', 'tail lamps (stop, indicator, reverse) on the rear corners', 0, 1, 1, { when: P => +P.isCar || +P.carTail }],
  // CAR-3: mud guards (rounded 1940s / square military), their clearance over the tyres, the running board
  ['carFender', 'mud guards', 0, 2, 1, ['none', 'rounded (1940s)', 'square (military)'], { when: P => +P.isCar || +P.carFender, absent: 0 }],
  ['carFenderGap', 'mud guard clearance over the tyre (m)', 0.02, 0.25, 0.005, { when: P => +P.carFender > 0, absent: 0.07 }],
  ['carStep', 'running board (step) between the guards', 0, 1, 1, { when: P => +P.carFender > 0, absent: 0 }],
  ['carStepY', 'step height (up, m)', -0.10, 0.25, 0.005, { when: P => +P.carFender > 0, absent: 0 }],   // CAR-3 (13 Nov: "the step goes up 10 cm")
  // CAR-3: a pressed licence plate on the rear (its text spec.meta.plate; absent = none)
  ['carPlate', 'licence plate (rear)', 0, 1, 1, { when: P => +P.isCar || +P.carPlate, absent: 0 }],
  // CAR-3 TOW KIT (13 Nov): a sign on the windscreen's header, roof beacons, wipers on the windscreen and rear windows
  ['carTowSign', 'tow sign (over the windscreen)', 0, 1, 1, { when: P => +P.isCar || +P.carTowSign, absent: 0 }],
  ['carBeacon', 'roof beacons', 0, 1, 1, { when: P => +P.isCar || +P.carBeacon, absent: 0 }],
  ['carWipers', 'wipers (windscreen + rear windows)', 0, 1, 1, { when: P => +P.isCar || +P.carWipers, absent: 0 }],
  ['carTailAt', 'tail lamps\' face', 0, 1, 1, ['on the corner (45 degrees)', 'flat on the back'], { when: P => +P.carTail, absent: 0 }],
  // CAR-1: a spare wheel on the body's flank (absent = none)
  ['spareOn', 'spare wheel', 0, 1, 1, { when: P => +P.isCar || +P.spareOn }],
  ['spareZ', 'spare wheel station (m, the layers\' z)', -4, 4, 0.01, { when: P => +P.spareOn && +P.spareAt !== 1 }],
  // (13 Nov: the cage's +x is the PORT side (G209) - the labels read 'left' for -1 and put the van's spare on the
  // wrong door; the values are unchanged, only their names: -1 the right (starboard), 1 the left (port))
  ['spareSide', 'spare wheel side', -1, 1, 2, ['right', 'left'], { when: P => +P.spareOn }],
  ['spareY', 'spare wheel up / down (m)', -0.4, 0.4, 0.005, { when: P => +P.spareOn }],
  // CAR-3: the spare on the REAR WALL (a van's door), spareX across, spareK its size (absent = the flank, full size)
  ['spareAt', 'spare wheel mount', 0, 1, 1, ['the flank', 'the rear wall (door)'], { when: P => +P.spareOn, absent: 0 }],
  ['spareX', 'spare wheel across, from the centre (m; rear wall)', 0, 1.2, 0.005, { when: P => +P.spareOn && +P.spareAt === 1, absent: 0 }],
  ['spareK', 'spare wheel size (x the road wheels)', 0.6, 1.0, 0.01, { when: P => +P.spareOn, absent: 1 }],
  ['spareStrap', 'spare wheel strap (leather, buckled)', 0, 1, 1, { when: P => +P.spareOn, absent: 1 }],
  // CAR-4: the twin booms' wheels outboard of the booms (m; absent 0 = under the boom)
  ['twBoomOut', 'boom wheels outboard of the booms (m)', 0, 0.8, 0.005, { when: P => +P.boomTwin }],
  // LAZAIR (24 Nov, the user: "the tip wheels are an option with their own parameters"): A V HUNG DOWN (a single body's
  // tail canted below -20, the stab layer's) carries a wheel under each panel's tip - 1 as the tail wheel (a taildragger's
  // tail contact moves to the tips; its kind - steerable, lockable, fixed, skid - is the third wheel's own row), 2 extra
  // wheels (beside any gear: a tricycle's tail-strike wheels; castoring or fixed). Every row ABSENT AT ITS DEFAULT
  ['vtWheels', 'V tip wheels (the V hangs down)', 0, 2, 1, ['off', 'as the tail wheel', 'extra wheels'], { when: P => vDownOf(P), absent: 0 }],
  ['vtD', 'V tip wheel diameter (m)', 0.06, 0.50, 0.005, { when: P => vDownOf(P) && vtModeOf(P) > 0, absent: 0.20 }],
  ['vtWide', 'V tip tyre width (x the carcass\'s; 0 = its own)', 0, 1.5, 0.01, { when: P => vDownOf(P) && vtModeOf(P) > 0, absent: 0 }],
  ['vtFork', 'V tip fork: the hub below the tip, past the tyre (m)', 0, 0.40, 0.005, { when: P => vDownOf(P) && vtModeOf(P) > 0, absent: 0.03 }],
  ['vtCastor', 'V tip extra wheels', 0, 1, 1, ['castoring', 'fixed (straight ahead)'], { when: P => vDownOf(P) && vtModeOf(P) === 2, absent: 0 }],
  // LAZAIR-TWIN (24 Nov, the user: "an option for a stabilisation bar holding the fins together, say mid length? Should
  // avoid the yielding"): a tube across the V hung down, at its station along the panels (0 the root, 1 the tip); drawn by
  // the stab layer, flown by the frame (tail.vBar). ABSENT at its default (off)
  ['vtBar', 'V stabilisation bar (a tube across the panels)', 0, 1, 1, ['off', 'on'], { when: P => vDownOf(P) && vtModeOf(P) > 0, absent: 0 }],
  ['vtBarAt', 'V bar station along the panels (0 root, 1 tip)', 0.1, 0.9, 0.01, { when: P => vDownOf(P) && vtModeOf(P) > 0 && +P.vtBar, absent: 0.5 }],
  // CAR-3/4: the bumpers and the hitch (absent = none)
  ['bumpF', 'front bumper', 0, 1, 1, { when: P => +P.isCar || +P.bumpF }],
  ['bumpR', 'rear bumper', 0, 1, 1, { when: P => +P.isCar || +P.bumpR }],
  ['bumpY', 'bumper height over the body\'s bottom (m)', -0.4, 0.5, 0.005, { when: P => +P.bumpF || +P.bumpR }],
  ['bumpYF', 'front bumper height, its own (m)', -0.4, 0.6, 0.005, { when: P => +P.bumpF }],
  ['bumpGap', 'bumper off the face (m)', 0, 0.3, 0.005, { when: P => +P.bumpF || +P.bumpR }],
  ['bumpW', 'bumper span (x the body)', 0.4, 1.3, 0.01, { when: P => +P.bumpF || +P.bumpR }],
  ['bumpH', 'bumper blade height (m)', 0.06, 0.3, 0.005, { when: P => +P.bumpF || +P.bumpR }],
  ['bumpFin', 'bumper finish', 0, 1, 1, ['chrome', 'black'], { when: P => +P.bumpF || +P.bumpR }],
  ['bumpGuards', 'bumper overriders', 0, 1, 1, { when: P => +P.bumpF || +P.bumpR }],
  ['bumpStyle', 'bumper style', 0, 1, 1, ['blade', 'light tube'], { when: P => +P.bumpF || +P.bumpR }],
  ['hitchOn', 'tow hitch (rear)', 0, 1, 1, { when: P => +P.bumpR }],
  // CAR-4: the bulkhead's bas-relief on the OUTSIDE of the rear wall (absent = none)
  ['extRelief', 'rear wall bas-relief', 0, 4, 1, ['none', 'pressed beads', 'rolled', 'framed panel', 'rear doors (framed, split, hinged)']],
  ['extReliefH', 'rear relief depth (m)', 0.003, 0.03, 0.001, { when: P => +P.extRelief }],
  ['extDoorTop', 'rear doors: top edge up (m)', -0.2, 0.2, 0.005, { when: P => +P.extRelief === 4 }],
  ['extDoorOut', 'rear doors: outline outward (m)', -0.2, 0.2, 0.005, { when: P => +P.extRelief === 4 }],
];
// WS-236 (the user 6 Dec: "Third wheel diameter should be in third wheel section, and maybe other parameters relative to
// third wheel, including the type and the wheel geometry options"): THE THIRD WHEEL'S OWN WHEEL. Each shared wheel row
// above that shapes a wheel gets a twin `s2_<key>` for row 2 (the tail or nose wheel). ABSENT = it FOLLOWS the mains'
// row (a "follows" box, ticked), so a build that never set one is drawn and flown exactly as before; unticked it is the
// third wheel's own. gearLegP lays them over station 2's view (absent: the mains' key reads through). The look of the
// tyres (whTex, the tread pattern, the dirt) and the brake system (brkHold) stay one row for every wheel.
const THIRD_WHEEL_KEYS = ['whProfile', 'whSlick', 'whBulge', 'whRibs', 'whRim', 'whRimD', 'whWide', 'whBolts', 'whCap', 'whValve', 'whBrake'];
// what a shared row reads as when its own key is absent (the generator's own defaults, _gear_gen.js wheel())
const WHEEL_ABSENT = { whProfile: 0, whSlick: 0, whBulge: 1, whRibs: 3, whRim: 0, whRimD: 0, whWide: 0, whBolts: 6, whCap: 1, whValve: 1, whBrake: 0 };
const thirdOwn = (P, k) => (P && P['s2_' + k] != null ? P['s2_' + k] : P ? P[k] : null);
const thirdNotCycle = P => Math.round(+thirdOwn(P, 'whProfile') || 0) !== 3;
const THIRD_WHEEL_ROWS = WHEEL_ROWS.filter(r => THIRD_WHEEL_KEYS.indexOf(r[0]) >= 0).map(r => {
  const k = r[0], names = Array.isArray(r[5]) ? r[5] : null, o0 = (names ? r[6] : r[5]) || {};
  const when = k === 'whProfile' ? (P => +P.s2On > 0)
    : k === 'whSlick' ? (P => +P.s2On > 0 && Math.round(+thirdOwn(P, 'whProfile') || 0) === 1)
    : o0.when ? (P => +P.s2On > 0 && thirdNotCycle(P)) : (P => +P.s2On > 0);
  const opts = { when, follow: () => { const P = window.CAGE_UI && window.CAGE_UI.P; const v = P ? P[k] : null; return v != null ? +v : WHEEL_ABSENT[k]; },
                 followTitle: 'follows the main wheels’ row - untick to give the third wheel its own' };
  const row = ['s2_' + k, r[1], r[2], r[3], r[4]];
  if (names) row.push(names);
  row.push(opts);
  return row;
});

const PRESETS = {
  // stations sited on the REAL fuselage and tuned here until the CG
  // angle sat in its 15-18 window (it reads 15.7)
  taildragger: {
    s1On: 1, s1Z: 2.55, s1X: 0.86, s1Leg: 1, s1R: 0.22, s1Drop: 0.62,
    s1Brake: 1, s1Steer: 0, shockKind: 1, linkSwing: -42,
    s2On: 1, s2Z: -3.95, s2X: 0, s2Leg: 3, s2R: 0.10, s2Steer: 1,
    cgZ: 1.25, cgY: 0.05, propZ: 3.85,
  },
  // nose load reads 11.1% here, inside its 8-15 window
  tricycle: {
    s1On: 1, s1Z: 1.10, s1X: 0.90, s1Leg: 0, s1R: 0.20, s1Drop: 0.60,
    s1Brake: 1, s1Steer: 0,
    s2On: 1, s2Z: 3.70, s2X: 0, s2Leg: 2, s2R: 0.16, s2Drop: 0.60,
    s2Brake: 0, s2Steer: 1,
    cgZ: 1.45, cgY: 0.05, propZ: 3.95,
  },
  // a mixed pair, to keep the layers honestly independent: a blade on
  // the mains and a castoring oleo up front
  free: {
    s1On: 1, s1Z: 1.30, s1X: 0.86, s1Leg: 0, s1R: 0.20, s1Drop: 0.58,
    s2On: 1, s2Z: 3.60, s2X: 0, s2Leg: 2, s2R: 0.15, s2Drop: 0.58,
    s2Steer: 1, cgZ: 1.60, cgY: 0.05, propZ: 3.95,
  },
};
const gearDefaults = () => JSON.parse(JSON.stringify(DEF));

// A station's own view of P: the globals, with its leg options laid over.
// Takes P as an argument rather than closing over it — the one change from
// the bench's `legP`, because the cage editor's layer has a P of its own.
// G1441 (GARAGE-INSTANT): an OVERLAY on P, not a copy - the leg builders only read it (no key walked, none written:
// _gear_gen / _gear_kit / _hinge_gen / _rod_fit), so every read answers as the copy's did, and a read of a key the
// station does not override is a read of P itself (the post chain's recording view sees which keys the gear reads;
// a copy read every key, and the gear rebuilt on every drag tick whatever moved).
const gearLegP = (P, i) => {
  const o = Object.create(P);
  for (const k of LEG_KEYS) o[k] = P['s' + i + '_' + k];
  // WS-236: the third wheel's own wheel rows, where set (absent: the mains' row reads through the overlay)
  if (i === 2) for (const k of THIRD_WHEEL_KEYS) { const v = P['s2_' + k]; if (v != null) o[k] = v; }
  return o;
};

// The live station list, in the shape _gear_gen.js's leg builders expect.
const gearStations = P => {
  const out = [];
  // S1 (G451.1, playtest item 105): ONE GEAR KIND. Floats on = no wheel
  // stations — the wheels stayed drawn under a float build (the join had
  // already declared it a floatplane), an invalid configuration on the
  // screen. An amphibian's wheels will live in its floats, not here.
  if (+P.gearFloats) return out;
  for (let i = 1; i <= 2; i++) {
    if (!P['s' + i + 'On']) continue;
    // G188: row 2 IS the third wheel — its identity, not its lateral offset.
    // Every classifier used to read "single" off `x <= 0.01`, so a tailwheel
    // row carrying a 0.1 offset was a pair of mains to the gear layer AND to
    // the join, which averaged the mains' station with it (2.4 m off).
    out.push({ id: i, single: i === 2, z: P['s' + i + 'Z'], x: P['s' + i + 'X'],
               leg: Math.round(P['s' + i + 'Leg']), R: P['s' + i + 'R'],
               drop: P['s' + i + 'Drop'], brake: P['s' + i + 'Brake'],
               axZ: +P['s' + i + 'AxZ'] || 0,
               sink: Math.max(0, Math.min(0.7, +P['s' + i + 'Sink'] || 0)),   // MONOWHEEL: the sunk wheel's share in the body
               // NEW-SHAPES-1: where the legs root - 0 auto (a wing under the body takes them), 1 the fuselage
               root: Math.round(+P['s' + i + 'Root'] || 0),
               fair: Math.round(P['s' + i + 'Fair'] || 0),
               fairSkirt: +P['s' + i + 'FairSkirt'] || 0,
               fairTail: +P['s' + i + 'FairTail'] || 1,
               fairRake: +P['s' + i + 'FairRake'] || 0,
               fairW: +P['s' + i + 'FairW'] || 1,
               fairNose: +P['s' + i + 'FairNose'] || 1,   // SPAT-NOSE-DEPTH (15 Nov): absent 1
               fairH: +P['s' + i + 'FairH'] || 1,
               fairStyle: Math.round(+P['s' + i + 'FairStyle'] || 0),   // FAIR-FACET (16 Nov): absent 0
               fairKick: +P['s' + i + 'FairKick'] || 0,
               legFair: Math.round(P['s' + i + 'LegFair'] || 0),
               // LEG-FAIR-TO (15 Nov): the leg fairing runs down into the wheel pant (absent: stops above the wheel)
               legFairTo: Math.round(+P['s' + i + 'LegFairTo'] || 0),
               steer: Math.round(P['s' + i + 'Steer']), P: gearLegP(P, i) });
  }
  return out;
};

window.GEAR_PAGE = { DEF, LEG_ROWS, LEG_KEYS, LEGS, STEERS, TW_STEERS, WHEEL_ROWS, THIRD_WHEEL_ROWS, THIRD_WHEEL_KEYS,
                     BRAKE_TEXT, BRAKE_CTL_OF_HOLD, brakeCtlOf, brakeModel,
                     PRESETS, gearDefaults, gearLegP, gearStations, vDownOf, vTipOf };
})();
