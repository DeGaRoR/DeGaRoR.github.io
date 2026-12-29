// ============================================================
// THE SERVOS (G1570, the independent review E4 / B3 / B4) — ONE inner-loop
// module under all three pilots.
//
// 40_autopilot (the classic), 41_test_pilot (forked from it, G107) and
// 43_pilot (the test pilot's loops under a decision layer, G202) each carried
// their own copy of the same ~600 lines: the attitude and rate filters, the
// pitch / roll / yaw / speed / vertical-speed servos, the ground steer, the
// taxi governor, the crosswind decrab and the servo slew. The fixes landed in
// 43 only — G381 (the decrab's sign, the tail-down steer gains easing with
// speed, the speed hold's damping, the filters starting from the attitude),
// G630 (wrapped rates, a target that steps is not a rate, the ground's
// aileron deadband, the taxi on P + curvature with no rate term, the trike's
// rate term a quarter and none under the brakes) and G352 (the speed hold's
// integrator held at its stop) — so the classic pilot every structural gate
// flies, and the test pilot the bench flies, still had the pre-fix laws: the
// decrab rudder of 40/41 kicked the crab off the wrong way (B3).
//
// Now there is one copy. Each pilot keeps its own phase machine and calls
// these laws; the fixes live here once. Where 43 flies a law the other two
// never had and that is NOT one of those fixes, a FEATURE flag keeps it 43's
// (`makeServos(.., { features })`): the course trim in calm air (2026-09-08),
// the P1.D ground steer (the tail state from the tailwheel's contact, the
// tail-down rudder stop rising with speed, the gains scaled by the mass), the
// aileron into the wind on the ground (2026-09-08), the water branch (H4) and
// the water's elevator top (G396.2). 40 and 41 run with them off.
// G1940 (PILOT-ONE): 40 and 41 RETIRED - 43 is the one pilot and flies every
// feature on; the flags stay as the seams a personality (G1943) or a gate
// may switch, and the history above is why the module exists.
//
// THE GAINS ARE ONE TABLE (SERVO_GAINS). A per-aeroplane key in
// def.params.ap (genTuneAP writes rollP, pitchD, ...) wins over the table, as
// the `A.x ?? default` reads always did; everything that was a bare literal in
// the three copies (the rate filter's 0.85, the 2 s washouts, the ground's
// deadbands, the clamps) is a row too, so a solver change that moves the
// aeroplane's own damping (review D1: the deformation damper on rigid
// rotation) re-tunes here, in one place, for all three pilots.
//
// Conventions (as in 40): de > 0 nose-up, da > 0 roll right, dr > 0 nose
// left, e > 0 = the target left of the nose.
// ============================================================
const SERVO_GAINS = {
  // sensing
  attFilt: 1.0,          // attitude low-pass (1 = none)
  rateFilt: 0.12,        // the pitch / roll rate filter, per step
  eRateK: 0.85,          // the heading-error rate filter = rateFilt x this
  washS: 2.0,            // the yaw damper's washout and vsSlow, s
  accS: 2.0,             // the airspeed-rate filter (accF), s
  pGroundS: 0.3,         // G630: the slow roll rate the ground reads, s
  tgtJump: 0.05,         // G630: a target step past this (rad) is not a rate...
  tgtTurnRate: 1.0,      // G780: ...unless an aeroplane could have turned it (rad/s)
  tgtTurnWin: 0.5,       //        over at most this long since it last moved (s)
  // pitch
  pitchCmdSlew: 99, pitchP: 1.2, pitchD: 1.8, pitchI: 0.05,
  IthMax0: 0.15,         // the pitch integrator's cap in the air
  IthMaxRate: 0.10,      // the cap moves to its target at this rate (/s)
  deMin: -0.30, deMax: 0.35, deWater: 0.70,
  // roll / yaw in the air
  hdgP: 0.7, hdgD: 0.9, bankLim: 0.30, bankSlew: 0.18,
  // STALL-GUARD (the Archaeopteryx, 23 Dec): the measured angle of attack against the wing's stall (S.aq = alpha / aStall, body
  // angles, set by the pilot while it is high enough to need it, else 0): past aqBank the bank command comes down (to aqBankMin of
  // itself at aqZero), past aqPitch the attitude asked is held under the one flown by aqPitchK x the excess (the nose comes down)
  aqBank: 0.75, aqZero: 0.95, aqBankMin: 0.15, aqPitch: 0.80, aqPitchK: 3.0,
  rollP: 2.0, rollD: 2.0, daMax: 0.30,
  betaK: 0.3, yawDampK: 0.6, yawRateK: 0.8, ariK: 0.35, drAirMax: 0.25,
  // G2080: THE BALL CENTRED - the slip integrated into a standing rudder (the right boot a pilot holds on a climb
  // at full power; the propeller's torque, P-factor and swirl make it), rad of rudder per rad.s of slip, its stop
  betaI: 0.6, drTrimMax: 0.20,
  trimK: 0.15, trimMax: 0.10, trimWin: 0.2, trimBleed: 0.8,
  windArm: 0.5,          // |wind| that arms the classic's in-wind course trim
  // speed (throttle)
  spdP: 0.05, spdI: 0.010, spdIMax: 0.30, spdD: 0.25, thrFloor: 0.12,
  // vertical speed (pitch command)
  vsFilt: 1.0, vsFloor: -0.08, vsI: 0.015, vsP: 0.010,
  // ground steer
  steerP: 3.2, steerD: 1.2,
  steerTailUpK: 1.4, steerTailUpD: 3.0, steerTailUpMin: 0.6, steerTailUpMax: 2.0,
  VTailUp: 12, VSteer: 12, steerMin: 0.30, steerBW: 3.5, trikeSteerD: 0.25,
  steerMassRef: 500, steerMassMin: 200,
  // G2080: THE GROUND'S RUDDER TRIM - the heading error's integral on the roll (1/s) and its stop (rad): the metal
  // Cessna rotated 4.1 deg off its heading on P-D alone (0.5 -> 3.5, 1.0 -> 2.8, 2.0 -> 1.7 deg); 1.0 brought the
  // trike crosswind's pursuit from 14.2 to 10.1 deg and the C172's climb-out from the mill clear of house3 again
  steerI: 1.0, steerIMax: 0.25,
  // G3072: the heading error (rad) beyond which the trim is held, not wound - a turn, not a standing yaw (the metal
  // Cessna's standing error on P-D alone was 4.1 deg = 0.07 rad)
  steerIBand: 0.10,
  drTailDown: 0.45, drTailUp: 0.95, drWater: 0.9,
  // G3077: the toe brake past the rudder's stop (groundSteer): brake per unit of rudder demand past the stop, its cap
  brakeDK: 1.0, brakeDMax: 0.3,
  // G3800 (TAILWHEELS): the toe brakes as THE steer while the tailwheel castors (groundSteer): per unit of the heading
  // law's rudder demand, and its cap
  brakeCastK: 1.0, brakeCastMax: 0.8, brakeCastD: 3.0,
  // GEAR-TAXI a2: ...UNSATURATED: full brake (brakeCastMax) at brakeCastE rad (60 deg) of heading error, the rate term brakeCastTd s,
  // full below brakeCastV0 m/s of ground speed, none by half VTailUp; the rudder catches the fork within brakeCatchE rad
  brakeCastE: 1.05, brakeCastTd: 0.8, brakeCastV0: 3.0, brakeCatchE: 0.26,
  // GEAR-TAXI a4: no toe brake past the rudder's stop on a taildragger's tail-down roll under this fraction of VTailUp
  brakeDVTail: 0.5,
  // G1937 (PILOT-ONE, for DMG-DAMP): the water-step entry - kP x waterStepK on the water with the hull on the step
  // (tail up); 1 today (no change), DAMP's only pilot gain (0.6 once the solver's rigid-rotation damper is gone)
  waterStepK: 1,
  gAilP: 2.0, gAilD: 1.0, gBankDb: 0.010, gRateDb: 0.02, gAilTaxi: 0.25, gAilRoll: 0.30,
  xwBank: 0.06, xwBankGround: 0.035,
  // taxi
  taxiDe: 0.30, taxiThrMax: 0.85, taxiP: 0.18, taxiIK: 0.10, taxiForgetS: 2, 
  // G2080: THE TAXI'S PEDALS, a 0.25 s low-pass on the taxi rudder. The swirl at breakaway power (0.85 from the stand)
  // turns an aeroplane out of its stand faster and it overshoots (the C172 +3 deg): GATE PILOTACT's taxi rudder read
  // stock / c172 / metal Cessna 20.5 / 24.8 / 16.3 reversals a minute against the limit's 20 (master 14.6 / 16 /
  // 16.3). Measured: 0.25 s -> 16 / 18.9 / 19.2; 0.35 s -> 16 / 20.4 / 20.7; 0.5 s -> 17.3 / 17.4 / 20.7 (the lag
  // overshoots the heavy metal Cessna's turns). A rate term (the error's or the yaw rate's) was worse at every gain
  // G3077 (TORQUE-RETUNE-66): ...BUT NOT ON A NOSEWHEEL. On the honest solver (DMG-DAMP G1885: no rigid-yaw damper) the lag is
  // a lag in a nosewheel's heading loop - master's own taxi law with it read the C172 / metal Cessna 17.5 / 16.2 -> 26.2 / 23.6
  // reversals a minute (GATE PILOTACT, limit 20): a tricycle steers its heading with the nosewheel, directly, and flies
  // taxiRudTauTrike 0 (with 43 taxiCap and taxiHdgTauTrike: 16.8 / 17.2). A tailwheel steers through the rudder and the tail
  // and keeps G2080's 0.25 s: without it the user's twin's rod boom twisted 2.64-3.04 deg against the mains on the taxi (GATE
  // TAKEOFF's 2.5; 2.13-2.42 with it); the stock build 16.1 a minute with it
  taxiRudTau: 0.25, taxiRudTauTrike: 0,
  taxiBrakeDb: 0.8, taxiBrakeK: 0.3, taxiBrakeMax: 0.6, taxiHdgForgetS: 0.5,
  // G3077 (TORQUE-RETUNE-66): a tricycle's look-ahead heading filtered 0.8 s (taxiHdgTauTrike) - the target STEPS as the
  // look-ahead passes each sample of a bend, and with the swirl's standing boot every step was a pedal reversal (with taxiCap:
  // the metal Cessna 20.2 -> 17.2, the C172 19.2 -> 16.3 a minute at HOME); a tailwheel keeps 0.4 (at 0.6-0.8 the twin's
  // boom twisted 2.6-3.0 deg on the taxi, GATE TAKEOFF)
  taxiHdgTau: 0.4, taxiHdgTauTrike: 0.8,
  // the crosswind decrab
  decrabAgl: 3.5, decrabK: 2.2, decrabD: 0.6, decrabI: 1.0, decrabIMax: 0.2, decrabMax: 0.35,
  decrabBank: 0.12, xwArm: 0.5,
  // G1937: THE STEP-ATTITUDE HOLD (servoStepHold): de = stepDe0 + stepK (stepTrim - trim) - stepD trim-rate, trim in
  // deg, from stepV (m/s) on the step - DAMP's GATE FLOATS script law, owned here as a technique the gates call
  stepDe0: 0.2, stepK: 0.04, stepD: 0.01, stepTrim: 6, stepV: 9,
  // G1880 (DMG-FLOATTO): THE PORPOISE DAMPED BY BOTH HANDS (S.porpoise, 43's FEATURE porpoise). On a water take-off, an
  // aeroplane whose thrust couple at full power is a lever of more than porpLever (m: THRUST_ARM x T_static / W, how far
  // forward full power moves its CG in effect) damps its pitch with the power and the stick. The throttle's ceiling:
  // 1 - porpKq x the nose-down rate (deg/s) - porpKth x the degrees under porpTh0, never under porpMin, followed by
  // the hand in porpS (s). The stick, while a float is wet above porpDeV (m/s): forward by porpDeQ per deg/s of
  // nose-up rate, to deMin at most
  porpLever: 0.10, porpKq: 0.015, porpKth: 0.05, porpTh0: -2, porpMin: 0.3, porpS: 0.1, porpDeQ: 0.02, porpDeV: 6,
  // G1949 (PILOT-ONE-2): THE PITCH LIMIT CYCLE (S.holdPitch): in the air, an elevator swing of oscAmp or more between
  // two reversals at most oscHalf s apart scores one; the score decays over oscWin s; at oscN the pitch gains step
  // down by oscStep (oscKMin at least) and the score restarts
  oscAmp: 0.15, oscHalf: 0.35, oscWin: 2.0, oscN: 4, oscStep: 0.85, oscKMin: 0.45,
  // RUDDER-CHATTER (A0 + FLAGSHIP 22 Nov, L40J): THE YAW DAMPER'S LIMIT CYCLE (S.rollTo), G1949's way: a rudder swing of
  // yawOscAmp or more between two reversals at most yawOscHalf s apart scores one; at yawOscN the yaw-rate terms step down by
  // oscStep (oscKMin at least); yawOscQuiet s with no score gives them back at yawOscBack /s
  yawOscAmp: 0.015, yawOscHalf: 0.15, yawOscWin: 1.0, yawOscN: 6, yawOscQuiet: 10, yawOscBack: 0.05,
};

