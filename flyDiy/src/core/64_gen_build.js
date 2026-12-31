// ============================================================
// GARAGE 5/5 — the BUILD. Spec in, fiche out.
//
// buildGen(spec) is the entry point the sim, the gates and the viewer all
// use. Two of the fiche's numbers cannot be reasoned out of the geometry —
// the stabiliser trim setting and the cruise throttle — so the garage does
// what a builder does: it puts the aeroplane in the tunnel. sim.probe()
// already exists for exactly this (30_solver.js), is deterministic, and costs
// one strip pass per call.
//
// shakedown() is the same instrument turned into the garage's readout: stall
// speed, cruise L/D, static margin, three-point attitude, prop clearance.
// ============================================================

// Prescribed-flow probe at a given body angle of attack. The aeroplane is in
// its rest pose (reset translates, never rotates), so the body frame is level
// and Fy reads as lift.
function genProbeAt(sim, V, a) {
  const [xA, yU] = sim.axes();
  const vel = [0, 0, 0];
  for (let k = 0; k < 3; k++) vel[k] = -V * (CORE_MATH.cos(a) * xA[k] + CORE_MATH.sin(a) * yU[k]);
  const r = sim.probe(vel);
  r.tailEps = sim.out.tailEps || 0;          // G185.5: the measured downwash
  // forward unit vector: drag is the aero force opposing it
  r.drag = -(r.Fx * -CORE_MATH.cos(a) * xA[0] + r.Fy * -CORE_MATH.cos(a) * xA[1] + r.Fz * -CORE_MATH.cos(a) * xA[2])
           - (r.Fx * -CORE_MATH.sin(a) * yU[0] + r.Fy * -CORE_MATH.sin(a) * yU[1] + r.Fz * -CORE_MATH.sin(a) * yU[2]);
  return r;
}

// G115 — THE FIN EXISTS NOW (the review's sharpest finding: "probe() returns
// yawLeft and nothing in the repo ever reads it; the fin is the one major
// surface the player can size with no consequence and no readout"). A
// sideslip probe at cruise speed, a small beta either side, and the
// WEATHERVANE STIFFNESS is the slope — normalised to Cn_beta on wing area
// and span: the directional analogue of the static margin. Positive is
// stable (nose swings back into the wind); the sign convention is verified
// against the whole fleet by the G115 yaw probe (retired with the fleet,
// 2026-09-05; its numbers are in HANDOVER's G115).
function genYawStiff(sim, def, V) {
  const bet = 0.06;
  const yaw = b => sim.probe(
    [-V * CORE_MATH.cos(b), 0, -V * CORE_MATH.sin(b)]).yawLeft;
  const dN = (yaw(bet) - yaw(-bet)) / (2 * bet);
  const g = def.params.gen || {};
  // G185: the span itself when the build states it; the AR back-derivation
  // for a def that does not
  const Sw = g.Sw || 10, b = g.span || Math.sqrt(Sw * (g.AR || 6));
  // minus: with this velocity construction the whole fleet measures a
  // NEGATIVE slope when stable (verified by the G115 yaw probe — every
  // fiche and the stock build), so the sign is flipped once, here, and
  // stable reads positive the way the static margin does.
  return -dN / (0.5 * RHO * V * V * Sw * b);
}

// Free-air CLmax by alpha sweep — the same scan GATE FLAPS runs on the fleet.
// `flap` is the deflection to hold during the sweep, so one function measures
// both the clean and the flapped maximum.
function genClMax(def, flap) {
  const sim = makeSim(def, null);
  sim.reset(0);
  sim.ctl.flap = flap;
  let Sw = 0;
  for (const st of def.strips) if (st.kind === 'wing') Sw += st.area;
  const V = 30;
  let CLmax = 0, aStall = 0;
  // Sweep starts at -2, not 2: a low-incidence generated wing can trim
  // negative, and the ATTITUDE the peak occurs at is now a return value.
  // Numerically inert for CLmax — -2 + 16*0.25 lands exactly on the old 2, so
  // the grid is identical and nothing below the stall can out-lift the peak.
  // G2820: a STOL wing (slats, VGs, a cuff) stalls past 22 deg - the sweep
  // runs on to the devices' cap, on that wing only (every other wing's grid
  // is the one it always had)
  const aTop = def.strips.some(st => st.stol && (st.stol.dAs > 0 || st.stol.sa > 0)) ? 22 + Math.ceil(GEN_STOL.dAsMax * 180 / Math.PI) : 22;
  for (let a = -2; a <= aTop; a += 0.25) {
    const al = a * Math.PI / 180;
    const r = sim.probe([-V * CORE_MATH.cos(al), -V * CORE_MATH.sin(al), 0]);
    const L = -r.Fx * CORE_MATH.sin(al) + r.Fy * CORE_MATH.cos(al);
    // RHO, not the live density: every number on this sheet is quoted at the
    // datum, which is what makes them comparable between two builds and what
    // makes the speeds equivalent airspeeds (G72).
    const CL = L / (0.5 * RHO * V * V * Sw);
    if (CL > CLmax) { CLmax = CL; aStall = al; }
  }
  // aStall is a BODY angle (the probe pitches the flow about the rest pose),
  // which is what the autopilot's pitch commands are also in. The whole
  // attitude family — thMax, climbThBase, liftoffTh, flareThMax — hangs off it.
  return { CLmax, Sw, W: sim.totalM * 9.81, aStall };
}

// alpha at which lift balances weight, secant, clamped short of the stall.
function genAlphaForLift(sim, V, W, aMax) {
  let a0 = 0.01, a1 = 0.09;
  let f0 = genProbeAt(sim, V, a0).Fy - W, f1 = genProbeAt(sim, V, a1).Fy - W;
  for (let i = 0; i < 8; i++) {
    if (Math.abs(f1 - f0) < 1e-9) break;
    let a2 = a1 - f1 * (a1 - a0) / (f1 - f0);
    a2 = Math.min(aMax, Math.max(-0.06, a2));
    a0 = a1; f0 = f1; a1 = a2; f1 = genProbeAt(sim, V, a1).Fy - W;
    if (Math.abs(f1) < 0.5) break;
  }
  return a1;
}

