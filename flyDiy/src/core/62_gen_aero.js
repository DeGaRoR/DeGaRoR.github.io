// ============================================================
// GARAGE 3/5 — the AERO. Frame -> strips, polars and params.
//
// The polars are SYNTHESISED, not looked up: the same NACA digits that shape
// the visible wing section produce the six numbers the solver's polar()
// wants. That is the single root extended to aerodynamics — there is no
// airfoil table to keep in step with the geometry.
//
// The synthesis is anchored on the hand-written fleet: the tail model
// reproduces POLARS.flat_tail_cub to two decimals (a3d 3.34 vs 3.4,
// aStall 0.239 vs 0.24) and the Cd0 model reproduces the Cub's 0.010 and the
// C172's 0.008. Those agreements are the reason the constants are what they
// are; they are not free parameters.
// ============================================================

// Thin-airfoil theory on the NACA 4-digit mean line, integrated numerically
// (closed forms exist per branch, but the integral is 3 lines and exact for
// any m/p). Returns the zero-lift angle in radians and Cm about c/4.
function genThinAirfoil(m, p) {
  if (m <= 0) return { aL0: 0, Cm0: 0 };
  const NS = 400;
  let i0 = 0, i1 = 0, i2 = 0;
  for (let i = 0; i < NS; i++) {
    const th = (i + 0.5) * Math.PI / NS, x = 0.5 * (1 - CORE_MATH.cos(th));
    const dz = x <= p ? (2 * m / (p * p)) * (p - x)
                      : (2 * m / ((1 - p) * (1 - p))) * (p - x);
    const dth = Math.PI / NS;
    i0 += dz * (1 - CORE_MATH.cos(th)) * dth;
    i1 += dz * CORE_MATH.cos(th) * dth;
    i2 += dz * CORE_MATH.cos(2 * th) * dth;
  }
  const aL0 = i0 / Math.PI;                       // negative for positive camber
  const A1 = (2 / Math.PI) * i1, A2 = (2 / Math.PI) * i2;
  return { aL0, Cm0: (Math.PI / 4) * (A2 - A1) };
}

// 2D lift slope. kVisc 0.845 is the fleet-fitted viscous deficit: reconstructing
// a0 from the registry's (a3d, eAR) pairs gives 5.7-5.9 /rad across cub, jodel
// and c172, not the 2*pi of inviscid theory.
const GEN_KVISC = 0.845;

// Oswald efficiency, Raymer's straight-wing estimate, times a bracing penalty
// (a strut and its fairing spoil the span loading near the attach).
// ABOVE ASPECT RATIO 6-8 (PHYSICS-AUDIT step 1, 2026-11-21; reports/PHYSICS-AUDIT-2026-11-21.md): Raymer's fit is of
// conventional aeroplanes and is good to an aspect ratio of about 10 - past it it falls away (0.71 at 12, 0.68 at 13,
// under the 0.55 floor at 21) where a clean cantilever wing holds 0.8 and more: the Archaeopteryx flew a span
// efficiency of 0.62 and the LS4 0.52, half of their missing glide. What limits a slender wing is its inviscid span
// loading and the profile drag that grows with CL^2:  e = 1 / (1 / eInv + pi AR kv)  (GEN_DRAG.span: eInv 0.95, kv by
// the surface's own finish - a smooth composite skin 0.0035, a riveted or fabric one 0.007). Taken where it is the
// LARGER of the two, phased in between arLo and arHi so no slider meets a step: at or below arLo (6) every wing is
// Raymer's, to the bit; a fabric or metal wing's two laws cross at 7.9, so it is Raymer's to there.
function genOswald(AR, strut, tipE, matCd0, laminar) {
  let e = 1.78 * (1 - 0.045 * CORE_MATH.pow(AR, 0.68)) - 0.64;
  const SP = GEN_DRAG.span;
  if (SP && AR > SP.arLo) {
    // (GLIDERS WS-558: a laminar section carries its own profile growth with lift - its bucket, 30_solver polar - so kv is not
    //  counted twice: its span efficiency is the planform's alone, eInv)
    const kv = laminar ? 0 : matCd0 != null && matCd0 <= SP.smoothCd0 ? SP.kvSmooth : SP.kv;
    const e2 = 1 / (1 / SP.eInv + Math.PI * AR * kv);
    if (e2 > e) e += Math.min(1, (AR - SP.arLo) / (SP.arHi - SP.arLo)) * (e2 - e);
  }
  // the tip treatment multiplies span efficiency BEFORE the cap: a winglet on
  // an already-efficient wing cannot conjure e past the Raymer ceiling
  return Math.min(0.95, Math.max(0.55, e * (strut ? 0.90 : 1.0) * (tipE || 1)));
}

// naca: 4-digit code; AR/taper/strut: planform; finish: material cd0 penalty.
function genPolar(naca, AR, strut, matCd0, clmaxK, sweepDeg, tipE, laminar) {
  const { m, p, t } = nacaParts(naca);
  const { aL0, Cm0 } = genThinAirfoil(m, p);
  // Simple-sweep theory: only the velocity component NORMAL to the quarter
  // chord line does the lifting, so the section lift slope and the maximum lift
  // both go with cos(sweep). It depends on |sweep| — forward sweep costs
  // exactly as much as aft, which is the honest reason forward sweep is not a
  // free way to move the CG.
  const cosL = CORE_MATH.cos((sweepDeg || 0) * Math.PI / 180);
  const a0 = 2 * Math.PI * GEN_KVISC * (1 + 0.77 * t) * cosL;
  const eAR = Math.PI * genOswald(AR, strut, tipE, matCd0, laminar) * AR;
  const a3d = 1 / (1 / a0 + 1 / eAR);
  const Cl0 = a3d * (-aL0);
  const ClMax = (1.38 + 5.0 * m + 1.2 * (t - 0.12)) * clmaxK * cosL;
  // GLIDERS (WS-558): a laminar section (GEN_RULES.laminar) - its own profile law and its low-drag bucket (30_solver polar)
  const LAM = laminar && typeof GEN_RULES !== 'undefined' && GEN_RULES.laminar ? GEN_RULES.laminar : null;
  return {
    a3d, Cl0, aStall: Math.max(0.16, (ClMax - Cl0) / a3d),
    Cd0: LAM ? LAM.base + LAM.kt * t + matCd0 : 0.0055 + 0.018 * t + matCd0, eAR, Cm0,
    _ClMax: ClMax,
    ...(LAM ? { lamLo: LAM.lo, lamHi: LAM.hi, lamK: LAM.k } : {}),
  };
}

// Tail sections are symmetric and thin; e is 0.70 across the whole fleet.
function genTailPolar(AR, matCd0) {
  const t = 0.09;
  const a0 = 2 * Math.PI * GEN_KVISC * (1 + 0.77 * t);
  const eAR = Math.PI * 0.70 * AR;
  const a3d = 1 / (1 / a0 + 1 / eAR);
  return { a3d, Cl0: 0, aStall: 0.80 / a3d, Cd0: 0.0055 + 0.018 * t + matCd0,
           eAR, Cm0: 0 };
}

// ---------------------------------------------------------------------------
// Strips. Two per wing bay per side, plus one over the cabin; two per stab
// panel; one fin. Attach weights put the quarter chord where it belongs
// between the two spars, exactly as the hand fiches do.
// ---------------------------------------------------------------------------
// the flap the solver's one record is written from: plane 0's when it has
// one (every monoplane, to the bit), else the first later plane's that has
// (a biplane flapped on the lower plane only); null when no plane has flaps
function genFlapRef(S) {
  const CT0 = S.controls;
  if (CT0 && CT0.flap && GEN_FLAPS[CT0.flap.type] && GEN_FLAPS[CT0.flap.type].dCl > 0) return CT0.flap;
  for (let k = 1; k < (S.wings || []).length; k++) {
    const c = S.wings[k] && S.wings[k].controls;
    if (c && c.flap && GEN_FLAPS[c.flap.type] && GEN_FLAPS[c.flap.type].dCl > 0) return c.flap;
  }
  return null;
}
// G2820: the plane the flap record is written from (genFlapRef's), or -1
function genFlapRefK(S) {
  const CT0 = S.controls;
  if (CT0 && CT0.flap && GEN_FLAPS[CT0.flap.type] && GEN_FLAPS[CT0.flap.type].dCl > 0) return 0;
  for (let k = 1; k < (S.wings || []).length; k++) {
    const c = S.wings[k] && S.wings[k].controls;
    if (c && c.flap && GEN_FLAPS[c.flap.type] && GEN_FLAPS[c.flap.type].dCl > 0) return k;
  }
  return -1;
}
// G2820: THE STOL DEVICES ON ONE STRIP. `ST` is the plane's normalised
// record (60_gen_spec genStolOf), [zLo, zHi] the strip's own sub-span and
// `zc` its centre; returns the strip's keys, or null when nothing covers it
// (the strip then carries no new key and flies its old bits). Coverage is a
// FRACTION, as the flap's is: a slat band ending mid-strip gives that strip
// its share. Where the fences stand is the drawing's too (genStolFences).
function genStolFences(ST, semi, zRoot, aStart, ailSpan) {
  if (!ST || !ST.fences) return [];
  const z1 = ailSpan > 0 && aStart > zRoot + 0.2 ? aStart : zRoot + 0.6 * (semi - zRoot);
  return ST.fences >= 2 ? [0.5 * (zRoot + z1), z1] : [z1];
}
function genStolStrip(ST, semi, zLo, zHi, fences) {
  if (!ST) return null;
  const cov = (a, b) => Math.max(0, Math.min(zHi, b) - Math.max(zLo, a)) / Math.max(1e-9, zHi - zLo);
  let dAs = 0, dCl = 0, cd = 0, sa = 0, scd = 0;
  if (ST.slat) {
    const SL = GEN_SLATS[ST.slat], f = cov((1 - ST.slatSpan) * semi, semi + 1);
    if (SL.open) { sa += f * SL.dAs; scd += f * SL.cdOut; cd += f * SL.cd; }
    else { dAs += f * SL.dAs; cd += f * SL.cd; }
  }
  if (ST.vg) { const f = cov(0, semi + 1); dAs += f * GEN_STOL.vg.dAs; cd += f * GEN_STOL.vg.cd; }
  if (ST.cuff) {
    const f = cov((1 - ST.cuffSpan) * semi, semi + 1);
    dAs += f * GEN_STOL.cuff.dAs; dCl += f * GEN_STOL.cuff.dCl; cd += f * GEN_STOL.cuff.cd;
  }
  if (fences && fences.length) dAs += cov(Math.min(...fences), semi + 1) * GEN_STOL.fence.dAs;
  if (!(dAs > 0 || dCl > 0 || cd > 0 || sa > 0)) return null;
  const o = { dAs, dCl, cd, mx: GEN_STOL.dAsMax };
  if (sa > 0) { const SL = GEN_SLATS.auto; o.sa = sa; o.scd = scd; o.so = SL.open; o.sb = SL.band; }
  return o;
}
// G2822 (STOL-WING-2): THE WING'S STALL ANGLE AS IT FLIES - the section's own
// (`P.aStall`, the clean wing's) plus the STOL devices' stall-angle gain,
// area-weighted over the plane's wing strips (an automatic slat counts OUT:
// at the stall it is). Every solver of an attitude near the stall - the trim's
// alpha cap (64_gen_build), the flare budget, the design check's sweeps - caps
// at a fraction of THIS: on a slatted wing the clean section's angle is a wall
// the wing does not have, and an approach "trimmed" against it is trimmed at
// the wrong attitude. No STOL strip on the plane: the section's own number,
// the same bits. `k` the plane (undefined: every plane's strips).
function genStallAngle(def, P, k) {
  P = P || def.params.polarWing;
  const mine = st => st.kind === 'wing' && (k === undefined || (st.plane | 0) === k);
  if (!def.strips || !def.strips.some(st => st.stol && mine(st))) return P.aStall;
  let A = 0, Ag = 0;
  for (const st of def.strips) {
    if (!mine(st)) continue;
    A += st.area;
    const r = st.stol;
    if (r) Ag += st.area * Math.min(r.mx, r.dAs + (r.sa || 0));
  }
  return P.aStall + (A > 0 ? Ag / A : 0);
}
function genStrips(S, fr) {
  const P = fr.parts, R = GEN_RULES, strips = [];
  // G134: the resolved row (custom dials outrank the preset), and the wash
  // radius follows the RESOLVED disc — G131 made the drawn prop the thrust
  // model's author, but the wash still blew at the registry diameter. For
  // every fiche S.prop.D IS the registry D, so nothing pre-G131 moves.
  const PP = S.pplant || POWERPLANTS[S.engine];
  const Reff = ((S.prop && S.prop.D ? S.prop.D : PP.prop.D) / 2) * R.washSpread;
  // fraction of propwash a strip at |z| sees; fitted to the Cub's hand values
  // (centre strip 1.0, first outboard strip 0.5, everything beyond 0)
  const washAt = z => Math.max(0, 1 - (z / Reff) * (z / Reff));
  // WHO BLOWS ON WHAT (2026-09-04, the mounts): a nose engine washes the
  // centre section and the inboard wing exactly as fitted to the Cub; a
  // pusher behind the cabin and an over-the-wing pusher blow on NOTHING
  // ahead of them (the Chinook's own rule: "pusher -> no wash on the wing")
  // and on the tail as before; a wing pair washes the wing about EACH
  // nacelle and the tail, between the two wakes, not at all.
  // ...and a wing engine that PUSHES (engAt.pushes, 2026-09-04) blows on
  // nothing ahead of it: a pusher pair washes no wing, a pulling over-the-
  // wing engine washes the centre section it sits over.
  const E0 = S.engAt && S.engAt[0], mount = E0 ? E0.mount : 'nose';
  const pushes = !!(E0 && E0.pushes);
  // (HULL-B30: a pair on the REAR FUSELAGE pulls from behind the trailing edge - its wake washes no wing: the Be-103
  // read 1.9 kN of slipstream lift at 3 m/s off a wing its discs stand behind, and stuck there)
  const behindTE = !!(E0 && E0.mount === 'wing' && E0.pylonAt === 'body');
  const wingWash = mount === 'nose' ? washAt
    : (mount === 'wing' && !pushes && !behindTE)
      ? (z => { const u = (Math.abs(z) - E0.z) / Reff;
                return Math.max(0, 1 - u * u); })
    : () => 0;
  let tailWash = mount === 'wing' ? 0 : 1;
  // G2790 ENGINE-CONFIGS: a LAYOUT blows from every disc it has — a nose
  // engine washes the centre and inboard wing as above, each wing nacelle
  // that pulls washes the wing about its own station (the strongest wake a
  // strip sits in), the pusher of a push-pull blows on nothing ahead of it;
  // the tail flies in the centreline wake whenever there is one (a nose or
  // a pusher), between the nacelles' wakes not at all.
  // (ENGUNITS E2: a free list by the same laws, every disc it has; a pylon's over the body blows on the tail as it does alone)
  const LAYS = S.engLayout === 'pushPull' || S.engLayout === 'tri' || S.engLayout === 'quad' || S.engLayout === 'free';
  let wingWashL = wingWash, cWashL = null;
  if (LAYS) {
    const nose = S.engAt.some(e => e.mount === 'nose');
    const nacZ = S.engAt.filter(e => e.mount === 'wing' && e.side < 0 && !e.pushes && e.pylonAt !== 'body').map(e => e.z);
    wingWashL = z => {
      let w = nose ? washAt(z) : 0;
      for (const zn of nacZ) { const u = (Math.abs(z) - zn) / Reff; w = Math.max(w, 1 - u * u); }
      return Math.max(0, w);
    };
    cWashL = nose ? 1 : 0;
    tailWash = S.engAt.some(e => e.mount === 'nose' || e.mount === 'pusher' || (S.engLayout === 'free' && e.mount === 'wingTop')) ? 1 : 0;
  }
  // c/4 between the spars: weight the front spar by how far the quarter chord
  // sits from the rear one
  const cf = (P.sparRear - 0.25) / (P.sparRear - P.sparFront), cr = 1 - cf;
  // G185: EVERY PLANE, in order — plane 0 exactly as it always was (its wing
  // strips, then its centre strip), then the second plane's the same way, so
  // a monoplane's list is byte-identical. Each plane reads its OWN semispan,
  // stations, spar record, controls and propwash.
  const PLANES = P.planes || [P];
  const NONE_CT = { aileron: { span: 0, chord: 0.22 }, flap: { type: 'none', span: 0.5, chord: 0.2 } };
  const flapRef = genFlapRef(S);
  // the thrustline, for the second plane's share of the wash (see below)
  const yProp = (S.engY != null ? S.engY : 0) + (S.engAt && S.engAt[0] && +S.engAt[0].shaftDy || 0);   // SPIT-SHAFT: the shaft's line
  for (let k = 0; k < PLANES.length; k++) {
  const PL = PLANES[k], wk = S.wings[k] || S.wing;
  const semi = k === 0 ? S.geom.semi : (PL.semi != null ? PL.semi : 0.5 * wk.span);
  // where the surfaces live along the semispan. The aileron is measured inboard
  // from the tip, the flap outboard from the centreline, and clampSpec has
  // already guaranteed a gap between the two.
  const CT = k === 0 ? S.controls : (wk.controls || NONE_CT);
  const aStart = (1 - CT.aileron.span) * semi;
  const fEnd = GEN_FLAPS[CT.flap.type].dCl > 0 ? CT.flap.span * semi : -1;
  // THE SECOND PLANE'S SURFACES AT THEIR OWN CHORD (biplane audit,
  // 2026-09-21). The solver flies ONE ailTau and ONE flap record (the
  // aeroplane's, from S.controls = plane 0's), so the second plane's
  // aileron chord and flap type/chord rows drew surfaces that flew as plane
  // 0's — and a biplane with flaps on the lower plane only flew none. The
  // strip's `ail` and `flap` are fractions the solver multiplies the
  // aeroplane-wide effectiveness by, so a later plane's are scaled by ITS
  // surfaces' effectiveness over the reference's: the aileron by the chord
  // law (genTauAt), the flap by its type's dCl at its chord over the flap
  // record's (`flapRef` below — plane 0's flap, else the first plane with
  // one). Plane 0 reads 1 and 1: every monoplane's strips are what they were.
  const kAil = k === 0 ? 1
             : genTauAt(CT.aileron.chord, 0.22, 0.35) / genTauAt(S.controls.aileron.chord, 0.22, 0.35);
  const kFlap = (k === 0 || !flapRef || fEnd < 0) ? 1
              : (GEN_FLAPS[CT.flap.type].dCl * genFlapTau(CT.flap.chord))
                / (GEN_FLAPS[flapRef.type].dCl * genFlapTau(flapRef.chord));
  // PROPWASH ON THE SECOND PLANE (G185): washAt is fitted to the Cub with the
  // Cub's wing at its own height, so plane 0 keeps that law untouched; plane
  // k pays only the EXTRA radial distance from the thrustline beyond plane
  // 0's — a lower plane nearer the axis than the upper reads the full wash
  const dy0 = Math.abs((PLANES[0].wingY0 != null ? PLANES[0].wingY0 : yProp) - yProp);
  const dyk = Math.abs((PL.wingY0 != null ? PL.wingY0 : yProp) - yProp);
  const fyk = k === 0 ? 1 : Math.max(0, 1 - Math.pow(Math.max(0, dyk - dy0) / Reff, 2));
  // G2820: the plane's STOL record (null on every aeroplane without one, and
  // then not one key below is written)
  const ST = wk.stol || null;
  const stFences = genStolFences(ST, semi, PL.zRoot, aStart, CT.aileron.span);
  // drooping ailerons: a plain flap's increment at the aileron's own chord,
  // `droop` of its travel, on the flap lever - only on an aeroplane that HAS
  // a flap lever (a flap record to drive it)
  const stDroop = (ST && ST.droop > 0 && flapRef && CT.aileron.span > 0) ? (() => {
    const kc = genFlapTau(CT.aileron.chord) / genFlapTau(GEN_FLAP_CREF), dCl = GEN_FLAPS.plain.dCl * kc * ST.droop;
    // G2822: ...and its SECTION STALLS EARLIER, as a plain flap's does: at constant alpha a plain flap shifts the
    // section's lift by ~1.8x what it adds to Clmax, so the stall angle comes down by ~0.8 dClmax / a0 (Abbott & von
    // Doenhoff, Theory of Wing Sections, the plain-flap section data, as recalled: a 20 % plain flap at 20 deg buys
    // ~0.5 of Clmax and stalls ~3-4 deg sooner). Here dAs = 0.8 dCl / (0.9 x 2 pi): 1.9 deg at the editor's 10 deg
    // of droop, 3.9 at 20. The down-going aileron of a drooped pair is the one nearest its stall - the roll the
    // owners of drooped kits say they lose (the design check's ctl.droop measures what is left)
    return { dCl, dCd: GEN_FLAPS.plain.cd * kc * ST.droop, dCm: GEN_FLAP_CM * dCl, dAs: 0.8 * dCl / (0.9 * 2 * Math.PI) };
  })() : null;
  // Fowler area growth: the chord the surface adds per unit of flap
  const stGrow = (ST && ST.grow && fEnd >= 0 && GEN_FLAPS[CT.flap.type].slide > 0)
    ? GEN_FLAPS[CT.flap.type].slide * CT.flap.chord : 0;
  // G2822 (STOL-WING-2): WHAT HANGS IN THE AIR ON THE WING - each fence's two faces (h x c, Cf 0.008) and the
  // endplate's (the plate, Cf 0.006) - priced on the STRIP it stands on, as a profile drag over that strip's area:
  // it flies where the device is, and when the damage layer takes the wing (or the tip) off, its drag goes with it
  // (G2820 hung it on the fuselage's axial CdA, which a wingless wreck kept). genParams reports the same sum as
  // gen.drag.stol; it is no longer in the body's term.
  const TIPk = GEN_TIPS[wk.tip] || GEN_TIPS.rounded;
  // (per side: one plate, one fence each - both faces; genParams' sum is both sides)
  const stPlate = TIPk.plate ? 2 * (TIPk.plate[0] * PL.chordAt(semi)) * (TIPk.plate[1] * PL.chordAt(semi)) * 0.006 : 0;
  // TIP-SKID (60_gen_spec GEN_TIP_SKID): the hoop's two legs in the air, a round tube each (h x 2r, Cd 1.2), on the
  // tip's strip as the endplate is - the first plane's only; 0 (the bytes it was) on a wing without one
  const stSkid = (k === 0 && wk.tipSkid > 0 && typeof GEN_TIP_SKID !== 'undefined')
    ? 2 * wk.tipSkid * 2 * GEN_TIP_SKID.r * GEN_TIP_SKID.cd : 0;
  const stXcd = (zLo, zHi, tip) => {
    let a = tip ? stPlate + stSkid : 0;
    for (const zf of stFences) if (zf >= zLo && zf < zHi) { const c = PL.chordAt(zf); a += 2 * (GEN_STOL.fence.h * c) * c * GEN_STOL.fence.cf; }
    return a;
  };

  const abW = k === 0 && wk.airbrake ? wk.airbrake : null, abZ = abW ? [abW.z0 * semi, abW.z1 * semi] : null;
  const zAll = [PL.zRoot, ...PL.zs];
  for (const [side, fw] of [[1, PL.wf.R], [-1, PL.wf.L]]) {
    for (let b = 0; b < PL.zs.length; b++) {
      const zi = zAll[b], zo = zAll[b + 1];
      for (const t of [0.28, 0.78]) {
        const zc = zi + (zo - zi) * t;
        // Each strip is HALF a bay, so it has a real sub-span, and `flap` is a
        // FRACTION rather than a flag: how much of this strip carries a flap.
        // With a bare flag the span slider quantised — 0.50 and 0.62 produced
        // the identical aeroplane because they caught the same strip centres.
        const zLo = t < 0.5 ? zi : 0.5 * (zi + zo);
        const zHi = t < 0.5 ? 0.5 * (zi + zo) : zo;
        // AN ELLIPTIC WING'S STRIP IS ITS OWN INTEGRAL (genPlanLaw): one chord
        // sample per half bay reads a curved planform's outer bay 10-20 % off,
        // so the strip's chord is its mean over its own sub-span (the strips
        // then sum to the spec's Sw). Every straight-line wing samples as before.
        let ch = PL.chordAt(zc);
        if (PL.ell) {
          let a = 0; const nI = 16, hI = (zHi - zLo) / nI;
          for (let j = 0; j < nI; j++) a += PL.chordAt(zLo + (j + 0.5) * hI) * hI;
          ch = a / Math.max(1e-9, zHi - zLo);
        }
        const fFrac = fEnd <= zLo ? 0
                    : fEnd >= zHi ? 1
                    : (fEnd - zLo) / (zHi - zLo);
        // AIRBRAKES (GEN_RULES.airbrake): how much of this strip the brake's box spans (plane 0's; the key only there)
        const abFrac = abZ ? Math.max(0, Math.min(zHi, abZ[1]) - Math.max(zLo, abZ[0])) / Math.max(1e-9, zHi - zLo) : 0;
        strips.push({
          kind: 'wing', side, t, chord: ch,
          area: 0.5 * (zo - zi) * ch,
          fIn: fw.F[b], fOut: fw.F[b + 1], rIn: fw.R[b], rOut: fw.R[b + 1],
          w: [[fw.F[b], cf * (1 - t)], [fw.F[b + 1], cf * t],
              [fw.R[b], cr * (1 - t)], [fw.R[b + 1], cr * t]],
          wash: k === 0 ? wingWashL(zc) : wingWashL(zc) * fyk,
          ail: zc > aStart ? kAil : 0, flap: fFrac * kFlap,
          // G185: the plane this strip belongs to, its plane's spar spacing
          // (the Cm0 couple arm) and the quarter-chord weight — the solver
          // reads the strip's own numbers, never a single aeroplane-wide one
          plane: k, sparSpacing: PL.sparSpacing, cf,
        });
        if (abFrac > 0) strips[strips.length - 1].ab = abFrac;   // (AIRBRAKES: a key only on the strips a brake spans)
        const xcd = (ST || stPlate > 0 || stSkid > 0) ? stXcd(zLo, zHi, b === PL.zs.length - 1 && t > 0.5) : 0;
        if (ST || xcd > 0) {
          // G2820: keys only where a device reaches - every other strip is
          // the object it always was
          const last = strips[strips.length - 1];
          const sr = genStolStrip(ST, semi, zLo, zHi, stFences) || (xcd > 0 ? { dAs: 0, dCl: 0, cd: 0, mx: GEN_STOL.dAsMax } : null);
          if (sr && xcd > 0) sr.cd += xcd / last.area;
          if (sr) last.stol = sr;
          if (stDroop && zc > aStart) last.dr = stDroop;
          if (stGrow > 0 && fFrac > 0) last.fg = stGrow;
        }
      }
    }
  }
  // Centre section over the cabin: one strip, fully in the slipstream. It hangs
  // off the WING's own spar roots, not the fuselage frames — otherwise the
  // centre section's lift stays behind when the wing is moved.
  const cL = PL.wf.L, cR2 = PL.wf.R;
  const cWash = cWashL != null ? cWashL
    : mount === 'nose' ? 1 : (mount === 'wingTop' && !pushes) ? 0.6 : 0;
  // G274: the strip is what the centre construction leaves of the bay's
  // skin — a half cut lifts on 62 % of the chord, 'removed' on none (the
  // strip is dropped: two half-wings on a bare carry-through)
  const ctrK = typeof genCentreSkin === 'function' ? genCentreSkin(wk.centre) : 1;
  if (ctrK > 0) strips.push({
    kind: 'wing', side: 1, t: 0.5, chord: wk.chord * ctrK,
    area: 2 * PL.zRoot * wk.chord * ctrK,
    fIn: cL.F[0], fOut: cR2.F[0], rIn: cL.R[0], rOut: cR2.R[0],
    w: [[cL.F[0], cf * 0.5], [cR2.F[0], cf * 0.5],
        [cL.R[0], cr * 0.5], [cR2.R[0], cr * 0.5]],
    wash: k === 0 ? cWash : cWash * fyk,
    ail: 0, flap: 0, plane: k, sparSpacing: PL.sparSpacing, cf,
  });
  }

  const hc = S.tail.hChord;
  if (S.tail.type === 'v') {
    // Two canted panels, and no fin. Each carries the TRUE panel area (not the
    // horizontal projection) — the cant is in the strip's normal, so the
    // solver resolves pitch and yaw from the geometry rather than from a pair
    // of book-keeping areas that could disagree with it.
    const cV = CORE_MATH.cos(S.tail.vG), sV = CORE_MATH.sin(S.tail.vG);
    for (const [H, side] of [[P.HTL, -1], [P.HTR, 1]]) {
      strips.push({ kind: 'vtail', side, cosV: cV, sinV: sV,
        area: 0.565 * S.tail.Svt / 2, chord: hc,
        wash: tailWash * R.stabWash, w: [[H, .50], [P.TPB, .30], [P.TPT, .20]] });
      strips.push({ kind: 'vtail', side, cosV: cV, sinV: sV,
        area: 0.435 * S.tail.Svt / 2, chord: hc,
        wash: tailWash * R.stabWash, w: [[H, .25], [P.TPB, .45], [P.TPT, .30]] });
    }
    return strips;
  }
  // (G268: the twin boom's tail rides the P4 truss below like the
  // conventional's — two fins in `T.fins`; cut 2's four-node stab and
  // one-node fins are gone)
  // THE TAIL'S STRIPS RIDE ITS BAYS (TAIL CHANTIER 2 P4): with the truss
  // built (P.TAIL), the stab is two half-bay strips a bay a side on its own
  // spar nodes — `fIn/fOut/rIn/rOut` so the solver takes the chord and the
  // normal from the DEFORMED nodes, as the wing's — plus one centre strip
  // on the carry-through, and the fin one strip a bay up the post. The
  // areas are the bays' own and sum to Sh and Sv exactly (the join's areas
  // are what the trapezoid was built from). The quarter-chord weight splits
  // between the spars as the wing's does. Before this, 60 % of the stab's
  // load went to the post pair and the tail's incidence was the body's.
  const T = P.TAIL;
  // G3800 (TAILWHEELS): THE INVERTED V ON TWIN BOOMS (61_gen_frame T.vee) - each panel's bays are 'vtail' strips on their
  // own four spar nodes, so the solver takes the canted normal from the DEFORMED panel (as the wing's and the P4 tail's);
  // fIn is the tip-side station and fOut the root-side one, so with side = the boom's side (+1 the +z boom) the span
  // vector (fOut - fIn) x side runs +z-ward and the normal comes out up-and-inboard: a normal V's panel's, moved down -
  // the ruddervator mix (30_solver: elevator symmetric, rudder x side) holds as it is. cosV for the plant's areas (genPlant)
  if (T && T.vee) {
    const cfV = (T.rearV - 0.25) / (T.rearV - T.sparFront), crV = 1 - cfV;
    const cV = CORE_MATH.cos(T.G), sV = CORE_MATH.sin(T.G);
    for (const pn of T.panels) {
      for (let b = 0; b < pn.nV; b++) {
        const u0 = b / pn.nV, u1 = (b + 1) / pn.nV;
        // G3801: THE FOUR WAYS. The normal must come out on the panel's upper face (+y) for the elevator's sense, and
        // `side` (the rudder's mix sign) must make the yaw force starboard for dr > 0: a panel whose upper face leans
        // INBOARD (down-in, up-out) mixes as a V's, one leaning OUTBOARD (down-out, up-in: the A) the other way round.
        // With sigma the span order (+1 root -> tip, up panels; -1 tip -> root, down) and rs the mix sign, the solver's
        // normal (fOut - fIn) * rs x aft has y = sigma rs dz > 0 and rs nz = -sigma dy < 0 - both hold for every way
        const rs = pn.side * (T.down === !T.out ? 1 : -1), dn = T.down !== false;
        strips.push({ kind: 'vtail', side: rs, t: 0.5, cosV: cV, sinV: sV, chord: pn.chordV(0.5 * (u0 + u1)),
          area: (pn.b1 / pn.nV) * 0.5 * (pn.chordV(u0) + pn.chordV(u1)),
          fIn: pn.VF[dn ? b + 1 : b], fOut: pn.VF[dn ? b : b + 1], rIn: pn.VR[dn ? b + 1 : b], rOut: pn.VR[dn ? b : b + 1],
          w: [[pn.VF[b], cfV * 0.5], [pn.VF[b + 1], cfV * 0.5], [pn.VR[b], crV * 0.5], [pn.VR[b + 1], crV * 0.5]],
          wash: tailWash * R.stabWash });
      }
    }
    return strips;
  }
  if (T && T.HF && (T.fins || T.VF)) {
    const cfH = (T.rearH - 0.25) / (T.rearH - T.sparFront), crH = 1 - cfH;
    for (const [side, sd] of [[-1, 'L'], [1, 'R']]) {
      const F = T.HF[sd], Rr = T.HR[sd], zA = T.zsH;
      for (let b = 0; b < zA.length - 1; b++) {
        const zi = zA[b], zo = zA[b + 1];
        const bay = (zo - zi) * 0.5 * (T.chordH(zi) + T.chordH(zo));
        for (const tt of [0.28, 0.78]) {
          const zc = zi + (zo - zi) * tt;
          strips.push({ kind: 'stab', side, t: tt, chord: T.chordH(zc), area: 0.5 * bay,
            fIn: F[b], fOut: F[b + 1], rIn: Rr[b], rOut: Rr[b + 1],
            w: [[F[b], cfH * (1 - tt)], [F[b + 1], cfH * tt],
                [Rr[b], crH * (1 - tt)], [Rr[b + 1], crH * tt]],
            wash: tailWash * R.stabWash });
        }
      }
    }
    // the carry-through, one strip on the four root nodes (side +1: fIn is
    // the port root, fOut the starboard — the span runs +z, as a wing's).
    // G268: a twin boom's bridge has no root pair — one node set at z 0,
    // no width, no strip
    if (T.zRootH > 0) strips.push({ kind: 'stab', side: 1, t: 0.5, chord: T.chordH(0),
      area: 2 * T.zRootH * 0.5 * (T.chordH(0) + T.chordH(T.zRootH)),
      fIn: T.HF.L[0], fOut: T.HF.R[0], rIn: T.HR.L[0], rOut: T.HR.R[0],
      w: [[T.HF.L[0], cfH * 0.5], [T.HF.R[0], cfH * 0.5],
          [T.HR.L[0], crH * 0.5], [T.HR.R[0], crH * 0.5]],
      wash: tailWash * R.stabWash });
    const cfV = (T.rearV - 0.25) / (T.rearV - T.sparFront), crV = 1 - cfV;
    // G268: every fin the truss built — one on a post, one a boom on a twin
    for (const fn of (T.fins || [T])) {
      for (let b = 0; b < fn.nV; b++) {
        // (FIN-MOUNT: the rows where the truss put them - one moves to a raised stab's height; uniform otherwise)
        const u0 = fn.uV ? fn.uV[b] : b / fn.nV, u1 = fn.uV ? fn.uV[b + 1] : (b + 1) / fn.nV;
        strips.push({ kind: 'fin', side: 1, t: 0.5, chord: fn.chordV(0.5 * (u0 + u1)),
          area: fn.hV * (u1 - u0) * 0.5 * (fn.chordV(u0) + fn.chordV(u1)),
          fIn: fn.VF[b], fOut: fn.VF[b + 1], rIn: fn.VR[b], rOut: fn.VR[b + 1],
          w: [[fn.VF[b], cfV * 0.5], [fn.VF[b + 1], cfV * 0.5],
              [fn.VR[b], crV * 0.5], [fn.VR[b + 1], crV * 0.5]],
          wash: tailWash * R.finWash });
      }
    }
    // FIN-KEEL (21 Dec): the keel tab's strip, where it is drawn - under the post, its own area and chord; a fin strip
    // (the body's side axis as its normal, the rudder swings it: the cutter files the tab with the rudder)
    if (T.keel) strips.push({ kind: 'fin', part: 'keel', side: 1, t: 0.5, chord: T.keel.c, area: T.keel.S,
      w: T.keel.w.filter(x => x[1] > 0), wash: tailWash * R.finWash });
    return strips;
  }
  for (const [H, side] of [[P.HTL, -1], [P.HTR, 1]]) {
    strips.push({ kind: 'stab', side, area: 0.565 * S.tail.Sh / 2, chord: hc,
      wash: tailWash * R.stabWash, w: [[H, .50], [P.TPB, .30], [P.TPT, .20]] });
    strips.push({ kind: 'stab', side, area: 0.435 * S.tail.Sh / 2, chord: hc,
      wash: tailWash * R.stabWash, w: [[H, .25], [P.TPB, .45], [P.TPT, .30]] });
  }
  strips.push({ kind: 'fin', area: S.tail.Sv, chord: S.tail.vChord,
    wash: tailWash * R.finWash, w: [[P.FIN, .40], [P.TPT, .35], [P.TPB, .25]] });
  return strips;
}