// ONE TABLE PER PILOT (A0, 2026-10-04: the Deform Coordinator's DMG-DAMP fixes the
// solver's rigid-rotation damping, review D1, and re-tunes after this lands): a
// pilot's gains are SERVO_GAINS overlaid with its own row here. Every row is
// EMPTY today — G1570 unified the laws and fixed B3-B7 without re-tuning a gain;
// a re-tune writes the keys it moves into the pilot's row, and a per-aeroplane
// key in def.params.ap still wins. G1940: the classic (40) and test (41) rows
// retired with their pilots - every gate flies 43 and its row.
const SERVO_TUNE = {
  pilot: { waterStepK: 0.6 },  // 43_pilot.js — THE pilot: every flying gate (GEN, FLEX, STRESS, FLAPS, GE, HOTHIGH, PILOT, TAKEOFF, ...); waterStepK: G1888 DMG-DAMP (makeServos' steering)
};

function servoWrapPi(a) { return a - 2 * Math.PI * Math.round(a / (2 * Math.PI)); }

// the crosswind component in a runway frame F {ux, uz} (the axis either way):
// the air's velocity across the strip, + toward the frame's left. B4: the
// decrab arms on THIS, not on the world's z (only an x-aligned strip saw it)
function servoCrossWind(out, F) {
  return -((out && out.windX) || 0) * F.uz + ((out && out.windZ) || 0) * F.ux;
}