// Solve stabTrim so the aeroplane is in pitch balance at its own cruise speed
// and its own trimmed alpha. Two-point secant on an almost perfectly linear
// relation, then one refinement — the fleet's hand-tuned values were found the
// same way, by tunnel trim at cruise.
function genTrim(def) {
  const sim = makeSim(def, null);
  sim.reset(0);
  const W = sim.totalM * 9.81;
  // G185: the lowest of the planes' stall angles bounds the trim search
  // G2822: each plane's stall angle as it flies (its STOL devices' gain on it; the section's own without)
  const aMax = 0.85 * (def.params.polarWings || [def.params.polarWing])
    .reduce((m, p, k) => Math.min(m, def.params.polarWings ? genStallAngle(def, p, k) : genStallAngle(def, p)), Infinity);
  // through the SIM, so the sheet and the aeroplane cannot disagree about how
  // much thrust there is in this air (G72). Identical at the datum.
  const Tav = v => sim.thrustAt(v, 1);
  const dragAt = v => genProbeAt(sim, v, genAlphaForLift(sim, v, W, aMax)).drag;

  // ---- CRUISE SPEED FROM THE POWER CURVE ---------------------------------
  // It used to be 1.71 * Vs flat (GEN_VRATIO), which is the Cub's ratio, and
  // that ratio is not a property of aeroplanes: across the fleet VCruise/Vs
  // scatters 1.69-2.68 (55%). Worse, it says nothing about whether the
  // aeroplane can actually GO that fast — measured, a short-span build came out
  // with thrCruise pinned at its 0.95 clamp, i.e. asked to cruise on 95% power
  // with nothing left to climb on, and it never reached circuit height at all
  // (286 s stuck in CLIMB, which IS the reported "it climbs forever").
  //
  // So solve for the speed where drag is 65% of the thrust available there.
  // Against the fleet the solution reproduces the hand-set values to
  // 0.96 +/- 0.12, and it GUARANTEES thrCruise ~ 0.65: authority in both
  // directions, which is the property the autopilot actually needs.
  {
    // The upper clamp is 2.2, not the fleet's own 2.68 (jodel) or 2.44 (c172):
    // this is the speed a CIRCUIT is flown at, and those two fiches carry
    // hand-matched circuit geometry to go with it. Left at 2.8 the 1200 hp
    // radial build solved to 69.7 m/s — a genuine 250 km/h racer, and measured,
    // it flew a 1037 m wide circuit because its turn radius no longer fitted
    // inside anything the strip could offer.
    const Vs = def.params.gen.Vs;
    let lo = 1.55 * Vs, hi = 2.2 * Vs;
    if (dragAt(lo) >= 0.65 * Tav(lo)) {
      // cannot even make the floor: it is a brick, and saying so honestly is
      // better than commanding a speed it will never see
      def.params.ap.VCruise = Math.round(lo * 10) / 10;
    } else {
      for (let k = 0; k < 18; k++) {
        const mV = 0.5 * (lo + hi);
        if (dragAt(mV) < 0.65 * Tav(mV)) lo = mV; else hi = mV;
      }
      def.params.ap.VCruise = Math.round(0.5 * (lo + hi) * 10) / 10;
    }
  }
  const V = def.params.ap.VCruise;
  const at = s => {
    def.params.stabTrim = s;
    const a = genAlphaForLift(sim, V, W, aMax);
    return { a, r: genProbeAt(sim, V, a) };
  };
  let s0 = 0, s1 = -0.08;
  let m0 = at(s0).r.pitchUp, m1 = at(s1).r.pitchUp;
  for (let i = 0; i < 4; i++) {
    if (Math.abs(m1 - m0) < 1e-9) break;
    const s2 = Math.min(0.15, Math.max(-0.25, s1 - m1 * (s1 - s0) / (m1 - m0)));
    s0 = s1; m0 = m1; s1 = s2; m1 = at(s1).r.pitchUp;
    if (Math.abs(m1) < 1.0) break;
  }
  def.params.stabTrim = s1;
  const fin = at(s1);
  // cruise throttle from the drag the tunnel just measured against the thrust
  // the prop can make at that speed. sim.thrustAt carries the aeroplane's OWN
  // prop (a GARAGE build always has one) AND its engine count — the two things
  // this block used to re-derive, and the second of which it once got wrong
  // (it read the per-disc figure while the solver flew on twice it, G4.9).
  // (PHYSICS-AUDIT step 4: the thrust runs from the idling propellers' drag to the law's thrust, T = thr Tav - (1 -
  //  thr) Dw, so the throttle that balances a drag D is (D + Dw) / (Tav + Dw); Dw 0 on a build without a propeller)
  const Tavail = sim.thrustAt(V, 1), DwC = sim.idleDragAt ? sim.idleDragAt(V) : 0;
  def.params.ap.thrCruise = Math.min(0.95, Math.max(0.15, DwC > 0 ? (fin.r.drag + DwC) / (Tavail + DwC) : fin.r.drag / Tavail));
  def.params.gen.alphaCruise = fin.a;
  def.params.gen.LD = fin.r.Fy / Math.max(1e-6, fin.r.drag);
  // G185: how the lift is shared between the planes at cruise (a monoplane's
  // is [1]); the plaque prints it and GATE BIPLANE reads it
  if (fin.r.planeFy && fin.r.planeFy.length) {
    const tot = fin.r.planeFy.reduce((s, v) => s + (v || 0), 0) || 1;
    def.params.gen.liftSplit = fin.r.planeFy.map(v => (v || 0) / tot);
  }

  // G2826: a STOL wing's approach is flown at the speed its elevator can hold (measured on the stab trim just solved)
  genStolHeld(def);
  // ---- THE APPROACH, MEASURED --------------------------------------------
  // The glideslope, the approach throttle and the pitch floor used to be the
  // Cub's three constants (gs 0.0786, thrAppr 0.35, vsFloor -0.08) on every
  // aeroplane the garage could build. HANDOVER "APPROACH" says the slope has to
  // sit below the IDLE-EQUILIBRIUM slope or the overspeed never washes off —
  // that is a measurable inequality, so measure it instead of asserting it.
  //
  // NOTE the probe runs with the prop and propwash OFF (30_solver.js), so every
  // alpha and drag here is FREE-AIR. That is exactly right for an idle
  // approach, and it is why the attitude family below hangs off the stall
  // attitude rather than off a probed climb alpha.
  {
    const A = def.params.ap, g = def.params.gen;
    const ldg = def.params.flaps ? (def.params.flaps.ldg ?? 1) : 0;
    const Va = A.VAppr;
    sim.ctl.flap = ldg;
    const aA = genAlphaForLift(sim, Va, W, aMax);
    const rA = genProbeAt(sim, Va, aA);
    // ELEVATOR REQUIRED FOR PITCH BALANCE ON FINAL. holdPitch clamps de to
    // [-0.30, +0.35] and needs headroom inside that for the loop itself, so an
    // aeroplane whose trim alone eats the stop cannot be flown down an
    // approach by any set of gains. Differenced, not solved: the relation is
    // linear in de over this range.
    sim.ctl.de = 0.20;
    const m1 = genProbeAt(sim, Va, aA).pitchUp;
    sim.ctl.de = 0;
    const dM = (m1 - rA.pitchUp) / 0.20;
    g.deAppr = Math.abs(dM) < 1e-9 ? 0 : -rA.pitchUp / dM;
    // THE TRIM BUDGET. Fleet worst is the Jodel at +0.118; the bound is 0.18 —
    // half the servo stop — so the loop keeps headroom for its own P/D/I terms.
    // Past that, NO set of gains can fly the approach: measured, a small-wing
    // build spent 64% of final with the elevator hard against its stop and
    // touched 894 m short. The cure has to be airframe-side, so make the one
    // change a builder would make — LAND IT FLAPLESS, at the clean-stall
    // approach speed — and if that does not fit either, say so in the shakedown
    // rather than ship an aeroplane that cannot be landed.
    // the elevator that balances the pitch at speed Vx and alpha ax, in the
    // flap setting the sim holds (differenced over [0, 0.20], as above)
    const deAt = (Vx, ax) => {
      const r = genProbeAt(sim, Vx, ax);
      sim.ctl.de = 0.20;
      const m2 = genProbeAt(sim, Vx, ax).pitchUp;
      sim.ctl.de = 0;
      const d = (m2 - r.pitchUp) / 0.20;
      return Math.abs(d) < 1e-9 ? 0 : -r.pitchUp / d;
    };
    // G2034 (DMG-RECAL): HALF THE STOP ON THE SIDE THE TRIM NEEDS. The budget above was written for the nose-up stop
    // (0.18 of the servo's +0.35: 0.514 of it); holdPitch's nose-DOWN stop is -0.30 (39b SERVO_GAINS deMin), so a trim
    // that needs forward stick has 0.514 x 0.30 = 0.154 of it before the loop loses its headroom. The user's Cub as the
    // game flies it (G1985: 3.4 cm aft of the file's CG) trims its full-flap approach at -0.170 prop off: inside 0.18,
    // past 0.154 - and flown, under approach power, its elevator sat on the forward stop the whole final (pitch -9.6 deg
    // at 17.5 m/s), the flare began 9 deg nose-down at 2.7 m/s of sink and it mushed on at 1.03 Vs0, 1.4-1.5 m/s, and
    // the crosswind roll-outs swung 19.5 / 28.5 deg (GATE DMGTYRE). Flapless (this rule's own cure) it lands at
    // 1.14 Vs, 0.6 m/s, and swings 8.5 / 11.1 / 13.1 deg at 3 / 4 / 5 m/s across. Of every active archetype card and
    // the five validated builds only that Cub moves (the C172-alike sits at -0.153: inside, by 0.001 - flown, its
    // final holds -0.07). The budget a trim de is judged against:
    const trimBudget = de => 0.18 * (de < 0 ? -SERVO_GAINS.deMin / SERVO_GAINS.deMax : 1);
    const rat = g.Vs / Math.max(1e-6, g.VsFlapAP || g.VsFlap);   // back onto the clean stall (G2826: from the held one)
    const landFlapless = () => {
      def.params.flaps.ldg = 0;          // the AP's flap schedule reads this
      A.VAppr *= rat; A.VApprShort *= rat;
      g.VsFlap = g.Vs; g.landsFlapless = true;
      if (g.VsFlapAP !== undefined) { delete g.VsFlapAP; delete g.VsHeld; }   // G2826: flapless, the held flap speed goes
      return genTrim(def);               // re-measure the lot at the new config
    };
    // G2810 (AVIONICS-GPS, the user 26 Oct: "do the partial-flap fix"): NOT FLAPS OR NOTHING. A builder whose full flap
    // will not trim (G2034) or flare (G970) does not take all of it away - he lands on the notch that fits. G2809's bill
    // moved the user's Cub's CG 5.9 mm aft and its full-flap trim from -0.1494 to -0.1548, past the 0.1543 budget by
    // 0.0005, and the rule took the whole flap: Vref 17.5 -> 20.6 m/s, Copperhead and East Point lost. So, first, THE
    // LARGEST LANDING SETTING, in 0.05 notches, that fits BOTH budgets - each notch measured as genTrim measures: its own
    // stall (genClMax at that setting, the same instrument as gen.VsFlap), the approach speed scaled to it, the trim on
    // final and the flare's elevator at 1.10 of its stall. Only when no notch fits does the flapless rule below stand.
    const notchFits = f => {
      const cm = genClMax(def, f), VsF = Math.sqrt(2 * cm.W / (RHO * cm.Sw * Math.max(1e-6, cm.CLmax)));
      const Vf = A.VAppr * VsF / Math.max(1e-6, g.VsFlap), Vtd = 1.10 * VsF;
      sim.ctl.flap = f;
      const de = deAt(Vf, genAlphaForLift(sim, Vf, W, aMax)), deF = deAt(Vtd, genAlphaForLift(sim, Vtd, W, aMax));
      return { f, VsF, ok: Math.abs(de) <= trimBudget(de) && deF <= 0.35 };
    };
    const landPartial = () => {
      if (g.landsPartialFlap != null || !(ldg > 0)) return null;
      // the notches under the setting that failed, bisected (the trim and the flare grow with the flap: fits is monotone)
      let lo = 0, hi = Math.round(ldg / 0.05), best = null;
      while (hi - lo > 1) { const k = (lo + hi) >> 1, r = notchFits(Math.round(k * 5) / 100); if (r.ok) { lo = k; best = r; } else hi = k; }
      sim.ctl.flap = ldg;
      if (!best) return null;
      def.params.flaps.ldg = best.f;
      const k = best.VsF / Math.max(1e-6, g.VsFlap);
      A.VAppr *= k; A.VApprShort *= k;
      g.VsFlap = best.VsF; g.landsPartialFlap = best.f; g.flapLdgFull = ldg;
      return genTrim(def);               // re-measure the lot at the notch
    };
    if (Math.abs(g.deAppr) > trimBudget(g.deAppr) && ldg > 0) {
      { const d2 = landPartial(); if (d2) return d2; }
      sim.ctl.flap = 0;
      const Va0 = A.VAppr * rat;
      const de0 = deAt(Va0, genAlphaForLift(sim, Va0, W, aMax));
      if (Math.abs(de0) < Math.abs(g.deAppr)) return landFlapless();
    }
    // G970: THE FLARE HAS A BUDGET TOO. The trim budget asks the approach;
    // nothing asked whether the hold-off's end fits under the stop. The
    // touchdown attitude (alpha at 1.10 Vs of the landing configuration,
    // the flare ceiling's own reading below) measured the same way - free
    // air, prop off: the flare begins out of ground effect and at idle.
    // Past the elevator's 0.35 stop the flare cannot be flown, and a builder
    // lands on the setting that needs less. (G2813: the pilot's flare stick now
    // reaches 0.70, deFlare; this static budget stays at 0.35 - the dynamic
    // round out needs more than the free-air reading: the card Cub's notch read
    // 0.330 here and held its nose on 0.35 only with the stick on the stop.) Measured (2026-09-27, every live
    // card): the Cub-alike's Fowler flap (dCl0 2.43, dCm0 -0.61) needs 0.491
    // at its touchdown attitude and flapless 0.412 - flapped, the flare sat on
    // the stop from its first second, the nose rose to +0.7 deg, and it
    // mushed on at 1.00-1.04 Vs0 (1.3-1.4 m/s); flapless it lands at 1.15-1.18
    // Vs, 0.5-0.8 m/s. Every other flapped card fits (Caravan 0.313, C172
    // 0.191, floatplane 0.240, Chinook 0.142, DA62 0.114, P-38 0.058), and the
    // user's C172 builds (0.494 / 0.499) need MORE flapless - they keep the flap
    if (ldg > 0) {
      const flapWas = sim.ctl.flap;
      sim.ctl.flap = ldg;
      const Vtd = 1.10 * (g.VsFlapAP || g.VsFlap);       // G2826: a STOL wing's held touchdown
      g.deFlare = deAt(Vtd, genAlphaForLift(sim, Vtd, W, aMax));
      if (g.deFlare > 0.35) {
        { const d2 = landPartial(); if (d2) return d2; }
        sim.ctl.flap = 0;
        const V0 = 1.10 * g.Vs;
        const deF0 = deAt(V0, genAlphaForLift(sim, V0, W, aMax));
        if (deF0 < g.deFlare) { g.flareFlapless = g.deFlare; return landFlapless(); }
      }
      sim.ctl.flap = flapWas;
    }
    if (Math.abs(g.deAppr) > trimBudget(g.deAppr)) g.apprTrimFail = g.deAppr;
    g.W = W;
    g.alphaAppr = aA;
    // G2811: THE APPROACH POINT ON THE CLEAN WING. The pilot's trim-attitude fit runs through (VCruise, alphaCruise)
    // and the approach point (VAppr, alphaAppr) - the LANDING configuration's - and flew it in every configuration. A
    // notch build's take-off read it low (the Jodel on 0.7: its approach 24.2 m/s at 0.032 rad, flapless 27.4 at 0.111):
    // the ground-effect run-up let the nose down and it hopped off three times. The clean point - the approach speed on
    // the clean stall (the same instrument: VsMeas over VsFlap) and the clean wing's attitude there - is what the pilot
    // flies until the flap goes past its take-off setting (43_pilot tAlphaAt). A flapless lander's is its own exactly
    if (ldg > 0) {
      g.VApprClean = Va * (g.VsMeas || g.Vs) / Math.max(1e-6, g.VsFlap);
      sim.ctl.flap = 0; g.alphaApprClean = genAlphaForLift(sim, g.VApprClean, W, aMax); sim.ctl.flap = ldg;
    } else { g.VApprClean = Va; g.alphaApprClean = aA; }
    g.LDappr = rA.Fy / Math.max(1e-6, rA.drag);
    // (PHYSICS-AUDIT step 4: the approach's two numbers carry the idling propellers' drag Dw - the idle-equilibrium
    //  slope genTuneAP compares the glideslope with is the aeroplane's WITH its propeller idling, and the throttle on
    //  the slope is (D + Dw - W gs) / (Tav + Dw): the same lines, the same algebra. Dw 0 without a propeller)
    const DwA = sim.idleDragAt ? sim.idleDragAt(Va) : 0;
    g.dragAppr = DwA > 0 ? rA.drag + DwA : rA.drag;
    g.TavailAppr = DwA > 0 ? Tav(Va) + DwA : Tav(Va);
    // arrival attitude, for the flare ceiling
    g.alphaTD = genAlphaForLift(sim, 1.10 * (g.VsFlapAP || g.VsFlap), W, aMax);
    sim.ctl.flap = 0;
    // WHAT IT CAN CLIMB, which is what decides how big a circuit it can fly.
    g.gammaClimb = Math.max(0.004, genClimbAt(sim, def, W, aMax));
    genTuneAP(def);
  }
  // the take-off roll, measured in whatever air this sim is in (genTORunAt)
  def.params.ap.TORun = genTORunAt(sim, def, W).TORun;
  return def;
}

// ---------------------------------------------------------------------------
// THE TWO PERFORMANCE MEASUREMENTS, LIFTED OUT OF genTrim (G72) so that the
// bench can run the identical integration in air that is not the datum's. Not
// rewritten — moved, line for line — because a density-altitude sheet computed
// by a second, similar method would be a sheet about the method.
//
// THE ONE THING THAT IS NEW in both is the EAS/TAS conversion. Every speed on
// the fiche (VRot, VClimb) is an equivalent airspeed, and genProbeAt prescribes
// a TRUE one, so at altitude the tunnel has to be run faster to put the wing at
// the same dynamic pressure. easK is exactly 1 at the datum, so dividing by it
// leaves every existing number bit-for-bit where it was.
// ---------------------------------------------------------------------------