// ENGINE-CONFIGS-2 (G3490, 2026-10-22): WHOSE WAKE A LAYOUT'S STRIP FLIES IN. The solver's wash is the MEAN disc
// (T / nE) - fine while every engine runs, wrong the moment one stops: a dead nose left half the wash on the tail, a
// dead nacelle half the wash on its own wing. A layout's every strip names its disc (`washE`): the engine whose wake
// is the strongest at the strip (the nose's or a pulling nacelle's of the strip's own side, by the same laws
// genStrips blew them with), the tail the nose's - or, on a push-pull, -2: THE CENTRELINE IN SERIES, the two coaxial
// discs' thrust through one disc (the pusher swallows the nose's slipstream and accelerates it again). -1 is a strip
// no disc reaches (the mean, which it multiplies by a zero wash). A twin boom's fins stand outside a push-pull's
// centreline wake (the booms are set the rear disc's radius + 0.30 m out): they lose it. Called only for a layout,
// so every other def's strips are the objects they were.
function genStripsLayout(S, fr, strips) {
  const LAY = S.engLayout;
  if (!(LAY === 'pushPull' || LAY === 'tri' || LAY === 'quad' || LAY === 'free')) return strips;
  const R = GEN_RULES, PP = S.pplant || POWERPLANTS[S.engine];
  const Reff = ((S.prop && S.prop.D ? S.prop.D : PP.prop.D) / 2) * R.washSpread;
  const N = fr.nodes, zOf = st => {
    let z = 0, ws = 0;
    for (const [i, w] of st.w) { z += N[i].p[2] * w; ws += w; }
    return ws > 0 ? z / ws : 0;
  };
  const iNose = S.engAt.findIndex(e => e.mount === 'nose');
  const nac = [];
  S.engAt.forEach((e, i) => { if (e.mount === 'wing' && !e.pushes && e.pylonAt !== 'body') nac.push({ i, z: e.z, side: e.side }); });
  // (E2: the tail of a free list: the nose and the aft disc in series when it has both, else the one centreline disc it has)
  const iAft = S.engAt.findIndex(e => e.mount === 'pusher'), iTop = S.engAt.findIndex(e => e.mount === 'wingTop');
  const series = LAY === 'pushPull' || (LAY === 'free' && iNose >= 0 && iAft >= 0);
  const tailE = series ? -2 : LAY === 'free' && iNose < 0 ? (iAft >= 0 ? iAft : iTop) : iNose;
  for (const st of strips) {
    if (st.kind === 'wing') {
      const z = zOf(st), az = Math.abs(z), sd = z < 0 ? -1 : 1;
      let best = -1, bw = 0;
      if (iNose >= 0) { bw = Math.max(0, 1 - (az / Reff) * (az / Reff)); if (bw > 0) best = iNose; }
      for (const n of nac) if (n.side === sd) {
        const u = (az - n.z) / Reff, w = 1 - u * u;
        if (w > bw) { bw = w; best = n.i; }
      }
      st.washE = best;
    } else {
      if (st.kind === 'fin' && series && Math.abs(zOf(st)) > Reff) st.wash = 0;
      st.washE = st.wash > 0 ? tailE : -1;
    }
  }
  return strips;
}

// THE WETTED BODY (PERF STUDY chantier 2, 2026-09-15). The surface the air
// rubs on, from the DECLARED loft — the frame's station table (x, half
// width, floor, deck) closed by the spec's own section curve (genSect at
// the crown exponents, 60b_gen_loft) — never the rendered mesh (ROADMAP:
// aero is not re-derived from arbitrary mesh). Plus the cowl ahead of the
// firewall, through the same section function the cowl's floor was solved
// with. Returns m2, with the body's length and its greatest frontal area.
function genFusSwet(S, ST) {
  const fu = S.fuse || {};
  const nT = genCrownToN(fu.crownTop == null ? 0.72 : fu.crownTop);
  const nB = genCrownToN(fu.crownSide == null ? 0.07 : fu.crownSide);
  const N = 32;
  // (CABIN-CRAFT: `w` - the cowl's width by level, genCowlWidths - only on the cowl's own stations)
  const per = (halfW, h, nTop, nBot, w) => {
    if (!(halfW > 0) || !(h > 0)) return 0;
    let L = 0, prev = null;
    for (let i = 0; i <= N; i++) {
      const th = 2 * Math.PI * i / N;
      const q = w ? genSectW(th, halfW, 0.5 * h, 0.5 * h, nTop, nBot, w.top, w.bot)
                  : genSect(th, halfW, 0.5 * h, 0.5 * h, nTop, nBot);
      if (prev) L += Math.hypot(q[0] - prev[0], q[1] - prev[1]);
      prev = q;
    }
    return L;
  };
  // ...and the section's AREA, the same walk closed by the shoelace (G461,
  // the body's own pitching moment needs the volume)
  const area = (halfW, h, nTop, nBot, w) => {
    if (!(halfW > 0) || !(h > 0)) return 0;
    let a = 0, prev = null, first = null;
    for (let i = 0; i <= N; i++) {
      const th = 2 * Math.PI * i / N;
      const q = w ? genSectW(th, halfW, 0.5 * h, 0.5 * h, nTop, nBot, w.top, w.bot)
                  : genSect(th, halfW, 0.5 * h, 0.5 * h, nTop, nBot);
      if (prev) a += prev[0] * q[1] - q[0] * prev[1];
      prev = q; if (!first) first = q;
    }
    return 0.5 * Math.abs(a);
  };
  let swet = 0, frontal = 0, vol = 0;
  const P = ST.map(st => per(st.w, st.yt - st.yb, nT, nB));
  const A = ST.map(st => area(st.w, st.yt - st.yb, nT, nB));
  for (const st of ST) frontal = Math.max(frontal, 2 * st.w * (st.yt - st.yb));
  for (let i = 0; i < ST.length - 1; i++) { swet += 0.5 * (P[i] + P[i + 1]) * (ST[i + 1].x - ST[i].x);
                                            vol += (A[i] + A[i + 1] + Math.sqrt(A[i] * A[i + 1])) / 3 * (ST[i + 1].x - ST[i].x); }
  let cowlL = 0;
  if (S.cowl && typeof S.cowl.secAt === 'function' && S.cowl.len > 0) {
    cowlL = S.cowl.len;
    const K = 8; let prevP = null, prevA = null;
    const cwW = genCowlWidths(S);                  // CABIN-CRAFT: the drawn firewall's width by level (null = as before)
    for (let i = 0; i <= K; i++) {
      const c = S.cowl.secAt(1 - i / K);          // t 1 = the nose, 0 = the firewall
      const ww = cwW ? { top: cwW.top + (1 - cwW.top) * c.t, bot: cwW.bot + (1 - cwW.bot) * c.t } : null;
      const pc = per(c.halfW, c.yHi - c.yLo, 2.5, 2.5, ww), ac = area(c.halfW, c.yHi - c.yLo, 2.5, 2.5, ww);
      if (prevP != null) { swet += 0.5 * (prevP + pc) * (cowlL / K); vol += (prevA + ac + Math.sqrt(prevA * ac)) / 3 * (cowlL / K); }
      prevP = pc; prevA = ac;
    }
  }
  return { swet, L: (ST[ST.length - 1].x - ST[0].x) + cowlL, frontal, vol };
}