// makeServos(sim, def, opts) — opts:
//   pilot        'classic' | 'test' | 'pilot': the SERVO_TUNE row overlaid on SERVO_GAINS
//   now()        the pilot's clock (ap.t; a pilot may move it mid-update)
//   trike        the nosewheel steers (the G630 trike schedule)
//   rotateTD     a taildragger that lifts its tail (the tail-up steer arms)
//   TW           { Lwb, steer } the follower's geometry (the trike's bandwidth cap)
//   features     { trimCalm, groundP1D, xwBank, water, deTop, porpoise } — 43's own laws
function makeServos(sim, def, opts) {
  // MONOWHEEL: one main on the centreline (61_gen_frame refs.mains holds it once) - the wing rests on a tip
  const MONO_G = !!(def && def.refs && Array.isArray(def.refs.mains) && def.refs.mains.length === 1);
  opts = opts || {};
  const A = (def && def.params && def.params.ap) || {};
  const G = Object.assign({}, SERVO_GAINS, SERVO_TUNE[opts.pilot] || {});
  const g = n => (A[n] ?? G[n]);
  const FT = opts.features || {};
  const now = opts.now || (() => S.t);
  const trike = !!opts.trike, rotateTD = !!opts.rotateTD;
  const TW = opts.TW || { Lwb: 4.0, steer: 0.5 };
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const db = (x, w) => x - clamp(x, -w, w);
  const c = sim.ctl;

  const S = {
    t: 0, dt: 1 / 60,
    // the readings of the last sense()
    th: 0, ph: 0, q: 0, p: 0, pG: 0, e: 0, eA: 0, eR: 0, eRslow: 0, eAR: 0, eARslow: 0,
    beta: 0, V: 0, Vg: 0, vy: 0, onG: 0, accF: 0, vsSlow: 0, out: null,
    // the servos' memory a phase may set
    aq: 0, aSt: 0, thCA: 0, phCA: 0, vsF: 0, thcI: 0.06, Ith: 0, It: 0, thrC: 0.6,
    IthMax: G.IthMax0, IthMaxT: G.IthMax0, IthGain: null, pitchK: 1, pitchDK: 1, deFloor: 0, oscK: 1, oscScore: 0, yawOscK: 1, yawOscScore: 0,
    eTrim: 0, phBias: 0, drTrim: 0, betaIK: 1, gI: 0, gIT: -1e9, bdOn: false, aDe: 0, aDa: 0, aDr: 0, tailUp: false, thrCap: 1,
    dcI: 0, dcT: -1, xwK: 0, xwV: 1, taxiI: 0, taxiLastT: -1e9, taxiHdgF: null, taxiHdgT: -1e9,
  };
  let init = false, thF = 0, phF = 0, thP = 0, phP = 0, eP = 0, eAP = 0;
  let yawPrev = null, yawDir = 0, yawExt = 0, yawT = -1e9, yawScoreT = -1e9;   // RUDDER-CHATTER: the rudder's, the same way
  let oscPrev = null, oscDir = 0, oscExt = 0, oscT = -1e9;   // G1949: the elevator's last value, its direction, its last extremum and when
  let tgtHP = null, tgtMovedT = -1e9, vPrev = null, pend = false;
  let holdActive = false, holdWas = false;

  // W14: every integrator, filter and servo memory re-latches from the live
  // state on the next sense() (a re-engage after manual flight)
  S.relatch = () => { pend = true; };

  // one step of sensing. e: the target's angle from the nose (+ left);
  // eA: from the ground track; tgtH: the target heading (atan2) for the
  // bumpless check; the raw attitudes; beta; V (EAS), Vg; vy; onG
  S.sense = (dt, e, eA, tgtH, thRaw, phRaw, beta, V, Vg, vy, onG) => {
    S.dt = dt; S.t += dt;
    const t = now();
    S.out = sim.out;
    // G381: THE FILTERS START FROM THE ATTITUDE, not from zero — ROLL read its
    // rest attitude (thRest) off the first filtered frame at attFilt x the
    // truth (a cub's 9.2 deg three-point carried as 6.5 for the flight)
    if (!init) { init = true; thF = thP = thRaw; phF = phP = phRaw; }
    // G630: A TARGET THAT JUMPS IS NOT A RATE — a step past tgtJump is carried
    // into the rate filters' memory (bumpless); G780: unless an aeroplane
    // could have turned it since the target last moved (a sampled turn)
    if (tgtH != null) {
      if (tgtHP != null) {
        const dT = servoWrapPi(tgtH - tgtHP);
        if (Math.abs(dT) > Math.max(G.tgtJump, G.tgtTurnRate * Math.min(G.tgtTurnWin, t - tgtMovedT))) { eP = servoWrapPi(eP + dT); eAP = servoWrapPi(eAP + dT); }
        if (dT !== 0) tgtMovedT = t;
      } else tgtMovedT = t;
      tgtHP = tgtH;
    }
    if (pend) {
      pend = false;
      thF = thRaw; phF = phRaw; thP = thRaw; phP = phRaw; S.q = S.p = 0;
      eP = e; S.eR = S.eRslow = 0; eAP = eA; S.eAR = S.eARslow = 0; S.pG = 0;
      S.vsF = vy; S.thCA = thRaw; S.phCA = 0;
      S.aDe = c.de; S.aDa = c.da; S.aDr = c.dr;
      S.Ith = 0; S.It = 0; S.thcI = 0.06; S.thrC = A.thrCruise ?? 0.6;
      S.IthMax = S.IthMaxT = G.IthMax0; S.IthGain = null;
      S.eTrim = 0; S.drTrim = 0; holdWas = holdActive = false;
    }
    const AF = g('attFilt');
    thF += AF * (thRaw - thF); phF += AF * (phRaw - phF);
    const th = thF, ph = phF;
    const RF = g('rateFilt');
    S.q += RF * ((th - thP) / dt - S.q); thP = th;
    S.p += RF * ((ph - phP) / dt - S.p); phP = ph;
    // G630: an angle's rate is the rate of a WRAPPED difference
    S.eR += RF * G.eRateK * (servoWrapPi(e - eP) / dt - S.eR); eP = e;
    S.eRslow += dt / G.washS * (S.eR - S.eRslow);
    S.eAR += RF * G.eRateK * (servoWrapPi(eA - eAP) / dt - S.eAR); eAP = eA;
    S.eARslow += dt / G.washS * (S.eAR - S.eARslow);
    S.pG += dt / G.pGroundS * (S.p - S.pG);
    S.vsSlow += dt / G.washS * (vy - S.vsSlow);
    if (vPrev !== null) S.accF += dt / G.accS * ((V - vPrev) / dt - S.accF);
    vPrev = V;
    S.th = th; S.ph = ph; S.e = e; S.eA = eA; S.beta = beta; S.V = V; S.Vg = Vg; S.vy = vy; S.onG = onG;
    S.deFloor = 0; S.phBias = 0;
  };

  // ---- pitch ----------------------------------------------------------------
  // G1880 (DMG-FLOATTO): THE PORPOISE DAMPED BY BOTH HANDS - a high thrust line's water take-off (43's FEATURE
  // porpoise). With DMG-DAMP's honest damper (G1885) the user's twin on floats (two 582s 0.54 m over the CG, T/W 0.51:
  // a lever of 0.27 m) nosed over at 2, 2.5, 4.5 and 5 m/s across. Traced (HANDOVER G1880-G1882): past PILOT-ONE-2's
  // power ramp the plough is passed nose-up, and with the sea flattened every crosswind run is the calm one - the
  // failures are THE CHOP the wind raises on the lane (0.07 m crest to trough at 2 m/s, 0.18 m at 5, beam-on) driving
  // a porpoise on the step that the hull no longer damps: it grows until the water throws the hull out below Vs, where
  // the thrust couple (~1.3 kN m at full power) beats the elevator, and the bow goes in. An instrument pitch damper of
  // 2 /s (roll or yaw: nothing) keeps it bounded at 5 m/s; this is the pilot's: the power comes off as the nose falls
  // (the couple is nose-down: less of it is nose-up), the stick goes forward as it rises (aft stick and less power were
  // both measured to grow it - the twin's is upper-limit porpoising, its trim already high). `armed`: the pilot's water
  // take-off (ROLL / LIFTOFF on floats); `lever`: the aeroplane's THRUST_ARM x T_static / W (m), against porpLever - an
  // aeroplane whose thrust line runs through its CG (the Cessna on floats: 0.003 m) never arms. Moves c.thr and c.de
  // (after the laws that set them); returns the throttle's ceiling (1 when not armed: the base's controls to the bit)
  // (its gains read once: the per-aeroplane keys and the pilot's row do not change in flight)
  const PP = FT.porpoise ? { lever: g('porpLever'), kq: g('porpKq'), kth: g('porpKth'), th0: g('porpTh0'), min: g('porpMin'),
                             s: g('porpS'), deq: g('porpDeQ'), dev: g('porpDeV') } : null;
  S.porpoise = (armed, lever) => {
    if (PP === null || !armed || !(lever > PP.lever)) { S.thrCap = 1; return 1; }
    const thD = S.th * 57.29577951308232, qD = S.q * 57.29577951308232;
    const want = Math.max(PP.min, 1 - PP.kq * Math.max(0, -qD) - PP.kth * Math.max(0, PP.th0 - thD));
    S.thrCap += Math.min(1, S.dt / PP.s) * (want - S.thrCap);
    if (S.thrCap < 1) c.thr = Math.min(c.thr, S.thrCap);
    if (S.onG > 0 && S.V > PP.dev) c.de = Math.max(G.deMin, c.de - PP.deq * Math.max(0, qD));
    return S.thrCap;
  };
  S.holdPitch = (thC) => {
    const dt = S.dt, th = S.th;
    // STALL-GUARD: past aqPitch of the stall AoA the attitude asked never stands over the one flown (the Archaeopteryx's climb-out
    // turn at 1.37 Vs held its climb by the nose: pitch 6 -> 9 deg, the elevator on its 0.35 stop, the wing at 135 % of its
    // stall AoA, the low wing dropped -19 -> -55 deg in a second, a tail brace broke at 1.5 g)
    if (S.aq > G.aqPitch && S.aSt > 0) thC = Math.min(thC, th - G.aqPitchK * (S.aq - G.aqPitch) * S.aSt);
    if (!holdWas) S.thCA = th;                // (re-)engage from the current attitude
    holdActive = true;
    const sl = g('pitchCmdSlew') * dt;
    S.thCA += clamp(thC - S.thCA, -sl, sl);
    S.IthMax += clamp(S.IthMaxT - S.IthMax, -G.IthMaxRate * dt, G.IthMaxRate * dt);
    S.Ith = clamp(S.Ith + (S.IthGain ?? g('pitchI')) * (S.thCA - th) * dt, -S.IthMax, S.IthMax);
    // G396.2 / G970 (43): on the water the stick comes all the way back
    // G396.2: ON THE STEP THE STICK COMES ALL THE WAY BACK. The 0.35 stop
    // is a wheel's rotation (the ground never pins the tail); a planing
    // float rides nose-low against the thrust line and the servo sat on
    // its stop from 20 m/s to a 145 km/h lift-off (Vs 66) — a seaplane
    // pilot holds full back stick until the hull lets go, then eases.
    // Measured on the card: 0.7 lifts at 102 km/h, the fixture at 86.
    // G970: ...AND UNTIL CLIMB. The float ULM's thrust line sits 0.55 m over
    // its CG; the moment the floats let go the top fell back to 0.35 and at
    // full power the nose went to -15 deg with the stick on it, into the
    // water again (a second skip). G396.2's own reading: this lift-off asks
    // ~0.5 of stick. The water's top holds through LIFTOFF
    const deTop = FT.deTop ? FT.deTop(S.onG) : G.deMax;
    const plain = S.pitchK === 1 && S.pitchDK === 1, kO = plain ? S.oscK : 1;   // G1949 (below): the plain loop's only
    c.de = clamp(g('pitchP') * S.pitchK * kO * (S.thCA - th) - g('pitchD') * S.pitchDK * kO * S.q + S.Ith, G.deMin, deTop);
    if (S.deFloor > 0 && S.deFloor > c.de) c.de = S.deFloor;
    // G1949 (PILOT-ONE-2, the owed FLEX settle): A PILOT WHO FEELS THE NOSE PUMP RELAXES THE GRIP. On the 6061 tube +
    // Dacron build (GEN_DEFAULT, aluTube) THE PILOT's cruise held the elevator in a slew-limited triangle, +-0.29 at
    // ~2.3 Hz, the pitch -0.3 <-> +5.8 deg at 36 m/s and the floppy wing riding it (FLEX's cruise hold 1.20 % p2p,
    // was 0.17 on the classic): its tuned gains (genTuneAP: P 2.2, D 0.99) close a loop round the airframe's own
    // bending. Halving D alone halved it; D 0.5 with P 1.5 left it dead quiet (0.001 / 0.04 deg; scratch flail).
    // So in the air the FAST swings between the elevator's reversals are counted (oscAmp in under oscHalf: the
    // structure's cycle reverses every ~0.22 s; the club profile's 0.25 s reaction pumps at ~0.5 s and is a pilot's,
    // not the airframe's - counted, it backed the club's gains off in GATE INPUT's held bank, 120 deg / 44 deg of
    // pitch on re-engage), decaying over oscWin, and at
    // oscN of them the pitch gains step down by oscStep - the airframe that does not pump never scores, and its
    // flight is the old one to the bit (oscK stays exactly 1)
    // ...ONLY IN THE PLAIN LOOP: the flare's and the rotation's firmer gains (pitchK / pitchDK set by the pilot) reverse
    // fast by design - counted, the Stearman's hold-off was backed off and it arrived at 1.49 m/s for 0.95 (PILOTMATRIX)
    if (S.onG === 0 && plain) {
      if (oscPrev !== null) {
        const d = c.de - oscPrev, sg = d > 0 ? 1 : d < 0 ? -1 : 0;
        if (sg !== 0 && oscDir !== 0 && sg !== oscDir) {
          if (Math.abs(oscPrev - oscExt) >= G.oscAmp && S.t - oscT <= G.oscHalf) S.oscScore += 1;
          oscExt = oscPrev; oscT = S.t;
        }
        if (sg !== 0) oscDir = sg;
      }
      oscPrev = c.de;
      S.oscScore -= S.oscScore * S.dt / G.oscWin;
      if (S.oscScore >= G.oscN) { S.oscK = Math.max(G.oscKMin, S.oscK * G.oscStep); S.oscScore = 0; }
    } else { oscPrev = null; oscDir = 0; S.oscScore = 0; }
  };
  S.holdVS = (VSc, thMax = 0.16) => {
    S.vsF += g('vsFilt') * (S.vy - S.vsF);
    const fl = g('vsFloor');
    S.thcI = clamp(S.thcI + g('vsI') * (VSc - S.vsF) * S.dt, fl, thMax);
    S.holdPitch(clamp(S.thcI + g('vsP') * (VSc - S.vsF), fl, thMax));
  };

  // ---- roll / yaw -------------------------------------------------------------
  // the roll servo alone: a bank command in, the aileron and the yaw damper out
  S.rollTo = (phC) => {
    // STALL-GUARD: near the stall the bank asked comes down (a wing near its stall in a turn drops: the slower inner wing goes first)
    if (S.aq > G.aqBank) { const cap = Math.abs(phC) * clamp((G.aqZero - S.aq) / (G.aqZero - G.aqBank), G.aqBankMin, 1); phC = clamp(phC, -cap, cap); }
    const bs = g('bankSlew') * S.dt;
    S.phCA += clamp(phC - S.phCA, -bs, bs);
    c.da = clamp(g('rollP') * (S.phCA - S.ph) - g('rollD') * S.p, -G.daMax, G.daMax);
    // G2080: the slip's integral is the rudder trim (the beta term alone left the climb at full power 4.8 deg
    // crossed on the Cub: a P loop against a standing yaw keeps a standing error)
    S.drTrim = clamp(S.drTrim - g('betaI') * S.betaIK * S.beta * S.dt, -g('drTrimMax'), g('drTrimMax'));
    // G3913 (the user, 4 Nov: the Cub "swaying right and left ... worse till landing"): THE DAMPER ALSO READS THE NOSE. yawDampK works on
    // eAR, the rate of the TRACK against the target: on a gusty final the Cub's nose wagged +-1.2 deg at 4.6-4.8 s (the wind has no peak
    // there: its own weathercock mode) with the track still and the rudder at 0.013 p-p, so nothing damped it. Behind the student's 0.35 s
    // the mode closed through the bank and diverged: heading 34-55 deg p-p, the gear broken. yawRateK is on eR, washed out as eAR is
    // (a steady turn asks nothing). Node, the Cub, HOME > w3 in 8 kts: expert 2.3 -> 1.3 deg, student 34 -> 6 deg p-p, last 30 s of final
    // RUDDER-CHATTER (A0 + FLAGSHIP 22 Nov, L40J: GATE ROUTE's refit C172, the rudder 20 reversals a minute against PILOTACT's 12;
    // APSMOOTH's c172 146/min against the old card's 76): on the route's full-power turns (51 m/s, 23 deg of bank) the rudder
    // swung 0.02-0.03 every second step - 15 Hz, a 4-step cycle, 87 reversals in 20 s - on the yaw-rate terms: eR - eRslow
    // +-0.013 rad/s through the rate filter's 0.07 at that frequency (the nose's own 0.1 deg at 15 Hz on the refit card).
    // No pilot's foot moves at 15 Hz. The swings are counted as the elevator's
    // (G1949); scored, the two yaw-rate terms step down; the beta term, the trim and the aileron's share are not touched.
    // An aeroplane whose rudder does not chatter never scores and flies the old rudder to the bit (yawOscK stays exactly 1)
    const kY = S.yawOscK;
    c.dr = clamp(S.drTrim - g('betaK') * S.beta - kY * g('yawDampK') * (S.eAR - S.eARslow) - kY * g('yawRateK') * (S.eR - S.eRslow)
                 - g('ariK') * c.da, -G.drAirMax, G.drAirMax);
    if (S.onG === 0) {
      if (yawPrev !== null) {
        const d = c.dr - yawPrev, sg = d > 0 ? 1 : d < 0 ? -1 : 0;
        if (sg !== 0 && yawDir !== 0 && sg !== yawDir) {
          if (Math.abs(yawPrev - yawExt) >= G.yawOscAmp && S.t - yawT <= G.yawOscHalf) S.yawOscScore += 1;
          yawExt = yawPrev; yawT = S.t;
        }
        if (sg !== 0) yawDir = sg;
      }
      yawPrev = c.dr;
      S.yawOscScore -= S.yawOscScore * S.dt / G.yawOscWin;
      if (S.yawOscScore >= G.yawOscN) { S.yawOscK = Math.max(G.oscKMin, S.yawOscK * G.oscStep); S.yawOscScore = 0; yawScoreT = S.t; }
      else if (S.yawOscK < 1 && S.t - yawScoreT > G.yawOscQuiet) S.yawOscK = Math.min(1, S.yawOscK + G.yawOscBack * S.dt);
    } else { yawPrev = null; yawDir = 0; S.yawOscScore = 0; }
  };
  // course over ground: the standing course trim (a slipping aeroplane needs a
  // standing bank), integrated only while the error is small. The classic
  // arms it in wind; 43 (trimCalm, 2026-09-08: propwash swirl needs it too)
  // always
  // (43, verbatim:)
  // THE COURSE TRIM IS NOT ABOUT THE WIND (2026-09-08). It was gated on
  // there BEING a wind, so in calm air a steady course error could not
  // be trimmed out at all — and a steady course error does not need a
  // wind: PROPWASH SWIRL yaws the aeroplane all the way down the
  // approach, the beta damper below only damps it, and the aeroplane
  // flies a heading that closes the centreline while TRACKING parallel
  // to it. Measured on the V-tail card's own approach: 17 m off,
  // holding, 1 deg of bank, two go-arounds and a give-up — in dead calm.
  // The integrator is the same one, with the same bounds and the same
  // wash-out through a turn; it simply runs whenever the error is small
  // and steady, which is when a pilot would be holding a boot of rudder.
  // An aeroplane that already tracks true keeps eTrim at 0 and is
  // unchanged, wind or no wind.
  S.airLateral = (bl) => {
    if (bl == null) bl = g('bankLim');
    const eA = S.eA, dt = S.dt, o = S.out || {};
    if (FT.trimCalm || Math.abs(o.windX || 0) + Math.abs(o.windZ || 0) > G.windArm) {
      if (Math.abs(eA) < G.trimWin) S.eTrim = clamp(S.eTrim + G.trimK * eA * dt, -G.trimMax, G.trimMax);
      else S.eTrim -= G.trimBleed * S.eTrim * dt;
    }
    const phC = clamp(g('hdgP') * eA + g('hdgD') * S.eAR + S.eTrim + S.phBias, -bl, bl);   // G2385: phBias, a phase's own bank (43's water flare), zeroed every sense()
    S.rollTo(phC);
  };
  // the crosswind decrab: wings near level (the bank keeps killing the drift),
  // the rudder flies the nose onto the runway. B3 / G381: on -K x e, the
  // ground steer's own sign (e = the runway's angle from the nose); the
  // classic and the test pilot carried -K x (the nose's angle from the
  // runway), the opposite sign. G970: with a slow integral (P alone left a
  // standing crab), reset whenever the decrab was not flown a step ago
  S.decrab = (bl) => {
    // (the decrab's slip is flown on purpose: the rudder trim holds what it had)
    const trim = S.drTrim;
    S.airLateral(bl ?? G.decrabBank);
    S.drTrim = trim;
    const t = now(), e = S.e;
    if (t - S.dcT > 0.1) S.dcI = 0;
    S.dcT = t;
    S.dcI = clamp(S.dcI + g('decrabI') * e * S.dt, -G.decrabIMax, G.decrabIMax);
    c.dr = clamp(-g('decrabK') * e - G.decrabD * S.eR - S.dcI, -G.decrabMax, G.decrabMax);
  };
  // B4: armed on the STRIP-FRAME cross component
  S.crossWind = (F) => servoCrossWind(S.out || sim.out, F);
  S.decrabArmed = (agl, F) => agl < g('decrabAgl') && Math.abs(S.crossWind(F)) > G.xwArm;

  // ---- throttle -----------------------------------------------------------------
  S.speedThrottle = (Vtgt) => {
    const V = S.V;
    S.It = clamp(S.It + G.spdI * (Vtgt - V) * S.dt, -G.spdIMax, G.spdIMax);
    // G381: a term on the measured acceleration damps the approach's speed hunt
    const base = S.thrC + G.spdP * (Vtgt - V) - g('spdD') * S.accF, lo = g('thrFloor');
    // G352: anti-windup — on a stop, the integrator holds the stop's value
    if (base + S.It < lo) S.It = lo - base;
    else if (base + S.It > 1) S.It = 1 - base;
    c.thr = clamp(base + S.It, lo, 1);
  };

  // ---- the ground -----------------------------------------------------------------
  // the steer gains [kP, kD]. G381: the tail-down gains ease as (VTailUp/V)^2
  // like the tail-up ones (a trike: (VSteer/V)^2, 2026-09-11); G630: a trike's
  // rate term a quarter, none under the brakes, its P capped at a kinematic
  // bandwidth. P1.D (43, groundP1D): P falls and D rises with sqrt(mass)
  // (43, verbatim:)
  //=====
  // THE STEER GAINS (groundSteer's, factored out G630 so the taxi flies
  // them too — the taxi ran the fixed 3.2 / 1.2 at any mass, the fault
  // G250 fixed for the take-off roll; a taildragger bit-identical)
  // P1.D: the heading gain falls and the damping rises with the square
  // root of the mass — the yaw inertia grows with it, the tailwheel's
  // moment does not, and a loop tuned on a 480 kg cub rang a 2 t beaver
  // at 10-19 m/s (+-35 deg at a 4 s period in 4 m/s gusting across)
  // G630: A TRICYCLE'S RATE TERM IS A QUARTER, AND NONE UNDER THE BRAKES.
  // The nosewheel turns the heading kinematically (yaw rate = V steer
  // dr / wheelbase: no inertia to damp at taxi speed), and the full rate
  // term fed the tyres' and springs' own 2.5 Hz yaw mode instead: the
  // rudder rang +-0.05..0.1 down every take-off roll and rollout of the
  // C172s (freeze test: rudder held at 0, the heading stays within 0.16
  // deg — the ring was ALL the loop's). Measured on the aluminium C172:
  // a quarter is quiet on the roll (169 -> 0 reversals/min) and still
  // GREW under the rollout's brakes (the loaded nosewheel); none is
  // quiet everywhere but gave back the crosswind damping (x2 rollout
  // swing 1.6 -> 5.6 deg on the C172); a quarter off the brakes, none on
  // them: 2.9 deg, 0 reversals. `trikeSteerD` is the fraction.
  // ...AND ITS P IS CAPPED AT A FIXED KINEMATIC BANDWIDTH: the loop's
  // crossover is kP V steer / Lwb and it GROWS with the ground speed
  // until the (VSteer/V)^2 schedule starts — ~7 rad/s at VSteer on the
  // C172 archetype, where it rang 1.7 Hz +-0.7 deg under the brakes on
  // P alone (frozen rudder: calm). `steerBW` rad/s.
  S.steerK = (tailUp) => {
    const V = S.V, Vg = S.Vg;
    const kS = trike ? clamp((g('VSteer') / Math.max(V, 5)) ** 2, g('steerMin'), 1.0)
             : clamp((g('VTailUp') / Math.max(V, 5)) ** 2, g('steerMin'), 1.0);
    const kM = FT.groundP1D ? Math.sqrt(Math.max(G.steerMassMin, sim.totalM || G.steerMassRef) / G.steerMassRef) : 1;
    const kP = (tailUp
      ? G.steerP * G.steerTailUpK * clamp((g('VTailUp') / Math.max(V, 5)) ** 2, G.steerTailUpMin, G.steerTailUpMax)
      : G.steerP * kS) / kM;
    const kD = (tailUp ? G.steerTailUpD : G.steerD * (trike ? Math.sqrt(kS) : kS)) * kM;
    if (tailUp || !trike) return [kP, kD];
    const kPb = Math.min(kP, g('steerBW') * TW.Lwb / (Math.max(Vg, 3) * (TW.steerAt ? TW.steerAt(Vg) : TW.steer)));   // (STEER-2: steerAt under ?steer=new only)
    return [kPb, kD * g('trikeSteerD') * (1 - clamp((c.brake || 0) / 0.1, 0, 1))];
  };
  // G630: THE WINGS-LEVEL LOOP ON THE WHEELS: the bank error with a deadband,
  // the slow roll rate with its own; off the wheels, the air's law
  // (43, verbatim:)
  // G630: THE WINGS-LEVEL LOOP ON THE WHEELS. -2 ph - p differentiated the
  // contact springs' bank jitter (a tenth of a degree at 1-2 Hz) into
  // aileron chatter the trace's aileron lane showed the whole taxi and
  // roll; on the ground the bank error has a 0.6 deg deadband and the
  // rate is the slow one (0.3 s) with its own 0.02 rad/s deadband. Off
  // the wheels it is the air's law, unchanged.
  S.groundAil = (phT, lim) => S.onG > 0
    ? clamp(-G.gAilP * db(S.ph - phT, G.gBankDb) - G.gAilD * db(S.pG, G.gRateDb), -lim, lim)
    : clamp(-G.gAilP * (S.ph - phT) - G.gAilD * S.p, -lim, lim);
  // the take-off roll / rollout steer. thRest: the latched three-point pitch;
  // F: the runway frame (the into-wind aileron, xwBank)
  // (43, verbatim:)
  // H4 (G393): ON THE WATER the split is displacement / on the step
  // (wheelsOnGround reads 3 / 2 for exactly that), the water rudder is
  // up on the step and the air rudder alone holds the run, and there is
  // no castor to over-control: the pedals go to the stop either way.
  // Measured on the ultralight in a 5 m/s crosswind: with the
  // taildragger's 0.45 clamp it weathervaned 40 deg on the step and left
  // the lane 186 m off; with this, see the H4 entry.
  // P1.D: the tail is up when the TAILWHEEL is off the ground
  // (sim.wheelContacts), not when the pitch says so — banked 8 deg on
  // one main at a three-point attitude the cub read "tail down", the
  // rudder was clamped to the tailwheel's 0.45 and the nose swung 32 deg
  // before the tail touched
  // (GATE TAKEOFF reads this line by regex: the tail-state schedule first)
  // P1.D: the tail-down rudder stop is the TAILWHEEL's (0.45 keeps a
  // swerve out of the taxi), and it climbs with the speed to the full
  // pedal by VTailUp — at 19 m/s three-point in 4 m/s gusting across
  // the beaver weathervaned 31 deg each way on 0.45 of rudder that the
  // fin alone could have held
  // A TRICYCLE'S STEER GAINS EASE WITH SPEED (2026-09-11). The taildragger
  // branch below already schedules on (VTailUp/V)^2 once the tail is up;
  // the trike ran the fixed 3.2 / 1.2 down the whole strip, and with the
  // rudder's authority growing as V^2 (in the propwash on a pusher) on
  // top of the nosewheel's, the loop crossed the rate estimate's lag at
  // ~12 m/s: a 1.25 Hz weave, rudder on its stop, on the user's pusher.
  // Same form, the trike's own reference speed (genAP VSteer, 0.6 VRot),
  // and a floor measured on that build. Taildraggers: bit-identical.
  // G381: ...AND A TAILDRAGGER'S TAIL-DOWN GAINS EASE THE SAME WAY. The
  // tail-up branch schedules on (VTailUp/V)^2; the tail-down branch ran
  // the fixed 3.2 / 1.2 at any speed, which is fine below VTailUp (the
  // roll it was tuned on) and unstable above it: a wheel landing at
  // 26 m/s drops its tail at 17-19, the rudder's authority is 1.5x what
  // the gains were sized for, and the weave grew 2 -> 7 -> 12 -> 52 deg
  // with the rudder on its stop (stearman and cub archetypes, measured).
  // The floor 0.3 = VTailUp x 1.8, the fastest a tail-down roll gets.
  // AILERON INTO THE WIND (2026-09-08) — the other half of a crosswind
  // ground roll, and the pilot had only the first. This held the wings
  // LEVEL, which is right in calm air and exactly wrong across the
  // wind: a level wing lets the upwind main unload, the aeroplane
  // drifts, and on a taildragger the drift becomes the weathercock the
  // rudder then fights at its stop. TRACED on the ultralight fixture at
  // 2 m/s across (TAIL CHANTIER 2 P5): the tail lightens at 17 m/s, the
  // tailwheel's steering goes with it (30_solver: only it steers), the
  // nose swings 34 deg with the rudder saturated for three seconds, and
  // the aeroplane leaves the centreline by 18 m. A pilot holds aileron
  // INTO the wind — most at low speed, easing as the ailerons bite — so
  // the upwind wheel keeps its load. The command is a BANK BIAS, so the
  // level-wing loop still flies it and nothing else changes; in calm
  // air `wX` is 0 and this is the old law to the bit.
  // `out.wind*` is the AIR'S VELOCITY, not the direction it comes from:
  // air moving toward +z blows FROM the starboard side, so into-wind is
  // the starboard wing DOWN, and the bias carries the same sign as the
  // cross component. (Measured both ways on the fixture: with the sign
  // reversed the wander grew to 29 m; with this one it is 2.6 m.)
  // On a tricycle the reference is VSteer, not VTailUp (99, which pinned
  // the clamp at 1.6 and asked 8 deg of bank at 2 m/s — the aeroplane ran
  // on one main from 15 m/s and left the strip 10 m off in the game's
  S.groundSteer = (thRest, F) => {
    const V = S.V, th = S.th, onG = S.onG, e = S.e, o = S.out || {};
    const onWater = !!(FT.water && sim.hydro);
    let tailUp, drMax;
    if (FT.groundP1D) {
      const WC = typeof sim.wheelContacts === 'function' ? sim.wheelContacts() : null;
      tailUp = rotateTD && !onWater && (WC ? (!WC.tw && onG >= 1) : (onG <= 2 && thRest !== null && (thRest - th) > 0.04))
            || (onWater && onG <= 2 && V > 6);
      drMax = tailUp ? G.drTailUp : (onWater ? G.drWater : clamp(G.drTailDown + 0.5 * V / g('VTailUp'), G.drTailDown, G.drTailUp));
    } else {
      tailUp = rotateTD && onG <= 2 && thRest !== null && (thRest - th) > 0.04;
      drMax = tailUp ? G.drTailUp : G.drTailDown;
    }
    // G1888 (DMG-DAMP): ON THE STEP THE HEADING GAIN IS 0.6 OF THE TAIL-UP ONE (waterStepK, 43's row). The air rudder
    // alone holds the run there (the water rudder is up), and the loop's P was sized while the solver's deformation
    // damper still damped rigid yaw at 0.5 /s (the independent review's D1, fixed G1885): without it the ultralight on
    // floats weaved stop-to-stop on the step, -5 -> +18 -> -35 deg at a 4.5 s period in a 3.5 m/s crosswind (GATE
    // SEAPLANE's run, traced). 0.6: 11.5 deg there; 0.5 and 0.6 measured alike over 2.5-3.75 m/s. The rate term is
    // unchanged (x1.5 and x2 of it did not damp the weave). Water only: a wheeled roll is bit-identical.
    const [kP0, kD] = S.steerK(tailUp);
    const kP = (onWater && tailUp) ? kP0 * g('waterStepK') : kP0;   // G1937: DAMP's water-step entry (1 = unchanged)
    // G2080: THE GROUND'S RUDDER TRIM - the heading error's integral (the propeller's swirl and P-factor are a standing
    // yaw on the roll; P-D alone held it with a standing error: the metal Cessna rotated 4.1 deg off its heading),
    // forgotten when the steer was not flown a step ago, and handed to the air's slip trim so the lift-off is bumpless
    const t = now();
    // FLARE-RISE 5 (the Pilot's reds: cub:HOME x2 / x4 / hamfist, the roll-out's swing): ...AND AT THE TOUCH THE AIR'S RUDDER
    // CARRIES ON. The loop is P-D on the heading error, and it started from 0: the decrab's 0.15 that held the Cub straight in
    // 4 m/s across (x4) was dropped in one step (0.148 -> 0.065 -> -0.026) and came back only as the weathervane built an
    // error - 15.6 deg of it, the whole crosswind angle (atan 4 / 15), the rudder on its stop 1.8 s late. The landing hands its
    // rudder over (43 at the touch: gHand) as a feed-forward that fades in 1 s (gFF), never into the trim above: under power
    // that trim is G2080's integral, held and wound, and the handed rudder stood on the roll (flare-2's WS109 4: the Expert
    // Jodel touched Mountainside's 31 % on the push's full power, hopped, swung 37 deg at 4.6 m/s and parked on its loop)
    if (t - S.gIT > 0.1) { S.gI = 0; S.gFF = 0; }
    if (S.gHand != null) { S.gFF = clamp(S.gHand, -g('drTrimMax'), g('drTrimMax')); S.gHand = null; }
    else if (S.gFF) S.gFF -= S.gFF * Math.min(1, S.dt / 1.0);
    // PILOT-REDS (22 Dec; GATE DMGTYRE's crosswind roll-out = PILOTMATRIX cub:HOME:x4, G1845 "the pilot's P+D rudder has no
    // anticipation of the weathercock"): A TAILDRAGGER'S ROLL-OUT KEEPS THE CROSSWIND'S RUDDER IT TOUCHED DOWN WITH. The flare's
    // decrab held the nose on the line against the air's sideslip with a standing rudder (the user's Cub at 5 m/s across:
    // +0.22 at 17 m/s, 16 deg of sideslip); the ground law began from P+D on the heading alone, so the rudder fell to 0.16 at the
    // touch, the very moment the fin's weathercock met wheels whose CG is behind them - the nose swung 16 deg in 4 m/s, and in 5
    // m/s 37 deg with the rudder then on its stop, back through 51 (bars 15). A pilot keeps the downwind rudder through the touch
    // and adds to it as the speed falls (the sideslip grows: FAA-H-8083-3C ch. 8, the crosswind after-landing roll). Here: at
    // the first ground frame after the decrab, the decrab's standing rudder (its integral, -dcI: the rudder it holds with the
    // nose on the line, not the correction of the moment - the filtered command read a flare's last -5 deg catch as 0.08) per
    // unit of the wind's sideslip (xwK, signed as measured: no sign is assumed), then that rudder on the wind's sideslip asin(wX / V) as the speed falls, faded by
    // (V / V_touch)^2 (the fin's moment and the rudder's scale with q, the tailwheel's does not: at a walk it steers alone).
    // A taildragger on its wheels with the throttle closed (a take-off's roll keeps G3077's law); no decrab, no crosswind,
    // a tricycle (its CG ahead of the mains damps the swing P+D catches) or the water: 0, the old law to the bit
    // (RE-CUT 25 Dec, beside FLARE-RISE 5 above: its hand-off is the decrab's rudder of the moment, faded in 1 s; this is the
    //  wind's share of it carried down the roll-out as the speed falls. Both: GATE DMGTYRE's 5 m/s roll-out 20 -> 9.5 deg; either alone 20 / 14.4)
    if (t - S.gIT > 0.1) {
      S.xwK = 0;
      if (!trike && !onWater && F && t - S.dcT < 0.1) {
        const b0 = Math.asin(clamp(servoCrossWind(o, F) / Math.max(V, 1), -1, 1));
        if (Math.abs(b0) > 0.03) { S.xwK = -S.dcI / b0; S.xwV = Math.max(V, 1); }
      }
    }
    S.gIT = t;
    if ((c.thr || 0) > 0.3 || onG === 0) S.xwK = 0;
    const xwFF = S.xwK && F ? S.xwK * Math.asin(clamp(servoCrossWind(o, F) / Math.max(V, 1), -1, 1)) * Math.min(1, (V / S.xwV) ** 2) : 0;
    // G2450 (EAST-POINT-DEPART): ...UNDER POWER ONLY. The swirl and the P-factor it trims scale with the power; on a
    // landing's roll-out (the throttle closed) there is no standing yaw, and the integral only lagged the heading loop:
    // the user's Cub on 02/20 with 2.4 m/s behind it swung +10 -> -22 -> +49 deg (a ground loop, GATE TOUR's land tour,
    // either order) - the same roll-out with the integral off: straight, 0.1 m off. Closed throttle: it bleeds off (1 s)
    // G3072 (TORQUE-STEER): ...AND ONLY WHILE THE LINE IS HELD. The trim is the standing yaw's, not a turn's: every
    // take-off at Jolene's HOME starts its roll 85 deg off the runway (the rolling turn onto it), and the integral sat
    // on its stop through that turn, then swung the Jodel +-25 deg on its tail-down roll until it rejected ('will not
    // reach Vr: 0.18 m/s^2'). Held (not wound) beyond steerIBand of heading error, and once a taildragger's tail is up
    // (the roll's trim is set on the three-point roll; a tricycle has no tail-up and keeps G2080's law)
    const hold = Math.abs(e) > g('steerIBand') || (rotateTD && !onWater && tailUp);
    if ((c.thr || 0) > 0.3) { if (!hold) S.gI = clamp(S.gI + g('steerI') * e * S.dt, -g('steerIMax'), g('steerIMax')); }
    else S.gI -= S.gI * Math.min(1, S.dt / 1.0);
    S.drTrim = clamp(-S.gI, -g('drTrimMax'), g('drTrimMax'));
    c.dr = clamp(-kP * e - kD * S.eR - S.gI + (S.gFF || 0) + xwFF, -drMax, drMax);
    // G3077 (TORQUE-RETUNE-66): THE TOE BRAKE WHEN THE RUDDER RUNS OUT (FAA-H-8083-3: differential braking where the rudder
    // alone cannot hold the direction). Under power on the wheels, the heading demand past the rudder's stop goes to the
    // brake on the side the nose must turn to (G1938's brakeD: > 0 yaws as dr > 0 does), brakeDK per unit of rudder
    // past the stop, brakeDMax at most, released the moment the rudder holds again. The user's twin (GATE TAKEOFF's crosswind
    // ladder, 4 m/s from +z): the tail up at 10 m/s, the rudder on its 0.95 stop from 11 m/s, the nose swung 40 deg (ENGINE-
    // TORQUE's reaction torque; off: 15 deg) and the wheels left 34.6 deg off - past the plaque's 30; with the toe brake 18.6
    // deg, the limit 3.5 -> 4.0 m/s. Not on the water (no brakes) nor at idle (a roll-out's own law)
    // GEAR-TAXI a4 (the Chinook off Jolene's HOME, A0-GEAR's trace 29 Nov): ...NOT IN A TAILDRAGGER'S SLOW TURN. The roll
    // began 84 deg off its line, the rudder on its stop at full power: this brake (0.30) turned the turn into a BRAKED
    // PIVOT at 0.3-1.5 m/s, the tail dragged past the pawl's 35 deg arc and the wheel broke out at 1.4 s; at 3-4.7 m/s
    // it turned the nose at 0.48 rad/s, twice what the wheel steers, and broke it out again. Tail down under brakeDVTail
    // of VTailUp a taildragger turns on its steerable wheel and the wash, never on a locked main (G3077's crosswind case
    // is the tail-up roll's, unchanged). ...ONLY IN A TURN (GATE TOUR 6, 1 Dec: the user's Cub off East Point, lined up within
    // a few degrees, full power at 0.6 m/s: the guard took the toe brake's 0.19 that held the start of the roll, the tail
    // wheel broke out at 1.5 s and the Cub looped 30 deg at 6.3 m/s). Within brakeCatchE of the line the roll keeps G3077
    const pivot = !trike && !tailUp && (S.Vg ?? V) < g('brakeDVTail') * g('VTailUp') && Math.abs(e) > g('brakeCatchE');
    // ROLLOUT-TOE (World's MISSIONFEAS 3d, 29 Dec: the Cub landing at HOME in 5 m/s across, the throttle closed - the rudder on its
    // 0.95 stop from 1 s, the brakes ramped to 0.3 on both mains, and the fin's weathercock swung the nose -4.6 -> -111 deg, 43 m
    // off into the grass): ...AND ON A TAILDRAGGER'S ROLL-OUT. 'Not at idle' left the roll-out with no law of its own for the
    // rudder running out; a pilot there uses the toe brake on the side the nose must go to, as on the take-off (FAA-H-8083-3C
    // ch. 8, the crosswind after-landing roll). The same law, the same stop and the same pivot guard; a tricycle and the water
    // as before (its CG ahead of the mains damps the swing)
    const rollToe = !trike && (c.thr || 0) <= 0.3 && (S.Vg ?? V) > 1;
    if (FT.groundP1D && !onWater && onG > 0 && ((c.thr || 0) > 0.5 || rollToe) && !pivot) {
      const over = Math.abs(-kP * e - kD * S.eR - S.gI) - drMax;
      if (over > 0) { c.brakeD = clamp(Math.sign(-kP * e - kD * S.eR - S.gI) * g('brakeDK') * over, -g('brakeDMax'), g('brakeDMax')); S.bdOn = true; }
      else if (S.bdOn) { c.brakeD = 0; S.bdOn = false; }
    } else if (S.bdOn) { c.brakeD = 0; S.bdOn = false; }
    // G3800 (TAILWHEELS): A CASTORING TAILWHEEL STEERS NOTHING (30_solver twLine: a lockable wheel unlocked to taxi, or a
    // steerable one broken out) - the crews steer on the toe brakes and the engines (FAA-H-8083-3: differential braking
    // where the rudder cannot hold the direction), so tail down on the wheels the heading law's demand goes to the
    // differential brake as well as the rudder, at any power. Not one line runs while the wheel steers
    { const tws = o.twState;
      if (tws && (tws[0] === 1 || tws[1] === 1) && FT.groundP1D && !onWater && onG > 0 && !tailUp) {
        // GEAR-TAXI a2: ...ON ITS OWN UNSATURATED LAW. The heading law's demand (kP 3.8 at walking speed: 7 deg saturated it)
        // slammed +-0.8 bang-bang: the Chinook's heading overshot -84 -> +43 -> -25 deg, breaking out again at each swing,
        // and the Student (lag) never converged - the take-off rejected (A0-GEAR's trace). Now: full brake at brakeCastE
        // (60 deg: at 30 the castoring Student still swept +-170 deg) of error, damped by the yaw rate (brakeCastTd s), and faded out with speed (full under brakeCastV0, none
        // by half VTailUp: by then the rudder flies the tail). And the pilot CATCHES THE FORK: near the line, the rudder
        // sets the steering arm on the castoring fork, so the pawl drops in (30_solver twLine: |fork - arm| < E)
        const Vg = S.Vg ?? V, v0 = g('brakeCastV0'), v1 = Math.max(v0 + 0.5, 0.5 * g('VTailUp'));
        const fade = clamp((v1 - Vg) / (v1 - v0), 0, 1);
        const u = -(e + g('brakeCastTd') * S.eR) / g('brakeCastE');
        c.brakeD = clamp(g('brakeCastMax') * u, -g('brakeCastMax'), g('brakeCastMax')) * fade; S.bdOn = true;
        const q = tws[0] === 1 ? 0 : 1, fk = o.twAng && o.twAng[q];
        // ...ONLY A FORK THE ARM CAN MEET (GATE SKIS' Carbon Cub, 1 Dec: its tail ski castored to 1.1-1.35 rad, past the arm's
        // 0.5 x drMax: the catch only held the rudder full over the wrong way, the nose swung out of the line, the line-up
        // hold took the power and the Cub stood in the powder 25 s). A fork beyond twSteer * drMax + E is left alone and the
        // rudder stays on the heading law, as before the catch. ...AND ONLY ON A TAXI'S POWER (GATE TOUR 6, 1 Dec: the user's
        // Cub's wheel broke out 0.5 s into a full-power roll off East Point; the catch set the rudder on the swinging fork,
        // -0.63 -> +0.28 in 0.5 s, and the Cub looped 30 deg at 5.5 m/s; on the heading law the rudder held -0.25 and the pawl
        // dropped back in). Over half throttle the rudder flies the heading
        if ((c.thr || 0) <= 0.5 && fade > 0 && fk != null && Math.abs(e) < g('brakeCatchE') && TW.steer > 0) { const st = TW.steerAt ? TW.steerAt(S.Vg) : TW.steer;   // (STEER-2: steerAt under ?steer=new only)
          if (Math.abs(fk) < st * drMax + TW_SCOTT.E) c.dr = clamp(fk / st, -drMax, drMax); }
      } }
    if (FT.xwBank && F) {
      // AILERON INTO THE WIND (2026-09-08, 43): a bank bias the level-wing
      // loop flies; P1.D: on the wheels within xwBankGround
      const wX = -(o.windX || 0) * F.uz + (o.windZ || 0) * F.ux;
      const vRef = trike ? g('VSteer') : g('VTailUp');
      let phW = g('xwBank') * wX * clamp(vRef / Math.max(V, 6), 0.4, 1.6);
      // G1881 (DMG-FLOATTO): ...AND AFLOAT TOO. The water had no bound: xwBank x the wind x (vRef / V) asked the user's
      // twin on floats for 17-27 deg of bank at 5 m/s across, so the aileron sat on its stop the whole run and, as the
      // speed built, rolled the floats onto their windward chines (the roll -9 <-> +7.5 deg, the floats' loads
      // swapping 0.03 / 0.45 W); with the thrust couple below that was the porpoise that grew into the skip. Afloat
      // the bank is the floats' business, as on the wheels: the same bound
      if (onWater ? onG > 0 : onG >= (trike ? 3 : 1)) phW = clamp(phW, -g('xwBankGround'), g('xwBankGround'));
      // G3331 (WATER-HEEL, 20 Oct - the float Cessna on the game's 8 kt leg, t66: on the step at 17-25 m/s the hull heeled 9 -> 35 deg
      // with the aileron on the roll-out's 0.30 stop, then over): ON THE WATER A HEEL PAST 8 DEG IS ANSWERED WITH THE WHOLE STICK - the
      // low float is the capsize, and a seaplane pilot holds full aileron to lift it (FAA-H-8083-23); under 8 deg, the 0.30 as before
      // MONOWHEEL (the Archaeopteryx study's stage 1): ...AND A WING DOWN ON ONE WHEEL TOO - a sailplane on its single main
      // rests on a wingtip skid, and its pilot rolls with the whole stick toward the high wing until the low one lifts (the
      // glider's take-off, wings level as soon as the ailerons bite): past 2 deg of bank the WHOLE stick, the level loop's
      // own way; under it the loop as before
      c.da = S.groundAil(phW, onWater && Math.abs(S.ph) > 0.14 ? 1.0 : G.gAilRoll);
      if (MONO_G && !onWater && Math.abs(S.ph) > 0.035 && c.da) c.da = Math.sign(c.da);
    } else { c.da = S.groundAil(0, G.gAilTaxi); if (MONO_G && !onWater && Math.abs(S.ph) > 0.035 && c.da) c.da = Math.sign(c.da); }
    S.tailUp = tailUp;
    return tailUp;
  };
  // THE TAXI GOVERNOR: a PI on the ground speed over the rolling-resistance
  // feed-forward `ff`, saturated at `cap`, the integrator forgotten after
  // taxiForgetS without a call; the brake takes the overspeed in proportion
  S.taxi = (Vtgt, ff, cap) => {
    const t = now(), Vg = S.Vg;
    c.de = g('taxiDe');
    if (t - S.taxiLastT > G.taxiForgetS) S.taxiI = 0;
    S.taxiLastT = t;
    const err = Vtgt - Vg;
    const u0 = ff + G.taxiP * err + S.taxiI;
    if ((err > 0 && u0 < cap) || (err < 0 && u0 > 0))
      S.taxiI = clamp(S.taxiI + G.taxiIK * err * S.dt, -ff, cap);
    c.thr = clamp(ff + G.taxiP * err + S.taxiI, 0, cap);
    c.brake = Vg > Vtgt + G.taxiBrakeDb ? clamp(G.taxiBrakeK * (Vg - Vtgt - G.taxiBrakeDb), 0, G.taxiBrakeMax) : 0;
    c.da = S.groundAil(0, G.gAilTaxi);
  };
  // G630: the taxi's look-ahead target heading, filtered (it STEPS as the
  // index passes each sample of a bend); returns the heading to steer to
  S.taxiHeading = (hT) => {
    const t = now();
    if (S.taxiHdgF == null || t - S.taxiHdgT > G.taxiHdgForgetS) S.taxiHdgF = hT;
    else S.taxiHdgF = servoWrapPi(S.taxiHdgF + servoWrapPi(hT - S.taxiHdgF) * Math.min(1, S.dt / (trike ? G.taxiHdgTauTrike : G.taxiHdgTau)));
    S.taxiHdgT = t;
    return S.taxiHdgF;
  };
  // G630: the taxi rudder — the steer schedule's P, the curvature feed-forward,
  // NO rate term (at taxi speed the wheel steers the heading kinematically)
  let taxiDrF = null, taxiDrT = -1e9;
  S.taxiRudder = (ff, lim) => {
    const u = clamp(ff ? -S.steerK(false)[0] * S.e + ff : -S.steerK(false)[0] * S.e, -lim, lim);
    const tau = trike ? g('taxiRudTauTrike') : g('taxiRudTau'), t = now();
    if (!(tau > 0)) return u;
    if (taxiDrF == null || t - taxiDrT > 0.1) taxiDrF = u;
    else taxiDrF += (u - taxiDrF) * Math.min(1, S.dt / tau);
    taxiDrT = t;
    return taxiDrF;
  };

  // ---- the servo slew, on the axes the pilot owns ----------------------------------
  S.slew = (ownV = true, ownL = true) => {
    const sl = A.slew * (S.slewK || 1) * S.dt;   // G1943: a profile's smoothness (unset: 1, the expert)
    if (ownV) { S.aDe += clamp(c.de - S.aDe, -sl, sl); c.de = S.aDe; } else S.aDe = c.de;
    if (ownL) {
      S.aDa += clamp(c.da - S.aDa, -sl, sl); c.da = S.aDa;
      S.aDr += clamp(c.dr - S.aDr, -sl, sl); c.dr = S.aDr;
    } else { S.aDa = c.da; S.aDr = c.dr; }
  };
  // end of the pilot's update: holdPitch re-latches when the previous step did not call it
  S.endStep = () => { holdWas = holdActive; holdActive = false; };
  return S;
}