// WHAT IT CAN CLIMB, which is what decides how big a circuit it can fly.
// (G3461, BELLY-POD-2: `cdaOff` m2 of drag area taken off the probe - the aeroplane WITHOUT its belly pod, the pod
// sheet's own comparison; absent, nothing is subtracted and the number is the one it always was)
function genClimbAt(sim, def, W, aMax, cdaOff) {
  const A = def.params.ap;
  const Vc = A.VClimb / sim.probeAir().easK;      // the EAS, flown as a TAS
  const rc = genProbeAt(sim, Vc, genAlphaForLift(sim, Vc, W, aMax));
  if (cdaOff) rc.drag -= 0.5 * RHO * Vc * Vc * cdaOff;
  // RAW, and deliberately allowed to go negative. genTrim floors it at 0.004
  // because the autopilot's circuit geometry divides by it; a CEILING search
  // has to be able to see the gradient reach zero and pass through it, and a
  // floor applied here would have put the ceiling at infinity in both.
  return (sim.thrustAt(Vc, 1) - rc.drag) / W;
}

// TAKEOFF RUN to 2.5 m agl. The AP only uses it to decide whether to
// backtrack, so it has to err LONG.
//
// Rebuilt in G4.9, because the engine-count fix took away the error that was
// cancelling this one. The old form was `1.35 * Vlof^2 / (2*acc)` with ONE
// constant acceleration off 0.92*Tstatic and `Vlof = 1.05*VRot`. Two things
// were wrong with it and the doubled thrust hid both — it read 119 m against
// the 103 m the over-powered aeroplane actually flew, which looked like the
// deliberate safety bias the comment claimed. On honest thrust the same
// formula reads 119 m against 292 m flown: optimistic by 2.4x, and on a
// backtrack decision optimistic is the dangerous direction.
//
// 1. IT DOES NOT UNSTICK AT 1.05*VRot. VRot is where the autopilot starts
//    asking; the wheels leave when the wing can carry the aeroplane AT THE
//    LIFTOFF ATTITUDE, which is a tunnel question. Measured against flown
//    takeoffs this is right to a few per cent and high rather than low
//    (gen 21.4 predicted / 20.8 flown, cub 19.0 / 17.6).
// 2. THE ACCELERATION IS NOT CONSTANT. Thrust falls as kV2*V^2 the whole way
//    down the roll while drag climbs, so the mean is nothing like the
//    standing value. Integrate s = INT V dV / a(V) instead.
//
// The roll used to integrate at ZERO body alpha ("conservative, deliberately");
// since PERF STUDY chantier 3 it integrates at the attitude the pilot runs
// it (three-point to VTailUp, then A.thTailUp) — see the loop.
// (G3461, BELLY-POD-2: `cut` = { cda, m } - the roll of the same aeroplane with `cda` m2 less drag area and `m` its
// mass: the belly pod's sheet asks it WITHOUT the pod; absent, the roll it always was)
function genTORunAt(sim, def, W, cut) {
  const A_ = def.params.ap;
  const cutQ = cut && cut.cda ? 0.5 * RHO * cut.cda : 0, mRoll = cut && cut.m > 0 ? cut.m : sim.totalM;
  // THE ROLL HAPPENS IN GROUND EFFECT (G159), and leaving it out was worth
  // 8 % of lift and therefore 15 % of the roll. The wheels are on the ground:
  // h/b is the aeroplane's own geometry, not the terrain's, so this is not the
  // "which patch of grass" question the world-free probe exists to avoid. The
  // law is the solver's own McCormick sigma — one implementation, not a second
  // copy here. Cleared at every exit below, so nothing else this sim measures
  // (Vs, the cruise trim, the climb gradient) sees it.
  if (sim.setGroundRef) sim.setGroundRef(0);
  // ...AND WITH THE TAKE-OFF NOTCH DOWN (GEN_FLAP_TO): the roll is integrated
  // in the configuration the pilot flies it in, and put back as it was found
  // at every exit, like the ground reference.
  const FS_ = def.params.flaps, flap0 = sim.ctl.flap;
  if (FS_) sim.ctl.flap = FS_.to ?? 0;
  // the unstick speed is SOLVED in the real air, so thin air lengthens the roll
  // twice over: less thrust to accelerate on, and further to accelerate to.
  let Vun = 1.05 * A_.VRot / sim.probeAir().easK;
  {
    let lo = 1, hi = 4 * Vun + 40;
    for (let k = 0; k < 40; k++) {
      const mV = 0.5 * (lo + hi);
      if (genProbeAt(sim, mV, A_.liftoffTh).Fy < W) lo = mV; else hi = mV;
    }
    Vun = Math.max(Vun, 0.5 * (lo + hi));
  }
  const NS = 32;
  let sRoll = 0;
  // PERF STUDY chantier 3 (2026-09-15): the roll at the attitude the pilot
  // runs it — a taildragger three-point until its tail comes up (VTailUp),
  // then at the run attitude (A.thTailUp, a few degrees under the fly-off
  // one); a tricycle at zero. The alpha-0 roll was "conservative,
  // deliberately", and it was also not what anyone flies.
  const thRest = A_.deck > 0 ? A_.deck : 0;
  const vTU = A_.VTailUp || 0, thRun = A_.thTailUp || 0;
  for (let i = 0; i < NS; i++) {
    const Vi = Vun * (i + 0.5) / NS;
    const Ti = sim.thrustAt(Vi, 0);
    const ri = genProbeAt(sim, Vi, thRest > 0 && Vi < vTU ? thRest : thRun);
    if (cutQ) ri.drag -= cutQ * Vi * Vi;
    const Ni = Math.max(0, W - ri.Fy);                  // weight still on wheels
    const ai = Math.max(0.15, (Ti - ri.drag - CRR * Ni) / mRoll);
    sRoll += Vi * (Vun / NS) / ai;
  }
  // AIR SEGMENT, unstick to 2.5 m — DERIVED now (G115; the review's S7: the
  // flat 0.8·roll padding told a 6 m/s climber and a 0.5 m/s climber the
  // same story). The aeroplane is accelerating AND climbing at once, so the
  // segment is an energy height — the 2.5 m of clearance PLUS the kinetic
  // climb from unstick to the screen speed — divided by the specific excess
  // thrust measured at the mid-speed, in this sim's own air. The gradient
  // floor is the flyable bar's own scale: below it the aeroplane is not
  // leaving, and the ROLL rejection is the number that matters.
  const W2 = W, Vscr = 1.15 * Vun;
  const rm = genProbeAt(sim, 1.10 * Vun, 0.06);
  if (cutQ) rm.drag -= cutQ * 1.21 * Vun * Vun;
  const grad = Math.max(0.015,
    (sim.thrustAt(1.10 * Vun, 0) - rm.drag) / W2);
  const air = (2.5 + (Vscr * Vscr - Vun * Vun) / (2 * 9.81)) / grad;
  // G158: the TOTAL IS THE SUM OF THE PARTS AS PUBLISHED. This rounded the sum
  // and the two parts independently, so `round(a+b)` could differ by 1 m from
  // `round(a)+round(b)` and the plaque printed an addition that did not add up.
  // GATE HONEST asserts exactly that identity and had never caught it, because
  // no anchored build had happened to land either part near a half-metre;
  // moving the propeller moved one onto it (151 + 72 = 224). Round once, then
  // sum, so the row on the plaque is arithmetic the player can check.
  if (sim.setGroundRef) sim.setGroundRef(null);
  sim.ctl.flap = flap0;
  const rollM = Math.round(sRoll), airM = Math.round(air);
  return { TORun: rollM + airM, Vun, sRoll: rollM, air: airM };
}