// Body-axis CdA for the two fuselage blobs. Coefficients calibrated so the
// Cub's own geometry reproduces its hand-tuned [0.55, 0.8, 0.8] / [0, 0.5, 0.5]:
// 0.57 on forward side area, 0.31 aft (the aft body is tapered and cleaner,
// which is why the two are not the same number) — the CROSS-FLOW rows.
//
// THE AXIAL ROW IS A BUILD-UP (PERF STUDY chantier 2, 2026-09-15). It was
// 0.75 x the greatest frontal area — one number fitted on the Cub, paid by
// every construction alike, and it did not discriminate: the RV-alike (a
// cantilever alloy low-wing with a bubble and spats) cruised at 194 km/h
// where the type does 310, carrying a Cub's drag; on the joined cabins it
// read 1.5 m2 on a 172. Now:
//   body       wetted area x the skin's own cdWet (GEN_MATERIALS, by
//              construction) x Raymer's body form factor (1 + 60/f^3 +
//              f/400 on the fineness ratio) x a slab-side penalty on the
//              crown rows (Hoerner: a box section runs ~10 % over a round)
//   cool       the engine's cooling drag, by what the spec knows of it
//              (GEN_DRAG.kCool per kW of heat rejected: a pressure cowl, a
//              ducted radiator, a turbine's inlet) plus the cylinders that
//              stand OUTSIDE the cowl at a bare block's Cd, and a radial's
//              wall of cylinders bare or behind a ring (registry `layout`)
//   screen     the windscreen: an open cockpit's heads in the wind, a flat
//              screen's step (taller where the cowl deck is low), a blown
//              hood's fairing (cabin.canopy.style, the tile's own word)
//   junct      wing-body and tail junctions (Hoerner's interference, per
//              junction; a low wing without a fillet pays more, a strutted
//              high wing less)
//   exh        the exhaust stacks
//   gear       the undercarriage and the lift struts, ADDED as they are
//              (genGearCdA) — no reference gear subtracted: the body row no
//              longer contains a Cub's bare wheels
//   brace      the truss (cabane, interplane, wires: genParams, unchanged)
// ONE free constant: tubeFabric's cdWet, solved so the stock aeroplane's
// body row reads what the fiche calibrated; the other rows are literature
// and the clean cards check them (GATE DRAG). The pieces are published as
// gen.drag for the plaque and the study.
// DRAG-SCALE (2026-11-09): a cowled radial's cooling constant, a Townend ring's to a NACA cowl's by the cowl's chord
// over the engine's diameter (GEN_DRAG.kCool; a spec without the cage's cowl length reads as a ring, as before)
function radialCowlK(K, S) {
  const len = S.cage && +S.cage.cw_cowlLen, E = S.engBox;
  if (!(len > 0) || !E || !(E.cylReach > 0) || K.radialNaca == null) return K.radialRing;
  const t = Math.min(1, Math.max(0, (len / (2 * E.cylReach) - K.ringLD) / (K.nacaLD - K.ringLD)));
  return K.radialRing + t * (K.radialNaca - K.radialRing);
}
// DRAG-SCALE (2026-11-09): the skin-friction factor of a body or a chord of length L against the calibrated length
// lCal (GEN_DRAG.reynolds): 1 up to lCal, Schlichting's turbulent Cf ratio beyond
function genReK(L, lCal) {
  const R = GEN_DRAG.reynolds;
  if (!R || !(L > lCal)) return 1;
  const cf = l => 0.455 / CORE_MATH.pow(Math.log10(R.vRef * l / R.nu), 2.58);
  return cf(L) / cf(lCal);
}
// ENGINE COOLING (ENGINE-COOLING, futureDesigns/ENGINE-COOLING-2026-11.md; GEN_COOL's header in 60_gen_spec says what
// each constant is). Pure, no sim: the heat (genEngineThermo) -> the air it needs (Q = mdot cp dT) -> the air the drawn
// geometry passes -> a MARGIN per case (the hot-day climb, the taxi, the cruise), and the cooling DRAG from the momentum
// the air loses (CdA = 2 mdot (1 - r) / rho V).
// THE AIR PASSED (ENGINE-COOLING 3, the user 12 Nov: "if you recalibrate something, that should be your coefficients
// around the opening or the geometry of the opening"): three resistances IN SERIES - the drawn inlet (ivr rho V A_in: a
// small inlet runs near its best velocity ratio), the engine's own passages (its fins and baffles: `passages` x the air
// its hot climb needs, at that climb's inlet speed - an engine is built to be cooled; past that the air spills round the
// cowl), and a drawn outlet (ivr rho V A_out / outRatio) - mdot = 1 / sqrt(sum 1 / mdot_i^2). The cylinder heads in the
// wind pass beside it (kappaBare rho V A_heads).
// WHAT IS READ: spec.cooling (the join's measurement of the drawn cowl, m2: `face` the front apertures net of the
// spinner, `scoop` the scoop's open mouth and `scoopRev` its facing, `scoopAlt` its mouth at the other end, `nacInlet` a
// nacelle cone's inlet, `exit` the lowered bottom, `gills` the side gills, `headsOut` / `headsAll` the cylinders' frontal
// outside the drawn skin / in all, `units` each engine unit's cowl: turned round (aft), its area factor, its scoop turned
// on its own), the cage's wing radiators (rad* rows), the engine's facing (engAt.pushes). The cowl's +z faces the
// propeller: on a tractor the face apertures take the air in, on a pusher they face aft and let it out.
// THREE ANSWERS (`kind`): 'bare' - no cowl, the engine in the wind: its heads alone (headsAll); 'legacy' - a cowled spec
// nobody measured (a headless build, an old fiche): no margin, today's GEN_DRAG.kCool; 'measured' - the model.
// EVERY ENGINE ON THE BODY is judged (a push-pull's nose and rear: the rear one wears the nose cowl turned round); the
// answer is the worst one's, its drag the sum. Wing and pylon nacelles all wear one cowl: engine 0 speaks for them.
//   o.VClimb, o.VCruise  EAS, m/s (the aeroplane's own: GEN_VRATIO x Vs at build, def.params.ap after)
function genHeadsFrontal(S) {
  const E = S.engBox, cw = S.cowl || {}, covers = cw.covers || {};
  const PP = S.pplant || POWERPLANTS[((S.engines && S.engines[0]) || {}).type] || POWERPLANTS.a65_sensenich74;
  const eng = (PP && PP.engine) || {};
  const th = genEngineThermo(eng);
  const cowlOn = S.cage && S.cage.cowlOn != null ? !!+S.cage.cowlOn : cw.on !== false;
  if (!E || eng.layout === 'radial' || eng.aspiration === 'electric' || th.family === 'turbine' || th.cooling === 'liquid' ||
      (cowlOn && covers.sides)) return 0;
  const at = cw.atEngine || {};
  const out = Math.max(0, E.cylReach - (cowlOn && at.halfW > 0 ? at.halfW : E.halfW));
  return 2 * out * (2 * E.cylR) * 2;                    // both banks, each bank's reach x its height
}
// the body's engines (a nose, a pusher), by their index in engAt; none: engine 0 speaks for every nacelle
function genCoolBodyEngines(S) {
  const ks = (S.engAt || []).map((e, i) => e && (e.mount === 'nose' || e.mount === 'pusher') ? i : -1).filter(i => i >= 0);
  return ks.length ? ks : [0];
}
// ONE WING RADIATOR'S MOUTH, m2 (ENGINE-COOLING 5; the wing's rows, metres): the open area inside the inlet's rolled lip,
// as tools/_cage_wing.js draws the duct - a rounded rectangle under the skin, its lower corners rounded (r = min(0.42 d,
// 0.45 hw)), the inlet ring 0.82 of the duct's depth + 2 cm, the lip 0.84 of it less 5 mm deep and 0.94 x 0.86 of the
// half-width wide. `W` the duct's width (radW), `H` its depth under the skin (radH). KEEP IT WITH THE DRAWING
function genRadMouth(W, H) {
  if (!(W > 0) || !(H > 0)) return 0;
  const hw = 0.5 * W * 0.94 * 0.86, d = (0.82 * H + 0.02) * 0.84 - 0.005;
  if (!(d > 0)) return 0;
  const r = Math.max(0.005, Math.min(0.42 * d, 0.45 * hw));
  return Math.max(0, 2 * hw * d - (2 - Math.PI / 2) * r * r);
}
// THE COOLING CLIMB'S SPEED (ENGINE-COOLING 5): FAR 23.1043 cools at the speed for the best rate of climb - not the
// autopilot's 1.38 Vs, which is a light aeroplane's and put a Spitfire-alike's climb at 37 m/s (its pilot's notes climb
// at 185 mph). The speed of the most excess power on the hot day, from the aeroplane's own thrust law (the solver's:
// a governed propeller's disc, else Tstatic - kV2 V^2, at the climb rating and the hot day's density) and its own
// parabolic polar (its measured L/D and aspect ratio). EAS, m/s; null when the sheet cannot say
function genCoolVy(def) {
  const g = def && def.params && def.params.gen, S = def && def.spec;
  if (!g || !S || !(g.W > 0) || !(g.Sw > 0) || !(g.LD > 0) || !(g.AR > 0)) return null;
  const EN = (S.engines && S.engines[0]) || {}, PP = S.pplant || POWERPLANTS[EN.type];
  const eng = (PP && PP.engine) || {}, PR = (def.params && def.params.prop) || (PP && PP.prop) || {};
  const nE = (def.params && def.params.nEngines) || 1, EF = (GEN_COOL.engines || {})[EN.type] || {};
  const HOT = makeAtmos({ dISA: GEN_COOL.hot.dISA }), h = GEN_COOL.hot.h, rho = HOT.rho(h), sig = HOT.sigma(h);
  const asp = eng.aspiration || 'na', crit = (asp === 'turbo' || asp === 'super') && eng.critAlt > 0 ? ATMOS_ISA.sigma(eng.critAlt) : 1;
  const P = (eng.powerW || 0) * (EF.climbK || 1) * atmosPowerRatio(sig, asp, eng.flatK || 1, crit);
  const D = PR.D || 1.8, Ad = Math.PI * D * D / 4;
  const T = V => PR.cs && PR.cs.T0 > 0 && typeof genPropDiscT === 'function'
    ? Math.min(PR.cs.T0 * rho / RHO, genPropDiscT(P, Ad, V, PR.cs.etaB, rho))
    : Math.min(Math.max(0, ((PR.Tstatic || 0) - (PR.kV2 || 0) * V * V) * rho / RHO), PR.Pcap > 0 ? PR.Pcap * (P / Math.max(1, eng.powerW || 0)) / Math.max(1, V) : Infinity);   // (the solver's Pcap, GLIDERS WS-524)
  const k = 1 / (Math.PI * 0.8 * g.AR), Vmd = Math.sqrt(2 * g.W / (rho * g.Sw)) * Math.sqrt(2 * k * g.LD);
  let best = -Infinity, Vy = null;
  for (let V = Math.max(5, 0.6 * Vmd); V <= 4 * Vmd; V += 0.25) {
    const Dr = g.W / (2 * g.LD) * ((V / Vmd) * (V / Vmd) + (Vmd / V) * (Vmd / V));
    const ex = (T(V) * nE - Dr) * V;
    if (ex > best) { best = ex; Vy = V; }
  }
  return Vy != null && best > 0 ? Vy * Math.sqrt(sig) : null;
}
function genCoolOpen(S, k) {
  const K = GEN_COOL, cg = S.cage || {}, cw = S.cowl || {};
  const cowlOn = S.cage && S.cage.cowlOn != null ? !!+S.cage.cowlOn : cw.on !== false;
  const EA = S.engAt || [], ki = k > 0 ? k : 0;
  const at = EA[ki] || EA[0] || {};
  const pushes = !!at.pushes;
  const nEng = Math.max(1, (S.engines && S.engines.length) || 1);
  // the engines whose cooling the BODY row pays: those on the body (a nose, a pusher); a wing or pylon nacelle's is in
  // the nacelle rule's 0.30 x frontal ("cylinders, radiator, exhaust, the lot"), and the per-kW term before this charged
  // one engine whatever the count - so one at least, as it did
  const nBody = Math.max(1, EA.filter(e => e && (e.mount === 'nose' || e.mount === 'pusher')).length);
  // the wing radiators (27 Oct): a ducted radiator's mouth under each wing (or one and an oil cooler) - the duct is drawn
  // with its exit flap, so its outlet is the duct's own; shared between the engines when there are several
  // (ENGINE-COOLING 5: the radiator rows are the WING's - the wing panel draws in metres (wgSpan is the span), not in the
  // cage's planeScale'd units: the mouths were scaled by planeScale^2, 0.555 of their drawn area)
  const rm = Math.round(+cg.radMode || 0);
  // (ENGINE-COOLING 5: each mouth as the wing layer draws it, genRadMouth; the oil cooler is the same duct x radOilK)
  const W0r = Math.max(0, +cg.radW || 0), H0r = Math.max(0, +cg.radH || 0), oilK = Math.max(0, +cg.radOilK || 0.55);
  const mouth = genRadMouth(W0r, H0r);
  const radA = rm === 1 ? 2 * mouth : rm === 2 ? mouth + genRadMouth(oilK * W0r, oilK * H0r) : 0;
  const parts = [];
  const C0 = S.cooling && typeof S.cooling === 'object' ? S.cooling : null;
  const n = v => Math.max(0, +v || 0);
  // ENGUNITS E1: an engine with ITS OWN cowl brings its own openings (units[k].own), one whose own choice is no cowl is
  // bare (units[k].bare); neither (every build before) is the aeroplane's one cowl, as below
  const U = (C0 && Array.isArray(C0.units) && C0.units[ki]) || {}, C = C0 && U.own ? Object.assign({}, C0, U.own) : C0;
  // the heads in the wind: measured against the drawn skin when the join could (headsOut / headsAll), else the
  // generator's own reach against its cowl loft (genHeadsFrontal)
  if (U.bare || (!cowlOn && !U.own)) return { kind: 'bare', k: ki, pushes, nEng, nBody, inA: 0, outA: 0, radA: radA / nEng, exitSized: true, parts,
                        bareA: C && C.headsAll != null ? n(C.headsAll) : genHeadsFrontal(S) };
  if (!C) return { kind: 'legacy', k: ki, pushes, nEng, nBody, inA: 0, outA: 0, bareA: 0, radA: radA / nEng, exitSized: true, parts };
  // this engine's unit: its cowl's area factor (a clone scaled to another kind of face) and its scoop turned on its own
  const kf = +U.k > 0 ? +U.k : 1, turned = !!+U.turned;
  let inA = 0, outA = 0;
  const put = (A, faces, what) => { if (!(A > 0)) return; parts.push({ what, A, faces }); if (faces === 'fwd') inA += A; else outA += A; };
  put(kf * n(C.face), pushes ? 'aft' : 'fwd', 'the cowl\'s front openings');
  // a scoop's mouth faces the cowl's +z (the propeller) unless it is turned round (on this unit: cw_scoopAft)
  const rev = turned ? !+C.scoopRev : !!+C.scoopRev;
  put(kf * n(turned ? C.scoopAlt : C.scoop), rev === pushes ? 'fwd' : 'aft', 'the scoop');
  // WS-518: the scoop list's mouths that face the OTHER way from scoop 1 (the cowl layer's scoopOpp, absent on every card
  // before it): counted on the other side - on a pusher whose scoop 1 is turned into the air, an unturned pair is outlet
  put(kf * n(turned ? C.scoopOppAlt : C.scoopOpp), !rev === pushes ? 'fwd' : 'aft', 'the scoops facing the other way');
  // a nacelle cone's inlet faces -z: the flight on a pusher, aft on a tractor
  put(kf * n(C.nacInlet), pushes ? 'fwd' : 'aft', 'the nacelle\'s inlet');
  // the lowered bottom's crescent and the gills' hoods open towards the cowl's FIREWALL end: aft on a tractor (the way
  // out), into the flight on a pusher, whose cowl is turned round (ENGINE-COOLING 3: there they are inlets, and a
  // pusher's way out is its face, round the spinner at the propeller's end)
  put(kf * n(C.exit), pushes ? 'fwd' : 'aft', 'the lowered bottom (the exit)');
  put(kf * n(C.gills), pushes ? 'fwd' : 'aft', 'the gills');
  const bareA = C.headsOut != null ? n(C.headsOut) : genHeadsFrontal(S);
  // WHICH OUTLET IS THE WAY OUT (ENGINE-COOLING 3; the user 12 Nov on the side gills, "the shark fins"): a tractor's
  // cowl always has its exit at the firewall end, sized for you until the lowered bottom (the exit gap) draws it - the
  // gills, an aft-facing scoop or cone ADD to it and never cap the air (a few small gills drawn used to become the only
  // way out); a pusher's way out is what faces aft (its face round the spinner, an unturned scoop)
  const capOut = pushes ? outA : kf * n(C.exit);
  return { kind: 'measured', k: ki, pushes, nEng, nBody, inA, outA, bareA, radA: radA / nEng, exitSized: !(capOut > 0), parts };
}
// ---- HEAT-NET (H1, * Engines · heat, 22 Dec 2026; plans/HEAT-SYSTEM-REVAMP-2026-12-22.md, GEN_RULES.heatNet) ----
// THE ENGINE BAY AS A SMALL AIR NETWORK. Every opening is an orifice between the bay and the outside air at ITS OWN local
// pressure, read from where it sits and which way it faces; the cylinders' fins a resistance in series between the inlets
// and the outlets. Each opening comes out an inlet or an outlet from its own pressure against the others'. No 'puller' or
// 'pusher' law: the propeller enters as a pressure field (an actuator disc), and what a tractor and a pusher do follows
// from where the openings sit against it. The cowl's own frame (the WS-520 openings, agreed with * Planes 22 Dec): x
// starboard, y up, z = 0 at the firewall end and +z towards the propeller, metres; the disc stands GEN_COOL.net.gap ahead
// of the propeller end. What the engine's mounting says is only which way the flight comes along that frame (u, the
// downstream direction): from +z on a tractor, from -z on a pusher whose cowl is turned round - geometry, not a preset.

// THE SOLVER (pure, for the gate), A FIXED SEQUENCE IN CLOSED FORM (the user, 22 Dec ~14:40: "Ok for a very simple
// network, but warning to performance, and non PQ linking and complex solving. Sequential approach please, fast,
// reliable."; the plan's 3.5b). o = { open: [{ A, n, Cd, p, rho }], kCore, rhoCore }:
//   1. each opening's outside pressure p_i (the caller: genHeatOpenP on the propeller's field);
//   2. WHICH SIDE OF THE FINS (H1d, 23 Dec): an opening carrying `side` (+1 ahead of the fins, the pressure plenum; -1
//      behind them, the drain) sits there - where it is on the cowl decides, so one big opening can no longer drag the
//      split towards its own pressure (table 4: an outlet added to a C172 could turn the others round); an opening
//      without one (the gate's bare networks) is still split at p_ref = the Cd A n-weighted mean of the p_i;
//   3. the inlets in parallel: their Cd A summed and their pressure the Cd A-weighted mean; the outlets the same;
//   4. ONE series flow through inlet, fins and outlet: m = sqrt(2 rho (p_in - p_out) / (1/(CdA_in)^2 + k + 1/(CdA_out)^2)),
//      0 when p_in <= p_out or a side is missing (no free way out); each opening carries its Cd A share of it.
// Three passes over the openings and nothing else: no loop that waits on a value, the same numbers bit for bit, `ops` the
// count of passes (3 n + 1). Returns m (+ into the bay), the drops across the inlets, the fins and the outlets, Pa.
function genHeatSolve(o) {
  const open = o.open || [], k = o.kCore > 0 ? o.kCore : 0, rho = o.rhoCore;
  let ops = 1, W = 0, Wp = 0;
  for (const B of open) { const w = B.Cd * B.A * (B.n || 1); W += w; Wp += w * B.p; ops++; }
  const pRef = W > 0 ? Wp / W : 0;
  let Wi = 0, Wip = 0, Wo = 0, Wop = 0;
  const sd = open.map(B => B.side > 0 ? 1 : B.side < 0 ? -1 : B.p > pRef ? 1 : B.p < pRef ? -1 : 0);
  open.forEach((B, i) => { const w = B.Cd * B.A * (B.n || 1); if (sd[i] > 0) { Wi += w; Wip += w * B.p; } else if (sd[i] < 0) { Wo += w; Wop += w * B.p; } ops++; });
  const pIn = Wi > 0 ? Wip / Wi : pRef, pOut = Wo > 0 ? Wop / Wo : pRef;
  const R = Wi > 0 && Wo > 0 ? 1 / (Wi * Wi) + k + 1 / (Wo * Wo) : Infinity;
  const m = pIn > pOut && isFinite(R) ? Math.sqrt(2 * rho * (pIn - pOut) / R) : 0;
  const mm = [];
  open.forEach((B, i) => { const w = B.Cd * B.A * (B.n || 1); mm.push(sd[i] > 0 ? m * w / Wi : sd[i] < 0 ? -m * w / Wo : 0); ops++; });
  const q = x => x * x / (2 * rho);
  return { m, mCore: m, pRef, pIn, pOut, CdAin: Wi, CdAout: Wo, m_i: mm, side: sd,
           dIn: Wi > 0 ? q(m / Wi) : 0, dEng: k * q(m), dOut: Wo > 0 ? q(m / Wo) : 0, ops };
}

// WHICH SIDE OF THE FINS AN OPENING FEEDS (H1d): +1 the pressure plenum ahead of them, -1 the drain behind - by where it sits
// along the flight (the fins at mid-cowl, GEN_COOL.net.finZ x the cowl's length), and for a mouth at the fins' own station
// (a scoop's default place) by which way it faces: into the flight -> ahead, else behind. A tractor's face and forward
// scoops feed the fins and its firewall end drains them; a pusher's turned cowl the other way round - the same law
// (uz from the mounting, geometry). An opening that names its own (o.dir 'in' / 'out', the cabin's heat) keeps it.
function genHeatSide(B, uz, L) {
  if (B.dir === 'in') return 1;
  if (B.dir === 'out') return -1;
  const K = GEN_COOL.net || {}, zf = (K.finZ != null ? K.finZ : 0.5) * L, tol = 0.05 * L;
  const s = -uz * (B.pos[2] - zf);                                 // + upstream of the fins along the flight
  if (s > tol) return 1;
  if (s < -tol) return -1;
  return (B.normal[2] * -uz) > 0.3 ? 1 : -1;                       // at the fins' station: a mouth into the flight feeds them
}

// THE PROPELLER'S PRESSURE FIELD (an actuator disc; pressures over the free stream's static, Pa): e = { V, rho, T, R, zd, uz }
// - V the free stream, rho its density, T the thrust, R the disc's radius, zd its station on the cowl's z, uz the
//   downstream direction along z (-1: the flight comes from +z, a tractor; +1: from -z, a pusher's turned cowl);
// - the induced velocity w from T = 2 rho A w (V + w); along the axis the flow is V + w (1 + d / sqrt(d^2 + R^2)), d the
//   distance downstream of the disc (Froude's disc: V far ahead, V + w at the disc, V + 2w far behind), inside the stream
//   tube's radius at d (continuity), with a soft edge 0.1 R wide;
// - behind the disc the total pressure carries the disc's jump T/A (a soft step 0.1 R thick), ahead of it the free
//   stream's; the static is the total less the local dynamic pressure: the inflow's SUCTION ahead of the disc, the
//   slipstream's higher total behind it, both from one law.
// Returns at(z, r) = { p, q, v }.
function genHeatField(e) {
  const V = Math.max(0, e.V), rho = e.rho, R = Math.max(0.05, e.R), A = Math.PI * R * R, T = Math.max(0, e.T);
  const w = T > 0 ? 0.5 * (-V + Math.sqrt(V * V + 2 * T / (rho * A))) : 0;
  const dP = T / A, q0 = 0.5 * rho * V * V;
  return (z, r) => {
    const d = (z - e.zd) * e.uz;
    const f = 1 + d / Math.sqrt(d * d + R * R);                   // 0 far ahead, 1 at the disc, 2 far behind
    const vax = V + w * f;
    const Rs = vax > 1e-9 ? R * Math.sqrt((V + w) / vax) : R;     // the stream tube through the disc
    const chi = Math.max(0, Math.min(1, (Rs + 0.05 * R - Math.abs(r)) / (0.1 * R)));
    const v = V + chi * w * f;
    const step = Math.max(0, Math.min(1, 0.5 + d / (0.1 * R)));
    const p0 = q0 + chi * step * dP;
    const q = 0.5 * rho * v * v;
    return { p: p0 - q, q, v };
  };
}

// THE OPENINGS, as the network takes them: spec.cooling.openings when the cowl layer writes it (WS-520 6b: { what, A, end,
// n, item, dir, pos, normal }; one item = the starboard mouth, mirrored to -x when n is 2), else today's fixed keys read
// as openings (face, scoop, the nacelle's inlet, the lowered bottom, the gills), each at its usual place and facing on
// the cowl. `cutout` (WS-522, the cowl's cut-outs, H4) and `ring` / `band` (WS-520, H1b) are openings like any other.
function genHeatOpenings(S, op) {
  const C = S.cooling && typeof S.cooling === 'object' ? S.cooling : {}, cw = S.cowl || {};
  const L = cw.len > 0 ? cw.len : 0.6, hw = cw.halfW > 0 ? cw.halfW : 0.3, hh = (cw.top > 0 ? cw.top : 0.3) + (cw.bot > 0 ? cw.bot : 0.3);
  const Rc = Math.sqrt(hw * hh / 2);                              // the cowl's equivalent radius
  const U = (Array.isArray(C.units) && C.units[op.k]) || {}, kf = +U.k > 0 ? +U.k : 1, turned = !!+U.turned;
  const n0 = v => Math.max(0, +v || 0);
  const nrm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  // where each kind sits and looks when the drawing gives no pos / normal (cowl frame)
  const AT = {
    face:     { pos: [0, 0, L], normal: [0, 0, 1], r: 0.5 * Rc },
    scoopFwd: { pos: [0, -Rc, 0.5 * L], normal: [0, 0, 1] },
    scoopAft: { pos: [0, -Rc, 0.5 * L], normal: [0, 0, -1] },
    nacInlet: { pos: [0, 0, 0], normal: [0, 0, -1], r: 0.5 * Rc },
    exit:     { pos: [0, -Rc, 0], normal: [0, 0, -1] },
    ring:     { pos: [0, -Rc, 0], normal: [0, 0, -1] },
    band:     { pos: [Rc, 0, 0], normal: nrm([1, 0, -1]) },
    gills:    { pos: [Rc, 0, 0.1 * L], normal: nrm([0.5, 0, -0.87]), dir: 'out' },
    cutout:   { pos: [Rc, 0, 0.5 * L], normal: [1, 0, 0] },
    cabinHeat:{ pos: [0, 0.5 * Rc, 0], normal: [0, 0, -1], dir: 'out' },
  };
  const list = [];
  const add = (what, A, n, base, o) => {
    if (!(A > 0)) return;
    const pos = o && Array.isArray(o.pos) ? o.pos.map(Number) : base.pos, normal = nrm(o && Array.isArray(o.normal) ? o.normal.map(Number) : base.normal);
    const r = o && Array.isArray(o.pos) ? Math.hypot(pos[0], pos[1]) : (base.r != null ? base.r : Math.hypot(pos[0], pos[1]));
    // (H1e, the user 23 Dec: "Be generous with the gills. Do not require that they face any direction for extracting":
    // a gill plate always drains the fins, whatever way it is drawn or listed)
    list.push({ what, A, n: n > 0 ? n : 1, pos, normal, r, gill: what === 'gills',
                dir: what === 'gills' ? 'out' : (o && o.dir) || base.dir || null, item: o && o.item != null ? o.item : null });
  };
  // THE LIST AND THE FIXED KEYS, KIND BY KIND (WS-520 6b + WS-522): an entry of spec.cooling.openings (unit 0's sizes, scaled
  // by the unit's area factor) or of units[k].openings (that unit's own sizes) stands for its KIND - a kind the list
  // names is never read from the fixed keys too (never both); a kind it does not name still is. So Garage's cut-outs
  // (kinds of their own) add to today's face / scoop / ring, and Planes' full scoop list replaces the scoop keys.
  const OPu = Array.isArray(U.openings) ? U.openings : null, OP = OPu || (Array.isArray(C.openings) ? C.openings : []);
  const named = new Set(OP.map(o => o && o.what));
  for (const o of OP) {
    if (!o || typeof o !== 'object') continue;
    const base = AT[o.what] || (o.what === 'scoop' ? (o.end === 'firewall' ? AT.scoopAft : AT.scoopFwd) : o.end === 'prop' ? AT.face : AT.exit);
    add(o.what, (OPu ? 1 : kf) * n0(o.A), +o.n || 1, base, o);
  }
  if (!named.has('face')) add('face', kf * n0(C.face), 1, AT.face);
  const rev = turned ? !+C.scoopRev : !!+C.scoopRev;
  if (!named.has('scoop')) {
    add('scoop', kf * n0(turned ? C.scoopAlt : C.scoop), 1, rev ? AT.scoopAft : AT.scoopFwd);
    // (WS-518: the scoop list's mouths facing the other way from scoop 1 - the cowl layer's scoopOpp, absent before it)
    add('scoop', kf * n0(turned ? C.scoopOppAlt : C.scoopOpp), 1, rev ? AT.scoopFwd : AT.scoopAft, { item: 1 });
  }
  if (!named.has('nacInlet')) add('nacInlet', kf * n0(C.nacInlet), 1, AT.nacInlet);
  // (H1b: a measured ring holds the lowered bottom - the exit strip is inside it, never counted twice; a unit's own
  // ring and band are already its own size, the cowl's are scaled by its area factor)
  // (H1f: a ring MEASURED AT 0 holds nothing - a nacelle cowl that runs on into its cone has no aft edge, coolRing writes
  // ring = band = 0 by its own rule, and its way out is the lowered bottom, cw_exitGap, measured as the exit strip (Garage,
  // WS-563 follow-up); on a cowl that has an aft edge a lowered bottom always makes the ring > 0, so reading the exit
  // only when the ring is 0 never counts it twice)
  const ringA = U.ring != null ? n0(U.ring) : C.ring != null ? n0(C.ring) : 0;
  const hasRing = ringA > 0 || named.has('ring');
  if (!hasRing && !named.has('exit')) add('exit', kf * n0(C.exit), 1, AT.exit);
  if (hasRing && !named.has('ring')) add('ring', U.ring != null ? n0(U.ring) : kf * n0(C.ring), 1, AT.ring);
  if (!named.has('band')) add('band', U.band != null ? n0(U.band) : kf * n0(C.band), 1, AT.band);
  // (H1e: the gills' WHOLE PLATE when the cowl layer measured it - "consider the whole plate area as an extraction
  // surface" - else the slots as before)
  if (!named.has('gills')) add('gills', kf * n0(+C.gillsPlate > 0 ? C.gillsPlate : C.gills), 1, AT.gills);
  return { list, L, Rc };
}

