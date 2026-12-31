// CAGE WING LAYER (G30, ROADMAP P2) — the GAME's wing on the cage.
//
// P2's ruling is "import from the game, and rework from there": the wing
// shape the game already flies (spec.wings -> genFrame spar stations ->
// genSkin loft, tips, ailerons, flaps, struts, pitot) is the starting
// geometry, IMPORTED VERBATIM — this layer runs the game's own generator
// chain (00_registry + 60..63, loaded as plain scripts, zero top-level
// name collisions, checked) and puts the WING SUBSET of its output on the
// live cage. No wing geometry is re-authored here; the rework happens in
// later chantiers, against this baseline, with the user (the G21§5 rule:
// shape is theirs).
//
// EXTRACTION IS BY BINDING, NOT BY BOX. The game fuses the wing covering
// into its whole-aeroplane `skin` group, but every skin vertex carries its
// node influences (wi/ww), and a wing vertex binds EXCLUSIVELY to spar
// nodes (wingSectionAt builds its weights from wF/wR alone). So: WNODES =
// the def's own spar-station node ids (parts.wf), a skin face is wing iff
// all its vertices bind only to WNODES, and the strut / pitot / aileron /
// flap groups come over wholesale (they are wing parts by construction).
//
// FRAMES. genSkin emits in the game's REST pose (genRestFrame — a
// taildragger sits tail-down). The layer recovers the body frame by
// sampling the same rest transform at basis points and inverting it, then
// maps body -> cage: game x is AFT, cage z is FORWARD, y shared, lateral
// swaps axis. The wing ANCHORS on the cage the way the fin anchors on the
// deck: root leading edge at the cabin-front station, root height on the
// live deck (high wing) or keel band (low wing), read through the gear
// module's airframe contract — then two trim sliders move it from there.
//
// STOL IS RESERVED BY CONSTRUCTION: the imported wing already carries the
// game's flap and aileron bands, hinge lines and spar stations — the P2
// reservation is inherited, not re-implemented.
//
// Load after _gear_gen (airframe contract) and the game core scripts;
// before _cage_ui. Chains PAGE.post.
'use strict';
(() => {

const PAGE = window.CAGE_PAGE || (window.CAGE_PAGE = {});
const GG = window.GEAR_GEN, CG2 = window.CAGE2;
if (typeof resolveSpec !== 'function' || typeof genFrame !== 'function' ||
    typeof genWing !== 'function') {
  console.error('cage wing layer: game core (60..63) not loaded');
  return;
}
// G3549 (the user, 27 Oct: "the global livery does not reach the second wing"): the second plane wears a COPY of its
// section's material (wingMat below); the garage's repaint swaps the materials the requests handed out and never saw
// the copy. Its hook hands the second wing the copy of the replacement (AEROSKIN's aeroPlaneRepaint, as the cowl's twins)
(PAGE.repaint = PAGE.repaint || []).push((swap, scene) => {
  const A = window.AEROSKIN;
  if (A && A.aeroPlaneRepaint) A.aeroPlaneRepaint(swap, scene);
});

// ---- parameters -----------------------------------------------------------
// THE GARAGE'S OWN SURFACE, complete (G31 — the first cut dropped chord
// tip, mid wing, the NACA knobs and the whole control-surfaces group):
// labels and ranges are the garage panel's verbatim (src/viewer/
// garage.js SECTIONS — Wings, Struts & fixation, Control surfaces); the
// NACA digits are two knobs to a builder (@camber/@thick) and one field
// to the generator, exactly as there; 'Chord tip' writes taper the way
// the garage's @chordTip does.
const TIP_KEYS = Object.keys(GEN_TIPS);
const FLAP_KEYS = Object.keys(GEN_FLAPS);
const SLAT_KEYS = Object.keys(GEN_SLATS);                 // G2820
// G189: the lamp bay's edges as loft stations — the join's cageWingCuts,
// the same arithmetic off the same declaration, so the drawn loft and the
// flown loft have the same rows (see the join's note)
const wingCutsOf0 = P => (typeof CAGE_JOIN_WING_CUTS === 'function')
  ? CAGE_JOIN_WING_CUTS(P)
  : (window.CAGE_JOIN_WING_CUTS ? window.CAGE_JOIN_WING_CUTS(P) : null);
// THE HUB (the rod rooted in the wing's centre section, rodHub): the rod's hump is shaped on the wing's own skin
// (hubHump) - across the centre (`centreRows` rows: one on the centreline) and out over the first bay, whose rows the loop
// cuts give (metres from the centreline, out to where the hump's bell has died). The join takes the same two (the flown
// loft has the drawn one's rows)
const hubOnP = P => !!P && +P.rodHub && Math.round(+P.boomStyle || 0) === 1 && !+P.boomTwin && +P.wingOn;
const HUB_CUTS = [0.30, 0.34, 0.38, 0.43, 0.49, 0.56, 0.64];
window.CAGE_HUB_ROWS = P => hubOnP(P) ? { centreRows: 25 } : {};
window.CAGE_HUB_CUTS = (P, base) => {
  if (!hubOnP(P)) return base;
  return (base || []).concat(HUB_CUTS.map(v => v * (+P.planeScale || 1))).sort((a, b) => a - b).map(v => +v.toFixed(4));
};
const wingCutsOf = P => window.CAGE_HUB_CUTS(P, wingCutsOf0(P));
PAGE.defaults = Object.assign({
  // G140: wgSweep is RETIRED — the planform is three stations now (root,
  // crank, tip), each with a chord and a fore/aft offset in metres. The
  // migrator (GEN_MIGRATORS[5]) lifts an old save's angle into the offsets.
  wingOn: 1, wgSpan: 10.0, wgChord: 1.60, wgChordTip: 1.60,
  wgTipX: 0, wgCrankChord: 1.60, wgCrankX: 0,
  wgPlan: 0, wgPlanAxis: 0.30,     // the elliptic planform (genPlanLaw): off = the straight stations
  // the wing radiators (off): a Spitfire's pair sits 0.75 m out, a third of the chord back
  radMode: 0, radX: 0.75, radAt: 0.35, radLen: 1.30, radW: 0.42, radH: 0.24, radFlap: 8, radOilK: 0.55,
  wgDihedral: 3.0, wgIncidence: 1.5, wgWashout: 1.5,
  wgCamber: 2, wgThick: 12,
  wgTip: Math.max(0, TIP_KEYS.indexOf('rounded')), wgPos: 0,
  // HULL-B26: the tip's own shape (60_gen_spec GEN_TIP_SHAPE) - its length and drop in tip chords, 0 = the kind's own;
  // its fullness over the wing's aerofoil, 1 = the aerofoil
  wgTipBow: 0, wgTipDroop: 0, wgTipFull: 1,
  // TIP-SKID (60_gen_spec GEN_TIP_SKID): the wingtip skid under any tip, and its shoe's depth under the skin (m)
  wgTipSkid: 0, wgTipSkidH: 0.10,
  wgCentre: 0, wgCentreW: 0, wgBrace: 0, wgCrankAt: 0, wgDihedralOut: 6,
  wgStruts: 2,                     // T2.3 (83): lift struts per side (2 = the V pair, 1 = a single front strut)
  wgBeam: 1,                       // T2.3 (48): the carry-through beam drawn in a cut centre section
  wgPanels: 3, wgDx: 0, wgDy: 0,
  // G185: a PARASOL wing's cabane height above the deck (wgPos 3)
  wgParaH: 0.45,
  // G86/G87: the lift strut's two trim offsets, in METRES off the site the
  // structure picks (see the strut block below). Zero is the frame's own
  // answer, so a build that never touches them is the one physics asked for.
  wgStrutZ: 0, wgStrutX: 0,
  // PILLAR-ANCHORS (2026-11-02): THE ANCHORS STAND ON THE PILLARS - the lift strut's foot, the float struts' roots,
  // the boarding step and its kin, the door handle by its latch (tools/_pillar_site.js). 1 for EVERY build, saved
  // ones included (the user's call, 3 Nov through A0: "ALL saved builds with doors get pilSnap 1"); absent from
  // spec.cage at 1 (CAGE_DEFAULT_ABSENT: a saved build keeps every key it had), 0 written only when a builder
  // turns it off. It moves drawings only: the frame already roots these loads on the pillars' rings
  pilSnap: 1,
  wgStrutPil: 0,                   // P4: the lift strut's pillar - 0 auto (the frame's own ring), 1 A, 2 B, 3 C, 4 the axle, 5 along the cabin
  wgStrutSta: 0.5,                 // WS-610a: the foot's station along the passenger section (B pillar 0 .. C pillar 1), with stop 5
  // STRUT-OPTIONS (2026-11-10): the lift strut's section (0 profiled = every build before, 1 round tube) and its
  // jury strut (0 none, 1 up to the wing's spar - the J-3 / PA-18's, 2 aft to the cabin - the Ruckus's). Both at 0
  // are absent from every key (GEN_CAGE_ROW_NEUTRAL) and from the spec (bracing.section / .jury, 60_gen_spec)
  wgStrutSec: 0, wgJury: 0,
  wgFillet: 0,                     // WING-FILLET (FUSELAGE-DRAG builds 10-12): the wing root's fillet radius, root chords at the trailing edge; 0 none = every build before (absent at 0)
  wgFlapType: Math.max(0, FLAP_KEYS.indexOf('none')),
  wgFlapSpan: 0.50, wgFlapChord: 0.20,
  // G185: ailerons are a switch per plane (a biplane's upper plane may carry
  // none); off writes an aileron span of 0 to the spec
  wgAilOn: 1, wgAilSpan: 0.38, wgAilChord: 0.22,
  wgCons: 0,
  // G2820: THE STOL WING - every device off (60_gen_spec GEN_SLATS /
  // GEN_STOL). wgSlat indexes Object.keys(GEN_SLATS); the spans are
  // fractions of the semispan measured in from the tip.
  // G2827: one table (60_gen_spec GEN_STOL_ROW_OFF), the value every fingerprint treats as absent
  ...GEN_STOL_ROW_OFF,
  // G185: THE SECOND PLANE — the full key set of the first (port the full
  // surface: never a subset), its own position band, cabane height, nudge
  // and stagger (metres its leading edge sits AFT of the first plane's,
  // the trunk's fore/aft sign). Off by default: a monoplane.
  w2On: 0, w2Pos: 2, w2ParaH: 0.45, w2Stagger: 0.35, w2Dy: 0,
  w2Span: 10.0, w2Chord: 1.60, w2ChordTip: 1.60, w2TipX: 0,
  w2Plan: 0, w2PlanAxis: 0.30,
  w2CrankAt: 0, w2CrankChord: 1.60, w2CrankX: 0, w2DihedralOut: 6,
  w2Dihedral: 3.0, w2Incidence: 1.5, w2Washout: 1.5, w2Camber: 2, w2Thick: 12,
  w2Tip: Math.max(0, TIP_KEYS.indexOf('rounded')), w2Centre: 0, w2Panels: 3,
  w2Cons: 0,
  w2FlapType: Math.max(0, FLAP_KEYS.indexOf('none')),
  w2FlapSpan: 0.50, w2FlapChord: 0.20,
  w2AilOn: 1, w2AilSpan: 0.38, w2AilChord: 0.22,
}, PAGE.defaults || {});

// ---- panel ----------------------------------------------------------------
const on = { when: P => +P.wingOn };
// G1283 (CONFIGURATIONS §9, RULING 3): A ROW THE RESOLVER MOVED SAYS SO. The
// span and the tip chord are clamped against the CHORD (GEN_WING_ENVELOPE:
// span / chord, tip / root), so no fixed slider range is honest at every
// chord - wgChordTip 0.55 on a 2.10 root flew 0.945 m, in silence. The row
// reads back the wing this layer's own resolve drew (CAGE_WING.flown, the
// flown wing) and names the rule when it is not the row. (P, plane): the
// second plane's copies are called through w2Row's key map with plane 1.
const flownOf = (P, plane) => {
  const W = window.CAGE_WING, f = W && W.flown && W.flown[plane || 0];
  // only a read-back of THESE rows: a resolve that threw leaves the last one
  return f && f.of.span === +P.wgSpan && f.of.chord === +P.wgChord &&
         f.of.tip === +P.wgChordTip ? f : null;
};
// (G3503: the envelope the drawn span is held by - its `big` one past span[1], the core's genWingEnv rule)
const envFor = (E, span) => (E && E.big && +span > E.span[1]) ? Object.assign({}, E, E.big) : E;
// the second plane holds to its own floor (GEN_WING_ENVELOPE.second, NEW-SHAPES-1), as clampWing does: its notes say so
const ENVW = (P, plane) => {
  let E = envFor(typeof GEN_WING_ENVELOPE !== 'undefined' ? GEN_WING_ENVELOPE : null, P && (plane ? P.w2Span : P.wgSpan));
  // (a slender wing's taper floor, the core's genTaperLo: the notes say the floor this wing is held to)
  if (E && P && typeof genTaperLo === 'function') {
    const lo = genTaperLo(E, +(plane ? P.w2Span : P.wgSpan), +(plane ? P.w2Chord : P.wgChord));
    if (lo !== E.taper[0]) E = Object.assign({}, E, { taper: [lo, E.taper[1]] });
  }
  if (!E || !plane || !E.second) return E;
  return Object.assign({}, E, { chord: [E.second.chord, E.chord[1]], span: [E.second.span, E.span[1]],
                                spanPerChord: [E.second.spanPerChord, E.spanPerChord[1]] });
};
// G3050: and since the rows are WRITTEN BACK to the flown wing (the coerce
// below), a row the resolver held says where and why until it is moved again
// (HELD: what was asked, what was written). (P, plane) as the notes above.
const WHY = {
  wgSpan: E => `the span is held to ${E.span[0]}–${E.span[1]} m and ${E.spanPerChord[0]}–${E.spanPerChord[1]} × the root chord`,
  wgChordTip: E => `the tip is held to ${E.taper[0]}–${E.taper[1]} × the root chord`,
  wgTipX: () => 'the tip offset is held to tan 30° of the semispan',
  wgCrankX: () => 'the crank offset is held to tan 30° of the semispan',
  wgCrankAt: () => 'a crank inboard of 15 % of the semispan is no crank',
  wgCentreW: () => 'the narrowest centre section is 0.20 m',
  wgFlapSpan: () => 'the flap ends 4 % of the semispan short of the aileron',
  wgDx: E => `the leading edge is held ${E.xLE[0]}–${E.xLE[1]} m aft of the firewall (the flown envelope)`,
};
const heldNote = k0 => (P, plane) => {
  const k = plane ? 'w2' + k0.slice(2) : k0, h = HELD[k], E = ENVW(P, plane);
  if (!h || +P[k0] !== h.wrote || !E) return '';
  const f2 = v => (Math.round(v * 1000) / 1000).toString();
  return `held at ${f2(h.wrote)} (asked ${f2(h.asked)}) — ` + (WHY[k0] ? WHY[k0](E) : 'the flown envelope');
};
const spanNote = (P, plane) => {
  const f = flownOf(P, plane), E = ENVW(P, plane);
  if (!f || !E || !(Math.abs(f.span - f.of.span) > 0.005)) return heldNote('wgSpan')(P, plane);
  return `flies ${f.span.toFixed(2)} m — the span is held to ` +
         `${E.spanPerChord[0]}–${E.spanPerChord[1]} × the root chord`;
};
const tipNote = (P, plane) => {
  const f = flownOf(P, plane), E = ENVW(P, plane);
  if (!f || !E) return heldNote('wgChordTip')(P, plane);
  const tip = f.chord * f.taper;
  if (!(Math.abs(tip - f.of.tip) > 0.005)) return heldNote('wgChordTip')(P, plane);
  return `flies ${tip.toFixed(2)} m — the tip is held to ` +
         `${E.taper[0]}–${E.taper[1]} × the root chord`;
};
// HULL-B26: the tip-shape rows: live on a tip with a bow (not square, winglet, endplate, nor the elliptic planform)
const tipBowed = P => +P.wingOn && !+P.wgPlan && ((GEN_TIPS[TIP_KEYS[Math.round(+P.wgTip)]] || {}).bow || 0) > 0;
const tipShapeNote = key => P => {
  const K = GEN_TIPS[TIP_KEYS[Math.round(+P.wgTip)]] || {}, bow = +P.wgTipBow > 0 ? +P.wgTipBow : K.bow || 0;
  if (key === 'bow') return +P.wgTipBow > 0 ? '' : 'the tip\'s own: ' + (K.bow || 0).toFixed(2);
  const d = +P.wgTipDroop > 0 ? +P.wgTipDroop : K.droop || 0, mx = typeof genTipBend === 'function' ? genTipBend(bow, 99).drop : 0.59 * bow;
  return (+P.wgTipDroop > 0 ? '' : 'the tip\'s own: ' + d.toFixed(2) + '; ') + (d > mx + 1e-3 ? 'held at ' + mx.toFixed(2) + ' - ' : '')
    + 'a tip ' + bow.toFixed(2) + ' long drops at most ' + mx.toFixed(2);
};
// (HULL-B26: the same record the join flies - _cage_join.js cageJoinSpec)
// STRUT-OPTIONS (2026-11-10): the strut rows as the wing's own preview spec states them (only when off their default:
// this spec is built fresh, never merged)
const cageStrutOpts = P => ({
  ...(Math.round(+P.wgStrutSec || 0) === 1 ? { section: 'tube' } : {}),
  ...(Math.round(+P.wgJury || 0) > 0 ? { jury: [null, 'wing', 'cabin'][Math.round(+P.wgJury)] } : {}),
  ...(strutAxleOf(P) ? { strutAxle: 1 } : {}),   // WS-129: the drawn struts stand where the flown ones do
});
// STRUT-AXLE / WS-129: THE ONE RULE for "the lift struts' feet on the main axles" - the strut pillar's fifth stop (or the
// old 'strut foot' row a build was saved with), on lift struts, with the mains' cross axle (the centre rod: the gear is
// then a fixed truss with the wing). The join flies it, this layer's preview frame draws it, the page pre-builds the
// gear for it (the drawn foot stands on the axle the gear layer draws)
function strutAxleOf(P) {
  if (!P || !+P.wingOn || Math.round(+P.wgBrace || 0) || +P.w2On) return false;
  if (!(+P.s1On && Math.round(+P.s1Leg) === 1 && +P.s1_linkAxle)) return false;
  const pick = Math.round(+P.wgStrutPil || 0);
  return pick === 4 || (pick === 0 && !!+P.wgStrutAxle);   // (the old row: while the pillar is on auto; a picked pillar wins)
}
if (typeof window !== 'undefined') window.CAGE_STRUT_AXLE_OF = strutAxleOf;
const tipShapeOf = P => (+P.wgTipBow > 0 || +P.wgTipDroop > 0 || +P.wgTipFull > 1)
  ? { tipShape: { bow: +P.wgTipBow > 0 ? +P.wgTipBow : null, droop: +P.wgTipDroop > 0 ? +P.wgTipDroop : null,
                  full: +P.wgTipFull > 1 ? +P.wgTipFull : null } } : {};
// (TIP-SKID: the same key the join flies - _cage_join.js cageJoinSpec; absent when off)
const tipSkidOf = P => +P.wgTipSkid ? { tipSkid: +P.wgTipSkidH > 0 ? +P.wgTipSkidH : 0.10 } : {};
// QOL 6 / WS-082 (the user, 2 Dec: the end plates "look really bad ... almost a bug"): THE END PLATE AS THE WING'S OWN
// PROFILE - the tip's aerofoil, oversized, flattened top / bottom, its overhang fore and aft and its height on rows; the
// key `tipPlate` on the first plane only when the endplate tip is fitted and the profile is picked (absent: the flat plate)
const tipIsPlate = P => +P.wingOn && !+P.wgPlan && TIP_KEYS[Math.round(+P.wgTip)] === 'endplate';
const tipPlateOf = P => tipIsPlate(P) && Math.round(+P.wgPlateProf || 0) === 1
  ? { tipPlate: { k: +P.wgPlateK > 0 ? +P.wgPlateK : 1.15, top: +P.wgPlateTop || 0, bot: +P.wgPlateBot || 0,
                  fore: P.wgPlateFore != null ? +P.wgPlateFore : 0.05, aft: P.wgPlateAft != null ? +P.wgPlateAft : 0.05,
                  h: +P.wgPlateH > 0 ? +P.wgPlateH : 1 } } : {};
if (typeof window !== 'undefined') window.CAGE_TIP_PLATE_OF = tipPlateOf;
// (AIRBRAKES, GEN_RULES.airbrake: the same key the join flies - _cage_join.js cageJoinSpec; absent when off)
const airbrakeOf = P => +P.wgBrake ? { airbrake: { z0: P.wgBrakeAt != null ? +P.wgBrakeAt : 0.30,
  z1: (P.wgBrakeAt != null ? +P.wgBrakeAt : 0.30) + (P.wgBrakeLen != null ? +P.wgBrakeLen : 0.16),
  h: P.wgBrakeH != null ? +P.wgBrakeH : 0.20 } } : {};
if (typeof window !== 'undefined') window.CAGE_AIRBRAKE_OF = airbrakeOf;
const WING_ITEMS = [
  ['wingOn',   'wings',          0, 1, 1],
  // G185: 'parasol' — on cabane struts above the deck, lift struts to the
  // lower longeron (a Pietenpol); its height is wgParaH
  ['wgPos',    'position',       0, 3, 1,
   ['high wing', 'mid wing', 'low wing', 'parasol'], on],
  // G1283: span and chord reach GEN_WING_ENVELOPE's own bounds (GATE DESIGN
  // holds them equal) - the 2026-09-04 sailplane opening (0.80 m, 18 m) had
  // reached the clamp and the class seed (15 x 1.00) but not these rows
  // G3503 (DC3-BUILD): to the widened envelope's 30 m and 5 m (a full-size DC-3)
  // DC3-EDITABLE: to its ~40 m class's 40 m and 6 m (the user, 7 Nov: "allowing us to build wider planes")
  ['wgSpan',   'span',           6.5, 40, 0.1, { ...on, dim: 'm', note: spanNote }],
  ['wgChord',  'root chord',     0.80, 6.00, 0.05, { ...on, dim: 'm' }],
  ['wgChordTip', 'tip chord',    0.30, 6.00, 0.01, { when: P => +P.wingOn && !+P.wgPlan, dim: 'm', note: tipNote }],   // (the LS4: 0.36 m - 0.55 was the floor)
  // THE ELLIPTIC PLANFORM (the user, 27 Oct, the Spitfire: "a truly elliptic wing"): the chord follows one
  // ellipse over the whole semispan from the root chord on the centreline, the line at `straight line at` of
  // the chord runs straight (swept by `tip aft`); the tip chord, the crank and the tip type stand down
  ['wgPlan',   'planform',       0, 1, 1, ['straight stations', 'elliptic'], on],
  ['wgPlanAxis', 'straight line at (chord)', 0.10, 0.50, 0.01, { when: P => +P.wingOn && +P.wgPlan === 1 }],
  ['wgTip',    'tips',           0, TIP_KEYS.length - 1, 1,
   TIP_KEYS.map(k => GEN_TIPS[k].name), { when: P => +P.wingOn && !+P.wgPlan }],
  // HULL-B26 (the user, 5 Nov: "it should be a setting of the wingtip itself, and how far it is allowed to drop, within
  // reason"): ON ANY TIP WITH A BOW (rounded, clipped, Hoerner, drooped...) - its length, how far its end drops (the tip
  // bends as one piece; a tip drops at most ~0.59 of its own length, so a deep drop wants a long tip) and how full its
  // section is (a buoyant tip: the boat's wing-tip floats, Undercarriage > Hull > tip floats 'buoyant tips')
  ['wgTipBow',   'tip length (tip chords, 0 = its own)', 0, 0.8, 0.01, { when: tipBowed, note: tipShapeNote('bow') }],
  ['wgTipDroop', 'tip drop (tip chords, 0 = its own)', 0, 0.45, 0.01, { when: tipBowed, note: tipShapeNote('droop') }],
  ['wgTipFull',  'tip fullness (x the aerofoil)', 1, 2.6, 0.05, { when: tipBowed }],
  // TIP-SKID (the user, 11 Nov: "do the skid under any tip type"): a hoop of tube under the tip joint, ON ANY TIP - the
  // wing that goes down at rest on a single main wheel slides on it (the tail skid's law) instead of scraping
  // QOL 6 / WS-082: the endplate's shape - the flat plate (absent, as before) or the wing's own profile, and its rows
  ['wgPlateProf', 'end plate', 0, 1, 1, ['flat plate', 'the wing’s profile'], { when: tipIsPlate, absent: 0 }],
  ['wgPlateK',    'end plate oversize', 1.0, 1.5, 0.01, { when: P => tipIsPlate(P) && +P.wgPlateProf, absent: 1.15 }],
  ['wgPlateH',    'end plate height ×', 0.6, 4.0, 0.01, { when: P => tipIsPlate(P) && +P.wgPlateProf, absent: 1 }],
  ['wgPlateTop',  'end plate top flattened', 0, 1, 0.01, { when: P => tipIsPlate(P) && +P.wgPlateProf, absent: 0 }],
  ['wgPlateBot',  'end plate bottom flattened', 0, 1, 0.01, { when: P => tipIsPlate(P) && +P.wgPlateProf, absent: 0 }],
  ['wgPlateFore', 'end plate overhang fore (chords)', 0, 0.5, 0.01, { when: P => tipIsPlate(P) && +P.wgPlateProf, absent: 0.05 }],
  ['wgPlateAft',  'end plate overhang aft (chords)', 0, 0.5, 0.01, { when: P => tipIsPlate(P) && +P.wgPlateProf, absent: 0.05 }],
  ['wgTipSkid',  'wingtip skid', 0, 1, 1, ['none', 'skid'], { when: P => +P.wingOn }],
  ['wgTipSkidH', 'skid depth under the skin', 0.02, 0.30, 0.005, { when: P => +P.wingOn && +P.wgTipSkid, dim: 'm' }],
  // AIRBRAKES (the user, 15 Nov, the LS4: "We can model airbrakes, along with their dashboard control"): a sailplane's
  // Schempp-Hirth plates, a box each side behind the spar - where they start along the semispan, how long they run,
  // how high the plate rises (of the local chord); the blue handle in the cockpit, the 7 (in) and 8 (out) keys
  ['wgBrake',    'airbrakes', 0, 1, 1, ['none', 'plates (Schempp-Hirth)'], { when: P => +P.wingOn, absent: 0 }],
  ['wgBrakeAt',  'airbrakes start (of the semispan)', 0.12, 0.80, 0.01, { when: P => +P.wingOn && +P.wgBrake, absent: 0.30 }],
  ['wgBrakeLen', 'airbrakes length (of the semispan)', 0.04, 0.35, 0.01, { when: P => +P.wingOn && +P.wgBrake, absent: 0.16 }],
  ['wgBrakeH',   'airbrake plate height (of the chord)', 0.05, 0.35, 0.01, { when: P => +P.wingOn && +P.wgBrake, absent: 0.20 }],
  ['wgCrankAt', 'crank at',      0, 0.85, 0.05, { when: P => +P.wingOn && !+P.wgPlan, note: heldNote('wgCrankAt') }],
  // G140: the crank SECTION — its own chord and fore/aft seat, the same
  // two numbers the root and tip carry. On a strutted wing the crank is
  // where the strut lands (the frame's ruling), so this trio IS the
  // C172's wing: constant chord to the strut, taper and offset outboard.
  // G3579 (DC3-2): to the big envelope's 5 m (the DC-3's constant-chord centre section, 4.63 m); a small wing is held at 2.10 as before
  ['wgCrankChord', 'crank chord', 0.55, 6.00, 0.05,
   { when: P => +P.wingOn && +P.wgCrankAt > 0, dim: 'm' }],
  ['wgCrankX', 'crank aft',      -0.8, 1.5, 0.05,
   { when: P => +P.wingOn && +P.wgCrankAt > 0, dim: 'm', note: heldNote('wgCrankX') }],
  ['wgDihedralOut', 'dih. outer', 0, 20, 0.5,
   { when: P => +P.wingOn && +P.wgCrankAt > 0 }],
  // G140: sweep retired — the TIP's fore/aft seat is the honest knob (the
  // old angle was tan(this / exposed semispan))
  // G3579 (DC3-2): aft to 4 m (the DC-3's swept LE: the tip 3.2 m behind the root; the flown reach is tan 30 deg of the semispan)
  ['wgTipX',   'tip aft',        -1.5, 4.0, 0.05, { ...on, dim: 'm', note: heldNote('wgTipX') }],
  ['wgDihedral', 'dihedral',     0, 6, 0.5, on],
  ['wgIncidence', 'incidence',   -1, 4, 0.1, on],
  ['wgWashout', 'washout',       0, 4, 0.1, on],
  ['wgCamber', 'camber',         0, 6, 1, on],
  ['wgThick',  'thickness',      9, 18, 1, on],
  // G185: 'cutout' — the trailing edge cut back over the cockpit
  // G274 (the user's centre-section paragraph): ONE row for every wing
  // position (the ruling: merge), eight constructions — the four G185 ones
  // keep their indices, then the fore-half cut, the upper skin glazed, the
  // upper skin left to the fuselage (a low or mid wing through the body),
  // and the section removed (two half-wings on a bare carry-through, drawn
  // as a longeron and flown as such); and the section's WIDTH, metres,
  // 0 = the cabin's own width at the spar station
  ['wgCentre', 'centre section', 0, 7, 1,
   ['plain', 'glass', 'open (upper only)', 'aft half cut', 'fore half cut',
    'top half glass', 'top half fuselage', 'removed'],
   { when: P => +P.wingOn }],
  ['wgCentreW', 'centre section width (0 = cabin)', 0, 3.0, 0.05,
   { ...on, dim: 'm', note: heldNote('wgCentreW') }],
  // T2.3 (48): the carry-through BEAM in a cut centre section — optional
  // (default on), a real box or tube in bare metal (the finish tab repaints)
  ['wgBeam', 'carry-through beam', 0, 1, 1,
   { when: P => +P.wingOn && [3, 4, 7].includes(Math.round(P.wgCentre)) }],
  ['wgPanels', 'spar stations',  2, 5, 1, on],
  // THE WING'S OWN CONSTRUCTION (G110): 0 follows the aeroplane's `intCons`,
  // 1..4 pin what THIS surface is built from — the structure grammar and the
  // livery's auto-finish bottom-out both read it (carbon wings on a wooden
  // fuselage is these two rows). AND THE STRUCTURE IS THE MATERIAL'S
  // (G116 mass + price, G117 stiffness + damping — "WYSIWYG is the rule"):
  // the join writes `wing.material` and the lattice builds the wing's
  // members from it, weight, cost, flex and all. See genLattice's note.
  // G213: the WING'S vocabulary — carbon / steel tube / fabric on wood /
  // aluminium (never plywood: a wooden wing is fabric-covered, the ply is the
  // leading-edge D-box only); 'as the aeroplane' is fabric on a wood or tube
  // fuselage, alloy on alloy, carbon on carbon (GEN_SURF_DEFAULT)
  ['wgCons', 'construction', 0, 8, 1,
   ['as the aeroplane', 'carbon', 'steel tube', 'fabric on wood', 'aluminium', 'aluminium tube', 'glassfibre', 'fabric on aluminium spar',
    'foot-launch D-tube'],
   on],
  // G3503 (DC3-BUILD): aft to 6 m (negative is aft) - a full-size DC-3's wing stands
  // ~4 m behind its cockpit ring; the flown envelope's xLE window still holds it (DC3-EDITABLE: to 9 m, the big box's 12 m LE)
  // SPIT-FORE (the user, 1 Dec): forward to 3.0 m - the envelope's leading edge 2.5 m ahead of the firewall (GEN_WING_ENVELOPE
  // FIREWALL-REACH) is reached from a wing drawn on a long cabin; the window (wingDxWindow) holds the rest and says so
  ['wgDx',     'fore / aft',       -9.0, 3.0, 0.05, { ...on, note: heldNote('wgDx') }],
  ['wgDy',     'up / down',         -1.0, 1.0, 0.02, on],
  ['wgParaH',  'height (cabane)',    0.25, 1.20, 0.01,
   { when: P => +P.wingOn && Math.round(P.wgPos) === 3, dim: 'm' }],
  ['struts & fixation', [
    // G185: a biplane has no fuselage lift-strut fan (the truss braces it),
    // so the row steps aside when the second plane is on
    ['wgBrace', 'fixation',      0, 1, 1, ['lift struts', 'cantilever'],
     { when: P => +P.wingOn && !+P.w2On }],
    // G86/G87, user: "sliders ... to control the exact placement fore/aft
    // and lateral", then "constrained to the wing chord ... excluding the
    // leading edge and the control surface ... the fore/aft position of both
    // ends need to be similar". Both are METRES off the site the structure
    // picks, and both are bounded so the drawn fittings stay on the beams
    // they stand for:
    //   fore/aft  moves the foot AND both wing fittings together, so the
    //             strut stays straight. Its usable range is the wing's own
    //             structural chord and is CLAMPED per build — the range here
    //             is the widest chord's, and a narrow wing stops sooner and
    //             says so in the status line.
    //   lateral   moves only the foot, as ARC LENGTH around the section
    //             (never an angle: see _strut_gen.js).
    // T2.3 (83): the V pair or a single front strut (the truss is unchanged)
    ['wgStruts', 'struts per side', 1, 2, 1,
     { when: P => +P.wingOn && !Math.round(P.wgBrace) }],
    ['wgStrutZ', 'fore / aft', -0.20, 0.20, 0.01,
     { when: P => +P.wingOn && !Math.round(P.wgBrace), dim: 'm' }],
    ['wgStrutX', 'in / out (foot)',   -0.25, 0.35, 0.01,
     { when: P => +P.wingOn && !Math.round(P.wgBrace), dim: 'm' }],
    // PILLAR-ANCHORS: the anchors on the pillars (the strut's foot, the float struts, the step, the handle)
    ['pilSnap', 'anchors', 0, 1, 1, ['as placed', 'on the pillars']],
    // P4 (the user, 3 Nov): the lift strut's pillar, picked - the frame follows (bracing.strutAt)
    // WS-129 (the user, 30 Nov, the Mini-Max: "this should be another pillar anchor option, not a separate option"):
    // the fifth stop stands the strut's foot on the MAIN GEAR's axle, outboard of the wheel (STRUT-AXLE, strutAxleOf);
    // offered with the mains' cross axle, else it reads as auto
    ['wgStrutPil', 'strut pillar', 0, 5, 1, ['auto (the frame\'s)', 'A post', 'B pillar', 'C pillar', 'on the main gear (outboard of the wheel)', 'along the cabin (its own fitting)'],
     { when: P => +P.wingOn && !Math.round(P.wgBrace) && Math.round(+P.pilSnap) === 1 }],
    // WS-610a (24 Dec, the user on the Twin Otter: "more freedom for the foot placement? Or ability to anchor to every
    // passenger section intermediate pillar?"): the sixth stop's slider - the foot's station from the B pillar (0) to the
    // C pillar (1). It snaps lightly (5 cm) to every mid pillar and to the main gear's station, and the foot stands on a
    // fitting of its own there (bracing.strutFoot + strutFit: a node on the lower longeron, its frame stub, 0.45 kg a
    // side); the row's line says what it stands on ('mid pillar 2', 'the main gear frame', 'its own frame')
    ['wgStrutSta', 'foot station', 0, 1, 0.005,
     { when: P => +P.wingOn && !Math.round(P.wgBrace) && Math.round(+P.pilSnap) === 1 && Math.round(+P.wgStrutPil) === 5 }],
    // STRUT-OPTIONS (2026-11-10, the user: "we have by default these profile struts. I would like an option so that
    // these are simply tubes ... from the middle of the truss, you got another half one going back towards the
    // cabin ... maybe all of these could be options of the struts"). The section is the drawing AND the drag (a round
    // tube ~11x a streamline strut's on the same frontal, 62_gen_aero genStrutOptCdA); the jury strut is a member of
    // the truss (61_gen_frame), drawn, weighed and billed its drag
    ['wgStrutSec', 'strut section', 0, 1, 1, ['profiled', 'round tube'],
     { when: P => +P.wingOn && !Math.round(P.wgBrace) }],
    ['wgJury', 'jury strut', 0, 2, 1, ['none', 'up to the wing', 'back to the cabin'],
     { when: P => +P.wingOn && !Math.round(P.wgBrace) }],
    // STRUT-AXLE (24 Nov; the user, the Minimax 1100R: "I'd need strut connecting to the main wheels center (only
    // available with the center rod option, so essentially fixed landing gear)"): the lift struts' feet on the MAIN AXLE,
    // outboard of the wheel (a mid-wing Mini-MAX's extended axle - flyminimax.com, its brake kit: "use extended axles when
    // the landing gear has a strut on the outside of the gear"). Offered with the mains' cross axle (the centre rod): the
    // gear is then a fixed truss with the wing. Absent at 0: the fuselage ring, as every build before it
    // (WS-129: the choice moved to the strut pillar's fifth stop; this row is HIDDEN in the parts table - carried for the
    // builds saved with it, which keep their feet on the axles while the pillar is on auto)
    ['wgStrutAxle', 'strut foot', 0, 1, 1, ['on the fuselage', 'on the main axle (outboard of the wheel)'],
     { when: P => +P.wingOn && !Math.round(P.wgBrace) && +P.s1On && Math.round(+P.s1Leg) === 1 && +P.s1_linkAxle, absent: 0 }],
    // FUSELAGE-DRAG builds 10 and 12 (2026-11-22, the user: "size the junction rows to the aeroplane"; "we need something
    // WYSIWYG"): the root's fillet, DRAWN (wfDraw: a ball of this radius rolled along the root between the body and
    // the wing as they stand) and billed by the same radius (62_gen_aero: the junction's interference drag is the
    // root's own, a full fillet leaves GEN_DRAG.junct.fillet of it)
    ['wgFillet', 'root fillet radius (root chords, at the trailing edge; 0 = none)', 0, 0.2, 0.005, { when: P => +P.wingOn, absent: 0 }],
  ], on],
  ['control surfaces', [
    ['wgFlapType', 'flaps',      0, FLAP_KEYS.length - 1, 1,
     FLAP_KEYS.map(k => GEN_FLAPS[k].name)],
    ['wgFlapSpan', 'flap span',  0.10, 0.60, 0.02,
     { when: P => FLAP_KEYS[Math.round(P.wgFlapType)] !== 'none', note: heldNote('wgFlapSpan') }],
    ['wgFlapChord', 'flap chord', 0.10, 0.40, 0.01,
     { when: P => FLAP_KEYS[Math.round(P.wgFlapType)] !== 'none' }],
    ['wgAilOn', 'ailerons', 0, 1, 1],
    ['wgAilSpan', 'ail. span',   0.15, 0.55, 0.01, { when: P => +P.wgAilOn }],
    ['wgAilChord', 'ail. chord', 0.10, 0.35, 0.01, { when: P => +P.wgAilOn }],
    // WS-904: THE AILERONS' TRAVEL, up and down apart. Ticked = absent = measured on this aeroplane (64_gen_build
    // genControlTravel: the roll rate it needs against its own roll damping); untick to set it by hand
    // (spec.controls.aileron.travelUp / travelDn). The solver has one aileron input for both wings: for now the roll
    // uses the average of the two (the drawing shows each). REGISTERED ONLY under ?travel=real, as the rudder's
    ...(((typeof window !== 'undefined' && window.FLYDIY_TRAVEL === 'real') || (typeof location !== 'undefined' && /[?&]travel=real(&|$)/.test(location.search || ''))) ? [
    ['wgAilUp', 'aileron travel up (deg)', 2, 45, 0.5, { when: P => +P.wgAilOn, follow: () => (typeof window !== 'undefined' && typeof window.FLYDIY_TRAVEL_AUTO === 'function' ? window.FLYDIY_TRAVEL_AUTO('aUp') : null),
     followTitle: 'auto - measured on this aeroplane: the travel for a brisk roll at take-off speed. For now the roll uses the average of up and down; untick to set it by hand' }],
    ['wgAilDn', 'aileron travel down (deg)', 2, 45, 0.5, { when: P => +P.wgAilOn, follow: () => (typeof window !== 'undefined' && typeof window.FLYDIY_TRAVEL_AUTO === 'function' ? window.FLYDIY_TRAVEL_AUTO('aDn') : null),
     followTitle: 'auto - measured on this aeroplane: the travel for a brisk roll at take-off speed. For now the roll uses the average of up and down; untick to set it by hand' }]] : []),
    // G2820: drooping ailerons ride the flap lever (only with a flap);
    // Fowler area growth only means something on a Fowler
    // G2823: an index into GEN_STOL.droopSteps (none / 10 / 20 deg), its tiles in the slot
    ['wgDroop', 'aileron droop', 0, 2, 1, ['none', '10 deg with flaps', '20 deg with flaps'],
     { when: P => +P.wgAilOn && FLAP_KEYS[Math.round(P.wgFlapType)] !== 'none' }],
    ['wgFowlerGrow', 'Fowler area growth', 0, 1, 1,
     { when: P => FLAP_KEYS[Math.round(P.wgFlapType)] === 'fowler' }],
  ], 'open', on],
  // G2820: THE STOL WING - the leading edge and the spanwise devices
  ['STOL devices', [
    ['wgSlat', 'leading edge', 0, SLAT_KEYS.length - 1, 1, SLAT_KEYS.map(k => GEN_SLATS[k].name)],
    ['wgSlatSpan', 'slat span', 0.30, 1.00, 0.05, { when: P => Math.round(P.wgSlat) > 0 }],
    ['wgVG', 'vortex generators', 0, 1, 1],
    ['wgFence', 'wing fences', 0, 2, 1, ['none', 'one a side', 'two a side']],
    ['wgCuff', 'LE cuff', 0, 1, 1],
    ['wgCuffSpan', 'cuff span', 0.20, 0.60, 0.05, { when: P => +P.wgCuff }],
  ], 'open', on],
  // THE WING RADIATORS (the user, 27 Oct, the Spitfire: "separate cooling devices, placed at the bottom of the
  // wings"): a ducted radiator under each wing (a Mk IX's pair), or one radiator under the starboard wing and a
  // smaller oil cooler under the port (a Mk I - V's). Each is a rounded duct lofted on the wing's own lower skin:
  // an open inlet with its lip and the matrix behind it, the body deepest a third of the way back, the exit
  // flap at the back. Its cost is the liquid engine's cooling drag (GEN_DRAG.kCool) - drawn here, billed once.
  ['radiators', [
    ['radMode', 'wing radiators', 0, 2, 1, ['none', 'a pair', 'starboard + oil cooler']],
    ['radX',    'out from the centreline', 0.30, 3.00, 0.01, { when: P => +P.radMode > 0, dim: 'm' }],
    ['radAt',   'inlet station (chord)',   0.00, 0.70, 0.01, { when: P => +P.radMode > 0 }],
    ['radLen',  'length',                  0.30, 2.50, 0.01, { when: P => +P.radMode > 0, dim: 'm' }],
    ['radW',    'width',                   0.10, 0.90, 0.01, { when: P => +P.radMode > 0, dim: 'm' }],
    ['radH',    'depth under the skin',    0.05, 0.60, 0.005, { when: P => +P.radMode > 0, dim: 'm' }],
    ['radFlap', 'exit flap',               0, 30, 1, { when: P => +P.radMode > 0, dim: 'deg' }],
    ['radOilK', 'oil cooler size',         0.30, 1.00, 0.01, { when: P => +P.radMode === 2 }],
  ], on],
];
// G185: THE SECOND PLANE'S ROWS, GENERATED from the first's — the same
// labels, ranges and steps, the keys re-prefixed, every `when` ANDed with
// the second-plane switch. A row added to the first plane lands on both.
// Dropped: the master switch, the fuselage-strut rows and the fore/aft
// nudge (the second plane's fore/aft IS its stagger); added: its position
// band, its cabane height, its stagger and its aileron switch.
// (biplane audit, 2026-09-21: wgDy dropped too — the second plane's
// `up / down` is the explicit row below, in the spec's own metres; the
// generated twin was a second row of the same key that moved nothing)
const W2_DROP = new Set(['wingOn', 'wgPos', 'wgBrace', 'wgStruts', 'wgStrutZ', 'wgStrutX', 'pilSnap', 'wgStrutPil', 'wgStrutSta', 'wgStrutSec', 'wgJury', 'wgStrutAxle', 'wgFillet',   // T2.3: the strut count is the fuselage fan's
                         'wgDx', 'wgDy', 'wgParaH',
                         'wgTipBow', 'wgTipDroop', 'wgTipFull', 'wgTipSkid', 'wgTipSkidH',
                         'wgPlateProf', 'wgPlateK', 'wgPlateH', 'wgPlateTop', 'wgPlateBot', 'wgPlateFore', 'wgPlateAft',   // (QOL 6: the first plane's)
                         'wgBrake', 'wgBrakeAt', 'wgBrakeLen', 'wgBrakeH',   // (AIRBRAKES: the first plane's) TIP-SKID too; HULL-B26: the tip's own shape is the first plane's (cageJoinPlane2 writes none)
                         // G2820: the STOL devices are the first plane's in the
                         // editor (the spec and the physics take them per plane)
                         'wgSlat', 'wgSlatSpan', 'wgVG', 'wgFence', 'wgCuff', 'wgCuffSpan',
                         'wgDroop', 'wgFowlerGrow',
                         // the wing radiators are the lower wing's, one set (the first plane's rows)
                         'radMode', 'radX', 'radAt', 'radLen', 'radW', 'radH', 'radFlap', 'radOilK']);
const w2Key = k => 'w2' + k.slice(2);
const W2_LO = { w2Span: 2.0, w2Chord: 0.40, w2ChordTip: 0.30 };
const w2On = P => +P.wingOn && +P.w2On;
// the first plane's `when`s read wg* keys; the second plane's rows answer
// with their own values under those names
const w2View = P => new Proxy(P, {
  get: (t, k) => (typeof k === 'string' && /^wg[A-Z]/.test(k)) ? t[w2Key(k)] : t[k] });
const w2When = f => P => w2On(P) && (!f || f(w2View(P)));
const w2Row = it => {
  if (Array.isArray(it[1])) {                 // a nested group
    const last = it[it.length - 1];
    const opts = (last && typeof last === 'object' && !Array.isArray(last)) ? last : null;
    const rows = it[1].map(w2Row).filter(Boolean);
    return rows.length ? [it[0], rows, ...(it.includes('open') ? ['open'] : []),
                          Object.assign({}, opts || {}, { when: w2When(opts && opts.when) })] : null;
  }
  if (W2_DROP.has(it[0])) return null;
  const out = it.slice();
  out[0] = w2Key(it[0]);
  // NEW-SHAPES-1: the second plane's size rows reach its own floor (GEN_WING_ENVELOPE.second)
  if (W2_LO[out[0]] != null) out[2] = W2_LO[out[0]];
  const last = out[out.length - 1];
  const opts = (last && typeof last === 'object' && !Array.isArray(last)) ? last : null;
  const o2 = Object.assign({}, opts || {}, { when: w2When(opts && opts.when) });
  // G1283: a note reads the first plane's keys and plane 0's flown wing;
  // the copy reads its own, through the same key map
  if (opts && opts.note) o2.note = P => opts.note(w2View(P), 1);
  if (opts) out[out.length - 1] = o2; else out.push(o2);
  return out;
};
// THE SECOND PLANE'S POSITION (biplane audit, 2026-09-21): the four bands
// ('high wing' is the fourth stop — a second plane on the roof over a low
// first, the cabin biplane; saved builds keep 0..2 meaning what they did),
// and the PAIR RULE the spec clamps by (genPlanePair: the two planes stand
// in different bands, upper = high/parasol, lower = low/mid) is applied to
// the row itself before every build (PAGE.coerce, below), so the row never
// says 'mid wing' over an aeroplane the spec built as a parasol.
const W2_POS_KEYS = ['parasol', 'mid', 'low', 'high'];
const W2_ITEMS = [
  ['w2On', 'second wing', 0, 1, 1, on],
  ['w2Pos', 'position', 0, 3, 1, ['parasol', 'mid wing', 'low wing', 'high wing'], { when: w2On }],
  ['w2ParaH', 'height (cabane)', 0.25, 1.20, 0.01,
   { when: P => w2On(P) && Math.round(P.w2Pos) === 0, dim: 'm' }],
  ['w2Stagger', 'fore / aft (stagger)', -2.50, 2.50, 0.02, { when: w2On, dim: 'm' }],
  // the spec's own place.dy (metres, clamped -1.0..1.5 in clampWing since NEW-SHAPES-1 -
  // the row stops where the physics stops)
  ['w2Dy', 'up / down', -1.00, 1.50, 0.01, { when: w2On, dim: 'm' }],
  ...WING_ITEMS.map(w2Row).filter(Boolean),
];
// the pair rule on the rows: what the spec would coerce, written back so the
// row, the drawing and the flown aeroplane say the same band
const W0_POS_KEYS = ['high', 'mid', 'low', 'parasol'];
(PAGE.coerce = PAGE.coerce || []).push(P => {
  if (!+P.wingOn || !+P.w2On || typeof genPlanePair !== 'function') return false;
  const p0 = W0_POS_KEYS[Math.round(P.wgPos)] || 'high';
  const p1 = W2_POS_KEYS[Math.round(P.w2Pos)] || 'low';
  const want = genPlanePair(p0, p1);
  if (want === p1) return false;
  P.w2Pos = W2_POS_KEYS.indexOf(want);
  return true;
});
// G3050 (CONFIGURATIONS §9, RULING 3; the user's WYSIWYG, 8 Oct): THE ROW IS
// THE WING THAT FLIES. G1283 made the clamped rows SAY so (a note); the row
// still read 0.55 over a 0.945 m tip, 6.5 over an 8.40 m span, a crank at 10 %
// that is no crank. Every wing row is now written back to what the resolver
// makes of it - the same resolveSpec(wingGSpec(P)) the layer draws from, so the
// drawing, the flown wing and the row are one number - and the fore / aft row
// to the station window the layer draws inside (wingDxWindow, written back by
// the layer from the build's own cage spec). Nothing flies
// or draws differently for a row already inside its clamp: only a row the
// resolver had overruled moves, to the value it already flew. Bit-identical
// writes: a row is written only when it differs from the flown value by more
// than 1e-9 (a tip of chord x taper re-divides to its taper within an ulp).
// HELD remembers what was asked, so the row's note can say why it stopped
// (until the row is moved again).
const HELD = {};
const HELD_EPS = 1e-9;
// [row key (plane 0), what the resolved plane says, when the row is live]
// - the second plane's rows are the same list through w2Key
const ROWBACK = [
  ['wgChord', w => w.chord],
  ['wgSpan', w => w.span],
  ['wgChordTip', w => w.chord * w.taper],
  ['wgTipX', w => w.tipX],
  ['wgPlanAxis', w => w.planAxis, P => +P.wgPlan === 1],
  ['wgCrankAt', w => w.crankAt, P => +P.wgCrankAt > 0],
  ['wgCrankChord', w => w.crankChord, P => +P.wgCrankAt > 0],
  ['wgCrankX', w => w.crankX, P => +P.wgCrankAt > 0],
  ['wgDihedralOut', w => w.dihedralOut, P => +P.wgCrankAt > 0],
  ['wgDihedral', w => w.dihedral],
  ['wgIncidence', w => w.incidence],
  ['wgWashout', w => w.washout],
  ['wgCamber', w => Math.floor(w.naca / 1000)],
  ['wgThick', w => w.naca % 100],
  ['wgPanels', w => w.panels],
  ['wgCentreW', w => w.centreW, P => +P.wgCentreW > 0],
  ['wgAilSpan', (w, c) => c.aileron.span, P => +P.wgAilOn && +P.wgAilSpan > 0],
  ['wgAilChord', (w, c) => c.aileron.chord, P => +P.wgAilOn],
  ['wgFlapSpan', (w, c) => c.flap.span, P => FLAP_KEYS[Math.round(P.wgFlapType)] !== 'none'],
  ['wgFlapChord', (w, c) => c.flap.chord, P => FLAP_KEYS[Math.round(P.wgFlapType)] !== 'none'],
];
// the cabane height rides the position: plane 0's parasol is stop 3, plane 1's stop 0
const PARA_LIVE = [P => Math.round(P.wgPos) === 3, P => Math.round(P.w2Pos) === 0];
let RB_KEY = null;
// OPEN-ORDER (10 Dec): the key holds the tip rows AS ASKED too. wingGSpec already clamps the taper, so the Cub's saved 1.75 m tip on
// its 1.70 m chord had the key of the 1.70 the last build was written back to: opened over itself the row stayed at 1.75,
// opened after another aeroplane it was held at 1.70
const rbKey = P => JSON.stringify([wingGSpec(P), +P.wgChordTip, +P.w2On ? +P.w2ChordTip : 0]);
function wingRowsFlown(P) {
  // what the resolver makes of every live wing row: [[key, value], ...]
  const out = [];
  const R = resolveSpec(wingGSpec(P)).spec;
  const planes = [[R.wings[0], R.controls, k => k, P]];
  if (+P.w2On && R.wings[1]) planes.push([R.wings[1], R.wings[1].controls, w2Key, w2View(P)]);
  planes.forEach(([w, c, key, V], k) => {
    for (const [k0, get, live] of ROWBACK) {
      if (live && !live(V)) continue;
      if (/^wgAil|^wgFlap/.test(k0) && !c) continue;
      const v = get(w, c);
      if (typeof v === 'number' && isFinite(v)) out.push([key(k0), v]);
    }
    if (PARA_LIVE[k](P) && typeof w.cabaneH === 'number') out.push([key('wgParaH'), w.cabaneH]);
    if (k === 1 && typeof w.stagger === 'number') out.push(['w2Stagger', w.stagger]);
  });
  return out;
}
(PAGE.coerce = PAGE.coerce || []).push(P => {
  for (const k in HELD) if (P[k] !== HELD[k].wrote) delete HELD[k];
  if (!+P.wingOn) return false;
  let ch = false;
  const put = (k, v, why) => {
    if (!(Math.abs(+P[k] - v) > HELD_EPS)) return;
    HELD[k] = { asked: +P[k], wrote: v, why };
    P[k] = v; ch = true;
  };
  // the planform and the controls: one resolve per change of the wing rows
  const key = rbKey(P);
  if (key !== RB_KEY) {
    for (const [k, v] of wingRowsFlown(P)) put(k, v);
    RB_KEY = ch ? rbKey(P) : key;
  }
  // (the fore / aft row is written back by the layer itself, off the cage
  // spec the build already made - wingDxWindow in PAGE.post; a cageSpec here
  // would cost 0.7 ms a build)
  return ch;
});
const host6 = (PAGE.groupsOverride || []).find(g => g[0] === '6 · wings');
if (host6) host6[1].push(...WING_ITEMS, ['second wing', W2_ITEMS, { when: P => +P.wingOn }]);
else (PAGE.groupsOverride || (PAGE.groups = PAGE.groups || []))
  .push(['6 · wings', WING_ITEMS.concat([['second wing', W2_ITEMS, { when: P => +P.wingOn }]])]);

// ---- materials ------------------------------------------------------------
// EVERY PART ITS OWN COLOUR (user, G31/G32): the MAIN wing skin wears the
// fuselage's own grey (SEC.body), and the regions that are their own
// ideas wear their own — tips, centre section, ailerons, flaps, struts,
// pitot. The glass centre takes the glazing treatment (translucent,
// never occluding), riding the view panel's glass alpha.
const D2 = THREE.DoubleSide;
const mk = (c, met, rgh) => new THREE.MeshStandardMaterial({ userData: { progOwner: 'aircraft / wing / part colour fallback' },
  color: c, metalness: met, roughness: rgh, side: D2 });
const COLS = {
  // THE CHECK IS DONE (G62.3). G38 put the WAISTBAND'S OWN PINK (#cc12a8) on
  // the wing so wing-vs-body shading could be compared on one colour, and left
  // a note to revert to the body grey when it was over. It was not reverted,
  // and it cost a diagnosis: an 8.4 m magenta wing sitting a metre under the
  // environment probe tinted the WHOLE SHED through scene.environment. Back to
  // SEC.body, which is what the paragraph above says the main skin wears.
  main:  0x8b95a2,
  tip:   0xa85fb0,
  centre: 0x3f8fc0,
  ailR: 0xcc7a1f, ailL: 0xcc7a1f,
  flapR: 0x4f9e4f, flapL: 0x4f9e4f,
  liftstrut: 0x8fa3b8,
  pitot: 0x7d8792,
  glassC: 0x9fc6e0,
};
const MAT = {
  main:  mk(COLS.main, 0.05, 0.55),
  tip:   mk(COLS.tip, 0.05, 0.55),
  centre: mk(COLS.centre, 0.05, 0.55),
  ailR:  mk(COLS.ailR, 0.05, 0.55),
  ailL:  mk(COLS.ailL, 0.05, 0.55),
  flapR: mk(COLS.flapR, 0.05, 0.55),
  flapL: mk(COLS.flapL, 0.05, 0.55),
  liftstrut: mk(COLS.liftstrut, 0.45, 0.35),
  pitot: mk(COLS.pitot, 0.45, 0.42),
};
const glassMat = () => {
  const a = (window.CAGE_VIEW && window.CAGE_VIEW.glassA != null)
    ? window.CAGE_VIEW.glassA : 0.35;
  return new THREE.MeshStandardMaterial({ userData: { progOwner: 'aircraft / wing / glass centre fallback' },
    color: COLS.glassC, metalness: 0.05, roughness: 0.15, side: D2,
    transparent: true, opacity: a, depthWrite: false });
};
// AEROSKIN ON THE WING (G68.1). The same factory the fuselage uses, so the
// wing cannot drift from the body it is bolted to — which is the whole point
// of there being one factory. It takes the CONSTRUCTION's own finish and its
// structure grammar, with `wing: 1` switching the grammar's members from a
// metric pitch to the wing's real ribs and spars: a rib is an integer station
// and a spar is an integer rail, and the field carries both.
//
// Falls back to the bench's own flat palette when AEROSKIN is not loaded, so
// a standalone _cage*.html page with no src/viewer on it still builds.
// which LIVERY SECTION each wing class draws as (AEROSKIN's AERO_SEC): the
// skin and centre are the wing, the tips and each control-surface pair are
// their own overridable rows, and every one of them FOLLOWS the wing (which
// follows the fuselage) until the builder says otherwise. G31's diagnostic
// tints (purple tip, orange ailerons) do NOT ride into the material view any
// more — that was the G70-owed leak, and the per-part rows are its answer.
const CLSEC = { main: 'wingSkin', centre: 'wingSkin', tip: 'wingTip', stol: 'wingStol',
                ailR: 'wingAil', ailL: 'wingAil',
                flapR: 'wingFlap', flapL: 'wingFlap' };
// G185: the second plane's classes map to its own livery sections
const CLSEC2 = { main: 'wingSkin2', centre: 'wingSkin2', tip: 'wingTip2',
                 ailR: 'wingAil2', ailL: 'wingAil2',
                 flapR: 'wingFlap2', flapL: 'wingFlap2' };
function wingMat(cl, plane) {
  const A = (typeof window !== 'undefined' && window.AEROSKIN) || null;
  const P0 = (window.CAGE_UI && window.CAGE_UI.P) || {};
  const on = document.getElementById('mat');
  if (!A || !on || on.value !== 'material') return MAT[cl] || MAT.main;
  // the part's own construction wins over the aeroplane's (wgCons, G110);
  // the ailerons and flaps take the wing's because this one function
  // dresses every class
  // G213: the wing's own tokens in the row's order, and 'as the aeroplane'
  // through GEN_SURF_DEFAULT (fabric on a wood or tube fuselage)
  const CONS4 = ['carbon', 'steel', 'fabric', 'alloy', 'aluFabric', 'glass', 'fabricAlu', 'dtube'];   // G466: the fifth stop; G2047 the sixth; the D-tube the eighth
  const FUS4 = ['carbon', 'tubeFabric', 'wood', 'alloy', 'aluTube', 'glass', 'softShell'];
  const SD = (typeof GEN_SURF_DEFAULT !== 'undefined' && GEN_SURF_DEFAULT) ||
    { tubeFabric: 'fabric', wood: 'fabric', alloy: 'alloy', carbon: 'carbon', aluTube: 'aluFabric', glass: 'glass', softShell: 'aluFabric' };
  const kc = Math.round((plane ? P0.w2Cons : P0.wgCons) || 0);
  const cons = kc > 0 ? CONS4[kc - 1]
    : SD[FUS4[Math.max(0, Math.min(6, Math.round(P0.intCons || 0)))]] ||
      'fabric';
  // the editor's per-part livery, when its UI is on the page; the direct
  // factory call below stays as the standalone bench's path
  // WING-STRUCTURE (the user 9 Nov: "the transparent setting in the editor also turns on wing transparency"): under
  // SEE INSIDE the covering takes the x-ray's alpha as the fuselage's does (_cage_ui.js xrayA), and the wing's structure
  // stands in it (wing_struct.js). The capture never flies it: the join pins `see inside` off (VIEW_STATE)
  const V = window.CAGE_VIEW, xa = (V && V.xray) ? (V.xrayA != null ? V.xrayA : 0.12) : 1;
  if (window.CAGE_SECMAT) {
    const m = window.CAGE_SECMAT((plane ? CLSEC2 : CLSEC)[cl] || (plane ? 'wingSkin2' : 'wingSkin'), {
      cons, struct: 1, wing: 1,
      surf: 1, fieldM: 1,        // the wing's field is ALREADY in metres
      side: THREE.DoubleSide, opacity: xa });
    if (!m) return null;
    if (!plane) return m;
    // THE SECOND PLANE'S MATERIAL IS ITS OWN OBJECT. AEROSKIN pools on LOOK,
    // and a second plane dressed like the first would come back as the very
    // same material — the join would then bucket both skins together and
    // the game bind them as one (measured: the second skin bound nothing).
    // A clone shares the shader and carries the plane on its userData, which
    // is what the join's bucket key and the game's binding read.
    // G3549: AEROSKIN keeps the copy's source, so the garage's repaint can follow it (the hook below)
    return A.aeroPlaneClone ? A.aeroPlaneClone(m, 2)
      : Object.assign(m.clone(), { userData: Object.assign({}, m.userData, { aeroPlane: 2 }) });
  }
  return A.aeroMaterial(THREE, {
    finish: A.aeroFinishFor('body', cons),
    grm: cons, struct: 1, wing: 1,
    surf: 1, fieldM: 1,          // the wing's field is ALREADY in metres
    side: THREE.DoubleSide, opacity: xa,
  });
}

const wireMats = {};
const wireMat = nm => wireMats[nm] ||
  (wireMats[nm] = new THREE.LineBasicMaterial({ userData: { progOwner: 'editor / wing / part wireframe' }, color: COLS[nm] || 0x8b95a2 }));

// ---- helpers --------------------------------------------------------------
// invert the game's rest transform: sample it at basis points, solve the
// affine back to the body frame (exact — the transform is affine)
function bodyFrameOf(def) {
  const to = genRestFrame(def).to;
  const o = to([0, 0, 0]);
  const c = [to([1, 0, 0]), to([0, 1, 0]), to([0, 0, 1])]
    .map(p => [p[0] - o[0], p[1] - o[1], p[2] - o[2]]);
  // 3x3 inverse (columns c[0..2])
  const m = [c[0][0], c[1][0], c[2][0],
             c[0][1], c[1][1], c[2][1],
             c[0][2], c[1][2], c[2][2]];
  const det = m[0]*(m[4]*m[8]-m[5]*m[7]) - m[1]*(m[3]*m[8]-m[5]*m[6])
            + m[2]*(m[3]*m[7]-m[4]*m[6]);
  const iv = [
    (m[4]*m[8]-m[5]*m[7])/det, (m[2]*m[7]-m[1]*m[8])/det, (m[1]*m[5]-m[2]*m[4])/det,
    (m[5]*m[6]-m[3]*m[8])/det, (m[0]*m[8]-m[2]*m[6])/det, (m[2]*m[3]-m[0]*m[5])/det,
    (m[3]*m[7]-m[4]*m[6])/det, (m[1]*m[6]-m[0]*m[7])/det, (m[0]*m[4]-m[1]*m[3])/det,
  ];
  return p => {
    const d = [p[0] - o[0], p[1] - o[1], p[2] - o[2]];
    return [iv[0]*d[0] + iv[1]*d[1] + iv[2]*d[2],
            iv[3]*d[0] + iv[4]*d[1] + iv[5]*d[2],
            iv[6]*d[0] + iv[7]*d[1] + iv[8]*d[2]];
  };
}

// a group subset -> THREE geometries by CLASS, keeping primitives whose
// verts pass `keep`. genMesh emits every quad as the tri pair
// [a,b,c],[a,c,d] — detected here so the wireframe draws QUAD edges (the
// page's own ruling: the wireframe shows topology, not triangulation)
// and the classifier sees whole primitives.
// `field(i)` -> the four numbers of THE SURFACE FIELD (G66) for source
// vertex i, or null. The wing's is built in wingField() below; everything
// else passes nothing and takes the shader's triplanar branch.
// G2829 (the user 27 Oct: "the stuff at the wing end ... looks odd"): `smooth` names the classes that are ONE
// surface split for paint (the wing's main panel, centre, tips, STOL devices). Their normals are accumulated over all
// of them at once, per source vertex, so the row where a tip meets the panel shades as the one skin it is - each
// class computing its own (computeVertexNormals) drew a crease at every class boundary. The skin's deliberate hard
// edges stay hard: those rows are emitted twice in genWing, so they never share a source vertex. Other classes (the
// caps, the lamp bay) keep their own normals.
// `ribSplit` (WS-061, the control surfaces): a face standing across the span (a side cap: its normal within ~30 deg of
// the lateral axis, the WING-ROOT-NORMALS test) takes its OWN vertices, so the cap shades flat and the skin's normals
// keep no share of it - one shared corner averaged the skin's normal with the cap's and the side read dark and smeared
function pickParts(g, keep, toCage, classOf, field, smooth, ribSplit) {
  const nv = g.nv, ok = new Uint8Array(nv);
  for (let i = 0; i < nv; i++) ok[i] = keep(i) ? 1 : 0;
  const out = {};                     // class -> {map,pos,idx,wpos,eseen}
  const bucket = cl => out[cl] || (out[cl] = {
    cl,                               // G214: the field may depend on the class
    map: new Int32Array(nv).fill(-1), mapR: ribSplit ? new Int32Array(nv).fill(-1) : null, pos: [], idx: [],
    wpos: [], eseen: new Set(), fld: field ? [] : null });
  const raw = i => [g.pos[i*3], g.pos[i*3+1], g.pos[i*3+2]];
  const vtx = (B2, i, rib) => {
    const M = rib && B2.mapR ? B2.mapR : B2.map;
    if (M[i] < 0) {
      const p = toCage(raw(i));
      M[i] = B2.pos.length / 3;
      B2.pos.push(p[0], p[1], p[2]);
      if (B2.src) B2.src.push(i);
      if (B2.fld) {
        const a = field(i, B2.cl) || [0, 0, 0, 0];
        B2.fld.push(a[0], a[1], a[2], a[3]);
      }
    }
    return M[i];
  };
  const edge = (B2, a, b) => {
    const key = a < b ? a + '_' + b : b + '_' + a;
    if (B2.eseen.has(key)) return;
    B2.eseen.add(key);
    const A = toCage(raw(a)), C = toCage(raw(b));
    B2.wpos.push(A[0], A[1], A[2], C[0], C[1], C[2]);
  };
  const idxA = g.idx;
  const faces = [];
  for (let t = 0; t < idxA.length; ) {
    const a = idxA[t], b = idxA[t+1], c = idxA[t+2];
    // the quad pair: [a,b,c] followed by [a,c,d]
    const isQuad = t + 5 < idxA.length &&
      idxA[t+3] === a && idxA[t+4] === c;
    const vs = isQuad ? [a, b, c, idxA[t+5]] : [a, b, c];
    t += isQuad ? 6 : 3;
    if (vs.some(i => !ok[i])) continue;
    const cen = [0, 0, 0];
    for (const i of vs) {
      const p = raw(i);
      cen[0] += p[0] / vs.length; cen[1] += p[1] / vs.length;
      cen[2] += p[2] / vs.length;
    }
    let rib = false;
    if (ribSplit) {
      const A = toCage(raw(vs[0])), Bq = toCage(raw(vs[1])), Cq = toCage(raw(vs[2]));
      const ux = Bq[0] - A[0], uy = Bq[1] - A[1], uz = Bq[2] - A[2], wx = Cq[0] - A[0], wy = Cq[1] - A[1], wz = Cq[2] - A[2];
      const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      rib = Math.abs(nx) > 0.85 * Math.hypot(nx, ny, nz);
    }
    faces.push({ vs, isQuad, cl: classOf ? classOf(cen, vs) : 'x', rib });
  }
  // the shared normals (cage space: toCage is a rigid map), area-weighted, one per source vertex
  const NRM = smooth ? new Float32Array(nv * 3) : null;
  // WING-ROOT-NORMALS (the user, 5 Nov: a black shadow from where the wing meets its centre, over the wing, worse at low
  // angles, on all planes): the root rib is a closed wall in the 'centre' class and shares its row with the skin, so its
  // spanwise normal went into the skin's: the root row's normals lay on their side, and the bay's interpolation carried
  // that across the wing. A rib in the main panel or the centre gives the skin no normal; its own row keeps one (NRM2)
  // only where no skin face touches it.
  const NRM2 = smooth ? new Float32Array(nv * 3) : null;
  if (NRM) {
    const P3 = new Map(), at = i => P3.get(i) || (P3.set(i, toCage(raw(i))), P3.get(i));
    const addTri = (i, j, k, ribOk) => {
      const A = at(i), Bq = at(j), Cq = at(k);
      const ux = Bq[0] - A[0], uy = Bq[1] - A[1], uz = Bq[2] - A[2], wx = Cq[0] - A[0], wy = Cq[1] - A[1], wz = Cq[2] - A[2];
      const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      const rib = ribOk && Math.abs(nx) > 0.85 * Math.hypot(nx, ny, nz);
      const T = rib ? NRM2 : NRM;
      for (const q of [i, j, k]) { T[q * 3] += nx; T[q * 3 + 1] += ny; T[q * 3 + 2] += nz; }
    };
    for (const f of faces) if (smooth.has(f.cl)) {
      const v = f.vs, ribOk = f.cl === 'main' || f.cl === 'centre';
      addTri(v[0], v[1], v[2], ribOk); if (f.isQuad) addTri(v[0], v[2], v[3], ribOk);
    }
  }
  for (const f of faces) {
    const vs = f.vs, isQuad = f.isQuad;
    const B2 = bucket(f.cl);
    if (NRM && smooth.has(f.cl) && !B2.src) B2.src = [];
    const rb = f.rib;
    if (isQuad) {
      const q = vs.map(i => vtx(B2, i, rb));
      B2.idx.push(q[0], q[1], q[2], q[0], q[2], q[3]);
    } else B2.idx.push(vtx(B2, vs[0], rb), vtx(B2, vs[1], rb), vtx(B2, vs[2], rb));
    for (let k = 0; k < vs.length; k++)
      edge(B2, vs[k], vs[(k + 1) % vs.length]);
  }
  const res = {};
  for (const cl in out) {
    const B2 = out[cl];
    if (!B2.idx.length) continue;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position',
      new THREE.BufferAttribute(new Float32Array(B2.pos), 3));
    if (B2.fld) geo.setAttribute('aStruct',
      new THREE.BufferAttribute(new Float32Array(B2.fld), 4));
    geo.setIndex(B2.idx);
    if (B2.src && B2.src.length * 3 === B2.pos.length) {
      const nA = new Float32Array(B2.pos.length);
      B2.src.forEach((i, k) => {
        const T = (NRM[i * 3] || NRM[i * 3 + 1] || NRM[i * 3 + 2]) ? NRM : NRM2;
        const x = T[i * 3], y = T[i * 3 + 1], z = T[i * 3 + 2], L = Math.hypot(x, y, z) || 1;
        nA[k * 3] = x / L; nA[k * 3 + 1] = y / L; nA[k * 3 + 2] = z / L;
      });
      geo.setAttribute('normal', new THREE.BufferAttribute(nA, 3));
    } else geo.computeVertexNormals();
    const wire = new THREE.BufferGeometry();
    wire.setAttribute('position',
      new THREE.BufferAttribute(new Float32Array(B2.wpos), 3));
    res[cl] = { geo, wire };
  }
  return res;
}

// ---- the build ------------------------------------------------------------
let group = null;
// THE SECOND PLANE'S GROUP LIVES HERE TOO (G199.2, 2026-09-06). It was a
// `let` inside the build, so nothing held it between two builds and nothing
// disposed it: every rebuild of a biplane added another `cageLayer:wing2` to
// the scene on top of the last (measured on the shared tree's page: three
// identical wing2 groups under the mount), and every measurement that walks
// the mount — the tail bounds, the snapshot — saw the stale copies as well.
let group2 = null;
const dispose = o => {
  if (!o) return;
  o.traverse(c => { if (c.geometry) c.geometry.dispose(); });
  if (o.parent) o.parent.remove(o);
};

// ---- G2880 (NACELLE-LAG): THE WING'S EARLY READERS -------------------------
// The post chain runs in load order (build.js MANIFEST.editor), and a layer
// that runs BEFORE this one and stands something on CAGE_WING reads the
// PREVIOUS build's wing: the cowl's and the engine's engineFaces (the
// over-the-wing pylon, the nacelle pair) put a DA62-alike's engines where the
// Savannah-alike loaded before it had its leading edge, and the flown CG with
// them, until the next rebuild. The gear's cure (G138) was to load after the
// wing; the cowl and the engine cannot (the engine's starters write P before
// every layer, the cowl fits round the engine, the access and tank layers read
// both), so they are PLACED AGAIN instead, once, in the same build:
//   place(key, ctx, fn, sigOf) - a reader's placement: fn(ctx, memo) runs now,
//     over the wing as it stands. When sigOf() is not null (the reader stands
//     on the wing this build - its own test) it is remembered with what it read
//     (sigOf(): its faces, as a string) and its scene slot and words.
//   publish(ctx) - this layer, the moment its build is done (every exit): each
//     reader of THIS build whose sigOf() now reads differently runs fn again,
//     once, over the wing just published (memo: what its first pass returned -
//     the cowl's starter decision), its scene objects put back where the first
//     pass's stood, its words in place of the first pass's on the status line;
//     under the flat chain (CAGE_CHAIN.as) its P reads and objects stay its own.
// A reader that never touches the wing (a nose or pusher engine) registers
// nothing and is never run twice: the validated builds are untouched. A build
// in which the wing does not run (a preview's plan) leaves its readers to the
// next publish, which drops them (another ctx). GATE NACLAG holds it.
const EARLY = new Map();
const LAST = [], READ = [];                  // the keys the last publish placed again / held for its build
const early = window.CAGE_WING_EARLY = {
  place(key, ctx, fn, sigOf) {
    const sc = ctx && ctx.scene, st = ctx && ctx.stat;
    const pre = sc ? new Set(sc.children) : null;
    const at = st && typeof st.textContent === 'string' ? st.textContent.length : -1;
    const memo = fn(ctx, null);
    let sig0 = null;
    try { sig0 = sigOf(); } catch (e) { sig0 = null; }
    EARLY.delete(key);
    if (sig0 != null) EARLY.set(key, { key, ctx, fn, sigOf, sig0, memo, pre,
      at, words: at >= 0 ? st.textContent.slice(at) : null });
    return memo;
  },
  publish(ctx) {
    const list = [...EARLY.values()];
    EARLY.clear();
    LAST.length = 0; READ.length = 0;
    const NEW = new Set();
    for (const e of list) {
      if (e.ctx !== ctx) continue;
      READ.push(e.key);
      const CH = window.CAGE_CHAIN;
      const go = () => {
        let s;
        try { s = e.sigOf(); } catch (er) { s = 'threw: ' + (er && er.message); }
        if (s === e.sig0) return null;
        e.again = (e.again || 0) + 1;
        const sc = ctx.scene, real = ctx.stat;
        const k0 = sc ? new Set(sc.children) : null;
        // the words: what the pass says now stands in place of what the first
        // pass said; anything said after the build (the propeller's check, a
        // microtask) lands on the real line, as it always did
        let seg = '', live = false;
        const st = (real && e.words != null) ? {
          get textContent() { return live ? real.textContent : seg; },
          set textContent(v) { if (live) real.textContent = v; else seg = v; },
        } : real;
        e.fn(Object.assign({}, ctx, { stat: st }), e.memo);
        let delta = 0, line = null;
        if (st !== real) {
          const t = real.textContent, i = t.indexOf(e.words, e.at);
          if (i >= 0) { real.textContent = t.slice(0, i) + seg + t.slice(i + e.words.length); delta = seg.length - e.words.length; }
          else real.textContent = t + seg;
          line = real.textContent;
          live = true;
        }
        // the slot: right after the last object that stood before the first
        // pass began (or that an earlier reader just put back)
        const added = sc ? sc.children.filter(o => !k0.has(o)) : [];
        if (added.length) {
          const rest = sc.children.filter(o => k0.has(o));
          let j = -1;
          for (let i = 0; i < rest.length; i++) if (e.pre.has(rest[i]) || NEW.has(rest[i])) j = i;
          sc.children.splice(0, sc.children.length, ...rest.slice(0, j + 1), ...added, ...rest.slice(j + 1));
          for (const o of added) NEW.add(o);
        }
        return { added, words: st !== real ? seg : null, delta, line };
      };
      if (CH && CH.as) CH.as(e.key, go); else go();
      if (e.again) LAST.push(e.key);
    }
  },
  // what the last publish held and placed again (GATE NACLAG reads them)
  get readers() { return READ.slice(); },
  get last() { return LAST.slice(); },
};

// G3050: THE WING SPEC FROM THE ROWS, one home for the layer's build and
// the rows' write-back (PAGE.coerce below): the wing subset of the game
// spec, before the measured cabin is added.
function wingGSpec(P) {
  const cam = Math.round(P.wgCamber), thk = Math.round(P.wgThick);
  // G185: the second plane's spec, from its own rows (the join writes the
  // same fields — _join_check holds the mapping)
  const w2SpecOf = () => {
    const c2 = Math.round(P.w2Camber), t2 = Math.round(P.w2Thick);
    return {
      span: P.w2Span, chord: P.w2Chord,
      taper: Math.max(0.2, Math.min(1.0, P.w2ChordTip / Math.max(0.2, P.w2Chord))),
      tipX: +P.w2TipX || 0,
      plan: +P.w2Plan === 1 ? 'elliptic' : null, planAxis: +P.w2Plan === 1 ? +P.w2PlanAxis : null,
      dihedral: P.w2Dihedral, incidence: P.w2Incidence, washout: P.w2Washout,
      naca: c2 * 1000 + (c2 > 0 ? 400 : 0) + t2,
      panels: Math.round(P.w2Panels),
      position: W2_POS_KEYS[Math.round(P.w2Pos)] || 'low',
      cabaneH: Math.round(P.w2Pos) === 0 ? (+P.w2ParaH || 0.45) : null,
      stagger: +P.w2Stagger || 0,
      place: { dx: 0, dy: +P.w2Dy || 0 },
      tip: TIP_KEYS[Math.round(P.w2Tip)] || 'rounded',
      crankAt: P.w2CrankAt > 0 ? P.w2CrankAt : 0,
      crankChord: P.w2CrankAt > 0 ? +P.w2CrankChord : null,
      crankX: P.w2CrankAt > 0 ? (+P.w2CrankX || 0) : null,
      dihedralOut: P.w2CrankAt > 0 ? P.w2DihedralOut : null,
      centre: ['solid', 'glass', 'open', 'cutout', 'foreCut', 'topGlass', 'topFuselage', 'removed'][Math.round(P.w2Centre)] || 'solid',
      centreW: +P.w2CentreW > 0 ? +P.w2CentreW : null,              // G274
      beam: P.w2Beam == null || +P.w2Beam ? 'on' : 'off',              // T2.3 (48)
      controls: {
        flap: { type: FLAP_KEYS[Math.round(P.w2FlapType)] || 'none',
                span: P.w2FlapSpan, chord: P.w2FlapChord },
        aileron: { span: +P.w2AilOn ? P.w2AilSpan : 0, chord: P.w2AilChord },
      },
      ...(Math.round(P.w2Cons) > 0
        // the wing's own vocabulary (G213), the join's list
        ? { material: ['carbon', 'steel', 'fabric', 'alloy', 'aluFabric'][Math.round(P.w2Cons) - 1] } : {}),
    };
  };
  const gspec = {
    wings: [{
      span: P.wgSpan, chord: P.wgChord,
      taper: Math.max(0.2, Math.min(1.0,
        P.wgChordTip / Math.max(0.2, P.wgChord))),
      // G140: the stations, explicit — tipX 0 is a real value (straight),
      // sweep is never written; the resolved wing derives sweepEff for
      // the polar from what the stations actually do
      tipX: +P.wgTipX || 0,
      plan: +P.wgPlan === 1 ? 'elliptic' : null, planAxis: +P.wgPlan === 1 ? +P.wgPlanAxis : null,
      dihedral: P.wgDihedral, incidence: P.wgIncidence,
      washout: P.wgWashout,
      naca: cam * 1000 + (cam > 0 ? 400 : 0) + thk,
      panels: Math.round(P.wgPanels),
      position: ['high', 'mid', 'low', 'parasol'][Math.round(P.wgPos)] || 'high',
      cabaneH: Math.round(P.wgPos) === 3 ? (+P.wgParaH || 0.45) : null,
      tip: TIP_KEYS[Math.round(P.wgTip)] || 'rounded',
      ...tipShapeOf(P),
      ...tipSkidOf(P),
      ...tipPlateOf(P),   // QOL 6: the profile end plate, drawn as the join flies it
      ...airbrakeOf(P),
      ...(+P.wgTipTE > 0 ? { tipTE: Math.min(1, +P.wgTipTE) } : {}),   // TIP-TE (proto 17 Nov): see _cage_join
      crankAt: P.wgCrankAt > 0 ? P.wgCrankAt : 0,
      crankChord: P.wgCrankAt > 0 ? +P.wgCrankChord : null,
      crankX: P.wgCrankAt > 0 ? (+P.wgCrankX || 0) : null,
      dihedralOut: P.wgCrankAt > 0 ? P.wgDihedralOut : null,
      centre: ['solid', 'glass', 'open', 'cutout', 'foreCut', 'topGlass', 'topFuselage', 'removed'][Math.round(P.wgCentre)] || 'solid',
      centreW: +P.wgCentreW > 0 ? +P.wgCentreW : null,              // G274
      beam: P.wgBeam == null || +P.wgBeam ? 'on' : 'off',              // T2.3 (48)
      // G189: the lamp bay's two edges as loft stations, so the cut is the
      // width asked for (the same declaration the bay below resolves)
      cuts: wingCutsOf(P),
      ...window.CAGE_HUB_ROWS(P),                                     // (the hub: the centre's rows, as the join)
      // G2820: the STOL devices, drawn as the join flies them
      ...((st => st ? { stol: st } : {})(genStolCage(P))),
    }, ...(+P.w2On ? [w2SpecOf()] : [])],
    // THE HANGING NACELLE (the join's fuselage.hang): the first plane stands on the mast, no cabane, no root ties to the
    // cabin's rings (61_gen_frame 3 / 3d) - the drawn struts follow
    ...(+P.hangOn && (Math.round(+P.wgPos || 0) === 0 || Math.round(+P.wgPos || 0) === 3)
      ? { fuselage: { hang: true, ...(P.hangAt != null ? { hangAt: +P.hangAt } : {}), ...(P.hangLen != null ? { hangLen: +P.hangLen } : {}) } } : {}),
    bracing: { type: Math.round(P.wgBrace) ? 'cantilever' : 'strut',
               struts: Math.round(+P.wgStruts) === 1 ? 1 : 2,          // T2.3 (83)
               ...cageStrutOpts(P),                                     // STRUT-OPTIONS
               cabane: Math.round(P.bpCabane || 0) ? 'V' : 'N',
               // G185: the biplane's truss, from the brace layer's rows
               ...(+P.w2On ? { interplane: ['N', 'I', 'none'][Math.round(P.bpInter || 0)] || 'N',
                               interplaneAt: +P.bpInterAt || 0.62,
                               wires: ['none', 'both', 'flying'][Math.round(P.bpWires == null ? 1 : P.bpWires)] || 'both' }
                           : {}) },
    controls: {
      flap: { type: FLAP_KEYS[Math.round(P.wgFlapType)] || 'none',
              span: P.wgFlapSpan, chord: P.wgFlapChord },
      aileron: { span: (P.wgAilOn == null || +P.wgAilOn) ? P.wgAilSpan : 0,
                 chord: P.wgAilChord,
                 // WS-904: the travel set by hand (wgAilUp / wgAilDn, ?travel=real only): a number when set, null on auto
                 // (clampSpec deletes it: measured); no row (live): no key
                 ...(P.wgAilUp !== undefined ? { travelUp: P.wgAilUp != null && +P.wgAilUp > 0 ? +P.wgAilUp : null } : {}),
                 ...(P.wgAilDn !== undefined ? { travelDn: P.wgAilDn != null && +P.wgAilDn > 0 ? +P.wgAilDn : null } : {}) },
    },
  };
  return gspec;
}

// G3050 (CONFIGURATIONS §9 defect 2): THE FORE / AFT ROW STOPS WHERE THE
// FLOWN WING STOPS. The join reads the wing's station back off the DRAWN wing
// (xLE = firewall - ring - nudge - sparFront x chord, G52/G295) and clampWing
// cuts it to GEN_WING_ENVELOPE.xLE; past that the drawing kept going and the
// flown wing did not (G1283 said so in an ERRS row). The window is the nudge
// that keeps the drawn leading edge inside the envelope, off the same stations
// the join measures (CAGE2.cageNamedZ / cageFirewallZ) and the same chord
// (the row's - the chord row is the envelope's). null = the join measures
// nothing either (no firewall ring): the row is the drawing.
function wingDxWindow(P, CSp) {
  const E0 = envFor(typeof GEN_WING_ENVELOPE !== 'undefined' ? GEN_WING_ENVELOPE : null, P.wgSpan);   // G3503
  const E = E0 && E0.xLE;
  if (!E || !CG2 || !CG2.cageNamedZ || !CSp) return null;
  let zOf;
  try { zOf = CG2.cageNamedZ(CG2.cageResolve(CSp), (CG2.CAGE_UNIT || 1) * (P.planeScale || 1)); }
  catch (e) { return null; }
  const zFw = CG2.cageFirewallZ(zOf), zRing = zOf('ring');
  if (zFw == null || zRing == null) return null;
  const sparF = (typeof GEN_RULES !== 'undefined' && GEN_RULES.sparFront) || 0.15;
  const base = zFw - zRing - sparF * (P.wgChord || 1.5);
  return [base - E[1], base - E[0]];
}
const clampTo = (v, w) => w ? Math.max(w[0], Math.min(w[1], v)) : v;
// clampWing's root-height bounds (yRoot, metres over the keel datum), read off
// the resolver itself so the window has no copy of its numbers
let YR_ENV;
const wingYRootEnv = () => {
  if (YR_ENV !== undefined) return YR_ENV;
  try {
    const f = y => resolveSpec({ wings: [{ yRoot: y }] }).spec.wings[0].yRoot;
    const r = [f(-1e3), f(1e3)];
    YR_ENV = r.every(v => typeof v === 'number' && isFinite(v)) && r[0] < r[1] ? r : null;
  } catch (e) { YR_ENV = null; }
  return YR_ENV;
};

const prevPost = PAGE.post;
let boomGroup = null;                        // the twin booms (2026-09-04)
let radGroup = null;                         // the wing radiators (27 Oct)
// G2880: the build below, then its early readers (above) - after every exit
PAGE.post = ctx => {
  wingPost(ctx);
  hangMastDraw(ctx);                  // (the hanging nacelle's mast: after the wing it carries, before its early readers - the pusher on its back face)
  early.publish(ctx);
  hubSocketDraw(ctx);                 // (the hub's rear socket: after the wing, which it reads)
  cabPylonDraw(ctx);                  // (HULL-B78's central pylon: after the wing it stands under)
  // HULL-B5: the boat's tip floats hang off THIS wing (the float layer draws them from the flown records)
  if (window.CAGE_TIPFLOAT_DRAW) { try { window.CAGE_TIPFLOAT_DRAW(ctx); } catch (e) { console.error('tip floats:', e); } }
  // WING-STRUCTURE: the wing's inside (src/viewer/wing_struct.js), drawn off this build's def - only under the see-inside
  // view or the cutaway box; otherwise it builds nothing
  if (window.CAGE_WINGSTRUCT_DRAW) window.CAGE_WINGSTRUCT_DRAW(ctx);
};
// THE HUB'S REAR SOCKET (the Archaeopteryx study's stage 2; the frame's 61_gen_frame 3c ties the rod's root into the wing's
// centre section): where the rod meets the wing, drawn after the wing (it reads its trailing edge and its underside). Under
// a GAP - the rod's crown below the wing's underside at its root - the socket is the engine pylon's blended blade standing on
// the rod and hugging the wing (_cage_eng CAGE_PYLON); where the rod already runs INTO the centre section, a bolted sleeve
// where it leaves the trailing edge, its four bolts - the rod reads slotted into the wing
// THE HUB'S HUMP (the Archaeopteryx study's stage 2; the user, 11 Nov: "start from the geometry of the center wing ... only
// the top surface ... raise the center section of the aft edge proportionally over the chord ... until it gets higher
// than the rod ... the rod should be positioned in a way that the highest point of the wing corresponds to the highest
// point of the rod ... maybe you start deforming the bottom section of the wing a bit in the same way ... with a little
// tolerance, so that there is sort of a ring emerging where they intersect ... if you would look at the back of the wing,
// that would look like a Gauss curve, more or less, with the center section able to swallow the rod").
// THE WING'S OWN SKIN, MOVED - before any mesh is made of it (so every reader - the struts, the gear, the fin, the flown
// aeroplane - sees the wing that is drawn). In cage metres (x the span, y up, z forward):
//   - the undeformed section at the centreline (the centre's own vertices: centreRows puts a row on it), its top and its
//     bottom as functions of z, its highest point (zTop, yTop);
//   - THE ROD FITTED: its crown at the wing's highest point (P.rodY, the editor's row - written and rebuilt when it is
//     off by a millimetre), its axis yA(z) on its inclination; it runs forward through the wing to zTop;
//   - the TOP raised by up0(z) = how far the rod's crown and HUB_TOL stand over the top skin at z (smoothly zero ahead
//     of the point where it starts, so it grows from the highest point to the trailing edge); the BOTTOM lowered by lo0(z),
//     the same for the rod's underside, carried on past the rod's front end and eased out over a quarter of the chord;
//   - across the span a GAUSSIAN, exp(-(x / sigma)^2), sigma the narrowest that holds the rod's whole section at that z
//     (never under HUB_SIG of its radius) - from behind, the trailing edge is a bell over the rod.
// The trailing edge's own face (the curb, upper to lower) becomes the wall the rod comes out of. Returns the fit (for
// the rod's own drawing); null when off
const HUB_TOL = 0.006, HUB_SIG = 1.25;
let HUB_HUMP = null;
function hubHump(groups, toCage, P) {
  if (!hubOnP(P) || !CG2 || !CG2.cageResolve) return null;
  const FS = (CG2.CAGE_UNIT || 1) * (P.planeScale || 1);
  let Sp, Rr;
  try { Sp = CG2.cageSpec(P); Rr = CG2.cageResolve(Sp); } catch (e) { return null; }
  if (!Sp.rod || !Rr.rodSpan) return null;
  const G = ['skin', 'canopy'].map(k => groups[k]).filter(g => g && g.nv);
  if (!G.length) return null;
  // the centreline section (the centre's middle row), undeformed
  const C = [];
  for (const g of G) for (let i = 0; i < g.nv; i++) {
    const q = toCage([g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]]);
    if (Math.abs(q[0]) < 0.012) C.push([q[2], q[1]]);
  }
  if (C.length < 10) return null;
  let iLE = 0, iTE = 0;
  for (let i = 1; i < C.length; i++) { if (C[i][0] > C[iLE][0]) iLE = i; if (C[i][0] < C[iTE][0]) iTE = i; }
  const LE = C[iLE], TE = C[iTE], chord = LE[0] - TE[0];
  const midY = z => TE[1] + (LE[1] - TE[1]) * (z - TE[0]) / (chord || 1);
  const up = C.filter(q => q[1] >= midY(q[0])).sort((a, b) => a[0] - b[0]), lo = C.filter(q => q[1] < midY(q[0])).sort((a, b) => a[0] - b[0]);
  const yOf = (L, z) => { if (!L.length) return 0; if (z <= L[0][0]) return L[0][1]; for (let k = 1; k < L.length; k++) if (z <= L[k][0]) {
    const a = L[k - 1], b = L[k]; return a[1] + (b[1] - a[1]) * (z - a[0]) / ((b[0] - a[0]) || 1e-9); } return L[L.length - 1][1]; };
  let zTop = TE[0], yTop = -Infinity;
  for (const q of up) if (q[1] > yTop) { yTop = q[1]; zTop = q[0]; }
  // THE ROD FITTED: the crown at the wing's highest point
  const rr = Sp.rod.r * FS, tI = Math.tan(Sp.rod.incl || 0), zR0 = Rr.rodSpan.zRoot * FS;
  const yA0 = yTop - rr - tI * (zR0 - zTop);                      // the axis at the rod's root station
  const rodYfit = +(yA0 / FS).toFixed(4);
  if (Math.abs(rodYfit - (+P.rodY || 0)) > 1.5e-3 / FS) {
    P.rodY = rodYfit;
    if (typeof setTimeout === 'function') setTimeout(() => { const U = window.CAGE_UI; if (U && U.syncSliders) U.syncSliders(); if (U && U.build) U.build(); }, 0);
  }
  const yA = z => yA0 + tI * (zR0 - z);
  const sm = (e0, e1, v) => { const t = Math.max(0, Math.min(1, (v - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const sp = v => { const k = 0.015; return v >= k ? v : v <= -k ? 0 : (v + k) * (v + k) / (4 * k); };   // a smooth max(0, v)
  const zEase = 0.25 * chord;
  const up0 = z => z <= zTop ? sp(yA(z) + rr + HUB_TOL - yOf(up, z))
                             : sp(yA(zTop) + rr + HUB_TOL - yOf(up, zTop)) * (1 - sm(zTop, zTop + 0.12 * chord, z));   // (eased out ahead: no step)
  const lo0 = z => z <= zTop ? sp(yOf(lo, z) - (yA(z) - rr - HUB_TOL))
                             : sp(yOf(lo, zTop) - (yA(zTop) - rr - HUB_TOL)) * (1 - sm(zTop, zTop + zEase, z));
  // sigma at z: the narrowest bell holding the rod's section (its top over the skin at every x), never under HUB_SIG r
  const sigOf = (d0, need) => { let s = HUB_SIG * rr; if (!(d0 > 1e-4)) return s;
    for (let k = 1; k <= 24; k++) { const x = rr * k / 24, n = need(x); if (n > 1e-4 && n < d0) s = Math.max(s, x / Math.sqrt(Math.log(d0 / n))); else if (n >= d0) s = Math.max(s, 3 * rr); }
    return s; };
  const SIG = new Map();
  const sigAt = (z, upper) => { const key = (upper ? 'u' : 'l') + Math.round(z * 500); if (SIG.has(key)) return SIG.get(key);
    const d0 = upper ? up0(z) : lo0(z), c = Math.max(-1, Math.min(1, 0));
    const zz = upper ? z : Math.min(z, zTop);
    const need = upper ? (x => yA(zz) + Math.sqrt(Math.max(0, rr * rr - x * x)) + HUB_TOL - yOf(up, zz))
                       : (x => yOf(lo, zz) - (yA(zz) - Math.sqrt(Math.max(0, rr * rr - x * x)) - HUB_TOL));
    const sgv = sigOf(d0, x => z > zTop && !upper ? need(x) * (1 - sm(zTop, zTop + zEase, z)) : need(x)); SIG.set(key, sgv); return sgv; };
  // the cage's vertical, back in the payload's frame (toCage is rigid: its linear part's inverse)
  const o0 = toCage([0, 0, 0]), M = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(e => { const q = toCage(e); return [q[0] - o0[0], q[1] - o0[1], q[2] - o0[2]]; });
  // M[k] = the image of e_k; for a rotation the inverse is the transpose: raw = sum_k (dcage . M[k]) e_k
  const back = d => [0, 1, 2].map(k => d[0] * M[k][0] + d[1] * M[k][1] + d[2] * M[k][2]);
  let moved = 0, maxUp = 0, maxLo = 0;
  for (const g of G) for (let i = 0; i < g.nv; i++) {
    const q = toCage([g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]]);
    const z = q[2], x = q[0];
    if (z < TE[0] - 0.02 || z > LE[0] + 0.02) continue;
    const upper = q[1] >= midY(z);
    const d0 = upper ? up0(z) : lo0(z);
    if (!(d0 > 1e-5)) continue;
    const s = sigAt(z, upper), dy = (upper ? 1 : -1) * d0 * Math.exp(-(x / s) * (x / s));
    if (Math.abs(dy) < 1e-5) continue;
    const r = back([0, dy, 0]);
    g.pos[i * 3] += r[0]; g.pos[i * 3 + 1] += r[1]; g.pos[i * 3 + 2] += r[2];
    moved++; if (upper) maxUp = Math.max(maxUp, dy); else maxLo = Math.max(maxLo, -dy);
  }
  return { rr, yA0, tI, zR0, zTop, yTop, te: TE[0], le: LE[0], chord, rodYfit, moved, maxUp, maxLo };
}
// HULL-B78: THE CABANE AS A CENTRAL PYLON (bpCabPylon) - the engine pylon's blended blade (_cage_eng CAGE_PYLON), standing
// on the roof's crown under the first plane's centre section and hugging the wing's underside. Drawn here, after the wing
// it reads (the engine layer drew it before the wing was built - off the previous build's, missing on a first build);
// the same geometry
let cabPyGroup = null;
function cabPylonDraw(ctx) {
  const { scene, P } = ctx;
  if (cabPyGroup) { cabPyGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); }); if (cabPyGroup.parent) cabPyGroup.parent.remove(cabPyGroup); cabPyGroup = null; }
  if (!+P.bpCabPylon || !(Math.round(+P.wgPos || 0) === 3 || +P.w2On) || !P.wingOn || +P.hangOn) return;   // (a hanging nacelle: the mast)
  const W = window.CAGE_WING, GK = window.GEAR_KIT, PY = window.CAGE_PYLON;
  if (!W || !GK || !PY || !PY.drawPylonBlade || !GG || !GG.cageAirframe) return;
  try {
    const FS = (CG2 && CG2.CAGE_UNIT || 1) * (P.planeScale || 1);
    const le = W.leAt ? W.leAt(0) : null;
    const chPl = W.def && W.def.parts && ((W.def.parts.planes && W.def.parts.planes[0]) || W.def.parts);
    const ch = chPl && chPl.chordAt ? chPl.chordAt(0) : 1.0;
    const AFp = GG.cageAirframe(ctx.mesh, FS);
    if (!le || !W.underAt || !AFp) return;
    const top = z => { try { const zc = Math.min(AFp.z1 - 1e-3, Math.max(AFp.z0 + 1e-3, z)); const y = AFp.surf(zc, Math.PI)[1]; return isFinite(y) ? y : null; } catch (e) { return null; } };
    const at = P.bpCabPyAt != null ? +P.bpCabPyAt : 0.40, lenK = P.bpCabPyLen != null ? +P.bpCabPyLen : 0.55;   // (the hub's pylon on the chord)
    // PETREL-LS (the user, 10 Nov: "the pylon... has to move back a lot and get a lot longer"): bpPylonZ (m, + forward)
    // and bpPylonLen (m) move and stretch it past the hub's chord fractions; set, the caster is the centreline's only
    // (+-0.4 m: the centre section and a central nacelle, never a wing nacelle), so the blade hugs what is over it
    const pyZ = +P.bpPylonZ || 0, pyL = +P.bpPylonLen > 0 ? +P.bpPylonLen : 0, PLS = pyZ !== 0 || pyL > 0;
    const Lp = pyL > 0 ? pyL : Math.max(0.30, lenK * ch), zc = le.z - at * ch + pyZ, u = W.underAt(0, zc), yb = top(zc);
    if (!(u && yb != null && u.y > yb + 0.05)) return;
    const f = { kind: 'cabPylon', x: 0, z: zc - (Lp / 2 - 0.05), yc: u.y + 0.01, halfH: 0, chord: Lp / 0.42,
                foot: { x: 0.06, y: yb, zF: zc + Lp / 2, zR: zc - Lp / 2, yF: top(zc + Lp / 2), yR: top(zc - Lp / 2) } };
    cabPyGroup = new THREE.Group(); cabPyGroup.name = 'cageLayer:cabPylon';
    PY.drawPylonBlade(cabPyGroup, f, ((window.CAGE_CHAIN && window.CAGE_CHAIN.over) || ((p, o) => Object.assign({}, p, o)))(P, { engPylonFair: 3 }), GK, false,   // (PERF-SLIDERS: CAGE_CHAIN.over, no copy of every row)
                      PY.pylonCaster(ctx, FS, PLS ? [-0.4, 0.4, zc - Math.max(1.2, Lp), zc + Math.max(1.2, Lp)] : [-1.0, 1.0, zc - 1.2, zc + 1.2]));
    scene.add(cabPyGroup);
  } catch (e) { console.error('cabane pylon:', e); }
}
// THE HANGING NACELLE'S MAST (the Archaeopteryx study's stage 3; the user, 11 Nov: "the pylon is structural and should
// go down to the bottom of the plane, where the supporting beam will go ... a proper cut to allow the pylon through, and
// be constrained at its bottom to the supporting beam"): ONE straight blade on the centreline (the engine pylon's 12 %
// wing section, _cage_eng pylonOutline), its middle and chord on the root chord (hangAt, hangLen - the
// frame's own, 61_gen_frame 3d), its station the hub's (hangAt, on the root chord: the cabin slides free of it), from the KEEL inside the cabin straight up through the roof to the wing's underside,
// blended into the wing (the hugging body, pylonHug: its top flared into the wing, its foot on the keel's inside). The
// ROOF IS CUT round it: the blade's outline and a finger's clearance, looked at from above (the knife's top cut,
// _knife_gen knifeWells), handed on with the gear's cuts (CAGE_GEAR.cuts) - the editor and quickshot cut the drawn
// sheet with them after the chain. The mast's paint is the body's
const HANG_CLR = 0.008;
const KEEL_W = 0.06, KEEL_D = 0.08, KEEL_DN = 0.02;      // the keel beam's drawn box: GEN_HANG.keelD deep, 2 cm of it under the floor
const KEEL_R = 0.025, KEEL_IN = 0.85;                       // the twin keel's tubes: 50 mm, at GEN_HANG.keelIn of the half-width
let hangGroup = null;
function hangMastDraw(ctx) {
  const { scene, P } = ctx;
  if (hangGroup) { hangGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); }); if (hangGroup.parent) hangGroup.parent.remove(hangGroup); hangGroup = null; }
  window.CAGE_HANG_CUTS = null; window.CAGE_HANG = null;
  const pos = Math.round(+P.wgPos || 0);
  if (!+P.hangOn || !P.wingOn || !(pos === 0 || pos === 3)) return;
  const W = window.CAGE_WING, GK = window.GEAR_KIT, PY = window.CAGE_PYLON;
  if (!W || !GK || !PY || !PY.pylonHug || !PY.pylonOutline || !GG || !GG.cageAirframe) return;
  try {
    const FS = (CG2 && CG2.CAGE_UNIT || 1) * (P.planeScale || 1);
    const le = W.leAt ? W.leAt(0) : null;
    const chPl = W.def && W.def.parts && ((W.def.parts.planes && W.def.parts.planes[0]) || W.def.parts);
    const ch = chPl && chPl.chordAt ? chPl.chordAt(0) : 1.0;
    const AF = GG.cageAirframe(ctx.mesh, FS);
    if (!le || !W.underAt || !AF) return;
    // ITS STATION IS THE HUB'S, on the root chord (hangAt its middle): the cabin moves free of it (the user, 11 Nov: "the
    // whole cabin should be able to move relative to the pillar ... the cabin in front of the pillar"; the wing's fore /
    // aft row moves the hub, the mast with it)
    const at = P.hangAt != null ? +P.hangAt : 0.50, lenK = P.hangLen != null ? +P.hangLen : 0.35;
    const Lp = Math.max(0.10, lenK * ch), zc = le.z - at * ch;
    if (!(zc > AF.z0 + 0.02 && zc < AF.z1 - 0.02)) return;
    const u = W.underAt(0, zc), yK = AF.keelAt(zc), yR = AF.surf(zc, Math.PI)[1];
    if (!(u && isFinite(yK) && isFinite(yR) && u.y > yK + 0.2)) return;
    const out = e => PY.pylonOutline('foil', Lp, 0.12, 0, e);
    hangGroup = new THREE.Group(); hangGroup.name = 'cageLayer:hangMast';
    // THE FOOT: on the keel - or, a SUNK monowheel hanging from it (the gear layer's sunk fork), on the tyre's fork, a
    // finger over the tyre (its top 2 R sink over the keel line), not down through it
    const sunkR = +P.s1On && !(+P.s1X > 0.01) && Math.round(+P.s1Leg || 0) !== 3 && +P.s1Sink > 0 ? +P.s1R || 0 : 0;
    const yFoot = sunkR > 0 ? yK + 2 * sunkR * Math.min(0.7, +P.s1Sink) + 0.02 : null;
    const CST = PY.pylonCaster(ctx, FS, [-0.6, 0.6, zc - Lp, zc + Lp]);
    // THE ROOF UNDER THE WING: the body's skin straight down from the wing's underside (the section's own crown can be the
    // rod's, over an aft section) - the gap the mast crosses in the open, and the skin it goes through
    // (a roof is over the cabin's middle: a ray that reaches the keel started inside the body - the wing set into its crown)
    const hR0 = CST.cast([0, u.y - 0.003, zc], [0, -1, 0], ['body'], 3), hR = hR0 && hR0.p[1] > 0.5 * (yK + u.y) ? hR0 : null;
    const yRoof = hR ? hR.p[1] : yR;
    const fair = GK.Bag(), jb = GK.Bag(), O = [0, 0.5 * (yK + Math.min(yRoof, u.y)), zc];
    PY.pylonHug(fair, jb, CST,
                { O, ax: [0, 1, 0], eu: [1, 0, 0], ew: [0, 0, 1], out, fB: yFoot != null ? 0 : 0.03, fT: 0.07,
                  dn: yFoot != null ? [] : ['body'], up: ['wing'],
                  top0: u.y - O[1], bot0: (yFoot != null ? yFoot : yK) - O[1], topJoint: true, botCap: yFoot != null });
    let bm = null;
    try { if (window.CAGE_SECMAT) bm = window.CAGE_SECMAT('boomSkin', { surf: 0, fieldM: 1, struct: 1, side: THREE.DoubleSide }); } catch (e) {}
    const m = fair.mesh(hangGroup, bm || MAT.liftstrut);
    if (m) m.name = 'hangMast';
    const j = jb.mesh(hangGroup, GG.gearMat ? GG.gearMat('dark') : MAT.liftstrut);
    if (j) j.name = 'hangMastJoint';
    // THE KEEL BEAM (61_gen_frame 3e; the user, 12 Nov: "this keel beam is actually the cabin floor and length"): the
    // cabin's own floor line, on the centreline, from its first station with a floor to the mast's front face - no length
    // of its own; a carbon box KEEL_W wide and the frame's depth, most of it over the floor (the spine the seat and the
    // pedals bolt on), a hand under it
    // THE TWIN KEEL (hangKeels 2; the user, 12 Nov: "2 of them and the pilot fits between, mounted at the level of the bottom
    // of the pilot window ... tubes ... they anchor on the nose part, they're straight"): two carbon tubes at the window's
    // sill (the cabin ring's waist), KEEL_IN of the cabin's half-width out, straight and level from where each meets the
    // nose's skin to the mast's front face
    if (Math.round(+P.hangKeels || 1) === 2) try {
      const RR = CG2.cageResolve(CG2.cageSpec(P)), rg = RR.rings.find(q => q.name === 'ring'), zF = zc + 0.5 * Lp;
      const ys = rg && rg.lv && rg.lv.waist ? rg.lv.waist.y * FS : null, zr = rg && rg.lv && rg.lv.waist ? rg.lv.waist.z * FS : null;
      if (ys != null) {
        const xk = KEEL_IN * AF.halfWAt(zr);
        // forward until the nose closes in on the tubes: their anchor
        let zN = zr; for (let z = zr; z < AF.z1 - 0.02; z += 0.01) { if (AF.halfWAt(z) < xk + KEEL_R + 0.01) break; zN = z; }
        const tb = GK.Bag();
        for (const s of [-1, 1]) GK.taper(tb, [s * xk, ys, zN], [s * xk, ys, zF], KEEL_R, KEEL_R, 16);
        // and a cross tube at each end: through the mast's front at the aft end (the tubes' anchor on the mast, the frame's
        // ties), across the nose at the fore end
        for (const z of [zF + KEEL_R, zN - KEEL_R]) GK.taper(tb, [-xk - KEEL_R, ys, z], [xk + KEEL_R, ys, z], KEEL_R, KEEL_R, 16);
        const tm = tb.mesh(hangGroup, GG.gearMat ? GG.gearMat('dark') : MAT.liftstrut);
        if (tm) { tm.name = 'hangKeel'; tm.userData.keel = { twin: 1, z0: zN, z1: zF, y: ys, x: xk }; }
      }
    } catch (e) { console.error('keel tubes:', e); }
    else try {
      const RR = CG2.cageResolve(CG2.cageSpec(P)), zF = zc + 0.5 * Lp, pts = [];
      for (const r of RR.rings) { const f = r.lv && r.lv.floor; if (f && isFinite(f.y) && isFinite(f.z) && f.z * FS > zF + 0.01) pts.push([f.z * FS, f.y * FS]); }
      pts.sort((a, b) => b[0] - a[0]);
      if (pts.length) {
        const flAt = z => { if (z >= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (z >= pts[i][0]) {
          const a = pts[i - 1], b = pts[i]; return b[1] + (a[1] - b[1]) * (z - b[0]) / ((a[0] - b[0]) || 1); } return pts[pts.length - 1][1]; };
        // STRAIGHT AND LEVEL (12 Nov, the user: "make it straight ... it's not that much of a problem if it goes between
        // the wheels, between the legs of the pilot"; then "completely straight, keep it anchored where it is ... just
        // anchor the nose, like the real thing, and the nose goes a little bit further down"): one level beam at its
        // anchor on the mast's foot (on a sunk wheel's fork: its top a finger into the foot), forward to the cabin's
        // first floor station, where the nose hangs on it - through the tyre if it must
        const z0 = pts[0][0], yE = yFoot != null ? yFoot + 0.04 - KEEL_D + KEEL_DN : flAt(zF);
        const zs = [z0, zF];
        const kb = GK.Bag(), hw = 0.5 * KEEL_W, up = KEEL_D - KEEL_DN;
        const yAt = () => yE;
        const sec = z => { const y = yAt(z); return [[-hw, y - KEEL_DN, z], [hw, y - KEEL_DN, z], [hw, y + up, z], [-hw, y + up, z]].map(q => kb.v(q)); };
        const S = zs.map(sec);
        for (let i = 0; i + 1 < S.length; i++) for (let k = 0; k < 4; k++) {
          const a = S[i][k], b = S[i][(k + 1) % 4], c = S[i + 1][(k + 1) % 4], d = S[i + 1][k];
          kb.quad(a, b, c, d); kb.quad(d, c, b, a);
        }
        for (const E of [S[0], S[S.length - 1]]) { kb.quad(E[0], E[1], E[2], E[3]); kb.quad(E[3], E[2], E[1], E[0]); }
        const km = kb.mesh(hangGroup, GG.gearMat ? GG.gearMat('dark') : MAT.liftstrut);
        if (km) { km.name = 'hangKeel'; km.userData.keel = { z0: zs[0], z1: zF }; }
      }
    } catch (e) { console.error('keel beam:', e); }
    scene.add(hangGroup);
    // (for the gear layer, after this one: a monowheel hangs from the mast's foot)
    window.CAGE_HANG = { zc, zF: zc + 0.5 * Lp, zR: zc - 0.5 * Lp, yK, yFoot: yFoot != null ? yFoot : yK };
    // THE CUT through the roof (only where the roof is under the wing: a wing on the roof meets the blade there), handed to
    // the gear layer (it runs after this one and publishes CAGE_GEAR.cuts, the list the sheet is cut with)
    if (hR && yRoof < u.y - 0.005) {
      let o = out(HANG_CLR).map(q => [(zc + q[1]) / FS, q[0] / FS]);
      let a2 = 0; for (let i = 0; i < o.length; i++) { const p0 = o[i], p1 = o[(i + 1) % o.length]; a2 += p0[0] * p1[1] - p1[0] * p0[1]; }
      if (a2 < 0) o = o.reverse();
      window.CAGE_HANG_CUTS = [{ units: ['MAST'], top: 1, outline: o, ceil: (yRoof - 0.15) / FS, yMin: (yRoof - 0.15) / FS }];
    }
  } catch (e) { console.error('hanging mast:', e); }
}
let hubGroup = null;
function hubSocketDraw(ctx) {
  const { scene, P } = ctx;
  if (hubGroup) { hubGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); }); if (hubGroup.parent) hubGroup.parent.remove(hubGroup); hubGroup = null; }
  const W = window.CAGE_WING, GK = window.GEAR_KIT, PY = window.CAGE_PYLON;
  if (!+P.rodHub || +P.boomStyle !== 1 || +P.boomTwin || !P.wingOn || !W || !GK || !CG2 || !CG2.cageResolve) return;
  try {
    const FS = (CG2.CAGE_UNIT || 1) * (P.planeScale || 1);
    const Sp = CG2.cageSpec(P), Rr = CG2.cageResolve(Sp), te = W.teAt ? W.teAt(0) : null;
    if (!Sp.rod || !Rr.rodSpan || !te || !W.underAt) return;
    const zR = Rr.rodSpan.zRoot * FS, rr = Sp.rod.r * FS, tI = Math.tan(Sp.rod.incl || 0);
    const yAx = z => (Sp.rod.y + tI * (Rr.rodSpan.zRoot - z / FS)) * FS;
    hubGroup = new THREE.Group(); hubGroup.name = 'cageLayer:hubSocket';
    // THE ROD THROUGH THE WING: from its root (the bulkhead's station) forward to the wing's highest point, where the
    // hump begins - the same tube, in the body's paint; inside the hump wherever it is covered, out of the trailing
    // edge's wall where it is not (the ring)
    const H = HUB_HUMP;
    if (H && H.zTop > zR + 0.02) {
      const bag = GK.Bag(), ax = [0, 0, 1], zA = zR - 0.01, zB = H.zTop;
      const ring = (z) => [0, H.yA0 + H.tI * (H.zR0 - z), z];
      GK.revolve(bag, ring(zA), ax, [[rr * 0.999, 0], [rr * 0.999, zB - zA]], 48);
      GK.revolve(bag, ring(zB), ax, [[rr * 0.999, 0], [0, 0]], 48);
      let bm = null;
      try { if (window.CAGE_SECMAT) bm = window.CAGE_SECMAT('boomSkin', { surf: 0, fieldM: 1, struct: 1, side: THREE.DoubleSide }); } catch (e) {}
      const m = bag.mesh(hubGroup, bm || MAT.liftstrut);
      if (m) m.name = 'rodHubSocket';
      // THE RING (the user, 11 Nov: "a little ring on the rod that has exactly the same diameter as the Gauss curve ... so
      // that it's very, very clean ... a little screw or some detail"): where the rod comes out of the trailing edge's wall,
      // a bare alloy collar as wide as the bell's own clearance round the rod's crown (the rod and HUB_TOL), a hand into
      // the wall and a finger proud of it, its aft edge chamfered; six screw heads round its proud band
      const rb = GK.Bag(), zW = H.te, rO = rr + HUB_TOL, zi = zW + 0.012, zo = zW - 0.018;
      GK.revolve(rb, ring(zi), ax, [[rr * 1.001, 0], [rO, 0], [rO, -(zi - zo) + 0.004], [rO - 0.004, -(zi - zo)], [rr * 1.001, -(zi - zo)]], 48, true);
      for (let k = 0; k < 6; k++) {
        const a = (k + 0.5) * Math.PI / 3, c = ring(zW - 0.008);
        GK.bolt(rb, [c[0] + Math.sin(a) * rO, c[1] + Math.cos(a) * rO, c[2]], [Math.sin(a), Math.cos(a), 0], 0.0045, 0.0025);
      }
      const rm = rb.mesh(hubGroup, (GG && GG.gearMat) ? GG.gearMat('alloy') : MAT.pitot);
      if (rm) rm.name = 'rodHubRing';
    }
    scene.add(hubGroup);
  } catch (e) { console.error('hub socket:', e); }
}
// THE TWIN BOOMS' DRAWING (CAR-4: lifted out of wingPost so a wingless chassis - the booms rooted on the body - draws
// them too; with a wing it runs where it always did, at the end of wingPost, on the wing's trailing-edge probe)
const drawBooms = (scene, P, teAt, leAt) => {
  if (boomGroup) { boomGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); });
                   if (boomGroup.parent) boomGroup.parent.remove(boomGroup); boomGroup = null; }
  window.CAGE_BOOMS = null;
  const BG = window.BOOM_GEN;
  // CAR-4 (the user, 12 Nov: "use the double boom to emulate a chassis"): TWIN BOOMS WITH NO WING - rooted on the
  // body at the cage station boomBodyZ, their axis at boomBodyY (metres): the chassis rails of a utility vehicle, the
  // stab seated between them its bed. Only with the wing off (an aeroplane's booms stay the wing's)
  const teBody = (+P.boomTwin && !+P.wingOn && P.boomBodyZ != null)
    ? { z: +P.boomBodyZ, yTop: (+P.boomBodyY || 0) + 0.01, yBot: (+P.boomBodyY || 0) - 0.01 } : null;
  if (+P.boomTwin && (teAt || teBody) && BG) {
    const x = Math.max(0.3, +P.boomX || 1.2);
    const te = teBody || teAt(x) || teAt(-x);
    if (te) {
      const len = Math.max(0.8, +P.boomLen || 3.0);
      const wF = Math.max(0.03, +P.boomWf || 0.16), hF = Math.max(0.03, +P.boomHf || 0.24);
      const wA = Math.max(0.03, +P.boomWa || 0.112), hA = Math.max(0.03, +P.boomHa || 0.168);
      // G271: the root rides the trailing edge's mid-line, plus the
      // builder's own up / down (the frame takes the same offset)
      const dy = +P.boomDy || 0;
      const y0 = 0.5 * (te.yTop + te.yBot) + dy;
      // the body's wing end sits just inside the trailing edge; the wing
      // fairing runs forward from there, INTO the wing (and out of it above
      // and below, when the boom is deeper than the wing is thick)
      // G274.1: ...and the builder's fore / aft (aft positive; cage z runs
      // forward, so it comes off the root station)
      // FLAGSHIP (2 Nov): the forward bound is the WING's, not a number - the root may stand up to BOOM_REACH ahead
      // of the leading edge at the boom's station (a P-38's / an OV-10's booms run forward past it); the root stays
      // tied to its bay's spars in the frame wherever it stands (61_gen_frame.js, the rigidity test holds it). Every
      // build saved before sat at -1.0 or aft of it: far behind this bound, so none moves
      const BOOM_REACH = 1.0;
      const zTE0 = te.z + 0.35 * (te.yTop - te.yBot), le = !teBody && leAt && (leAt(x) || leAt(-x));
      const dz = Math.max(+P.boomDz || 0, le ? zTE0 - le.z - BOOM_REACH : -Infinity);
      const zRoot = zTE0 - dz, zTip = zRoot - len;
      const rodB = Math.round(P.boomStyle) === 1;
      // G267.1: the INCLINATION (the user: "set inclination for the twin
      // boom ... compared to the body"), degrees, tail up positive, about
      // the root; and the COLLAR where the tube enters the wing (the user:
      // "detailed fitment ... with the wings, where the fit remains crude")
      const incl = (+P.boomIncl || 0) * Math.PI / 180, tI = Math.tan(incl);
      const o = { len, wF, hF, wA, hA, square: +P.boomSquare || 0,
                  collar: +P.boomCollar || 0,
                  nose: { len: +P.boomNoseLen || 0, k: +P.boomNoseK || 0, cap: Math.round(+P.boomNoseCap || 0) },
                  tail: { len: +P.boomTailLen || 0, k: +P.boomTailK || 0, cap: Math.round(+P.boomTailCap || 0) },
                  seg: 40 };   // A7: 28 read as a polygon on the tips (Screenshot 2026-09-17 201534)
      const mm = BG.boomMesh(o);
      boomGroup = new THREE.Group();
      boomGroup.name = 'cageLayer:boom';
      // BOTH STYLES WEAR THE BODY'S PAINT (G268.1). The rod style asked for
      // 'boomTube' — a CAGE face material, not a row of AERO_SEC — so the
      // layer factory returned null and the rod-style twin booms fell to the
      // grey MeshStandardMaterial below: "they still have a different color
      // than the rest of the plane". The style shapes the loft (a straight
      // tube), the section is the twin booms' own either way.
      let bm = null;
      try {
        if (window.CAGE_SECMAT)
          bm = window.CAGE_SECMAT('boomSkin',
                                  { surf: 0, fieldM: 1, struct: 1, side: THREE.DoubleSide });
      } catch (e) {}
      if (!bm) bm = new THREE.MeshStandardMaterial({ userData: { progOwner: 'aircraft / twin booms / skin fallback' }, color: rodB ? 0x9aa0a6 : 0xd9d4c6,
                                                     metalness: rodB ? 0.6 : 0.1, roughness: 0.45 });
      for (const s of [1, -1]) {
        const g = new THREE.BufferGeometry();
        // the loft's u runs tail -> wing; the mesh is built about its ROOT
        // (z = u − len, the root at 0) so the inclination pivots there
        const p = mm.pos.slice();
        for (let i = 2; i < p.length; i += 3) p[i] = p[i] - len;
        g.setAttribute('position', new THREE.BufferAttribute(p, 3));
        g.setAttribute('uv', new THREE.BufferAttribute(mm.uv.slice(), 2));
        g.setIndex(new THREE.BufferAttribute(mm.idx.slice(), 1));
        g.computeVertexNormals();
        const m = new THREE.Mesh(g, bm);
        m.position.set(s * x, y0, zRoot);
        m.rotation.x = incl;                     // +x rotation lifts the tail (z < 0)
        m.name = 'edBoom' + (s > 0 ? 'R' : 'L');
        boomGroup.add(m);
      }
      scene.add(boomGroup);
      // the loft read as numbers, at a cage z: half-width and half-height
      // the loft read as numbers at a cage z (the inclination is small:
      // the axis rises tan(incl) per metre aft, the section stands on it)
      const sec = z => BG.boomSection(o, z - zTip);
      const rAt = z => sec(z).a, hAt = z => sec(z).b;
      const yAx = z => y0 + tI * (zRoot - z);
      window.CAGE_BOOMS = { x, r0: 0.5 * wF, r1: 0.5 * wA, wF, hF, wA, hA,
                            zRoot, zTip, y: y0, dy, dz, len, lofted: !rodB, incl,
                            zFore: zTip + mm.u1, zAft: zTip + mm.u0,
                            square: o.square, nose: o.nose, tail: o.tail,
                            yAx, yTop: z => yAx(z) + hAt(z), yBot: z => yAx(z) - hAt(z), rAt, hAt };
    }
  }
};
let STRUT_PIL = null;                 // PILLAR-ANCHORS P4: this build's picked strut pillar
// ---- THE WING-ROOT FILLET, DRAWN (FUSELAGE-DRAG build 12, 2026-11-22) ----------------------------------------------------
// The user: "Better try and draw a fillet rather than removing the rows ... We need something WYSIWYG" - and of the
// earlier attempt (claude/wing-fillet, 9 Nov): "I think the whole philosophy and anatomy was bad". It was a PART: a
// fairing sheet laid over the junction, its feet sunk into the skins, returns, a beak ahead of the leading edge, a
// tongue aft and a seal bead along every edge. A fillet is not a part. It is THE CORNER MADE ROUND:
//   A ROLLING BALL. At each station along the root chord, in the cross plane, a circle of the local radius is pressed
//   into the corner between the body AS DRAWN (the cage sheet sliced at that station, read by rays) and the wing AS
//   DRAWN (the layer's own probes: overAt / underAt). The fillet is the arc between the two points it touches:
//   tangent to both skins, so its two edges have no step and need no bead - it has no outline of its own.
//   THE RADIUS is von Karman's law (the DC-1's): next to nothing at the leading edge, growing to the row's value at
//   the trailing edge. Behind the trailing edge the wing's surface is carried on as a plane and the radius runs out to
//   nothing: the two edges close to a point on the body. The underside of that tail is closed flat.
//   ONE ROW: wgFillet, the radius at the trailing edge in root chords (0 = none). The same number is what the drag
//   reads (62_gen_aero: GEN_DRAG.junct). The corner that takes it is the one the body stands over: above a low wing,
//   below a high one, both on a mid wing. Where the ball finds no corner (a parasol, a wing under the belly) nothing
//   is drawn, station by station.
const WF = { NS: 40, NA: 22, NJ: 12, NB: 200, kLE: 0.25, ramp: 0.15, ext: 6.0, sink: 0.0015 };
// the body's section at station z (metres, cage frame): the drawn sheet cut by the plane, its outline read by rays from
// the section's centre (the outermost hit an angle), the +x half from the keel (k 0) to the crown -> [[x, y], ...]
// EDIT-LOCAL (22 Dec 2026, the DC-3 on the user's HP: wfSection was ~170 ms of every build that drew the fillet - each
// of its ~70 sections walked every face of the sheet): THE SHEET'S FACES BUCKETED BY STATION, built once a draw. A face
// is listed in every bucket its [zmin, zmax] touches, in the sheet's own order; a section walks its bucket - every face
// that can cross its plane, in the same order - so the outline is the full walk's to the last bit. A face with a corner
// that is not a finite number is in every bucket (the walk decides, as before). Off: window.EDITLOCAL_OFF.
function wfIndex(mesh) {
  if (typeof window !== 'undefined' && window.EDITLOCAL_OFF) return null;
  const V = mesh.V, F = mesh.F, lo = [], hi = [];
  let zMin = Infinity, zMax = -Infinity;
  for (let i = 0; i < F.length; i++) {
    const q = F[i] && (F[i].v || F[i]); let a = Infinity, b = -Infinity, ok = !!(q && q.length);
    if (ok) for (let k = 0; k < q.length; k++) { const p = V[q[k]], z = p && p[2]; if (typeof z !== 'number' || !Number.isFinite(z)) { ok = false; break; } if (z < a) a = z; if (z > b) b = z; }
    lo.push(ok ? a : NaN); hi.push(ok ? b : NaN);
    if (ok) { if (a < zMin) zMin = a; if (b > zMax) zMax = b; }
  }
  if (!(zMin <= zMax)) return null;
  const NB = 256, bw = (zMax - zMin) / NB || 1, key = z => Math.min(NB - 1, Math.max(0, Math.floor((z - zMin) / bw)));
  const BK = Array.from({ length: NB }, () => []), ODD = [];
  for (let i = 0; i < F.length; i++) {
    if (Number.isNaN(lo[i])) { ODD.push(F[i]); for (const L of BK) L.push(F[i]); continue; }
    for (let b = key(lo[i]), e = key(hi[i]); b <= e; b++) BK[b].push(F[i]);
  }
  // a plane outside the sheet's extent crosses only the odd faces; a plane that is not a number, every face (the walk's tests)
  return { at: zc => Number.isNaN(zc) ? F : (zc < zMin || zc > zMax) ? ODD : BK[key(zc)] };
}
// EDIT-FAST: window.EDITFAST_CHECK = {} makes every indexed section walk every face too and count any outline that is not
// the bucket's own to the bit (sec / miss / first) - GATE EDITFAST's proof, on every section a real build cuts
function wfSection(mesh, FS, z, ix) {
  const r = wfSectionOver(mesh, FS, z, ix ? ix.at(z / FS) : mesh.F), CK = typeof window !== 'undefined' && window.EDITFAST_CHECK;
  if (CK && ix) { const f = wfSectionOver(mesh, FS, z, mesh.F); CK.sec = (CK.sec || 0) + 1;
    if (!wfSame(r, f)) { CK.miss = (CK.miss || 0) + 1; if (!CK.first) CK.first = 'wfSection z ' + z + ': ' + JSON.stringify(r).slice(0, 80) + ' vs ' + JSON.stringify(f).slice(0, 80); } }
  return r;
}
function wfSame(a, b) {
  if (typeof a === 'number' || typeof b === 'number') return Object.is(a, b);
  if (a == null || b == null) return a === b;
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (!wfSame(a[i], b[i])) return false;
  return true;
}
function wfSectionOver(mesh, FS, z, list) {
  const V = mesh.V, F = mesh.F, zc = z / FS, segs = [];
  for (const f of list) {
    const q = f.v || f, n = q.length; let p0 = null, done = false;
    for (let k = 0; k < n && !done; k++) {
      const a = V[q[k]], b = V[q[(k + 1) % n]], da = a[2] - zc, db = b[2] - zc;
      if ((da > 0) !== (db > 0)) { const u = da / (da - db), c = [(a[0] + (b[0] - a[0]) * u) * FS, (a[1] + (b[1] - a[1]) * u) * FS];
        if (p0) { segs.push([p0, c]); done = true; } else p0 = c; }
    }
  }
  if (segs.length < 3) return null;
  let yLo = Infinity, yHi = -Infinity;
  for (const g of segs) for (const q of g) { if (q[1] < yLo) yLo = q[1]; if (q[1] > yHi) yHi = q[1]; }
  const cy = 0.5 * (yLo + yHi), out = [];
  for (let k = 0; k <= WF.NB; k++) {
    const th = -Math.PI / 2 + Math.PI * k / WF.NB, dx = Math.cos(th), dy = Math.sin(th); let r = 0;
    for (const g of segs) {
      const ax = g[0][0], ay = g[0][1] - cy, ex = g[1][0] - g[0][0], ey = g[1][1] - g[0][1], den = dx * ey - dy * ex;
      if (Math.abs(den) < 1e-12) continue;
      const u = (ax * ey - ay * ex) / den, w = (ax * dy - ay * dx) / den;
      if (u > 0 && w >= -1e-9 && w <= 1 + 1e-9 && u > r) r = u;
    }
    out.push(r > 0 ? [r * dx, cy + r * dy] : null);
  }
  // (a ray through an opening in the sheet - a door's cut, an open cockpit - meets nothing: the outline is carried
  //  straight across it from its neighbours; a section mostly open is no section)
  if (out.filter(Boolean).length < 0.7 * out.length || !out[0] && !out.find(Boolean)) return null;
  for (let k = 0; k < out.length; k++) if (!out[k]) { let a = k - 1, b = k; while (b < out.length && !out[b]) b++;
    const A = a >= 0 ? out[a] : out[b], B2 = b < out.length ? out[b] : out[a]; if (!A || !B2) return null;
    for (let q = k; q < b; q++) { const f = (q - a) / (b - a); out[q] = [A[0] + (B2[0] - A[0]) * f, A[1] + (B2[1] - A[1]) * f]; } k = b - 1; }
  return out;
}
// the ball of radius r in the corner between the section B and the wing's surface y = surf(x), on the side `up` (+1:
// the body rises over the wing's top; -1: it hangs under its bottom) -> { C, body, wing } (the centre and the two
// touch points), or null where the ball finds no corner
function wfBall(B, surf, r, up) {
  const n = B.length, at = u => { const k = Math.max(0, Math.min(n - 2, Math.floor(u))), f = u - k; return [B[k][0] + (B[k + 1][0] - B[k][0]) * f, B[k][1] + (B[k + 1][1] - B[k][1]) * f]; };
  const nrm = u => { const k = Math.max(1, Math.min(n - 2, Math.round(u))), a = B[k - 1], b = B[k + 1], tx = b[0] - a[0], ty = b[1] - a[1], L = Math.hypot(tx, ty) || 1; return [ty / L, -tx / L]; };
  const f = u => { const b = at(u), m = nrm(u), cx = b[0] + r * m[0], cy = b[1] + r * m[1], s = surf(cx); return s == null ? null : up * (cy - s) - r; };
  // the corner: where the outline crosses the wing's surface, walking the way `up` points
  let u0 = null;
  for (let i = 1; i < n - 1; i++) { const k = up > 0 ? i : n - 1 - i, s = surf(Math.max(0.02, B[k][0])); if (s == null) continue;
    if (up * (B[k][1] - s) > 0 && B[k][0] > 0.03) { u0 = k; break; } }
  if (u0 == null) { wfBall.why = 'no corner'; return null; }
  let a = u0 - up, fa = f(a);
  for (let i = 0; i < n; i++) {
    const b = a + up * 0.5; if (b < 1 || b > n - 2) { wfBall.why = 'ran off the outline (u0 ' + u0 + ', fa ' + (fa == null ? null : fa.toFixed(3)) + ')'; return null; }
    const fb = f(b); if (fb == null) { wfBall.why = 'no wing under the ball at u ' + b; return null; }
    if (fa != null && fa <= 0 && fb > 0) {
      let lo = a, hi = b; for (let j = 0; j < 24; j++) { const m = 0.5 * (lo + hi), fm = f(m); if (fm == null) return null; if (fm > 0) hi = m; else lo = m; }
      const u = 0.5 * (lo + hi), body = at(u), m = nrm(u), C = [body[0] + r * m[0], body[1] + r * m[1]], s = surf(C[0]);
      if (m[0] < 0.05 || s == null) { wfBall.why = 'inboard normal ' + m[0].toFixed(2); return null; }   // (the ball must stand outboard of the flank)
      return { C, body, wing: [C[0], s] };
    }
    a = b; fa = fb;
  }
  return null;
}
// one plane's fillet (W: that plane's probes and group; tag '' | '2')
function wfDraw(P, mesh, FS, W, tag) {
  const R0 = +P.wgFillet;
  if (!(R0 > 0) || !mesh || !mesh.V || !mesh.F || !W.overAt || !W.underAt || !W.leAt || !W.teAt || !W.group) return;
  // the root: just outboard of the body at the wing's mid chord
  const probe = W.leAt(0.02) || W.leAt(0.3); if (!probe) return;
  const IX = wfIndex(mesh);              // EDIT-LOCAL: the sheet's faces by station, for this draw's sections
  let xr = 0.3;
  { const te0 = W.teAt(0.02) || W.teAt(0.3); if (!te0) return;
    const B = wfSection(mesh, FS, 0.5 * (probe.z + te0.z), IX), ym = 0.5 * (probe.yTop + probe.yBot);
    if (B) { let best = null; for (const q of B) if (best == null || Math.abs(q[1] - ym) < Math.abs(best[1] - ym)) best = q; if (best) xr = Math.max(0.05, best[0]) + 0.04; } }
  const le = W.leAt(xr), te = W.teAt(xr);
  if (!le || !te) return;
  const c = le.z - te.z; if (!(c > 0.2)) return;
  const R = Math.min(0.35, R0) * c, ext = WF.ext * R;
  const te2 = W.teAt(xr + 0.4) || te, dih = ((te2.yTop + te2.yBot) - (te.yTop + te.yBot)) / 2 / 0.4;
  // (the tail lies on the wing's CHORD line carried aft - its upper surface's own slope would dive under the belly)
  const yTE = 0.5 * (te.yTop + te.yBot), slope = (0.5 * (le.yTop + le.yBot) - yTE) / c;
  // THE WING'S SURFACE AT THE ROOT is a LINE across the span at each station (read at the root and 0.4 m out, carried
  // inboard under the body and outboard alike: what the probes meet inside the body is not the wing's surface) and
  // SMOOTH along the chord (the probes fall into a flap's gap and step onto the flap as it hangs: a lone outlier is
  // dropped - the median of five - and the run eased)
  const s01 = i => 0.015 + 0.965 * i / WF.NS;
  const zs = []; for (let i = 0; i <= WF.NS; i++) zs.push(le.z - s01(i) * c);
  const ease = (v, passes) => { for (let q = 0; q < passes; q++) v = v.map((x, i) => i === 0 || i === v.length - 1 ? x : (v[i - 1] + 2 * x + v[i + 1]) / 4); return v; };
  const smooth = probeF => { const raw = zs.map(z => { const a = probeF(xr, z) || probeF(xr + 0.12, z), b = probeF(xr + 0.4, z); return a ? [a.y, b ? (b.y - a.y) / 0.4 : dih] : null; });
    const out = [0, 1].map(q => { let v = raw.map(r => r ? r[q] : null);
      for (let i = 0; i < v.length; i++) if (v[i] == null) { let k = i; while (k < v.length && v[k] == null) k++; v[i] = k < v.length ? v[k] : (i ? v[i - 1] : 0); }
      if (q === 1) { const w = v.slice().sort((a, b) => a - b), md = w[w.length >> 1]; return v.map(() => md); }   // (the span's slope: one figure, the median)
      // the height along the chord: a SECTION's own form fitted by least squares (a0 + a1 sqrt(s) + a2 s + a3 s^2 +
      // a4 s^3: the family every aerofoil's surface is written in), the points that stand off it by more than twice
      // the scatter refused and the fit made again - a flap hanging at rest, a gap, an aileron's cove are not the
      // section, and the fillet lies on the section
      const basis = s => [1, Math.sqrt(s), s, s * s, s * s * s], NBs = 5; let use = v.map(() => true), co = null;
      for (let it = 0; it < 4; it++) {
        const A = Array.from({ length: NBs }, () => new Array(NBs + 1).fill(0));
        v.forEach((y, i) => { if (!use[i]) return; const b = basis(s01(i)); for (let r = 0; r < NBs; r++) { for (let c2 = 0; c2 < NBs; c2++) A[r][c2] += b[r] * b[c2]; A[r][NBs] += b[r] * y; } });
        for (let r = 0; r < NBs; r++) { let pv = r; for (let k = r + 1; k < NBs; k++) if (Math.abs(A[k][r]) > Math.abs(A[pv][r])) pv = k; [A[r], A[pv]] = [A[pv], A[r]];
          if (Math.abs(A[r][r]) < 1e-12) { co = null; break; } for (let k = 0; k < NBs; k++) if (k !== r) { const f = A[k][r] / A[r][r]; for (let c2 = r; c2 <= NBs; c2++) A[k][c2] -= f * A[r][c2]; } co = A; }
        if (!co) break;
        const cf = co.map((row, r) => row[NBs] / row[r]), fit = i => basis(s01(i)).reduce((a, b, r) => a + b * cf[r], 0);
        const res = v.map((y, i) => y - fit(i)), on = res.filter((_, i) => use[i]), sd = Math.sqrt(on.reduce((a, x) => a + x * x, 0) / Math.max(1, on.length));
        const next = res.map(x => Math.abs(x) <= Math.max(0.004, 2 * sd)); co = cf;
        if (next.filter(Boolean).length < 12 || next.every((b, i) => b === use[i])) break; use = next;
      }
      return co ? v.map((_, i) => basis(s01(i)).reduce((a, b, r) => a + b * co[r], 0)) : ease(v, 3); });
    return i => ({ y0: out[0][i], k: out[1][i] }); };
  const topS = smooth(W.overAt), botS = smooth(W.underAt);
  // behind the wing: its two surfaces as the chord's last station read them, carried aft along the chord line and
  // closing on each other - no step where the wing ends
  const zA = zs[WF.NS], hT = topS(WF.NS), hB = botS(WF.NS), ym = 0.5 * (hT.y0 + hB.y0);
  const virt = (z, h) => { const u = Math.max(0, Math.min(1, (zA - z) / Math.max(1e-6, ext))); return { y0: ym + (h.y0 - ym) * (1 - u) + slope * (z - zA), k: h.k }; };
  // THE STATIONS: on the chord the radius grows from kLE x R and eases level into the trailing edge; behind it the
  // radius leaves level and runs out level (an S: the tail closes on the body tangentially, a boat tail, not a cone)
  const sm = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
  const ST = [];
  for (let i = 0; i <= WF.NS; i++) { const s = s01(i); ST.push({ z: zs[i], r: R * (WF.kLE + (1 - WF.kLE) * Math.sin(0.5 * Math.PI * s)) * sm(s / WF.ramp), aft: false, up: topS(i), dn: botS(i) }); }
  // (THE TAIL ENDS WHERE THE BODY LETS IT: walked first at half the radius to find how far aft the body still stands
  //  over the wing's line - a belly that lifts away ends it early - and the radius then runs out exactly there)
  let extU = ext;
  { for (let i = 1; i <= 24; i++) { const z = zA - ext * i / 24, B = wfSection(mesh, FS, z, IX), L = virt(z, hT), Lb = virt(z, hB);
      const ok = B && (wfBall(B, x => L.y0 + L.k * (x - xr), 0.5 * R * (1 - sm(i / 24)) + 0.004, 1) || wfBall(B, x => Lb.y0 + Lb.k * (x - xr), 0.5 * R * (1 - sm(i / 24)) + 0.004, -1));
      if (!ok) { extU = ext * (i - 1) / 24; break; } } }
  if (extU > 0.3 * R) for (let i = 1; i <= WF.NA; i++) { const u = i / WF.NA, z = zA - u * extU; ST.push({ z, r: R * (1 - sm(u)), aft: true, up: virt(z, hT), dn: virt(z, hB) }); }
  for (const s of ST) s.B = wfSection(mesh, FS, s.z, IX);
  const pos = [], idx = [];
  const put = row => { if (row.vAt == null) { row.vAt = pos.length / 3; for (const q of row) pos.push(q[0], q[1], q[2]); } return row.vAt; };   // (not `.at`: that is Array's own)
  // (each row's vertices are written once and shared by the strips either side of it: the normals run smooth)
  const strip = (ra, rb) => { const oa = put(ra), ob = put(rb), n = ra.length;
    for (let j = 0; j < n - 1; j++) idx.push(oa + j, ob + j, oa + j + 1, oa + j + 1, ob + j, ob + j + 1); };
  const edge = {};                                  // the upper sheet's outer edge and body foot, a station (the tail's underside)
  for (const [key, sgn] of [['up', 1], ['dn', -1]]) {
    // 1. the ball, station by station (wfBall on the section as drawn)
    const H = ST.map(s => { if (!s.B || !(s.r > 0.004)) return null; const L = s[key], h = wfBall(s.B, x => L.y0 + L.k * (x - xr), s.r, sgn); if (!h && window.WF_DEBUG && key === 'up') console.log('  miss z ' + s.z.toFixed(2) + ' r ' + s.r.toFixed(3) + ' ' + wfBall.why); return h ? { C: h.C.slice(), body: h.body.slice() } : null; });
    // 2. the longest unbroken run (a lone station either side of a gap is not a fillet)
    let a0 = H.findIndex(Boolean), a1 = H.length - 1; while (a1 >= 0 && !H[a1]) a1--;
    // (a station where the ball found nothing between two that did - a facet's fold, a window's rim - is bridged from
    //  its neighbours: the lines are eased and seated on the skins afterwards anyway; but the body must be there, and
    //  most of the run must have answered)
    if (a0 >= 0) { let got = 0; for (let i = a0; i <= a1; i++) if (H[i]) got++;
      if (got < 0.6 * (a1 - a0 + 1)) a0 = a1 = -1;
      else for (let i = a0; i <= a1; i++) if (!H[i]) { let b = i; while (!H[b]) b++; const A = H[i - 1], B2 = H[b];
        for (let q = i; q < b; q++) { const f = (q - i + 1) / (b - i + 1); H[q] = ST[q].B ? { C: [A.C[0] + (B2.C[0] - A.C[0]) * f, A.C[1] + (B2.C[1] - A.C[1]) * f], body: [A.body[0] + (B2.body[0] - A.body[0]) * f, A.body[1] + (B2.body[1] - A.body[1]) * f] } : null; }
        if (H.slice(i, b).some(h => !h)) { a0 = a1 = -1; break; } i = b - 1; } }
    if (window.WF_DEBUG) console.log('WF' + (tag || '') + ' ' + key + ' valid ' + H.map(h => h ? '#' : '.').join('') + ' run ' + a0 + '-' + a1 + ' xr ' + xr.toFixed(2) + ' y0 ' + [0, 10, 20, 30, 40].map(i => ST[i][key].y0.toFixed(3)).join(',') + ' k ' + ST[20][key].k.toFixed(3) + ' raw ' + [0, 10, 20, 30, 40].map(i => { const h = (key === 'up' ? W.overAt : W.underAt)(xr, zs[i]); return h ? h.y.toFixed(3) : 'null'; }).join(','));
    if (a1 - a0 < 4) continue;
    // 3. THE LINES ARE EASED ALONG THE RUN (the user: "smoother, more continuous lines"): the ball's centre and its
    //    foot on the body are read off a faceted sheet, a section at a time, and wander by a facet from one station to
    //    the next. Each is eased as a curve along the root (sixteen passes of a 1-2-1 mean, the ends held)...
    const n = a1 - a0 + 1, col = (f) => ease(Array.from({ length: n }, (_, i) => f(H[a0 + i])), 16);
    const Cx = col(h => h.C[0]), Cy = col(h => h.C[1]), Bx = col(h => h.body[0]), By = col(h => h.body[1]);
    const rowsOut = [];
    for (let q = 0; q < n; q++) {
      const s = ST[a0 + q], L = s[key], B = s.B, surf = x => L.y0 + L.k * (x - xr);
      // ...then SEATED again: the wing's foot straight onto the wing's line under the eased centre, the body's foot
      // onto the section as drawn, along the ray from the centre through the eased foot
      const C = [Cx[q], surf(Cx[q]) + sgn * s.r];
      const dx = Bx[q] - C[0], dy = By[q] - C[1], dl = Math.hypot(dx, dy) || 1, ux = dx / dl, uy = dy / dl;
      let tHit = null, kHit = 0;
      for (let k = 0; k < B.length - 1; k++) { const ax = B[k][0] - C[0], ay = B[k][1] - C[1], ex = B[k + 1][0] - B[k][0], ey = B[k + 1][1] - B[k][1], den = ux * ey - uy * ex;
        if (Math.abs(den) < 1e-12) continue; const tt = (ax * ey - ay * ex) / den, w = (ax * uy - ay * ux) / den;
        if (tt > 0 && w >= -1e-6 && w <= 1 + 1e-6 && (tHit == null || tt < tHit)) { tHit = tt; kHit = k; } }
      const P0 = tHit != null ? [C[0] + ux * tHit, C[1] + uy * tHit] : [Bx[q], By[q]];
      const P1 = [C[0], surf(C[0])];
      // the body's own direction at the foot (over five samples: not one facet's)
      const ka = Math.max(0, kHit - 2), kb = Math.min(B.length - 1, kHit + 3); let tbx = B[kb][0] - B[ka][0], tby = B[kb][1] - B[ka][1];
      { const tl = Math.hypot(tbx, tby) || 1; tbx /= tl; tby /= tl; if ((P1[0] - P0[0]) * tbx + (P1[1] - P0[1]) * tby < 0) { tbx = -tbx; tby = -tby; } }
      // the wing's own direction at its foot, toward the body
      let twx = -1, twy = -L.k; { const tl = Math.hypot(twx, twy); twx /= tl; twy /= tl; }
      // 4. THE BLEND: a conic from foot to foot, tangent to the body at one and to the wing at the other - its control
      //    point where the two tangents cross, its weight a circle's (exactly the ball's arc where the feet stand
      //    equally far from that point)
      const den = tbx * twy - tby * twx; let Q;
      if (Math.abs(den) > 1e-6) { const tq = ((P1[0] - P0[0]) * twy - (P1[1] - P0[1]) * twx) / den; Q = [P0[0] + tbx * tq, P0[1] + tby * tq]; }
      if (!Q || !isFinite(Q[0]) || Math.hypot(Q[0] - P0[0], Q[1] - P0[1]) > 6 * s.r) { const mx = 0.5 * (P0[0] + P1[0]), my = 0.5 * (P0[1] + P1[1]); Q = [mx + 0.6 * (mx - C[0]), my + 0.6 * (my - C[1])]; }   // (tangents all but parallel: the chord's middle pushed into the corner)
      const ch = Math.hypot(P1[0] - P0[0], P1[1] - P0[1]) || 1e-6, l0 = Math.hypot(Q[0] - P0[0], Q[1] - P0[1]) || 1e-6;
      const wq = Math.max(0.3, Math.min(1, ((Q[0] - P0[0]) * (P1[0] - P0[0]) + (Q[1] - P0[1]) * (P1[1] - P0[1])) / (l0 * ch)));
      const row = [];
      for (let m = 0; m <= WF.NJ; m++) { const u = m / WF.NJ, b0 = (1 - u) * (1 - u), b1 = 2 * u * (1 - u) * wq, b2 = u * u, bw = b0 + b1 + b2;
        row.push([(b0 * P0[0] + b1 * Q[0] + b2 * P1[0]) / bw, (b0 * P0[1] + b1 * Q[1] + b2 * P1[1]) / bw, s.z]); }
      // (the feet a hair into what they stand on: an edge, never two coplanar faces)
      row[0] = [P0[0] - ux * WF.sink, P0[1] - uy * WF.sink, s.z]; row[WF.NJ] = [P1[0], P1[1] - sgn * WF.sink, s.z];
      row.aft = s.aft; row.i = a0 + q;
      if (s.aft) { let xb = P0[0]; const yv = P1[1];                      // the body at the edge's own height (the tail's underside)
        for (let k = 0; k < B.length - 1; k++) if ((B[k][1] - yv) * (B[k + 1][1] - yv) <= 0 && B[k + 1][1] !== B[k][1]) { xb = B[k][0] + (B[k + 1][0] - B[k][0]) * (yv - B[k][1]) / (B[k + 1][1] - B[k][1]); break; }
        row.under = [Math.min(xb, P1[0]), yv, s.z]; }
      rowsOut.push(row);
    }
    for (let q = 0; q < n - 1; q++) strip(rowsOut[q], rowsOut[q + 1]);
    // the run's two ends: the sheet runs out to a point on the body, half a station on
    { const f = rowsOut[0], l = rowsOut[n - 1], dzf = Math.abs(rowsOut[1][0][2] - f[0][2]), dzl = Math.abs(l[0][2] - rowsOut[n - 2][0][2]);
      strip(f.map(() => [f[0][0], f[0][1], f[0][2] + 0.5 * dzf]), f); strip(l, l.map(() => [l[0][0], l[0][1], l[0][2] - 0.5 * dzl])); }
    edge[key] = rowsOut;
  }
  // behind the trailing edge: the tail's underside, closed from the upper sheet's outer edge to the lower sheet's
  // (where there is one at that station) or flat to the body
  if (edge.up) { const U = edge.up, D = {}; if (edge.dn) for (const r of edge.dn) D[r.i] = r;
    for (let q = 0; q < U.length - 1; q++) { const a = U[q], b = U[q + 1]; if (!b.aft) continue;
      const da = D[a.i], db = D[b.i], ea = a[WF.NJ], eb = b[WF.NJ];
      strip([ea, da ? da[WF.NJ] : (a.under || ea)], [eb, db ? db[WF.NJ] : (b.under || eb)]); } }
  if (!idx.length) return;
  const nV = pos.length / 3;
  for (let i = 0; i < nV; i++) pos.push(-pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]);
  const nI = idx.length; for (let i = 0; i < nI; i += 3) idx.push(nV + idx[i], nV + idx[i + 2], nV + idx[i + 1]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const mat = (window.CAGE_SECMAT && window.CAGE_SECMAT('wingSkin', { surf: 0, fieldM: 1, struct: 0, side: THREE.DoubleSide })) || wingMat('main');
  const m = new THREE.Mesh(g, mat); m.name = 'edWingFillet' + (tag || '');
  W.group.add(m);
  if (window.WF_DEBUG) console.log('WF' + (tag || '') + ' root x ' + xr.toFixed(2) + ' chord ' + c.toFixed(2) + ' R ' + R.toFixed(3) + ' up ' + (edge.up ? edge.up.length : 0) + ' dn ' + (edge.dn ? edge.dn.length : 0) + ' tris ' + idx.length / 3);
}