// The garage readout. Everything a builder would want to know before rolling
// it out of the shed, measured rather than asserted.
// Works on ANY fiche, generated or hand-written — the geometry-only fields are
// skipped when there is no spec. That is deliberate: the garage's numbers have
// to be comparable with the fleet's, or they mean nothing.
function genShakedown(def, opts) {
  const S = def.spec, P = def.parts;
  const g = def.params.gen || {};
  const sim = makeSim(def, null);
  sim.reset(0);
  const W = sim.totalM * 9.81;
  const V = def.params.ap.VCruise;
  const aMax = 0.85 * genStallAngle(def);   // G2822: the wing's stall angle as it flies
  const a = genAlphaForLift(sim, V, W, aMax);
  const r0 = genProbeAt(sim, V, a), r1 = genProbeAt(sim, V, a + 0.02);
  // THE GLIDE RATIO, MEASURED (G179.4, the user: "I struggle to pass the
  // L/D ratio ... by tweaking the wing I get from 3 to almost 6, but it
  // keeps being red"). The plaque's L/D was the CRUISE point's Fy/drag —
  // and the cruise speed is solved from the power curve, so a twin with
  // 96 kW cruises at 143 km/h where an open frame's parasite drag buries
  // the wing: 3.9 on the user's twin, 5.2 with the fuselage covered, 6.2
  // with everything faired and 12 m of span, and the WING alone moved it
  // 3.9 -> 4.4. The help text promised "glide ratio at best speed" and
  // showed something else. This sweeps the trimmed polar from 1.15 Vs to
  // 2.25 Vs and reports the best L/D and the speed it happens at — the
  // glide ratio a builder can reason about; the cruise figure stays beside
  // it, named for what it is.
  let LDbest = 0, VbestLD = V;
  for (let k = 0; k <= 14; k++) {
    const v = g.Vs * (1.15 + 1.10 * k / 14);
    const ak = genAlphaForLift(sim, v, W, aMax);
    const rk = genProbeAt(sim, v, ak);
    const ld = rk.Fy / Math.max(1e-6, rk.drag);
    if (ld > LDbest) { LDbest = ld; VbestLD = v; }
  }
  const dM = (r1.pitchUp - r0.pitchUp) / 0.02;
  const dL = (r1.Fy - r0.Fy) / 0.02;
  // neutral point: how far aft the CG could move before dM/dalpha reaches zero
  const npShift = -dM / Math.max(1e-6, dL);
  // G185.5: d(epsilon)/d(alpha) at the tail as the kernel measures it —
  // applied on a biplane, a readout beside the 0.40 constant on a monoplane
  const dEpsDa = (r1.tailEps - r0.tailEps) / 0.02;
  const cg = r0.cg;
  // ONE REFERENCE AREA ON THE SHEET. This summed the strips, which is all a
  // hand-written fiche has — but a generated aeroplane also carries `gen.Sw`,
  // the planform area the whole aero synthesis stands on (Vs, AR, the tail
  // volume coefficients), and the two are not the same number. The strip sum is
  // a QUADRATURE: it samples each half-bay at 0.28/0.78 instead of at its
  // centre, so it under-integrates a tapered wing by a few tenths of a per
  // cent. Tiny — but it put the panel's `wing` and `loading` cells on one area
  // while the `stall` cell next to them was on another, which is the kind of
  // disagreement a builder is right not to trust. Prefer the planform where
  // there is one; fall back to the strips for the fiches, unchanged.
  let Sw = g.Sw || 0;
  if (!Sw) for (const st of def.strips) if (st.kind === 'wing') Sw += st.area;
  const cBar = g.cBar || (def.strips.find(s => s.kind === 'wing') || {}).chord || 1;
  // ---- does it stand up? -------------------------------------------------
  // Settled on a flat plane (world = null), so the answer does not depend on
  // which patch of grass it is parked on. This is the instrument that catches
  // the failure a big engine used to cause: the gear folds, the aeroplane goes
  // down on its firewall, and every aerodynamic number above stays perfectly
  // healthy while it does. The nose-over angle is MEASURED off the settled
  // geometry rather than derived — the derivation has to guess the attitude.
  const st = makeSim(def, null);
  st.reset(0);
  // parked, engine stopped (the panel arc: the burn runs in every sim, and
  // a stance is measured on an aeroplane that is not running)
  if (st.setEngine) for (let i = 0; i < st.eng.length; i++) st.setEngine(i, { key: 'off' });
  for (let i = 0; i < 150; i++) st.step(1/60);
  const idOf = t => def.nodes.findIndex(n => n.tag === t);
  const iAx = idOf('AXLER') >= 0 ? idOf('AXLER') : idOf('AXLEC'), iTw = def.refs.tw;   // (MONOWHEEL: the centreline axle)
  const aglOf = i => st.p[i*3+1] - st.r[i];
  let gearStrain = 0, chassisStrain = 0, lowY = 1e9, lowTag = '';
  for (const b of st.beams) {
    if (b.gear) gearStrain = Math.max(gearStrain, Math.abs(b.strain));
    else chassisStrain = Math.max(chassisStrain, Math.abs(b.strain));
  }
  for (let i = 0; i < st.n; i++) {
    const y = st.p[i*3+1] - st.r[i];
    if (y < lowY) { lowY = y; lowTag = def.nodes[i].tag; }
  }
  // THE SUSPENSION, measured as suspension rather than as a strain maximum.
  // `gearStrain` above is the worst-loaded gear MEMBER, which is a structural
  // number and since G4.7 is usually the drag brace — it goes UP with stiffness,
  // because a stiffer spring hands more load to the brace. What the knob claims
  // is travel, so travel is what gets measured — plus `susShift`, which is the
  // only thing that can see a FOLD (see below).
  let springStrain = 0, legL = 0, iLegTop = -1, iLegAx = -1;
  def.beams.forEach((b, i) => {
    if (!b.gear || b.vis !== 'leg') return;
    springStrain = Math.max(springStrain, Math.abs(st.beams[i].strain));
    const ta = def.nodes[b.a].tag || '', tb = def.nodes[b.b].tag || '';
    if (iLegTop < 0 && (ta.indexOf('AXLE') === 0 || tb.indexOf('AXLE') === 0)) {
      legL = b.L;
      iLegAx = ta.indexOf('AXLE') === 0 ? b.a : b.b;
      iLegTop = ta.indexOf('AXLE') === 0 ? b.b : b.a;
    }
  });
  // travel IS the spring's own compression. A vertical node-difference cannot
  // measure it: the main leg is long and steeply raked into the FIREWALL, so the
  // axle moves along the leg rather than under it — measured, 5 mm of vertical
  // change for 52 mm of actual compression, and the rest of any node-difference
  // is the body pitching.
  let susTravel = springStrain * legL;
  // THE FOLD, and it has to be geometric. A snap-through rotates the gear rather
  // than stretching it — the folded case sat at 1.3% leg strain, which is rule 10
  // exactly ("no strain gate can see a mechanism"). So: how far has the axle moved
  // RELATIVE to the airframe node it hangs on, as a fraction of the leg? A working
  // suspension is under 0.1 of its leg; the fold measured 1.4.
  let susShift = 0;
  if (iLegTop >= 0) {
    const d0 = [0, 1, 2].map(k => def.nodes[iLegAx].p[k] - def.nodes[iLegTop].p[k]);
    const d1 = [0, 1, 2].map(k => st.p[iLegAx*3+k] - st.p[iLegTop*3+k]);
    susShift = Math.hypot(d1[0]-d0[0], d1[1]-d0[1], d1[2]-d0[2]) / Math.max(1e-6, legL);
  }
  // WILGA-GEAR: a trailing-link leg's spring is its strut - the travel is the strut's own stroke, and a FOLD is the arm
  // leaving its length (the axle off its arc about the pivot), as a fraction of the arm
  if (def.parts && def.parts.lever && st.oleo) {
    const ol = st.oleo(), Lv = def.parts.lever.sides;
    susTravel = ol.reduce((a, q) => Math.max(a, q.s), 0);
    for (const q of Lv) {
      const d = k => [0, 1, 2].map(c => k(q.axle, c) - 0.5 * (k(q.pi, c) + k(q.po, c)));
      const d0 = d((i, c) => def.nodes[i].p[c]), d1 = d((i, c) => st.p[i * 3 + c]);
      const a0 = Math.hypot(d0[0], d0[1], d0[2]);
      susShift = Math.max(susShift, Math.abs(Math.hypot(d1[0], d1[1], d1[2]) - a0) / Math.max(1e-6, a0));
    }
  }
  const cgS = st.cgPos(), axX = st.p[iAx*3], axY = aglOf(iAx);
  const noseOver = Math.atan2(cgS[0] - axX, Math.max(0.05, cgS[1] - axY)) * 180 / Math.PI;
  const onWheels = iAx >= 0 && Math.abs(aglOf(iAx)) < 0.06 && iTw >= 0 && Math.abs(aglOf(iTw)) < 0.06;

  // G134: the def's own engine facts outrank the registry row — a garage
  // build flies (and is judged by) the engine its dials resolved to. The
  // thermo sheet rides along: what full throttle burns or draws, and the
  // heat the cowl will one day have to reject (the ventilation-sizing arc
  // consumes coolKW; until then it is an honest number on the plaque).
  const ENr = def.params.engine || POWERPLANTS[def.params.powerplant].engine;
  const THr = genEngineThermo(ENr);
  const hp = ENr.powerW / 745.7;
  const out = {
    mass: sim.totalM, W,
    engineName: ENr.name, hp, engineMass: ENr.mass,
    engineFamily: THr.family, engineCooling: THr.cooling,
    coolKW: THr.coolKW, burnKgH: THr.burnKgH, drawKW: THr.drawKW,
    // ENGINE-COOLING (12 Nov): what the drawn openings make of that duty - the hot-day climb's air needed and passed,
    // the margin, the cooling drag (62_gen_aero genCooling; null when the cowl was never measured)
    cooling: genCoolSummary(def),
    powerLoad: sim.totalM / Math.max(1e-6, hp),
    onWheels, restsOn: lowTag, gearStrain, restChassisStrain: chassisStrain,
    springStrain, susTravel, susShift, gearFolded: susShift > 0.5,
    noseOver,
    // G179: the POWER nose-over — full static thrust with the tail down,
    // as a ratio of the moment that holds the tail down (>= 1 goes over),
    // and the ground power cap the pilots fly it with
    powerOver: (typeof genGroundPowerCap === 'function'
      ? genGroundPowerCap(def, sim.thrustAt(0), W) : { ratio: 0 }).ratio,
    groundThrCap: (typeof genGroundPowerCap === 'function'
      ? genGroundPowerCap(def, sim.thrustAt(0), W) : { cap: 1 }).cap,
    // G115: the DISPLAYED stall is the measured one — same instrument as
    // VsFlap and VsRatio below, so the three cells finally agree. The
    // analytic g.Vs keeps deriving the AP's speed ladder, unchanged.
    Vs: g.VsMeas ?? g.Vs, VCruise: V, LD: r0.Fy / Math.max(1e-6, r0.drag),
    LDbest, VbestLD,                          // G179.4: the glide ratio itself
    alphaCruise: a * 180 / Math.PI,
    Sw, wingLoad: sim.totalM / Sw,
    // G185: the planes' own numbers, the lift split, the % MAC datum
    planes: g.planes || null, liftSplit: g.liftSplit || null,
    xLEmac: g.xLEmac, span: g.span, stagger: g.stagger, decalage: g.decalage,
    braceDCdA: g.braceDCdA || 0,
    cgX: cg[0], npX: cg[0] + npShift, staticMargin: npShift / cBar, cBar,
    // G445.7 (the MASS chantier): THE EMPTY CG beside the loaded one — the
    // number a weight-and-balance sheet starts from, and the one that showed
    // the model's bias (37 % of chord on the Cub AND the Jodel where the
    // books say 24-26). G457: READ OFF THE LEDGER, not a second build. The
    // rebuild "with no one aboard and no fuel" re-gauged the structure for
    // the lighter gross (fus x0.98, gear x0.95), lost the tanks (a drained
    // spec has no vessel) and the plumbing, and read 2.5 % of chord forward
    // of the aeroplane that was actually built. The ledger carries each
    // section's mass and moment (61_gen_frame `mx`); the empty aeroplane is
    // its non-payload rows — the same structure, the people, fuel and
    // freight left out. Null on a ledger without moments (an older core).
    cgEmptyX: (() => {
      const L = def.parts && def.parts.ledger;
      if (!L) return null;
      let m = 0, mx = 0, any = false;
      for (const k in L) { const e = L[k]; if (!e || e.payload || !(e.mass > 0)) continue;
                           if (e.mx == null) return null; m += e.mass; mx += e.mx; any = true; }
      return any && m > 0 ? mx / m : null;
    })(),
    dEpsDa,                                   // G185.5: the tail's measured downwash slope
    // G115: the directional half of the balance story, measured the same way
    cnBeta: genYawStiff(sim, def, V),
    TORun: def.params.ap.TORun, thrCruise: def.params.ap.thrCruise,
    stabTrim: def.params.stabTrim,
    // CAN IT FLY A CIRCUIT AT ALL — reported, never enforced, exactly like
    // noseOver and gearFolded above. The garage does not refuse to build the
    // aeroplane; it measures it and says so, and "whether a given engine is a
    // sensible choice is the player's call" (GATE GEN's own words).
    // Both numbers are already measured: the climb gradient at VClimb on full
    // thrust, and the takeoff run. The bar is a climb RATE, because that is
    // what compares across aeroplanes — the fleet climbs at 3-5 m/s, so 0.3 m/s
    // is a tenth of the slowest thing that ships, and TORun is checked against
    // the actual runway rather than a round number.
    // Measured, either side of it: a 28 hp two-seater reads 0.09 m/s and
    // TORun 1508 m, runs off the end of the strip and then mushes along at
    // 1 m agl on full throttle — no autopilot can fly that. A short-span
    // 65 hp build reads 0.61 m/s and TORun 781 m, and flies a complete if
    // leisurely circuit, so it must NOT be excluded.
    climbGrad: g.gammaClimb,
    climbRate: (g.gammaClimb || 0) * (def.params.ap.VClimb || 0),
    flyableCircuit: (g.gammaClimb || 0) * (def.params.ap.VClimb || 0) >= 0.3
                    && def.params.ap.TORun <= 1100,
  };
  if (S && P) {
    // contactR, not wheelR: a cambered wheel touches down above its own radius
    const ground = S.gear.y - S.gear.contactR;
    // H1 (G383): a float build has no third wheel (P.TW -1): its deck angle
    // is what it floats at, which the water decides, not the geometry
    const tw = P.TW >= 0 ? def.nodes[P.TW] : null;
    out.AR = g.AR;
    // atan, not atan2: this is the slope of the line through the two contacts,
    // and a nosewheel sits AHEAD of the mains so atan2 wraps it to ~180 deg
    out.deckAngle = tw ? Math.atan(((tw.p[1] - S.gear.twR) - ground) /
                              (P.twX - P.gx)) * 180 / Math.PI : 0;
    out.gearType = S.gear.type;
    // G133: the fairing state joins the footer's gear label — one word, so
    // the plaque names what the L/D and cruise rows are already pricing
    out.gearFairing = S.gear.fairing === 'full' ? 'trousers'
      : S.gear.fairing === 'spat' ? 'spats'
      : S.gear.legFair === 'fair' ? 'faired legs' : null;
    out.bracing = P.bracing;
    // the covering, reported (2026-09-04): 'open' says the plaque's mass and
    // drag are a bare truss's, so the two rows do not look mis-measured
    out.covering = S.fuselage.covering || 'skin';
    // the lowest disc is the one that strikes (2026-09-04): a nose mount is engY
    out.propClear = ((S.engAt ? Math.min(...S.engAt.map(e => e.y + (+e.shaftDy || 0))) : S.engY)   // (SPIT-SHAFT: the hub's)
                     - S.propR) - ground;
    out.engMount = S.engAt ? S.engAt[0].mount : 'nose';
    // G2790 ENGINE-CONFIGS: THE REAR DISC BETWEEN THE BOOMS. A push-pull's
    // pusher turns between the twin booms (the Skymaster's whole layout):
    // the clearance is each boom's inner face (its station less its drawn
    // radius) less the disc's radius, and the stab sits that many metres
    // aft of the disc. Said only for a layout, so no other plaque moves.
    if (S.engLayout === 'pushPull') {
      const t = S.tail, pu = S.engAt.find(e => e.mount === 'pusher');
      const tb = t.type === 'twinBoom' && t.boomX > 0 && t.boomLen > 0;
      out.engLayout = S.engLayout;
      out.propBoomClear = tb ? t.boomX - Math.max(0.04, t.boomR || 0.09) - S.propR : null;
      out.propStabClear = (tb && pu && t.hX != null) ? t.hX - pu.x : null;
    } else if (S.engLayout === 'tri' || S.engLayout === 'quad' || S.engLayout === 'tandem' || S.engLayout === 'free') out.engLayout = S.engLayout;
    out.nEngines = S.engines.length;
    // The two halves of the split suspension height, as BUILT rather than as
    // asked for: legDrop is the knob, but gear.y can be bound by prop clearance
    // instead, and the third leg's length is derived for a nosewheel. Reporting
    // both is what makes "nose vs mains, set separately" legible.
    out.mainDrop = -0.02 - S.gear.y;
    out.mainBoundBy = S.gear.yBoundBy;
    // THE COWL, reported rather than enforced. A cowl is not obliged to enclose
    // its engine — a Cub's cylinders stick out on purpose — but "the cowl
    // collapses below its engine" was a real bug hiding behind that, so the
    // panel says which one you have built.
    out.cowlHalfW = S.cowl.halfW;
    out.cowlTop = S.cowl.top; out.cowlBot = S.cowl.bot;
    out.cowlEnclosed = S.cowl.enclosed;
    out.cowlOut = ['above', 'below', 'sides'].filter(k => !S.cowl.covers[k]);
    // THE PROPELLER as a component of its own: the disc it sweeps, what it pulls
    // standing still, where its thrust runs out, and what the blades weigh.
    // G99: EVERY VESSEL, ITS BAY, AND WHETHER IT FITS. The bay volumes come
    // from the aeroplane's own station table, so a longer cabin really does
    // hold more — and a vessel that does not fit says so here rather than
    // being quietly accepted and drawn through the pilot.
    out.vessels = ((S.energy && S.energy.vessels) || []).map(v => {
      const bay = genBayResolve(S, v.bay, P.ST);
      const r = genVesselResolve(
        S.energy.kind === 'battery' ? 'battery' : 'fuel', v.capacity,
        S.energy.vessel || (S.energy.kind === 'battery' ? 'packCase' : 'alu'),
        S.energy.kind === 'battery' ? S.energy.cell : S.energy.fuel);
      const room = bay ? bay.litres : 0;
      return { bay: v.bay, bayName: bay ? bay.name : v.bay,
               feed: bay ? bay.feed : null,
               capacity: v.capacity, needL: r.installedL, roomL: room,
               fill: room > 0 ? r.installedL / room : 9,
               fits: room > 0 && r.installedL <= room,
               kg: r.vesselKg + r.contentsKg };
    });
    out.vesselFit = out.vessels.every(v => v.fits);
    // G98: WHAT IT CARRIES ITS ENERGY IN. Read from the same resolver the
    // ledger bills from, so the sheet and the weight cannot disagree.
    {
      const E = genEnergyResolve(S);
      out.energyKind = E.battery ? 'battery' : 'fuel';
      out.energyMedium = (E.battery ? GEN_CELLS[E.medium] : GEN_FUELS[E.medium]).name;
      // the medium's own density, so the plaque's L/h line stops assuming
      // avgas (2026-09-05: Jet-A is 0.80, and a PT6 burns 220 L/h, not 244)
      out.energyKgL = E.battery ? null : GEN_FUELS[E.medium].kgL;
      out.vesselName = E.vessel.name;
      out.vesselKg = E.vesselKg;
      out.energyKg = E.contentsKg;
      out.energyL = E.installedL;
      out.energyPrice = E.price;
      // G435: HOW LONG IT RUNS, AND HOW FAR. The sheet quoted the draw and
      // told the player to "divide the pack into it"; the user's 2 kWh
      // trainer went into the sea on its downwind leg. Full-throttle
      // endurance from the thermo rated figure; cruise at two thirds of it
      // (the burn row's own rule of thumb), the still-air range at VCruise.
      // Hours; null when the sheet has no rated draw or no energy aboard.
      {
        const cap = E.battery ? (S.energy && S.energy.kWh) || 0 : E.contentsKg || 0;
        const rate = E.battery ? THr.drawKW : THr.burnKgH;
        const hFull = cap > 0 && rate > 0 ? cap / rate : null;
        out.enduranceFullH = hFull;
        out.enduranceCruiseH = hFull != null ? hFull / 0.67 : null;
        const Vc = def.params.ap && def.params.ap.VCruise;
        out.rangeKm = hFull != null && Vc > 0 ? out.enduranceCruiseH * Vc * 3.6 : null;
      }
    }
    out.propName = S.prop.name;
    // WHICH PITCH, AND WHETHER THE AEROPLANE CHOSE IT (G159). The plaque said
    // the propeller's diameter, blades and thrust and never the one dial with
    // a right answer. `propPitchAuto` is null when the builder picked it and
    // the class when 'auto' did, so the sheet can say which.
    out.propPitch = S.prop.pitchUsed || S.prop.pitch;
    out.propPitchAuto = S.prop.pitchAuto || null;
    out.propD = S.prop.D; out.propBlades = S.prop.blades;
    out.propDisc = S.prop.area;
    out.propTstatic = S.prop.Tstatic; out.propV0 = S.prop.V0;
    out.propMass = S.prop.mass;
    // WHAT THE AEROPLANE ACTUALLY PULLS: the disc's static thrust once per
    // ENGINE. It used to be once per MOUNT NODE, which is two on this airframe
    // family, and the whole fleet was anchored on the resulting doubling
    // (fixed G4.9). Same expression the solver uses, so the panel and the
    // aeroplane cannot disagree again.
    out.propThrust = S.prop.Tstatic * (def.params.nEngines || 1);
    out.propTW = out.propThrust / W;
    out.thirdLeg = !tw ? 0 : S.gear.type === 'tricycle' ? -0.02 - tw.p[1]
                                                    : def.nodes[P.TPB].p[1] - tw.p[1];
    out.camber = S.gear.camber;
    // THE BELLY POD (G2410, 60d_gen_pod): what it is, what it holds, what it costs in drag, and where its lowest point
    // is against the ground or the water in each attitude - reported, never enforced (the engineer's handbook: a pod
    // that strikes reads red with its clearance; the garage still builds it). Absent with no pod.
    if (P.pod) {
      const R = P.pod, pd = genPodCdA(R), axial = g.drag && g.drag.axial;
      out.pod = { len: R.len, width: 2 * R.hw, depth: R.depth, x0: R.x0, x1: R.x1,
                  litres: R.litres, floorM2: R.floorM2, maxKg: R.maxKg, loadKg: R.loadKg,
                  shellKg: R.shellKg, price: R.price, door: R.door, mounts: R.mounts,
                  cda: pd.cda, cdFrontal: pd.cdFrontal, fineness: pd.f, FF: pd.FF, Q: pd.Q, cdSrc: pd.src,
                  dragShare: axial > 0 ? pd.cda / axial : null,
                  clearance: genPodClearance(def, sim.totalM),
                  space: genPodSpace(S, P.ST, R),
                  designGross: P.designGross != null ? P.designGross : null,
                  // the mounts at the certificate's loads (with a certificate attached, its envelope at each fitting)
                  mountRows: typeof genCertPodMounts === 'function' ? genCertPodMounts(def, def.cert || null) : null };
      // ITS COST IN THE AIR, MEASURED ON THIS AEROPLANE: the cruise rule genTrim solves VCruise on (drag = 65 % of
      // the thrust there) solved WITHOUT the 1.55-2.2 Vs clamp, on the sim's own probe, with the pod and with the
      // pod's drag area taken back off the same probe (the same mass: what the drag alone costs); the climb at VClimb
      // loses the pod's drag x V over the weight; the range at the sheet's rule (V x the cruise endurance) moves with
      // the speed. Deterministic (the probe is).
      const Vs0 = g.Vs || 10, ap0 = def.params.ap || {};
      const dragAt = (v, k) => genProbeAt(sim, v, genAlphaForLift(sim, v, W, aMax)).drag - k * 0.5 * RHO * v * v * pd.cda;
      const v65 = k => {
        // from the speed of the best glide (the bottom of the drag curve: below it the curve turns back up and the
        // rule has a second, meaningless root) to 4 Vs
        let lo = Math.max(1.05 * Vs0, out.VbestLD || 0), hi = 4 * Vs0;
        if (dragAt(lo, k) >= 0.65 * sim.thrustAt(lo, 1)) return lo;
        for (let i = 0; i < 24; i++) { const m = 0.5 * (lo + hi); if (dragAt(m, k) < 0.65 * sim.thrustAt(m, 1)) lo = m; else hi = m; }
        return 0.5 * (lo + hi);
      };
      const vWith = v65(0), vWithout = v65(1), Vc = ap0.VClimb || 0;
      out.pod.cruise = { vWith, vWithout, dV: vWith - vWithout, dPct: vWithout > 0 ? (vWith / vWithout - 1) : 0,
                         dClimb: -0.5 * RHO * Vc * Vc * Vc * pd.cda / Math.max(1, W),
                         dRangePct: vWithout > 0 ? (vWith / vWithout - 1) : 0 };
      // G3461 (BELLY-POD-2): THE PENALTY ON THE PERFORMANCE SHEET - this aeroplane against the SAME aeroplane with no
      // pod at all (its drag area AND its shell's kilograms taken off; the freight in it, if any, stays aboard: it
      // would ride somewhere), each by the sheet's own rule: the take-off to 2.5 m (genTORunAt, the roll in ground
      // effect with the take-off notch), the climb at VClimb (genClimbAt x VClimb), the cruise (the rule above, at the
      // lighter weight too). Deterministic: the probe is.
      {
        const m0 = Math.max(1, sim.totalM - R.shellKg), W0 = m0 * 9.81, vc = ap0.VClimb ? ap0.VClimb / sim.probeAir().easK : 0;
        const to1 = genTORunAt(sim, def, W), to0 = genTORunAt(sim, def, W0, { cda: pd.cda, m: m0 });
        const cl1 = genClimbAt(sim, def, W, aMax) * vc, cl0 = genClimbAt(sim, def, W0, aMax, pd.cda) * vc;
        const dragAt0 = v => genProbeAt(sim, v, genAlphaForLift(sim, v, W0, aMax)).drag - 0.5 * RHO * v * v * pd.cda;
        let lo = Math.max(1.05 * Vs0, out.VbestLD || 0), hi = 4 * Vs0, v0;
        if (dragAt0(lo) >= 0.65 * sim.thrustAt(lo, 1)) v0 = lo;
        else { for (let i = 0; i < 24; i++) { const m = 0.5 * (lo + hi); if (dragAt0(m) < 0.65 * sim.thrustAt(m, 1)) lo = m; else hi = m; } v0 = 0.5 * (lo + hi); }
        out.pod.perf = { toWith: to1.TORun, toWithout: to0.TORun, dTO: to1.TORun - to0.TORun,
                         climbWith: cl1, climbWithout: cl0, dClimb: cl1 - cl0,
                         cruiseWith: vWith, cruiseWithout: v0, dCruise: vWith - v0, shellKg: R.shellKg };
      }
    }
  }
  // High lift, measured rather than assumed. `gen.Vs` is the CLEAN stall the
  // whole aero synthesis is built on; this runs the same free-air CLmax scan
  // GATE FLAPS uses on the fleet, with the flaps down, so the panel can show
  // what the high-lift device actually buys. Without it a flap is a line in the
  // spec that changes no number anyone can see.
  if (def.params.flaps) {
    const cl = genClMax(def, 0), fl = genClMax(def, 1);
    out.ClMaxClean = cl.CLmax;
    out.ClMaxFlap = fl.CLmax;
    out.VsFlap = Math.sqrt(2 * fl.W / (RHO * fl.Sw * Math.max(1e-6, fl.CLmax)));
    out.VsRatio = out.VsFlap / Math.sqrt(2 * cl.W / (RHO * cl.Sw * Math.max(1e-6, cl.CLmax)));
    out.VAppr = def.params.ap.VAppr;
  }
  // (G115 tried a flapless fallback here — VsFlap = Vs, ratio 1 — and GATE
  // GEN's own contract threw it out: ABSENCE is the declared signal for "no
  // high-lift device", and a fabricated ratio-one row is exactly the kind of
  // number-that-means-nothing this chantier exists to remove. One instrument
  // applies WHERE THE DEVICE EXISTS; where it does not, the honest cell is
  // no cell.)
  if (P && P.ledger) {
    out.ledger = P.ledger;
    out.cost = 0;
    // EMPTY AND ALL-UP, because `mass` alone was misleading about the one
    // decision it was most often used to judge. The lattice mass is everything
    // the aeroplane weighs with its crew, fuel and freight aboard — the right
    // number to fly and to load-test, and the wrong one to compare materials
    // with: 126 kg of the preset's 402 is payload, so swapping tube-and-fabric
    // for carbon moved the only figure the panel showed by 9% (402 -> 364) when
    // what it had actually bought was 14% of the empty weight (276 -> 238), and
    // more than that of the structure alone, since the 85 kg of engine and prop
    // inside `empty` do not move with the material either. The materials were
    // working; the readout was hiding it. `empty + payload === mass` — the split is
    // the ledger's own flag (61_gen_frame.js), not a second sum over the nodes.
    out.empty = 0; out.payload = 0;
    for (const k in P.ledger) {
      const e = P.ledger[k];
      out.cost += e.cost;
      if (e.payload) out.payload += e.mass; else out.empty += e.mass;
    }
  }
  // G121 (the review's B5): THE SHEET AT RESERVES. Every number above is
  // quoted at one mass — full tanks — and with a nose or outboard tank the
  // static margin genuinely MOVES as fuel burns; when burn arrives, a
  // single-number plaque would be the new lie. The reserve sheet is the
  // SAME airframe re-fed with 15% fuel: the RESOLVED spec goes back through
  // buildGen, and because every derived field is non-null now, the geometry
  // and the gear stay exactly where the full-tanks design put them — only
  // the fuel kilos differ, which is precisely what "at reserves" means.
  // Slim recursion: the reserve sheet does not itself carry one.
  if (!(opts && opts.slim) && S && S.fuel && S.fuel.litres > 10) {
    try {
      // the reserve sheet is the same airframe at 15% fuel, through the ONE
      // rule for a fuel state (genSpecAtFuel, G100) — the corners below and
      // the editor's fuel slider go through the same door
      const rs = genSpecAtFuel(S, Math.max(4, 0.15 * S.fuel.litres));
      const rsh = genShakedown(buildGen(rs), { slim: true });
      out.reserve = { litres: rs.fuel.litres, mass: rsh.mass, Vs: rsh.Vs,
                      staticMargin: rsh.staticMargin,
                      climbRate: rsh.climbRate, wingLoad: rsh.wingLoad };
    } catch (e) {}
  }
  // THE CG ENVELOPE (2026-09-03). Every balance number above is quoted at
  // WHATEVER LOADING IS DRAWN: `cabin.pilots` is the count of occupants the
  // cage has seated, `pax` the seats they fill, fuel as specified. A
  // builder who seats the second occupant reads the two-up margin, and one
  // who switches it off reads the solo margin — and neither is the number a
  // real aeroplane is certified on, which is a RANGE. (The user, on finding
  // both reference builds reading negative: "are we gathering the numbers
  // with 2 passengers in? In what conditions are these tests and reference
  // values done? Are we real clean there?" We were not.)
  //
  // So: the four corners a real weight-and-balance sheet has — solo and full
  // cabin, at full fuel and at reserves — each the SAME airframe re-fed and
  // re-loaded exactly as the reserve sheet above does it. The plaque reports
  // the static margin at the WORST corner and calls the aft-most corner by
  // name, so "stable" means stable however you load it, and a reference
  // aeroplane's published CG range (the Cub's 17-36 % MAC) can finally be
  // compared with something of the same kind. The as-drawn number stays on
  // `staticMargin` for the fleet's gates and the design targets; the
  // envelope rides beside it. Slim recursion again; `corners: false` skips it
  // for readers that only want a mass (the design strip).
  if (!(opts && opts.slim) && !(opts && opts.corners === false) && S && S.cabin) {
    try {
      const w0 = S.wings && S.wings[0];
      // G185: the % MAC datum — a biplane's combined MAC leading edge, a
      // monoplane's wing xLE exactly as before
      const xLE = (typeof g.xLEmac === 'number' && isFinite(g.xLEmac)) ? g.xLEmac
                : (w0 && typeof w0.xLE === 'number' && isFinite(w0.xLE)) ? w0.xLE : null;
      const pct = x => (xLE == null || !(cBar > 0)) ? null : (x - xLE) / cBar;
      const seats = Math.max(1, S.seats | 0);
      const litresFull = (S.fuel && S.fuel.litres > 0) ? S.fuel.litres : 0;
      const litresRes = litresFull > 10 ? Math.max(4, 0.15 * litresFull) : litresFull;
      const corner = (label, occupants, L) => {
        // the same door as the reserve sheet and the editor's slider
        const cs = genSpecAtFuel(S, L);
        cs.cabin.pilots = 1;
        cs.cabin.pax = Math.max(0, occupants - 1);
        // G180: a corner is "the first N seats", so the drawn seat-by-seat
        // occupancy steps aside for it — left in place it would win
        cs.cabin.occupied = null;
        const sh = genShakedown(buildGen(cs), { slim: true });
        return { label, occupants, litres: L, mass: sh.mass, cgX: sh.cgX,
                 npX: sh.npX, cgPct: pct(sh.cgX), npPct: pct(sh.npX),
                 staticMargin: sh.staticMargin };
      };
      const corners = [
        corner('solo \u00b7 full fuel',        1,     litresFull),
        corner('solo \u00b7 reserves',         1,     litresRes),
        corner('full cabin \u00b7 full fuel',  seats, litresFull),
        corner('full cabin \u00b7 reserves',   seats, litresRes),
      ];
      let fwd = corners[0], aft = corners[0], worst = corners[0];
      for (const c of corners) {
        if (c.cgX < fwd.cgX) fwd = c;
        if (c.cgX > aft.cgX) aft = c;
        if (c.staticMargin < worst.staticMargin) worst = c;
      }
      out.envelope = { corners, fwd, aft, worst,
                       staticMarginAft: worst.staticMargin,
                       cgPct: pct(cg[0]), npPct: pct(cg[0] + npShift),
                       occupantsDrawn: S.occupants, seats };
    } catch (e) {}
  }
  // G2410: the pod loaded to its rated load - the CG it makes, against the corners' range and the neutral point
  if (out.pod && P && P.pod) out.pod.balance = genPodBalance(out, P.pod);
  // G2640 DESIGN-TRUST: THE DESIGN CHECK (64b_gen_design.js) - the derivatives,
  // the modes, the rows with their pointers, off this same sim; read by the
  // bench check and CERT-SLIM. ~3 ms; not on a slim sheet (the corners, the
  // reserve) and never fatal to the sheet it rides on.
  if (!(opts && opts.slim) && typeof genDesignCheck === 'function') {
    try { out.design = genDesignCheck(def, out, sim); } catch (e) { out.design = null; }
  }
  // STOL-PILOT: WHAT THE STOL DEVICES BUY (genStolGain, below) rides the sheet the page builds post-idle or in its worker -
  // the autopilot reads it from there, never probing at the roll's start (~0.1 s). Only a wing with a stall-angle device
  // gets the key; every other shakedown is the same object as before
  if (!(opts && opts.slim)) { const sg = genStolGain(def); if (sg) out.stolGain = sg; }
  // FLAPLESS-SAID (FLAGSHIP 13 Nov, A0: genTrim's own words above - "say so in the shakedown rather than ship an aeroplane
  // that cannot be landed" - and nothing did: landsFlapless / apprTrimFail reached the autopilot and the machine sheet only).
  // HOW IT LANDS when genTrim could not land it as built: on no flap (the flap will not trim or flare), on a partial notch,
  // or with its approach trim out of the elevator's reach. Only such a build gets the key
  { const L = {};
    if (g.landsFlapless) L.flapless = true;
    if (g.landsPartialFlap != null) { L.partial = g.landsPartialFlap; L.full = g.flapLdgFull; }
    if (g.apprTrimFail != null) L.trimFail = g.apprTrimFail;
    if (Object.keys(L).length) out.landing = L; }
  return out;
}