// ONE OPENING'S OUTSIDE PRESSURE: the local static + the local dynamic pressure x Cp by facing. c = how much the mouth
// looks into the local flow (1 into it, 0 flush, -1 aft): into it, Cp rises to etaR (the ram); aft, it falls to the
// base pressure; flush, the surface's own (the cowl's shoulder at the propeller end, else the mid-body), the gills' hoods
// adding their suction
// H1c: THE FINS' PRESSURE DROP an engine needs at the makers' condition (GEN_COOL.net, its comment): its own row's figure,
// else the air-cooled law off Lycoming's O-320 anchor by power per cylinder, else the liquid radiator's; { dp Pa, src }
function genHeatDpNeed(EN, eng, path, EF) {
  const KN = GEN_COOL.net || {};
  if (EF && EF.dpNeed > 0) return { dp: EF.dpNeed, src: 'maker' };
  if (path === 'liquid') return { dp: KN.dpLiquid > 0 ? KN.dpLiquid : KN.dpNeed, src: 'liquid' };
  const custom = !!(EN && EN.custom);
  const row = custom || typeof GEN_DRIVE === 'undefined' ? {} : (GEN_DRIVE.eng[genEngineRowKey(GEN_DRIVE.eng, EN && EN.type, eng)] || {});
  const fam = typeof GEN_DRIVE !== 'undefined' ? GEN_DRIVE.famCyl : { four: 4, two: 2 };
  const cyl = (custom && eng.cyl > 0 ? eng.cyl : row.cyl) || (eng.layout === 'radial' ? 7 : fam[eng.family] || 4);
  if (!(eng.powerW > 0) || !(KN.dpRef > 0)) return { dp: KN.dpNeed, src: 'default' };
  // (H1f: below the knee the law's own shape; above it, flattened to NACA ARR 3H16's R-1830 - GEN_COOL.net's notes)
  const w = eng.powerW / cyl, knee = KN.cylKnee > 0 && w > KN.cylKnee;
  const dp = knee ? KN.dpRef * CORE_MATH.pow(KN.cylKnee / KN.cylRef, KN.dpExp) * CORE_MATH.pow(w / KN.cylKnee, KN.dpExpHi || 0)
                  : KN.dpRef * CORE_MATH.pow(w / KN.cylRef, KN.dpExp);
  return { dp, src: 'law', cyl, rated: true };
}
function genHeatOpenP(B, at, uz, K, L) {
  const flush = (B.pos[2] > 0.7 * L ? K.cpShoulder : K.cpFlush) + (B.gill ? K.cpGill : 0);
  if (B.gill) return at.p + at.q * flush;                         // (H1e: a gill plate extracts whatever its facing - its skin's suction + the gills')
  const c = -B.normal[2] * uz;
  const cp = c >= 0 ? flush + (K.etaR - flush) * c * c : flush + (K.cpBase - flush) * (-c);
  return at.p + at.q * cp;
}
function genCooling(S, o) {
  const ks = genCoolBodyEngines(S);
  const per = ks.map(k => genCoolingOne(S, o, k));
  const oo = o || {};
  // the worst engine answers; the drag is every body engine's (wing nacelles: engine 0's alone, as the body row always
  // paid one)
  let w = per[0];
  for (const p of per) if (p.hot && w.hot && p.hot.margin < w.hot.margin) w = p;
  const out = Object.assign({}, w);
  if (per.length > 1) {
    out.cdA = per.reduce((s, p) => s + (p.cdA || 0), 0);
    out.engines = per.map(p => ({ k: p.k, pushes: p.pushes, margin: p.hot ? p.hot.margin : null, limit: p.hot ? p.hot.limit : null }));
  }
  // HEAT-NET ADVISORY (GEN_RULES.heatAdvice, the user 23 Dec): the network's verdict BESIDE today's, never instead of it -
  // at the bench only (no cockpit case), on its own copy; nothing above reads it
  if (GEN_RULES.heatAdvice && !GEN_RULES.heatNet && oo.net == null && !oo.at && out.hot && out.kind === 'measured') {
    const A = genCooling(S, Object.assign({}, oo, { net: true })), H = A.hot;
    if (H && H.net) out.advice = genHeatAdvice(A);
  }
  return out;
}
// the advisory's few words: the hot climb's margin and what binds, the taxi's, the fins' drop and where it came from, and
// the hint (what a drawing would change - an outlet at the right end, the inlets, or nothing a hole can do)
// HEAT-NET ADVISORY, THE KEY STAYS (the user 23 Dec: "advisory only for now"): the keys the join measures for the new air
// model alone - the ring, the gap's band, the gill plate (the whole cowl's and each unit's own). While GEN_RULES.heatNet
// is off no certified number reads them (today's law never does), so the certificate store's key (genCertKeySpec) leaves
// them out and a build keeps its stored certificate; the fixtures that compare a joined spec to master's drop them the
// same way, through this one function (GATE STOL found the key moving on the six validated builds, heatnet-8)
const GEN_HEAT_ADVICE_KEYS = ['ring', 'band', 'gillsPlate'];
function genHeatAdviceOff(cooling) {
  if (!cooling || typeof cooling !== 'object' || GEN_RULES.heatNet) return cooling;
  const drop = o => { const v = Object.assign({}, o); for (const k of GEN_HEAT_ADVICE_KEYS) delete v[k]; return v; };
  const c = drop(cooling);
  if (Array.isArray(c.units)) c.units = c.units.map(u => u && typeof u === 'object' ? drop(u) : u);
  return c;
}
function genHeatAdvice(A) {
  const K = GEN_COOL, H = A.hot, r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
  const m = H.margin, ok = m >= K.pass, fin = v => v != null && isFinite(v);
  let hint = '';
  if (!ok) {
    if (H.limit === 'engine') hint = 'the fins bind (' + Math.round(H.net.dpNeed) + ' Pa across them, ' + H.net.dpSrc + '): more openings will not do it - a faster cooling climb or a gentler engine';
    else if (H.limit === 'outlet') hint = (!(H.flow > 0) ? 'no way out for the air: ' : 'the way out is too small' + (fin(H.outPass) ? ' (about ' + r3(H.outPass) + ' m2 needed)' : '') + ': ') +
      'add gills - their whole plate extracts, whichever way they face - or ' + (A.pushes ? 'open the face round the spinner (a pusher\'s way out)' : 'lower the cowl\'s bottom at the firewall end');
    else hint = 'the inlets are too small' + (fin(H.inPass) ? ': about ' + r3(H.inPass) + ' m2 facing the air' : '');
  }
  return { margin: r2(m), limit: H.limit, level: m < K.pass ? 'fail' : m < K.warn ? 'warn' : 'pass', taxi: A.taxi ? r2(A.taxi.margin) : null,
           dpNeed: Math.round(H.net.dpNeed), dpSrc: H.net.dpSrc, hint };
}
function genCoolingOne(S, o, k) {
  const K = GEN_COOL, oo = o || {};
  const EN = (S.engines && S.engines[0]) || {};
  const PP = S.pplant || POWERPLANTS[EN.type] || POWERPLANTS.a65_sensenich74;
  const eng = (PP && PP.engine) || {};
  const th = genEngineThermo(eng);
  const path = th.family === 'turbine' ? 'turbine' : th.family === 'electric' ? 'electric' : th.cooling;
  const op = genCoolOpen(S, k);
  const kW = (eng.powerW || 0) / 1000, D = (S.prop && S.prop.D) || (PP.prop && PP.prop.D) || 1.8;
  const Adisc = Math.PI * D * D / 4;
  const asp = eng.aspiration || 'na';
  const crit = (asp === 'turbo' || asp === 'super') && eng.critAlt > 0 ? ATMOS_ISA.sigma(eng.critAlt) : 1;
  // the heads' air: a bare engine's (any piston: its cylinders, its radiator, in the wind); a cowled one's air-cooled
  // heads only (a liquid head's barrel is not what the cowl is sized for)
  const bareA = op.kind === 'bare' ? (path === 'turbine' || path === 'electric' ? 0 : op.bareA) : (path === 'air' ? op.bareA : 0);
  const out = { kind: op.kind, k: op.k, path, coolKW: th.coolKW, pushes: op.pushes, nEng: op.nEng,
                inA: op.inA + op.radA, outA: op.outA, bareA, radA: op.radA, exitSized: op.exitSized, parts: op.parts };
  const NETON = oo.net != null ? !!oo.net : GEN_RULES.heatNet;    // (o.net: the advisory's own solve, GEN_RULES.heatAdvice)
  if (NETON && op.kind === 'measured') out.exitSized = false;   // (HEAT-NET: no outlet is sized for you)
  if (op.kind === 'legacy' && !(op.radA > 0)) return out;
  if (op.kind === 'legacy') out.kind = 'measured';                // the radiators are measured whatever the cowl
  const duct = op.radA > 0 && op.radA >= op.inA;                  // the air goes through a radiator duct
  const r = duct ? K.r.duct : K.r.cowl;
  // (ENGINE-COOLING 5: the engine's own coolant limit and climb rating, GEN_COOL.engines)
  const EF = (K.engines || {})[EN.type] || {}, Tlim = EF.Tlim > 0 ? EF.Tlim : K.path[path].Tlim, climbK = EF.climbK > 0 ? EF.climbK : 1;
  const dT = Tamb => K.path[path].eps * (Tlim - Tamb);
  // the inlet's speed: the true airspeed plus the slipstream's share (a nose inlet behind the roots), from the actuator
  // disc at the thrust eta x P / V; a pusher's inlets are ahead of it, but its prop SUCKS on the outlet (GEN_COOL.suck:
  // the pressure the air is driven by grows, the flow with its root); the ground keeps its own inflow law
  const slip = (Pw, V, rho) => {
    const T = K.etaClimb * Pw / Math.max(1, V);
    return (1 + Math.sqrt(1 + 2 * T / (rho * Adisc * V * V))) / 2;
  };
  const air = (A, h, pFrac, Veas, ground) => {
    const rho = A.rho(h), sig = A.sigma(h), Tc = A.T(h) - 273.15;
    const pr = pFrac * atmosPowerRatio(sig, asp, eng.flatK || 1, crit);
    const Q = th.coolKW * pr * 1000;                              // W, per engine
    const need = Q / (K.cp * dT(Tc));
    let Vin;
    if (ground) {
      const P = pr * kW * 1000;
      const Ts = CORE_MATH.pow(K.FM * P, 2 / 3) * CORE_MATH.pow(2 * rho * Adisc, 1 / 3), vd = Math.sqrt(Ts / (2 * rho * Adisc));
      Vin = K.taxi.V + (op.pushes ? K.pushInflow : K.slip) * vd;
    } else {
      const V = Veas / Math.sqrt(sig), f = slip(pr * kW * 1000, V, rho);
      Vin = V * (op.pushes ? Math.sqrt(1 + K.suck * (f * f - 1)) : 1 + K.slip * (f - 1));
    }
    return { rho, Tc, Q, need, Vin };
  };
  const VC = oo.VClimb > 0 ? oo.VClimb : 30, VCr = oo.VCruise > 0 ? oo.VCruise : VC * 1.24;
  const HOT = makeAtmos({ dISA: K.hot.dISA });
  // THE ENGINE'S PASSAGES, an equivalent area (m2 at the free stream): `passages` x what its hot climb needs there
  const h0 = air(HOT, K.hot.h, climbK, VC, false);
  const Aeng = K.passages * h0.need / (h0.rho * h0.Vin);
  const inv2 = f => f > 0 && isFinite(f) ? 1 / (f * f) : (f === Infinity ? 0 : Infinity);
  // HEAT-NET (H1, GEN_RULES.heatNet; off = the series below, bit for bit): a measured cowl that is no radiator duct is
  // solved as the bay's air network. The fins' resistance from the pressure drop the makers give at the air the hot
  // climb needs (GEN_COOL.net.dpNeed: one figure until H1c gives each engine its own); no outlet is sized for you
  const KN = K.net || {};
  const NET = NETON && op.kind === 'measured' && !duct && path !== 'turbine' && path !== 'electric' ? genHeatOpenings(S, op) : null;
  // (H1c: the engine's own drop, genHeatDpNeed, at the air the HOT climb needs - the makers' installation figure is what
  // the airframe must give in its certification cooling test, judged corrected to the hot day; table 2 showed that setting it
  // at the standard day's smaller need counts the hot day twice)
  const DP = NET ? genHeatDpNeed(EN, eng, path, EF) : null;
  // (H1f: an air-cooled head's need x GEN_COOL.net.needAir, Lycoming's chart; the law's drop is the maker's at RATED
  // power, carried down the fins' square law to the hot climb's air - the air goes with the power, the drop with the air
  // squared - so at the hot climb it is dp x (Q_hot / Q_rated)^2; a maker's own figure and a radiator's stay as given)
  const nk = path === 'air' && KN.needAir > 0 ? KN.needAir : 1;
  const prHot = DP && DP.rated && th.coolKW > 0 ? Math.min(1, h0.Q / (th.coolKW * 1000)) : 1;
  const dpHot = DP ? DP.dp * prHot * prHot : 0;
  const kCore = NET && h0.need > 0 ? 2 * h0.rho * dpHot / (h0.need * nk * h0.need * nk) : 0;
  const uz = op.pushes ? 1 : -1;                                  // which way the flight comes along the cowl (its mounting)
  const netCase = (A, h, pFrac, Veas, ground, size) => {
    const rho = A.rho(h), sig = A.sigma(h), Tc = A.T(h) - 273.15;
    const pr = pFrac * atmosPowerRatio(sig, asp, eng.flatK || 1, crit);
    const Q = th.coolKW * pr * 1000, need = nk * Q / (K.cp * dT(Tc)), P = pr * kW * 1000;
    const V = ground ? K.taxi.V : Veas / Math.sqrt(sig);
    const T = ground ? CORE_MATH.pow(K.FM * P, 2 / 3) * CORE_MATH.pow(2 * rho * Adisc, 1 / 3) : K.etaClimb * P / Math.max(1, V);
    const F = genHeatField({ V, rho, T, R: D / 2, zd: NET.L + KN.gap, uz });
    const base = NET.list.map(B => ({ A: B.A, n: B.n, Cd: KN.Cd, rho, p: genHeatOpenP(B, F(B.pos[2], B.r), uz, KN, NET.L), side: genHeatSide(B, uz, NET.L) }));
    const Vin = F(NET.L, 0.5 * NET.Rc).v, Vh = F(0.5 * NET.L, NET.Rc).v;
    const bare = K.kappaBare * rho * Vh * bareA;
    const sol = genHeatSolve({ open: base, kCore, rhoCore: rho }), flow = sol.m, pass = flow + bare;
    // what binds: the largest drop - across the inlets, the fins or the outlets (none drawn: that side)
    const limit = !(sol.CdAout > 0) ? 'outlet' : !(sol.CdAin > 0) ? 'inlet'
      : sol.dOut >= sol.dIn && sol.dOut >= sol.dEng ? 'outlet' : sol.dEng > sol.dIn ? 'engine' : 'inlet';
    const r = { rho, oatC: Tc, Q: Q / 1000, dT: dT(Tc), need, pass, flow, bare, margin: need > 0 ? pass / need : Infinity, Vin, limit,
                inNeed: null, inPass: null, outNeed: null, outPass: null,
                net: { pRef: sol.pRef, pIn: sol.pIn, pOut: sol.pOut, m: sol.m, ops: sol.ops, V, rho, dpNeed: dpHot, dpSrc: DP.src, needK: nk,
                       open: base.map((B, i) => ({ what: NET.list[i].what, A: B.A, n: B.n, p: B.p, m: sol.m_i[i], nz: NET.list[i].normal[2], side: sol.side[i] })) } };
    if (size) {
      // the inlets (or the outlets) as drawn x s that pass m x the need, in closed form: scaling one side keeps its mean
      // pressure (a weighted mean) and which openings are on it; its area then (Infinity: never, the rest binds)
      const sizeAt = (mul, side) => {
        const t = mul * need - bare; if (!(t > 0)) return 0;
        if (!(sol.pIn > sol.pOut) || !(sol.CdAin > 0) || !(sol.CdAout > 0)) return Infinity;
        const other = side > 0 ? 1 / (sol.CdAout * sol.CdAout) : 1 / (sol.CdAin * sol.CdAin);
        const rhs = 2 * rho * (sol.pIn - sol.pOut) / (t * t) - kCore - other;
        if (!(rhs > 0)) return Infinity;
        const cda = 1 / Math.sqrt(rhs), now = side > 0 ? sol.CdAin : sol.CdAout;
        const A0 = base.reduce((a, B, i) => a + (sol.side[i] === side ? B.A * B.n : 0), 0);
        return A0 * cda / now;
      };
      r.inNeed = sizeAt(1, 1); r.inPass = sizeAt(K.warn, 1); r.outNeed = sizeAt(1, -1); r.outPass = sizeAt(K.warn, -1);
    }
    return r;
  };
  const caseAt = (A, h, pFrac, Veas, ground, noSize) => {
    if (NET) return netCase(A, h, pFrac, Veas, ground, !noSize);
    const { rho, Tc, Q, need, Vin } = air(A, h, pFrac, Veas, ground);
    const fIn = K.ivr * rho * Vin * out.inA, fEng = rho * Vin * Aeng;
    const fOut = op.exitSized ? Infinity : K.ivr * rho * Vin * op.outA / K.outRatio;
    const rIn = inv2(fIn), rEng = inv2(fEng), rOut = inv2(fOut), sum = rIn + rEng + rOut;
    const flow = isFinite(sum) && sum > 0 ? 1 / Math.sqrt(sum) : 0;
    const bare = K.kappaBare * rho * Vin * bareA;
    const pass = flow + bare;
    // the inlet that would pass `m` x the need, the outlet sized for it (through the engine's passages); the outlet that
    // would, through the inlet AS DRAWN (Infinity: the inlet must grow first)
    const T = m => m * need - bare;
    const inAt = m => {
      const t = T(m); if (!(t > 0)) return 0;
      const rhs = 1 / (t * t) - rEng;
      return rhs > 0 ? 1 / Math.sqrt(rhs) / (K.ivr * rho * Vin) : Infinity;
    };
    const outAt = m => {
      const t = T(m); if (!(t > 0)) return 0;
      const rhs = 1 / (t * t) - rEng - rIn;
      return rhs > 0 ? K.outRatio / Math.sqrt(rhs) / (K.ivr * rho * Vin) : Infinity;
    };
    const inNeed = inAt(1), inPass = inAt(K.warn);
    return { rho, oatC: Tc, Q: Q / 1000, dT: dT(Tc), need, pass, flow, bare, margin: need > 0 ? pass / need : Infinity,
             Vin, inNeed, inPass, outNeed: outAt(1), outPass: outAt(K.warn),
             limit: rOut >= rIn && rOut >= rEng ? 'outlet' : rEng > rIn ? 'engine' : 'inlet' };
  };
  // the case the caller is IN (the cockpit's needle: o.at = { air: an atmosphere, h, pFrac, Veas, ground })
  if (oo.at && oo.at.air) {
    const a = oo.at;
    out.at = caseAt(a.air, a.h || 0, Math.max(0, Math.min(1, +a.pFrac || 0)), Math.max(0, +a.Veas || 0), !!a.ground, true);
    if (oo.atOnly) return out;
  }
  out.hot = caseAt(HOT, K.hot.h, climbK, VC, false);
  out.taxi = caseAt(HOT, K.hot.h, K.taxi.power, 0, true);
  out.cruise = caseAt(ATMOS_ISA, 0, K.cruisePower, VCr, false);
  out.Aeng = Aeng;
  if (op.kind === 'bare') { out.cdA = 0; out.margin = out.hot.margin; return out; }   // (a bare engine's drag: the heads term)
  // THE DRAG: the momentum of the air the geometry passes - with no outlet drawn, the outlet is SIZED FOR YOU to the hot
  // climb's need (the default every saved build reads: its drag follows what its engine needs, not how big its face is
  // drawn); a drawn outlet passes what the series passes; never less than the air it NEEDS (an engine starved of air
  // overheats - the margin says so - and does not fly faster for it). Net of the heads' air (the heads term bills it).
  // Equivalent free-stream areas (m2): the air over rho V_inlet
  const H = out.hot;
  const needEq = Math.max(0, H.need - H.bare) / (H.rho * H.Vin), flowEq = H.flow / (H.rho * H.Vin);
  const Aeff = NET ? needEq : op.exitSized ? needEq : Math.max(needEq, flowEq);
  // the cruise's dynamic pressure over the inlet's: the flow rides the slipstream, the momentum is lost on the free stream
  const fC = out.cruise.Vin / (VCr / Math.sqrt(ATMOS_ISA.sigma(0)));
  let cda = 2 * Aeff * fC * (1 - r);
  // HEAT-NET: the momentum each outlet loses at the cruise, D = sum m (V - Ve cos), Ve the jet through its mouth and cos
  // how much it points downstream (a jet aft gives some back; one blown sideways or forward loses all and more); never
  // less than the needed air's figure above (a starved engine overheats - its margin says so - and does not fly faster)
  if (NET && out.cruise.net) {
    const Nc = out.cruise.net, V = Nc.V;
    let Dn = 0;
    for (const B of Nc.open) if (B.m < 0) { const m = -B.m, Ve = m / (Nc.rho * KN.Cd * B.A * B.n); Dn += m * (V - Ve * B.nz * uz); }
    const q = 0.5 * Nc.rho * V * V;
    if (q > 0) cda = Math.max(cda, Math.max(0, Dn) / q);          // (the jet's own recovery is in Ve cos: no r here)
  }
  // MEREDITH: a radiator duct's heat as thrust, k M^2 Q at the cruise (a cowl gets none)
  let meredithN = 0;
  if (duct) {
    const V = VCr, M = V / ATMOS_ISA.a(0), q = 0.5 * ATMOS_ISA.rho(0) * V * V;
    meredithN = K.meredith * M * M * out.cruise.Q * 1000 / Math.max(1, V);
    cda = Math.max(0, cda - meredithN / q);
  }
  out.Aeff = Aeff; out.r = r; out.duct = duct; out.meredithN = meredithN;
  // one engine's; genCooling sums the body's (a single engine's body row: x nBody as it always was - one)
  out.cdA = ks1(S) ? cda * op.nBody : cda;
  out.margin = H.margin;
  return out;
}
// the body row's old count: one engine's cooling x nBody when ONE engine speaks for the body (a single, or wing
// nacelles: nBody 1); with several body engines genCooling sums them each once
function ks1(S) { return genCoolBodyEngines(S).length <= 1; }

// the plaque's few numbers (genShakedown's `cooling`): null for a cowled spec never measured
function genCoolSummary(def) {
  const S = def && def.spec, ap = (def && def.params && def.params.ap) || {};
  if (!S || typeof genCooling !== 'function') return null;
  const C = genCooling(S, { VClimb: genCoolVy(def) || ap.VClimb, VCruise: ap.VCruise });   // (the certificate's climb, genCoolVy)
  if (C.kind === 'legacy') return null;
  const r3 = v => Math.round(v * 1000) / 1000, r2 = v => Math.round(v * 100) / 100;
  // (ENGINE-COOLING 3: a bare engine's own figure - its heads in the wind)
  if (C.kind === 'bare') return { kind: 'bare', bareA: r3(C.bareA), needKgS: r2(C.hot.need), passKgS: r2(C.hot.pass),
                                  margin: r2(C.hot.margin), taxi: r2(C.taxi.margin) };
  return { kind: C.kind, pushes: C.pushes, inA: r3(C.inA), outA: C.exitSized ? null : r3(C.outA), bareA: r3(C.bareA),
           needA: r3(C.hot.inNeed), needKgS: r2(C.hot.need), passKgS: r2(C.hot.pass), margin: r2(C.hot.margin),
           taxi: r2(C.taxi.margin), cruise: r2(C.cruise.margin), cdA: r3(C.cdA), limit: C.hot.limit };
}

// THE OIL TEMPERATURE NOW (the cockpit's needle; display only - nothing in the solver reads it, and the power is not
// pulled back over the red line until the proposed rows are ruled): the hot side's rise grows as the air needed over the
// air passed, to the red line (GEN_COOL.oilRed) at exactly enough air. A bare engine reads as if it had twice the air
// it needs; an unmeasured cowl returns null (the needle keeps the 82 C it always showed). `at` as genCooling's o.at.
function genCoolOilC(S, at) {
  const K = GEN_COOL;
  const C = genCooling(S, { at, atOnly: true });
  if (C.kind === 'legacy' && !(C.radA > 0)) return null;
  const T = at.air.T(at.h || 0) - 273.15;
  const x = !C.at ? 0.5 : (C.at.pass > 0 ? Math.min(2, C.at.need / C.at.pass) : 2);
  const oil = Math.max(T + 20, T + (K.oilRed - T) * CORE_MATH.pow(x, 0.7));
  return { oilC: oil, margin: x > 0 ? 1 / x : Infinity };
}

function genFusCdA(S, fr, o) {
  const ST = fr.parts.ST;
  let frontal = 0, sFwd = 0, sAft = 0;
  for (const s of ST) frontal = Math.max(frontal, 2 * s.w * (s.yt - s.yb));
  // the nose and the cabin bays are the forward body: rings 0-2, or to the cabin's rear ring when a long cabin has
  // frames along it (G3504, 61_gen_frame iCabR; GEN_RULES.cabBayMax)
  const cabLen = S.cab && S.cab.len, iCR = (GEN_RULES.cabBayMax > 0 && cabLen > GEN_RULES.cabBayMax + 1e-6)
    ? Math.max(2, ST.findIndex(s => Math.abs(s.x - (S.cab.noseGap + cabLen)) < 1e-6)) : 2;
  for (let i = 0; i < ST.length - 1; i++) {
    const a = ST[i], b = ST[i + 1];
    const A = 0.5 * ((a.yt - a.yb) + (b.yt - b.yb)) * (b.x - a.x);
    if (i < iCR) sFwd += A; else sAft += A;
  }
  const D = GEN_DRAG, M = GEN_MATERIALS[S.material] || GEN_MATERIALS.tubeFabric;
  const wet = genFusSwet(S, ST);
  const dEq = Math.sqrt(4 * Math.max(1e-6, wet.frontal) / Math.PI);
  const f = Math.max(2, wet.L / Math.max(0.1, dEq));
  const FF = 1 + 60 / (f * f * f) + f / 400;
  const fu = S.fuse || {};
  const crown = 0.5 * ((fu.crownTop == null ? 0.72 : fu.crownTop) +
                       Math.min(1, (fu.crownSide == null ? 0.07 : fu.crownSide) / 0.6));
  const boxK = 1 + D.boxK * (1 - crown);
  const reK = genReK(wet.L, D.reynolds.lBody);
  // PHYSICS-AUDIT step 5 (2026-11-22; GEN_DRAG.hullK): a hull's step, chines and spray rails - the body row of a
  // fuselage that is the boat (gear.hull's measured lines, a hull or an amphibian on it)
  const hullK = D.hullK > 0 && S.gear && S.gear.hull && Array.isArray(S.gear.hull.sta) ? D.hullK : 1;
  let body = wet.swet * (M.cdWet || D.cdWetDefault) * FF * boxK * reK;
  if (hullK !== 1) body *= hullK;
  // the cooling, by the engine and its cowl
  const EN = (S.engines && S.engines[0]) || {};
  const PP = S.pplant || POWERPLANTS[EN.type] || POWERPLANTS.a65_sensenich74;
  const eng = (PP && PP.engine) || {};
  const th = genEngineThermo(eng);
  const electric = eng.aspiration === 'electric';
  const radial = eng.layout === 'radial';
  const cw = S.cowl || {}, covers = cw.covers || {};
  const cowlOn = S.cage && S.cage.cowlOn != null ? !!+S.cage.cowlOn : cw.on !== false;
  let cool = 0, heads = 0, radialWake = 0, radialOpen = 0;
  const none = typeof genUnpowered === 'function' && genUnpowered(S);   // (ENGINELESS: no engine to cool, no stacks)
  if (!electric && !none) {
    const k = th.family === 'turbine' ? D.kCool.turbine
            : th.cooling === 'liquid' ? D.kCool.liquid
            : radial ? (cowlOn ? radialCowlK(D.kCool, S) : D.kCool.radialBare) : D.kCool.pressureCowl;
    cool = k * th.coolKW;
    // PHYSICS-AUDIT step 5 (2026-11-22; GEN_DRAG.radialWake): a bare or ring-cowled radial on the NOSE is billed its
    // own pressure drag just above; the fuselage behind its disc is in its wake, so the body's form share (FF - 1) / FF
    // comes off in proportion to the frontal the disc covers and to the cowl's distance from a NACA cowl
    // (applied below, once it is known that the per-kW figure stands: a MEASURED cowl pays the momentum of its air, not
    //  a wall of cylinders, and its body keeps its form drag)
    if (radial && D.radialWake > 0 && S.engBox && S.engBox.cylReach > 0 && !(S.engAt || []).some(e => e && e.mount && e.mount !== 'nose')) {
      const K = D.kCool;
      radialOpen = !cowlOn ? 1 : K.radialNaca != null && K.radialRing > K.radialNaca ? Math.max(0, Math.min(1, (k - K.radialNaca) / (K.radialRing - K.radialNaca))) : 0;
    }
    // the cylinders the cowl does not cover, at a bare block's Cd on their own frontal (genHeadsFrontal counts the
    // same reach as a bare inlet; the expression stays here as it was, bit for bit)
    const E = S.engBox;
    if (E && !radial && th.family !== 'turbine' && th.cooling !== 'liquid' &&
        (!cowlOn || !covers.sides)) {
      const at = cw.atEngine || {};
      const out = Math.max(0, E.cylReach - (cowlOn && at.halfW > 0 ? at.halfW : E.halfW));
      heads = D.cdBlock * 2 * out * (2 * E.cylR) * 2;      // both banks, each bank's reach x its height
    }
  }
  // ENGINE-COOLING: a MEASURED cowl (the join's spec.cooling) or drawn wing radiators pay the momentum the cooling air
  // loses (genCooling), at the aeroplane's own climb and cruise speeds (GEN_VRATIO x Vs, the speeds genAP gives it); a
  // bare engine and an unmeasured spec keep the per-kW figure above
  let coolSheet = null;
  if (o && o.Vs > 0) {
    coolSheet = genCooling(S, { VClimb: GEN_VRATIO.VClimb * o.Vs, VCruise: GEN_VRATIO.VCruise * o.Vs });
    if (coolSheet.kind === 'measured') cool = coolSheet.cdA;
  }
  if (radialOpen > 0 && !(coolSheet && coolSheet.kind === 'measured')) {
    const cover = Math.min(1, Math.PI * S.engBox.cylReach * S.engBox.cylReach / Math.max(1e-6, wet.frontal));
    radialWake = D.radialWake * radialOpen * cover * (FF - 1) / FF * body;
    body -= radialWake;
  }
  // the windscreen
  const cb = S.cab || {}, cn = cb.canopy || {};
  const seats = Math.max(1, S.seats || 1);
  const screen = cb.glazing === 'none' ? D.screen.open + D.screen.openPerSeat * seats
               : cn.style === 'bubble' ? D.screen.bubble
               : D.screen.flat + D.screen.flatStep * (1 - (fu.cowlDeck == null ? 0.66 : fu.cowlDeck));
  // the junctions
  const strut = !!(S.bracing && S.bracing.type === 'strut');
  let junct = 0;
  for (const w of (S.wings || [])) {
    const k = w.position === 'low' && !strut ? D.junct.lowBare : strut ? D.junct.strutHigh : 1;
    junct += 2 * D.junct.wing * k * genFilletLeft(S, w);   // (WING-FILLET: 60_gen_spec GEN_FILLET; x 1 with none)
  }
  junct += 3 * D.junct.tail;
  const nEng = Math.max(1, (S.engines && S.engines.length) || 1);
  const exh = electric || none ? 0 : D.exhStack * (radial ? 4 : 2) * nEng;
  const out = {
    fusCdA: [body + cool + heads + screen + junct + exh, 0.57 * sFwd, 0.57 * sFwd],
    fusCdAAft: [0, 0.31 * sAft, 0.31 * sAft],
    drag: { swet: wet.swet, L: wet.L, frontal: wet.frontal, vol: wet.vol, f, FF, boxK, cdWet: M.cdWet || D.cdWetDefault,
            body, cool, heads, screen, junct, exh, ...(reK !== 1 ? { reK } : {}),
            ...(hullK !== 1 ? { hullK } : {}), ...(radialWake > 0 ? { radialWake } : {}),
            coolBy: coolSheet && coolSheet.kind === 'measured' ? 'momentum' : 'perKW' },
  };
  // AN OPEN FRAME (2026-09-04): the truss uncovered, the occupants in the
  // wind. Priced as a DELTA on the covered figure — the gear model's own rule
  // (genGearCdADelta) — so a covered build's calibration does not move at
  // all. The figure: an exposed tube truss with two seated people runs about
  // 0.35 of the section's frontal area above a faired pod of the same size
  // (Hoerner's open-cockpit / ultralight bodies, CdA 0.9-1.1 on frontal vs
  // 0.75 faired), and the seated bodies add side area a smooth pod lacked.
  if (S.fuselage && S.fuselage.covering === 'open') {
    out.fusCdA[0] += 0.35 * frontal;
    out.fusCdA[1] += 0.10 * sFwd; out.fusCdA[2] += 0.10 * sFwd;
  }
  // TWIN BOOMS (2026-09-04): two slender tubes — a blunt-ish nose each
  // (Cd 0.3 on the frontal) plus skin friction on the wetted length, and
  // their side area as aft body
  const tb = S.tail;
  if (tb && tb.type === 'twinBoom' && tb.boomLen > 0) {
    const rb = Math.max(0.04, tb.boomR || 0.09), Lb = tb.boomLen;
    out.fusCdA[0] += 2 * (0.30 * Math.PI * rb * rb + 0.004 * 2 * Math.PI * rb * Lb);
    out.fusCdAAft[1] += 0.31 * 2 * (2 * rb * Lb);
    out.fusCdAAft[2] += 0.31 * 2 * (2 * rb * Lb);
  }
  return out;
}

