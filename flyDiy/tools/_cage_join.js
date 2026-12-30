// CAGE JOIN (G45, ROADMAP P3) — the declared physics-bearing table, as
// code. HANDOVER G45 is the authority: a knob reaches the flown
// aeroplane ONLY through the mapping below — JOINED rows write spec
// fields, MEASURED rows read the built cage through its contracts,
// everything else is the game's default (declared gap) or declared
// cosmetic. Every deepening of physics EDITS THE TABLE FIRST, then this
// file.
//
// `cageJoinSpec(P, M, T)` is PURE — P the panel params, M the
// measurements, T the name tables — so tools/_join_check.js can gate it
// in node against flight_core.js. The browser glue below (game bundle
// only, gated on CAGE_UI_LAZY) gathers M from the live contracts and
// wires the `build & fly` button into the editor bar: export → the G7
// save pipeline (GARAGE_SPEC.update since G63: merge → rebuild → apply →
// enterGarage → WIP autosave) → the editor closes onto the stand, where
// the flown aeroplane IS the one this table just built.
'use strict';

// The engine registry map (JOINED): bench dress presets → POWERPLANTS
// rows. The two fantasy presets (flat twin / flat six) have no registry
// row and fall back to the A-65 — declared in HANDOVER G45.
const CAGE_JOIN_ENGINES = {
  'continental A-65': 'a65_sensenich74',
  'continental O-200': 'o200_eprops',
  'lycoming IO-360': 'io360_mccauley',
  'jabiru 2200': 'jabiru2200_std',
  'VW 2180': 'vw2180_wood',
  'flat twin': 'a65_sensenich74',
  'flat six': 'a65_sensenich74',
  'rotax 912 (flat)': 'rotax912_warp',
  'rotax 277': 'rotax277_pusher',
  'rotax 582': 'rotax582_ivo',
  // SMALL-ENGINES (24 Nov): the small end (00_registry.js, its sources there)
  'rotax 185': 'rotax185_direct',
  'Pioneer chainsaw 5.5 hp': 'pioneer55_chainsaw',
  'Hirth F-33': 'hirthf33_belt',
  'Polini Thor 202': 'thor202_belt',
  'Polini Thor 250': 'thor250_belt',
  'Polini Thor 303': 'thor303_belt',
  'Simonini Mini 3': 'simonini_mini3',
  'Joby JM1': 'jobyjm1_direct',
  'Verner Scarlett 7U': 'verner7u_wood',
  'Rotec R3600': 'rotec3600_std',
  'Clerget 9B': 'clerget9b_wood',          // NEW-SHAPES-1: the Camel's rotary
  'P&W R-985': 'r985_hs2b20',
  'P&W R-1830': 'r1830_hs23e50',
  // THE TWO G165 IN-LINES WERE ORPHANS until 2026-09-05: neither had a row
  // here, so an untouched Mikron or Gipsy preset flew as an A-65 through
  // the fallback below — the four-orphan trap, struck a fifth and sixth
  // time. GATE ENGID now asserts every non-fantasy preset maps to a row.
  'Walter Mikron III': 'mikron3_wood',
  'DH Gipsy Major': 'gipsymajor1_wood',
  // the aero Vs (2026-09-05, the V test)
  'Hirth HM 508D': 'hirth508_wood',
  'Argus As 10C': 'argus10c_wood',
  'Rolls-Royce Merlin 66': 'merlin66_rotol4',   // the Spitfire's V12 (27 Oct)
  // the coverage fill (2026-09-05)
  'lycoming O-320': 'o320_mccauley',
  'lycoming O-540': 'o540_hartzell',
  'continental IO-550': 'io550_hartzell3',
  'lycoming IO-720': 'io720_hartzell3',
  'rotax 915 iS': 'rotax915_carbon',
  'rotax 916 iS': 'rotax916_carbon',   // FLAGSHIP (2 Nov)
  'rotax 912 iS': 'rotax912is_warp',   // HULL-B49 (the Super Petrel LS's)
  'Ranger L-440': 'ranger440_wood',
  'Continental W-670': 'w670_hs2b',
  'Jacobs R-755': 'r755_hs2b',
  'Vedeneyev M-14P': 'm14p_v530',
  'P&W R-1340': 'r1340_hs12d40',
  'rotax 503': 'rotax503_wood',
  'EMRAX 268': 'emrax268_carbon',
  'P&W PT6A-42': 'pt6a42_hartzell4',
  'P&W PT6A-60A': 'pt6a60a_hartzell4',
  'RC 2212 outrunner': 'outrunner2212_9x47',
  'RC 6374 outrunner': 'outrunner6374_18x10',
  'e-PPG 12 kW': 'eppg_direct_130',
  'Ruppert 10.5 kW': 'ruppert_e105',
  'FES sustainer': 'fes_folding_100',
  'EMRAX 228': 'emrax228_3blade',
  // TWO MORE ORPHANS (2026-09-05, found by GATE ENGID's new row): the two
  // certified-class electrics flew as an A-65 under their own names
  'pipistrel E-811': 'e811_velis',
  'SP260D-class': 'sp260d_class',
  // the turboprops (2026-09-05) — a preset without a row here flies as an
  // A-65 through the fallback below, which is the four-orphan trap
  'P&W PT6A-114A': 'pt6a114a_hartzell3',
  'P&W PT6A-34': 'pt6a34_hartzell4',
  'P&W PT6A-27': 'pt6a27_hartzell3',   // (12 Nov, FIT-PROCEDURE: the PC-6's)
  // THE ENGINE ROWS (WS-426, 22 Dec 2026): the top-10 presets, each on its own registry row
  'rotax 912 ULS': 'rotax912uls_3blade',
  'continental C85': 'c85_wood',
  'continental C90': 'c90_wood',
  'lycoming O-235': 'o235_mccauley',
  'lycoming O-360': 'o360_sensenich',
  'CubCrafters CC363i': 'cc363i_catto',
  'lycoming AEIO-360': 'aeio360_mt3',
  'lycoming IO-390': 'io390_hartzell',
  'lycoming IO-540 230 hp': 'io540ab_hartzell3',
  'lycoming IO-540 260 hp': 'io540d_hartzell3',
  'lycoming IO-540 300 hp': 'io540k_hartzell3',
  'lycoming AEIO-540': 'aeio540_mt3',
  'lycoming AEIO-580': 'aeio580_mt4',
  'continental IO-360 six': 'io360c_mccauley',
  'Ivchenko AI-14RA': 'ai14ra_us122',
  'PZL ASz-62IR': 'asz62ir_aw4',
  'Warner Scarab': 'scarab_wood',
  'Warner Super Scarab 165': 'superscarab165_wood',
  'P&W PT6A-20': 'pt6a20_hartzell3',
  'P&W PT6A-135A': 'pt6a135a_hartzell3',
  'P&W PT6A-140': 'pt6a140_hartzell3',
  'P&W PT6A-25C': 'pt6a25c_hartzell3',
};

// G132: THE DRAWN BLADE IS THE PHYSICS' AUTHOR. cw_material indexes the cowl
// page's MATERIALS (append-only, its own header's rule); spec.prop.material
// must be a GEN_PROP_MATS key or clampSpec silently converts it to 'wood' —
// so the map is TOTAL over the eight finishes, by family:
//   0 birch, 1 beech      -> wood    (wood laminates — G125's own words,
//                                     "same physics family as wood")
//   2 aluminium           -> alu
//   3 carbon/epoxy        -> carbon
//   4 glass/epoxy         -> carbon  (composite family; glass earns its own
//   5 wood core + CFRP    -> carbon   GEN_PROP_MATS row when it is priced —
//                                     carbon over-prices it, which is the
//                                     safe direction, never an exploit)
//   6 maple, 7 walnut     -> their own G125 rows
// APPEND ONLY, in step with MATERIALS; _join_check walks every entry.
// ENGINE-DIALS C (9 Nov): THE PHYSICS FIELDS A CAGE BUILD HOLDS AT A CONSTANT - nothing the editor draws stands for
// them, so the join writes GEN_DEFAULT's value rather than leave a latent field (GATE ENGINEDIALS holds the copy equal)
const CAGE_JOIN_FIXED = { camber: 0, crownTop: 0.72, crownSide: 0.07 };
const CAGE_JOIN_PROP_MATS = ['wood', 'wood', 'alu', 'carbon', 'carbon',
                             'carbon', 'maple', 'walnut'];

// G189: THE LAMP BAY'S EDGES AS LOFT STATIONS. The light layer declares the
// bay (station as a fraction of the semispan, half-width in metres) and the
// wing layer cuts it; the flown loft has to carry the same two rows or the
// bay it was drawn with is a strip wide again in flight. One arithmetic, in
// the join (this) and the wing layer (wingCutsOf), off the same panel keys —
// through CAGE_BAY_FROM_P when the light layer is loaded, its defaults when
// a node gate builds without it. Null when no lamp is fitted (G98: the wing
// is cut when the lamp is FITTED, not when it is switched on).
// ---- SKINNING, FOR THE BAKE (G210.2) --------------------------------------
// The snapshot reads geometry attributes, and a character's are its BIND
// pose — a T-pose at the armature origin, under the floor. So the bake does
// what the GPU does: the linear blend of the four bone matrices weighting
// this vertex, applied to the position AND (as its 3x3) to the normal, so a
// bent elbow is lit like a bent elbow. `bindMatrix` is the identity for our
// characters (glTF: the skinned node's transform is ignored) but the general
// form costs nothing and cannot be wrong.
// LAZY, because this file is REQUIRED IN NODE (the gates) where THREE does
// not exist — a `new THREE.Vector4()` at module scope took GATE JOIN, BUILD
// and VIEW down with a ReferenceError before the first check ran.
let _skIdx, _skWt, _skBone, _skBlend;
function cageSkinMatrix(sm, vi, out) {
  if (!_skIdx) {
    _skIdx = new THREE.Vector4(); _skWt = new THREE.Vector4();
    _skBone = new THREE.Matrix4(); _skBlend = new THREE.Matrix4();
  }
  const g = sm.geometry;
  _skIdx.fromBufferAttribute(g.attributes.skinIndex, vi);
  _skWt.fromBufferAttribute(g.attributes.skinWeight, vi);
  const el = _skBlend.elements;
  for (let k = 0; k < 16; k++) el[k] = 0;
  for (let i = 0; i < 4; i++) {
    const w = _skWt.getComponent(i);
    if (!w) continue;
    const bi = _skIdx.getComponent(i);
    const bone = sm.skeleton.bones[bi];
    if (!bone) continue;
    _skBone.multiplyMatrices(bone.matrixWorld, sm.skeleton.boneInverses[bi]);
    const be = _skBone.elements;
    for (let k = 0; k < 16; k++) el[k] += be[k] * w;
  }
  // object -> cage frame, through the skin: tmp * bindInv * blend * bind
  return out.multiplyMatrices(_skBlend, sm.bindMatrix)
            .premultiply(sm.bindMatrixInverse);
}

function cageWingCuts(P) {
  if (!P || !+P.lightOn || Math.round(+P.li_baySide || 0) === 3) return null;   // (QOL 2 Dec: no bay, no loft cut)
  const B = (typeof window !== 'undefined' && window.CAGE_BAY_FROM_P)
    ? window.CAGE_BAY_FROM_P(P)
    : { frac: P.li_bayFrac != null ? +P.li_bayFrac : 0.24,
        half: P.li_bayHalf != null ? +P.li_bayHalf : 0.17 };
  const semi = 0.5 * (+P.wgSpan > 0 ? +P.wgSpan : 10);
  const z = semi * B.frac, h = Math.max(0.02, B.half);
  const cs = [z - h, z + h].filter(v => v > 0.05 && v < semi - 0.05);
  return cs.length === 2 ? cs.map(v => +v.toFixed(4)) : null;
}
if (typeof window !== 'undefined') window.CAGE_JOIN_WING_CUTS = cageWingCuts;

// G1283 (CONFIGURATIONS §9): THE WING'S STATION SPEAKS WHEN IT IS CUT. The
// fore / aft row (wgDx) moves the DRAWN wing over its whole range, and the
// join reads the leading edge back off it (M.wingXLE, place.dx zeroed - the
// nudge is in the measurement), so the clamp that binds in the editor is
// clampWing's xLE envelope, not place.dx's: on the Jodel (xLE -0.012 at
// wgDx 0.45) the row stops moving the flown wing near 0.64 m forward. No
// fixed row range can say that (it rides the drawn cabin), so the cut is an
// ERRS row, as the tail's is (P1). PURE, for GATE JOIN. ENV is
// GEN_WING_ENVELOPE; null (no core) says nothing.
function cageWingStationCut(xLE, ENV) {
  const r = ENV && ENV.xLE;
  if (!r || typeof xLE !== 'number' || !isFinite(xLE)) return null;
  if (xLE >= r[0] - 1e-9 && xLE <= r[1] + 1e-9) return null;
  return `wing: the drawn leading edge stands ${xLE.toFixed(3)} m aft of the firewall, outside ` +
         `the flown envelope ${r[0]}–${r[1]} m, and flies clamped — the drawn wing is not the flown ` +
         `wing (the fore / aft row)`;
}

// THE TAIL'S CUTS SPEAK (P1; pure since TAIL-ENV, for GATE JOIN): one line for each measured value the flown envelope
// cuts, by the core's own limits for THIS tail (CORE.genTailEnv, what clampSpec cuts by). CORE null: nothing is said.
// (G3503: a wing drawn past the wing envelope's span is a big aeroplane's, and its tail the big envelope's - by the span
// ASKED; the core's genBig reads the span FLOWN)
function cageTailCuts(P, M, CORE) {
  const out = [], ENV = CORE ? CORE.genTailEnv(+P.wgSpan > CORE.GEN_WING_ENVELOPE.span[1], +P.tailDrawn) : null;
  if (ENV) for (const [key, unit] of [['hSpan', 'm'], ['hChord', 'm'], ['vHeight', 'm'], ['vChord', 'm'],
      ['elevChord', ''], ['rudChord', ''], ['hTaper', ''], ['vTaper', '']]) {
    const v = M[key], r = ENV[key];
    if (!(v > 0) || !r) continue;
    // (G3801: a V from the booms flies its own panels - ivS on the reach the booms or ivReach give - and the
    // tip-to-tip hSpan is a reading, not what the frame builds: an outward one's runs past the stab envelope)
    if (key === 'hSpan' && typeof M.ivAngle === 'number' && M.ivAngle >= 20) continue;
    // TAIL-MSG (12 Dec): a chord is said only where the flown aeroplane USES the stored one. The stab's truss and its
    // strips take the mean chord as Sh / hSpan and the fin's as Sv over its own height (61_gen_frame P4, 62_gen_aero),
    // so a conventional, T or twin-boom stab flies the chord DRAWN whatever hChord is cut to (the LS4-alike's 0.355 m
    // and the Electric trainer's 0.353 were refused for a number no part of them reads). hChord is read by a V without
    // its own panel area (Svt: with it the chord is Svt over the span) and an inverted V from the booms without its own
    // area (ivS); vChord by twin booms (where the fin stands) and by the fin's rake when the rake is not measured. GATE
    // JOIN builds both sides.
    if (key === 'hChord' && !((cageTailIsV(M) && !(M.Svt > 0)) || (typeof M.ivAngle === 'number' && M.ivAngle >= 20 && !(M.ivS > 0)))) continue;
    if (key === 'vChord' && !(M.boomX > 0 || typeof M.vSweep !== 'number')) continue;
    if (v < r[0] - 1e-9 || v > r[1] + 1e-9)
      out.push(`tail: the drawn ${key} ${v.toFixed(3)}${unit} is outside the flown envelope ` +
               `${r[0]}–${r[1]}${unit} and flies clamped — the drawn tail is not the flown tail`);
  }
  return out;
}
// CABIN-1 (21 Dec): THE CABIN'S AND THE TAIL ARM'S CUTS SPEAK too, as the wing's and the tail's do: one line for each
// measured value the flown UPPER bound cuts - the core's own (genFieldClamp on a DRAWN value: LIMITS-UP's and CABIN-1's big
// bounds at any span). PURE, for GATE JOIN. CORE null (no core loaded): nothing is said. The FLOORS are not said here: a
// cabin or arm drawn under its floor (the Rod boat's 0.26 m cabin, the twin-boom pusher's 1.85 m arm) is cut as on master,
// and an ERRS line makes the bench refuse the build - the lower limits are FLOWN-LIMITS' step 2, said there
function cageCabinCuts(M, CORE) {
  const out = [];
  if (!CORE || typeof CORE.genFieldClamp !== 'function' || !M) return out;
  for (const [mk, path, what] of [['halfW', 'cabin.halfW', 'cabin half-width'], ['cabH', 'cabin.h', 'cabin height'],
      ['cabLen', 'cabin.len', 'cabin length'], ['tailArm', 'fuselage.tailArm', 'tail arm']]) {
    const v = M[mk];
    if (!(v > 0)) continue;
    const c = CORE.genFieldClamp(path, v, null, false);
    if (c < v - 1e-6)
      out.push(`cabin: the drawn ${what} ${v.toFixed(3)} m flies at ${c.toFixed(3)} m, the flown bound - the drawn ` +
               `${path.startsWith('cabin') ? 'cabin' : 'fuselage'} is not the flown one`);
  }
  return out;
}
// a V tail, by the join's own rule (cageJoinSpec: a cant of 20 deg or more either way)
function cageTailIsV(M) { return typeof M.tailCant === 'number' && Math.abs(M.tailCant) >= 20; }

// G185: the SECOND plane, from its own rows — the fields of the first plus
// its position band, cabane height, stagger, nudge and its own controls
function cageJoinPlane2(P, T) {
  const c2 = Math.round(P.w2Camber), t2 = Math.round(P.w2Thick);
  const tip = (T.TIP_KEYS || [])[Math.round(P.w2Tip)] || 'rounded';
  const flap = (T.FLAP_KEYS || [])[Math.round(P.w2FlapType)] || 'none';
  return {
    span: P.w2Span, chord: P.w2Chord,
    taper: Math.max(0.2, Math.min(1.0, P.w2ChordTip / Math.max(0.2, P.w2Chord))),
    tipX: +P.w2TipX || 0,
    plan: +P.w2Plan === 1 ? 'elliptic' : null, planAxis: +P.w2Plan === 1 ? +P.w2PlanAxis : null,
    dihedral: P.w2Dihedral, incidence: P.w2Incidence, washout: P.w2Washout,
    naca: c2 * 1000 + (c2 > 0 ? 400 : 0) + t2,
    panels: Math.round(P.w2Panels),
    // (biplane audit, 2026-09-21: 'high' is the fourth stop, the wing
    // layer's W2_POS_KEYS order)
    position: ['parasol', 'mid', 'low', 'high'][Math.round(P.w2Pos)] || 'low',
    cabaneH: Math.round(P.w2Pos) === 0 ? (+P.w2ParaH || 0.45) : null,
    stagger: +P.w2Stagger || 0,
    place: { dx: 0, dy: +P.w2Dy || 0 },
    tip,
    crankAt: P.w2CrankAt > 0 ? P.w2CrankAt : 0,
    crankChord: P.w2CrankAt > 0 ? +P.w2CrankChord : null,
    crankX: P.w2CrankAt > 0 ? (+P.w2CrankX || 0) : null,
    dihedralOut: P.w2CrankAt > 0 ? P.w2DihedralOut : null,
    // (biplane audit: the full centre list and the width, as plane 0's —
    // the join had four of the eight and no width, so a second plane drawn
    // 'removed' or narrowed flew solid at the cabin's width)
    centre: ['solid', 'glass', 'open', 'cutout', 'foreCut', 'topGlass', 'topFuselage', 'removed'][Math.round(P.w2Centre)] || 'solid',
    centreW: +P.w2CentreW > 0 ? +P.w2CentreW : null,
    beam: P.w2Beam == null || +P.w2Beam ? 'on' : 'off',              // T2.3 (48)
    controls: {
      flap: { type: flap, span: P.w2FlapSpan, chord: P.w2FlapChord },
      aileron: { span: +P.w2AilOn ? P.w2AilSpan : 0, chord: P.w2AilChord },
    },
    // SPEC-FIXPOINT (A3): the row is STATED - null is "the aeroplane's own"
    ...(P.w2Cons != null ? { material: Math.round(P.w2Cons) > 0
      ? ['carbon', 'steel', 'fabric', 'alloy', 'aluFabric'][Math.round(P.w2Cons) - 1] : null } : {}),
  };
}