// G1937 (PILOT-ONE): THE STEP-ATTITUDE HOLD, a technique - the elevator that holds a planing hull at its trim:
// de = stepDe0 + stepK (trimTgt - trim) - stepD q (trim and its rate q in deg, deg/s), clamped to the water's stick
// [-0.30, deWater]. The Deform Coordinator's GATE FLOATS script flies exactly this from 9 m/s; a gate calls it
// (or SV.stepHold) instead of keeping its own copy. THE PILOT does not fly it today: measured on the float builds
// (scratch water_exp, law 'hold', between the step and the pull, with G1937's throttle ramp) it changed nothing on
// the v7 twin (lift-off 28.2 vs 28.1 m/s), lifted the ultralight off later (21.2 vs 20.9) and SKIPPED the Wipline
// C172 once (2 lifts, a 26.7 deg/s pitch rate) where the neutral stick lifts it off once - with the solver's
// rigid-rotation damper present. `A.stepHold` (true) or a personality turns it on in ROLL (43)
function servoStepHold(trimDeg, qDeg, gains) {
  const G = Object.assign({}, SERVO_GAINS, gains || {});
  return Math.max(G.deMin, Math.min(G.deWater, G.stepDe0 + G.stepK * ((gains && gains.trimTgt != null ? gains.trimTgt : G.stepTrim) - trimDeg) - G.stepD * qDeg));
}

// the CG's rest height over the ground in the design pose (sim.reset seats the
// lowest contact on the floor): B5's height datum for a pilot first engaged in
// the air, where no rest can be measured
function servoRestHeight(def) {
  if (!def || !def.nodes || !def.nodes.length) return 0;
  let y = 0, M = 0, lo = Infinity;
  for (const n of def.nodes) { y += n.p[1] * n.m; M += n.m; lo = Math.min(lo, n.p[1] - (n.r || 0)); }
  return M > 0 && isFinite(lo) ? y / M - lo : 0;
}

if (typeof module !== 'undefined') {
  module.exports = { SERVO_GAINS, SERVO_TUNE, makeServos, servoWrapPi, servoCrossWind, servoRestHeight };
}