const wingPost = ctx => {
  if (prevPost) prevPost(ctx);
  const { scene, spec, mesh, P, stat } = ctx;
  dispose(group); group = null;
  dispose(group2); group2 = null;
  // OPENORDER (25 Dec, regroup-1 S3: Baron, The Bee, the Darts, Risen, PA-28 opened after the Twin Otter v2, the
  // Christen Eagle after the PC-6 on Wiplines - each flew a bracing.strutAt it never stated): the picked strut pillar is
  // THIS build's. It was cleared only where the struts are drawn, so a strut-less or cantilever build kept the last
  // aeroplane's pick in CAGE_WING.strutPil and the join wrote its station into the new spec. Every build starts with none.
  STRUT_PIL = null;
  // G133: no wing, no contract — a stale CAGE_WING would hand the gear
  // layer an underside probe for a wing that is no longer there
  if (!P.wingOn) { window.CAGE_WING = null; drawBooms(scene, P, null, null); return; }
  const FS = (CG2 && CG2.CAGE_UNIT || 1) * (P.planeScale || 1);

  // the game spec: defaults + the panel's wing — everything else rides
  // the generator's own defaults (its fuselage is built and discarded;
  // only the wing subset is kept). The NACA digits and the tip chord
  // compose exactly as the garage's own @ knobs do.
  // G59.2: the airframe contract, hoisted — the frame this layer builds
  // needs the BUILT cabin, not the generator's default one (see below).
  const AF = GG && GG.cageAirframe ? GG.cageAirframe(mesh, FS) : null;
  const gspec = wingGSpec(P);
  // WS-129: the struts on the main axles need the preview frame's gear to be the build's (plain wheels, its height):
  // the frame then roots each strut on an axle node (61_gen_frame STRUT_AXLE), and the drawn foot stands on the axle the
  // gear layer drew (axleMount below; the page builds the gear first for it)
  if (strutAxleOf(P)) {
    let G0 = null;
    try { G0 = window.GARAGE_SPEC && window.GARAGE_SPEC.get && window.GARAGE_SPEC.get(); } catch (e) {}
    const g0 = (G0 && G0.gear) || {};
    gspec.gear = Object.assign({}, gspec.gear, {
      type: g0.type === 'tricycle' ? 'tricycle' : 'taildragger',
      ...(Number.isFinite(+g0.y) && g0.y != null ? { y: +g0.y } : {}) });
  }
  // THE STRUT LANDS ON THE BUILT CABIN (G59.2, user: "the wing struts do
  // not land where they should... the reference for hook points should be
  // the internal structure"). The comment above is the bug: with only the
  // wing rows, the frame drawn here carries the GENERATOR'S DEFAULT cabin
  // (halfW 0.36) while the built one measured 0.59 — so the lift strut's
  // foot hung 0.23 m inboard and 0.19 m above the cabin's own lower
  // longeron, attached to nothing. Measured off the same airframe contract
  // the gear and the join use, so all three agree.
  if (AF) {
    const zc0 = (spec && spec.ring && spec.ring.z != null ? spec.ring.z : 2.0) * FS;
    const zs0 = Math.max(AF.z0 + 0.05, Math.min(AF.z1 - 0.05, zc0 - 0.3));
    const hw0 = AF.halfWAt(zs0);
    const hh0 = AF.surf(zs0, Math.PI)[1] - AF.surf(zs0, 0)[1];
    if (hw0 > 0.05 && hh0 > 0.2) gspec.cabin = { halfW: hw0, h: hh0 };
  }
  // G3050: AT MOST TWO PASSES - the second only when the second plane's
  // drawn root would stand outside the flown root heights (below)
  let def, pay, N2, wf, WN, toBody, rootF, refP, yAnchor, keelY = null, dy, dyWin = null, held2 = null;
  const S2 = spec || {};
  const zCab = (S2.ring && S2.ring.z != null ? S2.ring.z : 2.0) * FS;
  const YR = wingYRootEnv();
  for (let pass = 0; pass < 2; pass++) {
  try {
    const RS = resolveSpec(gspec);        // -> {spec, auto}
    const fr = genFrame(RS.spec);
    def = Object.assign({ spec: RS.spec }, fr);
    // G67.1: the WING, not the whole aeroplane. This asked genSkin for a
    // complete aircraft and threw all of it away but the wing — which is
    // also what kept the old generated skin alive long after the cage had
    // replaced every other part of it.
    pay = genWing(def);
  } catch (e) {
    if (stat) stat.textContent += '  ·  wing: ' + e.message;
    return;
  }
  N2 = def.nodes; wf = def.parts.wf;
  WN = new Set();
  for (const side of [wf.L, wf.R]) if (side)
    for (const arr of [side.F, side.R]) if (arr)
      for (const i of arr) WN.add(i);
  if (!WN.size) { if (stat) stat.textContent += '  ·  wing: no spar nodes'; return; }

  toBody = bodyFrameOf(def);
  // anchors: root LE at the cage's cabin-front station, root height on
  // the deck (high) / keel band (low) — the fin's own anchoring move,
  // read through the gear module's airframe contract
  // def nodes are already body-frame — only the EMITTED skin went through
  // the rest transform, which is what toBody undoes per vertex
  rootF = wf.R && wf.R.F && wf.R.F.length ? wf.R.F[0] : null;
  refP = rootF != null ? N2[rootF].p : [0, 0, 0];
  yAnchor = refP[1];
  if (AF) {
    const zs = Math.max(AF.z0 + 0.05, Math.min(AF.z1 - 0.05, zCab - 0.3));
    const deckY = AF.surf(zs, Math.PI)[1];
    keelY = AF.surf(zs, 0)[1];
    const pos = Math.round(P.wgPos);
    yAnchor = pos === 2 ? keelY + 0.22 * (deckY - keelY)  // low: belly band
      : pos === 1 ? keelY + 0.55 * (deckY - keelY)        // mid: the waist
      : pos === 3 ? deckY + 0.01 + (+P.wgParaH || 0.45)   // parasol: the cabane
      : deckY + 0.01;                                     // high: the deck
  }
  // G3050: THE ROOT HEIGHT DRAWN IS THE ROOT HEIGHT THAT FLIES. The join reads
  // each plane's root height back off this drawing (yRoot over the keel datum,
  // G266.1 / the biplane audit) and clampWing holds it to YR: a parasol on a
  // tall cabin at the top of its rows was drawn 3.72 m over the keel and flew
  // at 3.00. The up / down nudge is held to the window that keeps the root
  // inside (the join's keel datum is this keelY: the same station).
  dyWin = YR && keelY != null ? [YR[0] - (yAnchor - keelY), YR[1] - (yAnchor - keelY)] : null;
  dy = clampTo(P.wgDy || 0, dyWin);
  // ...and the second plane's: its root stands where the frame puts it off
  // the first (the pair's gap, its cabane, its place.dy nudge); out of the
  // window, its nudge is moved by the overshoot and the frame made again
  const PL1x = +P.w2On && def.parts.planes && def.parts.planes[1];
  const r2 = PL1x && PL1x.wf && PL1x.wf.R && PL1x.wf.R.F ? PL1x.wf.R.F[0] : null;
  if (pass > 0 || !YR || keelY == null || r2 == null || !gspec.wings[1]) break;
  const y2 = yAnchor + (N2[r2].p[1] - refP[1]) + dy - keelY;   // nodeCage's map (rootYOf, the join's wingY2)
  const shift = clampTo(y2, YR) - y2;
  if (!(Math.abs(shift) > HELD_EPS)) break;
  const pd = gspec.wings[1].place || (gspec.wings[1].place = { dx: 0, dy: 0 });
  held2 = { asked: +P.w2Dy || 0, wrote: (+pd.dy || 0) + shift };
  pd.dy = held2.wrote;
  }
  // G3050: the nudge DRAWN is the nudge that flies (wingDxWindow above);
  // the join reads it back from the anchor
  const dxWin = wingDxWindow(P, spec);
  const dx = clampTo(P.wgDx || 0, dxWin);
  // ...and the rows say the station and heights drawn (the build is already
  // the written P's: re-run with it, the layer draws the same wing). The
  // chain records the old reads, so the next build re-runs this layer once;
  // the sliders follow now.
  let wrote = false;
  const writeRow = (k, v) => {
    if (!(Math.abs((+P[k] || 0) - v) > HELD_EPS)) return;
    HELD[k] = { asked: +P[k] || 0, wrote: v };
    P[k] = v; wrote = true;
  };
  writeRow('wgDx', dx);
  writeRow('wgDy', dy);
  if (held2) writeRow('w2Dy', def.spec.wings[1] && def.spec.wings[1].place
    ? +def.spec.wings[1].place.dy || 0 : held2.wrote);
  if (wrote) {
    const U = window.CAGE_UI;
    if (U && typeof U.syncSliders === 'function') try { U.syncSliders(); } catch (e) {}
  }
  // body (x aft, z lateral) -> cage (z forward, x lateral, y shared)
  const toCage = p0 => {
    const p = toBody(p0);
    return [p[2],
            yAnchor + (p[1] - refP[1]) + dy,
            zCab - (p[0] - refP[0]) + dx];
  };

  // THE HUB: the centre section swallows the rod (hubHump) - the skin's own vertices moved, before any mesh is made of them
  HUB_HUMP = hubHump(pay.groups, toCage, P);

  // wing verts bind to spar nodes ONLY; a face is wing iff all its verts do
  const G_INFL = typeof GEN_INFL === 'number' ? GEN_INFL : 4;
  const wingVert = g => i => {
    let any = false;
    for (let k = 0; k < G_INFL; k++) {
      const w = g.ww[i * G_INFL + k];
      if (w > 1e-6) {
        if (!WN.has(g.wi[i * G_INFL + k])) return false;
        any = true;
      }
    }
    return any;
  };

  group = new THREE.Group();
  // NAMED for the editor (G76/G77): the part table says which layer a
  // part lives in, and G79's raycast resolves a hit to a part through
  // that. One string, no behaviour.
  group.name = 'cageLayer:wing';
  const WIRE = !!(document.getElementById('wire') &&
                  document.getElementById('wire').checked);
  const ex = Math.max(0, P.explodeD || 0) * FS;
  const add = (parts, cl, mat, offset) => {
    const pr = parts && parts[cl];
    if (!pr) return null;
    const o = WIRE ? new THREE.LineSegments(pr.wire, wireMat(cl === 'x' ? '' : cl))
                   : new THREE.Mesh(pr.geo, mat);
    // RETRACT G5: the skin's own meshes are the ones a wheel well is cut into (_cage_ui wellApply, after the gear)
    if (o.isMesh && (cl === 'main' || cl === 'centre' || cl === 'tip' || cl === 'stol')) o.userData.wingSkin = cl;
    if (o.isMesh && pr.wire) o.userData.wireGeo = pr.wire;          // (the quads' own edges: quickshot --wire)
    if (offset) o.position.set(offset[0], offset[1], offset[2]);
    group.add(o);
    return pr;
  };
  const gs = pay.groups;
  let faces = 0;
  // the skin splits into MAIN / CENTRE SECTION / TIPS by station (body
  // |z| against the root station and the tip bow's start)
  const zRoot = def.parts.zRoot || 0;
  const W2 = def.spec.wing || {};
  const tipOn = (W2.tipR || 0) > 1e-6;
  const tipZ = tipOn ? W2.tipZ : Infinity;
  // ---- THE WING'S SURFACE FIELD (G68.1) ----------------------------------
  // The same four numbers the cage carries (G66), read off the wing's own
  // structure rather than a lattice — and the MEANING is preserved exactly,
  // which is what lets one shader draw both:
  //
  //   .x  sL  metres SPANWISE from the root      (ribs are spaced along it)
  //   .y  sC  metres CHORDWISE from the LE       (spars run along it)
  //   .z  st  station: INTEGER AT EVERY RIB      (fraction between)
  //   .w  lv  rail:    0 at the FRONT SPAR, 1 at the REAR SPAR
  //
  // So a rib is an integer station and a spar is an integer rail, exactly as
  // a bulkhead and a longeron are on the fuselage. The leading edge falls at
  // lv ~= -0.3 and the trailing edge at ~1.7, because the spars are at 0.15
  // and 0.65 chord and the coordinate is linear in chord.
  //
  // THE RIB STATIONS ARE THE ONES THE MASS MODEL PAID FOR. `parts.ribZ`
  // (G66) is emitted by 61_gen_frame.js from its own "one rib every 0.4 m"
  // rule — the same rule that bills their mass. garage.js used to carry
  // GEN_RIBS = 13, right for the default Cub's semispan and wrong for every
  // other, and the tapes drifted off the ribs on any other wing.
  //
  // genSkin's PANEL uv is where chord and span come from: u is the chord
  // fraction (0 at the LE) and v is 0.53 + 0.44 * spanFraction — that zone
  // contract is declared in 63_gen_skin.js and has not moved since G5.
  const PT = def.parts || {};
  // DEDUPED, and it matters: genLattice walks the spar panels once per side,
  // so every rib station appears TWICE in the list. Sorted-with-duplicates
  // the walk below counts two stations per rib and the tapes come out at
  // HALF the real pitch — 0.18 m instead of the 0.367 m the mass model
  // billed. Measured on the stock wing: st ran 0..22 where there are 11 ribs.
  const ribZ = (PT.ribZ || []).slice().sort((a, b) => a - b)
    .filter((z, i, A) => i === 0 || z - A[i - 1] > 1e-4);
  const sparF = PT.sparFront != null ? PT.sparFront : 0.15;
  const sparR = PT.sparRear != null ? PT.sparRear : 0.65;
  const sparSpan = Math.max(1e-4, sparR - sparF);
  // A FENCE'S FIELD IS LAID ON ITS SIDE (24 Dec, the user on the fences: "are they properly mapped on the sides? There's a
  // stray line, suggesting top mapping"). The wing's field is (span, chord), and a plate standing at one station has one
  // span all the way up: every vertical line on its face read ONE point of the wing - a projection from above, a paint
  // edge or a structure line drawn top to foot. genWing reports each fence vertex's height up its plate (pay.stol.fenceH,
  // in the ranges' order), so the plate's x runs UP it from its station (the span it stands at, plus the height) and its
  // y along its own chord; its rib index sits mid-bay (no rib drawn across a plate), its rail as its chord coordinate
  // makes it (0.30-0.60 of the chord, clear of both spars)
  const FEN = (pay && pay.stol && pay.stol.fence && pay.stol.fenceH) ? { R: pay.stol.fence, H: pay.stol.fenceH } : null;
  const fenceH = i => { if (!FEN) return null; let off = 0;
    for (const [a, b] of FEN.R) { if (i >= a && i < b) { const h = FEN.H[off + i - a]; return h == null ? null : h; } off += b - a; }
    return null; };
  const wingField = g => {
    if (!g.uv) return null;
    return (i, cl) => {
      const cf = g.uv[i * 2];                        // chord fraction, 0 = LE
      const zb = toBody([g.pos[i*3], g.pos[i*3+1], g.pos[i*3+2]])[2];
      const az = Math.abs(zb);
      const chord = PT.chordAt ? PT.chordAt(az) : 1;
      const fh = g === pay.groups.skin ? fenceH(i) : null;
      if (fh != null) {
        let k = 0; while (k < ribZ.length && ribZ[k] < az) k++;
        return [az - zRoot + fh, cf * chord, k + 0.5, (cf - sparF) / sparSpan];
      }
      // THE CENTRE SECTION HAS ITS OWN SPAN COORDINATE (G214, the user: "the
      // central part is not correctly mapped"). It is ONE loft bay between
      // the two root rows, and both rows sit at |z| = zRoot — so a field
      // built from |z| was 0 at both ends and CONSTANT across the metre
      // between them (measured: sL 0.00..0.00, st -1..-1 on 182 vertices),
      // and the detail sheet stretched into spanwise stripes. The class is
      // known here (pickParts buckets per class and the root vertices are
      // duplicated per bucket), so the centre takes the SIGNED z: 0 at the
      // right root, continuous with that panel, -2 zRoot at the left — the
      // one seam sits under the fuselage. The rib index runs at the first
      // bay's pitch across it, which is what a carry-through has.
      if (cl === 'centre') {
        const s = zb - zRoot;
        const bay = ribZ.length ? Math.max(1e-6, ribZ[0] - zRoot) : 1;
        return [s, cf * chord, s / bay, (cf - sparF) / sparSpan];
      }
      // st: which rib bay, and where inside it. Ribs are NOT evenly spaced
      // across the whole span — 61_gen_frame divides each panel separately —
      // so this walks the real list rather than dividing by a mean pitch.
      let st = 0;
      if (ribZ.length) {
        let k = 0;
        while (k < ribZ.length && ribZ[k] < az) k++;
        const lo = k > 0 ? ribZ[k - 1] : zRoot;
        const hi = k < ribZ.length ? ribZ[k] : ribZ[ribZ.length - 1];
        const d = hi - lo;
        st = k + (d > 1e-6 ? (az - hi) / d : 0);
      }
      return [az - zRoot, cf * chord, st, (cf - sparF) / sparSpan];
    };
  };

  // ---- THE LANDING-LIGHT BAY (G96) ---------------------------------------
  // THE WING IS REALLY CUT, and along its own geometry: the bay is a band of
  // the D-NOSE — forward of the front spar, between two stations — and the
  // faces in it are not drawn as covering at all. What goes in the hole is
  // THE SAME FACES, re-drawn as glass, which is why the lens follows the
  // profile exactly and cannot come adrift when the aerofoil, the taper or
  // the washout moves: it IS the wing's surface, in a different material.
  //
  // The bay is declared by the LIGHT layer (window.CAGE_LIGHT_BAY) because
  // that layer has to put a lamp in the hole this one makes. Two descriptions
  // of one bay would be a lamp behind solid skin.
  // resolved against the panel FIRST — this layer runs before the light
  // layer's own build, so reading the declaration raw gets the defaults
  if (typeof window !== 'undefined' && window.CAGE_BAY_FROM_P && window.CAGE_UI)
    window.CAGE_BAY_FROM_P(window.CAGE_UI.P);
  const BAY = (typeof window !== 'undefined' && window.CAGE_LIGHT_BAY) || null;
  // THE BAY IS CUT WHEN THE LAMP IS FITTED, NOT WHEN IT IS SWITCHED ON (G98,
  // user: "it appears only when I turn some lights on"). A landing light is a
  // hole in the wing whether or not anybody has flicked the switch — gating
  // the geometry on the switch made the wing change shape when you turned the
  // light on, which is a thing no aeroplane does.
  const bayOn = !!(BAY && window.CAGE_UI && +window.CAGE_UI.P.lightOn);
  const semiW = (def.spec.geom && def.spec.geom.semi) || 5;
  const bayZ = semiW * (BAY ? BAY.frac : 0.24);
  const uOf = vs => {
    const g2 = gs.skin;
    if (!g2 || !g2.uv) return 1;
    let u = 0;
    for (const i of vs) u += g2.uv[i * 2] / vs.length;
    return u;                            // chord fraction, 0 at the LE
  };
  // THE CUT SNAPS TO THE WING'S OWN ROWS, and that is the user's instruction
  // ("preferably along existing geometry") arriving as an arithmetic fact
  // rather than a preference. A wing is LOFTED at discrete spanwise stations,
  // so the face centroids form a discrete set; a metre-wide band asked for a
  // cut BETWEEN two rows and got nothing at all — 500 faces passed the chord
  // test, none passed the span test, and the bay came out empty with every
  // number in it correct.
  //
  // So the rows are collected first and the bay takes the nearest ones. The
  // cut then follows edges the loft already has, which is the only way the
  // lens can share the covering's vertices exactly.
  let bayAt = null;
  const bayRows = (() => {
    if (!bayOn || !gs.skin) return null;
    const g2 = gs.skin, idxA = g2.idx, seen = new Map();
    const raw2 = i => [g2.pos[i*3], g2.pos[i*3+1], g2.pos[i*3+2]];
    for (let t = 0; t < idxA.length; ) {
      const a2 = idxA[t], b2 = idxA[t+1], c2 = idxA[t+2];
      const isQ = t + 5 < idxA.length && idxA[t+3] === a2 && idxA[t+4] === c2;
      const vs2 = isQ ? [a2, b2, c2, idxA[t+5]] : [a2, b2, c2];
      t += isQ ? 6 : 3;
      const cen2 = [0, 0, 0];
      for (const i of vs2) { const p2 = raw2(i);
        cen2[0] += p2[0] / vs2.length; cen2[1] += p2[1] / vs2.length;
        cen2[2] += p2[2] / vs2.length; }
      const az2 = Math.abs(toBody(cen2)[2]);
      const k2 = Math.round(az2 * 1e4);
      if (!seen.has(k2)) seen.set(k2, az2);
    }
    const rows = [...seen.values()].sort((x, y) => x - y);
    if (!rows.length) return null;
    // the rows inside the declared band — at least one row, so the bay is
    // never empty. Since G189 the loft cuts a row at each EDGE of the band
    // (`cuts` on the wing spec, from this same declaration), so the face
    // rows between them are the band and nothing outside it: the width is
    // the width asked for, not the nearest whole loft strip.
    let best = rows[0];
    for (const r of rows) if (Math.abs(r - bayZ) < Math.abs(best - bayZ)) best = r;
    const keep = rows.filter(r => Math.abs(r - bayZ) <= BAY.half + 1e-6);
    const use = keep.length ? keep : [best];
    // THE STATION IT ACTUALLY SNAPPED TO, not the one it was asked for. The
    // light layer puts a lamp behind this bay and has to use the row the cut
    // landed on, or the two end up a subdivision apart.
    bayAt = use.reduce((t, r) => t + r, 0) / use.length;
    return new Set(use.map(r => Math.round(r * 1e4)));
  })();
  // THE RIB CAPS ARE THEIR OWN CLASSES (A7, 2026-09-21, the user: "the flat
  // face at the end of the wing with the cut parameter, and the central
  // portion with the cut central section ... strange mapping or no mapping"
  // - "a full longeron or at least a bolted metal plate" at the root, "what
  // is proper on the wing far end"). genCapLoft closes the loft's first and
  // last rows with a fan in the SKIN mesh: the face's vertices are the
  // row's, so its field has one span coordinate across the whole face and
  // the grammar smears; and welded to the skin, computeVertexNormals rolled
  // the edge - the face read as a soft bevel. A cap is a primitive whose
  // vertices all sit at one span station: root (the cut centre's face) or
  // tip (a square or clipped tip's end rib). Each takes its own bucket -
  // its own vertices, a hard edge - and its own dressing below.
  const zTipEnd = (() => { let m = 0; for (let i = 0; i < gs.skin.nv; i++) {
    const az = Math.abs(toBody([gs.skin.pos[i*3], gs.skin.pos[i*3+1], gs.skin.pos[i*3+2]])[2]); if (az > m) m = az; } return m; })();
  // ...and only where the face SHOWS: a cut-away centre's root faces, a
  // square or clipped tip's end rib. Every other cap stays in its skin
  // class (GATE CLIP measures fittings against closed skins; a lone fan
  // inside a solid centre section is not a surface anything sits on).
  const capsRoot = (['solid', 'glass', 'open', 'cutout', 'foreCut', 'topGlass', 'topFuselage', 'removed'][Math.round(P.wgCentre) || 0]) === 'removed';
  const capsTip = ['square', 'clipped'].includes(TIP_KEYS[Math.round(P.wgTip) || 0]);
  const capOf = vs => {
    if (!vs || vs.length < 3 || (!capsRoot && !capsTip)) return null;
    let lo = 1e9, hi = -1e9;
    for (const i of vs) {
      const az = Math.abs(toBody([gs.skin.pos[i*3], gs.skin.pos[i*3+1], gs.skin.pos[i*3+2]])[2]);
      if (az < lo) lo = az; if (az > hi) hi = az;
    }
    if (hi - lo > 2e-4) return null;              // a skin face spans stations
    if (capsRoot && Math.abs(lo - zRoot) < 2e-3) return 'capRoot';
    if (capsTip && Math.abs(hi - zTipEnd) < 2e-3) return 'capTip';
    return null;
  };
  // G2829: THE STOL DEVICES ARE THEIR OWN LIVERY SECTION (aeroskin wingStol, following the wing until repainted):
  // genWing reports the skin vertex ranges its STOL block emitted (the slat, the cuff, the VGs, the fences, the
  // endplates); a face all of whose vertices are in one is 'stol'. No ranges, no class: the wing it always was
  const STOLR = (pay && pay.stol && pay.stol.skin) || null;
  const inStol = i => { for (const [a, b] of STOLR) if (i >= a && i < b) return true; return false; };
  const skinClass = (cen, vs) => {
    if (STOLR && vs && vs.length && vs.every(inStol)) return 'stol';
    const cap = capOf(vs);
    if (cap) return cap;
    const az = Math.abs(toBody(cen)[2]);
    // the bay first: it is a hole in whatever class it falls in
    // ONE BAY PER SIDE, not one spanning both (G98). The class used to be a
    // single 'lamp' collecting both wings, so its bound was centred on the
    // fuselage and a lamp placed from it landed on the centreline. Splitting
    // by the SIGN of the span coordinate gives each side its own hole, its own
    // lens and its own bound — and makes the two switchable apart, which the
    // single class could never be.
    // CESSNA-REFIT (16 Nov, the user: "an option for having a single one, because I think that's what the Cessna has"):
    // li_baySide picks the wing the bay is cut in - 0 (absent) both, 1 the R bay alone (+x: the PORT wing), 2 the L (starboard); the other
    // wing keeps its skin (and the light layer, placing a lamp per bay it finds, fits none there)
    if (bayRows && vs && bayRows.has(Math.round(az * 1e4)) &&
        uOf(vs) < BAY.chord) {
      const sdB = toBody(cen)[2] >= 0 ? 'lampR' : 'lampL', one = Math.round(+P.li_baySide || 0);
      if (one !== 3 && !(one === 1 && sdB === 'lampL') && !(one === 2 && sdB === 'lampR')) return sdB;   // (3: no bay - QOL 2 Dec)
    }
    if (az <= zRoot + 1e-3) return 'centre';
    if (tipOn && az >= tipZ - 1e-3) return 'tip';
    return 'main';
  };
  // THE LENS: the covering's own material family, made glass. Not the cabin
  // glazing — a landing-light lens is a thick clear moulding, not a window,
  // and it has to read as one when the lamp behind it is off.
  // ---- THE BAY'S INTERIOR CAGE (G98) --------------------------------------
  // A landing light does not open into the whole wing: it sits in a little
  // box with an AFT WALL and SIDE WALLS, and without one you look straight
  // through the aeroplane. `bayCage` below builds it — a quad and two ribs,
  // all three taken from the cut's own boundary, so the side walls carry the
  // aerofoil profile by construction and the whole thing follows the wing
  // when the wing changes. A hand-built box could not.
  // FLAGGED aeroskin, or the G38 understudy replaces it with flat grey and the
  // bay reads as a big pale trough instead of the dark box it is — which is
  // exactly how it first came out.
  const bayMat = () => {
    const m = new THREE.MeshStandardMaterial({ userData: { progOwner: 'aircraft / wing / landing light bay' },
      color: 0x15171b, roughness: 0.42, metalness: 0.10,
      side: THREE.DoubleSide });
    m.userData.aeroskin = 1;
    return m;
  };
  // THE BAY'S CAGE IS A QUAD AND TWO PROFILES (G98, the user's own drawing:
  // "Mine is a quad, and 2 plane following the leading edge profile, and
  // done, no need for fancy").
  //
  // The first attempt offset every cut face inward along its own normal and
  // bridged the boundary — a shell. It was wrong twice over: on a band that
  // WRAPS THE LEADING EDGE the upper and lower offsets run at each other and
  // cross, and even where they do not, the result is a curved trough that
  // intersects the lamp. A lamp bay in a real wing is not a moulding. It is
  // the back of the D-nose closed off: a flat rib at each end cut to the
  // aerofoil, and a plate across the back of them.
  //
  // All three come from the cut's OWN BOUNDARY — the edges used once — so the
  // cage follows whatever the aerofoil, the taper and the washout are doing
  // without being told any of it.
  // G316 / G381: THE LENS'S JOINT — the cut's boundary loop (the edges used
  // once on the welded lens) chained into a closed ring and SWEPT AS THE
  // WINDOWS' OWN STRIP (cageJointSweep, factored out of cageRims: the flat
  // riveted retaining strip, rimW / rimRise / rimRivet / rimArc / rimSides,
  // in the `joint` section's material). G316 swept a round tube here and it
  // only ever wore ONE RIB: the loft leaves a zero-length edge at the
  // leading-edge seam of each rib (a degenerate triangle, two vertices
  // welded to one), the walker took that self-loop as its next step, met
  // its own vertex and stopped — the user: "very bad joint treatment on the
  // wing cut lights ... I just wanted a joint on the outline of the
  // transparent piece ... in the style of the window joints, metallic with
  // rivets". Self-loops are skipped now, so the walk goes all the way
  // round: inboard rib, the aft edge under the wing, outboard rib, the aft
  // edge over it. The normals are the lens's own, summed per welded vertex.
  // `unit` = FS: the outline is in metres, the cage's rivet floor in cage
  // units. Null when the lens has no usable boundary (nothing is drawn).
  function lensStrip(geo, P, FS) {
    const src = geo.getAttribute('position'), idx = geo.getIndex();
    const nrmA = geo.getAttribute('normal');
    const rimW = P.rimW == null ? 0.012 : +P.rimW;
    if (!src || !idx || !(rimW > 0) || typeof window === 'undefined' ||
        typeof window.CAGE_JOINT_SWEEP !== 'function') return null;
    const Pw = [], Nw = [], map = new Map(), wid = new Int32Array(src.count);
    for (let i = 0; i < src.count; i++) {
      const x = src.getX(i), y = src.getY(i), z = src.getZ(i);
      const k = Math.round(x * 1e4) + ',' + Math.round(y * 1e4) + ',' + Math.round(z * 1e4);
      let id = map.get(k);
      if (id === undefined) { id = Pw.length; Pw.push([x, y, z]); Nw.push([0, 0, 0]); map.set(k, id); }
      wid[i] = id;
      if (nrmA) { Nw[id][0] += nrmA.getX(i); Nw[id][1] += nrmA.getY(i); Nw[id][2] += nrmA.getZ(i); }
    }
    const seen = new Map();
    const kk = (a, b) => a < b ? a + '_' + b : b + '_' + a;
    for (let t = 0; t + 2 < idx.count; t += 3) {
      const v = [wid[idx.getX(t)], wid[idx.getX(t + 1)], wid[idx.getX(t + 2)]];
      // a face normal, for a lens without a normal attribute
      const A = Pw[v[0]], B = Pw[v[1]], C = Pw[v[2]];
      const e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
      const fn = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      for (let k = 0; k < 3; k++) {
        const a = v[k], b = v[(k + 1) % 3];
        if (a === b) continue;                    // the seam's self-loop
        const key = kk(a, b);
        const e = seen.get(key); if (e) e.n++; else seen.set(key, { a, b, n: 1 });
        if (!nrmA) { Nw[a][0] += fn[0]; Nw[a][1] += fn[1]; Nw[a][2] += fn[2]; }
      }
    }
    const adj = new Map();
    for (const e of seen.values()) if (e.n === 1) {
      if (!adj.has(e.a)) adj.set(e.a, []); if (!adj.has(e.b)) adj.set(e.b, []);
      adj.get(e.a).push(e.b); adj.get(e.b).push(e.a);
    }
    if (adj.size < 4) return null;
    // the longest closed loop; at a fork (a pinch the weld could not undo)
    // the straightest continuation is taken
    const dirOf = (i, j) => { const d = [Pw[j][0] - Pw[i][0], Pw[j][1] - Pw[i][1], Pw[j][2] - Pw[i][2]];
                              const l = Math.hypot(d[0], d[1], d[2]) || 1; return [d[0] / l, d[1] / l, d[2] / l]; };
    const used = new Set();
    let best = null;
    for (const s0 of adj.keys()) {
      if (used.has(s0)) continue;
      const ring = [s0]; used.add(s0);
      let prev = -1, cur = s0;
      for (let n = 0; n < adj.size; n++) {
        let nb = (adj.get(cur) || []).filter(q => q !== prev && q !== cur);
        if (!nb.length) break;
        if (nb.length > 1 && prev >= 0) {
          const d0 = dirOf(prev, cur);
          nb = nb.slice().sort((x, y) => {
            const dx = dirOf(cur, x), dy = dirOf(cur, y);
            return (dy[0] * d0[0] + dy[1] * d0[1] + dy[2] * d0[2]) - (dx[0] * d0[0] + dx[1] * d0[1] + dx[2] * d0[2]);
          });
        }
        const nx = nb.find(q => q === s0) !== undefined && n >= 2 ? s0 : nb[0];
        if (nx === s0) break;
        if (used.has(nx)) break;
        ring.push(nx); used.add(nx); prev = cur; cur = nx;
      }
      if (!best || ring.length > best.length) best = ring;
    }
    if (!best || best.length < 6) return null;
    const pts = best.map(i => Pw[i].slice());
    const ns = best.map(i => { const n = Nw[i], l = Math.hypot(n[0], n[1], n[2]) || 1;
                               return [n[0] / l, n[1] / l, n[2] / l]; });
    const r = rimW * FS;                          // the strip's half-width, metres
    const SW = window.CAGE_JOINT_SWEEP(pts, ns, r, {
      kind: 'win',
      arc: P.rimArc == null ? 3 : +P.rimArc,
      sides: P.rimSides == null ? 8 : +P.rimSides,
      rise: P.rimRise == null ? 0.22 : +P.rimRise,
      rivet: (P.rimRivet == null ? 0.04 : Math.max(0, +P.rimRivet)) * FS,
      unit: FS });
    if (!SW || !SW.F.length) return null;
    const pos = new Float32Array(SW.V.length * 3);
    SW.V.forEach((v, i) => { pos[i * 3] = v[0]; pos[i * 3 + 1] = v[1]; pos[i * 3 + 2] = v[2]; });
    const ind = [];
    for (const f of SW.F) ind.push(f.v[0], f.v[1], f.v[2], f.v[0], f.v[2], f.v[3]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setIndex(ind);
    g.computeVertexNormals();
    return g;
  }
  function bayCage(geo) {
    const src = geo.getAttribute('position'), idx = geo.getIndex();
    if (!src || !idx) return null;
    // WELD FIRST. pickParts hands back split vertices, and on split vertices
    // every edge is used once — the boundary test returns the whole mesh.
    const P = [], map = new Map(), wid = new Int32Array(src.count);
    for (let i = 0; i < src.count; i++) {
      const x = src.getX(i), y = src.getY(i), z = src.getZ(i);
      const k = (Math.round(x * 1e4)) + ',' + (Math.round(y * 1e4)) + ',' +
                (Math.round(z * 1e4));
      let id = map.get(k);
      if (id === undefined) { id = P.length; P.push([x, y, z]); map.set(k, id); }
      wid[i] = id;
    }
    const seen = new Map();
    const kk = (a, b) => a < b ? a + '_' + b : b + '_' + a;
    for (let t = 0; t + 2 < idx.count; t += 3) {
      const v = [wid[idx.getX(t)], wid[idx.getX(t + 1)], wid[idx.getX(t + 2)]];
      for (let k = 0; k < 3; k++) {
        const a = v[k], b = v[(k + 1) % 3], key = kk(a, b);
        const e = seen.get(key); if (e) e.n++; else seen.set(key, { a, b, n: 1 });
      }
    }
    const bnd = [];
    for (const e of seen.values()) if (e.n === 1) bnd.push(e);
    if (bnd.length < 4) return null;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const q of P) { if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0];
                         if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; }
    const xm = (x0 + x1) / 2, ym = (y0 + y1) / 2;
    // AN EDGE IS EITHER SPANWISE OR IN A PROFILE, and which it is decides
    // which of the three walls it belongs to. Spanwise edges are the two aft
    // trims (upper and lower); profile edges are the two end ribs.
    const endI = new Set(), endO = new Set(), aftU = new Set(), aftL = new Set();
    for (const e of bnd) {
      const A = P[e.a], B = P[e.b];
      const dx = Math.abs(A[0] - B[0]);
      const dr = Math.hypot(A[1] - B[1], A[2] - B[2]);
      if (dx > dr) {                       // along the span: an aft trim
        const set = (A[1] + B[1]) / 2 > ym ? aftU : aftL;
        set.add(e.a); set.add(e.b);
      } else {                             // across the chord: an end rib
        const set = (A[0] + B[0]) / 2 < xm ? endI : endO;
        set.add(e.a); set.add(e.b);
      }
    }
    const pos = [], out = [];
    const put = q => { pos.push(q[0], q[1], q[2]); return pos.length / 3 - 1; };
    // --- the two ribs: the profile itself, filled ---------------------------
    // THE ORDER COMES FROM THE EDGES, NOT FROM AN ANGLE. The first fill
    // sorted the rib's vertices by their angle about the centroid and fanned
    // them, which assumes the profile is star-shaped about that point and
    // invents the ordering rather than reading it. A loft also repeats its
    // leading-edge SEAM vertex, and two coincident points share an angle, so
    // the fan emitted degenerate slivers. Chaining the boundary instead —
    // each rib is an open polyline, walked end to end, closed across the
    // chord, ear-clipped in its own plane — covers the rib exactly once with
    // no triangle that was not already implied by the cut.
    //
    // This is NOT what cured the moire the user reported; the inset below is.
    // Both were wrong, and fixing the triangulation first is what made that
    // visible.
    const chain = (verts, edges) => {
      const adj = new Map();
      for (const e of edges) {
        if (!verts.has(e.a) || !verts.has(e.b)) continue;
        (adj.get(e.a) || adj.set(e.a, []).get(e.a)).push(e.b);
        (adj.get(e.b) || adj.set(e.b, []).get(e.b)).push(e.a);
      }
      let start = -1;
      for (const [v, nb] of adj) if (nb.length === 1) { start = v; break; }
      if (start < 0) start = adj.keys().next().value;
      if (start === undefined) return [];
      const loop = [start], used = new Set();
      let cur = start, prev = -1;
      for (;;) {
        const nb = adj.get(cur) || [];
        let nx = -1;
        for (const v of nb) {
          const k = cur < v ? cur + '_' + v : v + '_' + cur;
          if (v !== prev && !used.has(k)) { nx = v; used.add(k); break; }
        }
        if (nx < 0 || nx === start) break;
        loop.push(nx); prev = cur; cur = nx;
      }
      return loop;
    };
    // ear clip on the (y, z) projection: an end rib sits on one loft station,
    // so x is all but constant across it and the profile is the shape
    const earClip = loop => {
      const tri = [], n = loop.length;
      if (n < 3) return tri;
      const A2 = i => [P[loop[i]][1], P[loop[i]][2]];
      let area = 0;
      for (let i = 0; i < n; i++) {
        const a = A2(i), b = A2((i + 1) % n);
        area += a[0] * b[1] - b[0] * a[1];
      }
      const idsL = [...Array(n).keys()];
      if (area < 0) idsL.reverse();
      const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) -
                              (a[1] - o[1]) * (b[0] - o[0]);
      const inside = (a, b, c, q) => cr(a, b, q) >= 0 && cr(b, c, q) >= 0 &&
                                     cr(c, a, q) >= 0;
      let guard = n * n + 16;
      while (idsL.length > 3 && guard-- > 0) {
        let cut = false;
        for (let k = 0; k < idsL.length; k++) {
          const i0 = idsL[(k + idsL.length - 1) % idsL.length];
          const i1 = idsL[k], i2 = idsL[(k + 1) % idsL.length];
          const a = A2(i0), b = A2(i1), c = A2(i2);
          if (cr(a, b, c) <= 0) continue;                 // reflex
          let clear = true;
          for (const j of idsL) {
            if (j === i0 || j === i1 || j === i2) continue;
            if (inside(a, b, c, A2(j))) { clear = false; break; }
          }
          if (!clear) continue;
          tri.push([loop[i0], loop[i1], loop[i2]]);
          idsL.splice(k, 1); cut = true; break;
        }
        if (!cut) break;
      }
      if (idsL.length === 3)
        tri.push([loop[idsL[0]], loop[idsL[1]], loop[idsL[2]]]);
      return tri;
    };
    const prof = bnd.filter(e => {
      const A = P[e.a], B = P[e.b];
      return Math.abs(A[0] - B[0]) <=
             Math.hypot(A[1] - B[1], A[2] - B[2]);
    });
    // AND EACH RIB IS SET IN A FEW MILLIMETRES. This is the fix for the
    // stipple the user reported twice — "overlapping faces on the interior
    // sides", then "we still have the moire ... try moving the interior face
    // outwards by a few mm". They were right, and the cause is not the rib's
    // triangulation at all: A RIB FILLS THE CUT'S END PLANE, AND THE WING
    // COVERING THAT CARRIES ON PAST THE CUT HAS FACES IN THAT SAME PLANE.
    // Two coplanar surfaces from two different meshes, and the depth buffer
    // cannot choose between them. No amount of care inside one of them helps;
    // it has to move. 3 mm into the bay — which is also where a rib
    // physically is, behind the skin rather than flush with the cut.
    const RIB_IN = 0.003;
    for (const set of [endI, endO]) {
      if (set.size < 3) continue;
      const loop = chain(set, prof);
      if (loop.length < 3) continue;
      const dx = set === endI ? RIB_IN : -RIB_IN;
      const local = new Map();
      const idOf = w2 => { let v = local.get(w2);
        if (v === undefined) {
          const q = P[w2];
          v = put([q[0] + dx, q[1], q[2]]);
          local.set(w2, v);
        }
        return v; };
      for (const t of earClip(loop))
        out.push(idOf(t[0]), idOf(t[1]), idOf(t[2]));
    }
    // --- the aft wall: one quad per loft row, upper trim to lower trim ------
    const line = set => [...set].map(i => P[i]).sort((a, b) => a[0] - b[0]);
    const U = line(aftU), L = line(aftL);
    if (U.length >= 2 && L.length >= 2) {
      const at = (arr, x) => {            // the trims share the loft's rows,
        let best = arr[0], bd = Infinity; // but never assume it — match by x
        for (const q of arr) { const d = Math.abs(q[0] - x);
                               if (d < bd) { bd = d; best = q; } }
        return best;
      };
      const xs = [...new Set(U.concat(L).map(q => q[0]))].sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i++) {
        const a = put(at(U, xs[i])), b = put(at(U, xs[i + 1]));
        const c = put(at(L, xs[i + 1])), d = put(at(L, xs[i]));
        out.push(a, b, c, a, c, d);
      }
    }
    if (!out.length) return null;
    const G = new THREE.BufferGeometry();
    G.setAttribute('position',
      new THREE.BufferAttribute(new Float32Array(pos), 3));
    G.setIndex(out);
    G.computeVertexNormals();
    return G;
  }
  // THE BAY'S OWN SECTION — the two branches of the aerofoil, per station.
  //
  // NOT SAMPLED AT MID-SPAN, and NOT BINNED. Both were tried and both came
  // back empty for the same underlying reason: A BAY IS ONE LOFT CELL. It has
  // two stations and no middle, so a mid-span filter matched nothing; and it
  // carries about a dozen points per station, so binning the chord put one
  // point in most bins and reported an aerofoil with no thickness.
  //
  // What it actually is: at each station, an UPPER branch and a LOWER branch,
  // each a polyline in (chord, height). Interpolate both at the chord you
  // care about and subtract. Exact, no resolution to choose, and it stays
  // right whether the bay spans one loft cell or ten — the consumer takes the
  // thinnest station, which is the room the lamp really has.
  function section(geo) {
    const src = geo.getAttribute('position');
    if (!src || !src.count) return null;
    const sta = new Map();
    for (let i = 0; i < src.count; i++) {
      const k = Math.round(src.getX(i) * 1e3);
      let a2 = sta.get(k);
      if (!a2) sta.set(k, a2 = []);
      a2.push([src.getZ(i), src.getY(i)]);
    }
    const out = [];
    for (const [k, pts] of sta) {
      let ym = 0;
      for (const q of pts) ym += q[1];
      ym /= pts.length;
      const byZ = (p2, q) => p2[0] - q[0];
      const up = pts.filter(q => q[1] >= ym).sort(byZ);
      const dn = pts.filter(q => q[1] < ym).sort(byZ);
      if (up.length < 2 || dn.length < 2) continue;
      // THE STATION CARRIES ITS OWN x, and it has to. A wing has DIHEDRAL, so
      // two stations of the same bay sit at different heights — 38 mm apart
      // on this aeroplane. Comparing them at a shared chord and keeping the
      // thinner reading described a section neither of them has. The consumer
      // interpolates BETWEEN them at the lamp's own station instead.
      out.push({ x: k / 1e3, up, dn });
    }
    return out.length ? out : null;
  }
  // THE LENS IS THE AEROPLANE'S OWN GLASS (the user: "issue with the wing
  // `cut lamps` material ... Can we just use the same glass shader as the
  // rest?"). It was a hand-rolled MeshStandardMaterial — 0.34 alpha, no
  // clearcoat, no glazing dials — on the argument that "a landing-light lens
  // is a thick clear moulding, not a window". That argument is SUPERSEDED,
  // and it was costing two things, not one taste:
  //
  //   1. IT WAS NOT GLASS IN FLIGHT AT ALL. The snapshot records a group's
  //      finish from `userData.aeroFinish`, and a hand-rolled material has
  //      none — so the flown aeroplane rebuilt the lens through
  //      `aeroMaterial` instead of `aeroGlass`. The editor and the game were
  //      drawing two different materials for one part, which is the exact
  //      failure G108 closed everywhere else ("there is one factory, and both
  //      worlds call it").
  //   2. It was DoubleSide, so the far pane of the band showed through the
  //      near one — the same phantom limb the cabin glazing went FrontSide to
  //      cure. The bay's interior cage backs it, so there is nothing to see.
  //
  // One factory, pooled, with the glazing's own clearcoat and dials.
  const lensMatW = () => {
    const A = (typeof window !== 'undefined' && window.AEROSKIN) || null;
    if (A && A.aeroGlass) return A.aeroGlass(THREE, {});
    // the standalone bench has no aeroskin layer; it gets a stand-in that at
    // least reads as glass rather than as pale covering
    const m = new THREE.MeshStandardMaterial({ userData: { progOwner: 'aircraft / wing / landing light lens fallback' },
      color: 0xdfeaf2, roughness: 0.07, metalness: 0.0,
      transparent: true, opacity: 0.34, side: THREE.DoubleSide,
      depthWrite: false });
    m.userData.aeroskin = 1;      // the understudy must not flatten the glass
    m.userData.aeroFinish = 'glass';
    return m;
  };
  // KEPT for the strut block below: a fitting on the wing has to sit on the
  // wing that is DRAWN, exactly as the fuselage fitting sits on the drawn
  // cage. This is that surface, in cage space, before it is dressed.
  let wingGeo = null;
  const skinProbe = [];        // G133: every skin class, for the underside
  if (gs.skin) {
    const parts = pickParts(gs.skin, wingVert(gs.skin), toCage, skinClass,
                            wingField(gs.skin), new Set(['main', 'centre', 'tip', 'stol']));
    // WING FENCES (the user, 24 Dec: "proper geometry"): THE FENCES ARE DRAWN, NOT PROBED. The surface probes (overAt,
    // underAt, leAt, the box) place the nacelles, the pylons and the fittings on the wing; a fence standing on the skin is
    // no part of that surface - the closed plate moved the Twin Otter v2's nacelles 1.7 mm (the spec's engines[].x). The
    // stol class is probed again without the fence ranges genWing reports (pay.stol.fence); a wing without fences, as before
    const FENR = (pay && pay.stol && pay.stol.fence) || null;
    const inFence = i => { for (const [a, b] of FENR) if (i >= a && i < b) return true; return false; };
    for (const cl of ['main', 'centre', 'tip', 'stol']) {
      const pr = add(parts, cl, wingMat(cl));
      if (!pr) continue;
      faces += pr.geo.index.count / 3;
      if (cl === 'stol' && FENR) {
        const keepW = wingVert(gs.skin), p2 = pickParts(gs.skin, i => keepW(i) && !inFence(i), toCage, skinClass, wingField(gs.skin), new Set(['stol']));
        if (p2 && p2.stol) skinProbe.push(p2.stol.geo);
      } else skinProbe.push(pr.geo);
    }
    // THE CAPS (A7): the root face of a cut centre is a BOLTED PLATE - the
    // wing skin's own finish on a triplanar material (no field to smear), a
    // ring of bolt heads 22 mm inside its outline at ~55 mm - and a square
    // or clipped tip's end rib takes the same plate with the skin's rivets
    // at ~40 mm, the tip rib's own flange. A rounded tip's last row is a
    // point and gets no fan worth dressing. Only a cut centre shows its
    // root face; every other centre kind covers it.
    {
      const CTRK = ['solid', 'glass', 'open', 'cutout', 'foreCut', 'topGlass', 'topFuselage', 'removed'][Math.round(P.wgCentre) || 0];
      const K = window.GEAR_KIT;
      const plateMat = (window.CAGE_SECMAT && window.CAGE_SECMAT('wingSkin', { surf: 0, fieldM: 1, struct: 0, side: THREE.DoubleSide })) || wingMat('main');
      for (const [cl, pitch, rB, lB] of [['capRoot', 0.055, 0.0045, 0.006], ['capTip', 0.040, 0.0022, 0.003]]) {
        const pr = parts[cl];
        if (!pr) continue;
        if (cl === 'capRoot' && CTRK !== 'removed') { add(parts, cl, wingMat('main')); continue; }
        // the root's plate is BARE ALLOY (the fitting the wing bolts to, not
        // paintwork); the tip's end rib is painted with the wing
        const o = add(parts, cl, cl === 'capRoot' && GG && GG.gearMat ? GG.gearMat('alloy') : plateMat);
        if (!o || !K) continue;
        // the rim: the face's vertices less its fan centre, ordered round the
        // centroid in the face's own plane; one cap per side
        const P3 = pr.geo.attributes.position, nv = P3.count;
        // (the parts are in CAGE space: x is the span, port positive)
        const byZ = new Map();
        for (let i = 0; i < nv; i++) {
          const p = [P3.getX(i), P3.getY(i), P3.getZ(i)];
          const k = Math.round(p[0] * 1e3);
          if (!byZ.has(k)) byZ.set(k, []);
          byZ.get(k).push(p);
        }
        const bag = K.Bag();
        for (const pts of byZ.values()) {
          if (pts.length < 6) continue;
          const c = [0, 0, 0];
          for (const p of pts) { c[0] += p[0] / pts.length; c[1] += p[1] / pts.length; c[2] += p[2] / pts.length; }
          // the face normal: along the span - outward at a tip, toward the
          // centreline at a cut root (the face looks into the cut)
          const nrm0 = [cl === 'capTip' ? Math.sign(c[0] || 1) : -Math.sign(c[0] || 1), 0, 0];
          // the rim polygon by angle in the plane; drop the centre (nearest the centroid)
          const u = K.nrm(K.sub(pts[0], c)), w = K.nrm(K.crs(nrm0, u));
          const rim = pts.map(p => { const d = K.sub(p, c); return { p, r: Math.hypot(K.dot(d, u), K.dot(d, w)), a: Math.atan2(K.dot(d, w), K.dot(d, u)) }; })
            .filter(q => q.r > 0.01).sort((p, q) => p.a - q.a);
          if (rim.length < 6) continue;
          // walk the rim at the pitch, each fastener 22 mm inside
          let acc = 0, last = rim[rim.length - 1].p;
          for (const q of rim) {
            acc += K.len(K.sub(q.p, last)); last = q.p;
            if (acc < pitch) continue;
            acc = 0;
            const inward = K.nrm(K.sub(c, q.p));
            const at = K.add(q.p, K.mul(inward, cl === 'capRoot' ? 0.022 : 0.012));
            K.bolt(bag, K.add(at, K.mul(nrm0, 0.0005)), nrm0, rB, lB);
          }
        }
        const hm = (GG && GG.gearMat) ? GG.gearMat('steel') : plateMat;
        const bm = bag.mesh(group, hm);
        if (bm) bm.name = 'edCap_' + cl;
      }
    }
    // THE LENS, over the hole the classifier just made. Same faces, same
    // frame, glass instead of covering — and named so the light layer can
    // find where it ended up rather than recomputing it.
    const bayBox = {};
    const bayProf = {};
    const bx = b => ({ min: [b.min.x, b.min.y, b.min.z],
                       max: [b.max.x, b.max.y, b.max.z] });
    for (const sd of ['R', 'L']) {
      const pr = parts['lamp' + sd];
      if (!pr) continue;
      const o = WIRE
        ? new THREE.LineSegments(pr.wire, wireMat('glassC'))
        : new THREE.Mesh(pr.geo, lensMatW());
      o.name = 'edLens_wing' + sd;
      // ABOVE THE GROUND THE AEROPLANE FLIES OVER. See AERO_CLEAR in app.js:
      // the world's aerodrome decals are transparent, depthWrite:false and
      // carry render orders of their own, and the wing's cut leaves no opaque
      // depth behind this pane to stop them.
      o.renderOrder = 1003;
      // G316 (the user: "the wing light ... their transparent part is the
      // one getting exploded, and this one should get the same joint
      // treatment as the windows to highlight its contour. All the same
      // settings"): the lens unbolts FORWARD off the D-nose by the explode
      // distance (the bay and its lamp stay in the wing), and the hole it
      // came out of wears the windows' joint bead — the cage's own `rimW`
      // gauge, the `rimWin` switch, the `joint` section's material — laid
      // along the cut's own boundary loop, on the skin, where it stays.
      if (ex > 0) o.position.z += ex;
      group.add(o);
      if (!WIRE && (P.rimWin == null || +P.rimWin) && (P.rimW == null || +P.rimW > 0)) {
        const bead = lensStrip(pr.geo, P, FS);
        if (bead) {
          // G381: the fuselage's OWN joint material (matOf), so the strip is
          // the windows' to the instance — the same finish, tint and dials
          const jm = (window.CAGE_MAT_OF && window.CAGE_MAT_OF('joint'))
            || (window.CAGE_SECMAT && window.CAGE_SECMAT('joint', { surf: 0, fieldM: 1 }))
            || new THREE.MeshStandardMaterial({ userData: { progOwner: 'aircraft / wing / landing light lens joint fallback' }, color: 0x1a1b1e, roughness: 0.7 });
          const jb = new THREE.Mesh(bead, jm);
          jb.name = 'edLensJoint_wing' + sd;
          group.add(jb);
        }
      }
      // THE INTERIOR CAGE (G98, user: "it misses an interior cage ... it is
      // contained in a little cage, with an aft wall and side walls with the
      // profile of the wing"). Without it you see straight through the wing.
      // A quad and two ribs, all three taken from the cut's own boundary —
      // so the side walls carry the aerofoil profile by construction, exactly
      // as the lens does, and the back is a flat plate across them.
      const cg = bayCage(pr.geo);
      if (cg) { const m = new THREE.Mesh(cg, bayMat());
                m.name = 'edBay_wing' + sd; group.add(m); }
      const b = new THREE.Box3().setFromObject(o);
      if (isFinite(b.min.x)) bayBox[sd] = b;
      bayProf[sd] = section(pr.geo);
    }
    if (parts.lampR || parts.lampL) {
      // the bay's OWN extent, measured off the lens that was just built, so
      // the light layer places its lamp from the hole rather than from the
      // request that made it. ONE LENS SPANS BOTH WINGS (the class collects
      // both sides), so the station is carried separately from the box.
      // published PER SIDE and in this group's own (identity) frame, so the
      // light layer measures a real box rather than reconstructing a station
      window.CAGE_WING_BAY = { half: BAY.half, chord: BAY.chord,
        depth: BAY.depth,
        // PLAIN NUMBERS, not a Box3: r128's Box3 has no `toArray`, and the
        // TypeError it throws lands in the post hook where it takes the whole
        // layer down with it.
        R: bayBox.R ? bx(bayBox.R) : null,
        L: bayBox.L ? bx(bayBox.L) : null,
        // AND THE SECTION, not only the box (G98, user: "your lamp sticks out
        // a tad. Have this not happen by default"). It did, and the box is
        // exactly why: the box's height is the aerofoil at the AFT cut, where
        // it is thickest, and the lamp sits well forward of that in the
        // D-nose where there is a good deal less room. A lamp sized from the
        // box is oversized by the taper of the section it is fitted into.
        // So the bay reports its own thickness AS A FUNCTION OF CHORD and the
        // light layer fits the lamp to the station it actually occupies.
        profR: bayProf.R, profL: bayProf.L };
    } else window.CAGE_WING_BAY = null;
    if (parts.main) wingGeo = parts.main.geo;
  }
  // GLASS CENTRE (G32, user): the game emits a 'glass' carry-through into
  // its CANOPY group — the binding filter pulls the wing-bound faces out
  // and they take the glazing treatment (view panel's glass alpha)
  // G2781 (the user, 10 Oct: "glass center section does not work anymore
  // (wrong material)"): it wore `glassMat()`, a hand-rolled Standard with no
  // `aeroskin` flag — so the understudy pass flattened it to matte blue in the
  // shed, and with no `aeroFinish` the snapshot rebuilt it as COVERING in
  // flight: the lamp lens's own two failures (see lensMatW above), never
  // carried over to the centre. It is the CABIN'S glazing now: the pane the
  // builder set up (material, dials, tint) through the fuselage's own
  // resolver, the lens's pooled glass when the page has no cage sections.
  if (gs.canopy) {
    const parts = pickParts(gs.canopy, wingVert(gs.canopy), toCage, null);
    if (parts.x) {
      // the glazing is FRONT-SIDE (the far limb of a curved pane must not show
      // through the near one), so the closed carry-through must wind OUTWARD:
      // its signed volume says, and an inside-out loft is turned round here
      // rather than trusting which root the generator called L
      const gi = parts.x.geo.index, gp = parts.x.geo.attributes.position;
      if (gi && gp) {
        let vol = 0;
        for (let t = 0; t < gi.count; t += 3) {
          const a = gi.getX(t), b = gi.getX(t + 1), c = gi.getX(t + 2);
          const ax = gp.getX(a), ay = gp.getY(a), az = gp.getZ(a);
          const bx = gp.getX(b), by = gp.getY(b), bz = gp.getZ(b);
          const cx = gp.getX(c), cy = gp.getY(c), cz = gp.getZ(c);
          vol += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
        }
        if (vol < 0) {
          for (let t = 0; t < gi.count; t += 3) { const b = gi.getX(t + 1); gi.setX(t + 1, gi.getX(t + 2)); gi.setX(t + 2, b); }
          gi.needsUpdate = true;
          parts.x.geo.computeVertexNormals();
        }
      }
      const paneMat = () => (window.CAGE_MAT_OF && window.CAGE_MAT_OF('windshield')) || lensMatW() || glassMat();
      const o = WIRE ? new THREE.LineSegments(parts.x.wire, wireMat('glassC'))
                     : new THREE.Mesh(parts.x.geo, paneMat());
      o.name = 'edGlassCentre';
      o.renderOrder = 1003;          // over the aerodrome's decals, as the lens (AERO_CLEAR)
      group.add(o);
    }
  }
  // ---- THE LIFT STRUTS STAND ON THE STRUCTURE, AND ON THE SKIN (G87) -----
  // User, with both feet circled on a screenshot: "struts need to be properly
  // positioned on the 3d fuselage, probably using the same method as the
  // suspension fittings; a clear metal plate with bolts and screws,
  // constrained to the aircraft skin"; then, on the first cut: "I hope you
  // also ensured that the struts are also well anchored on the wings? ... it
  // also needs to be fixed through attachment with geometry. It should be
  // constrained to remain straight, in that sense that the fore/aft position
  // of both ends need to be similar ... prefer constraining the visuals to
  // the existing physics rather than adding new physics now."
  //
  // WHAT THIS DRAWS AND WHAT IT DOES NOT. It draws BOTH ends of both struts
  // as real fittings, on the surfaces that are really there. It moves NO
  // physics: the strut is 61_gen_frame.js's own beam, from its own strut
  // root to its own spar node, and the two trim sliders are bounded so the
  // drawn ends stay within a fitting's length of the beam's. If a build ever
  // wants a strut somewhere the beam is not, that is a change to the frame
  // and it belongs in the frame — this file will not fake it.
  //
  // NODES ARE ALREADY BODY-FRAME. `toCage` is written for SKIN vertices,
  // which genSkin emits in the REST pose, so it undoes that pose first
  // (`toBody`). A node from `def.nodes` has never been through it, and
  // sending one through toCage tilts it by the whole rest pitch — a
  // taildragger's ~10 degrees, which is half a metre out at the wing
  // station. The first cut of this block did exactly that. `nodeCage` is
  // toCage without the undo, and it is the only correct map for a node.
  const nodeCage = p => [p[2], yAnchor + (p[1] - refP[1]) + dy,
                         zCab - (p[0] - refP[0]) + dx];
  // G185: A FUSELAGE NODE DOES NOT RIDE THE WING'S NUDGE. The map above
  // carries the panel's fore/aft and up/down offsets (dx, dy) because it is
  // the WING's map — but a strut FOOT is a fuselage station, and mapping it
  // through the wing's offsets put the foot 1.2 m ahead of the ring it
  // belongs to on a build nudged 1.2 m aft, past the snap's own window
  // (measured: snap 403 mm on the lift strut, 494 on the cabane). The foot
  // lands where its ring is; the member is drawn from there to the wing's
  // fitting, which is what a real strut does when the wing moves — and the
  // flown frame's own beam runs between the join's MEASURED stations.
  const nodeCageBody = p => [p[2], yAnchor + (p[1] - refP[1]),
                             zCab - (p[0] - refP[0])];
    // THE WING'S OWN SURFACE, for the fittings that land on it. This layer
    // owns the geometry and THREE; the strut module owns the fitting and
    // knows nothing about either. So what crosses between them is ONE RAW
    // RAY — from, direction, first hit, and a normal turned to face where
    // the ray started. Which surface of the wing a fitting belongs on is the
    // strut's question, not this file's, and it asks it by aiming the ray.
    // (biplane audit, 2026-09-21: over EVERY skin class, not the main
    // panel alone — a cabane's tips stand at the root station, on the
    // main/centre seam, and the main-only probe answered null there:
    // '0/8 on wing' on every parasol since G185. The lift strut's station
    // is inside the main panel, where the first hit is the same face.)
    let wingRay = null;
    if (wingGeo && THREE.Raycaster) {
      const probe = new THREE.Group();
      const pm = new THREE.MeshBasicMaterial({ userData: { progOwner: 'aircraft / wing / skin ray probe' }, side: THREE.DoubleSide });
      for (const g of (skinProbe.length ? skinProbe : [wingGeo])) probe.add(new THREE.Mesh(g, pm));
      probe.updateMatrixWorld(true);
      const rc = new THREE.Raycaster();
      rc.far = 1.2;
      const o = new THREE.Vector3(), d = new THREE.Vector3();
      wingRay = (from, dir) => {
        o.set(from[0], from[1], from[2]);
        d.set(dir[0], dir[1], dir[2]).normalize();
        rc.set(o, d);
        const h = rc.intersectObject(probe, true);
        if (!h.length || !h[0].face) return null;
        const n = h[0].face.normal;
        // FACING THE RAY'S ORIGIN, always. The wing skin is double-sided and
        // its winding is genSkin's business, so the only trustworthy way to
        // orient a normal here is against the direction we came from.
        const sg2 = n.x * d.x + n.y * d.y + n.z * d.z > 0 ? -1 : 1;
        return { p: h[0].point.toArray(),
                 n: [n.x * sg2, n.y * sg2, n.z * sg2] };
      };
    }

  let strutOn = false, strutNote = '';
  const SG = window.STRUT_GEN;
  let STRUTS_OUT = [];             // G477
  if (SG && GG && AF && !WIRE && gs.liftstrut) {
    // the external wing beams, grouped BY THEIR ROOT — which is what
    // discovers that both struts of a side share one fuselage fitting
    // (61_gen_frame: B(strutRoot, WF[mid]) and B(strutRoot, WR[mid]))
    // rather than assuming it. A wing whose fan ever roots elsewhere gets
    // its own plate there with no edit here.
    const byRoot = new Map();
    // STRUT-OPTIONS (2026-11-10): a lift strut with a JURY strut is two members either side of its clamp node
    // (61_gen_frame bm.strut 'half', the clamp tagged 'JS'): the strut is drawn ONE piece, foot to wing, and the jury
    // ('jury', clamp -> wing spar or cabin longeron) drawn off it. Without the rows no member carries `strut` and
    // this is the loop it always was
    const halfTop = new Map(), juryOf = new Map();
    for (const b of (def.beams || []))
      if (b.ext && b.cls === 'wing') {
        if (b.strut === 'jury') { juryOf.set(b.a, b.b); continue; }
        if (b.strut === 'half' && N2[b.a] && N2[b.a].tag === 'JS') { halfTop.set(b.a, b.b); continue; }
        if (!byRoot.has(b.a)) byRoot.set(b.a, []);
        byRoot.get(b.a).push(b.b);
      }
    const midOf = new Map();
    for (const tips of byRoot.values())
      for (let i = 0; i < tips.length; i++)
        if (halfTop.has(tips[i])) { midOf.set(halfTop.get(tips[i]), tips[i]); tips[i] = halfTop.get(tips[i]); }
    const SOPT = typeof genStrutOpts === 'function' ? genStrutOpts(def.spec) : { round: false, jury: null };
    const SOT = typeof GEN_STRUT_OPT !== 'undefined' ? GEN_STRUT_OPT : { juryAt: 0.5, juryT: 0.025 };

    // THE FORE/AFT TRIM MOVES BOTH ENDS, AND IS BOUNDED BY THE WING'S OWN
    // STRUCTURE (user). A strut is straight and unraked: shifting only its
    // foot would skew it, so one number shifts the foot AND both wing
    // fittings by the same amount along the body. And the band it may move
    // in is not a taste — it is the wing's structural chord, "excluding the
    // leading edge and the control surface sections":
    //
    //   forward limit   the front fitting may not go ahead of the nose rib
    //   aft limit       the rear fitting may not go behind the aileron hinge
    //
    // so the range is a few tenths of a chord and it SHRINKS on a narrow
    // wing, which is right: a 1.15 m chord has less room than a 2.10 m one.
    // Outside it the slider clamps and the status line says so, because a
    // control that silently stops is a control that lies.
    const CW = def.spec.wing || {};
    const chord = CW.chord || 1.6;
    const sF = PT.sparFront != null ? PT.sparFront : 0.15;
    const sR = PT.sparRear != null ? PT.sparRear : 0.65;
    const ailC = (def.spec.controls && def.spec.controls.aileron &&
                  def.spec.controls.aileron.chord) || 0.22;
    const band = SG.strutBand(chord, sF, sR, ailC);
    // cage +z is FORWARD and body +x is AFT, so the slider's "fore" is -x
    // a build with the covering switched off has no skin ANYWHERE, whatever
    // the section table says it measured from the cage's own faces
    const bareSkin = !(P.skinOn == null || +P.skinOn);
    const want = -(P.wgStrutZ || 0);
    const sx = Math.max(band.lo, Math.min(band.hi, want));
    const clamped = Math.abs(sx - want) > 1e-6;

    // PILLAR-ANCHORS (2026-11-02, the user: "being able to snap the strut into the cabin pillar ... Pillars should
    // really be the target for all fixation devices and anchors. We know perfectly where they are"). The frame
    // roots the lift strut on a fuselage RING (61_gen_frame G59.2: the ring nearest the front spar, clamped to the
    // box) and the join measures those rings off the pillars (noseGap ends on the B pillar's ring) - so the strut's
    // load already goes into a pillar's node. What was not on the pillar was the FOOT AS DRAWN: an offset from this
    // layer's own map of the node, snapped to the nearest skin (measured on the user's twin _4b: 0.15 m ahead of the
    // node, on the pilot door's bottom, where the door scraped it). `pilSnap` 1 stands the foot ON the pillar
    // carrying the frame's root ring (PILLAR_SITE: one record of the pillars for every layer) - the drawing rides
    // the node it loads, nothing in the physics moves. The fore/aft trim then moves the wing fittings only (the
    // band still bounds them). 0 (every build saved before the row): the offset, exactly as it was.
    let pil = null, pilWhy = '';
    STRUT_PIL = null;
    const PSm = window.PILLAR_SITE;
    if (Math.round(+P.pilSnap || 0) === 1 && PSm && CG2 && CG2.cageResolve && mesh) {
      try {
        const PSx = PSm.pillarsOf(mesh, CG2.cageResolve(spec), FS);
        const DAT = window.CAGE_DATUM;
        let cargoLen = 0;
        try { const RS = window.GARAGE_SPEC && window.GARAGE_SPEC.resolved && window.GARAGE_SPEC.resolved(); cargoLen = +(RS && RS.fuse && RS.fuse.cargoLen) || 0; } catch (e) {}
        const st = PSm.frameStations(PSx, { zFw: PSx.zFw != null ? PSx.zFw : DAT && DAT.fwOk ? DAT.zFw : null, cargoLen });
        // P4 (the user, 3 Nov): A PICKED PILLAR - the A post, the B or the C pillar - when it carries a frame ring;
        // the join writes that ring's station into bracing.strutAt and the frame roots the strut there (WYSIWYG
        // still: the drawing and the load on the one ring). 0 = auto: the frame's own rule, read back
        const pick = ['', 'A', 'B', 'C'][Math.round(+P.wgStrutPil || 0)] || '';
        let picked = pick ? PSx.pillars.find(q => q.key === pick && q.frame) : null;
        // A-POST STRUT (16 Nov, the 172): the A post off the windscreen frame's rings, a structural pillar - its own
        // frame node (the join writes its station into bracing.strutFoot; 61_gen_frame stands the node there)
        if (!picked && pick === 'A' && PSm.windscreenPost) picked = PSm.windscreenPost(CG2.cageResolve(spec), FS);
        if (pick && !picked) pilWhy = 'the ' + pick + ' pillar carries no frame ring here - auto';
        // WS-610a: ALONG THE CABIN - the foot at its own station between the B and the C pillar, snapped lightly to a mid
        // pillar or the main gear's station (the drawn wheels', CAGE_GEAR: the axle the frame's mains stand at); the join
        // writes the station into bracing.strutFoot with strutFit, and 61_gen_frame stands a node and its fitting there
        if (Math.round(+P.wgStrutPil || 0) === 5) {
          const pB = PSx.pillars.find(q => q.key === 'B'), pC = PSx.pillars.find(q => q.key === 'C');
          if (pB && pC && pB.zNode != null && pC.zNode != null) {
            const t = Math.max(0, Math.min(1, +P.wgStrutSta >= 0 ? +P.wgStrutSta : 0.5));
            let zf = pB.zNode + (pC.zNode - pB.zNode) * t, key = 'S', label = 'foot\'s own frame', best = 0.05;
            for (const q of PSx.pillars) if (/^M\d+$/.test(q.key) && Math.abs(q.zc - zf) < best) { best = Math.abs(q.zc - zf); key = q.key; label = q.label; }
            const GR = window.CAGE_GEAR;
            const mains = GR && Array.isArray(GR.contacts) ? GR.contacts.filter(q => q && q.p && Math.abs(q.p[0]) > 0.05) : [];
            const zg = mains.length ? mains.reduce((a, q) => a + q.p[2], 0) / mains.length : null;
            if (zg != null && Math.abs(zg - zf) < best) { best = Math.abs(zg - zf); key = 'G'; label = 'main gear frame'; }
            if (key !== 'S') zf = key === 'G' ? zg : PSx.pillars.find(q => q.key === key).zc;
            // (span: the run's two ends and the gear's station, slider units - the row's line and the checks read them)
            const tOf = z => +((z - pB.zNode) / (pC.zNode - pB.zNode)).toFixed(4);
            picked = { key, label, zc: zf, z0: zf - 0.03, z1: zf + 0.03, zNode: zf, fit: true,
                       span: { zB: pB.zNode, zC: pC.zNode, tGear: zg != null ? tOf(zg) : null,
                               tMids: PSx.pillars.filter(q => /^M\d+$/.test(q.key)).map(q => tOf(q.zc)) } };
          } else pilWhy = 'no B and C pillar to run between - auto';
        }
        if (picked) { pil = picked; STRUT_PIL = { key: picked.key, zNode: picked.zNode, ...(picked.fit ? { fit: true, label: picked.label, span: picked.span } : {}) }; }
        else {
          const rs = PSm.strutRootStation(st, nodeCage(refP)[2]);
          pil = rs && rs.pillar ? rs.pillar : null;
          pilWhy = (pilWhy ? pilWhy + '; ' : '') + (pil ? '' : rs ? 'its ring (' + rs.tag + ') has no pillar' : 'no pillar');
        }
      } catch (e) { pil = null; pilWhy = 'no pillar record'; }
    }
    if (byRoot.size) {
      const bags = { alloy: GG.Bag(), steel: GG.Bag(), strut: GG.Bag() };
      let sLen = 0, sN = 0, dSnap = 0, dOff = 0, onWing = 0, onFrame = 0;
      const strutMembers = [];         // G179.2: each member's pin and tip
      STRUTS_OUT = strutMembers;       // G477: the tank layer's strut pods read them
      for (const [root, tips] of byRoot) {
        const rp = N2[root].p;
        // on the pillar: the seed at the band's middle, the snap held inside the band (its z window the band's
        // half-width), the lateral trim as before; off it, the frame node plus the trim
        const seed = nodeCageBody([rp[0] + (pil ? 0 : sx), rp[1], rp[2]]);
        if (pil) seed[2] = pil.zc;
        const site = SG.strutSite(AF, seed, 0, P.wgStrutX || 0,
                                  pil ? { win: Math.max(0.005, 0.5 * (pil.z1 - pil.z0) - 0.004) } : undefined);
        // NO SKIN, NO PLATE (2026-09-05, the user's report: the fittings
        // "look for a plate to attach to ... it fails in some cases,
        // resulting in a distorted mesh, extending into the cabin and the
        // pilot"). Where the airframe says there is no covering at the site —
        // a naked frame, or a flank whose door has been removed — the foot
        // roots on the nearest TRUSS MEMBER with a lug pair, exactly as an
        // open-frame undercarriage leg does. `memberFrame` is GEAR_GEN's, and
        // is the same answer the gear layer asks for: one description of
        // "the nearest tube", not a second copy of it here.
        const solid = !bareSkin && (!AF.solidAt || AF.solidAt(site.z, site.ang));
        // STRUT-AXLE (24 Nov): a strut rooted on a MAIN AXLE node (61_gen_frame, bracing.strutAxle) stands its lug pair
        // on the axle's outer end - outboard of the wheel, the extended axle - not on the fuselage's skin or a tube
        const onAxle = /^AXLE[LR]$/.test((N2[root] && N2[root].tag) || '');
        // (WS-129: on the axle the gear layer DREW - its contact of this side, this build's: the page builds the gear
        // first when the axle foot is on; the preview frame's own axle node only where no gear was drawn)
        const axleMount = () => {
          const c0 = nodeCageBody(rp), out = c0[0] >= 0 ? 1 : -1;
          const GR = window.CAGE_GEAR;
          const mains = GR && Array.isArray(GR.contacts) ? GR.contacts.filter(q => q && q.p && Math.sign(q.p[0]) === out && Math.abs(q.p[0]) > 0.05) : [];
          const dr = mains.length ? mains.reduce((a, q) => Math.abs(q.p[0]) > Math.abs(a.p[0]) ? q : a) : null;
          const c = dr ? dr.p : c0;
          const wR = dr && dr.R > 0 ? dr.R : (+(def.spec.gear && def.spec.gear.wheelR) || 0.16);
          return { p: [c[0] + out * (0.45 * wR + 0.06), c[1], c[2]], n: [0, 1, 0], fore: [0, 0, 1], side: [out, 0, 0], r: 0.015, d: 0 };
        };
        const mount = onAxle ? axleMount() : solid ? null
          : GG.memberFrame(window.CAGE_MEMBERS,
                           AF.surf(site.z, site.ang), FS,
                           Math.max(0.25, AF.halfWAt(site.z) * 1.2));
        // FRONT FIRST: cage z is forward, so the front spar's fitting is the
        // larger z, and it takes the forward pin.
        const ends = tips
          .map(id => { const q = N2[id].p;
                       return { top: nodeCage([q[0] + sx, q[1], q[2]]),
                                beam: nodeCage(q), id }; })
          .sort((a, b) => b.top[2] - a.top[2]);
        const r = SG.strutBuild(bags, AF, site, ends, { wingRay, mount, round: SOPT.round });
        // the jury strut off each drawn member: from its clamp on the DRAWN strut (pin -> tip at juryAt) to the
        // beam's far end - a wing spar node is on the mean line, so it stops on the wing's arriving face (the
        // strut's own ray rule, strutBuild), a cabin longeron node where it is
        if (r && SOPT.jury)
          r.struts.forEach((st2, i) => {
            const md = midOf.get(ends[i] && ends[i].id), to = md != null ? juryOf.get(md) : null;
            if (to == null) return;
            const q = N2[to].p;
            const a0 = st2.pin.map((v, k) => v + SOT.juryAt * (st2.tip[k] - v));
            let e = nodeCage([q[0] + (pil ? 0 : sx), q[1], q[2]]);
            if (wingRay && /^W[FR]$/.test(N2[to].tag || '')) {
              const up = a0[1] < e[1] ? -1 : 1;
              const hit = wingRay([e[0], e[1] + up * 0.6, e[2]], [0, -up, 0]);
              if (hit) e = hit.p;
            }
            SG.juryBuild(bags, a0, e, st2, { round: SOPT.round, t: SOT.juryT });
          });
        if (r) {
          if (r.pivot) onFrame++;
          dSnap = Math.max(dSnap, site.snap.d);
          for (const st2 of r.struts) {
            sLen += st2.len; sN++;
            strutMembers.push({ pin: st2.pin, tip: st2.tip });
            dOff = Math.max(dOff, st2.off);
            if (st2.tip !== st2.node) onWing++;
          }
        }
      }
      if (sN) {
        const sg = new THREE.Group();
        // the part table resolves a hit through the nearest name on the way
        // up (editor.js HIT_NAME), so the group carries it and the three
        // meshes under it do not need one each
        sg.name = 'edFit_liftstrut';
        // G179.2: THE STRUTS ARE A PART OF THE FLOWN AEROPLANE, by identity
        // (G55's rule): the join reads these lines off the group and the
        // game poses every vertex along its own member, pin to tip
        sg.userData.strutMembers = strutMembers;
        // the struts JOIN the livery (phase C): painted trim by default,
        // following the fuselage's colour; the flat Standard stays as the
        // no-editor fallback. surf 0 — a strut has no lattice.
        bags.strut.mesh(sg,
          (window.CAGE_SECMAT && window.CAGE_SECMAT('strut',
            { surf: 0, fieldM: 1, tint0: COLS.liftstrut })) || MAT.liftstrut);
        bags.alloy.mesh(sg, GG.gearMat('alloy'));
        bags.steel.mesh(sg, GG.gearMat('steel'));
        group.add(sg);
        strutOn = true;
        // WHAT THE STATUS LINE SAYS, and why each number is there:
        //   snap   how far the frame's strut root was from the built skin
        //   off    how far the drawn wing fitting is from its BEAM's own end
        //          — the visuals' whole licence, reported every build
        //   fwd    the fore/aft trim actually applied, with ! when clamped
        strutNote = 'strut: snap ' + (dSnap * 1000).toFixed(0) +
          ' mm · ' + (sLen / sN).toFixed(2) + ' m · ' + onWing + '/' + sN +
          ' on wing · off ' + (dOff * 1000).toFixed(0) + ' mm' +
          // ...and it is shown when the trim is NON-ZERO **or** when it was
          // clamped, which are not the same thing: a wing whose band has
          // collapsed clamps a moved slider back to zero, and that is exactly
          // the case the player most needs told about.
          (Math.round(+P.pilSnap || 0) === 1 ? (pil ? ' · on the ' + pil.label : ' · NOT on a pillar (' + pilWhy + ')') : '') +
          (sx || clamped ? ' · fwd ' + (-sx).toFixed(2) +
                           (clamped ? '!' : '') : '') +
          // ...and whether the foot found skin to bolt a doubler to, or went
          // to the frame instead. A silent switch between two fittings is a
          // fitting nobody can check.
          (onFrame ? ' · ' + onFrame + ' on frame' : '');
      }
    }
  }
  if (stat && strutNote) stat.textContent += '  ·  ' + strutNote;
  const yes = () => true;
  // G274: THE LONGERON IN THE CUT — the carry-through 61_gen_frame builds,
  // drawn by the loft when the centre section is cut or removed; a fitting
  // (no field), its own livery section following the struts' paint
  if (gs.longeron) {
    const parts = pickParts(gs.longeron, yes, toCage, null);
    if (parts.x) {
      const o2 = WIRE
        ? new THREE.LineSegments(parts.x.wire, wireMat('liftstrut'))
        : new THREE.Mesh(parts.x.geo,
            (window.CAGE_SECMAT && window.CAGE_SECMAT('wingLongeron',
              { surf: 0, fieldM: 1, tint0: COLS.liftstrut })) || MAT.liftstrut);
      o2.name = 'edFit_longeron';
      group.add(o2);
    }
  }
  for (const nm of (strutOn ? ['pitot'] : ['liftstrut', 'pitot']))
    if (gs[nm]) {
      // the strut and the pitot are FITTINGS, not skin: no ribs, no spars,
      // no field — they take the shader's triplanar branch
      const parts = pickParts(gs[nm], yes, toCage, null);
      if (parts.x) {
        const o2 = WIRE
          ? new THREE.LineSegments(parts.x.wire, wireMat(nm))
          : new THREE.Mesh(parts.x.geo, MAT[nm]);
        o2.name = 'edFit_' + nm;      // G59.2: named, so it can be measured
        group.add(o2);
      }
    }
  // CONTROL SURFACES EXPLODE (G32, user): unbolt aft and slightly down —
  // assembly-style, scaled like the cage parts
  for (const nm of ['ailR', 'ailL', 'flapR', 'flapL', 'brkR', 'brkL'])   // (AIRBRAKES: the plates, wing skin too)
    if (gs[nm]) {
      // AN AILERON IS WING SKIN. It carries the field like the rest of the
      // covering — same ribs, same spar coordinate, same tapes — because it
      // is built out of the same wing and hinged off it. Giving it the
      // AEROSKIN material and NOT the field would leave one material on
      // both shader branches at once, which is the one thing the split
      // cannot express (the same trap cageCut sprang in G66).
      const parts = pickParts(gs[nm], yes, toCage, null, wingField(gs[nm]), null, true);   // WS-061: the side caps flat
      if (parts.x) {
        const o = WIRE ? new THREE.LineSegments(parts.x.wire, wireMat(nm))
                       : new THREE.Mesh(parts.x.geo, wingMat(nm));
        if (ex > 0) o.position.set(0, -0.18 * ex, -0.65 * ex);
        // G59: NAMED for the join's snapshot, exactly as the engine layer
        // names its prop — these are the surfaces that must deflect on the
        // flown aeroplane. The hinge line is the group's own inboard/
        // outboard extent at its FORWARD edge; the join derives it.
        o.name = 'edSurf_' + nm;
        group.add(o);
      }
    }
  scene.add(group);

  // G133: THE UNDERSIDE, PUBLISHED. The gear layer's low-wing rule needs
  // "the wing's lower skin at plan position (x, z)", and it must be the
  // wing that is DRAWN — the strut fittings' own rule, one block up. One
  // vertical ray cast up from below the aeroplane against fresh probe
  // meshes of the skin classes (fresh so an EXPLODED view still measures
  // the wing at its own place — the dims-pane rule); the answer is the
  // lowest skin point above that position with its normal turned downward,
  // or null off the planform. Cage-space metres, the gear layer's units.
  let underAt = null, overAt = null, leAt = null, teAt = null, wbox = null;
  if (skinProbe.length && THREE.Raycaster) {
    const pg = new THREE.Group();
    // DoubleSide, explicitly: the Raycaster culls by material.side, and an
    // upward ray meets the underside's faces from behind their winding —
    // measured, the main section answered null while the centre answered,
    // purely on which way each class's triangles happened to wind.
    const pm = new THREE.MeshBasicMaterial({ userData: { progOwner: 'aircraft / wing / skin ray probe' }, side: THREE.DoubleSide });
    for (const g of skinProbe) pg.add(new THREE.Mesh(g, pm));
    pg.updateMatrixWorld(true);
    const rc = new THREE.Raycaster();
    rc.far = 1000;
    const o = new THREE.Vector3(), d = new THREE.Vector3(0, 1, 0);
    underAt = (x, z) => {
      o.set(x, -60, z);
      rc.set(o, d);
      const h = rc.intersectObject(pg, true);
      if (!h.length || !h[0].face) return null;
      const n = h[0].face.normal;
      const sg2 = n.y > 0 ? -1 : 1;
      return { y: h[0].point.y, n: [n.x * sg2, n.y * sg2, n.z * sg2] };
    };
    // THE UPPER SKIN AND THE LEADING EDGE (2026-09-04, the engine mounts): the
    // same probe, cast DOWN for the top; and `leAt(x)` walks the planform
    // from the front at lateral x until both skins answer — the leading edge
    // at that station, with the wing's top and bottom there. Metres, the
    // engine and cowl layers' units.
    const dDn = new THREE.Vector3(0, -1, 0);
    overAt = (x, z) => {
      o.set(x, 60, z);
      rc.set(o, dDn);
      const h = rc.intersectObject(pg, true);
      return h.length ? { y: h[0].point.y } : null;
    };
    const bb = new THREE.Box3().setFromObject(pg);
    wbox = { min: [bb.min.x, bb.min.y, bb.min.z], max: [bb.max.x, bb.max.y, bb.max.z] };
    leAt = x => {
      const N = 48;
      for (let k = 0; k <= N; k++) {
        const z = bb.max.z - (bb.max.z - bb.min.z) * k / N;
        const t = overAt(x, z), u = underAt(x, z);
        if (t && u) return { z, yTop: t.y, yBot: u.y };
      }
      return null;
    };
    // ...and the TRAILING edge, walked from the back (a pusher nacelle's face)
    teAt = x => {
      const N = 48;
      for (let k = 0; k <= N; k++) {
        const z = bb.min.z + (bb.max.z - bb.min.z) * k / N;
        const t = overAt(x, z), u = underAt(x, z);
        if (t && u) return { z, yTop: t.y, yBot: u.y };
      }
      return null;
    };
  }
  // ---- G185: THE SECOND PLANE -------------------------------------------
  // The same extraction, classing, field and dressing as the first plane,
  // over the loft's own `skin2` group and the second plane's spar record —
  // into ITS OWN group (cageLayer:wing2) so a click resolves to its own
  // part, with its own probes published beside the first's. The first
  // plane's block above is untouched (its picture is every monoplane's).
  // Not on this plane, by design: the lamp bay (the light layer chooses a
  // plane at G185.10), the pitot, the fuselage lift struts (a biplane has
  // none; the truss is the brace layer's), the glass carry-through.
  const probesOf = geos => {
    let uA = null, oA = null, lA = null, tA = null, bx = null;
    if (geos.length && THREE.Raycaster) {
      const pg = new THREE.Group();
      const pm = new THREE.MeshBasicMaterial({ userData: { progOwner: 'aircraft / wing / skin ray probe' }, side: THREE.DoubleSide });
      for (const g of geos) pg.add(new THREE.Mesh(g, pm));
      pg.updateMatrixWorld(true);
      const rc = new THREE.Raycaster();
      rc.far = 1000;
      const o = new THREE.Vector3(), dUp = new THREE.Vector3(0, 1, 0), dDn = new THREE.Vector3(0, -1, 0);
      uA = (x, z) => { o.set(x, -60, z); rc.set(o, dUp);
        const h = rc.intersectObject(pg, true); if (!h.length || !h[0].face) return null;
        const n = h[0].face.normal, sg2 = n.y > 0 ? -1 : 1;
        return { y: h[0].point.y, n: [n.x * sg2, n.y * sg2, n.z * sg2] }; };
      oA = (x, z) => { o.set(x, 60, z); rc.set(o, dDn);
        const h = rc.intersectObject(pg, true); return h.length ? { y: h[0].point.y } : null; };
      const bb = new THREE.Box3().setFromObject(pg);
      bx = { min: [bb.min.x, bb.min.y, bb.min.z], max: [bb.max.x, bb.max.y, bb.max.z] };
      lA = x => { for (let k = 0; k <= 48; k++) { const z = bb.max.z - (bb.max.z - bb.min.z) * k / 48;
        const t = oA(x, z), u = uA(x, z); if (t && u) return { z, yTop: t.y, yBot: u.y }; } return null; };
      tA = x => { for (let k = 0; k <= 48; k++) { const z = bb.min.z + (bb.max.z - bb.min.z) * k / 48;
        const t = oA(x, z), u = uA(x, z); if (t && u) return { z, yTop: t.y, yBot: u.y }; } return null; };
    }
    // ...and the raw ray the brace layer lands a fitting with (plane 0's
    // wingRay, over this plane's own skin: the interplane plates, the wire
    // lugs and a cabane's tips found no skin on the second plane before
    // the biplane audit of 2026-09-21 — `4 plates on skin` of 8)
    let ray = null;
    if (geos.length && THREE.Raycaster) {
      const pg = new THREE.Group();
      const pm = new THREE.MeshBasicMaterial({ userData: { progOwner: 'aircraft / wing / skin ray probe' }, side: THREE.DoubleSide });
      for (const g of geos) pg.add(new THREE.Mesh(g, pm));
      pg.updateMatrixWorld(true);
      const rc = new THREE.Raycaster();
      rc.far = 1.2;
      const o = new THREE.Vector3(), d = new THREE.Vector3();
      ray = (from, dir) => {
        o.set(from[0], from[1], from[2]);
        d.set(dir[0], dir[1], dir[2]).normalize();
        rc.set(o, d);
        const h = rc.intersectObject(pg, true);
        if (!h.length || !h[0].face) return null;
        const n = h[0].face.normal;
        const sg2 = n.x * d.x + n.y * d.y + n.z * d.z > 0 ? -1 : 1;
        return { p: h[0].point.toArray(), n: [n.x * sg2, n.y * sg2, n.z * sg2] };
      };
    }
    return { underAt: uA, overAt: oA, leAt: lA, teAt: tA, box: bx, wingRay: ray };
  };
  const rootYOf = PL => {
    const i = PL && PL.wf && PL.wf.R && PL.wf.R.F ? PL.wf.R.F[0] : null;
    return i != null ? nodeCage(N2[i].p)[1] : yAnchor;
  };
  let plane1 = null;
  const PL1 = def.parts.planes && def.parts.planes[1];
  if (+P.w2On && gs.skin2 && PL1 && !WIRE) {
    const W1 = def.spec.wings[1] || {};
    const WN2 = new Set();
    for (const side of [PL1.wf.L, PL1.wf.R]) if (side)
      for (const arr of [side.F, side.R]) if (arr) for (const i of arr) WN2.add(i);
    const vert2 = g => i => {
      let any = false;
      for (let k = 0; k < G_INFL; k++) {
        const w = g.ww[i * G_INFL + k];
        if (w > 1e-6) { if (!WN2.has(g.wi[i * G_INFL + k])) return false; any = true; }
      }
      return any;
    };
    const zRoot2 = PL1.zRoot || 0;
    const tipOn2 = (W1.tipR || 0) > 1e-6, tipZ2 = tipOn2 ? W1.tipZ : Infinity;
    const ribZ2 = (PL1.ribZ || []).slice().sort((a, b) => a - b)
      .filter((z, i, A) => i === 0 || z - A[i - 1] > 1e-4);
    const field2 = g => {
      if (!g.uv) return null;
      return i => {
        const cf = g.uv[i * 2];
        const az = Math.abs(toBody([g.pos[i*3], g.pos[i*3+1], g.pos[i*3+2]])[2]);
        const chord = PL1.chordAt ? PL1.chordAt(az) : 1;
        let st = 0;
        if (ribZ2.length) {
          let k = 0;
          while (k < ribZ2.length && ribZ2[k] < az) k++;
          const lo = k > 0 ? ribZ2[k - 1] : zRoot2;
          const hi = k < ribZ2.length ? ribZ2[k] : ribZ2[ribZ2.length - 1];
          const d = hi - lo;
          st = k + (d > 1e-6 ? (az - hi) / d : 0);
        }
        return [az - zRoot2, cf * chord, st, (cf - sparF) / sparSpan];
      };
    };
    const class2 = cen => {
      const az = Math.abs(toBody(cen)[2]);
      if (az <= zRoot2 + 1e-3) return 'centre';
      if (tipOn2 && az >= tipZ2 - 1e-3) return 'tip';
      return 'main';
    };
    group2 = new THREE.Group();
    group2.name = 'cageLayer:wing2';
    const probe2 = [];
    const parts2 = pickParts(gs.skin2, vert2(gs.skin2), toCage, class2, field2(gs.skin2), new Set(['main', 'centre', 'tip']));
    for (const cl of ['main', 'centre', 'tip']) {
      const pr = parts2 && parts2[cl];
      if (!pr) continue;
      const o = new THREE.Mesh(pr.geo, wingMat(cl, 1));
      // (P2, the Super Petrel's V2: the second plane's skin takes its wheel well too - a cut names its plane, `plane`)
      o.userData.wingSkin = cl; o.userData.wingPlane = 1;
      group2.add(o); probe2.push(pr.geo); faces += pr.geo.index.count / 3;
    }
    const yes2 = () => () => true;
    for (const nm of ['ailR', 'ailL', 'flapR', 'flapL']) {
      const g2 = gs[nm + '2'];
      if (!g2) continue;
      const pr = pickParts(g2, yes2(), toCage, null, field2(g2), null, true);   // WS-061: the side caps flat
      if (pr && pr.x) {
        const o = new THREE.Mesh(pr.x.geo, wingMat(nm, 1));
        if (ex > 0) o.position.set(0, -0.18 * ex, -0.65 * ex);
        o.name = 'edSurf_' + nm + '2';
        group2.add(o);
      }
    }
    scene.add(group2);
    plane1 = Object.assign({ k: 1, def, group: group2, semi: PL1.semi, spar: WN2,
                             rootY: rootYOf(PL1), zRoot: zRoot2, skinGeos: probe2 }, probesOf(probe2));
  }
  const plane0 = { k: 0, def, group, semi: def.spec.geom && def.spec.geom.semi,
                   spar: WN, rootY: rootYOf(def.parts.planes && def.parts.planes[0]),
                   zRoot, underAt, overAt, leAt, teAt, box: wbox, wingRay,
                   // (HULL-B38: the skin's own geometries, cage metres - the pylon indexes them for its rays)
                   skinGeos: skinProbe };
  const planes = plane1 ? [plane0, plane1] : [plane0];
  let lowest = 0, upper = 0;
  planes.forEach((pl, i) => { if (pl.rootY < planes[lowest].rootY) lowest = i;
                              if (pl.rootY > planes[upper].rootY) upper = i; });

  // G238: THE SURFACES, WITH WHAT IT TAKES TO HANG HARDWARE ON THEM. The
  // generator knows the hinge line, the nose radius the cove was built to and
  // the section's own two directions (63_gen_wing publishes them with each
  // moving group); this maps them into the cage's metres, which is the frame
  // every other layer's hardware is drawn in. Measuring these back off the
  // baked mesh would be a second opinion about a number that is not in doubt.
  const surfs = [];
  for (const mv of (pay.moving || [])) {
    if (!mv.line || !mv.aft || !mv.up) continue;
    const dirC = d => {
      const a = toCage(mv.p);
      const b = toCage([mv.p[0] + d[0], mv.p[1] + d[1], mv.p[2] + d[2]]);
      const v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const L = Math.hypot(v[0], v[1], v[2]) || 1;
      return [v[0] / L, v[1] / L, v[2] / L];
    };
    surfs.push({ name: mv.group, kind: mv.group.lastIndexOf('ail', 0) === 0 ? 'ail' : mv.group.lastIndexOf('brk', 0) === 0 ? 'brk' : 'flap',
                 line: [toCage(mv.line[0]), toCage(mv.line[1])],
                 aft: dirC(mv.aft), up: dirC(mv.up),
                 r: mv.r, chord: mv.chord, side: mv.side,
                 plane: /2$/.test(mv.group) ? 2 : 1,
                 slide: mv.slide ? (() => {
                   const a = toCage(mv.p);
                   const b = toCage([mv.p[0] + mv.slide[0], mv.p[1] + mv.slide[1],
                                     mv.p[2] + mv.slide[2]]);
                   return [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
                 })() : null });
  }
  // THE ROOT FILLET (FUSELAGE-DRAG build 12): drawn off the body and the wing as they stand - wfDraw below
  try { planes.forEach((pl, k) => wfDraw(P, mesh, FS, pl, k ? '2' : '')); }
  catch (e) { if (stat) stat.textContent += '  ·  fillet: ' + e.message; if (window.WF_DEBUG) console.log('WF threw ' + e.stack); }
  window.CAGE_WING = { surfs,
                       struts: STRUTS_OUT,   // G477: the drawn lift struts, {pin, tip} in cage metres
                       strutPil: STRUT_PIL,  // PILLAR-ANCHORS P4: the picked pillar { key, zNode } (the join writes its station)
                       def, semi: def.spec.geom && def.spec.geom.semi,
                       skinFaces: faces, anchor: { zCab, yAnchor, dx, dy, dxWin, dyWin }, group,
                       underAt, overAt, leAt, teAt, box: wbox,
                       // G185: what the BRACE layer needs to put a fitting on
                       // this wing and on the body it stands on
                       wingRay, nodeCage, nodeCageBody, AF, FS,
                       // G185: every plane, with the index of the lowest (the
                       // gear's) and the upper (the pylon engine's)
                       planes, lowest, upper,
                       // G1283: what the resolve made of each plane's planform
                       // rows (the rows' notes read it back)
                       flown: def.spec.wings.map((w, k) => ({
                         span: w.span, chord: w.chord, taper: w.taper,
                         of: k === 0 ? { span: +P.wgSpan, chord: +P.wgChord, tip: +P.wgChordTip }
                                     : { span: +P.w2Span, chord: +P.w2Chord, tip: +P.w2ChordTip } })) };
  // THE TWIN BOOMS (2026-09-04, TWIN-BOOM spec §1.3; REBUILT G267 — the
  // user: "their end toward the wing should be profiled, customizable like
  // the nose cone (from ogival to conical). Their other end should offer the
  // same thing. We should be able to control their profile (square, round),
  // their vertical and horizontal thickness at fore and aft ends, and the
  // type of cap"): two lofts off the wing's TRAILING EDGE at ±boomX, level,
  // `boomLen` of straight body each, carrying the fins the fin layer builds
  // twice and the stab the stab layer seats between them. The loft is
  // _boom_gen.js's — a superellipse section from (boomWf x boomHf) at the
  // wing to (boomWa x boomHa) at the tail, a fairing at each end (cone to
  // ogive, its own length) closed by a cap (point / flat / round). Drawn
  // here because only the wing knows its trailing edge; published as
  // CAGE_BOOMS (scene metres) for the fin, the stab, the join and the pins.
  // ITS OWN LAYER (G267): the group is `cageLayer:boom` and the meshes
  // `edBoomL/R`, so a click resolves to the Twin booms part and the
  // highlight finds them (they wore the wing's layer name and the boom
  // part looked in the cage mesh — "the booms are not selectable"); and
  // ITS OWN SECTION, `boomSkin`, a child of the body in AEROSKIN's table, so
  // the tubes wear the fuselage's paint (they asked for `body`, which is a
  // cage section the layer factory does not know, and fell back to a bare
  // white MeshStandardMaterial — "the twin booms do not get the colour of
  // the rest of the chassis").
  // THE WING RADIATORS (27 Oct): their own layer and section, as the twin booms below are (`cageLayer:rad`,
  // `radSkin` - the wing's paint until repainted); lofted on the drawn lower skin (underAt), cage metres
  if (radGroup) { radGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); });
                  if (radGroup.parent) radGroup.parent.remove(radGroup); radGroup = null; }
  if (+P.radMode > 0 && underAt && leAt && teAt) {
    radGroup = new THREE.Group();
    radGroup.name = 'cageLayer:rad';
    let rm = null;
    try {
      if (window.CAGE_SECMAT) rm = window.CAGE_SECMAT('radSkin', { surf: 0, fieldM: 1, struct: 1, side: THREE.DoubleSide });
    } catch (e) {}
    if (!rm) rm = new THREE.MeshStandardMaterial({ userData: { progOwner: 'aircraft / wing radiators / skin fallback' }, color: 0x8a8f96, metalness: 0.3, roughness: 0.5, side: THREE.DoubleSide });
    const coreM = new THREE.MeshStandardMaterial({ userData: { progOwner: 'aircraft / wing radiators / core' }, color: 0x1b1d1f, metalness: 0.4, roughness: 0.8, side: THREE.DoubleSide });
    // a rounded rectangle, top edge at yT, depth d, half-width hw, corner r; NP points, clockwise from top left
    const NP = 28;
    const ring = (xc, yT, d, hw, z) => {
      const r = Math.max(0.005, Math.min(0.42 * d, 0.45 * hw)), pts = [];
      const per = [];   // the perimeter, as (x, y) offsets
      const arc = (cx, cy, a0, a1, n) => { for (let i = 0; i <= n; i++) {
        const a = a0 + (a1 - a0) * i / n; per.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } };
      per.push([-hw, 0]); per.push([hw, 0]);
      arc(hw - r, -d + r, 0, -Math.PI / 2, 6);
      arc(-hw + r, -d + r, -Math.PI / 2, -Math.PI, 6);
      // resample to NP evenly by index (the perimeter is short; the arcs carry the shape)
      for (let i = 0; i < NP; i++) {
        const t = i / NP * per.length, j = Math.floor(t) % per.length, k2 = (j + 1) % per.length, f = t - Math.floor(t);
        pts.push([xc + per[j][0] + (per[k2][0] - per[j][0]) * f, yT + per[j][1] + (per[k2][1] - per[j][1]) * f, z]);
      }
      return pts;
    };
    const loft = (rings, mat, name) => {
      const pos = [], idx = [];
      for (const rg of rings) for (const p of rg) pos.push(p[0], p[1], p[2]);
      for (let a = 0; a + 1 < rings.length; a++)
        for (let i = 0; i < NP; i++) {
          const i2 = (i + 1) % NP, A = a * NP + i, B = a * NP + i2, C = (a + 1) * NP + i, D = (a + 1) * NP + i2;
          idx.push(A, C, B, B, C, D);
        }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx); g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat); m.name = name; radGroup.add(m);
    };
    const cap = (rg, mat, name) => {           // a flat fill of one ring (the matrix behind a lip)
      const pos = [], idx = [], c = [0, 0, 0];
      for (const p of rg) { pos.push(p[0], p[1], p[2]); c[0] += p[0] / NP; c[1] += p[1] / NP; c[2] += p[2] / NP; }
      pos.push(c[0], c[1], c[2]);
      for (let i = 0; i < NP; i++) idx.push(NP, i, (i + 1) % NP);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx); g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat); m.name = name; radGroup.add(m);
    };
    const one = (s, k, tag) => {
      const xc = s * (+P.radX), le = leAt(xc), te = teAt(xc);
      if (!le || !te) return;
      const chord = le.z - te.z, L = (+P.radLen) * k, W2 = 0.5 * (+P.radW) * k, H = (+P.radH) * k;
      const z0 = le.z - (+P.radAt) * chord;
      const NZ = 22, outer = [], inner = [];
      for (let i = 0; i <= NZ; i++) {
        const u = i / NZ, z = z0 - u * L;
        const sk = underAt(xc, z) || underAt(xc, Math.max(te.z + 0.01, Math.min(le.z - 0.01, z)));
        const yT = (sk ? sk.y : le.yBot) + 0.02;          // the duct's top runs just inside the skin
        // the side view: the inlet lip at 0.82, the deepest a third back, the exit at 0.72
        const d = H * (u < 0.33 ? 0.82 + 0.18 * Math.sin(u / 0.33 * Math.PI / 2)
                                : 1 - 0.28 * Math.pow((u - 0.33) / 0.67, 1.6));
        const hw = W2 * (0.94 + 0.06 * Math.sin(Math.PI * u));
        outer.push(ring(xc, yT, d + 0.02, hw, z));
        if (i === 0 || i === NZ) inner.push(ring(xc, yT, (d + 0.02) * 0.84 - 0.005, hw * 0.86, z + (i ? 0.03 : -0.05) * L));
      }
      loft(outer, rm, 'edRad' + tag);
      loft([outer[0], inner[0]], rm, 'edRadLip' + tag);              // the inlet lip, rolled in
      loft([inner[1], outer[NZ]], rm, 'edRadExit' + tag);            // the exit's wall
      cap(inner[0], coreM, 'edRadCore' + tag);                       // the matrix behind the inlet
      cap(inner[1], coreM, 'edRadCoreAft' + tag);
      // the exit flap: the duct's lower wall carried on, hinged down by radFlap
      const fl = (+P.radFlap) * Math.PI / 180, fL = 0.22 * L;
      const last = outer[NZ], zE = last[0][2];
      const fp = [], fi = [];
      for (const p of last) if (p[1] < last[0][1] - 0.45 * (+P.radH) * k) fp.push(p);
      if (fp.length >= 2) {
        const pos = [];
        for (const p of fp) pos.push(p[0], p[1], p[2], p[0], p[1] - fL * Math.sin(fl), zE - fL * Math.cos(fl));
        for (let i = 0; i + 1 < fp.length; i++) fi.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 2, 2 * i + 1, 2 * i + 3);
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setIndex(fi); g.computeVertexNormals();
        const m = new THREE.Mesh(g, rm); m.name = 'edRadFlap' + tag; radGroup.add(m);
      }
    };
    // cage x: + is the aeroplane's starboard (the Mk V's radiator side), - its port
    if (Math.round(P.radMode) === 1) { one(1, 1, 'R'); one(-1, 1, 'L'); }
    else { one(1, 1, 'R'); one(-1, +P.radOilK || 0.55, 'L'); }
    scene.add(radGroup);
  }
  drawBooms(scene, P, teAt, leAt);
  if (stat) {
    const g2 = def.spec.geom || {};
    stat.textContent += '  ·  wing: ' + (g2.S ? g2.S.toFixed(1) + ' m2 · ' : '') +
      'span ' + P.wgSpan.toFixed(1) + ' · ' +
      (gspec.wings[0].position) + '/' + gspec.bracing.type +
      // G185: the second plane, its gap (a READOUT — the cabane height and
      // the low band decide it) and its stagger
      (plane1 ? ' · 2 planes · gap ' +
        Math.abs(plane0.rootY - plane1.rootY).toFixed(2) +
        ' m · stagger ' + (+P.w2Stagger || 0).toFixed(2) + ' m' : '');
  }
};
})();