function cageJoinSpec(P, M, T) {
  M = M || {}; T = T || {};
  const cam = Math.round(P.wgCamber), thk = Math.round(P.wgThick);
  const tip = (T.TIP_KEYS || [])[Math.round(P.wgTip)] || 'rounded';
  const flap = (T.FLAP_KEYS || [])[Math.round(P.wgFlapType)] || 'none';
  const spec = {
    // ---- JOINED: the wing rows are the game's own params (G31) ----
    wings: [{
      span: P.wgSpan, chord: P.wgChord,
      taper: Math.max(0.2, Math.min(1.0,
        P.wgChordTip / Math.max(0.2, P.wgChord))),
      // G140: the three stations, explicit — sweep is never written (the
      // resolved wing derives sweepEff from what the stations do), and
      // tipX 0 is a real value: straight
      tipX: +P.wgTipX || 0,
      // the elliptic planform (genPlanLaw), the wing layer's own two fields
      plan: +P.wgPlan === 1 ? 'elliptic' : null, planAxis: +P.wgPlan === 1 ? +P.wgPlanAxis : null,
      dihedral: P.wgDihedral, incidence: P.wgIncidence,
      washout: P.wgWashout,
      naca: cam * 1000 + (cam > 0 ? 400 : 0) + thk,
      panels: Math.round(P.wgPanels),
      position: ['high', 'mid', 'low', 'parasol'][Math.round(P.wgPos)] || 'high',
      // G185: a parasol's cabane height (null on every other position)
      cabaneH: Math.round(P.wgPos) === 3 ? (+P.wgParaH || 0.45) : null,
      tip,
      // HULL-B26: THE TIP'S OWN SHAPE (60_gen_spec GEN_TIP_SHAPE): its length, how far it drops, its fullness - each 0
      // (fullness 1) = the kind's own. STATED (A3): the record, or null when all three are the kind's; a P without the
      // rows (a headless caller) says nothing
      ...(P.wgTipBow != null || P.wgTipDroop != null || P.wgTipFull != null
        ? { tipShape: +P.wgTipBow > 0 || +P.wgTipDroop > 0 || +P.wgTipFull > 1
            ? { bow: +P.wgTipBow > 0 ? +P.wgTipBow : null, droop: +P.wgTipDroop > 0 ? +P.wgTipDroop : null,
                full: +P.wgTipFull > 1 ? +P.wgTipFull : null } : null } : {}),
      // TIP-SKID (60_gen_spec GEN_TIP_SKID): the wingtip skid, its shoe's depth under the skin - absent when off (no key
      // moves the hash of a wing without one)
      // TIP-TE (proto 17 Nov, the Virus: "at the trailing edge, at the tip, the wing seems to go a little forward"): the bow's
      // chord closes from the leading edge only by this share (1: the trailing edge runs straight to the tip) - absent = none
      ...(+P.wgTipTE > 0 ? { tipTE: Math.min(1, +P.wgTipTE) } : {}),
      ...(+P.wgTipSkid ? { tipSkid: +P.wgTipSkidH > 0 ? +P.wgTipSkidH : 0.10 } : {}),
      // GLIDERS (WS-524): the root spar caps' section over the class rule (GEN_RULES.sparCap) - absent at 1
      ...(+P.wgSparCap > 1 ? { sparCap: +P.wgSparCap } : {}),
      // GLIDERS (WS-558): a laminar section (GEN_RULES.laminar) - absent at 0
      ...(+P.wgLaminar === 1 ? { laminar: 1 } : {}),
      // QOL 6 / WS-082: the profile end plate (the wing layer's tipPlateOf: absent = the flat plate)
      ...((typeof window !== 'undefined' && window.CAGE_TIP_PLATE_OF) ? window.CAGE_TIP_PLATE_OF(P) : {}),
      // AIRBRAKES (GEN_RULES.airbrake): the boxes' span and the plate's height - absent when off
      ...(+P.wgBrake ? { airbrake: { z0: P.wgBrakeAt != null ? +P.wgBrakeAt : 0.30,
          z1: (P.wgBrakeAt != null ? +P.wgBrakeAt : 0.30) + (P.wgBrakeLen != null ? +P.wgBrakeLen : 0.16),
          h: P.wgBrakeH != null ? +P.wgBrakeH : 0.20 } } : {}),
      // THE HUB (the rod rooted in the centre section): the centre's rows and the first bay's loop cuts the rod's hump
      // is shaped on (_cage_wing hubHump) - the same keys the wing layer draws with
      // THE HUB (the rod rooted in the centre section): the centre's rows the rod's hump is shaped on - the wing layer's
      // own (_cage_wing CAGE_HUB_ROWS / CAGE_HUB_CUTS), so the flown loft has the drawn one's rows
      ...(typeof window !== 'undefined' && window.CAGE_HUB_ROWS ? window.CAGE_HUB_ROWS(P) : {}),
      crankAt: P.wgCrankAt > 0 ? P.wgCrankAt : 0,
      crankChord: P.wgCrankAt > 0 ? +P.wgCrankChord : null,
      crankX: P.wgCrankAt > 0 ? (+P.wgCrankX || 0) : null,
      dihedralOut: P.wgCrankAt > 0 ? P.wgDihedralOut : null,
      centre: ['solid', 'glass', 'open', 'cutout', 'foreCut', 'topGlass', 'topFuselage', 'removed'][Math.round(P.wgCentre)] || 'solid',
      centreW: +P.wgCentreW > 0 ? +P.wgCentreW : null,              // G274
      beam: P.wgBeam == null || +P.wgBeam ? 'on' : 'off',              // T2.3 (48)
      // G189: the lamp bay's edges as loft stations (null = none), the same
      // arithmetic the wing layer uses, so the flown loft has the bay's rows
      cuts: (typeof window !== 'undefined' && window.CAGE_HUB_CUTS) ? window.CAGE_HUB_CUTS(P, cageWingCuts(P)) : cageWingCuts(P),
      // G2820: THE STOL WING (60_gen_spec genStolCage) - STATED in both
      // states (A3): the record, or null when every device is off, so the
      // garage's per-key merge can take a slat back off. A P without the
      // rows (a headless caller) says nothing. null never reaches the
      // resolved spec (clampWing drops it) nor the certificate's hash
      // (bench.js benchStripCosmetic).
      ...((st => st === undefined ? {} : { stol: st })(typeof genStolCage === 'function' ? genStolCage(P) : undefined)),
      // THE WING'S OWN CONSTRUCTION (G116): 0 says nothing — absent means
      // the aeroplane's own material, which is what every build before this
      // field existed already meant. 1..4 in intCons's display order.
      // G213: the wing's own vocabulary (GEN_SURF_MATERIALS), in the row's
      // order — 'wood' and 'tubeFabric' never reach a wing again
      // SPEC-FIXPOINT (A3, GEN_FIELDS 'wings[].material'): STATED in both
      // states - null when the row is back at 0. Written only when off its
      // default, the garage's per-key merge kept a carbon wing for ever after
      // the row came home. A P without the key (a headless caller) says nothing.
      ...(P.wgCons != null ? { material: Math.round(P.wgCons) > 0
        ? ['carbon', 'steel', 'fabric',
           'alloy', 'aluFabric', 'glass', 'fabricAlu', 'dtube'][Math.round(P.wgCons) - 1] : null } : {}),   // G466: the fifth stop; G2047 the sixth; the D-tube the eighth
    }, ...(+P.w2On ? [cageJoinPlane2(P, T)] : [])],
    bracing: { type: Math.round(P.wgBrace) ? 'cantilever' : 'strut',
               struts: Math.round(+P.wgStruts) === 1 ? 1 : 2,          // T2.3 (83)
               // STRUT-OPTIONS (2026-11-10): the lift strut's section and its jury strut, STATED in both states (A3:
               // null when the row is back at 0, so the garage's merge takes it off; the normaliser deletes the null,
               // so the resolved spec of a build without them is the bytes it was). A P without the row says nothing
               ...(P.wgStrutSec != null ? { section: Math.round(+P.wgStrutSec) === 1 ? 'tube' : null } : {}),
               ...(P.wgJury != null ? { jury: [null, 'wing', 'cabin'][Math.round(+P.wgJury)] || null } : {}),
               // PHYSICS-AUDIT step 2 (2026-11-21): the flying wires' section, stated in both states as the two above
               ...(P.bpWireSec != null ? { wireSection: Math.round(+P.bpWireSec) === 1 ? 'streamline' : null } : {}),
               // G185: the cabane's drawing style where there is one, and the
               // truss on a biplane. SPEC-FIXPOINT (A3): STATED in every state
               // - the defaults (GEN_FIELDS 'bracing.*') where the aeroplane
               // has no cabane / no second plane. "Absent = the defaults" was
               // true of a fresh spec and false through the garage's merge: a
               // biplane switched back to one plane kept its N struts and its
               // wires in the file.
               cabane: (Math.round(P.wgPos) === 3 || +P.w2On) && Math.round(P.bpCabane || 0) ? 'V' : 'N',
               // HULL-B78: the cabane as one central faired pylon (the frame's narrow truss inside it)
               ...((Math.round(P.wgPos) === 3 || +P.w2On) && +P.bpCabPylon ? { cabPylon: 1,
                 // (the hub's pylon: its place and chord - written only off HULL-B78's 0.40 / 0.55)
                 ...(P.bpCabPyAt != null && Math.abs(+P.bpCabPyAt - 0.40) > 1e-6 ? { cabPyAt: +P.bpCabPyAt } : {}),
                 ...(P.bpCabPyLen != null && Math.abs(+P.bpCabPyLen - 0.55) > 1e-6 ? { cabPyLen: +P.bpCabPyLen } : {}) } : {}),
               ...(+P.w2On ? { interplane: ['N', 'I', 'none'][Math.round(P.bpInter || 0)] || 'N',
                               interplaneAt: +P.bpInterAt || 0.62,
                               wires: ['none', 'both', 'flying'][Math.round(P.bpWires == null ? 1 : P.bpWires)] || 'both' }
                           : { interplane: 'none', interplaneAt: 0.62, wires: 'both' }) },
    controls: {
      flap: { type: flap, span: P.wgFlapSpan, chord: P.wgFlapChord },
      // G185: the aileron switch — off is a span of 0, which the clamp admits
      aileron: { span: (P.wgAilOn == null || +P.wgAilOn) ? P.wgAilSpan : 0,
                 chord: P.wgAilChord },
    },
    // ---- JOINED: the registry engine, in the CANONICAL form (the
    // spec's field is `engines: [{type,...}]`; flat `engine` is a
    // derived convenience the normaliser would overwrite) ----
    // JOINED (2026-09-04): THE MOUNT IS THE DRAWN MOUNT. engMount is the
    // engine layer's row; the station each drawn unit was placed at
    // (M.engUnits, measured off the layer in the model frame) rides in as
    // x/y/z so the frame hangs the mass and the thrust where the engine was
    // drawn; a wing pair is two entries. Absent measurements = the spec's
    // own derivation for that mount.
    engines: (() => {
      // G2790 ENGINE-CONFIGS: 4 push-pull / 5 three / 6 four are LAYOUTS
      // (60_gen_spec GEN_ENG_LAYOUTS) — one entry per drawn unit, in the
      // order engineFaces lists them, each entry's own mount
      const mK = Math.round(P.engMount || 0);
      const LAY = mK === 4 ? 'pushPull' : mK === 5 ? 'tri' : mK === 6 ? 'quad' : mK === 7 ? 'tandem' : null;
      // the mounts of each layout, GEN_ENG_LAYOUTS' own lists (the join runs
      // as a node module in GATE JOIN, where the core's globals are not)
      const LAYM = { pushPull: ['nose', 'pusher'], tri: ['nose', 'wing', 'wing'],
                     quad: ['wing', 'wing', 'wing', 'wing'], tandem: ['wingTop', 'wingTop'] }[LAY];
      // (the single mounts' and the pair's list, as GATE TECH reads it; a layout returns before it is used)
      const mk = ({ 0: 'nose', 1: 'pusher', 2: 'wingTop', 3: 'wing', 8: 'fin' })[Math.round(P.engMount || 0)] || 'nose';   // (HULL-B22: 8 the fin)
      const type = CAGE_JOIN_ENGINES[(T.PRESET_NAMES || [])[Math.round(P.engPreset)]]
                || 'a65_sensenich74';
      const EU = Array.isArray(M.engUnits) ? M.engUnits : [];
      const aimK = Math.round(P.engAim || 0);
      const aim = aimK === 1 ? 'puller' : aimK === 2 ? 'pusher' : null;
      const one = (i, mk) => ({
        type, mount: mk, place: { dx: 0, dy: 0 },
        ...(Math.abs(+P.engTilt || 0) > 0.01 ? { tilt: +P.engTilt } : {}),   // G477: the thrust line's tilt, deg, downthrust +
        ...(LAY === 'tandem' ? { aim: i === 0 ? 'puller' : 'pusher' }
            : aim && mk !== 'nose' && mk !== 'pusher' ? { aim } : {}),
        ...(mk !== 'nose' && EU[i] ? { x: EU[i].x, y: EU[i].y, z: Math.abs(EU[i].z) } : {}),
        // G445.1 (the C172 study): THE NOSE ENGINE IS WEIGHED WHERE IT IS
        // DRAWN. The frame placed a nose engine by the prop rule
        // (60_gen_spec: engX = -(0.18 + 0.32 propR)) - 0.49 m ahead of the
        // windscreen-base ring on the user's 172, the block inside the cowl
        // deck - while the engine layer draws its flange 1.17 m ahead, where
        // a 172's is. Measured: 144 kg weighed 0.67 m aft of the drawn
        // engine, the CG 7 % MAC aft of the aeroplane on the screen. The
        // flange the layer drew (M.engUnits, kind 'nose') rides out as `x`
        // like every other mount's.
        // G2365 (DMG-BUNDLE-GREEN): AND ITS HEIGHT. y stayed the spec's
        // thrustline rule (0.36 of the cabin's height): on the user's metal
        // Cessna that hung the flown hub 0.28 m under the drawn one, the
        // disc 2.4 cm INTO the ground at rest where the drawn disc clears
        // it by 0.26 m (a 172's ~10 in) - every taxi a prop strike. The
        // flange's y rides out with its x (the cowl, the mount and the nose
        // leg read engY, now the drawn thrustline). G2790: unit i's own
        // flange (a layout's nose is unit 0, so a single reads EU[0] as before).
        ...(mk === 'nose' && EU[i] && isFinite(EU[i].x)
          ? Object.assign({ x: EU[i].x }, isFinite(EU[i].y) ? { y: EU[i].y } : {}) : {}),
        // SPIT-SHAFT (the user, 1 Dec): the prop shaft's offset over the crank (the reduction gearbox), the single nose
        // mount's - absent when 0. `y` stays the crank's (the flange the layer measured); the frame hangs the blades and
        // the thrust on y + shaftDy (60_gen_spec engShaftDy)
        ...(mk === 'nose' && i === 0 && !LAY && Math.abs(+P.engShaftDy || 0) > 1e-6 && Math.round(+P.engMount || 0) === 0
          ? { shaftDy: Math.max(-0.4, Math.min(0.4, +P.engShaftDy)) } : {}),
        ...(mk === 'wingTop' ? { pylon: Math.max(0.05, +P.engPylonH || 0.30) } : {}),
        // G134: THE DRAWN ENGINE IS THE PHYSICS' AUTHOR — the G132 prop rule,
        // applied to the engine itself. M.engineFacts is engResolve over the
        // same dial dict the mesh build renders (CAGE_ENG_FACTS, one keeper in
        // _cage_eng.js), and it is null exactly when the dials still ARE the
        // applied preset (identity ruling 2026-09-01: an untouched preset
        // flies the registry row under its certified name; a deviated one is
        // "modified <name>"/"custom ...", never a wrong name). The preset key
        // above survives as the fallback row and the prop-diameter default.
        ...(M.engineFacts ? { custom: M.engineFacts } : {}),
        // SND-ENGINE (G1611): THE SOUND ROW — {cyl, arch, twoStroke, dispL}
        // off the dials the engine page shows (CAGE_ENG_SOUND), for the engine
        // voice (src/viewer/audio/engine_config.js). DECLARED PHYSICS-INERT:
        // no resolve, frame or solver path reads it (GATE AUDIO proves the
        // validated builds bit-identical with and without it). Absent when
        // the measurement has none; the voice then reads its fallback table.
        ...(M.engineSound ? { sound: Object.assign({}, M.engineSound) } : {}),
        // G194: the hand, seen from behind (+1 clockwise). A pair's row says
        // same hand / tops inward / tops outward; tops inward is port +1,
        // starboard -1 (down-going blades inboard). A single mount is +1.
        // G2790: a layout's pairs take the row per pair (port first); a
        // push-pull's rear hand is the clamp's (the nose's mirror)
        // HULL-B14: the pylon's form (engPylonForm 1: one blade on the centreline) - absent at the V legs
        ...(mk === 'wingTop' && Math.round(+P.engPylonForm || 0) === 1 ? { pylonForm: 'blade' } : {}),
        // HULL-B30: a wing pair's nacelles on the rear fuselage (engNacOver 2) - the frame hangs them on the body
        ...(mk === 'wing' && Math.round(+P.engNacOver || 0) === 2 ? { pylonAt: 'body' } : {}),
        // HULL-B17: the pylon on the fuselage behind the cabin (engPylonAt 1) - absent on the wing
        ...(mk === 'wingTop' && Math.round(+P.engPylonAt || 0) === 1 ? { pylonAt: 'roof' } : {}),
        // ENGUNITS E1m: where that pylon, or the rear stub, is DRAWN on the body (the engine layer's mountZ): the frame braces
        // the engine to the rings round it. Measured like x; absent on every other mount
        ...(EU[i] && isFinite(EU[i].mountX) && ((mk === 'wingTop' && Math.round(+P.engPylonAt || 0) === 1) || (mk === 'wing' && Math.round(+P.engNacOver || 0) === 2)) ? { mountX: EU[i].mountX } : {}),
        // HULL-B52: the roof pylon's feet that far forward of the engine (m; the frame stands it on the rings there)
        ...(mk === 'wingTop' && Math.round(+P.engPylonAt || 0) === 1 && +P.engPylonFwd ? { pylonFwd: Math.max(-0.6, Math.min(0.8, +P.engPylonFwd)) } : {}),
        sense: mk === 'wing' && Math.round(P.engRotate || 0)
          ? (((LAY ? wingK(i) % 2 : i) === 0) === (Math.round(P.engRotate) === 1) ? 1 : -1) : 1,
      });
      // ENGUNITS E2: THE FREE LIST - an entry per engine the list's units DRAW, each on its own rows (Q: the unit's P, so
      // `one`'s rows below are read off it), at the station the engine layer measured for it (u.list: the unit it belongs
      // to; a pair starboard first: the frame's -z). Nothing drawn (a spec built with no page) = every engine the list states, at
      // the spec's own stations
      const PTF = typeof window !== 'undefined' && window.CAGE_PARTS;
      if (PTF && PTF.unitsFree && PTF.unitsFree(P) && !(P.engOn != null && !+P.engOn)) {
        const out = [], UL = PTF.engUnitsOf(P), hasNose = UL.some(u => u.kind === 'nose'), any = EU.length > 0;
        UL.forEach((u, i) => {
          const Q = PTF.unitP(P, u.n), mine = EU.filter(e => (e.list || 0) === u.n);
          const mt = { 0: 'nose', 1: 'pusher', 2: 'wingTop', 3: 'wing', 8: 'fin' }[u.src.mount] || 'nose';
          const base = { type, mount: mt, unit: i, place: { dx: 0, dy: 0 },
            ...(Math.abs(+Q.engTilt || 0) > 0.01 ? { tilt: +Q.engTilt } : {}),
            ...(mt === 'wingTop' ? { pylon: Math.max(0.05, +Q.engPylonH || 0.30) } : {}),
            ...(M.engineFacts ? { custom: M.engineFacts } : {}),
            ...(M.engineSound ? { sound: Object.assign({}, M.engineSound) } : {}),
            ...(mt === 'wingTop' && Math.round(+Q.engPylonForm || 0) === 1 ? { pylonForm: 'blade' } : {}),
            ...(mt === 'wing' && u.kind === 'pylonBody' ? { pylonAt: 'body' } : mt === 'wingTop' && u.kind === 'pylonBody' ? { pylonAt: 'roof' } : {}),
            ...(mt === 'wingTop' && u.kind === 'pylonBody' && +Q.engPylonFwd ? { pylonFwd: Math.max(-0.6, Math.min(0.8, +Q.engPylonFwd)) } : {}) };
          const entry = (e, o) => Object.assign({}, base, o,
            e ? Object.assign({ x: e.x, y: e.y }, mt === 'nose' ? {} : { z: Math.abs(e.z) }, isFinite(e.mountX) && base.pylonAt ? { mountX: e.mountX } : {}) : {});
          const rot = Math.round(+Q.engRotate || 0), aimOf = e => e ? (e.aft ? 'pusher' : 'puller') : (u.stack === 'push' ? 'pusher' : 'puller');
          if (mt === 'wing') {
            // (the layer draws a pair's two sides next to each other)
            const pairs = []; for (let k = 0; k + 1 < mine.length; k += 2) pairs.push(mine[k]);
            const todo = any ? pairs : Array.from({ length: Math.max(1, (PTF.unitEngines(u) / 2)) }, () => null);
            // (two in line on one pod: the rear one turns the other way round, as the body's push-pull)
            const inLine = e => u.stack === 'both' && e && e.aft ? -1 : 1;
            for (const e of todo) for (const sd of [-1, 1])
              out.push(entry(e, { aim: aimOf(e), side: sd, sense: inLine(e) * (rot ? ((sd < 0) === (rot === 1) ? 1 : -1) : 1) }));
          } else {
            const todo = any ? mine : Array.from({ length: PTF.unitEngines(u) }, () => null);
            todo.forEach((e, k) => out.push(entry(e, Object.assign(mt === 'nose' || mt === 'pusher' ? {} : { aim: !e && u.stack === 'both' ? (k ? 'pusher' : 'puller') : aimOf(e) },
              { sense: (mt === 'pusher' && hasNose) || (u.stack === 'both' && k === 1) ? -1 : 1 }))));
          }
        });
        if (out.length) return out;
      }
      const wingK = i => LAY ? LAYM.slice(0, i).filter(m => m === 'wing').length : i;
      // ENGINELESS (the LS4): the engine page's switch off (engOn 0) is a sailplane - one nose entry flagged `none`
      // (60_gen_spec GEN_NO_POWERPLANT: no mass, no power, no propeller, no tank)
      if (P.engOn != null && !+P.engOn) return [Object.assign(one(0, 'nose'), { none: true })];
      if (LAY) return LAYM.map((m, i) => one(i, m));
      return mk === 'wing' ? [one(0, mk), one(1, mk)] : [one(0, mk)];
    })(),
    // ---- G132: THE PROPELLER FLIES AS DRAWN. spec.prop is the thrust
    // model's whole input (Tstatic, kV2, disc, mass all derive from D,
    // blades, material — "a bigger disc really does pull harder"), and the
    // cowl page's blade rows have drawn D, count and finish since G21§4
    // with nothing wiring them across: a 3-m drawn disc flew on the
    // registry default's physics. The G121.1 fairing rule, applied: these
    // are PARAMS, not measurements — the drawn blade is generated FROM
    // them, so the switch is the geometry's own declaration. `pitch` stays
    // the design tile's alone (no drawn twist stands for it yet). clampSpec
    // bounds D and blades; the material map above keeps clampSpec's
    // unknown->wood fallback unreachable.
    prop: Object.assign({},
      +P.cw_propD > 0 ? { D: +P.cw_propD } : {},
      Math.round(P.cw_bladeN) >= 2
        ? { blades: Math.round(P.cw_bladeN) } : {},
      CAGE_JOIN_PROP_MATS[Math.round(P.cw_material)]
        ? { material: CAGE_JOIN_PROP_MATS[Math.round(P.cw_material)] } : {},
      // ENGINE ROWS (the user, 21 Dec: "variable pitch under the propeller items"): the propeller's governor, its own
      // choice once the row was moved (propCs 0 / 1); no choice, no key - the engine's cs, as every saved card
      P.propCs != null && P.propCs !== '' ? { governed: +P.propCs > 0 } : {}),
  };
  // ---- MEASURED: the built cage through its contracts. SECTIONED keys
  // only (G48): `cab`/`fuse`/`seating`/`pilots` are DERIVED aliases that
  // genAlias rebuilds FROM the sections at the end of resolveSpec — a
  // measurement written flat survives normalisation as a dead top-level
  // key and is then overwritten by the default-derived section, so it
  // never reaches the frame (the same trap the engine row hit in G45,
  // one comment up). Likewise `contactR` is recomputed from `wheelR`
  // (× cos camber) inside resolveSpec, so the measured wheel radius
  // must land on `wheelR` to matter.
  if (M.gearType) {
    spec.gear = { type: M.gearType };
    if (M.track > 0) spec.gear.track = M.track;
    if (M.mono) spec.gear.mono = true;             // MONOWHEEL: one main on the centreline (no track)
    if (M.mono && +P.s1Ul) spec.gear.ul = true;   // WEIGHT STUDY L6: the ultralight monowheel (GEN_RULES.ulGear)
    if (Math.round(+P.towHook || 0) > 0) spec.gear.towHook = ['nose', 'cg'][Math.min(2, Math.round(+P.towHook)) - 1];   // THE TOW HOOK (GEN_RULES.towHook)
    if (spec.gear.towHook && +P.towLine > 0) spec.gear.towLineDaN = Math.round(+P.towLine);
  // GLIDERS (WS-524): the launch wheel under a nose skid (s2Steer 4) - the key only when fitted
  if (+P.s2LaunchWheel && Math.round(+P.s2Steer || 0) === 4) spec.gear.launchWheel = true; else delete spec.gear.launchWheel;   // GLIDERS: the glider's own line force (GEN_RULES.towLine)
    // THE CATEGORY (GEN_CATEGORY): the key only off 'normal'
    { const CK = ['normal', 'light', 'sailplane', 'aerobatic', 'utility', 'transport'];   // (60_gen_spec GEN_CATEGORY_KEYS)
      const ck = CK[Math.max(0, Math.min(CK.length - 1, Math.round(+P.certCat || 0)))];
      if (ck !== 'normal') spec.category = ck; else delete spec.category; }
    // MONOWHEEL: the mains sunk into the body (their share; the drag counts what stands out)
    if (+P.s1Sink > 0 && +P.s1On) spec.gear.sink = Math.min(0.7, +P.s1Sink);
    if (M.contactR > 0) spec.gear.wheelR = M.contactR;
    // G51: the measured third wheel — axle height in the keel datum,
    // station firewall-anchored. clampSpec bounds them.
    // G52: the mains STATION is measured (gear.x).
    // G53: the RIDE HEIGHT too (gear.y) — the snap-blocker made it safe.
    if (typeof M.gearX === 'number' && isFinite(M.gearX))
      spec.gear.x = M.gearX;
    if (typeof M.gearY === 'number' && isFinite(M.gearY))
      spec.gear.y = M.gearY;
    // H2 (G389): the measured floats ride the gear record; the frame reads
    // them in place of its own sizing rule
    if (M.floats) {
      spec.gear.floats = {};
      // G451: the whole Wipline family (HYDRO.FLOAT_SPEC_KEYS: the hull's
      // numbers, the details, the water rudder, the mass) plus the placement
      const HYj = window.HYDRO_GEN || (typeof HYDRO !== 'undefined' ? HYDRO : null);
      const keys = (HYj && HYj.FLOAT_SPEC_KEYS) || ['L', 'xs', 'B', 'H', 'beta', 'betaA', 'hs', 'aftAngle', 'bStern'];
      for (const k of keys.concat(['y', 'track', 'volDeck', 'inc', 'frontRing', 'rigFwd']))
        if (typeof M.floats[k] === 'number' && isFinite(M.floats[k])) spec.gear.floats[k] = M.floats[k];
      if (typeof M.floats.x === 'number' && isFinite(M.floats.x)) spec.gear.floats.x = M.floats.x;
      if (typeof M.floats.preset === 'string') spec.gear.floats.preset = M.floats.preset;
      if (M.floats.style === 'edo') spec.gear.floats.style = 'edo';   // FLOATS-CLASSIC (a Wipline names none)
      // AMPH-FLOATS (GEAR-LEVER, 13 Nov; the backlog's AMPHIB-FLOATS): THE AMPHIBIAN'S WHEELS REACH THE PHYSICS - a
      // quadricycle, a nose wheel in each bow and the mains (single or dual) aft of each step, as drawn (the float
      // layer's amphib, in the float's own frame), the system's weight (Wipaire's, 32_hydro WIPLINE_AMPHIB dKg: the pair
      // over the seaplane's; a row with none, estimated - est), and the retraction: Wipline's electro-hydraulic pump,
      // its hand pump the emergency; the cycle 12 s [inferred: no Wipaire figure], the lift each axle's drawn rise.
      // Written only on an amphibian: every float build keeps its spec to the bit
      const AL = M.floats.amph;
      if (AL && Array.isArray(AL.main) && Array.isArray(AL.nose)) {
        const r4 = v => +(+v).toFixed(4);
        spec.gear.floats.amph = { main: AL.main.map(r4), nose: AL.nose.map(r4), rM: r4(AL.rM), rN: r4(AL.rN), wM: r4(AL.wM), wN: r4(AL.wN),
                                  mainN: AL.mainN === 2 ? 2 : 1, ...(AL.dKg != null ? { kg: +AL.dKg } : {}), ...(AL.est ? { est: 1 } : {}) };
        spec.gear.retract = { time: 12, act: 'hydraulic', emerg: 'pump',
                              lift: { mains: r4(Math.max(0, AL.mainUp[1] - AL.main[1])), nose: r4(Math.max(0, AL.noseUp[1] - AL.nose[1])) } };
      }
    }
    // HULL-B2: the boat's measured lines ride the gear record as the floats' do
    if (M.hull) spec.gear.hull = Object.assign({ sta: M.hull.sta, x: M.hull.x, y: M.hull.y, steps: M.hull.steps, tips: M.hull.tips }, M.hull.spon ? { spon: M.hull.spon } : {});
    if (typeof M.twX === 'number' && isFinite(M.twX))
      spec.gear.twX = M.twX;
    if (typeof M.twY === 'number' && isFinite(M.twY))
      spec.gear.twY = M.twY;
    if (M.twOleo && typeof M.twOleo === 'object') spec.gear.twOleo = M.twOleo; else delete spec.gear.twOleo;
    if (M.twR > 0) spec.gear.twR = M.twR;
    // LAZAIR (24 Nov): THE V TIPS' WHEELS (the gear layer drew them under a single body's V hung down: the gear page's
    // 'V tip wheels' rows) - 'tail': the tail contact is the two tips (twX / twY above are the drawn one's; z its lateral
    // place), 'extra': two more rolling contacts where they are drawn (x aft of the firewall, y over the keel datum, z
    // lateral), castoring or fixed. The key only then: every other build's spec is what it was, to the bit
    if (M.vtip && (M.vtip.mode === 'tail' || M.vtip.mode === 'extra')) {
      const r4 = v => +(+v).toFixed(4), V = M.vtip;
      spec.gear.vTip = { mode: V.mode, R: r4(V.R), fork: r4(V.fork),
                         ...(V.z > 0 ? { z: r4(V.z) } : {}),
                         ...(V.mode === 'extra' && isFinite(V.x) && isFinite(V.y) ? { x: r4(V.x), y: r4(V.y) } : {}),
                         ...(V.mode === 'extra' && V.castor ? { castor: true } : {}) };
    } else delete spec.gear.vTip;
    // G121.1: THE FAIRING SWITCH REACHES THE PHYSICS. The mains' three-state
    // row ('none'/'spat'/'trousers') has drawn the shell since the gear
    // bench, and since G115 the spec's `gear.fairing` prices it
    // (genGearCdA: spat 0.22 vs bare 0.55 on the wheel's frontal, trousers
    // fair the legs too) — this line is the wire between them. A PARAM, not
    // a measurement, deliberately: the drawn spat is generated FROM s1Fair,
    // so the switch IS the geometry's own declaration, the same way accOn
    // rides.
    spec.gear.fairing = ['none', 'spat', 'full'][Math.round(P.s1Fair || 0)]
                        || 'none';
    // G121.2: the third wheel's switch rides too — and since G133 the
    // castor draws its own shell, so genGearCdA prices it on EVERY leg
    // family (the tricycle-only gate is retired).
    spec.gear.twFairing = ['none', 'spat', 'full'][Math.round(P.s2Fair || 0)]
                          || 'none';
    // G3800 (TAILWHEELS): THE TAIL CONTACT'S KIND - the steering row (GEAR_PAGE.STEERS): 1 steerable (and 0, an old
    // save's 'fixed' that always flew linked) no key; 2 lockable (G3575's 'full swivel', the DC-3's) 'lock'; 3 fixed;
    // 4 the skid. A tricycle's nose wheel stays the rudder's (62_gen_aero reads the key on a taildragger only)
    { const sv = Math.round(+P.s2Steer || 0);
      const mode = sv === 2 ? 'lock' : sv === 3 ? 'fixed' : sv === 4 ? 'skid' : null;
      if (mode) spec.gear.twMode = mode; else delete spec.gear.twMode;
      delete spec.gear.twSwivel; }
    // STEER-2: the steering angle by hand (the row s2SteerDeg, ?steer=new only): absent = computed (39_ground_path steerAutoDeg),
    // no key - every card as it was, to the bit
    if (P.s2SteerDeg != null && Number.isFinite(+P.s2SteerDeg) && +P.s2SteerDeg > 0) spec.gear.steerDeg = +P.s2SteerDeg; else delete spec.gear.steerDeg;
    // WS-237 (the user, 6 Dec: "the number of leaves ... working in physics too for the Tailwheel"): THE LEAF PACK - the
    // third wheel's leaf count reaches the frame (gear.twLeaves: k and c x n on the tail spring) when it is the tailwheel
    // spring (s2Leg 3, not the PC-6 oleo strut: twOleo) and more than one leaf; one leaf, no key - as every build flew
    { const n = Math.round(+P.s2_twLeaves || 1);
      if (+P.s2On && Math.round(+P.s2Leg) === 3 && !spec.gear.twOleo && n >= 2) spec.gear.twLeaves = Math.min(4, n); else delete spec.gear.twLeaves; }
    // RETRACT-1 (RETRACT-STUDY §3.1): THE RETRACTABLE GEAR reaches the physics - a low-wing tricycle's in the garage
    // (the gear layer's GEAR_RETRACTABLE; clampSpec drops it on any type but a tricycle); written only when chosen, so a
    // fixed build's spec is what it was, to the bit
    // (TAIL-RETRACT: a taildragger's mains retract too, its tailwheel stays down)
    if (+P.gearRetract && (M.gearType === 'tricycle' || M.gearType === 'taildragger' || M.mono) && !+P.gearFloats) {   // (WS-558: any monowheel)        // (GR: any wing - the Catalina's hull; the ultralight monowheel, its main alone)
      // (the ultralight monowheel's is a sailplane's - the pilot's lever, an over-centre link and a gas strut: manual,
      // ~3 s, no user choice; GEN_RULES.ulGear.retractKg)
      const ulR = M.gearType !== 'tricycle' && M.mono;   // (WS-558: a sailplane's monowheel, built light or not)
      spec.gear.retract = { time: ulR ? 3 : +P.gearRetT || 6,
                            act: ulR ? 'manual' : ['electric', 'hydraulic', 'manual'][Math.round(+P.gearRetAct || 0)] || 'hydraulic' };
      // G1: the fraction, and the LIFT the gear layer MEASURED (foldChain: the stowed wheel's lowest point over the
      // down one) - the physics' contact plane follows the drawn wheel, not a rule
      const fr = +P.gearRetFrac;
      if (fr > 0 && fr < 1) spec.gear.retract.frac = fr;
      const SWj = window.CAGE_GEAR && window.CAGE_GEAR.swing;
      if (SWj) {
        const lm = [SWj.L, SWj.R].filter(Boolean).map(c => c.lift);
        const lift = {};
        if (lm.length) lift.mains = +(lm.reduce((a, b) => a + b, 0) / lm.length).toFixed(4);
        if (SWj.T) lift.nose = +SWj.T.lift.toFixed(4);
        if (Object.keys(lift).length) spec.gear.retract.lift = lift;
      }
      // G3: THE WELLS, in the spec's own frame - the body's station x (the frame's: gear.x + the axle's z less the
      // point's, cage +z forward), its band of the section (lv), the span fractions; the litres split between the body
      // and the wing. The core's bays give them up (60c genBayResolve); the editor's tanks keep out (CAGE_GEAR.wells)
      const WL = window.CAGE_GEAR && window.CAGE_GEAR.wells, msC = (window.CAGE_GEAR.contacts || []).filter(c => c.st && (c.st.single != null ? !c.st.single : c.st.x > 0.01));
      if (WL && WL.length && typeof M.gearX === 'number' && msC.length) {
        const zAx = msC.reduce((s, c) => s + c.p[2], 0) / msC.length, r3 = v => +v.toFixed(3);
        spec.gear.wells = WL.map(w => ({ unit: w.unit,
          x: [r3(M.gearX + zAx - w.max[2]), r3(M.gearX + zAx - w.min[2])],
          ...(w.lv ? { lv: [r3(w.lv[0]), r3(w.lv[1])] } : {}),
          ...(w.span ? { span: [r3(w.span[0]), r3(w.span[1])] } : {}),
          bodyL: r3(w.vol * w.fBody * 1000), wingL: r3(w.vol * w.fWing * 1000) }));
      }
    }
    // SKIS (13 Nov, 29c_ski.js): THE DRAWN SKI IS THE FLOWN SKI - the gear layer's skis (CAGE_GEAR.skis: each unit's
    // dimensions as drawn) are the record; the kind and the rig are the rows' (the G121.1 rule: the drawing is generated
    // from them). A build without skis writes no key - unless the spec it joins carried one (a merge would keep it: null
    // takes it off, clampSpec drops the null)
    {
      const SKd = typeof window !== 'undefined' && window.CAGE_GEAR && window.CAGE_GEAR.skis, sk = Math.round(+P.gearSki || 0);
      const m = SKd && sk > 0 && !+P.gearRetract && !+P.gearFloats ? SKd.find(u => u.kind !== 'T') : null;
      if (m) {
        const d = m.dims, r3 = v => +(+v).toFixed(3);
        const o = { kind: d.kind, L: r3(d.L), W: r3(d.W), tip: r3(d.tip), at: r3(d.at), inc: P.skiInc == null ? 3 : +P.skiInc,
                    skin: r3(d.skin), skinL: r3(d.skinL), beam: r3(d.beam), notchAt: r3(d.notchAt), mat: d.mat === 'carbon' ? null : d.mat,
                    ped: null, prot: null, drop: null, time: null, third: null };
        if (d.kind === 'plain') o.ped = r3(d.h); else o.prot = r3(d.prot);
        if (d.kind === 'retract') o.drop = r3(d.drop);   // (the cycle: 29c_ski's, by the kit's size - A0-SKIS 22 Dec; was a fixed 15 s)
        const t = SKd.find(u => u.kind === 'T');
        if (t) o.third = { L: r3(t.dims.L), W: r3(t.dims.W), tip: r3(t.dims.tip), at: r3(t.dims.at), skin: r3(t.dims.skin), skinL: r3(t.dims.skinL), ...(t.dims.kind !== 'plain' ? { prot: r3(t.dims.prot) } : {}) };
        spec.gear.ski = o;
      } else {
        let had = false;
        try { const cur = window.GARAGE_SPEC && window.GARAGE_SPEC.get(); had = !!(cur && cur.gear && cur.gear.ski); } catch (e) {}
        if (had) spec.gear.ski = null;
      }
    }
    // (...and it is drawn bare: the fairing fields the drag and the mass read follow the drawing - clampSpec says so too)
    if (spec.gear.retract) { spec.gear.fairing = spec.gear.twFairing = 'none'; spec.gear.legFair = spec.gear.twLegFair = 'none'; }
    else delete spec.gear.retract;
    // G133: the fairing's remaining physics-bearing fields, PARAMS all by
    // s1Fair's own rule (each drawn shell is generated FROM these rows).
    // Skirt, rake and width stay cage-side only — geometry the drag model
    // deliberately does not resolve; spec.cage carries them home.
    spec.gear.legFair = Math.round(P.s1LegFair || 0) ? 'fair' : 'none';
    spec.gear.twLegFair = Math.round(P.s2LegFair || 0) ? 'fair' : 'none';
    spec.gear.fairTail = +P.s1FairTail || 1;
    spec.gear.twFairTail = +P.s2FairTail || 1;
    spec.gear.fairMat = ['glass', 'carbon', 'alloy'][Math.round(P.fairCons || 0)]
                        || 'glass';
    // THE BRAKES' HOLD (GEN_BRAKES, the user 9 Nov): the key only when chosen - absent flies as it always did (G3800's
    // twMode rule), so no saved build moves and no certificate is withdrawn
    { const bk = [null, 'drum', 'disc', 'double', 'sailplane'][Math.round(+P.brkHold || 0)];
      if (bk) spec.gear.brakes = bk; else delete spec.gear.brakes; }
    // G132: THE DRAWN LEG IS THE SUSPENSION. GEN_SUSPENSION (spring rate,
    // damping, price) read spec.gear.suspension while the mains' shock rows
    // drew coil-over/bungee/oleo from s1_shockKind with nothing between
    // them — a bungee flew wearing an oleo. Same G121.1 rule as the
    // fairing: the drawn mechanism IS the declaration. The MAINS row wins
    // (the physics has one suspension arch; the third wheel's own shock
    // stays cosmetic until GEN_SUSPENSION grows a second seat) — the
    // _gear_gen mode order, spring(0)/bungee(1)/oleo(2), verbatim.
    // G133 (the slider-physics audit's flag): the LEG KIND is the outermost
    // drawn mechanism — a beam leg IS a spring-steel blade and a telescopic
    // leg IS an oleo, whatever the (link-only) shock row happens to hold.
    // Only the swinging link actually has a shock choice to read.
    // RETRACT GM1: a retracting leg is drawn as an oleo on a trunnion (the gear layer), and flies as one
    const s1leg = spec.gear.retract ? 2 : Math.round(P.s1Leg);
    spec.gear.suspension =
      s1leg === 0 ? 'spring' : s1leg === 2 ? 'oleo' : s1leg === 4 ? 'lever' :
      // ANGLED-LEG (WS-482): the angled leg flies its OUTER SECTION's suspension (agSusp: 0 the telescopic oleo, the one
      // kind for now - the retract week's blade and rotating kinds slot in here, WS-483)
      s1leg === 5 ? (['oleo'][Math.round(+P.s1_agSusp || 0)] || 'oleo') :
      ['spring', 'bungee', 'oleo', 'oleo'][Math.round(P.s1_shockKind)] || 'bungee';   // (12 Nov: 3, the piston, an oleo)
    // (WILGA-GEAR: the trailing link wears no wheel fairing - the gear layer draws none, clampSpec says so too)
    if (spec.gear.suspension === 'lever') spec.gear.fairing = 'none';
    // WILGA-GEAR: THE TRAILING-LINK LEG AS DRAWN reaches the physics - the gear layer's records (CAGE_GEAR.lever: the
    // pivot, the strut's eyes, the axle, in the drawing's metres) in the frame's axes (x aft, y up, q outboard), relative
    // to the axle at full extension, the two sides averaged (they are mirror images); the arm's swing to full stroke and
    // the charge (the static deflection at gross) from the rows. The frame stands its nodes on these points
    delete spec.gear.lever;
    const LVj = s1leg === 4 && window.CAGE_GEAR && window.CAGE_GEAR.lever;
    if (LVj && LVj.length) {
      const rel = (u, p) => { const sg = Math.sign(u.axle[0]) || 1;
        return [-(p[2] - u.axle[2]), p[1] - u.axle[1], sg * (p[0] - u.axle[0])]; };
      const avg = k => [0, 1, 2].map(c => LVj.reduce((a, u) => a + rel(u, u[k])[c], 0) / LVj.length);
      const r6 = v => v.map(c => +c.toFixed(6)), R0 = LVj[0].rows;
      spec.gear.lever = { piv: r6(avg('piv')), horn: r6(avg('horn')), top: r6(avg('top')), w: +LVj[0].w.toFixed(4),
                          comp: +((R0.ang - R0.comp) * Math.PI / 180).toFixed(6), dSt: +(+R0.dSt).toFixed(4) };
    }
    // ENGINE-DIALS C (9 Nov): THE SUSPENSION'S STIFFNESS IS THE MAINS' ROW (s1Stiff; GEN_FIELDS clamps 0.35-3): it was a
    // physics field (61_gen_frame: the legs' spring rate and damping) no row reached - every build flew 1, the row's
    // default, so every saved build flies as before
    // ENGINE-DIALS C2 (12 Nov, GATE BENCH's red on the story's Rufus): AT THE DEFAULT THE FIELD STAYS ABSENT. The
    // physics reads an absent stiffness as GEN_DEFAULT's 1, and the certificate's major fingerprint hashes the spec as
    // written: a 1 written into every build moved every aeroplane's fingerprint (Rufus 24e2e238 -> e5b65f7d) and would
    // have superseded every player's certificate on the update - G3780 R3, the user's: "a game update is not a change
    // to the aeroplane". A stiffness off 1 (the row moved, or the DC-3-alike's 3 seeded by cageFromSpec) is written
    if (P.s1Stiff != null && +P.s1Stiff !== 1) spec.gear.stiffness = +P.s1Stiff; else delete spec.gear.stiffness;
    // ...AND THE WHEELS' CAMBER IS A FIXED CONSTANT (0): the gear layer draws every wheel upright, so a lean would fly
    // what no row shows (CAGE_JOIN_FIXED; every shipped build carries 0). C2: left ABSENT - the physics flies
    // GEN_DEFAULT's camber, which GATE ENGINEDIALS holds equal to the constant - so no fingerprint moves
    delete spec.gear.camber;
  }
  const cabin = {};
  // JOINED (2026-09-04): glazing off is an open cockpit — no glass billed.
  // SPEC-FIXPOINT (A3): STATED in both states ('glass' | 'none', GEN_FIELDS
  // 'cabin.glazing') - written only when off, an open cockpit stayed open in
  // the file through the garage's merge after the row came back on
  if (P.glazeOn != null) cabin.glazing = +P.glazeOn ? 'glass' : 'none';
  // G3511: EVERY SEATED SECTION OPEN IS AN OPEN COCKPIT — the drawn holes are
  // the flown ones: the drag's open-cockpit term (the hole + a head per seat,
  // genFusCdA) instead of a closed cabin's screen step. A section left closed
  // (a cabin ahead of an open rear seat) keeps the cabin's glazing.
  {
    const r = k => Math.round(+P[k] || 0);
    // G3515: with the pilot in bay 1 (a tandem), bay 1 is the pilot's section
    // and the cockpit is seated only when bay 1's row says the second person
    // is aboard
    const rear = r('pilotRear') > 0 && r('paxCount') >= 1 && r('seatLayout') !== 1 && !r('mirror');
    const seated = rear ? [['paxOpen1', 1]].concat(r('paxOcc1') > 0 ? [['cpOpen', 1]] : [])
                        : [['cpOpen', 1]];
    for (let n = rear ? 2 : 1; n <= Math.min(4, r('paxCount')); n++)
      if (r('paxOcc' + n) > 0) seated.push(['paxOpen' + n, 1]);
    if (cabin.glazing === 'glass' && (r('cpOpen') > 0 || r('paxOpen1') > 0)
        && seated.every(([k]) => r(k) > 0)) {
      cabin.glazing = 'none';
      // G3516: the screens are still glass - their area, measured off the sheet (on an all-open aeroplane the glass
      // the sheet carries is the screens'), billed by the frame
      const UIo = typeof window !== 'undefined' ? window.CAGE_UI : null;
      if (UIo && UIo.glazedM2 > 0) cabin.screenM2 = +UIo.glazedM2.toFixed(3);
    }
  }
  // T2.2: the glazing MATERIAL (the cage's one row) and the glazed AREA the
  // editor measured off its built sheet (CAGE_UI.glazedM2, m2 after the scale)
  if (P.glazeMat != null)
    cabin.glazingMat = ['acrylic', 'polycarbonate', 'glass', 'film'][Math.max(0, Math.min(3, Math.round(+P.glazeMat)))];   // (film: WEIGHT STUDY L3)
  // WEIGHT STUDY L3: the light control runs (latent - the row at 0 writes nothing)
  if (+P.ctlRuns) cabin.ctlRuns = 'light';
  {
    const UI = typeof window !== 'undefined' ? window.CAGE_UI : null;   // headless joins measure no sheet
    if (UI && UI.glazedM2 > 0) cabin.glazedM2 = +UI.glazedM2.toFixed(3);
  }
  // PERF STUDY chantier 2 (2026-09-15): THE CANOPY'S STYLE reaches the drag
  // build-up — a flat windscreen is a step in the flow, a blown hood a
  // faired one (genFusCdA). The tile's own reading (canopy 3 = bubble).
  if (P.canopy != null) cabin.canopy = { style: Math.round(+P.canopy) === 3 ? 'bubble' : 'screen' };
  if (M.halfW > 0) cabin.halfW = M.halfW;
  if (M.cabH > 0) cabin.h = M.cabH;
  if (M.seating) cabin.seating = M.seating;
  if (M.pilots >= 1) cabin.pilots = M.pilots;
  // `pax` is a LOADING and 0 is a real value, so it is written whenever the
  // measurement produced one — `>= 1` would make an empty cabin unwriteable
  // and leave whatever the spec had before, which is the opposite of what a
  // snapshot is for.
  if (typeof M.pax === 'number' && M.pax >= 0) cabin.pax = M.pax;
  // G52: the cabin's x-extent from the pillar rings
  if (M.noseGap > 0) cabin.noseGap = M.noseGap;
  if (M.cabLen > 0) cabin.len = M.cabLen;
  // the measured seat stations (see M.seatsX above); absent = the frame's own
  // pillar rule, which is what every fiche and every older save still gets
  if (Array.isArray(M.seatsX) && M.seatsX.length) cabin.seatsX = M.seatsX;
  // PILLAR-ANCHORS P4: a picked strut pillar's station; a pick returned to auto CLEARS the one the game's spec holds
  // (the garage's merge keeps a key the export leaves out). A build that never picked states nothing: its spec is
  // byte for byte what it was
  // ONE-CESSNA (18 Nov, GATE PILLAR IDENTITY): only a pick RETURNED TO AUTO clears. A pick still set whose drawing did
  // not run this time (the pillar snap off: the pick is read through it) keeps the station its build states - the
  // flown spec is the build's own with the snap on or off (the 172 states its A post's strutFoot 0.6851 in its file)
  const pilPicked = Math.round(+P.wgStrutPil || 0) > 0 && Math.round(+P.wgStrutPil || 0) !== 4;   // (WS-129: 4 is the main gear's axle, no pillar; WS-610a: 5 and 6 the foot's own frame)
  if (spec.bracing) {
    if (typeof M.strutAt === 'number' && isFinite(M.strutAt)) spec.bracing.strutAt = M.strutAt;
    else if (!pilPicked) {
      let had = false;
      try { const G = typeof window !== 'undefined' && window.GARAGE_SPEC && window.GARAGE_SPEC.get(); had = !!(G && G.bracing && G.bracing.strutAt != null); } catch (e) {}
      if (had) spec.bracing.strutAt = null;
    }
    // A-POST STRUT (16 Nov): the A post's station, stated and cleared the same way
    if (typeof M.strutFoot === 'number' && isFinite(M.strutFoot)) spec.bracing.strutFoot = M.strutFoot;
    else if (!pilPicked) {
      let had = false;
      try { const G = typeof window !== 'undefined' && window.GARAGE_SPEC && window.GARAGE_SPEC.get(); had = !!(G && G.bracing && G.bracing.strutFoot != null); } catch (e) {}
      if (had) spec.bracing.strutFoot = null;
    }
    // WS-610a: THE FOOT'S OWN FITTING (a mid pillar, the main gear's station, a free station): stated with its station, and
    // a foot moved back to a ring (strutAt) or the A post takes the fitting off; a foot of its own clears a ring the build
    // stated before (the frame would root the strut on the station either way - the spec says the one it is)
    if (M.strutFit === 1 && typeof M.strutFoot === 'number') {
      // (the ring station is taken off ALWAYS here, not only when the garage's record states one: the page's record is
      // the merged card, and a card saved on the B pillar kept its strutAt beside the new foot - measured on the Twin
      // Otter v2's copy, 25 Dec. Only a build with a foot of its own states the null)
      spec.bracing.strutFit = 1;
      spec.bracing.strutAt = null;
    } else {
      let hadF = false;
      try { const G = typeof window !== 'undefined' && window.GARAGE_SPEC && window.GARAGE_SPEC.get(); hadF = !!(G && G.bracing && G.bracing.strutFit); } catch (e) {}
      if (hadF) { spec.bracing.strutFit = null; if (typeof M.strutFoot !== 'number') spec.bracing.strutFoot = null; }
    }
    // STRUT-AXLE (24 Nov, the Minimax 1100R): the lift struts' feet on the main axles - stated when the row is on (lift
    // struts, the mains' cross axle), cleared the same way when it is off
    // (WS-129: the wing layer's one rule - the strut pillar's 'on the main gear', or the old row a build was saved with)
    const SAX = typeof window !== 'undefined' && window.CAGE_STRUT_AXLE_OF;
    if (SAX ? SAX(P) : (+P.wgStrutAxle && !Math.round(+P.wgBrace || 0) && +P.s1On && Math.round(+P.s1Leg) === 1 && +P.s1_linkAxle)) spec.bracing.strutAxle = 1;
    else {
      let had = false;
      try { const G = typeof window !== 'undefined' && window.GARAGE_SPEC && window.GARAGE_SPEC.get(); had = !!(G && G.bracing && G.bracing.strutAxle); } catch (e) {}
      if (had) spec.bracing.strutAxle = null;
    }
  }
  // ...and each seat's mass (SEATS, 2026-11-02), written only when a drawn seat weighs other than the outfit's row:
  // a cabin of tube & sling seats (3.0 kg, the `sling` row every save bills) keeps its spec - and its certificate -
  // exactly as it was. Back to all-default after heavier seats, it is cleared (null: the resolver reads it absent,
  // and the garage's merge cannot keep the stale masses)
  if (Array.isArray(M.seatsKg) && M.seatsKg.length) {
    const GS = typeof GEN_SEATS !== 'undefined' ? GEN_SEATS : null;
    const row = GS && (GS[(spec.outfit && spec.outfit.seats) || 'sling'] || GS.sling);
    const base = row ? row.kg : 3.0;
    if (M.seatsKg.some(k => Math.abs(k - base) > 1e-6)) cabin.seatsKg = M.seatsKg;
    else if (spec.cabin && Array.isArray(spec.cabin.seatsKg)) cabin.seatsKg = null;
  }
  // G180: the drawn CAPACITY and the seat-by-seat OCCUPANCY, both off the same
  // seat list as seatsX (see M.seats / M.occupied above). Written whenever
  // measured — an all-empty cabin is a real answer, same ruling as `pax`.
  if (typeof M.seats === 'number' && M.seats >= 1) cabin.seats = M.seats;
  if (Array.isArray(M.occupied) && M.occupied.length) cabin.occupied = M.occupied;
  if (Object.keys(cabin).length) spec.cabin = cabin;
  // ENGINE-COOLING: THE COWL'S OPENINGS, measured by the cowl layer off the cowl it drew (CAGE_COOL_OPEN, m2: the
  // face, the scoop and its facing, a nacelle's inlet, the exit, the gills). Every key written every time, so the
  // garage's per-key merge takes a closed opening back to 0; a headless join (no layer) says nothing, and the core then
  // keeps the per-kW cooling drag (62_gen_aero genCoolOpen 'legacy'). MEASURED, never the player's: certStrip drops it
  {
    const co = typeof window !== 'undefined' ? window.CAGE_COOL_OPEN : null;
    // ENGINE-COOLING 3: the heads in the wind (the engine layer, CAGE_COOL_HEADS: m2 out of the drawn skin, m2 in all),
    // the scoop's other end (a push-pull's aft cowl, cw_scoopAft) and each unit's area factor; an uncowled engine
    // writes its heads alone (all in the wind: the bare engine's own figure)
    const hd = typeof window !== 'undefined' ? window.CAGE_COOL_HEADS : null;
    const heads = hd && typeof hd === 'object' ? { headsOut: +hd.out || 0, headsAll: +hd.all || 0 } : { headsOut: null, headsAll: null };
    // (WS-522: a card that had cut-outs, before this join replaces its cooling - the garage merges per key, so a hole
    // taken away must write its keys back as null)
    const hadCut = !!(spec.cooling && (spec.cooling.openings != null || spec.cooling.headsCut != null));
    if (co && typeof co === 'object')
      spec.cooling = Object.assign({ face: +co.face || 0, scoop: +co.scoop || 0, scoopAlt: +co.scoopAlt || 0, scoopRev: co.scoopRev ? 1 : 0,
                       nacInlet: +co.nacInlet || 0, exit: +co.exit || 0, gills: +co.gills || 0,
                       units: Array.isArray(co.units) ? co.units.map(u => ({ aft: u.aft ? 1 : 0, k: +u.k || 1, turned: u.scoopTurned ? 1 : 0,
                         ...(u.bare ? { bare: 1 } : u.own ? { own: { face: +u.own.face || 0, scoop: +u.own.scoop || 0, scoopAlt: +u.own.scoopAlt || 0, scoopRev: u.own.scoopRev ? 1 : 0,
                           nacInlet: +u.own.nacInlet || 0, exit: +u.own.exit || 0, gills: +u.own.gills || 0 } } : {}) })) : null }, heads,   // (ENGUNITS E1)
                       // WS-518: the scoop list's other-way mouths and the mouth count, written only when there are some
                       // (every card before it keeps its bytes)
                       co.scoopOpp > 0 || co.scoopOppAlt > 0 ? { scoopOpp: +co.scoopOpp || 0, scoopOppAlt: +co.scoopOppAlt || 0 } : {},
                       co.scoopN > 1 ? { scoopN: co.scoopN } : {});
    else if (hd && typeof hd === 'object' && (P.cowlOn != null && !+P.cowlOn))
      spec.cooling = Object.assign({ face: 0, scoop: 0, scoopAlt: 0, scoopRev: 0, nacInlet: 0, exit: 0, gills: 0, units: null }, heads);
    // HEAT-NET H1b (WS-520 1/1b): the ring (the cowl outside its firewall) and the band (aft perimeter x the gap), for the
    // whole cowl and per unit - written while the network decides (GEN_RULES.heatNet) or advises (heatAdvice, 23 Dec);
    // today's law never reads them (with both off a card's spec is byte for byte what it was)
    if (co && typeof co === 'object' && spec.cooling && typeof GEN_RULES !== 'undefined' && (GEN_RULES.heatNet || GEN_RULES.heatAdvice)) {
      spec.cooling.ring = +co.ring || 0; spec.cooling.band = +co.band || 0;
      if (+co.gillsPlate > 0) spec.cooling.gillsPlate = +co.gillsPlate;   // (H1e: the gill plates' whole area, the network's gills)
      if (Array.isArray(spec.cooling.units) && Array.isArray(co.units))
        spec.cooling.units.forEach((u, i) => { const c = co.units[i] || {}; u.ring = +c.ring || 0; u.band = +c.band || 0; });
    }
    // WS-522 (the interface agreed with * Engines · heat): the cut-outs as openings, one entry per hole ({ what: 'cutout',
    // A m2 of one hole, n 1 / 2 mirrored, pos / normal in the cowl frame, end, item }) - on the shared cowl, or on a
    // unit wearing its own; the heads standing in a hole (headsCut, m2 of headsOut). Written only when a hole opens the
    // skin, so every card without one keeps its bytes
    if (spec.cooling && co && typeof co === 'object') {
      const ent = L => L.map(e => ({ what: 'cutout', A: +e.A || 0, n: e.n === 2 ? 2 : 1, pos: e.pos.slice(), normal: e.normal.slice(), end: e.end || 'side', item: e.item | 0 }));
      if (Array.isArray(co.cutouts) && co.cutouts.length) spec.cooling.openings = ent(co.cutouts);
      if (Array.isArray(co.units) && Array.isArray(spec.cooling.units))
        co.units.forEach((u, k) => { const c = u && u.own && u.own.cutouts; if (Array.isArray(c) && c.length && spec.cooling.units[k]) spec.cooling.units[k].openings = ent(c); });
      if (hd && typeof hd === 'object' && hd.cut != null && (spec.cooling.openings || hd.cut > 0)) spec.cooling.headsCut = +hd.cut || 0;
    }
    if (hadCut && spec.cooling) {
      if (spec.cooling.openings == null) spec.cooling.openings = null;
      if (spec.cooling.headsCut == null) spec.cooling.headsCut = null;
    }
  }
  // G52: the wing's fore-aft station, from the wing layer's own anchor
  if (typeof M.wingXLE === 'number' && isFinite(M.wingXLE)) {
    spec.wings[0].xLE = M.wingXLE;
    // G295 (TWIN-BOOM-2 §4): THE NUDGE IS IN THE MEASUREMENT. The design
    // bake writes wings[0].place.dx = -wgDx so a headless archetype flies
    // its nudge; the resolver adds place.dx on top of xLE — and this xLE is
    // measured off the DRAWN wing, nudge included. Counted twice, the
    // frame's wing sat wgDx aft of the drawn one (0.3 m on the user's
    // build; 84 of the tail-gap gauge's 91 mm of x). A measured xLE zeroes
    // the nudge; the headless path, which runs no join, keeps it.
    spec.wings[0].place = Object.assign({}, spec.wings[0].place || {}, { dx: 0 });
  }
  // G266.1: ...and its HEIGHT, from the same anchor (the frame's root
  // front-spar node is drawn at yAnchor + wgDy; this hands that back)
  if (typeof M.wingY === 'number' && isFinite(M.wingY))
    spec.wings[0].yRoot = M.wingY;
  // THE SECOND PLANE'S HEIGHT TOO (biplane audit, 2026-09-21). Plane 0's
  // drawn root was handed back and plane 1's was not, so the flown lower
  // plane stood where the FRAME'S RULE put it while the drawn one stood
  // the rule's distance under the DRAWN upper — 9 cm apart on the stock,
  // the whole G266.1 discrepancy on a low-wing build. Its nudge is in the
  // measurement (the wing layer draws the frame's root at rule + place.dy),
  // so the joined place.dy is zeroed, as plane 0's dx is above.
  if (spec.wings[1] && typeof M.wingY2 === 'number' && isFinite(M.wingY2)) {
    spec.wings[1].yRoot = M.wingY2;
    spec.wings[1].place = Object.assign({}, spec.wings[1].place || {}, { dy: 0 });
  }
  // G49: the tail-end section and the cowl deck ride with the tail arm —
  // clampSpec's envelope bounds them, and tailY stays 0 (it is the
  // editor's OFFSET knob; these are absolute measurements).
  const fus = {};
  // JOINED (2026-09-04): THE COVERING IS THE DRAWN COVERING. `skinOn` 0 has
  // culled the fuselage skin and every liner from the drawn (and so the
  // flown) mesh since G26.4 while the physics went on billing the cloth and
  // pricing a faired pod — a naked aeroplane that flew covered. The G121.1
  // rule: the drawn state IS the declaration. SPEC-FIXPOINT (A3): STATED in
  // both states ('skin' | 'open'); a P without the key says nothing.
  if (P.skinOn != null) fus.covering = +P.skinOn ? 'skin' : 'open';
  // PERF STUDY chantier 0 (2026-09-15, the user's ruling): THE CONSTRUCTION
  // TILE REACHES THE PHYSICS. `intCons` had drawn the interior since G104
  // (consOf: carbon / tube / wood / metal) while spec.fuselage.material -
  // the single biggest physics row: every member's linear density, the
  // cover mass, k/c and refMass, the price, the wing's default surface -
  // was written by NOTHING (the 2026-09-01 audit's headline). An aluminium
  // aeroplane flew tube-and-fabric. Written on every join, the same G121.1
  // rule as the covering: the tile IS the declaration, and a save whose
  // tile and material disagree flies the tile from its next load. The
  // order is the tile's own (CONS_MAP in _cage_ui.js), NOT the wing's
  // 1..4 vocabulary above. A P WITHOUT the key (a headless caller, a save
  // the 9 -> 10 migrator has not seen) says nothing - the spec keeps the
  // material it has; the cage default is 0 (composite) and would have
  // put every such build on carbon.
  if (P.intCons != null)
    fus.material = ['carbon', 'tubeFabric', 'wood', 'alloy', 'aluTube', 'glass', 'softShell'][   // G2047: glassfibre, the sixth stop; L4 the soft shell
      Math.max(0, Math.min(6, Math.round(+P.intCons || 0)))];
  // G199.5: THE BOOM'S CONSTRUCTION is the cage's own declaration — the frame
  // keys a rod boom's stiffening on it (GEN_RULES.rodBoomK), because the
  // lattice it flies is not the tube it draws. Written on every join: the
  // cage IS the declaration, a save predating the field takes it on load.
  fus.boom = (+P.boomTwin || Math.round(+P.boomStyle || 0) === 2) ? 'twin'
           : Math.round(+P.boomStyle || 0) === 1 ? 'rod' : 'loft';
  // THE HUB'S REAR SOCKET (the Archaeopteryx study's stage 2): the rod rooted in the wing's centre section
  if (fus.boom === 'rod' && +P.rodHub) fus.rodHub = true;
  // THE ROD ROW (WEIGHT STUDY L2b): latent - written only when moved off its default (the fuselage's material, 1.2 mm)
  if (fus.boom === 'rod') {
    const rm = Math.round(+P.rodMat || 0);
    if (rm > 0) fus.rodMat = ['carbon', 'tubeFabric', 'aluTube', 'glass'][Math.min(4, rm) - 1];
    if (P.rodWallMm != null && Number.isFinite(+P.rodWallMm) && Math.abs(+P.rodWallMm - 1.2) > 1e-9) fus.rodWall = +P.rodWallMm / 1000;
  }
  // THE HANGING NACELLE (the study's stage 3): the cabin on one structural mast from the wing's centre section to the
  // keel, its station and chord on the root chord (the hub's: the cabin slides free of it), and where the drawn one stood
  // (hangX, measured below; the spec drops it all under a wing that is not above the cabin)
  if (+P.hangOn && P.wingOn) {
    fus.hang = true;
    if (P.hangAt != null) fus.hangAt = +P.hangAt;
    // the twin keel tubes, at the window's sill: its height in the cabin's (the cabin ring's waist over its keel and roof)
    if (Math.round(+P.hangKeels || 1) === 2) {
      fus.hangKeel = 2;
      try { const C2 = window.CAGE2, RR = C2.cageResolve(C2.cageSpec(P)), r = RR.rings.find(q => q.name === 'ring'), lv = r && r.lv;
        if (lv && lv.waist && lv.keel && lv.roof && lv.roof.y > lv.keel.y) fus.hangKeelK = Math.round((lv.waist.y - lv.keel.y) / (lv.roof.y - lv.keel.y) * 1e4) / 1e4; } catch (e) {}
    }
    if (Array.isArray(M.hangX)) fus.hangX = M.hangX.slice();
    if (P.hangLen != null) fus.hangLen = +P.hangLen;
  }
  if (M.tailArm > 0) fus.tailArm = M.tailArm;
  if (M.postGap > 0) fus.postGap = M.postGap;
  // G54: the boom's path between the measured endpoints. clampSpec
  // falls back to 'straight' if the key is ever not a GEN_SHAPES row.
  if (M.shape) fus.shape = M.shape;
  // G54.1: every boom section, measured. Wins over the family when set.
  if (Array.isArray(M.profile) && M.profile.length >= 2)
    fus.profile = M.profile;
  if (M.tailW > 0) fus.tailW = M.tailW;
  if (typeof M.tailBot === 'number' && isFinite(M.tailBot))
    fus.tailBot = M.tailBot;
  // (G477: a rod's tip can sit BELOW the keel datum — rodY −0.4 on the
  // Chinook — so the top is written whenever it was measured, not only
  // when it is positive)
  if (typeof M.tailTop === 'number' && isFinite(M.tailTop)) fus.tailTop = M.tailTop;
  if (M.cowlDeck > 0) fus.cowlDeck = M.cowlDeck;
  // ENGINE-DIALS C (9 Nov): THE LOFT'S CROWN KNOBS ARE FIXED CONSTANTS ON A CAGE BUILD. fuselage.crownTop / crownSide
  // shape the drag build-up's body (62_gen_aero) and nothing the cage draws - the cage IS the body - so no row can show
  // them; a cage build flies GEN_DEFAULT's (CAGE_JOIN_FIXED, GATE ENGINEDIALS holds the two equal), as every shipped
  // build always has, and a hand-edited file cannot fly a value no row shows
  // (ENGINE-DIALS C2, 12 Nov: left ABSENT rather than written - the physics reads GEN_DEFAULT's, the constants; written,
  // they moved every cage build's certificate fingerprint on the update, GATE BENCH's Rufus red - see the gear above)
  delete fus.crownTop; delete fus.crownSide;
  if (Object.keys(fus).length) spec.fuselage = fus;
  // G54.3: the tail surfaces, measured off the placed fin/stab layers.
  // clampSpec's envelope bounds every one; anything unmeasured keeps the
  // volume-coefficient derivation.
  const tl = {};
  if (M.hSpan > 0) tl.hSpan = M.hSpan;
  if (M.hChord > 0) tl.hChord = M.hChord;
  if (M.hX > 0) tl.hX = M.hX;
  if (M.vHeight > 0) tl.vHeight = M.vHeight;
  if (M.vChord > 0) tl.vChord = M.vChord;
  if (M.vX > 0) tl.vX = M.vX;
  if (typeof M.vSweep === 'number' && isFinite(M.vSweep)) tl.vSweep = M.vSweep;   // G2640: the measured rake
  if (typeof M.stabH === 'number' && isFinite(M.stabH)) tl.stabH = M.stabH;
  if (typeof M.vRootDrop === 'number' && isFinite(M.vRootDrop)) tl.vRootDrop = M.vRootDrop;   // G2640: the KEEL row
  tl.keel = M.keel || null;   // FIN-KEEL: the keel tab where it is drawn (null: the merge takes a stale one off)
  // THE AREAS (TAIL CHANTIER 2 P1): the sheets' own, by assignment like the
  // rows above — resolveSpec's volume rule is `put` and stands down (G115).
  // Sh gross, Sv dorsal-free, Svt a V's panels; the dorsal measured apart.
  if (M.Sh > 0) tl.Sh = M.Sh;
  if (M.Sv > 0) tl.Sv = M.Sv;
  if (M.Svt > 0) tl.Svt = M.Svt;
  if (+P.tailDrawn) tl.drawn = 1;                  // REAL-CANON: PETREL-LS's drawn-tail rules (60_gen_spec, 61_gen_frame), latent
  // PHYSICS-AUDIT step 2 (2026-11-21): the tailplane's bracing, stated in both states (null at "by its skin": the merge
  // takes it off, the normaliser deletes it)
  if (P.stBrace != null) tl.brace = [null, 'wires', 'none'][Math.round(+P.stBrace)] || null;
  if (+P.stTieK > 1) tl.tieK = +Math.min(10, +P.stTieK).toFixed(2); else delete tl.tieK;   // WS-557: the stab tip ties' stiffness
  // STABILATOR (1 Dec): the all-moving tailplane and its travel, stated in both states (null when off: the merge takes
  // a stale one off, the normaliser deletes it - 60_gen_spec GEN_STABILATOR)
  const allMove = !!Math.round(+P.stAllMove || 0);
  tl.ctl = allMove ? 'stabilator' : null;
  tl.stabUp = allMove ? (+P.stabUp > 0 ? +P.stabUp : 14) : null;
  tl.stabDn = allMove ? (+P.stabDn > 0 ? +P.stabDn : 4) : null;
  if (M.hTaper > 0) tl.hTaper = M.hTaper;          // P4: the trusses' trapezoids
  if (M.vTaper > 0) tl.vTaper = M.vTaper;
  if (typeof M.dorsalArea === 'number' && isFinite(M.dorsalArea))
    tl.dorsal = { area: M.dorsalArea };
  // THE CONTROL CHORDS ARE THE DRAWN ONES (P1, D3): the cut's area fraction.
  // An uncut surface writes nothing and the join's note says the default
  // flies (a measured chord from an earlier build would otherwise stick
  // through the garage's merge — "the last good number").
  if (M.elevChord > 0 || M.rudChord > 0) {
    const ct = spec.controls || (spec.controls = {});   // the wing's flap and aileron rows live here
    if (M.elevChord > 0) ct.elevator = { chord: M.elevChord };
    if (M.rudChord > 0) ct.rudder = { chord: M.rudChord };
  }
  // the V (2026-09-04): the cant the stab layer built, clampSpec's own
  // envelope (20-55) bounds it. SPEC-FIXPOINT (A3): when the join measured
  // the tail it OWNS the type and states it - 'conventional' included, with
  // the other types' keys nulled (GEN_FIELDS 'tail.type' `with`): "absent =
  // 'conventional'" was true of a fresh spec only, and a cant set to 30 and
  // back flew a V-tail at the old angle under a conventional drawing.
  if (M.tailJoined) {
    tl.type = 'conventional'; tl.vAngle = null;
    for (const k of ['boomX', 'boomLen', 'boomR', 'boomX0', 'boomTaper', 'boomOval',
                     'boomIncl', 'boomDy', 'stabY']) tl[k] = null;
    // a V's panel area is a V's alone (GATE SPECFIX caught it kept after the
    // cant came home)
    if (!(M.Svt > 0)) tl.Svt = null;
  }
  // (LAZAIR: signed - a cant below -20 is a V that hangs DOWN; clampSpec keeps the sign, 61_gen_frame lays it so)
  if (typeof M.tailCant === 'number' && Math.abs(M.tailCant) >= 20) {
    tl.type = 'v'; tl.vAngle = M.tailCant;
    // LAZAIR: the V hung down's drawn root height (keel datum, m: 61_gen_frame hangs the panels from it); the key only then
    if (M.tailCant < 0 && typeof M.vRootY === 'number' && isFinite(M.vRootY)) tl.vRootY = +M.vRootY.toFixed(4); else delete tl.vRootY;
    // LAZAIR-TWIN (24 Nov): the V's stabilisation bar (the stab page's vtBar / vtBarAt: its station along the panels),
    // the key only on a V hung down with the bar on - every other build's tail as it was
    if (M.tailCant < 0 && +P.vtBar) tl.vBar = +Math.max(0.1, Math.min(0.9, P.vtBarAt == null ? 0.5 : +P.vtBarAt)).toFixed(3); else delete tl.vBar;
    // ...and a conventional tail's areas are not a V's (the V measures Svt;
    // left stated, a V the join could not size would fly the old tailplane)
    if (M.tailJoined) { tl.Sh = null; tl.Sv = null; }
  }
  // T2.3 (140): the stab's incidence — the frame pitches its spars by it
  if (typeof M.hInc === 'number' && isFinite(M.hInc)) tl.hInc = M.hInc;
  // twin booms (2026-09-04): the type, the half-track and the length — the
  // two fins are one Sv (the spec doubles the measured fin)
  if (M.boomX > 0) {
    tl.type = 'twinBoom'; tl.boomX = M.boomX; tl.boomLen = M.boomLen;
    if (M.tailJoined) tl.vAngle = null;
    if (M.boomR > 0) tl.boomR = M.boomR;
    // G266: the drawn tube, whole (null = the frame derives it)
    for (const k of ['boomX0', 'boomTaper', 'boomOval', 'boomIncl', 'boomDy'])
      if (typeof M[k] === 'number' && isFinite(M[k])) tl[k] = M[k];
    // G266.2: ...and the drawn STAB'S HEIGHT. The stab layer seats the panel
    // above the booms' crown (measured on the user's build: its underside
    // 0.125 m over the tube's top at the tip, its centre 0.18), and the
    // frame's stab nodes sat on the crown — the world gauge read 225 mm.
    // The frame raises its tail tops to this (a conventional tail reads it
    // through stabH; the twin boom has no fin-height ratio to invert)
    if (typeof M.stabY === 'number' && isFinite(M.stabY)) tl.stabY = M.stabY;
    // G3800 (TAILWHEELS): the inverted V - stated whole when drawn, gone when not (a twin boom's V keys are its own)
    if (typeof M.ivAngle === 'number' && M.ivAngle >= 20) {
      tl.ivAngle = M.ivAngle; tl.ivGap = M.ivGap != null ? M.ivGap : 0.30; tl.ivS = M.ivS > 0 ? M.ivS : null;
      // G3801: the way (down & in, the Shadow's, is no key) and an outward V's reach
      tl.ivDir = M.ivDir && M.ivDir !== 'downIn' ? M.ivDir : null; tl.ivReach = M.ivReach > 0 ? M.ivReach : null;
      tl.Sh = null; tl.Sv = null;
    } else if (M.tailJoined) { tl.ivAngle = null; tl.ivGap = null; tl.ivS = null; tl.ivDir = null; tl.ivReach = null; }   // (stated: the merge keeps an absent key)
  }
  // THE TAIL'S OWN CONSTRUCTIONS (G116), same contract as the wing's:
  // 0 says nothing, absent means the aeroplane's own material
  {
    const CONS4 = ['carbon', 'steel', 'fabric', 'alloy', 'aluFabric', 'glass', 'fabricAlu'];   // G213; G466 the fifth stop; G2047 the sixth
    // SPEC-FIXPOINT (A3): STATED in both states, null = the aeroplane's own
    if (P.finCons != null)
      tl.finMaterial = Math.round(P.finCons) > 0 ? CONS4[Math.round(P.finCons) - 1] : null;
    if (P.stCons != null)
      tl.stabMaterial = Math.round(P.stCons) > 0 ? CONS4[Math.round(P.stCons) - 1] : null;
  }
  if (Object.keys(tl).length) spec.tail = tl;
  // the SHAPE rides along (GEN_SPEC_V5 round-trips spec.cage) so the
  // save keeps what you built, even where physics does not read it yet
  if (M.cage) spec.cage = M.cage;
  // ...AND SO DOES THE FINISH (G105), one line below the shape and through the
  // same door, because it is the same kind of thing: a complete answer about
  // THIS aeroplane, written as deviations.
  //
  // `!== undefined` and not truthiness, unlike the shape above. NULL IS AN
  // ANSWER HERE — it means the factory finish — and skipping it would make
  // "I stripped the paint off" indistinguishable from "I did not measure the
  // paint", so a build that had a tint could never go back to plain.
  if (M.finish !== undefined) spec.finish = M.finish;
  if (M.energy !== undefined) spec.energy = M.energy;
  // WATER TANKS: the layer's answer when it has one - a list, or none (the key off)
  if (M.water !== undefined) { if (M.water && M.water.vessels && M.water.vessels.length) spec.water = M.water; else delete spec.water; }
  // the panel arc, session 2: the fit, the same way (a null inside it is
  // 'the tier's answer' and must survive — garage.js's merge keeps nulls)
  if (M.systems !== undefined) spec.systems = M.systems;
  // WEIGHT STUDY: the instrument pod (the cage's instPod) - no dash, the dials on a pod (GEN_INSTR_POD)
  if (+P.instPod) spec.systems = Object.assign({}, spec.systems || {}, { mount: 'pod' });
  // PROPELLER n (the user, 21 Dec: "propeller 2 still can't get updated on its own"): an engine with its own propeller
  // (_cage_parts.js propOwns, on it or up the engines it copies) flies it - engines[k].prop carries what differs from the
  // aeroplane's (D, blades, material: the rows the thrust model reads, as spec.prop above; and the pitch - Propeller 1's is
  // the pitch row, a view of spec.prop.pitch, a further one's its own eu<n>_propPitch). The entries stand in the
  // engines' order (engNodes). No engine with its own propeller: no key, every spec as it was
  { const PTJ = typeof window !== 'undefined' && window.CAGE_PARTS;
    if (PTJ && PTJ.propOwns && Array.isArray(spec.engines) && spec.engines.length > 1 && !spec.engines[0].none) {
      const mats = q => CAGE_JOIN_PROP_MATS[Math.round(q.cw_material)], PK = window.CAGE_PROP_PITCH && window.CAGE_PROP_PITCH.KEYS;
      const phys = q => Object.assign({}, +q.cw_propD > 0 ? { D: +q.cw_propD } : {}, Math.round(q.cw_bladeN) >= 2 ? { blades: Math.round(q.cw_bladeN) } : {},
                                      mats(q) ? { material: mats(q) } : {},
                                      PK && PK[Math.round(+q.propPitch)] ? { pitch: PK[Math.round(+q.propPitch)] } : {},
                                      q.propCs != null && q.propCs !== '' ? { governed: +q.propCs > 0 } : {});   // (ENGINE ROWS, 21 Dec)
      const base = phys(P), n = Math.min(spec.engines.length, PTJ.engineCount(P));
      for (let k = 1; k < n; k++) {
        let own = 0; for (let w = PTJ.wears(P, k); w > 0; w = PTJ.wears(P, PTJ.copyOf(P, w))) if (PTJ.propOwns(P, w)) { own = w; break; }
        if (!own) continue;
        const q = phys(PTJ.unitP(P, k)), d = {};
        for (const key in q) if (q[key] !== base[key]) d[key] = q[key];
        if (Object.keys(d).length) spec.engines[k] = Object.assign({}, spec.engines[k], { prop: d });
      }
    } }
  return spec;
}