// ---------------------------------------------------------------------------
// UNDERCARRIAGE AND BRACING DRAG (G115, the quality review's S1 — "no gear or
// strut drag anywhere; a bush gear moves ZERO numbers"). Flat-plate area from
// the gear's own DECLARED numbers: wheel radius, the fairing field that has
// been in the spec since the start with a comment admitting it "quietly did
// nothing to the numbers", the resolved leg drop, and the bracing choice.
// Coefficients are the classic flat-plate values (Hoerner): an exposed wheel
// 0.55 on its frontal, a spatted one 0.22, a full trouser 0.15; a bare leg is
// a cylinder at 1.0, faired 0.30; a lift strut is a streamline section at
// 0.10. Tyre width is 0.76R (the light-aircraft aspect), and the strut
// length runs from the lower longeron to ~55% semispan.
//
// G133 refinements, each with drawn geometry behind it (the G121.2 rule):
//   - the third wheel's fairing prices on EVERY leg family now — the
//     tailwheel castor draws its own shell since G133, so the tricycle-only
//     gate (a shell-less fairing must move nothing) is retired;
//   - the tail-droplet slider shapes the shell's run-out, so it shades the
//     fairing Cd (a longer, finer tail is the cleaner body — Hoerner's
//     fineness-ratio trend, scaled well inside his scatter). Exactly 1.0 at
//     the default length, so no stock number moved;
//   - the LEG fairing is its own field at last: `legFair` (mains) and
//     `twLegFair` (third leg) draw a streamline shroud and take the leg
//     from 1.0 to 0.30, and `fairing: 'full'` now actually draws the shroud
//     it has been pricing since G115. The third LEG term is new — bare in
//     both build and reference, so it cancels on every pre-G133 build.
//   Skirt depth, rake and width stay geometry-only: clearance and attitude
//   choices, priced no more than legDrop is (stance is not a drag knob).
const genFairDroplet = t => 1 - 0.18 * (Math.max(0.70, Math.min(1.60, t || 1)) - 1);
// (PHYSICS-AUDIT step 5: `noWheels` - a floatplane's call: no wheels and no legs, the lift struts as ever)
function genGearCdA(S, semi, noWheels) {
  const G = S.gear;
  if (noWheels) return S.bracing.type === 'strut' ? 2 * 0.10 * (0.55 * semi * 1.12) * 0.06 : 0;
  const wCd = (G.fairing === 'full' ? 0.15 : G.fairing === 'spat' ? 0.22 : 0.55)
            * (G.fairing && G.fairing !== 'none' ? genFairDroplet(G.fairTail) : 1);
  const R = G.wheelR || 0.20, Rt = G.twR || 0.10;
  const tCd = (G.twFairing === 'full' ? 0.15 : G.twFairing === 'spat' ? 0.22 : 0.55)
            * (G.twFairing && G.twFairing !== 'none'
               ? genFairDroplet(G.twFairTail) : 1);
  const nMn = G.mono ? 1 : 2;                       // MONOWHEEL: one main on the centreline
  // (MONOWHEEL: the bicycle wheel, the cage's whProfile 3, is a quarter as wide - a narrow tube tyre)
  const wW = Math.round(+((S.cage && S.cage.whProfile) || 0)) === 3 ? 0.20 : 0.76;
  const sunk = 1 - (G.sink > 0 ? G.sink : 0);      // (MONOWHEEL: a sunk wheel's share outside the body)
  let cda = nMn * wCd * (2 * R * wW * R) * sunk   // two mains (one, a monowheel)
          + tCd * (2 * Rt * 0.76 * Rt);           // the third wheel
  const drop = G.legDrop || 0.42;
  const legCd = (G.fairing === 'full' || G.legFair === 'fair') ? 0.30 : 1.0;
  cda += G.sink > 0 ? 0 : nMn * legCd * drop * 0.05;   // the main legs (a sunk wheel's fork is inside)
  // WILGA-GEAR: a trailing link's strut stands in the stream beside its leg (a 60 mm cylinder, eye to eye - the drawn
  // one, gear.lever, else the reference's 0.50 m); the boot (the leg-fairing row or the trousers) carries it at the
  // faired leg's Cd. Only a lever leg: the calibration's reference gear has none, and no other build reads a term
  if (G.suspension === 'lever') {
    const lv = G.lever, dx = lv && lv.horn && lv.top ? [0, 1, 2].map(k => lv.horn[k] - lv.top[k]) : null;
    const sL = dx ? Math.sqrt(dx[0] * dx[0] + dx[1] * dx[1] + dx[2] * dx[2]) : 0.50;
    cda += 2 * legCd * sL * 0.060;                 // the two struts
  }
  const twDrop = G.twLeg || 0.20;
  cda += (G.twFairing === 'full' || G.twLegFair === 'fair' ? 0.30 : 1.0)
       * twDrop * 0.05;                           // the third leg
  if (S.bracing.type === 'strut')
    cda += 2 * 0.10 * (0.55 * semi * 1.12) * 0.06;  // two lift struts
  return cda;
}
// STRUT-OPTIONS (2026-11-10): the drag the lift strut's options add, off the frame's own members (bm.strut, 61_gen_frame),
// axial only (the gear model's rule) - or null when the spec asks for neither (no section, no jury).
//   A ROUND STRUT REPLACES THE STREAMLINE BILL: genGearCdA prices the lift struts as a streamline section (Cd 0.10 on
//   0.06 m a side over 0.55 x semispan x 1.12); a tube strut takes that bill back and pays its DRAWN members (a whole
//   lift strut, or both halves of one at a jury clamp) at GEN_STRUT_OPT.cdRound on tubeD - a circular cylinder below
//   the drag crisis (Hoerner, Fluid-Dynamic Drag, ch. 3). Hidden members (the single strut's rear, the fan) pay nothing:
//   they stand for structure that is not in the air.
//   A JURY STRUT pays its drawn length on juryT at its section's coefficient (round: cdRound; streamline: cdStream).
function genStrutOptCdA(S, fr) {
  const O = genStrutOpts(S);
  if (!O.round && !O.jury) return null;
  if (!(S.bracing && S.bracing.type === 'strut') || !fr || !fr.beams) return null;
  const T = GEN_STRUT_OPT;
  let lift = 0, jury = 0;
  for (const b of fr.beams) {
    if (!b.ext || b.cls !== 'wing' || !b.strut) continue;
    if (b.strut === 'lift' || b.strut === 'half') lift += b.L;
    else if (b.strut === 'jury') jury += b.L;
  }
  let cda = jury * T.juryT * (O.round ? T.cdRound : T.cdStream);
  if (O.round && lift > 0) cda += lift * T.cdRound * T.tubeD - 2 * 0.10 * (0.55 * S.geom.semi * 1.12) * 0.06;
  return { cda, lift, jury };
}
// TAIL-RETRACT (2026-11-09): the mains' own share of genGearCdA - the two wheels and their legs (what a taildragger's
// retraction takes up)
function genGearCdAMains(S) {
  const G = S.gear;
  const wCd = (G.fairing === 'full' ? 0.15 : G.fairing === 'spat' ? 0.22 : 0.55)
            * (G.fairing && G.fairing !== 'none' ? genFairDroplet(G.fairTail) : 1);
  const R = G.wheelR || 0.20, drop = G.legDrop || 0.42;
  const legCd = (G.fairing === 'full' || G.legFair === 'fair') ? 0.30 : 1.0;
  return 2 * wCd * (2 * R * 0.76 * R) + 2 * legCd * drop * 0.05;
}
// THE CALIBRATION IS PRESERVED BY A DELTA. genFusCdA's 0.75 was fitted so the
// Cub's GEOMETRY reproduces its hand-tuned totals — totals that implicitly
// INCLUDE a bare-wheeled, strut-braced undercarriage. Adding gear drag on top
// would double-count it; what is added is the DIFFERENCE from that reference
// gear, so the default build's numbers barely move and the choices finally
// do: spats buy L/D, doubling the tyres costs cruise, dropping the struts
// shows up on the plaque. Clamped so an extreme clean-up cannot eat the body.
function genGearCdADelta(S, semi) {
  // the reference shares THIS build's resolved leg drop: leg length is a
  // stance choice the calibration already priced, not a drag knob — but the
  // leg FAIRING still counts, through the Cd factor the fairing field picks.
  // G133: the third LEG's length rides the same rule (shared, bare), and
  // every fairing field the model reads must be RESTATED here — a field the
  // ref literal forgets is a field whose default silently recalibrates the
  // fleet (GATE HONEST's stockDelta check is the tripwire).
  const ref = { gear: { fairing: 'none', twFairing: 'none',
                        legFair: 'none', twLegFair: 'none',
                        fairTail: 1, twFairTail: 1,
                        wheelR: 0.20, twR: 0.10,
                        legDrop: S.gear.legDrop || 0.42,
                        twLeg: S.gear.twLeg },
                bracing: { type: 'strut' } };
  return Math.max(-0.08, genGearCdA(S, semi) - genGearCdA(ref, semi));
}

// Autopilot block. Speeds come from the aeroplane's OWN stall speed; the
// remaining ratios and gains are the Cub's, which is the airframe timescale
// (span/V ~ 0.4 s) this family sits at. HANDOVER "AUTOPILOT RULES": D-gains
// scale with that timescale, so they are rescaled rather than copied.
const GEN_VRATIO = {
  VRot: 0.99, VClimbMin: 1.32, VClimb: 1.38, VCruise: 1.71,
  VAppr: 1.42, VApprShort: 1.24, VTailUp: 0.79, VBrakeOn: 0.59,
};
const GEN_TAU_REF = 10.0 / 26.0;      // Cub span / VCruise

function genAP(S, Vs, mass) {
  const V = k => Math.round(GEN_VRATIO[k] * Vs * 10) / 10;
  const tau = (S.geom && S.geom.span ? S.geom.span : S.wing.span) / (GEN_VRATIO.VCruise * Vs);
  const kD = tau / GEN_TAU_REF;
  // A tricycle lands and rolls out differently: there is no tail to fly down,
  // so the AP de-rotates onto the nosewheel instead of pinning a tailwheel.
  // VTailUp 99 disables the taildragger's tail-up logic outright (C172 fiche).
  const trike = S.gear.type === 'tricycle';
  // VSteer (2026-09-11): the speed the nosewheel-steering loop is sized at.
  // The taildragger's ground steer eases its gains as (VTailUp/V)^2 once the
  // tail is up; a tricycle had VTailUp 99 and so ran FIXED gains down the
  // whole strip while the rudder (V^2, in the propwash) and the nosewheel
  // both answered the one command — a 1.25 Hz yaw limit cycle from 12 m/s
  // on the user's pusher, rudder on its stop 27 times. The same crosswind
  // bank bias, clamped on VTailUp/V, sat at its 1.6x cap and asked 8 deg of
  // bank at 2 m/s. The pilot reads VSteer for both on a tricycle.
  const trikeAP = trike ? {
    rolloutMode: 'trike', VDerotate: Math.round(0.58 * GEN_VRATIO.VCruise * Vs),
    rolloutTh: 0.035, VTailUp: 99, VSteer: Math.round(0.6 * V('VRot')),
  } : {};
  return Object.assign({
    VRot: V('VRot'), VClimbMin: V('VClimbMin'), VClimb: V('VClimb'),
    VCruise: V('VCruise'), VAppr: V('VAppr'), VApprShort: V('VApprShort'),
    VTailUp: V('VTailUp'), VBrakeOn: V('VBrakeOn'),
    // PROVISIONAL. Everything below the speeds is overwritten by genTuneAP once
    // the tunnel has run (64_gen_build.js) — these values only have to be sane
    // enough for the probe pass itself, which reads VCruise, VClimb and VRot.
    TORun: 60,                    // replaced by the analytic estimate in 64
    rollD: 0.8 * kD,
    hCruise: 100, hSafe: 14, xTurn: -2300, xAim: -520, gs: 0.0786,
    rollDe: 0.12, liftoffTh: 0.16, climbThBase: 0.12, climbThGain: 0.030,
    thMax: 0.20, flareAgl: 4.8, flareRate: 0.062, aglGuard: 3,
    VStop: 0.4, slew: 1.5, thrCruise: 0.70, thrAppr: 0.35,
    brakeMax: 0.30, brakeRampRate: 0.12, VBrakeRelease: 1.5,
    _mass: mass,
  }, trikeAP);
}

// ---------------------------------------------------------------------------
// OUTER-LOOP SYNTHESIS — pass B, after the tunnel.
//
// genAP above only knows the geometry. Everything here needs the aeroplane's
// own drag polar, its approach trim, its stall attitude and what it can climb,
// so it runs from genTrim once those are measured (64_gen_build.js).
//
// WHY IT EXISTS. genAP emitted 34 keys; the autopilot dereferences 69. The
// other 35 fell through to `??` defaults in 40_autopilot.js, and those defaults
// are the CUB's — as were the dozen circuit constants genAP hardcoded. So a
// 1200 kg, 43 m/s, L/D 6.3 aeroplane flew the Cub's 100 m circuit, the Cub's
// 4.5 degree slope, the Cub's 150 m pursuit lookahead and the Cub's 0.30 bank
// limit. Measured consequences, before this: a short-span build spent 286 s
// stuck in CLIMB never reaching 100 m; a big slow one touched 240 m past the
// aim with the throttle on its floor for 62% of the descent; a flapped one
// crossed the fence at 0.92 Vs.
//
// METHOD is the one GEN_LOOP used a few lines up: propose a DIMENSIONLESS
// ratio, tabulate the seven hand fiches, and adopt it only if it CLUSTERS.
// Where it does not cluster that is said out loud and a stated fallback is
// taken, rather than a fleet mean dressed up as physics. Scatter quoted per
// line is measured across the fiches' own blocks.
// The four fiches that set bankLim cluster 0.42-0.48; 0.40 is deliberately
// inside them, because a generated wing may have poor roll authority. It is a
// module constant because the circuit geometry has to size the turnback against
// it before the lateral block runs.
const GEN_BANKLIM = 0.40;