// ---------------------------------------------------------------------------
// genSpecAtFuel(S, litres) — THE SAME AIRFRAME AT A FUEL STATE (G100). Returns a
// COPY of the resolved spec with `litres` aboard: every vessel drained in
// proportion, so a two-tank aeroplane empties both and its CG walks the way
// the real one does, and `fuel.litres` set to match. DRAIN THE VESSELS, NOT
// THE READING (G99): `fuel.litres` is the SUM of the vessel list, and scaling
// it alone once rebuilt the aeroplane brim-full — every "at reserves" row on
// the plaque was identical to the full-tanks row above it.
//
// ONE DOOR, THREE CALLERS: the reserve sheet (15%), the CG envelope's four
// corners, and the editor's fuel-aboard slider (the user: "we need to see how
// the CG is changing with the amount of fuel (through a slider)"). A pack does
// not drain, and this leaves it alone: only a liquid-fuel list is scaled.
//
// THE SAME AIRFRAME (SPEC-FIXPOINT G1550, the review's A2 / E1): the copy is
// of a RESOLVED spec, and buildGen re-resolves it - so the resolved spec is a
// fixed point of resolveSpec (offsets consumed once, derived values cut to
// their envelope as they are made), it carries the frame's own choices
// (S._frame: the gear, the structure's scale, the floats' gross, the gauge),
// and the tanks, the lines and the caps keep their design size (designCap,
// designL). What changes is the loading, and only the loading. To build a NEW
// airframe from a resolved spec, delete its `_frame` (GATE SPECFIX).
// ---------------------------------------------------------------------------
function genSpecAtFuel(S, litres) {
  const cs = JSON.parse(JSON.stringify(S));
  if (!cs.fuel) return cs;
  const keepF = cs.fuel.litres;
  const L = Math.max(0, litres || 0);
  const k = keepF > 0 ? L / keepF : 0;
  // SPEC-FIXPOINT (G1550): each vessel keeps its DESIGN capacity beside the
  // drained one, idempotently, as fuel.designL does below - the shell, the
  // plumbing and the filler caps are the airframe's and are sized off it
  if (cs.energy && cs.energy.kind !== 'battery' && Array.isArray(cs.energy.vessels))
    for (const v of cs.energy.vessels) {
      if (!(v.designCap > 0)) v.designCap = v.capacity;
      v.capacity = v.capacity * k;
    }
  cs.fuel.litres = L;
  // PERF STUDY chantier 1: the DESIGN capacity rides along, idempotently —
  // the frame's gauge is sized for full tanks (genDesignGross), and a spec
  // scaled to reserves would otherwise build itself a lighter tube
  if (!(cs.fuel.designL > 0)) cs.fuel.designL = keepF;
  return cs;
}