// ===========================================================================
// THE VIEW IS NOT THE AEROPLANE (G106)
// ===========================================================================
// `snapshot` below freezes the editor's meshes into the mesh that FLIES, as
// drawn. So every control that changes how the build is DRAWN is one more way
// to fly the wrong aeroplane — and each one so far was found the same way, by
// somebody noticing their aeroplane looked wrong in the air:
//
//   G47  the section colours   "the fuselage is suddenly all grey"
//   G63  the explode distance  an aeroplane frozen mid-explosion
//   G106 the family alphas     a see-through aeroplane (4 translucent
//                              materials became 18)
//   G106 wireframe, the field  an aeroplane with NO FUSELAGE (409,944
//                              vertices down to 276,114)
//
// The first two were fixed with a save-force-restore pair each, which is the
// right shape at the wrong scale: four pairs is four chances to forget a
// restore, and — the actual failure — nothing anywhere LISTED the controls, so
// the other four sat there through two chantiers.
//
// So this is the list. Every display control the editor shows is in exactly
// one of these two tables, and GATE VIEW holds them against editor.js's own
// RAIL in BOTH directions: a control nobody decided is red, and a decision for
// a control that no longer exists is red too.
//
// The neutral is a CONSTANT, never computed from the state being neutralised.
// A `to` that reads the current value is a neutralisation that agrees with
// whatever it finds.
const _vEl = id => (typeof document !== 'undefined'
  ? document.getElementById(id) : null);
// NULL FROM A GETTER MEANS THIS BUILD HAS NO SUCH CONTROL, which is not the
// same as "already neutral": the game has no curvature-heat or template-step
// control at all (they are bench instruments), and forcing a value into a
// missing element would be writing to nothing and restoring nothing.
const _vChk = id => ({
  get: () => { const e = _vEl(id); return e ? e.checked : null; },
  set: v => { const e = _vEl(id); if (e) e.checked = v; } });
const _vSel = id => ({
  get: () => { const e = _vEl(id); return e ? e.value : null; },
  set: v => { const e = _vEl(id); if (e) e.value = v; } });
const _vView = k => ({
  get: () => ((typeof window !== 'undefined' && window.CAGE_VIEW)
    ? window.CAGE_VIEW[k] : null),
  set: v => { if (typeof window !== 'undefined' && window.CAGE_VIEW)
    window.CAGE_VIEW[k] = v; } });
const _vParam = k => ({
  get: () => ((typeof window !== 'undefined' && window.CAGE_UI)
    ? (+window.CAGE_UI.P[k] || 0) : null),
  set: v => { if (typeof window !== 'undefined' && window.CAGE_UI)
    window.CAGE_UI.P[k] = v; } });

const VIEW_STATE = [
  { row: 'explode',         ..._vParam('explodeD'), to: 0 },
  // RETRACT G1: THE GEAR'S PREVIEW POSITION - a panel row (the retraction group), not a rail control, so `hidden`; the
  // capture takes the gear DOWN (the flown model swings it from there). Its own getter: an absent row is down, never 0
  { row: 'gear position',
    get: () => ((typeof window !== 'undefined' && window.CAGE_UI)
      ? (window.CAGE_UI.P.gearPos == null ? 1 : +window.CAGE_UI.P.gearPos) : null),
    set: v => { if (typeof window !== 'undefined' && window.CAGE_UI) window.CAGE_UI.P.gearPos = v; },
    to: 1,
    hidden: 'a panel row of the retractable gear (its preview), not a display control in the rail: the flown model ' +
      'is captured with the gear down and swings it from there' },
  // R5 (PERF-LEAD 7 Dec): since G67.1 the box SHOWS THE PALETTE (#mat 'sections'); under AEROSKIN (#mat 'material', the
  // default) it reached the capture only through the tail's section cut, and the tail cuts by section under AEROSKIN
  // now (_cage_fin / _cage_stab) - so AEROSKIN reads as neutral here and every snapshot (the boot's, the roll-out's, the
  // bench's checks) is spared a whole build out and a whole build back (0.65-0.83 s + 0.46 s on SwiftShader)
  { row: 'section colours', get: () => { const e = _vEl('color'); if (!e) return null; const m = _vEl('mat'); return e.checked || !!(m && m.value === 'material'); },
    set: v => { const e = _vEl('color'); if (e) e.checked = v; }, to: true },
  // THE THREE THAT REPLACE THE FUSELAGE MESH OUTRIGHT. build() picks one of
  // surfMesh / curvatureMesh / quadWire / meshFrom, so with any of these on
  // there is no skin in the scene for the capture to find at all.
  { row: 'wireframe',       ..._vChk('wire'),       to: false },
  { row: 'curvature heat',  ..._vChk('curv'),       to: false },
  { row: 'surface field',   ..._vSel('surf'),       to: 'off' },
  { row: 'template step',   ..._vSel('step'),       to: 'crease' },
  // THE X-RAY KNOBS. All four default to 1 and exist to see through the
  // aeroplane while you build it; the capture records `material.opacity`
  // verbatim, so a fuselage left at 0.30 to look at the seats flies at 0.30.
  { row: 'fuselage α',      ..._vView('bodyA'),     to: 1 },
  { row: 'int skin α',      ..._vView('skinA'),     to: 1 },
  { row: 'structure α',     ..._vView('structA'),   to: 1 },
  { row: 'cowl α',          ..._vView('cowlA'),     to: 1 },
  // WS-147: the ghost cowl's toggle (the dial above takes the cowl back to 1 for the capture; the box is unticked
  // with it and both come back after) - a ghost that stayed ticked over an opaque cowl would be a box that lies
  { row: 'ghost cowl',      ..._vChk('cowlGhost'),  to: false },
  // SEE INSIDE is the sixth X-ray knob and the most dangerous of them: one
  // click takes the whole covering to 0.12, so an aeroplane captured with it
  // on would FLY see-through. It is neutralised here and not exempted for
  // exactly that reason — it changes `material.opacity`, which is what the
  // capture records verbatim.
  { row: 'see inside',      ..._vView('xray'),      to: 0 },
  // PINNED, AND NOT OFFERED (G106.1). The game shows no subsurf control at all
  // — editor.js's rail does not list it and _cage_ui.js does not adopt it —
  // so this is belt and braces rather than a neutralisation anybody can defeat
  // today. It is here because "the element happens to be hidden and happens to
  // default to 2" is not a guarantee, and because a bench page that ever grew
  // a capture would need it. `hidden` says the rail is right not to list it,
  // which is the one direction GATE VIEW would otherwise call a ghost.
  { row: 'subsurf', ..._vSel('lvl'), to: '2',
    hidden: 'a bench instrument, not a display option: the subdivision level ' +
      'is how smooth the aeroplane IS. The game pins it at 2 and offers no ' +
      'control for it' },
];

// LOOKED AT, AND DELIBERATELY LEFT ALONE. Each was MEASURED, not assumed —
// the numbers are in HANDOVER G106.
const VIEW_KEEP = {
  'glass α':
    'glazing is MEANT to be transparent: 0.35 is the designed look and not ' +
    'an X-ray setting, so forcing it to 1 would fly solid windows',
  'control cage':
    'a LineSegments overlay, and the capture takes meshes only (measured: ' +
    'no change to the vertex count with it on)',
  'canopy loops':
    'a Line overlay, same as the control cage (measured: no change)',
  'cutaway':
    'a renderer clipping plane — it hides geometry from the CAMERA and ' +
    'nothing from the capture (measured: no change)',
  'clicking':
    'what a CLICK on the covering or a longeron SELECTS — the bay you '
    + 'clicked, or the whole fuselage. It moves no vertex and touches no '
    + 'material: the capture takes geometry and materials, and which part '
    + 'the panel is heading is neither (measured: identical vertex counts '
    + 'in both positions, selected or not)',
  'smoothing':
    'the RESOLVE PASS\'s tier (G144: 4x MSAA / 8x MSAA / 8x + 1.25x + '
    + 'dither). It changes how the FRAME is resolved and nothing about the '
    + 'aeroplane: the pass runs after the scene has been drawn, and the '
    + 'capture bakes geometry and materials, neither of which it touches. '
    + 'It owns no colour either: the target is sRGB-encoded, so tone mapping '
    + 'and blending stay exactly where they were and the pass only filters '
    + 'and dithers what the materials already wrote',
  'selection':
    'the highlight STYLE (G132: detail outline / silhouette / soft glow). ' +
    'Every style is the editor\'s own `edHi` overlay and never the part; ' +
    'snapshot()\'s bake skips edHi meshes — a skip G132 itself had to add, ' +
    'because `fill` had leaked its wash meshes into the capture since G95 ' +
    '(measured: 105,102 extra vertices; identical counts in every style ' +
    'after the skip, selected or not)',
};