function genTuneAP(def) {
  const A = def.params.ap, g = def.params.gen, S = def.spec;
  const cl = (x, a, b) => Math.max(a, Math.min(b, x));
  const r3 = x => Math.round(x * 1000) / 1000;
  const trike = S.gear.type === 'tricycle';

  // The gain placement has to be REDONE here. genPlant scales every derivative
  // with q = rho V^2 / 2, so the gains genParams placed at the provisional
  // cruise speed are simply wrong once the power curve moves it.
  const pl = genPlant(def.nodes, def.strips, def.params, A.VCruise);
  Object.assign(A, genGains(pl, def.params));
  g.plant = pl;
  // the two loops' natural frequencies, which set every servo rate below
  const wRoll = Math.sqrt(Math.max(1e-9, pl.Lda * A.rollP / pl.Ixx));
  const wPitch = Math.sqrt(Math.max(1e-9, pl.Mde * A.pitchP / pl.Iyy));

  // ---- speeds ------------------------------------------------------------
  // VTurn: fiche/midpoint 1.089 .950 .962 .947 -> 0.987 +/- 0.067, the TIGHTEST
  // ratio in the whole set, and it retrodicts the literal 24 that used to sit
  // in INBOUND (the Cub's own midpoint is 23.75). VTurn/VCruise scatters
  // 0.73-0.95 and VTurn/VAppr 1.19-1.36; the midpoint beats both.
  A.VTurn = Math.round(0.5 * (A.VCruise + A.VAppr) * 10) / 10;
  // VBrakeOn/Vs scatters 0.47-1.01 — WEAK (2.1x). 0.59 was at the late-braking
  // edge of it; 0.75 is the fleet median. Flagged as low-confidence.
  A.VBrakeOn = Math.round(0.75 * g.Vs * 10) / 10;

  // ---- energy: the decel-margin chain ------------------------------------
  // Steady descent on slope gs needs thrust D - W*gs. If that is below the
  // throttle floor the aeroplane accelerates for ever, which is the documented
  // DC-3/Jodel/C172 float. So the floor comes first, then the slope under it.
  //
  // thrFloor: idle thrust as a fraction of weight reads 0.0125 +/- 0.0035
  // across the four fiches that bother to set thrFloor. Back-substituted this
  // gives cub .057 dc3 .064 c172 .055 jodel .049 — i.e. it lands on their tuned
  // ~0.05 — and it fixes the drone, whose inherited 0.12 is 8% of its weight
  // and by itself makes any commanded slope steeper than its idle equilibrium.
  A.thrFloor = r3(cl(0.012 * g.W / Math.max(1, g.TavailAppr), 0.03, 0.12));
  const gsIdle = g.dragAppr / g.W - A.thrFloor * g.TavailAppr / g.W;
  // gs/gsIdle across the fleet: 0.574 +/- 0.13, or 0.532 +/- 0.10 excluding the
  // flapless Cub — whose 0.822 is exactly why it floats 90 m off a 340 m strip.
  // G3305 (AP-ADAPT, the user 18 Oct: the Mosquito "struggles a lot maintaining altitude"): A NORMAL APPROACH WHERE THE
  // AEROPLANE CAN FLY ONE. 0.55 gsIdle on a clean L/D-14.8 airframe is 2.1 deg: a 5.4 km final and a 5.5 km downwind,
  // which at w3 ran into the 560-773 m ground beyond Tamgas Hill (the plan climbed over it, the final began 1.5-2.3x
  // high, a go-around every time). The slope is floored at the shallowest VALIDATED approach (0.045, 2.6 deg: the metal
  // Cessna's and the Cessna on floats' own - so the validated set flies the slopes it did; 0.052 was measured first and
  // landed the metal Cessna at w3 firmer, 1.75 -> 2.31 m/s) as far as 0.8 of the aeroplane's own idle
  // gradient at the approach allows (gsIdle: the flapped approach drag, the idle thrust - the AIR's gradient; the
  // arrival lands into wind, a one-way strip's tailwind is the pilot's own vref-raised / go-around); a clean glider
  // that cannot descend at 3 deg keeps the slope it can fly. Every build whose 0.55 gsIdle is already 0.052 or more
  // flies the slope it did
  A.gs = r3(Math.max(cl(0.55 * gsIdle, 0.035, 0.10), Math.min(0.045, 0.8 * gsIdle)));
  // thrAppr is EXACT, not a fit: it is the throttle that trims the approach.
  // Every fiche's hand value sits within speedThrottle's +-0.30 integrator band
  // of its true one — "close enough by hand". A generated build whose true
  // approach throttle is 0.75 cannot get there from a 0.35 bias.
  A.thrAppr = r3(cl((g.dragAppr - g.W * A.gs) / Math.max(1, g.TavailAppr),
                    A.thrFloor, 0.85));

  // ---- attitude family, all anchored on the measured stall attitude -------
  // thMax/aStall = 0.672 +/- 0.043 (6%) over six fiches; the drone's 0.917 is
  // the outlier and is excluded.
  A.thMax = r3(cl(0.67 * g.aStall, 0.13, 0.26));
  // climbThBase/thMax = 0.594 +/- 0.028 (4.7%) — the tightest ratio here.
  // The physically obvious alpha(VClimb) + gammaClimb form fits WORSE (0.25 to
  // 0.75) because the probe has no propwash; the stall attitude is the right
  // normaliser, not the climb performance.
  A.climbThBase = r3(0.60 * A.thMax);
  // climbThGain*VClimb scatters 0.30-0.92 (3x): NO CLUSTER. The 1/V form at
  // least gets the trend right, and the old flat 0.030 sits inside the clamp.
  A.climbThGain = r3(cl(0.7 / A.VClimb, 0.012, 0.032));
  // THE ROTATION IS DERIVED NOW, NOT FITTED (G159). It read
  // `liftoffTh = 0.79 * thMax` with `thMax = 0.67 * aStall`, both ratios fitted
  // over the six fiches -- that is, over the fleet's own hand-set values, which
  // had never been checked against a published take-off run. Measured against
  // the J-3's, the aeroplane was unsticking at 1.31 x Vs and the roll is
  // proportional to the square of that: 166 m at gross against a published 113.
  // Same circularity as GEN_RULES.propV0K, in a different file.
  //
  // WHAT THE WING ACTUALLY NEEDS is a lift coefficient, and it is exact:
  // leaving the ground at 1.10 Vs means flying at CLmax / 1.10^2, whatever the
  // weight, so the attitude follows from the polar alone --
  //     CL = Cl0 + a3d (alpha + incidence)
  // solved for alpha at CL = CLmax / 1.21. No fleet fit, no free constant.
  //
  // AND THE DOCTRINE WAS ALWAYS RIGHT -- "a taildragger cannot rotate past
  // 3-point" -- it was the number that contradicted it. Three-point IS the
  // attitude a taildragger takes off from: the tailwheel is on the ground and
  // there is no more pitch to be had. The old cap of 0.85 x deck stopped the
  // aeroplane 15 % short of the one attitude it is supposed to reach. The cap
  // is the deck itself; an aeroplane whose wing wants more than that simply
  // unsticks faster than 1.10 Vs, and says so honestly in its roll.
  let liftoff;
  {
    const P = def.params.polarWing;
    const inc = (S.wing.incidence || 0) * Math.PI / 180;
    const CLlo = (g.ClMax3D || 1.4) / 1.21;
    liftoff = (CLlo - P.Cl0) / Math.max(0.5, P.a3d) - inc;
  }
  let deckRad = 0;
  // FLOAT-DECK (10 Nov; FLAGSHIP's fiche read, A0: "why the float rolls print 3-7x the land roll"): the rest deck is a
  // TAILWHEEL's three-point - only a taildragger has one. On floats and a hull there is no tailwheel: the run below
  // read P.TW / P.twX off nothing, its denominator sat on the 0.1 m floor and the deck came out 1.32-1.41 rad (75-80 deg
  // nose-up) on every float card; genTORunAt probed the roll there below VTailUp (drag ~ lift) and the fiches printed
  // 805-1164 m (roll_read, master db2298a41). A float or hull build rests at deck 0 (its run attitude is thTailUp)
  if (!trike && S.gear.type === 'taildragger') {
    const P = def.parts, G = S.gear;
    const twN = def.nodes[P.TW];
    const deck = Math.atan((((twN && twN.p[1]) || 0) - G.twR - (G.y - G.contactR))
                           / Math.max(0.1, P.twX - P.gx));
    if (isFinite(deck) && deck > 0.05) { liftoff = Math.min(liftoff, deck); deckRad = deck; }
  }
  // never AT the stall: the rotation has to leave the wing somewhere to go
  A.liftoffTh = r3(cl(liftoff, 0.02, 0.85 * g.aStall));
  // THE RUN ATTITUDE AND THE ROTATION TARGET (PERF STUDY chantier 3,
  // 2026-09-15). Every pilot read `A.thTailUp` and `A.thRotate` and nothing
  // set them: a taildragger ran tail-UP at +0.02 rad from VTailUp to Vr and
  // then asked its servo for the lift-off attitude from there — a 0.30
  // integrator's worth of authority short, 4-8 s late, unstuck at 1.4 Vs on
  // every build (the study's 4.3: a J-3 leaves at 1.05-1.10 Vs, tail-low).
  // The real technique: the tail comes up to a LOW attitude, a few degrees
  // under the fly-off one, the aeroplane accelerates there and flies itself
  // off at Vr with the servo already close. A tricycle keeps its 0.02
  // (it rolls on its nosewheel and rotates).
  // (MEASURED on the float card, GATE SEAPLANE's crosswind run: with this
  // attitude the run swings 35.8 deg (bound 30); scoped back to 0.02 it
  // never leaves the water and veers 778 m off the lane — so the water's
  // trouble is not this row's; the float card's mass and drag moved under
  // G429/G430 and the water arc owns the re-tune)
  A.thRotate = A.liftoffTh;
  A.thTailUp = trike ? 0.02 : r3(cl(A.liftoffTh - 0.05, 0.02, A.liftoffTh));
  A.deck = r3(deckRad);          // the three-point rest attitude (rad; 0 on a tricycle), genTORunAt's
  // flareThMax - alpha(1.10 VsFlap) = -0.056 +/- 0.031 on six of seven. The
  // SIGN is the doctrine ("flareThMax BELOW the L=W attitude kills float");
  // the chinook is the outlier because its body datum puts that alpha near 0.
  A.flareThMax = r3(Math.min(A.thMax, g.alphaTD - 0.055));
  // vsFloor is a REACHABILITY condition, not a fit. holdVS clamps the pitch
  // COMMAND to [vsFloor, thMax], so a floor above the attitude level flight
  // needs means the aeroplane climbs for ever — written out verbatim in the
  // chinook fiche, whose -0.017 margin is exactly why it was marginal.
  // Erring low is free; erring high is the reported bug.
  A.vsFloor = r3(cl(Math.min(g.alphaAppr - A.gs, g.alphaCruise - 2.2 / A.VCruise)
                    - 0.05, -0.30, -0.03));
  // flareAgl/(VAppr*gs) = 3.21 +/- 0.38 (12%): every fiche begins its flare
  // about 3.2 SECONDS before impact. Raw flareAgl scatters 4.5x.
  A.flareAgl = r3(cl(3.2 * A.VAppr * A.gs, 1.5, 12));
  // THE RAMP HAS TO GET THERE. flareAgl buys about 3.2 s, but a ramp that only
  // just reaches flareThMax at the end of it spends the whole flare short of
  // the attitude it is aiming for, and the aeroplane arrives still descending —
  // measured 2.5-3.5 m/s across the faster half of the envelope. Sizing the
  // rate to reach the flare attitude in 1.5 s and hold it there is worth
  // 1.3-1.9 m/s of sink on the same builds.
  //
  // MEASURED AND REJECTED: switching generated fiches to flareMode 'vs', which
  // is what drone/Jodel/C172/Chinook all carry. It made every sink WORSE
  // (stock 1.13 -> 1.63, heavyLoad 2.53 -> 3.39, flapped 2.58 -> 3.10) even
  // with the VS loop moved onto the fast family to fly it. The attitude ramp
  // stays.
  A.flareRate = r3(cl((A.flareThMax - (g.alphaAppr - A.gs)) / 1.5, 0.02, 0.30));

  // ---- circuit geometry --------------------------------------------------
  // hCruise/Vs = 7.70 +/- 1.1 (14%); hCruise/VCruise is worse (26%). 7.0 is
  // the light-aeroplane end of that band (cub 6.67, jodel 6.93, c172 7.56).
  // CAPPED BY WHAT IT CAN CLIMB: CLIMB only ever exits on reaching hCruise-8,
  // so a circuit height the aeroplane cannot reach is an infinite climb. 90 s
  // of climb at its own measured gradient is the budget.
  A.hCruise = Math.round(cl(Math.min(7.0 * g.Vs, 90 * A.VClimb * g.gammaClimb),
                            40, 220) / 5) * 5;
  A.hSafe = Math.round(cl(0.125 * A.hCruise, 6, 40));      // 0.124 +/- 0.014
  A.aglGuard = r3(cl(0.185 * A.hSafe, 1.5, 8));            // 0.183 +/- 0.027
  // xAim does NOT cluster against speed, mass or Vs — the only fiche that moved
  // it (DC-3) moved it to buy stopping room. So keep the constant and let the
  // cross-country clamp in the autopilot handle short strips.
  // xTurn: (|xTurn|-|xAim|)/(hCruise/gs) = 1.16 +/- 0.22 ex-drone. What that
  // ratio really encodes is the height above the slope at INBOUND entry, which
  // is -50..+25 m across the whole fleet: everyone turns in essentially ON the
  // slope. 1.2 keeps a generated build on the slightly-LOW side, which
  // INBOUND's level-until-intercept handles and the high side does not.
  // SECOND TERM: the descent is not the only thing that has to fit. TURNBACK is
  // a 180 at VTurn against bankLim, so the leg also has to be long enough to
  // fly that turn AND then capture the centreline from ~2R off it. Without it a
  // fast build simply runs out of circuit — measured 1037 m of cross-track at
  // touchdown on the radial build. bankLim is set below but is a constant, so
  // it is named here rather than read.
  const Rturn = A.VTurn * A.VTurn / (9.81 * Math.tan(GEN_BANKLIM));
  A.xTurn = Math.round(Math.min(A.xAim - 1.2 * A.hCruise / A.gs,
                                A.xAim - 4.0 * Rturn, -900));

  // ---- guidance and lateral ----------------------------------------------
  // NO CLEAN INVARIANT EXISTS for the cruise lookahead. Time scatters 5.8-15.5 s
  // (2.7x) and the doctrine's own turn-radius form is WORSE (5.7x) — the DC-3
  // and the C172 have the same speed (58) and the same turn radius (710) and
  // lookaheads of 900 against 450. The discriminator is roll-loop speed, but
  // L*wRoll/V scatters 23-176. So: fleet median, stated as such, and gated.
  A.lookCruise = Math.round(cl(8 * A.VCruise, 120, 1000));
  A.lookAppr = Math.round(A.lookCruise / 1.45);   // lookC/lookA 1.466 +/- 0.065
  A.lookRoll = Math.round(cl(1.2 * A.VRot, 20, 60));         // 1.12 +/- 0.13
  A.hdgP = 0.65;                                   // constant, fleet 0.6-0.9
  A.hdgD = r3(1.35 * A.hdgP);                      // hdgD/hdgP 1.39 +/- 0.18
  A.bankLim = GEN_BANKLIM;
  A.bankSlew = r3(cl(0.05 * wRoll, 0.05, 0.8));    // 0.048 +/- 0.021
  A.betaK = 0.30;                                  // 0.30 on all seven, exact
  A.yawDampK = 0.40;                               // no cluster; setters .30-.45
  // ARI is DESTABILIZING on high effective dihedral (Jodel's 14 degree crank
  // runs ariK 0, proven by ablation). A garage wing reaches 6 degrees plus a
  // crank plus dihedralOut, so fade it out rather than inherit the Cub's 0.35.
  const dih = (S.wings && S.wings[0] ? S.wings[0].dihedral : 0) || 0;
  A.ariK = dih > 4 ? 0 : 0.15;

  // ---- servo and filters -------------------------------------------------
  // Doctrine: "wrong-scale D-gains create slew-rate limit cycles; the cure is
  // always LOWER D + command slew, not more filtering." Both rates therefore
  // scale with the pitch loop the plant actually has.
  A.slew = r3(cl(0.40 * wPitch, 0.5, 3.0));        // slew/wPitch 0.39 +/- 0.10
  A.pitchCmdSlew = r3(cl(0.16 * wPitch, 0.2, 2.0));// 0.16 +/- 0.03 over 4 setters
  A.rateFilt = 0.15;    // fleet 0.12-0.20; NOT faster — a faster filter was
  A.attFilt = 0.70;     // measured to make the limit cycle worse (W16)
  A.altVSGain = 0.08;   // no cluster; six of seven sit in 0.06-0.10
  // vsI/vsP = 2.01 +/- 0.51 (adopt), but the ABSOLUTE value has no cluster at
  // all (V*vsI spreads 6x). The fleet splits by flare type: attitude-ramp
  // flares run slow VS loops (0.39-0.58), VS-targeted ones fast (0.72-2.44).
  // A generated fiche flies the attitude-ramp flare (see flareRate above), so
  // it belongs to the SLOW half of that split: target w_vs ~ 0.5 rad/s, capped
  // at wPitch/7 for loop separation. A bounded choice, not a fit.
  A.vsI = r3(Math.min(0.5, wPitch / 7) / A.VCruise);
  A.vsP = r3(A.vsI / 2);
  A.vsFilt = 0.5;

  // ---- ground ------------------------------------------------------------
  // rollDe has no cluster against anything measured; the only structure in the
  // fleet is trike-vs-taildragger, so take that and stop.
  A.rollDe = trike ? 0.02 : 0.10;
  if (def.params.flaps && !trike) {
    // the PA-18's documented cure: flap lift plus the nose-down dCm0 make a
    // tail-up wheel-landing hold noseover-prone, so pin the tail from touchdown
    A.VTailDown = 99;
    A.VPinFull = Math.round(1.05 * (g.VsFlapAP || g.VsFlap) * 10) / 10;   // G2826: a STOL wing's held Vs0
  }
  return A;
}

// ---------------------------------------------------------------------------
// SUBSTEPS. The solver is explicit, so the timestep has to suit the stiffest
// oscillator in the structure — which is why the hand fiches carry 24 (Cub),
// 48 (Jodel) and 72 (DC-3) rather than one number. A generated airframe picks
// its own material and its own stiffness scale, so it has to work this out.
//
// Two limits, and the DAMPING one binds first in practice. Measured on the
// fleet at their own substep counts: worst omega*dt is 0.50 (Jodel) and worst
// c*dt is 0.73 (Cub) — both stable. Spruce+ply on the Cub's 24 substeps ran at
// omega*dt 0.615 and c*dt 0.947 and diverged, which is the whole bug.
// The bounds below sit just inside the fleet's proven envelope.
// THE POWER NOSE-OVER (G179, the user's twin: "get the current build and
// just start it. It falls on its belly"). A taildragger at full static thrust
// with its tail down is a lever about the main wheels' contact: the thrust,
// applied at the engines' height above the CG, pitches it nose-down by
// T*(hT - hCg); its weight, at the CG's distance behind the mains, holds the
// tail down by W*d; rolling resistance at the contact takes CRR*W*hCg off
// that. Ratio >= 1 and the aeroplane goes over on power alone — which is what
// the twin does (engines 1.94 m up, CG 1.14 m up, mains 0.51 m ahead: 1.06)
// and what nothing could see while the wing nacelle's mount let each engine
// hang 0.3 m low, shortening the arm by 0.72 kN.m. The static balance says
// 1.06; the twin tips at 0.78 of full throttle measured, the rest being the
// tailwheel and the wing going to negative lift once the nose is down — so
// the pilots' ground cap is 0.75/ratio: what a pilot does on such an
// aeroplane, power up as the tail comes up. A tricycle's nosewheel takes the
// moment and reads 1; an engine below the CG reads 1. Posted on the plaque as
// `powerOver`, so the builder sees the design rather than the crash.
function genGroundPowerCap(def, T0, W) {
  const N = def.nodes, R = def.refs, none = { ratio: 0, cap: 1 };
  if (!R || !R.mains || !R.mains.length || R.tw == null || R.tw < 0 ||
      !R.engine || !R.engine.length || !(T0 > 0) || !(W > 0)) return none;
  const mx = R.mains.reduce((s, i) => s + N[i].p[0], 0) / R.mains.length;
  const my = R.mains.reduce((s, i) => s + N[i].p[1], 0) / R.mains.length;
  if (!(N[R.tw].p[0] > mx)) return none;          // a nosewheel takes the moment
  const gy = my - (N[R.mains[0]].r || 0);
  let cx = 0, cy = 0, m = 0;
  for (const n of N) { cx += n.p[0] * n.m; cy += n.p[1] * n.m; m += n.m; }
  cx /= m; cy /= m;
  const hT = R.engine.reduce((s, i) => s + N[i].p[1], 0) / R.engine.length - gy;
  const hCg = cy - gy, d = cx - mx;
  const crr = typeof CRR === 'number' ? CRR : 0.05;
  const restore = W * d - crr * W * hCg;
  const over = T0 * (hT - hCg);
  if (!(over > 0)) return { ratio: 0, cap: 1, hT, hCg, d };
  const ratio = restore > 1e-6 ? over / restore : 99;
  return { ratio, cap: Math.min(1, Math.max(0.3, 0.75 / ratio)), hT, hCg, d };
}

const GEN_WDT_MAX = 0.45;      // omega * dt
const GEN_CDT_MAX = 0.65;      // damping rate * dt
// THE STEP A BUILD FLIES (G610): the TRUE step (genSubstepsTrue, the rule below and G580's dampers),
// then THE FLIGHT BOX (genFlightBox) where the wing's springs ask for more than GEN_BOX_N. The params
// carry both: `substeps` is what flies, `substepsTrue` (only when they differ) what the actual wing
// needs - the load test flies that one (sim.trueBox(), 30_solver.js).
function genSubsteps(nodes, beams, clusters) {
  const N0 = genSubstepsTrue(nodes, beams, clusters);
  const N = genFlightBox(nodes, beams, N0, clusters);
  return N < N0 ? { substeps: N, substepsTrue: N0 } : { substeps: N0 };
}
function genSubstepsTrue(nodes, beams, clusters) {
  let wMax = 0, cMax = 0;
  for (const b of beams) {
    // G121 (the review's B2): omega at DRY mass, not full-tanks mass. Fuel
    // is billed onto nodes and a beam's frequency RISES as its node lightens
    // — sized at full, a long-range build was stable on departure and headed
    // for the recorded divergence neighbourhood at reserves. The dry floor
    // guards a node that is mostly fuel. No fuel on the node = the old line.
    // G235: the floor is now what that last sentence says. Applied to EVERY
    // node it under-counted the tail: a 0.26 kg fin apex read 0.5 and the rule
    // sized the step for a node twice its weight — measured omega*dt 0.565 on
    // a wood build against the 0.50 bound. Honest, and with the tail's tip
    // bows billed (61_gen_frame): tubeFabric 65->71 substeps (0.522->0.448),
    // wood 66->79 (0.565->0.448), alloy 109 (0.448), carbon 152->156
    // (0.470->0.448). The floor alone read 76/83/109/159 — past the 80 GATE
    // MOUNT allows, which is why the bow lands with it and not after it.
    const dry = i => ((nodes[i].mFuel || nodes[i].mWater) ? Math.max(0.5, nodes[i].m - (nodes[i].mFuel || 0) - (nodes[i].mWater || 0)) : nodes[i].m);
    const inv = 1 / dry(b.a) + 1 / dry(b.b);           // 1/reduced mass, dry
    wMax = Math.max(wMax, Math.sqrt(b.k * inv));
    cMax = Math.max(cMax, b.c * inv);
  }
  const need = Math.max(wMax / (60 * GEN_WDT_MAX), cMax / (60 * GEN_CDT_MAX));
  // floor at 24: the whole fleet's minimum, and what the gated preset runs at
  const legacy = Math.min(200, Math.max(24, Math.ceil(need)));
  // THE DAMPER THE STEP CAN CARRY (G580, PHYSICS PERF). On a taildragger the step was set by the
  // tailwheel leg's DAMPER, not by any spring: the birdman's 121 substeps are two beams (TW-S6BL/R,
  // 3.45 kg into 0.55 kg), and they damp at zeta 5.3 - dead-beat five times over; the next beam asks
  // 77. So where the springs alone ask fewer substeps than the dampers, the step is the springs' and
  // a damper past the c dt bound is cut to it (every such damper stays overdamped: zeta 1.6-3.7 on the
  // archetypes it touches) - PROVIDED the whole network stays inside the integrator's stability with a
  // margin: symplectic Euler on a damped mode holds while (omega dt)^2 + 2 gamma dt < 4, and a node
  // joined to several dampers adds them, so the per-beam bounds are not enough (the floatplane's 82
  // float-keel dampers would reach 5.5). The network's own highest omega^2 and gamma (genNetEig) must
  // give <= GEN_NET_MAX; the smallest step that does is taken, never more than the old rule's, and a
  // build whose springs set the step is untouched - the same number, no beam changed.
  const byW = Math.min(200, Math.max(24, Math.ceil(wMax / (60 * GEN_WDT_MAX))));
  const dry = i => ((nodes[i].mFuel || nodes[i].mWater) ? Math.max(0.5, nodes[i].m - (nodes[i].mFuel || 0) - (nodes[i].mWater || 0)) : nodes[i].m);
  const invOf = b => 1 / dry(b.a) + 1 / dry(b.b);
  // G2630 (RADIAL-DIVERGE): THE CAP CANNOT CARRY THE DAMPERS. Where the dampers alone ask more than the 200 cap, the
  // old rule flew 200 with every damper as built - outside the integrator. The user's Mosquito (carbon, oleo gear,
  // 620 kg on an M-14P): the oleo's bracing dampers on the tailwheel (TW-S6BL/R, 3.7 kg into 0.41 kg carbon nodes)
  // ask 483 substeps (549 with its 0.2 m spring); at 200 the network's (omega dt)^2 + 2 gamma dt read 5.4 against the
  // hard 4 - the tail rang at the integrator's edge (the plain build's wheel forces rectified into a turn on the
  // spot) or past it (NaN on the first frame: 'sim-diverged' at t 0). So at the cap every damper past the step is cut,
  // as G580 cuts one under the cap: to the per-beam c dt bound, tighter if the network still reads over GEN_NET_MAX.
  // Every such damper stays overdamped (it asked 2.4x the step). ONLY where the old rule gave up (the two `return
  // legacy` below): a build G580 seats under the cap keeps its step and its dampers (the Jodel's oleo asks past 200 and
  // G580 seats it at 185) - every validated build and fixture is bit-identical (HANDOVER G2630).
  const GEN_N_CAP = 200;
  const atCap = () => {
    if (!(legacy === GEN_N_CAP && cMax / (60 * GEN_CDT_MAX) > GEN_N_CAP)) return legacy;
    const dtC = 1 / (60 * GEN_N_CAP), w2C = genNetEig(nodes, beams, b => b.k, dry) * dtC * dtC;
    const capA = a => b => Math.min(b.c, a * 60 * GEN_N_CAP / invOf(b));
    const holdsA = a => w2C + 2 * genNetEig(nodes, beams, capA(a), dry) * dtC <= GEN_NET_MAX;
    let a = GEN_CDT_MAX;
    if (!holdsA(a)) {
      let lo = 0.05 * GEN_CDT_MAX, hi = GEN_CDT_MAX;   // (a floor: the springs' own share past the margin is not the dampers' to pay)
      // the LARGEST bound that holds (lo holds, hi does not): the fewest dampers cut, each the least
      if (holdsA(lo)) { for (let it = 0; it < 24; it++) { const mid = 0.5 * (lo + hi); if (holdsA(mid)) lo = mid; else hi = mid; } }
      a = lo;
    }
    const cap = capA(a);
    for (const b of beams) { const c = cap(b); if (c < b.c) { b.cSized = b.c; b.c = c; } }
    return GEN_N_CAP;
  };
  // LAZAIR-TWIN (24 Nov): THE OLD RULE'S STEP IS PROVED, NOT ASSUMED. Where the old rule's step stood (the springs set
  // it, or nothing under it held), the per-beam bounds were its only test - and a node joined to many dampers adds them
  // (the G580 note above). The user's Lazair (a hanging nacelle: fuselage.hang's mast, a lattice of 0.15 kg nodes, each
  // on 8-12 cabane members at 1.5e6 N/m and 345 N s/m): every member under its own bound at 167 substeps, the network
  // at (omega dt)^2 + 2 gamma dt = 5.44 against the integrator's hard 4 - the mast exploded on the first frame and the
  // flight read 'sim-diverged' at t 0 (the flung engines a prop strike). So the old rule's step is checked against the
  // HARD limit (a cheap Gershgorin bound first: no power iteration unless it could be over), and only a network past it
  // is touched: its dampers cut as G2630's are (to the largest per-beam c dt bound that brings the network to
  // GEN_NET_MAX), the step raised toward the cap only where the springs alone leave the dampers no room. A build inside
  // the integrator - every validated build and fixture - keeps its step and its dampers to the bit.
  // (G790's network: the members inside a rigid float's cluster are projected every substep - no frequency, nothing for
  // the integrator to carry - and are left out of it, as genFlightBox leaves them; their dampers are never cut here)
  const netGuard = N0 => {
    const hull = genRigidFloatOf(nodes, clusters), net = hull ? beams.filter(b => !hull(b)) : beams;
    const nn = nodes.length, gk = new Float64Array(nn), gc = new Float64Array(nn);
    for (const b of net) {
      const ma = dry(b.a), mb = dry(b.b), x = 1 / Math.sqrt(ma * mb);
      gk[b.a] += b.k * (1 / ma + x); gk[b.b] += b.k * (1 / mb + x);
      gc[b.a] += b.c * (1 / ma + x); gc[b.b] += b.c * (1 / mb + x);
    }
    let GK = 0, GC = 0; for (let i = 0; i < nn; i++) { if (gk[i] > GK) GK = gk[i]; if (gc[i] > GC) GC = gc[i]; }
    // (the edge as genNetEig reads it: its eigenvalues carry 5 % over what the iteration converged to - the validated
    // Petrel's network reads 4.02 at 200 with that margin and flies; its springs alone 3.56)
    const EDGE = 1.05 * GEN_NET_HARD;
    const R3 = Math.sqrt(3), dt0 = 1 / (60 * N0);
    if (R3 * GK * dt0 * dt0 + 2 * R3 * GC * dt0 <= EDGE) return N0;     // provably inside: untouched
    const w2n = genNetEig(nodes, net, b => b.k, dry);
    if (w2n * dt0 * dt0 + 2 * genNetEig(nodes, net, b => b.c, dry) * dt0 <= EDGE) return N0;
    // the step: the springs' share leaves the dampers room (half the margin), up to the cap
    let N = N0; while (N < GEN_N_CAP && w2n / ((60 * N) * (60 * N)) > 0.5 * GEN_NET_MAX) N++;
    const dtN = 1 / (60 * N), w2N = w2n * dtN * dtN;
    if (w2N >= GEN_NET_MAX) return N;   // the springs alone past the margin at the cap: not the dampers' to pay (G2630's floor)
    const capA = a => b => Math.min(b.c, a * 60 * N / invOf(b));
    const holdsA = a => w2N + 2 * genNetEig(nodes, net, capA(a), dry) * dtN <= GEN_NET_MAX;
    let a = GEN_CDT_MAX;
    if (!holdsA(a)) {
      let lo = 0.01 * GEN_CDT_MAX, hi = GEN_CDT_MAX;
      for (let it = 0; it < 24; it++) { const mid = 0.5 * (lo + hi); if (holdsA(mid)) lo = mid; else hi = mid; }
      a = lo;
    }
    const cap = capA(a);
    for (const b of net) { const c = cap(b); if (c < b.c) { b.cSized = b.c; b.c = c; } }
    return N;
  };
  if (byW >= legacy) return netGuard(atCap());
  const capAt = N => b => Math.min(b.c, GEN_CDT_MAX * 60 * N / invOf(b));
  const w2 = genNetEig(nodes, beams, b => b.k, dry);
  const metric = N => { const dt = 1 / (60 * N); return w2 * dt * dt + 2 * genNetEig(nodes, beams, capAt(N), dry) * dt; };
  let N = byW;
  if (metric(N) > GEN_NET_MAX) {
    let lo = byW, hi = legacy;
    if (metric(hi) > GEN_NET_MAX) return netGuard(atCap());      // no step under the old one holds: the old rule (G2630: cut at the cap; LAZAIR-TWIN: proved)
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (metric(mid) <= GEN_NET_MAX) hi = mid; else lo = mid; }
    N = hi;
  }
  if (N >= legacy) return legacy;
  const cap = capAt(N);
  for (const b of beams) { const c = cap(b); if (c < b.c) { b.cSized = b.c; b.c = c; } }
  return N;
}
// THE FLIGHT BOX (G610, PHYSICS PERF - the metal wing box). An alloy wing box (the WB-WB beams on
// ~0.9 kg nodes) asks 213-265 substeps per beam, so every metal build flew at the 200 cap - for an
// axial mode of the box at a kilohertz and more that no flight dynamics can see: the metal Cessna's
// lowest wing mode is two orders under it. Where the springs set a step over GEN_BOX_N, the FLIGHT
// flies a box softened to that step: every WING spring (cls 'wing' - the spars, the ribs, the
// diagonals, the carry-through) past omega dt GEN_WDT_MAX at the new step is cut to it, and its
// damper with it by the same sqrt, so each softened beam keeps its own damping ratio (the box rings
// and dies as the true one does); a damper anywhere past c dt at the new step is cut to it, as G580
// does. Taken only if the whole NETWORK holds the integrator's margin (genNetEig, the same <= 3.0 as
// G580 - the per-beam bound alone diverged at 80 substeps, measured) and no spring flies softer than
// GEN_BOX_KMIN of its true k; the smallest such step at or over GEN_BOX_N and every non-wing spring's
// own need, never more than the true one. Nothing else moves: the fuselage, the tail, the gear and
// every mass fly as built.
// The TRUE box is kept on the beam (kTrue, cTrue: what the true step flies) and it is what every
// structural number reads: the load test (65_gen_loadtest) and GATE FLEX fly it (sim.trueBox()), and
// the solver's strain in flight is reported against the true k - the force the soft spring carries
// over the true stiffness, which is what the real wing's strain is under the same load.
// The user's rule: "I'm OK with it, but I don't want to fake the test. Let the test test the actual
// wing." Measured on the metal Cessna: 200 -> 120 substeps, the wing's tips 2-3 mm more bend in
// cruise (HANDOVER G610).
const GEN_BOX_N = 120;
const GEN_BOX_KMIN = 0.25;
// THE FLOAT IS A RIGID BODY (G790, W-CHECK - the float keel's step, PHYSICS PERF's own chantier). A float's hull is
// 15 nodes held by 45 members (61_gen_frame, kMul 8, damped at zeta ~1.9) AND one shape-matched cluster with no
// omega: the solver projects every node onto the hull's rigid fit every substep and takes the deformation out of
// the velocities with it (30_solver shapeMatch, al = 1). So each substep starts with no stretch and no stretch
// rate in any member inside the hull: their forces are zero there, whatever their k and c - no frequency, nothing
// for the integrator to carry. Measured on the user's Cessna on floats: the 90 members with k = c = 0 fly the
// same 56 s take-off run (the CG 0.5 mm apart after 1 s, under 1 m after 700 m of hump and porpoise, V to 0.1 m/s,
// the lift-off in the same second). Yet the network's power iteration counted them: their dampers summed on each
// hull node were 2.93 of the float Cessna's 3.61 at 200 (5.67 at 120), which is the whole reason G610's box
// refused it and it flew 200. The box's network is the aeroplane AS IT FLIES: the members inside one rigid float
// cluster are left out of it (and out of the non-wing springs' need), and nothing of theirs is softened or cut -
// the hull's members, the struts and every strain readout keep what the builder gave them. Only 'float' clusters
// (the other rigid groups - the fin, a rod, a boom with omega 0 - are the same physics, not asked here).
function genRigidFloatOf(nodes, clusters) {
  const tag = new Int32Array(nodes.length);
  let t = 0;
  for (const C of clusters || []) if (C && C.cls === 'float' && !(C.omega > 0) && C.nodes) { t++; for (const i of C.nodes) tag[i] = t; }
  return t ? b => tag[b.a] !== 0 && tag[b.a] === tag[b.b] : null;
}
function genFlightBox(nodes, beams, N0, clusters) {
  if (!(N0 > GEN_BOX_N)) return N0;
  const dry = i => ((nodes[i].mFuel || nodes[i].mWater) ? Math.max(0.5, nodes[i].m - (nodes[i].mFuel || 0) - (nodes[i].mWater || 0)) : nodes[i].m);
  const invOf = b => 1 / dry(b.a) + 1 / dry(b.b);
  const hull = genRigidFloatOf(nodes, clusters);
  const net = hull ? beams.filter(b => !hull(b)) : beams;   // G790: the network the integrator carries
  let wOther = 0, anyWing = false;
  for (const b of net) { if (b.cls === 'wing') anyWing = true; else wOther = Math.max(wOther, Math.sqrt(b.k * invOf(b))); }
  if (!anyWing) return N0;
  const lo = Math.max(GEN_BOX_N, Math.ceil(wOther / (60 * GEN_WDT_MAX)));
  if (lo >= N0) return N0;
  const kAt = N => { const w = GEN_WDT_MAX * 60 * N; return b => (b.cls === 'wing' ? Math.min(b.k, w * w / invOf(b)) : b.k); };
  const cAt = N => { const kf = kAt(N); return b => (hull && hull(b) ? b.c : Math.min(b.c * Math.sqrt(kf(b) / b.k), GEN_CDT_MAX * 60 * N / invOf(b))); };
  const holds = N => {
    const kf = kAt(N);
    for (const b of beams) if (kf(b) < GEN_BOX_KMIN * b.k) return false;
    const dt = 1 / (60 * N);
    return genNetEig(nodes, net, kf, dry) * dt * dt + 2 * genNetEig(nodes, net, cAt(N), dry) * dt <= GEN_NET_MAX;
  };
  let N = lo;
  if (!holds(N)) {
    let a = lo, z = N0 - 1;
    if (z <= a || !holds(z)) return N0;              // no softer step holds: the true box flies
    while (z - a > 1) { const mid = (a + z) >> 1; if (holds(mid)) z = mid; else a = mid; }
    N = z;
  }
  const kf = kAt(N), cf = cAt(N);
  for (const b of beams) {
    const k = kf(b), c = cf(b);
    if (k < b.k || c < b.c) { b.kTrue = b.k; b.cTrue = b.c; b.k = k; b.c = c; }
  }
  return N;
}
// the flight def's TRUE twin: the actual wing (kTrue, cTrue) at the step it needs - for a reader that
// builds its own sim off a def (a sim in hand switches itself: sim.trueBox()). The def itself when
// nothing was softened.
function genTrueBox(def) {
  if (!def || !def.beams || !def.beams.some(b => b.kTrue != null)) return def;
  const beams = def.beams.map(b => {
    if (b.kTrue == null) return b;
    const o = Object.assign({}, b, { k: b.kTrue, c: b.cTrue });
    delete o.kTrue; delete o.cTrue;
    return o;
  });
  const params = Object.assign({}, def.params, { substeps: def.params.substepsTrue });
  delete params.substepsTrue;
  return Object.assign({}, def, { beams, params });
}
// the network's highest eigenvalue of M^-1/2 A M^-1/2, A the axial springs (val = k: omega^2) or dampers
// (val = c: the damping rate), each beam along its rest direction, dry masses; power iteration from a
// fixed start (deterministic), 600 passes, and 5 % over what it reads (it converges from below)
const GEN_NET_MAX = 3.0;
const GEN_NET_HARD = 4.0;      // LAZAIR-TWIN: symplectic Euler's own edge on a damped mode, (omega dt)^2 + 2 gamma dt < 4
function genNetEig(nodes, beams, val, dry) {
  const n = nodes.length, sm = new Float64Array(n);
  for (let i = 0; i < n; i++) sm[i] = 1 / Math.sqrt(dry(i));
  const B = beams.length, dA = new Int32Array(B), dB = new Int32Array(B), D = new Float64Array(B * 3), V = new Float64Array(B);
  for (let q = 0; q < B; q++) {
    const b = beams[q], pa = nodes[b.a].p, pb = nodes[b.b].p;
    const dx = pb[0] - pa[0], dy = pb[1] - pa[1], dz = pb[2] - pa[2], L = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    dA[q] = b.a; dB[q] = b.b; D[q * 3] = dx / L; D[q * 3 + 1] = dy / L; D[q * 3 + 2] = dz / L; V[q] = val(b);
  }
  let x = new Float64Array(n * 3), y = new Float64Array(n * 3), lam = 0;
  for (let i = 0; i < x.length; i++) x[i] = CORE_MATH.sin(i * 1.7 + 0.3);
  for (let it = 0; it < 600; it++) {
    y.fill(0);
    for (let q = 0; q < B; q++) {
      const a3 = dA[q] * 3, b3 = dB[q] * 3, sa = sm[dA[q]], sb = sm[dB[q]], d0 = D[q * 3], d1 = D[q * 3 + 1], d2 = D[q * 3 + 2];
      const r = V[q] * (d0 * (x[b3] * sb - x[a3] * sa) + d1 * (x[b3 + 1] * sb - x[a3 + 1] * sa) + d2 * (x[b3 + 2] * sb - x[a3 + 2] * sa));
      y[b3] += d0 * r * sb; y[b3 + 1] += d1 * r * sb; y[b3 + 2] += d2 * r * sb;
      y[a3] -= d0 * r * sa; y[a3 + 1] -= d1 * r * sa; y[a3 + 2] -= d2 * r * sa;
    }
    let nrm = 0; for (let i = 0; i < y.length; i++) nrm += y[i] * y[i];
    nrm = Math.sqrt(nrm); lam = nrm; if (!(nrm > 0)) return 0;
    for (let i = 0; i < y.length; i++) x[i] = y[i] / nrm;
  }
  return lam * 1.05;
}

