// CAGE2 GENERATOR — parametric rebuild of templatePlaneProcedural_{0,1,2}.
//
// NOT a throwaway any more, and the header used to say it was: these files are
// git-tracked (they always were — see G12.3 v11), this one carries the SPEC
// BOUNDARY the game's `spec.cage` is defined against (G21), and it contains no
// reference to THREE at all, which is what makes it a `src/core` module in
// waiting rather than a prototype. Still out of MANIFEST until the fuselage
// graduates into the game; when it does, split it before it grows further.
//
// THE MODEL. One closed all-quad control cage for Catmull-Clark, built as a
// STATION x LEVEL lattice. Nose at +z, tail at -z, y up, x mirrored.
//
//   LEVELS are the aeroplane's longitudinal feature lines, present on every
//   ring from the tail cap to wherever the line terminates:
//     keel, floor, waist (the widest line, y const), waistband top (y const —
//     a painted stripe must be straight), ceiling, roof
//   plus two derived GUARD lines (step 2) that pin Catmull-Clark:
//     waistG = lerp(waist, floor, gWaistT), bandG = lerp(band, ceil, gBandT)
//     — full-3D lerps, on every ring including caps, slope and centre chain.
//
//   STATIONS are anatomy: tail cap, tailpost, boom, passenger pillar, pax
//   bay(s), cabin pillar, pilot bay, window ring, A-pillar, windshield, cowl,
//   nose ring, nose cap. Pillars are TIGHT RING PAIRS; step 2 adds guard
//   rings as constant-t lerps of the two rings bounding their bay.
//
//   THE WINDSHIELD is not a special surface: the global lines continue onto a
//   slanted plane. Glass sits between the waistband line and the ceiling line
//   — the same rails the side windows use — the A-pillar is a full ring whose
//   upper half lies on the slope, and the waistband flows around the
//   windshield base. Forward of it the upper levels fold onto the centreline
//   chain; the cowl is a flat deck at waist level (no roof, no ceiling).
//
// Derivation rules measured off the reference (each verified to ~1e-5):
//   band x  = Ww - bandXFrac*(Ww - Wr)          bandXFrac 0.081740
//   ceil x  = Ww - ceilXFrac*(Ww - Wr)          ceilXFrac 0.939852
//   floor   = designed y; x,z lerped along the keel->waist wall
//   guards  = pure lerps (gWaistT 0.269721, gBandT 0.019837, per-bay t table)
//
// STEPS: 0 = zone cage (keel/waist/roof), 1 = + pillar twins + floor/ceiling/
// waistband rails, 2 = + guard rings + guard levels (the CC control mesh).
// Vertex sets nest across steps exactly as the reference files do.

'use strict';

// ---------------------------------------------------------------------------
// the template fiche — every number measured off templatePlaneProcedural_2
// ---------------------------------------------------------------------------
const CAGE_DEFAULT = {
  waistY: 0.091103,
  bandY: 0.153652,
  bandXFrac: 0.081740,
  ceilXFrac: 0.939852,
  gWaistT: 0.269721,
  gBandT: 0.019837,

  cabin: { halfW: 0.554104, roofHalfW: 0.431009, roofY: 1.0,
           keelY: -0.921275, ceilY: 0.939850, floorY: -0.497590 },

  // window ring: the windshield sill is narrower than the body
  ring: { z: 2.585791, waistHalfW: 0.531061, keelY: -0.915322,
          ceilY: 0.945212, floorY: -0.475468 },

  pilot: { len: 0.662567, guardT: 0.0410328 },       // pilCabB -> ring
  cabinPillarW: 0.100000,                            // 1.823224 -> 1.923224
  pax:   { count: 1, len: 1.756670, guardTA: 0.0199222, guardTB: 0.9767545 },
  paxPillarW: 0.075041,                              // -0.008487 -> 0.066554

  // aft-cabin section (where the boom leaves the cabin). A/B are the pillar's
  // two rings; keel and floor lean through the band, roof and ceiling do not.
  aft: { roofY: 0.677945, ceilY: 0.637167,
         keelYA: -0.646919, floorYA: -0.343252,
         keelYB: -0.656475, floorYB: -0.348627 },

  boom: { len: 3.983966, guardTA: 0.0071424, guardTB: 0.9902325 },

  tail: { len: 0.169815, midT: 0.531385, halfW: 0.053446,
          roofY: 0.5, keelY: -0.077750, ceilY: 0.469925, floorY: -0.023068 },

  // windshield assembly. front = the frame columns (planar base ring below
  // the waist); aft = the A-pillar's aft edge (a full ring, upper half on the
  // slope); chain = the centreline columns the slope folds onto.
  ws: {
    guardT: 0.9066628,                               // ring -> aft, step 2
    aft: { roofZ: 2.627455,
           ceil:  { y: 0.945632, z: 2.664685 },
           bandZ: 3.282856,
           waist: { x: 0.529256, z: 3.336194 },
           floorY: -0.425921,
           keel:  { y: -0.829859, z: 3.334202 } },
    front: { roofZ: 2.667615,
             ceil:  { y: 0.945700, z: 2.710438 },
             bandZ: 3.321350,
             waist: { x: 0.528965, z: 3.379546 },
             floorY: -0.417930,
             keelY: -0.816075 },
    chain: { ceil: { y: 0.945700, z: 2.839737 },
             bandZ: 3.834546,
             waistZ: 3.938426 },
  },

  // TOP SHAPE. round 0 = the box template (bit-identical path, guarded by the
  // fit). round 1 = the upper half of every ring lies on an ELLIPTICAL ARC
  // from the waist to a crown at roofY: ceil and roofF become arc samples at
  // angCeil/angRoof degrees, roofC becomes the crown. This is "relaxing the
  // rings": the ceiling loop stops hugging the roof (which is what held it
  // flat under CC) and the dome emerges. comp inflates the control points so
  // the CC limit surface lands on the intended arc (~3-5% for this spacing).
  // The waistband pair is NOT relaxed — the sill edge stays crisp, which is
  // what a bubble canopy on a round fuselage looks like. bubble 1 swaps the
  // ceiling-band and windshield top-frame materials to glass so the canopy
  // reads as one dome of glass from sill to crown.
  top: { round: 0, angCeil: 52, angRoof: 76, comp: 1.045, bubble: 0 },

  // crease weights per edge family (step 'crease' only). These replace the
  // guard-loop layer: same step-1 geometry, sharpness as a tag. >=1 = fully
  // sharp for that many subdivision levels, fractional = softer.
  // DISCIPLINE (G12.3 v3): crease lines must not cross — every crossing
  // pins a corner vertex and reads as a kink. So pillars default to 0 (the
  // tight ring PAIR holds them, the template's own mechanism), the rails
  // carry INTEGER weights, and window frames never touch the rails.
  crease: { pillar: 0, sill: 2, band: 1, ceil: 1, frame: 2, cap: 2,
            frontCap: 0.3, keel: 0 },      // G362: the keel crease is a choice, off by default

  // nose: designed per level; twin = pillarFront's aft ring. yC/zC are the
  // centre-column variants where the ring is not planar.
  nose: {
    twin: { deck:  { x: 0.527526, z: 3.994212, zC: 4.002276 },
            floor: { x: 0.529980, y: -0.368611, z: 3.992354 },
            keel:  { x: 0.312862, y: -0.706156, z: 3.990909,
                     yC: -0.708920, zC: 3.993562 } },
    ring: { deck:  { x: 0.527223, z: 4.025818, zC: 4.029000 },
            floor: { x: 0.527223, y: -0.364353, z: 4.023570,
                     yC: -0.365537, zC: 4.026767 },
            keel:  { x: 0.310118, y: -0.698364, z: 4.021821,
                     yC: -0.701709, zC: 4.025031 } },
  },
};

// band materials by bay pattern; bands named by their upper level
const CAGE_MAT = {
  plain: { roof: 'body', ceilB: 'ceilingLoop', glass: 'body', bandG: 'body',
           band: 'waistband', waistG: 'body', door: 'body',
           floorB: 'floorLoop', belly: 'body' },
  pax:   { roof: 'skyWindows', ceilB: 'ceilingLoop', glass: 'pasengerWindow',
           bandG: 'pasengerWindow', band: 'waistband', waistG: 'body',
           door: 'body', floorB: 'floorLoop', belly: 'body' },
  pilot: { roof: 'skyWindows', ceilB: 'ceilingLoop', glass: 'pilotWindow',
           bandG: 'pilotWindow', band: 'waistband', waistG: 'body',
           door: 'body', floorB: 'floorLoop', belly: 'body' },
  // THE TAPER (G26 v2, user: "invent a new color for it") — a proper
  // section like cabin and boom: its whole body reads 'taper' while the
  // painted longeron rails (waistband / ceiling / floor loops) run
  // through, exactly as they do on every other section
  taper: { roof: 'taper', ceilB: 'ceilingLoop', glass: 'taper',
           bandG: 'taper', band: 'waistband', waistG: 'taper',
           door: 'taper', floorB: 'floorLoop', belly: 'taper' },
};
const CAGE_PILLAR = m => ({ roof: m, ceilB: m, glass: m, bandG: m, band: m,
                            waistG: m, door: m, floorB: m, belly: m });
// pillar test: uniform band AND a pillar-family name — the taper
// section's body is uniform too, but it is a SECTION, not a mechanism
const isPillarMat = mat => mat.roof === mat.glass && mat.roof === mat.belly
  && /^pillar/.test(mat.roof);

// ---------------------------------------------------------------------------
// THE SURFACE FIELD (G66) — the rail index every skin vertex carries
// ---------------------------------------------------------------------------
// The cage's RINGS are the formers and its LEVELS are the longerons, so the
// lattice IS the structure and a material system needs no UV unwrap: it needs
// the lattice's own coordinate, in metres. Every vertex carries
//
//   aStruct = [ sL, sC, st, lv ]
//     sL  metres along the body on the waist rail, 0 at the FIREWALL, +AFT
//         (laps face aft: a seam's direction is the airflow's)
//     sC  metres around the section, 0 ON THE WAIST RAIL, + upward
//     st  station coordinate: integer = a structural ring, fraction = inside
//         a bay
//     lv  level coordinate:  integer = a structural rail, fraction = a guard
//
// sC and lv are per-LEVEL, so the +x and -x halves carry IDENTICAL values.
// That is not a simplification, it is forced: P() welds by position with x
// snapped to 0, so the roof-crown and keel chains are SHARED between the two
// halves and a wrapping coordinate would be double-valued there. The tile
// therefore mirrors across the spine and the keel — which is how a fabric
// aeroplane is actually covered, two halves with a seam and a tape down each
// centreline. ANY FUTURE NON-MIRROR-SYMMETRIC SURFACE COORDINATE BREAKS THIS
// SILENTLY, as a smear rather than an error.
//
// GUARDS ARE NOT STRUCTURE. The `name + '+g'` rings and the waistG/bandG
// levels exist to pin Catmull-Clark, not because an aeroplane has a former
// there — so they take FRACTIONAL coordinates and nothing is ever drawn on
// them. That is what lets an alloy fuselage carry 0.45 m frames on a cage
// whose rings are 1.2 m apart, without adding a single vertex.
const CAGE_LVI_BASE = { keel: 0, floor: 1, waist: 2, band: 3, ceil: 4, roof: 5,
  ridge: 0.25, fluteO: 0.5, chine: 0.75 };             // (HULL-B39: a fluted hull's bottom levels - guards' fractions)
const cageLvIndex = S => ({
  ...CAGE_LVI_BASE,
  waistG: 2 - (S.gWaistT || 0),      // lerp(waist -> floor, gWaistT)
  bandG:  3 + (S.gBandT || 0),       // lerp(band  -> ceil,  gBandT)
});

// ---------------------------------------------------------------------------
// resolve: spec -> ordered rings + bays + windshield/nose specials
// ---------------------------------------------------------------------------
function lerpLv(a, b, t) {
  const o = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t,
              z: a.z + (b.z - a.z) * t };
  if (a.yC != null || b.yC != null || a.zC != null || b.zC != null) {
    const ay = a.yC != null ? a.yC : a.y, by = b.yC != null ? b.yC : b.y;
    const az = a.zC != null ? a.zC : a.z, bz = b.zC != null ? b.zC : b.z;
    o.yC = ay + (by - ay) * t; o.zC = az + (bz - az) * t;
  }
  return o;
}
function lerpRing(A, B, t, name) {
  const lv = {};
  for (const k in A.lv) if (B.lv[k]) lv[k] = lerpLv(A.lv[k], B.lv[k], t);
  return { name, kind: A.kind, lv };
}

function cageResolve(S) {
  const c = S.cabin, W = c.halfW, Wr = c.roofHalfW;
  const bandX = (ww, wr) => ww - S.bandXFrac * (ww - wr);
  const ceilX = (ww, wr) => ww - S.ceilXFrac * (ww - wr);
  const TOP = S.top || { round: 0 };

  // blend a ring's upper (and, with botRound, lower) levels onto the
  // waist->crown arcs. Operates on the box-built lv IN PLACE; round 0
  // touches nothing. comp is faded in with sin(theta) so the waist stays
  // exactly at Ww and only the dome inflates against CC shrinkage.
  // Round top + round bottom = the full oval tube (sailplane pod, bizjet).
  function roundTop(lv, Ww, roofY, Wk, keelY, yWr, yBr, rBo, rTo) {
    // yWr/yBr: the ring's OWN waist/band heights (the ride, below) —
    // callers without them get the global line, exactly as before
    const yW = yWr != null ? yWr : S.waistY;
    const yB = yBr != null ? yBr : S.bandY;
    // rBo: a ring's OWN bottom roundness (the round body's front, aeroRound) - absent = the shell's
    const rT = rTo != null ? rTo : (TOP.round || 0), rB = rBo != null ? rBo : (TOP.botRound || 0);
    const arcTo = (ww, half, deg) => {
      const th = deg * Math.PI / 180;
      const k = 1 + (TOP.comp - 1) * Math.sin(th);
      return { x: ww * Math.cos(th) * k,
               y: yW + half * Math.sin(th) * k };
    };
    const mix = (l, p, r, useYC) => {
      l.x = l.x + (p.x - l.x) * r;
      if (useYC) { if (l.yC == null) { l.yC = l.y; l.zC = l.z; }
                   l.yC = l.yC + (p.y - l.yC) * r; }
      else l.y = l.y + (p.y - l.y) * r;
    };
    const topH = roofY - yW;
    if (rT && topH > 1e-6) {
      mix(lv.roof, arcTo(Ww, topH, 90), rT, true);       // crown (centre col)
      mix(lv.roof, arcTo(Ww, topH, TOP.angRoof), rT);
      mix(lv.ceil, arcTo(Ww, topH, TOP.angCeil), rT);
      const bt = Math.min(0.99, (yB - yW) / topH);
      const bx = Ww * Math.sqrt(1 - bt * bt);
      lv.band.x = lv.band.x + (bx - lv.band.x) * rT;     // band: x only
    }
    const wk = Wk != null ? Wk : Ww;
    const botH = (keelY != null ? keelY : lv.keel.y) - yW;   // < 0
    if (rB && botH < -1e-6) {
      mix(lv.keel, arcTo(wk, botH, 90), rB, true);       // bottom crown
      mix(lv.keel, arcTo(wk, botH, TOP.angRoof), rB);
      mix(lv.floor, arcTo(wk, botH, TOP.angCeil), rB);
    }
    return lv;
  }

  function fullRing(name, z, d) {
    const Wk = d.Wk != null ? d.Wk : d.Ww;
    // THE WAIST RIDES ITS EDGES (G28, user): the waistline is a GLOBAL
    // height, and a ring whose own span does not contain it used to let
    // the waist (and the band above it) leave the body — a low waistline
    // ran straight on under the tail cone. Now the two levels slide along
    // the ring's own vertical edges and stop against their neighbours:
    // the waist stays between keel and ceiling, the band between waist
    // and ceiling, and the floor tucks under a waist that comes down to
    // it. Inactive wherever the global line already fits inside the ring
    // — the template and the jodel default are bit-identical (FIT + the
    // displayed-mesh hash both checked).
    // T2.1: a FRAME may carry its own waist height (d.waistY) — the band
    // rides it at the global band height; absent = the global line
    const eps = 0.03 * Math.max(1e-6, d.roofY - d.keelY);
    const wY0 = d.waistY != null ? d.waistY : S.waistY;
    const bY0 = d.waistY != null ? S.bandY + (d.waistY - S.waistY) : S.bandY;
    const yW = Math.min(Math.max(wY0, d.keelY + 2 * eps),
                        d.ceilY - 2 * eps);
    const yB = Math.min(Math.max(bY0, yW + eps), d.ceilY - eps);
    const yF = Math.min(d.floorY, yW - eps);
    const wallT = (yF - d.keelY) / (yW - d.keelY);
    const lv = {
      roof:  { x: d.Wr, y: d.roofY, z },
      ceil:  { x: ceilX(d.Ww, d.Wr), y: d.ceilY, z },
      band:  { x: bandX(d.Ww, d.Wr), y: yB, z },
      waist: { x: d.Ww, y: yW, z },
      floor: { x: Wk + (d.Ww - Wk) * wallT, y: yF, z },
      keel:  { x: Wk, y: d.keelY, z },
    };
    // BOOM-ROUND (proto 17 Nov, the Virus: "the transition from a square section to a round section ... transition
    // smoothly into a round boom"): along the boom (aft of the boom's first ring) the top and bottom roundness ease from
    // the shell's to S.boomRound, full by the share S.boomRoundAt of the boom (smoothstep). Absent (0): as ever, to the bit
    let rBo = d.botRound, rTo = null;
    if (S.boomRound > 0 && typeof zPaxA === 'number' && typeof zCap === 'number' && z < zPaxA - 1e-6 && zPaxA > zCap) {
      const t = Math.min(1, Math.max(0, (zPaxA - z) / (zPaxA - zCap)) / Math.max(0.05, S.boomRoundAt || 0.5)), e = t * t * (3 - 2 * t);
      const r0T = TOP.round || 0, r0B = rBo != null ? rBo : (TOP.botRound || 0), R = Math.min(1, S.boomRound);
      rTo = r0T + (R - r0T) * e; rBo = r0B + (R - r0B) * e;
    }
    return { name, kind: 'full',
             lv: roundTop(lv, d.Ww, d.roofY, Wk, d.keelY, yW, yB, rBo, rTo) };
  }

  const rings = [], bays = [];
  const add = (R, bay) => { rings.push(R); bays.push(bay || null); };

  // bubble: the ceiling band joins the glass, so the canopy is glass from
  // the sill guard to the crown (skyWindows already reads as glazing)
  const MATS = TOP.bubble
    ? { pax:   { ...CAGE_MAT.pax, ceilB: 'pasengerWindow' },
        pilot: { ...CAGE_MAT.pilot, ceilB: 'pilotWindow' } }
    : CAGE_MAT;
  // skylight: the roof strip (skyWindows) is optional and has an EXTENT,
  // counted in window bays from the front (pilot bay = rank 0, then pax
  // bays going aft). Uncovered bays get plain body — and the win marks
  // below follow the materials, so the outlines always trace the REAL
  // glass: bubble+sky = one door-to-door arch per bay, sky only = side
  // windows + per-bay skylights, bubble only = taller side windows,
  // neither = the box sides. (Defaults sky on, ext all = the template.)
  const GL = S.glaze || { sky: 1, ext: 9 };
  const roofFor = rank =>
    (GL.sky && rank < GL.ext) ? MATS.pilot.roof : 'body';
  const matPilot = { ...MATS.pilot, roof: roofFor(0) };
  const matPax = i => ({ ...MATS.pax, roof: roofFor(S.pax.count - i) });
  // G3511: AN OPEN SECTION is plain skin (an open cockpit has no side
  // windows, no skylight, no door) and carries `openAs`, which the post-pass
  // below (openBays) turns into the two coaming rings and the open sub-bay
  const OPN = S.open || null;
  const paxOpen = i => !!(OPN && OPN.pax[i]);
  const matPaxO = i => paxOpen(i) ? CAGE_MAT.plain : matPax(i);
  const openBays = () => {
    if (!OPN) return;
    for (let i = rings.length - 2; i >= 0; i--) {
      const b = bays[i];
      if (!b || !b.openAs) continue;
      const A = rings[i], B = rings[i + 1];
      const za = (A.lv.waist || A.lv.keel).z, zb = (B.lv.waist || B.lv.keel).z;
      const L = Math.max(1e-6, zb - za);
      // the decking kept at each end; the opening keeps a tenth of the bay
      const tA = Math.min(0.45, OPN.aft / L);
      const tB = Math.max(tA + 0.1, 1 - OPN.fore / L);
      const aOn = tA > 1e-3, bOn = tB < 1 - 1e-3;
      // the bay's own entry is the decking aft of the opening, or the
      // opening itself when it starts at the aft ring; the bay's guards are
      // a step-2 device (the crease step the game draws has none)
      const tag = b.openAs;
      delete b.openAs; b.guards = null;
      const add2 = [], bay2 = [];
      if (aOn) { add2.push(lerpRing(A, B, tA, tag + 'OpenA')); bay2.push({ mat: b.mat, open: tag }); }
      else b.open = tag;
      if (bOn) { add2.push(lerpRing(A, B, tB, tag + 'OpenB')); bay2.push({ mat: b.mat }); }
      rings.splice(i + 1, 0, ...add2);
      bays.splice(i + 1, 0, ...bay2);
    }
  };

  const zPaxB = S.ring.z - S.pilot.len - S.cabinPillarW
              - cagePaxSum(S) - (S.pax.count - 1) * S.paxPillarW;
  const zPaxA = zPaxB - S.paxPillarW;
  // THE TAPER (G26): a dedicated tightening section between the aft
  // cabin pillar and the boom — the contraction stops living on the
  // passenger pillar. A PROPER SECTION like cabin and boom (user v2):
  // EXPLICITLY present or absent (spec.taper, not a zero length), its
  // own materials, and GATED BY ITS OWN PILLAR at the aft end — every
  // section sits between pillars. ADDITIVE lengths throughout.
  // In rod mode the tightening carries NO SKIN (user ruling): the
  // pillar and bay never emit — the taper is the truss's span only.
  // ...AND IN ROD MODE IT EATS INTO THE BOOM (G189, the user: "the taper
  // section should rather eat into the length of the boom than adding
  // length to the plane. It's mostly used for struts to the rod boom, and
  // the rod still goes to the aft bulkhead"). The truss wraps the first
  // taperLen of a tube that runs from the bulkhead anyway, so its span is
  // carved out of boomLen rather than pushed onto the tail: zPost and zCap
  // stay where boomLen alone puts them (the spec clamps taperLen under it).
  // A LOFTED taper is a real skinned section between two pillars and keeps
  // adding its length, as every section does (user ruling: rod only).
  const TAP = S.taper && S.taper.len > 0 ? S.taper : null;
  // HULL-B23: ON A HULL THE ROD'S TAPER IS A SKINNED, BUOYANT SECTION (the user: "the taper section, which could fit a
  // rod very nicely ... you would put a buoyant fuselage on top of that thing ... the taper section would become this
  // buoyant taper section if the flying boat hull and fuselage has been selected"): lofted between its own pillars as
  // without a rod - the hull's V on its rings, so the water reads it - and the rod leaves from its aft ring
  const HTAP = !!(TAP && S.rod && !S.rod.twin && S.hullTaper);
  const tpW = TAP && (!S.rod || HTAP)
    ? (S.pillarW > 0 ? S.pillarW : S.paxPillarW) : 0;
  const zTaperA = zPaxA - (TAP && (!S.rod || HTAP) ? TAP.len : 0);   // fwd end of taper pillar
  const zTaperP = zTaperA - tpW;                 // aft ring of taper pillar
  const zPost = zTaperP - S.boom.len;
  const zCap  = zPost - S.tail.len;

  const tailD = { Ww: S.tail.halfW, Wr: S.tail.halfW, roofY: S.tail.roofY,
                  ceilY: S.tail.ceilY, floorY: S.tail.floorY, keelY: S.tail.keelY };
  const aftDA = { Ww: W, Wr, roofY: S.aft.roofY, ceilY: S.aft.ceilY,
                  floorY: S.aft.floorYA, keelY: S.aft.keelYA };
  const aftDB = { Ww: W, Wr, roofY: S.aft.roofY, ceilY: S.aft.ceilY,
                  floorY: S.aft.floorYB, keelY: S.aft.keelYB };
  const cabD  = { Ww: W, Wr, roofY: c.roofY, ceilY: c.ceilY,
                  floorY: c.floorY, keelY: c.keelY };
  // THE FRAMES (T2.1): a frame's deviation (S.frames[k].d, all 0 = follow)
  // rides onto the dim set its rings are built from — top moves roof+ceil,
  // bottom keel+floor, the waist its own line, widths per level. dimF(d)
  // with a zero deviation is the same dims (fit identity).
  const FR = S.frames || {};
  const fdev = k => FR[k] ? FR[k].d : null;
  const dimF = (d, k, dd) => {
    const f = dd || fdev(k);
    if (!f) return d;
    const Wk0 = d.Wk != null ? d.Wk : d.Ww;
    return { ...d, roofY: d.roofY + f.topY, ceilY: d.ceilY + f.topY,
             keelY: d.keelY + f.botY, floorY: d.floorY + f.botY,
             Wr: d.Wr + f.topW, Ww: d.Ww + f.waistW, Wk: Wk0 + f.botW,
             waistY: (d.waistY != null ? d.waistY : S.waistY) + f.waistY };
  };
  const ringD0 = { Ww: S.ring.waistHalfW, Wk: W, Wr,
                   roofY: S.ring.roofY != null ? S.ring.roofY : c.roofY,
                   ceilY: S.ring.ceilY, floorY: S.ring.floorY, keelY: S.ring.keelY };
  const cabPilD = dimF(cabD, 'cab');

  const CFG = S.config || {};
  // MIRRORED POD (G18 S2): the table stops at pilCabB — buildCage2
  // reflects the emitted front half about the pillar mid-plane
  // (mirrorZ below), so the tail stack, pax machinery and aft shoulder
  // never exist in this mode; the boom re-bases on the mirrored
  // aperture. pax is forced 0 in cageSpec.
  const MIR = !!CFG.mirror;
  // THE ROD (G26, user v2 ruling): boomStyle 'rod' means THE TUBE IS
  // THE BOOM AND THE TAIL — one bare structural cylinder from the aft
  // bulkhead to the tail, fin and stab clamping straight onto it. The
  // fuselage table STOPS at the bulkhead (aft cap, rearAperture
  // capable); no fuselage skin is ever lofted aft of it, and the
  // tightening section carries no skin either (truss only, interior
  // pass). buildCage2 emits the rod as its own closed component.
  const ROD = !MIR && S.rod ? S.rod : null;
  // HULL-B27: THE BUOYANT TAPER'S TAIL CONE (the user, 5 Nov: "by using the taper section as the base for building
  // around it ... professional modeling quality, not sketch"): aft of the taper's own pillar the section closes on a
  // faired cone onto a collar round the rod - the rod grows out of the cone's tip instead of out of a flat disc. Its
  // length: HT_CONE x the taper end's half-height (the larger of its half-height and half-width); the collar HT_COLLAR x
  // the rod's radius. The rod leaves the collar (its root 10 mm inside it, as it left the pillar)
  // (HULL-B36, the user: "it should always be a straight piece of tubing ... keep this clean": the cone is sized off the
  // taper's END SECTION - the boom frame's own dims, set below once taperD exists - not the cabin's width, which made it
  // a metre long and left 0.36 m of tube; and its centreline runs STRAIGHT onto the rod's axis)
  const HT_CONE = 1.6, HT_COLLAR = 1.35;
  // (HULL-B37, the user: "the rod is really meant at going through, and reach until the aft bulkhead, not stop at the
  // taper section. Same architecture as with pod and rod planes really": the tube's root is the bulkhead on a hull too -
  // it runs inside the buoyant taper and leaves through the cone's collar; B23/B27 had rooted it at the cone's tip)
  let zConeTip = null, zRodRoot = zPaxA;
  // PETREL-LS (the user, 10 Nov: "the base of the rod sticking through ... it stops a little before"): THE ROD'S AXIS
  // stays anchored at the bulkhead (rodY / rodIncl are read there, as before), but the TUBE may start `rodRootAft` aft
  // of it - held where it enters the body (the socket, _cage_access.js) instead of running on to the bulkhead and out of
  // a hull's underside on the way. 0 (absent): the bulkhead, every build before
  const zRodAx = zPaxA;
  if (ROD && ROD.rootAft > 0) zRodRoot = zPaxA - ROD.rootAft;
  // THE RULE (the user, 10 Nov: "when there is a hull and taper ... we don't have to reach the aft bulkhead section right
  // behind the cabin. We have to reach the float section, which will generate the proper socket"): a rod over a hull's
  // buoyant taper (HTAP) roots INSIDE the float section - two diameters forward of the float's own pillar, never forward
  // of the bulkhead - and enters it through its socket (_cage_access.js, on by default there). rodRootAft > 0 overrides
  // (measured once the float's rings exist, rodRootIn below: a few diameters forward of the first station where the
  // tube is wholly inside the float's section, at least two forward of its pillar)
  const rodRootIn = () => {
    if (!ROD || ROD.rootAft > 0 || !HTAP) return zRodRoot;
    const r = ROD.r, yAx = z => ROD.y + Math.tan(ROD.incl || 0) * (zRodAx - z);
    const pts = rings.filter(Q => !Q.rod && Q.lv && Q.lv.roof && Q.lv.keel && Q.lv.waist && Q.lv.waist.z <= zPaxA + 1e-6)
      .map(Q => ({ z: Q.lv.waist.z, top: Q.lv.roof.y, bot: Q.lv.keel.y })).sort((a, b) => a.z - b.z);
    let zIn = null;
    for (const q of pts) { const y = yAx(q.z); if (y + 1.25 * r <= q.top && y - 1.25 * r >= q.bot) { zIn = q.z; break; } }
    const floor = zTaperA + 4 * r;
    return Math.min(zPaxA, Math.max(floor, zIn != null ? zIn + 4 * r : floor));
  };
  // rod rings are regular 14-gons on the rod circle (6 levels + the two
  // centre columns): even spacing = the CC limit is a circle. Control
  // radius compensates the n-gon shrink so the DISPLAYED tube hits
  // rod.r: limit radius of a regular n-gon under CC = r*(2+cos(2pi/n))/3.
  const rodRing = (name, z) => {
    const rc = ROD.r * 3 / (2 + Math.cos(2 * Math.PI / 14));
    const th = k => k * Math.PI / 7;
    // G267.1: the axis climbs tan(incl) per metre aft of the bulkhead
    const yA = ROD.y + Math.tan(ROD.incl || 0) * (zRodAx - z);   // (PETREL-LS: the axis's own anchor)
    const at = k => ({ x: rc * Math.sin(th(k)),
                       y: yA + rc * Math.cos(th(k)), z });
    const lv = { roof: at(1), ceil: at(2), band: at(3),
                 waist: at(4), floor: at(5), keel: at(6) };
    lv.roof.yC = yA + rc; lv.roof.zC = z;
    lv.keel.yC = yA - rc; lv.keel.zC = z;
    return { name, kind: 'full', rod: 1, lv };
  };
  // the taper's aft section = the boom root: the aft dims MOVED AFT off
  // the pillar pair (their historic seat), plus an own width factor.
  // Both rings of the taper pillar take it (a pillar is a prism band).
  const tWw = TAP ? W * (TAP.w || 1) : W;
  const taperD0 = TAP ? { Ww: tWw, Wr: Wr * (tWw / W), roofY: S.aft.roofY,
                          ceilY: S.aft.ceilY, floorY: S.aft.floorYA,
                          keelY: S.aft.keelYA } : aftDA;
  // MATCH TO CABIN SIZE (12 Nov, FIT-PROCEDURE; the user on the PC-6: "an ugly break between the pax section and the
  // boom ... maybe we need an option to do that automatically, 'Match to cabin size' in the boom section"): with no
  // taper section the boom root is the cabin's aft frame itself - the passenger frame's section, not the boom frame's
  // own with the keel lean - so the boom leaves the cabin with no step. Absent / 0: as it always was.
  const BMATCH = !TAP && !!S.boomMatch;
  // the BOOM FRAME is the boom-root ring: the tightening's aft pair with a
  // taper, the aft ring of the passenger band (pilPaxA) without (T2.1)
  const taperD = BMATCH ? dimF(aftDB, 'pax') : dimF(taperD0, 'boom');
  if (HTAP) {
    const htEnd = Math.max(0.5 * (taperD.roofY - taperD.keelY), taperD.Ww, taperD.Wk != null ? taperD.Wk : 0);
    zConeTip = zTaperP - HT_CONE * htEnd;
  }
  // (the cabin's aft pillar's dims - the pax frame's with a taper, the boom frame's without; HULL-B27's taper rings read
  // them before the pillar itself is added)
  function pilPaxADh() { return TAP ? dimF(cabD, 'pax') : BMATCH ? dimF(aftDB, 'pax') : dimF(aftDA, 'boom'); }
  const tailDF = dimF(tailD, 'tail');
  if (!MIR && !ROD) {
  // DC3-USER (1 Dec): the cone's END loop (the cap) on its own section when tailEndOn - the front's ceil / floor carried
  // in proportion between its keel and roof; off, the front's (tailDF) as before
  const tailEndDF = (() => {
    const E = S.tail.end;
    if (!E) return tailDF;
    const k0 = S.tail.keelY, h0 = (S.tail.roofY - S.tail.keelY) || 1, h1 = E.roofY - E.keelY;
    const at = y => E.keelY + (y - k0) / h0 * h1;
    return dimF({ Ww: E.halfW, Wr: E.halfW, roofY: E.roofY, ceilY: at(S.tail.ceilY), floorY: at(S.tail.floorY), keelY: E.keelY }, 'tail');
  })();
  add(fullRing('tailCap', zCap, tailEndDF), { mat: CAGE_MAT.plain });
  // the tail pillar band is tailMid -> tailPost: with the unified pillar
  // width set, tailMid sits pillarW forward of the post (template midT
  // placement otherwise — fit identity path)
  add(fullRing('tailMid', S.pillarW > 0
      ? Math.max(zCap + 0.05 * S.tail.len, zPost - S.pillarW)
      : zCap + S.tail.midT * S.tail.len, tailDF),
      { mat: CAGE_PILLAR('pillarTail') });
  add(fullRing('tailPost', zPost, tailDF),
      { mat: CAGE_MAT.plain,
        guards: CFG.boomMid ? null : [S.boom.guardTA, S.boom.guardTB] });
  // optional mid-boom control ring: the sailplane pod-to-boom pinch. The
  // boom is a single CC span otherwise, which cannot waist.
  if (CFG.boomMid) {
    const t = CFG.boomMid.t, p = CFG.boomMid.pinch;
    const pw = CFG.boomMid.pinchW != null ? CFG.boomMid.pinchW : p;   // the plan's own pinch (boomMidPinchW)
    const lp = (a, b) => a + (b - a) * (1 - t);      // 1-t: from aft toward tail
    const sq = y => S.waistY + (y - S.waistY) * p;
    const tWk = taperD.Wk != null ? taperD.Wk : taperD.Ww;
    const lWk = tailDF.Wk != null ? tailDF.Wk : tailDF.Ww;
    add(fullRing('boomMid', zPost + t * S.boom.len, {
      Ww: lp(taperD.Ww, tailDF.Ww) * pw, Wr: lp(taperD.Wr, tailDF.Wr) * pw,
      Wk: lp(tWk, lWk) * pw,
      roofY: sq(lp(taperD.roofY, tailDF.roofY)),
      ceilY: sq(lp(taperD.ceilY, tailDF.ceilY)),
      floorY: sq(lp(taperD.floorY, tailDF.floorY)),
      keelY: sq(lp(taperD.keelY, tailDF.keelY)),
      waistY: taperD.waistY != null || tailDF.waistY != null
        ? lp(taperD.waistY != null ? taperD.waistY : S.waistY,
             tailDF.waistY != null ? tailDF.waistY : S.waistY) : undefined,
    }), { mat: CAGE_MAT.plain });
  }
  // the taper section, gated aft by ITS OWN PILLAR (user: all sections
  // sit between pillars): pilTaperA/B = the tight ring pair at the
  // boom junction, then the taper bay in the section's own materials
  if (TAP) {
    add(fullRing('pilTaperA', zTaperP, taperD),
        { mat: CAGE_PILLAR('pillarTaper') });
    add(fullRing('pilTaperB', zTaperA, taperD), { mat: CAGE_MAT.taper });
  }
  }
  // HULL-B23: the buoyant taper on a rod - the same pillar pair, skinned. HULL-B27: LOFTED, NOT RULED - the tail cone
  // aft of the pillar (above: onto the rod's collar) and, between the cabin's aft pillar and the taper's, the section
  // carried on eased laws instead of one straight loft: the plan holds the cabin's beam and closes on a convex curve
  // (1 - t^1.7), the deck drops off the cabin's roof early and arrives FLAT on the taper's pillar ((1 - t)^1.5: tangent
  // to the pillar band and the cone - no kink, and the propeller over the wing clears it), the keel runs the straight
  // afterbody line (the planing run's: a straight buttock releases the water cleanly), the gunwale a straight line. Four rings; the
  // hull's V goes on each (cageHullVee), so the water's table reads the same body (cageHullLines)
  if (!MIR && ROD && HTAP) {
    // THE DECK IS ONE SURFACE (SEAPLANES 22 Nov, the user on the Super Petrel: "the shading issue is 2 bands, delimited by
    // 4 lines ... I would like not to see them anymore"): the taper's map runs the painted longeron rails through it
    // (CAGE_MAT.taper: a ceilingLoop strip each side of the deck, a waistband at the gunwale, a floorLoop under), right on
    // a pod-and-boom's lattice taper - on a hull's buoyant afterbody they were two bands of another section across a deck
    // that turns less than 2 deg at their edges, each edge a seam in the drawing and the paint. The hull's taper bay is
    // all 'taper' (CAGE_PILLAR's uniform map; not a pillar: its name is not the pillar family's).
    const HT_MAT = CAGE_PILLAR('taper');
    const yAx = z => ROD.y + Math.tan(ROD.incl || 0) * (zRodAx - z);
    const e = taperD, Wk1 = e.Wk != null ? e.Wk : e.Ww, yc1 = 0.5 * (e.roofY + e.keelY);
    const hT = 0.5 * (e.roofY - e.keelY), rCol = HT_COLLAR * ROD.r;
    // the cone: tip -> taper end (added aft first). Its section shrinks on an ogive (1 - u^1.6, u from the taper end),
    // its centre on the straight line from the taper end's centre to the rod's axis at the tip, the collar a ring of rCol
    // HULL-B37 (the user, the Super Petrel's photograph: "now you can move the rod up ... it goes into the fuselage from
    // the top of the float taper"): A ROD OVER THE TAPER'S DECK - its axis at the taper's end above the section's centre
    // by more than a half of its half-height - leaves through the deck, and the cone closes on ITS OWN tip under it (the
    // float's tail, swept up a third of the half-height, a tip of 0.15 x the half-height) instead of on the rod's collar
    const own = yAx(zTaperP) - yc1 > 0.5 * hT;
    const yTip = own ? yc1 + 0.35 * hT : null, rTip = own ? 0.15 * hT : rCol;
    // HULL-B40 (the user: "the aft end shape of the floating taper section also looks inelegant and slapped, can you finish
    // this clean?"): THE FLOAT'S TAIL FAIRED INTO THE ROD. With the rod over the deck the cone no longer closes on a point
    // of its own under the tube: its deck runs from the taper's end ONTO THE ROD'S AXIS and its keel sweeps up to just
    // under the tube, its plan closing on the tube's own width - so the tail ends WRAPPING the rod's lower half, a fillet,
    // and the tube grows out of the float's deck as the Super Petrel's boom does. The same ogive (g = 1 - u^1.6, 1 at the
    // taper's end): every level eases from its taper-end height (relative to the rod's axis there) onto the tip's
    // PETREL-LS (the user, 10 Nov: "the float aft in the real plane is cut straight ... the 20-30 last centimetres on the
    // aft part are not existing"): THE TAIL CUT - `hullTailCut` (cage units, 0 = the whole cone) off the cone's tip, the
    // float ending on its cut section, the aft cap a flat transom; the cone's own stations aft of the cut go
    const cutL = Math.max(0, Math.min(0.85 * (zTaperP - zConeTip), +S.hullTailCut || 0));
    const uC = cutL > 0 ? 1 - cutL / Math.max(1e-6, zTaperP - zConeTip) : 1;
    const US = cutL > 0 ? [uC, ...[0.86, 0.62, 0.34].filter(u => u < uC - 0.06)] : [1, 0.86, 0.62, 0.34];
    if (own) {
      const rr = ROD.r, yA0 = yAx(zTaperP), kT = 1.05 * rr, wT = 1.12 * rr;
      for (const u of US) {
        const z = zTaperP + (zConeTip - zTaperP) * u, g = 1 - Math.pow(u, 1.6), yA = yAx(z);
        const roof = yA + (e.roofY - yA0) * g, keel = yA - kT + (e.keelY - (yA0 - kT)) * g;
        // the inner levels keep their share of the section between the keel and the deck
        const fr = v => keel + (roof - keel) * (v - e.keelY) / Math.max(1e-6, e.roofY - e.keelY);
        const wd = v => wT + (v - wT) * g;
        add(fullRing(u === US[0] ? 'htConeTip' : 'htCone' + Math.round(u * 100), z, {
          Ww: wd(e.Ww), Wr: wd(e.Wr), Wk: wd(Wk1), roofY: roof, keelY: keel, ceilY: fr(e.ceilY), floorY: fr(e.floorY),
          waistY: e.waistY != null ? fr(e.waistY) : undefined }), { mat: HT_MAT });
      }
    }
    if (!own) for (const u of US) {
      const z = zTaperP + (zConeTip - zTaperP) * u, g = 1 - Math.pow(u, 1.6);
      // (the centreline STRAIGHT from the taper end's centre onto the rod's axis at the tip - a line, never an S - or
      // onto the float tail's own tip)
      const yc = own ? yc1 + (yTip - yc1) * u : yAx(z) + (yc1 - yAx(zTaperP)) * (1 - u), sc = h => rTip + (h - rTip) * g;
      add(fullRing(u === US[0] ? 'htConeTip' : 'htCone' + Math.round(u * 100), z, {
        Ww: sc(e.Ww), Wr: sc(e.Wr), Wk: sc(Wk1), roofY: yc + sc(hT), keelY: yc - sc(hT),
        ceilY: yc + sc(e.ceilY - yc1), floorY: yc + sc(e.floorY - yc1),
        waistY: e.waistY != null ? yc + sc(e.waistY - yc1) : undefined }), { mat: HT_MAT });
    }
    // (HULL-B40: the buoyant taper's end is skin, not a rib - no pillar band, no crease: buildCage2's fam)
    add(fullRing('pilTaperA', zTaperP, taperD), { mat: HT_MAT });
    add(fullRing('pilTaperB', zTaperA, taperD), { mat: HT_MAT });
    // the taper bay's own rings, aft -> fore (t from the cabin's aft pillar, 0, to the taper's, 1)
    const c = pilPaxADh(), Wk0 = c.Wk != null ? c.Wk : c.Ww;
    const lp = (a0, a1, f) => a1 + (a0 - a1) * f;
    // HULL-B37: THE STEP IN THE TAPER (the user's section sketch, 5 Nov: "that would involve moving the step to the taper
    // section ... with a single slider that places it on the hull or the floating new taper section. It's like the new
    // taper section, or at least the buoyant part is part of the hull really"). The one slider is hullStepZ (aft of the
    // cabin frame, as ever); when it lands in the buoyant taper the planing bottom runs on under it: forward of the step
    // the keel, the floor and the bottom's beam hold the cabin's, aft of it the keel runs straight up to the taper's end
    // (the afterbody), and a ring stands at the step so the knuckle is exact (buildCage2 adds the step's own pair aft of it)
    const HS = S.hull && S.hull.steps > 0 && S.hull.hs > 0 ? S.hull : null;
    // (the cabin frame, pilCabA, stands where the passenger run ends - zPaxEnd, defined below with the run)
    const zCabF = zPaxB + cagePaxSum(S) + Math.max(0, S.pax.count - 1) * S.paxPillarW;
    const zS = HS ? zCabF - HS.stepAft : null;
    const stepIn = zS != null && zS < zPaxA - 0.05 && zS > zTaperA + 0.05;
    const tS = stepIn ? (zPaxA - zS) / (zPaxA - zTaperA) : null;
    // HULL-B40: the step's own ring stands 3 cm FORWARD of the step (at the step itself it pushed the step's pair into
    // the bay aft, the fore ring past the step and onto the afterbody's deadrise: a notch in the chine)
    const tK = stepIn ? Math.max(0.02, tS - 0.03 / Math.max(1e-6, zPaxA - zTaperA)) : null;
    const ts = [0.8, 0.6, 0.4, 0.2].filter(t => tK == null || Math.abs(t - tK) > 0.06);
    if (stepIn) ts.push(tK);
    ts.sort((p, q) => q - p);
    const sm = x => { const v = Math.max(0, Math.min(1, x)); return v * v * (3 - 2 * v); };
    for (const t of ts) {
      // HULL-B40 (the user: "nice continuous lines ... a continuous profile, no steps" - the deck fell off the cabin's
      // aft pillar at (1 - t)^1.5, a shoulder behind a rib): the deck LEAVES THE CABIN TANGENT and arrives flat (an early
      // smoothstep, 1 - sm(t^0.75)); with the step in the taper THE PLAN HOLDS THE CABIN'S BEAM TO THE STEP and closes
      // convexly after it (the waist narrowed over a chine held wide: the side tumbled in, a bulge behind the door)
      const z = zPaxA + (zTaperA - zPaxA) * t, fr = 1 - sm(Math.pow(t, 0.75));
      const fw = !stepIn ? 1 - Math.pow(t, 1.7) : t <= tS + 1e-9 ? 1 : 1 - Math.pow((t - tS) / (1 - tS), 1.7);
      // the bottom's law: the straight afterbody run from the cabin's aft pillar, or with the step in the taper flat
      // to the step and straight from it
      const fk = !stepIn ? 1 - t : t <= tS + 1e-9 ? 1 : 1 - (t - tS) / (1 - tS);
      const fkw = fw;
      // HULL-B43 (the user's red line on the side view: "that feels like a much more natural profile for the belly"):
      // THE ROCKER. With the step under the taper the keel no longer runs flat from the cabin to the step: it rises
      // hullRocker over the cabin's aft frame by the step, on a curve leaving the cabin TANGENT ((t / tS)^2), the belly's
      // lowest point under the cabin; aft of the step it runs straight from there to the taper's end
      const rk = stepIn && S.hull ? S.hull.rocker : 0;
      const keelT = !rk ? lp(c.keelY, e.keelY, fk)
        : t <= tS + 1e-9 ? c.keelY + rk * Math.pow(t / tS, 2) : (c.keelY + rk) + (e.keelY - c.keelY - rk) * (t - tS) / (1 - tS);
      add(fullRing(t === tK ? 'htStep' : 'htTaper' + Math.round(t * 100), z, {
        Ww: lp(c.Ww, e.Ww, fw), Wr: lp(c.Wr, e.Wr, fw), Wk: lp(Wk0, Wk1, fkw),
        roofY: lp(c.roofY, e.roofY, fr), ceilY: lp(c.ceilY, e.ceilY, fr), floorY: lp(c.floorY, e.floorY, fk),
        keelY: keelT,
        waistY: (c.waistY != null || e.waistY != null) ? lp(c.waistY != null ? c.waistY : S.waistY, e.waistY != null ? e.waistY : S.waistY, fk) : undefined }),
        { mat: HT_MAT });
    }
  }
  // THE AERO AFT, CUT 2 (2026-09-04, the user: "reuse the topology of the
  // back of the fuselage rather than reinventing ... it should inherit the
  // fuselage settings"): on a pod that ends at the bulkhead, the FUSELAGE'S
  // OWN RINGS continue aft of it into a cone — the aero nose's ellipse-
  // quadrant taper run the other way from the bulkhead's own section, a
  // droop, and a tip that runs from a dome (tip 0) to a teardrop point
  // (tip 1). Ordinary rings: skinned, zoned, lined and painted as fuselage,
  // and the cap at the tip is the tail cap, domed by its crease.
  // T2.1: the pax pillar's aft ring — the passenger frame with a taper (the
  // pair is a cabin-section prism), the BOOM frame without
  const pilPaxAD = pilPaxADh();
  const AA = ROD && !HTAP && S.config && S.config.aeroAft;   // (HULL-B27: a hull's buoyant taper IS the afterbody - no aero cone)
  if (!MIR && AA) {
    const baseD = pilPaxAD;
    const zTipA = zPaxA - AA.len;
    // G339 (the user: "a shape morphing into a fin, or something squished
    // along a vertical axis ... ensure the current settings keep working
    // as-is"): THE AERO AFT HAS A SHAPE. The cone scales the whole section
    // by one factor (sc, to 5 % at the tip) — unchanged, bit-identical,
    // shape 0. The other three squeeze ONE axis to that same 5 % on the
    // cone's own curve and hold the other to `edge` of its base at the
    // tip: BLADE (1) squeezes the width — a vertical knife edge; FLAT (2)
    // squeezes the height — a horizontal edge, a beaver tail; FIN (3) is
    // the blade with the keel alone climbing to the axis while the crown
    // keeps its height (edge 1) or rises past it (edge > 1) — the pod
    // morphs into a fin. The droop rides every shape the same way.
    const shp = AA.shape || 0, edge = AA.edge == null ? 0.6 : AA.edge;
    // THE CROWN RUNS STRAIGHT (the aft section over a pusher, aeroAftOver - the Archaeopteryx's; the user, 11 Nov, on the V
    // under the rod: "fix it rather than just getting rid of it", and the photo's straight top): the held axis' squeeze and
    // the droop's lift pulled the roof down mid-length and up again at the tip - a dip, wider than the rod over it, a V on
    // each side of it. Over a pusher the roof and the ceiling run straight from the pillar's to the tip's; the sides and
    // the bottom keep their law
    const crownAt = (v, f) => {
      const pw = 2.2 - 1.3 * AA.tip, e = 1 - Math.pow(Math.max(0, 1 - Math.pow(f, pw)), 0.5 + 0.9 * AA.tip);
      const sc = 1 - 0.95 * e, sh = 1 - (1 - edge) * e, sUp = (shp === 1 || shp === 3) ? sh : sc;
      const mid = 0.5 * (baseD.roofY + baseD.keelY);
      return mid + (v - mid) * (v >= mid ? sUp : (shp === 1 ? sh : sc)) - AA.droop * f * f;
    };
    const ringAft = (name, zz) => {
      const f = Math.min(1, (zPaxA - zz) / Math.max(1e-6, zPaxA - zTipA));
      const pw = 2.2 - 1.3 * AA.tip;                  // dome ... teardrop
      const e = 1 - Math.pow(Math.max(0, 1 - Math.pow(f, pw)), 0.5 + 0.9 * AA.tip);
      const tipK = 0.05;
      const sc = 1 - (1 - tipK) * e;                  // the squeezed axis
      const sh = 1 - (1 - edge) * e;                  // the held axis
      const sW = shp === 2 ? sh : sc;                 // widths
      const sUp = (shp === 1 || shp === 3) ? sh : sc;  // above the axis: held on a blade, a fin
      const sDn = shp === 1 ? sh : sc;                 // below: held on the blade alone
      const mid = 0.5 * (baseD.roofY + baseD.keelY);
      const dy = -AA.droop * f * f;
      const up = v => mid + (v - mid) * (v >= mid ? sUp : sDn);
      const Rg = fullRing(name, zz, {
        Ww: baseD.Ww * sW, Wr: baseD.Wr * sW,
        Wk: (baseD.Wk != null ? baseD.Wk : baseD.Ww) * sW,
        waistY: baseD.waistY,
        roofY: up(baseD.roofY),
        ceilY: up(baseD.ceilY),
        floorY: up(baseD.floorY),
        keelY: up(baseD.keelY),
      });
      for (const k in Rg.lv) { Rg.lv[k].y += dy;
        if (Rg.lv[k].yC != null) Rg.lv[k].yC += dy; }
      if (AA.over) for (const [k, v] of [['roof', baseD.roofY], ['ceil', baseD.ceilY]]) {
        const L = Rg.lv[k]; if (!L || v == null) continue;
        const d = crownAt(v, 0) + (crownAt(v, 1) - crownAt(v, 0)) * f - L.y;
        L.y += d; if (L.yC != null) L.yC += d;
      }
      // ...AND UNDER A ROD IT RUNS ALONG THE ROD'S UNDERSIDE (12 Nov, the user: "the aft aeropod should start at the
      // bottom of the rod, so it does not intersect it"): the crown no higher than the rod's lowest line (its axis, its
      // inclination, less its radius), the shoulder band under it kept its depth
      if (AA.over && ROD && !ROD.twin && f > 0) {
        const rb = ROD.y + Math.tan(ROD.incl || 0) * (zRodRoot - zz) - ROD.r - 0.002, Lr = Rg.lv.roof, Lc = Rg.lv.ceil;
        if (Lr && Lr.y > rb) {
          const dc = Lc ? Lr.y - Lc.y : 0, d = rb - Lr.y;
          Lr.y += d; if (Lr.yC != null) Lr.yC += d;
          if (Lc) { const d2 = (rb - dc) - Lc.y; Lc.y += d2; if (Lc.yC != null) Lc.yC += d2; }
        }
      }
      return Rg;
    };
    add(ringAft('aeroAftTip', zTipA), null);
    // the squeezed shapes read through two more rings (the cone keeps its
    // one — the template's ring list does not move)
    // (THE AFT SECTION OVER A PUSHER, AA.over: a ring every eighth of its length - the side wall narrows at its ceiling
    // and at its band at different rates, and over three bays each quad twisted into a fold, a lit V under the rod)
    if (AA.over) for (const t of [0.93, 0.86, 0.78, 0.69, 0.59, 0.48, 0.36, 0.24, 0.12])
      add(ringAft('aeroAftK' + Math.round(t * 100), zPaxA - t * AA.len), { mat: CAGE_MAT.plain });
    else {
    if (shp) add(ringAft('aeroAftM2', zPaxA - 0.80 * AA.len), { mat: CAGE_MAT.plain });
    add(ringAft('aeroAftM', zPaxA - 0.55 * AA.len), { mat: CAGE_MAT.plain });
    if (shp) add(ringAft('aeroAftM0', zPaxA - 0.28 * AA.len), { mat: CAGE_MAT.plain });
    }
  }
  // with the taper on, the pillar pair reverts to the full cabin section
  // — a pillar is a pillar again, the contraction is the taper's
  if (!MIR) add(fullRing('pilPaxA', zPaxA, pilPaxAD),
                { mat: CAGE_PILLAR('pillarPassenger') });
  let z = zPaxB;
  // THE PASSENGER RUN HAS A PROFILE (2026-09-04, the user: "the passenger
  // section has no choice but to be dead straight ... at least something
  // linear across all passenger bays"). The aft pillar pair keeps the aft
  // section and the cabin pillar the cabin's, exactly as before (the one-bay
  // template is bit-identical); every ring BETWEEN them — the second and
  // later bay rings and the mid pillars — blends the two by its station, so
  // the roof, the ceiling, the floor and the keel run linearly from one to
  // the other instead of stepping at the last bay. With the taper on, both
  // ends are the cabin section and the blend is a no-op.
  const zPaxEnd = zPaxB + cagePaxSum(S)
                + Math.max(0, S.pax.count - 1) * S.paxPillarW;
  // T2.1: the run goes from the PASSENGER FRAME to the CABIN FRAME (each
  // with its deviation, so a moved frame is reached without a step)
  const paxAftD = dimF(TAP ? cabD : aftDB, 'pax');
  const lerpD = (a, b, t) => {
    const o = {};
    for (const k in a) o[k] = typeof a[k] === 'number' && typeof b[k] === 'number'
      ? a[k] + (b[k] - a[k]) * t : a[k];
    return o;
  };
  // THE PROFILE (T2.1, the user: "straight by default, then something
  // flexible allowing for a parametrized curve"): 0 = the G176 linear lerp
  // verbatim; 1 = the run's station is remapped (bias holds one end, ease
  // rounds the S) and the section between the frames bulges about the
  // waist (heights) and outward (widths) on a sine that is zero at both
  // frames — negative pinches, positive fills.
  const PF = S.paxProfile && S.paxProfile.on ? S.paxProfile : null;
  const paxD = zz => {
    const u = Math.max(0, Math.min(1, (zz - zPaxB) / Math.max(1e-6, zPaxEnd - zPaxB)));
    if (!PF) return lerpD(paxAftD, cabPilD, u);
    let t = Math.pow(u, Math.pow(4, PF.bias));
    const sm = t * t * (3 - 2 * t);
    t = t + PF.ease * (sm - t);
    const d = lerpD(paxAftD, cabPilD, t);
    const b = Math.sin(Math.PI * u);
    if (PF.bulgeH) {
      const wy = d.waistY != null ? d.waistY : S.waistY;
      const kH = 1 + PF.bulgeH * b;
      for (const k of ['roofY', 'ceilY', 'floorY', 'keelY'])
        d[k] = wy + (d[k] - wy) * kH;
    }
    if (PF.bulgeW) {
      const kW = 1 + PF.bulgeW * b;
      d.Ww *= kW; d.Wr *= kW;
      if (d.Wk != null) d.Wk *= kW;
    }
    return d;
  };
  const paxLoops = PF ? Math.max(0, Math.min(2, Math.round(PF.loops || 0))) : 0;
  if (!MIR) for (let i = 0; i < S.pax.count; i++) {
    add(fullRing('pilPaxB' + (i || ''), z, i === 0 ? paxAftD : paxD(z)),
        paxOpen(i) ? { mat: CAGE_MAT.plain, openAs: 'pax' + i }     // G3511
          : { mat: matPax(i), guards: [S.pax.guardTA, S.pax.guardTB] });
    // former loops (the crest idiom): non-structural samples of the profile
    // inside the bay, so a curve reads on a single bay; the sub-bays carry
    // no guards (full-bay ts), the bay's own material
    if (paxLoops) for (let s = 1; s <= paxLoops; s++) {
      const zl = z + cagePaxLen(S, i) * s / (paxLoops + 1);
      add(fullRing('paxLoop' + i + '_' + s, zl, paxD(zl)), { mat: matPaxO(i) });
    }
    // (G3511: an open bay's opening lies in its first sub-bay)
    if (paxLoops) bays[bays.length - 1 - paxLoops] = paxOpen(i)
      ? { mat: CAGE_MAT.plain, openAs: 'pax' + i } : { mat: matPax(i) };
    z += cagePaxLen(S, i);
    if (i < S.pax.count - 1) {
      add(fullRing('pilPaxM' + i, z, paxD(z)),
          { mat: CAGE_PILLAR('pillarPassenger') });
      z += S.paxPillarW;
    }
  }
  // with NO passenger bay the passenger frame's station is pilCabA itself
  // (the aft shoulder runs pilPaxA -> pilCabA): the ring belongs to both
  // frames and takes both deviations (T2.1)
  if (!MIR) add(fullRing('pilCabA', z, S.pax.count ? cabPilD : dimF(cabPilD, 'pax')),
                { mat: CAGE_PILLAR('pillarCabin') });
  add(fullRing('pilCabB', z + S.cabinPillarW, cabPilD),
      OPN && OPN.pilot ? { mat: CAGE_MAT.plain, openAs: 'cp' }        // G3511
        : { mat: matPilot, guards: [S.pilot.guardT] });
  const mirrorZ = z + S.cabinPillarW / 2;
  // THE DOOR-POST FRAME (T2.1): the quarter-bay post keeps the template's
  // own derivation off the reference section (it never followed the ring
  // editor's cabin or screen offsets, and every past build relies on that);
  // its expert rows deviate from it like any frame's
  const ringD = dimF(ringD0, 'post');

  // ---- AERO NOSE (bizjet / sailplane / pusher front) ----------------------
  // No fold at the windshield: the full rings continue through the screen
  // zone and a shrinking, drooping cone to a front grid cap. The windshield
  // is a MATERIAL ZONE on the upper bands — a transparent region of one
  // continuous surface, which is how a C172/bizjet/sailplane front works.
  if (CFG.noseMode === 'aero') {
    const A = CFG.aero;
    const wsZone = { roof: TOP.bubble ? 'skyWindows' : 'body',
      ceilB: 'windshield', glass: 'windshield', bandG: 'windshield',
      band: 'waistband', waistG: 'body', door: 'body',
      floorB: 'floorLoop', belly: 'body' };
    const z0 = S.ring.z, zWs = z0 + A.wsLen, zTip = zWs + A.len;
    // G3510: THE FRAMES ACT ON THE ROUND BODY'S FRONT RINGS TOO, as
    // deviations (the rows' own semantics): the windscreen frame on the
    // aeroWs pair, the nose frame on the tip ring (its deck is the tip's
    // top and its width the tip's whole flank). All 0 = G19's cone.
    const dWin = fdev('win');
    const dNz = fdev('nose');
    const dTip = dNz && (dNz.topY || dNz.botY || dNz.topW || dNz.botW)
      ? { topY: dNz.topY, botY: dNz.botY, topW: dNz.topW, waistW: dNz.topW,
          botW: dNz.botW, waistY: 0 } : null;
    const winOn = dWin && (dWin.topY || dWin.botY || dWin.topW || dWin.waistW
                           || dWin.botW || dWin.waistY);
    const ringAt = (name, zz, dd) => {
      const f = Math.min(1, (zz - z0) / (zTip - z0));
      // ellipse-quadrant taper: slope 0 at the cabin, steep at the tip —
      // the outline stays CONVEX and merges into a point (the smoothstep it
      // replaces plateaued at the tip while the droop kept pulling down,
      // which read concave)
      const e = 1 - Math.sqrt(Math.max(0, 1 - f * f));
      const dy = -A.droop * f * f;
      const scW = 1 - (1 - A.tipW) * e, scH = 1 - (1 - A.tipH) * e;
      const d0 = {
        Ww: S.ring.waistHalfW * scW, Wk: W * scW, Wr: Wr * scW,
        roofY: S.waistY + (c.roofY - S.waistY) * scH,
        ceilY: S.waistY + (S.ring.ceilY - S.waistY) * scH,
        floorY: S.waistY + (S.ring.floorY - S.waistY) * scH,
        keelY: S.waistY + (S.ring.keelY - S.waistY) * scH,
      };
      // NEW-SHAPES-1 (the user, 27 Oct, the Camel: "the body also blends from rounded rectangle to more fully
      // rounded in the nose section"): the round body's front its own BOTTOM roundness, ramped from the shell's
      // at the cockpit ring to `A.round` at the forward section's first ring and held to the face. Absent = the
      // shell's on every ring, exactly as before.
      if (A.round != null) {
        const rb0 = TOP.botRound || 0, ft = Math.min(1, Math.max(0, (zz - z0) / Math.max(1e-6, zWs - z0)));
        d0.botRound = rb0 + (Math.max(0, Math.min(1, +A.round)) - rb0) * ft;
      }
      const R = fullRing(name, zz, dd ? dimF(d0, null, dd) : d0);
      for (const k in R.lv) { R.lv[k].y += dy;
        if (R.lv[k].yC != null) R.lv[k].yC += dy; }
      return R;
    };
    // G3511: ahead of an OPEN pilot section the screen zone is the forward
    // decking (the small screens stand on it, cageOpenings), not glass
    add(fullRing('ring', z0, ringD), { mat: OPN && OPN.pilot ? CAGE_MAT.plain : wsZone });
    add(ringAt('aeroWsA', zWs, winOn ? dWin : null), { mat: CAGE_PILLAR('pillarWindow') });
    add(ringAt('aeroWsB', zWs + A.pillarW, winOn ? dWin : null), { mat: CAGE_MAT.plain });
    add(ringAt('noseMid', zWs + A.pillarW
        + (zTip - zWs - A.pillarW) * 0.55), { mat: CAGE_MAT.plain });
    add(ringAt('noseTip', zTip, dTip), null);
    frameZ(true);
    openBays();
    // G3510: a FIREWALL nose (a nose engine) ends in the ENGINE FACE — the
    // cap the cowl and the engine bolt to (capFace, as the cowl nose's);
    // an aerodynamic one in G19's domed point
    return { rings, bays, aero: true, aeroFace: CFG.noseFinish !== 'aero',
             rodSpan: ROD ? { zRoot: (zRodRoot = rodRootIn()), zAx: zRodAx, zTip: zCap, ring: rodRing }
                          : null };
  }

  add(fullRing('ring', S.ring.z, ringD),
      { mat: matPilot, guards: [S.ws.guardT] });

  // windshield rings (upper levels on the slope, keel band slightly slanted).
  // `lift` rounds the BASE OF THE WINDSHIELD VERTICALLY: the base edge (and
  // the waistband with it) rises above the waist line, so the section below
  // the glass has more arc to cover and the nose gets round — like a real
  // cowl shoulder. The lift fades aft through the quarter-window bay.
  const wa = S.ws.aft, wf = S.ws.front;
  const BL = S.ws.baseLift || 0;
  const slopeRing = (name, roofZ, ceil, bandZ, waist, floorY, keel,
                     keelPlanar, lift, ex) => {
    // T2.1: the WINDSCREEN FRAME's per-ring fields (cageFrameTable writes
    // them on S.ws.front / S.ws.aft): its own roof height and width, keel
    // width, waist lift, keel station. Absent = the shared cabin values.
    const ex_ = ex || {};
    const rY = ex_.roofY != null ? ex_.roofY : c.roofY;
    const rW = ex_.Wr != null ? ex_.Wr : Wr;
    const kW = ex_.keelX != null ? ex_.keelX : W;
    const wDy = (lift || 0) + (ex_.waistDy || 0);
    const kz = keelPlanar ? (ex_.keelZ != null ? ex_.keelZ : waist.z) : keel.z;
    const kl = { x: kW, y: keel.y, z: kz, yC: keel.y, zC: kz };
    const wl = { x: waist.x, y: S.waistY + wDy, z: waist.z };
    const t = (floorY - kl.y) / (wl.y - kl.y);
    const lv = {
      roof:  { x: rW, y: rY, z: roofZ },
      ceil:  { x: ceilX(waist.x, rW), y: ceil.y, z: ceil.z },
      band:  { x: bandX(waist.x, rW), y: S.bandY + wDy, z: bandZ },
      waist: wl,
      floor: { x: kl.x + (wl.x - kl.x) * t, y: floorY,
               z: kl.z + (wl.z - kl.z) * t },
      keel:  kl,
    };
    // the arcs ride the frame's waist (not the base lift: the template's
    // arcs were drawn about the global line under a lifted base)
    const fDy = ex_.waistDy || 0;
    return { name, kind: 'full',
             lv: roundTop(lv, waist.x, rY, kW, kl.y, S.waistY + fDy, S.bandY + fDy) };
  };
  // the base lift ramps LINEARLY in z from the window ring (lift 0) to
  // the windshield base (full BL) — the old hand constant 0.85 made the
  // rise rate jump ~3x across the narrow A-pillar band, and higher
  // subsurf levels resolved that as a pinch in the sill fold (user
  // report at L3). Geometric ramp = one straight sill line, no kink.
  const liftT = Math.max(0, Math.min(1,
    (wa.waist.z - S.ring.z) / Math.max(1e-9, wf.waist.z - S.ring.z)));
  // BUBBLE BASE (user, sketch 2026-08-18): the window-pillar RING PAIR +
  // crease is the template's FOLD mechanism — the opposite of what a
  // bubble needs. In bubble mode wsAft is NOT EMITTED: no pair, no
  // crease, no double points on the seam — the cutout rim becomes one
  // continuous, evenly spaced loop for the canopy to interpolate.
  if (!(CFG.canopy && CFG.canopy.mode === 'bubble'))
    add(slopeRing('wsAft', wa.roofZ, wa.ceil, wa.bandZ, wa.waist, wa.floorY,
                  wa.keel, false, BL * liftT, wa),
        { mat: CAGE_PILLAR('pillarWindow') });
  // HULL-B43 (the user: "a single sign change on the first order derivative ... a concave shape, not a wavy thing"): on
  // a hull the windscreen pair's keels are one line - the template's offset (13 mm in the pillar's 4 cm, a kink on the
  // keel between two flat runs) is kept at 30 %, the slope of its neighbours
  const wfKeelY = S.hull && wa.keel ? wa.keel.y + 0.3 * (wf.keelY - wa.keel.y) : wf.keelY;
  add(slopeRing('wsFront', wf.roofZ, wf.ceil, wf.bandZ, wf.waist, wf.floorY,
                { y: wfKeelY }, true, BL, wf), null);

  const chain = {
    ceil:  { x: 0, y: S.ws.chain.ceil.y, z: S.ws.chain.ceil.z },
    band:  { x: 0, y: S.bandY, z: S.ws.chain.bandZ },
    waist: { x: 0, y: S.waistY, z: S.ws.chain.waistZ },
  };
  // NOSE CROWN: the deck centreline rises so the cowl top is CONVEX (a
  // round nose in the BASE topology — no alternate geometry). The lift
  // fades toward the ceiling line so the windshield centre profile stays
  // monotone: the glass base curves up over the crown, which is the
  // "gracious link" — the base frame arches over the rounded cowl.
  const CROWN = CFG.noseCrown || 0;
  if (CROWN + BL) {
    const lift = y => (CROWN + BL) * Math.max(0,
      (chain.ceil.y - y) / (chain.ceil.y - S.waistY || 1e-9));
    chain.band = { ...chain.band, y: chain.band.y + lift(chain.band.y) };
    chain.waist = { ...chain.waist, y: chain.waist.y + lift(chain.waist.y) };
  }
  // WS-BASE-CROWN (proto 17 Nov, the Virus; the user: "things going up in a profile where it should go down ... everything
  // would need to align much better"): the windscreen base's CENTRE point lifted on its own (cage units) - the deck runs
  // straight from the cowl into the glass with no dip, and the glass's side edges stay where they were drawn (wsBaseLift
  // moves them all); the band follows by half so the glass stays one straight run. Absent: as built
  if (CFG.wsBaseCrown) {
    chain.waist = { ...chain.waist, y: chain.waist.y + CFG.wsBaseCrown };
    chain.band = { ...chain.band, y: chain.band.y + 0.5 * CFG.wsBaseCrown };
  }
  // WS-STRAIGHT (proto 17 Nov, the Virus; the user: "there's just the angle for the windshield, but then everything should be
  // completely aligned"): the glass's centre line is the chain base -> band -> top; the band's station was a template share
  // (6 cm behind the base on the Virus, 15 cm above it: a lip, then a bend back - the bubble). wsStraight slides the band
  // onto the straight line from the base to the top at its own height (1 straight, 0 / absent the template's station)
  if (CFG.wsStraight && chain.ceil.y - chain.waist.y > 1e-6) {
    const u = (chain.band.y - chain.waist.y) / (chain.ceil.y - chain.waist.y);
    const zL = chain.waist.z + u * (chain.ceil.z - chain.waist.z);
    chain.band = { ...chain.band, z: chain.band.z + (zL - chain.band.z) * CFG.wsStraight };
  }
  // in round mode the chain's ceil (the glass-band edge across the front)
  // levels out with the rounded ceiling of the windshield frame
  if (TOP.round) {
    const th = TOP.angCeil * Math.PI / 180;
    const k = 1 + (TOP.comp - 1) * Math.sin(th);
    const yR = S.waistY + (c.roofY - S.waistY) * Math.sin(th) * k;
    chain.ceil.y = chain.ceil.y + (yR - chain.ceil.y) * TOP.round;
  }

  const ND = S.nose.droop || 0;
  const NL = S.nose.lift || 0;     // ring editor: nose-ring deck lift
  const noseLv = n => ({
    waist: { x: n.deck.x, y: S.waistY - ND + NL, z: n.deck.z,
             yC: S.waistY + CROWN * (n.crownF != null ? n.crownF : 1)
                 - ND + NL, zC: n.deck.zC },
    floor: { x: n.floor.x, y: n.floor.y, z: n.floor.z,
             yC: n.floor.yC != null ? n.floor.yC : n.floor.y,
             zC: n.floor.zC != null ? n.floor.zC : n.floor.z },
    keel:  { x: n.keel.x, y: n.keel.y, z: n.keel.z,
             yC: n.keel.yC != null ? n.keel.yC : n.keel.y,
             zC: n.keel.zC != null ? n.keel.zC : n.keel.z },
  });
  // QOL 1 (the user, 2 Dec: "the nose section should also use roundness TOP and BOTTOM ... so they can be matched more
  // easily to the fuselage section"): THE NOSE RING'S OWN ROUNDNESS, the fuselage's scale (0 the box as built, 1 round).
  // The bottom is roundTop's own bottom arcs (the floor onto angCeil, the keel corner onto angRoof, its centre column
  // onto the crown at 90 deg, comp faded by sin) from the deck line down to the keel, the bottom's width the wider of
  // the floor and keel points; the top has no roof level on the nose ring, so its roundness lifts the deck's centre
  // column toward a half circle on the deck's half-width. ABSENT / 0: not even read - every nose as before, to the bit
  const noseRound = lv => {
    const rT = Math.max(0, Math.min(1, +(S.nose.topRound || 0))), rB = Math.max(0, Math.min(1, +(S.nose.botRound || 0)));
    if (!(rT > 0 || rB > 0)) return lv;
    const yW = lv.waist.y, comp = TOP.comp || 1;
    const arc = (ww, half, deg) => { const th = deg * Math.PI / 180, k = 1 + (comp - 1) * Math.sin(th);
      return { x: ww * Math.cos(th) * k, y: yW + half * Math.sin(th) * k }; };
    const mixP = (l, p, r, useYC) => {
      l.x += (p.x - l.x) * r;
      if (useYC) { if (l.yC == null) { l.yC = l.y; l.zC = l.z; } l.yC += (p.y - l.yC) * r; }
      else l.y += (p.y - l.y) * r;
    };
    if (rB > 0) {
      const wk = Math.max(lv.keel.x, lv.floor.x), botH = lv.keel.y - yW;
      if (botH < -1e-6) {
        mixP(lv.keel, arc(wk, botH, 90), rB, true);
        mixP(lv.keel, arc(wk, botH, TOP.angRoof || 76), rB);
        mixP(lv.floor, arc(wk, botH, TOP.angCeil || 52), rB);
      }
    }
    if (rT > 0) {
      const yTop = yW + lv.waist.x * comp;
      const yC0 = lv.waist.yC != null ? lv.waist.yC : yW;
      lv.waist.yC = yC0 + (Math.max(yC0, yTop) - yC0) * rT;
    }
    return lv;
  };
  const noseTwin = { name: 'noseTwin', kind: 'nose', lv: noseRound(noseLv(S.nose.twin)) };
  const noseRing = { name: 'noseRing', kind: 'nose', lv: noseRound(noseLv(S.nose.ring)) };

  // ---- BUBBLE CREST (config.crest) ---------------------------------------
  // A smooth longitudinal crest over the pilot+pax cabin: roof/ceil of
  // every station inside [aft shoulder .. windshield top] lifts onto an
  // eased bump (sin^2 — zero slope at both ends AND at the apex), and
  // optional 'crest' FORMER loops add mid-bay samples so the apex can
  // live between stations. Formers carry no crease family and no pillar
  // material, so the interior pass never sees them as structure — real
  // aeroplanes round a turtledeck exactly this way: light formers over
  // the load-carrying frame. h 0 / absent = untouched (fit identity).
  if (CFG.crest && CFG.crest.h > 0) {
    const CR = CFG.crest;
    const z0 = zPaxA, z1 = wa.roofZ;
    const s2 = t => { const s = Math.sin(Math.PI * 0.5 * t); return s * s; };
    const dy = z => {
      const u = (z - z0) / (z1 - z0);
      if (u <= 0 || u >= 1) return 0;
      const a = Math.min(0.9, Math.max(0.1, CR.at));
      return CR.h * (u <= a ? s2(u / a) : s2((1 - u) / (1 - a)));
    };
    for (const r of rings) {
      const lr = r.lv.roof, lc = r.lv.ceil;
      if (lr) { const d = dy(lr.z); lr.y += d; if (lr.yC != null) lr.yC += d; }
      if (lc) lc.y += dy(lc.z);
    }
    const n = Math.min(2, CR.loops || 0);
    if (n) for (let i = rings.length - 2; i >= 0; i--) {
      const A = rings[i], B = rings[i + 1], bay = bays[i];
      if (!bay || bay.mat === CAGE_MAT.plain || isPillarMat(bay.mat)) continue;
      const zA = A.lv.roof.z, zB = B.lv.roof.z;
      if (Math.min(zA, zB) < z0 - 1e-9 || Math.max(zA, zB) > z1 + 1e-9)
        continue;
      // sub-bays cannot carry the bay's guard fractions (full-bay ts) —
      // crest bays drop guards; crest is never on the fit path
      bays[i] = { mat: bay.mat };
      const ins = [];
      for (let s = 1; s <= n; s++) {
        const t = s / (n + 1);
        const r = lerpRing(A, B, t, 'crest' + i + '_' + s);
        // the lerp inherits the stations' lift linearly; correct roof and
        // ceil onto the true arc at the loop's own z
        const fix = (l, la, lb) => {
          if (!l || !la || !lb) return;
          const d = dy(l.z) - (dy(la.z) * (1 - t) + dy(lb.z) * t);
          l.y += d; if (l.yC != null) l.yC += d;
        };
        fix(r.lv.roof, A.lv.roof, B.lv.roof);
        fix(r.lv.ceil, A.lv.ceil, B.lv.ceil);
        ins.push(r);
      }
      rings.splice(i + 1, 0, ...ins);
      bays.splice(i + 1, 0, ...ins.map(() => ({ mat: bay.mat })));
    }
  }

  // THE FRAMES' FORE/AFT (T2.1; the LEAN study's shear generalised): each
  // frame carries a z profile through its three levels — (keel, botZ),
  // (waist, waistZ), (roof, topZ), piecewise-linear in y, extrapolated
  // linearly past the ends (a shear is the collinear case, so a converted
  // lean is reproduced exactly). x/y stay put, the rails stay straight and
  // the bays on either side re-slope. A ring between two frames takes the
  // lerp of their profiles by station (the mid frames, the door post, the
  // pod ring, the crest and former loops); the guard rings are lerps of
  // the emitted rings and follow. CLAMPED ON DISPLACEMENT, NOT ANGLE (the
  // study's measurement): the largest of a frame's three rows is held to
  // half the shorter NON-PILLAR bay beside its rings. The windscreen frame's
  // profile is already on its rings (cageSpec); it is listed for the lerp.
  // G3510: one function, called by both fronts — the round body's rings
  // take the cabin / passenger / boom / tail frames' fore-aft rows as the
  // cowl body's do (its windscreen pair is not a frame of fore/aft rows)
  function frameZ(aeroM) {
  if (S.frames && !MIR) {
    // (with no passenger bay, pilCabA stands at the passenger frame's
    // station and takes its profile ON TOP of the cabin frame's)
    const paxB = S.pax.count ? 'pilPaxB' : 'pilCabA';
    const NAMES = TAP
      ? { tail: ['tailCap', 'tailMid', 'tailPost'], boom: ['pilTaperA', 'pilTaperB'],
          pax: ['pilPaxA', paxB], cab: ['pilCabA', 'pilCabB'], post: ['ring'],
          win: aeroM ? [] : ['wsAft', 'wsFront'] }
      : { tail: ['tailCap', 'tailMid', 'tailPost'], boom: ['pilPaxA'],
          pax: [paxB], cab: ['pilCabA', 'pilCabB'], post: ['ring'],
          win: aeroM ? [] : ['wsAft', 'wsFront'] };
    const prof = (r, f) => {
      const yK = r.lv.keel.y, yW = r.lv.waist.y, yR = r.lv.roof.y;
      return y => {
        if (y <= yW) {
          const dy = yW - yK;
          return dy > 1e-9 ? f.waistZ + (f.botZ - f.waistZ) * (yW - y) / dy : f.waistZ;
        }
        const dy = yR - yW;
        return dy > 1e-9 ? f.waistZ + (f.topZ - f.waistZ) * (y - yW) / dy : f.waistZ;
      };
    };
    const idx = {};
    rings.forEach((r, i) => { idx[r.name] = i; });
    const anchor = new Array(rings.length).fill(null);
    const applied = new Array(rings.length).fill(false);
    for (const fk in NAMES) {
      const F = S.frames[fk];
      if (!F) continue;
      let f = { topZ: F.d.topZ || 0, waistZ: F.d.waistZ || 0, botZ: F.d.botZ || 0 };
      const ids = NAMES[fk].map(n => idx[n]).filter(i => i != null).sort((a, b) => a - b);
      if (!ids.length) continue;
      const mag = Math.max(Math.abs(f.topZ), Math.abs(f.waistZ), Math.abs(f.botZ));
      if (mag > 1e-12 && fk !== 'win') {
        // the shorter non-pillar bay beside the group
        const zOf = i => rings[i].lv.waist.z;
        let i0 = ids[0], i1 = ids[ids.length - 1];
        while (i0 > 0 && bays[i0 - 1] && isPillarMat(bays[i0 - 1].mat)) i0--;
        while (i1 + 1 < rings.length && bays[i1] && isPillarMat(bays[i1].mat)) i1++;
        const spans = [];
        if (i0 > 0) spans.push(Math.abs(zOf(i0 - 1) - zOf(i0)));
        if (i1 + 1 < rings.length) spans.push(Math.abs(zOf(i1 + 1) - zOf(i1)));
        const span = spans.length ? Math.min(...spans) : Infinity;
        // FRLEANCAP (proto 17 Nov, the Virus back pillar): the share of the shorter bay a frame may lean into; absent = 0.5
        const capF = S.frLeanCap > 0 ? Math.min(0.9, S.frLeanCap) : 0.5;
        if (mag > capF * span * (1 + 1e-9)) {
          const k = capF * span / mag;
          f = { topZ: f.topZ * k, waistZ: f.waistZ * k, botZ: f.botZ * k };
        }
      }
      for (const i of ids) {
        const a = anchor[i];
        anchor[i] = a ? { topZ: a.topZ + f.topZ, waistZ: a.waistZ + f.waistZ,
                          botZ: a.botZ + f.botZ } : f;
        if (fk === 'win') applied[i] = true;
      }
    }
    // rings between two anchors lerp them by station
    const zero = { topZ: 0, waistZ: 0, botZ: 0 };
    let prev = -1;
    for (let i = 0; i < rings.length; i++) {
      if (anchor[i]) { prev = i; continue; }
      let next = -1;
      for (let j = i + 1; j < rings.length; j++) if (anchor[j]) { next = j; break; }
      if (prev < 0 || next < 0) continue;
      const a = anchor[prev], b = anchor[next];
      if (a === zero && b === zero) continue;
      const za = rings[prev].lv.waist.z, zb = rings[next].lv.waist.z;
      const t = Math.max(0, Math.min(1, (rings[i].lv.waist.z - za) / ((zb - za) || 1e-9)));
      anchor[i] = { topZ: a.topZ + (b.topZ - a.topZ) * t,
                    waistZ: a.waistZ + (b.waistZ - a.waistZ) * t,
                    botZ: a.botZ + (b.botZ - a.botZ) * t };
      applied[i] = false;
    }
    rings.forEach((r, i) => {
      const f = anchor[i];
      if (!f || applied[i]) return;
      if (!(f.topZ || f.waistZ || f.botZ)) return;
      const pz = prof(r, f);
      for (const nm in r.lv) {
        const l = r.lv[nm];
        l.z += pz(l.y);
        if (l.zC != null) l.zC += pz(l.yC != null ? l.yC : l.y);
      }
    });
  }
  }
  frameZ(false);
  // PILLAR-FOLLOW (the user 15 Nov, the C172 refit: "the pillars stay straight whatever, even though they're part of a
  // curved profile ... an option so they too follow nicely the curvature, so they don't generate steps in a profile"):
  // a pillar is a ring pair of one frame section, so the band between them runs flat whatever the bays either side do
  // and the profile steps at every pillar. On: the section is held at the pillar's CENTRE station and each of its two
  // rings takes its place on the straight run from that centre to the ring beyond it on its own side - x and y of every
  // level move, z stays (the frames' fore/aft above is kept). A neighbour across another pillar, a non-full ring or a
  // ring outside the run leaves that side as built. Off / absent: nothing here runs (fit identity).
  if (S.pillarFollow && !MIR) {
    const zOf = r => (r.lv.waist || r.lv.roof).z;
    const snap = rings.map(r => ({ name: r.name, kind: r.kind, lv: JSON.parse(JSON.stringify(r.lv)) }));
    const setXY = (r, src) => {
      for (const k in r.lv) {
        const l = r.lv[k], s = src.lv[k];
        if (!s) continue;
        l.x = s.x; l.y = s.y;
        if (l.yC != null && s.yC != null) l.yC = s.yC;
      }
    };
    for (let i = 0; i + 1 < rings.length; i++) {
      const bay = bays[i];
      if (!bay || !isPillarMat(bay.mat)) continue;
      const A = snap[i], B = snap[i + 1];
      if (A.kind !== 'full' || B.kind !== 'full') continue;
      const C = lerpRing(A, B, 0.5, 'pilC'), c = 0.5 * (zOf(A) + zOf(B));
      const side = (ri, ni, bi) => {
        if (ni < 0 || ni >= rings.length || !bays[bi] || isPillarMat(bays[bi].mat)) return;
        const N = snap[ni];
        if (N.kind !== 'full') return;
        const t = (zOf(snap[ri]) - c) / (zOf(N) - c);
        if (!(t > 0 && t < 1)) return;
        setXY(rings[ri], lerpRing(C, N, t, rings[ri].name));
      };
      side(i, i - 1, i - 1);
      side(i + 1, i + 2, i + 1);
    }
  }
  openBays();

  // (the G16 bubble-canopy repositioning experiment lived here — DELETED
  // at user request 2026-08-18, pending a re-explained design once the
  // convertible/open modes and their dash are right. The cutout modes in
  // buildCage2 are the keepers; the seam they expose stays the contract
  // for whatever the bubble becomes.)

  return { rings, bays, chain, noseTwin, noseRing, mirrorZ, noseBody: !!S.noseBody,
           rodSpan: ROD ? { zRoot: (zRodRoot = rodRootIn()), zAx: zRodAx, zTip: zCap, ring: rodRing } : null };
}

// ---------------------------------------------------------------------------
// emit: resolved structure -> {V, F} for one step
// ---------------------------------------------------------------------------
const STEP0_DROP = new Set(['tailMid', 'pilPaxA', 'pilCabB', 'wsAft',
                            'pilTaperB']);

// ---------------------------------------------------------------------------
// THE BOAT HULL (HULL-B1, futureDesigns/HULL-TYPES-2026-11.md §3.2). Not a second body builder: a READING of the
// rings the frames already built. Per ring, the bottom becomes a V —
//   the KEEL is the centre column (C.keel) at the ring's lowest point: the flat belly's height, or the botRound
//     crown's — the number every frame's "bottom height" row already states, in both modes;
//   the keel CORNERS become the CHINE, lifted to keel + half-width x tan(deadrise) (botRound lifts them up an arc;
//     this is the same move on a straight line);
//   the FLOOR stays on the chine->waist wall (the topsides), above the chine; the WAIST is the gunwale.
// The STEP is a tight RING PAIR (the pillar idiom) inserted in the bay that holds it, the way step 2's guard rings
// are: the fore ring is the bay's own section, the aft ring and everything aft of it carry the afterbody's keel —
// the frames' bottom line + the step depth (so the afterbody keel's shape is the passenger / boom / tail frames').
// Every function here is pure and is what the join measures for the water (HULL-B2): one reading, drawn and flown.
// ---------------------------------------------------------------------------
// the boat's lines for the water (HULL-B2): the crease-level cage's rings (the control cage the display subdivides,
// the keel and chine creased onto it) in cage units; null when the hull is off
function cageHullLines(P) {
  if (!(+P.hullOn > 0)) return null;
  const S = cageSpec(P), m = buildCage2(S, 1);
  const H = m && m.hull || null;
  if (!H) return null;
  // (HULL-B20: the pusher's disc for the tub's clearance - the hub at the pod's aft face centre: its last ring's roof
  // and its hull keel; the disc's radius the drawn propeller's)
  let disc = null;
  if (+P.hullTubLen > 0.05 && Math.round(+P.engMount || 0) === 1) {
    try {
      const R = cageResolve(S), rA = R.rings.filter(r => r.lv.roof).reduce((a, r) => (cageKeelZ(r) < cageKeelZ(a) ? r : a));
      const sA = H.sta.reduce((a, q) => (q.z < a.z ? q : a), H.sta[0]);
      const FS = (CAGE_UNIT || 1) * (P.planeScale || 1);
      const yW = rA.lv.waist ? rA.lv.waist.y : 0.5 * (rA.lv.roof.y + sA.yk);   // (the face above the gunwale - _cage_cowl)
      disc = { hubY: 0.5 * (rA.lv.roof.y + yW) + (+(+P.engFree > 1 && P.eu1_engY != null ? P.eu1_engY : P.engY) || 0) / FS, R: 0.5 * (+P.cw_propD || 1.8) / FS };
    } catch (e) { disc = null; }
  }
  return cageHullTub(H, P, disc);
}
// HULL-B18: THE TUB'S AFTERBODY (the user: "an Icon puts its boom really low, keeps a large space behind the cabin and
// sticks the engine in there"; and "would we need to also give a rod its buoyancy?" - yes). A pod that ends at its aft
// bulkhead (a pusher's face) carries its engine, propeller and tail boom AFT of its buoyancy: the Icon-like pod rested
// 21 deg bow up, measured. The planing bottom CONTINUES under the boom: hullTubLen metres of V sections past the pod's
// last ring, the keel rising hullTubRise deg, the section closing to hullTubEnd of the last ring's - flown (the station
// table, the frame's hull record, the fit) and drawn (_cage_float.js, the same stations). 0: none - bit-identical
function cageHullTub(H, P, disc) {
  const len = +P.hullTubLen || 0;
  if (!(len > 0.05) || !H.sta || H.sta.length < 2) return H;
  const FS = (CAGE_UNIT || 1) * (P.planeScale || 1);
  const sA = H.sta.reduce((a, s) => (s.z < a.z ? s : a), H.sta[0]);
  const tr = Math.tan(Math.max(0, Math.min(25, +P.hullTubRise >= 0 ? +P.hullTubRise : 8)) * Math.PI / 180);
  // (the user: "your boom section should be much less high, and probably wider so you get the buoyancy"): a SHALLOW,
  // WIDE planing afterbody - its depth hullTubH of the last ring's keel-to-gunwale (the chine kept), its beam closing
  // only to hullTubEnd of the last ring's at its end
  const kE = Math.max(0.05, Math.min(1, +P.hullTubEnd > 0 ? +P.hullTubEnd : 0.6)), kH = Math.max(0.1, Math.min(1, +P.hullTubH > 0 ? +P.hullTubH : 0.3)), N = 6, ext = [];
  // (and "you still have a section available for higher floats on the length of the cowl": under a pusher's cowl, ahead
  // of its disc, nothing turns - the afterbody keeps 0.85 of the pod's depth there, then falls to the low section over
  // 0.3 m behind the cowl's end, so the disc turns over it)
  const dep0 = Math.max(sA.yc - sA.yk + 0.02, kH * (sA.yd - sA.yk));
  // (HULL-B20, the user: "you should have a huge prop strike, both with the cowl and your back extension"): the tall part
  // stays UNDER the cowl (its underside: the hub less the cowl's half-height, free mode) and ENDS falling 0.05 m ahead of
  // the disc's plane (the cowl's length + the spinner's stand-off); aft of the plane the deck stays DISC_CLEAR under the
  // disc's lowest tip
  const pusher = Math.round(+P.engMount || 0) === 1 && disc;
  const cowlL = Math.max(0, +P.cw_cowlLen || 0.8) / FS, zDisc = pusher ? cowlL + 0.15 / FS : 0;
  const zFall = 0.25 / FS, zCowl = pusher ? Math.max(0, zDisc - 0.05 / FS - zFall) : 0;
  const yCowlBot = pusher ? disc.hubY - (Math.round(+P.fitNose || 0) === 0 && +P.cw_aftH > 0 ? +P.cw_aftH / FS : 0.9 * disc.R) - 0.02 / FS : Infinity;
  const yDiscLow = pusher ? disc.hubY - disc.R - DISC_CLEAR / FS : Infinity;
  const depC = Math.max(dep0, Math.min(0.85 * (sA.yd - sA.yk), yCowlBot - sA.yk));
  const NN = N + 4;
  for (let i = 1; i <= NN; i++) {
    const u = i / NN, dz = u * len / FS, sc = 1 - (1 - kE) * u, sh = 1 - 0.5 * u, yk = sA.yk + dz * tr;
    const hc = (sA.yc - sA.yk) * sc;
    const wC = dz <= zCowl ? 1 : dz >= zCowl + zFall ? 0 : 0.5 * (1 + Math.cos(Math.PI * (dz - zCowl) / zFall));
    let yd = yk + Math.max(hc + 0.01, wC * depC + (1 - wC) * dep0 * sh);
    if (pusher && dz >= zDisc - 0.05 / FS) yd = Math.max(yk + hc + 0.005, Math.min(yd, yDiscLow));   // under the disc
    ext.push({ z: sA.z - dz, yk, b: sA.b * sc, yc: Math.min(yk + hc, yd - 0.004), bd: Math.max(sA.b, sA.bd) * sc, yd, tub: true });
  }
  return Object.assign({}, H, { sta: H.sta.concat(ext), tub: { from: sA, ext, disc: pusher ? { yLow: yDiscLow, zDisc } : null } });
}
// ...and in the WATER's frame (32_hydro: x aft of the step, y up from the step's keel, metres): the station table
// spec.gear.hull carries (HULL-B2), with the step's own cage station and keel height for the join's placement.
// Stepless: the origin is the keel at the step row's station all the same (the float frame needs one)
function cageHullTable(L, FS) {
  if (!L || !L.sta || L.sta.length < 4) return null;
  const sta = L.sta, zs = L.zStep;
  const fore = sta.find(s => s.side === 'F');
  let yS;
  if (fore) yS = fore.yk;
  else {
    let i = 0; while (i + 2 < sta.length && sta[i + 1].z < zs) i++;
    const a = sta[i], c = sta[i + 1], t = c.z - a.z > 1e-9 ? Math.max(0, Math.min(1, (zs - a.z) / (c.z - a.z))) : 0;
    yS = a.yk + (c.yk - a.yk) * t;
  }
  const out = [];
  for (const s of sta) {
    // the step pair: the fore ring IS x = 0 (the forebody's last), the aft ring the afterbody's first
    const x = s.side === 'F' ? 0 : s.side === 'A' ? Math.max(1e-4, (zs - s.z) * FS) : (zs - s.z) * FS;
    if (!s.side && Math.abs(x) < 1e-4) continue;
    out.push(Object.assign({ x: +x.toFixed(5), yk: +((s.yk - yS) * FS).toFixed(5), b: +(s.b * FS).toFixed(5),
               yc: +((s.yc - yS) * FS).toFixed(5), bd: +(s.bd * FS).toFixed(5), yd: +((s.yd - yS) * FS).toFixed(5) },
               // (HULL-B39: the fluted bottom's water ridge - across, and its height)
               s.zr != null ? { zr: +(s.zr * FS).toFixed(5), yr: +((s.yr - yS) * FS).toFixed(5) } : {}));
  }
  out.sort((a, b) => a.x - b.x);
  return { sta: out, zStep: zs, yStep: yS, steps: L.on ? (L.zStep2 != null ? 2 : 1) : 0 };
}
// THE HULL'S STARTING LINES (HULL-B3), what the Undercarriage tile's Hull option writes ONCE (it is a starter: the
// warn / undo contract) - the two facts a boat cannot float right without, both the seaplane's rules:
//   the STEP 12 deg aft of the CG, off the vertical from the CG down to the keel (10-15: the floats' rule,
//     _cage_float.js; a step 0.6 m aft of a Cessna's CG floated it 11 deg nose-down, measured, GATE HULL);
//   the AFTERBODY keel rising aftDeg (7: the NACA families 4-9, HULL-TYPES §1.3) from the step: the frames aft of the
//     step whose bottom height sits under that line are raised onto it (aftKeelY: the boom frame; tailKeelY: the
//     tail frame) - never lowered. A cabin fuselage's long flat tail cone put the hull's centre of buoyancy a metre
//     aft of the CG (measured on the Cessna: nose-down, the propeller in the water).
// cgZ / cgY: the flown aeroplane's CG in the CAGE frame, cage units (the page: CAGE_DATUM + FLYDIY_CG_MODEL / FS).
// Returns the rows to write (cage units), or null when the cage will not resolve. Pure.
function cageHullFit(P, cgZ, cgY, opt) {
  const o = opt || {};
  const aftDeg = o.aftDeg != null ? o.aftDeg : (+P.hullAftDeg > 0 ? +P.hullAftDeg : 7), rule = o.ruleDeg != null ? o.ruleDeg : 12;
  P = cageFollowRows(P);                            // WS-011: a following boom bottom is raised from where it is drawn
  const PH = Object.assign({}, P, { hullOn: 1 });
  const S = cageSpec(PH), R = cageResolve(S), H = cageHullSpec(PH);
  const rs = R.rings.filter(r => r.lv.keel).slice().sort((a, b) => cageKeelZ(a) - cageKeelZ(b));
  if (rs.length < 2 || !Number.isFinite(cgZ) || !Number.isFinite(cgY)) return null;
  const keelAt = z => {
    // (HULL-B20: the hull's deepening lowers every keel the boat floats on)
    const lo = r => Math.min(r.lv.keel.y, r.lv.keel.yC != null ? r.lv.keel.yC : r.lv.keel.y) - (H.deep || 0);
    if (z <= cageKeelZ(rs[0])) return lo(rs[0]);
    for (let i = 0; i + 1 < rs.length; i++) {
      const a = rs[i], b = rs[i + 1], za = cageKeelZ(a), zb = cageKeelZ(b);
      if (z <= zb) return lo(a) + (lo(b) - lo(a)) * (zb - za > 1e-9 ? (z - za) / (zb - za) : 0);
    }
    return lo(rs[rs.length - 1]);
  };
  const cab = R.rings.find(r => r.name === 'pilCabA') || R.rings.find(r => /^pilCab/.test(r.name));
  if (!cab) return null;
  const zCab = cageKeelZ(cab);
  const zStep = cgZ - Math.tan(rule * Math.PI / 180) * Math.max(0.1, cgY - keelAt(cgZ));
  const out = { hullStepZ: +(zCab - zStep).toFixed(3) };
  const yStep = keelAt(zStep), tA = Math.tan(aftDeg * Math.PI / 180);
  const line = z => yStep + H.hs + (zStep - z) * tA;
  const raise = (name, key) => {
    const r = R.rings.find(q => q.name === name);
    if (!r || cageKeelZ(r) >= zStep - 0.05 || !Number.isFinite(+P[key])) return;
    const want = line(cageKeelZ(r));
    // (raised onto the run; with o.exact - a tail-heavy boat's shallower run - also LOWERED onto it)
    if (want > +P[key] || o.exact) out[key] = +Math.min(want, (r.lv.waist ? r.lv.waist.y : want) - 0.05).toFixed(3);
  };
  raise('pilPaxA', 'aftKeelY');
  raise('tailPost', 'tailKeelY');
  return out;
}
// HULL-B8: THE BOAT'S WHOLE FIT, ONE FUNCTION for the page (_cage_float.js hullFitStep), the gate (_hull_check.js)
// and the matrix (hull_matrix.js), so the three cannot drift. f: the flown aeroplane in the model frame (x aft, y up):
// { cg: [x, y], mass, zFw, yD (the join's datums: model x = zFw - cage z * FS, model y = cage y * FS - yD), props:
// [{ x, y, z, R }] (optional: the discs, HYDRO.propDiscs) }; HY: the hydro API (hullRestTrim, hullTipFit).
//  1. THE STEP AND THE AFTERBODY (cageHullFit: 12 deg aft of the CG, the afterbody keel on 7 deg);
//  2. THE BALANCE: the boat must REST bow up enough and its bow deck clear (HYDRO.hullRestTrim off the table: trim >=
//     REST_TRIM_MIN, the bow deck >= REST_BOW_MIN). Short of it - a nose engine or a twin's pair at the leading edge
//     puts the CG forward, the step follows it and the cabin's long afterbody floats the tail (the matrix: the Cessna
//     hull with its own nose engine rested 15 deg bow down and nosed under) - the BOW is lengthened (noseLen, the
//     shared row: a flying boat's long bow is the real answer, the Lake's and the Che-22's), the least that balances;
//  3. THE PROPELLERS' CLEARANCE: each disc's lowest point over the rest waterline, the heel to a tip float added for
//     a wing engine, at least PROP_WATER_CLEAR (FAR 23.925(b): 18 in for a seaplane); short of it a wing pair is
//     stood on the wing's skin, then lifted on a pylon (engNacOver, engNacLift) and an over-the-wing engine on its pylon (engPylonH). A nose or a pusher disc
//     has no such row: it is REPORTED (out.notes), the builder's choice;
//  4. a wing PAIR counter-rotates (engRotate 1, below);
//  5. THE TIP FLOATS (HYDRO.hullTipFit off the flown mass, on the fitted table).
// Returns the rows to write (and `rest`, `notes`: what it read - not rows)
const OUTRIG_FRAC = 0.12, OUTRIG_SINK = 0.10, OUTRIG_AT = 0.55, OUTRIG_K = 1.0;   // (HULL-B28: the outrigger hulls' fit)
const TO_TRIM = 8, PROP_RUN_CLEAR = 0.55, FIN_AT_MAX = 1.0, FIN_H_MAX = 1.8, ENG_BLOCK_MAX = 0.8, SPON_MARGIN = 1.8, SPON_SINK = 0.05, ROD_Y_MIN_ABS = 1.5, DISC_CLEAR = 0.10, PROP_D_MIN = 1.4, HULL_DEEP_MAX = 0.8, AFT_DEG_MIN = 2, REST_TRIM_MIN = -1.0, REST_TRIM_MAX = 9, REST_BOW_MIN = 0.25, PROP_WATER_CLEAR = 0.457, NOSE_LEN_MAX = 4.0;
function cageHullFitAll(P, f, HY, opt) {
  const o = opt || {}, FS = (CAGE_UNIT || 1) * (P.planeScale || 1);
  if (!f || !f.cg || !(f.mass > 0)) return null;
  const fitAt = P1 => cageHullFit(P1, (f.zFw - f.cg[0]) / FS, (f.cg[1] + f.yD) / FS);
  const restOf = P1 => {
    const TB = cageHullTable(cageHullLines(P1), FS);
    if (!TB || !HY || !HY.hullRestTrim) return null;
    const sx = f.zFw - TB.zStep * FS, sy = TB.yStep * FS - f.yD;
    const r = HY.hullRestTrim({ sta: TB.sta }, f.mass, f.cg[0] - sx, f.cg[1] - sy);
    return r && Object.assign(r, { sx, sy, TB });
  };
  const okRest = r => r && !r.sunk && r.trim >= REST_TRIM_MIN && r.trim < REST_TRIM_MAX && r.bowDeck >= REST_BOW_MIN;
  let fit = fitAt(P);
  if (!fit) return null;
  let r = restOf(Object.assign({}, P, fit));
  const notes = [];
  // (a NOSE engine rides the bow: a longer bow carries it forward, the CG with it, and the fit runs away - measured, the
  // Cessna hull's own nose engine: noseLen 1.8, 2.6, 3.0 over three passes and the step chasing it. Reported instead)
  const mount = Math.round(+P.engMount || 0), noseEngine = +P.engOn !== 0 && [0, 4, 5].includes(mount);
  if (r && !okRest(r) && r.trim < REST_TRIM_MAX && noseEngine) notes.push('rests ' + r.trim.toFixed(1) + ' deg, the bow deck ' + r.bowDeck.toFixed(2) + ' m: a nose engine on a hull - the bow cannot be lengthened under it (Over the wing, or a pair on the wing)');
  // (only a boat resting BOW DOWN is helped by a longer bow; one resting stern down - the CG aft of what the afterbody
  // carries, a pusher on the pod's aft bulkhead - is reported: its cure is a longer afterbody, not a row yet)
  const bowDown = r && (r.trim < REST_TRIM_MIN || r.bowDeck < REST_BOW_MIN) && r.trim < REST_TRIM_MAX;
  // HULL-B12: THE BOW BOTH WAYS. The balance owns the bow once it has moved it (hullNoseBase: the builder's own,
  // recorded the first time): it then takes the SHORTEST bow from the builder's up that rests the boat - shorter again
  // when the CG moved aft since (the twin's 3.4 m was set before its nacelles went over the wing), never under the
  // builder's own. Not chased under a nose engine (above)
  const base = +P.hullNoseBase > 0 ? +P.hullNoseBase : 0;
  if (r && (bowDown || base) && !noseEngine && o.balance !== false && !(r.trim >= REST_TRIM_MAX)) {
    const n0 = base || (+P.noseLen || 0.6);
    const at = nl => { const P1 = Object.assign({}, P, { noseLen: nl }), f1 = fitAt(P1); return f1 && { fit: Object.assign(f1, { noseLen: +nl.toFixed(3) }), r: restOf(Object.assign({}, P1, f1)) }; };
    const lo0 = at(n0);
    let best = null;
    if (lo0 && okRest(lo0.r)) best = lo0;
    else {
      const top = at(NOSE_LEN_MAX);
      if (top && okRest(top.r)) {
        let lo = n0, hi = NOSE_LEN_MAX; best = top;
        for (let k = 0; k < 14; k++) { const m = 0.5 * (lo + hi), t = at(m); if (t && okRest(t.r)) { hi = m; best = t; } else lo = m; }
      } else if (top) {
        best = top;
        notes.push('the bow at its longest still rests ' + (top.r ? top.r.trim.toFixed(1) + ' deg' : '?') + ': the CG is too far forward for this hull');
      }
    }
    if (best && Math.abs(best.fit.noseLen - (+P.noseLen || 0)) > 1e-3) {
      fit = best.fit; r = best.r;
      if (!base) fit.hullNoseBase = +n0.toFixed(3);
    }
  }
  // HULL-B12: A TAIL-HEAVY BOAT (resting stern down, REST_TRIM_MAX or more - the CG aft of what the afterbody
  // carries) takes a SHALLOWER afterbody run: hullAftDeg from the 7-deg rule down to AFT_DEG_MIN, the afterbody and
  // tail keel rows set onto it (lowered as well as raised) - the deeper afterbody floats the stern. The least change
  // that rests it; short of it, reported
  if (r && r.trim >= REST_TRIM_MAX && o.balance !== false) {
    const d0 = +P.hullAftDeg > 0 ? +P.hullAftDeg : 7;
    const atDeg = dg => { const P1 = Object.assign({}, P, fit, { hullAftDeg: dg }), f1 = cageHullFit(P1, (f.zFw - f.cg[0]) / FS, (f.cg[1] + f.yD) / FS, { exact: true });
      return f1 && { fit: Object.assign({}, fit, f1, { hullAftDeg: +dg.toFixed(2) }), r: restOf(Object.assign({}, P1, f1)) }; };
    let got = null;
    for (let dg = d0 - 0.5; dg >= AFT_DEG_MIN - 1e-9; dg -= 0.5) { const t = atDeg(dg); if (t && t.r && t.r.trim < REST_TRIM_MAX) { got = t; break; } if (t) got = t; }
    if (got) { fit = got.fit; r = got.r; }
    if (!r || r.trim >= REST_TRIM_MAX) notes.push('rests ' + (r ? r.trim.toFixed(1) : '?') + ' deg bow UP with the afterbody at its shallowest (' + AFT_DEG_MIN + ' deg): the CG is aft of what this hull carries');
  }
  // the propellers over the rest waterline
  if (r && f.props && f.props.length) {
    const th = r.trim * Math.PI / 180;
    const tipZ = (+P.hullTipAt || 0.85) * (o.semi || 5);
    let need = 0;
    // (HULL-B22: and at the TAKE-OFF TRIM - the bow up TO_TRIM about the step, where the water meets the hull on the run:
    // a disc far aft of the step - a fin engine's, a tub pusher's - drops by its arm x the angle; the measured fin boat
    // put its disc in the water at 5 deg and stopped its engine)
    const thT = (r.trim + TO_TRIM) * Math.PI / 180;
    for (const d of f.props) {
      const x = d.x - r.sx, y = d.y - r.sy;
      const low = (-x * Math.sin(th) + y * Math.cos(th)) - d.R - r.draft;
      const lowT = (-x * Math.sin(thT) + y * Math.cos(thT)) - d.R;           // (the step keel at the water on the run)
      const heel = Math.abs(d.z || 0) > 0.5 && +P.hullTips ? 0.12 * Math.abs(d.z) / Math.max(1, tipZ) : 0;
      need = Math.max(need, PROP_WATER_CLEAR + heel - low, PROP_RUN_CLEAR - lowT);
    }
    if (need > 0.005) {
      // (a wing nacelle stays ON the wing: first onto its top skin, then up on a pylon - the user, 4 Nov: "if you have
      // to lift these engines so high up, you need a pylon. Wing mounted should remain anchored and in contact with
      // the wing structure". Each pass adds what is still short; the next build measures the discs again)
      if ([3, 5, 6].includes(mount)) {
        if (!(+P.engNacOver > 0)) { fit.engNacOver = 1; fit.engNacLift = 0; }
        else fit.engNacLift = +(Math.max(0, +P.engNacLift || 0) + need / FS + 0.01).toFixed(3);
      }
      else if (mount === 2 || mount === 7) fit.engPylonH = +(Math.max(0.05, +P.engPylonH || 0.30) + need / FS + 0.01).toFixed(3);
      else if (mount === 8) {
        // (HULL-B22: a fin engine climbs the fin to FIN_AT_MAX, then stands off it on its block (engBlockY: the mount's
        // tubes longer), to ENG_BLOCK_MAX; past both, a smaller propeller)
        // (HULL-B34, the user: "If you want to move that, change the fin geometry": the engine stays IN CONTACT with the
        // fin - up it to its top (FIN_AT_MAX 1), then a TALLER FIN (finHeight, to FIN_H_MAX) carries it up; no block)
        const H = f.finH > 0.3 ? f.finH : 1.4, at0 = +P.engFinAt || 0.55;
        const at1 = Math.min(FIN_AT_MAX, at0 + need / H + 0.01), gainAt = (at1 - at0) * H;
        if (at1 > at0 + 1e-3) fit.engFinAt = +at1.toFixed(3);
        let left = need - gainAt;
        if (left > 0.005) {
          const fh0 = +P.finHeight > 0 ? +P.finHeight : 1, atU = Math.max(0.2, at1);
          const fh1 = Math.min(FIN_H_MAX, fh0 * (1 + (left + 0.01) / (H * atU)));
          if (fh1 > fh0 + 1e-3) { fit.finHeight = +fh1.toFixed(3); left -= (fh1 / fh0 - 1) * H * atU; }
        }
        if (left > 0.005) { const D0 = +P.cw_propD || 0; if (D0 > 0) fit.cw_propD = +Math.max(PROP_D_MIN, D0 - 2 * left - 0.02).toFixed(3);
          if (!(D0 > 0) || D0 - 2 * left - 0.02 < PROP_D_MIN) notes.push('a fin engine\'s propeller still short of the water on the run'); }
      }
      // (HULL-B25, the user: "Just don't touch the cabin ... You kept with the tall cabin while I instructed you not to":
      // the fit NEVER deepens the hull under the body any more - hullDeep stays the builder's own row; a pusher on the aft
      // bulkhead short of its clearance is reported, nothing reshaped)
      else notes.push('a propeller ' + Math.round(need * 1000) + ' mm short of its 18 in over the water at rest');
    }
  }
  // HULL-B20: THE ROD FOLLOWS THE TUB'S AFTERBODY (the user: "the rod should probably be tilted the same way you have
  // tilted your buoyant structure at the back"): a rod boom over a tub afterbody climbs at the afterbody keel's rise
  if (+P.hullTubLen > 0.05 && Math.round(+P.boomStyle || 0) === 1 && !+P.boomTwin) {
    const ri = Math.max(-12, Math.min(12, +P.hullTubRise >= 0 ? +P.hullTubRise : 8));
    if (Math.abs((+P.rodIncl || 0) - ri) > 1e-3) fit.rodIncl = ri;
    // ...and RIDES THE AFTERBODY UNDER THE DISC: its axis at the disc's plane just under the disc's lowest tip (the
    // afterbody's deck stays DISC_CLEAR under it - cageHullTub), climbing at the same rise behind it (cage units)
    const L = cageHullLines(Object.assign({}, P, fit)), dsc = L && L.tub && L.tub.disc;
    if (dsc) {
      const rr = Math.max(0.015, (+P.rodD || 0.12) / 2) / FS, t = Math.tan(ri * Math.PI / 180);
      const ry = +Math.max(-ROD_Y_MIN_ABS, Math.min(0.9, dsc.yLow + (DISC_CLEAR - 0.03) / FS - rr - t * dsc.zDisc)).toFixed(3);
      if (Math.abs((+P.rodY || 0) - ry) > 1e-3) fit.rodY = ry;
    }
  }
  // 4. A PAIR ON A HULL TURNS AGAINST ITSELF (engRotate 1, tops inward): a same-hand pair's torque, even at idle, rolled
  // the Cessna twin hull onto a tip float and on past it (the matrix: 16 deg in 9 s, a disc in the water; counter-rotating,
  // 2.6 deg, as with the engines off). Only a pair left at the same hand is turned
  if ([3, 6].includes(mount) && !Math.round(+P.engRotate || 0)) fit.engRotate = 1;
  if (+P.hullTips && HY && HY.hullTipFit) {
    const TB = r ? r.TB : cageHullTable(cageHullLines(Object.assign({}, P, fit)), FS);
    // (HULL-B10: the moment rule - the CG's height over the step keel, the floats' arm, the engines' torque at full
    // power P / w: the frame's tip floats stand at hullTipAt of the semispan)
    const sy = r ? r.sy : TB && TB.yStep * FS - f.yD;
    const pair = [3, 5, 6].includes(mount) && (Math.round(+P.engRotate || 0) || fit.engRotate);
    const tq = pair ? 0 : (f.props || []).reduce((a, d) => a + (d.Q || 0), 0) / 9.81;
    const tf = TB && HY.hullTipFit({ sta: TB.sta }, f.mass, sy != null && (o.semi || f.tipArm > 0.5) ? { cgY: f.cg[1] - sy, arm: f.tipArm > 0.5 ? f.tipArm : (+P.hullTipAt || 0.85) * o.semi, torqueKgm: tq } : undefined);
    if (tf) { fit.hullTipKg = tf.kg; fit.hullTipY = tf.y; }
    // HULL-B28: OUTRIGGER HULLS (hullTips 3) rest IN the water - their keel OUTRIG_SINK of their depth under the level
    // waterline, both kissing the water at rest (the trimaran's three-point stance; 30 % deep dragged them into a 49 deg roll on the run) - at least OUTRIG_FRAC of the gross each
    // (the moment rule on their shorter arm usually asks more), inboard at OUTRIG_AT of the semispan unless set inboard
    if (tf && Math.round(+P.hullTips) === 3 && HY.tipFloatParams) {
      // (OUTRIG_K x the rule: at 12 % and the rule's own 95 kg the Cessna boat leaned onto one at 7 m/s, the 915's torque
      // and its high CG pressing it under to 45 deg - an outrigger is a hull, not a small float)
      const kg = Math.max(OUTRIG_K * tf.kg, OUTRIG_FRAC * f.mass), Pt = HY.tipFloatParams(kg);
      fit.hullTipKg = +kg.toFixed(1); fit.hullTipY = +(tf.draft - OUTRIG_SINK * Pt.H).toFixed(3);
      if (!(+P.hullTipAt <= 0.7)) fit.hullTipAt = OUTRIG_AT;
    }
    // HULL-B26: BUOYANT WING TIPS (hullTips 2) - the wing's own tip is shaped to be the float (the user, 5 Nov: "a
    // setting of the wingtip itself, and how far it is allowed to drop, within reason"): its keel to where a strut
    // float's would be (the level waterline + its clear), its full volume what the same moment rule asks of a float
    // (60_gen_spec genTipFit: the shortest tip that reaches, then its drop, then its fullness). A tip with no bow turns
    // drooped first (the next build has a tip to shape); past the longest, fullest tip the fit says so - a lower wing
    if (tf && Math.round(+P.hullTips) === 2 && o.tip && sy != null) {
      const J = o.tip.joint;
      if (!J || !(J.bow > 0)) { if (o.tip.drooped >= 0) fit.wgTip = o.tip.drooped; }
      else if (o.tip.fit) {
        const T = o.tip.fit(J, sy + tf.y, tf.kg);
        if (T) {
          fit.wgTipBow = +T.bow.toFixed(2);
          fit.wgTipDroop = +Math.max(0.01, T.droop).toFixed(3);
          fit.wgTipFull = +T.full.toFixed(2);
          if (!T.reach) notes.push('the wing stands too high for its tips to reach the water: the longest tip\'s keel is '
            + Math.round((T.keel - sy - tf.y) * 1000) + ' mm over where a tip float\'s would be - a lower wing');
          else if (!T.ok) notes.push('the buoyant tips hold ' + Math.round(T.kg) + ' of the ' + Math.round(tf.kg) + ' kg the moment rule asks');
        }
      }
    }
  }
  // HULL-B19: THE SPONSONS' SIZE - the same moment rule on their short arm (the hull's side at their station plus their
  // outboard offset), their keel half their depth under the rest waterline (a sponson floats in the water at rest)
  // (HULL-B29: planing wing roots - hullSpon 3 - are the wing's own: nothing to size; the water and the break code judge
  // a root that stands too high or too low)
  if (+P.hullSpon && Math.round(+P.hullSpon) !== 3 && HY && HY.hullTipFit && HY.tipFloatParams) {
    const TB = r ? r.TB : cageHullTable(cageHullLines(Object.assign({}, P, fit)), FS);
    const sy = r ? r.sy : TB && TB.yStep * FS - f.yD;
    if (TB && sy != null) {
      const xs = -(+P.hullSponX || 0.3), near = TB.sta.reduce((a, s) => Math.abs(s.x - xs) < Math.abs(a.x - xs) ? s : a, TB.sta[0]);
      const arm = near.bd + (+P.hullSponW || 0.32);
      const pair = [3, 5, 6].includes(mount) && (Math.round(+P.engRotate || 0) || fit.engRotate);
      const tq = pair ? 0 : (f.props || []).reduce((a, d) => a + (d.Q || 0), 0) / 9.81;
      const stub = Math.round(+P.hullSpon) === 1 && HY.sponsonVol;
      if (stub) {
        // (HULL-B21: the stub's arm is its mid-span, the hull's side + half its span; its chord such that its full volume
        // is SPON_MARGIN x what the moment rule asks; its flat underside just under the rest waterline, SPON_SINK of its
        // thickness - the Icon's, which kiss the water at rest; half-sunk, a heel drowned the low one whole)
        const k = Math.max(0.3, +P.hullSponK || 0.75), t = Math.max(0.08, +P.hullSponT || 0.22);
        let c = 1.0;
        for (let it = 0; it < 4; it++) {
          const tfi = HY.hullTipFit({ sta: TB.sta }, f.mass, { cgY: f.cg[1] - sy, arm: near.bd + 0.5 * k * c, torqueKgm: tq });
          if (!tfi) break;
          c = Math.cbrt(SPON_MARGIN * tfi.kg / (1000 * 0.685 * t * k));
          if (it === 3) { fit.hullSponC = +c.toFixed(3); fit.hullSponY = +(tfi.draft - SPON_SINK * t * c).toFixed(3); }
        }
      } else {
        const tf = HY.hullTipFit({ sta: TB.sta }, f.mass, { cgY: f.cg[1] - sy, arm, torqueKgm: tq });
        if (tf) { const Pt = HY.tipFloatParams(tf.kg); fit.hullSponKg = tf.kg; fit.hullSponY = +(tf.draft - 0.5 * Pt.H).toFixed(3); }
      }
    }
  }
  return { rows: fit, rest: r && { trim: r.trim, draft: r.draft, bowDeck: r.bowDeck }, notes };
}
function cageHullSpec(P) {
  const cl = (v, a, b, d) => { v = +v; return Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d; };
  return { beta: cl(P.hullBeta, 0, 40, 22), betaBow: cl(P.hullBetaBow, 0, 60, 36), betaA: cl(P.hullBetaA, 0, 40, 18),
           stepAft: cl(P.hullStepZ, -3, 6, 0.3), hs: cl(P.hullHs, 0, 0.4, 0.07),
           steps: Math.round(cl(P.hullSteps, 0, 2, 1)),
           // HULL-B31: THE SECOND STEP (the Dornier Wal's; NACA's "English-type" two-step hull): hullStep2Z aft of the main
           // step, hullHs2 deep - the rings aft of it rise by both steps
           stepAft2: cl(P.hullStep2Z, 0.2, 5, 1.2), hs2: cl(P.hullHs2, 0, 0.3, 0.05),
           // HULL-B20: the hull DEEPER under the body (m -> cage units): the keel and the chine lowered, the floor and the
           // gunwale kept - the body rides higher over its waterline (the user: 'lowering your fuselage')
           deep: cl(P.hullDeep, 0, 1.2, 0) / ((CAGE_UNIT || 1) * (P.planeScale || 1)),
           // HULL-B39: THE FLUTED BOTTOM (the user, the Super Petrel: "this crazy shape I wanted you to do for a while ...
           // 2 arcs and a central hull ridge slicing the water ... quite similar to the EDO floats"): flute the ridge's drop
           // under the straight V over the chine half-beam (0 = the plain V, bit-identical), fluteN the concave arcs a side
           // (1: keel to chine; 2: keel to a ridge at fluteAt of the half-beam, ridge to chine - the EDO's "Batman"),
           // fluteBow the share of the forebody (from the step) by which it has faded out, fluteAft its share kept aft
           // (HULL-B46: to 0.45 - the Petrel's deep arch, a tunnel either side of the keel)
           flute: cl(P.hullFlute, 0, 0.45, 0), fluteN: Math.round(cl(P.hullFluteN, 1, 2, 2)), fluteAt: cl(P.hullFluteAt, 0.3, 0.8, 0.55),
           fluteBow: cl(P.hullFluteBow, 0.35, 1, 0.85), fluteAft: cl(P.hullFluteAft, 0, 1, 0),
           // HULL-B43: the belly's ROCKER - the keel's rise at a step under the buoyant taper over the cabin's aft frame
           // (cage units; 0 = the flat run of B37)
           rocker: cl(P.hullRocker, 0, 0.5, 0),
           // HULL-B44: THE SKIRT - the chine's reach beyond the topsides (of the half-beam; 0 = none, bit-identical)
           skirt: cl(P.hullSkirt, 0, 0.3, 0) };
}
const cageKeelZ = r => r.lv.keel ? r.lv.keel.z : r.lv.waist ? r.lv.waist.z : 0;
// the hull's stations off the resolved rings (cage z, +forward): the step (the cabin frame's fore ring, stepAft
// metres aft of it), the bow (the foremost keel point) and the tail
function cageHullFrame(H, R, mirror) {
  const cab = R.rings.find(r => r.name === 'pilCabA') || R.rings.find(r => /^pilCab/.test(r.name));
  let zMax = -Infinity, zMin = Infinity;
  for (const r of R.rings) { const z = cageKeelZ(r); zMax = Math.max(zMax, z); zMin = Math.min(zMin, z); }
  for (const n of [R.noseTwin, R.noseRing]) if (n && n.lv && n.lv.keel)
    zMax = Math.max(zMax, n.lv.keel.zC != null ? n.lv.keel.zC : n.lv.keel.z);
  const zCab = cab ? cageKeelZ(cab) : 0.5 * (zMax + zMin);
  const zStep = Math.max(zMin + 0.1, Math.min(zMax - 0.1, zCab - H.stepAft));
  // (a mirrored pod's aft half is the front reflected: no step there; the V alone)
  const on = !mirror && H.steps > 0 && H.hs > 0;
  const zStep2 = on && H.steps >= 2 && H.hs2 > 0 && zStep - H.stepAft2 > zMin + 0.1 ? zStep - H.stepAft2 : null;   // (HULL-B31)
  return { zStep, zBow: zMax, zTail: zMin, on, zStep2 };
}
// the deadrise at a station: the step's, warped toward the bow as 32_hydro's sectionOf (t^2.5); the afterbody's aft
function cageHullBeta(H, HF, z) {
  if (z < HF.zStep) return H.betaA;
  const t = Math.min(1, Math.max(0, (z - HF.zStep) / Math.max(1e-6, HF.zBow - HF.zStep)));
  return H.beta + (H.betaBow - H.beta) * Math.pow(t, 2.5);
}
// one ring's bottom as a boat (in place). rise: the step depth on an afterbody ring, 0 forward of the step
function cageHullVee(H, HF, lv, rise) {
  const k = lv.keel;
  if (!k) return;
  const w = lv.waist, f = lv.floor;
  const tb = Math.tan(cageHullBeta(H, HF, k.z) * Math.PI / 180);
  // the V as it stands without the step (crown0, chine0), then the step's rise on the bottom alone
  if (H.deep > 0 && !lv.__deep) {            // (HULL-B20: once per ring - the keel and its centre column lowered together)
    k.y -= H.deep; if (k.yC != null) k.yC -= H.deep; lv.__deep = true;
  }
  const crown0 = Math.min(k.yC != null ? k.yC : k.y, k.y);
  const chineOf = (cr, ky) => {
    let y = Math.max(ky, cr + Math.abs(k.x) * tb);
    // the chine stays under the gunwale: a small section (the tail cone) keeps a side above its V
    if (w) y = Math.min(y, cr + 0.7 * Math.max(0, w.y - cr));
    return y;
  };
  const yCh0 = chineOf(crown0, k.y);
  const crown = crown0 + (rise || 0), yCh = chineOf(crown, k.y + (rise || 0));
  if (k.zC == null) k.zC = k.z;
  k.yC = crown;
  k.y = yCh;
  if (f && w) {
    // THE TOPSIDES DO NOT STEP (HULL-B4, the wireframe review): the floor sits on the UN-STEPPED chine->gunwale line,
    // a quarter of the way up at least, so the step's two rings carry the same floor point and the step face ends
    // at the chine - only the bottom steps (the first cut raised the floor with the keel: the step climbed the side)
    const fy = Math.max(f.y, yCh0 + 0.25 * Math.max(0, w.y - yCh0));
    const t = (w.y - yCh0) > 1e-6 ? Math.min(1, (fy - yCh0) / (w.y - yCh0)) : 0;
    f.y = Math.min(Math.max(fy, yCh + 0.02 * Math.max(0, w.y - yCh)), w.y);
    f.x = k.x + (w.x - k.x) * t;
  }
  // HULL-B44 (the user, a front photograph of the Super Petrel: "the hull bow is very pronounced, but you also have almost
  // an overhang on the side ... something like a skirt option"): THE SKIRT. The chine reaches out H.skirt x its half-beam
  // past where the V put it and the topside strip above it TUCKS IN under the gunwale (the floor level: inboard of the
  // gunwale by half the reach, down to a third of the way up from the chine) - the chine stands proud as a lip, the side
  // overhanging the water. Before the flute, so the arch spans the skirt's chine; the water reads that chine (b)
  // (HULL-B46, the user's section sketch - red the B44 skirt, green the one meant: "You've made an horizontal skirt while it
  // needed to be vertical"): THE SKIRT IS VERTICAL. The hull is WIDEST AT THE CHINE (the chine reaches H.skirt x its
  // half-beam past where the V put it), the strip above it STANDS STRAIGHT UP over the chine (the floor level at the
  // chine's own beam, a quarter of the way up to the gunwale) and the topside leans IN from there to the gunwale - a
  // flared, tent-like side ending on a short vertical lip, the bottom running in flat from it to the arch and the keel
  if (H.skirt > 0 && !lv.__skirt) {
    lv.__skirt = true;
    const sx = k.x < 0 ? -1 : 1, b0 = Math.abs(k.x);
    k.x = sx * b0 * (1 + H.skirt);
    if (f && w) {
      f.x = (f.x < 0 ? -1 : 1) * Math.abs(k.x);
      f.y = Math.min(w.y - 0.02 * Math.max(0, w.y - k.y), k.y + 0.25 * Math.max(0, w.y - k.y));
    }
  }
  if (H.flute > 0) cageHullFlute(H, HF, lv);
}
// HULL-B39: THE FLUTED BOTTOM on one ring (after its V): the keel corner the V made is the CHINE, and between the keel's
// centre column and the chine the bottom is one or two CONCAVE ARCS a side - the EDO float's own law (32_hydro sectionOf,
// FLOATS-CLASSIC.4): the ridge at fluteAt x the half-beam standing flute x the half-beam under the straight V, each arc cut
// in 0.75 x flute of its chord (a parabola). Drawn as levels under the floor - chine (creased like the chine was), fluteO
// (the outer arc's control, smooth), ridge (sharp), and the keel's own flank point as the inner arc's control (smooth):
// a control stands 1.5 x the arc's depth in, so the subdivided limit (A + 4M + B) / 6 between two creased ends meets it.
// The water's ridge (lv.__fr: its station across and its height, cage units) is the EDO's physics ridge - raised by
// exactly the area the drawn arcs cut in, so the table's two facets a side hold the drawn section's volume
function cageHullFluteAt(H, HF, z) {
  const sm = u => { const t = Math.max(0, Math.min(1, u)); return t * t * (3 - 2 * t); };
  if (!HF.on || z >= HF.zStep) {
    const t = (z - HF.zStep) / Math.max(1e-6, HF.zBow - HF.zStep);
    return H.flute * (1 - sm((t - (H.fluteBow - 0.35)) / 0.35));
  }
  return H.flute * H.fluteAft;
}
function cageHullFlute(H, HF, lv) {
  const k = lv.keel;
  if (!k || lv.chine) return;
  // (HULL-B41: EVERY ring takes the levels - the bow's nose ring is all but a point, and skipping it left the cowl loops
  // lerped toward it without a chine: the bow loft's first band had the level on one ring only, a crack the subdivision
  // pulled into a blade under the forefoot and a 7 cm drop of the keel)
  const sx = k.x < 0 ? -1 : 1, b = Math.max(1e-4, Math.abs(k.x)), yk = k.yC != null ? k.yC : k.y, yc = k.y, z = k.z;
  const fl = cageHullFluteAt(H, HF, z), two = H.fluteN >= 2, sag = 0.75 * fl;
  // (HULL-B46: a single arch's CROWN may stand off the middle - at fluteAt of the chord, the Petrel's high near its
  // skirt; the two-arc bottom keeps its ridge there and its arcs' crowns in their middles)
  const q1 = two ? 0.5 : H.fluteAt;
  const tb = (yc - yk) / b, zr = two ? H.fluteAt * b : q1 * b, yr = yk + zr * tb - (two ? fl * b : 0);
  // a control point of the arc A -> B ([x, y]): at q of the chord, 1.5 x the depth along its inward (up, in) normal
  const ctl = (A, B, q = 0.5) => { const dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy) || 1, o = 1.5 * sag * L * 4 * q * (1 - q);
    return [A[0] + q * dx - o * dy / L, A[1] + q * dy + o * dx / L]; };
  const K = [0, yk], R = [zr, yr], C = [b, yc];
  lv.chine = { x: k.x, y: yc, z };
  const mI = two ? ctl(K, R) : ctl(K, C, q1);
  if (two) {
    const mO = ctl(R, C);
    lv.ridge = { x: sx * zr, y: yr, z };
    lv.fluteO = { x: sx * mO[0], y: mO[1], z };
  }
  k.x = sx * Math.max(1e-4, mI[0]); k.y = mI[1];
  // the water's ridge: the drawn arcs (parabolas of the depth, [y, z] as 32_hydro's) and the area they cut in
  const on = (y0, z0, y1, z1, f) => { const dz = z1 - z0, dy = y1 - y0, L = Math.hypot(dz, dy) || 1, o = 4 * sag * L * f * (1 - f);
    return [y0 + f * dy + o * (dz / L), z0 + f * dz - o * (dy / L)]; };
  const arc = two ? [on(yk, 0, yr, zr, 1 / 3), on(yk, 0, yr, zr, 2 / 3), [yr, zr], on(yr, zr, yc, b, 0.25), on(yr, zr, yc, b, 0.5), on(yr, zr, yc, b, 0.75)]
    : [1, 2, 3, 4, 5].map(i => { const f = i / 6, g = f <= q1 ? 0.5 * f / q1 : 0.5 + 0.5 * (f - q1) / (1 - q1); const p = on(yk, 0, yc, b, g);
        return [yk + f * (yc - yk) + (p[0] - (yk + g * (yc - yk))), f * b + (p[1] - g * b)]; });
  const poly = [[yk, 0], ...arc, [yc, b]];
  let cut = 0;
  for (let i = 0; i + 1 < poly.length; i++) cut += poly[i][1] * poly[i + 1][0] - poly[i + 1][1] * poly[i][0];
  cut -= (0 * yr - zr * yk) + (zr * yc - b * yr);
  lv.__fr = { zr, yr: yr + Math.max(0, -cut) / b };
}

// step: 0 zones | 1 pillars+rails | 2 guard loops | 'crease' = step-1
// geometry + edge crease tags (the canonical economic output)
function buildCage2(S, step) {
  const creaseMode = step === 'crease';
  const sv = creaseMode ? 1 : step;               // structural step
  const CW = S.crease || {};
  // G319: the keel crease, faded by the bottom roundness (see the rails)
  CW.keelW = (CW.keel || 0) * (1 - Math.max(0, Math.min(1, (S.top && S.top.botRound) || 0)));
  // canopy (G16): 'conv' opens the pilot-area top (windshield stays),
  // 'open' also removes the windshield + A-pillar above the cut. The cut
  // line is the waistband TOP ('band') or BOTTOM ('waist') — the exposed
  // rail is max-creased (THE CREASE LAW: a boundary must stay put), which
  // also makes the open mesh safe through cageSubdivide: sharp edge
  // points never average missing faces.
  const CNY = S.config && S.config.canopy && S.config.canopy.mode
    && S.config.canopy.mode !== 'closed' ? S.config.canopy : null;
  // bubble = the open cutout (windshield removed, wsAft ring not even
  // emitted) + the dedicated CANOPY CAGE emitted below, subdivided with
  // everything else
  const CNCUT = CNY && (CNY.mode === 'conv' || CNY.mode === 'open'
    || CNY.mode === 'bubble') ? CNY : null;
  const CNBUB = !!(CNY && CNY.mode === 'bubble');
  const cutLv = CNY ? (CNY.ref === 'waist' ? 'waist' : 'band') : null;
  const cutHi = k => k === 'roof' || k === 'ceil'
    || (cutLv === 'waist' && k === 'band') || k === 'bandG';
  // G3511: the occupant openings' own cut rail — above the ceiling rail
  // (a turtle deck's cockpit) or above the waistband (the full width)
  const OPN = S.open || null;
  const opLv = OPN && OPN.cut === 'band' ? 'band' : 'ceil';
  const opHi = k => k === 'roof' || (opLv === 'band' && (k === 'ceil' || k === 'bandG'));
  const openRim = [], openFore = [], openForePil = [];   // (WS-008: the pilot's opening's own fore arc, the dash's base)
  const R = cageResolve(S);
  const MIR = !!(S.config && S.config.mirror);
  // HULL-B1: the boat hull's stations, and the bow's rings as a boat (they lie forward of any step)
  const HULL = S.hull || null;
  const HF = HULL ? cageHullFrame(HULL, R, MIR) : null;
  const hullDone = new Set();
  if (HULL) for (const n of [R.noseTwin, R.noseRing])
    if (n && n.lv && !hullDone.has(n.lv)) { hullDone.add(n.lv); cageHullVee(HULL, HF, n.lv, 0); }
  // HULL-B2: THE BOAT'S LINES as drawn — every emitted ring's keel (the centre column), chine (the keel corner) and
  // gunwale (the waist), tail to bow, cage units: the body's rings, then the nose loft as EMITTED (the cowl loops and
  // the collapsed nose ring of an aerodynamic bow - not the resolved ring before its loft: the water must meet the
  // bow the builder sees); the join turns them into the water's station table (cageHullLines -> cageHullTable)
  let hullNose = null;
  const hullRecord = () => {
    const sta = [];
    const put = (lv, side) => {
      const k = lv && lv.keel, w = lv && lv.waist;
      if (!k || !w) return;
      // (HULL-B39: a fluted bottom's chine is its own level; its ridge the water's - cageHullFlute)
      const ch = lv.chine || k, fr = lv.__fr;
      sta.push(Object.assign({ z: k.z, yk: k.yC != null ? k.yC : k.y, b: Math.abs(ch.x), yc: ch.y, bd: Math.abs(w.x), yd: w.y, side: side || null },
        fr ? { zr: fr.zr, yr: fr.yr } : {}));
    };
    for (const r of seq) put(r.lv, r.hullSide);
    for (const n of (hullNose || [])) put(n.lv, null);
    sta.sort((p, q) => p.z - q.z);
    return { zStep: HF.zStep, zBow: HF.zBow, on: HF.on, hs: HULL.hs, sta, zStep2: HF.zStep2 };
  };
  // (HULL-B39: a fluted hull's bottom levels between the floor and the keel - cageHullFlute)
  const FLV = HULL && HULL.flute > 0 ? (HULL.fluteN >= 2 ? ['chine', 'fluteO', 'ridge'] : ['chine']) : [];
  const LV = sv === 0 ? ['roof', 'waist', 'keel']
    : sv === 1 ? ['roof', 'ceil', 'band', 'waist', 'floor', ...FLV, 'keel']
    : ['roof', 'ceil', 'bandG', 'band', 'waist', 'waistG', 'floor', ...FLV, 'keel'];
  const FLOWS = new Set(['floor', ...FLV, 'keel']);      // the bottom's levels (a hull's ring creases spare them)
  // (the fluted bottom's rails: the chine takes the keel rail's crease, the ridge is sharp, the arcs' controls smooth)
  const flutedTags = FLV.length ? [['chine', (S.crease || {}).keel || 0], ['ridge', 3], ['fluteO', 0], ['keel', 0]] : null;

  // ---- ring sequence for this step ---------------------------------------
  const STEP0_XTRA = new Set(['aeroWsB', 'noseMid', 'boomMid']);
  const kept = [], keptBay = [];
  R.rings.forEach((r, i) => {
    if (sv === 0 && (STEP0_DROP.has(r.name) || STEP0_XTRA.has(r.name)
        || /^crest/.test(r.name))) return;
    kept.push(r); keptBay.push(i);
  });
  // bay for each kept pair: when pillar rings drop (step 0) the pillar bay
  // merges into its zone neighbour — keep the non-pillar material
  const bays = [];
  for (let k = 0; k < kept.length - 1; k++) {
    const i0 = keptBay[k], i1 = keptBay[k + 1];
    let mat = null, guards = null, open = null;
    for (let i = i0; i < i1; i++) {
      const b = R.bays[i] || { mat: CAGE_MAT.plain };
      if (mat === null || !isPillarMat(b.mat)) { mat = b.mat; guards = b.guards; }
      if (b.open && sv >= 1) open = b.open;         // G3511: an open sub-bay
    }
    bays.push({ mat, guards: sv >= 2 ? guards : null, open });
  }

  // stOf: the station coordinate of each seq ring. A KEPT ring is a real
  // former and takes the next integer; a guard ring takes its own bay t and
  // never an integer (see THE SURFACE FIELD).
  const seq = [], bayOf = [], stOf = [], openOf = [];
  let stN = 0;
  for (let k = 0; k < kept.length; k++) {
    seq.push(kept[k]); stOf.push(stN);
    if (k < kept.length - 1) {
      const b = bays[k];
      // HULL-B1: THE STEP's ring pair, in the bay that holds it, among the guards by t (a guard-like insert: the
      // bay's material, its door and window keys and its station integers are untouched)
      const ins = [];
      if (b.guards) for (const t of b.guards) ins.push({ t, mk: () => lerpRing(kept[k], kept[k + 1], t, kept[k].name + '+g') });
      // (HULL-B31: the second step's pair the same way, its own side tags)
      if (HF && HF.on && HF.zStep2 != null) {
        const zA = cageKeelZ(kept[k]), zB = cageKeelZ(kept[k + 1]);
        if (zA < HF.zStep2 && HF.zStep2 <= zB && zB - zA > 1e-6) {
          const dt = Math.max(0.02, 0.6 * HULL.hs2) / (zB - zA);
          const tF = Math.max(0.02 + dt, Math.min(0.98, (HF.zStep2 - zA) / (zB - zA))), tA = tF - dt;
          ins.push({ t: tA, mk: () => Object.assign(lerpRing(kept[k], kept[k + 1], tA, kept[k].name + '+s2'), { hullSide: 'A2' }) });
          ins.push({ t: tF, mk: () => Object.assign(lerpRing(kept[k], kept[k + 1], tF, kept[k].name + '+s2'), { hullSide: 'F2' }) });
          ins.sort((p, q) => p.t - q.t);
        }
      }
      if (HF && HF.on) {
        const zA = cageKeelZ(kept[k]), zB = cageKeelZ(kept[k + 1]);
        if (zA < HF.zStep && HF.zStep <= zB && zB - zA > 1e-6) {
          // HULL-B6 (the user's wireframe review: "give your step a little bit of elongation ... you've squeezed 4
          // edge loops into a tiny area"): the aft ring stands 0.6 x the step depth aft of the fore one (2 cm at least),
          // a step face raked over a real length, its loops spaced once subdivided. The water keeps the step a
          // vertical break at the fore ring (32_hydro's idealisation: the afterbody's first row from x 0+)
          const dt = Math.max(0.02, 0.6 * HULL.hs) / (zB - zA);
          const tF = Math.max(0.02 + dt, Math.min(0.98, (HF.zStep - zA) / (zB - zA))), tA = tF - dt;
          ins.push({ t: tA, mk: () => Object.assign(lerpRing(kept[k], kept[k + 1], tA, kept[k].name + '+s'), { hullSide: 'A' }) });
          ins.push({ t: tF, mk: () => Object.assign(lerpRing(kept[k], kept[k + 1], tF, kept[k].name + '+s'), { hullSide: 'F' }) });
          ins.sort((p, q) => p.t - q.t);
        }
      }
      for (const e of ins) { seq.push(e.mk()); stOf.push(stN + e.t); }
      const subs = 1 + ins.length;
      for (let s = 0; s < subs; s++) { bayOf.push(b.mat); openOf.push(b.open || null); }
      stN++;
    }
  }

  // HULL-B1: every ring's bottom as a boat — aft of the step (the step's aft ring included) on the afterbody's keel
  if (HULL) for (const r of seq) {
    if (!r.lv || hullDone.has(r.lv)) continue;
    hullDone.add(r.lv);
    const aft = HF.on && (r.hullSide === 'A' || (r.hullSide !== 'F' && cageKeelZ(r) < HF.zStep));
    const aft2 = HF.on && HF.zStep2 != null && (r.hullSide === 'A2' || (r.hullSide !== 'F2' && cageKeelZ(r) < HF.zStep2));   // (HULL-B31)
    cageHullVee(HULL, HF, r.lv, (aft ? HULL.hs : 0) + (aft2 ? HULL.hs2 : 0));
  }

  // guard levels on every ring (step 2)
  if (sv >= 2) for (const r of seq) {
    r.lv = { ...r.lv };
    r.lv.bandG = lerpLv(r.lv.band, r.lv.ceil, S.gBandT);
    r.lv.waistG = lerpLv(r.lv.waist, r.lv.floor, S.gWaistT);
  }

  // level order present on a ring, top -> bottom
  const ordOf = r => LV.filter(k => r.lv[k] != null);

  // ---- THE SURFACE FIELD's tables (G66) -----------------------------------
  const LVI = cageLvIndex(S);
  // sC: arc length around a ring's own polyline, datum ON THE WAIST RAIL.
  // The waist is the widest line and the one rail that is present at every
  // step, so anchoring there puts the tile seam on a real longeron instead
  // of mid-panel — and a stripe painted along a level is straight because
  // the level is, not because of where the arc starts.
  //
  // THE CENTRELINE COLUMN GETS ITS OWN ARC, and it must. A ring's roof and
  // keel levels exist TWICE — once on the flank (P/M) and once on the
  // centreline (C) — and the roof strip, the belly strip and every cap face
  // run between the two. Giving both the level's arc made those faces ZERO
  // WIDE in the field: measured on the built mesh, the rails and pillars
  // came out area-exact (1.000) while `body` sat at 0.554 with a tail to
  // 4.4, which is the smear those degenerate quads produce. So the C column
  // keeps walking around the section from its flank neighbour — further
  // above the waist, further below it — which is what the arc means.
  const arcOf = r => {
    const ord = ordOf(r), P0 = {};
    let s = 0;
    for (let i = ord.length - 1; i >= 0; i--) {          // keel -> roof
      if (i < ord.length - 1) {
        const a = r.lv[ord[i + 1]], b = r.lv[ord[i]];
        s += Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
      }
      P0[ord[i]] = s;
    }
    const w = P0.waist != null ? P0.waist
      : P0.floor != null ? P0.floor : 0;
    for (const k in P0) P0[k] -= w;
    // THE FLANK -> CENTRELINE TRAVERSE, SPLIT ONTO THE AXIS EACH COMPONENT
    // BELONGS TO. On a plain ring the centre column is the crown or the
    // keel, straight across the section, and the whole traverse is sC's. On
    // a NOSE ring, a cowl loop or the windscreen's centre chain the crown
    // LEADS — its own z is well forward of its flank's — and that part of
    // the traverse is an advance along the body, so it is sL's. Splitting
    // is not double counting: it is what parameterising a surface means.
    // Giving all of it to sC left the roof and belly strips with no extent
    // in the field; giving all of it to sL put the chain forward of the
    // nose ring on the ruler while sitting behind it in space.
    const C = {}, D = {}, L = {};
    for (const k of ord) {
      const l = r.lv[k];
      const cy = l.yC != null ? l.yC : l.y, cz = l.zC != null ? l.zC : l.z;
      const dL = Math.hypot(l.y - cy, l.z - cz);         // along the body
      const dC = Math.abs(l.x);                          // across the section
      D[k] = Math.hypot(dC, dL);            // the whole traverse — caps only
      L[k] = (cz > l.z ? -1 : 1) * dL;      // sL is +aft; a leading crown is -
      C[k] = P0[k] + (P0[k] >= 0 ? dC : -dC);
    }
    return { P: P0, C, D, L };
  };
  const sCOf = seq.map(arcOf);
  // sL: arc length along the WAIST rail, tail -> nose, then datum'd on the
  // firewall and flipped so it runs +AFT.
  const wz = r => r.lv.waist || r.lv.floor || r.lv.keel || r.lv.roof;
  const sLraw = [];
  {
    let acc = 0;
    for (let i = 0; i < seq.length; i++) {
      if (i) {
        const a = wz(seq[i - 1]), b = wz(seq[i]);
        acc += Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
      }
      sLraw.push(acc);
    }
  }
  // THE FIREWALL IS THE WINDSCREEN BASE, and the join already says so (G49):
  // the same `wsFront -> wsAft -> aeroWsA -> ring` first-resolvable chain the
  // tail arm is measured from. One description of where the firewall is.
  let iFw = -1;
  for (const nm of ['wsFront', 'wsAft', 'aeroWsA', 'ring']) {
    const j = seq.findIndex(r => r.name === nm);
    if (j >= 0) { iFw = j; break; }
  }
  if (iFw < 0) iFw = seq.length - 1;
  const sLOf = sLraw.map(v => sLraw[iFw] - v);
  // ONE RULER for anything off the ring lattice — the centre chain, the cowl
  // deck, the rod, the pod's boom. Their sL/st are read out of the seq's own
  // (waist z -> sL) and (waist z -> st) tables, linearly interpolated and
  // linearly EXTRAPOLATED past the ends (the rod runs aft of the tail cap).
  // Exact at every ring, monotone between: a special vertex never disagrees
  // with the lattice it joins.
  const zTab = seq.map(r => wz(r).z);
  const tabAt = (tab, z) => {
    const n = zTab.length;
    if (n === 1) return tab[0];
    let i = 0;
    while (i < n - 2 && zTab[i + 1] < z) i++;        // zTab ascends tail->nose
    const dz = zTab[i + 1] - zTab[i];
    const t = Math.abs(dz) < 1e-9 ? 0 : (z - zTab[i]) / dz;
    return tab[i] + (tab[i + 1] - tab[i]) * t;
  };
  const sLat = z => tabAt(sLOf, z);
  const stAt = z => tabAt(stOf, z);
  const sfOf = i => ({ sL: sLOf[i], sC: sCOf[i], st: stOf[i] });
  const sfAt = (z, arc) => ({ sL: sLat(z), sC: arc, st: stAt(z) });

  // ---- vertices -----------------------------------------------------------
  const V = [], F = [], dashRim = [], seamS = [], seamA = [];
  const dashRimA = [], seamSA = [];      // pod bubble: aft-half records
  const vid = new Map();
  // A: the per-vertex surface field, parallel to V. A weld hit KEEPS THE
  // FIRST value and that is correct by construction — every position two
  // call sites can both reach is a centreline vertex, where sC and lv are
  // per-level and sL/st are per-ring, so both sites compute the same four
  // numbers. The verdict (_surf_check.js) asserts there are no holes.
  const A = [];
  const P = (x, y, z, a) => {
    if (Math.abs(x) < 1e-9) x = 0;
    const k = x.toFixed(6) + ',' + y.toFixed(6) + ',' + z.toFixed(6);
    if (vid.has(k)) return vid.get(k);
    V.push([x, y, z]); A.push(a || null); vid.set(k, V.length - 1);
    return V.length - 1;
  };
  // the four numbers for one (ring, level, column): sf carries the ring's
  // sL/st and its two arc tables — the flank's and the centreline's.
  //
  // A CAP IS A POLE, and poles have no metric parameterisation. A cap grid
  // closes the end of the body with faces that run flank -> centreline
  // WITHIN ONE RING, so sL cannot advance across them and the field has no
  // area there — the tile smears across the nose bowl and the tail cone.
  // The convention: on a cap the flank-to-centre traverse is spent on sL,
  // UNROLLING THE LID ALONG THE BODY (capDir points away from the body, so
  // the tile keeps its size and its direction over the tip); everywhere
  // else the same traverse is spent on sC, CONTINUING AROUND THE SECTION
  // (which is what the crown and keel centrelines are). st does not advance
  // either way, and should not: a nose bowl IS one station.
  const aOf = (sf, k, cen) => {
    if (!sf) return null;
    const lvi = LVI[k] != null ? LVI[k] : 0;
    if (cen && sf.capDir && sf.sC)
      return [sf.sL + sf.capDir * (sf.sC.D[k] || 0),
              sf.sC.P[k] != null ? sf.sC.P[k] : 0, sf.st, lvi];
    if (cen && sf.sC)
      return [sf.sL + (sf.sC.L[k] || 0),
              sf.sC.C[k] != null ? sf.sC.C[k] : 0, sf.st, lvi];
    const t = sf.sC ? sf.sC.P : null;
    return [sf.sL, t && t[k] != null ? t[k] : 0, sf.st, lvi];
  };
  const face = (a, b, c, d, m) => F.push({ v: [a, b, c, d], m });
  // crease tags (step 'crease' only): max weight wins on shared edges
  const E = creaseMode ? new Map() : null;
  const tagE = (a, b, w) => {
    if (!E || !w || a === b || a == null || b == null) return;
    const k = cageEdgeKey(a, b);
    if (!(E.get(k) >= w)) E.set(k, w);
  };
  // the full ordered cycle of a ring's vertex ids, for perimeter creases
  const loopIds = (o, r) => {
    const lv = LV.filter(k => r.lv[k] != null);
    const out = [];
    if (o.C[lv[0]] != null) out.push(o.C[lv[0]]);
    for (const k of lv) if (o.P[k] != null) out.push(o.P[k]);
    if (o.C[lv[lv.length - 1]] != null) out.push(o.C[lv[lv.length - 1]]);
    for (let i = lv.length - 1; i >= 0; i--)
      if (o.M[lv[i]] != null) out.push(o.M[lv[i]]);
    return out;
  };
  const tagLoop = (o, r, w) => {
    const l = loopIds(o, r);
    for (let i = 0; i < l.length; i++) tagE(l[i], l[(i + 1) % l.length], w);
  };
  // crest mode: the roof/ceil rails BEND, and a pillar crease crossing a
  // bent rail corner-pins it (the refined crossing law: pins are invisible
  // on straight lines, ruinous on bent ones). Span pillars therefore keep
  // their crease only from the waistband down — the upper band goes soft,
  // which is what canopy hoops following a dome look like.
  const tagLoopLow = (o, r, w) => {
    const lv = LV.filter(k => r.lv[k] != null);
    const pts = [];
    if (o.C[lv[0]] != null) pts.push([lv[0], o.C[lv[0]]]);
    for (const k of lv) if (o.P[k] != null) pts.push([k, o.P[k]]);
    if (o.C[lv[lv.length - 1]] != null)
      pts.push([lv[lv.length - 1], o.C[lv[lv.length - 1]]]);
    for (let i = lv.length - 1; i >= 0; i--)
      if (o.M[lv[i]] != null) pts.push([lv[i], o.M[lv[i]]]);
    const hiL = k => k === 'roof' || k === 'ceil' || k === 'bandG';
    for (let i = 0; i < pts.length; i++) {
      const A = pts[i], B = pts[(i + 1) % pts.length];
      if (hiL(A[0]) || hiL(B[0])) continue;
      tagE(A[1], B[1], w);
    }
  };

  // (HULL-B39: a hull's ring loop, its bottom's edges spared - the floor, the fluted levels, the keel and its centre)
  const tagLoopHull = (o, r, w) => {
    const lv = LV.filter(k => r.lv[k] != null), pts = [];
    if (o.C[lv[0]] != null) pts.push([lv[0], o.C[lv[0]]]);
    for (const k of lv) if (o.P[k] != null) pts.push([k, o.P[k]]);
    if (o.C[lv[lv.length - 1]] != null) pts.push([lv[lv.length - 1], o.C[lv[lv.length - 1]]]);
    for (let i = lv.length - 1; i >= 0; i--) if (o.M[lv[i]] != null) pts.push([lv[i], o.M[lv[i]]]);
    for (let i = 0; i < pts.length; i++) {
      const A = pts[i], B = pts[(i + 1) % pts.length];
      if (FLOWS.has(A[0]) || FLOWS.has(B[0])) continue;
      tagE(A[1], B[1], w);
    }
  };
  const mkIds = (r, capRing, sf) => {
    const o = { P: {}, M: {}, C: {} };
    for (const k of LV) {
      const l = r.lv[k];
      if (!l) continue;
      const a = aOf(sf, k);
      o.P[k] = P(l.x, l.y, l.z, a);
      o.M[k] = P(-l.x, l.y, l.z, a);
      if (k === 'roof' || k === 'keel' || k === 'waist' && r.kind === 'nose'
          || capRing)
        o.C[k] = P(0, l.yC != null ? l.yC : l.y, l.zC != null ? l.zC : l.z,
                   aOf(sf, k, 1));
    }
    return o;
  };
  // seq is built TAIL-FIRST, so the cap at i 0 is the tail (it unrolls
  // aft, +1) and the aero cap at the end is the nose (forward, -1)
  const ids = seq.map((r, i) => {
    const cap = (i === 0 && !MIR) ? 1
      : (R.aero && i === seq.length - 1) ? -1 : 0;
    return mkIds(r, !!cap, { ...sfOf(i), capDir: cap });
  });

  // ---- cap grids ----------------------------------------------------------
  // One mechanism for both fuselage ends. 'aperture' = the engine face
  // (pusher rear / later the cowl front): the whole face reads as the
  // pillarFront panel; the crease weight on the cap ring decides dome
  // (low, aero radome) vs flat cut (high).
  const capMat = aperture => (hi, lo) =>
      aperture ? 'pillarFront'
    : hi === 'roof' && lo === 'ceil' ? 'ceilingLoop'
    : hi === 'floor' ? 'floorLoop'
    : hi === 'band' && lo === 'waist' ? 'waistband'
    : 'body';
  const emitCap = (o, r, mf, mark) => {
    const pres = ordOf(r);
    for (let i = 0; i < pres.length - 1; i++) {
      const hi = pres[i], lo = pres[i + 1], m = mf(hi, lo);
      face(o.P[hi], o.P[lo], o.C[lo], o.C[hi], m);
      face(o.C[hi], o.C[lo], o.M[lo], o.M[hi], m);
      // aperture caps are marked so the interior pass can back them with
      // a firewall panel (crease mode only, like the win/door marks)
      if (mark && creaseMode)
        F[F.length - 1].capFace = F[F.length - 2].capFace = 1;
    }
  };
  // mirrored pod: seq[0] is pilCabB — its aft side is covered by the
  // reflected half, never a cap
  // (SEAPLANES 22 Nov: a hull's tail cut is the transom of the one-section afterbody - 'taper' whole, not the level
  // pairs' bands, which drew three seams across it)
  if (!MIR)
    emitCap(ids[0], seq[0], +S.hullTailCut > 0 && !(S.config && S.config.rearAperture) ? () => 'taper'
              : capMat(S.config && S.config.rearAperture),
            !!(S.config && S.config.rearAperture));

  // ---- THE ROD (G26) ------------------------------------------------------
  // The tube IS the boom and the tail (user ruling): the table stopped
  // at the aft bulkhead, capped above — the rod is its OWN closed
  // component, bare, fin and stab clamping straight onto it. Root ring
  // embedded 10 mm into the pillar band (never coplanar with the aft
  // cap), constant section to the tail tip, both cap rings creased,
  // length edges smooth. Called AFTER orientCage: the flood never
  // reaches a second component and the global volume flip follows the
  // fuselage — this component normalizes itself.
  const emitRodFree = () => {
    if (MIR || !S.rod || S.rod.twin || !R.rodSpan) return;
    if (S.rod.bare) return;                                  // CAR-1: no tube - the pod alone
    const F0 = F.length;
    const rT = R.rodSpan.ring('rodTip', R.rodSpan.zTip);
    const rR = R.rodSpan.ring('rodRoot', R.rodSpan.zRoot + 0.01);
    if (sv >= 2) for (const r of [rT, rR]) {
      r.lv = { ...r.lv };
      r.lv.bandG = lerpLv(r.lv.band, r.lv.ceil, S.gBandT);
      r.lv.waistG = lerpLv(r.lv.waist, r.lv.floor, S.gWaistT);
    }
    // The rod is its own component and its own single bay. st COUNTS
    // FORWARD everywhere (seq is built tail-first, so the tail is 0 and the
    // nose is highest) and the rod runs aft of the bulkhead, so its tip is
    // -1, not +1. Its root takes the fuselage's ruler where it sits and the
    // TIP CONTINUES THE ARC from there, so the tube's own length is metric
    // whatever the datum: a tape crossing the aft bulkhead does not jump and
    // the rod inherits no extrapolation error.
    const wR = wz(rR), wT = wz(rT);
    const sLR = sLat(wR.z);
    const b = mkIds(rR, true, { sL: sLR, sC: arcOf(rR), st: 0, capDir: -1 });
    const a = mkIds(rT, true, {
      sL: sLR + Math.hypot(wT.x - wR.x, wT.y - wR.y, wT.z - wR.z),
      sC: arcOf(rT), st: -1, capDir: 1 });
    const M2 = 'boomTube';
    face(a.C.roof, b.C.roof, b.P.roof, a.P.roof, M2);
    face(a.M.roof, b.M.roof, b.C.roof, a.C.roof, M2);
    const sh = ordOf(rT);
    for (let k = 0; k + 1 < sh.length; k++) {
      const hi = sh[k], lo = sh[k + 1];
      face(a.P[hi], b.P[hi], b.P[lo], a.P[lo], M2);
      face(a.M[lo], b.M[lo], b.M[hi], a.M[hi], M2);
    }
    face(a.P.keel, b.P.keel, b.C.keel, a.C.keel, M2);
    face(a.C.keel, b.C.keel, b.M.keel, a.M.keel, M2);
    emitCap(a, rT, () => M2);                    // tip: the aft-cap grid
    const nCap0 = F.length;
    emitCap(b, rR, () => M2);                    // root grid faces forward
    for (let i = nCap0; i < F.length; i++) F[i].v.reverse();
    if (E) { tagLoop(a, rT, CW.cap); tagLoop(b, rR, CW.cap); }
    // winding is consistent by construction; one signed volume decides
    // in/out for the whole slice
    let vol = 0;
    for (let i = F0; i < F.length; i++) {
      const p = F[i].v.map(vi => V[vi]);
      for (let t = 1; t + 1 < p.length; t++) {
        const [q, r2, s2] = [p[0], p[t], p[t + 1]];
        vol += q[0] * (r2[1] * s2[2] - r2[2] * s2[1])
             - q[1] * (r2[0] * s2[2] - r2[2] * s2[0])
             + q[2] * (r2[0] * s2[1] - r2[1] * s2[0]);
      }
    }
    if (vol < 0) for (let i = F0; i < F.length; i++) F[i].v.reverse();
  };

  // ---- bridge the ring sequence ------------------------------------------
  const bandMat = (mat, hi, lo) =>
      hi === 'roof' ? (lo === 'ceil' ? mat.ceilB : mat.glass)  // step 0: roof->waist
    : hi === 'ceil' ? mat.glass
    : hi === 'bandG' ? mat.bandG
    : hi === 'band' ? mat.band
    : hi === 'waist' ? (lo === 'waistG' ? mat.waistG : mat.door)
    : hi === 'waistG' ? mat.door
    : mat.floorB;                                              // floor->keel
  for (let i = 0; i < seq.length - 1; i++) {
    const a = ids[i], b = ids[i + 1], mat = bayOf[i];
    // bay identity: inserted rings (crest/crestB formers) belong to the
    // station bay behind them — walk back for the OWNING station's name
    // (door marks and the canopy tests key on it)
    let bi = i;
    while (bi > 0 && /^crest/.test(seq[bi].name)) bi--;
    const bayName = seq[bi].name;
    // canopy: pilot-area gaps = the pilot + quarter bays (pilot glass,
    // not a pillar); the A-pillar band gap joins the cut in 'open' only
    const cnPilot = CNY && !isPillarMat(mat) && mat.glass === 'pilotWindow';
    // G3511: an OPEN occupant section's opening sub-bay — the faces above
    // the section's own cut rail are not emitted (whole lattice faces)
    const op = openOf[i];
    const cut = (CNCUT && (cnPilot
      || (CNCUT.mode === 'open' && bayName === 'wsAft'))) || !!op;
    const cutHere = op ? opHi : cutHi;
    if (!cut) {
      face(a.C.roof, b.C.roof, b.P.roof, a.P.roof, mat.roof);
      face(a.M.roof, b.M.roof, b.C.roof, a.C.roof, mat.roof);
      // the roof strip is glass when the skylight covers this bay; marking
      // it joins the two sides across the centreline, so bubble + skylight
      // union-finds into ONE door-to-door arch per bay
      if (creaseMode && mat.roof === 'skyWindows')
        F[F.length - 1].win = F[F.length - 2].win = 1;
    }
    // the exposed rail is a boundary — it must stay put through CC:
    // weight 3. The FRONT segments (A-pillar gap) are also RECORDED as
    // the dash base line for 'open' mode: generic boundary tracing is
    // poisoned there (the door hole merges with the cockpit rim once
    // the roof is gone, and interior sheets add their own boundaries) —
    // the emitter KNOWS the seam, so it says so, exactly like wsBase.
    if (E && op) {
      // G3511: the opening's side edges — the cut rail, a boundary: weight 3
      // (the crease law), recorded as the coaming's seam
      tagE(a.P[opLv], b.P[opLv], 3); tagE(a.M[opLv], b.M[opLv], 3);
      openRim.push([a.P[opLv], b.P[opLv]], [a.M[opLv], b.M[opLv]]);
    }
    if (E && cut && !op) {
      // bubble (user): the WHOLE window-pillar section flows smooth —
      // the quarter-bay rim relaxes to 1 and the slope rim below goes
      // free, so the old A-pillar fold melts; the canopy follows the
      // rounded seam automatically because it SAMPLES the displayed
      // boundary (the post-pass strategy pays off here)
      const wRim = CNBUB && bayName === 'ring' ? 1 : 3;
      tagE(a.P[cutLv], b.P[cutLv], wRim);
      tagE(a.M[cutLv], b.M[cutLv], wRim);
      if (bayName === 'wsAft') {
        dashRim.push([a.P[cutLv], b.P[cutLv]], [a.M[cutLv], b.M[cutLv]]);
      }
      // bubble: the sill rails are the canopy's side boundary (seamS)
      if (CNBUB && cnPilot) {
        seamS.push([a.P[cutLv], b.P[cutLv]], [a.M[cutLv], b.M[cutLv]]);
      }
    }
    const sh = ordOf(seq[i]).filter(k => seq[i + 1].lv[k] != null);
    // HULL-B40 (the user: "the rounded section on the aft side of the door. Where does this come from?"): on a hull a
    // pillar's band ENDS AT THE WAIST - below it the ring creases are spared (the bottom stays soft, tagLoopHull), so a
    // pillar painted on down the topsides and the bottom was a soft-edged dark shape, a rounded blot behind the door
    const pilLow = HULL && isPillarMat(mat), lowK = k => k === 'waist' || k === 'waistG' || FLOWS.has(k);
    for (let k = 0; k < sh.length - 1; k++) {
      const hi = sh[k], lo = sh[k + 1], m = pilLow && lowK(hi) ? bandMat(CAGE_MAT.plain, hi, lo) : bandMat(mat, hi, lo);
      if (cut && cutHere(hi)) continue;
      face(a.P[hi], b.P[hi], b.P[lo], a.P[lo], m);
      face(a.M[lo], b.M[lo], b.M[hi], a.M[hi], m);
      // zone marks (crease mode only). win = any glass band (side windows,
      // aero windscreen). door = THE WHOLE DOOR (user spec): it encompasses
      // the window and runs from the window top down to almost the bottom
      // of the plane — glass + waistband + door band (+ the floor band when
      // 'deep'), pillar to pillar; only the thin ceiling band remains above
      // it. Doors on the pilot bay and, optionally, every pax bay.
      if (creaseMode) {
        // any band in a glass material is window: the ceil band always,
        // and the ceiling band (hi 'roof' -> ceilB) when bubble routes it
        // to the bay glass — marks follow materials, never a level list
        if (m === 'pilotWindow' || m === 'pasengerWindow'
            || m === 'windshield')
          F[F.length - 1].win = F[F.length - 2].win = 1;
        const D = (S.config && S.config.doors) || {};
        // the pilot door spans pillar to pillar in the REAL sense: from the
        // cabin pillar forward THROUGH the quarter bay to the A-pillar, so
        // its front edge follows the windshield slant (user's yellow
        // outline). The quarter bay starts at the window ring.
        const doorBay = !isPillarMat(mat) &&
          ((D.pilot && mat.glass === 'pilotWindow'
            && (/^pilCab/.test(bayName) || bayName === 'ring'))
           || (D.pax && mat.glass === 'pasengerWindow'
               && /^pilPax[BM]/.test(bayName)
               // (12 Nov, FIT-PROCEDURE: "pax doors only for the 2 first sections") doors.paxFront = N: only the N
               // bays nearest the cockpit (bays count from the aft one, 0); absent: every bay, as always
               && (D.paxFront == null || (parseInt(bayName.slice(7), 10) || 0) >= (S.pax.count || 0) - D.paxFront)));
        if (doorBay && (hi === 'ceil' || hi === 'band' || hi === 'waist'
            || (D.deep && hi === 'floor'))) {
          F[F.length - 1].door = F[F.length - 2].door = 1;
          // door identity: which door this face belongs to, so each door
          // can carry its own sill ('pilot', 'pax0', 'pax1', ...)
          const dk = mat.glass === 'pilotWindow' ? 'pilot'
            : 'pax' + (parseInt(bayName.slice(7), 10) || 0);
          F[F.length - 1].doorKey = F[F.length - 2].doorKey = dk;
        }
      }
    }
    face(a.P.keel, b.P.keel, b.C.keel, a.C.keel, pilLow ? CAGE_MAT.plain.belly : mat.belly);
    face(a.C.keel, b.C.keel, b.M.keel, a.M.keel, pilLow ? CAGE_MAT.plain.belly : mat.belly);
    // longitudinal rails: the sill (waist) and waistband-top lines stay
    // crisp the whole length — this is what the guard levels did. The ceil
    // rail gets a gentle continuous crease too: it anchors the top edge of
    // the window zones (else the dome above pulls the boundary past the
    // pinned window frames and the reveal band folds).
    // THE BELLY IS FLAT BETWEEN THE LONGERONS (G319, the user: "flatten
    // the belly between the longerons so the shock struts clear"): the
    // keel rail — the lower longeron — is creased like the sill, so the
    // panel between the two keel corners stays the plane the cage drew and
    // the corner stays a corner. Uncreased, subdivision rounded the corner
    // over ~25 cm of the flank, and a fitting bolted on that corner (the
    // Cub's crossed shock struts) had its bar 35 mm inside the round. A
    // round-bottom pod (botRound) fades the crease out: its keel level has
    // moved up the arc and a corner there would be a kink on a curve.
    if (E) for (const [k, w] of [['waist', CW.sill], ['band', CW.band],
                                 ['ceil', CW.ceil], ...(FLV.length ? flutedTags : [['keel', CW.keelW]])]) {
      if (a.P[k] != null && b.P[k] != null) {
        tagE(a.P[k], b.P[k], w);
        tagE(a.M[k], b.M[k], w);
      }
    }
    // HULL-B1: THE KEEL LINE — a V must stay a V under Catmull-Clark (the chine is crKeel's, above)
    if (E && HULL && a.C.keel != null && b.C.keel != null) tagE(a.C.keel, b.C.keel, 3);
  }
  // ring-loop creases: pillar bands, caps and the windshield frame — what
  // the guard RINGS did. The window ring itself stays untagged (the
  // template left it unguarded: glass on both sides).
  if (E) {
    const fam = nm =>
        nm === 'tailCap' ? CW.cap
      : nm === 'tailMid' || nm === 'tailPost' ? CW.pillar
      // (HULL-B40: on a hull with a buoyant taper the cabin's aft face and the taper's end are skin, not ribs)
      : S.hullTaper && HULL && (/^pilTaper/.test(nm) || /^pilPax/.test(nm)) ? 0
      : /^pilPax/.test(nm) || /^pilCab/.test(nm)
        || /^pilTaper/.test(nm) ? CW.pillar
      // a frame ring crease would PIN the repositioned canopy (bent
      // crossing) — the bubble's front frame is the seam crease instead
      // bubble: the remaining window-pillar ring must read SMOOTH (user:
      // "round the angles of the pillar — relaxing its crease should
      // work") — the front corner surface rounds with it
      : nm === 'wsAft' || nm === 'wsFront' ? (CNBUB ? 0 : CW.frame)
      : /^aeroWs/.test(nm) ? CW.frame
      : nm === 'noseTip' ? (CW.frontCap != null ? CW.frontCap : 0.3)
      : 0;
    const crestOn = !!(S.config && S.config.crest && S.config.crest.h > 0);
    // HULL-B1: THE STEP's two edges, across the bottom chine to chine (the step face stays a face)
    if (HULL) seq.forEach((r, i) => {
      if (!r.hullSide) return;
      const o = ids[i];
      if (o.P.keel != null && o.C.keel != null) { tagE(o.P.keel, o.C.keel, 3); tagE(o.C.keel, o.M.keel, 3); }
      // (HULL-B39: a fluted bottom's step runs chine -> arcs -> ridge -> keel)
      const bot = ['chine', 'fluteO', 'ridge', 'keel'].filter(k => o.P[k] != null);
      for (let j = 0; j + 1 < bot.length; j++) { tagE(o.P[bot[j]], o.P[bot[j + 1]], 3); tagE(o.M[bot[j]], o.M[bot[j + 1]], 3); }
    });
    seq.forEach((r, i) => {
      const w = fam(r.name);
      if (!w) return;
      // HULL-B39 (the user, the Super Petrel: "the petrel does not have the front step. It has a smooth hull till the step
      // at the back"): a frame's or a pillar's ring crease ran round the whole loop - across a HULL's bottom it is a
      // transverse knuckle that reads as a step. On a hull the bottom's edges (the floor down to the keel) stay soft
      if (HULL) tagLoopHull(ids[i], r, w);
      else if (crestOn && (/^pilPax/.test(r.name) || /^pilCab/.test(r.name)))
        tagLoopLow(ids[i], r, w);
      else tagLoop(ids[i], r, w);
    });
    // G3511: the openings' aft and fore edges — the coaming rings' (or the
    // bay's own rings') upper arcs, rail to rail through the crown: weight
    // 3, recorded with the side edges as the coaming's closed seam; the
    // FORE arc separately too (the small screen stands ahead of it)
    if (OPN) {
      const arcRun = (o, r) => {
        const upper = LV.slice(0, LV.indexOf(opLv) + 1).filter(k => r.lv[k] != null);
        const run = [];
        for (let k = upper.length - 1; k >= 0; k--) run.push(o.P[upper[k]]);
        run.push(o.C.roof);
        for (let k = 0; k < upper.length; k++) run.push(o.M[upper[k]]);
        return run;
      };
      for (let i = 0; i + 1 < seq.length; i++) {
        if (!openOf[i]) continue;
        for (const [j, fore] of [[i, false], [i + 1, true]]) {
          if ((fore ? openOf[i + 1] : (i > 0 && openOf[i - 1]))) continue;
          const run = arcRun(ids[j], seq[j]);
          for (let k = 0; k + 1 < run.length; k++) {
            tagE(run[k], run[k + 1], 3);
            openRim.push([run[k], run[k + 1]]);
            if (fore) openFore.push([run[k], run[k + 1]]);
            if (fore && openOf[i] === (OPN.pilotAt || 'cp')) openForePil.push([run[k], run[k + 1]]);
          }
        }
      }
    }
    // bubble: the arch's front-face outline above the cut is the canopy's
    // rear boundary (seamA) — the ordered upper run of the pilCabB loop,
    // foot to foot through the crown
    if (CNBUB) {
      const i2 = seq.findIndex(r => r.name === 'pilCabB');
      if (i2 >= 0) {
        const o = ids[i2];
        const upper = LV.slice(0, LV.indexOf(cutLv) + 1);  // roof..cutLv
        const run = [];
        for (let k = upper.length - 1; k >= 0; k--)
          if (o.P[upper[k]] != null) run.push(o.P[upper[k]]);
        if (o.C.roof != null) run.push(o.C.roof);
        for (let k = 0; k < upper.length; k++)
          if (o.M[upper[k]] != null) run.push(o.M[upper[k]]);
        for (let k = 0; k + 1 < run.length; k++)
          seamA.push([run[k], run[k + 1]]);
      }
    }
  }

  // ---- forward end --------------------------------------------------------
  // aero mode: the rings already ran to the tip — close with the front cap
  if (R.aero) {
    // G3510: with a nose engine the cap is the ENGINE FACE (marked as the
    // cowl nose marks its own), its edge crisp at the nose cap's weight
    emitCap(ids[seq.length - 1], seq[seq.length - 1], capMat(false), !!R.aeroFace);
    if (E && R.aeroFace)
      tagLoop(ids[seq.length - 1], seq[seq.length - 1], CW.noseCap != null ? CW.noseCap : CW.cap);
    orientCage({ V, F });
    emitRodFree();
    const outA = E ? { V, F, E, A } : { V, F, A };
    if (openRim.length) { outA.openRim = openRim; outA.openFore = openFore; outA.openForePil = openForePil; outA.seamKeys = ['openRim', 'openFore', 'openForePil']; }
    if (HULL) outA.hull = hullRecord();        // HULL-B2: the round body's rings ARE its bow
    return outA;
  }

  // ---- windshield slope + deck + cowl + nose (cowl mode) ------------------
  let mirAp = null;      // mirrored pod: aperture ring + its cap face range
  {
    const iF = seq.length - 1;                 // wsFront is last in seq
    const a = ids[iF];
    // centre chain
    const chLv = sv >= 2 ? ['ceil', 'bandG', 'band', 'waist']
               : sv === 1 ? ['ceil', 'band', 'waist'] : ['waist'];
    const chAll = { ...R.chain };
    if (sv >= 2) chAll.bandG = lerpLv(chAll.band, chAll.ceil, S.gBandT);
    const chain = { roof: a.C.roof };
    // The chain is wsFront's upper levels FOLDED FORWARD onto the
    // centreline, and it is neither a centre column nor a cap. Each level
    // folds to its OWN z — the chain's waist sits ~0.56 m ahead of the
    // flank it comes from, its ceiling only ~0.13 m — so the fold is a real
    // advance along the body and sL has to carry it, or the whole
    // windshield slope has no extent in the field and smears.
    //
    // The advance is measured IN THE BODY PLANE (y, z) and the sideways x
    // is deliberately left out: x is the fold itself, and the fold is what
    // sC already describes. Spending the full 3-D traverse on sL instead
    // overshot by the flank's own half-width and put the chain FORWARD of
    // the nose ring on the ruler while sitting behind it in space — which
    // is the one inversion the verdict found.
    {
      const sfF = sfOf(iF), wsL = seq[iF].lv;
      for (const k of chLv) {
        const src = wsL[k] || wsL.waist;
        const d = Math.hypot(src.y - chAll[k].y, src.z - chAll[k].z);
        chain[k] = P(0, chAll[k].y, chAll[k].z,
          [sfF.sL - d, sfF.sC.P[k] != null ? sfF.sC.P[k] : 0, sfF.st,
           LVI[k] != null ? LVI[k] : 0]);
      }
    }
    // slope bands: wsFront flank columns fold to the chain
    const sOrd = ['roof'].concat(chLv);
    const bub = S.top && S.top.bubble;
    const slopeMat = (hi, lo) =>
        hi === 'roof' ? (lo === 'ceil' && !bub ? 'ceilingLoop' : 'windshield')
      : hi === 'ceil' || hi === 'bandG' ? 'windshield'
      // WS-TO-WAIST (the user, 15 Nov, the 172: 'a little vertical part of fuselage on the windshield which the real
      // plane doesn't have ... make this all glass'): the screen's waistband strip glazed down to the waist. Absent: as built
      : S.wsToWaist ? 'windshield'
      : 'waistband';
    const cutSlope = CNCUT
      && (CNCUT.mode === 'open' || CNCUT.mode === 'bubble');
    // WS-SHOULDER (15 Nov, the 172, the user: "our windscreen is sort of a V, while the original shape is very much a U
    // ... a lot flatter in the middle ... curves much more outward"): a SHOULDER COLUMN each side between the pillar and
    // the centre chain, on every slope level under the roof. Seen from above the screen's rails run pillar -> shoulder ->
    // centre: the shoulder sits `x` of the way out (a fraction of the pillar's half-width) and `f` of the way forward
    // from the straight pillar-to-centre line to the centre's own station - f 1 is a flat front turning at the
    // shoulders. The top band (roof -> ceiling) and the first deck band close as five-cornered faces, so the roof and
    // the nose keep their columns. Absent (S.wsShoulder unset): the two-column screen, byte for byte
    const SHO = !cutSlope && !CNBUB && S.wsShoulder ? S.wsShoulder : null;
    const shP = {}, shM = {};
    if (SHO) {
      const X = Math.max(0.05, Math.min(0.98, SHO.x)), u = 1 - X;
      // the forward share eases from the base (full) to the ceiling (x `top`) by the pillar's own height
      const yW = a.P.waist != null ? V[a.P.waist][1] : 0, yT = a.P.ceil != null ? V[a.P.ceil][1] : yW + 1;
      // (16 Nov, the user: "the little protrusion around the windshield"): `base` the forward share AT THE BASE (absent
      // 1: full, as before) - a shoulder pushed forward at the waist stands over a deck already curving down to the nose,
      // and the screen's corner hung outside the skin; 0 keeps the base on the straight pillar-to-centre line
      const B0 = SHO.base != null ? SHO.base : 1;
      const fAt = y => { const w = Math.max(0, Math.min(1, (yT - y) / ((yT - yW) || 1e-9))); return SHO.f * (SHO.top + (B0 - SHO.top) * w); };
      const mk = (pi, k) => {
        const p = V[pi], c = V[chain[k]], fw = fAt(p[1]);
        const aP = A[pi], aC = A[chain[k]];
        const at = aP && aC ? aP.map((v, i) => v + (aC[i] - v) * u) : (aP || aC);
        return P(p[0] * X, p[1] + (c[1] - p[1]) * u, p[2] + (c[2] - p[2]) * (u + (1 - u) * fw), at);
      };
      for (const k of chLv) if (a.P[k] != null && a.M[k] != null && chain[k] != null) {
        shP[k] = mk(a.P[k], k); shM[k] = mk(a.M[k], k);
      }
    }
    for (let k = 0; k < sOrd.length - 1; k++) {
      const hi = sOrd[k], lo = sOrd[k + 1], m = slopeMat(hi, lo);
      if (cutSlope && cutHi(hi)) continue;      // 'open': no windshield
      if (SHO && shP[lo] != null && (hi === 'roof' || shP[hi] != null)) {
        const f0 = F.length;
        if (hi === 'roof') {
          F.push({ v: [a.P[hi], a.P[lo], shP[lo], chain[lo], chain[hi]], m });
          F.push({ v: [chain[hi], chain[lo], shM[lo], a.M[lo], a.M[hi]], m });
        } else {
          face(a.P[hi], a.P[lo], shP[lo], shP[hi], m);
          face(shP[hi], shP[lo], chain[lo], chain[hi], m);
          face(chain[hi], chain[lo], shM[lo], shM[hi], m);
          face(shM[hi], shM[lo], a.M[lo], a.M[hi], m);
        }
        if (creaseMode && m === 'windshield') for (let q = f0; q < F.length; q++) F[q].win = 1;
        continue;
      }
      face(a.P[hi], a.P[lo], chain[lo], chain[hi], m);
      face(chain[hi], chain[lo], a.M[lo], a.M[hi], m);
      // the windshield glass gets a joint too; left and right share the
      // centre-chain edges so the union-find yields ONE zone with one
      // outline around the whole screen
      if (creaseMode && m === 'windshield')
        F[F.length - 1].win = F[F.length - 2].win = 1;
    }
    // the rails continue across the slope: sill = the windshield base edge
    // (bubble: released — the front must flow, user ruling)
    if (E && !CNBUB) for (const [k, w] of [['waist', CW.sill], ['band', CW.band],
                                 ['ceil', CW.ceil]]) {
      if (a.P[k] != null && chain[k] != null) {
        if (shP[k] != null) {                     // WS-SHOULDER: the rail runs through the shoulders
          tagE(a.P[k], shP[k], w); tagE(shP[k], chain[k], w);
          tagE(chain[k], shM[k], w); tagE(shM[k], a.M[k], w);
        } else {
          tagE(a.P[k], chain[k], w);
          tagE(chain[k], a.M[k], w);
        }
      }
    }
    // the exposed slope rail is a boundary: weight 3, and it is the
    // front arc of the dash base line
    if (E && cutSlope && a.P[cutLv] != null
        && chain[cutLv] != null) {
      if (!CNBUB) {
        tagE(a.P[cutLv], chain[cutLv], 3);
        tagE(chain[cutLv], a.M[cutLv], 3);
      }
      dashRim.push([a.P[cutLv], chain[cutLv]], [chain[cutLv], a.M[cutLv]]);
    }
    // (the G16c v2 in-cage canopy emission lived here — moved to the
    // cageCanopy POST-PASS same day: fusing to cage verts froze the
    // seam's ANGULAR cage shape, when the target is the smooth curve
    // the displayed seam takes after subdivision. The seam recordings
    // above are its input.)

    // nose rings (waist = the deck edge; centre cols via yC/zC)
    const noseSeq = [];
    const prepNose = src => {
      const r = { name: src.name, kind: 'nose', lv: { ...src.lv } };
      if (sv === 0) delete r.lv.floor;
      if (sv >= 2) r.lv.waistG = lerpLv(r.lv.waist, r.lv.floor, S.gWaistT);
      return r;
    };
    // THE COWL PROFILE — one parametric mechanism for both nose finishes.
    // N sample loops interpolate the windshield-base section toward the
    // nose ring along z, with the DIMS eased by an ellipse blend: ease 0 =
    // straight loft (engine nose), ease 1 = fat-then-fast convex (aero).
    // z advances linearly while dims lag, so the outline bulges outward —
    // never concave. finish 'engine' keeps the twin ring + pillarFront
    // band + flat-ish cap (the firewall face; the game's cowl assembly
    // bolts on there). finish 'aero' skips the aperture band and ends in
    // a tiny drooped ring + domed cap: the FINAL nose, nicely convex.
    const CFGb = S.config || {};
    const aeroFin = CFGb.noseFinish === 'aero';
    const cowl = CFGb.cowl || { loops: 0, ease: 0, bulge: 1 };
    const wsLv = seq[iF].lv;
    const wsLow = {
      waist: { x: wsLv.waist.x, y: wsLv.waist.y, z: wsLv.waist.z,
               yC: chAll.waist.y, zC: chAll.waist.z },
      floor: { x: wsLv.floor.x, y: wsLv.floor.y, z: wsLv.floor.z,
               yC: wsLv.floor.y, zC: wsLv.floor.z },
      keel:  wsLv.keel,
    };
    for (const k of FLV) if (wsLv[k]) wsLow[k] = wsLv[k];      // (HULL-B39: a fluted hull's bottom runs on into the bow)
    const NLO = ['waist', 'floor', ...FLV, 'keel'].filter(k => wsLow[k]), NBO = NLO.filter(k => k !== 'waist');
    // G468, TRIED AND WITHDRAWN (playtest item 73, "the polygonality of the
    // nose is very visible from the cockpit"): a ring every 0.14 m of the
    // nose run whatever `front rings` says. It smooths the deck (the row at
    // 2-3 does the same by hand) but GATE CAGEFIT holds the generator to the
    // user's Blender template ring for ring, and the template's nose run is
    // 0.6 m on no loops - an automatic ring is a different cage. The fix
    // belongs to the BIRTH (a `front rings` default in the design flow), not
    // to the loft; owed.
    if (cowl.loops > 0 && sv >= 1) {
      const target = (aeroFin ? R.noseRing : R.noseTwin).lv;
      // G3579: THE DOME (cowl.dome, 0 = every build before, verbatim). The dims ease toward the true quarter-ellipse
      // (1 - sqrt(1 - t^2): the section closing at the tip with its tangent square to the axis, a dome, not a cone) and
      // the loops are spaced EVENLY ALONG THE ARC (t = sin phi) instead of along the axis, so they crowd in where the nose
      // turns fastest - the facets and the point of an evenly spaced loft were the last 1/(N+1) of the run in one step
      const dome = cowl.dome || 0;
      const domeEase = ez => ez + (1 - ez) * dome;
      for (let i = 1; i <= cowl.loops; i++) {
        const tL = i / (cowl.loops + 1);
        const t = dome > 0 ? tL + (Math.sin(tL * Math.PI / 2) - tL) * dome : tL;
        // T2.3: the deck (waist + crown) eases by cowl.ease, the keel and
        // the floor by cowl.easeBot — one number when the row follows
        const eAt = ez0 => { const ez = domeEase(ez0); return t * (1 - ez) + (1 - Math.sqrt(Math.max(0, 1 - t * t))) * ez; };
        const e = eAt(cowl.ease), eB = eAt(cowl.easeBot != null ? cowl.easeBot : cowl.ease);
        const bg = 1 + (cowl.bulge - 1) * Math.sin(Math.PI * t);
        const lv = {};
        for (const k of NLO) {
          const tg = target[k] || (FLV.includes(k) ? target.keel : null);     // (HULL-B41: never a level on one side only)
          if (!tg) continue;
          lv[k] = lerpLv(wsLow[k], tg, k === 'waist' ? e : eB);
          // dims follow the eased blend, z stays linear — that lag IS the
          // convexity
          lv[k].z = wsLow[k].z + (tg.z - wsLow[k].z) * t;
          if (lv[k].zC != null) {
            const az = wsLow[k].zC != null ? wsLow[k].zC : wsLow[k].z;
            const bz = tg.zC != null ? tg.zC : tg.z;
            lv[k].zC = az + (bz - az) * t;
          }
        }
        const wY = lv.waist.y, wYC = lv.waist.yC;
        for (const k of NBO) {
          if (!lv[k]) continue;
          lv[k].x *= bg;
          lv[k].y = wY + (lv[k].y - wY) * bg;
          if (lv[k].yC != null) lv[k].yC = wYC + (lv[k].yC - wYC) * bg;
        }
        lv.waist.x *= bg;
        // ring editor: per-loop flank width offset (the intermediate
        // loops between the cabin and the nose are individually
        // settable, user ruling)
        const cwO = S.ringOff && S.ringOff.cowl
          ? (S.ringOff.cowl[i - 1] || 0) : 0;
        if (cwO) for (const k of NLO)
          if (lv[k]) lv[k].x += cwO;
        noseSeq.push(prepNose({ name: 'cowlLoop' + i, lv }));
      }
    }
    // the TWIN BAND STAYS in aero finish too (user: the pillar is a
    // structural station, not an engine accessory — it vanished with
    // pusher/aero configs); the cone runs cowl -> band -> tip
    if (sv >= 1) {
      let tw;
      if (aeroFin) {
        // aero cone: the band's TEMPLATE section is engine-sized and
        // shouldered out of the taper (user: the nose kept a fat
        // face). The twin's whole section now sits ON the cowl
        // profile at its own z — the same math as the loops — so the
        // cone runs smooth through the band to the (collapsible) tip.
        const zw2 = wsLow.waist.z, zr2 = R.noseRing.lv.waist.z;
        const t2 = Math.max(0, Math.min(1,
          (R.noseTwin.lv.waist.z - zw2) / ((zr2 - zw2) || 1e-9)));
        const e2At = ez0 => { const ez = ez0 + (1 - ez0) * (cowl.dome || 0);   // G3579: the dome's ease
          return t2 * (1 - ez) + (1 - Math.sqrt(Math.max(0, 1 - t2 * t2))) * ez; };
        const e2 = e2At(cowl.ease), e2B = e2At(cowl.easeBot != null ? cowl.easeBot : cowl.ease);
        const lv3 = {};
        for (const k of NLO) {
          if (!R.noseRing.lv[k]) continue;
          lv3[k] = lerpLv(wsLow[k], R.noseRing.lv[k], k === 'waist' ? e2 : e2B);
          lv3[k].z = wsLow[k].z
                   + (R.noseRing.lv[k].z - wsLow[k].z) * t2;
          if (lv3[k].zC != null) {
            const az = wsLow[k].zC != null ? wsLow[k].zC : wsLow[k].z;
            const bz = R.noseRing.lv[k].zC != null
              ? R.noseRing.lv[k].zC : R.noseRing.lv[k].z;
            lv3[k].zC = az + (bz - az) * t2;
          }
        }
        tw = prepNose({ name: 'noseTwin', lv: lv3 });
      } else {
        tw = prepNose(R.noseTwin);
        // THE PILLAR FOLLOWS THE ACTIVE CURVE (user, red/green
        // sketch): the twin and the nose ring shared one constant
        // crown, so the pillar band was a FLAT segment interrupting
        // the eased deck profile. The twin's deck centre now takes
        // the cowl profile's own value at its z (same ease law as
        // the loops); identity when the chain and ring crowns
        // already agree (template path).
        const yCw = wsLow.waist.yC, yCr = R.noseRing.lv.waist.yC;
        if (Math.abs(yCw - yCr) > 1e-9) {
          const zw = wsLow.waist.z, zr = R.noseRing.lv.waist.z;
          const t = Math.max(0, Math.min(1, (tw.lv.waist.z - zw) /
            ((zr - zw) || 1e-9)));
          const e = t * (1 - cowl.ease)
                  + (1 - Math.sqrt(Math.max(0, 1 - t * t))) * cowl.ease;
          tw.lv.waist = { ...tw.lv.waist, yC: yCw + (yCr - yCw) * e };
        }
      }
      noseSeq.push(tw);
    }
    noseSeq.push(prepNose(R.noseRing));
    hullNose = noseSeq;                        // HULL-B2: the bow as emitted
    // The cowl loops and the nose rings CONTINUE THE ARC, they do not
    // re-read the ruler: noseSeq is an ordered loft forward of the
    // windscreen base, so sL keeps accumulating on the waist rail exactly as
    // it did aft of it (negative, because sL runs +aft from the firewall).
    // Reading them off an extrapolated (z -> sL) table instead put the cowl
    // loops' CENTRE columns — which sit far forward of their own flanks — at
    // the wrong distance, and the ruler ran backwards there.
    // Which of these rings counts as a FORMER is the grammar's question
    // (G68), not the field's; here they are simply the next stations.
    const nsf = [];
    {
      let acc = sLOf[iF], st2 = stOf[iF], prev = wz(seq[iF]);
      for (const r of noseSeq) {
        const w2 = wz(r);
        acc -= Math.hypot(w2.x - prev.x, w2.y - prev.y, w2.z - prev.z);
        st2 += 1;
        nsf.push({ sL: acc, sC: arcOf(r), st: st2 });
        prev = w2;
      }
    }
    const nIds = noseSeq.map((r, i) => {
      const cap = i === noseSeq.length - 1;
      return mkIds(r, cap, cap ? { ...nsf[i], capDir: -1 } : nsf[i]);
    });

    // low bands: wsFront -> [cowl loops] -> [twin] -> ring; deck at waist
    const lowSets = [];
    lowSets.push({ a: { P: a.P, M: a.M, C: { waist: chain.waist, keel: a.C.keel } },
                   b: nIds[0], mat: CAGE_MAT.plain, deck: 'body',
                   shP: shP.waist, shM: shM.waist });   // WS-SHOULDER: the deck's first band closes through them
    for (let i = 0; i + 1 < nIds.length; i++) {
      const pf = noseSeq[i].name === 'noseTwin'
              && noseSeq[i + 1].name === 'noseRing'
              && !(S.config && S.config.noseJoint === 0);   // T2.3: the band hidden = skin
      lowSets.push({ a: nIds[i], b: nIds[i + 1],
                     mat: pf ? CAGE_PILLAR('pillarFront') : CAGE_MAT.plain,
                     deck: pf ? 'pillarFront' : 'body' });
    }
    const lowOrd = LV.filter(k =>
      k === 'waist' || k === 'waistG' || FLOWS.has(k));
    for (const s of lowSets) {
      if (s.shP != null && s.shM != null) {
        F.push({ v: [s.a.P.waist, s.b.P.waist, s.b.C.waist, s.a.C.waist, s.shP], m: s.deck });
        F.push({ v: [s.a.C.waist, s.b.C.waist, s.b.M.waist, s.a.M.waist, s.shM], m: s.deck });
      } else {
        face(s.a.P.waist, s.b.P.waist, s.b.C.waist, s.a.C.waist, s.deck);
        face(s.a.C.waist, s.b.C.waist, s.b.M.waist, s.a.M.waist, s.deck);
      }
      const sh = lowOrd.filter(k => s.a.P[k] != null && s.b.P[k] != null);
      for (let k = 0; k < sh.length - 1; k++) {
        const hi = sh[k], lo = sh[k + 1];
        const m = hi === 'floor' ? s.mat.floorB : s.mat.door;
        face(s.a.P[hi], s.b.P[hi], s.b.P[lo], s.a.P[lo], m);
        face(s.a.M[lo], s.b.M[lo], s.b.M[hi], s.a.M[hi], m);
      }
      face(s.a.P.keel, s.b.P.keel, s.b.C.keel, s.a.C.keel, s.mat.belly);
      face(s.a.C.keel, s.b.C.keel, s.b.M.keel, s.a.M.keel, s.mat.belly);
      // the sill continues as the cowl deck edge — with its OWN weight
      // when set (user: the deck must be able to smooth out while the
      // cabin sill stays creased; -1 follows crSill = fit identity)
      if (E) {
        const wS = CW.sillNose != null && CW.sillNose >= 0
          ? CW.sillNose : CW.sill;
        tagE(s.a.P.waist, s.b.P.waist, wS);
        tagE(s.a.M.waist, s.b.M.waist, wS);
        // G319: the keel rail runs on under the nose (HULL-B39: a fluted hull's chine and ridge - flutedTags)
        for (const [k, w] of FLV.length ? flutedTags : [['keel', CW.keelW]])
          if (s.a.P[k] != null && s.b.P[k] != null) { tagE(s.a.P[k], s.b.P[k], w); tagE(s.a.M[k], s.b.M[k], w); }
        // HULL-B41 (the user: "why do I have a discontinuity there? That should be smooth"): A HULL'S KEEL LINE RUNS ON TO
        // THE STEM. It was creased along the body (HULL-B1) and ended at the windscreen's front ring - a sharp crease that
        // dies mid-surface pinches the subdivision there: a blade under the forefoot, the keel dropping 7 cm in a few
        if (HULL && s.a.C.keel != null && s.b.C.keel != null) tagE(s.a.C.keel, s.b.C.keel, 3);
      }
    }

    // nose cap grid
    {
      const o = nIds[nIds.length - 1];
      const pres = lowOrd.filter(k => o.P[k] != null);
      const engineCap = !aeroFin;      // engine aperture face -> firewall
      const capF0 = F.length;
      for (let k = 0; k < pres.length - 1; k++) {
        const hi = pres[k], lo = pres[k + 1];
        const m = hi === 'floor' ? 'floorLoop' : 'body';
        face(o.P[hi], o.P[lo], o.C[lo], o.C[hi], m);
        face(o.C[hi], o.C[lo], o.M[lo], o.M[hi], m);
        if (engineCap && creaseMode)
          F[F.length - 1].capFace = F[F.length - 2].capFace = 1;
      }
      // the mirrored copy of this cap is SKIPPED — the boom extrudes
      // from the open aft aperture instead
      if (MIR) mirAp = { o, r: noseSeq[noseSeq.length - 1],
                         capF0, capF1: F.length };
    }
    // nose ring creases: the twin band is a pillar, the end ring a cap edge
    // (own family so a round nose can dome while the tail cap stays crisp);
    // an intermediate cowl loop stays smooth
    if (E) noseSeq.forEach((r, i) => {
      if (r.name === 'noseTwin' && !(S.config && S.config.noseJoint === 0)) (HULL ? tagLoopHull : tagLoop)(nIds[i], r, CW.pillar);   // (HULL-B40: a hull's bottom stays soft)
      if (r.name === 'noseRing')
        tagLoop(nIds[i], r, CW.noseCap != null ? CW.noseCap : CW.cap);
    });
  }
  if (E && !MIR) tagLoop(ids[0], seq[0],               // tail cap edge:
    (S.config && S.config.aeroAft && CW.noseCap != null) ? CW.noseCap
    // a hull's TAIL CUT is a cut: the transom's rim stays sharp whatever the cap crease (SEAPLANES 21 Nov - crCap 0 rounded
    // the Super Petrel's transom into its subdivided rows; the row itself also creases the rod's caps, which the join
    // measures, so the cut takes its own sharpness)
    : +S.hullTailCut > 0 ? Math.max(3, CW.cap || 0) : CW.cap);  // a cone domes

  // ---- MIRRORED POD (user design, G18 S2) ---------------------------------
  // The aft half is the front half REFLECTED about the cabin-pillar
  // mid-plane: the aft deck falls away exactly like the nose rises,
  // which no cutaway can produce. The mirror is INITIAL GEOMETRY only
  // (per-half controls are a later chantier) and happens at the
  // emitted-cage level, so the slope/cowl/nose machinery runs once,
  // forward, and every material, zone mark and crease tag reflects by
  // construction. The pilCabB ring pair bridges into the ARCEAU (the
  // central pillar band — v1 keeps it as real structure; the
  // single-loop collapse is the S4 chantier). The mirrored aperture
  // keeps no cap: the BOOM extrudes from it ("stick the boom in place
  // of the engine", user), tapering to a tip drawn from the tail
  // params.
  if (MIR && !(S.config && S.config.mirrorHalfOnly)) {
    // S2.5 — PER-HALF CONTROLS: with aft overrides the reflected half
    // is a SECOND EMISSION of the front block from the substituted
    // spec (config.mirrorAftSpec) — mirroring stays the initial
    // geometry only, each half owns its params. Without overrides the
    // half reflects itself (the bit-identical S2 path). The reflection
    // constant aligns the SOURCE's pilCabB ring onto the arceau's aft
    // edge whatever the source's own z layout (aftPilotLen moves it).
    const SA = S.config.mirrorAftSpec;
    let sV = V, sF = F, sE = E, sAp = mirAp, sIds0 = ids[0],
        sDR = dashRim, sSS = seamS, sA = A,
        zBs = R.mirrorZ + S.cabinPillarW / 2;
    if (SA) {
      const half = buildCage2(SA, step);
      sV = half.V; sF = half.F; sE = half.E || null; sA = half.A || [];
      sAp = half._mirAp; sIds0 = half._ids0; zBs = half._zB;
      sDR = half.dashRim || []; sSS = half.seamS || [];
    }
    const zBm = R.mirrorZ + S.cabinPillarW / 2;
    const CZ = zBm - S.cabinPillarW + zBs;
    const rz = z => CZ - z;
    const nF0 = sF.length;
    const map = new Map();
    // A REFLECTED RULER IS THE RULER REFLECTED. The pod's aft half is the
    // front half mirrored about z = CZ/2, so its field mirrors about the
    // field's value THERE and every increment survives — which is what keeps
    // sL metric across the whole pod. Re-reading sL/st out of the (z -> sL)
    // table instead would hand the aft half a ruler built for the front
    // half's stations only.
    //
    // The datum is GEOMETRIC, not looked up: the two pilCabB rings straddle
    // the plane by half the arceau, so the ruler crosses it by exactly that
    // half and the arceau band measures its own width. Reading sLat(CZ/2)
    // instead put a lookup where a distance belongs, and the arceau came out
    // the wrong length.
    // sL and st RUN OPPOSITE WAYS BY DESIGN — sL counts aft from the
    // firewall, st counts forward from the tail — so their mirror datums sit
    // on opposite sides of seq[0]: the reflected half is aft, which means a
    // HIGHER sL and a LOWER st. Same sign on both put the arceau's stations
    // backwards while its length stayed right, which is exactly the kind of
    // half-correct the verdict exists to catch.
    const w0 = wz(seq[0]);
    const sLmir = sLOf[0] + Math.abs(rz(w0.z) - w0.z) / 2;
    const stMir = stOf[0] - 0.5;              // the arceau is one bay
    const mOf = i => {
      if (!map.has(i)) {
        const p = sV[i], q = sA[i];
        map.set(i, P(p[0], p[1], rz(p[2]),
          q ? [2 * sLmir - q[0], q[1], 2 * stMir - q[2], q[3]] : null));
      }
      return map.get(i);
    };
    for (let i = 0; i < nF0; i++) {
      if (sAp && i >= sAp.capF0 && i < sAp.capF1) continue;
      const f = sF[i];
      // the aft twin band IS the pod's passenger pillar (user) — it
      // reads as one in the sections legend and to the interior
      const nf = { v: f.v.slice().reverse().map(mOf),
                   m: f.m === 'pillarFront' ? 'pillarPassenger' : f.m };
      if (f.win) nf.win = 1;
      F.push(nf);
    }
    // S3 — the pod bubble's seam lives on BOTH halves: the records
    // reflect through the vertex map. dashRimA = the aft screen's base
    // arc (the canopy's rear boundary, taking the arch's role), seamSA
    // = the aft sill rails (cageCanopy merges them with the front's
    // across the arceau).
    for (const [a, b] of sDR)
      if (map.has(a) && map.has(b))
        dashRimA.push([map.get(a), map.get(b)]);
    for (const [a, b] of sSS)
      if (map.has(a) && map.has(b))
        seamSA.push([map.get(a), map.get(b)]);
    // the ARCEAU: bridge seq[0] (pilCabB) to the source half's pilCabB
    // reflection with the pillar band materials — the generic bay
    // idiom on the ring pair. The cabin section params are shared, so
    // the two rings are identical and the band is a clean prism. The
    // mirrored ring builds through mOf (create-on-demand): in bubble
    // mode the source's upper ring verts are face-orphaned (the skin
    // above the seam is cut), yet the hoop still spans them — and this
    // runs BEFORE the crease copy so the hoop's loop tags reflect too.
    const o = ids[0], r0 = seq[0];
    const mo = { P: {}, M: {}, C: {} };
    for (const g of ['P', 'M', 'C'])
      for (const k in sIds0[g]) mo[g][k] = mOf(sIds0[g][k]);
    if (E && sE) for (const [k, w] of [...sE]) {
      const [a, b] = k.split('_').map(Number);
      if (map.has(a) && map.has(b)) tagE(map.get(a), map.get(b), w);
    }
    const pm = CAGE_PILLAR('pillarCabin');
    face(mo.C.roof, o.C.roof, o.P.roof, mo.P.roof, pm.roof);
    face(mo.M.roof, o.M.roof, o.C.roof, mo.C.roof, pm.roof);
    const shA = ordOf(r0);
    for (let k = 0; k + 1 < shA.length; k++) {
      const hi = shA[k], lo = shA[k + 1], m2 = bandMat(pm, hi, lo);
      face(mo.P[hi], o.P[hi], o.P[lo], mo.P[lo], m2);
      face(mo.M[lo], o.M[lo], o.M[hi], mo.M[hi], m2);
    }
    face(mo.P.keel, o.P.keel, o.C.keel, mo.C.keel, pm.belly);
    face(mo.C.keel, o.C.keel, o.M.keel, mo.M.keel, pm.belly);
    // BOOM from the mirrored aperture: sections lerp the aperture
    // levels to a tip section drawn from the tail params, z marching
    // aft over boomLen + tailLen; smooth stations (CC fairs the cone),
    // capped and cap-creased at the tip only.
    if (sAp) {
      const ap = sAp.r.lv;
      const apIds = { P: {}, M: {}, C: {} };
      for (const g of ['P', 'M', 'C'])
        for (const k in sAp.o[g])
          if (map.has(sAp.o[g][k]))
            apIds[g][k] = map.get(sAp.o[g][k]);
      const tipY = { waist: S.tail.roofY, floor: S.tail.floorY,
                     keel: S.tail.keelY };
      const dzB = S.boom.len + S.tail.len;
      // the pod's boom marches AFT from the reflected aperture, so like the
      // nose and the rod it CONTINUES THE ARC rather than re-reading the
      // table: sL accumulates on the waist rail, st counts down (aft)
      let bsL = null, bst = null, bPrev = null;
      {
        const ai = apIds.P && apIds.P.waist;
        const aa = ai != null ? A[ai] : null;
        bsL = aa ? aa[0] : 0;
        bst = aa ? aa[2] : 0;
        bPrev = ap.waist ? { x: ap.waist.x, y: ap.waist.y, z: rz(ap.waist.z) }
                         : null;
      }
      const mk2 = (lv2, cap2) => {
        const o2 = { P: {}, M: {}, C: {} };
        const w2 = wz({ lv: lv2 });
        if (bPrev && w2)
          bsL += Math.hypot(w2.x - bPrev.x, w2.y - bPrev.y, w2.z - bPrev.z);
        if (w2) bPrev = w2;
        bst -= 1;
        const sf2 = { sL: bsL, sC: arcOf({ lv: lv2 }), st: bst,
                      capDir: cap2 ? 1 : 0 };
        for (const k in lv2) {
          const l = lv2[k], a2 = aOf(sf2, k);
          o2.P[k] = P(l.x, l.y, l.z, a2);
          o2.M[k] = P(-l.x, l.y, l.z, a2);
          if (k === 'waist' || k === 'keel' || cap2)
            o2.C[k] = P(0, l.yC != null ? l.yC : l.y,
                        l.zC != null ? l.zC : l.z, aOf(sf2, k, 1));
        }
        return o2;
      };
      // stations mirror the regular tail (user: "the pod's boom is
      // the boom without the top part — it needs the same pillar"):
      // smooth boom run, then the TAIL PILLAR BAND over pillarW, then
      // the cone over tailLen to the capped tip. The band takes
      // pillarTail + the pillar crease on both rings, so the
      // interior's band machinery gives the pod a tail frame exactly
      // like the regular plane's.
      const pwT = S.pillarW > 0 ? S.pillarW : 0.05 * S.tail.len;
      const tPost = Math.min(0.92, S.boom.len / dzB);
      const tMid = Math.max(0.05, tPost - pwT / dzB);
      const stations = [
        { t: tMid * 0.45 }, { t: tMid * 0.78 }, { t: tMid },
        { t: tPost, band: 1 }, { t: 1, cap: 1 },
      ];
      let pa = apIds, paLv = null;
      for (const st of stations) {
        const t = st.t;
        const lv2 = {};
        for (const k of ['waist', 'floor', 'keel']) {
          const l = ap[k];
          if (!l) continue;
          lv2[k] = { x: l.x + (S.tail.halfW - l.x) * t,
                     y: l.y + (tipY[k] - l.y) * t,
                     z: rz(l.z) - dzB * t };
          if (l.yC != null) lv2[k].yC = l.yC + (tipY[k] - l.yC) * t;
          if (l.zC != null) lv2[k].zC = rz(l.zC) - dzB * t;
        }
        if (sv >= 2 && lv2.waist && lv2.floor)
          lv2.waistG = lerpLv(lv2.waist, lv2.floor, S.gWaistT);
        const pb = mk2(lv2, !!st.cap);
        const mDk = st.band ? 'pillarTail' : 'body';
        face(pa.P.waist, pb.P.waist, pb.C.waist, pa.C.waist, mDk);
        face(pa.C.waist, pb.C.waist, pb.M.waist, pa.M.waist, mDk);
        const shB = LV.filter(k => pa.P[k] != null && pb.P[k] != null
          && (k === 'waist' || k === 'waistG' || k === 'floor'
              || k === 'keel'));
        for (let k2 = 0; k2 + 1 < shB.length; k2++) {
          const hi = shB[k2], lo = shB[k2 + 1];
          const m2 = st.band ? 'pillarTail'
            : hi === 'floor' ? CAGE_MAT.plain.floorB
            : CAGE_MAT.plain.door;
          face(pa.P[hi], pb.P[hi], pb.P[lo], pa.P[lo], m2);
          face(pa.M[lo], pb.M[lo], pb.M[hi], pa.M[hi], m2);
        }
        const mBl = st.band ? 'pillarTail' : CAGE_MAT.plain.belly;
        face(pa.P.keel, pb.P.keel, pb.C.keel, pa.C.keel, mBl);
        face(pa.C.keel, pb.C.keel, pb.M.keel, pa.M.keel, mBl);
        if (E && st.band) {
          if (paLv) tagLoop(pa, { lv: paLv }, CW.pillar);
          tagLoop(pb, { lv: lv2 }, CW.pillar);
        }
        if (st.cap) {
          const pres2 = ['waist', 'waistG', 'floor', 'keel']
            .filter(k => pb.P[k] != null);
          for (let k2 = 0; k2 + 1 < pres2.length; k2++) {
            const hi = pres2[k2], lo = pres2[k2 + 1];
            const m2 = hi === 'floor' ? 'floorLoop' : 'body';
            face(pb.P[hi], pb.P[lo], pb.C[lo], pb.C[hi], m2);
            face(pb.C[hi], pb.C[lo], pb.M[lo], pb.M[hi], m2);
          }
          if (E) tagLoop(pb, { lv: lv2 }, CW.cap);
        }
        pa = pb; paLv = lv2;
      }
    }
  }

  orientCage({ V, F });
  emitRodFree();
  const out = E ? { V, F, E, A } : { V, F, A };
  if (dashRim.length) out.dashRim = dashRim;
  if (seamS.length) out.seamS = seamS;
  if (seamA.length) out.seamA = seamA;
  if (dashRimA.length) out.dashRimA = dashRimA;
  if (seamSA.length) out.seamSA = seamSA;
  if (openRim.length) { out.openRim = openRim; out.openFore = openFore; out.openForePil = openForePil;    // G3511 (+ WS-008)
                        out.seamKeys = ['openRim', 'openFore', 'openForePil']; }
  if (HULL) out.hull = hullRecord();          // HULL-B2 (see hullRecord)
  // half-only emission (the S2.5 aft-spec recursion): hand the caller
  // what the reflection needs — the aperture cap range, the pilCabB
  // ring ids, and this build's own pillar-plane z
  if (MIR && S.config && S.config.mirrorHalfOnly) {
    out._mirAp = mirAp;
    out._ids0 = ids[0];
    out._zB = R.mirrorZ + S.cabinPillarW / 2;
    return out;
  }
  if (creaseMode) cageWindows(out, S);
  // NOTE: cageRims is NOT called here — the rim joints are swept from the
  // mesh AT ITS DISPLAYED SUBSURF LEVEL (call cageRims(mesh, spec) after
  // subdividing), so the bead follows the real surface polyline exactly.
  return out;
}

// ---------------------------------------------------------------------------
// THE JOINT STRIP, AS A SWEEP (G381, factored out of cageRims verbatim so the
// wing's landing-light lens can wear the SAME strip as the windows — the
// user: "I just wanted a joint on the outline of the transparent piece ...
// in the style of the window joints, metallic with rivets"). `pts` is the
// closed outline on the surface, `ns` its surface normals, `r` the strip's
// in-surface half-width; `o` = { kind, arc, sides, rise, rivet, debug,
// unit } — the window's rimArc / rimSides / rimRise / rimRivet. `unit`
// scales the one absolute constant (the rivet head's floor, 1.2 mm in cage
// units) when the outline is in another unit. Returns local vertices and
// quads ({ v, m, rivet }), the processed `path`, and the debug stages;
// cageRims appends them with its own index base, which keeps its output
// bit-identical to the inline code this was cut from.
// ---------------------------------------------------------------------------
function cageJointSweep(pts, ns, r, o) {
  o = o || {};
  const LV = [], LF = [], res = { V: LV, F: LF, path: null };
  const sub = (A, B) => [A[0] - B[0], A[1] - B[1], A[2] - B[2]];
  const nrm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1;
                     return [v[0] / l, v[1] / l, v[2] / l]; };
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2],
                           a[0]*b[1]-a[1]*b[0]];
  // ROUND SHARP CORNERS of the sweep path (user: shading at the seal
  // elbows): corners sharper than ~35 deg are Chaikin-cut into two
  // points a small way down each arm — a physical seal rounds its
  // corners, parallel transport stays smooth, and the miter stretch
  // goes small. The recorded outline keeps the TRUE boundary; only the
  // swept path is rounded.
  {
    // merge micro-segments FIRST: the sill-clip junction points sit a
    // hair from their neighbours, splitting a 90-deg corner across two
    // vertices with tiny arms — the fillet size (0.4 x arm) collapsed
    // and door corners stayed chamfered (user report). Points closer
    // than 0.6 r to the kept predecessor drop.
    const P0 = [], N0 = [];
    for (let i = 0; i < pts.length; i++) {
      const prev = P0.length ? P0[P0.length - 1] : null;
      if (prev && Math.hypot(pts[i][0]-prev[0], pts[i][1]-prev[1],
                             pts[i][2]-prev[2]) < r * 0.6) continue;
      P0.push(pts[i]); N0.push(ns[i]);
    }
    if (o.debug) res.stageMerge = P0.map(p => p.slice());
    if (P0.length > 2) {
      const a = P0[0], b = P0[P0.length - 1];
      if (Math.hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2]) < r * 0.6) {
        P0.pop(); N0.pop();
      }
    }
    // SPLIT-CORNER RECONSTRUCTION (replaces the fold-to-chord collapse,
    // measured harmful): a corner split across two NEARBY vertices
    // (segment < ~2.5 r, combined turn > ~30 deg) becomes ONE point
    // where the outer arms meet (closest approach of the two arm
    // lines; the pair midpoint when the arms are parallel or the meet
    // runs away) — the exact inverse of the split, so the path passes
    // through the TRUE corner and the fillet sees one full turn.
    // The old pass folded any low-deviation vertex onto its
    // neighbours' chord, which was scale-dependent (fired at one
    // subsurf level and not the next: the windshield top apex folded
    // at L2 only — the user's "missing mid interpolation point"),
    // order-dependent (L/R doors diverged, 108 vs 114 path points)
    // and CASCADING — each fold re-based the next test, flattening
    // whole curved runs (pane top corner at L3: 0.056 off the drawn
    // boundary, 4.6 r, measured). Reconstruction cannot cascade: it
    // only fires on sub-seal-scale segments and the new point is
    // clamped within 3 r of the pair it replaces.
    for (let pass = 0; pass < 4; pass++) {
      let did = false;
      for (let i = 0; P0.length > 4 && i < P0.length; i++) {
        const Np = P0.length, i1 = (i + 1) % Np;
        const p = P0[i], q = P0[i1];
        const seg = Math.hypot(...sub(q, p));
        if (seg >= r * 2.5) continue;
        const a = P0[(i - 1 + Np) % Np], b = P0[(i1 + 1) % Np];
        const dIn = nrm(sub(p, a)), dMid = nrm(sub(q, p)),
              dOut = nrm(sub(b, q));
        const t0 = dIn[0]*dMid[0] + dIn[1]*dMid[1] + dIn[2]*dMid[2];
        const t1 = dMid[0]*dOut[0] + dMid[1]*dOut[1] + dMid[2]*dOut[2];
        const turn = Math.acos(Math.max(-1, Math.min(1, t0)))
                   + Math.acos(Math.max(-1, Math.min(1, t1)));
        if (turn < 0.52) continue;
        const mid = [(p[0]+q[0])/2, (p[1]+q[1])/2, (p[2]+q[2])/2];
        // closest approach of line(p, dIn) and line(q, dOut)
        const c = dIn[0]*dOut[0] + dIn[1]*dOut[1] + dIn[2]*dOut[2];
        const w0 = sub(p, q);
        const den = 1 - c * c;
        let X = mid;
        if (Math.abs(den) > 1e-6) {
          const wA = w0[0]*dIn[0] + w0[1]*dIn[1] + w0[2]*dIn[2];
          const wB = w0[0]*dOut[0] + w0[1]*dOut[1] + w0[2]*dOut[2];
          const tt = (c * wB - wA) / den;
          const ss = (wB - c * wA) / den;
          X = [(p[0]+dIn[0]*tt + q[0]+dOut[0]*ss) / 2,
               (p[1]+dIn[1]*tt + q[1]+dOut[1]*ss) / 2,
               (p[2]+dIn[2]*tt + q[2]+dOut[2]*ss) / 2];
          if (Math.hypot(X[0]-mid[0], X[1]-mid[1], X[2]-mid[2]) > r * 3)
            X = mid;
        }
        const n = nrm([N0[i][0]+N0[i1][0], N0[i][1]+N0[i1][1],
                       N0[i][2]+N0[i1][2]]);
        P0[i] = X; N0[i] = n;
        P0.splice(i1, 1); N0.splice(i1, 1);
        did = true;
      }
      if (!did) break;
    }
    if (o.debug) res.stageFold = P0.map(p => p.slice());
    const NPP = P0.length;
    const outP = [], outN = [];
    for (let i = 0; i < NPP; i++) {
      const pm = P0[(i - 1 + NPP) % NPP], pc = P0[i], pp = P0[(i + 1) % NPP];
      const d0 = nrm(sub(pc, pm)), d1 = nrm(sub(pp, pc));
      // bends gentler than ~8 deg pass through; everything else gets
      // the rimArc bezier — so the windshield's curved top and bottom
      // runs smooth with the same slider as the 90-deg corners
      // (user ask), not only sharp turns
      if (d0[0]*d1[0] + d0[1]*d1[1] + d0[2]*d1[2] > 0.99) {
        outP.push(pc); outN.push(N0[i]); continue;
      }
      const l0 = Math.hypot(...sub(pc, pm)), l1 = Math.hypot(...sub(pp, pc));
      const d = Math.min(r * 2.2, 0.4 * Math.min(l0, l1));
      // rimArc = SECTIONS PER CORNER (user param): the fillet is a
      // quadratic bezier through the corner point, tangent to both
      // arms — extra points concentrate AT the bend only, straight
      // runs stay two-point. rimArc 1 = the plain chamfer.
      const AR = Math.max(1, Math.round(o.arc || 1));
      const A2 = [pc[0]-d0[0]*d, pc[1]-d0[1]*d, pc[2]-d0[2]*d];
      const B2 = [pc[0]+d1[0]*d, pc[1]+d1[1]*d, pc[2]+d1[2]*d];
      for (let j = 0; j <= AR; j++) {
        const t = j / AR, u = 1 - t;
        outP.push([
          u*u*A2[0] + 2*u*t*pc[0] + t*t*B2[0],
          u*u*A2[1] + 2*u*t*pc[1] + t*t*B2[1],
          u*u*A2[2] + 2*u*t*pc[2] + t*t*B2[2]]);
        outN.push(N0[i]);
      }
    }
    pts = outP; ns = outN;
  }
  const path = pts;
  // the PROCESSED sweep path is recorded next to the true boundary —
  // outline.pts is the contract, outline.path is what the bead actually
  // follows; their divergence is the seal-mismatch instrument
  res.path = pts.map(p => p.slice());
  const pN = ns;
  const NP = path.length;
  // section sides are budgetable: the seals are ~half the face count at
  // L2, so rimSides 6 buys a visible chunk back (default 8 = octagon)
  const SS = Math.max(4, Math.round(o.sides || 8));
  // MITER JOINTS: at each path vertex the section sits on the corner
  // BISECTOR plane and is stretched 1/cos(half-turn) along the miter
  // axis — the exact ellipse where the two straight tube runs intersect
  // (SVG stroke-miter / a plumber's elbow). A circular section on the
  // averaged tangent pinches to r*cos(half-turn) at every corner, which
  // was the notched elbows on the door outline. Arms are normalized
  // per-segment first (raw central difference biases the bisector toward
  // the longer arm — the sill run's crossings are much shorter than the
  // rail edges they meet).
  const MITER_MAX = 2.5;                 // clamp for very sharp turns
  const sec = [];
  let bPrev = null;
  for (let i = 0; i < NP; i++) {
    let d0 = sub(path[i], path[(i - 1 + NP) % NP]);
    let d1 = sub(path[(i + 1) % NP], path[i]);
    const l0 = Math.hypot(d0[0], d0[1], d0[2]);
    const l1 = Math.hypot(d1[0], d1[1], d1[2]);
    d0 = l0 < 1e-9 ? null : [d0[0]/l0, d0[1]/l0, d0[2]/l0];
    d1 = l1 < 1e-9 ? null : [d1[0]/l1, d1[1]/l1, d1[2]/l1];
    if (!d0) d0 = d1 || [0, 0, 1];
    if (!d1) d1 = d0;
    const ts = [d0[0]+d1[0], d0[1]+d1[1], d0[2]+d1[2]];
    const tl = Math.hypot(ts[0], ts[1], ts[2]);
    const t = tl < 1e-6 ? d1 : [ts[0]/tl, ts[1]/tl, ts[2]/tl];
    const stretch = Math.min(MITER_MAX, 1 / Math.max(tl / 2, 1e-3)) - 1;
    let mit = [d1[0]-d0[0], d1[1]-d0[1], d1[2]-d0[2]];  // in-plane, ⊥ t
    const ml = Math.hypot(mit[0], mit[1], mit[2]);
    mit = ml < 1e-6 ? null : [mit[0]/ml, mit[1]/ml, mit[2]/ml];
    let b = bPrev
      ? nrm([bPrev[0] - t[0]*(bPrev[0]*t[0]+bPrev[1]*t[1]+bPrev[2]*t[2]),
             bPrev[1] - t[1]*(bPrev[0]*t[0]+bPrev[1]*t[1]+bPrev[2]*t[2]),
             bPrev[2] - t[2]*(bPrev[0]*t[0]+bPrev[1]*t[1]+bPrev[2]*t[2])])
      : nrm(cross(t, pN[i]));
    // parallel transport keeps the frame continuous; seed once so the
    // section's "out" is the surface normal
    let n2 = nrm(cross(b, t));
    if (i === 0 &&
        n2[0]*pN[0][0] + n2[1]*pN[0][1] + n2[2]*pN[0][2] < 0) {
      b = [-b[0], -b[1], -b[2]];
      n2 = nrm(cross(b, t));
    }
    bPrev = b;
    sec.push({ t, b, n2, mit, stretch });
  }
  // CLOSED-LOOP HOLONOMY: parallel transport around a loop returns the
  // frame TWISTED by some angle, and the whole mismatch used to land on
  // the seam quads (user report: skylight joint vertices rotate).
  // Measure the twist and distribute the correction around the loop.
  {
    const f0 = sec[0], fL = sec[NP - 1];
    const t0 = f0.t;
    const d = fL.b[0]*t0[0] + fL.b[1]*t0[1] + fL.b[2]*t0[2];
    const bT = nrm([fL.b[0]-t0[0]*d, fL.b[1]-t0[1]*d, fL.b[2]-t0[2]*d]);
    const cx = [f0.b[1]*bT[2]-f0.b[2]*bT[1], f0.b[2]*bT[0]-f0.b[0]*bT[2],
                f0.b[0]*bT[1]-f0.b[1]*bT[0]];
    const hol = Math.atan2(cx[0]*t0[0]+cx[1]*t0[1]+cx[2]*t0[2],
      Math.max(-1, Math.min(1,
        f0.b[0]*bT[0]+f0.b[1]*bT[1]+f0.b[2]*bT[2])));
    for (let i = 0; i < NP; i++) {
      const ph = -hol * i / NP, c = Math.cos(ph), s2 = Math.sin(ph);
      const f = sec[i], t = f.t;
      const rot = v => {
        const tv = [t[1]*v[2]-t[2]*v[1], t[2]*v[0]-t[0]*v[2],
                    t[0]*v[1]-t[1]*v[0]];
        return [v[0]*c + tv[0]*s2, v[1]*c + tv[1]*s2, v[2]*c + tv[2]*s2];
      };
      f.b = rot(f.b); f.n2 = rot(f.n2);
    }
  }
  const secIds = [];
  for (let i = 0; i < NP; i++) {
    const { b, n2, mit, stretch } = sec[i];
    const sN = [];
    for (let k = 0; k < SS; k++) {
      const a = k * 2 * Math.PI / SS;
      // FLAT SEAL (G28, user: "slim across the window"): the bead is a
      // low strip straddling the seam, not a full round tube — the
      // in-surface half-width keeps r, the out-of-surface rise drops
      // to a fraction of it (n2 is the surface normal by construction)
      // ...AND A RETAINING STRIP ON A WINDOW (G206): the rise is the
      // builder's `rimRise` (0.22 = 2.6 mm on the stock 12 mm), and the
      // section is flat-topped — the sine is clipped so the crown is a
      // face, not a ridge. A DOOR keeps the round-topped rubber at 0.38.
      // ...and a DOOR'S is the flat dark seal in its gap (G207): low, so
      // it reads as the shadow line a door gap is from any distance
      const rise = o.kind === 'door' ? 0.12
                 : (o.rise != null ? o.rise : 0.38);
      const sn = Math.sin(a);
      const cb = Math.cos(a) * r;
      const cn = Math.max(-1, Math.min(1, sn * 1.5)) * r * rise;
      let qx = b[0]*cb + n2[0]*cn, qy = b[1]*cb + n2[1]*cn,
          qz = b[2]*cb + n2[2]*cn;
      if (mit) {
        const dm = (qx*mit[0] + qy*mit[1] + qz*mit[2]) * stretch;
        qx += mit[0]*dm; qy += mit[1]*dm; qz += mit[2]*dm;
      }
      sN.push(LV.push([
        path[i][0] + qx, path[i][1] + qy, path[i][2] + qz,
      ]) - 1);
    }
    secIds.push(sN);
  }
  const first = LF.length;
  for (let i = 0; i < NP; i++) {
    const a = secIds[i], bq = secIds[(i + 1) % NP];
    for (let j = 0; j < SS; j++) {
      const j2 = (j + 1) % SS;
      LF.push({ v: [a[j], bq[j], bq[j2], a[j2]],
                 m: o.kind === 'door' ? 'doorSeal' : 'joint' });
    }
  }
  // THE RIVETS (G214): a low six-sided dome every `rimRivet` along the
  // strip's crown, in the strip's own material — a painted head is a
  // normal, not a colour. Walked by arc length so the pitch is even round
  // the corners; skipped on doors (a seal has no rivets) and at 0.
  if (o.kind !== 'door' && o.rivet > 0) {
    const rr = Math.max(0.0012 * (o.unit || 1), r * 0.18), rh = rr * 0.55;   // radius, rise
    const riseW = o.rise != null ? o.rise : 0.38;
    const top = r * riseW;                                   // the crown
    let acc = 0;
    for (let i = 0; i < NP; i++) {
      const A0 = path[i], B0 = path[(i + 1) % NP];
      const segL = Math.hypot(B0[0]-A0[0], B0[1]-A0[1], B0[2]-A0[2]);
      const { b, n2 } = sec[i];
      const tg = nrm(sub(B0, A0));
      let sAt = o.rivet - acc;
      while (sAt < segL) {
        const t = sAt / Math.max(segL, 1e-9);
        const c = [A0[0] + (B0[0]-A0[0]) * t + n2[0] * top,
                   A0[1] + (B0[1]-A0[1]) * t + n2[1] * top,
                   A0[2] + (B0[2]-A0[2]) * t + n2[2] * top];
        // a six-sided low frustum: base ring on the crown, a smaller ring
        // rh above it — quads only, no degenerate fan, no cap (a 1 mm
        // hole nobody sees, and every pass here expects four corners)
        const lo = [], hi = [];
        for (let q = 0; q < 6; q++) {
          const a = q * Math.PI / 3;
          const ca = Math.cos(a), sa = Math.sin(a);
          lo.push(LV.push([c[0] + (tg[0]*ca + b[0]*sa) * rr,
                          c[1] + (tg[1]*ca + b[1]*sa) * rr,
                          c[2] + (tg[2]*ca + b[2]*sa) * rr]) - 1);
          hi.push(LV.push([c[0] + (tg[0]*ca + b[0]*sa) * rr * 0.5 + n2[0] * rh,
                          c[1] + (tg[1]*ca + b[1]*sa) * rr * 0.5 + n2[1] * rh,
                          c[2] + (tg[2]*ca + b[2]*sa) * rr * 0.5 + n2[2] * rh]) - 1);
        }
        for (let q = 0; q < 6; q++)
          LF.push({ v: [lo[q], lo[(q + 1) % 6], hi[(q + 1) % 6], hi[q]],
                     m: 'joint', rivet: 1 });
        sAt += o.rivet;
      }
      acc = (acc + segL) % o.rivet;
    }
  }
  // the tube is a disjoint component: orient it outward by its own volume
  let vol = 0;
  for (let k = first; k < LF.length; k++) {
    if (LF[k].rivet) continue;              // G214: the domes orient themselves
    const p = LF[k].v.map(i => LV[i]);
    for (const [x, y, z] of [[p[0], p[1], p[2]], [p[0], p[2], p[3]]])
      vol += x[0]*(y[1]*z[2]-y[2]*z[1]) - x[1]*(y[0]*z[2]-y[2]*z[0])
           + x[2]*(y[0]*z[1]-y[1]*z[0]);
  }
  if (vol < 0)
    for (let k = first; k < LF.length; k++) LF[k].v.reverse();
  return res;
}
if (typeof window !== 'undefined') window.CAGE_JOINT_SWEEP = cageJointSweep;

// ---------------------------------------------------------------------------
// WINDOW JOINTS — the rim strategy (user ruling after the inset detour):
// windows stay MATERIAL ZONES on the untouched surface; the joint is a
// separate closed tube bead swept along the zone outline at the LIMIT
// surface — clean geometry that cannot fight the subsurf. Same idiom as the
// game's cframe/gframe canopy rails. Door zones get the same bead (a seal).
// ---------------------------------------------------------------------------
function cageRims(m, S) {
  const W = S.win;
  if (!W) return m;
  const { V, F } = m;
  const E = m.E || new Map();
  const sub = (A, B) => [A[0] - B[0], A[1] - B[1], A[2] - B[2]];
  const nrm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1;
                     return [v[0] / l, v[1] / l, v[2] / l]; };
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2],
                           a[0]*b[1]-a[1]*b[0]];

  // adjacency + crease-aware limit stencil (same rules as the inset pass)
  const vEdges = new Map(), vFaces = new Map();
  const seenE = new Set();
  for (const f of F) {
    for (let k = 0; k < f.v.length; k++) {
      const a = f.v[k], b = f.v[(k + 1) % f.v.length];
      const key = cageEdgeKey(a, b);
      if (!seenE.has(key)) {
        seenE.add(key);
        if (!vEdges.has(a)) vEdges.set(a, []);
        if (!vEdges.has(b)) vEdges.set(b, []);
        vEdges.get(a).push(b); vEdges.get(b).push(a);
      }
      if (!vFaces.has(a)) vFaces.set(a, []);
    }
    for (const vi of f.v) vFaces.get(vi).push(f);
  }
  const limitPos = v => {
    const ne = vEdges.get(v) || [], nf = vFaces.get(v) || [];
    const n = ne.length, P0 = V[v];
    if (n < 3 || nf.length !== n) return P0.slice();
    const sharp = [];
    for (const o of ne) {
      const w = E.get(cageEdgeKey(v, o)) || 0;
      if (w > 0) sharp.push({ o, w });
    }
    if (sharp.length >= 3) return P0.slice();
    const L = [0, 0, 0];
    for (const o of ne) {
      L[0] += 2 * (P0[0] + V[o][0]); L[1] += 2 * (P0[1] + V[o][1]);
      L[2] += 2 * (P0[2] + V[o][2]);
    }
    for (const f of nf) {
      for (const vi of f.v) { L[0] += V[vi][0] / f.v.length;
        L[1] += V[vi][1] / f.v.length; L[2] += V[vi][2] / f.v.length; }
    }
    const d = n * (n + 5);
    const sm = [(n*n*P0[0] + L[0]) / d, (n*n*P0[1] + L[1]) / d,
                (n*n*P0[2] + L[2]) / d];
    if (sharp.length === 2) {
      sharp.sort((a, b) => b.w - a.w);
      const t = Math.min(1, (sharp[0].w + sharp[1].w) / 2);
      const A = V[sharp[0].o], B2 = V[sharp[1].o];
      const cr = [(A[0] + 4*P0[0] + B2[0]) / 6, (A[1] + 4*P0[1] + B2[1]) / 6,
                  (A[2] + 4*P0[2] + B2[2]) / 6];
      return [sm[0] + (cr[0]-sm[0])*t, sm[1] + (cr[1]-sm[1])*t,
              sm[2] + (cr[2]-sm[2])*t];
    }
    return sm;
  };

  // zones: a face can belong to BOTH a window zone and a door zone (the
  // door encompasses the window), so the two kinds are grouped in
  // independent passes. A door zone spans all its marked bands but only
  // within one bay side, so union-find merges only faces sharing an edge.
  // DRAWN WINDOWS (G245, _knife_gen.js): a knife pass leaves the zone's
  // skin as triangles and n-gons round a HOLE. The zone is still one zone —
  // a door with a drawn window in it is one door — so faces of any size
  // count, and the hole's own edges are not zone boundary: they are the
  // pane's, and the pane's loop is swept as its own job below.
  const HOLE = m.knifeHole || null, HOLE_LEN = m.knifeHoleLen || [];
  const groupZones = flag => {
    const marked = [];
    F.forEach((f, i) => {
      if (f.v.length >= 3 && f[flag]) marked.push({ i });
    });
    const byIdx = new Map(marked.map((r, k) => [r.i, k]));
    const parent = marked.map((_, k) => k);
    const find = k => parent[k] === k ? k : (parent[k] = find(parent[k]));
    const eOwner = new Map();
    for (const r of marked) {
      const f = F[r.i], nV = f.v.length;
      for (let e = 0; e < nV; e++) {
        const key = cageEdgeKey(f.v[e], f.v[(e + 1) % nV]);
        if (eOwner.has(key))
          parent[find(byIdx.get(r.i))] = find(byIdx.get(eOwner.get(key)));
        else eOwner.set(key, r.i);
      }
    }
    const zones = new Map();
    for (const r of marked) {
      const root = find(byIdx.get(r.i));
      if (!zones.has(root)) zones.set(root, []);
      zones.get(root).push(r.i);
    }
    return [...zones.values()];
  };
  const jobs = [];
  for (const z of groupZones('win')) jobs.push({ kind: 'win', faceIdxs: z });
  for (const z of groupZones('door')) jobs.push({ kind: 'door', faceIdxs: z });
  // the drawn windows' loops: recorded ON THE SKIN by the knife, already
  // ordered, with the skin's own normals — no zone to trace
  for (const lp of (m.knifeLoops || []))
    jobs.push({ kind: lp.door != null ? 'door' : 'win', faceIdxs: [], loop: lp });   // (DRAWN DOORS: the seam's seal strip)
  // G3511: the occupant openings' coaming loops (cageOpenings), own size
  for (const lp of (m.openLoops || []))
    jobs.push({ kind: 'win', faceIdxs: [], loop: lp, open: 1 });

  m.outlines = [];
  const add = [];
  for (const { kind, faceIdxs, loop, open } of jobs) {
    const zoneFaces = faceIdxs.map(i => F[i]);
    let ring = null;
    if (!loop) {
      // a hole WHOLLY inside this zone is not its boundary; a hole the
      // zone's edge runs through is — the outline follows the cut there
      const holeIn = new Map();
      if (HOLE) for (const f of zoneFaces) {
        const nV = f.v.length;
        for (let e = 0; e < nV; e++) {
          const id = HOLE.get(cageEdgeKey(f.v[e], f.v[(e + 1) % nV]));
          if (id != null) holeIn.set(id, (holeIn.get(id) || 0) + 1);
        }
      }
      const dir = new Map();
      for (const f of zoneFaces) {
        const nV = f.v.length;
        for (let e = 0; e < nV; e++) {
          const a = f.v[e], b = f.v[(e + 1) % nV], k = cageEdgeKey(a, b);
          const id = HOLE ? HOLE.get(k) : null;
          if (id != null && holeIn.get(id) === HOLE_LEN[id]) continue;
          if (dir.has(k)) dir.delete(k); else dir.set(k, [a, b]);
        }
      }
      const nxt = new Map();
      for (const [, [a, b]] of dir) nxt.set(a, b);
      // subdivided zones have interior vertices — only the boundary cycle
      // matters; the walk must close over exactly the boundary edges
      const start = nxt.keys().next().value;
      ring = [start];
      for (let v = nxt.get(start); v !== start && ring.length <= nxt.size;
           v = nxt.get(v)) ring.push(v);
      if (ring.length !== nxt.size) continue;
    }

    const vN = new Map();
    for (const f of zoneFaces) {
      // Newell: the zone may hold triangles and n-gons now (knife)
      const nV = f.v.length, n = [0, 0, 0];
      for (let i = 0; i < nV; i++) {
        const a = V[f.v[i]], b = V[f.v[(i + 1) % nV]];
        n[0] += (a[1]-b[1]) * (a[2]+b[2]); n[1] += (a[2]-b[2]) * (a[0]+b[0]);
        n[2] += (a[0]-b[0]) * (a[1]+b[1]);
      }
      for (const vi of f.v) {
        const s = vN.get(vi) || [0, 0, 0];
        vN.set(vi, [s[0]+n[0], s[1]+n[1], s[2]+n[2]]);
      }
    }

    const zMat = loop ? (loop.mat || 'pasengerWindow') : F[faceIdxs[0]].m;
    let pts = loop ? loop.pts.map(p => p.slice()) : ring.map(v => limitPos(v));
    let ns = loop ? loop.ns.map(n => n.slice()) : ring.map(v => nrm(vN.get(v)));
    let ids = loop ? loop.pts.map(() => -1) : ring.slice();

    // per-door sill: the pilot door reads doorSill, pax doors doorSillPax;
    // spec.win.sills = {pilot: v, pax0: v, ...} overrides any single door
    const doorKey = loop ? (loop.doorKey || null)
                         : (F[faceIdxs[0]].doorKey || null);
    const sill = kind !== 'door' || loop ? 0
      : W.sills && doorKey && W.sills[doorKey] != null ? W.sills[doorKey]
      : doorKey && doorKey.lastIndexOf('pax', 0) === 0
        ? (W.doorSillPax != null ? W.doorSillPax : W.doorSill)
      : W.doorSill;

    // DOOR SILL — continuous bottom lift that FOLLOWS THE MESH (user: a
    // horizontal iso-cut slopes across the lattice rows because the rows
    // follow the drooping keel line — the bottom edge must stay parallel
    // to the mesh). The clip field is the height ABOVE THE ZONE'S OWN
    // BOTTOM LINE, and the bottom line is EXACT: the lowest crossing of
    // the zone's boundary ring at each z — piecewise linear, continuous,
    // and adjacent doors share the same belly row, so equal sills line up
    // across a pillar BY CONSTRUCTION. (The old per-zone z-bin estimate
    // stepped at bin edges and disagreed between neighbouring doors —
    // the visible sill jumps at the cabin pillar.)
    if (kind === 'door' && sill > 0 && !(S.cut && S.cut.on)) {
      const clip = (() => {
        const NR = pts.length;
        // the bottom line is built from the BOTTOM RUN of the boundary
        // only: segments more horizontal than vertical (|dz| >= |dy|) in
        // the lower half of the zone. The side edges are only NEAR-
        // vertical (limit positions of the pillar columns bow ~1e-3 in z),
        // and a lowest-crossing query inside that z-sliver — beyond the
        // bottom row's extent — would return a side-edge y far above the
        // belly, poisoning the field (the v9 bin-poison lesson, boundary
        // edition). Queries beyond the run's extent clamp to its ends.
        let gy0 = 1e9, gy1 = -1e9;
        for (const p of pts) {
          gy0 = Math.min(gy0, p[1]); gy1 = Math.max(gy1, p[1]);
        }
        const yMid = gy0 + 0.5 * (gy1 - gy0);
        const bot = [];
        let z0 = 1e9, z1 = -1e9;
        for (let i = 0; i < NR; i++) {
          const A = pts[i], B = pts[(i + 1) % NR];
          if (Math.abs(B[2] - A[2]) < Math.abs(B[1] - A[1])) continue;
          if ((A[1] + B[1]) / 2 > yMid) continue;
          bot.push([A, B]);
          z0 = Math.min(z0, A[2], B[2]); z1 = Math.max(z1, A[2], B[2]);
        }
        if (!bot.length) return null;
        const bottomAt = z => {
          const zc = Math.max(z0, Math.min(z1, z));
          let y = 1e9;
          for (const [A, B] of bot) {
            if ((A[2] - zc) * (B[2] - zc) > 0) continue;
            const dz = B[2] - A[2];
            if (Math.abs(dz) < 1e-12) { y = Math.min(y, A[1], B[1]); continue; }
            const t = Math.max(0, Math.min(1, (zc - A[2]) / dz));
            y = Math.min(y, A[1] + (B[1] - A[1]) * t);
          }
          return y;
        };
        const gOf = p => p[1] - (bottomAt(p[2]) + sill);
        // every g evaluation lives in LIMIT space: the boundary points ARE
        // the ring's limit positions, and interior face corners go through
        // the same limit stencil — shared edges then give bit-equal
        // crossings and the chain below needs no loose snaps (the old
        // limit-vs-raw mix needed a 0.05-radius snap at the joints, which
        // was itself a visible jog in the bead)
        const lim = new Map();
        ring.forEach((vid, i) => lim.set(vid, pts[i]));
        const limOf = vi => {
          let p = lim.get(vi);
          if (!p) { p = limitPos(vi); lim.set(vi, p); }
          return p;
        };
        const N = pts.length;
        const ab = pts.map(p => gOf(p) >= 0);
        if (ab.every(x => x) || !ab.some(x => x)) return null;
        let s = -1;
        for (let i = 0; i < N; i++)
          if (ab[i] && !ab[(i + 1) % N]) { s = i; break; }
        if (s < 0) return null;
        const order = [...Array(N)].map((_, k) => (s + k) % N);
        let runEnd = -1;
        for (let k = 1; k < N; k++) if (ab[order[k]]) { runEnd = k; break; }
        if (runEnd < 0) return null;
        for (let k = runEnd; k < N; k++)
          if (!ab[order[k]]) return null;          // >1 below-run: bail
        const lerpAt = (P, Q) => {
          const gP = gOf(P), gQ = gOf(Q);
          const t = -gP / (gQ - gP);
          return [P[0] + (Q[0]-P[0])*t, P[1] + (Q[1]-P[1])*t,
                  P[2] + (Q[2]-P[2])*t];
        };
        const x1 = lerpAt(pts[order[0]], pts[order[1]]);
        const x2 = lerpAt(pts[order[runEnd]], pts[order[runEnd - 1]]);
        // cut-line segments of the zone faces at g = 0 (the offset line)
        const segs = [];
        for (const f of zoneFaces) {
          const p4 = f.v.map(limOf);
          const g4 = p4.map(gOf);
          let lo = 1e9, hi = -1e9;
          for (const g of g4) { lo = Math.min(lo, g); hi = Math.max(hi, g); }
          if (!(lo < 0 && hi > 0)) continue;
          const hits = [];
          for (let e = 0; e < 4; e++) {
            if (g4[e] * g4[(e + 1) % 4] < 0)
              hits.push(lerpAt(p4[e], p4[(e + 1) % 4]));
          }
          if (hits.length !== 2) continue;
          const u = sub(p4[1], p4[0]), w2 = sub(p4[3], p4[0]);
          segs.push({ a: hits[0], b: hits[1], n: nrm(cross(u, w2)) });
        }
        // chain x1 -> x2 by nearest endpoints. Everything is in limit
        // space now, so every hop is exact (adjacent faces share edge
        // crossings, and x1/x2 ARE boundary-edge crossings) — the snap
        // radius is a pure float-noise guard, far below the bead size.
        const SNAP = 1e-9;
        const d2 = (p, q) => (p[0]-q[0])**2 + (p[2]-q[2])**2;
        const runP = [], runN = [], used = new Set();
        let cur = x1;
        for (let g = 0; g <= segs.length; g++) {
          if (d2(cur, x2) < SNAP) break;
          let bi = -1, bd = SNAP, flip = false;
          segs.forEach((sg, i) => {
            if (used.has(i)) return;
            const da = d2(cur, sg.a), db = d2(cur, sg.b);
            if (da < bd) { bd = da; bi = i; flip = false; }
            if (db < bd) { bd = db; bi = i; flip = true; }
          });
          if (bi < 0) break;
          used.add(bi);
          const nx = flip ? segs[bi].a : segs[bi].b;
          runP.push(nx); runN.push(segs[bi].n);
          cur = nx;
        }
        while (runP.length && d2(runP[runP.length - 1], x2) < SNAP) {
          runP.pop(); runN.pop();
        }
        // assemble: the above-run, then x1, the iso run, x2
        const nP = [], nN = [], nI = [];
        for (let k = runEnd; k < N; k++) {
          nP.push(pts[order[k]]); nN.push(ns[order[k]]);
          nI.push(ids[order[k]]);
        }
        nP.push(pts[order[0]]); nN.push(ns[order[0]]); nI.push(ids[order[0]]);
        nP.push(x1); nN.push(ns[order[0]]); nI.push(-1);
        for (let k = 0; k < runP.length; k++) {
          nP.push(runP[k]); nN.push(runN[k]); nI.push(-1);
        }
        nP.push(x2); nN.push(ns[order[runEnd]]); nI.push(-1);
        return { nP, nN, nI };
      })();
      if (clip) { pts = clip.nP; ns = clip.nN; ids = clip.nI; }
    }

    // the OUTLINE is a first-class object: recorded for later manipulation
    // (kind, zone material, vertex ids — -1 for synthesized sill points —
    // and on-surface positions) even when the tube itself is disabled
    m.outlines.push({ kind, mat: zMat, ids: ids.slice(),
                      pts: pts.map(p => p.slice()) });
    // wood doors are FRAMED, not sealed (user: the door is integral
    // structure): the door tube is suppressed when the interior builds
    // that door's section in wood — cageInterior raises the wooden
    // frame from this same recorded outline. Windows and the
    // windshield keep their seals in every construction.
    const IC = S.interior || {};
    const CMr = IC.consMap || {};
    const consD = (doorKey && doorKey.lastIndexOf('pax', 0) === 0
      ? CMr.paxBelow : CMr.pilotBelow) || IC.cons || 'carbon';
    // structural doors carry no rubber seal: wood/metal raise a frame,
    // tube its own tube outline (all from this same recorded outline)
    const structDoor = IC.on &&
      (consD === 'wood' || consD === 'tube' || consD === 'metal');
    // G207: `rimDoor` is "draw the gap" and it draws in every construction
    // now — the wooden frame the interior raises is INSIDE the doorway, the
    // seal strip is outside on the seam; `structDoor` no longer silences it
    const ddOf = loop && loop.door != null ? ((S.drawnDoors || []).find(d => d.door === loop.door) || null) : null;   // DRAWN DOORS
    const enabled = open || ddOf ? 1 : kind === 'door' ? W.rimDoor
      : zMat === 'windshield' ? W.rimWs : W.rimWin;
    if (!enabled || !(open ? loop.r > 0 : W.rim > 0)) continue;

    // sweep an octagon section along the zone boundary of THE MESH AS
    // GIVEN — run this after subdividing and the path IS the displayed
    // surface polyline, so the bead sticks exactly at any level. The tube
    // itself is final geometry (never subdivided): section radius is the
    // real radius, and the section centre sits ON the surface so half the
    // tube is buried — only the outer half shows (user spec).
    // THE DOOR'S GAP IS ITS OWN NUMBER NOW (user, 2026-08-31: "the door gap
    // is too small, so the door is almost invisible. Let's increase that, and
    // have a slider for it too"). It was `rim * 0.85` — a hard-coded factor
    // with no reason recorded, giving ~10 mm at the stock `rimW` and half of
    // that buried, since the bead's centre sits ON the surface by design.
    // `doorRim` is an absolute width because that is what the user is reading
    // — millimetres round a door — and it is claimed by the DOOR in the part
    // table, not by `joints`, which is why the control that already existed
    // was unfindable from the thing it controls.
    const r = open ? loop.r : ddOf ? 0.5 * ddOf.gap
      : kind === 'door' ? (W.doorRim > 0 ? W.doorRim : W.rim * 0.85)
                        : W.rim;
    // THE STRIP STANDS ON THE SKIN (G206): the window's outline was traced
    // on the pane, which cageCut has just recessed by paneInset — lift the
    // path back by the same amount along the outline's own normals, or the
    // strip sinks with the glass and the step it was cut for disappears.
    // (a PROUD pane — negative inset — keeps the strip at the pane's own
    // level: a retainer over a proud pane rests on the pane)
    // (a knife loop was recorded on the SKIN, before its pane recessed —
    // it needs no lift)
    if (!loop && S.cut && S.cut.on &&
        (kind === 'door' ? W.doorDepth > 0 : W.paneInset > 0)) {
      const li = kind === 'door' ? W.doorDepth : W.paneInset;
      pts = pts.map((p, i) => {
        const n = ns[i] || [0, 0, 0];
        return [p[0] + n[0] * li, p[1] + n[1] * li, p[2] + n[2] * li];
      });
    }
    // the sweep itself: cageJointSweep (G381), the shared strip builder
    const SW = cageJointSweep(pts, ns, r, {
      kind, arc: W.rimArc, sides: W.rimSides, rise: W.rimRise,
      rivet: W.rimRivet, debug: m.rimDebug, unit: 1 });
    const OL = m.outlines[m.outlines.length - 1];
    if (m.rimDebug) { OL.stageMerge = SW.stageMerge; OL.stageFold = SW.stageFold; }
    // the PROCESSED sweep path is recorded next to the true boundary —
    // outline.pts is the contract, outline.path is what the bead actually
    // follows; their divergence is the seal-mismatch instrument
    OL.path = SW.path;
    const base = V.length;
    for (const p of SW.V) V.push(p);
    for (const f of SW.F) {
      const q = { v: f.v.map(i => i + base), m: f.m };
      if (f.rivet) q.rivet = 1;
      add.push(q);
    }
  }
  m.F = F.concat(add);
  return m;
}

// ---------------------------------------------------------------------------
// GLASS SILL — G12.3 v8's "the whole door can become a window", now
// BUILT (user ask): winSillPilot / winSillPax extend the pilot and
// passenger glass DOWN past the waistband, STEPPED THROUGH THE
// SUBDIVIDED LATTICE (the G14 sill idiom — whole rows, no iso cuts, so
// joints and cuttings stay clean by construction). Runs on the
// displayed mesh AFTER subdivision and BEFORE cageCut/cageRims: rows
// of skin faces under the glass are REASSIGNED to the glass material
// and win-marked, so zones, seals, cuts, door ownership and the wood
// door's glass exclusion all follow automatically. At full depth the
// door is ALL window.
// ---------------------------------------------------------------------------
function cageGlassSill(m, S) {
  const G2 = S.glaze || {};
  const jobs = [['pilotWindow', G2.sillPilot || 0],
                ['pasengerWindow', G2.sillPax || 0]];
  const { V, F } = m;
  const BELOW = new Set(['waistband', 'body', 'floorLoop']);
  const horiz = (a, b) => {
    const A = V[a], B = V[b];
    return Math.abs(B[2] - A[2]) >= Math.abs(B[1] - A[1]);
  };
  for (const [gm, sv] of jobs) {
    if (!(sv > 0)) continue;
    const eF = new Map();
    F.forEach((f, i) => {
      if (f.v.length !== 4 || f.paneEdge || f.capFace) return;
      if (f.m !== gm && !BELOW.has(f.m)) return;
      for (let e = 0; e < 4; e++) {
        const k = cageEdgeKey(f.v[e], f.v[(e + 1) % 4]);
        if (!eF.has(k)) eF.set(k, []);
        eF.get(k).push(i);
      }
    });
    // row 0 = skin faces sharing a horizontal edge with this glass —
    // exactly the window's own column, no z bookkeeping needed
    const row = new Map();
    let q = [];
    for (const [k, fl] of eF) {
      if (fl.length !== 2) continue;
      const [a, b] = k.split('_').map(Number);
      if (!horiz(a, b)) continue;
      const m0 = F[fl[0]].m, m1 = F[fl[1]].m;
      let cand = null;
      if (m0 === gm && BELOW.has(m1)) cand = fl[1];
      if (m1 === gm && BELOW.has(m0)) cand = fl[0];
      if (cand != null && !row.has(cand)) { row.set(cand, 0); q.push(cand); }
    }
    if (!q.length) continue;
    let rh = 0, nh = 0;
    for (const fi of q) {
      let lo = 1e9, hi = -1e9;
      for (const vi of F[fi].v) {
        lo = Math.min(lo, V[vi][1]); hi = Math.max(hi, V[vi][1]);
      }
      rh += hi - lo; nh++;
    }
    rh = nh ? rh / nh : 0.05;
    const NR = Math.round(sv / Math.max(1e-6, rh));
    // BFS strictly DOWNWARD row by row (the drop test blocks sideways
    // spread along the continuous band — measured necessity at the
    // quarter bay, where fore-aft edges also read as "horizontal")
    const cenY = fi => {
      let cy = 0;
      for (const vi of F[fi].v) cy += V[vi][1] / 4;
      return cy;
    };
    while (q.length) {
      const nq = [];
      for (const fi of q) {
        const r = row.get(fi);
        if (r + 1 >= NR) continue;
        const cy = cenY(fi);
        const f = F[fi];
        for (let e = 0; e < 4; e++) {
          const a = f.v[e], b = f.v[(e + 1) % 4];
          if (!horiz(a, b)) continue;
          for (const gi of eF.get(cageEdgeKey(a, b)) || []) {
            if (gi === fi || row.has(gi) || !BELOW.has(F[gi].m)) continue;
            if (cenY(gi) > cy - rh * 0.3) continue;
            row.set(gi, r + 1); nq.push(gi);
          }
        }
      }
      q = nq;
    }
    for (const [fi, r] of row) {
      if (r < NR) { F[fi].m = gm; F[fi].win = 1; }
    }
  }
  return m;
}

// ---------------------------------------------------------------------------
// CUT — G14 (user chantier): doors and windows become SEPARATE MESH
// parts AFTER subdivision, cut face-granular on the subdivided topology
// — no fighting the subsurf: the sill STEPS through the available
// geometry. Runs after cageSubdivide and BEFORE cageRims, so zone
// tracing happens on the moved parts and every joint bead travels with
// its panel. cut.explode offsets each part along its mean outward
// normal (side panels go sideways, skylights up, windshield forward).
// Window faces inside a door carry both marks and separate again from
// the door part — the pane explodes out of its door, assembly-style.
// Flag off = the untouched continuous-sill pipeline (fully reversible).
// ---------------------------------------------------------------------------
// G316: EXPLODE A SET OF FACES AS ONE PART (the user: "the explode
// functionality should also explode bubble canopies and the new cut windows
// ... globally, all glazing should get exploded"). The faces' vertices must
// be the part's own (the knife's pane copies, the canopy's component) — a
// vertex shared with the skin would drag the skin. The offset is the cut
// parts' own: the mean outward normal, RADIAL (the axial component dropped,
// G28) unless the normal is near-axial, times the explode distance; the
// faces take `cutPart` / `cutOff` so the rims, the interior and the sheet
// count them at their as-built place, exactly as a door's.
function cageExplodeFaces(m, faces, dist, opt) {
  if (!(dist > 0) || !faces.length) return;
  const { V } = m;
  let nx = 0, ny = 0, nz = 0;
  for (const f of faces) {
    const p = f.v.map(i => V[i]);
    if (p.length < 3) continue;
    // Newell's normal, any polygon
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length];
      nx += (a[1] - b[1]) * (a[2] + b[2]);
      ny += (a[2] - b[2]) * (a[0] + b[0]);
      nz += (a[0] - b[0]) * (a[1] + b[1]);
    }
  }
  const nl = Math.hypot(nx, ny, nz) || 1;
  if (opt && opt.flip) { nx = -nx; ny = -ny; nz = -nz; }
  const rl = Math.hypot(nx, ny);
  const off = rl > 0.15 * nl
    ? [nx / rl * dist, ny / rl * dist, 0]
    : [nx / nl * dist, ny / nl * dist, nz / nl * dist];
  const done = new Set();
  for (const f of faces) {
    for (const vi of f.v) {
      if (done.has(vi)) continue;
      done.add(vi);
      V[vi] = [V[vi][0] + off[0], V[vi][1] + off[1], V[vi][2] + off[2]];
    }
    f.cutPart = 1;
    f.cutOff = off;
  }
  return off;
}

function cageCut(m, S) {
  const C = S.cut;
  if (!C || !C.on) return m;
  const { V, F } = m;
  const W = S.win || {};
  // record the windshield BASE LINE before the glass separates — the
  // dashboard traces the windshield/waistband adjacency, and cutting
  // duplicates the glass verts, breaking it (user report: cut parts
  // stripped the dashboard). The waistband side keeps these vert ids.
  if (!m.wsBase) {
    // mirrored pod: BOTH screens match this adjacency — the dash and
    // its cross-beam belong to the FRONT one (the aft copy is the
    // turtledeck), so the trace filters to faces forward of the arceau
    let zSp = -1e9;
    if (S.config && S.config.mirror) {
      for (const f of F)
        if (f.m === 'pillarCabin' && f.v.length === 4)
          for (const vi of f.v) zSp = Math.max(zSp, V[vi][2]);
      zSp -= 0.01;
    }
    const own = new Map();
    for (const f of F) {
      if (f.v.length !== 4) continue;
      if (f.m !== 'windshield' && f.m !== 'waistband') continue;
      if (zSp > -1e9) {
        let cz = 0;
        for (const vi of f.v) cz += V[vi][2] / 4;
        if (cz < zSp) continue;
      }
      for (let e = 0; e < 4; e++) {
        const k = cageEdgeKey(f.v[e], f.v[(e + 1) % 4]);
        if (!own.has(k)) own.set(k, new Set());
        own.get(k).add(f.m);
      }
    }
    m.wsBase = [];
    for (const [k, mats] of own)
      if (mats.has('windshield') && mats.has('waistband'))
        m.wsBase.push(k.split('_').map(Number));
    // WS-TO-WAIST (16 Nov, the user: "why don't you render the dash?"): the strip under the glass is glass, so there
    // is no windshield / waistband edge and the dash was silently skipped. The base is then the glass's own LOW edge
    // against the skin: the edges a windshield face shares with a non-glass face, lying (|dy| under half their run)
    // and in the screen's lowest fifth - the pillar sides stand, the roof edge is high. Absent row: never reached
    if (!m.wsBase.length && S.wsToWaist) {
      const GL = new Set(['windshield', 'pilotWindow', 'pasengerWindow', 'drawnPane', 'skyWindows']);
      let y0 = 1e9, y1 = -1e9;
      for (const f of F) if (f.m === 'windshield') for (const vi of f.v) { y0 = Math.min(y0, V[vi][1]); y1 = Math.max(y1, V[vi][1]); }
      const yCap = y0 + (y1 - y0) * 0.2, own2 = new Map();
      for (const f of F) {
        if (f.v.length < 3) continue;
        const gl = f.m === 'windshield' ? 1 : GL.has(f.m) ? 0 : 2;
        if (!gl) continue;
        for (let e = 0; e < f.v.length; e++) {
          const k = cageEdgeKey(f.v[e], f.v[(e + 1) % f.v.length]);
          if (!own2.has(k)) own2.set(k, 0);
          own2.set(k, own2.get(k) | gl);
        }
      }
      // DASH-BAND (proto 17 Nov, the Virus: "why is the dashboard itself not rendering?"): a base that bows high at its sides
      // (the Virus's straight glass) leaves 2 edges in the lowest fifth, a 3-point line the dash refuses (it needs 5) - the
      // band widens to two fifths only then; every base the fifth already found (the Cessnas') is untouched
      // DASH-FIX (22 Nov, GATE DASH on the refitted 172): a base that bows UP in its MIDDLE (the 172 refit: 0.33 at the
      // sides, 0.465 inboard) leaves the middle above the fifth - the fifth found 10 edges in TWO pieces, one a side, and
      // the dash was built off one side's piece (a cheek, no middle). The band is now taken where the base is ONE chain
      // across the glass (the fifth, then two fifths, then three); a band that gives no single chain falls back to the
      // first that gives 4 edges, as before. Every base the fifth already found whole (the Cessnas before the refit) is
      // untouched
      const bandOf = cap => {
        const e2 = [];
        for (const [k, b] of own2) {
          if (b !== 3) continue;
          const [a, c] = k.split('_').map(Number), p = V[a], q = V[c];
          const run = Math.hypot(p[0] - q[0], p[2] - q[2]);
          if (Math.abs(p[1] - q[1]) < run * 0.5 && Math.max(p[1], q[1]) <= cap) e2.push([a, c]);
        }
        return e2;
      };
      const oneChain = e2 => {                   // the edges form one open chain: every vertex degree <= 2, two ends, connected
        const deg = new Map(), adj = new Map();
        for (const [a, c] of e2) { for (const [u, w] of [[a, c], [c, a]]) { deg.set(u, (deg.get(u) || 0) + 1); if (!adj.has(u)) adj.set(u, []); adj.get(u).push(w); } }
        let ends = 0; for (const d of deg.values()) { if (d > 2) return false; if (d === 1) ends++; }
        if (ends !== 2) return false;
        const st = [...deg.keys()][0], seen = new Set([st]), todo = [st];
        while (todo.length) for (const w of adj.get(todo.pop())) if (!seen.has(w)) { seen.add(w); todo.push(w); }
        return seen.size === deg.size;
      };
      const caps = [yCap, y0 + (y1 - y0) * 0.4, y0 + (y1 - y0) * 0.6];
      let pick = null, first4 = null;
      for (const cap of caps) {
        const e2 = bandOf(cap);
        if (e2.length >= 4 && !first4) first4 = e2;
        if (e2.length >= 4 && oneChain(e2)) { pick = e2; break; }
      }
      m.wsBase.length = 0;
      for (const e of (pick || first4 || bandOf(caps[1]))) m.wsBase.push(e);
    }
  }
  const groups = (kind, filt) => {
    const idx = [];
    F.forEach((f, i) => {
      if (f[kind] && f.v.length === 4 && (!filt || filt(i))) idx.push(i);
    });
    const byI = new Map(idx.map((fi, k) => [fi, k]));
    const par = idx.map((_, k) => k);
    const find = k => par[k] === k ? k : (par[k] = find(par[k]));
    const own = new Map();
    for (const fi of idx) {
      const f = F[fi];
      for (let e = 0; e < 4; e++) {
        const key = cageEdgeKey(f.v[e], f.v[(e + 1) % 4]);
        if (own.has(key)) par[find(byI.get(fi))] = find(byI.get(own.get(key)));
        else own.set(key, fi);
      }
    }
    const z = new Map();
    for (const fi of idx) {
      const r = find(byI.get(fi));
      if (!z.has(r)) z.set(r, []);
      z.get(r).push(fi);
    }
    return [...z.values()];
  };
  // G3570 (DC3-2): `up` (S.win.floorUp, cage units: the raised cabin floor) lifts a door's sill by the most whole
  // rows that rise no more than it above the row-stepped sill; the rise it made is published per door
  // (m.doorRise[doorKey]) so the crew layer's floor is the floor, not the row step. Absent: today's cut
  const cutZone = (fis, sill, inset, edgeT, gap, up, dk) => {
    let keep = fis;
    if (sill > 0 || up > 0) {
      // ROW-STEPPED SILL (user correction: cut STRAIGHT along the rows
      // the mesh already has — the centroid-vs-bin test staircased).
      // BFS face rows upward from the zone's bottom boundary run and
      // drop round(sill / rowHeight) whole rows.
      const eOwn2 = new Map();
      for (const fi of fis) {
        const f = F[fi];
        for (let e = 0; e < 4; e++) {
          const k = cageEdgeKey(f.v[e], f.v[(e + 1) % 4]);
          if (!eOwn2.has(k)) eOwn2.set(k, []);
          eOwn2.get(k).push(fi);
        }
      }
      let y0 = 1e9, y1 = -1e9;
      for (const fi of fis) for (const vi of F[fi].v) {
        y0 = Math.min(y0, V[vi][1]); y1 = Math.max(y1, V[vi][1]);
      }
      const yMid = y0 + 0.5 * (y1 - y0);
      const row = new Map();
      const q = [];
      for (const [k, fl] of eOwn2) {
        if (fl.length !== 1) continue;               // boundary edge
        const [a, b] = k.split('_').map(Number);
        const A = V[a], B = V[b];
        if (Math.abs(B[2] - A[2]) < Math.abs(B[1] - A[1])) continue;
        if ((A[1] + B[1]) / 2 > yMid) continue;      // bottom run only
        if (!row.has(fl[0])) { row.set(fl[0], 0); q.push(fl[0]); }
      }
      let rowH = 0, nH = 0;
      for (const fi of q) {
        let lo = 1e9, hi = -1e9;
        for (const vi of F[fi].v) {
          lo = Math.min(lo, V[vi][1]); hi = Math.max(hi, V[vi][1]);
        }
        rowH += hi - lo; nH++;
      }
      rowH = nH ? rowH / nH : 0.05;
      let NDROP = Math.round(sill / Math.max(1e-6, rowH));
      while (q.length) {
        const fi = q.shift(), r = row.get(fi), f = F[fi];
        for (let e = 0; e < 4; e++) {
          const A = V[f.v[e]], B = V[f.v[(e + 1) % 4]];
          if (Math.abs(B[2] - A[2]) < Math.abs(B[1] - A[1])) continue;
          for (const gi of eOwn2.get(cageEdgeKey(f.v[e], f.v[(e + 1) % 4]))) {
            if (gi === fi || row.has(gi)) continue;
            row.set(gi, r + 1); q.push(gi);
          }
        }
      }
      if (up > 0) {                                   // G3570: the raised floor's rows
        const lo = [];
        for (const [fi, r] of row) for (const vi of F[fi].v) lo[r] = Math.min(lo[r] == null ? 1e9 : lo[r], V[vi][1]);
        const b0 = lo[NDROP];
        let n = NDROP;
        if (b0 != null) while (lo[n + 1] != null && lo[n + 1] - b0 <= up + 1e-9) n++;
        if (b0 != null && dk) (m.doorRise || (m.doorRise = {}))[dk] = lo[n] - b0;
        NDROP = n;
      }
      keep = fis.filter(fi => {
        const r = row.get(fi);
        return r == null || r >= NDROP;
      });
      const ks = new Set(keep);
      for (const fi of fis) if (!ks.has(fi)) {
        delete F[fi].door; delete F[fi].win; delete F[fi].doorKey;
      }
    }
    if (!keep.length) return;
    // separate: duplicate the part's vertices (the skin keeps the hole),
    // offset along the part's mean outward normal
    let nx = 0, ny = 0, nz = 0;
    for (const fi of keep) {
      const p = F[fi].v.map(i => V[i]);
      const u = [p[2][0]-p[0][0], p[2][1]-p[0][1], p[2][2]-p[0][2]];
      const w2 = [p[3][0]-p[1][0], p[3][1]-p[1][1], p[3][2]-p[1][2]];
      nx += u[1]*w2[2]-u[2]*w2[1];
      ny += u[2]*w2[0]-u[0]*w2[2];
      nz += u[0]*w2[1]-u[1]*w2[0];
    }
    // EXPLODE IS RADIAL, NEVER AXIAL (G28, user report: "deforms the
    // nose"). A raked windscreen's mean normal leans FORWARD, so the
    // glass slid up OVER the nose deck and the doubled shell read as a
    // deformed nose. Parts unbolt OUT of the section: the axial (z)
    // component is dropped and the direction renormalized — doors and
    // flank windows are unchanged (their z is ~0 already), the screen
    // now lifts straight off. A part with a near-pure axial normal
    // (none today) would keep its own direction rather than degenerate.
    const nl = Math.hypot(nx, ny, nz) || 1;
    const rl = Math.hypot(nx, ny);
    const off = rl > 0.15 * nl
      ? [nx/rl*C.explode, ny/rl*C.explode, 0]
      : [nx/nl*C.explode, ny/nl*C.explode, nz/nl*C.explode];
    // THE PANE STEPS DOWN (G206): a window part is recessed by `inset`
    // (cage units) along its own mean normal — the full normal, not the radial
    // one, because a raked screen recesses square to its glass. The strip
    // (cageRims) lifts its path back up by the same amount, so the seal
    // stands on the skin and the pane sits behind it. Doors pass 0.
    if (inset) {
      off[0] -= nx / nl * inset; off[1] -= ny / nl * inset;
      off[2] -= nz / nl * inset;
    }
    const map = new Map();
    for (const fi of keep) {
      F[fi].v = F[fi].v.map(vi => {
        if (!map.has(vi)) {
          const ni = V.push([V[vi][0]+off[0], V[vi][1]+off[1],
                             V[vi][2]+off[2]]) - 1;
          // THE SURFACE FIELD RIDES THE CUT (G66). A cut part is the SAME
          // SKIN moved, not new skin: the door that swings out keeps the
          // panel lines, the fasteners and the livery it had when it was
          // shut, so its vertices keep their field exactly. Without this
          // the door came away unfielded while the body around it stayed
          // fielded, which leaves ONE MATERIAL on both shader branches at
          // once — the one thing the split cannot express.
          if (m.A) m.A[ni] = m.A[vi] ? m.A[vi].slice() : null;
          map.set(vi, ni);
        }
        return map.get(vi);
      });
      F[fi].cutPart = 1;
      // the part's translation, recorded so interior passes can anchor
      // fuselage-line features (the waist) in the part's OWN frame
      F[fi].cutOff = off;
    }
    // THE GAP (G207): the door's boundary ring moves INWARD, in the surface,
    // by half the seal's gauge — a real slit between the panel and the hole
    // it came out of, which the seal strip then straddles. Per vertex, the
    // inward direction is the mean over its boundary edges of (owning face's
    // centroid - edge midpoint), squared to the edge: the same construction
    // the reveal pass uses.
    if (gap > 0) {
      const own = new Map(), inw = new Map();
      const addIn = (vi, d) => {
        const a = inw.get(vi) || [0, 0, 0];
        a[0] += d[0]; a[1] += d[1]; a[2] += d[2]; inw.set(vi, a);
      };
      for (const fi of keep) {
        const f = F[fi];
        for (let e = 0; e < 4; e++) {
          const a = f.v[e], b = f.v[(e + 1) % 4];
          const k = cageEdgeKey(a, b);
          if (!own.has(k)) own.set(k, { n: 0, a, b, fi });
          own.get(k).n++;
        }
      }
      for (const { n, a, b, fi } of own.values()) {
        if (n !== 1) continue;
        const f = F[fi], c = [0, 0, 0];
        for (const vi of f.v) { c[0] += V[vi][0] / 4; c[1] += V[vi][1] / 4;
                                c[2] += V[vi][2] / 4; }
        const A = V[a], B = V[b];
        const mid = [(A[0]+B[0])/2, (A[1]+B[1])/2, (A[2]+B[2])/2];
        const ed = [B[0]-A[0], B[1]-A[1], B[2]-A[2]];
        const el = Math.hypot(ed[0], ed[1], ed[2]) || 1;
        ed[0] /= el; ed[1] /= el; ed[2] /= el;
        let d = [c[0]-mid[0], c[1]-mid[1], c[2]-mid[2]];
        const dd = d[0]*ed[0] + d[1]*ed[1] + d[2]*ed[2];
        d = [d[0]-dd*ed[0], d[1]-dd*ed[1], d[2]-dd*ed[2]];
        const dl = Math.hypot(d[0], d[1], d[2]) || 1;
        d = [d[0]/dl, d[1]/dl, d[2]/dl];
        addIn(a, d); addIn(b, d);
      }
      for (const [vi, d] of inw) {
        const l = Math.hypot(d[0], d[1], d[2]) || 1;
        V[vi][0] += d[0] / l * gap; V[vi][1] += d[1] / l * gap;
        V[vi][2] += d[2] / l * gap;
      }
    }
    // THE EDGE RING (G206.2). Every boundary edge of the separated part —
    // an edge one kept face owns — is extruded along the part's own vertex
    // normals by the pane's thickness: the acrylic's edge, from the pane's
    // (possibly recessed) face up toward the skin. Its own material
    // `paneEdge`, UNFIELDED on its own four vertices (the post-pass
    // families carry no field — GATE SURF says so of `joint`), flagged
    // `paneEdge` so the interior and fitting passes walk past it exactly as
    // they walk past the bead (NOT `capFace`: the firewall pass DROPS those
    // forward of the cabin, and took the whole ring with it). Doors pass 0
    // and get none.
    if (edgeT > 0) {
      const own = new Map(), vn = new Map();
      const acc = (vi, n) => {
        const a = vn.get(vi) || [0, 0, 0];
        a[0] += n[0]; a[1] += n[1]; a[2] += n[2]; vn.set(vi, a);
      };
      for (const fi of keep) {
        const f = F[fi], p = f.v.map(i => V[i]);
        const u = [p[2][0]-p[0][0], p[2][1]-p[0][1], p[2][2]-p[0][2]];
        const w2 = [p[3][0]-p[1][0], p[3][1]-p[1][1], p[3][2]-p[1][2]];
        const n = [u[1]*w2[2]-u[2]*w2[1], u[2]*w2[0]-u[0]*w2[2],
                   u[0]*w2[1]-u[1]*w2[0]];
        for (let e = 0; e < 4; e++) {
          const a = f.v[e], b = f.v[(e + 1) % 4];
          const k = cageEdgeKey(a, b);
          if (!own.has(k)) own.set(k, { n: 0, a, b });
          own.get(k).n++;
        }
        for (const vi of f.v) acc(vi, n);
      }
      const lo = new Map(), hi = new Map();
      const dup = (vi, t) => {
        const n = vn.get(vi) || [nx, ny, nz];
        const l = Math.hypot(n[0], n[1], n[2]) || 1;
        const ni = V.push([V[vi][0] + n[0] / l * t, V[vi][1] + n[1] / l * t,
                           V[vi][2] + n[2] / l * t]) - 1;
        if (m.A) m.A[ni] = null;
        return ni;
      };
      const at = (map, vi, t) => {
        if (!map.has(vi)) map.set(vi, dup(vi, t));
        return map.get(vi);
      };
      for (const { n, a, b } of own.values()) {
        if (n !== 1) continue;
        F.push({ v: [at(lo, a, 0), at(lo, b, 0), at(hi, b, edgeT),
                     at(hi, a, edgeT)],
                 m: 'paneEdge', cutPart: 1, cutOff: off, paneEdge: 1 });
      }
    }
  };
  if (C.doors) for (const z of groups('door')) {
    const dk = F[z[0]].doorKey;
    const sill = W.sills && dk && W.sills[dk] != null ? W.sills[dk]
      : dk && dk.lastIndexOf('pax', 0) === 0
        ? (W.doorSillPax != null ? W.doorSillPax : W.doorSill)
      : W.doorSill;
    // G207: the door steps back by its recess and shrinks by half its seal
    cutZone(z, Math.max(0, sill || 0), W.doorDepth || 0, 0,
            (W.doorRim > 0 ? W.doorRim : W.rim * 0.85) * 0.5, W.floorUp > 0 ? W.floorUp : 0, dk);
  }
  // DOORS OWN THEIR WINDOWS (user ruling): glass already separated with
  // a door stays with it — only window faces OUTSIDE every cut door form
  // their own parts (a window straddling a door edge splits: the door
  // keeps its share, the rest becomes a fuselage-side window part).
  if (C.wins) for (const z of groups('win', fi => !F[fi].cutPart))
    cutZone(z, 0, W.paneInset || 0, W.paneThick || 0, 0);
  // DOOR REMOVED (G26.4, user): define the door, then take it away —
  // the OPENING stays and everything around it (jambs, sills, broken
  // waist runs, frames) is built exactly as if the door were hung; the
  // panel itself is simply not there. Deleting the separated part here
  // means the interior/rim passes never see it: no door liner, no door
  // rim, a clean empty bay. (The cut is always on since 2026-09-14 —
  // `cutParts` was a relic switch; see CAGE_PARAMS.)
  if (C.doorGone) {
    const keep = [];
    for (const f of F) if (!(f.cutPart && f.doorKey)) keep.push(f);
    if (keep.length !== F.length) m.F = keep;
  }
  return m;
}


// ---------------------------------------------------------------------------
// THE BODY ZONES — WHICH SECTION OF THE AEROPLANE A PIECE OF SKIN IS ON
// ---------------------------------------------------------------------------
// The user, on selecting parts by clicking them: "in my mind, the fuselage
// divides into nose (from the firewall to the windshield pillar), the pilot
// cabin, anything between the window pillar and the pilot pillar, the
// passenger bays, ... the boom until the flat part at the tail, which would
// be the tail. These parts would need to highlight accordingly."
//
// THE COVERING IS ONE MATERIAL AND MUST STAY ONE MATERIAL. `body` is what a
// fuselage skin IS — one finish, one livery, one paint job — and splitting it
// into six materials to answer a selection question would put six rows in the
// livery for one aeroplane skin and six draw groups where one belongs. So the
// division is not a material: it is a TABLE OF STATIONS, and the pick and the
// highlight read a face's z against it.
//
// THE STATIONS ARE THE PILLARS, which is exactly what the user described: a
// section runs from its own aft pillar to the next section's. `cageResolve`
// already names every one of them, so nothing here is invented — each zone
// names the ring it starts at, and a ring that does not exist on this
// aeroplane (no taper, no pax bay, a mirrored pod with no tail stack) drops
// its zone and the neighbour forward of it simply reaches further aft.
//
// `key` is the SECTION's name, not a part key: tools/_cage_parts.js maps zone
// -> part exactly as it maps section -> part, and this file stays ignorant of
// the assembly the way it is ignorant of the panel.
//
// NOT THE SAME TABLE AS `cageInterior`'s `secOf`, and deliberately: that one
// is a CONSTRUCTION map (four sections x above/below the waistband, one
// technique each, its own mirrored-pod fallbacks), and it answers what a bay
// is BUILT of, not which part of the aeroplane you just clicked. The stations
// it reads are three of the six below, from the same rings — so the two agree
// where they overlap, on purpose, and neither is derived from the other.
const CAGE_ZONE_RINGS = [
  // fwd -> aft. Each zone begins at its own AFT ring and runs forward to the
  // previous zone's ring; the last one runs to the tail.
  { key: 'nose',  ring: 'wsFront' },   // firewall -> the windscreen base
  { key: 'cabin', ring: 'pilCabA' },   // the pilot bay, aft to its own pillar
  { key: 'pax',   ring: 'pilPaxA' },   // the passenger bays
  { key: 'taper', ring: 'pilTaperA' }, // the tightening section
  { key: 'boom',  ring: 'tailPost' },  // aft of the taper, to the tail post
  { key: 'tail',  ring: null },        // the flat part at the tail
];

// NOSE-DECK: the faces an open frame keeps on top of the nose. The nose zone (CAGE_ZONE_RINGS 'nose': the windscreen
// base's ring forward to the firewall's, bar to bar) down to its upper side tubes (the user 10 Nov: "draw down back to
// the tubes") - of the skin ('body') and of
// the waistband, and the waistband's run under the glass (the windscreen's base frame, DECK_BASE aft of the zone's
// ring: "connect completely with the windshield"). S is the cage spec (cageSpec). A predicate over the sheet's faces,
// or null.
const DECK_BASE = 0.15;
function cageNoseDeck(sheet, S) {
  if (!sheet || !sheet.F || !S) return null;
  const R = cageResolve(S), Z = cageBodyZones(S).find(z => z.key === 'nose');
  const wf = R.rings.find(r => r.name === 'wsFront'), nr = R.noseRing;
  if (!Z || !wf || !wf.lv.waist || !nr || !nr.lv || !nr.lv.waist) return null;
  const z0 = wf.lv.waist.z, y0 = wf.lv.waist.y, z1 = nr.lv.waist.z, y1 = nr.lv.waist.y;
  // THE BAR (the user 10 Nov: "a triangular gap between the bar and the bottom edge"): the cut is the nose's upper side
  // tube where the frame publishes it (sheet.members: the highest tube spanning the zone on the side, below the waist),
  // else the waist line
  const zLo = Math.min(z0, z1), zHi = Math.max(z0, z1);
  let bar = null;
  for (const m of sheet.members || []) {
    if (m.kind !== 'tube' || !m.a || !m.b) continue;
    const za = m.a[2], zb = m.b[2];
    if (Math.min(za, zb) > zLo + 0.06 || Math.max(za, zb) < zHi - 0.06 || Math.abs(za - zb) < 0.3) continue;
    if (Math.abs(m.a[0]) < 0.15 || Math.abs(m.b[0]) < 0.15) continue;
    const ym = (m.a[1] + m.b[1]) / 2;
    if (ym > Math.max(y0, y1) + 0.02) continue;
    if (!bar || ym > (bar.a[1] + bar.b[1]) / 2) bar = m;
  }
  const lineAt = (za, ya, zb, yb) => z => ya + (yb - ya) * Math.max(0, Math.min(1, (z - za) / ((zb - za) || 1)));
  const cutAt = bar ? lineAt(bar.a[2], bar.a[1], bar.b[2], bar.b[1]) : lineAt(z0, y0, z1, y1);
  const rBar = bar ? (bar.r || 0.015) : 0.02;
  const V = sheet.V, keep = new Set();
  for (const f of sheet.F) {
    if ((f.m !== 'body' && f.m !== 'waistband') || f.v.length < 3) continue;
    const c = [0, 0, 0]; for (const i of f.v) for (let k = 0; k < 3; k++) c[k] += V[i][k] / f.v.length;
    const zMin = f.m === 'waistband' ? Z.z0 - DECK_BASE : Z.z0;
    if (c[2] < zMin || c[2] > Z.z1) continue;
    let yHi = -Infinity; for (const i of f.v) if (V[i][1] > yHi) yHi = V[i][1];   // a face that reaches over the bar is kept
    if (yHi > cutAt(c[2]) + rBar * 0.5) keep.add(f);
  }
  return keep.size ? (f => keep.has(f)) : null;
}

function cageBodyZones(S) {
  const R = cageResolve(S);
  const zOf = name => {
    const r = R.rings.find(x => x.name === name);
    return r && r.lv && r.lv.waist ? r.lv.waist.z : null;
  };
  const zones = [];
  const push = (key, z0) => {
    // fwd end = the last zone pushed (they are pushed nose-first), so a
    // missing ring costs nothing: the zone forward of it keeps its z0 and
    // this one never exists.
    zones.push({ key, z0, z1: zones.length ? zones[zones.length - 1].z0
                                           : Infinity });
  };
  const MIR = !!(S.config && S.config.mirror);
  const zWs = zOf('wsFront');
  if (zWs != null) push('nose', zWs);
  // WS-006 (the user's register: "on cut/open fuselages such as the Tiger Moth, the front section is distinct from the
  // nose. Make it selectable like the nose"): THE ROUND BODY'S FRONT SECTION (G3510: no windscreen fold, so no wsFront
  // and no nose zone) - the cockpit ring 'ring' forward to the face: the forward decking, the windscreen pair, the cone.
  // It answered 'cabin', so a click on the Tiger Moth's decking selected the Cabin. Its own zone now, owned by the
  // Front section part (_cage_parts.js). The mesh is untouched: zones are stations for the pick and the highlight
  else if (R.aero && !MIR) { const zR = zOf('ring'); if (zR != null) push('front', zR); }
  if (MIR) {
    // THE MIRRORED POD (G18 S2). The ring table STOPS at the arceau: the aft
    // half is the front half reflected about it, so the aft zones are the
    // forward ones reflected too — which is why they are the `aftCabin` and
    // `aftDeck` the part tree already carries, and not a second cabin.
    //
    // THE REFLECTION CONSTANT IS buildCage2'S OWN (`CZ` there, `rz(z) = CZ -
    // z`), rebuilt here from the same three numbers rather than assumed to be
    // twice the pillar mid-plane. It is only twice the mid-plane when the aft
    // half reflects ITSELF; with per-half controls (S2.5) the reflected half
    // is a second emission from `mirrorAftSpec`, aligned by ITS pilCabB, and
    // an aeroplane whose aft deck is longer than its nose would put every aft
    // zone boundary in the wrong place under the easy formula.
    const SA = (S.config && S.config.mirrorAftSpec) || null;
    const RA = SA ? cageResolve(SA) : R;
    const zIn = (RR, name) => {
      const r = RR.rings.find(x => x.name === name);
      return r && r.lv && r.lv.waist ? r.lv.waist.z : null;
    };
    const w = S.cabinPillarW || 0;
    const zM = R.mirrorZ != null ? R.mirrorZ : 0;
    const zBs = zIn(RA, 'pilCabB');
    const CZ = zBs != null ? (zM + w / 2) - w + zBs : 2 * zM;
    // the aft extremity of the SOURCE half — which is the NOSE TIP, and the
    // nose tip is not in the ring list: `cageResolve` hands the two cone
    // rings back beside it, and they are `nose` rings with no waist level at
    // all, so every level of every ring counts here.
    const zMax = [...RA.rings, RA.noseTwin, RA.noseRing]
      .reduce((a, r) => {
        for (const k in ((r && r.lv) || {})) if (r.lv[k].z > a) a = r.lv[k].z;
        return a;
      }, -1e9);
    const zWsA = SA ? zIn(RA, 'wsFront') : zWs;
    // the arceau is ONE band with the mirror plane down its middle: half of
    // it faces forward and belongs to the cabin, half faces aft
    push('cabin', zM);
    if (zWsA != null) push('aftCabin', CZ - zWsA);
    if (zMax > -1e9) push('aftDeck', CZ - zMax);
    // THE POD HAS A TAIL CONE TOO (G2785, the user: "The tail cone cannot be
    // selected", on the Mosquito). buildCage2's pod boom marches aft from the
    // reflected aperture (the source's noseRing) over boomLen + tailLen and
    // stands the TAIL PILLAR BAND at tPost — "the same pillar" as the regular
    // tail — then the cone to the capped tip. The table ended on 'boom' to
    // -Infinity, so a click on the cone's skin answered Boom and the Tail cone
    // part had nothing to select. Same stations as the emission: the cone is
    // the 'tail' zone aft of the reflected tail post.
    const apZ = RA.noseRing && RA.noseRing.lv && RA.noseRing.lv.waist ? RA.noseRing.lv.waist.z : null;
    const dzB = (S.boom && S.boom.len || 0) + (S.tail && S.tail.len || 0);
    if (apZ != null && dzB > 0) {
      const tPost = Math.min(0.92, S.boom.len / dzB);
      push('boom', (CZ - apZ) - dzB * tPost);
      push('tail', -Infinity);
    } else push('boom', -Infinity);
  } else {
    for (let i = 1; i < CAGE_ZONE_RINGS.length; i++) {
      const row = CAGE_ZONE_RINGS[i];
      if (!row.ring) { push(row.key, -Infinity); break; }
      const z = zOf(row.ring);
      if (z != null) push(row.key, z);
    }
    // no tail stack at all (the rod boom, whose tube is its own section):
    // whatever is aft-most runs to the tail
    if (zones.length && zones[zones.length - 1].z0 !== -Infinity)
      zones[zones.length - 1].z0 = -Infinity;
  }
  return zones;
}

// which zone a station is in. Forward of every zone (a cowl loop ahead of the
// firewall) is the nose's; the table is ordered fwd -> aft.
// THE FRAME ZONES (T2.1): each frame's station range in cage units — the
// span of its rings' z over every level — for the editor's row-hover
// highlight (a ring of faces around the fuselage = the frame). Read off
// the resolved rings, so a sheared frame's range covers its lean.
function cageFrameZones(S) {
  const R = cageResolve(S);
  const TAP = S.taper && S.taper.len > 0;
  const paxB = S.pax && S.pax.count ? 'pilPaxB' : 'pilCabA';
  const NAMES = TAP
    ? { tail: ['tailCap', 'tailMid', 'tailPost'], boom: ['pilTaperA', 'pilTaperB'],
        pax: ['pilPaxA', paxB], cab: ['pilCabA', 'pilCabB'], post: ['ring'],
        win: ['wsAft', 'wsFront'] }
    : { tail: ['tailCap', 'tailMid', 'tailPost'], boom: ['pilPaxA'],
        pax: [paxB], cab: ['pilCabA', 'pilCabB'], post: ['ring'],
        win: ['wsAft', 'wsFront'] };
  const byName = {};
  for (const r of R.rings) byName[r.name] = r;
  const out = {};
  const span = rings => {
    let z0 = Infinity, z1 = -Infinity;
    for (const r of rings) {
      if (!r) continue;
      for (const k in r.lv) {
        const l = r.lv[k];
        if (l.z != null) { z0 = Math.min(z0, l.z); z1 = Math.max(z1, l.z); }
        if (l.zC != null) { z0 = Math.min(z0, l.zC); z1 = Math.max(z1, l.zC); }
      }
    }
    return z0 <= z1 ? [z0, z1] : null;
  };
  for (const fk in NAMES) {
    const sp = span(NAMES[fk].map(n => byName[n]));
    if (sp) out[fk] = sp;
  }
  const nose = span([R.noseTwin, R.noseRing]);
  if (nose) out.nose = nose;
  return out;
}

function cageZoneAt(zones, z) {
  if (!zones || !zones.length) return null;
  for (const q of zones) if (z >= q.z0) return q.key;
  return zones[zones.length - 1].key;
}

// ---------------------------------------------------------------------------
// INTERIOR — G13. A post-subdivision pass like cageRims: every element is
// a DISJOINT component behind its own flag (revert = flag off), traced
// from the displayed mesh's MATERIALS so it survives every slider. OBJ
// export still ships the control cage only. Panels are double-sided with
// their OWN vertices, so each component is edge-manifold on its own.
// I1: aft bulkhead (plain face at the aft-most pillarPassenger band —
// hides the tail interior) + firewall (inboard copy of the aperture cap).
// ---------------------------------------------------------------------------
function cageInterior(m, S) {
  const I = S.interior;
  if (!I || !I.on) return m;
  const { V, F } = m;
  const add = [];
  // THE MEMBERS, PUBLISHED (2026-09-04, TWIN-BOOM spec §1.7): every truss
  // member this pass draws — longerons, diagonals, hoops, formers, the rod
  // truss — as a segment {a, b, r, kind} in cage units, so a gear leg or a
  // lift-strut foot can root ON THE STRUCTURE when there is no skin to root on
  // (GEAR_GEN.memberFrame).
  //
  // ONE DOOR, and it is why this is a function rather than three `MEMB.push`
  // lines (2026-09-05). The set was published by the three SEGMENT primitives
  // only — `tubeSeg`, `beam`, `metalAngle` — while the pass draws structure by
  // three more routes that never reached it: `tubePath`/`tubeRuns` (every BENT
  // tube — the pillar hoops, the taper rings, and the boom's own longerons and
  // chines), `punched` (metal construction's whole ajoure frame) and the
  // plywood boom couples. On the build that reported the fittings bug that
  // left TWENTY members for a whole aeroplane, none of them along the boom,
  // and the nearest tube to the main gear's site was a cabin diagonal 327 mm
  // away. A publisher that most of the drawing bypasses is a map with the
  // roads missing. GATE FIT measures the DRAWING against this list.
  const MEMB = [];
  const memb = (A, B, r, kind) => {
    if (!A || !B || !(r > 0)) return;
    // a zero-length member is a NODE, and a node has no direction — the frame
    // built on it would take its `fore` from a normalise-by-zero
    const d = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]);
    if (!(d > 1e-6)) return;
    MEMB.push({ a: A.slice(0, 3), b: B.slice(0, 3), r, kind });
  };
  // CONSTRUCTION (G13 idioms, user brief): the material idiom IS the
  // internal structure. 'carbon' = the thickened-skin liner over the
  // pillar bands; 'tube' = a welded truss off the CONTROL cage; 'wood'
  // = plywood sheets + spruce posts/longerons + ajoure frames.
  const cons = I.cons || 'carbon';
  // THE SECTION MODEL (user: ready for MIXED techniques — e.g. tube
  // canopy over wooden boom, like the jodel). The airframe divides into
  // {boom | pax | pilot | nose} x {Below | Above}, the vertical border
  // being the TOP OF THE WAISTBAND (user ruling). Every builder below
  // asks consAt(y, z) instead of the global switch; spec.interior
  // .consMap carries one technique per section (today all eight equal
  // the global — the UI still shows 3 options — but flipping any one
  // key just works).
  const R0 = cageResolve(S);
  const rgn0 = n => R0.rings.find(r => r.name === n);
  const zBoom0 = rgn0('tailPost') ? rgn0('tailPost').lv.waist.z : -1e9;
  const zPax0 = rgn0('pilPaxA') ? rgn0('pilPaxA').lv.waist.z : -1e9;
  const zCab0 = rgn0('pilCabA') ? rgn0('pilCabA').lv.waist.z : 0;
  const wsF0 = rgn0('wsFront');
  const zNose0 = wsF0 ? wsF0.lv.waist.z : 1e9;
  const secOf = (y, z) =>
    (z < zPax0 ? 'boom' : z < zCab0 ? 'pax' : z < zNose0 ? 'pilot' : 'nose')
    + (y < S.bandY ? 'Below' : 'Above');
  const CM = I.consMap || {};
  const consAt = (y, z) => CM[secOf(y, z)] || cons;
  const cenOf = f => {
    let cy = 0, cz = 0;
    for (const vi of f.v) { cy += V[vi][1] / f.v.length;
                            cz += V[vi][2] / f.v.length; }
    return [cy, cz];
  };
  // WS-084 (EDITOR-WINS 8): ONE RULE for what a lining may copy - any polygon (the knife leaves triangles and n-gons
  // round every drawn window, and a lining that skips them stops in steps short of the opening) - and its normal:
  // a quad's from its diagonals, exactly as every lining pass computed it (bit-identical), an n-gon's by Newell
  const lineable = f => !!(f && f.v && f.v.length >= 3);
  const polyN = p => {
    if (p.length === 4) {
      const u = [p[2][0]-p[0][0], p[2][1]-p[0][1], p[2][2]-p[0][2]], w = [p[3][0]-p[1][0], p[3][1]-p[1][1], p[3][2]-p[1][2]];
      return [u[1]*w[2]-u[2]*w[1], u[2]*w[0]-u[0]*w[2], u[0]*w[1]-u[1]*w[0]];
    }
    const n = [0, 0, 0];
    for (let k = 0; k < p.length; k++) { const q = p[k], r = p[(k + 1) % p.length];
      n[0] += (q[1] - r[1]) * (q[2] + r[2]); n[1] += (q[2] - r[2]) * (q[0] + r[0]); n[2] += (q[0] - r[0]) * (q[1] + r[1]); }
    return n;
  };
  // panels are SINGLE sheets with their own vertices: materials render
  // double-sided, and a doubled sheet would put 4 faces on every interior
  // edge. Interior components may therefore carry open boundary edges —
  // the strict 2-manifold rule applies to the skin and the joint tubes.

  // ---- the aft wall's rows (AFT-BULKHEAD, 3 Nov) ----------------------------
  // The plain panel is a flat card cut to the pillar ring. These rows build the wall from the fuselage's own SECTION
  // instead: rays from a point on the shelf line (x the ring's centre, y the shelf height) out to the skin, inset by
  // the panel's own INS, at the wall's station - an UPPER arc (0..pi) over the shelf line and a LOWER one under it.
  // Both are star-shaped about that point, so each face is a fan from it, and the same rays at a station further aft
  // give the recess. What it draws, by row:
  //   step     the HAT SHELF, the Cessna's stepped wall: the lower wall stays, a shelf runs AFT from the shelf line
  //            (aft, so it never meets a rear seat back or a passenger's head: the study found the seat backs 3-9 cm
  //            off the face, and the Cub's and the twin's rear seats THROUGH it), lined sides and roof up to the upper
  //            wall, and a bull-nose lip at its front edge - the horizontal line with a shadow under it;
  //   bevel    the moulded tub: the face set back by `bevel`, a chamfer from the outline to it (round the upper wall,
  //            and round the lower one too without a shelf);
  //   twoTone  the upper wall, its bevel and the recess's lining in `bulkTrim` (a light moulded panel), the lower wall
  //            and the shelf in the bulkhead's own finish;
  //   net      a cargo net across the upper wall (the recess's mouth with a shelf), webbing in `baggage`;
  //   sling    tube builds (the Cub family): no wall at all - the open frame and a canvas sling hung on a U of tube
  //            behind the rear seat.
  // Returns 'drawn' (the wall is drawn here), 'plain' (the plain panel is to be drawn, tagged) or null (the section
  // could not be closed: the plain panel, untagged). A one-cycle band (the C172's arch over its rear window: no wall
  // to rebuild, the study's MEASURE.md) is left alone.
  // THE SECTION WALL (a hull's aft bulkhead, SEAPLANES 21-22 Nov - the Super Petrel's open band, see below): the plate
  // on the fuselage's own section at the band's cabin-side plane. The section is every skin face crossing that plane
  // (the interior's own parts left out); from its middle, 96 rays each take the INNERMOST wall they meet (the lining
  // over the skin, the pillar's face over the arch), pulled in by INS - the ring the plain panel would take, closed
  // round the hull below the deck. Front and back sheets fanned from the middle, the rim between them, 5 mm apart, all
  // 'bulkhead'. Returns false (the ladder draws) off a hull, or when the section is not closed round the middle.
  // ITS STATION (bulkZ, the same row): 0 is where the plain panel stands, 10 mm behind the band's cabin-side face; +1
  // the band's aft-most station (the plate's front 1 mm behind it: the whole cabin forward of the wall) - the band's
  // depth, not the cabin-side pillar's: a reclined seat leans its headrest into the band (the Super Petrel's reaches
  // 4 cm past the 0 station); -1 the cabin-side face.
  function bulkSection(band, bz, INS) {
    if (!S.hull) return false;
    let zLo = Infinity, zHi = -Infinity;
    for (const fi of band) for (const vi of F[fi].v) { zLo = Math.min(zLo, V[vi][2]); zHi = Math.max(zHi, V[vi][2]); }
    let zc = 0, nc = 0;                                    // the cabin-side face: the band's forward half
    for (const fi of band) for (const vi of F[fi].v) if (V[vi][2] >= (zLo + zHi) / 2) { zc += V[vi][2]; nc++; }
    if (!nc) return false;
    const z0 = zc / nc - 0.010, zAft = zLo - 0.0025 - 0.001, zFwd = zc / nc - 0.0025 - 0.001;
    const zP = bz >= 0 ? z0 + bz * (zAft - z0) : z0 - bz * (zFwd - z0);
    const SKIP = /^(bulkhead|bulkTrim|baggage|dash|dashFace|joint|shoulder|firewall|fireProof|fireSeal|windshield|pilotWindow|pasengerWindow|drawnPane|reveal|canopy|glass|tube|seat)/;
    const seg = [];
    for (const f of F) {
      if (!f || !f.v || f.v.length < 3 || SKIP.test(f.m || '')) continue;
      const pts = [];
      for (let i = 0; i < f.v.length; i++) {
        const a = V[f.v[i]], b = V[f.v[(i + 1) % f.v.length]];
        if ((a[2] - zP) * (b[2] - zP) > 0 || a[2] === b[2]) continue;
        const t = (zP - a[2]) / (b[2] - a[2]);
        pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
      if (pts.length >= 2) seg.push([pts[0], pts[1]]);
    }
    if (seg.length < 8) return false;
    let cx = 0, cy = 0;
    for (const s2 of seg) { cx += s2[0][0] + s2[1][0]; cy += s2[0][1] + s2[1][1]; }
    cx /= 2 * seg.length; cy /= 2 * seg.length;
    const NR = 96, ring2 = [];
    for (let k = 0; k < NR; k++) {
      const a = 2 * Math.PI * k / NR, dx = Math.cos(a), dy = Math.sin(a);
      let best = Infinity;
      for (const [p, q] of seg) {
        const ex = q[0] - p[0], ey = q[1] - p[1], den = dx * ey - dy * ex;
        if (Math.abs(den) < 1e-12) continue;
        const t = ((p[0] - cx) * ey - (p[1] - cy) * ex) / den, u = ((p[0] - cx) * dy - (p[1] - cy) * dx) / den;
        if (t > 1e-6 && u >= -1e-9 && u <= 1 + 1e-9 && t < best) best = t;
      }
      if (!isFinite(best)) return false;                  // open: a ray left the aeroplane
      const r = Math.max(0, best - INS);
      ring2.push([cx + dx * r, cy + dy * r]);
    }
    const BTH = 0.005;
    const at = (p, dz) => V.push([p[0], p[1], zP + dz]) - 1;
    const cF = at([cx, cy], BTH / 2), cB = at([cx, cy], -BTH / 2);
    const rF = ring2.map(p => at(p, BTH / 2)), rB = ring2.map(p => at(p, -BTH / 2));
    for (let k = 0; k < NR; k++) {
      const k1 = (k + 1) % NR;
      add.push({ v: [cF, rF[k], rF[k1]], m: 'bulkhead' });           // the cabin face (looks forward)
      add.push({ v: [cB, rB[k1], rB[k]], m: 'bulkhead' });           // the aft face
      add.push({ v: [rF[k], rB[k], rB[k1], rF[k1]], m: 'bulkhead' }); // the rim
    }
    return true;
  }
  function bulkWall(BH, ring, bPos, bcx, INS, SETB, nCyc) {
    if (nCyc < 2) return null;
    const ps = BH.ps || 1;
    let z0 = 0, yTop = -1e9, yBot = 1e9;
    for (const v of ring) {
      z0 += V[v][2];
      const y = bPos.get(v)[1];
      if (y > yTop) yTop = y;
      if (y < yBot) yBot = y;
    }
    z0 = z0 / ring.length - SETB;               // flat and vertical, at the ring's mean station
    // the skin's section at a station: every face crossing the plane, as a 2D segment
    const zr = F.map(f => {
      let lo = 1e9, hi = -1e9;
      for (const vi of f.v) { const z = V[vi][2]; if (z < lo) lo = z; if (z > hi) hi = z; }
      return [lo, hi];
    });
    const slice = z => {
      const seg = [];
      F.forEach((f, i) => {
        if (zr[i][0] > z || zr[i][1] < z) return;
        const pts = [];
        for (let e = 0; e < f.v.length; e++) {
          const a = V[f.v[e]], b = V[f.v[(e + 1) % f.v.length]];
          if ((a[2] - z) * (b[2] - z) > 0 || a[2] === b[2]) continue;
          const t = (z - a[2]) / (b[2] - a[2]);
          pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
        }
        if (pts.length >= 2) seg.push([pts[0][0], pts[0][1], pts[1][0], pts[1][1]]);
      });
      return seg;
    };
    const ray = (seg, cx, cy, dx, dy) => {
      let best = Infinity;
      for (const s of seg) {
        const ex = s[2] - s[0], ey = s[3] - s[1], den = dx * ey - dy * ex;
        if (Math.abs(den) < 1e-12) continue;
        const wx = s[0] - cx, wy = s[1] - cy;
        const t = (wx * ey - wy * ex) / den, u = (wx * dy - wy * dx) / den;
        if (t > 1e-4 && u >= -1e-6 && u <= 1 + 1e-6 && t < best) best = t;
      }
      return best;
    };
    const NA = 24;
    // an arc of the section about (cx, cy), a0..a1, inset by INS; null when a ray finds no skin (a pod that ends
    // here, a section too small to stand a wall in)
    const arc = (seg, cx, cy, a0, a1) => {
      const out = [];
      for (let k = 0; k <= NA; k++) {
        const th = a0 + (a1 - a0) * k / NA, dx = Math.cos(th), dy = Math.sin(th);
        const t = ray(seg, cx, cy, dx, dy);
        if (!isFinite(t) || t - INS < 0.04 / ps) return null;
        out.push({ dx, dy, t: t - INS });
      }
      return out;
    };
    const yS = Math.max(yBot + 0.08 / ps, Math.min(yTop - 0.10 / ps, BH.bandY + BH.shelfY / ps));
    const s0 = slice(z0);
    const up0 = arc(s0, bcx, yS, 0, Math.PI), lo0 = arc(s0, bcx, yS, Math.PI, 2 * Math.PI);
    if (!up0 || !lo0) return null;
    // a point of an outline, k inboard of the skin; on a smoothed outline (below) what lies inboard reads the smooth line
    const at = (p, k) => k > 0 && p.sx != null ? [bcx + p.sx - p.dx * k, yS + p.sy - p.dy * k] : [bcx + p.dx * (p.t - k), yS + p.dy * (p.t - k)];
    const vtx = (p, k, z) => { const q = at(p, k); return V.push([q[0], q[1], z]) - 1; };
    const row = (A, k, z) => A.map(p => vtx(p, k, z));
    const strip = (ra, rb, m) => {
      for (let k = 0; k < ra.length - 1; k++) add.push({ v: [ra[k], ra[k + 1], rb[k + 1], rb[k]], m });
    };
    const fan = (A, k, z, m, flag) => {
      const c = V.push([bcx, yS, z]) - 1, r = row(A, k, z);
      for (let i = 0; i < r.length - 1; i++)
        add.push(flag ? { v: [c, r[i], r[i + 1]], m, bhFace: 1 } : { v: [c, r[i], r[i + 1]], m });
    };
    const minT = A => Math.min(...A.map(p => p.t));

    // ---- the sling (tube builds): the open frame, no wall ----
    if (BH.sling) {
      const ySl = yS;
      const half = z => {
        const sg = slice(z);
        const r = ray(sg, bcx, ySl, 1, 0), l = ray(sg, bcx, ySl, -1, 0), d = ray(sg, bcx, ySl, 0, -1);
        return isFinite(r) && isFinite(l) && isFinite(d) ? { w: Math.min(r, l) - INS, d: d - INS } : null;
      };
      let Ds = BH.shelfD / ps, hA = null;
      const hF = half(z0);
      if (!hF) return null;
      while (Ds > 0.08 / ps && !(hA = half(z0 - Ds))) Ds *= 0.7;
      if (!hA) return null;
      const wF = Math.min(0.28 / ps, hF.w - 0.02 / ps), wA = Math.min(wF, hA.w - 0.02 / ps);
      const H = Math.min(0.26 / ps, Math.min(hF.d, hA.d) - 0.03 / ps);
      if (!(wF > 0.10 / ps) || !(wA > 0.08 / ps) || !(H > 0.06 / ps)) return null;
      const zF = z0 - 0.01 / ps, zA = z0 - Ds;
      // the rim (4 corners, 3 segments a side) lofted down to a smaller bottom, the canvas bellying out between
      const rimAt = (s) => {
        const k = 1 - 0.15 * s, sag = 0.02 / ps * Math.sin(Math.PI * s);
        const pts = [], C = [[wF, zF], [wA, zA], [-wA, zA], [-wF, zF]];
        const zc = (zF + zA) / 2;
        for (let c = 0; c < 4; c++) {
          const a = C[c], b = C[(c + 1) % 4];
          for (let j = 0; j < 3; j++) {
            const u = j / 3, x = a[0] + (b[0] - a[0]) * u, z = a[1] + (b[1] - a[1]) * u;
            const lx = x * k, lz = zc + (z - zc) * k, l = Math.hypot(lx, lz - zc) || 1;
            pts.push([bcx + lx + lx / l * sag, ySl - H * s, lz + (lz - zc) / l * sag]);
          }
        }
        return pts.map(p => V.push(p) - 1);
      };
      const rows = [0, 0.35, 0.7, 1].map(rimAt);
      for (let j = 0; j < rows.length - 1; j++)
        for (let i = 0; i < 12; i++)
          add.push({ v: [rows[j][i], rows[j][(i + 1) % 12], rows[j + 1][(i + 1) % 12], rows[j + 1][i]], m: 'baggage' });
      const cB = V.push([bcx, ySl - H - 0.03 / ps, (zF + zA) / 2]) - 1;
      for (let i = 0; i < 12; i++) add.push({ v: [rows[3][(i + 1) % 12], rows[3][i], cB], m: 'baggage' });
      // the U of tube it hangs on: down each side and across the back, on the rim
      const R = 0.010 / ps, yU = ySl + R;
      const tube = (a, b) => {
        const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1;
        const ux = dx / l, uz = dz / l, A2 = [a[0] - ux * R, a[1], a[2] - uz * R], B2 = [b[0] + ux * R, b[1], b[2] + uz * R];
        const ra = [], rb = [];
        for (let k = 0; k < 6; k++) {
          const th = k * Math.PI / 3, cy = Math.cos(th) * R, cs = Math.sin(th) * R;
          ra.push(V.push([A2[0] - uz * cs, A2[1] + cy, A2[2] + ux * cs]) - 1);
          rb.push(V.push([B2[0] - uz * cs, B2[1] + cy, B2[2] + ux * cs]) - 1);
        }
        for (let k = 0; k < 6; k++) add.push({ v: [ra[k], ra[(k + 1) % 6], rb[(k + 1) % 6], rb[k]], m: 'tube' });
      };
      tube([bcx + wF, yU, zF], [bcx + wA, yU, zA]);
      tube([bcx + wA, yU, zA], [bcx - wA, yU, zA]);
      tube([bcx - wA, yU, zA], [bcx - wF, yU, zF]);
      return 'drawn';
    }

    // ---- the wall ----
    let b = Math.max(0, BH.bevel / ps);
    const rebuild = BH.step || b > 0 || BH.twoTone || BH.relief || BH.fast;
    // the skin must carry on behind the face as well as behind the outline (the twin's pod ends 7 cm behind its wall);
    // a step too shallow to stand anything on is no shelf at all
    const carries = z => !!arc(slice(z - 0.01 / ps), bcx, yS, 0, Math.PI);
    let D = BH.step ? BH.shelfD / ps : 0, up1 = null;
    while (D > 0.08 / ps) {
      up1 = carries(z0 - D - b) ? arc(slice(z0 - D), bcx, yS, 0, Math.PI) : null;
      if (up1) break;
      D *= 0.6;
    }
    if (!up1) D = 0;
    while (D === 0 && b > 0.004 / ps && !carries(z0 - b)) b *= 0.6;
    const UP = D > 0 ? up1 : up0;
    b = Math.min(b, minT(UP) - 0.05 / ps, D > 0 ? b : minT(lo0) - 0.05 / ps);
    if (b < 0.004 / ps) b = 0;
    // the ring's lumps stop at the skin: the bevel's inner edge, the relief and the screw line run a smoothed outline (the
    // user 4 Nov on the strip: not the ceiling's path), no further out than the bevel can take
    if (rebuild) {
      const lim = Math.max(0.7 * b, 0.006 / ps), R = 3;
      let Q = UP.map(p => [p.dx * p.t, p.dy * p.t]);
      for (let pass = 0; pass < 2; pass++)
        Q = Q.map((_, i) => {
          const r = Math.min(R, i, NA - i);
          let x = 0, y = 0;
          for (let j = i - r; j <= i + r; j++) { x += Q[j][0]; y += Q[j][1]; }
          return [x / (2 * r + 1), y / (2 * r + 1)];
        });
      UP.forEach((p, i) => {
        const over = Q[i][0] * p.dx + Q[i][1] * p.dy - (p.t + lim), f = over > 0 ? 1 - over / Math.hypot(Q[i][0], Q[i][1]) : 1;
        p.sx = Q[i][0] * f; p.sy = Q[i][1] * f;
      });
    }
    const mU = BH.twoTone ? 'bulkTrim' : 'bulkhead', mL = 'bulkhead';
    const zU = z0 - D;                                          // the upper wall's outline station
    const zFace = rebuild ? zU - b : z0 + 0.0025;               // its face (the plain panel's front sheet)
    if (rebuild) {
      // the recess: lined sides and roof from the wall's outline back to the upper wall's
      if (D > 0) strip(row(up0, 0, z0), row(up1, 0, zU), mU);
      // the upper wall: the chamfer, then the face
      if (b > 0) strip(row(UP, 0, zU), row(UP, b, zU - b), mU);
      fan(UP, b, zU - b, mU, 1);
      // the lower wall: under a shelf it stands at the outline; without one it is bevelled like the upper
      const bL = D > 0 ? 0 : b;
      if (bL > 0) strip(row(lo0, 0, z0), row(lo0, bL, z0 - bL), mL);
      fan(lo0, bL, z0 - bL, mL, 0);
      if (D > 0) {
        // THE SHELF, in the plane y = yS: the lower wall's top edge back to the upper wall's foot, a bull-nose lip
        // standing proud of the lower wall at its front
        const nose = 0.018 / ps, lip = 0.028 / ps;
        const xR0 = bcx + up0[0].t, xL0 = bcx - up0[NA].t;
        const xR1 = bcx + up1[0].t, xL1 = bcx - up1[NA].t;
        const P = (x, y, z) => V.push([x, y, z]) - 1;
        add.push({ v: [P(xL0, yS, z0), P(xR0, yS, z0), P(xR1, yS, zU), P(xL1, yS, zU)], m: mL });
        if (b > 0) add.push({ v: [P(xL1, yS, zU), P(xR1, yS, zU), P(xR1 - b, yS, zU - b), P(xL1 + b, yS, zU - b)], m: mL });
        const e = 0.003 / ps;
        add.push({ v: [P(xL0 + e, yS, z0 + nose), P(xR0 - e, yS, z0 + nose), P(xR0 - e, yS, z0), P(xL0 + e, yS, z0)], m: mL });
        add.push({ v: [P(xR0 - e, yS, z0 + nose), P(xL0 + e, yS, z0 + nose),
                       P(xL0 + e, yS - lip, z0 + nose), P(xR0 - e, yS - lip, z0 + nose)], m: mL });
        add.push({ v: [P(xR0 - e, yS - lip, z0 + nose), P(xL0 + e, yS - lip, z0 + nose),
                       P(xL0 + e, yS - lip, z0), P(xR0 - e, yS - lip, z0)], m: mL });
      }
    }
    // ---- the bas-relief: real low geometry on the faces, proud of them, smooth-shaded (shared vertices) ----
    const reliefH = BH.relief ? BH.reliefH / ps : 0;
    if (BH.relief) {
      const bL = D > 0 ? 0 : b, e = 0.03 / ps;
      const OFF = [-1, -0.55, 0, 0.55, 1], HT = [0, 0.72, 1, 0.72, 0];
      // a bead along a path in a face's plane: a rounded section, its ends running out into the face
      const bead = (path, w, z, m, closed) => {
        let st = [];
        if (closed) st = path.map(p => ({ p, f: 1 }));
        else {
          const a = path[0], c = path[1], L = Math.hypot(c[0] - a[0], c[1] - a[1]), tp = Math.min(w * 1.4, L / 3);
          for (const [s, f] of [[0, 0], [tp * 0.5, 0.7], [tp, 1], [L - tp, 1], [L - tp * 0.5, 0.7], [L, 0]])
            st.push({ p: [a[0] + (c[0] - a[0]) * s / L, a[1] + (c[1] - a[1]) * s / L], f });
        }
        const n = st.length, rows = st.map((q, i) => {
          const pv = st[closed ? (i + n - 1) % n : Math.max(0, i - 1)].p, nx = st[closed ? (i + 1) % n : Math.min(n - 1, i + 1)].p;
          const tx = nx[0] - pv[0], ty = nx[1] - pv[1], l = Math.hypot(tx, ty) || 1, ux = ty / l, uy = -tx / l;
          const wf = q.f > 0 ? 1 : 0.5;
          return OFF.map((o, k) => V.push([q.p[0] + ux * o * w * wf, q.p[1] + uy * o * w * wf, z + HT[k] * reliefH * q.f]) - 1);
        });
        for (let i = 0; i < n - (closed ? 0 : 1); i++) {
          const ra = rows[i], rb = rows[(i + 1) % n];
          for (let k = 0; k < OFF.length - 1; k++) add.push({ v: [ra[k], ra[k + 1], rb[k + 1], rb[k]], m });
        }
      };
      const region = (A, k, z, m, up) => {
        const pts = A.map(p => at(p, k));
        const ext = pts.reduce((v, p) => up ? Math.max(v, p[1]) : Math.min(v, p[1]), yS);
        const y0 = yS + (up ? 0.03 : -0.05) / ps, y1 = up ? ext - Math.max(e, (BH.lampBand || 0) / ps) : ext + e;
        if (up ? y1 - y0 < 0.06 / ps : y0 - y1 < 0.06 / ps) return;
        const cross = (axis, v) => {
          const hit = [];
          for (let i = 0; i < pts.length - 1; i++) {
            const a = pts[i], c = pts[i + 1], da = a[axis] - v, dc = c[axis] - v;
            if (da * dc > 0 || a[axis] === c[axis]) continue;
            hit.push(a[1 - axis] + (c[1 - axis] - a[1 - axis]) * da / (da - dc));
          }
          return hit;
        };
        const spanX = y => { const h = cross(1, y); return h.length ? [Math.min(...h), Math.max(...h)] : null; };
        const yLo = Math.min(y0, y1), yHi = Math.max(y0, y1);
        if (BH.relief === 1) {           // pressed beads: the stiffening swages of a metal bulkhead
          const sx = spanX(up ? y0 : Math.max(y1, y0 - 0.2 / ps));
          if (!sx) return;
          const nB = Math.max(2, Math.round((sx[1] - sx[0] - 2 * e) / (0.11 / ps)));
          for (let i = 0; i <= nB; i++) {
            const x = sx[0] + e + (sx[1] - sx[0] - 2 * e) * i / nB, h = cross(0, x);
            if (!h.length) continue;
            const far = up ? Math.min(y1, Math.max(...h) - e) : Math.max(y1, Math.min(...h) + e);
            if (Math.abs(far - y0) > 0.07 / ps) bead([[x, y0], [x, far]], 0.017 / ps, z, m);
          }
        } else if (BH.relief === 2) {    // rolled upholstery: tuck-and-roll, the rolls touching
          const w = up ? Math.min(0.034 / ps, Math.max(0.02 / ps, (yHi - yLo) / 6)) : 0.034 / ps, nR = Math.floor((yHi - yLo) / (2 * w));
          for (let j = 0; j < nR; j++) {
            const y = (up ? yLo : yHi) + (up ? 1 : -1) * (w + 2 * w * j);
            const sa = spanX(y - w), sb = spanX(y + w);
            if (!sa || !sb) continue;
            const l = Math.max(sa[0], sb[0]) + e * 0.6, r = Math.min(sa[1], sb[1]) - e * 0.6;
            if (r - l > 0.10 / ps) bead([[l, y], [r, y]], w, z, m);
          }
        } else {                         // a framed panel: a raised moulding round the face, one post down its middle
          const fr = [];
          for (const p of pts) {
            const q = [bcx + (p[0] - bcx) * 0.92, Math.max(yLo, Math.min(yHi, yS + (p[1] - yS) * 0.92))];
            if (!fr.length || Math.hypot(q[0] - fr[fr.length - 1][0], q[1] - fr[fr.length - 1][1]) > 0.004 / ps) fr.push(q);
          }
          if (fr.length >= 4) bead(fr, 0.014 / ps, z, m, true);
          bead([[bcx, yLo], [bcx, yHi]], 0.014 / ps, z, m);
        }
      };
      region(UP, b + e * 0.5, zFace, mU, true);
      region(lo0, bL + e * 0.5, z0 - bL, mL, false);
    }
    // ---- the fasteners: a line of pan-head screws or dome rivets round each face, bare metal (the alloy liner's section) ----
    if (BH.fast) {
      const bL = D > 0 ? 0 : b, screw = BH.fast === 1;
      const r = (screw ? 0.0052 : 0.0048) / ps, pr = (screw ? 0.0022 : 0.0024) / ps,   /* NIGHT-PHOTO, the user: "see the rivets a little more": 3.2 -> 4.8 mm */ gap = (screw ? 0.085 : 0.038) / ps, K = 6;
      const head = (x, y, z) => {
        const c = V.push([x, y, z + pr]) - 1, lo = [], hi = [];
        for (let i = 0; i < K; i++) {
          const th = i * 2 * Math.PI / K, cs = Math.cos(th), sn = Math.sin(th);
          lo.push(V.push([x + cs * r, y + sn * r, z]) - 1);
          hi.push(V.push([x + cs * r * 0.62, y + sn * r * 0.62, z + pr * 0.8]) - 1);
        }
        for (let i = 0; i < K; i++) {
          const j = (i + 1) % K;
          add.push({ v: [lo[i], lo[j], hi[j], hi[i]], m: 'toele' }, { v: [c, hi[i], hi[j]], m: 'toele' });
        }
      };
      const line = (A, k, z) => {
        const pts = A.map(p => at(p, k));
        let run = gap * 0.5;
        for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i], c = pts[i + 1], L = Math.hypot(c[0] - a[0], c[1] - a[1]);
          while (run <= L && L > 0) { head(a[0] + (c[0] - a[0]) * run / L, a[1] + (c[1] - a[1]) * run / L, z); run += gap; }
          run -= L;
        }
      };
      const kF = 0.013 / ps;
      line(UP, b + kF, zFace);
      line(lo0, bL + kF, z0 - bL);
    }
    // ---- the cargo net: across the upper wall, or the recess's mouth ----
    if (BH.net) {
      const A = D > 0 ? up0 : UP, kN = (D > 0 ? 0 : b) + 0.02 / ps;
      const zN = D > 0 ? z0 - 0.012 / ps : zFace + 0.012 / ps + reliefH;
      const pt = p => at(p, kN);
      const yArc = Math.max(...A.map(p => yS + p.dy * (p.t - kN)));
      // a low net: bags on the shelf, the lamp clear above it - a recess too shallow for that keeps a low one, under the dome
      const yNt = yS + Math.min(0.30 / ps, 0.6 * (yArc - yS)), yN0 = yS + 0.02 / ps;
      const yN1 = Math.max(Math.min(yNt, yArc - (BH.lampBand || 0) / ps), Math.min(yNt, yN0 + 0.06 / ps));
      // the half-width the arc leaves at a height, on its narrower side
      const hw = y => {
        let w = Infinity;
        for (const side of [[0, NA / 2], [NA, NA / 2]]) {
          const st = side[0] < side[1] ? 1 : -1;
          for (let k = side[0]; k !== side[1]; k += st) {
            const a = pt(A[k]), c = pt(A[k + st]);
            if ((a[1] - y) * (c[1] - y) > 0 || a[1] === c[1]) continue;
            w = Math.min(w, Math.abs(a[0] + (c[0] - a[0]) * (y - a[1]) / (c[1] - a[1]) - bcx));
            break;
          }
        }
        return w;
      };
      let half = 0.46 / ps;
      for (let j = 0; j <= 6; j++) half = Math.min(half, hw(yN0 + (yN1 - yN0) * j / 6) - 0.02 / ps);
      if (half > 0.12 / ps && yN1 - yN0 > 0.05 / ps) {
        const nx = Math.max(4, Math.round(2 * half / (0.07 / ps))), ny = Math.max(2, Math.round((yN1 - yN0) / (0.06 / ps)));
        const wS = 0.005 / ps, bow = 0.02 / ps;
        const zAt = x => zN + bow * Math.sin(Math.PI * (x - bcx + half) / (2 * half));
        const P = (x, y, z) => V.push([x, y, z]) - 1;
        for (let i = 0; i <= nx; i++) {
          const x = bcx - half + 2 * half * i / nx, z = zAt(x);
          add.push({ v: [P(x - wS, yN0 - wS, z), P(x + wS, yN0 - wS, z), P(x + wS, yN1 + wS, z), P(x - wS, yN1 + wS, z)], m: 'baggage' });
        }
        for (let j = 0; j <= ny; j++) {
          const y = yN0 + (yN1 - yN0) * j / ny, dz = 0.002 / ps;
          for (let i = 0; i < nx; i++) {
            const xa = bcx - half + 2 * half * i / nx, xc = bcx - half + 2 * half * (i + 1) / nx;
            add.push({ v: [P(xa, y - wS, zAt(xa) + dz), P(xc, y - wS, zAt(xc) + dz),
                           P(xc, y + wS, zAt(xc) + dz), P(xa, y + wS, zAt(xa) + dz)], m: 'baggage' });
          }
        }
      }
    }
    return rebuild ? 'drawn' : 'plain';
  }

  // ---- aft bulkhead --------------------------------------------------------
  if (I.bulk) (() => {
    // group pillarPassenger faces into bands; the aft-most band is the
    // pilPaxA station (pax mid pillars share the material)
    // BULK-AT (the user 15 Nov, the C172 refit: "an option for bringing the aft bulkhead from the passengers aft pillar
    // to the taper aft pillar, that would be more accurate here"): bulkAt 1 builds the same wall from the TAPER's aft
    // pillar (pilTaperA, the pillarTaper band) - the baggage bay then runs through the taper section. No taper pillar
    // (no taper, a rod's truss): the passengers' aft pillar, as before. Absent / 0: every build as it was, to the bit.
    const atTaper = +I.bulkAt > 0 && F.some(f => f.m === 'pillarTaper' && f.v.length === 4);
    const BMAT = atTaper ? 'pillarTaper' : 'pillarPassenger';
    const idx = [];
    F.forEach((f, i) => {
      if (f.m === BMAT && f.v.length === 4) idx.push(i);
    });
    if (!idx.length) return;
    const byIdx = new Map(idx.map((fi, k) => [fi, k]));
    const parent = idx.map((_, k) => k);
    const find = k => parent[k] === k ? k : (parent[k] = find(parent[k]));
    const eOwn = new Map();
    for (const fi of idx) {
      const f = F[fi];
      for (let e = 0; e < 4; e++) {
        const key = cageEdgeKey(f.v[e], f.v[(e + 1) % 4]);
        if (eOwn.has(key)) parent[find(byIdx.get(fi))] =
          find(byIdx.get(eOwn.get(key)));
        else eOwn.set(key, fi);
      }
    }
    const zones = new Map();
    for (const fi of idx) {
      const r = find(byIdx.get(fi));
      if (!zones.has(r)) zones.set(r, []);
      zones.get(r).push(fi);
    }
    let band = null, bandZ = 1e9;
    for (const fs of zones.values()) {
      let z = 0, n = 0;
      for (const fi of fs) for (const vi of F[fi].v) { z += V[vi][2]; n++; }
      z /= n;
      if (z < bandZ) { bandZ = z; band = fs; }
    }
    // boundary edges of the band -> two cycles; the CABIN side is the one
    // with the larger mean z
    const dir = new Map();
    for (const fi of band)
      for (let e = 0; e < 4; e++) {
        const a = F[fi].v[e], b = F[fi].v[(e + 1) % 4];
        const k = cageEdgeKey(a, b);
        if (dir.has(k)) dir.delete(k); else dir.set(k, [a, b]);
      }
    const nxt = new Map();
    for (const [, [a, b]] of dir) nxt.set(a, b);
    const cycles = [];
    const seen = new Set();
    for (const s0 of nxt.keys()) {
      if (seen.has(s0)) continue;
      const cyc = [s0]; seen.add(s0);
      for (let v = nxt.get(s0); v !== s0 && cyc.length <= nxt.size;
           v = nxt.get(v)) { cyc.push(v); seen.add(v); }
      cycles.push(cyc);
    }
    // (SEAPLANES 23 Nov) A BAND OF MIXED WINDING: on a hull the afterbody's outward walk (cageAftOutward) turns the band's
    // inside-out faces one by one, so its boundary edges no longer run head to tail and the walk above runs off a dead end
    // (an undefined vertex: the Super Petrel's build threw here). Then the same boundary is walked by adjacency, its
    // direction ignored - every band the walk above closes keeps its cycles exactly.
    if (cycles.some(c => c.some(v => !V[v]))) {
      const adj = new Map(), link = (a, b) => (adj.get(a) || adj.set(a, []).get(a)).push(b);
      for (const [, [a, b]] of dir) { link(a, b); link(b, a); }
      cycles.length = 0; const used = new Set();
      for (const s0 of adj.keys()) {
        if (used.has(s0)) continue;
        const cyc = [s0]; used.add(s0);
        for (let prev = s0, v = adj.get(s0)[0]; v != null && v !== s0 && cyc.length <= adj.size; ) {
          cyc.push(v); used.add(v);
          const nx = (adj.get(v) || []).find(w => w !== prev && (!used.has(w) || w === s0));
          prev = v; v = nx;
        }
        cycles.push(cyc);
      }
    }
    if (!cycles.length) return;
    cycles.sort((a, b) =>
      b.reduce((s, v) => s + V[v][2], 0) / b.length -
      a.reduce((s, v) => s + V[v][2], 0) / a.length);
    const ring = cycles[0];
    // FLAT AT THE CABIN-SIDE PLANE (user, 2026-08-18): the outline comes
    // from the cabin-side cycle ONLY — the old mid-pillar midpoint blend
    // paired each vertex with the band's OTHER cycle, which under a
    // sharp aft drop is the ANGLED pilPaxA section, so the panel leaned
    // and shrank with the angle. The coplanar-sliver report that
    // motivated the blend is answered by the fixed AFT SETBACK plus the
    // inset instead: the panel sits just behind the back end of the
    // pillarCabin, toward the tail, flat and vertical regardless of the
    // aft shoulder.
    // WHERE ALONG THE PILLAR (user, 2026-08-31: "the z position of the aft
    // bulkhead should be adjustable within the width of the corresponding
    // pillar"). The panel has always sat a fixed 10 mm behind the cabin-side
    // face of the aft pax pillar; `bulkZ` slides it through that pillar's own
    // thickness, as a FRACTION of it, so the row keeps its meaning when the
    // pillar is made wider or narrower — the idiom `paxPillarW` and
    // `cabPillarW` already use. 0 is the position it has always had.
    //
    // THE BOUND IS THE PILLAR, and it is the right bound rather than a
    // convenient one: outside `[zPaxA, zPaxB]` the panel leaves the never-cut
    // `pillarPassenger` band and lands in a lofted bay, where the cabin-side
    // cycle it is built from does not exist. `room` is the half-pillar less
    // the panel's own thickness (BTH, 5 mm, declared below where it is used)
    // and the 10 mm base setback, so the slider's ends stay INSIDE the band.
    const PW = Math.max(0, (atTaper ? I.taperPillarW : I.paxPillarW) || 0);   // (BULK-AT: the bounding pillar's own width)
    const bz = Math.max(-1, Math.min(1, +I.bulkZ || 0));
    const room = Math.max(0, PW * 0.5 - 0.005 - 0.010);
    const SETB = 0.010 + bz * room;
    // LINER-BACK: without pillars the plate's rim met the lining (cloth 6 mm, ply 14 mm) at 8 mm; the lining is now the
    // skin's back face, so the rim comes to 2.5 mm off the skin (with pillars: inside the posts, as before)
    const INS = I.pillars && cons !== 'tube' ? (I.shellT || 0.035) + 0.008 : 0.0025;
    // AN OPEN BAND (SEAPLANES 21 Nov, the user on the Super Petrel: "the aft bulkhead does not draw properly"): the
    // ladder below needs the band to be a RING round the fuselage (its cabin-side cycle the wall's outline). Over a hull
    // the pillar band is only the arch above the deck - the hull below is skin of its own - and its boundary walk breaks
    // into cycles of the arch's pieces (the Super Petrel at level 2: five of 71 vertices), the "cabin side" one a half
    // arch: the ladder filled a sliver of one side (x 0.03..0.59 m). On a HULL the wall is the fuselage's own section at
    // the band's cabin-side plane instead (the user, 22 Nov: "that's really the aft bulkhead, why need a new row?" - no
    // row: every hull's aft bulkhead): the innermost skin at every angle round its middle, the same inset, the same plate.
    if (bulkSection(band, bz, INS)) return;
    let bcx = 0, bcy = 0;
    for (const v of ring) { bcx += V[v][0]; bcy += V[v][1]; }
    bcx /= ring.length; bcy /= ring.length;
    const bPos = new Map();
    for (const v of ring) {
      const p = V[v];
      const dx = bcx - p[0], dy = bcy - p[1];
      const l = Math.hypot(dx, dy) || 1;
      bPos.set(v, [p[0] + dx/l*INS, p[1] + dy/l*INS, p[2] - SETB]);
    }
    // THE AFT WALL'S ROWS (AFT-BULKHEAD, the user 3 Nov: "focus on the aft bulkhead ... integrated lamps, interesting
    // bevels"; the study origin/claude/aft-bulkhead-look: the face is seen only from forward of the beam, through the
    // rear side glass, and almost all of what shows is the band ABOVE the rear seat backs). `I.bh` exists only when a
    // row is set (G3570): every other build takes the plain panel below, unchanged.
    let bhFlag = 0;
    if (I.bh) {
      const r = bulkWall(I.bh, ring, bPos, bcx, INS, SETB, cycles.length);
      if (r === 'drawn') return;
      if (r === 'plain') bhFlag = 1;     // the plain panel, its front sheet tagged for the wall lamp
    }
    // ladder fill between the two side chains split at top/bottom — the
    // wall gets its OWN vertices at the panel outline positions (exact
    // seam within the component, disjoint from the skin)
    const N = ring.length;
    let iT = 0, iB = 0;
    ring.forEach((v, i) => {
      if (V[v][1] > V[ring[iT]][1]) iT = i;
      if (V[v][1] < V[ring[iB]][1]) iB = i;
    });
    const c1 = [], c2 = [];
    for (let i = iT; ; i = (i + 1) % N) { c1.push(ring[i]); if (i === iB) break; }
    for (let i = iT; ; i = (i - 1 + N) % N) { c2.push(ring[i]); if (i === iB) break; }
    // CLOSED SOLID (user): the panel is extruded to the same 5 mm as
    // the boom webs — front sheet, back sheet, rim wall on the outline
    const BTH = 0.005;
    const nidF = new Map(), nidB = new Map();
    const myAt = (vi, dz, mp) => {
      if (!mp.has(vi)) {
        const p = bPos.get(vi);
        mp.set(vi, V.push([p[0], p[1], p[2] + dz]) - 1);
      }
      return mp.get(vi);
    };
    const myF = vi => myAt(vi, BTH / 2, nidF);
    const myB = vi => myAt(vi, -BTH / 2, nidB);
    const K = Math.max(c1.length, c2.length) - 1;
    for (let k = 0; k < K; k++) {
      const i1a = Math.round(k * (c1.length - 1) / K),
            i1b = Math.round((k + 1) * (c1.length - 1) / K),
            i2a = Math.round(k * (c2.length - 1) / K),
            i2b = Math.round((k + 1) * (c2.length - 1) / K);
      if (i1a === i1b && i2a === i2b) continue;
      add.push({ v: [myF(c1[i1a]), myF(c1[i1b]), myF(c2[i2b]), myF(c2[i2a])],
                 m: 'bulkhead', ...(bhFlag ? { bhFace: 1 } : {}) });
      add.push({ v: [myB(c2[i2a]), myB(c2[i2b]), myB(c1[i1b]), myB(c1[i1a])],
                 m: 'bulkhead' });
    }
    for (let i = 0; i < N; i++) {
      const a = ring[i], b = ring[(i + 1) % N];
      add.push({ v: [myF(a), myF(b), myB(b), myB(a)], m: 'bulkhead' });
    }
  })();

  // ---- I3': pillar bodies = THICKENED REMAINING SKIN -----------------------
  // The pillar bands (window / cabin / passenger — the remaining, never-
  // cut skin) get BODY: an inward-offset LINER copy of their faces plus
  // rim walls along every selection boundary. Where the boundary borders
  // a cut hole, the wall IS the door jamb / window reveal — real depth
  // seen through the openings, and the A-pillar reads structural from
  // inside. Liner idiom (no outer duplicate, no z-fight): the same pass
  // extends to the whole fuselage inner shell later by widening the
  // selection. Attachment faces carry att:1 and their own duplicated
  // seam vertices (disjoint component, coincident seam).
  // the liner idiom, selection-agnostic: inward-offset copy of the
  // selected faces (smooth per-vertex normals from the selection's own
  // faces) + rim walls on every selection-boundary edge. Against a cut
  // hole the wall IS the door jamb / window reveal.
  // baseT (optional): the extrusion STARTS at baseT below the skin
  // instead of at the skin — the composite's second-stage extrusions
  // ("from this surface, extrude further") begin on the shell's face
  // THE SKIN'S OWN BACK FACE (LINER-BACK, the user 9 Nov via Deform: "IRL they are 2 faces of the same object ...
  // could we consider a single surface with direct materials on both sides, hence deleting the possibility of
  // clipping itself" - the black cloth showed through the Cub's lower cabin sides in whole triangles). A liner that
  // only copies the skin's shape (the cloth, the plywood and toele panels, the door panels) is no longer an offset
  // closed solid: each selected skin face is drawn ONCE MORE, the same polygon in the same order (so the same
  // triangulation, the skin's own diagonal), on exact copies of the skin's vertex positions, in the liner's material,
  // flagged `back` (drawn BackSide only); the skin face it lines is flagged `backed` (drawn FrontSide only). Nothing
  // coplanar ever draws from the same side, so nothing can clip or fight. COPIES, not the skin's indices: the editor
  // draws the cage as one indexed geometry, and a shared vertex would hand the liner the skin's surface field (the
  // field is per-material pure, _surf_check) - the cloth would wear the exterior's tapes. No edge thickness at the
  // tears and the door cuts (the user's no). Posts, the composite monocoque and its bands stay solids.
  const BACKED = new Set();
  const linerBack = (sel, matF) => {
    const cp = new Map();
    const cpOf = vi => { if (!cp.has(vi)) cp.set(vi, V.push(V[vi].slice()) - 1); return cp.get(vi); };
    for (const fi of sel) {
      const f = F[fi];
      if (BACKED.has(f)) continue;
      const fb = { v: f.v.map(cpOf), m: matF(f), att: 1, back: 1 };
      if (I.hdl || I.wall) fb.lin = 1;                 // CABIN-INTERIOR: the cabin's visible face (split below)
      add.push(fb);
      BACKED.add(f);
    }
  };
  const liner = (sel, t, matF, baseT) => {
    if (!sel.length) return;
    const vN = new Map();
    const fN = fi => {
      const p = F[fi].v.map(i => V[i]);
      let n;
      if (p.length === 4) {
        const u = [p[2][0]-p[0][0], p[2][1]-p[0][1], p[2][2]-p[0][2]];
        const w = [p[3][0]-p[1][0], p[3][1]-p[1][1], p[3][2]-p[1][2]];
        n = [u[1]*w[2]-u[2]*w[1], u[2]*w[0]-u[0]*w[2], u[0]*w[1]-u[1]*w[0]];
      } else {   // LINER-NGON (proto 17 Nov): a knife's triangle / n-gon - Newell's normal (a quad as always, to the bit)
        n = [0, 0, 0];
        for (let k = 0; k < p.length; k++) { const q = p[k], r = p[(k + 1) % p.length];
          n[0] += (q[1] - r[1]) * (q[2] + r[2]); n[1] += (q[2] - r[2]) * (q[0] + r[0]); n[2] += (q[0] - r[0]) * (q[1] + r[1]); }
      }
      const l = Math.hypot(n[0], n[1], n[2]) || 1;
      return [n[0]/l, n[1]/l, n[2]/l];
    };
    // THE LINER GOES IN (PETREL-SKIN 13 Nov, the user: "I don't want the black part on the Petrel"): a face's normal is its
    // winding's, and a section wound the other way (the Super Petrel's taper, aft of the cabin) pushed its liner OUTWARD -
    // the carbon monocoque's shell stood 2-6 cm outside the skin it lines and hid it (and its livery) behind raw twill. Each
    // face is turned to look away from the fuselage's axis at its own station (x = 0, the selection's mid height there)
    // before the extrusion; a face already looking out - every section wound as the body is - is unchanged, and a face
    // whose normal is mostly fore-aft (a cap) or that sits on the axis keeps its winding's.
    const stY = new Map(), stK = z => Math.round(z * 10);
    for (const fi of sel) for (const vi of F[fi].v) {
      const p = V[vi], k = stK(p[2]), r = stY.get(k) || [1e9, -1e9];
      stY.set(k, [Math.min(r[0], p[1]), Math.max(r[1], p[1])]);
    }
    const outward = (fi, n) => {
      const p = F[fi].v.map(i => V[i]), c = [0, 1, 2].map(a => p.reduce((q, r) => q + r[a], 0) / p.length);
      const r = stY.get(stK(c[2])); if (!r) return n;
      const rx = c[0], ry = c[1] - (r[0] + r[1]) / 2;
      if (Math.hypot(rx, ry) < 0.05 || Math.hypot(n[0], n[1]) < 0.3) return n;
      return (n[0] * rx + n[1] * ry) < 0 ? [-n[0], -n[1], -n[2]] : n;
    };
    for (const fi of sel) {
      const n = outward(fi, fN(fi));
      for (const vi of F[fi].v) {
        const s = vN.get(vi) || [0, 0, 0];
        vN.set(vi, [s[0]+n[0], s[1]+n[1], s[2]+n[2]]);
      }
    }
    const inner = new Map(), outer = new Map();
    const innerOf = vi => {
      if (!inner.has(vi)) {
        const n = vN.get(vi);
        const l = Math.hypot(n[0], n[1], n[2]) || 1;
        inner.set(vi, V.push([V[vi][0] - n[0]/l*t, V[vi][1] - n[1]/l*t,
                              V[vi][2] - n[2]/l*t]) - 1);
      }
      return inner.get(vi);
    };
    // CLOSED SOLIDS (G26.4, user): the outer face used to BE the
    // fuselage skin — an open shell that could not stand without it.
    // The outer sheet is now emitted too, inset EVER SO SLIGHTLY
    // (LIN_EPS) below the skin (or below baseT for the composite's
    // second-stage extrusions, whose base plane is the shell's own
    // inner face) so nothing is ever coplanar with what it lines.
    const LIN_EPS = 0.0015;
    const outerOf = vi => {
      if (!outer.has(vi)) {
        const d = (baseT || 0) + LIN_EPS;
        const n = vN.get(vi);
        const l = Math.hypot(n[0], n[1], n[2]) || 1;
        outer.set(vi, V.push([V[vi][0] - n[0]/l*d,
                              V[vi][1] - n[1]/l*d,
                              V[vi][2] - n[2]/l*d]) - 1);
      }
      return outer.get(vi);
    };
    const eCount = new Map();
    for (const fi of sel) {
      const f = F[fi];
      for (let e = 0; e < f.v.length; e++) {
        const k = cageEdgeKey(f.v[e], f.v[(e + 1) % f.v.length]);
        eCount.set(k, (eCount.get(k) || 0) + 1);
      }
    }
    for (const fi of sel) {
      const f = F[fi];
      const fIn = { v: f.v.slice().reverse().map(innerOf), m: matF(F[fi]), att: 1 };
      if (I.hdl || I.wall) fIn.lin = 1;                // CABIN-INTERIOR: the cabin's visible face (split below)
      add.push(fIn);
      // the OUTER sheet closes the solid (skin winding — outward)
      add.push({ v: f.v.map(outerOf), m: matF(F[fi]), att: 1 });
      for (let e = 0; e < f.v.length; e++) {
        const a = f.v[e], b = f.v[(e + 1) % f.v.length];
        if (eCount.get(cageEdgeKey(a, b)) !== 1) continue;
        add.push({ v: [outerOf(b), outerOf(a), innerOf(a), innerOf(b)],
                   m: matF(F[fi]), att: 1 });
      }
    }
  };
  // the FRONT pillar is a pillar in ALL constructions (user ruling);
  // capFace excluded — the pusher rear disc shares its material.
  // pillarTaper (G26): the taper section's aft gate — hoops, thick
  // posts and punched frames like every other pillar.
  const PM = new Set(['pillarWindow', 'pillarCabin', 'pillarPassenger',
                      'pillarFront', 'pillarTaper']);
  // ---- carbon: the COMPOSITE MONOCOQUE (user redesign) ---------------------
  // 1) the WHOLE skin extrudes into ONE continuous inner shell — the
  //    body IS the structure; 2) FROM THAT SURFACE the pillar bands
  //    extrude further inward (baseT starts them on the shell face);
  //    3) waist and bottom reinforcement bands — the waistband and
  //    lower-corner material strips, running along the plywood's
  //    support beam lines — extrude the same way. One piece, one
  //    material; doors included (they ride their parts and keep their
  //    seals: a composite door seals in rubber), glass excluded.
  if (I.pillars) (() => {
    const t0c = I.shellT || 0.035;
    // the monocoque shell depth takes skinT too (its doublers keep
    // shellT and start on the shell face wherever it sits)
    const t1 = I.skinT > 0 ? I.skinT : t0c * 0.35;
    const GLM2 = new Set(['windshield', 'pilotWindow', 'pasengerWindow', 'drawnPane',
                          'skyWindows']);
    const shell = [], pil = [], bands = [];
    F.forEach((f, i) => {
      // LINER-NGON (proto 17 Nov, the Virus; the user: "a really rough cut along existing low poly geometry rather than a
      // clean perfect cut"): the shell took quads only, so round a drawn window - the knife's triangles and n-gons - it
      // stopped at the last whole quad: a stepped hole with the skin's bare back in it. The shell takes them now (the
      // pillar and band doublers stay on quads)
      const ng = f.v.length !== 4;
      if (f.v.length < 3 || (f.m === 'joint' || f.m === 'doorSeal') || f.paneEdge || f.capFace) return;
      if (GLM2.has(f.m) || f.m === 'boomTube' || f.m === 'reveal') return;
      const [cy, cz] = cenOf(f);
      if (consAt(cy, cz) !== 'carbon') return;
      shell.push(i);
      if (ng) return;
      if (PM.has(f.m)) pil.push(i);
      else if (f.m === 'waistband' || f.m === 'floorLoop') bands.push(i);
    });
    if (!shell.length) return;
    liner(shell, t1, () => 'composite');
    liner(pil, t1 + t0c * 0.9, () => 'composite', t1);
    liner(bands, t1 + t0c * 0.55, () => 'composite', t1);
    // DOOR OUTLINE (user): the door's perimeter ring extrudes further
    // from the shell — the molded edge doubler of a composite door.
    // Per door PER SIDE (left/right share a doorKey): the outer
    // boundary = edges owned once across ALL the door's faces (glass
    // included, so the pane border stays internal); the ring = the
    // non-glass faces touching that boundary. Rides the cut part.
    const byDoor = new Map();
    F.forEach((f, i) => {
      if (f.v.length !== 4 || !f.doorKey || (f.m === 'joint' || f.m === 'doorSeal')) return;
      const [cy, cz] = cenOf(f);
      if (consAt(cy, cz) !== 'carbon') return;
      const k = f.doorKey + ':' + (V[f.v[0]][0] >= 0 ? 'P' : 'M');
      if (!byDoor.has(k)) byDoor.set(k, []);
      byDoor.get(k).push(i);
    });
    for (const fis of byDoor.values()) {
      const eCnt2 = new Map();
      for (const fi of fis)
        for (let e = 0; e < 4; e++) {
          const key = cageEdgeKey(F[fi].v[e], F[fi].v[(e + 1) % 4]);
          eCnt2.set(key, (eCnt2.get(key) || 0) + 1);
        }
      const perim = [];
      for (const fi of fis) {
        if (GLM2.has(F[fi].m)) continue;
        for (let e = 0; e < 4; e++)
          if (eCnt2.get(cageEdgeKey(F[fi].v[e],
                                    F[fi].v[(e + 1) % 4])) === 1) {
            perim.push(fi);
            break;
          }
      }
      liner(perim, t1 + t0c * 0.55, () => 'composite', t1);
    }
  })();

  // ---- wood: the plywood BATHTUB, v2 (user rework) -------------------------
  // TWO SEPARATE EXTRUSIONS at different thicknesses, never joined
  // (user ruling: IRL the posts are thick sections, the body panels
  // thin sheets — separate extrusions will do):
  // - THIN SHEETS (0.4 x shellT): everything below the waist PLUS the
  //   whole waistband band (by MATERIAL — it follows the windshield
  //   base lift), aft bulkhead .. windshield base, minus doors/cut
  //   parts. The sheet runs CONTINUOUS THROUGH the pillar bands (their
  //   sub-band faces are included) so no holes hide behind the posts
  //   and no interior rim walls fight them.
  // - THICK POSTS (1.6 x shellT): the pillar bands, full ring, their
  //   own liner — they PROTRUDE past the sheets, reading as the spruce
  //   sections the sheets are glued to. Material 'woodFrame'.
  if (I.pillars) (() => {
    const yW = S.waistY + 1e-3;
    const yB = S.bandY + 1e-3;
    const t0 = I.shellT || 0.035;
    const GLM = new Set(['windshield', 'pilotWindow', 'pasengerWindow', 'drawnPane',
                         'skyWindows']);
    // METAL sections build like wood (user: based on the wooden
    // version) — same layout — with sheet-metal realizations for skin,
    // frames and stringers
    const woodLike = c => c === 'wood' || c === 'metal';
    const wMat = c => c === 'metal' ? 'aluminium' : 'woodFrame';
    // L-ANGLE (user asked what real metal members are — bent/extruded
    // thin profiles: angles, Z and hat sections; never tubes or solid
    // squares, and NEVER lightening-holed like the first stringer
    // blades were): two thin legs meeting at the anchor line, opening
    // TOWARD the given axis point, flat-shaded like the beams. This is
    // THE metal linear member, propagated everywhere.
    const prismSec = (A, B, sec, mat) => {
      const dn = nrm3([B[0]-A[0], B[1]-A[1], B[2]-A[2]]);
      let sd = [dn[2], 0, -dn[0]];
      const sl = Math.hypot(sd[0], sd[1], sd[2]);
      sd = sl < 1e-6 ? [1, 0, 0] : [sd[0]/sl, sd[1]/sl, sd[2]/sl];
      const uv = nrm3([dn[1]*sd[2]-dn[2]*sd[1], dn[2]*sd[0]-dn[0]*sd[2],
                       dn[0]*sd[1]-dn[1]*sd[0]]);
      const cor = sec.map(([s, u]) =>
        [sd[0]*s + uv[0]*u, sd[1]*s + uv[1]*u, sd[2]*s + uv[2]*u]);
      const ca = cor.map(c2 => [A[0]+c2[0], A[1]+c2[1], A[2]+c2[2]]);
      const cb = cor.map(c2 => [B[0]+c2[0], B[1]+c2[1], B[2]+c2[2]]);
      const q2 = (p0, p1, p2, p3) => add.push({
        v: [V.push(p0.slice()) - 1, V.push(p1.slice()) - 1,
            V.push(p2.slice()) - 1, V.push(p3.slice()) - 1], m: mat });
      for (let k = 0; k < 4; k++) {
        const k2 = (k + 1) % 4;
        q2(ca[k], cb[k], cb[k2], ca[k2]);
      }
      q2(ca[3], ca[2], ca[1], ca[0]);
      q2(cb[0], cb[1], cb[2], cb[3]);
    };
    const metalAngle = (A, B, w, axisPt) => {
      memb(A, B, w / 2, 'angle');
      if (typeof globalThis !== 'undefined' && globalThis.CAGE_DBG)
        globalThis.CAGE_DBG.push({ k: 'metalAngle', A: A.slice(),
          B: B.slice(), w, at: (new Error().stack.split('\n')[2] || '').trim() });
      const dn = nrm3([B[0]-A[0], B[1]-A[1], B[2]-A[2]]);
      let sd = [dn[2], 0, -dn[0]];
      const sl = Math.hypot(sd[0], sd[1], sd[2]);
      sd = sl < 1e-6 ? [1, 0, 0] : [sd[0]/sl, sd[1]/sl, sd[2]/sl];
      const uv = nrm3([dn[1]*sd[2]-dn[2]*sd[1], dn[2]*sd[0]-dn[0]*sd[2],
                       dn[0]*sd[1]-dn[1]*sd[0]]);
      const mid = [(A[0]+B[0])/2, (A[1]+B[1])/2];
      const ax = [axisPt[0] - mid[0], axisPt[1] - mid[1]];
      const sS = Math.sign(ax[0]*sd[0] + ax[1]*sd[1]) || 1;
      const sU = Math.sign(ax[0]*uv[0] + ax[1]*uv[1]) || 1;
      const T = 0.005;
      prismSec(A, B, [[0, 0], [sS*w, 0], [sS*w, sU*T], [0, sU*T]],
               'aluminium');
      prismSec(A, B, [[0, 0], [sS*T, 0], [sS*T, sU*w], [0, sU*w]],
               'aluminium');
    };
    // THE WHOLE SKIN IS PLYWOOD (user simplification: the bathtub was
    // getting complex — a wooden fuselage's skin is simply thin
    // plywood sheet bent to shape, everywhere, like the tube's cloth
    // but structural). One continuous sheet lining, running through
    // the posts; the structure (posts, beams, webs) stays as built.
    const selPan = [], selPil = [], selPanM = [];
    F.forEach((f, i) => {
      // WS-084 (EDITOR-WINS 8, the user 30 Nov, the Cessna's back windows: "the coarse cut of the interior by the drawn
      // windows remains ... Let's fix that once for good"): every SHEET lining takes the knife's triangles and n-gons
      // (LINER-NGON gave them to the composite shell only, 17 Nov - the Virus got clean, the metal, wood and cloth
      // linings still stopped at the last whole quad round a drawn window: a stepped hole with the skin's bare back in
      // it). linerBack copies any polygon; the wooden posts (liner, a solid) stay on quads, as the composite's doublers
      if (!lineable(f) || f.cutPart || f.paneEdge || (f.m === 'joint' || f.m === 'doorSeal') || f.capFace
          || f.m === 'boomTube')            // the rod lines nothing
        return;
      const [cy, cz] = cenOf(f);
      const c = consAt(cy, cz);
      if (!woodLike(c)) return;
      if (PM.has(f.m)) {
        // wood gets thick posts; metal pillar frames are slim punched
        // webs built in the bands loop — the toele runs behind them
        if (c === 'wood') { if (f.v.length === 4) selPil.push(i); selPan.push(i); }
        else selPanM.push(i);
        return;
      }
      if (f.door || GLM.has(f.m)) return;
      (c === 'wood' ? selPan : selPanM).push(i);
    });
    // SKIN THICKNESS (user, anti-clipping): I.skinT overrides every
    // sheet lining's depth — a deeper lining cannot graze the skin on
    // tight curvature. Pillars/posts/frames stay on shellT.
    const tSk = I.skinT > 0 ? I.skinT : 0;
    linerBack(selPan, () => 'plywood');             // LINER-BACK (was liner(selPan, tSk || t0 * 0.4, ...))
    liner(selPil, t0 * 1.6, () => 'woodFrame');
    // the TOELE (user): the metal skin's interior is metal too — thin
    // sheet, same continuous-lining idiom. Own material name so the
    // viewer can fade interior SKIN apart from metal STRUCTURE
    // (aluminium = frames/stringers/angles).
    linerBack(selPanM, () => 'toele');              // LINER-BACK (was liner(selPanM, tSk || 0.008, ...))
    // the DOOR PANEL is plywood like the tub (user): inner liner +
    // edge walls over the door's own faces, glass excluded (the pane
    // keeps its seal and its view). Rides the exploded part.
    const selDoor = [], selDoorM = [];
    F.forEach((f, i) => {
      if (!f.doorKey || !lineable(f) || GLM.has(f.m)) return;   // (WS-084: a pane drawn on a door: its knife polygons too)
      const [cy, cz] = cenOf(f);
      const c = consAt(cy, cz);
      if (c === 'wood') selDoor.push(i);
      else if (c === 'metal') selDoorM.push(i);
    });
    linerBack(selDoor, () => 'plywood');            // LINER-BACK
    linerBack(selDoorM, () => 'toele');
    // WOODEN BEAMS — TRUE SQUARE prisms (user ruling, second ask: the
    // chamfered octagon still read "rounded" at every level). Every
    // face carries its OWN four vertices, so the smooth-normal pass
    // has nothing to blend across and each face shades FLAT — a crisp
    // square profile at any subsurf level, no chamfer, no weld.
    const tS = t0 * 0.4;
    const nrm3 = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1;
      return [v[0]/l, v[1]/l, v[2]/l]; };
    const beam = (A, B, w, h, mat) => {
      memb(A, B, Math.max(w, h) / 2, 'beam');
      const dn = nrm3([B[0]-A[0], B[1]-A[1], B[2]-A[2]]);
      let sd = [dn[2], 0, -dn[0]];
      const sl = Math.hypot(sd[0], sd[1], sd[2]);
      sd = sl < 1e-6 ? [1, 0, 0] : [sd[0]/sl, sd[1]/sl, sd[2]/sl];
      const uv = nrm3([dn[1]*sd[2]-dn[2]*sd[1], dn[2]*sd[0]-dn[0]*sd[2],
                       dn[0]*sd[1]-dn[1]*sd[0]]);
      const cor = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([pw, ph]) =>
        [sd[0]*pw*w/2 + uv[0]*ph*h/2, sd[1]*pw*w/2 + uv[1]*ph*h/2,
         sd[2]*pw*w/2 + uv[2]*ph*h/2]);
      const ca = cor.map(c => [A[0]+c[0], A[1]+c[1], A[2]+c[2]]);
      const cb = cor.map(c => [B[0]+c[0], B[1]+c[1], B[2]+c[2]]);
      const quad = (p0, p1, p2, p3) => add.push({
        v: [V.push(p0.slice()) - 1, V.push(p1.slice()) - 1,
            V.push(p2.slice()) - 1, V.push(p3.slice()) - 1],
        m: mat || 'woodFrame' });
      for (let k = 0; k < 4; k++) {
        const k2 = (k + 1) % 4;
        quad(ca[k], cb[k], cb[k2], ca[k2]);
      }
      quad(ca[3], ca[2], ca[1], ca[0]);
      quad(cb[0], cb[1], cb[2], cb[3]);
    };
    // PUNCHED WEB (user: real planes punch their structures full of
    // holes): a thin single sheet between an outer and an inner rail,
    // split into three radial bands — the middle band skips every
    // other segment, so the web reads stamped with lightening holes
    // wz (optional): WIDTH along z — the web becomes a thin box (two
    // sheets + rail and hole walls) instead of a paper-thin single
    // sheet (user correction on the pillar frames)
    // fz (optional): I-BEAM MODE (user) — the un-punched edge bands
    // ("the lips around the adjourning") extrude to a couple of
    // centimetres as FLANGES while the punched middle stays a thin
    // web: a stamped I-profile instead of the raw extrusion
    const punched = (O, H, closed, mat, wz, fz) => {
      const n = Math.min(O.length, H.length);
      if (n < 2) return;
      const NQ = closed ? n : n - 1;
      // A FORMER IS STRUCTURE (2026-09-05). This is metal construction's
      // whole frame — the ajoure hoops and the longeron runs — and it was
      // absent from the published set, so a metal aeroplane offered a fitting
      // nothing at all to root on. The line published is `O`, the flange
      // edge lying AGAINST THE COVERING, which is where a bracket bolts; the
      // radius is the section's own half-thickness across the frame, with a
      // floor for the flat-sheet case that has none.
      const rF = Math.max(0.004, Math.max(wz || 0, fz || 0) / 2);
      for (let i = 0; i < NQ; i++) memb(O[i], O[(i + 1) % n], rF, 'former');
      const lp3 = (a, b, t) => [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t,
                                a[2]+(b[2]-a[2])*t];
      const q = (p0, p1, p2, p3) => add.push({
        v: [V.push(p0.slice()) - 1, V.push(p1.slice()) - 1,
            V.push(p2.slice()) - 1, V.push(p3.slice()) - 1], m: mat });
      const hz = (wz || 0) / 2;
      const hf = (fz || 0) / 2;
      const zo = w => p => [p[0], p[1], p[2] + w];
      const Fz = p => [p[0], p[1], p[2] + hz];
      const Bz = p => [p[0], p[1], p[2] - hz];
      // a quad band as a box of half-width h2, with walls on its two
      // long edges
      const band = (P0, P1, P2, P3, h2) => {
        const F1 = zo(h2), B1 = zo(-h2);
        q(F1(P0), F1(P1), F1(P2), F1(P3));
        q(B1(P3), B1(P2), B1(P1), B1(P0));
        q(B1(P0), B1(P1), F1(P1), F1(P0));
        q(F1(P3), F1(P2), B1(P2), B1(P3));
      };
      for (let i = 0; i < NQ; i++) {
        const j = (i + 1) % n;
        const a25 = lp3(O[i], H[i], 0.28), b25 = lp3(O[j], H[j], 0.28);
        const a75 = lp3(O[i], H[i], 0.72), b75 = lp3(O[j], H[j], 0.72);
        const hole = i % 2 === 1;
        if (!hz && !hf) {
          q(O[i], O[j], b25, a25);
          q(a75, b75, H[j], H[i]);
          if (!hole) q(a25, b25, b75, a75);
          continue;
        }
        if (hf) {
          // I-BEAM: flanges on the edge bands, thin punched web — with
          // FLAT MARGINS beside the holes (user: the lip does not
          // start straight from the ajoure; a plain strip comes first).
          // Final proportions (user): the LIP band cut to a third
          // (0.10 of the depth), the flat zones kept at their exact
          // absolute width (0.14), and the HOLES enlarged to absorb
          // the freed depth (0.24..0.76).
          const aL = lp3(O[i], H[i], 0.10), bL = lp3(O[j], H[j], 0.10);
          const aU = lp3(O[i], H[i], 0.90), bU = lp3(O[j], H[j], 0.90);
          const a40 = lp3(O[i], H[i], 0.24), b40 = lp3(O[j], H[j], 0.24);
          const a60 = lp3(O[i], H[i], 0.76), b60 = lp3(O[j], H[j], 0.76);
          band(O[i], O[j], bL, aL, hf);
          band(aU, bU, H[j], H[i], hf);
          q(Fz(aL), Fz(bL), Fz(b40), Fz(a40));
          q(Bz(a40), Bz(b40), Bz(bL), Bz(aL));
          q(Fz(a60), Fz(b60), Fz(bU), Fz(aU));
          q(Bz(aU), Bz(bU), Bz(b60), Bz(a60));
          if (!hole) {
            q(Fz(a40), Fz(b40), Fz(b60), Fz(a60));
            q(Bz(a60), Bz(b60), Bz(b40), Bz(a40));
          } else {
            q(Fz(b40), Fz(b60), Bz(b60), Bz(b40));
            q(Bz(a40), Bz(a60), Fz(a60), Fz(a40));
          }
          continue;
        }
        q(Fz(O[i]), Fz(O[j]), Fz(b25), Fz(a25));
        q(Bz(a25), Bz(b25), Bz(O[j]), Bz(O[i]));
        q(Fz(a75), Fz(b75), Fz(H[j]), Fz(H[i]));
        q(Bz(H[i]), Bz(H[j]), Bz(b75), Bz(a75));
        if (!hole) {
          q(Fz(a25), Fz(b25), Fz(b75), Fz(a75));
          q(Bz(a75), Bz(b75), Bz(b25), Bz(a25));
        } else {
          q(Fz(a25), Fz(b25), Bz(b25), Bz(a25));
          q(Bz(a75), Bz(b75), Fz(b75), Fz(a75));
          q(Fz(b25), Fz(b75), Bz(b75), Bz(b25));
          q(Bz(a25), Bz(a75), Fz(a75), Fz(a25));
        }
        q(Bz(O[i]), Bz(O[j]), Fz(O[j]), Fz(O[i]));
        q(Fz(H[i]), Fz(H[j]), Bz(H[j]), Bz(H[i]));
      }
    };
    // ONE SKELETON, TWO REALIZATIONS (user): the plywood layout is the
    // procedural base for the tube construction. Every structural
    // member below goes through member(), which emits a square spruce
    // beam OR a round steel tube depending on the section's technique
    // — same key nodes, different material. Tube radius maps from the
    // wood width (w/3) so the visual weight stays comparable.
    // sized down a tad (user: the tubing poked the skin here and there)
    const TUBE_R = 0.010, TUBE_RP = 0.018;
    // WHAT A TUBE HAS TO CLEAR, ONCE (2026-09-10, the user: "there is still
    // poking through of the tube frame through the fuselage ... you can add
    // 5 mm further space to this particular type of build"). Every hoop,
    // pillar mid-ring and boom longeron below is inset by the big tube's
    // radius PLUS this, so the member's own outer surface stands that far
    // inside the covering. It was 5 mm and 5 mm is not enough on a skin the
    // shader then displaces by a tape and a sag: it is the one number to
    // argue with rather than three copies of a literal, and the wooden boom's
    // own inset is NOT this — a former is glued to the ply's inner face and
    // reads its thickness (see plyT below).
    const TUBE_CLR = 0.010;
    const tubeSeg = (A, B, r) => {
      memb(A, B, r, 'tube');
      if (typeof globalThis !== 'undefined' && globalThis.CAGE_DBG)
        globalThis.CAGE_DBG.push({ k: 'tubeSeg', A: A.slice(),
          B: B.slice(), r, at: (new Error().stack.split('\n')[2] || '').trim() });
      const dv = [B[0]-A[0], B[1]-A[1], B[2]-A[2]];
      const dl = Math.hypot(dv[0], dv[1], dv[2]) || 1;
      const d = [dv[0]/dl, dv[1]/dl, dv[2]/dl];
      let u = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
      const du = u[0]*d[0] + u[1]*d[1] + u[2]*d[2];
      const ul = Math.hypot(u[0]-du*d[0], u[1]-du*d[1], u[2]-du*d[2]) || 1;
      u = [(u[0]-du*d[0])/ul, (u[1]-du*d[1])/ul, (u[2]-du*d[2])/ul];
      const w2 = [d[1]*u[2]-d[2]*u[1], d[2]*u[0]-d[0]*u[2],
                  d[0]*u[1]-d[1]*u[0]];
      const ra = [], rb = [];
      for (let k = 0; k < 6; k++) {
        const a = k * Math.PI / 3;
        const ox = (Math.cos(a)*u[0] + Math.sin(a)*w2[0]) * r;
        const oy = (Math.cos(a)*u[1] + Math.sin(a)*w2[1]) * r;
        const oz = (Math.cos(a)*u[2] + Math.sin(a)*w2[2]) * r;
        ra.push(V.push([A[0]+ox, A[1]+oy, A[2]+oz]) - 1);
        rb.push(V.push([B[0]+ox, B[1]+oy, B[2]+oz]) - 1);
      }
      for (let k = 0; k < 6; k++) {
        const k2 = (k + 1) % 6;
        add.push({ v: [ra[k], rb[k], rb[k2], ra[k2]], m: 'tube' });
      }
    };
    const member = (A, B, w) => {
      const c = consAt((A[1]+B[1])/2, (A[2]+B[2])/2);
      if (c === 'wood') beam(A, B, w, w);
      else if (c === 'metal')
        metalAngle(A, B, w * 0.75, [0, (A[1] + B[1]) / 2 - 0.2]);
      else if (c === 'tube') tubeSeg(A, B, Math.max(0.008, w / 3));
    };
    // BENT TUBES ARE ONE CONTINUOUS SWEEP (user: the per-segment hexes
    // read as capped sections — the shading broke at every joint).
    // tubePath sweeps a welded 8-sided tube along a polyline with a
    // parallel-transported frame: rings are SHARED between segments,
    // so the smooth normals run the whole bend; open ends get quad-fan
    // caps. tubeRuns splits a path into maximal 'tube'-section runs
    // (mixed construction maps drop exactly the arcs that changed).
    const tubePath = (pts, r, closed) => {
      const N = pts.length;
      if (N < 2) return;
      // A BENT TUBE IS STILL A TUBE, one leg of the polyline at a time. This
      // is the boom's own longerons and chines, the pillar hoops and the taper
      // rings — drawn as ONE sweep for the shading (the rings are shared so
      // the smooth normals run the whole bend) and published as the segments
      // they are, because "root on the nearest member" is a question about
      // straight pieces.
      for (let i = 0; i < (closed ? N : N - 1); i++)
        memb(pts[i], pts[(i + 1) % N], r, 'tube');
      if (typeof globalThis !== 'undefined' && globalThis.CAGE_DBG)
        globalThis.CAGE_DBG.push({ k: 'tubePath', A: pts[0].slice(),
          B: pts[N - 1].slice(), n: N, closed: !!closed,
          at: (new Error().stack.split('\n')[2] || '').trim() });
      const SS = 8;
      const tanAt = i => {
        const p = pts[i > 0 ? i - 1 : (closed ? N - 1 : 0)];
        const q = pts[i < N - 1 ? i + 1 : (closed ? 0 : N - 1)];
        return nrm3([q[0]-p[0], q[1]-p[1], q[2]-p[2]]);
      };
      const t0 = tanAt(0);
      let b = Math.abs(t0[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
      const rings = [];
      for (let i = 0; i < N; i++) {
        const t = tanAt(i);
        const d = b[0]*t[0] + b[1]*t[1] + b[2]*t[2];
        b = nrm3([b[0]-d*t[0], b[1]-d*t[1], b[2]-d*t[2]]);
        const n2 = [t[1]*b[2]-t[2]*b[1], t[2]*b[0]-t[0]*b[2],
                    t[0]*b[1]-t[1]*b[0]];
        const ring = [];
        for (let k = 0; k < SS; k++) {
          const a = k * 2 * Math.PI / SS;
          ring.push(V.push([
            pts[i][0] + (Math.cos(a)*b[0] + Math.sin(a)*n2[0]) * r,
            pts[i][1] + (Math.cos(a)*b[1] + Math.sin(a)*n2[1]) * r,
            pts[i][2] + (Math.cos(a)*b[2] + Math.sin(a)*n2[2]) * r]) - 1);
        }
        rings.push(ring);
      }
      const NQ = closed ? N : N - 1;
      for (let i = 0; i < NQ; i++) {
        const ra = rings[i], rb = rings[(i + 1) % N];
        for (let k = 0; k < SS; k++) {
          const k2 = (k + 1) % SS;
          add.push({ v: [ra[k], rb[k], rb[k2], ra[k2]], m: 'tube' });
        }
      }
      if (!closed) {
        for (const [ring, rev] of [[rings[0], 0], [rings[N - 1], 1]]) {
          const q = rev ? ring.slice().reverse() : ring;
          add.push({ v: [q[0], q[1], q[2], q[3]], m: 'tube' });
          add.push({ v: [q[0], q[3], q[4], q[5]], m: 'tube' });
          add.push({ v: [q[0], q[5], q[6], q[7]], m: 'tube' });
        }
      }
    };
    const tubeRuns = (pts, r, closed) => {
      const N = pts.length;
      if (N < 2) return;
      const nSeg = closed ? N : N - 1;
      const ok = [];
      for (let i = 0; i < nSeg; i++) {
        const A = pts[i], B = pts[(i + 1) % N];
        ok.push(consAt((A[1]+B[1])/2, (A[2]+B[2])/2) === 'tube');
      }
      if (closed && ok.every(x => x)) { tubePath(pts, r, true); return; }
      let run = [];
      const flush = () => {
        if (run.length >= 2) tubePath(run, r, false);
        run = [];
      };
      for (let i = 0; i < nSeg; i++) {
        if (ok[i]) {
          if (!run.length) run.push(pts[i]);
          run.push(pts[(i + 1) % N]);
        } else flush();
      }
      flush();
    };
    // WAIST REINFORCEMENTS (user): a spruce rail along the waistline of
    // every bay WITHOUT a defined door — a defined door owns its rail
    // (the door chantier, not pre-empted here).
    // ALL beams share one SQUARE section (user ruling)
    const D = (S.config && S.config.doors) || {};
    const wW = 0.04, wH = 0.04;
    // rails record their endpoints — key nodes for the bay diagonals
    const waistRails = [];
    const waistBeam = (a, b) => {
      if (!a || !b) return;
      const A = a.lv.waist, B = b.lv.waist;
      // wood/metal only: the tube waist longerons are continuous and
      // mid-pillar anchored, emitted in the band-pairs loop
      const cwb = consAt(A.y, (A.z + B.z) / 2);
      if (!woodLike(cwb)) return;
      for (const sx of [1, -1]) {
        // +0.01: the rail grazed the skin above/below the waist bulge
        // (user report) — one extra centimetre inboard clears it
        // 0.02: one more centimetre toward the centreline (user: the
        // rails still grazed the hull between stations)
        const PA = [sx*(A.x - tS - wW/2 - 0.02), A.y, A.z];
        const PB = [sx*(B.x - tS - wW/2 - 0.02), B.y, B.z];
        if (cwb === 'metal') {
          // bubble: no straight L-angle through the rounded canopy
          // region — the rails shot clear of the hull (user); the open
          // cockpit sill carries the canopy rail instead, skip
          if (S.config && S.config.canopy
              && S.config.canopy.mode === 'bubble'
              && (a.name === 'pilCabB' || a.name === 'ring')) continue;
          // metal rails reach the pillar MIDDLES (user): half a band
          // width past each bay-bounding ring — and they are L-angles
          const bw = (S.pillarW > 0 ? S.pillarW : S.cabinPillarW) / 2;
          if (A.z <= B.z) { PA[2] -= bw; PB[2] += bw; }
          else { PA[2] += bw; PB[2] -= bw; }
          metalAngle(PA, PB, 0.03, [0, A.y]);
        } else {
          // bubble (user: the beams got tortured): the seam ROUNDS in
          // the canopy region, so a straight chord pokes the skin —
          // sweep the rail along the DISPLAYED seam chain in plan
          // (x follows the rounded rail, y stays on the waistline)
          const CNb = S.config && S.config.canopy
            && S.config.canopy.mode === 'bubble';
          let run = null;
          if (CNb && m.seamS) {
            const zLo = Math.min(A.z, B.z) - 1e-6,
                  zHi = Math.max(A.z, B.z) + 1e-6;
            const pts3 = [];
            for (const [va, vb] of m.seamS)
              for (const vi of [va, vb]) {
                const p = V[vi];
                if (sx * p[0] > 0 && p[2] > zLo && p[2] < zHi) pts3.push(p);
              }
            if (pts3.length > 2) {
              const uniq = [...new Map(pts3.map(p =>
                [p[2].toFixed(5), p])).values()].sort((p, q) => p[2] - q[2]);
              run = uniq.map(p =>
                [sx * (Math.abs(p[0]) - tS - wW / 2 - 0.02), A.y, p[2]]);
            }
          }
          if (run && run.length > 2)
            for (let i2 = 0; i2 + 1 < run.length; i2++)
              beam(run[i2], run[i2 + 1], wW, wW, wMat(cwb));
          else beam(PA, PB, wW, wW, wMat(cwb));
        }
        waistRails.push({ sx, zA: Math.min(A.z, B.z),
                          zB: Math.max(A.z, B.z),
                          fwdEnd: B.z >= A.z ? PB : PA });
      }
    };
    if (!D.pax) {
      const n = S.pax.count;
      for (let i = 0; i < n; i++)
        waistBeam(rgn0('pilPaxB' + (i || '')),
                  i < n - 1 ? rgn0('pilPaxM' + i) : rgn0('pilCabA'));
    }
    if (!D.pilot) {
      waistBeam(rgn0('pilCabB'), rgn0('ring'));
      waistBeam(rgn0('ring'), rgn0('wsAft') || rgn0('wsFront'));
    }
    // CHINE LONGERONS v2 (user corrections): pieces run BETWEEN the
    // posts only — endpoints are the bottom corners of the pillar
    // bands read off the DISPLAYED (subsurf) mesh, so the beams move
    // with the level and never poke the limit skin the way the cage
    // coordinates did (the v1 "not well placed"); the posts hide the
    // ends, so the ugly segment junctions are gone; the run sits much
    // further inboard.
    const bands = (() => {
      const idx = [];
      F.forEach((f, i) => {
        if (PM.has(f.m) && f.v.length === 4 && !f.cutPart && !f.capFace)
          idx.push(i);
      });
      const byI = new Map(idx.map((fi, k) => [fi, k]));
      const par = idx.map((_, k) => k);
      const find = k => par[k] === k ? k : (par[k] = find(par[k]));
      const own = new Map();
      for (const fi of idx) {
        const f = F[fi];
        for (let e = 0; e < 4; e++) {
          const key = cageEdgeKey(f.v[e], f.v[(e + 1) % 4]);
          if (own.has(key))
            par[find(byI.get(fi))] = find(byI.get(own.get(key)));
          else own.set(key, fi);
        }
      }
      const g = new Map();
      for (const fi of idx) {
        const r = find(byI.get(fi));
        if (!g.has(r)) g.set(r, []);
        g.get(r).push(fi);
      }
      return [...g.values()];
    })();
    const bandEnds = [];
    for (const fis of bands) {
      const dir = new Map();
      for (const fi of fis)
        for (let e = 0; e < 4; e++) {
          const a = F[fi].v[e], b = F[fi].v[(e + 1) % 4];
          const k = cageEdgeKey(a, b);
          if (dir.has(k)) dir.delete(k); else dir.set(k, [a, b]);
        }
      const nxt = new Map();
      for (const [, [a, b]] of dir) nxt.set(a, b);
      const cycles = [];
      const seen2 = new Set();
      for (const s0 of nxt.keys()) {
        if (seen2.has(s0)) continue;
        const cyc = [s0]; seen2.add(s0);
        let v = nxt.get(s0);
        for (; v !== s0 && v !== undefined && cyc.length <= nxt.size; v = nxt.get(v)) { cyc.push(v); seen2.add(v); }
        if (v === s0) cycles.push(cyc);     // (an open chain - an edge whose next is missing - is no loop: skipped, not thrown on)
      }
      if (cycles.length < 2) continue;
      cycles.sort((a, b) =>
        a.reduce((s, v) => s + V[v][2], 0) / a.length -
        b.reduce((s, v) => s + V[v][2], 0) / b.length);
      const corner = (cyc, sx) => {
        let best = null, bv = -1e9;
        for (const v of cyc) {
          const s = sx * V[v][0] - V[v][1];
          if (s > bv) { bv = s; best = v; }
        }
        return V[best];
      };
      const aftC = cycles[0], fwdC = cycles[cycles.length - 1];
      // smooth per-vertex normals from the band's own faces — the same
      // normals the post liner extrudes along, so "centred in the
      // extrusion" is exact by construction
      const vN2 = new Map();
      for (const fi of fis) {
        const p = F[fi].v.map(i2 => V[i2]);
        const u = [p[2][0]-p[0][0], p[2][1]-p[0][1], p[2][2]-p[0][2]];
        const w2 = [p[3][0]-p[1][0], p[3][1]-p[1][1], p[3][2]-p[1][2]];
        const n = [u[1]*w2[2]-u[2]*w2[1], u[2]*w2[0]-u[0]*w2[2],
                   u[0]*w2[1]-u[1]*w2[0]];
        for (const vi of F[fi].v) {
          const s = vN2.get(vi) || [0, 0, 0];
          vN2.set(vi, [s[0]+n[0], s[1]+n[1], s[2]+n[2]]);
        }
      }
      const cornerN = (cyc, sx) => {
        let best = null, bv = -1e9;
        for (const v of cyc) {
          const s = sx * V[v][0] - V[v][1];
          if (s > bv) { bv = s; best = v; }
        }
        return { id: best, n: vN2.get(best) || [0, 0, 0] };
      };
      // more anchors off the same sampled cycles (user): TWO ceiling
      // rails at the MIDDLE OF THE CEILING LOOP per side (user
      // correction: a single crown beam only suits bubbles/canopies —
      // the loop midpoint also lands right on square box roofs), and
      // two FLOOR points at +/- a third of the chine span — the
      // seat/load rails divide the belly in three. Targets come from
      // the resolved ring levels (they carry the round-top state), the
      // PICKED points are subsurf vertices.
      let zs = 0, ys = 0, zn = 0, nfr = 0, nwn = 0;
      for (const fi of fis) {
        if (F[fi].m === 'pillarFront') nfr++;
        if (F[fi].m === 'pillarWindow') nwn++;
        for (const vi of F[fi].v) { zs += V[vi][2]; ys += V[vi][1]; zn++; }
      }
      const zmv = zs / zn;
      const cyv = ys / zn;
      let rB = null, rD = 1e9;
      for (const r of R0.rings) {
        if (!r.lv.ceil || !r.lv.roof) continue;
        const d = Math.abs(r.lv.waist.z - zmv);
        if (d < rD) { rD = d; rB = r; }
      }
      const ctx = rB ? (rB.lv.ceil.x + rB.lv.roof.x) / 2 : 0;
      const cty = rB ? (rB.lv.ceil.y + rB.lv.roof.y) / 2 : 1e9;
      const nearN = (cyc, tx, ty) => {
        let best = null, bv = 1e9;
        for (const v of cyc) {
          const s = (V[v][0]-tx)*(V[v][0]-tx) + (V[v][1]-ty)*(V[v][1]-ty);
          if (s < bv) { bv = s; best = v; }
        }
        return { id: best, n: vN2.get(best) || [0, 0, 0] };
      };
      const floorN = (cyc, xt) => {
        let y0 = 1e9, y1 = -1e9;
        for (const v of cyc) {
          y0 = Math.min(y0, V[v][1]); y1 = Math.max(y1, V[v][1]);
        }
        const yMid = y0 + 0.5 * (y1 - y0);
        let best = null, bv = 1e9;
        for (const v of cyc) {
          if (V[v][1] > yMid) continue;
          const s = Math.abs(V[v][0] - xt);
          if (s < bv) { bv = s; best = v; }
        }
        return { id: best, n: vN2.get(best) || [0, 0, 0] };
      };
      // the MAIN LONGERON node: the point nearest the TOP OF THE
      // WAISTLINE per side (user, annotated drawing). bandY is one of
      // the template's global constants, so the chained nodes form a
      // dead-straight line in side view — the widest-point pick it
      // replaces wandered vertically as the sections changed shape.
      // target = the MIDDLE of the waistband (user: it sat mid-line in
      // the cabin but on the top edge in the boom — always middle now)
      const yWmid = (S.waistY + S.bandY) / 2;
      const bandN = (cyc, sx) => {
        let best = null, bv = 1e9;
        for (const v of cyc) {
          if (sx * V[v][0] <= 0) continue;
          const s = Math.abs(V[v][1] - yWmid);
          if (s < bv) { bv = s; best = v; }
        }
        return best == null ? null
          : { id: best, n: vN2.get(best) || [0, 0, 0] };
      };
      const mkEnds = cyc => {
        const Pc = cornerN(cyc, 1), Mc = cornerN(cyc, -1);
        const xc = Math.abs(V[Pc.id][0]);
        return { P: Pc, M: Mc,
                 tL: nearN(cyc, -ctx, cty), tR: nearN(cyc, ctx, cty),
                 fL: floorN(cyc, -xc / 3), fR: floorN(cyc, xc / 3),
                 wP: bandN(cyc, 1), wM: bandN(cyc, -1) };
      };
      // MID-PILLAR ANCHORS (user, tube feedback): tubes start and end
      // at the MIDDLE of the pillars — the aft/fwd cycle anchors
      // midpointed and pulled inside along the averaged band normal to
      // the hoop line — so members intersect the pillar hoops. Wood
      // keeps the band-edge anchors (beams end at the post faces).
      const eA = mkEnds(aftC), eF2 = mkEnds(fwdC);
      const HIN2 = TUBE_RP + TUBE_CLR;
      const midOf = k2 => {
        const A2 = eA[k2], B2 = eF2[k2];
        if (!A2 || A2.id == null || !B2 || B2.id == null) return null;
        const n = nrm3([A2.n[0]+B2.n[0], A2.n[1]+B2.n[1],
                        A2.n[2]+B2.n[2]]);
        return [(V[A2.id][0]+V[B2.id][0])/2 - n[0]*HIN2,
                (V[A2.id][1]+V[B2.id][1])/2 - n[1]*HIN2,
                (V[A2.id][2]+V[B2.id][2])/2 - n[2]*HIN2];
      };
      const mid = {};
      for (const k2 of ['P', 'M', 'tL', 'tR', 'fL', 'fR', 'wP', 'wM'])
        mid[k2] = midOf(k2);
      bandEnds.push({
        zm: zmv,
        cy: cyv,
        isFront: nfr > fis.length / 2,
        isWin: nwn > fis.length / 2,
        aft: eA,
        fwd: eF2,
        mid,
      });
      // SECTION-PLANE INSET (user, 2026-08-18): frame rings inset
      // RADIALLY IN THE TRANSVERSE PLANE (toward the section centroid,
      // z untouched) — the boom-station idiom — NEVER along the band's
      // surface normals: at a sharp aft shoulder the transition band's
      // faces are slanted, their normals carry a z component, and the
      // hoop/frame leaned with them (the frame poked through the
      // bulkhead at the keel, user screenshot). For straight bands the
      // two directions coincide, so nothing else moves.
      const secIn = (p, d) => {
        const dx = p[0], dy = p[1] - cyv;
        const l = Math.hypot(dx, dy) || 1;
        return [p[0] - dx / l * d, p[1] - dy / l * d, p[2]];
      };
      // TUBE PILLAR HOOPS (user: the main pillars become tubes, with a
      // larger section): a bent tube swept along the band's MID-RING —
      // each aft-cycle vertex midpointed with its nearest fwd partner
      // (the bulkhead's placement idiom) and pulled inside the skin
      // in the section plane. Per-segment section gate,
      // so a mixed map drops exactly the hoop arcs that changed.
      (() => {
        const HIN = TUBE_RP + TUBE_CLR;
        const ringP = [];
        for (const v of aftC) {
          let bp = v, bd = 1e9;
          for (const o2 of fwdC) {
            const d = (V[o2][0]-V[v][0])**2 + (V[o2][1]-V[v][1])**2
                    + (V[o2][2]-V[v][2])**2;
            if (d < bd) { bd = d; bp = o2; }
          }
          ringP.push(secIn([(V[v][0]+V[bp][0])/2, (V[v][1]+V[bp][1])/2,
                            (V[v][2]+V[bp][2])/2], HIN));
        }
        tubeRuns(ringP, TUBE_RP, true);
      })();
      // METAL PILLAR FRAME (user): SLIM along the long axis — one
      // stamped web at mid-band instead of a thick post — but AS DEEP
      // as the wooden posts, and PUNCHED with lightening holes. Outer
      // rail just under the toele, inner rail at the wood-post depth,
      // inset in the section plane.
      (() => {
        const ringO = [], ringI = [];
        const DEEP = (I.shellT || 0.035) * 1.6;
        for (const v of aftC) {
          let bp = v, bd = 1e9;
          for (const o2 of fwdC) {
            const d = (V[o2][0]-V[v][0])**2 + (V[o2][1]-V[v][1])**2
                    + (V[o2][2]-V[v][2])**2;
            if (d < bd) { bd = d; bp = o2; }
          }
          const mx = [(V[v][0]+V[bp][0])/2, (V[v][1]+V[bp][1])/2,
                      (V[v][2]+V[bp][2])/2];
          ringO.push(secIn(mx, 0.0025));   // LINER-BACK: just under the skin (the toele is its back face; was 0.009 under an 8 mm toele)
          ringI.push(secIn(mx, DEEP));
        }
        // a FULLY metal ring closes (user: the frames gapped at the
        // crown — the ring was emitted as an open run, so the closing
        // segment never existed); mixed maps still split into runs
        const allOk = ringO.every(p => consAt(p[1], p[2]) === 'metal');
        if (allOk) {
          punched(ringO, ringI, true, 'aluminium', 0.006, 0.014);
        } else {
          const runO = [], runI = [];
          for (let k = 0; k <= ringO.length; k++) {
            const kk = k % ringO.length;
            const A = ringO[kk];
            const ok = k < ringO.length &&
              consAt(A[1], A[2]) === 'metal';
            if (ok) { runO.push(ringO[kk]); runI.push(ringI[kk]); }
            else {
              if (runO.length > 1)
                punched(runO, runI, false, 'aluminium', 0.006, 0.014);
              runO.length = 0; runI.length = 0;
            }
          }
        }
      })();
    }
    bandEnds.sort((a, b) => a.zm - b.zm);
    // ONE CENTIMETRE FURTHER IN, TOWARD THE AXIS (user: rails and
    // chines grazed or pierced the hull between stations — a straight
    // member chords a curved surface): every longitudinal member
    // anchor pulls 0.01 toward the local section axis (x -> 0, y ->
    // the station's centroid height), in EVERY construction; the ends
    // still land inside the pillar thickness.
    const inCtr = (p, cyv) => {
      const dx = -p[0], dy = cyv - p[1];
      const l = Math.hypot(dx, dy) || 1;
      return [p[0] + dx/l*0.01, p[1] + dy/l*0.01, p[2]];
    };
    // SQUARE section (user), CENTRED IN THE POST EXTRUSION (user): the
    // endpoint sits midway between the subsurf skin corner and its
    // extruded liner counterpart — corner - n * tPil/2 — so the beam
    // emerges from the post's own thickness at both ends.
    const cB = 0.04;
    const tPil = t0 * 1.6;
    const cenP = c => {
      const n = nrm3(c.n);
      return [V[c.id][0] - n[0]*tPil/2, V[c.id][1] - n[1]*tPil/2,
              V[c.id][2] - n[2]*tPil/2];
    };
    // slice the DISPLAYED skin at z (the boom-station idiom, shared):
    // quads only, seals/caps out; CUT PARTS count at their AS-BUILT
    // place (minus the recorded explode offset) so an exploded door
    // still closes its section.
    const sliceAt = zk => {
      const pmap = new Map();
      for (const f of F) {
        if (f.v.length !== 4 || (f.m === 'joint' || f.m === 'doorSeal') || f.paneEdge || f.capFace) continue;
        const o = f.cutPart && f.cutOff ? f.cutOff : null;
        const P4 = f.v.map(vi => o
          ? [V[vi][0] - o[0], V[vi][1] - o[1], V[vi][2] - o[2]] : V[vi]);
        for (let e = 0; e < 4; e++) {
          const a = P4[e], b = P4[(e + 1) % 4];
          const za = a[2] - zk, zb = b[2] - zk;
          if (Math.abs(za) < 1e-9) pmap.set('v' + f.v[e], [a[0], a[1], zk]);
          if (za * zb >= 0) continue;
          const key = 'e' + cageEdgeKey(f.v[e], f.v[(e + 1) % 4]);
          if (pmap.has(key)) continue;
          const t = za / (za - zb);
          pmap.set(key, [a[0] + (b[0] - a[0]) * t,
                         a[1] + (b[1] - a[1]) * t, zk]);
        }
      }
      const pts = [...pmap.values()];
      if (pts.length < 8) return null;
      let cx = 0, cy = 0;
      for (const p of pts) { cx += p[0] / pts.length;
                             cy += p[1] / pts.length; }
      return { pts, cx, cy };
    };
    // belly-corner nodes sliced from the displayed mesh between two
    // stations (bubble: the window band is deleted, so the chine needs
    // on-skin support across the cockpit span instead of one chord).
    // `d` = inboard pull; a 4 cm spruce beam needs its CENTRE deeper
    // than the standard 1 cm or its flank pokes the skin (pod belly).
    const chineSamples = (zA, zB, sx, d) => {
      const dd = d || 0.01;
      const out = [];
      const z0 = Math.min(zA, zB), z1 = Math.max(zA, zB);
      const n = Math.max(0, Math.round((z1 - z0) / 0.45) - 1);
      for (let k = 1; k <= n; k++) {
        const sec = sliceAt(z0 + (z1 - z0) * k / (n + 1));
        if (!sec) continue;
        let best = null, bv = -1e9;
        for (const p of sec.pts) {
          const s = sx * p[0] - p[1];
          if (sx * p[0] > 0 && s > bv) { bv = s; best = p; }
        }
        if (best) {
          const dx = -best[0], dy = sec.cy - best[1];
          const l = Math.hypot(dx, dy) || 1;
          out.push([best[0] + dx / l * dd, best[1] + dy / l * dd,
                    best[2]]);
        }
      }
      return out;
    };
    // land an extrapolated stringer head ON the displayed hull. The
    // straight continuation keeps its height (the aft-shoulder rule),
    // but its raw x follows the boom's widening trend and can miss the
    // hull sideways (measured 8 cm proud on the jodel defaults) — a
    // head OUTSIDE the sliced section snaps to the nearest section
    // point, inset radially; heads already inside (the no-shoulder
    // identity) return null and stay untouched.
    const landSec = (p, inset) => {
      const sec = sliceAt(p[2]);
      if (!sec) return null;
      let best = null, bv = 1e9;
      for (const q of sec.pts) {
        if (p[0] !== 0 && q[0] * p[0] < 0) continue;
        const d2 = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2;
        if (d2 < bv) { bv = d2; best = q; }
      }
      if (!best) return null;
      const rH = Math.hypot(p[0] - sec.cx, p[1] - sec.cy);
      const rB = Math.hypot(best[0] - sec.cx, best[1] - sec.cy);
      if (rH <= rB - inset) return null;
      const dx = sec.cx - best[0], dy = sec.cy - best[1];
      const l = Math.hypot(dx, dy) || 1;
      return [best[0] + dx / l * inset, best[1] + dy / l * inset, p[2]];
    };
    for (let i = 0; i + 1 < bandEnds.length; i++) {
      // bubble (user: "the aluminium option screws up with the front
      // tubes"): the window-pillar band is DELETED, so the pair from
      // the cabin band to the NOSE band would span the whole cockpit
      // in one straight chord — the L-angles shot out of the curved
      // belly. The WAIST-level rails stay out (an open cockpit carries
      // no flank stringers through the opening IRL) but the BELLY
      // chine is real structure: it reattaches to the nose's bottom
      // corners SWEPT along the displayed hull, its nodes sliced
      // post-subsurf (user ruling). Tube chines live in the chn
      // machinery below and get the same samples there. On the POD
      // every bay flanks the open cockpit, so every pair takes this
      // branch (S5).
      if (S.config && S.config.canopy
          && S.config.canopy.mode === 'bubble'
          && (bandEnds[i + 1].isFront
              || (S.config && S.config.mirror))) {
        const ba2 = bandEnds[i], bb2 = bandEnds[i + 1];
        for (const k2 of ['P', 'M']) {
          const At = ba2.mid[k2], Bt = bb2.mid[k2];
          if (!At || !Bt) continue;
          const c = consAt((At[1] + Bt[1]) / 2, (At[2] + Bt[2]) / 2);
          if (!woodLike(c)) continue;
          const A0 = ba2.fwd[k2], B0 = bb2.aft[k2];
          const wA = c === 'metal' ? inCtr(At, ba2.cy)
            : A0 && A0.id != null ? inCtr(cenP(A0), ba2.cy) : null;
          const wB = c === 'metal' ? inCtr(Bt, bb2.cy)
            : B0 && B0.id != null ? inCtr(cenP(B0), bb2.cy) : null;
          if (!wA || !wB) continue;
          const sx = k2 === 'P' ? 1 : -1;
          const run = [wA, ...chineSamples(ba2.zm, bb2.zm, sx,
            c === 'metal' ? 0.01 : 0.01 + cB / 2), wB];
          for (let s2 = 0; s2 + 1 < run.length; s2++) {
            if (c === 'metal')
              metalAngle(run[s2], run[s2 + 1], 0.03,
                         [0, (ba2.cy + bb2.cy) / 2]);
            else beam(run[s2], run[s2 + 1], cB, cB);
          }
        }
        continue;
      }
      const a = bandEnds[i].fwd, b = bandEnds[i + 1].aft;
      const midA = bandEnds[i].mid, midB = bandEnds[i + 1].mid;
      const ba = bandEnds[i], bb = bandEnds[i + 1];
      // chine pairs run every bay including the cowl; the CEILING and
      // FLOOR rails (user) are cabin furniture and stop before the
      // cowl bay. The REALIZATION picks the anchors: wood beams end at
      // the post faces (band-edge cycles), tubes at the pillar MIDDLES
      // so they intersect the hoops (user correction).
      const kinds = ['P', 'M'];
      if (!bandEnds[i + 1].isFront) kinds.push('tL', 'tR', 'fL', 'fR');
      for (const k2 of kinds) {
        const At = midA[k2], Bt = midB[k2];
        if (!At || !Bt) continue;
        const c = consAt((At[1] + Bt[1]) / 2, (At[2] + Bt[2]) / 2);
        if (woodLike(c)) {
          if (c === 'metal') {
            // metal members are L-ANGLES, run to the pillar MIDDLES
            metalAngle(inCtr(At, ba.cy), inCtr(Bt, bb.cy), 0.03,
                       [0, (ba.cy + bb.cy) / 2]);
          } else {
            const A0 = a[k2], B0 = b[k2];
            if (A0 && A0.id != null && B0 && B0.id != null)
              beam(inCtr(cenP(A0), ba.cy), inCtr(cenP(B0), bb.cy),
                   cB, cB);
          }
        } else if (c === 'tube') {
          // the chine line is swept CONTINUOUSLY with the boom chains
          // below — per-pair segments only for the cabin rails
          if (k2 !== 'P' && k2 !== 'M')
            tubeSeg(inCtr(At, ba.cy), inCtr(Bt, bb.cy),
                    Math.max(0.008, cB / 3));
        }
      }
      // PAX-BAY DIAGONAL (user): ties the waist rail's NOSE-side end
      // to the chine's TAIL-side end, per side — same key-node
      // principles: both ends are the existing beams' own end centres,
      // and the brace is slightly thinner (0.032 < 0.04) so its ends
      // live inside them. Pax bays only (the pilot bay's brace belongs
      // to its door), and only where the waist rail exists.
      if (!bandEnds[i + 1].isFront) {
        // a bay WITH a defined door owns its bracing (user): the bay
        // diagonal exists only in doorless bays, in both realizations
        const D2 = (S.config && S.config.doors) || {};
        const bayDoor = bandEnds[i + 1].isWin ? D2.pilot : D2.pax;
        for (const sx of [1, -1]) {
          const cKey = sx > 0 ? 'P' : 'M', wKey = sx > 0 ? 'wP' : 'wM';
          const cMid = midA[cKey], wMid = midB[wKey];
          if (!bayDoor && cMid && wMid && consAt((cMid[1] + wMid[1]) / 2,
              (cMid[2] + wMid[2]) / 2) === 'tube') {
            tubeSeg(wMid, cMid, TUBE_R * 0.9);
            continue;
          }
          if (bandEnds[i + 1].isWin || bayDoor) continue;
          const chineEnd = cenP(sx > 0 ? a.P : a.M);
          const rail = waistRails.filter(r => r.sx === sx &&
              r.zB > bandEnds[i].zm && r.zA < bandEnds[i + 1].zm)
            .sort((r1, r2) =>
              Math.abs(r1.zB - bandEnds[i + 1].zm) -
              Math.abs(r2.zB - bandEnds[i + 1].zm))[0];
          if (!rail || !chineEnd) continue;
          const cpd = consAt((rail.fwdEnd[1] + chineEnd[1]) / 2,
                             (rail.fwdEnd[2] + chineEnd[2]) / 2);
          if (woodLike(cpd)) {
            // metal: the chine anchor is the mid-pillar node too
            const cEnd = inCtr(cpd === 'metal' && midA[cKey]
              ? midA[cKey] : chineEnd, ba.cy);
            if (cpd === 'metal')
              metalAngle(rail.fwdEnd, cEnd, 0.026,
                         [0, (rail.fwdEnd[1] + cEnd[1]) / 2]);
            else beam(rail.fwdEnd, cEnd, 0.032, 0.032);
          }
        }
      }
    }
    // DOOR STRUCTURE (user: in wood the door is INTEGRAL structure —
    // no rubber seal; cageRims suppresses its tube). Along each
    // recorded door outline: a wooden FRAME extruded INWARD so the
    // exterior stays aerodynamic (rail verts shared along the loop —
    // smooth lengthwise, flat across the section), a WAIST BAR like
    // the bay rails, and one DIAGONAL brace. The outline travels with
    // the cut part, so the frame rides the exploded door too.
    if (m.outlines) {
      const dvN = new Map(), vOff = new Map();
      for (const f of F) {
        if (!f.doorKey || f.v.length !== 4) continue;
        const p = f.v.map(i2 => V[i2]);
        const u = [p[2][0]-p[0][0], p[2][1]-p[0][1], p[2][2]-p[0][2]];
        const w2 = [p[3][0]-p[1][0], p[3][1]-p[1][1], p[3][2]-p[1][2]];
        const n = [u[1]*w2[2]-u[2]*w2[1], u[2]*w2[0]-u[0]*w2[2],
                   u[0]*w2[1]-u[1]*w2[0]];
        for (const vi of f.v) {
          const s = dvN.get(vi) || [0, 0, 0];
          dvN.set(vi, [s[0]+n[0], s[1]+n[1], s[2]+n[2]]);
          if (f.cutOff) vOff.set(vi, f.cutOff);
        }
      }
      const FW = 0.05, FD = 0.028, FE = 0.003, BAR = 0.022;
      for (const o of m.outlines) {
        if (o.kind !== 'door') continue;
        const pts2 = o.pts, NN = pts2.length;
        if (NN < 8) continue;
        let cx3 = 0, cy3 = 0, cz3 = 0;
        for (const p of pts2) {
          cx3 += p[0]/NN; cy3 += p[1]/NN; cz3 += p[2]/NN;
        }
        const cD = consAt(cy3, cz3);
        if (!woodLike(cD) && cD !== 'tube') continue;
        // per-point outward normal; synthesized sill points (id -1)
        // borrow the nearest tagged neighbour's
        const nrms = pts2.map((p, i) => {
          const id = o.ids[i];
          const n = id >= 0 ? dvN.get(id) : null;
          return n ? nrm3(n) : null;
        });
        for (let i = 0; i < NN; i++) {
          if (nrms[i]) continue;
          for (let d2 = 1; d2 < NN; d2++) {
            const a2 = nrms[(i + d2) % NN], b2 = nrms[(i - d2 + NN) % NN];
            if (a2 || b2) { nrms[i] = a2 || b2; break; }
          }
          if (!nrms[i]) nrms[i] = [cx3 >= 0 ? 1 : -1, 0, 0];
        }
        if (cD === 'tube') {
          // THE TUBE DOOR (user): its own continuous tube outline that
          // FITS INSIDE the door — inset toward the door centre AND
          // pulled toward the centreline, so it cannot intersect the
          // fuselage — plus the waist bar and the X, all anchored ON
          // that outline. The seal is dropped (cageRims). Slim gauge:
          // the thick lines are the airframe's, not the door's.
          const TIN = 0.024, TDEP = 0.022;
          const ring3 = [];
          for (let i = 0; i < NN; i++) {
            const p = pts2[i], n = nrms[i];
            let iw = [cx3 - p[0], cy3 - p[1], cz3 - p[2]];
            const dnn = iw[0]*n[0] + iw[1]*n[1] + iw[2]*n[2];
            iw = nrm3([iw[0]-dnn*n[0], iw[1]-dnn*n[1], iw[2]-dnn*n[2]]);
            ring3.push([p[0] + iw[0]*TIN - n[0]*TDEP,
                        p[1] + iw[1]*TIN - n[1]*TDEP,
                        p[2] + iw[2]*TIN - n[2]*TDEP]);
          }
          tubePath(ring3, TUBE_R, true);
          let off2 = [0, 0, 0];
          for (const id of o.ids)
            if (id >= 0 && vOff.has(id)) { off2 = vOff.get(id); break; }
          const yWd2 = S.waistY + off2[1];
          let bF2 = -1, bA2 = -1, dF3 = 1e9, dA3 = 1e9;
          pts2.forEach((p, i) => {
            const dy = Math.abs(p[1] - yWd2);
            if (p[2] >= cz3) { if (dy < dF3) { dF3 = dy; bF2 = i; } }
            else if (dy < dA3) { dA3 = dy; bA2 = i; }
          });
          // straight bars chord the concave panel — 15 mm deeper than
          // the outline tube (same measured sagitta as the wood/metal
          // bars)
          const barP = i2 => {
            const r2 = ring3[i2], n = nrms[i2];
            return [r2[0] - n[0]*0.015, r2[1] - n[1]*0.015,
                    r2[2] - n[2]*0.015];
          };
          if (bF2 >= 0 && bA2 >= 0) {
            tubeSeg(barP(bF2), barP(bA2), TUBE_R);
            let z0b = 1e9, y0b = 1e9, z1b = -1e9, y1b = -1e9;
            for (const p of pts2) {
              z0b = Math.min(z0b, p[2]); y0b = Math.min(y0b, p[1]);
              z1b = Math.max(z1b, p[2]); y1b = Math.max(y1b, p[1]);
            }
            let iBB2 = 0, bd4 = 1e9;
            pts2.forEach((p, i) => {
              const s = (p[2]-z0b)*(p[2]-z0b) + (p[1]-y0b)*(p[1]-y0b);
              if (s < bd4) { bd4 = s; iBB2 = i; }
            });
            tubeSeg(barP(bF2), barP(iBB2), TUBE_R * 0.9);
            const yLim2 = y0b + 0.25 * (y1b - y0b);
            let iBF2 = -1, bz2 = -1e9;
            pts2.forEach((p, i) => {
              if (p[1] > yLim2) return;
              if (p[2] > bz2) { bz2 = p[2]; iBF2 = i; }
            });
            if (iBF2 >= 0) tubeSeg(barP(bA2), barP(iBF2), TUBE_R * 0.9);
          }
          continue;
        }
        // four rails: outline / toward-centre pair, at FE and FE + FD
        // below the surface
        const rails = [[], [], [], []];
        for (let i = 0; i < NN; i++) {
          const p = pts2[i], n = nrms[i];
          let iw = [cx3 - p[0], cy3 - p[1], cz3 - p[2]];
          const dnn = iw[0]*n[0] + iw[1]*n[1] + iw[2]*n[2];
          iw = nrm3([iw[0]-dnn*n[0], iw[1]-dnn*n[1], iw[2]-dnn*n[2]]);
          const at = (wq, dq) => V.push([
            p[0] + iw[0]*wq - n[0]*dq,
            p[1] + iw[1]*wq - n[1]*dq,
            p[2] + iw[2]*wq - n[2]*dq]) - 1;
          rails[0].push(at(0, FE));
          rails[1].push(at(FW, FE));
          rails[2].push(at(FW, FE + FD));
          rails[3].push(at(0, FE + FD));
        }
        for (let i = 0; i < NN; i++) {
          const j = (i + 1) % NN;
          for (const [ra, rb] of [[0, 1], [1, 2], [2, 3], [3, 0]])
            add.push({ v: [rails[ra][i], rails[ra][j],
                           rails[rb][j], rails[rb][i]], m: wMat(cD) });
        }
        // vertex -> part translation (recorded by cageCut): anchors
        // defined against fuselage lines must follow the EXPLODED part
        let off = [0, 0, 0];
        for (const id of o.ids)
          if (id >= 0 && vOff.has(id)) { off = vOff.get(id); break; }
        const yWd = S.waistY + off[1];
        // KEY-NODE ANCHORING (user, annotated screenshot): every bar
        // end sits at the FRAME'S OWN SECTION CENTRE — the outline
        // point pushed HALF THE FRAME WIDTH toward the door centre
        // (the middle of the outer and inner rim) and HALF THE FRAME
        // DEPTH under the skin (the middle of its thickness) — the
        // same formula the frame rails use, so the anchor is exact by
        // construction. Bars are slightly THINNER than the frame
        // (0.022 < FD < FW): their ends live strictly inside the
        // frame solid — no face overlap, nothing near the exterior.
        const frameMidD = (i2, dq) => {
          const p = pts2[i2], n = nrms[i2];
          let iw = [cx3 - p[0], cy3 - p[1], cz3 - p[2]];
          const dnn = iw[0]*n[0] + iw[1]*n[1] + iw[2]*n[2];
          iw = nrm3([iw[0]-dnn*n[0], iw[1]-dnn*n[1], iw[2]-dnn*n[2]]);
          return [p[0] + iw[0]*FW/2 - n[0]*dq,
                  p[1] + iw[1]*FW/2 - n[1]*dq,
                  p[2] + iw[2]*FW/2 - n[2]*dq];
        };
        const frameMid = i2 => frameMidD(i2, FE + FD/2);
        // BAR anchors sit 15 mm deeper (user report + measured: the
        // door panel is genuinely CONCAVE in plan — the flank's ring
        // pull-in dips the skin 0.011 inside the fwd/aft chord at
        // mid-door, so a straight bar on the frame plane stood proud)
        const barMid = i2 => frameMidD(i2, FE + FD/2 + 0.015);
        // WAIST BAR: between the outline's fwd/aft crossings of the
        // door's OWN waist height
        // (NIGHT-PHOTO, the user 5 Nov: "that clearly is the L frame running along the waist, you can even see the triangular door structure"): a window whose
        // sill runs below the door's waist (the 4b's: 0.07) had the bar and the diagonal across its glass. The bar stands 4 cm under the lowest pane in this door's span
        let yBarD = yWd, bSide = 0; for (const p of pts2) bSide += p[0];
        for (const w5 of m.outlines) {
          if (w5.kind !== 'win' || !w5.pts) continue;
          let z05 = 1e9, z15 = -1e9, y05 = 1e9, x5 = 0;
          for (const q of w5.pts) { z05 = Math.min(z05, q[2]); z15 = Math.max(z15, q[2]); y05 = Math.min(y05, q[1]); x5 += q[0]; }
          let z0d = 1e9, z1d = -1e9; for (const q of pts2) { z0d = Math.min(z0d, q[2]); z1d = Math.max(z1d, q[2]); }
          if (x5 * bSide > 0 && z15 > z0d && z05 < z1d) yBarD = Math.min(yBarD, y05 - 0.04);
        }
        let bF = -1, bA = -1, dF2 = 1e9, dA2 = 1e9;
        pts2.forEach((p, i) => {
          const dy = Math.abs(p[1] - yBarD);
          if (p[2] >= cz3) { if (dy < dF2) { dF2 = dy; bF = i; } }
          else if (dy < dA2) { dA2 = dy; bA = i; }
        });
        const dBar = (P1, P2) => {
          if (cD === 'metal')
            metalAngle(P1, P2, 0.022, [cx3, cy3]);
          else beam(P1, P2, BAR, BAR, wMat(cD));
        };
        if (bF >= 0 && bA >= 0) {
          dBar(barMid(bF), barMid(bA));
          // DIAGONAL: from the waist-line angle on the front edge to
          // EXACTLY the bottom-back corner — the end centred in the
          // corner the outline forms (nearest outline point to the
          // true bbox corner, at frame mid)
          let z0b = 1e9, y0b = 1e9, z1b = -1e9, y1b = -1e9;
          for (const p of pts2) {
            z0b = Math.min(z0b, p[2]); y0b = Math.min(y0b, p[1]);
            z1b = Math.max(z1b, p[2]); y1b = Math.max(y1b, p[1]);
          }
          let iBB = 0, bd2 = 1e9;
          pts2.forEach((p, i) => {
            const s = (p[2]-z0b)*(p[2]-z0b) + (p[1]-y0b)*(p[1]-y0b);
            if (s < bd2) { bd2 = s; iBB = i; }
          });
          dBar(barMid(bF), barMid(iBB));
          // the X (user): the second diagonal — waist-aft crossing to
          // the BOTTOM-FRONT corner (the most-forward point of the
          // outline's bottom region; the outline's global max z is the
          // waist angle, so the corner is found within the bottom band)
          const yLim = y0b + 0.25 * (y1b - y0b);
          let iBF = -1, bz = -1e9;
          pts2.forEach((p, i) => {
            if (p[1] > yLim) return;
            if (p[2] > bz) { bz = p[2]; iBF = i; }
          });
          // metal doors take a SINGLE diagonal (user ruling — the X
          // stays with wood and tube)
          if (iBF >= 0 && cD !== 'metal') dBar(barMid(bA), barMid(iBF));
        }
      }
    }
    // HIDDEN DASH CROSS-BEAM (user): one straight spruce member linking
    // the two symmetrical points where the windshield angle starts —
    // the base-line ends at the A-pillars, read off the displayed mesh
    // (the pre-cut wsBase record when parts are cut, the material
    // adjacency otherwise). It lives inside the dash solid; no joining
    // geometry, ends pulled inboard so they stay under the skin.
    (() => {
      let xP = null, xM = null;
      const take = vi => {
        const p = V[vi];
        if (!xP || p[0] > xP[0]) xP = p;
        if (!xM || p[0] < xM[0]) xM = p;
      };
      if (m.wsBase && m.wsBase.length) {
        for (const [a2, b2] of m.wsBase) { take(a2); take(b2); }
      } else {
        const own = new Map();
        for (const f of F) {
          if (f.v.length !== 4) continue;
          if (f.m !== 'windshield' && f.m !== 'waistband') continue;
          for (let e = 0; e < 4; e++) {
            const k = cageEdgeKey(f.v[e], f.v[(e + 1) % 4]);
            if (!own.has(k)) own.set(k, new Set());
            own.get(k).add(f.m);
          }
        }
        for (const [k, ms] of own)
          if (ms.has('windshield') && ms.has('waistband'))
            k.split('_').map(Number).forEach(take);
      }
      if (!xP || !xM) return;
      const cD = consAt((xP[1] + xM[1]) / 2, (xP[2] + xM[2]) / 2);
      if (!woodLike(cD) && cD !== 'tube') return;
      // anchored at the BOTTOM of the waistband (user correction): the
      // base-line ends drop by the band height onto the waist line —
      // both lines carry the same windshield-base lift, so the drop is
      // a pure vertical
      const dropB = S.bandY - S.waistY;
      const pull = tS + wW / 2;
      member([xP[0] - pull, xP[1] - dropB, xP[2]],
             [xM[0] + pull, xM[1] - dropB, xM[2]], wW);
    })();
    // BOOM STRUCTURE — one station machinery, two realizations (user):
    // wood gets the AJOURE plywood webs, tube gets SECTION RINGS at
    // the same metre stations plus bent LONGERONS (top-side pair by
    // ring angle, bottom corner pair) and zigzag bay diagonals — the
    // bathtub structure's mesh IS the tube boom's procedural base.
    // Sections are SLICED FROM THE DISPLAYED MESH (angle sort is
    // sound: the boom section is convex); the wood web is an annulus —
    // the big lightening hole IS the ajoure.
    const consBoom = CM.boomBelow || cons;
    if (consBoom === 'wood' || consBoom === 'tube'
        || consBoom === 'metal') {
      // the station march covers the TAPER too (G26): frames in the
      // tightening exactly like a C172's — the slices adapt to
      // whatever section the skin takes there (taper bay + its pillar)
      const aftSpan = S.boom.len + (S.taper
        ? S.taper.len + (S.pillarW > 0 ? S.pillarW : S.paxPillarW) : 0);
      const NFr = Math.max(0, Math.round(aftSpan) - 1);
      const sp = aftSpan / (NFr + 1);
      // no station forward of k=1 (user: the floating mini-ring by the
      // cabin is gone — the boom connects to the pax pillar HOOP)
      const kLo = 1;
      // the aft-most station (k = NFr+1, at the tailpost) carries NODES
      // ONLY on a wooden boom: no ajoure web there — the plywood webs
      // stop short of the post as built — but the LONGERONS run onto it,
      // which is the whole point of a longeron
      const kHi = NFr + 1;
      const mtW = [[], []], mtB = [[], []];   // metal stringer nodes
      // the boom nodes carry the THICK longerons now — the inset must
      // track the big radius (it was TUBE_R-sized, which is exactly why
      // the waist longeron poked through the boom skin, user screenshot)
      const BOOM_IN = TUBE_RP + TUBE_CLR;
      // WHAT THE WOODEN STRUCTURE HAS TO CLEAR is the plywood skin,
      // and it is the SAME NUMBER the lining is extruded by (the
      // liner calls above): a former or a longeron is glued to the
      // INSIDE of the covering, so it stops on the ply's inner face —
      // it neither floats off it nor grows through it. Reading the
      // lining's own thickness rather than repeating a constant is
      // what keeps that true when `skinT` moves.
      // LINER-BACK (9 Nov, the user's yes): the ply is now the skin's own back face, zero thick - the former and the
      // longeron stop on the skin, a hairline in (LIN_EPS, as the posts), and skinT no longer moves them (was tSk || t0*0.4)
      const plyT = 0.0015;
      const topCh = [[], []], botCh = [[], []];
      // ROD MODE (G26): no boom skin to slice and the rod IS the
      // structure — the station machinery idles (empty chains no-op
      // downstream; the cabin-side longeron runs still emit). The
      // tightening truss is its own block below.
      for (let k = kLo; S.rod ? false : k <= kHi; k++) {
        const zk = k === 0 ? zPax0 - 0.03
                 : k === NFr + 1 ? zBoom0 + 0.05
                 : zPax0 - k * sp;
        // the frame stations can land EXACTLY on the subdivision's own
        // vertex rings (boomLen/4 spacing = the L2 lattice — measured:
        // every slice found 0 crossings), so on-plane VERTICES are
        // section points too (dedup by id); strict crossings cover the
        // in-between case at other levels/lengths.
        const pmap = new Map();
        for (const f of F) {
          if (f.v.length !== 4 || f.cutPart || f.paneEdge || (f.m === 'joint' || f.m === 'doorSeal')
              || f.capFace) continue;
          for (let e = 0; e < 4; e++) {
            const a = f.v[e], b = f.v[(e + 1) % 4];
            const za = V[a][2] - zk, zb = V[b][2] - zk;
            if (Math.abs(za) < 1e-9) pmap.set('v' + a,
              [V[a][0], V[a][1], zk]);
            if (za * zb >= 0) continue;
            const key = 'e' + cageEdgeKey(a, b);
            if (pmap.has(key)) continue;
            const t = za / (za - zb);
            pmap.set(key, [V[a][0] + (V[b][0]-V[a][0])*t,
                           V[a][1] + (V[b][1]-V[a][1])*t, zk]);
          }
        }
        const pts = [...pmap.values()];
        if (pts.length < 8) continue;
        let cx = 0, cy2 = 0;
        for (const p of pts) { cx += p[0]/pts.length;
                               cy2 += p[1]/pts.length; }
        pts.sort((p, q) => Math.atan2(p[1]-cy2, p[0]-cx)
                         - Math.atan2(q[1]-cy2, q[0]-cx));
        if (consBoom === 'metal') {
          // METAL STATION FRAME (user): a thin PUNCHED web ring — the
          // sliced section inset just under the toele for the outer
          // rail, the constant-margin offset (the ajoure rule) for the
          // inner, with the raised half-moon floor kept; stringer
          // nodes recorded at the waist-mid and chine corners
          const ring0 = pts.map(p => {
            const dx = cx - p[0], dy = cy2 - p[1];
            const l = Math.hypot(dx, dy) || 1;
            return [p[0] + dx/l*0.0025, p[1] + dy/l*0.0025, zk];   // LINER-BACK (was 0.009: under the 8 mm toele)
          });
          if (k >= 1 && k <= NFr) {
            // SAME LOOK AS THE CABIN PILLAR FRAMES (user): the boom's
            // internal pillars are narrow punched RINGS at the cabin
            // frames' depth and box thickness — one consistent metal
            // structure, not the wide ajoure web (that idiom stays
            // with the wood panels)
            const DEEP2 = (I.shellT || 0.035) * 1.6;
            const ringH = ring0.map(p => {
              const dx = cx - p[0], dy = cy2 - p[1];
              const l = Math.hypot(dx, dy) || 1;
              const d = Math.min(DEEP2 - 0.0025, l * 0.6);   // (the inner rail stays DEEP2 off the skin)
              return [p[0] + dx/l*d, p[1] + dy/l*d, zk];
            });
            punched(ring0, ringH, true, 'aluminium', 0.006, 0.014);
          }
          const pickW = sx => {
            const yWm3 = (S.waistY + S.bandY) / 2;
            let best = ring0[0], bv = 1e9;
            for (const p of ring0) {
              if (sx * p[0] <= 0) continue;
              const s = Math.abs(p[1] - yWm3);
              if (s < bv) { bv = s; best = p; }
            }
            return best;
          };
          const pickC = sx => {
            let best = ring0[0], bv = -1e9;
            for (const p of ring0) {
              const s = sx * p[0] - p[1];
              if (s > bv) { bv = s; best = p; }
            }
            return best;
          };
          const dirOf = p => {
            const dx = cx - p[0], dy = cy2 - p[1];
            const l = Math.hypot(dx, dy) || 1;
            return [dx / l, dy / l];
          };
          for (const [arr, pk] of [[mtW, pickW], [mtB, pickC]]) {
            const pP = pk(1), pM = pk(-1);
            arr[0].push({ p: pP, d: dirOf(pP) });
            arr[1].push({ p: pM, d: dirOf(pM) });
          }
          continue;
        }
        if (consBoom === 'tube') {
          // SECTION RING: a bent tube along the sliced outline, pulled
          // inside the skin radially; longeron nodes recorded — the
          // top pair by ring angle (~60/120 deg), the bottom pair at
          // the chine corners
          const ring2 = pts.map(p => {
            const dx = cx - p[0], dy = cy2 - p[1];
            const l = Math.hypot(dx, dy) || 1;
            return [p[0] + dx/l*BOOM_IN, p[1] + dy/l*BOOM_IN, zk];
          });
          tubeRuns(ring2, TUBE_R, true);
          // main longeron nodes at the TOP OF THE WAISTLINE (user,
          // annotated drawing): bandY is a global constant, so the
          // chained nodes are a straight line; bottom pair at the
          // chines
          const yWm2 = (S.waistY + S.bandY) / 2;   // middle of the band
          const wPick = sx => {
            let best = ring2[0], bv = 1e9;
            for (const p of ring2) {
              if (sx * p[0] <= 0) continue;
              const s = Math.abs(p[1] - yWm2);
              if (s < bv) { bv = s; best = p; }
            }
            return best;
          };
          const cornPick = sx => {
            let best = ring2[0], bv = -1e9;
            for (const p of ring2) {
              const s = sx * p[0] - p[1];
              if (s > bv) { bv = s; best = p; }
            }
            return best;
          };
          topCh[0].push(inCtr(wPick(1), cy2));
          topCh[1].push(inCtr(wPick(-1), cy2));
          botCh[0].push(inCtr(cornPick(1), cy2));
          botCh[1].push(inCtr(cornPick(-1), cy2));
          continue;
        }
        // WOODEN LONGERON NODES: the same two lines the tube boom
        // carries (waist-band middle on each flank, bottom chine
        // corner), read off a ring inset by the beam's own half width
        // so the spruce sits INSIDE the plywood instead of grazing it.
        // Recorded before the web is drawn, so the node-only tailpost
        // station can bail out below.
        (() => {
          // A RADIAL INSET IS NOT ENOUGH, and the measurement says so:
          // the beam is a SQUARE aligned to x/y while the section is
          // neither, so what reaches the plywood first is a CORNER, and
          // how far in that corner is depends on the local curvature,
          // not on the radius. An inset of the beam's half width left
          // 12 corners proud at the tailpost, a diagonal inset still
          // left 18 on a deep waistband. So the node is pulled toward
          // the section centroid until the SQUARE ITSELF fits — the
          // distance from the node to the outline is measured, not
          // assumed, and the loop stops when it clears the half
          // diagonal. Two dozen 4 mm steps is a whole section: a hoop
          // too small to hold a longeron ends up centred rather than
          // sticking out of the aeroplane.
          const need = cB * Math.SQRT1_2 + plyT + 0.002;
          const nP = pts.length;
          const dOut = q => {
            let d = 1e9;
            for (let i2 = 0; i2 < nP; i2++) {
              const a = pts[i2], b = pts[(i2 + 1) % nP];
              const dx = b[0] - a[0], dy = b[1] - a[1];
              const t = Math.max(0, Math.min(1,
                ((q[0]-a[0])*dx + (q[1]-a[1])*dy) / (dx*dx + dy*dy || 1)));
              d = Math.min(d, Math.hypot(q[0]-(a[0]+dx*t), q[1]-(a[1]+dy*t)));
            }
            return d;
          };
          const fitIn = p => {
            const dx = cx - p[0], dy = cy2 - p[1];
            const l = Math.hypot(dx, dy) || 1;
            let q = [p[0], p[1], zk];
            for (let i2 = 0; i2 < 24 && dOut(q) < need; i2++)
              q = [q[0] + dx/l*0.004, q[1] + dy/l*0.004, zk];
            return q;
          };
          const yWm4 = (S.waistY + S.bandY) / 2;
          const wPickW = sx => {
            let best = pts[0], bv = 1e9;
            for (const p of pts) {
              if (sx * p[0] <= 0) continue;
              const s = Math.abs(p[1] - yWm4);
              if (s < bv) { bv = s; best = p; }
            }
            return best;
          };
          const cornPickW = sx => {
            let best = pts[0], bv = -1e9;
            for (const p of pts) {
              const s = sx * p[0] - p[1];
              if (s > bv) { bv = s; best = p; }
            }
            return best;
          };
          topCh[0].push(fitIn(wPickW(1)));
          topCh[1].push(fitIn(wPickW(-1)));
          botCh[0].push(fitIn(cornPickW(1)));
          botCh[1].push(fitIn(cornPickW(-1)));
        })();
        if (k > NFr) continue;          // tailpost station: nodes only
        // THE COUPLE IS A PIECE OF TIMBER, not a card. Half a
        // centimetre was the first ask and it read as paper against
        // the 56 mm posts beside it: a plywood former is a ply web
        // with its glue blocks and cap strips, so it stands ~12 mm
        // proud of nothing at all. WHAT IT COSTS IS NOTHING — the two
        // faces already exist, they only move apart — which is why the
        // one number is here to be argued with rather than hidden.
        //
        // AND IT IS SET BACK BEHIND THE COVERING. The rim used to sit
        // 12 mm inside the outer skin while the plywood lining is 14
        // thick, so every couple grew 2 mm INTO the ply. `inO` reads
        // the lining's own thickness instead: the web stops on the
        // ply's inner face, glued to it, which is where a former is.
        // The boom TAPERS, so the aft face lands where the section has
        // already narrowed — a hair more clearance covers the run over
        // the web's own half thickness.
        const TH = 0.006;
        const inO = plyT + 0.001 + TH * 0.15;
        // the lightening hole's FLOOR is raised to the section centroid
        // — the hole reads as a half circle and the web below the chord
        // stays full (user correction: the hole was too big, a raised
        // floor shrinks it into the half-moon of the real plywood webs)
        // CONSTANT WOOD WIDTH around the opening (user): the hole is
        // the outline offset INWARD by a fixed margin along the local
        // boundary normal — the radial lerp scaled the wood with the
        // local radius (the middle read thicker than the sides). The
        // margin is ~12 cm, clamped to 3/4 of the local distance to
        // the centroid so small aft webs keep a small opening instead
        // of inverting; the raised half-moon floor stays.
        const MW = 0.12;
        const n2p = pts.length;
        let y0w = 1e9;
        for (const p of pts) y0w = Math.min(y0w, p[1]);
        // the hole floor sits LOW (user): constant margin above the
        // section bottom, like the top — the centroid clamp is out
        const yFloor = Math.min(y0w + MW, cy2);
        const o2 = [], h2 = [];
        for (let i2 = 0; i2 < n2p; i2++) {
          const p = pts[i2];
          const dx = cx - p[0], dy = cy2 - p[1];
          const l = Math.hypot(dx, dy) || 1;
          const pm = pts[(i2 - 1 + n2p) % n2p], pp = pts[(i2 + 1) % n2p];
          const tx = pp[0] - pm[0], ty = pp[1] - pm[1];
          const tl = Math.hypot(tx, ty) || 1;
          let nx = -ty / tl, ny = tx / tl;
          if (nx * dx + ny * dy < 0) { nx = -nx; ny = -ny; }
          // the outer rim follows the BOUNDARY NORMAL, exactly as the
          // hole below does and for the same reason the hole's own
          // comment gives: a radial step is only worth its length
          // where the radius happens to meet the outline square on,
          // and at the chines it is not — measured, a 16 mm radial
          // inset was 9 mm of real clearance there and the couple bit
          // into the ply it is supposed to sit against.
          o2.push([p[0] + nx * inO, p[1] + ny * inO]);
          const mm = Math.min(MW, l * 0.75);
          h2.push([p[0] + nx * mm, Math.max(p[1] + ny * mm, yFloor)]);
        }
        const oF = o2.map(p => V.push([p[0], p[1], zk + TH]) - 1);
        const oB = o2.map(p => V.push([p[0], p[1], zk - TH]) - 1);
        const hF = h2.map(p => V.push([p[0], p[1], zk + TH]) - 1);
        const hB = h2.map(p => V.push([p[0], p[1], zk - TH]) - 1);
        const n2 = pts.length;
        for (let i2 = 0; i2 < n2; i2++) {
          const j = (i2 + 1) % n2;
          add.push({ v: [oF[i2], oF[j], hF[j], hF[i2]], m: 'woodFrame' });
          add.push({ v: [hB[i2], hB[j], oB[j], oB[i2]], m: 'woodFrame' });
          add.push({ v: [oB[i2], oB[j], oF[j], oF[i2]], m: 'woodFrame' });
          add.push({ v: [hF[i2], hF[j], hB[j], hB[i2]], m: 'woodFrame' });
          // ...and the couple is published like any other member: it is the
          // plywood boom's FORMER, the same thing `punched` draws in metal,
          // and a fitting on a wooden boom has nothing else to bolt to. The
          // line is the OUTER rim, against the lining; the radius is the web's
          // own half thickness.
          memb([o2[i2][0], o2[i2][1], zk], [o2[j][0], o2[j][1], zk],
               TH, 'former');
        }
      }
      // the boom's bottom-corner stations run as their OWN chine run,
      // opened by a straight extrapolation of the first two stations
      // onto the pillarCabin section plane — the run lands ON the
      // cabin hoop at whatever height the boom line dictates (user
      // rule; with no shoulder the line passes the old corner anyway).
      // The cabin-side chine run above ends at its own corner line —
      // longerons landing on a frame from both sides, as built IRL.
      // Shared by the tube and the wood realizations: the rule is about
      // the aft SHOULDER, not about what the member is made of, so the
      // inset is the only thing that varies.
      const boomRun = (ch, inset, tgt) => {
        if (ch.length >= 2 && bandEnds.length > 1) {
          // same target + landing rules as the metal preLine: in
          // bubble mode a front bandEnds[1] means no intermediate
          // frame — land on bandEnds[0]'s own plane; and a head
          // that misses the hull sideways snaps onto the sliced
          // section (no-shoulder heads stay put).
          const bT = tgt || (S.config && S.config.canopy
              && S.config.canopy.mode === 'bubble'
              && bandEnds[1].isFront ? bandEnds[0] : bandEnds[1]);
          const A = ch[0], B = ch[1];
          const dz = A[2] - B[2];
          if (Math.abs(dz) > 1e-6) {
            const t = (bT.zm - A[2]) / dz;
            const ep = [A[0] + (A[0] - B[0]) * t,
                        A[1] + (A[1] - B[1]) * t, bT.zm];
            return [landSec(ep, inset == null ? BOOM_IN : inset) || ep,
                    ...ch];
          }
        }
        const b0c = bandEnds[0];
        const md0 = b0c && b0c.mid;
        const node = ch === botCh[0] ? md0 && md0.P : md0 && md0.M;
        return node ? [inCtr(node, b0c.cy), ...ch] : ch;
      };
      if (consBoom === 'wood') {
        // THE WOODEN BOOM'S FOUR LONGERONS. The webs were the whole of
        // it until now — plywood couples floating on the plywood skin
        // with nothing running between them, so what read as a longeron
        // aft of the cabin was only the PAINTED rail on the covering,
        // which has no thickness because it is a material and not a
        // member. These are the members: spruce at the same square
        // section as every other wooden beam (the user's one-section
        // ruling), on the two lines the tube boom already carries, from
        // the aft cabin band through every web station and onto the
        // tailpost. Six quads a segment — they are only ever seen
        // through `see inside`.
        const b0w = bandEnds[0], md0w = b0w && b0w.mid;
        const topRun = (ch, node) =>
          node ? [inCtr(node, b0w.cy), ...ch] : ch;
        const runs = [
          topRun(topCh[0], md0w && md0w.wP),
          topRun(topCh[1], md0w && md0w.wM),
          // the bottom pair terminates on the band the BOOM STARTS
          // FROM, not a bay further forward like the tube run: the wood
          // realization already has a chine beam in every cabin bay, so
          // reaching past bandEnds[0] would lay a second beam over the
          // aft bay. The aft-shoulder rule is still honoured — the run
          // is the same straight continuation, it just stops one frame
          // sooner, and the cabin's own beam lands on that frame from
          // the other side.
          boomRun(botCh[0], cB * Math.SQRT1_2 + plyT + 0.002, b0w),
          boomRun(botCh[1], cB * Math.SQRT1_2 + plyT + 0.002, b0w),
        ];
        for (const ch of runs)
          for (let i = 0; i + 1 < ch.length; i++) {
            const A = ch[i], B = ch[i + 1];
            if (consAt((A[1] + B[1]) / 2, (A[2] + B[2]) / 2) !== 'wood')
              continue;
            beam(A, B, cB, cB, 'woodFrame');
          }
      }
      if (consBoom === 'metal') {
        // METAL STRINGERS v2 (user reality check): L-ANGLES, solid —
        // real stringers are bent profiles, never lightening-holed
        // (the punched blades are gone). The chains CONNECT TO THE
        // CABIN (user: the cabin-side section was missing): the aft
        // pillar band's mid nodes are prepended, same junction rule
        // as the tube chains.
        const b0m = bandEnds[0];
        if (b0m && b0m.mid) {
          const jd = p => {
            const l = Math.hypot(p[0], b0m.cy - p[1]) || 1;
            return [-p[0] / l, (b0m.cy - p[1]) / l];
          };
          const pre = (arr, node) => {
            if (node && arr.length)
              arr.unshift({ p: inCtr(node, b0m.cy), d: jd(node) });
          };
          // BOTTOM chains under a sharp aft shoulder (user rule): the
          // stringer follows the boom profile to the (angled) pax
          // pillar, then continues STRAIGHT to the pillarCabin section
          // plane at whatever height the line naturally intersects —
          // never bent down to reach the dropped corner node. With no
          // shoulder the extrapolation lands on the corner anyway, so
          // straight sections are unchanged.
          const preLine = (arr, node) => {
            if (arr.length >= 2 && bandEnds.length > 1) {
              // bubble: bandEnds[1] can be the NOSE band (the window
              // band is deleted and there may be no pax bay) — the
              // line would extrapolate metres ahead of the boom. The
              // head lands on the nearest forward frame instead; the
              // swept belly run (band-pairs loop) carries the chine
              // on to the nose corners.
              const bT = S.config && S.config.canopy
                  && S.config.canopy.mode === 'bubble'
                  && bandEnds[1].isFront ? bandEnds[0] : bandEnds[1];
              const A = arr[0].p, B = arr[1].p;
              const dz = A[2] - B[2];
              if (Math.abs(dz) > 1e-6) {
                const t = (bT.zm - A[2]) / dz;
                const ep = [A[0] + (A[0] - B[0]) * t,
                            A[1] + (A[1] - B[1]) * t, bT.zm];
                arr.unshift({ p: landSec(ep, 0.0025) || ep,   // LINER-BACK (was 0.009)
                              d: arr[0].d });
                return;
              }
            }
            pre(arr, node);
          };
          pre(mtW[0], b0m.mid.wP); pre(mtW[1], b0m.mid.wM);
          preLine(mtB[0], b0m.mid.P); preLine(mtB[1], b0m.mid.M);
        }
        for (const chain of [mtW[0], mtW[1], mtB[0], mtB[1]])
          for (let i = 0; i + 1 < chain.length; i++) {
            const a2 = chain[i], b2 = chain[i + 1];
            const mid2 = [(a2.p[0]+b2.p[0])/2, (a2.p[1]+b2.p[1])/2];
            const dd = [(a2.d[0]+b2.d[0])/2, (a2.d[1]+b2.d[1])/2];
            metalAngle(a2.p, b2.p, 0.03,
                       [mid2[0] + dd[0], mid2[1] + dd[1]]);
          }
      }
      if (consBoom === 'tube') {
        // LONGERONS: simple bent tubes station to station (top-side
        // pair + bottom chine pair), and one ZIGZAG DIAGONAL per bay
        // per side between the top and bottom chains — the Warren
        // truss the fabric hides
        const seg = (A, B, r) => {
          if (!A || !B) return;
          if (consAt((A[1]+B[1])/2, (A[2]+B[2])/2) === 'tube')
            tubeSeg(A, B, r);
        };
        // THE MAIN LONGERON (user, annotated drawing): ONE continuous
        // tube per side runs all along the top of the waistline, nose
        // to tail — every cabin band's mid node (front pillar first)
        // chained with the boom stations into a single sweep. The
        // bottom chine line gets the identical treatment.
        // the waist longeron BREAKS at any bay with a defined door
        // (user: no bar across a doorway) — the chain is assembled as
        // runs that split at doored bays; the chine line stays
        // continuous (the door sill sits above it)
        const D3 = (S.config && S.config.doors) || {};
        const runsP = [[]], runsM = [[]];
        const chnP = [], chnM = [];
        for (let i = bandEnds.length - 1; i >= 0; i--) {
          if (i < bandEnds.length - 1 && !bandEnds[i + 1].isFront) {
            const doored = bandEnds[i + 1].isWin ? D3.pilot : D3.pax;
            if (doored) { runsP.push([]); runsM.push([]); }
          }
          const md = bandEnds[i].mid, cyv = bandEnds[i].cy;
          if (md.wP) runsP[runsP.length - 1].push(inCtr(md.wP, cyv));
          if (md.wM) runsM[runsM.length - 1].push(inCtr(md.wM, cyv));
          // the aft-most band's corner node is NOT a chine anchor (user
          // rule, sharp aft shoulder): the boom chine run below gets a
          // straight extrapolated terminus instead of bending down to
          // the dropped corner. ROD MODE: the bulkhead is full cabin
          // section (no shoulder) and the tightening truss's bottom
          // longeron starts at this very node — the chine run extends
          // onto it, member meeting member (G26 planned joints).
          if ((i > 0 || S.rod) && md.P) chnP.push(inCtr(md.P, cyv));
          if ((i > 0 || S.rod) && md.M) chnM.push(inCtr(md.M, cyv));
        }
        for (const p of topCh[0]) runsP[runsP.length - 1].push(p);
        for (const p of topCh[1]) runsM[runsM.length - 1].push(p);
        const chnPb = boomRun(botCh[0]), chnMb = boomRun(botCh[1]);
        // bubble: the deleted window band leaves the nose->cabin chine
        // span unsupported — the chord dived off the curved belly
        // (user strays). Sampled belly nodes fill the span; with no
        // intermediate frame at all (no pax bay) the swept run carries
        // the chine from the nose corner onto the boom run's landing.
        if (S.config && S.config.canopy
            && S.config.canopy.mode === 'bubble'
            && bandEnds.length > 1
            && bandEnds[bandEnds.length - 1].isFront) {
          const zF = bandEnds[bandEnds.length - 1].zm;
          for (const [ch, chb, sx] of [[chnP, chnPb, 1],
                                       [chnM, chnMb, -1]]) {
            if (ch.length >= 2)
              ch.splice(1, 0, ...chineSamples(ch[1][2], zF, sx).reverse());
            else if (ch.length === 1 && chb.length)
              ch.push(...chineSamples(chb[0][2], zF, sx).reverse(),
                      chb[0]);
          }
        }
        // the MAIN lines are as thick as the pillars (user): waistband
        // longeron + bottom-corner longeron at TUBE_RP; the rest slim
        // NOSE-TUBES: the nose bay's longerons chord a pinched skin (windscreen -> firewall): sample each span that
        // reaches the nose and pull every sample that stands within the tube's clearance of the skin IN ALONG ITS RAY
        // from the section centre (the skin is never moved; a span already clear stays one straight tube)
        const secSeg = zk => {
          const seg = [];
          for (const f of F) {
            if (f.v.length !== 4 || f.m === 'joint' || f.m === 'doorSeal' || f.paneEdge || f.capFace) continue;
            const o = f.cutPart && f.cutOff ? f.cutOff : null, h = [];
            for (let e = 0; e < 4; e++) {
              const a = V[f.v[e]], b = V[f.v[(e + 1) % 4]];
              const ax = o ? [a[0] - o[0], a[1] - o[1], a[2] - o[2]] : a, bx = o ? [b[0] - o[0], b[1] - o[1], b[2] - o[2]] : b;
              const za = ax[2] - zk, zb = bx[2] - zk;
              if (za * zb > 0 || za === zb) continue;
              const t = za / (za - zb);
              h.push([ax[0] + (bx[0] - ax[0]) * t, ax[1] + (bx[1] - ax[1]) * t]);
            }
            if (h.length >= 2) seg.push([h[0][0], h[0][1], h[1][0], h[1][1]]);
          }
          return seg;
        };
        const hugPt = (q, inset) => {
          const sec = sliceAt(q[2]);
          if (!sec) return q;
          const seg = secSeg(q[2]);
          const dx0 = q[0] - sec.cx, dy0 = q[1] - sec.cy, r = Math.hypot(dx0, dy0);
          if (!(r > 1e-6)) return q;
          const dx = dx0 / r, dy = dy0 / r;
          let tS = -1;
          for (const s of seg) {
            const ex = s[2] - s[0], ey = s[3] - s[1], den = dx * ey - dy * ex;
            if (Math.abs(den) < 1e-12) continue;
            const wx = s[0] - sec.cx, wy = s[1] - sec.cy;
            const t = (wx * ey - wy * ex) / den, u = (wx * dy - wy * dx) / den;
            if (t > 1e-4 && u >= -1e-6 && u <= 1 + 1e-6 && t > tS) tS = t;
          }
          return tS > inset && r > tS - inset ? [sec.cx + dx * (tS - inset), sec.cy + dy * (tS - inset), q[2]] : q;
        };
        const hugRun = ch => {
          const out = [];
          for (let i = 0; i < ch.length; i++) {
            out.push(ch[i]);
            if (i + 1 >= ch.length) break;
            const A = ch[i], B = ch[i + 1];
            if (!(Math.max(A[2], B[2]) > zNose0)) continue;
            const n = Math.floor(Math.abs(B[2] - A[2]) / 0.06), mid = [];
            let moved = false;
            for (let k = 1; k < n; k++) {
              const t = k / n, q = [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t];
              const L = hugPt(q, TUBE_RP + TUBE_CLR);
              if (L !== q) moved = true;
              mid.push(L);
            }
            if (moved) out.push(...mid);
          }
          return out;
        };
        for (const ch of [...runsP, ...runsM, chnP, chnM, chnPb, chnMb])
          tubeRuns(hugRun(ch), TUBE_RP, false);
        for (const s2 of [0, 1])
          for (let i = 0; i + 1 < topCh[s2].length; i++)
            seg(i % 2 ? botCh[s2][i] : topCh[s2][i],
                i % 2 ? topCh[s2][i + 1] : botCh[s2][i + 1], TUBE_R * 0.85);
        // the FIRST boom bay was unbraced (user): its diagonal runs
        // from the pax pillar hoop's waist node down to station 1's
        // chine — completing THE RULE: every non-door body panel gets
        // ONE diagonal, doors get the X
        const b0 = bandEnds[0];
        if (b0 && b0.mid) {
          if (b0.mid.wP && botCh[0].length)
            seg(inCtr(b0.mid.wP, b0.cy), botCh[0][0], TUBE_R * 0.85);
          if (b0.mid.wM && botCh[1].length)
            seg(inCtr(b0.mid.wM, b0.cy), botCh[1][0], TUBE_R * 0.85);
        }
      }
    // CLOTH INTERIOR (user v2): a PROPER EXTRUSION — the liner idiom
    // (inner copy + rim walls at every opening) instead of the floating
    // inset duplicate whose edge gap showed. Tube sections: the whole
    // skin, doors included, glass excluded. Wood sections get the same
    // cloth, but only where the plywood does not already line the wall
    // (above the sheets: upper cabin walls, roof, boom top).
    (() => {
      const covered = new Set([...selPan, ...selPil, ...selDoor]);
      const selC = [];
      F.forEach((f, i) => {
        if (!lineable(f) || (f.m === 'joint' || f.m === 'doorSeal') || f.paneEdge || f.capFace) return;   // (WS-084)
        if (GLM.has(f.m) || f.m === 'boomTube') return;
        const [cy, cz] = cenOf(f);
        const c = consAt(cy, cz);
        if (c === 'tube' || (c === 'wood' && !covered.has(i)))
          selC.push(i);
      });
      linerBack(selC, () => 'cloth');               // LINER-BACK (was liner(selC, skinT || 0.006, ...): the Cub's poke-through)
    })();
    }
    // ---- G26: POD-AND-ROD FITTINGS + THE TIGHTENING TRUSS -------------------
    // FITMENT IS REAL HARDWARE (user v3): the rod fixes on the aft
    // bulkhead through a BOLTED SOCKET — solid flange plate (fittings
    // never carry lightening holes), a bolt ring, and a welded sleeve
    // the tube slides into — and the tightening grips it at a WELDED
    // COLLAR — sleeve + solid flange the truss tubes land on, clamp
    // bolts top and bottom. An X ACROSS THE BULKHEAD runs from the
    // hoop's four corner nodes to the socket flange rim — the
    // reinforcement meets exactly where the boom connects.
    // PLANNED JOINTS, never accidental (user): every member STARTS at
    // the bulkhead hoop's own nodes (bandEnds[0].mid — the same nodes
    // the cabin longeron and chine runs land on) and ENDS on a flange
    // rim at its own bearing angle; the cabin chine run is extended
    // onto the same corner nodes in rod mode (see the pairs loop — the
    // aft-corner exclusion was the sharp-shoulder rule, and the
    // bulkhead is full cabin section here). SIX converging longerons
    // (top / waist / bottom pairs, continuing the ceiling-rail, waist
    // and chine chains) + one diagonal per side, each realized in the
    // boom section's technique via member(); carbon falls back to tube
    // (a molded pod still carries real fittings).
    // taperPanels: flat sheets laid ON the longerons — the landing
    // gear's V-panel idiom: inset from the member centrelines so the
    // tubes still read at the edges, lifted outward by the tube
    // radius, thin box.
    if (S.rod && !S.rod.twin && !S.rod.bare) (() => {   // CAR-3: no tube, no socket on the aft face either
      const rr = S.rod.r;
      // G267.1: the rod's axis at a station — level at the bulkhead, rising
      // tan(incl) per metre aft; every fitting sits on the axis where it is
      const yAxR = z => S.rod.y + Math.tan(S.rod.incl || 0) * (zPax0 - z);
      const circ = (n, rad, z) => {
        const o = [], cy = yAxR(z);
        for (let k = 0; k < n; k++) {
          const a2 = k * 2 * Math.PI / n;
          o.push([Math.sin(a2) * rad, cy + Math.cos(a2) * rad, z]);
        }
        return o;
      };
      // (ARCHAEOPTERYX, the user 11 Nov: the rod's hardware is not the body's skin - `fit` marks it, so the cowl's
      // seat scan (_cage_cowl.js noseFace) does not read the socket on the aft face as skin domed past the firewall)
      const q4 = (p0, p1, p2, p3, mm) => add.push({
        v: [V.push(p0.slice()) - 1, V.push(p1.slice()) - 1,
            V.push(p2.slice()) - 1, V.push(p3.slice()) - 1],
        m: mm || 'aluminium', fit: 1 });
      // SOLID ring plate: front/back annulus sheets + rim walls
      const plate = (rOut, rIn, z, wz) => {
        const O = circ(16, rOut, z), H = circ(16, rIn, z);
        const zf = p => [p[0], p[1], p[2] + wz / 2];
        const zb = p => [p[0], p[1], p[2] - wz / 2];
        for (let k = 0; k < 16; k++) {
          const j = (k + 1) % 16;
          q4(zf(O[k]), zf(O[j]), zf(H[j]), zf(H[k]));
          q4(zb(H[k]), zb(H[j]), zb(O[j]), zb(O[k]));
          q4(zb(O[k]), zb(O[j]), zf(O[j]), zf(O[k]));
          q4(zf(H[k]), zf(H[j]), zb(H[j]), zb(H[k]));
        }
      };
      // welded sleeve: outer cylinder around the rod + end annuli
      // closing onto the rod surface
      const sleeve = (rS, z0, z1) => {
        const A = circ(12, rS, z0), B = circ(12, rS, z1);
        const Ai = circ(12, rr, z0), Bi = circ(12, rr, z1);
        for (let k = 0; k < 12; k++) {
          const j = (k + 1) % 12;
          q4(A[k], B[k], B[j], A[j]);
          q4(A[j], A[k], Ai[k], Ai[j]);
          q4(Bi[j], Bi[k], B[k], B[j]);
        }
      };
      // hex bolt stud along -z (heads aft, out of the flange face)
      const bolt = (x, y, z, l, rB) => {
        const c6 = [];
        for (let k = 0; k < 6; k++) {
          const a2 = k * Math.PI / 3;
          c6.push([x + Math.cos(a2) * rB, y + Math.sin(a2) * rB]);
        }
        const a = c6.map(p => [p[0], p[1], z]);
        const b = c6.map(p => [p[0], p[1], z - l]);
        for (let k = 0; k < 6; k++)
          q4(a[k], a[(k + 1) % 6], b[(k + 1) % 6], b[k]);
        q4(b[0], b[1], b[2], b[3]);
        q4(b[0], b[3], b[4], b[5]);
      };
      const mem = (A, B, w) =>
        consAt((A[1] + B[1]) / 2, (A[2] + B[2]) / 2) === 'carbon'
          ? tubeSeg(A, B, Math.max(0.008, w / 3)) : member(A, B, w);
      // a point on a flange rim, bearing toward p from the rod axis
      const rim = (p, rad, z) => {
        const cy = yAxR(z);
        const dx = p[0], dy = p[1] - cy;
        const l = Math.hypot(dx, dy) || 1;
        return [dx / l * rad, cy + dy / l * rad, z];
      };
      // ---- the bolted socket on the aft face ----
      // (the user, 11 Nov: "get rid of the flange there, which was meant at fixing it on a flat surface" - a rod rooted in
      // the wing's centre section (S.rod.hub) is blended into it; no plate, sleeve or bolts on the bulkhead)
      // (PETREL-LS: none when the tube's root is aft of the bulkhead - nothing to bolt; held at its socket instead)
      const rootHW = !(S.rod.hub || S.rod.rootAft > 0 || S.hullTaper);   // (and the float-rooted rod, the rule above; and the hub's socket)
      const zF = zPax0 - 0.012;
      if (!S.rod.hub) {
      if (rootHW) plate(rr + 0.055, rr + 0.006, zF, 0.008);
      if (rootHW) sleeve(rr + 0.007, zF - 0.004, zF - 0.095);
      for (let k = 0; rootHW && k < 8; k++) {
        const a2 = (k + 0.5) * Math.PI / 4;
        bolt(Math.sin(a2) * (rr + 0.038),
             yAxR(zF) + Math.cos(a2) * (rr + 0.038), zF - 0.004, 0.018, 0.0085);
      }
      }
      // ---- planned joints: the bulkhead hoop's own nodes, processed
      // EXACTLY as the longitudinal chains process them (inCtr — same
      // point, same joint; the chine run is extended onto these nodes
      // in rod mode, so member meets member, never skin)
      const b0 = bandEnds[0], md = b0 && b0.mid;
      const jn = n2 => n2 && b0 ? inCtr(n2, b0.cy) : n2;
      const pa = rgn0('pilPaxA');
      const cl = pa && pa.lv;
      const fb = (n2, fx, fy) =>
        n2 || (cl ? [fx, fy, zPax0] : null);
      // ---- the X across the bulkhead, meeting at the socket ----
      // INSIDE the cap, on an inner BACKING PLATE facing the bolted
      // flange (the real arrangement: flange outside, backing ring
      // inside, bolts through the bulkhead) — members land on the
      // ring's rim, never graze the cap skin at glancing angles
      const zXi = zPax0 + 0.015;
      if (rootHW && (md || cl)) {   // (the flange's backing ring and its X: none on a rod rooted in the wing, or aft of the bulkhead)
        plate(rr + 0.052, rr + 0.006, zXi, 0.007);
        const XN = [
          fb(md && jn(md.tL), cl && -cl.ceil.x, cl && cl.ceil.y),
          fb(md && jn(md.tR), cl && cl.ceil.x, cl && cl.ceil.y),
          fb(md && jn(md.P), cl && cl.floor.x, cl && cl.floor.y),
          fb(md && jn(md.M), cl && -cl.floor.x, cl && cl.floor.y),
        ].filter(Boolean);
        for (const n2 of XN) mem(n2, rim(n2, rr + 0.049, zXi), 0.034);
      }
      if (!S.taper || S.hullTaper) return;   // (HULL-B23: a hull's taper is skinned - no truss, no collar)
      // ---- the welded collar the truss lands on ----
      const zC2 = zPax0 - S.taper.len;
      sleeve(rr + 0.006, zC2 + 0.045, zC2 - 0.045);
      plate(rr + 0.045, rr + 0.006, zC2, 0.006);
      bolt(0, yAxR(zC2) + rr + 0.024, zC2 - 0.003, 0.016, 0.007);
      bolt(0, yAxR(zC2) - rr - 0.024, zC2 - 0.003, 0.016, 0.007);
      // ---- the tightening truss: six longerons + side diagonals ----
      const cp = (th2, sx) => [sx * Math.sin(th2) * (rr + 0.040),
                               yAxR(zC2) + Math.cos(th2) * (rr + 0.040), zC2];
      const sideN = sx => sx > 0
        ? { t: fb(md && jn(md.tR), cl && cl.ceil.x, cl && cl.ceil.y),
            w: fb(md && jn(md.wP), cl && cl.waist.x, cl && cl.waist.y),
            b: fb(md && jn(md.P), cl && cl.floor.x, cl && cl.floor.y) }
        : { t: fb(md && jn(md.tL), cl && -cl.ceil.x, cl && cl.ceil.y),
            w: fb(md && jn(md.wM), cl && -cl.waist.x, cl && cl.waist.y),
            b: fb(md && jn(md.M), cl && -cl.floor.x, cl && cl.floor.y) };
      const NS = { 1: sideN(1), '-1': sideN(-1) };
      // WS-103 (EDITOR-WINS 6, the user 29 Nov: "the ability to edit the top/bottom heights of the taper section on the
      // cabin side ... when it's a rod boom and the taper becomes this supporting structure. We can see on the Chinook,
      // that the top height of this section comes under the engine"): the truss's CABIN-SIDE top and bottom heights
      // (S.taper.rootTop / rootBot, cage units; absent = the bulkhead's own ceiling / floor corners, every build as it
      // was). A set height slides that side's node ALONG THE BULKHEAD WALL (its x read off the aft ring's section at
      // that height, the node's own inset kept), between the waist node and the corner; a cross tube joins the two
      // nodes on the bulkhead so tube meets tube. The top tubes and the TAPER-SHELL cover are built on the same nodes
      // and follow. The derived heights are published (m.taperRoot) for the rows' follow tick.
      {
        const yAvg = q => { const a = NS[1][q], b = NS['-1'][q]; return a && b ? (a[1] + b[1]) / 2 : a ? a[1] : b ? b[1] : null; };
        m.taperRoot = { topY: yAvg('t'), botY: yAvg('b') };
        const rT = S.taper.rootTop, rB = S.taper.rootBot;
        if ((rT != null || rB != null) && cl) {
          const prof = ['roof', 'ceil', 'band', 'waist', 'floor', 'keel'].map(k => cl[k]).filter(Boolean)
            .map(p => [Math.abs(p.x), p.y]).sort((a, b) => b[1] - a[1]);
          const wallX = y => {
            if (y >= prof[0][1]) return prof[0][0];
            for (let i = 0; i + 1 < prof.length; i++) {
              const a = prof[i], b = prof[i + 1];
              if (y <= a[1] && y >= b[1]) return a[1] - b[1] > 1e-9 ? b[0] + (a[0] - b[0]) * (y - b[1]) / (a[1] - b[1]) : a[0];
            }
            return prof[prof.length - 1][0];
          };
          const slide = (n, y, sx) => [sx * Math.max(0.01, wallX(y) - (wallX(n[1]) - Math.abs(n[0]))), y, n[2]];
          const moved = { t: false, b: false };
          for (const sx of [1, -1]) {
            const N = NS[sx], yw = N.w ? N.w[1] : cl.waist.y;
            const yT = rT != null && N.t ? Math.max(yw + 0.03, Math.min(N.t[1], rT)) : null;
            const yB = rB != null && N.b ? Math.min(yw - 0.03, Math.max(N.b[1], rB)) : null;
            if (yT != null && N.t[1] - yT > 1e-3) { N.t = slide(N.t, yT, sx); moved.t = true; }
            if (yB != null && yB - N.b[1] > 1e-3) { N.b = slide(N.b, yB, sx); moved.b = true; }
          }
          // (a height at or past its corner moves nothing and adds nothing)
          if (moved.t && NS[1].t && NS['-1'].t) mem(NS[1].t, NS['-1'].t, 0.030);
          if (moved.b && NS[1].b && NS['-1'].b) mem(NS[1].b, NS['-1'].b, 0.030);
        }
      }
      for (const sx of [1, -1]) {
        const N = NS[sx];
        if (N.t) mem(N.t, cp(0.785, sx), 0.042);
        if (N.w) mem(N.w, cp(1.571, sx), 0.036);
        if (N.b) mem(N.b, cp(2.356, sx), 0.042);
        if (N.t) mem(N.t, cp(2.356, sx), 0.024);   // side diagonal
      }
      // THE TOP TUBES (2026-09-04, the user: "the tubular structure needs a
      // couple of tubes on the top side of the boom, they currently float,
      // and maybe one in the middle on top as well, so the dorsal elements
      // have something to attach onto"): two from the ceiling corners to the
      // rod's crown, and one from the roof's middle
      {
        const tL = NS['-1'].t, tR = NS[1].t;
        if (tL && tR) {
          const crown = cp(0, 1);
          mem(tR, crown, 0.030); mem(tL, crown, 0.030);
          const mid = [(tL[0] + tR[0]) / 2, (tL[1] + tR[1]) / 2 + 0.03,
                       (tL[2] + tR[2]) / 2];
          mem(mid, crown, 0.024);
        }
      }
      // ---- optional flat cover panels on the truss ----
      if (S.taper.panels) {
        // TAPER-SHELL (the user 23 Nov, the Chinook: "we need a single body for the aft part"): THE COVER IS ONE SHELL, not
        // six boxes. Every corner (the bulkhead's three nodes a side, the roof's middle, the collar's points and the crown)
        // is ONE vertex shared by every panel that meets it, lifted off its tubes along the AVERAGE of those panels' outward
        // normals - so the skin is continuous and its shading runs across the joins; the outer skin is wound outward (the
        // cabin shader darkens a back face whatever the sun), the inner reversed, and walls close only the shell's open
        // edges (at the bulkhead and at the collar). It sits on its tubes: no pull toward each panel's centre.
        const TR = 0.015, th = 0.004;      // the tube's radius under it; the sheet's thickness
        const A = NS[1], B = NS['-1'];
        const quads = [];
        const crown = cp(0, 1);
        if (A.t && A.w) quads.push([A.t, A.w, cp(1.571, 1), cp(0.785, 1)]);
        if (A.w && A.b) quads.push([A.w, A.b, cp(2.356, 1), cp(1.571, 1)]);
        if (B.t && B.w) quads.push([B.t, B.w, cp(1.571, -1), cp(0.785, -1)]);
        if (B.w && B.b) quads.push([B.w, B.b, cp(2.356, -1), cp(1.571, -1)]);
        // the top in two halves meeting at the crown: the top tubes (the ceiling corners and the roof's middle to the
        // rod's crown) rise above a flat top laid to the collar's 45 deg points (TAPER-PANELS, 21 Nov)
        if (A.t && B.t) {
          const topMid = [(A.t[0] + B.t[0]) / 2, (A.t[1] + B.t[1]) / 2 + 0.03, (A.t[2] + B.t[2]) / 2];
          quads.push([topMid, A.t, cp(0.785, 1), crown]);
          quads.push([B.t, topMid, crown, cp(0.785, -1)]);
        }
        if (A.b && B.b) quads.push([B.b, A.b, cp(2.356, 1), cp(2.356, -1)]);
        const keyOf = p => p.map(x => Math.round(x * 1e5)).join(',');
        const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
        // each quad wound OUTWARD (away from the rod's axis through its own centre)
        const faces = quads.map(pts => {
          const cen = [0, 1, 2].map(k => (pts[0][k] + pts[1][k] + pts[2][k] + pts[3][k]) / 4);
          const d1 = [0, 1, 2].map(k => pts[2][k] - pts[0][k]), d2 = [0, 1, 2].map(k => pts[3][k] - pts[1][k]);
          let n2 = norm([d1[1] * d2[2] - d1[2] * d2[1], d1[2] * d2[0] - d1[0] * d2[2], d1[0] * d2[1] - d1[1] * d2[0]]);
          const away = [cen[0], cen[1] - yAxR(cen[2])];
          if (n2[0] * away[0] + n2[1] * away[1] < 0) { n2 = n2.map(x => -x); pts = [pts[0], pts[3], pts[2], pts[1]]; }
          return { pts, keys: pts.map(keyOf), n: n2 };
        });
        // the shared corners: one outer and one inner vertex each, along the mean of their panels' normals
        const corner = new Map();
        for (const f of faces) f.pts.forEach((p, i) => {
          const k = f.keys[i];
          if (!corner.has(k)) corner.set(k, { p, n: [0, 0, 0] });
          const c = corner.get(k); for (let j = 0; j < 3; j++) c.n[j] += f.n[j];
        });
        for (const c of corner.values()) {
          const n = norm(c.n);
          c.o = V.push([c.p[0] + n[0] * (TR + th), c.p[1] + n[1] * (TR + th), c.p[2] + n[2] * (TR + th)]) - 1;
          c.i = V.push([c.p[0] + n[0] * TR, c.p[1] + n[1] * TR, c.p[2] + n[2] * TR]) - 1;
        }
        // 'taperPanel' - PART OF THE FUSELAGE (user ruling): fades with the fuselage alpha, culls with the skin, and the
        // fin's deck sweep may root a dorsal on it
        const qi = v => add.push({ v, m: 'taperPanel', fit: 1 });
        const edgeUse = new Map();
        for (const f of faces) for (let e = 0; e < 4; e++) {
          const a = f.keys[e], b2 = f.keys[(e + 1) % 4], k = a < b2 ? a + '|' + b2 : b2 + '|' + a;
          edgeUse.set(k, (edgeUse.get(k) || 0) + 1);
        }
        for (const f of faces) {
          const C = f.keys.map(k => corner.get(k));
          // TAPER-DIAG (the user 23 Nov, the dark trapezoid low aft): a panel's corners are lifted along the mean normals,
          // so its quad is not flat (~6 degrees between its halves on the Chinook's lower flank). A quad is drawn as two
          // triangles fanned from its first corner: the outer [0,1,2,3] split on 0-2, the reversed inner [3,2,1,0] on 3-1
          // - opposite diagonals, so over half of each warped panel the inner skin stood centimetres OUTSIDE the outer
          // one and its back face (the cabin darkening) was what the eye met (the page's raycast through the patch: the
          // back face first, the front 3 mm behind). Both skins now split on the SAME diagonal, as explicit triangles.
          qi([C[0].o, C[1].o, C[2].o]); qi([C[0].o, C[2].o, C[3].o]);   // the outer skin, outward (split on 0-2)
          qi([C[2].i, C[1].i, C[0].i]); qi([C[3].i, C[2].i, C[0].i]);   // the inner, reversed (split on 0-2 too)
          for (let e = 0; e < 4; e++) {                          // walls on the shell's OPEN edges only
            const a = f.keys[e], b2 = f.keys[(e + 1) % 4], k = a < b2 ? a + '|' + b2 : b2 + '|' + a;
            if (edgeUse.get(k) !== 1) continue;
            const ca = corner.get(a), cb = corner.get(b2);
            qi([ca.o, ca.i, cb.i, cb.o]);
          }
        }
      }
    })();
  })();

  // (the original cageResolve-based welded truss is RETIRED — the tube
  // construction is now realized from the plywood skeleton above: same
  // key nodes, member() dispatch, pillar hoops, boom rings + bent
  // longerons. One structure, techniques per section.)

  // ---- dashboard (I2, user recipe verbatim) --------------------------------
  // 1. the windshield bottom line where it meets the fuselage = the mesh
  //    edges shared by 'windshield' and 'waistband' faces (traced, so it
  //    follows base bow / base lift / nose crown by construction);
  // 2. extrude toward the cabin;
  // 3. the extruded row is aligned onto ONE transverse plane (perpendicular
  //    to the long axis) at dashBack aft of the line's aft-most point;
  // 4. extrude + slightly INSET within that plane (the glareshield roll);
  // 5. extrude toward the NOSE by the SAME value (the return lip);
  // 6. merge: the panel presents a FLAT FACE (arc-topped plate, ladder
  //    fill between the two half-chains, flat bottom chord).
  if (I.dash) (() => {
    const link = new Map();                      // vert -> neighbours
    if (m.wsBase && m.wsBase.length) {
      // the cut recorded the base line before separating the glass
      for (const [a, b] of m.wsBase) {
        if (!link.has(a)) link.set(a, []);
        if (!link.has(b)) link.set(b, []);
        link.get(a).push(b); link.get(b).push(a);
      }
    } else if (m.dashRim && m.dashRim.length) {
      // open cockpit (G16): no windshield to trace — the dash references
      // the RECORDED seam (user rule: the bottom-of-waist reference
      // moves the dash down with it). The emitter records the A-pillar
      // stubs + the slope's front arc as dashRim and cageSubdivide
      // propagates it — generic boundary tracing is poisoned here (the
      // door hole merges with the cockpit rim once the roof is gone,
      // and interior sheets carry boundaries of their own).
      for (const [a, b] of m.dashRim) {
        if (!link.has(a)) link.set(a, []);
        if (!link.has(b)) link.set(b, []);
        link.get(a).push(b); link.get(b).push(a);
      }
    } else if (m.openForePil && m.openForePil.length) {
      // WS-008 (the user: "no dashboard on cut-fuselage configs" - the Tiger Moth): an OPEN pilot pit (cpOpen, G3511) has no
      // windshield/waistband edge (its little screen stands free on the decking) and no recorded dashRim, so the panel was
      // silently skipped on every open-pit card (the Tiger Moth, the Stearman, the Camel, the roadster). The base is the
      // FORE coaming arc of the opening the pilot sits in (S.open.pilotAt: the cockpit's, or bay 1's for a rear-seat pilot,
      // the Tiger Moth's), rail to rail through the crown - where the panel stands in an open cockpit;
      // a closed cabin or a pod never records it, so every other build takes the branches it always did
      for (const [a, b] of m.openForePil) {
        if (!link.has(a)) link.set(a, []);
        if (!link.has(b)) link.set(b, []);
        link.get(a).push(b); link.get(b).push(a);
      }
    } else {
      const owners = new Map();                  // edgeKey -> Set(materials)
      for (const f of F) {
        if (f.v.length !== 4) continue;
        if (f.m !== 'windshield' && f.m !== 'waistband') continue;
        for (let e = 0; e < 4; e++) {
          const k = cageEdgeKey(f.v[e], f.v[(e + 1) % 4]);
          if (!owners.has(k)) owners.set(k, new Set());
          owners.get(k).add(f.m);
        }
      }
      for (const [k, mats] of owners) {
        if (!(mats.has('windshield') && mats.has('waistband'))) continue;
        const [a, b] = k.split('_').map(Number);
        if (!link.has(a)) link.set(a, []);
        if (!link.has(b)) link.set(b, []);
        link.get(a).push(b); link.get(b).push(a);
      }
    }
    // DASH-CHAIN (the user 21 Nov: "the dashboard of the velis electro does not show"): the base can come in PIECES - the
    // Electric trainer's is a 9-point chain across the glass and two 2-point stubs at the waist, cut off by an edge the
    // band leaves out - and the walk took the first loose end the map met, a stub: under 5 points, no dash. Every chain
    // is walked and the LONGEST is the base (a base in one piece, every other build's, is the same line as before)
    const walk = start => {
      const ln = [start], sn = new Set([start]);
      for (let v = start; ;) {
        const nx = (link.get(v) || []).find(n => !sn.has(n));
        if (nx == null) break;
        ln.push(nx); sn.add(nx); v = nx;
      }
      return ln;
    };
    const chains = [], took = new Set();
    for (const [v, ns] of link) if (ns.length === 1 && !took.has(v)) { const ln = walk(v); ln.forEach(q => took.add(q)); chains.push(ln); }
    chains.sort((a, b) => b.length - a.length);
    let line = chains[0] || null;
    if (!line) return;
    // ...and a stub whose end lies within 8 cm of the line's end is the same base across the missing edge: joined, so
    // the dash runs the glass's whole width (the trainer's stubs: 4.7 cm off)
    for (let more = true; more && chains.length > 1;) {
      more = false;
      for (let ci = 1; ci < chains.length; ci++) {
        const c = chains[ci];
        if (!c) continue;
        const d = (i, j) => Math.hypot(V[i][0] - V[j][0], V[i][1] - V[j][1], V[i][2] - V[j][2]);
        const L0 = line[0], L1 = line[line.length - 1], c0 = c[0], c1 = c[c.length - 1];
        const opts = [[d(L1, c0), () => line.concat(c)], [d(L1, c1), () => line.concat(c.slice().reverse())],
                      [d(L0, c1), () => c.concat(line)], [d(L0, c0), () => c.slice().reverse().concat(line)]];
        opts.sort((a, b) => a[0] - b[0]);
        if (opts[0][0] < 0.08) { line = opts[0][1](); chains[ci] = null; more = true; }
      }
    }
    if (line.length < 5) return;
    const base = line.map(vi => V[vi].slice());
    // PERFECT FIT at the glass (user ruling): the dash top edge stays
    // VERBATIM on the traced windshield base line — the old global tuck
    // opened a gap there. The tuck is PROGRESSIVE instead: zero at the
    // base row, full on the flattened outline and everything behind and
    // below it, so the body still clears the skin at the fold and under
    // the waist while the glareshield seals against the glass exactly.
    const TUCK = 0.008;
    const baseT = base.map(p => [
      p[0] - Math.sign(p[0]) * Math.min(Math.abs(p[0]), TUCK), p[1], p[2]]);
    const back = Math.max(0.005, I.dashBack || 0.05);
    const lip = Math.max(0.005,
      (I.dashLip != null ? I.dashLip : I.dashInset) || 0.035);
    const dep = Math.max(0.02, I.dashDepth || 0.35);
    let zP = 1e9;
    for (const p of base) zP = Math.min(zP, p[2]);
    zP -= back;
    const zF = zP + lip;
    let yB = 1e9;
    for (const p of base) yB = Math.min(yB, p[1]);
    yB -= dep;
    // the panel OUTLINE in the transverse plane: the flattened base arc
    // extended by vertical side drops to the flat bottom line — the roll
    // and lip border wraps the sides. The side chains exclude the arc end
    // (shared corner point).
    const NL = base.length;
    const NS = 3;
    const bL = base[0], bR = base[NL - 1];
    const bLT = baseT[0], bRT = baseT[NL - 1];
    // THE BOTTOM CORNERS ARE FILLETED (G365, the user: "dash plate bottom
    // corners low-poly, smooth"): the side chain met the bottom chord at a
    // right angle, and two subdivisions of a right angle is a four-segment
    // chamfer. An arc of KC segments, radius RC (2.5 lips, capped by the
    // drop; `dashCorner` overrides), rounds the corner before subdivision.
    // Every side point carries its own height fraction t, so the anchor
    // chain below lerps to it exactly as the straight chain did — the
    // strips stay rectangles, and no fan or lid appears (the G26 rule).
    const KC = 4;
    const RC = Math.max(0, Math.min(2.5 * lip, 0.3 * Math.min(bL[1] - yB, bR[1] - yB),
                                    I.dashCorner != null ? +I.dashCorner : 1e9));
    const sideChain = (bt, by) => {           // bottom -> top, the base corner excluded: [x, y, t]
      const out = [], sgn = Math.sign(bt) || 1;   // the arc bends toward the centreline
      if (RC > 1e-4) for (let k = 0; k <= KC; k++) {
        const a = Math.PI / 2 * k / KC;
        out.push([bt - sgn * (RC - RC * Math.sin(a)), yB + RC - RC * Math.cos(a)]);
      } else out.push([bt, yB]);
      const y0 = out[out.length - 1][1];
      for (let j = 1; j < NS; j++) out.push([bt, y0 + (by - y0) * j / NS]);
      return out.map(p => [p[0], p[1], (p[1] - yB) / Math.max(1e-9, by - yB)]);
    };
    // THE ARCH (G3340, DASH-REDESIGN; the user, 18 Oct: "1 mesh for the
    // dash/black part, including the lip, but basically like an arch, and
    // the flat front panel"). `dashStyle 1` keeps the top and the face —
    // the glareshield sealed on the glass line, the roll, the lip, the flat
    // plate — and rebuilds the SIDES and the BOTTOM the way a light
    // aeroplane's panel is hung: two cheeks down the cabin walls with a
    // STRAIGHT VERTICAL forward edge, set just past the cabin's front post
    // so no gap shows beside it, and NO BOTTOM — the volume under and
    // behind the plate is open, so a nose tank stands there. The legs
    // reach a side rail, the floor or only the plate's bottom
    // (`dashLegs`), follow the wall where the section turns in, and stop
    // short of a doorway rather than cover it. `dashStyle 0` is the box
    // every build saved before it carries (cageFromSpec's migration).
    const ARCH = Math.round(+I.dashStyle || 0) === 1;
    // the plate's bottom: the box's own bottom line (with no box floor there
    // is no black border under it, so the plate takes that lip - the panel
    // never has less room on the arch than it had on the box)
    const yPlate = yB;
    let zFront = 0, yFoot = yPlate, zAftLow = zP;
    const xLeg = [null, null];                // per side (0 left, 1 right): y -> |x| of the cheek
    let frontX = p => p[0];                   // the forward edge's x at a point (the arch: inside the wall there)
    const sideSign = si => Math.sign(si ? bRT[0] : bLT[0]) || (si ? -1 : 1);
    if (ARCH) {
      const bLz = Math.max(bL[2], bR[2]);
      const xW = Math.min(Math.abs(bLT[0]), Math.abs(bRT[0]));
      const MB = MEMB || [];
      // the front post: the near-vertical members at the wall around the
      // base corner's station — the cheek's forward edge stands just past
      // their forward face (a frame with none: the base corner itself)
      let zPil = -Infinity;
      for (const mb of MB) {
        const a = mb.a, b = mb.b, r = mb.r || 0;
        if (Math.abs(a[0]) < xW - 0.12 || Math.abs(b[0]) < xW - 0.12) continue;
        const dx = Math.abs(b[0] - a[0]), dy = Math.abs(b[1] - a[1]), dz = Math.abs(b[2] - a[2]);
        if (!(dy > 1.5 * Math.max(dx, dz))) continue;
        if (Math.max(a[1], b[1]) < yB - 0.5 || Math.min(a[1], b[1]) > bL[1]) continue;
        for (const p of [a, b]) if (p[2] >= zP && p[2] <= bLz + 0.25) zPil = Math.max(zPil, p[2] + r);
      }
      zFront = Math.min(bLz + 0.25, Math.max(bLz, zPil + 0.004));
      // the wall: the outermost skin at (y, z), per side — the faces near
      // the cheek, cut by the plane z and the line y
      const nearF = [];
      for (const f of F) {
        if (!f.v || f.v.length < 3) continue;
        let zl = 1e9, zh = -1e9, xo = 0;
        for (const vi of f.v) { const q = V[vi]; zl = Math.min(zl, q[2]); zh = Math.max(zh, q[2]); xo = Math.max(xo, Math.abs(q[0])); }
        if (zh < zP - 0.1 || zl > zFront + 0.1 || xo < 0.4 * xW) continue;
        nearF.push(f);
      }
      const wallAt = (s, y, z) => {
        let xb = -Infinity;
        for (const f of nearF) for (let i = 1; i + 1 < f.v.length; i++) {
          const T3 = [V[f.v[0]], V[f.v[i]], V[f.v[i + 1]]], seg = [];
          for (let e = 0; e < 3; e++) {
            const p = T3[e], q = T3[(e + 1) % 3];
            if ((p[2] - z) * (q[2] - z) < 0) { const t = (z - p[2]) / (q[2] - p[2]); seg.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]); }
          }
          if (seg.length !== 2 || (seg[0][1] - y) * (seg[1][1] - y) > 0 || seg[0][1] === seg[1][1]) continue;
          const t = (y - seg[0][1]) / (seg[1][1] - seg[0][1]), x = s * (seg[0][0] + t * (seg[1][0] - seg[0][0]));
          if (x > xb) xb = x;
        }
        return xb;
      };
      const zSpan = () => [zAftLow, (zAftLow + zFront) / 2, zFront];
      // (sides by the base corners' own signs: base[0], the chain's first
      // side, is +x on these cages, and nothing here should assume it)
      const legX = (si, y) => {
        const s = sideSign(si), x0 = Math.abs(si ? bRT[0] : bLT[0]);
        let w = Infinity;
        for (const z of zSpan()) { const xw = wallAt(s, y, z); if (isFinite(xw)) w = Math.min(w, xw - TUCK); }
        return Math.min(x0, w);
      };
      // where the legs end: a side rail (the highest longitudinal member at
      // the wall at or below the plate), the floor (the lowest such member,
      // else the cabin's floor line), or the plate's own bottom
      const legs = I.dashLegs == null ? 1 : Math.round(+I.dashLegs);
      const rails = [];
      for (const mb of MB) {
        const a = mb.a, b = mb.b, r = mb.r || 0;
        if (Math.abs(a[0]) < xW - 0.2 || Math.abs(b[0]) < xW - 0.2) continue;
        const dx = Math.abs(b[0] - a[0]), dy = Math.abs(b[1] - a[1]), dz = Math.abs(b[2] - a[2]);
        if (!(dz > 2 * Math.max(dx, dy))) continue;
        if (Math.max(a[2], b[2]) < zP || Math.min(a[2], b[2]) > zFront) continue;
        const top = Math.max(a[1], b[1]) + r;
        if (top <= yPlate + 0.02) rails.push(top);
      }
      const yFloor = rails.length ? Math.min(...rails)
        : (S.cabin && isFinite(S.cabin.floorY) ? S.cabin.floorY : yPlate);
      yFoot = legs === 0 ? yPlate
        : legs === 2 ? yFloor
        : (rails.length ? Math.max(...rails) : yFloor);
      yFoot = Math.min(yFoot, yPlate);
      // a doorway ahead of the plate: the legs below it start at its jamb
      // (the cheek above the plate is the box's, as it always was) — and
      // where that leaves no real leg, the arch ends at the plate
      if (yFoot < yPlate - 1e-6) {
        let zD = -Infinity;
        for (const f of F) {
          if (!f.door) continue;
          for (const vi of f.v) { const q = V[vi]; if (q[1] >= yFoot && q[1] <= yPlate) zD = Math.max(zD, q[2]); }
        }
        if (zD > zP) zAftLow = zD + 0.008;
        if (zFront - zAftLow < 2 * lip) { yFoot = yPlate; zAftLow = zP; }
      }
      // ...and where the wall turns in under the cheek (a rounded belly),
      // the leg stops before it would stand in the footwell
      if (yFoot < yPlate - 1e-6) {
        const st = Math.max(0.01, (yPlate - yFoot) / 24);
        for (let y = yPlate - st; y > yFoot; y -= st)
          if (Math.min(legX(0, y), legX(1, y)) < 0.85 * xW) { yFoot = Math.min(yPlate, y + st); break; }
      }
      // the forward edge stands ahead of the base corner, where the deck
      // and the flank may already be turning in: each of its points is
      // held inside the wall at its own height and station
      frontX = (p) => {
        const s = Math.sign(p[0]) || 1, xw = wallAt(s, p[1], zFront);
        return isFinite(xw) ? s * Math.min(Math.abs(p[0]), xw - TUCK) : p[0];
      };
      xLeg[0] = y => y >= yPlate - 1e-9 ? Math.abs(bLT[0]) : legX(0, y);
      xLeg[1] = y => y >= yPlate - 1e-9 ? Math.abs(bRT[0]) : legX(1, y);
    }
    // the arch's side chain, bottom -> top, the base corner excluded:
    // [x, y, t, zAft]. A vertex AT the plate's bottom (the plate's chord
    // starts there), NS steps up to just under the corner — the last one a
    // hair below it, so the forward edge runs straight to the glareshield.
    let nBelow = 0;
    const archChain = (si, by) => {
      const s = sideSign(si), out = [];
      const eps = Math.min(0.3 * lip, 0.25 * (by - yPlate) / NS);
      const hUp = (by - eps - yPlate) / NS;
      nBelow = yFoot < yPlate - 1e-6 ? Math.max(1, Math.round((yPlate - yFoot) / Math.max(1e-6, hUp))) : 0;
      for (let j = 0; j < nBelow; j++) {
        const y = yFoot + (yPlate - yFoot) * j / nBelow;
        out.push([s * xLeg[si](y), y, 0, zAftLow]);
      }
      for (let j = 0; j <= NS; j++) {
        const y = yPlate + hUp * j;
        out.push([s * xLeg[si](y), y, 0, zP]);
      }
      return out;
    };
    const SL = ARCH ? archChain(0, bL[1]) : sideChain(bLT[0], bL[1]);
    const SR = ARCH ? archChain(1, bR[1]) : sideChain(bRT[0], bR[1]);
    const NSL = SL.length;                    // the left chain's length (the crown indexes past it)
    const O = [];
    for (const p of SL) O.push([p[0], p[1], p[3] != null ? p[3] : zP]);
    for (let i = 0; i < NL; i++) O.push([baseT[i][0], baseT[i][1], zP]);
    for (let k = SR.length - 1; k >= 0; k--) O.push([SR[k][0], SR[k][1], SR[k][3] != null ? SR[k][3] : zP]);
    // DASH CROWN (G26.4, user: real panels RISE from the windshield
    // line in the middle — the face reads as a circle segment, not a
    // horizontal extrusion). The OUTLINE's top arc lifts by an eased
    // centre bump — zero at the corners, so the side chains still
    // meet it — while the glareshield keeps sealing on the traced
    // base row and simply ladders up to the raised face. The panel
    // sits dashBack AFT of the glass base, where the windshield has
    // already risen, so the crown has headroom by construction.
    const CRN = I.dashCrown || 0;
    if (CRN > 0) for (let i = 0; i < NL; i++) {
      const u = i / Math.max(1, NL - 1);
      O[NSL + i][1] += CRN * Math.pow(Math.sin(Math.PI * u), 1.5);
    }
    const NX = O.length;
    // in-plane inset of the full outline (normals toward the interior)
    let yTop = -1e9;
    for (const p of base) yTop = Math.max(yTop, p[1]);
    const cen = [0, (yB + yTop) / 2];
    // (9 Dec, the stock Chinook's own file: a panel whose sides stand 3.4 cm under a 3.5 cm lip. Inset by the whole lip
    // from its bottom and its top, the border crossed itself and the face plate folded - the box's 60 cm2 of 314 wound
    // backwards. The in-plane inset is held under half the sides' height; on a panel whose sides stand over twice the
    // lip - every other build - it is the lip, byte for byte. The forward lip's depth is the lip still)
    const lipIn = Math.min(lip, 0.48 * Math.max(1e-4, Math.min(bL[1] - yB, bR[1] - yB)));
    const O1 = O.map((p, i) => {
      const a = O[Math.max(0, i - 1)], b = O[Math.min(NX - 1, i + 1)];
      let nx = -(b[1] - a[1]), ny = b[0] - a[0];
      const l = Math.hypot(nx, ny) || 1;
      nx /= l; ny /= l;
      if (nx * (cen[0] - p[0]) + ny * (cen[1] - p[1]) < 0) { nx = -nx; ny = -ny; }
      return [p[0] + nx * lipIn, p[1] + ny * lipIn, p[2]];
    });
    // (the arch's leg-top sample sits a hair under the glareshield's corner,
    // so the forward edge runs straight up to it; the inset contour there is
    // the corner's own - the leg top's inset would land past it and fold the
    // lip and the plate - so the two inset points are one, and the strips
    // between them close to triangles)
    // ...and down the legs the inset is straight inboard, so a leg that
    // leans in with a turning wall below the plate cannot tilt the plate's
    // bottom chord off the height the box had it at
    if (ARCH) {
      for (let i = 0; i < NSL - 1; i++) {
        const sl = Math.sign(O[i][0]) || 1, sr = Math.sign(O[NX - 1 - i][0]) || -1;
        O1[i] = [O[i][0] - sl * lip, O[i][1], O[i][2]];
        O1[NX - 1 - i] = [O[NX - 1 - i][0] - sr * lip, O[NX - 1 - i][1], O[NX - 1 - i][2]];
      }
      // (9 Dec, the stock Chinook's own file: a shallow panel - 3.4 cm from the plate's bottom chord to the corner, under
      // its 3.5 cm lip - packs the legs' samples into those 3.4 cm, and the glareshield's inset contour, a lip under the
      // corner, ran BELOW the leg's top samples: each half of the lip path went down, back up and down again, the face
      // plate's ladder rungs crossed and the plate folded over itself (12 strips wound backwards, 11 cm2). The inset
      // stands no lower than the leg's top sample, each side; where it already does - a panel deeper than its lip -
      // nothing moves)
      if (NSL >= 2) {
        const yL = O1[NSL - 2][1], yR = O1[NX - NSL + 1][1];
        for (let i = NSL; i < NSL + NL; i++) {
          const yS = O[i][0] > 0 === O[0][0] > 0 ? yL : yR;
          if (O1[i][1] < yS) O1[i][1] = yS;
        }
      }
      O1[NSL - 1] = O1[NSL].slice(); O1[NSL + NL] = O1[NSL + NL - 1].slice();
    }
    // (9 Dec, the same Chinook's BOX: its bottom corners' arcs, a corner radius under the lip, inset up past the side's
    // lowest samples - again a half of the lip path that climbs on its way down, and the face plate's rungs crossed: 20
    // of its 300 cm2 wound backwards. The face plate's ladder runs each half from the crown down to the bottom chord, so
    // each half of the inset contour descends: no sample above the one before it. A contour that already descends -
    // every panel deeper than its lip - is untouched, byte for byte)
    {
      let iTop = 0;
      O1.forEach((p, i) => { if (p[1] > O1[iTop][1]) iTop = i; });
      for (let i = iTop - 1; i >= 0; i--) if (O1[i][1] > O1[i + 1][1]) O1[i][1] = O1[i + 1][1];
      for (let i = iTop + 1; i < NX; i++) if (O1[i][1] > O1[i - 1][1]) O1[i][1] = O1[i - 1][1];
    }
    const O2 = O1.map(p => [p[0], p[1], ARCH ? p[2] + lip : zF]);   // forward lip
    // CLOSED SOLID as CONSISTENT GRIDS (user diagnosis: the old side
    // topology anchored every side column to ONE repeated base vertex —
    // a triangle fan — and filled the side panel by laddering a 4-point
    // chain against a 2-point edge, whose middle quad twisted across the
    // panel. CC redistributed those uneven control points differently at
    // every level, so the corner crawled until faces crossed. Now every
    // column gets a REAL anchor: arc columns anchor to the base line,
    // side columns anchor to the FORWARD EDGE sampled at the SAME
    // heights as the outline side chain — every strip quad is a clean
    // rectangle, the front return is a grid matched to that sampling,
    // and no fans or lids exist at all.)
    const vid = new Map();
    const pid = p => {
      const k = p[0].toFixed(9) + ',' + p[1].toFixed(9) + ',' + p[2].toFixed(9);
      if (!vid.has(k)) vid.set(k, V.push([p[0], p[1], p[2]]) - 1);
      return vid.get(k);
    };
    // the side anchor chain lerps x exactly like the return grid rows do
    // (identical formula = float-identical seam points)
    const zPillA = (bL[2] + bR[2]) / 2 + 0.15;
    // G365: one anchor per side point, at that point's own height fraction
    const anchorAt = (bT, b, t) => [bT[0] + (b[0] - bT[0]) * t,
                                    yB + (b[1] - yB) * t,
                                    zPillA + (b[2] - zPillA) * t];
    const anchor = [];
    // (the arch's forward edge: every side point straight out at zFront)
    for (const p of SL) anchor.push(ARCH ? [frontX(p), p[1], zFront] : anchorAt(bLT, bL, p[2]));
    for (let i = 0; i < NL; i++) anchor.push(base[i]);
    for (let k = SR.length - 1; k >= 0; k--) anchor.push(ARCH ? [frontX(SR[k]), SR[k][1], zFront] : anchorAt(bRT, bR, SR[k][2]));
    const aid = anchor.map(pid);
    const oid = O.map(pid), o1id = O1.map(pid), o2id = O2.map(pid);
    // the back-bottom edge is FLAT (user ruling): one straight
    // transverse line at the window-pillar station — the hidden return
    // face morphs from the curved glass base down to it (worst case,
    // that back face can be deleted entirely, as IRL)
    // pulled toward the nose past the window pillar (user spec: the
    // back face must cross the pillar so no gap shows beside it)
    const zPill = (bL[2] + bR[2]) / 2 + 0.15;
    const R5 = ARCH ? [] : base.map((p, i) => pid([baseT[i][0], yB, zPill]));
    const dashStart = add.length;
    // TWO MATERIALS ON ONE DASHBOARD (2026-09-04, the user: "the dashboard
    // ... 1 for the flat face facing the pilot, and one for the rest,
    // including the lip"). The split is GEOMETRY, not a texture mask, for the
    // same reason the firewall's fireproof sheet below is: the recessed FACE
    // PLATE (the ladder over the forward lip path) is the metal facia the
    // instruments are cut into, and everything round it — the glareshield,
    // the flat side panels, the border roll, the lip wall that steps down to
    // the plate, and the box bottom — is the padded shell. `mat` names which
    // is being emitted; it is the only state these three helpers carry, and
    // the material rides `f.m` through orientCage, the crease compaction and
    // both subdivisions (cageSubdivide copies `m`), so the boundary is the
    // one the lip path is already creased on.
    let mat = 'dash';
    const quad = (a, b, c, d) => {
      const u = new Set([a, b, c, d]);
      if (u.size < 3) return;
      if (u.size === 3) {                 // true triangle, cyclic order kept
        const vv = [];
        for (const x of [a, b, c, d]) if (!vv.includes(x)) vv.push(x);
        add.push({ v: vv, m: mat });
      } else add.push({ v: [a, b, c, d], m: mat });
    };
    const strip = (A, B) => {
      for (let i = 0; i + 1 < A.length; i++)
        quad(A[i], A[i + 1], B[i + 1], B[i]);
    };
    const ladder = (A, B) => {             // proportional resample fill
      const K = Math.max(A.length, B.length) - 1;
      for (let k = 0; k < K; k++) {
        const a0 = Math.round(k * (A.length - 1) / K),
              a1 = Math.round((k + 1) * (A.length - 1) / K),
              b0 = Math.round(k * (B.length - 1) / K),
              b1 = Math.round((k + 1) * (B.length - 1) / K);
        quad(A[a0], A[a1], B[b1], B[b0]);
      }
    };
    strip(aid, oid);           // flat side panels + glareshield, one strip
    strip(oid, o1id);                               // border roll
    strip(o1id, o2id);                              // lip
    // face plate: ladder between the two halves of the lip path split at
    // the crown — the final rung is the flat bottom chord
    let iC = 0;
    O2.forEach((p, i) => { if (p[1] > O2[iC][1]) iC = i; });
    // (the arch's plate stops at its own bottom chord: the legs' lips run
    // on below it, and between them there is nothing)
    const iBL = ARCH ? nBelow : 0, iBR = NX - 1 - iBL;
    const cA = [], cB = [];
    for (let i = iC; i >= iBL; i--) cA.push(o2id[i]);
    for (let i = iC; i <= iBR; i++) cB.push(o2id[i]);
    mat = 'dashFace'; ladder(cA, cB); mat = 'dash';
    // bottom: ladder between the aft chain (outer corner -> roll corner ->
    // lip corner -> chord -> mirrored) and the under-base line — the BOX's
    // only; the arch is open underneath
    if (!ARCH)
      ladder([oid[0], o1id[0], o2id[0], o2id[NX - 1], o1id[NX - 1],
              oid[NX - 1]], R5);
    // THE FRONT RETURN IS GONE (user ruling, option reserved at
    // e933ae5): the morph face joining the straight back-bottom line
    // to the curved base arc does not exist on a real dashboard and no
    // longer exists here — the dash is OPEN at the nose side, as IRL.
    // The new boundary chains (the base line and the back-bottom line)
    // both carry MAX crease, so the open edges hold their polylines
    // through CC; materials render DoubleSide, so the open back reads
    // fine from every reasonable viewpoint (and the firewall hides it).
    // coherent windings + outward, on this component only
    orientCage({ V, F: add.slice(dashStart) });
    // ROUNDED EDGES (user ruling): the dash goes through the SAME
    // crease-CC machinery as the cage — sharp edges are auto-tagged by
    // DIHEDRAL (> ~30 deg) with dashCrease weight and the closed solid is
    // subdivided twice, so lips, insets and the 90-degree extrusions
    // become properly rounded corners with clean shading. The control
    // solid is compacted into its own submesh, subdivided, merged back.
    const dc = I.dashCrease != null ? I.dashCrease : 1.5;
    const faces = add.splice(dashStart);
    const used = new Map();
    const sv = [];
    for (const f of faces) f.v = f.v.map(vi => {
      if (!used.has(vi)) { used.set(vi, sv.length); sv.push(V[vi].slice()); }
      return used.get(vi);
    });
    // EXPLICIT CREASE LOOPS ONLY (user ruling after the lip-height
    // threshold find: the dihedral auto-crease flipped edges as the lip
    // size crossed ~0.025 and the crease graph changed — dynamic
    // affectation is out). Exactly THREE continuous paths carry crease:
    // the outer lip (outline), the inset lip (roll inner edge) and the
    // inner lip (face edge). Nothing else — every crease vertex holds
    // exactly 2 sharp edges, no crossings can exist, and corners turn as
    // smooth crease curves. Deterministic at every lip size.
    const E2 = new Map();
    const tagPath = (ids2, w) => {
      for (let i = 0; i + 1 < ids2.length; i++) {
        const a = used.get(ids2[i]), b = used.get(ids2[i + 1]);
        if (a != null && b != null && a !== b)
          E2.set(cageEdgeKey(a, b), w);
      }
    };
    // BACK / STRUCTURAL loops at MAX crease (user diagnosis: position-
    // pinning cannot survive CC — the uncreased base row was pulled off
    // the glass line, the gap. Weight 3 keeps a chain exactly on its
    // polyline at every displayed level): the base line, the under-base
    // return, the outer outline. The lip pair keeps the adjustable
    // dashCrease rounding.
    if (ARCH) {
      // THE ARCH'S EDGES: the base line, the outer outline (the legs' aft
      // edges with it), the two straight forward edges, the legs' open
      // feet, the lips' open forward edge under the plate and the plate's
      // bottom chord all hold their lines at max crease; the roll and the
      // lip keep the adjustable rounding, as on the box
      tagPath(aid.slice(NSL, NSL + NL), 3);
      tagPath(oid, 3);
      tagPath(o1id, dc); tagPath(o2id, dc);
      tagPath(aid.slice(0, NSL + 1), 3);
      tagPath(aid.slice(NSL + NL - 1), 3);
      tagPath([aid[0], oid[0], o1id[0], o2id[0]], 3);
      tagPath([aid[NX - 1], oid[NX - 1], o1id[NX - 1], o2id[NX - 1]], 3);
      tagPath(o2id.slice(0, iBL + 1), 3);
      tagPath(o2id.slice(iBR), 3);
      tagPath([o2id[iBL], o2id[iBR]], 3);
    } else {
    tagPath(aid.slice(NS, NS + NL), 3);   // the base line (arc anchors)
    tagPath(R5, 3); tagPath(oid, 3);
    tagPath(o1id, dc); tagPath(o2id, dc);
    // THE BOTTOM IS A BOX (user ruling: no rounding — the dash
    // protrudes STRAIGHT toward the nose): vertical front corners
    // (the side anchor chains) and the bottom-side edges at max crease.
    // Their meeting vertices hold >= 3 sharp edges = true box corners
    // (pins on straight lines are exact, per the crease law).
    tagPath(aid.slice(0, NS + 1), 3);              // left front corner
    const rc = [];
    for (let j = NX - 1; j >= NS + NL - 1; j--) rc.push(aid[j]);
    tagPath(rc, 3);                                // right front corner
    tagPath([oid[0], R5[0]], 3);                   // bottom-side edges
    tagPath([oid[NX - 1], R5[NL - 1]], 3);
    }
    let sm = { V: sv, F: faces, E: E2 };
    // the arch's feet are true corners: the forward edge and the lip's
    // open edge each meet the foot with no third edge to crease, so they
    // are pinned by vertex weight through both levels (G21 §5's knob)
    if (ARCH) {
      // (and the forward edge's top, under the glareshield's corner: the
      // edge stays one straight line right up to it)
      const pins = [aid[0], aid[NX - 1], o2id[0], o2id[NX - 1], aid[NSL - 1], aid[NSL + NL]]
        .map(i => used.get(i)).filter(i => i != null);
      if (pins.length) sm.VW = new Map(pins.map(i => [i, 3]));
    }
    sm = cageSubdivide(cageSubdivide(sm));
    const off = V.length;
    for (const p of sm.V) V.push(p);
    for (const f of sm.F) add.push({ v: f.v.map(i => i + off), m: f.m });
    // the arch, published (cage units) for what hangs off the dash: the
    // plate's bottom is the band's bottom (the box's `dashLip`), not the
    // legs' feet
    m.dashArch = ARCH ? { yPlate, yB, yFoot, zFront, zP, zAftLow, yEdge: SL[NSL - 1][1] } : null;
  })();

  // ---- firewall ------------------------------------------------------------
  // an inboard copy of every marked aperture-cap face (engine nose grid,
  // pusher tail disc) — the cabin's forward view ends on a wall instead
  // of the cap's backface. capFace marks are set at emission and survive
  // subdivision.
  // the fire plate is a CLOSED SOLID now (user): front sheet at the
  // group's offset, back sheet 5 mm inboard (the boom-web thickness),
  // rim wall on the cap-grid boundary. The NOSE plate sits slightly
  // PROUD of the aperture plane (the old inboard setback overlapped
  // the liner rim walls once the cap skin was dropped); the pusher
  // tail disc keeps its skin, so its plate stays tucked behind it.
  //
  // THE ENGINE SIDE IS ITS OWN SURFACE (2026-09-03, the user: "add the
  // fireproof material to the engine side of the firewall, and ensure to
  // have a small border around this, on the contour of the firewall section,
  // acting like a small joint/sealant between the fireproof surface and the
  // rest of the firewall and fuselage"). A real firewall is a structural
  // panel with a sheet of stainless or aluminised foil on the hot side of it,
  // and the foil stops short of the flange so the seam can be sealed — so
  // this is three materials on one plate and the split is GEOMETRY, not a
  // texture mask: the front sheet is INSET from the plate's own outline by
  // the seal width and is `fireProof` (AEROSKIN's `fire` role), the band that
  // fills the gap is `fireSeal` (a rubber bead, like every rim joint on this
  // aeroplane), and the outline, the rim wall and the back sheet stay
  // `firewall` — the panel the foil is bolted to. Both apertures get it: on a
  // pusher the hot side is the aft one, and it is the same face of the plate
  // (the cap's own winding) either way.
  //
  // THE INSET IS AN IN-PLANE OFFSET OF THE BOUNDARY LOOP, not a scale about
  // the centroid — a scaled outline gives a band that is wide where the plate
  // is wide and narrow where it is narrow, which is not a seal. Each boundary
  // EDGE has an inward normal cross(n, e) — n the plate normal there, e the
  // edge — and the vertex between two of them takes their mitre, so the band
  // holds one width all the way round including at the cap grid's corners
  // (see the mitre note below, which records what it was before). The plate's
  // centroid settles the SIGN of each edge normal and nothing else.
  if (I.fire) (() => {
    const nose = [], rear = [];
    F.forEach((f, i) => {
      if (!f.capFace || f.v.length !== 4) return;
      let cz = 0;
      for (const vi of f.v) cz += V[vi][2] / f.v.length;
      (cz >= zPax0 ? nose : rear).push(i);
    });
    const FTH = 0.005;
    const SW = Math.max(0, +I.sealW || 0);
    const SEAL = SW > 1e-4;
    const plate = (fis, d0) => {
      if (!fis.length) return;
      const vN = new Map();
      for (const fi of fis) {
        const p = F[fi].v.map(i2 => V[i2]);
        const u = [p[2][0]-p[0][0], p[2][1]-p[0][1], p[2][2]-p[0][2]];
        const w = [p[3][0]-p[1][0], p[3][1]-p[1][1], p[3][2]-p[1][2]];
        const n = [u[1]*w[2]-u[2]*w[1], u[2]*w[0]-u[0]*w[2],
                   u[0]*w[1]-u[1]*w[0]];
        for (const vi of F[fi].v) {
          const s = vN.get(vi) || [0, 0, 0];
          vN.set(vi, [s[0]+n[0], s[1]+n[1], s[2]+n[2]]);
        }
      }
      // the boundary: an edge one face owns is on the outline, and the
      // outline is what both the rim wall and the seal are built on
      const eCnt = new Map(), eDir = new Map();
      for (const fi of fis) {
        const f = F[fi];
        for (let e = 0; e < 4; e++) {
          const a = f.v[e], b = f.v[(e + 1) % 4];
          const k = cageEdgeKey(a, b);
          eCnt.set(k, (eCnt.get(k) || 0) + 1);
          if (!eDir.has(k)) eDir.set(k, [a, b]);
        }
      }
      // ...and the step each boundary vertex takes inward, once.
      // PER EDGE FIRST, THEN MITRED AT THE VERTEX. The step cannot be
      // "SW along the bisector": at the cap grid's corners (the outline turns
      // 90 degrees where the side chain meets the top edge) that leaves the
      // band SW*cos45 = 0.71*SW wide there — measured 12.8 mm for an 18 mm
      // seal before this was mitred. The offset that holds SW against BOTH
      // edges is the standard mitre SW*(n1+n2)/(1+n1.n2), which degenerates
      // to SW*n on a straight run and is clamped at 3*SW so a cusp cannot
      // throw a vertex across the plate.
      const inw = new Map();
      if (SEAL) {
        const C = [0, 0, 0];
        let cn = 0;
        for (const fi of fis) for (const vi of F[fi].v) {
          C[0] += V[vi][0]; C[1] += V[vi][1]; C[2] += V[vi][2]; cn++;
        }
        C[0] /= cn || 1; C[1] /= cn || 1; C[2] /= cn || 1;
        const eN = new Map();               // boundary vertex -> its edges' inward normals
        for (const [k, c] of eCnt) {
          if (c !== 1) continue;
          const [a, b] = eDir.get(k);
          const e = [V[b][0]-V[a][0], V[b][1]-V[a][1], V[b][2]-V[a][2]];
          const nA = vN.get(a), nB = vN.get(b);
          const n = [nA[0]+nB[0], nA[1]+nB[1], nA[2]+nB[2]];
          let d = [n[1]*e[2]-n[2]*e[1], n[2]*e[0]-n[0]*e[2],
                   n[0]*e[1]-n[1]*e[0]];
          const l = Math.hypot(d[0], d[1], d[2]);
          if (!(l > 1e-12)) continue;
          d = [d[0]/l, d[1]/l, d[2]/l];
          const mid = [(V[a][0]+V[b][0])/2, (V[a][1]+V[b][1])/2,
                       (V[a][2]+V[b][2])/2];
          if (d[0]*(C[0]-mid[0]) + d[1]*(C[1]-mid[1]) + d[2]*(C[2]-mid[2]) < 0)
            d = [-d[0], -d[1], -d[2]];
          for (const vi of [a, b]) {
            if (!eN.has(vi)) eN.set(vi, []);
            eN.get(vi).push(d);
          }
        }
        for (const [vi, ds] of eN) {
          let d = ds[0];
          if (ds.length === 2) {                  // the mitre
            const dot = ds[0][0]*ds[1][0] + ds[0][1]*ds[1][1] + ds[0][2]*ds[1][2];
            const k2 = Math.max(0.3, 1 + dot);
            d = [(ds[0][0]+ds[1][0])/k2, (ds[0][1]+ds[1][1])/k2,
                 (ds[0][2]+ds[1][2])/k2];
          } else if (ds.length > 2) {             // a non-manifold outline: average
            const s = [0, 0, 0];
            for (const q of ds) { s[0] += q[0]; s[1] += q[1]; s[2] += q[2]; }
            const sl = Math.hypot(s[0], s[1], s[2]) || 1;
            d = [s[0]/sl, s[1]/sl, s[2]/sl];
          }
          const l = Math.hypot(d[0], d[1], d[2]);
          if (!(l > 1e-9)) continue;              // degenerate: stay on the outline
          const g = SW * Math.min(1, 3 / l);      // the mitre clamp
          inw.set(vi, [d[0]*g, d[1]*g, d[2]*g]);
        }
      }
      // three rings on one plate: pF the inset front sheet, pR the outline at
      // the same offset (rim wall top, seal band outer edge), pB the back
      // sheet. With no seal pR IS pF — the outline and the sheet coincide,
      // which is the geometry this pass emitted before the seal existed.
      const pF = new Map(), pB = new Map();
      const pR = SEAL ? new Map() : pF;
      const of2 = (vi, d, mp, ins) => {
        if (!mp.has(vi)) {
          const n = vN.get(vi);
          const l = Math.hypot(n[0], n[1], n[2]) || 1;
          const w = (ins && inw.get(vi)) || [0, 0, 0];
          mp.set(vi, V.push([V[vi][0]+n[0]/l*d+w[0], V[vi][1]+n[1]/l*d+w[1],
                             V[vi][2]+n[2]/l*d+w[2]]) - 1);
        }
        return mp.get(vi);
      };
      for (const fi of fis) {
        add.push({ v: F[fi].v.map(vi => of2(vi, d0, pF, 1)),
                   m: 'fireProof' });
        add.push({ v: F[fi].v.slice().reverse()
                     .map(vi => of2(vi, d0 - FTH, pB)), m: 'firewall' });
      }
      for (const [k, c] of eCnt) {
        if (c !== 1) continue;
        const [a, b] = eDir.get(k);
        // the seal band fills the gap the inset opened, in the plate's own
        // plane and wound with the front sheet so it shares its normal
        if (SEAL)
          add.push({ v: [of2(a, d0, pF, 1), of2(a, d0, pR),
                         of2(b, d0, pR), of2(b, d0, pF, 1)], m: 'fireSeal' });
        add.push({ v: [of2(b, d0, pR), of2(a, d0, pR),
                       of2(a, d0 - FTH, pB), of2(b, d0 - FTH, pB)],
                   m: 'firewall' });
      }
    };
    plate(nose, 0.008);
    plate(rear, -0.012);
  })();

  // THE ENGINE NOSE OPENS (user): the firewall closes the bay now, so
  // the aperture-cap skin faces at the NOSE are dropped — the opening
  // shows the firewall, as the real assembly would. Aero noses carry no
  // capFace marks (nothing to drop); the pusher tail disc (also
  // capFace-marked) is kept — only the front opens.
  // CABIN-INTERIOR (T1/T2, the user 2-3 Nov: the cabin's top "is currently a box ... let's really target the top
  // half, what you see through windows"): THE HEADLINER AND THE UPPER WALL TRIM, split off the liner's visible face
  // inside the cabin (the pilot and passenger sections, zNose0 back to the passenger ring - or, with none, the aft
  // edge of the side glass). A ceiling face (its inward normal at least 0.8 down - the triplanar's ceiling plane
  // dominant, so the channels never stripe the flank) is the headliner; the rest above the waistband top (the sill
  // line, S.bandY) is the trim panel. Only with the rows on: every build without them keeps its one liner.
  if (I.hdl || I.wall) {
    const LINM = new Set(['plywood', 'cloth', 'composite', 'toele']);
    const SIDEG = new Set(['pilotWindow', 'pasengerWindow', 'drawnPane', 'skyWindows']);
    let zA = zPax0;
    if (!(zA > -1e8)) {
      zA = 1e9;
      for (const f of F) if (SIDEG.has(f.m)) for (const vi of f.v) zA = Math.min(zA, V[vi][2]);
      if (!(zA < 1e8)) zA = zCab0;
    }
    // THE PADDED HEADLINER (CAR-3, 13 Nov; the user: "a real liner engulfs the pillar structure, and adds 5-10 cm of
    // depth ... model the roof liner, because this one does nothing"): hdlDepth > 0 - the cabin's ceiling skin (its
    // inward normal at least 0.8 down, between zA and the windscreen) extruded INTO the cabin as a closed slab hdlDepth
    // deep, starting on the shell's inner face (the composite's skin liner, skinT), in the headliner's material - the
    // roof's hoops and the pillars' heads inside it, its edge a padded step down to the wall trim. Absent / 0 = the
    // recoloured skin liner, as before
    let ceilY = null;                                   // WS-125: the ceiling's lowest height (an aeroplane's padded roof)
    if (I.hdl && I.hdlD > 0) {
      const GLH =new Set(['windshield', 'pilotWindow', 'pasengerWindow', 'drawnPane', 'skyWindows', 'joint', 'doorSeal']);
      const t0 = I.pillars ? (I.skinT > 0 ? I.skinT : (I.shellT || 0.035) * 0.35) : 0;
      const sel = [], hoop = [];
      F.forEach((f, i) => {
        if (!lineable(f) || GLH.has(f.m) || f.paneEdge || f.capFace || f.doorKey) return;   // (WS-084: any polygon)
        const p = f.v.map(k => V[k]);
        const [nx, ny, nz] = polyN(p);
        const cz = p.length === 4 ? (p[0][2] + p[1][2] + p[2][2] + p[3][2]) / 4 : p.reduce((a, q) => a + q[2], 0) / p.length;
        const cy = p.length === 4 ? (p[0][1] + p[1][1] + p[2][1] + p[3][1]) / 4 : p.reduce((a, q) => a + q[1], 0) / p.length;
        // the skin's outward normal points UP on the roof: the cabin sees it from below
        if (cz < zA || cz >= zNose0 || cy < S.bandY) return;
        if (ny / (Math.hypot(nx, ny, nz) || 1) >= 0.8) sel.push(i);
        else if (f.m === 'ceilingLoop' || PM.has(f.m)) hoop.push([i, cy]);
      });
      // the roof hoops' own steps (their sides, near the crown) join the slab: it runs on over each hoop as a padded rib
      // instead of breaking at it - the break left a black slit over every hoop. Below that, THE PILLARS (the user: "a
      // real liner engulfs the pillar structure ... I want to stop seeing the bare metal pillars"): the hoops' descent
      // and the pillar bands from the sill up, a moulded trim (the upper wall trim's material) min(hdlDepth, 5 cm) deep
      let crown = -1e9; for (const i of sel) for (const k of F[i].v) crown = Math.max(crown, V[k][1]);
      // (13 Nov, the user: "at the bottom of the back windows there is some black stuff"): an upward ledge on the rear
      // wall at the sill line passed as ceiling, and its slab hung hdlDepth under it with its aft side IN the skin's
      // plane (the brown headliner fighting the paint under the rear windows). The ceiling is the roof: within 30 cm
      // of its crown
      // (VAN-TOW-2, 23 Nov: these three fixes are the van's - a car's thin shell, t0 0 - and kept to cars: on master's C172 they
      //  moved GATE KNIFE's pinned sheet; an aeroplane's liner is as master draws it)
      // WS-125 (EDITOR-WINS 8, the user 30 Nov, the Cessna: "there is a black bar at the bottom of the back windows"):
      // the same ledge on an aeroplane - the cabin side's shoulder under every side and back window (list:50: |x| 0.7,
      // y 0.43-0.54 under glass whose sill is at 0.44-0.49) passed as ceiling and its padded slab hung under the sill.
      // An aeroplane's roof dips to its windscreen (list:50's padded roof runs down to y 0.81 at the windscreen's
      // corners), so not the van's 30 cm: the ceiling is above HALF the cabin's side, between the sill line (bandY)
      // and the crown. A ledge dropped here keeps its skin's lining, in the wall trim's colour (below)
      const CAR = !!I.car;
      const ceilMin = CAR ? null : (S.bandY + crown) / 2;
      ceilY = ceilMin;
      if (!CAR) for (let j = sel.length - 1; j >= 0; j--) {
        const cy = F[sel[j]].v.reduce((a, k) => a + V[k][1], 0) / F[sel[j]].v.length;
        if (cy < ceilMin) sel.splice(j, 1);
      }
      if (CAR) for (let j = sel.length - 1; j >= 0; j--) {
        const cy = F[sel[j]].v.reduce((a, k) => a + V[k][1], 0) / F[sel[j]].v.length;
        if (cy < crown - 0.3 / (S.FS || 1)) sel.splice(j, 1);
      }
      const pil = [];
      for (const [i, cy] of hoop) {
        if (cy > crown - 0.12) { sel.push(i); continue; }
        // (13 Nov, the user: "there are protruding things at the back"): the rear corner's pillar faces (within 15 cm
        // of the cabin's aft end) fold round the door frame; inset 5 cm they came out through the skin - left bare
        const czF = F[i].v.reduce((a, k) => a + V[k][2], 0) / F[i].v.length;   // (WS-084: an n-gon hoop face too)
        if (CAR && czF < zA + 0.15 / (S.FS || 1)) continue;
        pil.push(i);
      }
      // (13 Nov, the user: "there are protruding things at the back"): the liner closes each piece with an OUTER sheet
      // facing out, LIN_EPS (1.5 mm) under its base - with no shell thickness (t0 0, the van) that is 1.5 mm under the
      // painted skin, and from outside the brown sheet and the skin fought for the depth buffer: jagged dark shards on
      // the rear corners. The base sits a centimetre under the skin instead (the trim's own back, never seen)
      const tB = CAR ? Math.max(t0, 0.01) : t0;
      if (pil.length) { const n1 = add.length;
        liner(pil, tB + Math.min(I.hdlD, 0.05), () => 'cabWall', tB);
        for (let k = n1; k < add.length; k++) { const f = add[k]; if (f.lin && f.m === 'cabWall') { f.v = f.v.slice().reverse(); f.back = 1; } } }
      if (sel.length) {
        const n0 = add.length;
        liner(sel, tB + I.hdlD, () => 'headliner', tB);
        // the slab's UNDERSIDE drawn as the skin liner's copies are (LINER-BACK): the skin's winding, flagged back - the
        // headliner's lit path (a front-facing underside took the interior's shade unlit: a black ceiling)
        for (let k = n0; k < add.length; k++) { const f = add[k]; if (f.lin && f.m === 'headliner') { f.v = f.v.slice().reverse(); f.back = 1; } }
      }
    }
    for (const f of add) {
      if (!f.lin || !LINM.has(f.m) || !lineable(f)) continue;        // (WS-084: the knife's polygons take their colour)
      const p = f.v.map(i => V[i]);
      const [nx, ny, nz] = polyN(p);
      // (LINER-BACK: a back face keeps the skin's winding - its normal is the skin's outward one; the cabin sees -n)
      const ly = (f.back ? -ny : ny) / (Math.hypot(nx, ny, nz) || 1);
      const cy = p.length === 4 ? (p[0][1] + p[1][1] + p[2][1] + p[3][1]) / 4 : p.reduce((a, q) => a + q[1], 0) / p.length;
      const cz = p.length === 4 ? (p[0][2] + p[1][2] + p[2][2] + p[3][2]) / 4 : p.reduce((a, q) => a + q[2], 0) / p.length;
      if (cz < zA || cz >= zNose0) continue;
      // (WS-125: a shoulder under the glass is wall, not ceiling - the slab's own rule above)
      if (I.hdl && ly <= -0.8 && ceilY != null && cy < ceilY) { if (I.wall) f.m = 'cabWall'; }
      else if (I.hdl && ly <= -0.8) f.m = 'headliner';
      else if (I.wall && cy >= S.bandY && ly < 0.5) f.m = 'cabWall';
    }
  }
  let FK = F;
  if (I.fire) FK = F.filter(f => {
    if (!f.capFace) return true;
    let cz = 0;
    for (const vi of f.v) cz += V[vi][2] / f.v.length;
    return cz < zPax0;
  });
  // LINER-BACK: the skin faces a back face lines draw their front only (a copy: the input faces are not ours)
  m.F = (BACKED.size ? FK.map(f => BACKED.has(f) ? Object.assign({}, f, { backed: 1 }) : f) : FK).concat(add);
  m.members = MEMB;
  if (typeof window !== 'undefined') window.CAGE_MEMBERS = MEMB;
  return m;
}

// ---------------------------------------------------------------------------
// WINDOWS — the inset pass (crease mode only; the loop steps stay the
// fit-verified template). Every marked glass quad becomes a picture frame:
// an inner rectangle at margin frameW, recessed by depth along the outward
// normal (negative depth = proud/blown pane), frame band around it in the
// body material, glass inside keeping the zone material. The inner loop is
// creased with crGlass — LOWER weight rounds the window corners under CC,
// which is where the elegant joints come from. Door quads get the same
// structure as a shallow groove that keeps the body material.
// ---------------------------------------------------------------------------
function cageWindows(m, S) {
  const W = S.win;
  if (!W || !(W.frameW > 0)) return m;
  const { V, F } = m;
  const E = m.E || (m.E = new Map());
  const sub = (A, B) => [A[0] - B[0], A[1] - B[1], A[2] - B[2]];
  const nrm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1;
                     return [v[0] / l, v[1] / l, v[2] / l]; };

  // LIMIT-SURFACE COMPENSATION. Corner-pinned vertices stay ON the control
  // cage, but the smooth surface converges INSIDE it — a frame placed at
  // cage positions stands proud on a collapsing rim and the reveal band
  // folds (measured: 148 inverted quads). So the frame rings are placed at
  // the LIMIT position of their boundary vertex (Halstead-Kass-DeRose
  // stencil: L = (n^2 P + 4*sum(edge mids) + sum(face centroids))/(n(n+5)))
  // — the same idea as the dome's comp factor, in the other direction.
  const vEdges = new Map(), vFaces = new Map();
  const seenE = new Set();
  for (const f of F) {
    for (let k = 0; k < f.v.length; k++) {
      const a = f.v[k], b = f.v[(k + 1) % f.v.length];
      const key = cageEdgeKey(a, b);
      if (!seenE.has(key)) {
        seenE.add(key);
        if (!vEdges.has(a)) vEdges.set(a, []);
        if (!vEdges.has(b)) vEdges.set(b, []);
        vEdges.get(a).push(b); vEdges.get(b).push(a);
      }
      if (!vFaces.has(a)) vFaces.set(a, []);
    }
    for (const vi of f.v) vFaces.get(vi).push(f);
  }
  const limitDelta = v => {
    const ne = vEdges.get(v) || [], nf = vFaces.get(v) || [];
    const n = ne.length;
    if (n < 3 || nf.length !== n) return [0, 0, 0];
    const P0 = V[v];
    // crease-aware: a vertex ON a creased rail converges to the B-spline
    // CURVE limit (E1 + 4P + E2)/6 along the rail, not the smooth-surface
    // limit — using the smooth stencil there put the frame rings off the
    // real surface and folded the reveal at exactly the rail corners.
    const sharp = [];
    for (const o of ne) {
      const w = E.get(cageEdgeKey(v, o)) || 0;
      if (w > 0) sharp.push({ o, w });
    }
    if (sharp.length >= 3) return [0, 0, 0];         // corner: pinned
    const L = [0, 0, 0];
    for (const o of ne) {
      L[0] += 4 * (P0[0] + V[o][0]) / 2;
      L[1] += 4 * (P0[1] + V[o][1]) / 2;
      L[2] += 4 * (P0[2] + V[o][2]) / 2;
    }
    for (const f of nf) {
      let cx = 0, cy = 0, cz = 0;
      for (const vi of f.v) { cx += V[vi][0] / f.v.length;
        cy += V[vi][1] / f.v.length; cz += V[vi][2] / f.v.length; }
      L[0] += cx; L[1] += cy; L[2] += cz;
    }
    const d = n * (n + 5);
    const sm = [(n * n * P0[0] + L[0]) / d - P0[0],
                (n * n * P0[1] + L[1]) / d - P0[1],
                (n * n * P0[2] + L[2]) / d - P0[2]];
    if (sharp.length === 2) {
      sharp.sort((a, b) => b.w - a.w);
      const t = Math.min(1, (sharp[0].w + sharp[1].w) / 2);
      const A = V[sharp[0].o], B2 = V[sharp[1].o];
      const cr = [(A[0] + 4 * P0[0] + B2[0]) / 6 - P0[0],
                  (A[1] + 4 * P0[1] + B2[1]) / 6 - P0[1],
                  (A[2] + 4 * P0[2] + B2[2]) / 6 - P0[2]];
      return [sm[0] + (cr[0] - sm[0]) * t, sm[1] + (cr[1] - sm[1]) * t,
              sm[2] + (cr[2] - sm[2]) * t];
    }
    return sm;
  };
  const faceN = f => {
    const p = f.v.map(i => V[i]);
    return nrm([
      (p[1][1]-p[0][1])*(p[3][2]-p[0][2]) - (p[1][2]-p[0][2])*(p[3][1]-p[0][1]),
      (p[1][2]-p[0][2])*(p[3][0]-p[0][0]) - (p[1][0]-p[0][0])*(p[3][2]-p[0][2]),
      (p[1][0]-p[0][0])*(p[3][1]-p[0][1]) - (p[1][1]-p[0][1])*(p[3][0]-p[0][0]),
    ]);
  };

  // ---- group marked faces into ZONES (connected, same material+kind) -----
  // The pilot side glass and the quarter glass share the edge at the window
  // ring, so they merge into ONE window — a single pane, as on the real
  // aircraft. Union-find over shared edges.
  const marked = [];
  F.forEach((f, i) => {
    if (f.v.length !== 4) return;
    if (f.win && !W.noWin) marked.push({ i, kind: 'win', mat: f.m });
    else if (f.door && W.door) marked.push({ i, kind: 'door', mat: f.m });
  });
  const byIdx = new Map(marked.map((r, k) => [r.i, k]));
  const parent = marked.map((_, k) => k);
  const find = k => parent[k] === k ? k : (parent[k] = find(parent[k]));
  const eOwner = new Map();
  for (const r of marked) {
    const f = F[r.i];
    for (let e = 0; e < 4; e++) {
      const key = cageEdgeKey(f.v[e], f.v[(e + 1) % 4]);
      if (eOwner.has(key)) {
        const o = marked[byIdx.get(eOwner.get(key))];
        if (o.kind === r.kind && o.mat === r.mat)
          parent[find(byIdx.get(r.i))] = find(byIdx.get(o.i));
      } else eOwner.set(key, r.i);
    }
  }
  const zones = new Map();
  for (const r of marked) {
    const root = find(byIdx.get(r.i));
    if (!zones.has(root)) zones.set(root, []);
    zones.get(root).push(r.i);
  }

  const drop = new Set(), add = [];
  for (const faceIdxs of zones.values()) {
    const zoneFaces = faceIdxs.map(i => F[i]);
    const kind = F[faceIdxs[0]].door ? 'door' : 'win';
    const mat = F[faceIdxs[0]].m;
    // boundary edges = used once within the zone, as directed edges so the
    // cycle keeps the faces' (outward-coherent) winding
    const dir = new Map();
    for (const f of zoneFaces)
      for (let e = 0; e < 4; e++) {
        const a = f.v[e], b = f.v[(e + 1) % 4], k = cageEdgeKey(a, b);
        if (dir.has(k)) dir.delete(k); else dir.set(k, [a, b]);
      }
    const nxt = new Map();
    for (const [, [a, b]] of dir) nxt.set(a, b);
    // every zone vertex must lie on the boundary (quad strips do); if not,
    // skip the zone rather than emit garbage
    const vSet = new Set();
    for (const f of zoneFaces) for (const v of f.v) vSet.add(v);
    if (nxt.size !== vSet.size) continue;
    const start = nxt.keys().next().value;
    const ring = [start];
    for (let v = nxt.get(start); v !== start && ring.length <= nxt.size;
         v = nxt.get(v)) ring.push(v);
    if (ring.length !== nxt.size) continue;

    // per-vertex inset direction: average of the inward normals of the two
    // adjacent boundary edges (inward = from edge midpoint toward the
    // owning face's centroid, perpendicular to the edge)
    const inwardOf = new Map();
    for (const f of zoneFaces) {
      const c = [0, 0, 0];
      for (const vi of f.v) { c[0] += V[vi][0] / 4; c[1] += V[vi][1] / 4;
                              c[2] += V[vi][2] / 4; }
      for (let e = 0; e < 4; e++) {
        const a = f.v[e], b = f.v[(e + 1) % 4], k = cageEdgeKey(a, b);
        if (!dir.has(k)) continue;
        const A = V[a], B = V[b];
        const mid = [(A[0]+B[0])/2, (A[1]+B[1])/2, (A[2]+B[2])/2];
        const ed = nrm(sub(B, A));
        let iw = sub(c, mid);
        const d = iw[0]*ed[0] + iw[1]*ed[1] + iw[2]*ed[2];
        iw = nrm([iw[0]-d*ed[0], iw[1]-d*ed[1], iw[2]-d*ed[2]]);
        inwardOf.set(k, iw);
      }
    }
    const vN = new Map();          // per-vertex outward normal (depth dir)
    for (const f of zoneFaces) {
      const n = faceN(f);
      for (const vi of f.v) {
        const s = vN.get(vi) || [0, 0, 0];
        vN.set(vi, [s[0]+n[0], s[1]+n[1], s[2]+n[2]]);
      }
    }
    let eMin = 1e9;
    for (const [, [a, b]] of dir)
      eMin = Math.min(eMin, Math.hypot(...sub(V[b], V[a])));
    const fw0 = kind === 'door' ? W.frameW * 1.5 : W.frameW;
    const sc = Math.min(1, (eMin * 0.42) / (fw0 * 1.8));
    const g0 = fw0 * 0.8 * sc;          // reveal: boundary -> frame edge
    const g1 = g0 + fw0 * sc;           // frame edge -> glass edge
    const dp = kind === 'door' ? W.doorDepth : W.depth - (W.blow || 0);

    // TRIPLE RING: the zone boundary stays UNTOUCHED and uncreased (window
    // creases must never meet the rails/pillars — every crossing pins a
    // corner and kinks the line), then ring0 = the frame's outer edge,
    // ring1 = the glass edge, recessed. Both interior rings plus their
    // spokes are creased, so every frame vertex holds >= 3 sharp edges and
    // is corner-pinned: the frame is rigid and SQUARE, while the reveal
    // band blends smoothly into the surrounding surface.
    const mkRing = (dist, depth) => {
      const out = new Map();
      for (let i = 0; i < ring.length; i++) {
        const v = ring[i], p = ring[(i - 1 + ring.length) % ring.length],
              q = ring[(i + 1) % ring.length];
        const iwA = inwardOf.get(cageEdgeKey(p, v)) || [0, 0, 0];
        const iwB = inwardOf.get(cageEdgeKey(v, q)) || [0, 0, 0];
        const n = nrm(vN.get(v));
        // the two inward dirs may live in DIFFERENT planes when the zone
        // bends (side glass wrapping onto the windshield slope) — their sum
        // can leave the surface and the inset would spike outward. Project
        // it into the local tangent plane before use.
        let d = [iwA[0]+iwB[0], iwA[1]+iwB[1], iwA[2]+iwB[2]];
        const dn = d[0]*n[0] + d[1]*n[1] + d[2]*n[2];
        d = nrm([d[0]-dn*n[0], d[1]-dn*n[1], d[2]-dn*n[2]]);
        const P0 = V[v], dl = limitDelta(v);
        out.set(v, V.push([
          P0[0] + dl[0] + d[0]*dist - n[0]*depth,
          P0[1] + dl[1] + d[1]*dist - n[1]*depth,
          P0[2] + dl[2] + d[2]*dist - n[2]*depth,
        ]) - 1);
      }
      return out;
    };
    const r0 = mkRing(g0, 0), r1 = mkRing(g1, dp);
    for (const [, [a, b]] of dir) {
      // MARKED AS REVEAL. These two bands lie at the SAME field coordinate
      // as the skin face they surround — the reveal insets along the outward
      // normal, not across the surface — so a fitting site resolved by field
      // lookup hits three faces where the aeroplane has one surface, and GATE
      // FIT reads that as "the table wants 1 but the skin offers 3". It is 176
      // checks with the reveal on, and it is why `winFrameW` could not simply
      // be defaulted to a non-zero number. The mark is the fix: a 16 mm ring
      // round a window is not somewhere a fuel cap goes, so `_fit_site.js`
      // skips it and the outermost skin stays the one surface a site lands on.
      add.push({ v: [a, b, r0.get(b), r0.get(a)], m: 'body', reveal: 1 });
      add.push({ v: [r0.get(a), r0.get(b), r1.get(b), r1.get(a)],
                 m: 'body', reveal: 1 });
    }
    for (const f of zoneFaces)
      add.push({ v: f.v.map(vi => r1.get(vi)),
                 m: kind === 'door' ? 'body' : mat });
    const cw = Math.max(2, W.crGlass);
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      for (const k of [cageEdgeKey(r0.get(a), r0.get(b)),
                       cageEdgeKey(r1.get(a), r1.get(b)),
                       cageEdgeKey(r0.get(a), r1.get(a))])
        if (!(E.get(k) >= cw)) E.set(k, cw);
    }
    for (const i of faceIdxs) drop.add(i);
  }
  m.F = F.filter((_, i) => !drop.has(i)).concat(add);
  return m;
}

// ---------------------------------------------------------------------------
// crease-aware Catmull-Clark (semi-sharp, Pixar rules)
// ---------------------------------------------------------------------------
// m = {V, F:[{v:[4], m}], E?: Map('a_b' sorted -> weight)}. Weight semantics:
// 0 = smooth, >=1 = fully sharp this level, fractional = lerp(smooth, sharp).
// Child edges inherit weight-1, so a weight of 2 stays sharp for two levels
// then rounds — Pixar's semi-sharp crease. Vertices: two sharp edges -> the
// crease rule (E1 + 6P + E2)/8, three or more -> corner (pinned), blended by
// the incident weights when fractional. This is what replaces the template's
// guard-loop layer: the geometry is step 1's, the sharpness is a tag.
const cageEdgeKey = (a, b) => a < b ? a + '_' + b : b + '_' + a;

function cageSubdivide(m) {
  const { V, F } = m;
  const E = m.E || new Map();
  // THE SURFACE FIELD RIDES THE SAME WEIGHTS (G66). All three Catmull-Clark
  // rules are affine — face point = mean of corners, edge point =
  // (Pa+Pb+f0+f1)/4 or the creased midpoint, vertex point =
  // (F + 2R + (n-3)P)/n, and the creased (E1 + 6P + E2)/8 — and their weights
  // sum to 1. Applying them to a scalar yields the limit surface's own
  // parameterisation of the limit surface, which is the definition of a good
  // UV and is what every DCC package does for subdivision UVs.
  //
  // A DISTANCE-TO-NEAREST FIELD MUST NEVER BE CARRIED THIS WAY: it is
  // |.|-shaped with a crease at the midpoint between two members, so
  // averaging rounds the peak off and the error moves with member spacing.
  // dF/dR are recovered in the fragment shader from fract(st) and fract(lv).
  //
  // Everything below is written INLINE beside the position it mirrors, so
  // the two cannot desynchronise, and is guarded so a mesh without the
  // field takes a byte-identical path (this is what protects _cage_fit.js).
  const AT = m.A || null;
  const AN = 4;
  const fp = F.map(f => {
    const s = [0, 0, 0];
    for (const i of f.v) { s[0] += V[i][0]; s[1] += V[i][1]; s[2] += V[i][2]; }
    return s.map(v => v / f.v.length);
  });
  const fpA = AT ? F.map(f => {
    const s = [0, 0, 0, 0];
    for (const i of f.v) { const a = AT[i];
      if (a) for (let k = 0; k < AN; k++) s[k] += a[k]; }
    return s.map(v => v / f.v.length);
  }) : null;
  const ER = new Map();
  F.forEach((f, fi) => {
    for (let k = 0; k < f.v.length; k++) {
      const a = f.v[k], b = f.v[(k + 1) % f.v.length], key = cageEdgeKey(a, b);
      if (!ER.has(key)) ER.set(key, { a, b, f: [] });
      ER.get(key).f.push(fi);
    }
  });
  // per-vertex adjacency incl. incident crease weights
  const vAdj = V.map(() => ({ F: [0, 0, 0], R: [0, 0, 0], n: 0, nf: 0,
                              sharp: [],
                              FA: AT ? [0, 0, 0, 0] : null,
                              RA: AT ? [0, 0, 0, 0] : null }));
  const at = i => (AT && AT[i]) || null;
  for (const [key, e] of ER) {
    const mid = [0, 1, 2].map(i => (V[e.a][i] + V[e.b][i]) / 2);
    const aa = at(e.a), ab = at(e.b);
    const midA = AT ? [0, 1, 2, 3].map(i =>
      ((aa ? aa[i] : 0) + (ab ? ab[i] : 0)) / 2) : null;
    const w = E.get(key) || 0;
    for (const v of [e.a, e.b]) {
      const A = vAdj[v];
      A.R[0] += mid[0]; A.R[1] += mid[1]; A.R[2] += mid[2]; A.n++;
      if (midA) for (let i = 0; i < AN; i++) A.RA[i] += midA[i];
      if (w > 0) A.sharp.push({ w, o: v === e.a ? e.b : e.a });
    }
  }
  F.forEach((f, fi) => { for (const v of f.v) { const A = vAdj[v];
    A.F[0] += fp[fi][0]; A.F[1] += fp[fi][1]; A.F[2] += fp[fi][2]; A.nf++;
    if (fpA) for (let i = 0; i < AN; i++) A.FA[i] += fpA[fi][i]; } });
  // semi-sharp VERTEX weights (m.VW: Map index -> weight): a weighted
  // vertex is pulled to the CORNER rule (pinned) for `weight` levels, then
  // rounds — the missing knob for a corner with only two sharp edges (an
  // outline's quad corner has no third edge to crease, so edge weights
  // alone can never pin it; G21 §5 recorded the trap, this closes it).
  // Children inherit weight-1, like edges. The fuselage never sets VW, so
  // the fit-locked template is untouched.
  const VW = m.VW || null;
  const NA = AT ? [] : null;
  const NV = V.map((P0, i) => {
    const A = vAdj[i], n = A.n || 1, nf = A.nf || 1;
    const Fp = A.F.map(v => v / nf), R = A.R.map(v => v / n);
    const sm = [0, 1, 2].map(k => (Fp[k] + 2 * R[k] + (n - 3) * P0[k]) / n);
    let res = sm;
    // the field's own P0/sm/cr, same indices, same t
    const Q0 = AT ? (at(i) || [0, 0, 0, 0]) : null;
    let smA = null, resA = null;
    if (AT) {
      const FpA = A.FA.map(v => v / nf), RA = A.RA.map(v => v / n);
      smA = [0, 1, 2, 3].map(k => (FpA[k] + 2 * RA[k] + (n - 3) * Q0[k]) / n);
      resA = smA;
    }
    if (A.sharp.length >= 2) {
      A.sharp.sort((x, y) => y.w - x.w);
      const t = Math.min(1, (A.sharp[0].w + A.sharp[1].w) / 2);
      if (A.sharp.length === 2) {
        const E1 = V[A.sharp[0].o], E2 = V[A.sharp[1].o];
        const cr = [0, 1, 2].map(k => (E1[k] + 6 * P0[k] + E2[k]) / 8);
        res = [0, 1, 2].map(k => sm[k] + (cr[k] - sm[k]) * t);
        if (AT) {
          const Q1 = at(A.sharp[0].o) || Q0, Q2 = at(A.sharp[1].o) || Q0;
          const crA = [0, 1, 2, 3].map(k => (Q1[k] + 6 * Q0[k] + Q2[k]) / 8);
          resA = [0, 1, 2, 3].map(k => smA[k] + (crA[k] - smA[k]) * t);
        }
      } else {
        res = [0, 1, 2].map(k => sm[k] + (P0[k] - sm[k]) * t); // corner
        if (AT) resA = [0, 1, 2, 3].map(k => smA[k] + (Q0[k] - smA[k]) * t);
      }
    }
    const vw = VW ? (VW.get(i) || 0) : 0;
    if (vw > 0) {
      const t = Math.min(1, vw);
      res = [0, 1, 2].map(k => res[k] + (P0[k] - res[k]) * t);
      if (AT) resA = [0, 1, 2, 3].map(k => resA[k] + (Q0[k] - resA[k]) * t);
    }
    if (NA) NA.push(resA);
    return res;
  });
  const fpIdx = fp.map((pt, fi) => {
    NV.push(pt); if (NA) NA.push(fpA[fi]);
    return NV.length - 1;
  });
  const epIdx = new Map();
  for (const [key, e] of ER) {
    const w = E.get(key) || 0;
    const sm = [0, 1, 2].map(i => {
      let s = V[e.a][i] + V[e.b][i], d = 2;
      for (const fi of e.f) { s += fp[fi][i]; d++; }
      return s / d;
    });
    const t = Math.min(1, w);
    const sh = [0, 1, 2].map(i => (V[e.a][i] + V[e.b][i]) / 2);
    NV.push([0, 1, 2].map(i => sm[i] + (sh[i] - sm[i]) * t));
    if (NA) {
      const qa = at(e.a) || [0, 0, 0, 0], qb = at(e.b) || [0, 0, 0, 0];
      const smQ = [0, 1, 2, 3].map(i => {
        let s = qa[i] + qb[i], d = 2;
        for (const fi of e.f) { s += fpA[fi][i]; d++; }
        return s / d;
      });
      const shQ = [0, 1, 2, 3].map(i => (qa[i] + qb[i]) / 2);
      NA.push([0, 1, 2, 3].map(i => smQ[i] + (shQ[i] - smQ[i]) * t));
    }
    epIdx.set(key, NV.length - 1);
  }
  const NF = [], NE = new Map();
  for (const [key, e] of ER) {
    const w = (E.get(key) || 0) - 1;
    if (w > 0) {
      const ep = epIdx.get(key);
      NE.set(cageEdgeKey(e.a, ep), w);
      NE.set(cageEdgeKey(e.b, ep), w);
    }
  }
  F.forEach((f, fi) => {
    for (let k = 0; k < f.v.length; k++) {
      const prev = f.v[(k - 1 + f.v.length) % f.v.length], cur = f.v[k],
            next = f.v[(k + 1) % f.v.length];
      const nf = { v: [cur, epIdx.get(cageEdgeKey(cur, next)), fpIdx[fi],
                       epIdx.get(cageEdgeKey(prev, cur))], m: f.m };
      // zone marks survive subdivision so the rim pass can run on the
      // ACTUAL displayed level and trace the real boundary polyline
      if (f.win) nf.win = 1;
      if (f.door) { nf.door = 1; if (f.doorKey) nf.doorKey = f.doorKey; }
      if (f.capFace) nf.capFace = 1;
      // THE REVEAL MARK RIDES THE SUBDIVISION, and forgetting that is how the
      // first attempt at this failed silently: cageWindows runs INSIDE
      // buildCage2, the mesh is subdivided twice afterwards, and a face field
      // this loop does not name is simply gone by the time _fit_site.js looks
      // for it. GATE FIT stayed red at exactly 176 WITH the mark in place,
      // which is what "the mark never arrived" looks like from outside.
      if (f.reveal) nf.reveal = 1;
      NF.push(nf);
    }
  });
  const out = { V: NV, F: NF, E: NE };
  if (NA) out.A = NA;
  // vertex weights: parents keep their indices, children inherit weight-1
  if (VW) {
    const nv = new Map();
    for (const [i, w] of VW) if (w - 1 > 0) nv.set(i, w - 1);
    if (nv.size) out.VW = nv;
  }
  // recorded seam lines (open/bubble modes) survive subdivision: each
  // parent edge becomes its two children through the edge point. A mesh can
  // declare EXTRA chain keys in m.seamKeys (the fin's root strand rides the
  // fuselage deck this way) — carried forward so multi-level works.
  if (m.seamKeys) out.seamKeys = m.seamKeys;
  for (const key of ['dashRim', 'seamS', 'seamA', 'dashRimA', 'seamSA']
       .concat(m.seamKeys || []))
    if (m[key]) {
    out[key] = [];
    for (const [a, b] of m[key]) {
      const ep = epIdx.get(cageEdgeKey(a, b));
      if (ep == null) continue;
      out[key].push([a, ep], [ep, b]);
    }
  }
  return out;
}

// THE AFTERBODY LOOKS OUT (PETREL-SKIN 13 Nov, the user via A0: "an undesired texture darkening on the aft part of the
// plane"). orientCage leaves the skin consistent, but where the body folds onto its taper (the Super Petrel's pod-and-
// rod tightening section, aft of the cabin) a consistent surface is geometrically inside-out behind the fold: 2198 of
// the taper's 2326 triangles faced INTO the body (measured in the page; with every face inverted the body flips and the
// taper comes out right, so the walk does reach it). A back face reads as the cabin's inside to the skin shader
// (aeroskin.js uInside.y: the cabin darkening on a skin's back face), so the whole afterbody and its livery went near-
// black. Behind the taper's front (the station range the taper's own faces span), each outer skin face is turned on its
// own to look away from the fuselage's axis at its station; the body forward of it, the caps and the inner parts keep
// the walk's winding. Drawing only: the physics fingerprint through the load door is unchanged (see the commit).
const CAGE_AFT_SKIN = new Set(['taper', 'taperPanel', 'body', 'waistband', 'floorLoop', 'pillarTaper', 'pillarTail']);
const CAGE_AFT_PILLARS = new Set(['pillarPassenger', 'pillarCabin']);   // (a hull's fold: see cageAftOutward)
function cageAftOutward(m, S) {
  let zHi = -1e9, zLo = 1e9;
  for (const f of m.F) if (f.m === 'taper') for (const vi of f.v) { const z = m.V[vi][2]; if (z > zHi) zHi = z; if (z < zLo) zLo = z; }
  if (!(zHi > zLo)) return;                                  // no taper: nothing to do
  // THE TRANSOM LOOKS AFT (SEAPLANES 21 Nov, the user on the Super Petrel: "2 bands with shading issues at its back, and
  // the aft bulkhead does not draw properly"): the float's tail cut (hullTailCut) ends the hull on a flat cap, and the
  // walk wound every one of its faces looking FORWARD (192 of 192 at level 2) - the skin shader read the transom as the
  // cabin's inside (a back face: the cabin darkening), and the liner, extruded along a cap's own winding, stood 25 mm
  // OUT of it, folding through the transom in two strips. The faces flat on the taper's aft-most station (fore-aft
  // normals) turn to look aft; the walk below skips caps, as it should for every other build. Only with a tail cut.
  if (S && +S.hullTailCut > 0) for (const f of m.F) {
    if (f.v.length < 3 || f.capFace || /^(composite|plywood|cloth|toele|boomTube)/.test(f.m || '')) continue;
    const p = f.v.map(i => m.V[i]), L = p.length;
    if (p.reduce((t, q) => t + q[2], 0) / L > zLo + 0.03) continue;   // not on the aft-most station (3 cm: a rounded cap)
    const n = [0, 0, 0];                                     // Newell's normal
    for (let k = 0; k < L; k++) { const q = p[k], r = p[(k + 1) % L];
      n[0] += (q[1] - r[1]) * (q[2] + r[2]); n[1] += (q[2] - r[2]) * (q[0] + r[0]); n[2] += (q[0] - r[0]) * (q[1] + r[1]); }
    if (Math.abs(n[2]) < 0.9 * Math.hypot(n[0], n[1], n[2])) continue;   // not a fore-aft face
    if (n[2] > 0) f.v.reverse();                             // looking forward (+z): turn it aft
  }
  const stY = new Map(), stK = z => Math.round(z * 10);
  for (const f of m.F) for (const vi of f.v) {
    const p = m.V[vi], k = stK(p[2]), r = stY.get(k) || [1e9, -1e9];
    stY.set(k, [Math.min(r[0], p[1]), Math.max(r[1], p[1])]);
  }
  // THE FOLD RUNS ON INTO THE CABIN'S AFT PILLAR ON A HULL (SEAPLANES 23 Nov, the user on the Super Petrel: "the remaining
  // dark bands on the petrel too please ... we need a single body for the aft part"): on a boat hull's buoyant taper the
  // inside-out stretch does not stop at the taper's front - the Petrel's port side kept 114 skin faces at level 2 (the
  // cabin's aft pillar band, its deck and wall down to the waist, z 1.10-1.33 m against the taper's front at 1.13 m)
  // facing in, a dark band with a winding break at each edge, the starboard twin clean. On a hull the walk reaches half
  // a unit (~0.37 m) forward of the taper's front and turns the cabin's pillar bands' outer faces too; any other build
  // walks as before.
  const hullFold = !!(S && S.hull), zFwd = hullFold ? zHi + 0.5 : zHi;
  for (const f of m.F) {
    if (f.v.length < 3 || f.capFace || !(CAGE_AFT_SKIN.has(f.m) || (hullFold && CAGE_AFT_PILLARS.has(f.m)))) continue;
    const p = f.v.map(i => m.V[i]), L = p.length;
    const c = [0, 1, 2].map(a => p.reduce((t, q) => t + q[a], 0) / L);
    if (c[2] > zFwd + 1e-6 || c[2] < zLo - 1e-6) continue;   // forward of the taper (or past it): the walk's
    const u = [p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]];
    const w = [p[L - 1][0] - p[1][0], p[L - 1][1] - p[1][1], p[L - 1][2] - p[1][2]];
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const nl = Math.hypot(n[0], n[1], n[2]); if (!(nl > 0) || Math.hypot(n[0], n[1]) < 0.3 * nl) continue;
    const r = stY.get(stK(c[2])); if (!r) continue;
    const rx = c[0], ry = c[1] - (r[0] + r[1]) / 2;
    if (Math.hypot(rx, ry) < 0.05) continue;
    if (n[0] * rx + n[1] * ry < 0) f.v.reverse();
  }
}

// make face windings globally consistent and outward (positive volume) —
// the emitters above build bands in whatever order was convenient
function orientCage(m) {
  const EF = new Map();
  m.F.forEach((f, fi) => {
    for (let i = 0; i < f.v.length; i++) {
      const a = f.v[i], b = f.v[(i + 1) % f.v.length];
      const k = a < b ? a + '_' + b : b + '_' + a;
      if (!EF.has(k)) EF.set(k, []);
      EF.get(k).push(fi);
    }
  });
  const dirHas = (f, a, b) => {
    for (let i = 0; i < f.v.length; i++)
      if (f.v[i] === a && f.v[(i + 1) % f.v.length] === b) return true;
    return false;
  };
  const seen = new Array(m.F.length).fill(false);
  const stack = [0];
  seen[0] = true;
  while (stack.length) {
    const fi = stack.pop(), f = m.F[fi];
    for (let i = 0; i < f.v.length; i++) {
      const a = f.v[i], b = f.v[(i + 1) % f.v.length];
      const k = a < b ? a + '_' + b : b + '_' + a;
      for (const gi of EF.get(k)) {
        if (seen[gi]) continue;
        seen[gi] = true;
        if (dirHas(m.F[gi], a, b)) m.F[gi].v.reverse();  // same dir = flip
        stack.push(gi);
      }
    }
  }
  let vol = 0;
  for (const f of m.F) {
    const p = f.v.map(i => m.V[i]);
    for (let t = 1; t + 1 < p.length; t++) {
      const [a, b, c] = [p[0], p[t], p[t + 1]];
      vol += a[0] * (b[1] * c[2] - b[2] * c[1])
           - a[1] * (b[0] * c[2] - b[2] * c[0])
           + a[2] * (b[0] * c[1] - b[1] * c[0]);
    }
  }
  if (vol < 0) for (const f of m.F) f.v.reverse();
}

// ---------------------------------------------------------------------------
// the slider layer: high-level params -> spec. Template defaults are the
// identity (cageSpec(CAGE_PARAMS) rebuilds CAGE_DEFAULT bit-close); fractions
// and offsets are computed FROM the fiche so nothing here goes stale.
// ---------------------------------------------------------------------------
const CAGE_PARAMS = {
  // THE DESIGN SCALE (G19d): metres = cage units x CAGE_UNIT x planeScale, and
  // this is the second half of that one conversion. It was read all over the
  // tools as `P.planeScale || 1` and declared NOWHERE — it existed only because
  // each page's defaults happened to set it, so it had no default, no range in
  // the base panel, and nothing that walked the parameter set could see it.
  // 1 is the identity and the fiche's own scale, so declaring it moves nothing.
  // Inert in this file by design: the cage is generated at its own size and the
  // scale is applied by whatever consumes it (see _cage_ui.js `FS`).
  planeScale: 1,
  paxCount: 1, paxLen: 1.756670, pilotLen: 0.662567, boomLen: 3.983966,
  tailLen: 0.169815, cabPillarW: 0.100000, paxPillarW: 0.075041,
  // unified pillar width: > 0 overrides BOTH cab and pax pillar widths
  // (user: pillars start equal; the template's 0.100 vs 0.075 was a hand
  // edit). 0 = off, per-pillar values above apply (the fit identity path).
  pillarW: 0,
  // (THE LEAN — leanPaxDeg/leanCabDeg/leanPivot, the 2026-09-01 shear study —
  // RETIRED by THE FRAME CHANTIER (T2.1): a frame's three fore/aft rows
  // contain the shear exactly (a shear is the collinear case of the
  // piecewise-linear z profile). cageLiftLegacy converts a saved lean.)
  halfW: 0.554104, roofHalfW: 0.431009, roofY: 1.0, keelY: -0.921275,
  floorY: -0.497590, ceilInset: 1.0, waistY: 0.091103, bandH: 0.062549,
  aftRoofY: 0.677945, aftKeelY: -0.656475,
  tailHalfW: 0.053446, tailRoofY: 0.5, tailKeelY: -0.077750,
  ringPullIn: 0.023043,
  wsRun: 0.793755, wsTopOff: 0.081824, wsBaseBow: 0.558880,
  wsCeilBow: 0.129299, apilW: 1.0, apilPerp: 0,
  noseLen: 0.646272, noseW: 1.0, pfW: 1.0,
  topRound: 0, topAngCeil: 52, topAngRoof: 76, topComp: 1.045, bubble: 0,
  // skylight defaults = the template: roof glass on, covering all bays
  skylight: 1, skyExt: 5,
  // glass sill: extend the pilot/pax glass DOWN the door, row-stepped;
  // 0 = template extent, ~0.9 = the whole door is window
  winSillPilot: 0, winSillPax: 0,
  // DRAWN WINDOWS (G245, _knife_gen.js): paxWinN > 0 replaces the pax glass
  // BAND with windows drawn in the side view and knife-cut into the
  // displayed skin — first station (ABSOLUTE, cage z; user ruling: a window
  // stays where it was drawn), pitch, centre height, width, height, corner
  // radius (rounded rectangle) or an oval, and the reveal's depth. 0 keeps
  // the band, so every existing build is unchanged.
  paxWinN: 0, paxWinShape: 0, paxWinZ: 0.45, paxWinPitch: 0.75,
  paxWinY: 0.50, paxWinW: 0.52, paxWinH: 0.40, paxWinR: 0.08,
  paxWinDepth: 0.006,
  // T2.2 (2026-09-22): THREE INDEPENDENT WINDOW ROWS, anywhere on the shell
  // (the knife cuts any skin face — the taper and the boom included; the
  // rows were only ever framed as the passenger bay's). Row 1 keeps the
  // paxWin* keys above; rows 2 and 3 are win2*/win3*. Every row is THE QUAD
  // BY CONSTRUCTION (the user's choice over four free corners): the bottom
  // edge is the width, the top edge topK x the width (0 = a triangle),
  // shifted fore/aft by skew (the parallelogram rear window), and each
  // corner its own radius (null = the row's radius) — always convex, which
  // the knife needs. Overlapping windows are REFUSED in cageSpec: the later
  // one in row order is skipped and marked, its bead never crosses a hole.
  paxWinTopK: 1, paxWinSkew: 0,
  paxWinR1: -1, paxWinR2: -1, paxWinR3: -1, paxWinR4: -1,
  win2N: 0, win2Shape: 0, win2Z: -0.6, win2Pitch: 0.75, win2Y: 0.40,
  win2W: 0.40, win2H: 0.32, win2R: 0.06, win2Depth: 0.006,
  win2TopK: 1, win2Skew: 0, win2R1: -1, win2R2: -1, win2R3: -1, win2R4: -1,
  win3N: 0, win3Shape: 0, win3Z: 1.6, win3Pitch: 0.75, win3Y: 0.40,
  win3W: 0.40, win3H: 0.32, win3R: 0.06, win3Depth: 0.006,
  win3TopK: 1, win3Skew: 0, win3R1: -1, win3R2: -1, win3R3: -1, win3R4: -1,
  // THE GLAZING MATERIAL (T2.2, remark 139): one choice for the whole
  // aeroplane — 0 acrylic (3 mm, every light aeroplane's), 1 polycarbonate
  // (the same weight, a warm cast and a scratch haze, the bush aeroplane's),
  // 2 glass (tempered, twice the weight, the clearest). The join carries it
  // to spec.cabin.glazingMat with the glazed area it measures; the look
  // table (aeroskin GLASS_MATS) and the ledger (GEN_OUTFIT.glassKgM2) read it.
  glazeMat: 0,
  // pillar crease defaults to MAX (user ruling): the pillar bands render
  // at their drawn width — width itself is adjusted via pillarW below,
  // never via the crease.
  // crFrame defaults 0 (G12.3 L3 fix): the wsAft/wsFront RING PAIR holds
  // the A-pillar fold (the template's own pillar mechanism) and the seal
  // tubes delineate the frame — a ring crease here CROSSES the sill/band
  // rails, corner-pins the fold vertices, and higher subsurf levels
  // resolve that as a pinch (HARD-WON #2: crease lines must not cross;
  // pins are invisible on straight lines, ruinous on bent ones).
  // crFrame 3 + crCeil 0 (user rulings after L3 review): fully-sharp
  // frame edges stay ON the cage polylines at every displayed level (no
  // sharp-then-smooth funnel), and the ceil rail crease is retired.
  crPillar: 3, crSill: 2, crBand: 1, crCeil: 0, crFrame: 3, crCap: 2,
  crFrontCap: 0.3, crNoseCap: 2,
  crKeel: 0,        // G319: the keel crease (flat belly between the lower longerons); G362: OFF by default — it squared every saved aeroplane
  botRound: 0,
  // THE BOAT HULL (HULL-B1, futureDesigns/HULL-TYPES-2026-11.md §3, the user 3 Nov: "switch between boat hull and
  // normal easily, with most controls shared"). hullOn reads every shared row in its old meaning: a frame's bottom
  // height stays the section's LOWEST point (the keel, the centre column), the keel corners become the CHINE raised
  // by their half-width x tan(deadrise), the waist is the gunwale. The boat rows below are the only new ones; all are
  // ABSENT from spec.cage while hullOn is 0 (CAGE_HULL_ROWS), so a build that never was a boat is the build it was.
  //   hullBeta / hullBetaBow / hullBetaA  deadrise at the step / warped toward the bow (t^2.5, 32_hydro's law) / aft
  //   hullStepZ   the step, metres AFT of the cabin frame (the cabin pillar's fore ring)
  //   hullHs      the step depth: the afterbody keel is the frames' bottom line + hullHs
  //   hullSteps   0 stepless, 1 the step
  //   hullTips / hullTipAt / hullTipKg / hullTipY  the strut tip floats (the boat's lateral stability): on, their
  //               station as a fraction of the semispan, each one's displacement (kg) and its keel's height over the
  //               step keel (m) - the last two written by the Hull tile's fit (HYDRO.hullTipFit: 6 % of the flown gross,
  //               0.12 m over the hull's level waterline); 0 / -1 = not fitted yet (the frame's gross rule). ROWS, so
  //               the drawing (_cage_float.js HULL-B5) and the frame read one placement (HULL-B5)
  hullOn: 0, hullBeta: 22, hullBetaBow: 36, hullBetaA: 18, hullStepZ: 0.30, hullHs: 0.07, hullSteps: 1,
  hullStep2Z: 1.2, hullHs2: 0.05,      // HULL-B31: the second step (hullSteps 2): metres aft of the main step, its depth
  // HULL-B39: the fluted bottom (cageHullSpec): the ridge's drop over the chine half-beam (0 = the plain V), the arcs a
  // side, the ridge's station across, the share of the forebody it has faded by, its share kept aft of the step
  hullFlute: 0, hullFluteN: 2, hullFluteAt: 0.55, hullFluteBow: 0.85, hullFluteAft: 0,
  hullStrakes: 0, hullStrakeW: 0.05, hullStrakeLen: 0.8,   // (HULL-B39: the spray strakes - _cage_float.js)
  hullRocker: 0,                                             // (HULL-B43: the belly's rise to a step under the taper)
  hullSkirt: 0,                                              // (HULL-B44: the chine's skirt - its reach past the topsides)
  hullTips: 1, hullTipAt: 0.85, hullTipKg: 0, hullTipY: -1,
  hullTipPlane: 0,                     // HULL-B45: the strut floats under the first plane (0) or a biplane's second (1)
  hullTipLen: 0,                       // PETREL-LS: the strut floats' length, m (0 = the family's own; the displacement kept)
  // HULL-B12: the afterbody keel's run (deg, the fit's 7-deg rule by default; less for a tail-heavy boat's deeper
  // afterbody) and the bow the builder drew before the balance first lengthened it (0: the fit has not moved the bow)
  hullAftDeg: 7, hullNoseBase: 0,
  // HULL-B18: the tub's afterbody under the boom (m; 0 none), its keel's rise (deg) and its end section (of the last ring's)
  hullTubLen: 0, hullTubRise: 8, hullTubEnd: 0.6, hullTubH: 0.3, hullDeep: 0,
  // HULL-B19: SPONSONS - a buoyant stub a side on the hull, partly in the water at rest (0 none): its displacement
  // each (kg; 0 not fitted), its keel over the step keel (m; -1 not fitted), its station forward of the step and its
  // centre outboard of the hull's side (m) - the fit sizes the first two by the roll-moment rule
  hullSpon: 0, hullSponKg: 0, hullSponY: -1, hullSponX: 0.3, hullSponW: 0.32,
  // HULL-B21: hullSpon 1 = STUB-WING sponsons (2 = floats on the hull's sides): the stub's mean chord (m; 0 not fitted),
  // its span over its chord, its thickness (of the chord), its tip taper, its dihedral (deg)
  hullSponC: 0, hullSponK: 0.75, hullSponT: 0.22, hullSponTaper: 0.65, hullSponDih: -3,
  noseCrown: 0, noseH: 1, noseDroop: 0, wsBaseLift: 0,
  cowlLoops: 0, cowlEase: 0, cowlBulge: 1.05, noseFinish: 0,
  // THE ROUND BODY (G19's aero nose; G3510 NEW-SHAPES-1, the user: "the
  // aeronose shape (ambiguously named) ... already gets rid of the more
  // complex windshield geometry for a shapable cylinder"). aeroNose 1 runs
  // the fuselage's FULL RINGS through the windscreen zone and on to the
  // front — no fold, no chain, no deck: one shapable cylinder, the frames,
  // topRound / botRound and the section rows acting on every ring of it.
  // With a firewall nose (noseFinish 0, a nose engine) the front ends in
  // the ENGINE FACE the cowl and the engine bolt to (G3510); aerodynamic
  // (noseFinish 1) keeps G19's cone to a point.
  aeroNose: 0, aeroWsLen: 0.9, aeroLen: 1.5, aeroDroop: 0.30,
  aeroTipW: 0.10, aeroTipH: 0.12,
  // THE OCCUPANT SECTIONS' OPENINGS (G3511, the user: "the sections holding
  // the pilot and second person should be identified as proper sections,
  // and the fuselage openings should be clean"). The pilot's section (the
  // Cabin, pilCabB -> the window ring) and each passenger bay can be OPEN AT
  // THE TOP: the bay's skin above the cut rail is not emitted between two
  // COAMING RINGS laid in the bay (decking kept `openAft` ahead of the bay's
  // aft pillar and `openFore` behind its forward ring) — whole lattice faces,
  // so there is no sliver and no pane, and the hole's edge is creased like
  // every boundary the cage has (the crease law). `openCut` 0 cuts above the
  // ceiling rail (a turtle deck's cockpit, rounded corners), 1 above the
  // waistband (the full width, square corners). `openRim` the coaming roll's
  // half-width (the window joints' strip, its own size; 0 = none);
  // `openScreen` a small windscreen standing on the decking ahead of each
  // opening, `openScreenH` tall, raked back `openScreenRake` deg. All of
  // them are ABSENT from spec.cage while every section is closed (cageToSpec,
  // CAGE_OPEN_ROWS): a build that never opened one is the build it was.
  cpOpen: 0, paxOpen1: 0, paxOpen2: 0, paxOpen3: 0, paxOpen4: 0,
  openCut: 0, openFore: 0.10, openAft: 0.10, openRim: 0.018,
  openScreen: 1, openScreenH: 0.22, openScreenRake: 35,
  rearAperture: 0,
  boomMidOn: 0, boomMidT: 0.35, boomMidPinch: 0.6,
  // THE TAPER + THE ROD (G26, user design + v2 rulings). taperOn is the
  // EXPLICIT presence of the tightening section between the aft cabin
  // pillar and the boom — a proper section like cabin and boom (own
  // materials, gated aft by its own pillar), never implied by a zero
  // length. taperLen sizes it (additive — the plane grows), taperW
  // scales its aft ring's width; the aft roof/keel params shape that
  // ring and the pax pillar reverts to the full cabin section.
  // boomStyle 1: THE TUBE IS THE BOOM AND THE TAIL — one bare cylinder
  // off the aft bulkhead to the tail, fin/stab clamping straight on;
  // rodY positions its axis (free height slider, user ruling), rodD is
  // its DIAMETER. No skin over the tightening in rod mode (truss
  // only); the aft bulkhead is capped (rearAperture works: the pusher
  // path). All defaults inert = the historic table.
  // taperPanels (rod mode): flat cover sheets laid on the tightening
  // truss's longerons — the landing gear's V-panel idiom. 0 = bare.
  // (taperW RETIRED by T2.1: the boom frame's waist/top width rows are the
  // tightening's aft section; cageLiftLegacy lifts a saved factor.)
  taperOn: 0, taperLen: 0.6, taperPanels: 0,
  boomStyle: 0, rodY: 0, rodD: 0.12, rodIncl: 0,
  hangOn: 0, hangAt: 0.50, hangLen: 0.35, hangKeels: 1,   // (the hanging nacelle, the Archaeopteryx study's stage 3: off; GEN_HANG's mast)
  rodRootAft: 0, rodSocket: 0, rodSocketLen: 0.12, rodSocketGap: 0.012, rodSocketWall: 0.33, hullTailCut: 0,   // PETREL-LS: the tube's root aft of the bulkhead (0 = the rule: the bulkhead, or a hull's float section); its socket (0 auto, 1 on, 2 off)
  // CAR-1 (the user, 12 Nov: "no boom at all, an aeropod instead, and that would be the trunk"): the rod's TUBE
  // drawn or not - 0 on a rod-and-pod body leaves the pod ending at its bulkhead (the aero aft closes it), nothing aft
  rodOn: 1,
  // twin booms (2026-09-04): drawn by the wing layer off the trailing edge.
  // G267: the LOFT — a section (width x height) at each end of the body, a
  // squareness, and a fairing (length, cone -> ogive, cap) at each end.
  // boomD / boomTaper retired (GEN_MIGRATORS[8] lifts a v8 save's pair).
  boomTwin: 0, boomX: 1.2,
  boomWf: 0.16, boomHf: 0.24, boomWa: 0.112, boomHa: 0.168, boomSquare: 0,
  boomIncl: 0, boomCollar: 0.5, boomDy: 0, boomDz: 0,
  boomNoseLen: 0.35, boomNoseK: 0.7, boomNoseCap: 2,
  boomTailLen: 0.45, boomTailK: 0.7, boomTailCap: 2,
  // the aero aft (2026-09-04, cut 1): the cowl layer lofts it on the aft face
  aeroAftOn: 0, aeroAftLen: 0.9, aeroAftDroop: 0, aeroAftTip: 0.5,
  aeroAftShape: 0, aeroAftEdge: 0.6,         // G339: cone | blade | flat | fin, the edge's fraction
  // ARCHAEOPTERYX (11 Nov, the user: "an aero aft pod enabled here ... ignoring the engine and the shaft and everything,
  // just drawing"): 1 draws the aero aft over a pusher's bulkhead too - the drawing only, the engine and its shaft stay
  // where they are and fly as they did; 0 (every build before it) keeps the pusher's open face
  aeroAftOver: 0,
  // bubble crest (G15, superseded by canopy below — kept as a dev param):
  // a smooth longitudinal bump of the roof/ceil over the pilot+pax cabin.
  // h 0 = off (the fit identity path).
  crestH: 0, crestAt: 0.55, crestLoops: 1,
  // canopy (G16): 0 closed | 1 convertible (open pilot-bay top, windshield
  // stays — the baby-jodel design) | 2 open (windshield removed too) |
  // 3 bubble (the open base with the wsAft pillar ring DELETED + the
  // cageCanopy component on the recorded seam — G16c). The cut line is
  // the waistband TOP (the bottom option was DROPPED, user 2026-08-18:
  // "it causes only issues").
  canopy: 0, bubH: 0.79, bubAt: 0.45,      // 0.79: the user's default (2026-09-04)
  // bubble width: 1 = flush arcs; >1 bulges the crown shoulders past
  // the flanks (blown canopy) — the feet stay on the sills
  bubW: 1.0,
  // CANOPY CONTROL LOOPS (G18 S1, user ask): 1 = the single crown arc
  // (bubH/bubAt/bubW, the v4 path exactly); 2-3 add control arcs with
  // their own station/height/width — the column profile becomes a
  // Bezier through all of them (loops are CONTROLS, not interpolated —
  // the control-cage idiom).
  canLoops: 1, bubH2: 0.7, bubAt2: 0.25, bubW2: 1.0,
  bubH3: 0.6, bubAt3: 0.7, bubW3: 1.0,
  // ARCEAU FIT (user, replacing the S4 collapse): the hoop's upper
  // profile projects onto the canopy's own section and tucks one
  // glass-gap inside — it hugs the bubble whatever the loops do
  arcFit: 1,
  // AERO NOSE TO A POINT (user: the aero finish kept a flat
  // engine-sized face): collapses the aero ring onto the deck point.
  // 0 = template ring, 0.98 max keeps the cap grid non-degenerate —
  // visually a point, CC rounds it. Aft twin for the pod's tail cone.
  noseTip: 0, aftNoseTip: -1,
  // T2.3 (135, 2026-09-22): THE TIP COLLAPSE SPLIT — noseTip stays the
  // HORIZONTAL collapse (the ring's widths toward the deck point); noseTipV
  // is the VERTICAL one (keel and floor rising to the deck line, the crown
  // fading); -1 = follow noseTip, the one dial every build had. Aft twin.
  noseTipV: -1, aftNoseTipV: -1,
  // T2.3 (84): THE COWL EASE, BOTTOM — cowlEase eases the deck (the waist
  // level and its crown) along the loft; cowlEaseBot eases the keel and the
  // floor; -1 = follow cowlEase (every build before: one ease). Aft twin.
  cowlEaseBot: -1, aftCowlEaseBot: -1,
  // T2.3 (134): THE NOSE JOINT BAND — the frame band between the twin and
  // the nose ring (`pillarFront`, its own crease and livery section). 0
  // paints it as skin, no crease: the cowl meets the deck without a seam.
  noseJointOn: 1,
  // DECK-EDGE CREASE split from the cabin sill (user: the deck would
  // not smooth out — the cowl deck edge carried the global crSill):
  // -1 = follow crSill (fit identity); explicit 0..3 creases the nose
  // deck edge alone, aft twin for the pod's aft deck.
  crSillNose: -1, aftCrSillNose: -1,
  // RING WIDTHS (user: halfW scales everything proportionally — the
  // belly could not fatten locally): per-ring flank width offsets in
  // metres (waist + keel; the roof width stays with roofHalfW). Cabin
  // pillar = the arceau on the pod (shared, no aft twin); window /
  // screen / cowl loops get aft twins for the pod's mirrored stations.
  // (ringCabW / ringWinW / ringScrW RETIRED by T2.1 — the cabin, door-post
  // and windscreen FRAMES carry absolute widths now; cageLiftLegacy converts
  // a saved offset. The cowl loops are not frames and keep their rows; the
  // pod's aft twins stay as OFFSETS on the aft half, lifted for it alone.)
  ringCowl1W: 0, ringCowl2W: 0,
  aftRingWinW: -1, aftRingScrW: -1, aftRingCowl1W: -1,
  aftRingCowl2W: -1,
  // MIRRORED POD (G18 S2, user design): the aft body = the front half
  // [cabin|slope|cowl|nose] REFLECTED about the cabin-pillar mid-plane
  // (the arceau), boom extruded from the mirrored engine aperture. The
  // aft deck falls away exactly like the nose rises — the base a true
  // stick-out bubble needs, which no cutaway can give. 0 = fit path.
  mirror: 0,
  // AFT POD OVERRIDES (S2.5): the mirrored half re-emits the front
  // block with these substituted for their front params — mirroring is
  // the INITIAL geometry only (user ruling). -1 (below each param's
  // floor) = follow the front value. Only read with mirror 1.
  aftPilotLen: -1, aftWsRun: -1, aftNoseLen: -1, aftNoseW: -1,
  aftNoseH: -1, aftDroop: -1, aftNoseCrown: -1, aftCowlEase: -1,
  aftCowlBulge: -1,
  // ...completed to the FULL front set (user: "all controls just
  // needed to be duplicated"): the aft deck + aft cabin mirror the
  // nose + cabin sections control for control
  aftWsBaseLift: -1, aftWsTopOff: -1, aftWsBaseBow: -1,
  aftWsCeilBow: -1, aftCowlLoops: -1,
  // RING EDITOR (G18, user design): the aeroplane's shape = RINGS
  // (cross-sections) + LONGERONS (the rails through them). These move
  // a main ring's TOP (roof+ceil) or BOTTOM (keel+floor) points
  // bodily, in metres — direct cage manipulation, 0 = fit identity.
  // The aft/tail rings already carry absolute height params (aftRoofY/
  // aftKeelY/tailRoofY/tailKeelY); the waist and band lines are
  // longerons and never move with a ring.
  // (ringNoseTop/Bot, ringScrBot, ringWinTop/Bot, ringCabTop/Bot RETIRED by
  // T2.1 — see THE FRAMES below. The aft twins stay for the pod.)
  aftRingNoseTop: -1, aftRingNoseBot: -1,
  // =========================================================================
  // THE FRAMES (T2.1, 2026-09-21, the user's spec: "for every pillar we
  // should be able to independently set the top height, the bottom height,
  // the waist height, and the top width, the bottom width and the waist
  // width, and finally the top aft/fore, the bottom aft/fore and the waist
  // aft/fore"). The transverse rings of the fuselage are its FRAMES (the
  // stressed-skin word; formers on a wood/fabric build, bulkheads where
  // solid) — nose (the firewall), windscreen (the A-pillar pair), door post
  // (the quarter-bay post, expert), cabin, passenger, boom (the boom-root
  // ring: the tightening's aft pair with a taper, the AFT ring of the
  // passenger band without), tail. Every frame has nine rows, ABSOLUTE
  // METRES in cage units: height / width / fore-aft x top / waist / bottom.
  //   null  = FOLLOW: the frame takes exactly what the reference section
  //           and the template fractions derive for it (every build before
  //           this chantier, bit-identical — GATE FRAMES' corpus)
  //   number = the frame's own value; the resolver applies the DEVIATION
  //           from the derived default, rigidly (top moves roof+ceil, bottom
  //           keel+floor, waist its own waist+band — the per-station
  //           longeron G139.2 said was a cage change), widths to the level's
  //           half-width, fore/aft as a piecewise-linear z profile through
  //           the three levels, clamped on DISPLACEMENT (half the shorter
  //           neighbouring bay, the LEAN study's rule).
  // The fore/aft rows are OFFSETS from the frame's station (0 = as drawn;
  // stations are the section lengths' business). Rows a frame already had
  // keep their key and home: the boom's aftRoofY/aftKeelY, the tail's
  // tailRoofY/tailKeelY/tailHalfW, the windscreen's wsTopOff (top fore/aft)
  // and wsRun (waist fore/aft), the nose's noseLen (deck fore/aft). The
  // nose frame has three levels (deck, floor, keel), so its "top" is the
  // deck and there is no waist row.
  frNoseTopY: null, frNoseBotY: null, frNoseTopW: null, frNoseBotW: null,
  frNoseBotZ: 0,
  frWinTopY: null, frWinWaistY: null, frWinBotY: null,
  frWinTopW: null, frWinWaistW: null, frWinBotW: null, frWinBotZ: 0,
  frPostTopY: null, frPostWaistY: null, frPostBotY: null,
  frPostTopW: null, frPostWaistW: null, frPostBotW: null,
  frPostTopZ: 0, frPostWaistZ: 0, frPostBotZ: 0,
  frCabTopY: null, frCabWaistY: null, frCabBotY: null,
  frCabTopW: null, frCabWaistW: null, frCabBotW: null,
  frCabTopZ: 0, frCabWaistZ: 0, frCabBotZ: 0, frLeanCap: 0, boomRound: 0, boomRoundAt: 0.5,
  frPaxTopY: null, frPaxWaistY: null, frPaxBotY: null,
  frPaxTopW: null, frPaxWaistW: null, frPaxBotW: null,
  frPaxTopZ: 0, frPaxWaistZ: 0, frPaxBotZ: 0,
  frBoomWaistY: null, frBoomTopW: null, frBoomWaistW: null, frBoomBotW: null,
  frBoomTopZ: 0, frBoomWaistZ: 0, frBoomBotZ: 0,
  frTailWaistY: null, frTailTopW: null, frTailBotW: null,
  frTailTopZ: 0, frTailWaistZ: 0, frTailBotZ: 0,
  // THE PASSENGER RUN'S PROFILE: the rings between the passenger frame and
  // the cabin frame (second and later bays, the mid frames) interpolate the
  // two. 0 = straight (the G176 linear lerp, bit-identical); 1 = a curve —
  // ease 0..1 (0 linear, 1 a smooth S tangent at both frames, the lofted
  // look), bias -1..1 (+1 holds the passenger section and turns in the last
  // bay, -1 holds the cabin section — the "held" look), bulges -0.3..0.3
  // (a sin term on heights about the waist / on widths: negative pinches,
  // positive fills). With one bay there is no ring to bend: loops 0..2 add
  // non-structural former loops per bay (the crest idiom) so the curve reads.
  frPaxProfile: 0, frPaxEase: 0, frPaxBias: 0, frPaxBulgeH: 0, frPaxBulgeW: 0,
  frPaxLoops: 0,
  // THE REVEAL STAYS OFF BY DEFAULT, and this is a measured decision rather
  // than the old silence. The user asked for the real recess (2026-08-31) and
  // it is REACHABLE now — `winFrameW` and `winDepth` are rows, `doorDepth` is
  // a row under the door — but switching it on globally turns GATE FIT red on
  // 176 checks: cageWinFrames raises a TRIPLE RING round every glazed zone,
  // and the fitting placer reads those rings as extra skin, so a fitting the
  // resolves to three sites.
  //
  // WHERE THAT GOT TO (2026-08-31, and it is half solved): the bands are
  // MARKED now (`reveal: 1`), the mark is carried through cageSubdivide —
  // which is where the first attempt silently lost it, leaving the gate at
  // exactly 176 with the fix apparently in place — and _fit_site.js prefers
  // real skin over them, falling back to them only where they are the sole
  // body-material surface, which is the inside of a window frame and where
  // "no site at all" is the worse answer. GATE FIT: 176 red -> 22.
  //
  // THE 22 THAT REMAIN ARE NOT THE BANDS. They are `oatProbe` resolving to
  // three sites that are all GENUINE skin, so the reveal is changing the
  // FIELD — the sL/sC the lookup searches — and not merely adding faces.
  // GATE SURF goes red with it too, which points the same way. That is a
  // question about cageWindows's own vertex field and it is the chantier
  // this needs; until it is answered the recess is a choice, not a default.
  // Everything above is inert at winFrameW 0, so none of it costs anything
  // while it waits.
  winFrameW: 0, winDepth: 0.015, winBlow: 0, crGlass: 3.0,
  rimW: 0.012, rimWin: 1, rimWs: 1, rimDoor: 1, rimSides: 8, rimArc: 3,
  // THE JOINT IS A STRIP AND THE PANE STEPS DOWN INSIDE IT (G206, the user:
  // "look at the window joints too, they might be important suspect in the
  // windows looking bad" — they were). `rimRise` is the strip's rise as a
  // fraction of its half-width: 0.38 was a low tube, 0.22 on the stock rimW
  // (0.012 cage units, ~9 mm) is a 2 mm retaining strip, which is what holds a pane on
  // a light aeroplane (a doped tape on fabric, an alloy strip on ply and
  // metal). `paneInset` recesses the cut pane by that much (cage units,
  // like rimW: 0.0025 is ~1.9 mm at the stock unit) behind the skin, so the strip stands proud of the glass and the pane reads as
  // a solid set into a frame rather than a sticker with a line round it.
  rimRise: 0.22, paneInset: 0.0025,
  // THE FRAME IS RIVETED (G214): a head every `rimRivet` cage units along
  // the strip's crown (0.04 ~ 30 mm), 0 = a plain strip. Small low domes on
  // the strip, so they read as fasteners under the paint, never as beads.
  rimRivet: 0.04,
  // THE SKIN IS SCREWED TO THE FRAME (G214): heads along the real rings and
  // rails, painted with the skin. METRES, because they live in the metric
  // surface field: a 30 mm pitch, a 2.5 mm head, 0.4 mm proud. `memFast` 0
  // hides them; a tube + fabric fuselage never shows them (stitched, not
  // screwed), whatever the switch says.
  memFast: 1, memPitch: 0.030, memDia: 0.0025, memRise: 0.0004,
  // THE PANE HAS AN EDGE (G206.2): its thickness, cage units (0.004 ~ 3 mm),
  // emitted as a ring of quads off every cut pane's boundary in its own
  // section `paneEdge` — the bright green-white line an acrylic sheet shows
  // where its edge is not under a strip. `paneInset` may go NEGATIVE now
  // (a pane set PROUD of the skin, screwed over a fabric covering), which is
  // where the edge is seen at all on a strip-less window.
  paneThick: 0.004,
  doorOn: 1, doorPax: 0, doorDeep: 1, doorSill: 0.06, doorSillPax: 0.06,
  // THE DOOR'S OWN GAP and the REVEAL it sits in. `winFrameW` gates the whole
  // frame/recess pass (cageWinFrames returns immediately at 0), so `doorDepth`
  // and `winDepth` were dark from the day they were written — no rows, and
  // nothing to switch them on. The user asked for the real recess knowing it
  // changes every window on every build.
  // THE DOOR GAP, AUDITED (G207, the user: "I had asked for a gap for the
  // door, meaning a gap between the door panel and the fuselage, and small
  // opening ... there's even a 'draw the gap' option, but it does not do
  // anything"). Three things, and none of them was a gap: `rimDoor` drew a
  // rubber BEAD on the seam and was SUPPRESSED on every wood, tube and metal
  // interior ("a structural door carries no seal") — this aeroplane is wood,
  // so the switch did nothing; `doorDepth` only acted inside the window
  // REVEAL pass, which is off by default (it turns GATE FIT red); and the cut
  // door filled its hole exactly, coplanar, so there was nothing to see. Now:
  // a cut door SHRINKS in-surface by half `doorRim` (a real slit), steps
  // BACK by `doorDepth` (a real step, 3 mm), and `rimDoor` draws a flat dark
  // seal strip on the seam in every construction — the frame the interior
  // raises for a wood door is inside; the seal is outside.
  doorDepth: 0.004, doorRim: 0.020, bulkZ: 0,
  // DOOR REMOVED (G26.4): the door is DEFINED (jambs, sills, broken
  // longeron runs — all built) but the panel itself is deleted after
  // the cut, leaving the open doorway.
  doorGone: 0,
  // ZERO SKIN (G26.4): display-level — the viewer omits the fuselage
  // family (skin, pillars, taper, panels, doors) outright, beyond the
  // alpha slider; glass and all structure stay. Inert in this file.
  skinOn: 1,
  // NOSE-DECK (the user 10 Nov, the Ruckus: "the only fuselage part is the one on top of the nose where it meets the
  // windshield"): on an open frame (skinOn 0) the nose zone's top skin is drawn anyway - bar to bar, the firewall's ring
  // to the windscreen base's, on the computed surface (cageNoseDeck). Display-level like skinOn; absent at 0
  noseDeck: 0,
  // THE GLAZING SWITCH (2026-09-04): 0 drops every glass face from the drawn
  // (and so the flown) mesh — an open cockpit; display-level like skinOn,
  // JOINED as cabin.glazing so the glass is not billed either
  glazeOn: 1,
  // interior (G13): master + per-element flags — every element disjoint
  // and individually revertible
  intOn: 0, intBulk: 1, intFire: 1, intPillars: 1, shellT: 0.035,
  // FIRE SEAL (2026-09-03): the band round the fireproof sheet on the
  // firewall's engine side, in METRES of the plate's own plane. It is a
  // sealant joint, so the range that matters is 10..30 mm; 0 retires it and
  // takes the fireproof sheet out to the plate's own outline.
  fireSealW: 0.018,
  // SKIN THICKNESS (user, anti-clipping): the sheet linings' inward
  // depth — plywood/toele/cloth/composite shell — separated from
  // shellT (which keeps the pillars, posts and frames). 0 = the
  // per-construction defaults; raise it to pull every lining
  // conservatively deeper wherever panels graze the skin.
  skinT: 0,
  // construction idiom: 0 carbon (pillars+shell liner), 1 tube (welded
  // truss), 2 wood (plywood bathtub + pillar posts + floorboards)
  intCons: 0,
  intDash: 1, dashBack: 0.05, dashLip: 0.035, dashDepth: 0.35,
  instPod: 0,                          // (WEIGHT STUDY: no instrument pod - the dials on the dash)
  canClear: 0,                         // (the LS4: the canopy's arch drawn as the frame it is)
  dashCrease: 1.5,
  // DASH CROWN (G26.4): the panel face's top arc rises in the middle
  // above the windshield base line — the rounded instrument panel of
  // real cockpits. 0 = the historic horizontal extrusion.
  dashCrown: 0,
  // THE ARCH (G3340, DASH-REDESIGN): 1 = the glareshield, its lip and two
  // cheeks with a straight vertical forward edge, open underneath (the new
  // default); 0 = the closed box with the slanted bottom, which every build
  // saved before the row exists keeps (cageFromSpec). `dashLegs`: where the
  // arch's legs end — 0 the plate's bottom, 1 a side rail, 2 the floor.
  // G3451 (DASH-ARCH-SAVED, the user 25 Oct: "Yes, we should switch the saved planes to the new dashboard"):
  // `dashV` 1 marks a file saved after the switch - its dashStyle is a choice and stands. A file without it
  // takes the arch once at cageFromSpec, the box included (cageSpec wrote every row since G377, so a saved 0 was
  // the old default as often as a pick).
  dashStyle: 1, dashLegs: 1, dashV: 1,
  // THE SHOULDER (G325): the sill trim — an L-section sheet swept along the
  // window transition of each flank, W inboard then H down, from the dash
  // aft to the cabin pillar (run 0) or through the passenger bays (run 1).
  // On by default: the user asked for it "for all planes now". Built by
  // tools/_shoulder_gen.js, reached by cageShoulder at call time.
  // Cage units (the rows show ≈ metres): 0.09 / 0.27 / 0.003 are 6.7 cm,
  // 20 cm and 2.2 mm on the page's aeroplane (planeScale 0.745) — the user's
  // "5-10 cm lip, about 20 cm down".
  // G355 (the user): the lip 1.5 cm narrower, to sit with the dash's
  // border (0.09 -> 0.07 = 5.2 cm on the page's aeroplane); the drop 10 cm
  // (0.27 -> 0.135); and a BOTTOM LIP — the leg's edge bent back 90 deg
  // outboard over 2 cm (0.027), so the leg ends on a rolled corner.
  shoulderOn: 1, shoulderW: 0.07, shoulderH: 0.135, shoulderT: 0.003,
  shoulderLip: 0.027, shoulderRun: 0,
  // THE DOOR INNER PANEL (G3xx): a trim board inside each door from the
  // shoulder's leg to the door's bottom, standing off the door's innermost
  // surface (skin or liner, sampled) by the gap, inset from the cut edges by
  // the margin, chamfered, with an embedded map pocket. Off by default —
  // the user's "always optional". Cage units; the rows show ≈ metres.
  doorPanelOn: 0, doorPanelT: 0.008, doorPanelGap: 0.008, doorPanelMargin: 0.04,
  doorPanelPocket: 1,
  // G14: post-subsurf cutting of doors/windows into separate parts.
  // ALWAYS ON (2026-09-14, the user: "cut parts is an option that should
  // always be on, it is a relic"). The key stays so a file that carries it
  // still parses, but no row reaches it, cageFromSpec pins it at 1 whatever
  // the file says, and cageSpec no longer reads it — the doors and windows
  // are cut on every build, stock or saved. The stock 'piper cub' and every
  // save descended from it had it OFF through the template, which hid
  // `door removed` / `door recess` and left the door undrawn.
  cutParts: 1, explodeD: 0,
};

// ===========================================================================
// THE FRAMES (T2.1, 2026-09-21). See CAGE_PARAMS "THE FRAMES" for the model.
// ===========================================================================
// (ringPullIn STAYS a row: the sill pull-in narrows the window ring AND the
// windscreen base off it — a longeron-side fact, not one frame's.)

// frame -> the nine rows. A key without the fr prefix is a row the frame
// ALREADY HAD (kept its key and its machinery): the table reads it for the
// readout and applies no deviation for it.
const CAGE_FRAME_KEYS = {
  nose: { topY: 'frNoseTopY', botY: 'frNoseBotY',
          topW: 'frNoseTopW', botW: 'frNoseBotW',
          topZ: 'noseLen', botZ: 'frNoseBotZ' },
  win:  { topY: 'frWinTopY', waistY: 'frWinWaistY', botY: 'frWinBotY',
          topW: 'frWinTopW', waistW: 'frWinWaistW', botW: 'frWinBotW',
          topZ: 'wsTopOff', waistZ: 'wsRun', botZ: 'frWinBotZ' },
  post: { topY: 'frPostTopY', waistY: 'frPostWaistY', botY: 'frPostBotY',
          topW: 'frPostTopW', waistW: 'frPostWaistW', botW: 'frPostBotW',
          topZ: 'frPostTopZ', waistZ: 'frPostWaistZ', botZ: 'frPostBotZ' },
  cab:  { topY: 'frCabTopY', waistY: 'frCabWaistY', botY: 'frCabBotY',
          topW: 'frCabTopW', waistW: 'frCabWaistW', botW: 'frCabBotW',
          topZ: 'frCabTopZ', waistZ: 'frCabWaistZ', botZ: 'frCabBotZ' },
  pax:  { topY: 'frPaxTopY', waistY: 'frPaxWaistY', botY: 'frPaxBotY',
          topW: 'frPaxTopW', waistW: 'frPaxWaistW', botW: 'frPaxBotW',
          topZ: 'frPaxTopZ', waistZ: 'frPaxWaistZ', botZ: 'frPaxBotZ' },
  boom: { topY: 'aftRoofY', waistY: 'frBoomWaistY', botY: 'aftKeelY',
          topW: 'frBoomTopW', waistW: 'frBoomWaistW', botW: 'frBoomBotW',
          topZ: 'frBoomTopZ', waistZ: 'frBoomWaistZ', botZ: 'frBoomBotZ' },
  tail: { topY: 'tailRoofY', waistY: 'frTailWaistY', botY: 'tailKeelY',
          topW: 'frTailTopW', waistW: 'tailHalfW', botW: 'frTailBotW',
          topZ: 'frTailTopZ', waistZ: 'frTailWaistZ', botZ: 'frTailBotZ' },
};
const CAGE_FRAME_ORDER = ['nose', 'win', 'post', 'cab', 'pax', 'boom', 'tail'];
const CAGE_FRAME_NAMES = { nose: 'nose frame', win: 'windscreen frame',
  post: 'door-post frame', cab: 'cabin frame', pax: 'passenger frame',
  boom: 'boom frame', tail: 'tail frame' };

// the retired rows -> the frame rows a saved value lands on
const CAGE_LEGACY_FRAME = {
  ringNoseTop: ['frNoseTopY'], ringNoseBot: ['frNoseBotY'],
  ringScrBot: ['frWinBotY'], ringScrW: ['frWinWaistW', 'frWinBotW'],
  ringWinTop: ['frPostTopY'], ringWinBot: ['frPostBotY'],
  ringWinW: ['frPostWaistW', 'frPostBotW'],
  ringCabTop: ['frCabTopY'], ringCabBot: ['frCabBotY'],
  ringCabW: ['frCabWaistW', 'frCabBotW'],
  taperW: ['frBoomTopW', 'frBoomWaistW', 'frBoomBotW'],
  leanPaxDeg: ['frPaxTopZ', 'frPaxWaistZ', 'frPaxBotZ',
               'frBoomTopZ', 'frBoomWaistZ', 'frBoomBotZ'],
  leanCabDeg: ['frCabTopZ', 'frCabWaistZ', 'frCabBotZ'],
  leanPivot: [],
};
const CAGE_LEGACY_KEYS = Object.keys(CAGE_LEGACY_FRAME);
function cageHasLegacy(P) {
  if (!P) return false;
  for (const k of CAGE_LEGACY_KEYS) if (P[k] != null) return true;
  return false;
}

// THE FRAME TABLE: S.frames[frame] = { def, val, d, own } — def is what the
// derivation gives the frame's rings TODAY (read off the same S values
// cageResolve reads), val the row or def, d = val - def the deviation the
// resolver applies, own which rows are set. The nose and windscreen frames
// are applied right here on S.nose / S.ws.front|aft; the full-ring frames
// (post, cab, pax, boom, tail) are applied in cageResolve by name.
function cageFrameTable(P, S, F, A) {
  const c = S.cabin, W = c.halfW, Wr = c.roofHalfW, wY = S.waistY;
  const TAP = S.taper && S.taper.len > 0 ? S.taper : null;
  const nr = S.nose.ring;
  const D = {
    nose: { topY: wY - (S.nose.droop || 0), botY: nr.keel.y,
            topW: nr.deck.x, botW: nr.keel.x, topZ: P.noseLen, botZ: 0 },
    win:  { topY: c.roofY, waistY: wY + (S.ws.baseLift || 0), botY: F.keelY,
            topW: Wr, waistW: F.waist.x, botW: W,
            topZ: P.wsTopOff, waistZ: P.wsRun, botZ: 0 },
    post: { topY: S.ring.roofY != null ? S.ring.roofY : c.roofY, waistY: wY,
            botY: S.ring.keelY, topW: Wr, waistW: S.ring.waistHalfW, botW: W,
            topZ: 0, waistZ: 0, botZ: 0 },
    cab:  { topY: c.roofY, waistY: wY, botY: c.keelY,
            topW: Wr, waistW: W, botW: W, topZ: 0, waistZ: 0, botZ: 0 },
    pax:  { topY: TAP ? c.roofY : S.aft.roofY, waistY: wY,
            botY: TAP ? c.keelY : S.aft.keelYB,
            topW: Wr, waistW: W, botW: W, topZ: 0, waistZ: 0, botZ: 0 },
    boom: { topY: +P.aftRoofY, waistY: wY, botY: +P.aftKeelY,
            topW: Wr, waistW: W, botW: W, topZ: 0, waistZ: 0, botZ: 0 },
    tail: { topY: +P.tailRoofY, waistY: wY, botY: +P.tailKeelY,
            topW: S.tail.halfW, waistW: +P.tailHalfW, botW: S.tail.halfW,
            topZ: 0, waistZ: 0, botZ: 0 },
  };
  S.frames = {};
  for (const fk of CAGE_FRAME_ORDER) {
    const keys = CAGE_FRAME_KEYS[fk], def = D[fk], val = {}, d = {}, own = {};
    for (const q in keys) {
      const pk = keys[q], v = P[pk];
      const isOwn = !/^fr/.test(pk);
      const set = !isOwn && v != null && isFinite(+v);
      val[q] = set ? +v : def[q];
      own[q] = set;
      d[q] = set ? +v - def[q] : 0;
    }
    S.frames[fk] = { def, val, d, own };
  }
  // ---- the nose frame, on the ring + twin pair (rigid, as the ring editor
  // moved them; the deck lift rides S.nose.lift into noseLv) ----
  const dn = S.frames.nose.d;
  S.nose.lift = dn.topY;
  // THE NOSE'S BOTTOM SQUARENESS (12 Nov, FIT-PROCEDURE; the user: "the problem is the rounding of the nose section ...
  // these are pretty difficult parameters to access ... surfaced as being simply the roundness of the nose and the
  // bottom roundness of the nose"): the nose ring's keel point stands 0.21 inboard of its floor point - a chamfer at
  // every bottom corner that no frame row reaches (botW moves both). noseKeelSq 0..1 brings the keel point out under
  // the floor one (1: a square bottom corner, the box a square cowl seals onto). Absent / 0: the chamfer, to the bit.
  { const sq = Math.max(0, Math.min(1, +P.noseKeelSq || 0));
    if (sq > 0) for (const n of [S.nose.ring, S.nose.twin]) n.keel.x += (n.floor.x - n.keel.x) * sq; }
  if (dn.topW || dn.botY || dn.botW || dn.botZ)
    for (const n of [S.nose.ring, S.nose.twin]) {
      n.deck.x += dn.topW;
      for (const k of ['keel', 'floor']) {
        n[k].y += dn.botY;
        if (n[k].yC != null) n[k].yC += dn.botY;
        n[k].x += dn.botW;
      }
      if (dn.botZ) {
        // a lean of the ring's lower half: the deck stays, the keel moves
        // by the row, the floor by its height between the two
        const yD = wY - (S.nose.droop || 0) + dn.topY;
        const tz = y => dn.botZ * Math.max(0, Math.min(1.5,
          (yD - y) / Math.max(1e-6, yD - n.keel.y)));
        for (const k of ['keel', 'floor']) {
          n[k].z += tz(n[k].y);
          if (n[k].zC != null) n[k].zC += tz(n[k].yC != null ? n[k].yC : n[k].y);
        }
      }
    }
  // ---- the windscreen frame, on the A-pillar pair (slopeRing reads the
  // per-ring fields; both rings take the same deviation, the band stays a
  // prism). Top and waist fore/aft ARE wsTopOff / wsRun, so only the bottom
  // fore/aft is a deviation here; the floor interpolates in slopeRing. ----
  const dw = S.frames.win.d;
  for (const R of [F, A]) {
    R.roofY = c.roofY + dw.topY;
    R.ceil.y += dw.topY;
    R.Wr = Wr + dw.topW;
    R.waistDy = dw.waistY;
    R.waist.x += dw.waistW;
    R.floorY += dw.botY;
    R.keelX = W + dw.botW;
  }
  F.keelY += dw.botY;
  A.keel.y += dw.botY;
  F.keelZ = F.waist.z + dw.botZ;                      // wsFront's keel was planar with its waist
  A.keel.z += dw.botZ;
}

// WS-009 (the user, 30 Nov + 1 Dec, the Minimax and the Tiger Moth: "the cut-fuselage front section does not respond to
// the overall reference section, although it should"): A SET FRAME ROW RIDES THE REFERENCE SECTION. A frame row is an
// absolute height / half-width, null = follow; every aeroplane born from the page's defaults carries a SET windscreen
// bottom (the ringScrBot -0.015 seed, lifted by cageLiftLegacy), and a fitted card carries set cabin / passenger /
// boom rows - so moving a reference row left those rings where they stood: the round body's windscreen pair kept its
// belly while the cockpit ring and the nose dropped with the keel (a step in the forward decking), a fitted cockpit
// kept its whole section. Now an edit of a reference row moves every SET frame row by what its derived value moved, so
// the frame keeps its DEVIATION (what it hashes as, bench.js BENCH_FRAME_LEGACY) and the whole section answers. It
// rewrites rows in the editor's P only: the build reads P as before, so a saved card builds bit-identical. Fore/aft
// rows (offsets already) and a frame's own keys (aftRoofY, tailHalfW ...: values, not deviations) stand.
const CAGE_REF_ROWS = ['roofY', 'keelY', 'waistY', 'halfW', 'roofHalfW'];
function cageRefRide(P, k, v) {
  if (CAGE_REF_ROWS.indexOf(k) < 0 || P[k] == null || v == null || !isFinite(+v) || !isFinite(+P[k])) { P[k] = v; return P; }
  let F0 = null, F1 = null;
  try { F0 = cageSpec(Object.assign({}, P)).frames; } catch (e) { F0 = null; }
  // THE CHINE UNDER THE KEEL (the Mini-Max, the user's card): floorY is the section's bottom CORNER (the chine, WS-010;
  // the cabin floor the seats stand on is floorUp). A chine at or below the keel IS the body's bottom (the Mini-Max's
  // -0.498, the template's own, under a keel of -0.415), so the keel row moved nothing until it passed it; such a
  // chine now rides the keel's move. A chine above the keel is the section's own shape and stands, as before
  if (k === 'keelY' && P.floorY != null && isFinite(+P.floorY) && +P.floorY <= +P.keelY + 1e-9) P.floorY = +P.floorY + (+v - +P.keelY);
  P[k] = v;
  if (!F0) return P;
  try { F1 = cageSpec(Object.assign({}, P)).frames; } catch (e) { return P; }
  for (const fk of CAGE_FRAME_ORDER) {
    const keys = CAGE_FRAME_KEYS[fk];
    if (!F0[fk] || !F1[fk]) continue;
    for (const q in keys) {
      const pk = keys[q];
      if (!/^fr/.test(pk) || /Z$/.test(pk) || P[pk] == null || !isFinite(+P[pk])) continue;
      const dd = +F1[fk].def[q] - +F0[fk].def[q];
      if (isFinite(dd) && dd !== 0) P[pk] = +P[pk] + dd;
    }
  }
  return P;
}

// THE LIFT: a P that carries retired rows (a save from before T2.1, a preset
// written against the ring editor, the pod's aft twins substituted onto the
// aft half) is converted to the frame rows — the offset lands as an ABSOLUTE
// value against the same P's own derivation, so the aeroplane is the one it
// was (GATE FRAMES' corpus is the proof), and the retired keys are dropped
// so a file never carries two homes. A lean is converted at the resolved
// rings exactly as the shear applied it, clamp included.
function cageLiftLegacy(P0) {
  const P = { ...P0 };
  const L = {};
  for (const k of CAGE_LEGACY_KEYS) { if (P[k] != null) L[k] = P[k]; delete P[k]; }
  const has = k => L[k] != null && isFinite(+L[k]);
  const nz = k => has(k) && Math.abs(+L[k]) > 1e-12;
  const S = cageSpec(P);                              // the clean derivation
  const FR = S.frames;
  const setAbs = (fk, q, off) => {
    const pk = CAGE_FRAME_KEYS[fk][q];
    if (P[pk] != null && isFinite(+P[pk])) return;    // the row already speaks
    P[pk] = FR[fk].def[q] + off;
  };
  if (nz('ringNoseTop')) setAbs('nose', 'topY', +L.ringNoseTop);
  if (nz('ringNoseBot')) setAbs('nose', 'botY', +L.ringNoseBot);
  if (nz('ringScrBot')) setAbs('win', 'botY', +L.ringScrBot);
  if (nz('ringScrW')) { setAbs('win', 'waistW', +L.ringScrW); setAbs('win', 'botW', +L.ringScrW); }
  if (nz('ringWinTop')) setAbs('post', 'topY', +L.ringWinTop);
  if (nz('ringWinBot')) setAbs('post', 'botY', +L.ringWinBot);
  if (nz('ringWinW')) { setAbs('post', 'waistW', +L.ringWinW); setAbs('post', 'botW', +L.ringWinW); }
  if (nz('ringCabTop')) setAbs('cab', 'topY', +L.ringCabTop);
  if (nz('ringCabBot')) setAbs('cab', 'botY', +L.ringCabBot);
  if (nz('ringCabW')) { setAbs('cab', 'waistW', +L.ringCabW); setAbs('cab', 'botW', +L.ringCabW); }
  if (has('taperW') && S.taper && !S.rod && Math.abs(+L.taperW - 1) > 1e-12) {
    // the tightening's aft ring was W x taperW wide (roof width scaled alike)
    const w = Math.max(0.1, Math.min(1, +L.taperW));
    setAbs('boom', 'waistW', FR.boom.def.waistW * (w - 1));
    setAbs('boom', 'botW', FR.boom.def.botW * (w - 1));
    setAbs('boom', 'topW', FR.boom.def.topW * (w - 1));
  }
  // THE LEAN: z -= k (y - pivot) on the pair's rings, k clamped so the roof
  // travels at most half the shorter neighbouring bay (the study's rule)
  if ((nz('leanPaxDeg') || nz('leanCabDeg')) && !P.mirror) {
    // the shear acted on the rings WITH the ring offsets above already in
    // them: resolve the lifted P, not the bare one
    const R = cageResolve(cageSpec(P));
    const rings = R.rings;
    const pivot = L.leanPivot || 'floor';
    const lean = (name, deg, frames) => {
      const i = rings.findIndex(r => r.name === name);
      if (!deg || i < 1 || i + 2 >= rings.length) return;
      const rA = rings[i], rB = rings[i + 1];
      const pv = pivot === 'mid' ? (rA.lv.roof.y + rA.lv.keel.y) / 2
               : (rA.lv[pivot] || rA.lv.floor).y;
      let k = Math.tan(deg * Math.PI / 180);
      const span = Math.min(
        Math.abs(rings[i - 1].lv.waist.z - rA.lv.waist.z),
        Math.abs(rB.lv.waist.z - rings[i + 2].lv.waist.z));
      const shift = Math.abs(k * (rA.lv.roof.y - pv));
      if (shift > 0.5 * span) k *= 0.5 * span / shift;
      // each frame of the pair takes the profile at its OWN ring's levels
      for (const [fk, r] of frames) {
        const pk = CAGE_FRAME_KEYS[fk];
        if (!P[pk.topZ]) P[pk.topZ] = -k * (r.lv.roof.y - pv);
        if (!P[pk.waistZ]) P[pk.waistZ] = -k * (r.lv.waist.y - pv);
        if (!P[pk.botZ]) P[pk.botZ] = -k * (r.lv.keel.y - pv);
      }
    };
    if (nz('leanPaxDeg')) {
      const i = rings.findIndex(r => r.name === 'pilPaxA');
      if (i >= 0)
        lean('pilPaxA', +L.leanPaxDeg, S.taper && S.taper.len > 0
          ? [['pax', rings[i]]]                          // both rings are the pax frame
          : [['boom', rings[i]], ['pax', rings[i + 1]]]); // A = boom frame, B = pax frame
        // (with no pax bay rings[i+1] is pilCabA, which IS the passenger
        // frame's station then — the resolver applies the pax profile to it)
    }
    if (nz('leanCabDeg')) {
      const i = rings.findIndex(r => r.name === 'pilCabA');
      if (i >= 0) lean('pilCabA', +L.leanCabDeg, [['cab', rings[i]]]);
    }
  }
  // a zero fore/aft row is the default; keep the file slim
  for (const fk of CAGE_FRAME_ORDER)
    for (const q of ['topZ', 'waistZ', 'botZ']) {
      const pk = CAGE_FRAME_KEYS[fk][q];
      if (/^fr/.test(pk) && P[pk] != null && Math.abs(+P[pk]) < 1e-12) P[pk] = 0;
    }
  return P;
}

// aft-param table: [aftKey, frontKey, sentinel-threshold] — used by
// cageSpec (substitution into the aft half's spec) and by the pages'
// FOREVER-SPLIT (user ruling): the moment the pod is on, aft sliders
// still below their threshold take a ONE-SHOT copy of the front's
// current value and are independent from then on.
const CAGE_AFT_SUB = [
  ['aftPilotLen', 'pilotLen', 0.1], ['aftWsRun', 'wsRun', 0.1],
  ['aftNoseLen', 'noseLen', 0.1], ['aftNoseW', 'noseW', 0.2],
  ['aftNoseH', 'noseH', 0.02], ['aftDroop', 'noseDroop', -0.5],
  ['aftNoseCrown', 'noseCrown', -0.01],
  ['aftCowlEase', 'cowlEase', -0.01],
  ['aftCowlBulge', 'cowlBulge', 0.2],
  ['aftWsBaseLift', 'wsBaseLift', -0.01],
  ['aftWsTopOff', 'wsTopOff', -0.01],
  ['aftWsBaseBow', 'wsBaseBow', -0.01],
  ['aftWsCeilBow', 'wsCeilBow', -0.01],
  ['aftCowlLoops', 'cowlLoops', -0.5],
  ['aftRingNoseTop', 'ringNoseTop', -0.5],
  ['aftRingNoseBot', 'ringNoseBot', -0.5],
  ['aftNoseTip', 'noseTip', -0.01],
  ['aftNoseTipV', 'noseTipV', -0.5],          // T2.3: -1 = follow the front (which may itself follow noseTip)
  ['aftCowlEaseBot', 'cowlEaseBot', -0.5],
  ['aftCrSillNose', 'crSillNose', -0.5],
  ['aftRingWinW', 'ringWinW', -0.5],
  ['aftRingScrW', 'ringScrW', -0.5],
  ['aftRingCowl1W', 'ringCowl1W', -0.5],
  ['aftRingCowl2W', 'ringCowl2W', -0.5],
];

// ---------------------------------------------------------------------------
// THE SPEC BOUNDARY. The game's spec (src/core/60_gen_spec.js) carries a
// build's fuselage in `spec.cage`; these are the ONLY conversion, both ways,
// so the bench and the garage cannot drift into two dialects.
//
// A build carries its DEVIATIONS, never a copy of the template: the defaults
// are CAGE_PARAMS above and stay there, which is what lets a spec written
// before a parameter existed simply pick that parameter's default up — the
// same migration-by-defaulting the game spec's own genDefaults performs, and
// the reason `spec.cage: null` reads "the template" rather than "no cage".
// ---------------------------------------------------------------------------
function cageDefaults() {
  return JSON.parse(JSON.stringify(CAGE_PARAMS));
}

// VIEW KEYS ARE NOT DESIGN. `explodeD` is HOW YOU LOOK at the build, not
// what the build is — the view panel says so in as many words — but it has
// always lived in P alongside the parameters, so `cageToSpec`'s "everything
// that differs from the template" swept it into the saved spec. Two ways it
// bit: a build saved mid-inspection carried an explode distance forever, and
// the G46 visual snapshot froze the EXPLODED aeroplane into the mesh that
// flies. Declared here rather than guessed, and skipped in both directions.
// (G63.)
// (ENGINE-DIALS B: the propeller's pitch row is a view of spec.prop.pitch - _cage_eng.js PROP_PITCHES - never a cage key)
const CAGE_VIEW_KEYS = { explodeD: 1, gearPos: 1, gearLvPos: 1, skiPos: 1, propPitch: 1 };   // (RETRACT: the gear preview's position is how you look at it, never saved; WILGA-GEAR: the trailing-link preview too; SKIS: the wheel-ski's skiPos, which the save already skipped - GATE SAVE)

// LAYER PARAMETERS RIDE THROUGH. The cage's own parameters are CAGE_PARAMS,
// but a bench page also carries its layers' (the crew's seats, controls and
// occupants live in _cage_crew.js and are declared only in the page's defaults).
// Both directions therefore pass a key they do not recognise straight through
// instead of dropping it: a build file has to be able to carry the cockpit, and
// the generator reads only the keys it knows, so an unknown one is inert here.
//
// AND THEIR DEFAULTS ARE DECLARED — in the page's own `defaults` block, which
// is THE DEFAULT AEROPLANE (_cage_page5.js: "one default aeroplane, each page
// showing the parts it has loaded"; every layer merges its own table into it
// at load). This boundary used to compare against CAGE_PARAMS alone, so every
// layer key read as a deviation and a build that WAS the template still wrote
// the whole layer population into `spec.cage` — 518 keys frozen at their
// 2026-08-30 values, meaning no later change to a layer default could ever
// reach a saved build (G106; the cost paragraph that used to stand here
// predicted exactly this and named the fix). The declaration is read LAZILY,
// at conversion time, because the page and its layers load in their own order
// and some node tools load none of them — with no page in scope both
// directions behave exactly as before.
//
// The baseline is deliberately SPLIT: CAGE_PARAMS keys compare against the
// TEMPLATE (the page's jodel flavour of a cage key is a genuine deviation and
// keeps riding in the stock design), layer keys compare against the DEFAULT
// AEROPLANE, which is the only place they are declared and the value every
// build actually boots with.
function cageLayerDefaults() {
  const pg = typeof window !== 'undefined' && window.CAGE_PAGE;
  const d = pg && pg.defaults;
  const out = {};
  if (d) for (const k in d) {
    if (k in CAGE_PARAMS || k in CAGE_VIEW_KEYS) continue;
    if (k in CAGE_LEGACY_FRAME) continue;       // T2.1: an offset seed, never a layer default
    if (typeof d[k] === 'function') continue;
    out[k] = d[k];
  }
  return out;
}
const cageSameVal = (a, b) => a === b ||
  (a && b && typeof a === 'object' && typeof b === 'object' &&
   JSON.stringify(a) === JSON.stringify(b));

// THE PILOT'S ROWS (G3700): `pil<Row>` now, `CAGE_PILOT_OLD`
// the name a file saved before it carries (cageFromSpec's one alias, and the
// name bench.js hashes the row under so a certificate keeps its fingerprint);
// CAGE_PILOT_GONE the retired rows nothing reads (carried in `fpLegacy`).
const CAGE_PILOT_ROWS = ['On', 'Recline', 'Elbows', 'Knees', 'HandGrip', 'Fist',
  'Idle', 'HandsApart', 'FistL', 'FistR', 'GripL', 'GripR'];
const CAGE_PILOT_OLD = r => 'dum' + r;
const CAGE_PILOT_GONE = ['pilotWho', CAGE_PILOT_OLD('Size'), 'paxSize', CAGE_PILOT_OLD('Markers')];

// spec | bare cage object | null  ->  a FULL parameter set.
// A null field means "as the template" exactly as it does in the game spec, so
// a build may null a single parameter to hand it back rather than restating it.
function cageFromSpec(spec) {
  const P = Object.assign(cageDefaults(),
    JSON.parse(JSON.stringify(cageLayerDefaults())));
  const c = spec && typeof spec === 'object'
    ? (spec.cage !== undefined ? spec.cage : spec)
    : null;
  if (c && typeof c === 'object' && !Array.isArray(c))
    for (const k in c) {
      if (k in CAGE_VIEW_KEYS) continue;          // an older file may carry one
      if (c[k] !== undefined && c[k] !== null) P[k] = c[k];
      else if (c[k] === null && (CAGE_FOLLOW_NULL.has(k) || /^eu\d+r?_/.test(k))) P[k] = null;   // (ENGUNITS E1: a unit's own absent row)   // WS-011: a follow row whose default is a number
    }
  // G180 MIGRATIONS, at the one door a saved cage comes through. (1) The
  // TANDEM layout is retired: every bay seats the cockpit's row now, so a
  // tandem IS one abreast with a bay, and `seatLayout 2` reads as 0. (2) The
  // SECOND OCCUPANT switch became per-section occupancy: an older file that
  // carried `dum2On` (only a 0 ever rode in spec.cage — 1 was the default)
  // and none of the section rows gets the sections it meant: all full, or
  // nobody but the pilot. A file with no `dum2On` was at the default, which
  // the section rows' own defaults reproduce. The old key does not survive.
  if (Math.round(P.seatLayout) === 2) P.seatLayout = 0;
  // ENGINE-DIALS C (9 Nov): THE SUSPENSION'S STIFFNESS BECAME A ROW (s1Stiff -> gear.stiffness). A file that flew a
  // stiffness the row never held (the DC-3-alike's 3, set in the spec by DC3-BUILD) loads with the row AT that
  // stiffness, so it flies what it flew and the row shows it; a file at 1 (every other) is the row's absent default
  if (c && typeof c === 'object' && c.s1Stiff == null && spec && spec.gear && Number.isFinite(+spec.gear.stiffness)
      && +spec.gear.stiffness !== 1) P.s1Stiff = +spec.gear.stiffness;
  // (3) THE CUT IS NOT A CHOICE (2026-09-14): a file that carries
  // `cutParts 0` — the stock cub and its descendants, through the old
  // template — loads with the cut on, like every other build.
  P.cutParts = 1;
  if (c && typeof c === 'object' && 'dum2On' in c &&
      c.cabOcc == null && c.paxOcc1 == null && c.paxOcc2 == null &&
      c.paxOcc3 == null && c.paxOcc4 == null) {
    const on = +c.dum2On ? 1 : 0;
    P.cabOcc = on;
    for (let n = 1; n <= 4; n++) P['paxOcc' + n] = on ? 2 : 0;
  }
  delete P.dum2On;
  delete P.seatPitch;                            // the bays are the pitch now
  // (COMMS-SECTION, 8 Nov) THE BEACON'S OWN SWITCH: the skin beacon was in the aerials' family (`accAerials`, "aerials &
  // lights"); it is a light now (Lights) with `accBeacon`. A file from before carries no accBeacon: it takes the
  // aerials' switch it was saved under, so a build saved with them off keeps its beacon off (and one at the default, both on)
  if (c && typeof c === 'object' && !Array.isArray(c) && c.accBeacon == null && c.accAerials != null)
    P.accBeacon = Math.round(+c.accAerials) ? 1 : 0;
  // (4) THE FRAMES (T2.1): a file from before the frame chantier carries the
  // ring editor's offsets, the lean and the taper width — lifted here into
  // the frames' absolute rows, and the retired keys dropped, so a save
  // never carries two homes (cageSpec lifts too, for any other door)
  // (5) THE DASH (G3340 -> G3451): every file saved before the switch (no
  // `dashV`) takes the arch ONCE - the user, 25 Oct: "Yes, we should switch
  // the saved planes to the new dashboard" (G3340 had kept them on the box,
  // item 11). The dash it was drawn with stays on the file as `dashWas` /
  // `dashLegsWas` (a file without the row had loaded as the box, 0): the
  // bench's fingerprint hashes THOSE, so every certificate, signed leg and
  // career airframe stamped on the box still matches (bench.js
  // benchStripCosmetic). A box picked after the switch stands (dashV 1).
  // A null cage is the template (the arch, dashV 1, nothing was).
  if (c && typeof c === 'object' && !Array.isArray(c) && c.dashV == null) {
    P.dashWas = c.dashStyle == null ? 0 : Math.round(+c.dashStyle || 0);
    P.dashLegsWas = c.dashLegs == null ? 1 : Math.round(+c.dashLegs);
    if (P.dashWas !== 1) P.dashLegs = 1;           // the box's legs row was never shown: the arch's default
    P.dashStyle = 1; P.dashV = 1;
  }
  // (6) THE PILOT'S OWN ROWS (G3700, DUMMY-RETIRE; the user, 25 Oct: "retire
  // everything related to the dummy"). THE ONE ALIAS: the pilot's rows were
  // named for the crash-test figure the cage seated before the characters -
  // `dum<Row>` reads as `pil<Row>`, the value as saved (a file that carries
  // the new name keeps it), and the old name does not survive. The pilot is
  // the racer (no `pilotWho`), nobody has a stature (`dumSize`, `paxSize`:
  // every character sits at its own height) and the eye markers are gone
  // (`dumMarkers`). The co-pilot's pick `copWho` (0 mixed, 1 the retired
  // figure, 2.. a character) reads as `cabWho` (0 mixed, 1.. a character).
  // A CERTIFICATE KEEPS ITS FINGERPRINT: the bench hashed these rows under
  // their saved names, so the retired ones a file carried ride on unread in
  // `fpLegacy` (bench.js benchStripCosmetic hashes them as they were, and the
  // renamed ones under CAGE_PILOT_OLD) - Rufus's shipped certificate and every
  // builder's own still match. A build made from here on carries none.
  const cc = c && typeof c === 'object' && !Array.isArray(c) ? c : null;
  for (const r of CAGE_PILOT_ROWS) {
    const old = CAGE_PILOT_OLD(r);
    if (cc && old in cc && cc['pil' + r] == null) P['pil' + r] = cc[old];
    delete P[old];
  }
  if (cc && 'copWho' in cc && cc.cabWho == null) {
    const v = Math.round(+cc.copWho || 0);
    P.cabWho = v >= 2 ? v - 1 : 0;
  }
  const fpl = {};
  for (const k of CAGE_PILOT_GONE) {
    if (cc && cc[k] != null && !(P.fpLegacy && k in P.fpLegacy)) fpl[k] = cc[k];
    delete P[k];
  }
  delete P.copWho;
  if (Object.keys(fpl).length) P.fpLegacy = Object.assign({}, P.fpLegacy || {}, fpl);
  if (cageHasLegacy(P)) return cageLiftLegacy(P);
  return P;
}

// a full parameter set -> the value for `spec.cage`: EVERY design row (G377,
// the user: "shouldn't we save all slider values? ... allowing survival of
// values whose defaults may get updated"). G106 wrote the deviations alone
// so that a row at its default would follow the template — and today that
// is the defect: the defaults MOVE (a crease default, the shoulder's width
// and height, all in one day) and every saved aeroplane moved with them,
// with no record of what it had looked like. A file now fixes every row it
// knows, cage rows and layer rows alike. A row the file predates still takes
// the default of the day (unavoidable in any format — which is why a new
// row lands with the default that reproduces the build before it, docs/
// SHARED-TREE-PRACTICES §7). The view keys and the functions stay out; an
// empty set is still null, which is what the spec field means by null.
// Loading (cageFromSpec) is unchanged: a slim file from before still
// resolves — what it names it fixes, what it predates takes the default.
// G3511: THE OPENING ROWS ARE ABSENT WHILE EVERY SECTION IS CLOSED. The file
// states every row it knows (G377) — so a new row would ride into every saved
// build the moment the editor saw it, and move every key the game hashes a
// build by (the def, the certificate store's, the bench's, the parked
// fleet's, the procurement's: STOL-WING-2's G2827 finding). While no section
// is open the rows are inert, so they are written only once one is: a build
// that never opened a cockpit is byte for byte the build it was.
const CAGE_OPEN_ROWS = ['cpOpen', 'paxOpen1', 'paxOpen2', 'paxOpen3', 'paxOpen4',
  'openCut', 'openFore', 'openAft', 'openRim', 'openScreen', 'openScreenH', 'openScreenRake'];
// G3515: a layer row that is ABSENT at 0 the same way (the rear-pilot seat): a
// build that never set it keeps every key it had
const CAGE_ZERO_ABSENT = ['pilotRear', 'hullOn', 'noseDeck'];
// HULL-B1: the boat rows, written only while the hull is on (the CAGE_OPEN_ROWS idiom)
const CAGE_HULL_ROWS = ['hullBeta', 'hullBetaBow', 'hullBetaA', 'hullStepZ', 'hullHs', 'hullSteps', 'hullStep2Z', 'hullHs2',
  'hullTips', 'hullTipAt', 'hullTipKg', 'hullTipY', 'hullAftDeg', 'hullNoseBase', 'hullTubLen', 'hullTubRise', 'hullTubEnd', 'hullTubH', 'hullDeep', 'hullSpon', 'hullSponKg', 'hullSponY', 'hullSponX', 'hullSponW', 'hullSponC', 'hullSponK', 'hullSponT', 'hullSponTaper', 'hullSponDih',
  'hullFlute', 'hullFluteN', 'hullFluteAt', 'hullFluteBow', 'hullFluteAft', 'hullStrakes', 'hullStrakeW', 'hullStrakeLen', 'hullRocker', 'hullSkirt', 'hullTipPlane', 'hullTipLen', 'hullTailCut'];
// PILLAR-ANCHORS (3 Nov, the user's call through A0: every saved build with doors takes the pillar snap, and a door
// stop of 75 deg): rows ABSENT AT THEIR DEFAULT - a file that never set one loads it at the default (the snap on,
// the stop at 75), and a save writes the row only when it differs, so no saved build gains a key the game hashes
// (HULL-B26: the tip's own shape - length 0 / drop 0 = the kind's own, fullness 1 = the aerofoil)
const CAGE_DEFAULT_ABSENT = { rodOn: 1, spinOn: 1,   // (CAR-1: the rod's tube and the spinner's cone, drawn - absent at 1, as every build before them)
  wrudX: 0, wrudY: 0, wrudZ: 0, twlockX: 0, twlockY: 0, twlockZ: 0, dumpX: 0, dumpY: 0, dumpZ: 0, gearEmgX: 0, gearEmgY: 0, gearEmgZ: 0, towX: 0, towY: 0, towZ: 0,   // (WS-496: the options' pull knobs' places, where the crew puts them)
  conFit: 0, conW: 0, conH: 0, conL: 0, conZ: 0, flapCon: 0, hbCon: 0, flapY: 0, flapS: 1, trimS: 1, parkS: 1, fselS: 1,
  abrX: 0, abrY: 0, abrZ: 0, abrS: 1, hbX: 0, hbY: 0, hbZ: 0, gearLX: 0, gearLY: 0, skiX: 0, skiY: 0,   // (WS-497: the controls' moves and sizes, the console's size)
  canClear: 0, certCat: 0, dashHood: 0, wgBrake: 0, wgBrakeAt: 0.30, wgBrakeLen: 0.16, wgBrakeH: 0.20, towHook: 0, instPod: 0, s1Ul: 0, finRudBelow: 0, ctlRuns: 0, rodMat: 0, rodWallMm: 1.2, pilSnap: 1, doorStop: 75, wgStrutPil: 0, wgStrutSta: 0.5, wgTipBow: 0, wgTipDroop: 0, wgTipFull: 1,
  wgTipSkid: 0, wgTipSkidH: 0.10,   // (TIP-SKID: the wingtip skid, off; its depth)
  wgFillet: 0,   // (WING-FILLET: the wing root's fillet radius, none - every build before it)
  stAllMove: 0, stabUp: 14, stabDn: 4,   // (STABILATOR, 1 Dec: the stab + elevator every build had; the travel when on)
  vtWheels: 0, vtD: 0.20, vtWide: 0, vtFork: 0.03, vtCastor: 0, vtBar: 0, vtBarAt: 0.5,   // (LAZAIR: the V hung down's tip wheels, off; their size, tyre, fork, castoring)
  wgBrake: 0, wgBrakeAt: 0.30, wgBrakeLen: 0.16, wgBrakeH: 0.20,   // (AIRBRAKES: none; a Standard Class's box when on)
  s2Nose: 0,                         // (MONOWHEEL: the third unit's leaf spring at the tail, as ever)
  // (MASTER-GREEN 22 Nov: ELECTRIC-TRAINER cfe477466's four rows that had no entry here. Its message says "new rows, each
  // absent at its default", but these four were WRITTEN at their defaults into every build the load door joined, and the
  // certificate's fingerprint, the parked bake's, the certificate store's key and the procurement's all moved for every
  // aeroplane at train L40h (GATE STOL: "keys MOVED" on all six validated builds; SKIS, the def). Absent again at these
  // values; the Electric trainer's own card sets them and keeps them)
  frLeanCap: 0, boomRound: 0, boomRoundAt: 0.5, finVentralLand: 0,
  // (MASTER-GREEN 23 Nov, train L40J: CESSNA-REFIT 5a34dcfca's three cowl rows, the same leak. Its message says "new garage
  // rows, all absent at default", but keelLevel, deckLevel and deckFall were WRITTEN at 0 into every build the load door
  // joined, and the four keys moved again for every aeroplane. Absent at 0; the 172's card sets them and keeps them)
  cw_keelLevel: 0, cw_deckLevel: 0, cw_deckFall: 0,
  // (L40U 2 Dec, the same leak a third time: SPIT-FIX a5c2be6ed's prop shaft offset row engShaftDy was WRITTEN at 0 into every
  // build the load door joined - GATE SKIS 7 witnesses' defs, GATE STOL's keys MOVED on cub / jodel / floats / rufus. Absent at 0;
  // the join reads an absent row as 0, a Spitfire's card keeps its own)
  engShaftDy: 0,
  s1Sink: 0, s2Sink: 0,              // (MONOWHEEL: no wheel sunk into the body)
  s1Ul: 0,                           // (WEIGHT STUDY L6: no ultralight monowheel)
  towHook: 0,                        // (no tow hook)
  certCat: 0,                        // (the normal category, +3.8 g)
  dashHood: 0,                       // (no instrument hood: the flat board)
  rodHub: 0,                         // (the hub's rear socket: the rod on the aft bulkhead, as ever)
  hangOn: 0, hangAt: 0.50, hangLen: 0.35, hangKeels: 1,   // (the hanging nacelle: the cabin carries the wing, as ever; GEN_HANG's mast)
  bpCabPyAt: 0.40, bpCabPyLen: 0.55, // (the hub's pylon on the chord: HULL-B78's own)
  wgStrutSec: 0, wgJury: 0,   // STRUT-OPTIONS (2026-11-10): the strut's section and jury strut, absent at none
  stBrace: 0, bpWireSec: 0,   // PHYSICS-AUDIT step 2 (2026-11-21): the tailplane's bracing (by its skin) and the flying wires' section (round), absent at 0
  hullFlute: 0, hullFluteN: 2, hullFluteAt: 0.55, hullFluteBow: 0.85, hullFluteAft: 0, hullStrakes: 0, hullStrakeW: 0.05, hullStrakeLen: 0.8, hullRocker: 0, hullSkirt: 0, hullTipPlane: 0, hullTipLen: 0,   // (HULL-B39, B43, B44, B45, PETREL-LS)
  // COMMS-SECTION ready 2 (9 Nov): the GPS puck's and the ELT whip's nudges - every older row's are written at 0 in
  // every save; these two rows' are absent at 0, so no saved build gains a key (L35d's STOL lesson)
  acc_gpsAerial_sL: 0, acc_gpsAerial_lv: 0, acc_eltAerial_sL: 0, acc_eltAerial_lv: 0,
  // C172-CLIP part 2 (9 Nov): the elevators' own end inset (_cage_hinge.js hgOutSt), 0 = the surfaces' hgOut
  hgOutSt: 0,
  // SEAT-WIDTH / SIT-OFFSET (the user 21 Nov): the seat's width x and the crew's bottom on the seat
  seatW: 1, pilSitZ: 0, pilSitY: 0, paxSitZ: 0, paxSitY: 0,
  // ENGINE-DIALS (9 Nov): the engine's tune and build (eng_bmepK, eng_massK: 1), the reduction's ratio (1), the maximum
  // rpm (0 = rated) and the constant-speed propeller (0) - applyEngPreset writes every engine row, so without this a
  // save would carry them into every cage
  eng_bmepK: 1, eng_massK: 1, eng_gearRatio: 1, eng_rpmMax: 0, eng_cs: 0,
  s1Stiff: 1,   // (ENGINE-DIALS C: the mains' suspension stiffness)
  // SKIS (13 Nov): the ski gear's rows at "no skis" (the core's GEN_SKI_ROW_OFF: the same table)
  gearSki: 0, skiL: 0, skiW: 0, skiTip: 0, skiAt: 0.585, skiInc: 3, skiT: 1, skiTL: 0, skiTW: 0, skiSkin: 0.051, skiBeam: 0.57, skiNotchAt: 0.49, skiMat: 0, skiColor: 0, skiHeelW: 1, skiProt: 0.03,
  // WILGA-GEAR: the trailing-link leg's rows, per station (the core's GEN_LEVER_ROW_OFF: the same table)
  ...(() => { const d = { lvArm: 0.4, lvAng: 62, lvComp: 12, lvTop: 0.72, lvReach: 0.45, lvStat: 0.07, lvLegW: 0.09, lvRootAng: 80, lvBoot: 0, lvJoint: 0,
      twStyle: 0, twPostLen: 0.28, twPostD: 0.07, twGuard: 1, twNode: 0,   // (PC6-TAILWHEEL: + the oleo tailwheel's rows, _gear_page.js)
      agIn: 0.4, agOut: 0.45, agBend: 90, agTilt: 0, agSusp: 0 }, o = {};   // (ANGLED-LEG, WS-482: + the angled leg's rows)
    for (const k in d) { o[k] = d[k]; for (const i of [1, 2]) o['s' + i + '_' + k] = d[k]; }   // (the gear page's flat base copy too)
    return o; })() };
// RETRACT (G3511's rule): THE RETRACTABLE GEAR'S ROWS ARE ABSENT WHILE THE GEAR IS FIXED - a build that never chose
// retraction keeps every key it had - and the preview's position (gearPos) is never saved: it is where the editor's
// slider was, not the aeroplane (the core's genStolCageOff drops the same from every fingerprint, belt and braces)
const CAGE_RETRACT_ROWS = ['gearRetract', 'gearRetT', 'gearRetAct', 'gearRetFrac', 'gearFold', 'gearFoldNose',
  'gm1Ax', 'gm1Ang', 'gm2Ax', 'gm2Ang', 'gmTwist', 'gn1Ax', 'gn1Ang', 'gn2Ax', 'gn2Ang', 'gnTwist', 'gearWellCut', 'gearDoors', 'gearLegDoor', 'gearNacFit', 'gearNacPod', 'gearShort', 'gearShortNose', 'gearKneeDoor'];
const cageAnyOpen = P => !!P && ['cpOpen', 'paxOpen1', 'paxOpen2', 'paxOpen3', 'paxOpen4']
  .some(k => Math.round(+P[k] || 0) > 0);
// CONFIG-MATRIX (2 Nov, the user: "switching back from pod and rod to lofted skin removes the engine"): THE POD'S
// END DECIDES AN AFT ENGINE, NOT THE STYLE ROW. A pusher (engMount 1) and a push-pull's rear (4) bolt to the aft
// bulkhead, which is a face exactly where the pod ENDS at one: a rod boom (boomStyle 1), or twin booms of either
// style (S.rod is set by boomTwin - the pod ends there and the wing layer draws the booms). It read `boomStyle` alone
// for the pusher, so twin booms switched to Lofted lost the aperture and the engine with it while the booms stayed.
// A lofted SINGLE body runs to the tail: no aft face (its "rear" cap is the tail tip). One rule, read by this
// sheet's aperture and by the engine faces (_cage_cowl.js engineFaces), so the two cannot disagree.
function cageAftEngineFace(P) {
  const m = Math.round((P && P.engMount) || 0);
  return (m === 1 || m === 4) && !!(+P.boomStyle || +P.boomTwin);
}

function cageToSpec(P) {
  if (!P || typeof P !== 'object') return null;
  const out = {};
  let n = 0;
  const shut = !cageAnyOpen(P);
  for (const k in P) {
    if (typeof P[k] === 'function') continue;
    if (k in CAGE_VIEW_KEYS) continue;
    if (P[k] === undefined) continue;
    if (shut && CAGE_OPEN_ROWS.includes(k)) continue;
    if (!(+P.hullOn > 0) && CAGE_HULL_ROWS.includes(k)) continue;
    if (CAGE_ZERO_ABSENT.includes(k) && !(+P[k] > 0)) continue;
    if (k in CAGE_DEFAULT_ABSENT && +P[k] === CAGE_DEFAULT_ABSENT[k]) continue;
    // (COMMS-SECTION, 9 Nov - L35d's STOL: the load door's accBeacon moved every saved file and its keys) the beacon's
    // switch is written only where it parts from the aerials': absent reads as accAerials (cageFromSpec), so a build
    // whose two switches agree saves - and joins, and hashes - to master's bits
    if (k === 'accBeacon' && Math.round(+P[k]) === Math.round(P.accAerials == null ? 1 : +P.accAerials)) continue;
    if (k === 'gearPos' || (!(+P.gearRetract) && CAGE_RETRACT_ROWS.includes(k))) continue;   // RETRACT
    if (k === 'gearLvPos' || k === 'skiPos') continue;      // (SKIS: the wheel-ski's preview too)                         // WILGA-GEAR: the trailing-link preview is the editor's, not the aeroplane
    out[k] = P[k]; n++;
  }
  return n ? out : null;
}

// WINDOWS-FREE (2026-10-27, the user: "a window can't follow the Cub's angled wing line"): THE FREE QUAD, a row's
// third shape. Its four corners are placed in the SIDE VIEW, absolute cage (z, y) like the row's station - Q1 the
// top-fore corner, Q2 top-aft, Q3 bottom-aft, Q4 bottom-fore (the rounded rectangle's own corner order, so R1-R4
// round them) - each corner row absent following the rectangle the row's other rows draw (topK and skew included),
// so switching a row to 'quad' changes nothing until a corner moves. A row's later windows repeat the quad at the
// pitch. The knife cuts CONVEX outlines (a convex clip is an intersection of half-planes): a quad dragged concave,
// or crossed into a bow-tie, is REFUSED with its reason - kept in the list, never cut, the sheet watertight - the
// way an overlapping window is.
// EACH PASSENGER BAY ITS OWN LENGTH (12 Nov, FIT-PROCEDURE; the user on the PC-6: "we need 3 pax sections, like I drew
// them ... with dimensions perfectly matching the pax pillars"): paxLen2, paxLen3, ... set bay 2, 3, ...; absent, a bay
// is paxLen long. With none set S.pax.lens is not written and the run's length is count x len, the very product every
// build before used (a sum of equal lengths can differ from it in the last bit), so no saved build moves.
function cagePaxLen(S, i) { return S.pax.lens && S.pax.lens[i] != null ? S.pax.lens[i] : S.pax.len; }
function cagePaxSum(S) {
  if (!S.pax.lens) return S.pax.count * S.pax.len;
  let t = 0; for (let i = 0; i < S.pax.count; i++) t += cagePaxLen(S, i);
  return t;
}
// MORE ROWS OF DRAWN WINDOWS (11 Nov, FIT-PROCEDURE; the user: "maybe we need to have more than 3 possible rows of
// windows ... that's indeed something which allows to give a lot of personality to a plane"): rows 4-6 on win4*-win6*.
// Their keys are NOT defaults - no saved file carries them and none is written until a row is used (the panel shows
// CAGE_WIN_ABSENT, the row's own values, while absent) - so every build before reads to the bit; an unused row costs
// one skipped turn of the loop.
const CAGE_WIN_ROWS = [[1, 'paxWin'], [2, 'win2'], [3, 'win3'], [4, 'win4'], [5, 'win5'], [6, 'win6']];
const CAGE_WIN_ABSENT = { N: 0, Shape: 0, Z: 1.6, Pitch: 0.75, Y: 0.40, W: 0.40, H: 0.32, R: 0.06, Depth: 0.006,
                          TopK: 1, Skew: 0, R1: -1, R2: -1, R3: -1, R4: -1 };
// a row's keys with its absent values filled (rows 4-6 only: rows 1-3 have CAGE_DEFAULT's); P itself when nothing is missing
function cageWinRow(P, pre) {
  if (pre === 'paxWin' || pre === 'win2' || pre === 'win3') return P;
  let Q = null;
  for (const k in CAGE_WIN_ABSENT) if (P[pre + k] == null) { Q = Q || Object.assign({}, P); Q[pre + k] = CAGE_WIN_ABSENT[k]; }
  return Q || P;
}
// DRAWN DOORS (25 Dec; the study plans/DRAWN-DOORS-STUDY.md, the user: "Shut doors first, allow crossing a frame, yes keep
// the one now, like we do for drawn windows"): two doors, dd1* and dd2*, each drawn in the side view as a drawn window is
// (a rounded quad by construction: centre station, centre height, width, height, top width x, top shift, one radius)
// and cut by the same knife on both flanks - but the piece is KEPT as skin, FLUSH (a shut door sits in the skin's own
// surface: nothing that stands on the flank - a strut foot, a fitting - feels it): the cut is the SEAM, drawn by the door's
// seal strip Gap wide (today's door gap, always drawn on a drawn door), and a window drawn inside it is cut into the door's own panel. Keys are
// NOT defaults: none is written until a door is on, so every build before reads to the bit. A drawn door switches
// off the lattice door (pilot / pax bay) it is drawn over, as a drawn window turns the glass band back into skin.
const CAGE_DOOR_ROWS = [['d1', 'dd1'], ['d2', 'dd2']];
const CAGE_DOOR_ABSENT = { On: 0, Z: 0.6, Y: 0.15, W: 0.75, H: 0.95, R: 0.08, TopK: 1, Skew: 0, Gap: 0.006 };
function cageDoorRow(P, pre) {
  let Q = null;
  for (const k in CAGE_DOOR_ABSENT) if (P[pre + k] == null) { Q = Q || Object.assign({}, P); Q[pre + k] = CAGE_DOOR_ABSENT[k]; }
  return Q || P;
}
// the drawn doors of a spec's P (absent: none, and the spec carries no key)
function cageDrawnDoors(P, rim) {
  const out = [];
  for (const [id, pre] of CAGE_DOOR_ROWS) {
    if (!(+P[pre + 'On'] > 0)) continue;
    const Q = cageDoorRow(P, pre), r = Math.max(0, +Q[pre + 'R'] || 0);
    out.push({ shape: 'rect', row: id, i: 0, door: id, z: +Q[pre + 'Z'], y: +Q[pre + 'Y'],
               w: Math.max(0.05, +Q[pre + 'W']), h: Math.max(0.05, +Q[pre + 'H']), r, rr: [r, r, r, r],
               topK: Math.max(0, Q[pre + 'TopK'] == null ? 1 : +Q[pre + 'TopK']), skew: +Q[pre + 'Skew'] || 0,
               gap: Math.max(0.001, +Q[pre + 'Gap'] || 0.006),
               step: Math.max(0.006, rim * 1.1) });
  }
  return out;
}
// the lattice doors a drawn door is drawn over go back to skin BEFORE the cut separates them (their faces lose the
// door mark): a door zone with any face whose side-view centre lies in a drawn door's box
const CAGE_DOOR_GLASS = new Set(['pilotWindow', 'pasengerWindow', 'windshield']);
function cageDoorGlass(s, d) {
  for (const f of s.F) {
    if (!CAGE_DOOR_GLASS.has(f.m) || f.knife) continue;
    let x = 0, y = 0, z = 0;
    for (const i of f.v) { x += s.V[i][0] / f.v.length; y += s.V[i][1] / f.v.length; z += s.V[i][2] / f.v.length; }
    if (x > 0 && Math.abs(z - d.z) < 0.5 * d.w && Math.abs(y - d.y) < 0.5 * d.h) return f.m;
  }
  return null;
}
function cageDoorLatticeOff(s, S) {
  const D0 = S && S.drawnDoors;
  if (!D0 || !D0.length) return s;
  const refused = [];
  const D = D0.filter(d => { const g = cageDoorGlass(s, d); if (g) refused.push({ door: d.door, why: g === 'windshield' ? 'windshield' : 'glass', glass: g }); return !g; });
  if (refused.length) s = Object.assign({}, s, { doorsRefused: refused });
  const keys = new Set();
  for (const f of s.F) {
    if (!f.door) continue;
    let z = 0, y = 0;
    for (const i of f.v) { z += s.V[i][2] / f.v.length; y += s.V[i][1] / f.v.length; }
    for (const d of D) if (Math.abs(z - d.z) < 0.5 * d.w && Math.abs(y - d.y) < 0.5 * d.h) keys.add(f.doorKey || '?');
  }
  if (!keys.size) return s;
  // THE GHOSTS: a switched-off lattice door's box per flank (cage units, before the cut moved anything) - the pillar
  // record reads the structure off them, so drawing a door never moves a pillar, a strut foot or a frame ring
  const gh = new Map();
  for (const f of s.F) {
    if (!f.door || !keys.has(f.doorKey || '?')) continue;
    for (const i of f.v) {
      const p = s.V[i], k = (f.doorKey || '?') + ':' + (p[0] >= 0 ? 'P' : 'M');
      const g = gh.get(k) || { key: k, doorKey: f.doorKey || '?', sgn: p[0] >= 0 ? 1 : -1, z0: Infinity, z1: -Infinity, yLo: Infinity, yHi: -Infinity };
      g.z0 = Math.min(g.z0, p[2]); g.z1 = Math.max(g.z1, p[2]); g.yLo = Math.min(g.yLo, p[1]); g.yHi = Math.max(g.yHi, p[1]);
      gh.set(k, g);
    }
  }
  return Object.assign({}, s, { F: s.F.map(f => {
    if (!f.door || !keys.has(f.doorKey || '?')) return f;
    const g = Object.assign({}, f); delete g.door; delete g.doorKey; return g;
  }), doorsDrawnOver: [...keys], doorGhosts: [...gh.values()] });
}
// the seam: each drawn door cut on both flanks, the panel kept (KNIFE_GEN keepPane), the wall the door seal
function cageDoorCuts(KG, s, S) {
  const D = S && S.drawnDoors;
  if (!D || !D.length || !KG || !KG.knifeCut) return s;
  if (!s.N) s.N = KG.knifeNormals(s);
  const refused = (s.doorsRefused || []).slice(), gone = new Set(refused.map(r => r.door));
  for (const d of D) {
    if (gone.has(d.door)) continue;
    const glass = cageDoorGlass(s, d);
    if (glass) { refused.push({ door: d.door, why: glass === 'windshield' ? 'windshield' : 'glass', glass }); continue; }
    for (const side of [1, -1]) s = KG.knifeCut(s, d, { side, depth: 0, keepPane: d.door, wallMat: 'doorSeal' });   // flush: no recess, no wall
  }
  if (refused.length) s = Object.assign({}, s, { doorsRefused: refused });
  return s;
}
function cageQuadRect(P, pre) {
  P = cageWinRow(P, pre);
  const z = +P[pre + 'Z'], y = +P[pre + 'Y'], W = Math.max(0.02, +P[pre + 'W']), H = Math.max(0.02, +P[pre + 'H']);
  const topK = P[pre + 'TopK'] == null ? 1 : Math.max(0, +P[pre + 'TopK']);
  const sk = +P[pre + 'Skew'] || 0, Wt = W * topK;
  return [[z + sk + Wt / 2, y + H / 2], [z + sk - Wt / 2, y + H / 2], [z - W / 2, y - H / 2], [z + W / 2, y - H / 2]];
}
const CAGE_QUAD_KEYS = pre => [1, 2, 3, 4].flatMap(c => [pre + 'Q' + c + 'Z', pre + 'Q' + c + 'Y']);
function cageQuadWindow(P, pre, i) {
  P = cageWinRow(P, pre);
  const R0 = cageQuadRect(P, pre), dz = i * +P[pre + 'Pitch'];
  const num = v => v != null && v !== '' && isFinite(+v);
  const abs = R0.map((c, k) => {
    const qz = P[pre + 'Q' + (k + 1) + 'Z'], qy = P[pre + 'Q' + (k + 1) + 'Y'];
    return [(num(qz) ? +qz : c[0]) + dz, num(qy) ? +qy : c[1]];
  });
  // A FIFTH CORNER (12 Nov, FIT-PROCEDURE; the user: "ensure the drawn windows allow us to draw the very special pilot
  // window that the PC-6 does have" - a bottom, an aft edge, a top, and a front that drops along the A-pillar's slant
  // to a knee, then straight down): Q5, on (Q5On) and placed (Q5Z, Q5Y), sits between the fwd-bottom corner (Q4) and
  // the fwd-top one (Q1); its own radius R5. Off or unplaced: the four corners, to the bit.
  if (+P[pre + 'Q5On'] > 0 && num(P[pre + 'Q5Z']) && num(P[pre + 'Q5Y'])) abs.push([+P[pre + 'Q5Z'] + dz, +P[pre + 'Q5Y']]);
  const nC = abs.length;
  const cz = abs.reduce((a, c) => a + c[0], 0) / nC, cy = abs.reduce((a, c) => a + c[1], 0) / nC;
  const q = abs.map(c => [c[0] - cz, c[1] - cy]);
  let z0 = Infinity, z1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const c of abs) { z0 = Math.min(z0, c[0]); z1 = Math.max(z1, c[0]); y0 = Math.min(y0, c[1]); y1 = Math.max(y1, c[1]); }
  // CONVEX AND SIMPLE: every turn the same way (either way round - the outline is re-wound), none straight
  const turn = k => { const a = q[k], b = q[(k + 1) % nC], c = q[(k + 2) % nC];
    return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]); };
  const T = abs.map((_, k) => turn(k)), big = Math.max(1e-9, (z1 - z0) * (y1 - y0));
  let refused = null;
  if (T.some(t => Math.abs(t) < 1e-4 * big)) refused = 'quad: three corners in a line (no window there)';
  else if (!(T.every(t => t > 0) || T.every(t => t < 0))) {
    // the turn at corner k+1 is T[k]; the corner turning against the others is the one that folds in
    const pos = T.filter(t => t > 0).length, odd = T.findIndex(t => (t > 0) !== (pos > nC / 2));
    refused = nC === 4 && pos === 2 ? 'quad: two edges cross (a bow-tie) - not cut, the knife cuts convex outlines'
      : 'quad: corner Q' + ((odd + 1) % nC + 1) + ' folds in (not convex) - not cut, the knife cuts convex outlines';
  }
  return Object.assign({ shape: 'quad', z: cz, y: cy, q, w: z1 - z0, h: y1 - y0, corners: abs }, refused ? { refused } : {});
}

// WS-011 (the user's register, 27 Nov: "unlike the other boom properties, bottom height has no inheritance toggle and is
// always explicitly set ... the boom does not match the reference/cabin"): the boom frame's bottom height FOLLOWS the
// reference section's keel (keelY) while its row is null - the frames' follow tick, as the boom's waist and widths have.
// A number is its own height, as every build before (none carries a null: the row is absent from no defaults table).
// the rows whose default is a NUMBER yet follow while null: a saved null is kept on load (cageFromSpec), where a null of
// any other row reads as its default
// WS-011 (EDITOR-WINS 5, the user 29 Nov: "it should have enough defaults that a new plane comes with sections
// fitting"): the boom frame's TOP height follows the cabin's roof as its bottom follows the keel (null = following)
const CAGE_FOLLOW_OWN = { aftKeelY: 'keelY', aftRoofY: 'roofY' };
const CAGE_FOLLOW_NULL = new Set(Object.keys(CAGE_FOLLOW_OWN));
function cageFollowRows(P) {
  if (!P) return P;
  let out = null;
  for (const k in CAGE_FOLLOW_OWN) {
    if (!(k in P) || (P[k] != null && isFinite(+P[k]))) continue;
    (out = out || Object.assign({}, P))[k] = +P[CAGE_FOLLOW_OWN[k]];
  }
  return out || P;
}
function cageSpec(P) {
  if (cageHasLegacy(P)) P = cageLiftLegacy(P);     // T2.1: a retired row still reads
  P = cageFollowRows(P);                            // WS-011: a following boom bottom reads the reference keel
  const T = CAGE_DEFAULT, S = JSON.parse(JSON.stringify(T));
  const fr = (v, a, b) => (v - a) / (b - a);          // fraction of v in [a,b]
  const ap = (f, a, b) => a + f * (b - a);
  const upT = y => fr(y, T.waistY, T.cabin.roofY);    // template upper frac
  const up = f => ap(f, P.waistY, P.roofY);           // rebuilt upper y
  const dnT = y => fr(y, T.waistY, T.cabin.keelY);
  const dn = f => ap(f, P.waistY, P.keelY);
  const rW = P.halfW / T.cabin.halfW;

  S.waistY = P.waistY;
  S.bandY = P.waistY + P.bandH;
  S.top = { round: P.topRound, angCeil: P.topAngCeil, angRoof: P.topAngRoof,
            comp: P.topComp, bubble: P.bubble ? 1 : 0,
            botRound: P.botRound };
  // HULL-B1: the boat hull (absent = the fuselage, every path untouched: not even the key is written)
  if (+P.hullOn > 0) S.hull = cageHullSpec(P);
  // the drawn windows (G245): absolute stations, both flanks mirrored.
  // The outline's sample step follows the bead: a point every ~bead width
  // is what the sweep's corner logic expects of a curved run
  S.windows = [];
  {
    const rim = +P.rimW > 0 ? +P.rimW : 0.012;
    // T2.2: three rows — row 1 on the paxWin* keys, rows 2-3 on win2*/win3* (11 Nov: six, rows 4-6 on win4*-win6*)
    for (const [row, pre] of CAGE_WIN_ROWS) {
      if (!(Math.round(+P[pre + 'N'] || 0) > 0)) continue;
      const Pw = cageWinRow(P, pre);
      const n = Math.max(0, Math.min(24, Math.round(+Pw[pre + 'N'] || 0)));   // (DC3-USER 1 Dec: the rows' 24, not 4)
      const r = Math.max(0, +Pw[pre + 'R'] || 0);
      const rr = [1, 2, 3, 4].map(k => {
        const v = Pw[pre + 'R' + k];
        return v == null || !isFinite(+v) || +v < 0 ? r : +v;
      });
      const topK = Pw[pre + 'TopK'] == null ? 1 : Math.max(0, +Pw[pre + 'TopK']);
      const skew = +Pw[pre + 'Skew'] || 0;
      const quad = Math.round(+Pw[pre + 'Shape'] || 0) === 2;
      for (let i = 0; i < n; i++) {
        const w = { shape: +Pw[pre + 'Shape'] ? 'ellipse' : 'rect', row, i,
                    z: +Pw[pre + 'Z'] + i * +Pw[pre + 'Pitch'], y: +Pw[pre + 'Y'],
                    w: +Pw[pre + 'W'], h: +Pw[pre + 'H'], r, rr, topK, skew,
                    depth: Math.max(0, +Pw[pre + 'Depth'] || 0),
                    step: Math.max(0.006, rim * 1.1) };
        // BUBBLE-WINDOWS: the blister's height, absent unless set (an unset row leaves the window as it was)
        if (+Pw[pre + 'Bulge'] > 0) w.bulge = +Pw[pre + 'Bulge'];
        if (quad) Object.assign(w, cageQuadWindow(Pw, pre, i));
        // WIN-TOP (16 Nov, the 172's rear windows, the user: "project the aft ones (in the taper section) from the top"):
        // the row drawn in PLAN - its station along the body, its width along the body, its height ACROSS it, its
        // height row (Y) the window's lateral centre - and cut straight down onto the roof. Absent: from the side
        if (+Pw[pre + 'Proj'] > 0 && !quad) w.proj = 'top';
        // (12 Nov) a fifth corner takes its own radius (R5; absent / < 0: the row's)
        if (quad && w.q && w.q.length === 5) {
          const v5 = Pw[pre + 'R5'];
          w.rr = rr.concat([v5 == null || !isFinite(+v5) || +v5 < 0 ? r : +v5]);
        }
        S.windows.push(w);
      }
    }
    // CAR-4 (the user, 12 Nov: "a back window for the UTV, aligned with the main windows"): ONE window cut into the
    // REARMOST wall, looking aft (rearWinOn; W / H / Y / R as a side window's, cage units; absent = none). Kept out of
    // S.windows: the side-view refusal below is for side glass
    // CAR-4: the bulkhead's bas-relief on the OUTSIDE of the rear wall (extRelief 1 beads / 2 rolled / 3 framed; absent = none)
    if (+P.extRelief > 0) S.extRelief = { kind: Math.max(1, Math.min(4, Math.round(+P.extRelief))),
                                          h: P.extReliefH != null ? Math.max(0.003, +P.extReliefH) : 0.014, ps: +P.planeScale || 1,
                                          doorTop: +P.extDoorTop || 0, doorOut: +P.extDoorOut || 0 };
    // (CAR-3: rearWinN 2 = a PAIR, side by side, rearWinGap apart centre to centre; absent = one)
    if (+P.rearWinOn > 0) {
      const nR = Math.max(1, Math.min(2, Math.round(+P.rearWinN || 1))), gap = Math.max(0, +P.rearWinGap || 0);
      S.rearWin = [];
      for (let i = 0; i < nR; i++)
        S.rearWin.push({ shape: Math.round(+P.rearWinShape || 0) === 1 ? 'ellipse' : 'rect', row: 'rear', i, z: 0,
                         x: nR === 2 ? (i ? -0.5 : 0.5) * gap : 0,
                         y: +P.rearWinY || 0, w: Math.max(0.05, +P.rearWinW || 0.6), h: Math.max(0.05, +P.rearWinH || 0.3),
                         r: Math.max(0, +P.rearWinR || 0), rr: null, topK: 1, skew: 0, depth: 0.006,
                         step: Math.max(0.006, rim * 1.1) });
    }
    // THE REFUSAL (the design note: "the second outline crosses the first
    // hole's reveal and the loops go open"): every pair of outlines is
    // tested in the side view (convex, so a separating axis settles it),
    // inflated by a bead's width so the joints never touch either; a
    // window that meets an earlier one is kept in the list, marked, and
    // never cut — the sheet stays watertight, the row can be moved
    if (S.windows.length > 1) {
      const KG = (typeof KNIFE_GEN !== 'undefined') ? KNIFE_GEN
        : (typeof require === 'function' ? require('./_knife_gen.js') : null);
      if (KG && KG.knifeOutline) {
        const margin = rim * 2.2;
        const polys = S.windows.map(w => KG.knifeOutline(w));
        const sep = (A, B) => {
          for (const Pl of [A, B])
            for (let i = 0; i < Pl.length; i++) {
              const p = Pl[i], q = Pl[(i + 1) % Pl.length];
              const nx = q[1] - p[1], ny = p[0] - q[0];
              const nl = Math.hypot(nx, ny); if (nl < 1e-12) continue;
              let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
              for (const v of A) { const d = (v[0] * nx + v[1] * ny) / nl; a0 = Math.min(a0, d); a1 = Math.max(a1, d); }
              for (const v of B) { const d = (v[0] * nx + v[1] * ny) / nl; b0 = Math.min(b0, d); b1 = Math.max(b1, d); }
              if (a1 + margin < b0 || b1 + margin < a0) return true;
            }
          return false;
        };
        for (let i = 1; i < S.windows.length; i++)
          for (let j = 0; j < i; j++) {
            if (S.windows[i].refused) break;            // WINDOWS-FREE: a quad refused for its shape
            if (S.windows[j].refused) continue;
            if ((S.windows[i].proj || '') !== (S.windows[j].proj || '')) continue;   // WIN-TOP: a plan outline and a side one are not in one view
            if (!sep(polys[i], polys[j])) {
              S.windows[i].refused = 'overlaps row ' + S.windows[j].row + ' window ' + (S.windows[j].i + 1);
              break;
            }
          }
      }
    }
  }
  // DRAWN DOORS: written only when a door is on (absent: not even the key)
  {
    const dd = cageDrawnDoors(P, +P.rimW > 0 ? +P.rimW : 0.012);
    if (dd.length) S.drawnDoors = dd;
  }
  S.glazeMat = ['acrylic', 'polycarbonate', 'glass', 'film'][Math.max(0, Math.min(3, Math.round(+P.glazeMat || 0)))];
  S.glaze = { sky: P.skylight == null || P.skylight ? 1 : 0,
              ext: Math.max(0, Math.round(P.skyExt != null ? P.skyExt : 5)),
              sillPilot: Math.max(0, P.winSillPilot || 0),
              sillPax: Math.max(0, P.winSillPax || 0) };
  if (+P.winPilotPanel > 0) S.glaze.pilotPanel = 1;      // (12 Nov) the pilot's glass a panel (written only when on)
  S.crease = { pillar: P.crPillar, sill: P.crSill, band: P.crBand,
               ceil: P.crCeil, frame: P.crFrame, cap: P.crCap,
               keel: P.crKeel == null ? 0 : +P.crKeel,     // G362: absent = round, as every build before G319
               frontCap: P.crFrontCap, noseCap: P.crNoseCap,
               sillNose: P.crSillNose };
  // THE MOUNT DECIDES THE ENDS (2026-09-04): a pusher (engMount 1) opens the
  // aft bulkhead as the engine face — which only exists as a face on a rod
  // boom, where the pod ends there (a lofted boom's "rear" cap is the tail
  // tip) — and any mount off the nose finishes the nose aero. The page's own
  // nose-finish / rear-aperture rows still say yes on their own.
  const engMountK = Math.round(P.engMount || 0);
  // G2790 ENGINE-CONFIGS: 4 is the push-pull (a nose engine AND the aft
  // bulkhead's — the Skymaster's pod ends there on either boom kind), 5 the
  // nose + wing nacelles (the nose keeps its engine), 6 two wing pairs
  const aftEng = engMountK === 1 || engMountK === 4;
  const noseEngK = engMountK === 0 || engMountK === 4 || engMountK === 5;
  // the aero aft (cut 2): the pod's own rings past the bulkhead; never with
  // a pusher on the bulkhead (its cowl is the aft), only where the pod ends
  // (ARCHAEOPTERYX: ...unless aeroAftOver asks for the pod over the pusher, drawn only)
  const aeroAft = (+P.aeroAftOn && (P.boomStyle || +P.boomTwin) && (!aftEng || +P.aeroAftOver))
    ? { len: Math.max(0.3, +P.aeroAftLen || 0.9), droop: +P.aeroAftDroop || 0,
        tip: Math.max(0, Math.min(1, +P.aeroAftTip == null ? 0.5 : +P.aeroAftTip)),
        // G339: the shape (0 cone, 1 blade, 2 flat, 3 fin) and the edge the
        // held axis keeps at the tip (a fraction of its base)
        shape: Math.max(0, Math.min(3, Math.round(+P.aeroAftShape || 0))),
        edge: Math.max(0.05, Math.min(1.5, +P.aeroAftEdge == null ? 0.6 : +P.aeroAftEdge)),
        ...(+P.aeroAftOver ? { over: 1 } : {}) }
    : null;
  S.config = {
    noseMode: P.aeroNose ? 'aero' : 'cowl',
    rearAperture: (P.rearAperture || cageAftEngineFace(P)) ? 1 : 0,
    aeroAft,
    noseCrown: P.noseCrown,
    ...(+P.wsBaseCrown ? { wsBaseCrown: +P.wsBaseCrown } : {}),   // WS-BASE-CROWN (proto 17 Nov)
    ...(+P.wsStraight ? { wsStraight: Math.min(1, +P.wsStraight) } : {}),   // WS-STRAIGHT (proto 17 Nov)
    noseFinish: (P.noseFinish || !noseEngK) ? 'aero' : 'engine',
    cowl: { loops: Math.max(0, Math.round(P.cowlLoops)),
            ease: P.cowlEase, bulge: P.cowlBulge,
            // T2.3: the bottom's own ease, the deck's by default
            easeBot: (P.cowlEaseBot != null && +P.cowlEaseBot >= 0) ? +P.cowlEaseBot : P.cowlEase,
            // G3579 (DC3-2, the user 28 Oct: "a control, going from a cone to a soft rounded shape ... not pointy end at
            // all, all normals smooth and soft at the tip"): THE DOME, 0-1, absent 0 = the loft verbatim
            dome: Math.max(0, Math.min(1, +P.noseDome || 0)) },
    noseJoint: P.noseJointOn == null || +P.noseJointOn ? 1 : 0,
    aero: { wsLen: P.aeroWsLen, len: P.aeroLen, droop: P.aeroDroop,
            tipW: P.aeroTipW, tipH: P.aeroTipH, pillarW: 0.05,
            round: P.aeroRound != null ? +P.aeroRound : null },
    boomMid: P.boomMidOn ? { t: P.boomMidT, pinch: P.boomMidPinch,
                             pinchW: P.boomMidPinchW != null ? +P.boomMidPinchW : null } : 0,
    crest: P.crestH > 0 ? { h: P.crestH, at: P.crestAt,
                            loops: Math.max(0, Math.round(P.crestLoops || 0)) }
                        : 0,
    canopy: P.canopy ? {
      mode: ['closed', 'conv', 'open', 'bubble'][Math.round(P.canopy)] ||
            'closed',
      ref: 'band',
      h: P.bubH, at: P.bubAt, w: P.bubW,
      fit: P.arcFit == null || P.arcFit ? 1 : 0,
      // S1: 2-3 control loops, sorted front->aft (at counts from the
      // aft side, so descending at = ascending station)
      loops: Math.round(P.canLoops || 1) >= 2 ? [
        { at: P.bubAt, h: P.bubH, w: P.bubW },
        { at: P.bubAt2, h: P.bubH2, w: P.bubW2 },
      ].concat(Math.round(P.canLoops) >= 3
        ? [{ at: P.bubAt3, h: P.bubH3, w: P.bubW3 }] : [])
        .sort((a, b) => b.at - a.at) : 0,
    } : 0,
  };
  S.ws.baseLift = P.wsBaseLift;
  // G3511: the occupant sections' openings (see CAGE_PARAMS). 0 = every
  // section closed: the resolver and the emitter take the path they always did
  S.open = cageAnyOpen(P) ? {
    pilot: Math.round(+P.cpOpen || 0) > 0 ? 1 : 0,
    // WS-008: the opening the PILOT sits in (the dash stands ahead of it): the cockpit's, or - a rear-seat pilot (the crew's
    // crewPilotRear rule, the throttle's ring above: tandem, a bay behind, no mirror) - bay 1's, the cage bay (count - 1)
    pilotAt: (() => { const bays = Math.max(0, Math.round(+P.paxCount || 0));
      return (Math.round(+P.pilotRear || 0) > 0 && bays >= 1 && Math.round(+P.seatLayout || 0) !== 1 && !+P.mirror)
        ? 'pax' + (bays - 1) : 'cp'; })(),
    pax: [1, 2, 3, 4].map(n => Math.round(+P['paxOpen' + n] || 0) > 0 ? 1 : 0),
    cut: Math.round(+P.openCut || 0) ? 'band' : 'ceil',
    fore: Math.max(0, +P.openFore || 0), aft: Math.max(0, +P.openAft || 0),
    rim: Math.max(0, +P.openRim || 0),
    screen: Math.round(+P.openScreen || 0) ? {
      h: Math.max(0.03, +P.openScreenH || 0.22),
      rake: Math.max(0, Math.min(70, +P.openScreenRake || 0)),
      // WS-035 (the user: more windscreen choices for the open pits): the screen's WIDTH, a share of the opening's own
      // fore arc centred on the pit (1 = the whole arc, as before: a short aero screen at 0.3-0.5), and its ROUNDED
      // TOP, the corners swept down (0 = the straight top, as before; 0.9 = nearly a half-disc). Absent = today's
      w: P.openScreenW != null && isFinite(+P.openScreenW) ? Math.max(0.15, Math.min(1, +P.openScreenW)) : 1,
      round: Math.max(0, Math.min(0.9, +P.openScreenRound || 0)) } : 0,
  } : 0;

  S.cabin = { halfW: P.halfW, roofHalfW: P.roofHalfW, roofY: P.roofY,
              keelY: P.keelY, floorY: P.floorY,
              ceilY: P.roofY - P.ceilInset * (P.roofY - up(upT(T.cabin.ceilY))) };

  S.ring.waistHalfW = P.halfW - P.ringPullIn;
  S.ring.keelY = dn(dnT(T.ring.keelY));
  S.ring.floorY = ap(fr(T.ring.floorY, T.waistY, T.cabin.floorY),
                     P.waistY, P.floorY);
  S.ring.ceilY = P.roofY - P.ceilInset * (P.roofY - up(upT(T.ring.ceilY)));

  S.pilot.len = P.pilotLen;
  S.pillarW = Math.max(0, P.pillarW || 0);
  S.frLeanCap = +P.frLeanCap || 0;
  S.boomRound = +P.boomRound || 0; S.boomRoundAt = P.boomRoundAt != null ? +P.boomRoundAt : 0.5;   // BOOM-ROUND (proto)              // FRLEANCAP (proto): absent = the half-bay lean clamp
  S.cabinPillarW = P.pillarW > 0 ? P.pillarW : P.cabPillarW;
  S.pax.count = Math.max(0, Math.round(P.paxCount));
  S.pax.len = P.paxLen;
  // (12 Nov) the bays' own lengths, written only when one is set (cagePaxLen / cagePaxSum)
  { const L = []; let any = false;
    for (let i = 1; i < S.pax.count; i++) { const v = P['paxLen' + (i + 1)]; if (v != null && isFinite(+v) && +v > 0) { L[i] = +v; any = true; } }
    if (any) S.pax.lens = L; }
  S.paxPillarW = P.pillarW > 0 ? P.pillarW : P.paxPillarW;
  S.boom.len = P.boomLen;
  if (+P.boomMatch > 0) S.boomMatch = 1;          // (12 Nov) the boom root = the cabin's aft frame (written only when on)
  // G26: the dedicated taper section + the rod boom (see CAGE_PARAMS).
  // Presence is EXPLICIT (taperOn); the length only sizes it, clamped
  // away from degenerate.
  S.taper = P.taperOn
    ? { len: Math.max(0.08, P.taperLen || 0.6),
        w: 1,                                        // T2.1: the boom frame's width rows replace taperW
        panels: P.taperPanels ? 1 : 0,
        // WS-103: the rod truss's cabin-side heights (absent: the bulkhead's corners, cageInterior's truss)
        ...(P.taperRootTopY != null && isFinite(+P.taperRootTopY) ? { rootTop: +P.taperRootTopY } : {}),
        ...(P.taperRootBotY != null && isFinite(+P.taperRootBotY) ? { rootBot: +P.taperRootBotY } : {}) }
    : 0;
  // boomStyle 2 (twin booms) is the ROD's table — the pod ends at the
  // bulkhead — with no tube of its own: the wing layer draws the two booms
  S.rod = (P.boomStyle || +P.boomTwin)
    ? { r: Math.max(0.015, (P.rodD || 0.12) / 2), y: P.rodY || 0,
        incl: (+P.rodIncl || 0) * Math.PI / 180,            // G267.1, tail up +
        twin: +P.boomTwin ? 1 : 0,
        rootAft: Math.max(0, Math.min((P.boomLen || 2.2) - 0.4, +P.rodRootAft || 0)),   // PETREL-LS: the tube's root aft of the bulkhead
        hub: +P.rodHub && +P.wingOn ? 1 : 0,               // (the rod rooted in the wing's centre section: no flange)
        bare: (P.rodOn != null && !+P.rodOn && !+P.boomTwin) ? 1 : 0 }   // CAR-1: the pod with no tube
    : 0;
  // G189: on a rod the taper's truss lives INSIDE the boom's length (see
  // cageResolve), so it cannot be longer than the boom less a hand of bare
  // tube for the tail to clamp onto
  // (HULL-B36: not a hull's buoyant taper - lofted between its own pillars, it ADDS its length as every section does)
  if (S.rod && S.taper && !(+P.hullOn && !S.rod.twin))
    S.taper.len = Math.min(S.taper.len,
                           Math.max(0.08, (P.boomLen || 2.2) - 0.3));
  // HULL-B23: a boat hull on a single rod lofts its taper (buoyant, skinned) - cageResolve's HTAP
  S.hullTaper = !!(+P.hullOn && S.rod && !S.rod.twin && S.taper && S.taper.len > 0);
  S.hullTailCut = S.hullTaper ? Math.max(0, +P.hullTailCut || 0) : 0;   // PETREL-LS: the float's tail cut straight

  const aLean = { keel: T.aft.keelYA - T.aft.keelYB,
                  floor: T.aft.floorYA - T.aft.floorYB };
  S.aft.roofY = P.aftRoofY;
  S.aft.ceilY = ap(fr(T.aft.ceilY, T.waistY, T.aft.roofY), P.waistY, P.aftRoofY);
  S.aft.keelYB = P.aftKeelY;
  S.aft.floorYB = ap(fr(T.aft.floorYB, T.waistY, T.aft.keelYB),
                     P.waistY, P.aftKeelY);
  S.aft.keelYA = S.aft.keelYB + aLean.keel;
  // BOOM-CORNER (15 Nov): the boom frame's bottom corner moved off its template seat (absent = as it always was)
  if (+P.aftFloorDy) S.aft.floorYB += +P.aftFloorDy;
  S.aft.floorYA = S.aft.floorYB + aLean.floor;

  S.tail.len = P.tailLen;
  S.tail.halfW = P.tailHalfW;
  // DC3-USER (1 Dec): the cone's end loop on its own rows (tailEndOn); null = the end follows the front (every build before)
  S.tail.end = +P.tailEndOn ? { halfW: +(P.tailEndHalfW != null ? P.tailEndHalfW : P.tailHalfW),
                                roofY: +(P.tailEndRoofY != null ? P.tailEndRoofY : P.tailRoofY),
                                keelY: +(P.tailEndKeelY != null ? P.tailEndKeelY : P.tailKeelY) } : null;
  S.tail.roofY = P.tailRoofY;
  S.tail.keelY = P.tailKeelY;
  S.tail.ceilY = ap(fr(T.tail.ceilY, T.tail.keelY, T.tail.roofY),
                    P.tailKeelY, P.tailRoofY);
  S.tail.floorY = ap(fr(T.tail.floorY, T.tail.keelY, T.tail.roofY),
                     P.tailKeelY, P.tailRoofY);

  // windshield: front frame from run/top offsets, interior lines by the
  // template's fractional positions along the slope, aft ring by scaled
  // per-level offsets (the A-pillar width), chain by the two bows
  const wf = T.ws.front, wa = T.ws.aft, wc = T.ws.chain;
  const F = S.ws.front, A = S.ws.aft, C = S.ws.chain;
  F.waist = { x: S.ring.waistHalfW - (T.ring.waistHalfW - wf.waist.x),
              z: T.ring.z + P.wsRun };
  F.roofZ = T.ring.z + P.wsTopOff;
  F.ceil = { y: up(upT(wf.ceil.y)),
             z: ap(fr(wf.ceil.z, wf.roofZ, wf.waist.z), F.roofZ, F.waist.z) };
  F.bandZ = ap(fr(wf.bandZ, wf.waist.z, wf.ceil.z), F.waist.z, F.ceil.z);
  F.floorY = ap(fr(wf.floorY, T.waistY, T.cabin.floorY), P.waistY, P.floorY);
  F.keelY = dn(dnT(wf.keelY));
  C.waistZ = F.waist.z + P.wsBaseBow;
  C.ceil = { y: F.ceil.y, z: F.ceil.z + P.wsCeilBow };
  C.bandZ = ap(fr(wc.bandZ, wc.waistZ, wc.ceil.z), C.waistZ, C.ceil.z);
  // A-pillar band width per level. The template's z-deltas are hand-drawn
  // and uneven (0.0385..0.0458) — in ROUND mode that unevenness reads as a
  // frown along the frame, so the deltas are pulled to their mean with
  // roundness; the box path keeps the template numbers exactly.
  const s = P.apilW;
  const dz0 = { roof: wf.roofZ - wa.roofZ, ceil: wf.ceil.z - wa.ceil.z,
                band: wf.bandZ - wa.bandZ, waist: wf.waist.z - wa.waist.z,
                keel: wf.waist.z - wa.keel.z };
  const dzM = (dz0.roof + dz0.ceil + dz0.band + dz0.waist + dz0.keel) / 5;
  const rr = (S.top && S.top.round) || 0;
  const dz = {};
  for (const k in dz0) dz[k] = s * (dz0[k] + (dzM - dz0[k]) * rr);
  A.roofZ = F.roofZ - dz.roof;
  A.ceil = { y: F.ceil.y - s * (wf.ceil.y - wa.ceil.y), z: F.ceil.z - dz.ceil };
  A.bandZ = F.bandZ - dz.band;
  A.waist = { x: F.waist.x - s * (wf.waist.x - wa.waist.x),
              z: F.waist.z - dz.waist };
  A.floorY = F.floorY - s * (wf.floorY - wa.floorY);
  A.keel = { y: F.keelY - s * (wf.keelY - wa.keel.y),
             z: F.waist.z - dz.keel };
  // EVEN PERPENDICULAR WIDTH for the window pillar (user ruling): the
  // width is the perpendicular distance between the two frame edges, NOT
  // the z distance — a pure z offset reads sin(slope) thinner along the
  // angled part. The frame polyline is walked level by level: levels with
  // a pinned y (the rails, the roof, the vertical lower edge) take
  // dz = w / sin(local slope); the free ceil level offsets along the true
  // perpendicular. w = the template's mean width read AS the perpendicular
  // width (x apilW), so the drawn proportion is preserved. apilPerp
  // blends 0 -> 1; 0 is the exact template path (fit identity).
  const PERP = Math.max(0, Math.min(1, P.apilPerp || 0));
  if (PERP > 0) {
    const w = dzM * s;
    const BLift = P.wsBaseLift || 0;
    const pl = [
      [F.keelY,             F.waist.z],
      [P.waistY + BLift,    F.waist.z],
      [S.bandY + BLift,     F.bandZ],
      [F.ceil.y,            F.ceil.z],
      [P.roofY,             F.roofZ],
    ];
    const dirAt = i => {
      const a = pl[Math.max(0, i - 1)], b = pl[Math.min(pl.length - 1, i + 1)];
      const dy = b[0] - a[0], dzt = b[1] - a[1];
      const l = Math.hypot(dy, dzt) || 1;
      return [dy / l, dzt / l];
    };
    const zOff = i => w / Math.max(Math.abs(dirAt(i)[0]), 0.35);
    const bl = (a, b) => a + (b - a) * PERP;
    A.roofZ = bl(A.roofZ, F.roofZ - zOff(4));
    A.bandZ = bl(A.bandZ, F.bandZ - zOff(2));
    A.waist.z = bl(A.waist.z, F.waist.z - zOff(1));
    A.keel.z = bl(A.keel.z, F.waist.z - zOff(0));
    const [ty, tz] = dirAt(3);              // ceil: true perpendicular —
    const sgn = ty >= 0 ? 1 : -1;           // n = (tz,-ty), aft (n.z < 0)
    A.ceil = { y: bl(A.ceil.y, F.ceil.y + sgn * w * tz),
               z: bl(A.ceil.z, F.ceil.z - sgn * w * ty) };
  }

  // nose: template offsets off the windshield base, scaled. noseW/noseH
  // shrink the nose ring in width and depth (about the deck line), and
  // noseDroop lowers the whole nose end — the base-topology nose can taper
  // to a small drooped aperture (bizjet radome with crNoseCap low).
  const nr = T.nose.ring, nt = T.nose.twin;
  const nz = F.waist.z + P.noseLen;                   // nose ring deck flank z
  const nX = x => x * rW * P.noseW;
  const nY0 = y => y >= T.waistY ? y : dn(dnT(y));
  const nY = y => P.waistY + (nY0(y) - P.waistY) * P.noseH - P.noseDroop;
  const mkN = (tpl, z0) => ({
    deck:  { x: nX(tpl.deck.x), z: z0,
             zC: z0 + (tpl.deck.zC - tpl.deck.z) },
    floor: { x: nX(tpl.floor.x), y: nY(tpl.floor.y),
             z: z0 + (tpl.floor.z - tpl.deck.z),
             yC: nY(tpl.floor.yC != null ? tpl.floor.yC : tpl.floor.y),
             zC: z0 + ((tpl.floor.zC != null ? tpl.floor.zC : tpl.floor.z)
                       - tpl.deck.z) },
    keel:  { x: nX(tpl.keel.x), y: nY(tpl.keel.y),
             z: z0 + (tpl.keel.z - tpl.deck.z),
             yC: nY(tpl.keel.yC), zC: z0 + (tpl.keel.zC - tpl.deck.z) },
  });
  S.nose.ring = mkN(nr, nz);
  // front pillar band = noseTwin -> noseRing gap: unified pillar width
  // when set (x pfW as the fine-tune), template offset otherwise
  S.nose.twin = mkN(nt, nz - (P.pillarW > 0
    ? P.pillarW * P.pfW : P.pfW * (nr.deck.z - nt.deck.z)));
  S.nose.droop = P.noseDroop;
  // QOL 1 (2 Dec): the nose ring's top / bottom roundness (noseRound in the ring builder); absent: not set
  if (+P.noseTopRound > 0) S.nose.topRound = +P.noseTopRound;
  if (+P.noseBotRound > 0) S.nose.botRound = +P.noseBotRound;
  // (the G18 RING EDITOR's offset block stood here — ringWinTop/Bot,
  // ringCabTop/Bot/W, ringWinW, ringScrBot/W, ringNoseTop/Bot — retired by
  // THE FRAME CHANTIER; the frame table is its successor, and
  // cageLiftLegacy turns a saved offset into the frame's absolute row.)
  // The nose and windscreen frames are applied HERE, on S.nose / S.ws
  // (their rings are built from those), before the tip collapse: the nose
  // frame's bottom is the drawn keel, which noseTip then pulls to the deck.
  cageFrameTable(P, S, F, A);
  // the cowl loops' own widths (G18 S8; the loops are not frames)
  {
    const cw1 = +P.ringCowl1W || 0, cw2 = +P.ringCowl2W || 0;
    if (cw1 || cw2) S.ringOff = { cowl: [cw1, cw2] };
  }
  // PILLAR-FOLLOW (15 Nov): written only when on (absent = every ring as built)
  if (+P.pillarFollow > 0) S.pillarFollow = 1;
  if (+P.wsToWaist > 0) S.wsToWaist = 1;
  // WS-SHOULDER (15 Nov): the windscreen's shoulder columns (written only when on)
  if (+P.wsShoulder > 0) S.wsShoulder = { f: +P.wsShoulder, x: P.wsShoulderX != null ? +P.wsShoulderX : 0.65, top: P.wsShoulderTop != null ? +P.wsShoulderTop : 1, ...(P.wsShoulderBase != null ? { base: +P.wsShoulderBase } : {}) };          // (15 Nov) the windscreen glazed down to the waist (written only when on)
  // THE PASSENGER RUN'S PROFILE (T2.1): off = the linear lerp verbatim
  S.paxProfile = Math.round(+P.frPaxProfile || 0) ? {
    on: 1,
    ease: Math.max(0, Math.min(1, +P.frPaxEase || 0)),
    bias: Math.max(-1, Math.min(1, +P.frPaxBias || 0)),
    bulgeH: Math.max(-0.5, Math.min(0.5, +P.frPaxBulgeH || 0)),
    bulgeW: Math.max(-0.5, Math.min(0.5, +P.frPaxBulgeW || 0)),
    loops: Math.max(0, Math.min(2, Math.round(+P.frPaxLoops || 0))),
  } : 0;
  // AERO NOSE TO A TRUE POINT (user: it kept a flat engine-sized
  // face). noseTip collapses the aero-finish ring toward the deck
  // point: x scales out, keel/floor converge on the deck line, the
  // ring's crown fades (a crest spike otherwise). The twin band now
  // STAYS in aero finish (the user's pillar): cowl -> band -> point.
  // T2.3 (135): split H/V — noseTip scales the widths (horizontal),
  // noseTipV lifts keel and floor to the deck line and fades the crown
  // (vertical); -1 = the horizontal one, which is the old single dial
  if (P.noseFinish && (P.noseTip > 0 || P.noseTipV > 0)) {
    const t = Math.min(0.98, Math.max(0, P.noseTip));
    const tv = (P.noseTipV != null && +P.noseTipV >= 0) ? Math.min(0.98, Math.max(0, +P.noseTipV)) : t;
    const n = S.nose.ring;
    const yD = P.waistY - (S.nose.droop || 0) + (S.nose.lift || 0);
    n.crownF = 1 - tv;
    n.deck.x *= 1 - t;
    for (const k of ['floor', 'keel']) {
      n[k].x *= 1 - t;
      n[k].y += (yD - n[k].y) * tv;
      if (n[k].yC != null) n[k].yC += (yD - n[k].yC) * tv;
    }
  }
  // G3570 (DC3-2): THE CABIN FLOOR HEIGHT (floorUp, metres; absent = 0), in cage units for the cut: every door's sill
  // rises with the floor by the whole rows that fit under it (cageCut), the crew layer's floor by exactly floorUp
  const floorUpC = (+P.floorUp > 0) ? +P.floorUp / ((CAGE_UNIT || 1) * (P.planeScale || 1)) : 0;
  S.win = { frameW: P.winFrameW, depth: P.winDepth, blow: P.winBlow,
            crGlass: P.crGlass, door: P.doorOn ? 1 : 0,
            doorDepth: P.doorDepth, rim: P.rimW, doorRim: P.doorRim,
            rimSides: P.rimSides || 8, rimArc: P.rimArc || 1,
            rimRise: P.rimRise != null ? +P.rimRise : 0.38,
            rimRivet: Math.max(0, +P.rimRivet || 0),
            paneInset: +P.paneInset || 0,
            paneThick: Math.max(0, +P.paneThick || 0),
            // WS-038 (the user's register, 27 Nov: "when glazing is disabled, the glazing disappears but the window joints
            // remain. Remove the corresponding joints whenever their glazing is removed"): glazing off, no window or
            // windscreen strip (the door's gap and an opening's coaming are not glazing's and stay)
            rimWin: P.rimWin && !(P.glazeOn != null && !+P.glazeOn) ? 1 : 0,
            rimWs: P.rimWs && !(P.glazeOn != null && !+P.glazeOn) ? 1 : 0,
            rimDoor: P.rimDoor ? 1 : 0,
            doorSill: Math.max(0, P.doorSill || 0),
            // pax doors carry their own sill; spec-level W.sills =
            // {pilot: v, pax0: v, ...} overrides any door individually
            doorSillPax: Math.max(0,
              (P.doorSillPax != null ? P.doorSillPax : P.doorSill) || 0) };
  if (floorUpC > 0) S.win.floorUp = floorUpC;
  S.config.doors = { pilot: P.doorOn ? 1 : 0, pax: P.doorPax ? 1 : 0,
                     deep: P.doorDeep ? 1 : 0 };
  if (P.doorPaxFront != null && +P.doorPaxFront > 0) S.config.doors.paxFront = Math.round(+P.doorPaxFront);   // (12 Nov)
  S.cut = { on: 1, doors: 1, wins: 1,
            doorGone: P.doorGone ? 1 : 0,
            explode: Math.max(0, P.explodeD || 0) };
  // MIRRORED POD (G18 S2): v1 constraints — no pax bays, canopy closed
  // (S3 brings the bubble to the pod), doors off (the canopy IS the
  // door on a pod), interior off (S5 adapts it), cowl nose only. Each
  // constraint lifts with its own chantier.
  S.config.mirror = P.mirror ? 1 : 0;
  if (S.config.mirror) {
    S.pax.count = 0;
    S.open = 0;            // G3511: the pod's openings are its canopy's (no occupant opening on a pod yet)
    // the pod keeps its extruded boom — taper/rod are regular-table
    // machinery (the pod chantier comes later, HANDOVER G26 roadmap)
    S.taper = 0;
    S.rod = 0;
    // S3: the pod exists FOR the bubble — it stays; conv/open remain
    // closed on the pod until they earn their own chantier
    if (!(S.config.canopy && S.config.canopy.mode === 'bubble'))
      S.config.canopy = 0;
    S.config.noseMode = 'cowl';
    S.config.doors = { pilot: 0, pax: 0, deep: 0 };
    // S2.5 — PER-HALF CONTROLS: any aft override below its floor means
    // "follow the front"; if any is set, derive a FULL second spec with
    // the substitutions and buildCage2 emits the aft half from it (the
    // second-emission plan — never vertex surgery on the reflection).
    // The cabin section params stay SHARED: one cockpit, so the arceau
    // bridges two identical rings whatever the halves do. (The pages
    // materialize sentinels on mirror-on — the FOREVER-SPLIT — so this
    // path normally sees explicit values; sentinels remain for
    // headless callers.)
    const P2 = { ...P };
    let nSub = 0;
    for (const [ak, fk, thr] of CAGE_AFT_SUB)
      if (P[ak] != null && P[ak] >= thr) { P2[fk] = P[ak]; nSub++; }
    // T2.1: the twins of the RETIRED ring offsets (aftRingNoseTop/Bot,
    // aftRingWinW, aftRingScrW) land on P2 as legacy keys; the aft half's
    // frame rows that they touch go back to "follow" and the lift converts
    // the offset against the aft half's own derivation
    if (nSub) for (const [ak, fk] of CAGE_AFT_SUB)
      if (P[ak] != null && P[ak] >= -0.5 && CAGE_LEGACY_FRAME[fk])
        for (const rk of CAGE_LEGACY_FRAME[fk]) P2[rk] = null;
    // the aft band IS the PASSENGER PILLAR (user: it responded to the
    // nose pillar's pfW — wrong station): its width follows
    // paxPillarW, "where the tightening for rod booms happens"; the
    // front band keeps pfW. Warrants the second emission on its own.
    if (P.pillarW > 0 && P.paxPillarW > 0) {
      P2.pfW = P.paxPillarW / P.pillarW;
      if (Math.abs(P2.pfW - P.pfW) > 1e-9) nSub++;
    }
    if (nSub) {
      P2.mirror = 0;                       // no recursion below this
      const SA = cageSpec(P2);
      SA.pax.count = 0;
      if (!(SA.config.canopy && SA.config.canopy.mode === 'bubble'))
        SA.config.canopy = 0;
      SA.config.noseMode = 'cowl';
      SA.config.doors = { pilot: 0, pax: 0, deep: 0 };
      SA.interior.on = 0;
      SA.config.mirror = 1;                // the front-half table
      SA.config.mirrorHalfOnly = 1;        // emit the half, no mirror pass
      S.config.mirrorAftSpec = SA;
    }
  }
  // (G2047: glassfibre, the sixth stop, is built as the composite is - the moulded shell's idiom)
  // LAZAIR-TWIN (24 Nov, the user: "This is tube construction, but still draws the frames as ajoure (lightened) aluminium
  // frames, rather than tubes"): index 4, 'aluminium tube' (the join's aluTube), is built in the TUBE idiom - section
  // rings, longerons and bay diagonals of tube - as the steel tube is; it read 'metal' (the clamp's old reading of 4)
  const consG = ['carbon', 'tube', 'wood', 'metal', 'tube', 'carbon', 'tube'][   // (6 the soft shell's poles)
    Math.max(0, Math.min(6, Math.round(P.intCons || 0)))];
  const skinTv = Math.max(0, P.skinT || 0);
  S.interior = { on: P.intOn ? 1 : 0, bulk: P.intBulk ? 1 : 0,
                 fire: P.intFire ? 1 : 0, dash: P.intDash ? 1 : 0,
                 // the fireproof sheet's seal band, metres in the plate plane
                 sealW: Math.max(0, +P.fireSealW || 0),
                 pillars: P.intPillars ? 1 : 0,
                 // the aft bulkhead's own station, and the pillar that bounds
                 // it — the panel needs BOTH, and the width is resolved above
                 bulkZ: P.bulkZ || 0, paxPillarW: S.paxPillarW,
                 // BULK-AT (15 Nov): the wall at the taper's aft pillar instead (absent: 0), and that pillar's width
                 // (the taper pillar is pillarW wide, paxPillarW when pillarW is unset - the generator's tpW)
                 bulkAt: +P.bulkAt > 0 ? 1 : 0, taperPillarW: S.pillarW > 0 ? S.pillarW : S.paxPillarW,
                 skinT: skinTv,
                 cons: consG,
                 // the SECTION MODEL: one technique per {boom|pax|
                 // pilot|nose} x {Below|Above band-top} — all equal to
                 // the global today (3 UI options), but the builders
                 // already consult this map, so a mixed airframe (tube
                 // canopy over a wooden boom, like the jodel) is one
                 // spec edit away
                 consMap: { boomBelow: consG, boomAbove: consG,
                            paxBelow: consG, paxAbove: consG,
                            pilotBelow: consG, pilotAbove: consG,
                            noseBelow: consG, noseAbove: consG },
                 shellT: Math.max(0.005, P.shellT || 0.035),
                 // CABIN-INTERIOR (T1/T2): the headliner / the upper wall trim - keys only when on (absent rows)
                 ...(+P.hdlOn ? { hdl: 1 } : {}), ...(+P.wallTrimOn ? { wall: 1 } : {}),
                 ...(+P.hdlOn && +P.hdlDepth > 0 ? { hdlD: +P.hdlDepth } : {}),   // CAR-3: the padded headliner's depth
                 ...(+P.isCar ? { car: 1 } : {}),   // VAN-TOW-2: a car's liner (cageInterior: the van's 13 Nov fixes; absent on an aeroplane)
                 dashBack: P.dashBack,
                 dashLip: P.dashLip != null ? P.dashLip : P.dashInset,
                 dashDepth: P.dashDepth, dashCrease: P.dashCrease,
                 dashCrown: Math.max(0, P.dashCrown || 0),
                 dashStyle: Math.round(+P.dashStyle || 0),
                 dashLegs: P.dashLegs == null ? 1 : Math.round(+P.dashLegs) };
  // AFT-BULKHEAD (3 Nov): the aft wall's rows (cageInterior bulkWall), ABSENT at default (G3570): a build that sets
  // none has no `bh` and draws the plain panel exactly as before. The lamp is the light layer's; it rides here only
  // for the tag on the face it sits on. The sling is the tube construction's.
  {
    const sling = +P.bhSling && consG === 'tube' ? 1 : 0;
    if (+P.bhStep || +P.bhBevel > 0 || +P.bhTwoTone || +P.bhNet || +P.bhLamp || +P.bhRelief || +P.bhFast || sling)
      S.interior.bh = { step: +P.bhStep ? 1 : 0, bevel: Math.max(0, +P.bhBevel || 0),
                        twoTone: +P.bhTwoTone ? 1 : 0, net: +P.bhNet ? 1 : 0, sling,
                        // metres: the shelf line over the waist band's top, the recess's depth (the sling's too)
                        shelfY: P.bhShelfY != null ? +P.bhShelfY : 0.15,
                        shelfD: Math.max(0.05, P.bhShelfD != null ? +P.bhShelfD : 0.25),
                        // the relief: which pattern, how proud (m), and the band it leaves clear for the wall lamp
                        fast: Math.round(+P.bhFast || 0), relief: Math.round(+P.bhRelief || 0), reliefH: P.bhReliefH != null ? +P.bhReliefH : 0.014,
                        lampBand: (() => {
                          const lm = +P.lightOn ? Math.round(+P.bhLamp || 0) : 0, dr = P.bhLampY != null ? Math.max(0.02, +P.bhLampY) : 0.035;
                          return lm & 1 ? (lm & 2 ? dr + 0.165 : Math.max(0.08, dr + 0.045) + 0.05) : lm & 2 ? dr + 0.065 : 0;
                        })(),
                        bandY: S.bandY, ps: P.planeScale || 1 };
  }
  // (S5: the pod interior is LIVE — the pairs loop sweeps belly chines
  // per bay in pod bubble, wsBase filters to the front screen, and the
  // boom machinery idles without its stations. Known v1 gaps in
  // HANDOVER: no boom-cone structure, no aft-belly tube chine.)
  S.shoulder = { on: P.shoulderOn == null || +P.shoulderOn ? 1 : 0,
                 W: Math.max(0.02, +P.shoulderW || 0.07),
                 H: Math.max(0.03, +P.shoulderH || 0.135),
                 t: Math.max(0.0005, +P.shoulderT || 0.003),
                 lip: Math.max(0, P.shoulderLip == null ? 0.027 : +P.shoulderLip),
                 run: Math.round(+P.shoulderRun || 0) ? 'cabin' : 'pilot' };
  S.doorPanel = { on: +P.doorPanelOn ? 1 : 0,
                  T: Math.max(0.003, +P.doorPanelT || 0.008),
                  gap: Math.max(0.002, +P.doorPanelGap || 0.008),
                  margin: Math.max(0.01, +P.doorPanelMargin || 0.04),
                  pocket: P.doorPanelPocket == null || +P.doorPanelPocket ? 1 : 0 };
  // G344: THE THROTTLE ON OR THROUGH THE SHOULDER (ctlThr 4 / 5) — the
  // request the cage pass decides the lever from (cage units: the crew's
  // metre offsets over planeScale), the pilot's side (+x, port)
  {
    const mode = Math.round(+P.ctlThr || 0), ps = P.planeScale || 1;
    if (mode === 4 || mode === 5)
      S.shoulder.throttle = { mode: mode === 4 ? 'face' : 'slot', side: 1,
                              // (THROTTLE-SHOULDER, the user 16 Nov: the crew's station is the ring's waist + 0.05 m + seatZ, the lever
                              // 0.40 m ahead of it - all metres, so the 0.05 is over planeScale too, not added in cage units)
                              dz: (0.45 + (+P.seatZ || 0) + (+P.thrZ || 0)) / ps,
                              // the ring the crew's station stands off: a rear-seat pilot's (crewPilotRear's rule) bay 1 aft ring
                              ring: (() => { const bays = Math.max(0, Math.round(+P.paxCount || 0));
                                return (Math.round(+P.pilotRear || 0) > 0 && bays >= 1 && Math.round(+P.seatLayout || 0) !== 1 && !+P.mirror)
                                  ? 'pilPaxB' + ((bays - 1) || '') : 'pilCabB'; })(),
                              dy: (+P.thrY || 0) / ps, dx: (+P.thrX || 0) / ps,
                              len: (P.thrLen != null ? +P.thrLen : 0.16) / ps };
  }
  // CESSNA-FINAL A1 (the user 8 Nov: "the nose section is there exactly for that reason"): THE NOSE SECTION IS BODY.
  // The engine's firewall plate stands on the nose ring's face (the cowl's noseFace); with `noseBody` on, that ring
  // is the firewall (cageFirewallZ below) and the section behind it - the firewall to the windscreen base, a 172's
  // footwell and pedal floor - is fuselage: the join's datum, the frame's first ring, the body's billing start there.
  // Absent / 0: G49's rule (the firewall is the windscreen base), every saved build to the bit
  S.noseBody = +P.noseBody > 0 ? 1 : 0;
  return S;
}

// ---------------------------------------------------------------------------
// THE OPENINGS' COAMING AND SCREENS (G3511, NEW-SHAPES-1). The occupant
// sections' holes were cut by the emitter (whole lattice faces between the
// coaming rings and the cut rail) and their edge recorded as the `openRim`
// seam, which rides the subdivision: on the displayed mesh it IS the hole's
// boundary. Two things stand on it:
//   the COAMING  the window joints' own strip (cageJointSweep through
//                cageRims, the `openLoops` job beside the knife's loops — the
//                joint vocabulary does not fork), at the opening's own size
//   the SCREEN   a small pane ahead of each opening (the `openFore` seam: the
//                fore coaming arc), set forward of the roll, standing up and
//                raked back, `paneThick` thick with its edge band — glass the
//                glazing measures (CAGE_GLASS_MATS), win-marked so cageRims
//                frames it like every other pane
// Positions are the displayed mesh's own; nothing moves the skin.
function cageOpenings(m, S) {
  const OPN = S.open;
  if (!OPN || !m.openRim || !m.openRim.length) return m;
  const { V, F } = m;
  const adj = edges => {
    const g = new Map();
    for (const [a, b] of edges) {
      if (!g.has(a)) g.set(a, []); if (!g.has(b)) g.set(b, []);
      g.get(a).push(b); g.get(b).push(a);
    }
    return g;
  };
  // vertex normals off the skin faces touching the seams (Newell)
  const want = new Set();
  for (const [a, b] of m.openRim) { want.add(a); want.add(b); }
  const vN = new Map();
  for (const f of F) {
    if (!f.v.some(i => want.has(i))) continue;
    const n = [0, 0, 0], k = f.v.length;
    for (let i = 0; i < k; i++) {
      const a = V[f.v[i]], b = V[f.v[(i + 1) % k]];
      n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]);
      n[2] += (a[0] - b[0]) * (a[1] + b[1]);
    }
    for (const vi of f.v) if (want.has(vi)) {
      const q = vN.get(vi) || [0, 0, 0];
      vN.set(vi, [q[0] + n[0], q[1] + n[1], q[2] + n[2]]);
    }
  }
  const nrm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const nOf = i => nrm(vN.get(i) || [0, 1, 0]);
  // walk a seam into ordered chains: closed loops (the rim) or open runs
  const walk = edges => {
    const g = adj(edges), seen = new Set(), out = [];
    const ends = [...g.keys()].filter(v => g.get(v).length === 1);
    for (const s0 of ends.concat([...g.keys()])) {
      if (seen.has(s0)) continue;
      const run = [s0]; seen.add(s0);
      let prev = -1, cur = s0;
      for (;;) {
        const nx = g.get(cur).find(v => v !== prev && !seen.has(v));
        if (nx == null) break;
        run.push(nx); seen.add(nx); prev = cur; cur = nx;
      }
      out.push(run);
    }
    return out;
  };
  // the coaming: one closed loop per opening, swept by cageRims
  if (OPN.rim > 0) {
    m.openLoops = walk(m.openRim).filter(l => l.length > 3).map(l => ({
      pts: l.map(i => V[i].slice()), ns: l.map(nOf), mat: 'body', r: OPN.rim }));
  }
  // the screens
  if (OPN.screen && m.openFore && m.openFore.length) {
    const sc = OPN.screen, rk = sc.rake * Math.PI / 180;
    const up = [0, Math.cos(rk), -Math.sin(rk)];          // raked back (aft = -z)
    const out = [0, Math.sin(rk), Math.cos(rk)];          // the pane's forward face
    const gap = 2.5 * (OPN.rim || 0.012) + 0.015;
    const T = Math.max(0.002, (S.win && S.win.paneThick) || 0.004);
    const NR = 3;
    for (const run of walk(m.openFore)) {
      if (run.length < 3) continue;
      // the base on the decking ahead of the roll, a hair into the skin
      let base = run.map(i => { const p = V[i], n = nOf(i);
        return [p[0] - 0.003 * n[0], p[1] - 0.003 * n[1], p[2] + gap - 0.003 * n[2]]; });
      // WS-035: the screen's width - the arc trimmed to |x| <= w x its half-span, its ends cut where the arc crosses
      // (w 1: untouched); then each column's height under the rounded top (round 0: every column sc.h, as before)
      let xe = 0; for (const b of base) xe = Math.max(xe, Math.abs(b[0]));
      if (sc.w < 1 && xe > 0) {
        const lim = sc.w * xe, cut = [];
        for (let k = 0; k < base.length; k++) {
          const a = base[k], inA = Math.abs(a[0]) <= lim;
          if (inA) cut.push(a);
          const b = base[k + 1]; if (!b) break;
          const inB = Math.abs(b[0]) <= lim;
          if (inA !== inB) { const xs = (a[0] + b[0] > 0 ? 1 : -1) * lim, t = (xs - a[0]) / ((b[0] - a[0]) || 1e-12);
            cut.push([xs, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]); }
        }
        if (cut.length < 2) continue;
        base = cut; xe = lim;
      }
      const hh = base.map(b => { if (!sc.round || !(xe > 0)) return sc.h;
        const u = Math.min(1, Math.abs(b[0]) / xe); return sc.h * (1 - sc.round * (1 - Math.sqrt(Math.max(0, 1 - u * u)))); });
      const sheet = off => {
        const ids = [];
        for (let r = 0; r <= NR; r++) {
          const t = r / NR, row = [];
          for (let k = 0; k < base.length; k++) { const b = base[k], h = hh[k];
            V.push([b[0] + up[0] * h * t - out[0] * off, b[1] + up[1] * h * t - out[1] * off,
                    b[2] + up[2] * h * t - out[2] * off]);
            row.push(V.length - 1);
          }
          ids.push(row);
        }
        return ids;
      };
      const A = sheet(0), B = sheet(T);
      const quad = (v, mat, face) => {
        const p = v.map(i => V[i]);
        const n = [0, 0, 0];
        for (let i = 0; i < 4; i++) { const a = p[i], b = p[(i + 1) % 4];
          n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]);
          n[2] += (a[0] - b[0]) * (a[1] + b[1]); }
        if (n[0] * face[0] + n[1] * face[1] + n[2] * face[2] < 0) v = v.slice().reverse();
        const f = { v, m: mat, att: 1 };
        if (mat === 'windshield' && face === out) f.win = 1;    // one frame, on the forward face
        if (mat === 'paneEdge') f.paneEdge = 1;                  // (the liners and the zones skip it, as every pane edge)
        if (mat === 'windshield' && face !== out) f.paneBack = 1;   // the back face: one pane, measured once (cageGlazedM2)
        F.push(f);
      };
      const nb = base.length;
      for (let r = 0; r < NR; r++) for (let i = 0; i + 1 < nb; i++) {
        quad([A[r][i], A[r][i + 1], A[r + 1][i + 1], A[r + 1][i]], 'windshield', out);
        quad([B[r][i], B[r][i + 1], B[r + 1][i + 1], B[r + 1][i]], 'windshield', out.map(x => -x));
      }
      // the edge band round the pane (G206.2's `paneEdge`): top and both ends
      for (let i = 0; i + 1 < nb; i++)
        quad([A[NR][i], A[NR][i + 1], B[NR][i + 1], B[NR][i]], 'paneEdge', up);
      for (const [i, sg] of [[0, -1], [nb - 1, 1]]) for (let r = 0; r < NR; r++) {
        const d = [V[A[r][i]][0] - V[A[r][nb === 1 ? 0 : (i === 0 ? 1 : nb - 2)]][0], 0, 0];
        quad([A[r][i], A[r + 1][i], B[r + 1][i], B[r][i]], 'paneEdge', d[0] ? [Math.sign(d[0]), 0, 0] : [sg, 0, 0]);
      }
    }
  }
  return m;
}

// ---------------------------------------------------------------------------
// THE CANOPY (G16c v3, user reviews): a POST-SUBDIVISION COMPONENT — the
// dash idiom. The base rows sample the DISPLAYED seam (dashRim / seamS /
// seamA, recorded at emission and propagated through cageSubdivide), so
// the canopy follows the smooth, rounded curve the seam actually takes
// after subdivision — fusing at cage level froze the seam's ANGULAR cage
// shape instead (v2b mistake, user catch). The component is a coarse
// 3-row cage (front seam row, crown row, arch row) subdivided TWICE on
// its own with creased boundary chains: dense boundary points refine by
// midpoints and stay on the seam path; the interior smooths into the
// corner-wrapping grid of the user's topology sketch. `bubW` bulges the
// crown row's shoulders past the flanks (blown canopy) — the feet stay
// on the sills.
function cageCanopy(m, S) {
  const CN = S.config && S.config.canopy;
  if (!CN || CN.mode !== 'bubble') return m;
  // pod (mirror) bubble: the rear boundary is the MIRRORED dash arc
  // (dashRimA) — the arch never exists on a pod
  const POD = !!(S.config && S.config.mirror);
  if (!m.dashRim || !m.seamS
      || (POD ? !(m.dashRimA && m.seamSA) : !m.seamA)) return m;
  const { V, F } = m;
  // WAIST REINFORCEMENT AT CONSTANT SECTION (user: the band strip on
  // the doors pinched and flared in bubble mode). The strip's TOP is
  // the displayed seam — the canopy contract — but its BOTTOM stayed
  // on the template waist line, so wherever the released seam departs
  // from the template band line the width wandered (measured 0.047 to
  // 0.083 m across the pilot door vs 0.063 nominal). Every waistband
  // column hanging from an OPEN top edge (the cut rim — pax bays keep
  // faces above and are untouched) is re-offset from its own top
  // vert: bottom = top + bandH along the column, interior rows at
  // their original fractions. Cut door parts carry their own columns,
  // so the door strip and the fuselage rim stay coincident, exploded
  // or not.
  (() => {
    const W = S.bandY - S.waistY;
    if (!(W > 1e-6)) return;
    const ek = (a, b) => a < b ? a + '_' + b : b + '_' + a;
    const own = new Map();
    for (const f of F) {
      const n = f.v.length;
      for (let e = 0; e < n; e++) {
        const k = ek(f.v[e], f.v[(e + 1) % n]);
        own.set(k, (own.get(k) || 0) + 1);
      }
    }
    // eligible tops lie ON the recorded SILL seam (seamS) — cut
    // windows also leave once-owned band-top edges (their glass part
    // duplicates the verts), and those bands keep their template
    // width; the nose-deck band under the dash arc lies flat and has
    // no meaningful "down". Door-part duplicates match the seam by
    // their AS-BUILT position (minus the part's explode offset).
    const seamP = [];
    for (const rec of (m.seamSA ? [m.seamS, m.seamSA] : [m.seamS]))
      for (const [a, b] of rec) { seamP.push(V[a]); seamP.push(V[b]); }
    const onSeam = p => {
      for (const q of seamP) {
        const d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2
                + (q[2] - p[2]) ** 2;
        if (d < 1e-10) return true;
      }
      return false;
    };
    const down = new Map();
    const tops = new Set();
    const below = new Set();
    const voff = new Map();
    for (const f of F)
      if (f.m !== 'waistband') for (const vi of f.v) below.add(vi);
    for (const f of F) {
      if (f.m !== 'waistband' || f.v.length !== 4) continue;
      if (f.cutPart && f.cutOff)
        for (const vi of f.v) voff.set(vi, f.cutOff);
      let cy = 0;
      for (const vi of f.v) cy += V[vi][1] / 4;
      // the strip is much longer than tall: per face, the SHORTER
      // opposite-edge pair is the column pair — robust where the band
      // leans up the A-pillar foot and |dy| alone misclassifies
      const eLen = e => {
        const a = V[f.v[e]], b = V[f.v[(e + 1) % 4]];
        return Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      };
      const m02 = (eLen(0) + eLen(2)) / 2, m13 = (eLen(1) + eLen(3)) / 2;
      const colPair = m02 < m13 / 1.3 ? 0 : m13 < m02 / 1.3 ? 1 : -1;
      for (let e = 0; e < 4; e++) {
        const a = f.v[e], b = f.v[(e + 1) % 4];
        if (colPair === e % 2) {
          if (V[a][1] > V[b][1]) down.set(a, b); else down.set(b, a);
        } else if (colPair >= 0 && own.get(ek(a, b)) === 1
                   && (V[a][1] + V[b][1]) / 2 >= cy) {
          tops.add(a); tops.add(b);
        }
      }
    }
    for (const t of [...tops]) {
      const o = voff.get(t);
      const p = o ? [V[t][0] - o[0], V[t][1] - o[1], V[t][2] - o[2]]
                  : V[t];
      if (!onSeam(p)) tops.delete(t);
    }
    const done = new Set();
    for (const t of tops) {
      if (done.has(t)) continue;
      const col = [t];
      for (let v = t; down.has(v) && col.length < 12; v = down.get(v))
        col.push(down.get(v));
      // a valid column reaches the strip's bottom row (shared with the
      // body flank); a chain broken by slanted classification would
      // otherwise be stretched to the full width — skip it instead
      if (col.length < 2 || !below.has(col[col.length - 1])) continue;
      col.forEach(v => done.add(v));
      const cum = [0];
      for (let i = 1; i < col.length; i++)
        cum.push(cum[i - 1] + Math.hypot(
          V[col[i]][0] - V[col[i - 1]][0],
          V[col[i]][1] - V[col[i - 1]][1],
          V[col[i]][2] - V[col[i - 1]][2]));
      const L = cum[col.length - 1];
      // a column much longer than the band is a walk that escaped the
      // strip — leave it (the seam test already rejects hoop
      // pass-throughs; the door's front-corner FLARE at ~2.3 W is a
      // real strip column and must equalize)
      if (L < 1e-6 || L > 2.6 * W) continue;
      const p0 = V[col[0]];
      const u = [(V[col[col.length - 1]][0] - p0[0]) / L,
                 (V[col[col.length - 1]][1] - p0[1]) / L,
                 (V[col[col.length - 1]][2] - p0[2]) / L];
      for (let i = 1; i < col.length; i++) {
        const s = cum[i] / L * W;
        V[col[i]] = [p0[0] + u[0] * s, p0[1] + u[1] * s,
                     p0[2] + u[2] * s];
      }
    }
  })();
  const chainOf = pairs => {
    const link = new Map();
    for (const [a, b] of pairs) {
      if (!link.has(a)) link.set(a, []);
      if (!link.has(b)) link.set(b, []);
      link.get(a).push(b); link.get(b).push(a);
    }
    let start = -1;
    for (const [v, ns] of link) if (ns.length === 1) { start = v; break; }
    if (start < 0) return [];
    const out = [start];
    const seen = new Set([start]);
    for (let v = start; ;) {
      const nx = (link.get(v) || []).find(n => !seen.has(n));
      if (nx == null) break;
      out.push(nx); seen.add(nx); v = nx;
    }
    return out;
  };
  const split = rec => {
    const sb = [], pt = [];
    for (const [a, b] of rec)
      ((V[a][0] + V[b][0]) / 2 >= 0 ? sb : pt).push([a, b]);
    return [sb, pt];
  };
  const [sSb, sPt] = split(m.seamS);
  const front = chainOf(m.dashRim);
  const arch = POD ? chainOf(m.dashRimA) : chainOf(m.seamA);
  let railS = chainOf(sSb), railP = chainOf(sPt);
  const last = c => c[c.length - 1];
  // rails run front -> aft; transverse rows run port(-x) -> starboard
  const fwdOrder = c => {
    if (c.length > 1 && V[c[0]][2] < V[last(c)][2]) c.reverse();
    return c;
  };
  fwdOrder(railS); fwdOrder(railP);
  if (POD) {
    // the aft sills continue the front ones across the arceau — chain
    // each half separately (the arceau gap breaks vertex adjacency),
    // orient both front->aft and concatenate; the row sampler bridges
    // the gap straight, which the band-top line there IS
    const [aSb, aPt] = split(m.seamSA);
    railS = railS.concat(fwdOrder(chainOf(aSb)));
    railP = railP.concat(fwdOrder(chainOf(aPt)));
  }
  if (front.length < 3 || arch.length < 3
      || railS.length < 2 || railP.length < 2) return m;
  const pts = c => c.map(i => V[i].slice());
  const path = c => {
    const L = [0];
    for (let i = 1; i < c.length; i++)
      L.push(L[i - 1] + Math.hypot(c[i][0] - c[i - 1][0],
        c[i][1] - c[i - 1][1], c[i][2] - c[i - 1][2]));
    return { c, L, T: L[L.length - 1] || 1 };
  };
  const at2 = (p, t) => {
    const d = p.T * t;
    let i = 1;
    while (i < p.L.length - 1 && p.L[i] < d) i++;
    const u = (d - p.L[i - 1]) / Math.max(1e-12, p.L[i] - p.L[i - 1]);
    return [0, 1, 2].map(j =>
      p.c[i - 1][j] + (p.c[i][j] - p.c[i - 1][j]) * u);
  };
  const resample = (P2, n) => {
    const p = path(P2), out = [];
    for (let k = 0; k <= n; k++) out.push(at2(p, k / n));
    return out;
  };
  // v4 — THE WINDSHIELD-FIT STRATEGY, GLOBAL (user): one row per rail
  // point, boundaries VERBATIM (front row = the seam chain itself, feet
  // = the rail points themselves) or ON-PATH (the arch row resampled
  // along its own polyline — same curve, corners verbatim), and creases
  // ONLY on the boundary loop — interior edges never (creased coarse
  // columns were the corner-drift source: the crease vertex rule pulls
  // a corner toward its far sharp neighbour; dense verbatim boundaries
  // make every sharp neighbour close). The dome is a quadratic Bezier
  // per column through the crown CONTROL arc — the same one-bump
  // character CC gave the approved coarse cage, no easing curves.
  let fr = pts(front), ar = pts(arch);
  if (fr[0][0] > last(fr)[0]) fr.reverse();
  if (ar[0][0] > last(ar)[0]) ar.reverse();
  let rpP = pts(railP), rpS = pts(railS);
  const NR = Math.min(rpP.length, rpS.length);   // rows: front..arch
  if (NR < 3) return m;
  const NVp = fr.length - 1;                     // row width from the seam
  ar = resample(ar, NVp);
  const pP = path(rpP), pS = path(rpS);
  const tOf = k => pP.L[Math.min(k, pP.L.length - 1)] / pP.T;
  // a crown CONTROL ARC at rail fraction t: feet ON the rails, height
  // h above the chord, shoulders bulged by w (the feet stay put)
  const mkArc = (tj, hj, wj) => {
    const A2 = at2(pP, tj), B2 = at2(pS, tj);
    const C2 = [(A2[0] + B2[0]) / 2, (A2[1] + B2[1]) / 2,
                (A2[2] + B2[2]) / 2];
    const arc = [];
    for (let i = 0; i <= NVp; i++) {
      const th = Math.PI * i / NVp;
      const f = 1 + (wj - 1) * Math.sin(th);
      arc.push([C2[0] + (A2[0] - C2[0]) * Math.cos(th) * f,
                C2[1] + (A2[1] - C2[1]) * Math.cos(th)
                      + hj * Math.sin(th),
                C2[2] + (A2[2] - C2[2]) * Math.cos(th)]);
    }
    return arc;
  };
  // S1 — CONTROL LOOPS (user ask): one loop = the v4 path exactly
  // (quadratic Bezier, apex reparam so the bump lands at bubAt); 2-3
  // loops = one control arc each at its own station/height/width and
  // the column profile is a Bezier through [front, arcs..., rear] on
  // the raw arc-length parameter — the fullness placement comes from
  // where the loops sit. Loops are CONTROLS, not interpolated points:
  // the control-cage idiom, same as the skin.
  const LOOPS = CN.loops && CN.loops.length >= 2 ? CN.loops : null;
  const tClamp = at => Math.min(0.9, Math.max(0.1,
    1 - (at != null ? at : 0.45)));
  const rows = [fr];
  if (!LOOPS) {
    const t3 = tClamp(CN.at);
    const kAt = Math.log(0.5) / Math.log(t3);    // Bezier apex reparam
    const crown = mkArc(t3, CN.h != null ? CN.h : 0.85, CN.w || 1);
    m.canArcs = [crown];                         // loop overlay (viewer)
    for (let k = 1; k < NR - 1; k++) {
      const t = Math.pow(tOf(k), kAt);
      const b0 = (1 - t) * (1 - t), b1 = 2 * t * (1 - t), b2 = t * t;
      const row = [rpP[k].slice()];              // verbatim port foot
      for (let i = 1; i < NVp; i++)
        row.push([b0 * fr[i][0] + b1 * crown[i][0] + b2 * ar[i][0],
                  b0 * fr[i][1] + b1 * crown[i][1] + b2 * ar[i][1],
                  b0 * fr[i][2] + b1 * crown[i][2] + b2 * ar[i][2]]);
      row.push(rpS[k].slice());                  // verbatim starboard foot
      rows.push(row);
    }
  } else {
    const arcs = LOOPS.map(l => mkArc(tClamp(l.at),
      l.h != null ? l.h : 0.85, l.w || 1));
    m.canArcs = arcs.slice();                    // loop overlay (viewer)
    // implicit REAR TANGENT control (user: "the arch does not survive
    // the loop height options — it doesn't stick to the canopy"): one
    // automatic arc straight above the rear row steepens the arrival,
    // so the glass lands ON the arch (or dives to the pod's aft seam
    // under the deck lip) whatever the user loops do. Feet weighted
    // by sin, so the boundary corners stay put.
    {
      let y0 = 1e9, y1 = -1e9;
      for (const p of ar) { y0 = Math.min(y0, p[1]);
                            y1 = Math.max(y1, p[1]); }
      const tang = Math.max(0.12, 0.5 * (y1 - y0));
      arcs.push(ar.map((p, i) => {
        const th = Math.PI * i / NVp;
        return [p[0], p[1] + tang * Math.sin(th), p[2]];
      }));
    }
    const bez = (ps, t) => {
      const q = ps.map(p => p.slice());
      for (let r = q.length - 1; r > 0; r--)
        for (let j = 0; j < r; j++)
          for (let d = 0; d < 3; d++)
            q[j][d] += (q[j + 1][d] - q[j][d]) * t;
      return q[0];
    };
    for (let k = 1; k < NR - 1; k++) {
      const t = tOf(k);
      const row = [rpP[k].slice()];
      for (let i = 1; i < NVp; i++)
        row.push(bez([fr[i], ...arcs.map(a3 => a3[i]), ar[i]], t));
      row.push(rpS[k].slice());
      rows.push(row);
    }
  }
  rows.push(ar);
  const LVc = [], LFc = [], LEc = new Map();
  const push = p => LVc.push([p[0], p[1], p[2]]) - 1;
  const vids = rows.map(r2 => r2.map(push));
  const tag = (a, b) => LEc.set(cageEdgeKey(a, b), 3);
  // wound OUTWARD (glass renders front-side only — the far pane through
  // the near one read as a phantom circle, so backfaces are culled)
  for (let k = 0; k + 1 < rows.length; k++)
    for (let i = 0; i < NVp; i++)
      LFc.push({ v: [vids[k][i], vids[k][i + 1], vids[k + 1][i + 1],
                     vids[k + 1][i]], m: 'windshield', win: 1 });
  const NRr = rows.length;
  for (let i = 0; i < NVp; i++) {
    tag(vids[0][i], vids[0][i + 1]);
    tag(vids[NRr - 1][i], vids[NRr - 1][i + 1]);
  }
  for (let k = 0; k + 1 < NRr; k++) {
    tag(vids[k][0], vids[k + 1][0]);
    tag(vids[k][NVp], vids[k + 1][NVp]);
  }
  let comp = { V: LVc, F: LFc, E: LEc };
  comp = cageSubdivide(cageSubdivide(comp));
  const off = V.length;
  for (const p of comp.V) V.push(p.slice());       // G316: the bubble's own copies
  const bubbleF = [];
  for (const f of comp.F) {
    const nf = { v: f.v.map(i2 => i2 + off), m: f.m, att: 1 };
    if (f.win) nf.win = 1;
    F.push(nf); bubbleF.push(nf);
  }
  // G316: THE BUBBLE EXPLODES, as one part, straight UP off its seam — a
  // bubble's mean normal is up, and the radial rule keeps it so. `comp`
  // stays where it was built: the arceau below projects onto it.
  if (S.cut && S.cut.explode > 0) cageExplodeFaces(m, bubbleF, S.cut.explode);
  // ARCEAU CONSTRAINED TO THE CANOPY (user, replacing the S4 collapse):
  // the hoop's displayed verts above the seam project RADIALLY onto
  // the canopy's own section at their z (sliced from the component
  // just built) and tuck one glass-gap inside — the hoop hugs the
  // bubble whatever the loops do. Blend over the first 8 cm above the
  // seam, so the band leaves the fuselage without a step; verts at or
  // below the seam never move. cageInterior runs after this, so the
  // arceau's thickened body follows the fitted hoop.
  if (POD && CN.fit) {
    const ySeam = S.bandY;
    // ray centre BELOW the seam (user: the base did an S) — with the
    // centre AT seam height the foot-level rays ran nearly horizontal
    // and grazed the vertical glass wall; from below, every ray meets
    // the section cleanly and the base swings out monotonically
    const yC0 = ySeam - 0.2;
    const secAt2 = zk => {
      const pmap = new Map();
      for (const f of comp.F)
        for (let e = 0; e < f.v.length; e++) {
          const a = f.v[e], b = f.v[(e + 1) % f.v.length];
          const A = comp.V[a], B = comp.V[b];
          const za = A[2] - zk, zb = B[2] - zk;
          if (za * zb >= 0) continue;
          const k = a < b ? a + '_' + b : b + '_' + a;
          if (pmap.has(k)) continue;
          const t = za / (za - zb);
          pmap.set(k, [A[0] + (B[0] - A[0]) * t,
                       A[1] + (B[1] - A[1]) * t]);
        }
      const pts2 = [...pmap.values()];
      if (pts2.length < 4) return null;
      pts2.sort((q, r) => Math.atan2(q[1] - yC0, q[0])
                        - Math.atan2(r[1] - yC0, r[0]));
      return pts2;
    };
    const av = new Set();
    for (const f of F)
      if (f.m === 'pillarCabin')
        for (const vi of f.v) if (V[vi][1] > ySeam - 0.02) av.add(vi);
    const cache = new Map();
    for (const vi of av) {
      const p = V[vi];
      const zk = Math.round(p[2] * 200) / 200;
      let sec = cache.get(zk);
      if (sec === undefined) { sec = secAt2(zk); cache.set(zk, sec); }
      if (!sec) continue;
      const dx = p[0], dy = p[1] - yC0;
      const dl = Math.hypot(dx, dy) || 1;
      const ux = dx / dl, uy = dy / dl;
      let sBest = -1;
      for (let i = 0; i + 1 < sec.length; i++) {
        const ax = sec[i][0], ay = sec[i][1] - yC0;
        const ex = sec[i + 1][0] - sec[i][0];
        const ey = sec[i + 1][1] - sec[i][1];
        const det = -ux * ey + ex * uy;
        if (Math.abs(det) < 1e-12) continue;
        const s = (-ax * ey + ex * ay) / det;
        const u = (ux * ay - uy * ax) / det;
        if (u >= -1e-6 && u <= 1 + 1e-6 && s > 1e-6
            && (sBest < 0 || s < sBest)) sBest = s;
      }
      if (sBest <= 0) continue;
      // 4 mm gap: the hoop rides just under the glass (user: 15 mm
      // read as "set below the canopy" once the interior frame added
      // its own 9 mm inset on top)
      const tgt = sBest - 0.004;
      const u2 = Math.max(0, Math.min(1, (p[1] - ySeam) / 0.12));
      const bl = u2 * u2 * (3 - 2 * u2);           // smoothstep
      const nl = dl + (tgt - dl) * bl;
      V[vi] = [ux * nl, yC0 + uy * nl, p[2]];
    }
  }
  return m;
}

// ---------------------------------------------------------------------------
// THE UNIT (2026-08-19, user: "we need solid ground here")
// ---------------------------------------------------------------------------
// ONE definition of how cage numbers become world numbers:
//
//     metres = cage units x CAGE_UNIT x spec-level plane scale
//
// CAGE_UNIT is a CONSTANT — the unit the fiche is written in. It is 1.0:
// the template IS metric, measured against the crew (a 50th-percentile
// pilot's seated eye lands 0.97 m above the floor in it, and the cage's
// own length reads 6.6 m — both real light-aircraft numbers). The
// "planes are too big" reading is NOT a unit error: it is PROPORTION
// (the template's cabin is ~0.4 m taller than a light aeroplane's for
// its length), which the cage's own sliders fix — see HANDOVER G19d.
//
// Changing this constant re-scales every measurement the tools report
// without touching the fiche, so the fit gate (which works in template
// units, against the Blender reference) stays exact either way. Do not
// introduce a SECOND hidden factor anywhere: the per-build design
// scale is a spec parameter, and it is the only other multiplier.
const CAGE_UNIT = 1.0;                    // metres per cage unit

// ---- THE SHEET, HEADLESS (TAIL CHANTIER 2, P0) -----------------------------
// The page's own build sequence — cageSpec → buildCage2 → subdivide L →
// glass sill → cut → canopy → rims → interior → the explode undo — as ONE
// pure function, so a layer's deck (the fin's, the stab's), a bench and a
// node gate all hold the SAME mesh the page hands PAGE.post as `mesh`. The
// page calls this (_cage_ui.js build); the six benches that repeat the
// first two lines by hand may adopt it. Nothing else builds the displayed
// cage.
//   P     the full param set (cageDefaults ⊕ the page's defaults ⊕ the
//         build's values — the page's own P)
//   opts  { step: 'crease' | <n> (the page's #step), level: subsurf L (2) }
//   -> { spec, cage: the control cage, mesh: the displayed mesh (a door may
//        sit exploded), sheet: the mesh with every cutOff undone — the mesh
//        the layer contracts (decks, stance, the engine face) are taken on }
// ---- THE DOOR'S EDGES (G310, the fitment study P4) --------------------------
// A cabin door is a ZONE of faces (door / doorKey, marked at emit time) and
// nothing else: no hinge edge, no handle, no swing. This reads each door's
// OUTLINE off the built sheet — per door PER SIDE, the same grouping the
// composite liner uses — and names its four runs: the boundary is the edges
// owned once across the door's faces (glass included, so the pane border
// stays internal); a run is a connected chain of boundary edges that stand
// (|dy| >= |dz|: the pillar edges) or lie (the sill and the header); the
// FORWARD run is the standing chain with the highest mean z (+z is forward
// in the cage), the AFT the lowest; the top and bottom lying chains by y.
// Each run is A (its lower / forward end) to B, cage units, on the sheet's
// own vertices, with the door's mean outward normal and the recess it was
// cut back by, and `winLo` - the lowest point of the door's window, the
// sill a hinge on a standing edge stops at (G1105). The hinge layer hangs its piano runs on one edge, the
// fittings layer puts the handle on the other — and both read this, so a
// door that moves (a slant, a deeper cut, a bay added) moves its hardware.
// DRAWN DOORS (25 Dec): a drawn door's record, the same shape as a lattice door's, read off its SEAM - the knife's
// on-skin loop, ordered - each point given to the run it lies nearest in the door's own box (forward, aft, top, bottom),
// so the hinge layer hangs on its forward run and the handle sits on its aft one. `drawn` and `dd` (its id) tell the
// handle's search to stand on the door's own panel (faces tagged dd) and never on a pane drawn in it.
function cageDrawnDoorEdges(mesh) {
  const out = [];
  for (const l of (mesh.knifeLoops || [])) {
    if (l.door == null || !l.win || !l.pts || l.pts.length < 8) continue;
    const d = l.win, runs = { fwd: [], aft: [], top: [], bot: [] };
    l.pts.forEach(p => {
      const u = (p[2] - d.z) / (0.5 * d.w), v = (p[1] - d.y) / (0.5 * d.h);
      (Math.abs(u) >= Math.abs(v) ? (u > 0 ? runs.fwd : runs.aft) : (v > 0 ? runs.top : runs.bot)).push(p.slice());
    });
    if (Object.values(runs).some(r => r.length < 2)) continue;
    const run = (pts, byY) => { pts.sort((p, q) => byY ? p[1] - q[1] : q[2] - p[2]); return { A: pts[0].slice(), B: pts[pts.length - 1].slice(), pts }; };
    const fwd = run(runs.fwd, true), aft = run(runs.aft, true), top = run(runs.top, false), bot = run(runs.bot, false);
    const sgn = l.side > 0 ? 1 : -1;
    let n = [0, 0, 0];
    for (const m of (l.ns || [])) { n[0] += m[0]; n[1] += m[1]; n[2] += m[2]; }
    const L = Math.hypot(n[0], n[1], n[2]) || 1; n = [n[0] / L, n[1] / L, n[2] / L];
    if (n[0] * sgn < 0) n = [-n[0], -n[1], -n[2]];
    let winLo = Infinity;
    for (const f of mesh.F) if (f.dd === l.door && f.m === 'drawnPane')
      for (const vi of f.v) if (mesh.V[vi][0] * sgn > 0 && mesh.V[vi][1] < winLo) winLo = mesh.V[vi][1];
    out.push({ key: l.door + ':' + (sgn > 0 ? 'P' : 'M'), doorKey: l.door, dd: l.door, drawn: 1, sgn, fwd, aft, top, bot, n,
               cutOff: [0, 0, 0], winLo: isFinite(winLo) ? winLo : null,
               h: 0.5 * ((fwd.B[1] - fwd.A[1]) + (aft.B[1] - aft.A[1])),
               w: 0.5 * ((top.A[2] - top.B[2]) + (bot.A[2] - bot.B[2])) });
  }
  return out;
}
function cageDoorEdges(mesh) {
  const V = mesh.V, F = mesh.F;
  const skip = new Set(['joint', 'doorSeal', 'paneEdge']);
  const byDoor = new Map();
  F.forEach((f, i) => {
    // the shoulder's door segment (G325) carries the door's key so it
    // explodes with it, but it is trim INSIDE the door, not the door's
    // outline — the hinge was placed 109 mm inboard off it (GATE CLIP)
    if (!f.doorKey || f.v.length !== 4 || skip.has(f.m) || f.shoulder || f.doorPanel || f.dd != null) return;
    const k = f.doorKey + ':' + (V[f.v[0]][0] >= 0 ? 'P' : 'M');
    if (!byDoor.has(k)) byDoor.set(k, []);
    byDoor.get(k).push(i);
  });
  const out = [];
  for (const [k, fis] of byDoor) {
    const eCnt = new Map(), eVerts = new Map();
    for (const fi of fis)
      for (let e = 0; e < 4; e++) {
        const a = F[fi].v[e], b = F[fi].v[(e + 1) % 4];
        const key = cageEdgeKey(a, b);
        eCnt.set(key, (eCnt.get(key) || 0) + 1);
        eVerts.set(key, [a, b]);
      }
    const edges = [];
    for (const [key, n] of eCnt) if (n === 1) edges.push(eVerts.get(key));
    if (edges.length < 4) continue;
    // chains of like edges (standing / lying), connected by shared vertices
    const chains = [];
    const used = new Set();
    const standing = ([a, b]) => Math.abs(V[a][1] - V[b][1]) >= Math.abs(V[a][2] - V[b][2]);
    for (let i = 0; i < edges.length; i++) {
      if (used.has(i)) continue;
      const st = standing(edges[i]);
      const chain = [i]; used.add(i);
      const verts = new Set(edges[i]);
      let grew = true;
      while (grew) {
        grew = false;
        for (let j = 0; j < edges.length; j++) {
          if (used.has(j) || standing(edges[j]) !== st) continue;
          const [a, b] = edges[j];
          if (verts.has(a) || verts.has(b)) { chain.push(j); used.add(j); verts.add(a); verts.add(b); grew = true; }
        }
      }
      const vs = [...verts];
      let sy = 0, sz = 0;
      for (const v of vs) { sy += V[v][1]; sz += V[v][2]; }
      chains.push({ st, vs, my: sy / vs.length, mz: sz / vs.length, n: chain.length });
    }
    const stand = chains.filter(c => c.st), lie = chains.filter(c => !c.st);
    if (stand.length < 2 || lie.length < 2) continue;
    // a run is its ORDERED chain of vertices (a door's edge follows the
    // curved flank: the chord between its two ends passed 80 mm inside the
    // cabin), A its lower / forward end, B the other
    const runOf = (c, byY) => {
      const pts = c.vs.map(v => V[v].slice()).sort((p, q) => byY ? p[1] - q[1] : q[2] - p[2]);
      return { A: pts[0].slice(), B: pts[pts.length - 1].slice(), pts };
    };
    stand.sort((a, b) => b.mz - a.mz); lie.sort((a, b) => b.my - a.my);
    const fwd = runOf(stand[0], true), aft = runOf(stand[stand.length - 1], true);
    const top = runOf(lie[0], false), bot = runOf(lie[lie.length - 1], false);
    // the door's mean outward normal (its faces are wound outward), and the
    // recess it was cut back by
    let nx = 0, ny = 0, nz = 0, cut = null, winLo = Infinity;
    for (const fi of fis) {
      const f = F[fi], a = V[f.v[0]], b = V[f.v[1]], c = V[f.v[2]];
      // G1105: the door's WINDOW (its glass faces carry `win`, the zone
      // takes the window by design) - its lowest point is the sill the
      // hardware stops at
      if (f.win) for (const vi of f.v) if (V[vi][1] < winLo) winLo = V[vi][1];
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      nx += u[1] * w[2] - u[2] * w[1]; ny += u[2] * w[0] - u[0] * w[2]; nz += u[0] * w[1] - u[1] * w[0];
      if (!cut && f.cutOff) cut = f.cutOff.slice();
    }
    const L = Math.hypot(nx, ny, nz) || 1;
    const sgn = k.endsWith(':P') ? 1 : -1;
    let n = [nx / L, ny / L, nz / L];
    if (n[0] * sgn < 0) n = [-n[0], -n[1], -n[2]];
    out.push({ key: k, doorKey: k.split(':')[0], sgn, fwd, aft, top, bot, n,
               cutOff: cut || [0, 0, 0],
               winLo: isFinite(winLo) ? winLo : null,     // G1105: the window's sill, cage units (null: no glass)
               h: 0.5 * ((fwd.B[1] - fwd.A[1]) + (aft.B[1] - aft.A[1])),
               w: 0.5 * ((top.A[2] - top.B[2]) + (bot.A[2] - bot.B[2])) });
  }
  for (const r of cageDrawnDoorEdges(mesh)) out.push(r);   // DRAWN DOORS: their records after the lattice doors'
  return out;
}

// THE SHOULDER (G325): the sill trim, tools/_shoulder_gen.js. A post-pass
// like the interior — it reads the displayed mesh (the transition it follows
// is traced off the faces, keyed by as-built position) and returns the mesh
// with its parts appended, or the mesh untouched when off or the module is
// not loaded (a headless caller without it still builds).
function cageShoulder(m, S) {
  const SH = S.shoulder, DP = S.doorPanel;
  const SG = (typeof SHOULDER_GEN !== 'undefined') ? SHOULDER_GEN
    : (typeof require === 'function' ? require('./_shoulder_gen.js') : null);
  if (!SG) return m;
  // THE DOOR INNER PANEL (G3xx) rides the shoulder's leg (its top edge), so
  // it is built after the shoulder — and without one when the shoulder is off
  const withPanel = mm => (DP && DP.on && SG.panelBuild)
    ? SG.panelBuild(mm, S, { T: DP.T, gap: DP.gap, margin: DP.margin, pocket: DP.pocket }) : mm;
  if (!SH || !SH.on) return withPanel(m);
  const o = { W: SH.W, H: SH.H, t: SH.t, run: SH.run, lip: SH.lip || 0 };
  // G344: the throttle's lever, decided here and recorded on the mesh for
  // the crew layer to draw; 'slot' cuts the leg, 'face' only seats a plate
  let lever = null;
  if (SH.throttle && SG.shoulderLever) try {
    const R = cageResolve(S), rn = SH.throttle.ring || 'pilCabB';
    const cabB = R.rings.find(r => r.name === rn) || R.rings.find(r => r.name === 'pilCabB');
    const zT = (cabB ? cabB.lv.waist.z : 0) + SH.throttle.dz;
    lever = SG.shoulderLever(m, S, o, { cageResolve }, Object.assign({ z: zT }, SH.throttle));
    if (lever && lever.mode === 'slot') o.lever = lever;
  } catch (e) { lever = null; }
  const out = SG.shoulderBuild(m, S, o, { cageResolve });
  if (out.shoulder) out.shoulder.lever = lever;
  return withPanel(out);
}

// THE EYE'S THIRD LEVEL (G3713, COWL-RES; the user, 26 Oct: "the plane is built from the low poly cage, with 2
// levels of subdivision ... a lot of operations work further on that base subdivided mesh ... Don't try to subdivide
// the finished model ... It's in the construction of the plane, we need 3 levels rather than 2"). The polygonality
// they marked from the C172's seat is the windscreen base against the deck: the panes are faces of the subdivided
// sheet, so that edge is the level-2 polygon, and nothing after the sill / cut / knife / canopy can round it.
//
// So the EYE SHEET is a second cageSheet with one more Catmull-Clark step between the two global levels and
// everything that works on them (cageSheet's opts.eye). The MEASURED sheet - the fit, the join, the aero, the
// certificates - is the level-2 one, built exactly as before: the eye sheet is only ever drawn.
//
// cageSubdivideRegion(m, inReg): one more level on the faces inReg picks. The region is cut out as its own mesh and
// handed to cageSubdivide itself (the creases, the field, the tags, the seam lists - one subdivision rule, not a
// second copy), with every edge it shares with the rest held as a crease for that step: its point is the exact
// midpoint and its two ends follow the crease curve, so the faces outside - still level 2 - take the midpoint into
// their outline and the moved ends as they are, and nothing cracks. Region faces come out as quads, the ring round
// it as n-gons (meshFrom fans them).
function cageSubdivideRegion(m, inReg) {
  const V = m.V, F = m.F, E = m.E || new Map(), nV = V.length;
  const reg = new Uint8Array(F.length);
  let nReg = 0;
  for (let fi = 0; fi < F.length; fi++) if (inReg(F[fi], fi)) { reg[fi] = 1; nReg++; }
  if (!nReg) return m;
  if (nReg === F.length) return cageSubdivide(m);
  // every edge: how many region faces and how many outside faces use it
  const EK = new Map();
  for (let fi = 0; fi < F.length; fi++) {
    const v = F[fi].v, q = v.length;
    for (let k = 0; k < q; k++) {
      const key = cageEdgeKey(v[k], v[(k + 1) % q]);
      let c = EK.get(key);
      if (!c) { c = [0, 0]; EK.set(key, c); }
      c[reg[fi] ? 0 : 1]++;
    }
  }
  // the region as its own mesh
  const sIdx = new Int32Array(nV).fill(-1), back = [], sV = [];
  const sF = [];
  for (let fi = 0; fi < F.length; fi++) {
    if (!reg[fi]) continue;
    const f = F[fi];
    for (const i of f.v) if (sIdx[i] < 0) { sIdx[i] = back.length; back.push(i); sV.push(V[i]); }
    sF.push(Object.assign({}, f, { v: f.v.map(i => sIdx[i]) }));
  }
  const sE = new Map();
  for (const [key, c] of EK) {
    if (!c[0]) continue;
    let w = E.get(key) || 0;
    if (c[1]) w = Math.max(w, 1);                        // the region's border: a crease for this step
    if (w > 0) { const [a, b] = key.split('_').map(Number); sE.set(cageEdgeKey(sIdx[a], sIdx[b]), w); }
  }
  const sub = { V: sV, F: sF, E: sE };
  if (m.A) sub.A = back.map(i => m.A[i] || null);
  if (m.VW) {
    const vw = new Map();
    for (const [i, w] of m.VW) if (sIdx[i] >= 0) vw.set(sIdx[i], w);
    if (vw.size) sub.VW = vw;
  }
  const LISTS = ['dashRim', 'seamS', 'seamA', 'dashRimA', 'seamSA'].concat(m.seamKeys || []);
  if (m.seamKeys) sub.seamKeys = m.seamKeys;
  for (const key of LISTS) if (m[key]) {
    sub[key] = [];
    for (const [a, b] of m[key]) {
      const c = EK.get(cageEdgeKey(a, b));
      if (c && c[0] && sIdx[a] >= 0 && sIdx[b] >= 0) sub[key].push([sIdx[a], sIdx[b]]);
    }
  }
  const S = cageSubdivide(sub);
  // back into the sheet: the region's own vertices move in place (they are level 3 now), the new ones append
  const NV = V.slice(), NA = m.A ? m.A.slice() : null;
  if (NA) while (NA.length < nV) NA.push(null);
  const map = new Int32Array(S.V.length);
  for (let j = 0; j < S.V.length; j++) {
    if (j < back.length) { map[j] = back[j]; NV[back[j]] = S.V[j]; if (NA && S.A) NA[back[j]] = S.A[j]; }
    else { map[j] = NV.length; NV.push(S.V[j]); if (NA) NA.push(S.A ? S.A[j] : null); }
  }
  // the border's midpoints, read off cageSubdivide's children (corner k of a face: [cur, ep(cur, next), fp, ...])
  const bep = new Map();
  let off = 0;
  for (const f of sF) {
    const q = f.v.length;
    for (let k = 0; k < q; k++) {
      const key = cageEdgeKey(back[f.v[k]], back[f.v[(k + 1) % q]]);
      const c = EK.get(key);
      if (c && c[1]) bep.set(key, map[S.F[off + k].v[1]]);
    }
    off += q;
  }
  const NF = [];
  for (let fi = 0; fi < F.length; fi++) {
    if (reg[fi]) continue;
    const f = F[fi], v = f.v, q = v.length, out = [];
    let hit = false;
    for (let k = 0; k < q; k++) {
      out.push(v[k]);
      const ep = bep.get(cageEdgeKey(v[k], v[(k + 1) % q]));
      if (ep != null) { out.push(ep); hit = true; }
    }
    NF.push(hit ? Object.assign({}, f, { v: out }) : f);
  }
  for (const f of S.F) NF.push(Object.assign({}, f, { v: f.v.map(j => map[j]) }));
  const NE = new Map();
  for (const [key, w] of E) { const c = EK.get(key); if (!c || !c[0]) NE.set(key, w); }
  for (const [key, w] of S.E) { const [a, b] = key.split('_').map(Number); NE.set(cageEdgeKey(map[a], map[b]), w); }
  const out = { V: NV, F: NF, E: NE };
  if (NA) out.A = NA;
  if (m.VW || S.VW) {
    const vw = new Map();
    if (m.VW) for (const [i, w] of m.VW) if (sIdx[i] < 0) vw.set(i, w);
    if (S.VW) for (const [j, w] of S.VW) vw.set(map[j], w);
    if (vw.size) out.VW = vw;
  }
  if (m.seamKeys) out.seamKeys = m.seamKeys;
  for (const key of LISTS) if (m[key]) {
    out[key] = [];
    for (const [a, b] of m[key]) { const c = EK.get(cageEdgeKey(a, b)); if (c && !c[0]) out[key].push([a, b]); }
    for (const [a, b] of (S[key] || [])) out[key].push([map[a], map[b]]);
  }
  return out;
}

// cageEyeLevel(m, spec, eye): THE VARIANTS (the user, 26 Oct: "We can try only with the cowl smoothed, but I think we
// should also do the nose section of the fuselage, then we probably need to do the whole fuselage, but we may also
// cut what is behind the aft bulkhead ... Try all ... and benchmark"). eye.variant:
//   1  the cowl only (the cowl's own detail 2 - _cage_cowl.js; the fuselage stays level 2: nothing here)
//   2  + the fuselage's nose section: every face forward of the windscreen's aft edge (the deck, the windscreen, the
//      A-pillars' foot, the front frame) - the ring band whole, top and bottom
//   3  the whole fuselage at level 3
//   4  the whole fuselage at level 3 but aft of the cabin's aft bulkhead (the pax zone's aft ring, pilPaxA; the cabin's
//      without a pax bay): the taper, the boom and the tail stay level 2 - never seen from the seat
// m is the level-2 sheet straight out of the global subdivision (cageSheet calls this before cageRefitArc).
function cageEyeLevel(m, spec, eye) {
  const v = eye && +eye.variant || 0;
  if (v === 3) return cageSubdivide(m);
  if (v !== 2 && v !== 4) return m;
  const zones = cageBodyZones(spec);
  const zOf = k => { const z = zones.find(x => x.key === k); return z && isFinite(z.z0) ? z.z0 : null; };
  let zCut = null;
  if (v === 2) {
    zCut = zOf('nose');
    if (zCut == null) return m;
    let zWs = Infinity;                                  // the windscreen's aft edge
    for (const f of m.F) {
      if (f.m !== 'windshield') continue;
      for (const i of f.v) if (m.V[i][2] < zWs) zWs = m.V[i][2];
    }
    if (isFinite(zWs)) zCut = Math.min(zCut, zWs);
  } else {
    zCut = zOf('pax');
    if (zCut == null) zCut = zOf('cabin');
    if (zCut == null) return cageSubdivide(m);
  }
  const cz = f => { let s = 0; for (const i of f.v) s += m.V[i][2]; return s / f.v.length; };
  return cageSubdivideRegion(m, f => cz(f) >= zCut - 1e-6);
}

// cageEyeFacia(eye, m2): THE FACIA STAYS WHERE THE INSTRUMENTS ARE (G3714). The instruments stand on the level-2
// sheet's facia (the panel layer reads `s`), and the third level relaxes the facia's bow: the Cub's plate came 8 mm
// toward the pilot and covered every dial face (the 01:55 stills: bezels, no faces, no plate). Each eye-sheet facia
// vertex is moved back along the plate's normal by the median gap to the level-2 facia (the plate slid; see below);
// the dash faces round it share the rim vertices and follow by those few mm. In place; returns the shift in cage
// units. Both sheets final, the same build.
function cageEyeFacia(eye, m2) {
  const n = [0, 0, 0], tri = [];
  for (const f of m2.F) {
    if (f.m !== 'dashFace') continue;
    const q = f.v.length;
    for (let i = 0; i < q; i++) {
      const a = m2.V[f.v[i]], b = m2.V[f.v[(i + 1) % q]];
      n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]);
    }
    for (let i = 1; i + 1 < q; i++) tri.push([m2.V[f.v[0]], m2.V[f.v[i]], m2.V[f.v[i + 1]]]);
  }
  const ln = Math.hypot(n[0], n[1], n[2]);
  if (!tri.length || !(ln > 0)) return 0;
  n[0] /= ln; n[1] /= ln; n[2] /= ln;
  // the plate's own frame: e1 lateral (x off the normal), e2 = n x e1, h along n
  const dx = n[0], e1 = [1 - dx * n[0], -dx * n[1], -dx * n[2]], l1 = Math.hypot(e1[0], e1[1], e1[2]) || 1;
  e1[0] /= l1; e1[1] /= l1; e1[2] /= l1;
  const e2 = [n[1] * e1[2] - n[2] * e1[1], n[2] * e1[0] - n[0] * e1[2], n[0] * e1[1] - n[1] * e1[0]];
  const uvh = p => [p[0] * e1[0] + p[1] * e1[1] + p[2] * e1[2], p[0] * e2[0] + p[1] * e2[1] + p[2] * e2[2],
    p[0] * n[0] + p[1] * n[1] + p[2] * n[2]];
  const T = tri.map(t => t.map(uvh));
  // the level-2 facia's height under (u, v): null outside its outline (the bowed foot of the plate sits outside it
  // once the third level has moved the plate, and a clamped height there is a wrong one)
  const heightAt = (u, v) => {
    for (const [A, B, C] of T) {
      const d = (B[1] - C[1]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[1] - C[1]);
      if (Math.abs(d) < 1e-14) continue;
      const w0 = ((B[1] - C[1]) * (u - C[0]) + (C[0] - B[0]) * (v - C[1])) / d;
      const w1 = ((C[1] - A[1]) * (u - C[0]) + (A[0] - C[0]) * (v - C[1])) / d;
      const w2 = 1 - w0 - w1;
      if (w0 >= -1e-9 && w1 >= -1e-9 && w2 >= -1e-9) return w0 * A[2] + w1 * B[2] + w2 * C[2];
    }
    return null;
  };
  // THE PLATE SLID, IT DID NOT BEND (the probe, 27 Oct: the Cub's inner vertices all 8.7 mm, the Cessna's 3.8, the
  // Jodel's 0): ONE shift along the normal, the median of the vertices over the level-2 plate, for every facia
  // vertex - the plate keeps its own (level-3) shape and stands where the instruments were placed.
  const ids = [];
  for (const f of eye.F) if (f.m === 'dashFace') for (const i of f.v) ids.push(i);
  const uniq = [...new Set(ids)], dh = [];
  for (const i of uniq) {
    const c = uvh(eye.V[i]), h = heightAt(c[0], c[1]);
    if (h != null) dh.push(h - c[2]);
  }
  if (!dh.length) return 0;
  dh.sort((a, b) => a - b);
  const k = dh[dh.length >> 1];
  for (const i of uniq) { const p = eye.V[i]; p[0] += k * n[0]; p[1] += k * n[1]; p[2] += k * n[2]; }
  return Math.abs(k);
}

// THE FIELD RE-MEASURED ON THE SMOOTH SKIN (G476, playtest item 149, the
// user's Screenshot 2026-09-19 162154: "mapping issue on the centre section,
// back and belly - stretched rivets"). sC is the arc round the CONTROL ring's
// polyline (arcOf), carried through the subdivision as an attribute. The
// smooth skin is inside its control polygon, so round the crown and the keel
// - where the control polyline turns hardest - the real arc between two
// vertices is shorter than the field they span: measured, a tenth of the
// centreline edges at 0.6 field-metre per metre, and the rivet rows the
// shader lays at a metric pitch in sC came out spread apart there. This
// walks every subdivided ring (the vertices sharing a station, each flank
// its own walk from the waist datum) and re-integrates sC from the REAL
// distances, keeping the direction and the datum - and adding nothing
// where the field did not advance (the nose rings' crown traverse belongs
// to sL by the split in arcOf, and stays there).
function cageRefitArc(s) {
  if (!s || !s.A || !s.V) return s;
  const V = s.V, A = s.A, n = V.length;
  const rows = new Map();
  for (let i = 0; i < n; i++) {
    const a = A[i];
    if (!a || (a[0] === 0 && a[1] === 0 && a[2] === 0 && a[3] === 0)) continue;
    const x = V[i][0];
    const st = Math.round(a[2] * 1000);
    for (const side of (Math.abs(x) < 1e-6 ? [1, -1] : [x > 0 ? 1 : -1])) {
      const k = st + ':' + side;
      if (!rows.has(k)) rows.set(k, []);
      rows.get(k).push(i);
    }
  }
  const A2 = A.map(a => a ? a.slice() : a);
  for (const ids of rows.values()) {
    if (ids.length < 3) continue;
    ids.sort((i, j) => A[i][1] - A[j][1]);
    // the datum: the vertex nearest sC 0 (the waist rail) keeps its value
    let d0 = 0;
    for (let k = 1; k < ids.length; k++) if (Math.abs(A[ids[k]][1]) < Math.abs(A[ids[d0]][1])) d0 = k;
    const base = A[ids[d0]][1];
    const dist = (i, j) => Math.hypot(V[i][0] - V[j][0], V[i][1] - V[j][1], V[i][2] - V[j][2]);
    // consecutive-in-sC vertices are neighbours on a plain ring; where the
    // order jumps (a windscreen chain, a pane strip, the tail post's twin
    // columns sharing a station) the 3D gap is several edges long, and there
    // the field's own difference is kept - the walk re-measures edges, it
    // does not re-draw the ring
    const gaps = []; for (let k = 1; k < ids.length; k++) gaps.push(dist(ids[k], ids[k - 1]));
    const med = gaps.slice().sort((a, b) => a - b)[gaps.length >> 1] || 0;
    const step = (k, j) => { const df = A[ids[k]][1] - A[ids[j]][1]; const d = dist(ids[k], ids[j]);
      return df <= 1e-9 ? 0 : (med > 0 && d > 3 * med) ? df : d; };
    let acc = base;
    A2[ids[d0]][1] = base;
    for (let k = d0 + 1; k < ids.length; k++) { acc += step(k, k - 1); A2[ids[k]][1] = acc; }
    acc = base;
    for (let k = d0 - 1; k >= 0; k--) { acc -= step(k + 1, k); A2[ids[k]][1] = acc; }
  }
  return Object.assign({}, s, { A: A2 });
}

// G1452 (RELEASE-FAST): THE SHEET'S STAGES KEPT WHILE THEIR INPUTS ARE. cageSheet is a chain of passes over one mesh,
// each a function of the mesh it is handed and the spec keys it reads (no pass reads P, a clock or a random number;
// the one global, CAGE_MEMBERS, is the interior's output and is kept with it). A detail row moves one pass's keys - a
// rim's the rims', the dash's the interior's, a shoulder's or a door panel's the shoulder's - and every pass before it
// rebuilt the same mesh. With opts.passKeep (the editor's build: _cage_ui sheetKept) the sequence runs as four
// stages - the cage through the canopy, the rims, the interior, the shoulder - each keyed by its input (the previous
// stage's kept object) and the JSON of the spec keys it read on its last run (recorded through a view of the spec);
// a stage whose key holds hands back its last output. The rims and the interior append to and replace entries in the
// mesh they are handed (measured: no vertex, field entry, crease or face object of their input is written), so each
// is handed a shallow copy (its arrays sliced) and the kept output stays as built. An exploded cut, a numeric step or
// passKeep off: the plain sequence below. The editor's long way (CAGE_UI.sheetKeep = false) runs without it.
const SHEET_STAGE = { A: null, R: null, I: null, S: null };
const sheetSpecView = spec => {
  const reads = new Set();
  const px = new Proxy(spec, {
    get(t, k) { if (typeof k === 'string') reads.add(k); return t[k]; },
    has(t, k) { if (typeof k === 'string') reads.add(k); return k in t; },
    ownKeys(t) { reads.add('*'); return Reflect.ownKeys(t); },
    getOwnPropertyDescriptor(t, k) { if (typeof k === 'string') reads.add(k); return Reflect.getOwnPropertyDescriptor(t, k); },
  });
  return { px, reads };
};
const sheetJSON = x => JSON.stringify(x, (k, v) => (typeof v === 'number' && !isFinite(v)) ? 'num:' + v : v === undefined ? '(u)' : v);
function sheetStage(slot, spec, memo, input, salt, run) {
  const val = k => k === '*' ? (memo['*'] || (memo['*'] = sheetJSON(spec))) : (k in memo ? memo[k] : (memo[k] = sheetJSON(spec[k])));
  const e = SHEET_STAGE[slot];
  if (e && e.input === input && e.salt === salt) {
    let same = true;
    for (const [k, v] of e.reads) if (val(k) !== v) { same = false; break; }
    if (same) { if (e.memb !== undefined && typeof window !== 'undefined') window.CAGE_MEMBERS = e.memb; return e.out; }
  }
  const V = sheetSpecView(spec);
  const out = run(V.px);
  const reads = new Map();
  for (const k of V.reads) reads.set(k, val(k));
  SHEET_STAGE[slot] = { input, salt, reads, out, memb: slot === 'I' && typeof window !== 'undefined' ? window.CAGE_MEMBERS : undefined };
  return out;
}
const sheetShallow = m => { const o = Object.assign({}, m); for (const k of ['V', 'F', 'A', 'N']) if (Array.isArray(m[k])) o[k] = m[k].slice(); return o; };
// CAR-4: the rear window's cut - the knife's own frame (the wells' way, RETRACT G4): n0 straight aft, the outline in
// the plane of the rearmost skin under it (x lateral, y up); runs after the side windows on the welded surface
function cageRearCut(s, S, KG) {
  const L = S && S.rearWin;
  if (!L || !KG || !KG.knifeCut) return s;
  for (const w of [].concat(L)) {
    const cx = w.x || 0;
    let zb = Infinity;
    for (const p of s.V) if (Math.abs(p[0] - cx) < 0.5 * w.w && Math.abs(p[1] - w.y) < 0.5 * w.h) zb = Math.min(zb, p[2]);
    if (!isFinite(zb)) continue;
    if (!s.N) s.N = KG.knifeNormals(s);
    s = KG.knifeCut(s, w, { side: 1, depth: w.depth, paneMat: 'drawnPane', wallMat: 'reveal',
                            frame: { n0: [0, 0, -1], c0: [cx, w.y, zb], t1: [-1, 0, 0], t2: [0, 1, 0] },
                            only: (f, V) => f.v.every(i => V[i][2] < zb + 0.06) });
  }
  return s;
}
// CAR-4 (the user, 12 Nov: "build the ability of printing the bas-relief on the visible backside"): S.extRelief - the
// aft bulkhead's three reliefs (bulkWall's pressed beads, rolled upholstery, framed panel) on the OUTSIDE of the rear
// wall: raised beads proud of it toward the back, clipped to the wall's outline (its aft-facing faces' hull, inset) and
// stepping round the rear windows (S.rearWin). Faces join the sheet tagged with the rear wall's own material, so they
// take its paint. Cage units (metres / planeScale).
function cageRearRelief(m, S) {
  const R = S && S.extRelief;
  if (!R || !m || !m.V || !m.F) return m;
  const { V, F } = m, ps = R.ps || 1, hR = R.h / ps;
  let zb = Infinity;
  for (const p of V) zb = Math.min(zb, p[2]);
  // the rear wall: the faces flat at the back, facing aft
  const pts = [], mats = {};
  const NOTSKIN = new Set(['joint', 'reveal', 'drawnPane', 'paneEdge', 'doorSeal', 'fireSeal', 'shoulder', 'rim']);
  const nzOf = f => { let nx = 0, ny = 0, nz = 0; for (let k = 0; k < f.v.length; k++) { const a = V[f.v[k]], b = V[f.v[(k + 1) % f.v.length]];
    nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]); } return nz / (Math.hypot(nx, ny, nz) || 1); };
  const cand = F.filter(f => f.v && f.v.length >= 3 && !f.knife && !NOTSKIN.has(f.m) && f.v.every(i => V[i][2] < zb + 0.01));
  // the outward skin: of the two orientations at the back (the skin facing aft, a liner facing the cabin), the one
  // whose faces point away from the body's middle
  const nzs = cand.map(nzOf), aft = cand.filter((f, i) => nzs[i] < -0.5), fwd = cand.filter((f, i) => nzs[i] > 0.5);
  const skin = aft.length >= fwd.length ? aft : fwd;
  for (const f of skin) { mats[f.m] = (mats[f.m] || 0) + 1; for (const i of f.v) pts.push([V[i][0], V[i][1]]); }
  if (pts.length < 6) return m;
  const mat = Object.keys(mats).sort((a, b) => mats[b] - mats[a])[0];
  // its hull (monotone chain), inset about the centroid
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const p of pts) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  const hull = lo.slice(0, -1).concat(up.slice(0, -1));
  const cx0 = hull.reduce((s, p) => s + p[0], 0) / hull.length, cy0 = hull.reduce((s, p) => s + p[1], 0) / hull.length;
  const ins = k => hull.map(p => [cx0 + (p[0] - cx0) * k, cy0 + (p[1] - cy0) * k]);
  const poly = ins(0.9);
  const crossAt = (axis, v) => { const h = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], c = poly[(i + 1) % poly.length];
    if ((a[axis] - v) * (c[axis] - v) <= 0 && a[axis] !== c[axis]) h.push(a[1 - axis] + (c[1 - axis] - a[1 - axis]) * (v - a[axis]) / (c[axis] - a[axis])); }
    return h.length >= 2 ? [Math.min(...h), Math.max(...h)] : null; };
  const Mg = 0.035 / ps, wins = [].concat(S.rearWin || []).map(w => [(w.x || 0) - w.w / 2 - Mg, (w.x || 0) + w.w / 2 + Mg, w.y - w.h / 2 - Mg, w.y + w.h / 2 + Mg]);
  // a span along one axis (at a cross position) less the windows' intervals; vertical = the span runs in y at a fixed x
  const cut = (lo0, hi0, at, vertical) => { let segs = [[lo0, hi0]];
    for (const r of wins) { const [a0, a1, b0, b1] = vertical ? r : [r[2], r[3], r[0], r[1]];
      if (at < a0 || at > a1) continue; const nx = [];
      for (const [s0, s1] of segs) { if (s1 <= b0 || s0 >= b1) nx.push([s0, s1]); else { if (s0 < b0) nx.push([s0, b0]); if (s1 > b1) nx.push([b1, s1]); } }
      segs = nx; }
    return segs.filter(([s0, s1]) => s1 - s0 > 0.08 / ps); };
  const OFF = [-1, -0.55, 0, 0.55, 1], HT = [0, 0.72, 1, 0.72, 0], zW = zb - 0.0015 / ps;
  const add = [];
  const bead = (path, w, closed) => {
    let st = [];
    if (closed) st = path.map(p => ({ p, f: 1 }));
    else { const a = path[0], c = path[1], L = Math.hypot(c[0] - a[0], c[1] - a[1]), tp = Math.min(w * 1.4, L / 3);
      for (const [sd, f] of [[0, 0], [tp * 0.5, 0.7], [tp, 1], [L - tp, 1], [L - tp * 0.5, 0.7], [L, 0]])
        st.push({ p: [a[0] + (c[0] - a[0]) * sd / L, a[1] + (c[1] - a[1]) * sd / L], f }); }
    const n = st.length, rows = st.map((q, i) => {
      const pv = st[closed ? (i + n - 1) % n : Math.max(0, i - 1)].p, nx = st[closed ? (i + 1) % n : Math.min(n - 1, i + 1)].p;
      const tx = nx[0] - pv[0], ty = nx[1] - pv[1], l = Math.hypot(tx, ty) || 1, ux = ty / l, uy = -tx / l, wf = q.f > 0 ? 1 : 0.5;
      return OFF.map((o, k) => V.push([q.p[0] + ux * o * w * wf, q.p[1] + uy * o * w * wf, zW - HT[k] * hR * q.f]) - 1); });
    for (let i = 0; i < n - (closed ? 0 : 1); i++) { const ra = rows[i], rb = rows[(i + 1) % n];
      for (let k = 0; k < OFF.length - 1; k++) add.push({ v: [ra[k], rb[k], rb[k + 1], ra[k + 1]], m: mat, extRelief: 1 }); }
  };
  const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]);
  const xL = Math.min(...xs), xR = Math.max(...xs), yB = Math.min(...ys), yT = Math.max(...ys);
  if (R.kind === 1) {                       // pressed beads: vertical swages
    const nB = Math.max(3, Math.round((xR - xL) / (0.11 / ps)));
    for (let i = 1; i < nB; i++) { const x = xL + (xR - xL) * i / nB, v = crossAt(0, x); if (!v) continue;
      for (const [a, b] of cut(v[0] + 0.03 / ps, v[1] - 0.03 / ps, x, true)) bead([[x, a], [x, b]], 0.017 / ps); }
  } else if (R.kind === 2) {                // rolled: horizontal rolls, touching
    const w = 0.034 / ps, nR = Math.floor((yT - yB) / (2 * w));
    for (let j = 0; j < nR; j++) { const y = yB + w + 2 * w * j, a = crossAt(1, y - w), b = crossAt(1, y + w); if (!a || !b) continue;
      for (const [l, r] of cut(Math.max(a[0], b[0]) + 0.02 / ps, Math.min(a[1], b[1]) - 0.02 / ps, y, false)) bead([[l, y], [r, y]], w); }
  } else if (R.kind === 4) {                // REAR DOORS (CAR-3, the user: "the top square ... a separation in the middle ...
    // the existing hinges"): a square-cornered frame up into the roof's rounding, the split down the middle (no window
    // mouldings - "the thing just circling the windows can go"); the doors' rectangle is published on the sheet (m.rearDoors, cage units) for the gear layer's hinges
    const wMax = Math.max(...[0.3, 0.5, 0.7].map(t => { const c = crossAt(1, yB + (yT - yB) * t); return c ? c[1] - c[0] : 0; }));
    // (the user: "it stops like mid-window, so that one has to go full up"): the frame runs up into the roof's rounding,
    // to where the wall is still 88 % of its width, and is as wide as the wall is THERE - square corners, inside the wall
    let yTop = yT; for (let y = yT; y > yB; y -= 0.005 / ps) { const c = crossAt(1, y); if (c && c[1] - c[0] >= 0.88 * wMax) { yTop = y; break; } }
    let yBot = yB; for (let y = yB; y < yT; y += 0.005 / ps) { const c = crossAt(1, y); if (c && c[1] - c[0] >= 0.88 * wMax) { yBot = y; break; } }
    const ct = crossAt(1, yTop), cb = crossAt(1, yBot);
    // the user's nudges (extDoorTop up, extDoorOut outward each side, metres; absent 0)
    const dUp = (R.doorTop || 0) / ps, dOut = (R.doorOut || 0) / ps;
    const x0 = Math.max(ct[0], cb[0]) + 0.01 / ps - dOut, x1 = Math.min(ct[1], cb[1]) - 0.01 / ps + dOut, y0 = yBot + 0.01 / ps, y1 = yTop - 0.01 / ps + dUp;
    const rect = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], loop = [];
    for (let i = 0; i < 4; i++) { const a = rect[i], c = rect[(i + 1) % 4]; for (let k = 0; k < 16; k++) loop.push([a[0] + (c[0] - a[0]) * k / 16, a[1] + (c[1] - a[1]) * k / 16]); }
    bead(loop, 0.012 / ps, true);
    const xm = 0.5 * (x0 + x1);
    bead([[xm, y0 + 0.004 / ps], [xm, y1 - 0.004 / ps]], 0.009 / ps);
    m.rearDoors = { x0, x1, xm, y0, y1, z: zb };
  } else {                                  // framed: a moulding round the wall and round each window
    bead(ins(0.86), 0.014 / ps, true);
    for (const r of wins) { const q = 0.02 / ps, rr = [[r[0] - q, r[2] - q], [r[1] + q, r[2] - q], [r[1] + q, r[3] + q], [r[0] - q, r[3] + q]], loop = [];
      for (let i = 0; i < 4; i++) { const a = rr[i], c = rr[(i + 1) % 4]; for (let k = 0; k < 8; k++) loop.push([a[0] + (c[0] - a[0]) * k / 8, a[1] + (c[1] - a[1]) * k / 8]); }
      bead(loop, 0.012 / ps, true); }
  }
  if (add.length) m.F = F.concat(add);
  return m;
}
// one drawn window cut on one flank: from the side (as always), or - WIN-TOP (16 Nov) - laid in plan and cut straight
// down (the knife's frame: n0 up, t1 along the body, t2 across; the faces under the cabin's waist are not the roof's)
function cageKnifeWin(KG, s, w, side) {
  if (w.proj !== 'top') return KG.knifeCut(s, w, { side, depth: w.depth, paneMat: 'drawnPane', wallMat: 'reveal' });
  // the row's "top" is OUTBOARD on both flanks: the port pane is the starboard one mirrored across the centreline
  // (v -> -v, re-wound counter-clockwise), so a pane rounded on its outer side stays rounded outboard on both
  let outline = KG.knifeOutline(Object.assign({}, w, { z: 0, y: 0 }));
  if (side < 0) outline = outline.map(p => [p[0], -p[1]]).reverse();
  return KG.knifeCut(s, w, { side, depth: w.depth, paneMat: 'drawnPane', wallMat: 'reveal', outline, yMin: 0,
                             frame: { n0: [0, 1, 0], c0: [side * w.y, 0, w.z], t1: [0, 0, 1], t2: [1, 0, 0] } });
}
function cageSheetKept(spec, step, L) {
  const memo = {};
  const KG = (typeof KNIFE_GEN !== 'undefined') ? KNIFE_GEN
    : (typeof require === 'function' ? require('./_knife_gen.js') : null);
  const A = sheetStage('A', spec, memo, null, step + '|' + L + '|' + !!KG, S => {
    const m = buildCage2(S, step);
    let s = m;
    for (let i = 0; i < L; i++) s = cageSubdivide(s);
    if (L > 0) s = cageRefitArc(s);
    cageAftOutward(s, S);                      // PETREL-SKIN 13 Nov: the afterbody looks out (see cageAftOutward); (23 Nov)
                                               // with the spec, as cageSheet's: the editor's kept path turned no transom
    const drawn = KG && S.windows && S.windows.length;
    // THE PILOT'S GLASS AS A PANEL (12 Nov, FIT-PROCEDURE; the user: "make it a full panel where the window part is
    // actually just a panel and we cut through"): S.glaze.pilotPanel turns the cockpit's glazed band into skin, as
    // drawn windows already turn the passengers' - so a drawn window can be cut through it, the door keeping its marks
    // (doors own their windows). Absent: the band glass, as always.
    const pilotPanel = !!(S.glaze && S.glaze.pilotPanel);
    if (drawn || pilotPanel)
      s = Object.assign({}, s, { F: s.F.map(f => {
        if (!(drawn && f.m === 'pasengerWindow') && !(pilotPanel && f.m === 'pilotWindow')) return f;
        const g = Object.assign({}, f, { m: 'body' }); delete g.win; return g;
      }) });
    s = cageDoorLatticeOff(s, S);
    s = cageGlassSill(s, S);
    s = cageCut(s, S);
    if (KG && S.drawnDoors) s = cageDoorCuts(KG, s, S);   // the doors first: a window inside one is cut into its panel
    if (drawn) {
      s.N = KG.knifeNormals(s);
      for (const w of S.windows) {
        if (w.refused) continue;
        for (const side of [1, -1]) s = cageKnifeWin(KG, s, w, side);
      }
    }
    if (KG && S.rearWin) s = cageRearCut(s, S, KG);
    s = cageCanopy(s, S);
    s = cageOpenings(s, S);                       // G3511
    return { m, s };
  });
  const R = sheetStage('R', spec, memo, A, '', S => cageRims(sheetShallow(A.s), S));
  const I = sheetStage('I', spec, memo, R, '', S => cageRearRelief(cageInterior(sheetShallow(R), S), S));
  const s = sheetStage('S', spec, memo, I, '', S => cageShoulder(I, S));
  return { spec, cage: A.m, mesh: s, sheet: s };
}

function cageSheet(P, opts) {
  const step = (opts && opts.step != null) ? opts.step : 'crease';
  const L = (opts && opts.level != null) ? +opts.level : 2;
  const spec = cageSpec({ ...P });
  const eye = opts && opts.eye && +opts.eye.variant >= 2 ? opts.eye : null;   // G3713: the eye sheet (never measured)
  if (opts && opts.passKeep && !eye && step === 'crease' && !((P.explodeD || 0) > 0) && !(spec.cut && spec.cut.explode > 0))
    return cageSheetKept(spec, step, L);
  const m = buildCage2(spec, step);
  let s = m;
  for (let i = 0; i < L; i++) s = cageSubdivide(s);
  if (eye && L > 0) s = cageEyeLevel(s, spec, eye);
  if (L > 0) s = cageRefitArc(s);
  cageAftOutward(s, spec);                     // PETREL-SKIN 13 Nov: the afterbody looks out (see cageAftOutward)
  // DRAWN WINDOWS (G245): with any drawn, the pax glass BAND is skin again —
  // before the sill and the cut see it, so neither extends nor separates a
  // window that no longer exists. The knife itself runs after cageCut: a
  // window drawn over a door is cut into the door's own (separated, moved)
  // faces and keeps its tags, so the door owns its pane.
  const KG = (typeof KNIFE_GEN !== 'undefined') ? KNIFE_GEN
    : (typeof require === 'function' ? require('./_knife_gen.js') : null);
  const drawn = step === 'crease' && KG && spec.windows && spec.windows.length;
  // (12 Nov) the pilot's glass a panel - the same as cageSheetKept's (see there)
  const pilotPanel = step === 'crease' && !!(spec.glaze && spec.glaze.pilotPanel);
  if (drawn || pilotPanel)
    s = Object.assign({}, s, { F: s.F.map(f => {
      if (!(drawn && f.m === 'pasengerWindow') && !(pilotPanel && f.m === 'pilotWindow')) return f;
      const g = Object.assign({}, f, { m: 'body' }); delete g.win; return g;
    }) });
  if (step === 'crease') {
    // glass sill first: rows under the pilot/pax glass reassign to glass
    // so the cut and the joints see the extended windows; G14: doors and
    // windows cut into separate parts BEFORE the rims, so the joints are
    // traced on (and travel with) the moved panels; the bubble canopy is a
    // post-subdivision component on the displayed seam, before the rims so
    // it gets its frame seal; interior elements are disjoint post-passes
    // (G13). Rim joints sweep the boundary AT THIS level.
    s = cageDoorLatticeOff(s, spec);
    s = cageGlassSill(s, spec);
    s = cageCut(s, spec);
    if (KG && spec.drawnDoors) s = cageDoorCuts(KG, s, spec);   // DRAWN DOORS: before the windows (a window inside one is its panel's)
    if (drawn) {
      // the skin's normals are fixed HERE, on the welded surface, and
      // every pass after this carries them: the hole must not change how
      // the surface round it shades (see _knife_gen.js)
      s.N = KG.knifeNormals(s);
      for (const w of spec.windows) {
        if (w.refused) continue;                    // T2.2: an overlapping window is never cut
        for (const side of [1, -1]) s = cageKnifeWin(KG, s, w, side);
      }
      // G316: the drawn panes explode as parts — one part per pane (the
      // knife's copies are per window, a pane's polygons share them and
      // share none with the skin or with another pane), grouped by the
      // vertices they share
      const ex = spec.cut && spec.cut.explode > 0 ? spec.cut.explode : 0;
      if (ex > 0) {
        const byV = new Map();
        const panes = s.F.filter(f => f.knife && !f.cutOff);
        panes.forEach((f, i) => { for (const vi of f.v) {
          if (!byV.has(vi)) byV.set(vi, []); byV.get(vi).push(i); } });
        const seen = new Uint8Array(panes.length);
        for (let i = 0; i < panes.length; i++) {
          if (seen[i]) continue;
          const grp = [], q = [i]; seen[i] = 1;
          while (q.length) {
            const j = q.pop(); grp.push(panes[j]);
            for (const vi of panes[j].v) for (const k of byV.get(vi))
              if (!seen[k]) { seen[k] = 1; q.push(k); }
          }
          cageExplodeFaces(s, grp, ex);
        }
      }
    }
    if (KG && spec.rearWin) s = cageRearCut(s, spec, KG);   // CAR-4
    s = cageCanopy(s, spec);
    s = cageOpenings(s, spec);                    // G3511: the coaming, the screens
    s = cageRims(s, spec);
    s = cageRearRelief(cageInterior(s, spec), spec);   // CAR-4: the rear wall's outside relief after the interior
    // THE SHOULDER (G325) reads the dash's aft plane off the built dash
    // faces, so it runs after the interior; its door segments carry the
    // door's cutOff and are undone with it below
    s = cageShoulder(s, spec);
  }
  // LAYERS SEE THE AEROPLANE AS-BUILT (G29): exploded cut parts carry their
  // translation as cutOff — the DISPLAY keeps the offsets, the contracts
  // must never move with a flying door (user: the undercarriage followed
  // `explode`)
  // G439 (A5): THE SHEET IS THE SAME BUILD WITH THE EXPLODE OFF, not the
  // exploded build with its cutOffs subtracted. The subtraction only knew
  // the faces that carry a cutOff; everything drawn AFTER the explode on the
  // exploded vertices - the joint strips (6 148 faces on the Cessna), the
  // interior structure, the shoulder - has vertices of its own and no flag,
  // and stayed where the explosion put it. Measured headless at explodeD
  // 0.7: 16 926 vertices still off, the roof's joints 0.7 up, and the
  // airframe contract read the cabin deck at 0.225 instead of 0.745 at the
  // wing station - so the wing layer hung the wing half a metre low, and
  // CAGE_JOIN.export() (every slider pause, no view neutraliser) wrote that
  // height into the flown spec: the user's "using the explode option had
  // moved the height of the wings". One more build while exploded, which
  // is a viewing mode; the display keeps its offsets.
  let sheet = s;
  if ((P.explodeD || 0) > 0)
    sheet = cageSheet(Object.assign({}, P, { explodeD: 0 }), opts).mesh;
  return { spec, cage: m, mesh: s, sheet };
}

// THE GLAZED AREA (G1985, JOIN-PARITY): every glass section of the displayed
// mesh (windscreen, side bands, skylight, drawn panes) by triangle area, as
// built, in m2 after the scale - the number the join carries to
// spec.cabin.glazedM2 and the frame bills the glass by (61_gen_frame). It
// lived inside _cage_ui.js's build, so only a page with the editor's UI
// measured it: every headless join (node's loaders, the gates) billed the
// glass by the rule instead - +1.2 kg on the user's Cub and metal Cessna in
// the game against node. One pure function now, called by the UI's build and
// by the headless page chain (tools/_load_build.js) alike.
const CAGE_GLASS_MATS = new Set(['windshield', 'pilotWindow', 'pasengerWindow', 'drawnPane',
                                 'skyWindows']);
function cageGlazedM2(s, FS) {
  let a = 0;
  if (!s || !s.F || !s.V) return 0;
  for (const f of s.F) {
    if (!CAGE_GLASS_MATS.has(f.m) || f.v.length < 3 || f.paneBack) continue;   // (G3516: a screen's back face is the same pane)
    const p0 = s.V[f.v[0]];
    for (let i = 1; i + 1 < f.v.length; i++) {
      const p1 = s.V[f.v[i]], p2 = s.V[f.v[i + 1]];
      const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
      const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
      a += 0.5 * Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx);
    }
  }
  return a * FS * FS;
}

// G3050: THE STATIONS THE JOIN MEASURES FROM, in one home. A named ring's z
// (its waist line, else its keel), metres; and the FIREWALL - the windscreen
// base ring, the lattice's x datum (the cowl deck forward of it, the glass
// step above it). The join anchors every x on it, and the wing layer reads the
// same station to keep the drawn wing inside the flown one's envelope.
function cageNamedZ(R, FS) {
  return name => {
    // CESSNA-FINAL A1: 'noseFw' - the nose ring (the engine's firewall face), named only on a build whose nose
    // section is body (`noseBody`); on any other it does not exist, so the chain below falls to wsFront as ever
    const r = name === 'noseFw' ? (R && R.noseBody ? R.noseRing : null)
            : R && R.rings && R.rings.find(q => q.name === name);
    const l = r && r.lv && (r.lv.waist || r.lv.keel);
    return l && isFinite(l.z) ? l.z * FS : null;
  };
}
// THE ONE HOME OF THE FIREWALL'S STATION (G3050): the join's datum, the wing layer, the tank bays, the pillar and the
// freight sites. CESSNA-FINAL A1: 'noseFw' first - present only with `noseBody` on - then G49's windscreen base
const CAGE_FIREWALL_CHAIN = ['noseFw', 'wsFront', 'wsAft', 'aeroWsA', 'ring'];
function cageFirewallZ(zOf) {
  for (const n of CAGE_FIREWALL_CHAIN) { const z = zOf(n); if (z != null) return z; }
  return null;
}

// WS-047 (the user: "the Mini-Max says 35 cm" - a pilot fits): A SLIDER'S METRES READOUT. A length row (len) is in cage
// units and reads out x CAGE_UNIT x planeScale; a row that is a HALF-WIDTH (its label says so: the reference section's
// "half width", every frame's "... half-width") holds ONE SIDE, centreline to wall - the Mini-Max's 0.35 is 0.26 m a
// side, and its cabin is 0.52 m wide. Such a row now reads out the WHOLE width, both sides, and says so ("wide"); every
// other row reads as before. One function: the editor's row (_cage_ui.js) and the phone's bar (it shows that text)
const CAGE_HALF_ROW = /half[ -]width/i;
function cageLenReadout(v, dim, label, FS) {
  if (v == null || !isFinite(+v)) return '';
  const m = +v * (dim === 'm' ? 1 : (FS || 1));
  return CAGE_HALF_ROW.test(label || '') ? '≈ ' + (2 * m).toFixed(2) + ' m wide' : '≈ ' + m.toFixed(2) + ' m';
}

if (typeof module !== 'undefined')
  module.exports = { CAGE_DEFAULT, CAGE_PARAMS, CAGE_MAT, CAGE_AFT_SUB, cageJointSweep,
                     CAGE_OPEN_ROWS, CAGE_ZERO_ABSENT, CAGE_DEFAULT_ABSENT, cageAnyOpen, cageOpenings,
                     CAGE_FRAME_KEYS, CAGE_FRAME_ORDER, CAGE_FRAME_NAMES, CAGE_LEGACY_FRAME,
                     CAGE_PILOT_ROWS, CAGE_PILOT_OLD, CAGE_PILOT_GONE,
                     cageLiftLegacy, cageHasLegacy, CAGE_LEGACY_KEYS, CAGE_REF_ROWS, cageRefRide,
                     CAGE_UNIT,
                     buildCage2, cageHullLines, cageHullTable, cageHullFit, cageHullFitAll, cageHullSpec, CAGE_HULL_ROWS, cageResolve, cageNamedZ, cageFirewallZ, cageSpec, cageSubdivide, cageRefitArc, cageSubdivideRegion, cageEyeLevel, cageEyeFacia,
                     cageRims, cageInterior, cageCut, cageGlassSill,
                     cageCanopy, cageShoulder, cageBodyZones, cageNoseDeck, cageFrameZones, cageZoneAt, CAGE_ZONE_RINGS,
                     cageDefaults, cageFromSpec, cageToSpec, cageSheet, cageDoorEdges, cageAftEngineFace,
                     CAGE_GLASS_MATS, cageGlazedM2, cageQuadRect, cageQuadWindow, CAGE_QUAD_KEYS, CAGE_WIN_ROWS, CAGE_WIN_ABSENT, cageWinRow, CAGE_DOOR_ROWS, CAGE_DOOR_ABSENT, cageDrawnDoors,
                     CAGE_VIEW_KEYS, CAGE_LVI_BASE, cageLvIndex, CAGE_HALF_ROW, cageLenReadout };
if (typeof window !== 'undefined')
  window.CAGE2 = { CAGE_DEFAULT, CAGE_PARAMS, CAGE_MAT, CAGE_AFT_SUB,
                     CAGE_OPEN_ROWS, CAGE_ZERO_ABSENT, CAGE_DEFAULT_ABSENT, cageAnyOpen, cageOpenings,
                   CAGE_FRAME_KEYS, CAGE_FRAME_ORDER, CAGE_FRAME_NAMES, CAGE_LEGACY_FRAME,
                   CAGE_PILOT_ROWS, CAGE_PILOT_OLD, CAGE_PILOT_GONE,
                   cageLiftLegacy, cageHasLegacy, CAGE_LEGACY_KEYS, CAGE_REF_ROWS, cageRefRide,
                   CAGE_UNIT,
                   buildCage2, cageHullLines, cageHullTable, cageHullFit, cageHullFitAll, cageHullSpec, CAGE_HULL_ROWS, cageResolve, cageNamedZ, cageFirewallZ, cageSpec, cageSubdivide, cageRefitArc, cageSubdivideRegion, cageEyeLevel, cageEyeFacia,
                   cageRims, cageInterior, cageCut, cageGlassSill,
                   cageCanopy, cageShoulder, cageBodyZones, cageNoseDeck, cageFrameZones, cageZoneAt, CAGE_ZONE_RINGS,
                   cageDefaults, cageFromSpec, cageToSpec, cageSheet, cageDoorEdges, cageAftEngineFace,
                   CAGE_GLASS_MATS, cageGlazedM2, cageQuadRect, cageQuadWindow, CAGE_QUAD_KEYS, CAGE_WIN_ROWS, CAGE_WIN_ABSENT, cageWinRow, CAGE_DOOR_ROWS, CAGE_DOOR_ABSENT, cageDrawnDoors,
                   CAGE_VIEW_KEYS, CAGE_LVI_BASE, cageLvIndex, CAGE_HALF_ROW, cageLenReadout };