// ---------------------------------------------------------------------------
// G209 — THE HINGE, FROM THE SURFACE'S OWN FORWARD EDGE (the user: "the
// ailerons of the jodel with the crank are not moving as they should").
// ---------------------------------------------------------------------------
// The hinge used to be a bare model axis — [0,0,1] when the forward edge ran
// wider than it stood, [0,1,0] otherwise — so an aileron on a cranked outer
// panel (14 deg of dihedral, a few degrees of plan taper) turned about a line
// 17 deg off its real one and sheared out of the wing instead of hinging.
// Now the axis is the line between the two ENDS of the forward band, taken
// along z for every surface but the rudder (y), and pointed the way the old
// axis pointed (+z spanwise, +y up the post) so the signs keep their meaning.
// A V-tail root, a dihedralled stab, a raked rudder post and a cranked wing
// all fall out of the same measurement; no layer has to declare its cant.
//
// AND THE SIGNS, BY SIDE RATHER THAN BY NAME. The cage's 'R' surfaces sit at
// cage +x, which is model +z — the PORT side (30_solver's probe: "+z is the
// LEFT side"; _cage_crew: "pilot's right = -x"). Written as `ailL: -1`, the
// old table had the PORT aileron going UP for da > 0, which the solver flies
// as roll RIGHT — so every cage build's ailerons moved against its physics;
// the flaps rose (sgn +1 about +z lifts a trailing edge); and the rudder
// swung to starboard for a nose-LEFT command. Measured on every archetype:
// futureDesigns/CONTROLS-AUDIT-2026-09-07.md. The rotation is Rodrigues
// about `axis`, right-handed: +ang about +z lifts a trailing edge at +x,
// +ang about +y swings it to -z (starboard).
//   de > 0 nose up        elevator TE up              sgn +1 about +z
//   da > 0 roll right     port TE down, stbd TE up    sgn -1 / +1 by pivot z
//   dr > 0 nose LEFT      rudder TE to port (+z)      sgn -1 about +y
//   flap > 0              TE down                     sgn -1
//   V-tail, dr > 0        port panel TE down, stbd TE up (both TEs to port,
//                         the solver's inward-leaning normals — G209)
// pts: [[x, y, z], ...] of the surface in the MODEL frame (x aft, y up, +z
// port). Pure and exported: GATE JOIN turns each surface by hand.
// THE DECLARED HINGE (TAIL CHANTIER 2 P1, the user: "when horn balance
// option, the pivot point is wrong"). The band above is the surface's own
// forward-most 18 % — right for a hinge-cut surface, whose forward edge IS
// the slot, and WRONG for a horn-balanced one: with finCut 2 / stCut 2 the
// control keeps the crown, so its forward-most vertices are the HORN's
// leading edge at the tip, the pivot lands in the horn and the band's span
// collapses the axis. The layer that drew the surface knows its hinge (the
// cut plane, finMeasure's `hinge`), so `opts.hinge = { n, d, eps }` names
// the plane n·p = d in the model frame and the band is the vertices within
// eps of it — the horn's crown vertices near the plane lie ON the hinge
// line and only move the pivot along it. The vertex heuristic stays as the
// fallback for a surface that declares no plane (the wing's), and for a
// declared plane that catches no vertices (a stale layer). `hingeFrom` says
// which was used.
// WHICH PART A MESH BELONGS TO, by name — the join's walk (G55/G58.2) as a
// pure function of one ancestor (G300, the fitment study P1). Returns null
// for "keep walking"; otherwise { src } naming the part, plus the flags the
// walk acts on: prop / wheel (kind) / ctl (a cockpit control's axes are read
// off this ancestor) / members (a strut's or engine's member list rides on
// it). `twin` is the join's TBp: the boom and tail skins are parts only on
// twin booms. A `userData.partOf` tag wins over every name — A FITTING NAMES
// THE PART IT IS BOLTED TO (the hinge's fixed halves on their fin, the beacon
// on the crown's owner, a boom's collars on that boom), and the join then
// bakes it into that part instead of the static merge.
function cagePartMatch(name, ud, twin) {
  if (ud && ud.partOf) return { src: ud.partOf, tag: true };
  if (!name) return null;
  if (name.lastIndexOf('edProp', 0) === 0 || name.lastIndexOf('edSpinner', 0) === 0) return { prop: true };
  if (name === 'edWheelL' || name === 'edWheelR' || name === 'edWheelT')
    return { wheel: name === 'edWheelT' ? 'tw' : (name === 'edWheelL' ? 'mainsL' : 'mainsR') };
  if (name === 'edSkiL' || name === 'edSkiR' || name === 'edSkiT') return { src: name, ctl: true };   // SKIS: a rigid part
  if (name.lastIndexOf('edSkiLink', 0) === 0) return { src: name, ctl: true };                     // SKIS: a rigging run
  if (name.lastIndexOf('edLeg', 0) === 0 || name.lastIndexOf('edSurf_', 0) === 0 ||
      name.lastIndexOf('edLink_', 0) === 0 || name.lastIndexOf('edCtl_', 0) === 0 ||
      name.lastIndexOf('edGauge_', 0) === 0 ||           // the panel arc
      name.lastIndexOf('edMech', 0) === 0 ||             // RETRACT GM3: a retracting gear's brace links and actuator
      name.lastIndexOf('edLv', 0) === 0 ||               // WILGA-GEAR: the trailing-link leg's arm and strut halves
      name === 'edCastorT' || name === 'edLaunchWheel' ||   // (GLIDERS: the launch wheel's dolly)
      name === 'edCastorTc' || name === 'edCastorTu' || name === 'edCastorTl')   // PC6-OLEO: the tailwheel's mechanism
    return { src: name, ctl: true };
  // G179.2: the struts and the engine units (the prop and spinner under a
  // unit were matched above, deeper in the walk); G267.2: the boom and tail
  // skins, on twin booms
  if (name === 'edFloatL' || name === 'edFloatR' ||          // H2 (G389): the hulls
      name === 'edFloatRudL' || name === 'edFloatRudR')      // G451: the water rudder blades
    return { src: name, ctl: true };
  if (name === 'edFit_liftstrut' || name === 'edFit_cabane' || name === 'edFit_interplane' ||
      name === 'edFit_wire' || name === 'edFloatStruts' || name.lastIndexOf('edEng', 0) === 0 ||
      (twin && (name.lastIndexOf('edBoom', 0) === 0 || name.lastIndexOf('edFinSkin', 0) === 0 ||
                name.lastIndexOf('edFinVentral', 0) === 0 || name.lastIndexOf('edFinFillet', 0) === 0 ||
                name.lastIndexOf('edStabSkin', 0) === 0)))
    return { src: name, members: true };
  return null;
}
// THE DECLARED HINGE LINE, in cage metres (P1/P3, lifted out of snapshotAt
// for GATE CLIP): the fin's `measure.hinge.line` (root point -> top point,
// fin space [y, z]) and the stab's laid through its own finToStab (side,
// rootX, stabY, sRef, zOff, cant — the lay the layer built with). Null for
// a surface that declares none (the wing's).
function cageSurfLine(surf, L) {
  const S2h = surf.replace(/2$/, '');
  const FNh = L && L.FIN, SBh = L && L.STAB, FIN2 = L && L.FIN_GEN;
  if (S2h === 'rud' && FNh && FNh.measure && FNh.measure.hinge && FNh.measure.hinge.line) {
    const FS = FNh.measure.FS;
    return FNh.measure.hinge.line.map(p => [0, p[0] * FS, p[1] * FS]);
  }
  if ((S2h === 'elevR' || S2h === 'elevL') && SBh && SBh.measure &&
      SBh.measure.hinge && SBh.measure.hinge.line && SBh.lay && FIN2) {
    const FS = SBh.measure.FS;
    const side = S2h === 'elevR' ? 1 : -1;     // 'R' is the cage's +x
    const laid = FIN2.finToStab({ V: SBh.measure.hinge.line.map(p => [0, p[0], p[1]]), F: [] },
                                SBh.layOf ? SBh.layOf(side) : Object.assign({}, SBh.lay, { side })).V;   // (G3800: the inverted V's own lay)
    return laid.map(p => [p[0] * FS, p[1] * FS, p[2] * FS]);
  }
  return null;
}
// the band plane through that line whose normal lies along the chord:
// n = x̂ − (x̂·d̂)d̂, d = n·p0 — in whatever frame `toModel` maps the two
// points into (the join's body axes; the poser's cage axes)
function cageSurfPlane(cagePts, toModel) {
  const p0 = toModel(cagePts[0]), p1 = toModel(cagePts[1]);
  const d = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
  const L = Math.hypot(d[0], d[1], d[2]) || 1;
  const dh = [d[0] / L, d[1] / L, d[2] / L];
  const n = [1 - dh[0] * dh[0], -dh[0] * dh[1], -dh[0] * dh[2]];
  const nL = Math.hypot(n[0], n[1], n[2]) || 1;
  const nh = [n[0] / nL, n[1] / nL, n[2] / nL];
  return { n: nh, d: nh[0] * p0[0] + nh[1] * p0[1] + nh[2] * p0[2] };
}
function cageSurfHinge(pts, surf, opts) {
  const S2 = surf.replace(/2$/, '');
  const H = opts && opts.hinge && opts.hinge.n ? opts.hinge : null;
  let mnx = 1e9, mxx = -1e9;
  for (const p of pts) { if (p[0] < mnx) mnx = p[0]; if (p[0] > mxx) mxx = p[0]; }
  const band = mnx + 0.18 * Math.max(0.02, mxx - mnx);
  const c = S2 === 'rud' ? 1 : 2;              // the extent the hinge runs along
  let sx = 0, sy = 0, sz = 0, n = 0, lo = 1e9, hi = -1e9;
  let B = [];
  let hingeFrom = 'vertices';
  if (H) {
    const eps = H.eps || 0.05;
    for (const p of pts)
      if (Math.abs(H.n[0] * p[0] + H.n[1] * p[1] + H.n[2] * p[2] - H.d) <= eps) B.push(p);
    if (B.length >= 4) hingeFrom = 'declared'; else B = [];
  }
  // STABILATOR (1 Dec): an all-moving tailplane turns about its QUARTER CHORD - the band of vertices there, not the
  // forward edge's (the whole panel is the surface; no declared hinge line)
  if (opts && opts.allMove && (S2 === 'elevR' || S2 === 'elevL')) {
    const Lc = Math.max(0.02, mxx - mnx), x25 = mnx + 0.25 * Lc;
    B = []; for (const p of pts) if (Math.abs(p[0] - x25) <= 0.07 * Lc) B.push(p);
    if (B.length >= 4) hingeFrom = 'quarter'; else B = [];
  }
  if (hingeFrom === 'vertices') for (const p of pts) if (p[0] <= band) B.push(p);
  for (const p of B) {
    sx += p[0]; sy += p[1]; sz += p[2]; n++;
    if (p[c] < lo) lo = p[c]; if (p[c] > hi) hi = p[c];
  }
  if (!n) return null;
  const pivot = [sx / n, sy / n, sz / n];
  let axis = c === 1 ? [0, 1, 0] : [0, 0, 1];
  const span = hi - lo;
  if (span > 1e-3) {
    const e0 = [0, 0, 0], e1 = [0, 0, 0]; let n0 = 0, n1 = 0;
    for (const p of B) {
      if (p[c] <= lo + 0.1 * span) { e0[0] += p[0]; e0[1] += p[1]; e0[2] += p[2]; n0++; }
      if (p[c] >= hi - 0.1 * span) { e1[0] += p[0]; e1[1] += p[1]; e1[2] += p[2]; n1++; }
    }
    if (n0 && n1) {
      const d = [e1[0] / n1 - e0[0] / n0, e1[1] / n1 - e0[1] / n0, e1[2] / n1 - e0[2] / n0];
      const L = Math.hypot(d[0], d[1], d[2]);
      if (L > 1e-6 && d[c] > 0) axis = [d[0] / L, d[1] / L, d[2] / L];
    }
  }
  const port = pivot[2] > 0;
  const out = { pivot, axis, hingeFrom };
  if (S2 === 'rud') { out.drive = 'dr'; out.sgn = -1; }
  else if (S2 === 'elevR' || S2 === 'elevL') {
    out.drive = 'de'; out.sgn = 1;
    // THE RUDDERVATOR (2026-09-04): past 20 deg of cant the panel also answers
    // the rudder — the codec's second drive (50_model_codec applyHinges).
    // dr > 0 is nose LEFT: both trailing edges swing to port, which on the
    // port panel is DOWN along its own normal and on the starboard one UP.
    // G3801: BY GEOMETRY - the trailing edge swings to PORT on both panels whichever way they lean (the four ways of a
    // V from the booms: an up-and-in panel's port TE goes the other way round its hinge): a turn of +a about the axis
    // moves the aft edge along axis x aft, whose z (port) is -axis.y - so the sign is -sign(axis.y); a flat axis keeps
    // the side rule (a normal V's and the inverted V's read the same as before: their port axes rise, starboard fall)
    // (LAZAIR: a V canted DOWN mixes too - its sign is the axis's, whichever way the panel leans)
    if (opts && Math.abs(opts.cant) >= 20) { out.drive2 = 'dr'; out.sgn2 = Math.abs(axis[1]) > 1e-6 ? (axis[1] > 0 ? -1 : 1) : (port ? -1 : 1); }
  }
  else if (S2 === 'flapR' || S2 === 'flapL') { out.drive = 'flap'; out.sgn = -1; }
  else if (S2 === 'brkR' || S2 === 'brkL') { out.drive = 'airbrake'; out.sgn = 1; }   // AIRBRAKES: a slide, no turn
  else { out.drive = 'da'; out.sgn = port ? -1 : 1; }
  return out;
}

if (typeof module !== 'undefined' && module.exports)
  module.exports = { cageJoinSpec, cageWingCuts, cageWingStationCut, cageTailCuts, cageCabinCuts, CAGE_JOIN_ENGINES, CAGE_JOIN_PROP_MATS, CAGE_JOIN_FIXED,
                     VIEW_STATE, VIEW_KEEP, cageSurfHinge, cageSurfLine, cageSurfPlane, cagePartMatch };
// the pure hinge trio for a page that loads the layer without a mount (the
// headless poser reads them off the window in the browser bench)
if (typeof window !== 'undefined')
  window.CAGE_JOIN_PURE = { cageSurfHinge, cageSurfLine, cageSurfPlane, cagePartMatch };