// ---------------------------------------------------------------------------
// AUTOPILOT GAIN SYNTHESIS.
//
// HANDOVER doctrine: "gains scale with airframe timescale ~ span/V", and
// wrong-scale D-gains cause slew-rate limit cycles. Taken literally that says
// omega ~ 1/tau — but reconstructing the fleet's own hand-tuned gains through a
// plant model says otherwise. omega*tau(span/V) scatters 0.6-3.6 across the
// fleet, so it is NOT the invariant. Normalise instead by the plant's OWN
// damping time constant (Ixx/-Lp for roll, Iyy/-Mq for pitch) and the
// independently-tuned fiches collapse onto two numbers per axis:
//
//   axis   omega*tau_plant                        zeta
//   roll   cub .66 jodel .49 c172 .82 dc3 .56     1.63 1.68 1.57 1.91
//          chnk .58 drone 1.30                    2.38 1.34
//   pitch  cub 1.11 jodel 1.88 c172 1.30 dc3 1.37 2.92 1.72 2.15 1.78
//          chnk 1.25 drone 1.33                   1.31 0.95
//
// A 10.9 t DC-3 and a 230 kg Chinook agreeing within a factor of 1.7 is the
// physics showing through. The targets below are those clusters' centres.
// Measured need: placement offsets barely move the loop (roll omega*tau holds
// 0.61-0.62 across every offset) — it is WING SPAN that breaks it. At 13 m the
// untuned loop fell to 0.43 with zeta 2.50, both outside everything the fleet
// has ever flown.
const GEN_LOOP = { rollWT: 0.62, rollZeta: 1.70, pitchWT: 1.30, pitchZeta: 1.90 };

// Rigid-body plant at cruise: control authority, natural damping, inertias.
// Analytic from the strips — the same model the solver integrates, so these are
// the real numbers rather than an estimate of them.
function genPlant(nodes, strips, P, V) {
  // AT THE DATUM, deliberately: these gains size the autopilot's loops once,
  // at the design condition, and a real aeroplane's control throws do not
  // grow to compensate for thin air either. DECLARED CONSEQUENCE (G72): the
  // AP is honestly sloppier at altitude.
  const q = 0.5 * RHO * V * V;
  let M = 0, cx = 0, cy = 0, cz = 0;
  for (const n of nodes) { M += n.m; cx += n.p[0]*n.m; cy += n.p[1]*n.m; cz += n.p[2]*n.m; }
  cx /= M; cy /= M; cz /= M;
  let Ixx = 0, Iyy = 0;
  for (const n of nodes) {
    const dx = n.p[0]-cx, dy = n.p[1]-cy, dz = n.p[2]-cz;
    Ixx += n.m * (dy*dy + dz*dz); Iyy += n.m * (dx*dx + dy*dy);
  }
  const aW = P.polarWing.a3d, aT = P.polarTail.a3d;
  // ShC and ShD are the SAME area on a conventional tail and different on a V.
  // A ruddervator DEFLECTION makes alpha in the panel's own frame, so only the
  // force needs projecting: one cos. A pitch RATE reaches the panel through its
  // tilted normal and the force is projected again: two. Using one number for
  // both would over-damp a V-tail by cos G and mis-tune its pitch loop.
  let Lda = 0, Lp = 0, ShC = 0, ShD = 0, arm = 0;
  const px = ws => { let x = 0; for (const [i, w] of ws) x += nodes[i].p[0] * w; return x; };
  // G185: a second plane's strips carry ITS slope, as a ratio to plane 0's so
  // the monoplane sums are the same numbers they always were
  const PW = P.polarWings;
  const kA = st => (PW && PW.length > 1 && st.plane) ? PW[st.plane].a3d / aW : 1;
  for (const st of strips) {
    if (st.kind === 'wing') {
      const zc = nodes[st.fIn].p[2] + (nodes[st.fOut].p[2] - nodes[st.fIn].p[2]) * st.t;
      Lp += st.area * zc * zc * kA(st);              // roll damping, all strips
      if (st.ail) Lda += st.area * st.ail * Math.abs(zc) * kA(st);
    } else if (st.kind === 'stab') {
      ShC += st.area; ShD += st.area; arm += st.area * (px(st.w) - cx);
    } else if (st.kind === 'vtail') {
      const c = st.cosV;
      ShC += st.area * c; ShD += st.area * c * c;
      arm += st.area * c * c * (px(st.w) - cx);
    }
  }
  Lda *= q * aW * P.ailTau;                          // roll moment per unit da
  // G185: a build with NO aileron strips (every plane's aileron span 0) has
  // no roll authority — a real defect the test pilot reports, not a NaN in
  // the roll gains, so the moment is floored at a hair above nothing
  Lda = Math.max(1e-6, Lda);
  Lp = -(q * aW / V) * Lp;                           // negative: it damps
  const lh = arm / Math.max(1e-6, ShD);
  return { M, Ixx, Iyy, Lda, Lp, lh,
           Mde: q * ShC * aT * P.elevTau * lh,       // pitch moment per unit de
           Mq: -(q * aT * ShD * lh * lh) / V };
}

// Second-order placement: omega^2 = C*P/I and 2*zeta*omega*I = C*D - damping.
function genGains(pl, params) {
  const g = (C, D, I, wt, zeta) => {
    const tau = I / Math.max(1e-9, -D);              // plant's own time constant
    const w = wt / tau;
    const kp = w * w * I / Math.max(1e-9, C);
    // D can come out negative on a plant that already damps itself past the
    // target — that is a real answer, and asking for negative rate feedback is
    // not. Floor it.
    const kd = Math.max(0.01, (2 * zeta * w * I + D) / Math.max(1e-9, C));
    return [kp, kd, w, tau];
  };
  const [rollP, rollD] = g(pl.Lda, pl.Lp, pl.Ixx, GEN_LOOP.rollWT, GEN_LOOP.rollZeta);
  const [pitchP, pitchD] = g(pl.Mde, pl.Mq, pl.Iyy, GEN_LOOP.pitchWT, GEN_LOOP.pitchZeta);
  const r = (v, lo, hi) => Math.round(Math.min(hi, Math.max(lo, v)) * 1000) / 1000;
  return {
    // The bounds are limit-cycle guards, not design limits: a big-span wing
    // legitimately asks for rollP ~4, and the servo slew plus the lagged rate
    // estimate are what eventually bite. Nothing in the fleet exceeds these.
    rollP: r(rollP, 0.15, 5), rollD: r(rollD, 0.02, 3),
    pitchP: r(pitchP, 0.3, 3), pitchD: r(pitchD, 0.05, 3),
    // "Trim-heavy stable aircraft need pitchI authority" (DC-3 0.05 -> 0.25).
    // A coarse fit on three points; the Cub's 0.05 is the floor by construction.
    pitchI: r(0.05 * Math.sqrt(pl.M / 377), 0.05, 0.25),
    _plant: pl,
  };
}