// ---------------------------------------------------------------------------
// buildGen(spec) — the fiche. Same shape the hand-written builders return, so
// makeSim / makeAutopilot / the gate harness take it unchanged. `spec` and
// `parts` ride along for the skin generator and the editor; the solver spreads
// only what it knows about and ignores them.
// ---------------------------------------------------------------------------
// WS-904 (the user 31 Dec: "All planes calculate their figures from the structure or dedicated editor fields. Nothing hard
// coded ever, or fitted to a single plane."): HOW FAR EACH CONTROL SURFACE MOVES, per aeroplane, MEASURED on its own
// airframe by the probe - the same rule for every plane, no type data, no table. Each figure is the travel (radians of
// the solver's ctl: the strip turns tau x ctl, so under ?travel=real ctl IS the surface's travel) the aeroplane needs
// for one job, prop off, the CG as built, the cruise stab trim genTrim has just solved:
//   ELEVATOR UP    hold the wing's stall attitude at the stall speed, clean and with the landing flap (the larger),
//                  times TRAVEL_RULE.upMargin (the flare in ground effect and the pitch rate to get there);
//   ELEVATOR DOWN  the elevator range across the whole lift curve at the clean stall speed: from holding the stall
//                  attitude to holding zero lift (the push that unstalls the wing from the up stop);
//   AILERON        a steady roll of TRAVEL_RULE.pb2V (the helix angle pb/2V, the classic roll-power figure) at
//                  1.2 Vs clean: the travel whose rolling moment meets the wing's own roll damping at that rate;
//                  up and down the same until a rule splits them (the solver has ONE da for both wings: the physics
//                  takes the mean of the two rows);
//   RUDDER         the sideslip of a crosswind of TRAVEL_RULE.xwVs0 x Vs0 straight across at 1.2 Vs, held straight
//                  (the probe is prop off: the engine's push is not in this rule yet - the gentle side, USER 31 Dec
//                  12:57 "a slight inaccuracy that helps players" at slow speed).
// A garage row replaces its figure, absent = measured (degrees, * Garage 31 Dec: each in its surface's own part): the
// rudder spec.controls.rudder.travel, the ailerons spec.controls.aileron.travelUp / travelDn, the elevator
// spec.controls.elevator.travelUp / travelDn (the garage shows them on the stabilator's own two rows, stabUp / stabDn,
// extended to every tail - one elevator travel, never two; clampSpec keeps tail.stabUp for a stabilator only).
// The figures land on def.params.travel only: nothing else on the def moves (the probe runs on its own sim).
const TRAVEL_RULE = { upMargin: 1.3, pb2V: 0.07, xwVs0: 0.2, Vroll: 1.2, Vxw: 1.2 };
function genControlTravel(def, S) {
  const P = def.params, g = P.gen || {};
  const D2R = Math.PI / 180, row = v => (Number.isFinite(+v) && +v > 0 ? +v * D2R : null);
  const C = (S && S.controls) || {}, T = (S && S.tail) || {};
  // (a STABILATOR's stabUp / stabDn are its panel's travel, already in its tau - 62_gen_aero genStabilatorOf - so they are
  //  not the hand's stop: its stop is measured like every other elevator's, in the same ctl the solver turns it by)
  const R = { rud: C.rudder, ail: C.aileron, ele: T.ctl === 'stabilator' ? null : C.elevator };
  const sim = makeSim(def, null);
  sim.reset(0);
  const W = sim.totalM * 9.81;
  const Vs = g.VsMeas || g.Vs, Vs0 = g.VsFlap || Vs;
  const aS = Number.isFinite(g.aStall) ? g.aStall : 0.85 * genStallAngle(def);
  const ldg = P.flaps ? (P.flaps.ldg ?? 1) : 0;
  const lin = (set, read, base) => { set(0.20); const m = read(); set(0); const d = (m - base) / 0.20; return Math.abs(d) < 1e-9 ? 0 : -base / d; };
  // the elevator that balances the pitch at speed V and body angle a, flap f
  const deAt = (V, a, f) => {
    sim.ctl.flap = f;
    const r0 = genProbeAt(sim, V, a).pitchUp;
    const v = lin(x => { sim.ctl.de = x; }, () => genProbeAt(sim, V, a).pitchUp, r0);
    sim.ctl.flap = 0;
    return v;
  };
  const out = { measured: {} };
  // ---- elevator ----
  const upC = deAt(Vs, aS, 0);
  const upL = ldg > 0 ? deAt(Vs0, Number.isFinite(g.aStallLdg) ? g.aStallLdg : aS, ldg) : upC;
  // zero lift: the body angle where the probe's lift crosses 0 at the clean stall speed (secant from 0 and the stall)
  let a0 = 0;
  { const L = a => genProbeAt(sim, Vs, a).Fy;
    let x0 = 0, f0 = L(0), x1 = aS, f1 = L(aS);
    for (let i = 0; i < 6 && Math.abs(f1 - f0) > 1e-9; i++) { const x2 = x1 - f1 * (x1 - x0) / (f1 - f0); x0 = x1; f0 = f1; x1 = Math.max(-0.4, Math.min(0.4, x2)); f1 = L(x1); }
    a0 = x1; }
  const dnZ = deAt(Vs, a0, 0);
  out.measured.eUp = Math.max(upC, upL) * TRAVEL_RULE.upMargin;
  out.measured.eDn = Math.max(0, upC - dnZ);
  out.parts = { upClean: upC, upLdg: upL, holdZeroLift: dnZ, aZeroLift: a0, aStall: aS };   // (the referee table's columns)
  // ---- aileron: the roll rate pb/2V at Vroll x Vs, its damping against the aileron's moment ----
  { const V = TRAVEL_RULE.Vroll * Vs, b = g.span || 10;
    const a = genAlphaForLift(sim, V, W, 0.85 * genStallAngle(def));
    const [xA, yU] = sim.axes();
    const vel = [0, 0, 0];
    for (let k = 0; k < 3; k++) vel[k] = -V * (CORE_MATH.cos(a) * xA[k] + CORE_MATH.sin(a) * yU[k]);
    const p = TRAVEL_RULE.pb2V * 2 * V / b;
    const om = [xA[0] * p, xA[1] * p, xA[2] * p];
    const r0 = sim.probe(vel, false, om).rollLeft;
    out.measured.ail = Math.abs(lin(x => { sim.ctl.da = x; }, () => sim.probe(vel, false, om).rollLeft, r0)); }
  // ---- rudder: the crosswind's sideslip held straight ----
  { const V = TRAVEL_RULE.Vxw * Vs, bet = Math.atan2(TRAVEL_RULE.xwVs0 * Vs0, V);
    const vel = [-V * CORE_MATH.cos(bet), 0, -V * CORE_MATH.sin(bet)];
    const r0 = sim.probe(vel).yawLeft;
    out.measured.rud = Math.abs(lin(x => { sim.ctl.dr = x; }, () => sim.probe(vel).yawLeft, r0)); }
  const M = out.measured;
  out.eUp = row(R.ele && R.ele.travelUp) ?? M.eUp;
  out.eDn = row(R.ele && R.ele.travelDn) ?? M.eDn;
  out.aUp = row(R.ail && R.ail.travelUp) ?? M.ail;
  out.aDn = row(R.ail && R.ail.travelDn) ?? M.ail;
  out.rud = row(R.rud && R.rud.travel) ?? M.rud;
  out.stab = T.ctl === 'stabilator';   // (its drawn panel keeps its own rows' travel: 50_model_codec drawnK)
  P.travel = out;
  return out;
}