// ---- browser glue: measurements + the button (game bundle only) ----
if (typeof window !== 'undefined' && window.CAGE_UI_LAZY) (() => {
  // the editor's inner (pitch) mount — the frame every capture and every
  // layer-bounds measurement is taken in (shared by snapshot and measure)
  const edMount = () => {
    // (CAR-1: a wingless build - a car - has no wing layer: the gear layer's group sits under the same mount)
    let g = (window.CAGE_WING && window.CAGE_WING.group) || (window.CAGE_GEAR && window.CAGE_GEAR.group);
    while (g && g.parent && !g.parent.isScene &&
           g.parent.parent && !g.parent.parent.isScene) g = g.parent;
    return g;
  };
  // mount-frame bounds of the TAIL SURFACES, classified geometrically in
  // one traversal: aft of the pax pillar, OUTBOARD of the boom = stab, ABOVE
  // the boom's deck = fin. The boom skin fails both classifiers; the
  // tailwheel fails both.
  //
  // G199: THE WALK IS OVER THE TAIL LAYERS, NOT THE WHOLE MOUNT. "Wing,
  // struts and gear are forward of the region" was an assumption, and on a
  // short-cabin build it is false: the region starts 0.8 m ahead of the aft
  // pillar, which on the user's ultralight was 0.09 m AHEAD of the wing's
  // trailing edge, so the wing's TE vertices (|x| up to 5.9) were counted as
  // stab — hSpan 11.8 m, hChord 3.25 m, the stab 1.5 m forward of where it
  // is. The fin and stab layers are named groups on the mount
  // (`cageLayer:fin`, `cageLayer:stab` — layerBounds finds them the same
  // way), so the walk is over those and nothing else; the whole mount is
  // the fallback only when neither group exists, which is a bench without
  // the tail layers loaded.
  const tailSurfBounds = (zAft, boomHalfW, yDeckRel, yD) => {
    const mnt = edMount();
    if (!mnt || typeof THREE === 'undefined') return null;
    mnt.updateMatrixWorld(true);
    const roots = [];
    mnt.traverse(o => {
      if (o.name === 'cageLayer:stab' || o.name === 'cageLayer:fin') roots.push(o);
    });
    if (!roots.length) roots.push(mnt);
    const inv = new THREE.Matrix4().copy(mnt.matrixWorld).invert();
    const tmp = new THREE.Matrix4(), v = new THREE.Vector3();
    const mk = () => ({ x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9,
                        z0: 1e9, z1: -1e9, topZ: 0, n: 0 });
    const stab = mk(), fin = mk();
    const grow = (B, x, y, z) => { B.n++;
      if (x < B.x0) B.x0 = x; if (x > B.x1) B.x1 = x;
      // the TOP VERTEX rides along (user: "match it to the top point of
      // the fin") — the apex is placed from it, not from the z-midpoint
      // the dorsal drags forward
      if (y > B.y1) { B.y1 = y; B.topZ = z; }
      if (y < B.y0) B.y0 = y;
      if (z < B.z0) B.z0 = z; if (z > B.z1) B.z1 = z; };
    const xBand = Math.max(0.32, boomHalfW + 0.08);
    const each = fn => roots.forEach(root => root.traverse(o => {
      if (!o.isMesh || !o.visible || !o.geometry) return;
      // the highlight is never the part (G132) — an overlay re-draws the
      // same vertices in the same frame, so it could not MOVE these bounds,
      // but the boundary is declared in both walks, not one
      if (o.userData && o.userData.edHi) return;
      // ...nor is HARDWARE a surface (G307): a saddle under a fin's root is
      // in the fin's group and would widen its measured bounds
      if (o.userData && o.userData.edHw) return;
      // ...and the HINGES are hardware too (G1985, JOIN-PARITY): the elevator's and rudder's brackets and horns
      // (_cage_hinge.js `edHinge_<surface>_metal`) hang below the surfaces they are bolted to, and their shape follows
      // the hinge layer's ray probes of the drawn skin - +144 vertices a surface on the page against node's harness,
      // the tailplane's measured height (tail.stabH) 3-4e-5 apart on the Jodel and both Cessnas
      if (/^edHinge_/.test(o.name || '')) return;
      const p = o.geometry.attributes.position;
      if (!p) return;
      tmp.multiplyMatrices(inv, o.matrixWorld);
      for (let i = 0; i < p.count; i++) {
        v.set(p.getX(i), p.getY(i), p.getZ(i)).applyMatrix4(tmp);
        if (v.z <= zAft) fn(v);
      }
    }));
    // pass 1: the STAB is everything outboard of the boom
    each(v => { if (Math.abs(v.x) > xBand) grow(stab, v.x, v.y, v.z); });
    // pass 2: the FIN is the centreline surface above the deck — MINUS the
    // stab's own centre section (a high-mounted stab's root sits near the
    // centreline above the deck and would otherwise steal the fin's top
    // point; measured: fin.y1 read the stab root, apex 0.14 too high)
    const sOK = stab.n > 20;
    each(v => {
      if (Math.abs(v.x) > xBand || v.y - yD <= yDeckRel + 0.08) return;
      if (sOK && v.y >= stab.y0 - 0.04 && v.y <= stab.y1 + 0.04 &&
          v.z >= stab.z0 - 0.04 && v.z <= stab.z1 + 0.04) return;
      grow(fin, v.x, v.y, v.z);
    });
    return { stab: sOK ? stab : null, fin: fin.n > 20 ? fin : null };
  };
  // ONE LAYER'S OWN BOUNDS (2026-09-04): a V-tail's panels root on the
  // centreline, so tailSurfBounds' outboard-of-the-boom classifier would
  // split each panel between "stab" and "fin"; the stab LAYER is the V, and
  // its group is walked whole in the same mount frame.
  const layerBounds = (layerName) => {
    const mnt = edMount();
    if (!mnt || typeof THREE === 'undefined') return null;
    mnt.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(mnt.matrixWorld).invert();
    const tmp = new THREE.Matrix4(), v = new THREE.Vector3();
    const B = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z0: 1e9, z1: -1e9, n: 0 };
    let grp = null;
    mnt.traverse(o => { if (!grp && o.name === layerName) grp = o; });
    if (!grp) return null;
    grp.traverse(o => {
      if (!o.isMesh || !o.visible || !o.geometry) return;
      if (o.userData && o.userData.edHi) return;
      if (o.userData && o.userData.edHw) return;       // G307: not the saddles
      const p = o.geometry.attributes.position;
      if (!p) return;
      tmp.multiplyMatrices(inv, o.matrixWorld);
      for (let i = 0; i < p.count; i++) {
        v.set(p.getX(i), p.getY(i), p.getZ(i)).applyMatrix4(tmp);
        B.n++;
        if (v.x < B.x0) B.x0 = v.x; if (v.x > B.x1) B.x1 = v.x;
        if (v.y < B.y0) B.y0 = v.y; if (v.y > B.y1) B.y1 = v.y;
        if (v.z < B.z0) B.z0 = v.z; if (v.z > B.z1) B.z1 = v.z;
      }
    });
    return B.n > 20 ? B : null;
  };
  // A LAYER CUT AT A HEIGHT (G2640): the points where the plane y = yCut
  // (mount frame) crosses the layer's faces, near the centreline (|x| < xMax).
  // Faces, not vertices: a lofted sheet has vertices only at its ribs, so a
  // height between two ribs has none. Returns the cut's fore and aft extremes
  // (z1 the leading edge, nose at +z; z0 the trailing edge) or null.
  const layerCutY = (layerName, yCut, xMax) => {
    const mnt = edMount();
    if (!mnt || typeof THREE === 'undefined') return null;
    mnt.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(mnt.matrixWorld).invert();
    const tmp = new THREE.Matrix4(), v = new THREE.Vector3();
    let grp = null;
    mnt.traverse(o => { if (!grp && o.name === layerName) grp = o; });
    if (!grp) return null;
    let z0 = 1e9, z1 = -1e9, n = 0;
    grp.traverse(o => {
      if (!o.isMesh || !o.visible || !o.geometry) return;
      if (o.userData && (o.userData.edHi || o.userData.edHw)) return;
      const g = o.geometry, p = g.attributes.position;
      if (!p) return;
      tmp.multiplyMatrices(inv, o.matrixWorld);
      const V = new Float64Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        v.set(p.getX(i), p.getY(i), p.getZ(i)).applyMatrix4(tmp);
        V[3 * i] = v.x; V[3 * i + 1] = v.y; V[3 * i + 2] = v.z;
      }
      const ix = g.index ? g.index.array : null;
      const nT = ix ? ix.length / 3 : p.count / 3;
      for (let t = 0; t < nT; t++) for (let e = 0; e < 3; e++) {
        const a = ix ? ix[3 * t + e] : 3 * t + e, b = ix ? ix[3 * t + (e + 1) % 3] : 3 * t + (e + 1) % 3;
        const ya = V[3 * a + 1] - yCut, yb = V[3 * b + 1] - yCut;
        if ((ya > 0) === (yb > 0) || ya === yb) continue;
        const u = ya / (ya - yb);
        const x = V[3 * a] + (V[3 * b] - V[3 * a]) * u;
        if (Math.abs(x) > xMax) continue;
        const z = V[3 * a + 2] + (V[3 * b + 2] - V[3 * a + 2]) * u;
        n++; if (z < z0) z0 = z; if (z > z1) z1 = z;
      }
    });
    return n >= 4 ? { z0, z1, n } : null;
  };
  // WHAT THE MEASUREMENT COULD NOT TAKE (G64). One list, refilled by every
  // measure(), read by the engineering bench. A join that cannot measure the
  // build must not hand back a plausible aeroplane in silence — that is a
  // failed test, and the bench says so instead of posting a plaque for an
  // aeroplane nobody built.
  const ERRS = [];
  // NOTES (TAIL CHANTIER 2 P1): what the join could not measure and flew by
  // rule instead, said aloud — an uncut fin, a rod boom's fin height. Not
  // an ERRS row: the bench files every ERRS row as a failed test, and a
  // measurement LIMIT is not a failed measurement. Read through
  // CAGE_JOIN.notes().
  const NOTES = [];
  // G188: WHICH CONTACT IS THE THIRD WHEEL is the station's identity (the gear
  // layer flags its row 2 `single`), not its lateral offset. Four classifiers
  // here read `x <= 0.01`; a tailwheel row carrying 0.1 m was therefore a pair
  // of MAINS to all of them — the mains' station averaged with the tail's
  // (0.96 m instead of −1.42 m), the visual calibrated onto that mean, and no
  // third wheel measured at all, so twX/twY stayed stale. Older contacts
  // without the flag keep the offset reading.
  const isSingle = c => !!(c && c.st) &&
    (c.st.single != null ? !!c.st.single : c.st.x <= 0.01);
  const measure = () => {
    ERRS.length = 0;
    NOTES.length = 0;
    const P = window.CAGE_UI ? window.CAGE_UI.P : {};
    const M = {};
    const G2 = window.CAGE_GEAR || {};
    // H1 (G383): a float build declares itself — there are no contacts to
    // measure, and the frame sizes the floats from the gross
    // HULL-B1: the fuselage is the boat - no contacts either; its lines are measured below (gear.hull)
    // HULL-B55 (the Super Petrel, the user: "we need to exploit the retractable gear code"): AN AMPHIBIAN - a hull that
    // also stands on a retracting tricycle (gearRetract with both stations on) measures its wheels as a tricycle; the
    // hull's lines ride gear.hull beside them (60_gen_spec keeps the record on any type; 61_gen_frame builds both)
    if (+P.hullOn && !(+P.gearRetract && +P.s1On && +P.s2On)) M.gearType = 'hull';
    else if (+P.gearFloats) M.gearType = 'floats';
    else if (G2.contacts && G2.contacts.length) {
      const mains = G2.contacts.filter(c => c.st && !isSingle(c));
      const single = G2.contacts.find(isSingle);
      if (mains.length) {
        M.track = 2 * Math.max(...mains.map(c => Math.abs(c.p[0])));
        M.contactR = mains[0].R;
        const mz = mains.reduce((s, c) => s + c.p[2], 0) / mains.length;
        M.gearType = single && single.p[2] > mz ? 'tricycle' : 'taildragger';
        // MONOWHEEL (60_gen_spec gear.mono): the mains row on the centreline - one wheel, no track
        if (M.track < 0.02) M.mono = true;
      }
    }
    const AF = G2.AF, W = window.CAGE_WING;
    if (AF) {
      const zCab = W && W.anchor ? W.anchor.zCab : 2.0;
      const zs = Math.max(AF.z0 + 0.05, Math.min(AF.z1 - 0.05, zCab - 0.3));
      M.halfW = AF.halfWAt(zs);
      M.cabH = AF.surf(zs, Math.PI)[1] - AF.surf(zs, 0)[1];
      // G49: the fuselage knobs are MEASURED off the cage's own anatomy.
      // The x-anchor is the WINDSCREEN BASE ring — the lattice's firewall
      // (cowl deck forward of it, the glass step above it) — read from
      // cageResolve's named rings, replacing G45's "firewall ~ the
      // skin's forward extreme", which stretched the whole nose into the
      // tail arm. The ws rings SLOPE (roof z is aft of keel z), so the
      // base is their WAIST/KEEL z, not their roof. Ring z is cage
      // units; AF is metres — × FS (CAGE_UNIT × planeScale) converts.
      let zFw = AF.z1, fwOk = false, zPost = null, zPodRoot = null;
      let zOf2 = () => null;               // named-ring z lookup, metres
      try {
        const C2 = window.CAGE2;
        const CSp = C2.cageSpec({ ...P });
        const R = C2.cageResolve(CSp);
        const FS = (C2.CAGE_UNIT || 1) * (P.planeScale || 1);
        zOf2 = C2.cageNamedZ(R, FS);
        const fw = C2.cageFirewallZ(zOf2);        // G3050: one home with the wing layer
        if (fw != null) { zFw = fw; fwOk = true; }
        zPost = zOf2('tailPost');          // a ROD boom has no tail rings
        // G295 (TWIN-BOOM-2 §3): a twin-boom POD has no post either — it ends
        // at the bulkhead in its aero aft — and with no post the profile and
        // the tail rows were never written, so the merge kept the LAST ones
        // (the conventional taper this pod was built from: the frame's aft
        // body was not the drawn pod). The pod's own aft extreme (the skin's
        // z0, the aero aft's tip) is the profile's end on twin booms.
        if (zPost == null && +P.boomTwin && isFinite(AF.z0)) zPost = AF.z0;
        // G2640 (DESIGN-TRUST, the user's 'mosquito'): A TURTLEDECK HAS A TAIL
        // POST TOO. The mirrored pod (cage.mirror, the 'Turtledeck' body)
        // emits no tail rings - _cage_gen's table stops at pilCabB and the
        // boom is lofted from the reflected aperture - so zPost stayed null and
        // the whole aft body went unmeasured: the tail datum, the post's
        // section, the profile, the fin's station and height, the stab's seat.
        // The merge kept whatever an earlier build had written (the mosquito
        // flew the Cub's boom and a fin 0.6-0.8 m ahead of the drawn one).
        // But the pod's boom HAS the regular tail's stations (buildCage2: "the
        // pod's boom is the boom without the top part - it needs the same
        // pillar"): a smooth run, the tail pillar band at tPost, the cone over
        // the rest to the capped tip. The post is that band, measured back
        // from the drawn tip; the body's full section ends at the FIREWALL
        // REFLECTED (the aft half is the front half mirrored about mirrorZ).
        if (zPost == null && Math.round(+P.mirror || 0) === 1 && !+P.boomTwin &&
            Math.round(+P.boomStyle || 0) !== 1 && isFinite(AF.z0) &&
            CSp.boom && CSp.tail && isFinite(R.mirrorZ)) {
          const FSp = (C2.CAGE_UNIT || 1) * (P.planeScale || 1);
          const dzB = (CSp.boom.len || 0) + (CSp.tail.len || 0);
          const tPost = dzB > 0 ? Math.min(0.92, CSp.boom.len / dzB) : 1;
          if (dzB > 0) zPost = AF.z0 + (1 - tPost) * dzB * FSp;
          if (fwOk) zPodRoot = 2 * R.mirrorZ * FSp - zFw;
        }
      } catch (e) {
        // NOT SWALLOWED (G64). `fwOk` false skips the whole firewall-anchored
        // block below — the cabin's x-extent, the gear station and ride
        // height, the wing station, the boom shape and profile, and all eight
        // tail rows — and the build that came out was a plausible generic
        // aeroplane with no sign anywhere that seven measurements had gone
        // missing. The bench reads this list and calls the test failed, which
        // is what a measurement you could not take actually means.
        ERRS.push('the cage would not resolve, so nothing could be measured '
                  + 'off it: ' + e.message);
      }
      // tail arm: firewall -> the cage's own tail post (the lattice's
      // last full station); the post/fin land postGap beyond it, still a
      // DEFAULT-v1 gap. Falls back to the G45 whole-skin measurement
      // when the anatomy cannot be resolved (rod booms fall back on the
      // aft skin extreme — the rod is in CAGE_MATS, G26).
      M.tailArm = zFw - (zPost != null ? zPost : AF.z0);
      // y is measured from the cabin keel — the same outer-skin datum
      // cab.h declares (interior is smaller by structure).
      const yD = AF.surf(zs, 0)[1];
      // H2 (G389): THE DATUMS, PUBLISHED — the float layer places the step
      // off the flown aeroplane's own CG (app.js publishes it in the model
      // frame), and needs the firewall and keel datums to bring it into the
      // cage's frame: cage z = zFw - x, cage y = y + yD
      window.CAGE_DATUM = { zFw, yD, fwOk };
      // WS-252: a battery placed by hand (the bay's own box off) stands where the frame bills it - through this
      // datum, so it is drawn here, once measured (the engine layer's battDraw; idempotent)
      if (window.CAGE_BATT && window.CAGE_BATT.draw) { try { window.CAGE_BATT.draw(); } catch (e) {} }
      // G266.1: the wing's height — the wing layer maps the frame's root
      // front-spar node onto its anchor (deck / waist / belly band, plus
      // the up/down nudge); read it back in the frame's own y
      if (W && W.anchor && typeof W.anchor.yAnchor === 'number')
        M.wingY = W.anchor.yAnchor + (typeof W.anchor.dy === 'number' ? W.anchor.dy : (+P.wgDy || 0)) - yD;   // G3050: the drawn nudge
      // ...and the second plane's, off its own drawn root front-spar node
      // (the wing layer publishes each plane's rootY in cage metres)
      if (W && W.planes && W.planes[1] && typeof W.planes[1].rootY === 'number')
        M.wingY2 = W.planes[1].rootY - yD;
      if (zPost != null) {
        M.tailW = AF.halfWAt(zPost);
        M.tailBot = AF.surf(zPost, 0)[1] - yD;
        M.tailTop = AF.surf(zPost, Math.PI)[1] - yD;
      } else if (Math.round(+P.boomStyle || 0) === 1 && isFinite(AF.z0)) {
        // G477 (the playtest's 130, the user: "the rod inclination impacts
        // the position of everything related to the tail wheel"): A ROD
        // BOOM HAS A TAIL END TOO. With no tail rings the datum stayed the
        // rule's — tailBot 0.20 / tailTop 0.38, level — while the drawn rod
        // climbs tan(rodIncl) per metre to its tip, the stab and the
        // tailwheel are drawn on that tip, and the join handed the frame the
        // tailwheel's measured height alone: 0.36 m above a post that had
        // not moved. The tip of the rod is the aft skin extreme (the rod is
        // in CAGE_MATS): its section a hand inside the tip is the tail
        // datum, inclination and all, and the stab's seat and the
        // tailwheel's leg are measured against it like any lofted tail's.
        // AN INCLINED ROD ONLY (the same evening): a LEVEL rod keeps the
        // rule's datum. The floatplane card draws its level boom 0.65 m
        // above the keel; on the measured datum its tail stood that much
        // higher, its fin's drawn station was written for the first time
        // (0.85 m forward of the rule's), and its crosswind water take-off
        // swung 180 deg and aborted (GATE SEAPLANE). The card is one of the
        // unvalidated ones and the drawn tail is the honest one - that
        // fixture is owed a look before the level rod follows the drawing.
        // G2640 (DESIGN-TRUST, 10 Oct): THE LOOK, AND THE LEVEL ROD FOLLOWS.
        // The geometry-parity row measured that fixture (the user's validated
        // 'twin on floats'): its flown fin 0.61-0.87 m aft of the drawn one,
        // its stab 0.28 m below the drawn one. The user's standing ruling (8
        // Oct): "accept the new thing, WYSIWYG always" - every rod, level or
        // inclined, takes its tip's section as the tail datum now.
        const zTipIn = AF.z0 + Math.min(0.05, 0.25 * Math.max(0.02, AF.z1 - AF.z0));
        const bot = AF.surf(zTipIn, 0), top = AF.surf(zTipIn, Math.PI);
        if (bot && top && isFinite(bot[1]) && isFinite(top[1]) && top[1] > bot[1]) {
          M.tailW = AF.halfWAt(zTipIn);
          M.tailBot = bot[1] - yD;
          M.tailTop = top[1] - yD;
          M.rodTailDatum = true;
        }
      }
      if (fwOk && M.cabH > 0.5) {
        // the deck just FORWARD of the windscreen base, as a fraction of
        // cabin height. Never measured off the fallback anchor: with
        // zFw = AF.z1 the sample would read the nose tip, not the cowl.
        const zCowl = Math.min(AF.z1 - 0.02, zFw + 0.10);
        M.cowlDeck = (AF.surf(zCowl, Math.PI)[1] - yD) / M.cabH;
      }
      // G51: the THIRD WHEEL is measured. The lattice used to hang it a
      // fixed twLeg below the tail post — so G49's honestly high measured
      // tail RAISED the tailwheel with it and steepened the three-point
      // attitude toward stall alpha (the "does not fly any more" report).
      // The gear editor already stood the built plane on its wheels; the
      // third wheel's axle is read from ITS contact, in the same keel
      // datum as the sections. The MAINS height stays DERIVED on purpose:
      // the prop-clearance rule owns gear.y, and a measured low axle
      // makes long soft levers of the class-k gear members (0.35 m of
      // sag onto the belly, measured — length-aware k is the real cure).
      // Gated on the same anatomy resolution: without it, no datum.
      // Wheel measurements gate on what they actually need (a ROD boom
      // has no tail rings, and its wheels deserve measuring too): the
      // keel DATUM exists whenever the airframe does; only the stations
      // (twX) additionally need the firewall anchor.
      if (G2.contacts && G2.contacts.length) {
        const single = G2.contacts.find(isSingle);
        // G188: a drawn third wheel that produced no single contact is SAID —
        // the merge would otherwise keep a stale twX/twY without a word
        if (!single && +P.s2On)
          ERRS.push('the third wheel is drawn but no single contact was '
                    + 'found: its station and height not measured');
        if (single && fwOk) {
          M.twX = zFw - single.p[2];      // model x aft of the firewall
          M.twY = single.p[1] - yD;
          if (single.R > 0) M.twR = single.R;
          // PC6-OLEO: the PC-6 tailwheel's strut (twStyle 1) flies as a telescopic oleo (61_gen_frame's twOleo)
          M.twOleo = single.oleo || null;
        }
        // LAZAIR: the V tips' wheels as drawn (the gear layer's vtMode / vtExtra; GEAR_PAGE.vTipOf the rows)
        const VTm = G2.vtMode && window.GEAR_PAGE && window.GEAR_PAGE.vTipOf ? window.GEAR_PAGE.vTipOf(P) : null;
        if (VTm && fwOk) {
          if (G2.vtMode === 'tail' && single) M.vtip = { mode: 'tail', R: VTm.R, fork: VTm.fork, z: Math.abs(single.p[0]) };
          else if (G2.vtMode === 'extra' && G2.vtExtra && G2.vtExtra.length) {
            const q = G2.vtExtra[0];
            M.vtip = { mode: 'extra', R: VTm.R, fork: VTm.fork, castor: VTm.castor, x: zFw - q.p[2], y: q.p[1] - yD, z: Math.abs(q.p[0]) };
          }
        }
        // G53: the RIDE HEIGHT — the mains' axle in the keel datum. This
        // is the row whose absence floated the whole frame 0.36 m above
        // the visual (gear.y sat on the legDrop default, yBoundBy said
        // so). Live only since the mains got their rule-10 snap-blocker:
        // without it a shallow measured stance reflected the axle through
        // the belly-plane anchors at 0.28% strain.
        const mainsY = G2.contacts.filter(c => c.st && !isSingle(c));
        if (mainsY.length)
          M.gearY = mainsY.reduce((s, c) => s + c.p[1], 0) / mainsY.length - yD;
      }
      // THE FLOATS ARE MEASURED (H2, G389; ruling as): the drawn hull's
      // own parameters (the layer draws 32_hydro's loft, so they ARE the
      // planing length, beam, deadrise and step station), plus where it
      // stands — the step keel x aft of the firewall, y over the keel datum
      // (the mains' own datums), the half track — and the displacement to
      // the deck, published for the plaque
      {
        const CF = window.CAGE_FLOAT;
        if (CF && CF.P && +P.gearFloats) {
          M.floats = Object.assign({}, CF.P, {
            x: fwOk ? zFw - CF.zStep : null, y: CF.keelY - yD, track: CF.track, volDeck: CF.vol });
          // AMPH-FLOATS (GEAR-LEVER): the amphibian's wheels as the float layer drew them (its own frame)
          if (+P.fltAmph && CF.amph && CF.amph.local) M.floats.amph = CF.amph.local;
          if (!fwOk) NOTES.push('floats: no firewall anchor — the step station keeps the rule');
        }
      }
      // HULL-B2: THE BOAT IS MEASURED - the drawn rings' keel, chine and gunwale (_cage_gen.js cageHullLines) as
      // the water's station table (cageHullTable: x aft of the step, y up from its keel, metres), placed as the
      // floats are: the step keel x aft of the firewall, y over the keel datum. The frame hangs the one centreline
      // hull on the fuselage's own frames (61_gen_frame.js HULL-B3): what the builder drew is what floats.
      if (+P.hullOn) {
        try {
          const C2 = window.CAGE2, FSh = (C2.CAGE_UNIT || 1) * (P.planeScale || 1);
          const TB = C2.cageHullTable(C2.cageHullLines({ ...P }), FSh);
          if (TB && fwOk) {
            M.hull = { sta: TB.sta, x: zFw - TB.zStep * FSh, y: TB.yStep * FSh - yD, steps: TB.steps,
                       tips: { on: +P.hullTips ? 1 : 0, at: +P.hullTipAt, kg: +P.hullTipKg, y: +P.hullTipY, ...(+P.hullTipLen > 0 ? { len: +P.hullTipLen } : {}), mode: Math.round(+P.hullTips) === 2 ? 'wing' : Math.round(+P.hullTips) === 3 ? 'outrigger' : null,
                              ...(Math.round(+P.hullTipPlane || 0) === 1 && +P.w2On ? { plane: 1 } : {}) },   // (HULL-B45)
                       ...(+P.hullSpon ? { spon: { on: 1, mode: Math.round(+P.hullSpon) === 1 ? 'stub' : Math.round(+P.hullSpon) === 3 ? 'root' : 'float', kg: +P.hullSponKg, y: +P.hullSponY, x: +P.hullSponX, w: +P.hullSponW,
                                                   c: +P.hullSponC, k: +P.hullSponK, t: +P.hullSponT } } : {}) };
            const sF = TB.sta.find(s => s.x === 0) || TB.sta[0];
            // A0-BOATHULL (the user, 22 Dec: the lab's boats "hover 1 m over the water in game"): the frame's mains on a hull are
            // the step's GUNWALES (61_gen_frame.js: DL[2]/DR[2] at yS + yd), so the calibration's point is the gunwale (deckY);
            // pairing them with the chine (yc) drew every pure hull yd - yc (~0.59 m) over its flown keel. chineY stays for the record
            window.CAGE_HULL = { zStep: TB.zStep * FSh, keelY: TB.yStep * FSh, chineY: TB.yStep * FSh + sF.yc, deckY: TB.yStep * FSh + sF.yd };
          } else NOTES.push(TB ? 'hull: no firewall anchor - the hull cannot be placed' : 'hull: no lines to measure');
        } catch (e) { ERRS.push('the boat hull would not measure: ' + e.message); }
      } else window.CAGE_HULL = null;
      // PILLAR-ANCHORS P4: THE PICKED STRUT PILLAR's ring station, metres aft of the firewall (the wing layer drew
      // the foot on it; the frame roots the strut on the ring nearest it)
      {
        const CW = window.CAGE_WING;
        if (fwOk && CW && CW.strutPil && isFinite(CW.strutPil.zNode)) {
          // A-POST STRUT (16 Nov, the 172): the A post carries no cabin ring - its station is the strut's OWN node's
          // (bracing.strutFoot), not a ring the frame snaps to (strutAt)
          // WS-610a: a foot of its own (a mid pillar 'M<i>', the main gear's station 'G', a free station 'S') - its own node
          // and its fitting (bracing.strutFit)
          if (CW.strutPil.fit) { M.strutFoot = +(zFw - CW.strutPil.zNode).toFixed(4); M.strutFit = 1; }
          else if (CW.strutPil.key === 'A') M.strutFoot = +(zFw - CW.strutPil.zNode).toFixed(4);
          else M.strutAt = +(zFw - CW.strutPil.zNode).toFixed(4);
        }
      }
      // PILLAR-ANCHORS (2026-11-02): THE DOOR-SWING CHECK'S ANSWER, a note per door that is RED (under 20 mm of
      // clearance somewhere in its 0-90 deg swing). The sweep is ~1 s a door, so the join never runs it (export is
      // called on every preview): it reads the last answer the editor's idle pass left (_cage_hinge.js) when it is
      // this build's, and says nothing otherwise. A note, not an error: the build flies either way - the user decides
      // per build what moves (STATUS of PILLAR-ANCHORS)
      {
        const DS = window.CAGE_DOORSWING, PSm = window.PILLAR_SITE;
        if (DS && DS.last && DS.P === P && PSm)
          for (const d of DS.last.doors) if (d.red) NOTES.push('door swing: ' + PSm.swingLine(d) + ' — under ' + DS.last.redMM + ' mm');
      }
      // THE ENGINES' STATIONS (2026-09-04): each drawn unit's mount point,
      // model frame — x aft of the firewall, y over the cabin keel, z lateral
      // CONFIG-MATRIX step 4: a T or V tail on twin booms is a greyed combination; a build that holds one loads as it
      // is, with this notice (the stab flies as drawn and measured)
      if (+P.boomTwin && (+P.stCant >= 20 || Math.round(+P.stMount || 0) === 2))
        NOTES.push('tail: ' + (+P.stCant >= 20 ? 'a V-tail' : 'a stab on the fin tip') + ' on twin booms is not a ' +
                   'configuration the garage builds (its tile is greyed) - it flies as drawn');
      {
        // CONFIG-MATRIX: an engine the mount lists and the engine layer could not bolt on (no face on this body)
        // flies at the rule's station where nothing is drawn - an ERROR row, the bench's failed test, never silent
        const EL = window.CAGE_ENG_LOST;
        if (EL && EL.got < EL.want)
          ERRS.push('engine: ' + (EL.want - EL.got) + ' of ' + EL.want + ' not drawn — ' + EL.why +
                    (EL.free ? '; it is not flown' : '; it flies where nothing is drawn'));
        const CE = window.CAGE_ENG;
        if (CE && Array.isArray(CE.units) && CE.units.length) {
          M.engUnits = CE.units.map(u =>
            (Object.assign({ x: zFw - u.at[2], y: u.at[1] - yD, z: u.at[0] }, isFinite(u.mountZ) && u.mountZ !== null ? { mountX: zFw - u.mountZ } : {}, { list: u.list || 0, aft: !!u.aft })));
          // G477: the propeller's clearance, said where every other fit is
          // (measured now, after every layer: the wing's skin and the aft
          // skin are final here)
          if (CE.propFitCheck) { try { CE.propFitCheck(); } catch (e) {} }
          for (const u of CE.units) if (u.propFit && !u.propFit.ok)
            ERRS.push('prop: ' + u.propFit.why.join(', '));
        }
      }
      // G52: the PILLAR PROPORTIONS and the wing's station (user: "the
      // visual fit remains very approximate"). The cabin's x-extent is
      // the pillars' own: noseGap = firewall -> cabin front pillar
      // (pilCabB), cab.len = front pillar -> aft cabin pillar (pilPaxA).
      // postGap = tail post -> the skin's aft extreme, so the derived
      // stab/fin stations land at the built tail rather than 0.47-0.60 m
      // behind it. The wing's xLE comes from where the wing layer
      // actually anchors the FRONT SPAR: the cage's `ring` station
      // (+ the panel's dx), minus sparFront x chord back to the LE.
      if (fwOk) {
        // (G2640: a turtledeck's full section ends at its reflected firewall)
        const zCabF = zOf2('pilCabB'),
              zCabA = zOf2('pilPaxA') != null ? zOf2('pilPaxA') : zPodRoot;
        if (zCabF != null && zFw > zCabF) M.noseGap = zFw - zCabF;
        if (zCabF != null && zCabA != null && zCabF > zCabA)
          M.cabLen = zCabF - zCabA;
        if (zPost != null && zPost > AF.z0) M.postGap = zPost - AF.z0;
        // WHERE THE PEOPLE SIT (2026-09-03). The frame used to bill every
        // occupant onto a cabin PILLAR RING — the front pillar for row one,
        // the aft pillar for row two — and nothing read the seats the crew
        // layer actually draws. On the user's Cub that put the pilot 0.27 m
        // and the passenger 0.86 m behind their seat backs: 13 % of MAC of
        // CG, an aeroplane built to the reference model and reading a
        // NEGATIVE static margin. (The user: "I'm suspecting something in our
        // balance and CG computation is wrong... it's odd that I get this
        // factor wrong while matching the reference models exactly.")
        //
        // The crew layer publishes each seat's BACK, in cage metres, in the
        // ring frame `zOf2` measures in; a seated adult's mass centre sits
        // about SEAT_CG_FWD ahead of the backrest (pelvis + torso + thighs).
        // One station per seat, pilot first — the same order genFrame fills
        // the seats in — as metres aft of the firewall.
        const CRW = window.CAGE_CREW;
        if (CRW && Array.isArray(CRW.seatsAt) && CRW.seatsAt.length) {
          const SEAT_CG_FWD = 0.20;
          // (SEAT SLIDE, 16 Nov 2026 - the user, the LS4: "that seat should be allowed to slide back from the
          // firewall to the aft bulkhead"): a seat slid up to the firewall keeps its station, held at the core's own
          // floor (60_gen_spec: seatsX >= 0.05) - it used to be DROPPED there, and with it every seat's station: the
          // occupants fell back to the pillar rings, a CG cliff in the last quarter metre of the slider
          const xs = CRW.seatsAt
            .map(s => zFw - s.zBack - (Number.isFinite(s.cgFwd) ? s.cgFwd : SEAT_CG_FWD))   // (SEAT-CG: the seat's own, reclined)
            .filter(x => isFinite(x)).map(x => Math.max(0.05, x));
          if (xs.length === CRW.seatsAt.length) M.seatsX = xs;
          // SEATS (2026-11-02): each drawn seat's own mass, the same list and order - a cabin of vintage airliner
          // seats behind two crew seats weighs what it draws, seat for seat (the user: "MASS/CG honest")
          const kg = CRW.seatsAt.map(s => +s.kg);
          if (kg.every(v => isFinite(v) && v > 0) && kg.length === CRW.seatsAt.length) M.seatsKg = kg;
        }
        // the MAINS STATION: with gear.x measured, the wheels-to-axles
        // calibration collapses to off[0] = zFw − cg0[0] — the visual's
        // x-mapping becomes firewall-EXACT for every part, not just the
        // wheels. The CG/rake placement rule is bypassed; noseOver is
        // posted by the shakedown, which is the honest trade.
        const mains2 = (G2.contacts || []).filter(c => c.st && !isSingle(c));
        if (mains2.length)
          M.gearX = zFw - mains2.reduce((s, c) => s + c.p[2], 0) / mains2.length;
        // THE HANGING NACELLE'S MAST, as drawn (the wing layer's CAGE_HANG: its back face on the drawn aft bulkhead): its
        // front and back stations on the same firewall datum, so the frame's mast stands where the drawn one does
        const HGm = window.CAGE_HANG;
        if (+P.hangOn && HGm && isFinite(HGm.zF) && isFinite(HGm.zR))
          M.hangX = [Math.round((zFw - HGm.zF) * 1e4) / 1e4, Math.round((zFw - HGm.zR) * 1e4) / 1e4];
        const zRing = zOf2('ring');
        if (zRing != null) {
          const sparF = (typeof GEN_RULES !== 'undefined' &&
                         GEN_RULES.sparFront) || 0.15;
          // G3050: the nudge the wing layer DREW (it holds the drawn
          // leading edge inside the flown envelope), the row's when absent
          const dxW = W && W.anchor && typeof W.anchor.dx === 'number' ? W.anchor.dx : (P.wgDx || 0);
          M.wingXLE = (zFw - zRing - dxW)
                    - sparF * (P.wgChord || 1.5);
          // (G3503: a wing drawn past the envelope's span is held by its `big` one - the core's genWingEnv rule)
          const EW = typeof GEN_WING_ENVELOPE !== 'undefined' ? GEN_WING_ENVELOPE : null;
          const cut = cageWingStationCut(M.wingXLE,
            EW && EW.big && +P.wgSpan > EW.span[1] ? Object.assign({}, EW, EW.big) : EW);
          if (cut) ERRS.push(cut);                                       // G1283
        }
        // G54: the SHAPE FAMILY — the PATH of the boom between the
        // measured endpoints (user: "it starts diverging from the
        // passenger pillar onwards"). The lattice interpolates its
        // aft stations with the family's exponent; the cage's own
        // curve says which family. Sample belly/deck/width at the
        // boom midpoint, invert t^e per channel, average, and pick
        // the nearest GEN_SHAPES row. A frame belly that hangs below
        // the built one GROUNDS before the tailwheel and holds the
        // tail up — this row is why the sim's boom follows the built
        // boom.
        // PETREL-LS (measured on the Super Petrel V4.2): A ROD BOOM HAS NO TAIL RINGS, so zPost is null and this block -
        // the shape family and the nine-row profile - never ran on a rod: the build kept whatever an earlier join had
        // written (the V4.2 flew V4.1's straight taper, 0.94 m wide at 3.3 m where the rod is 0.17 m: a body volume of
        // 4.0 m3 for the Munk moment - 10 % of the chord off the neutral point - and the frame's boom lattice 0.27 m
        // over the keel, in the water at rest). On a single rod the run ends at the rod's tip (the aft skin extreme,
        // where tailArm and the tail datum already end), so the frame's boom is the drawn body: the float, then the tube
        const zEnd = zPost != null ? zPost
          : (Math.round(+P.boomStyle || 0) === 1 && !+P.boomTwin && isFinite(AF.z0) ? AF.z0 + 0.02 : null);
        if (zEnd != null && zCabA != null && zCabA > zEnd + 0.5 &&
            typeof GEN_SHAPES !== 'undefined') {
          const zMid = (zCabA + zEnd) / 2;
          const es = [];
          const chan = (v0, vm, v1) => {
            const d = v1 - v0;
            if (Math.abs(d) < 0.08) return;
            const u = (vm - v0) / d;
            if (u > 0.02 && u < 0.98) es.push(Math.log(u) / Math.log(0.5));
          };
          chan(AF.surf(zCabA, 0)[1], AF.surf(zMid, 0)[1],
               AF.surf(zEnd, 0)[1]);                       // belly
          chan(AF.surf(zCabA, Math.PI)[1], AF.surf(zMid, Math.PI)[1],
               AF.surf(zEnd, Math.PI)[1]);                 // deck
          chan(AF.halfWAt(zCabA), AF.halfWAt(zMid), AF.halfWAt(zEnd));
          if (es.length) {
            const e = es.reduce((s, v) => s + v, 0) / es.length;
            let best = null, bd = 1e9;
            for (const k in GEN_SHAPES) {
              const d = Math.abs(GEN_SHAPES[k].taper - e);
              if (d < bd) { bd = d; best = k; }
            }
            if (best) M.shape = best;
          }
          // G54.1: the three-family exponent was too coarse for a real
          // boom (user: "adjust the height of every section of the
          // boom") — so EVERY section is measured: nine rows over the
          // same t-domain the lattice interpolates (boxRear..tailArm ↔
          // pax pillar..tail post), width + floor + deck each, in the
          // keel datum. The shape family stays measured as the
          // fallback for saves that predate the profile.
          const NP = 9, prof = [];
          for (let i = 0; i < NP; i++) {
            const t = i / (NP - 1);
            const z = zCabA + (zEnd - zCabA) * t;
            prof.push({ t: +t.toFixed(4),
              w: AF.halfWAt(z),
              yb: AF.surf(z, 0)[1] - yD,
              yt: AF.surf(z, Math.PI)[1] - yD });
          }
          M.profile = prof;
        }
        // THE TAIL SURFACES — MEASURED, NOT INFERRED (G54.3; rewritten at
        // TAIL CHANTIER 2 P1, 2026-09-07). The fin and stab LAYERS measure
        // their own drawn sheets (CAGE_FIN.measure / CAGE_STAB.measure —
        // finMeasure in _fin_gen.js: areas by part and material, mean
        // chords, the declared hinge). This block reads them BY IDENTITY —
        // the layer exists and measured — not by a fuselage coordinate: the
        // old gate (`zPost != null`) skipped the whole tail on a ROD boom
        // and on a mirrored pod (no tail rings), so the user's own
        // ultralight flew a tail the rule invented from its wing, whatever
        // was drawn (TAIL-PHYSICS-AUDIT D4). And until this the AREAS were
        // never written at all: "areas follow span × chord" was a comment
        // from G54.3 that G115's `put` undid in silence — eleven times the
        // drawn area reached the same flown Sh (D1).
        //   Sh  GROSS: both panels + the carry-through 2·rootX·chordRoot
        //       (the fuselage carries lift across the root; Vh is a gross-
        //       area coefficient; the wing's Sw is gross)
        //   Sv  the fin proper + its rudder + the keel tab, the DORSAL
        //       excluded (a stall-delay device; measured apart, dorsalArea)
        //   Svt a V's two panels, uncanted
        //   hChord / vChord   MEAN chords, area over span — the rule's own
        //       definition; the bounding box swallowed the dorsal and the
        //       elevator notch
        //   elevChord / rudChord   the cut's area fraction — the honest
        //       input to a single-tau flap model (D3)
        // The bounding box (tailSurfBounds) keeps what it is good at: the
        // tip-to-tip span, the stations, the stab's height, the fin's apex.
        // vHeight and stabH still invert the lattice's placement formulas
        // (stabY = tailY + stabH·(finTop − tailY); finTop = tailTop +
        // 0.82·vHeight) and need the tail rings' datum — on a rod they stay
        // the rule's (derived from the MEASURED Sv at the rule's aspect
        // ratio) and the note says so.
        const FNm = window.CAGE_FIN, SBm = window.CAGE_STAB;
        const stOnP = Math.round(P.stOn === undefined ? 1 : P.stOn);
        // (G3800: under the inverted V on twin booms the fin layer stands down - the panels are the tail)
        const finOnJ = +P.finOn && !(+P.boomTwin && Math.round(+P.stMount || 0) === 4);
        const finM = (finOnJ && FNm && FNm.measure) ? FNm.measure : null;
        const stabM = (stOnP && SBm && SBm.measure) ? SBm.measure : null;
        if (finOnJ && !finM)
          ERRS.push('tail: the fin is drawn but not measured — the rule\'s fin flies');
        if (stOnP && !stabM)
          ERRS.push('tail: the stabiliser is drawn but not measured — the rule\'s tailplane flies');
        // THE CLAMPS SPEAK, on the drawing too (P3, ruling (b)): a corner
        // slider that stopped short names itself (buildFin2's clamped list)
        if (FNm && FNm.clamped && FNm.clamped.length)
          NOTES.push('fin: the drawing stopped a slider short — ' + FNm.clamped.join(', '));
        if (stabM && SBm.clamped && SBm.clamped.length)
          NOTES.push('stab: the drawing stopped a slider short — ' + SBm.clamped.join(', '));
        const tailDatum = (zPost != null || M.rodTailDatum) &&
          typeof M.tailTop === 'number' && typeof M.tailBot === 'number';
        if (fwOk && (finM || stabM)) {
          M.tailJoined = true;            // SPEC-FIXPOINT: the join owns tail.type
          const zAftB = zCabA != null ? zCabA - 0.8
                      : zPost != null ? zPost + 1.5 : AF.z0 + 2.0;
          const TB = tailSurfBounds(zAftB, M.tailW || 0.2,
                                    tailDatum ? M.tailTop : 0, yD);
          const sB = TB && TB.stab, fB = TB && TB.fin;
          const tailYm = tailDatum ? M.tailBot + 0.55 * (M.tailTop - M.tailBot) : null;
          if (sB && (sB.x1 - sB.x0) > 0.5) {
            M.hSpan = 2 * Math.max(Math.abs(sB.x0), Math.abs(sB.x1));
            M.hX = zFw - (sB.z0 + sB.z1) / 2;
            M.stabY = (sB.y0 + sB.y1) / 2 - yD;
          }
          const SBv = SBm, TBj = window.CAGE_BOOMS;
          // (G3800: the inverted V on twin booms - the stab layer's mount 4 - is measured as a V's panels: its area,
          // its cant; filed as its own keys below, the twin's ivAngle / ivGap / ivS)
          const isIV = !!(SBv && SBv.mount === 4 && TBj);
          const isV = !!(SBv && Math.abs(SBv.cant) >= 20) || isIV;   // (LAZAIR: a downward V is a V)
          // T2.3 (140): the stab's incidence, as drawn (degrees, LE up +)
          if (SBv && typeof SBv.inc === 'number' && isFinite(SBv.inc)) M.hInc = SBv.inc;
          // THE AREAS AND THE CONTROL FRACTIONS, off the sheets
          // THE TAPER (P4): tip chord over root chord, read as the 75 %
          // slice over the 25 % — the trapezoid the frame's truss stands on
          // (a rounded planform has no single taper; this is its straight fit)
          // (FIN-TAPER, 10 Nov: the 75 %/25 % chord RATIO is not the tip/root taper - a straight planform through those
          // two chords has root c25 + (c25 - c75)/2 and tip c75 - (c25 - c75)/2, so tip/root = (3r - 1)/(3 - r).
          // The ratio flew the Petrel's 0.23 fin as 0.53: a parallel box leaning aft, its swept root missing)
          // (REAL-CANON, A0 13 Nov: LATENT - only a card with the row tailDrawn on (the Super Petrel V4.2's) reads the
          // tail this way; every other card keeps the ratio, so no validated plane's tail moves until the user rules)
          const lamOf = r => Math.max(0.05, Math.min(1, +P.tailDrawn ? (3 * r - 1) / (3 - r) : r));
          const taperOf = m => {
            const a = m.chordAt(0.25 * m.span), b = m.chordAt(0.75 * m.span);
            return a > 1e-6 ? lamOf(b / a) : 1;
          };
          // THE FIN'S TAPER IS ITS PLANFORM ABOVE THE DECK (NEW-PLANE, the user 3 Nov: "make the join measure the fin
          // above the deck"). The drawn sheet runs down the tail post to the keel, so its 25 % slice sat at the tail
          // cone, where fin and rudder span the whole cone: every fin in the shed read 0.15-0.22 (the user's validated
          // Cub 0.217, every FIN_ARCH preset; even a tip 1.5x its root read 0.34) and flew the envelope's 0.35 clamp,
          // whatever was drawn. The flown fin is what stands in the air: its span starts at the highest point of the
          // boom's top line under the sheet's chord (the fin layer's own `deck`, the line its root is projected onto),
          // and the taper is the 75 % slice over the 25 % of THAT span. No deck (a tube-less sketch) or a sheet wholly
          // under it: the whole sheet, as before.
          const finTaperAbove = (m, F) => {
            const D = F && F.deck;
            if (!m || !D || typeof D.top !== 'function' || !(m.FS > 0) || !(m.span > 0)) return taperOf(m);
            const FS = m.FS, zA = m.z0 / FS, zB = m.z1 / FS;
            let yDeck = -Infinity;
            for (let i = 0; i <= 16; i++) {
              const z = zA + (zB - zA) * i / 16;
              let y = NaN; try { y = +D.top(z); } catch (e) { y = NaN; }
              if (isFinite(y)) yDeck = Math.max(yDeck, y);
            }
            const t0 = (yDeck - m.y0 / FS) * FS;              // metres from the sheet's foot to the deck
            const above = m.span - t0;
            if (!isFinite(t0) || t0 <= 0 || above < 0.25 * m.span) return taperOf(m);
            const a = m.chordAt(t0 + 0.25 * above), b = m.chordAt(t0 + 0.75 * above);
            return a > 1e-6 ? lamOf(b / a) : taperOf(m);
          };
          if (stabM && stabM.areaTail > 0) {
            if (isV) M.Svt = 2 * stabM.areaTail;
            else M.Sh = 2 * stabM.areaTail + 2 * stabM.rootX * stabM.chordRoot;
            M.hTaper = taperOf(stabM);
            if (stabM.ctlFrac > 0) M.elevChord = stabM.ctlFrac;
            else NOTES.push('tail: the stabiliser is drawn UNCUT — no elevator is drawn, the default elevator chord flies');
          }
          if (finM && finM.areaTail > 0 && !isV) {
            M.Sv = (TBj ? 2 : 1) * finM.areaTail;      // two fins on twin booms
            // G268 (the user's ruling): the VENTRAL fins count as fin area —
            // the swept plate under each boom tail, root chord x 0.675 (a
            // 0.35 taper) x height, cage units squared into metres
            // G451: the seaplane's single ventral under a conventional tail
            // counts too (a trapezoid: root chord, tip chord x tip, height)
            if (+P.finVentralOn && (TBj || +P.gearFloats)) {
              const FSv = (window.CAGE2 && window.CAGE2.CAGE_UNIT || 1) * (+P.planeScale || 1);
              const hV = Math.max(0.05, +P.finVentralH || 0.4), cV = Math.max(0.1, +P.finVentralC || 0.6);
              const tip = Math.max(0.05, Math.min(1, +P.finVentralTip || 0.35));
              // (FLOATS-CLASSIC: the vintage lobe under a single fin is 0.841 c h - _cage_fin.js's outline integrated)
              const lobeV = !TBj && Math.round(+P.finVentralShape || 0) === 1;
              M.Sv += (TBj ? 2 : 1) * (lobeV ? 0.841 : 0.5 * (1 + tip)) * cV * hV * FSv * FSv;
            }
            M.dorsalArea = finM.areaDorsal;
            M.vTaper = finTaperAbove(finM, FNm);
            if (finM.ctlFrac > 0) M.rudChord = finM.ctlFrac;
            else NOTES.push('tail: the fin is drawn UNCUT — no rudder is drawn, the default rudder chord flies');
          }
          // THE V-TAIL (2026-09-04): the stab layer says it is canted, so
          // the whole layer is the tail — horizontal projection as hSpan,
          // its station and root height; the cant is the type. No fin is
          // read (a V has none; a fin left switched on would be a
          // three-surface tail the frame does not build).
          if (TBj) {
            // TWIN BOOMS (2026-09-04): the fin layer is TWO fins on the boom
            // tails, the stab layer the panel between them — both measured
            // whole; vHeight above the boom's line, hSpan the panel's own
            const fb2 = layerBounds('cageLayer:fin'), sb2 = layerBounds('cageLayer:stab');
            M.boomX = TBj.x; M.boomLen = TBj.len; M.boomR = TBj.r0;
            // G266: THE WHOLE DRAWN TUBE — where the wing layer rooted it
            // (spec x), its taper and its oval — so the frame's truss stands
            // inside exactly the tube that is drawn (61_gen_frame's
            // twin-boom block; the height is the frame's own trailing-edge
            // line, which is where the wing layer draws the tube). Cut 1
            // published the radius and the length alone, and the frame
            // guessed the rest: its root 0.1 m aft of the rear spar.
            M.boomX0 = zFw - TBj.zRoot;
            M.boomTaper = TBj.r0 > 0 ? TBj.r1 / TBj.r0 : 0.7;
            M.boomIncl = (TBj.incl || 0) * 180 / Math.PI;           // G267.1, deg, tail up
            M.boomDy = TBj.dy || 0;                                    // G271: metres over the TE line
            M.boomTip = zFw - TBj.zTip;                               // the body's aft end, spec x
            // G267: the loft's own aspect — height over width, the mean of
            // the two ends (the frame's prism is one aspect end to end)
            M.boomOval = (TBj.hF > 0 && TBj.wF > 0)
              ? 0.5 * (TBj.hF / TBj.wF + (TBj.hA > 0 && TBj.wA > 0 ? TBj.hA / TBj.wA : TBj.hF / TBj.wF))
              : (TBj.lofted ? 1.5 : 1);
            if (sb2 && (sb2.x1 - sb2.x0) > 0.5) {
              M.hSpan = 2 * Math.max(Math.abs(sb2.x0), Math.abs(sb2.x1));
              M.hX = zFw - (sb2.z0 + sb2.z1) / 2;
              M.stabY = (sb2.y0 + sb2.y1) / 2 - yD;
            }
            if (isIV) {
              // G3800: THE INVERTED V - its cant, its tip gap, both panels' true area (the V's Svt, measured)
              M.ivAngle = SBv.cant; M.ivGap = SBv.measure && SBv.measure.ivGap;
              M.ivDir = SBv.measure && SBv.measure.ivDir; M.ivReach = SBv.measure && SBv.measure.ivReach;   // G3801
              if (M.Svt > 0) { M.ivS = M.Svt; delete M.Svt; }
            } else if (fb2 && (fb2.y1 - fb2.y0) > 0.3) {
              // the oval's own crown at the stab station (the frame puts
              // the apex vHeight·0.82 above exactly that; the round tube's
              // top under-read a lofted boom by half its radius)
              const zAt = typeof M.hX === 'number' ? zFw - M.hX : TBj.zTip;
              const boomTop = (TBj.yTop ? TBj.yTop(zAt) : TBj.y + TBj.r1) - yD;
              M.vHeight = Math.max(0.2, (fb2.y1 - yD - boomTop) / 0.82);
              M.vX = zFw - (fb2.z0 + fb2.z1) / 2;
              M.vSweep = 0;
            }
          } else if (isV) {
            const vb = layerBounds('cageLayer:stab');
            if (vb && (vb.x1 - vb.x0) > 0.5) {
              M.tailCant = SBv.cant;
              M.hSpan = 2 * Math.max(Math.abs(vb.x0), Math.abs(vb.x1));
              M.hX = zFw - (vb.z0 + vb.z1) / 2;
              M.stabY = vb.y0 - yD;
              // LAZAIR: a V hung down roots at the TOP of its drawing (the deck, or under a rod's belly) - the frame
              // hangs its panels from there (tail.vRootY, keel datum)
              if (SBv.cant < 0) M.vRootY = vb.y1 - yD;
            }
          } else if (fB && (fB.y1 - fB.y0) > 0.3 && tailDatum) {
            const finTop = fB.y1 - yD;
            M.vHeight = (finTop - M.tailTop) / 0.82;
            // the apex lands ON the fin's top vertex: with vSweep 0 the
            // lattice puts FIN at (vX, finTop), so vX = the top point's
            // own station (user: "the top point of the fin"). The sweep
            // is BAKED into where that point is — so vSweep must be 0 or
            // the lattice leans the apex aft a second time.
            M.vX = zFw - fB.topZ;
            M.vSweep = 0;
            // G2640 (DESIGN-TRUST): ...but the STRIPS stand on that line too,
            // and a SWEPT fin is not vertical under its top point. The
            // lattice lays the fin's sections at vX + tan(vSweep)·dy +
            // (spar - 0.5)·chord, dy up from the tail top — its MID-CHORD
            // line, raked. Measured with the geometry-parity row: the Jodel's
            // swept fin flew 0.33-0.50 m aft of the one drawn, the mosquito's
            // lower half 0.31 m. So the line is measured where it is drawn:
            // the fin sheet cut at 30 % and 80 % of its height (above any
            // dorsal, below the tip's bow), the mid-chord of each cut, the
            // line through them carried down to the tail top (vX) with its
            // rake (vSweep). A straight unswept fin reads the old answer;
            // the apex then sits on the mid-chord line at the top, not on
            // the drawn top vertex (a rounded tip's vertex is not where the
            // fin's lift is).
            {
              const yAt = u => yD + M.tailTop + u * (finTop - M.tailTop);
              const xB = Math.max(0.32, (M.tailW || 0.2) + 0.08);
              const ca = layerCutY('cageLayer:fin', yAt(0.30), xB);
              const cb = layerCutY('cageLayer:fin', yAt(0.80), xB);
              const dy = 0.5 * (finTop - M.tailTop);
              // G2640 (the KEEL row): WHERE THE DRAWN FIN ROOTS. The truss
              // stood on the tail post's top; a fin drawn rooting BELOW it (a
              // turtledeck's fin on its narrow boom: 0.15 m on the Cub's) had
              // its area spread over too short a height - aspect 0.78 for the
              // drawing's 1.08, chords 30 % wide. The proper sheet's own span
              // (keel tab excluded) says where its root is: the drop below the
              // post's top, within the tail's own depth; 0 where the sheet
              // roots on or above the post (every build before this).
              M.vRootDrop = finM && finM.span > 0
                ? Math.max(0, Math.min(M.tailTop - M.tailBot, M.tailTop - (finTop - finM.span))) : 0;
              if (ca && cb && dy > 0.05) {
                const ma = zFw - 0.5 * (ca.z0 + ca.z1), mb = zFw - 0.5 * (cb.z0 + cb.z1);
                const rake = (mb - ma) / dy;
                if (isFinite(rake) && Math.abs(rake) < 1.5) {
                  // the line carried down to the truss's root (the drop below the post's top)
                  M.vX = ma - rake * (0.30 * (finTop - M.tailTop) + M.vRootDrop);
                  M.vSweep = Math.atan(rake) * 180 / Math.PI;
                }
              }
              // FIN-KEEL (21 Dec, the user: "apply the tail fix straight away, confirm OK on jodel, cub cessna"): THE
              // KEEL TAB FLIES WHERE IT IS DRAWN. Sv counts it (areaTail, ruling (l)) but the frame spread all of Sv
              // over the proper fin's truss, ABOVE the post, where the tab hangs UNDER it (aft of the post, down the
              // tail's depth). The layer measures the tab (finMeasure keel: centroid and extent, x FS = the cage's
              // own frame); here it is said in the fin's terms: S its area, dy its quarter-chord point under the
              // post's top, dx that point aft of the truss root's mid-chord (vX), c its chord. Sv stays as it is
              // (Vv, the design checks, the masses do not move); the frame flies Sv - S on the truss and S here
              if (finM && finM.keel && finM.areaKeel > 0 && M.vX > 0 && !TBj) {
                const K = finM.keel, cK = Math.max(0, K.z1 - K.z0);
                const xK = zFw - (K.z1 - 0.25 * cK), yK = K.yc - yD;
                M.keel = { S: Math.round(finM.areaKeel * 1e5) / 1e5,
                           dy: Math.round(Math.max(0, Math.min(M.tailTop - M.tailBot, M.tailTop - yK)) * 1e4) / 1e4,
                           dx: Math.round((xK - M.vX) * 1e4) / 1e4, c: Math.round(cK * 1e4) / 1e4 };
              }
            }
            if (typeof M.stabY === 'number' && finTop > tailYm + 0.1)
              M.stabH = Math.max(-0.5, Math.min(1,             // G2640: below the cone's mid too
                (M.stabY - tailYm) / (finTop - tailYm)));
          } else if (fB && !tailDatum) {
            NOTES.push('tail: no tail rings (a rod boom or a pod) — the fin\'s area is the drawn one, its height and the tailplane\'s seat are the rule\'s');
          }
          // MEAN CHORDS — area over span
          if (M.Sh > 0 && M.hSpan > 0) M.hChord = M.Sh / M.hSpan;
          if (M.Svt > 0 && M.hSpan > 0 && Math.abs(M.tailCant) >= 20)
            M.hChord = M.Svt / (M.hSpan / Math.cos(M.tailCant * Math.PI / 180));
          if (M.Sv > 0 && M.vHeight > 0) M.vChord = (TBj ? M.Sv / 2 : M.Sv) / M.vHeight;
          // THE CLAMPS SPEAK (P1, the G206.3 lesson): a measured value the
          // flown envelope cuts is said, never cut in silence. The envelope
          // is the spec's own (genTailEnv, one home: clampSpec cuts by it).
          ERRS.push(...cageTailCuts(P, M, typeof genTailEnv === 'function' ? { genTailEnv, GEN_WING_ENVELOPE } : null));
        }
      }
    }
    ERRS.push(...cageCabinCuts(M, typeof genFieldClamp === 'function' ? { genFieldClamp } : null));   // (CABIN-1)
    // CREW, PASSENGERS AND HOW MANY SEATS THERE ARE (2026-08-31). The cage
    // has always had PAX BAYS (`paxCount`, 0-4) and the join has always
    // thrown all but the first of them away: `seating` could only ever come
    // out `single` or a two-seater, so an aeroplane you had built four bays
    // into flew as a two-seater and weighed like one.
    //
    // The bays are the capacity now. The LOADING is still what the cage
    // shows: the pilot always, the second occupant when drawn, and the
    // rest of the seats empty — `cabin.pax` is a loading number and an
    // aeroplane is not flown full because it could be.
    //
    // G180 (the user: "every passenger bay should be able to hold as many
    // seats as the cabin ... for each section, we can decide whether
    // passengers are seated"): the crew layer draws a row as wide as the
    // cockpit's in every bay and marks each seat filled or not from the
    // section rows (`cabOcc`, `paxOcc<n>`). The join reads CAPACITY, the
    // OCCUPANCY and both loading numbers off that ONE seat list — the same
    // list seatsX came from, in the same order — so what is drawn is what
    // weighs, seat for seat. `seating` keeps naming the FAMILY (it still
    // sizes a cabin the join did not measure); `cabin.seats` carries the
    // count, which the table can no longer express (ten seats in a four-bay
    // side-by-side). Without the crew layer in the page the same numbers
    // are derived from the rows, so a build with the layer off still loads.
    const bays = Math.max(0, Math.round(+P.paxCount || 0));
    const abreast = Math.round(P.seatLayout) === 1;
    // T2.3 (132): the bays' own abreast when the row says so
    const paxAb0 = Math.round(+P.paxAbreast || 0);
    const perRow = abreast ? 2 : 1;
    // (G3573: 4-7 an aisle's two blocks - 2 + 1, 2 + 2, 3 + 2, 3 + 3 - and `paxRows` rows of them; the crew layer's own
    // count, which also drops a row past the bay's front ring, is the one the drawn path below reads)
    const perAb = paxAb0 >= 4 && paxAb0 <= 7 ? [3, 4, 5, 6][paxAb0 - 4] : paxAb0 >= 1 && paxAb0 <= 3 ? paxAb0 : perRow;
    const perBay = perAb * Math.max(1, Math.round(+P.paxRows || 1));
    M.seating = bays >= 3 ? (abreast ? 'side4' : 'tandem4')
             : bays >= 1 ? (abreast ? 'side2' : 'tandem2')
             : 'single';
    const CRW = window.CAGE_CREW;
    const drawn = CRW && Array.isArray(CRW.seatsAt) && CRW.seatsAt.length
               && CRW.seatsAt.every(s => typeof s.filled === 'boolean')
      ? CRW.seatsAt : null;
    if (drawn) {
      M.seats = drawn.length;
      M.occupied = drawn.map(s => s.filled ? 1 : 0);
      // (G3515: a rear pilot sits in bay 1 and is still the pilot)
      M.pilots = drawn.filter(s => (s.pilot || !s.section) && s.filled).length;
      M.pax = drawn.filter(s => !s.pilot && s.section && s.filled).length;
    } else {
      M.seats = perRow + perBay * bays;
      const occ = [1];
      if (abreast) occ.push(+P.cabOcc ? 1 : 0);
      for (let n = 1; n <= bays; n++) {
        const k = Math.min(perBay, Math.max(0, Math.round(+P['paxOcc' + n] || 0)));
        for (let j = 0; j < perBay; j++) occ.push(j < k ? 1 : 0);
      }
      M.occupied = occ;
      M.pilots = occ.slice(0, perRow).reduce((a, b) => a + b, 0);
      M.pax = occ.slice(perRow).reduce((a, b) => a + b, 0);
    }
    if (window.CAGE2 && window.CAGE2.cageToSpec)
      try { M.cage = window.CAGE2.cageToSpec(P); }
      catch (e) { ERRS.push('the shape could not be written to the build: '
                            + e.message); }
    // ...AND THE FINISH RIDES WITH THE SHAPE (G105). Same shape of statement,
    // one line below it, because it is the same kind of thing: the editor's
    // complete answer to a question about THIS aeroplane, written as
    // deviations. Null is a legitimate answer — the factory finish — so it is
    // written rather than skipped, and garage.js's merge replaces this key
    // whole instead of merging it, or an override could never be taken off.
    if (window.CAGE_UI && window.CAGE_UI.finishToSpec)
      try { M.finish = window.CAGE_UI.finishToSpec(); }
      catch (e) { ERRS.push('the finish could not be written to the build: '
                            + e.message); }
    // ...AND THE TANKS (G99), through the same door and for the same reason:
    // the editor's complete answer about where this aeroplane's energy sits.
    // The list is written WHOLE - garage.js's merge replaces an array - so a
    // removed tank stays removed.
    if (window.CAGE_ENERGY && window.CAGE_ENERGY.toSpec)
      try { M.energy = window.CAGE_ENERGY.toSpec(); if (P.engOn != null && !+P.engOn) M.energy.vessels = [];   // (ENGINELESS: no tank)
            // WATER TANKS: their own section (undefined until the layer knows the spec's water: then the spec's stays)
            if (window.CAGE_ENERGY.toWater) M.water = window.CAGE_ENERGY.toWater(); }
      catch (e) { ERRS.push('the tanks could not be written to the build: '
                            + e.message); }
    // ...AND THE FIT (the panel arc, session 2), through the same door: the
    // Instruments column's complete answer — tier, list, electrics, radios.
    if (window.CAGE_PANEL && window.CAGE_PANEL.toSpec)
      try { M.systems = window.CAGE_PANEL.toSpec(); }
      catch (e) { ERRS.push('the instruments could not be written to the build: '
                            + e.message); }
    // ...AND THE FURNISHING (G2806), the Furnishing column's answer: the seats' kind and the trim (the trim only
    // when one was chosen - an unset row writes no key, so a save that never opened it keeps its bytes)
    if (window.CAGE_FURNISH && window.CAGE_FURNISH.toSpec)
      try { const o = window.CAGE_FURNISH.toSpec(); if (o) M.outfit = o; }
      catch (e) { ERRS.push('the furnishing could not be written to the build: '
                            + e.message); }
    // G134: the drawn engine, resolved — null when the dials still ARE the
    // applied preset, so the registry row keeps flying under its own name.
    // A throw here is a real report, same rule as the shape and the finish.
    if (typeof window.CAGE_ENG_FACTS === 'function')
      try {
        const ef = window.CAGE_ENG_FACTS(P);
        if (ef) M.engineFacts = ef;
      } catch (e) { ERRS.push('the engine could not be resolved to facts: '
                              + e.message); }
    // SND-ENGINE (G1611): the engine voice's row — cylinders, layout, stroke —
    // off the same dials. Physics-inert; a throw only costs the voice its row
    // (engine_config.js falls back to the registry table), so it is not an ERR.
    if (typeof window.CAGE_ENG_SOUND === 'function')
      try {
        const es = window.CAGE_ENG_SOUND(P);
        if (es) M.engineSound = es;
      } catch (e) { /* the declared fallback table answers */ }
    return M;
  };
  const tables = () => ({
    TIP_KEYS: typeof GEN_TIPS !== 'undefined' ? Object.keys(GEN_TIPS) : [],
    FLAP_KEYS: typeof GEN_FLAPS !== 'undefined' ? Object.keys(GEN_FLAPS) : [],
    // the saved order (ENG_PAGE.presetNames, NEW-SHAPES-1): the custom engine's slot maps to no registry row, as before
    PRESET_NAMES: (window.ENG_PAGE && window.ENG_PAGE.presetNames) ? window.ENG_PAGE.presetNames()
      : (window.ENG_PAGE && window.ENG_PAGE.PRESETS)
      ? Object.keys(window.ENG_PAGE.PRESETS).filter(n => n !== 'bare engine')
      : [],
  });
  // THE VISUAL SNAPSHOT (G46): the aeroplane the game FLIES should be
  // the one you built — so build & fly also freezes the editor's meshes
  // (cage frame) into the MODEL frame (x aft, y up, z left: the mesh-
  // aircraft convention) and calibrates the mount the way the PA-18's
  // is calibrated — main wheels onto the sim's axle nodes. app.js's
  // buildModel consumes window.CAGE_VISUAL through the imported-model
  // path: rigid body-frame pose + makeSkinBinding wing flex. Cage ->
  // model is the pure rotation (x,y,z)m = (-z, y, x)c. v1 declared
  // gaps: the visual is not in the save (a reload flies the generated
  // skin until the next build & fly); control surfaces and the prop do
  // not animate on the visual.
  // THE VIEW IS PUT BACK WHATEVER HAPPENS. Held in the closure rather than in
  // the capture's own locals so the restore can be a `finally`: a capture that
  // threw half way used to leave the builder looking at a NEUTRALISED
  // aeroplane — explode zeroed, section colours forced on, the alphas back to
  // 1 — with nothing on screen to say why their settings had moved.
  let viewWas = null;
  // (TANK-LOOP: the capture's builds change the view, not the design - CAGE_UI.viewOnly keeps the bench and the autosave out)
  const viewBuild = () => (window.CAGE_UI.viewOnly ? window.CAGE_UI.viewOnly(() => window.CAGE_UI.build()) : window.CAGE_UI.build());
  // WS-147 (PERF-LEAD 2 Dec, the user: "the cutaway view re-triggers a full plane calculation that re-initialises the skin
  // view without re-initialising the button"): A CAPTURE ALREADY HOLDING THE VIEW KEEPS IT. snapshotSteps neutralises
  // (the builder's rows into viewWas) and then snapshotAt neutralises again: the second call read the rows already
  // neutral into viewWas, found nothing bent and cleared it - and the restore had nothing to put back. Every sliced
  // snapshot (the bench's checks, the roll-out: app.js syncSnapshotSteps) left `see inside`, explode and the other view
  // rows at their neutral while their boxes kept the builder's ticks (SwiftShader, the DC-3: the box on, VIEW.xray 0,
  // the faded meshes 40 -> 8). The outer capture's memory stands until its own restore
  const viewNeutral = () => {
    if (viewWas) return false;
    viewWas = VIEW_STATE.map(r => r.get());
    let bent = false;
    VIEW_STATE.forEach((r, i) => {
      if (viewWas[i] === null || viewWas[i] === r.to) return;
      r.set(r.to); bent = true;
    });
    if (!bent) { viewWas = null; return false; }
    viewBuild();
    return true;
  };
  // G3715 (COWL-RES): the capture's eye-sheet hold is let go FIRST, so the build below raises no eye sheet for a
  // capture that is over (eyeHold is declared with snapshot, further down)
  let eyeHeld = 0;
  const viewRestore = () => {
    if (eyeHeld) { eyeHeld--; eyeHold(false); }
    if (!viewWas) return;
    const was = viewWas; viewWas = null;    // once, even if this throws
    VIEW_STATE.forEach((r, i) => { if (was[i] !== null) r.set(was[i]); });
    viewBuild();
  };
  // G680: THE VIEW HELD FOR A BATCH (parked.js's captures). The same rows set to the capture's values, WITHOUT a
  // build: the caller's next applySpec builds in them, every snapshot inside finds nothing bent (no build of its
  // own), and viewRelease puts the rows back for the caller's restoring applySpec to build. Its own memory, not
  // viewWas: a snapshot inside the hold clears viewWas on its way in.
  let heldWas = null;
  const viewHold = () => {
    if (heldWas) return false;
    heldWas = VIEW_STATE.map(r => r.get());
    let bent = false;
    VIEW_STATE.forEach((r, i) => { if (heldWas[i] === null || heldWas[i] === r.to) return; r.set(r.to); bent = true; });
    if (!bent) heldWas = null;
    return bent;
  };
  const viewRelease = () => {
    if (!heldWas) return;
    const was = heldWas; heldWas = null;
    VIEW_STATE.forEach((r, i) => { if (was[i] !== null) r.set(was[i]); });
  };

  // THE LIVE CREW'S RECORDS (the loop the snapshot ran inline, G2715: a door of its own) - inv the mount's inverse,
  // cageM the bake's cage -> model map; `only` a filter on the occupant (CREW-SEATS: a job's passengers re-read after a
  // stop, on the flown model's own map, without a snapshot)
  function livePeople(inv, cageM, only) {
    const people = [];
    try {
      const LIVE = ((window.CAGE_CREW && window.CAGE_CREW.live) || []).filter(o => !only || only(o));
      const MC = new THREE.Matrix4().set(...cageM).multiply(inv);
      const A4 = new THREE.Matrix4(), G4 = new THREE.Matrix4(),
            pa = new THREE.Vector3(), pg = new THREE.Vector3(),
            qa = new THREE.Quaternion(), sa = new THREE.Vector3();
      for (const occ of LIVE) {
        const L = occ.live;
        // G2715 (CREW-SEATS): a job's passenger flies on its rig's pose even before its body lands (buildPeople fetches it)
        if (!L || !occ.fig || (!occ.char && !L.job)) continue;
        occ.fig.updateWorldMatrix(true, true);
        const figM = new THREE.Matrix4().multiplyMatrices(inv, occ.fig.matrixWorld)
          .toArray();
        const bones = {};
        for (const bn in occ.bones) bones[bn] = occ.bones[bn].quaternion.toArray();
        const jobs = [];
        for (const j of L.jobs) {
          if (!j.ctl || !j.ctlObj || !j.poleFig) continue;
          j.a.updateWorldMatrix(true, false);
          A4.multiplyMatrices(MC, j.a.matrixWorld);
          G4.multiplyMatrices(MC, j.ctlObj.matrixWorld);
          A4.decompose(pa, qa, sa); pg.setFromMatrixPosition(G4);
          jobs.push({ chain: j.chain, label: j.label, ctl: j.ctl,
                      p: [pa.x - pg.x, pa.y - pg.y, pa.z - pg.z],
                      q: qa.toArray(),
                      grip: j.a.userData.grip ? j.a.userData.grip.toArray() : null,
                      poleFig: j.poleFig.toArray(),
                      // G279: where this rig's fist closes, in the hand's frame
                      fixH: j.fixH ? j.fixH.toArray() : null,
                      // G468: where this rig's sole sits, in the anchor's frame
                      fixF: j.fixF ? j.fixF.toArray() : null });
        }
        people.push(Object.assign({ key: L.key, role: L.role, idx: L.idx, s: L.s, palm: L.palm, stickFwd: L.stickFwd || 0,
                      fist: L.fist, anim: L.anim, figM, bones, jobs },
                    L.job ? { job: true } : {},          // G2715: the accepted load's passenger
                    // G2797: each hand's own fist and grip, when the hands are set apart
                    L.fistL != null ? { fistL: L.fistL, fistR: L.fistR,
                                        palmL: L.palmL, palmR: L.palmR } : {}));
      }
    } catch (e) { console.warn('live crew:', e); }
    return people;
  }
  // WHICH OBJECT IS THE AEROPLANE (G216). The bake is in this frame, so the
  // payload's origin IS this object's origin — which makes it the only
  // honest craft root for a box projection, in the editor as in flight.
  // Published so `_cage_ui.js` reads it rather than keeping a second walk
  // that can drift (it passed the ROOM's origin, 2.59 m away).
  const joinMount = () => {
    // (CAR-1: a wingless build - a car - has no wing layer: the gear layer's group sits under the same mount)
    let g = (window.CAGE_WING && window.CAGE_WING.group) || (window.CAGE_GEAR && window.CAGE_GEAR.group);
    while (g && g.parent && !g.parent.isScene &&
           g.parent.parent && !g.parent.parent.isScene) g = g.parent;
    return g;                        // edSitP: the inner (pitch) mount
  };
  // FLY-POSE's switch, read once; SNAP_POSE.n: the instances the last capture put on their dressed pose (window.FLYDIY_SNAP_POSE)
  let FLY_POSE = null;
  const flyPoseOn = () => { if (FLY_POSE == null) { FLY_POSE = true;
    try { if (/[?&]flypose=0(&|$)/.test(location.search || '')) FLY_POSE = false; } catch (e) {}
    try { if (window.sessionStorage && window.sessionStorage.getItem('flydiy.flypose') === '0') FLY_POSE = false; } catch (e) {} }
    return FLY_POSE; };
  const SNAP_POSE = { n: 0, on: () => flyPoseOn() };
  if (typeof window !== 'undefined') window.FLYDIY_SNAP_POSE = SNAP_POSE;
  const snapshotAt = spec => {
    const mount = joinMount();
    if (!mount) return null;
    // R5 (2a): a release's detail layers still waiting for their own tasks are built now - the snapshot is the whole aeroplane
    // (DRAGPAUSE: first a held drag's owed build and a release waiting for its frame - CAGE_UI.settle; then CAGE_UI.sliceFlush as
    // before, through the public door: GATE FLYPOSE's harness parks the beacon's rotor on it, and a flush with nothing left is free)
    try { const U = window.CAGE_UI; if (U && typeof U.settle === 'function') U.settle(); if (U && typeof U.sliceFlush === 'function') U.sliceFlush(); } catch (e) {}
    // FLY-POSE (23 Dec 2026): the crew in its dressed pose, not the idle clip's moment (_cage_char.js restPose says why).
    // OFF: ?flypose=0 or sessionStorage 'flydiy.flypose' = '0'. GATE FLYPOSE
    try { const C = window.CAGE_CHAR; if (C && typeof C.restPose === 'function' && flyPoseOn()) SNAP_POSE.n = C.restPose(); } catch (e) {}
    // calibration: rest-lattice main axles vs cage mains. The sim's body
    // frame is CG-RELATIVE (makeSkinBinding subtracts defCG; the pose
    // adds cg back), so the lattice axle must be taken RELATIVE TO THE
    // REST CG — the raw-frame first cut floated the aeroplane a CG's
    // height above the runway (G47, user: "does not touch the ground").
    let off = [0, 0], beta = 0;
    let BK = [1, 0, 0, 1], BN = [1, 0, 0, 1];      // G337: the pose's inverse (identity when no frame)
    try {
      const RS = resolveSpec(JSON.parse(JSON.stringify(spec)));
      const fr = genFrame(RS.spec);
      const cg0 = fr.cg0;
      const mains = fr.refs.mains.map(i => fr.nodes[i].p);
      // WS-535 (Deform 22 Dec): THE MEAN OF HOWEVER MANY MAINS THE FRAME HAS. A monowheel (60_gen_spec gear.mono: the
      // LS4, the Archaeopteryx, every sailplane) has ONE (refs.mains = [i]); reading mains[1] threw here, `off` stayed
      // [0, 0], and the drawn aeroplane sat ~0.5 m (the LS4) to ~2 m (the Archaeopteryx) from its lattice - app.js's
      // wing binding box (cageCfg, built from design - (cg0 + off)) then cut through the drawn chord and the front half
      // of the wing stayed rigid in flight (the user, 22 Dec: "only the half aft part of the wing deforms"). Two mains:
      // the same sum, bit for bit
      const mfx = mains.reduce((s, q) => s + q[0], 0) / mains.length,
            mfy = mains.reduce((s, q) => s + q[1], 0) / mains.length;
      const G2 = window.CAGE_GEAR;
      const cm = G2.contacts.filter(c => c.st && !isSingle(c));
      // G396.2: ON FLOATS THE STEP KEEL IS THE MAINS. The frame's refs.mains
      // are the two step keels and the float layer publishes the drawn
      // step keel (CAGE_FLOAT.zStep / keelY, the cage frame the wheel
      // contacts are in); with no wheel contact this mean was 0/0 = NaN,
      // `off` came out NaN, app.js read it as [0, 0] and the whole drawn
      // aeroplane stood metres from its lattice (the user: "big offset
      // between physical and 3d model", the tail nowhere near the frame's).
      const FLT = window.CAGE_FLOAT;
      const onFloats = !cm.length && FLT && FLT.zStep != null && FLT.keelY != null;
      // HULL-B3: ON A HULL THE STEP'S GUNWALES ARE THE MAINS (the frame's refs.mains, 61_gen_frame.js DL[2]/DR[2]): their
      // mean is the step's station at the gunwale's height, which the hull measurement published in the cage frame (deckY)
      const HUL = window.CAGE_HULL;
      // (A0-BOATHULL: at the GUNWALE, the frame's refs.mains on a hull - not the chine, which floated the drawn boat 0.59 m)
      const onHull = !cm.length && !onFloats && HUL && HUL.zStep != null && HUL.deckY != null;
      const cz = onFloats ? FLT.zStep : onHull ? HUL.zStep : cm.reduce((s, c) => s + c.p[2], 0) / cm.length,
            cy = onFloats ? FLT.keelY : onHull ? HUL.deckY : cm.reduce((s, c) => s + c.p[1], 0) / cm.length;
      // G54.2 THE PITCH CALIBRATION (user: "it's like the plane has
      // rotated... would you get confused with the plane's resting
      // position?" — yes, for three rounds). poseModel maps the visual's
      // local x-axis onto the BODY AXIS (noseFrame→tailMid) — and the
      // measured-high boom INCLINES that axis in the design frame
      // (+3.69° on the default build). A level-captured visual therefore
      // rode tail-HIGH by the inclination: keel diverging aft, the
      // visual tailwheel floating ~15 cm off the ground the frame's TW
      // was touching. NOTE the first cut solved the rotation from the
      // WHEELS and got exactly 0 — the wheels are the two points the
      // measurements already agree on; they cannot see this. The angle
      // is the AXIS'S OWN: rotate the capture by −φ so that when the
      // pose lifts the axis, the visual lands on the frame.
      const meanP = ids => {
        const a = Array.isArray(ids) ? ids : [ids];
        let sx = 0, sy = 0;
        for (const i of a) { sx += fr.nodes[i].p[0]; sy += fr.nodes[i].p[1]; }
        return [sx / a.length, sy / a.length];
      };
      const nF = meanP(fr.refs.noseFrame), tM = meanP(fr.refs.tailMid);
      beta = -Math.atan2(tM[1] - nF[1], tM[0] - nF[0]);
      // G337: the pose's basis in the x-y plane (xA the body axis, yU the
      // up pair — RAW, oblique, exactly as poseModel and defBodyProject
      // take them) and its inverse: what the capture is mapped through
      {
        const uH = meanP(fr.refs.upHi), uL = meanP(fr.refs.upLo);
        const ax = [tM[0] - nF[0], tM[1] - nF[1]], la = Math.hypot(ax[0], ax[1]) || 1e-9;
        const uy = [uH[0] - uL[0], uH[1] - uL[1]], lu = Math.hypot(uy[0], uy[1]) || 1e-9;
        const xA = [ax[0] / la, ax[1] / la], yU = [uy[0] / lu, uy[1] / lu];
        const det = xA[0] * yU[1] - yU[0] * xA[1];
        if (Math.abs(det) > 0.2) {
          BK = [yU[1] / det, -yU[0] / det, -xA[1] / det, xA[0] / det];   // B⁻¹, row-major 2x2
          BN = [xA[0], xA[1], yU[0], yU[1]];                             // Bᵀ, for normals
        }
      }
      const rmx = BK[0] * (-cz) + BK[1] * cy,  // cage mains, through the pose's inverse (G337)
            rmy = BK[2] * (-cz) + BK[3] * cy;
      // G337: THE OFFSET THROUGH THE SAME MAP. poseModel draws a vertex at
      // og + B·(v + off + oRest) with oRest = defBodyProject(cg) — a DOT
      // projection (Bᵀ), while the pose applies B: with an oblique pair the
      // two differ, and (mf − cg0) − rm left a constant translation on every
      // drawn point (the gauge read the same −42 / −47 mm at the mains and
      // at the tail once the shape map was exact). The mains land when
      // off = B⁻¹(mf − og) − Bᵀ(cg0 − og) − rm.
      const og2 = (() => { const ids = fr.refs.origin || fr.refs.noseFrame; return meanP(ids); })();
      const mo = [mfx - og2[0], mfy - og2[1]], co = [cg0[0] - og2[0], cg0[1] - og2[1]];
      off = [BK[0] * mo[0] + BK[1] * mo[1] - (BN[0] * co[0] + BN[1] * co[1]) - rmx,
             BK[2] * mo[0] + BK[3] * mo[1] - (BN[2] * co[0] + BN[3] * co[1]) - rmy];
    } catch (e) { console.warn('cage visual calibration:', e); }
    // G337: every capture map below is BK (positions) / BN (normals) — the
    // cos/sin pair of the rotation is gone
    const mapP = (px, py) => [BK[0] * px + BK[1] * py, BK[2] * px + BK[3] * py];
    const mapN = (qx, qy) => { const x = BN[0] * qx + BN[1] * qy, y = BN[2] * qx + BN[3] * qy; return [x, y]; };
    // THE CAPTURE IS OF THE AEROPLANE, NOT OF HOW YOU WERE LOOKING AT IT
    // (G106). Every display control goes to its neutral and the build is
    // redone once; the restore is the `finally` on the wrapper below, AFTER
    // everything that reads the scene. See VIEW_STATE / VIEW_KEEP at the top
    // of this file for the list, and for what is deliberately left alone.
    viewNeutral();
    // G55 MOVING PARTS: wheels and the prop peel off into their OWN
    // groups before the merge, each with a pivot, so the game can ride
    // them on their axle nodes (suspension = the physics showing
    // through) and spin the prop. Wheels classify geometrically — a
    // mesh whose centre sits within 2.4 R of a gear contact is that
    // wheel's tyre/hub/brake (the leg's centre is up the leg and stays
    // static). The prop cannot be found geometrically (it sits at the
    // cowl face, well BEHIND the cage's own nose tip), so the engine
    // layer NAMES it at the source (edSpinner/edProp — G47.2's rule).
    // ONE PROP PART PER ENGINE (2026-09-04): the engine layer suffixes unit
    // k's spinner/prop names with '#k', and each spins about its own hub
    const PARTS = { wheels: [], others: [], props: [] };
    const TBp = window.CAGE_BOOMS;                 // G267.2: the twin booms, if drawn
    const propPart = k => PARTS.props[k] ||
      (PARTS.props[k] = { kind: 'prop', groups: {}, unit: k, hub: null,
                          hubRaw: null, axis: null });
    const unitOf = nm => { const h = nm.indexOf('#'); return h < 0 ? 0 : (+nm.slice(h + 1) || 0); };
    try {
      const GB = window.CAGE_GEAR || {};
      for (const c of GB.contacts || [])
        PARTS.wheels.push({
          // (MONOWHEEL: the mains row on the centreline is the one main, 'mainsR' - the gear layer's kind R, the flown
          // wheel the app hangs on refs.mains[0] - never the third wheel)
          kind: c.st.x <= 0.01 && c.st.single !== false ? 'tw' : (c.p[0] > 0 ? 'mainsL' : 'mainsR'),
          R: c.R, cx: c.p[0], cy2: c.p[1], cz2: c.p[2], groups: {} });
      // G58.3: the legs stretch-follow their axle (suspension visually
      // compresses); the castor fork yaws for ground manoeuvring
      // WILGA-GEAR: A TRAILING-LINK LEG IS FOUR RIGID PARTS, NOT A STRETCH - the fixed leg, the arm, the strut's cylinder
      // and its rod, each carried by three of its physics nodes (app.js lever rigs: the axle, the pivot's ends, the
      // strut's eyes), so the drawn leg follows the physics leg at every compression - and leaves with it when it breaks
      const LVp = GB.lever || [];
      for (const lv of LVp) for (const [nm, role, at] of [['edLeg', 'leg', lv.piv], ['edLvArm', 'arm', lv.piv], ['edLvCyl', 'cyl', lv.top], ['edLvRod', 'rod', lv.horn]])
        PARTS.others.push({ src: nm + lv.kind, kind: 'lever', lever: { role, axle: lv.axle }, axleC: at, groups: {} });
      // PC6-OLEO: a FIXED leg (the PC-6 oleo's cylinder, clamps and truss) is no part: its meshes stay the airframe's -
      // a stretch toward the wheel node dragged the clamps and the truss with the stroke (the user's in-game render)
      for (const u of (GB.units && GB.units.legs) || [])
        if (!LVp.some(lv => lv.kind === u.kind) && !u.fixed)
        PARTS.others.push({ src: 'edLeg' + u.kind,
          kind: 'leg' + (u.kind === 'T' ? 'T' : u.kind),
          stretch: true, axleC: u.moving || u.axle, rootC: u.root || null,
          ...(u.members ? { legMembersC: u.members } : {}),   // WS-111 (not membersC: the struts' {pin, tip} lines)
          groups: {} });
      // RETRACT GM3: THE MECHANISM'S PARTS (a brace's links, an actuator's body and rod) - each its own rigid part,
      // pivoted on its rest base point; the flight poses it with the core's gearMechPose (the snapshot's gearMech)
      for (const mp of ((GB.mech && GB.mech.parts) || []))
        if (mp.name.lastIndexOf('edMech', 0) === 0 && mp.o0)          // (G6: the doors too - rigid on a unit, or hinged)
          PARTS.others.push({ src: mp.name, kind: 'gearMech', mechName: mp.name, axleC: mp.o0, groups: {} });
      // G59 CONTROL SURFACES. Each named surface becomes its own part
      // with a HINGE derived from its own geometry: the hinge line is
      // the surface's FORWARD edge (x is aft in the model frame, so its
      // minimum x), and the axis is the direction that edge runs —
      // SPANWISE (z) for ailerons/flaps/elevators, VERTICAL (y) for the
      // rudder. Sign and drive per surface, ailerons antisymmetric.
      // G185: the second plane's four surfaces ride the same way; their
      // names carry a '2', which the drive map strips below
      for (const nm of ['ailR', 'ailL', 'flapR', 'flapL', 'rud', 'rud2',
                        'elevR', 'elevL', 'ailR2', 'ailL2', 'flapR2', 'flapL2', 'brkR', 'brkL'])   // (AIRBRAKES: the plates)
        PARTS.others.push({ src: 'edSurf_' + nm, kind: 'surf_' + nm,
          surf: nm, groups: {} });
      // G239: THE CONTROL LINKS. A pushrod or a cable has one end on the
      // airframe and one on a control surface's horn, so it is neither a
      // fixed part nor a moving one: it is a two-end MEMBER, the contract
      // G179.2 built for the lift struts, with the surface that carries its
      // far end named on it. The hinge layer publishes what it drew.
      for (const L of ((window.CAGE_HINGE && window.CAGE_HINGE.links) || []))
        PARTS.others.push({ src: 'edLink_' + L.key, kind: 'ctlLink',
          link: L, stretch: true, axleC: L.tip, groups: {} });
      // G240: THE CONTROLS IN THE COCKPIT. The crew layer names each moving
      // group and says what drives it; its pivot and axes are read off the
      // object's own world matrix below, because they were authored deep in
      // the crew's own frame (a station shift inside a seat inside the layer)
      // and re-deriving that chain here would be a second description of it.
      for (const m of ((window.CAGE_CREW && window.CAGE_CREW.moving) || []))
        PARTS.others.push({ src: m.name, kind: 'ctlMove', ctl: m, groups: {} });
      // THE PANEL'S HANDS, DRUMS, SWITCHES AND KEY (the panel arc, session
      // 4): the same contract as the cockpit controls — a named group with
      // a pivot and axes read off its own world matrix below — plus the LAW
      // the hand turns by, baked here as a table so the flight never needs
      // _panel_gen loaded: app.js interpolates `stops` (reading → degrees)
      // and the two turning laws (a periodic hand, the attitude ball)
      for (const m of ((window.CAGE_PANEL && window.CAGE_PANEL.moving) || []))
        PARTS.others.push({ src: m.name, kind: 'gauge', ctl: m, groups: {} });
      // H2 (G389): THE FLOATS ARE PARTS. Each hull rides the four physics
      // nodes its panels ride (the tetra: step keel, bow keel, the step's
      // deck edges) by barycentrics — exact under the float's rigid motion,
      // through the same projection the legs' rests use; the struts are
      // two-end members on the G179.2 contract
      {
        const CF = window.CAGE_FLOAT;
        if (CF && CF.tetraC) {
          for (const sd of ['L', 'R']) {
            PARTS.others.push({ src: 'edFloat' + sd, kind: 'float' + sd,
              stretch: true, tetraC: CF.tetraC[sd], groups: {} });
            // G451: THE WATER RUDDER BLADE rides the same four nodes and
            // carries its pivots (the post it steers about, the arms' pivot
            // it retracts about), cage frame here, model frame on the way out
            if (CF.rud && CF.rud[sd])
              PARTS.others.push({ src: 'edFloatRud' + sd, kind: 'floatRud' + sd,
                stretch: true, tetraC: CF.tetraC[sd], rudC: CF.rud[sd], groups: {} });
          }
          PARTS.others.push({ src: 'edFloatStruts', kind: 'floatStrut',
            stretch: true, groups: {} });
        }
      }
      // SKIS: EACH SKI IS A RIGID PART ON ITS AXLE NODE (app.js ski rigs): it rides the node as the wheel does and is
      // turned about its axle by the solver's ski pitch (sim.out.skiPitch); a wheel-ski also slides by out.skiDy, the
      // tail / nose ski rides inside the castor (it yaws with its wheel)
      for (const su of (GB.skis || [])) {
        PARTS.others.push({ src: 'edSki' + su.kind, kind: 'ski' + su.kind, axleC: su.axle, fit: su.fittings, groups: {} });
        // its rigging runs: a line from the airframe's fitting (pin) to the ski's lug (tip) - the tip rides the ski
        for (const l of (su.links || []))
          PARTS.others.push({ src: l.name, kind: 'skiLink', stretch: true, ski: su.kind, pinC: l.pin, tipC: l.tip, axleC: l.tip, groups: {} });
      }
      // GLIDERS (WS-524): the launch wheel's dolly - rigid with the airframe, hidden once the solver has left it (out.launchWheelOff)
      if (GB.units && GB.units.launchWheel) PARTS.others.push({ src: 'edLaunchWheel', kind: 'launchWheel', groups: {} });
      if (GB.units && GB.units.castor)
        PARTS.others.push({ src: 'edCastorT', kind: 'castorT',
          topC: GB.units.castor.top, axC: GB.units.castor.ax,
          axleC: GB.units.castor.axle, groups: {} });
      // PC6-OLEO: the PC-6 tailwheel's mechanism - the collar (turns), the V's upper arm (turns, swings on the collar's
      // pin), its lower bands (turn, ride the axle, swing about it); the slider is castorT above. Pivots: the collar's
      // top, the pin, the relaxed axle; the swing table and the pin's axis go with them
      if (GB.units && GB.units.castor && GB.units.castor.pc6) {
        const Q = GB.units.castor.pc6, cs = GB.units.castor;
        for (const [src, kind, pv] of [['edCastorTc', 'castorTc', cs.top], ['edCastorTu', 'castorTu', Q.pin], ['edCastorTl', 'castorTl', Q.hub0]])
          PARTS.others.push({ src, kind, pivotC: pv, topC: cs.top, axC: cs.ax, pinAxC: Q.S, tab: Q.tab, groups: {} });
      }
      // G179.2: THE LIFT STRUTS ARE A PART — every vertex a point on a
      // line between the member's own drawn pin (on the fuselage) and tip
      // (on the wing), published by the wing layer on the group it built
      // (userData.strutMembers, read in the traversal below). The old
      // two-end follow keyed on a rig NAME the snapshot only carried when
      // the strut's section survived the material merge — on the user's
      // twin it did not, and the wing-box selector cut the tube in three.
      PARTS.others.push({ src: 'edFit_liftstrut', kind: 'liftstrut',
        stretch: true, groups: {} });
      // G185: the truss — the cabane, the interplane struts and the wires
      // are parts of the same kind: every vertex a point on a line between
      // its member's two drawn ends, each end riding its own physics node
      for (const [src, kind] of [['edFit_cabane', 'cabane'],
                                 ['edFit_interplane', 'interplane'],
                                 ['edFit_wire', 'wire']])
        PARTS.others.push({ src, kind, stretch: true, groups: {} });
      // G267.2: THE BOOM AND THE TAIL SKIN FOLLOW THE FRAME (the user: "do
      // the boom/tail skin, it's important. The rule remains to map per
      // object, not per zone. And the control surfaces keep the same anchor
      // point as their parent"). On twin booms each boom, each fin and the
      // stab is a two-end part on the strut's contract (G179.2 / G185): every
      // vertex a point along ONE member between two drawn ends, each end
      // riding the physics node nearest it — a boom from its root to its
      // tail, a fin from the boom's tail to its own apex, the stab from
      // boom to boom. A rudder and an elevator are still hinged parts; they
      // carry the same member as their parent (`follow`), so the hinge line
      // moves with the fin or the stab it is bolted to.
      if (TBp) {
        const invM = new THREE.Matrix4().copy(mount.matrixWorld).invert();
        const finApex = grp => {              // the fin's top vertex, mount frame
          let best = null; const v = new THREE.Vector3();
          grp.updateMatrixWorld(true);
          grp.traverse(o => {
            if (!o.isMesh || !o.geometry || /Ventral|edSurf/.test(o.name || '')) return;
            if (o.userData && o.userData.edHw) return;       // G307: not the saddles
            const pa = o.geometry.getAttribute('position');
            for (let i = 0; i < pa.count; i++) {
              v.set(pa.getX(i), pa.getY(i), pa.getZ(i)).applyMatrix4(o.matrixWorld).applyMatrix4(invM);
              if (!best || v.y > best[1]) best = [v.x, v.y, v.z];
            }
          });
          return best;
        };
        const finGrps = [];
        mount.traverse(o => { if (o.name === 'cageLayer:fin') finGrps.push(o); });
        // THE TAIL IS ONE THING (the user, on the first cut of this: "the
        // hinges move from the control surfaces, the control surfaces move
        // from their attachment surface, the fins move independently from
        // the rod ... these should really all move together. The rod may
        // bend, but the rest should just keep its anchor point super
        // stable. Meshes splitting apart is really a bad feeling. Look at
        // how the pod and rod option is configured, it's essentially the
        // same thing, times 2"). So: ONE ANCHOR — the two boom tails, the
        // nodes the stab hangs on — and everything aft of the booms' tails
        // (fins, ventrals, the stab, rudders, elevators, their hinges and
        // their links) TRANSLATES with that anchor's travel, rigid among
        // itself, as the pod-and-rod tail is rigid in the body frame. The
        // booms bend from their own root to the same anchor, so a boom's
        // tail meets the fin it carries by construction.
        const sb = layerBounds('cageLayer:stab');
        const zS = sb ? 0.5 * (sb.z0 + sb.z1) : TBp.zTip;
        const yS = sb ? 0.5 * (sb.y0 + sb.y1) : TBp.yTop(TBp.zTip);
        const anchorsC = [[-TBp.x, yS, zS], [TBp.x, yS, zS]];
        for (const s of [1, -1]) {
          const root = [s * TBp.x, TBp.yAx ? TBp.yAx(TBp.zRoot) : TBp.y, TBp.zRoot];
          const tail = [s * TBp.x, TBp.yAx ? TBp.yAx(TBp.zTip) : TBp.y, TBp.zTip];
          PARTS.others.push({ src: 'edBoom' + (s > 0 ? 'R' : 'L'), kind: 'boom',
            stretch: true, groups: {}, membersC: [{ pin: root, tip: tail }],
            tipAnchorsC: anchorsC });
          PARTS.others.push({ src: 'edFinSkin' + (s > 0 ? '' : '2'), kind: 'fin',
            stretch: true, groups: {}, anchorsC });
          PARTS.others.push({ src: 'edFinVentral' + (s > 0 ? '' : '2'), kind: 'fin',
            stretch: true, groups: {}, anchorsC });
          // G300: the root fillet (G295) is the fin's too — left in the static
          // merge it parted from the fin under the anchor's travel (GATE CLIP:
          // 10 mm at a 40 mm throw)
          PARTS.others.push({ src: 'edFinFillet' + (s > 0 ? '' : '2'), kind: 'fin',
            stretch: true, groups: {}, anchorsC });
        }
        for (const sd of ['L', 'R'])
          PARTS.others.push({ src: 'edStabSkin' + sd, kind: 'stab',
            stretch: true, groups: {}, anchorsC });
        // the surfaces on the tail, and the links that pull them
        for (const nm of ['edSurf_rud', 'edSurf_rud2', 'edSurf_elevR', 'edSurf_elevL']) {
          const q = PARTS.others.find(u => u.src === nm);
          if (q) q.anchorsC = anchorsC;
        }
        for (const q of PARTS.others)
          if (q.kind === 'ctlLink' && q.link && /^(rud|rud2|elevR|elevL)$/.test(q.link.surf))
            q.anchorsC = anchorsC;
      }
      // ...AND SO IS EACH ENGINE UNIT, block, exhaust and all, rigid about
      // its mount point (the thrust line), riding its own engine node in
      // the game instead of being split between the wing box and the
      // fuselage (a wing-mounted block read 6 cm apart on the roll).
      const CE = window.CAGE_ENG;
      ((CE && CE.units) || []).forEach((u, k) => {
        if (!u || !u.at) return;
        PARTS.others.push({ src: 'edEng' + (k ? '#' + k : ''), kind: 'eng',
          unit: k, axleC: u.at, groups: {} });
      });
    } catch (e) {}
    // merge the build's meshes into groups by material look
    const groups = {}, mats = {}, debris = [];
    // G1859 (DMG-WALL): WHICH LAYER AND WHICH OBJECT EACH STATIC VERTEX IS - [layer, bucket, v0, v1, object] ranges (the
    // buckets are unwelded: a vertex range is a triangle range), the layer the first 'cageLayer:' ancestor, the object
    // the mesh's own walk index. A wreck's drawing binds a compact part (a cowl panel, a gear plate, a fitting) as one
    // rigid body and the covering to the frame by them (app.js brkCage). Metadata only: nothing drawn moves
    const layers = [];
    let layObj = 0;
    const seatIds = [], seatGrps = new Set();   // CABIN-FAR (WS-299): the seats' objects, and their groups
    mount.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(mount.matrixWorld).invert();
    const tmp = new THREE.Matrix4(), nm = new THREE.Matrix3(),
          v = new THREE.Vector3(), n = new THREE.Vector3(),
          skinM = new THREE.Matrix4(), skinN = new THREE.Matrix3();
    mount.traverse(o => {
      if (!o.isMesh || !o.visible || !o.geometry) return;
      // THE HIGHLIGHT IS NEVER THE PART (G132). The editor's selection
      // overlay re-draws part geometry as extra meshes marked `edHi`, and
      // this bake took them: measured before the skip, a fuselage selected
      // in `fill` flew 105,102 extra vertices and `silhouette` twice that
      // (its mask + shell pair). Latent since G95 — the default `outline`
      // style is LineSegments, which `isMesh` already refused.
      if (o.userData && o.userData.edHi) return;
      // A MARKER IS NOT THE AEROPLANE either (the panel arc, session 4):
      // the crew layer's eye ball is a sizing instrument, not a part
      if (o.userData && o.userData.edMarker) return;
      // A TANK THAT DOES NOT FIT IS FLOWN AS DRAWN (G3877, the user, 29 Oct: "the reservoir draws when valid, does
      // not if invalid. That's not a proper way to handle that" - G1108 dropped it here, so the flown aeroplane lost
      // a tank whose fuel it still carried). The garage's red is the editor's warning only: the game rebuilds the
      // shell from CAGE_ENERGY.material, so it flies in its own finish. CAGE_JOIN_DROP_UNFIT is GATE TANKMOUNT's A/B.
      if (o.userData && o.userData.edUnfit && window.CAGE_JOIN_DROP_UNFIT) return;
      const matList = Array.isArray(o.material) ? o.material : [o.material];
      if (!matList[0] || !matList[0].color) return;
      // AN INVISIBLE MATERIAL IS NOT THE AEROPLANE (G210.2: six white figures
      // once flew inside six people). The crew layer keeps each character's
      // posed body (_cage_char.js pickBody) as the click and clearance proxy
      // under a material with `visible: false` — which this walk would take
      // if it asked the OBJECT and never the material, MeshBasicMaterial's
      // default colour being white.
      if (matList.every(m => m && m.visible === false)) return;
      // A LIVE OCCUPANT IS NOT BAKED (live crew, 2026-09-11): the crew layer
      // stamps the skinned meshes of whoever flies as a skeleton, and they
      // cross below as a `people` record instead — the one declared
      // exception to the snapshot (G210.2 named it).
      if (o.isSkinnedMesh && o.userData && o.userData.live) return;
      const geo = o.geometry, idx = geo.index;
      const p = geo.attributes.position, na = geo.attributes.normal;
      // A CHARACTER BAKES POSED (G210.2): its attributes are the bind pose,
      // so every vertex goes through cageSkinMatrix instead of one shared
      // object matrix. Needs the skeleton's world matrices to be current,
      // which mount.updateMatrixWorld above has just made them.
      const skin = (o.isSkinnedMesh && o.skeleton && geo.attributes.skinIndex)
        ? o : null;
      tmp.multiplyMatrices(inv, o.matrixWorld);   // object -> cage frame
      nm.getNormalMatrix(tmp);
      // A MULTI-MATERIAL MESH SPLITS BY ITS GEOMETRY GROUPS (G47.2 fix,
      // user: "the fuselage mesh is still all grey" — the cage fuselage
      // is ONE mesh with a material array, and reading material[0]
      // collapsed every section band into the body grey). Each range
      // lands in its own colour group, vertices carried per-index so
      // the ORIGINAL normals survive (recomputing over merged unwelded
      // meshes flat-shades).
      // G55/G58.2: which part does this mesh belong to? EVERYTHING is
      // named at its source now — the engine layer names the prop
      // (edSpinner/edProp), the gear layer bakes each wheel's
      // tyre/hub/brake into its own named group (edWheelL/R/T). The
      // first cut sliced wheels out PER TRIANGLE and produced severed
      // forks and a tailwheel that spun with its castor (user: "the
      // weirdest thing"); identity beats surgery.
      let part = null, spinKind = 0;
      {
        // G300: the walk asks ONE pure function per ancestor (cagePartMatch,
        // module scope, exported for GATE JOIN) — and a `userData.partOf` tag
        // on the mesh is read FIRST. A fitting names the part it is bolted
        // to; a name this build has no part for (a single boom's fin) falls
        // to the static merge exactly as before.
        let a = o;
        while (a && a !== mount) {
          const m = cagePartMatch(a.name, a.userData, TBp);
          if (m) {
            if (m.prop) { part = propPart(unitOf(a.name));
              // G345.1: WHAT TURNS, named for the weathering — the cone or a
              // blade; they may share a material row and must not share a bucket
              spinKind = a.name.lastIndexOf('edSpinner', 0) === 0 ? 2 : 1; }
            else if (m.wheel) {
              // (CAR, 16 Nov: "make the wheels spin" - a car's FOUR wheels are two edWheelL and two edWheelR groups, so a
              // kind names two contacts: the mesh goes to the NEAREST of them, each wheel its own part about its own axle;
              // an aeroplane's kinds name one contact each, as before)
              // (a car's front pair may class as the third wheel 'tw' while its groups are named edWheelL / R: with four or
              // more contacts the NEAREST of them all takes the mesh, whatever its kind)
              const C = PARTS.wheels.length >= 4 ? PARTS.wheels : PARTS.wheels.filter(w => w.kind === m.wheel);
              if (C.length > 1) {
                if (!geo.boundingSphere) geo.computeBoundingSphere();
                const c0 = geo.boundingSphere.center.clone().applyMatrix4(tmp);
                let bd = Infinity; part = null;
                for (const w of C) { const d = Math.hypot(w.cx - c0.x, w.cy2 - c0.y, w.cz2 - c0.z); if (d < bd) { bd = d; part = w; } }
              } else part = C[0] || null;
            }
            else part = PARTS.others.find(u => u.src === m.src) || null;
            // G240: a cockpit control's pivot and axes, IN THE CAGE'S FRAME,
            // taken off the group the crew layer put them on — the crew
            // authors them three frames deep (a station shift inside a seat
            // inside the layer) and re-deriving that chain here would be a
            // second description of it. They go into MODEL axes below, with
            // the rest of the parts: `rotP` is declared with the second
            // traversal and reading it from this one is a temporal dead zone,
            // not a value (measured: it threw on the first build).
            if (m.ctl && part && (part.kind === 'ctlMove' || part.kind === 'gauge') && !part.axleC) {
              const M4 = new THREE.Matrix4().multiplyMatrices(inv, a.matrixWorld);
              const q = new THREE.Vector3().setFromMatrixPosition(M4);
              part.axleC = [q.x, q.y, q.z];          // the pivot, cage metres
              const dirOf = d => {
                const u = new THREE.Vector3(d[0], d[1], d[2])
                  .transformDirection(M4).normalize();
                return [u.x, u.y, u.z];
              };
              part.axC = { ax: dirOf(part.ctl.axis) };
              if (part.ctl.axis2) part.axC.ax2 = dirOf(part.ctl.axis2);
              // A3 (2026-09-20): THE POSE THE PART WAS CAPTURED IN. The layer
              // draws a hand at its REST (the tacho's 0 at 7:30, the fuel's E
              // at 10 o'clock, a knob at -135), turning the group itself; the
              // vertices go into the snapshot turned, and the flight then set
              // the group to the law's ABSOLUTE angle - so every dial whose
              // scale does not start at 12 o'clock read its rest angle twice
              // (the user: "the RPM needle falls much lower than zero, its
              // real zero seems near the max graduation"). The group's own
              // turn about its axis, radians, for the flight to take off.
              const er = a.rotation;
              part.restC = er.x * part.ctl.axis[0] + er.y * part.ctl.axis[1] + er.z * part.ctl.axis[2];
              if (part.ctl.slide) {
                const sv = new THREE.Vector3(part.ctl.slide[0], part.ctl.slide[1],
                  part.ctl.slide[2]);
                const L2 = sv.length();
                sv.transformDirection(M4).multiplyScalar(L2);
                part.axC.slide = [sv.x, sv.y, sv.z];
              }
            }
            // G179.2: the struts and the engine units carry their members
            if (m.members && part && a.userData && a.userData.strutMembers)
              part.membersC = a.userData.strutMembers;
            break;
          }
          a = a.parent;
        }
      }
      // G1860 (DMG-D4b): WHICH STATIC VERTICES ARE THE COWL'S. A cowl is no member: in a crash it leaves as debris (app.js
      // wreckFrame), so the flight must know which of the static merge's vertices it is - the cowl layer's, by ancestry,
      // as [tag, bucket, v0, v1] ranges (the buckets are unwelded: a vertex range is a triangle range). Metadata only:
      // nothing drawn moves
      let dbrTag = null;
      if (!part) for (let a = o; a && a !== mount; a = a.parent) if (a.name === 'cageLayer:cowl') { dbrTag = 'cowl'; break; }
      let layTag = '';
      const layId = layObj++;
      if (!part) for (let a = o; a && a !== mount; a = a.parent) if (a.name && /^edSeat\d+$/.test(a.name)) { seatIds.push(layId); seatGrps.add(a); break; }
      if (!part) for (let a = o; a && a !== mount; a = a.parent) if (a.name && a.name.lastIndexOf('cageLayer:', 0) === 0) { layTag = a.name.slice(10); break; }
      const ranges = (matList.length > 1 && geo.groups && geo.groups.length)
        ? geo.groups
        : [{ start: 0, count: idx ? idx.count : p.count, materialIndex: 0 }];
      // THE SECTION NAME IS THE KEY, NOT THE COLOUR (G66). Merging by
      // colour hex threw away the one thing a material system needs: two
      // sections that happen to wear the same tint merged irreversibly, so
      // the flown aeroplane could never be told that THIS band is the
      // waistband and THAT one is the taper. meshFrom publishes the ordered
      // section names it built the groups from (userData.matNames) — one
      // description of the split — and the colour rides along as a
      // fallback key for every layer that has no section vocabulary.
      const secNames = o.userData && o.userData.matNames;
      const secField = o.userData && o.userData.surfMats;
      const sAttr = geo.attributes.aStruct;
      // AND THE UV, for the one family that has one. The cage has no unwrap —
      // `aStruct` is what stands in its place — so this bake has always
      // written an all-zero uv. A VESSEL is the exception: VESSEL_MESH lays
      // its uv out in real metres over the finish's tile, and without it the
      // scanned sheet has nothing to sample and a tank flies flat.
      const uAttr = geo.attributes.uv;
      for (const r of ranges) {
        const m0 = matList[r.materialIndex] || matList[0];
        if (!m0 || !m0.color) continue;
        const sec = secNames && secNames[r.materialIndex];
        // LINER-BACK (9 Nov): THE GROUP'S SIDE CROSSES (meshFrom's matSides): a skin face a liner lines draws its front
        // only ('f'), the liner on it its back only ('b') - one surface, a material each side. The game rebuilt every
        // payload material two-sided, so without this the liner sat ON the skin's own back face and fought it.
        const sd = (o.userData && o.userData.matSides && o.userData.matSides[r.materialIndex]) || '';
        // ...and the fallback key carries WHAT IT IS as well as its colour:
        // with the per-part livery, two layer materials can wear the same
        // resolved tint over different finishes, and a colour-only bucket
        // would merge them irreversibly (the exact failure the paragraph
        // above records for the cage).
        const kud = m0.userData || {};
        // WS-537 (Deform 22 Dec): THE PLANE A MESH HANGS ON may be the mesh's own (userData.aeroPlane), not only its
        // material's: the Super Petrel's tip floats hang under the SECOND plane in the wing's own material, so their
        // bucket took the first plane's binding box (its yMin 0.30 m under the upper spars) and none of their vertices
        // bound - rigid in the body frame while the lower wing flexed away from them (the user, 22 Dec)
        const aPl = kud.aeroPlane || (o.userData && o.userData.aeroPlane) || 0;
        const key = (spinKind ? 'p' + spinKind : '') + (sec ? 's' + sec + (sd ? '|' + sd : '')
          : 'c' + m0.color.getHexString() +
            (m0.transparent ? 'a' + Math.round(m0.opacity * 100) : '') +
            // G2228: AN INSIDE-ONLY SHELL IS ITS OWN BUCKET - the cowl's back twin wears exactly the colour of its
            // two-sided lining (the throats, the lofts), and merged into it the `inner` flag was the lining's (none).
            // READ OFF THE MESH (the cowl's innerTwin) as well as the material: in the game every lit material is
            // understudied (_cage_ui.js uniOf: userData { cageUni, cageUniOf } only), so a material flag never got here
            ((kud.aeroInner || (o.userData && o.userData.innerTwin)) ? 'Y' : '') +
            // ...AND A TANK IS NOT THE AEROPLANE. The vessel materials are
            // the second factory in the capture, and their whites (a painted
            // shell is 0xffffff over the sheet) would otherwise merge into
            // whatever cage section happened to wear the same colour — which
            // is the same irreversible merge the paragraph above records. The
            // hue is in the key too, because it is a per-material uniform.
            (kud.vesSet ? 'v' + kud.vesSet +
                          (kud.hue ? 'h' + kud.hue.toFixed(4) : '') : '') +
            (kud.aeroFinish ? 'f' + kud.aeroFinish + (kud.aeroGrm || '') +
                              (kud.aeroSurf ? 'S' : '') +
                              (kud.aeroWing ? 'W' + kud.aeroWing : '') +
                              // the dials too (G113): two look-alike layer
                              // sections dialled apart must not merge
                              (kud.aeroTileK ? 'T' + kud.aeroTileK : '') +
                              (kud.aeroRoughK ? 'R' + kud.aeroRoughK : '') +
                              (kud.aeroNrmK ? 'N' + kud.aeroNrmK : '') +
                              (kud.aeroWearM ? 'M' + kud.aeroWearM : '') +
                              (kud.aeroCcK ? 'C' + kud.aeroCcK : '') +
                              (kud.aeroFieldK ? 'F' + kud.aeroFieldK : '') +
                              (kud.aeroFieldLK ? 'L' + kud.aeroFieldLK : '') : '') +
            // G206.1: an inside bucket must not merge with an outside one
            ((kud.aeroInside || kud.charSkin) ? 'I' : '') +
            // G210.2: a person is their own bucket, per character and per
            // material — two characters' skins must never merge
            (kud.charKey ? 'H' + kud.charKey + '.' + kud.charMat : '') +
            (kud.aeroNoDec ? 'K' : '') + (kud.aeroNoLet ? 'NL' : '') +
            // the panel arc (session 4): the painted faces are one atlas
            // material and must never merge into a colour bucket (their uv
            // would be lost); a lamp's lens and cup are their own buckets per
            // light, so the flight can switch each one
            (kud.panelSet ? 'G' + kud.panelSet : '') +
            (kud.lampKey ? 'Lp' + kud.lampKey : '') +
            (kud.lampCup ? 'Lc' + kud.lampCup : '') +
            (kud.lampK ? 'Lk' + kud.lampK : '') +          // G468: the socket's own bucket
            // session 4d: a baked piece's own textured material (the key)
            // keeps its maps and its uv — its own bucket, rebuilt from the
            // props registry
            (kud.propMat ? 'Pm' + kud.propMat : '') +
            (kud.tyreTex ? 'Tx' + kud.tyreTex : '') +      // WHEEL-TEX: a textured tyre / rim is its own bucket (its uv rides)
            (kud.carTex ? 'Ct' + kud.carTex : '') +        // CAR-TEX: the plate / the tow sign, one bucket a face (its uv rides)
            (kud.aeroMemF ? 'S' + kud.aeroMemF.join(',') : '') +
            (kud.aeroMetalK ? 'Q' + kud.aeroMetalK : '') +
            (kud.aeroFieldM != null ? 'U' + kud.aeroFieldM : '') +
            (kud.aeroBoxDet ? 'X' + (kud.aeroBoxPlane || 0) : '') +
            (kud.aeroDetRot ? 'D' : '') +
            // G185: the second plane's materials are their own buckets — the
            // game binds each plane's skin to its own spar stations
            (aPl ? 'P' + aPl : ''));
        // AEROSKIN (G67) rides across as WHAT IT IS, not as what it looked
        // like: the finish key and the shader branch, so the game rebuilds
        // the same material from the same factory rather than approximating
        // it with a colour and two scalars. `color` still carries the
        // resolved albedo (AEROSKIN keeps it on material.color for exactly
        // this reason), so a payload from a build made before this — or from
        // a layer that is not AEROSKIN — still reads correctly.
        const ud = m0.userData || {};
        if (!mats[key]) mats[key] = { color: m0.color.getHex(),
          ...(spinKind ? { spin: spinKind } : {}),          // G345.1
          ...(m0.transparent ? { opacity: m0.opacity } : {}),
          ...(sec ? { sec } : {}),
          ...(sd ? { sd } : {}),                            // LINER-BACK: 'f' front only, 'b' back only
          ...(ud.aeroFinish ? { fin: ud.aeroFinish } : {}),
          // THE VESSELS' OWN FACTORY (2026-09-04, user: "the fuel tank
          // material does not seem to make it in game — red in the editor,
          // white in the flight interface"). Same contract as `fin` above and
          // for the same reason: what crosses is WHAT THE MATERIAL IS — the
          // scanned set and the paint hue — so app.js rebuilds it from
          // CAGE_ENERGY.material instead of approximating a textured, tinted,
          // hue-rotated shell with a colour and two scalars. The tint is
          // already in `color`, which the factory multiplies the sheet by.
          ...(ud.vesSet ? { ves: ud.vesSet } : {}),
          ...(ud.vesSet && ud.hue ? { vesHue: +ud.hue.toFixed(5) } : {}),
          ...(ud.vesSet && ud.vesHueOn ? { vesHueOn: 1 } : {}),
          ...(ud.aeroGrm ? { grm: ud.aeroGrm } : {}),
          // G185: which plane a wing material dresses (2 = the second) — the
          // game binds that group to the second plane's spar stations
          ...(aPl ? { plane: aPl } : {}),
          // G108: the SURFACE CLASS (1 wing, 2 tail; absent means the body),
          // so the flown aeroplane can be told which markings are its wing's
          // and which are its fuselage's. Without it every flown surface came
          // back class 0 and a livery aimed at one landed on all of them.
          ...(ud.aeroWing ? { wing: ud.aeroWing } : {}),
          // the dialled deviations and the metric rib pitch (G113): the
          // three dials multiply the finish's own numbers, ribM is the
          // tail's declared pitch, wearK the part's own ageing rate —
          // absent means the finish's defaults, exactly as in the editor
          ...(ud.aeroTileK ? { tileK: ud.aeroTileK } : {}),
          ...(ud.aeroRoughK ? { roughK: ud.aeroRoughK } : {}),
          ...(ud.aeroNrmK ? { nrmK: ud.aeroNrmK } : {}),
          // G206: the sheen and the field dials cross the same way
          ...(ud.aeroCcK ? { ccK: ud.aeroCcK } : {}),
          ...(ud.aeroFieldK ? { fieldK: ud.aeroFieldK } : {}),
          ...(ud.aeroFieldLK ? { fieldLK: ud.aeroFieldLK } : {}),   // G217
          // G206.1: in the cabin — a liner, a seat, a person (charSkin)
          ...((ud.aeroInside || ud.charSkin) ? { inside: 1 } : {}),
          // G2228: an INSIDE-ONLY shell (the cowl's inside twin): a baked aeroplane leaves it out (parked.js isInterior)
          ...((ud.aeroInner || (o.userData && o.userData.innerTwin)) ? { inner: 1 } : {}),
          // G210.2: WHICH PERSON, WHICH OF THEIR MATERIALS — app.js rebuilds
          // it from CAGE_CHAR.flatMaterial, maps and all
          ...(ud.charKey ? { char: ud.charKey, charMat: ud.charMat | 0 } : {}),
          // the panel arc (session 4): the atlas faces and the lamps rebuild
          // through their own factories (CAGE_PANEL.material, CAGE_LIGHT's
          // lens / cup) and the lamps are dimmed per frame
          ...(ud.panelSet ? { panel: ud.panelSet } : {}),
          ...(ud.lampKey ? { lamp: ud.lampKey, lampCol: ud.lampCol } : {}),
          ...(ud.lampCup ? { lampCup: ud.lampCup, lampCol: ud.lampCol, ...(ud.lampK ? { lampK: ud.lampK } : {}) } : {}),
          ...(ud.propMat ? { propMat: ud.propMat } : {}),
          ...(ud.tyreTex ? { tyreTex: ud.tyreTex } : {}),   // WHEEL-TEX: the game rebuilds it from CAGE_WHEELTEX
          ...(ud.carTex ? { carTex: ud.carTex } : {}),      // CAR-TEX: the game rebuilds it from CAGE_CARTEX
          // G207: no marking lands here (hardware, structure, the interior)
          ...(ud.aeroNoDec ? { noDec: 1 } : {}),
          ...(ud.aeroNoLet ? { noLet: 1 } : {}),   // LOOKS-ROUND2: a float, paint without letters
          // G214: the skin's screws, as the editor drew them
          ...(ud.aeroMemF ? { memF: ud.aeroMemF } : {}),
          // G215: the metal flake in this section's paint
          ...(ud.aeroMetalK ? { metalK: ud.aeroMetalK } : {}),
          // G216: THE UNIT THE SURFACE FIELD IS IN. Absent means 1, which is
          // what every payload written before this meant and what the wing
          // already was; a cage built at planeScale 0.745 says so, and the
          // flown aeroplane stops measuring its own skin in the wrong unit.
          ...(ud.aeroFieldM != null && ud.aeroFieldM !== 1
              ? { fieldM: ud.aeroFieldM } : {}),
          // ...and a PANE carries its own extent and dials (G216)
          ...(ud.aeroGlassE ? { gext: ud.aeroGlassE } : {}),
          ...(ud.aeroRibM ? { ribM: ud.aeroRibM } : {}),
          // G216: the box-mapped microsurface and the turned grain — the
          // tail's mapping and the propeller's spanwise laminations
          ...(ud.aeroBoxDet ? { boxDet: 1, boxPlane: ud.aeroBoxPlane || 0 } : {}),
          ...(ud.aeroDetRot ? { detRot: 1 } : {}),
          ...(ud.aeroWearK != null ? { wearK: ud.aeroWearK } : {}),
          ...(ud.aeroWearM != null ? { wearM: ud.aeroWearM } : {}),
          // whether this group carries the surface field decides which
          // branch the shader takes for it, and the join is where that
          // fact has to survive into the game
          ...((ud.aeroSurf || (secField && secField[r.materialIndex]))
              ? { surf: 1 } : {}),
          rough: (ud.aeroFinish || ud.vesSet) ? m0.roughness : 0.85,
          metal: (ud.aeroFinish || ud.vesSet) ? m0.metalness : 0 };
        const end = Math.min(r.start + r.count, idx ? idx.count : p.count);
        // one vertex into a bucket: cage -> model frame, then the G54.2
        // pitch calibration about the model z (left) axis, so the pose's
        // body-axis alignment lands the visual exactly on the frame
        const pushV = (G3, vi) => {
          if (skin) {                       // G210.2: posed, not bind
            cageSkinMatrix(skin, vi, skinM).premultiply(tmp);
            skinN.getNormalMatrix(skinM);
            v.set(p.getX(vi), p.getY(vi), p.getZ(vi)).applyMatrix4(skinM);
          } else
          v.set(p.getX(vi), p.getY(vi), p.getZ(vi)).applyMatrix4(tmp);
          G3.idx.push(G3.pos.length / 3);
          const px = -v.z, py = v.y, pm = mapP(px, py);
          G3.pos.push(pm[0], pm[1], v.x);
          if (na) { n.set(na.getX(vi), na.getY(vi), na.getZ(vi))
            .applyMatrix3(skin ? skinN : nm).normalize();
            const qx = -n.z, qy = n.y, qm = mapN(qx, qy);
            const ql = Math.hypot(qm[0], qm[1], n.x) || 1;
            G3.nrm.push(qm[0] / ql, qm[1] / ql, n.x / ql); }
          else G3.nrm.push(0, 1, 0);
          // THE SURFACE FIELD CROSSES THE JOIN UNCHANGED (G66), and that is
          // the point of it being a SURFACE coordinate: sL and sC are arc
          // lengths measured on the skin, so the cage -> model rotation and
          // the pitch calibration do not touch them the way they touch a
          // position or a normal. The field the editor built is the field
          // the aeroplane flies with.
          if (G3.uv) {
            if (uAttr) G3.uv.push(uAttr.getX(vi), uAttr.getY(vi));
            else G3.uv.push(0, 0);
          }
          if (G3.srf) {
            if (sAttr) G3.srf.push(sAttr.getX(vi), sAttr.getY(vi),
                                   sAttr.getZ(vi), sAttr.getW(vi));
            else G3.srf.push(0, 0, 0, 0);
          }
        };
        const bucket = part ? part.groups : groups;
        // the uv rides only where a material can sample it: one bucket is one
        // material, so this is decided once per bucket and never mixes
        const G3 = bucket[key] || (bucket[key] = { pos: [], idx: [], nrm: [],
                                                   srf: sAttr ? [] : null,
                                                   // G210.2: a PERSON has an
                                                   // unwrap too — without it
                                                   // the diffuse map samples
                                                   // one texel and everybody
                                                   // flies flat-coloured
                                                   uv: (m0.userData &&
                                                        (m0.userData.vesSet ||
                                                         m0.userData.charKey ||
                                                         m0.userData.panelSet ||
                                                         m0.userData.tyreTex ||   // (WHEEL-TEX: a textured tyre keeps its uv too)
                                                         m0.userData.propMat))
                                                       ? [] : null });
        const lv0 = G3.pos.length / 3;
        for (let i = r.start; i < end; i++) pushV(G3, idx ? idx.getX(i) : i);
        if (dbrTag && !part) debris.push([dbrTag, key, lv0, G3.pos.length / 3]);
        if (!part) layers.push([layTag, key, lv0, G3.pos.length / 3, layId]);
      }
    });
    // CABIN-FAR (WS-299, the user 15 Dec: "the seats get a low LOD" from outside the cockpit): the same seats built once
    // more by the same generator at its lowest level (2, the phone's), in the model's frame, a flat colour a corner.
    // Beside the snapshot, never in its buckets: src/viewer/cabin_far.js draws them outside the cockpit view only.
    let seatFar = { ids: seatIds, pos: null, nrm: null, col: null };
    try {
      const SG = window.SEAT_GEN, sp = [], sn = [], sc = [];
      if (SG && SG.build) for (const a of seatGrps) {
        const q = a.userData && a.userData.seatArgs; if (!q) continue;
        const g2 = new THREE.Group(), f0 = SG.force;
        SG.force = 2;
        try { SG.build(g2, q.A, q.P, Object.assign({}, q.g), q.SP, q.sbs); } finally { SG.force = f0; }
        g2.updateMatrixWorld(true);
        const M0 = new THREE.Matrix4().multiplyMatrices(inv, a.matrixWorld), M1 = new THREE.Matrix4(), N1 = new THREE.Matrix3();
        g2.traverse(o => {
          if (!o.isMesh || !o.geometry) return;
          M1.multiplyMatrices(M0, o.matrixWorld); N1.getNormalMatrix(M1);
          const gp = o.geometry.attributes.position, gn = o.geometry.attributes.normal, ix = o.geometry.index;
          const ml = Array.isArray(o.material) ? o.material : [o.material], nC = ix ? ix.count : gp.count;
          const rg = ml.length > 1 && o.geometry.groups.length ? o.geometry.groups : [{ start: 0, count: nC, materialIndex: 0 }];
          for (const r of rg) {
            const mt = ml[r.materialIndex] || ml[0], hex = mt && mt.color ? mt.color.getHex() : 0x808080;
            for (let i = r.start; i < Math.min(r.start + r.count, nC); i++) {
              const vi = ix ? ix.getX(i) : i;
              v.set(gp.getX(vi), gp.getY(vi), gp.getZ(vi)).applyMatrix4(M1);
              const pm = mapP(-v.z, v.y); sp.push(pm[0], pm[1], v.x);
              if (gn) { n.set(gn.getX(vi), gn.getY(vi), gn.getZ(vi)).applyMatrix3(N1).normalize(); const qm = mapN(-n.z, n.y), ql = Math.hypot(qm[0], qm[1], n.x) || 1; sn.push(qm[0] / ql, qm[1] / ql, n.x / ql); }
              else sn.push(0, 1, 0);
              sc.push(hex);
            }
          }
          o.geometry.dispose();
        });
      }
      if (sp.length) { seatFar.pos = new Float32Array(sp); seatFar.nrm = new Float32Array(sn); seatFar.col = new Uint32Array(sc); }
    } catch (e) { console.warn('the far seats:', e && e.message); }
    // (THE RESTORE USED TO BE HERE, AND THAT WAS THE BUG WITH TEETH. It runs
    // `build()`, which puts the whole scene back into the view state — and
    // four things below still read that scene: the spinner's world position,
    // its shaft axis, and the gear's nose reference. So the VERTICES were
    // captured un-exploded and the PROP'S PIVOT was read exploded, and the
    // propeller flew a metre off the nose. Measured at explodeD 0.9: the hub
    // at -3.4792 became -4.4828.
    //
    // It very probably also explains the G58.4 tripwire below — "the prop
    // sometimes ends up in the middle", never reproduced in four capture
    // cycles, whose own warning asks the reporter whether explode was on.
    //
    // The whole capture happens in ONE state now, and the restore is the
    // wrapper's `finally`.)
    // uv is an all-zero array for the AEROPLANE: the cage has no unwrap and
    // never will — `srf` is what replaces it, and it is FOUR numbers, not two.
    // It is kept because mkGeo still binds it and a missing attribute is a
    // different (louder) failure than an unused one. The one exception is a
    // VESSEL, which is not cage skin at all: it is a solid built by
    // VESSEL_MESH with metre-true uv, and its buckets carry the real thing.
    const bake = g => ({ pos: new Float32Array(g.pos),
      nrm: new Float32Array(g.nrm),
      uv: (g.uv && g.uv.length) ? new Float32Array(g.uv)
                                : new Float32Array((g.pos.length / 3) * 2),
      ...(g.srf && g.srf.length ? { srf: new Float32Array(g.srf) } : {}),
      idx: new Uint32Array(g.idx), nv: g.pos.length / 3 });
    // G55: finalize the parts — each rebased about its PIVOT (the wheel's
    // axle; the spinner's own origin for the prop), pitch-calibrated like
    // everything else, so the game spins/rides them about the right point
    const rotP = (x, y, z) => { const m = mapP(x, y); return [m[0], m[1], z]; };
    let spinners = 0;
    mount.traverse(o => {
      if (o.name && o.name.lastIndexOf('edSpinner', 0) === 0) {
        spinners++;
        const pp = propPart(unitOf(o.name));
        if (!pp.hub) {
          o.getWorldPosition(v); v.applyMatrix4(inv);
          pp.hubRaw = [v.x, v.y, v.z];
          pp.hub = rotP(-v.z, v.y, v.x);
          // G59.1 THE SHAFT AXIS (user: "the propeller and nose cone are
          // wrongly rotated, and they oscillate. They should be perfectly
          // aligned with the engine's shaft"). The spinner is built along
          // its own +z; the thrustline is NOT the model x axis — the
          // engine carries its mount offsets and the whole capture is
          // pitch-calibrated (G54.2) — so spinning about x coned the disc.
          // Take the spinner's own axis through the same two transforms
          // the vertices take, and spin about THAT.
          try {
            const d = new THREE.Vector3(0, 0, 1)
              .transformDirection(o.matrixWorld).transformDirection(inv);
            // G476 (playtest item 15, "nose cones tend to jiggle and not be
            // perfectly aligned perpendicular to their rotation direction"):
            // the axis went through the POSITIONS map (BK = B^-1, a shear on
            // an oblique pair) and the flight turns a rigid part in the TRUE
            // frame (poseRigid, G357: B^-1 R B on vertices stored as B^-1 v,
            // so the world sees R on the true geometry). A true-frame
            // rotation wants the true-frame axis, which is the raw direction
            // - mapping it made the disc spin about an axis 1.9 deg off the
            // cone's own on build (4), the apex circling on a 2 cm radius.
            const a2 = [-d.z, d.y, d.x];
            const L2 = Math.hypot(a2[0], a2[1], a2[2]) || 1;
            pp.axis = [a2[0] / L2, a2[1] / L2, a2[2] / L2];
          } catch (e2) {}
        }
      }
    });
    // G58.4 TRIPWIRE (user: "the prop sometimes ends up in the middle" —
    // not reproduced in four capture cycles, so the degenerate state
    // must NAME ITSELF when it happens): a spinner captured behind the
    // windscreen is not a hub. Refuse it — the prop then rides the
    // static merge at its captured place instead of spinning around a
    // wrong pivot — and say so loudly with everything a repro needs.
    // (2026-09-04: the tripwire applies to a NOSE unit only — a pusher's or
    // a nacelle's hub is behind the nose by design, and the engine layer
    // says which each unit is)
    try {
      const G2t = window.CAGE_GEAR, CEu = window.CAGE_ENG;
      for (const pp of PARTS.props) {
        if (!pp || !pp.hub) continue;
        const un = CEu && CEu.units && CEu.units[pp.unit];
        if (un && un.kind !== 'nose') continue;
        if (G2t && G2t.AF && pp.hubRaw && pp.hubRaw[2] < G2t.AF.z1 - 0.6) {
          console.warn('CAGE JOIN: prop hub captured at', pp.hubRaw,
            'which is INSIDE the body (skin nose z =', G2t.AF.z1,
            ', spinners seen:', spinners,
            ') — prop left static this build. Please report what the',
            'editor was showing (explode? engine panel open?) when this',
            'logged.');
          pp.hub = null;
        }
      }
    } catch (e) {}
    // a refused hub folds the prop back into the STATIC merge — present
    // and correct at its captured place, just not spinning this build
    for (const pp of PARTS.props) {
      if (!pp || pp.hub) continue;
      for (const k in pp.groups) {
        const src = pp.groups[k];
        const dst = groups[k] || (groups[k] = { pos: [], idx: [], nrm: [] });
        const base0 = dst.pos.length / 3;
        for (const ix of src.idx) dst.idx.push(ix + base0);
        for (const pv2 of src.pos) dst.pos.push(pv2);
        for (const nv2 of src.nrm) dst.nrm.push(nv2);
        delete pp.groups[k];
      }
    }
    for (const k in groups) groups[k] = bake(groups[k]);
    const parts = [];
    for (const pt of PARTS.wheels.concat(PARTS.others, PARTS.props.filter(Boolean))) {
      const keys = Object.keys(pt.groups);
      if (!keys.length) continue;
      // pivot: wheel = its axle; castor = its swivel TOP (it yaws about
      // it); stretch legs keep their verts UNREBASED (the game deforms
      // them per-vertex toward the axle) with the axle as reference
      // G59: a control surface's pivot is the centre of its own FORWARD
      // edge — computed in the MODEL frame from the captured vertices,
      // so it needs no anchor from the layer that drew it.
      // G209: pivot, hinge axis, drive and sign in ONE measurement of the
      // surface's own vertices (cageSurfHinge, module scope, says why)
      let hinge = null;
      if (pt.surf) {
        // THE VERTICES ARE ALREADY IN BODY AXES: pushV baked every one with
        // the frame's pitch (px·cB − py·sB, ...). G209 turned them a SECOND
        // time here, so every pivot sat ~β × arm off its line and the
        // rudder's axis leaned 2β (measured on the stock: 7.4° for a 3.7°
        // frame). TAIL CHANTIER 2 P1: read them as they are.
        const pts = [];
        for (const k of keys) {
          const q = pt.groups[k].pos;
          for (let i = 0; i < q.length; i += 3) pts.push([q[i], q[i + 1], q[i + 2]]);
        }
        const SBh = window.CAGE_STAB, FNh = window.CAGE_FIN;
        // THE DECLARED PLANE (P1): the layer's own cut plane, cage z = zH,
        // through the map the vertices took — px = −z·FS, then the pitch —
        // is the plane n·p = d with n = (cB, sB, 0), d = −zH·FS. The stab's
        // rides its lay's zOff (finToStab adds it to every z). A horn-
        // balanced control's forward-most vertices are the HORN, which is
        // why the vertex heuristic is the fallback and not the rule
        // (cageSurfHinge says the rest).
        // THE LINE (P3): a swept sheet's post rakes, so the layer declares
        // the hinge as a LINE (root point → top point, fin space [y, z]);
        // the stab's is laid by its own finToStab (side, rootX, stabY,
        // sRef, zOff, cant — the lay the layer built with). Both points go
        // through the vertex map — cage (x, y, z) → (−z·FS, y·FS, x·FS),
        // then the pitch — and the band plane is the one through the line
        // whose normal lies along the chord: n = x̂ − (x̂·d̂)d̂, d = n·p0.
        // (GATE CLIP, P0: the line and the plane are module-scope pure
        // functions now — cageSurfLine / cageSurfPlane — so the headless
        // poser turns a surface about the same hinge the flight does)
        const toModel = c => {                       // cage → body axes
          const m = mapP(-c[2], c[1]);
          return [m[0], m[1], c[0]];
        };
        const cagePts = cageSurfLine(pt.surf, { FIN: FNh, STAB: SBh, FIN_GEN: window.FIN_GEN });
        const hplane = cagePts ? cageSurfPlane(cagePts, toModel) : null;
        const allMove = !!(SBh && SBh.allMove);   // STABILATOR: the whole panel turns about its quarter chord
        hinge = cageSurfHinge(pts, pt.surf, { cant: SBh ? SBh.cant : 0, hinge: allMove ? null : hplane, allMove });
        if (!hinge) continue;
        if (hplane && !allMove && hinge.hingeFrom !== 'declared')
          console.warn('CAGE JOIN: ' + pt.surf + ' declared hinge line caught no vertices — the forward-edge heuristic stands in');
        pt.pivotM = hinge.pivot;
      }
      // G179.2: a strut part pivots on its first tip (its verts stay
      // unrebased, like a leg's — the pivot only has to exist)
      const TRUSS = pt.kind === 'liftstrut' || pt.kind === 'cabane' ||
                    pt.kind === 'interplane' || pt.kind === 'wire' ||
                    pt.kind === 'boom' || pt.kind === 'fin' || pt.kind === 'stab' ||   // G267.2
                    pt.kind === 'floatStrut';   // G460.10: the float truss (H2 G389 put it on the G179.2 contract
                                                // but never in this list - its members were dropped at the export
                                                // and app.js's floatStrut branch, which needs them, never ran:
                                                // the floats flew with no struts, the user: "the cessna does not
                                                // draw its float support structure")
      if (TRUSS && pt.membersC && pt.membersC.length && !pt.axleC)
        pt.axleC = pt.membersC[0].tip;
      const pv = pt.pivotM ? pt.pivotM
        : pt.kind === 'prop' ? pt.hub
        : pt.kind === 'castorT'
          ? rotP(-pt.topC[2], pt.topC[1], pt.topC[0])
        : pt.pivotC ? rotP(-pt.pivotC[2], pt.pivotC[1], pt.pivotC[0])   // PC6-OLEO: the mechanism's parts
          : pt.axleC ? rotP(-pt.axleC[2], pt.axleC[1], pt.axleC[0])
                     : rotP(-pt.cz2, pt.cy2, pt.cx);
      if (!pv) continue;
      const gs2 = {};
      for (const k of keys) {
        const g = bake(pt.groups[k]);
        if (!pt.stretch)
          for (let i = 0; i < g.pos.length; i += 3) {
            g.pos[i] -= pv[0]; g.pos[i + 1] -= pv[1]; g.pos[i + 2] -= pv[2];
          }
        gs2[k] = g;
      }
      const out2 = { kind: pt.kind, R: pt.R || 0, pivot: pv,
                     stretch: !!pt.stretch, groups: gs2 };
      if (pt.kind === 'prop' && pt.axis) out2.axis = pt.axis;  // G59.1
      if (TRUSS && pt.membersC)   // G179.2: each member's line (G185: the truss too)
        out2.members = pt.membersC.map(m => ({
          pin: rotP(-m.pin[2], m.pin[1], m.pin[0]),
          tip: rotP(-m.tip[2], m.tip[1], m.tip[0]),
          ...(m.pinAt ? { pinAt: m.pinAt, tipAt: m.tipAt } : {}) }));
      if (pt.kind === 'castorTc' || pt.kind === 'castorTu' || pt.kind === 'castorTl') {   // PC6-OLEO
        const dM = d => { const a = rotP(-d[2], d[1], d[0]), L = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / L, a[1] / L, a[2] / L]; };
        out2.top = rotP(-pt.topC[2], pt.topC[1], pt.topC[0]);
        out2.axis = dM(pt.axC); out2.pinAxis = dM(pt.pinAxC); out2.tab = pt.tab;
      }
      if (pt.kind === 'eng') out2.unit = pt.unit;
      if (pt.kind === 'gearMech') out2.name = pt.mechName;          // RETRACT GM3
      if (pt.kind === 'skiLink') { out2.pin = rotP(-pt.pinC[2], pt.pinC[1], pt.pinC[0]); out2.tip = rotP(-pt.tipC[2], pt.tipC[1], pt.tipC[0]); out2.ski = pt.ski; }
      if (/^ski[LRT]$/.test(pt.kind) && pt.fit)                   // SKIS: the rigging's lugs (toe, heel), model frame
        out2.fit = { toe: rotP(-pt.fit.toe[2], pt.fit.toe[1], pt.fit.toe[0]), heel: rotP(-pt.fit.heel[2], pt.fit.heel[1], pt.fit.heel[0]) };
      if (pt.kind === 'lever') out2.lever = { role: pt.lever.role, axle: rotP(-pt.lever.axle[2], pt.lever.axle[1], pt.lever.axle[0]) };   // WILGA-GEAR
      if (pt.stretch && pt.rootC)          // G58.7: the fixed airframe end
        out2.root = rotP(-pt.rootC[2], pt.rootC[1], pt.rootC[0]);
      if (pt.stretch && pt.legMembersC)    // WS-111: each member [fixed end, moving end, w there, w here], model frame
        out2.legMembers = pt.legMembersC.map(m => [rotP(-m[0][2], m[0][1], m[0][0]), rotP(-m[1][2], m[1][1], m[1][0]), m[2], m[3]]);
      // G267.2: THE TAIL'S ANCHOR — the points whose nodes' mean travel the
      // part translates by (the two boom tails on twin booms); on a boom, the
      // anchor its TIP end takes instead of its member's own tip node
      if (pt.anchorsC) out2.anchors = pt.anchorsC.map(a => rotP(-a[2], a[1], a[0]));
      if (pt.tetraC) out2.tetra = pt.tetraC.map(a => rotP(-a[2], a[1], a[0]));   // H2: the float's four nodes
      if (pt.rudC) {                       // G451: the water rudder's pivots, model axes
        const dirM = d => rotP(-d[2], d[1], d[0]);
        out2.rud = { post: rotP(-pt.rudC.post[2], pt.rudC.post[1], pt.rudC.post[0]), axis: dirM(pt.rudC.axis),
                     pivot: rotP(-pt.rudC.pivot[2], pt.rudC.pivot[1], pt.rudC.pivot[0]), hinge: dirM(pt.rudC.hinge) };
      }
      if (pt.tipAnchorsC) out2.tipAnchors = pt.tipAnchorsC.map(a => rotP(-a[2], a[1], a[0]));
      if (pt.surf) {                       // G59: what drives it, and how
        out2.surf = pt.surf;
        // G185: a second-plane surface drives as its first-plane twin
        // (the '2' is only its name) and says which plane it belongs to
        if (/2$/.test(pt.surf)) out2.plane = 2;
        // G209: the hinge, the drive ('flap' is the linkage's own key, G200)
        // and the sign, by geometry and by SIDE — cageSurfHinge, and the
        // ruddervator's second drive with it
        out2.axis = hinge.axis;
        out2.drive = hinge.drive; out2.sgn = hinge.sgn;
        if (hinge.drive2) { out2.drive2 = hinge.drive2; out2.sgn2 = hinge.sgn2; }
        // G2820: DROOPING AILERONS - plane 0's ailerons also answer the flap
        // lever, trailing edge down as a flap's goes (the flap's own sign),
        // `droop` of a plain flap's travel
        const st0 = spec && spec.wings && spec.wings[0] && spec.wings[0].stol;
        if (/^ail[RL]$/.test(pt.surf) && st0 && st0.droop > 0 && typeof genTravel === 'function') {
          out2.drive2 = 'flap'; out2.sgn2 = -1; out2.k2 = st0.droop * genTravel('flap', 'plain');
        }
        // G237: THE TRAVEL, DECLARED (GEN_TRAVEL). `k` scales the linkage's
        // [-1, 1] to radians of surface, and it was 1 — 57.3 degrees at full
        // stick, on every cage build since G59. It is the table's number now,
        // and the flap's is its TYPE's (a Fowler runs out further than it
        // turns down). The travel is what the cove is sized against and what
        // the drawn hinges and horns have to survive, so one table owns it.
        // G239: a Fowler's translation, published by the wing layer in cage
        // metres, into the model's axes — a direction, so the same linear map
        // the points take and no origin.
        const WGs = (window.CAGE_WING && window.CAGE_WING.surfs) || [];
        const wRec = WGs.find(w => w.name === pt.surf);
        if (wRec && wRec.slide)
          out2.slide = rotP(-wRec.slide[2], wRec.slide[1], wRec.slide[0]);
        if (typeof genTravel === 'function') {
          const S2k = pt.surf.replace(/2$/, '');
          const which = S2k.lastIndexOf('ail', 0) === 0 ? 'aileron'
                      : S2k.lastIndexOf('flap', 0) === 0 ? 'flap'
                      : S2k.lastIndexOf('rud', 0) === 0 ? 'rudder'
                      : S2k.lastIndexOf('brk', 0) === 0 ? 'airbrake' : 'elevator';
          const ft = spec && spec.controls && spec.controls.flap
                     && spec.controls.flap.type;
          out2.k = genTravel(which, ft);
          // STABILATOR: the drawn panel turns through ITS travel (up; the down travel is the physics', not drawn apart)
          const SBk = window.CAGE_STAB;
          if (which === 'elevator' && SBk && SBk.allMove && SBk.stabUp > 0) out2.k = SBk.stabUp * Math.PI / 180;
          // REVIEW 2026-10-04 B22: THE RUDDERVATOR'S SECOND DRIVE IS THE
          // RUDDER'S, AT THE RUDDER'S TRAVEL. It carried no k2, and every
          // consumer read the missing factor as 1 rad: full pedal turned the
          // V-tail's panels 57 deg against the declared 27.
          if (out2.drive2 === 'dr') out2.k2 = genTravel('rudder');
        }
      }
      if (pt.kind === 'castorT') {
        const axm = rotP(-pt.axC[2], pt.axC[1], pt.axC[0]);
        out2.axis = axm;                     // swivel axis, model frame
        out2.axle = rotP(-pt.axleC[2], pt.axleC[1], pt.axleC[0]);
      }
      if ((pt.kind === 'ctlMove' || pt.kind === 'gauge') && pt.ctl && pt.axC) {
        const c = pt.ctl, A = pt.axC;
        const dirM = d => rotP(-d[2], d[1], d[0]);
        // G1107: A GAUGE TURNS ABOUT ITS TRUE-FRAME AXIS - G476's spinner rule.
        // The flight turns a gauge in the TRUE frame (poseRigid, G357: K R K^-1
        // on vertices stored as B^-1 v), so its axis is the raw direction,
        // normalised - through the positions map (B^-1, a shear on an oblique
        // pair) the attitude ball's roll axis sat a few degrees off the dial's
        // normal and was not unit length (a non-rigid quaternion). The
        // cockpit controls ride the same line (ctlMove) and keep dirM here: owed.
        const dirT = d => { const a = [-d[2], d[1], d[0]], L = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / L, a[1] / L, a[2] / L]; };
        const dirA = pt.kind === 'gauge' ? dirT : dirM;
        out2.ctl = { name: c.name,      // live crew: the anchors find it by name
                     ax: dirA(A.ax), drive: c.drive, sgn: c.sgn, k: c.k == null ? 1 : c.k };   // G371: k 0 is a slide-only part
        if (pt.kind === 'gauge') {
          // the law, as a table the flight can read without _panel_gen: a
          // `lin` hand sampled over its scale (reading in SI → clock degrees),
          // a `turn` hand as its period in SI, a switch / knob / key as its
          // travel, the ball and the cards by name
          Object.assign(out2.ctl, { law: c.law, gauge: c.gauge, hand: c.hand, units: c.units });
          if (pt.restC) out2.ctl.rest = +pt.restC.toFixed(6);   // A3: the captured pose, radians about ax
          const PGn = window.PANEL_GEN;
          if (c.law === 'lin' && PGn && c.gauge) {
            const facts = (window.CAGE_PANEL && window.CAGE_PANEL.last() && window.CAGE_PANEL.last().facts) || {};
            const S = PGn.scaleOf(c.gauge, c.units, facts);
            const H = PGn.FACES[c.gauge].hands.find(h => h.name === c.hand);
            const stops = [];
            for (let i = 0; i <= 24; i++) {
              const v = PGn.dispToSI ? PGn.dispToSI(S, S.min + (S.max - S.min) * (i / 24 * 1.04 - 0.02))
                      : (S.min + (S.max - S.min) * (i / 24 * 1.04 - 0.02)) / S.k;   // G442.3: the affine face (Fahrenheit)
              stops.push([+v.toFixed(6), +PGn.angleOf(c.gauge, H, v, c.units, facts).toFixed(3)]);
            }
            out2.ctl.stops = stops;
          }
          if (c.law === 'turn' && PGn && c.gauge) {
            const S = PGn.scaleOf(c.gauge, c.units, {});
            out2.ctl.perSI = c.per / S.k;              // one turn per this much SI
          }
          if (c.steps) out2.ctl.steps = c.steps;
          if (c.padR) out2.ctl.padR = c.padR;          // G2802: a small part's own pick pad (a breaker at a 16 mm pitch)
        }
        if (A.ax2) Object.assign(out2.ctl,
          { ax2: dirA(A.ax2), drive2: c.drive2, sgn2: c.sgn2, k2: c.k2 || 1 });
        if (A.slide) Object.assign(out2.ctl,
          { slide: dirM(A.slide), slideDrive: c.slideDrive,
            slideSgn: c.slideSgn == null ? 1 : c.slideSgn });
      }
      if (pt.kind === 'ctlLink' && pt.link) {
        // the two ends, in the model's axes, and WHICH SURFACE moves the far
        // one. The hinge itself is filled in below, once every surface part
        // has been measured — a link can be built before its own surface.
        out2.members = [{ pin: rotP(-pt.link.pin[2], pt.link.pin[1], pt.link.pin[0]),
                          tip: rotP(-pt.link.tip[2], pt.link.tip[1], pt.link.tip[0]) }];
        out2.linkSurf = pt.link.surf;
        out2.linkKind = pt.link.kind;
        // G326: a tailwheel steering run's NEAR end is on the castor's
        // steering arm — it yaws with the fork and rides the tailwheel node
        if (pt.link.pinCastor) out2.pinCastor = true;
      }
      parts.push(out2);
    }
    // G239: THE LINK'S FAR END RIDES A SURFACE'S HINGE. Second pass, because
    // the parts are built in the order they were found and a pushrod can be
    // reached before the aileron it pulls. Everything the viewer needs to
    // move that end is copied here — pivot, axis, drive, sign, travel and a
    // Fowler's slide — so app.js re-solves the rod from the same numbers the
    // surface itself turns by, and the two can never disagree.
    {
      const bySurf = {};
      for (const q of parts) if (q.surf) bySurf[q.surf] = q;
      for (const q of parts) {
        if (q.kind !== 'ctlLink' || !q.linkSurf) continue;
        const h = bySurf[q.linkSurf];
        if (!h) continue;
        q.hinge = { p: h.pivot, ax: h.axis, drive: h.drive, sgn: h.sgn,
                    k: h.k || 1, drive2: h.drive2 || null, sgn2: h.sgn2 || 0, k2: h.k2 || null,
                    slide: h.slide || null };
      }
    }
    // THE LIVE CREW (2026-09-11): whoever the crew layer marked flies as a
    // SKELETON. Everything the flown solve needs, in the frames app.js has:
    // `cageM` is the bake's own cage -> model map as one matrix, `figM` the
    // fig in the mount's frame, the solved chain locals, and per job the grip
    // anchor in its MOVING PART's flown frame (the part group sits at its
    // pivot with the model's axes, so: the anchor in model axes, less the
    // pivot) with the pole the editor chose, in the fig's frame.
    // (row-major, Matrix4.set's order; figM is toArray's column-major)
    const cageM = [0, BK[1], -BK[0], 0,  0, BK[3], -BK[2], 0,  1, 0, 0, 0,  0, 0, 0, 1];   // G337: rows of the same map
    const people = livePeople(inv, cageM);
    // the panel arc (session 4): the positions the light switches were
    // drawn in, which the flight's own switch state starts from
    const lights = {};
    try {
      const Pl = window.CAGE_UI && window.CAGE_UI.P;
      if (Pl) {
        lights.on = !!+Pl.lightOn;
        // G2796: a light the builder took off is OFF and named, so the flight
        // puts no load for it on the bus; a build with every light fitted
        // exports exactly what it always did (no `unfit` at all)
        const unfit = [];
        for (const k of ['taxi', 'beacon', 'land', 'nav', 'flood', 'instr', 'pedal', 'pax']) {
          const f = Pl['li_' + k + 'Fit'] == null || !!+Pl['li_' + k + 'Fit'];
          lights[k] = f ? (+Pl['li_' + k] || 0) : 0;
          if (!f) unfit.push(k);
        }
        if (unfit.length) lights.unfit = unfit;
        // G2808 (W7): the beacon's rate, which the flight flashed at a fixed 45 rpm (written only off the default)
        if (Pl.li_beaconRpm != null && +Pl.li_beaconRpm !== 45) lights.beaconRpm = +Pl.li_beaconRpm;
      }
    } catch (e) {}
    // G266.1: THE DRAWN TAIL, in the frame every baked vertex is in
    // (mount-local -> (-z, y, x) -> the pitch), so the game can measure the
    // gap between the drawn stab and the frame's stab nodes — the user's
    // own instrument ("measure the distance between the 3D tail and the
    // physics tail, and you'll have your key measurement")
    let tailRef = null, mainsRef = null;
    const vtx = (cx, cy, cz) => { const m = mapP(-cz, cy); return [m[0], m[1], cx]; };
    try {
      const sb = layerBounds('cageLayer:stab');
      if (sb) tailRef = vtx(0.5 * (sb.x0 + sb.x1), 0.5 * (sb.y0 + sb.y1), 0.5 * (sb.z0 + sb.z1));
      // ...and the drawn mains' contact, the point the calibration was
      // solved on: the gauge's own zero (it must read ~0 there, or the
      // gauge is wrong before the tail is)
      const G2m = window.CAGE_GEAR;
      const cm = G2m && G2m.contacts ? G2m.contacts.filter(c => c.st && !isSingle(c)) : [];
      if (cm.length) {
        const cx = cm.reduce((s, c) => s + c.p[0], 0) / cm.length,
              cy = cm.reduce((s, c) => s + c.p[1], 0) / cm.length,
              cz = cm.reduce((s, c) => s + c.p[2], 0) / cm.length;
        mainsRef = vtx(cx, cy, cz);
      }
    } catch (e) {}
    // G272: THE FOOTWELL, the crew layer's box re-expressed in the flown
    // craft frame. The editor's craft frame is the mount's (x lateral, aft
    // = -z, up = y); the flown one is model.grp's (aft = +x, up = y, lateral
    // = z), and between the two sits the bake's pitch — so the two corners
    // that fix it go through `vtx` like every other baked point, and the
    // box stays axis-aligned in the frame it is read in.
    let footwell = null, holes = [];
    try {
      // G279: the plate's cut-outs, each centre through the same map
      for (const h of (window.CAGE_CREW && window.CAGE_CREW.holes) || []) {
        const c = vtx(h.x, h.z, -h.y);
        holes.push({ x: +c[2].toFixed(4), y: +c[0].toFixed(4), z: +c[1].toFixed(4), r: h.r });
      }
      const fw = window.CAGE_CREW && window.CAGE_CREW.footwell;
      if (fw) {
        const top = vtx(0, fw.zTop, -fw.yLip), flo = vtx(0, fw.zFloor, -fw.yLip);
        footwell = { xHalf: fw.xHalf, yLip: +top[0].toFixed(3), zTop: +top[1].toFixed(3),
                     zFloor: +flo[1].toFixed(3) };
      }
    } catch (e) {}
    // G345: THE WEATHERING'S SOURCES, in the flown craft frame (x lateral,
    // y aft, z up — the record's shape is aeroSetHoles's): every engine
    // unit's exhaust exit and the pipe's direction where the engine layer
    // publishes one, every wheel's axle with its radius, the tyre's
    // half-width off the profile table, and which one is the third wheel.
    // A direction goes through the same map with the origin subtracted
    // out, so the bake's pitch turns it as it turns the points.
    let weather = null;
    try {
      const o0 = vtx(0, 0, 0);
      const pt = p => { const c = vtx(p[0], p[1], p[2]); return { x: +c[2].toFixed(4), y: +c[0].toFixed(4), z: +c[1].toFixed(4) }; };
      const dir = d => { const c = vtx(d[0], d[1], d[2]); const v = [c[2] - o0[2], c[0] - o0[0], c[1] - o0[1]];
        const l = Math.hypot(v[0], v[1], v[2]) || 1; return { dx: +(v[0] / l).toFixed(4), dy: +(v[1] / l).toFixed(4), dz: +(v[2] / l).toFixed(4) }; };
      const exhaust = [], wheels = [], engines = [];
      const E = window.CAGE_ENG;
      for (const u of (E && E.units) || []) {
        if (!u.exhaustAt) continue;
        exhaust.push(Object.assign(pt(u.exhaustAt), u.exhaustDir ? dir(u.exhaustDir) : { dx: 0, dy: 1, dz: 0 }));
      }
      // the thrust lines, for the cowl's cylindrical read
      const CL = window.CAGE_COWL;
      for (const u of (E && E.units) || []) {
        if (!u.at) continue;
        const CP = window.COWL_GEN && window.COWL_GEN.P, zFw = (E && +E.zFw) || 0;
        const len = (CL && +CL.len > 0) ? +CL.len : 1.0;
        const at = pt(u.at);
        engines.push(Object.assign(at, { r: 0.8, len: +(len + 0.3).toFixed(3),
          // G345.3: the cowl's crevices, in the flown craft frame (y aft)
          seam: +(at.y - zFw - (CP ? +CP.seamPos : 0.75) * len).toFixed(4),
          split: +(Math.PI * 0.5 * (1 - (CP ? +CP.partY : 0))).toFixed(4),
          seamOn: CP ? (+CP.seamOn ? 1 : 0) : 0 }));
      }
      const G3 = window.CAGE_GEAR, GG = window.GEAR_GEN, PU = window.CAGE_UI && window.CAGE_UI.P;
      const prof = (GG && GG.TYRE && GG.TYRE[Math.round((PU && PU.whProfile) || 0)]) || { hw: 0.40 };
      for (const c of (G3 && G3.contacts) || []) {
        if (!c.p) continue;
        const R = c.R || (c.st && c.st.R) || 0.2;
        // WS-236: the third wheel's own carcass where it has one (its station's view; absent = the mains')
        const pw = c.st && c.st.P && c.st.P.whProfile != null && GG && GG.TYRE ? (GG.TYRE[Math.round(+c.st.P.whProfile || 0)] || prof) : prof;
        wheels.push(Object.assign(pt(c.p), { R: +R.toFixed(4), hw: +(R * pw.hw).toFixed(4),
                                            kind: (c.st && c.st.leg === 3) ? 'T' : 'M' }));
      }
      if (exhaust.length || wheels.length)
        weather = { exhaust, wheels, engines, floor: footwell ? footwell.zFloor : null };
    } catch (e) {}
    // RETRACT-1 (futureDesigns/RETRACT-STUDY-2026-11.md §3.1): THE GEAR'S SWING, a retractable build's only (absent:
    // the snapshot is what it was, to the byte) - the gear layer's rule (CAGE_GEAR.swing: per unit the hinge, the axis,
    // the angle, in the layer's frame) carried to the flown model: the hinge through the capture's map as every pivot,
    // the axis in the TRUE model frame (x aft, y up, z port) - app.js conjugates the turn by the map (conjRot, G357).
    // No well is cut: the stowed unit lies inside the skin
    let gearSwing = null;
    try {
      const SW = window.CAGE_GEAR && window.CAGE_GEAR.swing;
      if (SW) {
        gearSwing = {};
        // G1: the whole CHAIN (the gear layer's foldChain) - the leg's axis and the twist, the turns in order, the
        // fraction - each direction in the true model frame (a vector's swap, no map: conjRot applies the map)
        const tv = k => [-k[2], k[1], k[0]];
        for (const key in SW) {
          const S = SW[key], h = S.hinge;
          gearSwing[key] = { hinge: rotP(-h[2], h[1], h[0]), leg: tv(S.leg), twist: S.twist,
                             turns: S.turns.map(T => ({ axis: tv(T.axis), ang: T.ang })), frac: S.frac };
        }
      }
    } catch (e) { gearSwing = null; }
    // RETRACT GM3 (WYSIWYG): THE ONE KINEMATICS' RECORD as the gear layer posed it (its frame: the cage's metres) and
    // the capture's map of that frame (rotP, linear: Mp p = rotP(-p.z, p.y, p.x)) - app.js poses every part with the
    // core's gearMechPose and carries each matrix through Mp (T' = Mp T Mp^-1), the very function the garage ran
    // WS-493: THE STATIC CONTROLS' GRIPS (the crew layer's spots: the hand brake lever, drawn into the cabin's bags), each
    // point off its own object's world matrix into the cage frame (the cockpit controls' pivots' road, axleC), then into
    // the model frame as a pivot is (rotP) - the flight puts an unseen pick pad there. None, no row (old payloads as they were)
    const ctlSpots = [];
    try {
      for (const sp of ((window.CAGE_CREW && window.CAGE_CREW.spots) || [])) {
        if (!sp || !sp.obj || !sp.obj.matrixWorld) continue;
        let vis = true; for (let q = sp.obj; q && q !== mount; q = q.parent) if (q.visible === false) vis = false;
        if (!vis) continue;
        sp.obj.updateWorldMatrix(true, false);
        const q = new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().multiplyMatrices(inv, sp.obj.matrixWorld));
        ctlSpots.push({ key: sp.key, p: rotP(-q.z, q.y, q.x).map(u => +u.toFixed(4)) });
      }
    } catch (e) {}
    let gearMech = null;
    try {
      const GM = window.CAGE_GEAR && window.CAGE_GEAR.mech;
      if (GM) {
        const e = [rotP(0, 0, 1), rotP(0, 1, 0), rotP(-1, 0, 0)];    // the images of the frame's x, y, z
        gearMech = { R: JSON.parse(JSON.stringify(GM)),
                     Mp: [e[0][0], e[1][0], e[2][0], e[0][1], e[1][1], e[2][1], e[0][2], e[1][2], e[2][2]] };
      }
    } catch (e) { gearMech = null; }
    return { cage: true, groups, mats, off, pitch: beta, parts,
             zRoot: 0, surfaces: null, cageM, people, lights, tailRef, mainsRef, footwell, holes,
             weather,
             // G2715 (CREW-SEATS): the job the crew layer seated (CAGE_CREW_JOB), as the payload was taken; none, no row
             // (after `weather`: GATE WEATHER reads "footwell, holes, weather" as one run - A0 L38c2)
             ...(window.CAGE_CREW && window.CAGE_CREW.job ? { crewJob: window.CAGE_CREW.job } : {}),
             ...(gearSwing ? { gearSwing } : {}),
             ...(gearMech ? { gearMech } : {}),          // RETRACT GM3
             ...(ctlSpots.length ? { ctlSpots } : {}),   // WS-493: the hand brake lever's grip (a pick)
             debris,                     // G1860: the static merge's non-member parts ([tag, bucket, v0, v1])
             ...(seatIds.length ? { seatFar } : {}),   // CABIN-FAR: the low seats, and which objects are seats
             layers,                     // G1859: the static vertices' layers and objects ([layer, bucket, v0, v1, object])
             // G357: the capture's map in the model's x-y plane (row-major
             // 2x2, the identity when no frame) — every rotation the flight
             // applies to a captured part is conjugated by it (app.js
             // poseRigid / conjRot), since it is a shear when the pose's
             // basis is oblique
             poseK: BK.slice() };
  };
  // ...and the view comes back, on the way out or on the way to a throw.
  // G3715 (COWL-RES): the flown visual is the EYE SHEET when a variant is on (_cage_ui.js eyeHold: the level-2 mesh
  // stashed for the capture, back before the view is) - the cockpit and the chase both fly it, the user's one visual
  const eyeHold = on => { try { const U = window.CAGE_UI; return !!(U && U.eyeHold && U.eyeHold(on)); } catch (e) { console.error('eye hold:', e); return false; } };
  const snapshot = spec => {
    try { eyeHeld++; eyeHold(true); return snapshotAt(spec); }
    finally { viewRestore(); }
  };
  // G680: THE SAME CAPTURE IN THREE TASKS (app.js syncBuildSteps, under the roll-out screen): the view neutralised
  // (a build), the snapshot, the view back (a build) - 1.2-1.9 s in one task on the click of "roll out". Its
  // caller drives it to the end (the finally is the view's way back, as above).
  function* snapshotSteps(spec) {
    try { if (viewNeutral()) yield 'view'; eyeHeld++; if (eyeHold(true)) yield 'eye'; const r = snapshotAt(spec); yield 'snapshot'; return r; }
    finally { viewRestore(); }
  }
  // THE FIT REPORT (G52, user: "the visual fit remains very approximate").
  // Frame vs visual, in numbers, in the model frame the pose shares (the
  // snapshot's `off` applied to the visual). Printed at every build & fly
  // so a misfit is a ROW, not a squint at the overlay. LE compares the
  // frame's derived leading edge against the outboard band of the visual
  // (|z| beyond 40% semispan is wing out there, nothing else is).
  const fitReport = (spec, vis) => {
    if (!vis || !vis.groups) return null;
    const RS = resolveSpec(JSON.parse(JSON.stringify(spec)));
    const fr = genFrame(RS.spec);
    const W2 = RS.spec.wing, cg0 = fr.cg0;
    // THE DATUM. The pose puts the visual at cg + off, and the frame's own
    // node coordinates are lattice (x = 0 at the firewall) — so the visual
    // reaches the lattice datum by + off + cg0, NOT by + off alone. Getting
    // this wrong reads every x row as a metre of misfit that is not there.
    // With gear.x measured (G52) off[0] reduces to zFw − cg0[0], so this sum
    // is exactly "x aft of the firewall" for every vertex.
    const ox = (vis.off ? vis.off[0] : 0) + cg0[0],
          oy = (vis.off ? vis.off[1] : 0) + cg0[1];
    // G54.2: the snapshot is pitch-calibrated; comparisons happen in the
    // DESIGN frame, so un-rotate each visual vertex by the baked pitch
    const vB = vis.pitch || 0, cV = Math.cos(vB), sV = Math.sin(vB);
    const uX = (x, y) => x * cV + y * sV, uY = (x, y) => -x * sV + y * cV;
    // frame: the WING is what compares honestly — the fuselage's extremes are
    // different PARTS on the two sides (the frame's forward node is an engine
    // mount, the visual's is a spinner tip), so those rows are labelled as
    // extents and read as trends, not as errors.
    let fy1 = -1e9, fz = 0, fx0 = 1e9, fx1 = -1e9;
    for (const n of fr.nodes) {
      fx0 = Math.min(fx0, n.p[0]); fx1 = Math.max(fx1, n.p[0]);
      fy1 = Math.max(fy1, n.p[1]);
      if (n.tag === 'WF' || n.tag === 'WR') fz = Math.max(fz, Math.abs(n.p[2]));
    }
    let vx0 = 1e9, vx1 = -1e9, vy1 = -1e9, vz = 0;
    for (const k in vis.groups) {
      const p = vis.groups[k].pos;
      for (let i = 0; i < p.length; i += 3) {
        const x = uX(p[i], p[i + 1]) + ox, az = Math.abs(p[i + 2]);
        vx0 = Math.min(vx0, x); vx1 = Math.max(vx1, x);
        vy1 = Math.max(vy1, uY(p[i], p[i + 1]) + oy); vz = Math.max(vz, az);
      }
    }
    // the outboard band is wing and nothing else; measure its LE and TE
    const band = 0.55 * vz;
    let vLE = 1e9, vTE = -1e9;
    for (const k in vis.groups) {
      const p = vis.groups[k].pos;
      for (let i = 0; i < p.length; i += 3)
        if (Math.abs(p[i + 2]) > band) {
          const x = uX(p[i], p[i + 1]) + ox;
          if (x < vLE) vLE = x;
          if (x > vTE) vTE = x;
        }
    }
    // the frame's wing at that same station, sweep included
    const yB = band, sw = Math.tan((W2.sweep || 0) * Math.PI / 180);
    const ch = W2.chord * (1 - (1 - W2.taper) * (yB / Math.max(0.01, vz)));
    const fLE = W2.xLE + sw * yB;
    // the BOOM at its midpoint (G54): the path between the measured
    // endpoints is the shape family's exponent — this row is what said
    // "diverging from the passenger pillar onwards" in numbers
    const fu2 = RS.spec.fuse;
    const SHP2 = (typeof GEN_SHAPES !== 'undefined' && GEN_SHAPES[fu2.shape])
               || { taper: 1 };
    const tE = Math.pow(0.5, SHP2.taper);
    const xMid = fu2.boxRear + (fu2.tailArm - fu2.boxRear) * 0.5;
    const PR = Array.isArray(fu2.profile) && fu2.profile.length >= 2
             ? fu2.profile : null;
    const pAt = (t2) => {                    // profile row at t2 (G54.1)
      let a = PR[0], b = PR[PR.length - 1];
      for (let i = 1; i < PR.length; i++)
        if (PR[i].t >= t2) { b = PR[i]; a = PR[i - 1]; break; }
      const u = Math.max(0, Math.min(1,
        (t2 - a.t) / Math.max(1e-6, b.t - a.t)));
      return { yb: a.yb + (b.yb - a.yb) * u, yt: a.yt + (b.yt - a.yt) * u };
    };
    const fBelly = PR ? pAt(0.5).yb : -0.02 + (fu2.tailBot + 0.02) * tE;
    const fDeck = PR ? pAt(0.5).yt
                : RS.spec.cab.h + (fu2.tailTop - RS.spec.cab.h) * tE;
    let vBelly = 1e9, vDeck = -1e9;
    for (const k in vis.groups) {
      const p = vis.groups[k].pos;
      for (let i = 0; i < p.length; i += 3) {
        if (Math.abs(uX(p[i], p[i + 1]) + ox - xMid) > 0.15 ||
            Math.abs(p[i + 2]) > 0.5) continue;
        const y = uY(p[i], p[i + 1]) + oy;
        if (y < vBelly) vBelly = y;
        if (y > vDeck) vDeck = y;
      }
    }
    const row = (part, f, v) => ({ part, frame: +f.toFixed(2),
      visual: +v.toFixed(2), delta: +(v - f).toFixed(2) });
    const out = [
      row('semispan (m)', fz, vz),
      row('wing LE @ outboard', fLE, vLE),
      row('wing TE @ outboard', fLE + ch, vTE),
      row('top y (fin apex vs skin)', fy1, vy1),
      row('extent fwd (mount vs spinner)', fx0, vx0),
      row('extent aft (post vs rudder TE)', fx1, vx1),
    ];
    if (vBelly < 1e8) out.push(
      row('boom belly @ mid (' + (PR ? 'profile' : fu2.shape) + ')',
          fBelly, vBelly),
      row('boom deck @ mid', fDeck, vDeck));
    // THE TAIL CHECK (G54.2, user: "run a check comparing the coordinates
    // of the tail... would you get confused with the plane's resting
    // position?"). Three layers, so the failing one NAMES itself:
    //  1 IDENTITY  — resolved spec vs the cage's own contacts. A gating
    //    failure on this build (missing ring, odd wheel count) shows as a
    //    non-zero delta here and NOWHERE else.
    //  2 STANCE    — the deck angle the resolved wheels imply vs the one
    //    the cage's contacts imply. Equal identities force equal angles.
    //  3 SETTLED   — a real sim settle: the pitch the physics reaches and
    //    the tailwheel's height over ground. THIS is where suspension
    //    asymmetry (soft mains compressing more than the tail leg) or any
    //    resting-position confusion becomes a number.
    try {
      const M2 = measure(), R2 = RS.spec, D2R = 180 / Math.PI;
      const deckOf = (gx, gy2, cR, tx, ty, tR) =>
        Math.atan2((ty - tR) - (gy2 - cR), tx - gx) * D2R;
      if (typeof M2.twY === 'number' && R2.gear.twY != null) {
        out.push(row('IDENT TW x: resolved vs cage', R2.gear.twX, M2.twX));
        out.push(row('IDENT TW y: resolved vs cage', R2.gear.twY, M2.twY));
      }
      if (typeof M2.gearY === 'number' && R2.gear.y != null)
        out.push(row('IDENT mains y: resolved vs cage', R2.gear.y, M2.gearY));
      if (typeof M2.twY === 'number' && typeof M2.gearY === 'number')
        out.push(row('STANCE deck deg: resolved vs cage',
          deckOf(R2.gear.x, R2.gear.y, R2.gear.contactR,
                 R2.gear.twX, R2.gear.twY, R2.gear.twR),
          deckOf(M2.gearX, M2.gearY, M2.contactR, M2.twX, M2.twY,
                 M2.twR || R2.gear.twR)));
      const def2 = buildGen(JSON.parse(JSON.stringify(spec)));
      const sim2 = makeSim(def2, null); sim2.reset(0);
      for (let i = 0; i < 300; i++) sim2.step(1 / 60);
      const ix = {}; def2.nodes.forEach((n, i) => {
        if (n.tag && !(n.tag in ix)) ix[n.tag] = i; });
      const agl = t => ix[t] === undefined ? NaN
        : sim2.p[ix[t] * 3 + 1] - (def2.nodes[ix[t]].r || 0);
      const axv = sim2.axes();
      out.push(row('SETTLED TW over ground (want 0)', 0, agl('TW')));
      out.push(row('SETTLED mains over ground (want 0)', 0,
        Math.min(...['AXLEL', 'AXLER', 'AXLEC'].map(agl).filter(v => isFinite(v)))));   // (MONOWHEEL: AXLEC)
      // the BODY AXIS (noseFrame→tailMid) is itself inclined in the
      // design frame — the settled axis pitch equals stance MINUS that
      // inclination. Comparing raw axis pitch to stance is the trap
      // that hid the G54.2 rotation for three rounds: name both.
      const mean = ids => {
        const a = Array.isArray(ids) ? ids : [ids];
        let sx = 0, sy = 0;
        for (const i of a) { sx += def2.nodes[i].p[0]; sy += def2.nodes[i].p[1]; }
        return [sx / a.length, sy / a.length];
      };
      const nF = mean(def2.refs.noseFrame), tM = mean(def2.refs.tailMid);
      const phiAxis = Math.atan2(tM[1] - nF[1], tM[0] - nF[0]) * D2R;
      const builtDeck = (typeof M2.twY === 'number' &&
                         typeof M2.gearY === 'number')
        ? deckOf(M2.gearX, M2.gearY, M2.contactR, M2.twX, M2.twY,
                 M2.twR || R2.gear.twR) : NaN;
      out.push(row('AXIS inclination deg (design)', 0, phiAxis));
      out.push(row('SETTLED axis pitch vs predicted (stance − axis)',
        builtDeck - phiAxis,
        Math.atan2(-axv[0][1], Math.hypot(axv[0][0], axv[0][2])) * D2R));
    } catch (e3) {
      out.push({ part: 'TAIL CHECK THREW', frame: 0, visual: 0,
                 delta: String(e3.message).slice(0, 40) });
    }
    return out;
  };
  window.CAGE_JOIN = {
    export: () => cageJoinSpec(window.CAGE_UI.P, measure(), tables()),
    // read AFTER export: measure() is what fills it
    errors: () => ERRS.slice(),
    notes: () => NOTES.slice(),
    snapshot, snapshotSteps, fitReport, viewHold, viewRelease,   // G680: the capture in tasks; the view held for parked.js's batch
    mount: joinMount,                // G216: the craft root, for the editor
    // G2715 (CREW-SEATS): the live crew's records now, on a given map (app.js fsPeople: a stop's new passengers)
    livePeople: (cageM, only) => { const m = joinMount(); if (!m) return []; m.updateMatrixWorld(true); return livePeople(new THREE.Matrix4().copy(m.matrixWorld).invert(), cageM, only); },
  };
  // THE BUTTON IS GONE (G65, user: "there's an intermediate step to build...
  // It's one too much"). `build & fly` did three things — export through this
  // table, freeze the visual, hand the result to the save pipeline — and then
  // closed the editor onto a stand whose only reason to exist was that the
  // plaque was hidden behind the panel. All three are still done, by
  // app.js's `syncBuild`, which runs as a STEP inside the two operations that
  // actually need a committed build: running a bench test, and rolling out.
  // What is left here is the table and the measurements, which is what this
  // file was always for.
})();