// Everything the fiche's params block needs, except the two numbers that can
// only come from a wind-tunnel run (stabTrim, thrCruise) — 64_gen_build.js
// measures those with sim.probe().
function genParams(S, fr, strips) {
  const M = GEN_MATERIALS[S.material];
  const G = S.geom;
  // G140: sweepEff — the legacy field verbatim, or the area-weighted |LE
  // sweep| the three-station law derives (resolveSpec sets it either way)
  // G185: ONE POLAR PER PLANE — its own aspect ratio, section, sweep and tip;
  // DRAG-SCALE (2026-11-09): a surface's profile drag at its own chord's Reynolds number (genReK; the finish's own
  // matCd0 kept) - 1 on every chord up to GEN_DRAG.reynolds.cSurf, so the light aeroplanes' polars are as before
  const reP = (P, chord, matCd0) => {
    const k = genReK(chord, GEN_DRAG.reynolds.cSurf);
    return k === 1 || !P ? P : Object.assign({}, P, { Cd0: (P.Cd0 - matCd0) * k + matCd0 });
  };
  // the bracing penalty on Oswald is the fuselage strut's for plane 0 and
  // the interplane strut's for both planes of a biplane. genOswald itself is
  // untouched: it is the plane's SELF term, and the mutual term between the
  // planes is the solver's kernel (G185.5), never a second factor here.
  const interplane = !!(S.bracing && S.bracing.interplane && S.bracing.interplane !== 'none');
  // G213: the finish penalty is the SURFACE'S — a fabric wing on a ply
  // fuselage flies as fabric, and a carbon wing on a tube fuselage as carbon
  const polarWings = S.wings.map((wk, k) => {
    const Gk = (G.planes && G.planes[k]) || G;
    const MW = genSurfMaterial(S, 'wing', k);
    return reP(genPolar(wk.naca, Gk.AR, (k === 0 && S.wing.strut) || interplane, MW.cd0, MW.clmaxK,
                    wk.sweepEff != null ? wk.sweepEff : wk.sweep,
                    (GEN_TIPS[wk.tip] || GEN_TIPS.rounded).e, wk.laminar === 1), Gk.cBar, MW.cd0);
  });
  // PRICE-CAL step 2: an old airframe's surfaces (GEN_AGING dragK on each polar's Cd0; absent spec.aging: x1)
  const AGk = genAgingOf(S).dragK, aged = P => (AGk === 1 || !P ? P : Object.assign({}, P, { Cd0: P.Cd0 * AGk }));
  for (let k = 0; k < polarWings.length; k++) polarWings[k] = aged(polarWings[k]);
  const polarWing = polarWings[0];
  const hAR = S.tail.hSpan * S.tail.hSpan / S.tail.Sh;
  const polarTail = aged(reP(genTailPolar(hAR, genSurfMaterial(S, 'stab').cd0), S.tail.Sh / Math.max(1e-6, S.tail.hSpan),
                             genSurfMaterial(S, 'stab').cd0));   // G213
  // G115 (the review's S4): the FIN flies on its OWN aspect ratio. It flew
  // the stabiliser's for its whole life — hAR 3.7 against a real vAR of 1.9 —
  // which overstated directional stiffness and rudder power by ~25% and made
  // fin PROPORTIONS a slider that moved nothing. vHeight²/Sv is the honest
  // number, and it moves when the builder reshapes the fin. The fleet's
  // fiches never set polarFin, so the solver's fallback keeps them exact.
  const vAR = S.tail.vHeight * S.tail.vHeight / Math.max(1e-6, S.tail.Sv);
  // THE END-PLATE (TAIL CHANTIER 2 P5, ruling (n)): the tailplane at the
  // fin's root is an end plate to the fin — a conventional tail raises the
  // fin's effective aspect ratio ~1.55× (Raymer), a cruciform less, a T-tail
  // more, a V none. The one textbook term the fin was missing; it moves
  // cnBeta on every build and rides the same re-baseline as the flip below.
  const EP = GEN_RULES.finEndPlate || {};
  const tt = S.tail.type === 'v' ? 'v'
           : (S.tail.stabH || 0) >= 0.8 ? 't'
           : (S.tail.stabH || 0) >= 0.3 ? 'cruci' : 'conv';
  const vARe = vAR * (EP[tt] == null ? 1 : EP[tt]);
  const polarFin = aged(reP(genTailPolar(vARe, genSurfMaterial(S, 'fin').cd0), S.tail.Sv / Math.max(1e-6, S.tail.vHeight),
                            genSurfMaterial(S, 'fin').cd0));     // G213
  const mass = fr.cg0[3];
  // G185: the aeroplane's CLmax is its planes' area-weighted one (a monoplane's
  // is exactly its own)
  const ClMax3D = polarWings.length === 1
    ? polarWing.Cl0 + polarWing.a3d * polarWing.aStall
    : polarWings.reduce((s, p, k) => s + G.planes[k].Sw * (p.Cl0 + p.a3d * p.aStall), 0) / G.Sw;
  // Vs is an EQUIVALENT airspeed, and always was: it is computed in the datum
  // air (RHO), not in the air the aeroplane happens to be in. G72 only made
  // that explicit — the literal used to say 1.225 as if it were a fact about
  // the sky rather than the definition of the yardstick.
  // G2820: THE STOL DEVICES' CLmax, area-weighted over each plane's wing
  // strips (the stall-angle gain on the plane's own lift slope, plus the
  // cuff's camber; an automatic slat is OUT at the stall, so it counts
  // whole). The analytic Vs the AP's speed ladder hangs off must know the
  // wing it flies; the tunnel's measured stall (64 genClMax) sees the strips
  // directly. No STOL strip, no term: the sum is not even formed.
  let ClMax3Dx = ClMax3D;
  if (strips.some(st => st.stol)) {
    let gainS = 0;
    S.wings.forEach((wk, k) => {
      let A = 0, Ag = 0;
      for (const st of strips) {
        if (st.kind !== 'wing' || (st.plane | 0) !== k) continue;
        A += st.area;
        const r = st.stol;
        if (r) Ag += st.area * (polarWings[k].a3d * Math.min(r.mx, r.dAs + (r.sa || 0)) + r.dCl);
      }
      const Sk = polarWings.length === 1 ? G.Sw : G.planes[k].Sw;
      gainS += Sk * (A > 0 ? Ag / A : 0);
    });
    ClMax3Dx = ClMax3D + gainS / G.Sw;
  }
  const Vs = Math.sqrt(2 * mass * 9.81 / (RHO * G.Sw * ClMax3Dx));
  // ENGINE-COOLING: the cooling drag's climb and cruise speeds hang off the CLEAN wing's Vs - a slat or a VG kit is the
  // wing's, it does not redraw the cowl (the outlet "sized for you" is the engine's, sized on the aeroplane's own clean
  // climb; GATE STOL: the auto slat pays only its seam, the body's axial term is the clean one). The margin rows read the
  // climb the aeroplane flies (def.params.ap)
  const VsClean = ClMax3Dx === ClMax3D ? Vs : Math.sqrt(2 * mass * 9.81 / (RHO * G.Sw * ClMax3D));
  const cda = genFusCdA(S, fr, { Vs: VsClean });
  // G115: the undercarriage and bracing join the drag build-up. PERF STUDY
  // chantier 2 (2026-09-15): ADDED AS THEY ARE — the body row is a wetted
  // build-up now and contains no reference gear to subtract from; the delta
  // (genGearCdADelta) is still published as `gearDCdA`, the reading GATE
  // HONEST's relative checks are written against (spats buy, tyres cost).
  // Axial only — the cross-flow blobs keep the body's own calibrated numbers.
  const gearDCdA = genGearCdADelta(S, S.geom.semi);
  // PHYSICS-AUDIT step 5 (2026-11-22; 60_gen_spec GEN_DRAG.float): A FLOATPLANE PAYS ITS FLOATS, not a phantom wheeled
  // gear - each float its `cd` on beam x depth, the frame's exposed float members (struts, spreaders) a streamline
  // section at the truss's figure. The lift struts stay genGearCdA's; an amphibian's wheels the amph row's (below)
  const FLT = S.gear.type === 'floats' && S.gear.floats && S.gear.floats.B > 0 && S.gear.floats.H > 0 && GEN_DRAG.float ? S.gear.floats : null;
  let gearCdA = genGearCdA(S, S.geom.semi, !!FLT), floatCdA = null;
  if (FLT) {
    let Ls = 0; for (const b of fr.beams) if (b.cls === 'gear' && b.ext) Ls += b.L;
    floatCdA = { floats: 2 * GEN_DRAG.float.cd * FLT.B * FLT.H, struts: GEN_DRAG.float.strutCd * Ls * GEN_RULES.strutT };
    gearCdA += floatCdA.floats + floatCdA.struts;
  }
  // SKIS (29c_ski.js): the skis' own drag (the frame's resolved record); a PLAIN ski replaces its wheel, so that wheel's
  // bare term comes off (a ski wears no spat: clampSpec). Absent: no term, the sum as it was
  if (fr.parts && fr.parts.ski) {
    const SK = fr.parts.ski, R0 = S.gear.wheelR || 0.20, Rt = S.gear.twR || 0.10;
    gearCdA += SK.cdA - (SK.kind === 'plain' ? 2 * 0.55 * (2 * R0 * 0.76 * R0) : 0)
                      - (SK.third && SK.third.kind === 'plain' ? 0.55 * (2 * Rt * 0.76 * Rt) : 0);
    cda.drag.ski = SK.cdA;
  }
  cda.fusCdA[0] += gearCdA;
  cda.drag.gear = gearCdA;
  if (floatCdA) { cda.drag.floats = floatCdA.floats; cda.drag.floatStruts = floatCdA.struts; }
  // AMPH-FLOATS (GEAR-LEVER): AN AMPHIBIAN'S FLOAT WHEELS IN THE STREAM - four tyres (the mains single or dual) at the
  // bare tyre's Cd on diameter x width, and four short legs; in the body row like every gear (the design numbers are
  // the gear-DOWN aeroplane's) and the retraction's own cdA (30_solver takes it off as the wheels come up). Only an
  // amphibian: every other build adds nothing
  const AFw = S.gear.type === 'floats' && S.gear.floats && S.gear.floats.amph && S.gear.retract ? S.gear.floats.amph : null;
  const amphCdA = AFw ? 2 * (0.55 * 2 * AFw.rM * AFw.wM * (AFw.mainN || 1) + 0.55 * 2 * AFw.rN * AFw.wN) + 4 * 1.0 * 0.30 * 0.05 : 0;
  if (AFw) { cda.fusCdA[0] += amphCdA; cda.drag.amph = amphCdA; }
  // THE NACELLES (G179.5, the user: "add the nacelle drag for wing-mounted
  // engines"). A nose engine is inside the frontal area the fuselage row
  // already prices; every other mount hangs its engine in the airstream and
  // paid nothing — two exposed 582s with radiators on the user's twin were
  // ~0.15 m² of drag area the plaque was not charging. Per off-nose engine:
  // the engine box's own frontal (its width to the cylinder reach, its
  // height), at a bare block's Cd 0.9 — cylinders, radiator, exhaust, the
  // lot — or a cowled nacelle's 0.30 when the cage's cowl row is on. Axial
  // only, the gear-model rule: the cross-flow blobs keep their calibration.
  {
    const E = S.engBox, cowled = !!(S.cage && +S.cage.cowlOn);
    if (E && Array.isArray(S.engAt))
      for (const e of S.engAt) {
        if (!e || e.mount === 'nose') continue;
        const frontal = 2 * Math.max(E.halfW, E.cylReach || E.halfW) * 2 * E.halfH;
        cda.fusCdA[0] += (cowled ? 0.30 : 0.90) * frontal;
      }
  }
  // THE TRUSS PAYS ITS DRAG (G185). Every drawn cabane and interplane strut
  // is a streamline section strutT thick at Cd 0.10 (the lift strut's own
  // figure, 62:299); every wire a round cable wireD thick at Cd 1.0. Built
  // lengths, off the frame's own members. The Cub lift struts a biplane
  // does NOT have drop out of the gear reference delta above (its type reads
  // cantilever), which is the credit for not having them. Axial only, the
  // gear model's rule.
  // ...AND SO DO THE TAIL'S BRACE WIRES (TAIL CHANTIER 2 P4): the stab is
  // wire-braced to the fin post, and four exposed cables are real drag —
  // but they are the TAIL's, not the wing bracing's, so they are counted
  // apart. `braceDCdA` stays what its name says (the truss between the
  // planes, which a monoplane has none of, GATE HONEST's row); both are
  // paid into the same body drag area.
  // ...AND THE WIRES ARE THE WIRES THE AEROPLANE HAS (PHYSICS-AUDIT step 2, 2026-11-21): a cantilever tailplane's
  // brace wires are not `ext` (61_gen_frame, genTailBraced) and pay nothing; a biplane's flying wires pay a round
  // cable's Cd (GEN_DRAG.wire.cdRound, the 1.0 they always paid) or a streamline wire's (bracing.wireSection)
  let braceDCdA = 0, tailBraceDCdA = 0;
  const tailEnd = b => /^HT|^FIN/.test(fr.nodes[b.a].tag || '') || /^HT|^FIN/.test(fr.nodes[b.b].tag || '');
  const wireCd = S.bracing && S.bracing.wireSection === 'streamline' ? GEN_DRAG.wire.cdStream : GEN_DRAG.wire.cdRound;
  for (const b of fr.beams) {
    if (!b.ext) continue;
    if (b.cls === 'interplane' || b.cls === 'cabane') braceDCdA += 0.10 * b.L * GEN_RULES.strutT;
    else if (b.cls === 'wire') {
      if (tailEnd(b)) tailBraceDCdA += GEN_DRAG.wire.cdRound * b.L * GEN_RULES.wireD;
      else braceDCdA += wireCd * b.L * GEN_RULES.wireD;
    }
  }
  cda.fusCdA[0] += braceDCdA + tailBraceDCdA;
  cda.drag.brace = braceDCdA + tailBraceDCdA;
  // STRUT-OPTIONS (2026-11-10): THE LIFT STRUT'S SECTION AND ITS JURY STRUT PAY THEIR DRAG. Absent rows: not a key,
  // not a term (the bytes every build had).
  // ...NOT on the body's row: on the struts' own blobs (fr.refs.strutDrag, one a side; params.strutCdA, each side's
  // axial CdA - 30_solver's blob), so the drag acts where the struts are (REAL-FIGURES, 10 Nov: on the body's row it
  // acted at the cabin ring and weathercocked a rod-boom ultralight). cda.drag.strutOpt keeps the whole for the ledger
  let strutCdA = null;
  {
    const so = genStrutOptCdA(S, fr);
    if (so) {
      cda.drag.strutOpt = so.cda;
      const nb = (fr.refs && fr.refs.strutDrag && fr.refs.strutDrag.length) || 0;
      if (nb) strutCdA = [so.cda / nb, 0, 0];
      else cda.fusCdA[0] += so.cda;              // (no strut nodes: never on a strut-braced frame - the old row)
    }
  }
  // THE BELLY POD (G2410, 60d_gen_pod genPodCdA): its parasite area (Raymer's component build-up on its own wetted
  // area, the interference of a store on the fuselage in it) on the axial row; its plan and side areas on the
  // forward blob's cross-flow (it hangs under the cabin, where that blob sits); its volume joins the body's (Munk).
  // Absent with no pod: not a key, not a term (GATE POD: the pod off is the bytes it was).
  if (fr.parts.pod) {
    const pd = genPodCdA(fr.parts.pod);
    cda.fusCdA[0] += pd.cda;
    cda.fusCdA[1] += pd.crossY; cda.fusCdA[2] += pd.crossZ;
    cda.drag.pod = pd.cda;
    cda.drag.vol = (cda.drag.vol || 0) + fr.parts.pod.vol;
  }
  // TANK-FIT (Part 3): THE STRUT PODS' DRAG. A pod on each front lift strut (G477) hung in the airstream and cost
  // nothing - its kilos were billed, its drag was not. Raymer's component build-up (12.5), as the belly pod's: per pod
  // Cf (the moulded row, genPodCdA's) x FF (1 + 60/f^3 + f/400 on its own fineness) x Q 1.3 (a store hung on a strut,
  // Raymer's pylon-mounted Q) x Swet (the drawn spindle, r = R (1 - (2u-1)^2)^0.65: 0.75 pi D L, integrated). The
  // drawn pod's own size: the player's dims (L, the diameter as W), else the litres' at fineness 4 (_vessel_gen.js
  // vesselDims ogive: V = 0.55 D^2 L, a pod a side holding half). Absent with no pod: not a key, not a term.
  {
    let pc = 0;
    const cdW = (typeof GEN_MATERIALS !== 'undefined' && GEN_MATERIALS.carbon && GEN_MATERIALS.carbon.cdWet) || 0.0045;
    for (const v of ((S.energy && S.energy.vessels) || [])) {
      if (v.bay !== 'strut' || v.unmounted || !(v.capacity > 0)) continue;
      let L, D;
      if (v.dims && v.dims.L > 0 && v.dims.W > 0) { L = +v.dims.L; D = +v.dims.W; }
      else {
        const inst = (v._res && v._res.installedL) || v.capacity * 1.06;
        const V = Math.max(0.002, inst / 2 / 1000);
        D = Math.cbrt(V / (0.55 * 4)); L = 4 * D;
      }
      const f = L / Math.max(0.02, D), FF = 1 + 60 / (f * f * f) + f / 400;
      pc += 2 * cdW * FF * 1.3 * (0.75 * Math.PI * D * L);
    }
    if (pc > 0) { cda.fusCdA[0] += pc; cda.drag.strutPods = pc; }
  }
  // G2820: WHAT THE STOL WING HANGS IN THE AIR - the fences (two faces of
  // h x c each, Cf 0.008) and the endplates (two faces of the plate, Cf
  // 0.006), both sides. G2822: the force rides the strips they stand on
  // (genStrips stXcd); this is the same sum, REPORTED (gen.drag.stol) for
  // the drag build-up's readers. Absent on every aeroplane without them.
  {
    let sd = 0;
    S.wings.forEach((wk, k) => {
      const PL = (fr.parts.planes && fr.parts.planes[k]) || fr.parts;
      const semi = k === 0 ? S.geom.semi : (PL.semi != null ? PL.semi : 0.5 * wk.span);
      const cAt = z => (PL.chordAt || fr.parts.chordAt)(z);
      const TIP = GEN_TIPS[wk.tip] || GEN_TIPS.rounded;
      if (TIP.plate) { const c = cAt(semi); sd += 2 * 2 * (TIP.plate[0] * c) * (TIP.plate[1] * c) * 0.006; }
      // TIP-SKID: the skids' legs (both sides), reported with the devices (the same sum genStrips' tip strip flies)
      if (k === 0 && wk.tipSkid > 0 && typeof GEN_TIP_SKID !== 'undefined') sd += 2 * 2 * wk.tipSkid * 2 * GEN_TIP_SKID.r * GEN_TIP_SKID.cd;
      const CTk = k === 0 ? S.controls : wk.controls;
      const aSt = CTk && CTk.aileron ? (1 - CTk.aileron.span) * semi : semi;
      for (const zf of genStolFences(wk.stol, semi, PL.zRoot, aSt, CTk && CTk.aileron ? CTk.aileron.span : 0)) {
        const c = cAt(zf);
        sd += 2 * 2 * (GEN_STOL.fence.h * c) * c * GEN_STOL.fence.cf;
      }
    });
    if (sd > 0) cda.drag.stol = sd;      // G2822: reported; the force rides the strips (genStrips stXcd)
  }
  // PRICE-CAL step 2: an old airframe's drag (60_gen_spec GEN_AGING; absent spec.aging: x1, as before)
  const AGd = genAgingOf(S).dragK;
  if (AGd !== 1) { cda.fusCdA[0] *= AGd; cda.fusCdA[1] *= AGd; cda.fusCdA[2] *= AGd; for (const k of [0, 1, 2]) if (cda.fusCdAAft && cda.fusCdAAft[k]) cda.fusCdAAft[k] *= AGd; }
  if (AGd !== 1 && strutCdA) strutCdA[0] *= AGd;   // STRUT-OPTIONS: the struts' own blobs age as the body's row does
  cda.drag.axial = cda.fusCdA[0];
  // Control effectiveness from surface chord. The reference pairs are the
  // fleet's own calibrated numbers at the default chord fractions, so a stock
  // aeroplane reproduces them exactly and theory only supplies the trend.
  const CT = S.controls;
  // STABILATOR (1 Dec): an all-moving tailplane's effectiveness is its travel's on the elevator's footing (60_gen_spec
  // genStabilatorOf); its down travel rides beside it (the solver reads elevTauDn only when it is there)
  const STB = genStabilatorOf(S);
  const elevTau = STB ? STB.tauUp : genTauAt(CT.elevator.chord, 0.40, 0.50);
  const rudTau  = genTauAt(CT.rudder.chord,   0.42, 0.55);
  const ailTau  = genTauAt(CT.aileron.chord,  0.22, 0.35);
  // High lift. dCl scales off the reference chord the table is quoted at; the
  // pitching moment is DERIVED from the lift increment, not chosen separately
  // (see GEN_FLAP_CM — both flapped fiches agree on the ratio).
  // (biplane audit, 2026-09-21: the record is the REFERENCE plane's flap —
  // plane 0's when it has one, else the first plane's that does, so a
  // biplane flapped on its lower plane only has a record; genStrips scales
  // every other plane's flap fraction to it)
  const FREF = genFlapRef(S) || CT.flap;
  const FL = GEN_FLAPS[FREF.type];
  let flaps;
  if (FL.dCl > 0) {
    const kc = genFlapTau(FREF.chord) / genFlapTau(GEN_FLAP_CREF);
    const dCl0 = FL.dCl * kc;
    flaps = { to: GEN_FLAP_TO, ldg: 1, rate: FL.rate, dCl0,
              dCd0: FL.cd * kc, dAStall: 0.02, dCm0: GEN_FLAP_CM * dCl0 };
    // G2820: FOWLER AREA GROWTH on the record's plane - the camber is the
    // slotted row's, the rest is the chord the strips grow (`fg`, genStrips)
    const rk = genFlapRefK(S), rw = rk >= 0 ? S.wings[rk] : null;
    if (rw && rw.stol && rw.stol.grow && FL.slide > 0) {
      const d2 = GEN_FLAPS[GEN_STOL.growCamber].dCl * kc;
      flaps.dCl0 = d2; flaps.dCm0 = GEN_FLAP_CM * d2; flaps.grow = 1;
    }
  }
  const P0 = { polarWing, polarTail, elevTau, ailTau };
  const ap = genAP(S, Vs, mass);
  // synthesise the attitude-loop gains from the plant this airframe actually
  // is, rather than inheriting the Cub's
  const pl = genPlant(fr.nodes, strips, P0, ap.VCruise);
  Object.assign(ap, genGains(pl, P0));
  return {
    name: S.name, viewDist: Math.max(9, 1.4 * S.wing.span),
    powerplant: S.engine,
    // G134: the def carries its OWN engine facts — the solver's aspiration
    // read, the plaque's engine line and the coming burn/ventilation models
    // consume these instead of re-looking-up the registry at runtime. For a
    // fiche this IS the registry row's engine dict, so nothing moves.
    // (PRICE-CAL step 2: the solver's torque from a tired engine's power, a copy; absent spec.aging: the row itself)
    engine: (() => { const E0 = (S.pplant || POWERPLANTS[S.engine]).engine, k = genAgingOf(S).powerK;
      return k < 1 ? Object.assign({}, E0, { powerW: E0.powerW * k }) : E0; })(),
    // HOW MANY ENGINES, which is NOT how many mount nodes. `refs.engine` is the
    // two mount points of one engine here, and the solver used to multiply
    // thrust by its length — so a generated single fell on 2x its own prop.
    // Stated explicitly rather than left to the solver's `|| 1` fallback: a twin
    // is a real aeroplane in this spec and the day `engines` has two entries
    // this must already be right.
    nEngines: S.engines.length,
    // GLIDERS (WS-524): the glider's own tow line force, N (gear.towLineDaN; the key only when set): tow.js / winch.js
    ...(S.gear && +S.gear.towLineDaN > 0 ? { towLineN: S.gear.towLineDaN * 10 } : {}),
    engTilt: S.engines.map(e => (+e.tilt || 0) * Math.PI / 180),   // G477: downthrust +, per engine
    // WS-027 / WS-065 (the user's Lazair: "the thrust direction, not updated and pointing downwards"): THE SHAFT'S AXIS
    // ON A ROD. The solver turns each engine's force from the body line (the nose ring to the tail post: xAft), which
    // is the design's x on a fuselage, but a rod boom climbs (cage rodIncl): the Lazair's line stands 10.8 deg tail-up
    // in the design frame, so its thrust (and a pusher's wash on the tail) pushed 10.8 deg DOWN of the drawn shaft
    // (its -7.5 deg up-tilt flew as 3.3 deg down). On a rod the shaft (design x turned by the tilt) is written on the
    // body's own axes: [A, B] per engine, the force -(A xAft + B yUp). Absent on every other build (the old line)
    ...(S.fuse && S.fuse.boom === 'rod' && fr.refs && fr.refs.noseFrame && fr.refs.tailMid && fr.refs.upLo && fr.refs.upHi ? { thrAxis: (() => {
      const N = fr.nodes, avg = ids => [0, 1].map(k => ids.reduce((s, i) => s + N[i].p[k], 0) / ids.length);
      const n0 = avg(fr.refs.noseFrame), t0 = avg(fr.refs.tailMid), lo = avg(fr.refs.upLo), hi = avg(fr.refs.upHi);
      let ax = t0[0] - n0[0], ay = t0[1] - n0[1], bx = hi[0] - lo[0], by = hi[1] - lo[1];
      const la = Math.hypot(ax, ay) || 1, lb = Math.hypot(bx, by) || 1; ax /= la; ay /= la; bx /= lb; by /= lb;
      const det = ax * by - ay * bx || 1;
      // design X = al a + be b, design Y = ga a + de b; the shaft (downthrust +) = cos(t) X + sin(t) Y
      const al = by / det, be = -ay / det, ga = -bx / det, de = ax / det;
      return S.engines.map(e => { const t = (+e.tilt || 0) * Math.PI / 180, c = CORE_MATH.cos(t), s = CORE_MATH.sin(t);
        return [c * al + s * ga, c * be + s * de]; });
    })() } : {}),
    // G194: per engine, the hand and the side (the viewer spins each prop by
    // its own lever and sense; the solver reads only the count)
    engines: (S.engAt || []).map(e => Object.assign({ sense: e.sense || 1, side: e.side || 0 }, e.no ? { no: e.no } : {})),
    // THE PROP IS THE AEROPLANE'S, not the powerplant's. The solver prefers this
    // over POWERPLANTS[powerplant].prop when it is present, and a fiche never
    // sets it — so the fleet reads the registry exactly as before.
    // G2080: + I, the disc's polar moment (the gyroscopic couple), from the blades' own mass
    prop: { D: S.prop.D, Tstatic: S.prop.Tstatic, kV2: S.prop.kV2,
            I: S.prop.mass > 0 ? GEN_PROP_IK * S.prop.mass * (S.prop.D / 2) * (S.prop.D / 2) : 0 },
    // PROPELLER n: an engine's own propeller (60_gen_spec S.engProps), per engine, null where it shares; absent otherwise
    ...(S.engProps ? { props: S.engProps.map(q => q ? { D: q.D, Tstatic: q.Tstatic, kV2: q.kV2,
                                                          I: q.mass > 0 ? GEN_PROP_IK * q.mass * (q.D / 2) * (q.D / 2) : 0 } : null) } : {}),
    // THE PANEL ARC (session 1): what the burn drains and the fuel gauge
    // reads in. A liquid aeroplane's litres come out of the drained `mFuel`
    // through its fuel's density; a pack has a capacity and a state of
    // charge instead (nothing drains — cells weigh the same empty).
    energy: (S.energy && S.energy.kind === 'battery')
      ? { kind: 'battery', kWh: +S.energy.kWh || 0 }
      : { kind: 'fuel', kgL: (GEN_FUELS[S.energy && S.energy.fuel] || GEN_FUELS.avgas100LL).kgL,
          // per tank, in spec order, what the frame billed (the fuel gauges)
          vessels: ((S.energy && S.energy.vessels) || []).map(v => ({
            bay: v.bay, litres: v._res ? +v._res.litres || 0 : 0 })) },
    // WATER TANKS (GEN_RULES.water): what the dump valve drains (the frame's `mWater` records) and where it leaves - the
    // outlets as node weights and a drop below them, for the solver and the viewer's shower (absent with none)
    ...(fr.parts && fr.parts.water ? { water: fr.parts.water } : {}),
    // AIRBRAKES (GEN_RULES.airbrake): the solver's two numbers - the lift a full-out brake spoils on the strips it
    // spans, and the plate's drag coefficient on their area (cdPlate x h) - absent with none
    ...(S.wings && S.wings[0] && S.wings[0].airbrake ? { airbrake: { spoil: GEN_RULES.airbrake.spoil,
        cd: GEN_RULES.airbrake.cdPlate * S.wings[0].airbrake.h } } : {}),
    // (WILGA-GEAR: a trailing-link leg's struts are no members - each stands in here at its stiffest, bottomed on its
    // stops, so the step is one the integrator carries; its orifice is semi-implicit and asks no step - 62c gearOleoF)
    // (PC6-OLEO: the telescopic tail strut likewise - its stop and its bearing as two members on the wheel and the foot;
    // WS-076: the bearing flies as a hold now (30_solver teleHold) - its member KEPT in the rule, the PC-6's substeps as
    // they were: dropping it is a perf question for its own A/B)
    ...genSubsteps(fr.nodes, (fr.parts && fr.parts.lever ? fr.beams.concat(fr.parts.lever.sides.map(q => ({ a: q.u, b: q.h, k: q.O.kS + q.O.kFull, c: 0, L: q.O.Lx }))) : fr.beams)
                    .concat(fr.parts && fr.parts.twOleo && fr.parts.twOleo.O ? [{ a: fr.parts.twOleo.tw, b: fr.parts.twOleo.ob, k: fr.parts.twOleo.O.kS + fr.parts.twOleo.O.kFull, c: 0, L: fr.parts.twOleo.hd },
                                                                              { a: fr.parts.twOleo.tw, b: fr.parts.twOleo.ob, k: fr.parts.twOleo.kLat, c: fr.parts.twOleo.cLat, L: fr.parts.twOleo.hd }] : []), fr.clusters),   // substeps (+ substepsTrue where the flight box is softened, G610; a float's rigid hull out of its network, G790)
    polarWing, polarTail, polarFin,
    // G185: one polar PER PLANE (polarWing stays the alias of plane 0's —
    // GATE GEN's G9 and every reader of the flat name keep working)
    polarWings,
    elevTau, rudTau, ailTau, downwash: 0.40,
    ...(STB ? { elevTauDn: STB.tauDn } : {}),
    // G185.5: a biplane flies the vortex model's downwash on its tail (its
    // planes' mutual field always); a monoplane keeps the calibrated 0.40 and
    // only MEASURES what the kernel says (gen.dEpsDa) — the flip is the next
    // arc's, with those numbers as its anchors. core: the Rankine radius as
    // a fraction of the source strip's chord; kProbe: fixed-point passes.
    // THE FLIP (TAIL CHANTIER 2 P5, ruling (o), RULED by the user 2026-09-07):
    // every build flies the vortex downwash — the elliptic kernel at each
    // aeroplane's own tail position — where monoplanes flew the 0.40
    // constant (G197 measured the stock at 0.318 and left the flip to the
    // user). One fleet re-baseline, with the seed and the end-plate.
    downwashModel: 'vortex',
    induction: { core: 0.30, kProbe: 3, loading: 'elliptic' },  // G197: the sources shed the polar's loading
    flaps,
    stabTrim: 0, sparSpacing: fr.parts.sparSpacing,
    fusCdA: cda.fusCdA, fusCdAAft: cda.fusCdAAft,
    ...(strutCdA ? { strutCdA } : {}),   // STRUT-OPTIONS: the struts' own blobs (the key only then)
    // G461 (the 172's neutral point): THE BODY'S OWN PITCHING MOMENT and the
    // TAIL'S DYNAMIC-PRESSURE EFFICIENCY, the two textbook terms the probe
    // had no word for. A body in potential flow carries a destabilising
    // moment dM/dalpha = 2 q (k2 - k1) Vol (Munk); the parts of it in the
    // wing's upwash and downwash count more and less (Multhopp), taken as
    // one factor GEN_RULES.bodyMunkK on the volume the wetted-area walk
    // sums. The fuselage blobs stay: they are the crossflow force, the
    // damping and the weathercocking; this is the couple they cannot make.
    // tailEta: the stab's q behind the body (0.9 conventional; the propwash
    // is already in its local wind).
    bodyMunk: { vol: cda.drag.vol || 0, K: GEN_RULES.bodyMunkK == null ? 0.75 : GEN_RULES.bodyMunkK },
    tailEta: GEN_RULES.tailEta == null ? 1 : GEN_RULES.tailEta,
    // the solver turns the rolling direction by -twSteer*dr, so a NOSEwheel
    // wants the opposite sign from a tailwheel (C172 fiche, sign verified there)
    twSteer: S.gear.type === 'tricycle' || AFw ? -0.35 : 0.5,   // (AMPH-FLOATS: the bows' nose wheels steer as a tricycle's)
    // THE BRAKES' HOLD (GEN_BRAKES): the most a main's brake holds, N - the key only when the build has brakes chosen
    ...(genBrakeOf(S) ? { brakeN: genBrakeOf(S).perWheelN } : {}),
    // G3800 (TAILWHEELS): a taildragger's tail contact, 30_solver twLine's law: 2 lockable, 3 fixed, 4 skid - the key
    // only when chosen (absent: 1, the steerable Scott-type wheel, every taildragger's default)
    ...(S.gear.type !== 'tricycle' && S.gear.twMode ? { twMode: { lock: 2, fixed: 3, skid: 4 }[S.gear.twMode] } : {}),
    // MONOWHEEL: a NOSE SKID (a tricycle's third unit on the skid row, 4) slides on the tail skid's law - the key on a
    // tricycle only then (its nose wheel stays the rudder's, no key, as before)
    ...(S.gear.type === 'tricycle' && S.gear.twMode === 'skid' ? { twMode: 4 } : {}),
    // GLIDERS (WS-524): the launch wheel under that nose skid (30_solver LW) - the key only when fitted
    ...(S.gear.type === 'tricycle' && S.gear.twMode === 'skid' && S.gear.launchWheel === true ? { launchWheel: 1 } : {}),
    // RETRACT-1 (RETRACT-STUDY §3.1): the retractable gear - the key only when chosen. `cdA` is the gear's own drag area
    // (genGearCdA, inside fusCdA[0] as on every build: every design-time number - the plaque, the AP's speeds - stays the
    // gear-DOWN aeroplane's), which the solver takes back off as the gear comes up (30_solver gearPos)
    ...(S.gear.retract ? { retract: { time: S.gear.retract.time, act: S.gear.retract.act, emerg: S.gear.retract.emerg, ...(S.gear.type === 'taildragger' ? { fixedTw: true } : {}),
                                       // (TAIL-RETRACT: a taildragger's mains only - its tailwheel and its lift struts stay out)
                                       cdA: AFw ? amphCdA : S.gear.type === 'taildragger' ? genGearCdAMains(S) : (cda.drag.gear || 0),   // (AMPH-FLOATS: the float wheels' own)
                                       ...(S.gear.type === 'taildragger' ? { tail: true } : {}),
                                       // G1: the fraction (1 unless partial) and the measured lift (null: the frame's rule)
                                       frac: S.gear.retract.frac || 1, lift: S.gear.retract.lift || null } } : {}),
    // G1844 (DMG-TYRE): the tyres' cornering stiffness per unit load (/rad, TYRE_CN): the mains by the build's wheel
    // carcass (the cage's whProfile: 0 standard, 1 tundra balloon, 2 slim; a spec without a cage reads standard), the
    // third wheel by what it is (a tailwheel or a nose wheel). The third wheel is steered by the rudder as the solver
    // has always flown it - but the gear page's tail contact (G3800: 30_solver twLine - steerable, lockable, fixed or a skid; the row's old
    // 'castor' was the picture's only)
    tyre: (() => {
      const prof = Math.round(+((S.cage && S.cage.whProfile) || 0));
      return { main: TYRE_CN[prof === 1 ? 'tundra' : (prof === 2 || prof === 3) ? 'slim' : 'standard'],   // (a bicycle tyre: the slim's)
               tw: TYRE_CN[S.gear.type === 'tricycle' ? 'nosewheel' : 'tailwheel'] };
    })(),
    ap,
    gen: { Vs, ClMax3D: ClMax3Dx, Sw: G.Sw, AR: G.AR, cBar: G.cBar, mass,
           Sh: S.tail.Sh, Sv: S.tail.Sv, hAR, vAR, gearDCdA, braceDCdA, tailBraceDCdA, plant: pl,
           drag: cda.drag,          // chantier 2: the body's build-up, piece by piece
           // G185: the planes' own numbers beside the combined ones, the
           // combined MAC's leading edge (the % MAC datum on a biplane — a
           // monoplane keeps its wing's xLE), and the span the yaw instrument
           // divides by
           span: G.span,
           planes: S.wings.map((wk, k) => {
             const Gk = (G.planes && G.planes[k]) || G, p = polarWings[k];
             return { Sw: Gk.Sw, AR: Gk.AR, cBar: Gk.cBar, span: Gk.span, xAC: Gk.xAC,
                      a3d: p.a3d, eAR: p.eAR, aStall: p.aStall };
           }),
           xLEmac: S.wings.length > 1 ? G.xAC - 0.25 * G.cBar : S.wings[0].xLE,
           gap: G.gap, stagger: G.stagger, decalage: G.decalage },
  };
}