function buildGen(specIn) {
  const R = resolveSpec(specIn || GEN_DEFAULT);
  const S = R.spec;
  // which fields the player left to the generator, so the editor can say so.
  // A re-fed resolved spec (the corners, the slider) derives nothing new - its
  // fields are all set - so the record it arrived with is kept beside this
  // pass's (SPEC-FIXPOINT: the rebuilt spec is the spec it was built from).
  S._auto = Object.assign({}, S._auto && typeof S._auto === 'object' ? S._auto : null, R.auto);
  // SPEC-FIXPOINT (A2 / E1): the gear's INPUTS as the stand had them. The
  // write-back below puts the frame's choices into gear.x / track / twX /
  // twY, which are also genFrame's inputs; a re-fed spec restores the
  // originals, so its frame reads what the stand's frame read.
  const FK0 = S._frame && typeof S._frame === 'object' ? S._frame : null;
  if (FK0 && FK0.gearIn && typeof FK0.gearIn === 'object')
    for (const k of ['x', 'track', 'twX', 'twY'])
      if (k in FK0.gearIn) S.gear[k] = FK0.gearIn[k];
  const gearIn = { x: S.gear.x, track: S.gear.track, twX: S.gear.twX, twY: S.gear.twY };
  const fr = genFrame(S);
  // what the frame chose, kept: a re-fed resolved spec rebuilds this airframe
  // (genFrame's own note), not a new one solved at the re-fed loading
  S._frame = Object.assign({}, fr.frameKeep, { gearIn });
  // gear placement needs the CG, so genFrame owns it — hand the numbers it
  // chose back on the resolved spec, or the editor has nothing to report
  for (const [k, v] of [['track', fr.parts.tr], ['x', fr.parts.gx],
                        ['twX', fr.parts.twX], ['twY', fr.parts.twY]]) {
    if (S.gear[k] === null || S.gear[k] === undefined) S._auto['gear.' + k] = true;
    S.gear[k] = v;
  }
  const strips = genStripsLayout(S, fr, genStrips(S, fr));   // (ENGINE-CONFIGS-2: a layout's strips name their disc)
  const params = genParams(S, fr, strips);
  const def = { nodes: fr.nodes, beams: fr.beams, strips, refs: fr.refs, params };
  def.spec = S; def.parts = fr.parts;
  def.clusters = fr.clusters || [];                 // G294: the rigid groups (the tube)
  // The approach is flown WITH the flaps out, so the speeds that matter scale
  // off the FLAPS-DOWN stall — Vref = 1.3 Vso is the real-world rule and the
  // fleet's hand-set VAppr values already have their own flaps in them. Derived
  // from the clean stall instead, a big high-lift device produced an aeroplane
  // that approached far too fast: measured on a Fowler-flapped build, it flew
  // the glideslope at MINUS 4.2 degrees alpha on 65% power and sailed over the
  // touchdown zone still 16 m up, never landing at all. The lift was right; the
  // speed it was told to fly was not.
  //
  // MOVED AHEAD OF genTrim: the tunnel now probes the APPROACH as well as the
  // cruise, and it cannot do that until it knows what speed the approach is
  // flown at. Inert for the two numbers genTrim already measured — stabTrim and
  // thrCruise read VCruise, TORun reads VRot and liftoffTh, and none of those
  // move with VAppr.
  const gClean = genClMax(def, 0);
  params.gen.aStall = gClean.aStall;
  // THE PROPELLER CHOOSES ITSELF (G159), here and not in resolveSpec, because
  // the criterion is the aeroplane's own stall speed and that is not knowable
  // until the wing has been built and swept. `gClean` is that sweep, three
  // lines up, so this costs nothing extra. resolveSpec has already synthesised
  // a STANDARD propeller as the placeholder; this replaces it and writes the
  // class it chose onto the resolved spec, where the shakedown and the editor
  // read it. The SAVED spec still says 'auto', so the answer follows the
  // aeroplane the next time its wing, its weight or its engine moves.
  if (S.prop && S.prop.autoPitch) {
    const VsC = Math.sqrt(2 * gClean.W /
                (RHO * gClean.Sw * Math.max(1e-6, gClean.CLmax)));
    genPropAuto(S.prop, VsC);
    S.prop.pitch = S.prop.pitchAuto;
    S._auto['prop.pitch'] = true;
    params.prop = { D: S.prop.D, Tstatic: S.prop.Tstatic, kV2: S.prop.kV2 };
  }
  // PROPELLER n: an engine's own propeller on 'auto' picks its class for the same wing (its own pitch, whatever
  // Propeller 1's is)
  if (S.engProps && params.props) {
    const VsE = Math.sqrt(2 * gClean.W / (RHO * gClean.Sw * Math.max(1e-6, gClean.CLmax)));
    S.engProps.forEach((q, k) => { if (!q || !q.autoPitch || !params.props[k]) return;
      genPropAuto(q, VsE); q.pitch = q.pitchAuto; Object.assign(params.props[k], { D: q.D, Tstatic: q.Tstatic, kV2: q.kV2 }); });
  }
  // THE PROPELLER IS CUT FOR THE AEROPLANE (PHYSICS-AUDIT step 3, 2026-11-21; 60_gen_spec genPropFit): here for the
  // same reason the class is chosen here - the drag is known now (genParams' body row, the surfaces' polars, the
  // struts' blobs) and the design weight is `gClean`'s. Wheels up on a retractable (the top speed is flown clean). A
  // governed propeller (the engine's `cs`) flies the disc itself (step 6, genPropGovern); an unpowered build has none.
  if (S.prop && !S.prop.none && params.prop) {
    let fSurf = 0;
    for (const st of strips) {
      const pol = st.kind === 'wing' ? ((params.polarWings && params.polarWings[st.plane | 0]) || params.polarWing)
                : st.kind === 'fin' ? (params.polarFin || params.polarTail) : params.polarTail;
      fSurf += (pol.Cd0 + (st.stol ? st.stol.cd || 0 : 0)) * st.area;
    }
    const RT = params.retract, nB = (def.refs.strutDrag || []).length, G_ = params.gen;
    const f = params.fusCdA[0] + fSurf + (params.strutCdA ? params.strutCdA[0] * nB : 0)
            - (RT && RT.cdA > 0 ? RT.cdA * (RT.frac > 0 && RT.frac < 1 ? RT.frac : 1) : 0);
    const eAR = (S.wings || []).length > 1 ? Math.PI * GEN_PROP_FIT.eBiplane * G_.span * G_.span / G_.Sw : params.polarWing.eAR;
    const AP = { nE: params.nEngines || 1, f, W: gClean.W, S: gClean.Sw, eAR };
    // GOVERNED (the user, 21 Dec: "variable pitch under the propeller items"): the propeller's own choice (spec prop.governed)
    // over the engine's `cs`; written on the params as `gov` only when the propeller chose (absent: the engine's, as before)
    const engCs = !!(params.engine && params.engine.cs);
    const govOf = q => (q.governed === true || q.governed === false) ? q.governed : engCs;
    if (S.prop.governed === true || S.prop.governed === false) params.prop.gov = S.prop.governed;
    if (govOf(S.prop)) {
      // (step 6: a governed propeller flies the disc - params.prop.cs is the solver's law, the quadratic an estimate)
      if (genPropGovern(S.prop, AP)) { params.prop.Tstatic = S.prop.Tstatic; params.prop.kV2 = S.prop.kV2; params.prop.cs = S.prop.cs; }
    } else if (genPropFit(S.prop, AP)) {
      params.prop.Tstatic = S.prop.Tstatic; params.prop.kV2 = S.prop.kV2; params.prop.V1 = S.prop.V1;
    }
    // PROPELLER n: each own propeller cut for the same aeroplane (the fit's drag and weight are the aeroplane's; the
    // governed or the fixed law as the engine says)
    if (S.engProps && params.props) S.engProps.forEach((q, k) => {
      const o = params.props[k]; if (!q || !o) return;
      if (q.governed === true || q.governed === false) o.gov = q.governed;
      if (govOf(q)) { if (genPropGovern(q, AP)) { o.Tstatic = q.Tstatic; o.kV2 = q.kV2; o.cs = q.cs; } }
      else if (genPropFit(q, AP)) { o.Tstatic = q.Tstatic; o.kV2 = q.kV2; o.V1 = q.V1; }
    });
  }
  if (params.flaps) {
    const g = genClMax(def, params.flaps.ldg ?? 1);
    const VsFlap = Math.sqrt(2 * g.W / (RHO * g.Sw * Math.max(1e-6, g.CLmax)));
    // BOTH SPEEDS OFF THE SAME INSTRUMENT. `r` is a ratio, so everything common
    // to the two ends cancels — but only if the two are measured the same way.
    // This divided the flapped PROBE by `gen.Vs`, which is analytic and on the
    // geometric reference area, so what reached VAppr was the flap increment
    // PLUS the clean model's own disagreement with the probe. genShakedown's
    // `VsRatio` was already doing it this way; this is the same sum, and
    // `gClean` is the scan that was run three lines up.
    const VsClean = Math.sqrt(2 * gClean.W /
                    (RHO * gClean.Sw * Math.max(1e-6, gClean.CLmax)));
    const r = VsFlap / VsClean;
    params.ap.VAppr *= r;
    params.ap.VApprShort *= r;
    params.gen.VsFlap = VsFlap;
    params.gen.VsMeas = VsClean;          // G115: the MEASURED clean stall
    params.gen.aStallLdg = g.aStall;
  } else {
    // G115 (the review's S8): the plaque used to show an ANALYTIC Vs beside a
    // MEASURED VsFlap — two instruments in adjacent cells, and their ratio
    // disagreed with the displayed VsRatio. The measured clean stall is kept
    // for DISPLAY; `gen.Vs` stays the analytic number the whole AP speed
    // ladder is derived from, so nothing flies differently.
    params.gen.VsMeas = Math.sqrt(2 * gClean.W /
                        (RHO * gClean.Sw * Math.max(1e-6, gClean.CLmax)));
    params.gen.VsFlap = params.gen.VsMeas;
    params.gen.aStallLdg = gClean.aStall;
  }
  genTrim(def);
  genControlTravel(def, S);   // WS-904: how far each control moves, measured (def.params.travel only)
  return def;
}

// G2826 (STOL-WING-2): THE SLOWEST SPEED THE ELEVATOR CAN HOLD THE LANDING CONFIGURATION AT - on a STOL wing only.
// A slat, a slot, VGs or a cuff move the wing's stall to a higher angle than the clean wing's, and so a lower
// measured Vs0; the autopilot's ladder (Vref = 1.30 Vs0, the touchdown at 1.10 Vs0) then asks the flare for an
// attitude the elevator may not reach. G970's flare budget catches exactly that - and its cure, land FLAPLESS, is the
// wrong one here: measured on the user's Cub with a VG row, the flapped flare needed more than the stop at the new
// 1.10 Vs0, the rule sent it in flapless at the clean stall and its landing roll went from 62 m to 160. A pilot keeps
// the flap and flies the approach at what the elevator can hold (the Storch, the Courier: their tails are sized for
// the slat; a Cub with slats needs the elevator it has to say how slow). So: prop off, the landing flap, the CG as
// built, the cruise stab trim genTrim has just solved (the trim's own conditions), alpha swept up to the trim's cap; the highest attitude the elevator holds at
// DE_HOLD (0.349: G970's budget, the AP's 0.35 stop) is the touchdown attitude, its lift the touchdown speed
// Vheld, and the autopilot's Vs0 becomes Vheld / 1.10 (gen.VsFlapAP; the approach scales with it). The STALL stays
// the measured one (gen.VsFlap - the plaque, the bench, the design check's ctl.flare says the gap). A wing whose
// elevator reaches its slatted stall, and every wing without a stall-angle device, gets no key: the same bits.
function genStolHeld(def) {
  if (!def.strips.some(st => st.stol && (st.stol.dAs > 0 || st.stol.sa > 0))) return;
  const P = def.params, g = P.gen, A = P.ap;
  if (g.VsFlapAP !== undefined || g.landsFlapless) return;      // once (genTrim re-enters after a flapless verdict)
  const ldg = P.flaps ? (P.flaps.ldg ?? 1) : 0;
  const Vs0 = ldg > 0 ? g.VsFlap : (g.VsMeas || g.Vs);
  if (!(Vs0 > 0)) return;
  const sim = makeSim(def, null);
  sim.reset(0);
  sim.ctl.flap = ldg;
  const W = sim.totalM * 9.81, V = 1.10 * Vs0, DE_HOLD = 0.349;   // G970: the flare budget is the stop, 0.35
  const aMax = 0.85 * genStallAngle(def);
  const deAt = a => {
    sim.ctl.de = 0; const r0 = genProbeAt(sim, V, a);
    sim.ctl.de = 0.20; const m1 = genProbeAt(sim, V, a).pitchUp;
    sim.ctl.de = 0;
    const d = (m1 - r0.pitchUp) / 0.20;
    return { de: Math.abs(d) < 1e-9 ? 0 : -r0.pitchUp / d, Fy: r0.Fy };
  };
  if (deAt(aMax).de <= DE_HOLD) return;                 // the elevator reaches the wing's whole range
  // the attitude where the elevator runs out (bisection: de rises with alpha on a stable aeroplane)
  let lo = 0, hi = aMax;
  if (deAt(lo).de > DE_HOLD) return;                    // not even level: G970's budget says it, not this
  for (let i = 0; i < 24; i++) { const m = 0.5 * (lo + hi); if (deAt(m).de <= DE_HOLD) lo = m; else hi = m; }
  const Fy = deAt(lo).Fy;
  if (!(Fy > 0)) return;
  const Vheld = V * Math.sqrt(W / Fy);                  // the speed at which that attitude carries the weight
  const VsAP = Vheld / 1.10;
  if (!(VsAP > Vs0)) return;
  A.VAppr *= VsAP / Vs0;
  A.VApprShort *= VsAP / Vs0;
  g.VsFlapAP = VsAP;
  g.VsHeld = Vheld;
}

// STOL-PILOT (27 Oct): WHAT THE DEVICES BUY THE LANDING - the stall speed the same wing would have WITHOUT its STOL
// devices, in the landing configuration: the highest lift each wing makes over a sweep of attitudes (prop off, the
// landing flap, 0.5 deg steps to 35 deg), the device-less one off the same def with every strip's `stol` key taken off.
// Returns { gain, VsPlain0 } - gain = sqrt(Lmax plain / Lmax with the devices) (the slot + VGs of the showcase Cub
// 0.85), VsPlain0 = the measured flapped stall / gain - or null on a wing without a stall-angle device (genStolHeld's
// own test). Carried on the shakedown (`stolGain`, genShakedown) for the autopilot (43_pilot stolSheet); writes nothing on
// the def
function genStolGain(def) {
  if (!def.strips || !def.strips.some(st => st.stol && (st.stol.dAs > 0 || st.stol.sa > 0))) return null;
  const P = def.params, g = P.gen || {};
  const ldg = P.flaps ? (P.flaps.ldg ?? 1) : 0;
  const Vs0 = ldg > 0 && !g.landsFlapless ? g.VsFlap : (g.VsMeas || g.Vs);
  if (!(Vs0 > 0)) return null;
  const lmax = d => {
    const sim = makeSim(d, null);
    sim.reset(0);
    sim.ctl.flap = ldg;
    let m = 0;
    for (let a = 0; a < 0.611; a += 0.0087) m = Math.max(m, genProbeAt(sim, 15, a).Fy);
    return m;
  };
  const plain = Object.assign({}, def, { strips: def.strips.map(st => { if (!st.stol) return st; const o = Object.assign({}, st); delete o.stol; return o; }) });
  const Ld = lmax(def), Lp = lmax(plain);
  if (!(Ld > 0 && Lp > 0)) return null;
  const gain = Math.sqrt(Lp / Ld);
  return { gain, VsPlain0: Vs0 / gain };
}

// ---------------------------------------------------------------------------
// THE DENSITY-ALTITUDE SHEET (G72) — the bench's second instant test.
//
// The question it answers is the one the plaque could not: this aeroplane
// takes 320 m of grass and climbs 3 m/s ON THE STANDARD DAY AT SEA LEVEL, and
// every number a builder has ever been shown has silently carried that
// qualifier. What does it do out of a mountain strip in August, and where does
// it stop climbing at all?
//
// It is the SAME two measurements genTrim takes — genClimbAt and genTORunAt,
// the same functions, not a second method — run against a different air
// through sim.setAtmos. Nothing here models anything; the modelling is all in
// 05_atmos.js and in the solver, and this file only asks.
//
// THE CEILING is bisected on the climb gradient, which is why genClimbAt
// returns a raw one. Absolute = where the rate of climb reaches zero; service =
// where it reaches 0.5 m/s, which is roughly the 100 ft/min every light-
// aircraft manual quotes and is the honest one to publish, since an aeroplane
// at its absolute ceiling cannot turn.
// ---------------------------------------------------------------------------
const GEN_DA_CASES = [
  { id: 'isa', name: 'ISA, sea level',        h: 0,    dISA: 0  },
  // A REAL SUMMER MOUNTAIN STRIP, and the numbers behind the choice: 1000 m of
  // pressure altitude at ISA+20 is a bit over 1600 m of density altitude, which
  // is an ordinary afternoon in the Alps and an ordinary afternoon in Colorado.
  { id: 'hot', name: '1000 m strip, ISA+20',  h: 1000, dISA: 20 },
];
const GEN_DA_SERVICE = 0.5;      // m/s, the service-ceiling bar
const GEN_DA_CAP = 12000;        // m, the edge of what this model will claim

function genDensityAlt(def) {
  const A = def.params.ap || {};
  // fiche-only aircraft have no VRot/liftoffTh, so there is no roll to
  // integrate; say so rather than returning a sheet of NaN.
  if (!(A.VClimb > 0) || !(A.VRot > 0) || A.liftoffTh == null) return null;
  const sim = makeSim(def, null);
  sim.reset(0);
  const W = sim.totalM * 9.81;
  const aMax = 0.85 * genStallAngle(def);   // G2822: the wing's stall angle as it flies

  const at = (h, dISA) => {
    sim.setAtmos(dISA ? makeAtmos({ dISA }) : ATMOS_ISA, h);
    sim.ctl.flap = 0;
    const air = sim.probeAir();
    const gam = genClimbAt(sim, def, W, aMax);
    return {
      pressAlt: h, dISA, densAlt: air.densityAlt, sigma: air.sigma,
      oatC: air.oatC, power: air.power, aspiration: air.aspiration,
      climbGrad: gam,
      // RATE of climb is the gradient times the TRUE speed, and VClimb is an
      // equivalent one — the aeroplane really is going faster up there.
      climbRate: gam * A.VClimb / air.easK,
      VClimbTAS: A.VClimb / air.easK,
      TORun: genTORunAt(sim, def, W).TORun,
    };
  };
  const cases = GEN_DA_CASES.map(c => Object.assign({ id: c.id, name: c.name },
                                                    at(c.h, c.dISA)));
  // CLIMB ONLY for the ceiling search — `at` also integrates a take-off roll,
  // which is 70-odd tunnel probes an iteration and means nothing at 3000 m.
  // AND WHERE THE MODEL STOPS BEING HONEST. 12 km is not a physical bound, it
  // is the edge of what is defensible here: above it the missing pieces start
  // to matter more than the ones that are present. It bites on ELECTRIC builds,
  // which in this model keep climbing almost indefinitely — a motor's power
  // does not lapse, so the only thing taking the thrust away is rho^(1/3). That
  // is correct as far as it goes and it goes too far: a real one is stopped by
  // its battery and by the tips of its own propeller going transonic, and this
  // model has neither. A null ceiling means "above 12 000 m and do not believe
  // us", not "infinite".
  const rocAt = h => {
    sim.setAtmos(ATMOS_ISA, h);
    sim.ctl.flap = 0;
    const air = sim.probeAir();
    return genClimbAt(sim, def, W, aMax) * A.VClimb / air.easK;
  };
  const ceiling = target => {
    if (!(rocAt(0) > target)) return 0;            // it does not climb down here
    let lo = 0, hi = GEN_DA_CAP;
    if (rocAt(hi) > target) return null;           // beyond the model's honesty
    for (let k = 0; k < 24; k++) {
      const m = 0.5 * (lo + hi);
      if (rocAt(m) > target) lo = m; else hi = m;
    }
    return 0.5 * (lo + hi);
  };
  const out = {
    cases,
    serviceCeiling: ceiling(GEN_DA_SERVICE),
    absCeiling: ceiling(0),
    serviceBar: GEN_DA_SERVICE,
    ceilingCap: GEN_DA_CAP,
  };
  // the ceilings are PRESSURE altitudes on the standard day, so their density
  // altitude is the same number — but say it, rather than leave it inferred
  out.serviceCeilingDA = out.serviceCeiling;
  sim.setAtmos(null, 0);
  return out;
}
